import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { mountGlbSwap, type GlbSwapHandle } from './glbLoader';
import {
  applyPanoramicSkyEnvironment,
  applyPBRTextureSetToMaterial,
  type AtmosphericEnvResult,
} from './PhotorealPBR';

export type GameMode3D = 'range' | 'siege' | 'extraction' | 'tower';

export interface ModeWorldBuildOptions {
  /** When true (WeChat MP learning compliance), omits barbed-wire Hesco & military Humvee */
  isSciFiMp?: boolean;
  isMobile?: boolean;
  renderer?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
}

export interface DroneRig3D {
  index: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rotors: THREE.Object3D[];
  hitbox: THREE.Mesh;
  headHitbox: THREE.Mesh;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  lastKey: string;
  crashing: boolean;
  crashVel: THREE.Vector3;
  baseX: number;
  baseY: number;
}

export interface SiegeWorld3D {
  envGroup: THREE.Group;
  radarDish: THREE.Group;
  dronesGroup: THREE.Group;
  drones: DroneRig3D[];
  mothershipGroup: THREE.Group;
  mothershipRotors: THREE.Object3D[];
  mothershipCoreMat: THREE.MeshStandardMaterial;
  applySky?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, isMobile?: boolean) => AtmosphericEnvResult;
  dispose?: () => void;
}

export interface ExtractionWorld3D {
  envGroup: THREE.Group;
  vaultDoorPivot: THREE.Group;
  relicPivot: THREE.Group;
  showcasePivot?: THREE.Group;
  relicMeshes: THREE.Mesh[]; // 0: Watch, 1: Quantum Cube, 2: Crimson Star Core
  beaconBeam: THREE.Mesh;
  laserGrid: THREE.Group;
  applySky?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, isMobile?: boolean) => AtmosphericEnvResult;
  dispose?: () => void;
}

export interface TowerWorld3D {
  envGroup: THREE.Group;
  turretGroup: THREE.Group;
  turretHead: THREE.Group;
  turretCrystal: THREE.Mesh;
  turretShield: THREE.Mesh;
  orbitalBeam: THREE.Mesh;
  orbitalRing: THREE.Mesh;
  applySky?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, isMobile?: boolean) => AtmosphericEnvResult;
  dispose?: () => void;
}

/**
 * Wires the v17 photographic panoramic sky & real-sky PMREM IBL matching each combat mode:
 * - `siege`: moonlit tactical storm (`night_storm` via `'blizzard_night'`)
 * - `extraction` / `tower` / `range`: Zero Dam overcast alpine dawn (`zerodam_dawn` via `'clear_day'`)
 */
export function applyModePanoramicSky(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  mode: GameMode3D,
  isMobile?: boolean
): AtmosphericEnvResult {
  const preset = mode === 'siege' ? 'blizzard_night' : 'clear_day';
  return applyPanoramicSkyEnvironment(renderer, scene, preset, {
    isMobile,
    applyFog: true,
  });
}

/**
 * Wraps a Blender Y-up rotor pivot so incrementing `adapter.rotation.z`
 * (used by TacticalRange3D's frame loop) produces pure horizontal Y-axis spin:
 * Rx(-PI/2) * Rz(theta) * Rx(+PI/2) === Ry(theta).
 */
function attachZToYRotorAdapter(pivotNode: THREE.Object3D): THREE.Object3D {
  const spinAdapter = new THREE.Group();
  spinAdapter.rotation.x = -Math.PI / 2;

  const counterTilt = new THREE.Group();
  counterTilt.rotation.x = Math.PI / 2;

  const existing = [...pivotNode.children];
  for (let i = 0; i < existing.length; i++) {
    counterTilt.add(existing[i]);
  }
  spinAdapter.add(counterTilt);
  pivotNode.add(spinAdapter);
  return spinAdapter;
}

function attachAutoCancelCleanup(
  envGroup: THREE.Group,
  swaps: GlbSwapHandle[],
  abortController: AbortController,
  skyRef?: { current: AtmosphericEnvResult | null }
): () => void {
  let cleaned = false;
  const dispose = () => {
    if (cleaned) return;
    cleaned = true;
    abortController.abort();
    for (let i = 0; i < swaps.length; i++) {
      swaps[i].cancel();
    }
    swaps.length = 0;
    if (skyRef?.current) {
      skyRef.current.dispose();
      skyRef.current = null;
    }
  };
  envGroup.addEventListener('removed', dispose);
  return dispose;
}

/**
 * Delta Force Tactical Slate HUD Plate mounted over 3D drones / mech targets.
 * Matte dark armor backing (`#11161c`), crisp `2px` recessed steel border + L-shaped tactical
 * corner brackets, brushed champagne-amber stencil callsign, and zero loud neon cyan arcade rims.
 */
