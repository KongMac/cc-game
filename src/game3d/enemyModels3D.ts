import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  GLB_MATERIAL_SLOTS,
  mountGlbSwap,
  preloadGlbTemplates,
  type GlbInstanceResult,
  type GlbSwapHandle,
} from './glbLoader';
import { createContactShadowDisc } from './PhotorealPBR';

// ============================================================================
// 1. PUBLIC TYPES, ARCHETYPE SPEC TABLE & STAGE DISTRIBUTION PICKER
// ============================================================================

export type EnemyArchetypeId =
  | 'scout_drone'
  | 'assault_trooper'
  | 'shield_breacher'
  | 'sniper_ghost'
  | 'heavy_juggernaut'
  | 'boss_commander';

export type EnemyAnimState = 'patrol' | 'aim' | 'fire' | 'hit' | 'down';

export interface EnemyArchetypeSpec {
  id: EnemyArchetypeId;
  name: string;
  roleBadge: string;
  tacticalHint: string;
  hpMultiplier: number;
  speedMultiplier: number;
  damageMultiplier: number;
  hasFrontShield?: boolean;
  hasLaserTelegraph?: boolean;
  isFlying?: boolean;
  weakpointBonus: number;
  accentHex: number;
}

export interface BuildEnemy3DOptions {
  isMobile?: boolean;
}

export interface Enemy3DHandle {
  group: THREE.Group;
  archetypeId: EnemyArchetypeId;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  shieldMesh?: THREE.Object3D;
  laserBeam?: THREE.Mesh;
  shieldRing?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  setHitFlash: (amount: number) => void;
  setShieldActive: (active: boolean) => void;
  dispose: () => void;
}

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetypeSpec> = {
  scout_drone: {
    id: 'scout_drone',
    name: '侦察蜂群无人机',
    roleBadge: '空中侦察',
    tacticalHint: '高速低空盘旋，点射机身下方发光赤红侦察眼可触发高额弱点暴击！',
    hpMultiplier: 0.68,
    speedMultiplier: 1.38,
    damageMultiplier: 0.78,
    isFlying: true,
    weakpointBonus: 1.85,
    accentHex: 0xf97316,
  },
  assault_trooper: {
    id: 'assault_trooper',
    name: '铁幕游骑兵',
    roleBadge: '战术步兵',
    tacticalHint: '标准突击编制，瞄准头盔发光琥珀护目镜可快速精准击倒！',
    hpMultiplier: 1.0,
    speedMultiplier: 1.0,
    damageMultiplier: 1.0,
    weakpointBonus: 1.75,
    accentHex: 0xf59e0b,
  },
  shield_breacher: {
    id: 'shield_breacher',
    name: '重装防爆盾卫',
    roleBadge: '防爆前盾',
    tacticalHint: '弧形防爆盾可格挡正面火力，绕侧或精准点射头盔与发光盾窗！',
    hpMultiplier: 1.35,
    speedMultiplier: 0.82,
    damageMultiplier: 1.08,
    hasFrontShield: true,
    weakpointBonus: 1.8,
    accentHex: 0x38bdf8,
  },
  sniper_ghost: {
    id: 'sniper_ghost',
    name: '幽灵狙击手',
    roleBadge: '激光狙击',
    tacticalHint: '射击前会投射红色激光瞄准线，看到红线立刻横移闪避并反狙头部！',
    hpMultiplier: 0.85,
    speedMultiplier: 0.94,
    damageMultiplier: 1.45,
    hasLaserTelegraph: true,
    weakpointBonus: 2.0,
    accentHex: 0x10b981,
  },
  heavy_juggernaut: {
    id: 'heavy_juggernaut',
    name: '星穹重装机甲兵',
    roleBadge: '重装机甲',
    tacticalHint: '配备旋转重机炮与环绕能量护盾环，先破盾再集火头部装甲面罩！',
    hpMultiplier: 1.9,
    speedMultiplier: 0.78,
    damageMultiplier: 1.32,
    weakpointBonus: 1.7,
    accentHex: 0x22d3ee,
  },
  boss_commander: {
    id: 'boss_commander',
    name: '红隼 · 星穹重卫指挥官',
    roleBadge: '首领指挥官',
    tacticalHint: '双浮游护盾塔与金红多环护盾首领，破盾后全力瞄准金冠面罩暴击！',
    hpMultiplier: 3.2,
    speedMultiplier: 0.95,
    damageMultiplier: 1.55,
    weakpointBonus: 1.9,
    accentHex: 0xfacc15,
  },
};

const STAGE2_PATROL_ROTATION: readonly EnemyArchetypeId[] = [
  'assault_trooper',
  'shield_breacher',
  'sniper_ghost',
  'scout_drone',
];

const STAGE3_PLUS_PATROL_ROTATION: readonly EnemyArchetypeId[] = [
  'shield_breacher',
  'sniper_ghost',
  'scout_drone',
  'assault_trooper',
  'sniper_ghost',
  'shield_breacher',
];

export function pickEnemyArchetype(
  kind: 'patrol' | 'elite' | 'boss',
  stage: number,
  index: number
): EnemyArchetypeId {
  if (kind === 'boss') return 'boss_commander';
  if (kind === 'elite') return 'heavy_juggernaut';

  const safeStage = Math.max(1, Math.floor(stage));
  const safeIndex = Math.abs(Math.floor(index));

  if (safeStage <= 1) {
    // Stage 1: crisp mix of Assault Troopers + Scout Drones
    return safeIndex % 3 === 1 ? 'scout_drone' : 'assault_trooper';
  }
  if (safeStage === 2) {
    // Stage 2: introduces Shield Breachers & Laser Snipers alongside Troopers & Drones
    return STAGE2_PATROL_ROTATION[safeIndex % STAGE2_PATROL_ROTATION.length];
  }
  // Stage 3+: rich specialist mix with heavier tactical pressure
  return STAGE3_PLUS_PATROL_ROTATION[(safeIndex + safeStage) % STAGE3_PLUS_PATROL_ROTATION.length];
}

// ============================================================================
// 2. MODULE-LEVEL LAZY CACHES (PRIMITIVES, STATIC-MERGED BONES, PBR TEXTURES)
// ============================================================================

const GEO_CACHE = new Map<string, THREE.BufferGeometry>();

function cachedGeo(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geo = GEO_CACHE.get(key);
  if (!geo) {
    geo = factory();
    GEO_CACHE.set(key, geo);
  }
  return geo;
}

function getBoxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const key = `box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
  return cachedGeo(key, () => new THREE.BoxGeometry(w, h, d));
}

function getBevelGeo(
  w: number,
  h: number,
  d: number,
  radius: number,
  isMobile: boolean
): THREE.BufferGeometry {
  const segs = isMobile ? 1 : 2;
  const maxR = Math.min(w, h, d) * 0.42;
  const r = Math.min(radius, maxR);
  const key = `rbox:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r.toFixed(3)}:${segs}`;
  return cachedGeo(key, () => new RoundedBoxGeometry(w, h, d, segs, r));
}

function getCylGeo(
  rt: number,
  rb: number,
  h: number,
  radialSegs: number,
  openEnded = false
): THREE.BufferGeometry {
  const key = `cyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${radialSegs}:${openEnded ? 1 : 0}`;
  return cachedGeo(key, () => new THREE.CylinderGeometry(rt, rb, h, radialSegs, 1, openEnded));
}

function getSphereGeo(r: number, ws: number, hs: number): THREE.BufferGeometry {
  const key = `sph:${r.toFixed(3)}:${ws}:${hs}`;
  return cachedGeo(key, () => new THREE.SphereGeometry(r, ws, hs));
}

function getTorusGeo(
  r: number,
  tube: number,
  rSegs: number,
  tSegs: number,
  arc = Math.PI * 2
): THREE.BufferGeometry {
  const key = `tor:${r.toFixed(3)}:${tube.toFixed(3)}:${rSegs}:${tSegs}:${arc.toFixed(3)}`;
  return cachedGeo(key, () => new THREE.TorusGeometry(r, tube, rSegs, tSegs, arc));
}

function getConeGeo(r: number, h: number, radialSegs: number, openEnded = false): THREE.BufferGeometry {
  const key = `cone:${r.toFixed(3)}:${h.toFixed(3)}:${radialSegs}:${openEnded ? 1 : 0}`;
  return cachedGeo(key, () => new THREE.ConeGeometry(r, h, radialSegs, 1, openEnded));
}

function getPlaneGeo(w: number, h: number): THREE.BufferGeometry {
  const key = `plane:${w.toFixed(3)}:${h.toFixed(3)}`;
  return cachedGeo(key, () => new THREE.PlaneGeometry(w, h));
}

function getOctaGeo(r: number): THREE.BufferGeometry {
  const key = `oct:${r.toFixed(3)}`;
  return cachedGeo(key, () => new THREE.OctahedronGeometry(r, 0));
}

// Reusable scratch transforms for one-time static geometry merging (never used per-frame)
const MERGE_MAT4 = new THREE.Matrix4();
const MERGE_POS = new THREE.Vector3();
const MERGE_QUAT = new THREE.Quaternion();
const MERGE_EULER = new THREE.Euler();
const MERGE_SCALE = new THREE.Vector3();

interface MergePartSpec {
  geo: THREE.BufferGeometry;
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  matrix?: THREE.Matrix4;
}

/**
 * Merges multiple static same-material sub-geometries within a single rigid bone ONCE
 * and caches the combined BufferGeometry in GEO_CACHE. Cuts WebGL draw calls by 2.5x–3x
 * across every enemy instance while preserving 100% of sculpted tactical silhouette detail!
 */
function placeMerged(
  parent: THREE.Object3D,
  cacheKey: string,
  mat: THREE.Material,
  buildParts: () => MergePartSpec[]
): THREE.Mesh {
  let merged = GEO_CACHE.get(cacheKey);
  if (!merged) {
    const specs = buildParts();
    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const g = s.geo.index ? s.geo.toNonIndexed() : s.geo.clone();
      if (!g.getAttribute('normal')) {
        g.computeVertexNormals();
      }
      // Keep consistent (position, normal, uv) attribute set for strict mergeGeometries compatibility
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      if (s.matrix) {
        g.applyMatrix4(s.matrix);
      } else {
        MERGE_POS.set(s.x ?? 0, s.y ?? 0, s.z ?? 0);
        MERGE_EULER.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0);
        MERGE_QUAT.setFromEuler(MERGE_EULER);
        MERGE_SCALE.set(s.sx ?? 1, s.sy ?? 1, s.sz ?? 1);
        MERGE_MAT4.compose(MERGE_POS, MERGE_QUAT, MERGE_SCALE);
        g.applyMatrix4(MERGE_MAT4);
      }
      prepared.push(g);
    }

    const combined = prepared.length === 1 ? prepared[0] : mergeGeometries(prepared, false);
    if (combined) {
      if (prepared.length > 1) {
        for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
      }
      merged = combined;
      GEO_CACHE.set(cacheKey, merged);
    } else {
      merged = prepared[0] ?? getBoxGeo(0.01, 0.01, 0.01);
      for (let i = 1; i < prepared.length; i++) prepared[i].dispose();
      GEO_CACHE.set(cacheKey, merged);
    }
  }

  const mesh = new THREE.Mesh(merged, mat);
  parent.add(mesh);
  return mesh;
}

let sharedHitboxMat: THREE.MeshBasicMaterial | null = null;
function getInvisibleHitboxMat(): THREE.MeshBasicMaterial {
  if (!sharedHitboxMat) {
    sharedHitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  }
  return sharedHitboxMat;
}

interface SharedEnemyTextures {
  armorBump: THREE.CanvasTexture | null;
  riotShieldColor: THREE.CanvasTexture | null;
  energyHex: THREE.CanvasTexture | null;
  rotorBlur: THREE.CanvasTexture | null;
}

let cachedTextures: SharedEnemyTextures | null = null;

function createArmorBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7e7e7e';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle ballistic cordura / ceramic micro-weave
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const checker = ((x + y) >> 2) & 1;
        ctx.fillStyle = checker ? '#8a8a8a' : '#727272';
        ctx.fillRect(x, y, 4, 4);
      }
    }

    // Beveled composite armor seam lines
    ctx.strokeStyle = '#3f3f3f';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 128);
    ctx.stroke();

    // Recessed armor bolts
    ctx.fillStyle = '#bcbcbc';
    const bolts = [14, 114];
    for (const bx of bolts) {
      for (const by of bolts) {
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createRiotShieldTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Ballistic dark-slate base plate
    const grad = ctx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, '#364357');
    grad.addColorStop(0.5, '#263142');
    grad.addColorStop(1, '#1b2433');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Reinforced perimeter steel trim border
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 496);

    // Tactical horizontal armor ribs
    ctx.fillStyle = '#18202c';
    ctx.fillRect(16, 152, 224, 14);
    ctx.fillRect(16, 372, 224, 14);

    // Central tactical chevron insignia
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(64, 245);
    ctx.lineTo(128, 206);
    ctx.lineTo(192, 245);
    ctx.moveTo(64, 282);
    ctx.lineTo(128, 243);
    ctx.lineTo(192, 282);
    ctx.stroke();

    // Subtle tactical stencil bars
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.fillRect(58, 315, 140, 10);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillRect(92, 336, 72, 8);

    // Bold yellow-black hazard warning chevron stripe across bottom skirt!
    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 396, 228, 96);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14, 396, 228, 96);
    ctx.fillStyle = '#0f172a';
    for (let sx = -120; sx < 380; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, 492);
      ctx.lineTo(sx + 22, 492);
      ctx.lineTo(sx + 68, 396);
      ctx.lineTo(sx + 46, 396);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Armor bolts along vertical sides
    ctx.fillStyle = '#cbd5e1';
    for (let y = 32; y <= 480; y += 56) {
      ctx.beginPath();
      ctx.arc(24, y, 4.5, 0, Math.PI * 2);
      ctx.arc(232, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEnergyHexTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);

    // Soft vertical edge fade so cylinder bands blend seamlessly
    const vGrad = ctx.createLinearGradient(0, 0, 0, 128);
    vGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
    vGrad.addColorStop(0.18, 'rgba(255,255,255,0.28)');
    vGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    vGrad.addColorStop(0.82, 'rgba(255,255,255,0.28)');
    vGrad.addColorStop(1, 'rgba(255,255,255,0.85)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 256, 128);

    // Crisp honeycomb energy grid
    const r = 14;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.8;

    for (let col = -1; col < 14; col++) {
      for (let row = -1; row < 7; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + Math.cos(ang) * (r - 1);
          const py = cy + Math.sin(ang) * (r - 1);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createRotorBlurTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const cx = 64;
    const cy = 64;

    // Translucent spinning rotor blur disc with amber-orange blade tip glow ring
    const radial = ctx.createRadialGradient(cx, cy, 8, cx, cy, 60);
    radial.addColorStop(0, 'rgba(226, 232, 240, 0.62)');
    radial.addColorStop(0.55, 'rgba(148, 163, 184, 0.30)');
    radial.addColorStop(0.88, 'rgba(249, 115, 22, 0.58)');
    radial.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
    ctx.fillStyle = radial;
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();

    // Motion-blurred crossed carbon blade silhouettes
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI * 0.5);
      const bladeGrad = ctx.createLinearGradient(-56, 0, 56, 0);
      bladeGrad.addColorStop(0, 'rgba(255, 180, 100, 0.80)');
      bladeGrad.addColorStop(0.2, 'rgba(30, 41, 59, 0.74)');
      bladeGrad.addColorStop(0.8, 'rgba(30, 41, 59, 0.74)');
      bladeGrad.addColorStop(1, 'rgba(255, 180, 100, 0.80)');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.moveTo(-56, -7);
      ctx.lineTo(56, -3);
      ctx.lineTo(56, 7);
      ctx.lineTo(-56, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getSharedTextures(): SharedEnemyTextures {
  if (!cachedTextures) {
    cachedTextures = {
      armorBump: createArmorBumpTexture(),
      riotShieldColor: createRiotShieldTexture(),
      energyHex: createEnergyHexTexture(),
      rotorBlur: createRotorBlurTexture(),
    };
  }
  return cachedTextures;
}

// ============================================================================
// 3. INTERNAL RIG REGISTRY & ZERO-GC MATERIAL FLASH TRACKING
// ============================================================================

export const ENEMY_GLB_PATHS: Record<EnemyArchetypeId, string> = {
  scout_drone: 'models/enemies/enemy_scout_drone.glb',
  assault_trooper: 'models/enemies/enemy_trooper.glb',
  shield_breacher: 'models/enemies/enemy_breacher.glb',
  sniper_ghost: 'models/enemies/enemy_trooper.glb',
  heavy_juggernaut: 'models/enemies/enemy_juggernaut.glb',
  boss_commander: 'models/enemies/enemy_boss_commander.glb',
};

const UNIQUE_ENEMY_GLB_PATHS: string[] = Array.from(new Set(Object.values(ENEMY_GLB_PATHS)));

/**
 * Warms the shared GLTFLoader cache for all 5 realistic Blender enemy `.glb` models.
 */
export function preloadEnemyGlbs(): void {
  preloadGlbTemplates(UNIQUE_ENEMY_GLB_PATHS);
}

interface FlashTarget {
  mat: THREE.MeshStandardMaterial;
  baseR: number;
  baseG: number;
  baseB: number;
  baseIntensity: number;
}

interface InternalEnemyRig {
  archetypeId: EnemyArchetypeId;
  group: THREE.Group;
  bodyRoot: THREE.Group;
  torsoGroup?: THREE.Object3D;
  headPivot?: THREE.Object3D;
  leftLegPivot?: THREE.Object3D;
  rightLegPivot?: THREE.Object3D;
  leftArmPivot?: THREE.Object3D;
  rightArmPivot?: THREE.Object3D;
  weaponGroup?: THREE.Object3D;

  // Base resting transforms for smooth state blending
  baseBodyY: number;
  baseTorsoY: number;
  baseWeaponZ: number;
  baseLeftArmRotX: number;
  baseLeftArmRotY: number;
  baseLeftArmRotZ: number;
  baseRightArmRotX: number;
  baseRightArmRotY: number;
  baseRightArmRotZ: number;

  // Archetype-specific articulated subparts
  rotorDiscs?: THREE.Object3D[];
  gimbalGroup?: THREE.Object3D;
  scanCone?: THREE.Mesh;
  scanConeMat?: THREE.MeshBasicMaterial;
  shieldAssembly?: THREE.Object3D;
  shieldViewportMat?: THREE.MeshBasicMaterial;
  shieldEmissiveMats?: THREE.MeshStandardMaterial[];
  shieldCollider?: THREE.Object3D;
  laserBeam?: THREE.Mesh;
  laserMat?: THREE.MeshBasicMaterial;
  laserGlint?: THREE.Mesh;
  capePanels?: THREE.Object3D[];
  rotaryBarrelGroup?: THREE.Object3D;
  ventMats?: THREE.MeshStandardMaterial[];
  shieldRing?: THREE.Mesh;
  shieldRingMat?: THREE.MeshBasicMaterial;
  innerAuraRing?: THREE.Object3D;
  outerAuraRing?: THREE.Object3D;
  pylonOrbs?: THREE.Group[];
  pylonCoreMats?: THREE.MeshBasicMaterial[];

  // Realistic Blender GLB hot-swap handle & mobile contact shadow
  glbSwapHandle?: GlbSwapHandle;
  contactShadow?: THREE.Mesh;

  // Per-instance disposable materials & hit-flash bindings
  ownedMaterials: THREE.Material[];
  flashTargets: FlashTarget[];

  // Mutable scalar animation state (zero allocations per frame)
  phaseOffset: number;
  walkPhase: number;
  aimBlend: number;
  fireRecoil: number;
  hitStagger: number;
  downProgress: number;
  barrelSpinVel: number;
  shieldActive: boolean;
  hitFlashAmount: number;
  disposed: boolean;
}

const RIG_MAP = new WeakMap<Enemy3DHandle, InternalEnemyRig>();
let nextPhaseSeed = 0;

interface MaterialFactory {
  std: (
    params: THREE.MeshStandardMaterialParameters,
    flashable?: boolean
  ) => THREE.MeshStandardMaterial;
  basic: (params: THREE.MeshBasicMaterialParameters) => THREE.MeshBasicMaterial;
  owned: THREE.Material[];
  flashTargets: FlashTarget[];
}

function createMaterialFactory(): MaterialFactory {
  const owned: THREE.Material[] = [];
  const flashTargets: FlashTarget[] = [];

  return {
    owned,
    flashTargets,
    std(params, flashable = true) {
      const mat = new THREE.MeshStandardMaterial(params);
      owned.push(mat);
      if (flashable) {
        flashTargets.push({
          mat,
          baseR: mat.emissive.r,
          baseG: mat.emissive.g,
          baseB: mat.emissive.b,
          baseIntensity: mat.emissiveIntensity,
        });
      }
      return mat;
    },
    basic(params) {
      const mat = new THREE.MeshBasicMaterial(params);
      owned.push(mat);
      return mat;
    },
  };
}

function placeMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    m.rotation.set(rx, ry, rz);
  }
  parent.add(m);
  return m;
}

function buildOverheadHpBar(
  mf: MaterialFactory,
  yHeight: number,
  fillHex: number,
  accentHex: number,
  widthScale = 1
): { hpBarGroup: THREE.Group; hpBarFill: THREE.Mesh } {
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, yHeight, 0);
  if (widthScale !== 1) {
    hpBarGroup.scale.setScalar(widthScale);
  }

  // Crisp subtle tactical accent border frame
  const borderMat = mf.basic({
    color: accentHex,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  placeMesh(hpBarGroup, getPlaneGeo(1.18, 0.19), borderMat, 0, 0, -0.006);

  // Dark matte backing
  const bgMat = mf.basic({
    color: 0x090f1a,
    side: THREE.DoubleSide,
  });
  placeMesh(hpBarGroup, getPlaneGeo(1.12, 0.14), bgMat, 0, 0, 0);

  // Exact 1.06 width fill bar matching TacticalRoamArena3D formula: position.x = -(1 - frac) * 0.53
  const fillMat = mf.basic({
    color: fillHex,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const hpBarFill = placeMesh(hpBarGroup, getPlaneGeo(1.06, 0.1), fillMat, 0, 0, 0.01);

  return { hpBarGroup, hpBarFill };
}

function createHitboxMesh(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  userData: Record<string, unknown>
): THREE.Mesh {
  const mesh = new THREE.Mesh(getBoxGeo(w, h, d), getInvisibleHitboxMat());
  mesh.position.set(x, y, z);
  mesh.userData = userData;
  return mesh;
}

// ============================================================================
// 4. SHARED MERGED HUMANOID LIMB & TACTICAL WEAPON SUB-BUILDERS
// ============================================================================

interface LegBuildOpts {
  cacheKey: string;
  isMobile: boolean;
  hipX: number;
  hipY: number;
  thighW: number;
  thighH: number;
  shinW: number;
  shinH: number;
  bootW: number;
  bootH: number;
  bootD: number;
  fatigueMat: THREE.Material;
  armorMat: THREE.Material;
  kneeMat: THREE.Material;
  bootMat: THREE.Material;
  addHydraulics?: boolean;
  metalMat?: THREE.Material;
}

function buildArticulatedLegs(
  bodyRoot: THREE.Group,
  opts: LegBuildOpts
): { leftLegPivot: THREE.Group; rightLegPivot: THREE.Group } {
  const mobTag = opts.isMobile ? 'm' : 'd';

  const buildOneLeg = (side: 1 | -1): THREE.Group => {
    const sideTag = side > 0 ? 'L' : 'R';
    const pivot = new THREE.Group();
    pivot.position.set(side * opts.hipX, opts.hipY, 0);
    bodyRoot.add(pivot);

    const thighY = -opts.thighH * 0.5;
    const kneeY = -opts.thighH - 0.01;
    const shinY = -opts.thighH - opts.shinH * 0.5;
    const bootCenterY = -(opts.hipY - opts.bootH * 0.5);

    // 1. Upper thigh combat trouser
    placeMesh(
      pivot,
      getBevelGeo(opts.thighW, opts.thighH, opts.thighW * 1.08, 0.032, opts.isMobile),
      opts.fatigueMat,
      0,
      thighY,
      0
    );

    // 2. Merged leg armor plates (outer thigh plate + lower shin greave -> 1 draw call!)
    placeMerged(pivot, `leg_armor:${opts.cacheKey}:${sideTag}:${mobTag}`, opts.armorMat, () => [
      {
        geo: getBevelGeo(0.055, opts.thighH * 0.58, opts.thighW * 0.72, 0.016, opts.isMobile),
        x: side * (opts.thighW * 0.5 + 0.014),
        y: thighY + 0.02,
        z: 0.01,
      },
      {
        geo: getBevelGeo(opts.shinW, opts.shinH, opts.shinW * 1.06, 0.028, opts.isMobile),
        x: 0,
        y: shinY,
        z: -0.01,
      },
    ]);

    // 3. Merged knee guard + reinforced boot toe cap (1 draw call!)
    placeMerged(pivot, `leg_knee:${opts.cacheKey}:${sideTag}:${mobTag}`, opts.kneeMat, () => {
      const parts: MergePartSpec[] = [
        {
          geo: getBevelGeo(opts.shinW * 0.92, 0.13, 0.085, 0.024, opts.isMobile),
          x: 0,
          y: kneeY,
          z: opts.shinW * 0.48,
        },
      ];
      if (!opts.isMobile) {
        parts.push({
          geo: getBevelGeo(opts.bootW * 0.9, opts.bootH * 0.55, opts.bootD * 0.36, 0.02, opts.isMobile),
          x: 0,
          y: bootCenterY - opts.bootH * 0.16,
          z: opts.bootD * 0.42,
        });
      }
      return parts;
    });

    // 4. Optional external exo-hydraulic piston along outer shin/thigh
    if (opts.addHydraulics && opts.metalMat && !opts.isMobile) {
      placeMesh(
        pivot,
        getCylGeo(0.022, 0.022, opts.thighH + opts.shinH * 0.75, 8),
        opts.metalMat,
        side * (opts.thighW * 0.56),
        -opts.thighH * 0.88,
        -0.05
      );
    }

    // 5. Combat boot anchored cleanly so boot bottom touches y = 0
    placeMesh(
      pivot,
      getBevelGeo(opts.bootW, opts.bootH, opts.bootD, 0.028, opts.isMobile),
      opts.bootMat,
      0,
      bootCenterY,
      opts.bootD * 0.15
    );

    return pivot;
  };

  return {
    leftLegPivot: buildOneLeg(1),
    rightLegPivot: buildOneLeg(-1),
  };
}

function buildAssaultCarbine(
  isMobile: boolean,
  gunDarkMat: THREE.Material,
  gunSteelMat: THREE.Material,
  accentGlowMat: THREE.Material
): THREE.Group {
  const gun = new THREE.Group();
  const tag = isMobile ? 'm' : 'd';

  // Merged receiver + stock + pistol grip + muzzle brake (1 draw call!)
  placeMerged(gun, `wpn_carbine_dark:${tag}`, gunDarkMat, () => [
    { geo: getBevelGeo(0.075, 0.115, 0.44, 0.014, isMobile), y: 0, z: 0.14 },
    { geo: getBoxGeo(0.052, 0.11, 0.22), y: -0.01, z: -0.17 },
    { geo: getBoxGeo(0.044, 0.12, 0.056), y: -0.10, z: 0.02, rx: -0.26 },
    { geo: getCylGeo(0.024, 0.024, 0.07, 8), y: 0.012, z: 0.81, rx: Math.PI / 2 },
  ]);

  // Merged vented rail handguard + barrel + angled magazine + optic housing (1 draw call!)
  placeMerged(gun, `wpn_carbine_steel:${tag}`, gunSteelMat, () => [
    { geo: getBevelGeo(0.068, 0.088, 0.28, 0.012, isMobile), y: 0.01, z: 0.46 },
    { geo: getCylGeo(0.016, 0.018, 0.24, 8), y: 0.012, z: 0.68, rx: Math.PI / 2 },
    { geo: getBoxGeo(0.044, 0.19, 0.075), y: -0.13, z: 0.22, rx: 0.24 },
    { geo: getBoxGeo(0.054, 0.062, 0.11), y: 0.088, z: 0.16 },
  ]);

  // Glowing reflex optic dot
  placeMesh(gun, getBoxGeo(0.028, 0.024, 0.018), accentGlowMat, 0, 0.09, 0.22);
  return gun;
}

function buildCompactSMG(
  isMobile: boolean,
  gunDarkMat: THREE.Material,
  gunSteelMat: THREE.Material,
  accentGlowMat: THREE.Material
): THREE.Group {
  const gun = new THREE.Group();
  const tag = isMobile ? 'm' : 'd';

  placeMerged(gun, `wpn_smg_dark:${tag}`, gunDarkMat, () => [
    { geo: getBevelGeo(0.078, 0.13, 0.34, 0.015, isMobile), y: 0, z: 0.14 },
    { geo: getBoxGeo(0.044, 0.11, 0.052), y: -0.10, z: 0.03, rx: -0.22 },
  ]);

  placeMerged(gun, `wpn_smg_steel:${tag}`, gunSteelMat, () => [
    { geo: getCylGeo(0.024, 0.024, 0.18, 8), y: 0.015, z: 0.39, rx: Math.PI / 2 },
    { geo: getBoxGeo(0.038, 0.21, 0.052), y: -0.15, z: 0.21, rx: 0.14 },
    { geo: getBoxGeo(0.045, 0.044, 0.075), y: 0.085, z: 0.14 },
  ]);

  placeMesh(gun, getBoxGeo(0.022, 0.018, 0.016), accentGlowMat, 0, 0.088, 0.18);
  return gun;
}

function buildSniperRifle(
  isMobile: boolean,
  gunDarkMat: THREE.Material,
  gunSteelMat: THREE.Material,
  scopeLensMat: THREE.Material,
  laserMat: THREE.MeshBasicMaterial,
  laserDotMat: THREE.MeshBasicMaterial
): { gun: THREE.Group; laserBeam: THREE.Mesh; laserGlint: THREE.Mesh } {
  const gun = new THREE.Group();
  const tag = isMobile ? 'm' : 'd';

  // Merged precision stock + receiver + muzzle brake + scope bell + laser PEQ + folded bipod (1 draw call!)
  placeMerged(gun, `wpn_sniper_dark:${tag}`, gunDarkMat, () => {
    const parts: MergePartSpec[] = [
      { geo: getBoxGeo(0.052, 0.11, 0.28), y: -0.01, z: -0.22 },
      { geo: getBevelGeo(0.074, 0.11, 0.44, 0.014, isMobile), y: 0, z: 0.12 },
      { geo: getBevelGeo(0.068, 0.054, 0.12, 0.01, isMobile), y: 0.014, z: 1.24 },
      { geo: getCylGeo(0.038, 0.034, 0.08, 10), y: 0.105, z: 0.42, rx: Math.PI / 2 },
      { geo: getBoxGeo(0.042, 0.042, 0.095), x: 0.048, y: 0.02, z: 0.56 },
    ];
    if (!isMobile) {
      parts.push(
        { geo: getCylGeo(0.01, 0.01, 0.24, 6), x: -0.04, y: -0.05, z: 0.62, rx: Math.PI / 2, rz: 0.18 },
        { geo: getCylGeo(0.01, 0.01, 0.24, 6), x: 0.04, y: -0.05, z: 0.62, rx: Math.PI / 2, rz: -0.18 }
      );
    }
    return parts;
  });

  // Merged fluted handguard + long barrel + sniper mag + variable-zoom scope tube (1 draw call!)
  placeMerged(gun, `wpn_sniper_steel:${tag}`, gunSteelMat, () => [
    { geo: getBevelGeo(0.064, 0.08, 0.36, 0.012, isMobile), y: 0.01, z: 0.50 },
    { geo: getCylGeo(0.016, 0.020, 0.56, 8), y: 0.014, z: 0.94, rx: Math.PI / 2 },
    { geo: getBoxGeo(0.048, 0.13, 0.10), y: -0.10, z: 0.18, rx: 0.08 },
    { geo: getCylGeo(0.032, 0.028, 0.38, 10), y: 0.105, z: 0.22, rx: Math.PI / 2 },
  ]);

  // Glowing emerald scope objective lens
  placeMesh(gun, getCylGeo(0.026, 0.026, 0.015, 10), scopeLensMat, 0, 0.105, 0.46, Math.PI / 2);

  // Crimson laser emitter glare dot + slender red aiming telegraph beam (+Z)
  const laserGlint = placeMesh(gun, getSphereGeo(0.028, 8, 6), laserDotMat, 0.048, 0.02, 0.615);
  const beamLength = 24.0;
  const laserBeam = placeMesh(
    gun,
    getCylGeo(0.008, 0.013, beamLength, 6, true),
    laserMat,
    0.048,
    0.02,
    0.62 + beamLength * 0.5,
    Math.PI / 2
  );
  laserBeam.frustumCulled = false;

  return { gun, laserBeam, laserGlint };
}

function buildRotaryCannon(
  isMobile: boolean,
  gunDarkMat: THREE.Material,
  gunSteelMat: THREE.Material,
  accentMat: THREE.Material
): { gun: THREE.Group; rotaryBarrelGroup: THREE.Group } {
  const gun = new THREE.Group();
  const tag = isMobile ? 'm' : 'd';

  // Heavy motorized receiver block
  placeMesh(gun, getBevelGeo(0.22, 0.24, 0.48, 0.03, isMobile), gunDarkMat, 0, 0, 0.12);

  // Merged chainsaw carry bar + armored barrel shroud (1 draw call!)
  placeMerged(gun, `wpn_rotary_steel:${tag}`, gunSteelMat, () => [
    { geo: getBoxGeo(0.18, 0.032, 0.28), y: 0.18, z: 0.16 },
    { geo: getBoxGeo(0.032, 0.09, 0.04), x: -0.08, y: 0.14, z: 0.04 },
    { geo: getBoxGeo(0.032, 0.09, 0.04), x: 0.08, y: 0.14, z: 0.04 },
    { geo: getCylGeo(0.11, 0.115, 0.14, isMobile ? 10 : 14), y: 0.01, z: 0.40, rx: Math.PI / 2 },
  ]);

  // Oversized cylindrical ammo drum underneath
  placeMesh(gun, getCylGeo(0.145, 0.145, 0.22, isMobile ? 10 : 14), accentMat, 0, -0.18, 0.15, 0, 0, Math.PI / 2);

  // Spinning 4-barrel rotary cluster (all 4 barrels merged into 1 draw call!)
  const rotaryBarrelGroup = new THREE.Group();
  rotaryBarrelGroup.position.set(0, 0.01, 0.46);
  gun.add(rotaryBarrelGroup);

  placeMerged(rotaryBarrelGroup, `wpn_rotary_barrels:${tag}`, gunSteelMat, () => {
    const barrelOffsets: readonly [number, number][] = [
      [0.046, 0.046],
      [-0.046, 0.046],
      [-0.046, -0.046],
      [0.046, -0.046],
    ];
    const barrelLen = 0.66;
    const barrelSegs = isMobile ? 6 : 8;
    return barrelOffsets.map(([bx, by]) => ({
      geo: getCylGeo(0.02, 0.02, barrelLen, barrelSegs),
      x: bx,
      y: by,
      z: barrelLen * 0.5,
      rx: Math.PI / 2,
    }));
  });

  // Dual stabilizer clamp discs along the spinning barrel cluster
  placeMesh(
    rotaryBarrelGroup,
    getCylGeo(0.084, 0.084, 0.036, isMobile ? 10 : 14),
    gunDarkMat,
    0,
    0,
    0.26,
    Math.PI / 2
  );
  placeMesh(
    rotaryBarrelGroup,
    getCylGeo(0.086, 0.086, 0.042, isMobile ? 10 : 14),
    accentMat,
    0,
    0,
    0.58,
    Math.PI / 2
  );

  return { gun, rotaryBarrelGroup };
}

function buildBossCommanderRifle(
  isMobile: boolean,
  obsidianMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const gun = new THREE.Group();
  const tag = isMobile ? 'm' : 'd';

  // Merged obsidian receiver + stock + handguard + heavy barrel + drum mag + sight hood (1 draw call!)
  placeMerged(gun, `wpn_boss_obs:${tag}`, obsidianMat, () => [
    { geo: getBevelGeo(0.095, 0.14, 0.54, 0.018, isMobile), y: 0, z: 0.16 },
    { geo: getBevelGeo(0.068, 0.14, 0.26, 0.014, isMobile), y: -0.01, z: -0.20 },
    { geo: getBevelGeo(0.088, 0.11, 0.36, 0.015, isMobile), y: 0.01, z: 0.56 },
    { geo: getCylGeo(0.022, 0.024, 0.28, 10), y: 0.02, z: 0.84, rx: Math.PI / 2 },
    { geo: getCylGeo(0.105, 0.105, 0.10, isMobile ? 10 : 14), y: -0.14, z: 0.22, rz: Math.PI / 2 },
    { geo: getBoxGeo(0.068, 0.075, 0.15), y: 0.115, z: 0.18 },
  ]);

  // Merged gilded upper rail + underbarrel GL tube + compensator + drum core (1 draw call!)
  placeMerged(gun, `wpn_boss_gold:${tag}`, goldMat, () => [
    { geo: getBoxGeo(0.055, 0.03, 0.48), y: 0.075, z: 0.24 },
    { geo: getCylGeo(0.032, 0.032, 0.32, 10), y: -0.062, z: 0.56, rx: Math.PI / 2 },
    { geo: getBevelGeo(0.064, 0.062, 0.11, 0.01, isMobile), y: 0.02, z: 1.01 },
    { geo: getCylGeo(0.06, 0.06, 0.112, 10), y: -0.14, z: 0.22, rz: Math.PI / 2 },
  ]);

  placeMesh(gun, getBoxGeo(0.042, 0.034, 0.024), glowMat, 0, 0.118, 0.26);
  return gun;
}

// ============================================================================
// 5. SIX BESPOKE 3D ENEMY ARCHETYPE BUILDERS (DRAW-CALL OPTIMIZED)
// ============================================================================

function buildScoutDrone(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const baseBodyY = 2.15;
  const bodyRoot = new THREE.Group();
  bodyRoot.position.set(0, baseBodyY, 0);
  group.add(bodyRoot);

  const carbonMat = mf.std({
    color: 0x243042,
    metalness: 0.58,
    roughness: 0.34,
    bumpMap: tex.armorBump,
    bumpScale: 0.014,
  });
  const carapaceMat = mf.std({
    color: 0x45556e,
    metalness: 0.52,
    roughness: 0.3,
    bumpMap: tex.armorBump,
    bumpScale: 0.012,
  });
  const metalMat = mf.std({ color: 0x94a3b8, metalness: 0.78, roughness: 0.26 });
  const accentMat = mf.std({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.45,
    metalness: 0.35,
    roughness: 0.32,
  });
  const opticEyeMat = mf.basic({ color: 0xff3b30, toneMapped: false });
  const navAmberMat = mf.basic({ color: 0xfb923c, toneMapped: false });
  const navCyanMat = mf.basic({ color: 0x38bdf8, toneMapped: false });
  const rotorDiscMat = mf.basic({
    map: tex.rotorBlur,
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanConeMat = mf.basic({
    color: 0xff5a26,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const armAngles = [Math.PI * 0.24, Math.PI * 0.76, -Math.PI * 0.76, -Math.PI * 0.24];
  const armReach = 0.56;
  const shroudSegs = isMobile ? 10 : 16;
  const shroudArc = Math.PI * 1.18;

  // Helper to build exact tilted pod matrix once during static cache generation
  const makePodMatrix = (ang: number): THREE.Matrix4 => {
    const sx = Math.sin(ang);
    const cz = Math.cos(ang);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(cz * 0.07, 0, -sx * 0.09));
    m.compose(new THREE.Vector3(sx * armReach, 0.065, cz * armReach), q, new THREE.Vector3(1, 1, 1));
    return m;
  };

  // 1. Central carapace canopy
  placeMesh(bodyRoot, getBevelGeo(0.42, 0.10, 0.48, 0.03, isMobile), carapaceMat, 0, 0.08, -0.02);

  // 2. Merged X-frame carbon chassis + nose cowl + 4 diagonal arms + 4 tilted motor pods (1 draw call!)
  placeMerged(bodyRoot, `drone_carbon:${tag}`, carbonMat, () => {
    const parts: MergePartSpec[] = [
      { geo: getCylGeo(0.24, 0.28, 0.14, 8) },
      { geo: getBevelGeo(0.22, 0.08, 0.20, 0.025, isMobile), y: 0.045, z: 0.24, rx: 0.16 },
    ];
    for (let i = 0; i < 4; i++) {
      const ang = armAngles[i];
      const armMat = new THREE.Matrix4().makeRotationY(ang);
      const localArm = new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.03, armReach * 0.5),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.07, 0, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      armMat.multiply(localArm);
      parts.push({ geo: getBevelGeo(0.055, 0.042, armReach, 0.012, isMobile), matrix: armMat });

      const podMat = makePodMatrix(ang);
      parts.push({ geo: getCylGeo(0.056, 0.062, 0.085, isMobile ? 8 : 12), matrix: podMat });
    }
    return parts;
  });

  // 3. Merged orange faction chevron + all 4 outward-wrapped protective rotor bumper shrouds (1 draw call!)
  placeMerged(bodyRoot, `drone_accent:${tag}`, accentMat, () => {
    const parts: MergePartSpec[] = [{ geo: getBoxGeo(0.32, 0.022, 0.12), y: 0.135, z: 0.04 }];
    for (let i = 0; i < 4; i++) {
      const ang = armAngles[i];
      const podMat = makePodMatrix(ang);
      const shroudLocal = new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.045, 0),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(Math.PI / 2, 0, Math.PI * 0.5 - ang - shroudArc * 0.5)
        ),
        new THREE.Vector3(1, 1, 1)
      );
      podMat.multiply(shroudLocal);
      parts.push({ geo: getTorusGeo(0.245, 0.015, 6, shroudSegs, shroudArc), matrix: podMat });
    }
    return parts;
  });

  // 4. Merged 4 brushless motor bells + dual rear telemetry whip antennas (1 draw call!)
  placeMerged(bodyRoot, `drone_metal:${tag}`, metalMat, () => {
    const parts: MergePartSpec[] = [];
    for (let i = 0; i < 4; i++) {
      const podMat = makePodMatrix(armAngles[i]);
      podMat.multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0));
      parts.push({ geo: getCylGeo(0.044, 0.044, 0.03, isMobile ? 8 : 12), matrix: podMat });
    }
    if (!isMobile) {
      parts.push(
        { geo: getCylGeo(0.008, 0.011, 0.26, 6), x: -0.11, y: 0.19, z: -0.22, rx: -0.34 },
        { geo: getCylGeo(0.008, 0.011, 0.26, 6), x: 0.11, y: 0.19, z: -0.22, rx: -0.34 }
      );
    }
    return parts;
  });

  // 5. Merged forward amber LEDs + nose bar (1 draw call) and rear cyan nav LEDs (1 draw call)
  placeMerged(bodyRoot, `drone_nav_amber:${tag}`, navAmberMat, () => {
    const parts: MergePartSpec[] = [{ geo: getBoxGeo(0.16, 0.024, 0.03), y: 0.065, z: 0.34 }];
    for (let i = 0; i < 4; i++) {
      if (Math.cos(armAngles[i]) > 0) {
        const podMat = makePodMatrix(armAngles[i]);
        podMat.multiply(new THREE.Matrix4().makeTranslation(0, -0.05, 0));
        parts.push({ geo: getSphereGeo(0.024, 6, 6), matrix: podMat });
      }
    }
    return parts;
  });
  placeMerged(bodyRoot, `drone_nav_cyan:${tag}`, navCyanMat, () => {
    const parts: MergePartSpec[] = [];
    for (let i = 0; i < 4; i++) {
      if (Math.cos(armAngles[i]) <= 0) {
        const podMat = makePodMatrix(armAngles[i]);
        podMat.multiply(new THREE.Matrix4().makeTranslation(0, -0.05, 0));
        parts.push({ geo: getSphereGeo(0.024, 6, 6), matrix: podMat });
      }
    }
    return parts;
  });

  // 6. 4 Independently Spinning Translucent Rotor Discs (tilted cleanly with each motor pod!)
  const rotorDiscs: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const ang = armAngles[i];
    const sx = Math.sin(ang);
    const cz = Math.cos(ang);
    const rotorMount = new THREE.Group();
    rotorMount.position.set(sx * armReach, 0.065, cz * armReach);
    rotorMount.rotation.set(cz * 0.07, 0, -sx * 0.09);
    bodyRoot.add(rotorMount);

    const rotorSpin = new THREE.Group();
    rotorSpin.position.set(0, 0.072, 0);
    rotorMount.add(rotorSpin);
    placeMesh(rotorSpin, getCylGeo(0.23, 0.23, 0.005, isMobile ? 12 : 18), rotorDiscMat, 0, 0, 0);
    if (!isMobile) {
      placeMerged(rotorSpin, 'drone_blades', carbonMat, () => [
        { geo: getBoxGeo(0.42, 0.008, 0.03), y: 0.006 },
        { geo: getBoxGeo(0.03, 0.008, 0.42), y: 0.006 },
      ]);
    }
    rotorDiscs.push(rotorSpin);
  }

  // 7. Under-slung Stabilized Gimbal Optic Eye (Unmistakable glowing weakpoint!)
  const gimbalGroup = new THREE.Group();
  gimbalGroup.position.set(0, -0.115, 0.06);
  bodyRoot.add(gimbalGroup);

  placeMesh(gimbalGroup, getBoxGeo(0.18, 0.04, 0.06), metalMat, 0, 0.055, 0);
  placeMesh(gimbalGroup, getSphereGeo(0.125, isMobile ? 10 : 14, isMobile ? 8 : 10), carbonMat, 0, -0.03, 0);
  placeMesh(gimbalGroup, getTorusGeo(0.078, 0.016, 6, isMobile ? 10 : 14), accentMat, 0, -0.03, 0.095);
  const eyeMesh = placeMesh(gimbalGroup, getSphereGeo(0.072, 10, 8), opticEyeMat, 0, -0.03, 0.095);
  eyeMesh.scale.set(1, 1, 0.55);

  // Subtle downward tactical scan cone underneath the optic gimbal
  const scanCone = placeMesh(
    gimbalGroup,
    getConeGeo(0.56, 1.52, isMobile ? 10 : 16, true),
    scanConeMat,
    0,
    -0.84,
    0.16,
    0.16
  );

  // Raycast hitboxes parented inside bodyRoot so they track hover bob & crash-down
  const bodyHitbox = createHitboxMesh(1.24, 0.46, 1.24, 0, 0.04, 0, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'scout_drone',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.44, 0.38, 0.44, 0, -0.14, 0.09, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'scout_drone',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.74, 0xfb923c, 0xf97316, 0.92);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'scout_drone',
    group,
    bodyRoot,
    baseBodyY,
    baseTorsoY: 0,
    baseWeaponZ: 0,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    rotorDiscs,
    gimbalGroup,
    scanCone,
    scanConeMat,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: false,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, hpBarFill, hpBarGroup };
}

function buildAssaultTrooper(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const oliveArmorMat = mf.std({
    color: 0x4d6346,
    metalness: 0.28,
    roughness: 0.52,
    bumpMap: tex.armorBump,
    bumpScale: 0.016,
  });
  const charcoalMat = mf.std({ color: 0x2b3646, metalness: 0.22, roughness: 0.68 });
  const tanGearMat = mf.std({ color: 0x9c865b, metalness: 0.16, roughness: 0.62 });
  const gunDarkMat = mf.std({ color: 0x18202c, metalness: 0.72, roughness: 0.3 });
  const gunSteelMat = mf.std({ color: 0x475569, metalness: 0.76, roughness: 0.28 });
  const amberVisorMat = mf.basic({ color: 0xfbbf24, toneMapped: false });

  // Articulated legs
  const { leftLegPivot, rightLegPivot } = buildArticulatedLegs(bodyRoot, {
    cacheKey: 'trooper',
    isMobile,
    hipX: 0.145,
    hipY: 0.86,
    thighW: 0.185,
    thighH: 0.4,
    shinW: 0.155,
    shinH: 0.34,
    bootW: 0.17,
    bootH: 0.14,
    bootD: 0.29,
    fatigueMat: charcoalMat,
    armorMat: oliveArmorMat,
    kneeMat: tanGearMat,
    bootMat: gunDarkMat,
  });

  // Tactical duty belt & pelvis armor
  placeMesh(bodyRoot, getBevelGeo(0.46, 0.16, 0.28, 0.03, isMobile), charcoalMat, 0, 0.9, 0);
  placeMesh(bodyRoot, getBoxGeo(0.48, 0.07, 0.30), tanGearMat, 0, 0.91, 0);

  // Articulated upper torso (merged by material for crisp low draw-call count!)
  const baseTorsoY = 0.95;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, baseTorsoY, 0);
  bodyRoot.add(torsoGroup);

  placeMerged(torsoGroup, `trp_torso_char:${tag}`, charcoalMat, () => [
    { geo: getBevelGeo(0.48, 0.56, 0.28, 0.04, isMobile), y: 0.28 },
    { geo: getCylGeo(0.105, 0.13, 0.1, 10), y: 0.58 },
  ]);
  placeMerged(torsoGroup, `trp_torso_olive:${tag}`, oliveArmorMat, () => [
    { geo: getBevelGeo(0.41, 0.42, 0.095, 0.026, isMobile), y: 0.31, z: 0.145 },
    { geo: getBevelGeo(0.36, 0.42, 0.15, 0.03, isMobile), y: 0.3, z: -0.185 },
  ]);
  placeMerged(torsoGroup, `trp_torso_tan:${tag}`, tanGearMat, () => [
    { geo: getBevelGeo(0.095, 0.14, 0.06, 0.014, isMobile), x: -0.115, y: 0.18, z: 0.205 },
    { geo: getBevelGeo(0.095, 0.14, 0.06, 0.014, isMobile), x: 0, y: 0.18, z: 0.205 },
    { geo: getBevelGeo(0.095, 0.14, 0.06, 0.014, isMobile), x: 0.115, y: 0.18, z: 0.205 },
  ]);
  placeMesh(torsoGroup, getBoxGeo(0.14, 0.026, 0.02), amberVisorMat, 0, 0.44, 0.198);
  if (!isMobile) {
    placeMesh(torsoGroup, getCylGeo(0.007, 0.009, 0.34, 6), gunSteelMat, 0.16, 0.62, -0.22, -0.16);
  }

  // Detailed FAST ballistic helmet + glowing amber tactical visor/NVG slit
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0);
  torsoGroup.add(headPivot);

  placeMesh(headPivot, getSphereGeo(0.145, 12, 10), charcoalMat, 0, 0.14, 0);
  placeMerged(headPivot, `trp_head_dark:${tag}`, gunDarkMat, () => [
    { geo: getBevelGeo(0.175, 0.11, 0.14, 0.025, isMobile), y: 0.075, z: 0.085 },
    { geo: getBoxGeo(0.09, 0.07, 0.06), y: 0.245, z: 0.165 },
  ]);
  placeMerged(headPivot, `trp_head_helmet:${tag}`, oliveArmorMat, () => [
    {
      geo: getSphereGeo(0.178, isMobile ? 10 : 14, isMobile ? 8 : 10),
      y: 0.19,
      z: -0.01,
      sx: 1.04,
      sy: 0.92,
      sz: 1.12,
    },
  ]);
  placeMerged(headPivot, `trp_head_rails:${tag}`, tanGearMat, () => [
    { geo: getBoxGeo(0.035, 0.06, 0.16), x: -0.175, y: 0.16, z: 0.01 },
    { geo: getBoxGeo(0.035, 0.06, 0.16), x: 0.175, y: 0.16, z: 0.01 },
  ]);
  // Bright glowing amber NVG/visor bar + twin NVG optic tubes (1 draw call!)
  placeMerged(headPivot, `trp_head_visor:${tag}`, amberVisorMat, () => [
    { geo: getBevelGeo(0.245, 0.072, 0.07, 0.016, isMobile), y: 0.155, z: 0.138 },
    { geo: getCylGeo(0.024, 0.024, 0.055, 8), x: -0.055, y: 0.245, z: 0.20, rx: Math.PI / 2 },
    { geo: getCylGeo(0.024, 0.024, 0.055, 8), x: 0.055, y: 0.245, z: 0.20, rx: Math.PI / 2 },
  ]);

  // Articulated Left Arm (neutral symmetric pauldron + support arm reaching across to rifle handguard)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.32, 0.47, 0.02);
  torsoGroup.add(leftArmPivot);
  placeMesh(leftArmPivot, getBevelGeo(0.18, 0.16, 0.22, 0.032, isMobile), oliveArmorMat, 0.02, 0.02, 0);
  placeMesh(leftArmPivot, getBoxGeo(0.04, 0.025, 0.16), amberVisorMat, 0.105, 0.03, 0);
  placeMesh(leftArmPivot, getBevelGeo(0.13, 0.28, 0.135, 0.024, isMobile), charcoalMat, -0.06, -0.10, 0.10, -0.78, -0.35);
  placeMesh(leftArmPivot, getBevelGeo(0.115, 0.115, 0.40, 0.022, isMobile), tanGearMat, -0.29, -0.18, 0.35, 0.06, -0.84);

  // Articulated Right Arm + Held Tactical Assault Carbine (+Z forward)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.32, 0.47, 0.02);
  torsoGroup.add(rightArmPivot);
  placeMesh(rightArmPivot, getBevelGeo(0.18, 0.16, 0.22, 0.032, isMobile), oliveArmorMat, -0.02, 0.02, 0);
  placeMesh(rightArmPivot, getBoxGeo(0.04, 0.025, 0.16), amberVisorMat, -0.105, 0.03, 0);
  placeMesh(rightArmPivot, getBevelGeo(0.13, 0.27, 0.135, 0.024, isMobile), charcoalMat, 0.01, -0.12, 0.05, -0.40);
  placeMesh(rightArmPivot, getBevelGeo(0.115, 0.115, 0.24, 0.022, isMobile), tanGearMat, 0.08, -0.22, 0.16, 0, 0.62);

  const baseWeaponZ = 0.20;
  const weaponGroup = buildAssaultCarbine(isMobile, gunDarkMat, gunSteelMat, amberVisorMat);
  weaponGroup.position.set(0.14, -0.17, baseWeaponZ);
  rightArmPivot.add(weaponGroup);

  // Raycast hitboxes inside bodyRoot
  const bodyHitbox = createHitboxMesh(0.96, 1.46, 0.80, 0, 0.78, 0.04, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'assault_trooper',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.58, 0.50, 0.58, 0, 1.74, 0.03, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'assault_trooper',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.26, 0xf43f5e, 0xf59e0b, 1.0);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'assault_trooper',
    group,
    bodyRoot,
    torsoGroup,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    baseBodyY: 0,
    baseTorsoY,
    baseWeaponZ,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: false,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, hpBarFill, hpBarGroup };
}

function buildShieldBreacher(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  shieldMesh: THREE.Object3D;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const slateArmorMat = mf.std({
    color: 0x2f3c4f,
    metalness: 0.45,
    roughness: 0.4,
    bumpMap: tex.armorBump,
    bumpScale: 0.018,
  });
  const darkFatigueMat = mf.std({ color: 0x1e2736, metalness: 0.25, roughness: 0.62 });
  const gunmetalMat = mf.std({ color: 0x52637a, metalness: 0.72, roughness: 0.28 });
  const hazardYellowMat = mf.std({ color: 0xeab308, metalness: 0.25, roughness: 0.42 });
  const shieldPlateMat = mf.std({
    color: 0xffffff,
    map: tex.riotShieldColor,
    metalness: 0.5,
    roughness: 0.36,
    bumpMap: tex.armorBump,
    bumpScale: 0.015,
  });
  const shieldSideMat = mf.std({
    color: 0x263244,
    metalness: 0.54,
    roughness: 0.34,
    bumpMap: tex.armorBump,
    bumpScale: 0.016,
  });
  const cyanGlowMat = mf.basic({ color: 0x38bdf8, toneMapped: false });
  const shieldViewportMat = mf.basic({ color: 0x7dd3fc, toneMapped: false });

  // Heavy sturdy breacher legs
  const { leftLegPivot, rightLegPivot } = buildArticulatedLegs(bodyRoot, {
    cacheKey: 'breacher',
    isMobile,
    hipX: 0.165,
    hipY: 0.88,
    thighW: 0.215,
    thighH: 0.41,
    shinW: 0.185,
    shinH: 0.34,
    bootW: 0.195,
    bootH: 0.15,
    bootD: 0.31,
    fatigueMat: darkFatigueMat,
    armorMat: slateArmorMat,
    kneeMat: gunmetalMat,
    bootMat: darkFatigueMat,
  });

  // Heavy ballistic pelvis guard
  placeMesh(bodyRoot, getBevelGeo(0.52, 0.18, 0.32, 0.035, isMobile), slateArmorMat, 0, 0.92, 0);
  placeMesh(bodyRoot, getBevelGeo(0.24, 0.16, 0.08, 0.02, isMobile), gunmetalMat, 0, 0.86, 0.16);

  // Heavy armored torso
  const baseTorsoY = 0.98;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, baseTorsoY, 0);
  bodyRoot.add(torsoGroup);

  placeMesh(torsoGroup, getBevelGeo(0.56, 0.60, 0.34, 0.045, isMobile), darkFatigueMat, 0, 0.30, 0);
  placeMerged(torsoGroup, `brc_torso_slate:${tag}`, slateArmorMat, () => [
    { geo: getBevelGeo(0.49, 0.48, 0.12, 0.03, isMobile), y: 0.32, z: 0.16 },
    { geo: getBevelGeo(0.44, 0.46, 0.18, 0.032, isMobile), y: 0.31, z: -0.20 },
  ]);
  placeMesh(torsoGroup, getCylGeo(0.16, 0.19, 0.13, 12), gunmetalMat, 0, 0.60, 0.01);

  // Heavy Altyn blast helmet + recessed glowing cyan eye slit
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.66, 0);
  torsoGroup.add(headPivot);

  placeMerged(headPivot, `brc_head_dome:${tag}`, slateArmorMat, () => [
    {
      geo: getSphereGeo(0.195, isMobile ? 10 : 14, isMobile ? 8 : 10),
      y: 0.17,
      z: -0.01,
      sx: 1.06,
      sy: 0.96,
      sz: 1.1,
    },
  ]);
  placeMesh(headPivot, getBevelGeo(0.29, 0.22, 0.10, 0.025, isMobile), gunmetalMat, 0, 0.145, 0.145);
  placeMesh(headPivot, getBoxGeo(0.22, 0.056, 0.035), cyanGlowMat, 0, 0.165, 0.195);
  placeMesh(headPivot, getBoxGeo(0.06, 0.03, 0.18), hazardYellowMat, 0, 0.355, 0);

  // Left Arm carrying the LARGE CURVED-BEVEL BALLISTIC RIOT SHIELD!
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.37, 0.48, 0.04);
  torsoGroup.add(leftArmPivot);

  placeMesh(leftArmPivot, getBevelGeo(0.22, 0.20, 0.26, 0.038, isMobile), slateArmorMat, 0.03, 0.02, 0);
  placeMesh(leftArmPivot, getBoxGeo(0.04, 0.035, 0.18), cyanGlowMat, 0.135, 0.04, 0);
  placeMesh(leftArmPivot, getBevelGeo(0.15, 0.30, 0.16, 0.026, isMobile), darkFatigueMat, 0, -0.15, 0.08, -0.55);
  placeMesh(leftArmPivot, getBevelGeo(0.14, 0.24, 0.14, 0.024, isMobile), gunmetalMat, -0.04, -0.22, 0.28, -1.35);

  // Curved-Bevel Ballistic Riot Shield Assembly (merged by material -> only 4 draw calls!)
  const shieldAssembly = new THREE.Group();
  shieldAssembly.position.set(-0.22, -0.32, 0.48);
  shieldAssembly.rotation.y = -0.14;
  leftArmPivot.add(shieldAssembly);

  // 1. Center textured ballistic riot plate (hazard chevron stripe + stencil)
  placeMesh(shieldAssembly, getBevelGeo(0.56, 1.26, 0.072, 0.018, isMobile), shieldPlateMat, 0, 0, 0);
  // 2. Merged angled left + right curved bevel wrap wings (1 draw call!)
  placeMerged(shieldAssembly, `brc_shield_wings:${tag}`, shieldSideMat, () => [
    { geo: getBevelGeo(0.23, 1.22, 0.064, 0.016, isMobile), x: 0.355, z: -0.055, ry: -0.44 },
    { geo: getBevelGeo(0.23, 1.22, 0.064, 0.016, isMobile), x: -0.355, z: -0.055, ry: 0.44 },
  ]);
  // 3. Merged reinforced steel top/bottom ram bars + viewport bezel frame (1 draw call!)
  placeMerged(shieldAssembly, `brc_shield_steel:${tag}`, gunmetalMat, () => [
    { geo: getBevelGeo(0.62, 0.07, 0.095, 0.016, isMobile), y: 0.62, z: 0.01 },
    { geo: getBevelGeo(0.62, 0.075, 0.095, 0.016, isMobile), y: -0.62, z: 0.01 },
    { geo: getBevelGeo(0.44, 0.16, 0.05, 0.014, isMobile), y: 0.36, z: 0.036 },
  ]);
  // 4. Merged yellow hazard accent trim rails on angled wings (1 draw call!)
  placeMerged(shieldAssembly, `brc_shield_haz:${tag}`, hazardYellowMat, () => [
    { geo: getBoxGeo(0.20, 0.06, 0.07), x: 0.35, y: -0.44, z: -0.055, ry: -0.44 },
    { geo: getBoxGeo(0.20, 0.06, 0.07), x: -0.35, y: -0.44, z: -0.055, ry: 0.44 },
  ]);
  // 5. Glowing cyan armored glass viewport slit
  placeMesh(shieldAssembly, getBoxGeo(0.36, 0.092, 0.032), shieldViewportMat, 0, 0.36, 0.054);

  // Dedicated raycastable shield collider mesh
  const shieldMesh = createHitboxMesh(0.92, 1.32, 0.22, 0, 0, 0, {
    isHead: false,
    isWeakPoint: false,
    isShield: true,
    archetypeId: 'shield_breacher',
  });
  shieldAssembly.add(shieldMesh);

  // Right Arm + Compact Tactical SMG peeking cleanly on right flank (-X)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.37, 0.48, 0.04);
  torsoGroup.add(rightArmPivot);

  placeMesh(rightArmPivot, getBevelGeo(0.22, 0.20, 0.26, 0.038, isMobile), slateArmorMat, -0.03, 0.02, 0);
  placeMesh(rightArmPivot, getBoxGeo(0.04, 0.035, 0.18), cyanGlowMat, -0.135, 0.04, 0);
  placeMesh(rightArmPivot, getBevelGeo(0.145, 0.28, 0.15, 0.026, isMobile), darkFatigueMat, 0, -0.14, 0.06, -0.48);
  placeMesh(rightArmPivot, getBevelGeo(0.135, 0.25, 0.135, 0.024, isMobile), gunmetalMat, -0.02, -0.22, 0.24, -1.4);

  const baseWeaponZ = 0.34;
  const weaponGroup = buildCompactSMG(isMobile, darkFatigueMat, gunmetalMat, cyanGlowMat);
  weaponGroup.position.set(-0.04, -0.19, baseWeaponZ);
  rightArmPivot.add(weaponGroup);

  // Raycast hitboxes
  const bodyHitbox = createHitboxMesh(1.06, 1.52, 0.86, 0, 0.82, 0.02, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'shield_breacher',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.60, 0.52, 0.60, 0, 1.82, 0.04, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'shield_breacher',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.38, 0x38bdf8, 0xfacc15, 1.06);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'shield_breacher',
    group,
    bodyRoot,
    torsoGroup,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    shieldAssembly,
    shieldViewportMat,
    shieldCollider: shieldMesh,
    baseBodyY: 0,
    baseTorsoY,
    baseWeaponZ,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: true,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, shieldMesh, hpBarFill, hpBarGroup };
}

function buildSniperGhost(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  laserBeam: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const stealthSuitMat = mf.std({ color: 0x1f2733, metalness: 0.22, roughness: 0.66 });
  const cloakMat = mf.std({
    color: 0x293b35,
    metalness: 0.14,
    roughness: 0.78,
    bumpMap: tex.armorBump,
    bumpScale: 0.012,
    side: THREE.DoubleSide,
  });
  const gunDarkMat = mf.std({ color: 0x151c26, metalness: 0.75, roughness: 0.28 });
  const gunSteelMat = mf.std({ color: 0x4b5b70, metalness: 0.78, roughness: 0.26 });
  const emeraldOpticMat = mf.basic({ color: 0x10b981, toneMapped: false });
  const crimsonDotMat = mf.basic({ color: 0xff1e42, toneMapped: false });
  const laserMat = mf.basic({
    color: 0xff1f44,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Agile lean recon legs
  const { leftLegPivot, rightLegPivot } = buildArticulatedLegs(bodyRoot, {
    cacheKey: 'sniper',
    isMobile,
    hipX: 0.135,
    hipY: 0.84,
    thighW: 0.165,
    thighH: 0.39,
    shinW: 0.14,
    shinH: 0.33,
    bootW: 0.155,
    bootH: 0.135,
    bootD: 0.275,
    fatigueMat: stealthSuitMat,
    armorMat: cloakMat,
    kneeMat: gunDarkMat,
    bootMat: gunDarkMat,
  });

  // Recon belt
  placeMesh(bodyRoot, getBevelGeo(0.42, 0.14, 0.25, 0.028, isMobile), stealthSuitMat, 0, 0.87, 0);

  // Lean upper torso + draped tactical shoulder cloak
  const baseTorsoY = 0.92;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, baseTorsoY, 0);
  bodyRoot.add(torsoGroup);

  placeMesh(torsoGroup, getBevelGeo(0.44, 0.54, 0.25, 0.036, isMobile), stealthSuitMat, 0, 0.27, 0);
  placeMesh(torsoGroup, getBevelGeo(0.36, 0.34, 0.08, 0.02, isMobile), gunDarkMat, 0, 0.28, 0.135);
  // Merged shoulder poncho mantle + asymmetric front scarf drape (1 draw call!)
  placeMerged(torsoGroup, `snp_torso_cloak:${tag}`, cloakMat, () => [
    { geo: getBevelGeo(0.62, 0.16, 0.36, 0.04, isMobile), y: 0.50, z: -0.01 },
    { geo: getBevelGeo(0.34, 0.22, 0.06, 0.02, isMobile), x: 0.03, y: 0.39, z: 0.17, rx: 0.16, rz: -0.14 },
  ]);

  // Articulated hanging back cloak panels (animated in animateEnemy3D!)
  const capePanels: THREE.Object3D[] = [];
  const panelSpecs: readonly [number, number, number, number][] = isMobile
    ? [
        [-0.14, 0.26, 0.78, 0.08],
        [0.14, 0.26, 0.78, -0.08],
      ]
    : [
        [-0.17, 0.20, 0.72, 0.14],
        [0, 0.26, 0.84, 0],
        [0.17, 0.20, 0.72, -0.14],
      ];
  for (let i = 0; i < panelSpecs.length; i++) {
    const [px, pw, ph, rotZ] = panelSpecs[i];
    const panelPivot = new THREE.Group();
    panelPivot.position.set(px, 0.48, -0.16);
    panelPivot.rotation.set(0.14, 0, rotZ);
    torsoGroup.add(panelPivot);
    placeMesh(panelPivot, getBevelGeo(pw, ph, 0.032, 0.01, isMobile), cloakMat, 0, -ph * 0.5, 0);
    capePanels.push(panelPivot);
  }

  // Sculpted Hooded Recon Head + Twin Glowing Emerald Optic Goggles + Crimson Rangefinder
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.58, 0.02);
  torsoGroup.add(headPivot);

  placeMesh(headPivot, getSphereGeo(0.138, 12, 10), gunDarkMat, 0, 0.13, 0);
  // Merged full sculpted tactical hood canopy (back dome + brow overhang + twin cheek drapes -> 1 draw call!)
  placeMerged(headPivot, `snp_head_hood:${tag}`, cloakMat, () => [
    {
      geo: getSphereGeo(0.195, isMobile ? 10 : 14, isMobile ? 8 : 10),
      y: 0.17,
      z: -0.03,
      sx: 1.06,
      sy: 1.04,
      sz: 1.18,
    },
    { geo: getBevelGeo(0.32, 0.09, 0.24, 0.03, isMobile), y: 0.285, z: 0.05, rx: 0.24 },
    { geo: getBevelGeo(0.08, 0.24, 0.20, 0.022, isMobile), x: -0.16, y: 0.14, z: 0.03 },
    { geo: getBevelGeo(0.08, 0.24, 0.20, 0.022, isMobile), x: 0.16, y: 0.14, z: 0.03 },
  ]);
  // Merged twin NVG goggle barrels + twin glowing emerald optic lenses (2 draw calls total!)
  placeMerged(headPivot, `snp_head_tubes:${tag}`, gunSteelMat, () => [
    { geo: getCylGeo(0.044, 0.048, 0.095, 10), x: -0.068, y: 0.145, z: 0.125, rx: Math.PI / 2 },
    { geo: getCylGeo(0.044, 0.048, 0.095, 10), x: 0.068, y: 0.145, z: 0.125, rx: Math.PI / 2 },
  ]);
  placeMerged(headPivot, `snp_head_optics:${tag}`, emeraldOpticMat, () => [
    { geo: getCylGeo(0.033, 0.033, 0.02, 10), x: -0.068, y: 0.145, z: 0.172, rx: Math.PI / 2 },
    { geo: getCylGeo(0.033, 0.033, 0.02, 10), x: 0.068, y: 0.145, z: 0.172, rx: Math.PI / 2 },
  ]);
  placeMesh(headPivot, getSphereGeo(0.024, 8, 6), crimsonDotMat, -0.115, 0.205, 0.145);

  // Left Arm supporting long sniper forend (neutral symmetric shoulder + angled forearm grip)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.28, 0.45, 0.02);
  torsoGroup.add(leftArmPivot);
  placeMesh(leftArmPivot, getBevelGeo(0.14, 0.13, 0.18, 0.028, isMobile), cloakMat, 0.02, 0.01, 0);
  placeMesh(leftArmPivot, getBevelGeo(0.11, 0.26, 0.115, 0.022, isMobile), stealthSuitMat, -0.05, -0.09, 0.10, -0.82, -0.32);
  placeMesh(leftArmPivot, getBevelGeo(0.10, 0.10, 0.39, 0.02, isMobile), gunDarkMat, -0.25, -0.15, 0.36, 0.04, -0.78);

  // Right Arm + Long-Barreled Sniper Rifle + Red Aiming Laser Telegraph Beam!
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.28, 0.45, 0.02);
  torsoGroup.add(rightArmPivot);
  placeMesh(rightArmPivot, getBevelGeo(0.14, 0.13, 0.18, 0.028, isMobile), cloakMat, -0.02, 0.01, 0);
  placeMesh(rightArmPivot, getBevelGeo(0.11, 0.25, 0.115, 0.022, isMobile), stealthSuitMat, 0.01, -0.10, 0.05, -0.44);
  placeMesh(rightArmPivot, getBevelGeo(0.10, 0.10, 0.22, 0.02, isMobile), gunDarkMat, 0.08, -0.18, 0.16, 0, 0.56);

  const baseWeaponZ = 0.22;
  const { gun: weaponGroup, laserBeam, laserGlint } = buildSniperRifle(
    isMobile,
    gunDarkMat,
    gunSteelMat,
    emeraldOpticMat,
    laserMat,
    crimsonDotMat
  );
  weaponGroup.position.set(0.13, -0.15, baseWeaponZ);
  rightArmPivot.add(weaponGroup);

  // Raycast hitboxes
  const bodyHitbox = createHitboxMesh(0.90, 1.44, 0.78, 0, 0.76, 0.04, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'sniper_ghost',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.56, 0.48, 0.56, 0, 1.68, 0.04, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'sniper_ghost',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.20, 0x34d399, 0xff1f44, 0.96);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'sniper_ghost',
    group,
    bodyRoot,
    torsoGroup,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    laserBeam,
    laserMat,
    laserGlint,
    capePanels,
    baseBodyY: 0,
    baseTorsoY,
    baseWeaponZ,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: false,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, laserBeam, hpBarFill, hpBarGroup };
}

function buildHeavyJuggernaut(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  shieldRing: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const exoTitaniumMat = mf.std({
    color: 0x3d4e64,
    metalness: 0.62,
    roughness: 0.3,
    bumpMap: tex.armorBump,
    bumpScale: 0.02,
  });
  const exoDarkMat = mf.std({ color: 0x1d2635, metalness: 0.5, roughness: 0.42 });
  const gunSteelMat = mf.std({ color: 0x64748b, metalness: 0.8, roughness: 0.24 });
  const hazardAmberMat = mf.std({
    color: 0xd97706,
    emissive: 0x78350f,
    emissiveIntensity: 0.3,
    metalness: 0.48,
    roughness: 0.32,
  });
  const ventCoreMat = mf.std(
    {
      color: 0xffb020,
      emissive: 0xff7b00,
      emissiveIntensity: 1.35,
      metalness: 0.2,
      roughness: 0.25,
    },
    false
  );
  const visorCyanMat = mf.basic({ color: 0x38bdf8, toneMapped: false });
  const shieldRingMat = mf.basic({
    color: 0x22d3ee,
    map: tex.energyHex,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shieldTrimMat = mf.basic({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Massive hydraulic exo-legs
  const { leftLegPivot, rightLegPivot } = buildArticulatedLegs(bodyRoot, {
    cacheKey: 'jug',
    isMobile,
    hipX: 0.225,
    hipY: 0.94,
    thighW: 0.27,
    thighH: 0.44,
    shinW: 0.245,
    shinH: 0.36,
    bootW: 0.26,
    bootH: 0.17,
    bootD: 0.36,
    fatigueMat: exoDarkMat,
    armorMat: exoTitaniumMat,
    kneeMat: hazardAmberMat,
    bootMat: exoDarkMat,
    addHydraulics: true,
    metalMat: gunSteelMat,
  });

  // Heavy pelvis actuator block
  placeMesh(bodyRoot, getBevelGeo(0.64, 0.22, 0.40, 0.04, isMobile), exoDarkMat, 0, 0.98, 0);
  placeMesh(bodyRoot, getBevelGeo(0.32, 0.18, 0.12, 0.025, isMobile), exoTitaniumMat, 0, 0.94, 0.20);

  // Massive Wide Exo-Armor Torso + Dual Glowing Amber Back/Shoulder Power-Core Vents
  const baseTorsoY = 1.04;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, baseTorsoY, 0);
  bodyRoot.add(torsoGroup);

  const makeVentPodMat = (vx: number): THREE.Matrix4 =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(vx, 0.62, -0.22),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, 0, vx < 0 ? 0.16 : -0.16)),
      new THREE.Vector3(1, 1, 1)
    );

  placeMesh(torsoGroup, getBevelGeo(0.74, 0.68, 0.46, 0.055, isMobile), exoTitaniumMat, 0, 0.34, 0);
  placeMesh(torsoGroup, getBoxGeo(0.46, 0.05, 0.03), hazardAmberMat, 0, 0.20, 0.285);

  // Merged sloped glacis + high blast collar + twin back reactor pod housings (1 draw call!)
  placeMerged(torsoGroup, `jug_torso_dark:${tag}`, exoDarkMat, () => [
    { geo: getBevelGeo(0.58, 0.38, 0.14, 0.035, isMobile), y: 0.38, z: 0.24, rx: -0.14 },
    { geo: getTorusGeo(0.25, 0.068, 8, isMobile ? 12 : 18), y: 0.70, z: 0.01, rx: Math.PI / 2 },
    { geo: getBevelGeo(0.20, 0.34, 0.22, 0.032, isMobile), matrix: makeVentPodMat(-0.27) },
    { geo: getBevelGeo(0.20, 0.34, 0.22, 0.032, isMobile), matrix: makeVentPodMat(0.27) },
  ]);

  // Merged twin exhaust radiator caps (1 draw call!)
  placeMerged(torsoGroup, `jug_torso_caps:${tag}`, gunSteelMat, () =>
    [-0.27, 0.27].map((vx) => ({
      geo: getCylGeo(0.088, 0.082, 0.06, 10),
      matrix: makeVentPodMat(vx).multiply(new THREE.Matrix4().makeTranslation(0, 0.20, -0.02)),
    }))
  );

  // Merged glowing amber power-core vents + sternum reactor bar (1 draw call, pulses smoothly!)
  placeMerged(torsoGroup, `jug_torso_vents:${tag}`, ventCoreMat, () => {
    const parts: MergePartSpec[] = [{ geo: getBoxGeo(0.18, 0.07, 0.03), y: 0.42, z: 0.315 }];
    for (const vx of [-0.27, 0.27]) {
      parts.push(
        {
          geo: getCylGeo(0.068, 0.075, 0.28, 10),
          matrix: makeVentPodMat(vx).multiply(new THREE.Matrix4().makeTranslation(0, 0.06, -0.02)),
        },
        {
          geo: getBoxGeo(0.14, 0.16, 0.03),
          matrix: makeVentPodMat(vx).multiply(new THREE.Matrix4().makeTranslation(0, 0.04, 0.105)),
        }
      );
    }
    return parts;
  });

  // Heavy Armored Visor Dome Helmet
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.02);
  torsoGroup.add(headPivot);

  placeMerged(headPivot, `jug_head_dome:${tag}`, exoTitaniumMat, () => [
    {
      geo: getSphereGeo(0.225, isMobile ? 12 : 16, isMobile ? 8 : 12),
      y: 0.19,
      sx: 1.06,
      sy: 0.96,
      sz: 1.06,
    },
  ]);
  placeMesh(headPivot, getBevelGeo(0.32, 0.11, 0.16, 0.025, isMobile), exoDarkMat, 0, 0.28, 0.12);
  placeMesh(headPivot, getBevelGeo(0.28, 0.12, 0.14, 0.024, isMobile), gunSteelMat, 0, 0.08, 0.135);
  placeMesh(headPivot, getCylGeo(0.215, 0.215, 0.068, isMobile ? 12 : 18, true), visorCyanMat, 0, 0.185, 0.035);

  // Left Exo-Arm with massive symmetric shoulder pauldron gripping rotary cannon carry bar
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.49, 0.56, 0.04);
  torsoGroup.add(leftArmPivot);
  placeMerged(leftArmPivot, `jug_larm_ti:${tag}`, exoTitaniumMat, () => [
    { geo: getBevelGeo(0.30, 0.28, 0.38, 0.045, isMobile), x: 0.04, y: 0.05 },
    { geo: getBevelGeo(0.18, 0.18, 0.48, 0.03, isMobile), x: -0.38, y: -0.22, z: 0.35, rx: 0.04, ry: -0.96 },
  ]);
  placeMesh(leftArmPivot, getBoxGeo(0.06, 0.06, 0.30), hazardAmberMat, 0.18, 0.07, 0);
  placeMesh(leftArmPivot, getBevelGeo(0.19, 0.34, 0.20, 0.032, isMobile), exoDarkMat, -0.08, -0.14, 0.11, -0.62, -0.28);

  // Right Exo-Arm + Underslung Spinning Rotary Heavy Cannon
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.49, 0.56, 0.04);
  torsoGroup.add(rightArmPivot);
  placeMerged(rightArmPivot, `jug_rarm_ti:${tag}`, exoTitaniumMat, () => [
    { geo: getBevelGeo(0.30, 0.28, 0.38, 0.045, isMobile), x: -0.04, y: 0.05 },
    { geo: getBevelGeo(0.18, 0.18, 0.30, 0.03, isMobile), x: 0.12, y: -0.34, z: 0.20, rx: 0.12, ry: 0.62 },
  ]);
  placeMesh(rightArmPivot, getBoxGeo(0.06, 0.06, 0.30), hazardAmberMat, -0.18, 0.07, 0);
  placeMesh(rightArmPivot, getBevelGeo(0.19, 0.34, 0.20, 0.032, isMobile), exoDarkMat, 0.02, -0.17, 0.06, -0.34);

  const baseWeaponZ = 0.32;
  const { gun: weaponGroup, rotaryBarrelGroup } = buildRotaryCannon(
    isMobile,
    exoDarkMat,
    gunSteelMat,
    hazardAmberMat
  );
  weaponGroup.position.set(0.24, -0.38, baseWeaponZ);
  rightArmPivot.add(weaponGroup);

  // Orbiting Translucent Cyan Energy Shield Ring (shieldRing + merged rims & 3 emitter nodes -> 2 draw calls!)
  const shieldRing = placeMesh(
    bodyRoot,
    getCylGeo(1.06, 1.06, 0.44, isMobile ? 16 : 24, true),
    shieldRingMat,
    0,
    1.28,
    0
  );
  placeMerged(shieldRing, `jug_shield_trim:${tag}`, shieldTrimMat, () => {
    const parts: MergePartSpec[] = [
      { geo: getTorusGeo(1.07, 0.022, 6, isMobile ? 18 : 28), y: 0.22, rx: Math.PI / 2 },
      { geo: getTorusGeo(1.07, 0.022, 6, isMobile ? 18 : 28), y: -0.22, rx: Math.PI / 2 },
    ];
    for (let i = 0; i < 3; i++) {
      const a = (Math.PI * 2 * i) / 3;
      parts.push({ geo: getOctaGeo(0.085), x: Math.cos(a) * 1.07, z: Math.sin(a) * 1.07 });
    }
    return parts;
  });

  // Raycast hitboxes
  const bodyHitbox = createHitboxMesh(1.34, 1.72, 1.04, 0, 0.92, 0.06, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'heavy_juggernaut',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.68, 0.58, 0.68, 0, 1.98, 0.04, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'heavy_juggernaut',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.60, 0xfb923c, 0x22d3ee, 1.24);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'heavy_juggernaut',
    group,
    bodyRoot,
    torsoGroup,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    rotaryBarrelGroup,
    ventMats: [ventCoreMat],
    shieldRing,
    shieldRingMat,
    baseBodyY: 0,
    baseTorsoY,
    baseWeaponZ,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: true,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, shieldRing, hpBarFill, hpBarGroup };
}

function buildBossCommander(
  group: THREE.Group,
  mf: MaterialFactory,
  tex: SharedEnemyTextures,
  isMobile: boolean
): {
  rig: InternalEnemyRig;
  headHitbox: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  shieldRing: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
} {
  const tag = isMobile ? 'm' : 'd';
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const crimsonArmorMat = mf.std({
    color: 0x6b1424,
    emissive: 0x2c060e,
    emissiveIntensity: 0.35,
    metalness: 0.56,
    roughness: 0.3,
    bumpMap: tex.armorBump,
    bumpScale: 0.018,
  });
  const obsidianMat = mf.std({ color: 0x1a1c28, metalness: 0.52, roughness: 0.38 });
  const goldMat = mf.std({
    color: 0xeab308,
    emissive: 0x5c3c04,
    emissiveIntensity: 0.35,
    metalness: 0.82,
    roughness: 0.22,
  });
  const capeMat = mf.std({
    color: 0x8f1537,
    metalness: 0.16,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const visorCrownGlowMat = mf.basic({ color: 0xfef08a, toneMapped: false });
  const crimsonGlowMat = mf.basic({ color: 0xf43f5e, toneMapped: false });

  // Multi-ring boss aura materials
  const shieldRingMat = mf.basic({
    color: 0xfacc15,
    map: tex.energyHex,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerAuraMat = mf.basic({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerAuraMat = mf.basic({
    color: 0xfde047,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Commanding tall armored legs (~1.08m hip height)
  const { leftLegPivot, rightLegPivot } = buildArticulatedLegs(bodyRoot, {
    cacheKey: 'boss',
    isMobile,
    hipX: 0.21,
    hipY: 1.08,
    thighW: 0.24,
    thighH: 0.50,
    shinW: 0.21,
    shinH: 0.42,
    bootW: 0.23,
    bootH: 0.18,
    bootD: 0.35,
    fatigueMat: obsidianMat,
    armorMat: crimsonArmorMat,
    kneeMat: goldMat,
    bootMat: obsidianMat,
    addHydraulics: true,
    metalMat: goldMat,
  });

  // Regal armored belt & gold-trimmed waist tasset plates
  placeMesh(bodyRoot, getBevelGeo(0.58, 0.20, 0.36, 0.036, isMobile), obsidianMat, 0, 1.12, 0);
  placeMesh(bodyRoot, getBevelGeo(0.24, 0.24, 0.08, 0.02, isMobile), crimsonArmorMat, 0, 1.02, 0.19);
  placeMesh(bodyRoot, getBoxGeo(0.16, 0.08, 0.09), goldMat, 0, 1.13, 0.19);

  // Towering Heroic Commander Torso
  const baseTorsoY = 1.18;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, baseTorsoY, 0);
  bodyRoot.add(torsoGroup);

  placeMesh(torsoGroup, getBevelGeo(0.68, 0.76, 0.42, 0.05, isMobile), obsidianMat, 0, 0.38, 0);
  // Merged crimson breastplate + high gorget collar (1 draw call!)
  placeMerged(torsoGroup, `boss_torso_crim:${tag}`, crimsonArmorMat, () => [
    { geo: getBevelGeo(0.58, 0.56, 0.14, 0.035, isMobile), y: 0.42, z: 0.19 },
    { geo: getCylGeo(0.19, 0.23, 0.15, 12), y: 0.78 },
  ]);
  // Merged gilded V-chevron chest crest + gorget gold rim + cape mantle clasp (1 draw call!)
  placeMerged(torsoGroup, `boss_torso_gold:${tag}`, goldMat, () => [
    { geo: getBoxGeo(0.28, 0.055, 0.04), x: -0.13, y: 0.54, z: 0.265, rz: -0.44 },
    { geo: getBoxGeo(0.28, 0.055, 0.04), x: 0.13, y: 0.54, z: 0.265, rz: 0.44 },
    { geo: getTorusGeo(0.20, 0.026, 6, 16), y: 0.84, rx: Math.PI / 2 },
    { geo: getBoxGeo(0.76, 0.045, 0.10), y: 0.78, z: -0.22 },
  ]);
  placeMesh(torsoGroup, getOctaGeo(0.085), visorCrownGlowMat, 0, 0.44, 0.27);
  placeMesh(torsoGroup, getBevelGeo(0.84, 0.16, 0.34, 0.04, isMobile), capeMat, 0, 0.72, -0.10);

  // Sweeping Articulated Crimson-Gold Tactical Shoulder Cloak / Cape
  const capePanels: THREE.Object3D[] = [];
  const bossCapeSpecs: readonly [number, number, number, number][] = isMobile
    ? [
        [-0.20, 0.34, 1.38, 0.08],
        [0.20, 0.34, 1.38, -0.08],
      ]
    : [
        [-0.25, 0.28, 1.32, 0.12],
        [0, 0.36, 1.48, 0],
        [0.25, 0.28, 1.32, -0.12],
      ];
  for (let i = 0; i < bossCapeSpecs.length; i++) {
    const [cx, cw, ch, rz] = bossCapeSpecs[i];
    const panelPivot = new THREE.Group();
    panelPivot.position.set(cx, 0.72, -0.22);
    panelPivot.rotation.set(0.16, 0, rz);
    torsoGroup.add(panelPivot);
    placeMesh(panelPivot, getBevelGeo(cw, ch, 0.036, 0.012, isMobile), capeMat, 0, -ch * 0.5, 0);
    placeMesh(panelPivot, getBoxGeo(cw * 0.96, 0.08, 0.046), goldMat, 0, -ch + 0.04, 0);
    capePanels.push(panelPivot);
  }

  // Gilded Knight-Ops Visor Crown Helmet (merged by material -> only 4 draw calls!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0.01);
  torsoGroup.add(headPivot);

  placeMerged(headPivot, `boss_head_obs:${tag}`, obsidianMat, () => [
    {
      geo: getSphereGeo(0.21, isMobile ? 12 : 16, isMobile ? 8 : 12),
      y: 0.20,
      sx: 1.02,
      sy: 1.05,
      sz: 1.12,
    },
  ]);
  placeMesh(headPivot, getBevelGeo(0.28, 0.24, 0.14, 0.025, isMobile), crimsonArmorMat, 0, 0.16, 0.135);
  // Merged blazing golden-white T-shaped knight-ops visor (1 draw call!)
  placeMerged(headPivot, `boss_head_visor:${tag}`, visorCrownGlowMat, () => [
    { geo: getBoxGeo(0.25, 0.055, 0.04), y: 0.21, z: 0.205 },
    { geo: getBoxGeo(0.055, 0.15, 0.04), y: 0.14, z: 0.205 },
  ]);
  // Merged Gilded Crown Diadem + Swept Central Crest Fin + Twin Comms Horns (1 draw call!)
  placeMerged(headPivot, `boss_head_crown:${tag}`, goldMat, () => [
    { geo: getTorusGeo(0.215, 0.028, 6, isMobile ? 14 : 20), y: 0.30, rx: Math.PI / 2 },
    { geo: getBevelGeo(0.058, 0.20, 0.34, 0.015, isMobile), y: 0.42, z: -0.02, rx: -0.18 },
    { geo: getBoxGeo(0.03, 0.14, 0.05), x: -0.20, y: 0.34, z: 0.04, rx: 0.15, rz: 0.32 },
    { geo: getBoxGeo(0.03, 0.14, 0.05), x: 0.20, y: 0.34, z: 0.04, rx: 0.15, rz: -0.32 },
  ]);

  // Left Commander Arm (neutral symmetric gilded pauldron + support arm gripping rifle handguard)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.45, 0.64, 0.02);
  torsoGroup.add(leftArmPivot);
  placeMerged(leftArmPivot, `boss_larm_crim:${tag}`, crimsonArmorMat, () => [
    { geo: getBevelGeo(0.28, 0.24, 0.34, 0.04, isMobile), x: 0.05, y: 0.05 },
    { geo: getBevelGeo(0.15, 0.15, 0.50, 0.026, isMobile), x: -0.36, y: -0.24, z: 0.42, rx: 0.04, ry: -0.84 },
  ]);
  placeMesh(leftArmPivot, getBevelGeo(0.30, 0.075, 0.36, 0.02, isMobile), goldMat, 0.06, 0.16, 0);
  placeMesh(leftArmPivot, getBevelGeo(0.165, 0.34, 0.175, 0.028, isMobile), obsidianMat, -0.07, -0.13, 0.12, -0.74, -0.32);

  // Right Commander Arm + Heavy Custom Tactical Commander Rifle
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.45, 0.64, 0.02);
  torsoGroup.add(rightArmPivot);
  placeMerged(rightArmPivot, `boss_rarm_crim:${tag}`, crimsonArmorMat, () => [
    { geo: getBevelGeo(0.28, 0.24, 0.34, 0.04, isMobile), x: -0.05, y: 0.05 },
    { geo: getBevelGeo(0.15, 0.15, 0.28, 0.026, isMobile), x: 0.11, y: -0.27, z: 0.20, ry: 0.62 },
  ]);
  placeMesh(rightArmPivot, getBevelGeo(0.30, 0.075, 0.36, 0.02, isMobile), goldMat, -0.06, 0.16, 0);
  placeMesh(rightArmPivot, getBevelGeo(0.165, 0.33, 0.175, 0.028, isMobile), obsidianMat, 0.02, -0.15, 0.06, -0.38);

  const baseWeaponZ = 0.26;
  const weaponGroup = buildBossCommanderRifle(isMobile, obsidianMat, goldMat, crimsonGlowMat);
  weaponGroup.position.set(0.20, -0.24, baseWeaponZ);
  rightArmPivot.add(weaponGroup);

  // Twin Hovering Miniature Shield-Pylon Orbs orbiting shoulders!
  const pylonOrbs: THREE.Group[] = [];
  const pylonCoreMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const pylon = new THREE.Group();
    pylon.position.set(side * 0.92, 1.98, 0.08);
    bodyRoot.add(pylon);

    const coreMat = mf.basic({
      color: i === 0 ? 0xfacc15 : 0x38bdf8,
      toneMapped: false,
    });
    pylonCoreMats.push(coreMat);

    placeMesh(pylon, getOctaGeo(0.135), obsidianMat, 0, 0, 0);
    placeMesh(pylon, getSphereGeo(0.082, 10, 8), coreMat, 0, 0, 0);
    placeMesh(pylon, getTorusGeo(0.19, 0.018, 6, 16), goldMat, 0, 0, 0, Math.PI * 0.36, side * 0.4);
    pylonOrbs.push(pylon);
  }

  // Multi-Ring Golden/Crimson Boss Aura (`shieldRing` + nested counter-rotating halo rings)
  const shieldRing = placeMesh(
    bodyRoot,
    getCylGeo(1.32, 1.32, 0.50, isMobile ? 18 : 28, true),
    shieldRingMat,
    0,
    1.36,
    0
  );

  const innerAuraRing = placeMesh(
    shieldRing,
    getTorusGeo(1.22, 0.032, 8, isMobile ? 20 : 32),
    innerAuraMat,
    0,
    0.08,
    0,
    Math.PI / 2 + 0.36
  );

  const outerAuraRing = placeMesh(
    shieldRing,
    getTorusGeo(1.40, 0.026, 8, isMobile ? 20 : 32),
    outerAuraMat,
    0,
    -0.06,
    0,
    Math.PI / 2 - 0.30
  );

  placeMesh(
    shieldRing,
    getTorusGeo(1.26, 0.024, 6, isMobile ? 18 : 28),
    outerAuraMat,
    0,
    -1.29,
    0,
    Math.PI / 2
  );

  // Raycast hitboxes
  const bodyHitbox = createHitboxMesh(1.38, 1.94, 1.08, 0, 1.04, 0.04, {
    isHead: false,
    isWeakPoint: false,
    isShield: false,
    archetypeId: 'boss_commander',
  });
  bodyRoot.add(bodyHitbox);

  const headHitbox = createHitboxMesh(0.74, 0.64, 0.74, 0, 2.26, 0.04, {
    isHead: true,
    isWeakPoint: true,
    isShield: false,
    archetypeId: 'boss_commander',
  });
  bodyRoot.add(headHitbox);

  const { hpBarGroup, hpBarFill } = buildOverheadHpBar(mf, 2.98, 0xfacc15, 0xf43f5e, 1.48);
  group.add(hpBarGroup);

  const rig: InternalEnemyRig = {
    archetypeId: 'boss_commander',
    group,
    bodyRoot,
    torsoGroup,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    capePanels,
    shieldRing,
    shieldRingMat,
    innerAuraRing,
    outerAuraRing,
    pylonOrbs,
    pylonCoreMats,
    baseBodyY: 0,
    baseTorsoY,
    baseWeaponZ,
    baseLeftArmRotX: 0,
    baseLeftArmRotY: 0,
    baseLeftArmRotZ: 0,
    baseRightArmRotX: 0,
    baseRightArmRotY: 0,
    baseRightArmRotZ: 0,
    ownedMaterials: mf.owned,
    flashTargets: mf.flashTargets,
    phaseOffset: (nextPhaseSeed++ * 1.37) % (Math.PI * 2),
    walkPhase: 0,
    aimBlend: 0,
    fireRecoil: 0,
    hitStagger: 0,
    downProgress: 0,
    barrelSpinVel: 0,
    shieldActive: true,
    hitFlashAmount: 0,
    disposed: false,
  };

  return { rig, headHitbox, bodyHitbox, shieldRing, hpBarFill, hpBarGroup };
}

// ============================================================================
// 6. MAIN FACTORY: buildEnemy3D
// ============================================================================

function findGlbPivot(
  pivots: Record<string, THREE.Object3D>,
  root: THREE.Object3D,
  name: string
): THREE.Object3D | undefined {
  return pivots[name] || pivots[name.toLowerCase()] || root.getObjectByName(name) || undefined;
}

/**
 * Binds a mounted realistic Blender `.glb` enemy instance into the active `InternalEnemyRig`:
 * - Maps all canonical `pivot_*` nodes to animation channels with exact rest transforms
 * - Re-parents gameplay FX (`scanCone`, `laserBeam`/`laserGlint`, `shieldCollider`) seamlessly
 * - Applies Sniper Ghost stealth-emerald palette onto `enemy_trooper.glb`
 * - Registers cloned GLB PBR materials for zero-GC `setHitFlash` and reactor/shield glows
 */
function applyGlbEnemyInstance(
  rig: InternalEnemyRig,
  archetypeId: EnemyArchetypeId,
  instance: GlbInstanceResult
): void {
  if (rig.disposed) return;

  const { root, pivots, meshes } = instance;

  // 1. Optional archetype palette differentiation (Sniper Ghost shares enemy_trooper.glb)
  if (archetypeId === 'sniper_ghost') {
    for (let i = 0; i < meshes.length; i++) {
      const rawMat = meshes[i].material;
      const mats: THREE.Material[] = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (let j = 0; j < mats.length; j++) {
        const std = mats[j] as THREE.MeshStandardMaterial;
        if (!std || !std.isMeshStandardMaterial) continue;
        const slot = std.userData?.__canonicalSlot as string | undefined;
        if (slot === GLB_MATERIAL_SLOTS.GLASS || std.userData?.__preserveGlass) continue;
        if (slot === GLB_MATERIAL_SLOTS.EMISSIVE || std.userData?.__preserveGlow) {
          std.color.setHex(0x10b981);
          std.emissive.setHex(0x10b981);
          std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 2.0);
          std.needsUpdate = true;
        } else if (slot === GLB_MATERIAL_SLOTS.METAL_PRIMARY) {
          std.color.setHex(0x283534);
          std.roughness = 0.42;
          std.needsUpdate = true;
        } else if (slot === GLB_MATERIAL_SLOTS.POLYMER) {
          std.color.setHex(0x1b2624);
          std.needsUpdate = true;
        } else if (slot === GLB_MATERIAL_SLOTS.ACCENT) {
          std.color.setHex(0x34d399);
          std.needsUpdate = true;
        }
      }
    }
  }

  // 2. Bind canonical Blender pivots to rig animation handles
  if (archetypeId === 'scout_drone') {
    const rotors: THREE.Object3D[] = [];
    for (let r = 1; r <= 4; r++) {
      const rotor = findGlbPivot(pivots, root, `pivot_rotor_${r}`);
      if (rotor) rotors.push(rotor);
    }
    if (rotors.length > 0) {
      rig.rotorDiscs = rotors;
    }

    const gimbal = findGlbPivot(pivots, root, 'pivot_gimbal');
    if (gimbal) {
      rig.gimbalGroup = gimbal;
      if (rig.scanCone) {
        gimbal.add(rig.scanCone);
        rig.scanCone.position.set(0, -0.78, 0.08);
        rig.scanCone.rotation.set(0, 0, 0);
      }
    } else if (rig.scanCone) {
      root.add(rig.scanCone);
      rig.scanCone.position.set(0, -0.88, 0.14);
      rig.scanCone.rotation.set(0, 0, 0);
    }
  } else {
    const legL = findGlbPivot(pivots, root, 'pivot_leg_l');
    const legR = findGlbPivot(pivots, root, 'pivot_leg_r');
    const torso = findGlbPivot(pivots, root, 'pivot_torso');
    const head = findGlbPivot(pivots, root, 'pivot_head');
    const armL = findGlbPivot(pivots, root, 'pivot_arm_l');
    const armR = findGlbPivot(pivots, root, 'pivot_arm_r');

    if (legL) rig.leftLegPivot = legL;
    if (legR) rig.rightLegPivot = legR;
    if (torso) {
      rig.torsoGroup = torso;
      rig.baseTorsoY = torso.position.y;
    }
    if (head) rig.headPivot = head;
    if (armL) {
      rig.leftArmPivot = armL;
      rig.baseLeftArmRotX = armL.rotation.x;
      rig.baseLeftArmRotY = armL.rotation.y;
      rig.baseLeftArmRotZ = armL.rotation.z;
    }
    if (armR) {
      rig.rightArmPivot = armR;
      rig.baseRightArmRotX = armR.rotation.x;
      rig.baseRightArmRotY = armR.rotation.y;
      rig.baseRightArmRotZ = armR.rotation.z;
    }
    // Procedural weapon recoil pivot is superseded by the articulated right arm on GLB
    rig.weaponGroup = undefined;

    // Re-parent Breacher shield collider onto GLB riot shield mesh/arm
    if (archetypeId === 'shield_breacher') {
      const glbShield = findGlbPivot(pivots, root, 'mesh_shield');
      const shieldHost = glbShield || armL || root;
      if (glbShield) {
        rig.shieldAssembly = glbShield;
        const shieldGlows: THREE.MeshStandardMaterial[] = [];
        glbShield.traverse((child) => {
          const m = child as THREE.Mesh;
          if (!m.isMesh) return;
          const mRaw = m.material;
          const mats: THREE.Material[] = Array.isArray(mRaw) ? mRaw : [mRaw];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std?.isMeshStandardMaterial && std.userData?.__canonicalSlot === GLB_MATERIAL_SLOTS.EMISSIVE) {
              shieldGlows.push(std);
            }
          }
        });
        if (shieldGlows.length > 0) {
          rig.shieldEmissiveMats = shieldGlows;
        }
      }
      if (rig.shieldCollider) {
        shieldHost.add(rig.shieldCollider);
        if (glbShield) {
          rig.shieldCollider.position.set(0, 0, 0);
        } else {
          rig.shieldCollider.position.set(-0.2, -0.3, 0.46);
        }
        rig.shieldCollider.rotation.set(0, 0, 0);
        rig.shieldCollider.visible = rig.shieldActive;
      }
    }

    // Re-parent Sniper Ghost aiming laser beam & emitter glint onto right arm
    if (archetypeId === 'sniper_ghost') {
      const laserHost = armR || torso || root;
      if (rig.laserGlint) {
        laserHost.add(rig.laserGlint);
        rig.laserGlint.position.set(0.03, -0.18, 0.72);
      }
      if (rig.laserBeam) {
        laserHost.add(rig.laserBeam);
        rig.laserBeam.position.set(0.03, -0.18, 0.72 + 12.0);
        rig.laserBeam.rotation.set(Math.PI / 2, 0, 0);
      }
    }

    // Bind Heavy Juggernaut 6-barrel spinning rotary minigun pivot
    if (archetypeId === 'heavy_juggernaut') {
      const rotary = findGlbPivot(pivots, root, 'pivot_rotary_barrel');
      if (rotary) {
        rig.rotaryBarrelGroup = rotary;
      }
    }
  }

  // 3. Collect unique cloned GLB MeshStandardMaterials for zero-GC hit-flash & vent pulses
  const nextFlashTargets: FlashTarget[] = [];
  const seenMats = new Set<THREE.Material>();
  const juggVents: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < meshes.length; i++) {
    const rawMat = meshes[i].material;
    const mats: THREE.Material[] = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (let j = 0; j < mats.length; j++) {
      const mat = mats[j];
      if (!mat || seenMats.has(mat)) continue;
      seenMats.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;
      if (std.userData?.__preserveGlass || std.userData?.__canonicalSlot === GLB_MATERIAL_SLOTS.GLASS) {
        continue;
      }
      const isEmissiveSlot =
        std.userData?.__preserveGlow || std.userData?.__canonicalSlot === GLB_MATERIAL_SLOTS.EMISSIVE;
      if (archetypeId === 'heavy_juggernaut' && isEmissiveSlot) {
        juggVents.push(std);
      }
      nextFlashTargets.push({
        mat: std,
        baseR: std.emissive.r,
        baseG: std.emissive.g,
        baseB: std.emissive.b,
        baseIntensity: std.emissiveIntensity,
      });
    }
  }

  if (nextFlashTargets.length > 0) {
    rig.flashTargets = nextFlashTargets;
    // Re-apply active hit flash if swapped mid-hit
    if (rig.hitFlashAmount > 0.001) {
      const clamped = rig.hitFlashAmount;
      for (let i = 0; i < nextFlashTargets.length; i++) {
        const t = nextFlashTargets[i];
        t.mat.emissive.setRGB(
          t.baseR + (1.0 - t.baseR) * clamped,
          t.baseG + (0.85 - t.baseG) * clamped,
          t.baseB + (0.7 - t.baseB) * clamped
        );
        t.mat.emissiveIntensity = t.baseIntensity + clamped * 1.15;
      }
    }
  }

  if (juggVents.length > 0) {
    rig.ventMats = juggVents;
  }

  // Re-apply shield visual tint if shield was broken before GLB finished streaming
  if (!rig.shieldActive && rig.shieldEmissiveMats) {
    for (let i = 0; i < rig.shieldEmissiveMats.length; i++) {
      rig.shieldEmissiveMats[i].emissiveIntensity = 0.25;
    }
  }
}

export function buildEnemy3D(
  archetypeId: EnemyArchetypeId,
  options?: BuildEnemy3DOptions
): Enemy3DHandle {
  const isMobile = Boolean(options?.isMobile);
  const group = new THREE.Group();
  group.name = `enemy_${archetypeId}`;

  const mf = createMaterialFactory();
  const tex = getSharedTextures();

  let rig: InternalEnemyRig;
  let headHitbox: THREE.Object3D;
  let bodyHitbox: THREE.Object3D;
  let shieldMesh: THREE.Object3D | undefined;
  let laserBeam: THREE.Mesh | undefined;
  let shieldRing: THREE.Mesh | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  let hpBarGroup: THREE.Group | undefined;

  switch (archetypeId) {
    case 'scout_drone': {
      const built = buildScoutDrone(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
    case 'assault_trooper': {
      const built = buildAssaultTrooper(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
    case 'shield_breacher': {
      const built = buildShieldBreacher(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      shieldMesh = built.shieldMesh;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
    case 'sniper_ghost': {
      const built = buildSniperGhost(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      laserBeam = built.laserBeam;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
    case 'heavy_juggernaut': {
      const built = buildHeavyJuggernaut(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      shieldRing = built.shieldRing;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
    case 'boss_commander': {
      const built = buildBossCommander(group, mf, tex, isMobile);
      rig = built.rig;
      headHitbox = built.headHitbox;
      bodyHitbox = built.bodyHitbox;
      shieldRing = built.shieldRing;
      hpBarFill = built.hpBarFill;
      hpBarGroup = built.hpBarGroup;
      break;
    }
  }

  // Group procedural visual geometry into a swappable fallback container while keeping
  // head/body raycast hitboxes, energy shield rings, and boss pylon orbs directly on bodyRoot!
  const preservedDirectChildren = new Set<THREE.Object3D>([headHitbox, bodyHitbox]);
  if (shieldRing) preservedDirectChildren.add(shieldRing);
  if (rig.pylonOrbs) {
    for (let i = 0; i < rig.pylonOrbs.length; i++) {
      preservedDirectChildren.add(rig.pylonOrbs[i]);
    }
  }
  const proceduralVisualGroup = new THREE.Group();
  proceduralVisualGroup.name = 'procedural_enemy_fallback';
  const existingChildren = [...rig.bodyRoot.children];
  for (let i = 0; i < existingChildren.length; i++) {
    const child = existingChildren[i];
    if (!preservedDirectChildren.has(child)) {
      proceduralVisualGroup.add(child);
    }
  }
  rig.bodyRoot.add(proceduralVisualGroup);

  // Mobile zero-cost grounded contact shadow disc for humanoid enemies
  if (isMobile && !ENEMY_ARCHETYPES[archetypeId].isFlying) {
    const shadowRadius =
      archetypeId === 'boss_commander'
        ? 0.92
        : archetypeId === 'heavy_juggernaut'
          ? 0.82
          : 0.62;
    const disc = createContactShadowDisc(shadowRadius, 0.42);
    disc.position.y = 0.015;
    group.add(disc);
    rig.contactShadow = disc;
  }

  // Progressive zero-white-screen hot-swap to realistic Blender 4.0 PBR `.glb`
  rig.glbSwapHandle = mountGlbSwap(
    rig.bodyRoot,
    proceduralVisualGroup,
    ENEMY_GLB_PATHS[archetypeId],
    (instance) => {
      applyGlbEnemyInstance(rig, archetypeId, instance);
    },
    {
      castShadow: !isMobile,
      receiveShadow: !isMobile,
      applyGunmetalPbr: true,
      isMobile,
      envMapIntensity: 1.15,
    }
  );

  // Zero-GC hit-flash method (updates per-enemy StandardMaterial emissives in-place)
  const setHitFlash = (amount: number): void => {
    if (rig.disposed) return;
    const clamped = amount <= 0.001 ? 0 : amount >= 1 ? 1 : amount;
    if (Math.abs(clamped - rig.hitFlashAmount) < 0.0005) return;
    rig.hitFlashAmount = clamped;

    const targets = rig.flashTargets;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (clamped === 0) {
        t.mat.emissive.setRGB(t.baseR, t.baseG, t.baseB);
        t.mat.emissiveIntensity = t.baseIntensity;
      } else {
        // Warm bright hit-confirm flash toward crisp white-amber (1.0, 0.85, 0.7)
        t.mat.emissive.setRGB(
          t.baseR + (1.0 - t.baseR) * clamped,
          t.baseG + (0.85 - t.baseG) * clamped,
          t.baseB + (0.7 - t.baseB) * clamped
        );
        t.mat.emissiveIntensity = t.baseIntensity + clamped * 1.15;
      }
    }
  };

  // Zero-GC shield state toggle (handles energy shield rings, boss pylons, and breacher riot shield)
  const setShieldActive = (active: boolean): void => {
    if (rig.disposed) return;
    rig.shieldActive = active;

    if (rig.shieldRing) {
      rig.shieldRing.visible = active;
    }
    if (rig.shieldCollider) {
      rig.shieldCollider.visible = active;
    }
    if (rig.shieldViewportMat) {
      rig.shieldViewportMat.color.setHex(active ? 0x7dd3fc : 0x334155);
    }
    if (rig.shieldEmissiveMats) {
      for (let i = 0; i < rig.shieldEmissiveMats.length; i++) {
        rig.shieldEmissiveMats[i].emissiveIntensity = active ? 2.0 : 0.25;
      }
    }
    if (rig.pylonCoreMats) {
      for (let i = 0; i < rig.pylonCoreMats.length; i++) {
        rig.pylonCoreMats[i].color.setHex(
          active ? (i === 0 ? 0xfacc15 : 0x38bdf8) : 0x475569
        );
      }
    }
  };

  const handle: Enemy3DHandle = {
    group,
    archetypeId,
    headHitbox,
    bodyHitbox,
    shieldMesh,
    laserBeam,
    shieldRing,
    hpBarFill,
    hpBarGroup,
    setHitFlash,
    setShieldActive,
    dispose: () => {
      if (rig.disposed) return;
      rig.disposed = true;
      rig.glbSwapHandle?.cancel();
      rig.glbSwapHandle = undefined;
      if (rig.contactShadow) {
        rig.contactShadow.parent?.remove(rig.contactShadow);
        rig.contactShadow.geometry.dispose();
        const shadowMat = rig.contactShadow.material;
        if (Array.isArray(shadowMat)) {
          for (let i = 0; i < shadowMat.length; i++) shadowMat[i].dispose();
        } else {
          shadowMat.dispose();
        }
        rig.contactShadow = undefined;
      }
      for (let i = 0; i < rig.ownedMaterials.length; i++) {
        rig.ownedMaterials[i].dispose();
      }
      rig.ownedMaterials.length = 0;
      rig.flashTargets.length = 0;
      RIG_MAP.delete(handle);
    },
  };

  RIG_MAP.set(handle, rig);
  return handle;
}

// ============================================================================
// 7. ZERO-GC 60FPS PROCEDURAL ANIMATOR: animateEnemy3D
// ============================================================================

export function animateEnemy3D(
  handle: Enemy3DHandle,
  dt: number,
  timeSec: number,
  state: EnemyAnimState,
  moveSpeed = 1
): void {
  const rig = RIG_MAP.get(handle);
  if (!rig || rig.disposed) return;

  const safeDt = dt > 0.1 ? 0.1 : dt < 0 ? 0 : dt;
  const smoothFast = 1 - Math.exp(-14 * safeDt);
  const smoothMed = 1 - Math.exp(-8 * safeDt);
  const phase = timeSec + rig.phaseOffset;
  const clampedMove = moveSpeed < 0 ? 0 : moveSpeed > 3 ? 3 : moveSpeed;

  // Smooth scalar state channels (ZERO object allocations!)
  const isDown = state === 'down';
  const targetDown = isDown ? 1 : 0;
  rig.downProgress += (targetDown - rig.downProgress) * (isDown ? smoothMed : smoothFast);

  const targetAim = state === 'aim' || state === 'fire' ? 1 : 0;
  rig.aimBlend += (targetAim - rig.aimBlend) * smoothFast;

  if (state === 'fire') {
    rig.fireRecoil += (1 - rig.fireRecoil) * (1 - Math.exp(-26 * safeDt));
  } else {
    rig.fireRecoil *= Math.exp(-14 * safeDt);
  }

  if (state === 'hit') {
    rig.hitStagger += (1 - rig.hitStagger) * (1 - Math.exp(-24 * safeDt));
  } else {
    rig.hitStagger *= Math.exp(-11 * safeDt);
  }

  const down = rig.downProgress;
  const aliveBlend = 1 - down;

  // ==================== A. FLYING SCOUT DRONE ANIMATION ====================
  if (rig.archetypeId === 'scout_drone') {
    const rotorSpeed = (state === 'fire' ? 40 : state === 'aim' ? 35 : 30) * aliveBlend + 1.5 * down;
    const rotors = rig.rotorDiscs;
    if (rotors) {
      for (let i = 0; i < rotors.length; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        rotors[i].rotation.y += safeDt * rotorSpeed * dir;
      }
    }

    const hoverBob = Math.sin(phase * 3.1) * 0.13 + Math.cos(phase * 1.8) * 0.045;
    const hoverTiltZ = Math.sin(phase * 2.1) * 0.11 * aliveBlend;
    const patrolPitch = state === 'patrol' ? 0.16 * Math.min(1, clampedMove) : 0.08 * rig.aimBlend;
    const recoilPitch = -rig.fireRecoil * 0.18 * Math.sin(timeSec * 36);
    const staggerRoll = rig.hitStagger * Math.sin(timeSec * 42) * 0.42;

    rig.bodyRoot.position.y = (rig.baseBodyY + hoverBob) * aliveBlend + 0.24 * down;
    rig.bodyRoot.rotation.x = (patrolPitch + recoilPitch) * aliveBlend + 0.58 * down;
    rig.bodyRoot.rotation.z = hoverTiltZ + staggerRoll + 0.42 * down;

    if (rig.gimbalGroup) {
      const scanYaw = state === 'patrol' ? Math.sin(phase * 2.4) * 0.52 : 0;
      rig.gimbalGroup.rotation.y += (scanYaw * aliveBlend - rig.gimbalGroup.rotation.y) * smoothMed;
      rig.gimbalGroup.rotation.x = (-0.12 * rig.aimBlend - rig.fireRecoil * 0.14) * aliveBlend;
    }

    if (rig.scanCone && rig.scanConeMat) {
      rig.scanCone.visible = down < 0.7;
      const conePulse = 0.5 + 0.5 * Math.sin(phase * (state === 'aim' || state === 'fire' ? 14 : 4.5));
      rig.scanConeMat.opacity = (0.09 + conePulse * (0.08 + rig.aimBlend * 0.14)) * aliveBlend;
      const coneScale = 1 - rig.aimBlend * 0.28;
      rig.scanCone.scale.set(coneScale, 1, coneScale);
    }
    return;
  }

  // ==================== B. BIPEDAL TACTICAL HUMANOID ANIMATION ====================
  const isHeavy = rig.archetypeId === 'heavy_juggernaut' || rig.archetypeId === 'shield_breacher';
  const isBoss = rig.archetypeId === 'boss_commander';

  const strideRate = isHeavy ? 5.6 : isBoss ? 6.0 : 7.4;
  const activeStrideSpeed = state === 'patrol' ? clampedMove : state === 'aim' ? clampedMove * 0.35 : 0;
  rig.walkPhase += safeDt * strideRate * activeStrideSpeed * aliveBlend;

  const strideAmp = (isHeavy ? 0.36 : 0.48) * Math.min(1.2, activeStrideSpeed) * aliveBlend;
  const legSin = Math.sin(rig.walkPhase);
  const legCos = Math.cos(rig.walkPhase);
  const strideBounce = Math.abs(legSin) * (isHeavy ? 0.042 : 0.055) * Math.min(1, activeStrideSpeed) * aliveBlend;
  const breath = Math.sin(phase * 2.5) * 0.014 * aliveBlend;
  const aimCrouch = (rig.archetypeId === 'sniper_ghost' ? 0.11 : isHeavy ? 0.06 : 0.075) * rig.aimBlend * aliveBlend;

  // Root body posture, hit stagger, and clean fall-down collapse
  rig.bodyRoot.position.y = (rig.baseBodyY + strideBounce - aimCrouch) * aliveBlend + 0.22 * down;
  rig.bodyRoot.position.z = -rig.hitStagger * 0.12 * aliveBlend - 0.18 * down;
  rig.bodyRoot.rotation.x = -rig.hitStagger * 0.14 * aliveBlend - Math.PI * 0.47 * down;
  rig.bodyRoot.rotation.z =
    (isHeavy ? legSin * 0.045 * Math.min(1, activeStrideSpeed) : 0) * aliveBlend +
    rig.hitStagger * 0.10 * aliveBlend +
    (rig.archetypeId === 'shield_breacher' ? -0.18 : 0.12) * down;

  // Articulated legs
  if (rig.leftLegPivot && rig.rightLegPivot) {
    rig.leftLegPivot.rotation.x = legSin * strideAmp + 0.16 * down;
    rig.rightLegPivot.rotation.x = -legSin * strideAmp - 0.12 * down;
    rig.leftLegPivot.rotation.z = 0.05 * rig.aimBlend * aliveBlend + 0.08 * down;
    rig.rightLegPivot.rotation.z = -0.05 * rig.aimBlend * aliveBlend - 0.08 * down;
  }

  // Upper torso counter-twist, aim brace, recoil & hit stagger
  const firePulse = rig.fireRecoil * (0.65 + 0.35 * Math.sin(timeSec * 42));
  if (rig.torsoGroup) {
    rig.torsoGroup.position.y = rig.baseTorsoY + breath;
    const patrolYaw = -legSin * 0.10 * Math.min(1, activeStrideSpeed) * (1 - rig.aimBlend);
    const hitTwist = rig.hitStagger * 0.26;
    const leanForward = 0.09 * rig.aimBlend;
    rig.torsoGroup.rotation.y = (patrolYaw + hitTwist) * aliveBlend;
    rig.torsoGroup.rotation.x = (leanForward - firePulse * 0.06 - rig.hitStagger * 0.22) * aliveBlend;
  }

  // Head subtle stabilization & aim focus
  if (rig.headPivot) {
    const headScan = state === 'patrol' ? Math.sin(phase * 1.7) * 0.16 : 0;
    rig.headPivot.rotation.y = headScan * (1 - rig.aimBlend) * aliveBlend;
    rig.headPivot.rotation.x = (-0.06 * rig.aimBlend - rig.hitStagger * 0.18) * aliveBlend;
  }

  // Arms & weapon recoil/brace
  if (rig.leftArmPivot) {
    const armWalkSway = -legCos * 0.06 * Math.min(1, activeStrideSpeed) * (1 - rig.aimBlend);
    let extraRotY = 0;
    let extraRotX = 0;
    if (rig.archetypeId === 'shield_breacher') {
      // Shield hunkers tighter across center when aiming, jolts open on hit or when shield broken!
      const shieldOpen = rig.shieldActive ? 0 : 0.62;
      extraRotY = -0.16 * rig.aimBlend + rig.hitStagger * 0.42 + shieldOpen;
      extraRotX = -0.08 * rig.aimBlend - rig.hitStagger * 0.18;
    }
    rig.leftArmPivot.rotation.x = rig.baseLeftArmRotX + (armWalkSway + extraRotX) * aliveBlend - 0.35 * down;
    rig.leftArmPivot.rotation.y = rig.baseLeftArmRotY + extraRotY * aliveBlend;
    rig.leftArmPivot.rotation.z = rig.baseLeftArmRotZ + (rig.archetypeId === 'shield_breacher' ? 0.25 * down : 0);
  }

  if (rig.rightArmPivot) {
    const weaponSwayX = Math.sin(phase * 2.2) * 0.025 * (1 - rig.aimBlend) * aliveBlend;
    const recoilKickPitch = -firePulse * (rig.archetypeId === 'sniper_ghost' ? 0.22 : 0.13);
    rig.rightArmPivot.rotation.x =
      rig.baseRightArmRotX + (weaponSwayX + recoilKickPitch - rig.hitStagger * 0.18) * aliveBlend + 0.32 * down;
    rig.rightArmPivot.rotation.y = rig.baseRightArmRotY;
    rig.rightArmPivot.rotation.z = rig.baseRightArmRotZ;
  }

  if (rig.weaponGroup) {
    // Crisp weapon kickback along -Z when firing
    const kickZ = -firePulse * (rig.archetypeId === 'sniper_ghost' ? 0.14 : 0.075) * aliveBlend;
    rig.weaponGroup.position.z = rig.baseWeaponZ + kickZ;
  }

  // ==================== C. ARCHETYPE-SPECIFIC SIGNATURE FX ====================

  // 1. Sniper Ghost: Red aiming laser telegraph pulse + hooded cloak sway
  if (rig.laserBeam && rig.laserMat) {
    const showLaser = down < 0.25 && (state === 'aim' || state === 'fire' || state === 'patrol');
    rig.laserBeam.visible = showLaser;
    if (rig.laserGlint) rig.laserGlint.visible = showLaser;

    if (showLaser) {
      const fastPulse = 0.5 + 0.5 * Math.sin(timeSec * (state === 'fire' ? 44 : 18));
      if (state === 'fire') {
        rig.laserMat.opacity = 0.96;
        rig.laserBeam.scale.set(1.85, 1, 1.85);
      } else if (state === 'aim') {
        rig.laserMat.opacity = 0.56 + fastPulse * 0.38;
        const throb = 1.05 + fastPulse * 0.45;
        rig.laserBeam.scale.set(throb, 1, throb);
      } else {
        // Subtle recon sweep cue during patrol so players spot snipers early
        rig.laserMat.opacity = 0.16 + fastPulse * 0.08;
        rig.laserBeam.scale.set(0.75, 1, 0.75);
      }
    }
  }

  // 2. Sniper Ghost & Boss Commander: Flowing cape/cloak panel billow
  if (rig.capePanels) {
    const billowAmp = (0.08 + Math.min(1, activeStrideSpeed) * 0.18 + firePulse * 0.08) * aliveBlend;
    for (let i = 0; i < rig.capePanels.length; i++) {
      const wave = Math.sin(phase * 3.8 + i * 0.95);
      rig.capePanels[i].rotation.x = 0.15 + billowAmp * (0.55 + 0.45 * wave) - 0.12 * down;
    }
  }

  // 3. Heavy Juggernaut: Spinning rotary heavy cannon + pulsing amber reactor vents
  if (rig.rotaryBarrelGroup) {
    const targetSpin = isDown ? 0 : state === 'fire' ? 28 : state === 'aim' ? 12 : 1.8;
    rig.barrelSpinVel += (targetSpin - rig.barrelSpinVel) * smoothMed;
    rig.rotaryBarrelGroup.rotation.z += safeDt * rig.barrelSpinVel;
  }

  if (rig.ventMats) {
    const ventPulse = 0.5 + 0.5 * Math.sin(phase * (state === 'fire' ? 16 : 5.2));
    const ventIntensity = (0.95 + ventPulse * 0.75 + rig.aimBlend * 0.55 + firePulse * 0.65) * aliveBlend;
    for (let i = 0; i < rig.ventMats.length; i++) {
      rig.ventMats[i].emissiveIntensity = ventIntensity;
    }
  }

  // 4. Heavy Juggernaut & Boss Commander: Orbiting translucent energy shield ring(s)
  if (rig.shieldRing && rig.shieldRingMat) {
    const active = rig.shieldActive && down < 0.5;
    rig.shieldRing.visible = active;
    if (active) {
      rig.shieldRing.rotation.y += safeDt * (isBoss ? 1.15 : 1.45);
      const ringPulse = 0.5 + 0.5 * Math.sin(phase * 4.2);
      rig.shieldRingMat.opacity = (isBoss ? 0.34 : 0.32) + ringPulse * 0.22 + firePulse * 0.12;
      const ringBreath = 1 + ringPulse * 0.032;
      rig.shieldRing.scale.set(ringBreath, 1, ringBreath);

      if (rig.innerAuraRing) {
        rig.innerAuraRing.rotation.z -= safeDt * 2.1;
      }
      if (rig.outerAuraRing) {
        rig.outerAuraRing.rotation.z += safeDt * 1.5;
      }
    }
  }

  // 5. Boss Commander: Twin orbiting miniature shield-pylon orbs
  if (rig.pylonOrbs) {
    for (let i = 0; i < rig.pylonOrbs.length; i++) {
      const orb = rig.pylonOrbs[i];
      const side = i === 0 ? -1 : 1;
      const orbitAng = phase * 1.8 + i * Math.PI;
      const activeLift = rig.shieldActive ? 0 : -0.32;
      orb.position.x = side * (0.88 + Math.cos(orbitAng) * 0.14);
      orb.position.y = (1.98 + activeLift + Math.sin(orbitAng * 1.4) * 0.14) * aliveBlend + 0.35 * down;
      orb.position.z = 0.08 + Math.sin(orbitAng) * 0.22 + rig.aimBlend * 0.16;
      orb.rotation.y += safeDt * (rig.shieldActive ? 2.6 : 0.6) * side;
      orb.rotation.x = Math.sin(orbitAng) * 0.25;
    }
  }
}
