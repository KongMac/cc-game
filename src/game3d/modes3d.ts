import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type GameMode3D = 'range' | 'siege' | 'extraction' | 'tower';

export interface DroneRig3D {
  index: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rotors: THREE.Mesh[];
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
  mothershipRotors: THREE.Mesh[];
  mothershipCoreMat: THREE.MeshStandardMaterial;
}

export interface ExtractionWorld3D {
  envGroup: THREE.Group;
  vaultDoorPivot: THREE.Group;
  relicPivot: THREE.Group;
  showcasePivot?: THREE.Group;
  relicMeshes: THREE.Mesh[]; // 0: Watch, 1: Quantum Cube, 2: Crimson Star Core
  beaconBeam: THREE.Mesh;
  laserGrid: THREE.Group;
}

export interface TowerWorld3D {
  envGroup: THREE.Group;
  turretGroup: THREE.Group;
  turretHead: THREE.Group;
  turretCrystal: THREE.Mesh;
  turretShield: THREE.Mesh;
  orbitalBeam: THREE.Mesh;
  orbitalRing: THREE.Mesh;
}

/** Crisp unlit holographic callout tag mounted over 3D drones / mech minions */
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

  const bg =
    status === 'hit'
      ? 'rgba(6, 78, 59, 0.94)'
      : status === 'miss'
        ? 'rgba(127, 29, 29, 0.94)'
        : status === 'emp'
          ? 'rgba(12, 42, 68, 0.85)'
          : hovered
            ? 'rgba(20, 44, 72, 0.96)'
            : 'rgba(10, 18, 30, 0.92)';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const border =
    status === 'hit'
      ? '#34d399'
      : status === 'miss'
        ? '#fb7185'
        : status === 'emp'
          ? '#38bdf8'
          : hoverCrit
            ? '#fde047'
            : hovered
              ? accentColor
              : '#38bdf8';
  ctx.strokeStyle = border;
  ctx.lineWidth = hovered ? 12 : 7;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Top badge bar
  ctx.fillStyle = hoverCrit ? 'rgba(245, 158, 11, 0.35)' : 'rgba(15, 36, 60, 0.9)';
  ctx.fillRect(12, 12, w - 24, 48);

  ctx.fillStyle = '#fde047';
  ctx.font = '900 30px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`[${hotkey}] ${prefix}`, 24, 36);

  ctx.fillStyle = hoverCrit ? '#fde047' : status === 'emp' ? '#7dd3fc' : '#bae6fd';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    status === 'emp' ? 'EMP DOWN' : hoverCrit ? 'CRIT ×2' : hovered ? 'LOCKED' : 'HOSTILE',
    w - 24,
    36
  );

  const isCjk = /[\u4e00-\u9fff]/.test(word);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = status === 'emp' ? 'rgba(125,211,252,0.35)' : '#ffffff';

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
    ctx.font = `900 ${zhSize}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
    if (lines.length === 1) {
      ctx.fillText(lines[0], w / 2, h * 0.64, w - 48);
    } else {
      ctx.fillText(lines[0], w / 2, h * 0.53, w - 48);
      ctx.fillText(lines[1], w / 2, h * 0.77, w - 48);
    }
  } else {
    const fontSize = word.length > 13 ? 44 : word.length > 10 ? 54 : word.length > 7 ? 66 : 76;
    ctx.font = `900 ${fontSize}px "Inter", "JetBrains Mono", sans-serif`;
    ctx.fillText(word, w / 2, h * 0.64, w - 48);
  }

  if (status === 'emp') {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(40, h * 0.64);
    ctx.lineTo(w - 40, h * 0.64);
    ctx.stroke();
  }

  texture.needsUpdate = true;
}

/**
 * MODE 2: OUTDOOR NIGHT FORWARD OPERATING BASE + 4 FLYING 3D ARMED DRONES + MOTHERSHIP BOSS!
 */
export function buildDroneSiegeWorld(): SiegeWorld3D {
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  // Starry night tactical horizon ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0x18212b, roughness: 0.9, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -28);
  envGroup.add(ground);

  // Runway / perimeter floodlight grid lines on tarmac
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const x of [-6, 0, 6]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 52), stripeMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.02, -26);
    envGroup.add(line);
  }

  // Distant mountain/city tactical silhouette ridge
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x111926, roughness: 0.95 });
  for (let i = 0; i < 9; i++) {
    const h = 4 + ((i * 7) % 8);
    const w = 7 + ((i * 5) % 6);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 4), ridgeMat);
    peak.position.set(-28 + i * 7, h / 2 - 0.5, -52 - (i % 3) * 4);
    peak.rotation.y = 0.4 * i;
    envGroup.add(peak);
  }

  // Starfield points high above night battlefield
  const starPos = new Float32Array(180 * 3);
  for (let i = 0; i < 180; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 90;
    starPos[i * 3 + 1] = 8 + Math.random() * 28;
    starPos[i * 3 + 2] = -20 - Math.random() * 45;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  envGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.22, transparent: true, opacity: 0.8 })
    )
  );

  // Foreground FOB Sandbag & Steel Perimeter Wall (low profile so portrait bottom-row drones stay 100% unobstructed!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, metalness: 0.5, roughness: 0.65 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0x6f624c, roughness: 0.9 });
  const wall = new THREE.Mesh(new RoundedBoxGeometry(11.5, 0.62, 0.6, 2, 0.05), wallMat);
  wall.position.set(0, 0.24, -3.2);
  envGroup.add(wall);

  for (let i = -4; i <= 4; i++) {
    const bag = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.24, 0.42, 2, 0.08), sandMat);
    bag.position.set(i * 1.05, 0.66, -3.15);
    bag.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
    envGroup.add(bag);
  }

  // Twin Floodlight Watchtowers flanking the base
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a3646, metalness: 0.75, roughness: 0.35 });
  const floodMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  for (const sx of [-7.5, 7.5]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), steelMat);
    mast.position.set(sx, 3.75, -14);
    envGroup.add(mast);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.35), floodMat);
    lamp.position.set(sx * 0.94, 7.2, -13.6);
    lamp.rotation.y = sx > 0 ? -0.35 : 0.35;
    envGroup.add(lamp);
  }

  // Rotating Tactical Radar Dish on Left Flank
  const radarDish = new THREE.Group();
  radarDish.position.set(-6.5, 3.8, -9.5);
  const dishPed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 3.8, 8), steelMat);
  dishPed.position.y = -1.9;
  radarDish.add(dishPed);
  const dishBowl = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })
  );
  dishBowl.rotation.x = Math.PI * 0.65;
  radarDish.add(dishBowl);
  envGroup.add(radarDish);

  // ==================== 4 ARMED FLYING 3D QUAD-ROTOR DRONES ====================
  const dronesGroup = new THREE.Group();
  envGroup.add(dronesGroup);

  const drones: DroneRig3D[] = [];
  const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0x263140, metalness: 0.82, roughness: 0.28 });
  const droneArmorMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.34 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false });
  const critMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false });

  const xs = [-3.6, -1.2, 1.2, 3.6];
  const ys = [3.1, 2.55, 2.75, 3.2];

  for (let i = 0; i < 4; i++) {
    const root = new THREE.Group();
    root.position.set(xs[i], ys[i], -14);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Armored central fuselage
    const hull = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.38, 0.85, 2, 0.06), droneBodyMat);
    bodyGroup.add(hull);

    // Glowing crimson camera eye sensor (front)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), eyeMat);
    eye.position.set(0, -0.02, 0.42);
    bodyGroup.add(eye);

    // Top golden CRIT ×2 turbine core!
    const critCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 12), critMat);
    critCore.position.set(0, 0.28, 0);
    bodyGroup.add(critCore);

    // 4 Quad-Rotor Booms + Spinning Rotor Discs
    const rotors: THREE.Mesh[] = [];
    for (const [bx, bz] of [
      [-0.78, -0.48],
      [0.78, -0.48],
      [-0.78, 0.48],
      [0.78, 0.48],
    ]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.1), droneArmorMat);
      arm.position.set(bx * 0.55, 0.06, bz * 0.55);
      arm.rotation.y = Math.atan2(bz, bx);
      bodyGroup.add(arm);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.18, 10), droneArmorMat);
      pod.position.set(bx, 0.08, bz);
      bodyGroup.add(pod);

      const blade = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), rotorMat);
      blade.rotation.x = -Math.PI / 2;
      blade.position.set(bx, 0.2, bz);
      bodyGroup.add(blade);
      rotors.push(blade);
    }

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

    dronesGroup.add(root);
    drones.push({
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
    });
  }

  // ==================== GIANT 3D MOTHERSHIP BOSS (PHASE 3 IN SIEGE MODE) ====================
  const mothershipGroup = new THREE.Group();
  mothershipGroup.position.set(0, 2.7, -12.5);
  mothershipGroup.visible = false;
  envGroup.add(mothershipGroup);

  const bossHull = new THREE.Mesh(new RoundedBoxGeometry(4.4, 1.15, 2.2, 2, 0.12), droneBodyMat);
  mothershipGroup.add(bossHull);

  const mothershipCoreMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const bossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), mothershipCoreMat);
  bossCore.position.set(0, -0.32, 0.9);
  mothershipGroup.add(bossCore);

  const mothershipRotors: THREE.Mesh[] = [];
  for (const rx of [-2.85, 2.85]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.55, 16), droneArmorMat);
    nacelle.position.set(rx, 0.15, 0);
    mothershipGroup.add(nacelle);
    const blade = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.95, 16), rotorMat);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(rx, 0.48, 0);
    mothershipGroup.add(blade);
    mothershipRotors.push(blade);
  }

  return {
    envGroup,
    radarDish,
    dronesGroup,
    drones,
    mothershipGroup,
    mothershipRotors,
    mothershipCoreMat,
  };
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
export function buildExtractionVaultWorld(): ExtractionWorld3D {
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  const vaultFloorTex = getVaultFloorTexture();
  const vaultWallTex = getVaultWallTexture();

  const vaultWallMat = new THREE.MeshStandardMaterial({
    map: vaultWallTex,
    color: 0xdbe6f6,
    metalness: 0.62,
    roughness: 0.38,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1c2535,
    metalness: 0.8,
    roughness: 0.28,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b485c,
    metalness: 0.88,
    roughness: 0.22,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf0b949,
    emissive: 0x7c4a08,
    emissiveIntensity: 0.25,
    metalness: 0.92,
    roughness: 0.18,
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
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 38),
    new THREE.MeshStandardMaterial({
      map: vaultFloorTex,
      color: 0xe6eefc,
      metalness: 0.56,
      roughness: 0.32,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -14);
  envGroup.add(floor);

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
  const goldShowcaseLight = new THREE.PointLight(0xffcf6e, 3.8, 16, 1.4);
  goldShowcaseLight.position.set(0, 3.6, -10.2);
  envGroup.add(goldShowcaseLight);

  const cyanVaultLight = new THREE.PointLight(0x38bdf8, 3.4, 18, 1.4);
  cyanVaultLight.position.set(0, 3.8, -14.8);
  envGroup.add(cyanVaultLight);

  return {
    envGroup,
    vaultDoorPivot,
    relicPivot,
    showcasePivot,
    relicMeshes: [watchMesh, brickMesh, diamondMesh],
    beaconBeam,
    laserGrid,
  };
}

/**
 * MODE 4: TACTICAL 3D MID-LANE TOWER CLASH + ORBITAL ULTIMATE LASER!
 */
export function buildTowerClashWorld(): TowerWorld3D {
  const envGroup = new THREE.Group();
  envGroup.visible = false;

  // Elevated Mid-Lane Textured Tactical Stone & Steel Bridge
  const bridgeTex = getTowerBridgeTexture();
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.6, 48),
    new THREE.MeshStandardMaterial({
      map: bridgeTex,
      color: 0xdbe6f6,
      metalness: 0.42,
      roughness: 0.56,
    })
  );
  bridge.position.set(0, -0.3, -20);
  envGroup.add(bridge);

  // Glowing Cyan (Allied) vs Crimson (Enemy) Mid-Lane Energy Rails
  const alliedRailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const enemyRailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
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
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45 })
  );
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.set(0, 0.02, -18);
  envGroup.add(centerLine);

  // ==================== TOWERING 3D ENEMY LASER DEFENSE TURRET ====================
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 0, -21.5);
  envGroup.add(turretGroup);

  const towerArmorMat = new THREE.MeshStandardMaterial({
    color: 0x2c3442,
    metalness: 0.78,
    roughness: 0.32,
  });
  const crimsonGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Heavy octagonal armored pedestal & shaft
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.4, 8), towerArmorMat);
  base.position.y = 0.7;
  turretGroup.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.65, 3.6, 8), towerArmorMat);
  shaft.position.y = 3.1;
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

  return {
    envGroup,
    turretGroup,
    turretHead,
    turretCrystal,
    turretShield,
    orbitalBeam,
    orbitalRing,
  };
}
