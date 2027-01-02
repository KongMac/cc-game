import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  Bomb,
  CheckCircle2,
  Cloud,
  Crosshair,
  Eye,
  Flame,
  Focus,
  Headphones,
  Heart,
  Keyboard,
  Lock,
  Package,
  Plane,
  PlaneTakeoff,
  Radar,
  Radio,
  RotateCcw,
  Shield,
  Skull,
  Syringe,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { DeltaMapId, DeltaWeatherId } from '../data/battlefieldMaps';
import {
  assignCrateSupplyTypes,
  CRATE_SUPPLY_META,
  type CampaignStageDef,
  type CrateSupplyType,
  type UnifiedTacticalTask,
} from '../data/campaignSystem';
import {
  getDeltaSkinSpec,
  type DeltaSkinSpec,
  type WeaponCharmId,
  type WeaponSprayId,
} from '../data/deltaCosmetics';
import {
  getDifficultyTuning,
  type CombatDifficultyId,
} from '../data/examTournamentEngine';
import { resolveWeaponFireProfile, TACTICAL_WEAPONS, type TacticalWeaponSpec } from '../data/gameCatalog';
import {
  STAGE_WAR_MACHINE_THEMES,
  TACTICAL_GADGETS,
  type TacticalGadgetId,
} from '../data/tacticalEcosystem';
import {
  getLoadoutCombatBonuses,
  type LoadoutCombatBonuses,
} from '../data/tacticalLoadoutEngine';
import {
  loadTechUnlocks,
  TACTICAL_TECH_SPECS,
} from '../data/tacticalTechUnlockEngine';
import type { SectorId, SkillDimension, VocabWord, WeaponSkinId, WrongBounty } from '../types/game';
import {
  bindFieldAudio,
  cleanSpokenZhMeaning,
  playListeningTrack,
  SFX,
  speakDialogue,
  speakEnglish,
  speakWordEnZh,
  stopSpeech,
} from '../utils/sound';
import { splitSyllables } from '../utils/syllables';
import {
  animateEnemy3D,
  buildEnemy3D,
  ENEMY_ARCHETYPES,
  pickEnemyArchetype,
  type Enemy3DHandle,
  type EnemyAnimState,
  type EnemyArchetypeId,
} from './enemyModels3D';
import { buildBattlefieldEnvironment3D } from './environmentBuilder3D';
import {
  animateAircraftRig,
  animateTankRig,
  buildAircraft3D,
  buildTankBoss3D,
  createEmpC4DetonationFX,
  createFragExplosionFX,
  createReconPulseFX,
  createSmokeCloudFX,
  type AircraftRig3D,
  type AircraftVariant,
  type TacticalFXHandle,
  type TankRig3D,
} from './tacticalVehicles3D';
import {
  getMpSafeBlasterInfo,
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
  type MpSafeBlasterInfo,
} from '../utils/mpCompliance';
import {
  animateWeaponCosmetics3D,
  applyLoadoutAttachmentsToWeapon,
  applyWeaponCosmetics3D,
  buildTacticalWeapon3D,
  disposeBuiltWeapon3D,
  type BuiltWeapon3D,
} from './weapons3d';
import {
  applyPBRTextureSetToMaterial,
  configurePhotorealRenderer,
  createContactShadowDisc,
  createPhotorealComposer,
  optimizeSceneMaterialsForTier,
} from './PhotorealPBR';
import {
  GLB_ASSET_REGISTRY,
  GLB_MATERIAL_SLOTS,
  mountGlbAsync,
  mountGlbSwap,
  type GlbSwapHandle,
} from './glbLoader';

function cancelWeaponGlbSwap(built: BuiltWeapon3D | null | undefined): void {
  const handle = built?.root?.userData?.__glbSwapHandle as GlbSwapHandle | undefined;
  if (handle) {
    handle.cancel();
    delete built!.root.userData.__glbSwapHandle;
  }
}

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

  const mainBody = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.105, 0.44, 3, 0.036), hullMat);
  mainBody.position.set(0, 0.01, -0.06);
  fallbackGroup.add(mainBody);

  for (const sx of [-0.062, 0.062]) {
    const wing = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.072, 0.36, 2, 0.01), ivoryMat);
    wing.position.set(sx, 0.014, -0.1);
    fallbackGroup.add(wing);

    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.34), goldTrimMat);
    goldStripe.position.set(sx * 1.14, 0.024, -0.14);
    fallbackGroup.add(goldStripe);
  }

  const upperArc = new THREE.Mesh(new RoundedBoxGeometry(0.056, 0.024, 0.44, 2, 0.01), ivoryMat);
  upperArc.position.set(0, 0.076, -0.34);
  fallbackGroup.add(upperArc);
  const lowerArc = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.026, 0.42, 2, 0.01), hullMat);
  lowerArc.position.set(0, -0.054, -0.33);
  fallbackGroup.add(lowerArc);

  const rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), goldTrimMat);
  rearCap.scale.set(0.92, 0.86, 1.1);
  rearCap.position.set(0, 0.01, 0.16);
  fallbackGroup.add(rearCap);

  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.012, -0.3);
  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), coreMat);
  crystalCore.scale.set(0.95, 0.95, 1.55);
  boltGroup.add(crystalCore);
  const crystalHalo = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), holoMat);
  crystalHalo.rotation.y = Math.PI / 2;
  boltGroup.add(crystalHalo);
  fallbackGroup.add(boltGroup);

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

  const reticleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 22), holoMat);
  reticleGlow.position.set(0, 0.132, -0.14);
  fallbackGroup.add(reticleGlow);
  const lensCenter = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), coreMat);
  lensCenter.position.set(0, 0.132, -0.14);
  fallbackGroup.add(lensCenter);

  const magGroup = new THREE.Group();
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.11, 10), coreMat);
  cell.position.set(0, -0.075, -0.04);
  cell.rotation.x = 0.2;
  magGroup.add(cell);
  fallbackGroup.add(magGroup);

  root.add(fallbackGroup);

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

export interface RoamArenaResult {
  stageKey: string;
  stageCleared: boolean;
  bossDefeated: boolean;
  cratesOpened: number;
  totalCrates: number;
  missedTaskIds: string[];
  firstTryPct: number;
  score: number;
  coinsEarned: number;
  enemiesDefeated: number;
  headshots: number;
  relics: string[];
  extractedAtPad: boolean;
  medevacFailed: boolean;
}

interface TacticalRoamArena3DProps {
  /** Active operator account id for loading 4-slot Tactical Loadout bonuses & 3D attachments */
  accountId?: string;
  weapon: TacticalWeaponSpec;
  skinId: WeaponSkinId;
  deltaSkinId?: string;
  charmId?: WeaponCharmId;
  sprayId?: WeaponSprayId;
  mapId?: DeltaMapId;
  weatherId?: DeltaWeatherId;
  combatDifficulty?: CombatDifficultyId;
  damageBonusPct: number;
  armorBonus: number;
  stageDef: CampaignStageDef;
  tasks: UnifiedTacticalTask[];
  /** Unit/selected vocabulary words spoken EN+ZH on every enemy hit during vocab sandbox practice */
  vocabPracticeWords?: VocabWord[];
  /** Explicitly enables or disables vocab hit-speech mode (defaults to stage 1-2 or vocab tasks) */
  isVocabPractice?: boolean;
  /** Unit golden grammar pattern sentences broadcast EN+ZH on enemy hit during grammar-focus stages */
  goldenPatternSentences?: Array<{
    en: string;
    zh: string;
    ruleLabel: string;
    blocks: string;
  }>;
  speechRate: number;
  gadgetStock?: Record<TacticalGadgetId, number>;
  onConsumeGadget?: (id: TacticalGadgetId) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onCompleteRoam: (result: RoamArenaResult) => void;
  onLaunchUnitMission?: (sectorId: SectorId) => void;
  onAbort: () => void;
}

const ROAM_GADGET_KEYS: Record<TacticalGadgetId, { key: string; code: string; shortLabel: string }> = {
  frag_grenade: { key: 'G', code: 'KeyG', shortLabel: '手雷' },
  smoke_grenade: { key: 'V', code: 'KeyV', shortLabel: '烟雾' },
  recon_arrow: { key: 'X', code: 'KeyX', shortLabel: '扫描' },
  combat_stim: { key: 'H', code: 'KeyH', shortLabel: '医疗' },
  emp_c4: { key: 'B', code: 'KeyB', shortLabel: '电磁C4' },
};

const DEFAULT_FALLBACK_GADGET_STOCK: Record<TacticalGadgetId, number> = {
  frag_grenade: 2,
  smoke_grenade: 1,
  recon_arrow: 1,
  combat_stim: 1,
  emp_c4: 1,
};

interface CrateData {
  id: string;
  supplyType: CrateSupplyType;
  task: UnifiedTacticalTask;
  x: number;
  z: number;
  opened: boolean;
  rewardCoins: number;
  relicName?: string;
}

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Enemy3D {
  id: number;
  name: string;
  roleBadge?: string;
  unitKind: 'infantry' | 'tank' | 'aircraft';
  archetypeId?: EnemyArchetypeId;
  aircraftVariant?: AircraftVariant;
  isBoss: boolean;
  isElite: boolean;
  root: THREE.Group;
  rigHandle?: Enemy3DHandle;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  shieldDome?: THREE.Mesh;
  shieldMesh?: THREE.Object3D;
  bodyHitbox: THREE.Object3D;
  headHitbox: THREE.Object3D;
  tankRig?: TankRig3D;
  aircraftRig?: AircraftRig3D;
  tankRecoil?: number;
  orbitCenter?: THREE.Vector3;
  orbitRadius?: number;
  orbitAltitude?: number;
  weakpointBonus?: number;
  damageMultiplier?: number;
  fireAnimTimer?: number;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  patrolRadius: number;
  speed: number;
  hp: number;
  maxHp: number;
  shieldLayers: number;
  maxShieldLayers: number;
  stunTimer: number;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  hitFlash: number;
}

interface Crate3D {
  index: number;
  root: THREE.Group;
  lidPivot: THREE.Object3D;
  beacon: THREE.Object3D;
  arRing?: THREE.Object3D;
  irLedMat?: THREE.MeshBasicMaterial;
  ringMat?: THREE.MeshBasicMaterial;
  opened: boolean;
  openAngle: number;
  x: number;
  z: number;
  supplyType: CrateSupplyType;
}

interface Tracer3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Spark3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface DiffCell {
  char: string;
  ok: boolean;
}

interface AimLockInfo {
  locked: boolean;
  isHead: boolean;
  name: string;
  roleBadge?: string;
  hpPct: number;
  isBoss: boolean;
  shieldLayers: number;
  stunned: boolean;
}

interface RoamQuizFeedback {
  ok: boolean;
  chosenIdx?: number;
  correctText?: string;
  ipa?: string;
  hint?: string;
  explanation: string;
  msg: string;
}

interface WeaponAmmoConfig {
  start: number;
  max: number;
  fireIntervalMs: number;
}

function getWeaponAmmoConfig(wp: TacticalWeaponSpec): WeaponAmmoConfig {
  const variant = wp.modelVariant || wp.id || wp.archetype;
  const sp = wp.soundProfile;
  const fireIntervalMs =
    sp === 'sonic' || variant === 'vector_pulse'
      ? 135
      : sp === 'lmg' || variant === 'lmg_belt'
        ? 145
        : sp === 'smg' || variant === 'mp5'
          ? 165
          : sp === 'excalibur' || variant === 'k437_blade'
            ? 180
            : sp === 'pistol' || variant === 'pistol_heavy'
              ? 210
              : sp === 'dragon' || variant === 'm870_dragon'
                ? 340
                : sp === 'bow' || variant === 'tactical_bow'
                  ? 330
                  : sp === 'sniper' || variant === 'awm'
                    ? 320
                    : sp === 'railgun' || variant === 'railgun'
                      ? 300
                      : sp === 'heavy' || variant === 'scarh'
                        ? 215
                        : 190;

  if (typeof wp.ammoCapacity === 'number' && wp.ammoCapacity > 0) {
    const start = Math.max(12, Math.round(wp.ammoCapacity));
    return { start, max: Math.max(start + 16, Math.round(start * 1.8)), fireIntervalMs };
  }

  switch (variant) {
    case 'vector_pulse':
      return { start: 40, max: 72, fireIntervalMs };
    case 'm870_dragon':
      return { start: 18, max: 36, fireIntervalMs };
    case 'k437_blade':
      return { start: 32, max: 64, fireIntervalMs };
    case 'mp5':
    case 'wp-mp5':
      return { start: 30, max: 60, fireIntervalMs };
    case 'hk416':
    case 'wp-iron':
      return { start: 28, max: 56, fireIntervalMs };
    case 'scarh':
    case 'wp-scar':
      return { start: 24, max: 48, fireIntervalMs };
    case 'awm':
    case 'wp-diamond':
      return { start: 18, max: 36, fireIntervalMs };
    case 'railgun':
    case 'wp-railgun':
      return { start: 20, max: 40, fireIntervalMs };
    default:
      return { start: 26, max: 52, fireIntervalMs };
  }
}

const ARENA_HALF = 26;
const EXTRACT_POS = { x: 0, z: -22.2 };

// 10 clean, unobstructed crate anchors spanning near-spawn to the North Boss courtyard!
const CRATE_ANCHORS: [number, number][] = [
  [-2.4, 14.2],
  [6.6, 11.0],
  [-11.8, 9.2],
  [12.2, 3.2],
  [-12.2, -1.8],
  [0.0, 2.2],
  [-6.8, -11.2],
  [7.2, -11.2],
  [-16.2, -15.0],
  [16.2, -15.0],
];

// Perimeter flanker drop coordinates (always filtered >= 12m away from player!)
const REINFORCEMENT_COORDS: [number, number, number][] = [
  [-20.0, 14.0, 4.0],
  [20.0, 14.0, 4.0],
  [-20.5, -1.5, 4.2],
  [20.5, -1.5, 4.2],
  [-19.5, -18.0, 4.2],
  [19.5, -18.0, 4.2],
  [-8.0, -20.5, 3.8],
  [8.0, -20.5, 3.8],
];

const RELIC_NAMES = ['黄金怀表', '量子词砖', '赤星之心', '龙焰加密芯', '绝密怀表'];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildLetterDiff(attempt: string, target: string): {
  attemptCells: DiffCell[];
  targetCells: DiffCell[];
} {
  const a = attempt.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  const maxLen = Math.max(a.length, t.length);
  const attemptCells: DiffCell[] = [];
  const targetCells: DiffCell[] = [];
  for (let i = 0; i < maxLen; i++) {
    const ac = a[i] ?? '·';
    const tc = t[i] ?? '';
    const ok = ac === tc && tc !== '';
    if (i < a.length || a.length === 0) attemptCells.push({ char: ac, ok });
    if (tc) targetCells.push({ char: tc, ok });
  }
  return { attemptCells, targetCells };
}

function makeTiles(word: string) {
  const extras = 'aeiourstnlc';
  const chars = word.toLowerCase().split('');
  const distractors = [0, 1, 2].map((i) => extras[(word.length * 3 + i * 5) % extras.length]);
  return shuffle([...chars, ...distractors]).map((ch, idx) => ({
    id: `${idx}-${ch}-${Math.random().toString(36).slice(2, 5)}`,
    ch,
    used: false,
  }));
}

