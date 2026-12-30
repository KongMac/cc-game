import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getDeltaMapSpec, getDeltaWeatherSpec } from '../data/battlefieldMaps';
import type {
  DeltaMapId,
  DeltaMapSpec,
  DeltaWeatherId,
  DeltaWeatherSpec,
} from '../data/battlefieldMaps';
import {
  applyPanoramicSkyEnvironment,
  applyPBRTextureSetToMaterial,
  configureDirectionalShadow,
  createContactShadowDecal,
  freezeStaticHierarchy,
  getActiveGpuPerformanceTier,
  getGroundPBRPreset,
  type AtmosphericEnvResult,
} from './PhotorealPBR';
import {
  GLB_MATERIAL_SLOTS,
  mountGlbAsync,
  mountGlbSwap,
  type GlbSwapHandle,
} from './glbLoader';

// ============================================================================
// 《苍穹行动 · 战术词域》 DELTA FORCE: ZERO DAM PHOTOREALISTIC PBR 3D ENVIRONMENT ENGINE
// Seamless Megascans PBR · Blender 4.0 Architecture GLBs · 360° Panoramic Sky PMREM · 60fps
// ============================================================================

export interface CoverBox3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface BattlefieldEnvOptions {
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
  arenaMode: 'range' | 'roam';
  isMobile?: boolean;
  /** Optional WebGLRenderer enables 360° photographic panoramic sky + LRU-cached PMREM IBL */
  renderer?: THREE.WebGLRenderer;
  /** When true (WeChat MP learning compliance mode), omits Humvee & Hesco military props */
  isSciFiMp?: boolean;
  /** When true, skips generating unused procedural skyDome canvas texture (caller mounts panoramic sky directly) */
  skipFallbackSky?: boolean;
}

export interface BattlefieldEnvHandle {
  root: THREE.Group;
  update: (dt: number, timeSec: number) => void;
  dispose: () => void;
  /** Exact world-space AABB footprint of solid cover objects (add player radius ~0.55m for movement). */
  coverBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; height: number }>;
}

const ARENA_HALF = 26;
const EXTRACT_Z = -22.2;

// ==================== DETERMINISTIC PRNG & COLOR UTILITIES ====================

