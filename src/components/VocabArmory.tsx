import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bug,
  CheckCircle2,
  Flame,
  Headphones,
  Keyboard,
  Radio,
  Search,
  Sparkles,
  Volume2,
  Wrench,
} from 'lucide-react';
import { SECTORS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import { resolveModuleIdForUnit } from '../engine/parametricGrammarEngine';
import type { PlayerState, SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import {
  pickSmartVocabDistractors,
  recordConceptTransferPass,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import { getActiveAccountId, pickSmartVocab } from '../utils/storage';
import { HaidianOpsLab, type HaidianOpsSubMode } from './HaidianOpsLab';
import { IconBook, IconChevronRight } from './UiIcons';

function fisherYates<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface VocabArmoryProps {
  state: PlayerState;
  initialMode?: 'browse' | 'ops';
  initialOpsMode?: HaidianOpsSubMode;
  initialSector?: SectorId;
  onOpenGrammarWorkshop?: () => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
}

interface GrammarMorphTask {
  id: string;
  sector: SectorId;
  tag: string;
  sentence: string;
  baseWord: string;
  answer: string;
  formula: string;
}

interface ErrorSniperTask {
  id: string;
  sector: SectorId;
  tag: string;
  tokens: string[];
  bugIndex: number;
  fixWord: string;
  formula: string;
}

/** Hands-on Beijing exam "用括号内所给词的适当形式填空" tasks (G7 + 2025 PEP 8A U1-U8) */
const GRAMMAR_MORPH_TASKS: GrammarMorphTask[] = [
  { id: 'gm-1', sector: 'G7', tag: '一般现在时·三单', sentence: 'My brother usually ___ (review) words for 20 minutes every night.', baseWord: 'review', answer: 'reviews', formula: 'usually 标志一般现在时 + 主语三单 → 动词加 s！' },
  { id: 'gm-2', sector: 'G7', tag: 'did 后接动词原形', sentence: 'Did your team ___ (visit) the ancient town yesterday?', baseWord: 'visit', answer: 'visit', formula: '助动词 did / didn’t 后面实义动词立刻打回原形！' },
  { id: 'gm-3', sector: 'G7', tag: '不规则过去式', sentence: 'My father ___ (buy) a new tactical backpack for me last week.', baseWord: 'buy', answer: 'bought', formula: '不规则动词：buy → bought（注意和 bring → brought 区分）' },
  { id: 'gm-4', sector: 'U1', tag: '不规则过去式 take', sentence: 'The Sea of Clouds ___ (take) my breath away when I saw it.', baseWord: 'take', answer: 'took', formula: '主从句时态一致：when I saw (过去) → take 变过去式 took！' },
  { id: 'gm-5', sector: 'U1', tag: '复合不定代词主语', sentence: 'Everything in the ancient town ___ (look) peaceful and relaxing.', baseWord: 'look', answer: 'looks', formula: 'everything / everyone / nothing 作主语永远视为单数！' },
  { id: 'gm-6', sector: 'U2', tag: '构装形态转换', sentence: 'We cleaned the living room for Grandma’s ___ (arrive).', baseWord: 'arrive', answer: 'arrival', formula: '所有格 Grandma’s 后接名词：arrive 去 e 加 -al → arrival！' },
  { id: 'gm-7', sector: 'U2', tag: 'Could 礼貌请求回答', sentence: '— Could I borrow your glue? — Sure, you ___ (could).', baseWord: 'could', answer: 'can', formula: 'Could I...? 表礼貌请求，回答必须回归 can / can’t！' },
  { id: 'gm-8', sector: 'U3', tag: '多音节比较级', sentence: 'Kevin is much ___ (outgoing) than me in class.', baseWord: 'outgoing', answer: 'more outgoing', formula: 'much + 多音节形容词比较级：more outgoing！' },
  { id: 'gm-9', sector: 'U3', tag: '形容词变名词', sentence: 'Can you find the main ___ (different) between the two plans?', baseWord: 'different', answer: 'difference', formula: 'the main 后接名词：different → difference！' },
  { id: 'gm-10', sector: 'U4', tag: '最高级变形', sentence: 'The cheetah is one of the ___ (fast) animals on Earth.', baseWord: 'fast', answer: 'fastest', formula: 'one of the + 形容词最高级 + 复数名词 → fastest！' },
  { id: 'gm-11', sector: 'U4', tag: '介词后 V-ing', sentence: 'Every teenager plays an active role in ___ (protect) nature.', baseWord: 'protect', answer: 'protecting', formula: 'play a role in + V-ing（介词 in 后动词必加 -ing）！' },
  { id: 'gm-12', sector: 'U5', tag: '不可数名词量词', sentence: 'Add two ___ (tablespoon) of butter into the hot pan.', baseWord: 'tablespoon', answer: 'tablespoons', formula: '数词 two 后可数量词必须用复数 tablespoons！' },
  { id: 'gm-13', sector: 'U6', tag: '反身代词', sentence: 'Make a realistic plan for ___ (you) and stick to it.', baseWord: 'you', answer: 'yourself', formula: '为你自己制定计划：反身代词 yourself！' },
  { id: 'gm-14', sector: 'U6', tag: 'keep on doing', sentence: 'If you keep on ___ (work) hard, you will achieve your dream.', baseWord: 'work', answer: 'working', formula: 'keep on + V-ing（持续不断做某事）！' },
  { id: 'gm-15', sector: 'U7', tag: 'less vs fewer', sentence: 'In 20 years, there will be ___ (little) pollution and cleaner skies.', baseWord: 'little', answer: 'less', formula: 'pollution 不可数，little 的比较级用 less（可数复数才用 fewer）！' },
  { id: 'gm-16', sector: 'U8', tag: 'if 主将从现三单', sentence: 'If everything ___ (go) well, I will meet you at 7:15.', baseWord: 'go', answer: 'goes', formula: 'if 条件从句主将从现 + everything 单数 → goes！' },
  { id: 'gm-17', sector: 'U8', tag: 'look forward to doing', sentence: 'We are looking forward to ___ (hear) your speech soon.', baseWord: 'hear', answer: 'hearing', formula: 'look forward to 后接 V-ing（to 是介词，超高频坑！）' },
];

/** Hands-on Signal Sniper ("信号排雷" — click the exact buggy word in a sentence!) */
const ERROR_SNIPER_TASKS: ErrorSniperTask[] = [
  { id: 'es-1', sector: 'G7', tag: '连词铁律', tokens: ['Although', 'the mission', 'was tough,', 'but', 'we extracted', 'safely.'], bugIndex: 3, fixWord: '删除 but', formula: '英语铁律：although / though 和 but 绝对不能同时出现！' },
  { id: 'es-2', sector: 'G7', tag: '中式英语排雷', tokens: ['I', 'very', 'like', 'building', 'voxel towers', 'on weekends.'], bugIndex: 1, fixWord: '改为 really（或句尾 very much）', formula: 'very 不能直接修饰动词 like！必须用 really like 或 like ... very much！' },
  { id: 'es-3', sector: 'U1', tag: '不定代词语序', tokens: ['Did', 'you buy', 'special', 'anything', 'during your', 'vacation?'], bugIndex: 2, fixWord: '改为 anything special', formula: '形容词修饰 composite 不定代词（anything/something）必须后置！' },
  { id: 'es-4', sector: 'U2', tag: 'Could 请求回答陷阱', tokens: ['— Could I', 'use your', 'radar?', '— Sure,', 'you', 'could.'], bugIndex: 5, fixWord: '改为 can', formula: 'Could I...? 表示委婉请求，肯定/否定回答必须用 can / can’t！' },
  { id: 'es-5', sector: 'U3', tag: '双重比较级排雷', tokens: ['My new', 'AW-98 sniper', 'is', 'more', 'faster', 'than yours.'], bugIndex: 3, fixWord: '改为 much / a lot', formula: '严禁 more + -er 双重比较级！修饰比较级请用 much / a lot！' },
  { id: 'es-6', sector: 'U3', tag: '人口大小修饰词', tokens: ['Beijing', 'has a', 'more', 'population', 'than', 'Vancouver.'], bugIndex: 2, fixWord: '改为 larger', formula: '形容 population（人口）多少只能用 large / small，不能用 many / more！' },
  { id: 'es-7', sector: 'U5', tag: '不可数感叹句', tokens: ['What a', 'sweet', 'honey', 'the bees', 'made for', 'us!'], bugIndex: 0, fixWord: '改为 What（去掉 a）', formula: 'honey 是不可数名词，感叹句绝对不能加 a！' },
  { id: 'es-8', sector: 'U7', tag: 'There will be 陷阱', tokens: ['There', 'will', 'have', 'more smart', 'robots in', '2046.'], bugIndex: 2, fixWord: '改为 be', formula: 'There be 未来态锁定 There will be，绝不能混用 have！' },
  { id: 'es-9', sector: 'U7', tag: 'fewer vs less 陷阱', tokens: ['There will', 'be', 'less', 'fuel cars', 'on the', 'road.'], bugIndex: 2, fixWord: '改为 fewer', formula: 'cars 是可数名词复数，必须用 fewer，不可数名词才用 less！' },
  { id: 'es-10', sector: 'U8', tag: 'if 主将从现铁律', tokens: ['If', 'it', 'will rain', 'tomorrow,', 'we will', 'stay inside.'], bugIndex: 2, fixWord: '改为 rains', formula: 'if 条件状语从句“主将从现”——if 后面绝不用 will，三单用 rains！' },
];

function formatChildTip(tip?: string): string {
  if (!tip) return '';
  return tip
    .replace(/国际高中写作/g, '高阶战地电报')
    .replace(/国际高中/g, '高阶战区')
    .replace(/中考作文必背短语|中考核心必背短语|中考高频必背短语/g, '王牌核心短语')
    .replace(/中考高频单复数同形词/g, '高频单复数同形词')
    .replace(/中考必考语序/g, '王牌核心语序')
    .replace(/中考核心句型/g, '王牌核心用法')
    .replace(/中考必考|中考高频|中考核心|北京中考|北京期末|海淀期末|高考高频|考试常考|中考|高考/g, '王牌高频表达')
    .replace(/作文开篇万能句型|写作万能句型|作文开篇|作文万能|写作高频词|写作高频|写作绝佳|写作结尾|写作必背|写作中|写作|作文/g, '电报高阶表达')
    .replace(/阅读与写作|阅读\/写作|阅读完形|完形填空|阅读理解|听力理解|语法术语|语法题|语法/g, '前线高频用法')
    .replace(/教材用英式拼写/g, '采用英式地道拼写')
    .replace(/人教版|外研版|译林版|教材/g, '标准通用')
    .replace(/课本金句/g, '王牌金句')
    .replace(/期末考试|期末考|期末/g, '赛季终局')
    .replace(/通过考试/g, '成功通关')
    .replace(/考试/g, '终局挑战')
    .replace(/考点/g, '要点')
    .replace(/错题/g, '脱靶记录')
    .replace(/复习/g, '战前巩固')
    .replace(/预习/g, '前哨侦察')
    .replace(/北京海淀区/g, '北京')
    .replace(/pass the exam/gi, 'clear the mission')
    .replace(/fail the exam/gi, 'miss the mission')
    .replace(/final exams?/gi, 'final mission')
    .replace(/\bexams?\b/gi, 'mission');
}

function formatChildExample(text?: string): string {
  if (!text) return '';
  return text
    .replace(/\bfinal exams?\b/gi, 'final mission')
    .replace(/\bthe exams?\b/gi, 'the mission')
    .replace(/\bexams?\b/gi, 'missions');
}

export function VocabArmory({
  state,
  initialMode = 'browse',
  initialOpsMode = 'radio',
  initialSector = 'U1',
  onOpenGrammarWorkshop,
  onRecordAnswer,
}: VocabArmoryProps) {
  const accountId = getActiveAccountId() || 'default';
  const [sectorFilter, setSectorFilter] = useState<SectorId | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unspelled' | 'weak'>('all');
  const [query, setQuery] = useState('');

  const handleJumpToGrammarWorkshop = () => {
    SFX.click();
    stopSpeech();
    if (onOpenGrammarWorkshop) {
      onOpenGrammarWorkshop();
      return;
    }
    const navBtn =
      (document.getElementById('nav-grammar') as HTMLButtonElement | null) ||
      (document.getElementById('mob-nav-grammar') as HTMLButtonElement | null);
    navBtn?.click();
  };

  const renderGrammarConsolidationBanner = (bannerId: string) => (
    <div
      id={bannerId}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
        padding: '10px 13px',
        marginBottom: 14,
        borderRadius: 10,
        background: '#101622',
        border: '1px solid rgba(226, 184, 107, 0.28)',
        borderLeft: '3px solid #E2B86B',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 240px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            fontWeight: 800,
            color: '#F4F6FA',
          }}
        >
          <IconBook size={14} color="#E2B86B" />
          <span>20 阶「语法构装」新版工坊已上线</span>
        </div>
        <div style={{ fontSize: 12.2, color: '#9AA6B8', lineHeight: 1.45 }}>
          升级支持 3 秒积木公式、动态词块拼句、两步互动病句手术与个人王牌句型本（当前经典特训仍可正常练习）。
        </div>
      </div>
      <button
        type="button"
        className="btn btn-outline-gold btn-sm"
        style={{ minHeight: 34, padding: '5px 11px', fontSize: 12.2, whiteSpace: 'nowrap', flexShrink: 0 }}
        onClick={handleJumpToGrammarWorkshop}
      >
        <span>前往语法构装</span>
        <IconChevronRight size={13} />
      </button>
    </div>
  );

  // 5 Interactive Hands-On Drill Modes + Fused Special Ops!
  const [drillMode, setDrillMode] = useState<'browse' | 'spelling' | 'listening' | 'morph' | 'sniper' | 'ops'>(
    initialMode
  );
  const [dictationTier, setDictationTier] = useState<1 | 2 | 3>(2);
  const [drillQueue, setDrillQueue] = useState<VocabWord[]>([]);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillInput, setDrillInput] = useState('');
  const [drillTiles, setDrillTiles] = useState<{ char: string; used: boolean }[]>([]);
  const [drillResult, setDrillResult] = useState<{ correct: boolean; answer: string; chosenId?: string } | null>(null);
  const [healFixMode, setHealFixMode] = useState(false);
  const [healRetryNote, setHealRetryNote] = useState('');
  const [drillOptions, setDrillOptions] = useState<VocabWord[]>([]);
  const [drillScore, setDrillScore] = useState(0);

  // Hands-on Grammar Morph & Error Sniper states
  const [morphQueue, setMorphQueue] = useState<GrammarMorphTask[]>([]);
  const [sniperQueue, setSniperQueue] = useState<ErrorSniperTask[]>([]);
  const [sniperPicked, setSniperPicked] = useState<number | null>(null);

  useEffect(() => () => stopSpeech(), []);

  const filteredWords = useMemo(() => {
    return VOCAB_LIST.filter((w) => {
      if (sectorFilter !== 'ALL' && w.sector !== sectorFilter) return false;
      const rec = state.vocabMastery[w.id];
      if (statusFilter === 'unspelled' && rec && rec.spellingHits > 0) return false;
      if (statusFilter === 'weak' && (!rec || rec.spellingMisses + rec.recognitionMisses === 0)) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (!w.word.toLowerCase().includes(q) && !w.zh.includes(q)) return false;
      }
      return true;
    });
  }, [sectorFilter, statusFilter, query, state.vocabMastery]);

  const totalSpelled = Object.values(state.vocabMastery).filter((m) => m.spellingHits > 0).length;
  const totalRecognized = Object.values(state.vocabMastery).filter(
    (m) => m.recognitionHits > 0 || m.spellingHits > 0
  ).length;

  const makeTilesForWord = (word: string) => {
    const extras = 'aeiourstnlc';
    const raw = [
      ...word.toLowerCase().split(''),
      extras[Math.floor(Math.random() * extras.length)],
      extras[Math.floor(Math.random() * extras.length)],
    ];
    return fisherYates(raw).map((char) => ({ char, used: false }));
  };

  const buildSmartListeningOptions = (target: VocabWord): VocabWord[] => {
    const sectorPool = VOCAB_LIST.filter((w) => w.sector === target.sector);
    const distractors = pickSmartVocabDistractors(
      target,
      sectorPool.length >= 6 ? sectorPool : VOCAB_LIST,
      3,
      { modality: 'audio_only', fallbackPool: VOCAB_LIST }
    );
    const raw = [target, ...distractors];
    const sh = shuffleOptionsBalanced(
      raw.map((w) => w.id),
      0,
      `armory-audio:${target.id}`
    );
    return sh.originalOptionOrder.map((origIdx) => raw[origIdx] || target);
  };

  const startBlitz = (mode: 'spelling' | 'listening', tier: 1 | 2 | 3 = dictationTier) => {
    SFX.click();
    const list = pickSmartVocab(state, sectorFilter, 8);
    if (list.length === 0) return;
    setDictationTier(tier);
    setDrillQueue(list);
    setDrillIdx(0);
    setDrillInput('');
    setDrillTiles(makeTilesForWord(list[0].word));
    setDrillResult(null);
    setHealFixMode(false);
    setHealRetryNote('');
    setDrillScore(0);
    setDrillMode(mode);

    if (mode === 'listening') {
      setDrillOptions(buildSmartListeningOptions(list[0]));
    }
    speakEnglish(list[0].word, state.speechRate);
  };

  const startGrammarMorph = () => {
    SFX.click();
    const pool =
      sectorFilter === 'ALL'
        ? GRAMMAR_MORPH_TASKS
        : GRAMMAR_MORPH_TASKS.filter((t) => t.sector === sectorFilter || t.sector === 'G7');
    const picked = fisherYates(pool.length >= 4 ? pool : GRAMMAR_MORPH_TASKS).slice(0, 6);
    setMorphQueue(picked);
    setDrillIdx(0);
    setDrillInput('');
    setDrillResult(null);
    setHealFixMode(false);
    setHealRetryNote('');
    setDrillScore(0);
    setDrillMode('morph');
  };

  const startErrorSniper = () => {
    SFX.click();
    const picked = fisherYates(ERROR_SNIPER_TASKS).slice(0, 6);
    setSniperQueue(picked);
    setDrillIdx(0);
    setSniperPicked(null);
    setDrillScore(0);
    setDrillMode('sniper');
  };

  const currentDrill = drillQueue[drillIdx];
  const currentMorph = morphQueue[drillIdx];
  const currentSniper = sniperQueue[drillIdx];

  const submitSpelling = () => {
    if (!currentDrill || !drillInput.trim()) return;
    const correct = drillInput.trim().toLowerCase() === currentDrill.word.toLowerCase();

    if (healFixMode) {
      if (correct) {
        SFX.heal();
        setHealFixMode(false);
        setHealRetryNote('');
        setDrillResult({ correct: true, answer: currentDrill.word });
      } else {
        SFX.damage();
        setHealRetryNote(`刚才输入「${drillInput.trim()}」还差一点，对照上方字母格再手敲一遍「${currentDrill.word}」！`);
        setDrillInput('');
        setDrillTiles(makeTilesForWord(currentDrill.word));
      }
      return;
    }

    if (drillResult) return;

    if (correct) {
      SFX.hit(drillScore + 1);
      setDrillScore((s) => s + 1);
      setDrillResult({ correct: true, answer: currentDrill.word });
      recordConceptTransferPass(accountId, {
        conceptId: currentDrill.id,
        conceptType: 'vocab',
        modalityOrFormat: 'zh2en',
        fingerprint: `armory-spell:${currentDrill.id}:t${dictationTier}`,
      });
      onRecordAnswer({
        dimension: 'vocab',
        correct: true,
        vocabId: currentDrill.id,
        vocabMode: 'spelling',
        coinsBonus: dictationTier === 3 ? 850 : dictationTier === 2 ? 600 : 450,
      });
    } else {
      SFX.damage();
      // Force active correction retrieval: type it correctly once to seal memory!
      setHealFixMode(true);
      setHealRetryNote('');
      setDrillInput('');
      setDrillTiles(makeTilesForWord(currentDrill.word));
      speakEnglish(currentDrill.word, 0.75);
      onRecordAnswer({
        dimension: 'vocab',
        correct: false,
        vocabId: currentDrill.id,
        vocabMode: 'spelling',
        wrongBounty: {
          sourceType: 'vocab',
          sector: currentDrill.sector,
          prompt: `密锁解码：${currentDrill.zh} (${currentDrill.exampleBlank})`,
          correctAnswer: currentDrill.word,
          userAnswer: drillInput.trim(),
          ruleOrTip: currentDrill.tip,
          rewardCoins: 2200,
          wordId: currentDrill.id,
          modality: 'zh2en',
        },
      });
    }
  };

  const submitMorph = () => {
    if (!currentMorph || !drillInput.trim()) return;
    const correct = drillInput.trim().toLowerCase() === currentMorph.answer.toLowerCase();

    if (healFixMode) {
      if (correct) {
        SFX.heal();
        setHealFixMode(false);
        setHealRetryNote('');
        setDrillResult({ correct: true, answer: currentMorph.answer });
      } else {
        SFX.damage();
        setHealRetryNote(`刚才输入「${drillInput.trim()}」仍有偏差，请完整敲出「${currentMorph.answer}」！`);
        setDrillInput('');
      }
      return;
    }

    if (drillResult) return;
    if (correct) {
      SFX.hit(drillScore + 1);
      setDrillScore((s) => s + 1);
      setDrillResult({ correct: true, answer: currentMorph.answer });
      recordConceptTransferPass(accountId, {
        conceptId: currentMorph.id,
        conceptType: 'grammar',
        modalityOrFormat: 'morph_typed',
        fingerprint: `armory-morph:${currentMorph.id}`,
      });
      onRecordAnswer({ dimension: 'grammar', correct: true, coinsBonus: 700 });
    } else {
      SFX.damage();
      setHealFixMode(true);
      setHealRetryNote('');
      setDrillInput('');
      onRecordAnswer({
        dimension: 'grammar',
        correct: false,
        wrongBounty: {
          sourceType: 'grammar',
          sector: currentMorph.sector,
          prompt: `战术构装变形：${currentMorph.sentence}`,
          correctAnswer: currentMorph.answer,
          userAnswer: drillInput.trim(),
          ruleOrTip: currentMorph.formula,
          rewardCoins: 2400,
          moduleId: resolveModuleIdForUnit(currentMorph.sector),
        },
      });
    }
  };

  const submitSniper = (tokenIdx: number) => {
    if (!currentSniper || sniperPicked !== null) return;
    setSniperPicked(tokenIdx);
    const correct = tokenIdx === currentSniper.bugIndex;
    if (correct) {
      SFX.hit(drillScore + 2);
      setDrillScore((s) => s + 1);
      recordConceptTransferPass(accountId, {
        conceptId: currentSniper.id,
        conceptType: 'grammar',
        modalityOrFormat: 'error_spot',
        fingerprint: `armory-sniper:${currentSniper.id}`,
      });
    } else {
      SFX.ricochet();
    }
    onRecordAnswer({
      dimension: 'grammar',
      correct,
      coinsBonus: correct ? 650 : 0,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'grammar',
            sector: currentSniper.sector,
            prompt: `信号排雷：${currentSniper.tokens.join(' ')}`,
            correctAnswer: `${currentSniper.tokens[currentSniper.bugIndex]} (${currentSniper.fixWord})`,
            userAnswer: currentSniper.tokens[tokenIdx],
            ruleOrTip: currentSniper.formula,
            rewardCoins: 2400,
            moduleId: resolveModuleIdForUnit(currentSniper.sector),
            formatMode: 'error_spot',
          },
    });
  };

  const submitListening = (choice: VocabWord) => {
    if (!currentDrill || drillResult) return;
    const correct = choice.id === currentDrill.id;
    setDrillResult({
      correct,
      answer: `${currentDrill.word} (${currentDrill.zh})`,
      chosenId: choice.id,
    });
    if (correct) {
      SFX.hit(drillScore + 1);
      setDrillScore((s) => s + 1);
      recordConceptTransferPass(accountId, {
        conceptId: currentDrill.id,
        conceptType: 'vocab',
        modalityOrFormat: 'audio_only',
        fingerprint: `armory-audio:${currentDrill.id}`,
      });
    } else {
      SFX.damage();
      speakEnglish(currentDrill.word, 0.75);
    }
    onRecordAnswer({
      dimension: 'vocab',
      correct,
      vocabId: currentDrill.id,
      vocabMode: 'recognition',
      coinsBonus: correct ? 300 : 0,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'vocab',
            sector: currentDrill.sector,
            prompt: `声纹盲听狙击：${currentDrill.zh}`,
            correctAnswer: currentDrill.word,
            userAnswer: choice.word,
            ruleOrTip: currentDrill.tip,
            options: drillOptions.map((o) => o.word),
            rewardCoins: 1800,
            wordId: currentDrill.id,
            modality: 'audio_only',
          },
    });
  };

  const nextDrillItem = () => {
    SFX.click();
    stopSpeech();
    if (drillMode === 'morph') {
      if (drillIdx + 1 < morphQueue.length) {
        setDrillIdx(drillIdx + 1);
        setDrillInput('');
        setDrillResult(null);
        setHealFixMode(false);
        setHealRetryNote('');
      } else {
        SFX.extractSuccess();
        setDrillMode('browse');
      }
      return;
    }
    if (drillMode === 'sniper') {
      if (drillIdx + 1 < sniperQueue.length) {
        setDrillIdx(drillIdx + 1);
        setSniperPicked(null);
      } else {
        SFX.extractSuccess();
        setDrillMode('browse');
      }
      return;
    }
    if (drillIdx + 1 < drillQueue.length) {
      const nextW = drillQueue[drillIdx + 1];
      setDrillIdx(drillIdx + 1);
      setDrillInput('');
      setDrillTiles(makeTilesForWord(nextW.word));
      setDrillResult(null);
      setHealFixMode(false);
      setHealRetryNote('');
      if (drillMode === 'listening') {
        setDrillOptions(buildSmartListeningOptions(nextW));
      }
      speakEnglish(nextW.word, state.speechRate);
    } else {
      SFX.extractSuccess();
      setDrillMode('browse');
    }
  };

  // Desktop Space / Enter support to advance after reading feedback (never fires while typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if ((drillMode === 'listening' || drillMode === 'spelling' || drillMode === 'morph') && drillResult) {
        e.preventDefault();
        nextDrillItem();
      } else if (drillMode === 'sniper' && sniperPicked !== null) {
        e.preventDefault();
        nextDrillItem();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // ==================== DRILL VIEW: GRAMMAR MORPH FORGE ====================
  if (drillMode === 'morph' && currentMorph) {
    return (
      <div className="panel" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="section-header">
          <div>
            <span className="tag tag-emerald">
              战术构装变形锻造 ({drillIdx + 1}/{morphQueue.length}) · {currentMorph.tag}
            </span>
            <h2 style={{ fontSize: 22, marginTop: 6 }}>亲手敲出括号内暗号的正确战术形态（+700 币/发）</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDrillMode('browse')}>
            返回军械库
          </button>
        </div>

        {renderGrammarConsolidationBanner('vocab-morph-grammar-notice')}

        <div className="panel-inset" style={{ fontSize: 18, fontWeight: 700, padding: '22px 18px', marginBottom: 14 }}>
          {currentMorph.sentence}
        </div>

        <div style={{ display: 'flex', gap: 10, maxWidth: 460, margin: '0 auto 14px' }}>
          <input
            type="text"
            className="tactical-input"
            placeholder={
              healFixMode
                ? `亲手敲出正确变形「${currentMorph.answer}」修复记忆...`
                : `把 (${currentMorph.baseWord}) 变形成正确形式并按回车...`
            }
            value={drillInput}
            disabled={!!drillResult}
            onChange={(e) => {
              SFX.keyTap();
              setDrillInput(e.target.value);
              if (healRetryNote) setHealRetryNote('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (drillResult) nextDrillItem();
                else submitMorph();
              }
            }}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {!drillResult && (
            <button type="button" className={`btn ${healFixMode ? 'btn-emerald' : 'btn-primary'}`} onClick={submitMorph}>
              {healFixMode ? '手敲修复' : '校准'}
            </button>
          )}
        </div>

        {healFixMode && (
          <div className="killcam-box miss">
            <div style={{ fontWeight: 700 }}>
              密钥偏差 · 战术校准：正确变形为 <span style={{ color: 'var(--accent-emerald)' }}>{currentMorph.answer}</span> —— 亲手完整敲对一遍即完成校准！
            </div>
            {healRetryNote && (
              <div style={{ fontSize: 12.5, color: '#fde68a', marginTop: 4 }}>{healRetryNote}</div>
            )}
            <div className="formula-pill">{currentMorph.formula}</div>
          </div>
        )}

        {drillResult && (
          <div className="killcam-box">
            <div style={{ fontWeight: 700 }}>
              变形精准命中！答案：{currentMorph.answer}（+700 星盾币）
            </div>
            <div className="formula-pill">{currentMorph.formula}</div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={nextDrillItem}>
              {drillIdx + 1 < morphQueue.length ? '校准完成 · 锁定下一目标 →' : `完成锻造（首次命中 ${drillScore}/${morphQueue.length}）`}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== DRILL VIEW: SIGNAL ERROR SNIPER ====================
  if (drillMode === 'sniper' && currentSniper) {
    const isHit = sniperPicked === currentSniper.bugIndex;
    return (
      <div className="panel" style={{ maxWidth: 780, margin: '0 auto' }}>
        <div className="section-header">
          <div>
            <span className="tag tag-crimson">
              信号排雷狙击 ({drillIdx + 1}/{sniperQueue.length}) · {currentSniper.tag}
            </span>
            <h2 style={{ fontSize: 22, marginTop: 6 }}>直接点击下面情报里藏着的“异常信号词”引爆排雷！</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDrillMode('browse')}>
            返回军械库
          </button>
        </div>

        {renderGrammarConsolidationBanner('vocab-sniper-grammar-notice')}

        <div
          className="panel-inset"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', padding: '26px 18px', marginBottom: 14 }}
        >
          {currentSniper.tokens.map((tok, idx) => {
            const isBug = idx === currentSniper.bugIndex;
            let btnCls = 'btn btn-secondary';
            if (sniperPicked !== null) {
              if (isBug) btnCls = 'btn btn-emerald';
              else if (idx === sniperPicked) btnCls = 'btn btn-danger';
            }
            return (
              <button
                key={`${tok}-${idx}`}
                type="button"
                className={btnCls}
                style={{ fontSize: 17, padding: '10px 16px' }}
                disabled={sniperPicked !== null}
                onClick={() => submitSniper(idx)}
              >
                {tok}
              </button>
            );
          })}
        </div>

        {sniperPicked !== null && (
          <div className={`killcam-box ${isHit ? '' : 'miss'}`}>
            <div style={{ fontWeight: 700 }}>
              {isHit
                ? `地雷引爆成功！+650 星盾币 —— 「${currentSniper.tokens[currentSniper.bugIndex]}」→ ${currentSniper.fixWord}`
                : `弹道偏差 · 战术校准：真正地雷是「${currentSniper.tokens[currentSniper.bugIndex]}」→ ${currentSniper.fixWord}`}
            </div>
            <div className="formula-pill">{currentSniper.formula}</div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={nextDrillItem}>
              {isHit
                ? drillIdx + 1 < sniperQueue.length
                  ? '排雷下一句 →'
                  : `排雷完成（命中 ${drillScore}/${sniperQueue.length}）`
                : drillIdx + 1 < sniperQueue.length
                  ? '校准完成 · 锁定下一目标 →'
                  : `校准完成 · 结束排雷（命中 ${drillScore}/${sniperQueue.length}）`}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== DRILL VIEW: 3-TIER SPELLING / LISTENING ====================
  if ((drillMode === 'spelling' || drillMode === 'listening') && currentDrill) {
    return (
      <div className="panel" style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="section-header">
          <div>
            <span className="tag tag-amber">
              {drillMode === 'spelling'
                ? `Lv.${dictationTier} 密锁手打校准`
                : '声纹盲听狙击'}{' '}
              ({drillIdx + 1}/{drillQueue.length})
            </span>
            <h2 style={{ fontSize: 22, marginTop: 6 }}>
              {drillMode === 'spelling'
                ? dictationTier === 3
                  ? '纯听声纹 + 中文零提示全盲解码（+850 币/组！）'
                  : dictationTier === 2
                    ? '半盲手打解码（仅给首字母与字长，+600 币/组）'
                    : '音节字母块锻造拼装（+450 币/组）'
                : '纯声纹锁定目标信号，命中即爆币'}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              stopSpeech();
              setDrillMode('browse');
            }}
          >
            返回密钥库
          </button>
        </div>

        {drillMode === 'spelling' && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
            {([1, 2, 3] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`btn btn-sm ${dictationTier === t ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setDictationTier(t)}
              >
                {t === 1 ? 'Lv.1 字母块锻造' : t === 2 ? 'Lv.2 半盲手打' : 'Lv.3 终极全盲解码'}
              </button>
            ))}
          </div>
        )}

        <div className="panel-inset" style={{ textAlign: 'center', padding: '22px 18px', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 14 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => speakEnglish(currentDrill.word, state.speechRate)}
            >
              <Volume2 size={15} /> 标准声纹
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(currentDrill.word, 0.75)}
            >
              <Headphones size={15} /> 0.75× 慢速拆解
            </button>
          </div>

          {drillMode === 'spelling' ? (
            <>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#fff' }}>
                {currentDrill.zh}{' '}
                <span style={{ fontSize: 14, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
                  {currentDrill.pos} {dictationTier < 3 || healFixMode || drillResult ? currentDrill.ipa : ''}
                </span>
              </div>
              <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 14.5 }}>
                {formatChildExample(currentDrill.exampleBlank)}
              </div>
              {dictationTier === 2 && !healFixMode && (
                <div style={{ marginTop: 6, color: 'var(--accent-amber)', fontSize: 13, fontFamily: 'var(--font-mono)' }}>
                  首字母「{currentDrill.word[0]}」 · 共 {currentDrill.word.length} 位
                </div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 14.5, color: 'var(--text-secondary)' }}>
              点击上方播放无线电信号，锁定对应暗号（情报译文：{formatChildTip(currentDrill.exampleZh)}）
            </div>
          )}
        </div>

        {drillMode === 'spelling' ? (
          <div>
            {(dictationTier < 3 || healFixMode) && (
              <div className="spelling-slots" style={{ margin: '10px 0 14px' }}>
                {currentDrill.word.split('').map((ch, idx) => {
                  const typed = drillInput[idx] || '';
                  const hint = healFixMode ? ch : dictationTier === 2 && idx === 0 ? ch : '';
                  return (
                    <div
                      key={idx}
                      className={`letter-slot ${typed ? 'filled' : ''}`}
                      style={{ opacity: !typed && healFixMode ? 0.55 : 1 }}
                    >
                      {typed || hint}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, maxWidth: 480, margin: '0 auto' }}>
              <input
                type="text"
                className="tactical-input"
                placeholder={
                  healFixMode
                    ? `请亲手完整敲对「${currentDrill.word}」完成肌肉记忆纠正...`
                    : '亲手拼写完整英文暗号后按回车...'
                }
                value={drillInput}
                disabled={!!drillResult}
                onChange={(e) => {
                  SFX.keyTap();
                  setDrillInput(e.target.value);
                  if (healRetryNote) setHealRetryNote('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (drillResult) nextDrillItem();
                    else submitSpelling();
                  }
                }}
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
              />
              {!drillResult && (
                <button
                  type="button"
                  className={`btn ${healFixMode ? 'btn-emerald' : 'btn-primary'}`}
                  onClick={submitSpelling}
                >
                  {healFixMode ? '完成纠正' : '解锁'}
                </button>
              )}
            </div>

            {dictationTier === 1 && !drillResult && (
              <div className="letter-bank">
                {drillTiles.map((tile, idx) => (
                  <button
                    key={`${tile.char}-${idx}`}
                    type="button"
                    className="letter-tile"
                    disabled={tile.used}
                    onClick={() => {
                      SFX.keyTap();
                      setDrillInput((prev) => prev + tile.char);
                      setDrillTiles((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, used: true } : t))
                      );
                    }}
                  >
                    {tile.char}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="option-grid">
            {drillOptions.map((opt, idx) => {
              const isAns = opt.id === currentDrill.id;
              const isWrongPicked = Boolean(drillResult && !drillResult.correct && drillResult.chosenId === opt.id);
              let cls = 'v13-option-btn option-btn';
              if (drillResult && isAns) cls += ' correct';
              else if (isWrongPicked) cls += ' wrong';
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={cls}
                  disabled={!!drillResult}
                  onClick={() => submitListening(opt)}
                >
                  <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{opt.word}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{opt.zh}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {healFixMode && (
          <div className="killcam-box miss">
            <div style={{ fontWeight: 700 }}>
              密钥偏差 · 音节校准：正确密钥为 <span style={{ color: 'var(--accent-emerald)' }}>{currentDrill.word}</span>{' '}
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#7dd3fc' }}>{currentDrill.ipa}</span>（{currentDrill.zh}）—— 完整手打 1 遍即完成肌肉记忆校准！
            </div>
            {healRetryNote && (
              <div style={{ fontSize: 12.5, color: '#fde68a', marginTop: 4 }}>{healRetryNote}</div>
            )}
            <div className="formula-pill">速记暗号：{formatChildTip(currentDrill.tip)}</div>
          </div>
        )}

        {drillResult && (
          <div className={`killcam-box ${drillResult.correct ? '' : 'miss'}`}>
            <div style={{ fontWeight: 700 }}>
              {drillResult.correct
                ? `密钥解锁成功！(${currentDrill.word} ${currentDrill.ipa})`
                : `弹道偏差 · 战术校准 · 正确暗号：${currentDrill.word} ${currentDrill.ipa} (${currentDrill.zh})`}
            </div>
            <div style={{ fontSize: 13.5, marginTop: 4, color: 'var(--text-secondary)' }}>
              实战句：{formatChildExample(currentDrill.example)}
            </div>
            <div className="formula-pill">战术速记：{formatChildTip(currentDrill.tip)}</div>
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {!drillResult.correct && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentDrill.word, 0.75)}
                >
                  <Volume2 size={14} /> 0.75× 慢速重听
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={nextDrillItem}>
                {drillResult.correct
                  ? drillIdx + 1 < drillQueue.length
                    ? '下一个目标 →'
                    : `完成本轮刷金（首次全对 ${drillScore}/${drillQueue.length}）`
                  : drillIdx + 1 < drillQueue.length
                    ? '校准完成 · 锁定下一目标 →'
                    : `校准完成 · 结束本轮（命中 ${drillScore}/${drillQueue.length}）`}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (drillMode === 'ops') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span className="tag tag-cyan">特种情报订单 · 无线电截听 × 空投派单 × 芯片修复 × 档案审讯</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              SFX.click();
              setDrillMode('browse');
            }}
          >
            ← 返回军械密钥 & 战术特训场
          </button>
        </div>
        <HaidianOpsLab
          state={state}
          initialMode={initialOpsMode}
          initialSector={sectorFilter === 'ALL' ? initialSector : sectorFilter}
          onOpenGrammarWorkshop={onOpenGrammarWorkshop}
          onRecordAnswer={onRecordAnswer}
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel" style={{ padding: '18px 20px' }}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div>
            <span
              className="tag"
              style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                color: '#9AA6B8',
              }}
            >
              HANDS-ON TACTICAL RANGE · 3阶密锁解码 × 构装锻造 × 无线电截听
            </span>
            <h1 style={{ fontSize: 22, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8, color: '#F4F6FA' }}>
              <BookOpen size={20} color="var(--v13-gold, #E2B86B)" /> 军械密钥 & 特种情报靶场
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="btn-open-special-ops"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                SFX.radioBeep();
                setDrillMode('ops');
              }}
            >
              <Radio size={15} /> 无线电截听 & 情报订单
            </button>
            <button id="btn-vocab-spelling-blitz" type="button" className="btn btn-secondary btn-sm" onClick={() => startBlitz('spelling', 2)}>
              <Keyboard size={15} /> 3阶密锁解码 (8组)
            </button>
            <button id="btn-grammar-morph" type="button" className="btn btn-secondary btn-sm" onClick={startGrammarMorph}>
              <Wrench size={15} /> 战术构装锻造 (6组)
            </button>
            <button id="btn-grammar-sniper" type="button" className="btn btn-secondary btn-sm" onClick={startErrorSniper}>
              <Bug size={15} /> 信号排雷狙击 (6组)
            </button>
            <button id="btn-vocab-listening-blitz" type="button" className="btn btn-secondary btn-sm" onClick={() => startBlitz('listening', 1)}>
              <Headphones size={15} /> 声纹盲听 (8组)
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ marginTop: 10 }}>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>全战区信号密钥总数</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: '#F4F6FA' }}>
              {VOCAB_LIST.length} 把
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已侦察识别</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: '#F4F6FA' }}>
              {totalRecognized} / {VOCAB_LIST.length}
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已满级实拼校准</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: '#E2B86B' }}>
              {totalSpelled} / {VOCAB_LIST.length}
            </div>
          </div>
        </div>
      </div>

      {/* Flat v13 Single-Row Horizontal Sector Strip + Clean Filter Bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="v13-sector-strip">
          <button
            type="button"
            className={`v13-sector-chip ${sectorFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setSectorFilter('ALL')}
          >
            全部战区 ({VOCAB_LIST.length})
          </button>
          {SECTORS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`v13-sector-chip ${sectorFilter === s.id ? 'active' : ''}`}
              onClick={() => setSectorFilter(s.id)}
            >
              {s.unitLabel}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'unspelled' ? 'btn-outline-gold' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(statusFilter === 'unspelled' ? 'all' : 'unspelled')}
            >
              <Flame size={13} /> 仅看待解码校准
            </button>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'weak' ? 'btn-outline-gold' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(statusFilter === 'weak' ? 'all' : 'weak')}
            >
              脱靶目标优先
            </button>
          </div>
          <div style={{ position: 'relative', width: 210 }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              className="tactical-input"
              style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
              placeholder="搜暗号或释义..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Word Cards Grid */}
      <div className="grid-3">
        {filteredWords.map((w) => {
          const rec = state.vocabMastery[w.id];
          const spelled = (rec?.spellingHits || 0) > 0;
          const level = rec?.level || 0;
          return (
            <div key={w.id} className="panel" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 19, fontFamily: 'var(--font-hud)', color: '#fff' }}>{w.word}</strong>
                    <span className="tag" style={{ fontSize: 10.5 }}>
                      {w.sector}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-amber)' }}>
                    {w.ipa} · {w.pos}
                  </div>
                </div>
                <button
                  type="button"
                  className="hud-icon-btn"
                  onClick={() => speakEnglish(w.word, state.speechRate)}
                  title="播放声纹"
                >
                  <Volume2 size={15} />
                </button>
              </div>

              <div style={{ fontWeight: 700, fontSize: 15 }}>{w.zh}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {formatChildExample(w.example)}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: '#c9d6e4',
                  background: 'rgba(255,255,255,0.04)',
                  padding: '6px 9px',
                  borderRadius: 6,
                }}
              >
                {formatChildTip(w.tip)}
              </div>

              {w.intlUpgrade && (
                <div style={{ fontSize: 11.5, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} /> 王牌进阶替词：{w.intlUpgrade}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                <span className={`tag ${spelled ? 'tag-emerald' : 'tag-amber'}`}>
                  {spelled ? (
                    <>
                      <CheckCircle2 size={11} /> 已实拼 Lv.{level}
                    </>
                  ) : (
                    '待解码校准'
                  )}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(w.example, state.speechRate)}
                >
                  听例句
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
