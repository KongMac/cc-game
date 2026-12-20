import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CheckCircle2,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { buildBattlefieldEnvironment3D } from '../game3d/environmentBuilder3D';
import type { BattlefieldEnvHandle } from '../game3d/environmentBuilder3D';
import {
  STARLIGHT_CITIES,
  STARLIGHT_PETS,
  STARLIGHT_TEAS,
  STARLIGHT_WEATHERS,
} from '../starlight/starlightCatalog';
import type { StarlightCityId, StarlightWeatherId } from '../starlight/starlightCatalog';
import { loadGlobalBillingState } from './globalBillingCatalog';
import type { GlobalBillingState } from './globalBillingCatalog';
import {
  GLOBAL_SUBJECT_LIST,
  getChildMissionSkillTag,
  getGlobalCurriculumPack,
  getGlobalQuizTasks,
} from './globalCurriculumPacks';
import type { GlobalQuizItem, GlobalSubjectId } from './globalCurriculumPacks';
import { GLOBAL_SFX } from './globalSoundFX';
import { GlobalParentalGateModal } from './GlobalParentalGateModal';
import {
  GLOBAL_LOCALES,
  getGlobalLocaleMeta,
  loadGlobalPrefs,
  pickGlobalYouthPhrase,
  saveGlobalPrefs,
  tGlobal,
} from './i18nGlobal';
import type { GlobalLocale, GlobalUserPrefs } from './i18nGlobal';
import {
  applyNativeRuntimeAttributes,
  detectNativeAppRuntime,
  getNativeRuntimeBadgeLabel,
  speakNativeOrWeb,
  stopNativeOrWebSpeech,
  triggerNativeHaptic,
} from './nativeAppBridge';
import type { NativeSpeechLang } from './nativeAppBridge';
import {
  NOVA_ARENAS,
  NOVA_CASTERS,
  NOVA_CASTER_CATEGORIES,
  NOVA_HOLO_BOTS,
  NOVA_RARITY_META,
  NOVA_WEATHER_MOODS,
  evaluateNovaCasterUnlock,
  getNovaArenaById,
  getNovaCasterById,
  getNovaWeatherMoodById,
} from './sciFiBlasterCatalog';
import type {
  NovaArenaId,
  NovaCasterCategory,
  NovaWeatherMoodId,
} from './sciFiBlasterCatalog';

const StarlightScene3D = lazy(() =>
  import('../starlight/StarlightScene3D').then((m) => ({ default: m.StarlightScene3D }))
);

// ============================================================================
// OVERSEAS NATIVE iOS/ANDROID & CHROMEBOOK HUB
// Apex Nova Academy (Kid-Safe Sci-Fi) × Starlight Café Global
// Zero Child-Facing Pricing · COPPA / GDPR-K / Apple Kids 9+ Compliant
// ============================================================================

export interface GlobalEditionHubProps {
  accountId?: string;
  onSwitchToDomestic?: () => void;
  initialGrade?: number;
}

interface GlobalProgressState {
  totalSolved: number;
  bestMasteryPct: number;
  subjectBestPct: Record<GlobalSubjectId, number>;
  equippedCasterId: string;
  selectedArenaId: NovaArenaId;
  selectedMoodId: NovaWeatherMoodId;
  starlightCityId: StarlightCityId;
  starlightWeatherId: StarlightWeatherId;
  starlightPetId: string;
  starlightTeaId: string;
}

const GLOBAL_PROGRESS_PREFIX = 'apex_global_progress_v1_';

const STARLIGHT_PET_DEST_EN: Record<string, string> = {
  'pet-ragdoll': 'Radcliffe Camera · Oxford',
  'pet-lop-bunny': 'River Cam Bridge · UK',
  'pet-corgi': 'Thames Book Market · London',
  'pet-shiba': 'Philosopher’s Path · Kyoto',
  'pet-calico': 'Left Bank Gallery · Paris',
  'pet-snowy-owl': 'Royal Mile Bridge · Edinburgh',
  'pet-amber-fox': 'Aurora Pine Cabin · Lapland',
  'pet-stardust-pony': 'Starlight Observatory',
};

const SUBJECT_QUEST_I18N_KEY: Record<
  GlobalSubjectId,
  'questStarComms' | 'questQuantumLogic' | 'questGalacticLore' | 'questWorldVoyages'
> = {
  cambridge_esl: 'questStarComms',
  common_core_math: 'questQuantumLogic',
  us_ela: 'questGalacticLore',
  mandarin_spanish: 'questWorldVoyages',
};

function createDefaultProgress(): GlobalProgressState {
  return {
    totalSolved: 0,
    bestMasteryPct: 0,
    subjectBestPct: {
      cambridge_esl: 0,
      common_core_math: 0,
      us_ela: 0,
      mandarin_spanish: 0,
    },
    equippedCasterId: NOVA_CASTERS[0].id,
    selectedArenaId: NOVA_ARENAS[0].id,
    selectedMoodId: NOVA_WEATHER_MOODS[0].id,
    starlightCityId: 'paris_patisserie',
    starlightWeatherId: 'sakura_rain',
    starlightPetId: STARLIGHT_PETS[0].id,
    starlightTeaId: STARLIGHT_TEAS[0].id,
  };
}

