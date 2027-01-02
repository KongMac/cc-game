import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Crosshair,
  Eye,
  Flame,
  Headphones,
  Heart,
  Lock,
  Maximize2,
  Minimize2,
  Package,
  PlaneTakeoff,
  Radar,
  Radio,
  Shield,
  Volume2,
  X,
} from 'lucide-react';
import { CLOZE_PASSAGES } from '../data/cloze';
import {
  COMBO_TITLES,
  LOOT_POOL,
  RARITY_META,
  resolveWeaponFireProfile,
  TACTICAL_WEAPONS,
} from '../data/gameCatalog';
import { GRAMMAR_QUESTIONS } from '../data/grammar';
import { HAIDIAN_LISTENING_MISSIONS } from '../data/haidianExam';
import { READING_PASSAGES } from '../data/reading';
import { SECTOR_MAP } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import type {
  GrammarQuestion,
  LootItem,
  MaterialType,
  PlayerState,
  SectorId,
  SkillDimension,
  VocabWord,
  WrongBounty,
} from '../types/game';
import { SFX, speakDialogue, speakEnglish, stopSpeech, type DialogueTurn } from '../utils/sound';
import {
  computeOperatorStats,
  pickSmartVocab,
  rollExtractedMaterials,
  rollExtractionLoot,
} from '../utils/storage';
import {
  createTargetLabelSprite,
  createVoxelBlockTexture,
  SECTOR_BIOMES,
} from './voxelTextures';

interface DeltaVoxel3DProps {
  state: PlayerState;
  sector: SectorId;
  onCompleteRaid: (payload: {
    sector: SectorId;
    extracted: boolean;
    securedLoot: LootItem[];
    materials: Partial<Record<MaterialType, number>>;
    coinsEarned: number;
    starsDelta: number;
    accuracyPct: number;
    xpEarned: number;
  }) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
  }) => void;
  onExitToBriefing: () => void;
}

interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

interface ActiveWave {
  kind: 'vocab' | 'grammar' | 'listening';
  promptLabel: string;
  speakText?: string;
  dialogueTurns?: DialogueTurn[];
  options: string[];
  answerIndex: number;
  ruleTip: string;
  vocabWord?: VocabWord;
  grammarQ?: GrammarQuestion;
}

interface EnemyBot {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  beaconRing: THREE.Mesh;
  optionIndex: number;
  isCorrect: boolean;
  label: string;
  angle: number;
  radius: number;
  speed: number;
  centerX: number;
  centerZ: number;
  fireCooldown: number;
  alive: boolean;
}

interface FloorLoot {
  mesh: THREE.Group;
  item: LootItem;
  x: number;
  z: number;
  baseY: number;
  bornAt: number;
  collected: boolean;
}

interface DebrisParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface EnemyBullet {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface TracerBeam {
  line: THREE.Line;
  life: number;
}

interface CrateNode {
  id: string;
  x: number;
  z: number;
  word: VocabWord;
  group: THREE.Group;
  opened: boolean;
}

type ActiveModal =
  | null
  | { type: 'crate'; crateId: string; word: VocabWord }
  | { type: 'sigint' }
  | { type: 'cloze' }
  | { type: 'vault' };

const MAP_HALF = 28;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function DeltaVoxel3D({
  state,
  sector,
  onCompleteRaid,
  onRecordAnswer,
  onExitToBriefing,
}: DeltaVoxel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const stats = useMemo(() => computeOperatorStats(state), [state]);
  const sectorInfo = SECTOR_MAP[sector];
  const biome = SECTOR_BIOMES[sector];

  const sectorCloze = useMemo(
    () => CLOZE_PASSAGES.find((c) => c.sector === sector) || CLOZE_PASSAGES[0],
    [sector]
  );
  const sectorReading = useMemo(
    () => READING_PASSAGES.find((r) => r.sector === sector) || READING_PASSAGES[0],
    [sector]
  );
  const sectorListening = useMemo(
    () => HAIDIAN_LISTENING_MISSIONS.find((m) => m.sector === sector) || HAIDIAN_LISTENING_MISSIONS[0],
    [sector]
  );

  // React HUD State
  const [hp, setHp] = useState(stats.maxHp);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [totalShots, setTotalShots] = useState(0);
  const [waveNum, setWaveNum] = useState(1);
  const [currentWave, setCurrentWave] = useState<ActiveWave | null>(null);
  const [radioSpeaking, setRadioSpeaking] = useState(false);
  const [showRadioScript, setShowRadioScript] = useState(false);
  const [backpack, setBackpack] = useState<LootItem[]>([]);
  const [pointerLocked, setPointerLocked] = useState(false);

  // Active Skills
  const [scannerLeft, setScannerLeft] = useState(stats.scannerCharges);
  const [scannerActive, setScannerActive] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [shieldUsed, setShieldUsed] = useState(false);
  const [overdriveLeft, setOverdriveLeft] = useState(0);
  const [overdriveUsed, setOverdriveUsed] = useState(false);

  // Interactive world prompts & banners
  const [nearbyPrompt, setNearbyPrompt] = useState<{
    kind: 'crate' | 'sigint' | 'cloze' | 'vault' | 'extract';
    label: string;
    crateId?: string;
  } | null>(null);
  const [extractProgress, setExtractProgress] = useState(0); // 0..100
  const [hudFlash, setHudFlash] = useState<{ text: string; tone: 'good' | 'bad' | 'loot' } | null>(null);
  const [killCamTip, setKillCamTip] = useState<string | null>(null);
  const [hitMarker, setHitMarker] = useState<'none' | 'hit' | 'miss'>('none');

  // Interactive Terminal Modals (Crate Spelling / SIGINT Listening Lock / Cloze Airdrop / Vault Reading)
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [crateInput, setCrateInput] = useState('');
  const [crateTiles, setCrateTiles] = useState<{ char: string; used: boolean }[]>([]);
  const [crateErr, setCrateErr] = useState('');
  const [crateTier, setCrateTier] = useState<1 | 2 | 3>(1);
  const [crateHealMode, setCrateHealMode] = useState(false);

  // SIGINT Tower (Haidian Listen & Fill 4-Word Code Lock fused into 3D battlefield!)
  const [sigintDone, setSigintDone] = useState(false);
  const [sigintInputs, setSigintInputs] = useState<Record<string, string>>({});
  const [sigintStatus, setSigintStatus] = useState<Record<string, 'ok' | 'err'>>({});
  const [sigintPlaying, setSigintPlaying] = useState(false);
  const [sigintRate, setSigintRate] = useState<number>(0.88);
  const [sigintShowScript, setSigintShowScript] = useState(false);
  const [sigintMsg, setSigintMsg] = useState('');

  const [clozeDone, setClozeDone] = useState(false);
  const [clozeBlankIdx, setClozeBlankIdx] = useState(1);
  const [clozeSolved, setClozeSolved] = useState<Record<number, boolean>>({});
  const [clozeScannerOn, setClozeScannerOn] = useState(false);

  const [vaultDone, setVaultDone] = useState(false);
  const [vaultQIdx, setVaultQIdx] = useState(0);
  const [vaultLockedSent, setVaultLockedSent] = useState<number | null>(null);
  const [vaultFeedback, setVaultFeedback] = useState<string>('');

  // Mutable engine refs accessed cleanly inside requestAnimationFrame (prevents 1s timer scene rebuild!)
  const stateRef = useRef(state);
  const statsRef = useRef(stats);
  const onRecordAnswerRef = useRef(onRecordAnswer);
  const onCompleteRaidRef = useRef(onCompleteRaid);
  const sectorListeningRef = useRef(sectorListening);

  const activeModalRef = useRef<ActiveModal>(null);
  const hpRef = useRef(stats.maxHp);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const hitsRef = useRef(0);
  const totalShotsRef = useRef(0);
  const backpackRef = useRef<LootItem[]>([]);
  const shieldActiveRef = useRef(false);
  const overdriveLeftRef = useRef(0);
  const scannerActiveRef = useRef(false);
  const finishedRef = useRef(false);
  const sigintDoneRef = useRef(false);
  const clozeDoneRef = useRef(false);
  const vaultDoneRef = useRef(false);

  // Sync latest props/state into refs without ever tearing down Three.js WebGL context
  useEffect(() => {
    stateRef.current = state;
    statsRef.current = stats;
    onRecordAnswerRef.current = onRecordAnswer;
    onCompleteRaidRef.current = onCompleteRaid;
    sectorListeningRef.current = sectorListening;
  }, [state, stats, onRecordAnswer, onCompleteRaid, sectorListening]);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);
  useEffect(() => {
    shieldActiveRef.current = shieldActive;
  }, [shieldActive]);
  useEffect(() => {
    overdriveLeftRef.current = overdriveLeft;
  }, [overdriveLeft]);
  useEffect(() => {
    scannerActiveRef.current = scannerActive;
  }, [scannerActive]);
  useEffect(() => {
    sigintDoneRef.current = sigintDone;
  }, [sigintDone]);
  useEffect(() => {
    clozeDoneRef.current = clozeDone;
  }, [clozeDone]);
  useEffect(() => {
    vaultDoneRef.current = vaultDone;
  }, [vaultDone]);

  // Actions exposed from Three.js engine loop to React UI buttons
  const engineActionsRef = useRef<{
    fireWeapon: () => void;
    jump: () => void;
    interact: () => void;
    spawnAirdrop: () => void;
    spawnSigintReward: () => void;
    spawnVaultMythic: () => void;
    openCrateIn3D: (crateId: string) => void;
    highlightCorrectBot: () => void;
    setTouchMove: (x: number, y: number) => void;
    rotateCamera: (dx: number, dy: number) => void;
  } | null>(null);

