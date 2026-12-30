import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getDeltaSkinSpec,
  type DeltaSkinSpec,
  type WeaponCharmId,
  type WeaponSprayId,
} from '../data/deltaCosmetics';
import type { TacticalWeaponSpec } from '../data/gameCatalog';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import {
  applyWeaponSkinToGlb,
  getWeaponGlbPath,
  mountGlbSwap,
  type GlbInstanceResult,
  type GlbSwapHandle,
  type WeaponGlbSkinPalette,
} from './glbLoader';
import { applyPBRTextureSetToMaterial, optimizeSceneMaterialsForTier } from './PhotorealPBR';

export type WeaponArchetype3D =
  | TacticalWeaponSpec['archetype']
  | 'vector_pulse'
  | 'm870_dragon'
  | 'k437_blade'
  | 'scar'
  | 'ak_pattern'
  | 'bullpup'
  | 'lmg_belt'
  | 'pistol_heavy'
  | 'tactical_bow'
  | 'mp_star_decoder';

export interface BuiltWeapon3D {
  root: THREE.Group;
  boltGroup: THREE.Group;
  boltHandle?: THREE.Object3D;
  magGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  ejectPoint: THREE.Object3D;
  laserOrigin: THREE.Object3D;
  handsGroup: THREE.Group;
  adsOffset: THREE.Vector3;
  hipOffset: THREE.Vector3;
  railCoils: THREE.Mesh[];
  reticleGlow?: THREE.Mesh;
  cosmeticGroup?: THREE.Group;
  charmPivot?: THREE.Group;
  swordCrestGroup?: THREE.Group;
  petalParticles?: THREE.Group;
  glbSwapHandle?: GlbSwapHandle;
  glbHost?: THREE.Group;
}

interface WeaponPBRPalette {
  gunmetal: THREE.MeshStandardMaterial;
  matteReceiver: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  fde: THREE.MeshStandardMaterial;
  odGreen: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  goldBolt: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  ivoryPearl: THREE.MeshStandardMaterial;
  opticGlassCyan: THREE.MeshStandardMaterial;
  opticGlassEmerald: THREE.MeshStandardMaterial;
  opticGlassAmber: THREE.MeshStandardMaterial;
  gloveFabric: THREE.MeshStandardMaterial;
  gloveArmor: THREE.MeshStandardMaterial;
  sleeveCamo: THREE.MeshStandardMaterial;
  railGlow: THREE.MeshStandardMaterial;
  copperCoil: THREE.MeshStandardMaterial;
  emberGlow: THREE.MeshStandardMaterial;
  sonicCyan: THREE.MeshStandardMaterial;
}

let cachedPalette: WeaponPBRPalette | null = null;

