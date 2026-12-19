import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { StarlightCityId, StarlightWeatherId } from './starlightCatalog';
import { STARLIGHT_SFX } from './starlightSound';

// ============================================================================
// 《星穹手账 · STARLIGHT ATELIER》 60FPS 3D DREAM CAFÉ, COUTURE & PET STAGE
// 100% Original IP · Zero Network Downloads · Zero-GC Loop · Full WebGL Dispose
// ============================================================================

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

/** Recursively dispose every geometry, material, InstancedMesh, and texture inside a group */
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
      if (obj.geometry) geos.add(obj.geometry);
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < matList.length; i++) {
        const m = matList[i];
        if (!m) continue;
        mats.add(m);
        const std = m as Partial<THREE.MeshStandardMaterial>;
        const slots: Array<THREE.Texture | null | undefined> = [
          std.map,
          std.bumpMap,
          std.roughnessMap,
          std.emissiveMap,
          std.alphaMap,
        ];
        for (let s = 0; s < slots.length; s++) {
          const t = slots[s];
          if (t && (!protectedTextures || !protectedTextures.has(t))) {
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
      grad.addColorStop(0.0, '#6a97db');
      grad.addColorStop(0.36, '#a9c8f0');
      grad.addColorStop(0.56, '#ffe0c4');
      grad.addColorStop(0.75, '#f8d3c5');
      grad.addColorStop(1.0, '#d9b5b8');
    } else if (weatherId === 'sakura_rain') {
      grad.addColorStop(0.0, '#6e659e');
      grad.addColorStop(0.34, '#b89ec9');
      grad.addColorStop(0.56, '#f7cde0');
      grad.addColorStop(0.76, '#e5b8d0');
      grad.addColorStop(1.0, '#9e88ab');
    } else if (weatherId === 'golden_sunset') {
      grad.addColorStop(0.0, '#2a224d');
      grad.addColorStop(0.28, '#6e4577');
      grad.addColorStop(0.47, '#d9768e');
      grad.addColorStop(0.58, '#ffb978');
      grad.addColorStop(0.76, '#d98a6c');
      grad.addColorStop(1.0, '#4a304d');
    } else if (weatherId === 'aurora_night') {
      grad.addColorStop(0.0, '#0f1029');
      grad.addColorStop(0.32, '#1d1c45');
      grad.addColorStop(0.55, '#342c61');
      grad.addColorStop(0.75, '#241e45');
      grad.addColorStop(1.0, '#121026');
    } else {
      // gentle_snow
      grad.addColorStop(0.0, '#44608c');
      grad.addColorStop(0.36, '#84a3cc');
      grad.addColorStop(0.56, '#d2e2f7');
      grad.addColorStop(0.76, '#b8cde8');
      grad.addColorStop(1.0, '#6c84a8');
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Dreamy sky phenomena aligned facing the arched café window (-Z -> center of texture)
    const cx = width * 0.5;
    if (weatherId === 'warm_sun' || weatherId === 'golden_sunset') {
      const sy = weatherId === 'warm_sun' ? height * 0.34 : height * 0.45;
      const halo = ctx.createRadialGradient(cx + width * 0.06, sy, 2, cx + width * 0.06, sy, width * 0.22);
      halo.addColorStop(0, 'rgba(255, 252, 236, 0.96)');
      halo.addColorStop(0.24, weatherId === 'warm_sun' ? 'rgba(255, 234, 194, 0.55)' : 'rgba(255, 185, 128, 0.72)');
      halo.addColorStop(1, 'rgba(255, 210, 165, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height * 0.7);
    }

    if (weatherId === 'aurora_night') {
      // Twinkling pastel stars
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
      // Ethereal emerald-lavender-rose aurora ribbons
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

      // Luminous crescent moon
      const mx = cx + width * 0.09;
      const my = height * 0.28;
      const mGlow = ctx.createRadialGradient(mx, my, 2, mx, my, width * 0.09);
      mGlow.addColorStop(0, 'rgba(255, 248, 224, 0.98)');
      mGlow.addColorStop(0.28, 'rgba(253, 230, 180, 0.42)');
      mGlow.addColorStop(1, 'rgba(253, 230, 180, 0)');
      ctx.fillStyle = mGlow;
      ctx.fillRect(0, 0, width, height * 0.56);
    } else {
      // Soft cotton clouds for daytime/sunset/sakura/snow skies
      for (let i = 0; i < 12; i++) {
        const px = rng() * width;
        const py = height * (0.18 + rng() * 0.26);
        const pr = width * (0.06 + rng() * 0.09);
        const cg = ctx.createRadialGradient(px, py, 2, px, py, pr);
        cg.addColorStop(
          0,
          weatherId === 'golden_sunset' ? 'rgba(255, 214, 186, 0.32)' : 'rgba(255, 252, 255, 0.28)'
        );
        cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cg;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1.5, 0.42);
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

function createParquetWoodTexture(cityId: StarlightCityId, size: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  if (ctx) {
    const baseHex =
      cityId === 'kyoto_sakura'
        ? '#8b6246'
        : cityId === 'aurora_glasshouse'
          ? '#7c6f7d'
          : cityId === 'oxford_autumn'
            ? '#7c5338'
            : '#a57c58';
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    const rng = createRng(cityId.length * 131 + 7);
    const planks = 8;
    const ph = size / planks;
    for (let r = 0; r < planks; r++) {
      const offset = (r % 2) * (size * 0.25);
      for (let c = -1; c <= 2; c++) {
        const px = c * (size * 0.5) + offset;
        const py = r * ph;
        const alpha = 0.04 + rng() * 0.08;
        ctx.fillStyle = rng() > 0.5 ? `rgba(255, 240, 220, ${alpha})` : `rgba(45, 24, 12, ${alpha})`;
        ctx.fillRect(px + 1, py + 1, size * 0.5 - 2, ph - 2);

        // Subtle plank grain lines
        ctx.strokeStyle = 'rgba(58, 34, 18, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 2, py + ph * 0.35);
        ctx.lineTo(px + size * 0.5 - 2, py + ph * 0.4);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(38, 22, 12, 0.28)';
      ctx.fillRect(0, r * ph, size, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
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
    fogDensity: 0.012,
    hemiSky: '#fff7ed',
    hemiGround: '#a88474',
    hemiIntensity: 1.12,
    sunHex: '#fff0d6',
    sunIntensity: 1.75,
    sunPos: [5, 8, -7],
    rimHex: '#fbcfe8',
    rimIntensity: 0.6,
    interiorWarmIntensity: 0.75,
    particleColor: '#fef08a',
  },
  sakura_rain: {
    fogHex: '#e6c8dc',
    fogDensity: 0.015,
    hemiSky: '#fce7f3',
    hemiGround: '#8b738f',
    hemiIntensity: 1.08,
    sunHex: '#ffe4ec',
    sunIntensity: 1.45,
    sunPos: [-4, 7, -8],
    rimHex: '#c4b5fd',
    rimIntensity: 0.68,
    interiorWarmIntensity: 0.9,
    particleColor: '#f9a8d4',
  },
  golden_sunset: {
    fogHex: '#c9867b',
    fogDensity: 0.016,
    hemiSky: '#fed7aa',
    hemiGround: '#593b52',
    hemiIntensity: 0.96,
    sunHex: '#ffb074',
    sunIntensity: 1.9,
    sunPos: [6, 4.5, -9],
    rimHex: '#f472b6',
    rimIntensity: 0.72,
    interiorWarmIntensity: 1.05,
    particleColor: '#fde68a',
  },
  aurora_night: {
    fogHex: '#25214a',
    fogDensity: 0.018,
    hemiSky: '#a5b4fc',
    hemiGround: '#312344',
    hemiIntensity: 0.92,
    sunHex: '#93c5fd',
    sunIntensity: 1.15,
    sunPos: [-5, 7, -8],
    rimHex: '#5eead4',
    rimIntensity: 0.85,
    interiorWarmIntensity: 1.35,
    particleColor: '#a7f3d0',
  },
  gentle_snow: {
    fogHex: '#bed4ed',
    fogDensity: 0.016,
    hemiSky: '#e0f2fe',
    hemiGround: '#6c7594',
    hemiIntensity: 1.08,
    sunHex: '#e0f2fe',
    sunIntensity: 1.45,
    sunPos: [4, 7, -8],
    rimHex: '#f5d0fe',
    rimIntensity: 0.65,
    interiorWarmIntensity: 1.05,
    particleColor: '#f8fafc',
  },
};

// ==================== COZY CAFÉ INTERIOR + 5 WORLD-CITY VISTAS ====================

interface CaféEnvBuildResult {
  group: THREE.Group;
  auroraRibbon: THREE.Mesh | null;
  fairyBulbMat: THREE.MeshBasicMaterial;
  teaLiquidMat: THREE.MeshStandardMaterial;
  teaCupGroup: THREE.Group;
  steamWisps: THREE.Mesh[];
}

function buildCafeAndCityVista(
  cityId: StarlightCityId,
  weatherId: StarlightWeatherId,
  activeTeaHex: string,
  isMobile: boolean
): CaféEnvBuildResult {
  const group = new THREE.Group();
  group.name = `starlight_env_${cityId}_${weatherId}`;
  const texSize = isMobile ? 256 : 512;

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

  // 2. Cozy Parquet Floor & Scalloped Pastel Rug
  const floorTex = createParquetWoodTexture(cityId, texSize);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.62,
    metalness: 0.06,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.2);
  group.add(floor);

  const rugColor =
    cityId === 'kyoto_sakura'
      ? 0xfbcfe8
      : cityId === 'aurora_glasshouse'
        ? 0xc7d2fe
        : cityId === 'oxford_autumn'
          ? 0xfed7aa
          : 0xfde2e4;
  const rugMat = new THREE.MeshStandardMaterial({ color: rugColor, roughness: 0.92, metalness: 0.02 });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.6, 0.03, 32), rugMat);
  rug.position.set(0, 0.015, 0.25);
  group.add(rug);
  const rugTrim = new THREE.Mesh(
    new THREE.TorusGeometry(2.42, 0.035, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xf6d38b, roughness: 0.42, metalness: 0.55 })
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
  const wallMat = new THREE.MeshStandardMaterial({ color: wallTint, roughness: 0.82, metalness: 0.04 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6be72, roughness: 0.3, metalness: 0.72 });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: cityId === 'kyoto_sakura' ? 0x5c3c28 : 0x7c5840,
    roughness: 0.58,
    metalness: 0.08,
  });

  const winZ = -2.65;
  // Lower wainscoting wall beneath window
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(12, 1.05, 0.32), wallMat);
  lowerWall.position.set(0, 0.525, winZ);
  group.add(lowerWall);
  // Left & Right wall wings flanking the panoramic bay window
  for (const sx of [-4.4, 4.4]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(4.1, 6.2, 0.32), wallMat);
    sideWall.position.set(sx, 3.1, winZ);
    group.add(sideWall);
  }
  // Upper wall lintel above arch
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 0.32), wallMat);
  topWall.position.set(0, 5.2, winZ);
  group.add(topWall);

  // Gilded Arched Window Frame & Slender Mullions
  const sillMat = new THREE.MeshStandardMaterial({
    map: createMarbleTexture(isMobile ? 128 : 256),
    roughness: 0.28,
    metalness: 0.08,
  });
  const windowSill = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.14, 0.62, 2, 0.03), sillMat);
  windowSill.position.set(0, 1.08, winZ + 0.12);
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

  // Draped Pastel Velvet Curtains flanking window
  const curtainMat = new THREE.MeshStandardMaterial({
    color: cityId === 'aurora_glasshouse' ? 0x6d5ba6 : 0xe9a6be,
    roughness: 0.86,
    metalness: 0.04,
  });
  const curtainGeo = new THREE.CylinderGeometry(0.32, 0.44, 4.1, 10);
  for (const sx of [-2.55, 2.55]) {
    const curtain = new THREE.Mesh(curtainGeo, curtainMat);
    curtain.position.set(sx, 3.05, winZ + 0.28);
    group.add(curtain);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 6, 14), goldTrimMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(sx, 2.15, winZ + 0.28);
    group.add(tie);
  }

  // Warm Twinkling Fairy String Lights draped across top arch (InstancedMesh!)
  const fairyBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.95 });
  const bulbTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = -2.3 + t * 4.6;
    const sag = Math.sin(t * Math.PI) * 0.42;
    bulbTransforms.push({ x, y: 4.12 - sag, z: winZ + 0.26 });
  }
  group.add(createInstancedBatch(new THREE.SphereGeometry(0.055, 7, 6), fairyBulbMat, bulbTransforms));

  // Miniature Potted Pastel Flowers on windowsill
  const potMat = new THREE.MeshStandardMaterial({ color: 0xe9b7a0, roughness: 0.74 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x689f77, roughness: 0.82 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.7 });
  for (const px of [-1.75, 1.75]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.2, 8), potMat);
    pot.position.set(px, 1.25, winZ + 0.22);
    group.add(pot);
    const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 7), leafMat);
    foliage.position.set(px, 1.44, winZ + 0.22);
    group.add(foliage);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), bloomMat);
    bloom.position.set(px + 0.04, 1.56, winZ + 0.26);
    group.add(bloom);
  }

  // 4. COZY WOODEN DESSERT COUNTER & STEAMING LAYERED MILK-TEA CUP (Right-Center Hero!)
  const counterGroup = new THREE.Group();
  counterGroup.position.set(1.48, 0, 0.08);
  counterGroup.rotation.y = -0.34;

  const counterBody = new THREE.Mesh(
    new RoundedBoxGeometry(1.72, 0.96, 0.9, 2, 0.04),
    woodTrimMat
  );
  counterBody.position.y = 0.48;
  counterGroup.add(counterBody);

  const counterTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.86, 0.1, 1.02, 2, 0.03),
    sillMat
  );
  counterTop.position.y = 0.99;
  counterGroup.add(counterTop);

  const counterBrassRail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.94), goldTrimMat);
  counterBrassRail.position.y = 0.1;
  counterGroup.add(counterBrassRail);

  // 2-Tier Macaron Dessert Stand on right half of counter
  const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.56, 8), goldTrimMat);
  standPole.position.set(0.42, 1.32, -0.06);
  counterGroup.add(standPole);
  for (const [py, pr] of [
    [1.14, 0.28],
    [1.42, 0.2],
  ]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 0.92, 0.03, 14), sillMat);
    plate.position.set(0.42, py, -0.06);
    counterGroup.add(plate);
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
    counterGroup.add(mac);
  }

  // HERO LAYERED ARTISAN MILK-TEA CUP (front-left of counter — tinted live by activeTeaHex!)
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
    roughness: 0.34,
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

  // Fluffy cheese-foam cloud cap + cute pastel striped straw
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

  // Gentle rising steam wisps above milk-tea cup
  const steamWisps: THREE.Mesh[] = [];
  const steamGeo = new THREE.SphereGeometry(0.055, 7, 6);
  for (let s = 0; s < 3; s++) {
    const wisp = new THREE.Mesh(
      steamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    wisp.position.set((s - 1) * 0.05, 0.64 + s * 0.14, 0);
    teaCupGroup.add(wisp);
    steamWisps.push(wisp);
  }

  counterGroup.add(teaCupGroup);
  group.add(counterGroup);

  // 5. OUTDOOR 5 WORLD-CITY SILHOUETTES OUTSIDE THE ARCHED BAY WINDOW (z = -6..-18)
  const vistaGroup = new THREE.Group();
  let auroraRibbon: THREE.Mesh | null = null;

  const isNight = weatherId === 'aurora_night' || weatherId === 'golden_sunset';
  const warmWinMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe08a : 0xfff5d6 });

  if (cityId === 'london_bookshop') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb69c84, roughness: 0.85 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x3f4e63, roughness: 0.78 });
    const riverMat = new THREE.MeshStandardMaterial({
      color: 0x4f7899,
      roughness: 0.2,
      metalness: 0.35,
    });

    // Shimmering river strip & arched stone bridge
    const river = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.3, -9.5);
    vistaGroup.add(river);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 0.45, 1.2), stoneMat);
    bridge.position.set(0, 1.45, -9.2);
    vistaGroup.add(bridge);

    // Classic riverside heritage clock tower silhouette
    const clockShaft = new THREE.Mesh(new THREE.BoxGeometry(1.45, 6.2, 1.45), stoneMat);
    clockShaft.position.set(0.7, 3.1, -12.6);
    vistaGroup.add(clockShaft);
    const clockSpire = new THREE.Mesh(new THREE.ConeGeometry(1.12, 2.5, 4), slateRoofMat);
    clockSpire.position.set(0.7, 7.4, -12.6);
    clockSpire.rotation.y = Math.PI / 4;
    vistaGroup.add(clockSpire);
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.46, 16), warmWinMat);
    clockFace.position.set(0.7, 5.15, -11.84);
    vistaGroup.add(clockFace);

    // Flanking terraced bookshops
    const shopGeo = new THREE.BoxGeometry(2.1, 3.8, 1.6);
    vistaGroup.add(
      createInstancedBatch(shopGeo, stoneMat, [
        { x: -3.2, y: 1.9, z: -12.2 },
        { x: -1.2, y: 1.7, z: -12.8 },
        { x: 3.1, y: 1.85, z: -12.4 },
      ])
    );
  } else if (cityId === 'paris_patisserie') {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x6b5c6e, roughness: 0.42, metalness: 0.62 });
    const creamStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d5c5, roughness: 0.82 });
    const mansardMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });

    // Romantic tapered wrought-iron lattice spire tower
    const towerBase = new THREE.Mesh(new THREE.ConeGeometry(1.85, 7.8, 4), ironMat);
    towerBase.position.set(0.1, 4.0, -13.2);
    towerBase.rotation.y = Math.PI / 4;
    vistaGroup.add(towerBase);

    const towerArchCut = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 7, 14, Math.PI), ironMat);
    towerArchCut.position.set(0.1, 1.2, -12.1);
    vistaGroup.add(towerArchCut);

    for (const [dy, dr] of [
      [2.6, 1.25],
      [4.5, 0.82],
    ]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(dr * 2, 0.22, dr * 2), ironMat);
      deck.position.set(0.1, dy, -13.2);
      vistaGroup.add(deck);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), warmWinMat);
    beacon.position.set(0.1, 8.05, -13.2);
    vistaGroup.add(beacon);

    // Haussmann limestone avenues flanking the tower
    vistaGroup.add(
      createInstancedBatch(new THREE.BoxGeometry(2.6, 3.6, 2.0), creamStoneMat, [
        { x: -3.4, y: 1.8, z: -11.6 },
        { x: 3.5, y: 1.8, z: -11.6 },
      ])
    );
    vistaGroup.add(
      createInstancedBatch(new THREE.ConeGeometry(2.0, 1.2, 4), mansardMat, [
        { x: -3.4, y: 4.2, z: -11.6, ry: Math.PI / 4 },
        { x: 3.5, y: 4.2, z: -11.6, ry: Math.PI / 4 },
      ])
    );
  } else if (cityId === 'oxford_autumn') {
    const honeyStoneMat = new THREE.MeshStandardMaterial({ color: 0xd8b88a, roughness: 0.82 });
    const copperDomeMat = new THREE.MeshStandardMaterial({ color: 0x5f8575, roughness: 0.48, metalness: 0.35 });
    const autumnGoldMat = new THREE.MeshStandardMaterial({ color: 0xe68a3e, roughness: 0.84 });
    const autumnRedMat = new THREE.MeshStandardMaterial({ color: 0xc94f47, roughness: 0.84 });

    // Collegiate domed library rotunda + twin spires
    const rotundaDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 3.2, 14), honeyStoneMat);
    rotundaDrum.position.set(0.2, 2.2, -12.6);
    vistaGroup.add(rotundaDrum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.72, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      copperDomeMat
    );
    dome.position.set(0.2, 3.75, -12.6);
    vistaGroup.add(dome);
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.9, 8), honeyStoneMat);
    cupola.position.set(0.2, 5.7, -12.6);
    vistaGroup.add(cupola);

    for (const sx of [-2.8, 3.2]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 6), honeyStoneMat);
      spire.position.set(sx, 4.9, -13.2);
      vistaGroup.add(spire);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, 1.2), honeyStoneMat);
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
  };
}

