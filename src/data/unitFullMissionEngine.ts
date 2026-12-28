import { CLOZE_PASSAGES } from './cloze';
import { ALL_GRAMMAR_MODULES } from './grammarMasteryEngine';
import {
  getListeningComprehensivePool,
  type ListeningStageBand,
} from './listeningSpeakingExamBank';
import { READING_PASSAGES } from './reading';
import { getExpandedGrammarPoolForModule } from './realExamTwinBank';
import { SECTOR_MAP } from './sectors';
import { synthesizeParametricGrammarBatch } from '../engine/parametricGrammarEngine';
import type { SectorId } from '../types/game';
import {
  loadSeenQuestionIds,
  markQuestionsSeen,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  selectAntiMemorizeSession,
  shuffleOptionsBalanced,
  type ChoiceQuestionLike,
} from '../utils/antiMemorizeEngine';

// ============================================================================
// FULL-UNIT 100-POINT TACTICAL MISSION ENGINE (G7 + U1–U8, 9 UNITS)
// Exact Beijing Haidian Grade-8 Full-Paper Volume:
// - Phase 1 (listening): 6 × 3 pts = 18 pts
// - Phase 2 (grammar):  10 × 2 pts = 20 pts
// - Phase 3 (cloze):     8 × 2 pts = 16 pts
// - Phase 4 (reading):   8 × 3 pts = 24 pts (Passage A 4Q + Passage B 4Q)
// - Phase 5 (syntax):    4 × 3 pts = 12 pts
// - Phase 6 (writing):   5 × 2 pts = 10 pts
// Total: 41 scoring items = 100 points, 45-minute timer (2700s)
// ============================================================================

export type UnitMissionSectionKey =
  | 'listening'
  | 'grammar'
  | 'cloze'
  | 'reading'
  | 'syntax'
  | 'writing';

export interface UnitMissionQuestionItem {
  id: string;
  section: UnitMissionSectionKey;
  indexInPaper: number; // 1..41
  points: number; // 3 | 2
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  ruleHint?: string;
  audioTextEn?: string;
  audioTranscriptZh?: string;
  passageTitle?: string;
  passageBody?: string;
  /** Parent-only provenance tag — never display in child mission UI */
  sourceTag?: string;
}

export interface UnitMissionSectionSpec {
  key: UnitMissionSectionKey;
  titleChild: string;
  titleParent: string;
  maxScore: number;
  recommendedMinutes: number;
  items: UnitMissionQuestionItem[];
}

export interface UnitFullMissionPaper {
  paperId: string;
  sectorId: SectorId;
  unitTitle: string;
  codename: string;
  variantLabel: string;
  timeLimitSec: number;
  totalPoints: 100;
  sections: UnitMissionSectionSpec[];
}

export interface UnitMissionDraft {
  paper: UnitFullMissionPaper;
  answers: Record<string, number>;
  flaggedIds: string[];
  /** Tracks per-question listening plays during live attempt (max 2 plays, preserved across refresh) */
  audioPlayCounts?: Record<string, number>;
  currentSectionIdx: number;
  elapsedSec: number;
  savedAt: number;
}

export interface UnitMissionAttemptRecord {
  paperId: string;
  sectorId: SectorId;
  score: number;
  passed: boolean;
  passThreshold: number;
  sectionScores: Record<UnitMissionSectionKey, { earned: number; max: number }>;
  wrongCount: number;
  elapsedSec: number;
  timeLimitSec: number;
  timedOut?: boolean;
  completedAt: number;
}

export interface UnitMissionGradeResult {
  record: UnitMissionAttemptRecord;
  newlyCleared: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  gachaKeysAwarded: number;
  wrongItems: Array<{ item: UnitMissionQuestionItem; chosenIndex: number }>;
}

export interface UnitMissionSectorOverview {
  bestScore: number;
  attempts: number;
  passed: boolean;
  hasDraft: boolean;
  latest?: UnitMissionAttemptRecord;
}

export interface UnitMissionOverview {
  clearedUnits: number;
  totalUnits: number;
  bySector: Record<SectorId, UnitMissionSectorOverview>;
}

export const UNIT_MISSION_TIME_LIMIT_OPTIONS = [45, 60, 90] as const;
export type UnitMissionTimeLimitMin = (typeof UNIT_MISSION_TIME_LIMIT_OPTIONS)[number];
export const UNIT_MISSION_MAX_LISTENING_PLAYS = 2;

const DRAFT_STORAGE_PREFIX = 'apex_unit_mission_draft_v1_';
const RECORDS_STORAGE_PREFIX = 'apex_unit_mission_records_v1_';
const TIME_LIMIT_STORAGE_KEY = 'apex_unit_mission_time_min_v1';
const DEFAULT_UNIT_MISSION_TIME_MIN: UnitMissionTimeLimitMin = 60;
const ALL_SECTORS: SectorId[] = ['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];

function normalizeTimeLimitMin(min: number): UnitMissionTimeLimitMin {
  if (min === 45 || min === 60 || min === 90) return min;
  if (!Number.isFinite(min)) return DEFAULT_UNIT_MISSION_TIME_MIN;
  if (min <= 52) return 45;
  if (min <= 75) return 60;
  return 90;
}

export function loadUnitMissionTimeLimitMin(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_UNIT_MISSION_TIME_MIN;
    const raw = localStorage.getItem(TIME_LIMIT_STORAGE_KEY);
    if (!raw) return DEFAULT_UNIT_MISSION_TIME_MIN;
    return normalizeTimeLimitMin(Number(raw));
  } catch {
    return DEFAULT_UNIT_MISSION_TIME_MIN;
  }
}

export function saveUnitMissionTimeLimitMin(min: number): void {
  const safeMin = normalizeTimeLimitMin(min);
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TIME_LIMIT_STORAGE_KEY, String(safeMin));
  } catch {
    // Ignore storage quota / restricted-mode errors
  }
}

interface ClozeExtraSpec {
  continuation: string;
  blanks: [
    {
      index: 7;
      options: [string, string, string, string];
      answerIndex: number;
      explanation: string;
      ruleHint: string;
    },
    {
      index: 8;
      options: [string, string, string, string];
      answerIndex: number;
      explanation: string;
      ruleHint: string;
    },
  ];
}

interface ReadingExtraQ {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  ruleHint: string;
  sourceTag: string;
}

interface ReadingBPassageSpec {
  id: string;
  title: string;
  body: string;
  sourceTag: string;
  questions: [ReadingExtraQ, ReadingExtraQ, ReadingExtraQ, ReadingExtraQ];
}

interface SyntaxPassageSpec {
  id: string;
  title: string;
  body: string;
  sourceTag: string;
  questions: [ReadingExtraQ, ReadingExtraQ, ReadingExtraQ, ReadingExtraQ];
}

interface ListeningSupplementItem {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  ruleHint: string;
  audioTextEn: string;
  audioTranscriptZh: string;
  sourceTag: string;
}

// ============================================================================
// PHASE 3 EXTENSIONS: 2 SEAMLESS CONTINUATION BLANKS PER UNIT (6 → 8 BLANKS)
// ============================================================================

const CLOZE_EXTRAS: Record<SectorId, ClozeExtraSpec> = {
  G7: {
    continuation:
      ' Now he always checks his notes {{7}} going to sleep, and his teammates are {{8}} of his steady progress.',
    blanks: [
      {
        index: 7,
        options: ['before', 'after', 'without', 'until'],
        answerIndex: 0,
        ruleHint: '介词 before + doing sth. 表示“在睡前复盘笔记”。',
        explanation: '根据日常学习习惯，“在睡觉前检查笔记”用介词 before，后接动名词 going。',
      },
      {
        index: 8,
        options: ['proud', 'afraid', 'tired', 'bored'],
        answerIndex: 0,
        ruleHint: '固定搭配 be proud of 意为“为……感到骄傲”。',
        explanation: '前文讲他稳步逆袭，伙伴们自然为他的进步感到骄傲，be proud of 符合语境。',
      },
    ],
  },
  U1: {
    continuation:
      ' Before leaving, we wrote our wishes on a wooden card and hung it {{7}} an old tree. We all hope {{8}} back to that quiet town next autumn.',
    blanks: [
      {
        index: 7,
        options: ['in', 'on', 'under', 'from'],
        answerIndex: 1,
        ruleHint: '把卡片挂在树枝表面用介词 on（hang sth. on a tree）。',
        explanation: '将许愿木牌挂在古树上，强调附着于树枝，用介词 on。',
      },
      {
        index: 8,
        options: ['come', 'coming', 'to come', 'came'],
        answerIndex: 2,
        ruleHint: '固定句型 hope to do sth.（希望做某事），不能说 hope doing。',
        explanation: '动词 hope 后必须接动词不定式 to come，表示希望明年秋天再来。',
      },
    ],
  },
  U2: {
    continuation:
      ' After dinner, I offered {{7}} the dishes so Mom could take a good rest. Sharing small chores made our evening much {{8}} than usual.',
    blanks: [
      {
        index: 7,
        options: ['wash', 'washing', 'to wash', 'washed'],
        answerIndex: 2,
        ruleHint: '固定搭配 offer to do sth. 表示“主动提出做某事”。',
        explanation: 'offer 后接动词不定式 to wash，表示主动洗碗让妈妈好好休息。',
      },
      {
        index: 8,
        options: ['warm', 'warmer', 'warmest', 'warmly'],
        answerIndex: 1,
        ruleHint: 'much 修饰比较级，且句后有标志词 than usual！',
        explanation: 'make + 宾语 + 形容词比较级，搭配 much 和 than usual，必须选 warmer。',
      },
    ],
  },
  U3: {
    continuation:
      ' Whenever we have different ideas, we listen to each other {{7}} instead of arguing. That is {{8}} our partnership gets stronger every week.',
    blanks: [
      {
        index: 7,
        options: ['patient', 'patiently', 'more patient', 'patience'],
        answerIndex: 1,
        ruleHint: '修饰实义动词 listen 必须用副词 patiently！',
        explanation: '此处修饰动词 listen（耐心地倾听），应用形容词 patient 的副词形式 patiently。',
      },
      {
        index: 8,
        options: ['why', 'what', 'who', 'where'],
        answerIndex: 0,
        ruleHint: 'That is why + 结果句，表示“那就是为什么……”。',
        explanation: '前句讲耐心倾听的原因，本句引出默契增强的结果，用 That is why 引导表语从句。',
      },
    ],
  },
  U4: {
    continuation:
      ' Our school eco-club plans to build a small wildflower garden {{7}} bees can find clean food safely. Even a tiny action can make a big {{8}} to nature.',
    blanks: [
      {
        index: 7,
        options: ['so that', 'because of', 'as soon as', 'even though'],
        answerIndex: 0,
        ruleHint: 'so that 引导目的状语从句，意为“以便、为了”。',
        explanation: '修建野花园的目的是“为了让蜜蜂安全找到食物”，选目的连词 so that。',
      },
      {
        index: 8,
        options: ['mistake', 'difference', 'decision', 'promise'],
        answerIndex: 1,
        ruleHint: '高频固定短语 make a big difference to（对……产生重大影响）。',
        explanation: '句意为“哪怕小小举动也能对自然带来巨大改变”，固定搭配 make a big difference。',
      },
    ],
  },
  U5: {
    continuation:
      ' Next weekend, I am going to teach my little cousin how to make fruit salad by {{7}}. I believe she will be excited when she tastes her {{8}} handmade dish.',
    blanks: [
      {
        index: 7,
        options: ['herself', 'himself', 'myself', 'themselves'],
        answerIndex: 0,
        ruleHint: '后句主语是 she，反身代词 by herself 表示“靠她自己独立完成”。',
        explanation: '由后文 she 可知表妹为女性，by herself 意为“独立地、独自完成”。',
      },
      {
        index: 8,
        options: ['one', 'first', 'once', 'twice'],
        answerIndex: 1,
        ruleHint: '形容词性物主代词 her 后接序数词 first 表示“她的第一道手作菜”。',
        explanation: '表示“第一道亲手做的菜”需用序数词 first，前已有 her 无需再加 the。',
      },
    ],
  },
  U6: {
    continuation:
      ' Remember not to compare your first week {{7}} someone else’s fifth year. Focus on your own pace, and your hard work will surely {{8}} off.',
    blanks: [
      {
        index: 7,
        options: ['with', 'for', 'into', 'about'],
        answerIndex: 0,
        ruleHint: '固定搭配 compare A with B（把 A 与 B 相比）。',
        explanation: 'compare ... with ... 表示“把……和……作比较”，介词固定选 with。',
      },
      {
        index: 8,
        options: ['take', 'turn', 'pay', 'put'],
        answerIndex: 2,
        ruleHint: '高频短语 pay off 意为“得到回报、获得成功”。',
        explanation: '句意为“专注自己的节奏，努力一定会得到回报”，固定动词短语 pay off。',
      },
    ],
  },
  U7: {
    continuation:
      ' Therefore, smart tools work {{7}} when humans guide them with curiosity and kindness. In twenty years, lifelong learning will be {{8}} important than ever.',
    blanks: [
      {
        index: 7,
        options: ['good', 'better', 'best', 'well'],
        answerIndex: 2,
        ruleHint: 'work best 意为“发挥最佳效果”，副词最高级可省略 the。',
        explanation: '结合语境“当人类以好奇与善意引导智能工具时，它们发挥得最好”，选 best。',
      },
      {
        index: 8,
        options: ['much', 'more', 'most', 'very'],
        answerIndex: 1,
        ruleHint: '句尾出现标志词 than ever，多音节词 important 前必须用 more！',
        explanation: 'than ever（比以往任何时候都）触发比较级，多音节形容词前用 more important。',
      },
    ],
  },
  U8: {
    continuation:
      ' Also, never interrupt others {{7}} they are explaining an important thought. Respectful silence often speaks {{8}} than a hundred hurried words.',
    blanks: [
      {
        index: 7,
        options: ['while', 'unless', 'since', 'until'],
        answerIndex: 0,
        ruleHint: 'while 后常接进行时态（are explaining），表示“当……正在进行时”。',
        explanation: '“在别人正在解释重要想法时不要打断”，引导延续性进行动作选 while。',
      },
      {
        index: 8,
        options: ['loud', 'loudly', 'louder', 'loudest'],
        answerIndex: 2,
        ruleHint: '句中出现比较级标志 than，speak louder 意为“更有说服力/更响亮”。',
        explanation: '与后文 than a hundred hurried words 呼应，使用比较级 louder。',
      },
    ],
  },
};

// ============================================================================
// PHASE 4A SUPPLEMENT: 4TH QUESTION PER PASSAGE A (SO PASSAGE A = 4 QUESTIONS)
// ============================================================================

const READING_A_Q4: Record<SectorId, ReadingExtraQ> = {
  G7: {
    id: 'rd-g7-q4',
    prompt: 'What did Max do whenever he made a grammar mistake?',
    options: [
      'He wrote it on a card and reviewed it before dinner.',
      'He asked his friend to finish the homework for him.',
      'He skipped the whole unit and moved on.',
      'He deleted the sentence from his notebook.',
    ],
    answerIndex: 0,
    ruleHint: '回溯原文第 5 句，定位关键词 grammar mistake。',
    explanation: '原文第 5 句明确提到：Whenever he made a grammar mistake, he wrote it down on a red "Bounty Card" and reviewed it before dinner.',
    sourceTag: '海淀初一衔接细节定位型',
  },
  U1: {
    id: 'rd-u1-q4',
    prompt: 'What did Vincent do after taking the Moscow Metro on July 18?',
    options: [
      'He stayed in the hotel because he felt sick.',
      'He went to Red Square and sang happily with local students.',
      'He visited the Victory Museum a second time.',
      'He bought an accordion at the subway station.',
    ],
    answerIndex: 1,
    ruleHint: '定位 7 月 18 日最后一句 Later 之后的行动细节。',
    explanation: '原文最后一句指出，乘完地铁后他们去了红场，并与当地学生一起拉手风琴、开心唱歌。',
    sourceTag: '海淀八上 U1 细节顺承型',
  },
  U2: {
    id: 'rd-u2-q4',
    prompt: 'Why did Grandpa stand waiting at the village entrance despite the freezing wind?',
    options: [
      'To catch the last bus to the city.',
      'To welcome the family and help pull their heavy luggage.',
      'To buy red paper-cuts from a neighbor.',
      'To look for Wenwen’s cousins in the hills.',
    ],
    answerIndex: 1,
    ruleHint: '定位第 3 句中 to help pull 引导的目的状语。',
    explanation: '第 3 句写明爷爷冒着寒风在村口等候是为了迎接家人并帮忙拉沉重的行李。',
    sourceTag: '西城八上 U2 情感细节型',
  },
  U3: {
    id: 'rd-u3-q4',
    prompt: 'Where did Matt and Diana share their ideas about friendship?',
    options: [
      'In a printed city newspaper.',
      'On their school online forum.',
      'During a basketball match.',
      'Inside a history museum.',
    ],
    answerIndex: 1,
    ruleHint: '定位文章首句开头地点状语。',
    explanation: '首句明确交代讨论发生地点为 On our school online forum（校园在线论坛）。',
    sourceTag: '海淀八上 U3 首句定位型',
  },
  U4: {
    id: 'rd-u4-q4',
    prompt: 'Besides being pandas’ main food, what else is bamboo used for in the passage?',
    options: [
      'Heating city streets in winter.',
      'Building eco-friendly houses, bridges, and everyday tools.',
      'Making ginkgo leaves stay green all year.',
      'Cleaning ocean water for whales.',
    ],
    answerIndex: 1,
    ruleHint: '定位第 3 句 Besides 之后的并列用途信息。',
    explanation: '第 3 句提到竹子还用于建造环保房屋、桥梁和实用的日常工具。',
    sourceTag: '海淀八上 U4 科普细节型',
  },
  U5: {
    id: 'rd-u5-q4',
    prompt: 'Why did the writer copy Grandma’s pie instructions into a notebook?',
    options: [
      'To sell the recipe to a hotel chef.',
      'To bake the same pie for classmates someday.',
      'To change pumpkin into potatoes and pepper.',
      'To enter a college exchange program.',
    ],
    answerIndex: 1,
    ruleHint: '定位尾句 so that 引导的目的从句。',
    explanation: '尾句写明作者抄下食谱是为了将来有一天能亲手烤同样的南瓜派给同学们品尝。',
    sourceTag: '西城八上 U5 目的推理型',
  },
  U6: {
    id: 'rd-u6-q4',
    prompt: 'What is the key message of the last sentence in the passage?',
    options: [
      'Giant promises made on New Year’s Day always succeed.',
      'Small consistent daily steps beat huge short-lived promises.',
      'Students should avoid writing down any study plans.',
      'Only psychologists can keep a 30-day goal.',
    ],
    answerIndex: 1,
    ruleHint: '精读尾句 beat（胜过）前后的核心对比。',
    explanation: '尾句强调：每天持续迈出的有序小步，永远胜过只坚持两天的宏大承诺。',
    sourceTag: '海淀八上 U6 主旨归纳型',
  },
  U7: {
    id: 'rd-u7-q4',
    prompt: 'According to Paragraph 2, which new fields are predicted to grow rapidly?',
    options: [
      'Routine factory counting and copying.',
      'AI engineering and green energy.',
      'Hand-drawn maps and paper telegrams.',
      'Only traditional radio repair.',
    ],
    answerIndex: 1,
    ruleHint: '定位第 2 句 while 后的转折增长行业。',
    explanation: '第 2 句明确指出：while new roles in AI engineering and green energy will grow rapidly。',
    sourceTag: '北京衔接 U7 科技细节型',
  },
  U8: {
    id: 'rd-u8-q4',
    prompt: 'According to the last sentence, what turns a talk into a chance to build lasting trust?',
    options: [
      'Sending faster messages with short emojis.',
      'Showing genuine interest and keeping open body language.',
      'Speaking louder than everyone else in the room.',
      'Ending every conversation within two minutes.',
    ],
    answerIndex: 1,
    ruleHint: '定位尾句 When 引导的条件细节。',
    explanation: '尾句指出：展现出真诚的兴趣并保持开放的肢体语言，能让每次交谈都成为建立长久信任的契机。',
    sourceTag: '海淀八上 U8 主旨细节型',
  },
};

// ============================================================================
// PHASE 4B: 9 BRAND-NEW ORIGINAL PASSAGE B (INFERENCE / MAIN IDEA / VOCAB)
// ============================================================================

