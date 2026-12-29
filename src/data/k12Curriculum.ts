import { GRAMMAR_QUESTIONS } from './grammar';
import { SECTOR_MAP } from './sectors';
import { VOCAB_LIST } from './vocab';
import type { GrammarQuestion, SectorId, VocabWord } from '../types/game';

export type TextbookEditionId = 'pep' | 'fltrp' | 'yilin' | 'oxford_sh' | 'bnu' | 'hebei';
export type GradeStage = 'primary' | 'junior' | 'senior';

export interface TextbookEditionMeta {
  id: TextbookEditionId;
  name: string;
  shortName: string;
  publisher: string;
  regions: string;
  highlights: string;
  unitPrefix: 'Unit' | 'Module';
  accentColor: string;
}

export interface CurriculumSettings {
  edition: TextbookEditionId;
  parentFloorGrade: number;
  parentFloorSemester: 1 | 2;
  currentGrade: number;
  currentSemester: 1 | 2;
  updatedBy: 'parent' | 'child';
  updatedAt: number;
}

export interface CurriculumPermissionCheck {
  allowed: boolean;
  reason?: string;
}

export interface ChildUpgradeResult {
  ok: boolean;
  settings: CurriculumSettings;
  reason?: string;
}

export const TEXTBOOK_EDITIONS: TextbookEditionMeta[] = [
  {
    id: 'pep',
    name: '人教版（PEP / 新版人教）',
    shortName: '人教版',
    publisher: '人民教育出版社',
    regions: '全国通用 · 北京 / 多数省市主流版本',
    highlights: '2024–2025 新课标同步，小初高体系完整，八上内置海淀 442 词全量精编题库',
    unitPrefix: 'Unit',
    accentColor: '#e5a93c',
  },
  {
    id: 'fltrp',
    name: '外研版（新标准英语）',
    shortName: '外研版',
    publisher: '外语教学与研究出版社',
    regions: '北京部分区 / 天津 / 山东 / 广西 / 辽宁等',
    highlights: 'Module 模块化主题推进，高频情景对话与地道语篇任务突出',
    unitPrefix: 'Module',
    accentColor: '#38bdf8',
  },
  {
    id: 'yilin',
    name: '译林版（牛津译林）',
    shortName: '译林版',
    publisher: '译林出版社',
    regions: '江苏全省及周边重点地区',
    highlights: '词汇总量与语篇密度高，阅读推理与综合语法逻辑严谨扎实',
    unitPrefix: 'Unit',
    accentColor: '#2dd48a',
  },
  {
    id: 'oxford_sh',
    name: '沪教版（牛津上海版）',
    shortName: '沪教版',
    publisher: '上海教育出版社',
    regions: '上海 / 深圳 / 广州等一线城市',
    highlights: '国际化语境与现代话题丰富，词汇起步早、贴近真实学术与生活交际',
    unitPrefix: 'Module',
    accentColor: '#fb923c',
  },
  {
    id: 'bnu',
    name: '北师大版（北京师范大学版）',
    shortName: '北师大版',
    publisher: '北京师范大学出版社',
    regions: '北京多区 / 全国多所重点中学',
    highlights: '跨学科探究语篇与批判性思维写作领先，高度契合国际高中衔接',
    unitPrefix: 'Unit',
    accentColor: '#c084fc',
  },
  {
    id: 'hebei',
    name: '冀教版（河北教育版）',
    shortName: '冀教版',
    publisher: '河北教育出版社',
    regions: '河北 / 甘肃 / 内蒙古 / 陕西部分地区',
    highlights: '情境故事主线生动清晰，基础语法梯度平缓、循序渐进易上手',
    unitPrefix: 'Unit',
    accentColor: '#f43f5e',
  },
];

export const ALL_GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export const GRADE_STAGE_GROUPS: {
  stage: GradeStage;
  label: string;
  shortLabel: string;
  grades: readonly number[];
  badgeColor: string;
}[] = [
  { stage: 'primary', label: '小学阶段（1–6年级）', shortLabel: '小学 1–6', grades: [1, 2, 3, 4, 5, 6], badgeColor: '#2dd48a' },
  { stage: 'junior', label: '初中阶段（7–9年级）', shortLabel: '初中 7–9', grades: [7, 8, 9], badgeColor: '#38bdf8' },
  { stage: 'senior', label: '高中阶段（高一–高三）', shortLabel: '高中 10–12', grades: [10, 11, 12], badgeColor: '#e5a93c' },
];

