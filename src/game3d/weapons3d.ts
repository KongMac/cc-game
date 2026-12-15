import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TacticalWeaponSpec } from '../data/gameCatalog';

type WeaponArchetype = TacticalWeaponSpec['archetype'];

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
  opticGlassCyan: THREE.MeshStandardMaterial;
  opticGlassEmerald: THREE.MeshStandardMaterial;
  opticGlassAmber: THREE.MeshStandardMaterial;
  gloveFabric: THREE.MeshStandardMaterial;
  gloveArmor: THREE.MeshStandardMaterial;
  sleeveCamo: THREE.MeshStandardMaterial;
  railGlow: THREE.MeshStandardMaterial;
  copperCoil: THREE.MeshStandardMaterial;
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

  cachedPalette = {
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x455160,
      metalness: 0.88,
      roughness: 0.26,
      bumpMap: brushed,
      bumpScale: 0.005,
      roughnessMap: brushed,
    }),
    matteReceiver: new THREE.MeshStandardMaterial({
      color: 0x262e38,
      metalness: 0.76,
      roughness: 0.36,
      bumpMap: fineGrain,
      bumpScale: 0.004,
    }),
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
  };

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
 * Helper: Curved 30-round STANAG/PMAG magazine via ExtrudeGeometry.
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
 * Helper: EOTech Holographic Reflex Sight with glowing floating reticle dot.
 */
function addHoloOptic(
  parent: THREE.Group,
  yMount: number,
  zPos: number,
  reticleColor: number,
  pal: WeaponPBRPalette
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
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.036), pal.opticGlassCyan);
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

/**
 * Build a high-detail PBR 3D weapon model for any of the 6 Delta Lexicon firearms.
 * Coordinate convention: barrel points toward -Z, top is +Y, ejection port on +X right side.
 */