const READING_B_PASSAGES: Record<SectorId, ReadingBPassageSpec> = {
  G7: {
    id: 'rd-b-g7',
    title: 'Passage B · The Ten-Minute Morning Radio Club',
    sourceTag: '海淀初一衔接推理阅读 B 篇',
    body:
      'At Maple Middle School, many seventh graders used to arrive sleepy and shy before the first bell. Last term, an English teacher started a "Ten-Minute Morning Radio Club" in the library corner. Every weekday at 7:40 a.m., two student hosts read a short weather forecast, share one useful English phrase, and play a cheerful two-minute audio clip. At first, only six students signed up because most kids worried about making pronunciation mistakes. Soon, however, listeners noticed that the hosts sounded more confident week after week. By December, over forty students had joined the waiting list. "Speaking into a microphone for three minutes taught me not to fear small slips," said seventh grader Owen. "Once you dare to open your mouth, English becomes a living tool instead of silent ink on paper."',
    questions: [
      {
        id: 'rd-b-g7-q1',
        prompt: 'Why did only six students sign up for the radio club at first?',
        options: [
          'Because the library was closed at 7:40 a.m.',
          'Because most students worried about making pronunciation mistakes.',
          'Because the club charged a high ticket fee.',
          'Because seventh graders were not allowed to join.',
        ],
        answerIndex: 1,
        ruleHint: '定位 At first 句中的 because 原因从句。',
        explanation: '原文指出最初只有 6 人报名是因为大多数学生担心发音出错。',
        sourceTag: '海淀七年级细节理解型',
      },
      {
        id: 'rd-b-g7-q2',
        prompt: 'What does the underlined word "slips" in Owen’s words most likely mean?',
        options: ['Small mistakes', 'Long vacations', 'Heavy books', 'Radio buttons'],
        answerIndex: 0,
        ruleHint: '结合前文 worried about making pronunciation mistakes 猜词义！',
        explanation: '上下文呼应“担心发音出错”与“不再害怕小失误”，slips 在此意为小差错（small mistakes）。',
        sourceTag: '西城七年级词义猜测型',
      },
      {
        id: 'rd-b-g7-q3',
        prompt: 'What can we infer from the growing waiting list by December?',
        options: [
          'The radio club became much more popular among students.',
          'The teacher cancelled the morning weather forecast.',
          'Students preferred sleeping in the library corner.',
          'Only Owen was allowed to use the microphone.',
        ],
        answerIndex: 0,
        ruleHint: '由 6 人报名激增至 40 多人排队候补，推断社团受欢迎程度。',
        explanation: '候补名单超过 40 人充分说明晨间英语电台社团深受同学们欢迎。',
        sourceTag: '海淀七年级推理判断型',
      },
      {
        id: 'rd-b-g7-q4',
        prompt: 'What is the best title for this passage?',
        options: [
          'How to Repair a School Microphone',
          'A Tiny Radio Club That Built Big Confidence',
          'Why Morning Weather Is Always Cold',
          'Rules for Keeping Quiet in the Library',
        ],
        answerIndex: 1,
        ruleHint: '主旨标题需同时涵盖“十分钟电台社团”与“收获自信/敢于开口”。',
        explanation: '全文围绕晨间十分钟电台帮助害羞学生建立英语自信展开，B 项最贴切全面。',
        sourceTag: '海淀七年级最佳标题型',
      },
    ],
  },
  U1: {
    id: 'rd-b-u1',
    title: 'Passage B · Travel Light, Remember Deeply',
    sourceTag: '海淀八上 U1 推理与主旨 B 篇',
    body:
      'When families plan a holiday trip, many travelers try to squeeze ten tourist spots into two short days. They rush from gate to gate, snap dozens of hurried photos, and return home exhausted without remembering much. Last summer, Claire and her uncle tried a slower way in an old riverside town. Instead of following a crowded checklist, they chose only two places per day and walked along quiet side streets. At a tiny workshop, a local painter showed Claire how to mix natural stone colors on paper. In the evening, she wrote three short observations in a pocket notebook rather than posting endless pictures online. "Slow travel gave my eyes time to notice details—the sound of wooden oars, the smell of roasted tea, and the warmth of local smiles," Claire reflected. Sometimes seeing less actually lets you experience far more.',
    questions: [
      {
        id: 'rd-b-u1-q1',
        prompt: 'What problem do hurried travelers often face according to Paragraph 1?',
        options: [
          'They cannot find any restaurants in old towns.',
          'They return tired and remember very little.',
          'Their cameras always run out of storage.',
          'They spend too much time painting with stone colors.',
        ],
        answerIndex: 1,
        ruleHint: '定位第 2 句 return home 后的状态描写。',
        explanation: '文中提到匆忙赶景点的游客回家后筋疲力尽，却几乎记不住什么。',
        sourceTag: '海淀八上 U1 细节对比型',
      },
      {
        id: 'rd-b-u1-q2',
        prompt: 'How did Claire record her riverside trip in the evening?',
        options: [
          'By posting fifty hurried photos online.',
          'By writing three short observations in a pocket notebook.',
          'By drawing a map of ten crowded spots.',
          'By calling her classmates for two hours.',
        ],
        answerIndex: 1,
        ruleHint: '定位 rather than 前后对比，锁定 Claire 实际采取的方式！',
        explanation: '原文写明她选择在袖珍笔记本里写下三条简短观察，而不是不停发照片。',
        sourceTag: '西城八上 U1 细节辨析型',
      },
      {
        id: 'rd-b-u1-q3',
        prompt: 'What does Claire mean by "seeing less actually lets you experience far more"?',
        options: [
          'Closing your eyes makes a bus ride faster.',
          'Visiting fewer places slowly creates richer memories.',
          'Tourists should stay at home during every holiday.',
          'Small towns have no interesting landmarks to visit.',
        ],
        answerIndex: 1,
        ruleHint: '结合全文“慢旅行”核心观点理解尾句深层含义。',
        explanation: '少赶几个景点、放慢脚步细细感受，反而能收获更深刻鲜活的旅行记忆。',
        sourceTag: '海淀八上 U1 句意理解型',
      },
      {
        id: 'rd-b-u1-q4',
        prompt: 'What is the writer’s main purpose in writing this passage?',
        options: [
          'To introduce a famous stone-painting museum.',
          'To encourage readers to enjoy thoughtful slow travel.',
          'To complain about expensive holiday tickets.',
          'To teach teenagers how to take better online photos.',
        ],
        answerIndex: 1,
        ruleHint: '通读全文对比“走马观花”与“慢旅行”，把握作者写作意图。',
        explanation: '作者通过 Claire 的亲身体验，意在倡导更有温度、重体验的慢旅行方式。',
        sourceTag: '海淀八上 U1 写作意图型',
      },
    ],
  },
  U2: {
    id: 'rd-b-u2',
    title: 'Passage B · The Sunday Chore Board That Changed Our Home',
    sourceTag: '海淀八上 U2 家庭生活推理 B 篇',
    body:
      'For years, Sunday afternoons at Daniel’s home felt tense. His parents worked long hours all week and still spent their whole weekend washing clothes, mopping floors, and sorting groceries, while Daniel played on his tablet. One Friday evening, Daniel’s mother suggested a fair experiment: a magnetic "Family Team Board" on the fridge. Every task—from watering balcony plants to folding clean towels—was written on a colorful card with its estimated time, usually ten to fifteen minutes. Each family member picked three cards before Saturday noon. To Daniel’s surprise, finishing his tasks while listening to upbeat music took less than forty minutes, and the whole family gained two extra hours to ride bikes in the park together. "Chores are not punishment," Daniel realized. "When everyone shares the weight, a house turns into a true team."',
    questions: [
      {
        id: 'rd-b-u2-q1',
        prompt: 'Why did Sunday afternoons feel tense at Daniel’s home in the past?',
        options: [
          'Because the family lived far from any park.',
          'Because his parents did all the weekend chores alone after working all week.',
          'Because Daniel had no music to listen to.',
          'Because the fridge was too small for magnetic cards.',
        ],
        answerIndex: 1,
        ruleHint: '定位开头两句的家庭矛盾起因。',
        explanation: '父母工作一周后周末仍独自承担全部家务，导致周日下午气氛紧张。',
        sourceTag: '海淀八上 U2 因果定位型',
      },
      {
        id: 'rd-b-u2-q2',
        prompt: 'How long did each single chore card on the Family Team Board usually take?',
        options: [
          'Ten to fifteen minutes.',
          'Two full hours.',
          'An entire Friday evening.',
          'Exactly forty minutes.',
        ],
        answerIndex: 0,
        ruleHint: '注意区分“单张卡片耗时”与“三张卡片总耗时”陷阱！',
        explanation: '原文明确说明单张任务卡预计耗时 10–15 分钟，三张合计才不到 40 分钟。',
        sourceTag: '西城八上 U2 数字陷阱型',
      },
      {
        id: 'rd-b-u2-q3',
        prompt: 'What positive result did the Family Team Board bring?',
        options: [
          'Daniel’s parents stopped going to work on Fridays.',
          'The family finished chores faster and rode bikes together in the park.',
          'Daniel threw away his tablet forever.',
          'They hired a neighbor to water the balcony plants.',
        ],
        answerIndex: 1,
        ruleHint: '定位 To Daniel’s surprise 句中的直接收获。',
        explanation: '分工协作后家务更快完成，全家人多出两小时一起去公园骑行。',
        sourceTag: '海淀八上 U2 细节推断型',
      },
      {
        id: 'rd-b-u2-q4',
        prompt: 'What does Daniel think about family chores at the end of the story?',
        options: [
          'They are a boring punishment for kids.',
          'They help turn family members into a supportive team.',
          'They should only be done by parents.',
          'They take too much energy away from schoolwork.',
        ],
        answerIndex: 1,
        ruleHint: '精读尾句 Daniel 的感悟。',
        explanation: 'Daniel 意识到家务不是惩罚，共同分担能让家庭成为真正的合作团队。',
        sourceTag: '海淀八上 U2 观点态度型',
      },
    ],
  },
  U3: {
    id: 'rd-b-u3',
    title: 'Passage B · Two Styles, One Winning Robotics Team',
    sourceTag: '海淀八上 U3 人物对比推理 B 篇',
    body:
      'When Ethan and Nora were paired for the city youth robotics challenge, their classmates doubted they would get along. Ethan was energetic and spoke rapidly, throwing out five bold ideas every minute, while Nora was quiet, methodical, and preferred testing one design carefully before moving on. During the first rehearsal, Ethan’s quick prototype moved faster than any other robot on the track, yet its loose wheels wobbled and stopped halfway. Instead of blaming him, Nora calmly measured the axle balance and tightened the frame. Meanwhile, when Nora hesitated to add a grabbing arm because she feared failure, Ethan’s enthusiasm encouraged her to give it a try. On showcase day, their robot completed every task smoothly. As their coach remarked, "A spark starts the fire, and a steady hand keeps it burning bright."',
    questions: [
      {
        id: 'rd-b-u3-q1',
        prompt: 'Why did classmates doubt Ethan and Nora would work well together at first?',
        options: [
          'Because neither of them knew how to build robots.',
          'Because they had very different personalities and working styles.',
          'Because they came from different cities.',
          'Because their coach forgot to give them tools.',
        ],
        answerIndex: 1,
        ruleHint: '定位第 2 句 while 引导的性格与风格对比。',
        explanation: 'Ethan 精力充沛、创意飞快，而 Nora 沉静严谨、步步验证，两人风格截然不同。',
        sourceTag: '海淀八上 U3 对比推理型',
      },
      {
        id: 'rd-b-u3-q2',
        prompt: 'What problem happened to Ethan’s first quick prototype?',
        options: [
          'It moved slower than all the other robots.',
          'Its loose wheels wobbled and it stopped halfway.',
          'It broke the grabbing arm during showcase day.',
          'Its battery was missing from the frame.',
        ],
        answerIndex: 1,
        ruleHint: '定位 During the first rehearsal 句中 yet 后的转折结果。',
        explanation: '原文指出初版原型虽然跑得最快，但轮子松动晃动并中途停了下来。',
        sourceTag: '西城八上 U3 细节定位型',
      },
      {
        id: 'rd-b-u3-q3',
        prompt: 'What does the word "methodical" in Paragraph 1 most likely mean?',
        options: [
          'Organized and careful step by step',
          'Noisy and impatient in a crowd',
          'Afraid of talking to coaches',
          'Always changing plans suddenly',
        ],
        answerIndex: 0,
        ruleHint: '利用同句并列线索 quiet 及 preferred testing one design carefully 推断词义！',
        explanation: '由“安静且倾向于先细心测稳一个方案再推进”可推断 methodical 意为有条理的、一丝不苟的。',
        sourceTag: '海淀八上 U3 词义猜测型',
      },
      {
        id: 'rd-b-u3-q4',
        prompt: 'What did the coach mean by "A spark starts the fire, and a steady hand keeps it burning bright"?',
        options: [
          'Students must be careful with fire in the lab.',
          'Bold creativity and calm precision complement each other.',
          'Fast robots are always better than balanced robots.',
          'Only quiet students should join robotics teams.',
        ],
        answerIndex: 1,
        ruleHint: '把 spark 对应 Ethan 的灵感，steady hand 对应 Nora 的稳健！',
        explanation: '教练比喻大胆创意（火花）与冷静严谨（稳健之手）互补配合，才能成就卓越团队。',
        sourceTag: '海淀八上 U3 深层寓意型',
      },
    ],
  },
  U4: {
    id: 'rd-b-u4',
    title: 'Passage B · The Underwater Architects of Coral Reefs',
    sourceTag: '海淀八上 U4 生态科普推理 B 篇',
    body:
      'Although coral reefs cover less than one per cent of the ocean floor, they provide shelter and food for nearly a quarter of all marine species. Many people mistake coral for colorful rocks or sea plants, yet corals are actually tiny living animals related to jellyfish. Over thousands of years, millions of these tiny creatures build stony skeletons that form vast underwater cities. Sadly, warming seawater and plastic waste have put many reefs in danger. When ocean water stays too warm for weeks, corals lose the microscopic algae that give them both color and energy, turning ghostly white. The good news is that marine biologists are now growing heat-tolerant "baby corals" in underwater nurseries and replanting them on damaged reefs. By cutting single-use plastic and saving energy at home, students thousands of miles inland can also help protect these fragile ocean rainforests.',
    questions: [
      {
        id: 'rd-b-u4-q1',
        prompt: 'What are corals actually according to the passage?',
        options: [
          'Colorful rocks shaped by ocean waves.',
          'Tiny living animals related to jellyfish.',
          'Fast-growing sea plants like bamboo.',
          'Pieces of white plastic on the seabed.',
        ],
        answerIndex: 1,
        ruleHint: '定位第 2 句 yet 之后的科学真相！',
        explanation: '许多人误以为珊瑚是岩石或植物，实际上珊瑚是与水母近亲的微小活体动物。',
        sourceTag: '海淀八上 U4 科普细节型',
      },
      {
        id: 'rd-b-u4-q2',
        prompt: 'Why do corals turn ghostly white when seawater stays too warm?',
        options: [
          'Because they lose the tiny algae that give them color and energy.',
          'Because sharks bite off their stony skeletons.',
          'Because underwater nurseries block the sunlight.',
          'Because marine biologists paint them white.',
        ],
        answerIndex: 0,
        ruleHint: '定位 When ocean water stays too warm 句。',
        explanation: '海水持续过热会导致珊瑚失去提供色彩与能量的微型藻类，从而发生白化。',
        sourceTag: '西城八上 U4 因果理解型',
      },
      {
        id: 'rd-b-u4-q3',
        prompt: 'How are marine biologists trying to help damaged coral reefs?',
        options: [
          'By moving all ocean fish into city aquariums.',
          'By growing heat-tolerant baby corals in nurseries and replanting them.',
          'By freezing the surface of the ocean floor.',
          'By covering reefs with colorful stone paint.',
        ],
        answerIndex: 1,
        ruleHint: '定位 The good news is 后的科学家举措。',
        explanation: '海洋生物学家正在水下苗圃培育耐热幼年珊瑚，再移植回受损礁区。',
        sourceTag: '海淀八上 U4 细节提取型',
      },
      {
        id: 'rd-b-u4-q4',
        prompt: 'What can we infer from the last sentence?',
        options: [
          'Only coastal residents can help save coral reefs.',
          'Everyday green habits inland still make a difference to the ocean.',
          'Coral reefs are completely safe from plastic waste now.',
          'Students should visit underwater nurseries every weekend.',
        ],
        answerIndex: 1,
        ruleHint: '抓住 inland（内陆地区）与 also help protect 的推理逻辑。',
        explanation: '尾句表明即便远离海洋的内陆学生，通过减少一次性塑料与节能，同样能守护海洋生态。',
        sourceTag: '海淀八上 U4 推理判断型',
      },
    ],
  },
  U5: {
    id: 'rd-b-u5',
    title: 'Passage B · Why Chefs Respect the Science Behind Cooking',
    sourceTag: '海淀八上 U5 跨学科科普阅读 B 篇',
    body:
      'Have you ever wondered why toasted bread smells so rich or why adding a pinch of salt makes sweet watermelon taste even sweeter? In fact, every kitchen is a lively chemistry lab. When bread or dumplings turn golden brown in a warm pan, natural sugars and proteins react together—a famous process called the Maillard reaction, which creates hundreds of delicious aromas. Temperature control matters just as much: if the pan is too cool, food becomes soggy; if it is too hot, the outside burns while the center stays raw. Even timing counts when making crisp stir-fried vegetables—cutting pieces into similar sizes ensures they cook evenly in just two minutes. Understanding these simple scientific principles turns nervous beginners into confident young cooks who rarely waste good ingredients.',
    questions: [
      {
        id: 'rd-b-u5-q1',
        prompt: 'What creates the rich aroma when bread turns golden brown in a warm pan?',
        options: [
          'Freezing water inside the flour.',
          'A reaction between natural sugars and proteins.',
          'Adding extra cold oil after cooking.',
          'Cutting the bread into uneven triangles.',
        ],
        answerIndex: 1,
        ruleHint: '定位 golden brown 所在句中的 Maillard reaction 解释。',
        explanation: '文中指出天然糖分与蛋白质受热发生美拉德反应，释放出数百种诱人香气。',
        sourceTag: '海淀八上 U5 科普细节型',
      },
      {
        id: 'rd-b-u5-q2',
        prompt: 'Why should cooks cut vegetables into similar sizes before stir-frying?',
        options: [
          'To make the pan stay cool.',
          'To make sure all pieces cook evenly.',
          'To turn vegetables golden brown in ten minutes.',
          'To remove natural sugars from the food.',
        ],
        answerIndex: 1,
        ruleHint: '定位 cutting pieces into similar sizes 后的 ensures 结果。',
        explanation: '把食材切得大小均匀能确保快炒时受热一致、同时熟透。',
        sourceTag: '西城八上 U5 细节因果型',
      },
      {
        id: 'rd-b-u5-q3',
        prompt: 'What happens if the frying pan is too hot according to the passage?',
        options: [
          'The food turns watery and cold.',
          'The outside burns while the inside remains raw.',
          'The vegetables cook evenly in two minutes.',
          'Salt stops working on watermelon.',
        ],
        answerIndex: 1,
        ruleHint: '定位 if it is too hot 后的具体后果。',
        explanation: '锅温过高会导致外焦里生（the outside burns while the center stays raw）。',
        sourceTag: '海淀八上 U5 细节判断型',
      },
      {
        id: 'rd-b-u5-q4',
        prompt: 'Which sentence best summarizes the main idea of the passage?',
        options: [
          'Watermelon tastes best when toasted in a hot pan.',
          'Knowing basic kitchen science helps people cook better with confidence.',
          'Only professional chemists should prepare family meals.',
          'Cooking vegetables always takes more than an hour.',
        ],
        answerIndex: 1,
        ruleHint: '串联首段 chemistry lab 与尾句 scientific principles 提炼主旨。',
        explanation: '全文以美拉德反应、控温与切配为例，说明懂一点厨房科学能让新手成为自信的小厨师。',
        sourceTag: '海淀八上 U5 主旨大意型',
      },
    ],
  },
  U6: {
    id: 'rd-b-u6',
    title: 'Passage B · The Two-Minute Rule for Beating Procrastination',
    sourceTag: '海淀八上 U6 成长方法推理 B 篇',
    body:
      'Many teenagers know the exact feeling: you plan to review a whole English unit after dinner, yet the task looks so huge that you keep checking your watch and delaying for an hour. Habit researchers call this mental wall "start-up friction." One remarkably effective solution is the "Two-Minute Rule": shrink any big plan down to an opening step that takes under two minutes. Instead of telling yourself "I must finish forty exercises tonight," simply tell yourself, "I will open my notebook and complete just the first two sentences." Once your pen starts moving, your brain relaxes and naturally wants to keep going. Over a month, students who focus on showing up for two focused minutes every evening build far stronger discipline than peers who wait for a rare burst of inspiration.',
    questions: [
      {
        id: 'rd-b-u6-q1',
        prompt: 'What causes "start-up friction" according to Paragraph 1?',
        options: [
          'Having no watch to check the time.',
          'A planned task looking so huge that people keep delaying it.',
          'Finishing two sentences too quickly.',
          'Studying right after morning exercise.',
        ],
        answerIndex: 1,
        ruleHint: '定位首段 task looks so huge 与 start-up friction 的指代关系。',
        explanation: '任务看起来过于庞大让人迟迟不愿动身，正是研究者所说的“启动阻力”。',
        sourceTag: '海淀八上 U6 概念理解型',
      },
      {
        id: 'rd-b-u6-q2',
        prompt: 'How does the "Two-Minute Rule" suggest starting a big study plan?',
        options: [
          'Wait until a rare burst of inspiration arrives.',
          'Finish all forty exercises in two minutes.',
          'Shrink the opening step to something taking under two minutes.',
          'Ask a classmate to write the first page for you.',
        ],
        answerIndex: 2,
        ruleHint: '定位冒号后的核心定义 shrink any big plan down...。',
        explanation: '两分钟法则的核心是把大目标压缩成一个两分钟内就能起步的小动作。',
        sourceTag: '西城八上 U6 细节匹配型',
      },
      {
        id: 'rd-b-u6-q3',
        prompt: 'What usually happens once a student’s pen starts moving?',
        options: [
          'The brain relaxes and naturally wants to continue.',
          'The student immediately falls asleep.',
          'The task becomes twice as difficult.',
          'The notebook gets lost before dinner.',
        ],
        answerIndex: 0,
        ruleHint: '定位 Once your pen starts moving 所在句。',
        explanation: '一旦提笔开动，大脑阻力下降、进入放松专注状态，往往就会顺势继续做下去。',
        sourceTag: '海淀八上 U6 细节定位型',
      },
      {
        id: 'rd-b-u6-q4',
        prompt: 'Who is this passage most likely written for?',
        options: [
          'Professional watchmakers.',
          'Students who want to build steady daily study habits.',
          'Tourists planning a two-minute bus ride.',
          'Athletes preparing for a winter marathon.',
        ],
        answerIndex: 1,
        ruleHint: '结合全文对象 teenagers / students / review an English unit 判断目标读者。',
        explanation: '文章针对容易拖延的青少年学生，介绍建立每日稳定学习自律的实用方法。',
        sourceTag: '海淀八上 U6 读者推断型',
      },
    ],
  },
  U7: {
    id: 'rd-b-u7',
    title: 'Passage B · Floating Solar Farms and Smart Micro-Grids',
    sourceTag: '海淀八上 U7 未来能源推理 B 篇',
    body:
      'As cities grow denser in the coming decades, finding flat empty land for huge solar power stations will become increasingly difficult. To solve this challenge, engineers in Asia and Europe are building "floating solar farms" on reservoirs and calm lakes. Placing solar panels over water brings two clever advantages at once: the cool water beneath keeps the panels from overheating, boosting their electricity output by up to ten per cent, while the shade from the panels reduces water evaporation during hot summers. Connected to smart neighborhood micro-grids, this clean electricity can charge electric buses at night and power local schools during the day. While no single invention can solve every climate problem overnight, creative engineering shows how cities of tomorrow can work in harmony with nature.',
    questions: [
      {
        id: 'rd-b-u7-q1',
        prompt: 'Why are engineers building solar farms on reservoirs and calm lakes?',
        options: [
          'Because flat empty land near growing cities is becoming harder to find.',
          'Because solar panels cannot work on sunny land.',
          'Because electric buses can drive directly across lakes.',
          'Because lakes have no evaporation in winter.',
        ],
        answerIndex: 0,
        ruleHint: '定位首句与第 2 句 To solve this challenge 的指代原因。',
        explanation: '城市日益密集、平坦空地稀缺，促使工程师在水库与平静湖面上搭建漂浮光伏电站。',
        sourceTag: '海淀八上 U7 因果理解型',
      },
      {
        id: 'rd-b-u7-q2',
        prompt: 'How does cool water beneath the floating panels help them?',
        options: [
          'It washes away electric buses.',
          'It prevents overheating and boosts power output by up to 10%.',
          'It turns fresh lake water into salt water.',
          'It blocks sunlight from hitting the panels.',
        ],
        answerIndex: 1,
        ruleHint: '定位 two clever advantages 中的第一条益处。',
        explanation: '下方凉水能防止光伏板过热，从而把发电效率最高提升约 10%。',
        sourceTag: '西城八上 U7 细节精准型',
      },
      {
        id: 'rd-b-u7-q3',
        prompt: 'What does the word "evaporation" in Paragraph 1 refer to?',
        options: [
          'Water turning into vapor and escaping into the hot air',
          'Fish swimming quickly under wooden bridges',
          'Heavy snow freezing over mountain roads',
          'Sunlight breaking glass windows in schools',
        ],
        answerIndex: 0,
        ruleHint: '结合 shade from the panels（遮阴）与 hot summers（炎夏）推理词义！',
        explanation: '光伏板遮阴在炎热夏季能减少水分“蒸发”（水受热散失到空气中）。',
        sourceTag: '海淀八上 U7 词义猜测型',
      },
      {
        id: 'rd-b-u7-q4',
        prompt: 'What is the writer’s view of creative engineering at the end of the passage?',
        options: [
          'One invention will fix every climate issue overnight.',
          'Floating panels are too expensive for any country.',
          'Though not a magic cure-all, it helps future cities live in harmony with nature.',
          'Cities should stop building schools and buses.',
        ],
        answerIndex: 2,
        ruleHint: '读懂尾句 While 让步状语从句与主句的客观平衡态度。',
        explanation: '作者态度客观理性：虽无一项发明能一夜解决全部气候问题，但创新工程让未来城市能与自然和谐共生。',
        sourceTag: '海淀八上 U7 态度推断型',
      },
    ],
  },
  U8: {
    id: 'rd-b-u8',
    title: 'Passage B · The Art of Giving Helpful Feedback',
    sourceTag: '海淀八上 U8 沟通心理推理 B 篇',
    body:
      'In group projects, teenagers often struggle with a tricky moment: what should you say when a teammate’s slide has spelling errors or unclear logic? If you speak harshly—"This page is terrible!"—your partner will feel embarrassed and stop listening. On the other hand, if you stay silent just to be polite, the whole team’s work stays weak. Communication coaches recommend the "Warm-Clear-Next" pattern. First, mention one genuine strength so your teammate feels respected. Second, point out one specific detail to adjust without attacking the person. Finally, offer a concrete next step together, such as "Let’s trim this bullet to one crisp line." When feedback focuses on improving the work rather than judging the speaker, criticism transforms into teamwork and everyone grows faster.',
    questions: [
      {
        id: 'rd-b-u8-q1',
        prompt: 'What happens if you criticize a teammate harshly according to Paragraph 1?',
        options: [
          'They will fix every slide twice as fast.',
          'They will feel embarrassed and stop listening.',
          'They will immediately become a communication coach.',
          'The presentation will become shorter automatically.',
        ],
        answerIndex: 1,
        ruleHint: '定位 If you speak harshly 句的主句后果。',
        explanation: '措辞尖锐会让同伴感到窘迫并关闭倾听，反而阻碍改进。',
        sourceTag: '海淀八上 U8 因果定位型',
      },
      {
        id: 'rd-b-u8-q2',
        prompt: 'Why is staying completely silent also not a good choice?',
        options: [
          'Because the whole team’s work will remain weak.',
          'Because teammates enjoy harsh arguments.',
          'Because polite students never finish slides.',
          'Because teachers forbid group projects.',
        ],
        answerIndex: 0,
        ruleHint: '定位 On the other hand 后的对比分析。',
        explanation: '如果为了礼貌而保持沉默，问题无法修正，整个团队的成果都会停留在薄弱水平。',
        sourceTag: '西城八上 U8 对比细节型',
      },
      {
        id: 'rd-b-u8-q3',
        prompt: 'Which example best follows the "Warm-Clear-Next" pattern?',
        options: [
          '"Your slides are messy; redo everything tonight."',
          '"Great chart visuals! One title has a typo—let’s fix it together before rehearsal."',
          '"Everything looks fine, let’s not check any spelling."',
          '"I will delete your pages without telling you."',
        ],
        answerIndex: 1,
        ruleHint: '对照三步法：先肯定真实亮点 → 再指具体细节 → 最后给出协作下一步！',
        explanation: 'B 项兼具真诚肯定（Great chart visuals）、具体问题（One title has a typo）与协作行动（let’s fix it together）。',
        sourceTag: '海淀八上 U8 情境应用型',
      },
      {
        id: 'rd-b-u8-q4',
        prompt: 'What is the passage mainly about?',
        options: [
          'How to design colorful charts on a laptop.',
          'How to give respectful, effective feedback in teamwork.',
          'Why teenagers should work alone instead of in groups.',
          'How to memorize fifty spelling rules in one night.',
        ],
        answerIndex: 1,
        ruleHint: '回看标题与尾句核心词 helpful feedback / teamwork。',
        explanation: '全文围绕团队协作中如何给出既尊重对方又切实有效的建设性反馈展开。',
        sourceTag: '海淀八上 U8 主旨概括型',
      },
    ],
  },
};