function createSeededRng(seedInput: number): () => number {
  let state = (seedInput >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbCss(r: number, g: number, b: number, alpha = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return alpha >= 1 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;
}

function shiftHex(hex: string, delta: number, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbCss(r + delta, g + delta, b + delta, alpha);
}

function blendHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const clamped = Math.max(0, Math.min(1, t));
  return rgbCss(
    r1 + (r2 - r1) * clamped,
    g1 + (g2 - g1) * clamped,
    b1 + (b2 - b1) * clamped,
    alpha
  );
}

// ==================== REF-COUNTED PROCEDURAL TEXTURE CACHE ====================

interface CachedTextureEntry {
  texture: THREE.CanvasTexture;
  refs: number;
}

const GLOBAL_TEXTURE_CACHE = new Map<string, CachedTextureEntry>();

class EnvTextureRegistry {
  private readonly acquiredKeys = new Set<string>();
  private readonly managedTextures = new Set<THREE.Texture>();
  private readonly maxAnisotropy: number;

  constructor(isMobile: boolean) {
    this.maxAnisotropy = isMobile ? 2 : 4;
  }

  acquire(key: string, factory: () => THREE.CanvasTexture): THREE.CanvasTexture {
    let entry = GLOBAL_TEXTURE_CACHE.get(key);
    if (!entry) {
      const tex = factory();
      tex.anisotropy = this.maxAnisotropy;
      entry = { texture: tex, refs: 0 };
      GLOBAL_TEXTURE_CACHE.set(key, entry);
    }
    if (!this.acquiredKeys.has(key)) {
      this.acquiredKeys.add(key);
      entry.refs += 1;
      this.managedTextures.add(entry.texture);
    }
    return entry.texture;
  }

  isManaged(tex: THREE.Texture): boolean {
    return this.managedTextures.has(tex);
  }

  releaseAll(): void {
    for (const key of this.acquiredKeys) {
      const entry = GLOBAL_TEXTURE_CACHE.get(key);
      if (!entry) continue;
      entry.refs -= 1;
      if (entry.refs <= 0) {
        entry.texture.dispose();
        GLOBAL_TEXTURE_CACHE.delete(key);
      }
    }
    this.acquiredKeys.clear();
    this.managedTextures.clear();
  }
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isLinear = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------- 2. PROCEDURAL CORRUGATED SHIPPING CONTAINER TEXTURE ----------

type ContainerPaletteId = 'olive' | 'navy' | 'rust' | 'slate' | 'sand' | 'arctic';

const CONTAINER_PALETTES: Record<ContainerPaletteId, { base: string; trim: string; text: string }> = {
  olive: { base: '#3d5642', trim: '#f59e0b', text: '#e5e7eb' },
  navy: { base: '#2a3c4e', trim: '#8b9aa8', text: '#d8dee6' },
  rust: { base: '#964b2a', trim: '#fbbf24', text: '#fef3c7' },
  slate: { base: '#434d58', trim: '#9aa6b2', text: '#d8dee6' },
  sand: { base: '#91744e', trim: '#fb923c', text: '#fef9c3' },
  arctic: { base: '#b84c20', trim: '#e0f2fe', text: '#ffffff' },
};

function generateContainerTexture(
  paletteId: ContainerPaletteId,
  stencilCode: string,
  size: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  const pal = CONTAINER_PALETTES[paletteId];
  const rng = createSeededRng(hashString(`container_${paletteId}_${stencilCode}`));

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);

  // Corrugated trapezoidal vertical steel ribs (lit edge, mid-panel, deep trough shadow)
  const ribs = 16;
  const ribW = size / ribs;
  const topRail = size * 0.1;
  const botRail = size * 0.9;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    ctx.fillStyle = shiftHex(pal.base, 22);
    ctx.fillRect(x, topRail, ribW * 0.22, botRail - topRail);
    ctx.fillStyle = shiftHex(pal.base, 6);
    ctx.fillRect(x + ribW * 0.22, topRail, ribW * 0.36, botRail - topRail);
    ctx.fillStyle = shiftHex(pal.base, -26);
    ctx.fillRect(x + ribW * 0.58, topRail, ribW * 0.26, botRail - topRail);
    ctx.fillStyle = shiftHex(pal.base, -40);
    ctx.fillRect(x + ribW * 0.84, topRail, ribW * 0.16, botRail - topRail);
  }

  // Heavy top & bottom structural steel beams
  ctx.fillStyle = shiftHex(pal.base, -22);
  ctx.fillRect(0, 0, size, topRail);
  ctx.fillRect(0, botRail, size, size - botRail);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, topRail - 2, size, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, botRail, size, 3);

  // Welded heavy steel corner brackets & vertical edge pillars
  const cornerW = size * 0.085;
  ctx.fillStyle = shiftHex(pal.base, -34);
  ctx.fillRect(0, 0, cornerW, size);
  ctx.fillRect(size - cornerW, 0, cornerW, size);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(3, 3, cornerW - 6, topRail - 6);
  ctx.fillRect(size - cornerW + 3, 3, cornerW - 6, topRail - 6);
  ctx.fillRect(3, botRail + 3, cornerW - 6, size - botRail - 6);
  ctx.fillRect(size - cornerW + 3, botRail + 3, cornerW - 6, size - botRail - 6);

  // Diagonal caution corner trim band along top header
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cornerW, topRail * 0.28, size - cornerW * 2, topRail * 0.34);

  // Military stencil plaque & bold tactical numbering
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fillRect(size * 0.14, size * 0.24, size * 0.42, size * 0.26);
  ctx.fillStyle = pal.text;
  ctx.font = `900 ${Math.round(size * 0.135)}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stencilCode, size * 0.165, size * 0.36);

  // Secondary micro stencil specs on upper-right
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.font = `700 ${Math.round(size * 0.042)}px monospace`;
  ctx.fillText('MAX GROSS 24T', size * 0.62, size * 0.27);
  ctx.fillText('APEX LEXICON CARGO', size * 0.62, size * 0.33);
  ctx.fillStyle = pal.trim;
  ctx.fillRect(size * 0.62, size * 0.38, size * 0.22, Math.max(3, size * 0.014));

  // Subtle grime & weathering streaks along bottom sill
  const grimeGrad = ctx.createLinearGradient(0, size * 0.68, 0, size);
  grimeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  grimeGrad.addColorStop(1, 'rgba(15, 18, 22, 0.42)');
  ctx.fillStyle = grimeGrad;
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  for (let i = 0; i < Math.floor(size * 0.65); i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(rng() * size, rng() * size, 2, 1 + rng() * 3);
  }

  return finalizeTexture(canvas, 1, 1);
}

// ---------- 3. INDUSTRIAL HAZARD CAUTION STRIPE TEXTURE ----------

function generateHazardTexture(repeatX: number, size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, repeatX, 1);

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, size, size);

  // Crisp 45° diagonal charcoal-black caution stripes
  const stripeW = size / 6;
  ctx.fillStyle = '#111827';
  for (let x = -size; x < size * 2; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW - size, size);
    ctx.lineTo(x - size, size);
    ctx.closePath();
    ctx.fill();
  }

  // Steel edge rails top & bottom
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, size, Math.max(3, size * 0.06));
  ctx.fillRect(0, size - Math.max(3, size * 0.06), size, Math.max(3, size * 0.06));

  // Subtle industrial wear scuffs
  const rng = createSeededRng(4207);
  for (let i = 0; i < Math.floor(size * 0.8); i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(rng() * size, rng() * size, 3, 2);
  }

  return finalizeTexture(canvas, repeatX, 1);
}

// ---------- 4. ARCHITECTURAL BUILDING / LANDMARK FACADE TEXTURE ----------

function generateBuildingTexture(
  mapSpec: DeltaMapSpec,
  repeatX: number,
  repeatY: number,
  size: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, repeatX, repeatY);

  const rng = createSeededRng(hashString(`building_${mapSpec.id}`));
  ctx.fillStyle = mapSpec.structurePrimaryHex;
  ctx.fillRect(0, 0, size, size);

  const floors = 4;
  const cols = 4;
  const floorH = size / floors;
  const colW = size / cols;

  // Architectural concrete/stone/steel panel seams
  for (let f = 0; f < floors; f++) {
    const y = f * floorH;
    ctx.fillStyle = shiftHex(mapSpec.structurePrimaryHex, f % 2 === 0 ? 6 : -6);
    ctx.fillRect(0, y, size, floorH);

    // Floor slab spandrel ledge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fillRect(0, y, size, Math.max(3, floorH * 0.1));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(0, y + Math.max(3, floorH * 0.1), size, 2);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, colW - 2, floorH - 2);

      const wx = x + colW * 0.2;
      const wy = y + floorH * 0.26;
      const ww = colW * 0.6;
      const wh = floorH * 0.48;

      if (mapSpec.id === 'zero_dam') {
        // Brutalist Zero Dam recessed dark ballistic louver vents & shadowed concrete slits (ZERO neon cyan!)
        const isVent = (f + c) % 2 === 0;
        ctx.fillStyle = '#0d1116';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        if (isVent) {
          ctx.fillStyle = '#242b33';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = '#0c1015';
          for (let l = 0; l < 6; l++) {
            ctx.fillRect(wx + 2, wy + 2 + l * (wh / 6.2), ww - 4, 2);
          }
        } else {
          const faintWarm = rng() > 0.84;
          ctx.fillStyle = faintWarm ? '#3a372f' : '#141a21';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = 'rgba(205, 214, 224, 0.08)';
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.24);
        }
      } else if (mapSpec.id === 'layali_grove') {
        // Sun-weathered Mediterranean stone masonry with recessed dark shuttered arches
        ctx.fillStyle = '#5c3424';
        ctx.fillRect(wx - ww * 0.14, wy, ww * 0.13, wh);
        ctx.fillRect(wx + ww + 1, wy, ww * 0.13, wh);
        ctx.fillStyle = '#1d1714';
        ctx.fillRect(wx, wy + wh * 0.22, ww, wh * 0.78);
        ctx.beginPath();
        ctx.arc(wx + ww * 0.5, wy + wh * 0.26, ww * 0.5, Math.PI, 0);
        ctx.fill();
        if (rng() > 0.78) {
          ctx.fillStyle = 'rgba(176, 148, 102, 0.32)';
          ctx.fillRect(wx + 3, wy + wh * 0.30, ww - 6, wh * 0.62);
        }
      } else if (mapSpec.id === 'space_city') {
        // Aerospace composite armor panels + recessed smoked observation glass (ZERO neon cyan!)
        ctx.fillStyle = '#121821';
        ctx.fillRect(x + 4, wy + wh * 0.1, colW - 8, wh * 0.72);
        const subtleInterior = rng() > 0.8;
        ctx.fillStyle = subtleInterior ? '#2a3746' : '#18212c';
        ctx.fillRect(x + 6, wy + wh * 0.16, colW - 12, wh * 0.52);
        ctx.fillStyle = 'rgba(190, 206, 224, 0.12)';
        ctx.fillRect(x + 6, wy + wh * 0.16, colW - 12, 2);
      } else if (mapSpec.id === 'brakkesh') {
        // Weathered sandstone desert fortress masonry + deep shadowed firing slits
        ctx.fillStyle = '#291e14';
        const sw = ww * 0.44;
        const sx = x + (colW - sw) * 0.5;
        ctx.fillRect(sx, wy + wh * 0.2, sw, wh * 0.8);
        ctx.beginPath();
        ctx.arc(sx + sw * 0.5, wy + wh * 0.24, sw * 0.5, Math.PI, 0);
        ctx.fill();
        if (rng() > 0.82) {
          ctx.fillStyle = 'rgba(168, 134, 82, 0.30)';
          ctx.fillRect(sx + 2, wy + wh * 0.34, sw - 4, wh * 0.54);
        }
        ctx.fillStyle = '#3d2a1b';
        ctx.fillRect(x + 6, y + floorH * 0.12, 5, 5);
        ctx.fillRect(x + colW - 11, y + floorH * 0.12, 5, 5);
      } else {
        // arctic_outpost: insulated armored steel cladding + recessed dark ballistic glass
        ctx.fillStyle = '#10151c';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh * 0.68 + 4);
        const dimWarm = rng() > 0.78;
        ctx.fillStyle = dimWarm ? '#6b5336' : '#1a232e';
        ctx.fillRect(wx, wy, ww, wh * 0.68);
        if (dimWarm) {
          ctx.fillStyle = 'rgba(210, 182, 132, 0.28)';
          ctx.fillRect(wx + 3, wy + 3, ww - 6, wh * 0.36);
        }
        ctx.fillStyle = 'rgba(195, 208, 222, 0.28)';
        ctx.fillRect(wx - 2, wy + wh * 0.68, ww + 4, 2);
      }
    }
  }

  // Subtle surface weathering noise
  for (let i = 0; i < Math.floor((size * size) / 360); i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

// ---------- 5. BEVELED CONCRETE JERSEY BARRIER TEXTURE ----------

function generateBarrierTexture(accentHex: string, size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  const rng = createSeededRng(hashString(`barrier_${accentHex}`));
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9aa8b8');
  grad.addColorStop(0.55, '#8190a1');
  grad.addColorStop(1, '#586473');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Painted chevron warning band along upper-mid section
  const bandY = size * 0.18;
  const bandH = size * 0.22;
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, bandY, size, bandH);
  ctx.fillStyle = accentHex;
  const step = size / 6;
  for (let x = -step; x < size + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, bandY);
    ctx.lineTo(x + step * 0.52, bandY);
    ctx.lineTo(x + step * 0.22, bandY + bandH);
    ctx.lineTo(x - step * 0.3, bandY + bandH);
    ctx.closePath();
    ctx.fill();
  }

  // Formwork tie holes & seam shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  for (let i = 0; i < 4; i++) {
    const hx = size * (0.14 + i * 0.24);
    ctx.beginPath();
    ctx.arc(hx, size * 0.62, Math.max(2.5, size * 0.015), 0, Math.PI * 2);
    ctx.fill();
  }

  // Grit speckle
  for (let i = 0; i < Math.floor((size * size) / 280); i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  return finalizeTexture(canvas, 1, 1);
}

// ---------- 7. HELIPAD / EXTRACTION DECAL TEXTURE ----------

function generateHelipadTexture(mapSpec: DeltaMapSpec, size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.44;
  const innerR = size * 0.36;

  // Dark landing tarmac pad disc
  ctx.fillStyle = 'rgba(15, 23, 36, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Segmented outer safety ring
  ctx.strokeStyle = mapSpec.accentHex;
  ctx.lineWidth = Math.max(5, size * 0.028);
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4 + 0.08;
    const a1 = ((i + 1) * Math.PI) / 4 - 0.08;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - ctx.lineWidth * 0.6, a0, a1);
    ctx.stroke();
  }

  // Crisp inner white circle
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = Math.max(3, size * 0.015);
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.stroke();

  // Bold Helipad 'H' symbol
  ctx.fillStyle = '#f8fafc';
  const barW = size * 0.055;
  const hH = size * 0.34;
  const hW = size * 0.25;
  ctx.fillRect(cx - hW * 0.5, cy - hH * 0.5, barW, hH);
  ctx.fillRect(cx + hW * 0.5 - barW, cy - hH * 0.5, barW, hH);
  ctx.fillRect(cx - hW * 0.5, cy - barW * 0.5, hW, barW);

  // Map code stencil below H
  ctx.fillStyle = mapSpec.accentHex;
  ctx.font = `900 ${Math.round(size * 0.07)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LZ ${mapSpec.code}`, cx, cy + innerR * 0.74);

  return finalizeTexture(canvas, 1, 1);
}

// ---------- 8. SMOOTH ATMOSPHERIC SKY DOME TEXTURE ----------

function generateSkyDomeTexture(
  weather: DeltaWeatherSpec,
  width: number,
  height: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(width, height);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  const rng = createSeededRng(hashString(`sky_${weather.id}`));
  const horizonY = height * 0.52;

  // Smooth multi-stop vertical atmospheric sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, weather.skyTopHex);
  grad.addColorStop(0.28, blendHex(weather.skyTopHex, weather.skyHorizonHex, 0.34));
  grad.addColorStop(0.47, blendHex(weather.skyTopHex, weather.skyHorizonHex, 0.82));
  grad.addColorStop(0.53, weather.skyHorizonHex);
  grad.addColorStop(0.62, weather.fogHex);
  grad.addColorStop(1.0, shiftHex(weather.fogHex, -26));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Compute equirectangular UV coordinates matching weather.sunPosition
  const [sx, sy, sz] = weather.sunPosition;
  const sLen = Math.hypot(sx, sy, sz) || 1;
  const elev = Math.asin(Math.max(-1, Math.min(1, sy / sLen))); // -pi/2..pi/2
  const azim = Math.atan2(sz, sx); // -pi..pi
  const sunU = (((azim / (Math.PI * 2)) + 1.25) % 1) * width;
  const sunV = (0.5 - elev / Math.PI) * height;

  if (weather.id === 'clear_day') {
    // Crisp sunlit halo + solar disc + feathery high cirrus wisps
    const halo = ctx.createRadialGradient(sunU, sunV, 2, sunU, sunV, width * 0.14);
    halo.addColorStop(0, 'rgba(255, 253, 240, 0.98)');
    halo.addColorStop(0.18, 'rgba(255, 245, 214, 0.65)');
    halo.addColorStop(0.55, 'rgba(186, 230, 253, 0.16)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height * 0.6);

    // Subtle sunlit cirrus clouds
    for (let i = 0; i < 14; i++) {
      const cx = rng() * width;
      const cy = height * (0.14 + rng() * 0.28);
      const cw = width * (0.08 + rng() * 0.12);
      const ch = height * (0.015 + rng() * 0.028);
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, cw);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ch / cw);
      ctx.beginPath();
      ctx.arc(0, 0, cw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (weather.id === 'golden_dusk') {
    // Rich golden-peach sunset horizon band + glowing warm low sun disc
    const duskBand = ctx.createLinearGradient(0, height * 0.34, 0, height * 0.56);
    duskBand.addColorStop(0, 'rgba(232, 139, 79, 0)');
    duskBand.addColorStop(0.65, 'rgba(251, 146, 60, 0.45)');
    duskBand.addColorStop(0.88, 'rgba(253, 224, 150, 0.55)');
    duskBand.addColorStop(1, 'rgba(232, 139, 79, 0)');
    ctx.fillStyle = duskBand;
    ctx.fillRect(0, height * 0.34, width, height * 0.24);

    const sunGlow = ctx.createRadialGradient(sunU, sunV, 2, sunU, sunV, width * 0.18);
    sunGlow.addColorStop(0, 'rgba(255, 248, 214, 1)');
    sunGlow.addColorStop(0.14, 'rgba(255, 200, 118, 0.85)');
    sunGlow.addColorStop(0.45, 'rgba(249, 115, 22, 0.28)');
    sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, width, height * 0.62);

    // Warm violet/amber sunset cloud streaks
    for (let i = 0; i < 12; i++) {
      const cx = rng() * width;
      const cy = height * (0.24 + rng() * 0.2);
      const cw = width * (0.09 + rng() * 0.14);
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, cw);
      cg.addColorStop(0, i % 2 === 0 ? 'rgba(253, 186, 116, 0.28)' : 'rgba(139, 92, 148, 0.22)');
      cg.addColorStop(1, 'rgba(253, 186, 116, 0)');
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, cw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (weather.id === 'storm_rain') {
    // Layered dark thunderhead cloud banks + moody cyan-slate horizon break
    for (let i = 0; i < 22; i++) {
      const cx = rng() * width;
      const cy = height * (0.1 + rng() * 0.38);
      const cw = width * (0.09 + rng() * 0.14);
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw);
      cg.addColorStop(0, i % 3 === 0 ? 'rgba(71, 95, 122, 0.36)' : 'rgba(12, 20, 34, 0.52)');
      cg.addColorStop(1, 'rgba(12, 20, 34, 0)');
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, cw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const breakGlow = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 12);
    breakGlow.addColorStop(0, 'rgba(125, 211, 252, 0)');
    breakGlow.addColorStop(0.55, 'rgba(148, 197, 232, 0.16)');
    breakGlow.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = breakGlow;
    ctx.fillRect(0, horizonY - 26, width, 38);
  } else if (weather.id === 'sandstorm') {
    // Dense ochre horizon veil + diffused high desert sun disc
    const veil = ctx.createLinearGradient(0, height * 0.3, 0, height * 0.62);
    veil.addColorStop(0, 'rgba(201, 147, 82, 0)');
    veil.addColorStop(0.55, 'rgba(218, 165, 98, 0.48)');
    veil.addColorStop(1, 'rgba(168, 120, 67, 0.15)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, height * 0.3, width, height * 0.34);

    const veiledSun = ctx.createRadialGradient(sunU, sunV, 3, sunU, sunV, width * 0.16);
    veiledSun.addColorStop(0, 'rgba(255, 238, 196, 0.85)');
    veiledSun.addColorStop(0.32, 'rgba(251, 191, 114, 0.35)');
    veiledSun.addColorStop(1, 'rgba(251, 191, 114, 0)');
    ctx.fillStyle = veiledSun;
    ctx.fillRect(0, 0, width, height * 0.6);
  } else if (weather.id === 'dense_fog') {
    // Layered silver-slate fog banks with diffused overcast sun glow
    const fogBand = ctx.createLinearGradient(0, height * 0.25, 0, height * 0.65);
    fogBand.addColorStop(0, 'rgba(186, 199, 210, 0)');
    fogBand.addColorStop(0.55, 'rgba(196, 208, 218, 0.52)');
    fogBand.addColorStop(1, 'rgba(141, 155, 166, 0.25)');
    ctx.fillStyle = fogBand;
    ctx.fillRect(0, height * 0.25, width, height * 0.42);

    const softSun = ctx.createRadialGradient(sunU, sunV, 4, sunU, sunV, width * 0.2);
    softSun.addColorStop(0, 'rgba(241, 245, 249, 0.58)');
    softSun.addColorStop(0.4, 'rgba(203, 213, 225, 0.24)');
    softSun.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = softSun;
    ctx.fillRect(0, 0, width, height * 0.6);
  } else if (weather.id === 'emp_eclipse') {
    // Dark tactical indigo sky + starry upper dome + glowing solar eclipse corona + cyan horizon aura
    const starCount = width >= 512 ? 120 : 64;
    for (let i = 0; i < starCount; i++) {
      const x = rng() * width;
      const y = rng() * (height * 0.42);
      const r = 0.6 + rng() * 1.1;
      ctx.fillStyle = `rgba(224, 242, 254, ${(0.3 + rng() * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const empBand = ctx.createLinearGradient(0, height * 0.4, 0, height * 0.56);
    empBand.addColorStop(0, 'rgba(56, 189, 248, 0)');
    empBand.addColorStop(0.65, 'rgba(56, 189, 248, 0.26)');
    empBand.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = empBand;
    ctx.fillRect(0, height * 0.4, width, height * 0.16);

    const corona = ctx.createRadialGradient(sunU, sunV, width * 0.018, sunU, sunV, width * 0.13);
    corona.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    corona.addColorStop(0.24, 'rgba(245, 158, 11, 0.58)');
    corona.addColorStop(0.55, 'rgba(56, 189, 248, 0.18)');
    corona.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, width, height * 0.6);

    // Dark occulted lunar silhouette at center of eclipse
    ctx.fillStyle = '#05070e';
    ctx.beginPath();
    ctx.arc(sunU, sunV, width * 0.022, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // blizzard_night & aurora_night: crisp arctic starfield + pale ice-blue moon + ethereal aurora borealis curtains!
    const isAurora = weather.id === 'aurora_night';
    const starCount = width >= 512 ? 150 : 85;
    for (let i = 0; i < starCount; i++) {
      const x = rng() * width;
      const y = rng() * (height * 0.44);
      const r = 0.6 + rng() * 1.25;
      const alpha = 0.35 + rng() * 0.6;
      ctx.fillStyle = i % 5 === 0 ? `rgba(186, 230, 253, ${alpha})` : `rgba(241, 245, 249, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Undulating Arctic Aurora Borealis ribbons (boosted emerald-cyan-violet for aurora_night)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ribbonGain = isAurora ? 1.55 : 1.0;
    for (let ribbon = 0; ribbon < 3; ribbon++) {
      const baseY = height * (0.17 + ribbon * 0.065);
      const ribbonGrad = ctx.createLinearGradient(0, baseY - height * 0.09, 0, baseY + height * 0.08);
      if (ribbon === 0) {
        ribbonGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
        ribbonGrad.addColorStop(0.45, `rgba(52, 211, 153, ${Math.min(0.62, 0.34 * ribbonGain)})`);
        ribbonGrad.addColorStop(0.75, `rgba(56, 189, 248, ${Math.min(0.45, 0.24 * ribbonGain)})`);
        ribbonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (ribbon === 1) {
        ribbonGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
        ribbonGrad.addColorStop(0.5, `rgba(34, 211, 238, ${Math.min(0.52, 0.28 * ribbonGain)})`);
        ribbonGrad.addColorStop(0.85, `rgba(16, 185, 129, ${Math.min(0.32, 0.16 * ribbonGain)})`);
        ribbonGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      } else {
        ribbonGrad.addColorStop(0, 'rgba(167, 139, 250, 0)');
        ribbonGrad.addColorStop(0.5, `rgba(129, 140, 248, ${Math.min(0.42, 0.22 * ribbonGain)})`);
        ribbonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = ribbonGrad;
      ctx.beginPath();
      const segs = 28;
      ctx.moveTo(0, baseY + height * 0.09);
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const px = u * width;
        const wave =
          Math.sin(u * Math.PI * (3 + ribbon) + ribbon * 1.7) * (height * 0.036) +
          Math.cos(u * Math.PI * 5 + ribbon) * (height * 0.014);
        ctx.lineTo(px, baseY - height * 0.07 + wave);
      }
      ctx.lineTo(width, baseY + height * 0.09);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Pale ice-blue arctic moon & soft lunar halo
    const moonGlow = ctx.createRadialGradient(sunU, sunV, 2, sunU, sunV, width * 0.1);
    moonGlow.addColorStop(0, 'rgba(232, 246, 255, 0.98)');
    moonGlow.addColorStop(0.16, 'rgba(186, 230, 253, 0.65)');
    moonGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
    moonGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, width, height * 0.56);
  }

  const tex = finalizeTexture(canvas, 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ---------- 9. SOFT RADIAL PARTICLE SPRITE TEXTURE ----------

function generateSoftParticleTexture(size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.4, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.75, 'rgba(255, 255, 255, 0.18)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  return finalizeTexture(canvas, 1, 1);
}

/** Organic irregular wet rain-puddle alpha mask (1 shared 128x128 CanvasTexture, zero hard circles!). */
function generatePuddleMaskTexture(size = 128): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  ctx.clearRect(0, 0, size, size);
  // Compose 4 overlapping organic radial lobes for realistic pooled tarmac rainwater edges
  const lobes: Array<[number, number, number, number, number]> = [
    [0.48, 0.5, 0.42, 0.34, 0.96],
    [0.64, 0.44, 0.28, 0.24, 0.85],
    [0.34, 0.58, 0.26, 0.22, 0.82],
    [0.54, 0.64, 0.24, 0.18, 0.72],
  ];
  for (const [cx, cy, rx, ry, alpha] of lobes) {
    ctx.save();
    ctx.translate(cx * size, cy * size);
    ctx.scale(rx / ry, 1);
    const r = ry * size;
    const g = ctx.createRadialGradient(0, 0, r * 0.18, 0, 0, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.58, `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(2)})`);
    g.addColorStop(0.84, `rgba(255, 255, 255, ${(alpha * 0.2).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = finalizeTexture(canvas, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Soft depth-fading volumetric floodlight god-ray gradient (bright lamp head -> feathered zero at ground). */
function generateVolumetricShaftTexture(w = 64, h = 128): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(w, h);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  ctx.clearRect(0, 0, w, h);
  // Vertical atmospheric falloff (top UV=1 at lamp head -> bottom UV=0 dissolves smoothly to 0)
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vGrad.addColorStop(0.08, 'rgba(255, 255, 255, 0.88)');
  vGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.44)');
  vGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.14)');
  vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical streak softness so cylindrical cone walls look like misty air scatter
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.35)');
  hGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.95)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
  hGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.95)');
  hGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.35)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = finalizeTexture(canvas, 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ==================== ANIMATION REGISTRATION TYPES ====================

interface EnvAnimHooks {
  rotators: Array<{ obj: THREE.Object3D; speedY: number }>;
  blinkers: Array<{ mat: THREE.MeshBasicMaterial; phase: number; speed: number; minOp: number; maxOp: number }>;
  pulses: Array<{ obj: THREE.Object3D; baseScale: number; amp: number; speed: number; phase: number }>;
  swayers: Array<{ obj: THREE.Object3D; baseRotZ: number; amp: number; speed: number; phase: number }>;
  waterMat?: THREE.MeshStandardMaterial;
  auroraRing?: THREE.Mesh;
}

// ==================== SHARED INSTANCED MESH HELPER ====================

function createInstancedBoxes(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  transforms: Array<{
    x: number;
    y: number;
    z: number;
    rx?: number;
    ry?: number;
    rz?: number;
    sx?: number;
    sy?: number;
    sz?: number;
  }>
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// ==================== CINEMATIC WET PUDDLES & VOLUMETRIC FLOODLIGHT SHAFTS ====================

function buildWetPuddleReflections(
  root: THREE.Group,
  mapSpec: DeltaMapSpec,
  weather: DeltaWeatherSpec,
  arenaMode: 'range' | 'roam',
  isMobile: boolean,
  textures: EnvTextureRegistry
): void {
  const isRain = weather.id === 'storm_rain' || mapSpec.id === 'sanhok_jungle';
  // Keep dry desert sand puddle-free unless raining; concrete/asphalt aprons always carry realistic damp patches!
  if (!isRain && mapSpec.id === 'brakkesh') return;

  const puddleMask = textures.acquire('puddle:mask:128', () => generatePuddleMaskTexture(128));
  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  puddleGeo.rotateX(-Math.PI / 2);

  const puddleMat = new THREE.MeshStandardMaterial({
    color: isRain ? 0x161f28 : 0x1e262f,
    alphaMap: puddleMask,
    roughness: isRain ? 0.04 : 0.05,
    metalness: 0.28,
    envMapIntensity: isRain ? 1.85 : 1.65,
    transparent: true,
    opacity: isRain ? 0.86 : 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  // Curated irregular organic rain-puddle placements across concrete tarmac aprons (clear of UI clutter)
  const layout: Array<[number, number, number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-3.8, 12.2, 5.4, 3.6, 0.35],
          [5.2, 8.6, 4.8, 3.1, -0.52],
          [-11.2, 1.4, 6.2, 3.8, 0.88],
          [10.8, -1.8, 5.2, 3.4, -0.24],
          [-2.6, -12.8, 6.4, 4.1, 0.18],
          [4.4, -18.4, 5.0, 3.2, -0.74],
          [-14.6, -13.2, 4.6, 3.0, 1.12],
          [13.4, 11.4, 4.9, 3.3, 0.44],
          [-0.8, 2.2, 4.2, 2.8, -0.95],
          [9.2, -14.6, 5.6, 3.4, 0.62],
        ]
      : [
          [-4.2, -4.4, 4.8, 3.1, 0.32],
          [3.6, -6.8, 5.2, 3.4, -0.48],
          [-9.2, -13.2, 5.6, 3.6, 0.74],
          [8.4, -12.6, 4.8, 3.0, -0.28],
          [-1.8, -15.4, 5.8, 3.5, 0.16],
          [4.8, -21.2, 6.2, 3.8, -0.66],
          [-7.6, -22.6, 5.4, 3.3, 0.92],
          [0.6, -25.2, 6.8, 3.9, -0.15],
          [-5.2, -8.8, 4.0, 2.7, 1.18],
          [6.6, -17.4, 4.6, 2.9, -0.82],
        ];

  const maxPuddles = isMobile ? 6 : 10;
  const puddleGroup = new THREE.Group();
  puddleGroup.name = 'cinema_wet_puddles';
  for (let i = 0; i < Math.min(maxPuddles, layout.length); i++) {
    const [x, z, w, d, yaw] = layout[i];
    const patch = new THREE.Mesh(puddleGeo, puddleMat);
    patch.position.set(x, 0.014, z);
    patch.rotation.y = yaw;
    patch.scale.set(w, 1, d);
    patch.receiveShadow = !isMobile;
    patch.renderOrder = -1;
    puddleGroup.add(patch);
  }
  freezeStaticHierarchy(puddleGroup, { castShadow: false, receiveShadow: !isMobile });
  root.add(puddleGroup);
}

function buildVolumetricFloodlightShafts(
  root: THREE.Group,
  mapSpec: DeltaMapSpec,
  weather: DeltaWeatherSpec,
  arenaMode: 'range' | 'roam',
  isMobile: boolean,
  textures: EnvTextureRegistry,
  anims: EnvAnimHooks
): void {
  const isNightOrStorm = weather.id === 'storm_rain' || weather.id === 'blizzard_night';
  const isDusk = weather.id === 'golden_dusk';
  const shaftTex = textures.acquire('volumetric:shaft:64x128', () => generateVolumetricShaftTexture(64, 128));

  const beamHex = isNightOrStorm ? 0xd2e2f5 : isDusk ? 0xffc785 : 0xffe4bc;
  const baseOpacity = isNightOrStorm ? 0.145 : isDusk ? 0.105 : 0.075;

  const damShaftMat = new THREE.MeshBasicMaterial({
    color: beamHex,
    map: shaftTex,
    transparent: true,
    opacity: baseOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });

  const towerShaftMat = new THREE.MeshBasicMaterial({
    color: isNightOrStorm ? 0xe0ecfa : 0xffdfb0,
    map: shaftTex,
    transparent: true,
    opacity: baseOpacity * 1.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });

  const shaftsGroup = new THREE.Group();
  shaftsGroup.name = 'cinema_volumetric_floodlights';

  const isRoam = arenaMode === 'roam';
  const maxTotalCones = isMobile ? 4 : 8;
  let spawned = 0;

  // 1. Zero Dam Crest Floodlight God-Ray Shafts (up to 4 desktop / 2 mobile)
  if (mapSpec.landmarkType === 'dam') {
    const damZ = isRoam ? -43 : -58;
    const damScaleY = isRoam ? 1.32 : 1.06;
    const damScaleX = isRoam ? 1.48 : 1.18;
    const lampY = 17.4 * damScaleY;
    const lampZ = damZ + 2.3 * (isRoam ? 1.32 : 1.12);
    const crestXs = isMobile ? [-8.0, 8.0] : [-16.0, -8.0, 0.0, 8.0];
    const shaftLen = isRoam ? 24.5 : 20.5;
    const damConeGeo = new THREE.CylinderGeometry(0.45, 4.4, shaftLen, 14, 1, true);
    damConeGeo.translate(0, -shaftLen * 0.5, 0);

    for (let i = 0; i < crestXs.length && spawned < maxTotalCones; i++) {
      const cone = new THREE.Mesh(damConeGeo, damShaftMat);
      cone.position.set(crestXs[i] * damScaleX, lampY, lampZ);
      cone.rotation.x = 0.42;
      cone.rotation.z = crestXs[i] < 0 ? 0.08 : crestXs[i] > 0 ? -0.08 : 0;
      cone.renderOrder = 4;
      cone.updateMatrix();
      cone.matrixAutoUpdate = false;
      shaftsGroup.add(cone);
      spawned++;
    }
  }

  // 2. Flanking Watchtower Searchlight Cones (2 on mobile / up to 4 on desktop; gentle sway!)
  const towerPositions: Array<[number, number, number]> =
    mapSpec.landmarkType === 'dam'
      ? isRoam
        ? [
            [-31.5, -30.5, -0.35],
            [31.5, -30.5, 0.35],
          ]
        : [
            [-26.5, -39.5, -0.32],
            [26.5, -39.5, 0.32],
          ]
      : isRoam
        ? [
            [-25.0, -24.0, -0.34],
            [25.0, -24.0, 0.34],
          ]
        : [
            [-22.0, -32.0, -0.32],
            [22.0, -32.0, 0.32],
          ];

  const towerY = isRoam ? 10.2 : 9.2;
  const towerLen = isRoam ? 17.5 : 16.0;
  const towerConeGeo = new THREE.CylinderGeometry(0.32, 3.2, towerLen, 12, 1, true);
  towerConeGeo.translate(0, -towerLen * 0.5, 0);

  for (let i = 0; i < towerPositions.length && spawned < maxTotalCones; i++) {
    const [tx, tz, tiltZ] = towerPositions[i];
    const pivot = new THREE.Group();
    pivot.position.set(tx, towerY, tz + 1.8);
    pivot.rotation.x = 0.52;
    pivot.rotation.z = tiltZ;

    const beam = new THREE.Mesh(towerConeGeo, towerShaftMat);
    beam.renderOrder = 4;
    pivot.add(beam);
    shaftsGroup.add(pivot);
    anims.swayers.push({
      obj: pivot,
      baseRotZ: tiltZ,
      amp: 0.14,
      speed: 0.38 + i * 0.09,
      phase: i * 1.9,
    });
    spawned++;
  }

  root.add(shaftsGroup);
}

// ==================== 5 BESPOKE MAP LANDMARK BUILDERS ====================

interface LandmarkBuildContext {
  root: THREE.Group;
  mapSpec: DeltaMapSpec;
  weather: DeltaWeatherSpec;
  arenaMode: 'range' | 'roam';
  isMobile: boolean;
  textures: EnvTextureRegistry;
  anims: EnvAnimHooks;
  glbSwaps: GlbSwapHandle[];
  abortSignal: AbortSignal;
  isSciFiMp: boolean;
}

function mountWatchtowerGlb(
  parent: THREE.Group,
  ctx: LandmarkBuildContext,
  x: number,
  z: number,
  yawRad: number,
  scaleScalar = 1.0
): void {
  const towerAnchor = new THREE.Group();
  towerAnchor.position.set(x, 0, z);
  towerAnchor.rotation.y = yawRad;
  towerAnchor.name = `watchtower_${Math.round(x)}_${Math.round(z)}`;

  // Baked soft contact-shadow AO decal grounding the concrete watchtower base (Desktop + Mobile!)
  towerAnchor.add(createContactShadowDecal(7.4 * scaleScalar, 7.4 * scaleScalar, 0.78));

  // Minimal dark concrete silhouette fallback while GLB streams (<40ms)
  const fallback = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x5c6166,
    roughness: 0.9,
    metalness: 0.05,
  });
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 9.6, 4.4), baseMat);
  baseBox.position.y = 4.8;
  fallback.add(baseBox);
  towerAnchor.add(fallback);
  parent.add(towerAnchor);

  const swap = mountGlbAsync(
    towerAnchor,
    fallback,
    'env_military_watchtower',
    undefined,
    {
      signal: ctx.abortSignal,
      isMobile: ctx.isMobile,
      castShadow: !ctx.isMobile,
      receiveShadow: !ctx.isMobile,
      freezeStatic: true,
      scale: scaleScalar,
      envMapIntensity: 0.95,
      delayMs: 520,
    }
  );
  ctx.glbSwaps.push(swap);
}

