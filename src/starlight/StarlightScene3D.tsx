import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  applyPBRTextureSetToMaterial,
  buildPhotorealSkyAndIBL,
  configureDirectionalShadow,
  configurePhotorealRenderer,
  createContactShadowDisc,
  createPhotorealComposer,
  type PhotorealComposerHandle,
  type PhotorealLightingPresetId,
  type PhotorealSkyHandle,
} from '../game3d/PhotorealPBR';
import {
  GLB_MATERIAL_SLOTS,
  applyStarlightDressToGlb,
  mountGlbSwap,
  preloadGlbTemplates,
  type GlbSwapHandle,
} from '../game3d/glbLoader';
import type { StarlightCityId, StarlightWeatherId } from './starlightCatalog';
import { STARLIGHT_SFX } from './starlightSound';

// ============================================================================
// 《星穹手账 · STARLIGHT ATELIER》 UNREAL ARCHVIZ PBR 3D DREAM CAFÉ & COUTURE STAGE
// - ACES Filmic PBR + Preetham Sky PMREM IBL + Restrained Desktop Warm Bloom
// - Seamless 512px parquet_oak_marble PBR + 3 Blender ArchViz .glb Hero Models
// - 100% Original IP · Zero-White-Screen Swap · Zero-GC Loop · Full WebGL Dispose
// ============================================================================

const STARLIGHT_GLB_PATHS = {
  counter: 'models/starlight/starlight_cafe_counter.glb',
  mannequin: 'models/starlight/starlight_couture_mannequin.glb',
  pet: 'models/starlight/starlight_pet_companion.glb',
} as const;

function resolveStarlightSkyPreset(weatherId: StarlightWeatherId): PhotorealLightingPresetId {
  if (weatherId === 'golden_sunset') return 'starlight_sunset';
  if (weatherId === 'aurora_night') return 'starlight_night';
  return 'starlight_cafe';
}

function capturePivotRest(obj: THREE.Object3D | undefined | null): {
  node: THREE.Object3D;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
} | null {
  if (!obj) return null;
  return {
    node: obj,
    restPos: obj.position.clone(),
    restRot: obj.rotation.clone(),
  };
}

export interface StarlightScene3DProps {
  cityId: StarlightCityId;
  weatherId: StarlightWeatherId;
  outfitAccentHex?: string;
  outfitTier?: number;
  petId?: string;
  activeTeaHex?: string;
  celebrateTick?: number;
  className?: string;
}

type PetSpecies =
  | 'ragdoll'
  | 'bunny'
  | 'corgi'
  | 'shiba'
  | 'calico'
  | 'owl'
  | 'fox'
  | 'pony';

// ==================== DETERMINISTIC PRNG & COLOR HELPERS ====================

function createRng(seedInit: number): () => number {
  let s = (seedInit >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function resolvePetSpecies(petId?: string): PetSpecies {
  const raw = (petId || '').toLowerCase();
  if (raw.includes('bunny') || raw.includes('rabbit') || raw.includes('lop') || raw.includes('糯米')) {
    return 'bunny';
  }
  if (raw.includes('corgi') || raw.includes('布丁')) return 'corgi';
  if (raw.includes('shiba') || raw.includes('inu') || raw.includes('柚子')) return 'shiba';
  if (raw.includes('calico') || raw.includes('团子')) return 'calico';
  if (raw.includes('owl') || raw.includes('snowy') || raw.includes('星羽')) return 'owl';
  if (raw.includes('fox') || raw.includes('amber') || raw.includes('琥珀')) return 'fox';
  if (raw.includes('pony') || raw.includes('unicorn') || raw.includes('stardust') || raw.includes('星尘')) {
    return 'pony';
  }
  return 'ragdoll';
}

function makeCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function createInstancedBatch(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: Array<{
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
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
    dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** Recursively dispose non-shared geometries, materials, InstancedMesh, and textures inside a group */
function disposeObjectTree(root: THREE.Object3D, protectedTextures?: Set<THREE.Texture>): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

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
        geos.add(obj.geometry);
      }
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < matList.length; i++) {
        const m = matList[i];
        if (!m || m.userData?.__sharedResource) continue;
        mats.add(m);
        const std = m as Partial<THREE.MeshStandardMaterial>;
        const slots: Array<THREE.Texture | null | undefined> = [
          std.map,
          std.normalMap,
          std.bumpMap,
          std.roughnessMap,
          std.metalnessMap,
          std.emissiveMap,
          std.alphaMap,
        ];
        for (let s = 0; s < slots.length; s++) {
          const t = slots[s];
          if (t && !t.userData?.__sharedResource && (!protectedTextures || !protectedTextures.has(t))) {
            texs.add(t);
          }
        }
      }
    }
  });

  for (const m of mats) m.dispose();
  for (const t of texs) t.dispose();
  for (const g of geos) g.dispose();
  root.clear();
}

// ==================== PROCEDURAL PASTEL CANVAS TEXTURES ====================