// ============================================================================
// PHASE 5: CONTEXTUAL PASSAGE SYNTAX & VOCABULARY (9 UNITS × 4 QUESTIONS = 12 PTS)
// ============================================================================

const SYNTAX_PASSAGES: Record<SectorId, SyntaxPassageSpec> = {
  G7: {
    id: 'syn-g7',
    title: '短文语篇构装 · Morning Club Routine',
    sourceTag: '海淀七年级语篇填空真题型',
    body:
      'Every Tuesday morning, Mia arrives at the library fifteen minutes early. She {{1}} (check) her word cards quietly while her classmates walk in. Last week, she {{2}} (help) two younger students pronounce ten tricky verbs clearly. Now both of {{3}} (they) enjoy reading English dialogues aloud together. Consistent practice always makes difficult skills much {{4}} (easy) over time.',
    questions: [
      {
        id: 'syn-g7-q1',
        prompt: '空 {{1}}（提示词 check）：选出最恰当的语篇形式',
        options: ['checks', 'check', 'checked', 'checking'],
        answerIndex: 0,
        ruleHint: 'Every Tuesday morning 表习惯性动作，主语 Mia 为第三人称单数。',
        explanation: '一般现在时中第三人称单数主语 Mia 搭配动词三单 checks。',
        sourceTag: '海淀七上一般现在时三单',
      },
      {
        id: 'syn-g7-q2',
        prompt: '空 {{2}}（提示词 help）：选出最恰当的语篇形式',
        options: ['helps', 'helped', 'will help', 'is helping'],
        answerIndex: 1,
        ruleHint: '句首时间标志词 Last week 锁定一般过去时。',
        explanation: 'Last week 表示过去发生的事情，动词 help 用过去式 helped。',
        sourceTag: '西城七下一般过去时',
      },
      {
        id: 'syn-g7-q3',
        prompt: '空 {{3}}（提示词 they）：选出最恰当的语篇形式',
        options: ['they', 'their', 'them', 'themselves'],
        answerIndex: 2,
        ruleHint: '介词 of 后必须接人称代词宾格！',
        explanation: 'both of 后接宾格代词 them，构成固定表达 both of them（他们俩都）。',
        sourceTag: '海淀七上人称代词宾格',
      },
      {
        id: 'syn-g7-q4',
        prompt: '空 {{4}}（提示词 easy）：选出最恰当的语篇形式',
        options: ['easy', 'easier', 'easiest', 'easily'],
        answerIndex: 1,
        ruleHint: 'much 修饰形容词比较级，easy 改 y 为 i 加 -er。',
        explanation: 'make sth. + 形容词比较级，且前面有程度副词 much，故选 easier。',
        sourceTag: '朝阳七下形容词比较级',
      },
    ],
  },
  U1: {
    id: 'syn-u1',
    title: '短文语篇构装 · An Unforgettable Mountain Trip',
    sourceTag: '海淀八上 U1 语篇语法填空型',
    body:
      'Last August, my cousins and I took a train to a misty mountain town. At first, I worried there might be {{1}} interesting to see on a rainy afternoon. However, an old guide showed us a wooden bridge built two hundred years {{2}}. Standing beside the quiet river, everyone felt {{3}} (relax) and took dozens of clear photos. That peaceful journey taught me {{4}} (enjoy) simple moments away from noisy screens.',
    questions: [
      {
        id: 'syn-u1-q1',
        prompt: '空 {{1}}（语境不定代词）：选出最恰当的语篇填词',
        options: ['nothing', 'everything', 'something', 'anything'],
        answerIndex: 0,
        ruleHint: '前有 worried（担心），后有 However 转折，表达“担心雨天没什么好玩的”用 nothing。',
        explanation: '上下文存在转折，起初担心雨天“没有什么有趣的”，选复合不定代词 nothing。',
        sourceTag: '海淀八上 U1 复合不定代词',
      },
      {
        id: 'syn-u1-q2',
        prompt: '空 {{2}}（时间副词）：选出最恰当的语篇填词',
        options: ['before', 'ago', 'since', 'later'],
        answerIndex: 1,
        ruleHint: '时间段 + ago 表示“……以前”（two hundred years ago）。',
        explanation: '与一般过去时/过去分词搭配表示“两百年前”，固定用 two hundred years ago。',
        sourceTag: '海淀八上 U1 过去时标志词',
      },
      {
        id: 'syn-u1-q3',
        prompt: '空 {{3}}（提示词 relax）：选出最恰当的语篇形式',
        options: ['relax', 'relaxing', 'relaxed', 'relaxation'],
        answerIndex: 2,
        ruleHint: '主语是人 everyone，表示“人感到放松的”用 -ed 形容词！',
        explanation: '系动词 felt 后接形容词作表语，形容人的主观感受必须用 relaxed。',
        sourceTag: '西城八上 U1 -ed/-ing 辨析',
      },
      {
        id: 'syn-u1-q4',
        prompt: '空 {{4}}（提示词 enjoy）：选出最恰当的语篇形式',
        options: ['enjoy', 'enjoying', 'to enjoy', 'enjoyed'],
        answerIndex: 2,
        ruleHint: '固定结构 teach sb. to do sth.（教会某人做某事）。',
        explanation: 'teach 后接不定式作宾语补足语，构成 taught me to enjoy。',
        sourceTag: '海淀八上 U1 动词不定式',
      },
    ],
  },
  U2: {
    id: 'syn-u2',
    title: '短文语篇构装 · Getting Ready for Family Guests',
    sourceTag: '海淀八上 U2 语篇语法填空型',
    body:
      'Grandpa and Grandma were arriving on Saturday afternoon, so our family started tidying the apartment early. "Could you please {{1}} (sweep) the hallway and water the balcony plants?" Dad asked kindly. I finished both chores quickly and helped Mom set the table {{2}} fresh flowers. We didn’t sit down to rest {{3}} every corner looked bright and welcoming. Seeing Grandma’s warm smile made all our effort {{4}} (true) worthwhile.',
    questions: [
      {
        id: 'syn-u2-q1',
        prompt: '空 {{1}}（提示词 sweep）：选出最恰当的语篇形式',
        options: ['sweep', 'sweeps', 'sweeping', 'swept'],
        answerIndex: 0,
        ruleHint: '委婉请求句型 Could you please + 动词原形？',
        explanation: '情态动词 Could you please 后必须接动词原形 sweep。',
        sourceTag: '海淀八上 U2 委婉请求句型',
      },
      {
        id: 'syn-u2-q2',
        prompt: '空 {{2}}（介词搭配）：选出最恰当的语篇填词',
        options: ['with', 'for', 'at', 'from'],
        answerIndex: 0,
        ruleHint: '表示“用鲜花布置餐桌”用介词 with（带有/用）。',
        explanation: 'set the table with fresh flowers 表示“用鲜花装点餐桌”，介词选 with。',
        sourceTag: '西城八上 U2 语篇介词',
      },
      {
        id: 'syn-u2-q3',
        prompt: '空 {{3}}（连词搭配）：选出最恰当的语篇填词',
        options: ['until', 'because', 'if', 'though'],
        answerIndex: 0,
        ruleHint: '高频固定结构 not ... until（直到……才……）！',
        explanation: '前文出现 didn’t sit down，与 until 呼应表示“直到每个角落都明亮整洁才坐下休息”。',
        sourceTag: '海淀八上 U2 not...until',
      },
      {
        id: 'syn-u2-q4',
        prompt: '空 {{4}}（提示词 true）：选出最恰当的语篇形式',
        options: ['true', 'truly', 'truth', 'truer'],
        answerIndex: 1,
        ruleHint: '修饰形容词 worthwhile 必须用副词 truly（去 e 加 ly）！',
        explanation: 'true 变副词去 e 加 ly 写作 truly，修饰后面的形容词 worthwhile。',
        sourceTag: '海淀八上词性转换高频',
      },
    ],
  },
  U3: {
    id: 'syn-u3',
    title: '短文语篇构装 · Different Strengths, Stronger Pair',
    sourceTag: '海淀八上 U3 语篇语法填空型',
    body:
      'Leo and his best partner Ryan look quite different, yet they form an unbeatable study pair. Leo speaks {{1}} (loud) in class discussions, while Ryan checks notes much {{2}} (careful) than almost anyone else. Neither of them minds {{3}} (share) useful tips before a big presentation. In fact, Leo always says Ryan is as {{4}} (depend) as a compass whenever things get tricky.',
    questions: [
      {
        id: 'syn-u3-q1',
        prompt: '空 {{1}}（提示词 loud）：选出最恰当的语篇形式',
        options: ['loudly', 'louder', 'loudest', 'loudness'],
        answerIndex: 0,
        ruleHint: '句中无 than 或明确两者比较词，修饰动词 speaks 用副词原级 loudly。',
        explanation: '此处客观描述 Leo 在讨论中声音洪亮，用副词原级 loudly 修饰动词 speaks。',
        sourceTag: '海淀八上 U3 副词修饰动词',
      },
      {
        id: 'syn-u3-q2',
        prompt: '空 {{2}}（提示词 careful）：选出最恰当的语篇形式',
        options: ['careful', 'carefully', 'more carefully', 'most carefully'],
        answerIndex: 2,
        ruleHint: '前面有 much，后面有 than，且修饰动词 checks 必须用副词比较级！',
        explanation: '修饰实义动词 checks 且搭配 much ... than，选副词比较级 more carefully。',
        sourceTag: '西城八上 U3 副词比较级',
      },
      {
        id: 'syn-u3-q3',
        prompt: '空 {{3}}（提示词 share）：选出最恰当的语篇形式',
        options: ['share', 'to share', 'sharing', 'shared'],
        answerIndex: 2,
        ruleHint: '固定搭配 mind doing sth.（介意做某事）！',
        explanation: '动词 mind 后必须接动名词 V-ing，选 sharing。',
        sourceTag: '海淀八上高频动名词搭配',
      },
      {
        id: 'syn-u3-q4',
        prompt: '空 {{4}}（提示词 depend）：选出最恰当的语篇形式',
        options: ['depend', 'dependable', 'more dependable', 'depending'],
        answerIndex: 1,
        ruleHint: 'as + 形容词原级 + as 结构，且 is 后需形容词 dependable（可靠的）。',
        explanation: 'as ... as 中间用原级，动词 depend 转换为形容词 dependable 作表语。',
        sourceTag: '海淀八上 U3 as...as 词形转换',
      },
    ],
  },
  U4: {
    id: 'syn-u4',
    title: '短文语篇构装 · Record Breakers in the Wild',
    sourceTag: '海淀八上 U4 语篇语法填空型',
    body:
      'Earth is home to millions of fascinating creatures with extraordinary survival skills. The blue whale is by far the {{1}} (large) animal ever known to live on our planet. On land, cheetahs can run faster than any other land mammal, while bees are among the most important {{2}} (pollinate) for crops and fruit trees. Without bees, humans would lose a huge share of fresh food. That is why scientists urge young people {{3}} (protect) wild habitats instead {{4}} polluting rivers and fields.',
    questions: [
      {
        id: 'syn-u4-q1',
        prompt: '空 {{1}}（提示词 large）：选出最恰当的语篇形式',
        options: ['large', 'larger', 'largest', 'largely'],
        answerIndex: 2,
        ruleHint: '句中有定冠词 the 与范围词 on our planet，必用最高级 largest！',
        explanation: '三者及以上范围比较（on our planet），the 后接形容词最高级 largest。',
        sourceTag: '海淀八上 U4 形容词最高级',
      },
      {
        id: 'syn-u4-q2',
        prompt: '空 {{2}}（提示词 pollinate）：选出最恰当的语篇形式',
        options: ['pollinate', 'pollinator', 'pollinators', 'pollinating'],
        answerIndex: 2,
        ruleHint: 'among the most important + 可数名词复数（授粉者 pollinators）！',
        explanation: '“最重要的授粉者之一”需把动词变为名词复数 pollinators。',
        sourceTag: '西城八上 U4 最高级+名词复数',
      },
      {
        id: 'syn-u4-q3',
        prompt: '空 {{3}}（提示词 protect）：选出最恰当的语篇形式',
        options: ['protect', 'protecting', 'to protect', 'protected'],
        answerIndex: 2,
        ruleHint: '固定结构 urge sb. to do sth.（号召/督促某人做某事）。',
        explanation: 'urge young people to protect 表示“号召年轻人保护野生栖息地”，用不定式。',
        sourceTag: '海淀八上 U4 动词不定式',
      },
      {
        id: 'syn-u4-q4',
        prompt: '空 {{4}}（介词搭配）：选出最恰当的语篇填词',
        options: ['of', 'to', 'with', 'for'],
        answerIndex: 0,
        ruleHint: '固定短语 instead of doing sth.（而不是做某事）！',
        explanation: '后接动名词 polluting，固定搭配 instead of 意为“代替、而不是”。',
        sourceTag: '海淀八上高频介词短语',
      },
    ],
  },
  U5: {
    id: 'syn-u5',
    title: '短文语篇构装 · Homemade Tomato Egg Noodles',
    sourceTag: '海淀八上 U5 语篇语法填空型',
    body:
      'Learning to cook one warm dish is a wonderful life skill. First, wash two ripe tomatoes and cut {{1}} (they) into small cubes. Next, beat three eggs in a bowl and add a pinch of salt. After heating two {{2}} (spoon) of oil in a pan, stir-fry the eggs until they look fluffy and golden. Finally, pour in hot water, cook the noodles for four minutes, and serve immediately. {{3}} delicious homemade bowl of noodles it is! Remember {{4}} (turn) off the stove safely once you finish.',
    questions: [
      {
        id: 'syn-u5-q1',
        prompt: '空 {{1}}（提示词 they）：选出最恰当的语篇形式',
        options: ['they', 'them', 'their', 'theirs'],
        answerIndex: 1,
        ruleHint: '动词 cut 后接人称代词宾格，指代复数 two ripe tomatoes。',
        explanation: 'cut them into small cubes（把它们切成小块），动词后用宾格 them。',
        sourceTag: '海淀八上 U5 宾格指代',
      },
      {
        id: 'syn-u5-q2',
        prompt: '空 {{2}}（提示词 spoon）：选出最恰当的语篇形式',
        options: ['spoon', 'spoons', 'spoonful', 'spoons of oil'],
        answerIndex: 1,
        ruleHint: '基数词 two 修饰量词，且空后已有 of oil，故只填复数 spoons！',
        explanation: '“两勺油”写作 two spoons of oil，空后已有 of oil，注意避免重复！',
        sourceTag: '西城八上 U5 不可数名词量词',
      },
      {
        id: 'syn-u5-q3',
        prompt: '空 {{3}}（感叹句引导词）：选出最恰当的语篇填词',
        options: ['What a', 'What', 'How', 'How a'],
        answerIndex: 0,
        ruleHint: '中心词是可数名词单数 bowl（of noodles），用 What a！',
        explanation: '感叹句中心词为单数可数名词 bowl，且 delicious 以辅音音素开头，必选 What a。',
        sourceTag: '海淀八上 U5 What/How 感叹句',
      },
      {
        id: 'syn-u5-q4',
        prompt: '空 {{4}}（提示词 turn）：选出最恰当的语篇形式',
        options: ['turn', 'turning', 'to turn', 'turned'],
        answerIndex: 2,
        ruleHint: 'remember to do sth. = 记得去做某事（还没关火，提醒务必去关）！',
        explanation: '做完后“记得关掉炉灶”属于提醒未来要做的事，用 remember to turn off。',
        sourceTag: '海淀八上高频 remember 辨析',
      },
    ],
  },
  U6: {
    id: 'syn-u6',
    title: '短文语篇构装 · Building a Clear Term Blueprint',
    sourceTag: '海淀八上 U6 语篇语法填空型',
    body:
      'At the start of this term, Elena decided to organize her after-school hours more wisely. She is going {{1}} (join) the school astronomy group because she dreams of becoming an aerospace engineer. Every Friday, she reviews her weekly goals by {{2}} (she) and checks off completed milestones. She knows that {{3}} (keep) a resolution takes patience rather than luck. Whenever she feels tired, a short ten-minute walk helps her stay {{4}} (focus) again.',
    questions: [
      {
        id: 'syn-u6-q1',
        prompt: '空 {{1}}（提示词 join）：选出最恰当的语篇形式',
        options: ['join', 'joining', 'to join', 'joined'],
        answerIndex: 2,
        ruleHint: 'be going to + 动词原形，表达打算/计划做某事。',
        explanation: 'be going to join 表示“她打算加入学校天文小组”。',
        sourceTag: '海淀八上 U6 be going to',
      },
      {
        id: 'syn-u6-q2',
        prompt: '空 {{2}}（提示词 she）：选出最恰当的语篇形式',
        options: ['her', 'hers', 'herself', 'she'],
        answerIndex: 2,
        ruleHint: '固定短语 by oneself 表示“独自地、独立完成”。',
        explanation: '主语为 she，by herself 意为“独立地复盘每周目标”。',
        sourceTag: '西城八上 U6 反身代词',
      },
      {
        id: 'syn-u6-q3',
        prompt: '空 {{3}}（提示词 keep）：选出最恰当的语篇形式',
        options: ['keep', 'keeps', 'keeping', 'kept'],
        answerIndex: 2,
        ruleHint: '动词作从句主语（搭配单数谓语 takes）必须用动名词 Keeping！',
        explanation: 'that 引导的宾语从句中，动名词短语 keeping a resolution 作主语，谓语用 takes。',
        sourceTag: '海淀八上 U6 动名词作主语',
      },
      {
        id: 'syn-u6-q4',
        prompt: '空 {{4}}（提示词 focus）：选出最恰当的语篇形式',
        options: ['focus', 'focused', 'focusing', 'focuses'],
        answerIndex: 1,
        ruleHint: '系动词 stay 后接形容词 focused（保持专注的）作表语！',
        explanation: 'stay focused 为高频地道搭配，意为“保持注意力集中”。',
        sourceTag: '海淀八上 U6 系表词形转换',
      },
    ],
  },
  U7: {
    id: 'syn-u7',
    title: '短文语篇构装 · Green Cities in 2046',
    sourceTag: '海淀八上 U7 语篇语法填空型',
    body:
      'What will city life look like in twenty years? Urban planners believe there {{1}} (be) cleaner skies and quieter streets across major cities. With smart electric trains, there will be {{2}} (few) private gas cars and much {{3}} (little) air pollution on busy avenues. Robots will handle heavy delivery boxes, so people will have extra time for art, sports, and community projects. Even better, rooftop gardens will make apartment blocks look {{4}} (green) than ever before.',
    questions: [
      {
        id: 'syn-u7-q1',
        prompt: '空 {{1}}（提示词 be）：选出最恰当的语篇形式',
        options: ['will be', 'will have', 'are', 'were'],
        answerIndex: 0,
        ruleHint: 'There be 的一般将来时固定为 There will be，绝不可写成 There will have！',
        explanation: '预测二十年后的城市，用 There will be，严禁与 have 混用。',
        sourceTag: '海淀八上 U7 There will be 铁律',
      },
      {
        id: 'syn-u7-q2',
        prompt: '空 {{2}}（提示词 few）：选出最恰当的语篇形式',
        options: ['few', 'fewer', 'less', 'fewest'],
        answerIndex: 1,
        ruleHint: 'private gas cars 是可数名词复数，“更少的燃油车”必须用 fewer！',
        explanation: '修饰可数名词复数 cars 的比较级用 fewer，不能用 less。',
        sourceTag: '西城八上 U7 fewer vs less',
      },
      {
        id: 'syn-u7-q3',
        prompt: '空 {{3}}（提示词 little）：选出最恰当的语篇形式',
        options: ['few', 'fewer', 'less', 'least'],
        answerIndex: 2,
        ruleHint: 'air pollution 是不可数名词，且前面有 much 修饰比较级，必须用 less！',
        explanation: 'pollution 为不可数名词，搭配 much 表达“少得多的空气污染”，选 less。',
        sourceTag: '海淀八上 U7 fewer vs less',
      },
      {
        id: 'syn-u7-q4',
        prompt: '空 {{4}}（提示词 green）：选出最恰当的语篇形式',
        options: ['green', 'greener', 'greenest', 'greenly'],
        answerIndex: 1,
        ruleHint: '系动词 look 后接形容词，且句尾有 than ever before 锁定比较级！',
        explanation: 'than ever before 提示用比较级，look greener 意为“看起来比以往更翠绿”。',
        sourceTag: '海淀八上 U7 比较级语境',
      },
    ],
  },
  U8: {
    id: 'syn-u8',
    title: '短文语篇构装 · Bridges Built by Respectful Words',
    sourceTag: '海淀八上 U8 语篇语法填空型',
    body:
      'Clear communication is one of the most valuable skills a teenager can develop. If you {{1}} (listen) carefully to your friend’s side of the story first, many silly arguments will disappear quickly. You will never know what someone truly feels {{2}} you ask with patience and kindness. It is always helpful {{3}} (repeat) the main point in your own words to make sure you understood correctly. Good listeners turn tense moments {{4}} lasting friendships.',
    questions: [
      {
        id: 'syn-u8-q1',
        prompt: '空 {{1}}（提示词 listen）：选出最恰当的语篇形式',
        options: ['listen', 'will listen', 'listened', 'are listening'],
        answerIndex: 0,
        ruleHint: 'if 条件状语从句铁律：主句用 will disappear，从句必须用一般现在时（主将从现）！',
        explanation: '主句是一般将来时，if 从句主语为 you，须用一般现在时 listen。',
        sourceTag: '海淀八上 U8 if 主将从现',
      },
      {
        id: 'syn-u8-q2',
        prompt: '空 {{2}}（条件连词）：选出最恰当的语篇填词',
        options: ['unless', 'if', 'because', 'so'],
        answerIndex: 0,
        ruleHint: 'unless = if ... not（除非你耐心善意地询问，否则你永远不会知道）。',
        explanation: '结合主句否定词 never，选条件连词 unless（除非）构成完整逻辑。',
        sourceTag: '西城八上 U8 unless 引导条件句',
      },
      {
        id: 'syn-u8-q3',
        prompt: '空 {{3}}（提示词 repeat）：选出最恰当的语篇形式',
        options: ['repeat', 'repeating', 'to repeat', 'repeated'],
        answerIndex: 2,
        ruleHint: '固定句型 It is + adj. + to do sth.（做某事是有帮助的）。',
        explanation: 'It 作形式主语，真正主语用不定式 to repeat。',
        sourceTag: '海淀八上 U8 形式主语句型',
      },
      {
        id: 'syn-u8-q4',
        prompt: '空 {{4}}（介词搭配）：选出最恰当的语篇填词',
        options: ['into', 'at', 'with', 'from'],
        answerIndex: 0,
        ruleHint: '高频动词短语 turn A into B（把 A 转化为 B）！',
        explanation: 'turn tense moments into lasting friendships 意为“化紧张时刻为长久友谊”。',
        sourceTag: '海淀八上高频动词搭配',
      },
    ],
  },
};