function buildZeroDamLandmarks(ctx: LandmarkBuildContext): void {
  const { root, arenaMode, isMobile, glbSwaps, abortSignal } = ctx;
  const damGroup = new THREE.Group();
  damGroup.name = 'landmark_zero_dam';

  const isRoam = arenaMode === 'roam';
  // Roam keeps its 10/10 placement (-43, 1.48x); Range pulls back to -58 at 1.18x/1.06x so full dam + ochre cranes + 30% dawn clouds frame cleanly!
  const damZ = isRoam ? -43 : -58;
  const damScale: [number, number, number] = isRoam ? [1.48, 1.32, 1.32] : [1.18, 1.06, 1.12];

  // 1. Monumental Blender 4.0 Delta Force Zero Dam Hydroelectric Superstructure
  const damAnchor = new THREE.Group();
  damAnchor.position.set(0, 0, damZ);
  damAnchor.name = 'zero_dam_glb_anchor';

  // Instant subtle raw-concrete silhouette fallback while GLB streams (ZERO bright teal / cyan boxes!)
  const damFallback = new THREE.Group();
  const fallbackMat = new THREE.MeshStandardMaterial({
    color: 0x5f656a,
    roughness: 0.9,
    metalness: 0.05,
  });
  applyPBRTextureSetToMaterial(fallbackMat, 'concrete_weathered', 8, 3, 0.9, {
    isMobile,
    applyAlbedo: true,
    roughness: 0.9,
    metalness: 0.04,
  });
  const wallSil = new THREE.Mesh(
    new THREE.BoxGeometry(isRoam ? 64 : 52, isRoam ? 19 : 15, 8),
    fallbackMat
  );
  wallSil.position.set(0, isRoam ? 9.5 : 7.5, -2.5);
  damFallback.add(wallSil);
  damAnchor.add(damFallback);
  damGroup.add(damAnchor);

  const damSwap = mountGlbAsync(
    damAnchor,
    damFallback,
    'env_zero_dam_backdrop',
    undefined,
    {
      signal: abortSignal,
      isMobile,
      castShadow: false,
      receiveShadow: !isMobile,
      freezeStatic: true,
      scale: damScale,
      envMapIntensity: 0.92,
      delayMs: 180,
    }
  );
  glbSwaps.push(damSwap);

  // 2. Realistic dark steel-gray tailrace reservoir water reflecting panoramic sky (ZERO neon teal / cyan foam!)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x243038,
    roughness: 0.14,
    metalness: 0.44,
    envMapIntensity: 1.25,
  });
  const spillwayBasin = new THREE.Mesh(new THREE.PlaneGeometry(76, 10.5), waterMat);
  spillwayBasin.rotation.x = -Math.PI / 2;
  spillwayBasin.position.set(0, 0.08, damZ + 8.8);
  spillwayBasin.receiveShadow = !isMobile;
  damGroup.add(spillwayBasin);

  // 3. Flanking Reinforced-Concrete Military Watchtowers (Blender 4.0 GLB, freezeStatic)
  const watchtowerSpots: Array<[number, number, number]> = isRoam
    ? [
        [-31.5, -30.5, 0.42],
        [31.5, -30.5, -0.42],
      ]
    : [
        [-26.5, -39.5, 0.34],
        [26.5, -39.5, -0.34],
      ];
  const watchtowerScale = isRoam ? 1.08 : 0.96;
  for (const [tx, tz, yaw] of watchtowerSpots) {
    mountWatchtowerGlb(damGroup, ctx, tx, tz, yaw, watchtowerScale);
  }

  // 4. Roam side brutalist turbine powerhouse walls bound to shared Megascans bunker_facade PBR (ZERO cyan windows!)
  if (arenaMode === 'roam') {
    const bunkerMat = new THREE.MeshStandardMaterial({
      color: 0x6b7075,
      roughness: 0.88,
      metalness: 0.08,
    });
    applyPBRTextureSetToMaterial(bunkerMat, 'bunker_facade', 3, 2, 0.92, {
      isMobile,
      applyAlbedo: true,
      roughness: 0.88,
      metalness: 0.08,
    });
    const sideBuildingGeo = new THREE.BoxGeometry(10, 13.5, 24);
    for (const sx of [-37.5, 37.5]) {
      const powerhouse = new THREE.Mesh(sideBuildingGeo, bunkerMat);
      powerhouse.position.set(sx, 6.75, -4);
      powerhouse.receiveShadow = !isMobile;
      damGroup.add(powerhouse);
    }
    const southDamBlock = new THREE.Mesh(new THREE.BoxGeometry(46, 11.5, 9), bunkerMat);
    southDamBlock.position.set(0, 5.75, 38);
    southDamBlock.receiveShadow = !isMobile;
    damGroup.add(southDamBlock);
  }

  freezeStaticHierarchy(damGroup, { castShadow: false, receiveShadow: !isMobile });
  root.add(damGroup);
}

function buildLayaliGroveLandmarks(ctx: LandmarkBuildContext): void {
  const { root, mapSpec, arenaMode, isMobile, textures, anims } = ctx;
  const texSize = isMobile ? 256 : 512;
  const groveGroup = new THREE.Group();
  groveGroup.name = 'landmark_layali_grove';

  const villaTex = textures.acquire(`building:layali_grove:${texSize}`, () =>
    generateBuildingTexture(mapSpec, 3, 2, texSize)
  );
  const villaWallMat = new THREE.MeshStandardMaterial({
    map: villaTex,
    roughness: 0.84,
    metalness: 0.06,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcbb699,
    roughness: 0.86,
    metalness: 0.04,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0x9c482d,
    roughness: 0.72,
    metalness: 0.08,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x5c5346,
    roughness: 0.94,
    metalness: 0.02,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4f3926,
    roughness: 0.92,
  });
  const cypressMat = new THREE.MeshStandardMaterial({
    color: 0x2d4a31,
    roughness: 0.86,
  });
  const cypressUpperMat = new THREE.MeshStandardMaterial({
    color: 0x3b613c,
    roughness: 0.84,
  });
  const warmLanternMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  const villaZ = arenaMode === 'roam' ? -41 : -40;

  // Raised hillside limestone retaining terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(62, 4.5, 16), stoneTrimMat);
  terrace.position.set(0, 2.25, villaZ);
  groveGroup.add(terrace);

  // Main Mediterranean Stone Villa Wing
  const villaBody = new THREE.Mesh(new THREE.BoxGeometry(34, 10.5, 11), villaWallMat);
  villaBody.position.set(2, 9.6, villaZ - 1.5);
  groveGroup.add(villaBody);

  // Sloped Terracotta Roof Prism
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(21, 5.2, 4), terracottaMat);
  mainRoof.position.set(2, 17.3, villaZ - 1.5);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.22, 1, 0.56);
  groveGroup.add(mainRoof);

  // Ground-level Arched Stone Colonnade Portico (5 bays — InstancedMesh batched!)
  const archTransforms: Array<{ x: number; y: number; z: number }> = [];
  const lanternTransforms: Array<{ x: number; y: number; z: number }> = [];
  const colTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (let i = -2; i <= 2; i++) {
    const cx = 2 + i * 5.2;
    archTransforms.push({ x: cx, y: 7.2, z: villaZ + 4.4 });
    lanternTransforms.push({ x: cx, y: 8.6, z: villaZ + 4.6 });
  }
  for (let i = -2; i <= 3; i++) {
    colTransforms.push({ x: 2 + (i - 0.5) * 5.2, y: 6.2, z: villaZ + 4.4 });
  }
  groveGroup.add(
    createInstancedBoxes(new THREE.TorusGeometry(2.1, 0.42, 6, 12, Math.PI), stoneTrimMat, archTransforms)
  );
  groveGroup.add(
    createInstancedBoxes(new THREE.SphereGeometry(0.24, 6, 5), warmLanternMat, lanternTransforms)
  );
  groveGroup.add(
    createInstancedBoxes(new THREE.BoxGeometry(0.9, 5.2, 0.9), stoneTrimMat, colTransforms)
  );

  // Asymmetric Villa Bell / Watchtower on East end
  const bellTower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 20.5, 7.2), villaWallMat);
  bellTower.position.set(20.5, 12.2, villaZ - 1.0);
  groveGroup.add(bellTower);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 4.2, 4), terracottaMat);
  towerRoof.position.set(20.5, 24.4, villaZ - 1.0);
  towerRoof.rotation.y = Math.PI / 4;
  groveGroup.add(towerRoof);

  // Armored Concrete Radar Bunker Plinth on West Ridge (replaces ConeGeometry pyramid)
  const radarHill = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.8, 7.2), cliffMat);
  radarHill.position.set(-28, 3.4, villaZ - 2);
  groveGroup.add(radarHill);

  const radarSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.65,
  });
  const radarPed = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 5.2, 8), radarSteelMat);
  radarPed.position.set(-28, 9.4, villaZ - 2);
  groveGroup.add(radarPed);

  const radarSpinPivot = new THREE.Group();
  radarSpinPivot.position.set(-28, 12.6, villaZ - 2);
  const dishBowl = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.44),
    new THREE.MeshStandardMaterial({
      color: 0xcbd3dc,
      roughness: 0.4,
      metalness: 0.42,
      side: THREE.DoubleSide,
    })
  );
  dishBowl.rotation.x = Math.PI * 0.62;
  radarSpinPivot.add(dishBowl);
  const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 6), radarSteelMat);
  dishFeed.position.set(0, 0.8, 1.4);
  dishFeed.rotation.x = Math.PI * 0.35;
  radarSpinPivot.add(dishFeed);
  groveGroup.add(radarSpinPivot);
  anims.rotators.push({ obj: radarSpinPivot, speedY: 0.55 });

  // Perimeter rocky canyon horizon is now provided globally by Blender env_combat_terrain_ring.glb!

  // Instanced Mediterranean Cypress Tree Groves (trunks + 2-tier layered tapered foliage cones)
  const treeCoords: Array<[number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-22, -31, 1.15],
          [-17, -33, 0.95],
          [-11, -31, 1.05],
          [13, -32, 1.1],
          [26, -32, 1.2],
          [31, -24, 1.0],
          [33, -12, 1.18],
          [32, 4, 0.95],
          [33, 18, 1.12],
          [-31, -20, 1.15],
          [-33, -6, 1.0],
          [-32, 10, 1.22],
          [-31, 22, 0.98],
          [-18, 33, 1.12],
          [-6, 34, 1.02],
          [10, 34, 1.16],
          [22, 33, 1.0],
        ]
      : [
          [-20, -24, 1.05],
          [-16, -31, 1.2],
          [-11, -33, 0.98],
          [11, -33, 1.05],
          [16, -29, 1.18],
          [21, -22, 1.02],
          [-24, -14, 1.12],
          [24, -14, 1.1],
        ];

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.6, 6);
  const coneLowGeo = new THREE.ConeGeometry(1.55, 5.4, 7);
  const coneHighGeo = new THREE.ConeGeometry(1.1, 4.6, 7);

  groveGroup.add(
    createInstancedBoxes(
      trunkGeo,
      trunkMat,
      treeCoords.map(([x, z, s]) => ({ x, y: 1.3 * s, z, sx: s, sy: s, sz: s }))
    )
  );
  groveGroup.add(
    createInstancedBoxes(
      coneLowGeo,
      cypressMat,
      treeCoords.map(([x, z, s], i) => ({ x, y: 4.3 * s, z, ry: i * 0.6, sx: s, sy: s, sz: s }))
    )
  );
  groveGroup.add(
    createInstancedBoxes(
      coneHighGeo,
      cypressUpperMat,
      treeCoords.map(([x, z, s], i) => ({ x, y: 7.4 * s, z, ry: i * 0.9, sx: s, sy: s, sz: s }))
    )
  );

  // Secondary Villa Side Pavilions in roam mode
  if (arenaMode === 'roam') {
    for (const sx of [-36, 36]) {
      const annex = new THREE.Mesh(new THREE.BoxGeometry(9, 8.5, 16), villaWallMat);
      annex.position.set(sx, 4.25, 0);
      groveGroup.add(annex);
      const annexRoof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.6, 4), terracottaMat);
      annexRoof.position.set(sx, 10.2, 0);
      annexRoof.rotation.y = Math.PI / 4;
      annexRoof.scale.set(0.65, 1, 1.1);
      groveGroup.add(annexRoof);
    }
  }

  root.add(groveGroup);
}

function buildSpaceCityLandmarks(ctx: LandmarkBuildContext): void {
  const { root, mapSpec, arenaMode, isMobile, textures, anims } = ctx;
  const texSize = isMobile ? 256 : 512;
  const spaceGroup = new THREE.Group();
  spaceGroup.name = 'landmark_space_city';

  const facadeTex = textures.acquire(`building:space_city:${texSize}`, () =>
    generateBuildingTexture(mapSpec, 2, 3, texSize)
  );
  const hazardTex = textures.acquire(`hazard:3:${texSize}`, () => generateHazardTexture(3, texSize));

  const whiteHullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.35,
  });
  const redGantryMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.42,
    metalness: 0.48,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.72,
  });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.52,
    roughness: 0.14,
    metalness: 0.82,
  });
  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.64,
    metalness: 0.28,
  });
  applyPBRTextureSetToMaterial(buildingMat, 'bunker_facade', 2, 2, 0.8, {
    isMobile,
    applyAlbedo: false,
    roughness: 0.64,
    metalness: 0.28,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.25,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0xb89348 });
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xd94638, transparent: true, opacity: 0.92 });

  const padZ = arenaMode === 'roam' ? -44 : -42;

  // Raised concrete launchpad deck + flame trench + hazard edge
  const padDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 18), darkMetalMat);
  padDeck.position.set(-2, 1.6, padZ);
  spaceGroup.add(padDeck);
  const padHazard = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.65, 18.4), hazardMat);
  padHazard.position.set(-2, 3.0, padZ);
  spaceGroup.add(padHazard);

  // Towering Red-White Aerospace Lattice Launch Gantry
  const gantryX = -8.5;
  const gantryH = 29;
  const colGeo = new THREE.BoxGeometry(0.85, gantryH, 0.85);
  for (const dx of [-2.4, 2.4]) {
    for (const dz of [-2.4, 2.4]) {
      const col = new THREE.Mesh(colGeo, redGantryMat);
      col.position.set(gantryX + dx, 3.2 + gantryH * 0.5, padZ + dz);
      spaceGroup.add(col);
    }
  }
  // Alternating red/white service decks + umbilical arms
  const deckGeo = new THREE.BoxGeometry(6.2, 0.65, 6.2);
  for (let lv = 0; lv < 6; lv++) {
    const deck = new THREE.Mesh(deckGeo, lv % 2 === 0 ? whiteHullMat : redGantryMat);
    deck.position.set(gantryX, 6.6 + lv * 4.4, padZ);
    spaceGroup.add(deck);
  }
  const swingArm = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.75, 1.1), whiteHullMat);
  swingArm.position.set(gantryX + 5.2, 21.5, padZ);
  spaceGroup.add(swingArm);

  const gantryBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), redBeaconMat);
  gantryBeacon.position.set(gantryX, 3.2 + gantryH + 0.9, padZ);
  spaceGroup.add(gantryBeacon);
  anims.blinkers.push({ mat: redBeaconMat, phase: 0, speed: 2.8, minOp: 0.2, maxOp: 1.0 });

  // Vertical Orbital Rocket Silhouette on Launchpad
  const rocketX = 1.6;
  const rocketCore = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 21, 14), whiteHullMat);
  rocketCore.position.set(rocketX, 13.7, padZ);
  spaceGroup.add(rocketCore);

  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.22, 2.6, 14), darkMetalMat);
  interstage.position.set(rocketX, 18.2, padZ);
  spaceGroup.add(interstage);

  const fairing = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.4, 14), whiteHullMat);
  fairing.position.set(rocketX, 27.4, padZ);
  spaceGroup.add(fairing);

  // Twin side boosters
  const boosterGeo = new THREE.CylinderGeometry(0.95, 1.02, 12.5, 10);
  const boosterCapGeo = new THREE.ConeGeometry(0.95, 2.4, 10);
  for (const bx of [-3.15, 3.15]) {
    const booster = new THREE.Mesh(boosterGeo, whiteHullMat);
    booster.position.set(rocketX + bx, 9.6, padZ);
    spaceGroup.add(booster);
    const cap = new THREE.Mesh(boosterCapGeo, redGantryMat);
    cap.position.set(rocketX + bx, 17.0, padZ);
    spaceGroup.add(cap);
  }

  // Futuristic Curved Glass Mission Control Tower (East flank)
  const ctrlX = arenaMode === 'roam' ? 31 : 22;
  const ctrlZ = arenaMode === 'roam' ? -37 : -35;
  const ctrlShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.5, 16, 10), buildingMat);
  ctrlShaft.position.set(ctrlX, 8, ctrlZ);
  spaceGroup.add(ctrlShaft);
  const ctrlDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 4.6, 4.2, 12), towerGlassMat);
  ctrlDeck.position.set(ctrlX, 17.8, ctrlZ);
  spaceGroup.add(ctrlDeck);
  const ctrlCap = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.0, 1.0, 12), whiteHullMat);
  ctrlCap.position.set(ctrlX, 20.4, ctrlZ);
  spaceGroup.add(ctrlCap);
  const ctrlRing = new THREE.Mesh(new THREE.TorusGeometry(7.0, 0.18, 8, 24), cyanGlowMat);
  ctrlRing.rotation.x = Math.PI / 2;
  ctrlRing.position.set(ctrlX, 19.9, ctrlZ);
  spaceGroup.add(ctrlRing);
  const ctrlSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 7.5, 6), whiteHullMat);
  ctrlSpire.position.set(ctrlX, 24.4, ctrlZ);
  spaceGroup.add(ctrlSpire);

  // Twin Parabolic Aerospace Satellite Dishes (West flank)
  const dishPositions: Array<[number, number]> =
    arenaMode === 'roam'
      ? [
          [-29, -33],
          [-35, -14],
        ]
      : [
          [-21, -33],
          [-26, -24],
        ];
  for (let i = 0; i < dishPositions.length; i++) {
    const [dx, dz] = dishPositions[i];
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 4.4, 8), darkMetalMat);
    base.position.set(dx, 2.2, dz);
    spaceGroup.add(base);

    const pivot = new THREE.Group();
    pivot.position.set(dx, 5.4, dz);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(3.5, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.32,
        metalness: 0.38,
        side: THREE.DoubleSide,
      })
    );
    dish.rotation.x = Math.PI * 0.68;
    pivot.add(dish);
    spaceGroup.add(pivot);
    anims.rotators.push({ obj: pivot, speedY: i === 0 ? 0.38 : -0.26 });
  }

  // Glowing Cyan Taxiway Edge Lights (InstancedMesh — flush walkable deck strips in roam!)
  const lightTransforms: Array<{ x: number; y: number; z: number }> = [];
  if (arenaMode === 'roam') {
    for (let z = -22; z <= 22; z += 5.5) {
      lightTransforms.push({ x: -24.4, y: 0.04, z });
      lightTransforms.push({ x: 24.4, y: 0.04, z });
    }
    // High-tech perimeter hangars East/West
    const hangarGeo = new THREE.BoxGeometry(11, 12, 22);
    for (const hx of [-38, 38]) {
      const hangar = new THREE.Mesh(hangarGeo, buildingMat);
      hangar.position.set(hx, 6, 4);
      spaceGroup.add(hangar);
      const glowBar = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.35, 22.2), cyanGlowMat);
      glowBar.position.set(hx, 11.4, 4);
      spaceGroup.add(glowBar);
    }
    const flushTaxiGeo = new THREE.BoxGeometry(0.42, 0.06, 1.35);
    spaceGroup.add(createInstancedBoxes(flushTaxiGeo, cyanGlowMat, lightTransforms));
  } else {
    for (let z = -6; z >= -30; z -= 4) {
      lightTransforms.push({ x: -7.3, y: 0.32, z });
      lightTransforms.push({ x: 7.3, y: 0.32, z });
    }
    const taxiBollardGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.72, 6);
    spaceGroup.add(createInstancedBoxes(taxiBollardGeo, cyanGlowMat, lightTransforms));
  }

  root.add(spaceGroup);
}