export function paintHoloTag(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  word: string,
  hotkey: number,
  hovered: boolean,
  hoverCrit: boolean,
  status: 'normal' | 'hit' | 'miss' | 'emp' | 'lobby',
  accentColor: string,
  prefix: string
) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Matte ballistic slate backing gradient (Delta Force tactical armor aesthetic)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (status === 'hit') {
    bgGrad.addColorStop(0, 'rgba(13, 46, 36, 0.94)');
    bgGrad.addColorStop(1, 'rgba(9, 30, 24, 0.96)');
  } else if (status === 'miss') {
    bgGrad.addColorStop(0, 'rgba(64, 18, 24, 0.94)');
    bgGrad.addColorStop(1, 'rgba(42, 12, 16, 0.96)');
  } else if (status === 'emp') {
    bgGrad.addColorStop(0, 'rgba(18, 26, 36, 0.86)');
    bgGrad.addColorStop(1, 'rgba(13, 19, 27, 0.90)');
  } else if (hovered) {
    bgGrad.addColorStop(0, 'rgba(25, 33, 43, 0.96)');
    bgGrad.addColorStop(1, 'rgba(16, 22, 29, 0.97)');
  } else {
    bgGrad.addColorStop(0, 'rgba(19, 25, 32, 0.94)');
    bgGrad.addColorStop(1, 'rgba(13, 17, 23, 0.96)');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Restrained 2px recessed steel border
  const bracketColor =
    status === 'hit'
      ? '#34d399'
      : status === 'miss'
        ? '#e11d48'
        : status === 'emp'
          ? '#64748b'
          : hoverCrit
            ? '#e2b86b'
            : hovered
              ? accentColor || '#d4af63'
              : '#8a99aa';

  ctx.strokeStyle =
    status === 'hit'
      ? 'rgba(52, 211, 153, 0.48)'
      : status === 'miss'
        ? 'rgba(225, 29, 72, 0.50)'
        : hovered || hoverCrit
          ? 'rgba(226, 184, 107, 0.52)'
          : 'rgba(168, 184, 200, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Crisp L-shaped tactical corner brackets (24px arms)
  const leg = 24;
  const inset = 5;
  ctx.strokeStyle = bracketColor;
  ctx.lineWidth = hovered || hoverCrit ? 5 : 4;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(inset, inset + leg);
  ctx.lineTo(inset, inset);
  ctx.lineTo(inset + leg, inset);
  // Top-right
  ctx.moveTo(w - inset - leg, inset);
  ctx.lineTo(w - inset, inset);
  ctx.lineTo(w - inset, inset + leg);
  // Bottom-left
  ctx.moveTo(inset, h - inset - leg);
  ctx.lineTo(inset, h - inset);
  ctx.lineTo(inset + leg, h - inset);
  // Bottom-right
  ctx.moveTo(w - inset - leg, h - inset);
  ctx.lineTo(w - inset, h - inset);
  ctx.lineTo(w - inset, h - inset - leg);
  ctx.stroke();

  // Subtle top military stencil header strip + 1.5px hairline divider
  ctx.fillStyle = hoverCrit ? 'rgba(226, 184, 107, 0.14)' : 'rgba(255, 255, 255, 0.035)';
  ctx.fillRect(10, 10, w - 20, 44);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 54);
  ctx.lineTo(w - 10, 54);
  ctx.stroke();

  const callsignNum = String(hotkey).padStart(2, '0');
  const cleanPrefix = prefix === 'DRONE' ? 'RECON' : prefix;
  ctx.fillStyle = '#e2b86b';
  ctx.font = '800 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`[${callsignNum}] ${cleanPrefix}`, 24, 33);

  ctx.fillStyle =
    status === 'hit'
      ? '#6ee7b7'
      : status === 'miss'
        ? '#fda4af'
        : status === 'emp'
          ? '#94a3b8'
          : hoverCrit
            ? '#f0cf8e'
            : hovered
              ? '#e2b86b'
              : '#94a3b8';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    status === 'emp'
      ? 'OFFLINE'
      : status === 'hit'
        ? 'CONFIRMED'
        : status === 'miss'
          ? 'MISSED'
          : hoverCrit
            ? 'CRIT ×2'
            : hovered
              ? 'LOCKED'
              : 'STANDBY',
    w - 24,
    33
  );

  // High-contrast warm-ivory main target word
  const isCjk = /[\u4e00-\u9fff]/.test(word);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = status === 'emp' ? 'rgba(148, 163, 184, 0.42)' : '#f4f6fa';

  if (isCjk) {
    const cleanZh = word.trim();
    const parts = cleanZh.split(/[；;]/).filter(Boolean);
    const lines =
      parts.length >= 2 && cleanZh.length > 6
        ? [parts[0], parts.slice(1).join('；')]
        : cleanZh.length > 7
          ? [cleanZh.slice(0, Math.ceil(cleanZh.length / 2)), cleanZh.slice(Math.ceil(cleanZh.length / 2))]
          : [cleanZh];
    const zhSize = lines.length > 1 ? 46 : cleanZh.length > 5 ? 54 : 64;
    ctx.font = `800 ${zhSize}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
    if (lines.length === 1) {
      ctx.fillText(lines[0], w / 2, h * 0.65, w - 52);
    } else {
      ctx.fillText(lines[0], w / 2, h * 0.54, w - 52);
      ctx.fillText(lines[1], w / 2, h * 0.78, w - 52);
    }
  } else {
    const fontSize = word.length > 13 ? 44 : word.length > 10 ? 54 : word.length > 7 ? 66 : 74;
    ctx.font = `800 ${fontSize}px "Inter", "JetBrains Mono", sans-serif`;
    ctx.fillText(word, w / 2, h * 0.65, w - 52);
  }

  if (status === 'emp') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, h * 0.65);
    ctx.lineTo(w - 42, h * 0.65);
    ctx.stroke();
  }

  texture.needsUpdate = true;
}

/**
 * MODE 2: DELTA FORCE ZERO-DAM FORWARD OPERATING BASE
 * - 360° craggy canyon mountain perimeter (`env_combat_terrain_ring.glb`, zero primitive pyramids or star dots!)
 * - Twin real military watchtowers (`env_military_watchtower.glb`)
 * - Foreground Hesco bastions (`prop_hesco_bunker.glb`, omitted in MP learning mode) & weathered Jersey barriers
 * - Parked armored tactical Humvee (`!isSciFiMp`), corrugated ISO containers, Pelican crate, phased-array radar mast
 * - 4 forged-carbon `enemy_scout_drone.glb` quadcopters + `veh_attack_gunship.glb` boss
 */
export function buildDroneSiegeWorld(options?: ModeWorldBuildOptions): SiegeWorld3D {
  const isSciFiMp = options?.isSciFiMp ?? isWeChatMpLearningMode();
  const isMobile = Boolean(options?.isMobile);
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  const glbSwaps: GlbSwapHandle[] = [];
  const abortController = new AbortController();
  const skyRef: { current: AtmosphericEnvResult | null } = { current: null };

  const applySky = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mobileOverride?: boolean
  ): AtmosphericEnvResult => {
    if (skyRef.current) {
      skyRef.current.dispose();
    }
    skyRef.current = applyModePanoramicSky(renderer, scene, 'siege', mobileOverride ?? isMobile);
    return skyRef.current;
  };
  if (options?.renderer && options?.scene) {
    applySky(options.renderer, options.scene, isMobile);
  }

  // 1. Weathered Concrete PBR Forward Operating Base Apron (zero plastic flat grey!)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x6f7985,
    roughness: 0.88,
    metalness: 0.06,
  });
  applyPBRTextureSetToMaterial(groundMat, 'concrete_weathered', 14, 14, 0.9, {
    applyAlbedo: true,
    isMobile,
    envMapIntensity: 0.68,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -26);
  ground.receiveShadow = !isMobile;
  envGroup.add(ground);

  // Subtle worn military airfield apron stripes (muted ochre, zero arcade neon)
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xb69554,
    roughness: 0.86,
    metalness: 0.04,
    transparent: true,
    opacity: 0.44,
  });
  for (const x of [-5.8, 0, 5.8]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 52), stripeMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.016, -26);
    line.receiveShadow = !isMobile;
    envGroup.add(line);
  }

  // 2. 360° Photorealistic Craggy Mountain Perimeter (`env_combat_terrain_ring.glb`, frozen static, no shadow cast)
  const terrainAnchor = new THREE.Group();
  terrainAnchor.position.set(0, -0.15, -24);
  envGroup.add(terrainAnchor);
  glbSwaps.push(
    mountGlbSwap(terrainAnchor, null, 'env_combat_terrain_ring', undefined, {
      signal: abortController.signal,
      castShadow: false,
      receiveShadow: false,
      freezeStatic: true,
      isMobile,
      envMapIntensity: 0.58,
      pbrRepeat: 6,
    })
  );

  // 3. Shared PBR Concrete & Industrial Steel Materials for Low-Profile Foreground Curb & Phased-Array Radar
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x7a838e,
    metalness: 0.06,
    roughness: 0.9,
  });
  applyPBRTextureSetToMaterial(wallMat, 'concrete_weathered', 6, 1, 0.95, {
    applyAlbedo: true,
    isMobile,
    envMapIntensity: 0.62,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3d4856,
    metalness: 0.74,
    roughness: 0.42,
  });
  applyPBRTextureSetToMaterial(steelMat, 'steel_deck_industrial', 2, 3, 0.8, {
    applyAlbedo: true,
    isMobile,
    envMapIntensity: 0.82,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1b222c,
    metalness: 0.82,
    roughness: 0.36,
  });

  // Low-profile weathered concrete curb anchoring the foreground firing line (0 puffy pillow sandbag boxes!)
  const wall = new THREE.Mesh(new RoundedBoxGeometry(11.6, 0.34, 0.56, 2, 0.03), wallMat);
  wall.position.set(0, 0.16, -3.45);
  wall.castShadow = !isMobile;
  wall.receiveShadow = !isMobile;
  envGroup.add(wall);

  // 4. Real Blender 4.0 Foreground Defensive Fortifications & Base Cover Props (all frozen static!)
  // Center-front weathered concrete Jersey barriers (low height <= 0.92m so portrait/desktop drones stay 100% clear)
  for (const [bx, bz, rotY, sc] of [
    [-1.45, -4.05, 0.05, 0.78],
    [1.45, -4.05, -0.05, 0.78],
    [-2.6, -10.8, 0.1, 0.92],
    [2.8, -11.2, -0.14, 0.92],
  ] as const) {
    const anchor = new THREE.Group();
    anchor.position.set(bx, 0, bz);
    anchor.rotation.y = rotY;
    envGroup.add(anchor);
    glbSwaps.push(
      mountGlbSwap(anchor, null, 'prop_jersey_barrier', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        envMapIntensity: 0.74,
        scale: sc,
      })
    );
  }

  // Flank Hesco Bastion Bunkers + Armored Humvee (strictly omitted under WeChat MP compliance!)
  if (!isSciFiMp) {
    for (const [hx, hz, rotY] of [
      [-4.65, -4.75, 0.28],
      [4.75, -4.75, -0.28],
    ] as const) {
      const hescoAnchor = new THREE.Group();
      hescoAnchor.position.set(hx, 0, hz);
      hescoAnchor.rotation.y = rotY;
      envGroup.add(hescoAnchor);
      glbSwaps.push(
        mountGlbSwap(hescoAnchor, null, 'prop_hesco_bunker', undefined, {
          signal: abortController.signal,
          castShadow: !isMobile,
          receiveShadow: !isMobile,
          freezeStatic: true,
          isMobile,
          envMapIntensity: 0.7,
          scale: 0.78,
        })
      );
    }

    const humveeAnchor = new THREE.Group();
    humveeAnchor.position.set(7.4, 0, -10.6);
    humveeAnchor.rotation.y = -0.62;
    envGroup.add(humveeAnchor);
    glbSwaps.push(
      mountGlbSwap(humveeAnchor, null, 'prop_military_humvee', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        ballisticGlass: true,
        envMapIntensity: 0.85,
        scale: 0.96,
      })
    );
  } else {
    // Clean concrete Jersey flanks for WeChat MP aerospace observatory mode
    for (const [bx, bz, rotY] of [
      [-4.65, -4.75, 0.28],
      [4.75, -4.75, -0.28],
    ] as const) {
      const mpAnchor = new THREE.Group();
      mpAnchor.position.set(bx, 0, bz);
      mpAnchor.rotation.y = rotY;
      envGroup.add(mpAnchor);
      glbSwaps.push(
        mountGlbSwap(mpAnchor, null, 'prop_jersey_barrier', undefined, {
          signal: abortController.signal,
          castShadow: !isMobile,
          receiveShadow: !isMobile,
          freezeStatic: true,
          isMobile,
          envMapIntensity: 0.74,
          scale: 0.84,
        })
      );
    }
  }

  // Corrugated ISO Cargo Containers flanking mid-far perimeter
  for (const [cx, cz, rotY] of [
    [-10.4, -15.8, 0.26],
    [10.8, -16.6, -0.32],
  ] as const) {
    const containerAnchor = new THREE.Group();
    containerAnchor.position.set(cx, 0, cz);
    containerAnchor.rotation.y = rotY;
    envGroup.add(containerAnchor);
    glbSwaps.push(
      mountGlbSwap(containerAnchor, null, 'prop_cargo_container', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        envMapIntensity: 0.8,
        scale: 0.95,
      })
    );
  }

  // Pelican Tactical Supply Crate near right foreground flank
  const crateAnchor = new THREE.Group();
  crateAnchor.position.set(3.8, 0, -3.75);
  crateAnchor.rotation.y = -0.38;
  envGroup.add(crateAnchor);
  glbSwaps.push(
    mountGlbSwap(crateAnchor, null, 'prop_supply_crate', undefined, {
      signal: abortController.signal,
      castShadow: !isMobile,
      receiveShadow: !isMobile,
      freezeStatic: true,
      isMobile,
      envMapIntensity: 0.85,
      scale: 0.82,
    })
  );

  // 5. Twin Real Blender 4.0 Military Guard Watchtowers (`env_military_watchtower.glb`)
  for (const [wx, wz, rotY] of [
    [-11.8, -20.5, 0.36],
    [11.8, -20.5, -0.36],
  ] as const) {
    const wtAnchor = new THREE.Group();
    wtAnchor.position.set(wx, 0, wz);
    wtAnchor.rotation.y = rotY;
    envGroup.add(wtAnchor);
    glbSwaps.push(
      mountGlbSwap(wtAnchor, null, 'env_military_watchtower', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        ballisticGlass: true,
        envMapIntensity: 0.8,
        scale: 0.92,
      })
    );
  }

  // 6. Realistic Grounded Armored Phased-Array Tactical Radar Mast on Left Flank
  const radarPlinth = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.52, 1.45, 2, 0.04), wallMat);
  radarPlinth.position.set(-7.1, 0.26, -10.4);
  radarPlinth.castShadow = !isMobile;
  radarPlinth.receiveShadow = !isMobile;
  envGroup.add(radarPlinth);

  const radarTower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.1, 8), steelMat);
  radarTower.position.set(-7.1, 2.05, -10.4);
  radarTower.castShadow = !isMobile;
  envGroup.add(radarTower);

  // Rotating Phased-Array Radar Head (mounted atop stationary tower)
  const radarDish = new THREE.Group();
  radarDish.position.set(-7.1, 3.72, -10.4);
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.38, 10), darkTrimMat);
  radarDish.add(rotorHub);

  const arrayHousing = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.78, 0.22, 2, 0.03), steelMat);
  arrayHousing.position.set(0, 0.34, 0.05);
  arrayHousing.rotation.x = -0.18;
  arrayHousing.castShadow = true;
  radarDish.add(arrayHousing);

  const arrayFaceMat = new THREE.MeshStandardMaterial({
    color: 0x16202e,
    metalness: 0.85,
    roughness: 0.26,
  });
  const arrayFace = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.62, 0.06, 2, 0.02), arrayFaceMat);
  arrayFace.position.set(0, 0.34, 0.16);
  arrayFace.rotation.x = -0.18;
  radarDish.add(arrayFace);

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe2b86b,
    metalness: 0.88,
    roughness: 0.22,
  });
  const arrayRail = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.06, 0.09, 2, 0.015), goldTrimMat);
  arrayRail.position.set(0, 0.74, 0.08);
  radarDish.add(arrayRail);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    toneMapped: false,
  });
  const beaconTip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 8), beaconMat);
  beaconTip.position.set(0, 0.86, 0.04);
  radarDish.add(beaconTip);
  envGroup.add(radarDish);

  // ==================== 4 ARMED FLYING 3D QUAD-ROTOR DRONES (BLENDER GLB HOT-SWAP!) ====================
  const dronesGroup = new THREE.Group();
  envGroup.add(dronesGroup);

  const drones: DroneRig3D[] = [];
  const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0x263140, metalness: 0.82, roughness: 0.28 });
  const droneArmorMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.34 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.68, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false });
  const critMat = new THREE.MeshStandardMaterial({
    color: 0xe2b86b,
    emissive: 0xd97706,
    emissiveIntensity: 1.45,
    metalness: 0.82,
    roughness: 0.24,
  });

  const xs = [-3.6, -1.2, 1.2, 3.6];
  const ys = [3.1, 2.55, 2.75, 3.2];

  for (let i = 0; i < 4; i++) {
    const root = new THREE.Group();
    root.position.set(xs[i], ys[i], -14);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Fallback procedural drone container (hidden the instant enemy_scout_drone.glb mounts!)
    const proceduralFallback = new THREE.Group();
    bodyGroup.add(proceduralFallback);

    const hull = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.38, 0.85, 2, 0.06), droneBodyMat);
    proceduralFallback.add(hull);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), eyeMat);
    eye.position.set(0, -0.02, 0.42);
    proceduralFallback.add(eye);

    const rotors: THREE.Object3D[] = [];
    for (const [bx, bz] of [
      [-0.78, -0.48],
      [0.78, -0.48],
      [-0.78, 0.48],
      [0.78, 0.48],
    ]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.1), droneArmorMat);
      arm.position.set(bx * 0.55, 0.06, bz * 0.55);
      arm.rotation.y = Math.atan2(bz, bx);
      proceduralFallback.add(arm);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.18, 10), droneArmorMat);
      pod.position.set(bx, 0.08, bz);
      proceduralFallback.add(pod);

      const blade = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), rotorMat);
      blade.rotation.x = -Math.PI / 2;
      blade.position.set(bx, 0.2, bz);
      proceduralFallback.add(blade);
      rotors.push(blade);
    }

    // Top golden CRIT ×2 turbine beacon (stays visible over GLB dorsal housing as crit target!)
    const critCore = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.14, 12), critMat);
    critCore.position.set(0, 0.3, 0);
    bodyGroup.add(critCore);

    // Crisp unlit overhead Holographic Word Plate suspended below drone belly!
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 260;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.08),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
    plate.position.set(0, -0.92, 0.1);
    bodyGroup.add(plate);

    // Raycast Hitboxes (Body + Golden Crit Turbine!)
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 1.65, 1.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, -0.58, 0);
    hitbox.userData = { targetIndex: i, isHeadshot: false };
    bodyGroup.add(hitbox);

    const headHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    headHitbox.position.set(0, 0.32, 0);
    headHitbox.userData = { targetIndex: i, isHeadshot: true };
    bodyGroup.add(headHitbox);

    const rig: DroneRig3D = {
      index: i,
      root,
      bodyGroup,
      rotors,
      hitbox,
      headHitbox,
      canvas,
      ctx,
      texture,
      lastKey: '',
      crashing: false,
      crashVel: new THREE.Vector3(),
      baseX: xs[i],
      baseY: ys[i],
    };

    // Progressive hot-swap to realistic Blender 4.0 forged-carbon quad-rotor drone!
    glbSwaps.push(
      mountGlbSwap(
        bodyGroup,
        proceduralFallback,
        'models/enemies/enemy_scout_drone.glb',
        (instance) => {
          const glbRotors: THREE.Object3D[] = [];
          for (let r = 1; r <= 4; r++) {
            const pName = `pivot_rotor_${r}`;
            const pivot = instance.pivots[pName] || instance.root.getObjectByName(pName);
            if (pivot) {
              glbRotors.push(attachZToYRotorAdapter(pivot));
            }
          }
          if (glbRotors.length > 0) {
            rig.rotors = glbRotors;
          }
        },
        {
          signal: abortController.signal,
          scale: 1.55,
          castShadow: true,
          receiveShadow: true,
          applyGunmetalPbr: true,
          envMapIntensity: 1.0,
        }
      )
    );

    dronesGroup.add(root);
    drones.push(rig);
  }

  // ==================== GIANT 3D MOTHERSHIP BOSS (PHASE 3 IN SIEGE MODE) ====================
  const mothershipGroup = new THREE.Group();
  mothershipGroup.position.set(0, 2.7, -12.5);
  mothershipGroup.visible = false;
  envGroup.add(mothershipGroup);

  const mothershipFallback = new THREE.Group();
  mothershipGroup.add(mothershipFallback);

  const bossHull = new THREE.Mesh(new RoundedBoxGeometry(4.4, 1.15, 2.2, 2, 0.12), steelMat);
  mothershipFallback.add(bossHull);

  const mothershipCoreMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    toneMapped: false,
  });
  const bossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), mothershipCoreMat);
  bossCore.position.set(0, -0.36, 0.92);
  mothershipGroup.add(bossCore);

  const mothershipRotors: THREE.Object3D[] = [];
  for (const rx of [-2.85, 2.85]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.55, 16), droneArmorMat);
    nacelle.position.set(rx, 0.15, 0);
    mothershipFallback.add(nacelle);
    const blade = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.95, 16), rotorMat);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(rx, 0.48, 0);
    mothershipFallback.add(blade);
    mothershipRotors.push(blade);
  }

  const siegeWorld: SiegeWorld3D = {
    envGroup,
    radarDish,
    dronesGroup,
    drones,
    mothershipGroup,
    mothershipRotors,
    mothershipCoreMat,
    applySky,
  };

  // Hot-swap Mothership hull with realistic Blender stealth attack gunship!
  glbSwaps.push(
    mountGlbSwap(
      mothershipGroup,
      mothershipFallback,
      'veh_attack_gunship',
      (instance) => {
        const mainRotor =
          instance.pivots.pivot_main_rotor || instance.root.getObjectByName('pivot_main_rotor');
        if (mainRotor) {
          siegeWorld.mothershipRotors = [attachZToYRotorAdapter(mainRotor)];
        }
      },
      {
        signal: abortController.signal,
        scale: 1.65,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        isMobile,
        applyGunmetalPbr: true,
        envMapIntensity: 1.0,
      }
    )
  );

  // Automatic zero-leak cleanup when envGroup/dronesGroup is removed OR when drone[0].texture.dispose() runs on unmount
  const dispose = attachAutoCancelCleanup(envGroup, glbSwaps, abortController, skyRef);
  dronesGroup.addEventListener('removed', dispose);
  if (drones[0]) {
    const origDispose = drones[0].texture.dispose.bind(drones[0].texture);
    drones[0].texture.dispose = () => {
      dispose();
      origDispose();
    };
  }
  siegeWorld.dispose = dispose;

  return siegeWorld;
}

let cachedVaultFloorTex: THREE.CanvasTexture | null = null;
let cachedVaultWallTex: THREE.CanvasTexture | null = null;
let cachedTowerBridgeTex: THREE.CanvasTexture | null = null;

function getVaultFloorTexture(): THREE.CanvasTexture {
  if (cachedVaultFloorTex) return cachedVaultFloorTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Deep obsidian metallic vault slab base
    ctx.fillStyle = '#0f1623';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle alternating brushed titanium floor tiles (4x4 grid)
    const tile = 128;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#141e2e' : '#111927';
        ctx.fillRect(gx * tile + 3, gy * tile + 3, tile - 6, tile - 6);

        // Inner micro-bevel seam
        ctx.strokeStyle = 'rgba(148, 179, 224, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx * tile + 10, gy * tile + 10, tile - 20, tile - 20);

        // Corner security rivets
        ctx.fillStyle = 'rgba(229, 169, 60, 0.36)';
        for (const [rx, ry] of [
          [16, 16],
          [tile - 16, 16],
          [16, tile - 16],
          [tile - 16, tile - 16],
        ]) {
          ctx.beginPath();
          ctx.arc(gx * tile + rx, gy * tile + ry, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp gilded bronze expansion gridlines + subtle cyan telemetry crosshairs
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.28)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= 512; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Subtle anti-slip diamond micro-treads
    ctx.fillStyle = 'rgba(226, 232, 240, 0.05)';
    for (let y = 32; y < 512; y += 32) {
      for (let x = 32; x < 512; x += 32) {
        ctx.fillRect(x - 3, y - 1, 6, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 11);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedResource = true;
  cachedVaultFloorTex = tex;
  return tex;
}

function getVaultWallTexture(): THREE.CanvasTexture {
  if (cachedVaultWallTex) return cachedVaultWallTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#101724');
    grad.addColorStop(0.55, '#192436');
    grad.addColorStop(1, '#0e1522');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Armored steel bulkhead vertical ribs
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(x, 0, 5, 512);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fillRect(x + 5, 0, 2, 512);
    }

    // Horizontal recessed armored band + warm gold security datum stripe
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 224, 512, 64);
    ctx.fillStyle = '#e5a93c';
    ctx.fillRect(0, 244, 512, 6);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(0, 266, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedResource = true;
  cachedVaultWallTex = tex;
  return tex;
}

function getTowerBridgeTexture(): THREE.CanvasTexture {
  if (cachedTowerBridgeTex) return cachedTowerBridgeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#172030';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 64) {
      ctx.strokeRect(4, y + 4, 248, 56);
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedResource = true;
  cachedTowerBridgeTex = tex;
  return tex;
}

/**
 * MODE 3: APEX LEXICON ARMORED BANK VAULT EXTRACTION (GOLDEN MYTHIC RELICS + OCTAGONAL BLAST DOOR + GLASS DISPLAY SHOWCASE!)
 */
export function buildExtractionVaultWorld(options?: ModeWorldBuildOptions): ExtractionWorld3D {
  const isMobile = Boolean(options?.isMobile);
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  const glbSwaps: GlbSwapHandle[] = [];
  const abortController = new AbortController();
  const skyRef: { current: AtmosphericEnvResult | null } = { current: null };

  const applySky = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mobileOverride?: boolean
  ): AtmosphericEnvResult => {
    if (skyRef.current) {
      skyRef.current.dispose();
    }
    skyRef.current = applyModePanoramicSky(renderer, scene, 'extraction', mobileOverride ?? isMobile);
    return skyRef.current;
  };
  if (options?.renderer && options?.scene) {
    applySky(options.renderer, options.scene, isMobile);
  }

  const vaultFloorTex = getVaultFloorTexture();
  const vaultWallTex = getVaultWallTexture();

  const vaultWallMat = new THREE.MeshStandardMaterial({
    map: vaultWallTex,
    color: 0xdbe6f6,
    metalness: 0.62,
    roughness: 0.38,
  });
  applyPBRTextureSetToMaterial(vaultWallMat, 'steel_deck_industrial', 4, 2, 0.45, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.85,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1c2535,
    metalness: 0.8,
    roughness: 0.28,
  });
  applyPBRTextureSetToMaterial(darkSteelMat, 'steel_deck_industrial', 2, 2, 0.42, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.9,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b485c,
    metalness: 0.88,
    roughness: 0.22,
  });
  applyPBRTextureSetToMaterial(brushedSteelMat, 'gunmetal_brushed', 2, 2, 0.35, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.95,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe2b86b,
    emissive: 0x7c4a08,
    emissiveIntensity: 0.22,
    metalness: 0.92,
    roughness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
  });

  // 1. Gridded Brushed-Titanium Armored Vault Floor, Walls & Recessed Ceiling
  const floorMat = new THREE.MeshStandardMaterial({
    map: vaultFloorTex,
    color: 0xe6eefc,
    metalness: 0.56,
    roughness: 0.34,
  });
  applyPBRTextureSetToMaterial(floorMat, 'steel_deck_industrial', 6, 11, 0.4, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.85,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 38), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -14);
  floor.receiveShadow = !isMobile;
  envGroup.add(floor);

  // Flanking Pelican Armored Vault Crates inside the corridor
  for (const [cx, rotY] of [
    [-3.7, 0.42],
    [3.7, -0.42],
  ] as const) {
    const crateAnchor = new THREE.Group();
    crateAnchor.position.set(cx, 0, -8.8);
    crateAnchor.rotation.y = rotY;
    envGroup.add(crateAnchor);
    glbSwaps.push(
      mountGlbSwap(crateAnchor, null, 'prop_supply_crate', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        envMapIntensity: 0.9,
        scale: 0.85,
      })
    );
  }

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 38),
    new THREE.MeshStandardMaterial({ color: 0x0d1420, metalness: 0.5, roughness: 0.65 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 6.2, -14);
  envGroup.add(ceiling);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(18, 7.2), vaultWallMat);
  backWall.position.set(0, 3.6, -21.5);
  envGroup.add(backWall);

  for (const sx of [-6.4, 6.4]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(38, 7.2), vaultWallMat);
    side.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    side.position.set(sx, 3.6, -14);
    envGroup.add(side);
  }

  // 2. Converging Gold & Cyan Floor LED Runner Strips leading straight to the Hero Vault!
  for (const sx of [-1.85, 1.85]) {
    const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 16.5), goldGlowMat);
    goldStrip.position.set(sx, 0.015, -8.5);
    envGroup.add(goldStrip);

    const cyanStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 16.5), cyanGlowMat);
    cyanStrip.position.set(sx * 1.15, 0.015, -8.5);
    envGroup.add(cyanStrip);
  }

  // 3. Symmetrical Beveled Vault Security Pillars, Arched Ceiling Ribs & Warm/Cool Tactical Light Bars
  for (const z of [-5.2, -10.4, -15.4]) {
    // Overhead beveled steel ceiling arch rib + glowing tactical soffit bar
    const archBeam = new THREE.Mesh(new RoundedBoxGeometry(12.2, 0.34, 0.42, 2, 0.04), darkSteelMat);
    archBeam.position.set(0, 5.85, z);
    envGroup.add(archBeam);

    const ceilingLight = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.07, 0.14), z === -10.4 ? goldGlowMat : cyanGlowMat);
    ceilingLight.position.set(0, 5.64, z);
    envGroup.add(ceilingLight);

    for (const sx of [-5.2, 5.2]) {
      const col = new THREE.Mesh(new RoundedBoxGeometry(0.76, 6.1, 0.78, 2, 0.05), darkSteelMat);
      col.position.set(sx, 3.05, z);
      envGroup.add(col);

      // Plinth base + gilded double security collars
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.42, 1.04, 2, 0.04), brushedSteelMat);
      plinth.position.set(sx, 0.21, z);
      envGroup.add(plinth);

      for (const by of [1.45, 3.25, 5.2]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.86), goldTrimMat);
        band.position.set(sx, by, z);
        envGroup.add(band);
      }

      // Recessed vertical glowing cyan security strip facing the center corridor
      const vertGlow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.4, 0.08), cyanGlowMat);
      vertGlow.position.set(sx + (sx < 0 ? 0.39 : -0.39), 2.8, z);
      envGroup.add(vertGlow);
    }
  }

  // 4. HERO FRONT ILLUMINATED GLASS DISPLAY SHOWCASE (Dead-center at z = -10.6, ALWAYS visible in Lobby!)
  const frontPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.18, 0.96, 8),
    darkSteelMat
  );
  frontPlinth.position.set(0, 0.48, -10.6);
  envGroup.add(frontPlinth);

  const frontGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 10, 8), goldTrimMat);
  frontGoldRing.rotation.x = Math.PI / 2;
  frontGoldRing.rotation.z = Math.PI / 8;
  frontGoldRing.position.set(0, 0.98, -10.6);
  envGroup.add(frontGoldRing);

  const floorHalo = new THREE.Mesh(
    new THREE.RingGeometry(1.38, 1.54, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.set(0, 0.025, -10.6);
  envGroup.add(floorHalo);

  // Translucent armored glass vitrine cylinder + 4 slender gilded corner stanchions
  const glassCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 1.48, 8, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
      metalness: 0.2,
      roughness: 0.08,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  glassCase.position.set(0, 1.72, -10.6);
  envGroup.add(glassCase);

  const glassCap = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.036, 8, 8), goldTrimMat);
  glassCap.rotation.x = Math.PI / 2;
  glassCap.position.set(0, 2.46, -10.6);
  envGroup.add(glassCap);

  const stanchionGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.5, 8);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const post = new THREE.Mesh(stanchionGeo, goldTrimMat);
    post.position.set(Math.cos(ang) * 0.78, 1.72, -10.6 + Math.sin(ang) * 0.78);
    envGroup.add(post);
  }

  // Animated Hero Showcase inside Glass Case: Floating Quantum Cipher Cube + Orbiting Crimson Star Core!
  const showcasePivot = new THREE.Group();
  showcasePivot.position.set(0, 1.74, -10.6);
  envGroup.add(showcasePivot);

  const showcaseCube = new THREE.Mesh(
    new RoundedBoxGeometry(0.62, 0.62, 0.62, 3, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.25,
      metalness: 0.88,
      roughness: 0.14,
    })
  );
  showcaseCube.rotation.set(0.45, 0.55, 0.28);
  showcasePivot.add(showcaseCube);

  const showcaseCubeFrame = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.026, 8, 24), goldTrimMat);
  showcaseCubeFrame.rotation.x = Math.PI / 3;
  showcasePivot.add(showcaseCubeFrame);

  const showcaseCrimsonGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.65,
      metalness: 0.45,
      roughness: 0.08,
    })
  );
  showcaseCrimsonGem.position.set(0.52, 0.26, 0.22);
  showcasePivot.add(showcaseCrimsonGem);

  // 5. HERO ARMORED OCTAGONAL BANK-VAULT BLAST DOOR (looming dramatically behind the glass case at z = -15.8!)
  const octFrame = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.34, 8, 8), darkSteelMat);
  octFrame.rotation.z = Math.PI / 8;
  octFrame.position.set(0, 2.55, -15.9);
  envGroup.add(octFrame);

  const octGoldRim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.085, 8, 8), goldTrimMat);
  octGoldRim.rotation.z = Math.PI / 8;
  octGoldRim.position.set(0, 2.55, -15.68);
  envGroup.add(octGoldRim);

  const octCyanRing = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.035, 8, 32), cyanGlowMat);
  octCyanRing.position.set(0, 2.55, -15.62);
  envGroup.add(octCyanRing);

  const vaultDoorPivot = new THREE.Group();
  vaultDoorPivot.position.set(-2.35, 2.55, -15.55);
  const doorDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.22, 2.22, 0.34, 8),
    brushedSteelMat
  );
  doorDisc.rotation.x = Math.PI / 2;
  doorDisc.rotation.y = Math.PI / 8;
  doorDisc.position.set(2.35, 0, 0);
  vaultDoorPivot.add(doorDisc);

  // 8 Heavy Steel Radial Locking Bolts around Vault Blast Door face
  const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.56, 8);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, darkSteelMat);
    bolt.position.set(2.35 + Math.cos(ang) * 1.68, Math.sin(ang) * 1.68, 0.16);
    bolt.rotation.z = ang + Math.PI / 2;
    vaultDoorPivot.add(bolt);
  }

  // Oversized Golden Vault Locking Wheel
  const wheelOuter = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.09, 10, 24), goldTrimMat);
  wheelOuter.position.set(2.35, 0, 0.28);
  vaultDoorPivot.add(wheelOuter);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 12), goldTrimMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelHub.position.set(2.35, 0, 0.28);
  vaultDoorPivot.add(wheelHub);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.095, 0.08), goldTrimMat);
    spoke.position.set(2.35, 0, 0.28);
    spoke.rotation.z = (i * Math.PI) / 4;
    vaultDoorPivot.add(spoke);
  }
  envGroup.add(vaultDoorPivot);

  // 6. Criss-Cross Translucent Red & Cyan Security Laser Grid (disables when vault is breached!)
  const laserGrid = new THREE.Group();
  const redLaserMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyanLaserMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let y = 0.85; y <= 3.65; y += 0.92) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 10.4, 8), redLaserMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, y, -13.6);
    laserGrid.add(beam);
  }
  for (const tilt of [-0.34, 0.34]) {
    const diag = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 11.2, 8), cyanLaserMat);
    diag.rotation.z = Math.PI / 2 + tilt;
    diag.position.set(0, 2.35, -14.1);
    laserGrid.add(diag);
  }
  envGroup.add(laserGrid);

  // 7. Inner Vault Illuminated Relic Chamber (revealed behind the swinging octagonal blast door!)
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.2, 1.15, 8),
    darkSteelMat
  );
  pedestal.position.set(0, 0.58, -18.2);
  envGroup.add(pedestal);

  const pedTrim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.04, 10, 32), goldTrimMat);
  pedTrim.rotation.x = Math.PI / 2;
  pedTrim.position.set(0, 1.18, -18.2);
  envGroup.add(pedTrim);

  const relicPivot = new THREE.Group();
  relicPivot.position.set(0, 2.25, -18.2);
  envGroup.add(relicPivot);

  // Relic 0: Imperial Golden Pocket Watch (黄金怀表)
  const watchMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
      metalness: 0.95,
      roughness: 0.14,
    })
  );
  watchMesh.rotation.x = Math.PI / 2;
  relicPivot.add(watchMesh);

  // Relic 1: Quantum Cipher Cube (量子词砖)
  const brickMesh = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 1.08, 1.08, 3, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.0,
      metalness: 0.86,
      roughness: 0.16,
    })
  );
  brickMesh.visible = false;
  relicPivot.add(brickMesh);

  // Relic 2: Crimson Star Core Mythic Diamond (赤星之心!)
  const diamondMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.92, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.25,
      metalness: 0.55,
      roughness: 0.08,
    })
  );
  diamondMesh.visible = false;
  relicPivot.add(diamondMesh);

  // Green Extraction Helicopter Beacon Pillar
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.0, 9.0, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x2dd48a,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beaconBeam.position.set(0, 4.5, -18.2);
  beaconBeam.visible = false;
  envGroup.add(beaconBeam);

  // 8. Warm Gold & Cool Cyan Tactical Accent Lights (0 shadows, low cost, high architectural depth!)
  const goldShowcaseLight = new THREE.PointLight(0xffcf6e, 3.2, 16, 1.5);
  goldShowcaseLight.position.set(0, 3.6, -10.2);
  envGroup.add(goldShowcaseLight);

  const cyanVaultLight = new THREE.PointLight(0x38bdf8, 2.8, 18, 1.5);
  cyanVaultLight.position.set(0, 3.8, -14.8);
  envGroup.add(cyanVaultLight);

  const dispose = attachAutoCancelCleanup(envGroup, glbSwaps, abortController, skyRef);

  return {
    envGroup,
    vaultDoorPivot,
    relicPivot,
    showcasePivot,
    relicMeshes: [watchMesh, brickMesh, diamondMesh],
    beaconBeam,
    laserGrid,
    applySky,
    dispose,
  };
}

/**
 * MODE 4: TACTICAL 3D MID-LANE TOWER CLASH + ORBITAL ULTIMATE LASER!
 */
export function buildTowerClashWorld(options?: ModeWorldBuildOptions): TowerWorld3D {
  const isSciFiMp = options?.isSciFiMp ?? isWeChatMpLearningMode();
  const isMobile = Boolean(options?.isMobile);
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  const glbSwaps: GlbSwapHandle[] = [];
  const abortController = new AbortController();
  const skyRef: { current: AtmosphericEnvResult | null } = { current: null };

  const applySky = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mobileOverride?: boolean
  ): AtmosphericEnvResult => {
    if (skyRef.current) {
      skyRef.current.dispose();
    }
    skyRef.current = applyModePanoramicSky(renderer, scene, 'tower', mobileOverride ?? isMobile);
    return skyRef.current;
  };
  if (options?.renderer && options?.scene) {
    applySky(options.renderer, options.scene, isMobile);
  }

  // 360° Craggy Canyon Terrain Ring framing the bridge vista against zerodam_dawn sky
  const terrainAnchor = new THREE.Group();
  terrainAnchor.position.set(0, -1.2, -26);
  envGroup.add(terrainAnchor);
  glbSwaps.push(
    mountGlbSwap(terrainAnchor, null, 'env_combat_terrain_ring', undefined, {
      signal: abortController.signal,
      castShadow: false,
      receiveShadow: false,
      freezeStatic: true,
      isMobile,
      envMapIntensity: 0.62,
      pbrRepeat: 6,
    })
  );

  // Twin flanking Military Watchtowers framing the far turret compound
  for (const [wx, wz, rotY] of [
    [-11.5, -24.5, 0.34],
    [11.5, -24.5, -0.34],
  ] as const) {
    const wtAnchor = new THREE.Group();
    wtAnchor.position.set(wx, -0.6, wz);
    wtAnchor.rotation.y = rotY;
    envGroup.add(wtAnchor);
    glbSwaps.push(
      mountGlbSwap(wtAnchor, null, 'env_military_watchtower', undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        ballisticGlass: true,
        envMapIntensity: 0.78,
        scale: 0.9,
      })
    );
  }

  // Elevated Mid-Lane Textured Tactical Stone & Steel Bridge with PBR Concrete Normal/Roughness
  const bridgeTex = getTowerBridgeTexture();
  const bridgeMat = new THREE.MeshStandardMaterial({
    map: bridgeTex,
    color: 0xcbd5e1,
    metalness: 0.32,
    roughness: 0.64,
  });
  applyPBRTextureSetToMaterial(bridgeMat, 'concrete_weathered', 4, 14, 0.72, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.75,
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.6, 48), bridgeMat);
  bridge.position.set(0, -0.3, -20);
  bridge.receiveShadow = !isMobile;
  envGroup.add(bridge);

  // Flanking Blender Concrete Jersey Barriers / Hesco Bastions lining the tactical bridge approach
  for (const [bx, bz, rotY] of [
    [-4.35, -7.8, 0.14],
    [4.35, -7.8, -0.14],
    [-4.35, -14.8, 0.08],
    [4.35, -14.8, -0.08],
  ] as const) {
    const barrierAnchor = new THREE.Group();
    barrierAnchor.position.set(bx, 0, bz);
    barrierAnchor.rotation.y = rotY;
    envGroup.add(barrierAnchor);
    const propKey = !isSciFiMp && Math.abs(bz) < 10 ? 'prop_hesco_bunker' : 'prop_jersey_barrier';
    glbSwaps.push(
      mountGlbSwap(barrierAnchor, null, propKey, undefined, {
        signal: abortController.signal,
        castShadow: !isMobile,
        receiveShadow: !isMobile,
        freezeStatic: true,
        isMobile,
        envMapIntensity: 0.76,
        scale: propKey === 'prop_hesco_bunker' ? 0.72 : 0.85,
      })
    );
  }

  // Subdued Allied vs Hostile Mid-Lane Tactical Guide Rails
  const alliedRailMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e8c,
    emissive: 0x2563eb,
    emissiveIntensity: 0.55,
    metalness: 0.65,
    roughness: 0.35,
  });
  const enemyRailMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d2c,
    emissive: 0xbe123c,
    emissiveIntensity: 0.65,
    metalness: 0.65,
    roughness: 0.35,
  });
  for (const sx of [-5.75, 5.75]) {
    const nearRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 18), alliedRailMat);
    nearRail.position.set(sx, 0.18, -7);
    envGroup.add(nearRail);

    const farRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 22), enemyRailMat);
    farRail.position.set(sx, 0.18, -27);
    envGroup.add(farRail);
  }

  // Center lane diamond crest
  const centerLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 36),
    new THREE.MeshBasicMaterial({ color: 0xe2b86b, transparent: true, opacity: 0.35 })
  );
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.set(0, 0.02, -18);
  envGroup.add(centerLine);

  // ==================== TOWERING 3D ENEMY LASER DEFENSE TURRET ====================
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 0, -21.5);
  envGroup.add(turretGroup);

  const towerArmorMat = new THREE.MeshStandardMaterial({
    color: 0x323d4e,
    metalness: 0.78,
    roughness: 0.34,
  });
  applyPBRTextureSetToMaterial(towerArmorMat, 'steel_deck_industrial', 2, 2, 0.65, {
    applyAlbedo: false,
    isMobile,
    envMapIntensity: 0.9,
  });
  const crimsonGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    toneMapped: false,
  });

  // Heavy octagonal armored pedestal & shaft
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.4, 8), towerArmorMat);
  base.position.y = 0.7;
  base.castShadow = !isMobile;
  base.receiveShadow = !isMobile;
  turretGroup.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.65, 3.6, 8), towerArmorMat);
  shaft.position.y = 3.1;
  shaft.castShadow = !isMobile;
  turretGroup.add(shaft);

  // Rotating Turret Head with Twin Laser Prongs
  const turretHead = new THREE.Group();
  turretHead.position.y = 5.3;
  turretGroup.add(turretHead);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.16, 10, 24), towerArmorMat);
  crown.rotation.x = Math.PI / 2;
  turretHead.add(crown);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const prong = new THREE.Mesh(new RoundedBoxGeometry(0.32, 1.5, 0.32, 2, 0.04), towerArmorMat);
    prong.position.set(Math.cos(ang) * 1.32, 0.35, Math.sin(ang) * 1.32);
    turretHead.add(prong);
  }

  // Floating Pulsing Crimson Power Crystal inside Turret Crown!
  const turretCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), crimsonGlowMat);
  turretCrystal.position.y = 5.85;
  turretGroup.add(turretCrystal);

  // Translucent Hex Shield Dome protecting the Turret
  const turretShield = new THREE.Mesh(
    new THREE.SphereGeometry(2.65, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  turretShield.position.y = 4.6;
  turretGroup.add(turretShield);

  // ==================== [R] SKY-SPLITTING 3D ORBITAL ULTIMATE LASER BEAM! ====================
  const orbitalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 32, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbitalBeam.position.set(0, 16, -21.5);
  orbitalBeam.visible = false;
  envGroup.add(orbitalBeam);

  const orbitalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.4, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbitalRing.rotation.x = -Math.PI / 2;
  orbitalRing.position.set(0, 0.15, -21.5);
  orbitalRing.visible = false;
  envGroup.add(orbitalRing);

  const dispose = attachAutoCancelCleanup(envGroup, glbSwaps, abortController, skyRef);

  return {
    envGroup,
    turretGroup,
    turretHead,
    turretCrystal,
    turretShield,
    orbitalBeam,
    orbitalRing,
    applySky,
    dispose,
  };
}