function createPastelSkyTexture(
  weatherId: StarlightWeatherId,
  width: number,
  height: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(width, height);
  if (ctx) {
    const rng = createRng(weatherId.length * 919 + 41);
    const grad = ctx.createLinearGradient(0, 0, 0, height);

    if (weatherId === 'warm_sun') {
      // Golden-hour Parisian / London twilight-peach gradient (clamped <= 0.94 luminance, zero white blowout!)
      grad.addColorStop(0.0, '#44416d');
      grad.addColorStop(0.24, '#6d5e89');
      grad.addColorStop(0.38, '#ab7c91');
      grad.addColorStop(0.47, '#d99a7e');
      grad.addColorStop(0.55, '#e8ba89');
      grad.addColorStop(0.68, '#c68c7c');
      grad.addColorStop(1.0, '#5a3f50');
    } else if (weatherId === 'sakura_rain') {
      grad.addColorStop(0.0, '#4f4a7c');
      grad.addColorStop(0.32, '#8b77a6');
      grad.addColorStop(0.5, '#d8a6be');
      grad.addColorStop(0.68, '#b88ca5');
      grad.addColorStop(1.0, '#6a5574');
    } else if (weatherId === 'golden_sunset') {
      grad.addColorStop(0.0, '#241d42');
      grad.addColorStop(0.28, '#5f3b68');
      grad.addColorStop(0.45, '#be667c');
      grad.addColorStop(0.55, '#e49f68');
      grad.addColorStop(0.74, '#b8725b');
      grad.addColorStop(1.0, '#3e2740');
    } else if (weatherId === 'aurora_night') {
      grad.addColorStop(0.0, '#0f1029');
      grad.addColorStop(0.32, '#1d1c45');
      grad.addColorStop(0.55, '#342c61');
      grad.addColorStop(0.75, '#241e45');
      grad.addColorStop(1.0, '#121026');
    } else {
      // gentle_snow
      grad.addColorStop(0.0, '#3b5278');
      grad.addColorStop(0.34, '#6a87b0');
      grad.addColorStop(0.54, '#b5c8e0');
      grad.addColorStop(0.74, '#92acc9');
      grad.addColorStop(1.0, '#546b8a');
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle off-center golden-hour sun halo framed neatly through the bay window
    const cx = width * 0.5;
    if (weatherId === 'warm_sun' || weatherId === 'golden_sunset') {
      const sy = weatherId === 'warm_sun' ? height * 0.44 : height * 0.47;
      const sx = cx - width * 0.05;
      const halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, width * 0.16);
      halo.addColorStop(0, 'rgba(246, 224, 186, 0.72)');
      halo.addColorStop(0.32, 'rgba(236, 178, 128, 0.42)');
      halo.addColorStop(1, 'rgba(220, 152, 118, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height * 0.68);
    }

    if (weatherId === 'aurora_night') {
      const stars = width >= 512 ? 120 : 65;
      for (let i = 0; i < stars; i++) {
        const sx = rng() * width;
        const sy = rng() * height * 0.52;
        const sr = 0.6 + rng() * 1.3;
        ctx.fillStyle =
          i % 4 === 0
            ? 'rgba(253, 224, 247, 0.85)'
            : i % 3 === 0
              ? 'rgba(186, 230, 253, 0.85)'
              : 'rgba(255, 250, 235, 0.9)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let r = 0; r < 2; r++) {
        const by = height * (0.24 + r * 0.08);
        const ag = ctx.createLinearGradient(0, by - height * 0.1, 0, by + height * 0.08);
        ag.addColorStop(0, 'rgba(110, 231, 183, 0)');
        ag.addColorStop(0.48, r === 0 ? 'rgba(94, 234, 212, 0.36)' : 'rgba(244, 114, 182, 0.28)');
        ag.addColorStop(0.8, 'rgba(167, 139, 250, 0.22)');
        ag.addColorStop(1, 'rgba(167, 139, 250, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.moveTo(0, by + height * 0.08);
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const wave = Math.sin(u * Math.PI * 3.5 + r * 2.1) * (height * 0.04);
          ctx.lineTo(u * width, by - height * 0.06 + wave);
        }
        ctx.lineTo(width, by + height * 0.08);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const mx = cx + width * 0.09;
      const my = height * 0.28;
      const mGlow = ctx.createRadialGradient(mx, my, 2, mx, my, width * 0.09);
      mGlow.addColorStop(0, 'rgba(255, 248, 224, 0.94)');
      mGlow.addColorStop(0.28, 'rgba(253, 230, 180, 0.38)');
      mGlow.addColorStop(1, 'rgba(253, 230, 180, 0)');
      ctx.fillStyle = mGlow;
      ctx.fillRect(0, 0, width, height * 0.56);
    } else {
      // Painterly gilded cirrus clouds layered softly across upper-mid horizon
      for (let i = 0; i < 16; i++) {
        const px = rng() * width;
        const py = height * (0.24 + rng() * 0.26);
        const pr = width * (0.045 + rng() * 0.08);
        const cg = ctx.createRadialGradient(px, py, 2, px, py, pr);
        cg.addColorStop(
          0,
          weatherId === 'warm_sun' || weatherId === 'golden_sunset'
            ? 'rgba(246, 206, 174, 0.34)'
            : 'rgba(242, 232, 244, 0.26)'
        );
        cg.addColorStop(1, 'rgba(240, 200, 180, 0)');
        ctx.fillStyle = cg;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(2.1, 0.34);
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

interface EuropeanFacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates crisp 512x512 European limestone / warm-brick facade PBR maps
 * (albedo + warm glowing arched windows emissiveMap + glass-vs-stone roughnessMap).
 */
function createEuropeanFacadeTextures(
  variant: 'london' | 'paris' | 'oxford',
  size: number
): EuropeanFacadeTextureSet {
  const { canvas: albedoC, ctx: aCtx } = makeCanvas(size, size);
  const { canvas: emissC, ctx: eCtx } = makeCanvas(size, size);
  const { canvas: roughC, ctx: rCtx } = makeCanvas(size, size);
  const rng = createRng(variant === 'london' ? 4011 : variant === 'paris' ? 5023 : 6037);

  if (aCtx && eCtx && rCtx) {
    // Base masonry albedo & matte stone roughness
    const baseStone =
      variant === 'paris' ? '#d9cab7' : variant === 'oxford' ? '#cfaf82' : '#b7977b';
    const mortarColor =
      variant === 'paris' ? 'rgba(128, 114, 98, 0.28)' : 'rgba(92, 70, 54, 0.32)';
    const trimColor =
      variant === 'paris' ? '#efe4d4' : variant === 'oxford' ? '#e5cea6' : '#d8c5ae';

    aCtx.fillStyle = baseStone;
    aCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d4d4d4'; // Matte stone ~0.83 roughness
    rCtx.fillRect(0, 0, size, size);

    // Subtle masonry ashlar blocks / warm brick variation
    const rows = 24;
    const cols = 12;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = (rng() - 0.5) * 18;
        aCtx.fillStyle =
          shade > 0
            ? `rgba(255, 245, 232, ${(shade / 255).toFixed(3)})`
            : `rgba(52, 36, 26, ${(-shade / 255).toFixed(3)})`;
        aCtx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      }
      aCtx.fillStyle = mortarColor;
      aCtx.fillRect(0, r * rh, size, 1.2);
    }

    // Horizontal architectural stone cornice ledges & ground-floor rustication
    const floorCount = 4;
    const floorH = size / floorCount;
    for (let f = 0; f < floorCount; f++) {
      const fy = f * floorH;
      // Cornice highlight + under-shadow
      aCtx.fillStyle = trimColor;
      aCtx.fillRect(0, fy, size, Math.max(4, size * 0.016));
      aCtx.fillStyle = 'rgba(42, 32, 26, 0.36)';
      aCtx.fillRect(0, fy + Math.max(4, size * 0.016), size, Math.max(3, size * 0.01));

      // Arched Georgian / Haussmann windows per floor
      const winCols = 4;
      const colW = size / winCols;
      for (let wc = 0; wc < winCols; wc++) {
        const wx = wc * colW + colW * 0.22;
        const ww = colW * 0.56;
        const wy = fy + floorH * 0.24;
        const wh = floorH * 0.58;
        const archR = ww * 0.5;

        // Carved limestone surround frame
        aCtx.fillStyle = trimColor;
        aCtx.beginPath();
        aCtx.arc(wx + archR, wy + archR, archR + 4, Math.PI, 0);
        aCtx.lineTo(wx + ww + 4, wy + wh + 5);
        aCtx.lineTo(wx - 4, wy + wh + 5);
        aCtx.closePath();
        aCtx.fill();

        // Recessed window glass pane (warm lit vs cozy twilight dim)
        const litRoll = rng();
        const isWarmLit = litRoll > 0.22;
        const paneGrad = aCtx.createLinearGradient(0, wy, 0, wy + wh);
        if (isWarmLit) {
          paneGrad.addColorStop(0, '#ffe3a8');
          paneGrad.addColorStop(0.55, '#f2b86d');
          paneGrad.addColorStop(1, '#c47b45');
        } else {
          paneGrad.addColorStop(0, '#49546e');
          paneGrad.addColorStop(1, '#2b3245');
        }

        const traceWindow = (target: CanvasRenderingContext2D) => {
          target.beginPath();
          target.arc(wx + archR, wy + archR, archR, Math.PI, 0);
          target.lineTo(wx + ww, wy + wh);
          target.lineTo(wx, wy + wh);
          target.closePath();
        };

        aCtx.fillStyle = paneGrad;
        traceWindow(aCtx);
        aCtx.fill();

        // Emissive warm lamp glow for lit rooms
        if (isWarmLit) {
          const eGrad = eCtx.createLinearGradient(0, wy, 0, wy + wh);
          eGrad.addColorStop(0, litRoll > 0.58 ? '#ffd68a' : '#d89f5c');
          eGrad.addColorStop(1, litRoll > 0.58 ? '#e3964a' : '#9c6638');
          eCtx.fillStyle = eGrad;
          traceWindow(eCtx);
          eCtx.fill();
        }

        // Smooth specular glass roughness on window panes
        rCtx.fillStyle = '#242424';
        traceWindow(rCtx);
        rCtx.fill();

        // Crisp dark window mullions + wrought-iron balcony rail
        const drawMullions = (target: CanvasRenderingContext2D, color: string) => {
          target.fillStyle = color;
          target.fillRect(wx + ww * 0.5 - 1.2, wy + 2, 2.4, wh - 2);
          target.fillRect(wx, wy + wh * 0.48, ww, 2.4);
          // Sill bar & iron Juliette balcony
          target.fillRect(wx - 4, wy + wh, ww + 8, 4);
          target.fillRect(wx - 2, wy + wh * 0.78, ww + 4, 2);
        };
        drawMullions(aCtx, '#3a302b');
        drawMullions(eCtx, '#000000');
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emissC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, emissiveMap, roughnessMap };
}

/**
 * Generates an ornate 512x512 illuminated London Gothic Roman-numeral clock dial
 * with filigree inner rosette, minute ticks, and sculpted 10:10 clock hands.
 */
function createClockDialTexture(size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const rad = size * 0.48;

    // Warm backlit opal glass dial gradient
    const bg = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    bg.addColorStop(0, '#fff7df');
    bg.addColorStop(0.68, '#f5dfa9');
    bg.addColorStop(0.92, '#dfb96d');
    bg.addColorStop(1, '#7c5d2c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Ornate dark-iron outer & inner gothic chapter rings
    ctx.strokeStyle = '#2d241c';
    ctx.lineWidth = size * 0.022;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = size * 0.01;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#7c5d2c';
    ctx.lineWidth = size * 0.012;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.54, 0, Math.PI * 2);
    ctx.stroke();

    // Gothic rosette spoke filigree in center
    ctx.strokeStyle = 'rgba(84, 62, 34, 0.45)';
    ctx.lineWidth = size * 0.008;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rad * 0.14, cy + Math.sin(a) * rad * 0.14);
      ctx.lineTo(cx + Math.cos(a) * rad * 0.54, cy + Math.sin(a) * rad * 0.54);
      ctx.stroke();
    }

    // 60 minute ticks around chapter ring
    for (let m = 0; m < 60; m++) {
      const a = (m / 60) * Math.PI * 2 - Math.PI * 0.5;
      const isHour = m % 5 === 0;
      ctx.strokeStyle = '#241c15';
      ctx.lineWidth = isHour ? size * 0.012 : size * 0.005;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rad * (isHour ? 0.84 : 0.87), cy + Math.sin(a) * rad * (isHour ? 0.84 : 0.87));
      ctx.lineTo(cx + Math.cos(a) * rad * 0.93, cy + Math.sin(a) * rad * 0.93);
      ctx.stroke();
    }

    // Crisp Roman numerals XII .. XI
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#1f1812';
    ctx.font = `700 ${Math.round(size * 0.088)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
      const nx = cx + Math.cos(a) * rad * 0.69;
      const ny = cy + Math.sin(a) * rad * 0.69;
      ctx.fillText(numerals[i], nx, ny);
    }

    // Sculpted Gothic Hour Hand (pointing to 10) & Minute Hand (pointing to 2 -> classic 10:10)
    const drawHand = (angleRad: number, length: number, widthPx: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);
      ctx.fillStyle = '#1d1610';
      ctx.beginPath();
      ctx.moveTo(-widthPx * 0.6, length * 0.18);
      ctx.lineTo(-widthPx * 0.5, -length * 0.72);
      ctx.lineTo(0, -length);
      ctx.lineTo(widthPx * 0.5, -length * 0.72);
      ctx.lineTo(widthPx * 0.6, length * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawHand(-Math.PI * 0.32, rad * 0.54, size * 0.028);
    drawHand(Math.PI * 0.34, rad * 0.78, size * 0.02);

    // Center brass boss
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.036, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMarbleTexture(size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (ctx) {
    ctx.fillStyle = '#fbf5f0';
    ctx.fillRect(0, 0, size, size);
    const rng = createRng(8842);
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(218, 178, 168, 0.26)' : 'rgba(168, 158, 176, 0.2)';
      ctx.lineWidth = 1 + rng() * 2.2;
      ctx.beginPath();
      const y0 = rng() * size;
      ctx.moveTo(0, y0);
      ctx.quadraticCurveTo(size * 0.5, y0 + (rng() - 0.5) * 44, size, y0 + (rng() - 0.5) * 32);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

function createSparkleSpriteTexture(size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (ctx) {
    const h = size * 0.5;
    const g = ctx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 248, 252, 0.78)');
    g.addColorStop(0.72, 'rgba(255, 232, 248, 0.22)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ==================== WEATHER LIGHTING PRESETS ====================

interface StarlightWeatherPalette {
  fogHex: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunHex: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimHex: string;
  rimIntensity: number;
  interiorWarmIntensity: number;
  particleColor: string;
}

const WEATHER_PALETTES: Record<StarlightWeatherId, StarlightWeatherPalette> = {
  warm_sun: {
    fogHex: '#f5d9c6',
    fogDensity: 0.0032,
    hemiSky: '#fff7ed',
    hemiGround: '#8a695c',
    hemiIntensity: 0.5,
    sunHex: '#fff0d6',
    sunIntensity: 1.15,
    sunPos: [5, 8, -7],
    rimHex: '#fbcfe8',
    rimIntensity: 0.36,
    interiorWarmIntensity: 0.52,
    particleColor: '#fef08a',
  },
  sakura_rain: {
    fogHex: '#e6c8dc',
    fogDensity: 0.004,
    hemiSky: '#fce7f3',
    hemiGround: '#755f78',
    hemiIntensity: 0.48,
    sunHex: '#ffe4ec',
    sunIntensity: 1.0,
    sunPos: [-4, 7, -8],
    rimHex: '#c4b5fd',
    rimIntensity: 0.38,
    interiorWarmIntensity: 0.62,
    particleColor: '#f9a8d4',
  },
  golden_sunset: {
    fogHex: '#c9867b',
    fogDensity: 0.0042,
    hemiSky: '#fed7aa',
    hemiGround: '#4c3246',
    hemiIntensity: 0.44,
    sunHex: '#ffb074',
    sunIntensity: 1.2,
    sunPos: [6, 4.5, -9],
    rimHex: '#f472b6',
    rimIntensity: 0.42,
    interiorWarmIntensity: 0.72,
    particleColor: '#fde68a',
  },
  aurora_night: {
    fogHex: '#25214a',
    fogDensity: 0.0045,
    hemiSky: '#a5b4fc',
    hemiGround: '#291d3a',
    hemiIntensity: 0.42,
    sunHex: '#93c5fd',
    sunIntensity: 0.85,
    sunPos: [-5, 7, -8],
    rimHex: '#5eead4',
    rimIntensity: 0.48,
    interiorWarmIntensity: 0.9,
    particleColor: '#a7f3d0',
  },
  gentle_snow: {
    fogHex: '#bed4ed',
    fogDensity: 0.004,
    hemiSky: '#e0f2fe',
    hemiGround: '#5b6380',
    hemiIntensity: 0.48,
    sunHex: '#e0f2fe',
    sunIntensity: 1.02,
    sunPos: [4, 7, -8],
    rimHex: '#f5d0fe',
    rimIntensity: 0.38,
    interiorWarmIntensity: 0.68,
    particleColor: '#f8fafc',
  },
};

// ==================== COZY CAFÉ INTERIOR + 5 WORLD-CITY VISTAS ====================

interface PivotRestBinding {
  node: THREE.Object3D;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
}

interface CaféEnvBuildResult {
  group: THREE.Group;
  auroraRibbon: THREE.Mesh | null;
  fairyBulbMat: THREE.MeshStandardMaterial;
  teaLiquidMat: THREE.MeshStandardMaterial;
  teaCupGroup: THREE.Group;
  steamWisps: THREE.Mesh[];
  glbCounterRoot: THREE.Group | null;
  glbTeaCupPivot: PivotRestBinding | null;
  applyTeaHex: (hex: string) => void;
  cancelGlbSwap: () => void;
}

function buildCafeAndCityVista(
  cityId: StarlightCityId,
  weatherId: StarlightWeatherId,
  activeTeaHex: string,
  isMobile: boolean
): CaféEnvBuildResult {
  const group = new THREE.Group();
  group.name = `starlight_env_${cityId}_${weatherId}`;

  // 1. Pastel Sky Dome (r = 34, safely inside camera far = 60!)
  const skyTex = createPastelSkyTexture(weatherId, isMobile ? 256 : 512, isMobile ? 128 : 256);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(34, isMobile ? 20 : 28, isMobile ? 12 : 16),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  skyDome.rotation.y = Math.PI * 0.5;
  skyDome.renderOrder = -100;
  group.add(skyDome);

  // 2. Seamless 512x512 Parisian Oak & Carrara Marble Parquet Floor + Scalloped Rug
  const floorTint =
    cityId === 'kyoto_sakura'
      ? 0xe8d8cc
      : cityId === 'aurora_glasshouse'
        ? 0xdce0ee
        : cityId === 'oxford_autumn'
          ? 0xe8d2be
          : 0xfff8f2;
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorTint,
    roughness: 0.44,
    metalness: 0.06,
  });
  applyPBRTextureSetToMaterial(floorMat, 'parquet_oak_marble', 4, 3, 0.72, {
    isMobile,
    roughness: 0.48,
    metalness: 0.06,
    envMapIntensity: 0.82,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.2);
  floor.receiveShadow = true;
  group.add(floor);

  const rugColor =
    cityId === 'kyoto_sakura'
      ? 0xfbcfe8
      : cityId === 'aurora_glasshouse'
        ? 0xc7d2fe
        : cityId === 'oxford_autumn'
          ? 0xfed7aa
          : 0xfde2e4;
  const rugMat = new THREE.MeshStandardMaterial({ color: rugColor, roughness: 0.9, metalness: 0.02 });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.6, 0.03, 32), rugMat);
  rug.position.set(0, 0.015, 0.25);
  rug.receiveShadow = true;
  group.add(rug);
  const rugTrim = new THREE.Mesh(
    new THREE.TorusGeometry(2.42, 0.035, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xe6be72, roughness: 0.24, metalness: 0.85, envMapIntensity: 1.25 })
  );
  rugTrim.rotation.x = Math.PI / 2;
  rugTrim.position.set(0, 0.035, 0.25);
  group.add(rugTrim);

  // 3. Arched Café Back Wall & Grand Panoramic Bay Window (opening x ∈ [-2.35, 2.35], y ∈ [1.05, 4.15])
  const wallTint =
    cityId === 'aurora_glasshouse'
      ? 0x2c294a
      : cityId === 'kyoto_sakura'
        ? 0xf5ebe0
        : cityId === 'oxford_autumn'
          ? 0xead8c5
          : 0xf8edf2;
  const wallMat = new THREE.MeshStandardMaterial({ color: wallTint, roughness: 0.8, metalness: 0.04 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6be72,
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.3,
  });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: cityId === 'kyoto_sakura' ? 0x5c3c28 : 0x7c5840,
    roughness: 0.54,
    metalness: 0.08,
  });

  const winZ = -2.65;
  // Lower wainscoting wall beneath window
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(12, 1.05, 0.32), wallMat);
  lowerWall.position.set(0, 0.525, winZ);
  lowerWall.receiveShadow = true;
  group.add(lowerWall);
  // Left & Right wall wings flanking the panoramic bay window
  for (const sx of [-4.4, 4.4]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(4.1, 6.2, 0.32), wallMat);
    sideWall.position.set(sx, 3.1, winZ);
    sideWall.receiveShadow = true;
    group.add(sideWall);
  }
  // Upper wall lintel above arch
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 0.32), wallMat);
  topWall.position.set(0, 5.2, winZ);
  group.add(topWall);

  // Gilded Arched Window Frame & Honed Carrara Marble Sill (PBR normal + roughness gloss)
  const sillMat = new THREE.MeshStandardMaterial({
    map: createMarbleTexture(isMobile ? 128 : 256),
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.85,
  });
  applyPBRTextureSetToMaterial(sillMat, 'parquet_oak_marble', 2, 1, 0.28, {
    isMobile,
    applyAlbedo: false,
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.85,
  });
  const windowSill = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.14, 0.62, 2, 0.03), sillMat);
  windowSill.position.set(0, 1.08, winZ + 0.12);
  windowSill.receiveShadow = true;
  group.add(windowSill);

  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.1, 10, 28, Math.PI), goldTrimMat);
  archFrame.position.set(0, 2.32, winZ + 0.06);
  group.add(archFrame);

  // Slender vertical mullions (keep center clear!)
  const mullionGeo = new THREE.BoxGeometry(0.055, 3.2, 0.08);
  for (const mx of [-2.36, -1.22, 1.22, 2.36]) {
    const mullion = new THREE.Mesh(mullionGeo, goldTrimMat);
    mullion.position.set(mx, 2.65, winZ + 0.04);
    group.add(mullion);
  }

  // Tailored Pleated Pastel Velvet Curtains flanking arched bay window
  const curtainMat = new THREE.MeshStandardMaterial({
    color: cityId === 'aurora_glasshouse' ? 0x5c4c91 : 0xd689a6,
    roughness: 0.88,
    metalness: 0.03,
  });
  const curtainShadeMat = new THREE.MeshStandardMaterial({
    color: cityId === 'aurora_glasshouse' ? 0x4b3d7a : 0xb86f8c,
    roughness: 0.9,
    metalness: 0.02,
  });
  const pleatGeo = new THREE.CylinderGeometry(0.115, 0.165, 4.15, 10);
  for (const sx of [-2.58, 2.58]) {
    const dir = sx < 0 ? -1 : 1;
    for (let p = 0; p < 4; p++) {
      const offsetX = dir * (p * 0.13 - 0.14);
      const offsetZ = (p % 2 === 0 ? 0.05 : -0.03);
      const pleat = new THREE.Mesh(pleatGeo, p % 2 === 0 ? curtainMat : curtainShadeMat);
      pleat.position.set(sx + offsetX, 3.05, winZ + 0.28 + offsetZ);
      pleat.scale.set(1.0, 1.0, 0.82);
      group.add(pleat);
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 20), goldTrimMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(sx + dir * 0.04, 2.15, winZ + 0.28);
    group.add(tie);
  }

  // Warm Twinkling Fairy String Lights draped across top arch (HDR Emissive for restrained desktop Bloom!)
  const fairyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd27d,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.05,
    toneMapped: false,
  });
  const bulbTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = -2.3 + t * 4.6;
    const sag = Math.sin(t * Math.PI) * 0.42;
    bulbTransforms.push({ x, y: 4.12 - sag, z: winZ + 0.26 });
  }
  group.add(createInstancedBatch(new THREE.SphereGeometry(0.05, 8, 7), fairyBulbMat, bulbTransforms));

  // Sculptural Botanical Windowsill Planters (Lathe terracotta/cream ceramic + layered foliage + multi-petal blooms!)
  const planterProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.1, 0.0),
    new THREE.Vector2(0.115, 0.04),
    new THREE.Vector2(0.142, 0.17),
    new THREE.Vector2(0.158, 0.205),
    new THREE.Vector2(0.148, 0.225),
    new THREE.Vector2(0.132, 0.22),
  ];
  const planterPotGeo = new THREE.LatheGeometry(planterProfile, 18);
  const planterPotMat = new THREE.MeshStandardMaterial({
    color: 0xd9a082,
    roughness: 0.68,
    metalness: 0.05,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2c24, roughness: 0.96 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b634b, roughness: 0.72, metalness: 0.04 });
  const leafSageMat = new THREE.MeshStandardMaterial({ color: 0x568265, roughness: 0.7, metalness: 0.04 });
  const petalBlushMat = new THREE.MeshStandardMaterial({ color: 0xf0a8be, roughness: 0.62, metalness: 0.02 });
  const petalIvoryMat = new THREE.MeshStandardMaterial({ color: 0xfdf0e4, roughness: 0.6, metalness: 0.02 });
  const stamenGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b85c, roughness: 0.5 });

  const leafBladeGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const petalGeo = new THREE.SphereGeometry(0.032, 7, 6);

  for (const px of [-1.74, 1.74]) {
    const planterGrp = new THREE.Group();
    planterGrp.position.set(px, 1.15, winZ + 0.22);

    const urn = new THREE.Mesh(planterPotGeo, planterPotMat);
    urn.castShadow = !isMobile;
    urn.receiveShadow = true;
    planterGrp.add(urn);

    // Brushed brass plinth ring & lip collar
    const brassBase = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 18), goldTrimMat);
    brassBase.rotation.x = Math.PI / 2;
    brassBase.position.y = 0.012;
    planterGrp.add(brassBase);

    const brassBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 6, 18), goldTrimMat);
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.y = 0.175;
    planterGrp.add(brassBand);

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.124, 0.02, 14), soilMat);
    soil.position.y = 0.205;
    planterGrp.add(soil);

    // 14 Layered arched botanical foliage leaves in 2 organic radial tiers
    for (let l = 0; l < 14; l++) {
      const isOuter = l < 8;
      const tierCount = isOuter ? 8 : 6;
      const idx = isOuter ? l : l - 8;
      const ang = (idx / tierCount) * Math.PI * 2 + (isOuter ? 0.2 : 0.65) + (px > 0 ? 0.3 : 0);
      const tilt = isOuter ? 0.88 : 0.44;
      const rad = isOuter ? 0.115 : 0.065;
      const leafPivot = new THREE.Group();
      leafPivot.position.set(Math.cos(ang) * rad * 0.45, 0.22 + (isOuter ? 0.02 : 0.07), Math.sin(ang) * rad * 0.45);
      leafPivot.rotation.y = -ang + Math.PI * 0.5;
      leafPivot.rotation.x = tilt;

      const blade = new THREE.Mesh(leafBladeGeo, l % 2 === 0 ? leafDarkMat : leafSageMat);
      blade.scale.set(0.52, 1.85, 0.22);
      blade.position.y = isOuter ? 0.095 : 0.085;
      leafPivot.add(blade);
      planterGrp.add(leafPivot);
    }

    // 3 Delicate Multi-Petal Camellia / Rose Flower Clusters (5 petals + stamen each!)
    const bloomAnchors: Array<[number, number, number, boolean]> = [
      [0.0, 0.41, 0.02, true],
      [-0.085, 0.36, 0.065, false],
      [0.08, 0.35, 0.05, true],
    ];
    for (const [bx, by, bz, isBlush] of bloomAnchors) {
      const flowerGrp = new THREE.Group();
      flowerGrp.position.set(bx, by, bz);
      flowerGrp.rotation.x = 0.24;
      const pMat = isBlush ? petalBlushMat : petalIvoryMat;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, pMat);
        petal.scale.set(1.05, 0.72, 0.52);
        petal.position.set(Math.cos(pa) * 0.028, 0.008, Math.sin(pa) * 0.028);
        petal.rotation.y = -pa;
        petal.rotation.x = 0.35;
        flowerGrp.add(petal);
      }
      const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), stamenGoldMat);
      stamen.position.y = 0.018;
      flowerGrp.add(stamen);
      planterGrp.add(flowerGrp);
    }

    group.add(planterGrp);
  }

  // 4. LUXURY PARISIAN PATISSERIE COUNTER & STEAMING ARTISAN MILK-TEA CUP (GLB Hot-Swap + Zero-White-Screen Fallback!)
  const counterGroup = new THREE.Group();
  counterGroup.position.set(1.56, 0, -0.06);
  counterGroup.rotation.y = -0.34;

  if (isMobile) {
    const counterContact = createContactShadowDisc(1.22, 0.34);
    counterContact.scale.set(1.05, 0.6, 1);
    counterContact.position.set(0, 0.012, 0);
    counterGroup.add(counterContact);
  }

  const counterFallbackGroup = new THREE.Group();
  counterGroup.add(counterFallbackGroup);

  const counterBody = new THREE.Mesh(
    new RoundedBoxGeometry(1.72, 0.96, 0.9, 2, 0.04),
    woodTrimMat
  );
  counterBody.position.y = 0.48;
  counterBody.castShadow = !isMobile;
  counterBody.receiveShadow = true;
  counterFallbackGroup.add(counterBody);

  const counterTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.86, 0.1, 1.02, 2, 0.03),
    sillMat
  );
  counterTop.position.y = 0.99;
  counterTop.castShadow = !isMobile;
  counterTop.receiveShadow = true;
  counterFallbackGroup.add(counterTop);

  const counterBrassRail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.94), goldTrimMat);
  counterBrassRail.position.y = 0.1;
  counterFallbackGroup.add(counterBrassRail);

  // 2-Tier Macaron Dessert Stand on right half of fallback counter
  const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.56, 8), goldTrimMat);
  standPole.position.set(0.42, 1.32, -0.06);
  counterFallbackGroup.add(standPole);
  for (const [py, pr] of [
    [1.14, 0.28],
    [1.42, 0.2],
  ]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 0.92, 0.03, 14), sillMat);
    plate.position.set(0.42, py, -0.06);
    counterFallbackGroup.add(plate);
  }
  const macaronColors = [0xf9a8d4, 0x99f6e4, 0xfef08a, 0xd8b4fe];
  const macGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.052, 10);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const mac = new THREE.Mesh(
      macGeo,
      new THREE.MeshStandardMaterial({ color: macaronColors[i], roughness: 0.52 })
    );
    mac.position.set(0.42 + Math.cos(ang) * 0.14, 1.18, -0.06 + Math.sin(ang) * 0.14);
    counterFallbackGroup.add(mac);
  }

  // HERO LAYERED ARTISAN MILK-TEA CUP (Fallback until starlight_cafe_counter.glb mounts)
  const teaCupGroup = new THREE.Group();
  teaCupGroup.position.set(-0.34, 1.05, 0.08);

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.03, 18), goldTrimMat);
  saucer.position.y = 0.015;
  teaCupGroup.add(saucer);

  const cupGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const cupOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.46, 16), cupGlassMat);
  cupOuter.position.y = 0.25;
  teaCupGroup.add(cupOuter);

  const teaLiquidMat = new THREE.MeshStandardMaterial({
    color: activeTeaHex || '#f5b895',
    roughness: 0.22,
    metalness: 0.04,
  });
  const teaLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.128, 0.34, 16), teaLiquidMat);
  teaLiquid.position.y = 0.22;
  teaCupGroup.add(teaLiquid);

  // Chewy dark boba pearls at cup base (InstancedMesh!)
  const bobaMat = new THREE.MeshStandardMaterial({ color: 0x2a1812, roughness: 0.25, metalness: 0.1 });
  const bobaItems: Array<{ x: number; y: number; z: number }> = [];
  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2;
    bobaItems.push({ x: Math.cos(ang) * 0.085, y: 0.085 + (b % 2) * 0.025, z: Math.sin(ang) * 0.085 });
  }
  teaCupGroup.add(createInstancedBatch(new THREE.SphereGeometry(0.032, 7, 6), bobaMat, bobaItems));

  const foamMat = new THREE.MeshStandardMaterial({ color: 0xfffaf3, roughness: 0.72 });
  const foamCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    foamMat
  );
  foamCap.position.y = 0.39;
  teaCupGroup.add(foamCap);

  const berry = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 8, 7),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 })
  );
  berry.position.set(0.05, 0.56, 0.03);
  teaCupGroup.add(berry);

  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.52, 8),
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.35 })
  );
  straw.position.set(-0.04, 0.48, 0);
  straw.rotation.z = 0.22;
  teaCupGroup.add(straw);
  counterFallbackGroup.add(teaCupGroup);

  // Delicate rising warm steam wisps positioned above countertop tea cup (survives GLB swap!)
  const steamAnchor = new THREE.Group();
  steamAnchor.position.set(-0.34, 1.05, 0.08);
  const steamWisps: THREE.Mesh[] = [];
  const steamGeo = new THREE.SphereGeometry(0.028, 7, 6);
  for (let s = 0; s < 3; s++) {
    const wisp = new THREE.Mesh(
      steamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff8f0,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    wisp.position.set((s - 1) * 0.035, 0.36 + s * 0.1, 0);
    steamAnchor.add(wisp);
    steamWisps.push(wisp);
  }
  counterGroup.add(steamAnchor);
  group.add(counterGroup);

  // Progressive zero-white-screen GLB hot-swap for Blender ArchViz starlight_cafe_counter.glb
  let currentTeaHex = activeTeaHex || '#f5b895';
  const resultRef: {
    glbCounterRoot: THREE.Group | null;
    glbTeaCupPivot: PivotRestBinding | null;
  } = {
    glbCounterRoot: null,
    glbTeaCupPivot: null,
  };

  const applyTeaHexToCounter = (hex: string) => {
    currentTeaHex = hex || '#f5b895';
    teaLiquidMat.color.set(currentTeaHex);
    if (resultRef.glbCounterRoot) {
      applyStarlightDressToGlb(resultRef.glbCounterRoot, {
        outfitAccentHex: 0xf472b6,
        trimGoldHex: 0xe6be72,
        teaLiquidHex: new THREE.Color(currentTeaHex).getHex(),
      });
    }
  };

  const counterGlbHost = new THREE.Group();
  counterGroup.add(counterGlbHost);
  const counterSwap: GlbSwapHandle = mountGlbSwap(
    counterGlbHost,
    counterFallbackGroup,
    STARLIGHT_GLB_PATHS.counter,
    (instance) => {
      resultRef.glbCounterRoot = instance.root;
      const cupNode = instance.pivots['pivot_tea_cup'];
      resultRef.glbTeaCupPivot = capturePivotRest(cupNode);
      if (cupNode) {
        steamAnchor.position.copy(cupNode.position).multiplyScalar(0.92);
      }
      applyTeaHexToCounter(currentTeaHex);
    },
    {
      scale: 0.92,
      castShadow: !isMobile,
      receiveShadow: true,
      envMapIntensity: 0.85,
      isMobile,
      disposeFallbackOnSwap: true,
    }
  );

  // 5. OUTDOOR 5 WORLD-CITY ARCHVIZ VISTAS OUTSIDE THE ARCHED BAY WINDOW (z = -6..-18)
  const vistaGroup = new THREE.Group();
  let auroraRibbon: THREE.Mesh | null = null;

  const isNight = weatherId === 'aurora_night' || weatherId === 'golden_sunset';
  const warmWinMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe08a : 0xfff5d6 });
  const facadeTexSize = isMobile ? 256 : 512;

  if (cityId === 'london_bookshop') {
    const londonFacadeTex = createEuropeanFacadeTextures('london', facadeTexSize);
    const buildingFacadeMat = new THREE.MeshStandardMaterial({
      map: londonFacadeTex.map,
      emissive: new THREE.Color(0xffd28a),
      emissiveMap: londonFacadeTex.emissiveMap,
      emissiveIntensity: isNight ? 1.15 : 0.78,
      roughnessMap: londonFacadeTex.roughnessMap,
      roughness: 0.85,
      metalness: 0.06,
      envMapIntensity: 0.65,
    });
    const stoneTrimMat = new THREE.MeshStandardMaterial({
      color: 0xcab39a,
      roughness: 0.82,
      metalness: 0.05,
    });
    const slateRoofMat = new THREE.MeshStandardMaterial({
      color: 0x354254,
      roughness: 0.68,
      metalness: 0.14,
    });
    const bronzePostMat = new THREE.MeshStandardMaterial({
      color: 0x2c2826,
      roughness: 0.42,
      metalness: 0.75,
    });
    const lampGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xfff2c2,
      emissive: 0xffcc6e,
      emissiveIntensity: 1.65,
      roughness: 0.18,
      toneMapped: false,
    });
    const riverMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x263b52 : 0x4b6a84,
      roughness: 0.18,
      metalness: 0.48,
      envMapIntensity: 0.95,
    });

    // Shimmering twilight Thames river strip
    const river = new THREE.Mesh(new THREE.PlaneGeometry(24, 6.5), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.25, -9.5);
    vistaGroup.add(river);

    // Refined Stone Parapet Bridge with carved piers & 5 glowing Victorian streetlamps!
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.32, 1.1), stoneTrimMat);
    bridgeDeck.position.set(0, 1.56, -9.1);
    vistaGroup.add(bridgeDeck);
    const bridgeParapet = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.26, 0.2), stoneTrimMat);
    bridgeParapet.position.set(0, 1.84, -8.62);
    vistaGroup.add(bridgeParapet);
    const bridgeCornice = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.08, 0.28), stoneTrimMat);
    bridgeCornice.position.set(0, 1.98, -8.62);
    vistaGroup.add(bridgeCornice);

    // Carved stone bridge piers descending into the river
    for (const bx of [-4.2, -1.8, 0.6, 3.0, 5.2]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.4, 1.25), stoneTrimMat);
      pier.position.set(bx, 0.88, -9.1);
      vistaGroup.add(pier);
    }

    // 5 Glowing Warm-Gold Victorian Streetlamps lining the bridge parapet
    const lampPostGeo = new THREE.CylinderGeometry(0.024, 0.036, 0.66, 8);
    const lampGlobeGeo = new THREE.SphereGeometry(0.085, 10, 8);
    const lampPositions = [-3.6, -1.8, 0.0, 1.8, 3.6];
    vistaGroup.add(
      createInstancedBatch(
        lampPostGeo,
        bronzePostMat,
        lampPositions.map((lx) => ({ x: lx, y: 2.32, z: -8.62 }))
      )
    );
    vistaGroup.add(
      createInstancedBatch(
        lampGlobeGeo,
        lampGlobeMat,
        lampPositions.map((lx) => ({ x: lx, y: 2.7, z: -8.62 }))
      )
    );

    // Iconic Illuminated Gothic Heritage Clock Tower (framed cleanly inside arched bay window!)
    const towerX = 0.62;
    const towerZ = -12.35;
    const clockShaft = new THREE.Mesh(new THREE.BoxGeometry(1.42, 4.75, 1.42), buildingFacadeMat);
    clockShaft.position.set(towerX, 2.38, towerZ);
    vistaGroup.add(clockShaft);

    // 4 Carved stone corner buttress pilasters on the Clock Tower
    const pilasterGeo = new THREE.BoxGeometry(0.18, 4.82, 0.18);
    for (const dx of [-0.68, 0.68]) {
      for (const dz of [-0.68, 0.68]) {
        const pil = new THREE.Mesh(pilasterGeo, stoneTrimMat);
        pil.position.set(towerX + dx, 2.41, towerZ + dz);
        vistaGroup.add(pil);
      }
    }

    // Ornate belfry ledges framing the clock chamber
    for (const ly of [3.38, 4.78]) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.66), stoneTrimMat);
      ledge.position.set(towerX, ly, towerZ);
      vistaGroup.add(ledge);
      const giltBand = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.045, 1.7), goldTrimMat);
      giltBand.position.set(towerX, ly + 0.08, towerZ);
      vistaGroup.add(giltBand);
    }

    // Illuminated Roman-Numeral Clock Dial + 3D Brushed-Brass Bezel!
    const dialTex = createClockDialTexture(facadeTexSize);
    const dialMat = new THREE.MeshStandardMaterial({
      map: dialTex,
      emissive: new THREE.Color(0xffe4aa),
      emissiveMap: dialTex,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.08,
    });
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), dialMat);
    clockFace.position.set(towerX, 4.08, towerZ + 0.73);
    vistaGroup.add(clockFace);

    const clockBezel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.052, 10, 28), goldTrimMat);
    clockBezel.position.set(towerX, 4.08, towerZ + 0.74);
    vistaGroup.add(clockBezel);

    // Tapered Gothic Slate Spire + Gilded Finial rising cleanly into the top arch
    const clockSpire = new THREE.Mesh(new THREE.ConeGeometry(0.98, 1.75, 4), slateRoofMat);
    clockSpire.position.set(towerX, 5.66, towerZ);
    clockSpire.rotation.y = Math.PI / 4;
    vistaGroup.add(clockSpire);
    const spireFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.55, 8), goldTrimMat);
    spireFinial.position.set(towerX, 6.68, towerZ);
    vistaGroup.add(spireFinial);

    // Flanking Textured Georgian Bookshops with Cornices & Dark Slate Mansard Roofs!
    const bookshopSpecs = [
      { x: -3.2, w: 2.2, h: 3.65, d: 1.65, z: -12.15 },
      { x: -1.15, w: 1.95, h: 3.35, d: 1.55, z: -12.65 },
      { x: 2.95, w: 2.25, h: 3.6, d: 1.65, z: -12.25 },
    ];
    for (const b of bookshopSpecs) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), buildingFacadeMat);
      body.position.set(b.x, b.h * 0.5, b.z);
      vistaGroup.add(body);

      const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.14, b.d + 0.14), stoneTrimMat);
      cornice.position.set(b.x, b.h + 0.06, b.z);
      vistaGroup.add(cornice);

      const roof = new THREE.Mesh(
        new THREE.CylinderGeometry(b.w * 0.52, b.w * 0.72, 0.78, 4),
        slateRoofMat
      );
      roof.position.set(b.x, b.h + 0.48, b.z);
      roof.rotation.y = Math.PI / 4;
      vistaGroup.add(roof);
    }
  } else if (cityId === 'paris_patisserie') {
    const parisFacadeTex = createEuropeanFacadeTextures('paris', facadeTexSize);
    const haussmannMat = new THREE.MeshStandardMaterial({
      map: parisFacadeTex.map,
      emissive: new THREE.Color(0xffd28a),
      emissiveMap: parisFacadeTex.emissiveMap,
      emissiveIntensity: isNight ? 1.1 : 0.74,
      roughnessMap: parisFacadeTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.05,
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x5d4f60, roughness: 0.38, metalness: 0.72 });
    const mansardMat = new THREE.MeshStandardMaterial({ color: 0x3b485c, roughness: 0.68, metalness: 0.14 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6d8c8, roughness: 0.8 });

    // Romantic tapered wrought-iron lattice spire tower
    const towerBase = new THREE.Mesh(new THREE.ConeGeometry(1.72, 6.4, 4), ironMat);
    towerBase.position.set(0.1, 3.3, -13.1);
    towerBase.rotation.y = Math.PI / 4;
    vistaGroup.add(towerBase);

    const towerArchCut = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.13, 8, 18, Math.PI), ironMat);
    towerArchCut.position.set(0.1, 1.2, -12.05);
    vistaGroup.add(towerArchCut);

    for (const [dy, dr] of [
      [2.4, 1.18],
      [4.1, 0.74],
    ]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(dr * 2, 0.2, dr * 2), ironMat);
      deck.position.set(0.1, dy, -13.1);
      vistaGroup.add(deck);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), warmWinMat);
    beacon.position.set(0.1, 6.62, -13.1);
    vistaGroup.add(beacon);

    // Textured Haussmann limestone avenues with slate mansard roofs flanking the tower
    for (const bx of [-3.35, 3.45]) {
      const facade = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 2.0), haussmannMat);
      facade.position.set(bx, 1.8, -11.6);
      vistaGroup.add(facade);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 2.12), stoneTrimMat);
      cornice.position.set(bx, 3.66, -11.6);
      vistaGroup.add(cornice);
      const mansard = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.92, 0.95, 4), mansardMat);
      mansard.position.set(bx, 4.18, -11.6);
      mansard.rotation.y = Math.PI / 4;
      vistaGroup.add(mansard);
    }
  } else if (cityId === 'oxford_autumn') {
    const oxfordFacadeTex = createEuropeanFacadeTextures('oxford', facadeTexSize);
    const oxfordBuildingMat = new THREE.MeshStandardMaterial({
      map: oxfordFacadeTex.map,
      emissive: new THREE.Color(0xffd28a),
      emissiveMap: oxfordFacadeTex.emissiveMap,
      emissiveIntensity: isNight ? 1.1 : 0.72,
      roughnessMap: oxfordFacadeTex.roughnessMap,
      roughness: 0.82,
    });
    const honeyStoneMat = new THREE.MeshStandardMaterial({ color: 0xd8b88a, roughness: 0.8 });
    const copperDomeMat = new THREE.MeshStandardMaterial({ color: 0x527a6b, roughness: 0.42, metalness: 0.42 });
    const autumnGoldMat = new THREE.MeshStandardMaterial({ color: 0xe68a3e, roughness: 0.84 });
    const autumnRedMat = new THREE.MeshStandardMaterial({ color: 0xc94f47, roughness: 0.84 });

    const rotundaDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 3.2, 16), oxfordBuildingMat);
    rotundaDrum.position.set(0.2, 2.2, -12.6);
    vistaGroup.add(rotundaDrum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.72, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      copperDomeMat
    );
    dome.position.set(0.2, 3.75, -12.6);
    vistaGroup.add(dome);
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.9, 10), honeyStoneMat);
    cupola.position.set(0.2, 5.7, -12.6);
    vistaGroup.add(cupola);

    for (const sx of [-2.8, 3.2]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.0, 6), honeyStoneMat);
      spire.position.set(sx, 4.8, -13.2);
      vistaGroup.add(spire);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.4, 1.3), oxfordBuildingMat);
      base.position.set(sx, 1.7, -13.2);
      vistaGroup.add(base);
    }

    // Instanced golden & crimson autumn maple canopies
    const canopyGeo = new THREE.SphereGeometry(1.0, 9, 7);
    vistaGroup.add(
      createInstancedBatch(canopyGeo, autumnGoldMat, [
        { x: -2.4, y: 2.3, z: -8.6, sx: 1.25, sy: 1.05, sz: 1.1 },
        { x: 2.6, y: 2.5, z: -9.0, sx: 1.35, sy: 1.1, sz: 1.1 },
      ])
    );
    vistaGroup.add(
      createInstancedBatch(canopyGeo, autumnRedMat, [
        { x: -1.4, y: 1.9, z: -9.2, sx: 0.95, sy: 0.85, sz: 0.95 },
        { x: 1.6, y: 2.0, z: -8.4, sx: 0.9, sy: 0.82, sz: 0.9 },
      ])
    );
  } else if (cityId === 'kyoto_sakura') {
    // Traditional dark-cedar tiered teahouse eaves + blooming sakura canopies
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x4f3428, roughness: 0.8 });
    const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.68, metalness: 0.18 });
    const sakuraPinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.8 });
    const sakuraBlushMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.82 });

    // Tiered wooden teahouse pavilion
    for (let lv = 0; lv < 3; lv++) {
      const w = 3.2 - lv * 0.72;
      const y = 1.6 + lv * 1.45;
      const story = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.0, w * 0.72), cedarMat);
      story.position.set(0.3, y, -12.4);
      vistaGroup.add(story);

      const eave = new THREE.Mesh(new THREE.ConeGeometry(w * 0.88, 0.72, 4), tileRoofMat);
      eave.position.set(0.3, y + 0.76, -12.4);
      eave.rotation.y = Math.PI / 4;
      vistaGroup.add(eave);
    }
    // Warm shoji window glow
    const shoji = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), warmWinMat);
    shoji.position.set(0.3, 1.65, -11.2);
    vistaGroup.add(shoji);

    // Billowing pastel sakura tree blossoms framing left & right
    const blossomGeo = new THREE.SphereGeometry(1.0, 9, 7);
    vistaGroup.add(
      createInstancedBatch(blossomGeo, sakuraPinkMat, [
        { x: -2.6, y: 2.6, z: -8.2, sx: 1.4, sy: 1.1, sz: 1.1 },
        { x: 2.8, y: 2.8, z: -8.4, sx: 1.45, sy: 1.15, sz: 1.1 },
        { x: -1.5, y: 3.4, z: -8.6, sx: 1.0, sy: 0.85, sz: 0.9 },
      ])
    );
    vistaGroup.add(
      createInstancedBatch(blossomGeo, sakuraBlushMat, [
        { x: 1.7, y: 3.3, z: -8.5, sx: 1.05, sy: 0.9, sz: 0.9 },
        { x: -2.0, y: 1.9, z: -8.8, sx: 0.95, sy: 0.8, sz: 0.9 },
      ])
    );
  } else {
    // aurora_glasshouse: crystalline botanical glass conservatory dome + snowy pines + aurora curtain
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.45,
    });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.65 });
    const snowPineMat = new THREE.MeshStandardMaterial({ color: 0x5c809e, roughness: 0.86 });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      glassMat
    );
    dome.position.set(0, 1.1, -11.5);
    vistaGroup.add(dome);

    for (let r = 0; r < 3; r++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.055, 6, 20, Math.PI), ribMat);
      hoop.position.set(0, 1.1, -11.5);
      hoop.rotation.y = (r * Math.PI) / 3;
      vistaGroup.add(hoop);
    }

    // Warm conservatory core glow
    const coreLamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), warmWinMat);
    coreLamp.position.set(0, 1.9, -11.5);
    vistaGroup.add(coreLamp);

    // Snowy Nordic pines
    vistaGroup.add(
      createInstancedBatch(new THREE.ConeGeometry(0.95, 3.6, 6), snowPineMat, [
        { x: -3.6, y: 2.2, z: -9.8 },
        { x: -2.6, y: 1.9, z: -10.6, sx: 0.85, sy: 0.85, sz: 0.85 },
        { x: 3.6, y: 2.3, z: -9.8 },
        { x: 2.7, y: 2.0, z: -10.8, sx: 0.85, sy: 0.85, sz: 0.85 },
      ])
    );
  }

  // Animated translucent Aurora Ribbon outside the window for aurora_night OR aurora_glasshouse!
  if (weatherId === 'aurora_night' || cityId === 'aurora_glasshouse') {
    const auroraMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    auroraRibbon = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.8, 12, 1), auroraMat);
    auroraRibbon.position.set(0, 5.2, -16.2);
    vistaGroup.add(auroraRibbon);
  }

  group.add(vistaGroup);

  return {
    group,
    auroraRibbon,
    fairyBulbMat,
    teaLiquidMat,
    teaCupGroup,
    steamWisps,
    get glbCounterRoot() {
      return resultRef.glbCounterRoot;
    },
    get glbTeaCupPivot() {
      return resultRef.glbTeaCupPivot;
    },
    applyTeaHex: applyTeaHexToCounter,
    cancelGlbSwap: () => {
      counterSwap.cancel();
      resultRef.glbCounterRoot = null;
      resultRef.glbTeaCupPivot = null;
    },
  };
}

// ==================== STYLIZED 3D COUTURE DRESS MANNEQUIN (GLB HOT-SWAP) ====================

interface MannequinBuildResult {
  group: THREE.Group;
  dressPivot: THREE.Group;
  bodiceMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  tulleMat: THREE.MeshStandardMaterial;
  haloRing: THREE.Mesh | null;
  orbitStarsMesh: THREE.InstancedMesh | null;
  orbitAngles: Float32Array;
  orbitRadii: Float32Array;
  orbitHeights: Float32Array;
  glbGownPivot: PivotRestBinding | null;
  applyAccentHex: (accentHex: string, tier: number) => void;
  cancelGlbSwap: () => void;
}

function buildCoutureMannequin(
  accentHex: string,
  tier: number,
  isMobile: boolean
): MannequinBuildResult {
  const group = new THREE.Group();
  group.position.set(-1.38, 0, -0.32);

  if (isMobile) {
    const manContact = createContactShadowDisc(0.84, 0.34);
    manContact.position.set(0, 0.012, 0);
    group.add(manContact);
  }

  const mannequinFallbackGroup = new THREE.Group();
  group.add(mannequinFallbackGroup);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf7b,
    roughness: 0.24,
    metalness: 0.85,
    envMapIntensity: 1.25,
  });
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfff5f0, roughness: 0.38, metalness: 0.12 });

  // Gilded octagonal atelier display pedestal (fallback)
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.16, 12), pearlMat);
  pedBase.position.y = 0.08;
  pedBase.castShadow = !isMobile;
  pedBase.receiveShadow = true;
  mannequinFallbackGroup.add(pedBase);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.028, 8, 28), goldMat);
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.16;
  mannequinFallbackGroup.add(pedRing);

  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 8), goldMat);
  standStem.position.y = 0.56;
  mannequinFallbackGroup.add(standStem);

  // dressPivot carries procedural dress fallback AND persistent T6/T7 celestial aura & stars
  const dressPivot = new THREE.Group();
  dressPivot.position.y = 0.18;
  group.add(dressPivot);

  const fallbackDressMeshGroup = new THREE.Group();
  dressPivot.add(fallbackDressMeshGroup);

  const baseColor = new THREE.Color(accentHex || '#f472b6');
  const skirtColor = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.24);
  const tulleColor = baseColor.clone().lerp(new THREE.Color('#fef08a'), tier >= 7 ? 0.42 : 0.18);

  const bodiceMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: tier >= 6 ? 0.28 : 0.42,
    metalness: tier >= 6 ? 0.32 : 0.16,
  });
  const skirtMat = new THREE.MeshStandardMaterial({
    color: skirtColor,
    roughness: 0.46,
    metalness: tier >= 5 ? 0.22 : 0.08,
  });
  const tulleMat = new THREE.MeshStandardMaterial({
    color: tulleColor,
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: tier >= 7 ? 0.58 : 0.42,
  });

  // Sculpted couture dress-form fallback geometry
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.22, 10), pearlMat);
  neck.position.y = 1.98;
  fallbackDressMeshGroup.add(neck);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), goldMat);
  finial.position.y = 2.14;
  fallbackDressMeshGroup.add(finial);

  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.54, 14), bodiceMat);
  bodice.position.y = 1.62;
  fallbackDressMeshGroup.add(bodice);

  for (const sx of [-0.24, 0.24]) {
    const sleevePuff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), tulleMat);
    sleevePuff.position.set(sx, 1.82, 0);
    fallbackDressMeshGroup.add(sleevePuff);
  }

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 8, 18), goldMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.34;
  fallbackDressMeshGroup.add(sash);
  const brooch = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshBasicMaterial({ color: tier >= 7 ? 0xfef08a : 0xffffff })
  );
  brooch.position.set(0, 1.34, 0.2);
  fallbackDressMeshGroup.add(brooch);

  const upperSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.52, 16, 1, true), bodiceMat);
  upperSkirt.position.y = 1.08;
  fallbackDressMeshGroup.add(upperSkirt);

  const mainSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.64, 1.18, 18), skirtMat);
  mainSkirt.position.y = 0.74;
  fallbackDressMeshGroup.add(mainSkirt);

  const tulleOverskirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.72, 1.12, 16, 1, true), tulleMat);
  tulleOverskirt.position.y = 0.76;
  fallbackDressMeshGroup.add(tulleOverskirt);

  if (tier >= 4) {
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 6, 26), goldMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = 0.22;
    fallbackDressMeshGroup.add(hemRing);
  }

  // Persistent Tier 6+ Celestial Starlight Ribbon Halo + Tier 7 Orbiting Stars (stay visible around GLB gown!)
  let haloRing: THREE.Mesh | null = null;
  let orbitStarsMesh: THREE.InstancedMesh | null = null;
  const starCount = tier >= 7 ? 16 : tier >= 6 ? 8 : 0;
  const orbitAngles = new Float32Array(starCount);
  const orbitRadii = new Float32Array(starCount);
  const orbitHeights = new Float32Array(starCount);

  if (tier >= 6) {
    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.025, 8, 32),
      new THREE.MeshStandardMaterial({
        color: tier >= 7 ? 0xfef08a : 0xf9a8d4,
        emissive: tier >= 7 ? 0xfef08a : 0xf9a8d4,
        emissiveIntensity: 1.55,
        transparent: true,
        opacity: 0.82,
        toneMapped: false,
      })
    );
    haloRing.position.set(0, 1.62, -0.24);
    dressPivot.add(haloRing);
  }

  if (tier >= 7) {
    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.76, 2.25, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    aura.position.y = 1.15;
    dressPivot.add(aura);
  }

  if (starCount > 0) {
    const starGeo = new THREE.OctahedronGeometry(0.055, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: tier >= 7 ? 0xfef08a : 0xfbcfe8,
      emissive: tier >= 7 ? 0xfef08a : 0xfbcfe8,
      emissiveIntensity: 1.75,
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
    });
    orbitStarsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      orbitAngles[i] = (i / starCount) * Math.PI * 2;
      orbitRadii[i] = 0.62 + (i % 3) * 0.14;
      orbitHeights[i] = 0.42 + (i / starCount) * 1.65;
    }
    dressPivot.add(orbitStarsMesh);
  }

  // Progressive zero-white-screen GLB hot-swap for Blender ArchViz starlight_couture_mannequin.glb
  let liveAccentHex = accentHex || '#f472b6';
  let liveTier = tier;
  const mannequinGlbState: {
    root: THREE.Group | null;
    gownPivot: PivotRestBinding | null;
  } = {
    root: null,
    gownPivot: null,
  };

  const applyCoutureTint = (nextAccentHex: string, nextTier: number) => {
    liveAccentHex = nextAccentHex || '#f472b6';
    liveTier = nextTier;
    const base = new THREE.Color(liveAccentHex);
    const tulle = base.clone().lerp(new THREE.Color('#fef08a'), liveTier >= 7 ? 0.42 : 0.22);
    bodiceMat.color.copy(base);
    skirtMat.color.copy(base).lerp(new THREE.Color('#ffffff'), 0.24);
    tulleMat.color.copy(tulle);
    if (mannequinGlbState.root) {
      applyStarlightDressToGlb(mannequinGlbState.root, {
        outfitAccentHex: base.getHex(),
        secondaryAccentHex: tulle.getHex(),
        trimGoldHex: 0xf4cf7b,
        glowHex: liveTier >= 7 ? 0xfef08a : base.getHex(),
        shimmerIntensity: liveTier >= 6 ? 1.8 : 1.35,
      });
    }
  };

  const mannequinGlbHost = new THREE.Group();
  group.add(mannequinGlbHost);
  const mannequinSwap: GlbSwapHandle = mountGlbSwap(
    mannequinGlbHost,
    mannequinFallbackGroup,
    STARLIGHT_GLB_PATHS.mannequin,
    (instance) => {
      fallbackDressMeshGroup.visible = false;
      mannequinGlbState.root = instance.root;
      mannequinGlbState.gownPivot = capturePivotRest(
        instance.pivots['pivot_gown'] || instance.root
      );
      applyCoutureTint(liveAccentHex, liveTier);
    },
    {
      scale: 1.0,
      castShadow: !isMobile,
      receiveShadow: true,
      envMapIntensity: 0.82,
      isMobile,
      disposeFallbackOnSwap: true,
    }
  );

  return {
    group,
    dressPivot,
    bodiceMat,
    skirtMat,
    tulleMat,
    haloRing,
    orbitStarsMesh,
    orbitAngles,
    orbitRadii,
    orbitHeights,
    get glbGownPivot() {
      return mannequinGlbState.gownPivot;
    },
    applyAccentHex: applyCoutureTint,
    cancelGlbSwap: () => {
      mannequinSwap.cancel();
      mannequinGlbState.root = null;
      mannequinGlbState.gownPivot = null;
    },
  };
}

// ==================== ADORABLE 3D PET COMPANION (GLB HOT-SWAP + PIVOT RIG) ====================

interface PetGlbPivots {
  body: PivotRestBinding | null;
  head: PivotRestBinding | null;
  earL: PivotRestBinding | null;
  earR: PivotRestBinding | null;
  tail: PivotRestBinding | null;
}

interface PetBuildResult {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftEar: THREE.Object3D;
  rightEar: THREE.Object3D;
  tailPivot: THREE.Group;
  glbPivots: PetGlbPivots | null;
  cancelGlbSwap: () => void;
}

const PET_PALETTES: Record<
  PetSpecies,
  { body: number; secondary: number; earInner: number; nose: number; eye: number; cushion: number }
> = {
  ragdoll: { body: 0xfff8f0, secondary: 0x94a3b8, earInner: 0xf9a8d4, nose: 0xf472b6, eye: 0x38bdf8, cushion: 0xfbcfe8 },
  bunny: { body: 0xfffafb, secondary: 0xfde2e4, earInner: 0xf9a8d4, nose: 0xfb7185, eye: 0x3b2630, cushion: 0xe9d5ff },
  corgi: { body: 0xe8a256, secondary: 0xfff7ed, earInner: 0xfdba74, nose: 0x2b1d17, eye: 0x241914, cushion: 0xfef3c7 },
  shiba: { body: 0xd98a47, secondary: 0xfffbeb, earInner: 0xfed7aa, nose: 0x1f1714, eye: 0x1c1412, cushion: 0xd1fae5 },
  calico: { body: 0xfff8ef, secondary: 0xd97746, earInner: 0xf9a8d4, nose: 0xf472b6, eye: 0x10b981, cushion: 0xfde68a },
  owl: { body: 0xf8fafc, secondary: 0xcbd5e1, earInner: 0xe2e8f0, nose: 0xf59e0b, eye: 0xf59e0b, cushion: 0xc7d2fe },
  fox: { body: 0xea7a3c, secondary: 0xfff7ed, earInner: 0x33221a, nose: 0x231712, eye: 0x291c15, cushion: 0xfed7aa },
  pony: { body: 0xf3e8ff, secondary: 0xf9a8d4, earInner: 0xfbcfe8, nose: 0xf472b6, eye: 0x6366f1, cushion: 0xbae6fd },
};

function tintPetCompanionGlb(
  root: THREE.Object3D,
  pal: { body: number; secondary: number; earInner: number; eye: number }
): void {
  const coatColor = new THREE.Color(pal.body);
  const accentCollarColor = new THREE.Color(pal.earInner);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nameLower = (mesh.name || '').toLowerCase();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;
      const slot = std.userData?.__canonicalSlot as string | undefined;
      if (slot === GLB_MATERIAL_SLOTS.GLASS || std.userData?.__preserveGlass) continue;
      if (slot === GLB_MATERIAL_SLOTS.ACCENT) {
        std.color.setHex(0xf4cf7b);
        std.metalness = 0.9;
        std.roughness = 0.2;
        std.needsUpdate = true;
        continue;
      }
      if (slot === GLB_MATERIAL_SLOTS.FABRIC_SKIN) {
        if (nameLower.includes('collar') || nameLower.includes('bow') || nameLower.includes('ribbon')) {
          std.color.copy(accentCollarColor);
        } else if (nameLower.includes('inner')) {
          std.color.setHex(pal.earInner);
        } else {
          std.color.copy(coatColor);
        }
        std.roughness = 0.72;
        std.metalness = 0.04;
        std.needsUpdate = true;
      }
    }
  });
}

function buildCutePet3D(petId: string | undefined, isMobile: boolean): PetBuildResult {
  const species = resolvePetSpecies(petId);
  const pal = PET_PALETTES[species];
  const group = new THREE.Group();
  group.position.set(0.02, 0.03, 1.02);

  if (isMobile) {
    const petContact = createContactShadowDisc(0.72, 0.34);
    petContact.position.set(0, 0.008, 0);
    group.add(petContact);
  }

  // Plush round velvet cushion with golden cord piping
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.16, 20),
    new THREE.MeshStandardMaterial({ color: pal.cushion, roughness: 0.86 })
  );
  cushion.position.y = 0.08;
  cushion.castShadow = !isMobile;
  cushion.receiveShadow = true;
  group.add(cushion);
  const piping = new THREE.Mesh(
    new THREE.TorusGeometry(0.57, 0.024, 7, 24),
    new THREE.MeshStandardMaterial({ color: 0xf5d078, roughness: 0.26, metalness: 0.82, envMapIntensity: 1.25 })
  );
  piping.rotation.x = Math.PI / 2;
  piping.position.y = 0.15;
  group.add(piping);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.16;
  group.add(bodyPivot);

  const petFallbackGroup = new THREE.Group();
  bodyPivot.add(petFallbackGroup);

  const furMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.76 });
  const secMat = new THREE.MeshStandardMaterial({ color: pal.secondary, roughness: 0.74 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: pal.earInner, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: pal.eye, roughness: 0.12, metalness: 0.25 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: pal.nose, roughness: 0.35 });

  // Plump seated plush body (fallback)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), furMat);
  torso.scale.set(1.04, 0.96, 1.12);
  torso.position.y = 0.28;
  petFallbackGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), secMat);
  belly.scale.set(0.9, 0.9, 0.65);
  belly.position.set(0, 0.26, 0.23);
  petFallbackGroup.add(belly);

  const pawGeo = new THREE.SphereGeometry(0.085, 10, 8);
  for (const sx of [-0.15, 0.15]) {
    const paw = new THREE.Mesh(pawGeo, species === 'fox' ? innerEarMat : secMat);
    if (species === 'owl') {
      paw.scale.set(0.75, 1.65, 1.25);
      paw.position.set(sx * 1.9, 0.32, 0.04);
      paw.rotation.z = sx > 0 ? -0.3 : 0.3;
    } else {
      paw.scale.set(0.95, 0.72, 1.15);
      paw.position.set(sx, 0.08, 0.24);
    }
    petFallbackGroup.add(paw);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0.06);
  petFallbackGroup.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), furMat);
  head.scale.set(1.08, 0.96, 1.0);
  headPivot.add(head);

  if (species === 'calico') {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), secMat);
    patch.position.set(0.15, 0.16, 0.12);
    headPivot.add(patch);
  } else if (species === 'pony') {
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.22, metalness: 0.72 })
    );
    horn.position.set(0, 0.36, 0.1);
    horn.rotation.x = 0.24;
    headPivot.add(horn);
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), secMat);
    mane.scale.set(0.85, 1.0, 1.3);
    mane.position.set(0, 0.22, -0.14);
    headPivot.add(mane);
  }

  const eyeGeo = new THREE.SphereGeometry(0.056, 10, 8);
  const glintGeo = new THREE.SphereGeometry(0.021, 7, 6);
  const blushGeo = new THREE.SphereGeometry(0.055, 8, 6);

  for (const sx of [-0.125, 0.125]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx, 0.03, 0.265);
    headPivot.add(eye);

    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(sx + 0.018, 0.052, 0.312);
    headPivot.add(glint);

    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.scale.set(1.25, 0.65, 0.4);
    blush.position.set(sx * 1.48, -0.04, 0.255);
    headPivot.add(blush);
  }

  const nose = new THREE.Mesh(
    species === 'owl' ? new THREE.ConeGeometry(0.045, 0.1, 6) : new THREE.SphereGeometry(0.035, 8, 6),
    noseMat
  );
  nose.position.set(0, -0.025, 0.305);
  if (species === 'owl') nose.rotation.x = Math.PI * 0.52;
  headPivot.add(nose);

  const leftEar = new THREE.Group();
  const rightEar = new THREE.Group();
  if (species === 'bunny') {
    leftEar.position.set(-0.22, 0.16, 0.02);
    rightEar.position.set(0.22, 0.16, 0.02);
    const lopGeo = new THREE.SphereGeometry(0.11, 10, 8);
    for (const [earGrp, sign] of [
      [leftEar, -1],
      [rightEar, 1],
    ] as const) {
      const ear = new THREE.Mesh(lopGeo, furMat);
      ear.scale.set(0.68, 2.35, 0.55);
      ear.position.set(sign * 0.07, -0.17, 0);
      ear.rotation.z = sign * -0.26;
      earGrp.add(ear);
    }
  } else {
    const earH = species === 'corgi' || species === 'fox' ? 0.28 : species === 'owl' ? 0.14 : 0.22;
    const earR = species === 'corgi' ? 0.11 : 0.095;
    leftEar.position.set(-0.18, 0.24, 0.0);
    rightEar.position.set(0.18, 0.24, 0.0);
    const earGeo = new THREE.ConeGeometry(earR, earH, 8);
    const inGeo = new THREE.ConeGeometry(earR * 0.56, earH * 0.68, 7);
    const outerMat = species === 'ragdoll' ? secMat : furMat;
    for (const [earGrp, sign] of [
      [leftEar, -1],
      [rightEar, 1],
    ] as const) {
      const outer = new THREE.Mesh(earGeo, outerMat);
      outer.position.y = earH * 0.42;
      outer.rotation.z = sign * -0.24;
      earGrp.add(outer);
      const inner = new THREE.Mesh(inGeo, innerEarMat);
      inner.position.set(0, earH * 0.38, 0.028);
      inner.rotation.z = sign * -0.24;
      earGrp.add(inner);
    }
  }
  headPivot.add(leftEar);
  headPivot.add(rightEar);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.2, -0.32);
  petFallbackGroup.add(tailPivot);

  if (species === 'bunny' || species === 'corgi') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), secMat);
    puff.position.set(0, 0.02, -0.06);
    tailPivot.add(puff);
  } else if (species === 'shiba') {
    const donutTail = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 7, 14), furMat);
    donutTail.position.set(0, 0.12, -0.04);
    donutTail.rotation.y = Math.PI / 2;
    tailPivot.add(donutTail);
  } else {
    const tailLen = species === 'fox' ? 0.48 : 0.36;
    const tailMesh = new THREE.Mesh(
      new THREE.SphereGeometry(species === 'fox' ? 0.14 : 0.09, 10, 8),
      species === 'pony' ? secMat : furMat
    );
    tailMesh.scale.set(0.85, 0.85, tailLen / 0.18);
    tailMesh.position.set(0, 0.14, -tailLen * 0.42);
    tailMesh.rotation.x = 0.55;
    tailPivot.add(tailMesh);
    if (species === 'fox') {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 7), secMat);
      tip.position.set(0, 0.26, -tailLen * 0.85);
      tailPivot.add(tip);
    }
  }

  // Progressive zero-white-screen GLB hot-swap for Blender sculpted starlight_pet_companion.glb
  const petGlbState: { pivots: PetGlbPivots | null } = { pivots: null };
  const petGlbHost = new THREE.Group();
  bodyPivot.add(petGlbHost);
  const petSwap: GlbSwapHandle = mountGlbSwap(
    petGlbHost,
    petFallbackGroup,
    STARLIGHT_GLB_PATHS.pet,
    (instance) => {
      tintPetCompanionGlb(instance.root, pal);
      petGlbState.pivots = {
        body: capturePivotRest(instance.pivots['pivot_body']),
        head: capturePivotRest(instance.pivots['pivot_head']),
        earL: capturePivotRest(instance.pivots['pivot_ear_l']),
        earR: capturePivotRest(instance.pivots['pivot_ear_r']),
        tail: capturePivotRest(instance.pivots['pivot_tail']),
      };
    },
    {
      scale: 0.96,
      castShadow: !isMobile,
      receiveShadow: true,
      envMapIntensity: 0.78,
      isMobile,
      disposeFallbackOnSwap: true,
    }
  );

  return {
    group,
    bodyPivot,
    headPivot,
    leftEar,
    rightEar,
    tailPivot,
    get glbPivots() {
      return petGlbState.pivots;
    },
    cancelGlbSwap: () => {
      petSwap.cancel();
      petGlbState.pivots = null;
    },
  };
}

// ==================== ZERO-GC WEATHER & CELEBRATION SPARKLE POOLS ====================

interface StarlightWeatherParticles {
  group: THREE.Group;
  update: (dt: number, timeSec: number) => void;
}

function createStarlightWeatherParticles(
  weatherId: StarlightWeatherId,
  isMobile: boolean,
  sparkleTex: THREE.CanvasTexture
): StarlightWeatherParticles {
  const group = new THREE.Group();
  const pal = WEATHER_PALETTES[weatherId];
  const cap = isMobile ? 160 : 320;
  const count =
    weatherId === 'warm_sun' || weatherId === 'golden_sunset'
      ? Math.min(cap, isMobile ? 75 : 150)
      : Math.min(cap, isMobile ? 150 : 300);

  const rng = createRng(weatherId.length * 733 + 19);

  if (weatherId === 'sakura_rain') {
    // 3D Tumbling Pastel Cherry Blossom Petals via single InstancedMesh (1 draw call, zero GC!)
    const petalGeo = new THREE.CircleGeometry(0.065, 5);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const inst = new THREE.InstancedMesh(petalGeo, petalMat, count);
    const px = new Float32Array(count);
    const py = new Float32Array(count);
    const pz = new Float32Array(count);
    const spd = new Float32Array(count);
    const ph = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      px[i] = (rng() - 0.5) * 11;
      py[i] = 0.4 + rng() * 6.5;
      pz[i] = -10.5 + rng() * 12.2;
      spd[i] = 0.55 + rng() * 0.65;
      ph[i] = rng() * Math.PI * 2;
    }
    group.add(inst);

    // Pre-allocated single reusable Object3D for zero-GC matrix updates!
    const dummy = new THREE.Object3D();
    const update = (dt: number, timeSec: number): void => {
      for (let i = 0; i < count; i++) {
        const phase = ph[i];
        let x = px[i] + (-0.42 + Math.sin(timeSec * 1.4 + phase) * 0.48) * dt;
        let y = py[i] - spd[i] * dt;
        const z = pz[i];
        if (y < 0.2) {
          y = 6.8;
          x = (x + 5.5) % 11 - 5.5;
        }
        if (x < -5.8) x += 11.6;
        else if (x > 5.8) x -= 11.6;
        px[i] = x;
        py[i] = y;

        dummy.position.set(x, y, z);
        dummy.rotation.set(timeSec * 1.6 + phase, timeSec * 1.1 + phase * 0.7, Math.sin(timeSec + phase));
        dummy.scale.set(1, 0.68, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };
    return { group, update };
  }

  // Soft Glowing Points (snowflakes / sunlit motes / aurora fireflies)
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    positions[idx] = (rng() - 0.5) * 11.5;
    positions[idx + 1] = 0.35 + rng() * 6.4;
    positions[idx + 2] = -10.5 + rng() * 12.2;
    speeds[i] = weatherId === 'gentle_snow' ? 0.65 + rng() * 0.85 : 0.16 + rng() * 0.25;
    phases[i] = rng() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);

  const mat = new THREE.PointsMaterial({
    color: pal.particleColor,
    map: sparkleTex,
    size: weatherId === 'gentle_snow' ? 0.18 : 0.22,
    transparent: true,
    opacity: weatherId === 'aurora_night' ? 0.85 : 0.76,
    blending: weatherId === 'gentle_snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);

  const isSnow = weatherId === 'gentle_snow';
  const update = (dt: number, timeSec: number): void => {
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const ph = phases[i];
      const sp = speeds[i];
      let x = positions[idx];
      let y = positions[idx + 1];
      let z = positions[idx + 2];

      if (isSnow) {
        x += (-0.28 + Math.sin(timeSec * 1.15 + ph) * 0.36) * dt;
        y -= sp * dt;
        if (y < 0.25) y = 6.7;
      } else {
        x += Math.sin(timeSec * 0.6 + ph) * 0.18 * dt;
        y += Math.cos(timeSec * 0.75 + ph) * sp * dt;
        z += Math.sin(timeSec * 0.45 + ph * 1.4) * 0.12 * dt;
        if (y < 0.35) y = 6.4;
        else if (y > 6.7) y = 0.45;
      }
      if (x < -5.8) x += 11.6;
      else if (x > 5.8) x -= 11.6;

      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
    }
    posAttr.needsUpdate = true;
  };

  return { group, update };
}

// ==================== REACT COMPONENT ====================

interface LiveSceneRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  skyHandle: PhotorealSkyHandle;
  composer: PhotorealComposerHandle;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  interiorLamp: THREE.PointLight;
  sharedSparkleTex: THREE.CanvasTexture;
  protectedTexSet: Set<THREE.Texture>;
  env: CaféEnvBuildResult | null;
  mannequin: MannequinBuildResult | null;
  pet: PetBuildResult | null;
  weatherFx: StarlightWeatherParticles | null;
  isMobile: boolean;
  triggerCelebrate: () => void;
}

export function StarlightScene3D({
  cityId,
  weatherId,
  outfitAccentHex = '#f472b6',
  outfitTier = 3,
  petId = 'pet-ragdoll',
  activeTeaHex = '#f5b895',
  celebrateTick = 0,
  className = '',
}: StarlightScene3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<LiveSceneRig | null>(null);
  const activeTeaHexRef = useRef(activeTeaHex);

  const initialPropsRef = useRef({
    cityId,
    weatherId,
    outfitAccentHex,
    outfitTier,
    petId,
    activeTeaHex,
  });

  // 1. Mount Unreal ArchViz WebGLRenderer, Sky PMREM IBL, Composer & 60fps Loop ONCE
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(host.clientWidth || 360, 240);
    const height = Math.max(host.clientHeight || 360, 220);

    // Strict #76 mobile WebGL & WeChat WebView performance detection
    const isTouchDevice =
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 900;
    const isLowEndMobile =
      isTouchDevice &&
      ((navigator.hardwareConcurrency || 4) <= 4 || (window.devicePixelRatio || 1) >= 3);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isLowEndMobile,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      host.innerHTML =
        '<div class="starlight-scene-fallback" style="width:100%;height:100%;background:linear-gradient(180deg,#2d2654 0%,#68497d 52%,#f4c6d7 100%);display:flex;align-items:center;justify-content:center;color:#fff7fb;font-weight:600;letter-spacing:0.04em;">星穹手账 · 梦想咖啡与时尚学院</div>';
      return;
    }

    configurePhotorealRenderer(renderer, isTouchDevice, { exposure: 0.94 });
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Preload all 3 Starlight ArchViz Blender GLBs immediately in parallel
    preloadGlbTemplates([
      STARLIGHT_GLB_PATHS.counter,
      STARLIGHT_GLB_PATHS.mannequin,
      STARLIGHT_GLB_PATHS.pet,
    ]);

    // Physical Atmospheric Sky + Studio Softbox PMREM IBL (calibrated 0.42 for warm creamy ArchViz contrast!)
    const initSkyHandle = buildPhotorealSkyAndIBL(scene, renderer, {
      preset: resolveStarlightSkyPreset(initialPropsRef.current.weatherId),
      addSkyMeshToScene: false,
      environmentIntensity: 0.42,
    });
    renderer.toneMappingExposure = 0.94;

    const initAspect = width / height;
    const camera = new THREE.PerspectiveCamera(initAspect < 0.92 ? 56 : 46, initAspect, 0.1, 60);
    camera.position.set(0, 1.95, initAspect < 0.92 ? 5.15 : 4.35);
    camera.lookAt(0, 1.32, -0.4);

    // Desktop ultra-restrained warm café Bloom (threshold 1.85 -> 0 blowout on ivory/marble!); mobile direct 60fps
    const composer = createPhotorealComposer(
      renderer,
      scene,
      camera,
      width,
      height,
      isTouchDevice,
      { threshold: 1.85, strength: 0.1, radius: 0.22 }
    );

    // Calibrated 3-point + warm interior café lamp (desktop PCFSoftShadowMap, mobile 0 shadow cost)
    const initPal = WEATHER_PALETTES[initialPropsRef.current.weatherId] || WEATHER_PALETTES.warm_sun;
    scene.fog = new THREE.FogExp2(initPal.fogHex, initPal.fogDensity);
    scene.background = new THREE.Color(initPal.fogHex);

    const hemiLight = new THREE.HemisphereLight(
      initPal.hemiSky,
      initPal.hemiGround,
      initPal.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initPal.sunHex, initPal.sunIntensity);
    sunLight.position.set(initPal.sunPos[0], initPal.sunPos[1], initPal.sunPos[2]);
    configureDirectionalShadow(sunLight, isTouchDevice, 7.5, 1024);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(initPal.rimHex, initPal.rimIntensity);
    rimLight.position.set(-4, 4.5, 4);
    scene.add(rimLight);

    const interiorLamp = new THREE.PointLight(0xffdfba, initPal.interiorWarmIntensity, 10, 1.6);
    interiorLamp.position.set(0.3, 3.1, 1.2);
    scene.add(interiorLamp);

    const sharedSparkleTex = createSparkleSpriteTexture(64);
    const protectedTexSet = new Set<THREE.Texture>([sharedSparkleTex]);

    // Pre-allocated Zero-GC Celebration Confetti Sparkle Pool (24 rising pastel stars!)
    const celebCount = 24;
    const celebPos = new Float32Array(celebCount * 3);
    const celebVel = new Float32Array(celebCount * 3);
    const celebLife = new Float32Array(celebCount);
    const celebGeo = new THREE.BufferGeometry();
    const celebPosAttr = new THREE.BufferAttribute(celebPos, 3);
    celebGeo.setAttribute('position', celebPosAttr);
    const celebMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      map: sharedSparkleTex,
      size: 0.28,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const celebPoints = new THREE.Points(celebGeo, celebMat);
    celebPoints.frustumCulled = false;
    scene.add(celebPoints);

    let celebrateTimer = 0;
    let celebRngState = 9001;
    const triggerCelebrate = (): void => {
      celebrateTimer = 1.45;
      for (let i = 0; i < celebCount; i++) {
        celebRngState = (Math.imul(celebRngState, 1664525) + 1013904223) >>> 0;
        const r1 = (celebRngState & 0xffff) / 65535;
        celebRngState = (Math.imul(celebRngState, 1664525) + 1013904223) >>> 0;
        const r2 = (celebRngState & 0xffff) / 65535;
        const ang = r1 * Math.PI * 2;
        const spd = 0.8 + r2 * 1.4;
        const idx = i * 3;
        celebPos[idx] = 0.02 + Math.cos(ang) * 0.22;
        celebPos[idx + 1] = 0.72;
        celebPos[idx + 2] = 1.02 + Math.sin(ang) * 0.22;
        celebVel[idx] = Math.cos(ang) * spd;
        celebVel[idx + 1] = 1.9 + r2 * 1.8;
        celebVel[idx + 2] = Math.sin(ang) * spd;
        celebLife[i] = 1.0;
      }
      celebPosAttr.needsUpdate = true;
      celebMat.opacity = 0.96;
    };

    // Build initial sub-scenes (zero-white-screen fallback + automatic Blender GLB hot-swap!)
    const initEnv = buildCafeAndCityVista(
      initialPropsRef.current.cityId,
      initialPropsRef.current.weatherId,
      initialPropsRef.current.activeTeaHex,
      isTouchDevice
    );
    scene.add(initEnv.group);

    const initMannequin = buildCoutureMannequin(
      initialPropsRef.current.outfitAccentHex,
      initialPropsRef.current.outfitTier,
      isTouchDevice
    );
    scene.add(initMannequin.group);

    const initPet = buildCutePet3D(initialPropsRef.current.petId, isTouchDevice);
    scene.add(initPet.group);

    const initWeatherFx = createStarlightWeatherParticles(
      initialPropsRef.current.weatherId,
      isTouchDevice,
      sharedSparkleTex
    );
    scene.add(initWeatherFx.group);

    const rig: LiveSceneRig = {
      scene,
      camera,
      renderer,
      skyHandle: initSkyHandle,
      composer,
      hemiLight,
      sunLight,
      rimLight,
      interiorLamp,
      sharedSparkleTex,
      protectedTexSet,
      env: initEnv,
      mannequin: initMannequin,
      pet: initPet,
      weatherFx: initWeatherFx,
      isMobile: isTouchDevice,
      triggerCelebrate,
    };
    rigRef.current = rig;

    // Gentle interactive pointer orbit + tap-to-pet joy!
    let targetYaw = 0;
    let currentYaw = 0;
    let dragActive = false;
    let dragStartX = 0;
    let dragMoved = false;

    const onPointerDown = (e: PointerEvent) => {
      dragActive = true;
      dragStartX = e.clientX;
      dragMoved = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return;
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 6) dragMoved = true;
      targetYaw = Math.max(-0.32, Math.min(0.32, targetYaw + dx * 0.0022));
      dragStartX = e.clientX;
    };
    const onPointerUp = () => {
      if (dragActive && !dragMoved) {
        triggerCelebrate();
        STARLIGHT_SFX.petChirp();
      }
      dragActive = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    // Responsive ResizeObserver
    let baseCamZ = initAspect < 0.92 ? 5.15 : 4.35;
    const handleResize = () => {
      const w = Math.max(host.clientWidth || 360, 240);
      const h = Math.max(host.clientHeight || 360, 220);
      const aspect = w / h;
      camera.fov = aspect < 0.92 ? 56 : 46;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      baseCamZ = aspect < 0.92 ? 5.15 : 4.35;
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(host);

    // Pre-allocated single dummy Object3D for T7 orbiting starlight stars (ZERO GC!)
    const starDummy = new THREE.Object3D();

    // True visibilitychange cancelAnimationFrame pause (#76 WeChat WebView battery guard!)
    let rafId = 0;
    let lastNow = performance.now();
    let elapsedSec = 0;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      const dt = Math.min(Math.max((now - lastNow) * 0.001, 0), 0.05);
      lastNow = now;
      elapsedSec += dt;

      // Smooth gentle camera breathing & spring-return parallax
      if (!dragActive) {
        targetYaw *= Math.max(0, 1 - dt * 1.4);
      }
      currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 6);
      const autoSway = Math.sin(elapsedSec * 0.42) * 0.055;
      const camYaw = currentYaw + autoSway;
      camera.position.set(
        Math.sin(camYaw) * baseCamZ,
        1.94 + Math.sin(elapsedSec * 0.85) * 0.035,
        Math.cos(camYaw) * baseCamZ
      );
      camera.lookAt(0, 1.3, -0.38);

      // 1. Update Weather Particles (ZERO GC!)
      if (rig.weatherFx) {
        rig.weatherFx.update(dt, elapsedSec);
      }

      // 2. Update Café Environment Animations (HDR fairy bulbs, rising milk-tea steam, GLB cup bounce)
      if (rig.env) {
        rig.env.fairyBulbMat.emissiveIntensity = 1.45 + Math.sin(elapsedSec * 2.6) * 0.42;
        if (rig.env.auroraRibbon) {
          rig.env.auroraRibbon.position.x = Math.sin(elapsedSec * 0.35) * 0.85;
          rig.env.auroraRibbon.rotation.z = Math.sin(elapsedSec * 0.28) * 0.05;
        }
        for (let s = 0; s < rig.env.steamWisps.length; s++) {
          const wisp = rig.env.steamWisps[s];
          const cyc = (elapsedSec * 0.42 + s * 0.33) % 1;
          wisp.position.y = 0.24 + cyc * 0.34;
          wisp.position.x = Math.sin(elapsedSec * 2.0 + s * 2.1) * 0.038;
          const sc = 0.65 + cyc * 0.7;
          wisp.scale.set(sc, sc, sc);
          (wisp.material as THREE.MeshBasicMaterial).opacity = Math.sin(cyc * Math.PI) * 0.16;
        }
        // Subtle celebratory cup bounce (fallback + GLB pivot_tea_cup)
        const cupBounce = celebrateTimer > 0 ? Math.abs(Math.sin(celebrateTimer * 10)) * 0.08 : 0;
        rig.env.teaCupGroup.position.y = 1.05 + cupBounce;
        if (rig.env.glbTeaCupPivot) {
          rig.env.glbTeaCupPivot.node.position.y =
            rig.env.glbTeaCupPivot.restPos.y + cupBounce;
        }
      }

      // 3. Update Couture Dress Display Mannequin (Fallback + GLB pivot_gown) + T7 Orbiting Stars
      if (rig.mannequin) {
        const dressSway = Math.sin(elapsedSec * 0.55) * 0.28;
        rig.mannequin.dressPivot.rotation.y = dressSway;
        if (rig.mannequin.glbGownPivot) {
          rig.mannequin.glbGownPivot.node.rotation.y =
            rig.mannequin.glbGownPivot.restRot.y + dressSway;
        }
        if (rig.mannequin.haloRing) {
          rig.mannequin.haloRing.rotation.z = elapsedSec * 0.42;
        }
        if (rig.mannequin.orbitStarsMesh) {
          const count = rig.mannequin.orbitAngles.length;
          for (let i = 0; i < count; i++) {
            const ang = rig.mannequin.orbitAngles[i] + elapsedSec * (0.7 + (i % 3) * 0.16);
            const rad = rig.mannequin.orbitRadii[i];
            const h = rig.mannequin.orbitHeights[i] + Math.sin(elapsedSec * 2.0 + i) * 0.08;
            starDummy.position.set(Math.cos(ang) * rad, h, Math.sin(ang) * rad);
            starDummy.rotation.set(elapsedSec * 1.4 + i, ang, 0);
            const pulse = 0.75 + 0.35 * Math.sin(elapsedSec * 3.6 + i * 1.3);
            starDummy.scale.set(pulse, pulse, pulse);
            starDummy.updateMatrix();
            rig.mannequin.orbitStarsMesh.setMatrixAt(i, starDummy.matrix);
          }
          rig.mannequin.orbitStarsMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // 4. Update Adorable Pet Idle & Celebrate Double-Hop Animation (Fallback + GLB Pivot Rig!)
      if (rig.pet) {
        const gp = rig.pet.glbPivots;
        if (celebrateTimer > 0) {
          celebrateTimer = Math.max(0, celebrateTimer - dt);
          const hop = Math.abs(Math.sin(celebrateTimer * 9.5)) * 0.34;
          const stretch = 1 + hop * 0.25;
          const headZ = Math.sin(celebrateTimer * 18) * 0.14;
          const tailY = Math.sin(celebrateTimer * 26) * 0.65;
          const earZ = Math.sin(celebrateTimer * 20) * 0.22;

          rig.pet.bodyPivot.position.y = 0.16 + hop;
          rig.pet.bodyPivot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
          rig.pet.headPivot.rotation.z = headZ;
          rig.pet.tailPivot.rotation.y = tailY;
          rig.pet.leftEar.rotation.z = earZ;
          rig.pet.rightEar.rotation.z = -earZ;

          if (gp) {
            if (gp.head) gp.head.node.rotation.z = gp.head.restRot.z + headZ;
            if (gp.tail) gp.tail.node.rotation.y = gp.tail.restRot.y + tailY;
            if (gp.earL) gp.earL.node.rotation.z = gp.earL.restRot.z + earZ;
            if (gp.earR) gp.earR.node.rotation.z = gp.earR.restRot.z - earZ;
          }
        } else {
          const breath = Math.sin(elapsedSec * 2.5) * 0.025;
          const headZ = Math.sin(elapsedSec * 1.15) * 0.075;
          const headY = Math.sin(elapsedSec * 0.72) * 0.12;
          const tailY = Math.sin(elapsedSec * 5.2) * 0.34;
          const twitch = Math.pow(Math.max(0, Math.sin(elapsedSec * 1.7)), 14) * 0.2;

          rig.pet.bodyPivot.position.y = 0.16;
          rig.pet.bodyPivot.scale.set(1 + breath, 1 - breath * 0.8, 1 + breath);
          rig.pet.headPivot.rotation.z = headZ;
          rig.pet.headPivot.rotation.y = headY;
          rig.pet.tailPivot.rotation.y = tailY;
          rig.pet.leftEar.rotation.z = twitch;
          rig.pet.rightEar.rotation.z = -twitch * 0.6;

          if (gp) {
            if (gp.head) {
              gp.head.node.rotation.z = gp.head.restRot.z + headZ;
              gp.head.node.rotation.y = gp.head.restRot.y + headY;
            }
            if (gp.tail) gp.tail.node.rotation.y = gp.tail.restRot.y + tailY;
            if (gp.earL) gp.earL.node.rotation.z = gp.earL.restRot.z + twitch;
            if (gp.earR) gp.earR.node.rotation.z = gp.earR.restRot.z - twitch * 0.6;
          }
        }
      }

      // 5. Update Zero-GC Celebration Sparkle Burst Pool
      if (celebMat.opacity > 0.005) {
        let maxLife = 0;
        for (let i = 0; i < celebCount; i++) {
          if (celebLife[i] <= 0) continue;
          celebLife[i] = Math.max(0, celebLife[i] - dt * 0.88);
          if (celebLife[i] > maxLife) maxLife = celebLife[i];
          const idx = i * 3;
          celebPos[idx] += celebVel[idx] * dt;
          celebPos[idx + 1] += celebVel[idx + 1] * dt;
          celebPos[idx + 2] += celebVel[idx + 2] * dt;
          celebVel[idx + 1] -= 3.6 * dt;
        }
        celebPosAttr.needsUpdate = true;
        celebMat.opacity = maxLife * 0.95;
      }

      rig.composer.render();
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!document.hidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      ro?.disconnect();

      if (rig.env) {
        rig.env.cancelGlbSwap();
        scene.remove(rig.env.group);
        disposeObjectTree(rig.env.group, protectedTexSet);
      }
      if (rig.mannequin) {
        rig.mannequin.cancelGlbSwap();
        scene.remove(rig.mannequin.group);
        disposeObjectTree(rig.mannequin.group, protectedTexSet);
      }
      if (rig.pet) {
        rig.pet.cancelGlbSwap();
        scene.remove(rig.pet.group);
        disposeObjectTree(rig.pet.group, protectedTexSet);
      }
      if (rig.weatherFx) {
        scene.remove(rig.weatherFx.group);
        disposeObjectTree(rig.weatherFx.group, protectedTexSet);
      }

      scene.remove(celebPoints);
      celebGeo.dispose();
      celebMat.dispose();
      sharedSparkleTex.dispose();
      rig.composer.dispose();
      rig.skyHandle.dispose();
      renderer.dispose();
      if (host.contains(dom)) {
        host.removeChild(dom);
      }
      rigRef.current = null;
    };
  }, []);

  // 2. Live City & Weather Swap (re-bakes PMREM IBL cleanly & disposes swapped sub-groups)
  const lastCityWeatherRef = useRef(`${cityId}:${weatherId}`);
  useEffect(() => {
    const key = `${cityId}:${weatherId}`;
    if (key === lastCityWeatherRef.current) return;
    lastCityWeatherRef.current = key;

    const rig = rigRef.current;
    if (!rig) return;

    // Re-bake physical Atmospheric Sky PMREM IBL for new mood (cafe / sunset / night)
    rig.skyHandle.dispose();
    rig.skyHandle = buildPhotorealSkyAndIBL(rig.scene, rig.renderer, {
      preset: resolveStarlightSkyPreset(weatherId),
      addSkyMeshToScene: false,
      environmentIntensity: 0.42,
    });
    rig.renderer.toneMappingExposure = 0.94;

    const pal = WEATHER_PALETTES[weatherId] || WEATHER_PALETTES.warm_sun;
    rig.scene.fog = new THREE.FogExp2(pal.fogHex, pal.fogDensity);
    rig.scene.background = new THREE.Color(pal.fogHex);
    rig.hemiLight.color.set(pal.hemiSky);
    rig.hemiLight.groundColor.set(pal.hemiGround);
    rig.hemiLight.intensity = pal.hemiIntensity;
    rig.sunLight.color.set(pal.sunHex);
    rig.sunLight.intensity = pal.sunIntensity;
    rig.sunLight.position.set(pal.sunPos[0], pal.sunPos[1], pal.sunPos[2]);
    rig.rimLight.color.set(pal.rimHex);
    rig.rimLight.intensity = pal.rimIntensity;
    rig.interiorLamp.intensity = pal.interiorWarmIntensity;

    if (rig.env) {
      rig.env.cancelGlbSwap();
      rig.scene.remove(rig.env.group);
      disposeObjectTree(rig.env.group, rig.protectedTexSet);
    }
    rig.env = buildCafeAndCityVista(cityId, weatherId, activeTeaHexRef.current, rig.isMobile);
    rig.scene.add(rig.env.group);

    if (rig.weatherFx) {
      rig.scene.remove(rig.weatherFx.group);
      disposeObjectTree(rig.weatherFx.group, rig.protectedTexSet);
    }
    rig.weatherFx = createStarlightWeatherParticles(weatherId, rig.isMobile, rig.sharedSparkleTex);
    rig.scene.add(rig.weatherFx.group);
  }, [cityId, weatherId]);

  // 3. Live Milk-Tea Cup Liquid Tint (updates BOTH fallback & GLB mat_tea_liquid!)
  useEffect(() => {
    activeTeaHexRef.current = activeTeaHex;
    const rig = rigRef.current;
    if (rig?.env && activeTeaHex) {
      rig.env.applyTeaHex(activeTeaHex);
    }
  }, [activeTeaHex]);

  // 4. Live Couture Dress Accent & Tier Swap (updates BOTH fallback & GLB applyStarlightDressToGlb!)
  const lastTierRef = useRef(outfitTier);
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    if (outfitTier !== lastTierRef.current || !rig.mannequin) {
      lastTierRef.current = outfitTier;
      if (rig.mannequin) {
        rig.mannequin.cancelGlbSwap();
        rig.scene.remove(rig.mannequin.group);
        disposeObjectTree(rig.mannequin.group, rig.protectedTexSet);
      }
      rig.mannequin = buildCoutureMannequin(outfitAccentHex, outfitTier, rig.isMobile);
      rig.scene.add(rig.mannequin.group);
    } else {
      rig.mannequin.applyAccentHex(outfitAccentHex, outfitTier);
    }
  }, [outfitAccentHex, outfitTier]);

  // 5. Live Pet Companion Swap (cancels GLB swap, disposes cleanly, spawns new species!)
  const lastPetRef = useRef(petId);
  useEffect(() => {
    if (petId === lastPetRef.current) return;
    lastPetRef.current = petId;
    const rig = rigRef.current;
    if (!rig) return;
    if (rig.pet) {
      rig.pet.cancelGlbSwap();
      rig.scene.remove(rig.pet.group);
      disposeObjectTree(rig.pet.group, rig.protectedTexSet);
    }
    rig.pet = buildCutePet3D(petId, rig.isMobile);
    rig.scene.add(rig.pet.group);
    rig.triggerCelebrate();
  }, [petId]);

  // 6. Celebration Jump & Sparkle Trigger on celebrateTick!
  const lastCelebrateRef = useRef(celebrateTick);
  useEffect(() => {
    if (celebrateTick !== lastCelebrateRef.current) {
      lastCelebrateRef.current = celebrateTick;
      rigRef.current?.triggerCelebrate();
    }
  }, [celebrateTick]);

  return (
    <div
      ref={hostRef}
      className={`starlight-scene-3d ${className}`.trim()}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
        contain: 'layout paint style',
      }}
      aria-label="星穹手账 · 梦想咖啡与时尚学院 3D 梦幻茶室与萌宠舞台"
    />
  );
}

export default StarlightScene3D;