function buildBrakkeshLandmarks(ctx: LandmarkBuildContext): void {
  const { root, mapSpec, arenaMode, isMobile, textures } = ctx;
  const texSize = isMobile ? 256 : 512;
  const desertGroup = new THREE.Group();
  desertGroup.name = 'landmark_brakkesh';

  const sandstoneTex = textures.acquire(`building:brakkesh:${texSize}`, () =>
    generateBuildingTexture(mapSpec, 3, 2, texSize)
  );
  const kasbahMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const sandstoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4b082,
    roughness: 0.86,
    metalness: 0.03,
  });
  const portalShadowMat = new THREE.MeshStandardMaterial({
    color: 0x26170b,
    roughness: 0.95,
  });
  const duneMat = new THREE.MeshStandardMaterial({
    color: 0xb98c54,
    roughness: 0.94,
    metalness: 0.02,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.84,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b2d,
    roughness: 0.92,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x456b38,
    roughness: 0.84,
  });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  const gateZ = arenaMode === 'roam' ? -41 : -39;

  // Grand Sandstone Desert Citadel Gateway Arch + Twin Kasbah Watchtowers
  for (const sx of [-11.5, 11.5]) {
    const gatePier = new THREE.Mesh(new THREE.BoxGeometry(11, 14.5, 7.5), kasbahMat);
    gatePier.position.set(sx, 7.25, gateZ);
    desertGroup.add(gatePier);

    // Tall crenellated Kasbah watchtower flanking the gateway
    const tower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 22, 7.2), kasbahMat);
    tower.position.set(sx * 1.48, 11, gateZ - 1.2);
    desertGroup.add(tower);

    // Tower merlon cap trim
    const cap = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.1, 7.8), sandstoneTrimMat);
    cap.position.set(sx * 1.48, 22.3, gateZ - 1.2);
    desertGroup.add(cap);

    // Warm gateway lantern sconces
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 6), lanternMat);
    sconce.position.set(sx * 0.56, 7.4, gateZ + 4.1);
    desertGroup.add(sconce);
  }

  // Sweeping Citadel Arch Span & Recessed Portal
  const archSpan = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 7.2), kasbahMat);
  archSpan.position.set(0, 12.2, gateZ);
  desertGroup.add(archSpan);

  const archRing = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.95, 7, 14, Math.PI), sandstoneTrimMat);
  archRing.position.set(0, 5.4, gateZ + 3.4);
  desertGroup.add(archRing);

  const portalRecess = new THREE.Mesh(new THREE.BoxGeometry(11.4, 9.8, 1.5), portalShadowMat);
  portalRecess.position.set(0, 4.9, gateZ - 2.6);
  desertGroup.add(portalRecess);

  // Stepped battlements (merlons) across citadel crest via InstancedMesh
  const merlonGeo = new THREE.BoxGeometry(1.5, 1.35, 1.2);
  const merlonTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (let mx = -20; mx <= 20; mx += 2.8) {
    merlonTransforms.push({ x: mx, y: 15.2, z: gateZ + 3.0 });
  }
  desertGroup.add(createInstancedBoxes(merlonGeo, sandstoneTrimMat, merlonTransforms));

  // Terraced Kasbah Courtyard Walls & Market Sunshades on Flanks
  const kasbahBlocks: Array<[number, number, number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-34, -22, 10, 11, 14],
          [-36, 2, 11, 9, 16],
          [-34, 24, 10, 12, 12],
          [34, -22, 10, 12, 14],
          [36, 4, 11, 10, 16],
          [34, 24, 10, 11, 12],
          [-16, 37, 16, 10, 9],
          [16, 37, 16, 11, 9],
        ]
      : [
          [-26, -28, 10, 11, 14],
          [26, -28, 10, 12, 14],
          [-24, -14, 9, 8.5, 10],
          [24, -14, 9, 8.5, 10],
        ];
  for (let i = 0; i < kasbahBlocks.length; i++) {
    const [bx, bz, bw, bh, bd] = kasbahBlocks[i];
    const blk = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), kasbahMat);
    blk.position.set(bx, bh * 0.5, bz);
    desertGroup.add(blk);
    if (i % 2 === 0) {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 0.25, bd * 0.45), awningMat);
      awning.position.set(bx, bh + 0.9, bz);
      awning.rotation.z = bx < 0 ? -0.14 : 0.14;
      desertGroup.add(awning);
    }
  }

  // Stylized Desert Palm Silhouettes
  const palmPositions: Array<[number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-26, -34, 1.1],
          [26, -34, 1.05],
          [-31.5, -10, 0.95],
          [31.5, -8, 1.12],
          [-31.5, 15, 1.0],
          [31.5, 15, 1.05],
        ]
      : [
          [-17, -31, 1.05],
          [17, -31, 1.1],
          [-19, -20, 0.92],
          [19, -20, 0.96],
        ];
  const pTrunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 8.5, 6);
  const frondGeo = new THREE.ConeGeometry(0.65, 4.2, 4);
  const trunkTransforms: Array<{ x: number; y: number; z: number; rz: number; sx: number; sy: number; sz: number }> = [];
  const frondTransforms: Array<{
    x: number;
    y: number;
    z: number;
    rx: number;
    rz: number;
    sx: number;
    sy: number;
    sz: number;
  }> = [];
  for (let i = 0; i < palmPositions.length; i++) {
    const [px, pz, s] = palmPositions[i];
    trunkTransforms.push({
      x: px,
      y: 4.2 * s,
      z: pz,
      rz: (i % 2 === 0 ? 1 : -1) * 0.08,
      sx: s,
      sy: s,
      sz: s,
    });
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2 + i * 0.4;
      frondTransforms.push({
        x: px + Math.cos(ang) * 1.35 * s,
        y: 8.3 * s,
        z: pz + Math.sin(ang) * 1.35 * s,
        rx: Math.sin(ang) * 1.08,
        rz: -Math.cos(ang) * 1.08,
        sx: s,
        sy: s,
        sz: s,
      });
    }
  }
  desertGroup.add(createInstancedBoxes(pTrunkGeo, palmTrunkMat, trunkTransforms));
  desertGroup.add(createInstancedBoxes(frondGeo, palmFrondMat, frondTransforms));

  // Sweeping Sand Dunes Horizon Ridge
  const duneGeo = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const duneCoords: Array<[number, number, number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-38, -52, 24, 11, 15],
          [0, -56, 30, 12, 16],
          [38, -50, 24, 10, 15],
          [-50, 0, 18, 9, 28],
          [50, 0, 18, 9, 28],
          [0, 52, 32, 10, 15],
        ]
      : [
          [-36, -50, 22, 10, 15],
          [0, -54, 30, 12, 16],
          [36, -50, 22, 11, 15],
        ];
  desertGroup.add(
    createInstancedBoxes(
      duneGeo,
      duneMat,
      duneCoords.map(([x, z, sx, sy, sz]) => ({ x, y: -0.5, z, sx, sy, sz }))
    )
  );

  root.add(desertGroup);
}

function buildArcticOutpostLandmarks(ctx: LandmarkBuildContext): void {
  const { root, mapSpec, arenaMode, isMobile, textures, anims } = ctx;
  const texSize = isMobile ? 256 : 512;
  const arcticGroup = new THREE.Group();
  arcticGroup.name = 'landmark_arctic_outpost';

  const baseTex = textures.acquire(`building:arctic_outpost:${texSize}`, () =>
    generateBuildingTexture(mapSpec, 2, 2, texSize)
  );
  const hazardTex = textures.acquire(`hazard:3:${texSize}`, () => generateHazardTexture(3, texSize));

  const domeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.48,
    metalness: 0.62,
  });
  const fuelOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xb0622d,
    roughness: 0.46,
    metalness: 0.32,
  });
  const baseBuildingMat = new THREE.MeshStandardMaterial({
    map: baseTex,
    roughness: 0.66,
    metalness: 0.34,
  });
  applyPBRTextureSetToMaterial(baseBuildingMat, 'bunker_facade', 2, 2, 0.85, {
    isMobile,
    applyAlbedo: false,
    roughness: 0.66,
    metalness: 0.34,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.25,
  });
  const warmAmberGlowMat = new THREE.MeshBasicMaterial({ color: 0xd4a65a });
  const cyanPylonMat = new THREE.MeshBasicMaterial({ color: 0xb89348, transparent: true, opacity: 0.86 });
  anims.blinkers.push({ mat: cyanPylonMat, phase: 0.8, speed: 2.2, minOp: 0.38, maxOp: 0.92 });

  const baseZ = arenaMode === 'roam' ? -38 : -36;
  // Alpine mountain perimeter is now rendered globally by Blender sculpted env_combat_terrain_ring.glb!

  // Reinforced Steel Geodesic Research Domes with Warm Amber Thermal Windows
  const domeCoords: Array<[number, number, number]> = [
    [-11.5, baseZ, 6.2],
    [2.5, baseZ - 3.5, 7.6],
  ];
  for (let i = 0; i < domeCoords.length; i++) {
    const [dx, dz, dr] = domeCoords[i];
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(dr * 1.04, dr * 1.08, 2.2, 12), domeSteelMat);
    plinth.position.set(dx, 1.1, dz);
    arcticGroup.add(plinth);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(dr, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5),
      domeSteelMat
    );
    dome.position.set(dx, 2.1, dz);
    arcticGroup.add(dome);

    // Warm heated observation window ring wrapping dome base
    const windowRing = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.99, dr * 1.01, 1.1, 14), warmAmberGlowMat);
    windowRing.position.set(dx, 3.1, dz);
    arcticGroup.add(windowRing);
  }

  // Bright Safety-Orange Heated Fuel Silos (high-contrast Arctic iconic pop!)
  const siloBaseX = arenaMode === 'roam' ? 17.5 : 14.5;
  const siloGeo = new THREE.CylinderGeometry(2.6, 2.6, 11.5, 12);
  const siloCapGeo = new THREE.SphereGeometry(2.6, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const siloBandGeo = new THREE.CylinderGeometry(2.72, 2.72, 0.8, 12);

  for (let i = 0; i < 3; i++) {
    const sx = siloBaseX + i * 6.2;
    const sz = baseZ + (i % 2) * 2.2;
    const silo = new THREE.Mesh(siloGeo, fuelOrangeMat);
    silo.position.set(sx, 5.75, sz);
    arcticGroup.add(silo);
    const cap = new THREE.Mesh(siloCapGeo, domeSteelMat);
    cap.position.set(sx, 11.5, sz);
    arcticGroup.add(cap);
    const band = new THREE.Mesh(siloBandGeo, hazardMat);
    band.position.set(sx, 3.2, sz);
    arcticGroup.add(band);
  }
  // Overhead thermal pipe manifold bridging silos
  const pipeBridge = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.85, 1.2), domeSteelMat);
  pipeBridge.position.set(siloBaseX + 6.2, 10.6, baseZ + 0.6);
  arcticGroup.add(pipeBridge);

  // Glowing Cyan Runway Approach Pylons (outside perimeter walls in roam!) + Warm Amber Base Floodlight Masts
  const pylonGeo = new THREE.BoxGeometry(0.45, 3.8, 0.45);
  const pylonHeadGeo = new THREE.BoxGeometry(0.72, 0.76, 0.72);
  const pylonCoords: Array<[number, number]> =
    arenaMode === 'roam'
      ? [
          [-10, -29.2],
          [10, -29.2],
          [-18, -29.2],
          [18, -29.2],
          [-29.2, -12],
          [29.2, -12],
          [-29.2, 8],
          [29.2, 8],
        ]
      : [
          [-7.5, -9],
          [7.5, -9],
          [-7.5, -16],
          [7.5, -16],
          [-7.5, -23],
          [7.5, -23],
        ];
  arcticGroup.add(
    createInstancedBoxes(
      pylonGeo,
      domeSteelMat,
      pylonCoords.map(([x, z]) => ({ x, y: 1.9, z }))
    )
  );
  arcticGroup.add(
    createInstancedBoxes(
      pylonHeadGeo,
      cyanPylonMat,
      pylonCoords.map(([x, z]) => ({ x, y: 3.9, z }))
    )
  );

  // Warm Amber Base Floodlight Towers
  const mastCoords: Array<[number, number]> =
    arenaMode === 'roam'
      ? [
          [-28.5, -28.5],
          [28.5, -28.5],
          [-28.5, 28.5],
          [28.5, 28.5],
        ]
      : [
          [-14, -27],
          [14, -27],
        ];
  const mastGeo = new THREE.BoxGeometry(0.55, 11.5, 0.55);
  const lampGeo = new THREE.BoxGeometry(2.2, 0.72, 0.45);
  for (let i = 0; i < mastCoords.length; i++) {
    const [mx, mz] = mastCoords[i];
    const mast = new THREE.Mesh(mastGeo, domeSteelMat);
    mast.position.set(mx, 5.75, mz);
    arcticGroup.add(mast);
    const lamp = new THREE.Mesh(lampGeo, warmAmberGlowMat);
    lamp.position.set(mx * 0.96, 11.2, mz * 0.96);
    lamp.lookAt(0, 2, 0);
    arcticGroup.add(lamp);
  }

  // Insulated Arctic Research Barracks along flanks (both roam & range!)
  if (arenaMode === 'roam') {
    for (const bx of [-36, 36]) {
      const barrack = new THREE.Mesh(new THREE.BoxGeometry(10, 9, 20), baseBuildingMat);
      barrack.position.set(bx, 4.5, -2);
      arcticGroup.add(barrack);
    }
  } else {
    for (const bx of [-25, 25]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(9.5, 7.6, 14), baseBuildingMat);
      wing.position.set(bx, 3.8, -28);
      arcticGroup.add(wing);
    }
  }

  root.add(arcticGroup);
}

// ---------- LANDMARK 6: ERANGEL ISLAND (COASTAL STEEL TRUSS BRIDGE · LIGHTHOUSE · PINES · OCEAN) ----------
function buildErangelIslandLandmarks(ctx: LandmarkBuildContext): void {
  const { root, arenaMode, isMobile, anims } = ctx;
  const islandGroup = new THREE.Group();
  islandGroup.name = 'landmark_erangel_island';

  // 1. Coastal Ocean Shimmer Plane stretching behind the northern cliffline
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x164e63,
    roughness: 0.14,
    metalness: 0.68,
    envMapIntensity: 1.45,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(240, 110), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.35, -88);
  islandGroup.add(ocean);

  // 2. Iconic PUBG-Style Coastal Steel Truss Bridge spanning the distant bay
  const bridgeZ = arenaMode === 'roam' ? -54 : -56;
  const bridgeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x5c6975,
    roughness: 0.46,
    metalness: 0.72,
  });
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x7c8691,
    roughness: 0.88,
    metalness: 0.06,
  });
  const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(116, 1.3, 6.2), bridgeConcreteMat);
  roadDeck.position.set(0, 7.2, bridgeZ);
  islandGroup.add(roadDeck);

  // Concrete bridge piers
  const pierGeo = new THREE.BoxGeometry(3.2, 8.2, 5.4);
  for (const px of [-44, -22, 0, 22, 44]) {
    const pier = new THREE.Mesh(pierGeo, bridgeConcreteMat);
    pier.position.set(px, 3.6, bridgeZ);
    islandGroup.add(pier);
  }

  // Steel truss upper arch & vertical/diagonal members (batched InstancedMesh for 60fps!)
  const trussSegments = 10;
  const trussSpan = 88;
  const segW = trussSpan / trussSegments;
  const beamGeo = new THREE.BoxGeometry(1, 1, 1);
  const trussCount = trussSegments * 6 + 4;
  const trussInst = new THREE.InstancedMesh(beamGeo, bridgeSteelMat, trussCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  let tIdx = 0;

  // Top longitudinal chords (front & back)
  for (const sz of [-2.8, 2.8]) {
    p.set(0, 14.8, bridgeZ + sz);
    q.identity();
    s.set(trussSpan, 0.55, 0.55);
    m.compose(p, q, s);
    trussInst.setMatrixAt(tIdx++, m);
  }
  // End portals
  for (const ex of [-trussSpan * 0.5, trussSpan * 0.5]) {
    p.set(ex, 14.8, bridgeZ);
    q.identity();
    s.set(0.55, 0.55, 6.0);
    m.compose(p, q, s);
    trussInst.setMatrixAt(tIdx++, m);
  }

  for (let i = 0; i < trussSegments; i++) {
    const x0 = -trussSpan * 0.5 + i * segW;
    const xMid = x0 + segW * 0.5;
    for (const sz of [-2.8, 2.8]) {
      // Vertical post
      p.set(x0, 11.2, bridgeZ + sz);
      q.identity();
      s.set(0.45, 7.6, 0.45);
      m.compose(p, q, s);
      trussInst.setMatrixAt(tIdx++, m);

      // Diagonal X-brace
      p.set(xMid, 11.2, bridgeZ + sz);
      e.set(0, 0, i % 2 === 0 ? 0.68 : -0.68);
      q.setFromEuler(e);
      s.set(0.36, 10.6, 0.36);
      m.compose(p, q, s);
      trussInst.setMatrixAt(tIdx++, m);
    }
    // Overhead cross-tie
    p.set(xMid, 14.8, bridgeZ);
    q.identity();
    s.set(0.4, 0.4, 5.8);
    m.compose(p, q, s);
    trussInst.setMatrixAt(tIdx++, m);
  }
  trussInst.count = tIdx;
  trussInst.instanceMatrix.needsUpdate = true;
  islandGroup.add(trussInst);

  // 3. Red-White Coastal Lighthouse with Rotating Volumetric Beacon
  const lhGroup = new THREE.Group();
  lhGroup.position.set(arenaMode === 'roam' ? 28 : 24, 0, arenaMode === 'roam' ? -38 : -40);
  const lhWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.08 });
  const lhRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62, metalness: 0.12 });
  const lhDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.62 });
  const lhBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, toneMapped: false });
  const lhVolMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  // Rocky headland plinth
  const rockPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 6.2, 3.2, 8), bridgeConcreteMat);
  rockPlinth.position.y = 1.6;
  lhGroup.add(rockPlinth);

  // 5 alternating red & white tapered tower rings
  for (let i = 0; i < 5; i++) {
    const rBot = 2.8 - i * 0.24;
    const rTop = 2.56 - i * 0.24;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 3.2, 12),
      i % 2 === 0 ? lhWhiteMat : lhRedMat
    );
    seg.position.y = 4.8 + i * 3.2;
    lhGroup.add(seg);
  }

  // Gallery deck + glass lantern + red cupola roof
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.0, 0.5, 12), lhDarkMat);
  gallery.position.y = 19.4;
  lhGroup.add(gallery);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 2.1, 10), lhBeaconMat);
  lantern.position.y = 20.6;
  lhGroup.add(lantern);

  const cupola = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.2, 12), lhRedMat);
  cupola.position.y = 22.7;
  lhGroup.add(cupola);

  // Rotating twin volumetric searchlight beams
  const beaconPivot = new THREE.Group();
  beaconPivot.position.y = 20.6;
  const volBeamGeo = new THREE.ConeGeometry(3.8, 28, 12, 1, true);
  volBeamGeo.rotateZ(Math.PI / 2);
  const beamA = new THREE.Mesh(volBeamGeo, lhVolMat);
  beamA.position.x = 14.2;
  const beamB = new THREE.Mesh(volBeamGeo, lhVolMat);
  beamB.rotation.y = Math.PI;
  beamB.position.x = -14.2;
  beaconPivot.add(beamA, beamB);
  lhGroup.add(beaconPivot);
  anims.rotators.push({ obj: beaconPivot, speedY: 0.58 });
  islandGroup.add(lhGroup);

  // 4. Coastal Pine Forest (InstancedMesh trunks + layered conifer crowns)
  const pineCoords: Array<[number, number, number]> = isMobile
    ? [
        [-28, -32, 1.15],
        [-22, -38, 1.3],
        [-34, -22, 1.05],
        [-18, -42, 0.95],
        [34, -26, 1.2],
        [18, -44, 1.0],
        [-30, -10, 1.1],
        [32, -12, 1.05],
      ]
    : [
        [-28, -32, 1.15],
        [-22, -38, 1.3],
        [-34, -22, 1.05],
        [-18, -42, 0.95],
        [-12, -44, 1.1],
        [-36, -34, 1.25],
        [34, -26, 1.2],
        [18, -44, 1.0],
        [12, -45, 0.92],
        [36, -35, 1.15],
        [-30, -10, 1.1],
        [32, -12, 1.05],
        [-26, -18, 0.95],
        [28, -20, 1.08],
      ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92, metalness: 0.02 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x244230, roughness: 0.84, metalness: 0.04 });
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 3.8, 6), trunkMat, pineCoords.length);
  const crownInst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 7.6, 7), pineMat, pineCoords.length * 2);

  for (let i = 0; i < pineCoords.length; i++) {
    const [px, pz, sc] = pineCoords[i];
    p.set(px, 1.9 * sc, pz);
    q.identity();
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    trunkInst.setMatrixAt(i, m);

    p.set(px, 5.4 * sc, pz);
    s.set(sc * 1.08, sc, sc * 1.08);
    m.compose(p, q, s);
    crownInst.setMatrixAt(i * 2, m);

    p.set(px, 8.2 * sc, pz);
    s.set(sc * 0.78, sc * 0.84, sc * 0.78);
    m.compose(p, q, s);
    crownInst.setMatrixAt(i * 2 + 1, m);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  islandGroup.add(trunkInst, crownInst);

  root.add(islandGroup);
}

