import { useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TacticalWeaponSpec } from '../data/gameCatalog';
import type { DeltaMapId, DeltaVehicleId, DeltaWeatherId } from '../data/battlefieldMaps';
import {
  getDeltaSkinSpec,
  type WeaponCharmId,
  type WeaponSprayId,
} from '../data/deltaCosmetics';
import type { TacticalGadgetId } from '../data/tacticalEcosystem';
import type { WeaponSkinId } from '../types/game';
import { bindFieldAudio, SFX } from '../utils/sound';
import {
  buildBattlefieldEnvironment3D,
  type BattlefieldEnvHandle,
  type BattlefieldEnvOptions,
} from './environmentBuilder3D';
import {
  buildDroneSiegeWorld,
  buildExtractionVaultWorld,
  buildTowerClashWorld,
  paintHoloTag,
  type GameMode3D,
} from './modes3d';
import {
  animateAircraftRig,
  animateTankRig,
  buildAircraft3D,
  buildArmoredBuggy3D,
  buildOffroadJeep3D,
  buildSnowmobile3D,
  buildTankBoss3D,
  createEmpC4DetonationFX,
  createFragExplosionFX,
  createReconPulseFX,
  createSmokeCloudFX,
  type ShowcaseVehicleHandle3D,
  type TacticalFXHandle,
} from './tacticalVehicles3D';
import {
  getMpSafeBlasterInfo,
  isWeChatMpLearningMode,
  type MpSafeBlasterInfo,
} from '../utils/mpCompliance';
import {
  animateWeaponCosmetics3D,
  applyLoadoutAttachmentsToWeapon,
  applyWeaponCosmetics3D,
  buildTacticalWeapon3D,
  disposeBuiltWeapon3D,
  type BuiltWeapon3D,
  type WeaponLoadoutSlotId,
} from './weapons3d';
import {
  applyPBRTextureSetToMaterial,
  applyPanoramicSkyEnvironment,
  configurePhotorealRenderer,
  createPhotorealComposer,
  detectGpuPerformanceTier,
  disposePanoramicSkyCache,
  optimizeSceneMaterialsForTier,
  type AtmosphericEnvResult,
} from './PhotorealPBR';
import {
  GLB_ASSET_REGISTRY,
  GLB_MATERIAL_SLOTS,
  mountGlbSwap,
  type GlbSwapHandle,
} from './glbLoader';

export type { GameMode3D };

function cancelWeaponGlbSwap(built: BuiltWeapon3D | null | undefined): void {
  const handle = built?.root?.userData?.__glbSwapHandle as GlbSwapHandle | undefined;
  if (handle) {
    handle.cancel();
    delete built!.root.userData.__glbSwapHandle;
  }
}

/**
 * Futuristic titanium-sapphire Sci-Fi Starlight Energy Decoder built exclusively
 * when `isWeChatMpLearningMode()` is true (0 realistic firearm silhouette/gunstock/barrel).
 * Streams `models/weapons/mp_star_decoder.glb` via `mountGlbSwap` over instant procedural fallback.
 */
function buildSciFiStarlightDecoder3D(
  blaster: MpSafeBlasterInfo,
  isMobile = false
): BuiltWeapon3D {
  const root = new THREE.Group();
  root.name = `mp_scifi_decoder_${blaster.id}`;

  const fallbackGroup = new THREE.Group();
  fallbackGroup.name = 'mp_decoder_fallback';

  const accentColor = new THREE.Color(blaster.accentHex || '#38bdf8');
  const coreColor = new THREE.Color(blaster.coreHex || '#f5c85c');

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x1e3554,
    roughness: 0.28,
    metalness: 0.62,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: 0xe6effa,
    roughness: 0.26,
    metalness: 0.25,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf5c85c,
    roughness: 0.24,
    metalness: 0.82,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreColor,
    emissive: coreColor,
    emissiveIntensity: 1.55,
    roughness: 0.14,
    metalness: 0.2,
    toneMapped: false,
  });
  const holoMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x243b5e,
    roughness: 0.62,
    metalness: 0.2,
  });

  // Streamlined ovoid sapphire-ivory scanner core body (zero rifle/gunstock silhouette)
  const mainBody = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.105, 0.44, 3, 0.036), hullMat);
  mainBody.position.set(0, 0.01, -0.06);
  fallbackGroup.add(mainBody);

  // Sculpted pearl-ivory side wings curving forward
  for (const sx of [-0.062, 0.062]) {
    const wing = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.072, 0.36, 2, 0.01), ivoryMat);
    wing.position.set(sx, 0.014, -0.1);
    fallbackGroup.add(wing);

    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.34), goldTrimMat);
    goldStripe.position.set(sx * 1.14, 0.024, -0.14);
    fallbackGroup.add(goldStripe);
  }

  // Twin sleek upper & lower blue-gold holographic emitter guide arcs enclosing open channel
  const upperArc = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.024, 0.44, 2, 0.01), ivoryMat);
  upperArc.position.set(0, 0.076, -0.34);
  fallbackGroup.add(upperArc);
  const lowerArc = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.026, 0.42, 2, 0.01), hullMat);
  lowerArc.position.set(0, -0.054, -0.33);
  fallbackGroup.add(lowerArc);

  // Rear champagne-gold ergonomic energy cap (rounded pod, zero gunstock)
  const rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), goldTrimMat);
  rearCap.scale.set(0.92, 0.86, 1.1);
  rearCap.position.set(0, 0.01, 0.16);
  fallbackGroup.add(rearCap);

  // Floating glowing Starlight Crystal Core inside boltGroup (pulses & slides smoothly on cast!)
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.012, -0.3);
  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), coreMat);
  crystalCore.scale.set(0.95, 0.95, 1.55);
  boltGroup.add(crystalCore);
  const crystalHalo = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), holoMat);
  crystalHalo.rotation.y = Math.PI / 2;
  boltGroup.add(crystalHalo);
  fallbackGroup.add(boltGroup);

  // 3 Concentric Translucent Cyan-Gold Projector Rings along the emitter channel (railCoils)
  const railCoils: THREE.Mesh[] = [];
  const ringConfigs: Array<[number, number]> = [
    [-0.22, 0.064],
    [-0.38, 0.056],
    [-0.54, 0.048],
  ];
  for (let i = 0; i < ringConfigs.length; i++) {
    const [rz, rr] = ringConfigs[i];
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(rr, 0.009, 8, 22),
      i === 1 ? goldTrimMat : holoMat
    );
    ring.position.set(0, 0.012, rz);
    fallbackGroup.add(ring);
    railCoils.push(ring);
  }

  // Floating Holographic Focusing Lens above upper crest (reticleGlow — zero gun scope!)
  const reticleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 22), holoMat);
  reticleGlow.position.set(0, 0.132, -0.14);
  fallbackGroup.add(reticleGlow);
  const lensCenter = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), coreMat);
  lensCenter.position.set(0, 0.132, -0.14);
  fallbackGroup.add(lensCenter);

  // Sleek Energy Cell Pod (magGroup — glowing crystal cell, zero ammo magazine)
  const magGroup = new THREE.Group();
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.11, 10), coreMat);
  cell.position.set(0, -0.075, -0.04);
  cell.rotation.x = 0.2;
  magGroup.add(cell);
  fallbackGroup.add(magGroup);

  root.add(fallbackGroup);

  // Futuristic Energy Gauntlet Support (hidden automatically in 360° armory inspect!)
  const handsGroup = new THREE.Group();
  const rightGrip = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.085, 0.11, 2, 0.024), gloveMat);
  rightGrip.position.set(0.015, -0.085, 0.08);
  handsGroup.add(rightGrip);
  const leftSupport = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.068, 0.12, 2, 0.022), gloveMat);
  leftSupport.position.set(-0.045, -0.068, -0.22);
  handsGroup.add(leftSupport);
  const cuffRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), goldTrimMat);
  cuffRing.position.set(0.015, -0.095, 0.14);
  handsGroup.add(cuffRing);
  root.add(handsGroup);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.012, -0.62);
  root.add(muzzlePoint);

  const ejectPoint = new THREE.Object3D();
  ejectPoint.position.set(0.06, 0.02, -0.08);
  root.add(ejectPoint);

  const laserOrigin = new THREE.Object3D();
  laserOrigin.position.set(0, 0.012, -0.58);
  root.add(laserOrigin);

  // Stream photorealistic brushed titanium + sapphire crystal MP decoder GLB over procedural fallback
  const glbSwap = mountGlbSwap(
    root,
    fallbackGroup,
    'models/weapons/mp_star_decoder.glb',
    (inst) => {
      const emissiveMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.EMISSIVE] || [];
      for (const m of emissiveMats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std.isMeshStandardMaterial) continue;
        std.color.copy(accentColor);
        std.emissive.copy(accentColor);
        std.emissiveIntensity = 1.95;
        std.toneMapped = false;
        std.needsUpdate = true;
      }
      const accentMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.ACCENT] || [];
      for (const m of accentMats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std.isMeshStandardMaterial) continue;
        std.color.copy(coreColor);
        std.metalness = 0.92;
        std.roughness = 0.18;
        std.needsUpdate = true;
      }
      if (inst.pivots['pivot_muzzle']) {
        muzzlePoint.position.copy(inst.pivots['pivot_muzzle'].position);
      }
      if (inst.pivots['pivot_eject']) {
        ejectPoint.position.copy(inst.pivots['pivot_eject'].position);
      }
      if (inst.pivots['pivot_laser']) {
        laserOrigin.position.copy(inst.pivots['pivot_laser'].position);
      }
      if (inst.pivots['pivot_rail_rotor']) {
        root.userData.railRotor = inst.pivots['pivot_rail_rotor'];
      }
    },
    {
      castShadow: !isMobile,
      receiveShadow: !isMobile,
      isMobile,
      applyGunmetalPbr: true,
      envMapIntensity: 1.25,
    }
  );
  root.userData.__glbSwapHandle = glbSwap;

  return {
    root,
    boltGroup,
    magGroup,
    muzzlePoint,
    ejectPoint,
    laserOrigin,
    handsGroup,
    adsOffset: new THREE.Vector3(0, -0.145, -0.44),
    hipOffset: new THREE.Vector3(0.24, -0.24, -0.56),
    railCoils,
    reticleGlow,
  };
}

export interface RangeShotEvent {
  seq: number;
  lane: number; // 0..3 targets, -1 armor core/boss, -2 armory test fire, -3 EMP wave, -4 Orbital Ult
  hit: boolean;
  headshot?: boolean;
  overdrive?: boolean;
  micro?: boolean;
  loadMag?: boolean;
  empWave?: boolean;
  orbitalUlt?: boolean;
  empEliminatedLanes?: number[];
  enemyCounterLane?: number;
  revealCorrectLane?: number;
  gadgetFx?: TacticalGadgetId;
}

export type Range3DMode =
  | 'lobby'
  | 'armory'
  | 'brief'
  | 'snipe'
  | 'spell'
  | 'context'
  | 'extract_decision'
  | 'victory';

export interface Range3DTargetLabel {
  id: string;
  word: string;
  destroyed?: boolean;
  empDisabled?: boolean;
}

interface TacticalRange3DProps {
  weapon: TacticalWeaponSpec;
  skinId?: WeaponSkinId;
  deltaSkinId?: string;
  charmId?: WeaponCharmId;
  sprayId?: WeaponSprayId;
  loadoutLevels?: Partial<Record<WeaponLoadoutSlotId, number>>;
  mapId?: DeltaMapId;
  weatherId?: DeltaWeatherId;
  vehicleId?: DeltaVehicleId;
  mode: Range3DMode;
  gameMode?: GameMode3D;
  targetLabels?: Range3DTargetLabel[];
  armorPct?: number;
  vaultTier?: number;
  vaultBreached?: boolean;
  towerHpPct?: number;
  /** 0..1 progress of countdown urgency (targets/drones creep closer as urgency rises!) */
  urgency?: number;
  slowMoActive?: boolean;
  overdriveActive?: boolean;
  shotEvent: RangeShotEvent | null;
  adsActive?: boolean;
  onToggleAds?: (ads: boolean) => void;
  onShootTargetIndex?: (idx: number, isHeadshot: boolean) => void;
  onFreeFireHit?: (isHeadshot: boolean) => void;
  /** Optional home lobby magazine count; <= 0 triggers dry-fire click & onDryFire without knocking targets */
  lobbyAmmo?: number;
  onDryFire?: () => void;
  /** Optional 0..3 lane index highlighted as revealed correct answer during lobby range drills */
  lobbyRevealLane?: number | null;
  /** Invoked once right after the first WebGL frame renders */
  onFirstFrameReady?: () => void;
  /** Pauses the 3D rAF render loop cleanly when fullscreen UI overlays/modals cover the canvas */
  paused?: boolean;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVy: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface Tracer3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ShockRing3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface TargetRig3D {
  index: number;
  root: THREE.Group;
  baseMount: THREE.Group;
  hinge: THREE.Group;
  headMat: THREE.MeshBasicMaterial;
  bodyHitbox: THREE.Mesh;
  headHitbox: THREE.Mesh;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  knockAngle: number;
  targetKnock: number;
  hitFlash: number;
  lastRenderedKey: string;
  resetTimer: number;
  baseX: number;
  lockProgress: number;
}

interface ArmorPetal3D {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

function createConcreteTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#242d38';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(8, 12, 18, 0.55)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 0; x <= size; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  let s = 4201;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967295;
  };
  for (let i = 0; i < 450; i++) {
    const v = 28 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 11},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 4, 2 + rand() * 3);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: map };
}

function createFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#18202b';
  ctx.fillRect(0, 0, size, size);

  let s = 9001;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967295;
  };
  for (let i = 0; i < 500; i++) {
    const v = 20 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 10},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 5, 2 + rand() * 5);
  }

  // Vivid amber shooting lane dividers
  ctx.fillStyle = 'rgba(245, 180, 56, 0.58)';
  for (const x of [85, 199, 313, 427]) {
    ctx.fillRect(x, 0, 3, size);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 150, size, 3);
  ctx.fillRect(0, 280, size, 3);
  ctx.fillRect(0, 410, size, 4);

  ctx.fillStyle = 'rgba(245, 185, 66, 0.72)';
  ctx.font = '900 21px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('10M  CQB ZONE', 256, 400);
  ctx.fillText('25M  ASSAULT', 256, 270);
  ctx.fillText('50M  SNIPER LINE', 256, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

function createHeadshotGongTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Matte ballistic gunmetal steel plate (zero cartoon arcade yellow-red box)
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#1c2228');
  bg.addColorStop(1, '#111519');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle brushed horizontal grain
  ctx.fillStyle = 'rgba(210, 220, 230, 0.04)';
  for (let y = 6; y < 124; y += 6) {
    ctx.fillRect(8, y, 240, 1);
  }

  // Thin weathered olive-steel border + muted amber tactical corner ticks
  ctx.strokeStyle = '#53606a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.strokeStyle = '#d4a24c';
  ctx.lineWidth = 4;
  const tick = 16;
  ctx.beginPath();
  ctx.moveTo(4, 4 + tick); ctx.lineTo(4, 4); ctx.lineTo(4 + tick, 4);
  ctx.moveTo(252 - tick, 4); ctx.lineTo(252, 4); ctx.lineTo(252, 4 + tick);
  ctx.moveTo(4, 124 - tick); ctx.lineTo(4, 124); ctx.lineTo(4 + tick, 124);
  ctx.moveTo(252 - tick, 124); ctx.lineTo(252, 124); ctx.lineTo(252, 124 - tick);
  ctx.stroke();

  // Subdued ballistic sight reticle
  ctx.strokeStyle = '#c89b4b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(66, 64, 28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(66, 28); ctx.lineTo(66, 44);
  ctx.moveTo(66, 84); ctx.lineTo(66, 100);
  ctx.moveTo(30, 64); ctx.lineTo(46, 64);
  ctx.moveTo(86, 64); ctx.lineTo(102, 64);
  ctx.stroke();

  ctx.fillStyle = '#c89b4b';
  ctx.beginPath();
  ctx.arc(66, 64, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e5c176';
  ctx.font = '800 50px "JetBrains Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('×2', 118, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Delta Force matte ballistic tungsten-obsidian stencil target display
 * (high-contrast typography with crisp drop-shadow, large [1]-[4] hotkey plate,
 * and smooth animated tactical lock-on brackets on hover).
 */
function paintTargetPlate(
  rig: TargetRig3D,
  word: string,
  hotkey: number,
  hovered: boolean,
  hoverHead: boolean,
  status: 'normal' | 'hit' | 'miss' | 'lobby' | 'emp',
  accentHex: string,
  lockProgress = 0
) {
  const lockStep = Math.round(Math.max(0, Math.min(1, lockProgress)) * 12);
  const key = `${word}|${hotkey}|${hovered ? 1 : 0}|${hoverHead ? 1 : 0}|${lockStep}|${status}|${accentHex}`;
  if (rig.lastRenderedKey === key) return;
  rig.lastRenderedKey = key;

  const { ctx, canvas } = rig;
  const w = canvas.width;
  const h = canvas.height;
  const lockT = lockStep / 12;
  const isLocked = hovered || hoverHead;

  ctx.clearRect(0, 0, w, h);

  // Deep matte tungsten-obsidian ballistic backing for maximum contrast across bright & dark maps
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (status === 'hit') {
    bg.addColorStop(0, '#0f2a20');
    bg.addColorStop(1, '#081813');
  } else if (status === 'miss') {
    bg.addColorStop(0, '#311318');
    bg.addColorStop(1, '#1c0a0d');
  } else if (status === 'emp') {
    bg.addColorStop(0, '#131d25');
    bg.addColorStop(1, '#0b1117');
  } else if (isLocked) {
    bg.addColorStop(0, '#1c2430');
    bg.addColorStop(1, '#0e131a');
  } else {
    bg.addColorStop(0, '#131820');
    bg.addColorStop(1, '#090d12');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top CNC metallic specular rim
  ctx.fillStyle = isLocked ? 'rgba(255, 227, 148, 0.22)' : 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(6, 6, w - 12, 2);

  // Subtle brushed dark steel micro-texture lines
  ctx.fillStyle = 'rgba(220, 230, 242, 0.024)';
  for (let y = 66; y < h - 12; y += 8) {
    ctx.fillRect(14, y, w - 28, 1);
  }

  // Understated ballistic silhouette crosshair guide
  ctx.strokeStyle = isLocked ? 'rgba(226, 169, 59, 0.14)' : 'rgba(155, 168, 178, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2, 68);
  ctx.lineTo(w / 2, h - 18);
  ctx.moveTo(24, h * 0.64);
  ctx.lineTo(w - 24, h * 0.64);
  ctx.stroke();

  // Outer matte steel / gold / emerald bevel frame
  const borderCol =
    status === 'hit'
      ? '#2ec486'
      : status === 'miss'
        ? '#d95362'
        : status === 'emp'
          ? '#64798a'
          : isLocked
            ? '#e2a93b'
            : '#475361';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = isLocked ? 4.5 : 3;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Outer precision corner L-brackets
  const bracketCol =
    status === 'hit'
      ? '#6ee7b7'
      : status === 'miss'
        ? '#f87171'
        : isLocked
          ? '#ffe394'
          : '#8494a3';
  ctx.strokeStyle = bracketCol;
  ctx.lineWidth = 4.5;
  const br = 22;
  ctx.beginPath();
  ctx.moveTo(5, 5 + br); ctx.lineTo(5, 5); ctx.lineTo(5 + br, 5);
  ctx.moveTo(w - 5 - br, 5); ctx.lineTo(w - 5, 5); ctx.lineTo(w - 5, 5 + br);
  ctx.moveTo(5, h - 5 - br); ctx.lineTo(5, h - 5); ctx.lineTo(5 + br, h - 5);
  ctx.moveTo(w - 5 - br, h - 5); ctx.lineTo(w - 5, h - 5); ctx.lineTo(w - 5, h - 5 - br);
  ctx.stroke();

  // Matte steel stencil header strip
  const headerH = 54;
  ctx.fillStyle =
    status === 'hit'
      ? 'rgba(46, 196, 134, 0.16)'
      : status === 'miss'
        ? 'rgba(217, 83, 98, 0.22)'
        : isLocked
          ? 'rgba(226, 169, 59, 0.16)'
          : 'rgba(22, 28, 37, 0.96)';
  ctx.fillRect(9, 9, w - 18, headerH);
  ctx.fillStyle = isLocked ? 'rgba(226, 169, 59, 0.42)' : 'rgba(130, 145, 162, 0.24)';
  ctx.fillRect(9, 9 + headerH, w - 18, 1.5);

  // Larger, unmistakable machined hotkey badge ([1]..[4])
  const badgeX = 16;
  const badgeY = 15;
  const badgeW = 68;
  const badgeH = 42;
  ctx.fillStyle =
    status === 'hit'
      ? '#2ec486'
      : status === 'miss'
        ? '#c94a58'
        : isLocked
          ? '#e2a93b'
          : '#0b1016';
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle =
    status === 'hit'
      ? '#86efac'
      : isLocked
        ? '#ffe394'
        : 'rgba(203, 213, 225, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

  ctx.fillStyle =
    status === 'hit' || isLocked ? '#090d12' : '#f8fafc';
  ctx.font = '900 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`[${hotkey}]`, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

  // Subtle lane stencil callsign next to hotkey badge
  ctx.fillStyle = isLocked ? '#ffe394' : '#9aa8b8';
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SEC-0${hotkey}`, badgeX + badgeW + 14, badgeY + badgeH / 2 + 1);

  // Status indicator (right side of header strip)
  const statusColor =
    status === 'hit'
      ? '#6ee7b7'
      : status === 'miss'
        ? '#fca5a5'
        : status === 'emp'
          ? '#94a3b8'
          : isLocked
            ? '#ffe394'
            : '#8d9cae';
  const statusText =
    status === 'hit'
      ? 'CLEARED'
      : status === 'miss'
        ? 'DEFLECTED'
        : status === 'emp'
          ? 'JAMMED'
          : hoverHead
            ? 'CRIT ×2'
            : hovered
              ? 'LOCKED'
              : status === 'lobby'
                ? 'ARMED'
                : 'READY';
  ctx.fillStyle = statusColor;
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(statusText, w - 20, badgeY + badgeH / 2 + 1);

  // Animated inner tactical target-lock brackets cinching inward around word on hover
  if (lockT > 0.02 && status !== 'emp') {
    const padX = 34 - lockT * 14;
    const topY = 82 - lockT * 8;
    const botY = h - 24 + lockT * 6;
    const arm = 18 + lockT * 8;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.25 + lockT * 0.75);
    ctx.strokeStyle = hoverHead ? '#fde68a' : '#e2a93b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    // Top-left inner lock bracket
    ctx.moveTo(padX, topY + arm); ctx.lineTo(padX, topY); ctx.lineTo(padX + arm, topY);
    // Top-right inner lock bracket
    ctx.moveTo(w - padX - arm, topY); ctx.lineTo(w - padX, topY); ctx.lineTo(w - padX, topY + arm);
    // Bottom-left inner lock bracket
    ctx.moveTo(padX, botY - arm); ctx.lineTo(padX, botY); ctx.lineTo(padX + arm, botY);
    // Bottom-right inner lock bracket
    ctx.moveTo(w - padX - arm, botY); ctx.lineTo(w - padX, botY); ctx.lineTo(w - padX, botY - arm);
    // Center left & right aim-lock ticks
    const midY = (topY + botY) * 0.5;
    ctx.moveTo(padX - 6, midY); ctx.lineTo(padX + 8, midY);
    ctx.moveTo(w - padX - 8, midY); ctx.lineTo(w - padX + 6, midY);
    ctx.stroke();
    ctx.restore();
  }

  // Maximum-contrast word ink with crisp drop-shadow & hairline dark outline
  const isCjk = /[\u4e00-\u9fff]/.test(word);
  const wordInk =
    status === 'emp'
      ? 'rgba(156, 176, 192, 0.44)'
      : status === 'hit'
        ? '#6ee7b7'
        : status === 'miss'
          ? '#fca5a5'
          : isLocked
            ? '#ffe394'
            : '#f8fafc';

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = wordInk;
  ctx.strokeStyle = 'rgba(5, 8, 13, 0.82)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.shadowColor =
    status === 'hit'
      ? 'rgba(16, 185, 129, 0.36)'
      : isLocked
        ? 'rgba(0, 0, 0, 0.94)'
        : 'rgba(0, 0, 0, 0.86)';
  ctx.shadowBlur = isLocked ? 12 : 7;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;

  const textCenterY = h * 0.64;
  const maxTextW = w - 50;

  if (isCjk) {
    const cleanZh = word.trim();
    const parts = cleanZh.split(/[；;]/).filter(Boolean);
    const lines =
      parts.length >= 2 && cleanZh.length > 6
        ? [parts[0], parts.slice(1).join('；')]
        : cleanZh.length > 7
          ? [cleanZh.slice(0, Math.ceil(cleanZh.length / 2)), cleanZh.slice(Math.ceil(cleanZh.length / 2))]
          : [cleanZh];
    const zhSize = lines.length > 1 ? 48 : cleanZh.length > 5 ? 58 : 70;
    ctx.font = `900 ${zhSize}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
    if (lines.length === 1) {
      ctx.strokeText(lines[0], w / 2, textCenterY, maxTextW);
      ctx.fillText(lines[0], w / 2, textCenterY, maxTextW);
    } else {
      ctx.strokeText(lines[0], w / 2, h * 0.53, maxTextW);
      ctx.fillText(lines[0], w / 2, h * 0.53, maxTextW);
      ctx.strokeText(lines[1], w / 2, h * 0.77, maxTextW);
      ctx.fillText(lines[1], w / 2, h * 0.77, maxTextW);
    }
  } else {
    const fontSize =
      word.length > 14 ? 48 : word.length > 11 ? 56 : word.length > 8 ? 66 : word.length > 5 ? 76 : 84;
    ctx.font = `900 ${fontSize}px "Inter", "JetBrains Mono", sans-serif`;
    ctx.strokeText(word, w / 2, textCenterY, maxTextW);
    ctx.fillText(word, w / 2, textCenterY, maxTextW);
  }
  ctx.restore();

  if (status === 'emp') {
    ctx.strokeStyle = '#7b94a8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(48, textCenterY);
    ctx.lineTo(w - 48, textCenterY);
    ctx.stroke();
  }

  rig.texture.needsUpdate = true;
}

export function TacticalRange3D({
  weapon,
  skinId = 'default',
  deltaSkinId,
  charmId = 'none',
  sprayId = 'none',
  loadoutLevels,
  mapId = 'zero_dam',
  weatherId = 'clear_day',
  vehicleId = 'none',
  mode,
  gameMode = 'range',
  targetLabels = [],
  armorPct = 100,
  vaultTier = 0,
  vaultBreached = false,
  towerHpPct = 100,
  urgency = 0,
  slowMoActive = false,
  overdriveActive = false,
  shotEvent,
  adsActive = false,
  onToggleAds,
  onShootTargetIndex,
  onFreeFireHit,
  lobbyAmmo,
  onDryFire,
  lobbyRevealLane = null,
  onFirstFrameReady,
  paused = false,
}: TacticalRange3DProps) {
  const mpLearning = isWeChatMpLearningMode();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 0, y: 0 });
  const firePointerIdRef = useRef<number | null>(null);
  const fireLastPosRef = useRef({ x: 0, y: 0 });
  const fireHoldTimerRef = useRef<number | null>(null);
  const envHandleRef = useRef<BattlefieldEnvHandle | null>(null);
  const [isTouchUI, setIsTouchUI] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900)
  );
  const isTouchUIRef = useRef(isTouchUI);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ lane: number; head: boolean }>({ lane: -1, head: false });
  const [hitmarker, setHitmarker] = useState<'none' | 'hit' | 'headshot' | 'miss'>('none');
  const [damageFlash, setDamageFlash] = useState(false);

  const stateRef = useRef({
    weapon,
    skinId,
    deltaSkinId,
    charmId,
    sprayId,
    loadoutLevels,
    mapId,
    weatherId,
    vehicleId,
    mode,
    gameMode,
    targetLabels,
    armorPct,
    vaultTier,
    vaultBreached,
    towerHpPct,
    urgency,
    slowMoActive,
    overdriveActive,
    adsActive,
    onToggleAds,
    onShootTargetIndex,
    onFreeFireHit,
    lobbyAmmo,
    onDryFire,
    lobbyRevealLane,
    onFirstFrameReady,
    paused,
  });

  useEffect(() => {
    isTouchUIRef.current = isTouchUI;
  }, [isTouchUI]);

  useEffect(() => {
    stateRef.current = {
      weapon,
      skinId,
      deltaSkinId,
      charmId,
      sprayId,
      loadoutLevels,
      mapId,
      weatherId,
      vehicleId,
      mode,
      gameMode,
      targetLabels,
      armorPct,
      vaultTier,
      vaultBreached,
      towerHpPct,
      urgency,
      slowMoActive,
      overdriveActive,
      adsActive,
      onToggleAds,
      onShootTargetIndex,
      onFreeFireHit,
      lobbyAmmo,
      onDryFire,
      lobbyRevealLane,
      onFirstFrameReady,
      paused,
    };
  });

  const engineRef = useRef<{
    triggerShot: (ev: RangeShotEvent) => void;
    swapWeapon: (
      archetype: string,
      nextSkin: WeaponSkinId,
      nextDeltaSkin?: string,
      nextCharm?: WeaponCharmId,
      nextSpray?: WeaponSprayId,
      accentHex?: number
    ) => void;
    applyCosmetics: (
      nextSkin: WeaponSkinId,
      nextDeltaSkin?: string,
      nextCharm?: WeaponCharmId,
      nextSpray?: WeaponSprayId
    ) => void;
    applyLoadout: (levels?: Partial<Record<WeaponLoadoutSlotId, number>>) => void;
    setEnvironment: (nextMapId: DeltaMapId, nextWeatherId: DeltaWeatherId) => void;
    setVehicle: (nextVehicleId: DeltaVehicleId) => void;
    resetArmorCore: () => void;
    fireAtCurrentAim: () => void;
    addTouchLook: (dx: number, dy: number) => void;
    syncPause: (isPaused: boolean) => void;
  } | null>(null);

  const lastShotSeqRef = useRef(-1);
  const lastModeRef = useRef<Range3DMode>(mode);
  const lastWeaponKeyRef = useRef<string | null>(null);
  const lastCosmeticsKeyRef = useRef<string | null>(null);
  const lastLoadoutKeyRef = useRef<string | null>(null);
  const lastEnvPropKeyRef = useRef<string | null>(null);
  const lastVehiclePropRef = useRef<DeltaVehicleId | null>(null);

  // Global window pointer tracking for mobile joystick & hold-fire-to-aim (NEVER drops on iOS Safari / WeChat!)
  useEffect(() => {
    const updateJoy = (clientX: number, clientY: number) => {
      const maxR = 26;
      const dx = clientX - joyOriginRef.current.x;
      const dy = clientY - joyOriginRef.current.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const ang = Math.atan2(dy, dx);
      const nx = dist > 2 ? (Math.cos(ang) * clamped) / maxR : 0;
      const ny = dist > 2 ? (Math.sin(ang) * clamped) / maxR : 0;
      joyVecRef.current = { x: nx, y: ny };
      if (joyKnobRef.current) {
        joyKnobRef.current.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
      }
    };
    const stopFireHold = () => {
      if (fireHoldTimerRef.current !== null) {
        window.clearInterval(fireHoldTimerRef.current);
        fireHoldTimerRef.current = null;
      }
    };
    const onWinMove = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) {
        updateJoy(e.clientX, e.clientY);
      } else if (firePointerIdRef.current === e.pointerId) {
        const dx = e.clientX - fireLastPosRef.current.x;
        const dy = e.clientY - fireLastPosRef.current.y;
        fireLastPosRef.current = { x: e.clientX, y: e.clientY };
        engineRef.current?.addTouchLook(dx, dy);
      }
    };
    const onWinUp = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) {
        joyPointerIdRef.current = null;
        joyVecRef.current = { x: 0, y: 0 };
        if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
      }
      if (firePointerIdRef.current === e.pointerId) {
        firePointerIdRef.current = null;
        stopFireHold();
      }
    };
    const onResize = () => {
      const touchLike =
        window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900;
      setIsTouchUI(touchLike);
    };
    const onWinBlur = () => {
      joyPointerIdRef.current = null;
      joyVecRef.current = { x: 0, y: 0 };
      if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
      firePointerIdRef.current = null;
      stopFireHold();
    };
    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUp, { passive: true });
    window.addEventListener('pointercancel', onWinUp, { passive: true });
    window.addEventListener('blur', onWinBlur);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      stopFireHold();
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onWinBlur);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Persistent High-FPS 3D WebGL Engine
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(320, host.clientWidth || 760);
    const height = Math.max(260, host.clientHeight || 520);

    const isTouchDevice =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isTouchDevice,
      powerPreference: 'high-performance',
      alpha: false,
    });
    // ACES Filmic PBR cinematography + GPU-tier DPR caps + static shadow map mode
    configurePhotorealRenderer(renderer, isTouchDevice, { exposure: 0.92 });
    const gpuTier = detectGpuPerformanceTier(renderer, isTouchDevice);
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    let shadowDirty = true;
    const markShadowDirty = () => {
      if (renderer.shadowMap.enabled) shadowDirty = true;
    };
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111722);
    scene.fog = new THREE.FogExp2(0x111722, 0.0085);

    const initAspect = width / height;
    const initPortrait = initAspect < 0.95;
    const camera = new THREE.PerspectiveCamera(initPortrait ? 66 : 50, initAspect, 0.08, 600);
    camera.position.set(0, 1.58, initPortrait ? 2.05 : 0.35);
    scene.add(camera);

    const composer = createPhotorealComposer(renderer, scene, camera, width, height, isTouchDevice, {
      threshold: 1.55,
      strength: 0.14,
      radius: 0.24,
    });

    // ==================== LAZY NIGHT-MODE LIGHTING RIG (attached ONLY in Siege / Extraction / Tower worlds) ====================
    let nightRigGroup: THREE.Group | null = null;
    const setNightRigActive = (active: boolean) => {
      if (active) {
        if (!nightRigGroup) {
          nightRigGroup = new THREE.Group();
          nightRigGroup.name = 'night_mode_light_rig';
          const hemi = new THREE.HemisphereLight(0xd4e6fa, 0x1a222e, 0.72);
          nightRigGroup.add(hemi);
          const keyDir = new THREE.DirectionalLight(0xfff3de, 1.3);
          keyDir.position.set(3.5, 8.0, 5.0);
          nightRigGroup.add(keyDir);
          if (gpuTier !== 'low') {
            const rimDir = new THREE.DirectionalLight(0x64c8ff, 0.65);
            rimDir.position.set(-5.0, 4.0, -6.0);
            nightRigGroup.add(rimDir);
          }
        }
        if (nightRigGroup.parent !== scene) {
          scene.add(nightRigGroup);
        }
      } else if (nightRigGroup && nightRigGroup.parent === scene) {
        scene.remove(nightRigGroup);
      }
    };

    // Single Dynamic Muzzle Flash Light (omitted on low-tier GPUs so NUM_POINT_LIGHTS === 0 in shaders!)
    const muzzleFlashLight = new THREE.PointLight(0xffb547, 0, 14, 1.4);
    if (gpuTier !== 'low') {
      scene.add(muzzleFlashLight);
    }

    // ==================== LIVE APEX LEXICON BATTLEFIELD ENVIRONMENT & PANORAMIC SKY IBL ====================
    const mpMode = isWeChatMpLearningMode();
    const rangeGlbAbort = new AbortController();
    const rangeGlbSwaps: GlbSwapHandle[] = [];
    let panoEnvHandle: AtmosphericEnvResult | null = null;
    let panoAbortController: AbortController | null = null;
    let activeModeSkyHandle: AtmosphericEnvResult | null = null;
    let appliedEnvThemeKey = '';
    let currentEnvKey = '';

    const disposeOutdoorPanoramicSky = () => {
      if (panoAbortController) {
        panoAbortController.abort();
        panoAbortController = null;
      }
      if (panoEnvHandle) {
        panoEnvHandle.dispose();
        panoEnvHandle = null;
      }
    };

    const disposeModePanoramicSky = () => {
      if (activeModeSkyHandle) {
        activeModeSkyHandle.dispose();
        activeModeSkyHandle = null;
      }
    };

    const applyOutdoorPanoramicSky = (nextMapId: DeltaMapId, nextWeatherId: DeltaWeatherId) => {
      disposeModePanoramicSky();
      disposeOutdoorPanoramicSky();
      panoAbortController = new AbortController();
      const panoEnv = applyPanoramicSkyEnvironment(renderer, scene, nextWeatherId, {
        mapId: nextMapId,
        isMobile: isTouchDevice,
        signal: panoAbortController.signal,
      });
      panoEnvHandle = panoEnv;
      renderer.toneMappingExposure = Math.min(panoEnv.exposure, 0.92);
      scene.environmentIntensity = 0.68;
    };

    const setEnvironment = (nextMapId: DeltaMapId, nextWeatherId: DeltaWeatherId) => {
      const nextKey = `${nextMapId}:${nextWeatherId}`;
      if (nextKey === currentEnvKey && envHandleRef.current) return;
      currentEnvKey = nextKey;
      if (envHandleRef.current) {
        envHandleRef.current.dispose();
        envHandleRef.current = null;
      }
      const envOpts: BattlefieldEnvOptions & { isSciFiMp?: boolean } = {
        mapId: nextMapId,
        weatherId: nextWeatherId,
        arenaMode: 'range',
        isMobile: isTouchDevice,
        isSciFiMp: mpMode,
        skipFallbackSky: true,
      };
      const nextEnv = buildBattlefieldEnvironment3D(scene, envOpts);
      optimizeSceneMaterialsForTier(nextEnv.root, gpuTier);
      const legacySky = nextEnv.root.getObjectByName('battlefield_sky_dome');
      if (legacySky) legacySky.visible = false;
      const legacyPhysSky = nextEnv.root.getObjectByName('photoreal_physical_sky');
      if (legacyPhysSky) legacyPhysSky.visible = false;
      envHandleRef.current = nextEnv;

      applyOutdoorPanoramicSky(nextMapId, nextWeatherId);
      appliedEnvThemeKey = 'battlefield';
      markShadowDirty();
    };

    setEnvironment(stateRef.current.mapId, stateRef.current.weatherId);

    // ==================== EQUIPPED 3D VEHICLE TACTICAL TARMAC SHOWCASE ====================
    const vehicleShowcaseAnchor = new THREE.Group();
    vehicleShowcaseAnchor.name = 'equipped_vehicle_apron_anchor';
    vehicleShowcaseAnchor.position.set(-7.6, 0, -15.6);
    vehicleShowcaseAnchor.rotation.y = 0.56;
    scene.add(vehicleShowcaseAnchor);

    let currentVehicleId: DeltaVehicleId = 'none';
    let equippedVehicleHandle: ShowcaseVehicleHandle3D | null = null;

    const disposeEquippedVehicle = () => {
      if (equippedVehicleHandle) {
        vehicleShowcaseAnchor.remove(equippedVehicleHandle.root);
        equippedVehicleHandle.dispose();
        equippedVehicleHandle = null;
      }
    };

    const setVehicle = (nextVehicleId: DeltaVehicleId) => {
      const resolvedId: DeltaVehicleId = mpMode ? 'none' : nextVehicleId || 'none';
      if (resolvedId === currentVehicleId && (resolvedId === 'none' || equippedVehicleHandle)) {
        return;
      }
      currentVehicleId = resolvedId;
      disposeEquippedVehicle();

      if (resolvedId === 'none') return;

      if (resolvedId === 'uaz_jeep') {
        equippedVehicleHandle = buildOffroadJeep3D(0x84cc16);
        equippedVehicleHandle.root.scale.setScalar(1.05);
      } else if (resolvedId === 'armored_buggy') {
        equippedVehicleHandle = buildArmoredBuggy3D(0xf59e0b);
        equippedVehicleHandle.root.scale.setScalar(1.08);
      } else if (resolvedId === 'snowmobile') {
        equippedVehicleHandle = buildSnowmobile3D(0x38bdf8);
        equippedVehicleHandle.root.scale.setScalar(1.18);
      } else if (resolvedId === 'main_tank') {
        const tankRig = buildTankBoss3D(0xf97316);
        tankRig.shieldMesh.visible = false;
        tankRig.root.scale.setScalar(0.92);
        equippedVehicleHandle = {
          root: tankRig.root,
          update(_dt: number, t: number) {
            tankRig.turretGroup.rotation.y = Math.sin(t * 0.45) * 0.28;
            tankRig.hullGroup.position.y = Math.sin(t * 20) * 0.004;
          },
          dispose: tankRig.dispose,
        };
      } else if (resolvedId === 'stealth_gunship') {
        const gunshipRig = buildAircraft3D('gunship', 0x38bdf8);
        gunshipRig.shieldMesh.visible = false;
        gunshipRig.root.scale.setScalar(0.86);
        gunshipRig.root.position.y = 0.2;
        equippedVehicleHandle = {
          root: gunshipRig.root,
          update(dt: number, t: number) {
            if (gunshipRig.mainRotor) gunshipRig.mainRotor.rotation.y += dt * 7.5;
            if (gunshipRig.tailRotor) gunshipRig.tailRotor.rotation.x += dt * 16;
            gunshipRig.bodyGroup.position.y = Math.sin(t * 3.2) * 0.035;
          },
          dispose: gunshipRig.dispose,
        };
      }

      if (equippedVehicleHandle) {
        optimizeSceneMaterialsForTier(equippedVehicleHandle.root, gpuTier);
        vehicleShowcaseAnchor.add(equippedVehicleHandle.root);
      }
      markShadowDirty();
    };

    setVehicle(stateRef.current.vehicleId);

    // ==================== OPEN-AIR TACTICAL RANGE FOREGROUND DRESSING ====================
    const rangeEnvGroup = new THREE.Group();
    scene.add(rangeEnvGroup);

    const concrete = createConcreteTexture();
    concrete.map.repeat.set(4, 1);
    concrete.bump.repeat.set(4, 1);
    const parapetMat = new THREE.MeshStandardMaterial({
      map: concrete.map,
      roughness: 0.86,
      metalness: 0.06,
    });
    applyPBRTextureSetToMaterial(parapetMat, 'concrete_weathered', 4, 1, 0.88, {
      isMobile: isTouchDevice,
      applyAlbedo: false,
      roughness: 0.86,
      metalness: 0.06,
    });

    // Subtle open-air firing line mat under the player's shooting bench (zero Z-fighting at y = 0.014)
    const floorTex = createFloorTexture();
    const laneMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.56,
      metalness: 0.2,
      transparent: true,
      opacity: 0.42,
    });
    const firingPad = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 4.6), laneMat);
    firingPad.rotation.x = -Math.PI / 2;
    firingPad.position.set(0, 0.014, -1.6);
    firingPad.receiveShadow = !isTouchDevice;
    rangeEnvGroup.add(firingPad);

    // Foreground Tactical Shooting Bench with industrial steel PBR micro-detail
    const benchGroup = new THREE.Group();
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x263140, metalness: 0.72, roughness: 0.44 });
    applyPBRTextureSetToMaterial(benchMat, 'steel_deck_industrial', 3, 1, 0.75, {
      isMobile: isTouchDevice,
      applyAlbedo: false,
      roughness: 0.44,
      metalness: 0.72,
      envMapIntensity: 1.15,
    });
    const benchTop = new THREE.Mesh(new RoundedBoxGeometry(6.8, 0.12, 0.9, 2, 0.02), benchMat);
    benchTop.position.set(0, 0.88, -1.45);
    benchTop.castShadow = !isTouchDevice;
    benchTop.receiveShadow = !isTouchDevice;
    benchGroup.add(benchTop);

    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3a4a38, metalness: 0.38, roughness: 0.56 });
    const ammoCrate = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.24, 0.28, 2, 0.015), crateMat);
    ammoCrate.position.set(-1.35, 1.06, -1.42);
    ammoCrate.rotation.y = 0.22;
    ammoCrate.castShadow = !isTouchDevice;
    ammoCrate.receiveShadow = !isTouchDevice;
    benchGroup.add(ammoCrate);
    rangeEnvGroup.add(benchGroup);

    // Low far sniper bunker parapet (keeps outdoor sky dome & tactical battlefield landmarks 100% visible!)
    const bunkerWall = new THREE.Mesh(
      new RoundedBoxGeometry(10.8, 1.12, 0.65, 2, 0.04),
      parapetMat
    );
    bunkerWall.position.set(0, 0.56, -26.5);
    bunkerWall.castShadow = !isTouchDevice;
    bunkerWall.receiveShadow = !isTouchDevice;
    rangeEnvGroup.add(bunkerWall);

    // ==================== LAZY 360° GUNSMITH SHOWROOM PEDESTAL (ZERO BOOT GLB/LIGHT OVERHEAD!) ====================
    const armoryPedestalGroup = new THREE.Group();
    const armoryPivot = new THREE.Group();
    armoryPivot.position.set(0, 1.78, -1.45);
    armoryPedestalGroup.add(armoryPivot);
    let armoryBayInitialized = false;
    let pedGlowRing: THREE.Mesh | null = null;

    const ensureArmoryBay = () => {
      if (armoryBayInitialized) return;
      armoryBayInitialized = true;

      // Consolidated 2-Point Studio Rig (Key + Champagne Rim — hemisphere & envMap supply soft fill/bounce)
      const gunsmithKeyLight = new THREE.PointLight(0xfff6e8, 2.8, 9.0, 1.1);
      gunsmithKeyLight.position.set(0.25, 3.25, -0.65);
      armoryPedestalGroup.add(gunsmithKeyLight);

      const gunsmithRimLight = new THREE.PointLight(0xffd9a0, 2.3, 8.5, 1.1);
      gunsmithRimLight.position.set(1.45, 2.35, -2.55);
      armoryPedestalGroup.add(gunsmithRimLight);

      // Fallback pedestal (automatically hidden once env_gunsmith_armory.glb bunker bay mounts)
      const pedestalFallbackGroup = new THREE.Group();
      pedestalFallbackGroup.name = 'armory_pedestal_fallback';
      const pedBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.1, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e2733, metalness: 0.85, roughness: 0.26 })
      );
      pedBase.position.set(0, 1.18, -1.45);
      pedestalFallbackGroup.add(pedBase);

      pedGlowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.016, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0xd4a24c })
      );
      pedGlowRing.rotation.x = Math.PI / 2;
      pedGlowRing.position.set(0, 1.28, -1.45);
      pedestalFallbackGroup.add(pedGlowRing);
      armoryPedestalGroup.add(pedestalFallbackGroup);

      // Stream Gunsmith Armory Bunker Bay GLB ONLY when user opens Armory / Victory showcase!
      const armoryBayAnchor = new THREE.Group();
      armoryBayAnchor.name = 'gunsmith_armory_bay_anchor';
      armoryBayAnchor.position.set(0, 0.098, -1.506);
      armoryPedestalGroup.add(armoryBayAnchor);
      rangeGlbSwaps.push(
        mountGlbSwap(
          armoryBayAnchor,
          pedestalFallbackGroup,
          GLB_ASSET_REGISTRY.env_gunsmith_armory,
          undefined,
          {
            signal: rangeGlbAbort.signal,
            freezeStatic: true,
            castShadow: false,
            receiveShadow: !isTouchDevice,
            isMobile: isTouchDevice,
            scale: 1.12,
            pbrRepeat: 2,
            envMapIntensity: 0.92,
          }
        )
      );
    };

    const setArmoryBayActive = (active: boolean) => {
      if (active) {
        ensureArmoryBay();
        if (armoryPedestalGroup.parent !== scene) {
          scene.add(armoryPedestalGroup);
        }
        armoryPedestalGroup.visible = true;
      } else if (armoryPedestalGroup.parent === scene) {
        armoryPedestalGroup.visible = false;
        scene.remove(armoryPedestalGroup);
      }
    };

    const syncShowcaseWeaponEnvIntensity = (weaponRoot: THREE.Object3D, inShowcase: boolean) => {
      weaponRoot.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          if (std.userData?.__preserveGlass || std.userData?.__preserveGlow) continue;
          if (typeof std.userData.__baseEnvIntensity !== 'number') {
            std.userData.__baseEnvIntensity =
              typeof std.envMapIntensity === 'number' ? std.envMapIntensity : 1.0;
          }
          const baseEnv = std.userData.__baseEnvIntensity as number;
          const nextEnv = inShowcase ? Math.max(1.15, baseEnv) : baseEnv;
          if (Math.abs((std.envMapIntensity ?? 1) - nextEnv) > 0.01) {
            std.envMapIntensity = nextEnv;
            std.needsUpdate = true;
          }
        }
      });
    };

    // ==================== 4 BALLISTIC MIL-SIM 3D TARGET STANDS + STENCIL DISPLAYS ====================
    const targetsGroup = new THREE.Group();
    scene.add(targetsGroup);

    const targetRigs: TargetRig3D[] = [];
    const laneXs = [-3.42, -1.14, 1.14, 3.42];
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, metalness: 0.84, roughness: 0.3 });
    const railMountMat = new THREE.MeshStandardMaterial({ color: 0x202833, metalness: 0.75, roughness: 0.45 });
    const headGongTex = createHeadshotGongTexture();

    const initNarrow = initAspect < 1.15;
    for (let i = 0; i < 4; i++) {
      const root = new THREE.Group();
      const isTopRow = i < 2;
      if (initNarrow) {
        const col = i % 2 === 0 ? -1.24 : 1.24;
        root.position.set(
          col,
          isTopRow ? 1.72 : -0.26,
          initPortrait ? (isTopRow ? -11.4 : -10.2) : isTopRow ? -10.2 : -8.9
        );
        root.scale.setScalar(isTopRow ? 0.92 : 0.86);
      } else {
        root.position.set(laneXs[i], 0, -10.5);
      }

      // Grounded ballistic stand hinge (y = 0 aligns env_range_target_stand.glb flush with floor & pivots!)
      const hinge = new THREE.Group();
      hinge.position.set(0, 0, 0);
      root.add(hinge);

      // Instant procedural fallback (hidden automatically once env_range_target_stand.glb mounts)
      const standFallbackGroup = new THREE.Group();
      standFallbackGroup.name = `target_stand_fallback_${i}`;

      const baseMount = new THREE.Group();
      if (initNarrow && isTopRow) baseMount.visible = false;
      const baseBox = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.22, 0.7, 2, 0.03), railMountMat);
      baseBox.position.set(0, 0.11, 0);
      baseMount.add(baseBox);

      for (const sx of [-0.42, 0.42]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), steelMat);
        strut.position.set(sx, 0.72, 0);
        baseMount.add(strut);
      }
      standFallbackGroup.add(baseMount);

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x2c343d,
        metalness: 0.82,
        roughness: 0.34,
      });
      const torsoFrame = new THREE.Mesh(new RoundedBoxGeometry(2.14, 1.32, 0.14, 2, 0.03), frameMat);
      torsoFrame.position.set(0, 1.54, 0);
      standFallbackGroup.add(torsoFrame);

      const headFrame = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.44, 0.11, 2, 0.03), steelMat);
      headFrame.position.set(0, 2.42, 0);
      standFallbackGroup.add(headFrame);

      hinge.add(standFallbackGroup);

      // Mount Blender heavy-steel motorized ballistic target stand (pivot_screen [0,1.54,0.082], pivot_gong [0,2.42,0])
      rangeGlbSwaps.push(
        mountGlbSwap(
          hinge,
          standFallbackGroup,
          GLB_ASSET_REGISTRY.env_range_target_stand,
          undefined,
          {
            signal: rangeGlbAbort.signal,
            freezeStatic: true,
            castShadow: !isTouchDevice,
            receiveShadow: !isTouchDevice,
            isMobile: isTouchDevice,
            pbrRepeat: 2,
            envMapIntensity: 0.95,
          }
        )
      );

      const headMat = new THREE.MeshBasicMaterial({
        map: headGongTex,
        color: 0xffffff,
        toneMapped: false,
      });
      const headCore = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.34), headMat);
      headCore.position.set(0, 2.42, 0.086);
      hinge.add(headCore);

      // Matte ballistic dark-slate stencil word display aligned 1:1 to GLB pivot_screen
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 300;
      const ctx = canvas.getContext('2d')!;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = isTouchDevice ? 2 : 4;

      const plateMat = new THREE.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
      });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 1.18), plateMat);
      plate.position.set(0, 1.54, 0.088);
      hinge.add(plate);

      // Separate Body & Headshot Raycast Hitboxes so aiming at the upper gong scores HEADSHOT ×2!
      const bodyHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(2.22, 1.46, 0.36),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      bodyHitbox.position.set(0, 1.54, 0);
      bodyHitbox.userData = { targetIndex: i, isHeadshot: false };
      hinge.add(bodyHitbox);

      const headHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.56, 0.38),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      headHitbox.position.set(0, 2.42, 0);
      headHitbox.userData = { targetIndex: i, isHeadshot: true };
      hinge.add(headHitbox);

      targetsGroup.add(root);

      const rig: TargetRig3D = {
        index: i,
        root,
        baseMount,
        hinge,
        headMat,
        bodyHitbox,
        headHitbox,
        canvas,
        ctx,
        texture,
        knockAngle: 0,
        targetKnock: 0,
        hitFlash: 0,
        lastRenderedKey: '',
        resetTimer: 0,
        baseX: laneXs[i],
        lockProgress: 0,
      };
      paintTargetPlate(rig, `TARGET 0${i + 1}`, i + 1, false, false, 'lobby', '#f59e0b', 0);
      targetRigs.push(rig);
    }

    // ==================== PHASE 3: 3D HEAVY ARMORED BOSS CORE ====================
    const armorCoreGroup = new THREE.Group();
    armorCoreGroup.position.set(0, 1.9, -9.8);
    armorCoreGroup.visible = false;
    scene.add(armorCoreGroup);

    const coreInnerMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      metalness: 0.3,
      roughness: 0.2,
    });
    const coreSphere = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), coreInnerMat);
    armorCoreGroup.add(coreSphere);

    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.065, 12, 36),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.0,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    armorCoreGroup.add(coreRing);

    const armorPetals: ArmorPetal3D[] = [];
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0x323e4d,
      metalness: 0.86,
      roughness: 0.3,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.88, 0.14, 2, 0.025), petalMat);
      const basePos = new THREE.Vector3(Math.cos(ang) * 0.96, Math.sin(ang) * 0.96, 0.28);
      const baseRot = new THREE.Euler(0, 0, ang + Math.PI / 2);
      petal.position.copy(basePos);
      petal.rotation.copy(baseRot);
      armorCoreGroup.add(petal);
      armorPetals.push({
        mesh: petal,
        basePos,
        baseRot,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    let armorExploded = false;
    let armorShake = 0;
    let armorShieldFlash = 0;

    // ==================== 3D EXPANDING EMP SHOCKWAVE DOME ====================
    const empDomeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const empDome = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), empDomeMat);
    empDome.position.set(0, 1.5, -2.5);
    empDome.visible = false;
    scene.add(empDome);
    let empWaveLife = 0;

    // ==================== LAZY 3D MODE WORLDS (SIEGE / EXTRACTION / TOWER CLASH — ZERO LOBBY BOOT OVERHEAD!) ====================
    const modeWorldOpts = { isMobile: isTouchDevice, isSciFiMp: mpMode };
    let siegeWorld: ReturnType<typeof buildDroneSiegeWorld> | null = null;
    let vaultWorld: ReturnType<typeof buildExtractionVaultWorld> | null = null;
    let towerWorld: ReturnType<typeof buildTowerClashWorld> | null = null;
    let siegeGunship: ReturnType<typeof buildAircraft3D> | null = null;
    let siegeJet: ReturnType<typeof buildAircraft3D> | null = null;
    let vaultReconJet: ReturnType<typeof buildAircraft3D> | null = null;
    let towerGuardTank: ReturnType<typeof buildTankBoss3D> | null = null;

    const ensureSiegeWorld = () => {
      if (!siegeWorld) {
        siegeWorld = buildDroneSiegeWorld(modeWorldOpts);
        siegeWorld.envGroup.visible = false;
        optimizeSceneMaterialsForTier(siegeWorld.envGroup, gpuTier);
        scene.add(siegeWorld.envGroup);
        // Move flying drone fleet into its own top-level group so Siege, Extraction ambush & Tower minions share it seamlessly!
        siegeWorld.envGroup.remove(siegeWorld.dronesGroup);
        optimizeSceneMaterialsForTier(siegeWorld.dronesGroup, gpuTier);
        scene.add(siegeWorld.dronesGroup);
        siegeWorld.dronesGroup.visible = false;
      }
      return siegeWorld;
    };

    const ensureSiegeAircraft = () => {
      const sw = ensureSiegeWorld();
      if (!siegeGunship) {
        siegeGunship = buildAircraft3D('gunship', 0xef4444);
        siegeGunship.root.scale.setScalar(0.95);
        optimizeSceneMaterialsForTier(siegeGunship.root, gpuTier);
        sw.envGroup.add(siegeGunship.root);
      }
      if (!siegeJet) {
        siegeJet = buildAircraft3D('jet_drone', 0x38bdf8);
        siegeJet.root.scale.setScalar(0.92);
        optimizeSceneMaterialsForTier(siegeJet.root, gpuTier);
        sw.envGroup.add(siegeJet.root);
      }
      return { gunship: siegeGunship, jet: siegeJet };
    };

    const ensureVaultWorld = () => {
      if (!vaultWorld) {
        vaultWorld = buildExtractionVaultWorld(modeWorldOpts);
        vaultWorld.envGroup.visible = false;
        scene.add(vaultWorld.envGroup);
        vaultReconJet = buildAircraft3D('jet_drone', 0xfacc15);
        vaultReconJet.root.scale.setScalar(0.78);
        vaultWorld.envGroup.add(vaultReconJet.root);
        optimizeSceneMaterialsForTier(vaultWorld.envGroup, gpuTier);
      }
      return vaultWorld;
    };

    const ensureTowerWorld = () => {
      if (!towerWorld) {
        towerWorld = buildTowerClashWorld(modeWorldOpts);
        towerWorld.envGroup.visible = false;
        scene.add(towerWorld.envGroup);
        towerGuardTank = buildTankBoss3D(0xf59e0b);
        towerGuardTank.root.position.set(-7.6, 0, -18.8);
        towerGuardTank.root.rotation.y = 0.34;
        towerGuardTank.root.scale.setScalar(0.84);
        towerWorld.envGroup.add(towerGuardTank.root);
        optimizeSceneMaterialsForTier(towerWorld.envGroup, gpuTier);
      }
      return towerWorld;
    };

    const siegeOrbitCenter = new THREE.Vector3(0, 0, -25.5);
    const vaultOrbitCenter = new THREE.Vector3(0, 0, -17.5);
    const activeGadgetFx: TacticalFXHandle[] = [];

    let orbitalUltLife = 0;
    let vaultDoorAngle = 0;

    // ==================== FIRST-PERSON 3D WEAPON RIG + LASER + MUZZLE FLASH ====================
    const weaponRig = new THREE.Group();
    camera.add(weaponRig);

    const initWp = stateRef.current.weapon;
    let builtWeapon: BuiltWeapon3D = mpMode
      ? buildSciFiStarlightDecoder3D(getMpSafeBlasterInfo(initWp.id), isTouchDevice)
      : buildTacticalWeapon3D(
          initWp.modelVariant || initWp.archetype,
          undefined,
          initWp.accentHex
        );
    if (!mpMode) {
      applyWeaponCosmetics3D(builtWeapon, {
        skinSpec: getDeltaSkinSpec(stateRef.current.deltaSkinId || stateRef.current.skinId),
        charmId: stateRef.current.charmId,
        sprayId: stateRef.current.sprayId,
      });
      applyLoadoutAttachmentsToWeapon(builtWeapon.root, stateRef.current.loadoutLevels);
    }
    weaponRig.add(builtWeapon.root);

    const flashGroup = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: mpMode ? 0x38bdf8 : 0xffd27d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (mpMode) {
      // Sleek cyan-gold holographic star ring pulse (zero orange gunpowder flame!)
      const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 22), flashMat);
      holoRing.position.z = -0.04;
      flashGroup.add(holoRing);
      const holoOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), flashMat);
      holoOrb.position.z = -0.05;
      flashGroup.add(holoOrb);
    } else {
      for (let i = 0; i < 3; i++) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), flashMat);
        plane.rotation.z = (i * Math.PI) / 3;
        plane.position.z = -0.05;
        flashGroup.add(plane);
      }
      flashGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), flashMat));
    }
    builtWeapon.muzzlePoint.add(flashGroup);

    const laserMat = new THREE.LineBasicMaterial({
      color: 0x2dd48a,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
    });
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 0, -20),
    ]);
    const laserLine = new THREE.Line(laserGeo, laserMat);
    laserLine.frustumCulled = false;
    scene.add(laserLine);

    const laserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x2dd48a })
    );
    scene.add(laserDot);

    // VFX Pools
    const particles: Particle3D[] = [];
    const tracers: Tracer3D[] = [];
    const shockRings: ShockRing3D[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.048, 0.048, 0.15);
    const shellGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.034, 8);
    const shellMat =
      gpuTier === 'low'
        ? new THREE.MeshLambertMaterial({ color: 0xf4be44 })
        : new THREE.MeshStandardMaterial({
            color: 0xf4be44,
            metalness: 0.94,
            roughness: 0.18,
          });

    // Animation state
    let recoilZ = 0;
    let recoilPitch = 0;
    let recoilRoll = 0;
    let boltSlide = 0;
    let boltCycleT = 0;
    let magAnimT = 0;
    let flashLife = 0;
    let hitmarkerTimer = 0;
    let damageTimer = 0;
    let firstFrameSent = false;

    let pointerNdcX = 0;
    let pointerNdcY = 0;
    let smoothYaw = 0;
    let smoothPitch = 0;
    let adsLerp = 0;
    let hoveredTargetIdx = -1;
    let hoveredIsHead = false;

    // Firing-line tactical strafe/lean movement state (WASD / Arrow keys!)
    let camOffsetX = 0;
    let camOffsetZ = 0;
    let walkBob = 0;
    const moveKeys: Record<string, boolean> = {};

    let armoryYaw = 0.58;
    let armoryPitch = 0.12;
    let isDraggingArmory = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const raycaster = new THREE.Raycaster();
    const tmpMuzzleWorld = new THREE.Vector3();
    const tmpEjectWorld = new THREE.Vector3();
    const tmpLaserWorld = new THREE.Vector3();
    const tmpAimWorld = new THREE.Vector3();

    const getActiveHitboxes = () => {
      if (targetsGroup.visible) {
        return targetRigs
          .filter((r) => r.targetKnock > -0.6)
          .flatMap((r) => [r.headHitbox, r.bodyHitbox]);
      }
      if (siegeWorld && siegeWorld.dronesGroup.visible) {
        return siegeWorld.drones
          .filter((d) => !d.crashing)
          .flatMap((d) => [d.headHitbox, d.hitbox]);
      }
      return [];
    };

    const sparkMatCache = new Map<number, THREE.MeshBasicMaterial>();
    const getSparkMat = (colorHex: number): THREE.MeshBasicMaterial => {
      let mat = sparkMatCache.get(colorHex);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        sparkMatCache.set(colorHex, mat);
      }
      return mat;
    };
    const tracerUnitGeo = new THREE.CylinderGeometry(1, 0.7, 1, 8);
    tracerUnitGeo.rotateX(Math.PI / 2);
    const shockRingUnitGeo = new THREE.RingGeometry(0.18, 0.28, 28);

    // Pre-allocated scratch vectors for 0-GC 60fps animate() and raycasting!
    const tmpTracerDir = new THREE.Vector3();
    const tmpCamTarget = new THREE.Vector3();
    const tmpBriefPos = new THREE.Vector3(0.05, -0.15, -0.54);
    const tmpHipPos = new THREE.Vector3();
    const tmpBasePos = new THREE.Vector3();
    const tmpPetalTarget = new THREE.Vector3();
    const tmpNdc = new THREE.Vector2();

    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count: number, speed = 8.2) => {
      const mat = getSparkMat(colorHex);
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        particles.push({
          mesh,
          vx: (Math.random() - 0.5) * speed,
          vy: (Math.random() * 0.8 + 0.25) * speed,
          vz: Math.random() * speed * 0.85,
          rotVx: (Math.random() - 0.5) * 14,
          rotVy: (Math.random() - 0.5) * 14,
          life: 0.3 + Math.random() * 0.38,
          maxLife: 0.68,
          gravity: 16,
        });
      }
    };

    const spawnBrassShell = () => {
      builtWeapon.ejectPoint.getWorldPosition(tmpEjectWorld);
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.position.copy(tmpEjectWorld);
      scene.add(shell);
      particles.push({
        mesh: shell,
        vx: 1.55 + Math.random() * 0.7,
        vy: 1.4 + Math.random() * 0.55,
        vz: 0.3 + Math.random() * 0.45,
        rotVx: 14 + Math.random() * 10,
        rotVy: 18 + Math.random() * 12,
        life: 0.9,
        maxLife: 0.9,
        gravity: 9.8,
      });
    };

    const spawnTracer = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      colorHex: number,
      thick = false
    ) => {
      tmpTracerDir.subVectors(to, from);
      const len = tmpTracerDir.length();
      if (len < 0.1) return;
      const radius = thick ? 0.044 : 0.015;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tracerUnitGeo, mat);
      mesh.scale.set(radius, radius, len);
      mesh.position.copy(from).addScaledVector(tmpTracerDir, 0.5);
      mesh.lookAt(to);
      scene.add(mesh);
      tracers.push({ mesh, life: thick ? 0.26 : 0.13, maxLife: thick ? 0.26 : 0.13 });
    };

    const spawnShockRing = (pos: THREE.Vector3, colorHex: number, maxScale = 2.6) => {
      const mesh = new THREE.Mesh(
        shockRingUnitGeo,
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mesh.position.copy(pos);
      scene.add(mesh);
      shockRings.push({ mesh, life: 0.38, maxLife: 0.38, maxScale });
    };

    const resetArmorCore = () => {
      armorExploded = false;
      armorShake = 0;
      armorShieldFlash = 0;
      for (const p of armorPetals) {
        p.mesh.position.copy(p.basePos);
        p.mesh.rotation.copy(p.baseRot);
        p.vel.set(0, 0, 0);
        p.rotVel.set(0, 0, 0);
      }
      coreSphere.scale.setScalar(1);
    };

    const applyCosmetics = (
      nextSkin: WeaponSkinId,
      nextDeltaSkin?: string,
      nextCharm: WeaponCharmId = 'none',
      nextSpray: WeaponSprayId = 'none'
    ) => {
      if (mpMode) return;
      applyWeaponCosmetics3D(builtWeapon, {
        skinSpec: getDeltaSkinSpec(nextDeltaSkin || nextSkin),
        charmId: nextCharm,
        sprayId: nextSpray,
      });
      applyLoadoutAttachmentsToWeapon(builtWeapon.root, stateRef.current.loadoutLevels);
    };

    const applyLoadout = (levels?: Partial<Record<WeaponLoadoutSlotId, number>>) => {
      if (mpMode) return;
      applyLoadoutAttachmentsToWeapon(builtWeapon.root, levels);
    };

    const swapWeapon = (
      archetype: string,
      nextSkin: WeaponSkinId,
      nextDeltaSkin?: string,
      nextCharm: WeaponCharmId = 'none',
      nextSpray: WeaponSprayId = 'none',
      accentHex?: number
    ) => {
      if (flashGroup.parent) flashGroup.parent.remove(flashGroup);
      const parent = builtWeapon.root.parent;
      if (parent) parent.remove(builtWeapon.root);
      cancelWeaponGlbSwap(builtWeapon);
      disposeBuiltWeapon3D(builtWeapon);
      builtWeapon = mpMode
        ? buildSciFiStarlightDecoder3D(getMpSafeBlasterInfo(stateRef.current.weapon.id), isTouchDevice)
        : buildTacticalWeapon3D(archetype, undefined, accentHex);
      applyCosmetics(nextSkin, nextDeltaSkin, nextCharm, nextSpray);
      builtWeapon.muzzlePoint.add(flashGroup);
      const isNarrow = camera.aspect < 1.15;
      const isSniperSwap =
        !mpMode &&
        (stateRef.current.weapon.category === '狙击步枪' ||
          stateRef.current.weapon.archetype === 'awm');
      if (stateRef.current.mode === 'armory' || stateRef.current.mode === 'victory') {
        builtWeapon.handsGroup.visible = false;
        const swapScale = (isNarrow ? 1.25 : 1.9) * (isSniperSwap ? 0.86 : 1);
        builtWeapon.root.scale.setScalar(swapScale);
        armoryPivot.add(builtWeapon.root);
      } else {
        builtWeapon.handsGroup.visible = true;
        builtWeapon.root.scale.setScalar(1.0);
        weaponRig.add(builtWeapon.root);
      }
      optimizeSceneMaterialsForTier(builtWeapon.root, gpuTier);
      markShadowDirty();
    };

    const triggerShot = (ev: RangeShotEvent) => {
      const st = stateRef.current;
      const wp = st.weapon;
      const isRail = wp.archetype === 'railgun';
      const isAwm = wp.archetype === 'awm';

      const useDrones = st.gameMode !== 'range';
      const activeSiege = useDrones ? ensureSiegeWorld() : siegeWorld;

      // APEX LEXICON 3D TACTICAL GADGET FX (shared seamlessly across Range / Siege / Tower / Extraction!)
      if (ev.gadgetFx) {
        const knockOrCrashLanes = (lanes: number[], sparkHex: number, ringHex: number) => {
          lanes.forEach((laneIdx) => {
            if (useDrones) {
              const dr = activeSiege?.drones[laneIdx];
              if (!dr) return;
              dr.crashing = true;
              dr.crashVel.set((Math.random() - 0.5) * 4.8, -4.5, -2.6);
              spawnSparks(dr.root.position.clone(), sparkHex, 28, 11);
              spawnShockRing(dr.root.position.clone(), ringHex, 2.9);
            } else {
              const rig = targetRigs[laneIdx];
              if (!rig) return;
              rig.targetKnock = -1.46;
              rig.hitFlash = 0.75;
              markShadowDirty();
              const p = new THREE.Vector3(
                rig.root.position.x,
                rig.root.position.y + 1.6,
                rig.root.position.z + 0.15
              );
              spawnSparks(p, sparkHex, 26, 10.5);
              spawnShockRing(p, ringHex, 2.9);
            }
          });
        };

        if (ev.gadgetFx === 'frag_grenade') {
          let targetCenter =
            st.gameMode === 'tower'
              ? new THREE.Vector3(0, 2.0, -14.5)
              : st.gameMode === 'extraction'
                ? new THREE.Vector3(0, 1.3, -12.0)
                : st.gameMode === 'siege'
                  ? new THREE.Vector3(0, 1.8, -11.5)
                  : new THREE.Vector3(0, 1.1, -10.5);
          if (ev.lane >= 0 && ev.lane < 4) {
            if (useDrones && activeSiege?.drones[ev.lane]) {
              targetCenter = activeSiege.drones[ev.lane].root.position.clone();
            } else if (!useDrones && targetRigs[ev.lane]) {
              const rig = targetRigs[ev.lane];
              targetCenter = new THREE.Vector3(rig.root.position.x, rig.root.position.y + 1.4, rig.root.position.z);
            }
          }
          activeGadgetFx.push(createFragExplosionFX(scene, targetCenter));
          SFX.fragExplode();
          spawnSparks(targetCenter, 0xfdba74, 38, 14);
          spawnShockRing(targetCenter, 0xf97316, 4.4);
          recoilPitch = Math.min(0.24, recoilPitch + 0.15);
          recoilRoll = (Math.random() - 0.5) * 0.08;
          armorShake = Math.max(armorShake, 0.45);
          const blastLanes =
            ev.empEliminatedLanes && ev.empEliminatedLanes.length > 0
              ? ev.empEliminatedLanes
              : ev.hit && ev.lane >= 0 && ev.lane < 4
                ? [ev.lane]
                : [];
          knockOrCrashLanes(blastLanes, 0xfdba74, 0xf97316);
          setHitmarker('headshot');
          hitmarkerTimer = 0.44;
          return;
        }

        if (ev.gadgetFx === 'smoke_grenade') {
          const smokePos = new THREE.Vector3(0, 1.0, -5.5);
          activeGadgetFx.push(createSmokeCloudFX(scene, smokePos, 3.6, 5.5));
          SFX.smokeHiss();
          spawnShockRing(new THREE.Vector3(0, 0.4, -5.5), 0xcbd5e1, 2.6);
          recoilZ = Math.min(0.24, recoilZ + 0.045);
          return;
        }

        if (ev.gadgetFx === 'recon_arrow') {
          const reconOrigin = new THREE.Vector3(0, 1.2, -4);
          activeGadgetFx.push(createReconPulseFX(scene, reconOrigin, 16));
          SFX.reconPulse();
          builtWeapon.muzzlePoint.getWorldPosition(tmpMuzzleWorld);
          spawnTracer(tmpMuzzleWorld, reconOrigin, 0x22d3ee, true);
          recoilZ = Math.min(0.24, recoilZ + 0.055);
          if (
            typeof ev.revealCorrectLane === 'number' &&
            ev.revealCorrectLane >= 0 &&
            ev.revealCorrectLane < targetRigs.length
          ) {
            targetRigs[ev.revealCorrectLane].hitFlash = 0.95;
          }
          return;
        }

        if (ev.gadgetFx === 'combat_stim') {
          SFX.stimInject();
          spawnShockRing(new THREE.Vector3(0, 1.48, -2.4), 0x2dd48a, 3.8);
          spawnShockRing(new THREE.Vector3(0, 1.48, -2.6), 0xfde047, 2.8);
          spawnSparks(new THREE.Vector3(0, 1.32, -2.2), 0x34d399, 20, 6.2);
          recoilZ = Math.min(0.24, recoilZ + 0.04);
          return;
        }

        if (ev.gadgetFx === 'emp_c4') {
          const empPos = new THREE.Vector3(0, 2.2, -10.5);
          activeGadgetFx.push(createEmpC4DetonationFX(scene, empPos));
          SFX.empDetonate();
          spawnSparks(empPos, 0x38bdf8, 34, 13);
          spawnSparks(empPos, 0xfde047, 22, 11);
          recoilPitch = Math.min(0.24, recoilPitch + 0.11);
          armorShake = Math.max(armorShake, 0.5);
          const empLanes =
            ev.empEliminatedLanes && ev.empEliminatedLanes.length > 0
              ? ev.empEliminatedLanes
              : ev.hit && ev.lane >= 0 && ev.lane < 4
                ? [ev.lane]
                : [];
          knockOrCrashLanes(empLanes, 0x38bdf8, 0xfacc15);
          setHitmarker('headshot');
          hitmarkerTimer = 0.45;
          return;
        }
      }

      // [R] SKY-SPLITTING 3D ORBITAL ULTIMATE BEAM ON ENEMY TURRET!
      if (ev.orbitalUlt) {
        const tw = ensureTowerWorld();
        orbitalUltLife = 1.25;
        tw.orbitalBeam.visible = true;
        tw.orbitalRing.visible = true;
        const turretPos = new THREE.Vector3(0, 4.2, -21.5);
        spawnSparks(turretPos, 0x38bdf8, 42, 16);
        spawnSparks(turretPos, 0xfde047, 36, 14);
        spawnShockRing(new THREE.Vector3(0, 1.8, -21.5), 0x38bdf8, 6.2);
        spawnShockRing(new THREE.Vector3(0, 1.8, -21.5), 0xfde047, 8.5);
        (ev.empEliminatedLanes || []).forEach((laneIdx) => {
          const dr = activeSiege?.drones[laneIdx];
          if (!dr) return;
          dr.crashing = true;
          dr.crashVel.set((Math.random() - 0.5) * 5, -5.5, -2.5);
          spawnSparks(dr.root.position.clone(), 0xfde047, 26, 11);
          spawnShockRing(dr.root.position.clone(), 0x38bdf8, 3.0);
        });
        recoilPitch = 0.14;
        setHitmarker('headshot');
        hitmarkerTimer = 0.55;
        return;
      }

      // EMP Shockwave Dome blast eliminating 2 wrong decoy targets or drones!
      if (ev.empWave) {
        empWaveLife = 0.72;
        empDome.visible = true;
        empDome.scale.setScalar(0.5);
        (ev.empEliminatedLanes || []).forEach((laneIdx) => {
          if (useDrones) {
            const dr = activeSiege?.drones[laneIdx];
            if (!dr) return;
            dr.crashing = true;
            dr.crashVel.set((Math.random() - 0.5) * 4, -5.5, -2);
            spawnSparks(dr.root.position.clone(), 0x38bdf8, 30, 11);
            spawnShockRing(dr.root.position.clone(), 0x38bdf8, 2.8);
          } else {
            const rig = targetRigs[laneIdx];
            if (!rig) return;
            rig.targetKnock = -1.46;
            markShadowDirty();
            const p = new THREE.Vector3(
              rig.root.position.x,
              rig.root.position.y + 1.6,
              rig.root.position.z + 0.15
            );
            spawnSparks(p, 0x38bdf8, 28, 10.5);
            spawnShockRing(p, 0x38bdf8, 2.8);
          }
        });
        return;
      }

      if (ev.loadMag) {
        magAnimT = 1.0;
        boltSlide = 1.0;
        recoilPitch = 0.075;
        recoilRoll = -0.14;
        recoilZ = 0.035;
        if (weaponRig.visible) {
          builtWeapon.root.getWorldPosition(tmpMuzzleWorld);
          muzzleFlashLight.color.setHex(ev.overdrive ? 0xf5c85c : 0xe2b86b);
          muzzleFlashLight.intensity = ev.overdrive ? 12 : 8.5;
          muzzleFlashLight.position.copy(tmpMuzzleWorld).add(new THREE.Vector3(0, 0.14, 0.12));
          if (ev.overdrive) {
            spawnSparks(tmpMuzzleWorld, 0xf5c85c, 10, 4.2);
          }
        }
        return;
      }

      // Enemy crimson laser counter-fire on timeout or miss!
      if (typeof ev.enemyCounterLane === 'number' && ev.enemyCounterLane >= 0) {
        const fromEnemy = useDrones
          ? (activeSiege?.drones[ev.enemyCounterLane]?.root.position.clone() || new THREE.Vector3(0, 2.5, -12))
          : new THREE.Vector3(
              targetRigs[ev.enemyCounterLane]?.root.position.x || 0,
              (targetRigs[ev.enemyCounterLane]?.root.position.y || 0) + 2.2,
              (targetRigs[ev.enemyCounterLane]?.root.position.z || -10) + 0.2
            );
        const toPlayer = new THREE.Vector3(0, 1.42, -0.3);
        spawnTracer(fromEnemy, toPlayer, 0xf43f5e, true);
        recoilPitch = 0.12;
        recoilRoll = (Math.random() - 0.5) * 0.08;
        setDamageFlash(true);
        damageTimer = 0.34;
        if (ev.lane < 0) return;
      }

      const kickMul = ev.micro ? 0.35 : isAwm ? 1.65 : isRail ? 1.45 : wp.archetype === 'scarh' ? 1.25 : 0.94;
      recoilZ = Math.min(0.24, recoilZ + 0.085 * kickMul);
      recoilPitch = Math.min(0.24, recoilPitch + 0.075 * kickMul);
      recoilRoll = (Math.random() - 0.5) * 0.055 * kickMul;
      boltSlide = 1.0;
      if (isAwm && !ev.micro) boltCycleT = 1.0;

      const accentInt = parseInt(wp.accentColor.replace('#', ''), 16) || 0xf59e0b;
      const activeDeltaSkin = getDeltaSkinSpec(st.deltaSkinId || st.skinId);
      const isExcalibur =
        activeDeltaSkin.id === 'excalibur_angel' || activeDeltaSkin.id === 'excalibur_demon';
      const triggerExcaliburHitFx = (hitPos: THREE.Vector3) => {
        if (!isExcalibur) return;
        SFX.petalKillChime();
        const isDemon = activeDeltaSkin.id === 'excalibur_demon';
        spawnSparks(hitPos, isDemon ? 0xfb7185 : 0xfef08a, 24, 13.5);
        spawnSparks(hitPos, isDemon ? 0xfacc15 : 0xf472b6, 18, 10.5);
        spawnShockRing(hitPos, isDemon ? 0xf43f5e : 0xfef08a, 3.8);
      };
      const mpBlaster = mpMode ? getMpSafeBlasterInfo(wp.id) : null;
      const tracerColor = mpMode
        ? ev.overdrive || st.overdriveActive
          ? 0xf5c85c
          : parseInt((mpBlaster?.accentHex || '#38bdf8').replace('#', ''), 16) || 0x38bdf8
        : ev.overdrive || st.overdriveActive
          ? 0xfde047
          : isExcalibur || activeDeltaSkin.id !== 'default'
            ? activeDeltaSkin.tracerHex
            : isRail
              ? 0x38bdf8
              : accentInt;

      flashLife = ev.micro ? 0.045 : 0.078;
      flashMat.color.setHex(mpMode || isRail ? 0x38bdf8 : 0xffd27d);
      muzzleFlashLight.color.setHex(mpMode || isRail ? 0x38bdf8 : 0xffb24c);
      muzzleFlashLight.intensity = ev.micro ? 8 : 18;

      if (!isRail && !mpMode) spawnBrassShell();

      builtWeapon.muzzlePoint.getWorldPosition(tmpMuzzleWorld);
      muzzleFlashLight.position.copy(tmpMuzzleWorld);

      const targetWorld = new THREE.Vector3(0, 1.6, -10.5);

      if (ev.lane === -2 || st.mode === 'armory') {
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
          builtWeapon.muzzlePoint.getWorldQuaternion(new THREE.Quaternion())
        );
        targetWorld.copy(tmpMuzzleWorld).addScaledVector(forward, 10);
        spawnTracer(tmpMuzzleWorld, targetWorld, tracerColor, isRail || isExcalibur);
        spawnSparks(tmpMuzzleWorld.clone().addScaledVector(forward, 0.25), tracerColor, 14, 5.2);
        return;
      }

      if (ev.lane >= 0 && ev.lane < 4) {
        if (useDrones) {
          const dr = activeSiege?.drones[ev.lane];
          if (!dr) return;
          targetWorld.copy(dr.root.position).add(new THREE.Vector3(0, ev.headshot ? 0.28 : -0.35, 0.2));
          spawnTracer(
            tmpMuzzleWorld,
            targetWorld,
            ev.hit ? tracerColor : 0xf43f5e,
            isRail || isExcalibur || Boolean(ev.headshot)
          );

          if (ev.hit) {
            dr.crashing = true;
            dr.crashVel.set((Math.random() - 0.5) * 4.5, 2.2, -3.5);
            spawnSparks(targetWorld, ev.headshot ? 0xfde047 : 0xff8c32, ev.headshot ? 48 : 32, 12);
            spawnShockRing(targetWorld, ev.headshot ? 0xfde047 : 0x2dd48a, ev.headshot ? 3.4 : 2.4);
            triggerExcaliburHitFx(targetWorld);
            setHitmarker(ev.headshot ? 'headshot' : 'hit');
            hitmarkerTimer = 0.34;
          } else {
            spawnSparks(targetWorld, 0xf43f5e, 20, 8.5);
            spawnTracer(targetWorld, new THREE.Vector3(0, 1.4, -0.35), 0xf43f5e, true);
            setDamageFlash(true);
            damageTimer = 0.32;
            setHitmarker('miss');
            hitmarkerTimer = 0.36;
          }
        } else {
          const rig = targetRigs[ev.lane];
          const hitY = ev.headshot ? 2.42 : 1.54;
          targetWorld.set(
            rig.root.position.x,
            rig.root.position.y + hitY * rig.root.scale.y,
            rig.root.position.z + 0.14
          );
          spawnTracer(
            tmpMuzzleWorld,
            targetWorld,
            ev.hit ? tracerColor : 0xf43f5e,
            isRail || isExcalibur || Boolean(ev.headshot)
          );

          if (ev.hit) {
            rig.targetKnock = -1.46;
            rig.hitFlash = 0.7;
            markShadowDirty();
            if (st.mode === 'lobby' && st.targetLabels.length === 0) rig.resetTimer = 1.45;
            spawnSparks(
              targetWorld,
              ev.headshot ? 0xfde047 : isRail ? 0x38bdf8 : 0xffc857,
              ev.headshot ? 46 : 28,
              ev.headshot ? 12.0 : 9.2
            );
            spawnShockRing(targetWorld, ev.headshot ? 0xfde047 : 0x2dd48a, ev.headshot ? 3.2 : 2.2);
            if (ev.headshot) {
              spawnShockRing(targetWorld, 0xf59e0b, 4.4);
            }
            triggerExcaliburHitFx(targetWorld);
            setHitmarker(ev.headshot ? 'headshot' : 'hit');
            hitmarkerTimer = 0.34;
          } else {
            rig.hitFlash = -0.8;
            rig.knockAngle = -0.2;
            spawnSparks(targetWorld, 0xf43f5e, 20, 8.5);
            const toPlayer = new THREE.Vector3(0, 1.4, -0.35);
            spawnTracer(targetWorld, toPlayer, 0xf43f5e, true);
            setDamageFlash(true);
            damageTimer = 0.3;
            setHitmarker('miss');
            hitmarkerTimer = 0.36;
            if (
              typeof ev.revealCorrectLane === 'number' &&
              ev.revealCorrectLane >= 0 &&
              ev.revealCorrectLane < targetRigs.length
            ) {
              targetRigs[ev.revealCorrectLane].hitFlash = 0.95;
            }
          }
        }
      } else {
        // Phase 3 Center Boss Target: Mothership (Siege) / Vault Door (Extraction) / Enemy Turret (Tower) / Armored Core (Range)
        const bossCenter =
          st.gameMode === 'siege'
            ? (activeSiege?.mothershipGroup.position ?? armorCoreGroup.position)
            : st.gameMode === 'extraction'
              ? new THREE.Vector3(0, 2.35, -14.5)
              : st.gameMode === 'tower'
                ? new THREE.Vector3(0, 4.6, -21.2)
                : armorCoreGroup.position;

        targetWorld.set(
          bossCenter.x + (ev.micro ? (Math.random() - 0.5) * 0.85 : 0),
          bossCenter.y + (ev.micro ? (Math.random() - 0.5) * 0.65 : 0),
          bossCenter.z + 0.65
        );
        spawnTracer(
          tmpMuzzleWorld,
          targetWorld,
          ev.hit ? tracerColor : 0xf43f5e,
          isRail || isExcalibur || !ev.micro
        );

        if (ev.micro) {
          armorShake = 0.24;
          spawnSparks(targetWorld, tracerColor, 10, 6.8);
        } else if (ev.hit) {
          armorExploded = true;
          armorShake = 0.55;
          for (const p of armorPetals) {
            const dir = p.basePos.clone().normalize();
            p.vel.set(dir.x * (5.8 + Math.random() * 3.5), dir.y * 5.2 + 2.8, 3.2 + Math.random() * 2.5);
            p.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 12);
          }
          spawnSparks(targetWorld, 0xfde047, 50, 12.6);
          spawnShockRing(targetWorld, 0x2dd48a, 4.2);
          triggerExcaliburHitFx(targetWorld);
          setHitmarker('headshot');
          hitmarkerTimer = 0.4;
        } else {
          armorShieldFlash = 0.7;
          armorShake = 0.3;
          spawnSparks(targetWorld, 0xf43f5e, 24, 9.0);
          spawnTracer(targetWorld, new THREE.Vector3(0, 1.4, -0.35), 0xf43f5e, true);
          setDamageFlash(true);
          damageTimer = 0.3;
          setHitmarker('miss');
          hitmarkerTimer = 0.36;
        }
      }
    };

    // ==================== PIXEL-EXACT DESKTOP & MOBILE MULTI-TOUCH AIMING / MOVEMENT ====================
    const dom = renderer.domElement;
    let touchYaw = 0;
    let touchPitch = 0;
    let lastFramedGameMode: GameMode3D = stateRef.current.gameMode;
    let lastFramedUiMode: Range3DMode = stateRef.current.mode;
    let lookPointerId: number | null = null;
    let lookStartX = 0;
    let lookStartY = 0;
    let lookLastX = 0;
    let lookLastY = 0;
    let lookDragged = false;
    const tmpProj = new THREE.Vector3();

    const addTouchLook = (dx: number, dy: number) => {
      const isLobby = stateRef.current.mode === 'lobby';
      const maxYaw = isLobby ? 0.3 : 0.58;
      const sensX = stateRef.current.adsActive ? 0.0022 : 0.0046;
      const sensY = stateRef.current.adsActive ? 0.0018 : 0.0036;
      touchYaw = Math.max(-maxYaw, Math.min(maxYaw, touchYaw - dx * sensX));
      touchPitch = Math.max(-0.22, Math.min(0.32, touchPitch - dy * sensY));
    };

    const findTargetAtNdc = (ndcX: number, ndcY: number, allowAssist: boolean) => {
      const activeBoxes = getActiveHitboxes();
      if (activeBoxes.length === 0) return { idx: -1, isHead: false };
      tmpNdc.set(ndcX, ndcY);
      raycaster.setFromCamera(tmpNdc, camera);
      const hits = raycaster.intersectObjects(activeBoxes, false);
      if (hits.length > 0) {
        return {
          idx: hits[0].object.userData.targetIndex as number,
          isHead: Boolean(hits[0].object.userData.isHeadshot),
        };
      }
      if (!allowAssist) return { idx: -1, isHead: false };

      // Gentle magnetic lock assist for mobile thumbs so shooting feels crisp & rewarding!
      let bestDist = stateRef.current.adsActive ? 0.13 : 0.16;
      let bestIdx = -1;
      let bestHead = false;
      for (const box of activeBoxes) {
        box.getWorldPosition(tmpProj);
        tmpProj.project(camera);
        if (tmpProj.z <= -1 || tmpProj.z >= 1) continue;
        const isHead = Boolean(box.userData.isHeadshot);
        const d = Math.hypot(tmpProj.x - ndcX, tmpProj.y - ndcY);
        const limit = isHead ? bestDist * 0.72 : bestDist;
        if (d < limit) {
          bestDist = d;
          bestIdx = box.userData.targetIndex as number;
          bestHead = isHead;
        }
      }
      return { idx: bestIdx, isHead: bestHead };
    };

    const syncHoverFromPointer = () => {
      const curMode = stateRef.current.mode;
      if (curMode === 'lobby' || curMode === 'snipe' || curMode === 'context') {
        const res = findTargetAtNdc(pointerNdcX, pointerNdcY, isTouchUIRef.current);
        if (res.idx !== hoveredTargetIdx || res.isHead !== hoveredIsHead) {
          hoveredTargetIdx = res.idx;
          hoveredIsHead = res.isHead;
          setHoverInfo({ lane: res.idx, head: res.isHead });
        }
      } else if (hoveredTargetIdx !== -1 || hoveredIsHead) {
        hoveredTargetIdx = -1;
        hoveredIsHead = false;
        setHoverInfo({ lane: -1, head: false });
      }
    };

    const fireAtNdc = (ndcX: number, ndcY: number) => {
      const curMode = stateRef.current.mode;
      const target = findTargetAtNdc(ndcX, ndcY, isTouchUIRef.current);
      if (curMode === 'snipe' || curMode === 'context') {
        if (target.idx >= 0 && stateRef.current.onShootTargetIndex) {
          stateRef.current.onShootTargetIndex(target.idx, target.isHead);
        }
        return;
      }
      if (curMode !== 'lobby') return;

      // Dry-fire magazine gate in Home 3D Range lobby mode
      if (stateRef.current.lobbyAmmo !== undefined && stateRef.current.lobbyAmmo <= 0) {
        SFX.ammoEmpty();
        recoilZ = Math.min(0.038, recoilZ + 0.02);
        recoilPitch = Math.min(0.03, recoilPitch + 0.015);
        recoilRoll = (Math.random() - 0.5) * 0.018;
        stateRef.current.onDryFire?.();
        return;
      }

      // In Home 3D Range live word-drill mode, delegate hit/miss judgment to WordBreakthrough
      // (which drives authoritative green knock vs red deflection via shotEvent) so wrong targets
      // are NEVER blindly knocked down as hits!
      if (target.idx >= 0 && stateRef.current.targetLabels.length > 0 && stateRef.current.onShootTargetIndex) {
        stateRef.current.onShootTargetIndex(target.idx, target.isHead);
        return;
      }

      const weapon = stateRef.current.weapon;
      SFX.weaponFire(weapon.soundProfile ?? weapon.modelVariant ?? weapon.archetype);
      if (target.idx >= 0) {
        SFX.hit(target.isHead ? 5 : 2);
        triggerShot({
          seq: Date.now(),
          lane: target.idx,
          hit: true,
          headshot: target.isHead,
        });
        stateRef.current.onShootTargetIndex?.(target.idx, target.isHead);
        stateRef.current.onFreeFireHit?.(target.isHead);
      } else {
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
        const aimPt = camera.position.clone().addScaledVector(raycaster.ray.direction, 18);
        if (weaponRig.visible) {
          builtWeapon.muzzlePoint.getWorldPosition(tmpMuzzleWorld);
        } else {
          tmpMuzzleWorld.copy(camera.position).add(new THREE.Vector3(0, -0.14, -0.25));
        }
        const wp = stateRef.current.weapon;
        const accentInt = parseInt(wp.accentColor.replace('#', ''), 16) || 0xf59e0b;
        recoilZ = 0.095;
        recoilPitch = 0.055;
        boltSlide = 1.0;
        if (wp.archetype === 'awm') boltCycleT = 1.0;
        flashLife = 0.07;
        flashMat.color.setHex(mpMode || wp.archetype === 'railgun' ? 0x38bdf8 : 0xffd27d);
        muzzleFlashLight.color.setHex(mpMode || wp.archetype === 'railgun' ? 0x38bdf8 : 0xffb24c);
        muzzleFlashLight.intensity = 16;
        muzzleFlashLight.position.copy(tmpMuzzleWorld);
        if (wp.archetype !== 'railgun' && !mpMode) spawnBrassShell();
        spawnTracer(
          tmpMuzzleWorld,
          aimPt,
          mpMode ? 0x38bdf8 : wp.archetype === 'railgun' ? 0x38bdf8 : accentInt,
          mpMode || wp.archetype === 'railgun'
        );
        spawnSparks(aimPt, mpMode ? 0x7dd3fc : 0xffd06b, 14, 7.5);
      }
    };

    const fireAtCurrentAim = () => {
      syncHoverFromPointer();
      fireAtNdc(pointerNdcX, pointerNdcY);
    };

    let syncPauseFn: (isPaused: boolean) => void = () => {};

    engineRef.current = {
      triggerShot,
      swapWeapon,
      applyCosmetics,
      applyLoadout,
      setEnvironment,
      setVehicle,
      resetArmorCore,
      fireAtCurrentAim,
      addTouchLook,
      syncPause: (isPaused: boolean) => syncPauseFn(isPaused),
    };

    const updateDesktopPointer = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      const pxPct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const pyPct = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      pointerNdcX = pxPct * 2 - 1;
      pointerNdcY = -(pyPct * 2 - 1);

      if (reticleRef.current) {
        reticleRef.current.style.left = `${pxPct * 100}%`;
        reticleRef.current.style.top = `${pyPct * 100}%`;
      }
      syncHoverFromPointer();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        stateRef.current.onToggleAds?.(!stateRef.current.adsActive);
        return;
      }
      if (stateRef.current.mode === 'armory') {
        isDraggingArmory = true;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        return;
      }

      if (e.pointerType === 'touch') {
        if (!isTouchUIRef.current) {
          isTouchUIRef.current = true;
          setIsTouchUI(true);
        }
        if (e.pointerId === joyPointerIdRef.current || e.pointerId === firePointerIdRef.current) return;
        // Touch-drag smoothly pans camera aim; zero accidental misfire on touch-down!
        lookPointerId = e.pointerId;
        lookStartX = e.clientX;
        lookStartY = e.clientY;
        lookLastX = e.clientX;
        lookLastY = e.clientY;
        lookDragged = false;
        return;
      }

      // Desktop mouse click: pixel-exact shoot through crosshair!
      updateDesktopPointer(e.clientX, e.clientY);
      fireAtNdc(pointerNdcX, pointerNdcY);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingArmory && stateRef.current.mode === 'armory') {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        armoryYaw += dx * 0.011;
        armoryPitch = Math.max(-0.55, Math.min(0.65, armoryPitch + dy * 0.009));
        return;
      }
      if (lookPointerId === e.pointerId) {
        const dx = e.clientX - lookLastX;
        const dy = e.clientY - lookLastY;
        lookLastX = e.clientX;
        lookLastY = e.clientY;
        if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 6) {
          lookDragged = true;
        }
        addTouchLook(dx, dy);
        return;
      }
      if (e.pointerType === 'mouse' && !isTouchUIRef.current) {
        updateDesktopPointer(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isDraggingArmory = false;
      if (lookPointerId === e.pointerId) {
        lookPointerId = null;
        // If user deliberately tapped directly on a visible target in snipe/context/lobby without dragging, hit it!
        if (!lookDragged && (stateRef.current.mode === 'snipe' || stateRef.current.mode === 'context' || stateRef.current.mode === 'lobby')) {
          const rect = dom.getBoundingClientRect();
          const tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          const ty = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
          const tapped = findTargetAtNdc(tx, ty, false);
          if (tapped.idx >= 0) {
            fireAtNdc(tx, ty);
          }
        }
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const resolveMoveKey = (e: KeyboardEvent): string | null => {
      const k = e.key.toLowerCase();
      if (e.code === 'KeyW' || k === 'w' || e.code === 'ArrowUp' || e.key === 'ArrowUp') return 'KeyW';
      if (e.code === 'KeyS' || k === 's' || e.code === 'ArrowDown' || e.key === 'ArrowDown') return 'KeyS';
      if (e.code === 'KeyA' || k === 'a' || e.code === 'ArrowLeft' || e.key === 'ArrowLeft') return 'KeyA';
      if (e.code === 'KeyD' || k === 'd' || e.code === 'ArrowRight' || e.key === 'ArrowRight') return 'KeyD';
      return null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const mapped = resolveMoveKey(e);
      if (mapped) {
        if (e.code.startsWith('Arrow') || e.key.startsWith('Arrow')) e.preventDefault();
        moveKeys[mapped] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = resolveMoveKey(e);
      if (mapped) moveKeys[mapped] = false;
    };
    const onWindowBlur = () => {
      for (const k of Object.keys(moveKeys)) moveKeys[k] = false;
      isDraggingArmory = false;
      lookPointerId = null;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    dom.addEventListener('contextmenu', onContextMenu);

    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(300, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    });
    resizeObs.observe(host);

    // ==================== MAIN 60FPS RENDER LOOP + ADAPTIVE DPR GOVERNOR ====================
    let rafId = 0;
    let lastNow = performance.now();
    let lastRenderNow = 0;
    let lastHoverSync = 0;
    let lastAttrSync = 0;
    let lastShowcaseEnvSyncKey = '';
    let isHostVisible = true;
    let externalPaused = Boolean(stateRef.current.paused);
    let renderedFrames = 0;
    let emaFrameMs = 12;
    let slowFrameStreak = 0;
    let currentDpr = renderer.getPixelRatio();
    let combatShadowTick = 0;

    const shouldSuspendLoop = () => document.hidden || !isHostVisible || externalPaused;

    const animate = (now: number) => {
      if (shouldSuspendLoop()) {
        rafId = 0;
        lastNow = now;
        return;
      }
      rafId = requestAnimationFrame(animate);

      const st = stateRef.current;
      const curMode = st.mode;
      const isShowcase = curMode === 'armory' || curMode === 'victory';

      // Idle Lobby Pacing on low-tier / mobile devices (smooth ~22fps idle, instant 60fps on aim/shot/combat!)
      const isIdleLobby =
        renderedFrames > 2 &&
        curMode === 'lobby' &&
        !isShowcase &&
        flashLife <= 0 &&
        particles.length === 0 &&
        tracers.length === 0 &&
        shockRings.length === 0 &&
        activeGadgetFx.length === 0 &&
        lookPointerId === null &&
        Math.hypot(joyVecRef.current.x, joyVecRef.current.y) < 0.06 &&
        !moveKeys.KeyW &&
        !moveKeys.KeyA &&
        !moveKeys.KeyS &&
        !moveKeys.KeyD;
      if (isIdleLobby && (gpuTier === 'low' || isTouchDevice) && now - lastRenderNow < 44) {
        return;
      }
      lastRenderNow = now;
      const frameStartMs = performance.now();

      const rawDt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      const dt = st.slowMoActive ? rawDt * 0.35 : rawDt;
      const t = now * 0.001;

      const isNarrow = camera.aspect < 1.15;
      const gMode = st.gameMode;
      const useDrones = gMode !== 'range';

      // Lazy-instantiate secondary 3D worlds ONLY when user actually enters Siege / Extraction / Tower!
      if (useDrones) {
        ensureSiegeWorld();
        if (gMode === 'siege') ensureSiegeAircraft();
        if (gMode === 'extraction') ensureVaultWorld();
        if (gMode === 'tower') ensureTowerWorld();
      }

      // Seamless switching between all 4 complete 3D environments + live tactical Map/Weather!
      const useBattlefieldEnv = gMode === 'range' || isShowcase;
      rangeEnvGroup.visible = useBattlefieldEnv;
      if (envHandleRef.current) {
        envHandleRef.current.root.visible = useBattlefieldEnv;
        if (useBattlefieldEnv) {
          envHandleRef.current.update(dt, t);
        }
      }
      setNightRigActive(!useBattlefieldEnv);
      setArmoryBayActive(isShowcase);

      if (siegeWorld) siegeWorld.envGroup.visible = gMode === 'siege' && !isShowcase;
      if (vaultWorld) vaultWorld.envGroup.visible = gMode === 'extraction' && !isShowcase;
      if (towerWorld) towerWorld.envGroup.visible = gMode === 'tower' && !isShowcase;

      benchGroup.visible = gMode === 'range' && !isShowcase;

      const showWaveTargets = curMode === 'lobby' || curMode === 'snipe' || curMode === 'context';
      targetsGroup.visible = !useDrones && showWaveTargets;
      if (siegeWorld) {
        siegeWorld.dronesGroup.visible = useDrones && !isShowcase && showWaveTargets;
        siegeWorld.mothershipGroup.visible = gMode === 'siege' && curMode === 'spell';
      }

      armorCoreGroup.visible = gMode === 'range' && curMode === 'spell';

      // Dynamic Photographic Panoramic Sky / Fog / IBL per 3D World
      const envThemeKey = useBattlefieldEnv ? 'battlefield' : gMode;
      if (appliedEnvThemeKey !== envThemeKey) {
        appliedEnvThemeKey = envThemeKey;
        markShadowDirty();
        if (useBattlefieldEnv) {
          if (!panoEnvHandle) {
            applyOutdoorPanoramicSky(st.mapId, st.weatherId);
          } else {
            disposeModePanoramicSky();
          }
        } else {
          disposeOutdoorPanoramicSky();
          disposeModePanoramicSky();
          const activeModeWorld =
            gMode === 'siege'
              ? ensureSiegeWorld()
              : gMode === 'extraction'
                ? ensureVaultWorld()
                : ensureTowerWorld();
          const nextModeSky = activeModeWorld.applySky
            ? activeModeWorld.applySky(renderer, scene, isTouchDevice)
            : applyPanoramicSkyEnvironment(
                renderer,
                scene,
                gMode === 'siege' ? 'blizzard_night' : 'clear_day',
                { isMobile: isTouchDevice, applyFog: true }
              );
          activeModeSkyHandle = nextModeSky;
          renderer.toneMappingExposure = Math.min(nextModeSky.exposure, 0.92);
        }
      }

      const mpNarrowArmory = mpMode && isNarrow && curMode === 'armory';
      const isSniperWeapon =
        !mpMode && (st.weapon.category === '狙击步枪' || st.weapon.archetype === 'awm');
      const baseShowcaseScale = isNarrow ? (mpNarrowArmory ? 1.24 : 0.92) : 1.82;
      const showcaseScale = isSniperWeapon ? baseShowcaseScale * 0.86 : baseShowcaseScale;

      if (isShowcase && builtWeapon.root.parent !== armoryPivot) {
        builtWeapon.handsGroup.visible = false;
        builtWeapon.root.position.set(0, 0, 0);
        builtWeapon.root.rotation.set(0, 0, 0);
        builtWeapon.root.scale.setScalar(showcaseScale);
        armoryPivot.add(builtWeapon.root);
      } else if (!isShowcase && builtWeapon.root.parent !== weaponRig) {
        builtWeapon.handsGroup.visible = true;
        builtWeapon.root.position.set(0, 0, 0);
        builtWeapon.root.rotation.set(0, 0, 0);
        builtWeapon.root.scale.setScalar(1.0);
        weaponRig.add(builtWeapon.root);
      } else if (isShowcase) {
        builtWeapon.root.scale.setScalar(showcaseScale);
      }

      // Sync Gunsmith studio metallic reflection intensity whenever showcase toggles, weather switches, or async GLB mounts
      const activeSkyHandle = useBattlefieldEnv ? panoEnvHandle : activeModeSkyHandle;
      const panoReadyBit = activeSkyHandle?.isPanoramicLoaded ? 1 : 0;
      const showcaseEnvKey = `${isShowcase ? 1 : 0}:${envThemeKey}:${currentEnvKey}:${panoReadyBit}:${builtWeapon.root.uuid}:${builtWeapon.root.children.length}`;
      if (lastShowcaseEnvSyncKey !== showcaseEnvKey) {
        lastShowcaseEnvSyncKey = showcaseEnvKey;
        scene.environmentIntensity = isShowcase ? 0.88 : 0.68;
        syncShowcaseWeaponEnvIntensity(builtWeapon.root, isShowcase);
      }

      if (gMode !== lastFramedGameMode || curMode !== lastFramedUiMode) {
        lastFramedGameMode = gMode;
        lastFramedUiMode = curMode;
        touchYaw = 0;
        touchPitch = 0;
        camOffsetX = 0;
        camOffsetZ = 0;
        markShadowDirty();
      } else if (curMode === 'lobby' && lookPointerId === null) {
        // Gently glide back toward dead-center hero framing after free-look drag in lobby!
        const recenterDecay = Math.exp(-3.2 * rawDt);
        touchYaw *= recenterDecay;
        touchPitch *= recenterDecay;
      }

      const isPortrait = camera.aspect < 0.95;
      const wantFov =
        curMode === 'context'
          ? isPortrait
            ? 46
            : 30
          : isShowcase
            ? 42
            : st.adsActive
              ? isPortrait
                ? 42
                : 30
              : isPortrait
                ? 62
                : 50;
      if (Math.abs(wantFov - camera.fov) > 0.02) {
        camera.fov += (wantFov - camera.fov) * Math.min(1, rawDt * 10);
        camera.updateProjectionMatrix();
      }

      if (isShowcase) {
        weaponRig.visible = true;
        tmpCamTarget.set(0, mpNarrowArmory ? 1.82 : 1.74, isNarrow ? 1.05 : 0.48);
        camera.position.lerp(tmpCamTarget, Math.min(1, rawDt * 6));
        camera.lookAt(0, mpNarrowArmory ? 1.72 : 1.66, -1.45);
        if (!isDraggingArmory) {
          armoryYaw += rawDt * (curMode === 'victory' ? 0.55 : 0.34);
        }
        armoryPivot.rotation.y = armoryYaw;
        armoryPivot.rotation.x = armoryPitch + Math.sin(t * 1.4) * 0.022;
        armoryPivot.position.y = (mpNarrowArmory ? 1.98 : 1.8) + Math.sin(t * 2.0) * 0.02;
        if (pedGlowRing) pedGlowRing.rotation.z = t * 0.5;
        laserLine.visible = false;
        laserDot.visible = false;
      } else {
        // Mobile Reticle Sync: center crosshair cleanly in the visible 3D shooting window!
        if (isTouchUIRef.current) {
          const retYFrac = isNarrow && curMode === 'lobby' ? 0.36 : 0.48;
          pointerNdcX = 0;
          pointerNdcY = 1 - 2 * retYFrac;
          if (reticleRef.current) {
            reticleRef.current.style.left = '50%';
            reticleRef.current.style.top = `${retYFrac * 100}%`;
          }
        }

        // Smooth Firing-Line Tactical Strafe & Lean (Desktop WASD/Arrows + Mobile Virtual Joystick!)
        let strafeDir = 0;
        let stepDir = 0;
        if (curMode !== 'brief') {
          if (moveKeys.KeyD || moveKeys.ArrowRight) strafeDir += 1;
          if (moveKeys.KeyA || moveKeys.ArrowLeft) strafeDir -= 1;
          if (moveKeys.KeyW || moveKeys.ArrowUp) stepDir -= 1;
          if (moveKeys.KeyS || moveKeys.ArrowDown) stepDir += 1;
          strafeDir += joyVecRef.current.x;
          stepDir += joyVecRef.current.y;
        }
        const moveMag = Math.hypot(strafeDir, stepDir);
        const moveSpeed = st.adsActive ? 2.5 : 4.4;
        if (moveMag > 0.06) {
          const norm = moveMag > 1 ? 1 / moveMag : 1;
          camOffsetX = Math.max(-2.6, Math.min(2.6, camOffsetX + strafeDir * norm * moveSpeed * rawDt));
          camOffsetZ = Math.max(-1.6, Math.min(1.2, camOffsetZ + stepDir * norm * moveSpeed * rawDt));
          walkBob += rawDt * 10.5;
        }

        const bobY = moveMag > 0.06 ? Math.sin(walkBob) * 0.022 : 0;
        const baseZ = isPortrait ? (gMode === 'extraction' ? 1.45 : 2.05) : 0.35;
        const baseY = isPortrait && gMode === 'extraction' ? 1.72 : 1.58;
        tmpCamTarget.set(camOffsetX, baseY + bobY, baseZ + camOffsetZ);
        camera.position.lerp(tmpCamTarget, Math.min(1, rawDt * 12));

        if (now - lastAttrSync > 100) {
          lastAttrSync = now;
          host.dataset.camX = camera.position.x.toFixed(2);
          host.dataset.camZ = camera.position.z.toFixed(2);
          host.dataset.camYaw = camera.rotation.y.toFixed(3);
        }

        // Desktop: rock-steady camera (NO fighting mouse reticle). Mobile: responsive touchYaw/touchPitch drag-to-aim!
        // Calibrated gentle portrait lobby pitch frames the Vault Showcase, Laser Turret, Siege Air Defense & Map Landmarks dead-center!
        const wantAds = st.adsActive || curMode === 'context' ? 1 : 0;
        adsLerp += (wantAds - adsLerp) * Math.min(1, rawDt * 13);
        const basePortraitPitch =
          isTouchUIRef.current && isNarrow && curMode === 'lobby'
            ? gMode === 'tower'
              ? -0.02
              : -0.075
            : 0;
        const targetYaw =
          curMode === 'brief'
            ? 0
            : isTouchUIRef.current
              ? touchYaw
              : -pointerNdcX * (wantAds ? 0 : 0.03);
        const targetPitch =
          curMode === 'brief'
            ? -0.02
            : isTouchUIRef.current
              ? basePortraitPitch + touchPitch
              : pointerNdcY * (wantAds ? 0 : 0.02);
        smoothYaw += (targetYaw - smoothYaw) * Math.min(1, rawDt * 16);
        smoothPitch += (targetPitch - smoothPitch) * Math.min(1, rawDt * 16);

        camera.rotation.order = 'YXZ';
        camera.rotation.y = smoothYaw;
        camera.rotation.x = smoothPitch + recoilPitch * 0.16;
        camera.rotation.z = recoilRoll * 0.18;

        // Immediately hide opaque 3D gun metal whenever ADS scope is active (zero frame-1 metal obstruction!)
        weaponRig.visible = !st.adsActive && curMode !== 'context' && adsLerp < 0.5;

        const breathX = Math.sin(t * 1.6) * 0.004 * (1 - adsLerp * 0.7);
        const breathY = Math.cos(t * 2.2) * 0.005 * (1 - adsLerp * 0.7);

        if (curMode === 'brief') {
          weaponRig.visible = true;
          weaponRig.position.lerp(tmpBriefPos, Math.min(1, rawDt * 7));
          weaponRig.rotation.x += (0.14 - weaponRig.rotation.x) * Math.min(1, rawDt * 7);
          weaponRig.rotation.y += (0.72 + Math.sin(t * 1.1) * 0.08 - weaponRig.rotation.y) * Math.min(1, rawDt * 7);
          weaponRig.rotation.z += (-0.18 - weaponRig.rotation.z) * Math.min(1, rawDt * 7);
        } else {
          const desktopLobbyLiftX = !isNarrow && curMode === 'lobby' ? 0.04 : 0;
          const desktopLobbyLiftY = !isNarrow && curMode === 'lobby' ? 0.055 : 0;
          tmpHipPos.set(
            isNarrow
              ? builtWeapon.hipOffset.x * 0.64
              : builtWeapon.hipOffset.x * 0.86 + desktopLobbyLiftX,
            isNarrow
              ? builtWeapon.hipOffset.y + 0.055
              : builtWeapon.hipOffset.y + 0.02 + desktopLobbyLiftY,
            isNarrow ? builtWeapon.hipOffset.z + 0.05 : builtWeapon.hipOffset.z + 0.04
          );
          tmpBasePos.lerpVectors(tmpHipPos, builtWeapon.adsOffset, adsLerp);
          weaponRig.position.set(
            tmpBasePos.x + breathX - pointerNdcX * 0.022 * (1 - adsLerp),
            tmpBasePos.y + breathY + pointerNdcY * 0.014 * (1 - adsLerp),
            tmpBasePos.z + recoilZ
          );
          const magCantRoll = magAnimT > 0.001 ? -Math.sin(magAnimT * Math.PI) * 0.2 : 0;
          weaponRig.rotation.set(
            recoilPitch + pointerNdcY * 0.11 * (1 - adsLerp * 0.7),
            -pointerNdcX * 0.2 * (1 - adsLerp * 0.7) + (isNarrow ? 0.06 : 0.04),
            recoilRoll + magCantRoll - pointerNdcX * 0.05 * (1 - adsLerp)
          );
        }

        // Keep hover lock 100% synced even when targets strafe or camera moves!
        if (now - lastHoverSync > 45) {
          lastHoverSync = now;
          syncHoverFromPointer();
        }

        const showLaser =
          curMode !== 'brief' && curMode !== 'context' && curMode !== 'extract_decision' && weaponRig.visible;
        laserLine.visible = showLaser;
        laserDot.visible = showLaser;
        if (showLaser) {
          builtWeapon.laserOrigin.getWorldPosition(tmpLaserWorld);
          tmpNdc.set(pointerNdcX, pointerNdcY);
          raycaster.setFromCamera(tmpNdc, camera);
          const laserTargets = curMode === 'spell' ? [coreSphere] : getActiveHitboxes();
          const hits = raycaster.intersectObjects(laserTargets, false);
          if (hits.length > 0) {
            tmpAimWorld.copy(hits[0].point);
          } else {
            tmpAimWorld.copy(camera.position).addScaledVector(raycaster.ray.direction, 20);
          }
          const posAttr = laserGeo.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, tmpLaserWorld.x, tmpLaserWorld.y, tmpLaserWorld.z);
          posAttr.setXYZ(1, tmpAimWorld.x, tmpAimWorld.y, tmpAimWorld.z);
          posAttr.needsUpdate = true;
          laserDot.position.copy(tmpAimWorld);

          const laserCol = hoveredIsHead
            ? 0xf59e0b
            : hoveredTargetIdx >= 0
              ? 0xfde047
              : parseInt(st.weapon.accentColor.replace('#', ''), 16) || 0x2dd48a;
          laserMat.color.setHex(laserCol);
          (laserDot.material as THREE.MeshBasicMaterial).color.setHex(laserCol);
        }
      }

      // Recoil, bolt & magazine decay
      recoilZ *= Math.exp(-14 * rawDt);
      recoilPitch *= Math.exp(-12 * rawDt);
      recoilRoll *= Math.exp(-12 * rawDt);
      boltSlide = Math.max(0, boltSlide - rawDt * 7.5);
      magAnimT = Math.max(0, magAnimT - rawDt * 2.8);

      builtWeapon.boltGroup.position.z = boltSlide * 0.075;
      builtWeapon.magGroup.position.y = -Math.sin(magAnimT * Math.PI) * 0.14;

      if (builtWeapon.boltHandle && boltCycleT > 0) {
        boltCycleT = Math.max(0, boltCycleT - rawDt * 1.9);
        const phase = 1 - boltCycleT;
        const lift = phase < 0.25 ? phase / 0.25 : phase > 0.78 ? (1 - phase) / 0.22 : 1;
        const pull = phase > 0.2 && phase < 0.8 ? Math.sin(((phase - 0.2) / 0.6) * Math.PI) : 0;
        builtWeapon.boltHandle.rotation.z = lift * 0.95;
        builtWeapon.boltGroup.position.z = pull * 0.11;
      }

      if (builtWeapon.railCoils.length > 0) {
        builtWeapon.railCoils.forEach((coil, idx) => {
          const m = coil.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = 1.6 + Math.sin(t * 7 - idx * 0.7) * 0.7 + flashLife * 25;
        });
      }
      animateWeaponCosmetics3D(builtWeapon, t, isShowcase);

      if (flashLife > 0) {
        flashLife = Math.max(0, flashLife - rawDt);
        flashMat.opacity = Math.min(1, flashLife * 16);
        flashGroup.rotation.z += rawDt * 45;
        muzzleFlashLight.intensity = Math.max(0, muzzleFlashLight.intensity - rawDt * 250);
      } else {
        flashMat.opacity = 0;
        muzzleFlashLight.intensity = 0;
      }

      if (hitmarkerTimer > 0) {
        hitmarkerTimer = Math.max(0, hitmarkerTimer - rawDt);
        if (hitmarkerTimer === 0) setHitmarker('none');
      }

      if (damageTimer > 0) {
        damageTimer = Math.max(0, damageTimer - rawDt);
        if (damageTimer === 0) setDamageFlash(false);
      }

      if (empWaveLife > 0) {
        empWaveLife = Math.max(0, empWaveLife - rawDt);
        const prog = 1 - empWaveLife / 0.72;
        empDome.scale.setScalar(0.6 + prog * 18);
        empDomeMat.opacity = (1 - prog) * 0.75;
        if (empWaveLife === 0) empDome.visible = false;
      }

      // ==================== MODE 2: DRONE SIEGE ANIMATIONS ====================
      if (siegeWorld && siegeWorld.envGroup.visible) {
        siegeWorld.radarDish.rotation.y += dt * 1.1;
        if (siegeGunship) {
          animateAircraftRig(siegeGunship, dt, t, siegeOrbitCenter, 13.5, 9.8, empWaveLife > 0);
        }
        if (siegeJet) {
          animateAircraftRig(siegeJet, dt, t + 2.4, siegeOrbitCenter, 17.5, 11.4, empWaveLife > 0);
        }
        if (siegeWorld.mothershipGroup.visible) {
          siegeWorld.mothershipGroup.position.y = 2.65 + Math.sin(t * 2.0) * 0.18;
          siegeWorld.mothershipGroup.position.x =
            Math.sin(t * 0.9) * 0.8 + (armorShake > 0 ? (Math.random() - 0.5) * armorShake : 0);
          siegeWorld.mothershipRotors.forEach((r) => {
            r.rotation.z += dt * 14;
          });
          siegeWorld.mothershipCoreMat.emissiveIntensity = 1.8 + Math.sin(t * 6) * 0.6;
        }
      }

      // ==================== MODE 3: EXTRACTION VAULT DOOR & MYTHIC RELICS ====================
      if (vaultWorld && vaultWorld.envGroup.visible) {
        const wantDoor = st.vaultBreached ? -1.46 : curMode === 'lobby' ? -0.36 : 0;
        vaultDoorAngle += (wantDoor - vaultDoorAngle) * Math.min(1, rawDt * 3.5);
        vaultWorld.vaultDoorPivot.rotation.y = vaultDoorAngle;
        vaultWorld.laserGrid.visible = !st.vaultBreached;
        vaultWorld.beaconBeam.visible = st.vaultBreached || curMode === 'lobby';
        vaultWorld.relicPivot.rotation.y += rawDt * 1.15;
        vaultWorld.relicPivot.position.y = 2.25 + Math.sin(t * 2.2) * 0.09;
        if (vaultWorld.showcasePivot) {
          vaultWorld.showcasePivot.rotation.y += rawDt * 0.95;
          vaultWorld.showcasePivot.position.y = 1.76 + Math.sin(t * 2.4) * 0.075;
        }
        const activeRelicIdx = Math.max(0, Math.min(2, st.vaultTier));
        vaultWorld.relicMeshes.forEach((m, idx) => {
          m.visible = idx === activeRelicIdx;
        });
        if (vaultReconJet) {
          animateAircraftRig(vaultReconJet, dt, t + 1.1, vaultOrbitCenter, 9.2, 8.6, empWaveLife > 0);
        }
      }

      // ==================== MODE 4: TOWER CLASH ENEMY TURRET & ORBITAL ULTIMATE ====================
      if (towerWorld && towerWorld.envGroup.visible) {
        const hpFrac = Math.max(0, Math.min(1, st.towerHpPct / 100));
        towerWorld.turretHead.rotation.y += dt * (1.2 + (1 - hpFrac) * 2.5);
        towerWorld.turretCrystal.rotation.y -= dt * 2.2;
        towerWorld.turretCrystal.position.y = 5.85 + Math.sin(t * 3.0) * 0.14;
        towerWorld.turretCrystal.visible = hpFrac > 0.01;
        towerWorld.turretShield.visible = hpFrac > 0.15;
        (towerWorld.turretShield.material as THREE.MeshBasicMaterial).opacity = 0.1 + hpFrac * 0.22;
        if (towerGuardTank) {
          towerGuardTank.shieldMesh.visible = hpFrac > 0.25 && orbitalUltLife <= 0;
          animateTankRig(
            towerGuardTank,
            dt,
            t,
            camera.position,
            empWaveLife > 0 || orbitalUltLife > 0,
            armorShake > 0.2 ? Math.min(1, armorShake) : 0
          );
        }

        if (orbitalUltLife > 0) {
          orbitalUltLife = Math.max(0, orbitalUltLife - rawDt);
          const prog = 1 - orbitalUltLife / 1.25;
          const beamAlpha = prog < 0.2 ? prog / 0.2 : Math.max(0, 1 - (prog - 0.2) / 0.8);
          (towerWorld.orbitalBeam.material as THREE.MeshBasicMaterial).opacity = beamAlpha * 0.92;
          towerWorld.orbitalBeam.scale.set(1 + Math.sin(t * 38) * 0.14, 1, 1 + Math.sin(t * 38) * 0.14);
          (towerWorld.orbitalRing.material as THREE.MeshBasicMaterial).opacity = beamAlpha;
          towerWorld.orbitalRing.scale.setScalar(1 + prog * 6.5);
          if (orbitalUltLife === 0) {
            towerWorld.orbitalBeam.visible = false;
            towerWorld.orbitalRing.visible = false;
          }
        }
      }

      // ==================== UPDATE EQUIPPED 3D VEHICLE SHOWCASE ====================
      vehicleShowcaseAnchor.visible = curMode !== 'armory';
      if (vehicleShowcaseAnchor.visible && equippedVehicleHandle) {
        equippedVehicleHandle.update(rawDt, t);
      }

      // ==================== UPDATE 4 FLYING 3D DRONES (SIEGE / EXTRACTION AMBUSH / TOWER MINIONS) ====================
      if (siegeWorld && siegeWorld.dronesGroup.visible) {
        const isSniper50m = curMode === 'context';
        const isLobbyFreeFire = curMode === 'lobby' && st.targetLabels.length === 0;
        const advanceZ = curMode === 'snipe' ? st.urgency * 3.6 : 0;
        const prefix = gMode === 'tower' ? 'MECH' : gMode === 'extraction' ? 'GUARD' : 'DRONE';
        const contextZ = gMode === 'extraction' ? -13.0 : gMode === 'tower' ? -17.2 : -22.5;
        const baseSnipeZ = gMode === 'extraction' ? -11.4 : -12.8;

        for (let i = 0; i < siegeWorld.drones.length; i++) {
          const dr = siegeWorld.drones[i];
          const labelObj = st.targetLabels[i];

          dr.rotors.forEach((r) => {
            r.rotation.z += rawDt * 22;
          });

          const prevDroneLabelId = (dr.root.userData.__lastLabelId as string | undefined) ?? '';
          const nextDroneLabelId = labelObj?.id ?? '';
          const droneLabelChanged = nextDroneLabelId !== '' && nextDroneLabelId !== prevDroneLabelId;
          if (nextDroneLabelId !== prevDroneLabelId) {
            dr.root.userData.__lastLabelId = nextDroneLabelId;
          }

          if (
            (!isLobbyFreeFire && !labelObj?.destroyed && !labelObj?.empDisabled && dr.crashing) ||
            (droneLabelChanged && dr.crashing)
          ) {
            dr.crashing = false;
            dr.bodyGroup.rotation.set(0, 0, 0);
          }

          if (dr.crashing) {
            dr.crashVel.y -= 12 * rawDt;
            dr.root.position.addScaledVector(dr.crashVel, rawDt);
            dr.bodyGroup.rotation.x += rawDt * 6.5;
            dr.bodyGroup.rotation.z += rawDt * 8.2;
            if (isLobbyFreeFire && dr.root.position.y < -1.5) {
              dr.crashing = false;
              dr.bodyGroup.rotation.set(0, 0, 0);
              dr.root.position.set(dr.baseX, dr.baseY + 2, -16);
            }
          } else {
            let wantX = dr.baseX + Math.sin(t * (st.slowMoActive ? 0.55 : 1.8) + i * 1.7) * 0.35;
            let wantY = dr.baseY + Math.cos(t * 2.1 + i * 1.3) * 0.22;
            let wantZ = (isSniper50m ? contextZ : baseSnipeZ) + advanceZ;
            let wantScale = isSniper50m ? (gMode === 'extraction' ? 0.88 : 1.05) : 1.0;

            if (isNarrow) {
              const isTop = i < 2;
              const isPortraitPhone = camera.aspect < 0.85;
              const isCombat = curMode === 'snipe' || curMode === 'context';
              if (isPortraitPhone && isCombat) {
                if (isSniper50m) {
                  // 50M Sniper Context (portrait FOV 46°): cleanly fills yFrac 35%..57%, clear of prompt card, sandbags & touch pads!
                  wantX = (i % 2 === 0 ? -1.36 : 1.36) + Math.sin(t * 1.1 + i) * 0.1;
                  wantY = isTop ? 3.12 : 1.82;
                  wantZ = -12.6;
                  wantScale = 0.78;
                } else {
                  // Snipe wave (portrait FOV 62°): cleanly fills yFrac 33%..53%, clear of top banner, sandbags & touch pads!
                  wantX = (i % 2 === 0 ? -1.42 : 1.42) + Math.sin(t * 1.4 + i) * 0.14;
                  wantY = isTop ? 3.92 : 2.38;
                  wantZ = (isTop ? -11.4 : -10.8) + advanceZ * 0.35;
                  wantScale = 0.84;
                }
              } else {
                wantX = (i % 2 === 0 ? -1.3 : 1.3) + Math.sin(t * 1.4 + i) * 0.16;
                wantY = isTop ? 3.65 : 2.15;
                wantZ = (isTop ? -10.8 : -9.8) + advanceZ * 0.45;
                wantScale = 0.86;
              }
            }

            dr.root.position.x += (wantX - dr.root.position.x) * Math.min(1, dt * 6);
            dr.root.position.y += (wantY - dr.root.position.y) * Math.min(1, dt * 6);
            dr.root.position.z += (wantZ - dr.root.position.z) * Math.min(1, dt * 5);
            dr.root.scale.setScalar(
              dr.root.scale.x + (wantScale - dr.root.scale.x) * Math.min(1, dt * 6)
            );
            dr.bodyGroup.rotation.z = Math.sin(t * 1.8 + i) * 0.08;
          }

          const hasCustomLabel = Boolean(labelObj?.word?.trim());
          const isRevealed = curMode === 'lobby' && st.lobbyRevealLane === i;
          const status: 'normal' | 'hit' | 'miss' | 'emp' | 'lobby' = labelObj?.empDisabled
            ? 'emp'
            : isRevealed || labelObj?.destroyed
              ? 'hit'
              : curMode === 'lobby' && !hasCustomLabel
                ? 'lobby'
                : 'normal';
          const wordText = labelObj?.word?.trim() || `${prefix} 0${i + 1}`;
          const key = `${wordText}|${i}|${hoveredTargetIdx === i ? 1 : 0}|${hoveredIsHead ? 1 : 0}|${status}|${prefix}`;
          if (dr.lastKey !== key) {
            dr.lastKey = key;
            paintHoloTag(
              dr.canvas,
              dr.ctx,
              dr.texture,
              wordText,
              i + 1,
              hoveredTargetIdx === i,
              hoveredTargetIdx === i && hoveredIsHead,
              status,
              st.weapon.accentColor,
              prefix
            );
          }
        }
      }

      // ==================== UPDATE 4 MOTORIZED 3D TARGETS (RANGE MODE) ====================
      if (targetsGroup.visible) {
        const isSniper50m = curMode === 'context';
        const isCombat = curMode === 'snipe' || curMode === 'context';
        const advanceZ = curMode === 'snipe' ? st.urgency * 2.2 : 0;

        for (let i = 0; i < targetRigs.length; i++) {
          const rig = targetRigs[i];
          const labelObj = st.targetLabels[i];

          let wantX = rig.baseX;
          let wantY = 0;
          let wantZ = isSniper50m ? -24.0 : -10.6 + advanceZ;
          let wantScale = isSniper50m ? 1.42 : 1.02;

          const strafe = isCombat ? Math.sin(t * (st.slowMoActive ? 0.5 : 1.65) + i * 1.55) : 0;

          if (isNarrow) {
            const isTopRow = i < 2;
            const isPortraitPhone = camera.aspect < 0.85;
            if (isPortraitPhone && isCombat) {
              rig.baseMount.visible = false;
              const col = i % 2 === 0 ? -1.36 : 1.36;
              wantX = col + strafe * 0.12;
              if (isSniper50m) {
                wantY = isTopRow ? 1.55 : 0.28;
                wantZ = -14.8;
                wantScale = 0.9;
              } else {
                wantY = isTopRow ? 2.02 : 0.64;
                wantZ = (isTopRow ? -11.6 : -11.0) + advanceZ * 0.4;
                wantScale = 0.86;
              }
            } else {
              rig.baseMount.visible = !isTopRow;
              const col = i % 2 === 0 ? -1.24 : 1.24;
              wantX = col + strafe * 0.14;
              wantY = isTopRow ? 1.78 : 0.15;
              wantZ = isSniper50m
                ? -17.2
                : (isPortrait ? (isTopRow ? -11.4 : -10.4) : isTopRow ? -10.2 : -8.9) + advanceZ * 0.55;
              wantScale = isSniper50m ? 1.08 : isTopRow ? 0.9 : 0.84;
            }
          } else {
            rig.baseMount.visible = true;
            wantX = (isSniper50m ? rig.baseX * 1.32 : rig.baseX) + strafe * (isSniper50m ? 0.35 : 0.16);
          }

          rig.root.position.z += (wantZ - rig.root.position.z) * Math.min(1, dt * 6);
          rig.root.position.x += (wantX - rig.root.position.x) * Math.min(1, dt * 8);
          rig.root.position.y += (wantY - rig.root.position.y) * Math.min(1, dt * 8);
          rig.root.scale.setScalar(
            rig.root.scale.x + (wantScale - rig.root.scale.x) * Math.min(1, dt * 6)
          );

          rig.headMat.color.setHex(
            hoveredTargetIdx === i && hoveredIsHead ? 0xfef08a : 0xffffff
          );

          const isLobbyFreeFire = curMode === 'lobby' && st.targetLabels.length === 0;
          const prevRigLabelId = (rig.root.userData.__lastLabelId as string | undefined) ?? '';
          const nextRigLabelId = labelObj?.id ?? '';
          const rigLabelChanged = nextRigLabelId !== '' && nextRigLabelId !== prevRigLabelId;
          if (nextRigLabelId !== prevRigLabelId) {
            rig.root.userData.__lastLabelId = nextRigLabelId;
          }

          if (isLobbyFreeFire) {
            if (rig.resetTimer > 0) {
              rig.resetTimer -= rawDt;
              if (rig.resetTimer <= 0) rig.targetKnock = 0;
            }
          } else if (curMode === 'lobby') {
            if (rigLabelChanged) {
              rig.targetKnock = 0;
              rig.resetTimer = 0;
              rig.hitFlash = 0;
              rig.knockAngle = Math.max(rig.knockAngle, -0.2);
            } else if (labelObj?.destroyed || labelObj?.empDisabled) {
              rig.targetKnock = -1.46;
            } else if (rig.hitFlash <= 0) {
              rig.targetKnock = 0;
            }
          } else {
            rig.targetKnock = labelObj?.destroyed || labelObj?.empDisabled ? -1.46 : 0;
          }

          rig.knockAngle += (rig.targetKnock - rig.knockAngle) * Math.min(1, rawDt * 11);
          rig.hinge.rotation.x = rig.knockAngle;

          if (rig.hitFlash > 0) rig.hitFlash = Math.max(0, rig.hitFlash - rawDt);
          if (rig.hitFlash < 0) rig.hitFlash = Math.min(0, rig.hitFlash + rawDt);

          const hasCustomLabel = Boolean(labelObj?.word?.trim());
          const isRevealed = curMode === 'lobby' && st.lobbyRevealLane === i;
          const status: 'normal' | 'hit' | 'miss' | 'lobby' | 'emp' = labelObj?.empDisabled
            ? 'emp'
            : rig.hitFlash > 0.05 || isRevealed || labelObj?.destroyed
              ? 'hit'
              : rig.hitFlash < -0.05
                ? 'miss'
                : curMode === 'lobby' && !hasCustomLabel
                  ? 'lobby'
                  : 'normal';

          const isHovered = hoveredTargetIdx === i;
          const wantLock = isHovered ? 1 : 0;
          rig.lockProgress += (wantLock - rig.lockProgress) * Math.min(1, rawDt * 14);
          if (Math.abs(wantLock - rig.lockProgress) < 0.015) rig.lockProgress = wantLock;

          const displayWord = labelObj?.word?.trim() || `TARGET 0${i + 1}`;
          paintTargetPlate(
            rig,
            displayWord,
            i + 1,
            isHovered,
            isHovered && hoveredIsHead,
            status,
            st.weapon.accentColor,
            rig.lockProgress
          );
        }
      }

      // ==================== UPDATE PHASE 3 ARMORED BOSS CORE ====================
      if (armorCoreGroup.visible) {
        const hpRatio = Math.max(0, Math.min(1, st.armorPct / 100));
        coreSphere.rotation.y += dt * (1.4 + (1 - hpRatio) * 3.8);
        coreSphere.rotation.x += dt * 0.85;
        coreRing.rotation.z -= dt * (1.8 + (1 - hpRatio) * 3.2);

        if (armorShake > 0) {
          armorShake = Math.max(0, armorShake - rawDt * 1.8);
          armorCoreGroup.position.x = (Math.random() - 0.5) * armorShake * 0.55;
          armorCoreGroup.position.y = 1.9 + (Math.random() - 0.5) * armorShake * 0.45;
        } else {
          armorCoreGroup.position.x = 0;
          armorCoreGroup.position.y = 1.9 + Math.sin(t * 2.2) * 0.08;
        }

        if (armorShieldFlash > 0) {
          armorShieldFlash = Math.max(0, armorShieldFlash - rawDt);
          coreInnerMat.emissive.setHex(0xf43f5e);
          coreInnerMat.emissiveIntensity = 3.2;
        } else {
          coreInnerMat.emissive.setHex(hpRatio < 0.35 ? 0xf59e0b : 0x0ea5e9);
          coreInnerMat.emissiveIntensity = 1.6 + (1 - hpRatio) * 1.4;
        }

        if (armorExploded) {
          coreSphere.scale.multiplyScalar(Math.exp(-4.5 * rawDt));
          for (const p of armorPetals) {
            p.vel.y -= 14 * rawDt;
            p.mesh.position.addScaledVector(p.vel, rawDt);
            p.mesh.rotation.x += p.rotVel.x * rawDt;
            p.mesh.rotation.y += p.rotVel.y * rawDt;
            p.mesh.rotation.z += p.rotVel.z * rawDt;
          }
        } else {
          const spread = 1 + (1 - hpRatio) * 0.24;
          for (const p of armorPetals) {
            tmpPetalTarget.copy(p.basePos).multiplyScalar(spread);
            p.mesh.position.lerp(tmpPetalTarget, Math.min(1, rawDt * 8));
          }
        }
      }

      // Update Particles, Tracers & Shock Rings
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= rawDt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.vy -= p.gravity * rawDt;
        p.mesh.position.x += p.vx * rawDt;
        p.mesh.position.y += p.vy * rawDt;
        p.mesh.position.z += p.vz * rawDt;
        p.mesh.rotation.x += p.rotVx * rawDt;
        p.mesh.rotation.y += p.rotVy * rawDt;
        if (p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vy *= -0.35;
          p.vx *= 0.6;
        }
      }

      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= rawDt;
        if (tr.life <= 0) {
          scene.remove(tr.mesh);
          (tr.mesh.material as THREE.Material).dispose();
          tracers.splice(i, 1);
          continue;
        }
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = tr.life / tr.maxLife;
      }

      for (let i = shockRings.length - 1; i >= 0; i--) {
        const sr = shockRings[i];
        sr.life -= rawDt;
        if (sr.life <= 0) {
          scene.remove(sr.mesh);
          (sr.mesh.material as THREE.Material).dispose();
          shockRings.splice(i, 1);
          continue;
        }
        const prog = 1 - sr.life / sr.maxLife;
        sr.mesh.scale.setScalar(1 + prog * sr.maxScale);
        (sr.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - prog;
      }

      for (let i = activeGadgetFx.length - 1; i >= 0; i--) {
        if (!activeGadgetFx[i].update(rawDt)) {
          activeGadgetFx.splice(i, 1);
        }
      }

      if (renderer.shadowMap.enabled) {
        if (curMode === 'snipe' || curMode === 'context') {
          combatShadowTick = (combatShadowTick + 1) % 30;
          if (combatShadowTick === 0) shadowDirty = true;
        }
        if (shadowDirty) {
          renderer.shadowMap.needsUpdate = true;
          shadowDirty = false;
        }
      }

      composer.render();
      renderedFrames += 1;

      // Adaptive DPR Governor: smoothly step down resolution if sustained render cost > 28ms
      if (renderedFrames > 5) {
        const frameExecMs = performance.now() - frameStartMs;
        emaFrameMs = emaFrameMs * 0.88 + frameExecMs * 0.12;
        if (emaFrameMs > 28) {
          slowFrameStreak += 1;
          if (slowFrameStreak >= 16 && currentDpr > 0.72) {
            currentDpr = Math.max(0.7, Number((currentDpr - 0.2).toFixed(2)));
            renderer.setPixelRatio(currentDpr);
            const curW = Math.max(300, host.clientWidth);
            const curH = Math.max(240, host.clientHeight);
            renderer.setSize(curW, curH);
            composer.setSize(curW, curH);
            slowFrameStreak = 0;
            emaFrameMs = 16;
          }
        } else {
          slowFrameStreak = 0;
        }
      }

      if (!firstFrameSent) {
        firstFrameSent = true;
        setFirstFrameReady(true);
        stateRef.current.onFirstFrameReady?.();
      }
    };

    const syncLoopState = () => {
      if (shouldSuspendLoop()) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastNow = performance.now();
        lastRenderNow = 0;
        rafId = requestAnimationFrame(animate);
      }
    };

    syncPauseFn = (nextPaused: boolean) => {
      externalPaused = Boolean(nextPaused);
      syncLoopState();
    };

    const onVisibilityChange = () => {
      syncLoopState();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let intersectionObs: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isHostVisible = entry ? entry.isIntersecting : true;
          syncLoopState();
        },
        { threshold: 0.01 }
      );
      intersectionObs.observe(host);
    }

    optimizeSceneMaterialsForTier(scene, gpuTier);
    syncLoopState();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (intersectionObs) intersectionObs.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      dom.removeEventListener('contextmenu', onContextMenu);
      for (const fx of activeGadgetFx) fx.dispose();
      activeGadgetFx.length = 0;
      rangeGlbAbort.abort();
      for (const sw of rangeGlbSwaps) sw.cancel();
      rangeGlbSwaps.length = 0;
      disposeModePanoramicSky();
      disposeOutdoorPanoramicSky();
      siegeWorld?.dispose?.();
      vaultWorld?.dispose?.();
      towerWorld?.dispose?.();
      if (envHandleRef.current) {
        envHandleRef.current.dispose();
        envHandleRef.current = null;
      }
      disposeEquippedVehicle();
      for (const tr of tracers) {
        scene.remove(tr.mesh);
        (tr.mesh.material as THREE.Material).dispose();
      }
      tracers.length = 0;
      for (const sr of shockRings) {
        scene.remove(sr.mesh);
        (sr.mesh.material as THREE.Material).dispose();
      }
      shockRings.length = 0;
      for (const mat of sparkMatCache.values()) mat.dispose();
      sparkMatCache.clear();
      tracerUnitGeo.dispose();
      shockRingUnitGeo.dispose();
      sparkGeo.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      if (flashGroup.parent) flashGroup.parent.remove(flashGroup);
      cancelWeaponGlbSwap(builtWeapon);
      disposeBuiltWeapon3D(builtWeapon);
      siegeGunship?.dispose();
      siegeJet?.dispose();
      vaultReconJet?.dispose();
      towerGuardTank?.dispose();
      for (const rig of targetRigs) rig.texture.dispose();
      if (siegeWorld) {
        for (const dr of siegeWorld.drones) dr.texture.dispose();
      }
      floorTex.dispose();
      concrete.map.dispose();
      concrete.bump.dispose();
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTexs = new Set<THREE.Texture>();
      const collectSceneDispose = (rootObj: THREE.Object3D) => {
        rootObj.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
            if (obj.geometry && !obj.geometry.userData?.__sharedResource) {
              disposedGeos.add(obj.geometry);
            }
            const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of matList) {
              if (!m || m.userData?.__sharedResource) continue;
              disposedMats.add(m);
              const std = m as THREE.MeshStandardMaterial;
              for (const tx of [
                std.map,
                std.bumpMap,
                std.normalMap,
                std.roughnessMap,
                std.metalnessMap,
                std.emissiveMap,
                std.alphaMap,
                std.aoMap,
              ]) {
                if (tx && !tx.userData?.__sharedResource) disposedTexs.add(tx);
              }
            }
          }
        });
      };
      collectSceneDispose(scene);
      if (armoryPedestalGroup.parent !== scene) {
        collectSceneDispose(armoryPedestalGroup);
      }
      for (const g of disposedGeos) g.dispose();
      for (const m of disposedMats) m.dispose();
      for (const tx of disposedTexs) tx.dispose();
      composer.dispose();
      disposePanoramicSkyCache(renderer);
      renderer.dispose();
      engineRef.current = null;
      lastWeaponKeyRef.current = null;
      lastCosmeticsKeyRef.current = null;
      lastLoadoutKeyRef.current = null;
      lastEnvPropKeyRef.current = null;
      lastVehiclePropRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.syncPause(paused);
  }, [paused]);

  useEffect(() => {
    const nextKey = `${weapon.id}:${weapon.modelVariant || ''}:${weapon.archetype}:${weapon.accentHex ?? ''}`;
    if (lastWeaponKeyRef.current === null || lastWeaponKeyRef.current === nextKey) {
      lastWeaponKeyRef.current = nextKey;
      return;
    }
    lastWeaponKeyRef.current = nextKey;
    const st = stateRef.current;
    engineRef.current?.swapWeapon(
      weapon.modelVariant || weapon.archetype,
      st.skinId,
      st.deltaSkinId,
      st.charmId,
      st.sprayId,
      weapon.accentHex
    );
  }, [weapon.id, weapon.modelVariant, weapon.archetype, weapon.accentHex]);

  useEffect(() => {
    const nextKey = `${skinId}:${deltaSkinId ?? ''}:${charmId}:${sprayId}`;
    if (lastCosmeticsKeyRef.current === null || lastCosmeticsKeyRef.current === nextKey) {
      lastCosmeticsKeyRef.current = nextKey;
      return;
    }
    lastCosmeticsKeyRef.current = nextKey;
    engineRef.current?.applyCosmetics(skinId, deltaSkinId, charmId, sprayId);
  }, [skinId, deltaSkinId, charmId, sprayId]);

  const loadoutBarrelLv = loadoutLevels?.barrel_grammar ?? 0;
  const loadoutRadarLv = loadoutLevels?.radar_listening ?? 0;
  const loadoutOpticLv = loadoutLevels?.optic_reading ?? 0;
  const loadoutCoreLv = loadoutLevels?.core_writing ?? 0;
  useEffect(() => {
    const nextKey = `${loadoutBarrelLv}:${loadoutRadarLv}:${loadoutOpticLv}:${loadoutCoreLv}`;
    if (lastLoadoutKeyRef.current === null || lastLoadoutKeyRef.current === nextKey) {
      lastLoadoutKeyRef.current = nextKey;
      return;
    }
    lastLoadoutKeyRef.current = nextKey;
    engineRef.current?.applyLoadout({
      barrel_grammar: loadoutBarrelLv,
      radar_listening: loadoutRadarLv,
      optic_reading: loadoutOpticLv,
      core_writing: loadoutCoreLv,
    });
  }, [loadoutBarrelLv, loadoutRadarLv, loadoutOpticLv, loadoutCoreLv]);

  useEffect(() => {
    const nextKey = `${mapId}:${weatherId}`;
    if (lastEnvPropKeyRef.current === null || lastEnvPropKeyRef.current === nextKey) {
      lastEnvPropKeyRef.current = nextKey;
      return;
    }
    lastEnvPropKeyRef.current = nextKey;
    engineRef.current?.setEnvironment(mapId, weatherId);
  }, [mapId, weatherId]);

  useEffect(() => {
    if (lastVehiclePropRef.current === null || lastVehiclePropRef.current === vehicleId) {
      lastVehiclePropRef.current = vehicleId;
      return;
    }
    lastVehiclePropRef.current = vehicleId;
    engineRef.current?.setVehicle(vehicleId);
  }, [vehicleId]);

  useEffect(() => {
    if (mode === 'spell' && (lastModeRef.current !== 'spell' || armorPct >= 99)) {
      engineRef.current?.resetArmorCore();
    }
    lastModeRef.current = mode;
  }, [mode, armorPct]);

  useEffect(() => {
    if (!shotEvent || shotEvent.seq === lastShotSeqRef.current) return;
    lastShotSeqRef.current = shotEvent.seq;
    engineRef.current?.triggerShot(shotEvent);
  }, [shotEvent]);

  const showCrosshair = mode === 'lobby' || mode === 'snipe' || mode === 'context';
  useEffect(() => {
    if (showCrosshair && firstFrameReady) return bindFieldAudio(mapId, weatherId, mode === 'lobby');
  }, [firstFrameReady, showCrosshair, mapId, weatherId, mode]);
  const showMobileRangePads = isTouchUI && (mode === 'snipe' || mode === 'context');

  const handleRangeJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
    const maxR = 26;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 2 ? (Math.cos(ang) * clamped) / maxR : 0;
    const ny = dist > 2 ? (Math.sin(ang) * clamped) / maxR : 0;
    joyVecRef.current = { x: nx, y: ny };
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
    }
  };

  const handleRangeFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    firePointerIdRef.current = e.pointerId;
    fireLastPosRef.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.fireAtCurrentAim();
    if (fireHoldTimerRef.current !== null) {
      window.clearInterval(fireHoldTimerRef.current);
      fireHoldTimerRef.current = null;
    }
    if (mode === 'lobby' && (lobbyAmmo === undefined || lobbyAmmo > 0) && targetLabels.length === 0) {
      fireHoldTimerRef.current = window.setInterval(() => {
        if (stateRef.current.lobbyAmmo !== undefined && stateRef.current.lobbyAmmo <= 0) {
          if (fireHoldTimerRef.current !== null) {
            window.clearInterval(fireHoldTimerRef.current);
            fireHoldTimerRef.current = null;
          }
          return;
        }
        engineRef.current?.fireAtCurrentAim();
      }, 210);
    }
  };

  return (
    <div
      className={`range3d-canvas-host ${
        mode === 'armory' ? 'cursor-grab' : showCrosshair && !isTouchUI ? 'cursor-crosshair' : ''
      }`}
    >
      <div ref={hostRef} className="range3d-webgl-mount" />

      {/* Instant Anti-Blank Tactical Boot Veil (fades cleanly to 0 right after WebGL frame 1) */}
      <div
        className={`range3d-boot-veil${firstFrameReady ? ' is-ready' : ''}`}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          background: 'radial-gradient(circle at 50% 42%, #171f2b 0%, #0c1118 100%)',
          opacity: firstFrameReady ? 0 : 1,
          pointerEvents: 'none',
          transition: 'opacity 260ms ease-out',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: '1.5px solid rgba(226, 184, 107, 0.56)',
            boxShadow: '0 0 0 6px rgba(226, 184, 107, 0.08)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#e2b86b',
            }}
          />
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.16em',
            color: 'rgba(226, 184, 107, 0.86)',
            textTransform: 'uppercase',
          }}
        >
          {mpLearning ? 'CALIBRATING OPTIC RANGE' : 'INITIALIZING 3D RANGE'}
        </span>
      </div>

      {/* Bullet-Time Slow-Mo Cyan Vignette */}
      {slowMoActive && <div className="range3d-slowmo-rim" aria-hidden="true" />}

      {/* Overdrive Golden Combat Vignette */}
      {overdriveActive && !slowMoActive && <div className="range3d-overdrive-rim" aria-hidden="true" />}

      {/* Enemy Laser Hit Red Damage Vignette */}
      {damageFlash && <div className="range3d-damage-rim" aria-hidden="true" />}

      {/* Transparent 2.4x Holographic ADS Scope Overlay (Lobby & Snipe — Zero Gun Metal Obstruction!) */}
      {adsActive && (mode === 'lobby' || mode === 'snipe') && (
        <div
          className={`roam3d-ads-scope ${isTouchUI && mode === 'lobby' ? 'range-mobile-ads' : ''}`}
          aria-hidden="true"
        >
          <div className="roam-scope-ring" />
          <div className="roam-scope-h" />
          <div className="roam-scope-v" />
          <span className="roam-scope-tag">2.4× HOLO · {weapon.code}</span>
        </div>
      )}

      {/* 50m Sniper Scope Overlay (Phase 4) */}
      {mode === 'context' && (
        <div className="range3d-scope-overlay" aria-hidden="true">
          <div className="scope-ring" />
          <div className="scope-h-line" />
          <div className="scope-v-line" />
          <div className="scope-center-dot" />
          <div className="scope-readout-tl">50M · BALLISTIC OPTIC · 4.0×</div>
          <div className="scope-readout-br">{weapon.code} · WIND 0.0</div>
        </div>
      )}

      {/* Dynamic Crosshair + Headshot Lock + Hitmarker X (Visible on BOTH Desktop & Mobile!) */}
      {showCrosshair && mode !== 'context' && (
        <div
          ref={reticleRef}
          className={`range3d-reticle ${isTouchUI ? 'touch-visible' : ''} ${
            hoverInfo.head ? 'headlock' : hoverInfo.lane >= 0 ? 'locked' : ''
          } ${hitmarker !== 'none' ? `hm-${hitmarker}` : ''}`}
          style={{ left: '50%', top: isTouchUI && mode === 'lobby' ? '34%' : '50%' }}
          aria-hidden="true"
        >
          <span className="r-top" />
          <span className="r-bottom" />
          <span className="r-left" />
          <span className="r-right" />
          <span className="r-dot" />
          {hoverInfo.head && (
            <span className="r-headtag">{mpLearning ? '精准共振 ×2' : 'HEADSHOT ×2'}</span>
          )}
          {hitmarker !== 'none' && <span className="r-hitmarker">✕</span>}
        </div>
      )}

      {/* Mobile Multi-Touch Range Controls: Left Strafe Joystick + Right Hold-Fire-Drag Button! */}
      {showMobileRangePads && (
        <>
          <div
            id="range-joystick"
            className={`range3d-mobile-joy ${
              mode === 'snipe' || mode === 'context' ? 'in-snipe in-combat' : ''
            }`}
            onPointerDown={handleRangeJoyDown}
            aria-label={mpLearning ? '星能词阵移动摇杆' : '靶场移动摇杆'}
          >
            <span className="roam3d-joy-pip up" aria-hidden="true">▲</span>
            <span className="roam3d-joy-pip down" aria-hidden="true">▼</span>
            <span className="roam3d-joy-pip left" aria-hidden="true">◀</span>
            <span className="roam3d-joy-pip right" aria-hidden="true">▶</span>
            <div ref={joyKnobRef} className="roam3d-joy-knob">
              <span>移动</span>
            </div>
          </div>

          <button
            id="btn-range-fire"
            type="button"
            className={`range3d-mobile-fire ${
              mode === 'snipe' || mode === 'context' ? 'in-snipe in-combat' : ''
            } ${hoverInfo.head ? 'headlock' : hoverInfo.lane >= 0 ? 'locked' : ''}`}
            onPointerDown={handleRangeFireDown}
            aria-label={mpLearning ? '发射星能脉冲' : '靶场开火'}
          >
            <Crosshair size={20} />
            <span>{mpLearning ? '发射脉冲' : '开火'}</span>
          </button>
        </>
      )}

      {mode === 'armory' && (
        <div className="range3d-armory-hint">
          {mpLearning
            ? '拖动可 360° 旋转检视 3D 星能解码器 · 点击下方型号实时切换'
            : '拖动可 360° 旋转检视 3D 枪械 · 点击下方名枪实时切换'}
        </div>
      )}
    </div>
  );
}