// ==================== STYLIZED 3D COUTURE DRESS MANNEQUIN ====================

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
}

function buildCoutureMannequin(accentHex: string, tier: number): MannequinBuildResult {
  const group = new THREE.Group();
  group.position.set(-1.38, 0, -0.32);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4cf7b, roughness: 0.28, metalness: 0.78 });
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfff5f0, roughness: 0.42, metalness: 0.12 });

  // Gilded octagonal atelier display pedestal
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.16, 12), pearlMat);
  pedBase.position.y = 0.08;
  group.add(pedBase);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.028, 8, 28), goldMat);
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.16;
  group.add(pedRing);

  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 8), goldMat);
  standStem.position.y = 0.56;
  group.add(standStem);

  const dressPivot = new THREE.Group();
  dressPivot.position.y = 0.18;
  group.add(dressPivot);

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

  // Sculpted couture dress-form upper neck & finial
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.22, 10), pearlMat);
  neck.position.y = 1.98;
  dressPivot.add(neck);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), goldMat);
  finial.position.y = 2.14;
  dressPivot.add(finial);

  // Fitted Couture Bodice & Sweetheart Shoulders
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.54, 14), bodiceMat);
  bodice.position.y = 1.62;
  dressPivot.add(bodice);

  for (const sx of [-0.24, 0.24]) {
    const sleevePuff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), tulleMat);
    sleevePuff.position.set(sx, 1.82, 0);
    dressPivot.add(sleevePuff);
  }

  // Waist Satin Sash & Star Brooch
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 8, 18), goldMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.34;
  dressPivot.add(sash);
  const brooch = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshBasicMaterial({ color: tier >= 7 ? 0xfef08a : 0xffffff })
  );
  brooch.position.set(0, 1.34, 0.2);
  dressPivot.add(brooch);

  // 3-Tier Layered Couture Ballgown Skirt (graceful flared silhouettes!)
  const upperSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.52, 16, 1, true), bodiceMat);
  upperSkirt.position.y = 1.08;
  dressPivot.add(upperSkirt);

  const mainSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.64, 1.18, 18), skirtMat);
  mainSkirt.position.y = 0.74;
  dressPivot.add(mainSkirt);

  const tulleOverskirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.72, 1.12, 16, 1, true), tulleMat);
  tulleOverskirt.position.y = 0.76;
  dressPivot.add(tulleOverskirt);

  // Tier 4+ golden lace hem ring
  if (tier >= 4) {
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 6, 26), goldMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = 0.22;
    dressPivot.add(hemRing);
  }

  // Tier 6+ Celestial Starlight Ribbon Halo + Tier 7 Orbiting Stars & Rose Petals!
  let haloRing: THREE.Mesh | null = null;
  let orbitStarsMesh: THREE.InstancedMesh | null = null;
  const starCount = tier >= 7 ? 16 : tier >= 6 ? 8 : 0;
  const orbitAngles = new Float32Array(starCount);
  const orbitRadii = new Float32Array(starCount);
  const orbitHeights = new Float32Array(starCount);

  if (tier >= 6) {
    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.025, 8, 32),
      new THREE.MeshBasicMaterial({
        color: tier >= 7 ? 0xfef08a : 0xf9a8d4,
        transparent: true,
        opacity: 0.78,
      })
    );
    haloRing.position.set(0, 1.62, -0.24);
    dressPivot.add(haloRing);
  }

  if (tier >= 7) {
    // Soft luminous celestial aura pillar for T7 「星穹圣光礼裙」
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
    const starMat = new THREE.MeshBasicMaterial({
      color: tier >= 7 ? 0xfef08a : 0xfbcfe8,
      transparent: true,
      opacity: 0.92,
    });
    orbitStarsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      orbitAngles[i] = (i / starCount) * Math.PI * 2;
      orbitRadii[i] = 0.62 + (i % 3) * 0.14;
      orbitHeights[i] = 0.42 + (i / starCount) * 1.65;
    }
    dressPivot.add(orbitStarsMesh);
  }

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
  };
}