// ---------- LANDMARK 7: SANHOK JUNGLE (MOSSY STONE TEMPLE RUINS · TROPICAL CANOPY · MISTY RIVER) ----------
function buildSanhokJungleLandmarks(ctx: LandmarkBuildContext): void {
  const { root, arenaMode, isMobile, anims } = ctx;
  const jungleGroup = new THREE.Group();
  jungleGroup.name = 'landmark_sanhok_jungle';

  const templeStoneMat = new THREE.MeshStandardMaterial({
    color: 0x626b5c,
    roughness: 0.9,
    metalness: 0.04,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    color: 0x2f5a38,
    roughness: 0.88,
    metalness: 0.03,
  });
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x16423c,
    roughness: 0.1,
    metalness: 0.58,
    envMapIntensity: 1.5,
  });

  // 1. Stepped Mossy Stone Temple Pyramid Ruins at northern focal vista
  const templeZ = arenaMode === 'roam' ? -44 : -46;
  const templeGroup = new THREE.Group();
  templeGroup.position.set(0, 0, templeZ);

  const tiers: Array<[number, number, number]> = [
    [22, 3.2, 16],
    [16.5, 3.0, 12],
    [11.5, 2.8, 8.6],
    [6.8, 3.4, 5.8],
  ];
  let curY = 0;
  for (let i = 0; i < tiers.length; i++) {
    const [tw, th, td] = tiers[i];
    const block = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), templeStoneMat);
    block.position.y = curY + th * 0.5;
    templeGroup.add(block);

    // Lush moss overhang ledge
    const moss = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.35, 0.36, td + 0.35), mossCapMat);
    moss.position.y = curY + th;
    templeGroup.add(moss);
    curY += th;
  }

  // Grand central temple staircase + flanking weathered stone pillars
  const stair = new THREE.Mesh(new THREE.BoxGeometry(4.4, 9.2, 5.4), templeStoneMat);
  stair.position.set(0, 4.2, 7.6);
  stair.rotation.x = 0.52;
  templeGroup.add(stair);

  const pillarGeo = new THREE.CylinderGeometry(0.62, 0.72, 6.4, 7);
  for (const [px, pz, hScale] of [
    [-14, 7, 1.0],
    [-10, 10, 0.72],
    [14, 7, 0.92],
    [10, 10, 0.65],
  ] as Array<[number, number, number]>) {
    const pil = new THREE.Mesh(pillarGeo, templeStoneMat);
    pil.scale.y = hScale;
    pil.position.set(px, 3.2 * hScale, pz);
    templeGroup.add(pil);
  }
  jungleGroup.add(templeGroup);

  // 2. Misty Jungle River winding in front of the ruins
  const river = new THREE.Mesh(new THREE.PlaneGeometry(130, 14), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0.04, arenaMode === 'roam' ? -31 : -34);
  jungleGroup.add(river);

  // Subtle drifting mist ribbon over river
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xcbe4dc,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const mistRibbon = new THREE.Mesh(new THREE.PlaneGeometry(34, 4.2), mistMat);
    mistRibbon.position.set(-22 + i * 22, 1.8 + (i % 2) * 0.6, arenaMode === 'roam' ? -31 : -34);
    jungleGroup.add(mistRibbon);
    anims.swayers.push({ obj: mistRibbon, baseRotZ: 0, amp: 0.03, speed: 0.55 + i * 0.15, phase: i * 1.4 });
  }

  // 3. Dense Tropical Canopy (Instanced trunks + broad layered emerald crowns)
  const treeCoords: Array<[number, number, number]> = isMobile
    ? [
        [-26, -24, 1.2],
        [-32, -34, 1.35],
        [-20, -38, 1.1],
        [26, -24, 1.25],
        [32, -34, 1.3],
        [20, -38, 1.15],
        [-30, -12, 1.1],
        [30, -12, 1.15],
      ]
    : [
        [-26, -24, 1.2],
        [-32, -34, 1.35],
        [-20, -38, 1.1],
        [-15, -42, 1.25],
        [-35, -18, 1.3],
        [26, -24, 1.25],
        [32, -34, 1.3],
        [20, -38, 1.15],
        [15, -42, 1.2],
        [35, -18, 1.28],
        [-30, -12, 1.1],
        [30, -12, 1.15],
      ];
  const jTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.92, metalness: 0.02 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e4d32, roughness: 0.78, metalness: 0.06 });
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.55, 6.2, 6), jTrunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.4, 0), canopyMat, treeCoords.length * 2);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz, sc] = treeCoords[i];
    p.set(tx, 3.1 * sc, tz);
    q.identity();
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    trunkInst.setMatrixAt(i, m);

    p.set(tx, 6.8 * sc, tz);
    s.set(sc * 1.35, sc * 0.58, sc * 1.35);
    m.compose(p, q, s);
    canopyInst.setMatrixAt(i * 2, m);

    p.set(tx + (i % 2 === 0 ? 1.4 : -1.4), 8.2 * sc, tz - 0.6);
    s.set(sc * 0.95, sc * 0.48, sc * 0.95);
    m.compose(p, q, s);
    canopyInst.setMatrixAt(i * 2 + 1, m);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  jungleGroup.add(trunkInst, canopyInst);

  root.add(jungleGroup);
}

// ---------- LANDMARK 8: VIKENDI GLACIER (FACETED CRYSTAL ICE PEAKS · FROZEN MIRROR LAKE · WATCHTOWER) ----------
function buildVikendiGlacierLandmarks(ctx: LandmarkBuildContext): void {
  const { root, arenaMode, isMobile, anims } = ctx;
  const glacierGroup = new THREE.Group();
  glacierGroup.name = 'landmark_vikendi_glacier';

  const iceCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xa5d8ff,
    roughness: 0.18,
    metalness: 0.28,
    envMapIntensity: 1.55,
    flatShading: true,
  });
  const snowRidgeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.48,
    metalness: 0.1,
    flatShading: true,
  });
  const mirrorLakeMat = new THREE.MeshStandardMaterial({
    color: 0x7cb8d8,
    roughness: 0.07,
    metalness: 0.46,
    envMapIntensity: 1.75,
  });

  // 1. Frozen Mirror Lake stretching across the northern basin
  const lake = new THREE.Mesh(new THREE.CircleGeometry(36, 24), mirrorLakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.scale.set(1.6, 0.52, 1);
  lake.position.set(0, 0.03, arenaMode === 'roam' ? -40 : -42);
  glacierGroup.add(lake);

  // 2. Faceted Crystal Ice Peaks along northern and flank horizon
  const peakSpecs: Array<[number, number, number, number, boolean]> = isMobile
    ? [
        [-34, -52, 14, 24, true],
        [-14, -58, 12, 20, false],
        [4, -62, 16, 28, true],
        [24, -56, 13, 22, false],
        [40, -48, 14, 24, true],
        [-42, -28, 11, 16, false],
      ]
    : [
        [-40, -48, 15, 25, true],
        [-22, -56, 13, 22, false],
        [-4, -62, 17, 30, true],
        [14, -58, 14, 24, false],
        [32, -54, 15, 26, true],
        [46, -42, 12, 19, false],
        [-44, -26, 11, 17, true],
        [44, -24, 11, 16, false],
      ];
  const peakGeo = new THREE.ConeGeometry(1, 1, 5);
  for (let i = 0; i < peakSpecs.length; i++) {
    const [px, pz, rad, h, isCrystal] = peakSpecs[i];
    const peak = new THREE.Mesh(peakGeo, isCrystal ? iceCrystalMat : snowRidgeMat);
    peak.scale.set(rad, h, rad * 0.88);
    peak.position.set(px, h * 0.48, pz);
    peak.rotation.y = i * 0.72;
    glacierGroup.add(peak);
  }

  // 3. Alpine Timber-Steel Watchtower on right ridge
  const tower = new THREE.Group();
  tower.position.set(arenaMode === 'roam' ? 24 : 21, 0, arenaMode === 'roam' ? -34 : -36);
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.86, metalness: 0.08 });
  const steelRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.68 });
  const warmWindowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });

  // 4 sturdy timber legs
  const legGeo = new THREE.BoxGeometry(0.48, 11.5, 0.48);
  for (const [lx, lz] of [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(legGeo, timberMat);
    leg.position.set(lx, 5.75, lz);
    tower.add(leg);
  }

  // Elevated lookout cabin + glowing amber windows + pitched snow-dusted roof
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4), timberMat);
  cabin.position.y = 12.6;
  tower.add(cabin);

  const windowBand = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.95, 4.52), warmWindowMat);
  windowBand.position.y = 13.0;
  tower.add(windowBand);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.6, 4), steelRoofMat);
  roof.position.y = 15.5;
  roof.rotation.y = Math.PI / 4;
  tower.add(roof);

  // Rotating alpine weather/radar vane atop roof
  const vanePivot = new THREE.Group();
  vanePivot.position.y = 17.2;
  const vaneBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.18), iceCrystalMat);
  vanePivot.add(vaneBar);
  tower.add(vanePivot);
  anims.rotators.push({ obj: vanePivot, speedY: 1.25 });

  glacierGroup.add(tower);
  root.add(glacierGroup);
}

// ==================== REFINED TACTICAL COVER BUILDERS ====================

interface CoverInstanceTransform {
  x: number;
  y: number;
  z: number;
  ry?: number;
  sx: number;
  sy: number;
  sz: number;
}

interface CoverBuilderKit {
  root: THREE.Group;
  coverBoxes: CoverBox3D[];
  mapSpec: DeltaMapSpec;
  isMobile: boolean;
  textures: EnvTextureRegistry;
  anims: EnvAnimHooks;
  steelDarkMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  barrierMat: THREE.MeshStandardMaterial;
  sandbagMat: THREE.MeshStandardMaterial;
  crateMat: THREE.MeshStandardMaterial;
  accentGlowMat: THREE.MeshBasicMaterial;
  containerMats: THREE.MeshStandardMaterial[];
  containerTintHexes: number[];
  steelBoxBatches: CoverInstanceTransform[];
  hazardBoxBatches: CoverInstanceTransform[];
  sandbagBatches: CoverInstanceTransform[];
  glbSwaps: GlbSwapHandle[];
  abortSignal: AbortSignal;
  skipDecorativeGlbs: boolean;
}

function pushLocalBoxInstance(
  target: CoverInstanceTransform[],
  cx: number,
  cz: number,
  yawRad: number,
  lx: number,
  ly: number,
  lz: number,
  sx: number,
  sy: number,
  sz: number,
  localYaw = 0
): void {
  const cos = Math.cos(yawRad);
  const sin = Math.sin(yawRad);
  target.push({
    x: cx + lx * cos + lz * sin,
    y: ly,
    z: cz - lx * sin + lz * cos,
    ry: yawRad + localYaw,
    sx,
    sy,
    sz,
  });
}

function flushCoverInstancedBatches(kit: CoverBuilderKit): void {
  if (kit.steelBoxBatches.length > 0) {
    const inst = createInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), kit.steelDarkMat, kit.steelBoxBatches);
    inst.castShadow = !kit.isMobile;
    inst.receiveShadow = !kit.isMobile;
    kit.root.add(inst);
  }
  if (kit.hazardBoxBatches.length > 0) {
    const inst = createInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), kit.hazardMat, kit.hazardBoxBatches);
    inst.castShadow = !kit.isMobile;
    inst.receiveShadow = !kit.isMobile;
    kit.root.add(inst);
  }
  if (kit.sandbagBatches.length > 0) {
    const inst = createInstancedBoxes(
      new RoundedBoxGeometry(1, 1, 1, 2, 0.22),
      kit.sandbagMat,
      kit.sandbagBatches
    );
    inst.castShadow = !kit.isMobile;
    inst.receiveShadow = !kit.isMobile;
    kit.root.add(inst);
  }
}

function addShippingContainer(
  kit: CoverBuilderKit,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  paletteIdx: number,
  recordCollision: boolean,
  yawRad = 0
): void {
  const idx = paletteIdx % kit.containerMats.length;
  const mat = kit.containerMats[idx];
  const tintHex = kit.containerTintHexes[idx] ?? 0x3b4e3c;

  const containerRoot = new THREE.Group();
  containerRoot.position.set(cx, 0, cz);
  containerRoot.rotation.y = yawRad;

  // Instant procedural fallback (hidden automatically once prop_cargo_container.glb mounts)
  const fallbackGroup = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.05), mat);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = !kit.isMobile;
  body.receiveShadow = !kit.isMobile;
  fallbackGroup.add(body);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), kit.steelDarkMat);
  topBeam.position.set(0, h - 0.08, 0);
  fallbackGroup.add(topBeam);

  const hazardTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.18, d + 0.1), kit.hazardMat);
  hazardTrim.position.set(0, h - 0.28, 0);
  fallbackGroup.add(hazardTrim);

  containerRoot.add(fallbackGroup);

  // Baked soft contact-shadow AO decal grounding the ISO container (Desktop + Mobile, 0 shadow-map cost)
  containerRoot.add(createContactShadowDecal(w * 1.18, d * 1.18, 0.74));

  // Hot-swap to Blender ISO corrugated 20ft shipping container (6.00m W x 2.60m H x 2.44m D)
  if (!kit.skipDecorativeGlbs) {
    const rotatedLongAxis = d > w;
    const scaleVec: [number, number, number] = rotatedLongAxis
      ? [d / 6.0, h / 2.6, w / 2.44]
      : [w / 6.0, h / 2.6, d / 2.44];

    const swap = mountGlbSwap(
      containerRoot,
      fallbackGroup,
      'models/props/prop_cargo_container.glb',
      (inst) => {
        if (rotatedLongAxis) {
          inst.root.rotation.y = Math.PI / 2;
        }
        const primaryMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.METAL_PRIMARY] || [];
        for (const m of primaryMats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          std.color.setHex(tintHex);
          applyPBRTextureSetToMaterial(std, 'corrugated_steel', 2, 1, 0.78, {
            isMobile: kit.isMobile,
            applyAlbedo: false,
            roughness: 0.56,
            metalness: 0.58,
            envMapIntensity: 0.96,
          });
        }
      },
      {
        signal: kit.abortSignal,
        castShadow: !kit.isMobile,
        receiveShadow: !kit.isMobile,
        freezeStatic: true,
        isMobile: kit.isMobile,
        scale: scaleVec,
        envMapIntensity: 0.96,
        delayMs: 700,
      }
    );
    kit.glbSwaps.push(swap);
  }

  kit.root.add(containerRoot);

  if (recordCollision) {
    kit.coverBoxes.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      height: h,
    });
  }
}

function addMilitaryHumvee(
  kit: CoverBuilderKit,
  cx: number,
  cz: number,
  yawRad: number,
  recordCollision: boolean
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  group.rotation.y = yawRad;
  group.name = `prop_humvee_${Math.round(cx)}_${Math.round(cz)}`;

  const fallback = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: kit.mapSpec.id === 'brakkesh' || kit.mapSpec.id === 'layali_grove' ? 0x87775c : 0x4b5345,
    roughness: 0.72,
    metalness: 0.28,
  });
  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.15, 1.45, 4.45, 2, 0.08), hullMat);
  hull.position.y = 0.92;
  fallback.add(hull);
  group.add(fallback);

  // Baked soft contact-shadow AO decal grounding the armored 4x4 Humvee (Desktop + Mobile!)
  group.add(createContactShadowDecal(2.95, 5.45, 0.82));

  if (!kit.skipDecorativeGlbs) {
    const desertTint = kit.mapSpec.id === 'brakkesh' || kit.mapSpec.id === 'layali_grove';
    const swap = mountGlbAsync(
      group,
      fallback,
      'prop_military_humvee',
      (inst) => {
        if (desertTint) {
          for (const m of inst.materialsBySlot[GLB_MATERIAL_SLOTS.METAL_PRIMARY] || []) {
            const std = m as THREE.MeshStandardMaterial;
            if (std.isMeshStandardMaterial) std.color.setHex(0x8c7b60);
          }
        }
      },
      {
        signal: kit.abortSignal,
        isMobile: kit.isMobile,
        castShadow: !kit.isMobile,
        receiveShadow: !kit.isMobile,
        freezeStatic: true,
        envMapIntensity: 0.95,
        delayMs: 1100,
      }
    );
    kit.glbSwaps.push(swap);
  }
  kit.root.add(group);

  if (recordCollision) {
    kit.coverBoxes.push({
      minX: cx - 1.95,
      maxX: cx + 1.95,
      minZ: cz - 2.25,
      maxZ: cz + 2.25,
      height: 2.1,
    });
  }
}