// ============================================================================
// PHASE 6: WRITTEN EXPRESSION · 5 IDIOMATIC SENTENCE CONSTRUCTIONS PER UNIT (10 PTS)
// ============================================================================

const WRITING_BUILDERS: Record<SectorId, ReadingExtraQ[]> = {
  G7: [
    {
      id: 'wr-b-g7-1',
      prompt: '电报首句构建：表达“制定清晰的每日计划帮助我稳步提升英语”，选出最地道准确的一句：',
      options: [
        'Making a clear daily plan helps me improve my English steadily.',
        'Make a clear daily plan help me improving my English steady.',
        'To making a clear daily plan helping me improve English.',
        'A clear daily plan is help me to steadily English.',
      ],
      answerIndex: 0,
      ruleHint: '动名词短语作主语谓语用单数 helps；help sb. (to) do sth. + 副词 steadily。',
      explanation: '动名词 Making ... 作主语，谓语用单数 helps，后接动词原形 improve 与副词 steadily。',
      sourceTag: '海淀七年级书面表达首句型',
    },
    {
      id: 'wr-b-g7-2',
      prompt: '细节描写构建：表达“我每天早晨花十五分钟大声朗读并拼写核心词”：',
      options: [
        'I spend fifteen minutes reading aloud and spelling key words every morning.',
        'I take fifteen minutes to reading aloud and spell key words every morning.',
        'I pay fifteen minutes reading aloud and spelling key words every morning.',
        'I cost fifteen minutes on read aloud and spelling key words every morning.',
      ],
      answerIndex: 0,
      ruleHint: '人作主语用 spend + time + doing sth.，and 前后并列 reading 和 spelling！',
      explanation: 'spend time doing sth. 且 and 连接两个并列动名词 reading 和 spelling，结构严谨。',
      sourceTag: '西城七年级 spend 句型造句',
    },
    {
      id: 'wr-b-g7-3',
      prompt: '错题习惯构建：表达“每当我在练习中出错，我都会立刻把它记进笔记本”：',
      options: [
        'Whenever I make a mistake in practice, I write it down in my notebook at once.',
        'Whenever I make a mistake in practice, I write down it in my notebook at once.',
        'Whenever I did a mistake in practice, I writing it down in my notebook.',
        'Because I make a mistake, so I write it down in my notebook at once.',
      ],
      answerIndex: 0,
      ruleHint: '代词 it 必须夹在动副短语中间：write it down（不能说 write down it）！',
      explanation: '代词作 write down 宾语须放中间（write it down），且不可同时用 because 和 so。',
      sourceTag: '海淀七年级动副短语语序',
    },
    {
      id: 'wr-b-g7-4',
      prompt: '过渡衔接构建：表达“起初这并不容易，但两周后我开始享受阅读故事了”：',
      options: [
        'It was not easy at first, but after two weeks I began to enjoy reading stories.',
        'Although it was not easy at first, but after two weeks I enjoyed read stories.',
        'It not easy at first, so after two weeks I begin enjoy reading stories.',
        'At first it is not easily, but two weeks ago I begin to read stories.',
      ],
      answerIndex: 0,
      ruleHint: 'although 与 but 不可连用；enjoy 后必须接动名词 reading！',
      explanation: 'A 项时态统一为一般过去时，but 转折清晰，enjoy reading 搭配完全正确。',
      sourceTag: '海淀七年级连词与动名词',
    },
    {
      id: 'wr-b-g7-5',
      prompt: '结尾升华构建：表达“只要我们坚持下去，每一小步都会汇聚成大进步”：',
      options: [
        'As long as we keep going, every small step will turn into great progress.',
        'As long as we will keep going, every small step turn into great progresses.',
        'If we kept going, every small steps will turning into great progress.',
        'Unless we keep going, every small step will turn into great progress.',
      ],
      answerIndex: 0,
      ruleHint: 'As long as 引导条件状语从句遵循“主将从现”，且 progress 为不可数名词！',
      explanation: '从句用一般现在时 keep going，主句用 will turn into，不可数名词 progress 不加 es。',
      sourceTag: '海淀七年级高分结尾句',
    },
  ],
  U1: [
    {
      id: 'wr-b-u1-1',
      prompt: '假期开头句：表达“去年暑假，我和家人去了云南一个宁静的古镇”：',
      options: [
        'Last summer vacation, my family and I went to a peaceful ancient town in Yunnan.',
        'Last summer vacation, my family and I go to a peace ancient town in Yunnan.',
        'In last summer vacation, I and my family went a peaceful town Yunnan.',
        'Last summer vacation, my family went to somewhere ancient town in Yunnan.',
      ],
      answerIndex: 0,
      ruleHint: 'Last summer vacation 前不加 in；一般过去时用 went；my family and I 符合英文礼貌语序。',
      explanation: 'A 项时间状语规范、过去时态准确、形容词 peaceful 修饰名词短语地道自然。',
      sourceTag: '海淀八上 U1 游记开头句',
    },
    {
      id: 'wr-b-u1-2',
      prompt: '景物感叹句：表达“清晨云海的壮丽风景真令我惊叹不已”：',
      options: [
        'The amazing landscape of the Sea of Clouds really took my breath away.',
        'The amazed landscape of the Sea of Clouds really took away my breathe.',
        'The amazing landscape of the Sea of Clouds was take my breath away.',
        'The landscape amazing really took my breath out.',
      ],
      answerIndex: 0,
      ruleHint: '修饰风景用 amazing；固定短语 take one’s breath away（breath 为名词）。',
      explanation: 'Unit 1 核心升级句型：took my breath away，搭配 amazing 修饰物准确地道。',
      sourceTag: '海淀八上 U1 核心短语升级',
    },
    {
      id: 'wr-b-u1-3',
      prompt: '不定代词细节句：表达“我们在集市上给朋友们买了一些特别的手工艺品”：',
      options: [
        'We bought something special at the local market for our friends.',
        'We bought special something at the local market for our friends.',
        'We buy anything special at the local market for our friends.',
        'We bought something specially at the local market to our friends.',
      ],
      answerIndex: 0,
      ruleHint: '形容词修饰复合不定代词必须后置：something special；肯定句用 something！',
      explanation: '肯定句中“特别的东西”写作 something special，buy sth. for sb. 介词用 for。',
      sourceTag: '西城八上 U1 形容词后置',
    },
    {
      id: 'wr-b-u1-4',
      prompt: '人物感受句：表达“尽管走了一整天，但没有一个人觉得无聊”：',
      options: [
        'Although we walked all day, no one felt bored at all.',
        'Although we walked all day, but no one felt boring at all.',
        'Because we walked all day, no one felt bored at all.',
        'Although we walked all day, nobody did not feel bored.',
      ],
      answerIndex: 0,
      ruleHint: 'Although 不与 but 连用；形容人“无聊”用 bored，no one 已表否定。',
      explanation: 'A 项兼顾让步连词规范、主语 no one 与 -ed 形容词 bored 的正确搭配。',
      sourceTag: '海淀八上 U1 让步与感受句',
    },
    {
      id: 'wr-b-u1-5',
      prompt: '游记结尾升华：表达“这次难忘的旅程提醒我要珍视自然与历史之美”：',
      options: [
        'This unforgettable journey reminded me to treasure the beauty of nature and history.',
        'This unforgettable journey reminded me treasuring the beauty of nature and history.',
        'This forgettable journey reminded me that treasure nature and history.',
        'This unforgettable journey was remind me to treasure beauty of nature.',
      ],
      answerIndex: 0,
      ruleHint: '固定结构 remind sb. to do sth.（提醒某人做某事）；unforgettable 表“难忘的”。',
      explanation: 'reminded me to treasure 准确表达“提醒我珍视”，是游记高分收尾句。',
      sourceTag: '海淀八上 U1 书面表达升华句',
    },
  ],
  U2: [
    {
      id: 'wr-b-u2-1',
      prompt: '礼貌请求句：表达“你能帮我把行李搬进客厅吗？”：',
      options: [
        'Could you please help me carry the luggage into the living room?',
        'Could you please helping me carry the luggages into living room?',
        'Could you please to help me carrying the luggage in the living room?',
        'Do you could help me carry the luggage into the living room?',
      ],
      answerIndex: 0,
      ruleHint: 'Could you please + 动词原形；luggage 为不可数名词，绝不加 s！',
      explanation: 'Could you please help me carry ... 语法地道且不可数名词 luggage 用法精准。',
      sourceTag: '海淀八上 U2 委婉请求造句',
    },
    {
      id: 'wr-b-u2-2',
      prompt: '家务协作句：表达“我认为与父母分担家务能帮助我们培养独立性”：',
      options: [
        'I believe sharing chores with parents helps us develop independence.',
        'I believe share chores with parents help us developing independent.',
        'I am believe sharing chores with parents helps us to independent.',
        'Sharing chores with parents helping us develop independence.',
      ],
      answerIndex: 0,
      ruleHint: '动名词 sharing chores 作宾语从句主语，谓语用单数 helps；develop 后接名词 independence。',
      explanation: 'A 项句式完整流畅，develop independence 为八上书面表达亮点词汇。',
      sourceTag: '西城八上 U2 观点论证句',
    },
    {
      id: 'wr-b-u2-3',
      prompt: '场景布置句：表达“我们用剪纸装饰了窗户，让房间看起来焕然一新”：',
      options: [
        'We decorated the windows with paper-cuts to make the room look brand-new.',
        'We decorated the windows by paper-cuts making the room looks brand-new.',
        'We decorate the windows with paper-cuts to make the room looking brand-new.',
        'We were decorated the windows with paper-cuts so that room brand-new.',
      ],
      answerIndex: 0,
      ruleHint: 'decorate A with B（用 B 装饰 A）；make sth. do（原形 look）！',
      explanation: 'decorate ... with ... 搭配不定式表目的 to make ... look，结构无懈可击。',
      sourceTag: '海淀八上 U2 动词搭配造句',
    },
    {
      id: 'wr-b-u2-4',
      prompt: '时间逻辑句：表达“爷爷直到亲眼看到我们安全进门才放下心来”：',
      options: [
        'Grandpa did not relax until he saw us walk safely through the door.',
        'Grandpa did not relaxed until he sees us walking safe through the door.',
        'Grandpa not relax until he saw us walked safely through the door.',
        'Grandpa relaxed not until he was seeing us safely the door.',
      ],
      answerIndex: 0,
      ruleHint: 'not ... until 与 see sb. do sth. 结合，did not 后接动词原形 relax！',
      explanation: 'A 项正确运用 did not relax until 和 see sb. do sth.，时态完全一致。',
      sourceTag: '海淀八上 U2 not...until 造句',
    },
    {
      id: 'wr-b-u2-5',
      prompt: '温情结尾句：表达“无论我们走多远，家永远是爱等待我们的港湾”：',
      options: [
        'No matter how far we travel, home is always the place where love waits for us.',
        'No matter what far we travel, home is always the place which love waits us.',
        'No matter how far do we travel, home always is where love waiting for us.',
        'However far we will travel, home is always a place wait for us.',
      ],
      answerIndex: 0,
      ruleHint: 'No matter how + 形容词/副词（how far）+ 陈述语序；wait for sb. 不可漏 for。',
      explanation: 'A 项兼具 No matter how far 状语从句与 where 引导定语从句，文采与语法兼得。',
      sourceTag: '海淀八上 U2 经典主题结尾',
    },
  ],
  U3: [
    {
      id: 'wr-b-u3-1',
      prompt: '人物对比句：表达“我的搭档比我更外向，而且在舞台上也更自信”：',
      options: [
        'My partner is more outgoing than me and feels more confident on stage.',
        'My partner is outgoinger than me and feels much confident on stage.',
        'My partner is more outgoing than I and feeling confidentest on stage.',
        'My partner more outgoing than me and more confident on stage.',
      ],
      answerIndex: 0,
      ruleHint: '多音节形容词 outgoing 与 confident 的比较级均在词前加 more。',
      explanation: 'A 项并列谓语 is ... and feels ... 结构完整，双比较级形态规范。',
      sourceTag: '海淀八上 U3 比较级造句',
    },
    {
      id: 'wr-b-u3-2',
      prompt: '同级比较句：表达“在团队合作中，认真倾听和提出创意一样重要”：',
      options: [
        'In teamwork, listening carefully is as important as sharing creative ideas.',
        'In teamwork, listen careful is as more important as sharing creative ideas.',
        'In teamwork, listening carefully is so important than sharing creative ideas.',
        'In teamwork, listening carefully is as important like share creative ideas.',
      ],
      answerIndex: 0,
      ruleHint: 'as + 形容词原级 + as，且前后并列动名词 listening ... 与 sharing ...！',
      explanation: 'A 项用动名词对称平衡，准确使用 as important as 同级比较。',
      sourceTag: '西城八上 U3 as...as 对称表达',
    },
    {
      id: 'wr-b-u3-3',
      prompt: '友谊金句构建：表达“真正的朋友总能激发出我内心最好的一面”：',
      options: [
        'A true friend always helps bring out the best in me.',
        'A true friend always helps bringing out best of me.',
        'A truly friend always help bring up the best in me.',
        'A true friend always helps to brings out the better in me.',
      ],
      answerIndex: 0,
      ruleHint: 'Unit 3 必背金句：bring out the best in sb.（激发出某人最好的一面）。',
      explanation: 'help (to) do sth. 搭配 bring out the best in me，原汁原味且无语法瑕疵。',
      sourceTag: '海淀八上 U3 课文核心金句',
    },
    {
      id: 'wr-b-u3-4',
      prompt: '异中求同句：表达“虽然我们在爱好上有所不同，但我们都重视彼此的坦诚”：',
      options: [
        'Although we are different in hobbies, both of us value honesty between friends.',
        'Although we are different in hobbies, but both of us values honesty.',
        'Because we have different hobbies, neither of us value honesty.',
        'Though we different in hobbies, all of us two value honesty.',
      ],
      answerIndex: 0,
      ruleHint: '两者“都”用 both of us（不用 all），谓语用复数 value，且 Although 不配 but！',
      explanation: 'A 项精确区分 both 与 all、正确使用复数谓语 value，逻辑清晰自然。',
      sourceTag: '海淀八上 U3 both of us 用法',
    },
    {
      id: 'wr-b-u3-5',
      prompt: '互动成长句：表达“当我们一起练习得越努力，我们的配合就越默契”：',
      options: [
        'The harder we practice together, the better we work as a team.',
        'The more hard we practice together, the gooder we work as a team.',
        'Harder we practice together, better we will work as a team.',
        'The hardest we practice together, the best we work as a team.',
      ],
      answerIndex: 0,
      ruleHint: '固定句型 The + 比较级..., the + 比较级...（越……就越……）！',
      explanation: 'hard 比较级为 harder，well 比较级为 better，前均须加定冠词 the。',
      sourceTag: '北京衔接 U3 越……越……句型',
    },
  ],
  U4: [
    {
      id: 'wr-b-u4-1',
      prompt: '自然之最句：表达“竹子是地球上生长最快的植物之一”：',
      options: [
        'Bamboo is one of the fastest-growing plants on Earth.',
        'Bamboo is one of the fastest-growing plant on Earth.',
        'Bamboo is one of fastest-growing plants on Earth.',
        'Bamboo is the most fast-growing plants on Earth.',
      ],
      answerIndex: 0,
      ruleHint: 'one of the + 形容词最高级 + 可数名词复数（plants）！',
      explanation: 'one of 后必有 the + 最高级 + 复数名词 plants，A 项三要素齐全。',
      sourceTag: '海淀八上 U4 one of 最高级',
    },
    {
      id: 'wr-b-u4-2',
      prompt: '生态关联句：表达“每一种动物和植物都在维护生态平衡中扮演重要角色”：',
      options: [
        'Every animal and plant plays an important role in keeping nature balanced.',
        'Every animal and plant play a important role in keep nature balance.',
        'Every animals and plants plays an important role on keeping nature balanced.',
        'Every animal and plant is play an important role in keeping nature balanced.',
      ],
      answerIndex: 0,
      ruleHint: 'every A and B 作主语谓语用单数 plays；play an important role in doing！',
      explanation: '主谓一致用 plays，固定搭配 play an important role in keeping 精准地道。',
      sourceTag: '西城八上 U4 生态核心表达',
    },
    {
      id: 'wr-b-u4-3',
      prompt: '环保呼吁句：表达“我们应当减少一次性塑料的使用，以保护海洋生物”：',
      options: [
        'We should cut down on single-use plastic in order to protect marine life.',
        'We should cut down on single-use plastic in order protect marine life.',
        'We should cutting down single-use plastic so that protect marine life.',
        'We should cut off single-use plastic for protect marine life.',
      ],
      answerIndex: 0,
      ruleHint: 'in order to + 动词原形表目的；cut down on 表示“减少……的使用”。',
      explanation: 'should 后接动词原形 cut down on，目的状语 in order to protect 衔接流畅。',
      sourceTag: '海淀八上 U4 环保写作句型',
    },
    {
      id: 'wr-b-u4-4',
      prompt: '反事实思考句：表达“如果没有蜜蜂和森林，我们的星球将会失去生机”：',
      options: [
        'Without bees and forests, our planet would lose much of its beauty and life.',
        'Without bees and forests, our planet losing much of its beauty and life.',
        'If no bees and forests, our planet will lost much of its beauty.',
        'Without bees and forests, our planet would to lose its beauty and life.',
      ],
      answerIndex: 0,
      ruleHint: 'Without 介词短语引出含蓄假设条件，主句用情态动词 would + 动词原形 lose。',
      explanation: 'Without ..., ... would lose ... 是生态主题写作的典型高分句式。',
      sourceTag: '海淀八上 U4 科普议论句',
    },
    {
      id: 'wr-b-u4-5',
      prompt: '行动倡议句：表达“从今天起，让我们采取小而切实的行动去守护大自然”：',
      options: [
        'Starting today, let us take small yet meaningful steps to protect nature.',
        'Start today, let us to take small yet meaningful steps protecting nature.',
        'Starting today, let us taking small meaningful steps for protect nature.',
        'Started today, let we take small yet meaningful step to protect nature.',
      ],
      answerIndex: 0,
      ruleHint: 'let us + 动词原形 take；take steps to do sth.（采取措施做某事）。',
      explanation: 'A 项祈使倡议有力、词汇 meaningful 凝练，符合书面表达收尾标准。',
      sourceTag: '海淀八上 U4 倡议书结尾句',
    },
  ],
  U5: [
    {
      id: 'wr-b-u5-1',
      prompt: '步骤顺序句：表达“首先把土豆洗净切块，然后把它们放进锅里煮十分钟”：',
      options: [
        'First, wash and cut the potatoes into pieces; then boil them in a pot for ten minutes.',
        'First, washing and cut the potato into pieces; then boiling them for ten minutes.',
        'Firstly, wash and cutting potatoes in pieces; then boil it in a pot ten minutes.',
        'First, to wash and cut potatoes into pieces; then boiled them in a pot.',
      ],
      answerIndex: 0,
      ruleHint: '祈使句步骤指令一律用动词原形（wash, cut, boil），复数 potatoes 用 them 指代！',
      explanation: '祈使句操作指令简洁明了，动词原形一致且复数代词 them 呼应准确。',
      sourceTag: '海淀八上 U5 祈使句步骤表达',
    },
    {
      id: 'wr-b-u5-2',
      prompt: '用量控制句：表达“加入两勺蜂蜜，并把所有食材轻轻搅拌均匀”：',
      options: [
        'Add two spoons of honey and mix all the ingredients together gently.',
        'Add two spoon of honeys and mix all ingredients together gentle.',
        'Adding two spoons of honey and mixing all the ingredients gentle.',
        'Add two spoons honey and to mix all the ingredients together gently.',
      ],
      answerIndex: 0,
      ruleHint: 'honey 不可数；“两勺”写作 two spoons of；副词 gently 修饰动词 mix！',
      explanation: 'A 项量词规范、副词 gently 精准，完整展现 U5 烹饪核心句型。',
      sourceTag: '西城八上 U5 量词与步骤句',
    },
    {
      id: 'wr-b-u5-3',
      prompt: '感叹赞美句：表达“这是多么香气四溢的一顿家常晚餐啊！”：',
      options: [
        'What a wonderful home-cooked dinner this is!',
        'How a wonderful home-cooked dinner this is!',
        'What wonderful home-cooked dinner this is!',
        'How wonderful a dinner home-cooked is this!',
      ],
      answerIndex: 0,
      ruleHint: 'What + a/an + 形容词 + 单数可数名词 + 主语 + 谓语（陈述语序 this is）！',
      explanation: '中心词 dinner 前有形容词修饰作单数可数，用 What a ... this is!。',
      sourceTag: '海淀八上 U5 感叹句造句',
    },
    {
      id: 'wr-b-u5-4',
      prompt: '情感连接句：表达“和家人一起下厨不仅充满乐趣，还能留下温暖回忆”：',
      options: [
        'Cooking with family is not only full of fun but also creates warm memories.',
        'Cook with family not only is fun but also creating warm memories.',
        'Cooking with family are not only fun and also create warm memories.',
        'To cooking with family is not only full of fun but also create memories.',
      ],
      answerIndex: 0,
      ruleHint: '动名词 Cooking ... 作主语，not only ... but also ... 后均用单数谓语 is / creates！',
      explanation: 'A 项主谓一致严密，not only ... but also ... 提升书面表达层次感。',
      sourceTag: '海淀八上 U5 高分并列句',
    },
    {
      id: 'wr-b-u5-5',
      prompt: '文化分享句：表达“分享一道亲手做的菜是结识新朋友的好方式”：',
      options: [
        'Sharing a homemade dish is a great way to make new friends.',
        'Share a homemade dish is a great way making new friends.',
        'Sharing a homemade dish are a great way for make new friends.',
        'Shared a homemade dish is a great way to making new friends.',
      ],
      answerIndex: 0,
      ruleHint: 'a great way to do sth.（做某事的好方式）搭配动名词主语 Sharing ... is。',
      explanation: 'A 项简洁地道，准确契合 U5 美食与文化交流主题。',
      sourceTag: '海淀八上 U5 主题总结句',
    },
  ],
  U6: [
    {
      id: 'wr-b-u6-1',
      prompt: '理想开头句：表达“我打算把每天的英语阅读坚持下来，为梦想打牢基础”：',
      options: [
        'I am going to keep up daily English reading to build a strong foundation for my dream.',
        'I going to keeping up daily English reading building a strong foundation.',
        'I am going to keep up daily English reading for build a strong foundation.',
        'I will going to keep up daily English reading to build my dream foundation.',
      ],
      answerIndex: 0,
      ruleHint: 'be going to + 动词原形（不能与 will 连用），目的状语用 to build！',
      explanation: 'A 项准确使用 be going to keep up 与目的不定式 to build，清晰有力。',
      sourceTag: '海淀八上 U6 计划开头句',
    },
    {
      id: 'wr-b-u6-2',
      prompt: '时间量化句：表达“我计划每周至少运动三次，以保持充沛精力”：',
      options: [
        'I plan to exercise at least three times a week to stay energetic.',
        'I plan exercising at least three time a week for stay energetic.',
        'I am plan to exercise at least three times a week staying energy.',
        'I plan to exercising three times every week to keep energetic.',
      ],
      answerIndex: 0,
      ruleHint: 'plan to do sth.；“至少每周三次”为 at least three times a week；stay + 形容词 energetic！',
      explanation: 'A 项完全满足 plan to do、频率复数 times 与系表结构 stay energetic。',
      sourceTag: '西城八上 U6 plan to do 造句',
    },
    {
      id: 'wr-b-u6-3',
      prompt: '方法落地句：表达“与其设定模糊的大口号，不如从明确可执行的小目标开始”：',
      options: [
        'Instead of setting vague goals, it is wiser to start with clear and achievable steps.',
        'Instead of set vague goals, it is wiser starting with clear achievable steps.',
        'Instead setting vague goals, it is more wise to start clear steps.',
        'Instead of setting vague goals, that is wiser to start with clear steps.',
      ],
      answerIndex: 0,
      ruleHint: 'Instead of + 动名词 setting；It is + 比较级 wiser + to do sth.！',
      explanation: 'A 项用 Instead of doing 对比 + It is wiser to do，非常符合高分写作标准。',
      sourceTag: '海淀八上 U6 国际高衔接句型',
    },
    {
      id: 'wr-b-u6-4',
      prompt: '自我监督句：表达“写下每周计划并自我复盘能帮我养成自律习惯”：',
      options: [
        'Writing down weekly plans and reviewing them myself helps me build self-discipline.',
        'Write down weekly plans and review them by I help me build self-discipline.',
        'Writing down weekly plans and reviewing it myself helps me building discipline.',
        'Wrote down weekly plans and reviewing them myself help me build discipline.',
      ],
      answerIndex: 0,
      ruleHint: 'and 前后并列动名词 Writing 和 reviewing，plans 用复数代词 them 指代！',
      explanation: 'A 项将整体动作视作单数主语搭配 helps，代词 them 与反身代词 myself 用法严谨。',
      sourceTag: '海淀八上 U6 动名词主语',
    },
    {
      id: 'wr-b-u6-5',
      prompt: '决心收尾句：表达“我相信只要坚持不懈，我的目标终将实现”：',
      options: [
        'I believe my goals will come true as long as I stick to them.',
        'I believe my goals will coming true as long as I will stick to them.',
        'I am believe my goals come true as long as I stick with it.',
        'I believe my goals will come truly if I sticking to them.',
      ],
      answerIndex: 0,
      ruleHint: 'come true（实现，不用 truly）；as long as 从句“主将从现”用 stick to them！',
      explanation: 'A 项地道呈现 come true、主将从现与固定搭配 stick to them。',
      sourceTag: '海淀八上 U6 经典决心结尾',
    },
  ],
  U7: [
    {
      id: 'wr-b-u7-1',
      prompt: '未来展望句：表达“二十年后，城市里的绿色公园将会更多，空气污染将会更少”：',
      options: [
        'In twenty years, there will be more green parks and less air pollution in cities.',
        'After twenty years, there will have more green parks and fewer air pollution.',
        'In twenty years, there will be more green parks and fewer air pollution in cities.',
        'Before twenty years, there are going to have more parks and less pollution.',
      ],
      answerIndex: 0,
      ruleHint: '“二十年后”搭配将来时用 in twenty years；There will be；不可数 pollution 用 less！',
      explanation: 'A 项四大高频点（in + 时间段、There will be、more parks、less pollution）全部命中。',
      sourceTag: '海淀八上 U7 未来预测核心句',
    },
    {
      id: 'wr-b-u7-2',
      prompt: '人机协作句：表达“智能机器人将会协助处理繁重工作，但无法取代人类的创造力”：',
      options: [
        'Smart robots will help with heavy work, yet they cannot replace human creativity.',
        'Smart robots will helping heavy work, yet they cannot instead human creativity.',
        'Smart robots are help with heavy work, but they cannot replacing creativity.',
        'Although smart robots will help heavy work, but they cannot replace creativity.',
      ],
      answerIndex: 0,
      ruleHint: 'replace 为动词“取代”（instead 是副词，不可作谓语）；情态动词后接原形！',
      explanation: 'A 项用 yet 衔接自然，准确使用动词 replace 表达“无法取代创造力”。',
      sourceTag: '西城八上 U7 replace 动词用法',
    },
    {
      id: 'wr-b-u7-3',
      prompt: '科技生活句：表达“得益于清洁能源，人们将能够乘坐静音高速列车出行”：',
      options: [
        'Thanks to clean energy, people will be able to travel on quiet high-speed trains.',
        'Thanks for clean energy, people will can travel on quiet high-speed trains.',
        'Thank to clean energy, people will able to traveling on high-speed trains.',
        'Thanks to clean energy, people could be able to traveled on fast trains.',
      ],
      answerIndex: 0,
      ruleHint: 'Thanks to（多亏了）；will 不能与 can 连用，必须用 will be able to！',
      explanation: 'will be able to do 是表达“将来能够”的标准写法，Thanks to 引出原因地道。',
      sourceTag: '海淀八上 U7 will be able to',
    },
    {
      id: 'wr-b-u7-4',
      prompt: '学习价值句：表达“这就是为什么青少年需要同时打牢知识基础并培养独立思考”：',
      options: [
        'That is why teenagers need to build strong foundations and think independently.',
        'That is because teenagers need building strong foundations and think independent.',
        'That is why teenagers needed to build strong foundations and thinking independently.',
        'This is what teenagers need to build strong foundations and independently think.',
      ],
      answerIndex: 0,
      ruleHint: 'That is why + 结果句；need to do A and (to) do B 平行原形 + 副词 independently！',
      explanation: 'A 项平行结构 build ... and think independently 工整流畅。',
      sourceTag: '海淀八上 U7 议论文高分句',
    },
    {
      id: 'wr-b-u7-5',
      prompt: '未来愿景结尾：表达“如果我们今天就开始学习并创新，我们定能塑造更美好的明天”：',
      options: [
        'If we start learning and creating today, we will surely shape a brighter tomorrow.',
        'If we will start learning and creating today, we surely shape a brighter tomorrow.',
        'If we started learn and create today, we will shape a more bright tomorrow.',
        'Unless we start learning today, we will surely shape a brighter tomorrow.',
      ],
      answerIndex: 0,
      ruleHint: 'if 主将从现：从句一般现在时 start learning and creating，主句 will shape！',
      explanation: 'A 项兼顾条件状语从句主将从现与动名词并列，结尾昂扬有力。',
      sourceTag: '海淀八上 U7 未来愿景结尾',
    },
  ],
  U8: [
    {
      id: 'wr-b-u8-1',
      prompt: '沟通原则句：表达“如果你和朋友产生误会，冷静地面对面交谈往往最有效”：',
      options: [
        'If you have a misunderstanding with a friend, a calm face-to-face talk often works best.',
        'If you will have a misunderstanding with a friend, a calm talk working best.',
        'If you had a misunderstanding with a friend, a calm talk will works best.',
        'Unless you have a misunderstanding, a calm face-to-face talk works best.',
      ],
      answerIndex: 0,
      ruleHint: '表达普遍规律时，if 条件句可主从均用一般现在时（have / works best）。',
      explanation: 'A 项语意精准、face-to-face talk 与 works best 表达非常地道。',
      sourceTag: '海淀八上 U8 沟通主题首句',
    },
    {
      id: 'wr-b-u8-2',
      prompt: '礼貌倾听句：表达“保持微笑并认真倾听会让对方感到被尊重”：',
      options: [
        'Keeping a warm smile and listening sincerely will make others feel respected.',
        'Keep a warm smile and listen sincere will make others to feel respecting.',
        'Keeping a warm smile and listening sincerely will make others feeling respect.',
        'Kept a warm smile and listened sincerely makes others feel respected.',
      ],
      answerIndex: 0,
      ruleHint: 'make sb. feel + 形容词/过去分词 respected（感到被尊重），不加 to！',
      explanation: 'A 项动名词主语对称，make others feel respected 精准表达“让人倍感尊重”。',
      sourceTag: '西城八上 U8 make sb. feel 表达',
    },
    {
      id: 'wr-b-u8-3',
      prompt: '邀请函核心句：表达“我谨代表班级诚挚邀请你参加周五下午的英语科创分享会”：',
      options: [
        'I would like to sincerely invite you to join our English science sharing event on Friday afternoon.',
        'I would like sincerely inviting you join our English science event in Friday afternoon.',
        'I want invite you to joining our English science event at Friday afternoon.',
        'I would like to invite you joining our English science event on Friday afternoon.',
      ],
      answerIndex: 0,
      ruleHint: 'invite sb. to do sth.；具体某天下午用介词 on（on Friday afternoon）！',
      explanation: 'A 项完整命中 would like to invite sb. to do 与具体日期下午介词 on。',
      sourceTag: '海淀八上 U8 邀请函必背句型',
    },
    {
      id: 'wr-b-u8-4',
      prompt: '条件回复句：表达“如果你能前来参加，请在本周三之前给我回复”：',
      options: [
        'If you can come, please reply to me before this Wednesday.',
        'If you will can come, please reply me before this Wednesday.',
        'If you can coming, please replying to me before this Wednesday.',
        'Unless you can come, please reply to me before this Wednesday.',
      ],
      answerIndex: 0,
      ruleHint: 'reply 是不及物动词，“回复某人”必加 to（reply to me）；祈使句用原形！',
      explanation: 'A 项规范运用 if 条件句 + 祈使句 + reply to sb. 固定搭配。',
      sourceTag: '海淀八上 U8 邀请函回复句',
    },
    {
      id: 'wr-b-u8-5',
      prompt: '期盼收尾句：表达“我们热切期盼早日收到你的来信并见到你”：',
      options: [
        'We are looking forward to hearing from you and seeing you soon.',
        'We are looking forward to hear from you and see you soon.',
        'We look forward to heard from you and seeing you soon.',
        'We are looking forward for hearing from you and seeing you soon.',
      ],
      answerIndex: 0,
      ruleHint: 'look forward to 中的 to 是介词，后接动名词 hearing 和 seeing！',
      explanation: 'look forward to doing sth. 是初中最高频书信结尾陷阱，A 项前后动名词完全一致。',
      sourceTag: '海淀八上 U8 书信结尾高频考点',
    },
  ],
};

