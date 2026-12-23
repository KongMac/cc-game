// ============================================================================
// 20-STAGE GRAMMAR MASTERY ENGINE (PRE-8A FOUNDATION + GRADE 7A/7B + GRADE 8A)
// - 8 complete Grade 8A U1–U8 modules (order 13..20, exact 8 questions each = 64)
// - Merged with GRAMMAR_PRE8A_MODULES (order 1..12, 96 questions) => 20 modules, 160 questions
// - Per-account persistence (`apex_grammar_mastery_v1_<accountId>`)
//   - `aaa` & all new accounts start strictly at 0/20 cleared
//   - `test` preview account presets first 6/20 cleared + 7th module with 2 wrong items
// - Zero exam/test/school-paper jargon on child-facing copy; 100% original IP.
// ============================================================================

import {
  GRAMMAR_PRE8A_MODULES,
  type GrammarModuleSpec,
  type GrammarStageBand,
} from './grammarPre8a';
import type { WarehouseChestTier } from './tacticalWarehouse';

export type { GrammarStageBand, GrammarDrillQuestion, GrammarModuleSpec } from './grammarPre8a';

export interface GrammarModuleProgress {
  moduleId: string;
  attempts: number;
  bestAccuracy: number; // 0..100
  cleared: boolean;
  clearedAt?: number;
  lastWrongIds: string[];
}

export interface GrammarBandSummary {
  band: GrammarStageBand;
  label: string; // '基础 & 七上' | '七年级下册' | '八年级上册'
  cleared: number;
  total: number;
}

export interface SprintGrammarSummary {
  totalModules: number; // 20
  clearedCount: number;
  percent: number; // 0..100
  isAllPre8aAnd8aComplete: boolean;
  bands: GrammarBandSummary[];
  nextRecommendedModule: GrammarModuleSpec | null;
  weakModuleIds: string[];
}

export interface GrammarAttemptResult {
  accuracy: number;
  passed: boolean;
  newlyCleared: boolean;
  bandNewlyCompleted: GrammarStageBand | null;
  all20NewlyCompleted: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  gachaKeysAwarded: number;
  keyShardsAwarded: number;
  chestAwarded: WarehouseChestTier | null;
  summary: SprintGrammarSummary;
}

export const GRAMMAR_MASTERY_STORAGE_PREFIX = 'apex_grammar_mastery_v1_';
export const DEFAULT_GRAMMAR_PASS_PCT = 80;

const BAND_ORDER: Array<{ band: GrammarStageBand; label: string }> = [
  { band: 'foundation_g7a', label: '基础 & 七上' },
  { band: 'g7b', label: '七年级下册' },
  { band: 'g8a', label: '八年级上册' },
];

// ============================================================================
// GRADE 8A U1–U8 COMPLETE GRAMMAR MODULES (ORDER 13..20 · 8 MODULES × 8 = 64)
// ============================================================================