  // True dual-thumb multi-touch state + mobile immersive fullscreen toggle
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [isImmersive, setIsImmersive] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth <= 820
  );
  const joyOriginRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(id);
  }, [isImmersive]);

  const flashBanner = useCallback((text: string, tone: 'good' | 'bad' | 'loot') => {
    setHudFlash({ text, tone });
    window.setTimeout(() => {
      setHudFlash((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  }, []);

  const buildNextWave = useCallback(
    (waveIndex: number): ActiveWave => {
      const latestState = stateRef.current;
      const ownGrammar = GRAMMAR_QUESTIONS.filter((g) => g.sector === sector);
      const g7Grammar = GRAMMAR_QUESTIONS.filter((g) => g.sector === 'G7');
      const allG = [...ownGrammar, ...g7Grammar];

      // Cycle 3 authentic fused 3D combat wave types:
      // Wave 1,4,7: Vocab Audio Sniper
      // Wave 2,5,8: Haidian Radio Intercept Sniper (Live dialogue in headset -> shoot true intel mech!)
      // Wave 3,6,9: Grammar Weakpoint Sniper
      const mod = waveIndex % 3;
      if (mod === 2) {
        const mission = sectorListeningRef.current;
        const choicePool = mission.choiceQuestions;
        const cq = choicePool[Math.floor(waveIndex / 3) % choicePool.length];
        if (cq) {
          return {
            kind: 'listening',
            promptLabel: `【无线电截听狙击】听耳机双人对话 → 射爆正确答案机甲：${cq.prompt}`,
            dialogueTurns: mission.dialogue,
            options: cq.options.map((o) => o.replace(/^[A-C]\.\s*/, '')),
            answerIndex: cq.answerIndex,
            ruleTip: cq.tip,
          };
        }
      }

      if (mod === 0 && allG.length > 0) {
        const g = allG[(Math.floor(waveIndex / 3) + Math.floor(Math.random() * allG.length)) % allG.length];
        return {
          kind: 'grammar',
          promptLabel: `【火力语法指令】${g.prompt.replace(/\n/g, ' ')}`,
          options: g.options,
          answerIndex: g.answerIndex,
          ruleTip: g.formula,
          grammarQ: g,
        };
      }

      const candidates = pickSmartVocab(latestState, sector, 6);
      const target = candidates[waveIndex % candidates.length] || VOCAB_LIST[0];
      const distractors = shuffle(
        VOCAB_LIST.filter((w) => w.id !== target.id && w.word !== target.word)
      )
        .slice(0, 3)
        .map((w) => w.word);
      const options = shuffle([target.word, ...distractors]);
      return {
        kind: 'vocab',
        promptLabel: `【听声狙击】射爆意为「${target.zh}」的目标 (${target.pos})`,
        speakText: target.word,
        options,
        answerIndex: options.indexOf(target.word),
        ruleTip: `${target.word} ${target.ipa} = ${target.zh} · ${target.tip}`,
        vocabWord: target,
      };
    },
    [sector]
  );

  const triggerFinish = useCallback(
    (extracted: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopSpeech();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      const curStats = statsRef.current;
      const sorted = [...backpackRef.current].sort((a, b) => b.value - a.value);
      const securedLoot = extracted ? sorted : sorted.slice(0, curStats.safeBoxSlots);
      const acc =
        totalShotsRef.current > 0
          ? Math.min(100, Math.round((hitsRef.current / totalShotsRef.current) * 100))
          : 75;
      const lootVal = securedLoot.reduce((s, i) => s + i.value, 0);
      const coinsEarned = Math.round(
        (lootVal * 0.4 + (extracted ? 3200 : 800)) * (1 + curStats.coinBonusPct / 100)
      );
      const materials = extracted
        ? rollExtractedMaterials(acc, vaultDoneRef.current || clozeDoneRef.current || sigintDoneRef.current)
        : { stone: 3, iron: 1 };
      const starsDelta = extracted ? (acc >= 75 || vaultDoneRef.current || sigintDoneRef.current ? 2 : 1) : 0;
      const xpEarned = Math.round(
        (hitsRef.current * 35 + (extracted ? 160 : 40)) * (1 + curStats.xpBonusPct / 100)
      );

      if (extracted) SFX.extractSuccess();
      else SFX.damage();

      onCompleteRaidRef.current({
        sector,
        extracted,
        securedLoot,
        materials,
        coinsEarned,
        starsDelta,
        accuracyPct: acc,
        xpEarned,
      });
    },
    [sector]
  );

  const buildNextWaveRef = useRef(buildNextWave);
  const triggerFinishRef = useRef(triggerFinish);
  const flashBannerRef = useRef(flashBanner);
  useEffect(() => {
    buildNextWaveRef.current = buildNextWave;
    triggerFinishRef.current = triggerFinish;
    flashBannerRef.current = flashBanner;
  }, [buildNextWave, triggerFinish, flashBanner]);

  // ==================== MAIN THREE.JS 3D ENGINE ====================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    finishedRef.current = false;

    // Scene, Fog, Camera, Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(biome.skyColor);
    scene.fog = new THREE.FogExp2(biome.fogColor, 0.017);

    const camera = new THREE.PerspectiveCamera(
      72,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140
    );
    camera.rotation.order = 'YXZ';

    const disposeObject3D = (root: THREE.Object3D): void => {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      const texs = new Set<THREE.Texture>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          if (obj.geometry && !obj.geometry.userData?.__sharedResource) {
            geos.add(obj.geometry);
          }
        }
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Sprite ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points
        ) {
          const matList = Array.isArray(obj.material)
            ? obj.material
            : obj.material
              ? [obj.material]
              : [];
          for (const m of matList) {
            if (!m || m.userData?.__sharedResource) continue;
            mats.add(m);
            for (const val of Object.values(m as unknown as Record<string, unknown>)) {
              if (val instanceof THREE.Texture && !val.userData?.__sharedResource) {
                texs.add(val);
              }
            }
          }
        }
      });
      for (const t of texs) t.dispose();
      for (const m of mats) m.dispose();
      for (const g of geos) g.dispose();
    };

    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900);
    const isLowEndMobile =
      isTouchDevice &&
      ((navigator.hardwareConcurrency || 4) <= 4 || (window.devicePixelRatio || 1) >= 3);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isLowEndMobile,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isLowEndMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight(biome.ambientLight, 0x10141a, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(biome.sunColor, 1.35);
    sun.position.set(22, 36, 18);
    sun.castShadow = !isLowEndMobile;
    sun.shadow.mapSize.width = isTouchDevice ? 512 : 1024;
    sun.shadow.mapSize.height = isTouchDevice ? 512 : 1024;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 90;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    // Procedural Voxel Textures
    const texGround = createVoxelBlockTexture(biome.groundPrimary, biome.groundAccent, 'stone');
    texGround.wrapS = THREE.RepeatWrapping;
    texGround.wrapT = THREE.RepeatWrapping;
    texGround.repeat.set(28, 28);

    const texWall = createVoxelBlockTexture(biome.wallPrimary, biome.wallAccent, 'metal');
    const texCover = createVoxelBlockTexture('#3a4552', '#4c5969', 'crate');
    const texGold = createVoxelBlockTexture('#b47b14', '#eab308', 'gold');
    const texVault = createVoxelBlockTexture('#7f1d1d', '#e5484d', 'crimson');
    const texHelipad = createVoxelBlockTexture('#0f3d2e', '#2dd48a', 'emerald');

    // Ground Plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_HALF * 2 + 12, MAP_HALF * 2 + 12),
      new THREE.MeshStandardMaterial({ map: texGround, roughness: 0.92, metalness: 0.08 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Build Voxel Map Obstacles & Fortress Architecture
    const obstacles: BoxObstacle[] = [];
    const wallMat = new THREE.MeshStandardMaterial({ map: texWall, roughness: 0.85 });
    const coverMat = new THREE.MeshStandardMaterial({ map: texCover, roughness: 0.8 });

    const addVoxelBox = (
      cx: number,
      cz: number,
      w: number,
      h: number,
      depth: number,
      mat: THREE.Material,
      yBase = 0,
      collides = true
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), mat);
      mesh.position.set(cx, yBase + h / 2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      if (collides) {
        obstacles.push({
          minX: cx - w / 2,
          maxX: cx + w / 2,
          minZ: cz - depth / 2,
          maxZ: cz + depth / 2,
          height: yBase + h,
        });
      }
      return mesh;
    };

    // Perimeter Fortress Walls
    addVoxelBox(0, -MAP_HALF - 1, MAP_HALF * 2 + 4, 5, 2, wallMat);
    addVoxelBox(0, MAP_HALF + 1, MAP_HALF * 2 + 4, 5, 2, wallMat);
    addVoxelBox(-MAP_HALF - 1, 0, 2, 5, MAP_HALF * 2 + 4, wallMat);
    addVoxelBox(MAP_HALF + 1, 0, 2, 5, MAP_HALF * 2 + 4, wallMat);

    // 4 Corner Voxel Watchtowers (pure Tactical Voxel silhouette!)
    const towerSpots: [number, number][] = [
      [-23, -23],
      [23, -23],
      [-23, 23],
      [23, 23],
    ];
    towerSpots.forEach(([tx, tz]) => {
      addVoxelBox(tx, tz, 4.5, 9, 4.5, wallMat);
      addVoxelBox(tx, tz, 5.5, 1.2, 5.5, coverMat, 9, false);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshBasicMaterial({ color: biome.accentHex })
      );
      lamp.position.set(tx, 11.2, tz);
      scene.add(lamp);
    });

    // Tactical Voxel Cover Barriers in the Arena (Duck behind to dodge plasma bolts!)
    const coverLayout: [number, number, number, number, number][] = [
      [-7, 6, 4.2, 2.0, 1.4],
      [7, 6, 4.2, 2.0, 1.4],
      [-11, -3, 1.6, 2.5, 5.0],
      [11, -3, 1.6, 2.5, 5.0],
      [0, -11, 5.6, 2.2, 1.6],
      [-15, 13, 3.2, 3.2, 3.2],
      [15, 13, 3.2, 3.2, 3.2],
      [-6, -18, 3.0, 4.0, 3.0],
      [6, -18, 3.0, 4.0, 3.0],
    ];
    coverLayout.forEach(([x, z, w, h, dep]) => addVoxelBox(x, z, w, h, dep, coverMat));

    // ==================== 3D INTERACTIVE WORLD LANDMARKS ====================
    // 1) 3 Golden Weapon Crates (3-Tier Hands-On Dictation)
    const crateWords = pickSmartVocab(stateRef.current, sector, 3);
    const crateCoords: [number, number][] = [
      [-16, 4],
      [16, 4],
      [9.5, 13.5],
    ];
    const crates: CrateNode[] = crateCoords.map(([cx, cz], i) => {
      const grp = new THREE.Group();
      grp.position.set(cx, 0, cz);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.4, 1.7),
        new THREE.MeshStandardMaterial({
          map: texGold,
          emissive: 0x5c3c00,
          emissiveIntensity: 0.4,
          roughness: 0.45,
        })
      );
      box.position.y = 0.7;
      box.castShadow = true;
      grp.add(box);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.5, 14, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = 7;
      grp.add(beam);

      const lbl = createTargetLabelSprite(`黄金武器箱 #${i + 1}`, '[E] 破译密钥爆钻', '#facc15');
      lbl.position.y = 2.7;
      lbl.scale.set(3.4, 1.0, 1);
      grp.add(lbl);

      scene.add(grp);
      return {
        id: `crate-${i}`,
        x: cx,
        z: cz,
        word: crateWords[i] || VOCAB_LIST[i],
        group: grp,
        opened: false,
      };
    });

    // 1.5) Glowing Amber-Cyan SIGINT Listening Radar Tower (Haidian Listen & Fill Code Lock fused into 3D!)
    const sigintPos = { x: -12, z: 8.5 };
    const sigintGroup = new THREE.Group();
    sigintGroup.position.set(sigintPos.x, 0, sigintPos.z);
    const sigintBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 3.0, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.45, metalness: 0.65 })
    );
    sigintBase.position.y = 1.5;
    sigintBase.castShadow = true;
    sigintGroup.add(sigintBase);
    const sigintSpinner = new THREE.Group();
    sigintSpinner.position.y = 3.6;
    const sigintBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.35, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.85 })
    );
    sigintSpinner.add(sigintBar);
    const sigintNode = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.8 })
    );
    sigintNode.position.y = 0.65;
    sigintSpinner.add(sigintNode);
    sigintGroup.add(sigintSpinner);
    const sigintBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.65, 16, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sigintBeam.position.y = 8;
    sigintGroup.add(sigintBeam);
    const sigintLbl = createTargetLabelSprite('声纹截听雷达塔', '[E] 监听暗号炸金箱', '#22d3ee');
    sigintLbl.position.y = 5.1;
    sigintLbl.scale.set(3.9, 1.1, 1);
    sigintGroup.add(sigintLbl);
    scene.add(sigintGroup);

    // 2) Blue Satellite Relay (Cloze Airdrop)
    const clozePos = { x: -18, z: -14 };
    const satGroup = new THREE.Group();
    satGroup.position.set(clozePos.x, 0, clozePos.z);
    const satBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.4, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5, metalness: 0.5 })
    );
    satBase.position.y = 1.2;
    satGroup.add(satBase);
    const satDish = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 0.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, emissiveIntensity: 0.6 })
    );
    satDish.position.y = 3.2;
    satDish.rotation.x = Math.PI * 0.75;
    satGroup.add(satDish);
    const satBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.65, 16, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    satBeam.position.y = 8;
    satGroup.add(satBeam);
    const satLbl = createTargetLabelSprite('加密空投电台', '[E] 修复信号召空投', '#38bdf8');
    satLbl.position.y = 4.6;
    satLbl.scale.set(3.8, 1.1, 1);
    satGroup.add(satLbl);
    scene.add(satGroup);

    // 3) Red Boss Vault (Reading Evidence Lock-On → Guaranteed Mythic Red Relic!)
    const vaultPos = { x: 18, z: -14 };
    const vaultGroup = new THREE.Group();
    vaultGroup.position.set(vaultPos.x, 0, vaultPos.z);
    const vaultMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.8, 2.6),
      new THREE.MeshStandardMaterial({
        map: texVault,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      })
    );
    vaultMesh.position.y = 1.4;
    vaultMesh.castShadow = true;
    vaultGroup.add(vaultMesh);
    const vaultBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.9, 20, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    vaultBeam.position.y = 10;
    vaultGroup.add(vaultBeam);
    const vaultLbl = createTargetLabelSprite('绝密红光保险箱 BOSS', '[E] 破译情报必出大红', '#f43f5e');
    vaultLbl.position.y = 4.3;
    vaultLbl.scale.set(4.1, 1.15, 1);
    vaultGroup.add(vaultLbl);
    scene.add(vaultGroup);

    // 4) Green Flare Extraction Helipad + Animated 3D Helicopter!
    const extractPos = { x: 0, z: -22 };
    const helipad = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.28, 7.2),
      new THREE.MeshStandardMaterial({
        map: texHelipad,
        emissive: 0x0b4f38,
        emissiveIntensity: 0.65,
      })
    );
    helipad.position.set(extractPos.x, 0.14, extractPos.z);
    scene.add(helipad);

    const flareBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 2.2, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x2dd48a,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    flareBeam.position.set(extractPos.x, 13, extractPos.z);
    scene.add(flareBeam);

    const helipadLbl = createTargetLabelSprite('直升机撤离点', '走进绿烟区停留 3 秒撤离', '#2dd48a');
    helipadLbl.position.set(extractPos.x, 4.4, extractPos.z);
    helipadLbl.scale.set(4.4, 1.2, 1);
    scene.add(helipadLbl);

    // Build 3D Voxel Extraction Helicopter hovering above helipad!
    const heliGroup = new THREE.Group();
    const heliBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.6, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x2b3630, roughness: 0.6, metalness: 0.4 })
    );
    heliGroup.add(heliBody);
    const heliCockpit = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.0, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xe5a93c, emissive: 0x7c4d00, emissiveIntensity: 0.4 })
    );
    heliCockpit.position.set(0, 0.15, 2.2);
    heliGroup.add(heliCockpit);
    const heliTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.6, 4.0),
      new THREE.MeshStandardMaterial({ color: 0x222c27 })
    );
    heliTail.position.set(0, 0.25, -4.1);
    heliGroup.add(heliTail);
    const heliRotor = new THREE.Group();
    heliRotor.position.set(0, 1.1, 0);
    const blade1 = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x11161b })
    );
    const blade2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.12, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x11161b })
    );
    heliRotor.add(blade1, blade2);
    heliGroup.add(heliRotor);
    heliGroup.position.set(extractPos.x, 12.5, extractPos.z);
    scene.add(heliGroup);

    // Parachute Airdrop Crate (animated when Cloze Satellite is cleared)
    let airdropCrate: { group: THREE.Group; active: boolean; landed: boolean } | null = null;

    // ==================== 3D FIRST-PERSON TACTICAL RIFLE VIEWMODEL ====================
    const gunGroup = new THREE.Group();
    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.14, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x1d242c, roughness: 0.45, metalness: 0.75 })
    );
    gunGroup.add(gunBody);
    const gunBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b4654, metalness: 0.9, roughness: 0.25 })
    );
    gunBarrel.rotation.x = Math.PI / 2;
    gunBarrel.position.set(0, 0.02, -0.44);
    gunGroup.add(gunBarrel);
    const gunSight = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x2d3748 })
    );
    gunSight.position.set(0, 0.1, -0.04);
    gunGroup.add(gunSight);
    const sightDot = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x2dd48a })
    );
    sightDot.position.set(0, 0.105, -0.04);
    gunGroup.add(sightDot);
    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 })
    );
    muzzleFlash.position.set(0, 0.02, -0.64);
    gunGroup.add(muzzleFlash);

    gunGroup.position.set(0.27, -0.24, -0.48);
    camera.add(gunGroup);
    scene.add(camera);

    // ==================== DYNAMIC ENTITIES ====================
    let activeBots: EnemyBot[] = [];
    const floorLoots: FloorLoot[] = [];
    const debris: DebrisParticle[] = [];
    const enemyBullets: EnemyBullet[] = [];
    const tracers: TracerBeam[] = [];

    let waveCounter = 1;
    let activeWaveObj: ActiveWave | null = null;
    let gunRecoil = 0;
    let muzzleTimer = 0;
    let extractTimer = 0;
    let waveRespawnTimer = 0;

    // Player 3D Physics State
    const player = {
      x: 0,
      y: 1.75,
      z: 20,
      vy: 0,
      yaw: 0,
      pitch: 0,
      grounded: true,
    };

    const keys: Record<string, boolean> = {};
    const touchMove = { x: 0, y: 0 };

    const debrisGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    debrisGeo.userData.__sharedResource = true;
    const debrisMatCache = new Map<number, THREE.MeshStandardMaterial>();
    const enemyBulletGeo = new THREE.SphereGeometry(0.24, 8, 8);
    enemyBulletGeo.userData.__sharedResource = true;
    const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    enemyBulletMat.userData.__sharedResource = true;

    const getDebrisMat = (colorHex: number): THREE.MeshStandardMaterial => {
      let mat = debrisMatCache.get(colorHex);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.4,
        });
        mat.userData.__sharedResource = true;
        debrisMatCache.set(colorHex, mat);
      }
      return mat;
    };

    const spawnExplosion = (x: number, y: number, z: number, colorHex: number, count = 16) => {
      const mat = getDebrisMat(colorHex);
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(debrisGeo, mat);
        m.position.set(x, y, z);
        scene.add(m);
        debris.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 11,
          vy: 2.5 + Math.random() * 7.5,
          vz: (Math.random() - 0.5) * 11,
          life: 0.85 + Math.random() * 0.45,
        });
      }
    };

    const spawnFloorLoot = (x: number, z: number, item: LootItem) => {
      const rm = RARITY_META[item.rarity];
      const grp = new THREE.Group();
      const cube = new THREE.Mesh(
        new THREE.OctahedronGeometry(item.rarity === 'mythic' ? 0.58 : 0.42, 0),
        new THREE.MeshStandardMaterial({
          color: rm.color,
          emissive: rm.color,
          emissiveIntensity: item.rarity === 'mythic' || item.rarity === 'legendary' ? 0.9 : 0.45,
          roughness: 0.2,
          metalness: 0.6,
        })
      );
      grp.add(cube);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.22, item.rarity === 'mythic' ? 10 : 4.5, 6, 1, true),
        new THREE.MeshBasicMaterial({
          color: rm.color,
          transparent: true,
          opacity: item.rarity === 'mythic' ? 0.35 : 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      pillar.position.y = item.rarity === 'mythic' ? 5 : 2.25;
      grp.add(pillar);

      const lbl = createTargetLabelSprite(item.name, rm.label, rm.color);
      lbl.position.y = 1.5;
      lbl.scale.set(2.9, 0.85, 1);
      grp.add(lbl);

      grp.position.set(x, 0.85, z);
      scene.add(grp);
      floorLoots.push({ mesh: grp, item, x, z, baseY: 0.85, bornAt: performance.now(), collected: false });
    };

    const clearBots = () => {
      activeBots.forEach((b) => {
        scene.remove(b.group);
        disposeObject3D(b.group);
      });
      activeBots = [];
    };

    const spawnWaveBots = (wave: ActiveWave) => {
      clearBots();
      activeWaveObj = wave;
      setCurrentWave(wave);
      setScannerActive(false);
      setShowRadioScript(false);

      if (wave.dialogueTurns && wave.dialogueTurns.length > 0) {
        setRadioSpeaking(true);
        speakDialogue(wave.dialogueTurns, {
          rate: stateRef.current.speechRate,
          onFinish: () => setRadioSpeaking(false),
        });
      } else if (wave.speakText) {
        setRadioSpeaking(false);
        speakEnglish(wave.speakText, stateRef.current.speechRate);
      } else {
        setRadioSpeaking(false);
      }

      const spawnAnchors: [number, number][] =
        wave.options.length === 3
          ? [
              [-9.5, -3],
              [0, -6.5],
              [9.5, -3],
            ]
          : [
              [-10, -2],
              [-3.5, -5],
              [3.5, -5],
              [10, -2],
            ];

      wave.options.forEach((optText, i) => {
        const [cx, cz] = spawnAnchors[i % spawnAnchors.length];
        const isCorrect = i === wave.answerIndex;
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);

        // Articulated Voxel Tactical Bot
        const bodyMat = new THREE.MeshStandardMaterial({
          color: wave.kind === 'listening' ? 0x163244 : 0x26313e,
          roughness: 0.5,
          metalness: 0.5,
        });
        const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.8), bodyMat);
        torso.position.y = 1.35;
        torso.castShadow = true;
        grp.add(torso);

        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.72, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x19212a, metalness: 0.6 })
        );
        head.position.y = 2.45;
        grp.add(head);

        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.72, 0.24, 0.14),
          new THREE.MeshBasicMaterial({ color: wave.kind === 'listening' ? 0x22d3ee : 0xf43f5e })
        );
        visor.position.set(0, 2.48, 0.42);
        grp.add(visor);

        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.42), bodyMat);
        legL.position.set(-0.3, 0.35, 0);
        const legR = legL.clone();
        legR.position.x = 0.3;
        grp.add(legL, legR);

        // Radar highlight ring (invisible until Radar Skill activated)
        const beaconRing = new THREE.Mesh(
          new THREE.RingGeometry(0.9, 1.25, 20),
          new THREE.MeshBasicMaterial({
            color: 0x2dd48a,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0,
          })
        );
        beaconRing.rotation.x = -Math.PI / 2;
        beaconRing.position.y = 0.08;
        grp.add(beaconRing);

        // Floating crisp 3D holographic target plate!
        const sprite = createTargetLabelSprite(
          optText,
          wave.kind === 'listening'
            ? `RADIO ${String.fromCharCode(65 + i)}`
            : `TARGET ${String.fromCharCode(65 + i)}`,
          wave.kind === 'listening' ? '#22d3ee' : '#e5a93c'
        );
        sprite.position.y = 3.75;
        grp.add(sprite);

        // Generous invisible hit cylinder for responsive FPS feel!
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.25, 1.25, 3.4, 8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 1.8;
        hitMesh.userData = { botIndex: i };
        grp.add(hitMesh);

        scene.add(grp);
        activeBots.push({
          group: grp,
          hitMesh,
          beaconRing,
          optionIndex: i,
          isCorrect,
          label: optText,
          angle: Math.random() * Math.PI * 2,
          radius: 1.6 + Math.random() * 1.4,
          speed: 0.75 + Math.random() * 0.55,
          centerX: cx,
          centerZ: cz,
          fireCooldown: 2.6 + Math.random() * 3.0,
          alive: true,
        });
      });
    };

    // Spawn Wave 1 immediately!
    spawnWaveBots(buildNextWaveRef.current(1));

    // Raycaster for crisp 3D shooting
    const raycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);
    const tmpTracerStart = new THREE.Vector3();
    const tmpTracerEnd = new THREE.Vector3();

    const fireWeapon = () => {
      if (finishedRef.current || activeModalRef.current) return;
      gunRecoil = 0.14;
      muzzleTimer = 0.06;
      muzzleFlash.material.opacity = 0.95;
      const equippedSpec = TACTICAL_WEAPONS.find((w) => w.id === stateRef.current.equippedGear?.weapon);
      const fireProfile = resolveWeaponFireProfile(equippedSpec);
      SFX.weaponFire(overdriveLeftRef.current > 0 && fireProfile === 'm4a1' ? 'scarh' : fireProfile);

      raycaster.setFromCamera(centerNdc, camera);
      const hitMeshes = activeBots.filter((b) => b.alive).map((b) => b.hitMesh);
      const hitsFound = raycaster.intersectObjects(hitMeshes, false);

      // Compute 3D laser bullet tracer endpoint
      muzzleFlash.getWorldPosition(tmpTracerStart);
      if (hitsFound.length > 0) {
        tmpTracerEnd.copy(hitsFound[0].point);
      } else {
        raycaster.ray.at(48, tmpTracerEnd);
      }

      const tracerGeo = new THREE.BufferGeometry().setFromPoints([tmpTracerStart, tmpTracerEnd]);
      const tracerMat = new THREE.LineBasicMaterial({
        color: overdriveLeftRef.current > 0 ? 0xfacc15 : 0x38bdf8,
        transparent: true,
        opacity: 0.92,
      });
      const line = new THREE.Line(tracerGeo, tracerMat);
      scene.add(line);
      tracers.push({ line, life: 0.11 });

      if (hitsFound.length === 0) {
        return;
      }

      const botIdx = hitsFound[0].object.userData.botIndex as number;
      const bot = activeBots[botIdx];
      if (!bot || !bot.alive || !activeWaveObj) return;

      totalShotsRef.current += 1;
      setTotalShots(totalShotsRef.current);

      const wave = activeWaveObj;
      const dim: SkillDimension =
        wave.kind === 'listening' ? 'listening' : wave.kind === 'vocab' ? 'vocab' : 'grammar';

      if (bot.isCorrect) {
        bot.alive = false;
        hitsRef.current += 1;
        setHits(hitsRef.current);
        comboRef.current += 1;
        setCombo(comboRef.current);
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);

        setHitMarker('hit');
        window.setTimeout(() => setHitMarker('none'), 220);

        SFX.hit(comboRef.current);
        const bx = bot.group.position.x;
        const bz = bot.group.position.z;
        spawnExplosion(bx, 1.8, bz, wave.kind === 'listening' ? 0x22d3ee : 0x2dd48a, 20);
        clearBots();
        if (wave.kind === 'listening') {
          stopSpeech();
          setRadioSpeaking(false);
        }

        // Drop physical 3D glowing Loot Cube right where bot shattered!
        const loot = rollExtractionLoot(
          comboRef.current,
          statsRef.current.lootLuck,
          waveCounter % 3 === 0 || wave.kind === 'listening',
          overdriveLeftRef.current > 0
        );
        spawnFloorLoot(bx, bz, loot);
        SFX.pickup(loot.rarity);

        if (overdriveLeftRef.current > 0) {
          setOverdriveLeft((v) => Math.max(0, v - 1));
        }

        const cTitle =
          COMBO_TITLES[comboRef.current] ||
          (comboRef.current >= 7 ? COMBO_TITLES[7] : COMBO_TITLES[1]);
        flashBannerRef.current(
          `${cTitle.en} · ${cTitle.zh}！掉落 ${loot.icon} ${loot.name}（快走过去捡！）`,
          'good'
        );

        onRecordAnswerRef.current({
          dimension: dim,
          correct: true,
          vocabId: wave.vocabWord?.id,
          vocabMode: wave.kind === 'vocab' ? 'recognition' : undefined,
        });

        waveRespawnTimer = 1.45;
      } else {
        // Shot a wrong decoy target!
        setHitMarker('miss');
        window.setTimeout(() => setHitMarker('none'), 260);
        spawnExplosion(bot.group.position.x, 1.8, bot.group.position.z, 0xe5484d, 8);
        SFX.ricochet();

        if (shieldActiveRef.current) {
          setShieldActive(false);
          SFX.shieldBlock();
          flashBannerRef.current('护盾抵消反击伤害！保持连击！', 'loot');
        } else {
          comboRef.current = 0;
          setCombo(0);
          SFX.damage();
          hpRef.current = Math.max(0, hpRef.current - 15);
          setHp(hpRef.current);
          flashBannerRef.current(`跳弹反伤 -15 HP！正确目标：${wave.options[wave.answerIndex]}`, 'bad');
          if (hpRef.current <= 0) {
            triggerFinishRef.current(false);
          }
        }

        setKillCamTip(wave.ruleTip);
        window.setTimeout(() => {
          setKillCamTip((prev) => (prev === wave.ruleTip ? null : prev));
        }, 5500);

        onRecordAnswerRef.current({
          dimension: dim,
          correct: false,
          vocabId: wave.vocabWord?.id,
          vocabMode: wave.kind === 'vocab' ? 'recognition' : undefined,
          wrongBounty: {
            sourceType: dim === 'listening' ? 'listening' : dim === 'vocab' ? 'vocab' : 'grammar',
            sector,
            prompt: wave.promptLabel,
            correctAnswer: wave.options[wave.answerIndex],
            userAnswer: bot.label,
            ruleOrTip: wave.ruleTip,
            options: wave.options,
            rewardCoins: 2400,
          },
        });
      }
    };

    const openCrateIn3D = (crateId: string) => {
      const c = crates.find((item) => item.id === crateId);
      if (!c || c.opened) return;
      c.opened = true;
      spawnExplosion(c.x, 1.2, c.z, 0xfacc15, 22);
      scene.remove(c.group);

      const drop1 = rollExtractionLoot(comboRef.current + 3, statsRef.current.lootLuck + 20, true, true);
      const drop2 = rollExtractionLoot(comboRef.current + 1, statsRef.current.lootLuck + 10, false, true);
      spawnFloorLoot(c.x - 1.1, c.z + 0.8, drop1);
      spawnFloorLoot(c.x + 1.1, c.z - 0.6, drop2);
      SFX.extractSuccess();
      flashBannerRef.current(`武器箱炸开！地上爆出 ${drop1.name} & ${drop2.name}！`, 'loot');
    };

    const spawnSigintReward = () => {
      spawnExplosion(sigintPos.x, 2.2, sigintPos.z, 0x22d3ee, 28);
      const drop1 = rollExtractionLoot(comboRef.current + 4, statsRef.current.lootLuck + 25, true, true);
      const drop2 = rollExtractionLoot(comboRef.current + 2, statsRef.current.lootLuck + 15, true, false);
      spawnFloorLoot(sigintPos.x + 2.2, sigintPos.z + 0.8, drop1);
      spawnFloorLoot(sigintPos.x + 2.2, sigintPos.z - 1.2, drop2);
      hpRef.current = Math.min(statsRef.current.maxHp, hpRef.current + 20);
      setHp(hpRef.current);
      SFX.extractSuccess();
      flashBannerRef.current(
        `声纹塔破译过载！护甲 +20 HP，爆出 ${drop1.icon} ${drop1.name} & ${drop2.name}！`,
        'loot'
      );
    };

    const spawnAirdrop = () => {
      const grp = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 2.0, 2.0),
        new THREE.MeshStandardMaterial({ color: 0x1e40af, emissive: 0x0284c7, emissiveIntensity: 0.45 })
      );
      grp.add(box);
      const chute = new THREE.Mesh(
        new THREE.SphereGeometry(2.8, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0x2dd48a, side: THREE.DoubleSide })
      );
      chute.position.y = 3.2;
      grp.add(chute);
      grp.position.set(0, 26, 2);
      scene.add(grp);
      airdropCrate = { group: grp, active: true, landed: false };
      SFX.extractSuccess();
      flashBannerRef.current('空投补给箱正携绿烟从天而降！快去广场中央拾取！', 'loot');
    };

    const spawnVaultMythic = () => {
      const mythics = LOOT_POOL.filter((i) => i.rarity === 'mythic' || i.rarity === 'legendary');
      const mythic = mythics[Math.floor(Math.random() * mythics.length)] || LOOT_POOL[LOOT_POOL.length - 1];
      spawnExplosion(vaultPos.x, 1.8, vaultPos.z, 0xf43f5e, 26);
      spawnFloorLoot(vaultPos.x - 2.6, vaultPos.z + 1.8, mythic);
      SFX.pickup('mythic');
      flashBannerRef.current(`绝密保险箱爆出大红：${mythic.icon} ${mythic.name}！快捡进安全箱！`, 'loot');
    };

    const interact = () => {
      if (finishedRef.current || activeModalRef.current) return;
      for (const c of crates) {
        if (c.opened) continue;
        const dist = Math.hypot(player.x - c.x, player.z - c.z);
        if (dist < 4.5) {
          if (document.pointerLockElement) document.exitPointerLock?.();
          const rec = stateRef.current.vocabMastery[c.word.id];
          const autoTier: 1 | 2 | 3 =
            !rec || rec.spellingHits === 0 ? 1 : rec.spellingHits === 1 ? 2 : 3;
          const extras = 'aeiourstnlc';
          const tiles = shuffle([
            ...c.word.word.toLowerCase().split(''),
            extras[Math.floor(Math.random() * extras.length)],
            extras[Math.floor(Math.random() * extras.length)],
          ]).map((char) => ({ char, used: false }));
          setCrateInput('');
          setCrateTiles(tiles);
          setCrateErr('');
          setCrateTier(autoTier);
          setCrateHealMode(false);
          setActiveModal({ type: 'crate', crateId: c.id, word: c.word });
          speakEnglish(c.word.word, stateRef.current.speechRate);
          return;
        }
      }
      if (!sigintDoneRef.current && Math.hypot(player.x - sigintPos.x, player.z - sigintPos.z) < 4.8) {
        if (document.pointerLockElement) document.exitPointerLock?.();
        SFX.radioBeep();
        setSigintMsg('');
        setActiveModal({ type: 'sigint' });
        setSigintPlaying(true);
        speakDialogue(sectorListeningRef.current.monologueTurns, {
          rate: 0.88,
          onFinish: () => setSigintPlaying(false),
        });
        return;
      }
      if (!clozeDoneRef.current && Math.hypot(player.x - clozePos.x, player.z - clozePos.z) < 5.0) {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setActiveModal({ type: 'cloze' });
        return;
      }
      if (!vaultDoneRef.current && Math.hypot(player.x - vaultPos.x, player.z - vaultPos.z) < 5.2) {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setActiveModal({ type: 'vault' });
        return;
      }
    };

    const highlightCorrectBot = () => {
      activeBots.forEach((b) => {
        const mat = b.beaconRing.material as THREE.MeshBasicMaterial;
        mat.opacity = b.isCorrect ? 0.92 : 0;
      });
    };

    engineActionsRef.current = {
      fireWeapon,
      jump: () => {
        if (player.grounded && !activeModalRef.current) {
          SFX.jump();
          player.vy = 7.4;
          player.grounded = false;
        }
      },
      interact,
      spawnAirdrop,
      spawnSigintReward,
      spawnVaultMythic,
      openCrateIn3D,
      highlightCorrectBot,
      setTouchMove: (x, y) => {
        touchMove.x = x;
        touchMove.y = y;
      },
      rotateCamera: (dx, dy) => {
        player.yaw -= dx * 0.0055;
        player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * 0.0045));
      },
    };

    // ==================== INPUT LISTENERS (PC Mouse/Keys + Drag Fallback) ====================
    let isDragging = false;
    let dragMoved = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModalRef.current) return;
      const code = e.code;
      keys[code] = true;
      if (code === 'Space' && player.grounded) {
        e.preventDefault();
        SFX.jump();
        player.vy = 7.4;
        player.grounded = false;
      }
      if (code === 'KeyE') interact();
      if (code === 'KeyF') fireWeapon();
      if (code === 'KeyR') {
        if (activeWaveObj?.dialogueTurns) {
          setRadioSpeaking(true);
          speakDialogue(activeWaveObj.dialogueTurns, {
            rate: stateRef.current.speechRate,
            onFinish: () => setRadioSpeaking(false),
          });
        } else if (activeWaveObj?.speakText) {
          speakEnglish(activeWaveObj.speakText, stateRef.current.speechRate);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || activeModalRef.current) return;
      if (document.pointerLockElement === renderer.domElement) {
        fireWeapon();
      } else {
        isDragging = true;
        dragMoved = false;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        renderer.domElement.requestPointerLock?.();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (activeModalRef.current) return;
      if (document.pointerLockElement === renderer.domElement) {
        player.yaw -= e.movementX * 0.0024;
        player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - e.movementY * 0.0022));
      } else if (isDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
        player.yaw -= dx * 0.005;
        player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * 0.004));
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    };

    const onMouseUp = () => {
      if (isDragging && !dragMoved && !activeModalRef.current) {
        fireWeapon();
      }
      isDragging = false;
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);

    // Helper: Slide Player against Voxel Box Obstacles
    const resolveCollisions = (nx: number, nz: number) => {
      const r = 0.65;
      let px = Math.max(-MAP_HALF + 1, Math.min(MAP_HALF - 1, nx));
      let pz = Math.max(-MAP_HALF + 1, Math.min(MAP_HALF - 1, nz));
      for (const box of obstacles) {
        if (player.y - 1.6 > box.height) continue;
        const closestX = Math.max(box.minX, Math.min(px, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < r * r) {
          const dist = Math.sqrt(distSq) || 0.001;
          px += (dx / dist) * (r - dist);
          pz += (dz / dist) * (r - dist);
        }
      }
      return { px, pz };
    };

    // Draw Live Tactical Minimap (cached 2D ctx, throttled to ~13Hz inside animate loop)
    let cachedMinimapCanvas: HTMLCanvasElement | null = null;
    let cachedMinimapCtx: CanvasRenderingContext2D | null = null;
    const drawMinimap = () => {
      const cvs = minimapRef.current;
      if (!cvs) return;
      if (cvs !== cachedMinimapCanvas) {
        cachedMinimapCanvas = cvs;
        cachedMinimapCtx = cvs.getContext('2d');
      }
      const ctx = cachedMinimapCtx;
      if (!ctx) return;
      const w = cvs.width;
      const h = cvs.height;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(10, 15, 22, 0.85)';
      ctx.fillRect(0, 0, w, h);

      const toMap = (wx: number, wz: number) => ({
        x: ((wx + MAP_HALF) / (MAP_HALF * 2)) * w,
        y: ((wz + MAP_HALF) / (MAP_HALF * 2)) * h,
      });

      // Obstacles
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const ob of obstacles) {
        const a = toMap(ob.minX, ob.minZ);
        const b = toMap(ob.maxX, ob.maxZ);
        ctx.fillRect(a.x, a.y, Math.max(2, b.x - a.x), Math.max(2, b.y - a.y));
      }

      // Extraction Helipad (Green)
      const ex = toMap(extractPos.x, extractPos.z);
      ctx.fillStyle = '#2dd48a';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, 6, 0, Math.PI * 2);
      ctx.fill();

      // Golden Crates
      ctx.fillStyle = '#facc15';
      crates.forEach((c) => {
        if (c.opened) return;
        const p = toMap(c.x, c.z);
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      });

      // SIGINT Listening Tower (Bright Cyan Diamond)
      if (!sigintDoneRef.current) {
        const sg = toMap(sigintPos.x, sigintPos.z);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(sg.x, sg.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Satellite (Blue) & Boss Vault (Red)
      if (!clozeDoneRef.current) {
        const sp = toMap(clozePos.x, clozePos.z);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!vaultDoneRef.current) {
        const vp = toMap(vaultPos.x, vaultPos.z);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(vp.x, vp.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floor Loot Cubes (Glowing dots)
      floorLoots.forEach((fl) => {
        if (fl.collected) return;
        const lp = toMap(fl.x, fl.z);
        ctx.fillStyle = RARITY_META[fl.item.rarity].color;
        ctx.fillRect(lp.x - 2.5, lp.y - 2.5, 5, 5);
      });

      // Active Enemy Bots
      activeBots.forEach((bot) => {
        if (!bot.alive) return;
        const bp = toMap(bot.group.position.x, bot.group.position.z);
        ctx.fillStyle = scannerActiveRef.current && bot.isCorrect ? '#2dd48a' : '#ef4444';
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player Arrow & Facing Cone
      const pp = toMap(player.x, player.z);
      const dirX = -Math.sin(player.yaw);
      const dirY = -Math.cos(player.yaw);
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pp.x, pp.y);
      ctx.lineTo(pp.x + dirX * 14, pp.y + dirY * 14);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    };

    // ==================== 60FPS ANIMATION LOOP ====================
    let rafId = 0;
    let prevTime = performance.now();
    let bobPhase = 0;
    let promptThrottle = 0;
    let lastMinimapDraw = 0;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      // Always spin helicopter rotor, satellite dish, and SIGINT radar for living world feel
      heliRotor.rotation.y += dt * 15;
      satDish.rotation.y += dt * 1.1;
      sigintSpinner.rotation.y += dt * 2.6;

      if (!activeModalRef.current && !finishedRef.current) {
        // Keyboard camera yaw helper (ArrowLeft / ArrowRight / Q)
        if (keys['ArrowLeft'] || keys['KeyQ']) player.yaw += dt * 2.1;
        if (keys['ArrowRight']) player.yaw -= dt * 2.1;

        // Movement Vector
        let forwardInput = 0;
        let rightInput = 0;
        if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
        if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 1;
        if (keys['KeyD']) rightInput += 1;
        if (keys['KeyA']) rightInput -= 1;

        forwardInput += -touchMove.y;
        rightInput += touchMove.x;

        const moveLen = Math.hypot(forwardInput, rightInput);
        const speed = keys['ShiftLeft'] || keys['ShiftRight'] ? 12.2 : 8.4;

        if (moveLen > 0.05) {
          const nf = forwardInput / Math.max(1, moveLen);
          const nr = rightInput / Math.max(1, moveLen);
          const fwdX = -Math.sin(player.yaw);
          const fwdZ = -Math.cos(player.yaw);
          const rgtX = Math.cos(player.yaw);
          const rgtZ = -Math.sin(player.yaw);

          const targetX = player.x + (fwdX * nf + rgtX * nr) * speed * dt;
          const targetZ = player.z + (fwdZ * nf + rgtZ * nr) * speed * dt;
          const resolved = resolveCollisions(targetX, targetZ);
          player.x = resolved.px;
          player.z = resolved.pz;
          bobPhase += dt * (speed > 10 ? 13 : 9);
        }

        // Gravity & Jump
        player.vy -= 19.5 * dt;
        player.y += player.vy * dt;
        if (player.y <= 1.75) {
          player.y = 1.75;
          player.vy = 0;
          player.grounded = true;
        }

        // Apply Camera + Gun Recoil & Walk Bob
        camera.position.set(player.x, player.y + Math.sin(bobPhase) * 0.04, player.z);
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;

        gunRecoil = Math.max(0, gunRecoil - dt * 0.9);
        gunGroup.position.set(
          0.27 + Math.cos(bobPhase * 0.5) * 0.012,
          -0.24 + Math.abs(Math.sin(bobPhase)) * 0.014,
          -0.48 + gunRecoil
        );
        gunGroup.rotation.x = gunRecoil * 1.4;

        if (muzzleTimer > 0) {
          muzzleTimer -= dt;
          if (muzzleTimer <= 0) muzzleFlash.material.opacity = 0;
        }

        // Wave Respawn Countdown
        if (waveRespawnTimer > 0) {
          waveRespawnTimer -= dt;
          if (waveRespawnTimer <= 0) {
            waveCounter += 1;
            setWaveNum(waveCounter);
            spawnWaveBots(buildNextWaveRef.current(waveCounter));
          }
        }

        // Update Enemy Bots (Patrol, Face Player, Shoot Dodgeable Plasma Bolts!)
        for (const bot of activeBots) {
          if (!bot.alive) continue;
          bot.angle += dt * bot.speed;
          bot.group.position.x = bot.centerX + Math.cos(bot.angle) * bot.radius;
          bot.group.position.z = bot.centerZ + Math.sin(bot.angle * 0.8) * bot.radius;
          bot.group.lookAt(player.x, 0, player.z);

          bot.fireCooldown -= dt;
          if (bot.fireCooldown <= 0) {
            bot.fireCooldown = 3.6 + Math.random() * 2.4;
            const dx = player.x - bot.group.position.x;
            const dy = player.y - 0.35 - 2.1;
            const dz = player.z - bot.group.position.z;
            const dist = Math.hypot(dx, dy, dz) || 1;
            if (dist < 32) {
              const orb = new THREE.Mesh(enemyBulletGeo, enemyBulletMat);
              orb.position.set(bot.group.position.x, 2.1, bot.group.position.z);
              scene.add(orb);
              enemyBullets.push({
                mesh: orb,
                vx: (dx / dist) * 11.5,
                vy: (dy / dist) * 11.5,
                vz: (dz / dist) * 11.5,
                life: 3.2,
              });
            }
          }
        }

        // Update Enemy Plasma Bolts (Blockable by Voxel Cover or Dodged!)
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
          const b = enemyBullets[i];
          b.life -= dt;
          b.mesh.position.x += b.vx * dt;
          b.mesh.position.y += b.vy * dt;
          b.mesh.position.z += b.vz * dt;

          // Cover collision
          let blocked = false;
          for (const ob of obstacles) {
            if (
              b.mesh.position.x >= ob.minX &&
              b.mesh.position.x <= ob.maxX &&
              b.mesh.position.z >= ob.minZ &&
              b.mesh.position.z <= ob.maxZ &&
              b.mesh.position.y <= ob.height
            ) {
              blocked = true;
              break;
            }
          }

          // Hit player check
          const pDist = Math.hypot(
            b.mesh.position.x - player.x,
            b.mesh.position.z - player.z
          );
          if (pDist < 0.85 && Math.abs(b.mesh.position.y - player.y) < 1.2) {
            blocked = true;
            if (shieldActiveRef.current) {
              setShieldActive(false);
              SFX.shieldBlock();
              flashBannerRef.current('护盾格挡了敌军激光弹！', 'loot');
            } else {
              SFX.damage();
              hpRef.current = Math.max(0, hpRef.current - 8);
              setHp(hpRef.current);
              if (hpRef.current <= 0) triggerFinishRef.current(false);
            }
          }

          if (blocked || b.life <= 0) {
            scene.remove(b.mesh);
            enemyBullets.splice(i, 1);
          }
        }

        // Animate Descending Airdrop Crate
        if (airdropCrate && airdropCrate.active && !airdropCrate.landed) {
          airdropCrate.group.position.y -= dt * 4.5;
          if (airdropCrate.group.position.y <= 1.0) {
            airdropCrate.landed = true;
            spawnExplosion(0, 1.5, 2, 0x2dd48a, 24);
            scene.remove(airdropCrate.group);
            disposeObject3D(airdropCrate.group);
            const dropA = rollExtractionLoot(comboRef.current + 4, statsRef.current.lootLuck + 25, true, true);
            const dropB = rollExtractionLoot(comboRef.current + 2, statsRef.current.lootLuck + 15, true, false);
            spawnFloorLoot(-1.2, 2, dropA);
            spawnFloorLoot(1.2, 2, dropB);
            SFX.pickup(dropA.rarity);
          }
        }

        // Spin & Physically Pick Up Floor Loot Relics when Walking Over Them!
        for (const fl of floorLoots) {
          if (fl.collected) continue;
          fl.mesh.rotation.y += dt * 2.4;
          fl.mesh.position.y = fl.baseY + Math.sin((now - fl.bornAt) * 0.005) * 0.22;
          const dist = Math.hypot(player.x - fl.x, player.z - fl.z);
          if (dist < 2.6) {
            fl.collected = true;
            scene.remove(fl.mesh);
            disposeObject3D(fl.mesh);
            backpackRef.current = [...backpackRef.current, fl.item];
            setBackpack([...backpackRef.current]);
            SFX.pickup(fl.item.rarity);
            flashBannerRef.current(
              `拾取进包：${fl.item.icon} ${fl.item.name}（估值 ${fl.item.value.toLocaleString()}）`,
              'loot'
            );
          }
        }

        // Check Extraction Helipad Zone (3-second Helicopter Descent!)
        const distExtract = Math.hypot(player.x - extractPos.x, player.z - extractPos.z);
        if (distExtract < 4.2 && (backpackRef.current.length > 0 || hitsRef.current >= 2)) {
          extractTimer += dt;
          const pct = Math.min(100, Math.round((extractTimer / 3.0) * 100));
          setExtractProgress(pct);
          heliGroup.position.y = Math.max(4.8, 12.5 - (extractTimer / 3.0) * 7.7);
          if (extractTimer >= 3.0) {
            triggerFinishRef.current(true);
          }
        } else {
          if (extractTimer > 0) {
            extractTimer = 0;
            setExtractProgress(0);
          }
          heliGroup.position.y += (12.5 + Math.sin(now * 0.002) * 0.5 - heliGroup.position.y) * dt * 2;
        }

        // Check Nearby Interactive Prompts (throttled every ~120ms)
        promptThrottle += dt;
        if (promptThrottle > 0.12) {
          promptThrottle = 0;
          let found: typeof nearbyPrompt = null;
          for (const c of crates) {
            if (!c.opened && Math.hypot(player.x - c.x, player.z - c.z) < 4.5) {
              found = { kind: 'crate', label: `[E] 破解黄金武器箱（3阶听写爆钻）`, crateId: c.id };
              break;
            }
          }
          if (!found && !sigintDoneRef.current && Math.hypot(player.x - sigintPos.x, player.z - sigintPos.z) < 4.8) {
            found = { kind: 'sigint', label: '[E] 接入声纹截听雷达塔 · 听广播敲4位密码炸金箱' };
          }
          if (!found && !clozeDoneRef.current && Math.hypot(player.x - clozePos.x, player.z - clozePos.z) < 5.0) {
            found = { kind: 'cloze', label: '[E] 修复加密电台 · 召唤 3D 天降空投' };
          }
          if (!found && !vaultDoneRef.current && Math.hypot(player.x - vaultPos.x, player.z - vaultPos.z) < 5.2) {
            found = { kind: 'vault', label: '[E] 破译绝密红光保险箱 · 必爆大红！' };
          }
          if (!found && distExtract < 4.4) {
            found = {
              kind: 'extract',
              label:
                backpackRef.current.length > 0 || hitsRef.current >= 2
                  ? '直升机降落中！保持在绿烟区 3 秒撤离！'
                  : '先击破至少 2 个目标或捡起战利品再呼叫撤离！',
            };
          }
          setNearbyPrompt(found);
        }
      }

      // Debris Physics
      for (let i = debris.length - 1; i >= 0; i--) {
        const p = debris[i];
        p.life -= dt;
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.15, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.y += dt * 6;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          debris.splice(i, 1);
        }
      }

      // Fade Laser Bullet Tracers
      for (let i = tracers.length - 1; i >= 0; i--) {
        const t = tracers[i];
        t.life -= dt;
        if (t.life <= 0) {
          scene.remove(t.line);
          t.line.geometry.dispose();
          (t.line.material as THREE.Material).dispose();
          tracers.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      if (now - lastMinimapDraw > 75) {
        lastMinimapDraw = now;
        drawMinimap();
      }
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        prevTime = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stopSpeech();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      clearBots();
      for (const t of tracers) {
        scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
      }
      tracers.length = 0;
      debris.length = 0;
      enemyBullets.length = 0;
      disposeObject3D(scene);
      debrisGeo.dispose();
      for (const mat of debrisMatCache.values()) mat.dispose();
      debrisMatCache.clear();
      enemyBulletGeo.dispose();
      enemyBulletMat.dispose();
      texGround.dispose();
      texWall.dispose();
      texCover.dispose();
      texGold.dispose();
      texVault.dispose();
      texHelipad.dispose();
      renderer.dispose();
    };
  }, [biome, sector]);

  // ==================== MODAL HANDLERS ====================
  const handleCrateSubmit = () => {
    if (!activeModal || activeModal.type !== 'crate') return;
    const target = activeModal.word.word.trim().toLowerCase();
    const attempt = crateInput.trim().toLowerCase();
    if (attempt === target) {
      if (crateHealMode) {
        // Active Muscle-Memory Recovery: typing the correct word after a miss heals +15 HP & opens crate!
        hpRef.current = Math.min(stats.maxHp, hpRef.current + 15);
        setHp(hpRef.current);
        SFX.heal();
        flashBanner(`护甲打药修复 +15 HP！已刻录正确密钥：${activeModal.word.word}`, 'good');
      }
      onRecordAnswer({
        dimension: 'vocab',
        correct: !crateHealMode,
        vocabId: activeModal.word.id,
        vocabMode: 'spelling',
      });
      const cid = activeModal.crateId;
      setCrateHealMode(false);
      setActiveModal(null);
      engineActionsRef.current?.openCrateIn3D(cid);
    } else {
      SFX.damage();
      setCrateHealMode(true);
      setCrateInput('');
      setCrateTiles((prev) => prev.map((t) => ({ ...t, used: false })));
      setCrateErr(
        `密钥偏差！正确拼写为【${activeModal.word.word}】(${activeModal.word.tip}) — 亲手完整敲对一遍立刻「打药回血 +15 HP」并炸开武器箱！`
      );
      speakEnglish(activeModal.word.word, 0.72);
      onRecordAnswer({
        dimension: 'vocab',
        correct: false,
        vocabId: activeModal.word.id,
        vocabMode: 'spelling',
        wrongBounty: {
          sourceType: 'vocab',
          sector,
          prompt: `3D 黄金武器箱默写：${activeModal.word.zh} (${activeModal.word.exampleBlank})`,
          correctAnswer: activeModal.word.word,
          userAnswer: crateInput.trim(),
          ruleOrTip: activeModal.word.tip,
          rewardCoins: 2400,
        },
      });
    }
  };

  const handleClozePick = (blankIndex: number, optIdx: number) => {
    const blank = sectorCloze.blanks.find((b) => b.index === blankIndex);
    if (!blank || clozeSolved[blankIndex]) return;
    const correct = optIdx === blank.answerIndex;
    onRecordAnswer({
      dimension: 'cloze',
      correct,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'cloze',
            sector,
            prompt: `3D 加密电台《${sectorCloze.title}》第 ${blankIndex} 处断码`,
            correctAnswer: blank.options[blank.answerIndex],
            userAnswer: blank.options[optIdx],
            ruleOrTip: blank.explanation,
            options: blank.options,
            rewardCoins: 2500,
          },
    });
    if (correct) {
      SFX.hit(2);
      const nextSolved = { ...clozeSolved, [blankIndex]: true };
      setClozeSolved(nextSolved);
      setClozeScannerOn(false);
      if (Object.keys(nextSolved).length >= 3) {
        setClozeDone(true);
        setActiveModal(null);
        engineActionsRef.current?.spawnAirdrop();
      } else {
        const nextB = sectorCloze.blanks.find((b) => !nextSolved[b.index]);
        if (nextB) setClozeBlankIdx(nextB.index);
      }
    } else {
      SFX.damage();
      setClozeScannerOn(true);
    }
  };

  const handleVaultPick = (optIdx: number) => {
    const q = sectorReading.questions[vaultQIdx];
    if (!q) return;
    const correct = optIdx === q.answerIndex;
    const lockedEvidenceRight = vaultLockedSent === q.evidenceSentenceIndex;
    onRecordAnswer({
      dimension: 'reading',
      correct,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'reading',
            sector,
            prompt: `3D 保险箱情报《${sectorReading.title}》：${q.prompt}`,
            correctAnswer: q.options[q.answerIndex],
            userAnswer: q.options[optIdx],
            ruleOrTip: q.explanation,
            options: q.options,
            rewardCoins: 3000,
          },
    });
    if (correct) {
      SFX.hit(lockedEvidenceRight ? 5 : 3);
      if (lockedEvidenceRight) {
        flashBanner('精准回文锁证命中！额外触发大红暴击加成！', 'loot');
      }
      if (vaultQIdx + 1 >= Math.min(2, sectorReading.questions.length)) {
        setVaultDone(true);
        setActiveModal(null);
        engineActionsRef.current?.spawnVaultMythic();
      } else {
        setVaultQIdx((v) => v + 1);
        setVaultLockedSent(null);
        setVaultFeedback('');
      }
    } else {
      SFX.damage();
      setVaultFeedback(`密码未通过！查看高亮绿线证据句：${q.explanation}`);
    }
  };

  const handleSigintSubmit = () => {
    const blanks = sectorListening.noteBlanks;
    const nextStatus: Record<string, 'ok' | 'err'> = {};
    let okCount = 0;

    for (const b of blanks) {
      const val = (sigintInputs[b.id] || '').trim().toLowerCase();
      const matched = b.acceptedAnswers.some((ans) => ans.toLowerCase() === val);
      nextStatus[b.id] = matched ? 'ok' : 'err';
      if (matched) okCount += 1;
    }

    setSigintStatus(nextStatus);

    if (okCount === blanks.length) {
      stopSpeech();
      setSigintPlaying(false);
      onRecordAnswer({ dimension: 'listening', correct: true });
      setSigintDone(true);
      setActiveModal(null);
      engineActionsRef.current?.spawnSigintReward();
    } else {
      SFX.damage();
      const firstWrong = blanks.find((b) => nextStatus[b.id] !== 'ok');
      setSigintMsg(
        `已锁定 ${okCount}/${blanks.length} 组声纹暗号！红色空格未对齐${
          firstWrong ? `（提示：${firstWrong.labelZh} → ${firstWrong.tip}）` : ''
        }，点「重播广播」再听一遍修对即爆金箱！`
      );
      if (firstWrong) {
        onRecordAnswer({
          dimension: 'listening',
          correct: false,
          wrongBounty: {
            sourceType: 'listening',
            sector,
            prompt: `3D 声纹雷达塔截听填空（${firstWrong.labelZh}）：${firstWrong.prefix}___${firstWrong.suffix}`,
            correctAnswer: firstWrong.displayAnswer,
            userAnswer: (sigintInputs[firstWrong.id] || '').trim() || '(未填)',
            ruleOrTip: firstWrong.tip,
            rewardCoins: 2400,
          },
        });
      }
    }
  };

  // ==================== TRUE DUAL-THUMB MULTI-TOUCH HANDLERS (Phone & iPad) ====================
  const toggleImmersive = () => {
    SFX.click();
    setIsImmersive((prev) => {
      const next = !prev;
      try {
        if (next && shellRef.current?.requestFullscreen && !document.fullscreenElement) {
          shellRef.current.requestFullscreen().catch(() => {});
        } else if (!next && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch {
        // iOS Safari uses CSS 100dvh fixed fullscreen cleanly
      }
      return next;
    });
  };

  const onJoyStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (!t) return;
    joyOriginRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };
  const onJoyMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!joyOriginRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyOriginRef.current.id) {
        const maxR = 38;
        const dx = t.clientX - joyOriginRef.current.x;
        const dy = t.clientY - joyOriginRef.current.y;
        const dist = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(maxR, dist);
        const kx = (dx / dist) * clamped;
        const ky = (dy / dist) * clamped;
        setJoyKnob({ x: kx, y: ky });
        engineActionsRef.current?.setTouchMove(kx / maxR, ky / maxR);
        break;
      }
    }
  };
  const onJoyEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!joyOriginRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyOriginRef.current.id) {
        joyOriginRef.current = null;
        setJoyKnob({ x: 0, y: 0 });
        engineActionsRef.current?.setTouchMove(0, 0);
        break;
      }
    }
  };

  const onCanvasTouchStart = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (joyOriginRef.current && t.identifier === joyOriginRef.current.id) continue;
      if (!lookTouchRef.current) {
        lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
        break;
      }
    }
  };
  const onCanvasTouchMove = (e: React.TouchEvent) => {
    if (!lookTouchRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchRef.current.id) {
        engineActionsRef.current?.rotateCamera(
          t.clientX - lookTouchRef.current.x,
          t.clientY - lookTouchRef.current.y
        );
        lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
        break;
      }
    }
  };
  const onCanvasTouchEnd = (e: React.TouchEvent) => {
    if (!lookTouchRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchRef.current.id) {
        lookTouchRef.current = null;
        break;
      }
    }
  };

  const totalBagVal = backpack.reduce((s, i) => s + i.value, 0);

  return (
    <div ref={shellRef} className={`fps-stage-shell ${isImmersive ? 'immersive' : ''}`}>
      {/* Live 60fps Three.js 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="fps-canvas-host"
        onTouchStart={onCanvasTouchStart}
        onTouchMove={onCanvasTouchMove}
        onTouchEnd={onCanvasTouchEnd}
        onTouchCancel={onCanvasTouchEnd}
      />

      {/* Shield Active Energy Rim */}
      {shieldActive && <div className="fps-shield-rim" />}

      {/* Center Tactical 3D Crosshair */}
      {!activeModal && (
        <div className={`fps-crosshair ${hitMarker !== 'none' ? `mark-${hitMarker}` : ''}`}>
          <span className="ch-line ch-top" />
          <span className="ch-line ch-bottom" />
          <span className="ch-line ch-left" />
          <span className="ch-line ch-right" />
          <span className="ch-dot" />
        </div>
      )}

      {/* Top-Left Live 2D Tactical Minimap */}
      <div className="fps-minimap-box">
        <canvas ref={minimapRef} width={132} height={132} />
        <div className="fps-minimap-legend">
          <span style={{ color: '#ef4444' }}>●敌</span>
          <span style={{ color: '#facc15' }}>■箱</span>
          <span style={{ color: '#22d3ee' }}>●声</span>
          <span style={{ color: '#38bdf8' }}>●台</span>
          <span style={{ color: '#f43f5e' }}>●红</span>
          <span style={{ color: '#2dd48a' }}>●撤</span>
        </div>
      </div>

      {/* Top-Center Target Directive Bar (Live English Intel + Radio Listening!) */}
      <div className="fps-target-hud">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <span className={`tag ${currentWave?.kind === 'listening' ? 'tag-cyan' : 'tag-amber'}`} style={{ fontSize: 11 }}>
            {currentWave?.kind === 'listening' && <Radio size={12} />}
            {sectorInfo.unitLabel} · 第{waveNum}波
            {currentWave?.kind === 'listening' ? (radioSpeaking ? ' 播报中' : ' 无线电') : ''}
          </span>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {currentWave?.dialogueTurns && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 7px', fontSize: 11 }}
                  onClick={() => {
                    setRadioSpeaking(true);
                    speakDialogue(currentWave.dialogueTurns!, {
                      rate: state.speechRate,
                      onFinish: () => setRadioSpeaking(false),
                    });
                  }}
                >
                  <Headphones size={12} /> 重听
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 7px', fontSize: 11 }}
                  onClick={() => setShowRadioScript((v) => !v)}
                >
                  {showRadioScript ? '隐字' : '字幕'}
                </button>
              </>
            )}
            {currentWave?.speakText && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '3px 7px', fontSize: 11 }}
                onClick={() => speakEnglish(currentWave.speakText!, state.speechRate)}
              >
                <Volume2 size={12} /> 重听
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ padding: '3px 7px', fontSize: 11 }}
              onClick={toggleImmersive}
              title={isImmersive ? '退出全屏' : '全屏沉浸'}
            >
              {isImmersive ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ padding: '3px 7px', fontSize: 11 }}
              onClick={() => {
                stopSpeech();
                if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
                onExitToBriefing();
              }}
            >
              撤出
            </button>
          </div>
        </div>

        <div className="fps-target-prompt">
          {currentWave ? currentWave.promptLabel : '敌军小队正在空降...'}
        </div>

        {currentWave?.dialogueTurns && showRadioScript && (
          <div
            style={{
              marginTop: 6,
              padding: '6px 10px',
              borderRadius: 6,
              background: 'rgba(6, 12, 20, 0.78)',
              border: '1px solid rgba(34, 211, 238, 0.35)',
              fontSize: 11.5,
              maxHeight: 90,
              overflowY: 'auto',
              color: '#cbd5e1',
            }}
          >
            {currentWave.dialogueTurns.map((t, i) => (
              <div key={i}>
                <strong style={{ color: t.speaker === 'F' ? '#38bdf8' : '#e5a93c' }}>
                  {t.speaker === 'F' ? '女声：' : '男声：'}
                </strong>
                {t.text}
              </div>
            ))}
          </div>
        )}

        <div
          className="fps-controls-hint"
          style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 4 }}
        >
          <span>
            {pointerLocked
              ? '已锁定 3D 视角 · WASD走位 · 空格跳跃 · 左键射爆正确机甲 · E交互雷达/箱子 · ESC解锁'
              : '点击画面锁定 3D 准星（或拖拽视角 + 左键/F开火 · E交互黄金箱/声纹塔/电台）'}
          </span>
        </div>
      </div>

      {/* Top-Right Compact Combat Status & Backpack */}
      <div className="fps-right-hud">
        <div className="fps-hud-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span style={{ color: 'var(--accent-emerald)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Heart size={13} /> HP {hp}/{stats.maxHp}
            </span>
            <span style={{ color: 'var(--accent-amber)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Flame size={13} /> {combo} 连击 · {hits}/{totalShots}
            </span>
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${hp < 35 ? 'progress-fill-crimson' : ''}`}
              style={{ width: `${Math.round((hp / stats.maxHp) * 100)}%` }}
            />
          </div>
        </div>

        <div className="fps-hud-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Package size={13} color="var(--accent-amber)" /> 背包 {backpack.length} 件
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
              {totalBagVal.toLocaleString()}
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Lock size={11} color="var(--accent-emerald)" /> 安全箱保护最高 {stats.safeBoxSlots} 件
          </div>
          {backpack.length > 0 && (
            <button
              type="button"
              className="btn btn-emerald btn-sm"
              style={{ width: '100%', marginTop: 7, padding: '5px 8px', fontSize: 12 }}
              onClick={() => triggerFinish(true)}
            >
              <PlaneTakeoff size={13} /> 立即呼叫撤离带出
            </button>
          )}
        </div>
      </div>

      {/* Live Flash Banner (Killstreak / Loot Drop) */}
      {hudFlash && (
        <div className={`fps-flash-banner tone-${hudFlash.tone}`}>
          {hudFlash.text}
        </div>
      )}

      {/* Non-blocking Kill-Cam Tactical Rule Toast */}
      {killCamTip && (
        <div className="fps-killcam-toast">
          <strong style={{ color: 'var(--accent-amber)' }}>战术速记：</strong>
          {killCamTip}
        </div>
      )}

      {/* Nearby Interactive Prompt & Extraction Countdown */}
      {nearbyPrompt && !activeModal && (
        <div className="fps-interact-prompt">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => engineActionsRef.current?.interact()}
          >
            {nearbyPrompt.label}
          </button>
          {extractProgress > 0 && (
            <div style={{ width: 240, marginTop: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--accent-emerald)', fontWeight: 700, marginBottom: 4 }}>
                直升机索降撤离中 {extractProgress}% ...
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${extractProgress}%` }} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Center Operator Skills */}
      {!activeModal && (
        <div className="fps-skills-dock">
          <button
            type="button"
            className={`btn btn-sm ${scannerActive ? 'btn-emerald' : 'btn-secondary'}`}
            disabled={scannerLeft <= 0 || scannerActive}
            onClick={() => {
              SFX.scanner();
              setScannerLeft((n) => n - 1);
              setScannerActive(true);
              engineActionsRef.current?.highlightCorrectBot();
              flashBanner('雷达已用绿圈锁定真实敌军目标！', 'good');
            }}
          >
            <Radar size={14} /> 雷达标真 ({scannerLeft})
          </button>

          <button
            type="button"
            className={`btn btn-sm ${shieldActive ? 'btn-emerald' : 'btn-secondary'}`}
            disabled={shieldUsed}
            onClick={() => {
              SFX.shieldBlock();
              setShieldUsed(true);
              setShieldActive(true);
            }}
          >
            <Shield size={14} /> 能量护盾 {shieldActive ? '已开' : shieldUsed ? '(已用)' : '(1)'}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${overdriveLeft > 0 ? 'btn-primary' : 'btn-secondary'}`}
            disabled={overdriveUsed}
            onClick={() => {
              SFX.craft();
              setOverdriveUsed(true);
              setOverdriveLeft(3);
              flashBanner('摸金超频激活！未来 3 杀必爆高阶金/大红！', 'loot');
            }}
          >
            <Eye size={14} /> 摸金超频 {overdriveLeft > 0 ? `(${overdriveLeft})` : overdriveUsed ? '(已用)' : '(1)'}
          </button>
        </div>
      )}

      {/* Touch Controls for iPad / Tablet / Trackpad convenience */}
      {!activeModal && (
        <>
          <div
            className="fps-joystick"
            onTouchStart={onJoyStart}
            onTouchMove={onJoyMove}
            onTouchEnd={onJoyEnd}
            onTouchCancel={onJoyEnd}
          >
            <div
              className="fps-joystick-knob"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div
            className="fps-touch-actions"
            onTouchStart={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-danger fps-fire-btn"
              onClick={() => engineActionsRef.current?.fireWeapon()}
            >
              <Crosshair size={20} /> 开火
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => engineActionsRef.current?.jump()}
            >
              跳跃
            </button>
          </div>
        </>
      )}

      {/* ==================== 3D TERMINAL OVERLAY MODALS ==================== */}
      {activeModal && (
        <div className="fps-modal-backdrop">
          <div className="panel fps-modal-card">
            <div className="section-header">
              <span className={`tag ${activeModal.type === 'sigint' ? 'tag-cyan' : 'tag-amber'}`}>
                {activeModal.type === 'crate'
                  ? '黄金武器箱密码锁（3阶听写破译爆钻！）'
                  : activeModal.type === 'sigint'
                    ? '声纹截听雷达塔（听广播敲入 4 位 1 词暗号炸金箱！）'
                    : activeModal.type === 'cloze'
                      ? '加密电台修复（接通 3 处信号召唤 3D 空投！）'
                      : '绝密红光保险箱 BOSS（锁定证据句必出大红！）'}
              </span>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={() => {
                  stopSpeech();
                  setSigintPlaying(false);
                  setActiveModal(null);
                }}
                title="关闭并返回战场"
              >
                <X size={16} />
              </button>
            </div>

            {/* MODAL 1.5: SIGINT LISTENING TOWER (HAIDIAN LISTEN & FILL 4-WORD LOCK) */}
            {activeModal.type === 'sigint' && (
              <div>
                <div className="panel-inset" style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-cyan)' }}>
                        {sectorListening.codename}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {sectorListening.monologueTitle}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setSigintPlaying(true);
                          speakDialogue(sectorListening.monologueTurns, {
                            rate: sigintRate,
                            onFinish: () => setSigintPlaying(false),
                          });
                        }}
                      >
                        <Headphones size={14} /> {sigintPlaying ? '截听播报中...' : '重播广播'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSigintPlaying(true);
                          speakDialogue(sectorListening.monologueTurns, {
                            rate: sigintRate,
                            repeatTwice: true,
                            onFinish: () => setSigintPlaying(false),
                          });
                        }}
                      >
                        模拟连播两遍
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSigintRate((r) => (r < 0.8 ? 0.88 : r < 0.96 ? 1.02 : 0.74))}
                      >
                        语速 {sigintRate.toFixed(2)}x
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSigintShowScript((v) => !v)}
                      >
                        {sigintShowScript ? '收起原声稿' : '声纹破译稿'}
                      </button>
                    </div>
                  </div>

                  {sigintShowScript && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '8px 10px',
                        borderRadius: 6,
                        background: 'rgba(6, 12, 20, 0.75)',
                        fontSize: 12.5,
                        color: '#cbd5e1',
                        lineHeight: 1.6,
                      }}
                    >
                      {sectorListening.monologueTurns.map((t, idx) => (
                        <div key={idx}>{t.text}</div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginBottom: 12 }}>
                  {sectorListening.noteBlanks.map((blank, idx) => {
                    const st = sigintStatus[blank.id];
                    return (
                      <div
                        key={blank.id}
                        className="panel-inset"
                        style={{
                          borderColor:
                            st === 'ok'
                              ? 'var(--accent-emerald)'
                              : st === 'err'
                                ? 'var(--accent-crimson)'
                                : undefined,
                        }}
                      >
                        <div style={{ fontSize: 11.5, color: 'var(--accent-amber)', fontWeight: 700 }}>
                          暗号 #{idx + 1} · {blank.labelZh} ({blank.fieldEn})
                        </div>
                        <div style={{ fontSize: 13.5, margin: '6px 0', color: 'var(--text-primary)' }}>
                          {blank.prefix}
                          <strong style={{ color: 'var(--accent-cyan)' }}>[ ____ ]</strong>
                          {blank.suffix}
                        </div>
                        <input
                          type="text"
                          className="tactical-input"
                          style={{ padding: '7px 10px', fontSize: 14 }}
                          placeholder="仅敲入听到的 1 个英文词..."
                          value={sigintInputs[blank.id] || ''}
                          onChange={(e) => {
                            SFX.keyTap();
                            setSigintInputs((prev) => ({ ...prev, [blank.id]: e.target.value }));
                          }}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                        />
                        {st === 'err' && (
                          <div style={{ fontSize: 11.5, color: 'var(--accent-crimson)', marginTop: 4 }}>
                            提示：{blank.tip}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {sigintMsg && <div className="killcam-box miss" style={{ marginBottom: 10 }}>{sigintMsg}</div>}

                <button
                  type="button"
                  className="btn btn-emerald"
                  style={{ width: '100%' }}
                  onClick={handleSigintSubmit}
                >
                  提交 4 位声纹密码 · 过载雷达塔爆金箱 & 回血 +20 HP！
                </button>
              </div>
            )}

            {/* MODAL 1: GOLDEN WEAPON CRATE 3-TIER HANDS-ON DICTATION */}
            {activeModal.type === 'crate' && (
              <div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                  {([1, 2, 3] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className={`btn btn-sm ${crateTier === tier ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        SFX.click();
                        setCrateTier(tier);
                      }}
                    >
                      {tier === 1
                        ? 'Lv.1 字母块锻造'
                        : tier === 2
                          ? 'Lv.2 半盲手打（首字母）'
                          : 'Lv.3 终极全盲听写'}
                    </button>
                  ))}
                </div>

                <div className="panel-inset" style={{ textAlign: 'center', marginBottom: 12 }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>
                    {activeModal.word.zh}{' '}
                    <span style={{ fontSize: 13.5, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
                      {activeModal.word.pos} {crateTier < 3 ? activeModal.word.ipa : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                    {activeModal.word.exampleBlank}
                  </div>
                  {crateTier === 2 && !crateHealMode && (
                    <div className="formula-pill" style={{ marginTop: 8 }}>
                      首字母「{activeModal.word.word[0]}」 · 共 {activeModal.word.word.length} 位
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 9 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakEnglish(activeModal.word.word, state.speechRate)}
                    >
                      <Volume2 size={14} /> 标准发音
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakEnglish(activeModal.word.word, 0.7)}
                    >
                      <Volume2 size={14} /> 慢速拆音
                    </button>
                  </div>
                </div>

                {/* Live character progress slots (hidden in Lv.3 Full Blind unless healing!) */}
                {(crateTier < 3 || crateHealMode) && (
                  <div className="spelling-slots" style={{ margin: '10px 0' }}>
                    {activeModal.word.word.split('').map((ch, idx) => {
                      const typed = crateInput[idx] || '';
                      const hintChar =
                        crateHealMode
                          ? ch
                          : crateTier === 2 && idx === 0
                            ? ch
                            : ch === '-'
                              ? '-'
                              : '';
                      return (
                        <div
                          key={idx}
                          className={`letter-slot ${typed ? 'filled' : ''}`}
                          style={{
                            minWidth: 32,
                            height: 38,
                            fontSize: 17,
                            opacity: !typed && crateHealMode ? 0.55 : 1,
                          }}
                        >
                          {typed || hintChar}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <input
                    type="text"
                    className="tactical-input"
                    placeholder={
                      crateHealMode
                        ? `亲手完整敲出 ${activeModal.word.word} 立即回血 +15 HP...`
                        : crateTier === 3
                          ? '全盲听写模式：直接手打完整英文单词...'
                          : '键盘直接拼写（关闭自动纠错）...'
                    }
                    value={crateInput}
                    onChange={(e) => {
                      SFX.keyTap();
                      setCrateInput(e.target.value);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleCrateSubmit()}
                    autoFocus
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setCrateInput('');
                      setCrateTiles((prev) => prev.map((t) => ({ ...t, used: false })));
                    }}
                  >
                    清空
                  </button>
                </div>

                {crateTier === 1 && (
                  <div className="letter-bank">
                    {crateTiles.map((tile, idx) => (
                      <button
                        key={`${tile.char}-${idx}`}
                        type="button"
                        className="letter-tile"
                        disabled={tile.used}
                        onClick={() => {
                          SFX.keyTap();
                          setCrateInput((prev) => prev + tile.char);
                          setCrateTiles((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, used: true } : t))
                          );
                        }}
                      >
                        {tile.char}
                      </button>
                    ))}
                  </div>
                )}

                {crateErr && (
                  <div className="killcam-box miss" style={{ marginBottom: 10 }}>
                    {crateErr}
                  </div>
                )}

                <button
                  type="button"
                  className={`btn ${crateHealMode ? 'btn-emerald' : 'btn-primary'}`}
                  style={{ width: '100%' }}
                  disabled={!crateInput.trim()}
                  onClick={handleCrateSubmit}
                >
                  {crateHealMode ? '完成手敲纠正 · 立即回血 +15 HP 并开箱！' : '验证密钥 · 炸开黄金武器箱！'}
                </button>
              </div>
            )}

            {/* MODAL 2: SATELLITE CLOZE AIRDROP */}
            {activeModal.type === 'cloze' && (
              <div>
                <div style={{ fontSize: 13, color: 'var(--accent-cyan)', marginBottom: 8 }}>
                  已接通 {Object.keys(clozeSolved).length}/3 处信号即可召唤 3D 降落伞空投箱！
                </div>
                <div className="passage-box" style={{ fontSize: 14.5, maxHeight: 200, overflowY: 'auto' }}>
                  {sectorCloze.template.split(/(\{\{\d+\}\})/g).map((part, i) => {
                    const m = part.match(/^\{\{(\d+)\}\}$/);
                    if (m) {
                      const num = Number(m[1]);
                      const bObj = sectorCloze.blanks.find((b) => b.index === num);
                      const solved = clozeSolved[num];
                      return (
                        <button
                          key={i}
                          type="button"
                          className={`cloze-blank-chip ${num === clozeBlankIdx ? 'active' : ''} ${solved ? 'solved' : ''}`}
                          onClick={() => setClozeBlankIdx(num)}
                        >
                          {solved && bObj ? bObj.options[bObj.answerIndex] : `(${num})`}
                        </button>
                      );
                    }
                    const curB = sectorCloze.blanks.find((b) => b.index === clozeBlankIdx);
                    if (clozeScannerOn && curB && part.includes(curB.clueText)) {
                      const [before, ...rest] = part.split(curB.clueText);
                      return (
                        <span key={i}>
                          {before}
                          <mark className="clue-highlight">{curB.clueText}</mark>
                          {rest.join(curB.clueText)}
                        </span>
                      );
                    }
                    return <span key={i}>{part}</span>;
                  })}
                </div>
                {(() => {
                  const curB = sectorCloze.blanks.find((b) => b.index === clozeBlankIdx);
                  if (!curB) return null;
                  return (
                    <div className="option-grid">
                      {curB.options.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          className="option-btn"
                          onClick={() => handleClozePick(curB.index, idx)}
                        >
                          <span className="option-key">{String.fromCharCode(65 + idx)}</span>
                          <span>{opt}</span>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* MODAL 3: RED BOSS VAULT READING */}
            {activeModal.type === 'vault' && (() => {
              const q = sectorReading.questions[vaultQIdx];
              if (!q) return null;
              return (
                <div>
                  <div style={{ fontSize: 12.5, color: 'var(--accent-amber)', marginBottom: 8 }}>
                    密码锁 {vaultQIdx + 1}/2 · 点击文中任意关键句标记线索，破解即爆 3D 绝密「大红」！
                  </div>
                  <div className="passage-box" style={{ fontSize: 14, maxHeight: 195, overflowY: 'auto' }}>
                    {sectorReading.sentences.map((sent, idx) => (
                      <span
                        key={idx}
                        className={`reading-sentence ${
                          vaultFeedback && q.evidenceSentenceIndex === idx
                            ? 'evidence-confirmed'
                            : vaultLockedSent === idx
                              ? 'locked-user'
                              : ''
                        }`}
                        onClick={() => setVaultLockedSent(idx)}
                      >
                        <sup style={{ color: 'var(--text-muted)', marginRight: 2 }}>{idx + 1}</sup>
                        {sent}{' '}
                      </span>
                    ))}
                  </div>
                  <div className="panel-inset" style={{ marginTop: 10, fontWeight: 700, fontSize: 14.5 }}>
                    {q.prompt}
                  </div>
                  <div className="option-grid">
                    {q.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        className="option-btn"
                        onClick={() => handleVaultPick(idx)}
                      >
                        <span className="option-key">{String.fromCharCode(65 + idx)}</span>
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                  {vaultFeedback && <div className="killcam-box miss">{vaultFeedback}</div>}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