const K12_STORAGE_PREFIX = 'delta_lexicon_k12_v1_';
const SECTORS_ORDERED: SectorId[] = ['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];
const VALID_EDITIONS = new Set<string>(TEXTBOOK_EDITIONS.map((e) => e.id));

const GRADE_ZH_NAMES: Record<number, string> = {
  1: '小学一年级',
  2: '小学二年级',
  3: '小学三年级',
  4: '小学四年级',
  5: '小学五年级',
  6: '小学六年级',
  7: '七年级',
  8: '八年级',
  9: '九年级',
  10: '高一',
  11: '高二',
  12: '高三',
};

const GRADE_SHORT_NAMES: Record<number, string> = {
  1: '一年级',
  2: '二年级',
  3: '三年级',
  4: '四年级',
  5: '五年级',
  6: '六年级',
  7: '七年级',
  8: '八年级',
  9: '九年级',
  10: '高一',
  11: '高二',
  12: '高三',
};

/** Default preserves existing Haidian Grade 8 Semester 1 PEP accounts seamlessly. */
export const DEFAULT_CURRICULUM_SETTINGS: CurriculumSettings = {
  edition: 'pep',
  parentFloorGrade: 8,
  parentFloorSemester: 1,
  currentGrade: 8,
  currentSemester: 1,
  updatedBy: 'parent',
  updatedAt: 0,
};

export function clampGrade(grade: number): number {
  const n = Math.round(Number(grade));
  if (!Number.isFinite(n)) return 8;
  return Math.max(1, Math.min(12, n));
}

export function normalizeSemester(semester: number): 1 | 2 {
  return Number(semester) === 2 ? 2 : 1;
}

export function getGradeStage(grade: number): GradeStage {
  const g = clampGrade(grade);
  if (g <= 6) return 'primary';
  if (g <= 9) return 'junior';
  return 'senior';
}

export function gradeSemesterRank(grade: number, semester: 1 | 2): number {
  return clampGrade(grade) * 2 + (normalizeSemester(semester) - 1);
}

export function getGradeLabel(grade: number, semester: 1 | 2, compact = false): string {
  const g = clampGrade(grade);
  const s = normalizeSemester(semester);
  const base = compact ? GRADE_SHORT_NAMES[g] : GRADE_ZH_NAMES[g];
  return `${base}${s === 1 ? '上册' : '下册'}`;
}

export function getEditionMeta(edition: TextbookEditionId): TextbookEditionMeta {
  return TEXTBOOK_EDITIONS.find((e) => e.id === edition) || TEXTBOOK_EDITIONS[0];
}

export function canChildChangeCurriculum(
  settings: CurriculumSettings,
  targetGrade: number,
  targetSemester: 1 | 2
): CurriculumPermissionCheck {
  if (
    !Number.isInteger(targetGrade) ||
    targetGrade < 1 ||
    targetGrade > 12 ||
    (targetSemester !== 1 && targetSemester !== 2)
  ) {
    return { allowed: false, reason: '目标年级或学期超出 K12 有效范围（一年级–高三）' };
  }

  const targetRank = gradeSemesterRank(targetGrade, targetSemester);
  const currentRank = gradeSemesterRank(settings.currentGrade, settings.currentSemester);
  const floorRank = gradeSemesterRank(settings.parentFloorGrade, settings.parentFloorSemester);

  if (targetRank < currentRank || targetRank < floorRank) {
    return {
      allowed: false,
      reason: '调低年级或学期需家长在「家长端」验证修改，防止刷低年级简单题',
    };
  }

  if (targetRank === currentRank) {
    return {
      allowed: false,
      reason: '当前已在该年级学期，如需挑战请选择更高的年级或学期',
    };
  }

  return { allowed: true };
}

function getStorageKey(accountId: string): string {
  const safe = (accountId || 'default').trim() || 'default';
  return `${K12_STORAGE_PREFIX}${safe}`;
}

export function loadCurriculumSettings(accountId: string): CurriculumSettings {
  const fallback: CurriculumSettings = { ...DEFAULT_CURRICULUM_SETTINGS };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(getStorageKey(accountId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;

    const edition: TextbookEditionId =
      typeof obj.edition === 'string' && VALID_EDITIONS.has(obj.edition)
        ? (obj.edition as TextbookEditionId)
        : fallback.edition;

    const parentFloorGrade = clampGrade(Number(obj.parentFloorGrade ?? fallback.parentFloorGrade));
    const parentFloorSemester = normalizeSemester(
      Number(obj.parentFloorSemester ?? fallback.parentFloorSemester)
    );
    let currentGrade = clampGrade(Number(obj.currentGrade ?? parentFloorGrade));
    let currentSemester = normalizeSemester(Number(obj.currentSemester ?? parentFloorSemester));

    // Enforce invariant: active grade-semester can NEVER drop below parent's floor.
    if (
      gradeSemesterRank(currentGrade, currentSemester) <
      gradeSemesterRank(parentFloorGrade, parentFloorSemester)
    ) {
      currentGrade = parentFloorGrade;
      currentSemester = parentFloorSemester;
    }

    const updatedBy = obj.updatedBy === 'child' ? 'child' : 'parent';
    const rawUpdatedAt = Number(obj.updatedAt);
    const updatedAt = Number.isFinite(rawUpdatedAt) && rawUpdatedAt >= 0 ? rawUpdatedAt : 0;

    return {
      edition,
      parentFloorGrade,
      parentFloorSemester,
      currentGrade,
      currentSemester,
      updatedBy,
      updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveCurriculumSettings(accountId: string, settings: CurriculumSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getStorageKey(accountId), JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions safely
  }
}

export function applyChildUpgrade(
  accountId: string,
  settings: CurriculumSettings,
  targetGrade: number,
  targetSemester: 1 | 2
): ChildUpgradeResult {
  const check = canChildChangeCurriculum(settings, targetGrade, targetSemester);
  if (!check.allowed) {
    return { ok: false, settings, reason: check.reason };
  }

  const next: CurriculumSettings = {
    ...settings,
    currentGrade: clampGrade(targetGrade),
    currentSemester: normalizeSemester(targetSemester),
    updatedBy: 'child',
    updatedAt: Date.now(),
  };
  saveCurriculumSettings(accountId, next);
  return { ok: true, settings: next };
}

export function buildParentCurriculumSetting(
  settings: CurriculumSettings,
  patch: {
    edition?: TextbookEditionId;
    grade?: number;
    semester?: 1 | 2;
  }
): CurriculumSettings {
  const nextEdition: TextbookEditionId =
    patch.edition && VALID_EDITIONS.has(patch.edition) ? patch.edition : settings.edition;
  const nextGrade = patch.grade !== undefined ? clampGrade(patch.grade) : settings.parentFloorGrade;
  const nextSemester =
    patch.semester !== undefined ? normalizeSemester(patch.semester) : settings.parentFloorSemester;

  const next: CurriculumSettings = {
    edition: nextEdition,
    parentFloorGrade: nextGrade,
    parentFloorSemester: nextSemester,
    currentGrade: nextGrade,
    currentSemester: nextSemester,
    updatedBy: 'parent',
    updatedAt: Date.now(),
  };
  return next;
}

export function applyParentCurriculumSetting(
  accountId: string,
  settings: CurriculumSettings,
  patch: Parameters<typeof buildParentCurriculumSetting>[1]
): CurriculumSettings {
  const next = buildParentCurriculumSetting(settings, patch);
  saveCurriculumSettings(accountId, next);
  return next;
}

// ============================================================================
// K12 Authentic 24-Semester Curriculum Bank (Grades 1–12 × Semesters 1–2)
// ============================================================================

type RawWordTuple = [
  word: string,
  ipa: string,
  pos: string,
  zh: string,
  example: string,
  exampleZh: string,
  tip: string,
];

type RawGrammarTuple = [
  tag: string,
  prompt: string,
  options: [string, string, string, string],
  answerIndex: 0 | 1 | 2 | 3,
  formula: string,
  explanation: string,
];

interface SemesterBlueprint {
  unitTitles: [string, string, string, string, string, string, string, string];
  focusSummary: string;
  words: RawWordTuple[];
  grammar: RawGrammarTuple[];
}

type SemesterKey = `${number}-${1 | 2}`;

const K12_SEMESTER_BANK: Record<SemesterKey, SemesterBlueprint> = {
  // ==================== 小学一年级 ====================
  '1-1': {
    unitTitles: ['Hello & Friends', 'Numbers 1-10', 'Bright Colours', 'My Schoolbag', 'Cute Pets', 'My Family', 'My Face', 'Happy Day'],
    focusSummary: '自然拼读启蒙 · 问候语、颜色、数字、家人与基础指令',
    words: [
      ['hello', '/həˈləʊ/', 'interj.', '你好', 'Hello, I am Lily!', '你好，我是莉莉！', '见面打招呼最常用词，对应回答 Hello / Hi。'],
      ['apple', '/ˈæpl/', 'n.', '苹果', 'I see a red apple.', '我看见一个红苹果。', '元音字母 a 开头，前面用 an apple。'],
      ['red', '/red/', 'adj./n.', '红色的；红色', 'The flower is red.', '这朵花是红色的。', '三原色基础词，拼读 r-e-d。'],
      ['blue', '/bluː/', 'adj./n.', '蓝色的；蓝色', 'Look at the blue sky.', '看那片蓝色的天空。', '字母组合 ue 发 /uː/ 音。'],
      ['cat', '/kæt/', 'n.', '猫', 'The little cat is cute.', '这只小猫很可爱。', '自然拼读 CVC 经典词：c-a-t。'],
      ['dog', '/dɒɡ/', 'n.', '狗', 'My dog likes to run.', '我的小狗喜欢跑。', '自然拼读 CVC 词：d-o-g。'],
      ['book', '/bʊk/', 'n.', '书', 'Open your English book.', '打开你的英语书。', 'oo 在 k 前发短音 /ʊ/。'],
      ['pen', '/pen/', 'n.', '钢笔', 'This is my new pen.', '这是我的新钢笔。', '短元音 e 发 /e/：p-e-n。'],
      ['bag', '/bæɡ/', 'n.', '书包；袋子', 'Put the book in your bag.', '把书放进书包里。', 'school + bag = schoolbag（书包）。'],
      ['mum', '/mʌm/', 'n.', '妈妈', 'I love my mum.', '我爱我的妈妈。', '英式常用 mum，美式常用 mom。'],
      ['dad', '/dæd/', 'n.', '爸爸', 'My dad is very kind.', '我的爸爸很和蔼。', '顺着拼反着拼都是 d-a-d。'],
      ['sun', '/sʌn/', 'n.', '太阳', 'The sun is bright today.', '今天的太阳很明亮。', 's-u-n 太阳，加上 ny 变 sunny（晴朗的）。'],
      ['eye', '/aɪ/', 'n.', '眼睛', 'Touch your left eye.', '摸一摸你的左眼。', '两只眼睛要加 s：eyes。'],
      ['cup', '/kʌp/', 'n.', '杯子', 'Here is a cup of milk.', '这是一杯牛奶。', '短音 u 发 /ʌ/：c-u-p。'],
      ['car', '/kɑː(r)/', 'n.', '小汽车', 'I have a toy car.', '我有一辆玩具小汽车。', '字母组合 ar 发长音 /ɑː/。'],
      ['boy', '/bɔɪ/', 'n.', '男孩', 'That boy is my friend.', '那个男孩是我的朋友。', 'oy 发 /ɔɪ/，对应女孩 girl。'],
      ['girl', '/ɡɜːl/', 'n.', '女孩', 'The girl has a red hat.', '那个女孩戴着红帽子。', 'ir 字母组合发 /ɜː/。'],
      ['one', '/wʌn/', 'num.', '一', 'I have one small dog.', '我有一只小狗。', '数字 1，注意发音以 /w/ 开头。'],
    ],
    grammar: [
      ['基础自我介绍 I am', 'Hello! I ___ Tom.', ['am', 'is', 'are', 'be'], 0, 'I 永远配 am（I am = I’m）', '第一人称单数 I 后面搭配 be 动词 am。'],
      ['冠词 a / an', 'Look! It is ___ red apple.', ['a', 'an', 'the', 'two'], 0, 'a/an 看紧后面词的首音素：red 辅音开头用 a', '虽然 apple 元音开头，但空后紧跟的是辅音开头的 red，所以用 a。'],
      ['介绍物品 This is', '___ is my English book.', ['This', 'These', 'Are', 'Am'], 0, '单数近指用 This is + 单数名词', '后面谓语是 is，单数书本用指示代词 This。'],
      ['问候回应', '— Good morning, Miss Li!\n— ___, Lily!', ['Good morning', 'Goodbye', 'Thank you', 'I am five'], 0, '早上问候 Good morning → 回应 Good morning', '礼貌打招呼前后保持一致。'],
      ['基础名词复数', 'I have two cute ___.', ['cat', 'cats', 'a cat', 'cat is'], 1, '数字 ≥ 2 后可数名词变复数加 -s', 'two 表示两个，cat 需加 s 变为 cats。'],
      ['单数 be 动词 is', 'My bag ___ blue.', ['am', 'is', 'are', 'do'], 1, '单数事物 (My bag) 作主语配 is', 'My bag 是单数物品，谓语选 is。'],
      ['礼貌告别', 'School is over. ___ to your teacher!', ['Goodbye', 'Hello', 'Yes', 'Red'], 0, '放学离开说 Goodbye / Bye', '表示道别选 Goodbye。'],
      ['询问颜色 What colour', '— ___ colour is the sun?\n— It is yellow.', ['What', 'Who', 'Where', 'How'], 0, '问颜色固定句型：What colour is...?', '询问颜色用疑问词 What colour。'],
      ['询问数量 How many', '— How many ___ do you see?\n— Three.', ['dog', 'dogs', 'a dog', 'dog is'], 1, 'How many 后面必须接可数名词复数！', 'How many 询问数量，后接复数 dogs。'],
    ],
  },
  '1-2': {
    unitTitles: ['Fun Toys', 'Yummy Fruit', 'My Body', 'I Can Jump', 'Zoo Animals', 'Sweet Food', 'Night Sky', 'Sweet Home'],
    focusSummary: '情态动词 can 启蒙 · 玩具、水果、动物、身体动作与喜好表达',
    words: [
      ['ball', '/bɔːl/', 'n.', '球', 'Let us play with a ball.', '我们一起玩球吧。', 'all 组合发 /ɔːl/：ball, tall, wall。'],
      ['kite', '/kaɪt/', 'n.', '风筝', 'I can fly a big kite.', '我会放一只大风筝。', '末尾不发音 e 让 i 发字母本音 /aɪ/。'],
      ['banana', '/bəˈnɑːnə/', 'n.', '香蕉', 'The yellow banana is sweet.', '这根黄香蕉很甜。', '节奏记忆：ba-na-na。'],
      ['hand', '/hænd/', 'n.', '手', 'Clap your hands together.', '一起拍拍手。', 'h-a-n-d，两只手用 hands。'],
      ['jump', '/dʒʌmp/', 'v.', '跳', 'The little frog can jump high.', '小青蛙能跳得很高。', '动作动词，常见搭配 jump up。'],
      ['swim', '/swɪm/', 'v.', '游泳', 'A fish can swim fast.', '鱼儿能游得很快。', 'sw-i-m，注意闭音节短音 i。'],
      ['bird', '/bɜːd/', 'n.', '鸟', 'A blue bird is in the tree.', '树上有一只蓝色的鸟。', 'ir 发 /ɜː/，同组词 girl, shirt。'],
      ['fish', '/fɪʃ/', 'n.', '鱼', 'Look at the orange fish.', '看那条橙色的鱼。', 'sh 发 /ʃ/；表示鱼的条数单复同形。'],
      ['milk', '/mɪlk/', 'n.', '牛奶', 'Drink some warm milk.', '喝点温牛奶吧。', '液体不可数名词，不能加 s。'],
      ['cake', '/keɪk/', 'n.', '蛋糕', 'Happy birthday! Have some cake.', '生日快乐！吃点蛋糕吧。', 'a_e 结构发 /eɪ/：cake, make, lake。'],
      ['nose', '/nəʊz/', 'n.', '鼻子', 'The snowman has a carrot nose.', '雪人有一个胡萝卜鼻子。', 'o_e 结构发 /əʊ/：nose, home。'],
      ['run', '/rʌn/', 'v.', '跑', 'I can run in the park.', '我可以在公园里跑步。', 'CVC 短音词：r-u-n。'],
      ['sing', '/sɪŋ/', 'v.', '唱歌', 'She can sing an English song.', '她会唱一首英文歌。', 'ng 发鼻音 /ŋ/：sing, song, ring。'],
      ['duck', '/dʌk/', 'n.', '鸭子', 'The yellow duck swims on the lake.', '黄鸭子在湖面上游泳。', 'ck 发 /k/：duck, clock, black。'],
      ['star', '/stɑː(r)/', 'n.', '星星', 'Twinkle, twinkle, little star.', '一闪一闪亮晶晶的小星星。', 'ar 发 /ɑː/：star, car, park。'],
      ['tree', '/triː/', 'n.', '树', 'The green tree is very tall.', '这棵绿树非常高。', 'ee 发长音 /iː/：tree, see, bee。'],
      ['hat', '/hæt/', 'n.', '帽子', 'Put on your yellow hat.', '戴上你的黄帽子。', 'h-a-t，与 cat 押韵。'],
      ['bed', '/bed/', 'n.', '床', 'It is time to go to bed.', '该上床睡觉了。', '短语 go to bed（去睡觉）。'],
    ],
    grammar: [
      ['能力表达 can', 'A bird ___ fly in the sky.', ['can', 'am', 'are', 'has'], 0, '表示“会/能够做某事”用 can + 动词原形', '鸟儿会飞，选情态动词 can。'],
      ['喜好表达 I like', 'I ___ sweet bananas very much.', ['like', 'likes', 'am like', 'liking'], 0, '第一人称 I 后动词用原形 like', '表达喜欢用 I like + 复数或不可数名词。'],
      ['一般疑问句 Do you like', '— ___ you like milk?\n— Yes, I do.', ['Do', 'Are', 'Is', 'Can'], 0, '回答是 Yes, I do → 问句助动词用 Do', '问答助动词保持一致，选 Do。'],
      ['祈使句 Look at', '___ at the cute yellow duck!', ['Look', 'Looks', 'Looking', 'To look'], 0, '祈使句开头必须用动词原形！', '引起注意用 Look at...，选原形 Look。'],
      ['询问位置 Where is', '— ___ is my kite?\n— It is on the bed.', ['Where', 'What', 'Who', 'How'], 0, '问“在哪里”用疑问词 Where', '回答是方位 on the bed，因此问句用 Where。'],
      ['can 后动词原形', 'Can the boy ___ fast?', ['swim', 'swims', 'swimming', 'to swim'], 0, '情态动词 can 后面永远接动词原形！', 'Can 引导疑问句，实义动词用原形 swim。'],
      ['不可数名词 milk', 'I want to drink some ___.', ['milk', 'milks', 'a milk', 'an milk'], 0, 'milk 是不可数名词，不能加 a/an 或 s', 'some 后接不可数名词原形 milk。'],
      ['方位介词 in/on', 'The bird is singing ___ the tree.', ['in', 'under', 'am', 'at'], 0, '鸟停在树枝叶间用 in the tree', '外来小鸟落在树中用介词 in。'],
      ['否定能力 can’t', 'A fish ___ walk on land.', ['can’t', 'can', 'is', 'are'], 0, '鱼不能在陆地上走 → 用否定 can’t', '根据常识，鱼儿不会走路，选 can’t。'],
    ],
  },

  // ==================== 小学二年级 ====================
  '2-1': {
    unitTitles: ['Wild Animals', 'Tasty Food', 'My Home', 'Big & Small', 'In the Park', 'My Classroom', 'Good Friends', 'Happy Time'],
    focusSummary: '人称代词 he/she 与 There is 句型 · 动物、食物、家居与常用形容词',
    words: [
      ['tiger', '/ˈtaɪɡə(r)/', 'n.', '老虎', 'The tiger runs very fast.', '老虎跑得非常快。', '音节拆分：ti-ger。'],
      ['panda', '/ˈpændə/', 'n.', '熊猫', 'The panda is black and white.', '熊猫是黑白相间的。', '国宝大熊猫：pan-da。'],
      ['bread', '/bred/', 'n.', '面包', 'I eat bread for breakfast.', '我早餐吃面包。', '不可数名词！ea 在此发短音 /e/。'],
      ['rice', '/raɪs/', 'n.', '米饭', 'We eat rice with fish.', '我们吃米饭配鱼肉。', '不可数名词，i_e 发 /aɪ/。'],
      ['chair', '/tʃeə(r)/', 'n.', '椅子', 'Please sit on the chair.', '请坐在椅子上。', 'ch 发 /tʃ/，air 发 /eə/。'],
      ['table', '/ˈteɪbl/', 'n.', '桌子', 'There is a cake on the table.', '桌子上有一个蛋糕。', 'ta-ble 餐桌，desk 侧重书桌。'],
      ['happy', '/ˈhæpi/', 'adj.', '高兴的', 'We are happy at school.', '我们在学校很开心。', '反义词 sad（难过的）。'],
      ['tall', '/tɔːl/', 'adj.', '高的', 'The giraffe is very tall.', '长颈鹿非常高。', '反义词 short（矮的）。'],
      ['short', '/ʃɔːt/', 'adj.', '矮的；短的', 'The rabbit has a short tail.', '兔子有一条短尾巴。', '既可指身高矮，也可指长度短。'],
      ['small', '/smɔːl/', 'adj.', '小的', 'The ant is very small.', '蚂蚁非常小。', '反义词 big（大的）。'],
      ['big', '/bɪɡ/', 'adj.', '大的', 'An elephant has big ears.', '大象有大耳朵。', 'CVC 短音词 b-i-g。'],
      ['room', '/ruːm/', 'n.', '房间', 'My room is clean and tidy.', '我的房间干净整洁。', 'oo 发长音 /uː/：bed + room = bedroom。'],
      ['door', '/dɔː(r)/', 'n.', '门', 'Please close the door.', '请关上门。', '搭配 open/close the door。'],
      ['clock', '/klɒk/', 'n.', '时钟', 'There is a clock on the wall.', '墙上有一个时钟。', 'o’clock 表示“……点钟”。'],
      ['zoo', '/zuː/', 'n.', '动物园', 'Let us go to the zoo.', '我们一起去动物园吧。', '短语 at the zoo / go to the zoo。'],
      ['park', '/pɑːk/', 'n.', '公园', 'We fly kites in the park.', '我们在公园里放风筝。', 'ar 发 /ɑː/：p-ar-k。'],
      ['friend', '/frend/', 'n.', '朋友', 'He is my good friend.', '他是我的好朋友。', '记忆口诀：fri-end，好朋友到最后(end)！'],
      ['teacher', '/ˈtiːtʃə(r)/', 'n.', '老师', 'Our English teacher is nice.', '我们的英语老师很好。', 'teach（教）+ er（人）= teacher。'],
    ],
    grammar: [
      ['第三人称主格 He/She', 'This is Amy. ___ is my good friend.', ['She', 'He', 'It', 'We'], 0, '女生用 She，男生用 He', 'Amy 是女孩名，代词选 She。'],
      ['There is 单数', 'There ___ a clock on the wall.', ['is', 'are', 'am', 'be'], 0, 'There is + 单数可数名词', 'a clock 为单数，搭配 is。'],
      ['There are 复数', 'There ___ two pandas in the zoo.', ['are', 'is', 'am', 'has'], 0, 'There are + 复数名词', 'two pandas 是复数，选用 are。'],
      ['形容词作表语', 'The elephant is big, and the ant is ___.', ['small', 'tall', 'happy', 'room'], 0, 'big（大）的反义词是 small（小）', '前后对比，蚂蚁很小，选 small。'],
      ['一般疑问句 Is she', '— ___ she your teacher?\n— Yes, she is.', ['Is', 'Are', 'Am', 'Do'], 0, '答句有 she is → 问句用 Is she...?', '主语 she 是单数，be 动词提前用 Is。'],
      ['不可数名词 rice', 'I like to eat ___ for dinner.', ['rice', 'rices', 'a rice', 'two rice'], 0, 'rice（米饭）是不可数名词，无复数', '不可数名词直接用原形 rice。'],
      ['动词 have/has', 'A panda ___ black ears.', ['has', 'have', 'is', 'are'], 0, '单数主语“有”用 has；I/you/复数用 have', 'A panda 是第三人称单数，表示“有”选 has。'],
      ['祈使句礼貌用语', 'Please ___ the door. It is cold.', ['close', 'closes', 'closing', 'to close'], 0, 'Please + 动词原形', '祈使句礼貌请求，后接动词原形 close。'],
      ['名词复数 friends', 'We are good ___.', ['friends', 'friend', 'a friend', 'friendly'], 0, '主语 We（我们）对应复数名词 friends', '主语为复数 We，表语名词用复数 friends。'],
    ],
  },
  '2-2': {
    unitTitles: ['Weather Fun', 'My Clothes', 'Go by Bus', 'Days of Week', 'Daily Actions', 'Morning Routine', 'Study Skills', 'Play Together'],
    focusSummary: '星期、天气、服饰与交通方式 · Let’s 与日常高频动作动词',
    words: [
      ['sunny', '/ˈsʌni/', 'adj.', '晴朗的', 'It is warm and sunny today.', '今天温暖又晴朗。', 'sun 双写 n 加 y → sunny。'],
      ['rainy', '/ˈreɪni/', 'adj.', '多雨的', 'Take an umbrella on a rainy day.', '下雨天记得带伞。', 'rain（雨）+ y → rainy（下雨的）。'],
      ['windy', '/ˈwɪndi/', 'adj.', '有风的', 'It is windy. Let us fly a kite.', '起风了，我们去放风筝吧。', 'wind（风）+ y → windy。'],
      ['coat', '/kəʊt/', 'n.', '外套', 'Put on your warm coat.', '穿上你的暖和外套。', 'oa 组合发 /əʊ/：coat, boat, goat。'],
      ['dress', '/dres/', 'n.', '连衣裙', 'She wears a pretty pink dress.', '她穿着一条漂亮的粉红连衣裙。', '复数加 es：dresses。'],
      ['shoes', '/ʃuːz/', 'n.', '鞋（复数）', 'My new shoes are clean.', '我的新鞋很干净。', '鞋通常成双出现，常用复数 shoes。'],
      ['bus', '/bʌs/', 'n.', '公共汽车', 'I go to school by bus.', '我乘公交车去上学。', '固定搭配：by bus（乘公交，中间不加 the）。'],
      ['bike', '/baɪk/', 'n.', '自行车', 'He rides his bike in the park.', '他在公园里骑自行车。', '短语 ride a bike / by bike。'],
      ['train', '/treɪn/', 'n.', '火车', 'The fast train is coming.', '快速火车来了。', 'ai 发 /eɪ/：train, rain, wait。'],
      ['morning', '/ˈmɔːnɪŋ/', 'n.', '早晨；上午', 'I read English in the morning.', '我早上读英语。', '固定搭配：in the morning。'],
      ['night', '/naɪt/', 'n.', '夜晚', 'Good night! Sweet dreams.', '晚安！做个好梦。', 'igh 发 /aɪ/，短语 at night。'],
      ['Monday', '/ˈmʌndeɪ/', 'n.', '星期一', 'We have music on Monday.', '我们星期一有音乐课。', '星期词首字母永远大写！前面用介词 on。'],
      ['Sunday', '/ˈsʌndeɪ/', 'n.', '星期日', 'I visit my grandma on Sunday.', '我星期日去看望奶奶。', 'Sun（太阳）+ day = 星期日，前面用 on。'],
      ['wash', '/wɒʃ/', 'v.', '洗', 'Wash your hands before meals.', '饭前要洗手。', '短语 wash my face / wash hands。'],
      ['sleep', '/sliːp/', 'v.', '睡觉', 'Go to sleep early tonight.', '今晚早点睡觉。', 'ee 发长音 /iː/：s-l-ee-p。'],
      ['read', '/riːd/', 'v.', '读；阅读', 'I read a storybook every night.', '我每晚读一本故事书。', '短语 read a book（读书）。'],
      ['write', '/raɪt/', 'v.', '写', 'Write your name on the paper.', '把你的名字写在纸上。', 'w 不发音，读 /raɪt/。'],
      ['play', '/pleɪ/', 'v.', '玩；踢（球）', 'Let us play football together.', '我们一起踢足球吧。', 'ay 发 /eɪ/：play, day, say。'],
    ],
    grammar: [
      ['提建议 Let’s', 'It is sunny. Let’s ___ a kite!', ['fly', 'flies', 'flying', 'to fly'], 0, 'Let’s + 动词原形（让我们……吧）', 'Let’s 是 Let us 的缩写，后接动词原形 fly。'],
      ['交通方式 by', 'My father goes to work ___ bus.', ['by', 'on', 'in', 'with'], 0, 'by + 交通工具单数（不加冠词）：by bus / by bike', '表示乘公交用固定搭配 by bus。'],
      ['星期前介词 on', 'We have PE class ___ Monday.', ['on', 'in', 'at', 'to'], 0, '具体星期几前面一律用介词 on！', 'Monday 是星期一，搭配介词 on。'],
      ['早中晚介词 in', 'I read English ___ the morning.', ['in', 'on', 'at', 'for'], 0, '固定搭配：in the morning / afternoon / evening', '泛指上午用 in the morning。'],
      ['询问天气', '— What’s the ___ like today?\n— It’s rainy.', ['weather', 'colour', 'time', 'day'], 0, '问天气句型：What’s the weather like?', '回答是 rainy，说明问天气 weather。'],
      ['复数鞋 shoes', 'My new shoes ___ white and blue.', ['are', 'is', 'am', 'be'], 0, 'shoes 是复数主语，搭配 be 动词 are', '成双物品 shoes 作主语谓语用 are。'],
      ['穿戴短语 Put on', 'It is windy outside. ___ on your coat.', ['Put', 'Puts', 'Putting', 'To put'], 0, '祈使句用动词原形：Put on（穿上）', '提醒穿上外套用原形 Put。'],
      ['夜晚介词 at', 'We can see bright stars ___ night.', ['at', 'on', 'to', 'by'], 0, '固定搭配：at night（在夜晚）', 'night 前无 the 时用介词 at。'],
      ['一般疑问句 Can you', '— Can you ___ your name?\n— Yes, I can.', ['write', 'writes', 'writing', 'wrote'], 0, 'Can 引导的疑问句中实义动词用原形', 'Can 后直接跟原形 write。'],
    ],
  },

  // ==================== 小学三年级 ====================
  '3-1': {
    unitTitles: ['Hello & Stationery', 'Colours Around Us', 'Look at Me', 'We Love Animals', 'Let’s Eat!', 'Happy Birthday!', 'My Family', 'School Life'],
    focusSummary: '小学三年级起点核心词 · 文具、颜色、动物、饮食、数字与礼貌请求',
    words: [
      ['pencil', '/ˈpensl/', 'n.', '铅笔', 'I draw a star with my pencil.', '我用铅笔画了一颗星。', 'pen（钢笔）延伸词：pen-cil。'],
      ['eraser', '/ɪˈreɪzə(r)/', 'n.', '橡皮', 'May I borrow an eraser?', '我可以借一块橡皮吗？', '元音音素开头，必须用 an eraser！'],
      ['ruler', '/ˈruːlə(r)/', 'n.', '尺子', 'I have a long ruler.', '我有一把长尺子。', 'rule（规则/尺）+ r → ruler。'],
      ['crayon', '/ˈkreɪən/', 'n.', '蜡笔', 'Colour the tree with a green crayon.', '用绿蜡笔给树涂色。', '音节拼读：cray-on。'],
      ['green', '/ɡriːn/', 'adj./n.', '绿色的；绿色', 'Spring makes the grass green.', '春天让小草变绿。', 'ee 发长音 /iː/：g-r-ee-n。'],
      ['yellow', '/ˈjeləʊ/', 'adj./n.', '黄色的；黄色', 'The school bus is yellow.', '校车是黄色的。', '注意双写 l：yel-low。'],
      ['orange', '/ˈɒrɪndʒ/', 'n./adj.', '橙子；橙色的', 'I like sweet orange juice.', '我喜欢喝甜橙汁。', '元音开头：an orange。'],
      ['elephant', '/ˈelɪfənt/', 'n.', '大象', 'The elephant has a long nose.', '大象有一个长鼻子。', 'ph 组合发 /f/ 音！an elephant。'],
      ['monkey', '/ˈmʌŋki/', 'n.', '猴子', 'The clever monkey likes bananas.', '聪明的猴子喜欢吃香蕉。', '复数直接加 s：monkeys（不改 y）。'],
      ['rabbit', '/ˈræbɪt/', 'n.', '兔子', 'The white rabbit jumps fast.', '白兔跳得很快。', '双写 b：rab-bit。'],
      ['water', '/ˈwɔːtə(r)/', 'n.', '水', 'Can I have some water, please?', '请问我能喝点水吗？', '不可数名词，不能加 s。'],
      ['juice', '/dʒuːs/', 'n.', '果汁', 'Have some fresh apple juice.', '喝点新鲜苹果汁吧。', '不可数名词，ui 发 /uː/。'],
      ['egg', '/eɡ/', 'n.', '鸡蛋', 'I eat an egg every morning.', '我每天早上吃一个鸡蛋。', '元音开头：an egg；复数 eggs。'],
      ['noodles', '/ˈnuːdlz/', 'n.', '面条', 'My grandma cooks beef noodles.', '奶奶做牛肉面。', '通常用复数形式 noodles。'],
      ['school', '/skuːl/', 'n.', '学校', 'I love my clean school.', '我爱我干净的学校。', 'ch 在此发 /k/ 音，go to school。'],
      ['family', '/ˈfæmɪli/', 'n.', '家庭；家人', 'I have a warm family.', '我有一个温暖的家庭。', '记忆口诀：Father And Mother I Love You!'],
      ['brother', '/ˈbrʌðə(r)/', 'n.', '兄；弟', 'My brother plays basketball well.', '我的哥哥篮球打得很好。', 'th 发浊音 /ð/，类似 mother/father。'],
      ['sister', '/ˈsɪstə(r)/', 'n.', '姐；妹', 'My little sister can sing songs.', '我的妹妹会唱歌。', 'sis-ter，对称记忆 brother。'],
    ],
    grammar: [
      ['元音前用 an', 'I have ___ eraser and a ruler.', ['an', 'a', 'two', 'some'], 0, 'eraser 以元音音素 /ɪ/ 开头 → 必用 an！', '单数可数名词元音音素开头用 an eraser。'],
      ['礼貌请求 Can I have', '— Can I have ___ water, please?\n— Sure. Here you are.', ['some', 'a', 'an', 'many'], 0, '委婉请求希望得到肯定回答，疑问句也用 some！', 'water 不可数，请求用语中搭配 some。'],
      ['询问年龄 How old', '— ___ old are you?\n— I’m nine years old.', ['How', 'What', 'Who', 'Where'], 0, '问年龄固定句型：How old are you?', '答句是九岁，疑问词选 How。'],
      ['初次见面用语', '— Nice to meet you!\n— ___', ['Nice to meet you, too!', 'I’m ten.', 'Here you are.', 'Thank you.'], 0, 'Nice to meet you → 回应 Nice to meet you, too!', '初次见面礼貌回礼。'],
      ['介绍家人 This is', 'Mum, ___ is my new classmate, Mike.', ['this', 'it', 'these', 'they'], 0, '向他人介绍某人固定用 This is...', '英文中介绍人物用 This is，不用 He is。'],
      ['肯定表达 I have', 'Look! I ___ a funny monkey toy.', ['have', 'has', 'am', 'is'], 0, '第一人称 I 表示“拥有”用 have', 'I have + 名词。'],
      ['an elephant 搭配', 'Look at that big animal. It’s ___ elephant.', ['an', 'a', 'the', 'two'], 0, 'elephant 以元音音素 /e/ 开头，用 an', '不定冠词选 an。'],
      ['感谢回应', '— Here is some juice for you.\n— Thank you!\n— ___', ['You’re welcome.', 'Me too.', 'Goodbye.', 'I like it.'], 0, '收到 Thank you → 礼貌回答 You’re welcome.', '表示“不客气”的标准表达。'],
      ['How many 复数', '— How many ___ do you have?\n— Five.', ['crayons', 'crayon', 'a crayon', 'water'], 0, 'How many 后必须接可数名词复数', 'crayons 为可数复数形式。'],
    ],
  },
  '3-2': {
    unitTitles: ['Welcome Back', 'My Family Tree', 'At the Zoo', 'Where Is My Car?', 'Do You Like Pears?', 'How Many?', 'Around the World', 'Fun Numbers'],
    focusSummary: '国家来源、外貌描述、方位介词 (in/on/under/behind) 与 11–20 数字',
    words: [
      ['China', '/ˈtʃaɪnə/', 'n.', '中国', 'I am from Beijing, China.', '我来自中国北京。', '国家名首字母必须大写！'],
      ['Canada', '/ˈkænədə/', 'n.', '加拿大', 'My pen pal lives in Canada.', '我的笔友住在加拿大。', '音节划分：Ca-na-da。'],
      ['student', '/ˈstjuːdnt/', 'n.', '学生', 'He is a clever student.', '他是一名聪明的学生。', 'stu-dent，对应 teacher。'],
      ['grandfather', '/ˈɡrænfɑːðə(r)/', 'n.', '祖父；外祖父', 'My grandfather loves drinking tea.', '我的爷爷喜欢喝茶。', 'grand + father = 祖父，口语常用 grandpa。'],
      ['woman', '/ˈwʊmən/', 'n.', '成年女子；女人', 'Who is that kind woman?', '那位和蔼的女士是谁？', '高频不规则复数：women！'],
      ['long', '/lɒŋ/', 'adj.', '长的', 'The monkey has a long tail.', '猴子有一条长尾巴。', '反义词 short（短的）。'],
      ['thin', '/θɪn/', 'adj.', '瘦的', 'The tall giraffe looks thin.', '高高的长颈鹿看起来很瘦。', 'th 发清辅音 /θ/，反义词 fat。'],
      ['under', '/ˈʌndə(r)/', 'prep.', '在……下面', 'Your ball is under the chair.', '你的球在椅子下面。', '核心方位介词：in / on / under。'],
      ['behind', '/bɪˈhaɪnd/', 'prep.', '在……后面', 'The cat is hiding behind the door.', '小猫藏在门后面。', '反义短语 in front of（在……前面）。'],
      ['desk', '/desk/', 'n.', '书桌', 'Put your pencil box on the desk.', '把铅笔盒放在书桌上。', '书桌用 desk，餐桌常用 table。'],
      ['pear', '/peə(r)/', 'n.', '梨', 'Do you like sweet pears?', '你喜欢吃甜梨吗？', 'ear 在此发 /eə/，同音词 pair（一双）。'],
      ['grape', '/ɡreɪp/', 'n.', '葡萄', 'Purple grapes taste great.', '紫葡萄味道棒极了。', 'a_e 发 /eɪ/，常用复数 grapes。'],
      ['strawberry', '/ˈstrɔːbəri/', 'n.', '草莓', 'I want to eat fresh strawberries.', '我想吃新鲜草莓。', '辅音+y 结尾变复数：strawberries！'],
      ['watermelon', '/ˈwɔːtəmelən/', 'n.', '西瓜', 'Watermelon is sweet in summer.', '夏天的西瓜很甜。', '合成词：water（水）+ melon（瓜）！'],
      ['eleven', '/ɪˈlevn/', 'num.', '十一', 'There are eleven birds in the sky.', '天空中有十一只鸟。', '11 特殊拼写：e-le-ven。'],
      ['fifteen', '/ˌfɪfˈtiːn/', 'num.', '十五', 'Five and ten makes fifteen.', '五加十等于十五。', '注意不是 fiveteen，而是 fifteen！'],
      ['twenty', '/ˈtwenti/', 'num.', '二十', 'I have twenty colourful stickers.', '我有二十张彩色贴纸。', '整十数以 -ty 结尾：twen-ty。'],
      ['beautiful', '/ˈbjuːtɪfl/', 'adj.', '美丽的', 'Look at the beautiful kites!', '看那些美丽的风筝！', '词根 beauty 变 y 为 i 加 ful。'],
    ],
    grammar: [
      ['询问国籍来源', '— Where are you ___?\n— I’m from China.', ['from', 'in', 'at', 'to'], 0, 'be from = 来自……', '询问来自哪里用 Where are you from?'],
      ['第三人称 has', 'The elephant ___ a long nose and big ears.', ['has', 'have', 'is', 'are'], 0, '单数主语“长着/拥有”用 has', 'The elephant 是单数，动词选 has。'],
      ['方位介词 under', 'My cap is not on the desk. It’s ___ the chair.', ['under', 'from', 'to', 'like'], 0, '在椅子下面用方位介词 under', '根据句意“不在桌上，在椅子下”，选 under。'],
      ['询问人物 Who', '— ___ is that woman?\n— She is my mother.', ['Who', 'What', 'Where', 'How'], 0, '问“是谁”用疑问词 Who', '回答是人物“我妈妈”，问句用 Who。'],
      ['一般疑问句 Is it', '— Is it in your toy box?\n— No, ___.', ['it isn’t', 'it is', 'they aren’t', 'I don’t'], 0, 'Is it 否定回答固定为 No, it isn’t.', '前后主语和否定形式保持一致。'],
      ['表达不喜欢', 'I ___ like grapes, but I like pears.', ['don’t', 'doesn’t', 'am not', 'isn’t'], 0, 'I 的行为动词否定用 don’t + 动词原形', '主语为 I，实义动词 like 的否定借助 don’t。'],
      ['y 结尾名词复数', 'I would like five ___.', ['strawberries', 'strawberry', 'strawberrys', 'a strawberry'], 0, '辅音字母 + y 结尾变复数：改 y 为 i 加 es！', 'strawberry 的复数是 strawberries。'],
      ['不规则复数 women', 'Those two ___ are our English teachers.', ['women', 'woman', 'womans', 'a woman'], 0, 'woman 的复数是不规则变化 women！', 'two 后用复数 women。'],
      ['数字加法表达', 'Ten and five makes ___.', ['fifteen', 'fiveteen', 'fifty', 'fourteen'], 0, '15 拼作 fifteen（50 才是 fifty）', '10 + 5 = 15，选 fifteen。'],
    ],
  },

  // ==================== 小学四年级 ====================
  '4-1': {
    unitTitles: ['My Classroom', 'My Schoolbag', 'My Friends', 'My Home', 'Dinner’s Ready', 'Meet My Family', 'Smart Study', 'Future Jobs'],
    focusSummary: '教室、房间、餐饮点单 (Would you like) 与职业询问',
    words: [
      ['classroom', '/ˈklɑːsruːm/', 'n.', '教室', 'Let us clean our classroom together.', '我们一起打扫教室吧。', '合成词：class（班级）+ room（房间）。'],
      ['window', '/ˈwɪndəʊ/', 'n.', '窗户', 'Please open the window for fresh air.', '请打开窗户透透气。', 'ow 发 /əʊ/：win-dow。'],
      ['blackboard', '/ˈblækbɔːd/', 'n.', '黑板', 'Look at the new words on the blackboard.', '看黑板上的新单词。', '合成词：black（黑）+ board（板）。'],
      ['computer', '/kəmˈpjuːtə(r)/', 'n.', '计算机；电脑', 'There is a computer on the teacher’s desk.', '讲台上有一台电脑。', '音节拆分：com-pu-ter。'],
      ['notebook', '/ˈnəʊtbʊk/', 'n.', '笔记本', 'I write down tips in my notebook.', '我把要点记在笔记本里。', '合成词：note（笔记）+ book（本子）。'],
      ['friendly', '/ˈfrendli/', 'adj.', '友好的', 'Our new classmate is very friendly.', '我们的新同学非常友好。', 'friend + ly 是形容词（不是副词！）。'],
      ['quiet', '/ˈkwaɪət/', 'adj.', '安静的', 'Please be quiet in the library.', '在图书馆请保持安静。', '区分 quiet（安静的）vs quite（相当）。'],
      ['glasses', '/ˈɡlɑːsɪz/', 'n.', '眼镜', 'He is tall and wears blue glasses.', '他个子高，戴着蓝色眼镜。', '表示眼镜必须用复数 glasses。'],
      ['bedroom', '/ˈbedruːm/', 'n.', '卧室', 'My bed is in the small bedroom.', '我的床在小卧室里。', '合成词：bed + room。'],
      ['kitchen', '/ˈkɪtʃɪn/', 'n.', '厨房', 'Mum is cooking soup in the kitchen.', '妈妈正在厨房煮汤。', 'tch 发 /tʃ/：kit-chen。'],
      ['bathroom', '/ˈbɑːθruːm/', 'n.', '浴室；洗手间', 'Go to the bathroom and wash your face.', '去洗手间洗把脸吧。', 'bath（洗澡）+ room。'],
      ['sofa', '/ˈsəʊfə/', 'n.', '沙发', 'My cat sleeps on the soft sofa.', '我的猫睡在柔软的沙发上。', '音译词：so-fa。'],
      ['chopsticks', '/ˈtʃɒpstɪks/', 'n.', '筷子', 'I can use chopsticks very well.', '我会熟练使用筷子。', '筷子成双使用，必用复数 chopsticks。'],
      ['bowl', '/bəʊl/', 'n.', '碗', 'Pass me a bowl of noodles, please.', '请递给我一碗面条。', '短语 a bowl of...（一碗……）。'],
      ['soup', '/suːp/', 'n.', '汤', 'Would you like some chicken soup?', '你想喝点鸡汤吗？', '不可数名词，ou 发 /uː/。'],
      ['doctor', '/ˈdɒktə(r)/', 'n.', '医生', 'My aunt is a helpful doctor.', '我的阿姨是一名乐于助人的医生。', '结尾是 -or，不是 -er！'],
      ['driver', '/ˈdraɪvə(r)/', 'n.', '司机', 'The bus driver is very careful.', '这位公交车司机非常细心。', 'drive（驾驶）+ r = driver。'],
      ['farmer', '/ˈfɑːmə(r)/', 'n.', '农民', 'The farmer grows fresh vegetables.', '农民伯伯种植新鲜蔬菜。', 'farm（农场）+ er = farmer。'],
    ],
    grammar: [
      ['提议 Let me', 'Let ___ clean the blackboard.', ['me', 'I', 'my', 'he'], 0, 'Let 后必须接人称代词宾格（me / us / him）！', 'Let 是动词，后面接宾格 me。'],
      ['物主代词 his/her', 'He is my friend. ___ name is Zhang Peng.', ['His', 'Her', 'He', 'She'], 0, '男孩的“他的”用形容词性物主代词 His', '前句主语为 He，修饰 name 用 His。'],
      ['单复数疑问 Are they', '— Are the keys on the table?\n— No, ___.', ['they aren’t', 'it isn’t', 'they are', 'there aren’t'], 0, 'Are they 否定回答用 No, they aren’t.', 'keys 为复数，用 they 指代。'],
      ['点餐 Would you like', '— Would you like some beef soup?\n— ___.', ['Yes, please.', 'Yes, I do.', 'No, I can’t.', 'I’m fine.'], 0, 'Would you like...? 肯定答 Yes, please. / 否定答 No, thanks.', '委婉提供食物的标准礼貌回应。'],
      ['询问职业', '— What’s your uncle’s ___?\n— He is a doctor.', ['job', 'name', 'colour', 'age'], 0, '问职业句型：What’s sb.’s job?', '回答是医生，问的是职业 job。'],
      ['复数用品 chopsticks', 'I can use ___ for noodles.', ['chopsticks', 'a chopstick', 'chopstick', 'soup'], 0, 'chopsticks 筷子成对出现，固定用复数', '选复数 chopsticks。'],
      ['询问位置复数', '— Where ___ my glasses?\n— They are near the phone.', ['are', 'is', 'am', 'do'], 0, 'glasses（眼镜）作主语视为复数，配 are', '答句也是 They are，问句必用 are。'],
      ['How many people', 'How many ___ are there in your family?', ['people', 'peoples', 'a people', 'person is'], 0, 'people 本身就是复数概念，不加 s！', '询问家庭成员数用 How many people。'],
      ['外貌描述 has', 'She is quiet and ___ long hair.', ['has', 'have', 'is', 'are'], 0, '描述“留着长发/戴眼镜”用 have/has', '主语 She 为三单，选用 has。'],
    ],
  },
  '4-2': {
    unitTitles: ['My School', 'What Time Is It?', 'Weather Report', 'At the Farm', 'My Clothes', 'Shopping Day', 'Daily Schedule', 'Smart Buyer'],
    focusSummary: '时间表达 (It’s time for/to)、学校设施、农场动植物、物主疑问 Whose 与购物询价',
    words: [
      ['library', '/ˈlaɪbrəri/', 'n.', '图书馆', 'The library is on the second floor.', '图书馆在二楼。', '注意拼写 li-bra-ry，不要漏掉第一个 r！'],
      ['playground', '/ˈpleɪɡraʊnd/', 'n.', '操场', 'We play football on the playground.', '我们在操场上踢足球。', '合成词：play + ground。'],
      ['breakfast', '/ˈbrekfəst/', 'n.', '早餐', 'It is 7:00. Time for breakfast!', '七点了，该吃早餐了！', 'break（打破）+ fast（斋戒）= 早餐。'],
      ['lunch', '/lʌntʃ/', 'n.', '午餐', 'We have rice and chicken for lunch.', '我们午餐吃米饭和鸡肉。', '三餐前通常不加冠词：have lunch。'],
      ['cloudy', '/ˈklaʊdi/', 'adj.', '多云的', 'It is cool and cloudy in Beijing.', '北京凉爽多云。', 'cloud（云）+ y → cloudy。'],
      ['snowy', '/ˈsnəʊi/', 'adj.', '下雪的', 'Kids make snowmen on snowy days.', '孩子们在下雪天堆雪人。', 'snow（雪）+ y → snowy。'],
      ['warm', '/wɔːm/', 'adj.', '温暖的', 'Spring is warm and green.', '春天温暖又翠绿。', 'ar 在 w 后发 /ɔː/。'],
      ['cool', '/kuːl/', 'adj.', '凉爽的；酷的', 'Autumn evenings feel very cool.', '秋天的傍晚非常凉爽。', '反义词 warm（温暖的）。'],
      ['tomato', '/təˈmɑːtəʊ/', 'n.', '西红柿', 'These red tomatoes are juicy.', '这些红西红柿汁水饱满。', '有生命的 o 结尾复数加 es：tomatoes！'],
      ['potato', '/pəˈteɪtəʊ/', 'n.', '土豆；马铃薯', 'I like mashed potatoes.', '我喜欢吃土豆泥。', '同上复数加 es：potatoes！'],
      ['carrot', '/ˈkærət/', 'n.', '胡萝卜', 'Rabbits love eating fresh carrots.', '兔子爱吃新鲜胡萝卜。', '双写 r：car-rot。'],
      ['sheep', '/ʃiːp/', 'n.', '绵羊', 'There are ten sheep on the farm.', '农场上有十只绵羊。', '超级高频考点：单复数同形（ten sheep，绝不加 s！）'],
      ['horse', '/hɔːs/', 'n.', '马', 'The brown horse runs fast.', '那匹棕色的马跑得很快。', '区分 horse（马）vs house（房子）。'],
      ['jacket', '/ˈdʒækɪt/', 'n.', '夹克衫', 'Whose blue jacket is this?', '这是谁的蓝色夹克？', '音译词：jack-et。'],
      ['sweater', '/ˈswetə(r)/', 'n.', '毛衣', 'Wear a sweater when it is cool.', '天凉时穿件毛衣。', 'ea 发短音 /e/：swea-ter。'],
      ['umbrella', '/ʌmˈbrelə/', 'n.', '雨伞', 'Take an umbrella with you.', '随身带把雨伞。', '元音开头：an umbrella！'],
      ['scarf', '/skɑːf/', 'n.', '围巾', 'This red scarf is very pretty.', '这条红围巾非常漂亮。', '复数 scarves 或 scarfs。'],
      ['cheap', '/tʃiːp/', 'adj.', '便宜的', 'That pair of gloves is cheap.', '那副手套很便宜。', '反义词 expensive（昂贵的）。'],
    ],
    grammar: [
      ['It’s time for vs to', 'It’s 8:00 a.m. It’s time ___ English class.', ['for', 'to', 'in', 'at'], 0, 'It’s time for + 名词；It’s time to + 动词原形！', 'English class 是名词短语，必须用介词 for。'],
      ['It’s time to do', 'It’s 9:30 p.m. It’s time ___ to bed.', ['to go', 'for go', 'going', 'goes'], 0, 'It’s time to + 动词原形', 'go 是动词，前面用不定式符号 to。'],
      ['单复同形 sheep', 'Look! There are twelve ___ on the hill.', ['sheep', 'sheeps', 'a sheep', 'sheepes'], 0, 'sheep 单复数同形，绝对不能加 s！', 'twelve 后仍用 sheep。'],
      ['o 结尾复数 tomatoes', 'Are those ___ fresh?', ['tomatoes', 'tomatos', 'tomato', 'a tomato'], 0, 'tomato / potato 复数加 -es！', 'those 表复数，选 tomatoes。'],
      ['询问归属 Whose', '— ___ sweater is this?\n— It’s Sarah’s.', ['Whose', 'Who', 'What', 'Where'], 0, '问“谁的”用疑问词 Whose + 名词', '答句为所有格 Sarah’s，问句选 Whose。'],
      ['询问价格 How much', '— ___ is this scarf?\n— It’s 35 yuan.', ['How much', 'How many', 'How old', 'What time'], 0, '问价格固定用 How much is/are...?', '回答是价格 35 yuan，选用 How much。'],
      ['楼层介词 on', 'The computer room is ___ the second floor.', ['on', 'in', 'at', 'under'], 0, '在几楼固定用介词 on + the + 序数词 + floor', '在二楼表达为 on the second floor。'],
      ['指示代词复数', '— What are ___?\n— They are carrots.', ['these', 'this', 'that', 'it'], 0, '谓语动词是 are，指示代词用复数 these/those', '选复数 these。'],
      ['an umbrella 搭配', 'It’s rainy. Please take ___ umbrella.', ['an', 'a', 'some', 'two'], 0, 'umbrella 以元音音素 /ʌ/ 开头，用 an', '不定冠词用 an。'],
    ],
  },

  // ==================== 小学五年级 ====================
  '5-1': {
    unitTitles: ['What’s He Like?', 'My Week', 'What Would You Like?', 'What Can You Do?', 'There Is a Big Bed', 'In a Nature Park', 'Healthy Habits', 'Weekend Fun'],
    focusSummary: '性格描写、课程与周末安排、饮食偏好、才艺 (play+球类/乐器) 与 There be 疑问',
    words: [
      ['polite', '/pəˈlaɪt/', 'adj.', '有礼貌的', 'He is polite and always says thank you.', '他很有礼貌，总是说谢谢。', '反义词 impolite（不礼貌的）。'],
      ['helpful', '/ˈhelpfl/', 'adj.', '愿意帮忙的；有用的', 'She is very helpful at home.', '她在家里非常勤快爱帮忙。', 'help + ful 构成形容词。'],
      ['strict', '/strɪkt/', 'adj.', '严厉的', 'Our maths teacher is strict but kind.', '我们的数学老师严厉但和蔼。', '搭配 be strict with sb.。'],
      ['clever', '/ˈklevə(r)/', 'adj.', '聪明的', 'The clever boy solved the puzzle fast.', '这个聪明的男孩很快解开了谜题。', '近义词 smart / bright。'],
      ['weekend', '/ˌwiːkˈend/', 'n.', '周末', 'I often read books on the weekend.', '我周末经常读书。', 'week（周）+ end（末尾）= 周末。'],
      ['homework', '/ˈhəʊmwɜːk/', 'n.', '家庭作业', 'Finish your homework before dinner.', '晚饭前完成家庭作业。', '不可数名词！不能加 s（do homework）。'],
      ['delicious', '/dɪˈlɪʃəs/', 'adj.', '美味的', 'The Beijing roast duck is delicious.', '北京烤鸭真美味。', '音节拆分：de-li-cious。'],
      ['fresh', '/freʃ/', 'adj.', '新鲜的', 'We eat fresh fruit every day.', '我们每天吃新鲜水果。', 'fresh air（新鲜空气）/ fresh vegetables。'],
      ['healthy', '/ˈhelθi/', 'adj.', '健康的', 'Vegetables and exercise keep us healthy.', '蔬菜和运动让我们保持健康。', 'health（名词）+ y → healthy（形容词）。'],
      ['sweet', '/swiːt/', 'adj.', '含糖的；甜的', 'Don’t eat too much sweet food.', '不要吃太多甜食。', 'ee 发 /iː/，还可作名词“糖果”。'],
      ['dance', '/dɑːns/', 'v./n.', '跳舞', 'She can dance well at the party.', '她在派对上舞跳得很好。', 'dance + r = dancer（舞者）。'],
      ['cartoon', '/kɑːˈtuːn/', 'n.', '漫画；动画片', 'He likes to draw funny cartoons.', '他喜欢画有趣的漫画。', 'oo 发 /uː/：car-toon。'],
      ['between', '/bɪˈtwiːn/', 'prep.', '在……中间', 'The ball is between the two boxes.', '球在两个盒子中间。', '常搭配 between A and B。'],
      ['above', '/əˈbʌv/', 'prep.', '在……上面', 'There is a light above the desk.', '书桌上方有一盏灯。', '不接触表面在上方用 above，接触用 on。'],
      ['forest', '/ˈfɒrɪst/', 'n.', '森林', 'There is a quiet forest near the village.', '村庄附近有一片宁静的森林。', '区分 forest（森林）vs tree（树）。'],
      ['river', '/ˈrɪvə(r)/', 'n.', '河；江', 'A clean river runs through the park.', '一条清澈的小河穿过公园。', '搭配 by the river（在河边）。'],
      ['mountain', '/ˈmaʊntən/', 'n.', '高山；山岳', 'We climbed a high mountain last week.', '上周我们爬了一座高山。', 'ou 发 /aʊ/，短语 climb mountains。'],
      ['bridge', '/brɪdʒ/', 'n.', '桥', 'There is an old stone bridge over the river.', '河上有一座古老的石桥。', 'dge 发 /dʒ/：bridge, fridge。'],
    ],
    grammar: [
      ['询问性格外貌', '— What’s your new English teacher ___?\n— She is kind and helpful.', ['like', 'look', 'is', 'do'], 0, 'What’s sb. like?（某人是什么样的人？）', '固定句型中的 like 是介词“像……一样”。'],
      ['play 球类 vs 乐器', 'I can play ___ basketball and play ___ pipa.', ['/; the', 'the; /', 'the; the', 'a; a'], 0, 'play + 球类（不加 the）；play + the + 乐器（必加 the）！', 'basketball 零冠词，乐器 pipa 前必须加 the。'],
      ['some vs any', 'Are there ___ tall buildings in the nature park?', ['any', 'some', 'a', 'an'], 0, '疑问句/否定句表示“一些”通常用 any', 'There be 一般疑问句中用 any。'],
      ['不可数 homework', 'I always do my ___ on Saturday morning.', ['homework', 'homeworks', 'a homework', 'many homework'], 0, 'homework 是不可数名词，不能加 s！', '选原形 homework。'],
      ['There be 疑问回答', '— Is there a lake in the forest?\n— Yes, ___.', ['there is', 'it is', 'there are', 'is there'], 0, 'Is there...? 肯定回答用 Yes, there is.', 'There be 问句必须用 there 回应，不能用 it！'],
      ['介词 between', 'The library is ___ the gym and the dining hall.', ['between', 'on', 'under', 'in'], 0, '固定搭配：between A and B（在 A 和 B 之间）', '后有 and 连接两地，选用 between。'],
      ['There be 就近原则', 'There ___ a desk and two chairs in my room.', ['is', 'are', 'am', 'have'], 0, 'There be 遵循就近原则：看离 be 最近的名词！', '离 be 最近的是单数 a desk，故用 is。'],
      ['What would you like to do', '— What would you like ___?\n— Tea, please.', ['to drink', 'drink', 'drinking', 'drinks'], 0, 'would like to do sth.（想要做某事）', '后面是茶，搭配 to drink。'],
      ['频率表达 on weekends', 'He often ___ football on the weekend.', ['plays', 'play', 'playing', 'to play'], 0, '主语 He 是三单，一般现在时动词加 -s', '选 plays。'],
    ],
  },
  '5-2': {
    unitTitles: ['My Day', 'My Favourite Season', 'My School Calendar', 'When Is the Art Show?', 'Whose Dog Is It?', 'Work Quietly!', 'Four Seasons', 'Festivals & Dates'],
    focusSummary: '四季与月份、序数词、名词性物主代词 (mine/yours) 与现在进行时 (be + V-ing)',
    words: [
      ['exercise', '/ˈeksəsaɪz/', 'n./v.', '锻炼；练习', 'We do morning exercises at 8:00.', '我们八点做早操。', '体操/练习可数，体育锻炼不可数。'],
      ['usually', '/ˈjuːʒuəli/', 'adv.', '通常地', 'I usually get up at 6:40 a.m.', '我通常早上六点四十起床。', '频度副词，标志一般现在时。'],
      ['always', '/ˈɔːlweɪz/', 'adv.', '总是；一直', 'She always helps her classmates.', '她总是帮助同学们。', '频率 100%，位于 be 动词后、实义动词前。'],
      ['spring', '/sprɪŋ/', 'n.', '春天', 'Spring is warm with green trees.', '春天温暖，绿树成荫。', '季节前用介词 in：in spring。'],
      ['summer', '/ˈsʌmə(r)/', 'n.', '夏天', 'I can go swimming in summer.', '我可以在夏天去游泳。', '双写 m：sum-mer。'],
      ['autumn', '/ˈɔːtəm/', 'n.', '秋天', 'Leaves turn golden in autumn.', '秋天树叶变成金黄色。', '末尾 n 不发音！美式也常用 fall。'],
      ['winter', '/ˈwɪntə(r)/', 'n.', '冬天', 'It often snows in winter.', '冬天经常下雪。', '四季：spring / summer / autumn / winter。'],
      ['picnic', '/ˈpɪknɪk/', 'n.', '野餐', 'Let us go on a picnic this Sunday.', '这个周日我们去野餐吧。', '短语 go on a picnic（去野餐）。'],
      ['January', '/ˈdʒænjuəri/', 'n.', '一月', 'New Year’s Day is in January.', '元旦在一月。', '月份首字母必大写，简写 Jan.。'],
      ['October', '/ɒkˈtəʊbə(r)/', 'n.', '十月', 'China’s National Day is in October.', '中国国庆节在十月。', '简写 Oct.，月份前用介词 in。'],
      ['festival', '/ˈfestɪvl/', 'n.', '节日', 'Mid-Autumn Festival is in autumn.', '中秋节在秋天。', '音节拆分：fes-ti-val。'],
      ['first', '/fɜːst/', 'num.', '第一（的）', 'June 1st is Children’s Day.', '六月一日是儿童节。', '基数词 one → 序数词 first (1st)。'],
      ['second', '/ˈsekənd/', 'num.', '第二（的）', 'Our classroom is on the second floor.', '我们的教室在二楼。', '基数词 two → 序数词 second (2nd)。'],
      ['third', '/θɜːd/', 'num.', '第三（的）', 'He won third place in the race.', '他在比赛中获得了第三名。', '基数词 three → 序数词 third (3rd)。'],
      ['mine', '/maɪn/', 'pron.', '我的（东西）', 'The blue picture is mine.', '那幅蓝色的画是我的。', '名词性物主代词：mine = my + 名词！'],
      ['yours', '/jɔːz/', 'pron.', '你的；你们的', 'Is this yellow storybook yours?', '这本黄色故事书是你的吗？', 'yours = your + 名词，后面不再加名词。'],
      ['climbing', '/ˈklaɪmɪŋ/', 'v.', '正在攀登', 'Look! The panda is climbing the tree.', '看！熊猫正在爬树。', 'climb 中 b 不发音，加 ing 变现在分词。'],
      ['quietly', '/ˈkwaɪətli/', 'adv.', '小声地；安静地', 'Please work quietly in the classroom.', '请在教室里安静地学习。', '形容词 quiet + ly 变副词修饰动词。'],
    ],
    grammar: [
      ['月份 vs 具体日期', 'China’s National Day is ___ October 1st.', ['on', 'in', 'at', 'to'], 0, '只有月份用 in；精确到“某月某日”必用 on！', 'October 1st 是具体日期，必须用 on。'],
      ['名词性物主代词', 'This storybook is not Tom’s. It is ___.', ['mine', 'my', 'I', 'me'], 0, '后面没有名词时，用名词性物主代词 mine (= my book)！', '空后无名词，选用 mine。'],
      ['现在进行时标志 Look!', 'Look! The monkeys ___ the trees.', ['are climbing', 'climb', 'climbs', 'is climbing'], 0, 'Look! / Listen! → 现在进行时 (am/is/are + V-ing)', '主语 monkeys 复数，用 are climbing。'],
      ['询问最爱季节', '— ___ season do you like best?\n— Autumn.', ['Which', 'Who', 'Where', 'When'], 0, '在有限范围（四季）中选择用 Which', '问最喜欢哪个季节用 Which season。'],
      ['序数词表达日期', 'My birthday is on May ___.', ['third', 'three', 'thirteen', 'thirty'], 0, '英文日期必须用序数词（1st / 2nd / 3rd...）！', '五月三日读作 May the third，选 third。'],
      ['副词修饰动词', 'Keep your desk clean and talk ___ in the library.', ['quietly', 'quiet', 'quick', 'loud'], 0, '修饰动词 talk 要用副词 quietly', '副词修饰行为动词。'],
      ['月份介词 in', 'Summer vacation starts ___ July.', ['in', 'on', 'at', 'of'], 0, '单纯月份前面用介词 in', 'July 是月份，用 in July。'],
      ['询问时间点 When', '— ___ do you finish class in the morning?\n— At 11:40.', ['When', 'What', 'Which', 'Whose'], 0, '问“什么时候”用 When', '答句为时刻 At 11:40，选 When。'],
      ['现在进行时疑问', '— What is Amy doing?\n— She ___ to music.', ['is listening', 'listens', 'listen', 'are listening'], 0, '问句用进行时，回答保持现在进行时 is + V-ing', 'She 是单数，选 is listening。'],
    ],
  },

  // ==================== 小学六年级 ====================
  '6-1': {
    unitTitles: ['How Can I Get There?', 'Ways to Go to School', 'My Weekend Plan', 'I Have a Pen Pal', 'What Does He Do?', 'How Do You Feel?', 'City Traffic', 'Dream Careers'],
    focusSummary: '问路指路、交通规则 (must)、一般将来时 (be going to)、三单爱好与情绪建议 (should)',
    words: [
      ['hospital', '/ˈhɒspɪtl/', 'n.', '医院', 'Turn left at the science hospital.', '在医院处向左转。', '音节拆分：hos-pi-tal。'],
      ['museum', '/mjuˈziːəm/', 'n.', '博物馆', 'There is a space museum near our school.', '我们学校附近有一座航天博物馆。', '注意拼写 mu-se-um。'],
      ['bookstore', '/ˈbʊkstɔː(r)/', 'n.', '书店', 'I want to buy a comic book in the bookstore.', '我想在书店买一本漫画书。', '合成词：book + store。'],
      ['crossing', '/ˈkrɒsɪŋ/', 'n.', '十字路口', 'Turn right at the second crossing.', '在第二个十字路口向右转。', 'cross（穿过）+ ing → crossing。'],
      ['straight', '/streɪt/', 'adv.', '笔直地', 'Go straight for five minutes.', '直走五分钟。', '短语 go straight（直走），gh 不发音。'],
      ['subway', '/ˈsʌbweɪ/', 'n.', '地铁', 'Many people go to work by subway.', '很多人乘地铁上班。', '美式 subway，英式 underground。'],
      ['traffic', '/ˈtræfɪk/', 'n.', '交通', 'Pay attention to the traffic lights!', '注意看交通信号灯！', '高频短语：traffic lights / traffic rules。'],
      ['tonight', '/təˈnaɪt/', 'adv./n.', '在今晚', 'I am going to see a film tonight.', '我今晚打算看一场电影。', '将来时典型时间信号词！'],
      ['tomorrow', '/təˈmɒrəʊ/', 'adv./n.', '明天', 'We are going to visit the museum tomorrow.', '我们明天要参观博物馆。', '双写 r：to-mor-row，一般将来时标志！'],
      ['dictionary', '/ˈdɪkʃənri/', 'n.', '词典', 'Look up new words in a dictionary.', '在词典里查新单词。', '音节拆分：dic-tion-a-ry，复数 dictionaries。'],
      ['postcard', '/ˈpəʊstkɑːd/', 'n.', '明信片', 'I will send a postcard to my cousin.', '我要寄一张明信片给表哥。', 'post（邮寄）+ card（卡片）。'],
      ['hobby', '/ˈhɒbi/', 'n.', '业余爱好', 'Reading science stories is my hobby.', '读科幻故事是我的爱好。', '复数变 y 为 i 加 es：hobbies。'],
      ['puzzle', '/ˈpʌzl/', 'n.', '谜；益智游戏', 'Does he like doing word puzzles?', '他喜欢做字谜游戏吗？', '短语 do word puzzles。'],
      ['hiking', '/ˈhaɪkɪŋ/', 'n.', '远足；徒步旅行', 'My family goes hiking on sunny Sundays.', '晴朗的周日我们全家去徒步。', '固定搭配：go hiking。'],
      ['scientist', '/ˈsaɪəntɪst/', 'n.', '科学家', 'She wants to be a scientist in the future.', '她将来想成为一名科学家。', 'science（科学）→ scientist（科学家）。'],
      ['pilot', '/ˈpaɪlət/', 'n.', '飞行员', 'A pilot flies planes across the sky.', '飞行员驾驶飞机翱翔天空。', '音节拼读：pi-lot。'],
      ['coach', '/kəʊtʃ/', 'n.', '教练', 'Our football coach works at a gym.', '我们的足球教练在体育馆工作。', '复数加 es：coaches。'],
      ['worried', '/ˈwʌrid/', 'adj.', '担心的；发愁的', 'Don’t be worried. You can do it!', '别担心，你能行！', '搭配 be worried about...（担心……）。'],
    ],
    grammar: [
      ['一般将来时 be going to', 'We ___ going to visit the science museum tomorrow.', ['are', 'is', 'am', 'will'], 0, 'be going to + 动词原形（打算/计划做某事）', '主语 We 复数，配 are going to。'],
      ['交通规则 must', 'We ___ stop and wait at a red light.', ['must', 'can’t', 'doesn’t', 'are'], 0, '红灯停绿灯行，表示“必须遵守”用 must', 'must 后接动词原形 stop。'],
      ['三单一般疑问句 Does', '— ___ your pen pal live in Sydney?\n— Yes, he does.', ['Does', 'Do', 'Is', 'Are'], 0, '第三人称单数行为动词疑问句用 Does + V原形！', '主语 your pen pal 是三单且答句用 does，选 Does。'],
      ['like doing 表爱好', 'My cousin likes ___ word puzzles every evening.', ['doing', 'do', 'does', 'did'], 0, 'like + V-ing 表示长期兴趣爱好', '选动名词 doing。'],
      ['提建议 should', 'You look tired. You ___ take a deep breath and rest.', ['should', 'shouldn’t', 'are', 'do'], 0, '提合理建议用 should + 动词原形', '劝告休息选 should。'],
      ['三单动词变化 studies', 'Peter ___ Chinese after school every day.', ['studies', 'study', 'studying', 'to study'], 0, '辅音+y 结尾动词变三单：改 y 为 i 加 es！', 'study → studies。'],
      ['问路指路 Turn', '___ left at the bookstore, and you will see the cinema.', ['Turn', 'Turns', 'Turning', 'To turn'], 0, '指路祈使句直接用动词原形 Turn left/right', '选 Turn。'],
      ['注意短语 pay attention to', 'You must pay attention ___ the traffic lights.', ['to', 'at', 'in', 'for'], 0, '固定搭配：pay attention to...（注意……）', '介词固定选 to。'],
      ['情绪搭配 afraid of', 'The little mouse is afraid ___ the big cat.', ['of', 'with', 'to', 'at'], 0, 'be afraid of（害怕……）vs be angry with（生某人的气）', '表示害怕某物用介词 of。'],
    ],
  },
  '6-2': {
    unitTitles: ['How Tall Are You?', 'Last Weekend', 'Where Did You Go?', 'Then and Now', 'Past & Present', 'Summer Holiday', 'Primary Review', 'Ready for Grade 7'],
    focusSummary: '小升初核心攻坚 · 形容词比较级 (-er + than) 与一般过去时 (规则/不规则动词)',
    words: [
      ['younger', '/ˈjʌŋɡə(r)/', 'adj.', '更年轻的', 'My sister is two years younger than me.', '我妹妹比我小两岁。', 'young 的比较级，标志词 than。'],
      ['heavier', '/ˈheviə(r)/', 'adj.', '更重的', 'An elephant is much heavier than a tiger.', '大象比老虎重得多。', 'heavy 辅音+y 变比较级：改 y 为 i 加 er！'],
      ['stronger', '/ˈstrɒŋɡə(r)/', 'adj.', '更强壮的', 'Daily running makes me stronger.', '每天跑步让我更强壮。', 'strong + er → stronger。'],
      ['shadow', '/ˈʃædəʊ/', 'n.', '阴影；影子', 'Your shadow gets longer in the afternoon.', '下午你的影子会变长。', '音节拼读：sha-dow。'],
      ['cleaned', '/kliːnd/', 'v.', '打扫（过去式）', 'I cleaned my room last Saturday.', '上周六我打扫了房间。', '规则动词过去式加 -ed。'],
      ['stayed', '/steɪd/', 'v.', '停留；待（过去式）', 'We stayed at home and drank tea.', '我们待在家里喝茶。', '短语 stay at home（待在家）。'],
      ['washed', '/wɒʃt/', 'v.', '洗（过去式）', 'She washed her clothes yesterday.', '她昨天洗了衣服。', '清辅音后 -ed 读 /t/。'],
      ['watched', '/wɒtʃt/', 'v.', '看（过去式）', 'We watched a great science show.', '我们看了一场很棒的科学节目。', 'watch TV / watch a match。'],
      ['slept', '/slept/', 'v.', '睡觉（过去式）', 'He had a cold and slept all afternoon.', '他感冒了，睡了一整个下午。', '高频不规则动词：sleep → slept！'],
      ['magazine', '/ˌmæɡəˈziːn/', 'n.', '杂志', 'I bought a new film magazine.', '我买了一本新的电影杂志。', '重音在最后音节 ma-ga-ZINE。'],
      ['faster', '/ˈfɑːstə(r)/', 'adj./adv.', '更快的（地）', 'Walking is faster than waiting for the bus.', '走路比等公交车更快。', 'fast 的比较级。'],
      ['camping', '/ˈkæmpɪŋ/', 'n.', '野营', 'Our family went camping in the mountains.', '我们一家去山里露营了。', '固定搭配：go camping（过去式 went camping）。'],
      ['fishing', '/ˈfɪʃɪŋ/', 'n.', '钓鱼', 'Grandpa went fishing by the lake.', '爷爷去湖边钓鱼了。', '固定搭配：go fishing。'],
      ['rode', '/rəʊd/', 'v.', '骑（过去式）', 'I rode a bike to the forest park.', '我骑自行车去了森林公园。', '不规则动词：ride → rode！'],
      ['hurt', '/hɜːt/', 'v.', '（使）受伤', 'John fell off his bike and hurt his foot.', '约翰从车上摔下来伤了脚。', '不规则动词过去式同形：hurt → hurt！'],
      ['bought', '/bɔːt/', 'v.', '买（过去式）', 'She bought gifts for her friends.', '她给朋友们买了礼物。', '不规则动词：buy → bought！'],
      ['gym', '/dʒɪm/', 'n.', '体育馆', 'There was no gym in our school twenty years ago.', '二十年前我们学校没有体育馆。', 'gymnasium 的简称。'],
      ['cycling', '/ˈsaɪklɪŋ/', 'n.', '骑自行车运动', 'Now I love to go cycling every weekend.', '现在我每周末都喜欢去骑行。', '固定搭配：go cycling。'],
    ],
    grammar: [
      ['比较级标志 than', 'My schoolbag is ___ than yours.', ['heavier', 'heavy', 'heavyer', 'heaviest'], 0, '看到 than 用比较级；辅音+y 改 y 为 i 加 er！', 'heavy 的比较级是 heavier。'],
      ['一般过去时标志 last', 'I ___ at home and read books last Sunday.', ['stayed', 'stay', 'stays', 'staying'], 0, 'last Sunday / yesterday → 一般过去时！', '过去时间标志用过去式 stayed。'],
      ['不规则过去式 slept', 'Mike was tired, so he ___ early last night.', ['slept', 'sleep', 'sleeped', 'sleeps'], 0, 'sleep 的过去式是不规则变化 slept！', 'last night 为过去时，选 slept。'],
      ['Did 引导过去疑问', '— Did you ___ fishing yesterday?\n— Yes, I did.', ['go', 'went', 'goes', 'going'], 0, '助动词 Did 一出现，后面实义动词打回原形！', 'Did 后必接动词原形 go。'],
      ['过去 There be', 'There ___ no computers or Internet in 1960.', ['were', 'are', 'was', 'is'], 0, '过去时间 + 复数名词 computers → There were！', '复数过去时用 were。'],
      ['对比 Then and Now', 'Before, I ___ ride a bike well. Now I go cycling every day.', ['couldn’t', 'can’t', 'didn’t', 'wasn’t'], 0, 'Before 表过去，能力“不会”用 couldn’t！', '前后时态对比，过去不能用 couldn’t。'],
      ['不规则过去式 bought', 'Amy ___ a nice gift for her mum in Sanya.', ['bought', 'buy', 'buyed', 'buys'], 0, 'buy 的过去式是 bought！', '描述三亚旅行经历用过去式 bought。'],
      ['询问身高体重', '— ___ are you?\n— I’m 1.62 metres.', ['How tall', 'How heavy', 'How old', 'How long'], 0, '答句是身高 metres → 问句用 How tall', '选 How tall。'],
      ['比较级修饰词 much', 'The dinosaur is ___ taller than both of us.', ['much', 'very', 'many', 'more'], 0, 'much 可以修饰比较级，very 不能修饰比较级！', '修饰 taller 选 much。'],
    ],
  },

  // ==================== 初中七年级 ====================
  '7-1': {
    unitTitles: ['You and Me', 'We’re Family!', 'My School', 'My Favourite Subject', 'Fun Clubs', 'A Day in the Life', 'Happy Birthday!', 'Starter Review'],
    focusSummary: '2024 新版七上核心 · be 动词与行为动词一般现在时、名词所有格、连词与特殊疑问句',
    words: [
      ['introduce', '/ˌɪntrəˈdjuːs/', 'v.', '介绍', 'Let me introduce myself to the class.', '让我向全班做个自我介绍。', '搭配 introduce A to B。'],
      ['classmate', '/ˈklɑːsmeɪt/', 'n.', '同班同学', 'My classmate helps me with maths.', '我的同班同学帮我学数学。', '合成词：class + mate（伙伴）。'],
      ['mistake', '/mɪˈsteɪk/', 'n.', '错误；失误', 'Don’t be afraid to make mistakes.', '不要害怕犯错。', '高频短语：make a mistake / by mistake。'],
      ['country', '/ˈkʌntri/', 'n.', '国家；乡村', 'Which country do you want to visit?', '你想去哪个国家旅游？', '复数 countries。'],
      ['information', '/ˌɪnfəˈmeɪʃn/', 'n.', '信息；消息', 'Please write down your personal information.', '请写下你的个人信息。', '中考高频不可数名词！绝不加 s！'],
      ['husband', '/ˈhʌzbənd/', 'n.', '丈夫', 'Her husband is a kind engineer.', '她的丈夫是一位和蔼的工程师。', '对应词 wife（妻子）。'],
      ['handsome', '/ˈhænsəm/', 'adj.', '英俊的', 'My uncle looks tall and handsome.', '我的叔叔看起来又高又帅。', 'd 不发音：han-some。'],
      ['modern', '/ˈmɒdn/', 'adj.', '现代的；当代的', 'Our school has a modern science building.', '我们学校有一栋现代化的科学楼。', '反义词 ancient（古代的，八上 U1）。'],
      ['building', '/ˈbɪldɪŋ/', 'n.', '建筑物；房子', 'The library is behind the classroom building.', '图书馆在教学楼后面。', 'build（建造）+ ing → building。'],
      ['notice', '/ˈnəʊtɪs/', 'n./v.', '通知；注意到', 'Read the important notice on the board.', '读一下布告栏上的重要通知。', '动词搭配 notice sb. do/doing。'],
      ['biology', '/baɪˈɒlədʒi/', 'n.', '生物学', 'Biology helps us learn about living things.', '生物课帮助我们了解生物。', 'bio（生命）+ logy（学科）。'],
      ['geography', '/dʒiˈɒɡrəfi/', 'n.', '地理（学）', 'I love geography because I like maps.', '我喜欢地理因为我喜欢地图。', 'geo（地球）+ graphy（描绘）。'],
      ['history', '/ˈhɪstri/', 'n.', '历史；历史课', 'Learning history makes us wiser.', '学习历史让我们更明智。', 'in history（在历史上）。'],
      ['reason', '/ˈriːzn/', 'n.', '原因；理由', 'Tell me the reason why you like English.', '告诉我你喜欢英语的原因。', '搭配 the reason for... / the reason why...。'],
      ['instrument', '/ˈɪnstrəmənt/', 'n.', '乐器；器械', 'Can you play any musical instrument?', '你会演奏什么乐器吗？', 'play a musical instrument。'],
      ['ability', '/əˈbɪləti/', 'n.', '能力；才能', 'Everyone has the ability to improve.', '每个人都有进步的能力。', 'able 的名词形式，搭配 have the ability to do。'],
      ['celebrate', '/ˈselɪbreɪt/', 'v.', '庆祝；庆贺', 'How do you celebrate your birthday?', '你怎样庆祝生日？', '名词 celebration。'],
      ['surprise', '/səˈpraɪz/', 'n./v.', '惊奇；使惊讶', 'We prepared a birthday surprise for Mum.', '我们为妈妈准备了一份生日惊喜。', '短语 to one’s surprise / in surprise。'],
    ],
    grammar: [
      ['一般现在时三单', 'My brother ___ playing ping-pong after school.', ['loves', 'love', 'loving', 'to love'], 0, '第三人称单数主语 + 动词 s/es', 'My brother 为三单，谓语用 loves。'],
      ['连词 and/but/because', 'I like biology ___ it is really interesting.', ['because', 'but', 'or', 'so'], 0, '前果后因用 because（且绝不与 so 连用）', '后句解释喜欢的原因，选 because。'],
      ['名词所有格', 'This is ___ room. They share it together.', ['Lucy and Lily’s', 'Lucy’s and Lily’s', 'Lucy and Lily', 'Lucys and Lilys'], 0, '两人共有只在最后一人加 ’s；各自拥有则分别加 ’s！', 'room 是单数且 share together，说明共有，选 Lucy and Lily’s。'],
      ['不可数 information', 'We found ___ useful information on the website.', ['some', 'a', 'an', 'many'], 0, 'information 不可数，绝不能用 a/an/many！', '选 some。'],
      ['There be 就近原则', 'There ___ a library and two gyms in our new school.', ['is', 'are', 'have', 'has'], 0, 'There be 看紧跟的第一个名词，且不与 have 混用', '紧跟的是单数 a library，选 is。'],
      ['情态动词 can 能力', '— Can Teng Fei ___ the guitar?\n— Yes, he plays it well.', ['play', 'plays', 'playing', 'played'], 0, 'Can 后面动词必须用原形', '选 play。'],
      ['时间介词 at/on/in', 'Our school club meets ___ 4:30 p.m. ___ Friday.', ['at; on', 'in; on', 'on; at', 'at; in'], 0, '具体时刻用 at，星期几用 on', '4:30 用 at，Friday 用 on。'],
      ['特殊疑问词 Why', '— ___ do you want to join the science club?\n— Because I want to build robots.', ['Why', 'When', 'Where', 'Whose'], 0, '答句以 Because 开头 → 问句必用 Why！', '选 Why。'],
      ['be good at + doing', 'Emma is good at ___ stories in English.', ['writing', 'write', 'writes', 'to write'], 0, 'be good at + 名词 / V-ing（介词 at 后动名词！）', '选 writing。'],
    ],
  },
  '7-2': {
    unitTitles: ['Animal Friends', 'No Rules, No Order', 'Keep Fit', 'Eat Well', 'Here and Now', 'Rain or Shine', 'A Day to Remember', 'Once Upon a Time'],
    focusSummary: '2025 新版七下核心 · 祈使句与规则情态动词、频度副词、可数与不可数、现在进行与过去叙事',
    words: [
      ['penguin', '/ˈpeŋɡwɪn/', 'n.', '企鹅', 'Penguins swim very fast in cold water.', '企鹅在冰冷的水里游得很快。', '音节拆分：pen-guin。'],
      ['giraffe', '/dʒəˈrɑːf/', 'n.', '长颈鹿', 'The giraffe uses its long neck to eat leaves.', '长颈鹿用长脖子吃树叶。', '注意双写 f：gi-raffe。'],
      ['danger', '/ˈdeɪndʒə(r)/', 'n.', '危险', 'Many wild animals are in great danger.', '许多野生动物处于极大危险中。', '必考短语：in danger（处于危险中）；形容词 dangerous。'],
      ['uniform', '/ˈjuːnɪfɔːm/', 'n.', '校服；制服', 'Students must wear the school uniform on weekdays.', '学生工作日必须穿校服。', 'u 发 /juː/，所以用 a uniform（不是 an！）'],
      ['respect', '/rɪˈspekt/', 'v./n.', '尊敬；尊重', 'We should respect our teachers and parents.', '我们应该尊重老师和父母。', '形容词 respectful（有礼貌的，八上衔接词）。'],
      ['advice', '/ədˈvaɪs/', 'n.', '建议；意见', 'Thank you for your helpful advice.', '谢谢你宝贵的建议。', '中考高频不可数名词！一条建议用 a piece of advice！'],
      ['progress', '/ˈprəʊɡres/', 'n.', '进步；进展', 'You will make progress if you keep trying.', '坚持努力你就会取得进步。', '高频短语：make progress（不可数）。'],
      ['energy', '/ˈenədʒi/', 'n.', '精力；能量', 'A good breakfast gives us energy for study.', '一顿好早餐给我们提供学习能量。', '形容词 energetic（精力充沛的）。'],
      ['balanced', '/ˈbælənst/', 'adj.', '均衡的', 'A balanced meal includes fruit and protein.', '均衡饮食包含水果和蛋白质。', '短语 a balanced diet / meal。'],
      ['customer', '/ˈkʌstəmə(r)/', 'n.', '顾客', 'The waiter greeted every customer warmly.', '服务员热情地问候每位顾客。', 'cus-to-mer，区分 custom（风俗）。'],
      ['message', '/ˈmesɪdʒ/', 'n.', '消息；信息', 'Could you please take a message for him?', '你能帮他捎个口信吗？', '高频短语：take a message / leave a message。'],
      ['temperature', '/ˈtemprətʃə(r)/', 'n.', '温度；气温', 'The temperature drops below zero in winter.', '冬天气温降到零度以下。', '音节记忆：tem-pe-ra-ture。'],
      ['lightning', '/ˈlaɪtnɪŋ/', 'n.', '闪电', 'We saw bright lightning during the storm.', '暴风雨期间我们看到了耀眼的闪电。', 'light（光）+ ning，注意没有 e！'],
      ['terrible', '/ˈterəbl/', 'adj.', '糟糕的；可怕的', 'The traffic was terrible in the heavy rain.', '大雨天的交通非常糟糕。', '副词 terribly。'],
      ['realize', '/ˈriːəlaɪz/', 'v.', '认识到；实现', 'He realized the importance of teamwork.', '他意识到了团队合作的重要性。', '既可表示“意识到”，也可表示“实现梦想”。'],
      ['promise', '/ˈprɒmɪs/', 'v./n.', '承诺；诺言', 'I promise to review my notes every day.', '我保证每天复习笔记。', '搭配 promise to do sth. / keep a promise。'],
      ['explore', '/ɪkˈsplɔː(r)/', 'v.', '探索；考察', 'We explored a wastewater plant on our trip.', '我们在研学中参观探索了污水处理厂。', '名词 explorer（探险家）。'],
      ['suddenly', '/ˈsʌdənli/', 'adv.', '突然地', 'Suddenly, the rain stopped and the sun came out.', '突然雨停了，太阳出来了。', '记叙文高频转折推进副词。'],
    ],
    grammar: [
      ['否定祈使句 Don’t', '___ run in the hallway! It is dangerous.', ['Don’t', 'Not', 'No', 'Doesn’t'], 0, '祈使句否定式：Don’t + 动词原形！', '禁止奔跑用 Don’t run。'],
      ['a uniform 冠词陷阱', 'Every student wears ___ uniform at school.', ['a', 'an', 'the', '/'], 0, 'uniform 首音素是辅音 /j/，必须用 a，不能用 an！', '超级易错坑，选 a。'],
      ['不可数 advice', 'Our teacher gave us some useful ___ on reading.', ['advice', 'advices', 'an advice', 'many advice'], 0, 'advice 为不可数名词，不能加 s 或 an！', '选原形 advice。'],
      ['must vs have to', 'We ___ follow the library rules and keep quiet.', ['must', 'can', 'may', 'might'], 0, '规章制度必须遵守用 must + 动词原形', '选 must。'],
      ['现在进行时 right now', 'Listen! The birds ___ sweetly outside.', ['are singing', 'sing', 'sang', 'will sing'], 0, 'Listen! 提示动作正在发生 → be + V-ing', 'birds 复数，选 are singing。'],
      ['一般过去时叙事', 'Yesterday we ___ a science museum and learned a lot.', ['visited', 'visit', 'visits', 'are visiting'], 0, 'Yesterday 标志一般过去时', '选 visited。'],
      ['情态动词 promise to', 'He promised ___ more careful next time.', ['to be', 'be', 'being', 'was'], 0, 'promise to do sth.（承诺做某事）', '后接不定式 to be。'],
      ['介词短语 in danger', 'Many elephants are ___ danger because of habitat loss.', ['in', 'on', 'at', 'with'], 0, '固定短语：in danger（处于危险中）', '选 in。'],
      ['选择疑问句 or', 'Would you like tea ___ coffee?', ['or', 'and', 'but', 'so'], 0, '两者选其一的选择疑问句用连词 or', '选 or。'],
    ],
  },

  // ==================== 初中八年级 ====================
  // Note: 8-1 on PEP returns the full 442-word VOCAB_LIST & 54-question GRAMMAR_QUESTIONS directly!
  // This 8-1 blueprint powers non-PEP domestic editions (FLTRP / Yilin / Oxford SH / BNU / Hebei).
  '8-1': {
    unitTitles: ['How to Learn English', 'My Home Town', 'Sports & Health', 'Transport & Travel', 'Art & Culture', 'Animals in Danger', 'Famous Stories', 'Weather & Accidents'],
    focusSummary: '八年级上册多版本核心 · 比较级与最高级、动词不定式、过去进行时与情态动词',
    words: [
      ['correct', '/kəˈrekt/', 'v./adj.', '改正；正确的', 'Write down your mistakes and correct them.', '记下错误并改正它们。', '副词 correctly，反义词 incorrect。'],
      ['pronounce', '/prəˈnaʊns/', 'v.', '发音', 'Listen to the radio and pronounce each word clearly.', '听广播并把每个单词发音读清楚。', '名词 pronunciation（注意拼写去掉了 o！）。'],
      ['improve', '/ɪmˈpruːv/', 'v.', '提高；改善', 'Reading every day will improve your English fast.', '每天阅读会快速提高你的英语。', '名词 improvement。'],
      ['population', '/ˌpɒpjuˈleɪʃn/', 'n.', '人口', 'Shanghai has a larger population than many cities.', '上海的人口比许多城市都多。', '形容人口多少用 large/small，不用 many！'],
      ['stadium', '/ˈsteɪdiəm/', 'n.', '体育场', 'Thousands of fans cheered in the stadium.', '成千上万名球迷在体育场欢呼。', '音节拆分：sta-di-um。'],
      ['coach', '/kəʊtʃ/', 'n.', '教练', 'Our coach trains us harder this term.', '我们教练这学期训练我们更刻苦了。', '动词也可表“训练/指导”。'],
      ['journey', '/ˈdʒɜːni/', 'n.', '旅行；旅程', 'The train journey takes about four hours.', '这趟火车旅程大约需要四小时。', '长途陆地旅行常用 journey。'],
      ['crowded', '/ˈkraʊdɪd/', 'adj.', '拥挤的', 'The subway is very crowded during rush hour.', '高峰期地铁非常拥挤。', 'crowd（人群）+ ed → crowded。'],
      ['society', '/səˈsaɪəti/', 'n.', '社会', 'Technology changes modern society rapidly.', '科技正在迅速改变现代社会。', '形容词 social（社会的）。'],
      ['protect', '/prəˈtekt/', 'v.', '保护', 'We must work together to protect wild animals.', '我们必须携手保护野生动物。', '高频搭配：protect...from...（保护……免受……）。'],
      ['research', '/rɪˈsɜːtʃ/', 'n./v.', '研究；调查', 'Scientists do research to save pandas.', '科学家们开展研究以拯救大熊猫。', '搭配 do research on...。'],
      ['situation', '/ˌsɪtʃuˈeɪʃn/', 'n.', '形势；情况', 'The environmental situation is getting better.', '环境形势正在好转。', '音节拆分：si-tu-a-tion。'],
      ['suddenly', '/ˈsʌdənli/', 'adv.', '突然地', 'A white rabbit suddenly ran past Alice.', '一只白兔突然从爱丽丝身边跑过。', '过去进行时常与 suddenly 搭配。'],
      ['accident', '/ˈæksɪdənt/', 'n.', '交通事故；意外', 'Be careful on your bike to avoid an accident.', '骑车要小心以免发生事故。', '短语 by accident（偶然地）。'],
      ['attention', '/əˈtenʃn/', 'n.', '注意力', 'Pay close attention to the grammar clues.', '密切注意语法线索。', '搭配 pay attention to + doing。'],
      ['temperature', '/ˈtemprətʃə(r)/', 'n.', '温度', 'The temperature may drop to minus five degrees.', '气温可能会降到零下五度。', 'minus（零下）+ degrees（度）。'],
      ['probably', '/ˈprɒbəbli/', 'adv.', '很可能；大概', 'It will probably snow in the north tomorrow.', '明天北方很可能会下雪。', '可能性高于 maybe/possibly。'],
      ['accept', '/əkˈsept/', 'v.', '接受', 'In China, we accept a gift with both hands.', '在中国，我们用双手接受礼物。', '区分 accept（主观接受）vs receive（客观收到）。'],
    ],
    grammar: [
      ['建议句型 Why not', 'Why not ___ down the new words in your notebook?', ['write', 'to write', 'writing', 'wrote'], 0, 'Why not + 动词原形？（为什么不……呢？）', 'Why not 后直接接动词原形 write。'],
      ['比较级修饰词', 'The population of Beijing is ___ larger than that of Cambridge.', ['much', 'very', 'more', 'many'], 0, '修饰比较级用 much/a lot/even；人口用 large！', '选 much。'],
      ['多音节最高级', 'Traveling by plane is ___ way, though it costs more.', ['the fastest', 'faster', 'fastest', 'more fast'], 0, '三者以上比较用 the + 最高级', '选 the fastest。'],
      ['动词不定式表目的', 'We raised money ___ the endangered animals.', ['to protect', 'protect', 'protecting', 'protected'], 0, 'to do 不定式作目的状语（为了……）', '选 to protect。'],
      ['过去进行时', 'At 8 p.m. yesterday, Alice ___ a storybook by the river.', ['was reading', 'read', 'is reading', 'reads'], 0, '过去某一具体时刻 (At 8 p.m. yesterday) → was/were + V-ing', 'Alice 为单数，选 was reading。'],
      ['when 引导过去动作', 'I was riding to school ___ a car suddenly appeared.', ['when', 'while', 'because', 'if'], 0, '延续性动作进行中“突然发生某事”用 when！', 'appeared 是瞬间动词，选 when。'],
      ['情态动词表示可能', 'Take a coat! It ___ be windy later today.', ['might', 'mustn’t', 'need', 'shouldn’t'], 0, '表示不太确定的推测“可能”用 may/might', '选 might。'],
      ['情态动词禁止 mustn’t', 'You ___ play on the busy road. It is too dangerous.', ['mustn’t', 'needn’t', 'may', 'can'], 0, 'mustn’t 表示“严禁/绝不可以”！', '选 mustn’t。'],
      ['allow sb. to do', 'The reserve allows pandas ___ in peace.', ['to live', 'live', 'living', 'lived'], 0, 'allow sb. to do sth.（允许某人做某事）', '选 to live。'],
    ],
  },
  '8-2': {
    unitTitles: ['Health & First Aid', 'Volunteering', 'Chores & Independence', 'Communication', 'What Were You Doing?', 'Legends & Stories', 'Wonders of Nature', 'Music & Treasures'],
    focusSummary: '八年级下册核心 · 过去进行时、不定式、状语从句与现在完成时 (have/has + p.p.)',
    words: [
      ['stomachache', '/ˈstʌməkeɪk/', 'n.', '胃痛；腹痛', 'He had a stomachache after eating cold ice cream.', '他吃了冷冰淇淋后胃痛。', 'stomach（胃）+ ache（痛）。'],
      ['volunteer', '/ˌvɒlənˈtɪə(r)/', 'v./n.', '自愿做；志愿者', 'She volunteered to clean up the city park.', '她自愿去打扫城市公园。', '搭配 volunteer to do sth.。'],
      ['lonely', '/ˈləʊnli/', 'adj.', '孤独的；寂寞的', 'We visit old people so they never feel lonely.', '我们看望老人让他们不感到孤单。', '区分 lonely（内心孤独）vs alone（独自一人）。'],
      ['satisfaction', '/ˌsætɪsˈfækʃn/', 'n.', '满足；满意', 'Helping others brings a strong feeling of satisfaction.', '帮助他人带来强烈的满足感。', '动词 satisfy，形容词 satisfied。'],
      ['rubbish', '/ˈrʌbɪʃ/', 'n.', '垃圾；废弃物', 'Could you please take out the rubbish?', '请你把垃圾倒掉好吗？', '不可数名词，同义词 trash / litter。'],
      ['fairness', '/ˈfeənəs/', 'n.', '公正性；合理性', 'Doing chores helps kids understand fairness.', '做家务帮助孩子理解公平。', 'fair（公平的）+ ness 构成抽象名词。'],
      ['communicate', '/kəˈmjuːnɪkeɪt/', 'v.', '交流；沟通', 'It helps to communicate openly with your parents.', '与父母坦诚沟通很有帮助。', '搭配 communicate with sb.；名词 communication。'],
      ['nervous', '/ˈnɜːvəs/', 'adj.', '焦虑的；担忧的', 'Take a deep breath when you feel nervous.', '感到紧张时深呼吸。', 'nerve（神经）+ ous → nervous。'],
      ['explain', '/ɪkˈspleɪn/', 'v.', '解释；说明', 'The teacher explained the grammar rule clearly.', '老师清楚地解释了这条语法规则。', '只能说 explain sth. to sb.，不能说 explain sb. sth.！'],
      ['storm', '/stɔːm/', 'n.', '暴风雨', 'What were you doing when the rainstorm came?', '暴风雨来临时你正在做什么？', '合成词 rainstorm / snowstorm。'],
      ['asleep', '/əˈsliːp/', 'adj.', '睡着', 'He finally fell asleep when the wind died down.', '风势减弱时他终于睡着了。', '高频短语：fall asleep（入睡），只作表语。'],
      ['remind', '/rɪˈmaɪnd/', 'v.', '提醒；使想起', 'This ancient story reminds us never to give up.', '这个古老的故事提醒我们永不放弃。', 'remind sb. of sth. / remind sb. to do sth.。'],
      ['brave', '/breɪv/', 'adj.', '勇敢的；无畏的', 'The brave girl found her way out of the forest.', '勇敢的女孩找到了走出森林的路。', '副词 bravely，名词 bravery。'],
      ['achievement', '/əˈtʃiːvmənt/', 'n.', '成就；成绩', 'Climbing Qomolangma is an amazing achievement.', '登顶珠穆朗玛峰是一项惊人的成就。', '动词 achieve（实现/达到）+ ment。'],
      ['protect', '/prəˈtekt/', 'v.', '保护；防护', 'The Great Wall was built to protect the country.', '长城是为了保卫国家而建的。', '名词 protection。'],
      ['treasure', '/ˈtreʒə(r)/', 'n.', '珠宝；财富', 'Treasure Island is a famous classic novel.', '《金银岛》是一部著名的经典小说。', '不可数表财富，也可作动词“珍惜”。'],
      ['succeed', '/səkˈsiːd/', 'v.', '实现目标；成功', 'Hard work helped the team succeed at last.', '努力工作帮助团队最终取得了成功。', '搭配 succeed in doing sth.；名词 success！'],
      ['introduce', '/ˌɪntrəˈdjuːs/', 'v.', '介绍；引见', 'She introduced Chinese folk music to foreign friends.', '她向外国朋友介绍了中国民乐。', '名词 introduction。'],
    ],
    grammar: [
      ['used to vs be used to', 'He used to ___ late, but now he is used to ___ early.', ['get up; getting up', 'getting up; get up', 'get up; get up', 'got up; getting up'], 0, 'used to do（过去常常）vs be used to doing（习惯于）！', '前空过去常起晚用原形 get up，后空习惯早起用 getting up。'],
      ['Could 礼貌请求回答', '— Could I hang out with friends after dinner?\n— Yes, you ___.', ['can', 'could', 'must', 'should'], 0, 'Could I...? 表委婉请求，回答用 can / can’t！', '选 can。'],
      ['so that 引导目的', 'She gets up early ___ she can catch the first bus.', ['so that', 'until', 'although', 'unless'], 0, 'so that + 从句 = “以便/为了”', '表目的选 so that。'],
      ['while 引导过去进行', 'While my mum ___ dinner, my dad was reading news.', ['was cooking', 'cooked', 'cooks', 'is cooking'], 0, 'while 强调两个延续动作同时进行 → 双边过去进行时！', '选 was cooking。'],
      ['unless 除非（主将从现）', 'You won’t pass the test ___ you review carefully.', ['unless', 'if', 'as soon as', 'because'], 0, 'unless = if...not（除非……否则……），主将从现！', '选 unless。'],
      ['现在完成时 already/yet', '— Have you finished reading Little Women ___?\n— Yes, I’ve ___ read it twice.', ['yet; already', 'already; yet', 'yet; yet', 'already; already'], 0, '疑问/否定句末用 yet；肯定句中用 already！', '现在完成时高频考点，选 yet; already。'],
      ['since vs for', 'I have lived in Beijing ___ 2018.', ['since', 'for', 'in', 'during'], 0, 'since + 过去时间点；for + 一段时间！', '2018 是具体时间点，用 since。'],
      ['have been to vs gone to', '— Where is Tom?\n— He ___ to the library. He isn’t here now.', ['has gone', 'has been', 'went', 'goes'], 0, 'has gone to（去了未回）；has been to（去过已回）！', '人现在不在这里，选 has gone。'],
      ['倍数/最高级比较', 'Qomolangma is higher than ___ mountain in the world.', ['any other', 'any', 'other', 'the other'], 0, '同一范围比较用 比较级 + than any other + 单数名词！', '珠峰本身在世界山脉中，必须排除自身用 any other。'],
    ],
  },

  // ==================== 初中九年级 ====================
  '9-1': {
    unitTitles: ['How Can We Become Good Learners?', 'Traditional Festivals', 'Polite Requests', 'I Used to Be Afraid', 'Made in China', 'When Was It Invented?', 'Teen Rules', 'Mysteries & Deduction'],
    focusSummary: '九年级上册中考主力 · 宾语从句、被动语态、情态动词表推测与 used to',
    words: [
      ['pronunciation', '/prəˌnʌnsiˈeɪʃn/', 'n.', '发音；读音', 'Listening to tapes improves your pronunciation.', '听录音磁带能改善你的发音。', '高频易错拼写：pro-nun-ci-a-tion（中间是 nun 不是 noun！）。'],
      ['aloud', '/əˈlaʊd/', 'adv.', '大声地；出声地', 'Reading aloud helps build language sense.', '大声朗读有助于培养语感。', '区分 aloud（出声读）vs loud（声音大）。'],
      ['patient', '/ˈpeɪʃnt/', 'adj./n.', '有耐心的；病人', 'Be patient! Learning takes time.', '耐心点！学习需要时间。', '搭配 be patient with sb.；名词 patience。'],
      ['discover', '/dɪˈskʌvə(r)/', 'v.', '发现；发觉', 'She discovered the secret to language learning.', '她发现了语言学习的秘诀。', 'discover 发现原本存在之物 vs invent 发明新事物。'],
      ['admire', '/ədˈmaɪə(r)/', 'v.', '欣赏；仰慕', 'People admire the bright moon on Mid-Autumn night.', '人们在中秋夜赏月。', '短语 admire the moon / admire sb. for sth.。'],
      ['tradition', '/trəˈdɪʃn/', 'n.', '传统', 'Eating mooncakes is a Chinese tradition.', '吃月饼是一项中国传统。', '形容词 traditional（传统的）。'],
      ['relative', '/ˈrelətɪv/', 'n.', '亲属；亲戚', 'We visit our relatives during the Spring Festival.', '春节期间我们拜访亲戚。', 're-la-tive，相关动词 relate。'],
      ['convenient', '/kənˈviːniənt/', 'adj.', '便利的；方便的', 'High-speed rail makes travel super convenient.', '高铁让出行极其方便。', '注意：不能说 I am convenient，要说 It is convenient for me！'],
      ['request', '/rɪˈkwest/', 'n./v.', '要求；请求', 'Learning how to make polite requests is important.', '学会礼貌地提出请求很重要。', '短语 make a polite request。'],
      ['humorous', '/ˈhjuːmərəs/', 'adj.', '有幽默感的', 'Our physics teacher is very humorous.', '我们的物理老师非常幽默。', 'humour 去掉 u 加 ous → humorous！'],
      ['silent', '/ˈsaɪlənt/', 'adj.', '不说话的；沉默的', 'He used to be silent in class, but now he is active.', '他过去上课很沉默，现在很活跃。', '名词 silence（in silence 沉默地）。'],
      ['require', '/rɪˈkwaɪə(r)/', 'v.', '需要；要求', 'Great success requires hard work and focus.', '巨大的成功需要努力与专注。', '搭配 require sb. to do sth.。'],
      ['material', '/məˈtɪəriəl/', 'n.', '材料；原料', 'These shirts are made of soft cotton material.', '这些衬衫由柔软的棉质材料制成。', '短语 be made of / be made from。'],
      ['produce', '/prəˈdjuːs/', 'v.', '生产；制造', 'Tea is widely produced in southern China.', '中国南方广泛种植生产茶叶。', '名词 product（产品）/ production（产量）。'],
      ['mention', '/ˈmenʃn/', 'v.', '提到；说到', 'Don’t mention it—I am glad to help!', '别客气，我很乐意帮忙！', 'Don’t mention it = You’re welcome。'],
      ['accidental', '/ˌæksɪˈdentl/', 'adj.', '意外的；偶然的', 'Tea was an accidental invention thousands of years ago.', '茶是几千年前的一项偶然发明。', 'accident + al → accidental。'],
      ['regret', '/rɪˈɡret/', 'v./n.', '感到遗憾；懊悔', 'I regret talking back to my mother.', '我后悔和妈妈顶嘴。', 'regret doing（后悔做过）vs regret to do（遗憾要做）！'],
      ['valuable', '/ˈvæljuəbl/', 'adj.', '贵重的；宝贵的', 'Is there anything valuable in your schoolbag?', '你书包里有什么贵重物品吗？', 'value 去 e 加 able → valuable。'],
    ],
    grammar: [
      ['by + doing 表方式', 'I improve my listening skills by ___ English podcasts.', ['listening to', 'listen to', 'listened to', 'to listen'], 0, '介词 by + V-ing（通过做某事）！', '选 listening to。'],
      ['宾语从句陈述语序', 'Could you tell me ___?', ['where the nearest subway station is', 'where is the nearest subway station', 'where was the nearest subway station', 'how can I get to the station'], 0, '宾语从句铁律：引导词 + 主语 + 谓语（陈述语序）！', '只有 A 选项是陈述语序。'],
      ['宾语从句时态呼应', 'Our teacher told us that the earth ___ around the sun.', ['moves', 'moved', 'will move', 'was moving'], 0, '宾语从句表述客观真理，永远用一般现在时！', '地球绕太阳转是客观真理，选 moves。'],
      ['一般现在时被动语态', 'Chinese tea ___ to many countries around the world.', ['is sent', 'sends', 'sent', 'is sending'], 0, '主语 tea 是动作承受者 → am/is/are + 过去分词', '选 is sent。'],
      ['一般过去时被动语态', 'The telephone ___ by Alexander Bell in 1876.', ['was invented', 'invented', 'is invented', 'were invented'], 0, '过去时间 1876 + 被发明 → was/were + 过去分词', '主语单数，选 was invented。'],
      ['含情态动词被动语态', 'Teenagers should ___ to choose their own hobbies.', ['be allowed', 'allow', 'allowed', 'be allowing'], 0, '情态动词被动：should / can / must + be + 过去分词！', '选 be allowed。'],
      ['情态动词表肯定推测', 'The notebook has Lucy’s name on it. It ___ be hers.', ['must', 'might', 'can’t', 'needn’t'], 0, '有确凿证据的肯定推测“一定是”用 must！', '上面写着露西的名字，选 must。'],
      ['情态动词表否定推测', 'That tall man ___ be Mr. Lin—he has gone to Shanghai.', ['can’t', 'mustn’t', 'might', 'should'], 0, '否定推测“绝不可能是”用 can’t（绝不用 mustn’t！）', '选 can’t。'],
      ['感叹句 What vs How', '___ useful advice our English teacher gave us!', ['What', 'What a', 'How', 'How a'], 0, 'advice 为不可数名词 → What + adj. + 不可数名词！', '不可数名词前不加 a，选 What。'],
    ],
  },
  '9-2': {
    unitTitles: ['Music & 定语从句', 'World Customs', 'Emotions & Power', 'Unexpected Moments', 'Protect Our Earth', 'Graduation Memories', 'Zhongkao Sprint A', 'Zhongkao Sprint B'],
    focusSummary: '九年级下册中考总复习 · 定语从句 (that/which/who)、过去完成时与中考综合语法',
    words: [
      ['prefer', '/prɪˈfɜː(r)/', 'v.', '更喜欢', 'I prefer music that has great lyrics.', '我更喜欢歌词优美的音乐。', '过去式双写 r：preferred；搭配 prefer A to B。'],
      ['electronic', '/ɪˌlekˈtrɒnɪk/', 'adj.', '电子的；电子设备的', 'He enjoys listening to electronic music.', '他喜欢听电子音乐。', '区别 electric（用电的）vs electronic（电子的）。'],
      ['smooth', '/smuːð/', 'adj.', '悦耳的；平滑的', 'Smooth music helps me relax after exams.', '舒缓悦耳的音乐帮我考后放松。', '副词 smoothly（顺利地）。'],
      ['reflect', '/rɪˈflekt/', 'v.', '反映；映出', 'Artworks often reflect the spirit of the times.', '艺术作品往往反映时代精神。', '名词 reflection（反思/倒影）。'],
      ['custom', '/ˈkʌstəm/', 'n.', '风俗；习俗', 'Learning local customs helps you behave well abroad.', '了解当地风俗有助于你在国外得体行事。', '区分 custom（风俗）vs customer（顾客）。'],
      ['greet', '/ɡriːt/', 'v.', '和……打招呼；迎接', 'People greet each other differently in different countries.', '不同国家的人打招呼的方式不同。', '名词 greeting（问候）。'],
      ['value', '/ˈvæljuː/', 'v./n.', '重视；珍视；价值', 'We should value the time we spend with family.', '我们应该珍惜与家人共度的时光。', '形容词 valuable。'],
      ['effort', '/ˈefət/', 'n.', '努力；尽力', 'Make an effort to be on time every day.', '努力做到每天准时。', '必考短语：make an effort to do sth.。'],
      ['courage', '/ˈkʌrɪdʒ/', 'n.', '勇敢；勇气', 'It takes courage to admit mistakes.', '承认错误需要勇气。', '动词 encourage（鼓励）。'],
      ['disappoint', '/ˌdɪsəˈpɔɪnt/', 'v.', '使失望', 'Keep practicing and you will not disappoint yourself.', '坚持练习，你就不会让自己失望。', '形容词 disappointed（人感到失望）/ disappointing。'],
      ['unexpected', '/ˌʌnɪkˈspektɪd/', 'adj.', '出乎意料的', 'Life is full of the unexpected.', '生活充满了意想不到的事。', 'un（否定）+ expect（期待）+ ed。'],
      ['oversleep', '/ˌəʊvəˈsliːp/', 'v.', '睡过头', 'By the time I got up, I had already overslept.', '等我起床时，我已经睡过头了。', '过去式/过去分词：overslept。'],
      ['cancel', '/ˈkænsl/', 'v.', '取消；终止', 'The outdoor match was canceled due to heavy rain.', '户外比赛因大雨取消了。', '过去式 canceled / cancelled。'],
      ['pollution', '/pəˈluːʃn/', 'n.', '污染', 'Everyone can play a part in reducing pollution.', '每个人都能为减少污染出一份力。', '动词 pollute（污染），不可数名词。'],
      ['recycle', '/ˌriːˈsaɪkl/', 'v.', '回收利用', 'We should recycle paper and plastic bottles.', '我们应该回收纸张和塑料瓶。', 're（再）+ cycle（循环）= 回收利用。'],
      ['afford', '/əˈfɔːd/', 'v.', '承担得起（后果）；买得起', 'We cannot afford to wait any longer to act.', '我们不能再等下去才行动了。', '搭配 afford to do sth.。'],
      ['overcome', '/ˌəʊvəˈkʌm/', 'v.', '克服；战胜', 'We overcame many difficulties during Grade 9.', '初三期间我们克服了许多困难。', '不规则变化：overcome - overcame - overcome！'],
      ['congratulate', '/kənˈɡrætʃuleɪt/', 'v.', '祝贺', 'Let us congratulate all the graduates today!', '让我们祝贺今天所有的毕业生！', '搭配 congratulate sb. on sth.；名词 congratulations。'],
    ],
    grammar: [
      ['定语从句指物 that/which', 'I like movies ___ can cheer me up when I feel down.', ['that', 'who', 'whose', 'where'], 0, '先行词是物 (movies) 且在从句中作主语 → 用 that / which！', '选 that。'],
      ['定语从句指人 who/that', 'The teacher ___ helped me most in junior high is Ms. Wang.', ['who', 'which', 'what', 'whom'], 0, '先行词是人 (teacher) 且在从句中作主语 → 用 who / that！', '选 who。'],
      ['be supposed to 应该', 'In China, you are supposed ___ hands when meeting someone.', ['to shake', 'shake', 'shaking', 'shook'], 0, 'be supposed to do sth. = 应该做某事', '选 to shake。'],
      ['make 宾补用法', 'Soft music makes me ___ calm and focused.', ['feel', 'to feel', 'feeling', 'felt'], 0, '主动语态 make sb. + 动词原形（不带 to）！', '选 feel。'],
      ['过去完成时 By the time', 'By the time I arrived at the station, the train ___ already ___.', ['had; left', 'has; left', 'was; leaving', 'will; leave'], 0, 'By the time + 过去时 → 主句用过去完成时 had + p.p.（过去的过去）！', '选 had; left。'],
      ['主谓一致 neither...nor', 'Neither my sister nor I ___ been to Tibet before.', ['have', 'has', 'am', 'is'], 0, 'neither...nor / either...or / not only...but also 遵循就近原则！', '紧邻谓语的是 I，搭配 have。'],
      ['定语从句只用 that', 'This is the best book ___ I have ever read.', ['that', 'which', 'who', 'what'], 0, '先行词被最高级 (the best) 修饰时，定语从句关系词只用 that！', '选 that。'],
      ['It is + adj. + of/for', 'It is really kind ___ you to help me with my grammar.', ['of', 'for', 'to', 'with'], 0, '形容词描写人的品质 (kind/polite/clever) 用 of sb.；描写事物性质用 for sb.！', 'kind 修饰人的品质，选 of。'],
      ['look forward to + doing', 'We are looking forward to ___ a new chapter in senior high.', ['starting', 'start', 'started', 'starts'], 0, 'look forward to 中 to 是介词，后接 V-ing！', '选 starting。'],
    ],
  },

  // ==================== 高中一年级 ====================
  '10-1': {
    unitTitles: ['Teenage Life', 'Travelling Around', 'Sports and Fitness', 'Natural Disasters', 'Languages Around the World', 'Cultural Heritage', 'Academic Foundation', 'Senior High Review'],
    focusSummary: '高一上册核心 · 基本句型、限制性定语从句 (where/when/whose/介词+which) 与进行时表将来',
    words: [
      ['challenge', '/ˈtʃælɪndʒ/', 'n./v.', '挑战；向……挑战', 'Starting senior high is a really big challenge.', '升入高中是一个很大的挑战。', '形容词 challenging（富有挑战性的）。'],
      ['fluent', '/ˈfluːənt/', 'adj.', '流利的；熟练的', 'She speaks fluent English and French.', '她能说一口流利的英语和法语。', '搭配 be fluent in；名词 fluency。'],
      ['graduate', '/ˈɡrædʒueɪt/', 'v./n.', '毕业；毕业生', 'He plans to graduate with top honours.', '他计划以优异荣誉毕业。', '搭配 graduate from（从……毕业）。'],
      ['schedule', '/ˈʃedjuːl/', 'n./v.', '工作计划；日程安排', 'We need a balanced study schedule.', '我们需要一份均衡的学习日程表。', '高频短语：on schedule / ahead of schedule。'],
      ['recommend', '/ˌrekəˈmend/', 'v.', '建议；推荐', 'My adviser recommended that I sign up for literature.', '导师建议我报名文学课。', '搭配 recommend doing / recommend that sb. (should) do！'],
      ['advance', '/ədˈvɑːns/', 'n./v.', '前进；发展；提前', 'Please book the museum tickets in advance.', '请提前预订博物馆门票。', '高频短语：in advance（提前）；形容词 advanced（高级的）。'],
      ['destination', '/ˌdestɪˈneɪʃn/', 'n.', '目的地；终点', 'Machu Picchu is a dream travel destination.', '马丘比丘是梦想中的旅行目的地。', '音节拆分：des-ti-na-tion。'],
      ['accommodation', '/əˌkɒməˈdeɪʃn/', 'n.', '住处；膳宿', 'The tour includes flights and hotel accommodation.', '这趟行程包含机票和酒店住宿。', '高频易拼错：双 c 双 m（ac-com-mo-da-tion）！'],
      ['unique', '/juˈniːk/', 'adj.', '唯一的；独特的', 'Every culture has its own unique architecture.', '每种文化都有其独特的建筑风格。', 'u 发 /juː/，冠词用 a unique。'],
      ['champion', '/ˈtʃæmpiən/', 'n.', '冠军；优胜者', 'She became a world champion through sheer determination.', '她凭借纯粹的毅力成为了世界冠军。', '名词 championship（锦标赛）。'],
      ['determine', '/dɪˈtɜːmɪn/', 'v.', '决定；查明；决心', 'He is determined to master academic writing.', '他下定决心掌握学术写作。', '短语 be determined to do sth.；名词 determination。'],
      ['injure', '/ˈɪndʒə(r)/', 'v.', '使受伤；损害', 'The captain was injured before the final match.', '队长在决赛前受伤了。', '形容词 injured，名词 injury。'],
      ['shelter', '/ˈʃeltə(r)/', 'n./v.', '避难处；庇护', 'Rescuers built temporary shelters for survivors.', '救援人员为幸存者搭建了临时避难所。', '短语 take shelter from（躲避）。'],
      ['survive', '/səˈvaɪv/', 'v.', '生存；幸存', 'Only a few buildings survived the earthquake.', '只有少数建筑在地震中幸存。', '及物动词！直接接灾难（不加 from），名词 survival。'],
      ['rescue', '/ˈreskjuː/', 'n./v.', '营救；救援', 'Soldiers rushed to rescue the trapped villagers.', '战士们迅速赶去营救被困村民。', '短语 come to one’s rescue。'],
      ['character', '/ˈkærəktə(r)/', 'n.', '文字；性格；角色', 'Chinese characters connect the past and present.', '汉字连接着过去与现在。', '一词多义高频高考词！'],
      ['preserve', '/prɪˈzɜːv/', 'v.', '保存；保护；维持', 'We must preserve cultural heritage for future generations.', '我们必须为后代保护文化遗产。', '名词 preservation。'],
      ['balance', '/ˈbæləns/', 'n./v.', '平衡；权衡', 'Finding a balance between progress and protection is key.', '在发展与保护之间找到平衡是关键。', '短语 keep a balance between A and B。'],
    ],
    grammar: [
      ['定语从句 whose', 'The volunteer ___ story moved the whole nation won an award.', ['whose', 'who', 'which', 'where'], 0, '先行词与从句名词存在“所属关系” → 必用 whose！', '志愿者的故事（the volunteer’s story），选 whose。'],
      ['关系副词 where', 'This is the ancient town ___ I spent my unforgettable childhood.', ['where', 'which', 'that', 'whom'], 0, '从句成分完整且缺地点状语 → 关系副词 where (= in which)！', 'spent 已有宾语 childhood，缺地点状语，选 where。'],
      ['关系副词 when', 'I will never forget the day ___ I entered senior high.', ['when', 'which', 'what', 'whose'], 0, '先行词表时间且从句缺时间状语 → 用 when (= on which)！', 'entered 已有宾语，缺时间状语，选 when。'],
      ['介词 + which', 'The rescue team arrived at the village in ___ hundreds were trapped.', ['which', 'that', 'where', 'who'], 0, '介词后指物绝不能用 that，只能用 which！', 'in 后必须用 which。'],
      ['recommend 虚拟语气', 'My adviser recommended that I ___ up for advanced literature.', ['sign', 'signed', 'signing', 'to sign'], 0, 'recommend/suggest/insist + that 从句用 (should) + 动词原形！', '虚拟语气省略 should，用原形 sign。'],
      ['进行时表将来计划', 'We ___ for Xi’an by high-speed train tomorrow morning.', ['are leaving', 'left', 'have left', 'leave'], 0, '位移类动词 (go/come/leave/arrive) 用现在进行时表按计划即将发生！', '选 are leaving。'],
      ['强调句 It is...that', 'It was in 2024 ___ our school built this digital library.', ['that', 'when', 'where', 'which'], 0, '去掉 It was...that 后句子完整 → 强调句必须用 that！', '选 that。'],
      ['反意疑问句', 'Nothing can stop a determined learner, ___?', ['can it', 'can’t it', 'can they', 'is it'], 0, '前否 (Nothing) 后肯；不定代词 nothing 用 it 代替！', '选 can it。'],
      ['prefer doing to doing', 'Many students prefer ___ notes digitally to copying by hand.', ['taking', 'take', 'to take', 'taken'], 0, 'prefer doing A to doing B（to 为介词！）', '前后平行用动名词 taking。'],
    ],
  },
  '10-2': {
    unitTitles: ['Wildlife Protection', 'The Internet', 'History & Traditions', 'Music & Emotion', 'Festivals Worldwide', 'Space Exploration', 'Morals & Virtues', 'Diverse Cultures'],
    focusSummary: '高一下册核心 · 进行时被动、完成时被动、过去分词与现在分词作定状补及不定式',
    words: [
      ['species', '/ˈspiːʃiːz/', 'n.', '物种', 'Protecting endangered species keeps ecosystems stable.', '保护濒危物种能维持生态系统稳定。', '单复数同形（a species / many species）！'],
      ['habitat', '/ˈhæbɪtæt/', 'n.', '（动植物的）栖息地', 'Wetlands provide an ideal habitat for migratory birds.', '湿地为候鸟提供了理想的栖息地。', '音节拆分：ha-bi-tat。'],
      ['measure', '/ˈmeʒə(r)/', 'n./v.', '措施；测量', 'Effective measures have been taken to reduce pollution.', '已经采取有效措施减少污染。', '高频短语：take measures to do sth.。'],
      ['harmony', '/ˈhɑːməni/', 'n.', '和谐；融洽', 'Humans must learn to live in harmony with nature.', '人类必须学会与自然和谐共处。', '高频短语：in harmony with...；形容词 harmonious。'],
      ['convenience', '/kənˈviːniəns/', 'n.', '方便；便利', 'Mobile payment brings great convenience to daily life.', '移动支付为日常生活带来极大便利。', '短语 at your convenience（在你方便时）。'],
      ['privacy', '/ˈprɪvəsi/', 'n.', '隐私；私密', 'Always protect your online privacy and passwords.', '务必保护好你的网络隐私与密码。', '形容词 private（私人的）。'],
      ['update', '/ˌʌpˈdeɪt/', 'v./n.', '更新；最新消息', 'Remember to update your security software regularly.', '记得定期更新安全软件。', 'up + date → 紧跟最新日期即“更新”。'],
      ['benefit', '/ˈbenɪfɪt/', 'n./v.', '益处；使受益', 'Students benefit greatly from bilingual reading.', '学生们从双语阅读中受益匪浅。', '短语 benefit from / be of benefit to。'],
      ['evidence', '/ˈevɪdəns/', 'n.', '证据；证明', 'Scientists found clear evidence of water on Mars.', '科学家在火星上发现了水的明确证据。', '不可数名词！形容词 evident（明显的）。'],
      ['approach', '/əˈprəʊtʃ/', 'n./v.', '方法；接近；着手处理', 'We need a creative approach to solving this problem.', '我们需要一种富有创意的方法来解决这个问题。', '搭配 an approach to + doing（to 是介词！）'],
      ['perform', '/pəˈfɔːm/', 'v.', '表演；履行；执行', 'The orchestra performed brilliantly on stage.', '管弦乐团在舞台上演奏得极其出色。', '名词 performance（表演/表现）。'],
      ['enable', '/ɪˈneɪbl/', 'v.', '使能够；使可能', 'The internet enables us to learn anytime, anywhere.', '互联网使我们能够随时随地学习。', 'en（使）+ able → enable sb. to do sth.。'],
      ['origin', '/ˈɒrɪdʒɪn/', 'n.', '起源；起因', 'Every traditional festival has a fascinating origin.', '每个传统节日都有迷人的起源。', '形容词 original（最初的/原创的）。'],
      ['launch', '/lɔːntʃ/', 'v./n.', '发射；发起；上市', 'China launched a new space module successfully.', '中国成功发射了一个新的空间舱。', '一词多义：发射火箭 / 发起项目。'],
      ['gravity', '/ˈɡrævəti/', 'n.', '重力；引力', 'Astronauts float in space due to zero gravity.', '宇航员由于失重在太空中漂浮。', '物理高频词，形容词 grave（严肃的）。'],
      ['independent', '/ˌɪndɪˈpendənt/', 'adj.', '独立的；自立的', 'Critical thinking makes you an independent learner.', '批判性思维让你成为独立学习者。', '名词 independence，搭配 be independent of。'],
      ['principle', '/ˈprɪnsəpl/', 'n.', '原则；法则', 'Honesty is a core principle in scientific research.', '诚实是科学研究的核心原则。', '区分 principle（原则）vs principal（校长/主要的）！'],
      ['diverse', '/daɪˈvɜːs/', 'adj.', '不同的；多种多样的', 'A diverse library opens windows to the world.', '多元化的图书馆为我们打开通向世界的窗口。', '名词 diversity（多样性）。'],
    ],
    grammar: [
      ['现在进行时被动', 'Look! A new wildlife reserve ___ in this valley right now.', ['is being built', 'is building', 'was built', 'has built'], 0, '此刻正在被建造 → am/is/are + being + 过去分词！', '选 is being built。'],
      ['现在完成时被动', 'Over 500 trees ___ in our community since last spring.', ['have been planted', 'have planted', 'are planted', 'were planting'], 0, 'since last spring + 树被种 → have/has + been + 过去分词！', '选 have been planted。'],
      ['过去分词作宾补', 'I want to have my essay ___ by the teacher before Friday.', ['checked', 'check', 'checking', 'to check'], 0, 'have sth. done（让某事被完成）：essay 与 check 为被动关系！', '选 checked。'],
      ['过去分词作状语', '___ by the inspiring speech, the students studied even harder.', ['Encouraged', 'Encouraging', 'Encourage', 'To encourage'], 0, '主语 students 与 encourage 为被动关系 → 过去分词作原因状语！', '选 Encouraged。'],
      ['现在分词作状语', '___ from the hilltop, we can enjoy a full view of the bay.', ['Looking', 'Looked', 'Look', 'To look'], 0, '主语 we 与 look 为主动关系 → 现在分词作状语！', '选 Looking。'],
      ['不定式作定语', 'Yang Liwei became the first Chinese astronaut ___ into space.', ['to travel', 'traveling', 'traveled', 'travel'], 0, 'the first / second / only + 名词 + to do（不定式作后置定语）！', '选 to travel。'],
      ['approach to + doing', 'We discovered an effective approach to ___ new vocabulary.', ['memorizing', 'memorize', 'memorized', 'memorizes'], 0, 'an approach to 中 to 是介词，后接 V-ing！', '选 memorizing。'],
      ['独立主格/with结构', 'With all the homework ___, Tom went out to play basketball.', ['finished', 'finishing', 'finish', 'to finish'], 0, 'with + 宾语 + done（表示被动且已完成）！', '作业是被完成的，选 finished。'],
      ['不定式作目的状语', 'Scientists built the lunar rover ___ soil samples on the moon.', ['to collect', 'collecting', 'collected', 'collect'], 0, '不定式 to do 清晰表达目的“为了收集”', '选 to collect。'],
    ],
  },

  // ==================== 高中二年级 ====================
  '11-1': {
    unitTitles: ['People of Achievement', 'Looking into the Future', 'Fascinating Parks', 'Body Language', 'Working the Land', 'Science & Scientists', 'Non-Restrictive Clauses', 'Noun Clauses'],
    focusSummary: '高二上册核心 · 非限制性定语从句 (which/as)、将来进行时、动名词作主语与名词性从句',
    words: [
      ['vital', '/ˈvaɪtl/', 'adj.', '必不可少的；极其重要的', 'Clean water is vital to all living organisms.', '洁净的水对一切生物至关重要。', '高分写作替换 important：be vital to/for！'],
      ['commit', '/kəˈmɪt/', 'v.', '承诺；投入；犯（错）', 'Tu Youyou committed herself to medical research.', '屠呦呦全身心投入医学研究。', '高频短语：be committed to + doing；名词 commitment。'],
      ['distinct', '/dɪˈstɪŋkt/', 'adj.', '清晰的；截然不同的', 'Each region has a distinct culinary style.', '每个地区都有鲜明的饮食风格。', '名词 distinction（区别）。'],
      ['evaluate', '/ɪˈvæljueɪt/', 'v.', '评价；评估', 'We must evaluate the data before drawing conclusions.', '下结论前必须评估数据。', '词根 value（价值）→ evaluate（估值/评估）。'],
      ['persuade', '/pəˈsweɪd/', 'v.', '劝说；说服', 'She persuaded her team to adopt the cleaner design.', '她说服团队采用了更环保的设计。', '搭配 persuade sb. to do sth.；名词 persuasion。'],
      ['automatic', '/ˌɔːtəˈmætɪk/', 'adj.', '自动的', 'Smart homes feature automatic lighting and climate control.', '智能家居配有自动照明与温控系统。', 'auto（自动）+ matic，副词 automatically。'],
      ['efficient', '/ɪˈfɪʃnt/', 'adj.', '效率高的；有功效的', 'Spaced repetition is an efficient way to master words.', '间隔重复是掌握单词的高效方法。', '名词 efficiency（效率）。'],
      ['detect', '/dɪˈtekt/', 'v.', '发现；查明；侦测', 'Sensors can detect subtle temperature changes instantly.', '传感器能瞬间侦测到微小的温度变化。', '名词 detective（侦探）/ detector（探测器）。'],
      ['accompany', '/əˈkʌmpəni/', 'v.', '陪同；陪伴；伴奏', 'Lightning is usually accompanied by thunder.', '闪电通常伴随着雷声。', '短语 be accompanied by（伴随着）。'],
      ['stretch', '/stretʃ/', 'v./n.', '延伸；伸展', 'The golden coastline stretches for hundreds of miles.', '金色海岸线绵延数百英里。', 'stretch out（伸展/延伸）。'],
      ['gesture', '/ˈdʒestʃə(r)/', 'n./v.', '手势；姿势；示意', 'A warm smile is a universal gesture of friendship.', '温暖的微笑是全世界通用的友好姿态。', 'body language（肢体语言）核心词。'],
      ['interpret', '/ɪnˈtɜːprət/', 'v.', '把……理解为；口译', 'Different cultures may interpret the same gesture differently.', '不同文化可能对同一手势有不同解读。', '名词 interpreter（口译员）。'],
      ['reliable', '/rɪˈlaɪəbl/', 'adj.', '可靠的；可信赖的', 'Always check whether an online source is reliable.', '务必核实网络信息源是否可靠。', '动词 rely（依赖）去 y 改 i 加 able。'],
      ['yield', '/jiːld/', 'n./v.', '产量；产出；屈服', 'Hybrid rice dramatically increased grain yields.', '杂交水稻大幅提高了粮食产量。', '袁隆平课文高频核心词！'],
      ['conventional', '/kənˈvenʃənl/', 'adj.', '传统的；习惯的', 'Solar power provides an alternative to conventional fuels.', '太阳能为传统燃料提供了替代方案。', '反义词 unconventional（非传统的）。'],
      ['suspect', '/səˈspekt/', 'v./n.', '怀疑；嫌疑犯', 'Dr. Snow suspected that the water pump was to blame.', '斯诺医生怀疑问题出在那个水泵上。', '搭配 suspect sb. of sth.。'],
      ['transform', '/trænsˈfɔːm/', 'v.', '使改观；使变形', 'AI is transforming how scientists analyze genomes.', '人工智能正在彻底改变科学家分析基因组的方式。', 'trans（跨越）+ form（形态）= 转变。'],
      ['crucial', '/ˈkruːʃl/', 'adj.', '至关重要的；关键性的', 'Daily consistency is crucial for long-term fluency.', '每日坚持对长期流利度至关重要。', '高分写作顶配词，替换 very important！'],
    ],
    grammar: [
      ['非限制性定语从句 which', 'She passed the IELTS exam with 8.0, ___ surprised everyone.', ['which', 'that', 'what', 'who'], 0, '逗号后非限制性定语从句指代前文整件事 → 只能用 which，绝不用 that！', '选 which。'],
      ['非限制性定语从句 as', '___ is known to all, China has made huge progress in aerospace.', ['As', 'Which', 'That', 'What'], 0, '位于句首表“正如大家所知” → 必用关系代词 As！', '选 As。'],
      ['将来进行时', 'At 9:00 a.m. tomorrow, we ___ our physics experiment in the lab.', ['will be doing', 'did', 'have done', 'do'], 0, '将来某一具体时刻正在进行的动作 → will be + V-ing！', '选 will be doing。'],
      ['动名词作主语', '___ regular notes in class helps deepen your understanding.', ['Taking', 'Take', 'Taken', 'To taking'], 0, '非谓语作主语表一般性习惯行为 → V-ing（谓语用单数！）', '选 Taking。'],
      ['主语从句 What vs That', '___ makes Yuan Longping admirable is his lifelong devotion.', ['What', 'That', 'Whether', 'Why'], 0, '主语从句中缺主语（指“……的事情”）→ 用 What！', 'makes 前缺主语，选 What。'],
      ['主语从句 That', '___ regular exercise improves memory has been proved by science.', ['That', 'What', 'Which', 'Who'], 0, '主语从句结构完整不缺成分 → 用只起连接作用的 That（且不可省略）！', '选 That。'],
      ['表语从句', 'The core question is ___ we can apply this theory in practice.', ['how', 'what', 'which', 'that'], 0, '表语从句意为“我们如何把理论用于实践” → 用 how', '选 how。'],
      ['过去完成时被动', 'Before the rescue arrived, the road ___ by fallen rocks.', ['had been blocked', 'was blocking', 'has been blocked', 'blocked'], 0, 'arrived 之前（过去的过去）且道路被堵 → had been + 过去分词', '选 had been blocked。'],
      ['it 作形式主语', 'It is estimated ___ over 60% of the data comes from satellites.', ['that', 'what', 'which', 'where'], 0, 'It is estimated/reported/believed that...（据估计/据报道……）', '选 that。'],
    ],
  },
  '11-2': {
    unitTitles: ['Cultural Bridges', 'Art & Aesthetics', 'Healthy Lifestyle', 'Adversity & Courage', 'Ocean Exploration', 'Career Planning', 'Syntax & Emphasis', 'Academic Writing'],
    focusSummary: '高二下册核心 · 名词性从句综合、不定式作表语/主语、分词辨析与强调/省略结构',
    words: [
      ['ambition', '/æmˈbɪʃn/', 'n.', '追求的目标；夙愿；野心', 'Her ambition is to design zero-carbon cities.', '她的志向是设计零碳城市。', '形容词 ambitious（有雄心的）。'],
      ['adapt', '/əˈdæpt/', 'v.', '适应；改编', 'Exchange students quickly adapt to life abroad.', '交换生很快适应了国外生活。', '必考辨析：adapt（适应/改编）vs adopt（收养/采纳）！'],
      ['engage', '/ɪnˈɡeɪdʒ/', 'v.', '参加；吸引（注意力）', 'Interactive projects engage learners deeply.', '互动项目能深深吸引学习者。', '短语 engage in（参与）/ be engaged in。'],
      ['perspective', '/pəˈspektɪv/', 'n.', '视角；观点；态度', 'Studying abroad broadens your global perspective.', '出国学习拓宽你的国际视野。', '短语 from one’s perspective（从某人的角度看）。'],
      ['influential', '/ˌɪnfluˈenʃl/', 'adj.', '有很大影响力的', 'This museum exhibits paintings by influential masters.', '这座博物馆展出了极具影响力大师的画作。', 'influence → influential。'],
      ['emerge', '/ɪˈmɜːdʒ/', 'v.', '出现；浮现；暴露', 'New art styles emerged during the Renaissance.', '文艺复兴时期涌现出许多新艺术流派。', '不及物动词，不用于被动语态！'],
      ['contemporary', '/kənˈtemprəri/', 'adj.', '当代的；现代的', 'The gallery blends traditional and contemporary design.', '美术馆融合了传统与当代设计。', '高分写作升级 modern 的绝佳词！'],
      ['permanent', '/ˈpɜːmənənt/', 'adj.', '永久的；永恒的', 'Good habits create permanent positive change.', '好习惯会带来持久的积极改变。', '反义词 temporary（暂时的）。'],
      ['discipline', '/ˈdɪsəplɪn/', 'n./v.', '自律；纪律；学科', 'Self-discipline turns daily effort into excellence.', '自律将每日努力转化为卓越。', '词根 discip（学习），self-discipline（自律）。'],
      ['stimulate', '/ˈstɪmjuleɪt/', 'v.', '激发；促进；刺激', 'Curiosity stimulates creative problem-solving.', '好奇心激发创造性解决问题的能力。', '高频写作动词：stimulate interest/growth。'],
      ['persevere', '/ˌpɜːsəˈvɪə(r)/', 'v.', '坚持；孜孜以求', 'Shackleton’s crew persevered despite bitter cold.', '沙克尔顿的船员不顾严寒坚持不懈。', '名词 perseverance（毅力）。'],
      ['enthusiastic', '/ɪnˌθjuːziˈæstɪk/', 'adj.', '热情的；热心的', 'She is enthusiastic about marine biology.', '她对海洋生物学充满热情。', '搭配 be enthusiastic about...。'],
      ['navigate', '/ˈnævɪɡeɪt/', 'v.', '导航；航行；应对', 'Ancient sailors navigated across oceans by the stars.', '古代水手依靠星辰在海洋中航行。', '名词 navigation（导航）。'],
      ['extend', '/ɪkˈstend/', 'v.', '扩展；延长；延伸', 'China extended ocean exploration to deep-sea trenches.', '中国将海洋探索拓展到了深海海沟。', '名词 extension。'],
      ['withdraw', '/wɪðˈdrɔː/', 'v.', '撤回；退出；取款', 'He refused to withdraw from the tough challenge.', '他拒绝退出这项艰难的挑战。', '不规则变化：withdraw - withdrew - withdrawn！'],
      ['priority', '/praɪˈɒrəti/', 'n.', '优先事项；首要事情', 'Fixing weak grammar points is our top priority.', '补齐语法短板是我们的首要任务。', '短语 top priority / give priority to。'],
      ['acquire', '/əˈkwaɪə(r)/', 'v.', '获得；购得；习得', 'You acquire fluency through active daily practice.', '你通过每日主动练习习得流利度。', '搭配 acquire knowledge/skills。'],
      ['dedicate', '/ˈdedɪkeɪt/', 'v.', '把……奉献给', 'Many teachers dedicate their lives to education.', '许多教师将一生奉献给教育事业。', '短语 dedicate oneself to + doing（to 为介词！）。'],
    ],
    grammar: [
      ['不定式作表语', 'The primary purpose of this project is ___ clean ocean tech.', ['to develop', 'develop', 'developed', 'developing'], 0, '主语为 purpose/goal/aim/plan 时，表语常用 to do 不定式！', '选 to develop。'],
      ['同位语从句 that', 'The news ___ our team won first prize cheered the whole school.', ['that', 'which', 'what', 'where'], 0, '同位语从句解释 news 具体内容且不缺成分 → 只用 that！', '选 that。'],
      ['whether vs if 辨析', '___ the deep-sea probe can reach the trench remains to be seen.', ['Whether', 'If', 'That', 'What'], 0, '主语从句位于句首表“是否” → 只能用 Whether，绝不用 If！', '选 Whether。'],
      ['状语从句省略', 'When ___ to a new culture, keep an open mind.', ['adapting', 'adapt', 'adapted', 'to adapt'], 0, '状语从句主语与主句一致且主动 → 省略主语+be，保留 V-ing！', '选 adapting。'],
      ['现在完成进行时', 'Scientists ___ deep-sea ecosystems for over two decades.', ['have been studying', 'studied', 'are studying', 'study'], 0, '从过去持续到现在并仍在继续 → have/has been + V-ing！', '选 have been studying。'],
      ['强调句疑问形式', 'Was it in the 15th century ___ Zheng He led the great voyages?', ['that', 'when', 'where', 'which'], 0, '强调句的一般疑问句结构：Was/Is it + 被强调部分 + that...?', '选 that。'],
      ['be dedicated to + doing', 'The institute is dedicated to ___ renewable energy solutions.', ['developing', 'develop', 'developed', 'develops'], 0, 'be dedicated to 中 to 为介词，后接动名词！', '选 developing。'],
      ['过去分词作前置定语', 'The ___ data helped engineers redesign the hull.', ['collected', 'collecting', 'collect', 'to collect'], 0, 'data 与 collect 为被动完成关系，用过去分词作定语', '选 collected。'],
      ['wh-ever 让步从句', '___ difficult the problem seems, break it into small steps.', ['However', 'Whatever', 'Whenever', 'Wherever'], 0, '修饰形容词 difficult 表“无论多么” → 用 However (= No matter how)！', '选 However。'],
    ],
  },

  // ==================== 高中三年级 ====================
  '12-1': {
    unitTitles: ['Scientific Inquiry', 'Media Literacy', 'Green Economy', 'Ethics & AI', 'World Literature', 'Inversion & Subjunctive', 'Gaokao Syntax I', 'Global Academy Prep'],
    focusSummary: '高三上册高考与国际高中学术衔接 · 倒装句、虚拟语气、独立主格与复杂非谓语',
    words: [
      ['hypothesis', '/haɪˈpɒθəsɪs/', 'n.', '假说；假设', 'Experiments are designed to test a clear hypothesis.', '实验旨在检验一个清晰的假说。', '学术复数：hypotheses（is → es）。'],
      ['phenomenon', '/fəˈnɒmɪnən/', 'n.', '现象', 'Urban heat islands are a well-documented phenomenon.', '城市热岛效应是一个有充分记录的现象。', '高频不规则复数：phenomena！'],
      ['consequence', '/ˈkɒnsɪkwəns/', 'n.', '结果；后果', 'Every policy decision carries long-term consequences.', '每项政策决定都会带来长期后果。', '短语 in consequence / as a consequence of。'],
      ['substantial', '/səbˈstænʃl/', 'adj.', '大量的；实质性的', 'The team achieved substantial gains in battery life.', '团队在电池续航方面取得了实质性突破。', '高分写作替掉 big / large。'],
      ['controversial', '/ˌkɒntrəˈvɜːʃl/', 'adj.', '有争议的', 'AI-generated art remains a controversial topic.', 'AI 生成艺术仍是一个充满争议的话题。', '名词 controversy（争议）。'],
      ['objective', '/əbˈdʒektɪv/', 'adj./n.', '客观的；目标', 'Good journalism relies on objective reporting.', '优秀新闻报道依托于客观陈述。', '反义词 subjective（主观的）。'],
      ['bias', '/ˈbaɪəs/', 'n./v.', '偏见；偏向', 'Researchers work carefully to eliminate data bias.', '研究人员严谨消除数据偏差。', '形容词 biased（有偏见的）。'],
      ['verify', '/ˈverɪfaɪ/', 'v.', '核实；证实', 'Always verify claims against primary evidence.', '务必根据一手证据核实论断。', '词根 ver（真实）+ ify（使）→ 证实。'],
      ['sustainable', '/səˈsteɪnəbl/', 'adj.', '可持续的', 'Cities are investing heavily in sustainable transit.', '各城市正大力投资可持续交通。', '动词 sustain（维持），高考环保第一高频词！'],
      ['allocate', '/ˈæləkeɪt/', 'v.', '分配；划拨', 'Wise learners allocate extra time to weak modules.', '明智的学习者会给薄弱模块分配额外时间。', '搭配 allocate A to B；名词 allocation。'],
      ['diminish', '/dɪˈmɪnɪʃ/', 'v.', '减少；削弱', 'Poor sleep can seriously diminish cognitive focus.', '睡眠不足会严重削弱认知专注力。', '高分学术词，同义 decrease / weaken。'],
      ['inevitable', '/ɪnˈevɪtəbl/', 'adj.', '不可避免的', 'Technological disruption is inevitable in modern history.', '技术变革在现代史上不可避免。', 'in（不）+ evitable（可避免的）。'],
      ['ethical', '/ˈeθɪkl/', 'adj.', '伦理的；道德的', 'Autonomous systems must follow strict ethical guidelines.', '自主系统必须遵循严格的伦理准则。', '名词 ethics（伦理学）。'],
      ['accountable', '/əˈkaʊntəbl/', 'adj.', '负有责任的', 'Leaders must remain accountable for public outcomes.', '领导者必须对公共结果负责。', '短语 hold sb. accountable for...。'],
      ['compelling', '/kəmˈpelɪŋ/', 'adj.', '令人信服的；引人入胜的', 'She presented a compelling argument backed by stats.', '她提出了有数据支撑的极具说服力的论点。', '托福/雅思/高考续写高阶词！'],
      ['subtle', '/ˈsʌtl/', 'adj.', '微妙的；细微的', 'Great translators capture subtle shifts in tone.', '优秀的译者能捕捉语气的细微变化。', '注意字母 b 不发音！读 /ˈsʌtl/。'],
      ['paradox', '/ˈpærədɒks/', 'n.', '悖论；自相矛盾的情况', 'More choice can sometimes create a paradox of stress.', '更多选择有时反而会制造压力悖论。', '形容词 paradoxical。'],
      ['synthesis', '/ˈsɪnθəsɪs/', 'n.', '综合；合成', 'Her essay offered a brilliant synthesis of three theories.', '她的论文精彩地综合了三种理论。', '动词 synthesize（综合/合成）。'],
    ],
    grammar: [
      ['Only 倒装句', 'Only by reviewing mistakes daily ___ achieve steady breakthroughs.', ['can we', 'we can', 'we could', 'do we can'], 0, 'Only + 状语置于句首 → 主句必须部分倒装（助动词/情态动词提前）！', '选 can we。'],
      ['否定副词句首倒装', 'Never before ___ such rapid progress in renewable energy.', ['have we seen', 'we have seen', 'did we saw', 'we saw'], 0, 'Never / Seldom / Hardly / Not only 放句首 → 部分倒装！', '选 have we seen。'],
      ['与过去相反虚拟语气', 'If he ___ the warning earlier, the mistake would not have happened.', ['had noticed', 'noticed', 'notices', 'would notice'], 0, '与过去事实相反：从句 had done，主句 would have done！', '选 had noticed。'],
      ['wish 虚拟语气', 'I wish I ___ more time to explore the science lab yesterday.', ['had had', 'have', 'had', 'would have'], 0, 'wish 对过去遗憾用 had + 过去分词 (had had)！', 'yesterday 为过去，选 had had。'],
      ['独立主格结构', 'Weather ___, the outdoor astronomy camp will start at dusk.', ['permitting', 'permits', 'permitted', 'to permit'], 0, '名词 Weather 与 permit 为主动关系且无连词 → 独立主格 Weather permitting！', '选 permitting。'],
      ['Not only 倒装', 'Not only ___ fluent English, but she also writes vivid essays.', ['does she speak', 'she speaks', 'speaks she', 'is she speak'], 0, 'Not only 放句首 → 前半句部分倒装，but also 后不倒装！', '选 does she speak。'],
      ['having done 完成式分词', '___ all the references, he began drafting his research report.', ['Having checked', 'Checking', 'Checked', 'To check'], 0, '分词动作明显发生在主句动作之前且为主动 → Having + 过去分词！', '选 Having checked。'],
      ['It is high time 虚拟', 'It is high time that we ___ concrete action to save water.', ['took', 'take', 'will take', 'have taken'], 0, 'It is (high) time that... 从句用过去式或 should + V原形！', '选 took。'],
      ['非谓语逻辑主语', 'The paper ___ next week will examine global climate models.', ['to be published', 'published', 'publishing', 'being published'], 0, 'next week 表将来 + paper 被发表 → to be done！', '选 to be published。'],
    ],
  },
  '12-2': {
    unitTitles: ['Critical Thinking', 'Rhetoric & Style', 'Global Governance', 'Innovation & AI', 'Continuation Writing', 'Gaokao Cloze Traps', 'Final Sprint A', 'University Ready'],
    focusSummary: '高三下册终极冲刺与大学/国际学校衔接 · 混合虚拟、语法填空高频陷阱与长难句剖析',
    words: [
      ['articulate', '/ɑːˈtɪkjuleɪt/', 'v./adj.', '清晰表达；口齿清楚的', 'Learn to articulate complex ideas in concise English.', '学会用简洁的英语清晰表达复杂观点。', '高阶写作与面试必备词。'],
      ['coherent', '/kəʊˈhɪərənt/', 'adj.', '连贯的；条理清晰的', 'A top-band essay requires a coherent logical flow.', '高分作文需要连贯的逻辑脉络。', '名词 coherence（连贯性，雅思/高考评分项）。'],
      ['empirical', '/ɪmˈpɪrɪkl/', 'adj.', '实证的；以实验为依据的', 'Their claim is supported by strong empirical evidence.', '他们的论断有强有力的实证证据支持。', '学术阅读高频词。'],
      ['pragmatic', '/præɡˈmætɪk/', 'adj.', '务实的；实用主义的', 'The committee adopted a pragmatic roadmap for reform.', '委员会采纳了一套务实的改革路线图。', '反义词 idealistic（理想主义的）。'],
      ['resilient', '/rɪˈzɪliənt/', 'adj.', '有韧性的；能迅速恢复的', 'Resilient learners bounce back stronger after setbacks.', '有韧性的学习者在挫折后会更强地反弹。', '名词 resilience（韧性），高考高频正能量词！'],
      ['comprehensive', '/ˌkɒmprɪˈhensɪv/', 'adj.', '全面的；综合的', 'We completed a comprehensive review of all twelve grades.', '我们完成了对十二个年级的全面复习。', '词根 comprehend（理解/包含）。'],
      ['criteria', '/kraɪˈtɪəriə/', 'n.', '标准；准则（复数）', 'Make sure your essay meets all grading criteria.', '确保你的作文符合所有评分标准。', '单数 criterion → 复数 criteria！'],
      ['ambiguous', '/æmˈbɪɡjuəs/', 'adj.', '模棱两可的；含糊的', 'Avoid ambiguous wording in formal arguments.', '正式议论文中要避免模棱两可的措辞。', '名词 ambiguity。'],
      ['correlate', '/ˈkɒrəleɪt/', 'v.', '相互关联', 'Consistent vocabulary review correlates strongly with reading speed.', '持续词汇复习与阅读速度高度正相关。', '搭配 correlate with；名词 correlation。'],
      ['mitigate', '/ˈmɪtɪɡeɪt/', 'v.', '减轻；缓和', 'Reforestation helps mitigate extreme climate risks.', '植树造林有助于缓和极端气候风险。', '高分环保写作动词，替掉 reduce！'],
      ['paradigm', '/ˈpærədaɪm/', 'n.', '范式；典范', 'Deep learning triggered a paradigm shift in science.', '深度学习引发了科学界的范式转变。', '字母 g 不发音！读 /ˈpærədaɪm/。'],
      ['catalyst', '/ˈkætəlɪst/', 'n.', '催化剂；促成因素', 'Curiosity acts as a catalyst for lifelong learning.', '好奇心是终身学习的催化剂。', '化学与议论文双栖高阶词。'],
      ['autonomous', '/ɔːˈtɒnəməs/', 'adj.', '自主的；自治的', 'Autonomous vehicles rely on multi-sensor fusion.', '自动驾驶车辆依赖多传感器融合。', '名词 autonomy（自主权）。'],
      ['consensus', '/kənˈsensəs/', 'n.', '共识；一致意见', 'Scientists reached a global consensus on clean energy.', '科学家们在清洁能源问题上达成了全球共识。', '注意拼写 con-sen-sus（不是 c！）。'],
      ['trajectory', '/trəˈdʒektəri/', 'n.', '轨道；发展轨迹', 'Daily discipline shapes your long-term growth trajectory.', '日常自律塑造你长期的成长轨迹。', '物理弹道与抽象趋势双义词。'],
      ['integrity', '/ɪnˈteɡrəti/', 'n.', '诚实正直；完整性', 'Academic integrity is the foundation of scholarship.', '学术诚信是治学的根基。', '词根 integr（完整）。'],
      ['altruistic', '/ˌæltruˈɪstɪk/', 'adj.', '利他的；无私的', 'Altruistic actions strengthen community trust.', '无私的善举增强社区信任。', '名词 altruism（利他主义）。'],
      ['benchmark', '/ˈbentʃmɑːk/', 'n./v.', '基准；标杆', 'Past exam papers serve as a reliable benchmark.', '历年真题是可靠的水平基准。', '合成词：bench + mark。'],
    ],
    grammar: [
      ['混合虚拟语气', 'If she had studied medicine then, she ___ a surgeon now.', ['would be', 'would have been', 'will be', 'is'], 0, '从句对过去 (had done)，主句对现在 (now) → 主句用 would + 动词原形！', '选 would be。'],
      ['as 引导倒装让步', 'Hard ___ the final sprint was, every student kept pushing.', ['as', 'although', 'while', 'even'], 0, 'adj./adv./n. + as/though + 主语 + 谓语（倒装让步，绝不用 although！）', '选 as。'],
      ['what vs that 陷阱', '___ surprised the reviewers was ___ the prototype worked on the first try.', ['What; that', 'That; what', 'Which; that', 'What; which'], 0, '前空作主语用 What；后空表语从句结构完整用 that！', '选 What; that。'],
      ['主谓一致 with 伴随', 'The scientist, along with two assistants, ___ conducting the trial.', ['is', 'are', 'were', 'have'], 0, 'A + along with / together with / as well as + B 作主语，谓语由 A 决定！', '主语 The scientist 为单数，选 is。'],
      ['动词不定式主动表被动', 'This complex grammar rule is actually easy ___.', ['to understand', 'to be understood', 'understanding', 'understood'], 0, '主语 + be + easy/hard/difficult + to do（主动形式表被动意义！）', '选 to understand。'],
      ['it 作形式宾语', 'We consider ___ essential to verify every source before citing.', ['it', 'that', 'this', 'one'], 0, 'find / consider / make + it + adj. + to do（形式宾语必用 it！）', '选 it。'],
      ['where 抽象地点定语从句', 'We reached a stage ___ daily habits run almost automatically.', ['where', 'which', 'that', 'what'], 0, '抽象地点名词 stage / situation / point / case 后从句完整 → 用 where！', '选 where。'],
      ['No sooner...than 倒装', 'No sooner ___ the bell rung than the students opened their papers.', ['had', 'did', 'has', 'was'], 0, 'No sooner + had + 主语 + done + than + 过去时（一……就……）！', '选 had。'],
      ['there being 动名词复合结构', 'There is little chance of ___ a major error after triple verification.', ['there being', 'there is', 'being there', 'to be'], 0, '介词 of 后接 there be 的动名词形式 there being！', '选 there being。'],
    ],
  },
};

const EDITION_UNIT_FLAVOR: Record<TextbookEditionId, { prefixZh: string; styleTag: string }> = {
  pep: { prefixZh: '人教', styleTag: 'PEP 同步' },
  fltrp: { prefixZh: '外研', styleTag: '新标准模块' },
  yilin: { prefixZh: '译林', styleTag: '牛津译林' },
  oxford_sh: { prefixZh: '沪教', styleTag: '牛津上海' },
  bnu: { prefixZh: '北师大', styleTag: '跨学科精编' },
  hebei: { prefixZh: '冀教', styleTag: '情境主线' },
};

/**
 * Edition-specific bonus words per grade stage (3 words × 6 editions × 3 stages)
 * so switching editions enriches the active bank with textbook-authentic vocabulary!
 */
const EDITION_BONUS_WORDS: Record<TextbookEditionId, Record<GradeStage, RawWordTuple[]>> = {
  pep: {
    primary: [
      ['crayon', '/ˈkreɪən/', 'n.', '蜡笔', 'Draw a rainbow with your crayon.', '用你的蜡笔画一道彩虹。', '人教 PEP 小学高频文具词。'],
      ['playground', '/ˈpleɪɡraʊnd/', 'n.', '操场', 'We run on the big playground.', '我们在大操场上跑步。', '人教 PEP 校园核心词。'],
      ['festival', '/ˈfestɪvl/', 'n.', '节日', 'We love the Spring Festival.', '我们喜欢春节。', '人教 PEP 文化专题词。'],
    ],
    junior: [
      ['resolution', '/ˌrezəˈluːʃn/', 'n.', '决心；决定', 'I made a New Year’s resolution to read daily.', '我立下新年决心每天阅读。', '人教初中核心词：make a resolution。'],
      ['discussion', '/dɪˈskʌʃn/', 'n.', '讨论；商量', 'We had a lively discussion in English class.', '我们在英语课上进行了热烈讨论。', '动词 discuss + ion。'],
      ['environment', '/ɪnˈvaɪrənmənt/', 'n.', '环境', 'Everyone should care for the environment.', '每个人都应该爱护环境。', '注意拼写 en-vi-ron-ment（别漏 n！）。'],
    ],
    senior: [
      ['heritage', '/ˈherɪtɪdʒ/', 'n.', '遗产（指国家或社会历史遗产）', 'Dunhuang caves are a priceless world heritage.', '敦煌莫高窟是无价的世界遗产。', '人教必修二高频主题词。'],
      ['virtue', '/ˈvɜːtʃuː/', 'n.', '高尚的道德；美德', 'Patience and honesty are timeless virtues.', '耐心和诚实是永恒的美德。', '人教必修三核心主题词。'],
      ['civilisation', '/ˌsɪvəlaɪˈzeɪʃn/', 'n.', '文明；文明世界', 'Rivers nurtured the earliest human civilisations.', '河流孕育了最早的人类文明。', '美式 spelling: civilization。'],
    ],
  },
  fltrp: {
    primary: [
      ['module', '/ˈmɒdjuːl/', 'n.', '模块；单元', 'Let us start Module One together.', '让我们一起开始第一模块。', '外研版《新标准》标志性单元词！'],
      ['naughty', '/ˈnɔːti/', 'adj.', '淘气的', 'That little monkey is very naughty.', '那只小猴子非常淘气。', '外研小学核心高频形容词。'],
      ['postcard', '/ˈpəʊstkɑːd/', 'n.', '明信片', 'Daming sent a postcard from New York.', '大明从纽约寄了一张明信片。', '外研版主角 Daming 经典课文词。'],
    ],
    junior: [
      ['vocabulary', '/vəˈkæbjələri/', 'n.', '词汇；词汇量', 'Reading stories helps expand your vocabulary.', '读故事有助于扩大词汇量。', '外研八上 Module 1 核心首词！'],
      ['pronounce', '/prəˈnaʊns/', 'v.', '发音', 'Can you pronounce this long word?', '你能读准这个长单词吗？', '外研新标准听说重点词。'],
      ['pioneer', '/ˌpaɪəˈnɪə(r)/', 'n.', '开拓者；先驱者', 'She is a pioneer in green technology.', '她是绿色科技的先驱。', '外研初中人物模块高频词。'],
    ],
    senior: [
      ['evolve', '/ɪˈvɒlv/', 'v.', '进化；逐步发展', 'Languages evolve constantly across centuries.', '语言在几个世纪中不断演变。', '外研选修生物与语言主题高频词。'],
      ['insight', '/ˈɪnsaɪt/', 'n.', '洞悉；深刻见解', 'Classic novels offer deep insight into human nature.', '经典小说提供对人性的深刻洞察。', '短语 gain insight into...。'],
      ['breakthrough', '/ˈbreɪkθruː/', 'n.', '重大突破', 'The team celebrated a scientific breakthrough.', '团队庆祝了一项科学重大突破。', '外研科技模块顶配词！'],
    ],
  },
  yilin: {
    primary: [
      ['timetable', '/ˈtaɪmteɪbl/', 'n.', '课程表；时间表', 'Look at our new school timetable.', '看我们的新课程表。', '牛津译林小学高频特色词！'],
      ['skate', '/skeɪt/', 'v.', '滑冰；溜冰', 'Can you skate well in winter?', '冬天你滑冰滑得好吗？', '译林小学运动单元经典词。'],
      ['holiday', '/ˈhɒlədeɪ/', 'n.', '假日；假期', 'Where did you go for the National Day holiday?', '国庆假期你去哪儿了？', '译林六上核心高频词。'],
    ],
    junior: [
      ['humour', '/ˈhjuːmə(r)/', 'n.', '幽默', 'My best friend has a good sense of humour.', '我最好的朋友很有幽默感。', '译林八上 Unit 1 必考短语：sense of humour！'],
      ['generous', '/ˈdʒenərəs/', 'adj.', '慷慨的；大方的', 'She is generous and willing to share with others.', '她很慷慨，乐意与人分享。', '译林八上人物描写高频词。'],
      ['wildlife', '/ˈwaɪldlaɪf/', 'n.', '野生动物', 'Zhalong Nature Reserve protects rare wildlife.', '扎龙自然保护区保护珍稀野生动物。', '译林八上生态单元经典课文词。'],
    ],
    senior: [
      ['potential', '/pəˈtenʃl/', 'n./adj.', '潜力；潜在的', 'Realizing your full potential starts with small goals.', '发挥全部潜力从小目标开始。', '译林高中必修一第一课核心主题词！'],
      ['architecture', '/ˈɑːkɪtektʃə(r)/', 'n.', '建筑设计；建筑风格', 'Suzhou gardens showcase timeless Chinese architecture.', '苏州园林展现了永恒的中式建筑美学。', '译林高中文化模块高频词。'],
      ['flourish', '/ˈflʌrɪʃ/', 'v.', '繁荣；茁壮成长', 'Art and science flourished along the Silk Road.', '艺术与科学沿着丝绸之路蓬勃发展。', '译林高阶写作亮点词。'],
    ],
  },
  oxford_sh: {
    primary: [
      ['supermarket', '/ˈsuːpəmɑːkɪt/', 'n.', '超市', 'We buy fresh fruit at the supermarket.', '我们在超市买新鲜水果。', '牛津上海版都市生活核心词。'],
      ['underground', '/ˌʌndəˈɡraʊnd/', 'n.', '地铁', 'We take the underground to the Bund.', '我们乘地铁去外滩。', '沪教版常用英式地铁表达 underground！'],
      ['pavilion', '/pəˈvɪliən/', 'n.', '亭子；展馆', 'We visited the China Pavilion in Shanghai.', '我们参观了上海中华艺术宫展馆。', '沪教版城市文化高频词。'],
    ],
    junior: [
      ['encyclopaedia', '/ɪnˌsaɪkləˈpiːdiə/', 'n.', '百科全书', 'Look up dinosaurs in the encyclopaedia.', '在百科全书里查一查恐龙资料。', '沪教八上 Unit 1 招牌首课词！'],
      ['intelligent', '/ɪnˈtelɪdʒənt/', 'adj.', '聪明的；智能的', 'Smart cities use intelligent traffic networks.', '智慧城市使用智能交通网络。', '名词 intelligence（AI = Artificial Intelligence）。'],
      ['exchange', '/ɪksˈtʃeɪndʒ/', 'n./v.', '交流；交换', 'She joined an educational exchange programme.', '她参加了教育交流项目。', '沪教初中高频国际交流词。'],
    ],
    senior: [
      ['metropolis', '/məˈtrɒpəlɪs/', 'n.', '大都市', 'Shanghai is a vibrant international metropolis.', '上海是一座充满活力的国际大都市。', '沪教高中都市专题核心词。'],
      ['entrepreneur', '/ˌɒntrəprəˈnɜː(r)/', 'n.', '创业者；企业家', 'Young entrepreneurs bring fresh tech to daily life.', '年轻创业者为日常生活带来新技术。', '沪教商科与国际化高阶词。'],
      ['aesthetic', '/iːsˈθetɪk/', 'adj.', '审美的；美学的', 'Good product design balances function and aesthetic appeal.', '优秀的产品设计兼顾功能与美感。', '沪教高中艺术与设计高阶词。'],
    ],
  },
  bnu: {
    primary: [
      ['mocky', '/ˈmɒki/', 'n.', '小猴莫奇（教材角色）', 'Mocky likes to help his friends learn English.', '莫奇喜欢帮朋友们学英语。', '北师大小学经典故事小伙伴！'],
      ['calendar', '/ˈkælɪndə(r)/', 'n.', '日历', 'Mark the sports day on the calendar.', '在日历上标出运动会日期。', '北师大小学时间管理高频词。'],
      ['planet', '/ˈplænɪt/', 'n.', '行星', 'Earth is our shared blue planet.', '地球是我们共同的蓝色星球。', '北师大科学探究主题词。'],
    ],
    junior: [
      ['teamwork', '/ˈtiːmwɜːk/', 'n.', '团队合作', 'Great teamwork helped us win the robotics contest.', '出色的团队合作帮我们赢得了机器人比赛。', '北师大初中项目式学习核心词。'],
      ['experiment', '/ɪkˈsperɪmənt/', 'n./v.', '实验；尝试', 'We recorded every step of the chemistry experiment.', '我们记录了化学实验的每一步。', '搭配 do an experiment。'],
      ['invention', '/ɪnˈvenʃn/', 'n.', '发明；发明物', 'Paper-making was a world-changing invention.', '造纸术是一项改变世界的发明。', '动词 invent + ion。'],
    ],
    senior: [
      ['dynamic', '/daɪˈnæmɪk/', 'adj.', '充满活力的；动态的', 'Modern science is a dynamic, collaborative field.', '现代科学是一个充满活力的协作领域。', '北师大高中高频学术形容词。'],
      ['framework', '/ˈfreɪmwɜːk/', 'n.', '框架；体系', 'Build a logical framework before writing your essay.', '动笔写作文前先搭好逻辑框架。', '北师大与国际高中写作必备词。'],
      ['innovation', '/ˌɪnəˈveɪʃn/', 'n.', '创新；革新', 'Continuous innovation drives sustainable growth.', '持续创新推动可持续发展。', '动词 innovate，形容词 innovative。'],
    ],
  },
  hebei: {
    primary: [
      ['doughnut', '/ˈdəʊnʌt/', 'n.', '甜甜圈', 'Danny loves eating sweet doughnuts.', '丹尼喜欢吃甜甜甜圈。', '冀教版主角 Danny 标志高频词！'],
      ['kilometre', '/ˈkɪləmiːtə(r)/', 'n.', '千米；公里', 'Beijing is about 300 kilometres from Shijiazhuang.', '北京距石家庄约三百公里。', '冀教版旅行距离核心词。'],
      ['festival', '/ˈfestɪvl/', 'n.', '节日', 'We eat dumplings at the Spring Festival.', '我们在春节吃饺子。', '冀教版文化故事核心词。'],
    ],
    junior: [
      ['silk', '/sɪlk/', 'n.', '丝绸', 'The Silk Road connected East and West.', '丝绸之路连接了东方与西方。', '冀教初中丝绸之路主线单元词！'],
      ['diary', '/ˈdaɪəri/', 'n.', '日记', 'Keeping an English diary boosts writing fluency.', '坚持写英文日记能大幅提升写作流畅度。', '区分 diary（日记）vs dairy（乳制品）！'],
      ['encourage', '/ɪnˈkʌrɪdʒ/', 'v.', '鼓励；激励', 'Good teachers encourage students to ask questions.', '好老师鼓励学生提出问题。', '搭配 encourage sb. to do sth.。'],
    ],
    senior: [
      ['milestone', '/ˈmaɪlstəʊn/', 'n.', '里程碑', 'Finishing high school is a major life milestone.', '完成高中学习是人生的重要里程碑。', 'mile + stone = 里程碑。'],
      ['collaborate', '/kəˈlæbəreɪt/', 'v.', '合作；协作', 'Students collaborate across disciplines to solve problems.', '学生们跨学科协作解决问题。', '搭配 collaborate with；名词 collaboration。'],
      ['endeavour', '/ɪnˈdevə(r)/', 'n./v.', '努力；竭力', 'Space exploration is a shared human endeavour.', '太空探索是全人类共同的事业。', '美式 endeavor，高阶书面词。'],
    ],
  },
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hydrateWordTuple(
  tuple: RawWordTuple,
  id: string,
  sector: SectorId
): VocabWord {
  const [word, ipa, pos, zh, example, exampleZh, tip] = tuple;
  const escaped = escapeRegExp(word);
  const reg = new RegExp(`\\b${escaped}[a-z]*\\b`, 'i');
  const exampleBlank = reg.test(example) ? example.replace(reg, '___') : `${example} (___)`;
  return {
    id,
    sector,
    word,
    ipa,
    pos,
    zh,
    example,
    exampleBlank,
    exampleZh,
    tip,
  };
}

function getSemesterKey(grade: number, semester: 1 | 2): SemesterKey {
  return `${clampGrade(grade)}-${normalizeSemester(semester)}`;
}

/**
 * Returns active vocabulary for the selected K12 grade, semester, and textbook edition.
 * CRITICAL: Grade 8 Semester 1 PEP returns the full existing 442-word VOCAB_LIST untouched!
 */
export function getActiveVocabForCurriculum(settings: CurriculumSettings): VocabWord[] {
  const grade = clampGrade(settings.currentGrade);
  const semester = normalizeSemester(settings.currentSemester);

  if (grade === 8 && semester === 1 && settings.edition === 'pep') {
    return VOCAB_LIST;
  }

  const key = getSemesterKey(grade, semester);
  const blueprint = K12_SEMESTER_BANK[key] || K12_SEMESTER_BANK['8-1'];
  const stage = getGradeStage(grade);
  const editionBonus = EDITION_BONUS_WORDS[settings.edition]?.[stage] || [];

  const mergedTuples: RawWordTuple[] = [...blueprint.words];
  const existingLower = new Set(mergedTuples.map((w) => w[0].toLowerCase()));
  for (const bonus of editionBonus) {
    if (!existingLower.has(bonus[0].toLowerCase())) {
      existingLower.add(bonus[0].toLowerCase());
      mergedTuples.push(bonus);
    }
  }

  return mergedTuples.map((tuple, idx) => {
    const sector = SECTORS_ORDERED[idx % SECTORS_ORDERED.length];
    return hydrateWordTuple(tuple, `k12-${settings.edition}-g${grade}s${semester}-${idx + 1}`, sector);
  });
}

/**
 * Returns active 4-option grammar questions for the selected K12 grade, semester, and edition.
 * CRITICAL: Grade 8 Semester 1 PEP returns the full existing GRAMMAR_QUESTIONS untouched!
 */
export function getActiveGrammarForCurriculum(settings: CurriculumSettings): GrammarQuestion[] {
  const grade = clampGrade(settings.currentGrade);
  const semester = normalizeSemester(settings.currentSemester);

  if (grade === 8 && semester === 1 && settings.edition === 'pep') {
    return GRAMMAR_QUESTIONS;
  }

  const key = getSemesterKey(grade, semester);
  const blueprint = K12_SEMESTER_BANK[key] || K12_SEMESTER_BANK['8-1'];

  return blueprint.grammar.map((tuple, idx) => {
    const [tag, prompt, options, answerIndex, formula, explanation] = tuple;
    const sector = SECTORS_ORDERED[idx % SECTORS_ORDERED.length];
    const shift = (idx * 3 + grade + semester) % 4;
    const rotatedOptions = [0, 1, 2, 3].map((pos) => options[(pos - shift + 4) % 4]);
    const rotatedAnswerIndex = (answerIndex + shift) % 4;
    return {
      id: `k12gr-${settings.edition}-g${grade}s${semester}-${idx + 1}`,
      sector,
      tag,
      prompt,
      options: rotatedOptions,
      answerIndex: rotatedAnswerIndex,
      formula,
      explanation,
      isG7Gap: grade <= 7 && sector === 'G7',
    };
  });
}

export function getCurriculumFocusSummary(settings: CurriculumSettings): string {
  const grade = clampGrade(settings.currentGrade);
  const semester = normalizeSemester(settings.currentSemester);
  if (grade === 8 && semester === 1 && settings.edition === 'pep') {
    return '2025 新版人教八上全量 442 词 + 初一地基补漏 + 海淀听说读写全真题库';
  }
  const blueprint = K12_SEMESTER_BANK[getSemesterKey(grade, semester)] || K12_SEMESTER_BANK['8-1'];
  const ed = getEditionMeta(settings.edition);
  return `${ed.shortName} · ${blueprint.focusSummary}`;
}

export function getCurriculumUnitLabel(settings: CurriculumSettings, sector: SectorId): string {
  const grade = clampGrade(settings.currentGrade);
  const semester = normalizeSemester(settings.currentSemester);

  if (grade === 8 && semester === 1 && settings.edition === 'pep') {
    const sec = SECTOR_MAP[sector];
    return sec ? `${sec.unitLabel} · ${sec.titleEn}` : sector;
  }

  const ed = getEditionMeta(settings.edition);
  const flavor = EDITION_UNIT_FLAVOR[settings.edition];
  const blueprint = K12_SEMESTER_BANK[getSemesterKey(grade, semester)] || K12_SEMESTER_BANK['8-1'];
  const gradeTag = getGradeLabel(grade, semester, true);

  if (sector === 'G7') {
    return `${flavor.prefixZh} ${gradeTag} · 启航热身 (${flavor.styleTag})`;
  }

  const unitIdx = Math.max(0, Math.min(7, Number(sector.slice(1)) - 1));
  const topic = blueprint.unitTitles[unitIdx] || `Topic ${unitIdx + 1}`;
  return `${ed.unitPrefix} ${unitIdx + 1} · ${topic}`;
}