function addHescoBunker(
  kit: CoverBuilderKit,
  cx: number,
  cz: number,
  yawRad: number,
  scaleX = 1.0,
  recordCollision = false
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  group.rotation.y = yawRad;
  group.name = `prop_hesco_${Math.round(cx)}_${Math.round(cz)}`;

  const fallback = new THREE.Group();
  const wall = new THREE.Mesh(new RoundedBoxGeometry(3.6 * scaleX, 1.35, 1.2, 2, 0.06), kit.sandbagMat);
  wall.position.y = 0.68;
  fallback.add(wall);
  group.add(fallback);

  // Baked soft contact-shadow AO decal grounding the Hesco bastion earthwork (Desktop + Mobile!)
  group.add(createContactShadowDecal(4.25 * scaleX, 1.85, 0.78));

  if (!kit.skipDecorativeGlbs) {
    const swap = mountGlbAsync(
      group,
      fallback,
      'prop_hesco_bunker',
      (inst) => {
        const burlapSlots = [
          ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.FABRIC_SKIN] || []),
          ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.BURLAP] || []),
        ];
        for (const m of burlapSlots) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          applyPBRTextureSetToMaterial(std, 'burlap_sandbag', 2, 1, 1.05, {
            isMobile: kit.isMobile,
            applyAlbedo: true,
            roughness: 0.95,
            metalness: 0.0,
          });
        }
      },
      {
        signal: kit.abortSignal,
        isMobile: kit.isMobile,
        castShadow: !kit.isMobile,
        receiveShadow: !kit.isMobile,
        freezeStatic: true,
        scale: [scaleX, 1.0, 1.0],
        envMapIntensity: 0.88,
        delayMs: 920,
      }
    );
    kit.glbSwaps.push(swap);
  }
  kit.root.add(group);

  if (recordCollision) {
    const hw = 1.85 * scaleX;
    kit.coverBoxes.push({
      minX: cx - hw,
      maxX: cx + hw,
      minZ: cz - 0.72,
      maxZ: cz + 0.72,
      height: 1.45,
    });
  }
}

function addJerseyBarrier(
  kit: CoverBuilderKit,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  withSandbags: boolean,
  recordCollision: boolean,
  yawRad = 0
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  group.rotation.y = yawRad;

  const fallbackGroup = new THREE.Group();
  // Wider sloped concrete base plinth
  const baseH = h * 0.32;
  const base = new THREE.Mesh(new RoundedBoxGeometry(w, baseH, d, 2, 0.06), kit.barrierMat);
  base.position.y = baseH * 0.5;
  base.castShadow = !kit.isMobile;
  base.receiveShadow = !kit.isMobile;
  fallbackGroup.add(base);

  // Narrower upper beveled concrete wall with hazard chevrons
  const wallH = h - baseH;
  const wall = new THREE.Mesh(
    new RoundedBoxGeometry(w - 0.08, wallH, d * 0.56, 2, 0.06),
    kit.barrierMat
  );
  wall.position.y = baseH + wallH * 0.5;
  wall.castShadow = !kit.isMobile;
  wall.receiveShadow = !kit.isMobile;
  fallbackGroup.add(wall);

  const hazardCap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.09, d * 0.5), kit.hazardMat);
  hazardCap.position.y = h + 0.02;
  fallbackGroup.add(hazardCap);

  if (withSandbags) {
    const bagCount = Math.max(2, Math.floor(w / 0.85));
    const bagW = (w - 0.26) / bagCount;
    const bagGeo = new RoundedBoxGeometry(bagW * 0.94, 0.26, d * 0.48, 2, 0.06);
    for (let i = 0; i < bagCount; i++) {
      const bx = -w * 0.5 + 0.13 + (i + 0.5) * bagW;
      const bag = new THREE.Mesh(bagGeo, kit.sandbagMat);
      bag.position.set(bx, h + 0.16, 0);
      bag.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.05;
      fallbackGroup.add(bag);
    }
  }

  group.add(fallbackGroup);

  // Baked soft contact-shadow AO decal grounding the concrete Jersey barrier (Desktop + Mobile!)
  group.add(createContactShadowDecal(w * 1.14, d * 1.28, 0.72));

  // Hot-swap to Blender tapered concrete Jersey barrier + sculpted burlap sandbags (2.40m W x 1.15m H x 0.78m D)
  if (!kit.skipDecorativeGlbs) {
    const targetH = withSandbags ? h + 0.22 : h;
    const barrierPbr =
      kit.mapSpec.id === 'brakkesh' || kit.mapSpec.id === 'layali_grove'
        ? 'desert_sandstone'
        : 'concrete_weathered';
    const swap = mountGlbSwap(
      group,
      fallbackGroup,
      'models/props/prop_jersey_barrier.glb',
      (inst) => {
        const concreteSlots = [
          ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.METAL_PRIMARY] || []),
          ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.POLYMER] || []),
        ];
        for (const m of concreteSlots) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          applyPBRTextureSetToMaterial(std, barrierPbr, 2, 1, 0.88, {
            isMobile: kit.isMobile,
            applyAlbedo: true,
            roughness: 0.88,
            metalness: 0.05,
          });
        }
        const bagSlots = inst.materialsBySlot[GLB_MATERIAL_SLOTS.FABRIC_SKIN] || [];
        for (const m of bagSlots) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          applyPBRTextureSetToMaterial(std, 'burlap_sandbag', 2, 2, 1.05, {
            isMobile: kit.isMobile,
            applyAlbedo: true,
            roughness: 0.94,
            metalness: 0.0,
          });
        }
      },
      {
        signal: kit.abortSignal,
        castShadow: !kit.isMobile,
        receiveShadow: !kit.isMobile,
        freezeStatic: true,
        isMobile: kit.isMobile,
        scale: [w / 2.4, targetH / 1.15, d / 0.78],
        envMapIntensity: 0.92,
        delayMs: 820,
      }
    );
    kit.glbSwaps.push(swap);
  }

  kit.root.add(group);

  if (recordCollision) {
    kit.coverBoxes.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      height: withSandbags ? h + 0.28 : h,
    });
  }
}

function addSandbagCrateCluster(
  kit: CoverBuilderKit,
  cx: number,
  cz: number,
  withRadarPylon: boolean,
  recordCollision: boolean
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  // Batched stacked interlocking tactical sandbag wall (3 courses -> 0 extra draw calls!)
  for (let row = 0; row < 3; row++) {
    const count = row === 2 ? 2 : 3;
    const offset = row === 2 ? 0 : (row % 2) * 0.12 - 0.06;
    for (let i = 0; i < count; i++) {
      pushLocalBoxInstance(
        kit.sandbagBatches,
        cx,
        cz,
        0,
        (i - (count - 1) * 0.5) * 0.86 + offset,
        0.14 + row * 0.25,
        0.34,
        0.86,
        0.28,
        0.44,
        ((row + i) % 2 === 0 ? 1 : -1) * 0.05
      );
    }
  }

  // Heavy military Pelican-style supply crate behind sandbags (GLB hot-swap!)
  const crateAnchor = new THREE.Group();
  crateAnchor.position.set(-0.55, 0, -0.35);
  const crateFallback = new THREE.Group();
  const bigCrate = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.92, 0.9, 2, 0.05), kit.crateMat);
  bigCrate.position.set(0, 0.46, 0);
  bigCrate.castShadow = !kit.isMobile;
  bigCrate.receiveShadow = !kit.isMobile;
  crateFallback.add(bigCrate);
  crateAnchor.add(crateFallback);
  group.add(crateAnchor);

  if (!kit.skipDecorativeGlbs) {
    const crateSwap = mountGlbSwap(
      crateAnchor,
      crateFallback,
      'models/props/prop_supply_crate.glb',
      (inst) => {
        const primaryMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.METAL_PRIMARY] || [];
        for (const m of primaryMats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          std.color.copy(kit.crateMat.color);
          applyPBRTextureSetToMaterial(std, 'steel_deck_industrial', 2, 2, 0.65, {
            isMobile: kit.isMobile,
            applyAlbedo: false,
            roughness: 0.46,
            metalness: 0.6,
          });
        }
      },
      {
        signal: kit.abortSignal,
        castShadow: !kit.isMobile,
        receiveShadow: !kit.isMobile,
        isMobile: kit.isMobile,
        scale: [1.38 / 1.4, 0.92 / 0.98, 0.9 / 0.96],
        envMapIntensity: 1.05,
        delayMs: 1000,
      }
    );
    kit.glbSwaps.push(crateSwap);
  }

  const smallCrate = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.68, 0.78, 2, 0.04), kit.steelDarkMat);
  smallCrate.position.set(0.72, 0.34, -0.32);
  smallCrate.rotation.y = 0.18;
  smallCrate.castShadow = !kit.isMobile;
  smallCrate.receiveShadow = !kit.isMobile;
  group.add(smallCrate);

  const topCrate = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.44, 0.62, 2, 0.04), kit.crateMat);
  topCrate.position.set(-0.52, 1.14, -0.35);
  topCrate.rotation.y = -0.14;
  topCrate.castShadow = !kit.isMobile;
  topCrate.receiveShadow = !kit.isMobile;
  group.add(topCrate);

  // Baked soft contact-shadow AO decal grounding the supply crate & sandbag cluster
  group.add(createContactShadowDecal(3.2, 2.2, 0.72));

  // Optional Tactical Radar Relay Pylon
  if (withRadarPylon) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.8, 7), kit.steelDarkMat);
    mast.position.set(0.72, 1.95, -0.32);
    group.add(mast);

    const scannerPivot = new THREE.Group();
    scannerPivot.position.set(0.72, 3.4, -0.32);
    const scannerBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.22), kit.steelDarkMat);
    scannerPivot.add(scannerBar);
    const scannerTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.26), kit.accentGlowMat);
    scannerTip.position.x = 0.56;
    scannerPivot.add(scannerTip);
    group.add(scannerPivot);
    kit.anims.rotators.push({ obj: scannerPivot, speedY: 1.45 });
  }

  kit.root.add(group);

  if (recordCollision) {
    kit.coverBoxes.push({
      minX: cx - 1.45,
      maxX: cx + 1.45,
      minZ: cz - 0.88,
      maxZ: cz + 0.68,
      height: 1.45,
    });
  }
}

function addRadarPylonCover(kit: CoverBuilderKit, cx: number, cz: number, recordCollision: boolean): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  // Octagonal armored concrete equipment plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.24, 1.25, 8), kit.barrierMat);
  plinth.position.y = 0.625;
  group.add(plinth);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 8), kit.hazardMat);
  ring.position.y = 1.12;
  group.add(ring);

  // Comms mast + rotating telemetry dish + glowing accent beacon
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 8), kit.steelDarkMat);
  pole.position.y = 2.4;
  group.add(pole);

  const headPivot = new THREE.Group();
  headPivot.position.y = 3.6;
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.36,
      metalness: 0.55,
      side: THREE.DoubleSide,
    })
  );
  dish.rotation.x = Math.PI * 0.65;
  headPivot.add(dish);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), kit.accentGlowMat);
  beacon.position.y = 0.45;
  headPivot.add(beacon);
  group.add(headPivot);
  kit.anims.rotators.push({ obj: headPivot, speedY: 0.92 });

  kit.root.add(group);

  if (recordCollision) {
    kit.coverBoxes.push({
      minX: cx - 1.18,
      maxX: cx + 1.18,
      minZ: cz - 1.18,
      maxZ: cz + 1.18,
      height: 1.4,
    });
  }
}

// ==================== ZERO-GC DYNAMIC WEATHER ENGINE ====================

interface WeatherEngineHandle {
  update: (dt: number, timeSec: number) => void;
}