// ============================================================================
// PHASE 1 SECTOR-SPECIFIC LISTENING SUPPLEMENTS (9 UNITS × 2 = 18 AUDIO ITEMS)
// Merged with `getListeningComprehensivePool()` (56 items) per stage band!
// ============================================================================

const SECTOR_LISTENING_SUPPLEMENTS: Record<SectorId, ListeningSupplementItem[]> = {
  G7: [
    {
      id: 'ulst-g7-1',
      prompt: 'When will the robotics club open show begin this Sunday?',
      options: ['At 8:30 a.m.', 'At 9:00 a.m.', 'At 9:30 a.m.', 'At 10:15 a.m.'],
      answerIndex: 2,
      ruleHint: '捕捉时间数字关键词：open show at nine thirty。',
      explanation: '对话提到本周日上午 9:30 机器人社团将举办开放展示。',
      audioTextEn:
        'Hi, Owen! Are you free this Sunday morning? Our school robotics club will hold an open show at nine thirty in the science hall. Let us meet at the gate at nine fifteen.',
      audioTranscriptZh: '嗨，欧文！这周日上午有空吗？我们学校机器人社团九点半在科学馆举办开放展，我们九点一刻在大门口见吧。',
      sourceTag: '海淀七年级时间辨析听力',
    },
    {
      id: 'ulst-g7-2',
      prompt: 'How does Anna usually go to the community library on weekends?',
      options: ['By underground.', 'By bike.', 'By school bus.', 'On foot.'],
      answerIndex: 1,
      ruleHint: '注意区分下雨天坐地铁与平时骑车的条件对比！',
      explanation: 'Anna 明确说平时周末骑车去图书馆，只有雨雪天才改乘地铁。',
      audioTextEn:
        'Boy: Anna, do you take the subway to the community library every weekend? Girl: Only when it rains or snows. Usually I ride my bike there because it takes just twelve minutes.',
      audioTranscriptZh: '男：安娜，你每个周末都坐地铁去社区图书馆吗？女：只有下雨或下雪时才坐。通常我都骑自行车去，只要十二分钟。',
      sourceTag: '西城七年级交通方式陷阱听力',
    },
  ],
  U1: [
    {
      id: 'ulst-u1-1',
      prompt: 'What did the boy buy for his mother during his Yunnan trip?',
      options: ['A wooden postcard.', 'A silk scarf.', 'A box of black tea.', 'A silver notebook.'],
      answerIndex: 1,
      ruleHint: '分辨“给朋友买茶叶”与“给妈妈买丝巾”的对象对应！',
      explanation: '男生说给朋友带了普洱茶，给妈妈挑了一条漂亮的丝巾。',
      audioTextEn:
        'Girl: Did you buy anything special in Yunnan? Boy: Yes! I bought a tin of local tea for my best friend and chose a soft silk scarf for my mother.',
      audioTranscriptZh: '女：你在云南买了什么特别的纪念品吗？男：买了！我给最好的朋友买了一罐当地茶叶，给妈妈挑了一条柔软的丝巾。',
      sourceTag: '海淀八上 U1 假期购物听力',
    },
    {
      id: 'ulst-u1-2',
      prompt: 'Why did the family stay inside the mountain inn on Tuesday afternoon?',
      options: [
        'Because the cable car was under repair.',
        'Because a sudden heavy rain started.',
        'Because the boy felt sick after lunch.',
        'Because they forgot their trail map.',
      ],
      answerIndex: 1,
      ruleHint: '听清周二下午改变计划的直接天气原因。',
      explanation: '播报说明周二下午突降大雨，因此全家留在山间客栈喝热汤读游记。',
      audioTextEn:
        'On Tuesday morning we climbed halfway up the valley under blue skies. However, a sudden heavy rain started right after noon, so our family stayed inside the cozy mountain inn and drank warm soup.',
      audioTranscriptZh: '周二上午我们在蓝天下爬到了山谷半山腰。然而午后突降大雨，所以我们一家待在温暖的山间客栈里喝热汤。',
      sourceTag: '海淀八上 U1 独白细节听力',
    },
  ],
  U2: [
    {
      id: 'ulst-u2-1',
      prompt: 'Which chore will the boy do before Grandma arrives?',
      options: [
        'Sweep the living room floor.',
        'Cook the vegetable soup.',
        'Wash the balcony curtains.',
        'Buy fruit at the supermarket.',
      ],
      answerIndex: 0,
      ruleHint: '区分妈妈已经做的事与请男生帮忙做的事！',
      explanation: '妈妈说自己已经在熬汤，请男生帮忙扫一下客厅地板。',
      audioTextEn:
        'Mom: Grandma will arrive in forty minutes. I am already cooking the vegetable soup. Could you please sweep the living room floor? Boy: Sure, Mom, I will finish it right away!',
      audioTranscriptZh: '妈妈：奶奶四十分钟后就到了。我已经在煮蔬菜汤了，你能帮忙扫一下客厅地板吗？男：没问题妈妈，我马上搞定！',
      sourceTag: '海淀八上 U2 家务请求听力',
    },
    {
      id: 'ulst-u2-2',
      prompt: 'How long did the train ride to the village take?',
      options: ['Two hours.', 'Three hours.', 'Four hours.', 'Five hours.'],
      answerIndex: 2,
      ruleHint: '注意听清“高铁 4 小时 + 公交 30 分钟”的数字区分！',
      explanation: '独白说明乘高铁花了四个小时，接着又坐了三十分钟公交车才到外婆村口。',
      audioTextEn:
        'Last winter holiday, we took a high-speed train for four hours and then rode a local bus for thirty minutes to reach our grandparents’ village in the hills.',
      audioTranscriptZh: '去年寒假，我们先坐了四个小时高铁，又坐了三十分钟乡村公交才抵达山里的外公外婆村。',
      sourceTag: '西城八上 U2 时间数字听力',
    },
  ],
  U3: [
    {
      id: 'ulst-u3-1',
      prompt: 'How is Lucas different from his twin brother Leo?',
      options: [
        'Lucas is much taller than Leo.',
        'Lucas is quieter and enjoys chess.',
        'Lucas plays basketball louder than Leo.',
        'Lucas dislikes reading science magazines.',
      ],
      answerIndex: 1,
      ruleHint: '抓住 while 引出的双胞胎性格与爱好对照！',
      explanation: '对话说明 Leo 爱打篮球很外向，而 Lucas 更安静、喜欢下国际象棋。',
      audioTextEn:
        'Girl: Are you and your twin brother alike, Leo? Boy: Not really. I am outgoing and love basketball, while Lucas is quieter and enjoys playing chess in the library.',
      audioTranscriptZh: '女：利奥，你和你的双胞胎兄弟性格像吗？男：不太一样。我比较外向爱打篮球，而卢卡斯更安静，喜欢在图书馆下棋。',
      sourceTag: '海淀八上 U3 人物对比听力',
    },
    {
      id: 'ulst-u3-2',
      prompt: 'Who won first prize in the school English speech contest?',
      options: ['Only Clara.', 'Only Jason.', 'Clara and Jason as a team.', 'Their class monitor.'],
      answerIndex: 2,
      ruleHint: '听清结尾结果：两人搭档合作拿下了团队一等奖！',
      explanation: '播报指出 Clara 擅长写稿、Jason 语音清晰，两人联手拿下了小组一等奖。',
      audioTextEn:
        'Clara writes clearer scripts than anyone in our grade, and Jason speaks with bright energy. Together they teamed up for the English speech showcase and won first prize!',
      audioTranscriptZh: '克拉拉写稿比年级任何人都清晰，杰森发言充满感染力。两人联手参加英语演讲展示，一举斩获一等奖！',
      sourceTag: '海淀八上 U3 协作故事听力',
    },
  ],
  U4: [
    {
      id: 'ulst-u4-1',
      prompt: 'Which animal exhibit will the class visit first at the nature museum?',
      options: ['The polar bear hall.', 'The blue whale gallery.', 'The golden bamboo garden.', 'The butterfly dome.'],
      answerIndex: 1,
      ruleHint: '听清顺序词 First 与 After lunch 的先后安排！',
      explanation: '导览通知说明上午十点先参观蓝鲸展厅，午饭后再去蝴蝶温室。',
      audioTextEn:
        'Attention, Grade Eight explorers! First, we will visit the blue whale gallery at ten o’clock to see the largest mammal on Earth. After lunch, we will head to the butterfly dome.',
      audioTranscriptZh: '八年级探索者请注意！十点我们首先参观蓝鲸展厅，了解地球上最大的哺乳动物；午饭后再前往蝴蝶穹顶温室。',
      sourceTag: '海淀八上 U4 场馆顺序听力',
    },
    {
      id: 'ulst-u4-2',
      prompt: 'How tall can certain kinds of bamboo grow in a single day?',
      options: ['Almost one meter.', 'Almost five meters.', 'Only two centimeters.', 'Ten meters.'],
      answerIndex: 0,
      ruleHint: '捕捉关键数量短语 almost one meter in a single day。',
      explanation: '科普录音明确指出某些品种的竹子一天之内几乎能长高一米。',
      audioTextEn:
        'Did you know that bamboo is not a tree but a giant grass? Some species can grow almost one meter in a single day, making it one of the fastest-growing plants on Earth.',
      audioTranscriptZh: '你知道竹子其实不是树而是巨型草本植物吗？有些品种一天几乎能长高一米，是地球上生长最快的植物之一。',
      sourceTag: '西城八上 U4 科普数据听力',
    },
  ],
  U5: [
    {
      id: 'ulst-u5-1',
      prompt: 'How much yogurt do the speakers need for the fruit salad?',
      options: ['Half a cup.', 'One full cup.', 'Two cups.', 'Three spoons.'],
      answerIndex: 1,
      ruleHint: '注意对话中的数量修正：起初说半杯，随后改成满满一杯！',
      explanation: '女生先问是不是半杯酸奶，男生纠正说水果很多，需要满满一杯（one full cup）。',
      audioTextEn:
        'Girl: Should I pour half a cup of yogurt over the apples and strawberries? Boy: We cut a lot of fruit today, so let us use one full cup of yogurt and one spoon of honey.',
      audioTranscriptZh: '女：我要往苹果和草莓上倒半杯酸奶吗？男：今天水果切得挺多，咱们用满满一杯酸奶再加一勺蜂蜜吧。',
      sourceTag: '海淀八上 U5 数量修正听力',
    },
    {
      id: 'ulst-u5-2',
      prompt: 'How long should the pumpkin pie bake in the oven?',
      options: ['Fifteen minutes.', 'Twenty-five minutes.', 'Forty minutes.', 'One hour.'],
      answerIndex: 2,
      ruleHint: '分清“预热十分钟”与“烘烤四十分钟”的区别！',
      explanation: '步骤提示先预热烤箱十分钟，再把南瓜派放进去烘烤四十分钟。',
      audioTextEn:
        'Before baking Grandma’s pumpkin pie, heat the oven for ten minutes. Then place the pie inside and bake it for forty minutes until the crust turns golden brown.',
      audioTranscriptZh: '烤外婆的南瓜派之前，先预热烤箱十分钟。然后放入南瓜派烘烤四十分钟，直到派皮呈金黄色。',
      sourceTag: '西城八上 U5 烹饪时长听力',
    },
  ],
  U6: [
    {
      id: 'ulst-u6-1',
      prompt: 'What is Sophie’s main resolution for the new semester?',
      options: [
        'To learn how to play the violin.',
        'To swim twice every week and sleep earlier.',
        'To join the school cooking club.',
        'To collect fifty science fiction novels.',
      ],
      answerIndex: 1,
      ruleHint: '听清 Sophie 放弃旧想法后最终确定的具体计划！',
      explanation: 'Sophie 表示今年核心目标是每周游泳两次并且每晚早点睡觉。',
      audioTextEn:
        'Boy: What is your main resolution for this new term, Sophie? Girl: Last year I wanted to learn the violin, but this term I am going to swim twice every week and go to bed before ten.',
      audioTranscriptZh: '男：索菲，你这学期最主要的新计划是什么？女：去年我想学小提琴，但这学期我打算每周游两次泳并且十点前睡觉。',
      sourceTag: '海淀八上 U6 目标计划听力',
    },
    {
      id: 'ulst-u6-2',
      prompt: 'Why does the speaker recommend sharing your goal with a friend?',
      options: [
        'Because friends can do the homework for you.',
        'Because it makes keeping the goal much more likely.',
        'Because teachers require every student to write posters.',
        'Because it finishes a thirty-day plan in one week.',
      ],
      answerIndex: 1,
      ruleHint: '捕捉关键词 much more likely to keep your promise。',
      explanation: '播报指出把小目标写下来并和伙伴互相打卡，会让坚持下去的概率大幅提升。',
      audioTextEn:
        'Writing down a clear weekly goal is a smart first step. When you share your checklist with a supportive friend or parent, you are much more likely to keep your promise all month.',
      audioTranscriptZh: '写下清晰的每周目标是聪明的第一步。当你把清单分享给支持你的朋友或家长时，你坚持满一个月的可能性会大得多。',
      sourceTag: '海淀八上 U6 方法独白听力',
    },
  ],
  U7: [
    {
      id: 'ulst-u7-1',
      prompt: 'What does the girl predict about future city buses?',
      options: [
        'They will fly through space stations.',
        'They will run quietly on clean solar electricity.',
        'They will disappear completely in five years.',
        'They will only carry heavy robot boxes.',
      ],
      answerIndex: 1,
      ruleHint: '听清 run quietly on clean solar electricity 核心短语。',
      explanation: '女生预测未来城市公交将使用清洁太阳能电力，安静行驶、减少污染。',
      audioTextEn:
        'Boy: How do you think people will travel around Beijing in twenty forty-six? Girl: I think city buses will run quietly on clean solar electricity, so there will be far less noise and smoke.',
      audioTranscriptZh: '男：你觉得 2046 年大家在北京怎么出行？女：我觉得城市公交都会用清洁太阳能电力安静行驶，噪音和尾气都会少得多。',
      sourceTag: '海淀八上 U7 未来交通听力',
    },
    {
      id: 'ulst-u7-2',
      prompt: 'Which human ability does the science speaker say robots cannot easily copy?',
      options: [
        'Counting one thousand numbers fast.',
        'Checking spelling errors in seconds.',
        'Warm empathy and original creative ideas.',
        'Sorting heavy shipping boxes in warehouses.',
      ],
      answerIndex: 2,
      ruleHint: '听清转折词 However 之后强调的人类独特优势！',
      explanation: '讲者说明机器擅长高速计算和搬运，但温暖的共情力与原创创造力难以被替代。',
      audioTextEn:
        'Smart machines can count thousands of numbers and check spelling errors in seconds. However, warm empathy and original creative ideas remain uniquely human strengths.',
      audioTranscriptZh: '智能机器几秒内就能完成海量运算和拼写检查。然而，温暖的共情力与原创创造力依然是人类独一无二的优势。',
      sourceTag: '西城八上 U7 科技思辨听力',
    },
  ],
  U8: [
    {
      id: 'ulst-u8-1',
      prompt: 'When will the school tech debate event take place?',
      options: [
        'On Wednesday afternoon at 3:30.',
        'On Thursday morning at 9:00.',
        'On Friday afternoon at 4:00.',
        'On Saturday evening at 6:00.',
      ],
      answerIndex: 2,
      ruleHint: '分辨“周三前回复”与“周五下午 4 点举办”两个时间点！',
      explanation: '邀请语音写明活动在周五下午四点于报告厅举行，周三前回复即可。',
      audioTextEn:
        'Hello, Max! Our English club is hosting a youth tech debate on Friday afternoon at four o’clock in the main hall. If you can join us, please reply before Wednesday.',
      audioTranscriptZh: '你好麦克斯！我们英语社将于周五下午四点在主报告厅举办青少年科技辩论赛。如果你能参加，请在周三前回复。',
      sourceTag: '海淀八上 U8 活动邀约时间陷阱',
    },
    {
      id: 'ulst-u8-2',
      prompt: 'What advice does the counselor give when two friends disagree?',
      options: [
        'Send angry messages immediately.',
        'Take a deep breath and talk calmly face to face.',
        'Stop speaking to each other for a month.',
        'Ask twenty classmates to vote online.',
      ],
      answerIndex: 1,
      ruleHint: '听清 Instead 之后给出的积极沟通建议。',
      explanation: '辅导员建议不要冲动发消息，而应先深呼吸再面对面冷静交谈。',
      audioTextEn:
        'If you disagree with a close friend, avoid typing angry messages on your phone. Instead, take a deep breath and have a calm face-to-face talk after school.',
      audioTranscriptZh: '如果你和好朋友产生分歧，避免在手机上发气话。相反，先深呼吸，放学后面谈冷静沟通。',
      sourceTag: '海淀八上 U8 沟通建议听力',
    },
  ],
};

