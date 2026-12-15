import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CheckCircle2,
  Crosshair,
  Eye,
  Flame,
  Focus,
  Headphones,
  Heart,
  Keyboard,
  Lock,
  Package,
  PlaneTakeoff,
  Radio,
  RotateCcw,
  Shield,
  Skull,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  assignCrateSupplyTypes,
  CRATE_SUPPLY_META,
  getSkinSpec,
  type CampaignStageDef,
  type CrateSupplyType,
  type UnifiedTacticalTask,
} from '../data/campaignSystem';
import type { TacticalWeaponSpec } from '../data/gameCatalog';
import type { SkillDimension, WeaponSkinId, WrongBounty } from '../types/game';
import { SFX, speakDialogue, speakEnglish, stopSpeech } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';
import { applyWeaponSkin3D, buildTacticalWeapon3D, type BuiltWeapon3D } from './weapons3d';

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
  weapon: TacticalWeaponSpec;
  skinId: WeaponSkinId;
  damageBonusPct: number;
  armorBonus: number;
  stageDef: CampaignStageDef;
  tasks: UnifiedTacticalTask[];
  speechRate: number;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onCompleteRoam: (result: RoamArenaResult) => void;
  onAbort: () => void;
}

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
  isBoss: boolean;
  isElite: boolean;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  shieldDome?: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  headHitbox: THREE.Mesh;
  x: number;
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
  lidPivot: THREE.Group;
  beacon: THREE.Mesh;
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
  hpPct: number;
  isBoss: boolean;
  shieldLayers: number;
  stunned: boolean;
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

const RELIC_NAMES = ['黄金怀表', '曼德尔砖', '非洲之心', '龙焰加密芯', '绝密怀表'];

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

function createBrightGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Brighter slate concrete so dark-trimmed enemies & crates pop with high contrast!
  ctx.fillStyle = '#3b4a5e';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 700; i++) {
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function TacticalRoamArena3D({
  weapon,
  skinId,
  damageBonusPct,
  armorBonus,
  stageDef,
  tasks,
  speechRate,
  onRecordAnswer,
  onCompleteRoam,
  onAbort,
}: TacticalRoamArena3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);

  const skinSpec = useMemo(() => getSkinSpec(skinId), [skinId]);
  const maxArmor = 100 + armorBonus;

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

  const [crates, setCrates] = useState<CrateData[]>(initialCrates);
  const [hp, setHp] = useState(100);
  const [armor, setArmor] = useState(maxArmor);
  const [ammoBoostSec, setAmmoBoostSec] = useState(0);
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

  // Supply Crate Decryption Terminal State
  const [activeCrateIdx, setActiveCrateIdx] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<null | { ok: boolean; chosenIdx?: number; msg: string }>(null);
  const [spellInput, setSpellInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [showTilePad, setShowTilePad] = useState(false);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>([]);
  const [repairAttempt, setRepairAttempt] = useState<string | null>(null);
  const [repairText, setRepairText] = useState('');

  // Scoring trackers
  const [totalChecks, setTotalChecks] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [missedTaskIds, setMissedTaskIds] = useState<string[]>([]);

  const spellInputRef = useRef<HTMLInputElement | null>(null);
  const repairInputRef = useRef<HTMLInputElement | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const dmgPopupTimerRef = useRef<number | null>(null);
  const fireHoldTimerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  // Refs synced to 60FPS 3D loop (zero React re-render per frame!)
  const cratesRef = useRef<CrateData[]>(crates);
  const pausedRef = useRef(false);
  const adsRef = useRef(false);
  const ammoBoostRef = useRef(0);
  const weaponRef = useRef(weapon);
  const skinRef = useRef(skinSpec);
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
  const medevacTriggerRef = useRef<(() => void) | null>(null);
  const addLookFnRef = useRef<((dx: number, dy: number) => void) | null>(null);
  const firePointerIdRef = useRef<number | null>(null);
  const fireLastPosRef = useRef({ x: 0, y: 0 });

  const stopAutoFire = useCallback(() => {
    if (fireHoldTimerRef.current !== null) {
      window.clearInterval(fireHoldTimerRef.current);
      fireHoldTimerRef.current = null;
    }
    firePointerIdRef.current = null;
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setShowMobileGuide(false), 5200);
    return () => {
      window.clearTimeout(t);
      stopAutoFire();
      stopSpeech();
    };
  }, [stopAutoFire]);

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

  useEffect(() => {
    if (ammoBoostSec <= 0) {
      ammoBoostRef.current = 0;
      return;
    }
    ammoBoostRef.current = ammoBoostSec;
    const id = window.setInterval(() => {
      setAmmoBoostSec((prev) => {
        const next = Math.max(0, prev - 1);
        ammoBoostRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [ammoBoostSec > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    cratesRef.current = crates;
  }, [crates]);

  useEffect(() => {
    pausedRef.current = activeCrateIdx !== null;
    if (activeCrateIdx !== null) stopAutoFire();
  }, [activeCrateIdx, stopAutoFire]);

  useEffect(() => {
    adsRef.current = adsActive;
  }, [adsActive]);

  useEffect(() => {
    weaponRef.current = weapon;
  }, [weapon]);

  useEffect(() => {
    skinRef.current = skinSpec;
  }, [skinSpec]);

  useEffect(() => {
    dmgBonusRef.current = damageBonusPct;
  }, [damageBonusPct]);

  useEffect(() => {
    maxArmorRef.current = maxArmor;
  }, [maxArmor]);

  const showToast = useCallback(
    (title: string, sub: string, tone: 'gold' | 'cyan' | 'danger' = 'gold', ms = 1750) => {
      setCallout({ title, sub, tone });
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = window.setTimeout(() => setCallout(null), ms);
    },
    []
  );

  const flashDmgPopup = useCallback((text: string, tone: 'normal' | 'crit' | 'shield' = 'normal') => {
    setDmgPopup({ text, tone });
    if (dmgPopupTimerRef.current) window.clearTimeout(dmgPopupTimerRef.current);
    dmgPopupTimerRef.current = window.setTimeout(() => setDmgPopup(null), 580);
  }, []);

  const openedCount = useMemo(() => crates.filter((c) => c.opened).length, [crates]);
  const activeCrate = activeCrateIdx !== null ? crates[activeCrateIdx] : null;
  const canExtract = bossHud.defeated || openedCount >= Math.min(crates.length, 4);

  const triggerExtraction = useCallback(
    (extractedAtPad: boolean, medevacFailed = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopAutoFire();
      stopSpeech();

      const pct = totalChecks > 0 ? Math.round((firstTryHits / totalChecks) * 100) : 100;
      const bossBonus = bossHud.defeated ? 1200 + stageDef.stage * 350 : 0;
      const padBonus = extractedAtPad && !medevacFailed ? 500 : 0;
      const finalCoins = medevacFailed ? Math.round(bagCoins * 0.45) : bagCoins + bossBonus + padBonus;
      const score = Math.round(
        openedCount * 260 + kills * 120 + headshots * 90 + (bossHud.defeated ? 1400 : 0) + pct * 8
      );
      const stageCleared = !medevacFailed && (bossHud.defeated || openedCount >= crates.length);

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
      stopAutoFire,
      totalChecks,
      firstTryHits,
      bossHud.defeated,
      stageDef.stage,
      stageDef.key,
      bagCoins,
      openedCount,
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

  const openCrateModal = useCallback(
    (idx: number) => {
      const crate = cratesRef.current[idx];
      if (!crate || crate.opened) return;
      SFX.click();
      stopAutoFire();
      stopSpeech();
      setActiveCrateIdx(idx);
      setQuizFeedback(null);
      setSpellInput('');
      setHintLevel(0);
      setRepairAttempt(null);
      setRepairText('');

      const isTouchMobile =
        typeof window !== 'undefined' &&
        (window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches);

      const task = crate.task;
      if (task.kind === 'spell' && task.spellTarget) {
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
    [speechRate, stopAutoFire]
  );

  useEffect(() => {
    openCrateModalRef.current = openCrateModal;
  }, [openCrateModal]);

  // Unlock supply crate & apply real combat gear/heal/Boss shield break!
  const unlockActiveCrate = useCallback(
    (crateIdx: number, crate: CrateData, wasFirstTry: boolean) => {
      const mul = 1 + weapon.coinBonusPct / 100;
      const gained = Math.round(crate.rewardCoins * mul);
      setCrates((prev) => prev.map((c, i) => (i === crateIdx ? { ...c, opened: true } : c)));
      openCrateFnRef.current?.(crateIdx);
      setBagCoins((c) => c + gained);
      if (crate.relicName) {
        setRelics((prev) => (prev.includes(crate.relicName!) ? prev : [...prev, crate.relicName!]));
      }

      let supplyToastTitle = `${CRATE_SUPPLY_META[crate.supplyType].name}已解锁!`;
      let supplyToastSub = `+${gained} 哈夫币`;

      if (crate.supplyType === 'medkit') {
        setHp((h) => Math.min(100, h + 45));
        setArmor((a) => Math.min(maxArmorRef.current, a + 40));
        supplyToastTitle = '生命与护甲紧急补给!';
        supplyToastSub = `+45 生命 · +40 护甲 · +${gained} 币`;
      } else if (crate.supplyType === 'ammo') {
        setAmmoBoostSec(18);
        setArmor((a) => Math.min(maxArmorRef.current, a + 25));
        supplyToastTitle = '穿甲弹药过载激活!';
        supplyToastSub = `18秒 +55% 穿甲伤害 · +25 护甲`;
      } else if (crate.supplyType === 'shield_breaker') {
        breakBossShieldFnRef.current?.(1, false);
        setArmor((a) => Math.min(maxArmorRef.current, a + 25));
        supplyToastTitle = '电磁干扰引爆 · BOSS 破盾!';
        supplyToastSub = `炸毁 BOSS 1层护盾并暴露弱点 8 秒（2.5× 伤害）！`;
      } else if (crate.supplyType === 'mythic_vault') {
        setHp(100);
        setArmor(maxArmorRef.current);
        setAmmoBoostSec(20);
        breakBossShieldFnRef.current?.(1, false);
        supplyToastTitle = `绝密大红入包 · ${crate.relicName || '绝密金箱'}!`;
        supplyToastSub = `满血满甲 + 穿甲过载 + 炸毁 BOSS 1层护盾！`;
      } else {
        setArmor((a) => Math.min(maxArmorRef.current, a + 20));
        breakBossShieldFnRef.current?.(0, true);
        supplyToastTitle = '军械补给芯片到手!';
        supplyToastSub = `+${gained} 币 · +20 护甲 · 削弱 BOSS 护盾`;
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
        2200
      );
    },
    [weapon.coinBonusPct, onRecordAnswer, showToast]
  );

  const handleOptionAnswer = (optIdx: number) => {
    if (activeCrateIdx === null || !activeCrate || quizFeedback) return;
    const task = activeCrate.task;
    const ok = optIdx === task.answerIndex;
    setTotalChecks((c) => c + 1);

    if (ok) {
      setFirstTryHits((h) => h + 1);
      // Speak English AFTER answering silent zh->en!
      if (task.kind === 'vocab_silent' && task.audioText) {
        speakEnglish(task.audioText, speechRate);
      }
      setQuizFeedback({ ok: true, chosenIdx: optIdx, msg: `解码成功！${task.explanation}` });
      unlockActiveCrate(activeCrateIdx, activeCrate, true);
      window.setTimeout(() => {
        stopSpeech();
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 950);
    } else {
      SFX.ricochet();
      setMissedTaskIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      if (task.audioText) {
        speakEnglish(task.audioText, speechRate);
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
          correctAnswer: task.options?.[task.answerIndex ?? 0] || task.spellTarget || '',
          userAnswer: task.options?.[optIdx] || '',
          ruleOrTip: task.explanation,
          options: task.options,
          rewardCoins: 1800,
        },
      });
      setQuizFeedback({
        ok: false,
        chosenIdx: optIdx,
        msg: `密钥错误！提示：${task.hint || task.explanation} — 再选一次开启补给箱`,
      });
      window.setTimeout(() => setQuizFeedback(null), 1350);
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
      setQuizFeedback({ ok: true, msg: `主库解锁！${task.explanation}` });
      unlockActiveCrate(activeCrateIdx, activeCrate, true);
      window.setTimeout(() => {
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 980);
    } else {
      SFX.ricochet();
      setMissedTaskIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      setRepairAttempt(clean);
      setRepairText('');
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
    const target = (activeCrate.task.spellTarget || '').trim().toLowerCase();
    const accepted = activeCrate.task.acceptedAnswers?.map((x) => x.toLowerCase()) || [target];
    if (accepted.includes(repairText.trim().toLowerCase())) {
      setRepairAttempt(null);
      setQuizFeedback({ ok: true, msg: `校准复核通过！${activeCrate.task.explanation}` });
      unlockActiveCrate(activeCrateIdx, activeCrate, false);
      window.setTimeout(() => {
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 900);
    } else {
      SFX.ricochet();
      setRepairText('');
    }
  };

  // ==================== 60FPS HIGH-CLARITY 3D FREE-ROAM COMPOUND & BOSS ENGINE ====================
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(320, host.clientWidth || 760);
    const height = Math.max(260, host.clientHeight || 520);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = false;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Bright crisp tactical dusk-daylight sky for razor-sharp target contrast!
    scene.background = new THREE.Color(0x22344d);
    scene.fog = new THREE.FogExp2(0x22344d, 0.0082);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.95;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.06, 130);
    scene.add(camera);

    // High-clarity daylight rig (3 lights = silky 60fps & zero dark muddy enemies!)
    scene.add(new THREE.HemisphereLight(0xf0f7ff, 0x334155, 1.25));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.9);
    sun.position.set(18, 34, 20);
    scene.add(sun);

    const muzzleFlashLight = new THREE.PointLight(0xffb84d, 0, 8, 1.8);
    muzzleFlashLight.position.set(0.2, -0.05, -1.0);
    camera.add(muzzleFlashLight);

    // First-person PBR Weapon with Equipped 3D Skin!
    const weaponRig = new THREE.Group();
    camera.add(weaponRig);
    const builtWeapon: BuiltWeapon3D = buildTacticalWeapon3D(weaponRef.current.archetype);
    applyWeaponSkin3D(builtWeapon, skinRef.current);
    weaponRig.add(builtWeapon.root);

    // Bright High-Contrast Tactical Courtyard Ground
    const groundTex = createBrightGroundTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_HALF * 2.2, ARENA_HALF * 2.2),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.82, metalness: 0.08 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Perimeter Compound Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const addWall = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4.4, d), wallMat);
      m.position.set(x, 2.2, z);
      scene.add(m);
      const s = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.16, d + 0.04), stripeMat);
      s.position.set(x, 3.6, z);
      scene.add(s);
    };
    addWall(0, -ARENA_HALF - 0.6, ARENA_HALF * 2 + 2, 1.2);
    addWall(0, ARENA_HALF + 0.6, ARENA_HALF * 2 + 2, 1.2);
    addWall(-ARENA_HALF - 0.6, 0, 1.2, ARENA_HALF * 2 + 2);
    addWall(ARENA_HALF + 0.6, 0, 1.2, ARENA_HALF * 2 + 2);

    // Distant city silhouette towers
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e2c40, roughness: 0.9 });
    [
      [-34, -36, 10, 22, 10],
      [0, -40, 14, 28, 10],
      [34, -34, 11, 24, 11],
      [-38, 0, 9, 18, 16],
      [38, -4, 10, 20, 14],
    ].forEach(([tx, tz, tw, th, td]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
      b.position.set(tx, th / 2, tz);
      scene.add(b);
    });

    // Tactical Cover Containers & Concrete Barriers (with clean AABB collision!)
    const obstacles: ObstacleBox[] = [];
    const containerMats = [
      new THREE.MeshStandardMaterial({ color: 0x346b5c, roughness: 0.52, metalness: 0.35 }),
      new THREE.MeshStandardMaterial({ color: 0x2c5282, roughness: 0.52, metalness: 0.35 }),
      new THREE.MeshStandardMaterial({ color: 0x8c5a2b, roughness: 0.55, metalness: 0.32 }),
    ];
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 });

    const addCover = (
      cx: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      style: 'container' | 'concrete',
      colorIdx = 0
    ) => {
      const mat = style === 'container' ? containerMats[colorIdx % containerMats.length] : concreteMat;
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.06), mat);
      mesh.position.set(cx, h / 2, cz);
      scene.add(mesh);
      if (style === 'container') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.14, d + 0.04), stripeMat);
        trim.position.set(cx, h - 0.2, cz);
        scene.add(trim);
      }
      obstacles.push({
        minX: cx - w / 2 - 0.65,
        maxX: cx + w / 2 + 0.65,
        minZ: cz - d / 2 - 0.65,
        maxZ: cz + d / 2 + 0.65,
      });
    };

    // Open tactical lanes + cover positions around Boss Courtyard
    addCover(-8.0, 5.2, 5.0, 2.6, 2.3, 'container', 0);
    addCover(8.0, 5.2, 5.0, 2.6, 2.3, 'container', 1);
    addCover(-15.5, -7.8, 2.5, 2.6, 5.2, 'container', 2);
    addCover(15.5, -7.8, 2.5, 2.6, 5.2, 'container', 0);
    addCover(-6.5, -4.5, 2.8, 1.35, 1.1, 'concrete');
    addCover(6.5, -4.5, 2.8, 1.35, 1.1, 'concrete');
    addCover(4.4, 12.2, 3.0, 1.25, 1.0, 'concrete');
    addCover(0, -8.5, 3.8, 1.45, 1.2, 'concrete');

    // Emerald Helicopter Extraction Pad (LZ) at North end
    const padGroup = new THREE.Group();
    padGroup.position.set(EXTRACT_POS.x, 0.03, EXTRACT_POS.z);
    const padDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.08, 28),
      new THREE.MeshStandardMaterial({ color: 0x16322b, roughness: 0.58, metalness: 0.4 })
    );
    padGroup.add(padDisc);
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(2.9, 3.35, 32),
      new THREE.MeshBasicMaterial({ color: 0x2dd48a, side: THREE.DoubleSide })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.06;
    padGroup.add(padRing);
    const padBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.4, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x2dd48a,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    padBeam.position.y = 9;
    padGroup.add(padBeam);
    scene.add(padGroup);

    // ==================== 8-10 COLOR-CODED 3D SUPPLY CRATES ====================
    const crates3D: Crate3D[] = [];
    const crateHitboxes: THREE.Mesh[] = [];

    cratesRef.current.forEach((cd, idx) => {
      const col = CRATE_SUPPLY_META[cd.supplyType].colorHex;
      const root = new THREE.Group();
      root.position.set(cd.x, 0, cd.z);

      const boxMat = new THREE.MeshStandardMaterial({
        color: cd.supplyType === 'mythic_vault' ? 0x45121d : cd.supplyType === 'shield_breaker' ? 0x3f2e12 : 0x1e293b,
        metalness: 0.68,
        roughness: 0.32,
      });
      const glowMat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });

      const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.76, 0.96, 2, 0.05), boxMat);
      base.position.y = 0.38;
      root.add(base);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.11, 1.0), glowMat);
      trim.position.y = 0.7;
      root.add(trim);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.76, -0.47);
      const lid = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.22, 0.96, 2, 0.04), boxMat);
      lid.position.set(0, 0.11, 0.47);
      lidPivot.add(lid);
      const lockBadge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), glowMat);
      lockBadge.position.set(0, 0.08, 0.95);
      lidPivot.add(lockBadge);
      root.add(lidPivot);

      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.36, 8.2, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beacon.position.y = 4.4;
      root.add(beacon);

      const tapHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.5, 1.9),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      tapHitbox.position.y = 1.15;
      tapHitbox.userData = { crateIndex: idx };
      root.add(tapHitbox);
      crateHitboxes.push(tapHitbox);

      scene.add(root);
      crates3D.push({
        index: idx,
        root,
        lidPivot,
        beacon,
        opened: cd.opened,
        openAngle: 0,
        x: cd.x,
        z: cd.z,
        supplyType: cd.supplyType,
      });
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
    ];

    const limbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.55, roughness: 0.35 });
    const trooperMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x4c0519,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.35,
    });
    const eliteMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x451a03,
      emissiveIntensity: 0.5,
      metalness: 0.65,
      roughness: 0.25,
    });
    const bossMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.65,
      metalness: 0.78,
      roughness: 0.22,
    });
    const visorWhiteMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false });
    const visorGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    const botGunMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 });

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
    }): Enemy3D => {
      const scale = opts.isBoss ? 2.05 : opts.isElite ? 1.22 : 1.05;
      const root = new THREE.Group();
      root.position.set(opts.x, 0, opts.z);
      root.scale.setScalar(scale);

      const chestMat = opts.isBoss ? bossMat : opts.isElite ? eliteMat : trooperMat;
      const visorMat = opts.isBoss || opts.isElite ? visorGoldMat : visorWhiteMat;

      const leftLeg = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.84, 0.27, 2, 0.04), limbMat);
      leftLeg.position.set(-0.19, 0.42, 0);
      root.add(leftLeg);
      const rightLeg = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.84, 0.27, 2, 0.04), limbMat);
      rightLeg.position.set(0.19, 0.42, 0);
      root.add(rightLeg);

      const torso = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.8, 0.42, 2, 0.06), chestMat);
      torso.position.set(0, 1.2, 0);
      root.add(torso);

      // High-visibility glowing shoulder pauldrons for Elites & Boss
      if (opts.isElite || opts.isBoss) {
        const pauldronGeo = new RoundedBoxGeometry(0.26, 0.24, 0.44, 2, 0.05);
        const lp = new THREE.Mesh(pauldronGeo, visorGoldMat);
        lp.position.set(-0.48, 1.44, 0);
        root.add(lp);
        const rp = new THREE.Mesh(pauldronGeo, visorGoldMat);
        rp.position.set(0.48, 1.44, 0);
        root.add(rp);
      }

      const head = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.4, 0.42, 2, 0.08), limbMat);
      head.position.set(0, 1.8, 0);
      root.add(head);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), visorMat);
      visor.position.set(0, 1.81, 0.2);
      root.add(visor);

      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.85), botGunMat);
      rifle.position.set(0.36, 1.2, 0.42);
      root.add(rifle);

      // Translucent pulsing Energy Shield Dome on Boss!
      let shieldDome: THREE.Mesh | undefined;
      if (opts.isBoss && opts.shieldLayers > 0) {
        shieldDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.38, 22, 16),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.24,
            wireframe: false,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        shieldDome.position.set(0, 1.2, 0);
        root.add(shieldDome);
      }

      // High-contrast Overhead HP Bar
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x090f1a, side: THREE.DoubleSide })
      );
      hpBg.position.set(0, 2.34, 0);
      root.add(hpBg);

      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06, 0.1),
        new THREE.MeshBasicMaterial({
          color: opts.isBoss ? 0xfacc15 : opts.isElite ? 0xfb923c : 0xf43f5e,
          side: THREE.DoubleSide,
        })
      );
      hpBarFill.position.set(0, 2.34, 0.01);
      root.add(hpBarFill);

      // Generous raycast hitboxes
      const bodyHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 1.5, 0.85),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      bodyHitbox.position.set(0, 0.88, 0);
      bodyHitbox.userData = { enemyId: opts.id, isHead: false };
      root.add(bodyHitbox);

      const headHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.56, 0.68),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      headHitbox.position.set(0, 1.82, 0);
      headHitbox.userData = { enemyId: opts.id, isHead: true };
      root.add(headHitbox);

      scene.add(root);
      return {
        id: opts.id,
        name: opts.name,
        isBoss: opts.isBoss,
        isElite: opts.isElite,
        root,
        leftLeg,
        rightLeg,
        hpBarFill,
        shieldDome,
        bodyHitbox,
        headHitbox,
        x: opts.x,
        z: opts.z,
        homeX: opts.x,
        homeZ: opts.z,
        patrolAngle: opts.id * 1.15,
        patrolRadius: opts.patrolRadius,
        speed: opts.isBoss ? 1.85 : opts.isElite ? 2.25 : 1.75 + (opts.id % 3) * 0.25,
        hp: opts.maxHp,
        maxHp: opts.maxHp,
        shieldLayers: opts.shieldLayers,
        maxShieldLayers: opts.shieldLayers,
        stunTimer: 0,
        alive: true,
        respawnTimer: 0,
        fireCooldown: opts.isBoss ? 1.6 : 1.5 + opts.id * 0.3,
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
          maxHp: isElite ? 190 + stageDef.stage * 20 : 105 + stageDef.stage * 12,
          shieldLayers: 0,
        })
      );
    }

    // Spawn the Towering Multi-Phase Sector Boss guarding the North Compound!
    const bossEnemy = createSoldier({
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

    breakBossShieldFnRef.current = (fullLayers: number, chipOnly = false) => {
      if (!bossEnemy.alive) return;
      if (chipOnly) {
        shieldChipPool += 1;
        if (shieldChipPool >= 2 && bossEnemy.shieldLayers > 0) {
          shieldChipPool = 0;
          bossEnemy.shieldLayers = Math.max(0, bossEnemy.shieldLayers - 1);
          bossEnemy.stunTimer = 6;
        }
      } else if (fullLayers > 0) {
        bossEnemy.shieldLayers = Math.max(0, bossEnemy.shieldLayers - fullLayers);
        bossEnemy.stunTimer = 8.5;
        spawnSparks(new THREE.Vector3(bossEnemy.x, 2.5, bossEnemy.z), 0x38bdf8, 42);
      }
      if (bossEnemy.shieldDome) {
        bossEnemy.shieldDome.visible = bossEnemy.shieldLayers > 0;
      }
      syncBossHud();
    };

    // Tracers & Sparks pools
    const tracers: Tracer3D[] = [];
    const sparks: Spark3D[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);

    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number, thick = false) => {
      const dist = Math.max(0.2, from.distanceTo(to));
      const r = thick ? 0.036 : 0.018;
      const geo = new THREE.CylinderGeometry(r, r, dist, 6);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.lookAt(to);
      scene.add(mesh);
      tracers.push({ mesh, life: thick ? 0.2 : 0.14, maxLife: thick ? 0.2 : 0.14 });
    };

    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count = 18) => {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex });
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

    // Player Physics State
    const player = { x: 0, z: 19.5, yaw: 0, pitch: 0 };
    let recoilZ = 0;
    let recoilPitch = 0;
    let boltSlide = 0;
    let flashLife = 0;
    let hitmarkerTimer = 0;
    let damageTimer = 0;
    let adsLerp = 0;
    let walkBob = 0;
    let lastNearbyIdx = -1;
    let lastAtPad = false;
    let lastLockKey = '';

    const raycaster = new THREE.Raycaster();
    const tmpMuzzle = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();

    const collidesWithObstacle = (nx: number, nz: number) => {
      if (nx < -ARENA_HALF + 0.9 || nx > ARENA_HALF - 0.9 || nz < -ARENA_HALF + 0.9 || nz > ARENA_HALF - 0.9) {
        return true;
      }
      for (const box of obstacles) {
        if (nx > box.minX && nx < box.maxX && nz > box.minZ && nz < box.maxZ) return true;
      }
      return false;
    };

    // Helper: find locked target under center crosshair (or cone assist) for crystal-clear aiming HUD & firing!
    const findAimedTarget = (ndcX = 0, ndcY = 0) => {
      const aliveHitboxes = enemies.filter((e) => e.alive).flatMap((e) => [e.headHitbox, e.bodyHitbox]);
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const hits = raycaster.intersectObjects(aliveHitboxes, false);
      if (hits.length > 0) {
        const en = enemies[hits[0].object.userData.enemyId as number];
        if (en && en.alive) {
          return { enemy: en, point: hits[0].point, isHead: Boolean(hits[0].object.userData.isHead) };
        }
      }

      // Generous mobile-friendly reticle cone lock (shows RED-GOLD LOCK before you even shoot!)
      const isPortrait = camera.aspect < 1.0;
      let bestDist = isPortrait ? (adsRef.current ? 0.17 : 0.24) : adsRef.current ? 0.14 : 0.17;
      let bestEn: Enemy3D | null = null;
      let bestHead = false;
      for (const en of enemies) {
        if (!en.alive) continue;
        const distW = Math.hypot(en.x - player.x, en.z - player.z);
        if (distW > 34) continue;
        const headY = en.isBoss ? 3.55 : en.isElite ? 2.1 : 1.82;
        const chestY = en.isBoss ? 2.3 : en.isElite ? 1.4 : 1.25;
        tmpProj.set(en.x, headY, en.z).project(camera);
        if (tmpProj.z > -1 && tmpProj.z < 1) {
          const hd = Math.hypot(tmpProj.x - ndcX, tmpProj.y - ndcY);
          if (hd < bestDist * 0.68) {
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
          ? bestEn.isBoss
            ? 3.55
            : 1.85
          : bestEn.isBoss
            ? 2.3
            : 1.28;
        return { enemy: bestEn, point: new THREE.Vector3(bestEn.x, ty, bestEn.z), isHead: bestHead };
      }
      return null;
    };

    // Player Live Fire Function (scales with Weapon Level + Skin + Range Power + Ammo Overdrive!)
    const fireWeapon = (clientX?: number, clientY?: number) => {
      if (pausedRef.current || finishedRef.current) return;
      const wp = weaponRef.current;
      SFX.weaponFire(wp.archetype);
      recoilZ = Math.min(0.2, recoilZ + 0.085);
      recoilPitch = Math.min(0.14, recoilPitch + 0.05);
      boltSlide = 1.0;
      flashLife = 0.07;
      muzzleFlashLight.intensity = 16;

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
      const tracerHex =
        ammoBoostRef.current > 0
          ? 0x38bdf8
          : skinRef.current.id !== 'default'
            ? skinRef.current.tracerHex
            : parseInt(wp.accentColor.replace('#', ''), 16) || 0xfbbf24;

      if (target && target.enemy.alive) {
        const { enemy, point, isHead } = target;
        spawnTracer(tmpMuzzle, point, isHead ? 0xfde047 : tracerHex, ammoBoostRef.current > 0);
        spawnSparks(point, isHead ? 0xfde047 : 0xff9248, isHead ? 28 : 16);

        const baseGunDmg = wp.archetype === 'awm' || wp.archetype === 'railgun' ? 88 : wp.archetype === 'scarh' ? 62 : 48;
        const powerMul = 1 + dmgBonusRef.current / 100;
        const overdriveMul = ammoBoostRef.current > 0 ? 1.55 : 1;
        const headMul = isHead ? 1.9 : 1;

        let finalDmg = Math.round(baseGunDmg * powerMul * overdriveMul * headMul);
        let dmgTone: 'normal' | 'crit' | 'shield' = isHead ? 'crit' : 'normal';
        let popupLabel = isHead ? `爆头 -${finalDmg}!` : `-${finalDmg}`;

        // Boss Shield Mechanics: MUST crack Supply Crates to shatter Boss shields!
        if (enemy.isBoss && enemy.shieldLayers > 0) {
          finalDmg = Math.max(8, Math.round(finalDmg * 0.22));
          dmgTone = 'shield';
          popupLabel = `护盾减伤 -${finalDmg}（快开破盾箱!）`;
        } else if (enemy.isBoss && enemy.stunTimer > 0) {
          finalDmg = Math.round(finalDmg * 2.2);
          dmgTone = 'crit';
          popupLabel = `破盾虚弱暴击 -${finalDmg}!`;
        }

        enemy.hp = Math.max(0, enemy.hp - finalDmg);
        enemy.hitFlash = 0.25;
        setHitmarker(isHead || dmgTone === 'crit' ? 'headshot' : 'hit');
        hitmarkerTimer = 0.28;
        flashDmgPopup(popupLabel, dmgTone);
        SFX.hit(isHead || dmgTone === 'crit' ? 5 : 2);
        if (enemy.isBoss) syncBossHud();

        if (enemy.hp <= 0) {
          enemy.alive = false;
          enemy.root.visible = false;
          enemy.respawnTimer = enemy.isBoss ? 99999 : 16;
          spawnSparks(new THREE.Vector3(enemy.x, enemy.isBoss ? 2.4 : 1.3, enemy.z), 0xfde047, enemy.isBoss ? 65 : 36);
          const reward = Math.round(
            (enemy.isBoss ? 1100 : enemy.isElite ? 280 : isHead ? 210 : 140) * (1 + wp.coinBonusPct / 100)
          );
          setKills((k) => k + 1);
          if (isHead) setHeadshots((hs) => hs + 1);
          setBagCoins((c) => c + reward);
          setArmor((a) => Math.min(maxArmorRef.current, a + (enemy.isBoss ? 60 : 15)));
          setHp((cur) => Math.min(100, cur + (enemy.isBoss ? 40 : 8)));
          if (enemy.isBoss) {
            SFX.extractSuccess();
            syncBossHud();
            showToast(
              `BOSS 已击破 · ${stageDef.bossName}!`,
              `+${reward} 币！快前往绿色 H 直升机撤离点带出战利品！`,
              'gold',
              3200
            );
          } else {
            showToast(
              isHead ? 'HEADSHOT · 一枪爆头!' : enemy.isElite ? '击毙重装精英!' : '击毙巡逻敌军!',
              `+${reward} 哈夫币 · 护甲 +15`,
              isHead || enemy.isElite ? 'gold' : 'cyan',
              1100
            );
          }
        }
      } else {
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
        const farPoint = camera.position.clone().addScaledVector(raycaster.ray.direction, 38);
        spawnTracer(tmpMuzzle, farPoint, tracerHex);
      }
    };

    fireFnRef.current = fireWeapon;

    const addLookDelta = (dx: number, dy: number) => {
      if (pausedRef.current || finishedRef.current) return;
      const sensX = adsRef.current ? 0.0024 : 0.0052;
      const sensY = adsRef.current ? 0.0018 : 0.0036;
      player.yaw -= dx * sensX;
      player.pitch = Math.max(-0.42, Math.min(0.45, player.pitch - dy * sensY));
    };
    addLookFnRef.current = addLookDelta;

    // Window-Tracked Multi-Touch Look Drag + Tap-to-Open-Crate (Touch NEVER misfires gunshots!)
    const dom = renderer.domElement;
    let lookPointerId: number | null = null;
    let lookStartX = 0;
    let lookStartY = 0;
    let lookLastX = 0;
    let lookLastY = 0;
    let lookDragged = false;

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      if (e.button === 2) {
        e.preventDefault();
        setAdsActive((v) => !v);
        return;
      }
      if (e.pointerId === joyPointerIdRef.current || e.pointerId === firePointerIdRef.current) return;
      lookPointerId = e.pointerId;
      lookStartX = e.clientX;
      lookStartY = e.clientY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      lookDragged = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (lookPointerId !== e.pointerId || pausedRef.current) return;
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
      if (lookPointerId !== e.pointerId) return;
      lookPointerId = null;
      if (!lookDragged && !pausedRef.current) {
        const rect = dom.getBoundingClientRect();
        const tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ty = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        raycaster.setFromCamera(new THREE.Vector2(tx, ty), camera);
        const crateHits = raycaster.intersectObjects(crateHitboxes, false);
        if (crateHits.length > 0) {
          const cIdx = crateHits[0].object.userData.crateIndex as number;
          const c3 = crates3D[cIdx];
          if (c3 && !c3.opened && Math.hypot(player.x - c3.x, player.z - c3.z) <= 8.2) {
            openCrateModalRef.current?.(cIdx);
            return;
          }
        }
        // Desktop mouse click ALWAYS fires straight down the fixed center crosshair (0,0)!
        // Mobile touch strictly uses the dedicated FIRE button — zero accidental shots!
        if (e.pointerType === 'mouse') {
          fireWeapon();
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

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
    });
    resizeObs.observe(host);

    // ==================== MAIN 60FPS GAMEPLAY LOOP ====================
    let rafId = 0;
    let lastNow = performance.now();
    let lastAttrSync = 0;
    let lastLockSync = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastNow = now;
        return;
      }
      const dt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      const t = now * 0.001;
      const isNarrow = camera.aspect < 1.15;

      // Clear any held movement/look state immediately when a supply crate modal pauses combat
      if (pausedRef.current || finishedRef.current) {
        lookPointerId = null;
        joyPointerIdRef.current = null;
        joyVecRef.current = { x: 0, y: 0 };
        for (const k of Object.keys(keysRef.current)) keysRef.current[k] = false;
      }

      // Player Movement (Keyboard WASD/Arrows + Mobile Virtual Joystick)
      if (!pausedRef.current && !finishedRef.current) {
        const ks = keysRef.current;
        const turnSpeed = 2.0;
        if (ks.KeyQ) player.yaw += turnSpeed * dt;
        if (ks.KeyE) player.yaw -= turnSpeed * dt;

        let forward = 0;
        let strafe = 0;
        if (ks.KeyW || ks.ArrowUp) forward += 1;
        if (ks.KeyS || ks.ArrowDown) forward -= 1;
        if (ks.KeyD || ks.ArrowRight) strafe += 1;
        if (ks.KeyA || ks.ArrowLeft) strafe -= 1;

        forward += -joyVecRef.current.y;
        strafe += joyVecRef.current.x;

        const mag = Math.hypot(forward, strafe);
        if (mag > 0.06) {
          const norm = mag > 1 ? 1 / mag : 1;
          const speed = (adsRef.current ? 4.6 : 7.8) * norm;
          const sinY = Math.sin(player.yaw);
          const cosY = Math.cos(player.yaw);
          const vx = (-sinY * forward + cosY * strafe) * speed * dt;
          const vz = (-cosY * forward - sinY * strafe) * speed * dt;

          if (!collidesWithObstacle(player.x + vx, player.z)) player.x += vx;
          if (!collidesWithObstacle(player.x, player.z + vz)) player.z += vz;
          walkBob += dt * 11;
        }
      }

      if (now - lastAttrSync > 100) {
        lastAttrSync = now;
        host.dataset.playerX = player.x.toFixed(2);
        host.dataset.playerZ = player.z.toFixed(2);
        host.dataset.playerYaw = player.yaw.toFixed(3);
      }

      // Camera & Clean Transparent ADS Zoom (hides 3D gun metal in ADS so aiming is 100% crystal clear!)
      camera.position.set(player.x, 1.65 + Math.sin(walkBob) * 0.032, player.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch + recoilPitch * 0.35;

      const wantFov = adsRef.current ? 28 : 62;
      if (Math.abs(wantFov - camera.fov) > 0.05) {
        camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 13);
        camera.updateProjectionMatrix();
      }

      adsLerp += ((adsRef.current ? 1 : 0) - adsLerp) * Math.min(1, dt * 13);
      weaponRig.visible = adsLerp < 0.72;

      recoilZ *= Math.exp(-14 * dt);
      recoilPitch *= Math.exp(-12 * dt);
      boltSlide = Math.max(0, boltSlide - dt * 8);

      const hipPos = new THREE.Vector3(
        isNarrow ? builtWeapon.hipOffset.x * 0.56 : builtWeapon.hipOffset.x * 0.88,
        builtWeapon.hipOffset.y + 0.015,
        builtWeapon.hipOffset.z + 0.04
      );
      const wpPos = new THREE.Vector3().lerpVectors(hipPos, builtWeapon.adsOffset, adsLerp);
      weaponRig.position.set(
        wpPos.x + Math.cos(walkBob * 0.5) * 0.008 * (1 - adsLerp),
        wpPos.y + Math.abs(Math.sin(walkBob)) * 0.01 * (1 - adsLerp),
        wpPos.z + recoilZ
      );
      weaponRig.rotation.set(recoilPitch, isNarrow ? 0.06 : 0.03, 0);
      builtWeapon.boltGroup.position.z = boltSlide * 0.075;

      if (flashLife > 0) {
        flashLife = Math.max(0, flashLife - dt);
        muzzleFlashLight.intensity = Math.max(0, muzzleFlashLight.intensity - dt * 240);
      } else {
        muzzleFlashLight.intensity = 0;
      }
      if (hitmarkerTimer > 0) {
        hitmarkerTimer = Math.max(0, hitmarkerTimer - dt);
        if (hitmarkerTimer === 0) setHitmarker('none');
      }
      if (damageTimer > 0) {
        damageTimer = Math.max(0, damageTimer - dt);
        if (damageTimer === 0) setDamageFlash(false);
      }

      // Live Center Reticle Target Lock HUD (throttled ~12Hz for zero jank!)
      if (!pausedRef.current && now - lastLockSync > 85) {
        lastLockSync = now;
        const aimed = findAimedTarget(0, 0);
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
              hpPct: 0,
              isBoss: false,
              shieldLayers: 0,
              stunned: false,
            });
          }
        }
      }

      // Animate Supply Crates & detect nearest locked crate
      let nearestIdx = -1;
      let nearestDist = 5.0;
      for (const c3 of crates3D) {
        const wantLid = c3.opened ? -1.65 : 0;
        c3.openAngle += (wantLid - c3.openAngle) * Math.min(1, dt * 6);
        c3.lidPivot.rotation.x = c3.openAngle;
        if (!c3.opened) {
          c3.beacon.rotation.y += dt * 1.6;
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

      padRing.rotation.z = t * 0.9;
      const onPad = Math.hypot(player.x - EXTRACT_POS.x, player.z - EXTRACT_POS.z) < 4.0;
      if (onPad !== lastAtPad) {
        lastAtPad = onPad;
        setAtExtractPad(onPad);
      }

      // Animate Enemies, Elites & Multi-Phase Sector Boss (Harder Tactical Combat!)
      for (const en of enemies) {
        if (!en.alive) {
          if (!pausedRef.current && !en.isBoss) {
            en.respawnTimer -= dt;
            if (en.respawnTimer <= 0) {
              en.alive = true;
              en.hp = en.maxHp;
              en.x = en.homeX;
              en.z = en.homeZ;
              en.root.position.set(en.x, 0, en.z);
              en.root.visible = true;
            }
          }
          continue;
        }

        if (en.shieldDome && en.shieldDome.visible) {
          en.shieldDome.rotation.y += dt * 1.2;
          const pulse = 0.2 + Math.sin(t * 5) * 0.08;
          (en.shieldDome.material as THREE.MeshBasicMaterial).opacity = pulse;
        }

        if (!pausedRef.current && !finishedRef.current) {
          if (en.stunTimer > 0) {
            en.stunTimer = Math.max(0, en.stunTimer - dt);
            if (en.isBoss && en.stunTimer === 0) syncBossHud();
          } else {
            const distPlayer = Math.hypot(player.x - en.x, player.z - en.z);
            const engageDist = en.isBoss ? 25 : en.isElite ? 21 : 18.5;
            if (distPlayer < engageDist) {
              const faceAng = Math.atan2(player.x - en.x, player.z - en.z);
              en.root.rotation.y = faceAng;

              // Elites & Boss actively close distance / strafe to pressure the player!
              if ((en.isElite || en.isBoss) && distPlayer > 8.5) {
                const step = en.speed * 0.55 * dt;
                const nx = en.x + Math.sin(faceAng) * step;
                const nz = en.z + Math.cos(faceAng) * step;
                if (!collidesWithObstacle(nx, nz)) {
                  en.x = nx;
                  en.z = nz;
                  en.root.position.set(en.x, 0, en.z);
                  en.leftLeg.rotation.x = Math.sin(t * 8 + en.id) * 0.45;
                  en.rightLeg.rotation.x = -Math.sin(t * 8 + en.id) * 0.45;
                }
              }

              en.fireCooldown -= dt;
              if (en.fireCooldown <= 0) {
                const stageRateBoost = Math.max(0.65, 1 - stageDef.stage * 0.06);
                en.fireCooldown = (en.isBoss ? 1.55 : en.isElite ? 1.85 : 2.15) * stageRateBoost + Math.random() * 0.5;
                const from = new THREE.Vector3(en.x, en.isBoss ? 2.4 : 1.38, en.z);
                const to = new THREE.Vector3(
                  player.x + (Math.random() - 0.5) * 0.65,
                  1.35 + (Math.random() - 0.5) * 0.3,
                  player.z
                );
                spawnTracer(from, to, en.isBoss ? 0xf59e0b : 0xf43f5e, en.isBoss);

                // Real incoming damage — encourages using cover & cracking Medkit Crates!
                const hitChance = en.isBoss ? 0.66 : en.isElite ? 0.58 : 0.48;
                if (Math.random() < hitChance) {
                  SFX.damage();
                  setDamageFlash(true);
                  damageTimer = 0.28;
                  const armorDmg = en.isBoss ? 22 : en.isElite ? 16 : 12;
                  const hpDmg = en.isBoss ? 16 : en.isElite ? 12 : 9;
                  setArmor((prevA) => {
                    if (prevA >= armorDmg) return prevA - armorDmg;
                    const bleed = hpDmg + Math.round((armorDmg - prevA) * 0.45);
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
                en.leftLeg.rotation.x = Math.sin(t * 7 + en.id) * 0.45;
                en.rightLeg.rotation.x = -Math.sin(t * 7 + en.id) * 0.45;
              }
            }
          }
        }

        const hpFrac = Math.max(0.01, en.hp / en.maxHp);
        en.hpBarFill.scale.x = hpFrac;
        en.hpBarFill.position.x = -(1 - hpFrac) * 0.53;
        en.hpBarFill.parent?.children.forEach((ch) => {
          if (ch.position.y > 2.2) ch.lookAt(camera.position);
        });
      }

      // Tracers & Sparks
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          scene.remove(tr.mesh);
          tr.mesh.geometry.dispose();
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
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        sp.vy -= 16 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y = Math.max(0.04, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
      }

      // Live Tactical Minimap Radar
      const mm = minimapRef.current;
      if (mm) {
        const ctx = mm.getContext('2d');
        if (ctx) {
          const S = mm.width;
          const toMap = (v: number) => ((v + ARENA_HALF) / (ARENA_HALF * 2)) * (S - 10) + 5;
          ctx.clearRect(0, 0, S, S);
          ctx.fillStyle = 'rgba(8, 13, 22, 0.9)';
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
            ctx.fillStyle = CRATE_SUPPLY_META[c3.supplyType].cssColor;
            ctx.fillRect(toMap(c3.x) - 2.5, toMap(c3.z) - 2.5, 5, 5);
          }

          // Enemies & Boss Skull Dot
          for (const en of enemies) {
            if (!en.alive) continue;
            ctx.fillStyle = en.isBoss ? '#facc15' : en.isElite ? '#fb923c' : '#f43f5e';
            ctx.beginPath();
            ctx.arc(toMap(en.x), toMap(en.z), en.isBoss ? 4.8 : 2.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // Player facing arrow
          const px = toMap(player.x);
          const pz = toMap(player.z);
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

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      envRT.dispose();
      renderer.dispose();
    };
  }, [stageDef, flashDmgPopup, showToast]);

  // Desktop Keyboard Controls (WASD, F to interact, Space to shoot, 1-4 in quiz modal)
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
      keysRef.current[e.code] = true;

      if (activeCrateIdx !== null && activeCrate) {
        const opts = activeCrate.task.options;
        if (opts && !quizFeedback && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < opts.length) handleOptionAnswer(idx);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        fireFnRef.current?.();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        if (nearbyCrateIdx >= 0) {
          openCrateModal(nearbyCrateIdx);
        } else if (atExtractPad && canExtract) {
          triggerExtraction(true, false);
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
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

  return (
    <section className="range3d-stage-shell combat-tall roam3d-shell">
      {/* LIVE 3D FREE-ROAM WEBGL CANVAS */}
      <div className="range3d-canvas-host cursor-grab">
        <div ref={hostRef} className="range3d-webgl-mount" />
        {damageFlash && <div className="range3d-damage-rim" aria-hidden="true" />}

        {/* CRYSTAL-CLEAR TRANSPARENT HOLOGRAPHIC ADS SCOPE (0% 3D GUN BLOCKING!) */}
        {activeCrateIdx === null && adsActive && (
          <div className="roam3d-ads-scope" aria-hidden="true">
            <div className="roam-scope-ring" />
            <div className="roam-scope-h" />
            <div className="roam-scope-v" />
            <span className="roam-scope-tag">2.4× HOLO · {weapon.code}</span>
          </div>
        )}

        {/* RAZOR-SHARP DYNAMIC TACTICAL CROSSHAIR + LIVE TARGET LOCK HUD */}
        {activeCrateIdx === null && (
          <div
            className={`roam3d-crosshair ${aimLock.locked ? 'target-locked' : ''} ${aimLock.isHead ? 'head-locked' : ''} ${hitmarker !== 'none' ? `hm-${hitmarker}` : ''}`}
            aria-hidden="true"
          >
            <span className="r-ring" />
            <span className="r-top" />
            <span className="r-bottom" />
            <span className="r-left" />
            <span className="r-right" />
            <span className="r-dot" />
            {hitmarker !== 'none' && <span className="r-hitmarker">✕</span>}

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
      </div>

      {/* TOP STACKED HUD: RADAR + HEALTH/ARMOR/OVERDRIVE + BOSS BAR */}
      <div className="roam3d-top-hud">
        <div className="roam3d-radar-wrap">
          <canvas ref={minimapRef} width={96} height={96} className="roam3d-minimap" />
          <div className="roam3d-stats-col">
            <div className="roam3d-stat-row">
              <span className={`range3d-pill ${hp <= 35 ? 'danger' : 'emerald'}`}>
                <Heart size={12} /> {hp}
              </span>
              <span className="range3d-pill">
                <Shield size={12} /> {armor}
              </span>
              <span className="range3d-pill hot">
                <Package size={12} /> {openedCount}/{crates.length}
              </span>
              {ammoBoostSec > 0 && (
                <span className="range3d-pill emerald">
                  <Flame size={12} /> +55% ({ammoBoostSec}s)
                </span>
              )}
            </div>
            <div className="roam3d-stat-row">
              <span className="range3d-pill muted">
                <span className="roam3d-wp-code">{stageDef.shortTitle} · </span>击杀 {kills} · +{bagCoins.toLocaleString()}币
              </span>
            </div>
          </div>
        </div>

        <div className="range3d-hud-cluster">
          {canExtract && (
            <button
              id="btn-roam-quick-extract"
              type="button"
              className="btn btn-emerald btn-sm"
              onClick={() => triggerExtraction(atExtractPad, false)}
            >
              <PlaneTakeoff size={14} /> {bossHud.defeated ? '胜利撤离' : '提前撤离'}
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onAbort}>
            <RotateCcw size={13} /> 撤出
          </button>
        </div>
      </div>

      {/* COMPACT LIVE BOSS SHIELD & HP BAR */}
      {activeCrateIdx === null && !bossHud.defeated && (
        <div className={`roam3d-boss-bar ${bossHud.stunned ? 'stunned' : ''}`}>
          <div className="boss-bar-top">
            <span className="boss-bar-name">
              <Skull size={12} /> {stageDef.bossName}
            </span>
            <span className="boss-bar-shield">
              {bossHud.stunned
                ? '⚡ 破盾虚弱！火力全开 2.2×'
                : bossHud.shieldLayers > 0
                  ? `🛡 护盾 ${bossHud.shieldLayers}/${bossHud.maxShieldLayers}（找黄/红光柱箱破盾）`
                  : '护盾已碎 · 集火击杀！'}
            </span>
          </div>
          <div className="boss-bar-track">
            <div className="boss-bar-fill" style={{ width: `${bossHpPct}%` }} />
          </div>
        </div>
      )}

      {/* AUTO-FADING MOBILE TOUCH GUIDE */}
      {showMobileGuide && activeCrateIdx === null && !callout && (
        <div className="roam3d-mobile-tip">
          左手摇杆走动 · 右屏滑屏瞄准 · 点开镜更清晰 · 开医疗/破盾箱打败 BOSS！
        </div>
      )}

      {/* FLOATING CALLOUT BANNER */}
      {callout && (
        <div className={`range3d-streak-callout ${callout.tone}`}>
          <div className="streak-title">{callout.title}</div>
          <div className="streak-sub">{callout.sub}</div>
        </div>
      )}

      {/* CONTEXT INTERACT BUTTON (PURE IMMERSIVE MILITARY SUPPLY LABELS — ZERO "TEXTBOOK" LABELS!) */}
      {activeCrateIdx === null && nearbyCrate && !nearbyCrate.opened && (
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
              <span className="roam3d-kbd-prefix">[F] </span>
              打开{CRATE_SUPPLY_META[nearbyCrate.supplyType].name}（
              {CRATE_SUPPLY_META[nearbyCrate.supplyType].lockLabel} ·{' '}
              {CRATE_SUPPLY_META[nearbyCrate.supplyType].effectTag}）
            </span>
          </button>
        </div>
      )}

      {activeCrateIdx === null && !nearbyCrate && atExtractPad && canExtract && (
        <div className="roam3d-interact-bar">
          <button
            id="btn-roam-extract-pad"
            type="button"
            className="btn btn-emerald roam3d-interact-btn"
            onClick={() => triggerExtraction(true, false)}
          >
            <PlaneTakeoff size={16} />
            <span>
              <span className="roam3d-kbd-prefix">[F] </span>呼叫直升机安全撤离（+{bagCoins.toLocaleString()}币 + 500 实地撤离奖）
            </span>
          </button>
        </div>
      )}

      {/* DUAL-THUMB TOUCH CONTROLS (GLOWING JOYSTICK + HOLD-TO-FIRE + TRANSPARENT ADS SCOPE) */}
      {activeCrateIdx === null && (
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
            <button
              id="btn-roam-ads"
              type="button"
              className={`roam3d-ads-btn ${adsActive ? 'active' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                SFX.click();
                setAdsActive((v) => !v);
              }}
              aria-label="全息开镜瞄准"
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
                fireFnRef.current?.();
                fireHoldTimerRef.current = window.setInterval(() => {
                  fireFnRef.current?.();
                }, 170);
              }}
              aria-label="开火射击（按住可拖动瞄准）"
            >
              <Crosshair size={24} />
              <span>开火</span>
            </button>
          </div>

          <div className="roam3d-desktop-hint">
            WASD 走动 · 拖动 360° 瞄准 · 右键全息开镜 · 点击/空格开火 · 走近物资箱按 [F] 解锁补血/破盾 · 击杀 BOSS 后去 H 点撤离
          </div>
        </>
      )}

      {/* ==================== IMMERSIVE SUPPLY CRATE DECRYPTION TERMINAL ==================== */}
      {activeCrate && (
        <div className="roam3d-quiz-backdrop">
          <div className={`roam3d-quiz-card supply-${activeCrate.supplyType}`}>
            <div className="roam3d-quiz-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span className={`tag ${CRATE_SUPPLY_META[activeCrate.supplyType].tagClass}`}>
                  {CRATE_SUPPLY_META[activeCrate.supplyType].name} · {activeCrate.task.codename}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#a7f3d0' }}>
                  {CRATE_SUPPLY_META[activeCrate.supplyType].effectTag}
                </span>
              </div>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={() => {
                  stopSpeech();
                  setActiveCrateIdx(null);
                  setQuizFeedback(null);
                }}
                aria-label="暂不开箱"
              >
                <X size={15} />
              </button>
            </div>

            {/* OPTIONAL CONTEXT PASSAGE / INTEL DISPATCH EXCERPT (FOR CLOZE & READING) */}
            {activeCrate.task.passageExcerpt && (
              <div className="roam3d-intel-excerpt">{activeCrate.task.passageExcerpt}</div>
            )}

            {/* TASK PROMPT BODY (RESPECTING STRICT ANTI-SPOILER AUDIO RULE!) */}
            {activeCrate.task.kind !== 'spell' ? (
              <>
                <div className="roam3d-quiz-prompt">
                  {activeCrate.task.kind === 'vocab_audio' ? (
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

                {quizFeedback && (
                  <div
                    className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`}
                    style={{ width: '100%', justifyContent: 'center', textAlign: 'center' }}
                  >
                    {quizFeedback.ok && <CheckCircle2 size={15} />}
                    <span>{quizFeedback.msg}</span>
                  </div>
                )}

                <div className="roam3d-quiz-grid">
                  {(activeCrate.task.options || []).map((optText, idx) => {
                    const isRight = quizFeedback?.ok && idx === activeCrate.task.answerIndex;
                    const isWrong = quizFeedback && !quizFeedback.ok && quizFeedback.chosenIdx === idx;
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
                  {activeCrate.task.audioText && (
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
                      onClick={() => setHintLevel((v) => Math.min(2, v + 1))}
                    >
                      <Eye size={13} /> {hintLevel === 0 ? '首尾提示' : '音节提示'}
                    </button>
                  )}
                </div>

                {hintLevel > 0 && !repairAttempt && activeCrate.task.spellTarget && (
                  <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', textAlign: 'center' }}>
                    {hintLevel === 1
                      ? `首尾提示：${activeCrate.task.spellTarget[0]} ${'_ '.repeat(Math.max(1, activeCrate.task.spellTarget.length - 2))}${activeCrate.task.spellTarget.slice(-1)} (${activeCrate.task.spellTarget.length}位)`
                      : `音节结构：${splitSyllables(activeCrate.task.spellTarget).map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`).join(' - ')}`}
                  </div>
                )}

                {quizFeedback && (
                  <div className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`} style={{ width: '100%', justifyContent: 'center' }}>
                    <CheckCircle2 size={15} /> {quizFeedback.msg}
                  </div>
                )}

                {repairAttempt && repairDiff && activeCrate.task.spellTarget ? (
                  <div className="range3d-repair-box">
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fda4af', marginBottom: 6 }}>
                      密钥偏差！红金对比纠错 → 完整复核一遍即可开启补给箱：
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
                        onChange={(e) => setRepairText(e.target.value)}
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
                            disabled={t.used}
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