function createWeatherEngine(
  root: THREE.Group,
  weather: DeltaWeatherSpec,
  arenaMode: 'range' | 'roam',
  isMobile: boolean,
  textures: EnvTextureRegistry,
  sunLight: THREE.DirectionalLight,
  rimLight: THREE.DirectionalLight | null,
  skyMat: THREE.MeshBasicMaterial | null
): WeatherEngineHandle {
  const rawCount = isMobile ? weather.particleCountMobile : weather.particleCountDesktop;
  const maxCap =
    weather.particleType === 'rain'
      ? isMobile
        ? 110
        : 260
      : isMobile
        ? 48
        : 120;
  const count = weather.particleType === 'none' ? 0 : Math.min(maxCap, Math.max(0, rawCount));

  // Spawn bounds tuned for immediate cinematic presence in both Roam and Range
  const minX = arenaMode === 'roam' ? -30 : -18;
  const maxX = arenaMode === 'roam' ? 30 : 18;
  const minY = 0.15;
  const maxY = arenaMode === 'roam' ? 21 : 15;
  const minZ = arenaMode === 'roam' ? -30 : -36;
  const maxZ = arenaMode === 'roam' ? 30 : 5;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const spanZ = maxZ - minZ;

  const rng = createSeededRng(hashString(`weather_${weather.id}_${arenaMode}`));

  // Rain LineSegments state (pre-allocated Float32Arrays — zero per-frame allocations!)
  let rainPositions: Float32Array | null = null;
  let rainPosAttr: THREE.BufferAttribute | null = null;
  let rainSpeeds: Float32Array | null = null;

  // Points state (snow / sand / dust)
  let pointPositions: Float32Array | null = null;
  let pointPosAttr: THREE.BufferAttribute | null = null;
  let pointSpeeds: Float32Array | null = null;
  let pointPhases: Float32Array | null = null;

  if (count > 0 && weather.particleType === 'rain') {
    rainPositions = new Float32Array(count * 6);
    rainSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = minX + rng() * spanX;
      const y = minY + rng() * spanY;
      const z = minZ + rng() * spanZ;
      const spd = 19 + rng() * 9;
      rainSpeeds[i] = spd;
      const idx = i * 6;
      rainPositions[idx] = x;
      rainPositions[idx + 1] = y;
      rainPositions[idx + 2] = z;
      rainPositions[idx + 3] = x + 0.19;
      rainPositions[idx + 4] = y + 0.92;
      rainPositions[idx + 5] = z + 0.08;
    }
    const geo = new THREE.BufferGeometry();
    rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
    geo.setAttribute('position', rainPosAttr);
    const mat = new THREE.LineBasicMaterial({
      color: weather.particleColorHex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(geo, mat);
    rainLines.frustumCulled = false;
    rainLines.name = 'weather_rain_streaks';
    root.add(rainLines);
  } else if (count > 0) {
    pointPositions = new Float32Array(count * 3);
    pointSpeeds = new Float32Array(count);
    pointPhases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      pointPositions[idx] = minX + rng() * spanX;
      pointPositions[idx + 1] = minY + rng() * spanY;
      pointPositions[idx + 2] = minZ + rng() * spanZ;
      pointSpeeds[i] =
        weather.particleType === 'snow'
          ? 1.7 + rng() * 2.1
          : weather.particleType === 'sand'
            ? 10.5 + rng() * 6.5
            : 0.28 + rng() * 0.45;
      pointPhases[i] = rng() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    pointPosAttr = new THREE.BufferAttribute(pointPositions, 3);
    geo.setAttribute('position', pointPosAttr);

    const spriteTex = textures.acquire('particle:soft:64', () => generateSoftParticleTexture(64));
    const pointSize =
      weather.particleType === 'snow'
        ? isMobile
          ? 0.14
          : 0.12
        : weather.particleType === 'sand'
          ? isMobile
            ? 0.22
            : 0.18
          : 0.12;
    const mat = new THREE.PointsMaterial({
      color: weather.particleColorHex,
      map: spriteTex,
      size: pointSize,
      transparent: true,
      opacity: weather.particleType === 'dust' ? 0.24 : 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.name = `weather_particles_${weather.particleType}`;
    root.add(pts);
  }

  // ---------- 3D SIGNATURE WEATHER VFX: DENSE FOG · AURORA NIGHT · EMP ECLIPSE ----------
  interface MistDriftPlane {
    mesh: THREE.Mesh;
    baseX: number;
    speedX: number;
    phase: number;
  }
  const fogMistPlanes: MistDriftPlane[] = [];
  const fogBeaconMats: THREE.MeshBasicMaterial[] = [];

  if (weather.particleType === 'fog') {
    const mistTex = textures.acquire('particle:soft:64', () => generateSoftParticleTexture(64));
    const mistCount = isMobile ? 6 : 10;
    const mistGeo = new THREE.PlaneGeometry(18, 5.2);
    for (let i = 0; i < mistCount; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        color: 0xdbe6ee,
        map: mistTex,
        transparent: true,
        opacity: 0.16 + (i % 3) * 0.04,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(mistGeo, mMat);
      const bx = -24 + (i / Math.max(1, mistCount - 1)) * 48;
      const bz = arenaMode === 'roam' ? -22 + (i % 4) * 14 : -14 - (i % 5) * 6.5;
      plane.position.set(bx, 1.8 + (i % 3) * 1.1, bz);
      plane.name = `weather_fog_mist_${i}`;
      root.add(plane);
      fogMistPlanes.push({
        mesh: plane,
        baseX: bx,
        speedX: 0.55 + (i % 4) * 0.22,
        phase: i * 1.35,
      });
    }

    // Glowing amber-orange runway guide beacons cutting through the dense fog
    const beaconGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const beaconPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.72, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
    const beaconZs = arenaMode === 'roam' ? [-18, -8, 2, 12] : [-6, -13, -20, -27];
    for (let i = 0; i < beaconZs.length; i++) {
      const bMat = new THREE.MeshBasicMaterial({ color: 0xf97316, toneMapped: false });
      fogBeaconMats.push(bMat);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(beaconPostGeo, postMat);
        post.position.set(side * 7.8, 0.36, beaconZs[i]);
        root.add(post);
        const bulb = new THREE.Mesh(beaconGeo, bMat);
        bulb.position.set(side * 7.8, 0.82, beaconZs[i]);
        root.add(bulb);
      }
    }
  }

  interface AuroraRibbon {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseY: number;
    phase: number;
  }
  const auroraRibbons: AuroraRibbon[] = [];
  if (weather.particleType === 'aurora') {
    const auroraTex = textures.acquire('weather:aurora_ribbon:128', () => {
      const { canvas, ctx } = makeCanvas(128, 128);
      if (ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0.0, 'rgba(139, 92, 246, 0)');
        g.addColorStop(0.28, 'rgba(167, 139, 250, 0.42)');
        g.addColorStop(0.55, 'rgba(56, 189, 248, 0.72)');
        g.addColorStop(0.82, 'rgba(52, 211, 153, 0.88)');
        g.addColorStop(1.0, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        // Subtle vertical curtain rays
        for (let x = 0; x < 128; x += 6) {
          ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(x, 0, 3, 128);
        }
      }
      const t = finalizeTexture(canvas, 3, 1);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return t;
    });

    const ribbonCount = isMobile ? 2 : 3;
    for (let i = 0; i < ribbonCount; i++) {
      const geo = new THREE.CylinderGeometry(
        62 + i * 10,
        62 + i * 10,
        15 + i * 2.5,
        24,
        1,
        true,
        Math.PI * 0.65,
        Math.PI * 0.7
      );
      const rMat = new THREE.MeshBasicMaterial({
        map: auroraTex,
        color: i === 0 ? 0x6ee7b7 : i === 1 ? 0x38bdf8 : 0xa78bfa,
        transparent: true,
        opacity: 0.42 - i * 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const ribbon = new THREE.Mesh(geo, rMat);
      const baseY = 26 + i * 5.5;
      ribbon.position.set(0, baseY, -8);
      ribbon.rotation.z = (i - 1) * 0.08;
      ribbon.frustumCulled = false;
      ribbon.name = `weather_aurora_ribbon_${i}`;
      root.add(ribbon);
      auroraRibbons.push({ mesh: ribbon, mat: rMat, baseY, phase: i * 1.9 });
    }
  }

  // EMP Solar Eclipse Corona + Cyan Horizon Pulse Ring
  let eclipseCoronaMesh: THREE.Mesh | null = null;
  let eclipseHaloMat: THREE.MeshBasicMaterial | null = null;
  let empPulseRing: THREE.Mesh | null = null;
  let empPulseMat: THREE.MeshBasicMaterial | null = null;
  if (weather.particleType === 'emp') {
    const eclipseGroup = new THREE.Group();
    const [sx, sy, sz] = weather.sunPosition;
    eclipseGroup.position.set(sx * 1.65, sy * 1.45, sz * 1.65);
    eclipseGroup.lookAt(0, 6, 0);

    const occultDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 24),
      new THREE.MeshBasicMaterial({ color: 0x04070e })
    );
    eclipseGroup.add(occultDisc);

    const coronaRing = new THREE.Mesh(
      new THREE.RingGeometry(4.15, 5.45, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    coronaRing.position.z = -0.05;
    eclipseGroup.add(coronaRing);
    eclipseCoronaMesh = coronaRing;

    eclipseHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: textures.acquire('particle:soft:64', () => generateSoftParticleTexture(64)),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const outerHalo = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), eclipseHaloMat);
    outerHalo.position.z = -0.12;
    eclipseGroup.add(outerHalo);
    root.add(eclipseGroup);

    // Expanding Cyan EMP Horizon Pulse Ring
    empPulseMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    empPulseRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 36), empPulseMat);
    empPulseRing.rotation.x = -Math.PI / 2;
    empPulseRing.position.set(0, 0.25, arenaMode === 'roam' ? 0 : -18);
    empPulseRing.name = 'weather_emp_horizon_pulse';
    root.add(empPulseRing);
  }

  // Subtle distant lightning state (storm_rain only: rare, gentle rim pulse every 7–13s)
  const lightningEnabled = Boolean(weather.lightningEnabled);
  const baseSunIntensity = sunLight.intensity;
  const baseRimIntensity = rimLight ? rimLight.intensity : 0;
  let nextFlashTime = 7.5 + rng() * 4.5;
  let flashElapsed = -1;
  let lightningSeed = 1337;

  const update = (rawDt: number, timeSec: number): void => {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    // 1. Update rain streaks in-place (ZERO allocations!)
    if (rainPositions && rainPosAttr && rainSpeeds) {
      const windX = -3.8;
      const windZ = -1.6;
      for (let i = 0; i < count; i++) {
        const idx = i * 6;
        const spd = rainSpeeds[i];
        let x = rainPositions[idx] + windX * dt;
        let y = rainPositions[idx + 1] - spd * dt;
        let z = rainPositions[idx + 2] + windZ * dt;

        if (y < minY) {
          y = maxY - (minY - y) % spanY;
          x = minX + ((x - minX + spanX * 1.37) % spanX);
          z = minZ + ((z - minZ + spanZ * 1.23) % spanZ);
        }
        if (x < minX) x += spanX;
        else if (x > maxX) x -= spanX;
        if (z < minZ) z += spanZ;
        else if (z > maxZ) z -= spanZ;

        const streakLen = 0.038 * spd;
        rainPositions[idx] = x;
        rainPositions[idx + 1] = y;
        rainPositions[idx + 2] = z;
        rainPositions[idx + 3] = x - windX * 0.045;
        rainPositions[idx + 4] = y + streakLen;
        rainPositions[idx + 5] = z - windZ * 0.045;
      }
      rainPosAttr.needsUpdate = true;
    }

    // 2. Update snow / sand / dust / aurora / emp points in-place (ZERO allocations!)
    if (pointPositions && pointPosAttr && pointSpeeds && pointPhases) {
      if (weather.particleType === 'snow') {
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          const phase = pointPhases[i];
          const spd = pointSpeeds[i];
          let x = pointPositions[idx] + (-1.45 + Math.sin(timeSec * 1.25 + phase) * 0.9) * dt;
          let y = pointPositions[idx + 1] - spd * dt;
          let z = pointPositions[idx + 2] + (0.65 + Math.cos(timeSec * 0.95 + phase) * 0.6) * dt;

          if (y < minY) y += spanY;
          if (x < minX) x += spanX;
          else if (x > maxX) x -= spanX;
          if (z < minZ) z += spanZ;
          else if (z > maxZ) z -= spanZ;

          pointPositions[idx] = x;
          pointPositions[idx + 1] = y;
          pointPositions[idx + 2] = z;
        }
      } else if (weather.particleType === 'sand') {
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          const phase = pointPhases[i];
          const spd = pointSpeeds[i];
          let x = pointPositions[idx] + spd * dt;
          let y = pointPositions[idx + 1] + (Math.sin(timeSec * 2.2 + phase) * 0.7 - 0.35) * dt;
          let z = pointPositions[idx + 2] + spd * 0.22 * dt;

          if (x > maxX) x -= spanX;
          if (z > maxZ) z -= spanZ;
          if (y < minY) y = maxY * 0.75;
          else if (y > maxY) y = minY + 1.0;

          pointPositions[idx] = x;
          pointPositions[idx + 1] = y;
          pointPositions[idx + 2] = z;
        }
      } else {
        // Gentle floating atmospheric dust / fog / aurora / emp motes
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          const phase = pointPhases[i];
          const spd = pointSpeeds[i];
          let x = pointPositions[idx] + (0.42 + Math.sin(timeSec * 0.45 + phase) * 0.35) * dt;
          let y = pointPositions[idx + 1] + Math.cos(timeSec * 0.55 + phase) * spd * dt;
          let z = pointPositions[idx + 2] + Math.sin(timeSec * 0.38 + phase * 1.3) * 0.25 * dt;

          if (x > maxX) x -= spanX;
          else if (x < minX) x += spanX;
          if (y < minY + 0.4) y = maxY - 0.5;
          else if (y > maxY) y = minY + 0.6;
          if (z > maxZ) z -= spanZ;
          else if (z < minZ) z += spanZ;

          pointPositions[idx] = x;
          pointPositions[idx + 1] = y;
          pointPositions[idx + 2] = z;
        }
      }
      pointPosAttr.needsUpdate = true;
    }

    // 3. Dense fog drifting mist planes + sequential runway beacon pulse
    if (fogMistPlanes.length > 0) {
      for (const mp of fogMistPlanes) {
        mp.mesh.position.x = mp.baseX + Math.sin(timeSec * mp.speedX * 0.35 + mp.phase) * 5.2;
      }
      for (let i = 0; i < fogBeaconMats.length; i++) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 3.2 - i * 0.85);
        fogBeaconMats[i].color.setRGB(1.0 * pulse + 0.2, 0.45 * pulse, 0.08 * pulse);
      }
    }

    // 4. Animated Northern Lights ribbons in aurora_night
    if (auroraRibbons.length > 0) {
      for (let i = 0; i < auroraRibbons.length; i++) {
        const r = auroraRibbons[i];
        r.mesh.rotation.y = Math.sin(timeSec * 0.14 + r.phase) * 0.22;
        r.mesh.position.y = r.baseY + Math.sin(timeSec * 0.42 + r.phase) * 1.4;
        r.mat.opacity = 0.28 + 0.16 * (0.5 + 0.5 * Math.sin(timeSec * 0.72 + r.phase));
      }
    }

    // 5. EMP Solar Eclipse corona breath + periodic cyan EMP horizon pulse wave
    if (eclipseCoronaMesh && eclipseHaloMat && empPulseRing && empPulseMat) {
      const coronaScale = 1 + Math.sin(timeSec * 1.6) * 0.035;
      eclipseCoronaMesh.scale.setScalar(coronaScale);
      eclipseHaloMat.opacity = 0.28 + Math.sin(timeSec * 1.2) * 0.08;

      const cycle = (timeSec % 6.2) / 6.2;
      if (cycle < 0.45) {
        const t = cycle / 0.45;
        const eased = 1 - Math.pow(1 - t, 2.4);
        empPulseRing.scale.setScalar(4 + eased * 44);
        empPulseMat.opacity = (1 - t) * 0.34;
        if (rimLight) rimLight.intensity = baseRimIntensity + (1 - t) * 0.55;
      } else {
        empPulseMat.opacity = 0;
        if (rimLight) rimLight.intensity = baseRimIntensity;
      }
    }

    // 6. Subtle distant lightning rim pulse in storm_rain (never harsh blinding white!)
    if (lightningEnabled) {
      if (flashElapsed < 0 && timeSec >= nextFlashTime) {
        flashElapsed = 0;
        lightningSeed = (Math.imul(lightningSeed, 1664525) + 1013904223) >>> 0;
        const frac = (lightningSeed & 0xffff) / 65535;
        nextFlashTime = timeSec + 7.2 + frac * 5.6; // strictly every 7.2–12.8s
      }
      if (flashElapsed >= 0) {
        flashElapsed += dt;
        let pulse = 0;
        if (flashElapsed < 0.08) {
          pulse = flashElapsed / 0.08;
        } else if (flashElapsed < 0.16) {
          pulse = 1 - ((flashElapsed - 0.08) / 0.08) * 0.72;
        } else if (flashElapsed < 0.23) {
          pulse = 0.28 + ((flashElapsed - 0.16) / 0.07) * 0.58;
        } else if (flashElapsed < 0.44) {
          pulse = 0.86 * (1 - (flashElapsed - 0.23) / 0.21);
        } else {
          flashElapsed = -1;
          pulse = 0;
        }
        sunLight.intensity = baseSunIntensity + pulse * 0.92;
        if (rimLight) rimLight.intensity = baseRimIntensity + pulse * 0.78;
        if (skyMat) {
          const skyBoost = 1 + pulse * 0.18;
          skyMat.color.setRGB(skyBoost, skyBoost * 1.02, skyBoost * 1.06);
        }
      }
    }
  };

  return { update };
}

// ==================== MAIN PUBLIC BUILDER ====================

const ENV_OWNED_FOGS = new WeakSet<THREE.Fog | THREE.FogExp2>();
const ENV_OWNED_BACKGROUNDS = new WeakSet<object>();