// ============================================================================
// CHILD-SAFE COPY SANITIZER & SECTOR CURRICULUM MAPPING
// ============================================================================

const EMOJI_STRIP_RE = /\p{Extended_Pictographic}/gu;

function sanitizeChildMissionText(raw: string): string {
  return (raw || '')
    .replace(EMOJI_STRIP_RE, '')
    .replace(/期末考试|模拟考试|中考真题|期末统考|期中考试|英语考试|考试/g, '实战检阅')
    .replace(/期末|中考|统考|大考|模考/g, '阶段实战')
    .replace(/真题/g, '高频题型')
    .replace(/试卷|考卷/g, '任务卷')
    .replace(/考场/g, '演练场')
    .replace(/分数线|及格线/g, '达标线')
    .replace(/三角洲行动|三角洲/g, '苍穹行动')
    .replace(/哈夫币/g, '星盾币')
    .replace(/零号大坝/g, '沧澜水坝')
    .replace(/长弓古镇|长弓溪谷/g, '翠岭溪谷')
    .replace(/巴克什安全屋|巴克什/g, '赤沙古城')
    .replace(/航天基地/g, '星港基地')
    .replace(/青金石/g, '星蓝晶石')
    .replace(/附魔词典台/g, '星纹词典台')
    .replace(/王者荣耀/g, '星穹竞技')
    .replace(/Minecraft|我的世界/gi, '星域工坊')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const SECTOR_GRAMMAR_MAP: Record<SectorId, { primary: string[]; prereq: string[] }> = {
  G7: {
    primary: [
      'gram-pre-01',
      'gram-pre-02',
      'gram-pre-03',
      'gram-pre-04',
      'gram-pre-05',
      'gram-pre-06',
    ],
    prereq: [
      'gram-pre-07',
      'gram-pre-08',
      'gram-pre-09',
      'gram-pre-10',
      'gram-pre-11',
      'gram-pre-12',
    ],
  },
  U1: { primary: ['g8a-u1'], prereq: ['gram-pre-08', 'gram-pre-02'] },
  U2: { primary: ['g8a-u2'], prereq: ['gram-pre-09', 'gram-pre-06'] },
  U3: { primary: ['g8a-u3'], prereq: ['gram-pre-11', 'gram-pre-03'] },
  U4: { primary: ['g8a-u4'], prereq: ['g8a-u3', 'gram-pre-11'] },
  U5: { primary: ['g8a-u5'], prereq: ['gram-pre-01', 'gram-pre-05'] },
  U6: { primary: ['g8a-u6'], prereq: ['gram-pre-10', 'gram-pre-12'] },
  U7: { primary: ['g8a-u7'], prereq: ['g8a-u6', 'gram-pre-05'] },
  U8: { primary: ['g8a-u8'], prereq: ['g8a-u7', 'gram-pre-10'] },
};

const SECTOR_LISTENING_BANDS: Record<SectorId, ListeningStageBand[]> = {
  G7: ['g7a', 'g7b', 'comprehensive'],
  U1: ['g8a_1_4', 'g7b', 'comprehensive'],
  U2: ['g8a_1_4', 'g7b', 'comprehensive'],
  U3: ['g8a_1_4', 'comprehensive', 'g7b'],
  U4: ['g8a_1_4', 'comprehensive', 'g8a_5_8'],
  U5: ['g8a_5_8', 'comprehensive', 'g8a_1_4'],
  U6: ['g8a_5_8', 'comprehensive', 'g8a_1_4'],
  U7: ['g8a_5_8', 'comprehensive', 'g8a_1_4'],
  U8: ['g8a_5_8', 'comprehensive', 'g8a_1_4'],
};

const SECTOR_UNIT_LABEL_CLEAN: Record<SectorId, { unitTitle: string; codename: string }> = {
  G7: { unitTitle: '七年级核心筑基 · 沧澜水坝全套行动', codename: '苍澜初战 · 100分综合战役' },
  U1: { unitTitle: '八上 Unit 1 · 翠岭古镇假期远征', codename: '云海远征 · 100分综合战役' },
  U2: { unitTitle: '八上 Unit 2 · 赤沙安全屋家园整备', codename: '家园防线 · 100分综合战役' },
  U3: { unitTitle: '八上 Unit 3 · 双子雷达站人物对决', codename: '双子对决 · 100分综合战役' },
  U4: { unitTitle: '八上 Unit 4 · 雨林生态秘境勘探', codename: '生态纪录 · 100分综合战役' },
  U5: { unitTitle: '八上 Unit 5 · 前线补给厨房配方战', codename: '星厨指令 · 100分综合战役' },
  U6: { unitTitle: '八上 Unit 6 · 蓝图指挥室成长规划', codename: '破晓蓝图 · 100分综合战役' },
  U7: { unitTitle: '八上 Unit 7 · 星港基地未来推演', codename: '星港2046 · 100分综合战役' },
  U8: { unitTitle: '八上 Unit 8 · 绝密通信塔沟通终战', codename: '终极通联 · 100分综合战役' },
};

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function normalizeSectorId(sectorId?: string | SectorId): SectorId {
  const upper = String(sectorId || 'U1')
    .trim()
    .toUpperCase();
  if (ALL_SECTORS.includes(upper as SectorId)) {
    return upper as SectorId;
  }
  return 'U1';
}

function toFourOptions(opts: string[]): [string, string, string, string] {
  const padded = opts.slice(0, 4);
  while (padded.length < 4) {
    padded.push(`Option ${padded.length + 1}`);
  }
  return [padded[0], padded[1], padded[2], padded[3]];
}

// ============================================================================
// CORE 100-POINT FULL-UNIT MISSION GENERATOR (6 SECTIONS · 41 ITEMS · 100 PTS)
// ============================================================================

export function generateUnitFullMission(
  accountId: string,
  rawSectorId: SectorId,
  sessionNonce?: number,
  timeLimitSec?: number
): UnitFullMissionPaper {
  const sectorId = normalizeSectorId(rawSectorId);
  const safeAccount = sanitizeAccountId(accountId);
  const records = loadUnitMissionRecords(safeAccount);
  const priorAttempts = (records[sectorId] || []).length;
  const variantNum = priorAttempts + 1;
  const nonce = sessionNonce ?? Date.now() + variantNum * 977;
  const resolvedTimeLimitSec =
    typeof timeLimitSec === 'number' && Number.isFinite(timeLimitSec) && timeLimitSec > 0
      ? Math.max(60, Math.min(7200, Math.round(timeLimitSec)))
      : loadUnitMissionTimeLimitMin() * 60;

  // ---------- Phase 1: Listening (6 × 3 pts = 18 pts) ----------
  const preferredBands = SECTOR_LISTENING_BANDS[sectorId] ?? ['g8a_1_4', 'g7b', 'comprehensive'];
  const bankItems = getListeningComprehensivePool();
  const sectorSupps = SECTOR_LISTENING_SUPPLEMENTS[sectorId] || [];

  interface ListeningPoolChoice extends ChoiceQuestionLike {
    audioTextEn: string;
    audioTranscriptZh: string;
    packTitle?: string;
  }

  const listeningPool: ListeningPoolChoice[] = [];
  for (const s of sectorSupps) {
    listeningPool.push({
      id: s.id,
      prompt: sanitizeChildMissionText(s.prompt),
      options: s.options,
      answerIndex: s.answerIndex,
      explanation: sanitizeChildMissionText(s.explanation),
      ruleHint: sanitizeChildMissionText(s.ruleHint),
      sourceTag: s.sourceTag,
      audioTextEn: s.audioTextEn,
      audioTranscriptZh: sanitizeChildMissionText(s.audioTranscriptZh),
    });
  }

  // Pull stage-band-ordered listening packs from listeningSpeakingExamBank
  const seenListenIds = new Set<string>(listeningPool.map((x) => x.id));
  for (const band of preferredBands) {
    for (const item of bankItems) {
      if (item.stageBand !== band || seenListenIds.has(item.id)) continue;
      seenListenIds.add(item.id);
      listeningPool.push({
        id: item.id,
        prompt: sanitizeChildMissionText(item.prompt),
        options: item.options,
        answerIndex: item.answerIndex,
        explanation: sanitizeChildMissionText(item.explanation),
        ruleHint: sanitizeChildMissionText(item.ruleHint),
        sourceTag: item.sourceTag,
        audioTextEn: item.transcriptEn.join(' '),
        audioTranscriptZh: sanitizeChildMissionText(item.transcriptZh.join('\n')),
        packTitle: sanitizeChildMissionText(item.packTitle),
      });
    }
  }

  function pickRotatedSectorForReplay(
    primary: SectorId,
    scope: string,
    attemptOffset: number,
    avoidSector?: SectorId
  ): SectorId {
    if (attemptOffset <= 0 && primary !== avoidSector) return primary;
    const seen = new Set(loadSeenQuestionIds(safeAccount, scope));
    const startIdx = Math.max(0, ALL_SECTORS.indexOf(primary));
    // Prefer an unseen sector other than primary/avoidSector on replay
    for (let step = 1; step <= ALL_SECTORS.length; step += 1) {
      const candidate = ALL_SECTORS[(startIdx + step + Math.max(0, attemptOffset - 1)) % ALL_SECTORS.length];
      if (candidate === avoidSector) continue;
      if (!seen.has(candidate) && (attemptOffset === 0 || candidate !== primary)) {
        return candidate;
      }
    }
    // Fallback: deterministic rotation avoiding primary & avoidSector
    for (let step = 1; step <= ALL_SECTORS.length; step += 1) {
      const candidate = ALL_SECTORS[(startIdx + step + attemptOffset) % ALL_SECTORS.length];
      if (candidate !== avoidSector && candidate !== primary) return candidate;
    }
    return primary;
  }

  function applyBalancedShuffle<T extends ChoiceQuestionLike>(
    item: T,
    conceptKey: string,
    seed: number
  ): T & { options: [string, string, string, string]; answerIndex: number } {
    const shuffled = shuffleOptionsBalanced(item.options, item.answerIndex, conceptKey, { seed });
    return {
      ...item,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
    };
  }

  let dynamicMutationsThisPaper = 0;

  const pickedListening = selectAntiMemorizeSession(
    safeAccount,
    `unit_mission:${sectorId}:listening`,
    listeningPool,
    6,
    { allowSurfaceVariation: false, sessionNonce: nonce + 11 }
  ).map((q, idx) =>
    applyBalancedShuffle(q, `um:${sectorId}:listen:${q.id}`, nonce + 11 + idx * 13)
  );

  // ---------- Phase 2: Grammar (10 × 2 pts = 20 pts — Blended Curated + Live Parametric!) ----------
  const gramMap = SECTOR_GRAMMAR_MAP[sectorId];
  const moduleLookup = new Map(ALL_GRAMMAR_MODULES.map((m) => [m.id, m]));

  const collectGrammarPool = (moduleIds: string[]): ChoiceQuestionLike[] => {
    const out: ChoiceQuestionLike[] = [];
    for (const modId of moduleIds) {
      const mod = moduleLookup.get(modId);
      if (!mod) continue;
      const expanded = getExpandedGrammarPoolForModule(mod.id, mod.questions);
      for (const q of expanded) {
        out.push({
          id: q.id,
          prompt: sanitizeChildMissionText(q.prompt),
          options: q.options,
          answerIndex: q.answerIndex,
          explanation: sanitizeChildMissionText(q.explanation),
          ruleHint: sanitizeChildMissionText(q.ruleHint),
          sourceTag: q.sourceTag,
        });
      }
    }
    return out;
  };

  const primaryGramPool = collectGrammarPool(gramMap.primary);
  const prereqGramPool = collectGrammarPool(gramMap.prereq);
  const seenPrimaryGram = new Set(loadSeenQuestionIds(safeAccount, `unit_mission:${sectorId}:grammar_primary`));
  const seenPrereqGram = new Set(loadSeenQuestionIds(safeAccount, `unit_mission:${sectorId}:grammar_prereq`));

  const synthParametricFromModules = (
    moduleIds: string[],
    count: number,
    seenSet: Set<string>,
    seedBase: number,
    tagLabel: string
  ): ChoiceQuestionLike[] => {
    const out: ChoiceQuestionLike[] = [];
    const safeMods = moduleIds.length > 0 ? moduleIds : ['g8a-u1'];
    const perMod = Math.max(1, Math.ceil(count / safeMods.length));
    for (let mIdx = 0; mIdx < safeMods.length && out.length < count; mIdx += 1) {
      const modId = safeMods[mIdx];
      const need = Math.min(perMod, count - out.length);
      const batch = synthesizeParametricGrammarBatch(modId, need, {
        excludeFingerprints: seenSet,
        seed: seedBase + mIdx * 313,
      });
      for (const p of batch) {
        seenSet.add(p.fingerprint);
        out.push({
          id: p.fingerprint || p.id,
          prompt: sanitizeChildMissionText(p.prompt),
          options: p.options,
          answerIndex: p.answerIndex,
          explanation: sanitizeChildMissionText(p.explanation),
          ruleHint: sanitizeChildMissionText(p.tacticalTip || p.ruleLabel),
          sourceTag: `${tagLabel} · ${p.ruleLabel}`,
        });
      }
    }
    return out.slice(0, count);
  };

  // Attempt 1: 3 curated + 3 live parametric primary, 2 curated + 2 live parametric prereq
  // Replay (Attempt 2+): 1 curated + 5 live parametric primary, 1 curated + 3 live parametric prereq!
  const curatedPrimaryNeed = priorAttempts === 0 ? 3 : 1;
  const paramPrimaryNeed = 6 - curatedPrimaryNeed;
  const curatedPrereqNeed = priorAttempts === 0 ? 2 : 1;
  const paramPrereqNeed = 4 - curatedPrereqNeed;

  const pickedPrimaryCurated = selectAntiMemorizeSession(
    safeAccount,
    `unit_mission:${sectorId}:grammar_primary`,
    primaryGramPool,
    curatedPrimaryNeed,
    { allowSurfaceVariation: true, sessionNonce: nonce + 23 }
  );
  const pickedPrimaryParam = synthParametricFromModules(
    gramMap.primary,
    paramPrimaryNeed,
    seenPrimaryGram,
    nonce + 41,
    `动态参数真题 ${sectorId}`
  );
  const pickedPrereqCurated = selectAntiMemorizeSession(
    safeAccount,
    `unit_mission:${sectorId}:grammar_prereq`,
    prereqGramPool,
    curatedPrereqNeed,
    { allowSurfaceVariation: true, sessionNonce: nonce + 37 }
  );
  const pickedPrereqParam = synthParametricFromModules(
    gramMap.prereq,
    paramPrereqNeed,
    seenPrereqGram,
    nonce + 73,
    `前置夯实动态真题`
  );
  dynamicMutationsThisPaper += pickedPrimaryParam.length + pickedPrereqParam.length;

  const pickedGrammar = [
    ...pickedPrimaryCurated,
    ...pickedPrimaryParam,
    ...pickedPrereqCurated,
    ...pickedPrereqParam,
  ].map((q, idx) =>
    applyBalancedShuffle(q, `um:${sectorId}:gram:${q.id}`, nonce + 89 + idx * 19)
  );

  // ---------- Phase 3: Cloze (8 × 2 pts = 16 pts — Cross-Unit Rotation on Replay!) ----------
  const clozeSector = pickRotatedSectorForReplay(
    sectorId,
    `unit_mission:${sectorId}:cloze_sectors`,
    priorAttempts
  );
  const baseCloze =
    CLOZE_PASSAGES.find((c) => c.sector === clozeSector) ?? CLOZE_PASSAGES[0];
  const clozeExtra = CLOZE_EXTRAS[clozeSector] ?? CLOZE_EXTRAS[sectorId];
  const fullClozeTitle = sanitizeChildMissionText(
    clozeSector === sectorId ? baseCloze.title : `${baseCloze.title}（跨星区变式）`
  );
  const fullClozeBody = sanitizeChildMissionText(
    `${baseCloze.template}${clozeExtra.continuation}`
  );

  const rawClozeItems: ChoiceQuestionLike[] = [
    ...baseCloze.blanks.map((b) => ({
      id: `${baseCloze.id}-b${b.index}`,
      prompt: `完形填空 第 ${b.index} 空（结合上下文线索「${sanitizeChildMissionText(b.clueText)}」）`,
      options: toFourOptions(b.options),
      answerIndex: b.answerIndex,
      explanation: sanitizeChildMissionText(b.explanation),
      ruleHint: `线索定位：${sanitizeChildMissionText(b.clueText)}`,
      sourceTag: `海淀八上 ${clozeSector} 完形填空型`,
    })),
    ...clozeExtra.blanks.map((b) => ({
      id: `${baseCloze.id}-b${b.index}`,
      prompt: `完形填空 第 ${b.index} 空（语篇收束延伸线索）`,
      options: b.options,
      answerIndex: b.answerIndex,
      explanation: sanitizeChildMissionText(b.explanation),
      ruleHint: sanitizeChildMissionText(b.ruleHint),
      sourceTag: `海淀八上 ${clozeSector} 完形延伸型`,
    })),
  ];

  // Preserve reading order 1..8 while position-balanced shuffling A/B/C/D per attempt
  const shuffledCloze = rawClozeItems.map((item, idx) =>
    applyBalancedShuffle(item, `um:${clozeSector}:cloze:${item.id}`, nonce + 101 + idx * 17)
  );

  // ---------- Phase 4: Dual Reading A + B (8 × 3 pts = 24 pts — Cross-Unit Rotation on Replay!) ----------
  const readingASector = pickRotatedSectorForReplay(
    sectorId,
    `unit_mission:${sectorId}:reading_a_sectors`,
    priorAttempts
  );
  const readingBSector =
    priorAttempts === 0
      ? sectorId
      : pickRotatedSectorForReplay(
          sectorId,
          `unit_mission:${sectorId}:reading_b_sectors`,
          priorAttempts + 1,
          readingASector
        );

  const baseReadingA =
    READING_PASSAGES.find((r) => r.sector === readingASector) ?? READING_PASSAGES[0];
  const readingAQ4 = READING_A_Q4[readingASector] ?? READING_A_Q4[sectorId];
  const readingATitle = `Passage A · ${sanitizeChildMissionText(baseReadingA.title)}`;
  const readingABody = sanitizeChildMissionText(baseReadingA.sentences.join(' '));

  const rawReadingA: ChoiceQuestionLike[] = [
    ...baseReadingA.questions.map((q) => ({
      id: q.id,
      prompt: sanitizeChildMissionText(q.prompt),
      options: toFourOptions(q.options),
      answerIndex: q.answerIndex,
      explanation: sanitizeChildMissionText(q.explanation),
      ruleHint: `证据句定位：第 ${q.evidenceSentenceIndex + 1} 句`,
      sourceTag: `海淀八上 ${readingASector} 阅读 A 篇细节型`,
    })),
    {
      id: readingAQ4.id,
      prompt: sanitizeChildMissionText(readingAQ4.prompt),
      options: readingAQ4.options,
      answerIndex: readingAQ4.answerIndex,
      explanation: sanitizeChildMissionText(readingAQ4.explanation),
      ruleHint: sanitizeChildMissionText(readingAQ4.ruleHint),
      sourceTag: readingAQ4.sourceTag,
    },
  ];
  const shuffledReadingA = rawReadingA.map((item, idx) =>
    applyBalancedShuffle(item, `um:${readingASector}:readA:${item.id}`, nonce + 211 + idx * 19)
  );

  const readingBSpec = READING_B_PASSAGES[readingBSector] ?? READING_B_PASSAGES[sectorId];
  const readingBTitle = sanitizeChildMissionText(readingBSpec.title);
  const readingBBody = sanitizeChildMissionText(readingBSpec.body);
  const shuffledReadingB = readingBSpec.questions.map((q, idx) =>
    applyBalancedShuffle(
      {
        id: q.id,
        prompt: sanitizeChildMissionText(q.prompt),
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: sanitizeChildMissionText(q.explanation),
        ruleHint: sanitizeChildMissionText(q.ruleHint),
        sourceTag: q.sourceTag,
      },
      `um:${readingBSector}:readB:${q.id}`,
      nonce + 307 + idx * 23
    )
  );

  // ---------- Phase 5: Passage Syntax & Vocabulary (4 × 3 pts = 12 pts — Cross-Unit Rotation on Replay!) ----------
  const syntaxSector = pickRotatedSectorForReplay(
    sectorId,
    `unit_mission:${sectorId}:syntax_sectors`,
    priorAttempts
  );
  const syntaxSpec = SYNTAX_PASSAGES[syntaxSector] ?? SYNTAX_PASSAGES[sectorId];
  const syntaxTitle = sanitizeChildMissionText(syntaxSpec.title);
  const syntaxBody = sanitizeChildMissionText(syntaxSpec.body);
  const shuffledSyntax = syntaxSpec.questions.map((q, idx) =>
    applyBalancedShuffle(
      {
        id: q.id,
        prompt: sanitizeChildMissionText(q.prompt),
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: sanitizeChildMissionText(q.explanation),
        ruleHint: sanitizeChildMissionText(q.ruleHint),
        sourceTag: q.sourceTag,
      },
      `um:${syntaxSector}:syntax:${q.id}`,
      nonce + 409 + idx * 29
    )
  );

  // ---------- Phase 6: Writing Expression & Sentence Transfer Builders (5 × 2 pts = 10 pts) ----------
  const writingSpecList = WRITING_BUILDERS[sectorId];
  const writingPool: ChoiceQuestionLike[] = writingSpecList.map((q) => ({
    id: q.id,
    prompt: sanitizeChildMissionText(q.prompt),
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: sanitizeChildMissionText(q.explanation),
    ruleHint: sanitizeChildMissionText(q.ruleHint),
    sourceTag: q.sourceTag,
  }));

  // On replay, blend 2 curated + 3 live parametric sentence-transfer checks (polarity_flip / error_spot / mini_dialogue) so writing NEVER freezes!
  let selectedWriting: ChoiceQuestionLike[];
  if (priorAttempts === 0) {
    selectedWriting = writingPool.slice(0, 5);
  } else {
    const curatedW = selectAntiMemorizeSession(
      safeAccount,
      `unit_mission:${sectorId}:writing`,
      writingPool,
      2,
      { allowSurfaceVariation: true, sessionNonce: nonce + 503 }
    );
    const paramWriting = synthParametricFromModules(
      gramMap.primary,
      3,
      seenPrimaryGram,
      nonce + 547,
      `表达迁移构建 ${sectorId}`
    );
    dynamicMutationsThisPaper += paramWriting.length;
    selectedWriting = [...curatedW, ...paramWriting].slice(0, 5);
  }

  const shuffledWriting = selectedWriting.map((q, idx) =>
    applyBalancedShuffle(q, `um:${sectorId}:writing:${q.id}`, nonce + 521 + idx * 31)
  );

  if (dynamicMutationsThisPaper > 0) {
    recordDynamicMutationServed(safeAccount, dynamicMutationsThisPaper);
  }
  if (priorAttempts > 0) {
    markQuestionsSeen(safeAccount, `unit_mission:${sectorId}:cloze_sectors`, [clozeSector]);
    markQuestionsSeen(safeAccount, `unit_mission:${sectorId}:reading_a_sectors`, [readingASector]);
    markQuestionsSeen(safeAccount, `unit_mission:${sectorId}:reading_b_sectors`, [readingBSector]);
    markQuestionsSeen(safeAccount, `unit_mission:${sectorId}:syntax_sectors`, [syntaxSector]);
  }

  // ---------- Assemble Exact 41-Item 100-Point Paper (indexInPaper 1..41) ----------
  let runningIndex = 1;

  const listeningItems: UnitMissionQuestionItem[] = pickedListening.map((q) => ({
    id: q.id,
    section: 'listening',
    indexInPaper: runningIndex++,
    points: 3,
    prompt: q.prompt,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    ruleHint: q.ruleHint,
    audioTextEn: q.audioTextEn,
    audioTranscriptZh: q.audioTranscriptZh,
    passageTitle: q.packTitle,
    sourceTag: q.sourceTag,
  }));

  const grammarItems: UnitMissionQuestionItem[] = pickedGrammar.map((q) => ({
    id: q.id,
    section: 'grammar',
    indexInPaper: runningIndex++,
    points: 2,
    prompt: q.prompt,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    ruleHint: q.ruleHint,
    sourceTag: q.sourceTag,
  }));

  const clozeItems: UnitMissionQuestionItem[] = shuffledCloze.map((q) => ({
    id: q.id,
    section: 'cloze',
    indexInPaper: runningIndex++,
    points: 2,
    prompt: q.prompt,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    ruleHint: q.ruleHint,
    passageTitle: fullClozeTitle,
    passageBody: fullClozeBody,
    sourceTag: q.sourceTag,
  }));

  const readingItems: UnitMissionQuestionItem[] = [
    ...shuffledReadingA.map((q) => ({
      id: q.id,
      section: 'reading' as const,
      indexInPaper: runningIndex++,
      points: 3,
      prompt: q.prompt,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      ruleHint: q.ruleHint,
      passageTitle: readingATitle,
      passageBody: readingABody,
      sourceTag: q.sourceTag,
    })),
    ...shuffledReadingB.map((q) => ({
      id: q.id,
      section: 'reading' as const,
      indexInPaper: runningIndex++,
      points: 3,
      prompt: q.prompt,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      ruleHint: q.ruleHint,
      passageTitle: readingBTitle,
      passageBody: readingBBody,
      sourceTag: q.sourceTag,
    })),
  ];

  const syntaxItems: UnitMissionQuestionItem[] = shuffledSyntax.map((q) => ({
    id: q.id,
    section: 'syntax',
    indexInPaper: runningIndex++,
    points: 3,
    prompt: q.prompt,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    ruleHint: q.ruleHint,
    passageTitle: syntaxTitle,
    passageBody: syntaxBody,
    sourceTag: q.sourceTag,
  }));

  const writingItems: UnitMissionQuestionItem[] = shuffledWriting.map((q) => ({
    id: q.id,
    section: 'writing',
    indexInPaper: runningIndex++,
    points: 2,
    prompt: q.prompt,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    ruleHint: q.ruleHint,
    sourceTag: q.sourceTag,
  }));

  const sections: UnitMissionSectionSpec[] = [
    {
      key: 'listening',
      titleChild: '阶段一 · 声呐截听',
      titleParent: '听力理解 (18分)',
      maxScore: 18,
      recommendedMinutes: 15,
      items: listeningItems,
    },
    {
      key: 'grammar',
      titleChild: '阶段二 · 语法破阵',
      titleParent: '单项选择 · 语法 (20分)',
      maxScore: 20,
      recommendedMinutes: 10,
      items: grammarItems,
    },
    {
      key: 'cloze',
      titleChild: '阶段三 · 密文补全',
      titleParent: '完形填空 (16分)',
      maxScore: 16,
      recommendedMinutes: 10,
      items: clozeItems,
    },
    {
      key: 'reading',
      titleChild: '阶段四 · 情报研判',
      titleParent: '双篇阅读理解 A+B (24分)',
      maxScore: 24,
      recommendedMinutes: 15,
      items: readingItems,
    },
    {
      key: 'syntax',
      titleChild: '阶段五 · 语篇构装',
      titleParent: '短文词汇与语法 (12分)',
      maxScore: 12,
      recommendedMinutes: 5,
      items: syntaxItems,
    },
    {
      key: 'writing',
      titleChild: '阶段六 · 战地电报',
      titleParent: '书面表达构句 (10分)',
      maxScore: 10,
      recommendedMinutes: 5,
      items: writingItems,
    },
  ];

  const meta = SECTOR_UNIT_LABEL_CLEAN[sectorId] ?? {
    unitTitle: sanitizeChildMissionText(SECTOR_MAP[sectorId]?.titleZh || sectorId),
    codename: `${sectorId} · 100分综合战役`,
  };

  return {
    paperId: `um-${sectorId.toLowerCase()}-v${variantNum}-${Math.abs(nonce) % 100000}`,
    sectorId,
    unitTitle: meta.unitTitle,
    codename: meta.codename,
    variantLabel: `行动代号 #V${variantNum}`,
    timeLimitSec: resolvedTimeLimitSec,
    totalPoints: 100,
    sections,
  };
}

// ============================================================================
// DRAFT PERSISTENCE (RESUME ANYTIME WITHOUT LOSING PROGRESS OR PLAY COUNTS)
// ============================================================================

function getDraftKey(accountId: string, sectorId: SectorId): string {
  return `${DRAFT_STORAGE_PREFIX}${sanitizeAccountId(accountId)}_${normalizeSectorId(sectorId)}`;
}

function sanitizeAudioPlayCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      clean[k] = Math.min(99, Math.floor(v));
    }
  }
  return clean;
}