// ==================== ADORABLE PROCEDURAL 3D PET COMPANION ====================

interface PetBuildResult {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftEar: THREE.Object3D;
  rightEar: THREE.Object3D;
  tailPivot: THREE.Group;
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

function buildCutePet3D(petId?: string): PetBuildResult {
  const species = resolvePetSpecies(petId);
  const pal = PET_PALETTES[species];
  const group = new THREE.Group();
  group.position.set(0.02, 0.03, 1.02);

  // Plush round velvet cushion with golden cord piping
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.16, 20),
    new THREE.MeshStandardMaterial({ color: pal.cushion, roughness: 0.88 })
  );
  cushion.position.y = 0.08;
  group.add(cushion);
  const piping = new THREE.Mesh(
    new THREE.TorusGeometry(0.57, 0.024, 7, 24),
    new THREE.MeshStandardMaterial({ color: 0xf5d078, roughness: 0.35, metalness: 0.65 })
  );
  piping.rotation.x = Math.PI / 2;
  piping.position.y = 0.15;
  group.add(piping);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.16;
  group.add(bodyPivot);

  const furMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.78 });
  const secMat = new THREE.MeshStandardMaterial({ color: pal.secondary, roughness: 0.76 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: pal.earInner, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: pal.eye, roughness: 0.12, metalness: 0.25 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: pal.nose, roughness: 0.35 });

  // Plump seated plush body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), furMat);
  torso.scale.set(1.04, 0.96, 1.12);
  torso.position.y = 0.28;
  bodyPivot.add(torso);

  // Fluffy chest tummy patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), secMat);
  belly.scale.set(0.9, 0.9, 0.65);
  belly.position.set(0, 0.26, 0.23);
  bodyPivot.add(belly);

  // Cute dainty front paws (or wing tufts for snowy owl!)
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
    bodyPivot.add(paw);
  }

  // Expressive oversized kawaii head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0.06);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), furMat);
  head.scale.set(1.08, 0.96, 1.0);
  headPivot.add(head);

  // Calico ear/forehead patch or pony starry mane tuft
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

  // Glossy Kawaii Eyes with Sparkle Catchlights + Rosy Blush Cheeks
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

  // Cute Nose / Owl Beak
  const nose = new THREE.Mesh(
    species === 'owl' ? new THREE.ConeGeometry(0.045, 0.1, 6) : new THREE.SphereGeometry(0.035, 8, 6),
    noseMat
  );
  nose.position.set(0, -0.025, 0.305);
  if (species === 'owl') nose.rotation.x = Math.PI * 0.52;
  headPivot.add(nose);

  // Articulated Ears (species-specific silhouettes!)
  const leftEar = new THREE.Group();
  const rightEar = new THREE.Group();
  if (species === 'bunny') {
    // Long drooping lop bunny ears!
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

  // Articulated Wagging Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.2, -0.32);
  bodyPivot.add(tailPivot);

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

  return { group, bodyPivot, headPivot, leftEar, rightEar, tailPivot };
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

  // 1. Mount WebGLRenderer & Core 60fps Loop ONCE (never tear down renderer on prop switches!)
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
        '<div class="starlight-scene-fallback" style="width:100%;height:100%;background:linear-gradient(180deg,#2d2654 0%,#68497d 52%,#f4c6d7 100%);display:flex;align-items:center;justify-content:center;color:#fff7fb;font-weight:600;letter-spacing:0.04em;">✨ 星穹手账 · 梦想咖啡与时尚学院</div>';
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Soft pastel studio reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();

    const initAspect = width / height;
    const camera = new THREE.PerspectiveCamera(initAspect < 0.92 ? 56 : 46, initAspect, 0.1, 60);
    camera.position.set(0, 1.95, initAspect < 0.92 ? 5.15 : 4.35);
    camera.lookAt(0, 1.32, -0.4);

    // Calibrated 3-point + warm interior café lamp (4 lightweight lights, no shadow maps!)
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

    // Build initial sub-scenes
    const initEnv = buildCafeAndCityVista(
      initialPropsRef.current.cityId,
      initialPropsRef.current.weatherId,
      initialPropsRef.current.activeTeaHex,
      isTouchDevice
    );
    scene.add(initEnv.group);

    const initMannequin = buildCoutureMannequin(
      initialPropsRef.current.outfitAccentHex,
      initialPropsRef.current.outfitTier
    );
    scene.add(initMannequin.group);

    const initPet = buildCutePet3D(initialPropsRef.current.petId);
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

      // 2. Update Café Environment Animations (fairy lights, rising milk-tea steam, aurora ribbon)
      if (rig.env) {
        rig.env.fairyBulbMat.opacity = 0.72 + Math.sin(elapsedSec * 2.6) * 0.24;
        if (rig.env.auroraRibbon) {
          rig.env.auroraRibbon.position.x = Math.sin(elapsedSec * 0.35) * 0.85;
          rig.env.auroraRibbon.rotation.z = Math.sin(elapsedSec * 0.28) * 0.05;
        }
        for (let s = 0; s < rig.env.steamWisps.length; s++) {
          const wisp = rig.env.steamWisps[s];
          const cyc = (elapsedSec * 0.42 + s * 0.33) % 1;
          wisp.position.y = 0.56 + cyc * 0.58;
          wisp.position.x = Math.sin(elapsedSec * 2.0 + s * 2.1) * 0.065;
          const sc = 0.7 + cyc * 0.9;
          wisp.scale.set(sc, sc, sc);
          (wisp.material as THREE.MeshBasicMaterial).opacity = Math.sin(cyc * Math.PI) * 0.32;
        }
        // Subtle celebratory cup bounce
        const cupBounce = celebrateTimer > 0 ? Math.abs(Math.sin(celebrateTimer * 10)) * 0.08 : 0;
        rig.env.teaCupGroup.position.y = 1.05 + cupBounce;
      }

      // 3. Update Couture Dress Display Mannequin + T7 Orbiting Starlight Stars
      if (rig.mannequin) {
        rig.mannequin.dressPivot.rotation.y = Math.sin(elapsedSec * 0.55) * 0.28;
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

      // 4. Update Adorable Pet Idle & Celebrate Double-Hop Animation
      if (rig.pet) {
        if (celebrateTimer > 0) {
          celebrateTimer = Math.max(0, celebrateTimer - dt);
          const hop = Math.abs(Math.sin(celebrateTimer * 9.5)) * 0.34;
          rig.pet.bodyPivot.position.y = 0.16 + hop;
          const stretch = 1 + hop * 0.25;
          rig.pet.bodyPivot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
          rig.pet.headPivot.rotation.z = Math.sin(celebrateTimer * 18) * 0.14;
          rig.pet.tailPivot.rotation.y = Math.sin(celebrateTimer * 26) * 0.65;
          rig.pet.leftEar.rotation.z = Math.sin(celebrateTimer * 20) * 0.22;
          rig.pet.rightEar.rotation.z = -Math.sin(celebrateTimer * 20) * 0.22;
        } else {
          const breath = Math.sin(elapsedSec * 2.5) * 0.025;
          rig.pet.bodyPivot.position.y = 0.16;
          rig.pet.bodyPivot.scale.set(1 + breath, 1 - breath * 0.8, 1 + breath);
          rig.pet.headPivot.rotation.z = Math.sin(elapsedSec * 1.15) * 0.075;
          rig.pet.headPivot.rotation.y = Math.sin(elapsedSec * 0.72) * 0.12;
          rig.pet.tailPivot.rotation.y = Math.sin(elapsedSec * 5.2) * 0.34;
          const twitch = Math.pow(Math.max(0, Math.sin(elapsedSec * 1.7)), 14) * 0.2;
          rig.pet.leftEar.rotation.z = twitch;
          rig.pet.rightEar.rotation.z = -twitch * 0.6;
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

      renderer.render(scene, camera);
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
        scene.remove(rig.env.group);
        disposeObjectTree(rig.env.group, protectedTexSet);
      }
      if (rig.mannequin) {
        scene.remove(rig.mannequin.group);
        disposeObjectTree(rig.mannequin.group, protectedTexSet);
      }
      if (rig.pet) {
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
      envRT.dispose();
      scene.environment = null;
      renderer.dispose();
      if (host.contains(dom)) {
        host.removeChild(dom);
      }
      rigRef.current = null;
    };
  }, []);

  // 2. Live City & Weather Swap (full WebGL disposal of swapped sub-groups, renderer stays hot!)
  const lastCityWeatherRef = useRef(`${cityId}:${weatherId}`);
  useEffect(() => {
    const key = `${cityId}:${weatherId}`;
    if (key === lastCityWeatherRef.current) return;
    lastCityWeatherRef.current = key;

    const rig = rigRef.current;
    if (!rig) return;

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

  // 3. Live Milk-Tea Cup Liquid Tint (instant zero-rebuild material color update!)
  useEffect(() => {
    activeTeaHexRef.current = activeTeaHex;
    const rig = rigRef.current;
    if (rig?.env && activeTeaHex) {
      rig.env.teaLiquidMat.color.set(activeTeaHex);
    }
  }, [activeTeaHex]);

  // 4. Live Couture Dress Accent & Tier Swap (rebuilds mannequin only when tier changes!)
  const lastTierRef = useRef(outfitTier);
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    if (outfitTier !== lastTierRef.current || !rig.mannequin) {
      lastTierRef.current = outfitTier;
      if (rig.mannequin) {
        rig.scene.remove(rig.mannequin.group);
        disposeObjectTree(rig.mannequin.group, rig.protectedTexSet);
      }
      rig.mannequin = buildCoutureMannequin(outfitAccentHex, outfitTier);
      rig.scene.add(rig.mannequin.group);
    } else {
      const base = new THREE.Color(outfitAccentHex || '#f472b6');
      rig.mannequin.bodiceMat.color.copy(base);
      rig.mannequin.skirtMat.color.copy(base).lerp(new THREE.Color('#ffffff'), 0.24);
      rig.mannequin.tulleMat.color
        .copy(base)
        .lerp(new THREE.Color('#fef08a'), outfitTier >= 7 ? 0.42 : 0.18);
    }
  }, [outfitAccentHex, outfitTier]);

  // 5. Live Pet Companion Swap (disposes old pet cleanly, spawns new species!)
  const lastPetRef = useRef(petId);
  useEffect(() => {
    if (petId === lastPetRef.current) return;
    lastPetRef.current = petId;
    const rig = rigRef.current;
    if (!rig) return;
    if (rig.pet) {
      rig.scene.remove(rig.pet.group);
      disposeObjectTree(rig.pet.group, rig.protectedTexSet);
    }
    rig.pet = buildCutePet3D(petId);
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