export function buildBattlefieldEnvironment3D(
  scene: THREE.Scene,
  options: BattlefieldEnvOptions
): BattlefieldEnvHandle {
  const mapSpec = getDeltaMapSpec(options.mapId);
  const weather = getDeltaWeatherSpec(options.weatherId);
  const arenaMode = options.arenaMode;
  const isMobile = Boolean(options.isMobile);
  const isSciFiMp = Boolean(options.isSciFiMp);
  const isLowTierInit = getActiveGpuPerformanceTier() === 'low';
  const texSize = isLowTierInit ? 128 : isMobile ? 256 : 512;

  const textures = new EnvTextureRegistry(isMobile);
  const root = new THREE.Group();
  root.name = `battlefield_env_${mapSpec.id}_${weather.id}_${arenaMode}`;

  const coverBoxes: CoverBox3D[] = [];
  const anims: EnvAnimHooks = {
    rotators: [],
    blinkers: [],
    pulses: [],
    swayers: [],
  };
  const glbSwaps: GlbSwapHandle[] = [];
  const glbAbortController = new AbortController();

  // ---------- 1. 360° PHOTOGRAPHIC PANORAMIC SKY, HORIZON FOG & LRU-CACHED PMREM IBL ----------
  const prevFog = scene.fog && !ENV_OWNED_FOGS.has(scene.fog) ? scene.fog : null;
  const prevBackground =
    scene.background && !ENV_OWNED_BACKGROUNDS.has(scene.background) ? scene.background : null;

  let skyHandle: AtmosphericEnvResult | null = null;
  let appliedFog: THREE.FogExp2 | null = null;
  let appliedBackground: THREE.Color | null = null;

  if (options.renderer) {
    skyHandle = applyPanoramicSkyEnvironment(options.renderer, scene, weather.id, {
      mapId: mapSpec.id,
      isMobile,
      applyFog: true,
      signal: glbAbortController.signal,
    });
    options.renderer.toneMappingExposure = skyHandle.exposure;
    if (scene.fog instanceof THREE.FogExp2) {
      appliedFog = scene.fog;
      ENV_OWNED_FOGS.add(appliedFog);
    }
  } else {
    appliedFog = new THREE.FogExp2(weather.fogHex, weather.fogDensity);
    appliedBackground = new THREE.Color(weather.skyHorizonHex);
    ENV_OWNED_FOGS.add(appliedFog);
    ENV_OWNED_BACKGROUNDS.add(appliedBackground);
    scene.fog = appliedFog;
    scene.background = appliedBackground;
  }

  // ---------- 2. FALLBACK GRADIENT SKY DOME (ONLY WHEN NO PANORAMIC SKY IS ACTIVE) ----------
  let skyMat: THREE.MeshBasicMaterial | null = null;
  if (!skyHandle && !options.skipFallbackSky) {
    const skyRadius = arenaMode === 'roam' ? 88 : 82;
    const skyW = isMobile ? 256 : 512;
    const skyH = isMobile ? 128 : 256;
    const skyTex = textures.acquire(`sky:${weather.id}:${skyW}x${skyH}`, () =>
      generateSkyDomeTexture(weather, skyW, skyH)
    );
    skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(skyRadius, isMobile ? 20 : 30, isMobile ? 12 : 18),
      skyMat
    );
    skyDome.renderOrder = -100;
    skyDome.name = 'battlefield_sky_dome';
    root.add(skyDome);
  }

  // ---------- 3. CONSOLIDATED TACTICAL LIGHTING RIG (MINIMAL ACTIVE LIGHTS FOR FAST SHADERS) ----------
  const isLowTier = getActiveGpuPerformanceTier() === 'low';
  const ambientFold = weather.ambientIntensity * 0.28 + (isLowTier ? 0.22 : 0);
  const hemiLight = new THREE.HemisphereLight(
    skyHandle ? skyHandle.hemiSkyColor : weather.hemiSkyHex,
    skyHandle ? skyHandle.hemiGroundColor : weather.hemiGroundHex,
    (skyHandle ? skyHandle.hemiIntensity * 0.92 : weather.hemiIntensity * 0.92) + ambientFold
  );
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(
    skyHandle ? skyHandle.sunColor : weather.sunColorHex,
    (skyHandle ? skyHandle.sunIntensity : weather.sunIntensity * 0.92) * (isLowTier ? 1.12 : 1.0)
  );
  if (skyHandle) {
    sunLight.position.copy(skyHandle.sunDirection).multiplyScalar(54);
    sunLight.position.y = Math.max(16, sunLight.position.y);
  } else {
    sunLight.position.set(weather.sunPosition[0], weather.sunPosition[1], weather.sunPosition[2]);
  }
  configureDirectionalShadow(sunLight, isMobile, arenaMode === 'roam' ? 28 : 14);
  root.add(sunLight);

  // Crisp cinematic counter-angled sky bounce rim light (omitted on low-tier GPUs to keep 1 DirectionalLight shader!)
  let rimLight: THREE.DirectionalLight | null = null;
  if (!isLowTier) {
    const rimHex =
      weather.id === 'golden_dusk'
        ? '#7b95b3'
        : weather.id === 'blizzard_night'
          ? '#7898b8'
          : weather.id === 'aurora_night'
            ? '#6ee7b7'
            : weather.id === 'emp_eclipse'
              ? '#38bdf8'
              : weather.id === 'dense_fog'
                ? '#b6cad8'
                : weather.id === 'sandstorm'
                  ? '#d6b48a'
                  : '#8da4bc';
    const rimIntensity =
      weather.id === 'blizzard_night' || weather.id === 'aurora_night' || weather.id === 'emp_eclipse'
        ? 0.68
        : 0.5;
    rimLight = new THREE.DirectionalLight(rimHex, rimIntensity);
    rimLight.position.set(-sunLight.position.x * 0.7, 16, -sunLight.position.z * 0.85);
    root.add(rimLight);
  }

  // ---------- 4. SEAMLESS MEGASCANS PBR GROUND PLANE, TACTICAL MARKINGS & EXTRACTION PAD ----------
  const isWet = weather.id === 'storm_rain' || mapSpec.id === 'sanhok_jungle';
  const groundPreset = getGroundPBRPreset(mapSpec.id, weather.id);
  const groundRepeat = arenaMode === 'roam' ? groundPreset.repeat : Math.round(groundPreset.repeat * 0.85);
  const groundTintByMap: Record<DeltaMapId, number> = {
    zero_dam: 0xc8ced4,
    layali_grove: 0xd4ccb8,
    space_city: 0xbec6cf,
    brakkesh: 0xdcc8ad,
    arctic_outpost: 0xd9e3ec,
    erangel_island: 0xb7c2b2,
    sanhok_jungle: 0x8ea390,
    vikendi_glacier: 0xdbeafe,
  };
  const groundMat = new THREE.MeshStandardMaterial({
    color: isWet ? (mapSpec.id === 'sanhok_jungle' ? 0x889e8c : 0xb4bec8) : groundTintByMap[mapSpec.id],
    roughness: groundPreset.roughness,
    metalness: groundPreset.metalness,
  });
  applyPBRTextureSetToMaterial(
    groundMat,
    groundPreset.setName,
    groundRepeat,
    groundRepeat,
    groundPreset.normalScale,
    {
      isMobile,
      applyAlbedo: true,
      roughness: groundPreset.roughness,
      metalness: groundPreset.metalness,
      envMapIntensity: isWet ? 1.42 : 0.96,
    }
  );
  if (isWet) {
    groundMat.roughness = Math.min(groundMat.roughness, 0.28);
  }

  const groundSize = arenaMode === 'roam' ? 148 : 156;
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, 0, arenaMode === 'roam' ? 0 : -26);
  groundMesh.receiveShadow = !isMobile;
  groundMesh.name = 'battlefield_ground';
  root.add(groundMesh);

  // Subdued tactical stencil paint & PBR material kit (ZERO neon cyan arcade stripes!)
  const accentGlowMat = new THREE.MeshBasicMaterial({ color: 0xb89348 });
  const laneLineMat = new THREE.MeshBasicMaterial({
    color: 0x8a9299,
    transparent: true,
    opacity: 0.24,
  });
  const hazardTex2 = textures.acquire(`hazard:2:${texSize}`, () => generateHazardTexture(2, texSize));
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex2,
    roughness: 0.56,
    metalness: 0.24,
  });
  const barrierPbrName =
    mapSpec.id === 'brakkesh' || mapSpec.id === 'layali_grove'
      ? 'desert_sandstone'
      : 'concrete_weathered';
  const barrierTex = textures.acquire(`barrier:${mapSpec.accentHex}:${texSize}`, () =>
    generateBarrierTexture('#9e8854', texSize)
  );
  const barrierMat = new THREE.MeshStandardMaterial({
    map: barrierTex,
    roughness: isWet ? 0.45 : 0.88,
    metalness: 0.05,
  });
  applyPBRTextureSetToMaterial(barrierMat, barrierPbrName, 2, 1, 0.88, {
    isMobile,
    applyAlbedo: false,
    roughness: isWet ? 0.45 : 0.88,
    metalness: 0.05,
  });

  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0xcbbba0,
    roughness: 0.95,
    metalness: 0.0,
  });
  applyPBRTextureSetToMaterial(sandbagMat, 'burlap_sandbag', 2, 2, 1.08, {
    isMobile,
    applyAlbedo: true,
    roughness: 0.95,
    metalness: 0.0,
  });

  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x262c33,
    roughness: 0.44,
    metalness: 0.76,
  });
  applyPBRTextureSetToMaterial(steelDarkMat, 'steel_deck_industrial', 2, 2, 0.75, {
    isMobile,
    applyAlbedo: false,
    roughness: 0.44,
    metalness: 0.76,
    envMapIntensity: 1.0,
  });

  const crateMat = new THREE.MeshStandardMaterial({
    color:
      mapSpec.id === 'brakkesh'
        ? 0x6b563a
        : mapSpec.id === 'arctic_outpost' || mapSpec.id === 'vikendi_glacier'
          ? 0x3b4856
          : 0x3f4c3d,
    roughness: 0.56,
    metalness: 0.38,
  });
  applyPBRTextureSetToMaterial(crateMat, 'steel_deck_industrial', 2, 2, 0.65, {
    isMobile,
    applyAlbedo: false,
    roughness: 0.56,
    metalness: 0.38,
  });

  const mapContainerPalettes: Record<DeltaMapId, Array<{ pal: ContainerPaletteId; code: string }>> = {
    zero_dam: [
      { pal: 'olive', code: 'CL-01' },
      { pal: 'navy', code: 'AX-7' },
      { pal: 'rust', code: '04' },
    ],
    layali_grove: [
      { pal: 'olive', code: 'CL-02' },
      { pal: 'sand', code: 'AX-5' },
      { pal: 'rust', code: '08' },
    ],
    space_city: [
      { pal: 'slate', code: 'XG-03' },
      { pal: 'navy', code: 'AX-9' },
      { pal: 'rust', code: '12' },
    ],
    brakkesh: [
      { pal: 'sand', code: 'CS-04' },
      { pal: 'rust', code: 'AX-3' },
      { pal: 'olive', code: '06' },
    ],
    arctic_outpost: [
      { pal: 'arctic', code: 'JG-05' },
      { pal: 'slate', code: 'AX-8' },
      { pal: 'navy', code: '11' },
    ],
    erangel_island: [
      { pal: 'navy', code: 'EG-06' },
      { pal: 'rust', code: 'AX-4' },
      { pal: 'olive', code: '09' },
    ],
    sanhok_jungle: [
      { pal: 'olive', code: 'SN-07' },
      { pal: 'rust', code: 'AX-6' },
      { pal: 'sand', code: '14' },
    ],
    vikendi_glacier: [
      { pal: 'arctic', code: 'VK-08' },
      { pal: 'navy', code: 'AX-2' },
      { pal: 'slate', code: '15' },
    ],
  };

  const containerPaletteTintHex: Record<ContainerPaletteId, number> = {
    olive: 0x3f4e3f,
    navy: 0x324558,
    rust: 0x7c4430,
    slate: 0x48525d,
    sand: 0x8b7250,
    arctic: 0x55677a,
  };

  const containerTintHexes = mapContainerPalettes[mapSpec.id].map(
    ({ pal }) => containerPaletteTintHex[pal]
  );

  const containerMats = mapContainerPalettes[mapSpec.id].map(({ pal, code }) => {
    const tex = textures.acquire(`container:${pal}:${code}:${texSize}`, () =>
      generateContainerTexture(pal, code, texSize)
    );
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isWet ? 0.36 : 0.54,
      metalness: 0.56,
    });
    applyPBRTextureSetToMaterial(mat, 'corrugated_steel', 2, 1, 0.78, {
      isMobile,
      applyAlbedo: false,
      roughness: isWet ? 0.36 : 0.54,
      metalness: 0.56,
      envMapIntensity: 0.96,
    });
    return mat;
  });

  if (arenaMode === 'roam') {
    const laneLineGeo = new THREE.PlaneGeometry(0.18, 44);
    for (const lx of [-12.5, 0, 12.5]) {
      const line = new THREE.Mesh(laneLineGeo, laneLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(lx, 0.015, 0);
      root.add(line);
    }

    const compassRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.95, 36), laneLineMat);
    compassRing.rotation.x = -Math.PI / 2;
    compassRing.position.set(0, 0.016, 0);
    root.add(compassRing);

    const helipadTex = textures.acquire(`helipad:${mapSpec.id}:${texSize}`, () =>
      generateHelipadTexture(mapSpec, texSize)
    );
    const helipadDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 8.6),
      new THREE.MeshBasicMaterial({
        map: helipadTex,
        transparent: true,
        depthWrite: false,
      })
    );
    helipadDecal.rotation.x = -Math.PI / 2;
    helipadDecal.position.set(0, 0.02, EXTRACT_Z);
    root.add(helipadDecal);

    const lzPulseRing = new THREE.Mesh(
      new THREE.RingGeometry(3.85, 4.14, 32),
      new THREE.MeshBasicMaterial({
        color: 0x4f9d76,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lzPulseRing.rotation.x = -Math.PI / 2;
    lzPulseRing.position.set(0, 0.026, EXTRACT_Z);
    root.add(lzPulseRing);
    anims.pulses.push({ obj: lzPulseRing, baseScale: 1, amp: 0.05, speed: 2.2, phase: 0 });

    // Brutalist Compound Perimeter Boundary Walls bound to shared Megascans bunker_facade PBR
    const perimeterWallMat = new THREE.MeshStandardMaterial({
      color: 0x6b7075,
      roughness: 0.88,
      metalness: 0.08,
    });
    applyPBRTextureSetToMaterial(perimeterWallMat, 'bunker_facade', 6, 1, 0.88, {
      isMobile,
      applyAlbedo: true,
      roughness: 0.88,
      metalness: 0.08,
    });
    const wallH = 3.1;
    const addPerimeterSegment = (x: number, z: number, w: number, d: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), perimeterWallMat);
      wall.position.set(x, wallH * 0.5, z);
      wall.castShadow = !isMobile;
      wall.receiveShadow = !isMobile;
      root.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), hazardMat);
      cap.position.set(x, wallH + 0.06, z);
      root.add(cap);
    };
    addPerimeterSegment(0, -ARENA_HALF - 0.6, ARENA_HALF * 2 + 2.2, 1.2);
    addPerimeterSegment(0, ARENA_HALF + 0.6, ARENA_HALF * 2 + 2.2, 1.2);
    addPerimeterSegment(-ARENA_HALF - 0.6, 0, 1.2, ARENA_HALF * 2 + 2.2);
    addPerimeterSegment(ARENA_HALF + 0.6, 0, 1.2, ARENA_HALF * 2 + 2.2);

    const pilasterGeo = new THREE.BoxGeometry(1.6, wallH + 0.85, 1.6);
    const pilasterTransforms: Array<{ x: number; y: number; z: number }> = [];
    for (let p = -ARENA_HALF; p <= ARENA_HALF; p += 13) {
      pilasterTransforms.push({ x: p, y: (wallH + 0.85) * 0.5, z: -ARENA_HALF - 0.6 });
      pilasterTransforms.push({ x: p, y: (wallH + 0.85) * 0.5, z: ARENA_HALF + 0.6 });
      if (Math.abs(p) < ARENA_HALF) {
        pilasterTransforms.push({ x: -ARENA_HALF - 0.6, y: (wallH + 0.85) * 0.5, z: p });
        pilasterTransforms.push({ x: ARENA_HALF + 0.6, y: (wallH + 0.85) * 0.5, z: p });
      }
    }
    root.add(createInstancedBoxes(pilasterGeo, steelDarkMat, pilasterTransforms));
  } else {
    // RANGE MODE: Crisp outdoor concrete range lane lines (keeps x ∈ [-7,7] unobstructed!)
    const sideStripGeo = new THREE.PlaneGeometry(0.16, 32);
    for (const sx of [-6.8, 6.8]) {
      const strip = new THREE.Mesh(sideStripGeo, laneLineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(sx, 0.016, -15);
      root.add(strip);
    }
    const distLineGeo = new THREE.PlaneGeometry(13.6, 0.12);
    for (const dz of [-6, -10.5, -16, -22]) {
      const line = new THREE.Mesh(distLineGeo, laneLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, 0.015, dz);
      root.add(line);
    }
    const helipadTex = textures.acquire(`helipad:${mapSpec.id}:${texSize}`, () =>
      generateHelipadTexture(mapSpec, texSize)
    );
    const rangePad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: helipadTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    rangePad.rotation.x = -Math.PI / 2;
    rangePad.position.set(0, 0.018, -19.2);
    root.add(rangePad);
  }

  // ---------- 5. 360° CRAGGY CANYON MOUNTAIN PERIMETER RING (REPLACES ALL CONE PYRAMIDS!) ----------
  const terrainRingAnchor = new THREE.Group();
  terrainRingAnchor.position.set(0, -0.35, arenaMode === 'roam' ? 0 : -22);
  terrainRingAnchor.name = 'env_combat_terrain_ring_anchor';
  root.add(terrainRingAnchor);
  const terrainPbr =
    mapSpec.id === 'brakkesh' || mapSpec.id === 'layali_grove'
      ? 'desert_sandstone'
      : mapSpec.id === 'arctic_outpost' || mapSpec.id === 'vikendi_glacier'
        ? 'alpine_snow_rock'
        : 'concrete_weathered';
  const terrainTint =
    mapSpec.id === 'brakkesh' || mapSpec.id === 'layali_grove'
      ? 0xb69c7a
      : mapSpec.id === 'arctic_outpost' || mapSpec.id === 'vikendi_glacier'
        ? 0x9aa9b8
        : mapSpec.id === 'sanhok_jungle'
          ? 0x526450
          : mapSpec.id === 'erangel_island'
            ? 0x6b7766
            : 0x76746e;
  const terrainSwap = mountGlbAsync(
    terrainRingAnchor,
    null,
    'env_combat_terrain_ring',
    (inst) => {
      const rockSlots = [
        ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.CONCRETE] || []),
        ...(inst.materialsBySlot[GLB_MATERIAL_SLOTS.ROCK] || []),
      ];
      for (const m of rockSlots) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std.isMeshStandardMaterial) continue;
        std.color.setHex(terrainTint);
        applyPBRTextureSetToMaterial(std, terrainPbr, 4, 2, 0.95, {
          isMobile,
          applyAlbedo: true,
          roughness: 0.93,
          metalness: 0.02,
          envMapIntensity: 0.65,
        });
      }
    },
    {
      signal: glbAbortController.signal,
      isMobile,
      castShadow: false,
      receiveShadow: !isMobile,
      freezeStatic: true,
      scale: [1.04, 1.08, 1.04],
      envMapIntensity: 0.72,
      delayMs: 360,
    }
  );
  glbSwaps.push(terrainSwap);

  // ---------- 6. BESPOKE PERIMETER LANDMARKS FOR ALL 8 BATTLEFIELD MAPS ----------
  const landmarkCtx: LandmarkBuildContext = {
    root,
    mapSpec,
    weather,
    arenaMode,
    isMobile,
    textures,
    anims,
    glbSwaps,
    abortSignal: glbAbortController.signal,
    isSciFiMp,
  };
  switch (mapSpec.landmarkType) {
    case 'dam':
      buildZeroDamLandmarks(landmarkCtx);
      break;
    case 'villa':
      buildLayaliGroveLandmarks(landmarkCtx);
      break;
    case 'launchpad':
      buildSpaceCityLandmarks(landmarkCtx);
      break;
    case 'citadel':
      buildBrakkeshLandmarks(landmarkCtx);
      break;
    case 'outpost':
      buildArcticOutpostLandmarks(landmarkCtx);
      break;
    case 'island':
      buildErangelIslandLandmarks(landmarkCtx);
      break;
    case 'jungle':
      buildSanhokJungleLandmarks(landmarkCtx);
      break;
    case 'glacier':
      buildVikendiGlacierLandmarks(landmarkCtx);
      break;
  }

  // ---------- 7. REFINED TACTICAL COVER OBJECTS, HUMVEE & HESCO FORTIFICATIONS ----------
  const coverKit: CoverBuilderKit = {
    root,
    coverBoxes,
    mapSpec,
    isMobile,
    textures,
    anims,
    steelDarkMat,
    hazardMat,
    barrierMat,
    sandbagMat,
    crateMat,
    accentGlowMat,
    containerMats,
    containerTintHexes,
    steelBoxBatches: [],
    hazardBoxBatches: [],
    sandbagBatches: [],
    glbSwaps,
    abortSignal: glbAbortController.signal,
    skipDecorativeGlbs: isLowTier && arenaMode === 'range',
  };

  if (arenaMode === 'roam') {
    // 4 Hero Corrugated Shipping Containers (exact tactical lane positions, clear of all crates & spawns!)
    addShippingContainer(coverKit, -8.0, 5.2, 5.0, 2.6, 2.3, 0, true);
    addShippingContainer(coverKit, 8.0, 5.2, 5.0, 2.6, 2.3, 1, true);
    addShippingContainer(coverKit, -15.5, -7.8, 2.4, 2.6, 5.2, 2, true);
    addShippingContainer(coverKit, 15.5, -7.8, 2.4, 2.6, 5.2, 0, true);

    // 4 Beveled Concrete Jersey Barriers with Tactical Sandbags
    addJerseyBarrier(coverKit, -6.5, -4.5, 2.9, 1.32, 1.08, true, true);
    addJerseyBarrier(coverKit, 6.5, -4.5, 2.9, 1.32, 1.08, true, true);
    addJerseyBarrier(coverKit, 3.4, 13.0, 3.0, 1.24, 1.0, false, true);
    addJerseyBarrier(coverKit, 0.0, -8.5, 3.8, 1.4, 1.15, true, true);

    // Hero Military Humvee & Hesco Bastion Bunkers (strictly omitted in WeChat MP sci-fi compliance mode!)
    if (!isSciFiMp) {
      addMilitaryHumvee(coverKit, -18.5, -16.8, 0.56, true);
      addHescoBunker(coverKit, -10.8, -14.2, 0.24, 1.0, true);
      addHescoBunker(coverKit, 10.8, -14.2, -0.24, 1.0, true);
    }

    // 2 South Flank Sandbag & Supply Crate Clusters
    addSandbagCrateCluster(coverKit, -15.8, 14.8, false, true);
    addSandbagCrateCluster(coverKit, 15.8, 14.8, true, true);

    // 2 North Courtyard Flanking Tactical Radar Pylon Bunkers
    addRadarPylonCover(coverKit, -11.8, -18.2, true);
    addRadarPylonCover(coverKit, 11.8, -18.2, true);
  } else {
    // RANGE MODE: Crisp flanking Delta Force compound cover outside shooting corridor (x = ±9..±15)
    addShippingContainer(coverKit, -12.4, -14.2, 2.5, 2.6, 5.4, 0, false, 0.14);
    addShippingContainer(coverKit, 12.4, -14.2, 2.5, 2.6, 5.4, 1, false, -0.14);
    addShippingContainer(coverKit, -14.2, -24.5, 5.2, 2.6, 2.4, 2, false, 0.35);
    addShippingContainer(coverKit, 14.2, -24.5, 5.2, 2.6, 2.4, 0, false, -0.35);

    addJerseyBarrier(coverKit, -8.8, -6.4, 3.2, 1.25, 1.02, true, false, 0.28);
    addJerseyBarrier(coverKit, 8.8, -6.4, 3.2, 1.25, 1.02, true, false, -0.28);
    addJerseyBarrier(coverKit, 0, -28.0, 11.2, 1.35, 1.08, true, false, 0);

    // Hero Military Humvee & Hesco Bastion Bunkers flanking the outdoor range apron (omitted in WeChat MP mode!)
    if (!isSciFiMp) {
      addMilitaryHumvee(coverKit, -11.6, -20.0, 0.48, false);
      addHescoBunker(coverKit, -10.0, -9.8, 0.22, 0.96, false);
      addHescoBunker(coverKit, 10.0, -9.8, -0.22, 0.96, false);
    }

    addSandbagCrateCluster(coverKit, 10.2, -19.5, false, false);
    addRadarPylonCover(coverKit, -15.4, -8.5, false);
    addRadarPylonCover(coverKit, 15.4, -8.5, false);
  }

  flushCoverInstancedBatches(coverKit);

  // ---------- 7B. NEXT-GEN CINEMA: WET RAIN-PUDDLE REFLECTIONS & VOLUMETRIC FLOODLIGHTS ----------
  buildWetPuddleReflections(root, mapSpec, weather, arenaMode, isMobile, textures);
  buildVolumetricFloodlightShafts(root, mapSpec, weather, arenaMode, isMobile, textures, anims);

  // ---------- 8. ZERO-GC DYNAMIC WEATHER PARTICLES & LIGHTNING ----------
  const weatherEngine = createWeatherEngine(
    root,
    weather,
    arenaMode,
    isMobile,
    textures,
    sunLight,
    rimLight,
    skyMat
  );

  scene.add(root);

  // ---------- 9. ZERO-GC FRAME UPDATE LOOP ----------
  const update = (rawDt: number, timeSec: number): void => {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    weatherEngine.update(dt, timeSec);

    for (let i = 0; i < anims.rotators.length; i++) {
      const item = anims.rotators[i];
      item.obj.rotation.y += item.speedY * dt;
    }

    for (let i = 0; i < anims.blinkers.length; i++) {
      const item = anims.blinkers[i];
      const wave = 0.5 + 0.5 * Math.sin(timeSec * item.speed + item.phase);
      item.mat.opacity = item.minOp + wave * (item.maxOp - item.minOp);
    }

    for (let i = 0; i < anims.pulses.length; i++) {
      const item = anims.pulses[i];
      const s = item.baseScale + Math.sin(timeSec * item.speed + item.phase) * item.amp;
      item.obj.scale.set(s, s, 1);
    }

    for (let i = 0; i < anims.swayers.length; i++) {
      const item = anims.swayers[i];
      item.obj.rotation.z = item.baseRotZ + Math.sin(timeSec * item.speed + item.phase) * item.amp;
    }

    if (anims.waterMat) {
      anims.waterMat.emissiveIntensity = 0.36 + 0.12 * Math.sin(timeSec * 1.8);
    }

    if (anims.auroraRing) {
      anims.auroraRing.rotation.y = timeSec * 0.028;
    }
  };

  // ---------- 9. FULL WEBGL MEMORY DISPOSAL (SHARED-RESOURCE SAFE) ----------
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;

    glbAbortController.abort();
    for (let i = 0; i < glbSwaps.length; i++) {
      glbSwaps[i].cancel();
    }
    glbSwaps.length = 0;

    if (skyHandle) {
      skyHandle.dispose();
      skyHandle = null;
    }

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const extraTextures = new Set<THREE.Texture>();

    const collectMaterialTextures = (mat: THREE.Material) => {
      const std = mat as Partial<THREE.MeshStandardMaterial>;
      const candidates: Array<THREE.Texture | null | undefined> = [
        std.map,
        std.bumpMap,
        std.roughnessMap,
        std.metalnessMap,
        std.emissiveMap,
        std.alphaMap,
        std.normalMap,
        std.aoMap,
      ];
      for (let i = 0; i < candidates.length; i++) {
        const tex = candidates[i];
        if (tex && !textures.isManaged(tex) && !tex.userData?.__sharedResource) {
          extraTextures.add(tex);
        }
      }
    };

    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Points ||
        obj instanceof THREE.LineSegments ||
        obj instanceof THREE.Line
      ) {
        if (obj.geometry && !obj.geometry.userData?.__sharedResource) {
          geometries.add(obj.geometry);
        }
        const matOrArr = obj.material;
        if (Array.isArray(matOrArr)) {
          for (let i = 0; i < matOrArr.length; i++) {
            const m = matOrArr[i];
            if (m && !m.userData?.__sharedResource) materials.add(m);
          }
        } else if (matOrArr && !matOrArr.userData?.__sharedResource) {
          materials.add(matOrArr);
        }
      }
    });

    for (const mat of materials) {
      collectMaterialTextures(mat);
      mat.dispose();
    }
    for (const tex of extraTextures) {
      tex.dispose();
    }
    for (const geo of geometries) {
      geo.dispose();
    }

    textures.releaseAll();

    root.clear();
    scene.remove(root);

    if (appliedFog && scene.fog === appliedFog) {
      scene.fog = prevFog;
    }
    if (appliedBackground && scene.background === appliedBackground) {
      scene.background = prevBackground;
    }
  };

  return {
    root,
    update,
    dispose,
    coverBoxes,
  };
}
