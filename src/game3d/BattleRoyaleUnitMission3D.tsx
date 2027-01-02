import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Compass,
  Crosshair,
  DoorOpen,
  Flame,
  Heart,
  Navigation,
  Package,
  Radar,
  Radio,
  RotateCw,
  Shield,
  Smile,
  Sparkles,
  Truck,
  Users,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import {
  getDeltaMapSpec,
  getDeltaVehicleSpec,
  getDeltaWeatherSpec,
  type DeltaMapId,
  type DeltaVehicleId,
  type DeltaWeatherId,
} from '../data/battlefieldMaps';
import { getDeltaSkinSpec } from '../data/deltaCosmetics';
import {
  getWeaponAcousticTag,
  resolveWeaponFireProfile,
  TACTICAL_WEAPONS,
  type TacticalWeaponSpec,
} from '../data/gameCatalog';
import {
  CHARACTER_MOODS,
  ENEMY_BILINGUAL_NAMES,
  HOUSE_IMPLICIT_STUDY_HINTS,
  MAP_BILINGUAL_CLUES,
  TACTICAL_GADGETS,
  VEHICLE_BILINGUAL_CLUES,
  WEATHER_BILINGUAL_CLUES,
  WORLD_PROP_SPAWNS,
  pickUnitEnemyWords,
  type AmbientLearningClue,
  type CharacterMoodId,
  type TacticalGadgetId,
  type WorldPropSpawnSpec,
} from '../data/implicitLearningWorld';
import type { SectorId, VocabWord, WeaponSkinId } from '../types/game';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { bindFieldAudio, SFX, speakEnglish } from '../utils/sound';
import {
  animateEnemy3D,
  buildEnemy3D,
  ENEMY_ARCHETYPES,
  preloadEnemyGlbs,
  type Enemy3DHandle,
  type EnemyAnimState,
  type EnemyArchetypeId,
} from './enemyModels3D';
import { buildBattlefieldEnvironment3D, type CoverBox3D } from './environmentBuilder3D';
import {
  configurePhotorealRenderer,
  createContactShadowDisc,
  detectIsMobileDevice,
  optimizeSceneMaterialsForTier,
} from './PhotorealPBR';
import {
  animateTankRig,
  buildAircraft3D,
  buildArmoredBuggy3D,
  buildOffroadJeep3D,
  buildSnowmobile3D,
  buildTankBoss3D,
  createFragExplosionFX,
  createReconPulseFX,
  createSmokeCloudFX,
  type AircraftRig3D,
  type ShowcaseVehicleHandle3D,
  type TacticalFXHandle,
  type TankRig3D,
} from './tacticalVehicles3D';
import {
  applyWeaponCosmetics3D,
  buildTacticalWeapon3D,
  disposeBuiltWeapon3D,
  type BuiltWeapon3D,
} from './weapons3d';
import {
  BATTLE_ROYALE_HOUSES,
  BATTLE_ROYALE_PRESETS,
  getDefaultBattleRoyalePresetForSector,
  type BattleRoyaleCombatStats,
  type BattleRoyaleHouseSpec,
  type BattleRoyalePresetSpec,
  type BattleRoyaleSectionProgress,
} from '../data/battleRoyaleUnitConfig';

export interface BattleRoyaleUnitMission3DProps {
  sectorId: SectorId;
  sectorTitle: string;
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
  vehicleId: DeltaVehicleId;
  weapon?: TacticalWeaponSpec;
  skinId?: WeaponSkinId;
  paused: boolean;
  remainingSec: number;
  totalAnswered: number;
  totalItems: number;
  sectionProgress: BattleRoyaleSectionProgress[];
  onEnterHouseSection: (sectionIdx: number) => void;
  onRequestExtract: (stats: BattleRoyaleCombatStats) => void;
  onSwitchToDirectPaper: () => void;
  onOpenGridDrawer: () => void;
  onCloseMission: () => void;
}

// ============================================================================
// INTERNAL 3D NPC, PROP & HOUSE DEFINITIONS
// ============================================================================

interface FriendlyNpcSpec {
  id: 'falcon' | 'anvil' | 'windtalker' | 'thunderbird';
  name: string;
  role: string;
  moodEn: string;
  moodZh: string;
  shiftMood: CharacterMoodId;
  x: number;
  z: number;
  yaw: number;
  accentHex: number;
  greeting: string;
  actionLabel: string;
}

const FRIENDLY_NPCS: FriendlyNpcSpec[] = [
  {
    id: 'falcon',
    name: '苍鹰联络官',
    role: '空投战术指挥',
    moodEn: 'Calm',
    moodZh: '冷静',
    shiftMood: 'relieved',
    x: -4.4,
    z: 17.6,
    yaw: 0.45,
    accentHex: 0x38bdf8,
    greeting: '已为你补满弹药与体力！沿途拾取发光双语物资、按 1-4 使用进攻道具，搜完 6 栋房即可轻松吃鸡。',
    actionLabel: '补满弹药 + 解题线索',
  },
  {
    id: 'anvil',
    name: '铁砧军械师',
    role: '前线护甲维护',
    moodEn: 'Proud',
    moodZh: '自豪',
    shiftMood: 'confident',
    x: 9.8,
    z: 11.4,
    yaw: -1.45,
    accentHex: 0xf59e0b,
    greeting: '护甲已修满且火力提升 25%！我还把下一栋房的语法小秘籍传到了你的情报条里。',
    actionLabel: '修复满甲 + 火力秘籍',
  },
  {
    id: 'windtalker',
    name: '听风解码员',
    role: '电子战侦察',
    moodEn: 'Focused',
    moodZh: '专注',
    shiftMood: 'calm',
    x: 10.6,
    z: -1.6,
    yaw: -1.55,
    accentHex: 0x2dd4bf,
    greeting: '全图声呐已开启！每个守卫头顶都带着本单元英语词核，击倒他们即可免费收集词义线索。',
    actionLabel: '全图雷达 + 单词线索',
  },
  {
    id: 'thunderbird',
    name: '雷鸟机长',
    role: '黑鹰撤离机组',
    moodEn: 'Cheerful',
    moodZh: '乐观',
    shiftMood: 'excited',
    x: 3.4,
    z: -20.2,
    yaw: -0.35,
    accentHex: 0x22c55e,
    greeting: '引擎已怠速待命！搜刮完成全部 6 栋房区后随时向我报到，带你满载吃鸡撤离！',
    actionLabel: '呼叫黑鹰撤离结算',
  },
];

interface EnemySpawnDef {
  id: string;
  archetypeId: EnemyArchetypeId;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  guardHouseIdx: number;
}

const ENEMY_SPAWN_DEFS: EnemySpawnDef[] = [
  { id: 'drone_south', archetypeId: 'scout_drone', homeX: -1.5, homeZ: 8.0, patrolRadius: 5.2, guardHouseIdx: 0 },
  { id: 'trooper_h1', archetypeId: 'assault_trooper', homeX: -9.5, homeZ: 11.6, patrolRadius: 3.2, guardHouseIdx: 0 },
  { id: 'trooper_h2', archetypeId: 'assault_trooper', homeX: 9.2, homeZ: 8.0, patrolRadius: 3.2, guardHouseIdx: 1 },
  { id: 'shield_h3', archetypeId: 'shield_breacher', homeX: -10.5, homeZ: -1.2, patrolRadius: 3.0, guardHouseIdx: 2 },
  { id: 'drone_mid', archetypeId: 'scout_drone', homeX: 1.5, homeZ: -3.5, patrolRadius: 5.5, guardHouseIdx: 3 },
  { id: 'juggernaut_h4', archetypeId: 'heavy_juggernaut', homeX: 10.5, homeZ: -4.2, patrolRadius: 2.6, guardHouseIdx: 3 },
  { id: 'sniper_west', archetypeId: 'sniper_ghost', homeX: -9.2, homeZ: -10.8, patrolRadius: 2.2, guardHouseIdx: 4 },
  { id: 'shield_h5', archetypeId: 'shield_breacher', homeX: -8.6, homeZ: -14.8, patrolRadius: 2.8, guardHouseIdx: 4 },
  { id: 'sniper_east', archetypeId: 'sniper_ghost', homeX: 7.4, homeZ: -12.6, patrolRadius: 2.2, guardHouseIdx: 5 },
  { id: 'trooper_h6', archetypeId: 'assault_trooper', homeX: 6.8, homeZ: -16.8, patrolRadius: 2.6, guardHouseIdx: 5 },
  { id: 'boss_final', archetypeId: 'boss_commander', homeX: -0.6, homeZ: -16.2, patrolRadius: 3.4, guardHouseIdx: 5 },
];

interface LiveEnemyEntity {
  def: EnemySpawnDef;
  handle: Enemy3DHandle;
  word: VocabWord;
  wordSprite: THREE.Sprite;
  wordTex: THREE.CanvasTexture;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  fireCooldown: number;
  aimCharge: number;
  animState: EnemyAnimState;
  patrolPhase: number;
}

interface LiveWorldProp {
  spec: WorldPropSpawnSpec;
  group: THREE.Group;
  visualAnchor: THREE.Group;
  ringMesh: THREE.Mesh;
  labelTex: THREE.CanvasTexture;
  collected: boolean;
}

interface LiveHouseRig {
  spec: BattleRoyaleHouseSpec;
  doorFrameMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  crateGlowMat: THREE.MeshStandardMaterial;
  crateGroup: THREE.Group;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  cleared: boolean;
  answered: number;
  total: number;
  doorWorldX: number;
  doorWorldZ: number;
}

interface LiveFriendlyNpc {
  spec: FriendlyNpcSpec;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  armR: THREE.Object3D;
  headGroup: THREE.Object3D;
  used: boolean;
}

interface MinimapEnemyDot {
  x: number;
  z: number;
  isBoss: boolean;
  isSniper: boolean;
}

interface MinimapPropDot {
  id: string;
  x: number;
  z: number;
  accentCss: string;
}

interface HudSnapshot {
  hp: number;
  armor: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  kills: number;
  totalEnemies: number;
  inVehicle: boolean;
  speedKmh: number;
  nearVehicle: boolean;
  nearHouseIdx: number | null;
  nearNpcId: FriendlyNpcSpec['id'] | null;
  nearPropId: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  vehicleX: number;
  vehicleZ: number;
  safeRadius: number;
  outsideSafeZone: boolean;
  reconActive: boolean;
  smokeCoverSec: number;
  speedBoostSec: number;
  dmgBoostSec: number;
  gadgetCooldowns: Record<TacticalGadgetId, number>;
  collectedPropsCount: number;
  enemies: MinimapEnemyDot[];
  props: MinimapPropDot[];
  hitMarker: 'none' | 'body' | 'head';
  damageFlash: number;
  pointerLocked: boolean;
}

const ARENA_BOUND = 23.6;
const SAFE_CENTER_X = 0;
const SAFE_CENTER_Z = -3.0;
const HOUSE_W = 6.8;
const HOUSE_D = 6.4;
const HOUSE_H = 3.6;

function formatTimerShort(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function drawHouseLabelCanvas(
  canvas: HTMLCanvasElement,
  spec: BattleRoyaleHouseSpec,
  answered: number,
  total: number,
  cleared: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Matte obsidian tactical plaque
  ctx.fillStyle = cleared ? 'rgba(6, 40, 32, 0.92)' : 'rgba(13, 18, 28, 0.92)';
  ctx.strokeStyle = cleared ? '#34d399' : spec.accentHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 18);
  ctx.fill();
  ctx.stroke();

  // Top code badge
  ctx.fillStyle = cleared ? '#34d399' : spec.accentHex;
  ctx.font = '900 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(spec.code, 26, 48);

  // Status right pill
  ctx.textAlign = 'right';
  ctx.fillStyle = cleared ? '#6ee7b7' : '#fde68a';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(cleared ? '已搜刮 · 完成' : `待搜刮 ${answered}/${total}`, canvas.width - 26, 48);

  // House title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(spec.shortName, 26, 92);

  // Linked exam phase
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`${spec.phaseLabel} · ${spec.points}分`, 26, 128);
}