export function loadUnitMissionDraft(
  accountId: string,
  sectorId: SectorId
): UnitMissionDraft | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(getDraftKey(accountId, sectorId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UnitMissionDraft> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.paper ||
      !Array.isArray(parsed.paper.sections) ||
      parsed.paper.sections.length !== 6
    ) {
      return null;
    }
    return {
      paper: parsed.paper,
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      flaggedIds: Array.isArray(parsed.flaggedIds)
        ? parsed.flaggedIds.filter((id): id is string => typeof id === 'string')
        : [],
      audioPlayCounts: sanitizeAudioPlayCounts(parsed.audioPlayCounts),
      currentSectionIdx:
        typeof parsed.currentSectionIdx === 'number' && Number.isFinite(parsed.currentSectionIdx)
          ? Math.max(0, Math.min(5, Math.floor(parsed.currentSectionIdx)))
          : 0,
      elapsedSec:
        typeof parsed.elapsedSec === 'number' && Number.isFinite(parsed.elapsedSec)
          ? Math.max(0, Math.floor(parsed.elapsedSec))
          : 0,
      savedAt:
        typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt)
          ? parsed.savedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveUnitMissionDraft(
  accountId: string,
  sectorId: SectorId,
  draft: UnitMissionDraft
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      getDraftKey(accountId, sectorId),
      JSON.stringify({
        ...draft,
        audioPlayCounts: sanitizeAudioPlayCounts(draft.audioPlayCounts),
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

export function clearUnitMissionDraft(accountId: string, sectorId: SectorId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(getDraftKey(accountId, sectorId));
  } catch {
    // Ignore restricted-mode errors
  }
}

// ============================================================================
// RECORDS PERSISTENCE, DEMO SEEDING (`test` ONLY, `aaa` STRICTLY 0) & GRADING
// ============================================================================

function getRecordsKey(accountId: string): string {
  return `${RECORDS_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function createEmptyRecordsMap(): Record<SectorId, UnitMissionAttemptRecord[]> {
  return {
    G7: [],
    U1: [],
    U2: [],
    U3: [],
    U4: [],
    U5: [],
    U6: [],
    U7: [],
    U8: [],
  };
}

function createDemoTestRecordsMap(): Record<SectorId, UnitMissionAttemptRecord[]> {
  const map = createEmptyRecordsMap();
  const now = Date.now();
  map.G7 = [
    {
      paperId: 'um-g7-v1-demo',
      sectorId: 'G7',
      score: 92,
      passed: true,
      passThreshold: 90,
      sectionScores: {
        listening: { earned: 18, max: 18 },
        grammar: { earned: 18, max: 20 },
        cloze: { earned: 14, max: 16 },
        reading: { earned: 21, max: 24 },
        syntax: { earned: 12, max: 12 },
        writing: { earned: 9, max: 10 },
      },
      wrongCount: 3,
      elapsedSec: 1860,
      timeLimitSec: 3600,
      timedOut: false,
      completedAt: now - 36 * 3600 * 1000,
    },
  ];
  map.U1 = [
    {
      paperId: 'um-u1-v1-demo',
      sectorId: 'U1',
      score: 84,
      passed: false,
      passThreshold: 90,
      sectionScores: {
        listening: { earned: 15, max: 18 },
        grammar: { earned: 16, max: 20 },
        cloze: { earned: 14, max: 16 },
        reading: { earned: 21, max: 24 },
        syntax: { earned: 9, max: 12 },
        writing: { earned: 9, max: 10 },
      },
      wrongCount: 6,
      elapsedSec: 2140,
      timeLimitSec: 3600,
      timedOut: false,
      completedAt: now - 12 * 3600 * 1000,
    },
  ];
  return map;
}

export function loadUnitMissionRecords(
  accountId: string
): Record<SectorId, UnitMissionAttemptRecord[]> {
  const safeId = sanitizeAccountId(accountId);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getRecordsKey(safeId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<
          Record<SectorId, UnitMissionAttemptRecord[]>
        > | null;
        if (parsed && typeof parsed === 'object') {
          const clean = createEmptyRecordsMap();
          for (const sec of ALL_SECTORS) {
            const list = parsed[sec];
            if (Array.isArray(list)) {
              clean[sec] = list
                .filter(
                  (rec): rec is UnitMissionAttemptRecord =>
                    Boolean(rec) &&
                    typeof rec === 'object' &&
                    typeof rec.score === 'number' &&
                    Number.isFinite(rec.score)
                )
                .map((rec) => ({
                  ...rec,
                  timeLimitSec:
                    typeof rec.timeLimitSec === 'number' &&
                    Number.isFinite(rec.timeLimitSec) &&
                    rec.timeLimitSec > 0
                      ? Math.round(rec.timeLimitSec)
                      : 3600,
                  timedOut: Boolean(rec.timedOut),
                }))
                .slice(0, 30);
            }
          }
          return clean;
        }
      }
    }
  } catch {
    // Fall through cleanly
  }

  // `test` account gets curated showcase records (G7 92 passed + U1 84 pending 90);
  // `aaa` and all regular accounts start strictly at 0 records.
  if (safeId === 'test') {
    return createDemoTestRecordsMap();
  }
  return createEmptyRecordsMap();
}

function saveUnitMissionRecords(
  accountId: string,
  records: Record<SectorId, UnitMissionAttemptRecord[]>
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getRecordsKey(accountId), JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function gradeUnitFullMission(
  accountId: string,
  paper: UnitFullMissionPaper,
  answers: Record<string, number>,
  passThreshold: number,
  elapsedSec: number,
  timedOut?: boolean
): UnitMissionGradeResult {
  const safeAccount = sanitizeAccountId(accountId);
  const safeSector = normalizeSectorId(paper.sectorId);
  const safeThreshold = Math.max(60, Math.min(100, Math.round(passThreshold || 90)));
  const safeLimitSec =
    typeof paper.timeLimitSec === 'number' &&
    Number.isFinite(paper.timeLimitSec) &&
    paper.timeLimitSec > 0
      ? Math.round(paper.timeLimitSec)
      : 3600;
  const safeElapsedSec = Math.max(0, Math.floor(elapsedSec || 0));
  const isTimedOut = Boolean(timedOut) || safeElapsedSec >= safeLimitSec;

  const sectionScores: Record<UnitMissionSectionKey, { earned: number; max: number }> = {
    listening: { earned: 0, max: 18 },
    grammar: { earned: 0, max: 20 },
    cloze: { earned: 0, max: 16 },
    reading: { earned: 0, max: 24 },
    syntax: { earned: 0, max: 12 },
    writing: { earned: 0, max: 10 },
  };

  let totalScore = 0;
  const wrongItems: Array<{ item: UnitMissionQuestionItem; chosenIndex: number }> = [];

  for (const sec of paper.sections) {
    let secEarned = 0;
    let secMax = 0;
    const seenIds: string[] = [];

    for (const item of sec.items) {
      secMax += item.points;
      seenIds.push(item.id);
      const chosen = answers[item.id];
      if (typeof chosen === 'number' && chosen === item.answerIndex) {
        secEarned += item.points;
        if (sec.key === 'grammar' || sec.key === 'syntax') {
          recordConceptTransferPass(safeAccount, {
            conceptId: `${safeSector}:${sec.key}:${item.id}`,
            conceptType: 'grammar',
            modalityOrFormat: sec.key === 'syntax' ? 'context_syntax' : 'unit_full_mission',
            fingerprint: item.id,
          });
        }
      } else {
        wrongItems.push({
          item,
          chosenIndex: typeof chosen === 'number' ? chosen : -1,
        });
      }
    }

    sectionScores[sec.key] = { earned: secEarned, max: secMax };
    totalScore += secEarned;

    // Record seen IDs into Anti-Memorize Engine so next retry rotates fresh variants
    if (sec.key === 'listening') {
      markQuestionsSeen(safeAccount, `unit_mission:${safeSector}:listening`, seenIds);
    } else if (sec.key === 'grammar') {
      markQuestionsSeen(safeAccount, `unit_mission:${safeSector}:grammar_primary`, seenIds);
      markQuestionsSeen(safeAccount, `unit_mission:${safeSector}:grammar_prereq`, seenIds);
    } else {
      markQuestionsSeen(safeAccount, `unit_mission:${safeSector}:${sec.key}`, seenIds);
    }
  }

  const passed = totalScore >= safeThreshold;
  const existingMap = loadUnitMissionRecords(safeAccount);
  const sectorHistory = existingMap[safeSector] || [];
  const previouslyCleared = sectorHistory.some((r) => r.score >= safeThreshold);
  const newlyCleared = passed && !previouslyCleared;

  const record: UnitMissionAttemptRecord = {
    paperId: paper.paperId,
    sectorId: safeSector,
    score: totalScore,
    passed,
    passThreshold: safeThreshold,
    sectionScores,
    wrongCount: wrongItems.length,
    elapsedSec: Math.min(safeElapsedSec, safeLimitSec),
    timeLimitSec: safeLimitSec,
    timedOut: isTimedOut,
    completedAt: Date.now(),
  };

  const nextRecordsMap: Record<SectorId, UnitMissionAttemptRecord[]> = {
    ...existingMap,
    [safeSector]: [record, ...sectorHistory].slice(0, 30),
  };
  saveUnitMissionRecords(safeAccount, nextRecordsMap);
  clearUnitMissionDraft(safeAccount, safeSector);

  const coinsAwarded = newlyCleared
    ? 3500
    : passed
      ? 1200
      : Math.max(200, Math.round(totalScore * 10));
  const xpAwarded = newlyCleared
    ? 600
    : passed
      ? 260
      : Math.max(80, Math.round(totalScore * 3));
  // Tightened per #338/#340 scarcity policy: 1 key on first unit clear (paired with chest reward)
  const gachaKeysAwarded = newlyCleared ? 1 : 0;

  return {
    record,
    newlyCleared,
    coinsAwarded,
    xpAwarded,
    gachaKeysAwarded,
    wrongItems,
  };
}

export function getUnitMissionOverview(
  accountId: string,
  passThreshold = 90
): UnitMissionOverview {
  const safeAccount = sanitizeAccountId(accountId);
  const safeThreshold = Math.max(60, Math.min(100, Math.round(passThreshold || 90)));
  const recordsMap = loadUnitMissionRecords(safeAccount);

  const bySector = {} as Record<SectorId, UnitMissionSectorOverview>;
  let clearedUnits = 0;

  for (const sectorId of ALL_SECTORS) {
    const history = recordsMap[sectorId] || [];
    const bestScore = history.reduce((max, r) => Math.max(max, r.score), 0);
    const passed = bestScore >= safeThreshold;
    if (passed) clearedUnits += 1;

    bySector[sectorId] = {
      bestScore,
      attempts: history.length,
      passed,
      hasDraft: loadUnitMissionDraft(safeAccount, sectorId) !== null,
      latest: history[0],
    };
  }

  return {
    clearedUnits,
    totalUnits: ALL_SECTORS.length,
    bySector,
  };
}
