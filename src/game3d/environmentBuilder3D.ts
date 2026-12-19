import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getDeltaMapSpec, getDeltaWeatherSpec } from '../data/battlefieldMaps';
import type {
  DeltaMapId,
  DeltaMapSpec,
  DeltaWeatherId,
  DeltaWeatherSpec,
} from '../data/battlefieldMaps';

// ============================================================================
// 《苍穹行动 · 战术词域》 AAA-MOBILE PROCEDURAL 3D BATTLEFIELD ENVIRONMENT & WEATHER ENGINE
// Zero network downloads · Ref-counted CanvasTexture cache · Zero-GC 60fps loop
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

// ---------- 1. PROCEDURAL GROUND TEXTURE (5 AUTHENTIC MAP SURFACES) ----------

function generateGroundTexture(
  mapSpec: DeltaMapSpec,
  repeatX: number,
  repeatY: number,
  size: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, repeatX, repeatY);

  const rng = createSeededRng(hashString(`ground_${mapSpec.id}`));
  ctx.fillStyle = mapSpec.groundPrimaryHex;
  ctx.fillRect(0, 0, size, size);

  if (mapSpec.id === 'zero_dam' || mapSpec.id === 'space_city') {
    const isSpace = mapSpec.id === 'space_city';
    const tiles = isSpace ? 4 : 4;
    const step = size / tiles;

    // Subtle per-slab tonal shift
    for (let gy = 0; gy < tiles; gy++) {
      for (let gx = 0; gx < tiles; gx++) {
        const shift = (rng() - 0.5) * 16;
        ctx.fillStyle = shiftHex(mapSpec.groundPrimaryHex, shift);
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);

        // Subtle corner rivet / expansion anchor marks
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        const pad = Math.max(4, size * 0.02);
        ctx.fillRect(gx * step + pad, gy * step + pad, 3, 3);
        ctx.fillRect((gx + 1) * step - pad - 3, (gy + 1) * step - pad - 3, 3, 3);
      }
    }

    // Recessed expansion joints with subtle highlight bevel
    ctx.lineWidth = Math.max(2, size / 140);
    for (let i = 0; i <= tiles; i++) {
      const pos = i * step;
      ctx.strokeStyle = 'rgba(10, 15, 24, 0.55)';
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pos + 2, 0);
      ctx.lineTo(pos + 2, size);
      ctx.moveTo(0, pos + 2);
      ctx.lineTo(size, pos + 2);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, size / 140);
    }

    if (isSpace) {
      // Crisp aerospace micro-alignment ticks & service hatch accent
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = Math.max(1.5, size / 220);
      ctx.strokeRect(step * 1.15, step * 1.15, step * 0.7, step * 0.7);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fillRect(step * 0.45, step * 2 - 2, step * 0.14, 4);
      ctx.fillRect(step * 2.45, step * 3 - 2, step * 0.14, 4);
    } else {
      // Zero Dam faint yellow tactical apron stripe & drain grate
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.fillRect(0, step * 2 - 3, size, 6);
      // Drain grate detail
      ctx.fillStyle = '#1e293b';
      const gx = step * 0.62;
      const gy = step * 0.62;
      const gw = step * 0.24;
      ctx.fillRect(gx, gy, gw, gw * 0.55);
      ctx.fillStyle = '#475569';
      for (let s = 0; s < 5; s++) {
        ctx.fillRect(gx + 3 + s * (gw / 5.5), gy + 3, 2, gw * 0.55 - 6);
      }
    }
  } else if (mapSpec.id === 'layali_grove') {
    // Mediterranean cobblestone & terraced ashlar masonry
    ctx.fillStyle = shiftHex(mapSpec.groundSecondaryHex, -22);
    ctx.fillRect(0, 0, size, size);

    const rows = 8;
    const rowH = size / rows;
    for (let row = 0; row < rows; row++) {
      const cols = 6;
      const colW = size / cols;
      const offset = (row % 2) * (colW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + offset;
        const y = row * rowH;
        const mixT = rng() * 0.55;
        const tone = blendHex(mapSpec.groundPrimaryHex, mapSpec.structurePrimaryHex, mixT);
        const shade = (rng() - 0.5) * 20;
        const [r, g, b] = tone
          .replace(/rgb\(|\)/g, '')
          .split(',')
          .map((v) => Number(v) + shade);
        ctx.fillStyle = rgbCss(r, g, b);
        const gap = Math.max(2, size / 150);
        ctx.fillRect(x + gap, y + gap, colW - gap * 2, rowH - gap * 2);

        // Top sunlit stone bevel highlight
        ctx.fillStyle = 'rgba(255, 248, 232, 0.16)';
        ctx.fillRect(x + gap, y + gap, colW - gap * 2, Math.max(1.5, size / 180));
        // Subtle moss tint in occasional mortar joints
        if (rng() > 0.72) {
          ctx.fillStyle = 'rgba(74, 112, 68, 0.35)';
          ctx.fillRect(x, y, colW, gap + 1);
        }
      }
    }
  } else if (mapSpec.id === 'brakkesh') {
    // Desert sandstone courtyard tiles with windblown sand drifts in seams
    ctx.fillStyle = shiftHex(mapSpec.groundSecondaryHex, -12);
    ctx.fillRect(0, 0, size, size);

    const rows = 6;
    const cols = 6;
    const cellW = size / cols;
    const cellH = size / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + offset;
        const y = r * cellH;
        const delta = (rng() - 0.45) * 26;
        ctx.fillStyle = shiftHex(mapSpec.groundPrimaryHex, delta);
        const gap = Math.max(2, size / 160);
        ctx.fillRect(x + gap, y + gap, cellW - gap * 2, cellH - gap * 2);

        // Warm sun-baked top-left chamfer
        ctx.fillStyle = 'rgba(254, 240, 199, 0.18)';
        ctx.fillRect(x + gap, y + gap, cellW - gap * 2, 2);
        // Dark chiseled bottom shadow
        ctx.fillStyle = 'rgba(69, 39, 18, 0.22)';
        ctx.fillRect(x + gap, y + cellH - gap - 2, cellW - gap * 2, 2);
      }
    }
    // Windblown diagonal sand ripples across tiles
    ctx.strokeStyle = 'rgba(231, 194, 136, 0.22)';
    ctx.lineWidth = Math.max(2, size / 110);
    for (let s = 0; s < 10; s++) {
      const sy = rng() * size;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.quadraticCurveTo(size * 0.5, sy + (rng() - 0.5) * 24, size, sy + (rng() - 0.5) * 14);
      ctx.stroke();
    }
  } else {
    // arctic_outpost: crisp packed snow + brushed metallic steel runway plating strip
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#c8d8e8');
    grad.addColorStop(0.5, '#b6cadf');
    grad.addColorStop(1, '#cad9ea');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Wind-carved snow sastrugi ripples
    for (let i = 0; i < 18; i++) {
      const y = rng() * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(248, 252, 255, 0.35)' : 'rgba(100, 132, 168, 0.2)';
      ctx.fillRect(0, y, size, Math.max(3, size * 0.025));
    }

    // Metallic steel grated runway plating band across middle third
    const plateY = size * 0.28;
    const plateH = size * 0.44;
    ctx.fillStyle = 'rgba(58, 76, 98, 0.72)';
    ctx.fillRect(0, plateY, size, plateH);
    ctx.strokeStyle = 'rgba(226, 240, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, plateY, size, plateH);

    // Perforated Marston-mat slots & panel seams
    const slotCols = 8;
    const slotW = size / slotCols;
    ctx.fillStyle = 'rgba(24, 36, 52, 0.55)';
    for (let c = 0; c < slotCols; c++) {
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(
          c * slotW + slotW * 0.22,
          plateY + 10 + r * (plateH / 3.2),
          slotW * 0.56,
          Math.max(4, size * 0.024)
        );
      }
      ctx.strokeStyle = 'rgba(148, 178, 210, 0.3)';
      ctx.beginPath();
      ctx.moveTo(c * slotW, plateY);
      ctx.lineTo(c * slotW, plateY + plateH);
      ctx.stroke();
    }
  }

  // Universal crisp micro-grit aggregate speckle for photoreal tactile detail
  const gritCount = Math.floor((size * size) / 220);
  for (let i = 0; i < gritCount; i++) {
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

// ---------- 2. PROCEDURAL CORRUGATED SHIPPING CONTAINER TEXTURE ----------

type ContainerPaletteId = 'olive' | 'navy' | 'rust' | 'slate' | 'sand' | 'arctic';

const CONTAINER_PALETTES: Record<ContainerPaletteId, { base: string; trim: string; text: string }> = {
  olive: { base: '#3d5642', trim: '#f59e0b', text: '#e5e7eb' },
  navy: { base: '#27496d', trim: '#38bdf8', text: '#f1f5f9' },
  rust: { base: '#964b2a', trim: '#fbbf24', text: '#fef3c7' },
  slate: { base: '#435163', trim: '#22d3ee', text: '#e2e8f0' },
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
        // Recessed concrete ops windows & industrial louver vents
        const isVent = (f + c) % 3 === 0;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        if (isVent) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = '#0f172a';
          for (let l = 0; l < 5; l++) {
            ctx.fillRect(wx + 2, wy + 3 + l * (wh / 5.2), ww - 4, 2);
          }
        } else {
          const lit = rng() > 0.42;
          ctx.fillStyle = lit ? '#38bdf8' : '#1e293b';
          ctx.fillRect(wx, wy, ww, wh);
          if (lit) {
            ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
            ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.35);
          }
        }
      } else if (mapSpec.id === 'layali_grove') {
        // Warm Mediterranean arched villa windows with terracotta shutters
        ctx.fillStyle = '#7c3a26';
        ctx.fillRect(wx - ww * 0.16, wy, ww * 0.15, wh);
        ctx.fillRect(wx + ww + 1, wy, ww * 0.15, wh);
        ctx.fillStyle = '#291d18';
        ctx.fillRect(wx, wy + wh * 0.22, ww, wh * 0.78);
        ctx.beginPath();
        ctx.arc(wx + ww * 0.5, wy + wh * 0.26, ww * 0.5, Math.PI, 0);
        ctx.fill();
        if (rng() > 0.35) {
          ctx.fillStyle = 'rgba(253, 211, 118, 0.78)';
          ctx.fillRect(wx + 3, wy + wh * 0.28, ww - 6, wh * 0.66);
        }
      } else if (mapSpec.id === 'space_city') {
        // Sleek composite panels + cyan-glowing ribbon windows
        ctx.fillStyle = '#0b1829';
        ctx.fillRect(x + 4, wy + wh * 0.1, colW - 8, wh * 0.76);
        const lit = rng() > 0.25;
        ctx.fillStyle = lit ? 'rgba(56, 189, 248, 0.72)' : '#1e3a5f';
        ctx.fillRect(x + 6, wy + wh * 0.16, colW - 12, wh * 0.55);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.fillRect(x + 6, wy + wh * 0.16, colW - 12, 3);
      } else if (mapSpec.id === 'brakkesh') {
        // Sandstone desert kasbah masonry + recessed narrow arched slit windows
        ctx.fillStyle = '#3b2614';
        const sw = ww * 0.48;
        const sx = x + (colW - sw) * 0.5;
        ctx.fillRect(sx, wy + wh * 0.2, sw, wh * 0.8);
        ctx.beginPath();
        ctx.arc(sx + sw * 0.5, wy + wh * 0.24, sw * 0.5, Math.PI, 0);
        ctx.fill();
        if (rng() > 0.45) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
          ctx.fillRect(sx + 2, wy + wh * 0.32, sw - 4, wh * 0.58);
        }
        // Timber beam peg holes typical of kasbahs
        ctx.fillStyle = '#4a2e19';
        ctx.fillRect(x + 6, y + floorH * 0.12, 5, 5);
        ctx.fillRect(x + colW - 11, y + floorH * 0.12, 5, 5);
      } else {
        // arctic_outpost: insulated armored steel cladding + glowing warm amber thermal windows
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh * 0.72 + 4);
        const warmLit = rng() > 0.28;
        ctx.fillStyle = warmLit ? '#fb923c' : '#1e3a5f';
        ctx.fillRect(wx, wy, ww, wh * 0.72);
        if (warmLit) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
          ctx.fillRect(wx + 3, wy + 3, ww - 6, wh * 0.4);
        }
        // Frost trim along window sill
        ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.fillRect(wx - 2, wy + wh * 0.72, ww + 4, 3);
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

