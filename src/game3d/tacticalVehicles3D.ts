import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  mountGlbSwap,
  type GlbInstanceResult,
  type GlbSwapHandle,
} from './glbLoader';
import { applyPBRTextureSetToMaterial } from './PhotorealPBR';

// ============================================================================
// PUBLIC INTERFACES & TYPES
// ============================================================================

export type AircraftVariant = 'gunship' | 'jet_drone';

export interface TankRig3D {
  root: THREE.Group;
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  cannonGroup: THREE.Group;
  barrelRecoilGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  weakCoreMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  weakHitbox: THREE.Mesh;
  wheels: THREE.Object3D[];
  trackTexture: THREE.CanvasTexture;
  hpBarAnchor: THREE.Object3D;
  dispose: () => void;
}

export interface AircraftRig3D {
  variant: AircraftVariant;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
  afterburners: THREE.Mesh[];
  muzzlePoint: THREE.Object3D;
  weakCoreMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  weakHitbox: THREE.Mesh;
  hpBarAnchor: THREE.Object3D;
  dispose: () => void;
}

export interface TacticalFXHandle {
  group: THREE.Group;
  /** Advance effect by `dt` seconds. Returns `true` while active, `false` once finished & auto-disposed. */
  update: (dt: number) => boolean;
  /** Immediately detach from scene and dispose all GPU resources owned by this effect instance. */
  dispose: () => void;
}

export interface ShowcaseVehicleHandle3D {
  root: THREE.Group;
  update: (dt: number, t: number) => void;
  dispose: () => void;
}

// ============================================================================
// SHARED PBR MATERIAL PALETTE & PROCEDURAL CANVAS TEXTURES
// ============================================================================

interface VehiclePBRPalette {
  armorPlate: THREE.MeshStandardMaterial;
  armorDark: THREE.MeshStandardMaterial;
  gunmetal: THREE.MeshStandardMaterial;
  chromeSteel: THREE.MeshStandardMaterial;
  eraBlock: THREE.MeshStandardMaterial;
  rubberTrack: THREE.MeshStandardMaterial;
  stealthHull: THREE.MeshStandardMaterial;
  stealthTrim: THREE.MeshStandardMaterial;
  canopyGlass: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshBasicMaterial;
  exhaustGlow: THREE.MeshStandardMaterial;
  navRed: THREE.MeshBasicMaterial;
  navGreen: THREE.MeshBasicMaterial;
  hexShieldTex: THREE.CanvasTexture;
  sonarScanTex: THREE.CanvasTexture;
  radialGlowTex: THREE.CanvasTexture;
  smokePuffTex: THREE.CanvasTexture;
  trackCanvas: HTMLCanvasElement;
}

let cachedPalette: VehiclePBRPalette | null = null;

function createArmorBumpMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle rolled steel horizontal grain
    let s = 20261;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967295;
    };
    for (let y = 0; y < 256; y++) {
      const v = 120 + Math.floor((rand() - 0.5) * 20);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 1);
    }

    // Welded composite armor panel seams
    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();

    // Recessed armor bolts along seams
    ctx.fillStyle = '#b8b8b8';
    for (let i = 20; i < 256; i += 36) {
      ctx.beginPath();
      ctx.arc(i, 16, 3, 0, Math.PI * 2);
      ctx.arc(i, 240, 3, 0, Math.PI * 2);
      ctx.arc(16, i, 3, 0, Math.PI * 2);
      ctx.arc(240, i, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createTrackTreadCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2028';
    ctx.fillRect(0, 0, 256, 128);

    // Repeating steel track shoes + rubber road pads along U (horizontal X = track travel direction)
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = '#333d4a';
      ctx.fillRect(x + 3, 6, 22, 116);
      ctx.fillStyle = '#0f141a';
      ctx.fillRect(x + 7, 14, 14, 42);
      ctx.fillRect(x + 7, 72, 14, 42);
      // Center steel guide horn rib
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + 2, 59, 26, 10);
      // Link hinge groove
      ctx.fillStyle = '#090d12';
      ctx.fillRect(x + 27, 0, 5, 128);
    }
  }
  return c;
}

function createHexShieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(0, 0, 256, 256);

    const r = 20;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
    ctx.lineWidth = 2.2;

    for (let col = -1; col < 12; col++) {
      for (let row = -1; row < 10; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + Math.cos(ang) * (r - 1.2);
          const py = cy + Math.sin(ang) * (r - 1.2);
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
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSonarScanTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Vertical gradient: strongest cyan glow near the advancing ground rim (bottom of hemisphere UV)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(34, 211, 238, 0.04)');
    grad.addColorStop(0.55, 'rgba(34, 211, 238, 0.22)');
    grad.addColorStop(0.88, 'rgba(103, 232, 249, 0.72)');
    grad.addColorStop(1.0, 'rgba(224, 242, 254, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Tactical sonar latitude & longitude grid lines
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.52)';
    ctx.lineWidth = 2;
    for (let y = 32; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.32, 'rgba(255, 224, 130, 0.78)');
    g.addColorStop(0.7, 'rgba(255, 115, 29, 0.28)');
    g.addColorStop(1.0, 'rgba(255, 60, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 128, 128);

    let s = 88421;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967295;
    };
    for (let i = 0; i < 60; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 10 + rand() * 24;
      const shade = 158 + Math.floor(rand() * 72);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, `rgba(${shade}, ${shade + 6}, ${shade + 12}, 0.45)`);
      g.addColorStop(1, `rgba(${shade}, ${shade + 6}, ${shade + 12}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getVehiclePalette(): VehiclePBRPalette {
  if (cachedPalette) return cachedPalette;

  const armorBump = createArmorBumpMap();
  const trackCanvas = createTrackTreadCanvas();

  const armorPlateMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c6e,
    metalness: 0.72,
    roughness: 0.34,
    bumpMap: armorBump,
    bumpScale: 0.018,
  });
  const armorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x283342,
    metalness: 0.78,
    roughness: 0.3,
    bumpMap: armorBump,
    bumpScale: 0.014,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4654,
    metalness: 0.88,
    roughness: 0.24,
    bumpMap: armorBump,
    bumpScale: 0.01,
  });
  applyPBRTextureSetToMaterial(armorPlateMat, 'steel_deck_industrial', 2, 2, 0.55, {
    applyAlbedo: false,
    envMapIntensity: 1.15,
  });
  applyPBRTextureSetToMaterial(armorDarkMat, 'steel_deck_industrial', 2, 2, 0.45, {
    applyAlbedo: false,
    envMapIntensity: 1.1,
  });
  applyPBRTextureSetToMaterial(gunmetalMat, 'gunmetal_brushed', 2, 2, 0.45, {
    applyAlbedo: false,
    envMapIntensity: 1.25,
  });

  cachedPalette = {
    armorPlate: armorPlateMat,
    armorDark: armorDarkMat,
    gunmetal: gunmetalMat,
    chromeSteel: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.92,
      roughness: 0.18,
    }),
    eraBlock: new THREE.MeshStandardMaterial({
      color: 0x566858,
      metalness: 0.42,
      roughness: 0.48,
      bumpMap: armorBump,
      bumpScale: 0.012,
    }),
    rubberTrack: new THREE.MeshStandardMaterial({
      color: 0x1e252e,
      metalness: 0.25,
      roughness: 0.78,
    }),
    stealthHull: new THREE.MeshStandardMaterial({
      color: 0x384658,
      metalness: 0.76,
      roughness: 0.28,
      bumpMap: armorBump,
      bumpScale: 0.012,
    }),
    stealthTrim: new THREE.MeshStandardMaterial({
      color: 0x1c2532,
      metalness: 0.84,
      roughness: 0.24,
    }),
    canopyGlass: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.7,
      metalness: 0.65,
      roughness: 0.08,
      transparent: true,
      opacity: 0.82,
    }),
    headlightGlow: new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      toneMapped: false,
    }),
    exhaustGlow: new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      metalness: 0.4,
      roughness: 0.3,
    }),
    navRed: new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false }),
    navGreen: new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false }),
    hexShieldTex: createHexShieldTexture(),
    sonarScanTex: createSonarScanTexture(),
    radialGlowTex: createRadialGlowTexture(),
    smokePuffTex: createSmokePuffTexture(),
    trackCanvas,
  };

  armorBump.userData.__sharedResource = true;
  for (const val of Object.values(cachedPalette)) {
    if (val instanceof THREE.Material || val instanceof THREE.Texture) {
      val.userData.__sharedResource = true;
    }
  }

  return cachedPalette;
}

// ============================================================================
// INTERNAL HELPERS (ZERO-ALLOCATION SCRATCH MATH & CLEAN DISPOSAL)
// ============================================================================

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpMatrix = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _tmpEuler = new THREE.Euler();

function wrapAngleRad(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function createHexShieldMesh(
  radius: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  yOffset: number,
  zOffset: number,
  hexTex: THREE.CanvasTexture,
  ownedGeos: THREE.BufferGeometry[],
  ownedMats: THREE.Material[]
): THREE.Mesh {
  const domeGeo = new THREE.IcosahedronGeometry(radius, 2);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    map: hexTex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const shieldMesh = new THREE.Mesh(domeGeo, domeMat);
  shieldMesh.scale.set(scaleX, scaleY, scaleZ);
  shieldMesh.position.set(0, yOffset, zOffset);

  // Subtle geodesic energy lattice child (inherits parent `.visible` automatically)
  const wireGeo = new THREE.IcosahedronGeometry(radius * 1.012, 1);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    wireframe: true,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  shieldMesh.add(wireMesh);

  ownedGeos.push(domeGeo, wireGeo);
  ownedMats.push(domeMat, wireMat);
  return shieldMesh;
}

function createWeakCoreMaterial(accentHex: number): THREE.MeshStandardMaterial {
  const coreColor = new THREE.Color(0xfacc15).lerp(new THREE.Color(accentHex), 0.22);
  return new THREE.MeshStandardMaterial({
    color: coreColor,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.6,
    metalness: 0.25,
    roughness: 0.14,
    toneMapped: false,
  });
}

function createAccentMaterial(accentHex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.9,
    metalness: 0.6,
    roughness: 0.25,
  });
}

function createInvisibleHitbox(
  geometry: THREE.BufferGeometry,
  userData: Record<string, unknown>,
  ownedGeos: THREE.BufferGeometry[],
  ownedMats: THREE.Material[]
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ visible: false });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.userData = userData;
  ownedGeos.push(geometry);
  ownedMats.push(mat);
  return mesh;
}

function buildDisposeFn(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[] = []
): () => void {
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const tx of texs) tx.dispose();
  };
}

// ============================================================================
// 1. MAIN BATTLE TANK BOSS 3D (~3.4m wide × 2.3m tall × 4.6m long, +Z forward)
// ============================================================================

interface TankAnimState {
  prevWorldPos: THREE.Vector3;
  hasPrevPos: boolean;
  initialized: boolean;
}

/**
 * Builds a high-detail PBR tactical Main Battle Tank Boss (~3.4m W × 2.3m H × 4.6m L).
 * Local coordinate convention: +Z forward, +Y up, grounded at y = 0.
 * `shieldMesh` defaults to `visible = true`; toggle `rig.shieldMesh.visible` as Boss shield layers change.
 */
export function buildTankBoss3D(accentHex = 0xf59e0b): TankRig3D {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const accentMat = trackMat(createAccentMaterial(accentHex));
  const weakCoreMat = trackMat(createWeakCoreMaterial(accentHex));

  // Per-tank scrolling tread texture (lightweight view over shared canvas)
  const trackTexture = new THREE.CanvasTexture(pal.trackCanvas);
  trackTexture.wrapS = THREE.RepeatWrapping;
  trackTexture.wrapT = THREE.RepeatWrapping;
  trackTexture.repeat.set(1.5, 1.55);
  trackTexture.colorSpace = THREE.SRGBColorSpace;
  ownedTexs.push(trackTexture);

  const trackTreadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTexture,
      bumpMap: trackTexture,
      bumpScale: 0.028,
      metalness: 0.35,
      roughness: 0.72,
    })
  );

  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  root.add(hullGroup);

  // ---- Twin Armored Track Assemblies (outer width = 3.38m, length = 4.56m) ----
  const trackProfile = new THREE.Shape();
  trackProfile.moveTo(-2.12, 0.035);
  trackProfile.lineTo(2.06, 0.035);
  trackProfile.lineTo(2.28, 0.44);
  trackProfile.lineTo(2.22, 0.84);
  trackProfile.lineTo(-2.22, 0.84);
  trackProfile.lineTo(-2.28, 0.44);
  trackProfile.closePath();

  const trackExtrudeGeo = trackGeo(
    new THREE.ExtrudeGeometry(trackProfile, {
      depth: 0.64,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    })
  );
  trackExtrudeGeo.rotateY(-Math.PI / 2);
  trackExtrudeGeo.translate(0.32, 0, 0);

  for (const side of [-1, 1]) {
    const trackMesh = new THREE.Mesh(trackExtrudeGeo, trackTreadMat);
    trackMesh.position.set(side * 1.33, 0, 0);
    hullGroup.add(trackMesh);

    // Armored ballistic side skirt overhanging upper track run
    const skirt = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.14, 0.46, 4.46, 2, 0.025)),
      pal.armorDark
    );
    skirt.position.set(side * 1.66, 0.76, 0);
    hullGroup.add(skirt);

    // Glowing faction trim strip along side skirt
    const sideTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.07, 3.6)),
      accentMat
    );
    sideTrim.position.set(side * 1.73, 0.86, 0);
    hullGroup.add(sideTrim);
  }

  // ---- 5 Pairs of Heavy Armored Road Wheels + Hubs ----
  const wheels: THREE.Object3D[] = [];
  const roadWheelGeo = trackGeo(new THREE.CylinderGeometry(0.31, 0.31, 0.72, 14));
  roadWheelGeo.rotateZ(Math.PI / 2);
  const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.75, 10));
  hubCapGeo.rotateZ(Math.PI / 2);

  const wheelZs = [-1.64, -0.82, 0.0, 0.82, 1.64];
  for (const wz of wheelZs) {
    for (const side of [-1, 1]) {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(side * 1.33, 0.34, wz);
      wheelPivot.add(new THREE.Mesh(roadWheelGeo, pal.rubberTrack));
      wheelPivot.add(new THREE.Mesh(hubCapGeo, pal.gunmetal));
      hullGroup.add(wheelPivot);
      wheels.push(wheelPivot);
    }
  }

  // ---- Main Armored Hull + Sloped Composite Front Glacis ----
  const centralHull = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(2.14, 0.72, 3.86, 2, 0.05)),
    pal.armorPlate
  );
  centralHull.position.set(0, 0.84, -0.22);
  hullGroup.add(centralHull);

  // Sloped upper composite front glacis (+Z nose wedge)
  const frontGlacis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(2.18, 0.26, 1.46, 2, 0.04)),
    pal.armorPlate
  );
  frontGlacis.position.set(0, 0.94, 1.66);
  frontGlacis.rotation.x = 0.41;
  hullGroup.add(frontGlacis);

  // Sloped lower glacis belly armor
  const lowerGlacis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(2.12, 0.22, 0.78, 2, 0.03)),
    pal.armorDark
  );
  lowerGlacis.position.set(0, 0.48, 2.08);
  lowerGlacis.rotation.x = -0.64;
  hullGroup.add(lowerGlacis);

  // Front armored mudguards + twin LED combat headlights
  const fenderGeo = trackGeo(new RoundedBoxGeometry(0.72, 0.14, 0.62, 2, 0.025));
  const lampGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.08));
  for (const side of [-1, 1]) {
    const fender = new THREE.Mesh(fenderGeo, pal.armorDark);
    fender.position.set(side * 1.33, 0.95, 2.12);
    fender.rotation.x = 0.25;
    hullGroup.add(fender);

    const lamp = new THREE.Mesh(lampGeo, pal.headlightGlow);
    lamp.position.set(side * 1.18, 0.99, 2.32);
    hullGroup.add(lamp);
  }

  // ---- Instanced Reactive Armor (ERA) Blocks (Front Glacis + Both Flank Skirts) ----
  const eraGeo = trackGeo(new RoundedBoxGeometry(0.46, 0.14, 0.34, 2, 0.02));
  const eraCount = 16; // 4 front glacis + 6 left flank + 6 right flank
  const eraInst = new THREE.InstancedMesh(eraGeo, pal.eraBlock, eraCount);
  let eraIdx = 0;

  // Front glacis ERA row
  for (let i = 0; i < 4; i++) {
    _tmpPos.set(-0.78 + i * 0.52, 1.07, 1.72);
    _tmpEuler.set(0.41, 0, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(1, 1, 1);
    _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
    eraInst.setMatrixAt(eraIdx++, _tmpMatrix);
  }
  // Left & right flank skirt ERA arrays
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      _tmpPos.set(side * 1.73, 0.68, -1.55 + i * 0.62);
      _tmpEuler.set(0, Math.PI / 2, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(1.05, 1.45, 0.55);
      _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
      eraInst.setMatrixAt(eraIdx++, _tmpMatrix);
    }
  }
  eraInst.instanceMatrix.needsUpdate = true;
  hullGroup.add(eraInst);

  // ---- Rear Engine Deck Louvres + Twin Glowing Exhaust Vents ----
  const engineDeck = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.94, 0.16, 1.12, 2, 0.03)),
    pal.armorDark
  );
  engineDeck.position.set(0, 1.24, -1.62);
  hullGroup.add(engineDeck);

  const exhaustGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.22, 0.12));
  for (const side of [-1, 1]) {
    const vent = new THREE.Mesh(exhaustGeo, pal.exhaustGlow);
    vent.position.set(side * 0.58, 0.98, -2.18);
    hullGroup.add(vent);
  }

  // ---- Independently Rotating Turret Group ----
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 1.22, 0.08);
  hullGroup.add(turretGroup);

  // Turret ring collar
  const turretRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.96, 1.04, 0.16, 18)),
    pal.gunmetal
  );
  turretRing.position.set(0, 0.08, 0);
  turretGroup.add(turretRing);

  // Angular composite MBT turret body (extruded arrowhead wedge profile)
  const turretShape = new THREE.Shape();
  turretShape.moveTo(-0.96, -1.48); // rear left bustle
  turretShape.lineTo(0.96, -1.48);  // rear right bustle
  turretShape.lineTo(1.18, 0.18);   // right side shoulder
  turretShape.lineTo(0.72, 1.22);   // right arrowhead cheek
  turretShape.lineTo(-0.72, 1.22);  // left arrowhead cheek
  turretShape.lineTo(-1.18, 0.18);  // left side shoulder
  turretShape.closePath();

  const turretHullGeo = trackGeo(
    new THREE.ExtrudeGeometry(turretShape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.07,
      bevelThickness: 0.07,
    })
  );
  // Rotate shape so XY planform lies flat in XZ with +Y shape going to +Z forward
  turretHullGeo.rotateX(Math.PI / 2);
  const turretBody = new THREE.Mesh(turretHullGeo, pal.armorPlate);
  turretBody.position.set(0, 0.72, 0);
  turretGroup.add(turretBody);

  // Sloped arrowhead composite cheek ERA plates + tactical accent chevron stripes
  const cheekGeo = trackGeo(new RoundedBoxGeometry(0.22, 0.44, 1.05, 2, 0.03));
  const accentCheekGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.1, 0.92));
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, pal.eraBlock);
    cheek.position.set(side * 0.98, 0.42, 0.66);
    cheek.rotation.y = side * -0.4;
    turretGroup.add(cheek);

    const stripe = new THREE.Mesh(accentCheekGeo, accentMat);
    stripe.position.set(side * 1.12, 0.56, 0.62);
    stripe.rotation.y = side * -0.4;
    turretGroup.add(stripe);
  }

  // Rear turret bustle ammo stowage rack + whip antenna
  const bustleRack = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.76, 0.34, 0.44, 2, 0.03)),
    pal.armorDark
  );
  bustleRack.position.set(0, 0.48, -1.62);
  turretGroup.add(bustleRack);

  const antenna = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.022, 0.92, 6)),
    pal.chromeSteel
  );
  antenna.position.set(-0.78, 1.12, -1.32);
  antenna.rotation.x = -0.1;
  turretGroup.add(antenna);

  // Twin 3-tube Smoke Grenade Discharger Clusters on turret flanks (1 InstancedMesh = 1 draw call)
  const smokeTubeGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.3, 8));
  const smokeInst = new THREE.InstancedMesh(smokeTubeGeo, pal.gunmetal, 6);
  let smokeIdx = 0;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      _tmpPos.set(side * (1.16 + k * 0.04), 0.54 + k * 0.05, 0.12 - k * 0.1);
      _tmpEuler.set(0.65, side * (0.42 + k * 0.12), side * -0.25);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(1, 1, 1);
      _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
      smokeInst.setMatrixAt(smokeIdx++, _tmpMatrix);
    }
  }
  smokeInst.instanceMatrix.needsUpdate = true;
  turretGroup.add(smokeInst);

  // Gunner thermal optic housing (right turret roof)
  const opticBox = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.32, 0.24, 0.36, 2, 0.03)),
    pal.armorDark
  );
  opticBox.position.set(0.56, 0.88, 0.42);
  turretGroup.add(opticBox);
  const opticLens = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.04)),
    pal.canopyGlass
  );
  opticLens.position.set(0.56, 0.88, 0.6);
  turretGroup.add(opticLens);

  // ---- Glowing Golden/Cyan Turret Hatch Weak-Point Core (2.2× Crit!) ----
  const hatchRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 0.16, 16)),
    pal.armorDark
  );
  hatchRing.position.set(0, 0.82, -0.22);
  turretGroup.add(hatchRing);

  const weakCoreMesh = new THREE.Mesh(
    trackGeo(new THREE.IcosahedronGeometry(0.32, 1)),
    weakCoreMat
  );
  weakCoreMesh.position.set(0, 1.04, -0.22);
  turretGroup.add(weakCoreMesh);

  // Rear turret glowing power vent synced to weakCoreMat for flanking shots
  const rearCoreBar = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.12, 0.16, 0.14, 2, 0.03)),
    weakCoreMat
  );
  rearCoreBar.position.set(0, 0.5, -1.86);
  turretGroup.add(rearCoreBar);

  // ---- Main Cannon Assembly (Pitchable + Recoilable Barrel + Fume Extractor + Coaxial MG) ----
  const cannonGroup = new THREE.Group();
  cannonGroup.position.set(0, 0.42, 1.06);
  turretGroup.add(cannonGroup);

  const mantlet = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.74, 0.42, 0.52, 2, 0.04)),
    pal.armorDark
  );
  mantlet.position.set(0, 0, 0.08);
  cannonGroup.add(mantlet);

  const barrelRecoilGroup = new THREE.Group();
  cannonGroup.add(barrelRecoilGroup);

  // Long 125mm smoothbore main barrel (+Z forward)
  const mainBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.088, 0.115, 2.68, 16)),
    pal.gunmetal
  );
  mainBarrel.rotation.x = Math.PI / 2;
  mainBarrel.position.set(0, 0.02, 1.44);
  barrelRecoilGroup.add(mainBarrel);

  // Fume extractor (bore evacuator bulge mid-barrel)
  const fumeExtractor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.64, 16)),
    pal.armorDark
  );
  fumeExtractor.rotation.x = Math.PI / 2;
  fumeExtractor.position.set(0, 0.02, 1.32);
  barrelRecoilGroup.add(fumeExtractor);

  // Machined retaining collars & muzzle reference brake
  const muzzleBrake = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.24, 0.22, 0.34, 2, 0.03)),
    pal.armorDark
  );
  muzzleBrake.position.set(0, 0.02, 2.72);
  barrelRecoilGroup.add(muzzleBrake);

  const muzzleRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.105, 0.02, 8, 16)),
    accentMat
  );
  muzzleRing.position.set(0, 0.02, 2.54);
  barrelRecoilGroup.add(muzzleRing);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, 2.94);
  barrelRecoilGroup.add(muzzlePoint);

  // Coaxial 7.62mm machine gun mounted right of main mantlet
  const coaxReceiver = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.12, 0.12, 0.44, 2, 0.02)),
    pal.armorDark
  );
  coaxReceiver.position.set(0.32, 0.02, 0.34);
  cannonGroup.add(coaxReceiver);

  const coaxBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 8)),
    pal.chromeSteel
  );
  coaxBarrel.rotation.x = Math.PI / 2;
  coaxBarrel.position.set(0.32, 0.02, 0.78);
  cannonGroup.add(coaxBarrel);

  // ---- Translucent Hexagonal Boss Energy Shield Dome ----
  const shieldMesh = createHexShieldMesh(
    2.95,
    1.04,
    0.76,
    1.16,
    1.34,
    0.1,
    pal.hexShieldTex,
    ownedGeos,
    ownedMats
  );
  root.add(shieldMesh);

  // ---- Separate Raycast Hitboxes (Body + Turret Weak Spot) ----
  const bodyHitbox = createInvisibleHitbox(
    new THREE.BoxGeometry(3.6, 1.98, 4.78),
    { hitboxType: 'body', isWeakPoint: false, isHead: false, critMultiplier: 1 },
    ownedGeos,
    ownedMats
  );
  bodyHitbox.position.set(0, 1.0, 0);
  root.add(bodyHitbox);

  const weakHitbox = createInvisibleHitbox(
    new THREE.BoxGeometry(1.16, 0.92, 1.24),
    { hitboxType: 'weak', isWeakPoint: true, isHead: true, critMultiplier: 2.2 },
    ownedGeos,
    ownedMats
  );
  weakHitbox.position.set(0, 1.04, -0.22);
  turretGroup.add(weakHitbox);

  // Overhead HP bar anchor
  const hpBarAnchor = new THREE.Object3D();
  hpBarAnchor.position.set(0, 2.82, 0);
  root.add(hpBarAnchor);

  const animState: TankAnimState = {
    prevWorldPos: new THREE.Vector3(),
    hasPrevPos: false,
    initialized: true,
  };
  root.userData.__tankAnim = animState;

  // Tag procedural fallback meshes so hitboxes, weakCoreMesh, and shieldMesh stay visible
  hullGroup.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj !== weakCoreMesh &&
      obj !== shieldMesh &&
      obj !== bodyHitbox &&
      obj !== weakHitbox
    ) {
      obj.userData.__procFallback = true;
    }
  });

  const glbHost = new THREE.Group();
  glbHost.name = 'glb_tank_host';
  hullGroup.add(glbHost);

  const isTouchMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  let mountedGlb: GlbInstanceResult | null = null;
  const swapHandle: GlbSwapHandle = mountGlbSwap(
    glbHost,
    null,
    'models/vehicles/veh_mbt_tank.glb',
    (instance) => {
      mountedGlb = instance;
      hullGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData.__procFallback) {
          obj.visible = false;
        }
      });

      for (const m of instance.materialsBySlot.mat_accent || []) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.setHex(accentHex);
          m.needsUpdate = true;
        }
      }
      for (const m of instance.materialsBySlot.mat_emissive || []) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.setHex(accentHex);
          m.emissive.setHex(accentHex);
          m.needsUpdate = true;
        }
      }

      root.updateMatrixWorld(true);
      const tmpV = new THREE.Vector3();

      if (instance.pivots.pivot_turret) {
        instance.pivots.pivot_turret.getWorldPosition(tmpV);
        hullGroup.worldToLocal(tmpV);
        turretGroup.position.copy(tmpV);
        turretGroup.updateMatrixWorld(true);
        turretGroup.attach(instance.pivots.pivot_turret);
      }

      if (instance.pivots.pivot_cannon) {
        instance.pivots.pivot_cannon.getWorldPosition(tmpV);
        turretGroup.worldToLocal(tmpV);
        cannonGroup.position.copy(tmpV);
        cannonGroup.updateMatrixWorld(true);
        cannonGroup.attach(instance.pivots.pivot_cannon);
      }

      if (instance.pivots.pivot_barrel_recoil) {
        barrelRecoilGroup.position.set(0, 0, 0);
        barrelRecoilGroup.updateMatrixWorld(true);
        barrelRecoilGroup.attach(instance.pivots.pivot_barrel_recoil);
      }

      if (instance.pivots.pivot_muzzle) {
        instance.pivots.pivot_muzzle.getWorldPosition(tmpV);
        barrelRecoilGroup.worldToLocal(tmpV);
        muzzlePoint.position.copy(tmpV);
      }

      if (instance.pivots.pivot_weak_core) {
        instance.pivots.pivot_weak_core.getWorldPosition(tmpV);
        turretGroup.worldToLocal(tmpV);
        weakCoreMesh.position.copy(tmpV);
        weakHitbox.position.copy(tmpV);
      }
    },
    {
      applyGunmetalPbr: true,
      castShadow: true,
      receiveShadow: true,
      envMapIntensity: 1.18,
      isMobile: isTouchMobile,
      disposeFallbackOnSwap: false,
    }
  );

  const baseDispose = buildDisposeFn(ownedGeos, ownedMats, ownedTexs);

  return {
    root,
    hullGroup,
    turretGroup,
    cannonGroup,
    barrelRecoilGroup,
    muzzlePoint,
    weakCoreMesh,
    shieldMesh,
    bodyHitbox,
    weakHitbox,
    wheels,
    trackTexture,
    hpBarAnchor,
    dispose: () => {
      swapHandle.cancel();
      if (mountedGlb) {
        mountedGlb.pivots.pivot_turret?.parent?.remove(mountedGlb.pivots.pivot_turret);
        mountedGlb.pivots.pivot_cannon?.parent?.remove(mountedGlb.pivots.pivot_cannon);
        mountedGlb.pivots.pivot_barrel_recoil?.parent?.remove(
          mountedGlb.pivots.pivot_barrel_recoil
        );
        mountedGlb.dispose();
        mountedGlb = null;
      }
      baseDispose();
    },
  };
}

/**
 * Smoothly animates a Tank Boss rig: slews `turretGroup` toward `targetWorldPos`, pitches cannon,
 * drives barrel & hull recoil, pulses weak-point core & hex shield, and rolls tracks/road wheels.
 */
export function animateTankRig(
  rig: TankRig3D,
  dt: number,
  t: number,
  targetWorldPos: THREE.Vector3 | null,
  stunned = false,
  recoil = 0
): void {
  const safeDt = clamp(dt, 0, 0.1);
  const clampedRecoil = clamp(recoil, 0, 1);

  // Ensure world transforms are fresh after caller moves rig.root
  rig.root.updateMatrixWorld();

  // 1. Turret Yaw & Cannon Elevation Tracking
  if (stunned) {
    // Electrical short-circuit jitter & drooped cannon barrel
    rig.turretGroup.rotation.y += Math.sin(t * 26) * 0.012;
    const droopAlpha = 1 - Math.exp(-5 * safeDt);
    rig.cannonGroup.rotation.x += (0.14 - rig.cannonGroup.rotation.x) * droopAlpha;
  } else if (targetWorldPos) {
    _tmpVecA.copy(targetWorldPos);
    rig.root.worldToLocal(_tmpVecA);

    const dx = _tmpVecA.x - rig.turretGroup.position.x;
    const dz = _tmpVecA.z - rig.turretGroup.position.z;
    const horizDist = Math.hypot(dx, dz);

    if (horizDist > 0.05) {
      const desiredYaw = Math.atan2(dx, dz);
      const yawDiff = wrapAngleRad(desiredYaw - rig.turretGroup.rotation.y);
      const maxSlew = 2.6 * safeDt;
      rig.turretGroup.rotation.y += clamp(yawDiff, -maxSlew, maxSlew);

      // Pitch cannon slightly toward target height (+X rotation pitches +Z barrel down)
      const cannonY = rig.turretGroup.position.y + rig.cannonGroup.position.y;
      const dy = _tmpVecA.y - cannonY;
      const desiredPitch = clamp(-Math.atan2(dy, horizDist), -0.22, 0.13);
      const pitchAlpha = 1 - Math.exp(-6.5 * safeDt);
      rig.cannonGroup.rotation.x += (desiredPitch - rig.cannonGroup.rotation.x) * pitchAlpha;
    }
  } else {
    // Idle radar sweep when no target locked
    const sweepYaw = Math.sin(t * 0.65) * 0.55;
    rig.turretGroup.rotation.y += wrapAngleRad(sweepYaw - rig.turretGroup.rotation.y) * (1 - Math.exp(-3 * safeDt));
    rig.cannonGroup.rotation.x += (0 - rig.cannonGroup.rotation.x) * (1 - Math.exp(-4 * safeDt));
  }

  // 2. Heavy Cannon Recoil & Chassis Suspension Rock + Diesel Idle Thrum
  rig.barrelRecoilGroup.position.z = -clampedRecoil * 0.46;
  const idleVib = stunned ? 0 : Math.sin(t * 28) * 0.0055;
  rig.hullGroup.position.y = idleVib;
  rig.hullGroup.rotation.x = -clampedRecoil * 0.036;

  // 3. Glowing Weak-Point Core Pulse
  const coreMat = rig.weakCoreMesh.material as THREE.MeshStandardMaterial;
  if (stunned) {
    const flare = 0.5 + 0.5 * Math.sin(t * 14);
    coreMat.emissive.setHex(0xfacc15);
    coreMat.emissiveIntensity = 2.2 + flare * 1.6;
    rig.weakCoreMesh.scale.setScalar(1.08 + flare * 0.22);
    rig.weakCoreMesh.rotation.y += safeDt * 4.5;
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.4);
    coreMat.emissive.setHex(0x22d3ee);
    coreMat.emissiveIntensity = 1.25 + pulse * 0.75;
    rig.weakCoreMesh.scale.setScalar(0.96 + pulse * 0.1);
    rig.weakCoreMesh.rotation.y += safeDt * 1.4;
  }

  // 4. Hexagonal Boss Shield Rotation & Shimmer
  if (rig.shieldMesh.visible) {
    rig.shieldMesh.rotation.y += safeDt * 0.55;
    const shieldMat = rig.shieldMesh.material as THREE.MeshBasicMaterial;
    shieldMat.opacity = 0.22 + Math.sin(t * 4.2) * 0.07;
  }

  // 5. Track Tread Scroll & Road Wheel Spin Driven by Actual World Displacement
  const animState = rig.root.userData.__tankAnim as TankAnimState | undefined;
  if (animState) {
    rig.root.getWorldPosition(_tmpVecB);
    if (animState.hasPrevPos) {
      const moveX = _tmpVecB.x - animState.prevWorldPos.x;
      const moveZ = _tmpVecB.z - animState.prevWorldPos.z;
      const moveDist = Math.hypot(moveX, moveZ);
      if (moveDist > 0.0005) {
        // Determine forward vs reverse sign along tank's +Z facing vector
        const fwdX = Math.sin(rig.root.rotation.y);
        const fwdZ = Math.cos(rig.root.rotation.y);
        const dirSign = moveX * fwdX + moveZ * fwdZ >= 0 ? 1 : -1;
        const signedDist = moveDist * dirSign;

        rig.trackTexture.offset.x = (rig.trackTexture.offset.x - signedDist * 0.42) % 1;
        const wheelDelta = signedDist / 0.31;
        for (const w of rig.wheels) {
          w.rotation.x += wheelDelta;
        }
      }
    }
    animState.prevWorldPos.copy(_tmpVecB);
    animState.hasPrevPos = true;
  }
}

// ============================================================================
// 2. AERIAL WAR MACHINES ('gunship' Attack Helicopter & 'jet_drone' Stealth UCAV)
// ============================================================================

interface AircraftAnimState {
  orbitAngle: number;
  initialized: boolean;
  prevYaw: number;
  currentRoll: number;
  currentPitch: number;
}

/**
 * Builds either a sleek Attack Helicopter (`'gunship'`, ~3.6m long) or a Futuristic
 * Delta Stealth UCAV Fighter (`'jet_drone'`, ~3.2m wingspan).
 * Local convention: +Z forward, +Y up. `shieldMesh` defaults to `visible = false`
 * (enable `rig.shieldMesh.visible = true` for shielded aerial bosses).
 */
export function buildAircraft3D(variant: AircraftVariant, accentHex = 0xef4444): AircraftRig3D {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const accentMat = trackMat(createAccentMaterial(accentHex));
  const weakCoreMat = trackMat(createWeakCoreMaterial(accentHex));

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const afterburners: THREE.Mesh[] = [];
  let mainRotor: THREE.Group | undefined;
  let tailRotor: THREE.Group | undefined;
  let muzzlePoint: THREE.Object3D;
  let weakCoreMesh: THREE.Mesh;
  let shieldMesh: THREE.Mesh;
  let bodyHitbox: THREE.Mesh;
  let weakHitbox: THREE.Mesh;

  if (variant === 'gunship') {
    // ---- Sleek Attack Helicopter (~3.65m long, +Z forward) ----
    const fuselage = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.78, 0.72, 1.98, 2, 0.08)),
      pal.stealthHull
    );
    fuselage.position.set(0, 0.04, 0.12);
    bodyGroup.add(fuselage);

    // Faceted tapered nose cone + chin sensor turret (FLIR ball)
    const noseCone = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.62, 0.48, 0.78, 2, 0.08)),
      pal.stealthHull
    );
    noseCone.position.set(0, -0.04, 1.24);
    noseCone.rotation.x = 0.16;
    bodyGroup.add(noseCone);

    const flirBall = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 12, 10)),
      pal.stealthTrim
    );
    flirBall.position.set(0, -0.1, 1.62);
    bodyGroup.add(flirBall);

    const flirLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10)),
      accentMat
    );
    flirLens.rotation.x = Math.PI / 2;
    flirLens.position.set(0, -0.1, 1.75);
    bodyGroup.add(flirLens);

    // Tandem armored cockpit canopy glass
    const canopy = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.66, 0.36, 1.12, 2, 0.07)),
      pal.canopyGlass
    );
    canopy.position.set(0, 0.34, 0.62);
    canopy.rotation.x = 0.22;
    bodyGroup.add(canopy);

    // Canopy spine frame bar
    const canopyFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.38, 1.1)),
      pal.stealthTrim
    );
    canopyFrame.position.set(0, 0.35, 0.62);
    canopyFrame.rotation.x = 0.22;
    bodyGroup.add(canopyFrame);

    // Twin armored turboshaft engine nacelles + glowing faction side chevrons
    const nacelleGeo = trackGeo(new RoundedBoxGeometry(0.36, 0.38, 1.18, 2, 0.06));
    const sideAccentGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.09, 1.05));
    for (const side of [-1, 1]) {
      const nacelle = new THREE.Mesh(nacelleGeo, pal.stealthTrim);
      nacelle.position.set(side * 0.5, 0.26, -0.26);
      bodyGroup.add(nacelle);

      const stripe = new THREE.Mesh(sideAccentGeo, accentMat);
      stripe.position.set(side * 0.69, 0.26, -0.24);
      bodyGroup.add(stripe);

      // Rear turbine exhaust nozzles
      const nozzle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 10)),
        pal.exhaustGlow
      );
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(side * 0.5, 0.24, -0.92);
      bodyGroup.add(nozzle);
    }

    // Twin stub weapon wings + 7-tube rocket pods + twin AGM missiles
    const wingGeo = trackGeo(new RoundedBoxGeometry(0.92, 0.1, 0.54, 2, 0.02));
    const podGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.72, 12));
    podGeo.rotateX(Math.PI / 2);
    const missileBodyGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.048, 0.78, 8));
    missileBodyGeo.rotateX(Math.PI / 2);
    const missileTipGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.16, 8));
    missileTipGeo.rotateX(Math.PI / 2);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, pal.stealthHull);
      wing.position.set(side * 0.84, -0.02, 0.06);
      wing.rotation.z = side * -0.14;
      bodyGroup.add(wing);

      const pod = new THREE.Mesh(podGeo, pal.gunmetal);
      pod.position.set(side * 0.82, -0.18, 0.12);
      bodyGroup.add(pod);

      // Outer wingtip AGM missile
      const mBody = new THREE.Mesh(missileBodyGeo, pal.chromeSteel);
      mBody.position.set(side * 1.16, -0.2, 0.1);
      bodyGroup.add(mBody);

      const mTip = new THREE.Mesh(missileTipGeo, accentMat);
      mTip.position.set(side * 1.16, -0.2, 0.56);
      bodyGroup.add(mTip);

      // Wingtip navigation strobe
      const navLight = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.05, 8, 8)),
        side < 0 ? pal.navGreen : pal.navRed
      );
      navLight.position.set(side * 1.32, -0.08, 0.04);
      bodyGroup.add(navLight);
    }

    // Chin 30mm autocannon turret + muzzlePoint
    const chinMount = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.22, 0.42, 2, 0.03)),
      pal.gunmetal
    );
    chinMount.position.set(0, -0.38, 0.84);
    bodyGroup.add(chinMount);

    const chinBarrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.84, 10)),
      pal.stealthTrim
    );
    chinBarrel.rotation.x = Math.PI / 2;
    chinBarrel.position.set(0, -0.4, 1.34);
    bodyGroup.add(chinBarrel);

    muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, -0.4, 1.82);
    bodyGroup.add(muzzlePoint);

    // Tapered tail boom + swept vertical fin + horizontal stabilizer
    const tailBoom = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.34, 1.48, 2, 0.04)),
      pal.stealthHull
    );
    tailBoom.position.set(0, 0.14, -1.36);
    tailBoom.rotation.x = -0.06;
    bodyGroup.add(tailBoom);

    const tailFin = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.1, 0.86, 0.44, 2, 0.02)),
      pal.stealthTrim
    );
    tailFin.position.set(0, 0.44, -1.96);
    tailFin.rotation.x = -0.32;
    bodyGroup.add(tailFin);

    const hStab = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.96, 0.07, 0.28, 2, 0.015)),
      pal.stealthHull
    );
    hStab.position.set(0, 0.22, -1.78);
    bodyGroup.add(hStab);

    // Landing skids
    const skidGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 8));
    skidGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(skidGeo, pal.gunmetal);
      skid.position.set(side * 0.56, -0.52, 0.16);
      bodyGroup.add(skid);
    }

    // Glowing ventral/rear turbine exhaust core (clearly visible from ground level!)
    weakCoreMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 12)),
      weakCoreMat
    );
    weakCoreMesh.rotation.x = Math.PI / 2;
    weakCoreMesh.position.set(0, -0.26, -0.48);
    bodyGroup.add(weakCoreMesh);

    // Spinning 4-blade Main Rotor + translucent motion-blur disc
    mainRotor = new THREE.Group();
    mainRotor.position.set(0, 0.68, -0.04);
    const mast = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.34, 10)),
      pal.gunmetal
    );
    mast.position.set(0, -0.14, 0);
    mainRotor.add(mast);

    const hub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12)),
      pal.stealthTrim
    );
    mainRotor.add(hub);

    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.025, 3.45));
    const bladeA = new THREE.Mesh(bladeGeo, pal.stealthTrim);
    const bladeB = new THREE.Mesh(bladeGeo, pal.stealthTrim);
    bladeB.rotation.y = Math.PI / 2;
    mainRotor.add(bladeA, bladeB);

    const blurDiscMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const blurDisc = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.45, 1.72, 24)),
      blurDiscMat
    );
    blurDisc.rotation.x = -Math.PI / 2;
    mainRotor.add(blurDisc);
    bodyGroup.add(mainRotor);

    // Spinning 4-blade Tail Rotor
    tailRotor = new THREE.Group();
    tailRotor.position.set(0.13, 0.5, -2.04);
    const tailBladeGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.72, 0.08));
    const tbA = new THREE.Mesh(tailBladeGeo, pal.chromeSteel);
    const tbB = new THREE.Mesh(tailBladeGeo, pal.chromeSteel);
    tbB.rotation.x = Math.PI / 2;
    tailRotor.add(tbA, tbB);
    bodyGroup.add(tailRotor);

    // Optional Hexagonal Shield (off by default unless enabled for Boss gunship)
    shieldMesh = createHexShieldMesh(
      1.92,
      0.95,
      0.66,
      1.26,
      0.08,
      -0.12,
      pal.hexShieldTex,
      ownedGeos,
      ownedMats
    );
    shieldMesh.visible = false;
    root.add(shieldMesh);

    bodyHitbox = createInvisibleHitbox(
      new THREE.BoxGeometry(2.75, 1.35, 3.85),
      { hitboxType: 'body', isWeakPoint: false, isHead: false, critMultiplier: 1 },
      ownedGeos,
      ownedMats
    );
    bodyHitbox.position.set(0, 0.04, -0.1);
    bodyGroup.add(bodyHitbox);

    weakHitbox = createInvisibleHitbox(
      new THREE.BoxGeometry(1.12, 0.88, 1.18),
      { hitboxType: 'weak', isWeakPoint: true, isHead: true, critMultiplier: 2.2 },
      ownedGeos,
      ownedMats
    );
    weakHitbox.position.set(0, -0.26, -0.48);
    bodyGroup.add(weakHitbox);
  } else {
    // ---- Futuristic Delta Stealth UCAV Fighter (~3.2m wingspan, ~2.9m long, +Z forward) ----
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.44);        // sharp stealth nose (+Z)
    wingShape.lineTo(0.46, 0.62);     // leading chine right
    wingShape.lineTo(1.62, -0.68);    // right swept delta wingtip (3.24m span!)
    wingShape.lineTo(1.48, -1.04);    // right wingtip trailing edge
    wingShape.lineTo(0.56, -0.82);    // right trailing notch
    wingShape.lineTo(0.36, -1.26);    // right thruster deck
    wingShape.lineTo(-0.36, -1.26);   // left thruster deck
    wingShape.lineTo(-0.56, -0.82);   // left trailing notch
    wingShape.lineTo(-1.48, -1.04);   // left wingtip trailing edge
    wingShape.lineTo(-1.62, -0.68);   // left swept delta wingtip
    wingShape.lineTo(-0.46, 0.62);    // leading chine left
    wingShape.closePath();

    const wingGeo = trackGeo(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.04,
        bevelThickness: 0.04,
      })
    );
    wingGeo.rotateX(Math.PI / 2);
    const deltaWing = new THREE.Mesh(wingGeo, pal.stealthHull);
    deltaWing.position.set(0, 0.07, 0);
    bodyGroup.add(deltaWing);

    // Raised stealth dorsal fuselage spine & air intake hood
    const spine = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.68, 0.32, 1.98, 2, 0.07)),
      pal.stealthTrim
    );
    spine.position.set(0, 0.16, -0.02);
    bodyGroup.add(spine);

    // Flush sensor canopy visor
    const sensorCanopy = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.46, 0.16, 0.72, 2, 0.05)),
      pal.canopyGlass
    );
    sensorCanopy.position.set(0, 0.3, 0.42);
    sensorCanopy.rotation.x = 0.24;
    bodyGroup.add(sensorCanopy);

    // Twin canted V-tail stealth rudders + wingtip accent strips
    const vTailGeo = trackGeo(new RoundedBoxGeometry(0.06, 0.56, 0.68, 2, 0.015));
    const wingStripeGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.04, 1.05));
    for (const side of [-1, 1]) {
      const rudder = new THREE.Mesh(vTailGeo, pal.stealthTrim);
      rudder.position.set(side * 0.56, 0.3, -0.92);
      rudder.rotation.z = side * -0.52;
      rudder.rotation.y = side * -0.14;
      bodyGroup.add(rudder);

      const stripe = new THREE.Mesh(wingStripeGeo, accentMat);
      stripe.position.set(side * 0.98, 0.09, -0.18);
      stripe.rotation.y = side * -0.74;
      bodyGroup.add(stripe);

      const tipStrobe = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.05, 8, 8)),
        side < 0 ? pal.navGreen : pal.navRed
      );
      tipStrobe.position.set(side * 1.58, 0.02, -0.84);
      bodyGroup.add(tipStrobe);
    }

    // Twin Jet Nozzles + Glowing Dual-Layer Plasma Afterburner Cones!
    const nozzleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 12));
    nozzleGeo.rotateX(Math.PI / 2);
    const outerFlameGeo = trackGeo(new THREE.ConeGeometry(0.135, 0.92, 12, 1, true));
    outerFlameGeo.rotateX(-Math.PI / 2);
    outerFlameGeo.translate(0, 0, -0.46); // Base at nozzle, tip pointing -Z aft
    const innerFlameGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.54, 10));
    innerFlameGeo.rotateX(-Math.PI / 2);
    innerFlameGeo.translate(0, 0, -0.27);

    const outerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    const innerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );

    for (const side of [-1, 1]) {
      const nozzle = new THREE.Mesh(nozzleGeo, pal.gunmetal);
      nozzle.position.set(side * 0.24, 0.04, -1.28);
      bodyGroup.add(nozzle);

      const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      outerFlame.position.set(side * 0.24, 0.04, -1.36);
      bodyGroup.add(outerFlame);
      afterburners.push(outerFlame);

      const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      innerFlame.position.set(side * 0.24, 0.04, -1.36);
      bodyGroup.add(innerFlame);
      afterburners.push(innerFlame);
    }

    // Ventral Laser Targeting Pod + muzzlePoint
    const laserPod = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.2, 0.92, 2, 0.04)),
      pal.gunmetal
    );
    laserPod.position.set(0, -0.18, 0.42);
    bodyGroup.add(laserPod);

    const laserEmitter = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 10)),
      accentMat
    );
    laserEmitter.rotation.x = Math.PI / 2;
    laserEmitter.position.set(0, -0.19, 0.9);
    bodyGroup.add(laserEmitter);

    muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, -0.19, 0.98);
    bodyGroup.add(muzzlePoint);

    // Glowing ventral reactor weak-point core (prominently visible from the ground!)
    weakCoreMesh = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.24, 1)),
      weakCoreMat
    );
    weakCoreMesh.scale.set(1.25, 0.72, 1.45);
    weakCoreMesh.position.set(0, -0.16, -0.56);
    bodyGroup.add(weakCoreMesh);

    shieldMesh = createHexShieldMesh(
      1.85,
      1.05,
      0.52,
      1.08,
      0.04,
      -0.08,
      pal.hexShieldTex,
      ownedGeos,
      ownedMats
    );
    shieldMesh.visible = false;
    root.add(shieldMesh);

    bodyHitbox = createInvisibleHitbox(
      new THREE.BoxGeometry(3.35, 0.92, 3.05),
      { hitboxType: 'body', isWeakPoint: false, isHead: false, critMultiplier: 1 },
      ownedGeos,
      ownedMats
    );
    bodyHitbox.position.set(0, 0.04, -0.05);
    bodyGroup.add(bodyHitbox);

    weakHitbox = createInvisibleHitbox(
      new THREE.BoxGeometry(1.08, 0.78, 1.16),
      { hitboxType: 'weak', isWeakPoint: true, isHead: true, critMultiplier: 2.2 },
      ownedGeos,
      ownedMats
    );
    weakHitbox.position.set(0, -0.16, -0.56);
    bodyGroup.add(weakHitbox);
  }

  const hpBarAnchor = new THREE.Object3D();
  hpBarAnchor.position.set(0, variant === 'gunship' ? 1.25 : 0.95, 0);
  root.add(hpBarAnchor);

  const animState: AircraftAnimState = {
    orbitAngle: 0,
    initialized: false,
    prevYaw: 0,
    currentRoll: 0,
    currentPitch: 0,
  };
  root.userData.__aircraftAnim = animState;

  // Tag procedural fallback meshes while preserving hitboxes, weakCoreMesh, shieldMesh & afterburners
  const afterburnerSet = new Set<THREE.Object3D>(afterburners);
  bodyGroup.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj !== weakCoreMesh &&
      obj !== shieldMesh &&
      obj !== bodyHitbox &&
      obj !== weakHitbox &&
      !afterburnerSet.has(obj)
    ) {
      obj.userData.__procFallback = true;
    }
  });

  const glbHost = new THREE.Group();
  glbHost.name = variant === 'gunship' ? 'glb_gunship_host' : 'glb_uav_host';
  bodyGroup.add(glbHost);

  const glbPath =
    variant === 'gunship'
      ? 'models/vehicles/veh_attack_gunship.glb'
      : 'models/vehicles/veh_stealth_uav.glb';
  const isTouchMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  let mountedGlb: GlbInstanceResult | null = null;
  const swapHandle: GlbSwapHandle = mountGlbSwap(
    glbHost,
    null,
    glbPath,
    (instance) => {
      mountedGlb = instance;
      bodyGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData.__procFallback) {
          obj.visible = false;
        }
      });

      for (const m of instance.materialsBySlot.mat_accent || []) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.setHex(accentHex);
          m.needsUpdate = true;
        }
      }
      for (const m of instance.materialsBySlot.mat_emissive || []) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.setHex(accentHex);
          m.emissive.setHex(accentHex);
          m.needsUpdate = true;
        }
      }

      root.updateMatrixWorld(true);
      const tmpV = new THREE.Vector3();

      if (mainRotor && instance.pivots.pivot_main_rotor) {
        instance.pivots.pivot_main_rotor.getWorldPosition(tmpV);
        bodyGroup.worldToLocal(tmpV);
        mainRotor.position.copy(tmpV);
        mainRotor.updateMatrixWorld(true);
        mainRotor.attach(instance.pivots.pivot_main_rotor);
      }

      if (tailRotor && instance.pivots.pivot_tail_rotor) {
        instance.pivots.pivot_tail_rotor.getWorldPosition(tmpV);
        bodyGroup.worldToLocal(tmpV);
        tailRotor.position.copy(tmpV);
        tailRotor.updateMatrixWorld(true);
        tailRotor.attach(instance.pivots.pivot_tail_rotor);
      }

      if (instance.pivots.pivot_muzzle) {
        instance.pivots.pivot_muzzle.getWorldPosition(tmpV);
        bodyGroup.worldToLocal(tmpV);
        muzzlePoint.position.copy(tmpV);
      }

      // Bind real Blender UCAV afterburner nozzles if present and hide procedural fallback cones
      const glbAbL = instance.pivots.mesh_afterburner_l;
      const glbAbR = instance.pivots.mesh_afterburner_r;
      if (glbAbL instanceof THREE.Mesh || glbAbR instanceof THREE.Mesh) {
        for (const oldCone of afterburners) {
          oldCone.visible = false;
        }
        afterburners.length = 0;
        if (glbAbL instanceof THREE.Mesh) afterburners.push(glbAbL);
        if (glbAbR instanceof THREE.Mesh) afterburners.push(glbAbR);
      }
    },
    {
      applyGunmetalPbr: true,
      castShadow: true,
      receiveShadow: true,
      envMapIntensity: 1.22,
      isMobile: isTouchMobile,
      disposeFallbackOnSwap: false,
    }
  );

  const baseDispose = buildDisposeFn(ownedGeos, ownedMats);

  return {
    variant,
    root,
    bodyGroup,
    mainRotor,
    tailRotor,
    afterburners,
    muzzlePoint,
    weakCoreMesh,
    shieldMesh,
    bodyHitbox,
    weakHitbox,
    hpBarAnchor,
    dispose: () => {
      swapHandle.cancel();
      if (mountedGlb) {
        mountedGlb.pivots.pivot_main_rotor?.parent?.remove(mountedGlb.pivots.pivot_main_rotor);
        mountedGlb.pivots.pivot_tail_rotor?.parent?.remove(mountedGlb.pivots.pivot_tail_rotor);
        mountedGlb.dispose();
        mountedGlb = null;
      }
      baseDispose();
    },
  };
}

/**
 * Smoothly flies an aircraft rig in a circular (`gunship`) or sweeping figure-8 (`jet_drone`)
 * patrol orbit around `centerPos` at `y = altitude` (typically 6–9m) with authentic inward
 * banking, pitch attitude, spinning rotors / flickering afterburners, and stun wobble.
 */
export function animateAircraftRig(
  rig: AircraftRig3D,
  dt: number,
  t: number,
  centerPos: THREE.Vector3,
  orbitRadius: number,
  altitude: number,
  stunned = false
): void {
  const safeDt = clamp(dt, 0, 0.1);
  const safeRadius = Math.max(2.0, orbitRadius);
  const animState = rig.root.userData.__aircraftAnim as AircraftAnimState | undefined;
  if (!animState) return;

  const isJet = rig.variant === 'jet_drone';
  const baseOmega = isJet ? 0.64 : 0.42;
  const omega = stunned ? baseOmega * 0.22 : baseOmega;

  if (!animState.initialized) {
    animState.orbitAngle = t * baseOmega;
    animState.initialized = true;
  } else {
    animState.orbitAngle += omega * safeDt;
  }

  const ang = animState.orbitAngle;
  let px: number;
  let py: number;
  let pz: number;
  let vx: number;
  let vy: number;
  let vz: number;

  if (isJet) {
    // Sweeping Lissajous figure-8 stealth fighter patrol
    const rx = safeRadius;
    const rz = safeRadius * 0.56;
    px = centerPos.x + Math.sin(ang) * rx;
    pz = centerPos.z + Math.sin(ang * 2) * rz;
    py = altitude + Math.cos(ang * 2) * 0.68;

    vx = Math.cos(ang) * rx * omega;
    vz = 2 * Math.cos(ang * 2) * rz * omega;
    vy = -2 * Math.sin(ang * 2) * 0.68 * omega;
  } else {
    // Smooth elliptical attack gunship orbit with hover cadence
    const rx = safeRadius;
    const rz = safeRadius * 0.88;
    px = centerPos.x + Math.cos(ang) * rx;
    pz = centerPos.z + Math.sin(ang) * rz;
    py = altitude + Math.sin(t * 1.65) * 0.38;

    vx = -Math.sin(ang) * rx * omega;
    vz = Math.cos(ang) * rz * omega;
    vy = Math.cos(t * 1.65) * 0.38 * 1.65;
  }

  rig.root.position.set(px, py, pz);

  const horizSpeed = Math.hypot(vx, vz);
  const headingYaw = horizSpeed > 0.001 ? Math.atan2(vx, vz) : animState.prevYaw;
  const yawDelta = wrapAngleRad(headingYaw - animState.prevYaw);
  const yawRate = safeDt > 0.0005 ? yawDelta / safeDt : 0;
  animState.prevYaw = headingYaw;
  rig.root.rotation.y = headingYaw;

  // Right-handed inward banking (+Z forward, +Y up => left wing is +X, so left turn yawRate>0 needs roll<0)
  const bankGain = isJet ? 0.92 : 0.65;
  const maxBank = isJet ? 0.72 : 0.36;
  let targetRoll = -clamp(yawRate * bankGain, -maxBank, maxBank);
  let targetPitch = isJet
    ? clamp(-Math.atan2(vy, Math.max(0.6, horizSpeed)), -0.34, 0.34)
    : clamp(0.11 - vy * 0.06, -0.12, 0.24);

  if (stunned) {
    targetRoll += Math.sin(t * 15) * 0.24;
    targetPitch += 0.14 + Math.cos(t * 11) * 0.1;
  }

  const damp = 1 - Math.exp(-6.5 * safeDt);
  animState.currentRoll += (targetRoll - animState.currentRoll) * damp;
  animState.currentPitch += (targetPitch - animState.currentPitch) * damp;
  rig.bodyGroup.rotation.z = animState.currentRoll;
  rig.bodyGroup.rotation.x = animState.currentPitch;

  // Spin helicopter rotors
  if (rig.mainRotor) {
    rig.mainRotor.rotation.y += safeDt * (stunned ? 11.5 : 29.0);
  }
  if (rig.tailRotor) {
    rig.tailRotor.rotation.x += safeDt * (stunned ? 18.0 : 44.0);
  }

  // Flicker stealth UCAV twin afterburner cones
  for (let i = 0; i < rig.afterburners.length; i++) {
    const cone = rig.afterburners[i];
    const flicker = 0.8 + 0.28 * Math.sin(t * 46 + i * 2.3) + 0.12 * Math.cos(t * 73 + i);
    const throttle = stunned ? 0.38 * (0.5 + 0.5 * Math.sin(t * 22 + i)) : flicker;
    cone.scale.set(0.92 + 0.1 * flicker, 0.92 + 0.1 * flicker, Math.max(0.18, throttle));
  }

  // Weak-point core pulse
  const coreMat = rig.weakCoreMesh.material as THREE.MeshStandardMaterial;
  if (stunned) {
    const flare = 0.5 + 0.5 * Math.sin(t * 15);
    coreMat.emissive.setHex(0xfacc15);
    coreMat.emissiveIntensity = 2.3 + flare * 1.5;
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    coreMat.emissive.setHex(0x22d3ee);
    coreMat.emissiveIntensity = 1.3 + pulse * 0.7;
  }

  // Optional energy shield pulse
  if (rig.shieldMesh.visible) {
    rig.shieldMesh.rotation.y += safeDt * 0.7;
    const shieldMat = rig.shieldMesh.material as THREE.MeshBasicMaterial;
    shieldMat.opacity = 0.2 + Math.sin(t * 4.8) * 0.07;
  }
}

// ============================================================================
// 3. APEX LEXICON 3D TACTICAL GADGET EFFECTS
// ============================================================================

/**
 * High-impact fragmentation grenade detonation FX:
 * white-hot core flash + expanding fiery blast lobes + supersonic shockwave ring +
 * ground illumination glow disc + rising dark smoke puffs + bouncing glowing sparks.
 */
export function createFragExplosionFX(scene: THREE.Scene, pos: THREE.Vector3): TacticalFXHandle {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const group = new THREE.Group();
  group.position.copy(pos);
  scene.add(group);

  // 1. White-hot flash core
  const flashGeo = new THREE.SphereGeometry(0.45, 14, 12);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfff7ed,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flashCore = new THREE.Mesh(flashGeo, flashMat);
  flashCore.position.y = 0.35;
  group.add(flashCore);
  ownedGeos.push(flashGeo);
  ownedMats.push(flashMat);

  // 2. Fiery expanding fireball cluster (3 organic lobes)
  const fireballGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const fireballMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  ownedGeos.push(fireballGeo);
  ownedMats.push(fireballMat);

  const fireballGroup = new THREE.Group();
  fireballGroup.position.y = 0.42;
  const lobeOffsets: [number, number, number, number][] = [
    [0, 0.1, 0, 1.0],
    [0.36, -0.05, 0.24, 0.78],
    [-0.34, 0.08, -0.26, 0.82],
  ];
  for (const [lx, ly, lz, sc] of lobeOffsets) {
    const lobe = new THREE.Mesh(fireballGeo, fireballMat);
    lobe.position.set(lx, ly, lz);
    lobe.scale.setScalar(sc);
    fireballGroup.add(lobe);
  }
  group.add(fireballGroup);

  // 3. Expanding ground shockwave ring + additive ground flash glow disc (0 PointLight stutter!)
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.12;
  group.add(shockRing);
  ownedGeos.push(ringGeo);
  ownedMats.push(ringMat);

  const glowDiscGeo = new THREE.CircleGeometry(1.0, 24);
  const glowDiscMat = new THREE.MeshBasicMaterial({
    map: pal.radialGlowTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const glowDisc = new THREE.Mesh(glowDiscGeo, glowDiscMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.08;
  group.add(glowDisc);
  ownedGeos.push(glowDiscGeo);
  ownedMats.push(glowDiscMat);

  // 4. Rising dark blast smoke puffs
  const smokeGeo = new THREE.IcosahedronGeometry(0.55, 1);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.95,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  ownedGeos.push(smokeGeo);
  ownedMats.push(smokeMat);

  const smokePuffs: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.3;
    const mesh = new THREE.Mesh(smokeGeo, smokeMat);
    mesh.position.set(Math.cos(ang) * 0.35, 0.4, Math.sin(ang) * 0.35);
    mesh.scale.setScalar(0.35);
    group.add(mesh);
    smokePuffs.push({
      mesh,
      vx: Math.cos(ang) * 1.4,
      vy: 2.2 + (i % 3) * 0.55,
      vz: Math.sin(ang) * 1.4,
    });
  }

  // 5. High-velocity ballistic debris sparks
  const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.28);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  ownedGeos.push(sparkGeo);
  ownedMats.push(sparkMat);

  const sparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const az = (i / 18) * Math.PI * 2 + (i % 3) * 0.21;
    const speed = 5.5 + (i % 5) * 2.1;
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set(0, 0.32, 0);
    group.add(mesh);
    sparks.push({
      mesh,
      vx: Math.cos(az) * speed,
      vy: 3.4 + (i % 4) * 2.1,
      vz: Math.sin(az) * speed,
    });
  }

  const totalDuration = 1.08;
  let elapsed = 0;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove(group);
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return {
    group,
    dispose,
    update(dt: number): boolean {
      if (disposed) return false;
      const safeDt = clamp(dt, 0, 0.1);
      elapsed += safeDt;
      if (elapsed >= totalDuration) {
        dispose();
        return false;
      }

      const p = elapsed / totalDuration;

      // Flash core pops in 0.28s
      const flashP = clamp(elapsed / 0.28, 0, 1);
      flashCore.scale.setScalar(0.6 + flashP * 3.2);
      flashMat.opacity = Math.max(0, 1 - flashP * flashP);
      flashCore.visible = flashP < 1;

      // Fireball expands & cools orange -> crimson
      const fireP = clamp(elapsed / 0.72, 0, 1);
      const fireEase = 1 - Math.pow(1 - fireP, 3);
      fireballGroup.scale.setScalar(0.35 + fireEase * 2.85);
      fireballGroup.position.y = 0.42 + fireEase * 1.15;
      fireballGroup.rotation.y += safeDt * 1.8;
      fireballMat.color.setRGB(1.0, Math.max(0.14, 0.56 - fireP * 0.45), Math.max(0.04, 0.14 - fireP * 0.12));
      fireballMat.opacity = Math.max(0, (1 - fireP) * 0.92);
      fireballGroup.visible = fireP < 1;

      // Shockwave ring blasts outward
      const ringP = clamp(elapsed / 0.44, 0, 1);
      const ringEase = 1 - Math.pow(1 - ringP, 2.5);
      shockRing.scale.setScalar(0.4 + ringEase * 5.8);
      ringMat.opacity = Math.max(0, (1 - ringP) * 0.92);
      shockRing.visible = ringP < 1;

      // Ground illumination flash disc
      const glowP = clamp(elapsed / 0.36, 0, 1);
      glowDisc.scale.setScalar(1.2 + glowP * 4.4);
      glowDiscMat.opacity = Math.max(0, (1 - glowP) * 0.88);
      glowDisc.visible = glowP < 1;

      // Dark smoke plume rises & softens
      smokeMat.opacity = Math.max(0, 0.54 * (1 - p));
      for (const sp of smokePuffs) {
        sp.mesh.position.x += sp.vx * safeDt * (1 - p * 0.6);
        sp.mesh.position.y += sp.vy * safeDt;
        sp.mesh.position.z += sp.vz * safeDt * (1 - p * 0.6);
        sp.mesh.scale.setScalar(0.45 + p * 2.1);
        sp.mesh.rotation.y += safeDt * 0.7;
      }

      // Debris sparks arc with gravity and arena-floor bounce (works for both ground & aerial blasts!)
      const localFloorY = -group.position.y + 0.06;
      sparkMat.opacity = Math.max(0, 1 - Math.pow(p, 1.4));
      for (const s of sparks) {
        s.vy -= 16.5 * safeDt;
        s.mesh.position.x += s.vx * safeDt;
        s.mesh.position.y += s.vy * safeDt;
        s.mesh.position.z += s.vz * safeDt;
        if (s.mesh.position.y < localFloorY) {
          s.mesh.position.y = localFloorY;
          s.vy = Math.abs(s.vy) * 0.32;
          s.vx *= 0.65;
          s.vz *= 0.65;
        }
        _tmpVecA.set(
          s.mesh.position.x + s.vx * 0.1,
          s.mesh.position.y + s.vy * 0.1,
          s.mesh.position.z + s.vz * 0.1
        );
        s.mesh.lookAt(_tmpVecA);
      }

      return true;
    },
  };
}

/**
 * Volumetric tactical smoke grenade screen:
 * clustered soft translucent smoke billows erupting, drifting, holding dense cover
 * for `durationSec`, then cleanly dissipating and auto-disposing.
 */
export function createSmokeCloudFX(
  scene: THREE.Scene,
  pos: THREE.Vector3,
  radius = 4.2,
  durationSec = 8.0
): TacticalFXHandle {
  const pal = getVehiclePalette();
  const safeRadius = Math.max(1.2, radius);
  const totalDuration = Math.max(2.0, durationSec);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const group = new THREE.Group();
  group.position.copy(pos);
  scene.add(group);

  // Small tactical smoke canister shell on the ground
  const canisterGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10);
  const canisterMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.7,
    roughness: 0.35,
  });
  const canister = new THREE.Mesh(canisterGeo, canisterMat);
  canister.rotation.z = Math.PI / 2 - 0.15;
  canister.position.set(0, 0.07, 0);
  group.add(canister);
  ownedGeos.push(canisterGeo);
  ownedMats.push(canisterMat);

  // Volumetric soft smoke spheres (2 subtle shade tiers for depth without extra draw overhead)
  const sphereGeo = new THREE.SphereGeometry(1.0, 12, 10);
  ownedGeos.push(sphereGeo);

  const smokeMatLight = new THREE.MeshStandardMaterial({
    color: 0xdbe5f0,
    map: pal.smokePuffTex,
    roughness: 0.96,
    metalness: 0.02,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const smokeMatDark = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: pal.smokePuffTex,
    roughness: 0.98,
    metalness: 0.02,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  ownedMats.push(smokeMatLight, smokeMatDark);

  interface SmokePuff {
    mesh: THREE.Mesh;
    targetX: number;
    targetY: number;
    targetZ: number;
    baseRadius: number;
    phase: number;
    driftSpeed: number;
    spinSpeed: number;
  }

  const puffs: SmokePuff[] = [];
  const puffCount = 15;
  for (let i = 0; i < puffCount; i++) {
    const isCore = i < 3;
    const isUpper = i >= 10;
    const ringIdx = isCore ? i : isUpper ? i - 10 : i - 3;
    const ringTotal = isCore ? 3 : isUpper ? 5 : 7;
    const ang = (ringIdx / ringTotal) * Math.PI * 2 + (isUpper ? 0.55 : isCore ? 0.2 : 0);

    const radialFrac = isCore ? 0.24 : isUpper ? 0.48 : 0.76;
    const targetX = Math.cos(ang) * safeRadius * radialFrac;
    const targetZ = Math.sin(ang) * safeRadius * radialFrac;
    const targetY = isCore
      ? safeRadius * 0.34
      : isUpper
        ? safeRadius * 0.58 + (i % 2) * 0.25
        : safeRadius * 0.28 + (i % 3) * 0.14;
    const baseRadius = safeRadius * (isCore ? 0.48 : isUpper ? 0.42 : 0.4);

    const mesh = new THREE.Mesh(sphereGeo, i % 3 === 0 ? smokeMatDark : smokeMatLight);
    mesh.position.set(0, 0.2, 0);
    mesh.scale.setScalar(0.15);
    group.add(mesh);

    puffs.push({
      mesh,
      targetX,
      targetY,
      targetZ,
      baseRadius,
      phase: i * 1.37,
      driftSpeed: 0.55 + (i % 4) * 0.18,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.16 + (i % 3) * 0.08),
    });
  }

  const expandSec = Math.min(0.95, totalDuration * 0.2);
  const fadeSec = Math.min(1.65, totalDuration * 0.28);
  let elapsed = 0;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove(group);
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return {
    group,
    dispose,
    update(dt: number): boolean {
      if (disposed) return false;
      const safeDt = clamp(dt, 0, 0.1);
      elapsed += safeDt;
      if (elapsed >= totalDuration) {
        dispose();
        return false;
      }

      const expandT = clamp(elapsed / expandSec, 0, 1);
      const expandEase = 1 - Math.pow(1 - expandT, 3);

      const remaining = totalDuration - elapsed;
      const fadeT = remaining < fadeSec ? clamp(remaining / fadeSec, 0, 1) : 1;
      const dissolveLift = (1 - fadeT) * 1.15;
      const dissolveSpread = 1 + (1 - fadeT) * 0.22;

      smokeMatLight.opacity = 0.56 * expandEase * fadeT;
      smokeMatDark.opacity = 0.48 * expandEase * fadeT;

      for (const puff of puffs) {
        const swayX = Math.sin(elapsed * puff.driftSpeed + puff.phase) * 0.28;
        const swayZ = Math.cos(elapsed * puff.driftSpeed * 0.85 + puff.phase) * 0.28;
        const breathe = 1 + Math.sin(elapsed * 1.3 + puff.phase) * 0.065;

        puff.mesh.position.set(
          (puff.targetX * expandEase + swayX) * dissolveSpread,
          0.18 + puff.targetY * expandEase + dissolveLift,
          (puff.targetZ * expandEase + swayZ) * dissolveSpread
        );
        puff.mesh.scale.setScalar(
          Math.max(0.15, puff.baseRadius * (0.2 + 0.8 * expandEase) * breathe * dissolveSpread)
        );
        puff.mesh.rotation.y += puff.spinSpeed * safeDt;
        puff.mesh.rotation.x += puff.spinSpeed * 0.4 * safeDt;
      }

      return true;
    },
  };
}

/**
 * Falcon Recon Sonar Pulse FX:
 * expanding translucent cyan wireframe/scanline sonar hemisphere dome + dual
 * razor-sharp ground radar sweep rings + origin recon arrow beacon ping.
 */
export function createReconPulseFX(
  scene: THREE.Scene,
  originPos: THREE.Vector3,
  maxRadius = 26
): TacticalFXHandle {
  const pal = getVehiclePalette();
  const safeMaxRadius = Math.max(4, maxRadius);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const group = new THREE.Group();
  group.position.copy(originPos);
  scene.add(group);

  const groundOffsetY = originPos.y >= 0 && originPos.y <= 3.0 ? -originPos.y + 0.08 : 0.08;

  // 1. Expanding Cyan Sonar Hemisphere Dome
  const domeGeo = new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    map: pal.sonarScanTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const sonarDome = new THREE.Mesh(domeGeo, domeMat);
  sonarDome.position.y = groundOffsetY;
  sonarDome.scale.setScalar(0.5);
  group.add(sonarDome);
  ownedGeos.push(domeGeo);
  ownedMats.push(domeMat);

  // 2. Primary Ground Radar Scan Ring + Secondary Echo Ring
  const outerRingGeo = new THREE.RingGeometry(0.93, 1.0, 48);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = groundOffsetY;
  group.add(outerRing);
  ownedGeos.push(outerRingGeo);
  ownedMats.push(outerRingMat);

  const echoRingGeo = new THREE.RingGeometry(0.96, 1.0, 48);
  const echoRingMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const echoRing = new THREE.Mesh(echoRingGeo, echoRingMat);
  echoRing.rotation.x = -Math.PI / 2;
  echoRing.position.y = groundOffsetY + 0.02;
  group.add(echoRing);
  ownedGeos.push(echoRingGeo);
  ownedMats.push(echoRingMat);

  // 3. Falcon Recon Arrow Vertical Beacon Pillar at Origin
  const beaconGeo = new THREE.CylinderGeometry(0.06, 0.14, 4.5, 10, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = groundOffsetY + 2.25;
  group.add(beacon);
  ownedGeos.push(beaconGeo);
  ownedMats.push(beaconMat);

  const totalDuration = 1.75;
  let elapsed = 0;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove(group);
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return {
    group,
    dispose,
    update(dt: number): boolean {
      if (disposed) return false;
      const safeDt = clamp(dt, 0, 0.1);
      elapsed += safeDt;
      if (elapsed >= totalDuration) {
        dispose();
        return false;
      }

      const p = elapsed / totalDuration;
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      const curRadius = 0.6 + easeOut * safeMaxRadius;
      const fadeOut = p > 0.65 ? clamp(1 - (p - 0.65) / 0.35, 0, 1) : 1;

      sonarDome.scale.set(curRadius, curRadius * 0.56, curRadius);
      sonarDome.rotation.y += safeDt * 0.85;
      domeMat.opacity = 0.64 * fadeOut;

      outerRing.scale.setScalar(curRadius);
      outerRingMat.opacity = 0.95 * fadeOut;

      const echoRadius = Math.max(0.4, curRadius * 0.82);
      echoRing.scale.setScalar(echoRadius);
      echoRingMat.opacity = 0.52 * fadeOut;

      // Origin beacon flashes brightly then fades within first 0.7s
      const beaconP = clamp(elapsed / 0.7, 0, 1);
      beacon.scale.set(1 + beaconP * 1.4, 1, 1 + beaconP * 1.4);
      beaconMat.opacity = Math.max(0, (1 - beaconP) * 0.85);
      beacon.visible = beaconP < 1;

      return true;
    },
  };
}

/**
 * Electric Cyan + Gold EMP C4 Shield-Shatter Detonation FX:
 * hexagonal EMP shockwave dome + golden core burst + crackling animated jagged
 * lightning ring + crossed disruption torus rings + shattering hex shield shards!
 */
export function createEmpC4DetonationFX(scene: THREE.Scene, pos: THREE.Vector3): TacticalFXHandle {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const group = new THREE.Group();
  group.position.copy(pos);
  scene.add(group);

  // 1. Expanding Cyan Hexagonal EMP Shockwave Dome
  const empDomeGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const empDomeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    map: pal.hexShieldTex,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const empDome = new THREE.Mesh(empDomeGeo, empDomeMat);
  empDome.scale.setScalar(0.5);
  group.add(empDome);
  ownedGeos.push(empDomeGeo);
  ownedMats.push(empDomeMat);

  // 2. Golden EMP Core Flash Sphere
  const goldCoreGeo = new THREE.SphereGeometry(0.65, 16, 12);
  const goldCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const goldCore = new THREE.Mesh(goldCoreGeo, goldCoreMat);
  group.add(goldCore);
  ownedGeos.push(goldCoreGeo);
  ownedMats.push(goldCoreMat);

  // 3. Crossed Counter-Rotating Gold + Cyan Disruption Torus Rings
  const torusGeo = new THREE.TorusGeometry(1.0, 0.045, 8, 36);
  const cyanTorusMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const goldTorusMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const cyanTorus = new THREE.Mesh(torusGeo, cyanTorusMat);
  cyanTorus.rotation.set(Math.PI / 2 - 0.45, 0.3, 0);
  const goldTorus = new THREE.Mesh(torusGeo, goldTorusMat);
  goldTorus.rotation.set(Math.PI / 2 + 0.45, -0.3, 0);
  group.add(cyanTorus, goldTorus);
  ownedGeos.push(torusGeo);
  ownedMats.push(cyanTorusMat, goldTorusMat);

  // 4. Crackling Jagged Electric Lightning Ring (in-place Float32Array updates, 0 GC!)
  const boltSegs = 36;
  const boltPositions = new Float32Array(boltSegs * 3);
  const boltGeo = new THREE.BufferGeometry();
  const boltAttr = new THREE.BufferAttribute(boltPositions, 3);
  boltGeo.setAttribute('position', boltAttr);
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lightningRing = new THREE.LineLoop(boltGeo, boltMat);
  group.add(lightningRing);
  ownedGeos.push(boltGeo);
  ownedMats.push(boltMat);

  // Deterministic pseudo-random crackle helper
  let crackleSeed = 4099;
  const nextRand = () => {
    crackleSeed = (crackleSeed * 1664525 + 1013904223) >>> 0;
    return crackleSeed / 4294967295;
  };
  const updateLightningVerts = (radiusNow: number) => {
    for (let i = 0; i < boltSegs; i++) {
      const a = (i / boltSegs) * Math.PI * 2;
      const rJit = radiusNow * (0.86 + nextRand() * 0.28);
      const yJit = (nextRand() - 0.5) * (0.45 + radiusNow * 0.14);
      boltPositions[i * 3] = Math.cos(a) * rJit;
      boltPositions[i * 3 + 1] = yJit;
      boltPositions[i * 3 + 2] = Math.sin(a) * rJit;
    }
    boltAttr.needsUpdate = true;
  };
  updateLightningVerts(1.0);

  // 5. Shattering Hex Shield Diamond Shards (cyan + gold alternating)
  const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
  const shardCyanMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shardGoldMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  ownedGeos.push(shardGeo);
  ownedMats.push(shardCyanMat, shardGoldMat);

  interface EmpShard {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    spinX: number;
    spinY: number;
  }

  const shards: EmpShard[] = [];
  for (let i = 0; i < 16; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 16);
    const theta = i * 2.39996; // golden angle sphere distribution
    const speed = 4.6 + (i % 4) * 1.45;
    const mesh = new THREE.Mesh(shardGeo, i % 3 === 0 ? shardGoldMat : shardCyanMat);
    mesh.scale.set(1.2, 0.45, 1.5);
    group.add(mesh);
    shards.push({
      mesh,
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.cos(phi) * speed * 0.8 + 1.2,
      vz: Math.sin(phi) * Math.sin(theta) * speed,
      spinX: (i % 2 === 0 ? 1 : -1) * 7.5,
      spinY: (i % 3 === 0 ? -1 : 1) * 9.0,
    });
  }

  const totalDuration = 1.35;
  let elapsed = 0;
  let crackleTimer = 0;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove(group);
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return {
    group,
    dispose,
    update(dt: number): boolean {
      if (disposed) return false;
      const safeDt = clamp(dt, 0, 0.1);
      elapsed += safeDt;
      if (elapsed >= totalDuration) {
        dispose();
        return false;
      }

      const p = elapsed / totalDuration;
      const domeP = clamp(elapsed / 0.85, 0, 1);
      const domeEase = 1 - Math.pow(1 - domeP, 3);
      const domeRadius = 0.5 + domeEase * 7.2;

      empDome.scale.setScalar(domeRadius);
      empDome.rotation.y += safeDt * 1.6;
      empDomeMat.opacity = Math.max(0, (1 - domeP) * 0.78);
      empDome.visible = domeP < 1;

      // Golden core snaps bright then implodes cleanly
      const coreP = clamp(elapsed / 0.38, 0, 1);
      const coreScale = coreP < 0.35 ? 0.5 + (coreP / 0.35) * 2.8 : 3.3 * (1 - (coreP - 0.35) / 0.65);
      goldCore.scale.setScalar(Math.max(0.05, coreScale));
      goldCoreMat.opacity = Math.max(0, 1 - coreP);
      goldCore.visible = coreP < 1;

      // Crossed disruption torus rings expand & counter-spin
      const ringP = clamp(elapsed / 0.95, 0, 1);
      const ringScale = 0.5 + (1 - Math.pow(1 - ringP, 2.5)) * 6.8;
      cyanTorus.scale.setScalar(ringScale);
      cyanTorus.rotation.z += safeDt * 4.2;
      cyanTorusMat.opacity = Math.max(0, (1 - ringP) * 0.9);
      cyanTorus.visible = ringP < 1;

      goldTorus.scale.setScalar(ringScale * 0.92);
      goldTorus.rotation.z -= safeDt * 5.0;
      goldTorusMat.opacity = Math.max(0, (1 - ringP) * 0.88);
      goldTorus.visible = ringP < 1;

      // Crackling electric lightning ring updates at ~22Hz
      const boltP = clamp(elapsed / 0.92, 0, 1);
      crackleTimer += safeDt;
      if (crackleTimer >= 0.045 && boltP < 1) {
        crackleTimer = 0;
        updateLightningVerts(0.8 + (1 - Math.pow(1 - boltP, 2.2)) * 6.4);
      }
      boltMat.opacity = Math.max(0, (1 - boltP) * 0.98);
      lightningRing.visible = boltP < 1;

      // Shattered shield hex shards tumble outward with electric drag
      const shardFade = Math.max(0, 1 - Math.pow(p, 1.35));
      shardCyanMat.opacity = shardFade;
      shardGoldMat.opacity = shardFade;
      const drag = Math.exp(-2.1 * safeDt);
      for (const sh of shards) {
        sh.vx *= drag;
        sh.vy = sh.vy * drag - 2.6 * safeDt;
        sh.vz *= drag;
        sh.mesh.position.x += sh.vx * safeDt;
        sh.mesh.position.y += sh.vy * safeDt;
        sh.mesh.position.z += sh.vz * safeDt;
        sh.mesh.rotation.x += sh.spinX * safeDt;
        sh.mesh.rotation.y += sh.spinY * safeDt;
        sh.mesh.scale.setScalar(Math.max(0.05, shardFade));
      }

      return true;
    },
  };
}

// ============================================================================
// 4. PUBG-STYLE TACTICAL SHOWCASE VEHICLES (UAZ JEEP · ARMORED BUGGY · SNOWMOBILE)
//    Shared PBR palette · Zero memory leaks · Smooth idle engine/light animation
// ============================================================================

function addOffroadWheelCluster(
  parent: THREE.Group,
  positions: Array<[number, number, number]>,
  radius: number,
  width: number,
  pal: VehiclePBRPalette,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group[] {
  const tireGeo = trackGeo(new THREE.CylinderGeometry(radius, radius, width, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.03, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.06, 8));
  hubGeo.rotateZ(Math.PI / 2);

  const pivots: THREE.Group[] = [];
  for (const [wx, wy, wz] of positions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    pivot.add(new THREE.Mesh(tireGeo, pal.rubberTrack));
    pivot.add(new THREE.Mesh(rimGeo, pal.gunmetal));
    pivot.add(new THREE.Mesh(hubGeo, pal.chromeSteel));
    parent.add(pivot);
    pivots.push(pivot);
  }
  return pivots;
}

/**
 * Builds a high-detail PBR PUBG-style UAZ Tactical Off-Road Jeep (~1.95m W × 1.88m H × 4.15m L).
 * Local convention: +Z forward, +Y up, grounded at y = 0.
 */
export function buildOffroadJeep3D(accentHex = 0x84cc16): ShowcaseVehicleHandle3D {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const oliveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x45563b,
      metalness: 0.38,
      roughness: 0.52,
    })
  );
  applyPBRTextureSetToMaterial(oliveMat, 'steel_deck_industrial', 2, 2, 0.38, {
    applyAlbedo: false,
    envMapIntensity: 1.12,
  });

  const canvasTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c5b48,
      metalness: 0.08,
      roughness: 0.86,
    })
  );
  const accentMat = trackMat(createAccentMaterial(accentHex));
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );

  const root = new THREE.Group();
  root.name = 'vehicle_uaz_jeep';

  // Wheels (grounded at y = 0, radius = 0.44m)
  addOffroadWheelCluster(
    root,
    [
      [-0.92, 0.44, 1.32],
      [0.92, 0.44, 1.32],
      [-0.92, 0.44, -1.26],
      [0.92, 0.44, -1.26],
    ],
    0.44,
    0.34,
    pal,
    trackGeo
  );

  // Axles & chassis ladder frame
  const axleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.76, 8));
  axleGeo.rotateZ(Math.PI / 2);
  for (const az of [1.32, -1.26]) {
    const axle = new THREE.Mesh(axleGeo, pal.armorDark);
    axle.position.set(0, 0.44, az);
    root.add(axle);
  }

  // Sprung body group (vibrates subtly on engine idle)
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Lower armored chassis tub
  const lowerTub = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.76, 0.52, 3.88, 2, 0.05)),
    oliveMat
  );
  lowerTub.position.set(0, 0.84, 0.02);
  bodyGroup.add(lowerTub);

  // Sculpted front engine hood + louvers
  const hood = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.54, 0.36, 1.32, 2, 0.05)),
    oliveMat
  );
  hood.position.set(0, 1.18, 1.24);
  bodyGroup.add(hood);

  // Wheel arch fenders
  const fenderGeo = trackGeo(new RoundedBoxGeometry(0.28, 0.14, 0.96, 2, 0.03));
  for (const sx of [-0.94, 0.94]) {
    for (const fz of [1.32, -1.26]) {
      const f = new THREE.Mesh(fenderGeo, pal.armorDark);
      f.position.set(sx, 1.02, fz);
      bodyGroup.add(f);
    }
  }

  // Heavy front steel bullbar + recessed radiator grille
  const bumper = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.94, 0.18, 0.22, 2, 0.03)),
    pal.armorDark
  );
  bumper.position.set(0, 0.72, 2.02);
  bodyGroup.add(bumper);

  const bullbarGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 8));
  for (const sx of [-0.46, 0.46]) {
    const post = new THREE.Mesh(bullbarGeo, pal.gunmetal);
    post.position.set(sx, 1.02, 2.04);
    bodyGroup.add(post);
  }
  const bullCross = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.98, 8)).rotateZ(Math.PI / 2),
    pal.gunmetal
  );
  bullCross.position.set(0, 1.24, 2.04);
  bodyGroup.add(bullCross);

  const grille = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.92, 0.34, 0.08)),
    pal.armorDark
  );
  grille.position.set(0, 1.08, 1.93);
  bodyGroup.add(grille);

  // Twin glowing LED headlights + volumetric light cones
  const lampGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12)).rotateX(Math.PI / 2);
  const beamGeo = trackGeo(new THREE.ConeGeometry(0.68, 3.2, 12, 1, true));
  beamGeo.rotateX(-Math.PI / 2);
  const headlightBeams: THREE.Mesh[] = [];
  for (const sx of [-0.66, 0.66]) {
    const lamp = new THREE.Mesh(lampGeo, pal.headlightGlow);
    lamp.position.set(sx, 1.08, 1.95);
    bodyGroup.add(lamp);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(sx, 0.98, 3.55);
    bodyGroup.add(beam);
    headlightBeams.push(beam);
  }

  // Sloped armored windshield frame + tinted ballistic glass
  const windshieldFrame = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.66, 0.62, 0.09, 2, 0.02)),
    oliveMat
  );
  windshieldFrame.position.set(0, 1.56, 0.56);
  windshieldFrame.rotation.x = -0.22;
  bodyGroup.add(windshieldFrame);

  const windshieldGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.48, 0.48, 0.11)),
    pal.canopyGlass
  );
  windshieldGlass.position.set(0, 1.56, 0.56);
  windshieldGlass.rotation.x = -0.22;
  bodyGroup.add(windshieldGlass);

  // Rear tactical canvas soft-top & tubular roll cage pillars
  const roof = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.68, 0.16, 2.32, 2, 0.04)),
    canvasTopMat
  );
  roof.position.set(0, 1.88, -0.64);
  bodyGroup.add(roof);

  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.82, 8));
  for (const sx of [-0.78, 0.78]) {
    for (const pz of [-0.25, -1.68]) {
      const p = new THREE.Mesh(pillarGeo, pal.gunmetal);
      p.position.set(sx, 1.46, pz);
      bodyGroup.add(p);
    }
    const sideStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.06, 2.4)),
      accentMat
    );
    sideStripe.position.set(sx * 1.15, 0.96, -0.2);
    bodyGroup.add(sideStripe);
  }

  // Rear-mounted full-size spare tire + tactical red taillights
  const spareTire = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 14)).rotateX(Math.PI / 2),
    pal.rubberTrack
  );
  spareTire.position.set(-0.22, 1.12, -2.02);
  bodyGroup.add(spareTire);

  const spareRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.29, 10)).rotateX(Math.PI / 2),
    pal.gunmetal
  );
  spareRim.position.set(-0.22, 1.12, -2.02);
  bodyGroup.add(spareRim);

  // Fuel jerrycan next to spare tire
  const jerrycan = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.32, 0.46, 0.18, 2, 0.02)),
    pal.eraBlock
  );
  jerrycan.position.set(0.48, 1.08, -1.99);
  bodyGroup.add(jerrycan);

  const tailLampGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.06));
  for (const sx of [-0.72, 0.72]) {
    const tail = new THREE.Mesh(tailLampGeo, pal.navRed);
    tail.position.set(sx, 0.92, -1.94);
    bodyGroup.add(tail);
  }

  // Flexible radio whip antenna
  const antenna = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.01, 0.018, 1.25, 6)),
    pal.chromeSteel
  );
  antenna.position.set(-0.78, 1.72, -1.78);
  bodyGroup.add(antenna);

  const dispose = buildDisposeFn(ownedGeos, ownedMats);

  return {
    root,
    update(_dt: number, t: number) {
      // Subtle diesel engine idle rumble
      bodyGroup.position.y = Math.sin(t * 26) * 0.0045;
      bodyGroup.rotation.z = Math.sin(t * 13) * 0.0022;
      antenna.rotation.x = -0.1 + Math.sin(t * 3.1) * 0.05;
      antenna.rotation.z = Math.cos(t * 2.4) * 0.04;
      beamMat.opacity = 0.12 + Math.sin(t * 4.2) * 0.025;
      for (const b of headlightBeams) {
        b.scale.setScalar(0.98 + Math.sin(t * 5.0) * 0.02);
      }
    },
    dispose,
  };
}

/**
 * Builds a high-detail PBR PUBG-style Desert Armored Assault Buggy (~2.08m W × 1.56m H × 3.88m L).
 * Local convention: +Z forward, +Y up, grounded at y = 0.
 */
export function buildArmoredBuggy3D(accentHex = 0xf59e0b): ShowcaseVehicleHandle3D {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const desertArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb69564,
      metalness: 0.42,
      roughness: 0.46,
    })
  );
  applyPBRTextureSetToMaterial(desertArmorMat, 'steel_deck_industrial', 2, 2, 0.4, {
    applyAlbedo: false,
    envMapIntensity: 1.15,
  });

  const accentMat = trackMat(createAccentMaterial(accentHex));
  const turboGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.28,
    })
  );

  const root = new THREE.Group();
  root.name = 'vehicle_armored_buggy';

  // Wide-stance oversized off-road tires (front slightly narrower than rear)
  addOffroadWheelCluster(
    root,
    [
      [-0.98, 0.42, 1.34],
      [0.98, 0.42, 1.34],
    ],
    0.42,
    0.34,
    pal,
    trackGeo
  );
  addOffroadWheelCluster(
    root,
    [
      [-1.02, 0.48, -1.24],
      [1.02, 0.48, -1.24],
    ],
    0.48,
    0.42,
    pal,
    trackGeo
  );

  // Exposed coil-over suspension wishbone arms
  const armGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.68, 6)).rotateZ(Math.PI / 2);
  const shockGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.56, 8));
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [1.34, -1.24]) {
      const arm = new THREE.Mesh(armGeo, pal.gunmetal);
      arm.position.set(sx, 0.44, sz);
      root.add(arm);
      const shock = new THREE.Mesh(shockGeo, accentMat);
      shock.position.set(sx * 0.94, 0.74, sz);
      shock.rotation.z = sx > 0 ? 0.34 : -0.34;
      root.add(shock);
    }
  }

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Low-slung wedge armored tub
  const mainTub = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.42, 0.46, 3.32, 2, 0.05)),
    desertArmorMat
  );
  mainTub.position.set(0, 0.72, 0.04);
  bodyGroup.add(mainTub);

  // Sloped ballistic front nose cone
  const nose = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.18, 0.28, 1.12, 2, 0.04)),
    desertArmorMat
  );
  nose.position.set(0, 0.92, 1.24);
  nose.rotation.x = 0.26;
  bodyGroup.add(nose);

  // Front bash plate + amber accent trim
  const skidPlate = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.06, 0.12, 0.52, 2, 0.02)),
    pal.armorDark
  );
  skidPlate.position.set(0, 0.54, 1.74);
  skidPlate.rotation.x = -0.48;
  bodyGroup.add(skidPlate);

  // Exposed tubular steel roll-cage frame
  const tubeRadius = 0.036;
  const aPillarGeo = trackGeo(new THREE.CylinderGeometry(tubeRadius, tubeRadius, 0.96, 8));
  const roofRailGeo = trackGeo(new THREE.CylinderGeometry(tubeRadius, tubeRadius, 1.62, 8)).rotateX(Math.PI / 2);
  const rearBraceGeo = trackGeo(new THREE.CylinderGeometry(tubeRadius, tubeRadius, 1.18, 8));
  const crossBarGeo = trackGeo(new THREE.CylinderGeometry(tubeRadius, tubeRadius, 1.28, 8)).rotateZ(Math.PI / 2);

  for (const sx of [-0.62, 0.62]) {
    const aPillar = new THREE.Mesh(aPillarGeo, pal.gunmetal);
    aPillar.position.set(sx, 1.24, 0.66);
    aPillar.rotation.x = -0.58;
    bodyGroup.add(aPillar);

    const rail = new THREE.Mesh(roofRailGeo, pal.gunmetal);
    rail.position.set(sx, 1.54, -0.26);
    bodyGroup.add(rail);

    const rearBrace = new THREE.Mesh(rearBraceGeo, pal.gunmetal);
    rearBrace.position.set(sx, 1.2, -1.24);
    rearBrace.rotation.x = 0.54;
    bodyGroup.add(rearBrace);

    const sideAccent = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.07, 1.85)),
      accentMat
    );
    sideAccent.position.set(sx * 1.18, 0.78, 0.06);
    bodyGroup.add(sideAccent);
  }

  for (const cz of [0.42, -0.48, -1.04]) {
    const cross = new THREE.Mesh(crossBarGeo, pal.gunmetal);
    cross.position.set(0, 1.54, cz);
    bodyGroup.add(cross);
  }

  // Roof-mounted twin tactical floodlight bar
  const lightBar = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.92, 0.1, 0.12, 2, 0.02)),
    pal.armorDark
  );
  lightBar.position.set(0, 1.62, 0.44);
  bodyGroup.add(lightBar);

  const roofLampGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.06));
  for (const lx of [-0.26, 0, 0.26]) {
    const lamp = new THREE.Mesh(roofLampGeo, pal.headlightGlow);
    lamp.position.set(lx, 1.62, 0.5);
    bodyGroup.add(lamp);
  }

  // Twin bucket seats inside open roll-cage cockpit
  const seatGeo = trackGeo(new RoundedBoxGeometry(0.42, 0.54, 0.14, 2, 0.03));
  for (const sx of [-0.32, 0.32]) {
    const seat = new THREE.Mesh(seatGeo, pal.armorDark);
    seat.position.set(sx, 1.06, -0.26);
    seat.rotation.x = -0.18;
    bodyGroup.add(seat);
  }

  // Exposed rear turbocharged V6 engine block + twin glowing exhaust pipes
  const engineBlock = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.86, 0.44, 0.76, 2, 0.04)),
    pal.gunmetal
  );
  engineBlock.position.set(0, 1.04, -1.28);
  bodyGroup.add(engineBlock);

  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.52, 8)).rotateX(Math.PI / 2);
  for (const sx of [-0.28, 0.28]) {
    const pipe = new THREE.Mesh(pipeGeo, turboGlowMat);
    pipe.position.set(sx, 0.94, -1.78);
    bodyGroup.add(pipe);
  }

  // Front headlights
  const frontLampGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.09, 0.08));
  for (const sx of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(frontLampGeo, pal.headlightGlow);
    hl.position.set(sx, 0.84, 1.72);
    bodyGroup.add(hl);
  }

  const dispose = buildDisposeFn(ownedGeos, ownedMats);

  return {
    root,
    update(_dt: number, t: number) {
      // Crisp high-rev desert buggy idle hum
      bodyGroup.position.y = Math.sin(t * 32) * 0.005;
      bodyGroup.rotation.z = Math.cos(t * 16) * 0.0025;
      turboGlowMat.emissiveIntensity = 1.25 + Math.sin(t * 5.6) * 0.35;
    },
    dispose,
  };
}

/**
 * Builds a high-detail PBR Vikendi Arctic Snowmobile (~1.32m W × 1.26m H × 3.15m L).
 * Local convention: +Z forward, +Y up, grounded at y = 0.
 */
export function buildSnowmobile3D(accentHex = 0x38bdf8): ShowcaseVehicleHandle3D {
  const pal = getVehiclePalette();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const arcticWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce7f2,
      metalness: 0.32,
      roughness: 0.3,
    })
  );
  const accentMat = trackMat(createAccentMaterial(accentHex));
  const ledHeadlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      toneMapped: false,
    })
  );

  const root = new THREE.Group();
  root.name = 'vehicle_snowmobile';

  // Rear heavy rubber snow-track assembly (grounded at y = 0)
  const trackBase = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.56, 0.36, 1.72, 2, 0.06)),
    pal.rubberTrack
  );
  trackBase.position.set(0, 0.18, -0.58);
  root.add(trackBase);

  // Twin front articulated skis (grounded at y = 0.04)
  const skiGeo = trackGeo(new RoundedBoxGeometry(0.22, 0.06, 1.18, 2, 0.02));
  const skiTipGeo = trackGeo(new RoundedBoxGeometry(0.22, 0.06, 0.28, 2, 0.02));
  const skiStrutGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8));
  for (const sx of [-0.56, 0.56]) {
    const ski = new THREE.Mesh(skiGeo, pal.armorDark);
    ski.position.set(sx, 0.04, 0.96);
    root.add(ski);

    const skiTip = new THREE.Mesh(skiTipGeo, accentMat);
    skiTip.position.set(sx, 0.11, 1.62);
    skiTip.rotation.x = -0.46;
    root.add(skiTip);

    const strut = new THREE.Mesh(skiStrutGeo, pal.chromeSteel);
    strut.position.set(sx * 0.86, 0.36, 0.96);
    strut.rotation.z = sx > 0 ? 0.3 : -0.3;
    root.add(strut);
  }

  // Sprung fuselage body group
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Main chassis tunnel
  const tunnel = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.68, 0.26, 2.24, 2, 0.04)),
    pal.armorDark
  );
  tunnel.position.set(0, 0.46, -0.24);
  bodyGroup.add(tunnel);

  // Aerodynamic front ice-white cowling
  const cowl = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.84, 0.44, 1.24, 3, 0.09)),
    arcticWhiteMat
  );
  cowl.position.set(0, 0.72, 0.72);
  cowl.rotation.x = 0.18;
  bodyGroup.add(cowl);

  // Glacier-blue side accent cowling strips
  const sideFinGeo = trackGeo(new RoundedBoxGeometry(0.08, 0.18, 1.12, 2, 0.02));
  for (const sx of [-0.44, 0.44]) {
    const fin = new THREE.Mesh(sideFinGeo, accentMat);
    fin.position.set(sx, 0.7, 0.64);
    fin.rotation.x = 0.14;
    bodyGroup.add(fin);
  }

  // Smoked curved windscreen
  const windscreen = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.64, 0.36, 0.08, 2, 0.03)),
    pal.canopyGlass
  );
  windscreen.position.set(0, 1.06, 0.46);
  windscreen.rotation.x = -0.58;
  bodyGroup.add(windscreen);

  // Steering column & wide handlebars
  const stem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 0.36, 8)),
    pal.gunmetal
  );
  stem.position.set(0, 0.98, 0.22);
  stem.rotation.x = -0.35;
  bodyGroup.add(stem);

  const handlebar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.84, 8)).rotateZ(Math.PI / 2),
    pal.chromeSteel
  );
  handlebar.position.set(0, 1.12, 0.16);
  bodyGroup.add(handlebar);

  // Padded saddle seat + rear luggage rack
  const seat = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.46, 0.26, 1.16, 2, 0.06)),
    pal.armorDark
  );
  seat.position.set(0, 0.74, -0.56);
  bodyGroup.add(seat);

  const tailRack = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.56, 0.08, 0.42, 2, 0.02)),
    pal.gunmetal
  );
  tailRack.position.set(0, 0.64, -1.32);
  bodyGroup.add(tailRack);

  // Bright twin LED nose headlights & rear snow-beacon taillight
  const headStrip = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.52, 0.11, 0.08, 2, 0.02)),
    ledHeadlightMat
  );
  headStrip.position.set(0, 0.72, 1.34);
  bodyGroup.add(headStrip);

  const tailBeacon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.06)),
    pal.navRed
  );
  tailBeacon.position.set(0, 0.68, -1.54);
  bodyGroup.add(tailBeacon);

  const dispose = buildDisposeFn(ownedGeos, ownedMats);

  return {
    root,
    update(_dt: number, t: number) {
      // Crisp 2-stroke snowmobile idle vibration
      bodyGroup.position.y = Math.sin(t * 36) * 0.004;
      bodyGroup.rotation.z = Math.sin(t * 18) * 0.002;
      handlebar.rotation.x = Math.sin(t * 28) * 0.015;
    },
    dispose,
  };
}