function createNpcNameSprite(
  name: string,
  role: string,
  moodEn: string,
  moodZh: string,
  accentHex: number
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const colorCss = `#${accentHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = 'rgba(10, 16, 26, 0.92)';
    ctx.strokeStyle = colorCss;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 408, 100, 15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = colorCss;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`友军 · ${name}`, 210, 38);

    ctx.fillStyle = '#fde68a';
    ctx.font = '800 18px "JetBrains Mono", system-ui, sans-serif';
    ctx.fillText(`Mood: ${moodEn} (${moodZh})`, 210, 66);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(`[E] ${role}`, 210, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.75, 0.74, 1);
  sprite.position.set(0, 2.6, 0);
  return sprite;
}

function createEnemyWordSprite(
  enemyEn: string,
  wordEn: string,
  wordZh: string,
  accentCss: string
): { sprite: THREE.Sprite; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(12, 16, 26, 0.88)';
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 388, 92, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 17px "JetBrains Mono", system-ui, sans-serif';
    ctx.fillText(enemyEn.toUpperCase(), 200, 32);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 28px "JetBrains Mono", system-ui, sans-serif';
    ctx.fillText(wordEn, 200, 64);

    ctx.fillStyle = '#fde68a';
    ctx.font = '800 19px system-ui, sans-serif';
    const shortZh = wordZh.length > 10 ? `${wordZh.slice(0, 10)}…` : wordZh;
    ctx.fillText(shortZh, 200, 90);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.62, 1);
  sprite.position.set(0, 2.55, 0);
  return { sprite, tex };
}

function buildWorldProp3D(spec: WorldPropSpawnSpec): LiveWorldProp {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);

  const visualAnchor = new THREE.Group();
  visualAnchor.position.y = 0.55;
  group.add(visualAnchor);

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.accentHex,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.45,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.65,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.1,
  });

  if (spec.kind === 'first_aid_kit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.46), whiteMat);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.49),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.55 })
    );
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.26, 0.49),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.55 })
    );
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), darkMetal);
    handle.position.y = 0.24;
    visualAnchor.add(box, crossH, crossV, handle);
  } else if (spec.kind === 'armor_vest') {
    const torsoPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.28), darkMetal);
    const kevlarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.32), accentMat);
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.26), darkMetal);
    shoulderL.position.set(-0.2, 0.36, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.2;
    visualAnchor.add(torsoPlate, kevlarTrim, shoulderL, shoulderR);
  } else if (spec.kind === 'ammo_crate') {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.44, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.65, metalness: 0.25 })
    );
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.09, 0.51), accentMat);
    band.position.y = 0.1;
    visualAnchor.add(crate, band);
  } else if (spec.kind === 'energy_drink') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 16), accentMat);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 16), whiteMat);
    cap.position.y = 0.3;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.166, 0.14, 16), darkMetal);
    visualAnchor.add(can, cap, stripe);
  } else if (spec.kind === 'compass') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), darkMetal);
    disc.rotation.x = Math.PI * 0.35;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 24), accentMat);
    rim.rotation.x = Math.PI * 0.85;
    const needle = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.32, 6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6 })
    );
    needle.rotation.x = -Math.PI * 0.15;
    needle.position.set(0, 0.08, 0.08);
    visualAnchor.add(disc, rim, needle);
  } else {
    // intel_notebook
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.68), accentMat);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.06, 0.62), whiteMat);
    pages.position.x = 0.02;
    cover.rotation.z = 0.25;
    pages.rotation.z = 0.25;
    visualAnchor.add(cover, pages);
  }

  // Pulsing ground beacon ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.accentHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 24), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.04;
  group.add(ringMesh);

  // Floating bilingual prop label
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 16, 26, 0.9)';
    ctx.strokeStyle = spec.accentCss;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 388, 84, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = spec.accentCss;
    ctx.font = '900 24px "JetBrains Mono", system-ui, sans-serif';
    ctx.fillText(spec.en, 200, 40);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(`拾取 · ${spec.zh}`, 200, 74);
  }
  const labelTex = new THREE.CanvasTexture(canvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
  );
  labelSprite.scale.set(2.3, 0.56, 1);
  labelSprite.position.set(0, 1.55, 0);
  group.add(labelSprite);

  return {
    spec,
    group,
    visualAnchor,
    ringMesh,
    labelTex,
    collected: false,
  };
}

function buildFriendlyNpc3D(spec: FriendlyNpcSpec): LiveFriendlyNpc {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.yaw;

  const uniformMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.25,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.accentHex,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.4,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdcb495,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.22, 0.82, 0.24);
  const legL = new THREE.Mesh(legGeo, uniformMat);
  legL.position.set(-0.14, 0.41, 0);
  const legR = new THREE.Mesh(legGeo, uniformMat);
  legR.position.set(0.14, 0.41, 0);
  group.add(legL, legR);

  // Torso + tactical chest plate
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), uniformMat);
  torso.position.set(0, 1.16, 0);
  group.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.38), armorMat);
  vest.position.set(0, 1.2, 0);
  group.add(vest);

  // Glowing friendly chevron on chest
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.04), accentMat);
  badge.position.set(0, 1.28, 0.2);
  group.add(badge);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.17, 0.6, 0.19);
  const armL = new THREE.Mesh(armGeo, uniformMat);
  armL.position.set(-0.39, 1.14, 0);
  group.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.39, 1.38, 0);
  const armRMesh = new THREE.Mesh(armGeo, uniformMat);
  armRMesh.position.set(0, -0.24, 0);
  armR.add(armRMesh);
  group.add(armR);

  // Head + tactical helmet + visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.36), armorMat);
  helmet.position.set(0, 0.11, -0.01);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.06), accentMat);
  visor.position.set(0, 0.03, 0.15);
  headGroup.add(head, helmet, visor);
  group.add(headGroup);

  // Backpack radio antenna
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.18), armorMat);
  pack.position.set(0, 1.2, -0.24);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 6), accentMat);
  antenna.position.set(0.12, 1.62, -0.26);
  group.add(pack, antenna);

  // Ground tactical beacon ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.accentHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 24), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.04;
  group.add(ringMesh);

  // Contact shadow
  const shadow = createContactShadowDisc(1.15, 0.42);
  shadow.position.y = 0.02;
  group.add(shadow);

  // Nameplate sprite with NPC mood
  group.add(createNpcNameSprite(spec.name, spec.role, spec.moodEn, spec.moodZh, spec.accentHex));

  return { spec, group, ringMesh, armR, headGroup, used: false };
}

function buildEnterableHouse3D(
  spec: BattleRoyaleHouseSpec,
  preset: BattleRoyalePresetSpec,
  progress: BattleRoyaleSectionProgress | undefined
): { group: THREE.Group; rig: LiveHouseRig; colliders: CoverBox3D[] } {
  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);

  const cleared = Boolean(progress?.cleared);
  const answered = progress?.answered ?? 0;
  const total = progress?.total ?? 6;
  const accentNum = Number.parseInt(spec.accentHex.replace('#', ''), 16);

  const wallMat = new THREE.MeshStandardMaterial({
    color: preset.wallHex,
    roughness: 0.78,
    metalness: 0.14,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: preset.roofHex,
    roughness: 0.66,
    metalness: 0.24,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.86,
    metalness: 0.12,
  });
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: cleared ? 0x10b981 : accentNum,
    emissive: cleared ? 0x10b981 : accentNum,
    emissiveIntensity: 1.4,
    roughness: 0.3,
    metalness: 0.5,
  });

  const wallT = 0.34;
  const halfW = HOUSE_W / 2;
  const halfD = HOUSE_D / 2;
  const doorW = 2.6;
  const doorH = 2.55;

  // Interior raised concrete slab floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_W, 0.16, HOUSE_D), floorMat);
  floor.position.set(0, 0.08, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // North & South solid walls
  const nsWallGeo = new THREE.BoxGeometry(HOUSE_W, HOUSE_H, wallT);
  const northWall = new THREE.Mesh(nsWallGeo, wallMat);
  northWall.position.set(0, HOUSE_H / 2, -halfD + wallT / 2);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  const southWall = new THREE.Mesh(nsWallGeo, wallMat);
  southWall.position.set(0, HOUSE_H / 2, halfD - wallT / 2);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  group.add(northWall, southWall);

  // Back wall (opposite doorSide)
  const backX = spec.doorSide === 'east' ? -halfW + wallT / 2 : halfW - wallT / 2;
  const frontX = spec.doorSide === 'east' ? halfW - wallT / 2 : -halfW + wallT / 2;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, HOUSE_H, HOUSE_D), wallMat);
  backWall.position.set(backX, HOUSE_H / 2, 0);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Front doorway wall: two piers + upper lintel so player can physically walk in!
  const pierD = (HOUSE_D - doorW) / 2;
  const pierGeo = new THREE.BoxGeometry(wallT, HOUSE_H, pierD);
  const pierNorth = new THREE.Mesh(pierGeo, wallMat);
  pierNorth.position.set(frontX, HOUSE_H / 2, -(doorW / 2 + pierD / 2));
  pierNorth.castShadow = true;
  const pierSouth = new THREE.Mesh(pierGeo, wallMat);
  pierSouth.position.set(frontX, HOUSE_H / 2, doorW / 2 + pierD / 2);
  pierSouth.castShadow = true;
  const lintelH = HOUSE_H - doorH;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.06, lintelH, doorW + 0.2), wallMat);
  lintel.position.set(frontX, doorH + lintelH / 2, 0);
  group.add(pierNorth, pierSouth, lintel);

  // Glowing tactical doorframe strips + threshold pad
  const jambGeo = new THREE.BoxGeometry(0.14, doorH, 0.14);
  const jambN = new THREE.Mesh(jambGeo, doorFrameMat);
  jambN.position.set(frontX + (spec.doorSide === 'east' ? 0.16 : -0.16), doorH / 2, -doorW / 2);
  const jambS = new THREE.Mesh(jambGeo, doorFrameMat);
  jambS.position.set(frontX + (spec.doorSide === 'east' ? 0.16 : -0.16), doorH / 2, doorW / 2);
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, doorW + 0.24), doorFrameMat);
  topBar.position.set(frontX + (spec.doorSide === 'east' ? 0.16 : -0.16), doorH, 0);
  group.add(jambN, jambS, topBar);

  // Glowing doorstep pad outside doorway
  const doorstepX = spec.doorSide === 'east' ? halfW + 0.9 : -halfW - 0.9;
  const doorstep = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.05, doorW),
    new THREE.MeshBasicMaterial({
      color: cleared ? 0x10b981 : accentNum,
      transparent: true,
      opacity: 0.32,
    })
  );
  doorstep.position.set(doorstepX, 0.03, 0);
  group.add(doorstep);

  // Roof deck + parapet rim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_W + 0.45, 0.32, HOUSE_D + 0.45), roofMat);
  roof.position.set(0, HOUSE_H + 0.16, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Rooftop tactical radar / AC unit detail
  const roofAccent = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.4), roofMat);
  roofAccent.position.set(spec.doorSide === 'east' ? -1.4 : 1.4, HOUSE_H + 0.62, -1.2);
  group.add(roofAccent);

  // Interior glowing Supply Crate / Exam Intel Terminal
  const crateGroup = new THREE.Group();
  crateGroup.position.set(spec.doorSide === 'east' ? -0.9 : 0.9, 0.18, 0);
  const crateBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.88, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 })
  );
  crateBody.position.y = 0.44;
  const crateGlowMat = new THREE.MeshStandardMaterial({
    color: cleared ? 0x10b981 : accentNum,
    emissive: cleared ? 0x10b981 : accentNum,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.4,
  });
  const crateTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.96), crateGlowMat);
  crateTrim.position.y = 0.72;
  const holoDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crateGlowMat);
  holoDiamond.position.y = 1.42;
  crateGroup.add(crateBody, crateTrim, holoDiamond);
  group.add(crateGroup);

  // Skyward vertical beacon beam so player can spot houses through sandstorm/blizzard
  const beaconMat = new THREE.MeshBasicMaterial({
    color: cleared ? 0x10b981 : accentNum,
    transparent: true,
    opacity: cleared ? 0.14 : 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 16, 10, 1, true), beaconMat);
  beacon.position.set(0, HOUSE_H + 8.1, 0);
  group.add(beacon);

  // Rooftop crisp 3D nameplate sprite
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 480;
  labelCanvas.height = 152;
  drawHouseLabelCanvas(labelCanvas, spec, answered, total, cleared);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
  );
  labelSprite.scale.set(5.0, 1.58, 1);
  labelSprite.position.set(0, HOUSE_H + 2.25, 0);
  group.add(labelSprite);

  // Solid wall colliders ONLY (leaving the 2.6m doorway open to walk right inside!)
  const colliders: CoverBox3D[] = [
    // North wall
    {
      minX: spec.x - halfW,
      maxX: spec.x + halfW,
      minZ: spec.z - halfD,
      maxZ: spec.z - halfD + wallT + 0.1,
      height: HOUSE_H,
    },
    // South wall
    {
      minX: spec.x - halfW,
      maxX: spec.x + halfW,
      minZ: spec.z + halfD - wallT - 0.1,
      maxZ: spec.z + halfD,
      height: HOUSE_H,
    },
    // Back wall
    {
      minX: spec.x + backX - wallT / 2 - 0.08,
      maxX: spec.x + backX + wallT / 2 + 0.08,
      minZ: spec.z - halfD,
      maxZ: spec.z + halfD,
      height: HOUSE_H,
    },
    // Front North pier
    {
      minX: spec.x + frontX - wallT / 2 - 0.08,
      maxX: spec.x + frontX + wallT / 2 + 0.08,
      minZ: spec.z - halfD,
      maxZ: spec.z - doorW / 2,
      height: HOUSE_H,
    },
    // Front South pier
    {
      minX: spec.x + frontX - wallT / 2 - 0.08,
      maxX: spec.x + frontX + wallT / 2 + 0.08,
      minZ: spec.z + doorW / 2,
      maxZ: spec.z + halfD,
      height: HOUSE_H,
    },
  ];

  const doorWorldX = spec.x + (spec.doorSide === 'east' ? halfW + 0.6 : -halfW - 0.6);
  const doorWorldZ = spec.z;

  return {
    group,
    colliders,
    rig: {
      spec,
      doorFrameMat,
      beaconMat,
      crateGlowMat,
      crateGroup,
      labelCanvas,
      labelTex,
      cleared,
      answered,
      total,
      doorWorldX,
      doorWorldZ,
    },
  };
}

function resolveCircleVsBoxes(
  x: number,
  z: number,
  radius: number,
  boxes: CoverBox3D[]
): [number, number] {
  let nx = Math.max(-ARENA_BOUND, Math.min(ARENA_BOUND, x));
  let nz = Math.max(-ARENA_BOUND, Math.min(ARENA_BOUND, z));
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const cx = Math.max(b.minX, Math.min(b.maxX, nx));
    const cz = Math.max(b.minZ, Math.min(b.maxZ, nz));
    const dx = nx - cx;
    const dz = nz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Inside box center fallback: push along shortest axis
        const penL = Math.abs(nx - b.minX);
        const penR = Math.abs(b.maxX - nx);
        const penT = Math.abs(nz - b.minZ);
        const penB = Math.abs(b.maxZ - nz);
        const m = Math.min(penL, penR, penT, penB);
        if (m === penL) nx = b.minX - radius;
        else if (m === penR) nx = b.maxX + radius;
        else if (m === penT) nz = b.minZ - radius;
        else nz = b.maxZ + radius;
      }
    }
  }
  return [nx, nz];
}

// ============================================================================
// MAIN 3D BATTLE ROYALE UNIT MISSION COMPONENT
// ============================================================================

export function BattleRoyaleUnitMission3D({
  sectorId,
  sectorTitle,
  mapId,
  weatherId,
  vehicleId,
  weapon,
  skinId,
  paused,
  remainingSec,
  totalAnswered,
  totalItems,
  sectionProgress,
  onEnterHouseSection,
  onRequestExtract,
  onSwitchToDirectPaper,
  onOpenGridDrawer,
  onCloseMission,
}: BattleRoyaleUnitMission3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isMobile = useMemo(() => detectIsMobileDevice(), []);
  const mpLearning = isWeChatMpLearningMode();

  const activeWeapon = useMemo<TacticalWeaponSpec>(
    () => weapon || TACTICAL_WEAPONS[0],
    [weapon]
  );
  const weaponCombatStats = useMemo(() => {
    const magSize = Math.max(6, activeWeapon.ammoCapacity ?? 30);
    const cat = activeWeapon.category;
    // Gentle, rewarding kid-friendly combat pacing (~30% higher player output)
    const damage =
      cat === '狙击步枪' || activeWeapon.archetype === 'railgun'
        ? 108
        : cat === '霰弹枪'
          ? 94
          : cat === '精准射手'
            ? 74
            : cat === '轻机枪'
              ? 48
              : cat === '冲锋枪'
                ? 38
                : cat === '手枪副武'
                  ? 50
                  : 46;
    const fireRateMs =
      cat === '狙击步枪'
        ? 490
        : cat === '霰弹枪'
          ? 420
          : cat === '精准射手'
            ? 230
            : cat === '冲锋枪'
              ? 95
              : cat === '轻机枪'
                ? 110
                : 130;
    return { magSize, damage, fireRateMs };
  }, [activeWeapon]);
  const activeMap = useMemo(() => getDeltaMapSpec(mapId), [mapId]);
  const activeWeather = useMemo(() => getDeltaWeatherSpec(weatherId), [weatherId]);
  const mapClueSpec = useMemo(() => MAP_BILINGUAL_CLUES[mapId] || MAP_BILINGUAL_CLUES.brakkesh, [mapId]);
  const weatherClueSpec = useMemo(
    () => WEATHER_BILINGUAL_CLUES[weatherId] || WEATHER_BILINGUAL_CLUES.clear_day,
    [weatherId]
  );
  const drivableVehicleId: DeltaVehicleId = useMemo(() => {
    if (
      vehicleId === 'armored_buggy' ||
      vehicleId === 'snowmobile' ||
      vehicleId === 'uaz_jeep' ||
      vehicleId === 'main_tank'
    ) {
      return vehicleId;
    }
    if (mapId === 'brakkesh') return 'armored_buggy';
    if (mapId === 'vikendi_glacier' || mapId === 'arctic_outpost') return 'snowmobile';
    if (mapId === 'space_city') return 'main_tank';
    return 'uaz_jeep';
  }, [vehicleId, mapId]);
  const activeVehicle = useMemo(
    () => getDeltaVehicleSpec(drivableVehicleId),
    [drivableVehicleId]
  );
  const vehicleClueSpec = useMemo(
    () => VEHICLE_BILINGUAL_CLUES[drivableVehicleId] || VEHICLE_BILINGUAL_CLUES.uaz_jeep,
    [drivableVehicleId]
  );
  const activePreset = useMemo(() => {
    return (
      BATTLE_ROYALE_PRESETS.find((p) => p.mapId === mapId) ||
      getDefaultBattleRoyalePresetForSector(sectorId)
    );
  }, [mapId, sectorId]);

  const housesClearedCount = useMemo(
    () => sectionProgress.filter((s) => s.cleared).length,
    [sectionProgress]
  );

  // Refs synced from React props into the 60fps Three.js loop
  const pausedRef = useRef(paused);
  const progressRef = useRef(sectionProgress);
  const prevClearedSetRef = useRef<Set<number>>(new Set());
  const onEnterHouseRef = useRef(onEnterHouseSection);
  const onExtractRef = useRef(onRequestExtract);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused && typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }, [paused]);

  useEffect(() => {
    onEnterHouseRef.current = onEnterHouseSection;
  }, [onEnterHouseSection]);

  useEffect(() => {
    onExtractRef.current = onRequestExtract;
  }, [onRequestExtract]);

  // Dynamic Character Mood + Non-blocking Ambient Bilingual Learning Clue Card
  const [characterMood, setCharacterMood] = useState<CharacterMoodId>('curious');
  const seenCluesRef = useRef<Set<string>>(new Set([`scene:${mapId}:${weatherId}`]));
  const [clueCount, setClueCount] = useState<number>(1);
  const [ambientClue, setAmbientClue] = useState<AmbientLearningClue>(() => ({
    category: 'scene',
    categoryLabel: '场景与天气',
    termEn: `${mapClueSpec.en} · ${weatherClueSpec.en}`,
    termZh: `${activeMap.name} · ${activeWeather.name}`,
    sentenceEn: mapClueSpec.sentenceEn,
    sentenceZh: `${mapClueSpec.sentenceZh} ${weatherClueSpec.sentenceZh}`,
    tip: '沿途拾取发光双语物资、按 1-4 使用道具或击倒带词核守卫，边玩边记线索！',
    accentHex: activePreset.accentHex,
  }));

  const pushAmbientClue = useCallback(
    (clue: AmbientLearningClue, nextMood?: CharacterMoodId) => {
      setAmbientClue(clue);
      const clueKey = `${clue.category}:${clue.termEn}`;
      if (!seenCluesRef.current.has(clueKey)) {
        seenCluesRef.current.add(clueKey);
        setClueCount(seenCluesRef.current.size);
      }
      if (nextMood) {
        setCharacterMood(nextMood);
      }
    },
    []
  );

  // Radio / NPC subtitle helper mapped into the Ambient Clue Banner so nothing overlaps
  const radioTimerRef = useRef<number | null>(null);
  const showRadio = useCallback(
    (speaker: string, text: string, accent = '#38bdf8', durationMs = 5200) => {
      setAmbientClue((prev) => ({
        ...prev,
        category: 'npc_clue',
        categoryLabel: speaker,
        sentenceZh: text,
        accentHex: accent,
      }));
      if (radioTimerRef.current !== null) {
        window.clearTimeout(radioTimerRef.current);
      }
      radioTimerRef.current = window.setTimeout(() => {
        radioTimerRef.current = null;
      }, durationMs);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (radioTimerRef.current !== null) {
        window.clearTimeout(radioTimerRef.current);
      }
    };
  }, []);

  // Live HUD state updated at ~12Hz to avoid React re-render overhead while keeping 60fps WebGL smooth
  const [hud, setHud] = useState<HudSnapshot>({
    hp: 100,
    armor: 60,
    ammo: weaponCombatStats.magSize,
    maxAmmo: weaponCombatStats.magSize,
    reloading: false,
    kills: 0,
    totalEnemies: ENEMY_SPAWN_DEFS.length,
    inVehicle: false,
    speedKmh: 0,
    nearVehicle: false,
    nearHouseIdx: null,
    nearNpcId: null,
    nearPropId: null,
    playerX: 0,
    playerZ: 18.5,
    playerYaw: 0,
    vehicleX: 4.8,
    vehicleZ: 16.5,
    safeRadius: 34,
    outsideSafeZone: false,
    reconActive: false,
    smokeCoverSec: 0,
    speedBoostSec: 0,
    dmgBoostSec: 0,
    gadgetCooldowns: { frag: 0, smoke: 0, recon: 0, medkit: 0 },
    collectedPropsCount: 0,
    enemies: [],
    props: WORLD_PROP_SPAWNS.map((p) => ({ id: p.id, x: p.x, z: p.z, accentCss: p.accentCss })),
    hitMarker: 'none',
    damageFlash: 0,
    pointerLocked: false,
  });

  // Imperative bridge refs between React HUD buttons & Three.js simulation
  const actionsRef = useRef<{
    fire: () => void;
    reload: () => void;
    toggleVehicle: () => void;
    interact: () => void;
    triggerGadget: (id: TacticalGadgetId) => void;
    enterHouseDirect: (idx: number) => void;
    teleportNearHouse: (idx: number) => void;
    extractNow: () => void;
  }>({
    fire: () => {},
    reload: () => {},
    toggleVehicle: () => {},
    interact: () => {},
    triggerGadget: () => {},
    enterHouseDirect: () => {},
    teleportNearHouse: () => {},
    extractNow: () => {},
  });

  // Mobile virtual joystick vector ref (-1..1)
  const joyInputRef = useRef({ x: 0, y: 0, active: false, id: -1, originX: 0, originY: 0 });
  const lookTouchRef = useRef({ active: false, id: -1, lastX: 0, lastY: 0 });
  const lookDeltaRef = useRef({ dx: 0, dy: 0 });

  // Combat mutable stats shared with reward triggers when house clears
  const combatStateRef = useRef({
    hp: 100,
    armor: 60,
    ammo: weaponCombatStats.magSize,
    maxAmmo: weaponCombatStats.magSize,
    reloadingUntil: 0,
    kills: 0,
    headshots: 0,
    vehicleDrivenSec: 0,
    npcTalkedIds: new Set<string>(),
    collectedPropIds: new Set<string>(),
    dmgBoostUntil: 0,
    smokeCoverUntil: 0,
    speedBoostUntil: 0,
    gadgetReadyAt: { frag: 0, smoke: 0, recon: 0, medkit: 0 } as Record<TacticalGadgetId, number>,
    lastNervousClueAt: 0,
    permDmgMult: 1,
    speedMult: 1,
    reconUntil: 0,
    houseEnterCooldownUntil: 0,
    spawnReconPulse: null as null | (() => void),
  });

  // Sync sectionProgress changes → update house 3D beacons & grant Battle Royale loot buffs when a house flips to cleared!
  const houseRigsRef = useRef<LiveHouseRig[]>([]);
  useEffect(() => {
    progressRef.current = sectionProgress;
    const prevCleared = prevClearedSetRef.current;

    const pendingRadioTimers: number[] = [];
    for (const sp of sectionProgress) {
      const rig = houseRigsRef.current[sp.sectionIdx];
      if (rig) {
        rig.cleared = sp.cleared;
        rig.answered = sp.answered;
        rig.total = sp.total;
        const colorHex = sp.cleared ? 0x10b981 : Number.parseInt(rig.spec.accentHex.replace('#', ''), 16);
        rig.doorFrameMat.color.setHex(colorHex);
        rig.doorFrameMat.emissive.setHex(colorHex);
        rig.crateGlowMat.color.setHex(colorHex);
        rig.crateGlowMat.emissive.setHex(colorHex);
        rig.beaconMat.color.setHex(colorHex);
        rig.beaconMat.opacity = sp.cleared ? 0.14 : 0.28;
        drawHouseLabelCanvas(rig.labelCanvas, rig.spec, sp.answered, sp.total, sp.cleared);
        rig.labelTex.needsUpdate = true;
      }

      if (sp.cleared && !prevCleared.has(sp.sectionIdx)) {
        prevCleared.add(sp.sectionIdx);
        const house = BATTLE_ROYALE_HOUSES[sp.sectionIdx];
        const cs = combatStateRef.current;
        if (house) {
          SFX.extractSuccess();
          if (sp.sectionIdx === 0) {
            cs.armor = Math.min(100, cs.armor + 35);
            cs.ammo = cs.maxAmmo;
          } else if (sp.sectionIdx === 1) {
            cs.permDmgMult += 0.25;
            cs.armor = Math.min(100, cs.armor + 25);
          } else if (sp.sectionIdx === 2) {
            cs.hp = 100;
            cs.armor = Math.min(100, cs.armor + 45);
          } else if (sp.sectionIdx === 3) {
            cs.permDmgMult += 0.25;
            cs.reconUntil = performance.now() + 25000;
            cs.spawnReconPulse?.();
          } else if (sp.sectionIdx === 4) {
            cs.hp = 100;
            cs.armor = 100;
            cs.speedMult = 1.18;
          } else if (sp.sectionIdx === 5) {
            cs.hp = 100;
            cs.armor = 100;
            cs.ammo = cs.maxAmmo;
          }
          const tid = window.setTimeout(() => {
            pushAmbientClue(
              {
                category: 'house',
                categoryLabel: `${house.code} 房区清点完成`,
                termEn: `Mission Clear · ${house.code}`,
                termZh: `${house.shortName} · ${house.lootTitle}`,
                sentenceEn: `Awesome job! We cleared ${house.code} and collected awesome tactical supplies.`,
                sentenceZh: `太棒了！已打包「${house.lootTitle}」（${house.lootBonusText}），向下一栋房区或北坪黑鹰推进！`,
                tip: '短语 clear the area（清理区域）；awesome job（干得漂亮）。',
                accentHex: '#34d399',
              },
              'excited'
            );
          }, 0);
          pendingRadioTimers.push(tid);
        }
      }
    }
    return () => {
      for (const tid of pendingRadioTimers) window.clearTimeout(tid);
    };
  }, [sectionProgress, pushAmbientClue]);

  // Bind field audio ambient bed (Codex sound engine)
  useEffect(() => {
    const release = bindFieldAudio(mapId, weatherId, paused);
    return () => {
      if (typeof release === 'function') release();
    };
  }, [mapId, weatherId, paused]);

  // ============================================================================
  // MAIN THREE.JS 3D BATTLE ROYALE WORLD ENGINE
  // ============================================================================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    preloadEnemyGlbs();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(320, container.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    configurePhotorealRenderer(renderer, isMobile);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 220);
    scene.add(camera);

    // 1. Build Photorealistic Biome + Dynamic Weather Environment
    const env = buildBattlefieldEnvironment3D(scene, {
      mapId,
      weatherId,
      arenaMode: 'roam',
      isMobile,
      renderer,
      isSciFiMp: mpLearning,
    });
    scene.add(env.root);

    // 2. Build 6 Enterable 3D Tactical Houses mapped 1-to-1 to the 6 Unit Exam Sections
    const houseColliders: CoverBox3D[] = [];
    const builtHouseRigs: LiveHouseRig[] = [];
    const housesRoot = new THREE.Group();
    for (let i = 0; i < BATTLE_ROYALE_HOUSES.length; i++) {
      const spec = BATTLE_ROYALE_HOUSES[i];
      const sp = progressRef.current[i];
      const { group, rig, colliders } = buildEnterableHouse3D(spec, activePreset, sp);
      housesRoot.add(group);
      builtHouseRigs.push(rig);
      houseColliders.push(...colliders);
    }
    scene.add(housesRoot);
    houseRigsRef.current = builtHouseRigs;

    // 3. Build Northern Extraction Helipad & Idle Friendly Blackhawk Gunship
    const helipadGroup = new THREE.Group();
    helipadGroup.position.set(0, 0.04, -21.8);
    const padDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.35 })
    );
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.85, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.09;
    helipadGroup.add(padDisc, padRing);
    scene.add(helipadGroup);

    const extractAircraft: AircraftRig3D = buildAircraft3D('gunship', 0x22c55e);
    extractAircraft.root.position.set(0, 1.35, -22.1);
    extractAircraft.root.scale.setScalar(0.68);
    extractAircraft.root.rotation.y = Math.PI;
    scene.add(extractAircraft.root);

    // 4. Build Drivable 3D Tactical Vehicle near Spawn Road
    const accentHexNum = Number.parseInt(activeVehicle.accentHex.replace('#', ''), 16) || 0xf59e0b;
    let showcaseVehicle: ShowcaseVehicleHandle3D | null = null;
    let tankVehicle: TankRig3D | null = null;
    const vehicleRoot = new THREE.Group();
    vehicleRoot.position.set(4.8, 0, 16.5);
    vehicleRoot.rotation.y = Math.PI; // Facing North (-Z)

    if (drivableVehicleId === 'armored_buggy') {
      showcaseVehicle = buildArmoredBuggy3D(accentHexNum);
      showcaseVehicle.root.scale.setScalar(0.88);
      vehicleRoot.add(showcaseVehicle.root);
    } else if (drivableVehicleId === 'snowmobile') {
      showcaseVehicle = buildSnowmobile3D(accentHexNum);
      showcaseVehicle.root.scale.setScalar(0.95);
      vehicleRoot.add(showcaseVehicle.root);
    } else if (drivableVehicleId === 'main_tank') {
      tankVehicle = buildTankBoss3D(accentHexNum);
      tankVehicle.root.scale.setScalar(0.58);
      vehicleRoot.add(tankVehicle.root);
    } else {
      showcaseVehicle = buildOffroadJeep3D(accentHexNum);
      showcaseVehicle.root.scale.setScalar(0.86);
      vehicleRoot.add(showcaseVehicle.root);
    }

    // Subtle glowing ground ring under parked drivable vehicle
    const vehicleBeacon = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.35, 28),
      new THREE.MeshBasicMaterial({
        color: accentHexNum,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    vehicleBeacon.rotation.x = -Math.PI / 2;
    vehicleBeacon.position.y = 0.05;
    vehicleRoot.add(vehicleBeacon);
    scene.add(vehicleRoot);

    // 5. Build 4 Friendly Named Functional NPCs
    const friendlyNpcs: LiveFriendlyNpc[] = FRIENDLY_NPCS.map((spec) => {
      const npc = buildFriendlyNpc3D(spec);
      scene.add(npc.group);
      return npc;
    });

    // 5b. Build 6 Interactive 3D Collectible World Props (Objects linked to English & buffs)
    const worldProps: LiveWorldProp[] = WORLD_PROP_SPAWNS.map((spec) => {
      const prop = buildWorldProp3D(spec);
      if (combatStateRef.current.collectedPropIds.has(spec.id)) {
        prop.collected = true;
        prop.group.visible = false;
      }
      scene.add(prop.group);
      return prop;
    });

    // 6. Build 11 Hostile Enemy AI NPCs (5 Archetypes + Final Boss) bound to Active Unit Vocabulary
    const unitEnemyWords = pickUnitEnemyWords(sectorId, ENEMY_SPAWN_DEFS.length);
    const enemies: LiveEnemyEntity[] = ENEMY_SPAWN_DEFS.map((def, idx) => {
      const spec = ENEMY_ARCHETYPES[def.archetypeId];
      const handle = buildEnemy3D(def.archetypeId, { isMobile });
      const scale = def.archetypeId === 'boss_commander' ? 1.18 : 1.0;
      handle.group.scale.setScalar(scale);
      handle.group.position.set(def.homeX, 0, def.homeZ);

      const word = unitEnemyWords[idx % unitEnemyWords.length];
      const enemyBilingual = ENEMY_BILINGUAL_NAMES[def.archetypeId] || { en: 'Guard', zh: '守卫' };
      const accentCss =
        def.archetypeId === 'boss_commander'
          ? '#f43f5e'
          : def.archetypeId === 'sniper_ghost'
            ? '#fb923c'
            : '#f59e0b';
      const { sprite: wordSprite, tex: wordTex } = createEnemyWordSprite(
        enemyBilingual.en,
        word.word,
        word.zh,
        accentCss
      );
      handle.group.add(wordSprite);

      scene.add(handle.group);
      // Gentler, kid-friendly enemy durability (~22% softer)
      const maxHp = Math.round(74 * spec.hpMultiplier);
      return {
        def,
        handle,
        word,
        wordSprite,
        wordTex,
        x: def.homeX,
        z: def.homeZ,
        yaw: 0,
        hp: maxHp,
        maxHp,
        alive: true,
        hitFlash: 0,
        fireCooldown: 2.2 + (idx % 4) * 0.7,
        aimCharge: 0,
        animState: 'patrol',
        patrolPhase: idx * 1.17,
      };
    });

    // 7. Build First-Person 3D Weapon Viewmodel attached to Camera
    const weaponAccentHex =
      activeWeapon.accentHex ??
      (Number.parseInt(activeWeapon.accentColor.replace('#', ''), 16) || 0xf59e0b);
    const weaponRig: BuiltWeapon3D = buildTacticalWeapon3D(
      activeWeapon.modelVariant || activeWeapon.archetype,
      skinId,
      weaponAccentHex
    );
    if (skinId) {
      applyWeaponCosmetics3D(weaponRig, { skinSpec: getDeltaSkinSpec(skinId) });
    }
    weaponRig.root.position.copy(weaponRig.hipOffset);
    camera.add(weaponRig.root);

    // Muzzle flash sprite
    const muzzleFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 })
    );
    weaponRig.muzzlePoint.add(muzzleFlashMesh);

    // 8. Build 3D Shrinking Safe Zone Blue Energy Ring Cylinder
    const safeZoneMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const safeZoneWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 22, 48, 1, true),
      safeZoneMat
    );
    safeZoneWall.position.set(SAFE_CENTER_X, 11, SAFE_CENTER_Z);
    scene.add(safeZoneWall);

    optimizeSceneMaterialsForTier(scene);

    // Active one-shot FX handles (recon pulses, explosions, smoke clouds, tracers)
    const activeFx: TacticalFXHandle[] = [];
    const tracers: Array<{ line: THREE.Line; ttl: number }> = [];

    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number) => {
      const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      tracers.push({ line, ttl: 0.08 });
    };

    // Player & Vehicle kinematic state
    let playerX = 0;
    let playerZ = 18.8;
    let playerYaw = 0; // 0 looks toward -Z (North)
    let playerPitch = -0.02;
    let inVehicle = false;
    let vehicleX = 4.8;
    let vehicleZ = 16.5;
    let vehicleYaw = 0; // 0 faces -Z (North)
    let vehicleSpeed = 0;
    let weaponRecoil = 0;
    let muzzleFlashTtl = 0;
    let hitMarkerState: 'none' | 'body' | 'head' = 'none';
    let hitMarkerTtl = 0;
    let damageFlash = 0;
    let stepAccum = 0;
    let lastFireAt = 0;
    let safeZoneTickAccum = 0;
    let currentSafeRadius = 35;
    let pointerLocked = false;
    let mouseDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    // Combine static environment cover + house walls (exclude any cover inside house doorways!)
    const allColliders: CoverBox3D[] = [...houseColliders];
    for (const box of env.coverBoxes) {
      // Keep roads, spawn zone, helipad, and house interiors clear
      const cx = (box.minX + box.maxX) * 0.5;
      const cz = (box.minZ + box.maxZ) * 0.5;
      const nearSpawn = Math.hypot(cx - 0, cz - 18.5) < 7.5;
      const nearVehicle = Math.hypot(cx - 4.8, cz - 16.5) < 5.5;
      const nearHelipad = Math.hypot(cx - 0, cz + 21.8) < 6.5;
      const nearHouse = BATTLE_ROYALE_HOUSES.some(
        (h) => Math.abs(cx - h.x) < HOUSE_W * 0.85 && Math.abs(cz - h.z) < HOUSE_D * 0.85
      );
      if (!nearSpawn && !nearVehicle && !nearHelipad && !nearHouse) {
        allColliders.push(box);
      }
    }

    const keys = new Set<string>();
    const raycaster = new THREE.Raycaster();
    const tmpVecA = new THREE.Vector3();
    const tmpVecB = new THREE.Vector3();

    const triggerReconPulse = () => {
      SFX.reconPulse();
      const fx = createReconPulseFX(scene, new THREE.Vector3(playerX, 0.3, playerZ), 38);
      activeFx.push(fx);
    };
    combatStateRef.current.spawnReconPulse = triggerReconPulse;

    const getNextStudyHint = () => {
      const nextOpen = BATTLE_ROYALE_HOUSES.find((h) => !progressRef.current[h.index]?.cleared);
      const idx = nextOpen ? nextOpen.index : 0;
      return HOUSE_IMPLICIT_STUDY_HINTS[idx] || HOUSE_IMPLICIT_STUDY_HINTS[0];
    };

    const collectWorldProp = (prop: LiveWorldProp) => {
      if (prop.collected) return;
      prop.collected = true;
      prop.group.visible = false;
      const cs = combatStateRef.current;
      cs.collectedPropIds.add(prop.spec.id);
      SFX.pickup('rare');

      const now = performance.now();
      let mood: CharacterMoodId = 'confident';
      let extraTip = prop.spec.tip;

      if (prop.spec.kind === 'first_aid_kit') {
        cs.hp = Math.min(100, cs.hp + 35);
        mood = 'relieved';
      } else if (prop.spec.kind === 'armor_vest') {
        cs.armor = Math.min(100, cs.armor + 40);
        mood = 'confident';
      } else if (prop.spec.kind === 'ammo_crate') {
        cs.ammo = cs.maxAmmo;
        cs.gadgetReadyAt.frag = 0;
        cs.gadgetReadyAt.smoke = 0;
        cs.gadgetReadyAt.recon = 0;
        cs.gadgetReadyAt.medkit = 0;
        mood = 'excited';
      } else if (prop.spec.kind === 'energy_drink') {
        cs.speedBoostUntil = now + 18000;
        mood = 'excited';
      } else if (prop.spec.kind === 'compass') {
        cs.reconUntil = now + 18000;
        triggerReconPulse();
        mood = 'calm';
      } else if (prop.spec.kind === 'intel_notebook') {
        const hint = getNextStudyHint();
        extraTip = `${hint.title}：${hint.zh}`;
        mood = 'confident';
      }

      pushAmbientClue(
        {
          category: 'prop',
          categoryLabel: `拾取物资 · ${prop.spec.effectLabel}`,
          termEn: prop.spec.en,
          termZh: prop.spec.zh,
          phonetic: prop.spec.phonetic,
          sentenceEn: prop.spec.sentenceEn,
          sentenceZh: prop.spec.sentenceZh,
          tip: extraTip,
          accentHex: prop.spec.accentCss,
        },
        mood
      );
    };

    const onEnemyDefeated = (enemy: LiveEnemyEntity, isHead: boolean, emitClue = true) => {
      if (!enemy.alive) return;
      const cs = combatStateRef.current;
      enemy.alive = false;
      enemy.animState = 'down';
      enemy.wordSprite.visible = false;
      cs.kills += 1;
      if (isHead) cs.headshots += 1;

      // Generous kid-friendly combat recovery on every defeat
      cs.hp = Math.min(100, cs.hp + 16);
      cs.armor = Math.min(100, cs.armor + 14);
      cs.ammo = Math.min(cs.maxAmmo, cs.ammo + Math.ceil(cs.maxAmmo * 0.45));

      if (
        enemy.def.archetypeId === 'boss_commander' ||
        enemy.def.archetypeId === 'heavy_juggernaut'
      ) {
        SFX.fragExplode();
        activeFx.push(createFragExplosionFX(scene, new THREE.Vector3(enemy.x, 1.1, enemy.z)));
      }

      if (emitClue) {
        const enemyName = ENEMY_BILINGUAL_NAMES[enemy.def.archetypeId] || { en: 'Guard', zh: '守卫' };
        pushAmbientClue(
          {
            category: 'enemy',
            categoryLabel: `击倒词核守卫 · ${enemyName.zh}`,
            termEn: enemy.word.word,
            termZh: enemy.word.zh,
            phonetic: enemy.word.ipa,
            sentenceEn: enemy.word.example,
            sentenceZh: enemy.word.exampleZh,
            tip: enemy.word.tip || `已吸收单元词核 ${enemy.word.word}，生命 +16、护甲 +14！`,
            accentHex: '#f59e0b',
          },
          'confident'
        );
      }
    };

    const handleTriggerGadget = (gadgetId: TacticalGadgetId) => {
      if (pausedRef.current) return;
      const spec = TACTICAL_GADGETS.find((g) => g.id === gadgetId);
      if (!spec) return;
      const now = performance.now();
      const cs = combatStateRef.current;
      if (cs.gadgetReadyAt[gadgetId] > now) return;
      cs.gadgetReadyAt[gadgetId] = now + spec.cooldownSec * 1000;

      if (gadgetId === 'frag') {
        const aimYaw = inVehicle ? vehicleYaw : playerYaw;
        const tx = Math.max(-ARENA_BOUND + 1, Math.min(ARENA_BOUND - 1, playerX - Math.sin(aimYaw) * 8.5));
        const tz = Math.max(-ARENA_BOUND + 1, Math.min(ARENA_BOUND - 1, playerZ - Math.cos(aimYaw) * 8.5));
        SFX.fragExplode();
        activeFx.push(createFragExplosionFX(scene, new THREE.Vector3(tx, 0.85, tz)));

        const capturedWords: string[] = [];
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - tx, e.z - tz);
          if (d < 9.5) {
            e.hp -= 86;
            e.hitFlash = 1.0;
            e.animState = 'hit';
            if (e.hp <= 0) {
              capturedWords.push(`${e.word.word}(${e.word.zh})`);
              onEnemyDefeated(e, false, false);
            }
          }
        }
        pushAmbientClue(
          {
            category: 'gadget',
            categoryLabel: '进攻物品 · 破片手雷 [1]',
            termEn: spec.en,
            termZh: spec.zh,
            sentenceEn: spec.sentenceEn,
            sentenceZh:
              capturedWords.length > 0
                ? `${spec.sentenceZh} 顺带收集词核：${capturedWords.slice(0, 2).join(' / ')}`
                : spec.sentenceZh,
            tip: spec.tip,
            accentHex: spec.accentHex,
          },
          'excited'
        );
      } else if (gadgetId === 'smoke') {
        SFX.smokeHiss();
        cs.smokeCoverUntil = now + 8500;
        activeFx.push(createSmokeCloudFX(scene, new THREE.Vector3(playerX, 0.05, playerZ), 4.4, 8.5));
        pushAmbientClue(
          {
            category: 'gadget',
            categoryLabel: '战术掩护 · 烟雾弹 [2]（8.5秒隐蔽）',
            termEn: spec.en,
            termZh: spec.zh,
            sentenceEn: spec.sentenceEn,
            sentenceZh: spec.sentenceZh,
            tip: spec.tip,
            accentHex: spec.accentHex,
          },
          'calm'
        );
      } else if (gadgetId === 'recon') {
        cs.reconUntil = now + 18000;
        triggerReconPulse();
        pushAmbientClue(
          {
            category: 'gadget',
            categoryLabel: '情报侦察 · 声呐扫描 [3]',
            termEn: spec.en,
            termZh: spec.zh,
            sentenceEn: spec.sentenceEn,
            sentenceZh: spec.sentenceZh,
            tip: spec.tip,
            accentHex: spec.accentHex,
          },
          'calm'
        );
      } else if (gadgetId === 'medkit') {
        SFX.heal();
        cs.hp = Math.min(100, cs.hp + 45);
        cs.armor = Math.min(100, cs.armor + 20);
        pushAmbientClue(
          {
            category: 'gadget',
            categoryLabel: '战地支援 · 急救针 [4]（+45生命）',
            termEn: spec.en,
            termZh: spec.zh,
            sentenceEn: spec.sentenceEn,
            sentenceZh: spec.sentenceZh,
            tip: spec.tip,
            accentHex: spec.accentHex,
          },
          'relieved'
        );
      }
    };

    const getStatsSnapshot = (): BattleRoyaleCombatStats => ({
      kills: combatStateRef.current.kills,
      housesCleared: progressRef.current.filter((s) => s.cleared).length,
      headshots: combatStateRef.current.headshots,
      vehicleDrivenSec: Math.round(combatStateRef.current.vehicleDrivenSec),
      npcTalkedCount: combatStateRef.current.npcTalkedIds.size,
      mapName: activeMap.name,
      weatherName: activeWeather.name,
      vehicleName: activeVehicle.name,
    });

    const enterHouseSectionSafe = (houseIdx: number) => {
      const rig = builtHouseRigs[houseIdx];
      if (!rig) return;
      if (inVehicle) {
        inVehicle = false;
        vehicleSpeed = 0;
        weaponRig.root.visible = true;
      }
      // Step player just outside the doorway facing away so exiting modal won't re-trigger immediately
      const stepOutX = rig.spec.doorSide === 'east' ? rig.spec.x + HOUSE_W / 2 + 2.5 : rig.spec.x - HOUSE_W / 2 - 2.5;
      playerX = stepOutX;
      playerZ = rig.spec.z;
      combatStateRef.current.houseEnterCooldownUntil = performance.now() + 2600;
      SFX.radioBeep();
      onEnterHouseRef.current(houseIdx);
    };

    const handleReload = () => {
      const now = performance.now();
      const cs = combatStateRef.current;
      if (cs.reloadingUntil > now || cs.ammo >= cs.maxAmmo) return;
      cs.reloadingUntil = now + 1050;
      SFX.reloadWeapon();
    };

    const handleFire = () => {
      if (pausedRef.current) return;
      const now = performance.now();
      const cs = combatStateRef.current;
      if (cs.reloadingUntil > now) return;
      if (now - lastFireAt < Math.max(95, weaponCombatStats.fireRateMs)) return;
      if (cs.ammo <= 0) {
        SFX.ammoEmpty();
        handleReload();
        return;
      }
      lastFireAt = now;
      cs.ammo -= 1;
      weaponRecoil = Math.min(1, weaponRecoil + 0.55);
      muzzleFlashTtl = 0.055;

      // Per-weapon distinct gunshot SFX profile!
      SFX.weaponFire(resolveWeaponFireProfile(activeWeapon));

      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hitTargets: Array<{ obj: THREE.Object3D; enemy: LiveEnemyEntity; part: 'head' | 'body' | 'shield' }> = [];
      for (const e of enemies) {
        if (!e.alive) continue;
        hitTargets.push({ obj: e.handle.headHitbox, enemy: e, part: 'head' });
        hitTargets.push({ obj: e.handle.bodyHitbox, enemy: e, part: 'body' });
        if (e.handle.shieldMesh) {
          hitTargets.push({ obj: e.handle.shieldMesh, enemy: e, part: 'shield' });
        }
      }

      const meshes = hitTargets.map((t) => t.obj);
      const hits = raycaster.intersectObjects(meshes, true);

      weaponRig.muzzlePoint.getWorldPosition(tmpVecA);
      if (hits.length > 0) {
        const hit = hits[0];
        spawnTracer(tmpVecA.clone(), hit.point.clone(), 0xfde047);
        const match = hitTargets.find(
          (t) => t.obj === hit.object || t.obj.getObjectById(hit.object.id) !== undefined
        );
        if (match) {
          if (match.part === 'shield') {
            SFX.shieldBlock();
            hitMarkerState = 'body';
            hitMarkerTtl = 0.16;
          } else {
            const isHead = match.part === 'head';
            const boostMult = cs.dmgBoostUntil > now ? 1.25 : 1.0;
            const dmg = Math.round(
              weaponCombatStats.damage *
                (isHead ? 2.0 : 1.0) *
                cs.permDmgMult *
                boostMult
            );
            match.enemy.hp -= dmg;
            match.enemy.hitFlash = 1.0;
            match.enemy.animState = 'hit';
            hitMarkerState = isHead ? 'head' : 'body';
            hitMarkerTtl = 0.18;
            if (isHead) {
              SFX.headshot();
            } else {
              SFX.hit(1);
            }

            if (match.enemy.hp <= 0) {
              onEnemyDefeated(match.enemy, isHead, true);
            }
          }
        }
      } else {
        raycaster.ray.at(55, tmpVecB);
        spawnTracer(tmpVecA.clone(), tmpVecB.clone(), 0xfde047);
      }

      if (cs.ammo <= 0) {
        handleReload();
      }
    };

    const handleToggleVehicle = () => {
      if (pausedRef.current) return;
      if (inVehicle) {
        inVehicle = false;
        vehicleSpeed = 0;
        weaponRig.root.visible = true;
        // Step cleanly beside vehicle door
        playerX = Math.max(-ARENA_BOUND, Math.min(ARENA_BOUND, vehicleX - Math.cos(vehicleYaw) * 2.3));
        playerZ = Math.max(-ARENA_BOUND, Math.min(ARENA_BOUND, vehicleZ + Math.sin(vehicleYaw) * 2.3));
        SFX.slideWhoosh();
        pushAmbientClue(
          {
            category: 'vehicle',
            categoryLabel: '步战切换',
            termEn: VEHICLE_BILINGUAL_CLUES.none.en,
            termZh: VEHICLE_BILINGUAL_CLUES.none.zh,
            sentenceEn: VEHICLE_BILINGUAL_CLUES.none.sentenceEn,
            sentenceZh: VEHICLE_BILINGUAL_CLUES.none.sentenceZh,
            tip: '短语 on foot（步行）不加冠词，对比 by car / by jeep！',
            accentHex: '#94a3b8',
          },
          'calm'
        );
        return;
      }
      const dist = Math.hypot(playerX - vehicleX, playerZ - vehicleZ);
      if (dist <= 5.6) {
        inVehicle = true;
        vehicleSpeed = 0;
        playerYaw = vehicleYaw;
        weaponRig.root.visible = false;
        SFX.activeReloadSuccess();
        pushAmbientClue(
          {
            category: 'vehicle',
            categoryLabel: '载具驾驶中 · W/S 加速 A/D 转向',
            termEn: vehicleClueSpec.en,
            termZh: activeVehicle.name,
            sentenceEn: vehicleClueSpec.sentenceEn,
            sentenceZh: vehicleClueSpec.sentenceZh,
            tip: '抵近房区门口按 F 下车或直接按 E 进房搜刮，沿途可顺路碾过发光物资直接拾取！',
            accentHex: activeVehicle.accentHex,
          },
          'excited'
        );
      }
    };

    const handleInteract = () => {
      if (pausedRef.current) return;
      // 1. Check nearby house doorway first
      let closestHouse: number | null = null;
      let closestHouseDist = 5.4;
      for (let i = 0; i < builtHouseRigs.length; i++) {
        const r = builtHouseRigs[i];
        const dDoor = Math.hypot(playerX - r.doorWorldX, playerZ - r.doorWorldZ);
        const dCenter = Math.hypot(playerX - r.spec.x, playerZ - r.spec.z);
        const d = Math.min(dDoor, dCenter);
        if (d < closestHouseDist) {
          closestHouseDist = d;
          closestHouse = i;
        }
      }
      if (closestHouse !== null) {
        enterHouseSectionSafe(closestHouse);
        return;
      }

      // 2. Check nearby uncollected 3D world prop
      let closestProp: LiveWorldProp | null = null;
      let closestPropDist = 4.6;
      for (const p of worldProps) {
        if (p.collected) continue;
        const d = Math.hypot(playerX - p.spec.x, playerZ - p.spec.z);
        if (d < closestPropDist) {
          closestPropDist = d;
          closestProp = p;
        }
      }
      if (closestProp) {
        collectWorldProp(closestProp);
        return;
      }

      // 3. Check nearby friendly NPC (grants buff + delivers next house's implicit study hint!)
      let closestNpc: LiveFriendlyNpc | null = null;
      let closestNpcDist = 5.4;
      for (const npc of friendlyNpcs) {
        const d = Math.hypot(playerX - npc.spec.x, playerZ - npc.spec.z);
        if (d < closestNpcDist) {
          closestNpcDist = d;
          closestNpc = npc;
        }
      }
      if (closestNpc) {
        const cs = combatStateRef.current;
        cs.npcTalkedIds.add(closestNpc.spec.id);
        closestNpc.used = true;
        const accentCss = `#${closestNpc.spec.accentHex.toString(16).padStart(6, '0')}`;
        const studyHint = getNextStudyHint();
        if (closestNpc.spec.id === 'falcon') {
          cs.ammo = cs.maxAmmo;
          cs.hp = Math.min(100, cs.hp + 35);
          SFX.heal();
          pushAmbientClue(
            {
              category: 'npc_clue',
              categoryLabel: `友军情报 · ${closestNpc.spec.name} (${closestNpc.spec.moodEn})`,
              termEn: studyHint.title,
              termZh: closestNpc.spec.actionLabel,
              sentenceEn: studyHint.en,
              sentenceZh: studyHint.zh,
              tip: closestNpc.spec.greeting,
              accentHex: accentCss,
            },
            closestNpc.spec.shiftMood
          );
        } else if (closestNpc.spec.id === 'anvil') {
          cs.armor = 100;
          cs.dmgBoostUntil = performance.now() + 30000;
          SFX.craft();
          pushAmbientClue(
            {
              category: 'npc_clue',
              categoryLabel: `友军情报 · ${closestNpc.spec.name} (${closestNpc.spec.moodEn})`,
              termEn: studyHint.title,
              termZh: '护甲修满 + 火力+25%',
              sentenceEn: studyHint.en,
              sentenceZh: studyHint.zh,
              tip: closestNpc.spec.greeting,
              accentHex: accentCss,
            },
            closestNpc.spec.shiftMood
          );
        } else if (closestNpc.spec.id === 'windtalker') {
          cs.reconUntil = performance.now() + 24000;
          triggerReconPulse();
          pushAmbientClue(
            {
              category: 'npc_clue',
              categoryLabel: `友军情报 · ${closestNpc.spec.name} (${closestNpc.spec.moodEn})`,
              termEn: studyHint.title,
              termZh: '全图雷达已点亮',
              sentenceEn: studyHint.en,
              sentenceZh: studyHint.zh,
              tip: closestNpc.spec.greeting,
              accentHex: accentCss,
            },
            closestNpc.spec.shiftMood
          );
        } else if (closestNpc.spec.id === 'thunderbird') {
          SFX.radioBeep();
          const clearedCnt = progressRef.current.filter((s) => s.cleared).length;
          if (clearedCnt >= 6) {
            showRadio(closestNpc.spec.name, '6 栋房区任务全部清点完毕！黑鹰升空，准备 100 分成绩单结算！', '#22c55e', 4000);
            onExtractRef.current(getStatsSnapshot());
          } else {
            const nextOpen = BATTLE_ROYALE_HOUSES.find((h) => !progressRef.current[h.index]?.cleared);
            pushAmbientClue(
              {
                category: 'npc_clue',
                categoryLabel: `${closestNpc.spec.name} (${closestNpc.spec.moodEn})`,
                termEn: `Cleared ${clearedCnt}/6 Houses`,
                termZh: `建议前往 ${nextOpen?.shortName || '剩余房区'}`,
                sentenceEn: studyHint.en,
                sentenceZh: `当前已搜刮 ${clearedCnt}/6 栋房区，建议优先前往「${nextOpen?.name || '剩余房区'}」，也可点右上角随时交卷。`,
                tip: studyHint.zh,
                accentHex: '#22c55e',
              },
              'excited'
            );
          }
        }
      }
    };

    actionsRef.current = {
      fire: handleFire,
      reload: handleReload,
      toggleVehicle: handleToggleVehicle,
      interact: handleInteract,
      triggerGadget: handleTriggerGadget,
      enterHouseDirect: enterHouseSectionSafe,
      teleportNearHouse: (idx: number) => {
        const rig = builtHouseRigs[idx];
        if (!rig) return;
        const offsetX = rig.spec.doorSide === 'east' ? HOUSE_W / 2 + 3.2 : -(HOUSE_W / 2 + 3.2);
        if (inVehicle) {
          vehicleX = rig.spec.x + offsetX;
          vehicleZ = rig.spec.z + 1.5;
          playerX = vehicleX;
          playerZ = vehicleZ;
        } else {
          playerX = rig.spec.x + offsetX;
          playerZ = rig.spec.z;
        }
        playerYaw = Math.atan2(-(rig.spec.x - playerX), -(rig.spec.z - playerZ));
        SFX.radioBeep();
        const hint = HOUSE_IMPLICIT_STUDY_HINTS[idx] || HOUSE_IMPLICIT_STUDY_HINTS[0];
        pushAmbientClue(
          {
            category: 'npc_clue',
            categoryLabel: `导航抵达 · ${rig.spec.code}`,
            termEn: hint.title,
            termZh: `${rig.spec.shortName} · ${rig.spec.points}分`,
            sentenceEn: hint.en,
            sentenceZh: `已抵达 ${rig.spec.name} 门前，前行入房或按 [E] 立即搜刮！${hint.zh}`,
            tip: '进房搜刮即可获得满甲/火力/声呐补给，轻松推进全图！',
            accentHex: rig.spec.accentHex,
          },
          'curious'
        );
      },
      extractNow: () => {
        onExtractRef.current(getStatsSnapshot());
      },
    };

    // Keyboard & Mouse Listeners
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const code = e.code;
      keys.add(code);
      if (code === 'KeyR') handleReload();
      else if (code === 'KeyF') handleToggleVehicle();
      else if (code === 'KeyE') handleInteract();
      else if (code === 'KeyJ') handleFire();
      else if (code === 'Digit1') handleTriggerGadget('frag');
      else if (code === 'Digit2') handleTriggerGadget('smoke');
      else if (code === 'Digit3') handleTriggerGadget('recon');
      else if (code === 'Digit4') handleTriggerGadget('medkit');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const onPointerLockChange = () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (pausedRef.current) return;
      if (pointerLocked) {
        playerYaw -= e.movementX * 0.0024;
        playerPitch = Math.max(-0.55, Math.min(0.45, playerPitch - e.movementY * 0.0022));
      } else if (mouseDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        playerYaw -= dx * 0.0042;
        playerPitch = Math.max(-0.55, Math.min(0.45, playerPitch - dy * 0.0036));
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (pausedRef.current) return;
      if (e.target !== renderer.domElement) return;
      if (e.button === 0) {
        mouseDragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        handleFire();
      } else if (e.button === 2) {
        mouseDragging = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    };
    const onMouseUp = () => {
      mouseDragging = false;
    };
    const onDblClick = (e: MouseEvent) => {
      if (pausedRef.current || isMobile) return;
      if (e.target === renderer.domElement && renderer.domElement.requestPointerLock) {
        try {
          renderer.domElement.requestPointerLock();
        } catch {
          // ignore
        }
      }
    };
    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(320, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('dblclick', onDblClick);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    // ========================================================================
    // 60FPS ANIMATION LOOP
    // ========================================================================
    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let hudAccum = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      // Always keep sky/weather and parked extraction helicopter rotors idling
      env.update(dt, elapsedTotal);
      if (extractAircraft.mainRotor) {
        extractAircraft.mainRotor.rotation.y += dt * 16;
      }
      if (extractAircraft.tailRotor) {
        extractAircraft.tailRotor.rotation.x += dt * 24;
      }
      extractAircraft.root.position.y = 1.35 + Math.sin(elapsedTotal * 2.4) * 0.05;

      if (!pausedRef.current) {
        const cs = combatStateRef.current;

        // Reload completion
        if (cs.reloadingUntil > 0 && now >= cs.reloadingUntil) {
          cs.reloadingUntil = 0;
          cs.ammo = cs.maxAmmo;
        }

        // Apply mobile touch look deltas
        if (lookDeltaRef.current.dx !== 0 || lookDeltaRef.current.dy !== 0) {
          playerYaw -= lookDeltaRef.current.dx * 0.0052;
          playerPitch = Math.max(
            -0.55,
            Math.min(0.45, playerPitch - lookDeltaRef.current.dy * 0.0042)
          );
          lookDeltaRef.current.dx = 0;
          lookDeltaRef.current.dy = 0;
        }

        // Movement input (WASD + Arrows + Mobile Virtual Joystick)
        let fwdInput = 0;
        let strafeInput = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) fwdInput += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) fwdInput -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;
        if (joyInputRef.current.active) {
          fwdInput += -joyInputRef.current.y;
          strafeInput += joyInputRef.current.x;
        }
        fwdInput = Math.max(-1, Math.min(1, fwdInput));
        strafeInput = Math.max(-1, Math.min(1, strafeInput));

        if (inVehicle) {
          cs.vehicleDrivenSec += dt;
          const accel = fwdInput > 0 ? 18 : fwdInput < 0 ? 14 : 0;
          if (fwdInput !== 0) {
            vehicleSpeed += fwdInput * accel * dt;
          } else {
            vehicleSpeed *= Math.exp(-3.4 * dt);
          }
          if (keys.has('Space')) {
            vehicleSpeed *= Math.exp(-8.5 * dt);
          }
          vehicleSpeed = Math.max(-8.5, Math.min(16.5, vehicleSpeed));

          const steerFactor = Math.abs(vehicleSpeed) > 0.35 ? (vehicleSpeed >= 0 ? 1 : -1) : 0.65;
          if (Math.abs(strafeInput) > 0.05) {
            vehicleYaw -= strafeInput * 2.15 * steerFactor * dt;
            playerYaw = vehicleYaw;
          }

          const vx = -Math.sin(vehicleYaw) * vehicleSpeed * dt;
          const vz = -Math.cos(vehicleYaw) * vehicleSpeed * dt;
          const [nvx, nvz] = resolveCircleVsBoxes(vehicleX + vx, vehicleZ + vz, 1.45, allColliders);
          vehicleX = nvx;
          vehicleZ = nvz;
          playerX = vehicleX;
          playerZ = vehicleZ;

          // Vehicle ramming check against enemies
          if (Math.abs(vehicleSpeed) > 6.0) {
            for (const e of enemies) {
              if (!e.alive) continue;
              const d = Math.hypot(vehicleX - e.x, vehicleZ - e.z);
              if (d < 2.35) {
                e.hp -= 65 * dt * 6;
                e.hitFlash = 1;
                e.x += -Math.sin(vehicleYaw) * 1.2;
                e.z += -Math.cos(vehicleYaw) * 1.2;
                if (e.hp <= 0) {
                  SFX.hit(2);
                  onEnemyDefeated(e, false, true);
                }
              }
            }
          }
        } else {
          const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
          const drinkBoost = cs.speedBoostUntil > now ? 1.28 : 1.0;
          const moveSpeed = (isSprinting ? 9.4 : 6.8) * cs.speedMult * drinkBoost;
          const sinY = Math.sin(playerYaw);
          const cosY = Math.cos(playerYaw);
          let dx = (-sinY * fwdInput + cosY * strafeInput);
          let dz = (-cosY * fwdInput - sinY * strafeInput);
          const len = Math.hypot(dx, dz);
          if (len > 0.01) {
            dx = (dx / len) * moveSpeed * dt;
            dz = (dz / len) * moveSpeed * dt;
            const [npx, npz] = resolveCircleVsBoxes(playerX + dx, playerZ + dz, 0.52, allColliders);
            playerX = npx;
            playerZ = npz;
            stepAccum += moveSpeed * dt;
            if (stepAccum >= (isSprinting ? 2.2 : 2.6)) {
              stepAccum = 0;
              SFX.footstep(isSprinting);
            }
          }
        }

        // Animate & Auto-collect 3D Collectible World Props (zero-friction learning!)
        for (const p of worldProps) {
          if (p.collected) continue;
          p.visualAnchor.rotation.y = elapsedTotal * 1.45;
          p.visualAnchor.position.y = 0.55 + Math.sin(elapsedTotal * 2.8 + p.spec.x) * 0.1;
          const rPulse = 1 + Math.sin(elapsedTotal * 3.6 + p.spec.z) * 0.1;
          p.ringMesh.scale.set(rPulse, rPulse, 1);
          const distProp = Math.hypot(playerX - p.spec.x, playerZ - p.spec.z);
          if (distProp <= (inVehicle ? 3.2 : 2.65)) {
            collectWorldProp(p);
          }
        }

        // Auto-breach house when physically walking INSIDE its interior!
        if (!inVehicle && now > cs.houseEnterCooldownUntil) {
          for (let i = 0; i < builtHouseRigs.length; i++) {
            const h = builtHouseRigs[i].spec;
            if (
              Math.abs(playerX - h.x) < HOUSE_W * 0.36 &&
              Math.abs(playerZ - h.z) < HOUSE_D * 0.36
            ) {
              enterHouseSectionSafe(i);
              break;
            }
          }
        }

        // Update drivable vehicle transform & wheel/turret animations
        vehicleRoot.position.set(vehicleX, 0, vehicleZ);
        vehicleRoot.rotation.y = vehicleYaw + Math.PI;
        vehicleBeacon.visible = !inVehicle;
        vehicleBeacon.rotation.z = elapsedTotal * 0.9;
        if (showcaseVehicle) {
          showcaseVehicle.update(dt * (inVehicle ? 1 + Math.abs(vehicleSpeed) * 0.22 : 0.4), elapsedTotal);
        }
        if (tankVehicle) {
          animateTankRig(tankVehicle, dt, elapsedTotal, null, false, 0);
        }

        // Update shrinking Safe Zone radius smoothly based on cleared houses
        const clearedCount = progressRef.current.filter((s) => s.cleared).length;
        const targetSafeRadius = Math.max(17, 35 - clearedCount * 3);
        currentSafeRadius += (targetSafeRadius - currentSafeRadius) * Math.min(1, dt * 1.5);
        safeZoneWall.scale.set(currentSafeRadius, 1, currentSafeRadius);
        const distFromSafeCenter = Math.hypot(playerX - SAFE_CENTER_X, playerZ - SAFE_CENTER_Z);
        const outsideSafe = distFromSafeCenter > currentSafeRadius;
        if (outsideSafe) {
          safeZoneTickAccum += dt;
          if (safeZoneTickAccum >= 1.6) {
            safeZoneTickAccum = 0;
            cs.hp = Math.max(15, cs.hp - 1);
            damageFlash = Math.min(1, damageFlash + 0.28);
          }
        } else {
          safeZoneTickAccum = 0;
        }

        // Gentle Nervous Mood Hint when HP dips low or player steps outside safe zone
        if ((cs.hp < 45 || outsideSafe) && now - cs.lastNervousClueAt > 14000) {
          cs.lastNervousClueAt = now;
          const nm = CHARACTER_MOODS.nervous;
          pushAmbientClue(
            {
              category: 'mood',
              categoryLabel: '状态心情提醒',
              termEn: `${nm.en} (${nm.zh})`,
              termZh: '按 [4] 急救针或 [2] 烟雾弹稳住状态',
              phonetic: nm.phonetic,
              sentenceEn: nm.sentenceEn,
              sentenceZh: nm.sentenceZh,
              tip: nm.tip,
              accentHex: nm.accentHex,
            },
            'nervous'
          );
        }

        // Animate Friendly NPCs (wave + face player when close)
        for (const npc of friendlyNpcs) {
          const d = Math.hypot(playerX - npc.spec.x, playerZ - npc.spec.z);
          if (d < 8.5) {
            const targetYaw = Math.atan2(playerX - npc.spec.x, playerZ - npc.spec.z);
            npc.group.rotation.y += (targetYaw - npc.group.rotation.y) * Math.min(1, dt * 4);
            npc.armR.rotation.z = -0.35 - Math.sin(elapsedTotal * 5.2) * 0.28;
          } else {
            npc.armR.rotation.z *= Math.exp(-6 * dt);
          }
          npc.headGroup.rotation.y = Math.sin(elapsedTotal * 1.4 + npc.spec.x) * 0.14;
          const pulse = 1 + Math.sin(elapsedTotal * 3.2) * 0.08;
          npc.ringMesh.scale.set(pulse, pulse, 1);
        }

        // Animate Interior House Supply Crates (floating holo diamond)
        for (const rig of builtHouseRigs) {
          rig.crateGroup.children[2].rotation.y = elapsedTotal * 1.8;
          rig.crateGroup.children[2].position.y = 1.42 + Math.sin(elapsedTotal * 2.6 + rig.spec.index) * 0.1;
        }

        // Update Hostile AI NPCs (Gentle, non-frustrating combat tuning)
        const smokeActive = cs.smokeCoverUntil > now;
        for (const e of enemies) {
          if (!e.alive) {
            animateEnemy3D(e.handle, dt, elapsedTotal, 'down', 0);
            e.handle.setHitFlash(0);
            if (e.handle.laserBeam) e.handle.laserBeam.visible = false;
            continue;
          }

          if (e.hitFlash > 0) {
            e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);
          }
          e.handle.setHitFlash(e.hitFlash);

          const dxP = playerX - e.x;
          const dzP = playerZ - e.z;
          const distP = Math.hypot(dxP, dzP);
          const spec = ENEMY_ARCHETYPES[e.def.archetypeId];
          const aggroDist = smokeActive ? 5.5 : e.def.archetypeId === 'sniper_ghost' ? 24 : 17;

          if (distP < aggroDist) {
            // Face player & telegraph / fire
            e.yaw = Math.atan2(dxP, dzP);
            e.handle.group.rotation.y = e.yaw;
            e.fireCooldown -= dt;

            if (e.def.archetypeId === 'sniper_ghost' && e.handle.laserBeam) {
              e.handle.laserBeam.visible = !smokeActive && e.fireCooldown < 0.95;
            }

            if (e.fireCooldown <= 0) {
              e.animState = 'fire';
              e.fireCooldown =
                e.def.archetypeId === 'sniper_ghost'
                  ? 4.2
                  : e.def.archetypeId === 'boss_commander'
                    ? 2.5
                    : 3.2;
              const isSniper = e.def.archetypeId === 'sniper_ghost';
              SFX.incoming(dxP, dzP, playerYaw, isSniper);

              // Tracer from enemy toward player
              spawnTracer(
                new THREE.Vector3(e.x, 1.45, e.z),
                new THREE.Vector3(
                  playerX + (Math.random() - 0.5) * 1.3,
                  1.3 + (Math.random() - 0.5) * 0.4,
                  playerZ + (Math.random() - 0.5) * 1.3
                ),
                isSniper ? 0xef4444 : 0xf97316
              );

              // Kid-friendly gentle accuracy & zero hits while shielded by Smoke Cover!
              const evadeChance = smokeActive ? 1.0 : inVehicle ? 0.68 : 0.48;
              if (Math.random() > evadeChance) {
                const rawDmg = Math.max(
                  1,
                  Math.round(
                    (isSniper ? 5 : e.def.archetypeId === 'boss_commander' ? 5 : 3) *
                      (inVehicle ? 0.4 : 1.0)
                  )
                );
                const armorAbsorb = Math.min(cs.armor, Math.ceil(rawDmg * 0.7));
                cs.armor -= armorAbsorb;
                cs.hp -= rawDmg - armorAbsorb;
                damageFlash = Math.min(1, damageFlash + 0.4);
                SFX.damage();

                if (cs.hp <= 0) {
                  // Non-punishing tactical emergency self-revive so unit exam progress is NEVER lost
                  cs.hp = 80;
                  cs.armor = 45;
                  const rm = CHARACTER_MOODS.relieved;
                  pushAmbientClue(
                    {
                      category: 'mood',
                      categoryLabel: '战地自救针启动',
                      termEn: `${rm.en} · ${rm.zh}`,
                      termZh: '生命与护甲已自动回满，学习进度 100% 保留',
                      phonetic: rm.phonetic,
                      sentenceEn: rm.sentenceEn,
                      sentenceZh: rm.sentenceZh,
                      tip: rm.tip,
                      accentHex: rm.accentHex,
                    },
                    'relieved'
                  );
                }
              }
            } else {
              e.animState = 'aim';
              // Slight tactical strafe when engaged
              if (distP > 7.5 && e.def.archetypeId !== 'sniper_ghost') {
                const step = spec.speedMultiplier * 1.3 * dt;
                const [nx, nz] = resolveCircleVsBoxes(
                  e.x + (dxP / distP) * step,
                  e.z + (dzP / distP) * step,
                  0.55,
                  allColliders
                );
                e.x = nx;
                e.z = nz;
              }
            }
          } else {
            // Patrol around guarded house
            e.patrolPhase += dt * 0.65 * spec.speedMultiplier;
            const tx = e.def.homeX + Math.cos(e.patrolPhase) * e.def.patrolRadius;
            const tz = e.def.homeZ + Math.sin(e.patrolPhase) * e.def.patrolRadius;
            const stepX = tx - e.x;
            const stepZ = tz - e.z;
            const dStep = Math.hypot(stepX, stepZ);
            if (dStep > 0.05) {
              const spd = Math.min(dStep, 1.8 * spec.speedMultiplier * dt);
              const [nx, nz] = resolveCircleVsBoxes(
                e.x + (stepX / dStep) * spd,
                e.z + (stepZ / dStep) * spd,
                0.55,
                allColliders
              );
              e.x = nx;
              e.z = nz;
              e.yaw = Math.atan2(stepX, stepZ);
              e.handle.group.rotation.y = e.yaw;
            }
            e.animState = 'patrol';
            if (e.handle.laserBeam) e.handle.laserBeam.visible = false;
          }

          e.handle.group.position.set(e.x, 0, e.z);
          if (e.handle.hpBarFill) {
            e.handle.hpBarFill.scale.x = Math.max(0.01, e.hp / e.maxHp);
          }
          if (e.handle.hpBarGroup) {
            e.handle.hpBarGroup.lookAt(camera.position);
          }
          animateEnemy3D(e.handle, dt, elapsedTotal, e.animState, e.animState === 'patrol' ? 1 : 0.35);
        }

        // Update Camera (First-Person Foot vs Chase-Hood Vehicle Camera)
        if (inVehicle) {
          const chaseDist = 5.4;
          const camX = vehicleX + Math.sin(vehicleYaw) * chaseDist;
          const camZ = vehicleZ + Math.cos(vehicleYaw) * chaseDist;
          camera.position.set(camX, 2.85, camZ);
          camera.lookAt(
            vehicleX - Math.sin(vehicleYaw) * 10,
            1.45,
            vehicleZ - Math.cos(vehicleYaw) * 10
          );
        } else {
          const bob = Math.hypot(fwdInput, strafeInput) > 0.1 ? Math.sin(elapsedTotal * 10.5) * 0.045 : 0;
          camera.position.set(playerX, 1.66 + bob, playerZ);
          camera.rotation.order = 'YXZ';
          camera.rotation.y = playerYaw;
          camera.rotation.x = playerPitch;
          camera.rotation.z = 0;

          // First-person weapon recoil & sway
          weaponRecoil = Math.max(0, weaponRecoil - dt * 5.5);
          weaponRig.root.position.set(
            weaponRig.hipOffset.x,
            weaponRig.hipOffset.y + bob * 0.35 - weaponRecoil * 0.018,
            weaponRig.hipOffset.z + weaponRecoil * 0.065
          );
          weaponRig.root.rotation.x = weaponRecoil * 0.14;
        }

        if (muzzleFlashTtl > 0) {
          muzzleFlashTtl -= dt;
          (muzzleFlashMesh.material as THREE.MeshBasicMaterial).opacity = muzzleFlashTtl > 0 ? 0.92 : 0;
        }
        if (hitMarkerTtl > 0) {
          hitMarkerTtl -= dt;
          if (hitMarkerTtl <= 0) hitMarkerState = 'none';
        }
        if (damageFlash > 0) {
          damageFlash = Math.max(0, damageFlash - dt * 1.9);
        }

        // Update one-shot FX & tracers
        for (let i = activeFx.length - 1; i >= 0; i--) {
          if (!activeFx[i].update(dt)) {
            activeFx.splice(i, 1);
          }
        }
        for (let i = tracers.length - 1; i >= 0; i--) {
          tracers[i].ttl -= dt;
          if (tracers[i].ttl <= 0) {
            scene.remove(tracers[i].line);
            tracers[i].line.geometry.dispose();
            (tracers[i].line.material as THREE.Material).dispose();
            tracers.splice(i, 1);
          }
        }

        // Throttled HUD state sync (~12Hz)
        hudAccum += dt;
        if (hudAccum >= 0.08) {
          hudAccum = 0;

          let nearHouseIdx: number | null = null;
          let minHDist = 5.4;
          for (let i = 0; i < builtHouseRigs.length; i++) {
            const r = builtHouseRigs[i];
            const d = Math.min(
              Math.hypot(playerX - r.doorWorldX, playerZ - r.doorWorldZ),
              Math.hypot(playerX - r.spec.x, playerZ - r.spec.z)
            );
            if (d < minHDist) {
              minHDist = d;
              nearHouseIdx = i;
            }
          }

          let nearNpcId: FriendlyNpcSpec['id'] | null = null;
          let minNDist = 5.4;
          for (const npc of friendlyNpcs) {
            const d = Math.hypot(playerX - npc.spec.x, playerZ - npc.spec.z);
            if (d < minNDist) {
              minNDist = d;
              nearNpcId = npc.spec.id;
            }
          }

          let nearPropId: string | null = null;
          let minPDist = 4.6;
          for (const p of worldProps) {
            if (p.collected) continue;
            const d = Math.hypot(playerX - p.spec.x, playerZ - p.spec.z);
            if (d < minPDist) {
              minPDist = d;
              nearPropId = p.spec.id;
            }
          }

          const nearVehicle = !inVehicle && Math.hypot(playerX - vehicleX, playerZ - vehicleZ) <= 5.6;

          setHud({
            hp: Math.max(0, Math.round(cs.hp)),
            armor: Math.max(0, Math.round(cs.armor)),
            ammo: cs.ammo,
            maxAmmo: cs.maxAmmo,
            reloading: cs.reloadingUntil > now,
            kills: cs.kills,
            totalEnemies: enemies.length,
            inVehicle,
            speedKmh: Math.round(Math.abs(vehicleSpeed) * 4.2),
            nearVehicle,
            nearHouseIdx,
            nearNpcId,
            nearPropId,
            playerX,
            playerZ,
            playerYaw,
            vehicleX,
            vehicleZ,
            safeRadius: currentSafeRadius,
            outsideSafeZone: outsideSafe,
            reconActive: cs.reconUntil > now,
            smokeCoverSec: Math.max(0, Math.ceil((cs.smokeCoverUntil - now) / 1000)),
            speedBoostSec: Math.max(0, Math.ceil((cs.speedBoostUntil - now) / 1000)),
            dmgBoostSec: Math.max(0, Math.ceil((cs.dmgBoostUntil - now) / 1000)),
            gadgetCooldowns: {
              frag: Math.max(0, Math.ceil((cs.gadgetReadyAt.frag - now) / 1000)),
              smoke: Math.max(0, Math.ceil((cs.gadgetReadyAt.smoke - now) / 1000)),
              recon: Math.max(0, Math.ceil((cs.gadgetReadyAt.recon - now) / 1000)),
              medkit: Math.max(0, Math.ceil((cs.gadgetReadyAt.medkit - now) / 1000)),
            },
            collectedPropsCount: cs.collectedPropIds.size,
            enemies: enemies
              .filter((e) => e.alive)
              .map((e) => ({
                x: e.x,
                z: e.z,
                isBoss: e.def.archetypeId === 'boss_commander',
                isSniper: e.def.archetypeId === 'sniper_ghost',
              })),
            props: worldProps
              .filter((p) => !p.collected)
              .map((p) => ({
                id: p.spec.id,
                x: p.spec.x,
                z: p.spec.z,
                accentCss: p.spec.accentCss,
              })),
            hitMarker: hitMarkerState,
            damageFlash,
            pointerLocked,
          });
        }
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('dblclick', onDblClick);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === renderer.domElement) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
      for (const fx of activeFx) fx.dispose();
      for (const t of tracers) {
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
      }
      for (const e of enemies) {
        e.wordTex.dispose();
        e.handle.dispose();
      }
      for (const p of worldProps) {
        p.labelTex.dispose();
      }
      for (const rig of builtHouseRigs) rig.labelTex.dispose();
      houseRigsRef.current = [];
      showcaseVehicle?.dispose();
      tankVehicle?.dispose();
      extractAircraft.dispose();
      disposeBuiltWeapon3D(weaponRig);
      env.dispose();
      renderer.dispose();
    };
  }, [
    sectorId,
    mapId,
    weatherId,
    drivableVehicleId,
    activeWeapon,
    weaponCombatStats,
    skinId,
    isMobile,
    mpLearning,
    activePreset,
    activeMap.name,
    activeWeather.name,
    activeVehicle.name,
    activeVehicle.accentHex,
    vehicleClueSpec,
    showRadio,
    pushAmbientClue,
  ]);

  // Minimap coordinate helper (-26..26 -> 0..100 SVG space)
  const mapCoord = (v: number) => Math.max(4, Math.min(96, ((v + 26) / 52) * 100));
  const nearHouse = hud.nearHouseIdx !== null ? BATTLE_ROYALE_HOUSES[hud.nearHouseIdx] : null;
  const nearNpc = hud.nearNpcId ? FRIENDLY_NPCS.find((n) => n.id === hud.nearNpcId) || null : null;
  const nearProp = hud.nearPropId ? WORLD_PROP_SPAWNS.find((p) => p.id === hud.nearPropId) || null : null;
  const activeMoodSpec = CHARACTER_MOODS[characterMood];
  const acousticTag = getWeaponAcousticTag(activeWeapon);

  const renderGadgetIcon = (id: TacticalGadgetId, color: string, size: number) => {
    if (id === 'frag') return <Flame size={size} color={color} />;
    if (id === 'smoke') return <Wind size={size} color={color} />;
    if (id === 'recon') return <Radar size={size} color={color} />;
    return <Heart size={size} color={color} />;
  };

  const handleInspectMood = () => {
    SFX.click();
    pushAmbientClue({
      category: 'mood',
      categoryLabel: '角色当前心情',
      termEn: `${activeMoodSpec.en}`,
      termZh: activeMoodSpec.zh,
      phonetic: activeMoodSpec.phonetic,
      sentenceEn: activeMoodSpec.sentenceEn,
      sentenceZh: activeMoodSpec.sentenceZh,
      tip: activeMoodSpec.tip,
      accentHex: activeMoodSpec.accentHex,
    });
    speakEnglish(`${activeMoodSpec.en}. ${activeMoodSpec.sentenceEn}`, 0.92);
  };

  return (
    <div
      id="battle-royale-unit-mission-3d"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '520px',
        overflow: 'hidden',
        background: '#090D14',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* 3D WebGL Canvas Mount */}
      <div
        ref={mountRef}
        id="battle-royale-3d-canvas-host"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        onTouchStart={(e) => {
          if (!isMobile || paused) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.clientX > window.innerWidth * 0.35 && !lookTouchRef.current.active) {
              lookTouchRef.current = { active: true, id: t.identifier, lastX: t.clientX, lastY: t.clientY };
            }
          }
        }}
        onTouchMove={(e) => {
          if (!isMobile || paused || !lookTouchRef.current.active) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchRef.current.id) {
              lookDeltaRef.current.dx += t.clientX - lookTouchRef.current.lastX;
              lookDeltaRef.current.dy += t.clientY - lookTouchRef.current.lastY;
              lookTouchRef.current.lastX = t.clientX;
              lookTouchRef.current.lastY = t.clientY;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchRef.current.id) {
              lookTouchRef.current.active = false;
              lookTouchRef.current.id = -1;
            }
          }
        }}
      />

      {/* Red Damage / Blue Safe-Zone Edge Vignette */}
      {(hud.damageFlash > 0.02 || hud.outsideSafeZone) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            boxShadow: hud.damageFlash > 0.05
              ? `inset 0 0 90px rgba(239, 68, 68, ${(hud.damageFlash * 0.65).toFixed(2)})`
              : 'inset 0 0 80px rgba(56, 189, 248, 0.42)',
            zIndex: 5,
          }}
        />
      )}

      {/* Center Tactical Crosshair + Hitmarker */}
      {!paused && !hud.inVehicle && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 12,
          }}
        >
          <div style={{ position: 'relative', width: 28, height: 28 }}>
            <span style={{ position: 'absolute', left: 13, top: 2, width: 2, height: 7, background: '#f8fafc', boxShadow: '0 0 4px #000' }} />
            <span style={{ position: 'absolute', left: 13, bottom: 2, width: 2, height: 7, background: '#f8fafc', boxShadow: '0 0 4px #000' }} />
            <span style={{ position: 'absolute', top: 13, left: 2, width: 7, height: 2, background: '#f8fafc', boxShadow: '0 0 4px #000' }} />
            <span style={{ position: 'absolute', top: 13, right: 2, width: 7, height: 2, background: '#f8fafc', boxShadow: '0 0 4px #000' }} />
            <span
              style={{
                position: 'absolute',
                left: 12,
                top: 12,
                width: 4,
                height: 4,
                borderRadius: '50%',
                background: hud.hitMarker === 'head' ? '#fb7185' : hud.hitMarker === 'body' ? '#fbbf24' : '#38bdf8',
              }}
            />
          </div>
        </div>
      )}

      {/* TOP TACTICAL BAR */}
      <div
        style={{
          position: 'absolute',
          top: isMobile ? 8 : 10,
          left: isMobile ? 8 : 10,
          right: isMobile ? 8 : 176,
          zIndex: 20,
          display: 'flex',
          flexWrap: isMobile ? 'nowrap' : 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isMobile ? '5px' : '8px',
          pointerEvents: 'none',
        }}
      >
        {/* Left Mission / Bilingual Biome / Mood / Timer Status */}
        <div
          style={{
            display: 'flex',
            flexWrap: isMobile ? 'nowrap' : 'wrap',
            alignItems: 'center',
            gap: isMobile ? '4px' : '7px',
            padding: isMobile ? '5px 7px' : '6px 11px',
            borderRadius: isMobile ? '9px' : '12px',
            background: 'rgba(11, 16, 24, 0.9)',
            border: '1px solid rgba(226, 184, 107, 0.34)',
            pointerEvents: 'auto',
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: isMobile ? '2px 5px' : '2px 8px',
              borderRadius: '6px',
              background: `${activePreset.accentHex}22`,
              border: `1px solid ${activePreset.accentHex}66`,
              color: activePreset.accentHex,
              fontSize: isMobile ? '10px' : '11px',
              fontWeight: 900,
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
            }}
          >
            {!isMobile && <Compass size={11} />}
            {isMobile ? activeMap.name : `${activeMap.name} · ${mapClueSpec.en}`}
          </span>
          {!isMobile && (
            <>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#CBD5E1', whiteSpace: 'nowrap' }}>
                {activeWeather.name} · {weatherClueSpec.en}
              </span>
              <span style={{ color: 'rgba(148,163,184,0.4)' }}>|</span>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#F8FAFC', whiteSpace: 'nowrap' }}>
                {sectorTitle}
              </span>
            </>
          )}
          <span
            style={{
              padding: isMobile ? '2px 5px' : '2px 8px',
              borderRadius: '6px',
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(52, 211, 153, 0.42)',
              color: '#6EE7B7',
              fontSize: isMobile ? '10px' : '11.5px',
              fontWeight: 800,
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
            }}
          >
            {isMobile ? `房${housesClearedCount}/6` : `搜房 ${housesClearedCount}/6 · 题目 ${totalAnswered}/${totalItems}`}
          </span>
          <button
            id="btn-br-mood-pill"
            type="button"
            onClick={handleInspectMood}
            title="点击听读当前角色心情英文表达"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: isMobile ? '2px 5px' : '2px 8px',
              borderRadius: '6px',
              background: `${activeMoodSpec.accentHex}20`,
              border: `1px solid ${activeMoodSpec.accentHex}66`,
              color: activeMoodSpec.accentHex,
              fontSize: isMobile ? '10px' : '11.5px',
              fontWeight: 900,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Smile size={isMobile ? 10 : 12} />
            <span>{isMobile ? activeMoodSpec.en : `心情 ${activeMoodSpec.en} · ${activeMoodSpec.zh}`}</span>
          </button>
          {!isMobile && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '6px',
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(251, 191, 36, 0.36)',
                color: '#FDE68A',
                fontSize: '11.5px',
                fontWeight: 800,
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
              }}
            >
              <Sparkles size={11} /> 线索 {clueCount} · 物资 {hud.collectedPropsCount}/{WORLD_PROP_SPAWNS.length}
            </span>
          )}
          <span
            style={{
              padding: isMobile ? '2px 5px' : '2px 8px',
              borderRadius: '6px',
              background: remainingSec <= 300 ? 'rgba(225, 29, 72, 0.28)' : 'rgba(226, 184, 107, 0.14)',
              border: '1px solid rgba(226, 184, 107, 0.4)',
              color: '#FDE68A',
              fontSize: isMobile ? '10px' : '11.5px',
              fontWeight: 900,
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
            }}
          >
            {formatTimerShort(remainingSec)}
          </span>
        </div>

        {/* Right Quick Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '4px' : '6px', pointerEvents: 'auto', flexShrink: 0 }}>
          <button
            id="btn-br-open-grid"
            type="button"
            onClick={onOpenGridDrawer}
            style={{
              padding: isMobile ? '6px 6px' : '7px 11px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.92)',
              border: '1px solid rgba(148, 163, 184, 0.34)',
              color: '#E2E8F0',
              fontSize: isMobile ? '10px' : '12px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isMobile ? '题卡' : '题卡总览'}
          </button>
          <button
            id="btn-br-switch-paper"
            type="button"
            onClick={onSwitchToDirectPaper}
            style={{
              padding: isMobile ? '6px 6px' : '7px 11px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.92)',
              border: '1px solid rgba(56, 189, 248, 0.42)',
              color: '#7DD3FC',
              fontSize: isMobile ? '10px' : '12px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isMobile ? '答卷' : '切纯答卷'}
          </button>
          <button
            id="btn-br-extract-submit"
            type="button"
            onClick={() => actionsRef.current.extractNow()}
            style={{
              padding: isMobile ? '6px 7px' : '7px 12px',
              borderRadius: '8px',
              background: housesClearedCount >= 6 ? '#10B981' : 'rgba(226, 184, 107, 0.94)',
              border: 'none',
              color: '#090D14',
              fontSize: isMobile ? '10px' : '12px',
              fontWeight: 900,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isMobile ? '撤离' : housesClearedCount >= 6 ? '黑鹰撤离结算' : '撤离并结算'}
          </button>
          <button
            id="btn-br-close"
            type="button"
            onClick={onCloseMission}
            style={{
              padding: isMobile ? '6px 6px' : '7px 10px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.92)',
              border: '1px solid rgba(148, 163, 184, 0.3)',
              color: '#CBD5E1',
              fontSize: isMobile ? '10px' : '12px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isMobile ? '退出' : '暂存退出'}
          </button>
        </div>
      </div>

      {/* TOP-RIGHT 2D TACTICAL RADAR MINIMAP */}
      <div
        id="battle-royale-minimap"
        style={{
          position: 'absolute',
          top: isMobile ? 48 : 10,
          right: isMobile ? 8 : 10,
          width: isMobile ? 96 : 154,
          height: isMobile ? 96 : 154,
          borderRadius: isMobile ? '11px' : '14px',
          background: 'rgba(9, 14, 23, 0.9)',
          border: '1px solid rgba(56, 189, 248, 0.42)',
          overflow: 'hidden',
          zIndex: 20,
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        }}
      >
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          {/* Radar grid lines */}
          <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(148,163,184,0.16)" strokeWidth="0.6" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(148,163,184,0.16)" strokeWidth="0.6" />

          {/* Shrinking Safe Zone Ring */}
          <circle
            cx={mapCoord(SAFE_CENTER_X)}
            cy={mapCoord(SAFE_CENTER_Z)}
            r={(hud.safeRadius / 52) * 100}
            fill="rgba(56, 189, 248, 0.06)"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />

          {/* Extraction Helipad H */}
          <circle cx={mapCoord(0)} cy={mapCoord(-21.8)} r="5.5" fill="rgba(34,197,94,0.22)" stroke="#22c55e" strokeWidth="1" />
          <text x={mapCoord(0)} y={mapCoord(-21.8) + 2.2} fill="#86efac" fontSize="6" fontWeight="900" textAnchor="middle">H</text>

          {/* 6 Houses */}
          {BATTLE_ROYALE_HOUSES.map((h) => {
            const cleared = Boolean(sectionProgress[h.index]?.cleared);
            const cx = mapCoord(h.x);
            const cy = mapCoord(h.z);
            return (
              <g key={h.code}>
                <rect
                  x={cx - 5}
                  y={cy - 4.5}
                  width="10"
                  height="9"
                  rx="1.8"
                  fill={cleared ? 'rgba(16,185,129,0.34)' : 'rgba(245,158,11,0.26)'}
                  stroke={cleared ? '#34d399' : h.accentHex}
                  strokeWidth="1.1"
                />
                <text x={cx} y={cy + 2.2} fill="#f8fafc" fontSize="5.4" fontWeight="900" textAnchor="middle">
                  {h.index + 1}
                </text>
              </g>
            );
          })}

          {/* Uncollected Interactive 3D World Props (Glowing Diamonds) */}
          {hud.props.map((p) => {
            const px = mapCoord(p.x);
            const py = mapCoord(p.z);
            return (
              <polygon
                key={p.id}
                points={`${px},${py - 2.3} ${px + 2.3},${py} ${px},${py + 2.3} ${px - 2.3},${py}`}
                fill={p.accentCss}
                stroke="#090d14"
                strokeWidth="0.6"
              />
            );
          })}

          {/* 4 Friendly NPCs (Cyan Dots) */}
          {FRIENDLY_NPCS.map((n) => (
            <circle
              key={n.id}
              cx={mapCoord(n.x)}
              cy={mapCoord(n.z)}
              r="2.2"
              fill="#38bdf8"
              stroke="#0f172a"
              strokeWidth="0.6"
            />
          ))}

          {/* Drivable Vehicle Icon */}
          <rect
            x={mapCoord(hud.vehicleX) - 2.6}
            y={mapCoord(hud.vehicleZ) - 2.6}
            width="5.2"
            height="5.2"
            rx="1"
            fill="#fbbf24"
            stroke="#090d14"
            strokeWidth="0.7"
          />

          {/* Live Hostile Enemy NPCs */}
          {hud.enemies.map((e, idx) => (
            <circle
              key={idx}
              cx={mapCoord(e.x)}
              cy={mapCoord(e.z)}
              r={e.isBoss ? '3.1' : hud.reconActive ? '2.2' : '1.7'}
              fill={e.isBoss ? '#f43f5e' : e.isSniper ? '#fb923c' : '#ef4444'}
              stroke={e.isBoss ? '#fde047' : 'none'}
              strokeWidth={e.isBoss ? '0.8' : '0'}
            />
          ))}

          {/* Player Directional Arrow */}
          <g
            transform={`translate(${mapCoord(hud.playerX)}, ${mapCoord(hud.playerZ)}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}
          >
            <polygon points="0,-5 3.4,3.8 0,1.8 -3.4,3.8" fill="#ffffff" stroke="#090d14" strokeWidth="0.7" />
          </g>
        </svg>
        <div
          style={{
            position: 'absolute',
            bottom: 2,
            left: 5,
            right: 5,
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: isMobile ? '8px' : '9px',
            fontWeight: 800,
            color: '#94A3B8',
            pointerEvents: 'none',
          }}
        >
          <span>{isMobile ? '菱:物资' : '菱:物资 蓝:友军'}</span>
          <span>{Math.round(hud.safeRadius)}m</span>
        </div>
      </div>

      {/* NON-BLOCKING AMBIENT BILINGUAL LEARNING CLUE CARD */}
      <div
        id="battle-royale-radio-banner"
        style={{
          position: 'absolute',
          top: isMobile ? 48 : 58,
          left: isMobile ? 8 : 10,
          right: isMobile ? 112 : undefined,
          maxWidth: isMobile ? undefined : '460px',
          zIndex: 18,
          padding: isMobile ? '6px 9px' : '9px 13px',
          borderRadius: '11px',
          background: 'rgba(11, 16, 24, 0.88)',
          borderLeft: `3px solid ${ambientClue.accentHex}`,
          borderTop: '1px solid rgba(148, 163, 184, 0.22)',
          borderRight: '1px solid rgba(148, 163, 184, 0.22)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
          pointerEvents: 'none',
          boxShadow: '0 8px 22px rgba(0, 0, 0, 0.38)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '3px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
            <Radio size={11} color={ambientClue.accentHex} style={{ flexShrink: 0 }} />
            <span
              style={{
                fontSize: isMobile ? '9.5px' : '10.5px',
                fontWeight: 900,
                color: ambientClue.accentHex,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {ambientClue.categoryLabel}
            </span>
            {hud.outsideSafeZone && (
              <span style={{ fontSize: '9.5px', fontWeight: 900, color: '#38BDF8', flexShrink: 0 }}>
                毒圈外
              </span>
            )}
          </div>
          <button
            id="btn-br-clue-speak"
            type="button"
            onClick={() => speakEnglish(ambientClue.sentenceEn, 0.92)}
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              padding: isMobile ? '2px 5px' : '2px 7px',
              borderRadius: '6px',
              background: `${ambientClue.accentHex}22`,
              border: `1px solid ${ambientClue.accentHex}55`,
              color: '#F8FAFC',
              fontSize: isMobile ? '9.5px' : '10px',
              fontWeight: 800,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Volume2 size={10} color={ambientClue.accentHex} />
            <span>听读</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px', marginBottom: '3px' }}>
          <span
            style={{
              fontSize: isMobile ? '12px' : '14px',
              fontWeight: 900,
              fontFamily: 'var(--font-mono)',
              color: '#F8FAFC',
            }}
          >
            {ambientClue.termEn}
          </span>
          {!isMobile && ambientClue.phonetic && (
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: '#94A3B8' }}>
              {ambientClue.phonetic}
            </span>
          )}
          <span style={{ fontSize: isMobile ? '11px' : '12px', fontWeight: 800, color: '#FDE68A' }}>
            {ambientClue.termZh}
          </span>
        </div>

        <div
          style={{
            fontSize: isMobile ? '10.5px' : '12px',
            lineHeight: 1.38,
            color: '#E2E8F0',
            fontWeight: 600,
            display: '-webkit-box',
            WebkitLineClamp: isMobile ? 2 : 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {ambientClue.sentenceEn}
        </div>
        <div
          style={{
            fontSize: isMobile ? '10px' : '11px',
            lineHeight: 1.35,
            color: '#94A3B8',
            fontWeight: 600,
            marginTop: '2px',
            display: '-webkit-box',
            WebkitLineClamp: isMobile ? 1 : 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {ambientClue.sentenceZh}
        </div>
        {!isMobile && ambientClue.tip && (
          <div
            style={{
              marginTop: '5px',
              padding: '3px 7px',
              borderRadius: '6px',
              background: 'rgba(226, 184, 107, 0.1)',
              border: '1px solid rgba(226, 184, 107, 0.25)',
              fontSize: '10.5px',
              fontWeight: 700,
              color: '#FDE68A',
            }}
          >
            潜移默化线索 · {ambientClue.tip}
          </div>
        )}
      </div>

      {/* CONTEXT INTERACTION PROMPTS (NEAR HOUSE / NEAR PROP / NEAR NPC / NEAR VEHICLE) */}
      {!paused && (nearHouse || nearProp || nearNpc || hud.nearVehicle || hud.inVehicle) && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: isMobile ? 250 : 146,
            transform: 'translateX(-50%)',
            width: isMobile ? 'calc(100% - 20px)' : undefined,
            zIndex: 24,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: isMobile ? '6px' : '8px',
          }}
        >
          {nearHouse && (
            <button
              id="btn-br-breach-house"
              type="button"
              onClick={() => actionsRef.current.enterHouseDirect(nearHouse.index)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: isMobile ? '7px 12px' : '10px 18px',
                borderRadius: '10px',
                background: 'rgba(13, 18, 28, 0.95)',
                border: `2px solid ${nearHouse.accentHex}`,
                color: '#F8FAFC',
                fontSize: isMobile ? '11.5px' : '13px',
                fontWeight: 900,
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
              }}
            >
              <DoorOpen size={15} color={nearHouse.accentHex} />
              <span>
                {isMobile
                  ? `进 ${nearHouse.code} ${nearHouse.shortName}（${nearHouse.points}分）`
                  : `[E] 进入 ${nearHouse.name}（${nearHouse.phaseLabel} · ${nearHouse.points}分）`}
              </span>
            </button>
          )}

          {nearProp && !nearHouse && (
            <button
              id="btn-br-collect-prop"
              type="button"
              onClick={() => actionsRef.current.interact()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: isMobile ? '7px 11px' : '10px 16px',
                borderRadius: '10px',
                background: 'rgba(10, 20, 32, 0.95)',
                border: `1.5px solid ${nearProp.accentCss}`,
                color: '#F8FAFC',
                fontSize: isMobile ? '11.5px' : '13px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              <Package size={14} color={nearProp.accentCss} />
              <span>
                {isMobile
                  ? `拾取 ${nearProp.en} · ${nearProp.zh}`
                  : `[E] 拾取 ${nearProp.en}（${nearProp.zh} · ${nearProp.effectLabel}）`}
              </span>
            </button>
          )}

          {nearNpc && !nearHouse && !nearProp && (
            <button
              id="btn-br-talk-npc"
              type="button"
              onClick={() => actionsRef.current.interact()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: isMobile ? '7px 11px' : '10px 16px',
                borderRadius: '10px',
                background: 'rgba(10, 20, 32, 0.95)',
                border: `1.5px solid #${nearNpc.accentHex.toString(16).padStart(6, '0')}`,
                color: '#F8FAFC',
                fontSize: isMobile ? '11.5px' : '13px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              <Users size={14} color={`#${nearNpc.accentHex.toString(16).padStart(6, '0')}`} />
              <span>
                {isMobile ? `${nearNpc.name} · ${nearNpc.actionLabel}` : `[E] 与 ${nearNpc.name} 交互 · ${nearNpc.actionLabel}`}
              </span>
            </button>
          )}

          {(hud.nearVehicle || hud.inVehicle) && (
            <button
              id="btn-br-toggle-vehicle"
              type="button"
              onClick={() => actionsRef.current.toggleVehicle()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: isMobile ? '7px 11px' : '10px 16px',
                borderRadius: '10px',
                background: hud.inVehicle ? 'rgba(245, 158, 11, 0.94)' : 'rgba(15, 23, 42, 0.94)',
                border: `1.5px solid ${activeVehicle.accentHex}`,
                color: hud.inVehicle ? '#090D14' : '#FDE68A',
                fontSize: isMobile ? '11.5px' : '13px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              <Truck size={15} />
              <span>
                {hud.inVehicle
                  ? `[F] 下车 · ${hud.speedKmh} km/h`
                  : isMobile
                    ? `驾驶 ${activeVehicle.name}`
                    : `[F] 驾驶 ${activeVehicle.name} (${vehicleClueSpec.en})`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* BOTTOM 6-HOUSE EXAM PROGRESS + TACTICAL GADGETS + COMBAT VITALS */}
      <div
        style={{
          position: 'absolute',
          left: isMobile ? 8 : 10,
          right: isMobile ? 8 : 10,
          bottom: isMobile ? 8 : 10,
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? '4px' : '8px',
          pointerEvents: 'none',
        }}
      >
        {/* Mobile 4-Item Tactical Attack/Support Strip */}
        {isMobile && (
          <div
            id="battle-royale-gadgets-bar"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '4px',
              pointerEvents: 'auto',
            }}
          >
            {TACTICAL_GADGETS.map((g) => {
              const cd = hud.gadgetCooldowns[g.id];
              return (
                <button
                  key={g.id}
                  id={`btn-br-gadget-${g.id}`}
                  type="button"
                  disabled={cd > 0}
                  onClick={() => actionsRef.current.triggerGadget(g.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    padding: '5px 4px',
                    borderRadius: '8px',
                    background: cd > 0 ? 'rgba(15, 23, 42, 0.72)' : 'rgba(11, 16, 24, 0.92)',
                    border: `1px solid ${cd > 0 ? 'rgba(148,163,184,0.24)' : `${g.accentHex}88`}`,
                    color: cd > 0 ? '#64748B' : '#F8FAFC',
                    fontSize: '10px',
                    fontWeight: 800,
                    cursor: cd > 0 ? 'default' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {renderGadgetIcon(g.id, cd > 0 ? '#64748B' : g.accentHex, 11)}
                  <span>{cd > 0 ? `${cd}s` : `${g.shortZh} ${g.shortEn}`}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 6 Houses Strip */}
        <div
          id="battle-royale-houses-strip"
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(3, minmax(0, 1fr))' : 'repeat(6, minmax(0, 1fr))',
            gap: isMobile ? '4px' : '6px',
            pointerEvents: 'auto',
          }}
        >
          {BATTLE_ROYALE_HOUSES.map((h) => {
            const sp = sectionProgress[h.index];
            const cleared = Boolean(sp?.cleared);
            const answered = sp?.answered ?? 0;
            const total = sp?.total ?? 6;
            const isNear = hud.nearHouseIdx === h.index;
            return (
              <div
                key={h.code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '3px',
                  padding: isMobile ? '5px 6px' : '6px 8px',
                  borderRadius: isMobile ? '8px' : '10px',
                  background: cleared
                    ? 'rgba(6, 46, 36, 0.92)'
                    : isNear
                      ? 'rgba(30, 41, 59, 0.96)'
                      : 'rgba(11, 16, 24, 0.9)',
                  border: cleared
                    ? '1px solid rgba(52, 211, 153, 0.6)'
                    : isNear
                      ? `1.5px solid ${h.accentHex}`
                      : '1px solid rgba(148, 163, 184, 0.24)',
                }}
              >
                <button
                  id={`btn-br-house-enter-${h.index}`}
                  type="button"
                  onClick={() => actionsRef.current.enterHouseDirect(h.index)}
                  title={`进入 ${h.name} 搜刮（${h.phaseLabel}）`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <span
                      style={{
                        fontSize: isMobile ? '9.5px' : '10px',
                        fontWeight: 900,
                        fontFamily: 'var(--font-mono)',
                        color: cleared ? '#34D399' : h.accentHex,
                      }}
                    >
                      {h.code}
                    </span>
                    <span
                      style={{
                        fontSize: isMobile ? '10px' : '11px',
                        fontWeight: 800,
                        color: '#F8FAFC',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h.shortName}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: isMobile ? '9.5px' : '10px',
                      fontWeight: 700,
                      color: cleared ? '#6EE7B7' : '#94A3B8',
                      marginTop: '1px',
                    }}
                  >
                    {cleared ? `已搜刮 · ${h.points}分` : `${answered}/${total}题 · 进房`}
                  </div>
                </button>
                <button
                  id={`btn-br-house-nav-${h.index}`}
                  type="button"
                  title={`快速导航到 ${h.name} 门前`}
                  onClick={() => actionsRef.current.teleportNearHouse(h.index)}
                  style={{
                    width: isMobile ? 20 : 24,
                    height: isMobile ? 20 : 24,
                    borderRadius: '6px',
                    border: '1px solid rgba(148, 163, 184, 0.28)',
                    background: 'rgba(15, 23, 42, 0.85)',
                    color: h.accentHex,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <Navigation size={isMobile ? 10 : 12} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom Vitals + Symmetrically Centered Desktop Gadgets Hotbar + Weapon Row */}
        <div
          id="battle-royale-bottom-row"
          style={
            isMobile
              ? {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'nowrap',
                  gap: '5px',
                }
              : {
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                  alignItems: 'center',
                  gap: '10px',
                }
          }
        >
          {/* Left: HP, Armor & Active Tactical Buffs */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? '8px' : '10px',
              padding: isMobile ? '5px 8px' : '7px 12px',
              borderRadius: '9px',
              background: 'rgba(11, 16, 24, 0.92)',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              pointerEvents: 'auto',
              justifySelf: isMobile ? undefined : 'start',
              maxWidth: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Heart size={13} color="#FB7185" />
              <div style={{ width: isMobile ? 36 : 64, height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                <div style={{ width: `${hud.hp}%`, height: '100%', background: '#10B981' }} />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#F8FAFC' }}>
                {hud.hp}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Shield size={13} color="#38BDF8" />
              <div style={{ width: isMobile ? 32 : 56, height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                <div style={{ width: `${hud.armor}%`, height: '100%', background: '#38BDF8' }} />
              </div>
              <span style={{ fontSize: '11px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#7DD3FC' }}>
                {hud.armor}
              </span>
            </div>
            {!isMobile && hud.smokeCoverSec > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10.5px', fontWeight: 800, color: '#CBD5E1', whiteSpace: 'nowrap' }}>
                <Wind size={11} /> 隐蔽 {hud.smokeCoverSec}s
              </span>
            )}
            {!isMobile && hud.speedBoostSec > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10.5px', fontWeight: 800, color: '#2DD4BF', whiteSpace: 'nowrap' }}>
                <Zap size={11} /> 疾跑 {hud.speedBoostSec}s
              </span>
            )}
            {!isMobile && hud.dmgBoostSec > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10.5px', fontWeight: 800, color: '#FBBF24', whiteSpace: 'nowrap' }}>
                <Zap size={11} /> 火力+25% ({hud.dmgBoostSec}s)
              </span>
            )}
          </div>

          {/* Center (Desktop): Symmetrically Centered 4 Tactical Attack/Support Items Hotbar */}
          {!isMobile && (
            <div
              id="battle-royale-gadgets-bar"
              style={{
                justifySelf: 'center',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 8px',
                borderRadius: '11px',
                background: 'rgba(11, 16, 24, 0.9)',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                pointerEvents: 'auto',
              }}
            >
              {TACTICAL_GADGETS.map((g) => {
                const cd = hud.gadgetCooldowns[g.id];
                return (
                  <button
                    key={g.id}
                    id={`btn-br-gadget-${g.id}`}
                    type="button"
                    disabled={cd > 0}
                    onClick={() => actionsRef.current.triggerGadget(g.id)}
                    title={`[${g.keyNum}] ${g.en} · ${g.zh} — ${g.sentenceZh}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 9px',
                      borderRadius: '8px',
                      background: cd > 0 ? 'rgba(15, 23, 42, 0.72)' : `${g.accentHex}1A`,
                      border: `1px solid ${cd > 0 ? 'rgba(148, 163, 184, 0.22)' : `${g.accentHex}66`}`,
                      color: cd > 0 ? '#64748B' : '#F8FAFC',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: cd > 0 ? 'default' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '10px',
                        fontWeight: 900,
                        color: cd > 0 ? '#64748B' : g.accentHex,
                      }}
                    >
                      [{g.keyNum}]
                    </span>
                    {renderGadgetIcon(g.id, cd > 0 ? '#64748B' : g.accentHex, 12)}
                    <span>{cd > 0 ? `${cd}s` : `${g.zh} ${g.shortEn}`}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Right: Weapon + Acoustic Profile + Ammo */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? '6px' : '10px',
              padding: isMobile ? '5px 8px' : '7px 12px',
              borderRadius: '9px',
              background: 'rgba(11, 16, 24, 0.92)',
              border: '1px solid rgba(226, 184, 107, 0.34)',
              pointerEvents: 'auto',
              justifySelf: isMobile ? undefined : 'end',
              minWidth: 0,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: isMobile ? '10.5px' : '12px',
                  fontWeight: 900,
                  color: '#F8FAFC',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: isMobile ? '90px' : undefined,
                }}
              >
                {activeWeapon.name}
              </div>
              {!isMobile && (
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#E2B86B' }}>
                  声纹 · {acousticTag}
                </div>
              )}
            </div>
            <div
              style={{
                fontSize: isMobile ? '12.5px' : '16px',
                fontWeight: 900,
                fontFamily: 'var(--font-mono)',
                color: hud.reloading ? '#FBBF24' : '#F8FAFC',
                whiteSpace: 'nowrap',
              }}
            >
              {hud.reloading ? '换弹' : `${hud.ammo}/${hud.maxAmmo}`}
            </div>
            {!isMobile && (
              <button
                type="button"
                onClick={() => actionsRef.current.fire()}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  background: 'rgba(245, 158, 11, 0.2)',
                  border: '1px solid rgba(245, 158, 11, 0.55)',
                  color: '#FDE68A',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Crosshair size={12} /> 射击
              </button>
            )}
            <button
              type="button"
              onClick={() => actionsRef.current.reload()}
              style={{
                padding: isMobile ? '4px 6px' : '6px 8px',
                borderRadius: '7px',
                background: 'rgba(30, 41, 59, 0.9)',
                border: '1px solid rgba(148, 163, 184, 0.32)',
                color: '#CBD5E1',
                fontSize: '10.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <RotateCw size={11} /> R
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE VIRTUAL JOYSTICK & TOUCH FIRE PAD (Positioned cleanly above mobile gadgets & 6-house dock) */}
      {isMobile && !paused && (
        <>
          <div
            onTouchStart={(e) => {
              const t = e.changedTouches[0];
              if (!t) return;
              joyInputRef.current = {
                active: true,
                id: t.identifier,
                originX: t.clientX,
                originY: t.clientY,
                x: 0,
                y: 0,
              };
            }}
            onTouchMove={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joyInputRef.current.id) {
                  const dx = (t.clientX - joyInputRef.current.originX) / 38;
                  const dy = (t.clientY - joyInputRef.current.originY) / 38;
                  const mag = Math.hypot(dx, dy);
                  const cl = mag > 1 ? 1 / mag : 1;
                  joyInputRef.current.x = dx * cl;
                  joyInputRef.current.y = dy * cl;
                }
              }
            }}
            onTouchEnd={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyInputRef.current.id) {
                  joyInputRef.current = { active: false, id: -1, originX: 0, originY: 0, x: 0, y: 0 };
                }
              }
            }}
            style={{
              position: 'absolute',
              left: 12,
              bottom: 174,
              width: 70,
              height: 70,
              borderRadius: '50%',
              background: 'rgba(15, 23, 42, 0.56)',
              border: '2px solid rgba(148, 163, 184, 0.42)',
              zIndex: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 800,
              color: '#CBD5E1',
            }}
          >
            移动摇杆
          </div>

          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              actionsRef.current.fire();
            }}
            onClick={() => actionsRef.current.fire()}
            style={{
              position: 'absolute',
              right: 12,
              bottom: 176,
              width: 60,
              height: 60,
              borderRadius: '50%',
              background: 'rgba(245, 158, 11, 0.9)',
              border: '2px solid #FDE68A',
              color: '#090D14',
              fontSize: '12px',
              fontWeight: 900,
              zIndex: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            开火
          </button>
        </>
      )}
    </div>
  );
}

export default BattleRoyaleUnitMission3D;