function createBrushedMetalMap(seed: number, contrast = 26): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967295;
  };

  for (let y = 0; y < 256; y++) {
    const streak = 128 + (rand() - 0.5) * contrast;
    ctx.fillStyle = `rgb(${streak},${streak},${streak})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 14 + rand() * 68;
    const v = 100 + rand() * 65;
    ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
    ctx.fillRect(x, y, len, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createPolymerStippleMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    for (let x = 0; x < 128; x += 6) {
      const offset = (y / 6) % 2 === 0 ? 0 : 3;
      ctx.fillStyle = '#b6b6b6';
      ctx.beginPath();
      ctx.moveTo(x + offset + 3, y);
      ctx.lineTo(x + offset + 6, y + 3);
      ctx.lineTo(x + offset + 3, y + 6);
      ctx.lineTo(x + offset, y + 3);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createCarbonWeaveMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151920';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#28313e' : '#1c232d';
      ctx.fillRect(x + 1, y + 1, 6, 3);
      ctx.fillStyle = alt ? '#1b222c' : '#2d3746';
      ctx.fillRect(x + 1, y + 4, 6, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getWeaponPalette(): WeaponPBRPalette {
  if (cachedPalette) return cachedPalette;

  const brushed = createBrushedMetalMap(1337, 32);
  const fineGrain = createBrushedMetalMap(7711, 18);
  const stipple = createPolymerStippleMap();
  const carbonMap = createCarbonWeaveMap();

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2dc,
    metalness: 0.88,
    roughness: 0.88,
  });
  const matteReceiverMat = new THREE.MeshStandardMaterial({
    color: 0x8a94a0,
    metalness: 0.84,
    roughness: 0.96,
  });
  // Bind shared photographic Megascans gunmetal_brushed (albedo + normal + roughness)
  // Roughness multiplier 0.88/0.96 pairs with roughnessMap (0.24-0.46) for realistic CNC steel sheen
  applyPBRTextureSetToMaterial(gunmetalMat, 'gunmetal_brushed', 2, 2, 0.56, {
    applyAlbedo: true,
    metalness: 0.88,
    roughness: 0.88,
    envMapIntensity: 1.28,
  });
  applyPBRTextureSetToMaterial(matteReceiverMat, 'gunmetal_brushed', 2, 2, 0.48, {
    applyAlbedo: true,
    metalness: 0.84,
    roughness: 0.96,
    envMapIntensity: 1.12,
  });

  cachedPalette = {
    gunmetal: gunmetalMat,
    matteReceiver: matteReceiverMat,
    polymer: new THREE.MeshStandardMaterial({
      color: 0x161b22,
      metalness: 0.12,
      roughness: 0.72,
      bumpMap: stipple,
      bumpScale: 0.008,
    }),
    fde: new THREE.MeshStandardMaterial({
      color: 0xb99869,
      metalness: 0.28,
      roughness: 0.42,
      bumpMap: fineGrain,
      bumpScale: 0.0035,
    }),
    odGreen: new THREE.MeshStandardMaterial({
      color: 0x465c40,
      metalness: 0.22,
      roughness: 0.5,
      bumpMap: fineGrain,
      bumpScale: 0.004,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      metalness: 0.96,
      roughness: 0.14,
      bumpMap: brushed,
      bumpScale: 0.002,
    }),
    goldBolt: new THREE.MeshStandardMaterial({
      color: 0xf4be44,
      metalness: 0.92,
      roughness: 0.18,
      bumpMap: brushed,
      bumpScale: 0.002,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xeab949,
      metalness: 0.92,
      roughness: 0.2,
    }),
    carbon: new THREE.MeshStandardMaterial({
      map: carbonMap,
      color: 0xb8c5d6,
      metalness: 0.48,
      roughness: 0.34,
      bumpMap: carbonMap,
      bumpScale: 0.004,
    }),
    ivoryPearl: new THREE.MeshStandardMaterial({
      color: 0xf2ead8,
      metalness: 0.62,
      roughness: 0.24,
      bumpMap: fineGrain,
      bumpScale: 0.0025,
    }),
    opticGlassCyan: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0e7490,
      emissiveIntensity: 0.95,
      metalness: 0.45,
      roughness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
    opticGlassEmerald: new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x047857,
      emissiveIntensity: 0.95,
      metalness: 0.45,
      roughness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
    opticGlassAmber: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.95,
      metalness: 0.45,
      roughness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
    gloveFabric: new THREE.MeshStandardMaterial({
      color: 0x1f262f,
      metalness: 0.1,
      roughness: 0.84,
      bumpMap: stipple,
      bumpScale: 0.005,
    }),
    gloveArmor: new THREE.MeshStandardMaterial({
      color: 0x384350,
      metalness: 0.55,
      roughness: 0.4,
    }),
    sleeveCamo: new THREE.MeshStandardMaterial({
      color: 0x2a333e,
      metalness: 0.08,
      roughness: 0.86,
      bumpMap: fineGrain,
      bumpScale: 0.005,
    }),
    railGlow: new THREE.MeshStandardMaterial({
      color: 0x7df3ff,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.5,
      metalness: 0.2,
      roughness: 0.14,
    }),
    copperCoil: new THREE.MeshStandardMaterial({
      color: 0xd97f3e,
      metalness: 0.9,
      roughness: 0.24,
    }),
    emberGlow: new THREE.MeshStandardMaterial({
      color: 0xff8a2b,
      emissive: 0xf97316,
      emissiveIntensity: 1.75,
      metalness: 0.22,
      roughness: 0.22,
    }),
    sonicCyan: new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.9,
      metalness: 0.25,
      roughness: 0.16,
    }),
  };

  fineGrain.userData.__sharedResource = true;
  stipple.userData.__sharedResource = true;
  carbonMap.userData.__sharedResource = true;
  for (const mat of Object.values(cachedPalette)) {
    mat.userData.__sharedResource = true;
  }

  return cachedPalette;
}

/**
 * Helper: Build a machined Picatinny top rail along -Z (barrel points toward -Z).
 */
function addPicatinnyRail(
  parent: THREE.Group,
  zStart: number,
  zEnd: number,
  yTop: number,
  width: number,
  mat: THREE.Material
) {
  const len = Math.abs(zEnd - zStart);
  const zMid = (zStart + zEnd) / 2;
  const base = new THREE.Mesh(new RoundedBoxGeometry(width * 0.78, 0.011, len, 2, 0.002), mat);
  base.position.set(0, yTop + 0.005, zMid);
  parent.add(base);

  const step = 0.022;
  const count = Math.max(2, Math.floor(len / step));
  const toothGeo = new RoundedBoxGeometry(width, 0.009, 0.012, 1, 0.0015);
  for (let i = 0; i < count; i++) {
    const z = Math.max(zStart, zEnd) - (i + 0.5) * (len / count);
    const tooth = new THREE.Mesh(toothGeo, mat);
    tooth.position.set(0, yTop + 0.013, z);
    parent.add(tooth);
  }
}

/**
 * Helper: Ergonomic sculpted angled pistol grip + trigger guard + trigger.
 */
function addPistolGrip(
  parent: THREE.Group,
  zPos: number,
  yTop: number,
  pal: WeaponPBRPalette,
  gripMat?: THREE.Material
) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.055, 0);
  shape.lineTo(0.088, -0.145);
  shape.lineTo(0.036, -0.152);
  shape.quadraticCurveTo(0.014, -0.09, 0.008, -0.038);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  geo.center();
  // Rotate so X->Z (facing rear +Z)
  geo.rotateY(-Math.PI / 2);

  const grip = new THREE.Mesh(geo, gripMat || pal.polymer);
  grip.position.set(0, yTop - 0.072, zPos + 0.026);
  parent.add(grip);

  // Trigger guard loop
  const guardBottom = new THREE.Mesh(
    new RoundedBoxGeometry(0.018, 0.008, 0.078, 2, 0.002),
    pal.matteReceiver
  );
  guardBottom.position.set(0, yTop - 0.052, zPos - 0.035);
  parent.add(guardBottom);

  const guardFront = new THREE.Mesh(
    new RoundedBoxGeometry(0.018, 0.048, 0.008, 2, 0.002),
    pal.matteReceiver
  );
  guardFront.position.set(0, yTop - 0.028, zPos - 0.072);
  guardFront.rotation.x = 0.22;
  parent.add(guardFront);

  // Curved steel trigger
  const trigger = new THREE.Mesh(new RoundedBoxGeometry(0.007, 0.034, 0.008, 2, 0.002), pal.chrome);
  trigger.position.set(0, yTop - 0.024, zPos - 0.025);
  trigger.rotation.x = 0.34;
  parent.add(trigger);
}

/**
 * Helper: Curved 30-round 30-round tactical rifle magazine via ExtrudeGeometry.
 */
function addCurvedMagazine(
  magGroup: THREE.Group,
  yTop: number,
  zPos: number,
  length: number,
  curveBack: number,
  thickness: number,
  mat: THREE.Material,
  accentMat: THREE.Material
) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.038, 0);
  shape.lineTo(0.038, 0);
  shape.quadraticCurveTo(0.036 + curveBack * 0.4, -length * 0.55, 0.034 + curveBack, -length);
  shape.lineTo(-0.042 + curveBack, -length - 0.012);
  shape.quadraticCurveTo(-0.04 + curveBack * 0.4, -length * 0.55, -0.038, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.003,
    bevelThickness: 0.003,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-thickness / 2, 0, 0);

  const mag = new THREE.Mesh(geo, mat);
  mag.position.set(0, yTop, zPos);
  magGroup.add(mag);

  // Baseplate bumper
  const basePlate = new THREE.Mesh(
    new RoundedBoxGeometry(thickness + 0.012, 0.018, 0.088, 2, 0.003),
    accentMat
  );
  basePlate.position.set(0, yTop - length - 0.01, zPos - curveBack);
  basePlate.rotation.x = -0.14;
  magGroup.add(basePlate);
}

/**
 * Helper: Lathe fluted tactical barrel + suppressor or ported muzzle brake.
 */
function addBarrelAndMuzzle(
  parent: THREE.Group,
  zStart: number,
  barrelLen: number,
  yCenter: number,
  radius: number,
  muzzleType: 'flashhider' | 'suppressor' | 'tankbrake' | 'sniperbrake',
  pal: WeaponPBRPalette
): THREE.Object3D {
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.12, barrelLen, 20),
    pal.gunmetal
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, yCenter, zStart - barrelLen / 2);
  parent.add(barrel);

  // Gas block ring
  const gasBlock = new THREE.Mesh(
    new RoundedBoxGeometry(radius * 2.5, radius * 2.9, 0.038, 2, 0.003),
    pal.matteReceiver
  );
  gasBlock.position.set(0, yCenter + 0.006, zStart - barrelLen * 0.52);
  parent.add(gasBlock);

  const zTip = zStart - barrelLen;
  let finalTipZ = zTip;

  if (muzzleType === 'flashhider') {
    const fh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.38, radius * 1.32, 0.068, 12),
      pal.matteReceiver
    );
    fh.rotation.x = Math.PI / 2;
    fh.position.set(0, yCenter, zTip - 0.032);
    parent.add(fh);
    // Bore hole
    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, 0.012, 12),
      pal.polymer
    );
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, yCenter, zTip - 0.064);
    parent.add(bore);
    finalTipZ = zTip - 0.07;
  } else if (muzzleType === 'suppressor') {
    const supLen = 0.21;
    const pts = [
      new THREE.Vector2(radius * 1.25, 0),
      new THREE.Vector2(radius * 2.15, 0.015),
      new THREE.Vector2(radius * 2.15, supLen - 0.012),
      new THREE.Vector2(radius * 1.75, supLen),
      new THREE.Vector2(radius * 0.72, supLen),
    ];
    const supGeo = new THREE.LatheGeometry(pts, 24);
    supGeo.rotateX(-Math.PI / 2);
    const sup = new THREE.Mesh(supGeo, pal.matteReceiver);
    sup.position.set(0, yCenter, zTip);
    parent.add(sup);

    // Machined suppressor heat rings
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 2.18, 0.003, 8, 24),
        pal.gunmetal
      );
      ring.position.set(0, yCenter, zTip - 0.045 - i * 0.038);
      parent.add(ring);
    }
    finalTipZ = zTip - supLen - 0.01;
  } else if (muzzleType === 'tankbrake' || muzzleType === 'sniperbrake') {
    const brakeLen = muzzleType === 'sniperbrake' ? 0.115 : 0.085;
    const chambers = muzzleType === 'sniperbrake' ? 3 : 2;
    const brakeBody = new THREE.Mesh(
      new RoundedBoxGeometry(radius * 3.1, radius * 2.35, brakeLen, 2, 0.004),
      pal.matteReceiver
    );
    brakeBody.position.set(0, yCenter, zTip - brakeLen / 2);
    parent.add(brakeBody);

    for (let i = 0; i < chambers; i++) {
      const port = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 3.22, radius * 1.35, 0.016),
        pal.polymer
      );
      port.position.set(0, yCenter, zTip - 0.024 - i * 0.028);
      parent.add(port);
    }
    finalTipZ = zTip - brakeLen - 0.01;
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, yCenter, finalTipZ);
  parent.add(muzzlePoint);
  return muzzlePoint;
}

/**
 * Helper: Side-mounted PEQ-15 Tactical Laser Designator module.
 */
function addLaserModule(
  parent: THREE.Group,
  xSide: number,
  yPos: number,
  zPos: number,
  accentHex: number,
  pal: WeaponPBRPalette
): THREE.Object3D {
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.026, 0.085, 2, 0.004), pal.polymer);
  box.position.set(xSide, yPos, zPos);
  parent.add(box);

  const emitterMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.5,
  });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 12), emitterMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(xSide + (xSide > 0 ? 0.006 : -0.006), yPos, zPos - 0.044);
  parent.add(lens);

  const laserOrigin = new THREE.Object3D();
  laserOrigin.position.set(xSide + (xSide > 0 ? 0.006 : -0.006), yPos, zPos - 0.05);
  parent.add(laserOrigin);
  return laserOrigin;
}

/**
 * Helper: Holographic Reflex Sight with glowing floating reticle dot.
 */
function addHoloOptic(
  parent: THREE.Group,
  yMount: number,
  zPos: number,
  reticleColor: number,
  pal: WeaponPBRPalette,
  glassMat?: THREE.Material
): THREE.Mesh {
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.018, 0.095, 2, 0.003), pal.matteReceiver);
  base.position.set(0, yMount + 0.012, zPos);
  parent.add(base);

  // Protective arched aluminum hood (left wall, right wall, top cap)
  const wallL = new THREE.Mesh(new RoundedBoxGeometry(0.007, 0.044, 0.058, 2, 0.002), pal.gunmetal);
  wallL.position.set(-0.021, yMount + 0.041, zPos + 0.006);
  parent.add(wallL);

  const wallR = wallL.clone();
  wallR.position.x = 0.021;
  parent.add(wallR);

  const hoodTop = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.007, 0.06, 2, 0.002), pal.gunmetal);
  hoodTop.position.set(0, yMount + 0.062, zPos + 0.006);
  parent.add(hoodTop);

  // Front battery housing
  const battery = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.026, 0.038, 2, 0.004), pal.polymer);
  battery.position.set(0, yMount + 0.027, zPos - 0.035);
  parent.add(battery);

  // Coated reflex glass lens
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.036), glassMat || pal.opticGlassCyan);
  glass.position.set(0, yMount + 0.041, zPos + 0.006);
  parent.add(glass);

  // Glowing holographic reticle ring + center dot
  const reticleMat = new THREE.MeshBasicMaterial({
    color: reticleColor,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.0045, 0.0062, 24), reticleMat);
  ring.position.set(0, yMount + 0.041, zPos + 0.008);
  parent.add(ring);

  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0018, 16), reticleMat);
  dot.position.set(0, yMount + 0.041, zPos + 0.009);
  parent.add(dot);

  return ring;
}

/**
 * Helper: High-detail Lathed Variable / Sniper Tactical Scope (ACOG / LPVO / 12x Sniper).
 */
function addTacticalScope(
  parent: THREE.Group,
  yMount: number,
  zPos: number,
  length: number,
  objectiveRadius: number,
  lensMat: THREE.Material,
  reticleColor: number,
  pal: WeaponPBRPalette
): THREE.Mesh {
  const half = length / 2;
  const tubeR = objectiveRadius * 0.62;
  const pts = [
    new THREE.Vector2(objectiveRadius * 0.82, 0),
    new THREE.Vector2(objectiveRadius * 0.88, length * 0.18),
    new THREE.Vector2(tubeR, length * 0.28),
    new THREE.Vector2(tubeR, length * 0.66),
    new THREE.Vector2(objectiveRadius, length * 0.8),
    new THREE.Vector2(objectiveRadius, length),
    new THREE.Vector2(objectiveRadius * 0.88, length),
  ];
  const scopeGeo = new THREE.LatheGeometry(pts, 24);
  scopeGeo.rotateX(-Math.PI / 2);
  scopeGeo.translate(0, 0, half);

  const scopeY = yMount + objectiveRadius + 0.022;
  const body = new THREE.Mesh(scopeGeo, pal.matteReceiver);
  body.position.set(0, scopeY, zPos);
  parent.add(body);

  // Dual scope mounting rings
  for (const offset of [-length * 0.14, length * 0.16]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(tubeR + 0.004, 0.0055, 10, 22),
      pal.gunmetal
    );
    ring.position.set(0, scopeY, zPos + offset);
    parent.add(ring);

    const riser = new THREE.Mesh(
      new RoundedBoxGeometry(0.026, objectiveRadius + 0.022, 0.022, 2, 0.003),
      pal.gunmetal
    );
    riser.position.set(0, yMount + (objectiveRadius + 0.022) / 2, zPos + offset);
    parent.add(riser);
  }

  // Elevation & windage micrometer turrets
  const topTurret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.013, 0.024, 16),
    pal.gunmetal
  );
  topTurret.position.set(0, scopeY + tubeR + 0.011, zPos);
  parent.add(topTurret);

  const sideTurret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.012, 0.022, 16),
    pal.gunmetal
  );
  sideTurret.rotation.z = Math.PI / 2;
  sideTurret.position.set(tubeR + 0.01, scopeY, zPos);
  parent.add(sideTurret);

  // Front & rear coated optical lenses
  const rearLens = new THREE.Mesh(new THREE.CircleGeometry(objectiveRadius * 0.78, 20), lensMat);
  rearLens.position.set(0, scopeY, zPos + half + 0.002);
  parent.add(rearLens);

  const frontLens = new THREE.Mesh(new THREE.CircleGeometry(objectiveRadius * 0.85, 20), lensMat);
  frontLens.rotation.y = Math.PI;
  frontLens.position.set(0, scopeY, zPos - half - 0.002);
  parent.add(frontLens);

  // Glowing crosshair dot inside rear ocular lens
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.003, 0.005, 16),
    new THREE.MeshBasicMaterial({ color: reticleColor, side: THREE.DoubleSide })
  );
  reticle.position.set(0, scopeY, zPos + half + 0.004);
  parent.add(reticle);

  return reticle;
}

/**
 * Helper: Sculpted Tactical Operator Gloved Hands gripping pistol grip & handguard.
 * Hidden automatically during 360° Armory Gunsmith inspection.
 */
function buildOperatorHands(
  pal: WeaponPBRPalette,
  gripZ: number,
  supportZ: number,
  supportY: number
): THREE.Group {
  const hands = new THREE.Group();

  // Right firing hand + armored knuckle guard + tactical forearm sleeve
  const rPalm = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.088, 0.074, 3, 0.014), pal.gloveFabric);
  rPalm.position.set(0.008, -0.105, gripZ + 0.032);
  rPalm.rotation.x = 0.25;
  hands.add(rPalm);

  const rKnuckle = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.026, 0.028, 2, 0.008), pal.gloveArmor);
  rKnuckle.position.set(0.012, -0.076, gripZ + 0.004);
  hands.add(rKnuckle);

  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.34, 14), pal.sleeveCamo);
  rArm.rotation.x = Math.PI / 2 - 0.28;
  rArm.rotation.z = -0.16;
  rArm.position.set(0.065, -0.185, gripZ + 0.2);
  hands.add(rArm);

  // Left support hand gripping handguard/foregrip + left tactical forearm sleeve
  const lPalm = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.066, 0.095, 3, 0.014), pal.gloveFabric);
  lPalm.position.set(-0.018, supportY - 0.042, supportZ);
  lPalm.rotation.z = 0.28;
  hands.add(lPalm);

  const lThumb = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.024, 0.062, 2, 0.008), pal.gloveArmor);
  lThumb.position.set(-0.042, supportY + 0.006, supportZ - 0.01);
  lThumb.rotation.y = 0.32;
  hands.add(lThumb);

  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.42, 14), pal.sleeveCamo);
  lArm.rotation.x = Math.PI / 2 - 0.36;
  lArm.rotation.z = 0.48;
  lArm.position.set(-0.185, supportY - 0.165, supportZ + 0.19);
  hands.add(lArm);

  return hands;
}

function normalizeWeaponArchetype(idOrArchetype: string): string {
  const key = (idOrArchetype || '').trim().toLowerCase();
  if (key === 'wp-basic' || key === 'm4a1' || key === 'ar-car15' || key === 'dmr-mini14') return 'm4a1';
  if (key === 'wp-mp5' || key === 'mp5' || key === 'smg-uzi') return 'mp5';
  if (key === 'wp-vector' || key === 'vector_pulse' || key === 'vector' || key === 'smg-mp7') return 'vector_pulse';
  if (key === 'wp-iron' || key === 'hk416') return 'hk416';
  if (key === 'wp-m870' || key === 'm870_dragon' || key === 'm870' || key === 'sg-m1014') return 'm870_dragon';
  if (key === 'wp-scar' || key === 'scarh' || key === 'scar' || key === 'dmr-sr25') return 'scarh';
  if (key === 'wp-k437' || key === 'k437_blade' || key === 'k437') return 'k437_blade';
  if (key === 'wp-diamond' || key === 'awm' || key === 'snp-m700' || key === 'snp-r93') return 'awm';
  if (key === 'wp-railgun' || key === 'railgun') return 'railgun';
  if (
    key === 'ak_pattern' ||
    key === 'ar-akm' ||
    key === 'ar-asval' ||
    key === 'sg-s12k' ||
    key === 'dmr-sks' ||
    key === 'dmr-vss'
  ) {
    return 'ak_pattern';
  }
  if (key === 'bullpup' || key === 'ar-qbz95' || key === 'ar-aug' || key === 'smg-p90') return 'bullpup';
  if (key === 'lmg_belt' || key === 'lmg-m249' || key === 'lmg-qjb201' || key === 'lmg-pkm') return 'lmg_belt';
  if (key === 'pistol_heavy' || key === 'pst-g18' || key === 'pst-93r' || key === 'pst-deagle') return 'pistol_heavy';
  if (key === 'tactical_bow' || key === 'spc-bow') return 'tactical_bow';
  return key;
}

/**
 * Build a high-detail PBR 3D weapon model for any of the 32 Apex Lexicon tactical firearms across
 * 14 distinct 3D weapon silhouettes (`m4a1`, `mp5`, `vector_pulse`, `hk416`, `m870_dragon`,
 * `scarh`, `k437_blade`, `awm`, `railgun`, `ak_pattern`, `bullpup`, `lmg_belt`,
 * `pistol_heavy`, `tactical_bow`).
 * Coordinate convention: barrel points toward -Z, top is +Y, ejection port on +X right side.
 */
export function buildTacticalWeapon3D(
  archetypeInput: WeaponArchetype3D | string,
  skinIdOrAccent?: string | number,
  accentHexInput?: number
): BuiltWeapon3D {
  const archetype = normalizeWeaponArchetype(archetypeInput);
  const skinId = typeof skinIdOrAccent === 'string' ? skinIdOrAccent : undefined;
  const accentHex =
    typeof accentHexInput === 'number'
      ? accentHexInput
      : typeof skinIdOrAccent === 'number'
        ? skinIdOrAccent
        : undefined;

  const pal = getWeaponPalette();
  const customAccentMat =
    accentHex !== undefined
      ? new THREE.MeshStandardMaterial({
          color: accentHex,
          metalness: 0.52,
          roughness: 0.34,
        })
      : undefined;
  const customGlowMat =
    accentHex !== undefined
      ? new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 1.85,
          metalness: 0.25,
          roughness: 0.16,
        })
      : undefined;

  const root = new THREE.Group();
  const boltGroup = new THREE.Group();
  const magGroup = new THREE.Group();
  const railCoils: THREE.Mesh[] = [];

  root.add(boltGroup);
  root.add(magGroup);

  let muzzlePoint: THREE.Object3D = new THREE.Object3D();
  let ejectPoint: THREE.Object3D = new THREE.Object3D();
  let laserOrigin: THREE.Object3D = new THREE.Object3D();
  let reticleGlow: THREE.Mesh | undefined;
  let boltHandle: THREE.Object3D | undefined;
  let gripZ = 0.14;
  let supportZ = -0.26;
  let supportY = 0.0;
  let hipOffset = new THREE.Vector3(0.24, -0.22, -0.52);
  let adsOffset = new THREE.Vector3(0.0, -0.105, -0.36);

  if (archetype === 'm4a1') {
    // Upper & lower forged AR-15 receivers
    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.054, 0.27, 3, 0.006), pal.matteReceiver);
    upper.position.set(0, 0.025, 0.02);
    root.add(upper);

    const lower = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.046, 0.21, 3, 0.005), pal.gunmetal);
    lower.position.set(0, -0.022, 0.01);
    root.add(lower);

    // Flared magwell
    const magwell = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.042, 0.088, 2, 0.004), pal.matteReceiver);
    magwell.position.set(0, -0.042, -0.068);
    root.add(magwell);

    // Quad-rail RIS handguard + dual-tone FDE tactical rail covers!
    const handguard = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.056, 0.29, 3, 0.006), pal.gunmetal);
    handguard.position.set(0, 0.024, -0.26);
    root.add(handguard);

    for (const side of [-1, 1]) {
      const railCover = new THREE.Mesh(new RoundedBoxGeometry(0.007, 0.026, 0.185, 2, 0.002), pal.fde);
      railCover.position.set(side * 0.032, 0.024, -0.25);
      root.add(railCover);
    }

    // Cooling vents along handguard top-flanks
    for (let i = 0; i < 6; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.009, 0.022), pal.polymer);
      vent.position.set(0, 0.042, -0.15 - i * 0.042);
      root.add(vent);
    }

    // Angled tactical foregrip
    const afg = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.044, 0.11, 2, 0.006), pal.polymer);
    afg.position.set(0, -0.02, -0.27);
    afg.rotation.x = 0.2;
    root.add(afg);

    // Full-length top Picatinny rail
    addPicatinnyRail(root, 0.145, -0.395, 0.052, 0.026, pal.matteReceiver);

    // Buffer tube + dual-tone crane buttstock
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 16), pal.gunmetal);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.022, 0.27);
    root.add(bufferTube);

    const stockBody = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.11, 0.18, 3, 0.008), pal.polymer);
    stockBody.position.set(0, -0.015, 0.34);
    root.add(stockBody);

    const stockCheek = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.028, 0.13, 2, 0.005), pal.fde);
    stockCheek.position.set(0, 0.034, 0.335);
    root.add(stockCheek);

    // Animated steel bolt carrier + ejection port
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.022, 0.088, 2, 0.002), pal.chrome);
    bolt.position.set(0.024, 0.028, 0.01);
    boltGroup.add(bolt);

    ejectPoint.position.set(0.036, 0.03, 0.01);
    root.add(ejectPoint);

    addPistolGrip(root, 0.09, -0.036, pal);
    addCurvedMagazine(magGroup, -0.055, -0.068, 0.19, 0.036, 0.028, pal.gunmetal, pal.fde);
    muzzlePoint = addBarrelAndMuzzle(root, -0.4, 0.21, 0.026, 0.012, 'flashhider', pal);
    laserOrigin = addLaserModule(root, 0.038, 0.024, -0.32, 0x2dd48a, pal);
    // Glowing green reflex optic lens
    reticleGlow = addHoloOptic(root, 0.068, -0.02, 0x2dd48a, pal, pal.opticGlassEmerald);

    gripZ = 0.09;
    supportZ = -0.27;
    supportY = -0.01;
    adsOffset = new THREE.Vector3(0, -0.109, -0.34);
  } else if (archetype === 'mp5') {
    // MP-5S tubular receiver + vented integral suppressor
    const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 20), pal.matteReceiver);
    upperTube.rotation.x = Math.PI / 2;
    upperTube.position.set(0, 0.026, -0.04);
    root.add(upperTube);

    const lowerRec = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.05, 0.25, 3, 0.006), pal.polymer);
    lowerRec.position.set(0, -0.016, 0.015);
    root.add(lowerRec);

    // Iconic ribbed rubber integral suppressor shroud + machined gas vent ports
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.24, 22), pal.polymer);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.02, -0.26);
    root.add(shroud);
    for (let i = 0; i < 8; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0028, 8, 22), pal.gunmetal);
      rib.position.set(0, 0.02, -0.16 - i * 0.026);
      root.add(rib);
    }
    for (let i = 0; i < 4; i++) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.007, 0.016), pal.chrome);
      port.position.set(0, 0.028, -0.19 - i * 0.048);
      root.add(port);
    }

    // Integral suppressor extension muzzle
    muzzlePoint = addBarrelAndMuzzle(root, -0.36, 0.05, 0.02, 0.014, 'suppressor', pal);

    // Telescoping twin-rail MP5 stock
    for (const sx of [-0.022, 0.022]) {
      const railBar = new THREE.Mesh(new RoundedBoxGeometry(0.008, 0.012, 0.22, 2, 0.002), pal.gunmetal);
      railBar.position.set(sx, 0.015, 0.23);
      root.add(railBar);
    }
    const buttCap = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.1, 0.028, 2, 0.006), pal.polymer);
    buttCap.position.set(0, -0.008, 0.34);
    root.add(buttCap);

    // Claw rail + micro red-dot halo optic
    addPicatinnyRail(root, 0.08, -0.11, 0.048, 0.022, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.064, -0.015, 0xf43f5e, pal, pal.opticGlassCyan);

    // Animated HK bolt
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.018, 0.072, 2, 0.002), pal.chrome);
    bolt.position.set(0.022, 0.026, -0.01);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.032, 0.028, -0.01);
    root.add(ejectPoint);

    addPistolGrip(root, 0.095, -0.035, pal);
    // Signature curved slender 9mm banana magazine
    addCurvedMagazine(magGroup, -0.042, -0.085, 0.21, 0.055, 0.021, pal.matteReceiver, pal.gunmetal);
    laserOrigin = addLaserModule(root, 0.034, 0.02, -0.31, 0x38bdf8, pal);

    gripZ = 0.095;
    supportZ = -0.25;
    supportY = 0.012;
    hipOffset = new THREE.Vector3(0.22, -0.21, -0.49);
    adsOffset = new THREE.Vector3(0, -0.105, -0.32);
  } else if (archetype === 'vector_pulse') {
    // V-45 · 声波脉冲冲锋枪: angled downward-recoil body + 6 live cyan acoustic equalizer bars!
    const superVShape = new THREE.Shape();
    // Side silhouette: negative X -> -Z forward, positive X -> +Z rear
    superVShape.moveTo(-0.29, 0.058);
    superVShape.lineTo(0.14, 0.058);
    superVShape.lineTo(0.14, -0.038);
    superVShape.lineTo(0.04, -0.042);
    superVShape.lineTo(-0.04, -0.112); // Iconic Super-V angled downward recoil housing!
    superVShape.lineTo(-0.21, -0.118);
    superVShape.lineTo(-0.29, -0.012);
    superVShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(superVShape, {
      depth: 0.054,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.005,
      bevelThickness: 0.005,
    });
    bodyGeo.rotateY(-Math.PI / 2);
    bodyGeo.translate(0.027, 0, 0);
    const chassis = new THREE.Mesh(bodyGeo, pal.carbon);
    root.add(chassis);

    // Metallic upper shroud cap + recessed acoustic chamber rail
    const upperCap = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.026, 0.42, 2, 0.004), pal.matteReceiver);
    upperCap.position.set(0, 0.052, -0.075);
    root.add(upperCap);

    // 6 Glowing Cyan Side-Mounted Acoustic Equalizer Bars (pulsing dynamically in animateWeaponCosmetics3D!)
    const sonicBars: THREE.Mesh[] = [];
    const barGeo = new THREE.BoxGeometry(0.068, 0.034, 0.015);
    barGeo.translate(0, 0.017, 0); // Anchor at bottom so scale.y pulses cleanly upward!
    for (let i = 0; i < 6; i++) {
      const barMat = pal.sonicCyan.clone();
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(0, -0.022, -0.055 - i * 0.036);
      bar.userData.__preserveGlow = true;
      root.add(bar);
      sonicBars.push(bar);
    }
    root.userData.sonicBars = sonicBars;

    // Compact ribbed square-profile acoustic suppressor shroud
    const supShroud = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.046, 0.19, 2, 0.008), pal.matteReceiver);
    supShroud.position.set(0, -0.004, -0.375);
    root.add(supShroud);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.016), pal.gunmetal);
      rib.position.set(0, -0.004, -0.315 - i * 0.038);
      root.add(rib);
    }
    muzzlePoint.position.set(0, -0.004, -0.48);
    root.add(muzzlePoint);

    // Angled extended 33-round Vector SMG magazine feeding forward from Super-V magwell
    const extMag = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.21, 0.044, 2, 0.004), pal.polymer);
    extMag.position.set(0, -0.175, -0.145);
    extMag.rotation.x = -0.36;
    magGroup.add(extMag);
    const magGlow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.01), pal.sonicCyan);
    magGlow.position.set(0, -0.17, -0.145);
    magGlow.rotation.x = -0.36;
    magGlow.userData.__preserveGlow = true;
    magGroup.add(magGlow);

    // Compact folding skeletonized Vector stock
    const stockTop = new THREE.Mesh(new RoundedBoxGeometry(0.028, 0.018, 0.21, 2, 0.004), pal.gunmetal);
    stockTop.position.set(0, 0.032, 0.245);
    root.add(stockTop);
    const stockBot = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.014, 0.21, 2, 0.003), pal.gunmetal);
    stockBot.position.set(0, -0.032, 0.245);
    stockBot.rotation.x = 0.14;
    root.add(stockBot);
    const buttPad = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.102, 0.026, 2, 0.006), pal.polymer);
    buttPad.position.set(0, -0.006, 0.355);
    root.add(buttPad);

    // Reciprocating micro charging slider + ejection port
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.02, 0.068, 2, 0.002), pal.chrome);
    bolt.position.set(0.028, 0.03, -0.02);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.04, 0.03, -0.02);
    root.add(ejectPoint);

    addPicatinnyRail(root, 0.13, -0.28, 0.065, 0.026, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.079, -0.03, 0x22d3ee, pal, pal.opticGlassCyan);
    addPistolGrip(root, 0.095, -0.038, pal, pal.carbon);
    laserOrigin = addLaserModule(root, 0.036, 0.034, -0.24, 0x22d3ee, pal);

    gripZ = 0.095;
    supportZ = -0.22;
    supportY = -0.055;
    hipOffset = new THREE.Vector3(0.21, -0.21, -0.47);
    adsOffset = new THREE.Vector3(0, -0.118, -0.32);
  } else if (archetype === 'hk416') {
    // Elevated K-416 monolithic billet receiver
    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.06, 0.28, 3, 0.006), pal.matteReceiver);
    upper.position.set(0, 0.028, 0.015);
    root.add(upper);

    const lower = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.048, 0.22, 3, 0.006), pal.carbon);
    lower.position.set(0, -0.022, 0.01);
    root.add(lower);

    // M-LOK sleek handguard with cyan ghost trim
    const handguard = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.058, 0.31, 3, 0.008), pal.matteReceiver);
    handguard.position.set(0, 0.026, -0.275);
    root.add(handguard);

    for (let i = 0; i < 5; i++) {
      const mlok = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.01, 0.034, 1, 0.002), pal.polymer);
      mlok.position.set(0, 0.026, -0.165 - i * 0.052);
      root.add(mlok);
    }

    // Subtle glowing tactical side accent bar
    const accentTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.057, 0.004, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.5 })
    );
    accentTrim.position.set(0, 0.044, -0.24);
    accentTrim.userData.__preserveGlow = true;
    root.add(accentTrim);

    // Ergonomic angled tactical foregrip
    const afg = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.046, 0.12, 2, 0.006), pal.polymer);
    afg.position.set(0, -0.022, -0.275);
    afg.rotation.x = 0.24;
    root.add(afg);

    addPicatinnyRail(root, 0.15, -0.42, 0.058, 0.026, pal.gunmetal);

    // Top-mounted PEQ-15 tactical laser box with glowing emerald emitter!
    const topPeq = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.024, 0.088, 2, 0.004), pal.fde);
    topPeq.position.set(0, 0.082, -0.34);
    root.add(topPeq);
    const peqEmerald = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 10),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.6 })
    );
    peqEmerald.rotation.x = Math.PI / 2;
    peqEmerald.position.set(0.011, 0.082, -0.386);
    peqEmerald.userData.__preserveGlow = true;
    root.add(peqEmerald);

    // K-416 sloped tactical stock
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.23, 16), pal.gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.024, 0.265);
    root.add(tube);

    const stock = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.115, 0.19, 3, 0.01), pal.carbon);
    stock.position.set(0, -0.012, 0.34);
    root.add(stock);

    // Gold TiN-coated match bolt carrier!
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.013, 0.024, 0.092, 2, 0.002), pal.goldBolt);
    bolt.position.set(0.025, 0.03, 0.005);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.038, 0.032, 0.005);
    root.add(ejectPoint);

    addPistolGrip(root, 0.095, -0.038, pal);
    addCurvedMagazine(magGroup, -0.054, -0.068, 0.195, 0.036, 0.03, pal.polymer, pal.gunmetal);
    // Brass witness stripe on magazine
    const witness = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.075, 0.012), pal.brass);
    witness.position.set(0, -0.14, -0.078);
    magGroup.add(witness);

    muzzlePoint = addBarrelAndMuzzle(root, -0.42, 0.12, 0.028, 0.012, 'suppressor', pal);
    laserOrigin = new THREE.Object3D();
    laserOrigin.position.set(0.011, 0.082, -0.392);
    root.add(laserOrigin);
    reticleGlow = addTacticalScope(root, 0.072, -0.02, 0.17, 0.026, pal.opticGlassCyan, 0x38bdf8, pal);

    gripZ = 0.095;
    supportZ = -0.27;
    supportY = -0.02;
    adsOffset = new THREE.Vector3(0, -0.12, -0.32);
  } else if (archetype === 'm870_dragon') {
    // SG-870 · 龙息词阵霰弹枪: Chunky breacher shotgun + heat-shield + pump forend + 4 glowing ember shells!
    const receiver = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.078, 0.28, 3, 0.008), pal.matteReceiver);
    receiver.position.set(0, 0.012, 0.01);
    root.add(receiver);

    // Heavy 12-gauge upper barrel + parallel underbarrel tubular magazine
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.48, 18), pal.gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.034, -0.35);
    root.add(barrel);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 16), pal.matteReceiver);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.004, -0.33);
    magGroup.add(magTube);

    // Front barrel-to-tube tactical clamp
    const clampRing = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.068, 0.026, 2, 0.004), pal.gunmetal);
    clampRing.position.set(0, 0.015, -0.49);
    root.add(clampRing);

    // Perforated steel heat-shield arching over barrel
    const heatShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.023, 0.34, 14, 1, true, -Math.PI * 0.65, Math.PI * 1.3),
      pal.carbon
    );
    heatShield.rotation.x = Math.PI / 2;
    heatShield.position.set(0, 0.036, -0.31);
    root.add(heatShield);
    for (let i = 0; i < 6; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.007, 0.018), pal.polymer);
      vent.position.set(0, 0.046, -0.175 - i * 0.05);
      root.add(vent);
    }

    // Chunky ribbed pump-action forend slide (moves on boltGroup during recoil/cycle!)
    const pumpBody = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.056, 0.19, 3, 0.01), pal.polymer);
    pumpBody.position.set(0, -0.006, -0.29);
    boltGroup.add(pumpBody);
    for (let i = 0; i < 5; i++) {
      const gripRib = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.058, 0.012, 1, 0.002), pal.gunmetal);
      gripRib.position.set(0, -0.006, -0.22 - i * 0.035);
      boltGroup.add(gripRib);
    }
    const breachBolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.026, 0.088, 2, 0.002), pal.chrome);
    breachBolt.position.set(0.028, 0.024, 0.005);
    boltGroup.add(breachBolt);
    ejectPoint.position.set(0.04, 0.024, 0.005);
    root.add(ejectPoint);

    // Side-saddle tactical rack holding 4 glowing amber-orange Dragonsbreath shells!
    const emberShells: THREE.Mesh[] = [];
    const saddlePlate = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.052, 0.145, 2, 0.002), pal.polymer);
    saddlePlate.position.set(-0.033, 0.012, 0.01);
    root.add(saddlePlate);

    const shellCasingGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.052, 12);
    const shellBrassGeo = new THREE.CylinderGeometry(0.0102, 0.0102, 0.016, 12);
    for (let i = 0; i < 4; i++) {
      const sz = -0.042 + i * 0.034;
      const shellMat = pal.emberGlow.clone();
      const shell = new THREE.Mesh(shellCasingGeo, shellMat);
      shell.position.set(-0.042, 0.018, sz);
      shell.userData.__preserveGlow = true;
      root.add(shell);
      emberShells.push(shell);

      const brassCap = new THREE.Mesh(shellBrassGeo, pal.brass);
      brassCap.position.set(-0.042, -0.012, sz);
      root.add(brassCap);
    }

    // Dragon-Tooth Breacher Muzzle Brake + inner glowing molten ember chamber!
    const breacherBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.09, 10), pal.matteReceiver);
    breacherBrake.rotation.x = Math.PI / 2;
    breacherBrake.position.set(0, 0.034, -0.625);
    root.add(breacherBrake);

    const muzzleEmber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.04, 12),
      pal.emberGlow.clone()
    );
    muzzleEmber.rotation.x = Math.PI / 2;
    muzzleEmber.position.set(0, 0.034, -0.655);
    muzzleEmber.userData.__preserveGlow = true;
    root.add(muzzleEmber);
    emberShells.push(muzzleEmber);
    root.userData.emberShells = emberShells;

    muzzlePoint.position.set(0, 0.034, -0.685);
    root.add(muzzlePoint);

    // Tactical shotgun stock + angled pistol grip
    const stockNeck = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.072, 0.14, 2, 0.008), pal.polymer);
    stockNeck.position.set(0, -0.018, 0.21);
    stockNeck.rotation.x = -0.14;
    root.add(stockNeck);
    const stockRear = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.118, 0.16, 3, 0.009), pal.carbon);
    stockRear.position.set(0, -0.028, 0.34);
    root.add(stockRear);

    addPicatinnyRail(root, 0.13, -0.13, 0.052, 0.028, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.066, -0.01, 0xf97316, pal, pal.opticGlassAmber);
    addPistolGrip(root, 0.115, -0.036, pal);
    laserOrigin = addLaserModule(root, 0.032, 0.004, -0.45, 0xf97316, pal);

    gripZ = 0.115;
    supportZ = -0.29;
    supportY = -0.015;
    hipOffset = new THREE.Vector3(0.24, -0.22, -0.52);
    adsOffset = new THREE.Vector3(0, -0.112, -0.34);
  } else if (archetype === 'scarh') {
    // SC-H heavy 7.62mm Desert FDE monolithic upper
    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.072, 0.56, 3, 0.007), pal.fde);
    upper.position.set(0, 0.034, -0.11);
    root.add(upper);

    // Lower receiver (black polymer / FDE dual-tone)
    const lower = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.048, 0.25, 3, 0.005), pal.matteReceiver);
    lower.position.set(0, -0.024, 0.015);
    root.add(lower);

    // Vent slots on SCAR upper handguard
    for (let i = 0; i < 5; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.026), pal.polymer);
      slot.position.set(0, 0.038, -0.18 - i * 0.046);
      root.add(slot);
    }

    // Side rails & bottom rail
    addPicatinnyRail(root, 0.16, -0.38, 0.07, 0.028, pal.gunmetal);

    // Iconic SC-H heavy folding tactical stock with hinged knuckle & adjustable cheek riser
    const hingeBlock = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.074, 0.028, 2, 0.004), pal.gunmetal);
    hingeBlock.position.set(0, 0.018, 0.168);
    root.add(hingeBlock);

    const stockMain = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.098, 0.25, 3, 0.01), pal.fde);
    stockMain.position.set(0, 0.006, 0.285);
    root.add(stockMain);

    const cheekRiser = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.024, 0.14, 2, 0.006), pal.fde);
    cheekRiser.position.set(0, 0.062, 0.265);
    root.add(cheekRiser);

    const buttPad = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.112, 0.028, 2, 0.006), pal.polymer);
    buttPad.position.set(0, -0.004, 0.415);
    root.add(buttPad);

    // Reciprocating side charging handle + bolt
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.024, 0.098, 2, 0.002), pal.chrome);
    bolt.position.set(0.028, 0.036, 0.005);
    boltGroup.add(bolt);

    const chKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.042, 12), pal.gunmetal);
    chKnob.rotation.z = Math.PI / 2;
    chKnob.position.set(-0.042, 0.038, -0.14);
    boltGroup.add(chKnob);

    ejectPoint.position.set(0.042, 0.038, 0.005);
    root.add(ejectPoint);

    // Straight heavy 7.62×51mm SC-H battle rifle magazine
    const heavyMag = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.185, 0.088, 2, 0.004), pal.fde);
    heavyMag.position.set(0, -0.132, -0.072);
    heavyMag.rotation.x = 0.06;
    magGroup.add(heavyMag);

    addPistolGrip(root, 0.1, -0.038, pal);
    muzzlePoint = addBarrelAndMuzzle(root, -0.39, 0.26, 0.032, 0.014, 'tankbrake', pal);
    // Machined chrome dual-chamber brake side fins
    for (const bx of [-0.025, 0.025]) {
      const baffle = new THREE.Mesh(new RoundedBoxGeometry(0.005, 0.034, 0.082, 1, 0.001), pal.chrome);
      baffle.position.set(bx, 0.032, -0.69);
      root.add(baffle);
    }
    laserOrigin = addLaserModule(root, 0.04, 0.03, -0.32, 0xe5a93c, pal);
    reticleGlow = addTacticalScope(root, 0.084, -0.03, 0.25, 0.028, pal.opticGlassAmber, 0xe5a93c, pal);

    gripZ = 0.1;
    supportZ = -0.26;
    supportY = 0.0;
    adsOffset = new THREE.Vector3(0, -0.135, -0.32);
  } else if (archetype === 'k437_blade') {
    // K-437 · 圣光剑影步枪: Ivory/Gold K-437 + sculpted knight-crossguard muzzle shroud + sword-fin crest + bladeRunes!
    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.062, 0.3, 3, 0.007), pal.ivoryPearl);
    upper.position.set(0, 0.028, 0.01);
    root.add(upper);

    const lower = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.048, 0.23, 3, 0.006), pal.goldBolt);
    lower.position.set(0, -0.022, 0.005);
    root.add(lower);

    // Chamfered monolithic K437 handguard
    const handguard = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.058, 0.33, 3, 0.008), pal.ivoryPearl);
    handguard.position.set(0, 0.026, -0.285);
    root.add(handguard);

    // Dual chamfered energy rune conduits along left & right handguard flanks (pulse in animateWeaponCosmetics3D!)
    const bladeRunes: THREE.Mesh[] = [];
    const runeMatBase = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.65,
      metalness: 0.3,
      roughness: 0.16,
    });
    const runeGeo = new THREE.BoxGeometry(0.06, 0.008, 0.042);
    for (let i = 0; i < 5; i++) {
      const rune = new THREE.Mesh(runeGeo, runeMatBase.clone());
      rune.position.set(0, 0.028, -0.155 - i * 0.062);
      rune.userData.__preserveGlow = true;
      root.add(rune);
      bladeRunes.push(rune);
    }

    // Translucent Glowing Holographic Sword-Fin Rail Crest framing the optic flanks (zero ADS obstruction!)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.22, 0.026);
    finShape.lineTo(0.28, 0.008);
    finShape.lineTo(0.06, -0.008);
    finShape.closePath();
    const finGeo = new THREE.ShapeGeometry(finShape);
    finGeo.rotateY(Math.PI / 2);

    const holoFinMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      metalness: 0.25,
      roughness: 0.12,
    });
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, holoFinMat.clone());
      fin.position.set(side * 0.032, 0.056, -0.12);
      fin.rotation.z = side * -0.26;
      fin.userData.__preserveGlow = true;
      root.add(fin);
      bladeRunes.push(fin);
    }
    root.userData.bladeRunes = bladeRunes;

    // Sculpted Knight-Crossguard Muzzle Shroud flanking the ported compensator!
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 16), pal.goldBolt);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.026, -0.51);
    root.add(barrel);

    const crossguardHub = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.048, 0.062, 2, 0.005), pal.goldBolt);
    crossguardHub.position.set(0, 0.026, -0.545);
    root.add(crossguardHub);

    const guardWingGeo = new RoundedBoxGeometry(0.01, 0.072, 0.038, 2, 0.003);
    for (const side of [-1, 1]) {
      const guardWing = new THREE.Mesh(guardWingGeo, pal.goldBolt);
      guardWing.position.set(side * 0.03, 0.026, -0.545);
      guardWing.rotation.z = side * -0.45;
      guardWing.rotation.y = side * 0.22;
      root.add(guardWing);
    }
    muzzlePoint.position.set(0, 0.026, -0.605);
    root.add(muzzlePoint);

    // Royal-knight ivory/gold ergonomic skeletonized stock
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 16), pal.goldBolt);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.024, 0.26);
    root.add(tube);
    const stock = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.114, 0.19, 3, 0.01), pal.ivoryPearl);
    stock.position.set(0, -0.012, 0.34);
    root.add(stock);
    const stockInlay = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.028, 0.13, 2, 0.004), pal.goldBolt);
    stockInlay.position.set(0, 0.024, 0.335);
    root.add(stockInlay);

    // Gold engraved bolt carrier + curved ivory/gold magazine
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.013, 0.024, 0.094, 2, 0.002), pal.goldBolt);
    bolt.position.set(0.026, 0.03, 0.005);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.04, 0.032, 0.005);
    root.add(ejectPoint);

    addPicatinnyRail(root, 0.15, -0.43, 0.058, 0.026, pal.goldBolt);
    reticleGlow = addHoloOptic(root, 0.072, -0.015, 0xfef08a, pal, pal.opticGlassCyan);
    addPistolGrip(root, 0.095, -0.038, pal, pal.carbon);
    addCurvedMagazine(magGroup, -0.054, -0.068, 0.2, 0.038, 0.03, pal.ivoryPearl, pal.goldBolt);
    laserOrigin = addLaserModule(root, 0.039, 0.026, -0.36, 0xfef08a, pal);

    gripZ = 0.095;
    supportZ = -0.28;
    supportY = -0.016;
    hipOffset = new THREE.Vector3(0.23, -0.22, -0.51);
    adsOffset = new THREE.Vector3(0, -0.115, -0.34);
  } else if (archetype === 'awm') {
    // AW-98 .338 heavy OD-Green thumbhole sniper chassis
    const chassisShape = new THREE.Shape();
    // Side profile (x goes rear +Z, y is height)
    chassisShape.moveTo(-0.42, 0.02);
    chassisShape.lineTo(0.14, 0.02);
    chassisShape.lineTo(0.42, 0.028);
    chassisShape.lineTo(0.42, -0.115);
    chassisShape.lineTo(0.16, -0.105);
    chassisShape.lineTo(0.09, -0.14);
    chassisShape.lineTo(0.04, -0.14);
    chassisShape.lineTo(0.03, -0.055);
    chassisShape.lineTo(-0.42, -0.035);
    chassisShape.closePath();

    // Real hollow thumbhole cutout inside stock!
    const hole = new THREE.Path();
    hole.moveTo(0.16, -0.012);
    hole.lineTo(0.32, -0.012);
    hole.lineTo(0.31, -0.078);
    hole.lineTo(0.15, -0.078);
    hole.closePath();
    chassisShape.holes.push(hole);

    const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.006,
      bevelThickness: 0.006,
    });
    chassisGeo.rotateY(-Math.PI / 2);
    chassisGeo.translate(0.024, 0, 0);

    const chassis = new THREE.Mesh(chassisGeo, pal.odGreen);
    root.add(chassis);

    // Adjustable black rubber cheek pad & buttpad
    const cheek = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.024, 0.14, 2, 0.006), pal.polymer);
    cheek.position.set(0, 0.044, 0.28);
    root.add(cheek);

    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.145, 0.026, 2, 0.006), pal.polymer);
    pad.position.set(0, -0.042, 0.435);
    root.add(pad);

    // Forged steel sniper bolt receiver
    const receiver = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.052, 0.29, 3, 0.007), pal.matteReceiver);
    receiver.position.set(0, 0.042, -0.01);
    root.add(receiver);

    addPicatinnyRail(root, 0.12, -0.15, 0.068, 0.026, pal.gunmetal);

    // Animated Steel Sniper Bolt + Oversized Teardrop Bolt Handle!
    const boltCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 16), pal.chrome);
    boltCyl.rotation.x = Math.PI / 2;
    boltCyl.position.set(0.008, 0.045, 0.01);
    boltGroup.add(boltCyl);

    const handlePivot = new THREE.Group();
    handlePivot.position.set(0.016, 0.045, 0.08);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.052, 10), pal.gunmetal);
    stem.rotation.z = -Math.PI / 2.4;
    stem.position.set(0.024, -0.01, 0);
    handlePivot.add(stem);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 14), pal.matteReceiver);
    knob.position.set(0.05, -0.022, 0);
    handlePivot.add(knob);
    boltGroup.add(handlePivot);
    boltHandle = handlePivot;

    ejectPoint.position.set(0.036, 0.046, 0.0);
    root.add(ejectPoint);

    // Detachable heavy sniper box magazine
    const mag = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.115, 0.098, 2, 0.004), pal.matteReceiver);
    mag.position.set(0, -0.088, -0.065);
    magGroup.add(mag);

    // Folded twin steel sniper bipod legs + knurled rubber feet under forend
    for (const bx of [-0.032, 0.032]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 10), pal.gunmetal);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(bx, -0.035, -0.34);
      root.add(leg);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 10), pal.polymer);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(bx, -0.035, -0.455);
      root.add(foot);
    }

    // Trigger & guard
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.008, 0.075, 2, 0.002), pal.matteReceiver);
    guard.position.set(0, -0.076, 0.04);
    root.add(guard);

    // Long heavy fluted free-floating heavy sniper barrel + 3-chamber sniper brake!
    muzzlePoint = addBarrelAndMuzzle(root, -0.15, 0.56, 0.046, 0.016, 'sniperbrake', pal);
    laserOrigin = addLaserModule(root, 0.038, 0.032, -0.36, 0x38bdf8, pal);
    // Large 12x Variable Sniper Optic with cyan-tinted illuminated objective lens!
    reticleGlow = addTacticalScope(root, 0.082, -0.02, 0.34, 0.036, pal.opticGlassCyan, 0x38bdf8, pal);
    const objRing = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0025, 8, 24), pal.sonicCyan);
    objRing.position.set(0, 0.14, -0.19);
    objRing.userData.__preserveGlow = true;
    root.add(objRing);

    gripZ = 0.08;
    supportZ = -0.31;
    supportY = -0.01;
    hipOffset = new THREE.Vector3(0.25, -0.23, -0.56);
    adsOffset = new THREE.Vector3(0, -0.142, -0.28);
  } else if (archetype === 'ak_pattern') {
    // AK-PATTERN (AK-47X / AS-9 / S-12K / SK-56 / VS-9): Upper gas tube + curved banana mag + wood/accent furniture + dovetail side rail!
    const furnitureMat =
      customAccentMat ||
      new THREE.MeshStandardMaterial({
        color: 0x8b4c24,
        metalness: 0.14,
        roughness: 0.62,
      });

    // Stamped steel AK receiver + ribbed dust cover
    const receiver = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.064, 0.29, 2, 0.005), pal.matteReceiver);
    receiver.position.set(0, 0.016, 0.01);
    root.add(receiver);

    const dustCover = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.022, 0.25, 2, 0.008), pal.gunmetal);
    dustCover.position.set(0, 0.052, 0.02);
    root.add(dustCover);

    // Angled handguard (wood/polymer accent furniture) + iconic upper gas tube above barrel!
    const lowerHandguard = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.036, 0.21, 2, 0.006), furnitureMat);
    lowerHandguard.position.set(0, 0.006, -0.235);
    root.add(lowerHandguard);

    const upperHandguard = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.024, 0.16, 2, 0.006), furnitureMat);
    upperHandguard.position.set(0, 0.042, -0.22);
    root.add(upperHandguard);

    // Iconic AK upper gas tube & diagonal gas block running parallel above main barrel
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.27, 14), pal.gunmetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.048, -0.285);
    root.add(gasTube);

    const gasBlock = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.046, 0.036, 2, 0.003), pal.matteReceiver);
    gasBlock.position.set(0, 0.034, -0.415);
    gasBlock.rotation.x = 0.28;
    root.add(gasBlock);

    // Front iron sight tower + slanted AK muzzle compensator
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.43, 16), pal.gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.35);
    root.add(barrel);

    const frontSightPost = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.048, 0.024, 1, 0.002), pal.matteReceiver);
    frontSightPost.position.set(0, 0.052, -0.52);
    root.add(frontSightPost);

    const slantBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.052, 12), pal.matteReceiver);
    slantBrake.rotation.x = Math.PI / 2;
    slantBrake.position.set(0, 0.022, -0.585);
    root.add(slantBrake);
    muzzlePoint.position.set(0, 0.022, -0.62);
    root.add(muzzlePoint);

    // Classic downward-angled solid AK wooden/accent buttstock
    const stockShape = new THREE.Shape();
    stockShape.moveTo(0, 0.035);
    stockShape.lineTo(0.24, 0.012);
    stockShape.lineTo(0.25, -0.105);
    stockShape.lineTo(0.0, -0.022);
    stockShape.closePath();
    const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    });
    stockGeo.rotateY(-Math.PI / 2);
    stockGeo.translate(0.019, 0, 0);
    const akStock = new THREE.Mesh(stockGeo, furnitureMat);
    akStock.position.set(0, 0.0, 0.155);
    root.add(akStock);

    // Dovetail side-mounted optic rail rising from left receiver flank!
    const dovetailPlate = new THREE.Mesh(new RoundedBoxGeometry(0.009, 0.024, 0.11, 1, 0.002), pal.gunmetal);
    dovetailPlate.position.set(-0.029, 0.024, 0.02);
    root.add(dovetailPlate);
    const dovetailArm = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.056, 0.048, 1, 0.002), pal.gunmetal);
    dovetailArm.position.set(-0.032, 0.052, 0.01);
    root.add(dovetailArm);
    addPicatinnyRail(root, 0.08, -0.07, 0.068, 0.024, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.082, 0.0, accentHex ?? 0xf97316, pal, pal.opticGlassAmber);

    // Reciprocating right-side AK charging handle + bolt carrier
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.02, 0.095, 2, 0.002), pal.chrome);
    bolt.position.set(0.025, 0.026, 0.0);
    boltGroup.add(bolt);
    const akHandle = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.009, 0.014, 1, 0.002), pal.chrome);
    akHandle.position.set(0.038, 0.028, -0.03);
    boltGroup.add(akHandle);
    ejectPoint.position.set(0.038, 0.028, 0.0);
    root.add(ejectPoint);

    // Signature deeply curved AK banana magazine!
    addCurvedMagazine(magGroup, -0.024, -0.078, 0.22, 0.068, 0.028, furnitureMat, pal.matteReceiver);
    addPistolGrip(root, 0.105, -0.018, pal, pal.polymer);
    laserOrigin = addLaserModule(root, 0.034, 0.018, -0.32, accentHex ?? 0xf97316, pal);

    gripZ = 0.105;
    supportZ = -0.24;
    supportY = -0.004;
    hipOffset = new THREE.Vector3(0.24, -0.22, -0.52);
    adsOffset = new THREE.Vector3(0, -0.125, -0.34);
  } else if (archetype === 'bullpup') {
    // BULLPUP (QB-95 / AU-77 / PDW-90): Compact rear-mag thumbhole chassis + elevated optical carry-handle bridge + top translucent mag detail!
    const accentTrimMat = customAccentMat || pal.odGreen;

    const bullpupShape = new THREE.Shape();
    bullpupShape.moveTo(-0.27, 0.048);
    bullpupShape.lineTo(0.36, 0.048);
    bullpupShape.lineTo(0.37, -0.092);
    bullpupShape.lineTo(0.04, -0.088);
    bullpupShape.lineTo(-0.04, -0.044);
    bullpupShape.lineTo(-0.27, -0.032);
    bullpupShape.closePath();

    // Sculpted rear ergonomic bullpup thumbhole cutout
    const thumbHole = new THREE.Path();
    thumbHole.moveTo(0.06, -0.012);
    thumbHole.lineTo(0.16, -0.012);
    thumbHole.lineTo(0.15, -0.068);
    thumbHole.lineTo(0.05, -0.068);
    thumbHole.closePath();
    bullpupShape.holes.push(thumbHole);

    const chassisGeo = new THREE.ExtrudeGeometry(bullpupShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.006,
      bevelThickness: 0.006,
    });
    chassisGeo.rotateY(-Math.PI / 2);
    chassisGeo.translate(0.026, 0, 0);
    const chassis = new THREE.Mesh(chassisGeo, pal.polymer);
    root.add(chassis);

    // Side accent chassis shroud plates
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new RoundedBoxGeometry(0.007, 0.042, 0.34, 2, 0.003), accentTrimMat);
      panel.position.set(side * 0.031, 0.014, 0.06);
      root.add(panel);
    }

    // Top translucent smoked-polymer P90/QBZ horizontal magazine rail detail revealing brass rounds!
    const topMagShell = new THREE.Mesh(
      new RoundedBoxGeometry(0.044, 0.018, 0.24, 2, 0.004),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.3,
        roughness: 0.16,
        transparent: true,
        opacity: 0.62,
      })
    );
    topMagShell.position.set(0, 0.06, -0.06);
    root.add(topMagShell);
    for (let i = 0; i < 6; i++) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.032, 8), pal.brass);
      round.rotation.z = Math.PI / 2;
      round.position.set(0, 0.06, -0.15 + i * 0.036);
      root.add(round);
    }

    // Sculpted elevated bullpup carry-handle & integrated optical sight bridge!
    const rearPillar = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.066, 0.032, 2, 0.003), pal.matteReceiver);
    rearPillar.position.set(0, 0.088, 0.12);
    rearPillar.rotation.x = 0.2;
    root.add(rearPillar);

    const frontPillar = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.066, 0.032, 2, 0.003), pal.matteReceiver);
    frontPillar.position.set(0, 0.088, -0.18);
    frontPillar.rotation.x = -0.22;
    root.add(frontPillar);

    const carryBridge = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.024, 0.33, 2, 0.005), pal.matteReceiver);
    carryBridge.position.set(0, 0.118, -0.03);
    root.add(carryBridge);

    // Integrated optical sight lens inside carry-handle bridge
    const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), pal.opticGlassCyan);
    opticLens.position.set(0, 0.118, 0.138);
    root.add(opticLens);
    reticleGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.003, 0.0052, 16),
      new THREE.MeshBasicMaterial({ color: accentHex ?? 0x38bdf8, side: THREE.DoubleSide })
    );
    reticleGlow.position.set(0, 0.118, 0.14);
    root.add(reticleGlow);

    // Rear-seated bullpup magazine (behind pistol grip!)
    addCurvedMagazine(magGroup, -0.075, 0.21, 0.165, 0.028, 0.028, pal.matteReceiver, accentTrimMat);

    // Forward pistol grip & bullpup trigger guard
    addPistolGrip(root, -0.04, -0.032, pal, pal.polymer);

    // Side reciprocating bolt inside rear action
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.02, 0.08, 2, 0.002), pal.chrome);
    bolt.position.set(0.028, 0.026, 0.14);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.04, 0.026, 0.14);
    root.add(ejectPoint);

    muzzlePoint = addBarrelAndMuzzle(root, -0.27, 0.2, 0.022, 0.012, 'flashhider', pal);
    laserOrigin = addLaserModule(root, 0.036, 0.022, -0.22, accentHex ?? 0x38bdf8, pal);

    gripZ = -0.04;
    supportZ = -0.21;
    supportY = -0.018;
    hipOffset = new THREE.Vector3(0.22, -0.21, -0.47);
    adsOffset = new THREE.Vector3(0, -0.125, -0.3);
  } else if (archetype === 'lmg_belt') {
    // LMG BELT (M-249 / MG-201 / PK-762): Heavy squad machine gun + perforated shroud + box/drum mag + visible brass bullet belt + bipod!
    const boxMat = customAccentMat || pal.odGreen;

    // Wide armored SAW feed-tray receiver + hinged top cover
    const receiver = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.084, 0.34, 3, 0.007), pal.matteReceiver);
    receiver.position.set(0, 0.018, 0.0);
    root.add(receiver);

    const feedCover = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.022, 0.25, 2, 0.005), pal.gunmetal);
    feedCover.position.set(0, 0.066, -0.01);
    root.add(feedCover);

    // Perforated heavy quick-change LMG barrel shroud
    const shroud = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.062, 0.31, 3, 0.008), pal.gunmetal);
    shroud.position.set(0, 0.026, -0.32);
    root.add(shroud);
    for (let i = 0; i < 6; i++) {
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.014, 0.022), pal.polymer);
      hole.position.set(0, 0.028, -0.2 - i * 0.044);
      root.add(hole);
    }

    // Offset tactical barrel-change carry handle
    const handleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.056, 8), pal.chrome);
    handleStem.position.set(-0.028, 0.078, -0.22);
    handleStem.rotation.z = 0.42;
    root.add(handleStem);
    const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 10), pal.polymer);
    handleGrip.rotation.x = Math.PI / 2;
    handleGrip.position.set(-0.044, 0.098, -0.26);
    root.add(handleGrip);

    // Massive underbarrel 100-rd SAW Box/Drum Ammo Container (`magGroup`)
    const ammoBox = new THREE.Mesh(new RoundedBoxGeometry(0.092, 0.135, 0.125, 2, 0.008), boxMat);
    ammoBox.position.set(-0.008, -0.096, -0.08);
    magGroup.add(ammoBox);
    const boxStripe = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.018, 0.09), pal.brass);
    boxStripe.position.set(-0.008, -0.096, -0.08);
    magGroup.add(boxStripe);

    // Visible Brass-Linked Bullet Belt Strip arcing from ammo box UP into left feed tray (`userData.beltStrip`)!
    const beltStrip = new THREE.Group();
    const roundGeo = new THREE.CylinderGeometry(0.0052, 0.0055, 0.036, 8);
    roundGeo.rotateX(Math.PI / 2);
    const tipGeo = new THREE.ConeGeometry(0.005, 0.014, 8);
    tipGeo.rotateX(-Math.PI / 2);
    const linkGeo = new THREE.BoxGeometry(0.013, 0.006, 0.012);
    for (let i = 0; i < 6; i++) {
      const frac = i / 5;
      const by = -0.052 + frac * 0.082;
      const bx = -0.056 + Math.sin(frac * Math.PI) * -0.014 + frac * 0.012;
      const cartridge = new THREE.Mesh(roundGeo, pal.brass);
      cartridge.position.set(bx, by, -0.075);
      beltStrip.add(cartridge);

      const copperTip = new THREE.Mesh(tipGeo, pal.copperCoil);
      copperTip.position.set(bx, by, -0.1);
      beltStrip.add(copperTip);

      const link = new THREE.Mesh(linkGeo, pal.matteReceiver);
      link.position.set(bx, by, -0.072);
      beltStrip.add(link);
    }
    root.add(beltStrip);
    root.userData.beltStrip = beltStrip;

    // Sturdy Front LMG Bipod Legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 10), pal.gunmetal);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(side * 0.04, -0.022, -0.35);
      root.add(leg);
      const foot = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.022, 0.024, 1, 0.003), pal.polymer);
      foot.position.set(side * 0.04, -0.024, -0.475);
      root.add(foot);
    }

    // Heavy skeletonized LMG stock + hydraulic top buffer bar
    const stockTop = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.026, 0.22, 2, 0.005), pal.gunmetal);
    stockTop.position.set(0, 0.036, 0.27);
    root.add(stockTop);
    const stockBot = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.022, 0.22, 2, 0.004), pal.polymer);
    stockBot.position.set(0, -0.042, 0.27);
    root.add(stockBot);
    const stockButt = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.13, 0.032, 2, 0.007), pal.polymer);
    stockButt.position.set(0, -0.006, 0.385);
    root.add(stockButt);

    // Side charging bolt
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.024, 0.092, 2, 0.002), pal.chrome);
    bolt.position.set(0.038, 0.026, -0.02);
    boltGroup.add(bolt);
    ejectPoint.position.set(0.05, 0.026, -0.02);
    root.add(ejectPoint);

    addPicatinnyRail(root, 0.12, -0.14, 0.078, 0.03, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.092, -0.02, accentHex ?? 0xfacc15, pal, pal.opticGlassAmber);
    addPistolGrip(root, 0.12, -0.026, pal);
    muzzlePoint = addBarrelAndMuzzle(root, -0.46, 0.24, 0.028, 0.015, 'tankbrake', pal);
    laserOrigin = addLaserModule(root, 0.044, 0.026, -0.36, accentHex ?? 0xfacc15, pal);

    gripZ = 0.12;
    supportZ = -0.28;
    supportY = -0.018;
    hipOffset = new THREE.Vector3(0.25, -0.24, -0.54);
    adsOffset = new THREE.Vector3(0, -0.132, -0.34);
  } else if (archetype === 'pistol_heavy') {
    // PISTOL HEAVY (DE-50 / GL-18 / BR-93): Machined polygonal barrel + beveled reciprocating slide + underbarrel rail laser + extended mag!
    const slideMat = customAccentMat || pal.chrome;

    // Lower forged handgun frame + underbarrel tactical Picatinny rail
    const frame = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.03, 0.24, 2, 0.004), pal.matteReceiver);
    frame.position.set(0, -0.004, -0.04);
    root.add(frame);

    // Sculpted Desert-Eagle polygonal flat-top barrel wedge extending forward (-Z)
    const barrelShape = new THREE.Shape();
    barrelShape.moveTo(-0.016, -0.014);
    barrelShape.lineTo(0.016, -0.014);
    barrelShape.lineTo(0.014, 0.008);
    barrelShape.lineTo(0.008, 0.022);
    barrelShape.lineTo(-0.008, 0.022);
    barrelShape.lineTo(-0.014, 0.008);
    barrelShape.closePath();

    const barrelGeo = new THREE.ExtrudeGeometry(barrelShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
    });
    barrelGeo.translate(0, 0, -0.22);
    const polyBarrel = new THREE.Mesh(barrelGeo, slideMat);
    polyBarrel.position.set(0, 0.018, 0);
    root.add(polyBarrel);

    // Muzzle bore recess
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 10), pal.polymer);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.022, -0.224);
    root.add(bore);

    // Beveled Heavy Reciprocating Slide (`boltGroup` kicks back cleanly on every shot!)
    const slide = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.036, 0.165, 2, 0.005), slideMat);
    slide.position.set(0, 0.024, 0.015);
    boltGroup.add(slide);

    for (let i = 0; i < 4; i++) {
      const serration = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.004), pal.polymer);
      serration.position.set(0, 0.024, 0.052 + i * 0.01);
      boltGroup.add(serration);
    }

    // Glowing tritium 3-dot tactical iron sights
    const tritiumMat = customGlowMat || pal.sonicCyan;
    const rearSight = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.01, 0.012, 1, 0.002), pal.polymer);
    rearSight.position.set(0, 0.045, 0.088);
    boltGroup.add(rearSight);
    const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.008, 0.006), tritiumMat);
    frontDot.position.set(0, 0.045, -0.205);
    frontDot.userData.__preserveGlow = true;
    root.add(frontDot);
    reticleGlow = frontDot;

    // Underbarrel compact tactical laser module
    const underLaser = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.022, 0.068, 2, 0.004), pal.polymer);
    underLaser.position.set(0, -0.026, -0.145);
    root.add(underLaser);
    const underLens = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 10), tritiumMat);
    underLens.rotation.x = Math.PI / 2;
    underLens.position.set(0, -0.026, -0.181);
    underLens.userData.__preserveGlow = true;
    root.add(underLens);
    laserOrigin.position.set(0, -0.026, -0.19);
    root.add(laserOrigin);

    // Ergonomic handgun grip + extended tactical magazine with flared metallic baseplate!
    addPistolGrip(root, 0.045, -0.014, pal, pal.polymer);
    const extMag = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.085, 0.042, 2, 0.003), pal.matteReceiver);
    extMag.position.set(0, -0.165, 0.088);
    extMag.rotation.x = -0.22;
    magGroup.add(extMag);
    const magPlate = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.014, 0.05, 2, 0.003), slideMat);
    magPlate.position.set(0, -0.206, 0.098);
    magPlate.rotation.x = -0.22;
    magGroup.add(magPlate);

    muzzlePoint.position.set(0, 0.022, -0.235);
    root.add(muzzlePoint);
    ejectPoint.position.set(0.026, 0.03, -0.01);
    root.add(ejectPoint);

    gripZ = 0.045;
    supportZ = 0.01;
    supportY = -0.06;
    hipOffset = new THREE.Vector3(0.18, -0.17, -0.38);
    adsOffset = new THREE.Vector3(0, -0.068, -0.26);
  } else if (archetype === 'tactical_bow') {
    // 复合战术弓 · 猎鹰: Carbon riser + swept split limbs + twin rotating cam pulleys + glowing cyan energy bowstring + nocked luminous arrow!
    const bowGlowMat = customGlowMat || pal.sonicCyan.clone();
    const bowTrimMat = customAccentMat || pal.gunmetal;

    const bowFrame = new THREE.Group();
    // Slight realistic tactical cant so vertical bow clears FOV elegantly in FPS & 360° Gunsmith!
    bowFrame.rotation.z = -0.16;
    root.add(bowFrame);

    // Sculpted Machined Carbon-Fiber Central Riser
    const riserTop = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.22, 0.046, 2, 0.005), pal.carbon);
    riserTop.position.set(0, 0.105, -0.12);
    riserTop.rotation.x = 0.14;
    bowFrame.add(riserTop);

    const riserBot = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.22, 0.046, 2, 0.005), pal.carbon);
    riserBot.position.set(0, -0.105, -0.12);
    riserBot.rotation.x = -0.14;
    bowFrame.add(riserBot);

    const gripCore = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.092, 0.042, 2, 0.007), pal.polymer);
    gripCore.position.set(0, -0.025, -0.105);
    bowFrame.add(gripCore);

    // Forward carbon tactical stabilizer rod + glowing tip damper
    const stabilizer = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.18, 12), pal.carbon);
    stabilizer.rotation.x = Math.PI / 2;
    stabilizer.position.set(0, -0.068, -0.215);
    bowFrame.add(stabilizer);
    const stabCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 12), bowTrimMat);
    stabCap.rotation.x = Math.PI / 2;
    stabCap.position.set(0, -0.068, -0.31);
    bowFrame.add(stabCap);

    // Swept Upper & Lower Split Composite Limbs + Twin Rotating Cam Pulleys (`userData.bowCams`)
    const bowCams: THREE.Object3D[] = [];
    const limbGeo = new RoundedBoxGeometry(0.036, 0.23, 0.014, 2, 0.003);
    const camWheelGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.014, 16);
    camWheelGeo.rotateZ(Math.PI / 2);
    const camSpokeGeo = new THREE.BoxGeometry(0.018, 0.056, 0.008);

    for (const dir of [-1, 1]) {
      const limb = new THREE.Mesh(limbGeo, bowTrimMat);
      limb.position.set(0, dir * 0.265, -0.045);
      limb.rotation.x = dir * 0.72;
      bowFrame.add(limb);

      const camGroup = new THREE.Group();
      camGroup.position.set(0, dir * 0.345, 0.048);
      camGroup.add(new THREE.Mesh(camWheelGeo, pal.chrome));
      const spoke = new THREE.Mesh(camSpokeGeo, bowTrimMat);
      camGroup.add(spoke);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.028, 8), bowGlowMat);
      axle.rotation.z = Math.PI / 2;
      axle.userData.__preserveGlow = true;
      camGroup.add(axle);
      bowFrame.add(camGroup);
      bowCams.push(camGroup);
    }
    root.userData.bowCams = bowCams;

    // Glowing Cyan Energy Bowstring + Nocked Luminous Carbon Arrow (`userData.bowEnergy`)!
    const bowEnergy: THREE.Mesh[] = [];
    const strMat = bowGlowMat.clone();
    const stringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.36, 8), strMat);
    stringTop.position.set(0, 0.175, 0.068);
    stringTop.rotation.x = 0.11;
    stringTop.userData.__preserveGlow = true;
    bowFrame.add(stringTop);
    bowEnergy.push(stringTop);

    const stringBot = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.36, 8), strMat);
    stringBot.position.set(0, -0.175, 0.068);
    stringBot.rotation.x = -0.11;
    stringBot.userData.__preserveGlow = true;
    bowFrame.add(stringBot);
    bowEnergy.push(stringBot);

    // Nocked Carbon Arrow resting on arrow shelf (moves with `boltGroup` on draw/release!)
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.56, 10), pal.carbon);
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0.016, 0.012, -0.19);
    boltGroup.add(arrowShaft);

    const broadhead = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.048, 4), bowGlowMat.clone());
    broadhead.rotation.x = -Math.PI / 2;
    broadhead.position.set(0.016, 0.012, -0.49);
    broadhead.userData.__preserveGlow = true;
    boltGroup.add(broadhead);
    bowEnergy.push(broadhead);

    // Glowing fletching vanes at rear of arrow
    for (let f = 0; f < 3; f++) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.018, 0.045), bowGlowMat);
      vane.position.set(0.016, 0.012, 0.055);
      vane.rotation.z = (f * Math.PI * 2) / 3;
      vane.userData.__preserveGlow = true;
      boltGroup.add(vane);
    }
    root.userData.bowEnergy = bowEnergy;

    // Fiber-optic tactical ring bow sight
    const sightRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 8, 20), pal.gunmetal);
    sightRing.position.set(-0.024, 0.042, -0.165);
    bowFrame.add(sightRing);
    reticleGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.004, 12),
      new THREE.MeshBasicMaterial({ color: accentHex ?? 0x22d3ee, side: THREE.DoubleSide })
    );
    reticleGlow.position.set(-0.024, 0.042, -0.165);
    bowFrame.add(reticleGlow);

    muzzlePoint.position.set(0.016, 0.012, -0.52);
    root.add(muzzlePoint);
    ejectPoint.position.set(0.02, 0.012, 0.04);
    root.add(ejectPoint);
    laserOrigin.position.set(-0.024, 0.042, -0.18);
    root.add(laserOrigin);

    gripZ = 0.04;
    supportZ = -0.11;
    supportY = -0.02;
    hipOffset = new THREE.Vector3(0.22, -0.19, -0.46);
    adsOffset = new THREE.Vector3(0.02, -0.06, -0.32);
  } else {
    // RAILGUN-X: Futuristic Military-Industrial 12MJ Electromagnetic Accelerator + Rotating Plasma Core!
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.096, 0.42, 3, 0.009), pal.carbon);
    body.position.set(0, 0.018, 0.08);
    root.add(body);

    // Rotating Plasma Capacitor Core (`userData.railRotor`, spins smoothly in animateWeaponCosmetics3D!)
    const railRotor = new THREE.Group();
    railRotor.position.set(0, 0.024, 0.03);
    const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), pal.railGlow.clone());
    rotorHub.rotation.x = Math.PI / 2;
    rotorHub.userData.__preserveGlow = true;
    railRotor.add(rotorHub);
    const finGeo = new THREE.BoxGeometry(0.088, 0.01, 0.095);
    for (let f = 0; f < 3; f++) {
      const fin = new THREE.Mesh(finGeo, f === 0 ? pal.railGlow.clone() : pal.copperCoil);
      fin.rotation.z = (f * Math.PI) / 3;
      if (f === 0) fin.userData.__preserveGlow = true;
      railRotor.add(fin);
    }
    root.add(railRotor);
    root.userData.railRotor = railRotor;

    // Upper & lower parallel electromagnetic accelerator rails!
    const topRail = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.028, 0.54, 3, 0.005), pal.matteReceiver);
    topRail.position.set(0, 0.06, -0.29);
    root.add(topRail);

    const botRail = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.032, 0.52, 3, 0.005), pal.matteReceiver);
    botRail.position.set(0, -0.012, -0.28);
    root.add(botRail);

    // Glowing plasma channel running straight down the center gap
    const plasmaCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.54, 16),
      pal.railGlow.clone()
    );
    plasmaCore.rotation.x = Math.PI / 2;
    plasmaCore.position.set(0, 0.024, -0.29);
    root.add(plasmaCore);
    railCoils.push(plasmaCore);

    // 7 copper/plasma induction rings straddling the accelerator rails
    for (let i = 0; i < 7; i++) {
      const zCoil = -0.09 - i * 0.072;
      const coil = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.088, 0.016, 2, 0.003), pal.copperCoil);
      coil.position.set(0, 0.024, zCoil);
      root.add(coil);

      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.082, 0.012, 0.01),
        pal.railGlow.clone()
      );
      led.position.set(0, 0.024, zCoil);
      root.add(led);
      railCoils.push(led);
    }

    // Rear fusion capacitor stock + cooling fins
    const capPack = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.125, 0.22, 3, 0.008), pal.gunmetal);
    capPack.position.set(0, -0.005, 0.34);
    root.add(capPack);

    // Animated recoil heat-vent slide
    const slide = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.026, 0.15, 2, 0.003), pal.chrome);
    slide.position.set(0, 0.042, 0.02);
    boltGroup.add(slide);

    // Energy cell magazine
    const cell = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.13, 0.092, 2, 0.005), pal.matteReceiver);
    cell.position.set(0, -0.085, -0.04);
    magGroup.add(cell);
    const cellGlow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.08, 0.022), pal.railGlow);
    cellGlow.position.set(0, -0.085, -0.04);
    cellGlow.userData.__preserveGlow = true;
    magGroup.add(cellGlow);

    // Holographic projector dorsal sight
    addPicatinnyRail(root, 0.16, -0.22, 0.074, 0.032, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.088, -0.02, 0x22d3ee, pal);

    addPistolGrip(root, 0.14, -0.03, pal, pal.carbon);

    muzzlePoint.position.set(0, 0.024, -0.57);
    root.add(muzzlePoint);
    ejectPoint.position.set(0.046, 0.042, 0.02);
    root.add(ejectPoint);
    laserOrigin = addLaserModule(root, 0.048, 0.024, -0.35, 0x22d3ee, pal);

    gripZ = 0.14;
    supportZ = -0.22;
    supportY = -0.025;
    hipOffset = new THREE.Vector3(0.24, -0.23, -0.54);
    adsOffset = new THREE.Vector3(0, -0.13, -0.34);
  }

  // Per-weapon distinct accent stripe on shared silhouettes when custom accentHex is provided!
  if (
    customGlowMat &&
    archetype !== 'ak_pattern' &&
    archetype !== 'bullpup' &&
    archetype !== 'lmg_belt' &&
    archetype !== 'pistol_heavy' &&
    archetype !== 'tactical_bow'
  ) {
    const idStripe = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.007, 0.11), customGlowMat);
    idStripe.position.set(0, 0.036, -0.12);
    idStripe.userData.__preserveGlow = true;
    root.add(idStripe);
  } else if (customAccentMat) {
    // Keep reference so unused material is disposed cleanly if not attached above
    root.userData.__customAccentMat = customAccentMat;
  }

  // Enable subtle shadow casting on all procedural weapon meshes
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Group procedural static meshes into a fallback container for zero-white-screen GLB hot-swap
  const proceduralFallback = new THREE.Group();
  proceduralFallback.name = 'procedural_weapon_fallback';
  const staticChildren = root.children.filter(
    (c) =>
      c !== boltGroup &&
      c !== magGroup &&
      c !== muzzlePoint &&
      c !== ejectPoint &&
      c !== laserOrigin
  );
  for (const child of staticChildren) {
    proceduralFallback.add(child);
  }
  root.add(proceduralFallback);

  // Tag procedural bolt/mag meshes so they hide cleanly when GLB bolt/mag pivots mount
  boltGroup.traverse((c) => {
    if (c !== boltGroup && c instanceof THREE.Mesh) c.userData.__proceduralPart = true;
  });
  magGroup.traverse((c) => {
    if (c !== magGroup && c instanceof THREE.Mesh) c.userData.__proceduralPart = true;
  });

  const glbHost = new THREE.Group();
  glbHost.name = 'glb_weapon_host';
  root.add(glbHost);

  // Attach tactical operator gloved hands (shown in FPS combat, hidden in 360° Gunsmith Showroom!)
  const handsGroup = buildOperatorHands(pal, gripZ, supportZ, supportY);
  root.add(handsGroup);

  const built: BuiltWeapon3D = {
    root,
    boltGroup,
    boltHandle,
    magGroup,
    muzzlePoint,
    ejectPoint,
    laserOrigin,
    handsGroup,
    adsOffset,
    hipOffset,
    railCoils,
    reticleGlow,
    glbHost,
  };

  if (skinId && skinId !== 'default') {
    applyWeaponCosmetics3D(built, { skinSpec: getDeltaSkinSpec(skinId) });
  }

  // Background progressive Blender .glb hot-swap (11 realistic weapon & MP star-decoder models)
  const useMpDecoderGlb =
    String(archetypeInput).trim().toLowerCase() === 'mp_star_decoder' ||
    isWeChatMpLearningMode();
  root.userData.__isMpStarDecoder = useMpDecoderGlb;
  root.userData.__muzzleLocalPos = built.muzzlePoint.position.clone();
  root.userData.__laserLocalPos = built.laserOrigin.position.clone();
  const glbPath = getWeaponGlbPath(archetype, useMpDecoderGlb);
  const isTouchMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const swapHandle = mountGlbSwap(
    glbHost,
    proceduralFallback,
    glbPath,
    (instance: GlbInstanceResult) => {
      // Bind shared photographic Megascans gunmetal_brushed (albedo + normal + roughness)
      // onto all Blender weapon metal slots (zero VRAM duplication via PhotorealPBR cache).
      // MP Star Decoder keeps its clean aerospace titanium albedo while receiving brushed micro-grain.
      const primaryMetalMats = instance.materialsBySlot.mat_metal_primary || [];
      for (const m of primaryMetalMats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (!useMpDecoderGlb) {
          m.color.setHex(0xc8d2dc);
        }
        applyPBRTextureSetToMaterial(m, 'gunmetal_brushed', 2, 2, useMpDecoderGlb ? 0.42 : 0.56, {
          isMobile: isTouchMobile,
          applyAlbedo: !useMpDecoderGlb,
          metalness: useMpDecoderGlb ? 0.84 : 0.88,
          roughness: useMpDecoderGlb ? 0.82 : 0.88,
          envMapIntensity: 1.28,
        });
      }
      const darkMetalMats = instance.materialsBySlot.mat_metal_dark || [];
      for (const m of darkMetalMats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (!useMpDecoderGlb) {
          m.color.setHex(0x8a94a0);
        }
        applyPBRTextureSetToMaterial(m, 'gunmetal_brushed', 2, 2, useMpDecoderGlb ? 0.38 : 0.48, {
          isMobile: isTouchMobile,
          applyAlbedo: !useMpDecoderGlb,
          metalness: 0.84,
          roughness: 0.96,
          envMapIntensity: 1.14,
        });
      }

      // Cache factory GLB material colors/maps so restoring 'default' skin always recovers photographic PBR
      instance.root.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.userData.__isGlbMesh = true;
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.userData.__glbOrigColorHex = m.color.getHex();
              m.userData.__glbOrigEmissiveHex = m.emissive.getHex();
              m.userData.__glbOrigEmissiveIntensity = m.emissiveIntensity;
              m.userData.__glbOrigMetalness = m.metalness;
              m.userData.__glbOrigRoughness = m.roughness;
              m.userData.__glbOrigMap = m.map;
            }
          }
        }
      });

      // Hide procedural bolt/mag fallback meshes once GLB parts are mounted
      boltGroup.traverse((c) => {
        if (c.userData.__proceduralPart) c.visible = false;
      });
      magGroup.traverse((c) => {
        if (c.userData.__proceduralPart) c.visible = false;
      });

      root.updateMatrixWorld(true);
      const tmpPos = new THREE.Vector3();
      const syncPoint = (target: THREE.Object3D, srcPivot?: THREE.Object3D) => {
        if (!srcPivot) return;
        srcPivot.getWorldPosition(tmpPos);
        root.worldToLocal(tmpPos);
        target.position.copy(tmpPos);
      };

      syncPoint(built.muzzlePoint, instance.pivots.pivot_muzzle);
      syncPoint(built.ejectPoint, instance.pivots.pivot_eject);
      syncPoint(built.laserOrigin, instance.pivots.pivot_laser);
      root.userData.__muzzleLocalPos = built.muzzlePoint.position.clone();
      root.userData.__laserLocalPos = built.laserOrigin.position.clone();

      if (instance.pivots.pivot_optic) {
        instance.pivots.pivot_optic.getWorldPosition(tmpPos);
        root.worldToLocal(tmpPos);
        root.userData.__glbOpticPos = tmpPos.clone();
      }
      if (instance.pivots.pivot_charm) {
        instance.pivots.pivot_charm.getWorldPosition(tmpPos);
        root.worldToLocal(tmpPos);
        root.userData.__glbCharmPos = tmpPos.clone();
        if (built.cosmeticGroup) {
          for (const ch of built.cosmeticGroup.children) {
            if (ch.userData.__charmPivot) {
              ch.position.copy(tmpPos);
            }
          }
        }
      }
      if (instance.pivots.pivot_bolt) {
        built.boltGroup.attach(instance.pivots.pivot_bolt);
        built.boltHandle = instance.pivots.pivot_bolt;
      }
      if (instance.pivots.pivot_mag) {
        built.magGroup.attach(instance.pivots.pivot_mag);
      }
      if (instance.pivots.pivot_rail_rotor) {
        root.userData.railRotor = instance.pivots.pivot_rail_rotor;
      }

      root.userData.__glbInstance = instance;

      // Re-sync visible 3D loadout attachments onto exact GLB muzzle/laser/optic coordinates
      const pendingLoadout = root.userData.__lastLoadoutLevels as
        | Partial<Record<WeaponLoadoutSlotId, number>>
        | undefined;
      if (pendingLoadout) {
        applyLoadoutAttachmentsToWeapon(root, pendingLoadout);
      }

      // Apply pending skin palette if user equipped a skin/spray prior to GLB finish
      const pendingPalette = root.userData.__pendingGlbSkinPalette as
        | WeaponGlbSkinPalette
        | undefined;
      if (pendingPalette) {
        applyPaletteToMountedGlb(built, pendingPalette);
      } else if (accentHex !== undefined && !useMpDecoderGlb) {
        // Subtle signature accent tint for shared-archetype weapons
        const accentMats = instance.materialsBySlot.mat_accent || [];
        for (const m of accentMats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.color.setHex(accentHex);
            m.needsUpdate = true;
          }
        }
        const emissiveMats = instance.materialsBySlot.mat_emissive || [];
        for (const m of emissiveMats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.color.setHex(accentHex);
            m.emissive.setHex(accentHex);
            m.needsUpdate = true;
          }
        }
      }
    },
    {
      applyGunmetalPbr: true,
      castShadow: true,
      receiveShadow: true,
      envMapIntensity: 1.24,
      isMobile: isTouchMobile,
      disposeFallbackOnSwap: false,
    }
  );
  built.glbSwapHandle = swapHandle;

  return built;
}

/** Alias supporting both weaponId and archetype callers seamlessly. */
export const buildWeapon3D = buildTacticalWeapon3D;

function isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

const sprayTextureCache = new Map<WeaponSprayId, THREE.CanvasTexture>();

function getSprayTexture(sprayId: WeaponSprayId): THREE.CanvasTexture | null {
  if (sprayId === 'none') return null;
  const cached = sprayTextureCache.get(sprayId);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    let seed = sprayId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };

    if (sprayId === 'dam_camo') {
      // 沧澜水坝迷彩: angular forest-olive / concrete / charcoal splinter polygons
      ctx.fillStyle = '#47564a';
      ctx.fillRect(0, 0, 256, 256);
      const colors = ['#2b372e', '#5a6672', '#202830', '#6d7b68'];
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = colors[i % colors.length];
        const x = rand() * 256;
        const y = rand() * 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 28 + rand() * 52, y + (rand() - 0.5) * 44);
        ctx.lineTo(x + 12 + rand() * 48, y + 26 + rand() * 48);
        ctx.lineTo(x - 18 - rand() * 30, y + 18 + rand() * 34);
        ctx.closePath();
        ctx.fill();
      }
    } else if (sprayId === 'asara_sand') {
      // 铁幕荒漠数码: crisp desert pixel digital camo
      ctx.fillStyle = '#bfa276';
      ctx.fillRect(0, 0, 256, 256);
      const tones = ['#9d7e52', '#d7be93', '#5c4934', '#7a6346'];
      for (let y = 0; y < 256; y += 16) {
        for (let x = 0; x < 256; x += 16) {
          if (rand() < 0.62) {
            ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
            const w = rand() < 0.5 ? 16 : 32;
            const h = rand() < 0.5 ? 16 : 8;
            ctx.fillRect(x, y, w, h);
          }
        }
      }
    } else if (sprayId === 'prism_cyber') {
      // 棱镜赛博条纹: diagonal neon cyan-violet-magenta ribbons + micro grid
      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, '#1e294b');
      grad.addColorStop(0.5, '#3b1f6e');
      grad.addColorStop(1, '#153a54');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.lineWidth = 10;
      const stripes = ['#22d3ee', '#c084fc', '#f472b6', '#38bdf8'];
      for (let i = -2; i < 10; i++) {
        ctx.strokeStyle = stripes[(i + 4) % stripes.length];
        ctx.beginPath();
        ctx.moveTo(i * 38, 0);
        ctx.lineTo(i * 38 - 110, 256);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 256; k += 24) {
        ctx.beginPath();
        ctx.moveTo(0, k);
        ctx.lineTo(256, k);
        ctx.stroke();
      }
    } else if (sprayId === 'blacktide_bolt') {
      // 黑潮雷霆闪电: obsidian carbon base + jagged electric cyan & gold bolts
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 256; i += 16) {
        ctx.strokeRect(i, 0, 8, 256);
      }
      for (let b = 0; b < 6; b++) {
        let bx = (b * 46 + 18) % 256;
        let by = 0;
        ctx.strokeStyle = b % 2 === 0 ? '#38bdf8' : '#facc15';
        ctx.lineWidth = b % 2 === 0 ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        while (by < 256) {
          bx += (rand() - 0.5) * 34;
          by += 18 + rand() * 20;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
    } else if (sprayId === 'glimmer_feather') {
      // 星辉圣羽金纹: pearlescent slate with luminous gold feather plumes
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#cfd9e6');
      g.addColorStop(0.5, '#f2e8cf');
      g.addColorStop(1, '#b8c8db');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);

      for (let f = 0; f < 10; f++) {
        const fx = 24 + (f % 5) * 52;
        const fy = 40 + Math.floor(f / 5) * 124;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(-0.48 + (f % 3) * 0.12);
        ctx.strokeStyle = '#d99b18';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(28, 0);
        ctx.stroke();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.beginPath();
        ctx.ellipse(2, 0, 26, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    } else if (sprayId === 'excalibur_petal') {
      // 圣光剑影 · 花瓣圣印: knight-gold heraldic cross motifs + crimson/gold rose petals
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#efe5ce');
      g.addColorStop(0.5, '#d8b25c');
      g.addColorStop(1, '#f4ebd7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);

      // Subtle gilded diamond knight lattice
      ctx.strokeStyle = 'rgba(180, 128, 22, 0.45)';
      ctx.lineWidth = 2;
      for (let i = -256; i < 512; i += 42) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 256, 256);
        ctx.moveTo(i + 256, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
      }
      // Radiant crimson & champagne-gold rose petals
      for (let p = 0; p < 24; p++) {
        const px = rand() * 256;
        const py = rand() * 256;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = p % 3 === 0 ? 'rgba(244, 63, 94, 0.78)' : p % 3 === 1 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(56, 189, 248, 0.65)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 11 + rand() * 7, 5 + rand() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedResource = true;
  sprayTextureCache.set(sprayId, tex);
  return tex;
}

function disposeCosmeticGroup(group: THREE.Group): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) seenGeos.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) seenMats.add(m);
      } else if (obj.material) {
        seenMats.add(obj.material);
      }
    }
  });
  for (const g of seenGeos) g.dispose();
  for (const m of seenMats) m.dispose();
}

/**
 * Builds a physical 3D hanging weapon charm suspended from a machined steel rail loop
 * on the left side of the receiver (clearly visible in both FPS hip view & 360° Gunsmith!).
 */
function buildWeaponCharm3D(charmId: WeaponCharmId): THREE.Group | null {
  if (charmId === 'none') return null;

  const anchor = new THREE.Group();
  // Mount on left flank of upper receiver / handguard junction
  anchor.position.set(-0.036, 0.018, -0.09);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xdce6f2,
    metalness: 0.92,
    roughness: 0.2,
  });

  // Rail lug & top mounting ring
  const railLug = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.012, 0.018, 2, 0.002), ringMat);
  anchor.add(railLug);

  const linkRing = new THREE.Mesh(new THREE.TorusGeometry(0.007, 0.0018, 6, 14), ringMat);
  linkRing.position.set(-0.008, -0.006, 0);
  linkRing.rotation.y = Math.PI / 2;
  anchor.add(linkRing);

  const charmPivot = new THREE.Group();
  charmPivot.position.set(-0.01, -0.011, 0);
  anchor.add(charmPivot);

  const chainDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.018, 6), ringMat);
  chainDrop.position.set(0, -0.009, 0);
  charmPivot.add(chainDrop);

  if (charmId === 'wolf_totem') {
    // 典藏挂饰 · 星狼徽章 (苍穹星狼图腾: dark titanium sculpted wolf medallion + golden glowing eyes + cyan halo)
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.24 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      metalness: 0.92,
      roughness: 0.18,
    });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });

    const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), darkMat);
    shield.scale.set(0.45, 1.15, 0.95);
    shield.position.set(0, -0.036, 0);
    charmPivot.add(shield);

    // Sculpted wolf ears + snout crest
    const earGeo = new THREE.ConeGeometry(0.0055, 0.016, 4);
    for (const ez of [-0.009, 0.009]) {
      const ear = new THREE.Mesh(earGeo, goldMat);
      ear.position.set(0, -0.019, ez);
      ear.rotation.x = ez > 0 ? 0.26 : -0.26;
      charmPivot.add(ear);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0022, 6, 18), cyanGlow);
    halo.position.set(0, -0.036, 0);
    halo.rotation.y = Math.PI / 2;
    halo.userData.__spinCharm = true;
    charmPivot.add(halo);

    const eyeGeo = new THREE.SphereGeometry(0.0024, 6, 6);
    for (const ez of [-0.006, 0.006]) {
      const eye = new THREE.Mesh(eyeGeo, goldMat);
      eye.position.set(-0.009, -0.033, ez);
      charmPivot.add(eye);
    }
  } else if (charmId === 'mandel_brick') {
    // 传说挂饰 · 量子微砖 (glowing tilted golden quantum cube + inner spinning cyan core!)
    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.92,
      roughness: 0.18,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    const outerCube = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.026, 0.026, 2, 0.004), goldFrameMat);
    outerCube.position.set(0, -0.034, 0);
    outerCube.rotation.set(0.45, 0.65, 0.35);
    outerCube.userData.__spinCharm = true;
    charmPivot.add(outerCube);

    const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), coreMat);
    innerCore.position.set(0, -0.034, 0);
    innerCore.userData.__spinCharm = true;
    charmPivot.add(innerCore);
  } else if (charmId === 'africa_heart') {
    // 极品挂饰 · 赤星之心 (faceted crimson ruby diamond crystal in gold crown bezel)
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.4,
      metalness: 0.35,
      roughness: 0.08,
      toneMapped: false,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      metalness: 0.95,
      roughness: 0.15,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), rubyMat);
    gem.scale.set(0.75, 1.25, 0.95);
    gem.position.set(0, -0.036, 0);
    gem.userData.__spinCharm = true;
    charmPivot.add(gem);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0024, 6, 16), goldMat);
    bezel.position.set(0, -0.036, 0);
    bezel.rotation.y = Math.PI / 2;
    charmPivot.add(bezel);
  } else if (charmId === 'blackhawk_medal') {
    // 史诗挂饰 · 苍鹰勋章 (twin angled violet hawk wings + glowing amethyst star core)
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x3b1d6b,
      emissive: 0x6b21a8,
      emissiveIntensity: 0.7,
      metalness: 0.82,
      roughness: 0.25,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xd8b4fe, toneMapped: false });

    const wingGeo = new RoundedBoxGeometry(0.005, 0.014, 0.024, 2, 0.0015);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.set(0, -0.034, s * 0.012);
      wing.rotation.x = s * -0.42;
      charmPivot.add(wing);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), coreMat);
    core.position.set(0, -0.036, 0);
    charmPivot.add(core);
  } else if (charmId === 'scholar_star') {
    // 精良挂饰 · 全科星徽 (extruded sapphire-gold 5-point star)
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.021 : 0.0095;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
    });
    starGeo.rotateY(Math.PI / 2);
    starGeo.translate(-0.003, 0, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.2,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(0, -0.036, 0);
    charmPivot.add(star);
  } else {
    // 典藏挂饰 · 圣剑微章 (miniature glowing winged Excalibur broadsword!)
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5c84c,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      metalness: 0.94,
      roughness: 0.16,
    });
    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.042, 0.008), bladeMat);
    blade.position.set(0, -0.044, 0);
    charmPivot.add(blade);
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.006, 0.028, 2, 0.0015), goldMat);
    guard.position.set(0, -0.024, 0);
    charmPivot.add(guard);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.0055, 0), goldMat);
    pommel.position.set(0, -0.017, 0);
    charmPivot.add(pommel);
  }

  anchor.userData.__charmPivot = charmPivot;
  return anchor;
}

/**
 * Builds the signature 「圣光剑影」 (Radiant / Crimson) 3D Knight Sword-Blade Energy Crest
 * and orbiting floating rose-petal / light-feather sparkles mounted cleanly along the weapon rail!
 */
function buildExcaliburVisuals3D(mode: 'excalibur_angel' | 'excalibur_demon'): {
  swordCrestGroup: THREE.Group;
  petalParticles: THREE.Group;
} {
  const isDemon = mode === 'excalibur_demon';
  const swordCrestGroup = new THREE.Group();
  const petalParticles = new THREE.Group();

  const metalReliefMat = new THREE.MeshStandardMaterial({
    color: isDemon ? 0xd97706 : 0xf5c84c,
    emissive: isDemon ? 0x7f1d1d : 0xb45309,
    emissiveIntensity: isDemon ? 0.65 : 0.45,
    metalness: 0.94,
    roughness: 0.16,
  });

  const energyBladeMat = new THREE.MeshBasicMaterial({
    color: isDemon ? 0xf43f5e : 0x7dd3fc,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const coreGemMat = new THREE.MeshBasicMaterial({
    color: isDemon ? 0xfacc15 : 0xfef08a,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  // 1. Twin Ornate Swept Winged Knight Crossguard Flanks (sweeping back along +Z receiver cheeks; keeps optic sightline 100% clear!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(-0.12, 0.024);
  wingShape.lineTo(-0.22, 0.01);
  wingShape.lineTo(-0.1, -0.022);
  wingShape.lineTo(-0.01, -0.016);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.002,
    bevelThickness: 0.002,
  });
  wingGeo.rotateY(Math.PI / 2);
  wingGeo.translate(-0.004, 0, 0);

  // 2. Twin Glowing Energy Sword-Blade Rails projecting forward along handguard toward muzzle (-Z)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0.008);
  bladeShape.lineTo(0.32, 0.018);
  bladeShape.lineTo(0.42, 0.0);
  bladeShape.lineTo(0.3, -0.014);
  bladeShape.lineTo(0, -0.006);
  bladeShape.closePath();

  const bladeGeo = new THREE.ShapeGeometry(bladeShape);
  bladeGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, metalReliefMat);
    wing.position.set(side * 0.036, 0.044, -0.04);
    wing.rotation.z = side * -0.28;
    wing.rotation.y = side * 0.08;
    swordCrestGroup.add(wing);

    const energyBlade = new THREE.Mesh(bladeGeo, energyBladeMat);
    energyBlade.position.set(side * 0.042, 0.046, -0.08);
    energyBlade.rotation.z = side * -0.35;
    energyBlade.userData.__energyBlade = true;
    swordCrestGroup.add(energyBlade);

    // Recessed gold knight crystal medallion on receiver cheek
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), coreGemMat);
    gem.scale.set(0.4, 1.0, 1.35);
    gem.position.set(side * 0.036, 0.028, 0.01);
    gem.userData.__crestGem = true;
    swordCrestGroup.add(gem);
  }

  // Subtle dorsal halo arc behind the rail (cleanly behind optic eye-line!)
  const pommelRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0032, 8, 24), energyBladeMat);
  pommelRing.position.set(0, 0.056, 0.14);
  pommelRing.userData.__energyBlade = true;
  swordCrestGroup.add(pommelRing);

  // 3. 14 Floating Shimmering Rose Petals / Angel Light Feathers orbiting the weapon
  const petalGeo = new THREE.BufferGeometry();
  const petalVerts = new Float32Array([
    0, 0.016, 0,
    -0.008, 0.0, 0.002,
    0, -0.014, 0,
    0, 0.016, 0,
    0, -0.014, 0,
    0.008, 0.0, -0.002,
  ]);
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalVerts, 3));
  petalGeo.computeVertexNormals();

  const paletteHexes = isDemon
    ? [0xf43f5e, 0xf97316, 0xfacc15]
    : [0xfff7ed, 0xfde68a, 0x7dd3fc];

  const petalMats = paletteHexes.map(
    (hex) =>
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
  );

  for (let i = 0; i < 14; i++) {
    const mesh = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    const zAnchor = -0.44 + (i / 13) * 0.68;
    const baseRadius = 0.072 + (i % 4) * 0.018;
    mesh.userData.__petal = {
      angle: (i / 14) * Math.PI * 2,
      zAnchor,
      baseRadius,
      speed: 0.95 + (i % 5) * 0.28,
      phase: i * 1.13,
      spinX: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.7),
      spinY: (i % 3 === 0 ? -1 : 1) * (2.2 + (i % 4) * 0.6),
    };
    petalParticles.add(mesh);
  }

  return { swordCrestGroup, petalParticles };
}

function disposeOwnedSkinMaterials(built: BuiltWeapon3D): void {
  const prev = built.root.userData.__ownedSkinMaterials as THREE.Material[] | undefined;
  if (!prev) return;
  for (const m of prev) m.dispose();
  built.root.userData.__ownedSkinMaterials = undefined;
}

function restoreGlbDefaultMaterials(built: BuiltWeapon3D): void {
  const glbInstance = built.root.userData.__glbInstance as GlbInstanceResult | undefined;
  if (!glbInstance) return;
  const targets: THREE.Object3D[] = [glbInstance.root, built.boltGroup, built.magGroup];
  for (const target of targets) {
    target.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.userData.__isGlbMesh) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (typeof m.userData.__glbOrigColorHex === 'number') {
          m.color.setHex(m.userData.__glbOrigColorHex);
        }
        if (typeof m.userData.__glbOrigEmissiveHex === 'number') {
          m.emissive.setHex(m.userData.__glbOrigEmissiveHex);
        }
        if (typeof m.userData.__glbOrigEmissiveIntensity === 'number') {
          m.emissiveIntensity = m.userData.__glbOrigEmissiveIntensity;
        }
        if (typeof m.userData.__glbOrigMetalness === 'number') {
          m.metalness = m.userData.__glbOrigMetalness;
        }
        if (typeof m.userData.__glbOrigRoughness === 'number') {
          m.roughness = m.userData.__glbOrigRoughness;
        }
        if ('__glbOrigMap' in m.userData) {
          m.map = (m.userData.__glbOrigMap as THREE.Texture | null) ?? null;
        }
        m.needsUpdate = true;
      }
    });
  }
}

function applyPaletteToMountedGlb(built: BuiltWeapon3D, palette: WeaponGlbSkinPalette): void {
  const glbInstance = built.root.userData.__glbInstance as GlbInstanceResult | undefined;
  if (!glbInstance) return;
  const effectivePalette: WeaponGlbSkinPalette = {
    ...palette,
    // Keep photographic gunmetal albedo detail under color tint when no custom spray is applied;
    // scale roughness multiplier cleanly because gunmetal_brushed roughnessMap encodes 0.24-0.46.
    sprayTexture: palette.sprayTexture === null ? undefined : palette.sprayTexture,
    roughness:
      typeof palette.roughness === 'number'
        ? Math.min(1.0, Math.max(0.56, palette.roughness * 2.4))
        : 0.86,
  };
  applyWeaponSkinToGlb(glbInstance.root, effectivePalette);
  if (glbInstance.pivots.pivot_bolt) {
    applyWeaponSkinToGlb(glbInstance.pivots.pivot_bolt, effectivePalette);
  }
  if (glbInstance.pivots.pivot_mag) {
    applyWeaponSkinToGlb(glbInstance.pivots.pivot_mag, effectivePalette);
  }
  // Ensure mat_metal_dark keeps realistic satin CNC roughness (0.94 * roughnessMap ~0.24-0.44)
  for (const m of glbInstance.materialsBySlot.mat_metal_dark || []) {
    if (m instanceof THREE.MeshStandardMaterial && m.roughnessMap) {
      m.roughness = 0.94;
      m.needsUpdate = true;
    }
  }
}

/**
 * Cleanly disposes all per-weapon geometries, owned skin materials, GLB swap handles,
 * and cosmetic attachments without touching shared cached PBR palette materials,
 * shared `.glb` template geometries, or cached spray textures.
 */
export function disposeBuiltWeapon3D(built: BuiltWeapon3D): void {
  // Cancel any in-flight or mounted GLB instance FIRST to prevent unmount race leaks
  if (built.glbSwapHandle) {
    built.glbSwapHandle.cancel();
    built.glbSwapHandle = undefined;
  }
  const glbInst = built.root.userData.__glbInstance as GlbInstanceResult | undefined;
  if (glbInst) {
    glbInst.pivots.pivot_bolt?.parent?.remove(glbInst.pivots.pivot_bolt);
    glbInst.pivots.pivot_mag?.parent?.remove(glbInst.pivots.pivot_mag);
    glbInst.dispose();
    built.root.userData.__glbInstance = undefined;
  }
  built.root.userData.__pendingGlbSkinPalette = undefined;

  if (built.cosmeticGroup) {
    built.root.remove(built.cosmeticGroup);
    disposeCosmeticGroup(built.cosmeticGroup);
    built.cosmeticGroup = undefined;
    built.charmPivot = undefined;
    built.swordCrestGroup = undefined;
    built.petalParticles = undefined;
  }
  disposeOwnedSkinMaterials(built);

  const pal = cachedPalette;
  const sharedMats = new Set<THREE.Material>(
    pal
      ? [
          pal.gunmetal,
          pal.matteReceiver,
          pal.polymer,
          pal.fde,
          pal.odGreen,
          pal.chrome,
          pal.goldBolt,
          pal.brass,
          pal.carbon,
          pal.ivoryPearl,
          pal.opticGlassCyan,
          pal.opticGlassEmerald,
          pal.opticGlassAmber,
          pal.gloveFabric,
          pal.gloveArmor,
          pal.sleeveCamo,
          pal.railGlow,
          pal.copperCoil,
          pal.emberGlow,
          pal.sonicCyan,
        ]
      : []
  );

  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  built.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry && !obj.geometry.userData?.__sharedResource) {
      geos.add(obj.geometry);
    }
    const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of matList) {
      if (m && !sharedMats.has(m) && !m.userData?.__sharedResource) mats.add(m);
    }
    const baseMat = obj.userData.__baseMaterial as THREE.Material | undefined;
    if (baseMat && !sharedMats.has(baseMat) && !baseMat.userData?.__sharedResource) {
      mats.add(baseMat);
    }
  });
  const extraCustom = built.root.userData.__customAccentMat as THREE.Material | undefined;
  if (extraCustom && !sharedMats.has(extraCustom)) {
    mats.add(extraCustom);
    built.root.userData.__customAccentMat = undefined;
  }
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

/**
 * Dynamically applies a Silver / Purple / Gold / Red PBR rarity finish onto any built 3D firearm,
 * preserving operator gloved hands and optic glass clarity!
 * 100% backward-compatible with all existing callers.
 */
export function applyWeaponSkin3D(
  built: BuiltWeapon3D,
  skin: {
    id: string;
    bodyHex: number;
    receiverHex: number;
    accentHex: number;
    emissiveHex: number;
  }
) {
  if (skin.id === 'default') {
    built.root.userData.__pendingGlbSkinPalette = undefined;
    restoreGlbDefaultMaterials(built);
    // Restore original factory materials if cached by earlier cosmetic applications
    built.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.__isGlbMesh && obj.userData.__baseMaterial) {
        obj.material = obj.userData.__baseMaterial as THREE.Material;
      }
    });
    disposeOwnedSkinMaterials(built);
    return;
  }

  disposeOwnedSkinMaterials(built);

  const isMetalTier =
    skin.id === 'silver' ||
    skin.id === 'gold' ||
    skin.id === 'excalibur_angel' ||
    skin.id === 'cyber_gold';

  const glbPalette: WeaponGlbSkinPalette = {
    bodyHex: skin.bodyHex,
    receiverHex: skin.receiverHex,
    accentHex: skin.accentHex,
    emissiveHex: skin.emissiveHex,
    metalness: isMetalTier ? 0.92 : 0.84,
    roughness: isMetalTier ? 0.18 : 0.28,
    sprayTexture: null,
    envMapIntensity: 1.25,
  };
  built.root.userData.__pendingGlbSkinPalette = glbPalette;
  applyPaletteToMountedGlb(built, glbPalette);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin.bodyHex,
    metalness: isMetalTier ? 0.92 : 0.78,
    roughness: isMetalTier ? 0.18 : 0.28,
  });
  const receiverMat = new THREE.MeshStandardMaterial({
    color: skin.receiverHex,
    metalness: 0.74,
    roughness: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    emissive: skin.emissiveHex,
    emissiveIntensity:
      skin.id === 'excalibur_angel' || skin.id === 'excalibur_demon'
        ? 1.75
        : skin.id === 'red'
          ? 1.45
          : skin.id === 'purple' || skin.id === 'prism_epic'
            ? 1.25
            : 0.8,
    metalness: 0.85,
    roughness: 0.2,
  });
  built.root.userData.__ownedSkinMaterials = [bodyMat, receiverMat, accentMat];

  let meshIdx = 0;
  built.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.__isGlbMesh) return;
    if (built.glbHost && isDescendantOf(obj, built.glbHost)) return;
    if (isDescendantOf(obj, built.handsGroup)) return;
    if (built.cosmeticGroup && isDescendantOf(obj, built.cosmeticGroup)) return;
    if (obj === built.reticleGlow) return;
    if (obj.userData.__preserveGlow) return;
    const mat = obj.material;
    if (mat instanceof THREE.MeshStandardMaterial && mat.transparent) return;

    if (!obj.userData.__baseMaterial) {
      obj.userData.__baseMaterial = obj.material;
    }

    if (built.railCoils.includes(obj)) {
      obj.material = accentMat;
      return;
    }
    if (isDescendantOf(obj, built.boltGroup)) {
      obj.material = accentMat;
      return;
    }
    if (isDescendantOf(obj, built.magGroup)) {
      obj.material = receiverMat;
      return;
    }
    obj.material = meshIdx % 3 === 0 ? bodyMat : meshIdx % 3 === 1 ? receiverMat : bodyMat;
    meshIdx += 1;
  });
}

/**
 * Applies full 《苍穹行动》 3D weapon cosmetics onto a `BuiltWeapon3D`:
 * - PBR rarity skin finish + optional procedural `CanvasTexture` spray coating (`sprayId`),
 * - Physical 3D hanging weapon charm mounted on side rail (`charmId`),
 * - Exclusive 「圣光剑影」 (Radiant / Crimson) 3D glowing sword-blade energy crest &
 *   floating rose-petal / light-feather sparkles!
 */
export function applyWeaponCosmetics3D(
  built: BuiltWeapon3D,
  opts: {
    skinSpec: DeltaSkinSpec;
    charmId?: WeaponCharmId;
    sprayId?: WeaponSprayId;
  }
): void {
  const { skinSpec, charmId = 'none', sprayId = 'none' } = opts;

  // 1. Cleanly remove & dispose previous cosmetic attachments (zero GPU leaks when previewing!)
  if (built.cosmeticGroup) {
    built.root.remove(built.cosmeticGroup);
    disposeCosmeticGroup(built.cosmeticGroup);
    built.cosmeticGroup = undefined;
    built.charmPivot = undefined;
    built.swordCrestGroup = undefined;
    built.petalParticles = undefined;
  }

  // 2. Restore original materials first & dispose previous custom skin materials cleanly
  restoreGlbDefaultMaterials(built);
  built.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.__isGlbMesh) return;
    if (built.glbHost && isDescendantOf(obj, built.glbHost)) return;
    if (isDescendantOf(obj, built.handsGroup)) return;
    if (obj === built.reticleGlow) return;
    if (obj.userData.__preserveGlow) return;
    if (!obj.userData.__baseMaterial) {
      obj.userData.__baseMaterial = obj.material;
    } else {
      obj.material = obj.userData.__baseMaterial as THREE.Material;
    }
  });
  disposeOwnedSkinMaterials(built);

  // 3. Apply Skin PBR finish + optional procedural Spray CanvasTexture overlay
  const sprayTex = getSprayTexture(sprayId);
  const needsCustomFinish = skinSpec.id !== 'default' || Boolean(sprayTex);

  if (needsCustomFinish) {
    const isCollection = skinSpec.rarity === 'collection';
    const isMetalTier =
      skinSpec.id === 'silver' ||
      skinSpec.id === 'gold' ||
      skinSpec.id === 'cyber_gold' ||
      isCollection;

    const bodyColor = sprayTex && skinSpec.id === 'default' ? 0xffffff : skinSpec.bodyHex;
    const glbPalette: WeaponGlbSkinPalette = {
      bodyHex: bodyColor,
      receiverHex: skinSpec.receiverHex,
      accentHex: skinSpec.accentHex,
      emissiveHex: skinSpec.emissiveHex,
      metalness: sprayTex ? 0.62 : isMetalTier ? 0.92 : 0.82,
      roughness: sprayTex ? 0.34 : isMetalTier ? 0.18 : 0.28,
      sprayTexture: sprayTex ?? null,
      envMapIntensity: isMetalTier ? 1.32 : 1.2,
    };
    built.root.userData.__pendingGlbSkinPalette = glbPalette;
    applyPaletteToMountedGlb(built, glbPalette);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      ...(sprayTex ? { map: sprayTex } : {}),
      metalness: sprayTex ? 0.58 : isMetalTier ? 0.92 : 0.78,
      roughness: sprayTex ? 0.34 : isMetalTier ? 0.18 : 0.28,
      emissive: isCollection ? skinSpec.emissiveHex : 0x000000,
      emissiveIntensity: isCollection ? 0.14 : 0,
    });

    const receiverMat = new THREE.MeshStandardMaterial({
      color: skinSpec.receiverHex,
      ...(sprayTex ? { map: sprayTex } : {}),
      metalness: isCollection ? 0.88 : 0.74,
      roughness: isCollection ? 0.22 : 0.3,
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: skinSpec.accentHex,
      emissive: skinSpec.emissiveHex,
      emissiveIntensity: isCollection
        ? 1.85
        : skinSpec.rarity === 'mythic'
          ? 1.5
          : skinSpec.rarity === 'epic' || skinSpec.rarity === 'legendary'
            ? 1.2
            : 0.8,
      metalness: 0.88,
      roughness: 0.18,
    });
    built.root.userData.__ownedSkinMaterials = [bodyMat, receiverMat, accentMat];

    let meshIdx = 0;
    built.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.__isGlbMesh) return;
      if (built.glbHost && isDescendantOf(obj, built.glbHost)) return;
      if (isDescendantOf(obj, built.handsGroup)) return;
      if (obj === built.reticleGlow) return;
      if (obj.userData.__preserveGlow) return;
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial && mat.transparent) return;

      if (built.railCoils.includes(obj)) {
        obj.material = accentMat;
        return;
      }
      if (isDescendantOf(obj, built.boltGroup)) {
        obj.material = accentMat;
        return;
      }
      if (isDescendantOf(obj, built.magGroup)) {
        obj.material = receiverMat;
        return;
      }
      obj.material = meshIdx % 3 === 0 ? bodyMat : meshIdx % 3 === 1 ? receiverMat : bodyMat;
      meshIdx += 1;
    });
  } else {
    built.root.userData.__pendingGlbSkinPalette = undefined;
  }

  // 4. Mount physical 3D Charm & Excalibur Sword-Crest + Feather/Petal Particles
  const cosmeticGroup = new THREE.Group();

  const charmAnchor = buildWeaponCharm3D(charmId);
  if (charmAnchor) {
    const glbCharmPos = built.root.userData.__glbCharmPos as THREE.Vector3 | undefined;
    if (glbCharmPos) {
      charmAnchor.position.copy(glbCharmPos);
    }
    cosmeticGroup.add(charmAnchor);
    built.charmPivot = charmAnchor.userData.__charmPivot as THREE.Group | undefined;
  }

  if (skinSpec.specialFx === 'excalibur_angel' || skinSpec.specialFx === 'excalibur_demon') {
    const { swordCrestGroup, petalParticles } = buildExcaliburVisuals3D(skinSpec.specialFx);
    cosmeticGroup.add(swordCrestGroup);
    cosmeticGroup.add(petalParticles);
    built.swordCrestGroup = swordCrestGroup;
    built.petalParticles = petalParticles;
  }

  if (cosmeticGroup.children.length > 0) {
    built.root.add(cosmeticGroup);
    built.cosmeticGroup = cosmeticGroup;
  }
  optimizeSceneMaterialsForTier(built.root);
}

interface PetalOrbitMeta {
  angle: number;
  zAnchor: number;
  baseRadius: number;
  speed: number;
  phase: number;
  spinX: number;
  spinY: number;
}

/**
 * Smooth zero-allocation per-frame animation for weapon cosmetics & bespoke weapon accents:
 * gently sways hanging 3D charms, flares the 「圣光剑影」 sword-blade energy crest & petals,
 * and animates Vector `sonicBars`, M870 `emberShells`, K437 `bladeRunes`, and Railgun `railRotor`!
 */
export function animateWeaponCosmetics3D(
  built: BuiltWeapon3D,
  t: number,
  isInspect = false
): void {
  // 1. Hanging charm pendulum sway + inner core spin
  if (built.charmPivot) {
    const swayAmp = isInspect ? 0.16 : 0.085;
    built.charmPivot.rotation.z = Math.sin(t * 2.7) * swayAmp;
    built.charmPivot.rotation.x = Math.cos(t * 1.95) * (swayAmp * 0.6);
    for (const child of built.charmPivot.children) {
      if (child.userData.__spinCharm) {
        child.rotation.y = t * (isInspect ? 2.4 : 1.35);
      }
    }
  }

  // 2. Excalibur 3D sword-blade energy crest breathing & inspect flare
  if (built.swordCrestGroup) {
    const pulse = 0.5 + 0.5 * Math.sin(t * (isInspect ? 5.6 : 3.4));
    const bladeScale = isInspect ? 1.12 + pulse * 0.18 : 0.96 + pulse * 0.08;
    const bladeOpacity = isInspect ? 0.72 + pulse * 0.26 : 0.48 + pulse * 0.22;

    for (const child of built.swordCrestGroup.children) {
      if (child instanceof THREE.Mesh) {
        if (child.userData.__energyBlade) {
          child.scale.setScalar(bladeScale);
          const mat = child.material as THREE.MeshBasicMaterial;
          mat.opacity = bladeOpacity;
        } else if (child.userData.__crestGem) {
          const gemScale = 0.95 + pulse * (isInspect ? 0.25 : 0.12);
          child.scale.set(0.4 * gemScale, gemScale, 1.35 * gemScale);
        }
      }
    }
  }

  // 3. Orbiting rose petals / light feathers shimmer around receiver & barrel
  if (built.petalParticles) {
    const spreadMul = isInspect ? 1.32 : 0.92;
    const speedMul = isInspect ? 1.35 : 0.85;
    for (const child of built.petalParticles.children) {
      const meta = child.userData.__petal as PetalOrbitMeta | undefined;
      if (!meta) continue;
      const ang = meta.angle + t * meta.speed * speedMul;
      const r = meta.baseRadius * spreadMul + Math.sin(t * 2.3 + meta.phase) * 0.012;
      child.position.set(
        Math.cos(ang) * r,
        0.025 + Math.sin(ang) * r * 0.72 + Math.sin(t * 1.8 + meta.phase) * 0.016,
        meta.zAnchor + Math.cos(t * 1.4 + meta.phase) * 0.025
      );
      child.rotation.set(t * meta.spinX, t * meta.spinY, ang * 0.5);
    }
  }

  // 4. Vector Pulse: 6 live glowing acoustic equalizer bars pulsing like a speech waveform
  const sonicBars = built.root.userData.sonicBars as THREE.Mesh[] | undefined;
  if (sonicBars) {
    const amp = isInspect ? 1.15 : 0.78;
    for (let i = 0; i < sonicBars.length; i++) {
      const bar = sonicBars[i];
      const wave = 0.5 + 0.5 * Math.sin(t * (7.2 + i * 1.35) + i * 1.1) * Math.cos(t * 3.1 + i * 0.65);
      bar.scale.y = 0.32 + amp * wave;
      const mat = bar.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + wave * (isInspect ? 2.1 : 1.3);
    }
  }

  // 5. M870 Dragon: glowing amber-orange dragonsbreath shells & molten muzzle ember pulse
  const emberShells = built.root.userData.emberShells as THREE.Mesh[] | undefined;
  if (emberShells) {
    for (let i = 0; i < emberShells.length; i++) {
      const shell = emberShells[i];
      const mat = shell.material as THREE.MeshStandardMaterial;
      const glow = 0.5 + 0.5 * Math.sin(t * 4.6 + i * 0.95);
      mat.emissiveIntensity = (isInspect ? 1.55 : 1.1) + glow * (isInspect ? 1.25 : 0.75);
    }
  }

  // 6. K437 Blade: flowing sequential knight energy runes & holographic sword-fin shimmer
  const bladeRunes = built.root.userData.bladeRunes as THREE.Mesh[] | undefined;
  if (bladeRunes) {
    for (let i = 0; i < bladeRunes.length; i++) {
      const rune = bladeRunes[i];
      const mat = rune.material as THREE.MeshStandardMaterial;
      const surge = 0.5 + 0.5 * Math.sin(t * 5.0 - i * 0.85);
      mat.emissiveIntensity = (isInspect ? 1.65 : 1.2) + surge * (isInspect ? 1.45 : 0.85);
    }
  }

  // 7. Railgun-X: rotating plasma capacitor flywheel core
  const railRotor = built.root.userData.railRotor as THREE.Object3D | undefined;
  if (railRotor) {
    railRotor.rotation.z = t * (isInspect ? 4.4 : 2.2);
  }

  // 8. LMG Belt: subtle brass cartridge belt feed sway & recoil shimmer
  const beltStrip = built.root.userData.beltStrip as THREE.Group | undefined;
  if (beltStrip) {
    const sway = Math.sin(t * (isInspect ? 3.8 : 2.4)) * (isInspect ? 0.004 : 0.0022);
    beltStrip.position.x = sway;
    beltStrip.rotation.z = sway * 14;
  }

  // 9. Tactical Compound Bow: glowing cyan energy bowstring, nocked arrow tip pulse & twin cam tension
  const bowEnergy = built.root.userData.bowEnergy as THREE.Mesh[] | undefined;
  if (bowEnergy) {
    for (let i = 0; i < bowEnergy.length; i++) {
      const m = bowEnergy[i].material as THREE.MeshStandardMaterial;
      const pulse = 0.5 + 0.5 * Math.sin(t * (isInspect ? 6.2 : 4.2) + i * 0.8);
      m.emissiveIntensity = (isInspect ? 1.8 : 1.35) + pulse * (isInspect ? 1.3 : 0.8);
    }
  }
  const bowCams = built.root.userData.bowCams as THREE.Object3D[] | undefined;
  if (bowCams) {
    const camOsc = Math.sin(t * (isInspect ? 2.8 : 1.7)) * (isInspect ? 0.24 : 0.1);
    for (let i = 0; i < bowCams.length; i++) {
      bowCams[i].rotation.x = i === 0 ? camOsc : -camOsc;
    }
  }
}

export type WeaponLoadoutSlotId =
  | 'barrel_grammar'
  | 'radar_listening'
  | 'optic_reading'
  | 'core_writing';

interface LoadoutAttachmentMaterials {
  cncSteel: THREE.MeshStandardMaterial;
  matteHousing: THREE.MeshStandardMaterial;
  titaniumTrim: THREE.MeshStandardMaterial;
  bronzeTrim: THREE.MeshStandardMaterial;
  champagneGold: THREE.MeshStandardMaterial;
  ledEmerald: THREE.MeshStandardMaterial;
  ledAmber: THREE.MeshStandardMaterial;
  ledGold: THREE.MeshStandardMaterial;
  opticGlint: THREE.MeshStandardMaterial;
}

const LOADOUT_ATTACHMENTS_GROUP_NAME = '__loadoutAttachmentsGroup';
let cachedLoadoutMats: LoadoutAttachmentMaterials | null = null;

function getLoadoutAttachmentMaterials(): LoadoutAttachmentMaterials {
  if (cachedLoadoutMats) return cachedLoadoutMats;

  const isTouchMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const cncSteel = new THREE.MeshStandardMaterial({
    color: 0xbac4d0,
    metalness: 0.88,
    roughness: 0.88,
  });
  applyPBRTextureSetToMaterial(cncSteel, 'gunmetal_brushed', 2, 2, 0.52, {
    isMobile: isTouchMobile,
    applyAlbedo: true,
    metalness: 0.88,
    roughness: 0.88,
    envMapIntensity: 1.24,
  });

  const matteHousing = new THREE.MeshStandardMaterial({
    color: 0x1b212a,
    metalness: 0.12,
    roughness: 0.78,
  });

  const titaniumTrim = new THREE.MeshStandardMaterial({
    color: 0x8e9aa8,
    metalness: 0.86,
    roughness: 0.3,
    envMapIntensity: 1.18,
  });

  const bronzeTrim = new THREE.MeshStandardMaterial({
    color: 0xc29354,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.26,
  });

  const champagneGold = new THREE.MeshStandardMaterial({
    color: 0xe2b86b,
    metalness: 0.94,
    roughness: 0.18,
    emissive: 0x3b2a10,
    emissiveIntensity: 0.18,
    envMapIntensity: 1.38,
  });

  const ledEmerald = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.1,
    toneMapped: false,
  });

  const ledAmber = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.1,
    toneMapped: false,
  });

  const ledGold = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xe2b86b,
    emissiveIntensity: 2.05,
    roughness: 0.16,
    metalness: 0.15,
    toneMapped: false,
  });

  const opticGlint = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    metalness: 0.25,
    roughness: 0.08,
    transparent: true,
    opacity: 0.56,
  });

  cachedLoadoutMats = {
    cncSteel,
    matteHousing,
    titaniumTrim,
    bronzeTrim,
    champagneGold,
    ledEmerald,
    ledAmber,
    ledGold,
    opticGlint,
  };

  for (const m of Object.values(cachedLoadoutMats)) {
    m.userData.__sharedResource = true;
  }

  return cachedLoadoutMats;
}

function tagLoadoutMesh(mesh: THREE.Mesh, role?: string): THREE.Mesh {
  // __preserveGlow protects attachment PBR finishes from being overwritten by firearm skin swaps
  mesh.userData.__preserveGlow = true;
  mesh.userData.__loadoutAttachment = true;
  if (role) mesh.userData.__loadoutRole = role;
  return mesh;
}

function resolveAttachmentAnchors(weaponRoot: THREE.Object3D): {
  muzzle: THREE.Vector3;
  laser: THREE.Vector3;
  optic: THREE.Vector3;
  isCompact: boolean;
} {
  const cachedMuzzle = weaponRoot.userData.__muzzleLocalPos as THREE.Vector3 | undefined;
  const cachedLaser = weaponRoot.userData.__laserLocalPos as THREE.Vector3 | undefined;
  const cachedOptic = weaponRoot.userData.__glbOpticPos as THREE.Vector3 | undefined;

  const muzzle = cachedMuzzle ? cachedMuzzle.clone() : new THREE.Vector3(0, 0.026, -0.56);
  const laser = cachedLaser ? cachedLaser.clone() : new THREE.Vector3(0.036, 0.025, -0.26);
  const optic = cachedOptic ? cachedOptic.clone() : new THREE.Vector3(0, 0.072, -0.045);

  if (!cachedMuzzle || !cachedLaser || !cachedOptic) {
    const tmp = new THREE.Vector3();
    weaponRoot.updateMatrixWorld(true);
    weaponRoot.traverse((node) => {
      if (!cachedMuzzle && node.name === 'pivot_muzzle') {
        node.getWorldPosition(tmp);
        weaponRoot.worldToLocal(tmp);
        muzzle.copy(tmp);
      } else if (!cachedLaser && node.name === 'pivot_laser') {
        node.getWorldPosition(tmp);
        weaponRoot.worldToLocal(tmp);
        laser.copy(tmp);
      } else if (!cachedOptic && node.name === 'pivot_optic') {
        node.getWorldPosition(tmp);
        weaponRoot.worldToLocal(tmp);
        optic.copy(tmp);
      }
    });
  }

  const isCompact = Math.abs(muzzle.z) < 0.34;
  return { muzzle, laser, optic, isCompact };
}

function createLoadoutAttachmentsGroup(
  mats: LoadoutAttachmentMaterials
): THREE.Group {
  const group = new THREE.Group();
  group.name = LOADOUT_ATTACHMENTS_GROUP_NAME;

  // 1. barrel_grammar: Heavy machined dual-chamber baffled muzzle compensator
  const barrelSlot = new THREE.Group();
  barrelSlot.name = 'slot_barrel_grammar';
  const compBody = tagLoadoutMesh(
    new THREE.Mesh(new RoundedBoxGeometry(0.029, 0.028, 0.068, 2, 0.004), mats.cncSteel)
  );
  compBody.position.set(0, 0, -0.018);
  const compCollar = tagLoadoutMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.014, 14), mats.titaniumTrim),
    'tierTrim'
  );
  compCollar.rotation.x = Math.PI / 2;
  compCollar.position.set(0, 0, 0.018);
  const portA = tagLoadoutMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.012, 0.013), mats.matteHousing)
  );
  portA.position.set(0, 0.002, -0.01);
  const portB = tagLoadoutMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.012, 0.013), mats.matteHousing)
  );
  portB.position.set(0, 0.002, -0.032);
  const muzzleCrown = tagLoadoutMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0026, 8, 16), mats.titaniumTrim),
    'tierTrim'
  );
  muzzleCrown.position.set(0, 0, -0.052);
  barrelSlot.add(compBody, compCollar, portA, portB, muzzleCrown);
  group.add(barrelSlot);

  // 2. radar_listening: Side-rail AN/PEQ thermal radar laser box + status LED
  const radarSlot = new THREE.Group();
  radarSlot.name = 'slot_radar_listening';
  const peqBox = tagLoadoutMesh(
    new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.024, 0.088, 2, 0.003), mats.matteHousing)
  );
  const peqClamp = tagLoadoutMesh(
    new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.018, 0.056, 2, 0.002), mats.cncSteel)
  );
  peqClamp.position.set(-0.013, 0, 0);
  const emitterBezel = tagLoadoutMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 12), mats.titaniumTrim),
    'tierTrim'
  );
  emitterBezel.rotation.x = Math.PI / 2;
  emitterBezel.position.set(0.004, 0.002, -0.045);
  const radarLed = tagLoadoutMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.005, 0.016), mats.ledEmerald),
    'tierLed'
  );
  radarLed.position.set(0.012, 0.008, 0.018);
  const radarAntenna = tagLoadoutMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0024, 0.036, 8), mats.champagneGold),
    'lv3Only'
  );
  radarAntenna.position.set(0.006, 0.026, 0.026);
  radarSlot.add(peqBox, peqClamp, emitterBezel, radarLed, radarAntenna);
  group.add(radarSlot);

  // 3. optic_reading: Precision optical sunshade ring + rangefinder turret + lens glint
  const opticSlot = new THREE.Group();
  opticSlot.name = 'slot_optic_reading';
  const opticRing = tagLoadoutMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0038, 10, 22), mats.titaniumTrim),
    'tierTrim'
  );
  opticRing.position.set(0, 0, -0.032);
  const opticGlintRing = tagLoadoutMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0016, 8, 22), mats.opticGlint),
    'opticGlint'
  );
  opticGlintRing.position.set(0, 0, -0.033);
  const turretCap = tagLoadoutMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0095, 0.012, 12), mats.cncSteel)
  );
  turretCap.position.set(0, 0.026, -0.005);
  const rangePip = tagLoadoutMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.01), mats.ledEmerald),
    'tierLed'
  );
  rangePip.position.set(0.018, 0.016, -0.015);
  opticSlot.add(opticRing, opticGlintRing, turretCap, rangePip);
  group.add(opticSlot);

  // 4. core_writing: Brushed champagne-gold Ace Core receiver plate + micro-bolts + conduit bar
  const coreSlot = new THREE.Group();
  coreSlot.name = 'slot_core_writing';
  const acePlate = tagLoadoutMesh(
    new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.034, 0.116, 2, 0.0015), mats.champagneGold),
    'tierTrim'
  );
  const aceBacker = tagLoadoutMesh(
    new THREE.Mesh(new RoundedBoxGeometry(0.005, 0.04, 0.124, 2, 0.0015), mats.matteHousing)
  );
  aceBacker.position.set(0.002, 0, 0);
  const aceConduit = tagLoadoutMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.0045, 0.088), mats.ledGold),
    'lv3Only'
  );
  aceConduit.position.set(-0.0015, 0, 0);
  const boltOffsets: [number, number][] = [
    [-0.048, 0.011],
    [0.048, 0.011],
    [-0.048, -0.011],
    [0.048, -0.011],
  ];
  for (const [bz, by] of boltOffsets) {
    const rivet = tagLoadoutMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 6), mats.cncSteel)
    );
    rivet.rotation.z = Math.PI / 2;
    rivet.position.set(-0.0025, by, bz);
    coreSlot.add(rivet);
  }
  coreSlot.add(aceBacker, acePlate, aceConduit);
  group.add(coreSlot);

  return group;
}

function updateSlotTierMaterials(
  slotGroup: THREE.Object3D,
  level: number,
  mats: LoadoutAttachmentMaterials
): void {
  const safeLv = Math.max(0, Math.min(3, Math.floor(level || 0)));
  slotGroup.visible = safeLv > 0;
  if (safeLv <= 0) return;

  const trimMat =
    safeLv >= 3 ? mats.champagneGold : safeLv === 2 ? mats.bronzeTrim : mats.titaniumTrim;
  const ledMat = safeLv >= 3 ? mats.ledGold : safeLv === 2 ? mats.ledAmber : mats.ledEmerald;

  slotGroup.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const role = child.userData.__loadoutRole as string | undefined;
    if (role === 'tierTrim') {
      child.material = trimMat;
    } else if (role === 'tierLed') {
      child.material = ledMat;
    } else if (role === 'lv3Only') {
      child.visible = safeLv >= 3;
    } else if (role === 'opticGlint') {
      child.visible = safeLv >= 2;
    }
  });
}

/**
 * Idempotently attaches, repositions, tier-styles, or hides visible 3D Tactical Loadout
 * attachments on any built weapon root (`barrel_grammar` heavy compensator, `radar_listening`
 * side AN/PEQ radar box, `optic_reading` precision optic glint ring, and `core_writing`
 * brushed champagne-gold Ace Core receiver plate).
 * Safely skipped/hidden in WeChat Mini-Program learning mode or on `mp_star_decoder`.
 */
export function applyLoadoutAttachmentsToWeapon(
  weaponRoot: THREE.Object3D,
  levels?: Partial<Record<WeaponLoadoutSlotId, number>>
): void {
  if (!weaponRoot) return;

  weaponRoot.userData.__lastLoadoutLevels = levels ? { ...levels } : undefined;

  let host = weaponRoot.getObjectByName(LOADOUT_ATTACHMENTS_GROUP_NAME) as THREE.Group | undefined;

  // Never attach realistic firearm hardware onto WeChat MP sci-fi decoder
  if (isWeChatMpLearningMode() || weaponRoot.userData.__isMpStarDecoder) {
    if (host) host.visible = false;
    return;
  }

  const barrelLv = Math.max(0, Math.min(3, Math.floor(levels?.barrel_grammar ?? 0)));
  const radarLv = Math.max(0, Math.min(3, Math.floor(levels?.radar_listening ?? 0)));
  const opticLv = Math.max(0, Math.min(3, Math.floor(levels?.optic_reading ?? 0)));
  const coreLv = Math.max(0, Math.min(3, Math.floor(levels?.core_writing ?? 0)));

  if (barrelLv === 0 && radarLv === 0 && opticLv === 0 && coreLv === 0) {
    if (host) host.visible = false;
    return;
  }

  const mats = getLoadoutAttachmentMaterials();
  if (!host) {
    host = createLoadoutAttachmentsGroup(mats);
    weaponRoot.add(host);
  }
  host.visible = true;

  const { muzzle, laser, optic, isCompact } = resolveAttachmentAnchors(weaponRoot);
  const scaleMod = isCompact ? 0.78 : 1.0;

  const barrelSlot = host.getObjectByName('slot_barrel_grammar');
  if (barrelSlot) {
    barrelSlot.position.copy(muzzle);
    barrelSlot.scale.setScalar(scaleMod);
    updateSlotTierMaterials(barrelSlot, barrelLv, mats);
  }

  const radarSlot = host.getObjectByName('slot_radar_listening');
  if (radarSlot) {
    radarSlot.position.set(
      Math.max(0.032, Math.abs(laser.x) + 0.004),
      laser.y,
      isCompact ? Math.max(-0.14, laser.z) : Math.min(-0.18, laser.z)
    );
    radarSlot.scale.setScalar(scaleMod);
    updateSlotTierMaterials(radarSlot, radarLv, mats);
  }

  const opticSlot = host.getObjectByName('slot_optic_reading');
  if (opticSlot) {
    opticSlot.position.set(optic.x, optic.y, optic.z);
    opticSlot.scale.setScalar(isCompact ? 0.72 : 1.0);
    updateSlotTierMaterials(opticSlot, opticLv, mats);
  }

  const coreSlot = host.getObjectByName('slot_core_writing');
  if (coreSlot) {
    coreSlot.position.set(isCompact ? -0.02 : -0.028, 0.024, isCompact ? -0.04 : -0.078);
    coreSlot.scale.setScalar(scaleMod);
    updateSlotTierMaterials(coreSlot, coreLv, mats);
  }
  optimizeSceneMaterialsForTier(weaponRoot);
}


