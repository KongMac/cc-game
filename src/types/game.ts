export type SectorId = 'G7' | 'U1' | 'U2' | 'U3' | 'U4' | 'U5' | 'U6' | 'U7' | 'U8';

export type NavTab =
  | 'hub'
  | 'raid'
  | 'vocab'
  | 'grammar'
  | 'ops'
  | 'writing'
  | 'base'
  | 'bounty'
  | 'math'
  | 'parent';

export type LootRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type MaterialType = 'stone' | 'iron' | 'redstone' | 'lapis' | 'diamond' | 'netherite';

export type SkillDimension = 'listening' | 'vocab' | 'grammar' | 'cloze' | 'reading' | 'writing';

export interface SectorInfo {
  id: SectorId;
  code: string;
  unitLabel: string;
  titleEn: string;
  titleZh: string;
  tacticalName: string;
  gradeTag: '初一地基补漏' | '八上新版核心';
  grammarTopic: string;
  examWeight: '高危必考' | '核心提分' | '国际高衔接';
  difficulty: 1 | 2 | 3;
  description: string;
  writingTopic: string;
}

export interface VocabWord {
  id: string;
  sector: SectorId;
  word: string;
  ipa: string;
  pos: string;
  zh: string;
  example: string;
  exampleBlank: string;
  exampleZh: string;
  tip: string;
  isPhrase?: boolean;
  intlUpgrade?: string;
}

export interface GrammarQuestion {
  id: string;
  sector: SectorId;
  tag: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  formula: string;
  explanation: string;
  isG7Gap?: boolean;
}

export interface ClozeBlank {
  index: number;
  options: string[];
  answerIndex: number;
  clueText: string;
  explanation: string;
}

export interface ClozePassage {
  id: string;
  sector: SectorId;
  title: string;
  subtitle: string;
  difficulty: '基础补漏' | '期末标准' | '国际高中衔接';
  /** Passage using {{1}}, {{2}} placeholders matching blank index */
  template: string;
  blanks: ClozeBlank[];
}

export interface ReadingQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  evidenceSentenceIndex: number;
  explanation: string;
}

export interface ReadingPassage {
  id: string;
  sector: SectorId;
  title: string;
  genre: string;
  difficulty: '基础补漏' | '期末标准' | '国际高中衔接';
  sentences: string[];
  vocabGlossary: { word: string; zh: string }[];
  questions: ReadingQuestion[];
}

export interface SentencePuzzle {
  id: string;
  zhPrompt: string;
  chunks: string[];
  correctOrder: string[];
  grammarHint: string;
}

export interface GuidedSentenceBranch {
  id: string;
  label: string;
  en: string;
  upgradeLabel?: string;
  upgradedEn?: string;
}

export interface GuidedSentenceFrame {
  id: string;
  paragraph: 1 | 2 | 3;
  zhIntent: string;
  skeleton: string;
  branches: GuidedSentenceBranch[];
}

export interface WritingMission {
  id: string;
  sector: SectorId;
  title: string;
  examPromptZh: string;
  minWords: number;
  puzzles: SentencePuzzle[];
  blueprint: {
    openingStarter: string;
    openingHint: string;
    bodyStarter: string;
    bodyHint: string;
    closingStarter: string;
    closingHint: string;
  };
  phrasePills: { en: string; zh: string; category: '连接词' | '核心表达' | '高分加分' }[];
  targetKeywords: string[];
  intlUpgrades: { basic: string; upgraded: string; zh: string }[];
  modelEssay: string;
  /** Optional v19 guided 5-sentence zero-typing paragraph builder frames */
  guidedSentenceFrames?: GuidedSentenceFrame[];
}

export interface MathQuestion {
  id: string;
  chapter: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  formula: string;
  explanation: string;
}

export interface LootItem {
  id: string;
  name: string;
  enName: string;
  rarity: LootRarity;
  value: number;
  icon: string;
  lore: string;
  isMythicCollectible?: boolean;
}

export interface BaseBuildingDef {
  id: string;
  name: string;
  enName: string;
  description: string;
  buffLabel: string;
  icon: string;
  color: string;
  maxLevel: number;
  baseCost: Partial<Record<MaterialType, number>>;
  coinCost: number;
}

export interface PlacedBuilding {
  tileIndex: number;
  buildingId: string;
  level: number;
}

export interface GearDef {
  id: string;
  slot: 'weapon' | 'armor' | 'gadget';
  name: string;
  rarity: LootRarity;
  description: string;
  hpBonus: number;
  scannerBonus: number;
  lootLuckBonus: number;
  coinBonusPct: number;
  safeBoxBonus: number;
  recipe: Partial<Record<MaterialType, number>>;
  coinCost: number;
}

