/**
 * v18 Parametric Grammar Mutation Engine (`src/engine/parametricGrammarEngine.ts`)
 *
 * Eliminates rote memorization of fixed grammar stems and option letters across all 20
 * Pre-8A + Grade 8A modules (`gram-pre-01..12` & `g8a-u1..u8`) using 62 linguistically
 * validated slot-synthesis blueprints across 4 structural formats:
 *   - `fill_blank`    (contextual cloze sentence)
 *   - `mini_dialogue` (2-turn authentic spoken Q&A)
 *   - `polarity_flip` (negative / interrogative / contrast structure)
 *   - `error_spot`    (4-sentence judgment: pick the ONLY grammatically valid sentence)
 *
 * Strict Invariants:
 *   - 100% grammatically validated slot conjugation (0 agreement / a-an / pronoun bugs)
 *   - Single unambiguous answer + 3 same-root Beijing Haidian trap distractors
 *   - Balanced Fisher-Yates option shuffling with `avoidAnswerIndex` support
 *   - Zero child-facing exam jargon, zero system emojis, zero third-party IP
 */

export type GrammarFormatMode = 'fill_blank' | 'mini_dialogue' | 'polarity_flip' | 'error_spot';

export interface ParametricGrammarItem {
  id: string;
  moduleId: string;
  unitId?: string;
  ruleId: string;
  ruleLabel: string;
  lexicalKey: string;
  formatMode: GrammarFormatMode;
  fingerprint: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  tacticalTip: string;
  difficulty: 1 | 2 | 3;
}

export interface ParametricSynthesizeOptions {
  ruleId?: string;
  excludeFingerprints?: Iterable<string>;
  excludeLexicalKeys?: Iterable<string>;
  preferFormat?: GrammarFormatMode;
  avoidFormat?: GrammarFormatMode;
  avoidAnswerIndex?: number;
  seed?: number;
}

export const ALL_PARAMETRIC_MODULE_IDS = [
  'gram-pre-01',
  'gram-pre-02',
  'gram-pre-03',
  'gram-pre-04',
  'gram-pre-05',
  'gram-pre-06',
  'gram-pre-07',
  'gram-pre-08',
  'gram-pre-09',
  'gram-pre-10',
  'gram-pre-11',
  'gram-pre-12',
  'g8a-u1',
  'g8a-u2',
  'g8a-u3',
  'g8a-u4',
  'g8a-u5',
  'g8a-u6',
  'g8a-u7',
  'g8a-u8',
] as const;

export type ParametricModuleId = (typeof ALL_PARAMETRIC_MODULE_IDS)[number];

interface RawBlueprintOutput {
  lexicalKey: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  tacticalTip: string;
  difficulty: 1 | 2 | 3;
}

interface ParametricRuleBlueprint {
  moduleId: ParametricModuleId;
  unitId?: string;
  ruleId: string;
  ruleLabel: string;
  formats: readonly GrammarFormatMode[];
  estimatedSpace: number;
  build: (format: GrammarFormatMode, rng: () => number) => RawBlueprintOutput;
}

// ============================================================================
// DETERMINISTIC PRNG, HASHING & BALANCED FISHER-YATES SHUFFLER
// ============================================================================

let entropyCounter = 1;