function loadGlobalProgress(accountId: string): GlobalProgressState {
  const fallback = createDefaultProgress();
  try {
    const raw = localStorage.getItem(`${GLOBAL_PROGRESS_PREFIX}${accountId || 'default'}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GlobalProgressState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      totalSolved:
        typeof parsed.totalSolved === 'number' && Number.isFinite(parsed.totalSolved)
          ? Math.max(0, Math.floor(parsed.totalSolved))
          : 0,
      bestMasteryPct:
        typeof parsed.bestMasteryPct === 'number' && Number.isFinite(parsed.bestMasteryPct)
          ? Math.max(0, Math.min(100, Math.round(parsed.bestMasteryPct)))
          : 0,
      subjectBestPct: {
        ...fallback.subjectBestPct,
        ...(parsed.subjectBestPct || {}),
      },
      equippedCasterId:
        typeof parsed.equippedCasterId === 'string'
          ? getNovaCasterById(parsed.equippedCasterId).id
          : fallback.equippedCasterId,
      selectedArenaId:
        typeof parsed.selectedArenaId === 'string'
          ? getNovaArenaById(parsed.selectedArenaId).id
          : fallback.selectedArenaId,
      selectedMoodId:
        typeof parsed.selectedMoodId === 'string'
          ? getNovaWeatherMoodById(parsed.selectedMoodId).id
          : fallback.selectedMoodId,
      starlightCityId: parsed.starlightCityId || fallback.starlightCityId,
      starlightWeatherId: parsed.starlightWeatherId || fallback.starlightWeatherId,
      starlightPetId: parsed.starlightPetId || fallback.starlightPetId,
      starlightTeaId: parsed.starlightTeaId || fallback.starlightTeaId,
    };
  } catch {
    return fallback;
  }
}

function saveGlobalProgress(accountId: string, progress: GlobalProgressState): void {
  try {
    localStorage.setItem(
      `${GLOBAL_PROGRESS_PREFIX}${accountId || 'default'}`,
      JSON.stringify(progress)
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function resolveSpeechLang(
  itemLang: GlobalQuizItem['audioLang'],
  localeSpeechLang: string
): NativeSpeechLang {
  if (itemLang === 'en-US' || itemLang === 'en-GB' || itemLang === 'zh-CN' || itemLang === 'es-ES') {
    return itemLang;
  }
  if (
    localeSpeechLang === 'ja-JP' ||
    localeSpeechLang === 'ko-KR' ||
    localeSpeechLang === 'zh-TW'
  ) {
    return localeSpeechLang;
  }
  return 'en-US';
}

// ==================== LIVE 60FPS KID-SAFE 3D NOVA ORBITAL ARENA PREVIEW ====================

interface NovaArenaPreview3DProps {
  arenaId: NovaArenaId;
  moodId: NovaWeatherMoodId;
  beamHex: string;
  botIndex: number;
  pulseTick: number;
}

function NovaArenaPreview3D({
  arenaId,
  moodId,
  beamHex,
  botIndex,
  pulseTick,
}: NovaArenaPreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const envRef = useRef<BattlefieldEnvHandle | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const isMobileRef = useRef(false);
  const beamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const botCoreMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const botRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const pulseTimerRef = useRef(0);

  const initRef = useRef({ arenaId, moodId, beamHex, botIndex });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(host.clientWidth || 340, 220);
    const height = Math.max(host.clientHeight || 220, 180);

    // Strict #76 mobile WebGL & WebView 60fps settings
    const isTouch =
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 900;
    const isLowEnd =
      isTouch && ((navigator.hardwareConcurrency || 4) <= 4 || (window.devicePixelRatio || 1) >= 3);
    isMobileRef.current = isTouch;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isLowEnd,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      host.innerHTML =
        '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#0f1f3d,#1e3a5f);color:#e0f2fe;font-weight:700;">🌌 Apex Nova Orbital Arena</div>';
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = false;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 110);
    camera.position.set(0, 2.2, 2.2);
    camera.lookAt(0, 1.9, -11);

    const initArena = getNovaArenaById(initRef.current.arenaId);
    const initMood = getNovaWeatherMoodById(initRef.current.moodId);
    envRef.current = buildBattlefieldEnvironment3D(scene, {
      mapId: initArena.linkedMapId,
      weatherId: initMood.linkedWeatherId,
      arenaMode: 'range',
      isMobile: isTouch,
    });

    // Non-violent Kid-Safe Hovering Holo-Bot Target Crystal Drone (center downrange)
    const botSpec = NOVA_HOLO_BOTS[initRef.current.botIndex % NOVA_HOLO_BOTS.length];
    const botGroup = new THREE.Group();
    botGroup.position.set(0, 2.35, -10.2);

    const botCoreMat = new THREE.MeshStandardMaterial({
      color: botSpec.accentHex,
      emissive: botSpec.accentHex,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.65,
    });
    botCoreMatRef.current = botCoreMat;
    const coreGeo = new THREE.OctahedronGeometry(0.92, 1);
    const botCore = new THREE.Mesh(coreGeo, botCoreMat);
    botGroup.add(botCore);

    const botRingMat = new THREE.MeshBasicMaterial({
      color: botSpec.accentHex,
      transparent: true,
      opacity: 0.82,
    });
    botRingMatRef.current = botRingMat;
    const outerRingGeo = new THREE.TorusGeometry(1.48, 0.06, 8, 28);
    const outerRing = new THREE.Mesh(outerRingGeo, botRingMat);
    botGroup.add(outerRing);

    const innerRingGeo = new THREE.TorusGeometry(1.18, 0.045, 8, 24);
    const innerRing = new THREE.Mesh(innerRingGeo, botRingMat);
    innerRing.rotation.x = Math.PI / 2;
    botGroup.add(innerRing);

    // 4 cute floating quad-orb stabilizers around the Holo-Bot
    const orbGeo = new THREE.SphereGeometry(0.18, 8, 7);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const orbs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(orbGeo, orbMat);
      botGroup.add(orb);
      orbs.push(orb);
    }
    scene.add(botGroup);

    // Playful Sci-Fi Prism Light-Beam pulse (illuminates on correct solve!)
    const beamGeo = new THREE.CylinderGeometry(0.06, 0.14, 12.2, 8, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: initRef.current.beamHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    beamMatRef.current = beamMat;
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, 1.85, -4.4);
    scene.add(beamMesh);

    const handleResize = () => {
      const w = Math.max(host.clientWidth || 340, 220);
      const h = Math.max(host.clientHeight || 220, 180);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(host);

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(Math.max((now - lastNow) * 0.001, 0), 0.05);
      lastNow = now;
      elapsed += dt;

      envRef.current?.update(dt, elapsed);

      // Smooth orbital camera sway
      camera.position.x = Math.sin(elapsed * 0.35) * 0.65;
      camera.position.y = 2.2 + Math.sin(elapsed * 0.7) * 0.08;
      camera.lookAt(0, 2.05, -10.5);

      // Animate non-violent Holo-Bot Drone
      const hitPulse = pulseTimerRef.current > 0 ? Math.sin(pulseTimerRef.current * 24) * 0.14 : 0;
      botGroup.position.y = 2.35 + Math.sin(elapsed * 2.0) * 0.24;
      botGroup.position.x = Math.sin(elapsed * 0.85) * 1.15;
      const sc = 1 + Math.abs(hitPulse);
      botCore.scale.set(sc, sc, sc);
      botCore.rotation.y += dt * (pulseTimerRef.current > 0 ? 4.2 : 0.9);
      outerRing.rotation.z = elapsed * 0.75;
      outerRing.rotation.x = Math.sin(elapsed * 0.6) * 0.45;
      innerRing.rotation.y = -elapsed * 1.1;

      for (let i = 0; i < 4; i++) {
        const a = elapsed * 1.6 + (i * Math.PI) / 2;
        orbs[i].position.set(Math.cos(a) * 1.65, Math.sin(a * 2) * 0.22, Math.sin(a) * 1.65);
      }

      if (pulseTimerRef.current > 0) {
        pulseTimerRef.current = Math.max(0, pulseTimerRef.current - dt);
        const alpha = Math.min(1, pulseTimerRef.current * 2.4);
        beamMat.opacity = alpha * 0.78;
        beamMesh.position.x = botGroup.position.x * 0.5;
        beamMesh.scale.set(1 + (1 - alpha) * 0.6, 1 + (1 - alpha) * 0.6, 1);
      } else {
        beamMat.opacity = 0;
      }

      renderer.render(scene, camera);
    };

    const onVisibility = () => {
      if (disposed) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      ro?.disconnect();
      envRef.current?.dispose();
      envRef.current = null;
      scene.remove(botGroup);
      scene.remove(beamMesh);
      coreGeo.dispose();
      outerRingGeo.dispose();
      innerRingGeo.dispose();
      orbGeo.dispose();
      beamGeo.dispose();
      botCoreMat.dispose();
      botRingMat.dispose();
      orbMat.dispose();
      beamMat.dispose();
      renderer.dispose();
      if (host.contains(renderer.domElement)) {
        host.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      beamMatRef.current = null;
      botCoreMatRef.current = null;
      botRingMatRef.current = null;
    };
  }, []);

  // Live Arena & Weather Mood Swap without tearing down renderer
  const lastEnvKeyRef = useRef(`${arenaId}:${moodId}`);
  useEffect(() => {
    const key = `${arenaId}:${moodId}`;
    if (key === lastEnvKeyRef.current) return;
    lastEnvKeyRef.current = key;
    const scene = sceneRef.current;
    if (!scene) return;
    envRef.current?.dispose();
    const arena = getNovaArenaById(arenaId);
    const mood = getNovaWeatherMoodById(moodId);
    envRef.current = buildBattlefieldEnvironment3D(scene, {
      mapId: arena.linkedMapId,
      weatherId: mood.linkedWeatherId,
      arenaMode: 'range',
      isMobile: isMobileRef.current,
    });
  }, [arenaId, moodId]);

  // Live Caster Beam Color & Bot Color Sync
  useEffect(() => {
    beamMatRef.current?.color.set(beamHex);
  }, [beamHex]);

  useEffect(() => {
    const spec = NOVA_HOLO_BOTS[botIndex % NOVA_HOLO_BOTS.length];
    if (botCoreMatRef.current) {
      botCoreMatRef.current.color.set(spec.accentHex);
      botCoreMatRef.current.emissive.set(spec.accentHex);
    }
    botRingMatRef.current?.color.set(spec.accentHex);
  }, [botIndex]);

  // Fire prism light pulse whenever pulseTick increments!
  const lastPulseRef = useRef(pulseTick);
  useEffect(() => {
    if (pulseTick !== lastPulseRef.current) {
      lastPulseRef.current = pulseTick;
      pulseTimerRef.current = 0.55;
    }
  }, [pulseTick]);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        contain: 'layout paint style',
      }}
      aria-label="Apex Nova 3D Sci-Fi Orbital Arena Preview"
    />
  );
}

// ==================== MAIN GLOBAL EDITION HUB ====================

const ROUND_SIZE = 6;

export function GlobalEditionHub({
  accountId = 'global_guest',
  onSwitchToDomestic,
  initialGrade,
}: GlobalEditionHubProps) {
  const [prefs, setPrefs] = useState<GlobalUserPrefs>(() => {
    const loaded = loadGlobalPrefs(accountId);
    if (typeof initialGrade === 'number' && initialGrade >= 1 && initialGrade <= 12) {
      return { ...loaded, gradeLevel: Math.round(initialGrade) };
    }
    return loaded;
  });
  const [billingState, setBillingState] = useState<GlobalBillingState>(() =>
    loadGlobalBillingState(accountId)
  );
  const [progress, setProgress] = useState<GlobalProgressState>(() =>
    loadGlobalProgress(accountId)
  );
  const [parentGateOpen, setParentGateOpen] = useState(false);
  const [casterCategory, setCasterCategory] = useState<'all' | NovaCasterCategory>('all');
  const [phraseSeed, setPhraseSeed] = useState(0);
  const [visualPulseTick, setVisualPulseTick] = useState(0);

  // Live 4-Choice Exam Mission Runner state
  const [roundNonce, setRoundNonce] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [roundFinished, setRoundFinished] = useState(false);

  const runtime = useMemo(() => detectNativeAppRuntime(), []);
  const runtimeBadge = useMemo(() => getNativeRuntimeBadgeLabel(runtime), [runtime]);
  const localeMeta = useMemo(() => getGlobalLocaleMeta(prefs.locale), [prefs.locale]);
  const youthPhrase = useMemo(
    () => pickGlobalYouthPhrase(prefs.locale, phraseSeed),
    [prefs.locale, phraseSeed]
  );

  // Apply Native iOS/Android Edge-to-Edge attributes & Global Edition dataset cleanly
  useEffect(() => {
    applyNativeRuntimeAttributes();
    const prevEdition = document.documentElement.dataset.edition;
    const prevLocale = document.documentElement.dataset.locale;
    document.documentElement.dataset.edition = 'global';
    document.documentElement.dataset.locale = prefs.locale;
    return () => {
      stopNativeOrWebSpeech();
      if (prevEdition) document.documentElement.dataset.edition = prevEdition;
      else delete document.documentElement.dataset.edition;
      if (prevLocale) document.documentElement.dataset.locale = prevLocale;
      else delete document.documentElement.dataset.locale;
    };
  }, [prefs.locale]);

  const updatePrefs = useCallback(
    (patch: Partial<GlobalUserPrefs>) => {
      setPrefs((prev) => {
        const next: GlobalUserPrefs = { ...prev, ...patch };
        saveGlobalPrefs(accountId, next);
        return next;
      });
    },
    [accountId]
  );

  const updateProgress = useCallback(
    (updater: (prev: GlobalProgressState) => GlobalProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveGlobalProgress(accountId, next);
        return next;
      });
    },
    [accountId]
  );

  // Reset mission round cleanly when switching subject or grade
  const startFreshRound = useCallback(() => {
    stopNativeOrWebSpeech();
    setQuestionIdx(0);
    setSelectedChoice(null);
    setRoundCorrect(0);
    setCombo(0);
    setRoundFinished(false);
    setRoundNonce((n) => n + 1);
  }, []);

  const handleSelectSubject = useCallback(
    (subj: GlobalSubjectId) => {
      updatePrefs({ activeSubject: subj });
      triggerNativeHaptic('light');
      startFreshRound();
    },
    [updatePrefs, startFreshRound]
  );

  const handleSelectLocale = useCallback(
    (loc: GlobalLocale) => {
      const meta = getGlobalLocaleMeta(loc);
      updatePrefs({ locale: loc, currency: meta.defaultCurrency });
      triggerNativeHaptic('light');
    },
    [updatePrefs]
  );

  const handleSelectGrade = useCallback(
    (grade: number) => {
      updatePrefs({ gradeLevel: Math.max(1, Math.min(12, grade)) });
      triggerNativeHaptic('light');
      startFreshRound();
    },
    [updatePrefs, startFreshRound]
  );

  // Build deterministic, shuffled-by-round 4-choice global quiz set
  const activePack = useMemo(
    () => getGlobalCurriculumPack(prefs.activeSubject),
    [prefs.activeSubject]
  );
  const quizTasks = useMemo(() => {
    const base = getGlobalQuizTasks(prefs.activeSubject, prefs.gradeLevel, ROUND_SIZE);
    if (roundNonce === 0 || base.length <= 1) return base;
    const shift = roundNonce % base.length;
    return [...base.slice(shift), ...base.slice(0, shift)];
  }, [prefs.activeSubject, prefs.gradeLevel, roundNonce]);

  const currentItem: GlobalQuizItem | undefined = quizTasks[questionIdx];
  const currentBot = NOVA_HOLO_BOTS[questionIdx % NOVA_HOLO_BOTS.length];

  const activeCaster = useMemo(
    () => getNovaCasterById(progress.equippedCasterId),
    [progress.equippedCasterId]
  );
  const activeArena = useMemo(
    () => getNovaArenaById(progress.selectedArenaId),
    [progress.selectedArenaId]
  );
  const activeMood = useMemo(
    () => getNovaWeatherMoodById(progress.selectedMoodId),
    [progress.selectedMoodId]
  );
  const activeStarlightTea = useMemo(
    () => STARLIGHT_TEAS.find((t) => t.id === progress.starlightTeaId) || STARLIGHT_TEAS[0],
    [progress.starlightTeaId]
  );

  const filteredCasters = useMemo(
    () =>
      casterCategory === 'all'
        ? NOVA_CASTERS
        : NOVA_CASTERS.filter((c) => c.category === casterCategory),
    [casterCategory]
  );

  const liveScorePct = useMemo(() => {
    const answered = roundFinished
      ? quizTasks.length
      : questionIdx + (selectedChoice !== null ? 1 : 0);
    if (answered <= 0) return progress.subjectBestPct[prefs.activeSubject] || 0;
    return Math.round((roundCorrect / answered) * 100);
  }, [
    roundFinished,
    quizTasks.length,
    questionIdx,
    selectedChoice,
    roundCorrect,
    progress.subjectBestPct,
    prefs.activeSubject,
  ]);

  const handlePlayAudio = useCallback(
    (slow = false) => {
      if (!currentItem) return;
      const text = currentItem.audioText || currentItem.prompt;
      const lang = resolveSpeechLang(currentItem.audioLang, localeMeta.speechLang);
      void speakNativeOrWeb(text, lang, { rate: slow ? 0.75 : 0.96 });
    },
    [currentItem, localeMeta.speechLang]
  );

  const handleAnswerChoice = useCallback(
    (choiceIdx: number) => {
      if (!currentItem || selectedChoice !== null || roundFinished) return;
      setSelectedChoice(choiceIdx);
      const isRight = choiceIdx === currentItem.answerIndex;

      if (isRight) {
        const nextCorrect = roundCorrect + 1;
        const nextCombo = combo + 1;
        setRoundCorrect(nextCorrect);
        setCombo(nextCombo);
        setVisualPulseTick((t) => t + 1);
        triggerNativeHaptic('success');

        if (nextCombo >= 3) {
          GLOBAL_SFX.mathSolvedFanfare();
        } else {
          GLOBAL_SFX[activeCaster.soundCue]();
        }

        // Persist learning mastery live so Nova Casters unlock organically!
        updateProgress((prev) => {
          const nextSolved = prev.totalSolved + 1;
          const pctNow = Math.round((nextCorrect / Math.max(1, questionIdx + 1)) * 100);
          return {
            ...prev,
            totalSolved: nextSolved,
            bestMasteryPct: Math.max(prev.bestMasteryPct, pctNow),
            subjectBestPct: {
              ...prev.subjectBestPct,
              [prefs.activeSubject]: Math.max(
                prev.subjectBestPct[prefs.activeSubject] || 0,
                pctNow
              ),
            },
          };
        });
      } else {
        setCombo(0);
        GLOBAL_SFX.gentleRetry();
        triggerNativeHaptic('warning');
      }

      if (currentItem.audioText) {
        const lang = resolveSpeechLang(currentItem.audioLang, localeMeta.speechLang);
        void speakNativeOrWeb(currentItem.audioText, lang, { rate: 0.95 });
      }
    },
    [
      currentItem,
      selectedChoice,
      roundFinished,
      roundCorrect,
      combo,
      activeCaster,
      updateProgress,
      questionIdx,
      prefs.activeSubject,
      localeMeta.speechLang,
    ]
  );

  const handleAdvanceQuestion = useCallback(() => {
    stopNativeOrWebSpeech();
    if (questionIdx + 1 >= quizTasks.length) {
      const finalPct = Math.round((roundCorrect / Math.max(1, quizTasks.length)) * 100);
      setRoundFinished(true);
      if (finalPct >= 90) {
        GLOBAL_SFX.mathSolvedFanfare();
        setVisualPulseTick((t) => t + 1);
      }
      updateProgress((prev) => ({
        ...prev,
        bestMasteryPct: Math.max(prev.bestMasteryPct, finalPct),
        subjectBestPct: {
          ...prev.subjectBestPct,
          [prefs.activeSubject]: Math.max(prev.subjectBestPct[prefs.activeSubject] || 0, finalPct),
        },
      }));
      return;
    }
    setQuestionIdx((idx) => idx + 1);
    setSelectedChoice(null);
  }, [questionIdx, quizTasks.length, roundCorrect, updateProgress, prefs.activeSubject]);

  // Chromebook & Desktop Keyboard Accessibility (1-4 select, Enter/Space next, R replay audio)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (parentGateOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (!roundFinished && selectedChoice === null) {
        if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
          e.preventDefault();
          handleAnswerChoice(Number(e.key) - 1);
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handlePlayAudio(false);
        }
      } else if (!roundFinished && selectedChoice !== null) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleAdvanceQuestion();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    parentGateOpen,
    roundFinished,
    selectedChoice,
    handleAnswerChoice,
    handleAdvanceQuestion,
    handlePlayAudio,
  ]);

  const finalRoundPct = Math.round((roundCorrect / Math.max(1, quizTasks.length)) * 100);
  const isMathSubject = prefs.activeSubject === 'common_core_math';
  const isStarlightTrack = prefs.activeTrack === 'starlight_cafe';

  return (
    <div
      id="global-edition-hub"
      className="global-app global-hub-shell"
      data-edition="global"
      data-locale={prefs.locale}
      data-track={prefs.activeTrack}
      style={{
        minHeight: '100dvh',
        background: isStarlightTrack
          ? 'radial-gradient(ellipse 85% 45% at 50% -10%, rgba(244, 114, 182, 0.16), transparent 62%), linear-gradient(180deg, #1b1530 0%, #110e22 100%)'
          : 'radial-gradient(ellipse 85% 45% at 50% -10%, rgba(56, 189, 248, 0.14), transparent 62%), linear-gradient(180deg, #0f172a 0%, #0a101d 100%)',
        color: '#f1f5fc',
      }}
    >
      {/* ==================== RESPONSIVE 2-ROW-MAX NATIVE TOP BAR ==================== */}
      <header
        className="global-top-bar"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px 10px',
        }}
      >
        <div
          className="global-top-brand-row"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            minWidth: 0,
            flex: '1 1 170px',
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: isStarlightTrack
                ? 'linear-gradient(135deg, #f472b6, #a78bfa)'
                : 'linear-gradient(135deg, #38bdf8, #818cf8)',
              fontSize: 17,
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            {isStarlightTrack ? '✨' : '🚀'}
          </span>
          <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
            <div
              style={{
                fontWeight: 800,
                fontSize: 14,
                lineHeight: 1.22,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {tGlobal(prefs.locale, 'appTitle')}
            </div>
            <div
              className="global-brand-sub"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                color: '#94a3b8',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              <span
                id="global-runtime-badge"
                style={{
                  color: '#34d399',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                📱 {runtimeBadge}
              </span>
              {prefs.kidSafeSciFiMode && (
                <span style={{ color: '#7dd3fc', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  · 🛡️ Kid-Safe 9+
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className="global-top-actions"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0,
            flexWrap: 'nowrap',
          }}
        >
          {/* COPPA / Apple Kids Parental Gate Trigger (zero child pricing shown outside!) */}
          <button
            id="btn-global-parent-gate"
            type="button"
            onClick={() => {
              triggerNativeHaptic('light');
              setParentGateOpen(true);
            }}
            style={{
              minHeight: 42,
              padding: '6px 11px',
              borderRadius: 999,
              border: '1px solid rgba(52, 211, 153, 0.45)',
              background: 'rgba(16, 76, 58, 0.34)',
              color: '#d1fae5',
              fontWeight: 700,
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              cursor: 'pointer',
            }}
          >
            <ShieldCheck size={15} />
            <span>{tGlobal(prefs.locale, 'navParentGate')}</span>
          </button>

          {/* 1-Tap Switch Back to China Domestic Edition */}
          {onSwitchToDomestic && (
            <button
              id="btn-global-switch-domestic"
              type="button"
              onClick={() => {
                triggerNativeHaptic('light');
                onSwitchToDomestic();
              }}
              style={{
                minHeight: 42,
                padding: '6px 10px',
                borderRadius: 999,
                border: '1px solid rgba(148, 179, 224, 0.34)',
                background: 'rgba(27, 40, 68, 0.78)',
                color: '#e2e8f0',
                fontWeight: 700,
                fontSize: 12,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                cursor: 'pointer',
              }}
            >
              <Globe size={14} />
              <span>🇨🇳 {tGlobal(prefs.locale, 'navSwitchDomestic')}</span>
            </button>
          )}
        </div>

        {/* Quick 4-Locale Switcher (sits inline on wide screens, wraps cleanly to compact Row 2 on phones!) */}
        <div
          className="global-top-locales"
          role="group"
          aria-label="Language Switcher"
          style={{
            display: 'inline-flex',
            background: 'rgba(9, 14, 26, 0.78)',
            borderRadius: 999,
            padding: 3,
            gap: 2,
            border: '1px solid rgba(148, 179, 224, 0.22)',
            flexShrink: 0,
          }}
        >
          {GLOBAL_LOCALES.map((loc) => {
            const active = prefs.locale === loc.locale;
            return (
              <button
                key={loc.locale}
                id={`btn-global-locale-${loc.locale}`}
                type="button"
                onClick={() => handleSelectLocale(loc.locale)}
                style={{
                  minHeight: 40,
                  minWidth: 42,
                  padding: '5px 10px',
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  background: active ? '#38bdf8' : 'transparent',
                  color: active ? '#09111f' : '#cbd5e1',
                }}
              >
                {loc.shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      {/* ==================== MAIN UNCLUTTERED DUAL-TRACK HUB ==================== */}
      <main className="global-main-shell">
        {/* Dual-World Track Segmented Switcher */}
        <div className="global-world-switcher global-world-tabs" role="tablist">
          <button
            id="btn-global-track-nova"
            type="button"
            role="tab"
            aria-selected={!isStarlightTrack}
            className={`global-world-tab ${!isStarlightTrack ? 'active-nova' : ''}`}
            onClick={() => {
              updatePrefs({ activeTrack: 'nova_scifi' });
              GLOBAL_SFX.prismPulse();
              triggerNativeHaptic('light');
            }}
          >
            <span>🚀</span>
            <span>{tGlobal(prefs.locale, 'trackNovaTitle')}</span>
          </button>
          <button
            id="btn-global-track-starlight"
            type="button"
            role="tab"
            aria-selected={isStarlightTrack}
            className={`global-world-tab ${isStarlightTrack ? 'active-starlight' : ''}`}
            onClick={() => {
              updatePrefs({ activeTrack: 'starlight_cafe' });
              GLOBAL_SFX.beamLockChime();
              triggerNativeHaptic('light');
            }}
          >
            <span>✨</span>
            <span>{tGlobal(prefs.locale, 'trackStarlightTitle')}</span>
          </button>
        </div>

        {/* ==================== INTERACTIVE 3D DUAL-TRACK SHOWCASE ==================== */}
        <section
          style={{
            borderRadius: 18,
            overflow: 'hidden',
            border: isStarlightTrack
              ? '1px solid rgba(244, 114, 182, 0.35)'
              : '1px solid rgba(56, 189, 248, 0.3)',
            background: 'rgba(13, 21, 38, 0.88)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Live 60fps 3D Viewport (Nova Sci-Fi Arena OR Starlight Cozy Café!) */}
          <div style={{ position: 'relative', height: 'clamp(210px, 30dvh, 290px)', width: '100%' }}>
            {isStarlightTrack ? (
              <Suspense
                fallback={
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'linear-gradient(160deg, #2b1d45, #53316b)',
                      color: '#fce7f3',
                      fontWeight: 700,
                    }}
                  >
                    ✨ Loading Starlight Global 3D Café…
                  </div>
                }
              >
                <StarlightScene3D
                  cityId={progress.starlightCityId}
                  weatherId={progress.starlightWeatherId}
                  petId={progress.starlightPetId}
                  activeTeaHex={activeStarlightTea.cupHex}
                  outfitAccentHex="#f472b6"
                  outfitTier={progress.bestMasteryPct >= 90 ? 7 : 4}
                  celebrateTick={visualPulseTick}
                />
              </Suspense>
            ) : (
              <NovaArenaPreview3D
                arenaId={activeArena.id}
                moodId={activeMood.id}
                beamHex={activeCaster.beamHex}
                botIndex={questionIdx}
                pulseTick={visualPulseTick}
              />
            )}

            {/* Minimal Floating Status Pill (Top-Left of 3D stage) */}
            <div
              style={{
                position: 'absolute',
                top: 10,
                left: 10,
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(10, 16, 30, 0.78)',
                border: '1px solid rgba(148, 179, 224, 0.28)',
                fontSize: 12,
                fontWeight: 700,
                color: '#f1f5fc',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                pointerEvents: 'none',
              }}
            >
              {isStarlightTrack ? (
                <>
                  <span>
                    🧋 {prefs.locale === 'zh-TW' ? activeStarlightTea.name : activeStarlightTea.enName}
                  </span>
                  <span style={{ color: '#f9a8d4' }}>· {tGlobal(prefs.locale, 'trackStarlightBadge')}</span>
                </>
              ) : (
                <>
                  <span>
                    {activeArena.icon} {activeArena.name}
                  </span>
                  <span style={{ color: '#7dd3fc' }}>
                    · {currentBot.icon} {currentBot.name}
                  </span>
                </>
              )}
            </div>

            {/* Floating Positive Regional Youth Catchphrase Pill (Bottom-Left) */}
            <button
              type="button"
              onClick={() => {
                setPhraseSeed((s) => s + 1);
                setVisualPulseTick((t) => t + 1);
                GLOBAL_SFX.beamLockChime();
              }}
              style={{
                position: 'absolute',
                bottom: 10,
                left: 10,
                maxWidth: 'calc(100% - 20px)',
                padding: '6px 12px',
                borderRadius: 12,
                background: 'rgba(10, 16, 30, 0.84)',
                border: '1px solid rgba(251, 191, 36, 0.38)',
                color: '#fef3c7',
                fontSize: 12,
                fontWeight: 600,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <span style={{ fontWeight: 800, color: '#fde047' }}>✨ {youthPhrase.phrase}</span>{' '}
              <span style={{ color: '#cbd5e1' }}>— {youthPhrase.encouragementLine}</span>
            </button>
          </div>

          {/* Track-Specific Compact Controls */}
          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!isStarlightTrack ? (
              <>
                {/* 5 Orbital Arenas (horizontal scroll-snap!) + 5 Weather Moods (clean grouped row!) */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div
                    className="global-arena-strip"
                    style={{
                      display: 'flex',
                      flexWrap: 'nowrap',
                      overflowX: 'auto',
                      gap: 6,
                      flex: '1 1 320px',
                      minWidth: 0,
                      paddingBottom: 2,
                      scrollbarWidth: 'none',
                      WebkitOverflowScrolling: 'touch',
                      scrollSnapType: 'x proximity',
                    }}
                  >
                    {NOVA_ARENAS.map((arena) => {
                      const active = arena.id === activeArena.id;
                      return (
                        <button
                          key={arena.id}
                          id={`btn-nova-arena-${arena.id}`}
                          type="button"
                          onClick={() => {
                            updateProgress((prev) => ({
                              ...prev,
                              selectedArenaId: arena.id,
                              selectedMoodId: arena.defaultMood,
                            }));
                            GLOBAL_SFX.beamLockChime();
                          }}
                          style={{
                            flex: '0 0 auto',
                            scrollSnapAlign: 'start',
                            whiteSpace: 'nowrap',
                            minHeight: 40,
                            padding: '6px 11px',
                            borderRadius: 999,
                            border: active
                              ? `1.5px solid ${arena.badgeColor}`
                              : '1px solid rgba(148, 179, 224, 0.22)',
                            background: active ? 'rgba(30, 58, 96, 0.82)' : 'rgba(15, 23, 42, 0.72)',
                            color: active ? '#f8fafc' : '#94a3b8',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {arena.icon} {arena.name}
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className="global-weather-group"
                    role="group"
                    aria-label="Arena Weather Mood"
                    style={{
                      display: 'inline-flex',
                      flexWrap: 'nowrap',
                      gap: 5,
                      flexShrink: 0,
                      alignItems: 'center',
                    }}
                  >
                    {NOVA_WEATHER_MOODS.map((mood) => {
                      const active = mood.id === activeMood.id;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          onClick={() => {
                            updateProgress((prev) => ({ ...prev, selectedMoodId: mood.id }));
                            triggerNativeHaptic('light');
                          }}
                          title={mood.name}
                          aria-label={mood.name}
                          style={{
                            minWidth: 40,
                            minHeight: 40,
                            padding: '4px 8px',
                            borderRadius: 999,
                            border: active
                              ? `1.5px solid ${mood.accentHex}`
                              : '1px solid rgba(148, 179, 224, 0.2)',
                            background: active ? 'rgba(30, 41, 59, 0.92)' : 'rgba(15, 23, 42, 0.55)',
                            color: active ? '#f8fafc' : '#94a3b8',
                            fontSize: 14,
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          {mood.icon}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 16 Kid-Safe Energy Caster Filter + Horizontal Scroll-Snap Strip */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: '#bae6fd', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Zap size={14} />
                    <span>
                      {tGlobal(prefs.locale, 'casterGalleryTitle')} ({NOVA_CASTERS.length})
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 5,
                      flexWrap: 'nowrap',
                      overflowX: 'auto',
                      maxWidth: '100%',
                      scrollbarWidth: 'none',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCasterCategory('all')}
                      style={{
                        flex: '0 0 auto',
                        minHeight: 40,
                        padding: '5px 11px',
                        borderRadius: 999,
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        background: casterCategory === 'all' ? '#38bdf8' : 'rgba(30, 41, 59, 0.8)',
                        color: casterCategory === 'all' ? '#09111f' : '#cbd5e1',
                      }}
                    >
                      All
                    </button>
                    {NOVA_CASTER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCasterCategory(cat.id)}
                        style={{
                          flex: '0 0 auto',
                          minHeight: 40,
                          padding: '5px 11px',
                          borderRadius: 999,
                          border: 'none',
                          fontSize: 12,
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          background: casterCategory === cat.id ? '#38bdf8' : 'rgba(30, 41, 59, 0.8)',
                          color: casterCategory === cat.id ? '#09111f' : '#cbd5e1',
                        }}
                      >
                        {cat.icon} {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="global-caster-strip">
                  {filteredCasters.map((caster) => {
                    const status = evaluateNovaCasterUnlock(
                      caster,
                      progress.totalSolved,
                      progress.bestMasteryPct
                    );
                    const rarity = NOVA_RARITY_META[caster.rarity];
                    const equipped = caster.id === activeCaster.id;
                    return (
                      <button
                        key={caster.id}
                        id={`btn-nova-caster-${caster.id}`}
                        type="button"
                        className={`global-caster-card ${equipped ? 'active' : ''}`}
                        style={{
                          borderLeftColor: caster.primaryHex,
                          opacity: status.unlocked ? 1 : 0.78,
                        }}
                        onClick={() => {
                          GLOBAL_SFX[caster.soundCue]();
                          setVisualPulseTick((t) => t + 1);
                          if (status.unlocked) {
                            updateProgress((prev) => ({ ...prev, equippedCasterId: caster.id }));
                            triggerNativeHaptic('light');
                          }
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: rarity.color }}>
                            {caster.icon} {caster.code}
                          </span>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: status.unlocked ? '#34d399' : '#fbbf24' }}>
                            {equipped ? 'EQUIPPED' : status.unlocked ? rarity.label : '🔒 Quest Unlock'}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#f8fafc', lineHeight: 1.25 }}>
                          {caster.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.3 }}>
                          {status.unlocked
                            ? caster.passiveTitle
                            : (status.missingText || caster.unlockLabel)
                                .replace(/mastery/gi, 'rank')
                                .replace(/solved/gi, 'cleared')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Starlight Cozy Boba & Bakery Café Global Quick Controls */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div
                    className="global-arena-strip"
                    style={{
                      display: 'flex',
                      flexWrap: 'nowrap',
                      overflowX: 'auto',
                      gap: 6,
                      flex: '1 1 320px',
                      minWidth: 0,
                      scrollbarWidth: 'none',
                      WebkitOverflowScrolling: 'touch',
                    }}
                  >
                    {STARLIGHT_CITIES.map((city) => {
                      const active = city.id === progress.starlightCityId;
                      return (
                        <button
                          key={city.id}
                          type="button"
                          onClick={() => {
                            updateProgress((prev) => ({ ...prev, starlightCityId: city.id }));
                            GLOBAL_SFX.beamLockChime();
                          }}
                          style={{
                            flex: '0 0 auto',
                            whiteSpace: 'nowrap',
                            minHeight: 40,
                            padding: '6px 11px',
                            borderRadius: 999,
                            border: active
                              ? '1.5px solid #f472b6'
                              : '1px solid rgba(244, 114, 182, 0.24)',
                            background: active ? 'rgba(92, 34, 86, 0.85)' : 'rgba(26, 20, 44, 0.78)',
                            color: active ? '#fdf2f8' : '#cbd5e1',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {city.icon} {prefs.locale === 'zh-TW' ? city.name : city.enName}
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className="global-weather-group"
                    style={{ display: 'inline-flex', flexWrap: 'nowrap', gap: 5, flexShrink: 0 }}
                  >
                    {STARLIGHT_WEATHERS.map((w) => {
                      const active = w.id === progress.starlightWeatherId;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          title={prefs.locale === 'zh-TW' ? w.name : w.enName}
                          aria-label={prefs.locale === 'zh-TW' ? w.name : w.enName}
                          onClick={() =>
                            updateProgress((prev) => ({ ...prev, starlightWeatherId: w.id }))
                          }
                          style={{
                            minWidth: 40,
                            minHeight: 40,
                            padding: '4px 8px',
                            borderRadius: 999,
                            border: active
                              ? '1.5px solid #f6c967'
                              : '1px solid rgba(244, 114, 182, 0.22)',
                            background: active ? 'rgba(68, 42, 84, 0.9)' : 'rgba(26, 20, 44, 0.55)',
                            color: '#f8fafc',
                            fontSize: 14,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          {w.icon}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cute Pets & Boba Tea Flavors (100% Localized Landmark Destinations!) */}
                <div className="global-caster-strip">
                  {STARLIGHT_PETS.slice(0, 6).map((pet) => {
                    const active = pet.id === progress.starlightPetId;
                    const destLabel =
                      prefs.locale === 'zh-TW'
                        ? pet.postcardDestination
                        : STARLIGHT_PET_DEST_EN[pet.id] || pet.enName;
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        className={`global-caster-card ${active ? 'active' : ''}`}
                        style={{ borderLeftColor: '#f472b6', flex: '0 0 168px' }}
                        onClick={() => {
                          updateProgress((prev) => ({ ...prev, starlightPetId: pet.id }));
                          setVisualPulseTick((t) => t + 1);
                          GLOBAL_SFX.paintBurst();
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#fce7f3' }}>
                          {pet.icon} {prefs.locale === 'zh-TW' ? pet.name : pet.enName}
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                          ✈️ {destLabel}
                        </div>
                      </button>
                    );
                  })}
                  {STARLIGHT_TEAS.slice(0, 5).map((tea) => {
                    const active = tea.id === progress.starlightTeaId;
                    return (
                      <button
                        key={tea.id}
                        type="button"
                        className={`global-caster-card ${active ? 'active' : ''}`}
                        style={{ borderLeftColor: tea.cupHex, flex: '0 0 168px' }}
                        onClick={() => {
                          updateProgress((prev) => ({ ...prev, starlightTeaId: tea.id }));
                          setVisualPulseTick((t) => t + 1);
                          GLOBAL_SFX.paintBurst();
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#fef3c7' }}>
                          {tea.icon} {prefs.locale === 'zh-TW' ? tea.name : tea.enName}
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1' }}>{tea.orderCueEn}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ==================== LIVE 4-CHOICE GLOBAL EXAM MISSION RUNNER ==================== */}
        <section
          className="global-quiz-card"
          style={{
            borderRadius: 18,
            padding: 16,
            background: 'rgba(17, 26, 46, 0.92)',
            border: '1px solid rgba(148, 179, 224, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {/* Subject Tabs + Grade Picker + 90-Point Mastery Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {GLOBAL_SUBJECT_LIST.map((pack) => {
                const active = pack.id === prefs.activeSubject;
                return (
                  <button
                    key={pack.id}
                    id={`btn-global-subj-${pack.id}`}
                    type="button"
                    onClick={() => handleSelectSubject(pack.id)}
                    style={{
                      minHeight: 44,
                      padding: '6px 12px',
                      borderRadius: 12,
                      border: active
                        ? `1.5px solid ${pack.accentHex}`
                        : '1px solid rgba(148, 179, 224, 0.22)',
                      background: active ? 'rgba(27, 45, 78, 0.92)' : 'rgba(11, 18, 34, 0.72)',
                      color: active ? '#ffffff' : '#94a3b8',
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {pack.icon} {tGlobal(prefs.locale, SUBJECT_QUEST_I18N_KEY[pack.id])}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{tGlobal(prefs.locale, 'rankLevelLabel')}</span>
                <select
                  id="select-global-grade"
                  value={prefs.gradeLevel}
                  onChange={(e) => handleSelectGrade(Number(e.target.value))}
                  style={{
                    minHeight: 42,
                    padding: '6px 12px',
                    borderRadius: 10,
                    background: '#0b1222',
                    border: '1px solid rgba(148, 179, 224, 0.3)',
                    color: '#f1f5fc',
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((g) => (
                    <option key={g} value={g}>
                      Lv.{g}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* 90% Sector Rank Progress Bar (high-contrast track!) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
              <span style={{ fontWeight: 800, color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Trophy size={14} color="#fbbf24" />
                <span>
                  {tGlobal(prefs.locale, SUBJECT_QUEST_I18N_KEY[activePack.id])} · {tGlobal(prefs.locale, 'examPassThresholdLabel')}
                </span>
              </span>
              <span style={{ fontWeight: 800, color: liveScorePct >= 90 ? '#34d399' : '#fbbf24' }}>
                {tGlobal(prefs.locale, 'examScoreLabel')}: {liveScorePct}% · ⭐ {progress.totalSolved}
              </span>
            </div>
            <div
              className="global-mastery-track"
              style={{
                position: 'relative',
                height: 8,
                borderRadius: 999,
                background: 'rgba(148, 163, 184, 0.26)',
                border: '1px solid rgba(148, 179, 224, 0.25)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, liveScorePct)}%`,
                  height: '100%',
                  borderRadius: 999,
                  background:
                    liveScorePct >= 90
                      ? 'linear-gradient(90deg, #34d399, #38bdf8)'
                      : 'linear-gradient(90deg, #38bdf8, #fbbf24)',
                  transition: 'width 0.25s ease',
                }}
              />
              {/* 90% Target Threshold Marker */}
              <div
                style={{
                  position: 'absolute',
                  left: '90%',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  background: '#fef08a',
                }}
              />
            </div>
          </div>

          {/* Live Stage OR Round Summary */}
          {roundFinished ? (
            <div
              id="global-round-summary"
              style={{
                padding: 18,
                borderRadius: 14,
                background:
                  finalRoundPct >= 90
                    ? 'linear-gradient(145deg, rgba(16, 76, 58, 0.36), rgba(15, 23, 42, 0.92))'
                    : 'rgba(15, 23, 42, 0.84)',
                border:
                  finalRoundPct >= 90
                    ? '1.5px solid rgba(52, 211, 153, 0.65)'
                    : '1px solid rgba(251, 191, 36, 0.45)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 32 }}>{finalRoundPct >= 90 ? '🏆' : '✨'}</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: finalRoundPct >= 90 ? '#6ee7b7' : '#fde68a' }}>
                {finalRoundPct >= 90
                  ? tGlobal(prefs.locale, 'examPhaseCleared')
                  : `${finalRoundPct}% · ${tGlobal(prefs.locale, 'examPassThresholdLabel')}`}
              </div>
              <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
                {roundCorrect} / {quizTasks.length} · {tGlobal(prefs.locale, SUBJECT_QUEST_I18N_KEY[activePack.id])} (Lv.{prefs.gradeLevel})
              </div>
              <button
                id="btn-global-new-round"
                type="button"
                onClick={startFreshRound}
                style={{
                  minHeight: 48,
                  padding: '10px 22px',
                  borderRadius: 12,
                  border: 'none',
                  background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
                  color: '#09111f',
                  fontWeight: 900,
                  fontSize: 14,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={16} />
                <span>{tGlobal(prefs.locale, 'retryRoundCta')}</span>
              </button>
            </div>
          ) : currentItem ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Stage Header Metadata + Listen Buttons (pure stealth-game tags!) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: 'rgba(56, 189, 248, 0.16)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      color: '#7dd3fc',
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    Stage {questionIdx + 1}/{quizTasks.length} · {activePack.questBadge}
                  </span>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: 'rgba(167, 139, 250, 0.16)',
                      color: '#ddd6fe',
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    {getChildMissionSkillTag(currentItem)}
                  </span>
                  {combo >= 2 && (
                    <span
                      style={{
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'rgba(251, 191, 36, 0.18)',
                        color: '#fde047',
                        fontSize: 11.5,
                        fontWeight: 800,
                      }}
                    >
                      🔥 {combo}× {tGlobal(prefs.locale, 'hitComboLabel')}
                    </span>
                  )}
                </div>

                {currentItem.audioText && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(false)}
                      style={{
                        minHeight: 40,
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: '1px solid rgba(56, 189, 248, 0.38)',
                        background: 'rgba(14, 58, 96, 0.5)',
                        color: '#bae6fd',
                        fontSize: 12,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        cursor: 'pointer',
                      }}
                    >
                      <Volume2 size={14} />
                      <span>{tGlobal(prefs.locale, 'listenAudioCta')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(true)}
                      style={{
                        minHeight: 40,
                        padding: '6px 11px',
                        borderRadius: 999,
                        border: '1px solid rgba(251, 191, 36, 0.35)',
                        background: 'rgba(68, 48, 16, 0.42)',
                        color: '#fde68a',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🐢 0.75×
                    </button>
                  </div>
                )}
              </div>

              {/* Question Prompt */}
              <div
                id="global-quiz-prompt"
                className={isMathSubject ? 'global-math-expr' : undefined}
                style={{
                  fontSize: isMathSubject ? 17 : 16,
                  fontWeight: 700,
                  lineHeight: 1.55,
                  color: '#f8fafc',
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'rgba(9, 14, 26, 0.72)',
                  border: '1px solid rgba(148, 179, 224, 0.16)',
                }}
              >
                {currentItem.prompt}
              </div>

              {/* Pure 4-Choice Answer Grid (ZERO Typing Blanks!) */}
              <div className="global-choice-grid">
                {currentItem.options.map((opt, idx) => {
                  const isPicked = selectedChoice === idx;
                  const isCorrectOpt = idx === currentItem.answerIndex;
                  const stateClass =
                    selectedChoice === null
                      ? ''
                      : isCorrectOpt
                        ? 'correct'
                        : isPicked
                          ? 'calibrate'
                          : '';
                  return (
                    <button
                      key={`${currentItem.id}-opt-${idx}`}
                      id={`btn-global-opt-${idx}`}
                      type="button"
                      disabled={selectedChoice !== null}
                      className={`global-choice-btn ${stateClass}`}
                      onClick={() => handleAnswerChoice(idx)}
                      style={{ cursor: selectedChoice === null ? 'pointer' : 'default' }}
                    >
                      <span className="global-kbd-hint">{String.fromCharCode(65 + idx)}</span>
                      <span style={{ flex: 1 }}>{opt}</span>
                      {selectedChoice !== null && isCorrectOpt && (
                        <CheckCircle2 size={18} color="#34d399" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Positive Solve Feedback OR Dignity-Protecting Calm Amber Calibration */}
              {selectedChoice !== null && (
                <div
                  id={
                    selectedChoice === currentItem.answerIndex
                      ? 'global-solve-feedback'
                      : 'global-calibration-box'
                  }
                  className={
                    selectedChoice === currentItem.answerIndex
                      ? undefined
                      : 'global-calibration-box'
                  }
                  style={
                    selectedChoice === currentItem.answerIndex
                      ? {
                          padding: '12px 15px',
                          borderRadius: 14,
                          background: 'rgba(16, 76, 58, 0.34)',
                          border: '1px solid rgba(52, 211, 153, 0.5)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }
                      : undefined
                  }
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 14,
                        color:
                          selectedChoice === currentItem.answerIndex ? '#6ee7b7' : '#fde68a',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Sparkles size={15} />
                      <span>
                        {selectedChoice === currentItem.answerIndex
                          ? tGlobal(prefs.locale, 'hitAwesome')
                          : tGlobal(prefs.locale, 'calibrationTitle')}
                      </span>
                    </div>
                    <button
                      id="btn-global-next-question"
                      type="button"
                      onClick={handleAdvanceQuestion}
                      style={{
                        minHeight: 44,
                        padding: '8px 18px',
                        borderRadius: 10,
                        border: 'none',
                        background:
                          selectedChoice === currentItem.answerIndex
                            ? '#34d399'
                            : '#f59e0b',
                        color: '#09111f',
                        fontWeight: 900,
                        fontSize: 13.5,
                        cursor: 'pointer',
                      }}
                    >
                      {questionIdx + 1 >= quizTasks.length
                        ? tGlobal(prefs.locale, 'finishRoundCta')
                        : selectedChoice === currentItem.answerIndex
                          ? tGlobal(prefs.locale, 'nextQuestionCta')
                          : tGlobal(prefs.locale, 'calibrationConfirm')}
                    </button>
                  </div>
                  <div style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55 }}>
                    {currentItem.explanation}
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    💡 {currentItem.studyTip}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </main>

      {/* ==================== COPPA / GDPR-K / APPLE KIDS PARENTAL GATE ==================== */}
      <GlobalParentalGateModal
        open={parentGateOpen}
        onClose={() => setParentGateOpen(false)}
        accountId={accountId}
        prefs={prefs}
        onUpdatePrefs={(next) => {
          setPrefs(next);
          saveGlobalPrefs(accountId, next);
          if (next.activeSubject !== prefs.activeSubject || next.gradeLevel !== prefs.gradeLevel) {
            startFreshRound();
          }
        }}
        billingState={billingState}
        onBillingChange={(next) => setBillingState(next)}
      />
    </div>
  );
}

export default GlobalEditionHub;