export type VocabModality =
  | 'en2zh'
  | 'zh2en'
  | 'audio_only'
  | 'context_cloze'
  | 'morph_form'
  | 'usage_judge';

export type TransferMasteryTier = 'unseen' | 'exposed' | 'transfer_verified' | 'mastered';

export type GrammarFormatMode = 'fill_blank' | 'mini_dialogue' | 'polarity_flip' | 'error_spot';

export interface VocabMasteryRecord {
  wordId: string;
  recognitionHits: number;
  recognitionMisses: number;
  spellingHits: number;
  spellingMisses: number;
  level: number; // 0-5
  nextReviewAt: number;
  lastPracticedAt: number;
  /** Distinct transfer modalities passed on first try (proves cross-modal mastery) */
  modalitiesPassed?: VocabModality[];
  /** Distinct YYYY-MM-DD calendar days passed (proves spaced retention) */
  distinctDaysPassed?: string[];
  /** Most recent modality attempted so the engine rotates formats cleanly */
  lastModality?: VocabModality;
  /** Count of missed concepts later recovered on a fresh isomorphic variant */
  isomorphicRetestPassed?: number;
}

export interface WrongBounty {
  id: string;
  sourceType: 'listening' | 'vocab' | 'grammar' | 'cloze' | 'reading';
  sector: SectorId;
  prompt: string;
  correctAnswer: string;
  userAnswer: string;
  ruleOrTip: string;
  options?: string[];
  createdAt: number;
  defeated: boolean;
  rewardCoins: number;
  /** Optional parametric grammar concept linkage for isomorphic re-testing */
  moduleId?: string;
  ruleId?: string;
  lexicalKey?: string;
  formatMode?: GrammarFormatMode;
  /** Optional vocab linkage for cross-modal isomorphic re-testing */
  wordId?: string;
  modality?: VocabModality;
}

export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  activeSeconds: number;
  raidsCompleted: number;
  vocabPracticed: number;
  grammarAnswered: number;
  writingCompleted: number;
  isWeekend: boolean;
  phasesDone: {
    vocab: boolean;
    grammar: boolean;
    intel: boolean;
    writing: boolean;
  };
}

export interface DimensionStats {
  correct: number;
  total: number;
}

export interface AiSettings {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export type WeaponSkinId = 'default' | 'silver' | 'purple' | 'gold' | 'red';

export type StageIndex = 1 | 2 | 3 | 4 | 5;

export interface StageProgressRecord {
  cleared: boolean;
  bestAccuracy: number;
  bestScore: number;
  bossDefeated: boolean;
  rewardClaimed: boolean;
  updatedAt: number;
}

export interface MissionHistoryItem {
  id: string;
  date: string;
  sector: SectorId;
  stage?: StageIndex;
  mode: string;
  score: number;
  accuracy: number;
  kills: number;
  bossCleared?: boolean;
  coins: number;
}

export interface PlayerState {
  callsign: string;
  rankIndex: number; // 0..6
  rankStars: number;
  xp: number;
  havocCoins: number;
  materials: Record<MaterialType, number>;
  baseGrid: PlacedBuilding[];
  unlockedGear: string[];
  equippedGear: {
    weapon: string;
    armor: string;
    gadget: string;
  };
  unlockedSkins: WeaponSkinId[];
  equippedSkin: WeaponSkinId;
  weaponLevels: Record<string, number>;
  campaignStages: Record<string, StageProgressRecord>;
  rangeBestScore: number;
  missionHistory: MissionHistoryItem[];
  mythicStash: Record<string, number>; // lootId -> count
  vocabMastery: Record<string, VocabMasteryRecord>;
  sectorProgress: Record<
    SectorId,
    {
      raidsCleared: number;
      bestScore: number;
      writingCleared: boolean;
    }
  >;
  wrongBounties: WrongBounty[];
  dimensionStats: Record<SkillDimension, DimensionStats>;
  dailyLogs: Record<string, DailyStudyLog>;
  sprintStartDate: string; // YYYY-MM-DD
  examTargetDays: number;
  weekdayGoalMinutes: number;
  weekendGoalMinutes: number;
  soundEnabled: boolean;
  speechRate: number;
  parentPin: string;
  aiSettings: AiSettings;
  savedEssays: {
    id: string;
    sector: SectorId;
    title: string;
    text: string;
    score: number;
    createdAt: number;
  }[];
}

export interface SprintDayPlan {
  day: number;
  phase: '筑基清障期' | '核心突破期' | '读写提分期' | '全真冲刺期';
  primarySector: SectorId;
  reviewSector: SectorId;
  focusTitle: string;
  weekdayMission: string;
  weekendBonus: string;
}