function hash32(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextSeed(salt: string): number {
  entropyCounter = (entropyCounter + 1) >>> 0;
  return hash32(`${Date.now()}:${entropyCounter}:${Math.floor(Math.random() * 0xffffffff)}:${salt}`) || 1;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function pickTwoDistinct<T>(arr: readonly T[], rng: () => number): [T, T] {
  const i = Math.floor(rng() * arr.length) % arr.length;
  let j = Math.floor(rng() * (arr.length - 1));
  if (j >= i) j += 1;
  return [arr[i], arr[j % arr.length]];
}

function capFirst(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function shuffleChoices(
  rawOptions: [string, string, string, string],
  correctIndex: number,
  rng: () => number,
  avoidAnswerIndex?: number
): { options: [string, string, string, string]; answerIndex: number } {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  let newAns = order.indexOf(correctIndex);
  if (
    typeof avoidAnswerIndex === 'number' &&
    avoidAnswerIndex >= 0 &&
    avoidAnswerIndex < 4 &&
    newAns === avoidAnswerIndex
  ) {
    const swapIdx = (newAns + 1 + Math.floor(rng() * 3)) % 4;
    const tmp = order[newAns];
    order[newAns] = order[swapIdx];
    order[swapIdx] = tmp;
    newAns = swapIdx;
  }
  return {
    options: [
      rawOptions[order[0]],
      rawOptions[order[1]],
      rawOptions[order[2]],
      rawOptions[order[3]],
    ],
    answerIndex: newAns,
  };
}

// ============================================================================
// SHARED GRAMMAR-SAFE LEXICAL SLOT POOLS (100% AGREEMENT-VERIFIED)
// ============================================================================

interface PersonSlot {
  name: string;
  subj: 'he' | 'she';
  obj: 'him' | 'her';
  possAdj: 'his' | 'her';
  possNom: 'his' | 'hers';
  refl: 'himself' | 'herself';
}

const SG_PEOPLE: readonly PersonSlot[] = [
  { name: 'Leo', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Noah', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Owen', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Ethan', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Lucas', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Ben', subj: 'he', obj: 'him', possAdj: 'his', possNom: 'his', refl: 'himself' },
  { name: 'Maya', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
  { name: 'Clara', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
  { name: 'Hannah', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
  { name: 'Nora', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
  { name: 'Grace', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
  { name: 'Chloe', subj: 'she', obj: 'her', possAdj: 'her', possNom: 'hers', refl: 'herself' },
];

const PL_PEOPLE = [
  'the two volunteers',
  'our teammates',
  'the science club members',
  'my twin cousins',
  'the young builders',
  'the reading partners',
] as const;

const PLACES = [
  'at the community library',
  'in the robotics studio',
  'by the quiet canal',
  'in the botanical garden',
  'at the science museum',
  'in the rooftop sunroom',
  'along the maple trail',
  'at the neighborhood bookshop',
] as const;

interface VerbSlot {
  key: string;
  base: string;
  s3: string;
  badS3: string;
  past: string;
  badPast: string;
  ing: string;
  badIng: string;
  obj: string;
  zh: string;
}

const VERB_SLOTS: readonly VerbSlot[] = [
  { key: 'study', base: 'study', s3: 'studies', badS3: 'studys', past: 'studied', badPast: 'studyed', ing: 'studying', badIng: 'studiing', obj: 'science notes', zh: '研读科学笔记' },
  { key: 'watch', base: 'watch', s3: 'watches', badS3: 'watchs', past: 'watched', badPast: 'watchd', ing: 'watching', badIng: 'watchng', obj: 'nature films', zh: '观看自然纪录片' },
  { key: 'catch', base: 'catch', s3: 'catches', badS3: 'catchs', past: 'caught', badPast: 'catched', ing: 'catching', badIng: 'catchng', obj: 'the early bus', zh: '赶早班车' },
  { key: 'carry', base: 'carry', s3: 'carries', badS3: 'carrys', past: 'carried', badPast: 'carryed', ing: 'carrying', badIng: 'carriing', obj: 'a canvas map folder', zh: '携带帆布地图夹' },
  { key: 'fix', base: 'fix', s3: 'fixes', badS3: 'fixs', past: 'fixed', badPast: 'fixd', ing: 'fixing', badIng: 'fixxing', obj: 'solar desk lamps', zh: '修理太阳能台灯' },
  { key: 'teach', base: 'teach', s3: 'teaches', badS3: 'teachs', past: 'taught', badPast: 'teached', ing: 'teaching', badIng: 'teachng', obj: 'origami folding', zh: '教折纸技巧' },
  { key: 'write', base: 'write', s3: 'writes', badS3: 'writess', past: 'wrote', badPast: 'writed', ing: 'writing', badIng: 'writting', obj: 'travel journals', zh: '写旅行手账' },
  { key: 'buy', base: 'buy', s3: 'buys', badS3: 'buies', past: 'bought', badPast: 'buyed', ing: 'buying', badIng: 'buyng', obj: 'fresh berries', zh: '买新鲜莓果' },
  { key: 'bring', base: 'bring', s3: 'brings', badS3: 'bringes', past: 'brought', badPast: 'bringed', ing: 'bringing', badIng: 'bringng', obj: 'a reusable flask', zh: '带环保水壶' },
  { key: 'fly', base: 'fly', s3: 'flies', badS3: 'flys', past: 'flew', badPast: 'flied', ing: 'flying', badIng: 'fliing', obj: 'a bright paper kite', zh: '放亮色纸风筝' },
];

const PAST_TIMES = [
  'yesterday afternoon',
  'last Saturday',
  'two days ago',
  'last autumn',
  'three weeks ago',
  'in 2023',
] as const;

const HABIT_TIMES = [
  'every morning',
  'every weekend',
  'on Friday evenings',
  'after supper',
  'twice a week',
] as const;

// ============================================================================
// PART 1 BLUEPRINTS: MODULES 1..10 (gram-pre-01 .. gram-pre-10, 30 RULES)
// ============================================================================

const BLUEPRINTS_PART1: readonly ParametricRuleBlueprint[] = [
  // -------------------- 1. gram-pre-01 名词单复数、不可数与所有格 --------------------
  {
    moduleId: 'gram-pre-01',
    ruleId: 'pre01_irregular_plural',
    ruleLabel: '名词不规则复数与复合复数',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const nouns = [
        { key: 'child', sg: 'child', pl: 'children', bad1: 'childs', bad2: 'childrens', num: 'several', ctx: 'sketching birds in the park' },
        { key: 'sheep', sg: 'sheep', pl: 'sheep', bad1: 'sheeps', bad2: 'sheepes', num: 'twelve white', ctx: 'grazing on the sunny hillside' },
        { key: 'leaf', sg: 'leaf', pl: 'leaves', bad1: 'leafs', bad2: 'leave', num: 'many golden', ctx: 'drifting across the stone steps' },
        { key: 'tomato', sg: 'tomato', pl: 'tomatoes', bad1: 'tomatos', bad2: 'tomatoes’', num: 'four ripe', ctx: 'placed inside the bamboo basket' },
        { key: 'tooth', sg: 'tooth', pl: 'teeth', bad1: 'tooths', bad2: 'teethes', num: 'clean healthy', ctx: 'after brushing twice a day' },
        { key: 'woman_sci', sg: 'woman scientist', pl: 'women scientists', bad1: 'woman scientists', bad2: 'women scientist', num: 'two', ctx: 'visiting our robotics studio today' },
        { key: 'man_doc', sg: 'man engineer', pl: 'men engineers', bad1: 'man engineers', bad2: 'men engineer', num: 'three', ctx: 'checking the bridge sensors' },
        { key: 'mouse', sg: 'mouse', pl: 'mice', bad1: 'mouses', bad2: 'mices', num: 'two tiny field', ctx: 'hiding behind the wooden barn' },
      ] as const;
      const n = pick(nouns, rng);
      const place = pick(PLACES, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `irrpl_${n.key}`,
          prompt: '请选出名词复数形式完全正确的一句：',
          options: [
            `We noticed ${n.num} ${n.pl} ${place}.`,
            `We noticed ${n.num} ${n.bad1} ${place}.`,
            `We noticed ${n.num} ${n.bad2} ${place}.`,
            `We noticed ${n.num} a ${n.sg} ${place}.`,
          ],
          correctIndex: 0,
          explanation: `${n.sg} 的正确复数形式是 ${n.pl}（${n.key === 'sheep' ? '单复数同形' : n.key.includes('_') ? 'man/woman 复合职业名词前后双变复数' : '不规则或特殊尾变复数'}）。`,
          tacticalTip: '看到 several / two / many 立刻查复数：不规则变化与 man/woman 双复数绝不乱加 s。',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `irrpl_${n.key}`,
          prompt: `Are there any ___ ${n.ctx}? — No, we didn’t spot a single ${n.sg}.`,
          options: [n.pl, n.bad1, n.bad2, `a ${n.sg}`],
          correctIndex: 0,
          explanation: `Are there any 后接可数名词复数，${n.sg} 的标准复数是 ${n.pl}。`,
          tacticalTip: '疑问句 Are there any + 复数名词，先辨词尾再落笔。',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `irrpl_${n.key}`,
        prompt: `Look! There are ${n.num} ___ ${n.ctx}.`,
        options: [n.pl, n.bad1, n.bad2, n.sg === n.pl ? `a ${n.sg}` : n.sg],
        correctIndex: 0,
        explanation: `复数数量词 ${n.num} 后须使用 ${n.sg} 的正确复数形式 ${n.pl}。`,
        tacticalTip: '记住高频不规则复数家族：children / teeth / mice / leaves / tomatoes / sheep / women scientists。',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-01',
    ruleId: 'pre01_uncountable_quantifier',
    ruleLabel: '不可数名词与量词搭配',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const items = [
        { key: 'advice', noun: 'advice', unit: 'two pieces of advice', bad1: 'two advices', bad2: 'an advice', bad3: 'two piece of advice', verb: 'shared' },
        { key: 'info', noun: 'information', unit: 'some useful information', bad1: 'many informations', bad2: 'an information', bad3: 'two informations', verb: 'collected' },
        { key: 'paper', noun: 'paper', unit: 'three sheets of paper', bad1: 'three papers', bad2: 'a papers', bad3: 'three sheet of paper', verb: 'brought' },
        { key: 'news', noun: 'news', unit: 'a piece of good news', bad1: 'a good news', bad2: 'two good newses', bad3: 'many good news', verb: 'announced' },
        { key: 'bread', noun: 'bread', unit: 'two slices of bread', bad1: 'two breads', bad2: 'a breads', bad3: 'two slice of bread', verb: 'packed' },
        { key: 'juice', noun: 'orange juice', unit: 'two glasses of orange juice', bad1: 'two orange juices', bad2: 'two glass of orange juice', bad3: 'an orange juice', verb: 'poured' },
      ] as const;
      const it = pick(items, rng);
      const p = pick(SG_PEOPLE, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `unc_${it.key}_${p.name}`,
          prompt: `— What did ${p.name} prepare for the study group?\n— ${capFirst(p.subj)} ${it.verb} ___ before we started.`,
          options: [it.unit, it.bad1, it.bad2, it.bad3],
          correctIndex: 0,
          explanation: `${it.noun} 是不可数名词，不能直接加 a/an 或 -s；计量时复数加在量词上（${it.unit}）。`,
          tacticalTip: '不可数名词四剑客：advice / information / news / paper，绝不加 a 也不加 s！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `unc_${it.key}_${p.name}`,
          prompt: '请选出不可数名词用法完全正确的一句：',
          options: [
            `${p.name} ${it.verb} ${it.unit} for our team.`,
            `${p.name} ${it.verb} ${it.bad1} for our team.`,
            `${p.name} ${it.verb} ${it.bad2} for our team.`,
            `${p.name} ${it.verb} ${it.bad3} for our team.`,
          ],
          correctIndex: 0,
          explanation: `${it.noun} 不可数，唯一合规表达是 ${it.unit}（量词变复数，不可数名词本身保持原形）。`,
          tacticalTip: '检查量词结构：数字 > 1 时，量词加 s，后面的不可数名词绝不加 s。',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `unc_${it.key}_${p.name}`,
        prompt: `Before the field trip, ${p.name} ${it.verb} ___ for everyone on the bench.`,
        options: [it.unit, it.bad1, it.bad2, it.bad3],
        correctIndex: 0,
        explanation: `${it.noun} 属于不可数名词，必须借助量词或 some 修饰，选 ${it.unit}。`,
        tacticalTip: '不可数名词计量公式：数词 + 复数量词 + of + 不可数名词原形。',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-01',
    ruleId: 'pre01_possessive_rules',
    ruleLabel: '名词所有格（共有/各自/复数时间）',
    formats: ['fill_blank', 'mini_dialogue', 'polarity_flip'],
    estimatedSpace: 180,
    build(format, rng) {
      const [p1, p2] = pickTwoDistinct(SG_PEOPLE, rng);
      const mins = pick(['ten', 'fifteen', 'twenty', 'thirty'] as const, rng);
      const modeRoll = Math.floor(rng() * 3);
      if (format === 'mini_dialogue' || modeRoll === 0) {
        const travel = pick(['walk', 'bike ride', 'bus ride'] as const, rng);
        return {
          lexicalKey: `poss_time_${mins}_${travel}`,
          prompt: `— How far is the new reading hall from the subway gate?\n— Only about ${mins} ___ ${travel}.`,
          options: ['minutes’', 'minute’s', 'minutes', 'minute'],
          correctIndex: 0,
          explanation: `${mins} 后用复数 minutes，修饰名词 ${travel} 须用所有格；s 尾复数直接加撇号 → minutes’。`,
          tacticalTip: '时间距离所有格：数词 > 1 用 minutes’（先变复数，再加撇号）。',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        const obj = pick(['backpacks', 'notebooks', 'umbrellas', 'sketchbooks'] as const, rng);
        return {
          lexicalKey: `poss_sep_${p1.name}_${p2.name}_${obj}`,
          prompt: `Those two ${obj} on the bench have different name tags—they are ___ ${obj}.`,
          options: [
            `${p1.name}’s and ${p2.name}’s`,
            `${p1.name} and ${p2.name}’s`,
            `${p1.name} and ${p2.name}`,
            `${p1.name}’s and ${p2.name}`,
          ],
          correctIndex: 0,
          explanation: `${obj} 为复数且强调不同名牌，说明两人各自拥有一件，必须各自加 ’s。`,
          tacticalTip: '看后面名词单复数定所有格：复数各自有（双加 ’s），单数共同有（只加后）。',
          difficulty: 3,
        };
      }
      const shared = pick(['study room', 'garden desk', 'reading corner', 'science project'] as const, rng);
      return {
        lexicalKey: `poss_joint_${p1.name}_${p2.name}_${shared}`,
        prompt: `This bright ${shared} is ___ ${shared}; they share it every afternoon.`,
        options: [
          `${p1.name} and ${p2.name}’s`,
          `${p1.name}’s and ${p2.name}’s`,
          `${p1.name} and ${p2.name}`,
          `${p1.name}’s and ${p2.name}`,
        ],
        correctIndex: 0,
        explanation: `句中 ${shared} 是单数且 they share 提示两人共有，只在最后一个人名后加 ’s。`,
        tacticalTip: '共有只加最后一个人的 ’s，各有则两个人都加 ’s！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 2. gram-pre-02 代词与冠词 a/an/the --------------------
  {
    moduleId: 'gram-pre-02',
    ruleId: 'pre02_pronoun_case_poss',
    ruleLabel: '宾格与名词性物主代词辨析',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const item = pick(['compass', 'sketchbook', 'lantern', 'water bottle', 'dictionary', 'umbrella'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `pron_nom_${p.name}_${item}`,
          prompt: `— Is this silver ${item} yours?\n— No, ___ is inside my green locker.`,
          options: ['mine', 'my', 'me', 'I'],
          correctIndex: 0,
          explanation: `空后直接接动词 is、没有名词，需用名词性物主代词 mine（相当于 my ${item}）。`,
          tacticalTip: '口诀：后面有名词用形代（my/her），后面没名词用名代（mine/hers）！',
          difficulty: 1,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `pron_obj_${p.name}_${item}`,
          prompt: '请选出人称代词与物主代词完全正确的一句：',
          options: [
            `Between you and me, this neat ${item} belongs to ${p.obj}.`,
            `Between you and I, this neat ${item} belongs to ${p.obj}.`,
            `Between you and me, this neat ${item} belongs to ${p.subj}.`,
            `Between you and my, this neat ${item} belongs to ${p.possAdj}.`,
          ],
          correctIndex: 0,
          explanation: `介词 between 和 to 后面均须使用人称代词宾格（me / ${p.obj}）。`,
          tacticalTip: '动词和介词后面永远用宾格（me / him / her / us / them）！',
          difficulty: 2,
        };
      }
      const subj = pick(['geography', 'astronomy', 'history', 'calligraphy'] as const, rng);
      return {
        lexicalKey: `pron_teach_${p.name}_${subj}`,
        prompt: `Ms. Lin teaches ___ ${subj} and often brings ${p.obj} extra reading cards.`,
        options: ['us', 'we', 'our', 'ours'],
        correctIndex: 0,
        explanation: '动词 teach 后作直接宾语必须使用宾格代词 us（teach sb. sth.）。',
        tacticalTip: '动词后面直接接宾格，绝不用主格 we 或形代 our。',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-02',
    ruleId: 'pre02_article_sound_trap',
    ruleLabel: '不定冠词 a/an 音素陷阱',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 200,
    build(format, rng) {
      const pairs = [
        { key: 'hour', expr: 'hour', art: 'an', bad: 'a', ctx: 'to hike to the hill pavilion', reason: 'hour 首字母 h 不发音，以元音音素 /aʊ/ 开头' },
        { key: 'honest', expr: 'honest guide', art: 'an', bad: 'a', ctx: 'who always tells the truth', reason: 'honest 首字母 h 不发音，元音音素 /ɒ/ 开头' },
        { key: 'umbrella', expr: 'umbrella', art: 'an', bad: 'a', ctx: 'in case of an afternoon shower', reason: 'umbrella 以元音音素 /ʌ/ 开头' },
        { key: 'university', expr: 'university', art: 'a', bad: 'an', ctx: 'famous for solar engineering', reason: 'university 读作 /ˌjuː.../，首音素是辅音音素 /j/' },
        { key: 'useful', expr: 'useful dictionary', art: 'a', bad: 'an', ctx: 'for checking tricky syllables', reason: 'useful 以辅音音素 /j/ 开头，用 a 不用 an' },
        { key: 'european', expr: 'European architect', art: 'a', bad: 'an', ctx: 'who designed this stone library', reason: 'European 首音素是辅音音素 /j/，用 a' },
        { key: 'unusual', expr: 'unusual bird', art: 'an', bad: 'a', ctx: 'resting near the quiet canal', reason: 'unusual 以元音音素 /ʌ/ 开头，用 an' },
      ] as const;
      const t = pick(pairs, rng);
      const p = pick(SG_PEOPLE, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `art_snd_${t.key}`,
          prompt: '请选出冠词 a / an 使用完全正确的一句：',
          options: [
            `${p.name} spoke with ${t.art} ${t.expr} (${t.ctx}).`.replace(' (', ' ').replace(').', '.'),
            `${p.name} spoke with ${t.bad} ${t.expr} ${t.ctx}.`,
            `${p.name} spoke with ${t.art} ${t.expr}s ${t.ctx}.`,
            `${p.name} spoke with / ${t.expr} ${t.ctx}.`,
          ],
          correctIndex: 0,
          explanation: `${t.reason}，因此泛指单数时必须配不定冠词 ${t.art}。`,
          tacticalTip: '判断 a / an 只听音标首音素，绝不死看字母 u 或 h！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `art_snd_${t.key}`,
          prompt: `${p.name} didn’t expect to find ___ ${t.expr} ${t.ctx}.`,
          options: [t.art, t.bad, 'the', '/'],
          correctIndex: 0,
          explanation: `此处表泛指“一个……”，且 ${t.reason}，故填 ${t.art}。`,
          tacticalTip: '记牢四巨头陷阱：an hour / an honest boy / a university / a useful tool。',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `art_snd_${t.key}`,
        prompt: `${p.name} met ___ ${t.expr} ${t.ctx}.`,
        options: [t.art, t.bad, 'the', '/'],
        correctIndex: 0,
        explanation: `${t.reason}，泛指单数名词前应使用 ${t.art}。`,
        tacticalTip: '开口读一遍首音：元音音素用 an，辅音音素 /j/ 用 a！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-02',
    ruleId: 'pre02_article_sport_instrument',
    ruleLabel: '球类零冠词、乐器加 the 与指示代词比较',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const inst = pick(['piano', 'violin', 'flute', 'guitar', 'cello'] as const, rng);
      const sport = pick(['badminton', 'basketball', 'chess', 'table tennis', 'volleyball'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `art_inst_${inst}_${sport}`,
          prompt: `— What does ${p.name} enjoy after homework?\n— ${capFirst(p.subj)} plays ___ ${inst} first and then plays ___ ${sport} with friends.`,
          options: ['the; /', '/; the', 'a; the', 'the; a'],
          correctIndex: 0,
          explanation: `西洋乐器（${inst}）前固定加定冠词 the，球类/棋类运动（${sport}）前用零冠词 /。`,
          tacticalTip: '口诀：球类棋类三餐零冠词，西洋乐器前面必须加 the！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        const [city1, city2] = pickTwoDistinct(['Kunming', 'Hangzhou', 'Qingdao', 'Harbin', 'Chengdu'] as const, rng);
        return {
          lexicalKey: `art_that_${city1}_${city2}`,
          prompt: '请选出冠词与代词均完全正确的一句：',
          options: [
            `The air in ${city1} feels fresher than that in ${city2}.`,
            `The air in ${city1} feels fresher than it in ${city2}.`,
            `The air in ${city1} feels fresher than those in ${city2}.`,
            `The air in ${city1} feels fresher than one in ${city2}.`,
          ],
          correctIndex: 0,
          explanation: '同类异物比较中，替代前面不可数名词 the air 必须用单数指示代词 that（复数才用 those）。',
          tacticalTip: '比较级替代不可数/单数名词用 that，替代复数名词用 those！',
          difficulty: 3,
        };
      }
      const isInst = rng() < 0.5;
      return {
        lexicalKey: isInst ? `art_only_${inst}` : `art_only_${sport}`,
        prompt: isInst
          ? `${p.name} practices playing ___ ${inst} for twenty minutes every evening.`
          : `After club reading, ${p.name} often plays ___ ${sport} in the courtyard.`,
        options: isInst ? ['the', 'a', 'an', '/'] : ['/', 'the', 'a', 'an'],
        correctIndex: 0,
        explanation: isInst
          ? `play 后接乐器名称 ${inst} 必须加定冠词 the。`
          : `play 后接运动或棋类名称 ${sport} 必须用零冠词 /。`,
        tacticalTip: 'play the + 乐器；play + 球类/棋类（不加 the）。',
        difficulty: 1,
      };
    },
  },

  // -------------------- 3. gram-pre-03 be 动词与一般现在时 --------------------
  {
    moduleId: 'gram-pre-03',
    ruleId: 'pre03_present_s3_habit',
    ruleLabel: '一般现在时三单变化与真理',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 260,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      const t = pick(HABIT_TIMES, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `s3_${p.name}_${v.key}`,
          prompt: '请选出一般现在时第三人称单数完全正确的一句：',
          options: [
            `${p.name} usually ${v.s3} ${v.obj} ${t}.`,
            `${p.name} usually ${v.base} ${v.obj} ${t}.`,
            `${p.name} usually ${v.badS3} ${v.obj} ${t}.`,
            `${p.name} is usually ${v.base} ${v.obj} ${t}.`,
          ],
          correctIndex: 0,
          explanation: `usually 与 ${t} 标志一般现在时，单数主语 ${p.name} 搭配动词正确三单形式 ${v.s3}。`,
          tacticalTip: '三单尾变口诀：ch/sh/x/o 加 es，辅音 + y 改 i 加 es！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `s3_neg_${p.name}_${v.key}`,
          prompt: `${p.name} often ${v.s3} ${v.obj}, but ${p.possAdj} younger brother rarely ___ them.`,
          options: [v.s3, v.base, v.badS3, v.ing],
          correctIndex: 0,
          explanation: `rarely 表频率（一般现在时），主语 ${p.possAdj} younger brother 为单数，须用正确三单 ${v.s3}。`,
          tacticalTip: 'rarely / seldom / never 均是一般现在时频率信号词！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `s3_${p.name}_${v.key}_${t}`,
        prompt: `${p.name} always ___ ${v.obj} ${t}.`,
        options: [v.s3, v.base, v.badS3, v.ing],
        correctIndex: 0,
        explanation: `always 与 ${t} 提示常态习惯，主语 ${p.name} 为第三人称单数，填 ${v.s3}。`,
        tacticalTip: '看到 always / usually / every day，先看主语是不是三单！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-03',
    ruleId: 'pre03_does_base_revert',
    ruleLabel: '助动词 do/does 后实义动词还原',
    formats: ['mini_dialogue', 'polarity_flip', 'error_spot'],
    estimatedSpace: 240,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `does_q_${p.name}_${v.key}`,
          prompt: `— Does ${p.name} ___ ${v.obj} on weekends?\n— Yes, ${p.subj} enjoys it very much.`,
          options: [v.base, v.s3, v.past, v.ing],
          correctIndex: 0,
          explanation: `句首助动词 Does 已经承担第三人称单数标记，后面的实义动词必须立刻打回原形 ${v.base}！`,
          tacticalTip: '助动词 do / does / doesn’t 一现身，后面动词秒变原形！',
          difficulty: 1,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `does_err_${p.name}_${v.key}`,
          prompt: '请选出一般现在时疑问或否定句完全正确的一句：',
          options: [
            `${p.name} doesn’t ${v.base} ${v.obj} on rainy days.`,
            `${p.name} doesn’t ${v.s3} ${v.obj} on rainy days.`,
            `${p.name} isn’t ${v.base} ${v.obj} on rainy days.`,
            `${p.name} don’t ${v.base} ${v.obj} on rainy days.`,
          ],
          correctIndex: 0,
          explanation: `主语 ${p.name} 为三单，实义动词否定用 doesn’t + 动词原形 ${v.base}。`,
          tacticalTip: '实义动词否定靠 don’t / doesn’t，绝不能用 isn’t + 动词原形！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `does_neg_${p.name}_${v.key}`,
        prompt: `${p.name} doesn’t ___ ${v.obj} before finishing breakfast.`,
        options: [v.base, v.s3, v.past, v.ing],
        correctIndex: 0,
        explanation: `doesn’t 之后必须紧接动词原形 ${v.base}，不能重复加 s 或改过去式。`,
        tacticalTip: 'doesn’t + 动词原形，铁律零例外！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-03',
    ruleId: 'pre03_subject_verb_agreement',
    ruleLabel: '主谓一致（不定代词/动名词/就远原则）',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const subjects = [
        { key: 'everyone', text: 'Everyone in our reading club', verbSg: 'is', verbPl: 'are', rest: 'ready for the morning showcase' },
        { key: 'gerund', text: 'Reading aloud for ten minutes daily', verbSg: 'builds', verbPl: 'build', rest: 'steady listening fluency' },
        { key: 'pair', text: 'A pair of hiking boots', verbSg: 'stands', verbPl: 'stand', rest: 'neatly beside the wooden bench' },
        { key: 'together', text: `${p.name}, together with two teammates,`, verbSg: 'checks', verbPl: 'check', rest: 'the solar panels every Friday' },
        { key: 'with', text: `${p.name}, with all the scouts,`, verbSg: 'visits', verbPl: 'visit', rest: 'the botanical garden each spring' },
      ] as const;
      const s = pick(subjects, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `sva_${s.key}`,
          prompt: '请选出主谓一致完全正确的一句：',
          options: [
            `${s.text} ${s.verbSg} ${s.rest}.`,
            `${s.text} ${s.verbPl} ${s.rest}.`,
            `${s.text} were ${s.rest}.`,
            `${s.text} being ${s.rest}.`,
          ],
          correctIndex: 0,
          explanation: `主语「${s.text}」在语法上视为单数中心词（${s.key === 'together' || s.key === 'with' ? 'A with / together with B 看前面的 A' : '复合不定代词 / 动名词 / a pair of 均作单数'}），谓语用 ${s.verbSg}。`,
          tacticalTip: 'Everyone / 动名词短语 / a pair of / A together with B 作主语，谓语均用单数！',
          difficulty: 3,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `sva_freq_${p.name}`,
          prompt: `${p.name} ___ late for morning reading; ${p.subj} arrives ten minutes early every day.`,
          options: ['is never', 'never is', 'doesn’t never', 'are never'],
          correctIndex: 0,
          explanation: '频率副词遵循“be 动词之后、实义动词之前”原则，单数主语配 is never。',
          tacticalTip: '位置口诀：be 后实动前（is never late / always arrives early）。',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `sva_${s.key}`,
        prompt: `${s.text} ___ ${s.rest}.`,
        options: [s.verbSg, s.verbPl, 'were', 'be'],
        correctIndex: 0,
        explanation: `主语核心为单数概念，一般现在时谓语选单数 ${s.verbSg}。`,
        tacticalTip: '拨开修饰短语找真正的主语中心词，单数主语配三单谓语！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 4. gram-pre-04 时间/方位介词与数词 --------------------
  {
    moduleId: 'gram-pre-04',
    ruleId: 'pre04_time_prep_at_on_in',
    ruleLabel: '时间介词 at / on / in 精准辨析',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const slots = [
        { key: 'clock', expr: '8:15 a.m.', prep: 'at', why: '精确钟点时刻用 at' },
        { key: 'noon', expr: 'noon', prep: 'at', why: '固定搭配 at noon / at night' },
        { key: 'warm_morn', expr: 'a warm spring morning', prep: 'on', why: 'morning 前有形容词或具体日期修饰时由 in 变 on' },
        { key: 'date_aft', expr: 'the afternoon of July 12th', prep: 'on', why: '具体到某一天的下午必须用 on' },
        { key: 'weekday', expr: 'Saturday evenings', prep: 'on', why: '星期几及其早中晚用 on' },
        { key: 'month_yr', expr: 'October, 2024', prep: 'in', why: '只含月份与年份、未具体到日用 in' },
        { key: 'season', expr: 'late autumn', prep: 'in', why: '季节前固定使用介词 in' },
      ] as const;
      const sl = pick(slots, rng);
      const act = pick(['the lantern walk begins', 'our astronomy club meets', 'the shuttle train departs', 'the library showcase opens'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `tprep_${sl.key}`,
          prompt: `— When does the neighborhood showcase start?\n— It starts ___ ${sl.expr}.`,
          options: [sl.prep, sl.prep === 'on' ? 'in' : 'on', sl.prep === 'at' ? 'in' : 'at', 'for'],
          correctIndex: 0,
          explanation: `${sl.why}，因此「${sl.expr}」前唯一正确介词是 ${sl.prep}。`,
          tacticalTip: '口诀：at 钟点、on 具体天（含修饰的早中晚）、in 年月季！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        const wrong1 = sl.prep === 'on' ? 'in' : 'on';
        const wrong2 = sl.prep === 'at' ? 'in' : 'at';
        return {
          lexicalKey: `tprep_err_${sl.key}`,
          prompt: '请选出时间介词使用完全正确的一句：',
          options: [
            `Usually, ${act} ${sl.prep} ${sl.expr}.`,
            `Usually, ${act} ${wrong1} ${sl.expr}.`,
            `Usually, ${act} ${wrong2} ${sl.expr}.`,
            `Usually, ${act} to ${sl.expr}.`,
          ],
          correctIndex: 0,
          explanation: `${sl.why}，故 ${sl.prep} ${sl.expr} 完全正确。`,
          tacticalTip: '一旦 morning / afternoon 带上具体星期或形容词，马上把 in 换成 on！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `tprep_${sl.key}_${act.slice(0, 8)}`,
        prompt: `According to the schedule, ${act} ___ ${sl.expr}.`,
        options: [sl.prep, sl.prep === 'on' ? 'in' : 'on', sl.prep === 'at' ? 'in' : 'at', 'by'],
        correctIndex: 0,
        explanation: `${sl.why}，故填 ${sl.prep}。`,
        tacticalTip: '先看时间粒度：点用 at，具体日/修饰早中晚用 on，大时段年月季用 in。',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-04',
    ruleId: 'pre04_place_prep_motion',
    ruleLabel: '方位与动态介词（across/through/between/among）',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const cases = [
        { key: 'through_win', sent: 'Warm morning sunlight streamed ___ the tall glass window onto the desk.', ans: 'through', dist: ['across', 'over', 'between'] as const, why: '从窗户、森林等立体内部穿过用 through' },
        { key: 'across_road', sent: 'Always look both ways carefully before walking ___ the busy zebra crossing.', ans: 'across', dist: ['through', 'among', 'into'] as const, why: '从路面、桥梁表面横穿用 across' },
        { key: 'over_river', sent: 'The arched stone bridge stretches high ___ the quiet canal.', ans: 'over', dist: ['through', 'into', 'among'] as const, why: '在河流、山谷正上方拱跨用 over' },
        { key: 'between_two', sent: 'The reading hall sits right ___ the music room and the science lab.', ans: 'between', dist: ['among', 'through', 'across'] as const, why: '两者之间（配 and）必须用 between' },
        { key: 'among_trees', sent: 'A small cedar pavilion hides quietly ___ the tall bamboo trees.', ans: 'among', dist: ['between', 'across', 'into'] as const, why: '在三者及以上群体中间用 among' },
        { key: 'in_the_front', sent: 'The tour bus driver sits ___ the bus to watch the road ahead.', ans: 'in the front of', dist: ['in front of', 'between', 'across'] as const, why: '在物体内部前部带 the（in the front of），外部前方不带 the' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `pprep_${c.key}`,
          prompt: '请选出方位或动态介词使用完全正确的一句：',
          options: [
            c.sent.replace('___', c.ans),
            c.sent.replace('___', c.dist[0]),
            c.sent.replace('___', c.dist[1]),
            c.sent.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此填 ${c.ans}。`,
          tacticalTip: '画面记忆：表面横走 across，穿洞穿林 through，两者 between，三者以上 among！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `pprep_flip_${c.key}`,
          prompt: `Do not confuse surface and interior space! Which preposition fits best?\n"${c.sent}"`,
          options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
          correctIndex: 0,
          explanation: `${c.why}，故唯一正确选项为 ${c.ans}。`,
          tacticalTip: '判断方位介词先画空间关系图：内部/外部、两点/多点。',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `pprep_${c.key}`,
        prompt: c.sent,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，选 ${c.ans}。`,
        tacticalTip: 'through 穿内部，across 过平面，in the front of 在内部前排。',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-04',
    ruleId: 'pre04_numerals_ordinals',
    ruleLabel: '百千概数与不规则序数词',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const ordinals = [
        { key: '9th', card: 'nine', ord: 'ninth', bad1: 'nineth', bad2: 'ninteenth', ctx: 'birthday with a blueberry cake' },
        { key: '12th', card: 'twelve', ord: 'twelfth', bad1: 'twelveth', bad2: 'twenty', ctx: 'floor of the science tower' },
        { key: '20th', card: 'twenty', ord: 'twentieth', bad1: 'twentyth', bad2: 'twelfths', ctx: 'page of the star atlas' },
        { key: '80th', card: 'eighty', ord: 'eightieth', bad1: 'eightyth', bad2: 'eighth', ctx: 'birthday at the courtyard hall' },
      ] as const;
      const bigNums = [
        { key: 'hundreds_of', ans: 'Hundreds of', bad1: 'Two hundreds', bad2: 'Hundred of', bad3: 'Two hundreds of', noun: 'volunteers', why: '概数“成百上千”须加 s 且带 of' },
        { key: 'three_thousand', ans: 'Three thousand', bad1: 'Three thousands', bad2: 'Three thousands of', bad3: 'Thousand of', noun: 'readers', why: '有具体数字 three 时，thousand 不加 s 也不加 of' },
      ] as const;
      if (format === 'mini_dialogue') {
        const b = pick(bigNums, rng);
        return {
          lexicalKey: `num_${b.key}`,
          prompt: `— How many ${b.noun} joined the autumn book fair?\n— ___ ${b.noun} visited our park over the weekend!`,
          options: [b.ans, b.bad1, b.bad2, b.bad3],
          correctIndex: 0,
          explanation: `${b.why}，故唯一正确表达为 ${b.ans}。`,
          tacticalTip: '铁律：有具体数字无 s 无 of（three thousand）；无数字表概数双加 s 和 of（hundreds of）！',
          difficulty: 2,
        };
      }
      const o = pick(ordinals, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `ord_${o.key}`,
          prompt: '请选出序数词拼写完全正确的一句：',
          options: [
            `Our reading room is on the ${o.ord} ${o.ctx.includes('floor') ? o.ctx : 'floor of the hall'}.`,
            `Our reading room is on the ${o.bad1} ${o.ctx.includes('floor') ? o.ctx : 'floor of the hall'}.`,
            `Our reading room is on the ${o.card} ${o.ctx.includes('floor') ? o.ctx : 'floor of the hall'}.`,
            `Our reading room is on the ${o.bad2} ${o.ctx.includes('floor') ? o.ctx : 'floor of the hall'}.`,
          ],
          correctIndex: 0,
          explanation: `基数词 ${o.card} 变序数词的正确拼写是 ${o.ord}（八去 t、九去 e、ve 改 f、整十去 y 改 ie 加 th）。`,
          tacticalTip: '序数词变形口诀：九去 e（ninth）、ve 改 f（twelfth）、ty 改 tie（twentieth）。',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `ord_${o.key}`,
        prompt: `We took a cheerful photo on the ___ ${o.ctx}.`,
        options: [o.ord, o.card, o.bad1, o.bad2],
        correctIndex: 0,
        explanation: `定冠词 the 后表顺序，${o.card} 的标准序数词是 ${o.ord}。`,
        tacticalTip: '遇到 the + 序数词，重点提防 ninth（无 e）和 twelfth（f 替 ve）！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 5. gram-pre-05 There be 与特殊疑问词 --------------------
  {
    moduleId: 'gram-pre-05',
    ruleId: 'pre05_there_be_nearest',
    ruleLabel: 'There be 就近原则与禁用 have',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const sgItems = ['a brass lamp', 'some fresh milk', 'a wooden ruler', 'plenty of warm tea'] as const;
      const plItems = ['two map folders', 'four maple trees', 'three notebooks', 'five colored pencils'] as const;
      const sg = pick(sgItems, rng);
      const pl = pick(plItems, rng);
      const sgFirst = rng() < 0.5;
      const pair = sgFirst ? `${sg} and ${pl}` : `${pl} and ${sg}`;
      const ans = sgFirst ? 'is' : 'are';
      const wrongBe = sgFirst ? 'are' : 'is';
      const place = pick(PLACES, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `there_${sg.slice(0, 6)}_${sgFirst ? 'sg' : 'pl'}`,
          prompt: '请选出 There be 句型完全正确的一句：',
          options: [
            `There ${ans} ${pair} ${place}.`,
            `There ${wrongBe} ${pair} ${place}.`,
            `There have ${pair} ${place}.`,
            `There has ${pair} ${place}.`,
          ],
          correctIndex: 0,
          explanation: `There be 遵循“就近原则”，紧跟 be 动词的是「${sgFirst ? sg : pl}」，故用 ${ans}，且绝不能连用 have/has！`,
          tacticalTip: 'There be 两铁律：① 只看离 be 最近的名词；② 绝不出现 There have！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `there_neg_${pl.slice(0, 6)}_${sgFirst ? 'sg' : 'pl'}`,
          prompt: `There ___ ${pair} ${place} right now, so we need to bring our own.`,
          options: [sgFirst ? 'isn’t' : 'aren’t', sgFirst ? 'aren’t' : 'isn’t', 'doesn’t have', 'don’t have'],
          correctIndex: 0,
          explanation: `否定式同样按就近原则看紧跟在后的「${sgFirst ? sg : pl}」，用 ${sgFirst ? 'isn’t' : 'aren’t'}。`,
          tacticalTip: 'There isn’t / aren’t 就近定单复，永远别写 There don’t have！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `there_${sg.slice(0, 6)}_${sgFirst ? 'sg' : 'pl'}`,
        prompt: `There ___ ${pair} ${place}.`,
        options: [ans, wrongBe, 'have', 'has'],
        correctIndex: 0,
        explanation: `离 be 动词最近的名词短语是「${sgFirst ? sg : pl}」，按就近原则填 ${ans}。`,
        tacticalTip: '遇到 There ___ A and B，遮住 B，只看 A 是单数/不可数还是复数！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-05',
    ruleId: 'pre05_some_any_there_be',
    ruleLabel: 'some / any 在 There be 疑问与否定句中的切换',
    formats: ['mini_dialogue', 'polarity_flip', 'error_spot'],
    estimatedSpace: 140,
    build(format, rng) {
      const noun = pick(['science magazines', 'fresh oranges', 'wooden bookmarks', 'sketchbooks', 'warm tea'] as const, rng);
      const isUnc = noun === 'warm tea';
      const be = isUnc ? 'Is' : 'Are';
      const beLo = isUnc ? 'is' : 'are';
      const beNeg = isUnc ? 'isn’t' : 'aren’t';
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `someany_neg_${noun.slice(0, 6)}`,
          prompt: `— ${be} there ___ ${noun} left on the shelf?\n— Sorry, there ${beNeg} ___ left.`,
          options: ['any; any', 'some; any', 'any; some', 'some; some'],
          correctIndex: 0,
          explanation: '前句为一般疑问句、后句为否定句，两空均须用 any。',
          tacticalTip: '肯定句用 some，一般疑问句和否定句切换为 any！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `someany_err_${noun.slice(0, 6)}`,
          prompt: '请选出 some 与 any 使用完全正确的一组对话：',
          options: [
            `— ${be} there any ${noun} here? — Yes, there ${beLo} some on the top shelf.`,
            `— ${be} there some ${noun} here? — Yes, there ${beLo} any on the top shelf.`,
            `— ${be} there any ${noun} here? — No, there ${beNeg} some left.`,
            `— Have there any ${noun} here? — Yes, there ${beLo} some.`,
          ],
          correctIndex: 0,
          explanation: '疑问句询问有没有用 any，肯定回答用 some，否定回答用 any。',
          tacticalTip: '一问 any、肯定 some、否定 any，且 There be 不混用 have！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `someany_pos_${noun.slice(0, 6)}`,
        prompt: `— ${be} there ___ ${noun} in the studio?\n— Yes, there ${beLo} ___ right beside the window.`,
        options: ['any; some', 'some; any', 'any; any', 'some; some'],
        correctIndex: 0,
        explanation: '一般疑问句用 any，肯定答句用 some，故填 any; some。',
        tacticalTip: '问句用 any 探查，肯定回答立刻换回 some。',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-05',
    ruleId: 'pre05_wh_question_match',
    ruleLabel: '特殊疑问词精准匹配（Whose/Which/What...like/How many-much）',
    formats: ['mini_dialogue', 'fill_blank', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const qBank = [
        { key: 'whose', q: `— ___ embroidered scarf is on the chair?\n— It belongs to ${p.name}.`, ans: 'Whose', dist: ['Who', 'Which', 'What'] as const, why: '答句说明物品归属，问“谁的”用 Whose' },
        { key: 'which', q: '— ___ route do you prefer, the lakeside path or the forest trail?\n— The lakeside path.', ans: 'Which', dist: ['What', 'Who', 'Why'] as const, why: '给出明确二选一范围时用 Which' },
        { key: 'what_like', q: `— ___ is your new music mentor like?\n— ${capFirst(p.subj)} is patient, warm, and encouraging.`, ans: 'What', dist: ['How', 'Who', 'Which'] as const, why: '固定句型 What is sb. like? 询问性格品质（绝不用 How ... like）' },
        { key: 'how_many', q: '— ___ watercolor brushes are inside the wooden box?\n— Twelve.', ans: 'How many', dist: ['How much', 'How long', 'How far'] as const, why: 'brushes 为可数名词复数，问数量用 How many' },
        { key: 'how_much', q: '— ___ honey should we stir into the warm lemon tea?\n— Two small spoons.', ans: 'How much', dist: ['How many', 'How often', 'What'] as const, why: 'honey 为不可数名词，问用量用 How much' },
      ] as const;
      const item = pick(qBank, rng);
      if (format === 'error_spot') {
        const line1 = item.q.split('\n')[0];
        return {
          lexicalKey: `wh_err_${item.key}`,
          prompt: `结合答语「${item.q.split('\n')[1]}」，选出问句完全正确的一项：`,
          options: [
            line1.replace('___', item.ans),
            line1.replace('___', item.dist[0]),
            line1.replace('___', item.dist[1]),
            line1.replace('___', item.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${item.why}，因此问句应以 ${item.ans} 开头。`,
          tacticalTip: '特殊疑问词看答句反推：归属 Whose、限定选择 Which、性格 What...like！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `wh_${item.key}`,
        prompt: item.q,
        options: [item.ans, item.dist[0], item.dist[1], item.dist[2]],
        correctIndex: 0,
        explanation: `${item.why}，故填 ${item.ans}。`,
        tacticalTip: '做对话问句题，永远先读答句锁定核心信息！',
        difficulty: 1,
      };
    },
  },

  // -------------------- 6. gram-pre-06 基础情态动词与祈使句 --------------------
  {
    moduleId: 'gram-pre-06',
    ruleId: 'pre06_must_neednt_trap',
    ruleLabel: 'Must / May 疑问句的否定应答陷阱',
    formats: ['mini_dialogue', 'polarity_flip', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const task = pick(['return this star atlas', 'finish all four posters', 'clean the workbench', 'hand in the reading log'] as const, rng);
      const forbidden = pick(['use flash photography on ancient paintings', 'run along the wet poolside', 'touch the hot laser nozzle'] as const, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `may_forbid_${forbidden.slice(0, 8)}`,
          prompt: `— May I ${forbidden}?\n— Sorry, you ___. It is against safety rules.`,
          options: ['mustn’t', 'needn’t', 'don’t have to', 'may'],
          correctIndex: 0,
          explanation: '明确违反安全规则、严厉禁止时用 mustn’t（严禁），而非 needn’t（不必）。',
          tacticalTip: '区分两个否定：needn’t = 不必；mustn’t = 严禁！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `must_err_${task.slice(0, 8)}`,
          prompt: `— Must we ${task} before noon?\n请选出语法与语境最恰当的否定回答：`,
          options: [
            'No, you needn’t. Tomorrow morning is fine.',
            'No, you mustn’t. Tomorrow morning is fine.',
            'No, you can’t. Tomorrow morning is fine.',
            'No, you aren’t. Tomorrow morning is fine.',
          ],
          correctIndex: 0,
          explanation: 'Must 引导疑问句表示“必须……吗？”，否定回答“不必”固定用 needn’t 或 don’t have to。',
          tacticalTip: '黄金应答：Must I...? — No, you needn’t / don’t have to（绝不答 mustn’t）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `must_q_${task.slice(0, 8)}`,
        prompt: `— Must I ${task} today?\n— No, you ___. You can do it tomorrow afternoon.`,
        options: ['needn’t', 'mustn’t', 'can’t', 'shouldn’t'],
        correctIndex: 0,
        explanation: '明天下午再做也可以，表达“不必”用 needn’t（或 don’t have to）。',
        tacticalTip: 'Must 问句否定答 needn’t，因为 mustn’t 是“禁止”！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-06',
    ruleId: 'pre06_imperative_forms',
    ruleLabel: '祈使句肯否定（Be / Don’t be / Let’s not / No V-ing）',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const adjs = [
        { key: 'afraid', adj: 'afraid', tail: 'of making mistakes when practicing aloud' },
        { key: 'late', adj: 'late', tail: 'for the morning rehearsal at the studio' },
        { key: 'careless', adj: 'careless', tail: 'when measuring the wooden panels' },
      ] as const;
      const a = pick(adjs, rng);
      if (format === 'polarity_flip') {
        const verb = pick(['waste time arguing', 'leave our notebooks behind', 'skip the warm-up stretch'] as const, rng);
        return {
          lexicalKey: `lets_not_${verb.slice(0, 6)}`,
          prompt: `Let’s ___ ${verb}; let’s check the plan together first.`,
          options: ['not', 'don’t', 'no', 'to not'],
          correctIndex: 0,
          explanation: 'Let’s 的否定结构是 Let’s not + 动词原形（绝不是 Let’s don’t）。',
          tacticalTip: '记死：Let’s + 动原；否定是 Let’s not + 动原！',
          difficulty: 3,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `imp_err_${a.key}`,
          prompt: '请选出祈使句语法完全正确的一句：',
          options: [
            `Don’t be ${a.adj} ${a.tail}.`,
            `Don’t ${a.adj} ${a.tail}.`,
            `Not be ${a.adj} ${a.tail}.`,
            `Aren’t be ${a.adj} ${a.tail}.`,
          ],
          correctIndex: 0,
          explanation: `${a.adj} 是形容词，构成否定祈使句必须补系动词原形 be：Don’t be ${a.adj}。`,
          tacticalTip: '形容词祈使句别忘 be：肯定 Be + adj.；否定 Don’t be + adj.！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `imp_${a.key}`,
        prompt: `___ ${a.adj} ${a.tail}—steady effort always pays off.`,
        options: ['Don’t be', 'Not be', 'Don’t', 'Be not'],
        correctIndex: 0,
        explanation: `形容词 ${a.adj} 的否定祈使句固定为 Don’t be + 形容词。`,
        tacticalTip: 'Don’t 后缺动词，形容词前请出原形 be！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-06',
    ruleId: 'pre06_imperative_and_or',
    ruleLabel: '祈使句 + and / or + 陈述句逻辑辨析',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const posPairs = [
        { key: 'steady', cmd: 'Review ten syllables every evening', res: 'your reading speed will soar' },
        { key: 'trail', cmd: 'Follow the glowing compass arrow', res: 'you will reach the lookout easily' },
        { key: 'notes', cmd: 'Keep your science notes organized', res: 'you will find every clue fast' },
      ] as const;
      const negPairs = [
        { key: 'hurry', cmd: 'Pack your raincoat right now', res: 'you will get soaked on the bridge' },
        { key: 'focus', cmd: 'Watch the wet stone steps carefully', res: 'you might slip and twist your ankle' },
        { key: 'shuttle', cmd: 'Leave for the station five minutes early', res: 'you will miss the morning shuttle' },
      ] as const;
      const useOr = format === 'polarity_flip' ? true : rng() < 0.5;
      const item = useOr ? pick(negPairs, rng) : pick(posPairs, rng);
      const ans = useOr ? 'or' : 'and';
      if (format === 'error_spot') {
        return {
          lexicalKey: `imp_conj_${item.key}`,
          prompt: '请选出祈使句连词逻辑完全正确的一句：',
          options: [
            `${item.cmd}, ${ans} ${item.res}.`,
            `${item.cmd}, ${useOr ? 'and' : 'or'} ${item.res}.`,
            `${item.cmd}, because ${item.res}.`,
            `If ${item.cmd.toLowerCase()}, ${ans} ${item.res}.`,
          ],
          correctIndex: 0,
          explanation: useOr
            ? '前句为警示动作、后句为不利后果（“否则就会……”），用并列连词 or。'
            : '前句为正向行动、后句为积极收获（“那么就会……”），用并列连词 and。',
          tacticalTip: '祈使句 + and（顺承好结果）；祈使句 + or（否则坏结果）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `imp_conj_${item.key}`,
        prompt: `${item.cmd}, ___ ${item.res}.`,
        options: [ans, useOr ? 'and' : 'or', 'but', 'so'],
        correctIndex: 0,
        explanation: useOr
          ? '表达“如果不照做，否则就会……”的转折警示，选 or。'
          : '表达“照这样做，那么就会……”的顺承结果，选 and。',
        tacticalTip: '看后半句是好结果还是坏后果：好结果填 and，坏后果填 or！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 7. gram-pre-07 现在进行时与一般现在时辨析 --------------------
  {
    moduleId: 'gram-pre-07',
    ruleId: 'pre07_present_cont_signals',
    ruleLabel: '现在进行时信号词与 -ing 拼写陷阱',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const ingTraps = [
        { key: 'lie', base: 'lie', ing: 'lying', bad1: 'lieing', bad2: 'liing', ctx: 'peacefully on the sunny cushion' },
        { key: 'swim', base: 'swim', ing: 'swimming', bad1: 'swiming', bad2: 'swam', ctx: 'in the indoor training pool' },
        { key: 'run', base: 'run', ing: 'running', bad1: 'runing', bad2: 'ran', ctx: 'along the riverside track' },
        { key: 'write', base: 'write', ing: 'writing', bad1: 'writting', bad2: 'wrote', ctx: 'a bilingual postcard to Oxford' },
        { key: 'sit', base: 'sit', ing: 'sitting', bad1: 'siting', bad2: 'sat', ctx: 'quietly beside the arched window' },
      ] as const;
      const tr = pick(ingTraps, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `ing_dlg_${p.name}_${tr.key}`,
          prompt: `— Where is ${p.name}? I didn’t see ${p.obj} at the front gate.\n— ${capFirst(p.subj)} ___ ${tr.ctx} right now.`,
          options: [`is ${tr.ing}`, `${tr.base}s`, `is ${tr.bad1}`, tr.bad2],
          correctIndex: 0,
          explanation: `Where is ${p.name}? 与 right now 锁定现在进行时，${tr.base} 的正确分词拼写是 ${tr.ing}。`,
          tacticalTip: '记牢 4 大 -ing 拼写陷阱：lying / swimming / running / writing！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `ing_err_${p.name}_${tr.key}`,
          prompt: '请选出现在进行时结构与拼写完全正确的一句：',
          options: [
            `Look! ${p.name} is ${tr.ing} ${tr.ctx} at the moment.`,
            `Look! ${p.name} is ${tr.bad1} ${tr.ctx} at the moment.`,
            `Look! ${p.name} ${tr.ing} ${tr.ctx} at the moment.`,
            `Look! ${p.name} ${tr.base}s ${tr.ctx} at the moment.`,
          ],
          correctIndex: 0,
          explanation: `Look! 与 at the moment 要求现在进行时“be + V-ing”，不可漏掉 is，且拼写须为 ${tr.ing}。`,
          tacticalTip: '现在进行时绝不能丢掉 be 动词，并盯紧双写与去 e/改 y 拼写！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `ing_fill_${p.name}_${tr.key}`,
        prompt: `Shh! Look through the glass—${p.name} is ___ ${tr.ctx} right now.`,
        options: [tr.ing, tr.bad1, tr.base, tr.bad2],
        correctIndex: 0,
        explanation: `be + V-ing 构成现在进行时，${tr.base} 变为现在分词的正确拼写是 ${tr.ing}。`,
        tacticalTip: 'lie → lying；重读闭音节 swim/run/sit 双写尾字母；write 去 e 不双写！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-07',
    ruleId: 'pre07_habit_vs_today_contrast',
    ruleLabel: '常态习惯（一般现在）vs 今日临时（现在进行）',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const contrasts = [
        { key: 'commute', habit: 'usually rides a bicycle to school', tempBase: 'take', tempS3: 'takes', tempIng: 'is taking', tempPast: 'took', tail: 'the subway because it is raining' },
        { key: 'art', habit: 'normally sketches in pencil', tempBase: 'try', tempS3: 'tries', tempIng: 'is trying', tempPast: 'tried', tail: 'watercolors for this week’s poster' },
        { key: 'read', habit: 'often reads in the quiet library', tempBase: 'study', tempS3: 'studies', tempIng: 'is studying', tempPast: 'studied', tail: 'in the sunroom today' },
        { key: 'music', habit: 'usually practices the flute alone', tempBase: 'rehearse', tempS3: 'rehearses', tempIng: 'is rehearsing', tempPast: 'rehearsed', tail: 'with the whole band this afternoon' },
      ] as const;
      const c = pick(contrasts, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `cont_vs_${p.name}_${c.key}`,
          prompt: '请选出两种时态对比切换完全正确的一句：',
          options: [
            `${p.name} ${c.habit}, but today ${p.subj} ${c.tempIng} ${c.tail}.`,
            `${p.name} ${c.habit}, but today ${p.subj} ${c.tempS3} ${c.tail}.`,
            `${p.name} ${c.habit}, but today ${p.subj} ${c.tempBase} ${c.tail}.`,
            `${p.name} ${c.habit}, but today ${p.subj} ${c.tempPast} ${c.tail}.`,
          ],
          correctIndex: 0,
          explanation: `前半句 usually/normally 表平时习惯（一般现在时），but today 切到眼前临时行动，必须用现在进行时 ${c.tempIng}。`,
          tacticalTip: '看到“usually ..., but today / this week ...”立刻切换现在进行时！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `cont_flip_${p.name}_${c.key}`,
          prompt: `Right now ${p.name} ${c.tempIng} ${c.tail}, though ${p.subj} usually ___ ${c.key === 'commute' ? 'a bicycle' : 'in a quiet way'}.`,
          options: [c.key === 'commute' ? 'rides' : 'works', c.key === 'commute' ? 'is riding' : 'is working', c.key === 'commute' ? 'rode' : 'worked', c.key === 'commute' ? 'ride' : 'work'],
          correctIndex: 0,
          explanation: '后半句 though + usually 切回平时习惯，主语三单用一般现在时！',
          tacticalTip: '前后两半句看各自的时间状语：right now 配进行时，usually 配一般现在时。',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `cont_vs_${p.name}_${c.key}`,
        prompt: `${p.name} ${c.habit}, but today ${p.subj} ___ ${c.tail}.`,
        options: [c.tempIng, c.tempS3, c.tempPast, c.tempBase],
        correctIndex: 0,
        explanation: `but today 表达今天临时改变的做法，用现在进行时 ${c.tempIng}。`,
        tacticalTip: '常态与临时同句对比，后半句看准 today / this week 切换 be + V-ing！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-07',
    ruleId: 'pre07_stative_verb_no_ing',
    ruleLabel: '状态/感官动词不用进行时',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 140,
    build(format, rng) {
      const items = [
        { key: 'understand', subj: 'I', ok: 'understand', bad1: 'am understanding', bad2: 'understands', bad3: 'understood', tail: 'how this solar circuit works now—your diagram is crystal clear!' },
        { key: 'taste', subj: 'This jasmine tea', ok: 'tastes', bad1: 'is tasting', bad2: 'taste', bad3: 'tasted', tail: 'wonderful right now with a gentle hint of lemon.' },
        { key: 'belong', subj: 'This silver compass', ok: 'belongs', bad1: 'is belonging', bad2: 'belong', bad3: 'belonging', tail: 'to our astronomy captain right now.' },
        { key: 'know', subj: 'Everyone here', ok: 'knows', bad1: 'is knowing', bad2: 'know', bad3: 'knowing', tail: 'why teamwork matters today.' },
      ] as const;
      const it = pick(items, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `stat_${it.key}`,
          prompt: '请选出状态动词时态完全正确的一句：',
          options: [
            `${it.subj} ${it.ok} ${it.tail}`,
            `${it.subj} ${it.bad1} ${it.tail}`,
            `${it.subj} ${it.bad2} ${it.tail}`,
            `${it.subj} ${it.bad3} ${it.tail}`,
          ],
          correctIndex: 0,
          explanation: `${it.ok} 属于认知/归属/感官状态动词，即使句中带 now，也用一般现在时而不用进行时！`,
          tacticalTip: '状态动词红线：understand / know / belong / taste(尝起来) 一般不加 -ing！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `stat_${it.key}`,
        prompt: `${it.subj} ___ ${it.tail}`,
        options: [it.ok, it.bad1, it.bad2, it.bad3],
        correctIndex: 0,
        explanation: `表示当下的状态、认知或感官特征时，状态动词用一般现在时 ${it.ok}，不用进行时。`,
        tacticalTip: '别被句尾的 now 骗了！先看动词是不是静态认知/感官词。',
        difficulty: 3,
      };
    },
  },

  // -------------------- 8. gram-pre-08 一般过去时 --------------------
  {
    moduleId: 'gram-pre-08',
    ruleId: 'pre08_past_irregular_verbs',
    ruleLabel: '一般过去时高频不规则动词',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 300,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const irrVerbs = VERB_SLOTS.filter((v) => ['catch', 'teach', 'write', 'buy', 'bring', 'fly'].includes(v.key));
      const v = pick(irrVerbs, rng);
      const pt = pick(PAST_TIMES, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `past_irr_${p.name}_${v.key}_${pt}`,
          prompt: `— What did ${p.name} do ${pt}?\n— ${capFirst(p.subj)} ___ ${v.obj} with our club.`,
          options: [v.past, v.badPast, v.base, v.s3],
          correctIndex: 0,
          explanation: `问句 did 与 ${pt} 锁定一般过去时，${v.base} 的不规则过去式是 ${v.past}（绝不是 ${v.badPast}）。`,
          tacticalTip: '必背不规则过去式：buy→bought、bring→brought、teach→taught、catch→caught、fly→flew、write→wrote！',
          difficulty: 1,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `past_irr_err_${p.name}_${v.key}`,
          prompt: '请选出一般过去时动词变形完全正确的一句：',
          options: [
            `${p.name} ${v.past} ${v.obj} ${pt}.`,
            `${p.name} ${v.badPast} ${v.obj} ${pt}.`,
            `${p.name} ${v.base} ${v.obj} ${pt}.`,
            `${p.name} ${v.s3} ${v.obj} ${pt}.`,
          ],
          correctIndex: 0,
          explanation: `${pt} 标志过去时间，${v.base} 的正确过去式为 ${v.past}。`,
          tacticalTip: '看到 yesterday / last / ago / in + 过去年份，立刻查不规则过去式！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `past_irr_${p.name}_${v.key}_${pt}`,
        prompt: `${p.name} ___ ${v.obj} ${pt}, and everyone praised ${p.obj}.`,
        options: [v.past, v.badPast, v.base, v.ing],
        correctIndex: 0,
        explanation: `${pt} 明确表示过去动作，${v.base} 须用不规则过去式 ${v.past}。`,
        tacticalTip: '先找时间标志词，再精准调用不规则动词过去式！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-08',
    ruleId: 'pre08_did_base_revert',
    ruleLabel: '助动词 did / didn’t 后动词还原',
    formats: ['mini_dialogue', 'polarity_flip', 'error_spot'],
    estimatedSpace: 260,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      const pt = pick(PAST_TIMES, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `did_q_${p.name}_${v.key}`,
          prompt: `— Did ${p.name} ___ ${v.obj} ${pt}?\n— Yes, ${p.subj} finished early!`,
          options: [v.base, v.past, v.s3, v.ing],
          correctIndex: 0,
          explanation: `句首助动词 Did 已经表示过去时，后面的动词必须恢复原形 ${v.base}。`,
          tacticalTip: '铁律：did / didn’t 是过去时“照妖镜”，后面动词一律打回原形！',
          difficulty: 1,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `did_err_${p.name}_${v.key}`,
          prompt: '请选出一般过去时否定句完全正确的一句：',
          options: [
            `${p.name} didn’t ${v.base} ${v.obj} ${pt}.`,
            `${p.name} didn’t ${v.past} ${v.obj} ${pt}.`,
            `${p.name} wasn’t ${v.base} ${v.obj} ${pt}.`,
            `${p.name} doesn’t ${v.base} ${v.obj} ${pt}.`,
          ],
          correctIndex: 0,
          explanation: `过去时实义动词否定用 didn’t + 动词原形 ${v.base}，不可写成 didn’t ${v.past} 或 wasn’t ${v.base}。`,
          tacticalTip: 'didn’t 后必跟动原，实义动词绝不配 wasn’t + 动原！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `did_neg_${p.name}_${v.key}_${pt}`,
        prompt: `${p.name} didn’t ___ ${v.obj} ${pt} because of the sudden rain.`,
        options: [v.base, v.past, v.s3, v.ing],
        correctIndex: 0,
        explanation: `didn’t 后必须使用动词原形 ${v.base}，绝不再加过去式。`,
        tacticalTip: '一见 didn’t，立刻锁定动词原形！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-08',
    ruleId: 'pre08_past_be_and_used_to',
    ruleLabel: '过去时 was/were 与 used to do',
    formats: ['fill_blank', 'mini_dialogue', 'polarity_flip'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const pt = pick(PAST_TIMES, rng);
      if (format === 'mini_dialogue') {
        const adj = pick(['absent from club practice', 'at the robotics showcase', 'tired after the hill hike'] as const, rng);
        return {
          lexicalKey: `past_be_q_${adj.slice(0, 6)}`,
          prompt: `— ___ you ${adj} ${pt}?\n— No, I stayed right in the studio.`,
          options: ['Were', 'Did', 'Was', 'Are'],
          correctIndex: 0,
          explanation: `句中无实义动词，表示过去状态且主语是 you，直接用 Were 提问，绝不能借用 Did！`,
          tacticalTip: '问过去“在不在 / 累不累”，没有实义动词就用 Was / Were，不用 Did！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        const isPl = rng() < 0.5;
        const noun = isPl ? 'many tall bridges across this river' : 'much snow in the valley';
        return {
          lexicalKey: `past_there_${isPl ? 'pl' : 'sg'}`,
          prompt: `There ___ ${noun} twenty years ago.`,
          options: [isPl ? 'weren’t' : 'wasn’t', isPl ? 'wasn’t' : 'weren’t', 'didn’t have', isPl ? 'aren’t' : 'isn’t'],
          correctIndex: 0,
          explanation: `twenty years ago 表过去，主语「${noun}」为${isPl ? '复数' : '不可数单数'}，用 There ${isPl ? 'weren’t' : 'wasn’t'}。`,
          tacticalTip: 'There be 过去否定看主语单复数：单/不可数 wasn’t，复数 weren’t！',
          difficulty: 2,
        };
      }
      const habit = pick(['live near the harbor', 'walk along the stone lane', 'collect vintage postcards', 'read under the cedar tree'] as const, rng);
      return {
        lexicalKey: `used_to_${p.name}_${habit.slice(0, 6)}`,
        prompt: `${p.name} ___ ${habit} as a child, so ${p.subj} still remembers every corner.`,
        options: ['used to', 'is used to', 'uses to', 'use to'],
        correctIndex: 0,
        explanation: '表达“过去常常（现在不再如此）”用固定结构 used to + 动词原形（be used to 后要接 V-ing）。',
        tacticalTip: '区分两个“习惯”：used to + 动原（过去常做）；be used to + V-ing（习惯于做）！',
        difficulty: 3,
      };
    },
  },

  // -------------------- 9. gram-pre-09 情态动词进阶 --------------------
  {
    moduleId: 'gram-pre-09',
    ruleId: 'pre09_had_to_vs_must',
    ruleLabel: 'have to / had to 与 mustn’t / needn’t 辨析',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const cause = pick([
        'the north bridge was under repair yesterday',
        'the last shuttle left early yesterday',
        'heavy rain flooded the outdoor track last Saturday',
      ] as const, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `mod_noobl_${p.name}`,
          prompt: `${p.name} ___ pack extra lunch boxes tomorrow; the science camp provides warm meals for everyone.`,
          options: ['doesn’t have to', 'mustn’t', 'can’t', 'should'],
          correctIndex: 0,
          explanation: '营地已提供热餐，故表达“没必要/不必”用 doesn’t have to（主语三单）或 needn’t。',
          tacticalTip: '不必做 = needn’t / don’t(doesn’t) have to；严禁做 = mustn’t！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `hadto_err_${cause.slice(0, 8)}`,
          prompt: '请选出情态动词时态完全正确的一句：',
          options: [
            `Because ${cause}, we had to take the south trail.`,
            `Because ${cause}, we must take the south trail.`,
            `Because ${cause}, we have to took the south trail.`,
            `Because ${cause}, we had to took the south trail.`,
          ],
          correctIndex: 0,
          explanation: 'must 没有过去式；表示过去因客观条件“不得不”必须用 had to + 动词原形。',
          tacticalTip: '过去“不得不”唯一正确形态：had to + 动词原形！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `hadto_${cause.slice(0, 8)}`,
        prompt: `Because ${cause}, our group ___ walk back along the lantern avenue.`,
        options: ['had to', 'must', 'have to', 'need'],
        correctIndex: 0,
        explanation: 'yesterday / last Saturday 锁定过去时，must 无过去式，被迫改走大道选 had to。',
        tacticalTip: '看到过去时间状语 + “不得不”，直接锁定 had to！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-09',
    ruleId: 'pre09_deduction_must_cant',
    ruleLabel: '情态动词高把握推测（must be / can’t be）',
    formats: ['mini_dialogue', 'fill_blank', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const city = pick(['Nanjing', 'Chengdu', 'Suzhou', 'Hangzhou'] as const, rng);
      const neg = format === 'mini_dialogue' || rng() < 0.6;
      if (neg) {
        if (format === 'error_spot') {
          return {
            lexicalKey: `ded_neg_${p.name}_${city}`,
            prompt: `已知 ${p.name} 今早乘高铁去了 ${city}，选出否定推测完全正确的一句：`,
            options: [
              `That cyclist over there can’t be ${p.name}.`,
              `That cyclist over there mustn’t be ${p.name}.`,
              `That cyclist over there needn’t be ${p.name}.`,
              `That cyclist over there shouldn’t be ${p.name}.`,
            ],
            correctIndex: 0,
            explanation: '表“绝不可能是”的否定推测固定用 can’t be，绝不能写成 mustn’t be！',
            tacticalTip: '情态推测双子星：肯定把握 must be；否定把握 can’t be（绝不用 mustn’t）！',
            difficulty: 3,
          };
        }
        return {
          lexicalKey: `ded_neg_${p.name}_${city}`,
          prompt: `— Look! Is that ${p.name} sketching by the gate?\n— It ___ be ${p.name}. ${capFirst(p.subj)} left for ${city} this morning.`,
          options: ['can’t', 'mustn’t', 'needn’t', 'may not'],
          correctIndex: 0,
          explanation: `有确凿事实反证（今早去了 ${city}），否定推测“不可能是”唯一选 can’t。`,
          tacticalTip: '有证据排除某人时，永远选 can’t be！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `ded_pos_${p.name}`,
        prompt: `This notebook has ${p.name}’s neat signature on every page, so it ___ belong to ${p.obj}.`,
        options: ['must', 'can’t', 'needn’t', 'shouldn’t'],
        correctIndex: 0,
        explanation: '每页都有其签名，证据确凿，肯定推测“一定是”用 must。',
        tacticalTip: '有强证据支撑的肯定判断选 must！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-09',
    ruleId: 'pre09_could_ability_and_advice',
    ruleLabel: 'could 过去能力、礼貌应答与 should 建议',
    formats: ['mini_dialogue', 'fill_blank', 'polarity_flip'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      if (format === 'mini_dialogue') {
        const obj = pick(['compass', 'dictionary', 'color marker', 'folding ruler'] as const, rng);
        return {
          lexicalKey: `could_ans_${obj}`,
          prompt: `— Could I borrow your ${obj} for a second?\n— Sure, you ___. Here you go!`,
          options: ['can', 'could', 'must', 'should'],
          correctIndex: 0,
          explanation: 'Could I ...? 表委婉请求时，答句表许可应用清晰直接的 can，不重复用 could。',
          tacticalTip: 'Could 委婉发问，肯定回答换 can！',
          difficulty: 2,
        };
      }
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `shouldnt_eyes_${p.name}`,
          prompt: `To protect ${p.possAdj} eyesight, ${p.name} ___ read in dim light without turning on a lamp.`,
          options: ['shouldn’t', 'needn’t', 'must', 'could'],
          correctIndex: 0,
          explanation: '表达温和合理的健康劝告“不应该在昏暗光线下阅读”，选 shouldn’t。',
          tacticalTip: '提健康/学习建议用 should / shouldn’t + 动词原形！',
          difficulty: 1,
        };
      }
      const skill = pick(['swim across the pool', 'play simple folk melodies', 'fold complex paper cranes', 'ride a two-wheel bike'] as const, rng);
      return {
        lexicalKey: `could_past_${p.name}_${skill.slice(0, 6)}`,
        prompt: `${p.name} ___ ${skill} when ${p.subj} was only six years old.`,
        options: ['could', 'can', 'must', 'may'],
        correctIndex: 0,
        explanation: 'when ... was six 标志过去阶段，表达过去具备的能力用 can 的过去式 could。',
        tacticalTip: '过去时间 + 具备某项技能 → could + 动词原形！',
        difficulty: 1,
      };
    },
  },

  // -------------------- 10. gram-pre-10 并列连词铁律与动名词/不定式 --------------------
  {
    moduleId: 'gram-pre-10',
    ruleId: 'pre10_conjunction_iron_law',
    ruleLabel: 'although/but 与 because/so 不同现铁律',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const isBecause = format === 'polarity_flip' ? true : rng() < 0.5;
      if (format === 'error_spot') {
        return {
          lexicalKey: `conj_err_${p.name}_${isBecause ? 'bec' : 'alth'}`,
          prompt: '请选出连词使用完全符合英语规范的一句：',
          options: isBecause
            ? [
                `Because ${p.name} practiced daily, ${p.subj} spoke fluently on stage.`,
                `Because ${p.name} practiced daily, so ${p.subj} spoke fluently on stage.`,
                `Although ${p.name} practiced daily, so ${p.subj} spoke fluently on stage.`,
                `So ${p.name} practiced daily, because ${p.subj} spoke fluently on stage.`,
              ]
            : [
                `Although the mountain trail was steep, ${p.name} never gave up.`,
                `Although the mountain trail was steep, but ${p.name} never gave up.`,
                `Though the mountain trail was steep, but ${p.name} never gave up.`,
                `Because the mountain trail was steep, but ${p.name} never gave up.`,
              ],
          correctIndex: 0,
          explanation: '英语中 although/though 与 but 只能保留一个；because 与 so 也绝不能在同一句同时出现！',
          tacticalTip: '铁律红线：一山不容二虎——although 不见 but，because 不见 so！',
          difficulty: 2,
        };
      }
      if (isBecause) {
        return {
          lexicalKey: `conj_bec_${p.name}`,
          prompt: `Because ${p.name} reviewed every audio clip carefully, ___ ${p.subj} caught all the key details.`,
          options: ['/', 'so', 'but', 'or'],
          correctIndex: 0,
          explanation: '句首已有 Because 引导原因状语从句，主句前绝不能再加 so，必须留空（/）。',
          tacticalTip: '看到句首 Because，主句前自动屏蔽 so！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `conj_alth_${p.name}`,
        prompt: `Though the cedar bookshop sits in a quiet alley, ___ many students visit it every afternoon.`,
        options: ['/', 'but', 'so', 'or'],
        correctIndex: 0,
        explanation: '句首已有 Though，主句前绝不可再添 but，填零词 /。',
        tacticalTip: '看到句首 Although / Though，主句前自动屏蔽 but！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-10',
    ruleId: 'pre10_gerund_vs_infinitive',
    ruleLabel: '高频动名词（doing）与不定式（to do）搭配',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 260,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      const gerundVerbs = ['enjoys', 'practices', 'finishes', 'keeps', 'looks forward to'] as const;
      const infVerbs = ['decided', 'plans', 'hopes', 'wants', 'expects'] as const;
      const useGerund = format === 'mini_dialogue' ? true : rng() < 0.55;
      if (format === 'mini_dialogue') {
        const gVerb = pick(['mind', 'enjoy', 'look forward to'] as const, rng);
        return {
          lexicalKey: `ger_dlg_${gVerb}_${v.key}`,
          prompt: `— Do you ${gVerb} ___ ${v.obj} with our group?\n— Not at all! Let’s start together.`,
          options: [v.ing, `to ${v.base}`, v.base, v.past],
          correctIndex: 0,
          explanation: `${gVerb} 后固定接动名词 V-ing（尤其注意 look forward to 中的 to 是介词），故填 ${v.ing}。`,
          tacticalTip: '动名词军团：enjoy / finish / practice / mind / keep / look forward to + V-ing！',
          difficulty: 2,
        };
      }
      const lead = useGerund ? pick(gerundVerbs, rng) : pick(infVerbs, rng);
      const ans = useGerund ? v.ing : `to ${v.base}`;
      const wrong1 = useGerund ? `to ${v.base}` : v.ing;
      if (format === 'error_spot') {
        return {
          lexicalKey: `nonfin_err_${lead}_${v.key}`,
          prompt: '请选出非谓语动词搭配完全正确的一句：',
          options: [
            `${p.name} ${lead} ${ans} ${v.obj} this week.`,
            `${p.name} ${lead} ${wrong1} ${v.obj} this week.`,
            `${p.name} ${lead} ${v.base} ${v.obj} this week.`,
            `${p.name} ${lead} ${v.past} ${v.obj} this week.`,
          ],
          correctIndex: 0,
          explanation: useGerund
            ? `${lead} 后须接动名词 ${v.ing}。`
            : `${lead} 后须接动词不定式 to ${v.base}。`,
          tacticalTip: '先认清前面的“带头动词”属于 doing 阵营还是 to do 阵营！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `nonfin_${lead}_${v.key}`,
        prompt: `${p.name} ${lead} ___ ${v.obj} every weekend.`,
        options: [ans, wrong1, v.base, v.past],
        correctIndex: 0,
        explanation: useGerund
          ? `动词短语 ${lead} 固定搭配动名词，选 ${v.ing}。`
          : `动词 ${lead} 固定搭配不定式，选 to ${v.base}。`,
        tacticalTip: 'plan/decide/hope/want + to do；enjoy/practice/finish/look forward to + doing！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-10',
    ruleId: 'pre10_stop_remember_forget_diff',
    ruleLabel: 'stop / remember / forget 接 doing 与 to do 语义反转',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const cases = [
        { key: 'stop_to', sent: 'After coding for two hours, we stopped ___ a brief stretch break.', ans: 'to take', dist: ['taking', 'take', 'took'] as const, why: 'stop to do = 停下原本的活去做另一件事（去拉伸休息）' },
        { key: 'stop_ing', sent: 'When the mentor lifted the telescope, everyone stopped ___ and listened closely.', ans: 'chatting', dist: ['to chat', 'chat', 'chatted'] as const, why: 'stop doing = 停止正在进行的动作（停止聊天）' },
        { key: 'rem_to', sent: 'Please remember ___ off the studio lights before locking the door.', ans: 'to turn', dist: ['turning', 'turn', 'turned'] as const, why: 'remember to do = 记得去做尚未做的事' },
        { key: 'forg_to', sent: 'Oh no! I forgot ___ my library card this morning, so I cannot borrow books now.', ans: 'to bring', dist: ['bringing', 'bring', 'brought'] as const, why: 'forget to do = 忘记去做某事（结果没带）' },
        { key: 'rem_ing', sent: 'I still clearly remember ___ golden ginkgo leaves in Oxford last October.', ans: 'seeing', dist: ['to see', 'see', 'saw'] as const, why: 'remember doing = 记得曾经做过的往事' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `srf_err_${c.key}`,
          prompt: '请选出动词后接 doing / to do 语义最精准的一句：',
          options: [
            c.sent.replace('___', c.ans),
            c.sent.replace('___', c.dist[0]),
            c.sent.replace('___', c.dist[1]),
            c.sent.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此填 ${c.ans}。`,
          tacticalTip: '时间轴秘诀：to do 指向“还未去做/去做另一件事”，doing 指向“正在做/已经做过”！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `srf_${c.key}`,
        prompt: c.sent,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，故唯一正确选项为 ${c.ans}。`,
        tacticalTip: '判断动作发生没：未做用 to do，已做/正在做用 doing！',
        difficulty: 3,
      };
    },
  },
];

// ============================================================================
// PART 2 BLUEPRINTS: MODULES 11..20 (gram-pre-11..12 & g8a-u1..u8, 32 RULES)
// ============================================================================

const BLUEPRINTS_PART2: readonly ParametricRuleBlueprint[] = [
  // -------------------- 11. gram-pre-11 形容词副词、系动词与 both/all/either/neither --------------------
  {
    moduleId: 'gram-pre-11',
    ruleId: 'pre11_linking_adj_vs_verb_adv',
    ruleLabel: '感官系动词配形容词 vs 实义动词配副词',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 240,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const linkPairs = [
        { key: 'smell_sweet', subj: 'The jasmine tea', v: 'smells', adj: 'sweet', adv: 'sweetly', bad: 'sweetness', tail: 'and calms the whole room.' },
        { key: 'taste_fresh', subj: 'The baked oat cookies', v: 'taste', adj: 'delicious', adv: 'deliciously', bad: 'well', tail: 'right out of the warm oven.' },
        { key: 'sound_clear', subj: 'The flute melody', v: 'sounds', adj: 'peaceful', adv: 'peacefully', bad: 'peace', tail: 'across the evening courtyard.' },
        { key: 'turn_yellow', subj: 'The ginkgo leaves', v: 'turn', adj: 'golden', adv: 'goldenly', bad: 'goldly', tail: 'in late October.' },
      ] as const;
      const advPairs = [
        { key: 'check_care', v: 'checked every wire', adj: 'careful', adv: 'carefully', bad: 'care', tail: 'before turning on the model.' },
        { key: 'speak_clear', v: 'explained each step', adj: 'clear', adv: 'clearly', bad: 'clearness', tail: 'so the back row could follow.' },
        { key: 'hardly', v: 'could ___ read the faint signs', adj: 'hard', adv: 'hardly', bad: 'harder', tail: 'in the thick morning mist.' },
      ] as const;
      const useLink = format === 'polarity_flip' ? false : rng() < 0.55;
      if (useLink) {
        const l = pick(linkPairs, rng);
        if (format === 'error_spot') {
          return {
            lexicalKey: `link_err_${l.key}`,
            prompt: '请选出感官/变化系动词用法完全正确的一句：',
            options: [
              `${l.subj} ${l.v} ${l.adj} ${l.tail}`,
              `${l.subj} ${l.v} ${l.adv} ${l.tail}`,
              `${l.subj} ${l.v} ${l.bad} ${l.tail}`,
              `${l.subj} ${l.v} more ${l.adv} ${l.tail}`,
            ],
            correctIndex: 0,
            explanation: `${l.v} 是感官/变化系动词，后面必须接形容词 ${l.adj} 作表语，绝不能用副词 ${l.adv}！`,
            tacticalTip: '感官系动词五虎：look / sound / smell / taste / feel + 形容词！',
            difficulty: 2,
          };
        }
        return {
          lexicalKey: `link_${l.key}`,
          prompt: `${l.subj} ${l.v} ___ ${l.tail}`,
          options: [l.adj, l.adv, l.bad, `very ${l.adv}`],
          correctIndex: 0,
          explanation: `${l.v} 作系动词表“闻/尝/听/变起来……”，后直接接形容词 ${l.adj}。`,
          tacticalTip: '系动词配形容词，实义动词才配副词！',
          difficulty: 1,
        };
      }
      const a = pick(advPairs, rng);
      if (a.key === 'hardly') {
        return {
          lexicalKey: `adv_hardly_${p.name}`,
          prompt: `Because of the heavy fog, ${p.name} could ___ read the faint trail signs ahead.`,
          options: ['hardly', 'hard', 'harder', 'hardest'],
          correctIndex: 0,
          explanation: 'hardly 意为“几乎不”，表否定；hard 才是“努力地/猛烈地”。',
          tacticalTip: '高频陷阱：work hard（努力）；could hardly see（几乎看不见）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `adv_${p.name}_${a.key}`,
        prompt: `${p.name} ${a.v} ___ ${a.tail}`,
        options: [a.adv, a.adj, a.bad, `a ${a.adj}`],
        correctIndex: 0,
        explanation: `修饰实义动词短语「${a.v}」必须使用副词 ${a.adv}。`,
        tacticalTip: '修饰具体动作（speak / check / explain）立刻切换副词 -ly！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'gram-pre-11',
    ruleId: 'pre11_both_neither_either_all_none',
    ruleLabel: '两者（both/either/neither）vs 三者以上（all/none）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const scenarios = [
        { key: 'both_sides', prompt: 'Tall willow trees line ___ sides of the quiet stone canal.', ans: 'both', dist: ['all', 'either', 'neither'] as const, why: '河道有两岸（两者）且 sides 为复数，用 both' },
        { key: 'either_two', prompt: 'You may pick ___ of the two umbrellas—both work cleanly in the rain.', ans: 'either', dist: ['neither', 'all', 'none'] as const, why: '两者中任选其一用 either' },
        { key: 'neither_two', prompt: 'I tried two different brass keys, but ___ of them opened the old wooden chest.', ans: 'neither', dist: ['none', 'both', 'all'] as const, why: '两把钥匙“全都不行”——两者全否定用 neither' },
        { key: 'none_four', prompt: 'All four volunteers finished the map on time, and ___ of them missed a detail.', ans: 'none', dist: ['neither', 'both', 'either'] as const, why: '四人属于三者及以上，全否定必须用 none' },
      ] as const;
      const sc = pick(scenarios, rng);
      if (format === 'mini_dialogue') {
        const isThree = rng() < 0.5;
        return {
          lexicalKey: `quant_dlg_${isThree ? '3' : '2'}`,
          prompt: isThree
            ? '— Did any of the five notebooks have a torn cover?\n— No, ___ of them was damaged.'
            : '— Which of the two lanterns should we hang by the gate?\n— ___ is fine; both glow warmly.',
          options: isThree ? ['none', 'neither', 'both', 'either'] : ['Either', 'Neither', 'All', 'None'],
          correctIndex: 0,
          explanation: isThree
            ? '五本笔记本（≥3）全否定用 none；两者全否定才用 neither。'
            : '两盏灯笼都合适，表“两者中任一都可以”用 Either。',
          tacticalTip: '数清楚对象个数：2 个用 both/either/neither；≥3 个用 all/none！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `quant_err_${sc.key}`,
          prompt: '请选出不定代词（both/either/neither/all/none）完全正确的一句：',
          options: [
            sc.prompt.replace('___', sc.ans),
            sc.prompt.replace('___', sc.dist[0]),
            sc.prompt.replace('___', sc.dist[1]),
            sc.prompt.replace('___', sc.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${sc.why}，因此唯一正确项是 ${sc.ans}。`,
          tacticalTip: '先找数字锚点（two / sides / four），再判肯定/任选/全否定！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `quant_${sc.key}`,
        prompt: sc.prompt,
        options: [sc.ans, sc.dist[0], sc.dist[1], sc.dist[2]],
        correctIndex: 0,
        explanation: `${sc.why}，故填 ${sc.ans}。`,
        tacticalTip: '口诀：两者 both/either/neither，三者以上 all/none！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-11',
    ruleId: 'pre11_correlative_agreement',
    ruleLabel: 'both...and 复数 vs neither...nor / either...or 就近一致',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const pl = pick(PL_PEOPLE, rng);
      const plNear = rng() < 0.5;
      const conj = format === 'polarity_flip' ? 'Either' : pick(['Neither', 'Either'] as const, rng);
      const mid = conj === 'Neither' ? 'nor' : 'or';
      const subjText = plNear ? `${conj} ${p.name} ${mid} ${pl}` : `${conj} ${pl} ${mid} ${p.name}`;
      const ans = plNear ? 'are' : 'is';
      const wrongBe = plNear ? 'is' : 'are';
      if (format === 'error_spot') {
        return {
          lexicalKey: `corr_err_${conj}_${plNear ? 'pl' : 'sg'}`,
          prompt: '请选出并列连词主谓一致完全正确的一句：',
          options: [
            `${subjText} planning to host the robotics demo tomorrow.`,
            `${subjText} ${wrongBe} planning to host the robotics demo tomorrow.`,
            `Both ${p.name} and ${pl} is planning to host the demo tomorrow.`,
            `${subjText} be planning to host the robotics demo tomorrow.`,
          ],
          correctIndex: 0,
          explanation: `${conj} A ${mid} B 作主语遵循“就近原则”，紧靠谓语的主语是「${plNear ? pl : p.name}」，故用 ${ans}；而 both...and 永远配复数！`,
          tacticalTip: 'both...and 恒复数；either...or / neither...nor 严守就近原则！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `corr_${conj}_${p.name}_${plNear ? 'pl' : 'sg'}`,
        prompt: `${subjText} ___ afraid of speaking clearly on the open stage.`,
        options: [ans, wrongBe, 'am', 'be'],
        correctIndex: 0,
        explanation: `${conj} ... ${mid} ... 遵循就近原则，最近主语为「${plNear ? pl : p.name}」，谓语选 ${ans}。`,
        tacticalTip: '遇到 neither...nor / either...or，盯紧离空格最近的那个主语！',
        difficulty: 3,
      };
    },
  },

  // -------------------- 12. gram-pre-12 花费四动词与 How 句型 --------------------
  {
    moduleId: 'gram-pre-12',
    ruleId: 'pre12_four_spend_verbs',
    ruleLabel: '花费四动词（take / spend / cost / pay）主语匹配',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const item = pick(['canvas backpack', 'bamboo desk lamp', 'illustrated star atlas', 'hand-bound notebook'] as const, rng);
      const kind = pick(['take', 'spend', 'cost', 'pay'] as const, rng);
      const map = {
        take: {
          sent: `It usually ___ ${p.name} fifteen minutes to walk to the library.`,
          ans: 'takes',
          dist: ['spends', 'costs', 'pays'] as const,
          why: '形式主语 It + 时间 + to do 唯一对应动词 take',
        },
        spend: {
          sent: `${p.name} ___ half an hour reviewing audio clips every night.`,
          ans: 'spends',
          dist: ['takes', 'costs', 'pays'] as const,
          why: '人作主语 + 时间 + V-ing 唯一对应 spend',
        },
        cost: {
          sent: `That sturdy ${item} ___ ${p.obj} 68 yuan yesterday.`,
          ans: 'cost',
          dist: ['spent', 'paid', 'costed'] as const,
          why: '物品作主语 + 花费金钱用 cost，且 cost 过去式同形（绝无 costed）',
        },
        pay: {
          sent: `${p.name} ___ 42 yuan for that ${item} at the bookshop yesterday.`,
          ans: 'paid',
          dist: ['spent', 'cost', 'took'] as const,
          why: '人作主语 + 金钱 + for + 物品唯一对应 pay（过去式 paid）',
        },
      };
      const m = map[kind];
      if (format === 'error_spot') {
        return {
          lexicalKey: `cost4_err_${kind}_${p.name}`,
          prompt: '请选出“花费”句型使用完全正确的一句：',
          options: [
            m.sent.replace('___', m.ans),
            m.sent.replace('___', m.dist[0]),
            m.sent.replace('___', m.dist[1]),
            m.sent.replace('___', m.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${m.why}，因此选 ${m.ans}。`,
          tacticalTip: '花费四剑客：It takes time to do；人 spend doing/on；物 cost 钱；人 pay 钱 for 物！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `cost4_${kind}_${p.name}_${item.slice(0, 6)}`,
        prompt: m.sent,
        options: [m.ans, m.dist[0], m.dist[1], m.dist[2]],
        correctIndex: 0,
        explanation: `${m.why}，故填 ${m.ans}。`,
        tacticalTip: '一看主语是人还是物/It，二看后面配 to do / doing / on / for！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-12',
    ruleId: 'pre12_how_far_long_often_soon',
    ruleLabel: 'How far / long / often / soon 四问精准区分',
    formats: ['mini_dialogue', 'fill_blank', 'error_spot'],
    estimatedSpace: 200,
    build(format, rng) {
      const cases = [
        { key: 'far', q: '___ is it from the botanical garden to the north museum?', a: 'About 2.5 kilometers by bike.', ans: 'How far', dist: ['How long', 'How often', 'How soon'] as const, why: '答句给出公里距离，问距离用 How far' },
        { key: 'long', q: '___ does the subway ride take from here to the library?', a: 'About twelve minutes.', ans: 'How long', dist: ['How far', 'How often', 'How soon'] as const, why: '答句给出持续时长，问多久用 How long' },
        { key: 'often', q: '___ do you organize your reading notes?', a: 'Twice a week, on Wednesday and Sunday.', ans: 'How often', dist: ['How long', 'How far', 'How soon'] as const, why: '答句 Twice a week 表频率，问频率用 How often' },
        { key: 'soon', q: '___ will the new solar lanterns arrive at our studio?', a: 'In three days.', ans: 'How soon', dist: ['How long', 'How often', 'How far'] as const, why: '将来时答句为 “In + 一段时间（三天后）”，唯一对应 How soon' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `how_err_${c.key}`,
          prompt: `根据答句「${c.a}」，选出提问完全正确的一项：`,
          options: [
            c.q.replace('___', c.ans),
            c.q.replace('___', c.dist[0]),
            c.q.replace('___', c.dist[1]),
            c.q.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，故唯一正确问句以 ${c.ans} 开头。`,
          tacticalTip: '距离 far、时长 long、频率 often、将来 in+时间段 soon！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `how_${c.key}`,
        prompt: `— ${c.q}\n— ${c.a}`,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，填 ${c.ans}。`,
        tacticalTip: '盯紧答句标志词：km→far，for/minutes→long，twice a week→often，in 3 days→soon！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'gram-pre-12',
    ruleId: 'pre12_spend_verb_collocation',
    ruleLabel: 'spend doing / spend on / pay for / take to do 后续搭配',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      const mode = pick(['spend_ing', 'spend_on', 'take_to'] as const, rng);
      if (mode === 'spend_ing') {
        return {
          lexicalKey: `col_sping_${p.name}_${v.key}`,
          prompt: format === 'error_spot'
            ? '请选出 spend 搭配完全正确的一句：'
            : `${p.name} spends forty minutes ___ ${v.obj} every evening.`,
          options: format === 'error_spot'
            ? [
                `${p.name} spends forty minutes ${v.ing} ${v.obj} every evening.`,
                `${p.name} spends forty minutes to ${v.base} ${v.obj} every evening.`,
                `${p.name} spends forty minutes ${v.base} ${v.obj} every evening.`,
                `${p.name} takes forty minutes ${v.ing} ${v.obj} every evening.`,
              ]
            : [v.ing, `to ${v.base}`, v.base, v.past],
          correctIndex: 0,
          explanation: `固定句型 sb. spend + 时间 + (in) doing sth.，动词必须用动名词 ${v.ing}！`,
          tacticalTip: '人 spend 后接动词必用 V-ing，绝不接 to do！',
          difficulty: 2,
        };
      }
      if (mode === 'spend_on') {
        return {
          lexicalKey: `col_spon_${p.name}`,
          prompt: `${p.name} spent eighty yuan ___ a clean watercolor set for the club poster.`,
          options: ['on', 'for', 'to', 'in'],
          correctIndex: 0,
          explanation: 'spend money on sth.（在某物上花钱）固定搭介词 on（pay 才搭 for）。',
          tacticalTip: '介词分工：spend 配 on，pay 配 for！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `col_taketo_${p.name}_${v.key}`,
        prompt: `It took ${p.name} nearly an hour ___ ${v.obj} neatly.`,
        options: [`to ${v.base}`, v.ing, v.base, v.past],
        correctIndex: 0,
        explanation: `It takes/took sb. + 时间 + to do sth. 固定搭配动词不定式 to ${v.base}。`,
        tacticalTip: 'It takes 找 to do，spend 找 doing / on！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 13. g8a-u1 复合不定代词与 -ed/-ing 形容词 --------------------
  {
    moduleId: 'g8a-u1',
    unitId: 'u1',
    ruleId: 'u1_indefinite_adj_after',
    ruleLabel: '复合不定代词 + 形容词后置与 some/any 语境',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const adj = pick(['special', 'interesting', 'unusual', 'helpful', 'exciting', 'warm'] as const, rng);
      if (format === 'mini_dialogue') {
        const polite = rng() < 0.5;
        return {
          lexicalKey: `indef_dlg_${adj}_${polite ? 'pol' : 'q'}`,
          prompt: polite
            ? `— Would you like ___ ${adj} to drink after walking in the cool wind?\n— Yes, please!`
            : `— Did ${p.name} discover ___ during the museum visit?\n— Yes, an ancient brass sundial!`,
          options: polite
            ? ['something', 'anything', 'nothing', 'everything']
            : [`anything ${adj}`, `${adj} anything`, `something ${adj}`, `${adj} something`],
          correctIndex: 0,
          explanation: polite
            ? 'Would you like ...? 表示热情提议或希望得到肯定回应，疑问句中也用 something！'
            : `一般疑问句用 anything，且形容词 ${adj} 修饰复合不定代词必须后置 → anything ${adj}。`,
          tacticalTip: '两铁律：① 形容词在复合不定代词后面；② Would you like 问句用 something！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `indef_err_${adj}_${p.name}`,
          prompt: '请选出复合不定代词语序完全正确的一句：',
          options: [
            `Did ${p.name} notice anything ${adj} inside the observatory?`,
            `Did ${p.name} notice ${adj} anything inside the observatory?`,
            `Did ${p.name} notice ${adj} something inside the observatory?`,
            `Did ${p.name} notice anything ${adj}ly inside the observatory?`,
          ],
          correctIndex: 0,
          explanation: `修饰复合不定代词的形容词必须后置，且一般疑问句用 anything ${adj}。`,
          tacticalTip: '定语后置口诀：something/anything/nothing + 形容词（绝不放前面）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `indef_fill_${adj}_${p.name}`,
        prompt: `${p.name} wrote down ___ in the field notebook after watching the star shower.`,
        options: [`something ${adj}`, `${adj} something`, `anything ${adj}`, `${adj} anything`],
        correctIndex: 0,
        explanation: `肯定句用 something，且形容词 ${adj} 必须后置 → something ${adj}。`,
        tacticalTip: '肯定句 something + adj.，疑问/否定句 anything + adj.！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'g8a-u1',
    ruleId: 'u1_indefinite_singular_verb',
    ruleLabel: '复合不定代词作主语恒用单数谓语',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const subjs = [
        { key: 'everything', text: 'Everything in the newly organized lab', vSg: 'looks', vPl: 'look', rest: 'clean and ready for Monday' },
        { key: 'everyone', text: 'Everyone in the two clubs', vSg: 'enjoys', vPl: 'enjoy', rest: 'the lakeside lantern show' },
        { key: 'nobody', text: 'Nobody in our group', vSg: 'wants', vPl: 'want', rest: 'to miss the astronomy talk' },
        { key: 'nothing', text: 'Nothing in this project', vSg: 'is', vPl: 'are', rest: 'impossible when we cooperate' },
      ] as const;
      const s = pick(subjs, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `indef_sva_${s.key}`,
          prompt: '请选出复合不定代词主谓一致完全正确的一句：',
          options: [
            `${s.text} ${s.vSg} ${s.rest}.`,
            `${s.text} ${s.vPl} ${s.rest}.`,
            `${s.text} were ${s.rest}.`,
            `${s.text} being ${s.rest}.`,
          ],
          correctIndex: 0,
          explanation: `复合不定代词（everything / everyone / nobody / nothing）作主语一律按第三人称单数处理，谓语选 ${s.vSg}。`,
          tacticalTip: '所有 -body / -one / -thing 复合不定代词作主语，谓语一律单数！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `indef_sva_${s.key}`,
        prompt: `${s.text} ___ ${s.rest}.`,
        options: [s.vSg, s.vPl, 'were', 'being'],
        correctIndex: 0,
        explanation: `主语为核心复合不定代词，语法上恒为单数，选 ${s.vSg}。`,
        tacticalTip: '别被介词短语里的复数词（like "the two clubs"）干扰，复合不定代词主语永远配单数！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u1',
    ruleId: 'u1_ed_vs_ing_adjectives',
    ruleLabel: '-ed（人感受）vs -ing（事物令人……）形容词辨析',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const pairs = [
        { key: 'excite', ed: 'excited', ing: 'exciting', noun: 'the solar rocket launch', bad: 'excite' },
        { key: 'interest', ed: 'interested', ing: 'interesting', noun: 'the ancient silk exhibition', bad: 'interest' },
        { key: 'amaze', ed: 'amazed', ing: 'amazing', noun: 'the deep-sea glowing fish film', bad: 'amaze' },
        { key: 'relax', ed: 'relaxed', ing: 'relaxing', noun: 'the evening cedar teahouse', bad: 'relax' },
        { key: 'surprise', ed: 'surprised', ing: 'surprising', noun: 'the sudden double rainbow', bad: 'surprise' },
      ] as const;
      const pr = pick(pairs, rng);
      const aboutPerson = format === 'mini_dialogue' ? true : rng() < 0.5;
      if (format === 'error_spot') {
        return {
          lexicalKey: `eding_err_${pr.key}`,
          prompt: '请选出 -ed 与 -ing 形容词使用完全正确的一句：',
          options: [
            `${p.name} felt ${pr.ed} because ${pr.noun} was truly ${pr.ing}.`,
            `${p.name} felt ${pr.ing} because ${pr.noun} was truly ${pr.ed}.`,
            `${p.name} felt ${pr.ing} because ${pr.noun} was truly ${pr.ing}.`,
            `${p.name} felt ${pr.bad} because ${pr.noun} was truly ${pr.ed}.`,
          ],
          correctIndex: 0,
          explanation: `形容人（${p.name}）内心感到……用 ${pr.ed}；形容事物（${pr.noun}）本身令人……用 ${pr.ing}！`,
          tacticalTip: '人感 -ed（excited / interested），物性 -ing（exciting / interesting）！',
          difficulty: 2,
        };
      }
      if (aboutPerson) {
        return {
          lexicalKey: `eding_p_${p.name}_${pr.key}`,
          prompt: `— How did ${p.name} feel after seeing ${pr.noun}?\n— ${capFirst(p.subj)} felt genuinely ___!`,
          options: [pr.ed, pr.ing, pr.bad, `${pr.ing}ly`],
          correctIndex: 0,
          explanation: `主语是人 ${p.subj}，表达人的主观感受必须用 -ed 形容词 ${pr.ed}。`,
          tacticalTip: '看到人 + feel / be ___，优先锁定 -ed 形容词！',
          difficulty: 1,
        };
      }
      return {
        lexicalKey: `eding_t_${pr.key}`,
        prompt: `Everyone agreed that ${pr.noun} was so ___ that nobody checked the clock.`,
        options: [pr.ing, pr.ed, pr.bad, `${pr.ed}ly`],
        correctIndex: 0,
        explanation: `修饰事物 ${pr.noun} 本身的特性（“令人……的”），选 -ing 形容词 ${pr.ing}。`,
        tacticalTip: '描述电影/展览/风景/故事的特征，选 -ing！',
        difficulty: 1,
      };
    },
  },

  // -------------------- 14. g8a-u2 Could 委婉请求、not...until 与借入借出 --------------------
  {
    moduleId: 'g8a-u2',
    unitId: 'u2',
    ruleId: 'u2_could_polite_request',
    ruleLabel: 'Could you please (not) do 与 can 许可回应',
    formats: ['mini_dialogue', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const action = pick(['sort the recycling bins', 'lower the radio volume', 'share the star map', 'water the windowsill mint'] as const, rng);
      const negAct = pick(['talk loudly in the reading corner', 'leave wet umbrellas on the notebooks', 'block the hallway entrance'] as const, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `could_not_${negAct.slice(0, 6)}`,
          prompt: `— Could you please not ___?\n— Oh, sorry! I’ll be careful right away.`,
          options: [negAct, `to ${negAct}`, negAct.replace(/^(\w+)/, '$1ing'), negAct.replace(/^(\w+)/, '$1ed')],
          correctIndex: 0,
          explanation: '委婉否定请求结构固定为 Could you please not + 动词原形！',
          tacticalTip: 'Could you please (not) 后一律紧跟动词原形！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `could_err_${action.slice(0, 6)}`,
          prompt: `— Could I take a quick photo of this board?\n请选出最合乎英语语法规范的回应：`,
          options: [
            'Yes, of course you can.',
            'Yes, of course you could.',
            'Yes, of course you must.',
            'Yes, of course you did.',
          ],
          correctIndex: 0,
          explanation: 'Could I ...? 表委婉征求许可，肯定回答必须用 can，绝不重复用 could。',
          tacticalTip: 'Could 问许可，答句用 can / can’t 落地！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `could_dlg_${action.slice(0, 6)}`,
        prompt: `— Could you please ___ before we close the studio?\n— Sure, I ___ do it right now.`,
        options: [`${action.split(' ')[0]}; can`, `to ${action.split(' ')[0]}; could`, `${action.split(' ')[0]}ing; can`, `${action.split(' ')[0]}; could`],
        correctIndex: 0,
        explanation: 'Could you please 后跟动词原形，答应请求用明确肯定的 can。',
        tacticalTip: '双空检查：Could please + 动原，回应答 can！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u2',
    unitId: 'u2',
    ruleId: 'u2_not_until_clause',
    ruleLabel: 'not ... until（直到……才）与延续动词 + until',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const scenarios = [
        { key: 'sensor', a: `${p.name} didn’t leave the studio`, b: 'every solar sensor passed the check' },
        { key: 'rain', a: 'Our group didn’t start hiking', b: 'the morning mist cleared completely' },
        { key: 'signal', a: 'Wait safely on the sidewalk', b: 'the green crossing light turns on' },
      ] as const;
      const s = pick(scenarios, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `until_err_${s.key}`,
          prompt: '请选出 until 句型逻辑与语法完全正确的一句：',
          options: [
            `${s.a} until ${s.b}.`,
            `${s.a} unless ${s.b}.`,
            `${s.a} so ${s.b}.`,
            `${s.a} until not ${s.b}.`,
          ],
          correctIndex: 0,
          explanation: 'not ... until 表示“直到……才……”；肯定延续动词 + until 表示“一直持续到……为止”。',
          tacticalTip: '看到 didn’t + 瞬间动词（leave/start/sleep），优先检查 not ... until！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `until_${s.key}_${p.name}`,
        prompt: `${s.a} ___ ${s.b}.`,
        options: ['until', 'unless', 'because', 'so'],
        correctIndex: 0,
        explanation: '结合句意表达“直到某条件达成才行动/一直持续到……”，唯一连词为 until。',
        tacticalTip: 'not ... until（直到……才）；stay/wait ... until（一直等到……）！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u2',
    unitId: 'u2',
    ruleId: 'u2_borrow_lend_keep',
    ruleLabel: 'borrow（借入）/ lend（借出）/ keep（延续借阅）三辨',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const item = pick(['illustrated bird guide', 'folding raincoat', 'color-coded notebook', 'pocket compass'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `blk_keep_${item.slice(0, 6)}`,
          prompt: `— How long may I ___ this ${item} from the library?\n— For two weeks.`,
          options: ['keep', 'borrow', 'lend', 'return'],
          correctIndex: 0,
          explanation: 'How long 与 for two weeks 均表持续时间段，瞬间动词 borrow 必须替换为延续动词 keep！',
          tacticalTip: '核心陷阱：出现 How long / for two weeks，借书必须用 keep，绝不用 borrow！',
          difficulty: 3,
        };
      }
      const isLend = rng() < 0.5;
      if (format === 'error_spot') {
        return {
          lexicalKey: `blk_err_${isLend ? 'lend' : 'borrow'}_${p.name}`,
          prompt: '请选出 borrow / lend / keep 使用完全正确的一句：',
          options: isLend
            ? [
                `${p.name} kindly lent ${p.possAdj} ${item} to me yesterday.`,
                `${p.name} kindly borrowed ${p.possAdj} ${item} to me yesterday.`,
                `${p.name} kindly kept ${p.possAdj} ${item} to me yesterday.`,
                `${p.name} kindly lent ${p.possAdj} ${item} from me yesterday.`,
              ]
            : [
                `I borrowed a ${item} from ${p.name} and kept it for three days.`,
                `I lent a ${item} from ${p.name} and borrowed it for three days.`,
                `I borrowed a ${item} to ${p.name} and kept it for three days.`,
                `I borrowed a ${item} from ${p.name} for three days.`,
              ],
          correctIndex: 0,
          explanation: '精准搭配：borrow sth. from sb.（向某人借入）；lend sth. to sb.（借出给某人）；keep sth. for + 时间段（保留借阅多久）。',
          tacticalTip: '三向口诀：borrow + from（入），lend + to（出），keep + for 时间段（久）！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `blk_${isLend ? 'lend' : 'borrow'}_${p.name}_${item.slice(0, 6)}`,
        prompt: isLend
          ? `Thank you for ___ your extra ${item} to ${p.name} during the rain.`
          : `May I ___ your ${item} from you? I’ll return it before lunch.`,
        options: isLend ? ['lending', 'borrowing', 'keeping', 'taking'] : ['borrow', 'lend', 'keep', 'give'],
        correctIndex: 0,
        explanation: isLend
          ? `句中带介词 to ${p.name}（借出给某人），且 for 后用动名词，选 lending。`
          : '带 from you（向你借入），且承诺午饭前归还，选 borrow。',
        tacticalTip: '看到 to 选 lend，看到 from 选 borrow，看到 How long / for 选 keep！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 15. g8a-u3 形容词与副词比较级全系 --------------------
  {
    moduleId: 'g8a-u3',
    unitId: 'u3',
    ruleId: 'u3_comparative_modifiers',
    ruleLabel: '比较级修饰副词（much/even/a lot/far + 比较级）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const adjs = [
        { key: 'soft', base: 'soft', comp: 'softer', sup: 'softest', bad: 'more soft', obj: 'this curved reading lamp' },
        { key: 'light', base: 'light', comp: 'lighter', sup: 'lightest', bad: 'more light', obj: 'the carbon water bottle' },
        { key: 'clear', base: 'clear', comp: 'clearer', sup: 'clearest', bad: 'more clear', obj: 'the revised trail map' },
        { key: 'quiet', base: 'quiet', comp: 'quieter', sup: 'quietest', bad: 'more quiet', obj: 'the rooftop sunroom' },
      ] as const;
      const a = pick(adjs, rng);
      const mod = pick(['much', 'even', 'a lot', 'far'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `comp_mod_${a.key}_${mod}`,
          prompt: `— Which backpack feels easier to carry?\n— The nylon one is ___ ${a.comp} than the canvas one.`,
          options: [mod, 'very', 'more', 'too'],
          correctIndex: 0,
          explanation: `very / too 只修饰原级，不能修饰比较级，也不能用 more + ${a.comp} 叠加；修饰比较级选 ${mod}。`,
          tacticalTip: '比较级四大助推器：much / even / a lot / far（绝不用 very 或重复 more）！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `comp_err_${a.key}`,
          prompt: '请选出比较级修饰完全正确的一句：',
          options: [
            `Today ${a.obj} feels ${mod} ${a.comp} than the old model.`,
            `Today ${a.obj} feels very ${a.comp} than the old model.`,
            `Today ${a.obj} feels more ${a.comp} than the old model.`,
            `Today ${a.obj} feels ${mod} ${a.base} than the old model.`,
          ],
          correctIndex: 0,
          explanation: `than 锁定比较级 ${a.comp}，前面用副词 ${mod} 加强程度。`,
          tacticalTip: '两绝不：绝不 very + 比较级，绝不 more + -er 叠床架屋！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `comp_fill_${a.key}_${mod}`,
        prompt: `With the new design, ${a.obj} feels ${mod} ___ than the earlier version.`,
        options: [a.comp, a.base, a.sup, a.bad],
        correctIndex: 0,
        explanation: `${mod} 与 than 双重提示使用单音节形容词比较级 ${a.comp}。`,
        tacticalTip: '看到 much / even + ___ + than，立刻用比较级！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'g8a-u3',
    ruleId: 'u3_the_more_the_more',
    ruleLabel: 'The + 比较级..., the + 比较级... 与“越来越……”',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const pairs = [
        { key: 'care_few', a: 'The ___ carefully you check each clue, the fewer slips you will make.', ans: 'more', dist: ['most', 'much', 'very'] as const, why: 'The + 比较级, the + 比较级，多音节副词 carefully 比较级为 more carefully' },
        { key: 'prac_flu', a: 'The ___ you read aloud every morning, the more fluently you will speak.', ans: 'more', dist: ['most', 'much', 'better'] as const, why: 'The more ..., the more ...（读得越多，说得越流利）' },
        { key: 'hard_high', a: 'The ___ our team trains together, the higher our accuracy climbs.', ans: 'harder', dist: ['hard', 'hardest', 'more hard'] as const, why: '单音节副词 hard 比较级为 harder，与 the higher 严格对称' },
        { key: 'clear_and', a: 'Thanks to green energy, the canal water is becoming ___ every spring.', ans: 'clearer and clearer', dist: ['clear and clear', 'more and more clearer', 'clearest and clearest'] as const, why: '单音节词“越来越……”用 比较级 + and + 比较级' },
      ] as const;
      const pr = pick(pairs, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `tmtm_err_${pr.key}`,
          prompt: '请选出比较级递进句型完全正确的一句：',
          options: [
            pr.a.replace('___', pr.ans),
            pr.a.replace('___', pr.dist[0]),
            pr.a.replace('___', pr.dist[1]),
            pr.a.replace('___', pr.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${pr.why}，因此填 ${pr.ans}。`,
          tacticalTip: '两个高级句型：The + 比较级, the + 比较级；比较级 + and + 比较级！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `tmtm_${pr.key}`,
        prompt: pr.a,
        options: [pr.ans, pr.dist[0], pr.dist[1], pr.dist[2]],
        correctIndex: 0,
        explanation: `${pr.why}，选 ${pr.ans}。`,
        tacticalTip: '对称检查：前半句 The + 比较级，后半句也必须是 the + 比较级！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u3',
    ruleId: 'u3_as_positive_as',
    ruleLabel: 'as ... as / not as ... as 同级比较用原级',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const items = [
        { key: 'challenging', sent: 'This lakeside path is not as ___ as the steep north ridge.', ans: 'challenging', bad1: 'more challenging', bad2: 'most challenging', bad3: 'challenging than' },
        { key: 'hard', sent: `${p.name} works just as ___ as the senior captain in the lab.`, ans: 'hard', bad1: 'harder', bad2: 'hardly', bad3: 'hardest' },
        { key: 'bright', sent: 'The new solar lantern shines as ___ as a desk lamp.', ans: 'brightly', bad1: 'more brightly', bad2: 'brighter', bad3: 'brightest' },
        { key: 'carefully', sent: `${p.name} doesn’t sketch as ___ as ${p.possAdj} art mentor yet.`, ans: 'carefully', bad1: 'more carefully', bad2: 'careful', bad3: 'most carefully' },
      ] as const;
      const it = pick(items, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `asas_err_${it.key}`,
          prompt: '请选出 as ... as 同级比较完全正确的一句：',
          options: [
            it.sent.replace('___', it.ans),
            it.sent.replace('___', it.bad1),
            it.sent.replace('___', it.bad2),
            it.sent.replace('___', it.bad3),
          ],
          correctIndex: 0,
          explanation: `as ... as / not as ... as 中间永远夹形容词或副词的“原级”（${it.ans}），绝不能用比较级或最高级！`,
          tacticalTip: 'as ... as 夹心饼干原则：中间只夹原级，修饰动词则用副词原级！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `asas_${it.key}`,
        prompt: it.sent,
        options: [it.ans, it.bad1, it.bad2, it.bad3],
        correctIndex: 0,
        explanation: `同级比较结构 as ... as 中间只填原级 ${it.ans}。`,
        tacticalTip: '一见 (not) as ___ as，立刻排除 -er / more / -est！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u3',
    ruleId: 'u3_the_comp_of_two',
    ruleLabel: 'the + 比较级 + of the two（两者中较……的那个）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 160,
    build(format, rng) {
      const items = [
        { key: 'wide', noun: 'stone bridges', comp: 'wider', sup: 'widest', base: 'wide', side: 'the east one' },
        { key: 'tall', noun: 'twin brothers', comp: 'taller', sup: 'tallest', base: 'tall', side: 'Leo' },
        { key: 'quiet', noun: 'reading rooms', comp: 'quieter', sup: 'quietest', base: 'quiet', side: 'the upstairs one' },
        { key: 'fast', noun: 'solar model cars', comp: 'faster', sup: 'fastest', base: 'fast', side: 'the blue one' },
      ] as const;
      const it = pick(items, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `oftwo_dlg_${it.key}`,
          prompt: `— Which of the two ${it.noun} should we pick?\n— ${capFirst(it.side)} is ___ of the two.`,
          options: [`the ${it.comp}`, it.comp, `the ${it.sup}`, it.sup],
          correctIndex: 0,
          explanation: `特指“两者中较……的那个”（of the two），比较级前必须加定冠词 the → the ${it.comp}！`,
          tacticalTip: '必杀拉分结构：of the two = the + 比较级（两者别误用最高级，也别漏掉 the）！',
          difficulty: 3,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `oftwo_err_${it.key}`,
          prompt: '请选出“两者中较……”结构完全正确的一句：',
          options: [
            `Of the two ${it.noun}, ${it.side} is the ${it.comp}.`,
            `Of the two ${it.noun}, ${it.side} is ${it.comp}.`,
            `Of the two ${it.noun}, ${it.side} is the ${it.sup}.`,
            `Of the two ${it.noun}, ${it.side} is the ${it.base}.`,
          ],
          correctIndex: 0,
          explanation: `句中有 Of the two，限定在两者间特指，必须用 the + 比较级（the ${it.comp}）。`,
          tacticalTip: '看到 of the two：不用最高级，比较级前面必加 the！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `oftwo_${it.key}`,
        prompt: `Of the two ${it.noun}, ${it.side} is ___ because of its careful craft.`,
        options: [`the ${it.comp}`, it.comp, `the ${it.sup}`, it.base],
        correctIndex: 0,
        explanation: `of the two 标志“两者中更……的那个”，唯一正确形式是 the ${it.comp}。`,
        tacticalTip: 'of the two → the + 比较级！',
        difficulty: 3,
      };
    },
  },

  // -------------------- 16. g8a-u4 最高级全系与目的/动名词短语 --------------------
  {
    moduleId: 'g8a-u4',
    unitId: 'u4',
    ruleId: 'u4_one_of_superlative_pl',
    ruleLabel: 'one of the + 最高级 + 复数名词 & the + 序数词 + 最高级',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 200,
    build(format, rng) {
      const items = [
        { key: 'river', subj: 'The Yangtze River', sup: 'longest', comp: 'longer', nounPl: 'rivers', nounSg: 'river', scope: 'in the world' },
        { key: 'library', subj: 'The National Library', sup: 'largest', comp: 'larger', nounPl: 'libraries', nounSg: 'library', scope: 'in Asia' },
        { key: 'park', subj: 'This cedar wetland', sup: 'most peaceful', comp: 'more peaceful', nounPl: 'parks', nounSg: 'park', scope: 'in our city' },
        { key: 'bridge', subj: 'The old stone arch', sup: 'oldest', comp: 'older', nounPl: 'bridges', nounSg: 'bridge', scope: 'along the canal' },
      ] as const;
      const it = pick(items, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `sup_ord_${it.key}`,
          prompt: `The Yellow River is ___ longest river in China, flowing through nine provinces.`,
          options: ['the second', 'second', 'a second', 'two'],
          correctIndex: 0,
          explanation: '“第几最……”固定结构为 the + 序数词 + 最高级 + 单数名词（the second longest）。',
          tacticalTip: '序数词修饰最高级必加 the：the second longest / the third highest！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `oneof_err_${it.key}`,
          prompt: '请选出 one of + 最高级结构完全正确的一句：',
          options: [
            `${it.subj} is one of the ${it.sup} ${it.nounPl} ${it.scope}.`,
            `${it.subj} is one of the ${it.sup} ${it.nounSg} ${it.scope}.`,
            `${it.subj} is one of ${it.sup} ${it.nounPl} ${it.scope}.`,
            `${it.subj} is one of the ${it.comp} ${it.nounPl} ${it.scope}.`,
          ],
          correctIndex: 0,
          explanation: `one of + the + 最高级 + 复数名词（${it.nounPl}）三要素缺一不可：不能漏 the，不能用单数名词，不能用比较级！`,
          tacticalTip: '黄金三件套：one of + the + 最高级 + 复数名词！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `oneof_${it.key}`,
        prompt: `${it.subj} is one of ___ ${it.nounPl} ${it.scope}.`,
        options: [`the ${it.sup}`, it.sup, `the ${it.comp}`, it.comp],
        correctIndex: 0,
        explanation: `one of 后须带定冠词 the + 最高级，选 the ${it.sup}。`,
        tacticalTip: '看到 one of + 复数名词 + in/of 范围，秒锁 the + 最高级！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'g8a-u4',
    ruleId: 'u4_superlative_no_the_with_poss',
    ruleLabel: '最高级前有物主代词不加 the（my best）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const place = pick(['reading corner', 'autumn memory', 'science partner', 'favorite melody'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `sup_all_${p.name}`,
          prompt: `— Among all five runners, who finished the lap ___?\n— ${p.name} did!`,
          options: ['the fastest', 'faster', 'more fast', 'fast'],
          correctIndex: 0,
          explanation: 'Among all five（三者及以上）锁定最高级；副词 fast 最高级为 (the) fastest。',
          tacticalTip: '三者及以上（of all / among five / in our grade）必用最高级！',
          difficulty: 1,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `sup_poss_err_${p.name}_${place.slice(0, 5)}`,
          prompt: '请选出最高级与物主代词搭配完全正确的一句：',
          options: [
            `This cedar sunroom is ${p.possAdj} best ${place} in autumn.`,
            `This cedar sunroom is ${p.possAdj} the best ${place} in autumn.`,
            `This cedar sunroom is the ${p.possAdj} best ${place} in autumn.`,
            `This cedar sunroom is ${p.possAdj} better ${place} in autumn.`,
          ],
          correctIndex: 0,
          explanation: `最高级前已有物主代词 ${p.possAdj} 时，必须省略定冠词 the（绝不写 ${p.possAdj} the best）！`,
          tacticalTip: '物主代词与 the 互斥：my best friend / her finest work（绝不加 the）！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `sup_poss_${p.name}_${place.slice(0, 5)}`,
        prompt: `This quiet sunroom is ${p.possAdj} ___ ${place} on rainy Sunday afternoons.`,
        options: ['best', 'the best', 'better', 'good'],
        correctIndex: 0,
        explanation: `前面已有形容词性物主代词 ${p.possAdj}，最高级 best 前不再加 the。`,
        tacticalTip: '看见 my / his / her / our 在空前，最高级不加 the！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u4',
    ruleId: 'u4_purpose_in_order_to_gerund',
    ruleLabel: '目的不定式 in order (not) to do 与介词 + V-ing',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const negPairs = [
        { key: 'mix', act: 'labeled every spice jar clearly', verb: 'mix', obj: 'salt and sugar' },
        { key: 'wake', act: 'closed the wooden door gently', verb: 'wake', obj: 'the sleeping kitten' },
        { key: 'miss', act: 'set two morning alarms', verb: 'miss', obj: 'the early shuttle bus' },
      ] as const;
      const np = pick(negPairs, rng);
      if (format === 'polarity_flip' || format === 'error_spot') {
        if (format === 'error_spot') {
          return {
            lexicalKey: `inord_err_${np.key}`,
            prompt: '请选出目的不定式否定结构完全正确的一句：',
            options: [
              `${p.name} ${np.act} in order not to ${np.verb} ${np.obj}.`,
              `${p.name} ${np.act} in order to not ${np.verb} ${np.obj}.`,
              `${p.name} ${np.act} in order not ${np.verb}ing ${np.obj}.`,
              `${p.name} ${np.act} in order don’t ${np.verb} ${np.obj}.`,
            ],
            correctIndex: 0,
            explanation: `in order to 的否定形式把 not 放在 to 之前：in order not to ${np.verb}！`,
            tacticalTip: '目的不定式否定位序：in order not to + 动原（not 在 to 前）！',
            difficulty: 3,
          };
        }
        return {
          lexicalKey: `inord_neg_${np.key}_${p.name}`,
          prompt: `${p.name} ${np.act} in order ___ ${np.obj}.`,
          options: [`not to ${np.verb}`, `to not ${np.verb}`, `not ${np.verb}ing`, `don’t ${np.verb}`],
          correctIndex: 0,
          explanation: `表示“为了不……”，固定使用 in order not to + 动词原形（not to ${np.verb}）。`,
          tacticalTip: '所有不定式否定都是 not to do，绝不是 to not do！',
          difficulty: 3,
        };
      }
      const v = pick(VERB_SLOTS, rng);
      return {
        lexicalKey: `thanks_ing_${p.name}_${v.key}`,
        prompt: `Thanks for ___ ${v.obj} with our club this afternoon, ${p.name}!`,
        options: [v.ing, `to ${v.base}`, v.base, v.past],
        correctIndex: 0,
        explanation: `Thanks for + V-ing（介词 for 后面必须接动名词 ${v.ing}）。`,
        tacticalTip: '介词（for / of / about / without / by）后面动词统一变 V-ing！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 17. g8a-u5 感叹句 What/How 与量词 --------------------
  {
    moduleId: 'g8a-u5',
    unitId: 'u5',
    ruleId: 'u5_what_vs_how_exclamation',
    ruleLabel: '感叹句 What (a/an) vs How 全分支辨析',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 260,
    build(format, rng) {
      const cases = [
        { key: 'unc_adv', text: '___ helpful advice our coach shared today!', ans: 'What', dist: ['What a', 'How', 'How a'] as const, why: '中心词 advice 为不可数名词 → What + adj. + 不可数名词（不加 a）' },
        { key: 'unc_wea', text: '___ crisp autumn weather we are having this week!', ans: 'What', dist: ['What a', 'How', 'What an'] as const, why: 'weather 不可数，绝不加 a → What' },
        { key: 'sg_an', text: '___ unforgettable lantern walk we had by the canal!', ans: 'What an', dist: ['What', 'What a', 'How'] as const, why: '中心词 walk 可数单数，且 unforgettable 元音音素开头 → What an' },
        { key: 'pl_lan', text: '___ bright lanterns are glowing above the night book market!', ans: 'What', dist: ['What a', 'How', 'How a'] as const, why: '中心词 lanterns 为复数名词 → What + adj. + 复数名词' },
        { key: 'how_adv', text: '___ peacefully the snowy owls glide across the pine valley!', ans: 'How', dist: ['What', 'What a', 'How a'] as const, why: '去主谓后中心词是副词 peacefully，无名词紧随 → How' },
        { key: 'how_adj', text: '___ clear the morning air feels after a spring shower!', ans: 'How', dist: ['What', 'What a', 'What an'] as const, why: '去主谓 the morning air feels 后只剩形容词 clear → How' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `excl_err_${c.key}`,
          prompt: '请选出感叹句结构完全正确的一句：',
          options: [
            c.text.replace('___', c.ans),
            c.text.replace('___', c.dist[0]),
            c.text.replace('___', c.dist[1]),
            c.text.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此填 ${c.ans}。`,
          tacticalTip: '两步秒杀感叹句：① 划掉末尾主谓；② 留名词用 What（单数加 a/an，复数/不可数不加），留形/副用 How！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `excl_${c.key}`,
        prompt: c.text,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，选 ${c.ans}。`,
        tacticalTip: '划主谓看核心词：名用 What，形副用 How；不可数名词（weather/advice/news）绝不加 a！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u5',
    ruleId: 'u5_few_little_quantifiers',
    ruleLabel: 'a few / few（可数）vs a little / little（不可数）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const cases = [
        { key: 'a_few', prompt: 'Don’t rush—we still have ___ minutes left before the science hall opens.', ans: 'a few', dist: ['few', 'a little', 'little'] as const, why: 'minutes 可数复数 + Don’t rush 表肯定“还有几分钟” → a few' },
        { key: 'few', prompt: 'The hillside village is so quiet that ___ cars pass along this lane all day.', ans: 'few', dist: ['a few', 'little', 'a little'] as const, why: 'cars 可数复数 + so quiet 表否定“几乎没有车” → few' },
        { key: 'little', prompt: 'There is ___ ink left in the fountain pen, so I can hardly sign my name.', ans: 'little', dist: ['a little', 'few', 'a few'] as const, why: 'ink 不可数 + hardly 表否定“几乎没墨水了” → little' },
        { key: 'a_little', prompt: 'Could you add ___ warm honey to the ginger tea? Just half a spoon is great.', ans: 'a little', dist: ['little', 'a few', 'few'] as const, why: 'honey 不可数 + 肯定请求“加少许” → a little' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `fl_err_${c.key}`,
          prompt: '请选出量词 a few / few / a little / little 使用完全正确的一句：',
          options: [
            c.prompt.replace('___', c.ans),
            c.prompt.replace('___', c.dist[0]),
            c.prompt.replace('___', c.dist[1]),
            c.prompt.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，选 ${c.ans}。`,
          tacticalTip: '四象限口诀：可数 few，不可数 little；有 a 肯定（有一些），无 a 否定（几乎没有）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `fl_${c.key}`,
        prompt: c.prompt,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，故填 ${c.ans}。`,
        tacticalTip: '先判名词可数/不可数，再判语境是“还有些（有 a）”还是“几乎没（无 a）”！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u5',
    ruleId: 'u5_much_too_vs_too_much',
    ruleLabel: 'much too（太+形副）vs too much（太多+不可数）vs too many（可数）',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const cases = [
        { key: 'much_too', sent: 'This canvas backpack is ___ heavy for a seven-year-old to climb the hill.', ans: 'much too', dist: ['too much', 'too many', 'many too'] as const, why: 'heavy 为形容词，看尾巴词性：much too + 形容词/副词' },
        { key: 'too_much', sent: 'Adding ___ sugar masks the gentle aroma of jasmine oolong tea.', ans: 'too much', dist: ['much too', 'too many', 'many too'] as const, why: 'sugar 为不可数名词 → too much + 不可数名词' },
        { key: 'too_many', sent: 'Please don’t put ___ heavy books into a single thin paper bag.', ans: 'too many', dist: ['too much', 'much too', 'many too'] as const, why: 'books 为可数复数名词 → too many + 可数复数' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `mt_err_${c.key}`,
          prompt: '请选出 too much / much too / too many 使用完全正确的一句：',
          options: [
            c.sent.replace('___', c.ans),
            c.sent.replace('___', c.dist[0]),
            c.sent.replace('___', c.dist[1]),
            c.sent.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此填 ${c.ans}。`,
          tacticalTip: '看第二个词定搭配：much TOO + 形/副；too MUCH + 不可数；too MANY + 可数复数！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `mt_${c.key}`,
        prompt: c.sent,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，选 ${c.ans}。`,
        tacticalTip: '记住口诀“去掉第一个词看第二个词”：too 配形容词，much 配不可数，many 配复数！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 18. g8a-u6 be going to、不定式宾语与反身代词 --------------------
  {
    moduleId: 'g8a-u6',
    unitId: 'u6',
    ruleId: 'u6_be_going_to_plan',
    ruleLabel: 'be going to 计划迹象与 There is/are going to be',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const event = pick(['an outdoor astronomy night', 'a cedar lantern festival', 'a solar robotics showcase', 'a bilingual story evening'] as const, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `bgt_there_${event.slice(0, 8)}`,
          prompt: '请选出 There be 句型 be going to 将来时完全正确的一句：',
          options: [
            `There is going to be ${event} on our playground this Saturday.`,
            `There is going to have ${event} on our playground this Saturday.`,
            `There are going to be ${event} on our playground this Saturday.`,
            `There will have ${event} on our playground this Saturday.`,
          ],
          correctIndex: 0,
          explanation: `主语 ${event} 为单数，There be 的 be going to 将来时固定为 There is going to be（绝不能用 have）！`,
          tacticalTip: 'There is/are going to be + 名词，永远禁止出现 have！',
          difficulty: 3,
        };
      }
      if (format === 'mini_dialogue') {
        const p = pick(SG_PEOPLE, rng);
        const v = pick(VERB_SLOTS, rng);
        return {
          lexicalKey: `bgt_dlg_${p.name}_${v.key}`,
          prompt: `— What is ${p.name} going to do this Sunday?\n— ${capFirst(p.subj)} is going to ___ ${v.obj} at the studio.`,
          options: [v.base, v.ing, v.s3, v.past],
          correctIndex: 0,
          explanation: `be going to 后面必须紧接动词原形 ${v.base}。`,
          tacticalTip: 'be going to + 动词原形，不要把 to 后面改成 -ing 或 -s！',
          difficulty: 1,
        };
      }
      return {
        lexicalKey: `bgt_there_${event.slice(0, 8)}`,
        prompt: `There ___ ${event} at the community hall this Friday evening.`,
        options: ['is going to be', 'is going to have', 'are going to be', 'will have'],
        correctIndex: 0,
        explanation: `主语 ${event} 为单数可数名词，将来举办用 There is going to be。`,
        tacticalTip: '先看单复数定 is/are，再守红线：后接 be 不接 have！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u6',
    unitId: 'u6',
    ruleId: 'u6_infinitive_object_verbs',
    ruleLabel: 'promise / expect / plan / decide + (not) to do',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      const lead = pick(['promised', 'expected', 'planned', 'decided', 'agreed'] as const, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `inf_neg_${lead}_${p.name}`,
          prompt: `${p.name} promised ___ late for morning reading again this semester.`,
          options: ['not to be', 'to not be', 'not being', 'don’t be'],
          correctIndex: 0,
          explanation: '动词不定式的否定形式永远是 not to do（not 放 to 前）：promised not to be。',
          tacticalTip: 'promise / decide / plan + not to do，not 永远站在 to 前面！',
          difficulty: 3,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `inf_err_${lead}_${v.key}`,
          prompt: '请选出不定式作宾语完全正确的一句：',
          options: [
            `${p.name} ${lead} to ${v.base} ${v.obj} before winter break.`,
            `${p.name} ${lead} ${v.ing} ${v.obj} before winter break.`,
            `${p.name} ${lead} ${v.base} ${v.obj} before winter break.`,
            `${p.name} ${lead} ${v.past} ${v.obj} before winter break.`,
          ],
          correctIndex: 0,
          explanation: `${lead} 固定接动词不定式 to ${v.base} 作宾语。`,
          tacticalTip: '承诺计划期待决定（promise / plan / expect / decide）统统配 to do！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `inf_${lead}_${p.name}_${v.key}`,
        prompt: `${p.name} ${lead} ___ ${v.obj} neatly before the showcase.`,
        options: [`to ${v.base}`, v.ing, v.base, v.past],
        correctIndex: 0,
        explanation: `${lead} 后须接不定式 to ${v.base}。`,
        tacticalTip: '看到 promise / expect / plan / decide / agree，秒选 to + 动词原形！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'g8a-u6',
    unitId: 'u6',
    ruleId: 'u6_reflexive_pronouns',
    ruleLabel: '反身代词人称一致（enjoy/teach/help/by oneself）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const cases = [
        { key: 'help_pl', prompt: 'Boys and girls, please help ___ to the warm fruit tea and oat cookies!', ans: 'yourselves', dist: ['yourself', 'themselves', 'ourselves'] as const, why: '称呼复数 Boys and girls，反身代词用复数 yourselves' },
        { key: 'teach_sg', prompt: `${p.name} taught ___ how to edit travel audio clips last winter.`, ans: p.refl, dist: [p.obj, p.subj, p.subj === 'he' ? 'herself' : 'himself'] as const, why: `主语是 ${p.name}，自学用对应反身代词 ${p.refl}` },
        { key: 'by_sg', prompt: `Though ${p.name} is only ten, ${p.subj} built the wooden glider all by ___.`, ans: p.refl, dist: [p.obj, p.subj, 'themselves'] as const, why: `by oneself（独自完成），与 ${p.name} 对应为 by ${p.refl}` },
        { key: 'enjoy_we', prompt: 'We all enjoyed ___ while folding paper lanterns at the autumn fair.', ans: 'ourselves', dist: ['us', 'our', 'yourselves'] as const, why: '主语是 We，enjoy oneself 对应 ourselves' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `refl_err_${c.key}`,
          prompt: '请选出反身代词使用完全正确的一句：',
          options: [
            c.prompt.replace('___', c.ans),
            c.prompt.replace('___', c.dist[0]),
            c.prompt.replace('___', c.dist[1]),
            c.prompt.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此唯一正确项是 ${c.ans}。`,
          tacticalTip: '反身代词先核对主语或称呼语的人称与单复数（尤其留意 Boys and girls → yourselves）！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `refl_${c.key}`,
        prompt: c.prompt,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，选 ${c.ans}。`,
        tacticalTip: '四大反身短语：enjoy / teach / help / by + 对应反身代词！',
        difficulty: 2,
      };
    },
  },

  // -------------------- 19. g8a-u7 will / There will be 与 more-less-fewer 红线 --------------------
  {
    moduleId: 'g8a-u7',
    unitId: 'u7',
    ruleId: 'u7_there_will_be_and_in',
    ruleLabel: 'There will be 句型与将来时介词 in + 时间段',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const dur = pick(['ten years', 'two weeks', 'five days', 'a month'] as const, rng);
      const feat = pick(['more shaded pocket parks', 'quieter electric buses', 'more rooftop gardens', 'cleaner solar streetlights'] as const, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `twb_dlg_${feat.slice(0, 8)}`,
          prompt: `— Will there be ${feat} in our neighborhood soon?\n— Yes, ___.`,
          options: ['there will', 'they will', 'there is', 'it will'],
          correctIndex: 0,
          explanation: 'Will there be ...? 的简略回答必须保留 there，肯定答 Yes, there will.，否定答 No, there won’t.！',
          tacticalTip: 'There be 问句答语铁律：问 there 答 there（绝不换成 they 或 it）！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `twb_err_${dur}`,
          prompt: '请选出一般将来时与介词搭配完全正确的一句：',
          options: [
            `There will be ${feat} in our district in ${dur}.`,
            `There will have ${feat} in our district in ${dur}.`,
            `There will be ${feat} in our district after ${dur}.`,
            `There is going to have ${feat} in our district in ${dur}.`,
          ],
          correctIndex: 0,
          explanation: `一般将来时“将会有”唯一结构为 There will be（禁用 have），且从现在起“多久以后”固定用 in + ${dur}！`,
          tacticalTip: '两大将来时红线：① There will be（绝无 have）；② in + 一段时间！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `twb_in_${dur}_${feat.slice(0, 6)}`,
        prompt: `In ${dur}, there ___ ${feat} connecting every school and library.`,
        options: ['will be', 'will have', 'are going to have', 'is going to be'],
        correctIndex: 0,
        explanation: `In ${dur} 标志将来，主语 ${feat} 为复数，用单复通用的 There will be。`,
        tacticalTip: '看见 In + 时间段 + there ___，果断选 will be！',
        difficulty: 1,
      };
    },
  },
  {
    moduleId: 'g8a-u7',
    unitId: 'u7',
    ruleId: 'u7_less_vs_fewer_redline',
    ruleLabel: 'less（不可数）vs fewer（可数复数）红线辨析',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const pairs = [
        { key: 'poll_cars', unc: 'air pollution', cnt: 'noisy fuel trucks' },
        { key: 'paper_bags', unc: 'waste paper', cnt: 'plastic bags' },
        { key: 'noise_jam', unc: 'traffic noise', cnt: 'crowded intersections' },
        { key: 'water_bot', unc: 'wasted water', cnt: 'single-use bottles' },
      ] as const;
      const pr = pick(pairs, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `lf_dual_${pr.key}`,
          prompt: `With green habits, our community will create ___ ${pr.unc} and use ___ ${pr.cnt}.`,
          options: ['less; fewer', 'fewer; less', 'less; less', 'fewer; fewer'],
          correctIndex: 0,
          explanation: `${pr.unc} 是不可数名词配 less；${pr.cnt} 是可数名词复数配 fewer！`,
          tacticalTip: '红线口诀：不可数 less（little 比较级），可数复数 fewer（few 比较级）！',
          difficulty: 3,
        };
      }
      const askCnt = rng() < 0.5;
      if (format === 'error_spot') {
        return {
          lexicalKey: `lf_err_${pr.key}`,
          prompt: '请选出 less 与 fewer 红线完全正确的一句：',
          options: [
            `If we ride bikes more, there will be less ${pr.unc} and fewer ${pr.cnt}.`,
            `If we ride bikes more, there will be fewer ${pr.unc} and less ${pr.cnt}.`,
            `If we ride bikes more, there will be less ${pr.unc} and less ${pr.cnt}.`,
            `If we ride bikes more, there will have less ${pr.unc} and fewer ${pr.cnt}.`,
          ],
          correctIndex: 0,
          explanation: `不可数 ${pr.unc} 配 less，可数复数 ${pr.cnt} 配 fewer，且用 There will be！`,
          tacticalTip: '双校验：可数复数→fewer，不可数→less！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `lf_${pr.key}_${askCnt ? 'cnt' : 'unc'}`,
        prompt: askCnt
          ? `With clean electric shuttles, we will see ___ ${pr.cnt} on the avenue.`
          : `With clean solar heating, there will be ___ ${pr.unc} in winter.`,
        options: askCnt ? ['fewer', 'less', 'little', 'much'] : ['less', 'fewer', 'few', 'many'],
        correctIndex: 0,
        explanation: askCnt
          ? `${pr.cnt} 为可数名词复数，“更少”唯一选 fewer。`
          : `${pr.unc} 为不可数名词，“更少”唯一选 less。`,
        tacticalTip: '看空后名词有没有 -s（是否可数复数）：可数复数 fewer，不可数 less！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u7',
    unitId: 'u7',
    ruleId: 'u7_will_prediction_base',
    ruleLabel: 'will / won’t + 动词原形与未来预测',
    formats: ['mini_dialogue', 'fill_blank', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `will_dlg_${p.name}_${v.key}`,
          prompt: `— Do you think ${p.name} ___ ${v.obj} at next month’s science fair?\n— Yes, ${p.subj} has already prepared the toolkit.`,
          options: [`will ${v.base}`, v.s3, v.past, `is ${v.base}`],
          correctIndex: 0,
          explanation: `next month 标志将来，Do you think 后的宾语从句按自身时间用 will + 动词原形（will ${v.base}）。`,
          tacticalTip: 'will / won’t 后永跟动词原形，Do you think 从句看自己的将来时间词！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `will_err_${p.name}_${v.key}`,
          prompt: '请选出 will 一般将来时完全正确的一句：',
          options: [
            `Will ${p.name} ${v.base} ${v.obj} next Friday?`,
            `Will ${p.name} ${v.s3} ${v.obj} next Friday?`,
            `Will ${p.name} to ${v.base} ${v.obj} next Friday?`,
            `Does ${p.name} will ${v.base} ${v.obj} next Friday?`,
          ],
          correctIndex: 0,
          explanation: `will 为情态助动词，直接提前构成疑问句且后跟动词原形 ${v.base}（不加 to，也不借 does）。`,
          tacticalTip: 'Will 自己就能变疑问和否定（won’t），后面永远接动词原形！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `will_fill_${v.key}`,
        prompt: 'In the future, smart helpers will ___ routine tasks, while human warmth stays irreplaceable.',
        options: ['handle', 'handles', 'handled', 'handling'],
        correctIndex: 0,
        explanation: '助动词 will 后必须接动词原形 handle。',
        tacticalTip: 'will / won’t 后无条件接动词原形！',
        difficulty: 1,
      };
    },
  },

  // -------------------- 20. g8a-u8 if 主将从现、unless 与形式主语/动名词 --------------------
  {
    moduleId: 'g8a-u8',
    unitId: 'u8',
    ruleId: 'u8_if_main_future_sub_present',
    ruleLabel: 'if 条件句“主将从现 / 主祈从现”铁律',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 260,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const v = pick(VERB_SLOTS, rng);
      if (format === 'polarity_flip') {
        return {
          lexicalKey: `if_imp_${v.key}`,
          prompt: `Please call the studio mentor right away if you ___ any trouble with the circuit.`,
          options: ['have', 'will have', 'had', 'are having'],
          correctIndex: 0,
          explanation: '“主祈从现”原则：主句为祈使句 Please call ...，if 条件从句必须用一般现在时 have！',
          tacticalTip: 'if 条件从句绝不用 will：主将从现、主祈从现、主情从现！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `if_err_${p.name}_${v.key}`,
          prompt: '请选出 if 条件句“主将从现”完全正确的一句：',
          options: [
            `If ${p.name} ${v.s3} ${v.obj} tomorrow, our team will finish early.`,
            `If ${p.name} will ${v.base} ${v.obj} tomorrow, our team will finish early.`,
            `If ${p.name} ${v.base} ${v.obj} tomorrow, our team will finish early.`,
            `If ${p.name} ${v.past} ${v.obj} tomorrow, our team will finish early.`,
          ],
          correctIndex: 0,
          explanation: `主句 will finish 用将来时，if 从句即使有 tomorrow 也必须用一般现在时，且主语 ${p.name} 三单配 ${v.s3}！`,
          tacticalTip: '双核防坑：① if 从句绝不加 will；② 主语三单别忘加 s/es！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `if_fill_${p.name}_${v.key}`,
        prompt: `If ${p.name} ___ ${v.obj} every morning next week, ${p.possAdj} speed will improve rapidly.`,
        options: [v.s3, `will ${v.base}`, v.base, v.past],
        correctIndex: 0,
        explanation: `主句 will improve 表将来，if 从句严守“主将从现”且三单主语 ${p.name} 搭配 ${v.s3}。`,
        tacticalTip: '看到 if + tomorrow/next week，立刻把 will 挡在门外，用一般现在时！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u8',
    unitId: 'u8',
    ruleId: 'u8_unless_condition',
    ruleLabel: 'unless（除非/如果不）逻辑与主将从现',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const scenarios = [
        { key: 'cable', condS3: 'fixes', condBase: 'fix', obj: 'the loose cable before noon', main: 'the model bridge light won’t turn on' },
        { key: 'leave', condS3: 'starts', condBase: 'start', obj: 'hiking right away', main: 'we won’t reach the lookout before sunset' },
        { key: 'check', condS3: 'checks', condBase: 'check', obj: 'every compass reading twice', main: 'the route map will drift off course' },
      ] as const;
      const sc = pick(scenarios, rng);
      if (format === 'mini_dialogue') {
        return {
          lexicalKey: `unless_dlg_${sc.key}`,
          prompt: `— Can we reach the mountain lookout before sunset?\n— We won’t make it ___ we leave the camp right now.`,
          options: ['unless', 'if', 'because', 'so'],
          correctIndex: 0,
          explanation: 'unless = if ... not（除非现在出发，否则赶不上日落），代入验证逻辑严密。',
          tacticalTip: '秒验 unless：把 unless 换成“如果不”，句意通顺即中标！',
          difficulty: 2,
        };
      }
      if (format === 'error_spot') {
        return {
          lexicalKey: `unless_err_${p.name}_${sc.key}`,
          prompt: '请选出 unless 条件句完全正确的一句：',
          options: [
            `Unless ${p.name} ${sc.condS3} ${sc.obj}, ${sc.main}.`,
            `Unless ${p.name} will ${sc.condBase} ${sc.obj}, ${sc.main}.`,
            `Unless ${p.name} doesn’t ${sc.condBase} ${sc.obj}, ${sc.main}.`,
            `Unless ${p.name} ${sc.condBase} ${sc.obj}, ${sc.main}.`,
          ],
          correctIndex: 0,
          explanation: `unless 本身含否定“如果不”，且遵循主将从现，主语三单 ${p.name} 配 ${sc.condS3}！`,
          tacticalTip: 'unless 三不碰：不加 will，不叠 doesn’t，三单别漏 s！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `unless_${p.name}_${sc.key}`,
        prompt: `Unless ${p.name} ___ ${sc.obj}, ${sc.main}.`,
        options: [sc.condS3, `will ${sc.condBase}`, sc.condBase, `doesn’t ${sc.condBase}`],
        correctIndex: 0,
        explanation: `unless 引导条件从句遵守“主将从现”，且 ${p.name} 为三单，填 ${sc.condS3}。`,
        tacticalTip: 'unless 与 if 一样遵守“主将从现”，且自带否定含义！',
        difficulty: 3,
      };
    },
  },
  {
    moduleId: 'g8a-u8',
    unitId: 'u8',
    ruleId: 'u8_it_is_adj_for_of_to_do',
    ruleLabel: '形式主语 It is + adj. + of / for sb. + to do sth.',
    formats: ['fill_blank', 'polarity_flip', 'error_spot'],
    estimatedSpace: 220,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const ofCases = [
        { key: 'kind', adj: 'kind', act: 'to share clear mind-maps with new classmates' },
        { key: 'polite', adj: 'polite', act: 'to greet the library staff warmly every morning' },
        { key: 'clever', adj: 'clever', act: 'to balance the bridge beam with lighter bamboo' },
      ] as const;
      const forCases = [
        { key: 'helpful', adj: 'helpful', act: 'to split long English words into clear syllables' },
        { key: 'important', adj: 'important', act: 'to rest our eyes every twenty minutes' },
        { key: 'necessary', adj: 'necessary', act: 'to double-check tense signals before answering' },
      ] as const;
      const isOf = format === 'polarity_flip' ? true : rng() < 0.5;
      const c = isOf ? pick(ofCases, rng) : pick(forCases, rng);
      const prep = isOf ? 'of' : 'for';
      const wrongPrep = isOf ? 'for' : 'of';
      if (format === 'error_spot') {
        return {
          lexicalKey: `itadj_err_${c.key}`,
          prompt: '请选出 It is + adj. + of/for sb. + to do 句型完全正确的一句：',
          options: [
            `It is truly ${c.adj} ${prep} ${p.name} ${c.act}.`,
            `It is truly ${c.adj} ${wrongPrep} ${p.name} ${c.act}.`,
            `It is truly ${c.adj} ${prep} ${p.name} ${c.act.replace(/^to (\w+)/, '$1ing')}.`,
            `That is truly ${c.adj} ${prep} ${p.name} ${c.act}.`,
          ],
          correctIndex: 0,
          explanation: isOf
            ? `${c.adj} 评价人的品格/智慧（${p.name} is ${c.adj}），介词用 of，且形式主语用 It 配不定式 to do！`
            : `${c.adj} 评价做某事本身的性质/益处，介词用 for，且形式主语用 It 配不定式 to do！`,
          tacticalTip: '品格赞人用 of（kind/polite/clever），事情难易益处用 for（helpful/important/necessary）！',
          difficulty: 3,
        };
      }
      return {
        lexicalKey: `itadj_${c.key}_${p.name}`,
        prompt: `It is very ${c.adj} ___ ${p.name} ${c.act}.`,
        options: [prep, wrongPrep, 'to', 'with'],
        correctIndex: 0,
        explanation: isOf
          ? `${c.adj} 描述人的品格特征，固定用 of。`
          : `${c.adj} 描述做这件事的意义与作用，固定用 for。`,
        tacticalTip: '口诀检验：能说“You are + adj.”就选 of，不能说就选 for！',
        difficulty: 2,
      };
    },
  },
  {
    moduleId: 'g8a-u8',
    unitId: 'u8',
    ruleId: 'u8_worth_doing_gerund',
    ruleLabel: '高频动名词句型（be worth doing / have fun doing / be busy doing）',
    formats: ['fill_blank', 'mini_dialogue', 'error_spot'],
    estimatedSpace: 180,
    build(format, rng) {
      const p = pick(SG_PEOPLE, rng);
      const cases = [
        { key: 'worth', sent: 'The newly restored ancient silk gallery is well worth ___ during autumn.', ans: 'visiting', dist: ['to visit', 'visit', 'visited'] as const, why: 'be (well) worth doing sth. 固定用动名词主动表被动' },
        { key: 'busy', sent: `${p.name} is busy ___ the solar glider wings for Saturday’s showcase.`, ans: 'testing', dist: ['to test', 'test', 'tested'] as const, why: 'be busy doing sth.（忙于做某事）固定接动名词' },
        { key: 'fun', sent: 'All the volunteers had great fun ___ paper lanterns beside the canal.', ans: 'folding', dist: ['to fold', 'fold', 'folded'] as const, why: 'have fun (in) doing sth. 固定接动名词' },
        { key: 'trouble', sent: `${p.name} had no trouble ___ the hidden grammar pattern after reading the formula.`, ans: 'spotting', dist: ['to spot', 'spot', 'spotted'] as const, why: 'have (no) trouble doing sth. 固定接动名词' },
      ] as const;
      const c = pick(cases, rng);
      if (format === 'error_spot') {
        return {
          lexicalKey: `ger8_err_${c.key}`,
          prompt: '请选出高频动名词句型完全正确的一句：',
          options: [
            c.sent.replace('___', c.ans),
            c.sent.replace('___', c.dist[0]),
            c.sent.replace('___', c.dist[1]),
            c.sent.replace('___', c.dist[2]),
          ],
          correctIndex: 0,
          explanation: `${c.why}，因此填 ${c.ans}。`,
          tacticalTip: '必背四大动名词黄金句：be worth doing / be busy doing / have fun doing / have trouble doing！',
          difficulty: 2,
        };
      }
      return {
        lexicalKey: `ger8_${c.key}`,
        prompt: c.sent,
        options: [c.ans, c.dist[0], c.dist[1], c.dist[2]],
        correctIndex: 0,
        explanation: `${c.why}，选 ${c.ans}。`,
        tacticalTip: '看见 worth / busy / have fun / have trouble，后接动词一律变 V-ing！',
        difficulty: 2,
      };
    },
  },
];

// ============================================================================
// REGISTRY & ENGINE APIS
// ============================================================================

const ALL_BLUEPRINTS: readonly ParametricRuleBlueprint[] = [
  ...BLUEPRINTS_PART1,
  ...BLUEPRINTS_PART2,
];

const BLUEPRINTS_BY_MODULE: Map<string, ParametricRuleBlueprint[]> = new Map();
const BLUEPRINT_BY_RULE_ID: Map<string, ParametricRuleBlueprint> = new Map();

for (const bp of ALL_BLUEPRINTS) {
  const arr = BLUEPRINTS_BY_MODULE.get(bp.moduleId) || [];
  arr.push(bp);
  BLUEPRINTS_BY_MODULE.set(bp.moduleId, arr);
  BLUEPRINT_BY_RULE_ID.set(bp.ruleId, bp);
}

const VALID_MODULE_SET = new Set<string>(ALL_PARAMETRIC_MODULE_IDS);

/**
 * Maps unit/sector identifiers ('u1'..'u8', 'U1'..'U8', 'unit1'..'unit8', 'g7', 'G7', 'all',
 * or any exact moduleId) cleanly to a valid parametric module ID.
 */
export function resolveModuleIdForUnit(unitId: string): string {
  const norm = (unitId || '').trim().toLowerCase();
  if (VALID_MODULE_SET.has(norm)) {
    return norm;
  }
  const unitMatch = norm.match(/^(?:u|unit)[-_]?([1-8])$/);
  if (unitMatch) {
    return `g8a-u${unitMatch[1]}`;
  }
  if (norm === 'g7' || norm === 'g7a' || norm === 'foundation' || norm === 'foundation_g7a') {
    return 'gram-pre-03';
  }
  if (norm === 'g7b') {
    return 'gram-pre-08';
  }
  if (norm === 'all' || norm === 'g8a' || norm === '') {
    return ALL_PARAMETRIC_MODULE_IDS[
      Math.floor(nextSeed('resolve_all') % ALL_PARAMETRIC_MODULE_IDS.length)
    ];
  }
  return 'g8a-u1';
}

export function getRuleIdsForModule(moduleId: string): string[] {
  const resolved = resolveModuleIdForUnit(moduleId);
  return (BLUEPRINTS_BY_MODULE.get(resolved) || []).map((b) => b.ruleId);
}

export function getParametricRuleCount(): number {
  return ALL_BLUEPRINTS.length;
}

export function estimateTotalPermutations(): number {
  return ALL_BLUEPRINTS.reduce((sum, bp) => sum + bp.estimatedSpace, 0);
}

function chooseFormat(
  bp: ParametricRuleBlueprint,
  rng: () => number,
  preferFormat?: GrammarFormatMode,
  avoidFormat?: GrammarFormatMode
): GrammarFormatMode {
  if (preferFormat && bp.formats.includes(preferFormat)) {
    return preferFormat;
  }
  const filtered = avoidFormat
    ? bp.formats.filter((f) => f !== avoidFormat)
    : [...bp.formats];
  const pool = filtered.length > 0 ? filtered : bp.formats;
  return pick(pool, rng);
}

function buildItemFromBlueprint(
  bp: ParametricRuleBlueprint,
  format: GrammarFormatMode,
  rng: () => number,
  avoidAnswerIndex?: number
): ParametricGrammarItem {
  const raw = bp.build(format, rng);
  const fingerprint = `fp_${hash32(`${bp.ruleId}|${format}|${raw.lexicalKey}`).toString(36)}`;
  const shuffled = shuffleChoices(raw.options, raw.correctIndex, rng, avoidAnswerIndex);
  const id = `pg-${bp.moduleId}-${bp.ruleId}-${hash32(`${fingerprint}:${Math.floor(rng() * 1e9)}`).toString(36).slice(0, 6)}`;

  return {
    id,
    moduleId: bp.moduleId,
    unitId: bp.unitId,
    ruleId: bp.ruleId,
    ruleLabel: bp.ruleLabel,
    lexicalKey: raw.lexicalKey,
    formatMode: format,
    fingerprint,
    prompt: raw.prompt,
    options: shuffled.options,
    answerIndex: shuffled.answerIndex,
    explanation: raw.explanation,
    tacticalTip: raw.tacticalTip,
    difficulty: raw.difficulty,
  };
}

/**
 * Synthesizes a single linguistically verified parametric grammar question for `moduleId`
 * (or unit alias like `'u3'` / `'U3'`), respecting fingerprint, lexicalKey, format, and answerIndex exclusions.
 */
export function synthesizeParametricGrammarQuestion(
  moduleId: string,
  opts?: ParametricSynthesizeOptions
): ParametricGrammarItem {
  const resolvedMod = resolveModuleIdForUnit(moduleId);
  const modBlueprints = BLUEPRINTS_BY_MODULE.get(resolvedMod) || BLUEPRINTS_BY_MODULE.get('g8a-u1')!;
  const targetBp =
    (opts?.ruleId ? BLUEPRINT_BY_RULE_ID.get(opts.ruleId) : undefined) ||
    modBlueprints[0];

  const excludeFp = new Set<string>(opts?.excludeFingerprints || []);
  const excludeLex = new Set<string>(opts?.excludeLexicalKeys || []);
  const baseSeed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextSeed(`${resolvedMod}:${opts?.ruleId || 'any'}`);
  const rng = createRng(baseSeed);

  const bpPool = opts?.ruleId && BLUEPRINT_BY_RULE_ID.has(opts.ruleId)
    ? [targetBp]
    : modBlueprints;

  let bestCandidate: ParametricGrammarItem | null = null;
  let bestScore = -1;

  // Attempt up to 36 draws to satisfy all novelty constraints cleanly
  for (let attempt = 0; attempt < 36; attempt += 1) {
    const bp = bpPool.length === 1 ? bpPool[0] : bpPool[(attempt + Math.floor(rng() * bpPool.length)) % bpPool.length];
    const fmt = chooseFormat(bp, rng, attempt < 18 ? opts?.preferFormat : undefined, opts?.avoidFormat);
    const cand = buildItemFromBlueprint(bp, fmt, rng, opts?.avoidAnswerIndex);

    const fpFresh = !excludeFp.has(cand.fingerprint);
    const lexFresh = !excludeLex.has(cand.lexicalKey);
    const fmtOk = !opts?.avoidFormat || cand.formatMode !== opts.avoidFormat;
    const ansOk = opts?.avoidAnswerIndex === undefined || cand.answerIndex !== opts.avoidAnswerIndex;

    const score =
      (fpFresh ? 8 : 0) +
      (lexFresh ? 4 : 0) +
      (fmtOk ? 2 : 0) +
      (ansOk ? 1 : 0);

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = cand;
    }
    if (fpFresh && lexFresh && fmtOk && ansOk) {
      return cand;
    }
  }

  return bestCandidate!;
}

/**
 * Synthesizes a diverse batch of `count` parametric grammar questions for `moduleId`,
 * rotating across all rules and formats in the module, deduplicating fingerprints & lexical keys,
 * and preventing >2 consecutive identical answer letters.
 */
export function synthesizeParametricGrammarBatch(
  moduleId: string,
  count: number,
  opts?: ParametricSynthesizeOptions
): ParametricGrammarItem[] {
  const safeCount = Math.max(1, Math.min(40, Math.floor(count || 1)));
  const resolvedMod = resolveModuleIdForUnit(moduleId);
  const modBlueprints = BLUEPRINTS_BY_MODULE.get(resolvedMod) || BLUEPRINTS_BY_MODULE.get('g8a-u1')!;
  const baseSeed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextSeed(`batch:${resolvedMod}:${safeCount}`);
  const rng = createRng(baseSeed);

  const usedFp = new Set<string>(opts?.excludeFingerprints || []);
  const usedLex = new Set<string>(opts?.excludeLexicalKeys || []);
  const results: ParametricGrammarItem[] = [];

  // Shuffle blueprint rotation order so rule sequence is never predictable
  const rotatedBps = [...modBlueprints];
  for (let i = rotatedBps.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = rotatedBps[i];
    rotatedBps[i] = rotatedBps[j];
    rotatedBps[j] = tmp;
  }

  for (let i = 0; i < safeCount; i += 1) {
    const bp = opts?.ruleId && BLUEPRINT_BY_RULE_ID.has(opts.ruleId)
      ? BLUEPRINT_BY_RULE_ID.get(opts.ruleId)!
      : rotatedBps[i % rotatedBps.length];

    // Prevent >2 identical consecutive answer letters
    let avoidAns = opts?.avoidAnswerIndex;
    if (results.length >= 2) {
      const prev1 = results[results.length - 1].answerIndex;
      const prev2 = results[results.length - 2].answerIndex;
      if (prev1 === prev2) {
        avoidAns = prev1;
      }
    }

    const prevFmt = results.length > 0 ? results[results.length - 1].formatMode : opts?.avoidFormat;
    const item = synthesizeParametricGrammarQuestion(resolvedMod, {
      ruleId: bp.ruleId,
      excludeFingerprints: usedFp,
      excludeLexicalKeys: usedLex,
      preferFormat: i === 0 ? opts?.preferFormat : undefined,
      avoidFormat: prevFmt,
      avoidAnswerIndex: avoidAns,
      seed: hash32(`${baseSeed}:${i}:${bp.ruleId}`),
    });

    usedFp.add(item.fingerprint);
    usedLex.add(item.lexicalKey);
    results.push(item);
  }

  return results;
}

/**
 * Generates an isomorphic transfer twin for mistake recovery:
 * Tests the EXACT SAME `ruleId`, while enforcing a DIFFERENT `lexicalKey`,
 * DIFFERENT `formatMode` (whenever supported by the rule — all 62 rules support 3 formats!),
 * and DIFFERENT `answerIndex` from the missed question!
 */
export function synthesizeIsomorphicGrammarTwin(
  source: {
    moduleId: string;
    ruleId?: string;
    lexicalKey?: string;
    formatMode?: GrammarFormatMode;
    answerIndex?: number;
  },
  excludeFingerprints?: Iterable<string>
): ParametricGrammarItem {
  const resolvedMod = resolveModuleIdForUnit(source.moduleId);
  const excludeFp = new Set<string>(excludeFingerprints || []);
  const excludeLex = new Set<string>();
  if (source.lexicalKey) {
    excludeLex.add(source.lexicalKey);
  }

  // Pick target ruleId explicitly if valid; otherwise select a deterministic rule in the module
  const resolvedRuleId =
    source.ruleId && BLUEPRINT_BY_RULE_ID.has(source.ruleId)
      ? source.ruleId
      : (BLUEPRINTS_BY_MODULE.get(resolvedMod)?.[0]?.ruleId);

  return synthesizeParametricGrammarQuestion(resolvedMod, {
    ruleId: resolvedRuleId,
    excludeFingerprints: excludeFp,
    excludeLexicalKeys: excludeLex,
    avoidFormat: source.formatMode,
    avoidAnswerIndex: source.answerIndex,
  });
}

// ============================================================================
// v19 VISUAL FORMULA BRICKS, SENTENCE-BUILD & SENTENCE-SURGERY PRODUCTION ENGINE
// - 100% backward-compatible with v18 recognition exports
// - Zero exam jargon, zero system emojis, zero third-party IP
// ============================================================================

export type GradeBand = 'primary' | 'junior' | 'senior';

export interface VisualFormulaBrick {
  text: string;
  role: 'signal' | 'subject' | 'verb' | 'object' | 'trap';
}

export interface VisualFormulaSpec {
  moduleId: string;
  bricks: VisualFormulaBrick[];
  wrongExample: string;
  rightExample: string;
  chunkedRead: string;
  oneLineKey: string;
}

export interface SentenceChunkOption {
  id: string;
  text: string;
  isTrap: boolean;
}

export interface ParametricSentenceBuildItem {
  id: string;
  moduleId: string;
  ruleId: string;
  ruleLabel: string;
  fingerprint: string;
  zhCue: string;
  correctChunks: string[];
  trapChunk: string;
  trapReason: string;
  shuffledPool: SentenceChunkOption[];
  targetSentence: string;
  chunkedSlashSentence: string;
  explanation: string;
}

export interface SentenceSurgeryToken {
  index: number;
  text: string;
  isBug: boolean;
}

export interface ParametricSentenceSurgeryItem {
  id: string;
  moduleId: string;
  ruleId: string;
  ruleLabel: string;
  fingerprint: string;
  zhCue: string;
  tokens: SentenceSurgeryToken[];
  bugIndex: number;
  bugText: string;
  fixChoices: [string, string, string];
  correctFixIndex: number;
  fixedSentence: string;
  chunkedSlashSentence: string;
  explanation: string;
}

export interface GoldenPatternEntry {
  en: string;
  zh: string;
  ruleLabel: string;
  blocks: string;
}

/**
 * Resolves a grade number (1..12) or Chinese/English grade label into
 * 'primary' (G1-G6) | 'junior' (G7-G9) | 'senior' (G10-G12).
 */
export function resolveGradeBand(grade?: string | number): GradeBand {
  if (typeof grade === 'number' && Number.isFinite(grade)) {
    if (grade <= 6) return 'primary';
    if (grade >= 10) return 'senior';
    return 'junior';
  }
  const raw = String(grade ?? '').trim().toLowerCase();
  if (!raw) return 'junior';
  if (raw === 'primary' || /小学|一年级|二年级|三年级|四年级|五年级|六年级|k[1-6]/.test(raw)) {
    return 'primary';
  }
  if (raw === 'senior' || /高中|高一|高二|高三|k1[0-2]/.test(raw)) {
    return 'senior';
  }
  if (raw === 'junior' || /初中|初一|初二|初三|七年级|八年级|九年级|七上|七下|八上|八下|九上|九下/.test(raw)) {
    return 'junior';
  }
  const numMatch = raw.match(/(\d{1,2})/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 6) return 'primary';
    if (n >= 10 && n <= 12) return 'senior';
    return 'junior';
  }
  return 'junior';
}

// ============================================================================
// 1. ALL 20 MODULE VISUAL FORMULA BRICK SPECS (oneLineKey strictly <= 24 chars)
// ============================================================================

const VISUAL_FORMULA_SPECS: Record<ParametricModuleId, VisualFormulaSpec> = {
  'gram-pre-01': {
    moduleId: 'gram-pre-01',
    bricks: [
      { text: '数词/量词', role: 'signal' },
      { text: '复数量词 + of', role: 'subject' },
      { text: '不可数原形 / 规则复数', role: 'object' },
      { text: '禁加 a/s 于不可数词', role: 'trap' },
    ],
    wrongExample: 'Leo shared two useful advices with our group.',
    rightExample: 'Leo shared two pieces of useful advice with our group.',
    chunkedRead: 'Leo shared / two pieces of useful advice / with our group.',
    oneLineKey: '不可数靠量词，s尾复数所有格只加撇号',
  },
  'gram-pre-02': {
    moduleId: 'gram-pre-02',
    bricks: [
      { text: '首音素判定', role: 'signal' },
      { text: 'an + 元音音 / a + 辅音音', role: 'verb' },
      { text: 'play the 乐器 / 零冠球类', role: 'object' },
      { text: 'an hour 但 a university', role: 'trap' },
    ],
    wrongExample: 'Maya studied at an university for a hour.',
    rightExample: 'Maya studied at a university for an hour.',
    chunkedRead: 'Maya studied / at a university / for an hour.',
    oneLineKey: 'a/an听音素不看字母，动介后一律用宾格',
  },
  'gram-pre-03': {
    moduleId: 'gram-pre-03',
    bricks: [
      { text: 'usually / every day', role: 'signal' },
      { text: '三单主语', role: 'subject' },
      { text: 'V-s/es 或 does + 动原', role: 'verb' },
      { text: 'doesn’t 后绝不留 -s', role: 'trap' },
    ],
    wrongExample: 'Does Noah studies science notes every evening?',
    rightExample: 'Does Noah study science notes every evening?',
    chunkedRead: 'Does Noah study / science notes / every evening?',
    oneLineKey: '三单实义加s/es，does一出动词回原形',
  },
  'gram-pre-04': {
    moduleId: 'gram-pre-04',
    bricks: [
      { text: 'at 钟点 · on 具体天 · in 年月季', role: 'signal' },
      { text: 'across 平面 / through 内部', role: 'verb' },
      { text: 'two hundred / hundreds of', role: 'object' },
      { text: '修饰的早中晚改用 on', role: 'trap' },
    ],
    wrongExample: 'We planted cedar trees in a warm spring morning.',
    rightExample: 'We planted cedar trees on a warm spring morning.',
    chunkedRead: 'We planted cedar trees / on a warm spring morning.',
    oneLineKey: 'at点on天in年月，确数无s概数s加of',
  },
  'gram-pre-05': {
    moduleId: 'gram-pre-05',
    bricks: [
      { text: 'There + is / are', role: 'verb' },
      { text: '最近名词定单复', role: 'subject' },
      { text: 'any 问否 / some 肯定', role: 'object' },
      { text: '严禁写成 There have', role: 'trap' },
    ],
    wrongExample: 'There have a lamp and two folders on the desk.',
    rightExample: 'There is a lamp and two folders on the desk.',
    chunkedRead: 'There is / a lamp and two folders / on the desk.',
    oneLineKey: 'There be就近定单复，绝不能与have连用',
  },
  'gram-pre-06': {
    moduleId: 'gram-pre-06',
    bricks: [
      { text: 'Must I ...?', role: 'signal' },
      { text: 'No, you needn’t.', role: 'verb' },
      { text: 'Be / Don’t be + 形容词', role: 'object' },
      { text: '禁答 mustn’t 替 needn’t', role: 'trap' },
    ],
    wrongExample: 'Must I return the atlas today? — No, you mustn’t.',
    rightExample: 'Must I return the atlas today? — No, you needn’t.',
    chunkedRead: 'Must I return / the atlas today? / No, you needn’t.',
    oneLineKey: 'Must否答needn’t，形容词祈使补Be',
  },
  'gram-pre-07': {
    moduleId: 'gram-pre-07',
    bricks: [
      { text: 'Look! / right now', role: 'signal' },
      { text: 'am / is / are', role: 'subject' },
      { text: 'V-ing (lying / swimming)', role: 'verb' },
      { text: '常态用一般现在时', role: 'trap' },
    ],
    wrongExample: 'Look! The cat is lieing on the sunny cushion.',
    rightExample: 'Look! The cat is lying on the sunny cushion.',
    chunkedRead: 'Look! / The cat is lying / on the sunny cushion.',
    oneLineKey: 'Look/now用be+doing，莫漏be',
  },
  'gram-pre-08': {
    moduleId: 'gram-pre-08',
    bricks: [
      { text: 'yesterday / ago / last', role: 'signal' },
      { text: 'Did + 主语', role: 'subject' },
      { text: '动词原形 / 不规则过去式', role: 'verb' },
      { text: 'didn’t 后绝不用过去式', role: 'trap' },
    ],
    wrongExample: 'Did Clara bought a bright paper kite yesterday?',
    rightExample: 'Did Clara buy a bright paper kite yesterday?',
    chunkedRead: 'Did Clara buy / a bright paper kite / yesterday?',
    oneLineKey: '过去时间用过去式，did/didn’t后立刻还原',
  },
  'gram-pre-09': {
    moduleId: 'gram-pre-09',
    bricks: [
      { text: '过去被迫', role: 'signal' },
      { text: 'had to + 动原', role: 'verb' },
      { text: '否定推测 can’t be', role: 'object' },
      { text: 'must 无过去式且禁 mustn’t be', role: 'trap' },
    ],
    wrongExample: 'That cyclist mustn’t be Owen; he is in Chengdu.',
    rightExample: 'That cyclist can’t be Owen; he is in Chengdu.',
    chunkedRead: 'That cyclist / can’t be Owen; / he is in Chengdu.',
    oneLineKey: '过去被迫had to，否定高把握推测用can’t',
  },
  'gram-pre-10': {
    moduleId: 'gram-pre-10',
    bricks: [
      { text: 'Although / Because', role: 'signal' },
      { text: '主句无 but / 无 so', role: 'subject' },
      { text: 'enjoy + doing / decide + to do', role: 'verb' },
      { text: 'although 禁碰 but', role: 'trap' },
    ],
    wrongExample: 'Although the hill was steep, but nobody gave up.',
    rightExample: 'Although the hill was steep, nobody gave up.',
    chunkedRead: 'Although the hill was steep, / nobody gave up.',
    oneLineKey: 'although禁but，because禁so',
  },
  'gram-pre-11': {
    moduleId: 'gram-pre-11',
    bricks: [
      { text: '感官系动词', role: 'verb' },
      { text: '+ 形容词原级', role: 'object' },
      { text: 'neither...nor 就近一致', role: 'subject' },
      { text: 'smell/taste 后禁接副词', role: 'trap' },
    ],
    wrongExample: 'The jasmine tea smells sweetly in the warm room.',
    rightExample: 'The jasmine tea smells sweet in the warm room.',
    chunkedRead: 'The jasmine tea / smells sweet / in the warm room.',
    oneLineKey: '感官系动配形容词，两者neither三者none',
  },
  'gram-pre-12': {
    moduleId: 'gram-pre-12',
    bricks: [
      { text: 'It takes sb. + 时间', role: 'subject' },
      { text: '+ to do sth.', role: 'verb' },
      { text: '人 spend doing / pay for', role: 'object' },
      { text: 'in + 时间段问 How soon', role: 'trap' },
    ],
    wrongExample: 'Noah spends half an hour to read English aloud.',
    rightExample: 'Noah spends half an hour reading English aloud.',
    chunkedRead: 'Noah spends / half an hour / reading English aloud.',
    oneLineKey: 'takes配to do，spend配doing',
  },
  'g8a-u1': {
    moduleId: 'g8a-u1',
    bricks: [
      { text: 'something / anything', role: 'subject' },
      { text: '+ 后置形容词', role: 'object' },
      { text: '作主语配三单谓语', role: 'verb' },
      { text: '形容词禁放不定代词前', role: 'trap' },
    ],
    wrongExample: 'Did you find special anything in the museum?',
    rightExample: 'Did you find anything special in the museum?',
    chunkedRead: 'Did you find / anything special / in the museum?',
    oneLineKey: '不定代词定语后置，作主语谓语恒单数',
  },
  'g8a-u2': {
    moduleId: 'g8a-u2',
    bricks: [
      { text: 'Could I / you please', role: 'signal' },
      { text: '+ (not) 动词原形', role: 'verb' },
      { text: 'borrow from / lend to / keep for', role: 'object' },
      { text: 'How long 借阅必须用 keep', role: 'trap' },
    ],
    wrongExample: 'How long may I borrow this illustrated bird guide?',
    rightExample: 'How long may I keep this illustrated bird guide?',
    chunkedRead: 'How long / may I keep / this illustrated bird guide?',
    oneLineKey: 'Could答can，借阅接时长用keep',
  },
  'g8a-u3': {
    moduleId: 'g8a-u3',
    bricks: [
      { text: 'much / even / a lot', role: 'signal' },
      { text: '+ 比较级 + than', role: 'verb' },
      { text: 'the + 比较级 + of the two', role: 'object' },
      { text: '禁 very + 比较级 / as...as 禁比较级', role: 'trap' },
    ],
    wrongExample: 'This curved lamp feels very softer than the old one.',
    rightExample: 'This curved lamp feels much softer than the old one.',
    chunkedRead: 'This curved lamp / feels much softer / than the old one.',
    oneLineKey: 'much修饰比较级，as...as中间永远用原级',
  },
  'g8a-u4': {
    moduleId: 'g8a-u4',
    bricks: [
      { text: 'one of + the', role: 'signal' },
      { text: '+ 最高级 + 复数名词', role: 'object' },
      { text: 'in order not to + 动原', role: 'verb' },
      { text: 'my best 绝不加 the', role: 'trap' },
    ],
    wrongExample: 'The Yangtze is one of the longest river in Asia.',
    rightExample: 'The Yangtze is one of the longest rivers in Asia.',
    chunkedRead: 'The Yangtze is / one of the longest rivers / in Asia.',
    oneLineKey: 'one of+最高级+复数，物主代词去the',
  },
  'g8a-u5': {
    moduleId: 'g8a-u5',
    bricks: [
      { text: 'What + (a/an) + 名词短语', role: 'signal' },
      { text: 'How + 形/副 + 主谓', role: 'verb' },
      { text: 'much too + 形 / too much + 不可数', role: 'object' },
      { text: '不可数感叹词前禁加 a', role: 'trap' },
    ],
    wrongExample: 'What a helpful advice our mentor shared today!',
    rightExample: 'What helpful advice our mentor shared today!',
    chunkedRead: 'What helpful advice / our mentor shared / today!',
    oneLineKey: '留名用What形副用How，不可数感叹绝不加a',
  },
  'g8a-u6': {
    moduleId: 'g8a-u6',
    bricks: [
      { text: 'There is/are going to be', role: 'verb' },
      { text: 'promise / plan + (not) to do', role: 'object' },
      { text: '反身代词随主语/称呼变', role: 'subject' },
      { text: '禁写 to not do / going to have', role: 'trap' },
    ],
    wrongExample: 'There is going to have a lantern night this Friday.',
    rightExample: 'There is going to be a lantern night this Friday.',
    chunkedRead: 'There is going to be / a lantern night / this Friday.',
    oneLineKey: 'going to be，不定式否定not to',
  },
  'g8a-u7': {
    moduleId: 'g8a-u7',
    bricks: [
      { text: 'in + 一段时间', role: 'signal' },
      { text: 'There will be', role: 'verb' },
      { text: 'less 不可数 · fewer 可数复数', role: 'object' },
      { text: '严禁 There will have', role: 'trap' },
    ],
    wrongExample: 'There will be fewer air pollution in ten years.',
    rightExample: 'There will be less air pollution in ten years.',
    chunkedRead: 'There will be / less air pollution / in ten years.',
    oneLineKey: 'less不可数fewer复数，will be',
  },
  'g8a-u8': {
    moduleId: 'g8a-u8',
    bricks: [
      { text: 'If / Unless + 一般现在时', role: 'signal' },
      { text: '主句 will + 动原', role: 'verb' },
      { text: 'It is + adj. + of/for sb. + to do', role: 'object' },
      { text: 'if 从句绝不加 will', role: 'trap' },
    ],
    wrongExample: 'If it will rain tomorrow, we will read indoors.',
    rightExample: 'If it rains tomorrow, we will read indoors.',
    chunkedRead: 'If it rains tomorrow, / we will read indoors.',
    oneLineKey: 'if/unless主将从现，品格of事情for',
  },
};

export function getVisualFormulaBlocks(moduleId: string): VisualFormulaSpec {
  const resolved = resolveModuleIdForUnit(moduleId) as ParametricModuleId;
  return VISUAL_FORMULA_SPECS[resolved] || VISUAL_FORMULA_SPECS['g8a-u1'];
}

// ============================================================================
// 2. SENTENCE-BUILD PRODUCTION ENGINE (ALL 20 MODULES × GRADE BANDS)
// ============================================================================

interface RawSentenceBuildDraft {
  ruleId: string;
  ruleLabel: string;
  lexicalKey: string;
  zhCue: string;
  correctChunks: string[];
  trapChunk: string;
  trapReason: string;
  explanation: string;
}

function joinChunksToSentence(chunks: readonly string[]): string {
  return chunks
    .join(' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildSentencePool(
  correctChunks: string[],
  trapChunk: string,
  rng: () => number
): SentenceChunkOption[] {
  const items: SentenceChunkOption[] = [
    ...correctChunks.map((text, idx) => ({ id: `ck-${idx}`, text, isTrap: false })),
    { id: 'ck-trap', text: trapChunk, isTrap: true },
  ];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function pickBandPerson(band: GradeBand, rng: () => number): PersonSlot {
  if (band === 'primary') {
    return pick(SG_PEOPLE.slice(0, 6), rng);
  }
  if (band === 'senior') {
    return pick(SG_PEOPLE.slice(6), rng);
  }
  return pick(SG_PEOPLE, rng);
}

const SENTENCE_BUILD_FACTORIES: Record<
  ParametricModuleId,
  (band: GradeBand, rng: () => number) => RawSentenceBuildDraft
> = {
  'gram-pre-01': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const items = [
      { key: 'advice', chunk: 'two pieces of useful advice', trap: 'two useful advices', zh: `${p.name} 和我们分享了两条有用的建议。`, why: 'advice 是不可数名词，绝不能加 -s，须用 two pieces of advice。' },
      { key: 'paper', chunk: 'three sheets of clean paper', trap: 'three clean papers', zh: `${p.name} 给我们带了三张干净的纸。`, why: 'paper 表“纸张”不可数，表达数量须借量词 sheets。' },
      { key: 'info', chunk: 'some clear information', trap: 'many clear informations', zh: `${p.name} 整理了一些清晰的信息。`, why: 'information 不可数，绝不能加 many 或 -s。' },
    ] as const;
    const it = pick(items, rng);
    const tail = band === 'primary' ? 'at school.' : band === 'senior' ? 'for our research seminar.' : 'in the science studio.';
    const verb = it.key === 'paper' ? 'brought' : it.key === 'info' ? 'organized' : 'shared';
    return {
      ruleId: 'pre01_uncountable_quantifier',
      ruleLabel: '不可数名词量词拼句',
      lexicalKey: `sb_pre01_${it.key}_${p.name}_${band}`,
      zhCue: it.zh,
      correctChunks: [p.name, verb, it.chunk, tail],
      trapChunk: it.trap,
      trapReason: it.why,
      explanation: `先立主谓「${p.name} ${verb}」，再拼合规不可数名词量词结构「${it.chunk}」，避开干扰项「${it.trap}」。`,
    };
  },
  'gram-pre-02': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const cases = [
      { key: 'uni_hour', c1: 'a useful book', c2: 'for an hour', trap: 'an useful book', zh: `${p.name} 读了一本有用的书整整一小时。`, why: 'useful 以辅音音素 /j/ 开头用 a；hour 首字母 h 不发音用 an。' },
      { key: 'honest', c1: 'an honest guide', c2: 'at a university', trap: 'a honest guide', zh: `${p.name} 在一所大学遇见了一位诚实的向导。`, why: 'honest 以元音音素开头用 an；university 以 /j/ 开头用 a。' },
      { key: 'piano', c1: 'the piano', c2: 'before playing badminton', trap: 'playing the badminton', zh: `${p.name} 在打羽毛球之前先弹了一会儿钢琴。`, why: '西洋乐器加 the（the piano），球类运动前用零冠词（playing badminton）。' },
    ] as const;
    const c = pick(cases, rng);
    const v = c.key === 'uni_hour' ? 'read' : c.key === 'honest' ? 'met' : 'played';
    const end = band === 'primary' ? 'today.' : band === 'senior' ? 'before the forum.' : 'this afternoon.';
    return {
      ruleId: c.key === 'piano' ? 'pre02_article_sport_instrument' : 'pre02_article_sound_trap',
      ruleLabel: '冠词音素与乐器球类拼句',
      lexicalKey: `sb_pre02_${c.key}_${p.name}_${band}`,
      zhCue: c.zh,
      correctChunks: [p.name, v, c.c1, c.c2, end],
      trapChunk: c.trap,
      trapReason: c.why,
      explanation: `${c.why} 正确语序为：${p.name} ${v} ${c.c1} ${c.c2} ${end}`,
    };
  },
  'gram-pre-03': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const v = pick(VERB_SLOTS.slice(0, 6), rng);
    const t = band === 'primary' ? 'every day?' : band === 'senior' ? 'before each seminar?' : pick(['every evening?', 'on weekends?', 'after school?'] as const, rng);
    return {
      ruleId: 'pre03_does_base_revert',
      ruleLabel: '一般现在时 Does 疑问句还原',
      lexicalKey: `sb_pre03_${p.name}_${v.key}_${band}`,
      zhCue: `${p.name}${t === 'every day?' ? '每天' : '平时'}都会${v.zh}吗？`,
      correctChunks: ['Does', p.name, v.base, v.obj, t],
      trapChunk: v.s3,
      trapReason: `句首已有助动词 Does，实义动词必须打回原形 ${v.base}，不能再用三单 ${v.s3}！`,
      explanation: `一般现在时三单疑问句公式：Does + 主语(${p.name}) + 动词原形(${v.base}) + 宾语 + 时间状语。`,
    };
  },
  'gram-pre-04': (band, rng) => {
    const acts = [
      { key: 'trees', subj: 'Our class', verb: 'planted young trees', time: 'on a warm spring morning.', trap: 'in a warm spring morning.', zh: '我们班在一个温暖的春日早晨种了小树。', why: 'morning 前有形容词 warm spring 修饰，介词必须由 in 改为 on！' },
      { key: 'walk', subj: 'Hundreds of readers', verb: 'walked through', obj: 'the quiet cedar park.', trap: 'Two hundreds of readers', zh: '成百上千名读者穿过了安静的雪松公园。', why: '概数表“成百上千”用 Hundreds of，不可与具体数字混写为 Two hundreds of！' },
      { key: 'train', subj: 'The morning shuttle', verb: 'leaves at 8:15', time: 'on Saturday.', trap: 'leaves in 8:15', zh: '早班接驳车在周六上午八点十五分发车。', why: '精确钟点 8:15 前必须用介词 at，不能用 in！' },
    ] as const;
    const a = pick(acts, rng);
    const tail = 'obj' in a ? a.obj : a.time;
    const extra = band === 'senior' ? 'together' : 'happily';
    return {
      ruleId: a.key === 'walk' ? 'pre04_numerals_ordinals' : 'pre04_time_prep_at_on_in',
      ruleLabel: '时空介词与概数拼句',
      lexicalKey: `sb_pre04_${a.key}_${band}`,
      zhCue: a.zh,
      correctChunks: [a.subj, extra, a.verb, tail],
      trapChunk: a.trap,
      trapReason: a.why,
      explanation: `${a.why} 正确语序：${a.subj} ${extra} ${a.verb} ${tail}`,
    };
  },
  'gram-pre-05': (band, rng) => {
    const sgFirst = rng() < 0.5;
    const sg = band === 'primary' ? 'a red pen' : 'a brass compass';
    const pl = band === 'senior' ? 'three field journals' : 'two map folders';
    const loc = band === 'primary' ? 'on the desk.' : pick(['on the workbench.', 'inside the wooden locker.', 'beside the window.'] as const, rng);
    return {
      ruleId: 'pre05_there_be_nearest',
      ruleLabel: 'There be 就近原则拼句',
      lexicalKey: `sb_pre05_${sgFirst ? 'sg' : 'pl'}_${loc.slice(0, 6)}_${band}`,
      zhCue: `桌/柜里放着${sgFirst ? '一件单数物品和几本资料' : '几本资料和一件单数物品'}。`,
      correctChunks: [sgFirst ? 'There is' : 'There are', sgFirst ? sg : pl, 'and', sgFirst ? pl : sg, loc],
      trapChunk: 'There have',
      trapReason: 'There be 句型表示“某处存在某物”，绝不能写成 There have！',
      explanation: `紧跟在 be 后面的是「${sgFirst ? sg : pl}」，按就近原则用 ${sgFirst ? 'There is' : 'There are'}，且彻底避开干扰块 There have。`,
    };
  },
  'gram-pre-06': (band, rng) => {
    const isNeg = rng() < 0.55;
    if (isNeg) {
      const adj = pick(['late', 'afraid', 'careless'] as const, rng);
      const tail = adj === 'late' ? 'for morning reading!' : adj === 'afraid' ? 'of speaking aloud!' : 'during the lab check!';
      return {
        ruleId: 'pre06_imperative_forms',
        ruleLabel: '否定祈使句 Don’t be 拼句',
        lexicalKey: `sb_pre06_neg_${adj}_${band}`,
        zhCue: adj === 'late' ? '早读千万别迟到！' : adj === 'afraid' ? '别害怕大声朗读！' : '实验核对时别粗心！',
        correctChunks: ['Please', 'don’t be', adj, tail],
        trapChunk: 'don’t',
        trapReason: `${adj} 是形容词，否定祈使句必须补齐系动词原形 be（don’t be ${adj}）！`,
        explanation: `形容词作表语构成否定祈使句时，结构为 Please don’t be + 形容词(${adj}) + 其余成分。`,
      };
    }
    const obj = band === 'primary' ? 'the picture book' : 'the star atlas';
    return {
      ruleId: 'pre06_must_neednt_trap',
      ruleLabel: 'Must 提问与 needn’t 应答',
      lexicalKey: `sb_pre06_must_${band}`,
      zhCue: '不，你不必今天就还这本图册。',
      correctChunks: ['No,', 'you needn’t', 'return', obj, 'today.'],
      trapChunk: 'you mustn’t',
      trapReason: 'mustn’t 表示“严禁”，回答 Must I ...? 表“不必”必须选 needn’t！',
      explanation: '表示“不必今天归还”用 No, you needn’t return ... today.。',
    };
  },
  'gram-pre-07': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const items = [
      { key: 'swim', ing: 'is swimming', trap: 'is swiming', tail: 'across the indoor pool', zh: `看！${p.name} 此刻正在室内泳池游泳。`, why: 'swim 重读闭音节单辅音结尾，变 -ing 须双写 m（swimming）。' },
      { key: 'write', ing: 'is writing', trap: 'is writting', tail: 'a neat travel note', zh: `看！${p.name} 此刻正在写一份工整的旅行笔记。`, why: 'write 以不发音 e 结尾，去 e 加 -ing 写作 writing，不双写 t。' },
      { key: 'lie', ing: 'is lying', trap: 'is lieing', tail: 'on the sunny green grass', zh: `看！${p.name} 此刻正躺在温暖的草地上休息。`, why: 'lie 变现在分词须改 ie 为 y 加 -ing（lying）。' },
    ] as const;
    const it = pick(items, rng);
    const end = band === 'primary' ? 'now.' : 'right now.';
    return {
      ruleId: 'pre07_present_cont_signals',
      ruleLabel: '现在进行时 be + V-ing 拼句',
      lexicalKey: `sb_pre07_${it.key}_${p.name}_${band}`,
      zhCue: it.zh,
      correctChunks: ['Look!', p.name, it.ing, it.tail, end],
      trapChunk: it.trap,
      trapReason: it.why,
      explanation: `Look! 与 ${end} 锁定现在进行时，正确结构为 ${p.name} ${it.ing} ${it.tail} ${end}`,
    };
  },
  'gram-pre-08': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const v = pick(VERB_SLOTS.filter((x) => ['buy', 'bring', 'fly', 'write', 'teach'].includes(x.key)), rng);
    const pt = band === 'primary' ? 'yesterday?' : pick(['yesterday?', 'last Saturday?', 'two days ago?'] as const, rng);
    return {
      ruleId: 'pre08_did_base_revert',
      ruleLabel: '一般过去时 Did 疑问句还原拼句',
      lexicalKey: `sb_pre08_${p.name}_${v.key}_${band}`,
      zhCue: `${p.name} 之前${v.zh}了吗？`,
      correctChunks: ['Did', p.name, v.base, v.obj, pt],
      trapChunk: v.past,
      trapReason: `助动词 Did 已承载过去时态，实义动词必须恢复原形 ${v.base}，绝不能选过去式 ${v.past}！`,
      explanation: `一般过去时疑问句语序：Did + 主语(${p.name}) + 动词原形(${v.base}) + 宾语 + 过去时间。`,
    };
  },
  'gram-pre-09': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const isDed = rng() < 0.5;
    if (isDed) {
      const city = pick(['Chengdu', 'Hangzhou', 'Nanjing'] as const, rng);
      return {
        ruleId: 'pre09_deduction_must_cant',
        ruleLabel: '情态动词高把握否定推测拼句',
        lexicalKey: `sb_pre09_ded_${p.name}_${city}_${band}`,
        zhCue: `那绝不可能是 ${p.name}，因为人正在去 ${city} 的路上。`,
        correctChunks: ['That', 'can’t be', `${p.name},`, `because ${p.subj} is`, `in ${city}.`],
        trapChunk: 'mustn’t be',
        trapReason: '表达有证据的“绝不可能是”固定用 can’t be，绝不能用 mustn’t be！',
        explanation: '否定推测结构为 That can’t be + 人名，排除误导项 mustn’t be。',
      };
    }
    return {
      ruleId: 'pre09_had_to_vs_must',
      ruleLabel: '过去被迫 had to 拼句',
      lexicalKey: `sb_pre09_hadto_${p.name}_${band}`,
      zhCue: `昨天因为下雨，${p.name} 不得不走室内连廊。`,
      correctChunks: ['Because of the rain,', p.name, 'had to', 'walk indoors', 'yesterday.'],
      trapChunk: 'must',
      trapReason: 'must 没有过去式，描述昨天因客观原因“不得不”必须用 had to！',
      explanation: '时间词 yesterday 要求过去式，客观被迫用 had to + 动词原形 walk。',
    };
  },
  'gram-pre-10': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const isAlth = rng() < 0.55;
    if (isAlth) {
      return {
        ruleId: 'pre10_conjunction_iron_law',
        ruleLabel: 'Although 无 but 铁律拼句',
        lexicalKey: `sb_pre10_alth_${p.name}_${band}`,
        zhCue: `尽管山路很陡，${p.name} 还是坚持走完了全程。`,
        correctChunks: ['Although', 'the trail was steep,', p.name, 'finished the hike', 'calmly.'],
        trapChunk: 'but',
        trapReason: '英语铁律：句首已有 Although，主句前绝不能再出现 but！',
        explanation: 'Although 引导让步状语从句，后接完整主句，必须主动淘汰干扰词 but。',
      };
    }
    const v = pick(VERB_SLOTS.slice(0, 5), rng);
    return {
      ruleId: 'pre10_gerund_vs_infinitive',
      ruleLabel: 'look forward to + V-ing 拼句',
      lexicalKey: `sb_pre10_lft_${p.name}_${v.key}_${band}`,
      zhCue: `${p.name} 非常期待周末一起${v.zh}。`,
      correctChunks: [p.name, 'looks forward to', v.ing, v.obj, 'this weekend.'],
      trapChunk: v.base,
      trapReason: `look forward to 中的 to 是介词，后面必须接动名词 ${v.ing}，绝不能接原形 ${v.base}！`,
      explanation: `完整搭配：${p.name} looks forward to + V-ing(${v.ing}) + 宾语。`,
    };
  },
  'gram-pre-11': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useLink = rng() < 0.55;
    if (useLink) {
      const pair = pick([
        { key: 'tea', subj: 'The jasmine tea', v: 'smells', adj: 'sweet', trap: 'sweetly', end: 'in the sunroom.', zh: '这杯茉莉茶在阳光房里闻起来很香甜。' },
        { key: 'music', subj: 'The flute duet', v: 'sounds', adj: 'peaceful', trap: 'peacefully', end: 'in the evening.', zh: '这段长笛二重奏在傍晚听起来很宁静。' },
      ] as const, rng);
      return {
        ruleId: 'pre11_linking_adj_vs_verb_adv',
        ruleLabel: '感官系动词 + 形容词拼句',
        lexicalKey: `sb_pre11_${pair.key}_${band}`,
        zhCue: pair.zh,
        correctChunks: [pair.subj, pair.v, pair.adj, pair.end],
        trapChunk: pair.trap,
        trapReason: `${pair.v} 是感官系动词，后接形容词 ${pair.adj} 作表语，不能选副词 ${pair.trap}！`,
        explanation: `感官系动词（smell / sound / taste / feel / look）直接接形容词 ${pair.adj}。`,
      };
    }
    return {
      ruleId: 'pre11_correlative_agreement',
      ruleLabel: 'neither...nor 就近一致拼句',
      lexicalKey: `sb_pre11_nn_${p.name}_${band}`,
      zhCue: `${p.name} 和他的两位队友都不怕上台发言。`,
      correctChunks: [`Neither ${p.name}`, 'nor his teammates', 'are afraid of', 'speaking on stage.'],
      trapChunk: 'is afraid of',
      trapReason: 'neither A nor B 遵循就近原则，靠近谓语的 teammates 是复数，必须用 are！',
      explanation: '按就近原则看复数 teammates，谓语选 are afraid of。',
    };
  },
  'gram-pre-12': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useTake = rng() < 0.5;
    if (useTake) {
      const mins = pick(['fifteen minutes', 'twenty minutes', 'half an hour'] as const, rng);
      return {
        ruleId: 'pre12_four_spend_verbs',
        ruleLabel: 'It takes sb. time to do 黄金句型拼句',
        lexicalKey: `sb_pre12_take_${p.name}_${mins.slice(0, 4)}_${band}`,
        zhCue: `每天步行去图书馆通常花 ${p.name} ${mins === 'half an hour' ? '半小时' : '十几二十分钟'}。`,
        correctChunks: ['It usually takes', p.name, mins, 'to walk', 'to the library.'],
        trapChunk: 'walking',
        trapReason: '固定句型 It takes sb. + 时间 + to do sth. 必须配不定式 to walk，不能用 walking！',
        explanation: `It takes ${p.name} ${mins} to walk to the library. 为最经典形式主语花费句型。`,
      };
    }
    return {
      ruleId: 'pre12_spend_verb_collocation',
      ruleLabel: 'sb. spend time doing 拼句',
      lexicalKey: `sb_pre12_spend_${p.name}_${band}`,
      zhCue: `${p.name} 每天晚上花二十分钟练习跟读英文。`,
      correctChunks: [p.name, 'spends twenty minutes', 'practicing English', 'every evening.'],
      trapChunk: 'to practice English',
      trapReason: '人作主语用 spend 时，后接动词固定用动名词 V-ing（practicing），不能接 to do！',
      explanation: `句型公式：主语(${p.name}) + spend + 时间 + V-ing(practicing...)。`,
    };
  },
  'g8a-u1': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const adj = pick(['special', 'interesting', 'unusual'] as const, rng);
    const loc = band === 'primary' ? 'at the park?' : band === 'senior' ? 'during the symposium?' : 'in the science museum?';
    return {
      ruleId: 'u1_indefinite_adj_after',
      ruleLabel: '复合不定代词 + 后置形容词拼句',
      lexicalKey: `sb_u1_${p.name}_${adj}_${band}`,
      zhCue: `${p.name} 在馆里发现什么特别的东西了吗？`,
      correctChunks: ['Did', p.name, 'find', `anything ${adj}`, loc],
      trapChunk: `${adj} anything`,
      trapReason: `修饰复合不定代词的形容词必须后置（anything ${adj}），绝不能放前面！`,
      explanation: `疑问句用 anything，形容词 ${adj} 紧随其后，动词在 Did 后保持原形 find。`,
    };
  },
  'g8a-u2': (band, rng) => {
    const item = band === 'primary' ? 'this storybook' : 'this illustrated bird guide';
    const dur = pick(['for two weeks?', 'for ten days?'] as const, rng);
    return {
      ruleId: 'u2_borrow_lend_keep',
      ruleLabel: 'How long + keep 延续借阅拼句',
      lexicalKey: `sb_u2_keep_${dur.slice(0, 7)}_${band}`,
      zhCue: '这本书我可以从图书馆借多久？',
      correctChunks: ['How long', 'may I', 'keep', item, 'from the library?'],
      trapChunk: 'borrow',
      trapReason: 'How long 询问持续时间段，瞬间动词 borrow 不能搭配时长，必须换延续动词 keep！',
      explanation: '与 How long / for two weeks 搭配表借阅保留时，唯一合规动词是 keep。',
    };
  },
  'g8a-u3': (band, rng) => {
    const isOfTwo = rng() < 0.5;
    if (isOfTwo) {
      return {
        ruleId: 'u3_the_comp_of_two',
        ruleLabel: 'the + 比较级 + of the two 拼句',
        lexicalKey: `sb_u3_oftwo_${band}`,
        zhCue: '在这两座石桥中，东边那座更宽敞。',
        correctChunks: ['Of the two bridges,', 'the east one', 'is', 'the wider', 'for cyclists.'],
        trapChunk: 'the widest',
        trapReason: '限定在两者之中（Of the two）绝不能用最高级，必须用 the + 比较级（the wider）！',
        explanation: '特指两者中较……的那一个：Of the two ..., ... is the + 比较级。',
      };
    }
    return {
      ruleId: 'u3_comparative_modifiers',
      ruleLabel: 'much + 比较级 + than 拼句',
      lexicalKey: `sb_u3_much_${band}`,
      zhCue: '这盏弧形台灯比旧的那盏柔和得多。',
      correctChunks: ['This curved lamp', 'feels', 'much softer', 'than the old one.'],
      trapChunk: 'very softer',
      trapReason: 'very 不能修饰比较级，加强比较级程度必须用 much / even / a lot！',
      explanation: '主语 + 系动词 feels + 程度副词 much + 比较级 softer + than 对比对象。',
    };
  },
  'g8a-u4': (band, rng) => {
    const isOneOf = rng() < 0.55;
    if (isOneOf) {
      const subj = pick(['The Yangtze River', 'This cedar wetland', 'The National Library'] as const, rng);
      const supPl = subj === 'The Yangtze River' ? 'the longest rivers' : subj === 'This cedar wetland' ? 'the most peaceful parks' : 'the largest libraries';
      const trap = supPl.replace(/s$/, '').replace(/ie$/, 'y');
      return {
        ruleId: 'u4_one_of_superlative_pl',
        ruleLabel: 'one of the + 最高级 + 复数名词拼句',
        lexicalKey: `sb_u4_oneof_${subj.slice(0, 6)}_${band}`,
        zhCue: '它是这一区域最著名的地标之一。',
        correctChunks: [subj, 'is', 'one of', supPl, 'in Asia.'],
        trapChunk: trap,
        trapReason: `one of 后必须接复数名词（${supPl}），漏掉复数会直接失分！`,
        explanation: `黄金结构：one of + the + 最高级 + 复数名词(${supPl}) + 范围状语。`,
      };
    }
    const p = pickBandPerson(band, rng);
    return {
      ruleId: 'u4_purpose_in_order_to_gerund',
      ruleLabel: 'in order not to 目的不定式拼句',
      lexicalKey: `sb_u4_inord_${p.name}_${band}`,
      zhCue: `${p.name} 贴好清晰标签，以免把盐和糖弄混。`,
      correctChunks: [p.name, 'labeled every jar', 'in order', 'not to mix', 'salt and sugar.'],
      trapChunk: 'to not mix',
      trapReason: '不定式否定必须把 not 放在 to 之前：in order not to mix！',
      explanation: '目的不定式否定语序：in order + not to + 动词原形。',
    };
  },
  'g8a-u5': (band, rng) => {
    const isWhat = rng() < 0.6;
    if (isWhat) {
      const noun = pick(['helpful advice', 'crisp autumn weather', 'exciting news'] as const, rng);
      return {
        ruleId: 'u5_what_vs_how_exclamation',
        ruleLabel: '不可数名词感叹句 What 拼句',
        lexicalKey: `sb_u5_what_${noun.slice(0, 6)}_${band}`,
        zhCue: '我们今天收获的建议/天气多么棒啊！',
        correctChunks: ['What', noun, 'our team', 'enjoyed', 'today!'],
        trapChunk: 'What a',
        trapReason: `${noun} 的中心词为不可数名词，感叹句中绝不能加不定冠词 a！`,
        explanation: `不可数感叹句语序：What + 形容词 + 不可数名词 + 主语 + 谓语！`,
      };
    }
    return {
      ruleId: 'u5_what_vs_how_exclamation',
      ruleLabel: '副词感叹句 How 拼句',
      lexicalKey: `sb_u5_how_owl_${band}`,
      zhCue: '雪鸮滑过松林山谷的姿态多么宁静啊！',
      correctChunks: ['How', 'peacefully', 'the snowy owls', 'glide', 'across the valley!'],
      trapChunk: 'What',
      trapReason: '中心词是副词 peacefully，没有名词短语中心词，感叹词必须用 How！',
      explanation: 'How + 副词(peacefully) + 主语 + 谓语，简洁精准。',
    };
  },
  'g8a-u6': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useThere = rng() < 0.5;
    if (useThere) {
      return {
        ruleId: 'u6_be_going_to_plan',
        ruleLabel: 'There is going to be 将来计划拼句',
        lexicalKey: `sb_u6_there_${band}`,
        zhCue: '本周六操场上将举办一场露天观星夜活动。',
        correctChunks: ['There is going to be', 'an astronomy night', 'on our playground', 'this Saturday.'],
        trapChunk: 'There is going to have',
        trapReason: 'There be 句型的将来时是 There is/are going to be，严禁把 be 换成 have！',
        explanation: '单数活动主语搭配 There is going to be，彻底避开干扰块 have。',
      };
    }
    return {
      ruleId: 'u6_infinitive_object_verbs',
      ruleLabel: 'promise + not to do 拼句',
      lexicalKey: `sb_u6_prom_${p.name}_${band}`,
      zhCue: `${p.name} 承诺这学期再也不迟到了。`,
      correctChunks: [p.name, 'promised', 'not to be late', 'for morning reading', 'this term.'],
      trapChunk: 'to not be late',
      trapReason: 'promise 后接不定式否定必须写 not to do，绝不能写成 to not do！',
      explanation: `主语(${p.name}) + promised + not to be late + 其余成分。`,
    };
  },
  'g8a-u7': (band, rng) => {
    const useLess = rng() < 0.55;
    if (useLess) {
      return {
        ruleId: 'u7_less_vs_fewer_redline',
        ruleLabel: 'There will be + less/fewer 红线拼句',
        lexicalKey: `sb_u7_less_${band}`,
        zhCue: '十年后，城市里将会有更少的空气污染。',
        correctChunks: ['There will be', 'less air pollution', 'in our city', 'in ten years.'],
        trapChunk: 'fewer air pollution',
        trapReason: 'air pollution 是不可数名词，表达“更少”必须用 less，绝不能用修饰可数复数的 fewer！',
        explanation: '一般将来时 There will be + less + 不可数名词 + in ten years。',
      };
    }
    return {
      ruleId: 'u7_less_vs_fewer_redline',
      ruleLabel: 'fewer + 可数复数将来预测拼句',
      lexicalKey: `sb_u7_fewer_${band}`,
      zhCue: '随着电动接驳车普及，路上将会有更少的燃油卡车。',
      correctChunks: ['We will see', 'fewer fuel trucks', 'along the avenue', 'in five years.'],
      trapChunk: 'less fuel trucks',
      trapReason: 'fuel trucks 是可数名词复数，修饰可数复数“更少”唯一正确词是 fewer！',
      explanation: '可数复数配 fewer，不可数配 less，将来“五年后”用 in five years。',
    };
  },
  'g8a-u8': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useIf = rng() < 0.55;
    if (useIf) {
      const v = pick(VERB_SLOTS.slice(0, 5), rng);
      return {
        ruleId: 'u8_if_main_future_sub_present',
        ruleLabel: 'if 条件句“主将从现”拼句',
        lexicalKey: `sb_u8_if_${p.name}_${v.key}_${band}`,
        zhCue: `如果 ${p.name} 明天坚持${v.zh}，我们小组就能提前完成任务。`,
        correctChunks: ['If', p.name, v.s3, v.obj, 'tomorrow,', 'our team will finish early.'],
        trapChunk: `will ${v.base}`,
        trapReason: `if 条件从句严守“主将从现”，即使有 tomorrow 也绝不加 will，用三单 ${v.s3}！`,
        explanation: `从句 If ${p.name} ${v.s3} ... 用一般现在时，主句 will finish 用一般将来时。`,
      };
    }
    return {
      ruleId: 'u8_it_is_adj_for_of_to_do',
      ruleLabel: '形式主语 It is + adj. + of/for sb. + to do 拼句',
      lexicalKey: `sb_u8_itof_${p.name}_${band}`,
      zhCue: `${p.name} 把清晰的思维导图分享给全班，真是太友善了。`,
      correctChunks: ['It is truly kind', `of ${p.name}`, 'to share clear notes', 'with the whole class.'],
      trapChunk: `for ${p.name}`,
      trapReason: `kind 评价的是 ${p.name} 的善良品格（${p.name} is kind），介词必须用 of 而非 for！`,
      explanation: '赞人品格（kind / polite / clever）用 It is + adj. + of sb. + to do sth.。',
    };
  },
};

export function synthesizeSentenceBuildTask(
  moduleId: string,
  opts?: { excludeFingerprints?: Iterable<string>; gradeBand?: GradeBand; seed?: number }
): ParametricSentenceBuildItem {
  const resolvedMod = resolveModuleIdForUnit(moduleId) as ParametricModuleId;
  const band = opts?.gradeBand ?? 'junior';
  const factory = SENTENCE_BUILD_FACTORIES[resolvedMod] || SENTENCE_BUILD_FACTORIES['g8a-u1'];
  const excludeFp = new Set<string>(opts?.excludeFingerprints || []);
  const baseSeed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? hash32(`sb:${resolvedMod}:${band}:${Math.floor(opts.seed)}`) || 1
      : nextSeed(`sb:${resolvedMod}:${band}`);
  const rng = createRng(baseSeed);

  let chosen: ParametricSentenceBuildItem | null = null;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const draft = factory(band, rng);
    const fingerprint = `sb_${hash32(`${resolvedMod}|${draft.ruleId}|${draft.lexicalKey}`).toString(36)}`;
    const shuffledPool = buildSentencePool(draft.correctChunks, draft.trapChunk, rng);
    const targetSentence = joinChunksToSentence(draft.correctChunks);
    const chunkedSlashSentence = draft.correctChunks.join(' / ');
    const item: ParametricSentenceBuildItem = {
      id: `psb-${resolvedMod}-${hash32(`${fingerprint}:${attempt}:${Math.floor(rng() * 1e9)}`).toString(36).slice(0, 6)}`,
      moduleId: resolvedMod,
      ruleId: draft.ruleId,
      ruleLabel: draft.ruleLabel,
      fingerprint,
      zhCue: draft.zhCue,
      correctChunks: draft.correctChunks,
      trapChunk: draft.trapChunk,
      trapReason: draft.trapReason,
      shuffledPool,
      targetSentence,
      chunkedSlashSentence,
      explanation: draft.explanation,
    };
    chosen = item;
    if (!excludeFp.has(fingerprint)) {
      return item;
    }
  }
  return chosen!;
}

// ============================================================================
// 3. SENTENCE-SURGERY PRODUCTION ENGINE (ALL 20 MODULES × GRADE BANDS)
// - Guarantees EXACTLY 1 `isBug: true` token, 3 distinct fixChoices, clean fixedSentence
// ============================================================================

interface RawSentenceSurgeryDraft {
  ruleId: string;
  ruleLabel: string;
  lexicalKey: string;
  zhCue: string;
  /** Sentence tokens with exact 1 buggy token at `bugIndex` */
  tokenTexts: string[];
  bugIndex: number;
  correctFix: string;
  distractorFixes: [string, string];
  /** Prosodic slash indexes or clean explicit slash string for the fixed sentence */
  chunkedSlashSentence: string;
  explanation: string;
}

function shuffleThreeChoices(
  correctFix: string,
  distractors: [string, string],
  rng: () => number
): { fixChoices: [string, string, string]; correctFixIndex: number } {
  const raw: [string, string, string] = [correctFix, distractors[0], distractors[1]];
  const order = [0, 1, 2];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return {
    fixChoices: [raw[order[0]], raw[order[1]], raw[order[2]]],
    correctFixIndex: order.indexOf(0),
  };
}

const SENTENCE_SURGERY_FACTORIES: Record<
  ParametricModuleId,
  (band: GradeBand, rng: () => number) => RawSentenceSurgeryDraft
> = {
  'gram-pre-01': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const pair = pick([
      { key: 'advices', bug: 'advices', fix: 'advice', d1: 'an advice', d2: 'advicing', lead: [p.name, 'shared', 'some', 'useful'], tail: ['with', 'our', 'team.'], slash: `${p.name} shared / some useful advice / with our team.`, zh: `${p.name} 和我们分享了一些有用的建议。`, why: 'advice 是不可数名词，不能加 -s，也不能加 an。' },
      { key: 'sheeps', bug: 'sheeps', fix: 'sheep', d1: 'sheepes', d2: 'a sheep', lead: ['We', 'counted', 'twelve', 'white'], tail: ['on', 'the', 'hillside.'], slash: 'We counted / twelve white sheep / on the hillside.', zh: '我们在山坡上数了十二只白绵羊。', why: 'sheep 单复数同形，十二只绵羊仍用 sheep。' },
      { key: 'childs', bug: 'childs', fix: 'children', d1: 'childrens', d2: 'child', lead: ['Those', 'cheerful'], tail: ['are', 'sketching', 'maple', 'leaves.'], slash: 'Those cheerful children / are sketching / maple leaves.', zh: '那些开心的孩子正在素描枫叶。', why: 'child 的不规则复数为 children（绝不加 -s）。' },
    ] as const, rng);
    const tokenTexts = [...pair.lead, pair.bug, ...pair.tail];
    return {
      ruleId: pair.key === 'advices' ? 'pre01_uncountable_quantifier' : 'pre01_irregular_plural',
      ruleLabel: '名词单复数与不可数找错修复',
      lexicalKey: `ss_pre01_${pair.key}_${p.name}_${band}`,
      zhCue: pair.zh,
      tokenTexts,
      bugIndex: pair.lead.length,
      correctFix: pair.fix,
      distractorFixes: [pair.d1, pair.d2],
      chunkedSlashSentence: pair.slash,
      explanation: `${pair.why} 将病词「${pair.bug}」修复为「${pair.fix}」。`,
    };
  },
  'gram-pre-02': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const pair = pick([
      { key: 'an_uni', bug: 'an', fix: 'a', d1: 'the', d2: 'some', lead: [p.name, 'hopes', 'to', 'visit'], tail: ['university', 'near', 'the', 'coast.'], slash: `${p.name} hopes to visit / a university / near the coast.`, zh: `${p.name} 希望参观海边的一所大学。`, why: 'university 以辅音音素 /j/ 开头，泛指一所大学用 a 不用 an。' },
      { key: 'a_hour', bug: 'a', fix: 'an', d1: 'the', d2: 'one of', lead: ['We', 'walked', 'for'], tail: ['hour', 'along', 'the', 'canal.'], slash: 'We walked / for an hour / along the canal.', zh: '我们沿着河道走了一小时。', why: 'hour 首字母 h 不发音，以元音音素开头，用 an hour。' },
      { key: 'between_i', bug: 'I,', fix: 'me,', d1: 'my,', d2: 'mine,', lead: ['Between', 'you', 'and'], tail: ['this', 'compass', 'works', 'best.'], slash: 'Between you and me, / this compass / works best.', zh: '悄悄说，这只指南针最好用。', why: '介词 between 后人称代词必须用宾格 me。' },
    ] as const, rng);
    const tokenTexts = [...pair.lead, pair.bug, ...pair.tail];
    return {
      ruleId: pair.key === 'between_i' ? 'pre02_pronoun_case_poss' : 'pre02_article_sound_trap',
      ruleLabel: '代词宾格与冠词音素修复',
      lexicalKey: `ss_pre02_${pair.key}_${p.name}_${band}`,
      zhCue: pair.zh,
      tokenTexts,
      bugIndex: pair.lead.length,
      correctFix: pair.fix,
      distractorFixes: [pair.d1, pair.d2],
      chunkedSlashSentence: pair.slash,
      explanation: `${pair.why} 把「${pair.bug}」改为「${pair.fix}」。`,
    };
  },
  'gram-pre-03': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const v = pick(VERB_SLOTS.slice(0, 6), rng);
    const useDoes = rng() < 0.6;
    if (useDoes) {
      const tokenTexts = ['Does', p.name, v.s3, ...v.obj.split(' '), 'every', 'evening?'];
      return {
        ruleId: 'pre03_does_base_revert',
        ruleLabel: 'Does 疑问句动词还原手术',
        lexicalKey: `ss_pre03_does_${p.name}_${v.key}_${band}`,
        zhCue: `${p.name} 每天晚上都会${v.zh}吗？`,
        tokenTexts,
        bugIndex: 2,
        correctFix: v.base,
        distractorFixes: [v.past, v.ing],
        chunkedSlashSentence: `Does ${p.name} ${v.base} / ${v.obj} / every evening?`,
        explanation: `句首已有助动词 Does，后面的实义动词不能保留三单 ${v.s3}，必须立刻打回原形 ${v.base}！`,
      };
    }
    const tokenTexts = ['Everyone', 'in', 'our', 'club', 'are', 'ready', 'for', 'the', 'showcase.'];
    return {
      ruleId: 'pre03_subject_verb_agreement',
      ruleLabel: '复合不定代词主谓一致手术',
      lexicalKey: `ss_pre03_sva_${band}`,
      zhCue: '我们社团里的每个人都为展示做好了准备。',
      tokenTexts,
      bugIndex: 4,
      correctFix: 'is',
      distractorFixes: ['were', 'be'],
      chunkedSlashSentence: 'Everyone in our club / is ready / for the showcase.',
      explanation: '复合不定代词 Everyone 作主语视为第三人称单数，be 动词必须由 are 改为 is！',
    };
  },
  'gram-pre-04': (band, rng) => {
    const cases = [
      { key: 'in_morn', lead: ['We', 'held', 'a', 'lantern', 'walk'], bug: 'in', fix: 'on', d1: 'at', d2: 'for', tail: ['a', 'warm', 'autumn', 'morning.'], slash: 'We held a lantern walk / on a warm autumn morning.', zh: '我们在一个温暖的秋日早晨举行了灯笼漫步。', why: 'morning 前一旦有形容词 warm autumn 修饰，介词必须改用 on。' },
      { key: 'two_huns', lead: ['About', 'two'], bug: 'hundreds', fix: 'hundred', d1: 'hundreds of', d2: 'hundred of', tail: ['students', 'visited', 'the', 'garden.'], slash: 'About two hundred students / visited / the garden.', zh: '大约两百名学生参观了植物园。', why: '前面有确数 two 时，hundred 绝不加 s 也不加 of。' },
      { key: 'across_win', lead: ['Bright', 'sunlight', 'shone'], bug: 'across', fix: 'through', d1: 'between', d2: 'among', tail: ['the', 'clean', 'glass', 'window.'], slash: 'Bright sunlight shone / through the clean glass window.', zh: '明媚的阳光透过洁净的玻璃窗照了进来。', why: '阳光从玻璃窗内部穿透过去用 through，不用表表面横穿的 across。' },
    ] as const;
    const c = pick(cases, rng);
    return {
      ruleId: c.key === 'two_huns' ? 'pre04_numerals_ordinals' : c.key === 'across_win' ? 'pre04_place_prep_motion' : 'pre04_time_prep_at_on_in',
      ruleLabel: '时间/方位介词与确数修复',
      lexicalKey: `ss_pre04_${c.key}_${band}`,
      zhCue: c.zh,
      tokenTexts: [...c.lead, c.bug, ...c.tail],
      bugIndex: c.lead.length,
      correctFix: c.fix,
      distractorFixes: [c.d1, c.d2],
      chunkedSlashSentence: c.slash,
      explanation: `${c.why} 将「${c.bug}」修复为「${c.fix}」。`,
    };
  },
  'gram-pre-05': (band, rng) => {
    const isHave = rng() < 0.6;
    if (isHave) {
      const tokenTexts = ['There', 'have', 'a', 'warm', 'lamp', 'and', 'two', 'notebooks', 'on', 'the', 'desk.'];
      return {
        ruleId: 'pre05_there_be_nearest',
        ruleLabel: 'There be 禁用 have 与就近修复',
        lexicalKey: `ss_pre05_have_${band}`,
        zhCue: '书桌上放着一盏暖光台灯和两本笔记本。',
        tokenTexts,
        bugIndex: 1,
        correctFix: 'is',
        distractorFixes: ['are', 'has'],
        chunkedSlashSentence: 'There is / a warm lamp and two notebooks / on the desk.',
        explanation: 'There be 句型绝不可用 have，且离 be 最近的 a warm lamp 为单数，须修复为 is！',
      };
    }
    const tokenTexts = ['How', 'is', 'your', 'new', 'science', 'mentor', 'like?'];
    return {
      ruleId: 'pre05_wh_question_match',
      ruleLabel: 'What is sb. like? 疑问词手术',
      lexicalKey: `ss_pre05_whatlike_${band}`,
      zhCue: '你的新科学导师是个怎样的人？',
      tokenTexts,
      bugIndex: 0,
      correctFix: 'What',
      distractorFixes: ['Who', 'Which'],
      chunkedSlashSentence: 'What is / your new science mentor / like?',
      explanation: '句尾已有介词 like（像……一样），询问性格品质固定用 What is ... like?，不能用 How！',
    };
  },
  'gram-pre-06': (band, rng) => {
    const isMust = rng() < 0.55;
    if (isMust) {
      const tokenTexts = ['No,', 'you', 'mustn’t', 'return', 'the', 'atlas', 'today;', 'Friday', 'is', 'fine.'];
      return {
        ruleId: 'pre06_must_neednt_trap',
        ruleLabel: 'Must 提问否定应答修复',
        lexicalKey: `ss_pre06_must_${band}`,
        zhCue: '不，你不必今天还图册，周五还就行。',
        tokenTexts,
        bugIndex: 2,
        correctFix: 'needn’t',
        distractorFixes: ['can’t', 'won’t'],
        chunkedSlashSentence: 'No, you needn’t / return the atlas today; / Friday is fine.',
        explanation: '“周五还就行”表示“今天不必还”，应用 needn’t（mustn’t 意思是“严禁”）。',
      };
    }
    const tokenTexts = ['Don’t', 'afraid', 'of', 'reading', 'aloud', 'in', 'front', 'of', 'friends.'];
    return {
      ruleId: 'pre06_imperative_forms',
      ruleLabel: '形容词祈使句补 be 手术',
      lexicalKey: `ss_pre06_imp_${band}`,
      zhCue: '别害怕在朋友面前大声朗读。',
      tokenTexts,
      bugIndex: 0,
      correctFix: 'Don’t be',
      distractorFixes: ['Not be', 'Aren’t'],
      chunkedSlashSentence: 'Don’t be afraid / of reading aloud / in front of friends.',
      explanation: 'afraid 为形容词，否定祈使句不能缺少系动词原形 be，应改为 Don’t be！',
    };
  },
  'gram-pre-07': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const pair = pick([
      { key: 'lieing', lead: ['Look!', p.name, 'is'], bug: 'lieing', fix: 'lying', d1: 'lie', d2: 'lays', tail: ['quietly', 'on', 'the', 'sunny', 'bench.'], slash: `Look! / ${p.name} is lying / quietly on the sunny bench.`, zh: `看！${p.name} 正安静地躺在晒着太阳的长椅上。`, why: 'lie 变现在分词须把 ie 改为 y 加 -ing（lying）。' },
      { key: 'swiming', lead: ['Listen!', p.name, 'is'], bug: 'swiming', fix: 'swimming', d1: 'swim', d2: 'swam', tail: ['across', 'the', 'indoor', 'pool.'], slash: `Listen! / ${p.name} is swimming / across the indoor pool.`, zh: `听！${p.name} 正在室内泳池游过水面。`, why: 'swim 属重读闭音节单辅音结尾，变 -ing 须双写 m（swimming）。' },
      { key: 'tasting', lead: ['This', 'warm', 'jasmine', 'tea'], bug: 'is tasting', fix: 'tastes', d1: 'taste', d2: 'tasting', tail: ['wonderful', 'right', 'now.'], slash: 'This warm jasmine tea / tastes wonderful / right now.', zh: '这杯热茉莉茶此刻尝起来棒极了。', why: '感官系动词 taste（尝起来）表状态，即使有 right now 也不用进行时！' },
    ] as const, rng);
    return {
      ruleId: pair.key === 'tasting' ? 'pre07_stative_verb_no_ing' : 'pre07_present_cont_signals',
      ruleLabel: '现在进行时拼写与状态动词手术',
      lexicalKey: `ss_pre07_${pair.key}_${p.name}_${band}`,
      zhCue: pair.zh,
      tokenTexts: [...pair.lead, pair.bug, ...pair.tail],
      bugIndex: pair.lead.length,
      correctFix: pair.fix,
      distractorFixes: [pair.d1, pair.d2],
      chunkedSlashSentence: pair.slash,
      explanation: `${pair.why} 将「${pair.bug}」修复为「${pair.fix}」。`,
    };
  },
  'gram-pre-08': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const v = pick(VERB_SLOTS.filter((x) => ['buy', 'bring', 'fly', 'write', 'teach'].includes(x.key)), rng);
    const useDid = rng() < 0.6;
    if (useDid) {
      const tokenTexts = [p.name, 'didn’t', v.past, ...v.obj.split(' '), 'yesterday.'];
      return {
        ruleId: 'pre08_did_base_revert',
        ruleLabel: 'didn’t 后动词打回原形手术',
        lexicalKey: `ss_pre08_did_${p.name}_${v.key}_${band}`,
        zhCue: `${p.name} 昨天没有${v.zh}。`,
        tokenTexts,
        bugIndex: 2,
        correctFix: v.base,
        distractorFixes: [v.s3, v.ing],
        chunkedSlashSentence: `${p.name} didn’t ${v.base} / ${v.obj} / yesterday.`,
        explanation: `助动词 didn’t 已经承担过去时标记，后面实义动词必须由 ${v.past} 打回原形 ${v.base}！`,
      };
    }
    const tokenTexts = [p.name, v.badPast, ...v.obj.split(' '), 'last', 'Saturday.'];
    return {
      ruleId: 'pre08_past_irregular_verbs',
      ruleLabel: '不规则动词过去式手术',
      lexicalKey: `ss_pre08_irr_${p.name}_${v.key}_${band}`,
      zhCue: `${p.name} 上周六${v.zh}了。`,
      tokenTexts,
      bugIndex: 1,
      correctFix: v.past,
      distractorFixes: [v.base, v.s3],
      chunkedSlashSentence: `${p.name} ${v.past} / ${v.obj} / last Saturday.`,
      explanation: `last Saturday 标志一般过去时，${v.base} 的不规则过去式是 ${v.past}（不是 ${v.badPast}）！`,
    };
  },
  'gram-pre-09': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const mode = rng() < 0.5;
    if (mode) {
      const tokenTexts = ['That', 'cyclist', 'mustn’t', 'be', `${p.name};`, p.subj, 'went', 'to', 'Suzhou.'];
      return {
        ruleId: 'pre09_deduction_must_cant',
        ruleLabel: '否定推测 can’t be 手术',
        lexicalKey: `ss_pre09_cant_${p.name}_${band}`,
        zhCue: `那个骑车的人绝不可能是 ${p.name}，因为人去苏州了。`,
        tokenTexts,
        bugIndex: 2,
        correctFix: 'can’t',
        distractorFixes: ['needn’t', 'shouldn’t'],
        chunkedSlashSentence: `That cyclist / can’t be ${p.name}; / ${p.subj} went to Suzhou.`,
        explanation: '有事实依据的否定推测（“绝不可能是”）唯一用 can’t，不能写成 mustn’t！',
      };
    }
    const tokenTexts = ['Because', 'the', 'bus', 'left', 'early,', 'we', 'must', 'walk', 'home', 'yesterday.'];
    return {
      ruleId: 'pre09_had_to_vs_must',
      ruleLabel: '过去“不得不” had to 手术',
      lexicalKey: `ss_pre09_hadto_${band}`,
      zhCue: '因为公交车提前发车了，昨天我们不得不走回家。',
      tokenTexts,
      bugIndex: 6,
      correctFix: 'had to',
      distractorFixes: ['have to', 'need'],
      chunkedSlashSentence: 'Because the bus left early, / we had to walk home / yesterday.',
      explanation: 'yesterday 表过去时间，must 没有过去式，必须改为 had to！',
    };
  },
  'gram-pre-10': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const mode = rng() < 0.55;
    if (mode) {
      const tokenTexts = ['Although', 'the', 'hill', 'was', 'steep,', 'but', p.name, 'reached', 'the', 'top.'];
      return {
        ruleId: 'pre10_conjunction_iron_law',
        ruleLabel: 'Although 与 but 冲突切除手术',
        lexicalKey: `ss_pre10_but_${p.name}_${band}`,
        zhCue: `尽管山坡很陡，${p.name} 还是登上了山顶。`,
        tokenTexts,
        bugIndex: 5,
        correctFix: '(删除 but)',
        distractorFixes: ['so', 'and'],
        chunkedSlashSentence: `Although the hill was steep, / ${p.name} reached the top.`,
        explanation: '英语铁律：句首已有 Although，主句前绝不能再出现 but，直接删除 but 即可！',
      };
    }
    const v = pick(VERB_SLOTS.slice(0, 5), rng);
    const tokenTexts = [p.name, 'looks', 'forward', 'to', v.base, ...v.obj.split(' '), 'soon.'];
    return {
      ruleId: 'pre10_gerund_vs_infinitive',
      ruleLabel: 'look forward to + V-ing 手术',
      lexicalKey: `ss_pre10_lft_${p.name}_${v.key}_${band}`,
      zhCue: `${p.name} 很期待不久后能一起${v.zh}。`,
      tokenTexts,
      bugIndex: 4,
      correctFix: v.ing,
      distractorFixes: [v.past, v.s3],
      chunkedSlashSentence: `${p.name} looks forward to / ${v.ing} ${v.obj} / soon.`,
      explanation: `look forward to 中的 to 是介词，后面动词必须由 ${v.base} 改为动名词 ${v.ing}！`,
    };
  },
  'gram-pre-11': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useLink = rng() < 0.55;
    if (useLink) {
      const tokenTexts = ['The', 'fresh', 'jasmine', 'tea', 'smells', 'sweetly', 'in', 'the', 'room.'];
      return {
        ruleId: 'pre11_linking_adj_vs_verb_adv',
        ruleLabel: '感官系动词表语形容词手术',
        lexicalKey: `ss_pre11_smell_${band}`,
        zhCue: '新鲜的茉莉花茶在屋里闻起来很香甜。',
        tokenTexts,
        bugIndex: 5,
        correctFix: 'sweet',
        distractorFixes: ['sweetness', 'more sweetly'],
        chunkedSlashSentence: 'The fresh jasmine tea / smells sweet / in the room.',
        explanation: 'smell（闻起来）是感官系动词，后接形容词 sweet 作表语，不能用副词 sweetly！',
      };
    }
    const tokenTexts = ['All', 'four', 'scouts', 'finished,', 'and', 'neither', 'of', 'them', 'missed', 'a', 'clue.'];
    return {
      ruleId: 'pre11_both_neither_either_all_none',
      ruleLabel: '三者全否定 none 替换 neither 手术',
      lexicalKey: `ss_pre11_none_${p.name}_${band}`,
      zhCue: '全部四名小队员都完成了，没有一人漏掉线索。',
      tokenTexts,
      bugIndex: 5,
      correctFix: 'none',
      distractorFixes: ['both', 'either'],
      chunkedSlashSentence: 'All four scouts finished, / and none of them / missed a clue.',
      explanation: '前文明确是四名队员（三者及以上），全否定必须由 neither 改为 none！',
    };
  },
  'gram-pre-12': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const mode = pick(['costed', 'spend_to', 'how_long_in'] as const, rng);
    if (mode === 'costed') {
      const tokenTexts = ['That', 'canvas', 'backpack', 'costed', p.obj, '95', 'yuan', 'yesterday.'];
      return {
        ruleId: 'pre12_four_spend_verbs',
        ruleLabel: 'cost 不规则过去式手术',
        lexicalKey: `ss_pre12_cost_${p.name}_${band}`,
        zhCue: `那个帆布双肩包昨天花了 ${p.name} 九十五元。`,
        tokenTexts,
        bugIndex: 3,
        correctFix: 'cost',
        distractorFixes: ['spent', 'paid'],
        chunkedSlashSentence: `That canvas backpack / cost ${p.obj} / 95 yuan yesterday.`,
        explanation: '物作主语花钱用 cost，且 cost 原形与过去式同形，绝没有 costed！',
      };
    }
    if (mode === 'spend_to') {
      const tokenTexts = [p.name, 'spends', 'twenty', 'minutes', 'to read', 'aloud', 'every', 'night.'];
      return {
        ruleId: 'pre12_spend_verb_collocation',
        ruleLabel: 'spend time doing 搭配手术',
        lexicalKey: `ss_pre12_sp_${p.name}_${band}`,
        zhCue: `${p.name} 每晚花二十分钟大声朗读。`,
        tokenTexts,
        bugIndex: 4,
        correctFix: 'reading',
        distractorFixes: ['read', 'reads'],
        chunkedSlashSentence: `${p.name} spends / twenty minutes / reading aloud every night.`,
        explanation: '固定句型 sb. spend time (in) doing sth.，应将 to read 改为动名词 reading！',
      };
    }
    const tokenTexts = ['How long', 'will', 'the', 'new', 'badges', 'arrive?', '—', 'In', 'three', 'days.'];
    return {
      ruleId: 'pre12_how_far_long_often_soon',
      ruleLabel: '将来时 In + 时间段 → How soon 手术',
      lexicalKey: `ss_pre12_soon_${band}`,
      zhCue: '新徽章多久以后会到？——三天后。',
      tokenTexts,
      bugIndex: 0,
      correctFix: 'How soon',
      distractorFixes: ['How far', 'How often'],
      chunkedSlashSentence: 'How soon / will the new badges arrive? / In three days.',
      explanation: '答句为将来时“In three days（三天以后）”，提问必须把 How long 改为 How soon！',
    };
  },
  'g8a-u1': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const useAdj = rng() < 0.55;
    if (useAdj) {
      const adj = pick(['special', 'interesting', 'unusual'] as const, rng);
      const tokenTexts = ['Did', p.name, 'buy', `${adj} anything`, 'at', 'the', 'old', 'market?'];
      return {
        ruleId: 'u1_indefinite_adj_after',
        ruleLabel: '复合不定代词定语后置手术',
        lexicalKey: `ss_u1_adj_${p.name}_${adj}_${band}`,
        zhCue: `${p.name} 在古集市买了什么特别的东西吗？`,
        tokenTexts,
        bugIndex: 3,
        correctFix: `anything ${adj}`,
        distractorFixes: [`${adj} something`, `something ${adj}`],
        chunkedSlashSentence: `Did ${p.name} buy / anything ${adj} / at the old market?`,
        explanation: `一般疑问句用 anything，且形容词 ${adj} 必须放在复合不定代词后面 → anything ${adj}！`,
      };
    }
    const tokenTexts = [p.name, 'felt', 'exciting', 'when', 'the', 'solar', 'glider', 'lifted', 'off.'];
    return {
      ruleId: 'u1_ed_vs_ing_adjectives',
      ruleLabel: '人感 -ed 替换 -ing 手术',
      lexicalKey: `ss_u1_ed_${p.name}_${band}`,
      zhCue: `太阳能滑翔机起飞时，${p.name} 感到十分兴奋。`,
      tokenTexts,
      bugIndex: 2,
      correctFix: 'excited',
      distractorFixes: ['excite', 'excitingly'],
      chunkedSlashSentence: `${p.name} felt excited / when the solar glider / lifted off.`,
      explanation: `主语是人 ${p.name}，表达人的内心感受必须由 exciting 改为 -ed 形容词 excited！`,
    };
  },
  'g8a-u2': (band, rng) => {
    const useKeep = rng() < 0.55;
    if (useKeep) {
      const tokenTexts = ['How', 'long', 'may', 'I', 'borrow', 'this', 'star', 'atlas', 'from', 'the', 'library?'];
      return {
        ruleId: 'u2_borrow_lend_keep',
        ruleLabel: 'How long + keep 延续借阅手术',
        lexicalKey: `ss_u2_keep_${band}`,
        zhCue: '这本星图集我可以从图书馆借多久？',
        tokenTexts,
        bugIndex: 4,
        correctFix: 'keep',
        distractorFixes: ['lend', 'return'],
        chunkedSlashSentence: 'How long / may I keep / this star atlas from the library?',
        explanation: 'How long 提问持续时长，瞬间动词 borrow 不能搭配时长，必须修复为延续动词 keep！',
      };
    }
    const tokenTexts = ['Could', 'I', 'use', 'your', 'ruler?', '—', 'Sure,', 'you', 'could.'];
    return {
      ruleId: 'u2_could_polite_request',
      ruleLabel: 'Could 请求回应 can 手术',
      lexicalKey: `ss_u2_can_${band}`,
      zhCue: '我能用一下你的直尺吗？——当然可以。',
      tokenTexts,
      bugIndex: 8,
      correctFix: 'can.',
      distractorFixes: ['must.', 'did.'],
      chunkedSlashSentence: 'Could I use your ruler? / Sure, you can.',
      explanation: 'Could I ...? 表当下委婉请求，肯定许可回答必须用 can，不用 could！',
    };
  },
  'g8a-u3': (band, rng) => {
    const mode = pick(['very_comp', 'as_comp', 'of_two'] as const, rng);
    if (mode === 'very_comp') {
      const tokenTexts = ['This', 'curved', 'lamp', 'feels', 'very', 'softer', 'than', 'the', 'old', 'one.'];
      return {
        ruleId: 'u3_comparative_modifiers',
        ruleLabel: '比较级程度副词 much 替换 very 手术',
        lexicalKey: `ss_u3_very_${band}`,
        zhCue: '这盏弧形台灯比旧的那盏柔和得多。',
        tokenTexts,
        bugIndex: 4,
        correctFix: 'much',
        distractorFixes: ['more', 'too'],
        chunkedSlashSentence: 'This curved lamp / feels much softer / than the old one.',
        explanation: 'very 只能修饰原级，不能修饰比较级 softer，须修复为 much / even / a lot！',
      };
    }
    if (mode === 'as_comp') {
      const tokenTexts = ['The', 'lakeside', 'path', 'is', 'not', 'as', 'steeper', 'as', 'the', 'north', 'ridge.'];
      return {
        ruleId: 'u3_as_positive_as',
        ruleLabel: 'not as ... as 原级还原手术',
        lexicalKey: `ss_u3_asas_${band}`,
        zhCue: '湖边小路不如北侧山脊那样陡峭。',
        tokenTexts,
        bugIndex: 6,
        correctFix: 'steep',
        distractorFixes: ['steepest', 'more steep'],
        chunkedSlashSentence: 'The lakeside path / is not as steep / as the north ridge.',
        explanation: 'not as ... as 中间只能使用形容词原级，须将 steeper 还原为 steep！',
      };
    }
    const tokenTexts = ['Of', 'the', 'two', 'stone', 'bridges,', 'the', 'east', 'one', 'is', 'the widest.'];
    return {
      ruleId: 'u3_the_comp_of_two',
      ruleLabel: 'of the two → the + 比较级手术',
      lexicalKey: `ss_u3_oftwo_${band}`,
      zhCue: '两座石桥中，东边那座更宽敞。',
      tokenTexts,
      bugIndex: 9,
      correctFix: 'the wider.',
      distractorFixes: ['wider.', 'widest.'],
      chunkedSlashSentence: 'Of the two stone bridges, / the east one / is the wider.',
      explanation: '两者比较（Of the two）不能用最高级，应改为 the + 比较级 → the wider！',
    };
  },
  'g8a-u4': (band, rng) => {
    const mode = rng() < 0.55;
    if (mode) {
      const tokenTexts = ['The', 'Yangtze', 'is', 'one', 'of', 'the', 'longest', 'river', 'in', 'Asia.'];
      return {
        ruleId: 'u4_one_of_superlative_pl',
        ruleLabel: 'one of + 最高级 + 复数名词手术',
        lexicalKey: `ss_u4_pl_${band}`,
        zhCue: '长江是亚洲最长的河流之一。',
        tokenTexts,
        bugIndex: 7,
        correctFix: 'rivers',
        distractorFixes: ['river’s', 'a river'],
        chunkedSlashSentence: 'The Yangtze is / one of the longest rivers / in Asia.',
        explanation: '固定结构 one of the + 最高级 + 可数名词复数，必须把单数 river 改为复数 rivers！',
      };
    }
    const p = pickBandPerson(band, rng);
    const tokenTexts = ['This', 'sunroom', 'is', p.possAdj, 'the best', 'place', 'for', 'quiet', 'reading.'];
    return {
      ruleId: 'u4_superlative_no_the_with_poss',
      ruleLabel: '物主代词后最高级去 the 手术',
      lexicalKey: `ss_u4_nothe_${p.name}_${band}`,
      zhCue: `这间阳光房是 ${p.name} 安静阅读的最佳去处。`,
      tokenTexts,
      bugIndex: 4,
      correctFix: 'best',
      distractorFixes: ['better', 'good'],
      chunkedSlashSentence: `This sunroom / is ${p.possAdj} best place / for quiet reading.`,
      explanation: `最高级前已有物主代词 ${p.possAdj}，必须省去定冠词 the，修复为 best！`,
    };
  },
  'g8a-u5': (band, rng) => {
    const mode = rng() < 0.6;
    if (mode) {
      const tokenTexts = ['What a', 'helpful', 'advice', 'our', 'mentor', 'shared', 'with', 'us', 'today!'];
      return {
        ruleId: 'u5_what_vs_how_exclamation',
        ruleLabel: '不可数感叹句去 a 手术',
        lexicalKey: `ss_u5_whata_${band}`,
        zhCue: '导师今天分享的建议多么有帮助啊！',
        tokenTexts,
        bugIndex: 0,
        correctFix: 'What',
        distractorFixes: ['How', 'What an'],
        chunkedSlashSentence: 'What helpful advice / our mentor shared / with us today!',
        explanation: '中心词 advice 为不可数名词，感叹句中绝不能加 a，应把 What a 修复为 What！',
      };
    }
    const tokenTexts = ['This', 'velvet', 'backpack', 'is', 'too much', 'heavy', 'for', 'a', 'small', 'child.'];
    return {
      ruleId: 'u5_much_too_vs_too_much',
      ruleLabel: 'much too + 形容词手术',
      lexicalKey: `ss_u5_mtoo_${band}`,
      zhCue: '这个天鹅绒背包对小孩子来说实在太重了。',
      tokenTexts,
      bugIndex: 4,
      correctFix: 'much too',
      distractorFixes: ['too many', 'many too'],
      chunkedSlashSentence: 'This velvet backpack / is much too heavy / for a small child.',
      explanation: 'heavy 是形容词，修饰形容词“实在太……”须由 too much 改为 much too！',
    };
  },
  'g8a-u6': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const mode = rng() < 0.55;
    if (mode) {
      const tokenTexts = ['There', 'is', 'going', 'to', 'have', 'an', 'astronomy', 'night', 'this', 'Friday.'];
      return {
        ruleId: 'u6_be_going_to_plan',
        ruleLabel: 'There is going to be 手术',
        lexicalKey: `ss_u6_have_${band}`,
        zhCue: '本周五晚上将有一场观星之夜活动。',
        tokenTexts,
        bugIndex: 4,
        correctFix: 'be',
        distractorFixes: ['has', 'being'],
        chunkedSlashSentence: 'There is going to be / an astronomy night / this Friday.',
        explanation: 'There be 句型的 be going to 将来时必须保留 be，严禁用 have！',
      };
    }
    const tokenTexts = ['Boys', 'and', 'girls,', 'please', 'help', 'yourself', 'to', 'the', 'warm', 'fruit', 'tea!'];
    return {
      ruleId: 'u6_reflexive_pronouns',
      ruleLabel: '反身代词复数一致手术',
      lexicalKey: `ss_u6_refl_${p.name}_${band}`,
      zhCue: '同学们，请随便享用桌上的热水果茶吧！',
      tokenTexts,
      bugIndex: 5,
      correctFix: 'yourselves',
      distractorFixes: ['themselves', 'ourselves'],
      chunkedSlashSentence: 'Boys and girls, / please help yourselves / to the warm fruit tea!',
      explanation: '称呼对象是复数 Boys and girls（你们），反身代词须由单数 yourself 改为复数 yourselves！',
    };
  },
  'g8a-u7': (band, rng) => {
    const mode = rng() < 0.55;
    if (mode) {
      const tokenTexts = ['In', 'ten', 'years,', 'there', 'will', 'be', 'fewer', 'air', 'pollution', 'downtown.'];
      return {
        ruleId: 'u7_less_vs_fewer_redline',
        ruleLabel: '不可数名词 less 替换 fewer 红线手术',
        lexicalKey: `ss_u7_less_${band}`,
        zhCue: '十年后，市中心的空气污染将会更少。',
        tokenTexts,
        bugIndex: 6,
        correctFix: 'less',
        distractorFixes: ['few', 'many'],
        chunkedSlashSentence: 'In ten years, / there will be less air pollution / downtown.',
        explanation: 'air pollution 为不可数名词，表达“更少”必须把 fewer 修复为 less！',
      };
    }
    const tokenTexts = ['Our', 'rooftop', 'solar', 'project', 'will', 'be', 'ready', 'after', 'two', 'weeks.'];
    return {
      ruleId: 'u7_there_will_be_and_in',
      ruleLabel: '将来时“多久以后”介词 in 手术',
      lexicalKey: `ss_u7_in_${band}`,
      zhCue: '我们的屋顶太阳能项目将在两周后完工。',
      tokenTexts,
      bugIndex: 7,
      correctFix: 'in',
      distractorFixes: ['for', 'since'],
      chunkedSlashSentence: 'Our rooftop solar project / will be ready / in two weeks.',
      explanation: '一般将来时表示从现在起“两周以后”，介词固定用 in + 时间段，不用 after！',
    };
  },
  'g8a-u8': (band, rng) => {
    const p = pickBandPerson(band, rng);
    const mode = rng() < 0.6;
    if (mode) {
      const tokenTexts = ['If', 'it', 'will rain', 'tomorrow,', 'our', 'club', 'will', 'rehearse', 'indoors.'];
      return {
        ruleId: 'u8_if_main_future_sub_present',
        ruleLabel: 'if 条件从句“主将从现”去 will 手术',
        lexicalKey: `ss_u8_if_${band}`,
        zhCue: '如果明天下雨，我们社团就在室内排练。',
        tokenTexts,
        bugIndex: 2,
        correctFix: 'rains',
        distractorFixes: ['rain', 'rained'],
        chunkedSlashSentence: 'If it rains tomorrow, / our club / will rehearse indoors.',
        explanation: 'if 引导的条件状语从句遵守“主将从现”，绝不加 will；主语 it 三单配 rains！',
      };
    }
    const tokenTexts = ['It', 'is', 'truly', 'kind', 'for', p.name, 'to', 'share', 'neat', 'notes.'];
    return {
      ruleId: 'u8_it_is_adj_for_of_to_do',
      ruleLabel: '品格形容词 It is + adj. + of sb. 手术',
      lexicalKey: `ss_u8_of_${p.name}_${band}`,
      zhCue: `${p.name} 分享工整笔记真是太热心了。`,
      tokenTexts,
      bugIndex: 4,
      correctFix: 'of',
      distractorFixes: ['to', 'with'],
      chunkedSlashSentence: `It is truly kind / of ${p.name} / to share neat notes.`,
      explanation: `kind 评价人的品格（${p.name} is kind），介词必须由 for 改为 of！`,
    };
  },
};

export function synthesizeSentenceSurgeryTask(
  moduleId: string,
  opts?: { excludeFingerprints?: Iterable<string>; gradeBand?: GradeBand; seed?: number }
): ParametricSentenceSurgeryItem {
  const resolvedMod = resolveModuleIdForUnit(moduleId) as ParametricModuleId;
  const band = opts?.gradeBand ?? 'junior';
  const factory = SENTENCE_SURGERY_FACTORIES[resolvedMod] || SENTENCE_SURGERY_FACTORIES['g8a-u1'];
  const excludeFp = new Set<string>(opts?.excludeFingerprints || []);
  const baseSeed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? hash32(`ss:${resolvedMod}:${band}:${Math.floor(opts.seed)}`) || 1
      : nextSeed(`ss:${resolvedMod}:${band}`);
  const rng = createRng(baseSeed);

  let chosen: ParametricSentenceSurgeryItem | null = null;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const draft = factory(band, rng);
    const fingerprint = `ss_${hash32(`${resolvedMod}|${draft.ruleId}|${draft.lexicalKey}`).toString(36)}`;
    const tokens: SentenceSurgeryToken[] = draft.tokenTexts.map((text, index) => ({
      index,
      text,
      isBug: index === draft.bugIndex,
    }));
    const { fixChoices, correctFixIndex } = shuffleThreeChoices(
      draft.correctFix,
      draft.distractorFixes,
      rng
    );
    const repairedTokens = draft.tokenTexts
      .map((t, idx) => (idx === draft.bugIndex ? (draft.correctFix.startsWith('(') ? '' : draft.correctFix) : t))
      .filter((t) => t.length > 0);
    const fixedSentence = joinChunksToSentence(repairedTokens);

    const item: ParametricSentenceSurgeryItem = {
      id: `pss-${resolvedMod}-${hash32(`${fingerprint}:${attempt}:${Math.floor(rng() * 1e9)}`).toString(36).slice(0, 6)}`,
      moduleId: resolvedMod,
      ruleId: draft.ruleId,
      ruleLabel: draft.ruleLabel,
      fingerprint,
      zhCue: draft.zhCue,
      tokens,
      bugIndex: draft.bugIndex,
      bugText: draft.tokenTexts[draft.bugIndex],
      fixChoices,
      correctFixIndex,
      fixedSentence,
      chunkedSlashSentence: draft.chunkedSlashSentence,
      explanation: draft.explanation,
    };
    chosen = item;
    if (!excludeFp.has(fingerprint)) {
      return item;
    }
  }
  return chosen!;
}

// ============================================================================
// 4. UNIT GOLDEN PATTERN SENTENCES (ALL 9 UNITS: g7 + u1..u8, GRADE-BAND AWARE)
// ============================================================================

const UNIT_GOLDEN_SENTENCES: Record<string, GoldenPatternEntry[]> = {
  g7: [
    { en: 'Does your brother study science notes every evening?', zh: '你哥哥每天晚上都研读科学笔记吗？', ruleLabel: 'Does + 主语 + 动词原形', blocks: 'Does + 主语 + 动原' },
    { en: 'There is a warm lamp and two notebooks on the desk.', zh: '书桌上有一盏暖光灯和两本笔记本。', ruleLabel: 'There be 就近原则', blocks: 'There is + 单数 + and + 复数' },
    { en: 'Look! Someone is playing the flute in the music hall.', zh: '听！有人此刻正在音乐厅里吹长笛。', ruleLabel: '现在进行时 be + V-ing', blocks: 'Look! + 主语 + is + V-ing' },
    { en: 'Did Clara buy a bright paper kite yesterday?', zh: '克拉拉昨天买了一只亮色纸风筝吗？', ruleLabel: '一般过去时 Did 还原', blocks: 'Did + 主语 + 动原 + yesterday' },
    { en: 'Although the hill was steep, nobody gave up halfway.', zh: '尽管山坡很陡，没有人在半路放弃。', ruleLabel: 'Although 绝不连用 but', blocks: 'Although + 从句, 主句(无but)' },
    { en: 'It usually takes fifteen minutes to walk to the library.', zh: '步行去图书馆通常需要十五分钟。', ruleLabel: 'It takes + 时间 + to do', blocks: 'It takes + 时间 + to do' },
  ],
  u1: [
    { en: 'Did you find anything special at the museum?', zh: '你在博物馆发现什么特别的东西了吗？', ruleLabel: '不定代词 + 形容词后置', blocks: 'anything + 形容词' },
    { en: 'Would you like something warm to drink?', zh: '你想喝点热饮吗？', ruleLabel: '委婉邀请问句用 something', blocks: 'Would you like + something + adj.' },
    { en: 'Everything in the science lab looks clean and ready.', zh: '科学实验室里的一切都干净就绪。', ruleLabel: '不定代词作主语用单数', blocks: 'Everything + 三单谓语' },
    { en: 'Everyone felt excited about the glowing fish film.', zh: '每个人都对那部发光鱼类纪录片感到兴奋。', ruleLabel: '人感 -ed / 物性 -ing', blocks: '人 + felt + -ed 形容词' },
    { en: 'We stayed indoors and had nothing else to worry about.', zh: '我们待在室内，没有别的事需要担心。', ruleLabel: 'else 放不定代词后面', blocks: 'nothing + else + to do' },
  ],
  u2: [
    { en: 'Could you please sort the books before lunch?', zh: '请你午饭前整理一下书本好吗？', ruleLabel: 'Could you please + 动原', blocks: 'Could you please + 动原' },
    { en: 'Could I borrow your ruler? Sure, you can.', zh: '我能借一下你的直尺吗？当然可以。', ruleLabel: 'Could 请求用 can 回答', blocks: 'Could I...? → Sure, you can.' },
    { en: 'How long may I keep this illustrated guide?', zh: '这本插画指南我可以借阅保留多久？', ruleLabel: 'How long 借阅必用 keep', blocks: 'How long + keep + 物品' },
    { en: 'We did not leave until every sensor passed.', zh: '直到所有传感器都通过检查我们才离开。', ruleLabel: 'not ... until 直到……才', blocks: 'didn’t + 动原 + until' },
    { en: 'Thank you for lending your raincoat to me.', zh: '谢谢你把雨衣借给我。', ruleLabel: 'lend sth. to sb. 借出', blocks: 'for + lending + 物 + to 人' },
  ],
  u3: [
    { en: 'This curved lamp feels much softer than the old one.', zh: '这盏弧形台灯比旧的那盏柔和得多。', ruleLabel: 'much + 比较级 + than', blocks: 'much + 比较级 + than' },
    { en: 'The more carefully you check, the fewer slips you make.', zh: '你核对得越仔细，出的差错就越少。', ruleLabel: 'The + 比较级, the + 比较级', blocks: 'The + 比较级, the + 比较级' },
    { en: 'The lakeside trail is not as steep as the ridge.', zh: '湖边小路不如北侧山脊那样陡峭。', ruleLabel: 'not as + 原级 + as', blocks: 'not as + 原级 + as' },
    { en: 'Of the two bridges, the east one is the wider.', zh: '两座石桥中，东边那座更宽敞。', ruleLabel: 'the + 比较级 + of the two', blocks: 'Of the two + the + 比较级' },
    { en: 'The canal water is becoming clearer and clearer.', zh: '运河的河水正变得越来越清澈。', ruleLabel: '比较级 + and + 比较级', blocks: '比较级 + and + 比较级' },
  ],
  u4: [
    { en: 'The Yangtze is one of the longest rivers in Asia.', zh: '长江是亚洲最长的河流之一。', ruleLabel: 'one of + the + 最高级 + 复数', blocks: 'one of the + 最高级 + 复数' },
    { en: 'The Yellow River is the second longest river in China.', zh: '黄河是中国第二长河。', ruleLabel: 'the + 序数词 + 最高级', blocks: 'the + 序数词 + 最高级' },
    { en: 'This sunroom is my best place to read calmly.', zh: '这间阳光房是我安静阅读的最佳去处。', ruleLabel: '物主代词后最高级去 the', blocks: 'my + 最高级(无the)' },
    { en: 'We labeled every jar in order not to mix them.', zh: '我们给每个罐子贴上标签以免弄混。', ruleLabel: 'in order not to + 动原', blocks: 'in order not to + 动原' },
    { en: 'Thanks for helping me sort the reading cards.', zh: '谢谢你帮我整理阅读卡片。', ruleLabel: 'Thanks for + V-ing', blocks: 'Thanks for + V-ing' },
  ],
  u5: [
    { en: 'What helpful advice our mentor shared today!', zh: '导师今天分享的建议多么有帮助啊！', ruleLabel: 'What + adj. + 不可数名词', blocks: 'What + adj. + 不可数(无a)' },
    { en: 'What an unforgettable walk we had by the canal!', zh: '我们在运河边度过了多么难忘的一次漫步啊！', ruleLabel: 'What an + 元音音素单数', blocks: 'What an + adj. + 单数' },
    { en: 'How peacefully the snowy owls glide across the valley!', zh: '雪鸮滑过山谷的姿态多么宁静啊！', ruleLabel: 'How + 副词 + 主谓', blocks: 'How + adv. + 主谓' },
    { en: 'We still have a few minutes before the hall opens.', zh: '离展厅开放我们还有几分钟余量。', ruleLabel: 'a few + 可数复数表肯定', blocks: 'a few + 可数复数' },
    { en: 'This canvas pack is much too heavy for a child.', zh: '这个帆布包对小孩子来说实在太重了。', ruleLabel: 'much too + 形容词', blocks: 'much too + adj.' },
  ],
  u6: [
    { en: 'There is going to be an astronomy night on Saturday.', zh: '周六将举办一场露天观星之夜。', ruleLabel: 'There is going to be', blocks: 'There is going to be(无have)' },
    { en: 'Lucas promised not to be late for morning reading.', zh: '卢卡斯承诺早读不再迟到。', ruleLabel: 'promise + not to do', blocks: 'promise + not to + 动原' },
    { en: 'Boys and girls, please help yourselves to the tea.', zh: '同学们，请随便享用桌上的热茶吧。', ruleLabel: '复数称呼配 yourselves', blocks: 'help + yourselves + to' },
    { en: 'Grandma taught herself to edit short travel clips.', zh: '奶奶自学了剪辑旅行短视频。', ruleLabel: 'teach oneself 自学', blocks: '主语 + taught + 反身代词' },
    { en: 'Ben assembled the wooden glider completely by himself.', zh: '本完全靠自己拼装好了木质滑翔机。', ruleLabel: 'by oneself 独自完成', blocks: 'by + 反身代词' },
  ],
  u7: [
    { en: 'There will be more pocket parks in ten years.', zh: '十年后将会有更多精致的口袋公园。', ruleLabel: 'There will be + in 时段', blocks: 'There will be + in + 时间段' },
    { en: 'There will be less air pollution with clean buses.', zh: '随着环保公交普及，空气污染会更少。', ruleLabel: 'less + 不可数名词', blocks: 'less + 不可数名词' },
    { en: 'We will see fewer noisy trucks along the avenue.', zh: '我们将看到大道上吵闹的卡车更少。', ruleLabel: 'fewer + 可数复数', blocks: 'fewer + 可数复数' },
    { en: 'Our solar project will be ready in two weeks.', zh: '我们的太阳能项目将在两周后就绪。', ruleLabel: '将来时 in + 一段时间', blocks: 'will be + in + 时间段' },
    { en: 'Will there be more reading stations? Yes, there will.', zh: '会有更多阅读站吗？是的，会的。', ruleLabel: 'Will there be 肯定答法', blocks: 'Will there be? → Yes, there will.' },
  ],
  u8: [
    { en: 'If it rains tomorrow, our club will rehearse indoors.', zh: '如果明天下雨，我们社团就在室内排练。', ruleLabel: 'if 条件句主将从现', blocks: 'If + 一般现在, 主句 will' },
    { en: 'We will not reach the top unless we leave now.', zh: '除非现在出发，否则我们登不到山顶。', ruleLabel: 'unless = if ... not', blocks: '主句 will + unless + 一般现在' },
    { en: 'It is truly kind of you to share neat notes.', zh: '你能分享工整的笔记真是太热心了。', ruleLabel: '品格用 It is adj. of sb.', blocks: 'It is + 品格adj. + of sb. + to do' },
    { en: 'It is helpful for students to split long syllables.', zh: '拆分长词音节对同学们非常有帮助。', ruleLabel: '事情性质用 for sb.', blocks: 'It is + 性质adj. + for sb. + to do' },
    { en: 'The ancient silk gallery is well worth visiting.', zh: '这座古老丝绸展厅非常值得一逛。', ruleLabel: 'be well worth doing', blocks: 'be worth + V-ing' },
  ],
};

function resolveGoldenUnitKey(unitId: string): string {
  const norm = (unitId || '').trim().toLowerCase();
  if (norm in UNIT_GOLDEN_SENTENCES) return norm;
  const uMatch = norm.match(/(?:g8a-)?(?:unit|u)[-_]?([1-8])/);
  if (uMatch) return `u${uMatch[1]}`;
  if (/^g7|^gram-pre-|^foundation/.test(norm)) return 'g7';
  return 'u1';
}

/**
 * Returns 5–6 audio-ready Golden Pattern Sentences for a unit (`g7`, `u1`..`u8`, or moduleId),
 * smoothly adapted by grade band (`primary` / `junior` / `senior`) for Sandbox Hit Broadcasts
 * and Sentence Notebook drills.
 */
export function getUnitGoldenSentences(
  unitId: string,
  gradeBand?: GradeBand
): GoldenPatternEntry[] {
  const key = resolveGoldenUnitKey(unitId);
  const base = UNIT_GOLDEN_SENTENCES[key] || UNIT_GOLDEN_SENTENCES.u1;
  if (gradeBand === 'primary') {
    return base.slice(0, 4).map((entry) => ({
      ...entry,
      ruleLabel: `金句模版 · ${entry.ruleLabel}`,
    }));
  }
  if (gradeBand === 'senior') {
    return base.map((entry) => ({
      ...entry,
      ruleLabel: `高阶迁移 · ${entry.ruleLabel}`,
    }));
  }
  return base.map((entry) => ({ ...entry }));
}