// ---------- 6. SANDBAG BURLAP TEXTURE ----------

function generateSandbagTexture(size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, 1, 1);

  const rng = createSeededRng(9123);
  ctx.fillStyle = '#9a8662';
  ctx.fillRect(0, 0, size, size);

  // Crosshatch burlap weave
  ctx.strokeStyle = 'rgba(65, 52, 34, 0.22)';
  ctx.lineWidth = 1;
  const step = Math.max(4, Math.floor(size / 32));
  for (let i = 0; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Stitched seam across center
  ctx.strokeStyle = 'rgba(42, 33, 20, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  for (let i = 0; i < Math.floor(size * 1.4); i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,244,214,0.1)' : 'rgba(40,30,18,0.12)';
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
  } else {
    // blizzard_night: crisp arctic starfield + pale ice-blue moon + ethereal aurora borealis curtains!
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

    // Subtle undulating Arctic Aurora Borealis ribbons (emerald-cyan to violet-teal!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let ribbon = 0; ribbon < 3; ribbon++) {
      const baseY = height * (0.17 + ribbon * 0.065);
      const ribbonGrad = ctx.createLinearGradient(0, baseY - height * 0.09, 0, baseY + height * 0.08);
      if (ribbon === 0) {
        ribbonGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
        ribbonGrad.addColorStop(0.45, 'rgba(52, 211, 153, 0.34)');
        ribbonGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
        ribbonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (ribbon === 1) {
        ribbonGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
        ribbonGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.28)');
        ribbonGrad.addColorStop(0.85, 'rgba(16, 185, 129, 0.16)');
        ribbonGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      } else {
        ribbonGrad.addColorStop(0, 'rgba(167, 139, 250, 0)');
        ribbonGrad.addColorStop(0.5, 'rgba(129, 140, 248, 0.22)');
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

// ---------- 10. WET RAIN PUDDLE ROUGHNESS MAP (STORM_RAIN SPECULAR SHEEN) ----------

function generateWetPuddleRoughnessMap(
  repeatX: number,
  repeatY: number,
  size: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (!ctx) return finalizeTexture(canvas, repeatX, repeatY, true);

  const rng = createSeededRng(7741);
  // Base damp concrete roughness (~0.68 multiplier)
  ctx.fillStyle = 'rgb(174, 174, 174)';
  ctx.fillRect(0, 0, size, size);

  // Glossy standing rain puddles (dark = ultra-low roughness mirror sheen)
  for (let i = 0; i < 11; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = size * (0.1 + rng() * 0.16);
    const g = ctx.createRadialGradient(px, py, pr * 0.15, px, py, pr);
    g.addColorStop(0, 'rgba(26, 26, 26, 0.92)');
    g.addColorStop(0.65, 'rgba(48, 48, 48, 0.65)');
    g.addColorStop(1, 'rgba(174, 174, 174, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, repeatX, repeatY, true);
}

// ==================== ANIMATION REGISTRATION TYPES ====================

interface EnvAnimHooks {
  rotators: Array<{ obj: THREE.Object3D; speedY: number }>;
  blinkers: Array<{ mat: THREE.MeshBasicMaterial; phase: number; speed: number; minOp: number; maxOp: number }>;
  pulses: Array<{ obj: THREE.Object3D; baseScale: number; amp: number; speed: number; phase: number }>;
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

// ==================== 5 BESPOKE MAP LANDMARK BUILDERS ====================

interface LandmarkBuildContext {
  root: THREE.Group;
  mapSpec: DeltaMapSpec;
  weather: DeltaWeatherSpec;
  arenaMode: 'range' | 'roam';
  isMobile: boolean;
  textures: EnvTextureRegistry;
  anims: EnvAnimHooks;
}

function buildZeroDamLandmarks(ctx: LandmarkBuildContext): void {
  const { root, mapSpec, arenaMode, isMobile, textures, anims } = ctx;
  const texSize = isMobile ? 256 : 512;
  const damGroup = new THREE.Group();
  damGroup.name = 'landmark_zero_dam';

  const buildingTex = textures.acquire(`building:zero_dam:${texSize}`, () =>
    generateBuildingTexture(mapSpec, 3, 2, texSize)
  );
  const hazardTex = textures.acquire(`hazard:4:${texSize}`, () => generateHazardTexture(4, texSize));
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    map: buildingTex,
    roughness: 0.82,
    metalness: 0.14,
  });
  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.78,
    metalness: 0.18,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.55,
    metalness: 0.25,
  });
  const craneYellowMat = new THREE.MeshStandardMaterial({
    color: 0xd99b18,
    roughness: 0.44,
    metalness: 0.52,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.42,
    metalness: 0.68,
  });
  const gateDarkMat = new THREE.MeshStandardMaterial({
    color: 0x111a24,
    roughness: 0.65,
    metalness: 0.5,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x094945,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.36,
  });
  anims.waterMat = waterMat;

  const damZ = arenaMode === 'roam' ? -43 : -44;

  // Massive sloped concrete hydroelectric dam wall
  const mainDam = new THREE.Mesh(new THREE.BoxGeometry(74, 24, 9), darkConcreteMat);
  mainDam.position.set(0, 11.5, damZ - 3.5);
  mainDam.rotation.x = 0.16;
  damGroup.add(mainDam);

  // Crest roadway & hazard lip atop dam wall
  const damCrest = new THREE.Mesh(new THREE.BoxGeometry(76, 1.8, 7.5), concreteTrimMat);
  damCrest.position.set(0, 23.2, damZ - 5.2);
  damGroup.add(damCrest);

  const crestHazard = new THREE.Mesh(new THREE.BoxGeometry(74, 0.75, 0.5), hazardMat);
  crestHazard.position.set(0, 22.8, damZ - 1.3);
  damGroup.add(crestHazard);

  // 4 heavy angled buttress piers + 3 recessed floodgate spillway bays
  const pierGeo = new THREE.BoxGeometry(4.2, 23.5, 9.6);
  const pierXs = [-21, -7, 7, 21];
  for (let i = 0; i < pierXs.length; i++) {
    const pier = new THREE.Mesh(pierGeo, concreteTrimMat);
    pier.position.set(pierXs[i], 11.2, damZ + 0.6);
    pier.rotation.x = 0.2;
    damGroup.add(pier);
  }

  const bayXs = [-14, 0, 14];
  const gateGeo = new THREE.BoxGeometry(8.8, 12.2, 1.4);
  const bayHazardGeo = new THREE.BoxGeometry(9.6, 0.85, 0.8);
  const spillwayFlowGeo = new THREE.BoxGeometry(7.6, 9.5, 0.6);
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    transparent: true,
    opacity: 0.52,
  });

  for (let i = 0; i < bayXs.length; i++) {
    const bx = bayXs[i];
    const gate = new THREE.Mesh(gateGeo, gateDarkMat);
    gate.position.set(bx, 6.2, damZ + 0.7);
    damGroup.add(gate);

    const bayHazard = new THREE.Mesh(bayHazardGeo, hazardMat);
    bayHazard.position.set(bx, 13.0, damZ + 1.5);
    damGroup.add(bayHazard);

    // Cascading turquoise spillway chute water
    const cascade = new THREE.Mesh(spillwayFlowGeo, waterMat);
    cascade.position.set(bx, 4.4, damZ + 2.4);
    cascade.rotation.x = 0.34;
    damGroup.add(cascade);

    const foam = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.4), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(bx, 0.16, damZ + 4.4);
    damGroup.add(foam);
  }

  // Turquoise reservoir / tailrace spillway water strip at dam base
  const spillwayBasin = new THREE.Mesh(new THREE.PlaneGeometry(76, 11.5), waterMat);
  spillwayBasin.rotation.x = -Math.PI / 2;
  spillwayBasin.position.set(0, 0.1, damZ + 8.6);
  damGroup.add(spillwayBasin);

  // Overhead yellow industrial gantry crane atop dam crest (instanced legs!)
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-6, 24.0, damZ - 4.8);
  const legGeo = new THREE.BoxGeometry(1.1, 8.8, 1.1);
  craneGroup.add(
    createInstancedBoxes(legGeo, craneYellowMat, [
      { x: -8.5, y: 4.4, z: -2.2 },
      { x: -8.5, y: 4.4, z: 2.2 },
      { x: 8.5, y: 4.4, z: -2.2 },
      { x: 8.5, y: 4.4, z: 2.2 },
    ])
  );
  const girder = new THREE.Mesh(new THREE.BoxGeometry(24, 1.8, 5.2), craneYellowMat);
  girder.position.set(0, 9.2, 0);
  craneGroup.add(girder);

  const trolleyCab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 3.6), steelMat);
  trolleyCab.position.set(2.8, 7.6, 0.8);
  craneGroup.add(trolleyCab);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95 });
  const craneBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), beaconMat);
  craneBeacon.position.set(-10.5, 10.6, 0);
  craneGroup.add(craneBeacon);
  anims.blinkers.push({ mat: beaconMat, phase: 0.3, speed: 3.1, minOp: 0.25, maxOp: 1.0 });
  damGroup.add(craneGroup);

  // Perimeter Concrete Watchtowers (InstancedMesh batched across all towers!)
  const watchtowerCoords: Array<[number, number]> =
    arenaMode === 'roam'
      ? [
          [-32, -31],
          [32, -31],
          [-33, 29],
          [33, 29],
        ]
      : [
          [-23, -30],
          [23, -30],
        ];
  const glassGlowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  damGroup.add(
    createInstancedBoxes(
      new THREE.BoxGeometry(4.2, 13.5, 4.2),
      darkConcreteMat,
      watchtowerCoords.map(([x, z]) => ({ x, y: 6.75, z }))
    )
  );
  damGroup.add(
    createInstancedBoxes(
      new THREE.BoxGeometry(6.0, 3.4, 6.0),
      concreteTrimMat,
      watchtowerCoords.map(([x, z]) => ({ x, y: 14.8, z }))
    )
  );
  damGroup.add(
    createInstancedBoxes(
      new THREE.BoxGeometry(6.16, 1.05, 6.16),
      glassGlowMat,
      watchtowerCoords.map(([x, z]) => ({ x, y: 15.1, z }))
    )
  );
  damGroup.add(
    createInstancedBoxes(
      new THREE.BoxGeometry(6.5, 0.6, 6.5),
      steelMat,
      watchtowerCoords.map(([x, z]) => ({ x, y: 16.7, z }))
    )
  );

  // Roam side powerhouse turbine blocks & intake pipes outside East/West walls
  if (arenaMode === 'roam') {
    const sideBuildingGeo = new THREE.BoxGeometry(10, 14, 24);
    for (const sx of [-37, 37]) {
      const powerhouse = new THREE.Mesh(sideBuildingGeo, darkConcreteMat);
      powerhouse.position.set(sx, 7, -4);
      damGroup.add(powerhouse);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.9, 24.2), hazardMat);
      stripe.position.set(sx, 12.2, -4);
      damGroup.add(stripe);
    }
    const southDamBlock = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 9), darkConcreteMat);
    southDamBlock.position.set(0, 6, 38);
    damGroup.add(southDamBlock);
  }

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

  // Hilltop Tactical Radar Relay Station on West Ridge
  const radarHill = new THREE.Mesh(new THREE.ConeGeometry(13, 8.5, 6), cliffMat);
  radarHill.position.set(-28, 4.0, villaZ - 2);
  groveGroup.add(radarHill);

  const radarSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.65,
  });
  const radarPed = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 5.2, 8), radarSteelMat);
  radarPed.position.set(-28, 10.6, villaZ - 2);
  groveGroup.add(radarPed);

  const radarSpinPivot = new THREE.Group();
  radarSpinPivot.position.set(-28, 13.8, villaZ - 2);
  const dishBowl = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.44),
    new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      roughness: 0.36,
      metalness: 0.45,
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

  // Coastal Cliff Horizon Silhouettes
  const cliffCoords: Array<[number, number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-44, -38, 16, 17],
          [-16, -50, 20, 19],
          [18, -50, 21, 18],
          [44, -36, 17, 16],
          [-44, 4, 15, 14],
          [44, 6, 16, 15],
          [-26, 42, 18, 14],
          [26, 42, 18, 15],
        ]
      : [
          [-38, -46, 18, 18],
          [-12, -52, 22, 19],
          [18, -52, 20, 17],
          [40, -45, 18, 16],
        ];
  const cliffGeo = new THREE.ConeGeometry(1, 1, 6);
  const cliffTransforms = cliffCoords.map(([x, z, r, h], idx) => ({
    x,
    y: h * 0.46,
    z,
    ry: idx * 0.72,
    sx: r,
    sy: h,
    sz: r * 0.85,
  }));
  groveGroup.add(createInstancedBoxes(cliffGeo, cliffMat, cliffTransforms));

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
    roughness: 0.46,
    metalness: 0.34,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.25,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.95 });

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

  const glacierMat = new THREE.MeshStandardMaterial({
    color: 0x6ea8d6,
    roughness: 0.42,
    metalness: 0.16,
  });
  const snowPeakMat = new THREE.MeshStandardMaterial({
    color: 0xdbeeff,
    roughness: 0.55,
    metalness: 0.08,
  });
  const domeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    roughness: 0.44,
    metalness: 0.62,
  });
  const fuelOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.36,
    metalness: 0.32,
  });
  const baseBuildingMat = new THREE.MeshStandardMaterial({
    map: baseTex,
    roughness: 0.54,
    metalness: 0.44,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.25,
  });
  const warmAmberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const cyanPylonMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 });
  anims.blinkers.push({ mat: cyanPylonMat, phase: 0.8, speed: 2.2, minOp: 0.45, maxOp: 1.0 });

  const baseZ = arenaMode === 'roam' ? -38 : -36;

  // Glacial Ice-Blue Mountain Peaks Horizon Ring
  const peakGeo = new THREE.ConeGeometry(1, 1, 5);
  const peakCapGeo = new THREE.ConeGeometry(0.48, 0.44, 5);
  const peakList: Array<[number, number, number, number]> =
    arenaMode === 'roam'
      ? [
          [-44, -46, 17, 26],
          [-20, -52, 20, 31],
          [8, -54, 22, 34],
          [34, -48, 19, 28],
          [48, -22, 16, 22],
          [48, 18, 17, 23],
          [-48, -16, 17, 24],
          [-48, 22, 16, 21],
          [-22, 48, 20, 22],
          [22, 48, 20, 24],
        ]
      : [
          [-38, -48, 17, 26],
          [-16, -54, 21, 32],
          [10, -55, 22, 34],
          [36, -48, 18, 27],
        ];
  arcticGroup.add(
    createInstancedBoxes(
      peakGeo,
      glacierMat,
      peakList.map(([x, z, r, h], i) => ({ x, y: h * 0.48, z, ry: i * 0.65, sx: r, sy: h, sz: r }))
    )
  );
  arcticGroup.add(
    createInstancedBoxes(
      peakCapGeo,
      snowPeakMat,
      peakList.map(([x, z, r, h], i) => ({
        x,
        y: h * 0.78,
        z,
        ry: i * 0.65,
        sx: r,
        sy: h,
        sz: r,
      }))
    )
  );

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
  steelBoxBatches: CoverInstanceTransform[];
  hazardBoxBatches: CoverInstanceTransform[];
  sandbagBatches: CoverInstanceTransform[];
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
    kit.root.add(
      createInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), kit.steelDarkMat, kit.steelBoxBatches)
    );
  }
  if (kit.hazardBoxBatches.length > 0) {
    kit.root.add(
      createInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), kit.hazardMat, kit.hazardBoxBatches)
    );
  }
  if (kit.sandbagBatches.length > 0) {
    kit.root.add(
      createInstancedBoxes(
        new RoundedBoxGeometry(1, 1, 1, 2, 0.22),
        kit.sandbagMat,
        kit.sandbagBatches
      )
    );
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
  const mat = kit.containerMats[paletteIdx % kit.containerMats.length];

  // Corrugated main cargo body
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.05), mat);
  body.position.set(cx, h * 0.5, cz);
  body.rotation.y = yawRad;
  kit.root.add(body);

  // Batched structural steel frame beams top & bottom
  pushLocalBoxInstance(kit.steelBoxBatches, cx, cz, yawRad, 0, h - 0.08, 0, w + 0.08, 0.16, d + 0.08);
  pushLocalBoxInstance(kit.steelBoxBatches, cx, cz, yawRad, 0, 0.07, 0, w + 0.08, 0.14, d + 0.08);

  // Batched industrial hazard trim bar along top side edge
  pushLocalBoxInstance(kit.hazardBoxBatches, cx, cz, yawRad, 0, h - 0.28, 0, w + 0.1, 0.18, d + 0.1);

  // Batched vertical end locking bars for authentic cargo-door silhouette
  const endIsX = w >= d;
  const barH = h - 0.34;
  if (endIsX) {
    for (const sx of [-w * 0.5 - 0.02, w * 0.5 + 0.02]) {
      for (const sz of [-d * 0.24, d * 0.24]) {
        pushLocalBoxInstance(kit.steelBoxBatches, cx, cz, yawRad, sx, h * 0.5, sz, 0.08, barH, 0.08);
      }
    }
  } else {
    for (const sz of [-d * 0.5 - 0.02, d * 0.5 + 0.02]) {
      for (const sx of [-w * 0.24, w * 0.24]) {
        pushLocalBoxInstance(kit.steelBoxBatches, cx, cz, yawRad, sx, h * 0.5, sz, 0.08, barH, 0.08);
      }
    }
  }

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

  // Wider sloped concrete base plinth
  const baseH = h * 0.32;
  const base = new THREE.Mesh(new RoundedBoxGeometry(w, baseH, d, 2, 0.06), kit.barrierMat);
  base.position.y = baseH * 0.5;
  group.add(base);

  // Narrower upper beveled concrete wall with hazard chevrons
  const wallH = h - baseH;
  const wall = new THREE.Mesh(
    new RoundedBoxGeometry(w - 0.08, wallH, d * 0.56, 2, 0.06),
    kit.barrierMat
  );
  wall.position.y = baseH + wallH * 0.5;
  group.add(wall);

  kit.root.add(group);

  // Batched crisp top hazard cap strip
  pushLocalBoxInstance(kit.hazardBoxBatches, cx, cz, yawRad, 0, h + 0.02, 0, w - 0.14, 0.09, d * 0.5);

  // Batched tactical sandbag row perched atop barrier
  if (withSandbags) {
    const bagCount = Math.max(2, Math.floor(w / 0.85));
    const bagW = (w - 0.26) / bagCount;
    for (let i = 0; i < bagCount; i++) {
      const bx = -w * 0.5 + 0.13 + (i + 0.5) * bagW;
      pushLocalBoxInstance(
        kit.sandbagBatches,
        cx,
        cz,
        yawRad,
        bx,
        h + 0.16,
        0,
        bagW * 0.94,
        0.26,
        d * 0.48,
        (i % 2 === 0 ? 1 : -1) * 0.05
      );
    }
  }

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

  // Heavy military tactical supply crate pair behind sandbags
  const bigCrate = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.92, 0.9, 2, 0.05), kit.crateMat);
  bigCrate.position.set(-0.55, 0.46, -0.35);
  group.add(bigCrate);
  pushLocalBoxInstance(kit.hazardBoxBatches, cx, cz, 0, -0.55, 0.78, -0.35, 1.42, 0.12, 0.94);

  const smallCrate = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.68, 0.78, 2, 0.04), kit.steelDarkMat);
  smallCrate.position.set(0.72, 0.34, -0.32);
  smallCrate.rotation.y = 0.18;
  group.add(smallCrate);

  const topCrate = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.44, 0.62, 2, 0.04), kit.crateMat);
  topCrate.position.set(-0.52, 1.14, -0.35);
  topCrate.rotation.y = -0.14;
  group.add(topCrate);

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
  rimLight: THREE.DirectionalLight,
  skyMat: THREE.MeshBasicMaterial
): WeatherEngineHandle {
  const rawCount = isMobile ? weather.particleCountMobile : weather.particleCountDesktop;
  const maxCap = isMobile ? 240 : 520;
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
          ? 0.3
          : 0.26
        : weather.particleType === 'sand'
          ? isMobile
            ? 0.42
            : 0.36
          : 0.2;
    const mat = new THREE.PointsMaterial({
      color: weather.particleColorHex,
      map: spriteTex,
      size: pointSize,
      transparent: true,
      opacity: weather.particleType === 'dust' ? 0.5 : 0.78,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.name = `weather_particles_${weather.particleType}`;
    root.add(pts);
  }

  // Subtle distant lightning state (storm_rain only: rare, gentle rim pulse every 7–13s)
  const lightningEnabled = Boolean(weather.lightningEnabled);
  const baseSunIntensity = sunLight.intensity;
  const baseRimIntensity = rimLight.intensity;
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

    // 2. Update snow / sand / dust points in-place (ZERO allocations!)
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
        // Gentle floating atmospheric dust motes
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

    // 3. Subtle distant lightning rim pulse in storm_rain (never harsh blinding white!)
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
        rimLight.intensity = baseRimIntensity + pulse * 0.78;
        const skyBoost = 1 + pulse * 0.18;
        skyMat.color.setRGB(skyBoost, skyBoost * 1.02, skyBoost * 1.06);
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
  const texSize = isMobile ? 256 : 512;

  const textures = new EnvTextureRegistry(isMobile);
  const root = new THREE.Group();
  root.name = `battlefield_env_${mapSpec.id}_${weather.id}_${arenaMode}`;

  const coverBoxes: CoverBox3D[] = [];
  const anims: EnvAnimHooks = {
    rotators: [],
    blinkers: [],
    pulses: [],
  };

  // ---------- 1. EXPONENTIAL FOG & SCENE FALLBACK COLOR ----------
  const prevFog = scene.fog && !ENV_OWNED_FOGS.has(scene.fog) ? scene.fog : null;
  const prevBackground =
    scene.background && !ENV_OWNED_BACKGROUNDS.has(scene.background) ? scene.background : null;
  const appliedFog = new THREE.FogExp2(weather.fogHex, weather.fogDensity);
  const appliedBackground = new THREE.Color(weather.skyHorizonHex);
  ENV_OWNED_FOGS.add(appliedFog);
  ENV_OWNED_BACKGROUNDS.add(appliedBackground);
  scene.fog = appliedFog;
  scene.background = appliedBackground;

  // ---------- 2. SMOOTH VERTICAL GRADIENT SKY DOME ----------
  // Radius fits comfortably inside both Range (far=100) and Roam (far=130) camera frustums!
  const skyRadius = arenaMode === 'roam' ? 88 : 82;
  const skyW = isMobile ? 256 : 512;
  const skyH = isMobile ? 128 : 256;
  const skyTex = textures.acquire(`sky:${weather.id}:${skyW}x${skyH}`, () =>
    generateSkyDomeTexture(weather, skyW, skyH)
  );
  const skyMat = new THREE.MeshBasicMaterial({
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

  // Faint floating northern aurora halo ring in blizzard_night for subtle motion
  if (weather.id === 'blizzard_night') {
    const auroraMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const auroraRing = new THREE.Mesh(
      new THREE.CylinderGeometry(skyRadius * 0.72, skyRadius * 0.76, 11, 28, 1, true),
      auroraMat
    );
    auroraRing.position.set(0, 28, -10);
    auroraRing.renderOrder = -95;
    root.add(auroraRing);
    anims.auroraRing = auroraRing;
  }

  // ---------- 3. CALIBRATED 3-POINT TACTICAL LIGHTING RIG ----------
  const hemiLight = new THREE.HemisphereLight(
    weather.hemiSkyHex,
    weather.hemiGroundHex,
    weather.hemiIntensity * 0.95
  );
  root.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(
    weather.ambientColorHex,
    weather.ambientIntensity * 0.45
  );
  root.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(weather.sunColorHex, weather.sunIntensity * 0.92);
  sunLight.position.set(weather.sunPosition[0], weather.sunPosition[1], weather.sunPosition[2]);
  root.add(sunLight);

  // Subtle counter-angled cool/accent tactical rim light for crisp 3D edge separation
  const rimHex =
    weather.id === 'golden_dusk'
      ? '#60a5fa'
      : weather.id === 'blizzard_night'
        ? '#38bdf8'
        : weather.id === 'sandstorm'
          ? '#fdba74'
          : '#93c5fd';
  const rimLight = new THREE.DirectionalLight(rimHex, weather.id === 'blizzard_night' ? 0.65 : 0.46);
  rimLight.position.set(-weather.sunPosition[0] * 0.7, 16, -weather.sunPosition[2] * 0.85);
  root.add(rimLight);

  // ---------- 4. TEXTURED GROUND PLANE, TACTICAL MARKINGS & EXTRACTION PAD ----------
  const isWet = weather.id === 'storm_rain';
  const groundRepeat = arenaMode === 'roam' ? 16 : 12;
  const groundTex = textures.acquire(
    `ground:${mapSpec.id}:${arenaMode}:${texSize}`,
    () => generateGroundTexture(mapSpec, groundRepeat, groundRepeat, texSize)
  );
  const wetRoughnessMap = isWet
    ? textures.acquire(`wet_puddle:${arenaMode}:128`, () =>
        generateWetPuddleRoughnessMap(
          Math.max(4, Math.round(groundRepeat * 0.5)),
          Math.max(4, Math.round(groundRepeat * 0.5)),
          128
        )
      )
    : undefined;
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: isWet ? Math.max(0.46, weather.groundRoughness * 1.9) : weather.groundRoughness,
    metalness: isWet ? 0.28 : mapSpec.id === 'arctic_outpost' ? 0.16 : 0.08,
  });
  if (wetRoughnessMap) {
    groundMat.roughnessMap = wetRoughnessMap;
  }

  const groundSize = arenaMode === 'roam' ? 132 : 112;
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, 0, arenaMode === 'roam' ? 0 : -24);
  groundMesh.name = 'battlefield_ground';
  root.add(groundMesh);

  // Shared tactical props materials
  const accentGlowMat = new THREE.MeshBasicMaterial({ color: mapSpec.accentHex });
  const laneLineMat = new THREE.MeshBasicMaterial({
    color: mapSpec.accentHex,
    transparent: true,
    opacity: 0.42,
  });
  const hazardTex2 = textures.acquire(`hazard:2:${texSize}`, () => generateHazardTexture(2, texSize));
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex2,
    roughness: 0.52,
    metalness: 0.24,
  });
  const barrierTex = textures.acquire(`barrier:${mapSpec.accentHex}:${texSize}`, () =>
    generateBarrierTexture(mapSpec.accentHex, texSize)
  );
  const barrierMat = new THREE.MeshStandardMaterial({
    map: barrierTex,
    roughness: isWet ? 0.45 : 0.84,
    metalness: 0.08,
  });
  const sandbagTex = textures.acquire(`sandbag:${isMobile ? 128 : 256}`, () =>
    generateSandbagTexture(isMobile ? 128 : 256)
  );
  const sandbagMat = new THREE.MeshStandardMaterial({
    map: sandbagTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.42,
    metalness: 0.65,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    color: mapSpec.id === 'brakkesh' ? 0x6b563a : mapSpec.id === 'arctic_outpost' ? 0x3b4d63 : 0x3f4f3c,
    roughness: 0.62,
    metalness: 0.25,
  });

  // Map-tuned container color palettes with crisp stencil numbering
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
  };

  const containerMats = mapContainerPalettes[mapSpec.id].map(({ pal, code }) => {
    const tex = textures.acquire(`container:${pal}:${code}:${texSize}`, () =>
      generateContainerTexture(pal, code, texSize)
    );
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isWet ? 0.34 : 0.54,
      metalness: 0.38,
    });
  });

  if (arenaMode === 'roam') {
    // Painted tactical lane lines guiding from South spawn toward North Boss courtyard & LZ
    const laneLineGeo = new THREE.PlaneGeometry(0.18, 44);
    for (const lx of [-12.5, 0, 12.5]) {
      const line = new THREE.Mesh(laneLineGeo, laneLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(lx, 0.015, 0);
      root.add(line);
    }

    // Center Courtyard Tactical Compass Ring
    const compassRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.95, 36), laneLineMat);
    compassRing.rotation.x = -Math.PI / 2;
    compassRing.position.set(0, 0.016, 0);
    root.add(compassRing);

    // Helipad / Extraction LZ Painted Pad & Animated Pulse Ring at (0, -22.2)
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
      new THREE.RingGeometry(3.85, 4.18, 32),
      new THREE.MeshBasicMaterial({
        color: 0x2dd48a,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lzPulseRing.rotation.x = -Math.PI / 2;
    lzPulseRing.position.set(0, 0.026, EXTRACT_Z);
    root.add(lzPulseRing);
    anims.pulses.push({ obj: lzPulseRing, baseScale: 1, amp: 0.06, speed: 2.4, phase: 0 });

    // Map-styled Compound Perimeter Boundary Walls (low enough at 3.2m so hero landmarks tower proudly!)
    const perimeterWallTex = textures.acquire(`building:${mapSpec.id}:perim:${texSize}`, () =>
      generateBuildingTexture(mapSpec, 6, 1, texSize)
    );
    const perimeterWallMat = new THREE.MeshStandardMaterial({
      map: perimeterWallTex,
      roughness: 0.78,
      metalness: 0.16,
    });
    const wallH = 3.1;
    const addPerimeterSegment = (x: number, z: number, w: number, d: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), perimeterWallMat);
      wall.position.set(x, wallH * 0.5, z);
      root.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), hazardMat);
      cap.position.set(x, wallH + 0.06, z);
      root.add(cap);
    };
    addPerimeterSegment(0, -ARENA_HALF - 0.6, ARENA_HALF * 2 + 2.2, 1.2);
    addPerimeterSegment(0, ARENA_HALF + 0.6, ARENA_HALF * 2 + 2.2, 1.2);
    addPerimeterSegment(-ARENA_HALF - 0.6, 0, 1.2, ARENA_HALF * 2 + 2.2);
    addPerimeterSegment(ARENA_HALF + 0.6, 0, 1.2, ARENA_HALF * 2 + 2.2);

    // Periodic armored concrete wall pilasters (InstancedMesh!)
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
    // RANGE MODE: Crisp outdoor shooting corridor markings & distance lines (keeps x ∈ [-7,7] unobstructed!)
    const sideStripGeo = new THREE.PlaneGeometry(0.18, 32);
    for (const sx of [-6.8, 6.8]) {
      const strip = new THREE.Mesh(sideStripGeo, laneLineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(sx, 0.016, -15);
      root.add(strip);
    }
    const distLineGeo = new THREE.PlaneGeometry(13.6, 0.14);
    for (const dz of [-6, -10.5, -16, -22]) {
      const line = new THREE.Mesh(distLineGeo, laneLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, 0.015, dz);
      root.add(line);
    }
    // Helipad / extraction sightline marker downrange near sniper bunker
    const helipadTex = textures.acquire(`helipad:${mapSpec.id}:${texSize}`, () =>
      generateHelipadTexture(mapSpec, texSize)
    );
    const rangePad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: helipadTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    rangePad.rotation.x = -Math.PI / 2;
    rangePad.position.set(0, 0.018, -19.2);
    root.add(rangePad);
  }

  // ---------- 5. BESPOKE PERIMETER LANDMARKS FOR ALL 5 APEX LEXICON MAPS ----------
  const landmarkCtx: LandmarkBuildContext = {
    root,
    mapSpec,
    weather,
    arenaMode,
    isMobile,
    textures,
    anims,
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
  }

  // ---------- 6. REFINED TACTICAL COVER OBJECTS & FOREGROUND DRESSING ----------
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
    steelBoxBatches: [],
    hazardBoxBatches: [],
    sandbagBatches: [],
  };

  if (arenaMode === 'roam') {
    // 4 Hero Corrugated Shipping Containers (exact tactical lane positions, clear of all crates & spawns!)
    addShippingContainer(coverKit, -8.0, 5.2, 5.0, 2.6, 2.3, 0, true);
    addShippingContainer(coverKit, 8.0, 5.2, 5.0, 2.6, 2.3, 1, true);
    addShippingContainer(coverKit, -15.5, -7.8, 2.4, 2.6, 5.2, 2, true);
    addShippingContainer(coverKit, 15.5, -7.8, 2.4, 2.6, 5.2, 0, true);

    // 4 Beveled Concrete Jersey Barriers with Hazard Chevrons & Tactical Sandbags
    addJerseyBarrier(coverKit, -6.5, -4.5, 2.9, 1.32, 1.08, true, true);
    addJerseyBarrier(coverKit, 6.5, -4.5, 2.9, 1.32, 1.08, true, true);
    addJerseyBarrier(coverKit, 3.4, 13.0, 3.0, 1.24, 1.0, false, true);
    addJerseyBarrier(coverKit, 0.0, -8.5, 3.8, 1.4, 1.15, true, true);

    // 2 South Flank Sandbag & Supply Crate Clusters (clear of crates & reinforcement drops!)
    addSandbagCrateCluster(coverKit, -15.8, 14.8, false, true);
    addSandbagCrateCluster(coverKit, 15.8, 14.8, true, true);

    // 2 North Courtyard Flanking Tactical Radar Pylon Bunkers
    addRadarPylonCover(coverKit, -11.8, -18.2, true);
    addRadarPylonCover(coverKit, 11.8, -18.2, true);
  } else {
    // RANGE MODE: Crisp flanking tactical cover dressing outside shooting corridor (x = ±9..±15)
    addShippingContainer(coverKit, -11.4, -13.5, 2.5, 2.6, 5.4, 0, false, 0.14);
    addShippingContainer(coverKit, 11.4, -13.5, 2.5, 2.6, 5.4, 1, false, -0.14);
    addShippingContainer(coverKit, -13.2, -23.5, 5.2, 2.6, 2.4, 2, false, 0.35);
    addShippingContainer(coverKit, 13.2, -23.5, 5.2, 2.6, 2.4, 0, false, -0.35);

    addJerseyBarrier(coverKit, -8.8, -6.4, 3.2, 1.25, 1.02, true, false, 0.28);
    addJerseyBarrier(coverKit, 8.8, -6.4, 3.2, 1.25, 1.02, true, false, -0.28);
    addJerseyBarrier(coverKit, 0, -28.0, 11.2, 1.35, 1.08, true, false, 0);

    addSandbagCrateCluster(coverKit, -9.8, -19.2, true, false);
    addSandbagCrateCluster(coverKit, 9.8, -19.2, false, false);
    addRadarPylonCover(coverKit, -14.8, -8.5, false);
    addRadarPylonCover(coverKit, 14.8, -8.5, false);
  }

  flushCoverInstancedBatches(coverKit);

  // ---------- 7. ZERO-GC DYNAMIC WEATHER PARTICLES & LIGHTNING ----------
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

  // ---------- 8. ZERO-GC FRAME UPDATE LOOP ----------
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

    if (anims.waterMat) {
      anims.waterMat.emissiveIntensity = 0.36 + 0.12 * Math.sin(timeSec * 1.8);
    }

    if (anims.auroraRing) {
      anims.auroraRing.rotation.y = timeSec * 0.028;
    }
  };

  // ---------- 9. FULL WEBGL MEMORY DISPOSAL ----------
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;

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
      ];
      for (let i = 0; i < candidates.length; i++) {
        const tex = candidates[i];
        if (tex && !textures.isManaged(tex)) {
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
        if (obj.geometry) {
          geometries.add(obj.geometry);
        }
        const matOrArr = obj.material;
        if (Array.isArray(matOrArr)) {
          for (let i = 0; i < matOrArr.length; i++) {
            materials.add(matOrArr[i]);
          }
        } else if (matOrArr) {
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

    if (scene.fog === appliedFog) {
      scene.fog = prevFog;
    }
    if (scene.background === appliedBackground) {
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
