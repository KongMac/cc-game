import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CheckCircle2,
  Crosshair,
  Eye,
  Focus,
  Headphones,
  Heart,
  Keyboard,
  Lock,
  Package,
  PlaneTakeoff,
  RotateCcw,
  Shield,
  Volume2,
  X,
} from 'lucide-react';
import type { TacticalWeaponSpec } from '../data/gameCatalog';
import { VOCAB_LIST } from '../data/vocab';
import type { SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';
import { buildTacticalWeapon3D, type BuiltWeapon3D } from './weapons3d';

export interface RoamArenaResult {
  wordsCleared: VocabWord[];
  missedIds: string[];
  firstTryPct: number;
  coinsEarned: number;
  enemiesDefeated: number;
  headshots: number;
  relics: string[];
  extractedAtPad: boolean;
}

interface TacticalRoamArena3DProps {
  weapon: TacticalWeaponSpec;
  sector: SectorId;
  squadWords: VocabWord[];
  squadTitle: string;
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

type CrateTier = 'en2zh' | 'zh2en' | 'spell';

interface CrateData {
  id: string;
  word: VocabWord;
  tier: CrateTier;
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
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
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
  tier: CrateTier;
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

const ARENA_HALF = 25;
const EXTRACT_POS = { x: 0, z: -20.5 };

const CRATE_ANCHORS: [number, number][] = [
  [-2.1, 14.0],
  [6.8, 9.6],
  [-11.8, 8.2],
  [0.0, -4.5],
  [0.0, -14.8],
  [-11.0, -13.5],
  [11.0, -13.5],
  [14.5, -1.5],
];

const RELIC_NAMES = ['黄金怀表', '曼德尔砖', '非洲之心', '加密雷达芯', '绝密怀表'];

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

function createGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#293444';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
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
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 900; i++) {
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
  sector,
  squadWords,
  squadTitle,
  speechRate,
  onRecordAnswer,
  onCompleteRoam,
  onAbort,
}: TacticalRoamArena3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);

  // Build crates directly from the active squad words (3 tiers: Blue en->zh, Purple zh->en silent, Gold spell!)
  const initialCrates = useMemo<CrateData[]>(() => {
    const words = squadWords.slice(0, CRATE_ANCHORS.length);
    return words.map((word, idx) => {
      // Distribute tiers cleanly: at least 1 en2zh (audio), 1 zh2en (silent), and last 1-2 Gold blind-spell crates!
      let tier: CrateTier;
      if (words.length <= 2) {
        tier = idx === 0 ? 'en2zh' : 'spell';
      } else if (idx >= words.length - Math.max(1, Math.floor(words.length / 3))) {
        tier = 'spell';
      } else {
        tier = idx % 2 === 0 ? 'en2zh' : 'zh2en';
      }
      const [x, z] = CRATE_ANCHORS[idx % CRATE_ANCHORS.length];
      return {
        id: `crate-${word.id}-${idx}`,
        word,
        tier,
        x,
        z,
        opened: false,
        rewardCoins: tier === 'spell' ? 900 : tier === 'zh2en' ? 420 : 280,
        relicName: tier === 'spell' ? RELIC_NAMES[idx % RELIC_NAMES.length] : undefined,
      };
    });
  }, [squadWords]);

  const [crates, setCrates] = useState<CrateData[]>(initialCrates);
  const [hp, setHp] = useState(100);
  const [armor, setArmor] = useState(100);
  const [bagCoins, setBagCoins] = useState(0);
  const [relics, setRelics] = useState<string[]>([]);
  const [kills, setKills] = useState(0);
  const [headshots, setHeadshots] = useState(0);
  const [adsActive, setAdsActive] = useState(false);
  const [hitmarker, setHitmarker] = useState<'none' | 'hit' | 'headshot'>('none');
  const [damageFlash, setDamageFlash] = useState(false);
  const [callout, setCallout] = useState<null | { title: string; sub: string; tone: 'gold' | 'cyan' | 'danger' }>(
    null
  );
  const [nearbyCrateIdx, setNearbyCrateIdx] = useState<number>(-1);
  const [atExtractPad, setAtExtractPad] = useState(false);

  // Crate Quiz Modal state (MUST answer to open supply crate!)
  const [activeCrateIdx, setActiveCrateIdx] = useState<number | null>(null);
  const [quizOptions, setQuizOptions] = useState<VocabWord[]>([]);
  const [quizFeedback, setQuizFeedback] = useState<null | { ok: boolean; chosenId?: string; msg: string }>(null);
  const [spellInput, setSpellInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [showTilePad, setShowTilePad] = useState(false);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>([]);
  const [repairAttempt, setRepairAttempt] = useState<string | null>(null);
  const [repairText, setRepairText] = useState('');

  // Scoring trackers
  const [totalChecks, setTotalChecks] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [showMobileGuide, setShowMobileGuide] = useState(true);

  const spellInputRef = useRef<HTMLInputElement | null>(null);
  const repairInputRef = useRef<HTMLInputElement | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const fireHoldTimerRef = useRef<number | null>(null);

  // Refs synced to 3D loop (zero React re-render per frame!)
  const cratesRef = useRef<CrateData[]>(crates);
  const pausedRef = useRef(false);
  const adsRef = useRef(false);
  const weaponRef = useRef(weapon);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const fireFnRef = useRef<((clientX?: number, clientY?: number) => void) | null>(null);
  const openCrateFnRef = useRef<((idx: number) => void) | null>(null);
  const openCrateModalRef = useRef<((idx: number) => void) | null>(null);

  const stopAutoFire = useCallback(() => {
    if (fireHoldTimerRef.current !== null) {
      window.clearInterval(fireHoldTimerRef.current);
      fireHoldTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setShowMobileGuide(false), 4800);
    return () => {
      window.clearTimeout(t);
      stopAutoFire();
    };
  }, [stopAutoFire]);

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

  const showToast = useCallback(
    (title: string, sub: string, tone: 'gold' | 'cyan' | 'danger' = 'gold', ms = 1500) => {
      setCallout({ title, sub, tone });
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = window.setTimeout(() => setCallout(null), ms);
    },
    []
  );

  const unitPool = useMemo(() => {
    const unit = VOCAB_LIST.filter((w) => w.sector === sector);
    return unit.length >= 4 ? unit : VOCAB_LIST;
  }, [sector]);

  const openedCount = useMemo(() => crates.filter((c) => c.opened).length, [crates]);
  const allCratesOpened = openedCount >= crates.length && crates.length > 0;
  const activeCrate = activeCrateIdx !== null ? crates[activeCrateIdx] : null;

  const openCrateModal = useCallback(
    (idx: number) => {
      const crate = cratesRef.current[idx];
      if (!crate || crate.opened) return;
      SFX.click();
      stopAutoFire();
      setActiveCrateIdx(idx);
      setQuizFeedback(null);
      setSpellInput('');
      setHintLevel(0);
      setRepairAttempt(null);
      setRepairText('');
      const isTouchMobile =
        typeof window !== 'undefined' &&
        (window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches);

      if (crate.tier === 'en2zh' || crate.tier === 'zh2en') {
        setShowTilePad(false);
        const distractors = shuffle(
          unitPool.filter(
            (w) => w.id !== crate.word.id && w.word.toLowerCase() !== crate.word.word.toLowerCase()
          )
        ).slice(0, 3);
        const fallback =
          distractors.length < 3
            ? shuffle(VOCAB_LIST.filter((w) => w.id !== crate.word.id)).slice(0, 3 - distractors.length)
            : [];
        setQuizOptions(shuffle([crate.word, ...distractors, ...fallback]).slice(0, 4));
        // STRICT AUDIO RULE: ONLY auto-speak on English -> Chinese (en2zh); NEVER on Chinese -> English (zh2en)!
        if (crate.tier === 'en2zh') {
          speakEnglish(crate.word.word, speechRate);
        }
      } else {
        setTiles(makeTiles(crate.word.word));
        // On mobile touch browsers, auto-open tactile letter tiles so system keyboard neither covers modal nor leaks autocorrect!
        setShowTilePad(isTouchMobile);
        if (!isTouchMobile) {
          window.setTimeout(() => spellInputRef.current?.focus(), 70);
        }
      }
    },
    [unitPool, speechRate, stopAutoFire]
  );

  useEffect(() => {
    openCrateModalRef.current = openCrateModal;
  }, [openCrateModal]);

  const triggerExtraction = useCallback(
    (extractedAtPad: boolean) => {
      const openedWords = crates.filter((c) => c.opened).map((c) => c.word);
      const padBonus = extractedAtPad ? 500 : 0;
      const pct = totalChecks > 0 ? Math.round((firstTryHits / totalChecks) * 100) : 100;
      SFX.extractSuccess();
      onCompleteRoam({
        wordsCleared: openedWords.length > 0 ? openedWords : squadWords,
        missedIds,
        firstTryPct: pct,
        coinsEarned: bagCoins + padBonus,
        enemiesDefeated: kills,
        headshots,
        relics,
        extractedAtPad,
      });
    },
    [crates, totalChecks, firstTryHits, onCompleteRoam, squadWords, missedIds, bagCoins, kills, headshots, relics]
  );

  // Unlock crate reward upon correct answer
  const unlockActiveCrate = useCallback(
    (crateIdx: number, crate: CrateData, wasFirstTry: boolean) => {
      const mul = 1 + weapon.coinBonusPct / 100;
      const gained = Math.round(crate.rewardCoins * mul);
      setCrates((prev) => prev.map((c, i) => (i === crateIdx ? { ...c, opened: true } : c)));
      openCrateFnRef.current?.(crateIdx);
      setBagCoins((c) => c + gained);
      setArmor((a) => Math.min(100, a + 25));
      if (crate.relicName) {
        setRelics((prev) => (prev.includes(crate.relicName!) ? prev : [...prev, crate.relicName!]));
      }
      SFX.craft();
      SFX.extractSuccess();
      onRecordAnswer({
        dimension: 'vocab',
        correct: wasFirstTry,
        vocabId: crate.word.id,
        vocabMode: crate.tier === 'spell' ? 'spelling' : 'recognition',
        coinsBonus: gained,
      });

      const nextOpened = cratesRef.current.filter((c, i) => c.opened || i === crateIdx).length;
      const total = cratesRef.current.length;
      showToast(
        crate.relicName ? `大红物资入包 · ${crate.relicName}!` : '物资箱已开启!',
        nextOpened >= total
          ? `全部 ${total} 个物资箱搜刮完毕！快去绿色直升机撤离点 [LZ]！`
          : `+${gained} 哈夫币 · 护甲 +25（已搜刮 ${nextOpened}/${total}）`,
        crate.tier === 'spell' ? 'gold' : 'cyan',
        2100
      );
    },
    [weapon.coinBonusPct, onRecordAnswer, showToast]
  );

  const handleOptionAnswer = (chosen: VocabWord) => {
    if (activeCrateIdx === null || !activeCrate || quizFeedback) return;
    const ok = chosen.id === activeCrate.word.id;
    setTotalChecks((c) => c + 1);

    if (ok) {
      setFirstTryHits((h) => h + 1);
      // Reinforce English pronunciation right AFTER answering zh->en!
      if (activeCrate.tier === 'zh2en') {
        speakEnglish(activeCrate.word.word, speechRate);
      }
      setQuizFeedback({
        ok: true,
        chosenId: chosen.id,
        msg: `密码正确！${activeCrate.word.word} ${activeCrate.word.ipa}（${activeCrate.word.zh}）`,
      });
      unlockActiveCrate(activeCrateIdx, activeCrate, true);
      window.setTimeout(() => {
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 720);
    } else {
      SFX.ricochet();
      SFX.damage();
      speakEnglish(activeCrate.word.word, speechRate);
      setMissedIds((prev) => (prev.includes(activeCrate.word.id) ? prev : [...prev, activeCrate.word.id]));
      setArmor((a) => Math.max(0, a - 15));
      setQuizFeedback({
        ok: false,
        chosenId: chosen.id,
        msg: `触发防盗警报！正确答案：${activeCrate.word.word} ${activeCrate.word.ipa}（${activeCrate.word.zh}）— 再选一次解锁！`,
      });
      onRecordAnswer({
        dimension: 'vocab',
        correct: false,
        vocabId: activeCrate.word.id,
        vocabMode: 'recognition',
      });
      window.setTimeout(() => {
        setQuizFeedback(null);
      }, 1350);
    }
  };

  const handleSpellCrateSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeCrateIdx === null || !activeCrate || repairAttempt || quizFeedback) return;
    const clean = spellInput.trim().toLowerCase();
    if (!clean) return;
    const targetClean = activeCrate.word.word.trim().toLowerCase();
    const ok = clean === targetClean;
    setTotalChecks((c) => c + 1);

    if (ok) {
      setFirstTryHits((h) => h + 1);
      speakEnglish(activeCrate.word.word, speechRate);
      setQuizFeedback({
        ok: true,
        msg: `大红金库已破译！${activeCrate.word.word} ${activeCrate.word.ipa}`,
      });
      unlockActiveCrate(activeCrateIdx, activeCrate, true);
      window.setTimeout(() => {
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 760);
    } else {
      SFX.ricochet();
      SFX.damage();
      speakEnglish(activeCrate.word.word, speechRate);
      setMissedIds((prev) => (prev.includes(activeCrate.word.id) ? prev : [...prev, activeCrate.word.id]));
      onRecordAnswer({
        dimension: 'vocab',
        correct: false,
        vocabId: activeCrate.word.id,
        vocabMode: 'spelling',
        wrongBounty: {
          sourceType: 'vocab',
          sector: activeCrate.word.sector,
          prompt: `物资箱盲拼破译：${activeCrate.word.zh} (${activeCrate.word.pos})`,
          userAnswer: clean,
          correctAnswer: activeCrate.word.word,
          ruleOrTip: `音节拆分：${splitSyllables(activeCrate.word.word).join('·')}｜${activeCrate.word.tip}`,
          rewardCoins: 350,
        },
      });
      setRepairAttempt(clean);
      setRepairText('');
      window.setTimeout(() => repairInputRef.current?.focus(), 60);
    }
  };

  const handleRepairCrateSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (activeCrateIdx === null || !activeCrate || !repairAttempt) return;
    if (repairText.trim().toLowerCase() === activeCrate.word.word.trim().toLowerCase()) {
      setRepairAttempt(null);
      setQuizFeedback({ ok: true, msg: `修复破译成功！${activeCrate.word.word}` });
      unlockActiveCrate(activeCrateIdx, activeCrate, false);
      window.setTimeout(() => {
        setActiveCrateIdx(null);
        setQuizFeedback(null);
      }, 740);
    } else {
      SFX.ricochet();
    }
  };

  // ==================== FULL 3D WALKABLE TACTICAL COMPOUND ENGINE ====================
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(300, host.clientWidth);
    const height = Math.max(260, host.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x18263b);
    scene.fog = new THREE.FogExp2(0x18263b, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.08, 130);
    scene.add(camera);

    // Bright crisp military twilight daylight lighting (ZERO murky darkness!)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.45);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
    sun.position.set(16, 28, 18);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-18, 14, -20);
    scene.add(rim);

    // First-person sculpted PBR 3D Weapon Rig mounted directly to camera!
    const weaponRig = new THREE.Group();
    camera.add(weaponRig);
    let builtWeapon: BuiltWeapon3D = buildTacticalWeapon3D(weaponRef.current.archetype);
    weaponRig.add(builtWeapon.root);

    const muzzleFlashLight = new THREE.PointLight(0xffb24c, 0, 8, 2);
    camera.add(muzzleFlashLight);

    // Ground & Tactical Compound Architecture
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 76),
      new THREE.MeshStandardMaterial({ map: createGroundTexture(), roughness: 0.85, metalness: 0.12 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Perimeter fortified walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x324052, roughness: 0.65, metalness: 0.35 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe5a93c });
    const wallCoords: [number, number, number, number][] = [
      [0, -ARENA_HALF - 0.5, 54, 1],
      [0, ARENA_HALF + 0.5, 54, 1],
      [-ARENA_HALF - 0.5, 0, 1, 54],
      [ARENA_HALF + 0.5, 0, 1, 54],
    ];
    wallCoords.forEach(([wx, wz, ww, wd]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, 4.2, wd), wallMat);
      m.position.set(wx, 2.1, wz);
      scene.add(m);
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.14, wd), stripeMat);
      topStrip.position.set(wx, 4.26, wz);
      scene.add(topStrip);
    });

    // Distant skyline / mountains for open-world depth
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x111c2d, roughness: 0.95 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 46 + (i % 3) * 6;
      const h = 8 + (i % 4) * 4;
      const bld = new THREE.Mesh(new THREE.BoxGeometry(9 + (i % 3) * 4, h, 8), ridgeMat);
      bld.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
      bld.rotation.y = ang;
      scene.add(bld);
    }

    // Walkable Cover Obstacles (Shipping Containers + Concrete Barricades + Central Bunker!)
    const obstacles: ObstacleBox[] = [];
    const containerMats = [
      new THREE.MeshStandardMaterial({ color: 0x2b4b3f, metalness: 0.55, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: 0x284366, metalness: 0.55, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: 0x6b3a2e, metalness: 0.55, roughness: 0.48 }),
    ];
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x515f70, roughness: 0.8, metalness: 0.15 });

    const addCover = (cx: number, cz: number, w: number, h: number, d: number, kind: 'container' | 'concrete', idx = 0) => {
      const mat = kind === 'container' ? containerMats[idx % containerMats.length] : concreteMat;
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.08), mat);
      mesh.position.set(cx, h / 2, cz);
      scene.add(mesh);

      if (kind === 'container') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), stripeMat);
        trim.position.set(cx, h - 0.25, cz);
        scene.add(trim);
      }
      obstacles.push({
        minX: cx - w / 2 - 0.65,
        maxX: cx + w / 2 + 0.65,
        minZ: cz - d / 2 - 0.65,
        maxZ: cz + d / 2 + 0.65,
      });
    };

    // Strategic Delta-Force style cover layout (wide sightlines + flanking alleys!)
    addCover(-7.5, 4.5, 5.2, 2.7, 2.4, 'container', 0);
    addCover(7.5, 4.5, 5.2, 2.7, 2.4, 'container', 1);
    addCover(-14.5, -8.5, 2.6, 2.7, 5.6, 'container', 2);
    addCover(14.5, -8.5, 2.6, 2.7, 5.6, 'container', 0);
    addCover(0, -10.5, 4.4, 1.5, 1.4, 'concrete');
    addCover(-6.5, -5.0, 2.8, 1.35, 1.1, 'concrete');
    addCover(6.5, -5.0, 2.8, 1.35, 1.1, 'concrete');
    addCover(4.2, 12.0, 3.2, 1.25, 1.0, 'concrete');

    // Emerald Helicopter Extraction Pad (LZ) at North end (0, -20.5)
    const padGroup = new THREE.Group();
    padGroup.position.set(EXTRACT_POS.x, 0.03, EXTRACT_POS.z);
    const padDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.08, 28),
      new THREE.MeshStandardMaterial({ color: 0x142621, roughness: 0.6, metalness: 0.4 })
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
        opacity: 0.2,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    padBeam.position.y = 9;
    padGroup.add(padBeam);
    scene.add(padGroup);

    // ==================== 3D SUPPLY CRATES (BLUE / PURPLE / GOLD) ====================
    const crates3D: Crate3D[] = [];
    const crateHitboxes: THREE.Mesh[] = [];
    const tierColorHex: Record<CrateTier, number> = {
      en2zh: 0x38bdf8,
      zh2en: 0xa855f7,
      spell: 0xf59e0b,
    };

    cratesRef.current.forEach((cd, idx) => {
      const col = tierColorHex[cd.tier];
      const root = new THREE.Group();
      root.position.set(cd.x, 0, cd.z);

      const boxMat = new THREE.MeshStandardMaterial({
        color: cd.tier === 'spell' ? 0x3f2e12 : 0x1e293b,
        metalness: 0.72,
        roughness: 0.32,
      });
      const glowMat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });

      const base = new THREE.Mesh(new RoundedBoxGeometry(1.35, 0.72, 0.92, 2, 0.05), boxMat);
      base.position.y = 0.36;
      root.add(base);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.96), glowMat);
      trim.position.y = 0.66;
      root.add(trim);

      // Hinged lid that flips open when unlocked!
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.72, -0.45);
      const lid = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.22, 0.94, 2, 0.04), boxMat);
      lid.position.set(0, 0.11, 0.45);
      lidPivot.add(lid);
      const lockBadge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), glowMat);
      lockBadge.position.set(0, 0.08, 0.93);
      lidPivot.add(lockBadge);
      root.add(lidPivot);

      // Vertical glowing loot pillar so crates are unmistakable from across the map!
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.32, 7.5, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beacon.position.y = 4.1;
      root.add(beacon);

      // Generous invisible tap hitbox so mobile players can tap a glowing crate directly!
      const tapHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 2.4, 1.8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      tapHitbox.position.y = 1.1;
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
        tier: cd.tier,
      });
    });

    openCrateFnRef.current = (idx: number) => {
      const c3 = crates3D[idx];
      if (!c3) return;
      c3.opened = true;
      c3.beacon.visible = false;
    };

    // ==================== 6 PATROLLING 3D ARMORED ENEMY OPERATORS ====================
    const enemies: Enemy3D[] = [];
    const enemyHitboxes: THREE.Mesh[] = [];
    const enemySpawns: [number, number, number][] = [
      [-9.5, 2.0, 4.2],
      [9.5, 2.0, 4.2],
      [-11.0, -9.0, 4.5],
      [11.0, -9.0, 4.5],
      [0.0, -6.5, 3.8],
      [0.0, -15.5, 4.8],
    ];

    const botArmorMat = new THREE.MeshStandardMaterial({ color: 0x263242, metalness: 0.72, roughness: 0.35 });
    const botChestMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, metalness: 0.5, roughness: 0.42 });
    const botVisorMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, toneMapped: false });
    const botGunMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.28 });

    enemySpawns.forEach(([ex, ez, radius], idx) => {
      const root = new THREE.Group();
      root.position.set(ex, 0, ez);

      // Animated Legs
      const leftLeg = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.82, 0.26, 2, 0.04), botArmorMat);
      leftLeg.position.set(-0.18, 0.41, 0);
      root.add(leftLeg);
      const rightLeg = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.82, 0.26, 2, 0.04), botArmorMat);
      rightLeg.position.set(0.18, 0.41, 0);
      root.add(rightLeg);

      // Tactical Armored Torso + Crimson Vest
      const torso = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.76, 0.38, 2, 0.06), botChestMat);
      torso.position.set(0, 1.18, 0);
      root.add(torso);

      // Helmet + Glowing Red Tactical Visor
      const head = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.36, 0.38, 2, 0.08), botArmorMat);
      head.position.set(0, 1.76, 0);
      root.add(head);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), botVisorMat);
      visor.position.set(0, 1.77, 0.18);
      root.add(visor);

      // Enemy Rifle held forward
      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.76), botGunMat);
      rifle.position.set(0.32, 1.18, 0.38);
      root.add(rifle);

      // Overhead Crisp Health Bar
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      hpBg.position.set(0, 2.22, 0);
      root.add(hpBg);

      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
      );
      hpBarFill.position.set(0, 2.22, 0.01);
      root.add(hpBarFill);

      // Generous Body & Head Raycast Hitboxes (feels snappy on mobile & desktop!)
      const bodyHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.45, 0.75),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      bodyHitbox.position.set(0, 0.85, 0);
      bodyHitbox.userData = { enemyId: idx, isHead: false };
      root.add(bodyHitbox);

      const headHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.52, 0.62),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      headHitbox.position.set(0, 1.78, 0);
      headHitbox.userData = { enemyId: idx, isHead: true };
      root.add(headHitbox);

      enemyHitboxes.push(headHitbox, bodyHitbox);
      scene.add(root);

      enemies.push({
        id: idx,
        root,
        leftLeg,
        rightLeg,
        hpBarFill,
        bodyHitbox,
        headHitbox,
        x: ex,
        z: ez,
        homeX: ex,
        homeZ: ez,
        patrolAngle: idx * 1.1,
        patrolRadius: radius,
        speed: 1.55 + (idx % 3) * 0.32,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        fireCooldown: 1.8 + idx * 0.4,
        hitFlash: 0,
      });
    });

    // Tracers & Sparks pools
    const tracers: Tracer3D[] = [];
    const sparks: Spark3D[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);

    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number) => {
      const dist = Math.max(0.2, from.distanceTo(to));
      const geo = new THREE.CylinderGeometry(0.016, 0.016, dist, 6);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.lookAt(to);
      scene.add(mesh);
      tracers.push({ mesh, life: 0.14, maxLife: 0.14 });
    };

    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count = 18) => {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex });
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        sparks.push({
          mesh,
          vx: (Math.random() - 0.5) * 9,
          vy: 1.5 + Math.random() * 6,
          vz: (Math.random() - 0.5) * 9,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    };

    // Player Physics State
    const player = { x: 0, z: 18.5, yaw: 0, pitch: 0 };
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

    const raycaster = new THREE.Raycaster();
    const tmpMuzzle = new THREE.Vector3();

    const collidesWithObstacle = (nx: number, nz: number) => {
      if (nx < -ARENA_HALF + 0.9 || nx > ARENA_HALF - 0.9 || nz < -ARENA_HALF + 0.9 || nz > ARENA_HALF - 0.9) {
        return true;
      }
      for (const box of obstacles) {
        if (nx > box.minX && nx < box.maxX && nz > box.minZ && nz < box.maxZ) return true;
      }
      return false;
    };

    // Player Live Fire Function (works via Center Crosshair OR Direct Tap/Click on Enemy!)
    const fireWeapon = (clientX?: number, clientY?: number) => {
      if (pausedRef.current) return;
      const wp = weaponRef.current;
      SFX.weaponFire(wp.archetype);
      recoilZ = Math.min(0.22, recoilZ + 0.09);
      recoilPitch = Math.min(0.16, recoilPitch + 0.06);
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

      builtWeapon.muzzlePoint.getWorldPosition(tmpMuzzle);
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

      const aliveHitboxes = enemies.filter((e) => e.alive).flatMap((e) => [e.headHitbox, e.bodyHitbox]);
      let hits = raycaster.intersectObjects(aliveHitboxes, false);
      // If user clicked slightly off-center, also check center crosshair ray as generous mobile assist!
      if (hits.length === 0 && (Math.abs(ndcX) > 0.02 || Math.abs(ndcY) > 0.02)) {
        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        hits = raycaster.intersectObjects(aliveHitboxes, false);
      }

      // Subtle magnetic mobile aim-assist: lock onto closest alive enemy inside a tight crosshair cone!
      let assistedEnemy: Enemy3D | null = null;
      let assistedPoint: THREE.Vector3 | null = null;
      if (hits.length === 0) {
        let bestScreenDist = 0.17;
        const proj = new THREE.Vector3();
        for (const en of enemies) {
          if (!en.alive) continue;
          const worldDist = Math.hypot(en.x - player.x, en.z - player.z);
          if (worldDist > 26) continue;
          proj.set(en.x, 1.32, en.z).project(camera);
          if (proj.z >= 1 || proj.z <= -1) continue;
          const sd = Math.hypot(proj.x - ndcX, proj.y - ndcY);
          const sdCenter = Math.hypot(proj.x, proj.y);
          const minSd = Math.min(sd, sdCenter);
          if (minSd < bestScreenDist) {
            bestScreenDist = minSd;
            assistedEnemy = en;
            assistedPoint = new THREE.Vector3(en.x, 1.32, en.z);
          }
        }
      }

      const tracerHex =
        wp.archetype === 'railgun'
          ? 0x38bdf8
          : parseInt(wp.accentColor.replace('#', ''), 16) || 0xf59e0b;

      const hitEnemy = hits.length > 0 ? enemies[hits[0].object.userData.enemyId as number] : assistedEnemy;
      const hitPoint = hits.length > 0 ? hits[0].point : assistedPoint;
      const isHead = hits.length > 0 ? Boolean(hits[0].object.userData.isHead) : false;

      if (hitEnemy && hitEnemy.alive && hitPoint) {
        spawnTracer(tmpMuzzle, hitPoint, isHead ? 0xfde047 : tracerHex);
        spawnSparks(hitPoint, isHead ? 0xfde047 : 0xff9248, isHead ? 28 : 16);

        const dmg = isHead ? 100 : wp.archetype === 'awm' || wp.archetype === 'railgun' ? 85 : 46;
        hitEnemy.hp = Math.max(0, hitEnemy.hp - dmg);
        hitEnemy.hitFlash = 0.25;
        setHitmarker(isHead ? 'headshot' : 'hit');
        hitmarkerTimer = 0.28;
        SFX.hit(isHead ? 5 : 2);

        if (hitEnemy.hp <= 0) {
          hitEnemy.alive = false;
          hitEnemy.root.visible = false;
          hitEnemy.respawnTimer = 18;
          spawnSparks(new THREE.Vector3(hitEnemy.x, 1.3, hitEnemy.z), 0xfde047, 36);
          const reward = Math.round((isHead ? 220 : 140) * (1 + wp.coinBonusPct / 100));
          setKills((k) => k + 1);
          if (isHead) setHeadshots((hs) => hs + 1);
          setBagCoins((c) => c + reward);
          setArmor((a) => Math.min(100, a + 15));
          setHp((cur) => Math.min(100, cur + 10));
          showToast(
            isHead ? 'HEADSHOT · 一枪爆头击杀!' : '击毙巡逻敌军!',
            `+${reward} 哈夫币 · 护甲 +15`,
            isHead ? 'gold' : 'cyan',
            1100
          );
        }
      } else {
        const farPoint = camera.position.clone().addScaledVector(raycaster.ray.direction, 36);
        spawnTracer(tmpMuzzle, farPoint, tracerHex);
      }
    };

    fireFnRef.current = fireWeapon;

    // Look Drag + Tap-to-Open-Crate / Tap-to-Fire Handlers on 3D Canvas (Multi-touch safe!)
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
      if (e.pointerId === joyPointerIdRef.current) return;
      lookPointerId = e.pointerId;
      lookStartX = e.clientX;
      lookStartY = e.clientY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      lookDragged = false;
      try {
        dom.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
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
      const sens = adsRef.current ? 0.0028 : 0.0058;
      player.yaw -= dx * sens;
      player.pitch = Math.max(-0.55, Math.min(0.55, player.pitch - dy * sens));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (lookPointerId !== e.pointerId) return;
      lookPointerId = null;
      if (!lookDragged && !pausedRef.current) {
        // Check if player tapped directly on a nearby glowing 3D supply crate!
        const rect = dom.getBoundingClientRect();
        const tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ty = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        raycaster.setFromCamera(new THREE.Vector2(tx, ty), camera);
        const crateHits = raycaster.intersectObjects(crateHitboxes, false);
        if (crateHits.length > 0) {
          const cIdx = crateHits[0].object.userData.crateIndex as number;
          const c3 = crates3D[cIdx];
          if (c3 && !c3.opened && Math.hypot(player.x - c3.x, player.z - c3.z) <= 7.8) {
            openCrateModalRef.current?.(cIdx);
            return;
          }
        }
        // On touch devices, shooting is strictly handled by the dedicated FIRE button (never misfire on screen touch!)
        if (e.pointerType === 'mouse') {
          fireWeapon(e.clientX, e.clientY);
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('contextmenu', onContextMenu);

    const resizeObs = new ResizeObserver(() => {
      const nw = Math.max(300, host.clientWidth);
      const nh = Math.max(260, host.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObs.observe(host);

    // ==================== MAIN 60FPS GAMEPLAY LOOP ====================
    let rafId = 0;
    let lastNow = performance.now();
    let lastAttrSync = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastNow = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const t = now * 0.001;

      // Sync weapon if swapped
      const isNarrow = camera.aspect < 1.15;

      // Movement (Keyboard WASD/Arrows + Mobile Virtual Joystick)
      if (!pausedRef.current) {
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

        // Combine analog virtual joystick
        forward += -joyVecRef.current.y;
        strafe += joyVecRef.current.x;

        const mag = Math.hypot(forward, strafe);
        if (mag > 0.06) {
          const norm = mag > 1 ? 1 / mag : 1;
          const speed = (adsRef.current ? 4.4 : 7.6) * norm;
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

      // Update Camera
      camera.position.set(player.x, 1.62 + Math.sin(walkBob) * 0.035, player.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch + recoilPitch * 0.4;

      const wantFov = adsRef.current ? 36 : 62;
      if (Math.abs(wantFov - camera.fov) > 0.05) {
        camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 12);
        camera.updateProjectionMatrix();
      }

      // First-person PBR Weapon sway, ADS & recoil
      adsLerp += ((adsRef.current ? 1 : 0) - adsLerp) * Math.min(1, dt * 12);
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

      // Animate Supply Crates & detect nearest locked crate
      let nearestIdx = -1;
      let nearestDist = 4.85;
      for (const c3 of crates3D) {
        const wantLid = c3.opened ? -1.65 : 0;
        c3.openAngle += (wantLid - c3.openAngle) * Math.min(1, dt * 6);
        c3.lidPivot.rotation.x = c3.openAngle;
        if (!c3.opened) {
          c3.beacon.rotation.y += dt * 1.4;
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

      // Extraction Pad animation & proximity check
      padRing.rotation.z = t * 0.8;
      const distToPad = Math.hypot(player.x - EXTRACT_POS.x, player.z - EXTRACT_POS.z);
      const onPad = distToPad < 3.8;
      if (onPad !== lastAtPad) {
        lastAtPad = onPad;
        setAtExtractPad(onPad);
      }

      // Animate Patrolling 3D Enemies & AI Counter-Fire!
      for (const en of enemies) {
        if (!en.alive) {
          if (!pausedRef.current) {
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

        if (!pausedRef.current) {
          const distPlayer = Math.hypot(player.x - en.x, player.z - en.z);
          if (distPlayer < 17.5) {
            // Face player & strafe slowly while engaging!
            const faceAng = Math.atan2(player.x - en.x, player.z - en.z);
            en.root.rotation.y = faceAng;
            en.fireCooldown -= dt;
            if (en.fireCooldown <= 0) {
              en.fireCooldown = 2.4 + Math.random() * 1.0;
              const from = new THREE.Vector3(en.x, 1.35, en.z);
              const to = new THREE.Vector3(
                player.x + (Math.random() - 0.5) * 0.7,
                1.35 + (Math.random() - 0.5) * 0.35,
                player.z
              );
              spawnTracer(from, to, 0xf43f5e);
              // Hit probability drops if player is moving fast!
              if (Math.random() < 0.55) {
                SFX.damage();
                setDamageFlash(true);
                damageTimer = 0.28;
                setArmor((prevA) => {
                  if (prevA >= 12) return prevA - 12;
                  setHp((prevHp) => Math.max(20, prevHp - 10));
                  return 0;
                });
              }
            }
          } else {
            // Smooth patrol orbit around assigned compound sector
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

        // Scale overhead HP bar cleanly & face camera
        const hpFrac = Math.max(0.01, en.hp / en.maxHp);
        en.hpBarFill.scale.x = hpFrac;
        en.hpBarFill.position.x = -(1 - hpFrac) * 0.45;
        en.hpBarFill.parent?.children.forEach((ch) => {
          if (ch.position.y > 2.1) ch.lookAt(camera.position);
        });
      }

      // Update Tracers & Sparks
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
        sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
      }

      // Draw Live Tactical Minimap Radar (zero React overhead!)
      const mm = minimapRef.current;
      if (mm) {
        const mctx = mm.getContext('2d');
        if (mctx) {
          const S = mm.width;
          mctx.clearRect(0, 0, S, S);
          mctx.fillStyle = 'rgba(8, 14, 23, 0.86)';
          mctx.fillRect(0, 0, S, S);

          const toMap = (wx: number, wz: number): [number, number] => [
            ((wx + ARENA_HALF) / (ARENA_HALF * 2)) * (S - 12) + 6,
            ((wz + ARENA_HALF) / (ARENA_HALF * 2)) * (S - 12) + 6,
          ];

          // Cover silhouettes
          mctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
          for (const b of obstacles) {
            const [x1, z1] = toMap(b.minX + 0.65, b.minZ + 0.65);
            const [x2, z2] = toMap(b.maxX - 0.65, b.maxZ - 0.65);
            mctx.fillRect(x1, z1, Math.max(3, x2 - x1), Math.max(3, z2 - z1));
          }

          // Green Extraction Pad (H)
          const [ex, ez] = toMap(EXTRACT_POS.x, EXTRACT_POS.z);
          mctx.fillStyle = '#2dd48a';
          mctx.beginPath();
          mctx.arc(ex, ez, 6, 0, Math.PI * 2);
          mctx.fill();
          mctx.fillStyle = '#052e16';
          mctx.font = 'bold 9px monospace';
          mctx.textAlign = 'center';
          mctx.textBaseline = 'middle';
          mctx.fillText('H', ex, ez + 0.5);

          // Supply Crates
          for (const c3 of crates3D) {
            if (c3.opened) continue;
            const [cx, cz] = toMap(c3.x, c3.z);
            mctx.fillStyle = c3.tier === 'spell' ? '#f59e0b' : c3.tier === 'zh2en' ? '#a855f7' : '#38bdf8';
            mctx.fillRect(cx - 3.5, cz - 3.5, 7, 7);
          }

          // Alive Enemies (Crimson Dots)
          mctx.fillStyle = '#f43f5e';
          for (const en of enemies) {
            if (!en.alive) continue;
            const [bx, bz] = toMap(en.x, en.z);
            mctx.beginPath();
            mctx.arc(bx, bz, 3.2, 0, Math.PI * 2);
            mctx.fill();
          }

          // Player Facing Arrow
          const [px, pz] = toMap(player.x, player.z);
          mctx.save();
          mctx.translate(px, pz);
          mctx.rotate(-player.yaw);
          mctx.fillStyle = '#fef08a';
          mctx.beginPath();
          mctx.moveTo(0, -6);
          mctx.lineTo(4.5, 5);
          mctx.lineTo(-4.5, 5);
          mctx.closePath();
          mctx.fill();
          mctx.restore();
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      envRT.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Desktop Keyboard Listeners (WASD, F to interact/extract, Space to shoot, 1-4 in quiz modal!)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current[e.code] = true;

      if (activeCrateIdx !== null && activeCrate) {
        if (
          (activeCrate.tier === 'en2zh' || activeCrate.tier === 'zh2en') &&
          !quizFeedback &&
          ['1', '2', '3', '4'].includes(e.key)
        ) {
          const idx = Number(e.key) - 1;
          if (quizOptions[idx]) handleOptionAnswer(quizOptions[idx]);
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
        } else if (atExtractPad && openedCount > 0) {
          triggerExtraction(true);
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  });

  // Virtual Multi-Touch Joystick Handlers (smooth 360° analog movement on phones!)
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setShowMobileGuide(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore on older Safari / WebView
    }
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyPosition(e.clientX, e.clientY);
  };

  const updateJoyPosition = (clientX: number, clientY: number) => {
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

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoyPosition(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    }
  };

  const nearbyCrate = nearbyCrateIdx >= 0 ? crates[nearbyCrateIdx] : null;
  const repairDiff =
    repairAttempt && activeCrate ? buildLetterDiff(repairAttempt, activeCrate.word.word) : null;

  return (
    <section className="range3d-stage-shell combat-tall roam3d-shell">
      {/* LIVE 3D FREE-ROAM WEBGL CANVAS */}
      <div className="range3d-canvas-host cursor-crosshair">
        <div ref={hostRef} className="range3d-webgl-mount" />
        {damageFlash && <div className="range3d-damage-rim" aria-hidden="true" />}

        {/* Fixed Center FPS Crosshair */}
        {activeCrateIdx === null && (
          <div
            className={`roam3d-crosshair ${hitmarker !== 'none' ? `hm-${hitmarker}` : ''}`}
            aria-hidden="true"
          >
            <span className="r-top" />
            <span className="r-bottom" />
            <span className="r-left" />
            <span className="r-right" />
            <span className="r-dot" />
            {hitmarker !== 'none' && <span className="r-hitmarker">✕</span>}
          </div>
        )}
      </div>

      {/* TOP STACKED HUD (ZERO OVERLAP ON MOBILE!) */}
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
                <Package size={12} /> 物资 {openedCount}/{crates.length}
              </span>
            </div>
            <div className="roam3d-stat-row">
              <span className="range3d-pill muted">
                <span className="roam3d-wp-code">{weapon.code} · </span>击杀 {kills} · 背包 +{bagCoins.toLocaleString()}币
              </span>
            </div>
          </div>
        </div>

        <div className="range3d-hud-cluster">
          {allCratesOpened && (
            <button
              id="btn-roam-quick-extract"
              type="button"
              className="btn btn-emerald btn-sm"
              onClick={() => triggerExtraction(atExtractPad)}
            >
              <PlaneTakeoff size={14} /> 立即撤离
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onAbort}
          >
            <RotateCcw size={13} /> 撤出
          </button>
        </div>
      </div>

      {/* AUTO-FADING MOBILE TOUCH GUIDE (DISAPPEARS ON FIRST MOVE OR AFTER 4.8S) */}
      {showMobileGuide && activeCrateIdx === null && !callout && (
        <div className="roam3d-mobile-tip">
          左手摇杆走动 · 右屏滑屏转向 · 长按右侧连射 · 走近或直点光柱箱答题
        </div>
      )}

      {/* FLOATING CALLOUT BANNER */}
      {callout && (
        <div className={`range3d-streak-callout ${callout.tone}`}>
          <div className="streak-title">{callout.title}</div>
          <div className="streak-sub">{callout.sub}</div>
        </div>
      )}

      {/* CONTEXT INTERACT BUTTON (WHEN NEAR A SUPPLY CRATE OR HELIPAD!) */}
      {activeCrateIdx === null && nearbyCrate && !nearbyCrate.opened && (
        <div className="roam3d-interact-bar">
          <button
            id="btn-roam-open-crate"
            type="button"
            className={`btn ${nearbyCrate.tier === 'spell' ? 'btn-primary' : 'btn-emerald'} roam3d-interact-btn`}
            onClick={() => openCrateModal(nearbyCrateIdx)}
          >
            <Lock size={16} />
            <span>
              <span className="roam3d-kbd-prefix">[F] </span>打开
              {nearbyCrate.tier === 'spell'
                ? '金库大红箱（盲拼破译）'
                : nearbyCrate.tier === 'zh2en'
                  ? '加密紫箱（看中文选英文）'
                  : '侦察蓝箱（听英文选中文）'}
            </span>
          </button>
        </div>
      )}

      {activeCrateIdx === null && !nearbyCrate && atExtractPad && openedCount > 0 && (
        <div className="roam3d-interact-bar">
          <button
            id="btn-roam-extract-pad"
            type="button"
            className="btn btn-emerald roam3d-interact-btn"
            onClick={() => triggerExtraction(true)}
          >
            <PlaneTakeoff size={16} />
            <span>
              <span className="roam3d-kbd-prefix">[F] </span>呼叫直升机安全撤离（+{bagCoins.toLocaleString()}币 + 500 实地撤离奖）
            </span>
          </button>
        </div>
      )}

      {/* DUAL-THUMB TOUCH CONTROLS (VIRTUAL JOYSTICK + HOLD-TO-FIRE/ADS) */}
      {activeCrateIdx === null && (
        <>
          <div
            id="roam-joystick"
            className="roam3d-joystick"
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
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
              aria-label="开镜瞄准"
            >
              <Focus size={18} />
            </button>
            <button
              id="btn-roam-fire"
              type="button"
              className="roam3d-fire-circle"
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                  // ignore
                }
                setShowMobileGuide(false);
                fireFnRef.current?.();
                stopAutoFire();
                fireHoldTimerRef.current = window.setInterval(() => {
                  fireFnRef.current?.();
                }, 175);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                stopAutoFire();
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                stopAutoFire();
              }}
              aria-label="开火射击"
            >
              <Crosshair size={24} />
              <span>开火</span>
            </button>
          </div>

          <div className="roam3d-desktop-hint">
            WASD 走动 · 拖动画面 360° 瞄准 · 点击/空格 开火击杀敌军 · 走近物资箱按 [F] 答题开箱 · 去绿色 H 点撤离（{squadTitle}）
          </div>
        </>
      )}

      {/* ==================== SUPPLY CRATE UNLOCK QUIZ MODAL (MUST ANSWER TO OPEN!) ==================== */}
      {activeCrate && (
        <div className="roam3d-quiz-backdrop">
          <div className={`roam3d-quiz-card tier-${activeCrate.tier}`}>
            <div className="roam3d-quiz-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className={`tag ${
                    activeCrate.tier === 'spell'
                      ? 'tag-amber'
                      : activeCrate.tier === 'zh2en'
                        ? 'tag-purple'
                        : 'tag-cyan'
                  }`}
                >
                  {activeCrate.tier === 'spell'
                    ? `🟡 绝密金箱 · 盲拼开锁 (${activeCrate.relicName || '大红物资'})`
                    : activeCrate.tier === 'zh2en'
                      ? '🟣 加密紫箱 · 看中文选英文'
                      : '🔵 侦察蓝箱 · 听英文选中文'}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#fde047' }}>
                  +{activeCrate.rewardCoins} 币
                </span>
              </div>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={() => {
                  setActiveCrateIdx(null);
                  setQuizFeedback(null);
                }}
                aria-label="暂不开箱"
              >
                <X size={15} />
              </button>
            </div>

            {/* CHOICE CRATES: BLUE (en->zh WITH AUDIO + IPA) & PURPLE (zh->en STRICTLY SILENT!) */}
            {(activeCrate.tier === 'en2zh' || activeCrate.tier === 'zh2en') && (
              <>
                <div className="roam3d-quiz-prompt">
                  {activeCrate.tier === 'en2zh' ? (
                    <>
                      <div className="wb-syllable-word" style={{ justifyContent: 'center' }}>
                        {activeCrate.word.word}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                        onClick={() => speakEnglish(activeCrate.word.word, speechRate)}
                      >
                        <Headphones size={14} /> {activeCrate.word.ipa}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="tag tag-amber">{activeCrate.word.pos}</span>
                      <strong style={{ fontSize: 22, color: '#f8fafc' }}>{activeCrate.word.zh}</strong>
                    </>
                  )}
                </div>

                {quizFeedback && (
                  <div className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`} style={{ width: '100%', justifyContent: 'center' }}>
                    {quizFeedback.ok && <CheckCircle2 size={15} />}
                    <span>{quizFeedback.msg}</span>
                  </div>
                )}

                <div className="roam3d-quiz-grid">
                  {quizOptions.map((opt, idx) => {
                    const isRight = quizFeedback?.ok && opt.id === activeCrate.word.id;
                    const isWrong = quizFeedback && !quizFeedback.ok && quizFeedback.chosenId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        id={`roam-quiz-opt-${idx}`}
                        type="button"
                        disabled={Boolean(quizFeedback)}
                        className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                        onClick={() => handleOptionAnswer(opt)}
                      >
                        <span className="kbd-key">{idx + 1}</span>
                        <span style={{ fontWeight: 800 }}>
                          {activeCrate.tier === 'en2zh' ? opt.zh : opt.word}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* GOLD VAULT CRATE: BLIND SPELLING DECRYPTION! */}
            {activeCrate.tier === 'spell' && (
              <>
                <div className="roam3d-quiz-prompt">
                  <span className="tag tag-amber">{activeCrate.word.pos}</span>
                  <strong style={{ fontSize: 21, color: '#f8fafc' }}>{activeCrate.word.zh}</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                    onClick={() => speakEnglish(activeCrate.word.word, speechRate)}
                  >
                    <Volume2 size={13} /> 听读音
                  </button>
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

                {hintLevel > 0 && !repairAttempt && (
                  <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', textAlign: 'center' }}>
                    {hintLevel === 1
                      ? `首尾字母：${activeCrate.word.word[0]} ${'_ '.repeat(Math.max(1, activeCrate.word.word.length - 2))}${activeCrate.word.word.slice(-1)} (${activeCrate.word.word.length}位)`
                      : `音节结构：${splitSyllables(activeCrate.word.word).map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`).join(' - ')}`}
                  </div>
                )}

                {quizFeedback && (
                  <div className={`range3d-killfeed ${quizFeedback.ok ? 'ok' : 'miss'}`} style={{ width: '100%', justifyContent: 'center' }}>
                    <CheckCircle2 size={15} /> {quizFeedback.msg}
                  </div>
                )}

                {repairAttempt && repairDiff ? (
                  <div className="range3d-repair-box">
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fda4af', marginBottom: 6 }}>
                      密码错误！红金对比纠错 → 完整敲对一遍立即爆开大红金箱：
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                      <div className="wb-diff-row">
                        <span className="wb-diff-label">你拼的：</span>
                        {repairDiff.attemptCells.map((cell, i) => (
                          <span key={`ra-${i}`} className={`wb-diff-char ${cell.ok ? 'ok' : 'bad'}`}>
                            {cell.char}
                          </span>
                        ))}
                      </div>
                      <div className="wb-diff-row">
                        <span className="wb-diff-label">正确词：</span>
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
                        placeholder={`输入 ${activeCrate.word.word} 解锁...`}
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
                        placeholder="盲拼输入英文单词开箱..."
                        value={spellInput}
                        onChange={(e) => setSpellInput(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={Boolean(quizFeedback) || !spellInput.trim()}
                      >
                        开箱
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