export const GRAMMAR_8A_MODULES: GrammarModuleSpec[] = [
  // -------------------- STAGE 13 · 八上 U1 --------------------
  {
    id: 'g8a-u1',
    order: 13,
    band: 'g8a',
    gradeLabel: '八上·U1',
    title: '复合不定代词与 -ed/-ing 形容词',
    codename: '未知代号与情绪解码',
    formula:
      '疑问/否定用 any-，形容词修饰不定代词必须后置；复合代词作主语一律三单；-ed 修饰人感受，-ing 修饰物特征',
    examples: [
      'Did you find anything special in the ancient town?',
      'Everyone felt excited because the mountain view was truly amazing.',
    ],
    trapWarning:
      '切勿把形容词放到不定代词前面（special anything（错误）），且礼貌请求 Would you like...? 仍用 something！',
    questions: [
      {
        id: 'g8a-u1-q1',
        moduleId: 'g8a-u1',
        prompt: 'Did you buy ___ for your grandparents during your holiday in Yunnan?',
        options: ['special something', 'something special', 'special anything', 'anything special'],
        answerIndex: 3,
        ruleHint: '一般疑问句用 any-，形容词修饰不定代词必须后置',
        explanation:
          '本句为一般疑问句，用 anything；修饰复合不定代词的形容词 special 必须置于其后，即 anything special。',
        difficulty: 1,
      },
      {
        id: 'g8a-u1-q2',
        moduleId: 'g8a-u1',
        prompt: 'The Sea of Clouds was so breathtaking that ___ wanted to leave early.',
        options: ['anyone', 'someone', 'no one', 'everyone'],
        answerIndex: 2,
        ruleHint: '根据语境判断：景色太震撼 → “没有人”想早走',
        explanation:
          'so...that 引导结果从句，云海美得令人惊叹，因此“没有人（no one）”愿意提前离开。',
        difficulty: 1,
      },
      {
        id: 'g8a-u1-q3',
        moduleId: 'g8a-u1',
        prompt: 'Everything in the quiet valley ___ fresh and peaceful after the rain.',
        options: ['look', 'looks', 'are', 'were'],
        answerIndex: 1,
        ruleHint: 'everything / everyone / nothing 作主语，谓语一律单数',
        explanation:
          '复合不定代词 Everything 作主语视为第三人称单数，当前描述客观状态用三单 looks。',
        difficulty: 1,
      },
      {
        id: 'g8a-u1-q4',
        moduleId: 'g8a-u1',
        prompt: '— You look hungry after the hike. Would you like ___ to eat?\n— Yes, please!',
        options: ['anything warm', 'warm something', 'something warm', 'warm anything'],
        answerIndex: 2,
        ruleHint: 'Would you like...? 期望肯定回答的礼貌提议用 some- + 形容词后置',
        explanation:
          'Would you like...? 表示委婉提议并期待对方接受，仍用 something，且形容词 warm 后置：something warm。',
        difficulty: 2,
      },
      {
        id: 'g8a-u1-q5',
        moduleId: 'g8a-u1',
        prompt: 'We felt very ___ because there was nothing ___ to do on the rainy afternoon.',
        options: [
          'boring; interesting',
          'bored; interesting',
          'bored; interested',
          'boring; interested',
        ],
        answerIndex: 1,
        ruleHint: '-ed 表人的感受 (felt bored)；-ing 表事物特征 (nothing interesting)',
        explanation:
          '第一空描述主语 We（人）的感受用 bored；第二空修饰 nothing（事物）用 interesting。',
        difficulty: 2,
      },
      {
        id: 'g8a-u1-q6',
        moduleId: 'g8a-u1',
        prompt: 'All the teammates were ___ when they heard the ___ news about the starport trip.',
        options: [
          'exciting; excited',
          'excited; exciting',
          'exciting; exciting',
          'excited; excited',
        ],
        answerIndex: 1,
        ruleHint: '人感到兴奋用 excited；令人兴奋的消息用 exciting',
        explanation:
          '主语 All the teammates 为人，用 excited；news 为事物，用令人兴奋的 exciting。',
        difficulty: 2,
      },
      {
        id: 'g8a-u1-q7',
        moduleId: 'g8a-u1',
        prompt: 'These old camp photos always remind me ___ our unforgettable summer adventure.',
        options: ['of', 'to', 'for', 'with'],
        answerIndex: 0,
        ruleHint: 'remind sb. of sth. 使某人想起某事',
        explanation:
          'remind sb. of + 名词短语表示“使某人想起……”；remind sb. to do 才表示提醒去做某事。',
        difficulty: 2,
      },
      {
        id: 'g8a-u1-q8',
        moduleId: 'g8a-u1',
        prompt: 'When I stood on the mountain peak, the golden sunrise ___ my breath away.',
        options: ['take', 'takes', 'took', 'taken'],
        answerIndex: 2,
        ruleHint: '从句 When I stood 为过去时 → 主句同步用不规则过去式 took',
        explanation:
          '从句 stood 锁定过去时间，主句描绘同一瞬间，take 的过去式为 took（take-took-taken）。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 14 · 八上 U2 --------------------
  {
    id: 'g8a-u2',
    order: 14,
    band: 'g8a',
    gradeLabel: '八上·U2',
    title: 'Could 委婉请求与 not...until / 借入借出',
    codename: '基地通联与物资调配',
    formula:
      'Could I/you...? 表委婉请求 → 答语必用 can/can’t；Could you please (not) + V原；not...until 直到…才；borrow from / lend to',
    examples: [
      '— Could I borrow your lantern? — Sure, you can.',
      'I didn’t go to sleep until I packed up all the gear.',
    ],
    trapWarning:
      '回答 Could I...? 切忌再用 Yes, you could（错误）（表委婉请求时必须回到 can / can’t）！',
    questions: [
      {
        id: 'g8a-u2-q1',
        moduleId: 'g8a-u2',
        prompt: '— Could I borrow your scissors to make a paper lantern?\n— Sure, you ___. Here you are.',
        options: ['could', 'can', 'must', 'should'],
        answerIndex: 1,
        ruleHint: 'Could I...? 表礼貌请求，肯定回答必须回归 can',
        explanation:
          'Could 在此表委婉语气而非过去时，回答许可或拒绝时必须使用 can / can’t，不用 could。',
        difficulty: 1,
      },
      {
        id: 'g8a-u2-q2',
        moduleId: 'g8a-u2',
        prompt: '— Could you please ___ up your room before Grandma arrives?\n— No problem!',
        options: ['cleaning', 'to clean', 'clean', 'cleaned'],
        answerIndex: 2,
        ruleHint: 'Could you please + 动词原形',
        explanation: '情态动词句型 Could you please 后直接接动词原形 clean。',
        difficulty: 1,
      },
      {
        id: 'g8a-u2-q3',
        moduleId: 'g8a-u2',
        prompt: 'Could you please ___ loud music after 10 p.m.? The baby is sleeping.',
        options: ['don’t play', 'not to play', 'not play', 'no playing'],
        answerIndex: 2,
        ruleHint: 'Could you please 的否定式直接用 not + 动词原形',
        explanation: '礼貌请求对方“不要做某事”用 Could you please not + 动词原形（not play）。',
        difficulty: 2,
      },
      {
        id: 'g8a-u2-q4',
        moduleId: 'g8a-u2',
        prompt: 'I didn’t go to bed ___ I finished packing up all my travel luggage.',
        options: ['until', 'when', 'while', 'since'],
        answerIndex: 0,
        ruleHint: 'not ... until ... 表示“直到……才……”',
        explanation:
          '句意为“直到我把所有行李都打包好才上床睡觉”，固定搭配 didn’t ... until ...。',
        difficulty: 1,
      },
      {
        id: 'g8a-u2-q5',
        moduleId: 'g8a-u2',
        prompt: 'You can ___ this science guide from the library and keep it for two weeks.',
        options: ['lend', 'borrow', 'return', 'bring'],
        answerIndex: 1,
        ruleHint: 'borrow ... from ... 表示“向……借入”',
        explanation: '空后搭配介词 from（从图书馆借入），必须选 borrow；lend 要搭配 to。',
        difficulty: 1,
      },
      {
        id: 'g8a-u2-q6',
        moduleId: 'g8a-u2',
        prompt: '— Can you ___ your spare compass to Leo?\n— Of course, I’ll bring it tomorrow.',
        options: ['borrow', 'lend', 'keep', 'take'],
        answerIndex: 1,
        ruleHint: 'lend sth. to sb. 表示“把某物借给某人”',
        explanation: '空后有介词 to（借给 Leo），表示“借出”动作应选 lend。',
        difficulty: 2,
      },
      {
        id: 'g8a-u2-q7',
        moduleId: 'g8a-u2',
        prompt: '___ how far we travel, home is always the warmest harbor in our hearts.',
        options: ['No matter', 'Even', 'However', 'Whenever'],
        answerIndex: 0,
        ruleHint: 'No matter + how = however（空后已有 how，切勿重复选 However）',
        explanation:
          '空后已出现疑问副词 how，搭配 No matter 构成 No matter how（无论多远）。',
        difficulty: 3,
      },
      {
        id: 'g8a-u2-q8',
        moduleId: 'g8a-u2',
        prompt: 'We should share the daily chores ___ our family to make home brighter.',
        options: ['to', 'for', 'with', 'about'],
        answerIndex: 2,
        ruleHint: 'share sth. with sb. 与某人分享/分担某事',
        explanation: '固定动词搭配 share A with B，表示“和家人一起分担日常家务”。',
        difficulty: 2,
      },
    ],
  },

  // -------------------- STAGE 15 · 八上 U3 --------------------
  {
    id: 'g8a-u3',
    order: 15,
    band: 'g8a',
    gradeLabel: '八上·U3',
    title: '形容词与副词比较级全系',
    codename: '战力倍率对比引擎',
    formula:
      'more + 多音节 + than；(not) as + 原级 + as；修饰比较级只用 much/a lot/even；the + 比较级, the + 比较级；of the two 用 the + 比较级',
    examples: [
      'My partner runs a lot faster than me, yet I stay just as calm as him.',
      'The more carefully you check the map, the fewer detours you will take.',
    ],
    trapWarning:
      '禁止用 very 修饰比较级（very faster（错误））；两者比较出现 of the two 必须加 the（the taller of the two）！',
    questions: [
      {
        id: 'g8a-u3-q1',
        moduleId: 'g8a-u3',
        prompt: 'My best partner is much ___ than me, so she makes new friends easily.',
        options: ['outgoing', 'more outgoing', 'most outgoing', 'the more outgoing'],
        answerIndex: 1,
        ruleHint: '多音节形容词比较级：more + adj. + than',
        explanation: 'outgoing 为多音节词，句中出现 much 与 than，比较级必须用 more outgoing。',
        difficulty: 1,
      },
      {
        id: 'g8a-u3-q2',
        moduleId: 'g8a-u3',
        prompt: 'Matt doesn’t sprint as ___ as Stephen, but he plays the flute much better.',
        options: ['fast', 'faster', 'fastest', 'more fast'],
        answerIndex: 0,
        ruleHint: '(not) as + 形容词/副词原级 + as，中间绝不加 -er',
        explanation: '同级比较结构 as...as 中间必须保持原级，因此选 fast。',
        difficulty: 1,
      },
      {
        id: 'g8a-u3-q3',
        moduleId: 'g8a-u3',
        prompt: 'Thanks to daily drills, my decoding speed is ___ faster than last month.',
        options: ['very', 'so', 'a lot', 'quite'],
        answerIndex: 2,
        ruleHint: '修饰比较级用 much / a lot / even / far，禁止用 very / so / quite',
        explanation: 'very、so、quite 只能修饰原级；修饰比较级 faster 需选用 a lot。',
        difficulty: 2,
      },
      {
        id: 'g8a-u3-q4',
        moduleId: 'g8a-u3',
        prompt: 'The population of Beijing is much ___ than that of Vancouver.',
        options: ['more', 'larger', 'fewer', 'higher'],
        answerIndex: 1,
        ruleHint: '形容 population（人口）多少，必须用 large / small',
        explanation: '英语中人口规模只能用 large / small 修饰，比较级用 larger，不能用 more。',
        difficulty: 2,
      },
      {
        id: 'g8a-u3-q5',
        moduleId: 'g8a-u3',
        prompt: 'The ___ you practice with focus, the ___ mistakes you will make.',
        options: ['more; fewer', 'much; less', 'more; less', 'most; fewest'],
        answerIndex: 0,
        ruleHint: 'The + 比较级..., the + 比较级...；可数复数 mistakes 配 fewer',
        explanation: '“越专注练习（more），犯的可数失误（mistakes）就越少（fewer）”。',
        difficulty: 2,
      },
      {
        id: 'g8a-u3-q6',
        moduleId: 'g8a-u3',
        prompt: 'Who is ___ of the two twin sisters, Julie or Rose?',
        options: ['slim', 'slimmer', 'the slimmer', 'the slimmest'],
        answerIndex: 2,
        ruleHint: 'of the two（两者中较……的）必须用 the + 比较级',
        explanation:
          '只在两者之间比较不用最高级，特指“两人中较苗条的那位”必须加定冠词 the：the slimmer。',
        difficulty: 3,
      },
      {
        id: 'g8a-u3-q7',
        moduleId: 'g8a-u3',
        prompt: 'With steady teamwork, our squad’s coordination is getting ___.',
        options: [
          'good and good',
          'better and better',
          'more and more good',
          'best and best',
        ],
        answerIndex: 1,
        ruleHint: '“越来越……”用 比较级 + and + 比较级',
        explanation: 'good 的比较级为不规则变化 better，“越来越好”固定表达为 better and better。',
        difficulty: 2,
      },
      {
        id: 'g8a-u3-q8',
        moduleId: 'g8a-u3',
        prompt: 'The winter weather in Kunming is much milder than ___ in Harbin.',
        options: ['it', 'one', 'that', 'those'],
        answerIndex: 2,
        ruleHint: '同类比较替代前文单数/不可数名词（weather）必须用 that',
        explanation:
          '比较对象为“昆明的天气”和“哈尔滨的天气”，替代不可数名词 weather 要用指示代词 that（复数用 those）。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 16 · 八上 U4 --------------------
  {
    id: 'g8a-u4',
    order: 16,
    band: 'g8a',
    gradeLabel: '八上·U4',
    title: '最高级全系与目的/动名词短语',
    codename: '生态之最与目标链路',
    formula:
      'one of the + 最高级 + 复数名词；the + 序数词 + 最高级；in order (not) to + V原；介词 in / without 后动词必变 V-ing',
    examples: [
      'The cheetah is one of the fastest land animals on Earth.',
      'Everyone plays an important role in protecting our green planet.',
    ],
    trapWarning:
      'one of the + 最高级 后面的名词一定要用复数；play a role in 和 without 都是介词，后面动词必须加 -ing！',
    questions: [
      {
        id: 'g8a-u4-q1',
        moduleId: 'g8a-u4',
        prompt: 'The cheetah is one of ___ land animals on Earth.',
        options: ['fast', 'faster', 'the fastest', 'fastest'],
        answerIndex: 2,
        ruleHint: 'one of the + 形容词最高级 + 可数名词复数',
        explanation: '范围 on Earth 属于三者以上比较，形容词最高级前必须加 the，选 the fastest。',
        difficulty: 1,
      },
      {
        id: 'g8a-u4-q2',
        moduleId: 'g8a-u4',
        prompt: 'Among all the ways to save energy, turning off unused lights is one of the ___ habits.',
        options: ['good', 'better', 'best', 'most good'],
        answerIndex: 2,
        ruleHint: '不规则变化：good → better → best',
        explanation: 'Among all... 提示最高级，空前已有 the，good 的最高级是 best。',
        difficulty: 1,
      },
      {
        id: 'g8a-u4-q3',
        moduleId: 'g8a-u4',
        prompt: 'Bees are perhaps ___ insects for global harvests because of pollination.',
        options: ['important', 'more important', 'the most important', 'most important'],
        answerIndex: 2,
        ruleHint: '多音节形容词最高级：the most + 原级',
        explanation: 'important 为多音节形容词，在全体昆虫中对比须用 the most important。',
        difficulty: 1,
      },
      {
        id: 'g8a-u4-q4',
        moduleId: 'g8a-u4',
        prompt: 'The Yellow River is ___ river in China, nurturing civilization for millennia.',
        options: [
          'second long',
          'the second long',
          'the second longer',
          'the second longest',
        ],
        answerIndex: 3,
        ruleHint: '“第几最……”固定结构：the + 序数词 + 形容词最高级',
        explanation: '表示“中国第二长河”，使用 the + 序数词 second + 最高级 longest。',
        difficulty: 2,
      },
      {
        id: 'g8a-u4-q5',
        moduleId: 'g8a-u4',
        prompt: 'Among all the scouts in our squad, Maya checks every signal ___.',
        options: ['careful', 'more carefully', 'most carefully', 'most careful'],
        answerIndex: 2,
        ruleHint: '修饰动词 checks 用副词 carefully；三者以上比较用副词最高级',
        explanation: '修饰实义动词 checks 需要副词，Among all 范围下用副词最高级 (the) most carefully。',
        difficulty: 2,
      },
      {
        id: 'g8a-u4-q6',
        moduleId: 'g8a-u4',
        prompt: 'Bees build hexagonal honeycombs in order ___ enough honey for winter.',
        options: ['store', 'to store', 'storing', 'stored'],
        answerIndex: 1,
        ruleHint: 'in order to + 动词原形（表目的“为了……”）',
        explanation: 'in order to 引导目的状语，后接动词原形 to store。',
        difficulty: 2,
      },
      {
        id: 'g8a-u4-q7',
        moduleId: 'g8a-u4',
        prompt: 'Every young explorer plays an important role in ___ the rainforest ecosystem.',
        options: ['protect', 'to protect', 'protecting', 'protected'],
        answerIndex: 2,
        ruleHint: 'play a role/part in + 名词 / V-ing',
        explanation: '介词 in 后接动词必须使用动名词形式 protecting。',
        difficulty: 2,
      },
      {
        id: 'g8a-u4-q8',
        moduleId: 'g8a-u4',
        prompt: 'Can you imagine living in a silent city without ___ any birds or trees?',
        options: ['see', 'seeing', 'to see', 'saw'],
        answerIndex: 1,
        ruleHint: '介词 without 后接动词必用 V-ing',
        explanation: 'without 为介词，后面接动词时必须变成动名词 seeing。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 17 · 八上 U5 --------------------
  {
    id: 'g8a-u5',
    order: 17,
    band: 'g8a',
    gradeLabel: '八上·U5',
    title: '感叹句 What/How 全攻略与量词',
    codename: '能量感叹与精准配比',
    formula:
      '去主谓看尾词：单数可数用 What a/an，复数或不可数用 What，只剩形容词/副词用 How！不可数计量用“数词 + 量词复数 + of”',
    examples: [
      'What a delicious meal Grandma cooked for us tonight!',
      'How clear and helpful these step-by-step instructions are!',
    ],
    trapWarning:
      'honey / advice / news / weather 均为不可数名词，感叹句中绝对不能加 a（What sweet honey!（正确））！',
    questions: [
      {
        id: 'g8a-u5-q1',
        moduleId: 'g8a-u5',
        prompt: '___ delicious meal Grandma cooked for our celebration tonight!',
        options: ['What', 'What a', 'How', 'How a'],
        answerIndex: 1,
        ruleHint: '去主谓看尾词：meal 是单数可数名词，辅音开头用 What a',
        explanation: '去掉主谓 Grandma cooked 后中心词为单数可数名词 meal，选 What a。',
        difficulty: 1,
      },
      {
        id: 'g8a-u5-q2',
        moduleId: 'g8a-u5',
        prompt: '___ simple and clever these camp cooking steps are!',
        options: ['What', 'What a', 'How', 'How a'],
        answerIndex: 2,
        ruleHint: '去主谓只剩形容词 simple and clever → 必用 How',
        explanation: '去掉主语和系动词后仅剩形容词，没有中心名词，必须用 How。',
        difficulty: 1,
      },
      {
        id: 'g8a-u5-q3',
        moduleId: 'g8a-u5',
        prompt: '___ sweet honey it is! No wonder everyone loves this recipe.',
        options: ['What a', 'What', 'How', 'How a'],
        answerIndex: 1,
        ruleHint: '不可数名词 honey 绝不加 a，用 What + adj. + 不可数名词',
        explanation: 'honey 是不可数名词，符合 What + 形容词 + 不可数名词 + 主谓，选 What。',
        difficulty: 2,
      },
      {
        id: 'g8a-u5-q4',
        moduleId: 'g8a-u5',
        prompt: '___ exciting adventure we had in the emerald valley last weekend!',
        options: ['What a', 'What an', 'What', 'How'],
        answerIndex: 1,
        ruleHint: '单数可数名词 adventure 前的 exciting 以元音音素 /ɪ/ 开头 → What an',
        explanation: 'adventure 在此指“一次冒险”为可数单数，exciting 元音音素开头，必用 What an。',
        difficulty: 2,
      },
      {
        id: 'g8a-u5-q5',
        moduleId: 'g8a-u5',
        prompt: '___ crispy dumplings they made for the festival dinner!',
        options: ['What a', 'What', 'How', 'How a'],
        answerIndex: 1,
        ruleHint: '可数名词复数 dumplings 不加 a/an，用 What',
        explanation: '中心词 dumplings 是复数名词，感叹句结构为 What + 形容词 + 复数名词，选 What。',
        difficulty: 2,
      },
      {
        id: 'g8a-u5-q6',
        moduleId: 'g8a-u5',
        prompt: 'First, wash the fresh tomatoes. Next, ___ them into small cubes.',
        options: ['cutting', 'to cut', 'cut', 'cuts'],
        answerIndex: 2,
        ruleHint: '食谱/操作步骤祈使句用动词原形开头',
        explanation: '表达指令或步骤使用祈使句，直接以动词原形 cut 开头。',
        difficulty: 1,
      },
      {
        id: 'g8a-u5-q7',
        moduleId: 'g8a-u5',
        prompt: 'We need ___ of butter and two bowls of flour to bake the warm pie.',
        options: ['two tablespoon', 'two tablespoons', 'a few', 'many'],
        answerIndex: 1,
        ruleHint: '不可数名词计量：数词 + 量词复数 + of + 不可数名词',
        explanation: 'butter 不可数，前面搭配可数量词 tablespoon 的复数形式 two tablespoons。',
        difficulty: 2,
      },
      {
        id: 'g8a-u5-q8',
        moduleId: 'g8a-u5',
        prompt: 'The baked pumpkin pie filled the whole kitchen ___ a cozy aroma.',
        options: ['of', 'in', 'with', 'by'],
        answerIndex: 2,
        ruleHint: 'fill A with B（用 B 充满 A）vs be full of',
        explanation: '动词 fill 固定搭配介词 with，表示“让厨房充满香甜气息”。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 18 · 八上 U6 --------------------
  {
    id: 'g8a-u6',
    order: 18,
    band: 'g8a',
    gradeLabel: '八上·U6',
    title: 'be going to、不定式宾语与反身代词',
    codename: '行动预案与自我驱动',
    formula:
      'be going to + V原；There is/are going to be（禁 have）；plan/decide/hope/promise + to do；keep on + V-ing；too + adj. + to do',
    examples: [
      'There is going to be a robotics showcase at the plaza next Sunday.',
      'Make a realistic plan for yourself and keep on practicing every day.',
    ],
    trapWarning:
      'There be going to be 绝不能写成 There is going to have（错误）；too...to 后接动词原形，so...that 才接句子！',
    questions: [
      {
        id: 'g8a-u6-q1',
        moduleId: 'g8a-u6',
        prompt: '— What are you going to do this winter?\n— I am going to ___ acoustic guitar every evening.',
        options: ['practicing', 'practice', 'practiced', 'practices'],
        answerIndex: 1,
        ruleHint: 'be going to + 动词原形（表计划、打算）',
        explanation: 'be going to 后必须紧接动词原形 practice。',
        difficulty: 1,
      },
      {
        id: 'g8a-u6-q2',
        moduleId: 'g8a-u6',
        prompt: 'There ___ going to be an exciting drone exhibition at the base next Sunday.',
        options: ['is', 'are', 'will', 'have'],
        answerIndex: 0,
        ruleHint: 'There is/are going to be 绝不与 have 连用，单复数看后方名词',
        explanation: '后方主语 an exciting drone exhibition 为单数，因此 be 动词选 is。',
        difficulty: 1,
      },
      {
        id: 'g8a-u6-q3',
        moduleId: 'g8a-u6',
        prompt: 'She plans ___ a creative aerospace engineer when she grows up.',
        options: ['be', 'being', 'to be', 'is'],
        answerIndex: 2,
        ruleHint: 'plan / want / decide / hope + to do sth.',
        explanation: '动词 plan 后接不定式 to do 作宾语，表示“计划成为……”，选 to be。',
        difficulty: 1,
      },
      {
        id: 'g8a-u6-q4',
        moduleId: 'g8a-u6',
        prompt: 'If you keep on ___ with curiosity, you will unlock every blueprint.',
        options: ['explore', 'exploring', 'to explore', 'explored'],
        answerIndex: 1,
        ruleHint: 'keep (on) doing sth. 持续不断做某事',
        explanation: '介词 on 后接动名词，固定结构 keep on doing 选 exploring。',
        difficulty: 2,
      },
      {
        id: 'g8a-u6-q5',
        moduleId: 'g8a-u6',
        prompt: 'Make a clear action plan for ___ and celebrate every small step forward.',
        options: ['you', 'your', 'yourself', 'yours'],
        answerIndex: 2,
        ruleHint: '祈使句隐含主语 you → 指代“你自己”必须用反身代词 yourself',
        explanation: '为“你自己”制定计划，主宾同一人时使用反身代词 yourself。',
        difficulty: 2,
      },
      {
        id: 'g8a-u6-q6',
        moduleId: 'g8a-u6',
        prompt: 'Some overly strict goals are ___ rigid ___ keep for a whole year.',
        options: ['so; that', 'too; to', 'very; to', 'enough; to'],
        answerIndex: 1,
        ruleHint: 'too + 形容词 + to + 动词原形（太……而不能……）',
        explanation: '第二空后为动词原形 keep（不是完整从句），表示“太苛刻而无法坚持”，用 too...to。',
        difficulty: 2,
      },
      {
        id: 'g8a-u6-q7',
        moduleId: 'g8a-u6',
        prompt: 'Look at those dark storm clouds gathering overhead! It ___ soon.',
        options: ['rains', 'rained', 'is going to rain', 'was raining'],
        answerIndex: 2,
        ruleHint: '有明显眼前迹象表明即将发生 → 用 be going to + V原',
        explanation: '乌云压顶属于明确迹象，英语中用 be going to 表示即将发生的天气变化，选 is going to rain。',
        difficulty: 2,
      },
      {
        id: 'g8a-u6-q8',
        moduleId: 'g8a-u6',
        prompt: 'Leo promised ___ the starport blueprint before Friday afternoon.',
        options: ['finish', 'finishing', 'to finish', 'finished'],
        answerIndex: 2,
        ruleHint: 'promise + to do sth. 承诺做某事',
        explanation: '动词 promise 后固定接不定式 to do 作宾语，选 to finish。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 19 · 八上 U7 --------------------
  {
    id: 'g8a-u7',
    order: 19,
    band: 'g8a',
    gradeLabel: '八上·U7',
    title: 'will / There will be 与 more-less-fewer 红线',
    codename: '星港未来推演与资源计量',
    formula:
      'in + 时间段用 will（提问 How soon）；There will be 回答保留 there；less + 不可数，fewer + 可数复数；hundreds of 无数字两头加',
    examples: [
      'In the future, there will be less air pollution and fewer gas cars.',
      '— How soon will the shuttle launch? — In twenty minutes.',
    ],
    trapWarning:
      '区分 less（不可数）与 fewer（可数复数）是铁律；There will be 绝不能写成 There will have（错误）！',
    questions: [
      {
        id: 'g8a-u7-q1',
        moduleId: 'g8a-u7',
        prompt: 'In the clean-energy city of tomorrow, there will be ___ pollution and ___ gas cars.',
        options: ['fewer; less', 'less; fewer', 'fewer; fewer', 'less; less'],
        answerIndex: 1,
        ruleHint: 'less + 不可数名词 (pollution)；fewer + 可数复数 (cars)',
        explanation: 'pollution 为不可数名词用 less；cars 为可数名词复数用 fewer。',
        difficulty: 1,
      },
      {
        id: 'g8a-u7-q2',
        moduleId: 'g8a-u7',
        prompt: 'Humans ___ build solar research stations in deep orbit in 50 years.',
        options: ['will', 'did', 'were', 'are'],
        answerIndex: 0,
        ruleHint: 'in + 一段时间（……之后）标志一般将来时 will + V原',
        explanation: 'in 50 years 表示“50年后”，空后为动词原形 build，必须选 will。',
        difficulty: 1,
      },
      {
        id: 'g8a-u7-q3',
        moduleId: 'g8a-u7',
        prompt: '— Will there be more smart helper bots in our community?\n— Yes, ___.',
        options: ['there is', 'they will', 'there will', 'there have'],
        answerIndex: 2,
        ruleHint: 'Will there be...? 肯定回答 Yes, there will. / 否定 No, there won’t.',
        explanation: 'There be 句型的简短回答必须保留 there，不可替换成 they。',
        difficulty: 1,
      },
      {
        id: 'g8a-u7-q4',
        moduleId: 'g8a-u7',
        prompt: 'Smart tools can speed up calculations, but they ___ replace human warmth and imagination.',
        options: ['doesn’t', 'didn’t', 'won’t', 'isn’t'],
        answerIndex: 2,
        ruleHint: '对未来的否定预测：won’t (= will not) + 动词原形',
        explanation: '预测未来“不会”取代人类创造力，后接动词原形 replace，选 won’t。',
        difficulty: 2,
      },
      {
        id: 'g8a-u7-q5',
        moduleId: 'g8a-u7',
        prompt: '___ solar drones are already monitoring forest safety across the valley.',
        options: ['Hundred of', 'Hundreds of', 'Five hundreds', 'Five hundreds of'],
        answerIndex: 1,
        ruleHint: '无具体数字两头加 (hundreds of)；有具体数字不加 s 不加 of (five hundred)',
        explanation: '句首无具体数词，表示概数“数以百计的”，必须用 Hundreds of。',
        difficulty: 2,
      },
      {
        id: 'g8a-u7-q6',
        moduleId: 'g8a-u7',
        prompt: '— ___ will the orbital relay satellite be ready?\n— In two weeks.',
        options: ['How long', 'How often', 'How soon', 'How far'],
        answerIndex: 2,
        ruleHint: '对 “in + 一段时间（多久之后）” 提问必用 How soon',
        explanation: 'In two weeks 表将来“两周之后”，对应特殊疑问词固定为 How soon。',
        difficulty: 2,
      },
      {
        id: 'g8a-u7-q7',
        moduleId: 'g8a-u7',
        prompt: 'Clean maglev networks will make our daily travel much ___.',
        options: ['efficiently', 'more efficient', 'efficiency', 'most efficient'],
        answerIndex: 1,
        ruleHint: 'make + 宾语 + 形容词（much 后接形容词比较级）',
        explanation: 'make sth. + adj. 用形容词作宾补，much 修饰比较级，选 more efficient。',
        difficulty: 2,
      },
      {
        id: 'g8a-u7-q8',
        moduleId: 'g8a-u7',
        prompt: '___ a live hologram concert at the Starport Plaza tomorrow evening.',
        options: [
          'There will have',
          'There is have',
          'There will be',
          'It will have',
        ],
        answerIndex: 2,
        ruleHint: '“将来会有……”必须用 There will be，严禁出现 There will have！',
        explanation: 'There be 句型的将来时固定为 There will be，绝不能与 have 混用。',
        difficulty: 3,
      },
    ],
  },

  // -------------------- STAGE 20 · 八上 U8 --------------------
  {
    id: 'g8a-u8',
    order: 20,
    band: 'g8a',
    gradeLabel: '八上·U8',
    title: 'if 主将从现、unless 与高频动名词/形式主语',
    codename: '条件触发链终局核心',
    formula:
      'if / unless 条件句黄金铁律：主将从现 / 主祈从现（从句绝不用 will！）；unless = if...not；look forward to + V-ing；It is + adj. + to do',
    examples: [
      'If everything goes well, we will reach the beacon before dusk.',
      'We are looking forward to hearing your story at the gathering.',
    ],
    trapWarning:
      'if / unless 引导条件从句绝对禁止出现 will；look forward to 和 prefer...to 中的 to 都是介词，后面动词必加 -ing！',
    questions: [
      {
        id: 'g8a-u8-q1',
        moduleId: 'g8a-u8',
        prompt: 'If you ___ calm and listen carefully, your teammates will understand you better.',
        options: ['stay', 'will stay', 'stayed', 'staying'],
        answerIndex: 0,
        ruleHint: 'if 条件句“主将从现”——if 后面绝不用 will',
        explanation: '主句为一般将来时 will understand，if 条件从句必须用一般现在时 stay。',
        difficulty: 1,
      },
      {
        id: 'g8a-u8-q2',
        moduleId: 'g8a-u8',
        prompt: 'If everything ___ smoothly, Dad will meet us at the main gate at 7:15.',
        options: ['go', 'goes', 'will go', 'went'],
        answerIndex: 1,
        ruleHint: '主将从现 + everything 单数三单 → goes',
        explanation: '从句用一般现在时表将来，主语 everything 视为单数，故动词用三单 goes。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q3',
        moduleId: 'g8a-u8',
        prompt: 'If you disagree with others, ___ with them. Just move on politely.',
        options: ['not argue', 'don’t argue', 'won’t argue', 'didn’t argue'],
        answerIndex: 1,
        ruleHint: '主祈从现：主句表建议或劝阻时用否定祈使句 Don’t + V原',
        explanation: '主句为否定祈使句，必须以 Don’t + 动词原形（don’t argue）开头。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q4',
        moduleId: 'g8a-u8',
        prompt: 'You will miss the last express shuttle ___ you leave the station right now.',
        options: ['if', 'unless', 'because', 'until'],
        answerIndex: 1,
        ruleHint: 'unless = if...not（“除非……否则……”）',
        explanation: '句意“除非你现在就出发，否则会错过末班快车”，表否定条件选 unless。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q5',
        moduleId: 'g8a-u8',
        prompt: 'Unless the wind ___ too strong tomorrow, we will launch the glider on time.',
        options: ['is', 'will be', 'was', 'be'],
        answerIndex: 0,
        ruleHint: 'unless 同样严格遵循“主将从现”，从句用一般现在时',
        explanation: '主句 will launch 为将来时，unless 条件从句用一般现在时 is，绝不用 will be。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q6',
        moduleId: 'g8a-u8',
        prompt: 'Many explorers prefer ___ voice memos to typing long notes on the move.',
        options: ['send', 'sending', 'to send', 'sent'],
        answerIndex: 1,
        ruleHint: 'prefer doing A to doing B（to 为介词，前后动词平行用 V-ing）',
        explanation: '空后为 to typing，平行结构要求前面也用动名词 sending。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q7',
        moduleId: 'g8a-u8',
        prompt: 'We are looking forward to ___ your inspiring talk at the festival next Friday.',
        options: ['hear', 'hearing', 'heard', 'hears'],
        answerIndex: 1,
        ruleHint: 'look forward to + 名词 / V-ing（to 是介词！）',
        explanation: '固定短语 look forward to 中的 to 为介词，后面动词必须加 -ing：hearing。',
        difficulty: 2,
      },
      {
        id: 'g8a-u8-q8',
        moduleId: 'g8a-u8',
        prompt: 'It is impolite ___ a stranger about personal secrets at a first meeting.',
        options: ['ask', 'asking', 'to ask', 'asked'],
        answerIndex: 2,
        ruleHint: 'It is + adj. (+ for sb.) + to do sth.（it 作形式主语）',
        explanation: '句首 It 为形式主语，真正的主语必须用动词不定式 to ask。',
        difficulty: 3,
      },
    ],
  },
];

/**
 * Full 20-stage grammar progression (order 1..12 Pre-8A + order 13..20 Grade 8A U1–U8 = 160 drills).
 */
export const ALL_GRAMMAR_MODULES: GrammarModuleSpec[] = [
  ...GRAMMAR_PRE8A_MODULES,
  ...GRAMMAR_8A_MODULES,
].sort((a, b) => a.order - b.order);

const MODULE_BY_ID: Map<string, GrammarModuleSpec> = new Map(
  ALL_GRAMMAR_MODULES.map((m) => [m.id, m])
);

export function getGrammarModuleById(moduleId: string | null | undefined): GrammarModuleSpec | null {
  if (!moduleId) return null;
  return MODULE_BY_ID.get(moduleId) || null;
}

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function grammarStorageKey(accountId: string): string {
  return `${GRAMMAR_MASTERY_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function createInitialGrammarMastery(accountId: string): Record<string, GrammarModuleProgress> {
  const safeId = sanitizeAccountId(accountId);
  // Strict invariant: `aaa` and all new accounts start strictly at 0/20 cleared!
  if (safeId !== 'test') {
    return {};
  }

  // `test` preview account: preset first 6/20 modules cleared + 7th module with 2 wrong items for inspection
  const preset: Record<string, GrammarModuleProgress> = {};
  const now = Date.now();
  const firstSix = ALL_GRAMMAR_MODULES.slice(0, 6);
  for (let i = 0; i < firstSix.length; i += 1) {
    const mod = firstSix[i];
    preset[mod.id] = {
      moduleId: mod.id,
      attempts: 1,
      bestAccuracy: 100,
      cleared: true,
      clearedAt: now - (6 - i) * 3_600_000,
      lastWrongIds: [],
    };
  }
  const seventh = ALL_GRAMMAR_MODULES[6];
  if (seventh) {
    preset[seventh.id] = {
      moduleId: seventh.id,
      attempts: 1,
      bestAccuracy: 75,
      cleared: false,
      lastWrongIds: seventh.questions.slice(0, 2).map((q) => q.id),
    };
  }
  return preset;
}

export function loadGrammarMastery(accountId: string): Record<string, GrammarModuleProgress> {
  const safeId = sanitizeAccountId(accountId);
  const fallback = createInitialGrammarMastery(safeId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(grammarStorageKey(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, Partial<GrammarModuleProgress>> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const clean: Record<string, GrammarModuleProgress> = {};
    for (const [modId, rec] of Object.entries(parsed)) {
      if (!MODULE_BY_ID.has(modId) || !rec || typeof rec !== 'object') continue;
      const attempts =
        typeof rec.attempts === 'number' && Number.isFinite(rec.attempts)
          ? Math.max(0, Math.floor(rec.attempts))
          : 0;
      const bestAccuracy =
        typeof rec.bestAccuracy === 'number' && Number.isFinite(rec.bestAccuracy)
          ? Math.max(0, Math.min(100, Math.round(rec.bestAccuracy)))
          : 0;
      const lastWrongIds = Array.isArray(rec.lastWrongIds)
        ? rec.lastWrongIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      clean[modId] = {
        moduleId: modId,
        attempts,
        bestAccuracy,
        cleared: Boolean(rec.cleared),
        clearedAt:
          typeof rec.clearedAt === 'number' && Number.isFinite(rec.clearedAt)
            ? rec.clearedAt
            : undefined,
        lastWrongIds,
      };
    }
    return clean;
  } catch {
    return fallback;
  }
}

export function saveGrammarMastery(
  accountId: string,
  progressMap: Record<string, GrammarModuleProgress>
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(grammarStorageKey(accountId), JSON.stringify(progressMap));
  } catch {
    // Ignore storage quota / private mode restrictions cleanly
  }
}

function isModuleClearedForThreshold(
  rec: GrammarModuleProgress | undefined,
  passThresholdPct: number
): boolean {
  if (!rec) return false;
  if (rec.bestAccuracy >= passThresholdPct) return true;
  return Boolean(rec.cleared && rec.bestAccuracy >= passThresholdPct);
}

function buildSummaryFromMap(
  progressMap: Record<string, GrammarModuleProgress>,
  passThresholdPct = DEFAULT_GRAMMAR_PASS_PCT
): SprintGrammarSummary {
  const safeThreshold = Math.max(50, Math.min(100, Math.round(passThresholdPct || DEFAULT_GRAMMAR_PASS_PCT)));
  const totalModules = ALL_GRAMMAR_MODULES.length;

  let clearedCount = 0;
  let nextRecommendedModule: GrammarModuleSpec | null = null;
  const weakModuleIds: string[] = [];

  const bandCounts: Record<GrammarStageBand, { cleared: number; total: number }> = {
    foundation_g7a: { cleared: 0, total: 0 },
    g7b: { cleared: 0, total: 0 },
    g8a: { cleared: 0, total: 0 },
  };

  for (const mod of ALL_GRAMMAR_MODULES) {
    bandCounts[mod.band].total += 1;
    const rec = progressMap[mod.id];
    const cleared = isModuleClearedForThreshold(rec, safeThreshold);
    if (cleared) {
      clearedCount += 1;
      bandCounts[mod.band].cleared += 1;
    } else if (!nextRecommendedModule) {
      nextRecommendedModule = mod;
    }

    if (rec && rec.attempts > 0 && (!cleared || rec.lastWrongIds.length > 0)) {
      weakModuleIds.push(mod.id);
    }
  }

  const bands: GrammarBandSummary[] = BAND_ORDER.map(({ band, label }) => ({
    band,
    label,
    cleared: bandCounts[band].cleared,
    total: bandCounts[band].total,
  }));

  const percent = totalModules > 0 ? Math.round((clearedCount / totalModules) * 100) : 0;
  const isAllPre8aAnd8aComplete = totalModules > 0 && clearedCount >= totalModules;

  return {
    totalModules,
    clearedCount,
    percent,
    isAllPre8aAnd8aComplete,
    bands,
    nextRecommendedModule,
    weakModuleIds,
  };
}

export function getSprintGrammarSummary(
  accountId: string,
  passThresholdPct = DEFAULT_GRAMMAR_PASS_PCT
): SprintGrammarSummary {
  const map = loadGrammarMastery(accountId);
  return buildSummaryFromMap(map, passThresholdPct);
}

/**
 * Records a completed grammar drill module attempt, persists mastery state,
 * and computes tightened scarcity rewards (Coins, XP, Key Shards, Full Keys & Chests):
 * - Single module newly cleared: +1200 coins, +260 XP, +20 keyShards (+25 on 100%),
 *   bronze_supply chest (silver_elite on 100%), 0 full keys
 * - Band newly completed (6/6 or 8/8): bonus +1500 coins, +200 XP, +1 full Key + gold_vault chest
 * - All 20/20 modules newly completed: bonus +3600 coins, +500 XP, +2 full Keys + crimson_mythic chest
 */
export function recordGrammarModuleAttempt(
  accountId: string,
  moduleId: string,
  correctCount: number,
  totalCount: number,
  wrongQuestionIds: string[],
  passThresholdPct = DEFAULT_GRAMMAR_PASS_PCT
): GrammarAttemptResult {
  const safeThreshold = Math.max(50, Math.min(100, Math.round(passThresholdPct || DEFAULT_GRAMMAR_PASS_PCT)));
  const safeTotal = Math.max(1, Math.floor(totalCount || 1));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(correctCount || 0)));
  const accuracy = Math.round((safeCorrect / safeTotal) * 100);
  const passed = accuracy >= safeThreshold;

  const prevMap = loadGrammarMastery(accountId);
  const prevSummary = buildSummaryFromMap(prevMap, safeThreshold);
  const targetMod = MODULE_BY_ID.get(moduleId);

  const prevRec = prevMap[moduleId];
  const wasCleared = isModuleClearedForThreshold(prevRec, safeThreshold);
  const bestAccuracy = Math.max(prevRec?.bestAccuracy || 0, accuracy);
  const nextCleared = wasCleared || passed;
  const newlyCleared = !wasCleared && nextCleared;

  const cleanWrongIds = passed
    ? []
    : Array.from(
        new Set(
          (wrongQuestionIds || []).filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        )
      );

  const nextMap: Record<string, GrammarModuleProgress> = {
    ...prevMap,
    [moduleId]: {
      moduleId,
      attempts: (prevRec?.attempts || 0) + 1,
      bestAccuracy,
      cleared: nextCleared,
      clearedAt: nextCleared ? prevRec?.clearedAt || Date.now() : prevRec?.clearedAt,
      lastWrongIds: cleanWrongIds,
    },
  };

  saveGrammarMastery(accountId, nextMap);
  const summary = buildSummaryFromMap(nextMap, safeThreshold);

  let bandNewlyCompleted: GrammarStageBand | null = null;
  if (newlyCleared && targetMod) {
    const prevBand = prevSummary.bands.find((b) => b.band === targetMod.band);
    const nextBand = summary.bands.find((b) => b.band === targetMod.band);
    if (
      prevBand &&
      nextBand &&
      nextBand.total > 0 &&
      prevBand.cleared < prevBand.total &&
      nextBand.cleared >= nextBand.total
    ) {
      bandNewlyCompleted = targetMod.band;
    }
  }

  const all20NewlyCompleted =
    newlyCleared && !prevSummary.isAllPre8aAnd8aComplete && summary.isAllPre8aAnd8aComplete;

  let coinsAwarded = 0;
  let xpAwarded = 0;
  let gachaKeysAwarded = 0;
  let keyShardsAwarded = 0;
  let chestAwarded: WarehouseChestTier | null = null;

  if (newlyCleared) {
    const isPerfect = accuracy === 100;
    coinsAwarded = 1200;
    xpAwarded = 260;
    keyShardsAwarded = isPerfect ? 25 : 20;
    chestAwarded = isPerfect ? 'silver_elite' : 'bronze_supply';
  } else if (passed) {
    coinsAwarded = 260;
    xpAwarded = 80;
  } else {
    coinsAwarded = Math.max(40, Math.round(accuracy * 1.5));
    xpAwarded = 35;
  }

  if (bandNewlyCompleted) {
    coinsAwarded += 1500;
    xpAwarded += 200;
    gachaKeysAwarded += 1;
    chestAwarded = 'gold_vault';
  }

  if (all20NewlyCompleted) {
    coinsAwarded += 3600;
    xpAwarded += 500;
    gachaKeysAwarded += 2;
    chestAwarded = 'crimson_mythic';
  }

  return {
    accuracy,
    passed,
    newlyCleared,
    bandNewlyCompleted,
    all20NewlyCompleted,
    coinsAwarded,
    xpAwarded,
    gachaKeysAwarded,
    keyShardsAwarded,
    chestAwarded,
    summary,
  };
}