export function buildTacticalWeapon3D(archetype: WeaponArchetype): BuiltWeapon3D {
  const pal = getWeaponPalette();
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

    // Quad-rail RIS handguard
    const handguard = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.056, 0.29, 3, 0.006), pal.gunmetal);
    handguard.position.set(0, 0.024, -0.26);
    root.add(handguard);

    // Cooling vents along handguard sides
    for (let i = 0; i < 6; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.022), pal.polymer);
      vent.position.set(0, 0.024, -0.15 - i * 0.042);
      root.add(vent);
    }

    // Angled tactical foregrip
    const afg = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.044, 0.11, 2, 0.006), pal.polymer);
    afg.position.set(0, -0.02, -0.27);
    afg.rotation.x = 0.2;
    root.add(afg);

    // Full-length top Picatinny rail
    addPicatinnyRail(root, 0.145, -0.395, 0.052, 0.026, pal.matteReceiver);

    // Buffer tube + crane buttstock
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 16), pal.gunmetal);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.022, 0.27);
    root.add(bufferTube);

    const stockBody = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.11, 0.18, 3, 0.008), pal.polymer);
    stockBody.position.set(0, -0.015, 0.34);
    root.add(stockBody);

    // Animated steel bolt carrier + ejection port
    const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.022, 0.088, 2, 0.002), pal.chrome);
    bolt.position.set(0.024, 0.028, 0.01);
    boltGroup.add(bolt);

    ejectPoint.position.set(0.036, 0.03, 0.01);
    root.add(ejectPoint);

    addPistolGrip(root, 0.09, -0.036, pal);
    addCurvedMagazine(magGroup, -0.055, -0.068, 0.19, 0.036, 0.028, pal.gunmetal, pal.polymer);
    muzzlePoint = addBarrelAndMuzzle(root, -0.4, 0.21, 0.026, 0.012, 'flashhider', pal);
    laserOrigin = addLaserModule(root, 0.038, 0.024, -0.32, 0x2dd48a, pal);
    reticleGlow = addHoloOptic(root, 0.068, -0.02, 0x2dd48a, pal);

    gripZ = 0.09;
    supportZ = -0.27;
    supportY = -0.01;
    adsOffset = new THREE.Vector3(0, -0.109, -0.34);
  } else if (archetype === 'mp5') {
    // HK MP5SD tubular receiver + ribbed integral suppressor
    const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 20), pal.matteReceiver);
    upperTube.rotation.x = Math.PI / 2;
    upperTube.position.set(0, 0.026, -0.04);
    root.add(upperTube);

    const lowerRec = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.05, 0.25, 3, 0.006), pal.polymer);
    lowerRec.position.set(0, -0.016, 0.015);
    root.add(lowerRec);

    // Iconic ribbed rubber integral suppressor shroud
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.24, 22), pal.polymer);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.02, -0.26);
    root.add(shroud);
    for (let i = 0; i < 8; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0028, 8, 22), pal.gunmetal);
      rib.position.set(0, 0.02, -0.16 - i * 0.026);
      root.add(rib);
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

    // Claw rail + micro red-dot
    addPicatinnyRail(root, 0.08, -0.11, 0.048, 0.022, pal.gunmetal);
    reticleGlow = addHoloOptic(root, 0.064, -0.015, 0x38bdf8, pal);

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
  } else if (archetype === 'hk416') {
    // Elevated HK416 monolithic billet receiver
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
    root.add(accentTrim);

    // Vertical stubby foregrip
    const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.082, 14), pal.polymer);
    vfg.position.set(0, -0.044, -0.27);
    root.add(vfg);

    addPicatinnyRail(root, 0.15, -0.42, 0.058, 0.026, pal.gunmetal);

    // HK416 sloped tactical stock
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
    // Brass witness stripe on PMAG
    const witness = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.075, 0.012), pal.brass);
    witness.position.set(0, -0.14, -0.078);
    magGroup.add(witness);

    muzzlePoint = addBarrelAndMuzzle(root, -0.42, 0.12, 0.028, 0.012, 'suppressor', pal);
    laserOrigin = addLaserModule(root, 0.038, 0.026, -0.34, 0x38bdf8, pal);
    reticleGlow = addTacticalScope(root, 0.072, -0.02, 0.17, 0.026, pal.opticGlassCyan, 0x38bdf8, pal);

    gripZ = 0.095;
    supportZ = -0.27;
    supportY = -0.02;
    adsOffset = new THREE.Vector3(0, -0.12, -0.32);
  } else if (archetype === 'scarh') {
    // FN SCAR-H heavy 7.62mm Desert FDE monolithic upper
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

    // Iconic SCAR-H heavy folding Ugg-boot stock with adjustable cheek riser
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

    // Straight heavy 7.62×51mm SCAR-H battle rifle magazine
    const heavyMag = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.185, 0.088, 2, 0.004), pal.fde);
    heavyMag.position.set(0, -0.132, -0.072);
    heavyMag.rotation.x = 0.06;
    magGroup.add(heavyMag);

    addPistolGrip(root, 0.1, -0.038, pal);
    muzzlePoint = addBarrelAndMuzzle(root, -0.39, 0.26, 0.032, 0.014, 'tankbrake', pal);
    laserOrigin = addLaserModule(root, 0.04, 0.03, -0.32, 0xe5a93c, pal);
    reticleGlow = addTacticalScope(root, 0.084, -0.03, 0.25, 0.028, pal.opticGlassAmber, 0xe5a93c, pal);

    gripZ = 0.1;
    supportZ = -0.26;
    supportY = 0.0;
    adsOffset = new THREE.Vector3(0, -0.135, -0.32);
  } else if (archetype === 'awm') {
    // Accuracy International AWM .338 Lapua OD-Green Thumbhole Sniper Chassis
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

    // Detachable .338 Lapua box magazine
    const mag = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.115, 0.098, 2, 0.004), pal.matteReceiver);
    mag.position.set(0, -0.088, -0.065);
    magGroup.add(mag);

    // Folded steel sniper bipod legs under forend
    for (const bx of [-0.032, 0.032]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 10), pal.gunmetal);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(bx, -0.035, -0.34);
      root.add(leg);
    }

    // Trigger & guard
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.008, 0.075, 2, 0.002), pal.matteReceiver);
    guard.position.set(0, -0.076, 0.04);
    root.add(guard);

    // Long heavy fluted free-floating .338 Lapua barrel + 3-chamber sniper brake!
    muzzlePoint = addBarrelAndMuzzle(root, -0.15, 0.56, 0.046, 0.016, 'sniperbrake', pal);
    laserOrigin = addLaserModule(root, 0.038, 0.032, -0.36, 0x2dd48a, pal);
    // Large 12x Variable Sniper Optic
    reticleGlow = addTacticalScope(root, 0.082, -0.02, 0.34, 0.036, pal.opticGlassEmerald, 0x2dd48a, pal);

    gripZ = 0.08;
    supportZ = -0.31;
    supportY = -0.01;
    hipOffset = new THREE.Vector3(0.25, -0.23, -0.56);
    adsOffset = new THREE.Vector3(0, -0.142, -0.28);
  } else {
    // RAILGUN-X: Futuristic Military-Industrial 12MJ Electromagnetic Accelerator
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.096, 0.42, 3, 0.009), pal.carbon);
    body.position.set(0, 0.018, 0.08);
    root.add(body);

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

  // Enable subtle shadow casting on all weapon meshes
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Attach tactical operator gloved hands (shown in FPS combat, hidden in 360° Gunsmith Showroom!)
  const handsGroup = buildOperatorHands(pal, gripZ, supportZ, supportY);
  root.add(handsGroup);

  return {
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
  };
}

/**
 * Dynamically applies a Silver / Purple / Gold / Red PBR rarity finish onto any built 3D firearm,
 * preserving operator gloved hands and optic glass clarity!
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
  if (skin.id === 'default') return;

  const isMetalTier = skin.id === 'silver' || skin.id === 'gold';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin.bodyHex,
    metalness: isMetalTier ? 0.92 : 0.78,
    roughness: isMetalTier ? 0.18 : 0.28,
  });
  const receiverMat = new THREE.MeshStandardMaterial({
    color: skin.receiverHex,
    metalness: 0.72,
    roughness: 0.32,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    emissive: skin.emissiveHex,
    emissiveIntensity: skin.id === 'red' ? 1.45 : skin.id === 'purple' ? 1.25 : 0.75,
    metalness: 0.85,
    roughness: 0.2,
  });

  const isDescendantOf = (obj: THREE.Object3D, ancestor: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === ancestor) return true;
      cur = cur.parent;
    }
    return false;
  };

  let meshIdx = 0;
  built.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (isDescendantOf(obj, built.handsGroup)) return;
    if (obj === built.reticleGlow) return;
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
}