export function TacticalRoamArena3D({
  accountId = 'guest',
  weapon,
  skinId,
  deltaSkinId,
  charmId,
  sprayId,
  mapId = 'zero_dam',
  weatherId = 'clear_day',
  combatDifficulty = 'hardcore',
  damageBonusPct,
  armorBonus,
  stageDef,
  tasks,
  vocabPracticeWords,
  isVocabPractice,
  goldenPatternSentences,
  speechRate,
  gadgetStock,
  onConsumeGadget,
  onRecordAnswer,
  onCompleteRoam,
  onLaunchUnitMission,
  onAbort,
}: TacticalRoamArena3DProps) {
  const mpLearning = isWeChatMpLearningMode();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const [firstFrameReady, setFirstFrameReady] = useState(false);

  const weaponSpec = useMemo(
    () => TACTICAL_WEAPONS.find((w) => w.id === weapon.id) || weapon,
    [weapon]
  );
  const skinSpec = useMemo<DeltaSkinSpec>(() => getDeltaSkinSpec(deltaSkinId || skinId), [deltaSkinId, skinId]);
  const stageTheme = useMemo(() => STAGE_WAR_MACHINE_THEMES[stageDef.stage], [stageDef.stage]);
  const diffTuning = useMemo(() => getDifficultyTuning(combatDifficulty), [combatDifficulty]);
  const loadoutBonuses = useMemo<LoadoutCombatBonuses>(
    () => getLoadoutCombatBonuses(accountId),
    [accountId]
  );
  const techUnlocks = useMemo(() => loadTechUnlocks(accountId), [accountId]);
  const canSlideLean = techUnlocks.unlocks.tactical_slide_lean.unlocked;
  const canOpticRangefinder = techUnlocks.unlocks.optic_rangefinder.unlocked;
  const hasGoldenApReload = techUnlocks.unlocks.tactical_reload_ap.unlocked;
  const maxArmor = 100 + armorBonus + loadoutBonuses.bonusArmor;

  // Build 8-10 tactical supply crates strictly from this stage's focused knowledge tasks!
  const initialCrates = useMemo<CrateData[]>(() => {
    const count = Math.min(CRATE_ANCHORS.length, Math.max(tasks.length, stageDef.crateCount));
    const supplyTypes = assignCrateSupplyTypes(count, stageDef.stage);
    return Array.from({ length: count }, (_, idx) => {
      const task = tasks[idx % tasks.length];
      const supplyType = supplyTypes[idx];
      const meta = CRATE_SUPPLY_META[supplyType];
      const [x, z] = CRATE_ANCHORS[idx % CRATE_ANCHORS.length];
      return {
        id: `crate-${stageDef.key}-${idx}`,
        supplyType,
        task,
        x,
        z,
        opened: false,
        rewardCoins: meta.rewardCoins,
        relicName: supplyType === 'mythic_vault' ? RELIC_NAMES[idx % RELIC_NAMES.length] : undefined,
      };
    });
  }, [tasks, stageDef]);

  const ammoCfg = useMemo(() => {
    const base = getWeaponAmmoConfig(weaponSpec);
    const start = Math.max(12, Math.round(base.start * diffTuning.ammoMul));
    const max = Math.max(start + 16, Math.round(base.max * diffTuning.ammoMul));
    return { start, max, fireIntervalMs: base.fireIntervalMs };
  }, [weaponSpec, diffTuning.ammoMul]);
  const [localGadgetStock, setLocalGadgetStock] = useState<Record<TacticalGadgetId, number>>(
    () => ({ ...DEFAULT_FALLBACK_GADGET_STOCK })
  );
  const effectiveGadgetStock = gadgetStock ?? localGadgetStock;

  const [crates, setCrates] = useState<CrateData[]>(initialCrates);
  const [hp, setHp] = useState(100);
  const [armor, setArmor] = useState(maxArmor);
  const [ammo, setAmmo] = useState(ammoCfg.start);
  const [ammoBoostSec, setAmmoBoostSec] = useState(0);
  const [smokeSec, setSmokeSec] = useState(0);
  const [reconSec, setReconSec] = useState(0);
  const [stimSec, setStimSec] = useState(0);
  const [gadgetCooldowns, setGadgetCooldowns] = useState<Partial<Record<TacticalGadgetId, number>>>({});
  const [aircraftAliveCount, setAircraftAliveCount] = useState(stageTheme.hasAircraft ? stageTheme.aircraftCount : 0);
  const [stageDmgBoostPct, setStageDmgBoostPct] = useState(0);
  const [reinforcementsSpawned, setReinforcementsSpawned] = useState(false);
  const [bagCoins, setBagCoins] = useState(0);
  const [relics, setRelics] = useState<string[]>([]);
  const [kills, setKills] = useState(0);
  const [headshots, setHeadshots] = useState(0);
  const [adsActive, setAdsActive] = useState(false);
  const [hitmarker, setHitmarker] = useState<'none' | 'hit' | 'headshot'>('none');
  const [damageFlash, setDamageFlash] = useState(false);
  const [dmgPopup, setDmgPopup] = useState<null | { text: string; tone: 'normal' | 'crit' | 'shield' }>(null);
  const [aimLock, setAimLock] = useState<AimLockInfo>({
    locked: false,
    isHead: false,
    name: '',
    hpPct: 0,
    isBoss: false,
    shieldLayers: 0,
    stunned: false,
  });

  // Live Boss HUD Telemetry
  const [bossHud, setBossHud] = useState({
    hp: stageDef.bossHp,
    maxHp: stageDef.bossHp,
    shieldLayers: stageDef.bossShieldLayers,
    maxShieldLayers: stageDef.bossShieldLayers,
    stunned: false,
    defeated: false,
  });

  const [callout, setCallout] = useState<null | { title: string; sub: string; tone: 'gold' | 'cyan' | 'danger' }>(
    null
  );
  const [nearbyCrateIdx, setNearbyCrateIdx] = useState<number>(-1);
  const [atExtractPad, setAtExtractPad] = useState(false);
  const [showMobileGuide, setShowMobileGuide] = useState(true);
  const [isTouchDevice] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) || 'ontouchstart' in window)
  );
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [autoFireAssist, setAutoFireAssist] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) || 'ontouchstart' in window)
  );
  const [hitReadEnabled, setHitReadEnabled] = useState(true);
  const [hitWordCallout, setHitWordCallout] = useState<null | {
    id: number;
    mode: 'vocab' | 'grammar';
    en: string;
    ipa: string;
    zh: string;
    ruleLabel?: string;
    blocks?: string;
  }>(null);

  const isGrammarPatternHitMode = useMemo(() => {
    if (!goldenPatternSentences || goldenPatternSentences.length === 0) return false;
    if (isVocabPractice === false) return true;
    if (isVocabPractice === undefined && stageDef.stage === 3) return true;
    return false;
  }, [goldenPatternSentences, isVocabPractice, stageDef.stage]);

  // Normalized hit-speech deck: golden grammar sentences on grammar-focus stages, or vocab EN+ZH deck on vocab stages
  const hitVocabDeck = useMemo(() => {
    const out: Array<{
      id: string;
      mode: 'vocab' | 'grammar';
      en: string;
      ipa: string;
      zh: string;
      ruleLabel?: string;
      blocks?: string;
    }> = [];
    const seen = new Set<string>();

    if (isGrammarPatternHitMode && goldenPatternSentences && goldenPatternSentences.length > 0) {
      goldenPatternSentences.forEach((g, idx) => {
        const en = (g.en || '').trim();
        const zh = (g.zh || '').trim();
        if (!en || !zh) return;
        const key = en.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        out.push({
          id: `gp-${idx}`,
          mode: 'grammar',
          en,
          ipa: '',
          zh,
          ruleLabel: (g.ruleLabel || '').trim(),
          blocks: (g.blocks || '').trim(),
        });
      });
      return shuffle(out);
    }

    const pushWord = (id: string, rawEn: string | undefined, rawZh: string | undefined, ipa = '') => {
      const en = (rawEn || '').trim();
      const zh = (rawZh || '').trim();
      if (!en || !zh) return;
      const key = en.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id, mode: 'vocab', en, ipa: ipa.trim(), zh });
    };
    if (vocabPracticeWords && vocabPracticeWords.length > 0) {
      for (const w of vocabPracticeWords) {
        pushWord(w.id, w.word, w.zh, w.ipa);
      }
    }
    if (out.length === 0) {
      for (const t of tasks) {
        if (t.dimension !== 'vocab') continue;
        const en = t.audioText || t.spellTarget || (t.kind === 'vocab_audio' ? t.prompt : '');
        const zhCandidate =
          t.kind === 'vocab_audio' && t.options && typeof t.answerIndex === 'number'
            ? t.options[t.answerIndex]
            : t.kind === 'vocab_silent' || t.kind === 'spell'
              ? t.prompt
              : t.explanation;
        pushWord(t.vocabId || t.id, en, zhCandidate, t.ipa || '');
      }
    }
    return shuffle(out);
  }, [isGrammarPatternHitMode, goldenPatternSentences, vocabPracticeWords, tasks]);

  const isVocabHitReadActive =
    (isGrammarPatternHitMode ||
      (isVocabPractice ??
        (stageDef.stage === 1 ||
          stageDef.stage === 2 ||
          tasks.some((t) => t.dimension === 'vocab')))) &&
    hitVocabDeck.length > 0;

  // Supply Crate Decryption Terminal State
  const [activeCrateIdx, setActiveCrateIdx] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<RoamQuizFeedback | null>(null);
  const [crateHadWrong, setCrateHadWrong] = useState(false);
  const [crateBuildSelectedIds, setCrateBuildSelectedIds] = useState<string[]>([]);
  const [crateSurgeryPickedIdx, setCrateSurgeryPickedIdx] = useState<number | null>(null);
  const [spellInput, setSpellInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [showTilePad, setShowTilePad] = useState(false);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>([]);
  const [repairAttempt, setRepairAttempt] = useState<string | null>(null);
  const [repairText, setRepairText] = useState('');
  const [repairError, setRepairError] = useState('');

  // v21 Hardcore FPS Tactical Tech State (Slide, Active Reload, Overcharge, Killfeed, Style Rank)
  const [overchargeRounds, setOverchargeRounds] = useState(0);
  const [slideCooldownSec, setSlideCooldownSec] = useState(0);
  const [activeReloadState, setActiveReloadState] = useState<null | {
    startAt: number;
    durationMs: number;
    sweetStart: number;
    sweetEnd: number;
    missed: boolean;
  }>(null);
  const [killfeed, setKillfeed] = useState<
    Array<{ id: number; text: string; tone: 'gold' | 'cyan' | 'crit' }>
  >([]);
  const [styleScore, setStyleScore] = useState(0);

  // Scoring trackers
  const [totalChecks, setTotalChecks] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [missedTaskIds, setMissedTaskIds] = useState<string[]>([]);

  const spellInputRef = useRef<HTMLInputElement | null>(null);
  const repairInputRef = useRef<HTMLInputElement | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const dmgPopupTimerRef = useRef<number | null>(null);
  const hitWordTimerRef = useRef<number | null>(null);
  const quizCloseTimerRef = useRef<number | null>(null);
  const reinforcementToastTimerRef = useRef<number | null>(null);
  const fireHoldTimerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  // Refs synced to 60FPS 3D loop (zero React re-render per frame!)
  const cratesRef = useRef<CrateData[]>(crates);
  const pausedRef = useRef(false);
  const adsRef = useRef(false);
  const autoFireAssistRef = useRef(autoFireAssist);
  const loadoutBonusesRef = useRef<LoadoutCombatBonuses>(loadoutBonuses);
  const techGatesRef = useRef({
    canSlideLean,
    canOpticRangefinder,
    hasGoldenApReload,
  });
  const lastTechLockToastRef = useRef(0);
  const overchargeRoundsRef = useRef(0);
  const activeReloadRef = useRef<null | {
    startAt: number;
    durationMs: number;
    sweetStart: number;
    sweetEnd: number;
    missed: boolean;
  }>(null);
  const activeReloadCursorRef = useRef<HTMLDivElement | null>(null);
  const crosshairElRef = useRef<HTMLDivElement | null>(null);
  const rangefinderTextRef = useRef<HTMLSpanElement | null>(null);
  const slideTimerRef = useRef(0);
  const slideDodgeTimerRef = useRef(0);
  const slideCooldownEndRef = useRef(0);
  const slideDirRef = useRef<{ x: number; z: number }>({ x: 0, z: -1 });
  const slideRollSignRef = useRef(1);
  const killfeedSeqRef = useRef(0);
  const triggerSlide3DFnRef = useRef<(() => void) | null>(null);
  const hitReadActiveRef = useRef(isVocabHitReadActive);
  const hitReadEnabledRef = useRef(hitReadEnabled);
  const speechRateRef = useRef(speechRate);
  const hitVocabDeckRef = useRef(hitVocabDeck);
  const hitWordDeckIdxRef = useRef(0);
  const hitWordSpeakingRef = useRef(false);
  const hitWordLastSpokenAtRef = useRef(0);
  const hitWordSeqRef = useRef(0);
  const pointerLockedRef = useRef(false);
  const requestPointerLockFnRef = useRef<(() => void) | null>(null);
  const waypointElRef = useRef<HTMLDivElement | null>(null);
  const waypointTextRef = useRef<HTMLSpanElement | null>(null);
  const ammoRef = useRef(ammoCfg.start);
  const maxAmmoRef = useRef(ammoCfg.max);
  const ammoBoostRef = useRef(0);
  const smokeSecRef = useRef(0);
  const reconSecRef = useRef(0);
  const stimSecRef = useRef(0);
  const gadgetStockRef = useRef<Record<TacticalGadgetId, number>>(effectiveGadgetStock);
  const gadgetCooldownsRef = useRef<Partial<Record<TacticalGadgetId, number>>>({});
  const stageDmgBoostRef = useRef(0);
  const reinforcementsTriggeredRef = useRef(false);
  const lastDryFireToastRef = useRef(0);
  const lastShieldWarnToastRef = useRef(0);
  const lastEmergencyAmmoAtRef = useRef(0);
  const weaponRef = useRef(weaponSpec);
  const skinRef = useRef<DeltaSkinSpec>(skinSpec);
  const charmRef = useRef<WeaponCharmId | undefined>(charmId);
  const sprayRef = useRef<WeaponSprayId | undefined>(sprayId);
  const builtWeaponRef = useRef<BuiltWeapon3D | null>(null);
  const dmgBonusRef = useRef(damageBonusPct);
  const maxArmorRef = useRef(maxArmor);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const fireFnRef = useRef<((clientX?: number, clientY?: number) => void) | null>(null);
  const openCrateFnRef = useRef<((idx: number) => void) | null>(null);
  const openCrateModalRef = useRef<((idx: number) => void) | null>(null);
  const breakBossShieldFnRef = useRef<((fullLayers: number, chipOnly?: boolean) => void) | null>(null);
  const spawnReinforcementsFnRef = useRef<((reason: string) => void) | null>(null);
  const executeGadget3DFnRef = useRef<((id: TacticalGadgetId) => boolean) | null>(null);
  const medevacTriggerRef = useRef<(() => void) | null>(null);
  const addLookFnRef = useRef<((dx: number, dy: number) => void) | null>(null);
  const firePointerIdRef = useRef<number | null>(null);
  const fireLastPosRef = useRef({ x: 0, y: 0 });

  const resetHitWordSpeech = useCallback((shouldStopAudio = false) => {
    hitWordSpeakingRef.current = false;
    if (hitWordTimerRef.current !== null) {
      window.clearTimeout(hitWordTimerRef.current);
      hitWordTimerRef.current = null;
    }
    setHitWordCallout(null);
    if (shouldStopAudio) {
      stopSpeech();
    }
  }, []);

  const triggerHitWordSpeech = useCallback((enemyKilled = false) => {
    if (
      !hitReadActiveRef.current ||
      !hitReadEnabledRef.current ||
      pausedRef.current ||
      finishedRef.current
    ) {
      return;
    }
    const deck = hitVocabDeckRef.current;
    if (deck.length === 0) return;

    const nextPeek = deck[hitWordDeckIdxRef.current % deck.length];
    const isGrammarMode = nextPeek?.mode === 'grammar';
    const nowMs = performance.now();
    const elapsed = nowMs - hitWordLastSpokenAtRef.current;
    const minIdleOverrideMs = isGrammarMode ? 3800 : 2200;
    const minKillOverrideMs = isGrammarMode ? 2200 : 1050;
    const canSpeak =
      !hitWordSpeakingRef.current ||
      elapsed >= minIdleOverrideMs ||
      (enemyKilled && elapsed >= minKillOverrideMs);
    if (!canSpeak) return;

    if (hitWordDeckIdxRef.current >= deck.length) {
      hitVocabDeckRef.current = shuffle(deck);
      hitWordDeckIdxRef.current = 0;
    }
    const entry = hitVocabDeckRef.current[hitWordDeckIdxRef.current++];
    if (!entry) return;

    hitWordSpeakingRef.current = true;
    hitWordLastSpokenAtRef.current = nowMs;
    const seq = ++hitWordSeqRef.current;
    const shortZh =
      entry.mode === 'grammar'
        ? entry.zh.slice(0, 22)
        : cleanSpokenZhMeaning(entry.zh) || entry.zh;

    setHitWordCallout({
      id: seq,
      mode: entry.mode,
      en: entry.en,
      ipa: entry.ipa,
      zh: shortZh,
      ruleLabel: entry.ruleLabel,
      blocks: entry.blocks,
    });
    if (hitWordTimerRef.current !== null) {
      window.clearTimeout(hitWordTimerRef.current);
    }
    hitWordTimerRef.current = window.setTimeout(() => {
      if (hitWordSeqRef.current === seq) {
        setHitWordCallout(null);
      }
      hitWordTimerRef.current = null;
    }, entry.mode === 'grammar' ? 3800 : 2600);

    const started = speakWordEnZh(entry.en, entry.zh, {
      afterShot: true,
      rate: speechRateRef.current,
      onEnd: () => {
        if (hitWordSeqRef.current === seq) {
          hitWordSpeakingRef.current = false;
        }
      },
    });
    if (!started) {
      hitWordSpeakingRef.current = false;
    }
  }, []);
  const triggerHitWordSpeechRef = useRef(triggerHitWordSpeech);

  const clearQuizCloseTimer = useCallback(() => {
    if (quizCloseTimerRef.current !== null) {
      window.clearTimeout(quizCloseTimerRef.current);
      quizCloseTimerRef.current = null;
    }
  }, []);

  const stopAutoFire = useCallback(() => {
    if (fireHoldTimerRef.current !== null) {
      window.clearInterval(fireHoldTimerRef.current);
      fireHoldTimerRef.current = null;
    }
    firePointerIdRef.current = null;
  }, []);

  const startContinuousFire = useCallback(() => {
    if (pausedRef.current || finishedRef.current) return;
    if (fireHoldTimerRef.current !== null) return;
    fireFnRef.current?.();
    const intervalMs =
      ammoBoostRef.current > 0
        ? Math.max(130, Math.round(ammoCfg.fireIntervalMs * 0.8))
        : ammoCfg.fireIntervalMs;
    fireHoldTimerRef.current = window.setInterval(() => {
      if (pausedRef.current || finishedRef.current) {
        stopAutoFire();
        return;
      }
      fireFnRef.current?.();
    }, intervalMs);
  }, [ammoCfg.fireIntervalMs, stopAutoFire]);

  const closeCrateModal = useCallback(() => {
    clearQuizCloseTimer();
    stopSpeech();
    setActiveCrateIdx(null);
    setQuizFeedback(null);
    setCrateHadWrong(false);
    setRepairAttempt(null);
    setRepairText('');
    setRepairError('');
  }, [clearQuizCloseTimer]);

  const dismissWrongQuizFeedback = useCallback(() => {
    SFX.click();
    stopSpeech();
    // Anti-memorization: reshuffle option positions on retry so child cannot blindly re-tap the same slot!
    if (activeCrateIdx !== null) {
      setCrates((prev) =>
        prev.map((c, i) => {
          if (i !== activeCrateIdx) return c;
          const opts = c.task.options;
          const ansIdx = c.task.answerIndex;
          if (!opts || opts.length < 2 || typeof ansIdx !== 'number') return c;
          const correctOpt = opts[ansIdx];
          const pairs = opts.map((text, origIdx) => ({ text, isCorrect: origIdx === ansIdx }));
          for (let j = pairs.length - 1; j > 0; j--) {
            const k = Math.floor(Math.random() * (j + 1));
            [pairs[j], pairs[k]] = [pairs[k], pairs[j]];
          }
          const nextAns = pairs.findIndex((p) => p.isCorrect);
          if (nextAns === ansIdx && pairs.length > 1) {
            const swapWith = (ansIdx + 1) % pairs.length;
            [pairs[nextAns], pairs[swapWith]] = [pairs[swapWith], pairs[nextAns]];
          }
          const finalAns = pairs.findIndex((p) => p.text === correctOpt);
          return {
            ...c,
            task: {
              ...c.task,
              options: pairs.map((p) => p.text),
              answerIndex: finalAns >= 0 ? finalAns : 0,
            },
          };
        })
      );
    }
    setQuizFeedback(null);
  }, [activeCrateIdx]);

  useEffect(() => {
    const t = window.setTimeout(() => setShowMobileGuide(false), 5200);
    return () => {
      window.clearTimeout(t);
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (dmgPopupTimerRef.current !== null) window.clearTimeout(dmgPopupTimerRef.current);
      if (hitWordTimerRef.current !== null) window.clearTimeout(hitWordTimerRef.current);
      if (reinforcementToastTimerRef.current !== null) {
        window.clearTimeout(reinforcementToastTimerRef.current);
      }
      hitWordSpeakingRef.current = false;
      clearQuizCloseTimer();
      stopAutoFire();
      stopSpeech();
    };
  }, [clearQuizCloseTimer, stopAutoFire]);

  // Global window-level multi-touch tracking for Joystick + Hold-Fire-Drag-to-Aim (zero iOS/WeChat capture drops!)
  useEffect(() => {
    const applyJoy = (clientX: number, clientY: number) => {
      const maxR = 34;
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
    const onWinMove = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) {
        applyJoy(e.clientX, e.clientY);
      } else if (firePointerIdRef.current === e.pointerId) {
        const dx = e.clientX - fireLastPosRef.current.x;
        const dy = e.clientY - fireLastPosRef.current.y;
        fireLastPosRef.current = { x: e.clientX, y: e.clientY };
        addLookFnRef.current?.(dx, dy);
      }
    };
    const onWinUp = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) {
        joyPointerIdRef.current = null;
        joyVecRef.current = { x: 0, y: 0 };
        if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
      }
      if (firePointerIdRef.current === e.pointerId) {
        stopAutoFire();
      }
    };
    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUp, { passive: true });
    window.addEventListener('pointercancel', onWinUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [stopAutoFire]);

  // Unified 1Hz tactical buff & gadget cooldown ticker (pauses cleanly when crate quiz modal is open!)
  const anyBuffOrCdActive =
    ammoBoostSec > 0 ||
    smokeSec > 0 ||
    reconSec > 0 ||
    stimSec > 0 ||
    Object.values(gadgetCooldowns).some((v) => (v || 0) > 0);

  useEffect(() => {
    if (!anyBuffOrCdActive) return;
    const id = window.setInterval(() => {
      if (pausedRef.current || finishedRef.current) return;
      if (ammoBoostRef.current > 0) {
        const next = Math.max(0, ammoBoostRef.current - 1);
        ammoBoostRef.current = next;
        setAmmoBoostSec(next);
      }
      if (smokeSecRef.current > 0) {
        const next = Math.max(0, smokeSecRef.current - 1);
        smokeSecRef.current = next;
        setSmokeSec(next);
      }
      if (reconSecRef.current > 0) {
        const next = Math.max(0, reconSecRef.current - 1);
        reconSecRef.current = next;
        setReconSec(next);
      }
      if (stimSecRef.current > 0) {
        const next = Math.max(0, stimSecRef.current - 1);
        stimSecRef.current = next;
        setStimSec(next);
      }
      setGadgetCooldowns((prev) => {
        let changed = false;
        const next: Partial<Record<TacticalGadgetId, number>> = {};
        for (const [k, v] of Object.entries(prev) as [TacticalGadgetId, number][]) {
          if (v > 1) {
            next[k] = v - 1;
            changed = true;
          } else if (v > 0) {
            changed = true;
          }
        }
        gadgetCooldownsRef.current = next;
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [anyBuffOrCdActive]);

  useEffect(() => {
    ammoBoostRef.current = ammoBoostSec;
  }, [ammoBoostSec]);

  useEffect(() => {
    gadgetStockRef.current = effectiveGadgetStock;
  }, [effectiveGadgetStock]);

  useEffect(() => {
    cratesRef.current = crates;
  }, [crates]);

  useEffect(() => {
    autoFireAssistRef.current = autoFireAssist;
  }, [autoFireAssist]);

  useEffect(() => {
    loadoutBonusesRef.current = loadoutBonuses;
    maxArmorRef.current = maxArmor;
    techGatesRef.current = {
      canSlideLean,
      canOpticRangefinder,
      hasGoldenApReload,
    };
  }, [loadoutBonuses, maxArmor, canSlideLean, canOpticRangefinder, hasGoldenApReload]);

  useEffect(() => {
    hitReadActiveRef.current = isVocabHitReadActive;
    hitReadEnabledRef.current = hitReadEnabled;
    speechRateRef.current = speechRate;
    hitVocabDeckRef.current = hitVocabDeck;
    triggerHitWordSpeechRef.current = triggerHitWordSpeech;
  }, [isVocabHitReadActive, hitReadEnabled, speechRate, hitVocabDeck, triggerHitWordSpeech]);

  const pushKillfeed = useCallback((text: string, tone: 'gold' | 'cyan' | 'crit' = 'cyan') => {
    const clean = sanitizeTacticalCopyForMp(text);
    const id = ++killfeedSeqRef.current;
    setKillfeed((prev) => [...prev.slice(-2), { id, text: clean, tone }]);
    window.setTimeout(() => {
      setKillfeed((prev) => prev.filter((item) => item.id !== id));
    }, 3500);
  }, []);

  const addStylePoints = useCallback((pts: number) => {
    if (pts <= 0) return;
    setStyleScore((prev) => Math.min(340, prev + pts));
  }, []);

  // Gentle style score decay & slide cooldown ticker (lightweight 250ms tick only while active)
  useEffect(() => {
    if (styleScore <= 0 && slideCooldownSec <= 0) return;
    const id = window.setInterval(() => {
      if (pausedRef.current || finishedRef.current) return;
      setStyleScore((prev) => (prev > 0 ? Math.max(0, prev - 3) : 0));
      const cdMs = slideCooldownEndRef.current - performance.now();
      setSlideCooldownSec(cdMs > 0 ? Math.ceil(cdMs / 100) / 10 : 0);
    }, 250);
    return () => window.clearInterval(id);
  }, [styleScore, slideCooldownSec]);

  useEffect(() => {
    if (!pauseMenuOpen && activeCrateIdx === null) return bindFieldAudio(mapId, weatherId);
  }, [mapId, weatherId, pauseMenuOpen, activeCrateIdx]);

  useEffect(() => {
    const isPaused = activeCrateIdx !== null || pauseMenuOpen;
    pausedRef.current = isPaused;
    if (isPaused) {
      stopAutoFire();
      activeReloadRef.current = null;
      hitWordSpeakingRef.current = false;
      if (pauseMenuOpen) {
        stopSpeech();
      }
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    }
  }, [activeCrateIdx, pauseMenuOpen, stopAutoFire]);

  useEffect(() => {
    adsRef.current = adsActive;
  }, [adsActive]);

  useEffect(() => {
    weaponRef.current = weaponSpec;
  }, [weaponSpec]);

  useEffect(() => {
    skinRef.current = skinSpec;
    charmRef.current = charmId;
    sprayRef.current = sprayId;
    if (builtWeaponRef.current) {
      applyWeaponCosmetics3D(builtWeaponRef.current, {
        skinSpec,
        charmId,
        sprayId,
      });
    }
  }, [skinSpec, charmId, sprayId]);

  useEffect(() => {
    dmgBonusRef.current = damageBonusPct;
  }, [damageBonusPct]);

  useEffect(() => {
    maxArmorRef.current = maxArmor;
  }, [maxArmor]);

  useEffect(() => {
    maxAmmoRef.current = ammoCfg.max;
  }, [ammoCfg.max]);

  const addAmmo = useCallback((delta: number, fillMax = false) => {
    const cap = maxAmmoRef.current;
    const next = fillMax ? cap : Math.min(cap, Math.max(0, ammoRef.current + delta));
    ammoRef.current = next;
    setAmmo(next);
    return next;
  }, []);

  const showToast = useCallback(
    (title: string, sub: string, tone: 'gold' | 'cyan' | 'danger' = 'gold', ms = 1750) => {
      setCallout({
        title: sanitizeTacticalCopyForMp(title),
        sub: sanitizeTacticalCopyForMp(sub),
        tone,
      });
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = window.setTimeout(() => setCallout(null), ms);
    },
    []
  );

  const flashDmgPopup = useCallback((text: string, tone: 'normal' | 'crit' | 'shield' = 'normal') => {
    setDmgPopup({ text: sanitizeTacticalCopyForMp(text), tone });
    if (dmgPopupTimerRef.current) window.clearTimeout(dmgPopupTimerRef.current);
    dmgPopupTimerRef.current = window.setTimeout(() => setDmgPopup(null), 580);
  }, []);

  const triggerActiveReload = useCallback(() => {
    if (pausedRef.current || finishedRef.current) return;
    const nowMs = performance.now();
    const cur = activeReloadRef.current;

    // Step 2: Second press during active reload sweep — check champagne-gold Sweet Spot!
    if (cur) {
      if (cur.missed) return;
      const progress = Math.min(1, Math.max(0, (nowMs - cur.startAt) / cur.durationMs));
      if (progress >= cur.sweetStart && progress <= cur.sweetEnd) {
        activeReloadRef.current = null;
        setActiveReloadState(null);
        SFX.activeReloadSuccess();
        const refill = Math.max(8, Math.round(ammoCfg.max * 0.45));
        addAmmo(refill);
        overchargeRoundsRef.current = 12;
        setOverchargeRounds(12);
        const hasGoldenAp = techGatesRef.current.hasGoldenApReload;
        addStylePoints(hasGoldenAp ? 52 : 42);
        pushKillfeed(
          mpLearning
            ? hasGoldenAp
              ? '完美星能充能 · 超频金晶 +60%'
              : '完美星能充能 · 超频脉冲 +35%'
            : hasGoldenAp
              ? '完美主动换弹 · 穿甲金弹 +60%'
              : '完美主动换弹 · 超频穿甲弹 +35%',
          'gold'
        );
        flashDmgPopup(
          mpLearning
            ? hasGoldenAp
              ? '超频金晶 +60%!'
              : '超频充能 +35%!'
            : hasGoldenAp
              ? '穿甲金弹 +60%!'
              : '完美换弹 · 超频穿甲 +35%!',
          'crit'
        );
      } else {
        const missedState = { ...cur, missed: true };
        activeReloadRef.current = missedState;
        setActiveReloadState(missedState);
        SFX.ricochet();
      }
      return;
    }

    // Step 1: Start Active Reload sweep whenever magazine is below max (widened by Grammar Barrel!)
    if (ammoRef.current >= ammoCfg.max && overchargeRoundsRef.current >= 10) {
      return;
    }
    stopAutoFire();
    SFX.reloadWeapon();
    const boost = loadoutBonusesRef.current.activeReloadWindowBoost || 0;
    const baseHalf = 0.095 * (1 + boost);
    const center = 0.56;
    const nextState = {
      startAt: nowMs,
      durationMs: 1350,
      sweetStart: Math.max(0.28, center - baseHalf),
      sweetEnd: Math.min(0.84, center + baseHalf),
      missed: false,
    };
    activeReloadRef.current = nextState;
    setActiveReloadState(nextState);
  }, [addAmmo, addStylePoints, ammoCfg.max, flashDmgPopup, mpLearning, pushKillfeed, stopAutoFire]);

  const triggerTacticalSlide = useCallback(() => {
    if (pausedRef.current || finishedRef.current) return;
    if (!techGatesRef.current.canSlideLean) {
      SFX.ammoEmpty();
      const spec = TACTICAL_TECH_SPECS.tactical_slide_lean;
      showToast(
        `「${mpLearning ? spec.mpName : spec.name}」待解锁`,
        '完成 1 次语法构装任务即可永久装备！',
        'gold',
        2400
      );
      return;
    }
    const nowMs = performance.now();
    if (nowMs < slideCooldownEndRef.current || slideTimerRef.current > 0) return;
    triggerSlide3DFnRef.current?.();
  }, [mpLearning, showToast]);

  const triggerGadget = useCallback(
    (id: TacticalGadgetId) => {
      if (pausedRef.current || finishedRef.current) return;
      const spec = TACTICAL_GADGETS.find((g) => g.id === id);
      const count = gadgetStockRef.current[id] || 0;
      if (count <= 0) {
        SFX.ammoEmpty();
        showToast(
          `${spec?.name || '该道具'}已耗尽！`,
          '该道具已耗尽！回大厅点「战术补给舱」完成 3 步前哨任务即可满载补给！',
          'danger',
          2400
        );
        return;
      }
      const cdLeft = gadgetCooldownsRef.current[id] || 0;
      if (cdLeft > 0) {
        showToast(`${spec?.name || '道具'}冷却中`, `剩余 ${cdLeft} 秒即可再次部署`, 'cyan', 1100);
        return;
      }
      const fired = executeGadget3DFnRef.current?.(id);
      if (!fired) return;

      if (onConsumeGadget) {
        onConsumeGadget(id);
      } else {
        setLocalGadgetStock((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) - 1) }));
      }
      // Short tactile cooldown (Listening Radar loadout reduces recon_arrow cooldown!)
      const rawCd = id === 'frag_grenade' ? 3 : id === 'emp_c4' ? 5 : 4;
      const shortCd =
        id === 'recon_arrow'
          ? Math.max(2, Math.round(rawCd * (loadoutBonusesRef.current.scanCooldownMult || 1)))
          : rawCd;
      setGadgetCooldowns((prev) => {
        const next = { ...prev, [id]: shortCd };
        gadgetCooldownsRef.current = next;
        return next;
      });
    },
    [onConsumeGadget, showToast]
  );

  const openedCount = useMemo(() => crates.filter((c) => c.opened).length, [crates]);
  const minCratesRequired = Math.min(crates.length, stageDef.minCratesToExtract || 4);
  const activeCrate = activeCrateIdx !== null ? crates[activeCrateIdx] : null;
  // Extraction strictly requires BOTH defeating the Boss AND cracking the mandatory crate quota!
  const canExtract = bossHud.defeated && openedCount >= minCratesRequired;

  const triggerExtraction = useCallback(
    (extractedAtPad: boolean, medevacFailed = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearQuizCloseTimer();
      stopAutoFire();
      resetHitWordSpeech(true);

      const pct = totalChecks > 0 ? Math.round((firstTryHits / totalChecks) * 100) : 100;
      const bossBonus = bossHud.defeated ? 1200 + stageDef.stage * 350 : 0;
      const padBonus = extractedAtPad && !medevacFailed ? 500 : 0;
      const finalCoins = medevacFailed ? Math.round(bagCoins * 0.45) : bagCoins + bossBonus + padBonus;
      const score = Math.round(
        openedCount * 260 + kills * 120 + headshots * 90 + (bossHud.defeated ? 1400 : 0) + pct * 8
      );
      const stageCleared = !medevacFailed && bossHud.defeated && openedCount >= minCratesRequired;

      if (medevacFailed) SFX.damage();
      else SFX.extractSuccess();

      onCompleteRoam({
        stageKey: stageDef.key,
        stageCleared,
        bossDefeated: bossHud.defeated,
        cratesOpened: openedCount,
        totalCrates: crates.length,
        missedTaskIds,
        firstTryPct: pct,
        score,
        coinsEarned: finalCoins,
        enemiesDefeated: kills,
        headshots,
        relics,
        extractedAtPad,
        medevacFailed,
      });
    },
    [
      clearQuizCloseTimer,
      stopAutoFire,
      resetHitWordSpeech,
      totalChecks,
      firstTryHits,
      bossHud.defeated,
      stageDef.stage,
      stageDef.key,
      bagCoins,
      openedCount,
      minCratesRequired,
      kills,
      headshots,
      crates.length,
      onCompleteRoam,
      missedTaskIds,
      relics,
    ]
  );

  useEffect(() => {
    medevacTriggerRef.current = () => triggerExtraction(false, true);
  }, [triggerExtraction]);

  const launchUnitFullMission = useCallback(() => {
    SFX.click();
    stopAutoFire();
    resetHitWordSpeech(true);
    if (onLaunchUnitMission) {
      onLaunchUnitMission(stageDef.sector);
    } else {
      window.dispatchEvent(
        new CustomEvent('apex-open-unit-mission', { detail: { sectorId: stageDef.sector } })
      );
    }
    onAbort();
  }, [onAbort, onLaunchUnitMission, resetHitWordSpeech, stageDef.sector, stopAutoFire]);

  const openCrateModal = useCallback(
    (idx: number) => {
      const crate = cratesRef.current[idx];
      if (!crate || crate.opened) return;
      clearQuizCloseTimer();
      SFX.click();
      stopAutoFire();
      activeReloadRef.current = null;
      setActiveReloadState(null);
      resetHitWordSpeech(true);
      setActiveCrateIdx(idx);
      setQuizFeedback(null);
      setCrateHadWrong(false);
      setCrateBuildSelectedIds([]);
      setCrateSurgeryPickedIdx(null);
      setSpellInput('');
      setHintLevel(0);
      setRepairAttempt(null);
      setRepairText('');
      setRepairError('');

      const isTouchMobile =
        typeof window !== 'undefined' &&
        (window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches);

      const task = crate.task;
      if (task.crateInteractiveType === 'signal_catcher' && task.signalDrill) {
        setShowTilePad(false);
        playListeningTrack(task.signalDrill.id, task.signalDrill.dialogueTurns, {
          rate: speechRate,
        });
      } else if (
        task.crateInteractiveType === 'sentence_build' ||
        task.crateInteractiveType === 'sentence_surgery'
      ) {
        setShowTilePad(false);
      } else if (task.kind === 'spell' && task.spellTarget) {
        setTiles(makeTiles(task.spellTarget));
        setShowTilePad(isTouchMobile);
        if (!isTouchMobile) {
          window.setTimeout(() => spellInputRef.current?.focus(), 70);
        }
      } else {
        setShowTilePad(false);
        // STRICT ANTI-SPOILER AUDIO RULE:
        // - vocab_audio (en->zh): speak English aloud!
        // - listening: play English radio dispatch!
        // - vocab_silent (zh->en), grammar, cloze, reading, spell: 100% SILENT before answering!
        if (!task.silentBeforeAnswer) {
          if (task.kind === 'listening' && task.dialogueTurns && task.dialogueTurns.length > 0) {
            speakDialogue(task.dialogueTurns, { rate: speechRate });
          } else if (task.audioText) {
            speakEnglish(task.audioText, speechRate);
          }
        }
      }
    },
    [clearQuizCloseTimer, resetHitWordSpeech, speechRate, stopAutoFire]
  );

  useEffect(() => {
    openCrateModalRef.current = openCrateModal;
  }, [openCrateModal]);

  // Unlock supply crate & apply real combat gear/ammo/heal/Boss shield break!
  const unlockActiveCrate = useCallback(
    (crateIdx: number, crate: CrateData, wasFirstTry: boolean) => {
      const mul = 1 + weapon.coinBonusPct / 100;
      const gained = Math.round(crate.rewardCoins * mul);
      const nextOpenedCount = cratesRef.current.filter((c, i) => c.opened || i === crateIdx).length;
      setCrates((prev) => prev.map((c, i) => (i === crateIdx ? { ...c, opened: true } : c)));
      openCrateFnRef.current?.(crateIdx);
      setBagCoins((c) => c + gained);
      if (crate.relicName) {
        setRelics((prev) => (prev.includes(crate.relicName!) ? prev : [...prev, crate.relicName!]));
      }

      let supplyToastTitle = `${CRATE_SUPPLY_META[crate.supplyType].name}已解锁!`;
      let supplyToastSub = `+${gained} 星盾币`;

      if (crate.supplyType === 'medkit') {
        setHp((h) => Math.min(100, h + 50));
        setArmor((a) => Math.min(maxArmorRef.current, a + 50));
        addAmmo(10);
        supplyToastTitle = '生命与护甲紧急补给!';
        supplyToastSub = `+50 生命 · +50 护甲 · +10 弹药 · +${gained} 币`;
      } else if (crate.supplyType === 'ammo') {
        addAmmo(28);
        setAmmoBoostSec(18);
        setArmor((a) => Math.min(maxArmorRef.current, a + 25));
        supplyToastTitle = '穿甲弹药补给 + 过载激活!';
        supplyToastSub = `+28 弹药 · 18秒 +55% 伤害 · +25 护甲`;
      } else if (crate.supplyType === 'shield_breaker') {
        breakBossShieldFnRef.current?.(1, false);
        addAmmo(16);
        setArmor((a) => Math.min(maxArmorRef.current, a + 25));
        supplyToastTitle = '电磁干扰引爆 · BOSS 破盾!';
        supplyToastSub = `炸毁 BOSS 1层护盾 · 虚弱 8秒(2.2×伤害) · +16 弹药`;
      } else if (crate.supplyType === 'mythic_vault') {
        setHp(100);
        setArmor(maxArmorRef.current);
        addAmmo(0, true);
        setAmmoBoostSec(20);
        stageDmgBoostRef.current += 15;
        setStageDmgBoostPct(stageDmgBoostRef.current);
        breakBossShieldFnRef.current?.(1, false);
        supplyToastTitle = `绝密大红入包 · ${crate.relicName || '绝密金箱'}!`;
        supplyToastSub = `满血满甲满弹 + 永久火力+15% + 破 BOSS 1层护盾！`;
      } else {
        addAmmo(18);
        stageDmgBoostRef.current += 15;
        setStageDmgBoostPct(stageDmgBoostRef.current);
        setArmor((a) => Math.min(maxArmorRef.current, a + 25));
        breakBossShieldFnRef.current?.(0, true);
        supplyToastTitle = '军械补给芯片 · 火力永久升级!';
        supplyToastSub = `+18 弹药 · 本局伤害 +15% · +25 护甲 · 削弱 BOSS 护盾`;
      }

      SFX.craft();
      SFX.extractSuccess();
      onRecordAnswer({
        dimension: crate.task.dimension,
        correct: wasFirstTry,
        vocabId: crate.task.vocabId,
        vocabMode: crate.task.kind === 'spell' ? 'spelling' : 'recognition',
        coinsBonus: gained,
      });

      showToast(
        supplyToastTitle,
        supplyToastSub,
        crate.supplyType === 'shield_breaker' || crate.supplyType === 'mythic_vault' ? 'gold' : 'cyan',
        2400
      );

      // Mid-stage reinforcement wave once halfway through required crates (never spawns twice)
      const halfwayCrates = Math.max(2, Math.floor(minCratesRequired / 2));
      if (nextOpenedCount >= halfwayCrates && !reinforcementsTriggeredRef.current) {
        spawnReinforcementsFnRef.current?.(`已破解 ${nextOpenedCount} 个宝箱`);
      }
    },
    [addAmmo, minCratesRequired, onRecordAnswer, showToast, weapon.coinBonusPct]
  );

  const handleOptionAnswer = (optIdx: number) => {
    if (activeCrateIdx === null || !activeCrate || quizFeedback) return;
    stopSpeech();
    const task = activeCrate.task;
    const ok = optIdx === task.answerIndex;
    const correctText = task.options?.[task.answerIndex ?? 0] || task.spellTarget || '';
    const extraHint = task.hint && !task.explanation.includes(task.hint) ? task.hint : undefined;
    setTotalChecks((c) => c + 1);

    if (ok) {
      const wasFirstTry = !crateHadWrong;
      if (wasFirstTry) {
        setFirstTryHits((h) => h + 1);
      }
      // Speak English AFTER answering silent zh->en!
      if (task.kind === 'vocab_silent' && task.audioText) {
        speakEnglish(task.audioText, speechRate);
      }
      setQuizFeedback({
        ok: true,
        chosenIdx: optIdx,
        correctText,
        ipa: task.ipa,
        explanation: task.explanation,
        msg: `解码成功！${task.explanation}`,
      });
      addStylePoints(32);
      unlockActiveCrate(activeCrateIdx, activeCrate, wasFirstTry);
      clearQuizCloseTimer();
      quizCloseTimerRef.current = window.setTimeout(() => {
        closeCrateModal();
      }, 950);
    } else {
      SFX.ricochet();
      setCrateHadWrong(true);
      setMissedTaskIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      if (task.audioText && task.crateInteractiveType !== 'signal_catcher') {
        speakEnglish(task.audioText, Math.min(0.75, speechRate));
      }
      onRecordAnswer({
        dimension: task.dimension,
        correct: false,
        vocabId: task.vocabId,
        vocabMode: 'recognition',
        wrongBounty: {
          sourceType: task.dimension === 'writing' ? 'grammar' : task.dimension,
          sector: stageDef.sector,
          prompt: task.passageExcerpt ? `${task.passageExcerpt} — ${task.prompt}` : task.prompt,
          correctAnswer: correctText,
          userAnswer: task.options?.[optIdx] || '',
          ruleOrTip: task.explanation,
          options: task.options,
          rewardCoins: 1800,
        },
      });
      // NEVER auto-dismiss wrong-answer feedback! Keep enemies safely paused until student clicks confirm!
      setQuizFeedback({
        ok: false,
        chosenIdx: optIdx,
        correctText,
        ipa: task.ipa,
        hint: extraHint,
        explanation: task.explanation,
        msg: `弹道偏差 · 战术校准 · 正确答案：${correctText}`,
      });
    }
  };

  const handleSentenceBuildSubmit = () => {
    if (activeCrateIdx === null || !activeCrate || quizFeedback) return;
    const sb = activeCrate.task.sentenceBuild;
    if (!sb) return;
    const selectedTexts = crateBuildSelectedIds
      .map((id) => sb.shuffledPool.find((c) => c.id === id)?.text || '')
      .filter(Boolean);
    const hasTrap = crateBuildSelectedIds.some(
      (id) => sb.shuffledPool.find((c) => c.id === id)?.isTrap
    );
    const ok =
      !hasTrap &&
      selectedTexts.length === sb.correctChunks.length &&
      selectedTexts.every((t, i) => t === sb.correctChunks[i]);
    setTotalChecks((c) => c + 1);

    if (ok) {
      const wasFirstTry = !crateHadWrong;
      if (wasFirstTry) setFirstTryHits((h) => h + 1);
      speakEnglish(sb.targetSentence, speechRate);
      setQuizFeedback({
        ok: true,
        correctText: sb.targetSentence,
        explanation: sb.explanation,
        msg: `拼句破盾成功！${sb.explanation}`,
      });
      addStylePoints(48);
      pushKillfeed(`词块拼句解码 · ${sb.ruleLabel}`, 'gold');
      unlockActiveCrate(activeCrateIdx, activeCrate, wasFirstTry);
      clearQuizCloseTimer();
      quizCloseTimerRef.current = window.setTimeout(() => {
        closeCrateModal();
      }, 1050);
    } else {
      SFX.ricochet();
      setCrateHadWrong(true);
      setMissedTaskIds((prev) =>
        prev.includes(activeCrate.task.id) ? prev : [...prev, activeCrate.task.id]
      );
      onRecordAnswer({
        dimension: 'grammar',
        correct: false,
        wrongBounty: {
          sourceType: 'grammar',
          sector: stageDef.sector,
          prompt: `词块拼句：${sb.zhCue}`,
          correctAnswer: sb.targetSentence,
          userAnswer: selectedTexts.join(' '),
          ruleOrTip: `${sb.trapReason} · ${sb.explanation}`,
          rewardCoins: 2000,
        },
      });
      setCrateBuildSelectedIds([]);
      setQuizFeedback({
        ok: false,
        correctText: sb.targetSentence,
        hint: hasTrap ? `小心陷阱词块「${sb.trapChunk}」：${sb.trapReason}` : sb.trapReason,
        explanation: sb.explanation,
        msg: `语序偏差 · 正确整句：${sb.targetSentence}`,
      });
    }
  };

  const handleSentenceSurgeryFix = (fixIdx: number) => {
    if (activeCrateIdx === null || !activeCrate || quizFeedback) return;
    const ss = activeCrate.task.sentenceSurgery;
    if (!ss || crateSurgeryPickedIdx !== ss.bugIndex) return;
    const ok = fixIdx === ss.correctFixIndex;
    setTotalChecks((c) => c + 1);

    if (ok) {
      const wasFirstTry = !crateHadWrong;
      if (wasFirstTry) setFirstTryHits((h) => h + 1);
      speakEnglish(ss.fixedSentence, speechRate);
      setQuizFeedback({
        ok: true,
        correctText: ss.fixedSentence,
        explanation: ss.explanation,
        msg: `病句手术成功！${ss.explanation}`,
      });
      addStylePoints(48);
      pushKillfeed(`病句排雷解码 · ${ss.ruleLabel}`, 'gold');
      unlockActiveCrate(activeCrateIdx, activeCrate, wasFirstTry);
      clearQuizCloseTimer();
      quizCloseTimerRef.current = window.setTimeout(() => {
        closeCrateModal();
      }, 1050);
    } else {
      SFX.ricochet();
      setCrateHadWrong(true);
      setMissedTaskIds((prev) =>
        prev.includes(activeCrate.task.id) ? prev : [...prev, activeCrate.task.id]
      );
      onRecordAnswer({
        dimension: 'grammar',
        correct: false,
        wrongBounty: {
          sourceType: 'grammar',
          sector: stageDef.sector,
          prompt: `病句排雷：${ss.tokens.map((tk) => tk.text).join(' ')}`,
          correctAnswer: ss.fixedSentence,
          userAnswer: ss.fixChoices[fixIdx] || '',
          ruleOrTip: ss.explanation,
          rewardCoins: 2000,
        },
      });
      setQuizFeedback({
        ok: false,
        correctText: `${ss.bugText} → ${ss.fixChoices[ss.correctFixIndex]}`,
        explanation: ss.explanation,
        msg: `修复偏差 · 应将「${ss.bugText}」改为「${ss.fixChoices[ss.correctFixIndex]}」`,
      });
    }
  };

  const handleSpellCrateSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeCrateIdx === null || !activeCrate || quizFeedback || repairAttempt) return;
    const task = activeCrate.task;
    const target = (task.spellTarget || '').trim();
    const clean = spellInput.trim().toLowerCase();
    if (!clean || !target) return;

    const accepted = task.acceptedAnswers?.map((x) => x.toLowerCase()) || [target.toLowerCase()];
    const ok = accepted.includes(clean);
    setTotalChecks((c) => c + 1);

    if (ok) {
      setFirstTryHits((h) => h + 1);
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      setQuizFeedback({
        ok: true,
        correctText: target,
        ipa: task.ipa,
        explanation: task.explanation,
        msg: `主库解锁！${task.explanation}`,
      });
      unlockActiveCrate(activeCrateIdx, activeCrate, true);
      clearQuizCloseTimer();
      quizCloseTimerRef.current = window.setTimeout(() => {
        closeCrateModal();
      }, 980);
    } else {
      SFX.ricochet();
      setCrateHadWrong(true);
      setMissedTaskIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      if (task.audioText) speakEnglish(task.audioText, Math.min(0.75, speechRate));
      setRepairAttempt(clean);
      setRepairText('');
      setRepairError('');
      const isTouchMobile =
        typeof window !== 'undefined' &&
        (window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches);
      if (!isTouchMobile) {
        window.setTimeout(() => repairInputRef.current?.focus(), 60);
      }
      onRecordAnswer({
        dimension: task.dimension,
        correct: false,
        vocabId: task.vocabId,
        vocabMode: 'spelling',
        wrongBounty: {
          sourceType: task.dimension === 'writing' ? 'grammar' : task.dimension,
          sector: stageDef.sector,
          prompt: `${task.codename}：${task.prompt}`,
          correctAnswer: target,
          userAnswer: clean,
          ruleOrTip: task.explanation,
          rewardCoins: 2400,
        },
      });
    }
  };

  const handleRepairCrateSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeCrateIdx === null || !activeCrate || !repairAttempt) return;
    const target = (activeCrate.task.spellTarget || '').trim();
    const accepted = activeCrate.task.acceptedAnswers?.map((x) => x.toLowerCase()) || [target.toLowerCase()];
    if (accepted.includes(repairText.trim().toLowerCase())) {
      setRepairAttempt(null);
      setRepairError('');
      setQuizFeedback({
        ok: true,
        correctText: target,
        ipa: activeCrate.task.ipa,
        explanation: activeCrate.task.explanation,
        msg: `校准复核通过！${activeCrate.task.explanation}`,
      });
      unlockActiveCrate(activeCrateIdx, activeCrate, false);
      clearQuizCloseTimer();
      quizCloseTimerRef.current = window.setTimeout(() => {
        closeCrateModal();
      }, 900);
    } else {
      SFX.ricochet();
      setRepairError(`刚才输入「${repairText.trim()}」还差一点，对照上方金色正确字母再敲一遍「${target}」！`);
      setRepairText('');
    }
  };

  // ==================== 60FPS HIGH-CLARITY 3D FREE-ROAM COMPOUND & BOSS ENGINE ====================
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(320, host.clientWidth || 760);
    const height = Math.max(260, host.clientHeight || 520);
    const isTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    const isLowEndMobile =
      isTouch && ((typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 4) <= 4) || width < 440);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isLowEndMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    // ACES Filmic PBR cinematography + desktop soft PCF shadows + mobile DPR <= 1.5
    configurePhotorealRenderer(renderer, isTouch, { exposure: 0.92 });
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.08, 600);
    scene.add(camera);

    // Desktop restrained HDR UnrealBloomPass (only true >1.55 HDR emissives glow; 0 sky/building washout)
    const composer = createPhotorealComposer(renderer, scene, camera, width, height, isTouch, {
      threshold: 1.55,
      strength: 0.14,
      radius: 0.24,
    });

    const mpMode = isWeChatMpLearningMode();
    const crateAbortController = new AbortController();
    const crateGlbSwaps: GlbSwapHandle[] = [];

    // Photorealistic PBR Apex Lexicon Battlefield, Landmarks, Cover GLBs & Dynamic Weather!
    const envHandle = buildBattlefieldEnvironment3D(scene, {
      mapId,
      weatherId,
      arenaMode: 'roam',
      isMobile: isTouch,
      isSciFiMp: mpMode,
      renderer,
    });

    // Enforce <=1024 shadow map budget on all directional lights for crisp 60fps
    envHandle.root.traverse((obj) => {
      if (obj instanceof THREE.DirectionalLight && obj.castShadow) {
        obj.shadow.mapSize.set(
          Math.min(1024, obj.shadow.mapSize.x || 1024),
          Math.min(1024, obj.shadow.mapSize.y || 1024)
        );
      }
    });

    // Note: buildBattlefieldEnvironment3D already mounts the panoramic sky & deferred PMREM via `renderer`.

    // Mount v17 Zero Dam Mil-Sim architecture & LZ tactical cover (zero duplication with environmentBuilder3D!)
    const hasEnvNamed = (needle: string): boolean => {
      let found = false;
      envHandle.root.traverse((o) => {
        if (o.name && o.name.toLowerCase().includes(needle)) found = true;
      });
      return found;
    };

    const roamMilSimGroup = new THREE.Group();
    roamMilSimGroup.name = 'v17_roam_milsim_props';
    scene.add(roamMilSimGroup);

    if (!hasEnvNamed('zero_dam_backdrop') && !hasEnvNamed('env_zero_dam')) {
      const damAnchor = new THREE.Group();
      damAnchor.name = 'roam_env_zero_dam_backdrop';
      damAnchor.position.set(0, 0, -96);
      roamMilSimGroup.add(damAnchor);
      crateGlbSwaps.push(
        mountGlbAsync(damAnchor, null, GLB_ASSET_REGISTRY.env_zero_dam_backdrop, undefined, {
          isMobile: isTouch,
          castShadow: false,
          receiveShadow: false,
          freezeStatic: true,
          envMapIntensity: 0.72,
          signal: crateAbortController.signal,
        })
      );
    }

    if (!hasEnvNamed('combat_terrain_ring') && !hasEnvNamed('terrain_ring')) {
      const terrainAnchor = new THREE.Group();
      terrainAnchor.name = 'roam_env_combat_terrain_ring';
      terrainAnchor.position.set(0, -0.4, 0);
      roamMilSimGroup.add(terrainAnchor);
      crateGlbSwaps.push(
        mountGlbAsync(terrainAnchor, null, GLB_ASSET_REGISTRY.env_combat_terrain_ring, undefined, {
          isMobile: isTouch,
          castShadow: false,
          receiveShadow: false,
          freezeStatic: true,
          envMapIntensity: 0.65,
          signal: crateAbortController.signal,
        })
      );
    }

    if (!hasEnvNamed('watchtower')) {
      for (const [wx, wz, wyaw] of [
        [-29.5, -27.5, 0.42],
        [29.5, -27.5, -0.42],
      ] as const) {
        const wtAnchor = new THREE.Group();
        wtAnchor.name = 'roam_env_military_watchtower';
        wtAnchor.position.set(wx, 0, wz);
        wtAnchor.rotation.y = wyaw;
        roamMilSimGroup.add(wtAnchor);
        crateGlbSwaps.push(
          mountGlbAsync(wtAnchor, null, GLB_ASSET_REGISTRY.env_military_watchtower, undefined, {
            isMobile: isTouch,
            castShadow: !isTouch,
            receiveShadow: !isTouch,
            freezeStatic: true,
            envMapIntensity: 0.85,
            signal: crateAbortController.signal,
          })
        );
      }
    }

    // Hero Roam LZ tactical cover (Humvee + Hesco Bastion flanking North Extraction apron; strictly omitted in MP mode!)
    if (!mpMode) {
      if (!hasEnvNamed('humvee')) {
        const humveeAnchor = new THREE.Group();
        humveeAnchor.name = 'roam_prop_military_humvee';
        humveeAnchor.position.set(-15.4, 0, -21.8);
        humveeAnchor.rotation.y = 0.56;
        roamMilSimGroup.add(humveeAnchor);
        crateGlbSwaps.push(
          mountGlbAsync(humveeAnchor, null, GLB_ASSET_REGISTRY.prop_military_humvee, undefined, {
            isMobile: isTouch,
            castShadow: !isTouch,
            receiveShadow: !isTouch,
            freezeStatic: true,
            applyGunmetalPbr: true,
            envMapIntensity: 0.95,
            signal: crateAbortController.signal,
          })
        );
      }

      if (!hasEnvNamed('hesco')) {
        const hescoAnchor = new THREE.Group();
        hescoAnchor.name = 'roam_prop_hesco_bunker';
        hescoAnchor.position.set(14.6, 0, -21.4);
        hescoAnchor.rotation.y = -0.42;
        roamMilSimGroup.add(hescoAnchor);
        crateGlbSwaps.push(
          mountGlbAsync(hescoAnchor, null, GLB_ASSET_REGISTRY.prop_hesco_bunker, undefined, {
            isMobile: isTouch,
            castShadow: !isTouch,
            receiveShadow: !isTouch,
            freezeStatic: true,
            envMapIntensity: 0.85,
            signal: crateAbortController.signal,
          })
        );
      }
    }

    const muzzleFlashLight = new THREE.PointLight(mpMode ? 0x38bdf8 : 0xffb84d, 0, 8, 1.8);
    muzzleFlashLight.position.set(0.2, -0.05, -1.0);
    camera.add(muzzleFlashLight);

    // First-person PBR Weapon (or Sci-Fi Starlight Energy Decoder GLB in WeChat MP learning mode!)
    const weaponRig = new THREE.Group();
    camera.add(weaponRig);
    const builtWeapon: BuiltWeapon3D = mpMode
      ? buildSciFiStarlightDecoder3D(getMpSafeBlasterInfo(weaponRef.current.id), isTouch)
      : buildTacticalWeapon3D(weaponRef.current.modelVariant || weaponRef.current.archetype);
    if (!mpMode) {
      applyWeaponCosmetics3D(builtWeapon, {
        skinSpec: skinRef.current,
        charmId: charmRef.current,
        sprayId: sprayRef.current,
      });
      applyLoadoutAttachmentsToWeapon(builtWeapon.root, loadoutBonusesRef.current.levels);
    }
    builtWeaponRef.current = builtWeapon;
    weaponRig.add(builtWeapon.root);

    // Additive Star Muzzle Flash Mesh mounted right on barrel muzzle (65ms dynamic flash!)
    const muzzleStarGroup = new THREE.Group();
    muzzleStarGroup.visible = false;
    const muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: mpMode ? 0x38bdf8 : 0xffdf8e,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const muzzleFlashPlaneGeo = new THREE.PlaneGeometry(0.24, 0.065);
    for (let mf = 0; mf < 3; mf++) {
      const plane = new THREE.Mesh(muzzleFlashPlaneGeo, muzzleFlashMat);
      plane.rotation.z = (mf * Math.PI) / 3;
      muzzleStarGroup.add(plane);
    }
    builtWeapon.muzzlePoint.add(muzzleStarGroup);

    // Pre-allocated Spinning Brass Shell Casing Pool (zero per-shot GC, mobile-capped, omitted in MP!)
    interface BrassShell {
      mesh: THREE.Mesh;
      life: number;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      ry: number;
    }
    const shellPool: BrassShell[] = [];
    const shellGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.026, 6);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xe6b94c,
      metalness: 0.92,
      roughness: 0.22,
    });
    const shellCount = mpMode ? 0 : isTouch ? 6 : 14;
    for (let s = 0; s < shellCount; s++) {
      const sm = new THREE.Mesh(shellGeo, shellMat);
      sm.visible = false;
      scene.add(sm);
      shellPool.push({ mesh: sm, life: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 });
    }
    let shellCursor = 0;
    const tmpEjectPos = new THREE.Vector3();
    const spawnShellCasing = (yaw: number) => {
      if (shellPool.length === 0 || !weaponRig.visible) return;
      const sh = shellPool[shellCursor];
      shellCursor = (shellCursor + 1) % shellPool.length;
      builtWeapon.ejectPoint.getWorldPosition(tmpEjectPos);
      sh.mesh.position.copy(tmpEjectPos);
      sh.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      sh.mesh.visible = true;
      sh.life = 0.85;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const ejectSpd = 1.85 + Math.random() * 0.75;
      sh.vx = rightX * ejectSpd + (Math.random() - 0.5) * 0.45;
      sh.vy = 1.45 + Math.random() * 0.55;
      sh.vz = rightZ * ejectSpd + (Math.random() - 0.5) * 0.45;
      sh.rx = 16 + Math.random() * 14;
      sh.ry = 12 + Math.random() * 12;
    };

    // Solid cover AABBs from environmentBuilder3D (+0.55m player collision radius!)
    const PLAYER_COVER_PAD = 0.55;
    const obstacles: ObstacleBox[] = envHandle.coverBoxes.map((b) => ({
      minX: b.minX - PLAYER_COVER_PAD,
      maxX: b.maxX + PLAYER_COVER_PAD,
      minZ: b.minZ - PLAYER_COVER_PAD,
      maxZ: b.maxZ + PLAYER_COVER_PAD,
    }));

    // ==================== AUTHENTIC DELTA FORCE EXTRACTION LZ & GREEN SMOKE FLARE ====================
    // Painted matte concrete helipad perimeter ring (replaces arcade 18m neon-green sky cylinder!)
    const padRing = new THREE.Group();
    padRing.position.set(EXTRACT_POS.x, 0.045, EXTRACT_POS.z);
    const paintedRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.92, 3.24, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38a870,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    paintedRingMesh.rotation.x = -Math.PI / 2;
    padRing.add(paintedRingMesh);

    const innerStencilRing = new THREE.Mesh(
      new THREE.RingGeometry(2.58, 2.66, 36),
      new THREE.MeshBasicMaterial({
        color: 0xcbd5c0,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    innerStencilRing.rotation.x = -Math.PI / 2;
    padRing.add(innerStencilRing);

    const tickGeo = new THREE.PlaneGeometry(0.16, 0.62);
    const tickMat = new THREE.MeshBasicMaterial({
      color: 0x52c488,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.rotation.x = -Math.PI / 2;
      tick.rotation.z = -ang;
      tick.position.set(Math.sin(ang) * 3.42, 0.004, Math.cos(ang) * 3.42);
      padRing.add(tick);
    }
    scene.add(padRing);

    // Grounded Military Green Smoke Flare Canister + Layered Rising Olive-Green Smoke Plume
    const flareOriginX = EXTRACT_POS.x + 1.85;
    const flareOriginZ = EXTRACT_POS.z + 1.15;
    const flareCanisterGroup = new THREE.Group();
    flareCanisterGroup.position.set(flareOriginX, 0, flareOriginZ);
    const canisterBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.24, 12),
      new THREE.MeshStandardMaterial({
        color: 0x3b4838,
        metalness: 0.62,
        roughness: 0.48,
      })
    );
    canisterBody.position.y = 0.12;
    flareCanisterGroup.add(canisterBody);
    const canisterCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.036, 12),
      new THREE.MeshStandardMaterial({
        color: 0xb89a5a,
        metalness: 0.82,
        roughness: 0.28,
      })
    );
    canisterCap.position.y = 0.245;
    flareCanisterGroup.add(canisterCap);
    const flareEmber = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        toneMapped: false,
      })
    );
    flareEmber.position.y = 0.275;
    flareCanisterGroup.add(flareEmber);
    scene.add(flareCanisterGroup);

    // Procedural radial smoke puff texture for realistic soft translucent extraction plume
    const smokeCanvas = document.createElement('canvas');
    smokeCanvas.width = 128;
    smokeCanvas.height = 128;
    const sCtx = smokeCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0.0, 'rgba(130, 196, 152, 0.78)');
      grad.addColorStop(0.45, 'rgba(72, 138, 98, 0.44)');
      grad.addColorStop(0.8, 'rgba(46, 94, 68, 0.14)');
      grad.addColorStop(1.0, 'rgba(34, 68, 52, 0.0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const extractSmokeTex = new THREE.CanvasTexture(smokeCanvas);
    extractSmokeTex.colorSpace = THREE.SRGBColorSpace;

    interface ExtractSmokePuff {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      phase: number;
      driftX: number;
      driftZ: number;
      baseScale: number;
      speed: number;
    }
    const extractSmokePuffs: ExtractSmokePuff[] = [];
    const puffCount = isTouch ? 8 : 14;
    for (let i = 0; i < puffCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: extractSmokeTex,
        color: i % 3 === 0 ? 0x66b384 : 0x458b62,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(flareOriginX, 0.35 + (i / puffCount) * 4.8, flareOriginZ);
      scene.add(sprite);
      extractSmokePuffs.push({
        sprite,
        mat,
        phase: i / puffCount,
        driftX: 0.45 + ((i * 19) % 7) * 0.11,
        driftZ: -0.25 + (((i * 13) % 5) - 2) * 0.14,
        baseScale: 0.95 + (i % 4) * 0.22,
        speed: 0.22 + (i % 3) * 0.035,
      });
    }

    // ==================== 8-10 PELICAN ARMORED 3D SUPPLY CRATES + TACTICAL AR SIGNIFIERS ====================
    const crates3D: Crate3D[] = [];
    const crateHitboxes: THREE.Mesh[] = [];

    const TACTICAL_LOOT_HEX: Record<CrateSupplyType, number> = {
      mythic_vault: 0xc9525b,
      shield_breaker: 0xe2b86b,
      medkit: 0x3ea87b,
      ammo: 0x6a9ab8,
      gear: 0xc99c58,
    };

    cratesRef.current.forEach((cd, idx) => {
      const col = TACTICAL_LOOT_HEX[cd.supplyType] ?? CRATE_SUPPLY_META[cd.supplyType].colorHex;
      const shellTintHex =
        cd.supplyType === 'mythic_vault'
          ? 0x3a2024
          : cd.supplyType === 'shield_breaker'
            ? 0x3a3222
            : 0x262f38;
      const root = new THREE.Group();
      root.position.set(cd.x, 0, cd.z);

      const fallbackGroup = new THREE.Group();
      fallbackGroup.name = `crate_fallback_${idx}`;

      const boxMat = new THREE.MeshStandardMaterial({
        color: shellTintHex,
        metalness: 0.62,
        roughness: 0.44,
      });
      applyPBRTextureSetToMaterial(boxMat, 'steel_deck_industrial', 2, 2, 0.65, {
        isMobile: isTouch,
        applyAlbedo: false,
        roughness: 0.44,
        metalness: 0.62,
      });
      const accentTrimMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
        metalness: 0.72,
        roughness: 0.32,
      });

      const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.76, 0.96, 2, 0.05), boxMat);
      base.position.y = 0.38;
      base.castShadow = !isTouch;
      base.receiveShadow = !isTouch;
      fallbackGroup.add(base);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.07, 0.98), accentTrimMat);
      trim.position.y = 0.71;
      fallbackGroup.add(trim);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.76, -0.47);
      const lid = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.22, 0.96, 2, 0.04), boxMat);
      lid.position.set(0, 0.11, 0.47);
      lid.castShadow = !isTouch;
      lid.receiveShadow = !isTouch;
      lidPivot.add(lid);
      const lockBadge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.06), accentTrimMat);
      lockBadge.position.set(0, 0.08, 0.95);
      lidPivot.add(lockBadge);
      fallbackGroup.add(lidPivot);

      root.add(fallbackGroup);

      if (isTouch) {
        root.add(createContactShadowDisc(0.92, 0.72, 0.52));
      }

      // Authentic Delta Force Tactical Loot Signifier (flat ground AR ring + blinking lid IR LED + low <=1.54m glint!)
      const beaconGroup = new THREE.Group();
      beaconGroup.name = `crate_tactical_signifier_${idx}`;

      const arRingGroup = new THREE.Group();
      arRingGroup.position.y = 0.038;
      const ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const arOuterRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.18, 32), ringMat);
      arOuterRing.rotation.x = -Math.PI / 2;
      arRingGroup.add(arOuterRing);

      const arTickGeo = new THREE.PlaneGeometry(0.08, 0.26);
      for (let tIdx = 0; tIdx < 4; tIdx++) {
        const ang = (tIdx * Math.PI) / 2;
        const arTick = new THREE.Mesh(arTickGeo, ringMat);
        arTick.rotation.x = -Math.PI / 2;
        arTick.rotation.z = -ang;
        arTick.position.set(Math.sin(ang) * 1.24, 0.004, Math.cos(ang) * 1.24);
        arRingGroup.add(arTick);
      }
      beaconGroup.add(arRingGroup);

      // Compact Military IR Strobe Beacon Housing + Blinking LED on crate lid
      const irBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.068, 0.045, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.75, roughness: 0.35 })
      );
      irBase.position.set(0.42, 0.99, 0.0);
      beaconGroup.add(irBase);

      const irLedMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
      });
      const irLed = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), irLedMat);
      irLed.position.set(0.42, 1.032, 0.0);
      beaconGroup.add(irLed);

      // Low understated tactical glint shroud (max height y = 1.54m <= 1.6m, zero 8.2m rainbow pillar!)
      const lowGlint = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.44, 1.22, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.11,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      lowGlint.position.y = 0.92;
      beaconGroup.add(lowGlint);

      beaconGroup.visible = !cd.opened;
      root.add(beaconGroup);

      const tapHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.5, 1.9),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      tapHitbox.position.y = 1.15;
      tapHitbox.userData = { crateIndex: idx };
      root.add(tapHitbox);
      crateHitboxes.push(tapHitbox);

      scene.add(root);
      const crateEntry: Crate3D = {
        index: idx,
        root,
        lidPivot,
        beacon: beaconGroup,
        arRing: arRingGroup,
        irLedMat,
        ringMat,
        opened: cd.opened,
        openAngle: cd.opened ? -1.65 : 0,
        x: cd.x,
        z: cd.z,
        supplyType: cd.supplyType,
      };
      crates3D.push(crateEntry);

      // Hot-swap to Blender Pelican armored supply crate GLB with live `pivot_lid` animation binding!
      const crateSwap = mountGlbSwap(
        root,
        fallbackGroup,
        'models/props/prop_supply_crate.glb',
        (inst) => {
          const primaryMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.METAL_PRIMARY] || [];
          for (const m of primaryMats) {
            const std = m as THREE.MeshStandardMaterial;
            if (!std.isMeshStandardMaterial) continue;
            std.color.setHex(shellTintHex);
            applyPBRTextureSetToMaterial(std, 'steel_deck_industrial', 2, 2, 0.65, {
              isMobile: isTouch,
              applyAlbedo: false,
              roughness: 0.42,
              metalness: 0.64,
              envMapIntensity: 1.05,
            });
          }
          const emissiveMats = inst.materialsBySlot[GLB_MATERIAL_SLOTS.EMISSIVE] || [];
          for (const m of emissiveMats) {
            const std = m as THREE.MeshStandardMaterial;
            if (!std.isMeshStandardMaterial) continue;
            std.color.setHex(col);
            std.emissive.setHex(col);
            std.emissiveIntensity = 1.15;
            std.needsUpdate = true;
          }
          const glbLid = inst.pivots['pivot_lid'] || inst.pivots['lid'];
          if (glbLid) {
            crateEntry.lidPivot = glbLid;
            glbLid.rotation.x = crateEntry.openAngle;
          }
        },
        {
          signal: crateAbortController.signal,
          castShadow: !isTouch,
          receiveShadow: !isTouch,
          isMobile: isTouch,
          envMapIntensity: 1.05,
          disposeFallbackOnSwap: true,
        }
      );
      crateGlbSwaps.push(crateSwap);
    });

    openCrateFnRef.current = (idx: number) => {
      const c3 = crates3D[idx];
      if (!c3) return;
      c3.opened = true;
      c3.beacon.visible = false;
    };

    // ==================== HIGH-VISIBILITY ENEMIES + ELITES + MULTI-PHASE SECTOR BOSS ====================
    const enemies: Enemy3D[] = [];
    const spawnCoords: [number, number, number][] = [
      [-9.5, 2.0, 4.2],
      [9.5, 2.0, 4.2],
      [-11.5, -8.5, 4.4],
      [11.5, -8.5, 4.4],
      [0.0, -3.5, 3.8],
      [-4.2, 8.5, 3.6],
      [4.5, -14.0, 4.0],
      [-16.0, 6.0, 3.8],
      [16.0, 6.0, 3.8],
      [-4.5, -14.0, 4.0],
    ];

    const createSoldier = (opts: {
      id: number;
      name: string;
      x: number;
      z: number;
      patrolRadius: number;
      isElite: boolean;
      isBoss: boolean;
      maxHp: number;
      shieldLayers: number;
      archetypeId?: EnemyArchetypeId;
    }): Enemy3D => {
      const archetypeId: EnemyArchetypeId =
        opts.archetypeId ||
        pickEnemyArchetype(
          opts.isBoss ? 'boss' : opts.isElite ? 'elite' : 'patrol',
          stageDef.stage,
          opts.id
        );
      const archSpec = ENEMY_ARCHETYPES[archetypeId];
      const rigHandle = buildEnemy3D(archetypeId, { isMobile: isTouch });
      const root = rigHandle.group;
      root.position.set(opts.x, 0, opts.z);

      // Sync shield aura for heavy juggernaut & boss commander
      rigHandle.setShieldActive(
        opts.isBoss ? opts.shieldLayers > 0 : archetypeId === 'heavy_juggernaut' || Boolean(archSpec.hasFrontShield)
      );
      if (rigHandle.laserBeam) {
        rigHandle.laserBeam.visible = false;
      }

      // Tag hitboxes + optional ballistic riot shield mesh for raycast hit detection
      rigHandle.bodyHitbox.userData = {
        ...rigHandle.bodyHitbox.userData,
        enemyId: opts.id,
        isHead: false,
      };
      rigHandle.headHitbox.userData = {
        ...rigHandle.headHitbox.userData,
        enemyId: opts.id,
        isHead: true,
      };
      if (rigHandle.shieldMesh) {
        rigHandle.shieldMesh.userData = {
          ...rigHandle.shieldMesh.userData,
          enemyId: opts.id,
          isHead: false,
          isShield: true,
        };
      }

      // Reuse rigHandle's built-in overhead HP bar group & fill (or build fallback if omitted)
      let hpBarGroup = rigHandle.hpBarGroup;
      let hpBarFill = rigHandle.hpBarFill;
      if (!hpBarGroup || !hpBarFill) {
        hpBarGroup = new THREE.Group();
        hpBarGroup.position.set(0, opts.isBoss ? 2.85 : 2.34, 0);
        const hpBg = new THREE.Mesh(
          new THREE.PlaneGeometry(1.12, 0.14),
          new THREE.MeshBasicMaterial({ color: 0x090f1a, side: THREE.DoubleSide })
        );
        hpBarGroup.add(hpBg);
        hpBarFill = new THREE.Mesh(
          new THREE.PlaneGeometry(1.06, 0.1),
          new THREE.MeshBasicMaterial({
            color: opts.isBoss ? 0xfacc15 : opts.isElite ? 0xfb923c : 0xf43f5e,
            side: THREE.DoubleSide,
          })
        );
        hpBarFill.position.set(0, 0, 0.01);
        hpBarGroup.add(hpBarFill);
        root.add(hpBarGroup);
      }

      const scaledMaxHp = Math.max(
        50,
        Math.round(opts.maxHp * (opts.isBoss ? 1 : archSpec.hpMultiplier) * diffTuning.enemyHpMul)
      );
      const baseSpeed = opts.isBoss ? 2.15 : opts.isElite ? 2.4 : 1.95 + (opts.id % 3) * 0.22;
      const displayName = opts.isBoss ? opts.name : archSpec.name;

      scene.add(root);
      return {
        id: opts.id,
        name: displayName,
        roleBadge: archSpec.roleBadge,
        unitKind: 'infantry',
        archetypeId,
        isBoss: opts.isBoss,
        isElite: opts.isElite,
        root,
        rigHandle,
        hpBarGroup,
        hpBarFill,
        shieldDome: rigHandle.shieldRing,
        shieldMesh: rigHandle.shieldMesh,
        bodyHitbox: rigHandle.bodyHitbox,
        headHitbox: rigHandle.headHitbox,
        weakpointBonus: archSpec.weakpointBonus,
        damageMultiplier: archSpec.damageMultiplier,
        fireAnimTimer: 0,
        x: opts.x,
        y: archSpec.isFlying ? 1.85 : 0,
        z: opts.z,
        homeX: opts.x,
        homeZ: opts.z,
        patrolAngle: opts.id * 1.15,
        patrolRadius: opts.patrolRadius,
        speed: baseSpeed * archSpec.speedMultiplier,
        hp: scaledMaxHp,
        maxHp: scaledMaxHp,
        shieldLayers: opts.shieldLayers,
        maxShieldLayers: opts.shieldLayers,
        stunTimer: 0,
        alive: true,
        respawnTimer: 0,
        fireCooldown: opts.isBoss ? 1.3 : 1.25 + (opts.id % 4) * 0.25,
        hitFlash: 0,
      };
    };

    const createTankBoss = (opts: {
      id: number;
      name: string;
      x: number;
      z: number;
      maxHp: number;
      shieldLayers: number;
      accentHex: number;
    }): Enemy3D => {
      const tankRig = buildTankBoss3D(opts.accentHex);
      tankRig.root.position.set(opts.x, 0, opts.z);
      tankRig.shieldMesh.visible = opts.shieldLayers > 0;
      tankRig.bodyHitbox.userData = { ...tankRig.bodyHitbox.userData, enemyId: opts.id, isHead: false };
      tankRig.weakHitbox.userData = { ...tankRig.weakHitbox.userData, enemyId: opts.id, isHead: true };

      const hpBarGroup = new THREE.Group();
      hpBarGroup.scale.setScalar(1.75);
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x090f1a, side: THREE.DoubleSide })
      );
      hpBarGroup.add(hpBg);
      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06, 0.1),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      hpBarFill.position.set(0, 0, 0.01);
      hpBarGroup.add(hpBarFill);
      tankRig.hpBarAnchor.add(hpBarGroup);

      scene.add(tankRig.root);
      return {
        id: opts.id,
        name: opts.name,
        unitKind: 'tank',
        isBoss: true,
        isElite: true,
        root: tankRig.root,
        hpBarGroup,
        hpBarFill,
        shieldDome: tankRig.shieldMesh,
        bodyHitbox: tankRig.bodyHitbox,
        headHitbox: tankRig.weakHitbox,
        tankRig,
        tankRecoil: 0,
        x: opts.x,
        y: 0,
        z: opts.z,
        homeX: opts.x,
        homeZ: opts.z,
        patrolAngle: 0,
        patrolRadius: 5.5,
        speed: 1.85,
        hp: opts.maxHp,
        maxHp: opts.maxHp,
        shieldLayers: opts.shieldLayers,
        maxShieldLayers: opts.shieldLayers,
        stunTimer: 0,
        alive: true,
        respawnTimer: 99999,
        fireCooldown: 1.5,
        hitFlash: 0,
      };
    };

    const createAircraftUnit = (opts: {
      id: number;
      name: string;
      variant: AircraftVariant;
      orbitCenter: THREE.Vector3;
      orbitRadius: number;
      orbitAltitude: number;
      maxHp: number;
      accentHex: number;
    }): Enemy3D => {
      const aircraftRig = buildAircraft3D(opts.variant, opts.accentHex);
      aircraftRig.shieldMesh.visible = false;
      aircraftRig.root.position.set(
        opts.orbitCenter.x + opts.orbitRadius,
        opts.orbitAltitude,
        opts.orbitCenter.z
      );
      aircraftRig.bodyHitbox.userData = { ...aircraftRig.bodyHitbox.userData, enemyId: opts.id, isHead: false };
      aircraftRig.weakHitbox.userData = { ...aircraftRig.weakHitbox.userData, enemyId: opts.id, isHead: true };

      const hpBarGroup = new THREE.Group();
      hpBarGroup.scale.setScalar(1.45);
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x090f1a, side: THREE.DoubleSide })
      );
      hpBarGroup.add(hpBg);
      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06, 0.1),
        new THREE.MeshBasicMaterial({
          color: opts.variant === 'jet_drone' ? 0x38bdf8 : 0xc084fc,
          side: THREE.DoubleSide,
        })
      );
      hpBarFill.position.set(0, 0, 0.01);
      hpBarGroup.add(hpBarFill);
      aircraftRig.hpBarAnchor.add(hpBarGroup);

      scene.add(aircraftRig.root);
      return {
        id: opts.id,
        name: opts.name,
        unitKind: 'aircraft',
        aircraftVariant: opts.variant,
        isBoss: false,
        isElite: true,
        root: aircraftRig.root,
        hpBarGroup,
        hpBarFill,
        shieldDome: aircraftRig.shieldMesh,
        bodyHitbox: aircraftRig.bodyHitbox,
        headHitbox: aircraftRig.weakHitbox,
        aircraftRig,
        orbitCenter: opts.orbitCenter,
        orbitRadius: opts.orbitRadius,
        orbitAltitude: opts.orbitAltitude,
        x: aircraftRig.root.position.x,
        y: opts.orbitAltitude,
        z: aircraftRig.root.position.z,
        homeX: opts.orbitCenter.x,
        homeZ: opts.orbitCenter.z,
        patrolAngle: opts.id * 1.4,
        patrolRadius: opts.orbitRadius,
        speed: opts.variant === 'jet_drone' ? 5.2 : 3.8,
        hp: opts.maxHp,
        maxHp: opts.maxHp,
        shieldLayers: 0,
        maxShieldLayers: 0,
        stunTimer: 0,
        alive: true,
        respawnTimer: 99999,
        fireCooldown: 2.1 + (opts.id % 2) * 0.9,
        hitFlash: 0,
      };
    };

    const regularTotal = Math.min(spawnCoords.length, stageDef.enemyCount);
    for (let i = 0; i < regularTotal; i++) {
      const [ex, ez, rad] = spawnCoords[i];
      const isElite = i < stageDef.eliteCount;
      enemies.push(
        createSoldier({
          id: i,
          name: isElite ? `重装精英 #${i + 1}` : `武装巡逻兵`,
          x: ex,
          z: ez,
          patrolRadius: rad,
          isElite,
          isBoss: false,
          maxHp: isElite ? 275 + stageDef.stage * 38 : 150 + stageDef.stage * 22,
          shieldLayers: 0,
        })
      );
    }

    // Stage War Machines (Stage 1-2 Infantry Commander, Stage 3 Gunship, Stage 4 Main Battle Tank, Stage 5 Tank + 2 Aircraft!)
    const warTheme = STAGE_WAR_MACHINE_THEMES[stageDef.stage];
    const bossEnemy: Enemy3D = warTheme.hasTank
      ? createTankBoss({
          id: enemies.length,
          name: `${stageDef.bossName} · 主战坦克`,
          x: 0,
          z: -15.4,
          maxHp: Math.max(120, Math.round(stageDef.bossHp * diffTuning.enemyHpMul)),
          shieldLayers: stageDef.bossShieldLayers,
          accentHex: stageDef.stage === 5 ? 0xf43f5e : 0xf59e0b,
        })
      : createSoldier({
          id: enemies.length,
          name: stageDef.bossName,
          x: 0,
          z: -15.6,
          patrolRadius: 4.5,
          isElite: true,
          isBoss: true,
          maxHp: stageDef.bossHp,
          shieldLayers: stageDef.bossShieldLayers,
        });
    enemies.push(bossEnemy);

    if (warTheme.hasAircraft && warTheme.aircraftCount > 0) {
      const variants: AircraftVariant[] =
        warTheme.aircraftVariant === 'mixed'
          ? ['gunship', 'jet_drone']
          : Array.from({ length: warTheme.aircraftCount }, () =>
              warTheme.aircraftVariant === 'jet_drone' ? 'jet_drone' : 'gunship'
            );
      variants.slice(0, warTheme.aircraftCount).forEach((variant, idx) => {
        const isJet = variant === 'jet_drone';
        const rawAirHp = (isJet ? 540 : 620) + stageDef.stage * 45;
        enemies.push(
          createAircraftUnit({
            id: enemies.length,
            name: isJet ? '隐身战机无人机' : '武装攻击直升机',
            variant,
            orbitCenter: new THREE.Vector3(0, 0, isJet ? -3.5 : -5.5),
            orbitRadius: isJet ? 15.5 : 13.0,
            orbitAltitude: isJet ? 8.4 : 7.0 + idx * 0.8,
            maxHp: Math.max(120, Math.round(rawAirHp * diffTuning.enemyHpMul)),
            accentHex: isJet ? 0x38bdf8 : 0xc084fc,
          })
        );
      });
    }

    let shieldChipPool = 0;
    const syncBossHud = () => {
      setBossHud({
        hp: Math.max(0, Math.round(bossEnemy.hp)),
        maxHp: bossEnemy.maxHp,
        shieldLayers: bossEnemy.shieldLayers,
        maxShieldLayers: bossEnemy.maxShieldLayers,
        stunned: bossEnemy.stunTimer > 0,
        defeated: !bossEnemy.alive,
      });
    };
    syncBossHud();

    // Tracers, Sparks & 3D Tactical Gadget FX handles (pooled/cached for zero per-frame GC spikes!)
    const tracers: Tracer3D[] = [];
    const sparks: Spark3D[] = [];
    const activeFX: TacticalFXHandle[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    const tracerUnitGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    tracerUnitGeo.rotateX(Math.PI / 2);
    const sparkMatCache = new Map<number, THREE.MeshBasicMaterial>();
    const getSparkMat = (colorHex: number): THREE.MeshBasicMaterial => {
      let mat = sparkMatCache.get(colorHex);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        sparkMatCache.set(colorHex, mat);
      }
      return mat;
    };

    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number, thick = false) => {
      const dist = Math.max(0.2, from.distanceTo(to));
      const r = thick ? 0.036 : 0.018;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tracerUnitGeo, mat);
      mesh.scale.set(r, r, dist);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.lookAt(to);
      scene.add(mesh);
      tracers.push({ mesh, life: thick ? 0.2 : 0.14, maxLife: thick ? 0.2 : 0.14 });
    };

    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count = 18) => {
      const mat = getSparkMat(colorHex);
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        sparks.push({
          mesh,
          vx: (Math.random() - 0.5) * 9.5,
          vy: 1.5 + Math.random() * 6.5,
          vz: (Math.random() - 0.5) * 9.5,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    };

    // Player Physics State & preallocated scratch vectors (zero per-frame heap allocations!)
    const player = { x: 0, z: 19.5, yaw: 0, pitch: 0 };
    const tmpPlayerWorld = new THREE.Vector3();
    const tmpEnemyMuzzle = new THREE.Vector3();
    const tmpEnemyFrom = new THREE.Vector3();
    const tmpEnemyTo = new THREE.Vector3();
    const tmpHipPos = new THREE.Vector3();
    const tmpWpPos = new THREE.Vector3();
    const tmpRayNdc = new THREE.Vector2();
    let recoilZ = 0;
    let recoilPitch = 0;
    let boltSlide = 0;
    let flashLife = 0;
    let crosshairSpread = 0;
    let leanLerp = 0;
    let slideDrop = 0;
    let hitmarkerTimer = 0;
    let damageTimer = 0;
    let adsLerp = 0;
    let walkBob = 0;
    let strideRemaining = 0;
    let lastNearbyIdx = -1;
    let lastAtPad = false;
    let lastLockKey = '';

    triggerSlide3DFnRef.current = () => {
      if (pausedRef.current || finishedRef.current) return;
      const nowMs = performance.now();
      if (nowMs < slideCooldownEndRef.current || slideTimerRef.current > 0) return;
      const ks = keysRef.current;
      let fwd = 0;
      let str = 0;
      if (ks.KeyW || ks.ArrowUp) fwd += 1;
      if (ks.KeyS || ks.ArrowDown) fwd -= 1;
      if (ks.KeyD) str += 1;
      if (ks.KeyA) str -= 1;
      fwd += -joyVecRef.current.y;
      str += joyVecRef.current.x;
      if (Math.hypot(fwd, str) < 0.12) fwd = 1; // default crisp forward tactical slide
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const dx = -sinY * fwd + cosY * str;
      const dz = -cosY * fwd - sinY * str;
      const len = Math.hypot(dx, dz) || 1;
      slideDirRef.current = { x: dx / len, z: dz / len };
      slideRollSignRef.current = str < -0.1 ? -1 : 1;
      slideTimerRef.current = 0.62;
      slideDodgeTimerRef.current = 0.55;
      slideCooldownEndRef.current = nowMs + 2600;
      setSlideCooldownSec(2.6);
      SFX.slideWhoosh();
      addStylePoints(18);
      pushKillfeed('战术滑铲规避 · 闪避率 +65%', 'cyan');
    };

    // Shared kill settlement for gunfire, Frag Grenade & EMP C4
    const handleEnemyDefeated = (enemy: Enemy3D, isCritKill: boolean, viaGadgetLabel?: string) => {
      const wp = weaponRef.current;
      enemy.alive = false;
      enemy.root.visible = false;
      enemy.respawnTimer = enemy.isBoss || enemy.unitKind === 'aircraft' ? 99999 : 14;
      const blastY = enemy.unitKind === 'aircraft' ? enemy.y : enemy.isBoss ? 2.4 : 1.3;
      spawnSparks(new THREE.Vector3(enemy.x, blastY, enemy.z), 0xfde047, enemy.isBoss ? 68 : enemy.unitKind === 'aircraft' ? 52 : 36);
      if (
        skinRef.current.specialFx === 'excalibur_angel' ||
        skinRef.current.specialFx === 'excalibur_demon'
      ) {
        SFX.petalKillChime();
        spawnSparks(
          new THREE.Vector3(enemy.x, blastY + 0.35, enemy.z),
          skinRef.current.specialFx === 'excalibur_angel' ? 0xfef08a : 0xfb7185,
          22
        );
      }
      if (enemy.unitKind === 'aircraft' || enemy.unitKind === 'tank') {
        activeFX.push(createFragExplosionFX(scene, new THREE.Vector3(enemy.x, blastY, enemy.z)));
        SFX.fragExplode();
      }
      const baseReward = enemy.isBoss
        ? 1100
        : enemy.unitKind === 'aircraft'
          ? 520
          : enemy.isElite
            ? 280
            : isCritKill
              ? 210
              : 140;
      const reward = Math.round(baseReward * (1 + wp.coinBonusPct / 100));
      setKills((k) => k + 1);
      if (isCritKill) setHeadshots((hs) => hs + 1);
      setBagCoins((c) => c + reward);
      addStylePoints(enemy.isBoss ? 90 : isCritKill ? 45 : enemy.isElite ? 35 : 24);
      pushKillfeed(
        viaGadgetLabel
          ? `${viaGadgetLabel} 摧毁 · ${enemy.name}`
          : isCritKill
            ? mpMode
              ? `精准共振净化 · ${enemy.name}`
              : `爆头击杀 · ${enemy.name}`
            : mpMode
              ? `星能净化 · ${enemy.name}`
              : `击杀 · ${enemy.name}`,
        enemy.isBoss ? 'gold' : isCritKill ? 'crit' : 'cyan'
      );

      if (enemy.unitKind === 'aircraft') {
        setAircraftAliveCount(enemies.filter((e) => e.unitKind === 'aircraft' && e.alive).length);
      }

      // No free HP sustain from regular patrols — Medkit crates & Stim truly matter!
      if (enemy.isBoss) {
        setArmor((a) => Math.min(maxArmorRef.current, a + 40));
        setHp((cur) => Math.min(100, cur + 30));
      } else if (enemy.unitKind === 'aircraft') {
        setArmor((a) => Math.min(maxArmorRef.current, a + 18));
      } else if (enemy.isElite) {
        setArmor((a) => Math.min(maxArmorRef.current, a + 6));
      }

      if (enemy.isBoss) {
        SFX.extractSuccess();
        syncBossHud();
        const openedNow = cratesRef.current.filter((c) => c.opened).length;
        const reqNow = Math.min(cratesRef.current.length, stageDef.minCratesToExtract || 4);
        showToast(
          `BOSS 已击破 · ${enemy.name}!`,
          openedNow >= reqNow
            ? `+${reward} 币！快前往绿色 H 直升机撤离点带出战利品！`
            : `+${reward} 币！还需破解 ${reqNow - openedNow} 个宝箱即可解锁直升机撤离！`,
          'gold',
          3400
        );
      } else if (enemy.unitKind === 'aircraft') {
        showToast(
          `空中目标击落 · ${enemy.name}!`,
          `+${reward} 星盾币 · 护甲 +18`,
          'gold',
          2200
        );
      } else if (!viaGadgetLabel) {
        showToast(
          isCritKill
            ? mpMode
              ? '精准共振 · 能量满格!'
              : 'HEADSHOT · 一枪爆头!'
            : enemy.isElite
              ? '击毙重装精英!'
              : '击毙巡逻敌军!',
          enemy.isElite ? `+${reward} 星盾币 · 护甲 +6` : `+${reward} 星盾币`,
          isCritKill || enemy.isElite ? 'gold' : 'cyan',
          1100
        );
      }
    };

    // Mid-stage Reinforcement Wave (spawns flankers at safe >= 12m distance from player!)
    const spawnReinforcements = (reason: string) => {
      if (reinforcementsTriggeredRef.current || finishedRef.current) return;
      reinforcementsTriggeredRef.current = true;
      setReinforcementsSpawned(true);
      const want = Math.max(1, stageDef.reinforcementCount || 2);
      const ranked = REINFORCEMENT_COORDS.map(([rx, rz, rad]) => ({
        rx,
        rz,
        rad,
        dist: Math.hypot(rx - player.x, rz - player.z),
      })).sort((a, b) => b.dist - a.dist);
      const safePool = ranked.filter((p) => p.dist >= 12);
      const chosen = (safePool.length >= want ? safePool : ranked).slice(0, want);
      const eliteShare = Math.max(1, Math.floor(want / 2));
      chosen.forEach((pt, idx) => {
        const isElite = idx < eliteShare;
        const en = createSoldier({
          id: enemies.length,
          name: isElite ? `增援重装精英 #${idx + 1}` : '增援侧翼先锋兵',
          x: pt.rx,
          z: pt.rz,
          patrolRadius: pt.rad,
          isElite,
          isBoss: false,
          maxHp: isElite ? 275 + stageDef.stage * 38 : 150 + stageDef.stage * 22,
          shieldLayers: 0,
        });
        enemies.push(en);
        spawnSparks(new THREE.Vector3(pt.rx, 1.5, pt.rz), 0xf43f5e, 24);
      });
      if (reinforcementToastTimerRef.current !== null) {
        window.clearTimeout(reinforcementToastTimerRef.current);
      }
      reinforcementToastTimerRef.current = window.setTimeout(() => {
        reinforcementToastTimerRef.current = null;
        if (finishedRef.current) return;
        SFX.radioBeep();
        showToast(
          `警报 · 敌军增援空降 (${chosen.length} 名)!`,
          `${reason} — 侧翼重装小队入场！善用掩体并开医疗/弹药箱反击！`,
          'danger',
          3000
        );
      }, 1350);
    };
    spawnReinforcementsFnRef.current = spawnReinforcements;

    breakBossShieldFnRef.current = (fullLayers: number, chipOnly = false) => {
      if (!bossEnemy.alive) return;
      let brokeLayer = false;
      if (chipOnly) {
        shieldChipPool += 1;
        if (shieldChipPool >= 2 && bossEnemy.shieldLayers > 0) {
          shieldChipPool = 0;
          bossEnemy.shieldLayers = Math.max(0, bossEnemy.shieldLayers - 1);
          bossEnemy.stunTimer = Math.max(bossEnemy.stunTimer, 6.5);
          brokeLayer = true;
        }
      } else if (fullLayers > 0) {
        if (bossEnemy.shieldLayers > 0) brokeLayer = true;
        bossEnemy.shieldLayers = Math.max(0, bossEnemy.shieldLayers - fullLayers);
        bossEnemy.stunTimer = Math.max(bossEnemy.stunTimer, 8.5);
        spawnSparks(new THREE.Vector3(bossEnemy.x, 2.5, bossEnemy.z), 0x38bdf8, 42);
      }
      if (bossEnemy.rigHandle) {
        bossEnemy.rigHandle.setShieldActive(bossEnemy.shieldLayers > 0);
      } else if (bossEnemy.shieldDome) {
        bossEnemy.shieldDome.visible = bossEnemy.shieldLayers > 0;
      }
      syncBossHud();
      if (brokeLayer && !reinforcementsTriggeredRef.current) {
        spawnReinforcements('BOSS 护盾遭击穿');
      }
    };

    const raycaster = new THREE.Raycaster();
    const tmpMuzzle = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();
    const tmpAimPoint = new THREE.Vector3();

    const collidesWithObstacle = (nx: number, nz: number) => {
      if (nx < -ARENA_HALF + 0.9 || nx > ARENA_HALF - 0.9 || nz < -ARENA_HALF + 0.9 || nz > ARENA_HALF - 0.9) {
        return true;
      }
      for (const box of obstacles) {
        if (nx > box.minX && nx < box.maxX && nz > box.minZ && nz < box.maxZ) return true;
      }
      return false;
    };

    // Helper: find locked target under center crosshair (or cone assist) — supports Infantry, Ballistic Shield, Tank Boss & Sky Aircraft!
    const findAimedTarget = (ndcX = 0, ndcY = 0) => {
      const aliveHitboxes: THREE.Object3D[] = [];
      for (const e of enemies) {
        if (!e.alive) continue;
        if (e.shieldMesh && e.shieldMesh.visible) aliveHitboxes.push(e.shieldMesh);
        aliveHitboxes.push(e.headHitbox, e.bodyHitbox);
      }
      tmpRayNdc.set(ndcX, ndcY);
      raycaster.setFromCamera(tmpRayNdc, camera);
      const hits = raycaster.intersectObjects(aliveHitboxes, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const en = enemies[hitObj.userData.enemyId as number];
        if (en && en.alive) {
          const isShieldHit = Boolean(hitObj.userData.isShield);
          return {
            enemy: en,
            point: hits[0].point,
            isHead: !isShieldHit && Boolean(hitObj.userData.isHead || hitObj.userData.isWeakPoint),
            isShieldHit,
          };
        }
      }

      // Generous mobile-friendly reticle cone lock (supports sky aircraft up to 46m!)
      const isPortrait = camera.aspect < 1.0;
      let bestDist = isPortrait ? (adsRef.current ? 0.17 : 0.24) : adsRef.current ? 0.14 : 0.17;
      let bestEn: Enemy3D | null = null;
      let bestHead = false;
      for (const en of enemies) {
        if (!en.alive) continue;
        const distW = Math.hypot(en.x - player.x, en.z - player.z);
        const maxDist = en.unitKind === 'aircraft' ? 46 : 36;
        if (distW > maxDist) continue;
        const headY =
          en.unitKind === 'aircraft'
            ? en.y - 0.35
            : en.unitKind === 'tank'
              ? 2.25
              : en.archetypeId === 'scout_drone'
                ? 2.15
                : en.isBoss
                  ? 2.38
                  : en.isElite
                    ? 1.98
                    : 1.72;
        const chestY =
          en.unitKind === 'aircraft'
            ? en.y
            : en.unitKind === 'tank'
              ? 1.45
              : en.archetypeId === 'scout_drone'
                ? 2.45
                : en.isBoss
                  ? 1.58
                  : en.isElite
                    ? 1.32
                    : 1.18;
        tmpProj.set(en.x, headY, en.z).project(camera);
        if (tmpProj.z > -1 && tmpProj.z < 1) {
          const hd = Math.hypot(tmpProj.x - ndcX, tmpProj.y - ndcY);
          if (hd < bestDist * 0.72) {
            bestDist = hd;
            bestEn = en;
            bestHead = true;
            continue;
          }
        }
        tmpProj.set(en.x, chestY, en.z).project(camera);
        if (tmpProj.z > -1 && tmpProj.z < 1) {
          const cd = Math.hypot(tmpProj.x - ndcX, tmpProj.y - ndcY);
          if (cd < bestDist) {
            bestDist = cd;
            bestEn = en;
            bestHead = false;
          }
        }
      }
      if (bestEn) {
        const ty = bestHead
          ? bestEn.unitKind === 'aircraft'
            ? bestEn.y - 0.35
            : bestEn.unitKind === 'tank'
              ? 2.25
              : bestEn.archetypeId === 'scout_drone'
                ? 2.15
                : bestEn.isBoss
                  ? 2.38
                  : 1.74
          : bestEn.unitKind === 'aircraft'
            ? bestEn.y
            : bestEn.unitKind === 'tank'
              ? 1.45
              : bestEn.archetypeId === 'scout_drone'
                ? 2.45
                : bestEn.isBoss
                  ? 1.58
                  : 1.22;
        tmpAimPoint.set(bestEn.x, ty, bestEn.z);
        return { enemy: bestEn, point: tmpAimPoint, isHead: bestHead, isShieldHit: false };
      }
      return null;
    };

    // Live 3D Tactical Gadget Executor (Frag, Smoke, Recon Arrow, Combat Stim, EMP C4)
    executeGadget3DFnRef.current = (id: TacticalGadgetId): boolean => {
      if (pausedRef.current || finishedRef.current) return false;
      const forwardDir = new THREE.Vector3();
      camera.getWorldDirection(forwardDir);
      const powerMul = 1 + (dmgBonusRef.current + stageDmgBoostRef.current) / 100;

      if (id === 'frag_grenade') {
        const aimed = findAimedTarget(0, 0);
        const blastPos = aimed
          ? aimed.point.clone()
          : new THREE.Vector3(
              Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.x + forwardDir.x * 12)),
              Math.max(0.25, Math.min(9, 1.4 + forwardDir.y * 12)),
              Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.z + forwardDir.z * 12))
            );
        activeFX.push(createFragExplosionFX(scene, blastPos));
        SFX.fragExplode();
        recoilPitch = Math.min(0.14, recoilPitch + 0.06);

        let hitCount = 0;
        let killCount = 0;
        let totalDealt = 0;
        for (const en of enemies) {
          if (!en.alive) continue;
          const dist3D = Math.hypot(en.x - blastPos.x, en.y + 1.1 - blastPos.y, en.z - blastPos.z);
          const dist2D = Math.hypot(en.x - blastPos.x, en.z - blastPos.z);
          const inBlast = en.unitKind === 'aircraft' ? dist3D <= 13.5 : dist2D <= 11.5;
          if (!inBlast) continue;

          hitCount += 1;
          let dmg = Math.round(280 * powerMul);
          if (en.isBoss && en.shieldLayers > 0) {
            dmg = Math.round(dmg * 0.35);
          } else if (en.isBoss && en.stunTimer > 0) {
            dmg = Math.round(dmg * 1.5);
          }
          en.hp = Math.max(0, en.hp - dmg);
          en.hitFlash = 0.35;
          if (!en.isBoss) en.stunTimer = Math.max(en.stunTimer, 2.0);
          totalDealt += dmg;
          if (en.isBoss) syncBossHud();
          if (en.hp <= 0) {
            killCount += 1;
            handleEnemyDefeated(en, false, '破片手榴弹');
          }
        }
        if (hitCount > 0) {
          setHitmarker('headshot');
          hitmarkerTimer = 0.35;
          flashDmgPopup(`破片高爆 -${totalDealt}!`, 'crit');
        }
        showToast(
          '破片手榴弹引爆!',
          hitCount > 0
            ? `命中 ${hitCount} 目标 · 造成 ${totalDealt} 高爆伤害${killCount > 0 ? ` · 击杀 ${killCount}` : ''}`
            : '高爆破片清空前方掩体区域！',
          'gold',
          2000
        );
        return true;
      }

      if (id === 'smoke_grenade') {
        const horizLen = Math.hypot(forwardDir.x, forwardDir.z) || 1;
        const sx = Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.x + (forwardDir.x / horizLen) * 3.5));
        const sz = Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.z + (forwardDir.z / horizLen) * 3.5));
        activeFX.push(createSmokeCloudFX(scene, new THREE.Vector3(sx, 0, sz), 4.8, 8.0));
        SFX.smokeHiss();
        smokeSecRef.current = 8;
        setSmokeSec(8);
        showToast(
          '战术烟雾幕墙展开 (8s)!',
          '烟幕隐身生效：敌军、坦克与战机失去锁定，无法开火，快安全跑去开箱！',
          'cyan',
          2400
        );
        return true;
      }

      if (id === 'recon_arrow') {
        activeFX.push(createReconPulseFX(scene, new THREE.Vector3(player.x, 1.4, player.z), 30));
        SFX.reconPulse();
        const reconDuration = Math.round(
          12 + (loadoutBonusesRef.current.scanDurationBonusSec || 0)
        );
        reconSecRef.current = reconDuration;
        setReconSec(reconDuration);
        showToast(
          `猎鹰侦察扫描脉冲 (${reconDuration}s)!`,
          '全图雷达高亮宝箱与敌军 · 击中弱点核心/爆头暴击伤害 +35%！',
          'cyan',
          2400
        );
        return true;
      }

      if (id === 'combat_stim') {
        SFX.stimInject();
        setHp((cur) => Math.min(100, cur + 55));
        setArmor((cur) => Math.min(maxArmorRef.current, cur + 40));
        stimSecRef.current = 8;
        setStimSec(8);
        showToast(
          '激素医疗针注射成功!',
          '+55 生命 · +40 护甲 · 8 秒疾跑移速 +30%！',
          'gold',
          2200
        );
        return true;
      }

      if (id === 'emp_c4') {
        const target =
          (bossEnemy.alive ? bossEnemy : null) ||
          enemies.find((e) => e.alive && e.unitKind === 'aircraft') ||
          enemies.find((e) => e.alive && e.isElite) ||
          null;
        const empPos = target
          ? new THREE.Vector3(target.x, target.unitKind === 'aircraft' ? target.y : 1.8, target.z)
          : new THREE.Vector3(
              Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.x + forwardDir.x * 10)),
              1.6,
              Math.max(-ARENA_HALF + 2, Math.min(ARENA_HALF - 2, player.z + forwardDir.z * 10))
            );
        activeFX.push(createEmpC4DetonationFX(scene, empPos));
        SFX.empDetonate();

        let brokeShield = false;
        if (bossEnemy.alive) {
          if (bossEnemy.shieldLayers > 0) brokeShield = true;
          breakBossShieldFnRef.current?.(1, false);
          bossEnemy.stunTimer = Math.max(bossEnemy.stunTimer, 5.5);
          syncBossHud();
        }
        if (brokeShield) {
          addStylePoints(60);
          pushKillfeed('EMP 破盾成功 · BOSS 护盾震碎', 'gold');
        }

        let stunnedCount = 0;
        const empLoadoutMul = 1 + (loadoutBonusesRef.current.empChargeBonus || 0);
        const empDmg = Math.round(240 * powerMul * empLoadoutMul);
        for (const en of enemies) {
          if (!en.alive) continue;
          const dist = Math.hypot(en.x - empPos.x, en.z - empPos.z);
          if (dist <= 20 || en.isBoss || en.unitKind === 'aircraft') {
            en.stunTimer = Math.max(en.stunTimer, 5.5);
            stunnedCount += 1;
            if (en.unitKind === 'aircraft' || (en.unitKind === 'tank' && en.shieldLayers === 0) || en.isElite) {
              const dealt = en.isBoss && en.shieldLayers > 0 ? Math.round(empDmg * 0.2) : empDmg;
              en.hp = Math.max(0, en.hp - dealt);
              if (en.isBoss) syncBossHud();
              if (en.hp <= 0) handleEnemyDefeated(en, false, '电磁破甲C4');
            }
          }
        }
        setHitmarker('headshot');
        hitmarkerTimer = 0.35;
        flashDmgPopup(brokeShield ? 'EMP 破盾 + 瘫痪 5.5s!' : 'EMP 电磁瘫痪 5.5s!', 'crit');
        showToast(
          brokeShield ? '电磁破甲C4 · BOSS/坦克护盾震碎!' : '电磁破甲C4 引爆!',
          `强电磁脉冲瘫痪 ${stunnedCount} 个机械/重装目标 5.5 秒并造成破甲重创！`,
          'gold',
          2600
        );
        return true;
      }

      return false;
    };

    // Player Live Fire Function (finite tactical reserve ammo + crate resupply + Boss shield gating!)
    const fireWeapon = (clientX?: number, clientY?: number) => {
      if (pausedRef.current || finishedRef.current) return;
      const nowMs = performance.now();

      // Enforce finite reserve ammo — cracking supply crates is essential to stay armed!
      if (ammoRef.current <= 0) {
        const allCratesOpened = cratesRef.current.every((c) => c.opened);
        if (allCratesOpened) {
          // Anti-softlock safety ONLY if 100% of crates on the map are already opened
          if (nowMs - lastEmergencyAmmoAtRef.current > 3000) {
            lastEmergencyAmmoAtRef.current = nowMs;
            addAmmo(12);
            SFX.craft();
            showToast('全图宝箱已清 · 总部空投应急弹匣!', '+12 应急弹药，一鼓作气终结敌军！', 'cyan', 2000);
          }
          return;
        }
        stopAutoFire();
        if (nowMs - lastDryFireToastRef.current > 1100) {
          lastDryFireToastRef.current = nowMs;
          SFX.ammoEmpty();
          flashDmgPopup('弹药耗尽 · 跟随箭头开箱!', 'shield');
          showToast('弹药耗尽！', '跟随金色指引箭头，开启地面 AR 光环补给箱补弹！', 'danger', 2200);
        }
        return;
      }

      const nextAmmo = Math.max(0, ammoRef.current - 1);
      ammoRef.current = nextAmmo;
      setAmmo(nextAmmo);
      const usedOvercharge = overchargeRoundsRef.current > 0;
      if (usedOvercharge) {
        const nextOc = Math.max(0, overchargeRoundsRef.current - 1);
        overchargeRoundsRef.current = nextOc;
        setOverchargeRounds(nextOc);
      }
      if (nextAmmo === 0 && !cratesRef.current.every((c) => c.opened)) {
        lastDryFireToastRef.current = nowMs;
        showToast('最后一发已打空！', '按 R 触发主动换弹，或靠近地面 AR 光环补给箱按 F 补弹！', 'danger', 2200);
      }

      const wp = weaponRef.current;
      const wpVariant = wp.modelVariant || wp.id || wp.archetype;
      const isDragonShotgun = Boolean(wp.pelletCount && wp.pelletCount > 1);
      const isK437Blade = wpVariant === 'k437_blade';
      SFX.weaponFire(resolveWeaponFireProfile(wp));
      recoilZ = Math.min(0.24, recoilZ + 0.075 * (wp.recoilKick || 1));
      recoilPitch = Math.min(0.16, recoilPitch + 0.045 * (wp.recoilKick || 1));
      boltSlide = 1.0;
      flashLife = 0.065;
      crosshairSpread = Math.min(22, crosshairSpread + (adsRef.current ? 3.2 : 6.8));
      muzzleFlashLight.intensity = isDragonShotgun ? 24 : 18;
      muzzleStarGroup.visible = weaponRig.visible;
      muzzleStarGroup.rotation.z = Math.random() * Math.PI * 2;
      spawnShellCasing(player.yaw);

      let ndcX = 0;
      let ndcY = 0;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        const rect = renderer.domElement.getBoundingClientRect();
        ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        ndcY = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      }

      if (weaponRig.visible) {
        builtWeapon.muzzlePoint.getWorldPosition(tmpMuzzle);
      } else {
        tmpMuzzle.copy(camera.position).add(new THREE.Vector3(0, -0.14, 0));
      }

      const target = findAimedTarget(ndcX, ndcY) || (ndcX !== 0 || ndcY !== 0 ? findAimedTarget(0, 0) : null);
      const mpBlaster = mpMode ? getMpSafeBlasterInfo(wp.id) : null;
      const tracerHex = mpMode
        ? ammoBoostRef.current > 0
          ? 0xf5c85c
          : parseInt((mpBlaster?.accentHex || '#38bdf8').replace('#', ''), 16) || 0x38bdf8
        : ammoBoostRef.current > 0
          ? 0x38bdf8
          : isDragonShotgun
            ? 0xf97316
            : skinRef.current.id !== 'default'
              ? skinRef.current.tracerHex
              : parseInt(wp.accentColor.replace('#', ''), 16) || 0xfbbf24;

      const spawnDragonPelletFan = (centerPoint: THREE.Vector3, count: number) => {
        const dist = Math.max(3, tmpMuzzle.distanceTo(centerPoint));
        const spread = Math.min(1.65, dist * 0.075);
        for (let p = 0; p < count; p++) {
          const ang = (p / count) * Math.PI * 2 + Math.random() * 0.45;
          const r = p === 0 ? 0 : spread * (0.55 + Math.random() * 0.45);
          const pelletEnd = new THREE.Vector3(
            centerPoint.x + Math.cos(ang) * r,
            Math.max(0.15, centerPoint.y + Math.sin(ang) * r * 0.65),
            centerPoint.z + Math.sin(ang) * r * 0.35
          );
          spawnTracer(
            tmpMuzzle,
            pelletEnd,
            mpMode ? (p % 2 === 0 ? 0x38bdf8 : 0xf5c85c) : p % 2 === 0 ? 0xf97316 : 0xfde047,
            p === 0
          );
        }
        spawnSparks(centerPoint, mpMode ? 0x38bdf8 : 0xf97316, 22);
      };

      if (target && target.enemy.alive) {
        const { enemy, point, isHead, isShieldHit } = target;
        if (isDragonShotgun && wp.pelletCount) {
          spawnDragonPelletFan(point, wp.pelletCount);
        } else {
          spawnTracer(
            tmpMuzzle,
            point,
            isShieldHit ? 0x38bdf8 : isHead ? 0xfde047 : tracerHex,
            mpMode || ammoBoostRef.current > 0 || isK437Blade
          );
        }

        // Ballistic Shield Breacher frontal block: metallic blue/yellow sparks & ricochet!
        if (isShieldHit) {
          spawnSparks(point, 0x38bdf8, 14);
          spawnSparks(point, 0xfde047, 10);
        } else {
          spawnSparks(
            point,
            mpMode
              ? isHead
                ? 0xf5c85c
                : 0x38bdf8
              : isK437Blade
                ? isHead
                  ? 0xfef08a
                  : 0xfb7185
                : isHead
                  ? 0xfde047
                  : 0xff9248,
            isHead ? 28 : isK437Blade ? 22 : 16
          );
        }

        const baseGunDmg =
          wpVariant === 'railgun' || wpVariant === 'wp-railgun'
            ? 96
            : wpVariant === 'awm' || wpVariant === 'wp-diamond'
              ? 92
              : wpVariant === 'm870_dragon'
                ? 82
                : wpVariant === 'k437_blade'
                  ? 68
                  : wpVariant === 'scarh' || wpVariant === 'wp-scar'
                    ? 62
                    : wpVariant === 'hk416' || wpVariant === 'wp-iron'
                      ? 52
                      : wpVariant === 'vector_pulse'
                        ? 44
                        : wpVariant === 'mp5' || wpVariant === 'wp-mp5'
                          ? 42
                          : 46;
        const loadoutDmgPct = loadoutBonusesRef.current.damagePct || 0;
        const powerMul = 1 + (dmgBonusRef.current + stageDmgBoostRef.current + loadoutDmgPct) / 100;
        const overchargeMul = usedOvercharge
          ? techGatesRef.current.hasGoldenApReload
            ? 1.6
            : 1.35
          : 1;
        const overdriveMul = (ammoBoostRef.current > 0 ? 1.55 : 1) * overchargeMul;
        const manualPrecisionMul =
          !autoFireAssistRef.current && techGatesRef.current.canOpticRangefinder ? 1.15 : 1;
        // 2.2x base headshot/weak-point multiplier, boosted up to 2.5x via Reading Optic loadout!
        const isVehicle = enemy.unitKind === 'tank' || enemy.unitKind === 'aircraft';
        const opticHeadshotMul = Math.min(
          2.5,
          2.2 + Math.max(0, ((loadoutBonusesRef.current.headshotMult || 1.2) - 1.2) * 0.46)
        );
        const baseCritMul = isHead
          ? Math.max(opticHeadshotMul, enemy.weakpointBonus || 2.2)
          : 1;
        const reconCritMul = isHead && reconSecRef.current > 0 ? 1.35 : 1;

        let finalDmg = Math.round(
          baseGunDmg *
            powerMul *
            overdriveMul *
            baseCritMul *
            reconCritMul *
            (isHead ? manualPrecisionMul : 1)
        );
        let dmgTone: 'normal' | 'crit' | 'shield' = isHead || usedOvercharge ? 'crit' : 'normal';
        let popupLabel = isHead
          ? isVehicle
            ? mpMode
              ? `精准共振 -${finalDmg}!`
              : `弱点暴击 -${finalDmg}!`
            : mpMode
              ? `精准共振 -${finalDmg}!`
              : `爆头 ${opticHeadshotMul.toFixed(1)}× -${finalDmg}!`
          : usedOvercharge
            ? mpMode
              ? `超频脉冲 -${finalDmg}`
              : `超频穿甲 -${finalDmg}`
            : isDragonShotgun
              ? mpMode
                ? `扇阵脉冲 -${finalDmg}`
                : `龙息齐射 -${finalDmg}`
              : `-${finalDmg}`;
        let shieldBlocked = false;

        if (isShieldHit) {
          const penRatio = usedOvercharge ? 0.45 : isK437Blade || isDragonShotgun ? 0.35 : 0.14;
          finalDmg = Math.max(3, Math.round(finalDmg * penRatio));
          dmgTone = 'shield';
          shieldBlocked = true;
          popupLabel = mpMode
            ? `护盾偏转 -${finalDmg}（瞄核心或星能球破盾!）`
            : `防爆盾弹开 -${finalDmg}（瞄头部/侧翼或手雷破盾!）`;
        } else if (enemy.isBoss && enemy.shieldLayers > 0) {
          // Hard Boss Shield Gating scaled by parent combatDifficulty (Overcharge +12% pen!)
          const baseChip = diffTuning.bossShieldChipRatio + (usedOvercharge ? 0.12 : 0);
          const shieldChipRatio = isK437Blade
            ? Math.min(0.65, baseChip * 1.2)
            : isDragonShotgun
              ? Math.min(0.6, baseChip * 1.1)
              : baseChip;
          finalDmg = Math.max(4, Math.round(finalDmg * shieldChipRatio));
          dmgTone = 'shield';
          shieldBlocked = true;
          popupLabel = isK437Blade
            ? `剑意破盾 +20% -${finalDmg}（开破盾箱/C4更快!）`
            : `护盾免疫 -${finalDmg}（开破盾箱或电磁C4!）`;
          if (nowMs - lastShieldWarnToastRef.current > 2400) {
            lastShieldWarnToastRef.current = nowMs;
            showToast('BOSS 护盾激活！', '跟随金色箭头开启【破盾箱】或引爆电磁C4击穿护盾！', 'gold', 2100);
          }
        } else if (enemy.isBoss && enemy.stunTimer > 0) {
          const stunMul = isK437Blade ? 2.4 : 2.2;
          finalDmg = Math.round(finalDmg * stunMul);
          dmgTone = 'crit';
          popupLabel = isK437Blade ? `剑意连斩破盾 -${finalDmg}!` : `破盾虚弱暴击 -${finalDmg}!`;
        }

        enemy.hp = Math.max(0, enemy.hp - finalDmg);
        enemy.hitFlash = 0.25;
        setHitmarker(shieldBlocked ? 'hit' : isHead || dmgTone === 'crit' ? 'headshot' : 'hit');
        hitmarkerTimer = 0.28;
        flashDmgPopup(popupLabel, dmgTone);
        if (shieldBlocked) {
          SFX.ricochet();
        } else if (isHead) {
          SFX.headshot();
          addStylePoints(35);
        } else {
          SFX.hit(dmgTone === 'crit' ? 5 : 2);
          if (usedOvercharge) addStylePoints(10);
        }
        triggerHitWordSpeechRef.current(enemy.hp <= 0);
        if (enemy.isBoss) syncBossHud();

        if (enemy.hp <= 0) {
          handleEnemyDefeated(enemy, isHead);
        }
      } else {
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
        const farPoint = camera.position.clone().addScaledVector(raycaster.ray.direction, isDragonShotgun ? 20 : 42);
        if (isDragonShotgun && wp.pelletCount) {
          spawnDragonPelletFan(farPoint, wp.pelletCount);
        } else {
          spawnTracer(tmpMuzzle, farPoint, tracerHex);
        }
      }
    };

    fireFnRef.current = fireWeapon;

    const addLookDelta = (dx: number, dy: number) => {
      if (pausedRef.current || finishedRef.current) return;
      const sensX = adsRef.current ? 0.0022 : 0.0044;
      const sensY = adsRef.current ? 0.0017 : 0.0032;
      player.yaw -= dx * sensX;
      // Allow looking up ~50 deg (0.88 rad) so players can aim cleanly at Gunships & Jet Drones overhead!
      player.pitch = Math.max(-0.42, Math.min(0.88, player.pitch - dy * sensY));
    };
    addLookFnRef.current = addLookDelta;

    // ==================== ZERO-CONFLICT PC FPS (POINTER LOCK + RMB-DRAG / LMB-HOLD FIRE) & MOBILE LOOK ====================
    const dom = renderer.domElement;
    let lookPointerId: number | null = null;
    let lookStartX = 0;
    let lookStartY = 0;
    let lookLastX = 0;
    let lookLastY = 0;
    let lookDragged = false;
    let rmbPointerId: number | null = null;
    let rmbStartX = 0;
    let rmbStartY = 0;
    let rmbLastX = 0;
    let rmbLastY = 0;
    let rmbDragged = false;
    let lmbHolding = false;

    const requestCanvasPointerLock = () => {
      if (isTouch || pausedRef.current || finishedRef.current) return;
      try {
        dom.requestPointerLock?.();
      } catch {
        // Fallback right-drag + left-hold remains 100% playable
      }
    };
    requestPointerLockFnRef.current = requestCanvasPointerLock;

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      pointerLockedRef.current = locked;
      setPointerLocked(locked);
      if (!locked) {
        lmbHolding = false;
        stopAutoFire();
      }
    };

    const onLockedMouseMove = (e: MouseEvent) => {
      if (!pointerLockedRef.current || pausedRef.current || finishedRef.current) return;
      // Clamp sudden browser pointer-lock spikes
      const mx = Math.max(-90, Math.min(90, e.movementX || 0));
      const my = Math.max(-90, Math.min(90, e.movementY || 0));
      addLookDelta(mx * 0.72, my * 0.72);
    };

    const tryClickCrateAtClient = (clientX: number, clientY: number): boolean => {
      const rect = dom.getBoundingClientRect();
      const tx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ty = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      tmpRayNdc.set(tx, ty);
      raycaster.setFromCamera(tmpRayNdc, camera);
      const crateHits = raycaster.intersectObjects(crateHitboxes, false);
      if (crateHits.length > 0) {
        const cIdx = crateHits[0].object.userData.crateIndex as number;
        const c3 = crates3D[cIdx];
        if (c3 && !c3.opened && Math.hypot(player.x - c3.x, player.z - c3.z) <= 7.8) {
          openCrateModalRef.current?.(cIdx);
          return true;
        }
      }
      return false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finishedRef.current) return;

      // Desktop Mouse Controls — ZERO LMB drag-vs-shoot conflict!
      if (e.pointerType === 'mouse') {
        if (e.button === 2) {
          e.preventDefault();
          if (pointerLockedRef.current) {
            setAdsActive((v) => !v);
            return;
          }
          // Unlocked desktop fallback: Right-drag smoothly turns camera; quick right-click toggles ADS!
          rmbPointerId = e.pointerId;
          rmbStartX = e.clientX;
          rmbStartY = e.clientY;
          rmbLastX = e.clientX;
          rmbLastY = e.clientY;
          rmbDragged = false;
          return;
        }
        if (e.button === 0) {
          // If unlocked & clicking directly onto an unopened crate within range, open it!
          if (!pointerLockedRef.current && tryClickCrateAtClient(e.clientX, e.clientY)) {
            return;
          }
          // Immediate press-and-hold continuous firing — NEVER swallowed by mouse micro-jitter!
          lmbHolding = true;
          startContinuousFire();
          return;
        }
        return;
      }

      // Mobile Touch Controls: dedicated screen-drag look + tap-on-crate (no accidental shots!)
      if (e.pointerId === joyPointerIdRef.current || e.pointerId === firePointerIdRef.current) return;
      setShowMobileGuide(false);
      lookPointerId = e.pointerId;
      lookStartX = e.clientX;
      lookStartY = e.clientY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      lookDragged = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pausedRef.current || finishedRef.current) return;
      if (rmbPointerId !== null && e.pointerId === rmbPointerId) {
        const dx = e.clientX - rmbLastX;
        const dy = e.clientY - rmbLastY;
        rmbLastX = e.clientX;
        rmbLastY = e.clientY;
        if (Math.hypot(e.clientX - rmbStartX, e.clientY - rmbStartY) > 6) {
          rmbDragged = true;
        }
        addLookDelta(dx, dy);
        return;
      }
      if (lookPointerId !== e.pointerId) return;
      const dx = e.clientX - lookLastX;
      const dy = e.clientY - lookLastY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 7) {
        lookDragged = true;
      }
      addLookDelta(dx, dy);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (lmbHolding && e.pointerType === 'mouse' && e.button === 0) {
        lmbHolding = false;
        stopAutoFire();
      }
      if (rmbPointerId !== null && e.pointerId === rmbPointerId) {
        rmbPointerId = null;
        if (!rmbDragged && !pausedRef.current) {
          setAdsActive((v) => !v);
        }
        return;
      }
      if (lookPointerId !== e.pointerId) return;
      lookPointerId = null;
      if (!lookDragged && !pausedRef.current) {
        tryClickCrateAtClient(e.clientX, e.clientY);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onLockedMouseMove, { passive: true });
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    dom.addEventListener('contextmenu', onContextMenu);

    const resizeObs = new ResizeObserver(() => {
      const nw = Math.max(300, host.clientWidth);
      const nh = Math.max(240, host.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
    });
    resizeObs.observe(host);

    // ==================== MAIN 60FPS GAMEPLAY LOOP ====================
    let rafId = 0;
    let disposed = false;
    let signaledFirstFrame = false;
    let lastNow = performance.now();
    let lastAttrSync = 0;
    let lastLockSync = 0;
    let lastMinimapSync = 0;
    let lastMobileAutoFireAt = 0;
    let cachedMmCanvas: HTMLCanvasElement | null = null;
    let cachedMmCtx: CanvasRenderingContext2D | null = null;
    const tmpWaypointProj = new THREE.Vector3();

    let isHostVisible = true;
    let renderedFrames = 0;
    let emaFrameMs = 12;
    let slowFrameStreak = 0;
    let currentDpr = renderer.getPixelRatio();

    const animate = (now: number) => {
      if (disposed || document.hidden || !isHostVisible) {
        rafId = 0;
        lastNow = now;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const frameStartMs = performance.now();
      const dt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      const t = now * 0.001;
      const isNarrow = camera.aspect < 1.15;

      // Clear any held movement/look state immediately when paused (crate modal or pause menu)
      if (pausedRef.current || finishedRef.current) {
        lookPointerId = null;
        rmbPointerId = null;
        if (lmbHolding) {
          lmbHolding = false;
          stopAutoFire();
        }
        joyPointerIdRef.current = null;
        joyVecRef.current = { x: 0, y: 0 };
        for (const k of Object.keys(keysRef.current)) keysRef.current[k] = false;
      }

      // Player Movement (Keyboard WASD + Shift Sprint + Tactical Slide + Q/E Peek-Lean + Mobile Joystick)
      let isMovingNow = false;
      if (!pausedRef.current && !finishedRef.current) {
        const ks = keysRef.current;
        const turnSpeed = 2.05;
        if (ks.ArrowLeft) player.yaw += turnSpeed * dt;
        if (ks.ArrowRight) player.yaw -= turnSpeed * dt;

        if (slideDodgeTimerRef.current > 0) {
          slideDodgeTimerRef.current = Math.max(0, slideDodgeTimerRef.current - dt);
        }

        if (slideTimerRef.current > 0) {
          slideTimerRef.current = Math.max(0, slideTimerRef.current - dt);
          const slideEase = 0.55 + (slideTimerRef.current / 0.62) * 1.4;
          const slideSpeed = 12.8 * slideEase;
          const svx = slideDirRef.current.x * slideSpeed * dt;
          const svz = slideDirRef.current.z * slideSpeed * dt;
          if (!collidesWithObstacle(player.x + svx, player.z)) player.x += svx;
          if (!collidesWithObstacle(player.x, player.z + svz)) player.z += svz;
          isMovingNow = true;
        } else {
          let forward = 0;
          let strafe = 0;
          if (ks.KeyW || ks.ArrowUp) forward += 1;
          if (ks.KeyS || ks.ArrowDown) forward -= 1;
          if (ks.KeyD) strafe += 1;
          if (ks.KeyA) strafe -= 1;

          forward += -joyVecRef.current.y;
          strafe += joyVecRef.current.x;

          const mag = Math.hypot(forward, strafe);
          if (mag > 0.06) {
            isMovingNow = true;
            const norm = mag > 1 ? 1 / mag : 1;
            const isSprinting = Boolean(ks.ShiftLeft || ks.ShiftRight) && !adsRef.current;
            const stimMul = stimSecRef.current > 0 ? 1.3 : 1;
            const sprintMul = isSprinting ? 1.28 : 1;
            const speed = (adsRef.current ? 4.6 : 7.8) * stimMul * sprintMul * norm;
            const sinY = Math.sin(player.yaw);
            const cosY = Math.cos(player.yaw);
            const vx = (-sinY * forward + cosY * strafe) * speed * dt;
            const vz = (-cosY * forward - sinY * strafe) * speed * dt;

            const beforeX = player.x, beforeZ = player.z;
            if (!collidesWithObstacle(player.x + vx, player.z)) player.x += vx;
            if (!collidesWithObstacle(player.x, player.z + vz)) player.z += vz;
            const distance = Math.hypot(player.x - beforeX, player.z - beforeZ);
            if (distance > 0) {
              const fast = stimSecRef.current > 0 || isSprinting;
              strideRemaining -= distance;
              if (strideRemaining <= 0) {
                SFX.footstep(fast);
                strideRemaining = adsRef.current ? 2.36 : fast ? 2.85 : 3.06;
              }
              walkBob += dt * (fast ? 14 : 11);
            }
          }
        }
      }

      if (now - lastAttrSync > 100) {
        lastAttrSync = now;
        host.dataset.playerX = player.x.toFixed(2);
        host.dataset.playerZ = player.z.toFixed(2);
        host.dataset.playerYaw = player.yaw.toFixed(3);
        host.dataset.ammo = String(ammoRef.current);
        host.dataset.maxAmmo = String(maxAmmoRef.current);
        host.dataset.bossShields = String(bossEnemy.shieldLayers);
        host.dataset.bossDefeated = bossEnemy.alive ? '0' : '1';
        host.dataset.openedCrates = String(cratesRef.current.filter((c) => c.opened).length);
        host.dataset.minCrates = String(Math.min(cratesRef.current.length, stageDef.minCratesToExtract || 4));
        host.dataset.reinforcementsSpawned = reinforcementsTriggeredRef.current ? '1' : '0';
        host.dataset.hasTank = bossEnemy.unitKind === 'tank' ? '1' : '0';
        host.dataset.aircraftAlive = String(
          enemies.filter((e) => e.unitKind === 'aircraft' && e.alive).length
        );
        host.dataset.smokeActive = smokeSecRef.current > 0 ? '1' : '0';
        host.dataset.reconActive = reconSecRef.current > 0 ? '1' : '0';
        host.dataset.stimActive = stimSecRef.current > 0 ? '1' : '0';
        host.dataset.mapId = mapId;
        host.dataset.weatherId = weatherId;
        host.dataset.difficulty = diffTuning.id;
      }

      // Tick AAA-Mobile Battlefield Environment & Dynamic Weather (rain/snow/sandstorm/aurora/radar — 0 GC!)
      envHandle.update(dt, t);

      // Tactical Peek-Lean (Q Left / E Right: +/-0.42m lateral, +/-8.5 deg roll) & Slide Drop (Y -0.44m, +/-3.8 deg roll)
      const rawLeanInput =
        !pausedRef.current && !finishedRef.current
          ? (keysRef.current.KeyE ? 1 : 0) - (keysRef.current.KeyQ ? 1 : 0)
          : 0;
      if (rawLeanInput !== 0 && !techGatesRef.current.canSlideLean) {
        if (now - lastTechLockToastRef.current > 2400) {
          lastTechLockToastRef.current = now;
          SFX.ammoEmpty();
          showToast(
            '「战术滑铲 / 侧身探头」待解锁',
            '完成 1 次语法构装任务即可永久装备！',
            'gold',
            2400
          );
        }
      }
      const wantLean = techGatesRef.current.canSlideLean ? rawLeanInput : 0;
      leanLerp += (wantLean - leanLerp) * Math.min(1, dt * 13);
      const wantSlideDrop = slideTimerRef.current > 0 ? 0.44 : 0;
      slideDrop += (wantSlideDrop - slideDrop) * Math.min(1, dt * 14);
      const slideRoll = (slideDrop / 0.44) * 0.066 * slideRollSignRef.current; // +/-3.8 deg

      let camX = player.x;
      let camZ = player.z;
      if (Math.abs(leanLerp) > 0.01) {
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const lx = player.x + rightX * leanLerp * 0.42;
        const lz = player.z + rightZ * leanLerp * 0.42;
        if (!collidesWithObstacle(lx, lz)) {
          camX = lx;
          camZ = lz;
        }
      }

      camera.position.set(
        camX,
        1.65 - slideDrop + Math.sin(walkBob) * (slideTimerRef.current > 0 ? 0.008 : 0.032),
        camZ
      );
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch + recoilPitch * 0.35;
      camera.rotation.z = -leanLerp * 0.148 + slideRoll; // +/-8.5 deg lean + +/-3.8 deg slide roll

      const wantFov = adsRef.current ? 28 : slideTimerRef.current > 0 ? 68 : 62;
      if (Math.abs(wantFov - camera.fov) > 0.05) {
        camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 13);
        camera.updateProjectionMatrix();
      }

      adsLerp += ((adsRef.current ? 1 : 0) - adsLerp) * Math.min(1, dt * 13);
      weaponRig.visible = adsLerp < 0.72;

      recoilZ *= Math.exp(-14 * dt);
      recoilPitch *= Math.exp(-12 * dt);
      boltSlide = Math.max(0, boltSlide - dt * 8);

      // Dynamic Ballistic Crosshair Spread (expands on fire/move, contracts smoothly in ADS!)
      const targetSpread = adsRef.current
        ? 0
        : slideTimerRef.current > 0
          ? 7.5
          : isMovingNow
            ? 4.2
            : 0;
      crosshairSpread += (targetSpread - crosshairSpread) * Math.min(1, dt * 10);
      if (crosshairElRef.current) {
        crosshairElRef.current.style.setProperty(
          '--reticle-spread',
          `${Math.max(0, Math.min(22, crosshairSpread)).toFixed(1)}px`
        );
      }

      // 60FPS Active Reload Bar Cursor Sweep
      const curReload = activeReloadRef.current;
      if (curReload) {
        const prog = (performance.now() - curReload.startAt) / curReload.durationMs;
        if (activeReloadCursorRef.current) {
          activeReloadCursorRef.current.style.left = `${Math.min(100, Math.max(0, prog * 100)).toFixed(1)}%`;
        }
        if (prog >= 1) {
          activeReloadRef.current = null;
          setActiveReloadState(null);
          addAmmo(Math.max(6, Math.round(ammoCfg.max * 0.3)));
          SFX.craft();
        }
      }

      tmpHipPos.set(
        isNarrow ? builtWeapon.hipOffset.x * 0.56 : builtWeapon.hipOffset.x * 0.88,
        builtWeapon.hipOffset.y + 0.015,
        builtWeapon.hipOffset.z + 0.04
      );
      tmpWpPos.lerpVectors(tmpHipPos, builtWeapon.adsOffset, adsLerp);
      weaponRig.position.set(
        tmpWpPos.x + Math.cos(walkBob * 0.5) * 0.008 * (1 - adsLerp),
        tmpWpPos.y + Math.abs(Math.sin(walkBob)) * 0.01 * (1 - adsLerp),
        tmpWpPos.z + recoilZ
      );
      weaponRig.rotation.set(recoilPitch, isNarrow ? 0.06 : 0.03, -leanLerp * 0.06);
      builtWeapon.boltGroup.position.z = boltSlide * 0.075;
      animateWeaponCosmetics3D(builtWeapon, t, false);

      // Update pooled spinning brass shell casings (0 per-frame allocations)
      for (let s = 0; s < shellPool.length; s++) {
        const sh = shellPool[s];
        if (sh.life <= 0) continue;
        sh.life -= dt;
        if (sh.life <= 0) {
          sh.mesh.visible = false;
          continue;
        }
        sh.vy -= 13.5 * dt;
        sh.mesh.position.x += sh.vx * dt;
        sh.mesh.position.y += sh.vy * dt;
        sh.mesh.position.z += sh.vz * dt;
        if (sh.mesh.position.y < 0.02) {
          sh.mesh.position.y = 0.02;
          sh.vy = Math.abs(sh.vy) * 0.32;
          sh.vx *= 0.65;
          sh.vz *= 0.65;
        }
        sh.mesh.rotation.x += sh.rx * dt;
        sh.mesh.rotation.y += sh.ry * dt;
      }

      if (flashLife > 0) {
        flashLife = Math.max(0, flashLife - dt);
        muzzleFlashLight.intensity = Math.max(0, muzzleFlashLight.intensity - dt * 280);
        muzzleStarGroup.visible = weaponRig.visible && flashLife > 0.004;
      } else {
        muzzleFlashLight.intensity = 0;
        muzzleStarGroup.visible = false;
      }
      if (hitmarkerTimer > 0) {
        hitmarkerTimer = Math.max(0, hitmarkerTimer - dt);
        if (hitmarkerTimer === 0) setHitmarker('none');
      }
      if (damageTimer > 0) {
        damageTimer = Math.max(0, damageTimer - dt);
        if (damageTimer === 0) setDamageFlash(false);
      }

      // Live Center Reticle Target Lock HUD + Real-Time Laser Rangefinder (~12Hz, 0 per-frame React spam!)
      if (!pausedRef.current && now - lastLockSync > 85) {
        lastLockSync = now;
        const aimed = findAimedTarget(0, 0);
        if (rangefinderTextRef.current) {
          if (!techGatesRef.current.canOpticRangefinder) {
            rangefinderTextRef.current.textContent = 'LOCK';
          } else if (aimed) {
            const distM = camera.position.distanceTo(aimed.point);
            rangefinderTextRef.current.textContent = `${distM.toFixed(1)}m`;
          } else {
            // Estimate clean ground/horizon laser distance along sightline
            const pitchDown = -Math.sin(camera.rotation.x);
            const groundDist = pitchDown > 0.04 ? Math.min(95, 1.65 / pitchDown) : 64.0;
            rangefinderTextRef.current.textContent = `${groundDist.toFixed(1)}m`;
          }
        }
        const nextKey = aimed
          ? `${aimed.enemy.id}:${aimed.isHead ? 1 : 0}:${Math.round((aimed.enemy.hp / aimed.enemy.maxHp) * 100)}:${aimed.enemy.shieldLayers}:${aimed.enemy.stunTimer > 0 ? 1 : 0}`
          : 'none';
        if (nextKey !== lastLockKey) {
          lastLockKey = nextKey;
          if (aimed) {
            setAimLock({
              locked: true,
              isHead: aimed.isHead,
              name: aimed.enemy.name,
              roleBadge: aimed.enemy.roleBadge,
              hpPct: Math.max(1, Math.round((aimed.enemy.hp / aimed.enemy.maxHp) * 100)),
              isBoss: aimed.enemy.isBoss,
              shieldLayers: aimed.enemy.shieldLayers,
              stunned: aimed.enemy.stunTimer > 0,
            });
          } else {
            setAimLock({
              locked: false,
              isHead: false,
              name: '',
              roleBadge: undefined,
              hpPct: 0,
              isBoss: false,
              shieldLayers: 0,
              stunned: false,
            });
          }
        }
        // Mobile effortless 2-thumb Auto-Fire-on-Target-Lock (never wastes ammo on immune Boss shield!)
        if (
          isTouch &&
          autoFireAssistRef.current &&
          !finishedRef.current &&
          aimed &&
          aimed.enemy.alive &&
          ammoRef.current > 0 &&
          !(aimed.enemy.isBoss && aimed.enemy.shieldLayers > 0)
        ) {
          const autoInterval = Math.max(210, ammoCfg.fireIntervalMs + 40);
          if (now - lastMobileAutoFireAt >= autoInterval) {
            lastMobileAutoFireAt = now;
            fireWeapon();
          }
        }
      }

      // Animate Supply Crates (flat AR ring rotation + blinking military IR lid LED) & Unified 7.2m Proximity
      let nearestIdx = -1;
      let nearestDist = 7.2;
      const reconActive = reconSecRef.current > 0;
      const reconRingScale = reconActive ? 1.18 + Math.sin(t * 6.5) * 0.1 : 1.0;
      for (const c3 of crates3D) {
        const wantLid = c3.opened ? -1.65 : 0;
        c3.openAngle += (wantLid - c3.openAngle) * Math.min(1, dt * 6);
        c3.lidPivot.rotation.x = c3.openAngle;
        if (!c3.opened) {
          if (c3.arRing) {
            c3.arRing.rotation.y += dt * (reconActive ? 1.5 : 0.65);
            c3.arRing.scale.set(reconRingScale, 1, reconRingScale);
          }
          if (c3.ringMat) {
            c3.ringMat.opacity = reconActive
              ? 0.72 + Math.sin(t * 7 + c3.index) * 0.16
              : 0.48 + Math.sin(t * 2.8 + c3.index) * 0.12;
          }
          if (c3.irLedMat) {
            // Crisp military strobe blink cadence (~1.4 Hz)
            const blink = Math.sin(t * 8.5 + c3.index * 1.7) > 0.25 ? 1.0 : 0.18;
            c3.irLedMat.opacity = blink;
          }
          const d = Math.hypot(player.x - c3.x, player.z - c3.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearestIdx = c3.index;
          }
        }
      }
      if (nearestIdx !== lastNearbyIdx) {
        lastNearbyIdx = nearestIdx;
        setNearbyCrateIdx(nearestIdx);
      }

      // 60FPS Screen-Projected Directional Objective Waypoint Chevron (zero React re-renders!)
      const wpEl = waypointElRef.current;
      const wpTxt = waypointTextRef.current;
      if (wpEl && wpTxt) {
        if (pausedRef.current || finishedRef.current) {
          wpEl.style.opacity = '0';
        } else {
          const openedNow = crates3D.filter((c) => c.opened).length;
          const reqCrates = Math.min(crates3D.length, stageDef.minCratesToExtract || 4);
          const findNearestCrate = (filter?: (c: Crate3D) => boolean): Crate3D | null => {
            let best: Crate3D | null = null;
            let bestD = Infinity;
            for (const c of crates3D) {
              if (c.opened) continue;
              if (filter && !filter(c)) continue;
              const dd = Math.hypot(c.x - player.x, c.z - player.z);
              if (dd < bestD) {
                bestD = dd;
                best = c;
              }
            }
            return best;
          };

          let tx = EXTRACT_POS.x;
          let ty = 1.4;
          let tz = EXTRACT_POS.z;
          let tag = mpMode ? '星门撤离' : '绿烟撤离';
          let accent = '#2dd48a';

          if (ammoRef.current <= 0) {
            const c = findNearestCrate();
            if (c) {
              tx = c.x;
              tz = c.z;
              tag = '补弹箱';
              accent = '#f59e0b';
            }
          } else if (bossEnemy.alive && bossEnemy.shieldLayers > 0) {
            const shieldCrate =
              findNearestCrate(
                (c) => c.supplyType === 'shield_breaker' || c.supplyType === 'mythic_vault'
              ) || findNearestCrate();
            if (shieldCrate) {
              tx = shieldCrate.x;
              tz = shieldCrate.z;
              tag = '破盾箱';
              accent = '#e2b86b';
            }
          } else if (openedNow < reqCrates) {
            const c = findNearestCrate();
            if (c) {
              tx = c.x;
              tz = c.z;
              tag = '补给箱';
              accent = '#38bdf8';
            }
          } else if (bossEnemy.alive) {
            tx = bossEnemy.x;
            ty = bossEnemy.unitKind === 'tank' ? 2.4 : 2.1;
            tz = bossEnemy.z;
            tag = 'BOSS';
            accent = '#f43f5e';
          }

          const distM = Math.max(1, Math.round(Math.hypot(tx - player.x, tz - player.z)));
          tmpWaypointProj.set(tx, ty, tz).project(camera);
          const inFront = tmpWaypointProj.z > -1 && tmpWaypointProj.z < 1;
          let sx = (tmpWaypointProj.x * 0.5 + 0.5) * 100;
          let sy = (-tmpWaypointProj.y * 0.5 + 0.5) * 100;

          // Compute signed horizontal bearing so behind-camera targets pin cleanly to left/right edge
          const fwdX = -Math.sin(player.yaw);
          const fwdZ = -Math.cos(player.yaw);
          const rightX = Math.cos(player.yaw);
          const rightZ = -Math.sin(player.yaw);
          const relX = tx - player.x;
          const relZ = tz - player.z;
          const dotFwd = relX * fwdX + relZ * fwdZ;
          const dotRight = relX * rightX + relZ * rightZ;

          let labelText = `◆ ${tag} ${distM}m`;
          if (!inFront || dotFwd < 0 || sx < 10 || sx > 90 || sy < 16 || sy > 78) {
            const pinRight = dotRight >= 0;
            sx = pinRight ? 90 : 10;
            sy = Math.max(24, Math.min(68, inFront ? sy : 46));
            labelText = pinRight ? `${tag} ${distM}m ▶` : `◀ ${distM}m ${tag}`;
          } else {
            sx = Math.max(12, Math.min(88, sx));
            sy = Math.max(18, Math.min(76, sy));
          }

          wpEl.style.opacity = '1';
          wpEl.style.left = `${sx.toFixed(1)}%`;
          wpEl.style.top = `${sy.toFixed(1)}%`;
          wpEl.style.borderColor = accent;
          wpEl.style.color = accent;
          wpTxt.textContent = labelText;
        }
      }

      // Gently rotate extraction LZ stencil ticks & animate layered rising green smoke flare plume
      padRing.rotation.y = t * 0.24;
      flareEmber.scale.setScalar(0.88 + Math.sin(t * 16) * 0.18);
      for (const puff of extractSmokePuffs) {
        const life = (puff.phase + t * puff.speed) % 1;
        const heightY = 0.3 + life * 5.2;
        const sway = Math.sin(t * 1.4 + puff.phase * 12) * 0.24 * life;
        puff.sprite.position.set(
          flareOriginX + life * puff.driftX * 2.2 + sway,
          heightY,
          flareOriginZ + life * puff.driftZ * 2.2
        );
        const s = puff.baseScale * (0.45 + life * 2.35);
        puff.sprite.scale.set(s, s, 1);
        const fadeIn = Math.min(1, life * 5.0);
        const fadeOut = Math.max(0, 1 - Math.pow(life, 1.45));
        puff.mat.opacity = 0.42 * fadeIn * fadeOut;
      }

      const onPad = Math.hypot(player.x - EXTRACT_POS.x, player.z - EXTRACT_POS.z) < 4.0;
      if (onPad !== lastAtPad) {
        lastAtPad = onPad;
        setAtExtractPad(onPad);
      }

      // Animate Articulated Infantry Archetypes, 3D Tank Boss & Orbiting Aircraft (100% frozen when paused!)
      const dmgScale = (stageDef.enemyDamageScale || 1) * diffTuning.enemyDmgMul;
      const smokeHidden = smokeSecRef.current > 0;
      tmpPlayerWorld.set(player.x, 1.5, player.z);

      for (const en of enemies) {
        if (!en.alive) {
          if (!pausedRef.current && !en.isBoss && en.unitKind === 'infantry' && bossEnemy.alive) {
            en.respawnTimer -= dt;
            if (en.respawnTimer <= 0 && Math.hypot(en.homeX - player.x, en.homeZ - player.z) >= 8.5) {
              en.alive = true;
              en.hp = en.maxHp;
              en.x = en.homeX;
              en.z = en.homeZ;
              en.root.position.set(en.x, 0, en.z);
              en.root.visible = true;
              if (en.rigHandle?.laserBeam) en.rigHandle.laserBeam.visible = false;
            }
          }
          continue;
        }

        if (en.hitFlash > 0) {
          en.hitFlash = Math.max(0, en.hitFlash - dt * 1.6);
          en.rigHandle?.setHitFlash(en.hitFlash > 0 ? Math.min(1, en.hitFlash * 4) : 0);
        }
        if (en.fireAnimTimer && en.fireAnimTimer > 0) {
          en.fireAnimTimer = Math.max(0, en.fireAnimTimer - dt);
        }

        if (!pausedRef.current && !finishedRef.current) {
          const isStunned = en.stunTimer > 0;
          if (isStunned) {
            en.stunTimer = Math.max(0, en.stunTimer - dt);
            if (en.isBoss && en.stunTimer === 0) syncBossHud();
          }

          // ---------- 3D AIRCRAFT (GUNSHIP / JET DRONE) ORBIT & AERIAL STRAFE ----------
          if (en.unitKind === 'aircraft' && en.aircraftRig && en.orbitCenter) {
            animateAircraftRig(
              en.aircraftRig,
              dt,
              t,
              en.orbitCenter,
              en.orbitRadius || 13,
              en.orbitAltitude || 7.2,
              isStunned
            );
            en.x = en.aircraftRig.root.position.x;
            en.y = en.aircraftRig.root.position.y;
            en.z = en.aircraftRig.root.position.z;

            if (!isStunned && !smokeHidden) {
              const distPlayer = Math.hypot(player.x - en.x, player.z - en.z);
              if (distPlayer < 32) {
                en.fireCooldown -= dt;
                if (en.fireCooldown <= 0) {
                  const stageRateBoost = Math.max(0.68, 1 - stageDef.stage * 0.05);
                  en.fireCooldown =
                    (en.aircraftVariant === 'jet_drone' ? 2.2 : 1.9) * stageRateBoost + Math.random() * 0.6;
                  en.aircraftRig.muzzlePoint.getWorldPosition(tmpEnemyMuzzle);
                  tmpEnemyTo.set(
                    player.x + (Math.random() - 0.5) * 0.9,
                    1.35 + (Math.random() - 0.5) * 0.35,
                    player.z
                  );
                  spawnTracer(
                    tmpEnemyMuzzle,
                    tmpEnemyTo,
                    en.aircraftVariant === 'jet_drone' ? 0x38bdf8 : 0xc084fc,
                    true
                  );
                  SFX.aircraftPass();

                  const hitChance =
                    (en.aircraftVariant === 'jet_drone' ? 0.58 : 0.62) *
                    (slideDodgeTimerRef.current > 0 ? 0.35 : 1);
                  if (Math.random() < hitChance) {
                    SFX.damage();
                    setDamageFlash(true);
                    damageTimer = 0.28;
                    const armorDmg = Math.round(18 * dmgScale);
                    const hpDmg = Math.round(14 * dmgScale);
                    setArmor((prevA) => {
                      if (prevA >= armorDmg) return prevA - armorDmg;
                      const bleed = hpDmg + Math.round((armorDmg - prevA) * 0.5);
                      setHp((prevHp) => {
                        const nextHp = Math.max(0, prevHp - bleed);
                        if (nextHp === 0) {
                          window.setTimeout(() => medevacTriggerRef.current?.(), 150);
                        }
                        return nextHp;
                      });
                      return 0;
                    });
                  }
                }
              }
            }
          } else if (en.unitKind === 'tank' && en.tankRig) {
            // ---------- 3D MAIN BATTLE TANK BOSS (TURRET TRACKING + CANNON FIRE) ----------
            en.tankRecoil = Math.max(0, (en.tankRecoil || 0) - dt * 2.6);
            if (!isStunned) {
              const distPlayer = Math.hypot(player.x - en.x, player.z - en.z);
              // Tank prowls smoothly along the north courtyard patrol arc
              en.patrolAngle += dt * 0.32;
              const nx = en.homeX + Math.sin(en.patrolAngle) * en.patrolRadius;
              const nz = en.homeZ + Math.cos(en.patrolAngle * 0.7) * 2.1;
              if (!collidesWithObstacle(nx, nz)) {
                const dx = nx - en.x;
                const dz = nz - en.z;
                en.x = nx;
                en.z = nz;
                en.root.position.set(en.x, 0, en.z);
                if (Math.hypot(dx, dz) > 0.001) {
                  const wantHullYaw = Math.atan2(dx, dz);
                  en.root.rotation.y += (wantHullYaw - en.root.rotation.y) * Math.min(1, dt * 2.2);
                }
              }

              if (!smokeHidden && distPlayer < 30) {
                en.fireCooldown -= dt;
                if (en.fireCooldown <= 0) {
                  const stageRateBoost = Math.max(0.65, 1 - stageDef.stage * 0.055);
                  en.fireCooldown = 1.65 * stageRateBoost + Math.random() * 0.45;
                  en.tankRecoil = 1.0;
                  en.tankRig.muzzlePoint.getWorldPosition(tmpEnemyMuzzle);
                  tmpEnemyTo.set(
                    player.x + (Math.random() - 0.5) * 0.7,
                    1.35 + (Math.random() - 0.5) * 0.3,
                    player.z
                  );
                  spawnTracer(tmpEnemyMuzzle, tmpEnemyTo, 0xf59e0b, true);
                  SFX.tankCannon();

                  if (Math.random() < 0.72 * (slideDodgeTimerRef.current > 0 ? 0.35 : 1)) {
                    SFX.damage();
                    setDamageFlash(true);
                    damageTimer = 0.32;
                    const armorDmg = Math.round(30 * dmgScale);
                    const hpDmg = Math.round(24 * dmgScale);
                    setArmor((prevA) => {
                      if (prevA >= armorDmg) return prevA - armorDmg;
                      const bleed = hpDmg + Math.round((armorDmg - prevA) * 0.5);
                      setHp((prevHp) => {
                        const nextHp = Math.max(0, prevHp - bleed);
                        if (nextHp === 0) {
                          window.setTimeout(() => medevacTriggerRef.current?.(), 150);
                        }
                        return nextHp;
                      });
                      return 0;
                    });
                  }
                }
              }
            }
            animateTankRig(
              en.tankRig,
              dt,
              t,
              smokeHidden ? null : tmpPlayerWorld,
              isStunned,
              en.tankRecoil || 0
            );
          } else {
            // ---------- 6 ARTICULATED APEX LEXICON ENEMY ARCHETYPES (enemyModels3D.ts) ----------
            let animState: EnemyAnimState = 'patrol';
            let moveSpeed = 0;

            if (isStunned) {
              animState = 'hit';
              if (en.rigHandle?.laserBeam) en.rigHandle.laserBeam.visible = false;
            } else {
              const distPlayer = Math.hypot(player.x - en.x, player.z - en.z);
              const engageDist =
                en.archetypeId === 'sniper_ghost'
                  ? 29
                  : en.isBoss
                    ? 27
                    : en.isElite
                      ? 22.5
                      : 19.5;
              if (!smokeHidden && distPlayer < engageDist) {
                const faceAng = Math.atan2(player.x - en.x, player.z - en.z);
                en.root.rotation.y = faceAng;
                animState = en.fireAnimTimer && en.fireAnimTimer > 0 ? 'fire' : 'aim';

                // Sniper Ghost laser aiming telegraph activates cleanly 0.9s before firing!
                if (en.rigHandle?.laserBeam) {
                  en.rigHandle.laserBeam.visible = en.fireCooldown < 0.95;
                }

                // Elites, Boss & Shield Breachers actively advance to pressure the player!
                const shouldAdvance =
                  (en.isElite || en.isBoss || en.archetypeId === 'shield_breacher') &&
                  en.archetypeId !== 'sniper_ghost' &&
                  distPlayer > 7.8;
                if (shouldAdvance) {
                  const step = en.speed * 0.62 * dt;
                  const nx = en.x + Math.sin(faceAng) * step;
                  const nz = en.z + Math.cos(faceAng) * step;
                  if (!collidesWithObstacle(nx, nz)) {
                    en.x = nx;
                    en.z = nz;
                    en.root.position.set(en.x, 0, en.z);
                    moveSpeed = en.speed * 0.62;
                  }
                }

                en.fireCooldown -= dt;
                if (en.fireCooldown <= 0) {
                  const stageRateBoost = Math.max(0.62, 1 - stageDef.stage * 0.065);
                  const baseCd =
                    en.archetypeId === 'sniper_ghost'
                      ? 2.25
                      : en.isBoss
                        ? 1.2
                        : en.isElite
                          ? 1.45
                          : 1.75;
                  en.fireCooldown = baseCd * stageRateBoost + Math.random() * 0.4;
                  en.fireAnimTimer = 0.24;
                  animState = 'fire';

                  const muzzleY =
                    en.archetypeId === 'scout_drone' ? 2.15 : en.isBoss ? 2.1 : 1.38;
                  tmpEnemyFrom.set(en.x, muzzleY, en.z);
                  tmpEnemyTo.set(
                    player.x + (Math.random() - 0.5) * 0.6,
                    1.35 + (Math.random() - 0.5) * 0.28,
                    player.z
                  );
                  const enemyTracerColor =
                    en.archetypeId === 'sniper_ghost'
                      ? 0x10b981
                      : en.isBoss
                        ? 0xf59e0b
                        : 0xf43f5e;
                  spawnTracer(
                    tmpEnemyFrom,
                    tmpEnemyTo,
                    enemyTracerColor,
                    en.isBoss || en.archetypeId === 'sniper_ghost'
                  );

                  SFX.incoming(en.x - player.x, en.z - player.z, player.yaw, en.archetypeId === 'sniper_ghost');

                  // Real incoming damage scaled by parent combatDifficulty & archetype damageMultiplier!
                  const hitChance =
                    en.archetypeId === 'sniper_ghost'
                      ? 0.68
                      : en.isBoss
                        ? 0.74
                        : en.isElite
                          ? 0.64
                          : 0.56;
                  if (Math.random() < hitChance * (slideDodgeTimerRef.current > 0 ? 0.35 : 1)) {
                    SFX.damage();
                    setDamageFlash(true);
                    damageTimer = 0.28;
                    const archDmgMul = en.damageMultiplier || 1;
                    const armorDmg = Math.round((en.isBoss ? 24 : en.isElite ? 19 : 14) * archDmgMul * dmgScale);
                    const hpDmg = Math.round((en.isBoss ? 18 : en.isElite ? 14 : 11) * archDmgMul * dmgScale);
                    setArmor((prevA) => {
                      if (prevA >= armorDmg) return prevA - armorDmg;
                      const bleed = hpDmg + Math.round((armorDmg - prevA) * 0.5);
                      setHp((prevHp) => {
                        const nextHp = Math.max(0, prevHp - bleed);
                        if (nextHp === 0) {
                          window.setTimeout(() => medevacTriggerRef.current?.(), 150);
                        }
                        return nextHp;
                      });
                      return 0;
                    });
                  }
                }
              } else {
                if (en.rigHandle?.laserBeam) en.rigHandle.laserBeam.visible = false;
                en.patrolAngle += dt * (en.speed / Math.max(2.2, en.patrolRadius));
                const nx = en.homeX + Math.cos(en.patrolAngle) * en.patrolRadius;
                const nz = en.homeZ + Math.sin(en.patrolAngle) * en.patrolRadius;
                if (!collidesWithObstacle(nx, nz)) {
                  const dx = nx - en.x;
                  const dz = nz - en.z;
                  en.x = nx;
                  en.z = nz;
                  en.root.position.set(en.x, 0, en.z);
                  en.root.rotation.y = Math.atan2(dx, dz);
                  moveSpeed = en.speed;
                }
              }
            }

            if (en.rigHandle) {
              if (en.hitFlash > 0.14 && animState !== 'fire') animState = 'hit';
              animateEnemy3D(en.rigHandle, dt, t, animState, moveSpeed);
            }
          }
        }

        const hpFrac = Math.max(0.01, en.hp / en.maxHp);
        en.hpBarFill.scale.x = hpFrac;
        en.hpBarFill.position.x = -(1 - hpFrac) * 0.53;
        en.hpBarGroup.lookAt(camera.position);
      }

      // Tick active 3D Tactical Gadget FX handles (pause while quiz modal is open)
      if (!pausedRef.current && !finishedRef.current) {
        for (let i = activeFX.length - 1; i >= 0; i--) {
          if (!activeFX[i].update(dt)) {
            activeFX.splice(i, 1);
          }
        }
      }

      // Tracers & Sparks (shared tracerUnitGeo & sparkMatCache are disposed on unmount, never per particle!)
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          scene.remove(tr.mesh);
          (tr.mesh.material as THREE.Material).dispose();
          tracers.splice(i, 1);
          continue;
        }
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = tr.life / tr.maxLife;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          sparks.splice(i, 1);
          continue;
        }
        sp.vy -= 16 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y = Math.max(0.04, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
      }

      // Live Tactical Minimap Radar (throttled to ~13Hz with cached 2D context for 60fps mobile perf!)
      if (!pausedRef.current && now - lastMinimapSync > 75) {
        const mm = minimapRef.current;
        if (mm) {
          if (mm !== cachedMmCanvas) {
            cachedMmCanvas = mm;
            cachedMmCtx = mm.getContext('2d');
          }
          const ctx = cachedMmCtx;
          if (ctx) {
            lastMinimapSync = now;
            const S = mm.width;
            const toMap = (v: number) => ((v + ARENA_HALF) / (ARENA_HALF * 2)) * (S - 10) + 5;
            ctx.clearRect(0, 0, S, S);
            ctx.fillStyle = reconSecRef.current > 0 ? 'rgba(6, 26, 40, 0.92)' : 'rgba(8, 13, 22, 0.9)';
            ctx.fillRect(0, 0, S, S);

            ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
            for (const box of obstacles) {
              const x1 = toMap(box.minX + 0.65);
              const z1 = toMap(box.minZ + 0.65);
              const x2 = toMap(box.maxX - 0.65);
              const z2 = toMap(box.maxZ - 0.65);
              ctx.fillRect(x1, z1, Math.max(2, x2 - x1), Math.max(2, z2 - z1));
            }

            // Helipad H
            const hx = toMap(EXTRACT_POS.x);
            const hz = toMap(EXTRACT_POS.z);
            ctx.fillStyle = '#2dd48a';
            ctx.beginPath();
            ctx.arc(hx, hz, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#071510';
            ctx.font = 'bold 8px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('H', hx, hz);

            // Unopened Supply Crates
            for (const c3 of crates3D) {
              if (c3.opened) continue;
              const cx = toMap(c3.x);
              const cz = toMap(c3.z);
              ctx.fillStyle = CRATE_SUPPLY_META[c3.supplyType].cssColor;
              ctx.fillRect(cx - 2.5, cz - 2.5, 5, 5);
              if (reconSecRef.current > 0) {
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(cx, cz, 4.5 + Math.sin(t * 8) * 1.2, 0, Math.PI * 2);
                ctx.stroke();
              }
            }

            // Enemies, Main Battle Tank Boss & Sky Aircraft Diamonds
            for (const en of enemies) {
              if (!en.alive) continue;
              const ex = toMap(en.x);
              const ez = toMap(en.z);
              if (en.unitKind === 'aircraft') {
                ctx.fillStyle = en.aircraftVariant === 'jet_drone' ? '#38bdf8' : '#e879f9';
                ctx.beginPath();
                ctx.moveTo(ex, ez - 4.4);
                ctx.lineTo(ex + 4.0, ez);
                ctx.lineTo(ex, ez + 4.4);
                ctx.lineTo(ex - 4.0, ez);
                ctx.closePath();
                ctx.fill();
              } else if (en.unitKind === 'tank') {
                ctx.fillStyle = '#facc15';
                ctx.fillRect(ex - 4.5, ez - 4.5, 9, 9);
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 1.2;
                ctx.strokeRect(ex - 4.5, ez - 4.5, 9, 9);
              } else {
                ctx.fillStyle = en.isBoss ? '#facc15' : en.isElite ? '#fb923c' : '#f43f5e';
                ctx.beginPath();
                ctx.arc(ex, ez, en.isBoss ? 4.8 : 2.6, 0, Math.PI * 2);
                ctx.fill();
              }
              if (reconSecRef.current > 0) {
                ctx.strokeStyle = 'rgba(34, 211, 238, 0.8)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(ex, ez, en.isBoss ? 6.8 : 4.6, 0, Math.PI * 2);
                ctx.stroke();
              }
            }

            // Player facing arrow (with smoke veil aura when hidden in smoke!)
            const px = toMap(player.x);
            const pz = toMap(player.z);
            if (smokeSecRef.current > 0) {
              ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
              ctx.beginPath();
              ctx.arc(px, pz, 8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.save();
            ctx.translate(px, pz);
            ctx.rotate(-player.yaw);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(0, -5.5);
            ctx.lineTo(4, 4.5);
            ctx.lineTo(-4, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      composer.render();
      renderedFrames += 1;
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
      if (!signaledFirstFrame) {
        signaledFirstFrame = true;
        setFirstFrameReady(true);
      }
    };

    const syncRoamLoop = () => {
      if (disposed) return;
      if (document.hidden || !isHostVisible) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    const onVisibilityChange = () => {
      syncRoamLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let intersectionObs: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isHostVisible = entry ? entry.isIntersecting : true;
          syncRoamLoop();
        },
        { threshold: 0.01 }
      );
      intersectionObs.observe(host);
    }

    optimizeSceneMaterialsForTier(scene);
    syncRoamLoop();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (intersectionObs) intersectionObs.disconnect();
      resizeObs.disconnect();
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onLockedMouseMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      requestPointerLockFnRef.current = null;
      if (document.pointerLockElement === dom) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
      crateAbortController.abort();
      for (const sw of crateGlbSwaps) sw.cancel();
      crateGlbSwaps.length = 0;
      for (const fx of activeFX) fx.dispose();
      activeFX.length = 0;
      for (const tr of tracers) {
        scene.remove(tr.mesh);
        (tr.mesh.material as THREE.Material).dispose();
      }
      tracers.length = 0;
      for (const sp of sparks) {
        scene.remove(sp.mesh);
      }
      sparks.length = 0;
      for (const mat of sparkMatCache.values()) mat.dispose();
      sparkMatCache.clear();
      sparkGeo.dispose();
      tracerUnitGeo.dispose();
      triggerSlide3DFnRef.current = null;
      for (const sh of shellPool) scene.remove(sh.mesh);
      shellPool.length = 0;
      shellGeo.dispose();
      shellMat.dispose();
      builtWeapon.muzzlePoint.remove(muzzleStarGroup);
      muzzleFlashPlaneGeo.dispose();
      muzzleFlashMat.dispose();
      for (const en of enemies) {
        scene.remove(en.root);
        en.rigHandle?.dispose();
        en.tankRig?.dispose();
        en.aircraftRig?.dispose();
      }
      weaponRig.remove(builtWeapon.root);
      cancelWeaponGlbSwap(builtWeapon);
      disposeBuiltWeapon3D(builtWeapon);
      builtWeaponRef.current = null;
      for (const puff of extractSmokePuffs) {
        scene.remove(puff.sprite);
        puff.mat.dispose();
      }
      extractSmokePuffs.length = 0;
      extractSmokeTex.dispose();
      envHandle.dispose();

      // Dispose all remaining locally-created meshes (crates & LZ smoke flare) while preserving shared module caches
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTexs = new Set<THREE.Texture>();
      const safeDisposeMat = (m: THREE.Material) => {
        if (disposedMats.has(m) || m.userData?.__sharedResource) return;
        disposedMats.add(m);
        const std = m as THREE.MeshStandardMaterial;
        const maps = [
          std.map,
          std.bumpMap,
          std.normalMap,
          std.roughnessMap,
          std.metalnessMap,
          std.emissiveMap,
          std.alphaMap,
          std.aoMap,
        ];
        for (const tex of maps) {
          if (tex && !disposedTexs.has(tex) && !tex.userData?.__sharedResource) {
            disposedTexs.add(tex);
            tex.dispose();
          }
        }
        m.dispose();
      };
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const geo = obj.geometry;
          if (geo && !disposedGeos.has(geo) && !geo.userData?.__sharedResource) {
            disposedGeos.add(geo);
            geo.dispose();
          }
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) safeDisposeMat(m);
          } else if (obj.material) {
            safeDisposeMat(obj.material);
          }
        }
      });

      composer.dispose();
      renderer.dispose();
    };
  }, [
    stageDef,
    mapId,
    weatherId,
    diffTuning,
    ammoCfg.fireIntervalMs,
    ammoCfg.max,
    addAmmo,
    addStylePoints,
    flashDmgPopup,
    pushKillfeed,
    showToast,
    startContinuousFire,
    stopAutoFire,
  ]);

  // Desktop Keyboard Controls (WASD + Shift sprint, Q/E peek-lean, C/Ctrl slide, R active reload, F crate/extract, hold Space burst, 1-5 or G/V/X/H/B gadgets, Esc pause)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (activeCrateIdx !== null) {
          closeCrateModal();
        } else {
          setPauseMenuOpen((open) => !open);
        }
        return;
      }

      if (pauseMenuOpen) return;

      keysRef.current[e.code] = true;

      if (activeCrateIdx !== null && activeCrate) {
        if (quizFeedback && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          if (quizFeedback.ok) closeCrateModal();
          else dismissWrongQuizFeedback();
          return;
        }
        const opts = activeCrate.task.options;
        const isPureChoice =
          activeCrate.task.crateInteractiveType !== 'sentence_build' &&
          activeCrate.task.crateInteractiveType !== 'sentence_surgery' &&
          activeCrate.task.kind !== 'spell';
        if (isPureChoice && opts && !quizFeedback && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < opts.length) handleOptionAnswer(idx);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) startContinuousFire();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        if (nearbyCrateIdx >= 0) {
          openCrateModal(nearbyCrateIdx);
        } else if (atExtractPad && canExtract) {
          triggerExtraction(true, false);
        }
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        if (!e.repeat) triggerActiveReload();
      } else if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        e.preventDefault();
        if (!e.repeat) triggerTacticalSlide();
      } else if (e.code === 'KeyG' || e.code === 'Digit1') {
        e.preventDefault();
        triggerGadget('frag_grenade');
      } else if (e.code === 'KeyV' || e.code === 'Digit2') {
        e.preventDefault();
        triggerGadget('smoke_grenade');
      } else if (e.code === 'KeyX' || e.code === 'Digit3') {
        e.preventDefault();
        triggerGadget('recon_arrow');
      } else if (e.code === 'KeyH' || e.code === 'Digit4') {
        e.preventDefault();
        triggerGadget('combat_stim');
      } else if (e.code === 'KeyB' || e.code === 'Digit5') {
        e.preventDefault();
        triggerGadget('emp_c4');
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      if (e.code === 'Space') {
        stopAutoFire();
      }
    };
    const onBlur = () => {
      keysRef.current = {};
      joyPointerIdRef.current = null;
      joyVecRef.current = { x: 0, y: 0 };
      if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
      stopAutoFire();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Virtual Multi-Touch Joystick Handler (Window-tracked so thumb NEVER drops outside the 96px ring!)
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setShowMobileGuide(false);
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const maxR = 34;
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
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

  const nearbyCrate = nearbyCrateIdx >= 0 ? crates[nearbyCrateIdx] : null;
  const repairDiff =
    repairAttempt && activeCrate?.task.spellTarget
      ? buildLetterDiff(repairAttempt, activeCrate.task.spellTarget)
      : null;
  const bossHpPct = Math.max(0, Math.round((bossHud.hp / Math.max(1, bossHud.maxHp)) * 100));

  // Dynamic 1-line mission objective guidance
  const liveObjective = (() => {
    if (ammo === 0 && openedCount < crates.length) {
      return {
        text: mpLearning
          ? '能量耗尽 · 跟随箭头开启地面 AR 光环补给箱充能'
          : '弹药告急 · 跟随箭头开启地面 AR 光环补给箱补弹',
        color: '#f59e0b',
      };
    }
    if (!bossHud.defeated && bossHud.shieldLayers > 0) {
      return {
        text: mpLearning
          ? `领主护盾 (${bossHud.shieldLayers}层) · 跟随金色箭头开启破盾箱或脉冲破盾`
          : `BOSS 护盾激活 (${bossHud.shieldLayers}层) · 跟随金色箭头开【破盾箱】或电磁C4`,
        color: '#e2b86b',
      };
    }
    if (openedCount < minCratesRequired) {
      return {
        text: mpLearning
          ? `当前目标：解锁能量补给箱 (${openedCount}/${minCratesRequired})`
          : `当前目标：开启补给箱 (${openedCount}/${minCratesRequired})`,
        color: '#7dd3fc',
      };
    }
    if (!bossHud.defeated) {
      return {
        text: bossHud.stunned
          ? mpLearning
            ? '护盾瓦解！集中星能脉冲净化领主 (2.2×)'
            : 'BOSS 破盾虚弱！集火击杀 (2.2× 暴击)'
          : mpLearning
            ? '护盾已碎 · 跟随红色箭头净化战区领主'
            : '护盾已破 · 跟随红色箭头击杀战区 BOSS',
        color: '#fb7185',
      };
    }
    return {
      text: mpLearning
        ? '任务达成 · 跟随绿色箭头前往跃迁撤离点'
        : '任务达成 · 跟随绿色箭头前往绿烟撤离点',
      color: '#2dd48a',
    };
  })();

  // Hide empty x0 gadgets completely to eliminate HUD clutter!
  const visibleGadgets = TACTICAL_GADGETS.filter((spec) => {
    const stock = effectiveGadgetStock[spec.id] || 0;
    const activeSec =
      spec.id === 'smoke_grenade'
        ? smokeSec
        : spec.id === 'recon_arrow'
          ? reconSec
          : spec.id === 'combat_stim'
            ? stimSec
            : 0;
    return stock > 0 || activeSec > 0;
  });

  const isOverlayPaused = activeCrateIdx !== null || pauseMenuOpen;

  return (
    <section className="range3d-stage-shell combat-tall roam3d-shell">
      {/* LIVE 3D FREE-ROAM WEBGL CANVAS */}
      <div className="range3d-canvas-host cursor-grab">
        <div ref={hostRef} className="range3d-webgl-mount" />
        <div
          className={`range3d-boot-veil${firstFrameReady ? ' is-ready' : ''}`}
          aria-hidden={firstFrameReady}
          style={{
            opacity: firstFrameReady ? 0 : 1,
            pointerEvents: 'none',
          }}
        >
          <div className="range3d-boot-veil-inner">
            <span className="range3d-boot-veil-title">
              {mpLearning ? '星域沙箱战区同步中...' : '战术沙箱战区同步中...'}
            </span>
          </div>
        </div>
        {damageFlash && <div className="range3d-damage-rim" aria-hidden="true" />}

        {/* 60FPS SCREEN-PROJECTED DIRECTIONAL OBJECTIVE WAYPOINT CHEVRON */}
        <div
          id="roam-waypoint-badge"
          ref={waypointElRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '32%',
            transform: 'translate(-50%, -50%)',
            zIndex: 14,
            pointerEvents: 'none',
            opacity: 0,
            padding: '3px 9px',
            borderRadius: 999,
            background: 'rgba(11, 15, 22, 0.86)',
            border: '1px solid #e2b86b',
            color: '#e2b86b',
            fontSize: 11.5,
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            whiteSpace: 'nowrap',
            transition: 'opacity 0.14s ease',
          }}
        >
          <span ref={waypointTextRef}>◆ 补给箱</span>
        </div>

        {/* CRYSTAL-CLEAR TRANSPARENT HOLOGRAPHIC ADS SCOPE (0% 3D GUN BLOCKING!) */}
        {!isOverlayPaused && adsActive && (
          <div className="roam3d-ads-scope" aria-hidden="true">
            <div className="roam-scope-ring" />
            <div className="roam-scope-h" />
            <div className="roam-scope-v" />
            <span className="roam-scope-tag">2.4× HOLO · {weapon.code}</span>
          </div>
        )}

        {/* RAZOR-SHARP DYNAMIC BALLISTIC CROSSHAIR + LASER RANGEFINDER + ACTIVE RELOAD BAR */}
        {!isOverlayPaused && (
          <div
            ref={crosshairElRef}
            className={`roam3d-crosshair roam-crosshair-reticle ${aimLock.locked ? 'target-locked' : ''} ${aimLock.isHead ? 'head-locked' : ''} ${hitmarker !== 'none' ? `hm-${hitmarker}` : ''} ${hitmarker === 'headshot' ? 'is-headshot-hit' : ''}`}
            aria-hidden="true"
          >
            <span className="r-ring" />
            <span className="r-top" />
            <span className="r-bottom" />
            <span className="r-left" />
            <span className="r-right" />
            <span className="r-dot" />
            {hitmarker !== 'none' && <span className="r-hitmarker">✕</span>}

            <div
              id="roam-rangefinder"
              style={canOpticRangefinder ? undefined : { opacity: 0.55 }}
            >
              <span ref={rangefinderTextRef}>{canOpticRangefinder ? '24.0m' : 'LOCK'}</span>
            </div>

            {dmgPopup && (
              <div className={`roam3d-dmg-float ${dmgPopup.tone}`}>{dmgPopup.text}</div>
            )}

            {aimLock.locked && (
              <div className={`roam3d-lock-plaque ${aimLock.isHead ? 'head' : ''}`}>
                <span>
                  {aimLock.isHead ? '弱点锁定' : '目标锁定'} · {aimLock.name} ({aimLock.hpPct}%)
                </span>
                {aimLock.isBoss && aimLock.shieldLayers > 0 && (
                  <span className="lock-shield-warn">护盾×{aimLock.shieldLayers} · 开破盾箱!</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* ACTIVE RELOAD TIMING BAR (R ON PC / RELOAD BUTTON ON MOBILE — WIDENED BY GRAMMAR BARREL) */}
        {!isOverlayPaused && activeReloadState && (
          <div id="roam-active-reload-bar" role="status" aria-label="主动换弹校准条">
            <div className="active-reload-label">
              {activeReloadState.missed
                ? '普通换弹中...'
                : isTouchDevice
                  ? '金色区间再点换弹 → 超频 +35%'
                  : '金色区间再按 [R] → 超频穿甲 +35%'}
            </div>
            <div className="active-reload-track">
              <div
                className="active-reload-sweetspot"
                style={{
                  left: `${(activeReloadState.sweetStart * 100).toFixed(1)}%`,
                  width: `${((activeReloadState.sweetEnd - activeReloadState.sweetStart) * 100).toFixed(1)}%`,
                }}
              />
              <div
                ref={activeReloadCursorRef}
                className="active-reload-cursor"
                style={{ left: '0%' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* COMPACT TOP-RIGHT TACTICAL KILLFEED & LIVE COMBAT STYLE RATING (B / A / S / SS / SSS) */}
      {!isOverlayPaused && (killfeed.length > 0 || styleScore >= 20) && (
        <div id="roam-killfeed" aria-live="polite">
          {styleScore >= 20 && (
            <div
              id="roam-style-rank"
              className={
                styleScore >= 240
                  ? 'rank-sss'
                  : styleScore >= 165
                    ? 'rank-ss'
                    : styleScore >= 100
                      ? 'rank-s'
                      : ''
              }
            >
              <span className="style-rank-grade">
                {styleScore >= 240
                  ? 'SSS'
                  : styleScore >= 165
                    ? 'SS'
                    : styleScore >= 100
                      ? 'S'
                      : styleScore >= 55
                        ? 'A'
                        : 'B'}
              </span>
              <span className="style-rank-label">战术评级</span>
            </div>
          )}
          {killfeed.map((kf) => (
            <div key={kf.id} className={`killfeed-item tone-${kf.tone}`}>
              {kf.text}
            </div>
          ))}
        </div>
      )}

      {/* MINIMALIST TOP HUD: COMPACT MINIMAP + SINGLE VITAL ROW + PAUSE/EXTRACT */}
      <div className="roam3d-top-hud">
        <div className="roam3d-radar-wrap">
          <canvas ref={minimapRef} width={84} height={84} className="roam3d-minimap" style={{ width: 84, height: 84 }} />
          <div className="roam3d-stats-col">
            <div className="roam3d-stat-row">
              <span className={`range3d-pill ${hp <= 35 ? 'danger' : 'emerald'}`}>
                <Heart size={12} /> {hp}
              </span>
              <span className="range3d-pill">
                <Shield size={12} /> {armor}
              </span>
              <span
                id="roam-ammo-pill"
                className={`roam3d-ammo-pill ${ammo === 0 ? 'empty' : ammo <= 10 ? 'low' : ''}`}
              >
                <Zap size={12} /> {ammo}/{ammoCfg.max}
              </span>
              <span className={`range3d-pill ${openedCount >= minCratesRequired ? 'emerald' : 'hot'}`}>
                <Package size={12} /> {openedCount}/{minCratesRequired}
              </span>
            </div>
            {(overchargeRounds > 0 || ammoBoostSec > 0 || stageDmgBoostPct > 0 || smokeSec > 0 || reconSec > 0 || stimSec > 0 || aircraftAliveCount > 0) && (
              <div className="roam3d-stat-row">
                {overchargeRounds > 0 && (
                  <span className="range3d-pill hot">
                    <Zap size={11} /> {mpLearning ? '超频脉冲' : '超频穿甲'} ×{overchargeRounds}
                  </span>
                )}
                {ammoBoostSec > 0 && (
                  <span className="range3d-pill emerald">
                    <Flame size={11} /> +55% {ammoBoostSec}s
                  </span>
                )}
                {stageDmgBoostPct > 0 && (
                  <span className="range3d-pill hot">
                    {mpLearning ? '星能' : '火力'}+{stageDmgBoostPct}%
                  </span>
                )}
                {smokeSec > 0 && (
                  <span className="range3d-pill">
                    <Cloud size={11} /> 隐匿 {smokeSec}s
                  </span>
                )}
                {reconSec > 0 && (
                  <span className="range3d-pill emerald">
                    <Radar size={11} /> 弱点+35% {reconSec}s
                  </span>
                )}
                {stimSec > 0 && (
                  <span className="range3d-pill hot">
                    <Syringe size={11} /> 疾跑 {stimSec}s
                  </span>
                )}
                {aircraftAliveCount > 0 && (
                  <span className="range3d-pill danger">
                    <Plane size={11} /> 空中×{aircraftAliveCount}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="range3d-hud-cluster">
          {!isTouchDevice && !isOverlayPaused && isVocabHitReadActive && (
            <button
              id="btn-roam-hit-speech"
              type="button"
              className={`btn btn-sm ${hitReadEnabled ? 'btn-emerald' : 'btn-secondary'}`}
              onClick={() => {
                SFX.click();
                setHitReadEnabled((v) => {
                  const next = !v;
                  if (!next) resetHitWordSpeech(true);
                  return next;
                });
              }}
              title={
                isGrammarPatternHitMode
                  ? '语法沙箱练习：击中目标自动播报本单元黄金句型（英文 + 中文 + 结构色块）'
                  : '单词沙箱练习：击中目标自动朗读英文 + 中文释义'
              }
            >
              <Volume2 size={13} /> {isGrammarPatternHitMode ? '句型朗读' : '击中朗读'}:
              {hitReadEnabled ? '开' : '关'}
            </button>
          )}
          {!isTouchDevice && !isOverlayPaused && (
            <button
              id="btn-roam-fps-lock"
              type="button"
              className={`btn btn-sm ${pointerLocked ? 'btn-emerald' : 'btn-secondary'}`}
              onClick={() => requestPointerLockFnRef.current?.()}
              title="开启鼠标锁定 360° 第一人称视角（Esc 解锁）"
            >
              <Crosshair size={13} /> {pointerLocked ? 'FPS 已锁' : 'FPS 锁屏'}
            </button>
          )}
          {canExtract && (
            <button
              id="btn-roam-quick-extract"
              type="button"
              className="btn btn-emerald btn-sm"
              onClick={() => triggerExtraction(atExtractPad, false)}
            >
              <PlaneTakeoff size={14} /> 胜利撤离
            </button>
          )}
          <button
            id="btn-roam-pause"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setPauseMenuOpen(true)}
          >
            <RotateCcw size={13} /> 暂停
          </button>
        </div>
      </div>

      {/* UNIFIED 1-LINE LIVE OBJECTIVE + SLIM BOSS BAR (ZERO STACKED BANNER CLUTTER!) */}
      {!isOverlayPaused && (
        <div
          id="roam-objective-strip"
          className={`roam3d-boss-bar ${bossHud.stunned ? 'stunned' : ''}`}
          style={{ padding: '6px 12px' }}
        >
          <div className="boss-bar-top" style={{ gap: 8 }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: liveObjective.color,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {liveObjective.text}
            </span>
            {!bossHud.defeated && (
              <span
                className="boss-bar-name"
                style={{ fontSize: 11, color: '#cbd5e1', flexShrink: 0 }}
              >
                <Skull size={11} /> {stageDef.bossName} {bossHpPct}%
              </span>
            )}
          </div>
          {!bossHud.defeated && (
            <div className="boss-bar-track" style={{ marginTop: 4 }}>
              <div className="boss-bar-fill" style={{ width: `${bossHpPct}%` }} />
            </div>
          )}
        </div>
      )}

      {/* VOCAB / GOLDEN GRAMMAR PATTERN HIT-SPEECH FLOATING COMBAT FLASH CHIP */}
      {!isOverlayPaused && hitWordCallout && (
        <div
          id="roam-hit-word-callout"
          key={hitWordCallout.id}
          role="status"
          aria-live="polite"
          style={
            hitWordCallout.mode === 'grammar'
              ? { flexDirection: 'column', alignItems: 'flex-start', gap: 3, maxWidth: 'min(540px, calc(100% - 28px))' }
              : undefined
          }
        >
          {hitWordCallout.mode === 'grammar' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Volume2 size={13} className="hit-word-icon" />
                {hitWordCallout.ruleLabel && (
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: '#0b0f16',
                      background: '#e2b86b',
                      borderRadius: 4,
                      padding: '1px 5px',
                      lineHeight: 1.3,
                    }}
                  >
                    {hitWordCallout.ruleLabel}
                  </span>
                )}
                <strong className="hit-word-en" style={{ fontSize: 13 }}>
                  {hitWordCallout.en}
                </strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingLeft: 19 }}>
                <span className="hit-word-zh" style={{ fontSize: 11.5 }}>
                  {hitWordCallout.zh}
                </span>
                {hitWordCallout.blocks && (
                  <span
                    style={{
                      fontSize: 10.5,
                      color: '#93c5fd',
                      fontFamily: 'var(--font-mono)',
                      opacity: 0.92,
                    }}
                  >
                    · {hitWordCallout.blocks}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <Volume2 size={13} className="hit-word-icon" />
              <strong className="hit-word-en">{hitWordCallout.en}</strong>
              {hitWordCallout.ipa && <span className="hit-word-ipa">{hitWordCallout.ipa}</span>}
              <span className="hit-word-sep">·</span>
              <span className="hit-word-zh">{hitWordCallout.zh}</span>
            </>
          )}
        </div>
      )}

      {/* AUTO-FADING MOBILE TOUCH GUIDE (STRICTLY MOBILE ONLY!) */}
      {isTouchDevice && showMobileGuide && !isOverlayPaused && !callout && (
        <div className="roam3d-mobile-tip">
          {mpLearning
            ? '左摇杆走动 · 右屏滑屏瞄准（已开启准星锁敌自动开火）· 跟随箭头开补给箱！'
            : '左摇杆走动 · 右屏滑屏瞄准（已开启锁敌自动开火）· 跟随箭头开补给箱破盾！'}
        </div>
      )}

      {/* FLOATING CALLOUT BANNER */}
      {callout && !pauseMenuOpen && (
        <div className={`range3d-streak-callout ${callout.tone}`}>
          <div className="streak-title">{callout.title}</div>
          <div className="streak-sub">{callout.sub}</div>
        </div>
      )}

      {/* UNIFIED 7.2M CONTEXT INTERACT BUTTON */}
      {!isOverlayPaused && nearbyCrate && !nearbyCrate.opened && (
        <div className="roam3d-interact-bar">
          <button
            id="btn-roam-open-crate"
            type="button"
            className={`btn ${
              nearbyCrate.supplyType === 'shield_breaker' || nearbyCrate.supplyType === 'mythic_vault'
                ? 'btn-primary'
                : 'btn-emerald'
            } roam3d-interact-btn`}
            onClick={() => openCrateModal(nearbyCrateIdx)}
          >
            <Lock size={16} />
            <span>
              {!isTouchDevice && <span className="roam3d-kbd-prefix">[F] </span>}
              打开{sanitizeTacticalCopyForMp(CRATE_SUPPLY_META[nearbyCrate.supplyType].name)} ·{' '}
              {sanitizeTacticalCopyForMp(CRATE_SUPPLY_META[nearbyCrate.supplyType].effectTag)}
            </span>
          </button>
        </div>
      )}

      {!isOverlayPaused && !nearbyCrate && atExtractPad && canExtract && (
        <div className="roam3d-interact-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button
            id="btn-roam-extract-pad"
            type="button"
            className="btn btn-emerald roam3d-interact-btn"
            onClick={() => triggerExtraction(true, false)}
          >
            <PlaneTakeoff size={16} />
            <span>
              {!isTouchDevice && <span className="roam3d-kbd-prefix">[F] </span>}
              {mpLearning
                ? `启动跃迁光门撤离（+${bagCoins.toLocaleString()}币 + 500 实地奖）`
                : `呼叫直升机安全撤离（+${bagCoins.toLocaleString()}币 + 500 实地奖）`}
            </span>
          </button>
          <button
            id="btn-roam-victory-unit-mission"
            type="button"
            className="btn btn-primary roam3d-interact-btn"
            onClick={launchUnitFullMission}
          >
            <span>
              {mpLearning
                ? '出征本单元六幕星域总攻 → 领典藏星匣'
                : '出征本单元六幕总攻行动 → 领传奇金箱'}
            </span>
          </button>
        </div>
      )}

      {!isOverlayPaused && !nearbyCrate && atExtractPad && !canExtract && (
        <div className="roam3d-interact-bar">
          <div
            className="range3d-pill danger"
            style={{ padding: '8px 14px', fontSize: 12.5, background: 'rgba(13, 19, 29, 0.90)' }}
          >
            <Lock size={14} />
            <span>
              撤离未解锁：
              {!bossHud.defeated ? (mpLearning ? '需先净化领主' : '需先击杀 BOSS') : ''}
              {!bossHud.defeated && openedCount < minCratesRequired ? ' · ' : ''}
              {openedCount < minCratesRequired
                ? `还需解锁 ${minCratesRequired - openedCount} 个补给箱 (${openedCount}/${minCratesRequired})`
                : ''}
            </span>
          </div>
        </div>
      )}

      {/* OWNED-ONLY TACTICAL GADGET BAR (ZERO EMPTY x0 CLUTTER!) */}
      {!isOverlayPaused && visibleGadgets.length > 0 && (
        <div
          id="roam-gadget-bar"
          className="roam3d-gadget-bar"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {visibleGadgets.map((spec) => {
            const meta = ROAM_GADGET_KEYS[spec.id];
            const stock = effectiveGadgetStock[spec.id] || 0;
            const cd = gadgetCooldowns[spec.id] || 0;
            const activeSec =
              spec.id === 'smoke_grenade'
                ? smokeSec
                : spec.id === 'recon_arrow'
                  ? reconSec
                  : spec.id === 'combat_stim'
                    ? stimSec
                    : 0;
            const statusCls =
              activeSec > 0 ? 'active-fx' : cd > 0 ? 'cooldown' : 'ready';
            const GadgetIcon =
              spec.id === 'frag_grenade'
                ? Bomb
                : spec.id === 'smoke_grenade'
                  ? Cloud
                  : spec.id === 'recon_arrow'
                    ? Radar
                    : spec.id === 'combat_stim'
                      ? Syringe
                      : Zap;
            return (
              <button
                key={spec.id}
                id={`btn-gadget-${spec.id}`}
                type="button"
                className={`roam3d-gadget-btn ${statusCls}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerGadget(spec.id);
                }}
                title={`${sanitizeTacticalCopyForMp(spec.name)} [${meta.key}] · ${sanitizeTacticalCopyForMp(spec.effectDesc)}`}
                aria-label={`${sanitizeTacticalCopyForMp(spec.name)}（剩余 ${stock}）`}
              >
                {!isTouchDevice && <span className="roam3d-gadget-key">{meta.key}</span>}
                <GadgetIcon size={16} color={spec.color} />
                <span className="roam3d-gadget-label">
                  {sanitizeTacticalCopyForMp(meta.shortLabel)}
                </span>
                <span className="roam3d-gadget-count">
                  {activeSec > 0 ? `${activeSec}s` : cd > 0 ? `${cd}s` : stock}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* STRICTLY MOBILE-ONLY DUAL-THUMB TOUCH CONTROLS + 1-TAP AUTO-FIRE ASSIST */}
      {!isOverlayPaused && isTouchDevice && (
        <>
          <div
            id="roam-joystick"
            className="roam3d-joystick"
            onPointerDown={handleJoyDown}
            aria-label="移动摇杆"
          >
            <span className="roam3d-joy-pip up" aria-hidden="true">▲</span>
            <span className="roam3d-joy-pip down" aria-hidden="true">▼</span>
            <span className="roam3d-joy-pip left" aria-hidden="true">◀</span>
            <span className="roam3d-joy-pip right" aria-hidden="true">▶</span>
            <div ref={joyKnobRef} className="roam3d-joy-knob">
              <span>移动</span>
            </div>
          </div>

          <div className="roam3d-action-pad">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {isVocabHitReadActive && (
                  <button
                    id="btn-roam-hit-speech"
                    type="button"
                    className={`btn btn-sm ${hitReadEnabled ? 'btn-emerald' : 'btn-secondary'}`}
                    style={{
                      minHeight: 32,
                      padding: '3px 9px',
                      fontSize: 11,
                      borderRadius: 999,
                      whiteSpace: 'nowrap',
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      SFX.click();
                      setHitReadEnabled((v) => {
                        const next = !v;
                        if (!next) resetHitWordSpeech(true);
                        return next;
                      });
                    }}
                  >
                    <Volume2 size={12} /> 朗读:{hitReadEnabled ? '开' : '关'}
                  </button>
                )}
                <button
                  id="btn-roam-autofire"
                  type="button"
                  className={`btn btn-sm ${autoFireAssist || !canOpticRangefinder ? 'btn-secondary' : 'btn-emerald'}`}
                  style={{
                    minHeight: 32,
                    padding: '3px 9px',
                    fontSize: 11,
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (!canOpticRangefinder) {
                      SFX.ammoEmpty();
                      showToast(
                        '「激光测距 + 精准手控」待解锁',
                        '完成 1 次阅读密文任务即可永久装备！',
                        'gold',
                        2400
                      );
                      return;
                    }
                    SFX.click();
                    setAutoFireAssist((v) => !v);
                  }}
                >
                  {!canOpticRangefinder ? (
                    <>
                      <Lock size={11} /> 精准手控
                    </>
                  ) : autoFireAssist ? (
                    '辅助自动'
                  ) : (
                    '精准手动 +15%'
                  )}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  id="btn-roam-slide"
                  type="button"
                  className={`btn btn-sm ${!canSlideLean || slideCooldownSec > 0 ? 'btn-secondary' : 'btn-primary'}`}
                  disabled={canSlideLean && slideCooldownSec > 0}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    triggerTacticalSlide();
                  }}
                  aria-label={canSlideLean ? '战术滑铲规避' : '战术滑铲（待解锁）'}
                >
                  {!canSlideLean ? (
                    <>
                      <Lock size={11} /> 滑铲
                    </>
                  ) : slideCooldownSec > 0 ? (
                    `滑铲 ${slideCooldownSec.toFixed(1)}s`
                  ) : (
                    '滑铲'
                  )}
                </button>
                <button
                  id="btn-roam-reload"
                  type="button"
                  className={`btn btn-sm ${activeReloadState ? 'btn-primary' : 'btn-secondary'}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    triggerActiveReload();
                  }}
                  aria-label="主动换弹校准"
                >
                  {activeReloadState ? '点金区超频' : '换弹'}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
                <button
                  id="btn-roam-ads"
                  type="button"
                  className={`roam3d-ads-btn ${adsActive ? 'active' : ''}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    SFX.click();
                    setAdsActive((v) => !v);
                  }}
                  aria-label={mpLearning ? '全息光学聚焦' : '全息开镜瞄准'}
                >
                  <Focus size={19} />
                </button>
                <button
                  id="btn-roam-fire"
                  type="button"
                  className="roam3d-fire-circle"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setShowMobileGuide(false);
                    stopAutoFire();
                    firePointerIdRef.current = e.pointerId;
                    fireLastPosRef.current = { x: e.clientX, y: e.clientY };
                    startContinuousFire();
                  }}
                  aria-label={mpLearning ? '发射星能脉冲（按住可拖动校准）' : '开火射击（按住可拖动瞄准）'}
                >
                  <Crosshair size={24} />
                  <span>{ammo === 0 ? (mpLearning ? '充能' : '补弹') : mpLearning ? '脉冲' : '开火'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* DESKTOP COMPACT 1-LINE KEYSTRIP (ZERO TOUCH JOYSTICK ON PC!) */}
      {!isOverlayPaused && !isTouchDevice && (
        <div className="roam3d-desktop-hint">
          {pointerLocked
            ? 'WASD 移动 · Q/E 探身 · C 滑铲 · R 主动换弹 · 左键连发 · 右键开镜 · F 开箱 · Esc 暂停'
            : 'WASD 移动 · Q/E 探身 · C 滑铲 · R 主动换弹 · 左键连发 · 右拖/FPS锁屏转视角 · F 开箱 · Esc 暂停'}
        </div>
      )}

      {/* ==================== CLEAN PAUSE / CONTROLS / SAFE-EXIT MODAL ==================== */}
      {pauseMenuOpen && activeCrateIdx === null && (
        <div
          id="roam-pause-modal"
          className="roam3d-quiz-backdrop"
          style={{ zIndex: 42 }}
          onClick={() => setPauseMenuOpen(false)}
        >
          <div
            className="roam3d-quiz-card"
            style={{
              maxWidth: 420,
              background: 'rgba(11, 15, 22, 0.97)',
              border: '1px solid rgba(226, 184, 107, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16, color: '#f4f6fa' }}>
                战术行动已暂停 · {stageDef.shortTitle}
                {reinforcementsSpawned ? '（增援已至）' : ''}
              </strong>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={() => setPauseMenuOpen(false)}
                aria-label="继续行动"
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(20, 26, 36, 0.9)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                textAlign: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 11, color: '#9aa6b8' }}>已开补给箱</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#f4f6fa', fontFamily: 'var(--font-mono)' }}>
                  {openedCount}/{minCratesRequired}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#9aa6b8' }}>{mpLearning ? '已净化' : '已击败'}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#f4f6fa', fontFamily: 'var(--font-mono)' }}>
                  {kills}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#9aa6b8' }}>暂存战利品</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#e2b86b', fontFamily: 'var(--font-mono)' }}>
                  +{bagCoins.toLocaleString()}
                </div>
              </div>
            </div>

            {isVocabHitReadActive && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(20, 26, 36, 0.88)',
                  border: '1px solid rgba(226, 184, 107, 0.25)',
                }}
              >
                <span style={{ fontSize: 12.5, color: '#e2e8f0' }}>
                  {isGrammarPatternHitMode
                    ? '击中目标自动播报本单元黄金句型（英文 + 中文）'
                    : '击中目标自动朗读英文 + 中文释义'}
                </span>
                <button
                  id="btn-roam-hit-speech-pause"
                  type="button"
                  className={`btn btn-sm ${hitReadEnabled ? 'btn-emerald' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setHitReadEnabled((v) => {
                      const next = !v;
                      if (!next) resetHitWordSpeech(true);
                      return next;
                    });
                  }}
                >
                  <Volume2 size={13} /> {isGrammarPatternHitMode ? '句型朗读' : '击中朗读'}:
                  {hitReadEnabled ? '开' : '关'}
                </button>
              </div>
            )}

            <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.65 }}>
              {isTouchDevice ? (
                <>
                  <div>• <strong>左摇杆</strong>移动，<strong>右屏滑动</strong>转视角瞄准，点<strong>滑铲</strong>规避敌火 (-65%)</div>
                  <div>• 切至<strong>精准手动</strong>可享 <strong>+15% 暴击</strong>，点<strong>换弹</strong>命中金区触发 <strong>超频穿甲 +35%</strong></div>
                  <div>• 跟随<strong>彩色指引箭头</strong>找 AR 光环补给箱（听音抓词 / 词块拼句 / 病句手术破盾）</div>
                </>
              ) : (
                <>
                  <div>• <strong>WASD</strong> 移动 / <strong>Q·E</strong> 左右探身 / <strong>C·Ctrl</strong> 战术滑铲 / <strong>R</strong> 主动换弹超频</div>
                  <div>• <strong>左键按住</strong>精准手动连发 (+15% 暴击) / <strong>右键</strong>开镜或拖动转视角 / <strong>F</strong> 开箱</div>
                  <div>• 跟随<strong>彩色指引箭头</strong>开 AR 补给箱破盾补弹，数字键 <strong>1–5</strong> 用已持有道具</div>
                </>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                id="btn-roam-resume"
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => setPauseMenuOpen(false)}
              >
                继续战斗
              </button>
              <button
                id="btn-roam-safe-extract"
                type="button"
                className="btn btn-emerald"
                style={{ width: '100%' }}
                onClick={() => {
                  setPauseMenuOpen(false);
                  triggerExtraction(atExtractPad, false);
                }}
              >
                <PlaneTakeoff size={14} /> 提前结算带走当前战利品 (+{bagCoins.toLocaleString()} 币)
              </button>
              <button
                id="btn-roam-victory-unit-mission"
                type="button"
                className="btn btn-secondary"
                style={{
                  width: '100%',
                  borderColor: 'rgba(226, 184, 107, 0.55)',
                  color: '#f2d38a',
                  fontWeight: 700,
                }}
                onClick={() => {
                  setPauseMenuOpen(false);
                  launchUnitFullMission();
                }}
              >
                {mpLearning
                  ? '出征本单元六幕星域总攻 → 领典藏星匣'
                  : '出征本单元六幕总攻行动 → 领传奇金箱'}
              </button>
              <button
                id="btn-roam-confirm-abort"
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%', color: '#9aa6b8' }}
                onClick={() => {
                  setPauseMenuOpen(false);
                  onAbort();
                }}
              >
                放弃本局返回大厅
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== IMMERSIVE SUPPLY CRATE DECRYPTION TERMINAL ==================== */}
      {activeCrate && (
        <div className="roam3d-quiz-backdrop">
          <div className={`roam3d-quiz-card supply-${activeCrate.supplyType}`}>
            <div className="roam3d-quiz-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span className={`tag ${CRATE_SUPPLY_META[activeCrate.supplyType].tagClass}`}>
                  {sanitizeTacticalCopyForMp(CRATE_SUPPLY_META[activeCrate.supplyType].name)} · {activeCrate.task.codename}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#a7f3d0' }}>
                  {sanitizeTacticalCopyForMp(CRATE_SUPPLY_META[activeCrate.supplyType].effectTag)}
                </span>
              </div>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={closeCrateModal}
                aria-label="暂不开箱"
              >
                <X size={15} />
              </button>
            </div>

            {/* OPTIONAL CONTEXT PASSAGE / INTEL DISPATCH EXCERPT (FOR CLOZE & READING) */}
            {activeCrate.task.passageExcerpt && (
              <div className="roam3d-intel-excerpt">{activeCrate.task.passageExcerpt}</div>
            )}

            {/* ALL-SUBJECT ZERO-TYPING INTERACTIVE CRATE BODY */}
            {activeCrate.task.crateInteractiveType === 'sentence_build' && activeCrate.task.sentenceBuild ? (
              (() => {
                const sb = activeCrate.task.sentenceBuild;
                return (
                  <div id="roam-crate-sentence-build" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="roam3d-quiz-prompt" style={{ textAlign: 'center' }}>
                      <span className="tag tag-amber">词块拼句破盾 · 丢弃 1 枚陷阱词块</span>
                      <strong style={{ fontSize: 16, color: '#f8fafc', marginTop: 4 }}>{sb.zhCue}</strong>
                    </div>

                    <div className="sentence-build-tray">
                      {crateBuildSelectedIds.length === 0 ? (
                        <span style={{ fontSize: 12.5, color: '#94a3b8' }}>
                          轻点下方英文词块按语序拼出整句（已含 1 枚干扰陷阱块，请避开）
                        </span>
                      ) : (
                        crateBuildSelectedIds.map((cid) => {
                          const item = sb.shuffledPool.find((p) => p.id === cid);
                          if (!item) return null;
                          return (
                            <button
                              key={cid}
                              type="button"
                              className="sentence-chunk-chip is-selected"
                              disabled={Boolean(quizFeedback)}
                              onClick={() => {
                                SFX.click();
                                setCrateBuildSelectedIds((prev) => prev.filter((x) => x !== cid));
                              }}
                            >
                              {item.text}
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="sentence-build-pool">
                      {sb.shuffledPool.map((chunk) => {
                        const used = crateBuildSelectedIds.includes(chunk.id);
                        return (
                          <button
                            key={chunk.id}
                            type="button"
                            className={`sentence-chunk-chip ${used ? 'is-used' : ''}`}
                            disabled={used || Boolean(quizFeedback)}
                            onClick={() => {
                              SFX.click();
                              setCrateBuildSelectedIds((prev) =>
                                prev.includes(chunk.id) ? prev : [...prev, chunk.id]
                              );
                            }}
                          >
                            {chunk.text}
                          </button>
                        );
                      })}
                    </div>

                    {quizFeedback && (
                      <div className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '9px 12px', textAlign: 'left' }}>
                        <strong style={{ fontSize: 13.5 }}>{quizFeedback.msg}</strong>
                        {quizFeedback.hint && <span style={{ fontSize: 12, color: '#fde68a' }}>{quizFeedback.hint}</span>}
                        {!quizFeedback.ok && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setQuizFeedback(null)}>
                            重新拼句
                          </button>
                        )}
                      </div>
                    )}

                    {!quizFeedback && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            SFX.click();
                            setCrateBuildSelectedIds([]);
                          }}
                        >
                          清空重排
                        </button>
                        <button
                          id="btn-crate-build-submit"
                          type="button"
                          className="btn btn-primary"
                          style={{ flex: 1 }}
                          disabled={crateBuildSelectedIds.length === 0}
                          onClick={handleSentenceBuildSubmit}
                        >
                          确认拼句解锁 ({crateBuildSelectedIds.length}/{sb.correctChunks.length})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : activeCrate.task.crateInteractiveType === 'sentence_surgery' && activeCrate.task.sentenceSurgery ? (
              (() => {
                const ss = activeCrate.task.sentenceSurgery;
                const bugLocked = crateSurgeryPickedIdx === ss.bugIndex;
                return (
                  <div id="roam-crate-sentence-surgery" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="roam3d-quiz-prompt" style={{ textAlign: 'center' }}>
                      <span className="tag tag-amber">
                        {bugLocked ? '第 2 步：选择唯一正确手术修正块' : '第 1 步：点击句中唯一的语法病灶词'}
                      </span>
                      <span style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 3 }}>{ss.zhCue}</span>
                    </div>

                    <div className="surgery-sentence-line">
                      {ss.tokens.map((tk) => {
                        const isPickedBug = bugLocked && tk.index === ss.bugIndex;
                        const isWrongTap = crateSurgeryPickedIdx === tk.index && !tk.isBug;
                        return (
                          <button
                            key={tk.index}
                            type="button"
                            className={`surgery-token ${isPickedBug ? 'is-bug-locked' : ''} ${isWrongTap ? 'is-wrong-tap' : ''}`}
                            disabled={Boolean(quizFeedback)}
                            onClick={() => {
                              if (tk.isBug) {
                                SFX.craft();
                                setCrateSurgeryPickedIdx(tk.index);
                              } else {
                                SFX.ricochet();
                                setCrateSurgeryPickedIdx(tk.index);
                              }
                            }}
                          >
                            {tk.text}
                          </button>
                        );
                      })}
                    </div>

                    {bugLocked && !quizFeedback && (
                      <div className="surgery-fix-bar">
                        <span style={{ fontSize: 12, color: '#fde68a', fontWeight: 700 }}>
                          将「{ss.bugText}」修正为：
                        </span>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                          {ss.fixChoices.map((choice, fIdx) => (
                            <button
                              key={choice}
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ flex: '1 1 88px' }}
                              onClick={() => handleSentenceSurgeryFix(fIdx)}
                            >
                              {choice}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {quizFeedback && (
                      <div className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '9px 12px', textAlign: 'left' }}>
                        <strong style={{ fontSize: 13.5 }}>{quizFeedback.msg}</strong>
                        <span style={{ fontSize: 12, color: '#e2e8f0' }}>{quizFeedback.explanation}</span>
                        {!quizFeedback.ok && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setQuizFeedback(null)}>
                            再选一次
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : activeCrate.task.kind !== 'spell' ? (
              <>
                <div className="roam3d-quiz-prompt">
                  {activeCrate.task.crateInteractiveType === 'signal_catcher' && activeCrate.task.signalDrill ? (
                    <div id="roam-crate-signal-catcher" style={{ width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          const d = activeCrate.task.signalDrill;
                          if (d) {
                            playListeningTrack(d.id, d.dialogueTurns, { rate: speechRate });
                          }
                        }}
                      >
                        <Radio size={14} /> 重播真人神经语音 · 听声抓信号词
                      </button>
                      <div className="signal-blank-sentence" style={{ width: '100%', margin: 0 }}>
                        {activeCrate.task.signalDrill.blankSentenceEn}
                      </div>
                      <span style={{ fontSize: 12, color: '#94a3b8' }}>
                        {activeCrate.task.signalDrill.blankSentenceZh}
                      </span>
                    </div>
                  ) : activeCrate.task.kind === 'vocab_audio' ? (
                    <>
                      <div className="wb-syllable-word" style={{ justifyContent: 'center' }}>
                        {activeCrate.task.prompt}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                        onClick={() =>
                          activeCrate.task.audioText && speakEnglish(activeCrate.task.audioText, speechRate)
                        }
                      >
                        <Headphones size={14} /> {activeCrate.task.ipa}
                      </button>
                    </>
                  ) : activeCrate.task.kind === 'listening' ? (
                    <div style={{ width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (activeCrate.task.dialogueTurns) {
                            speakDialogue(activeCrate.task.dialogueTurns, { rate: speechRate });
                          }
                        }}
                      >
                        <Radio size={14} /> 重播截获电台语音（{activeCrate.task.subPrompt || '战地通联'}）
                      </button>
                      <strong style={{ fontSize: 16.5, color: '#f8fafc', lineHeight: 1.4 }}>
                        {activeCrate.task.prompt}
                      </strong>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center' }}>
                      {activeCrate.task.subPrompt && (
                        <span className="tag tag-amber">{activeCrate.task.subPrompt}</span>
                      )}
                      <strong
                        style={{
                          fontSize: activeCrate.task.kind === 'vocab_silent' ? 21 : 16.5,
                          color: '#f8fafc',
                          lineHeight: 1.45,
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {activeCrate.task.prompt}
                      </strong>
                    </div>
                  )}
                </div>

                {crateHadWrong && !quizFeedback && (
                  <div
                    style={{
                      fontSize: 12.5,
                      color: '#fde68a',
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.38)',
                      borderRadius: 8,
                      padding: '6px 10px',
                      textAlign: 'center',
                      fontWeight: 600,
                    }}
                  >
                    请点选刚才记住的正确选项，即可立即解锁补给箱！（战场已安全暂停）
                  </div>
                )}

                {quizFeedback && (
                  quizFeedback.ok ? (
                    <div
                      className="range3d-killfeed ok"
                      style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textAlign: 'left', flex: '1 1 200px' }}>
                        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                        <span>{quizFeedback.msg}</span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={closeCrateModal}
                      >
                        返回战场 →
                      </button>
                    </div>
                  ) : (
                    <div
                      className="range3d-killfeed miss quiz-hold-banner"
                      style={{
                        width: '100%',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        textAlign: 'left',
                        padding: '10px 12px',
                        gap: 7,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <strong style={{ fontSize: 14, color: '#fef3c7' }}>
                          {quizFeedback.msg}
                          {quizFeedback.ipa && !quizFeedback.explanation.includes(quizFeedback.ipa) && (
                            <span style={{ marginLeft: 6, fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#7dd3fc' }}>
                              {quizFeedback.ipa}
                            </span>
                          )}
                        </strong>
                        {(activeCrate.task.audioText ||
                          (activeCrate.task.kind === 'listening' &&
                            activeCrate.task.dialogueTurns &&
                            activeCrate.task.dialogueTurns.length > 0)) && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '4px 9px', fontSize: 12, color: '#7dd3fc' }}
                            onClick={() => {
                              const slowRate = Math.min(0.75, speechRate);
                              if (
                                activeCrate.task.kind === 'listening' &&
                                activeCrate.task.dialogueTurns &&
                                activeCrate.task.dialogueTurns.length > 0
                              ) {
                                speakDialogue(activeCrate.task.dialogueTurns, { rate: slowRate });
                              } else if (activeCrate.task.audioText) {
                                speakEnglish(activeCrate.task.audioText, slowRate);
                              }
                            }}
                          >
                            <Volume2 size={13} /> {activeCrate.task.kind === 'listening' ? '0.75× 慢速重听电台' : '0.75× 慢速重听'}
                          </button>
                        )}
                      </div>
                      <div style={{ fontSize: 12.8, lineHeight: 1.5, color: '#f8fafc', fontWeight: 500 }}>
                        解析：{quizFeedback.explanation}
                      </div>
                      {quizFeedback.hint && (
                        <div style={{ fontSize: 12.2, lineHeight: 1.45, color: '#fde68a', fontWeight: 600 }}>
                          速记提示：{quizFeedback.hint}
                        </div>
                      )}
                      <button
                        id="btn-roam-quiz-continue"
                        type="button"
                        className="btn btn-primary btn-sm quiz-confirm-btn"
                        style={{ width: '100%', justifyContent: 'center', fontWeight: 800, padding: '8px 12px', marginTop: 2 }}
                        onClick={dismissWrongQuizFeedback}
                      >
                        校准完成 · 锁定下一目标
                        <span className="roam3d-kbd-prefix" style={{ opacity: 0.85, fontSize: 11.5, marginLeft: 4 }}>
                          (Space / Enter)
                        </span>
                      </button>
                    </div>
                  )
                )}

                <div className="roam3d-quiz-grid">
                  {(activeCrate.task.options || []).map((optText, idx) => {
                    const isRight = Boolean(quizFeedback) && idx === activeCrate.task.answerIndex;
                    const isWrong = Boolean(quizFeedback) && !quizFeedback?.ok && quizFeedback?.chosenIdx === idx;
                    return (
                      <button
                        key={`${activeCrate.id}-opt-${idx}`}
                        id={`roam-quiz-opt-${idx}`}
                        type="button"
                        disabled={Boolean(quizFeedback)}
                        className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                        onClick={() => handleOptionAnswer(idx)}
                      >
                        <span className="kbd-key">{idx + 1}</span>
                        <span style={{ fontWeight: 800, lineHeight: 1.3 }}>{optText}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* SPELLING / MORPHING DECRYPTION TERMINAL (MOBILE LETTER TILES AUTO-OPEN!) */
              <>
                <div className="roam3d-quiz-prompt">
                  {activeCrate.task.subPrompt && (
                    <span className="tag tag-amber">{activeCrate.task.subPrompt}</span>
                  )}
                  <strong style={{ fontSize: 19, color: '#f8fafc', textAlign: 'center' }}>
                    {activeCrate.task.prompt}
                  </strong>
                  {activeCrate.task.audioText &&
                    (!activeCrate.task.silentBeforeAnswer || Boolean(quizFeedback) || Boolean(repairAttempt)) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                        onClick={() => speakEnglish(activeCrate.task.audioText!, speechRate)}
                      >
                        <Volume2 size={13} /> 听读音
                      </button>
                    )}
                  {!repairAttempt && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={hintLevel >= 2 || Boolean(quizFeedback)}
                      onClick={() => setHintLevel((v) => Math.min(2, v + 1))}
                    >
                      <Eye size={13} /> {hintLevel === 0 ? '首尾提示' : hintLevel === 1 ? '音节提示' : '已显示全部提示'}
                    </button>
                  )}
                </div>

                {hintLevel > 0 && !repairAttempt && activeCrate.task.spellTarget && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      fontSize: 12.5,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--accent-amber)',
                      textAlign: 'center',
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      borderRadius: 8,
                      padding: '6px 10px',
                    }}
                  >
                    <div>
                      首尾提示：{activeCrate.task.spellTarget[0]}{' '}
                      {'_ '.repeat(Math.max(1, activeCrate.task.spellTarget.length - 2))}
                      {activeCrate.task.spellTarget.slice(-1)} ({activeCrate.task.spellTarget.length}位)
                    </div>
                    {hintLevel >= 2 && (
                      <div>
                        音节结构：
                        {splitSyllables(activeCrate.task.spellTarget)
                          .map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`)
                          .join(' - ')}
                      </div>
                    )}
                  </div>
                )}

                {quizFeedback && (
                  <div
                    className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    {quizFeedback.ok && <CheckCircle2 size={15} />} {quizFeedback.msg}
                  </div>
                )}

                {repairAttempt && repairDiff && activeCrate.task.spellTarget ? (
                  <div className="range3d-repair-box">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fde68a' }}>
                        密钥偏差 · 音节校准 → 红金对比完整复核一遍即可开启补给箱：
                      </div>
                      {activeCrate.task.audioText && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 8px', fontSize: 11.5, color: '#7dd3fc' }}
                          onClick={() => speakEnglish(activeCrate.task.audioText!, Math.min(0.75, speechRate))}
                        >
                          <Volume2 size={12} /> 0.75× 慢速重听
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#e2e8f0', marginBottom: 8, lineHeight: 1.45 }}>
                      {activeCrate.task.ipa && (
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc', marginRight: 6 }}>
                          {activeCrate.task.ipa}
                        </span>
                      )}
                      {activeCrate.task.explanation}
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                      <div className="wb-diff-row">
                        <span className="wb-diff-label">你的输入：</span>
                        {repairDiff.attemptCells.map((cell, i) => (
                          <span key={`ra-${i}`} className={`wb-diff-char ${cell.ok ? 'ok' : 'bad'}`}>
                            {cell.char}
                          </span>
                        ))}
                      </div>
                      <div className="wb-diff-row">
                        <span className="wb-diff-label">正确密钥：</span>
                        {repairDiff.targetCells.map((cell, i) => (
                          <span key={`rt-${i}`} className={`wb-diff-char ${cell.ok ? 'ok' : 'fix'}`}>
                            {cell.char}
                          </span>
                        ))}
                      </div>
                    </div>
                    {repairError && (
                      <div style={{ fontSize: 12, color: '#fde68a', marginBottom: 7, fontWeight: 600 }}>
                        {repairError}
                      </div>
                    )}
                    <form onSubmit={handleRepairCrateSubmit} style={{ display: 'flex', gap: 8 }}>
                      <input
                        ref={repairInputRef}
                        type="text"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        className="tactical-input"
                        style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800 }}
                        placeholder={`输入 ${activeCrate.task.spellTarget} 解锁...`}
                        value={repairText}
                        onChange={(e) => {
                          setRepairText(e.target.value);
                          if (repairError) setRepairError('');
                        }}
                      />
                      <button type="submit" className="btn btn-emerald">
                        解锁
                      </button>
                    </form>
                  </div>
                ) : (
                  <div>
                    <form onSubmit={handleSpellCrateSubmit} style={{ display: 'flex', gap: 8 }}>
                      <input
                        ref={spellInputRef}
                        id="roam-spell-input"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        disabled={Boolean(quizFeedback)}
                        className="tactical-input"
                        style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800 }}
                        placeholder="输入完整密钥解锁..."
                        value={spellInput}
                        onChange={(e) => setSpellInput(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={Boolean(quizFeedback) || !spellInput.trim()}
                      >
                        <Zap size={14} /> 解锁
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowTilePad((v) => !v)}
                        title="字母按键辅助"
                      >
                        <Keyboard size={15} />
                      </button>
                    </form>
                    {showTilePad && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, justifyContent: 'center' }}>
                        {tiles.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            disabled={t.used || Boolean(quizFeedback)}
                            className="btn btn-secondary btn-sm roam3d-tile-key"
                            style={{ minWidth: 40, minHeight: 40, fontFamily: 'var(--font-mono)', fontSize: 17, fontWeight: 800, opacity: t.used ? 0.28 : 1 }}
                            onClick={() => {
                              SFX.keyTap();
                              setTiles((prev) => prev.map((x) => (x.id === t.id ? { ...x, used: true } : x)));
                              setSpellInput((prev) => prev + t.ch);
                            }}
                          >
                            {t.ch}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={Boolean(quizFeedback)}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 40, fontWeight: 700 }}
                          onClick={() => {
                            if (!spellInput) return;
                            SFX.click();
                            const removed = spellInput.slice(-1).toLowerCase();
                            setSpellInput((prev) => prev.slice(0, -1));
                            setTiles((prev) => {
                              let freed = false;
                              return prev.map((x) => {
                                if (!freed && x.used && x.ch === removed) {
                                  freed = true;
                                  return { ...x, used: false };
                                }
                                return x;
                              });
                            });
                          }}
                        >
                          ⌫ 退格
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(quizFeedback)}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 40, fontWeight: 700 }}
                          onClick={() => {
                            SFX.click();
                            setSpellInput('');
                            setTiles((prev) => prev.map((x) => ({ ...x, used: false })));
                          }}
                        >
                          重拼
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
