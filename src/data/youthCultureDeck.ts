/**
 * Age-Segmented Positive Chinese K1–K12 Youth Pop Culture & Bilingual Deck (2025–2026)
 *
 * Shared across BOTH universes:
 * - Tactical Universe (《苍穹行动 · 战术词域 / APEX LEXICON》)
 * - Starlight Girls' Universe (《星穹手账 · 梦想咖啡与时尚学院 / STARLIGHT ATELIER》)
 *
 * Strict Content & IP Redlines:
 * - 100% original fictional IP, virtual band ("星音社 · NOVA ECHO"), goods, and tea recipes.
 * - ZERO third-party game, anime, celebrity, beverage brand, or copyrighted song references.
 * - ZERO vulgar, insulting, or toxic slang ("烂梗") — 100% healthy, growth-mindset, parent-approved.
 */

export type YouthAgeBand = 'k1_3' | 'k4_6' | 'k7_9' | 'k10_12';

export type UniverseTheme = 'tactical' | 'starlight' | 'both';

export type TrendPhraseCategory =
  | 'campus_slang'
  | 'growth_mindset'
  | 'social_vibe'
  | 'culture_tech';

export type OriginalGoodsKind = 'badge' | 'acrylic_stand' | 'laser_card' | 'charm_chain';

export type GoodsRarityTier = 'uncommon' | 'rare' | 'epic' | 'legendary' | 'collection';

export interface AgeBandProfile {
  band: YouthAgeBand;
  label: string;
  gradeRangeLabel: string;
  toneGuide: string;
  parentSafetyNote: string;
  sampleGreetingZh: string;
  sampleGreetingEn: string;
}

export interface YouthTrendPhrase {
  id: string;
  zhPhrase: string;
  enIdiom: string;
  ipa: string;
  meaningZh: string;
  usageExampleEn: string;
  usageExampleZh: string;
  ageBands: readonly YouthAgeBand[];
  universe: UniverseTheme;
  category: TrendPhraseCategory;
  comboCalloutZh: string;
  comboCalloutEn: string;
  petBubbleZh: string;
  petBubbleEn: string;
}

export interface OriginalGoodsItem {
  id: string;
  name: string;
  enName: string;
  kind: OriginalGoodsKind;
  kindLabel: string;
  ageBands: readonly YouthAgeBand[];
  universe: UniverseTheme;
  rarity: GoodsRarityTier;
  accentHex: string;
  icon: string;
  vibeNote: string;
  englishWordHook: string;
  englishWordZh: string;
}

export interface TeaVocabCue {
  en: string;
  zh: string;
}

export interface OriginalTeaRecipe {
  id: string;
  name: string;
  enName: string;
  ageBands: readonly YouthAgeBand[];
  caffeineFree: boolean;
  colorHex: string;
  accentHex: string;
  baseNote: string;
  orderPhraseEn: string;
  orderPhraseZh: string;
  keyVocabulary: readonly TeaVocabCue[];
  quizPromptZh: string;
  quizOptions: readonly [string, string, string, string];
  quizAnswerIndex: 0 | 1 | 2 | 3;
  quizExplanation: string;
}

export interface NovaEchoMember {
  id: string;
  nameZh: string;
  nameEn: string;
  roleZh: string;
  roleEn: string;
  accentHex: string;
  signatureMottoZh: string;
  signatureMottoEn: string;
}

export interface OriginalMusicStagePrompt {
  id: string;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  ageBands: readonly YouthAgeBand[];
  memberId: string;
  memberNameZh: string;
  memberNameEn: string;
  songTitleZh: string;
  songTitleEn: string;
  bpm: number;
  cheerCryZh: string;
  cheerCryEn: string;
  interviewPromptEn: string;
  interviewPromptZh: string;
  rhythmLyricEn: string;
  rhythmLyricZh: string;
  positiveValueNote: string;
  options: readonly [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

/**
 * Maps numeric K1–K12 grade (1..12) to its developmental & pop-culture age band.
 */
export function getAgeBandFromGrade(grade: number): YouthAgeBand {
  const safeGrade = Number.isFinite(grade) ? Math.round(grade) : 8;
  if (safeGrade <= 3) return 'k1_3';
  if (safeGrade <= 6) return 'k4_6';
  if (safeGrade <= 9) return 'k7_9';
  return 'k10_12';
}

export const AGE_BAND_META: Record<YouthAgeBand, AgeBandProfile> = {
  k1_3: {
    // Developmental note: early-elementary playful exploration stage
    band: 'k1_3',
    label: '萌趣探索季',
    gradeRangeLabel: '小学 1–3 年级',
    toneGuide: '童趣押韵、可爱伙伴陪伴、简短高频日常口语与零咖啡因暖饮体验',
    parentSafetyNote: '全绿低龄纯净词库，零复杂网络梗，侧重礼貌表达与自信开口',
    sampleGreetingZh: '元气满满出发啦！今天和小搭档一起点亮新星星！',
    sampleGreetingEn: 'Full of energy today! Let us light up new stars together!',
  },
  k4_6: {
    // Developmental note: upper-elementary badge collection & independence stage
    band: 'k4_6',
    label: '星光成长季',
    gradeRangeLabel: '小学 4–6 年级',
    toneGuide: '鼓励“小孩哥/小孩姐”式自主探索、学习搭子协作、轻收集徽章与透卡成就感',
    parentSafetyNote: '精选积极校园正能量热词，强化地道句型与合作精神',
    sampleGreetingZh: '今日份学习搭子已就位，水灵灵地拿下新关卡！',
    sampleGreetingEn: 'Your study buddy is ready—let us ace this stage smoothly!',
  },
  k7_9: {
    // Developmental note: middle-school dignity, autonomy & peer-resonance stage
    band: 'k7_9',
    label: '灵感跃升季',
    gradeRangeLabel: '初中 7–9 年级',
    toneGuide: '拒绝说教、平等酷炫、以2025–2026正向校园热词对接中考与国际高中地道表达',
    parentSafetyNote: '严格剔除低俗烂梗与饭圈攀比，把审美与热爱转化为硬核词汇和实拼战绩',
    sampleGreetingZh: '状态在线，今天这波英语含金量直接拉满，稳稳拿捏！',
    sampleGreetingEn: 'Locked in and ready—let us nail today’s English goals with ease!',
  },
  k10_12: {
    // Developmental note: high-school critical thinking & global horizon stage
    band: 'k10_12',
    label: '国际视野季',
    gradeRangeLabel: '高中 10–12 年级',
    toneGuide: '兼具美学松弛感、学术韧性与真实“活人感”，直连高考及雅思托福高分表达',
    parentSafetyNote: '高阶思辨与文化自信语境，培养从容应考与跨文化沟通能力',
    sampleGreetingZh: '保持松弛感与韧性，从从容容做自己成长的主理人。',
    sampleGreetingEn: 'Stay composed and resilient—curate your own breakthrough today.',
  },
};

/**
 * 24 Positive 2025–2026 Chinese K1–K12 Youth Catchphrases mapped to idiomatic English.
 */
export const YOUTH_TREND_PHRASES: readonly YouthTrendPhrase[] = [
  // ======================== K1–K3 (萌趣探索期) ========================
  {
    id: 'tp-k13-energy',
    zhPhrase: '元气满满',
    enIdiom: 'Full of energy',
    ipa: '/fʊl əv ˈen.ə.dʒi/',
    meaningZh: '精神饱满、充满阳光活力',
    usageExampleEn: 'I feel full of energy for my English adventure!',
    usageExampleZh: '我元气满满，准备开启英语大冒险啦！',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '元气满满！连续答对超棒的！',
    comboCalloutEn: 'Full of energy! Awesome streak!',
    petBubbleZh: '元气满满！我们今天学三个亮晶晶的新词吧！',
    petBubbleEn: 'Full of energy! Let us learn shiny new words today!',
  },
  {
    id: 'tp-k13-cheerduck',
    zhPhrase: '加油鸭',
    enIdiom: 'Way to go!',
    ipa: '/weɪ tuː ɡəʊ/',
    meaningZh: '轻松可爱的加油鼓劲，夸赞做得真棒',
    usageExampleEn: 'Way to go! You read every word so clearly.',
    usageExampleZh: '加油鸭！每个单词都读得清清楚楚！',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'starlight',
    category: 'campus_slang',
    comboCalloutZh: '加油鸭！小星星都在为你鼓掌！',
    comboCalloutEn: 'Way to go! The stars are cheering for you!',
    petBubbleZh: '加油鸭！答完这组就有香香的草莓温奶喝啦！',
    petBubbleEn: 'Way to go! Warm berry milk is waiting after this set!',
  },
  {
    id: 'tp-k13-shine',
    zhPhrase: '闪闪发光',
    enIdiom: 'Shine bright',
    ipa: '/ʃaɪn braɪt/',
    meaningZh: '像小星星一样自信发光、展现优点',
    usageExampleEn: 'Every time you practice, you shine bright!',
    usageExampleZh: '每次认真练习，你都在闪闪发光！',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '闪闪发光！你就是今日词境小明星！',
    comboCalloutEn: 'Shine bright! You are today’s word star!',
    petBubbleZh: '认真记词的样子，真的在闪闪发光呀！',
    petBubbleEn: 'You shine bright whenever you focus!',
  },
  {
    id: 'tp-k13-highfive',
    zhPhrase: '超默契贴贴',
    enIdiom: 'High five!',
    ipa: '/haɪ faɪv/',
    meaningZh: '和好朋友或萌宠默契击掌庆祝',
    usageExampleEn: 'High five! We solved the puzzle together.',
    usageExampleZh: '击掌贴贴！我们一起解开谜题啦！',
    ageBands: ['k1_3'],
    universe: 'starlight',
    category: 'social_vibe',
    comboCalloutZh: '击掌贴贴！默契值满分！',
    comboCalloutEn: 'High five! Perfect teamwork!',
    petBubbleZh: '和你当学习伙伴，超默契贴贴！',
    petBubbleEn: 'High five! Best study buddy ever!',
  },
  {
    id: 'tp-k13-prodigy',
    zhPhrase: '冲鸭小先锋',
    enIdiom: 'You got this!',
    ipa: '/juː ɡɒt ðɪs/',
    meaningZh: '勇敢向前冲，相信自己一定行',
    usageExampleEn: 'You got this! Try reading the clue aloud.',
    usageExampleZh: '冲鸭！把线索大声读出来，你一定行！',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'tactical',
    category: 'growth_mindset',
    comboCalloutZh: '冲鸭小先锋！三连命中势不可挡！',
    comboCalloutEn: 'You got this! Unstoppable triple hit!',
    petBubbleZh: '小先锋冲鸭，新关卡马上点亮！',
    petBubbleEn: 'You got this! Next stage unlocked soon!',
  },

  // ======================== K4–K6 (徽章成长独立期) ========================
  {
    id: 'tp-k46-prodigy-kid',
    zhPhrase: '实力派小孩哥/小孩姐',
    enIdiom: 'Young prodigy',
    ipa: '/jʌŋ ˈprɒd.ɪ.dʒi/',
    meaningZh: '2024–2026 年度正能量热词：年纪虽小却专注专业、实力过人',
    usageExampleEn: 'She solved the tough reading task like a true young prodigy.',
    usageExampleZh: '她攻克高难阅读题的样子，妥妥的实力派小孩姐！',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'both',
    category: 'campus_slang',
    comboCalloutZh: '实力派上线！这波操作稳得像高手！',
    comboCalloutEn: 'Young prodigy mode! Clean and sharp!',
    petBubbleZh: '专注记词的你，就是书店里最酷的实力派！',
    petBubbleEn: 'Focused and fearless—a true young prodigy!',
  },
  {
    id: 'tp-k46-buddy',
    zhPhrase: '神仙学习搭子',
    enIdiom: 'Study buddy',
    ipa: '/ˈstʌd.i ˈbʌd.i/',
    meaningZh: '志同道合、互相打气一起进步的陪伴型伙伴',
    usageExampleEn: 'Having a positive study buddy makes review time fly.',
    usageExampleZh: '有个正向学习搭子，复习时间过得飞快。',
    ageBands: ['k4_6', 'k7_9', 'k10_12'],
    universe: 'both',
    category: 'social_vibe',
    comboCalloutZh: '神仙搭子默契拉满，连胜继续冲！',
    comboCalloutEn: 'Best study buddy synergy—keep the streak rolling!',
    petBubbleZh: '我是你的专属英语搭子，今天一起打卡不掉队！',
    petBubbleEn: 'Your loyal study buddy is here—let us check in!',
  },
  {
    id: 'tp-k46-effortless',
    zhPhrase: '水灵灵地拿下',
    enIdiom: 'Ace it smoothly',
    ipa: '/eɪs ɪt ˈsmuːð.li/',
    meaningZh: '轻松自然、毫无拖泥带水地漂亮完成任务',
    usageExampleEn: 'He practiced the syllables and aced the spelling quiz smoothly.',
    usageExampleZh: '他按音节练熟后，水灵灵地拿下了拼写小测！',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'both',
    category: 'campus_slang',
    comboCalloutZh: '水灵灵地拿下！干脆利落！',
    comboCalloutEn: 'Aced it smoothly! Clean sweep!',
    petBubbleZh: '这组高频词，咱们水灵灵地一起拿下！',
    petBubbleEn: 'Let us ace this word set smoothly!',
  },
  {
    id: 'tp-k46-countonme',
    zhPhrase: '包的，交给我',
    enIdiom: 'Consider it done!',
    ipa: '/kənˈsɪd.ər ɪt dʌn/',
    meaningZh: '自信爽快地接下挑战，表示“没问题、稳稳办好”',
    usageExampleEn: 'Finish five new words before dinner? Consider it done!',
    usageExampleZh: '晚饭前搞定五个新词？包的，交给我！',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'tactical',
    category: 'campus_slang',
    comboCalloutZh: '包的！这一波目标全部精准清空！',
    comboCalloutEn: 'Consider it done! All targets cleared!',
    petBubbleZh: '今天的听力小任务？包的，听完一遍就过关！',
    petBubbleEn: 'Today’s listening quest? Consider it done!',
  },
  {
    id: 'tp-k46-mutual',
    zhPhrase: '双向奔赴的成长',
    enIdiom: 'Mutual effort',
    ipa: '/ˈmjuː.tʃu.əl ˈef.ət/',
    meaningZh: '彼此珍惜、共同努力达成美好目标的正向连接',
    usageExampleEn: 'Great progress comes from mutual effort between you and your goals.',
    usageExampleZh: '进步就是你与热爱之间的双向奔赴。',
    ageBands: ['k4_6', 'k7_9', 'k10_12'],
    universe: 'starlight',
    category: 'growth_mindset',
    comboCalloutZh: '双向奔赴！你的努力正在点亮星穹！',
    comboCalloutEn: 'Mutual effort! Your hard work lights the sky!',
    petBubbleZh: '你认真练词，我为你寄来名校明信片，双向奔赴呀！',
    petBubbleEn: 'You master words, I send postcards—mutual effort!',
  },
  {
    id: 'tp-k46-friendly',
    zhPhrase: '学霸友好型任务',
    enIdiom: 'Learner-friendly',
    ipa: '/ˈlɜː.nər ˈfrend.li/',
    meaningZh: '2026《咬文嚼字》流行语“××友好型”：贴心适配、科学减负又高效',
    usageExampleEn: 'Short twelve-minute rounds make daily practice truly learner-friendly.',
    usageExampleZh: '12 分钟微战波次，妥妥的学霸友好型节奏！',
    ageBands: ['k4_6', 'k7_9', 'k10_12'],
    universe: 'both',
    category: 'culture_tech',
    comboCalloutZh: '友好型微循环通关，高效不累眼！',
    comboCalloutEn: 'Learner-friendly rhythm—fast, clear, and fun!',
    petBubbleZh: '每局只要几分钟，超级友好型学习节奏哦！',
    petBubbleEn: 'Short bursts of fun—super learner-friendly!',
  },

  // ======================== K7–K9 (初中青春期尊严与共鸣期) ========================
  {
    id: 'tp-k79-nanie',
    zhPhrase: '稳稳拿捏',
    enIdiom: 'Nail it with ease',
    ipa: '/neɪl ɪt wɪð iːz/',
    meaningZh: '对知识点和节奏胸有成竹、精准掌控',
    usageExampleEn: 'Once you spot the tense clue, you can nail this grammar item with ease.',
    usageExampleZh: '抓住时态线索后，这道语法题直接稳稳拿捏！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'campus_slang',
    comboCalloutZh: '稳稳拿捏！高难词条一枪破盾！',
    comboCalloutEn: 'Nailed it with ease! Precision mastery!',
    petBubbleZh: '这杯半糖少冰特调的英语点单，稳稳拿捏！',
    petBubbleEn: 'Half sugar, less ice—you nailed that order with ease!',
  },
  {
    id: 'tp-k79-value-rising',
    zhPhrase: '含金量还在上升',
    enIdiom: 'Growing in value every day',
    ipa: '/ˈɡrəʊ.ɪŋ ɪn ˈvæl.juː ˈev.ri deɪ/',
    meaningZh: '坚持积累的实力随着时间越发凸显，越到考场越显硬核',
    usageExampleEn: 'Every wrong word you clear today keeps growing in value before finals.',
    usageExampleZh: '今天清零的每个错词，越临近大考含金量还在上升！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '这波全对的含金量还在上升！',
    comboCalloutEn: 'Your mastery keeps growing in value!',
    petBubbleZh: '每天坚持 6 维打卡，你的英语含金量还在上升！',
    petBubbleEn: 'Daily 6-skill streaks keep growing in value!',
  },
  {
    id: 'tp-k79-emotional-boost',
    zhPhrase: '情绪价值拉满',
    enIdiom: 'Full emotional boost',
    ipa: '/fʊl ɪˈməʊ.ʃən.əl buːst/',
    meaningZh: '带来愉悦、安心、被尊重与被鼓舞的正向心理能量',
    usageExampleEn: 'My pet companion gives me a full emotional boost after a tough exam.',
    usageExampleZh: '大考之后来星穹小店打卡，萌宠陪伴直接把情绪价值拉满！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'starlight',
    category: 'social_vibe',
    comboCalloutZh: '星光连击，情绪价值直接拉满！',
    comboCalloutEn: 'Starlight combo—full emotional boost!',
    petBubbleZh: '今天辛苦啦，先来一口云朵桃桃茶，给你情绪价值拉满！',
    petBubbleEn: 'Great effort today—sending you a full emotional boost!',
  },
  {
    id: 'tp-k79-spotlight',
    zhPhrase: '实力硬控全场',
    enIdiom: 'Steal the spotlight',
    ipa: '/stiːl ðə ˈspɒt.laɪt/',
    meaningZh: '凭借过硬表现瞬间吸引全场目光、掌控全局节奏',
    usageExampleEn: 'Her fluent pronunciation stole the spotlight at the school English festival.',
    usageExampleZh: '她一口流畅英语在校园英语节上直接硬控全场！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'campus_slang',
    comboCalloutZh: '五连精准校准！直接硬控全场！',
    comboCalloutEn: '5x streak—you just stole the spotlight!',
    petBubbleZh: '星音社舞台灯光亮起，用你的英语实力硬控全场吧！',
    petBubbleEn: 'Stage lights up—time to steal the spotlight!',
  },
  {
    id: 'tp-k79-citywalk',
    zhPhrase: '双语 Citywalk',
    enIdiom: 'Urban exploration',
    ipa: '/ˈɜː.bən ˌek.spləˈreɪ.ʃən/',
    meaningZh: '漫步伦敦书店、牛津秋叶或京都街巷，在真实场景里自在学英语',
    usageExampleEn: 'A weekend urban exploration turns street signs into living vocabulary.',
    usageExampleZh: '来场双语 Citywalk，让街角招牌变成鲜活词汇！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'starlight',
    category: 'social_vibe',
    comboCalloutZh: '漫游解锁新地标，Citywalk 战绩 +1！',
    comboCalloutEn: 'New landmark unlocked on your urban exploration!',
    petBubbleZh: '今天想去伦敦雨雾书店还是京都樱花茶馆 Citywalk？',
    petBubbleEn: 'Ready for a London bookshop or Kyoto urban exploration?',
  },
  {
    id: 'tp-k79-handcrafted',
    zhPhrase: '纯手搓硬核实力',
    enIdiom: 'Built from scratch',
    ipa: '/bɪlt frɒm skrætʃ/',
    meaningZh: '2026《咬文嚼字》年度流行语“手搓”：不走捷径、亲手打磨出来的真本事',
    usageExampleEn: 'Every badge in my showcase was built from scratch through real practice.',
    usageExampleZh: '展示柜里每枚典藏徽章，都是我一题一题纯手搓出来的硬核实力！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'culture_tech',
    comboCalloutZh: '纯手搓满级连胜，不靠运气靠真本事！',
    comboCalloutEn: 'Built from scratch—100% earned mastery!',
    petBubbleZh: '一词一词手搓出来的星光礼裙，穿上去才最耀眼！',
    petBubbleEn: 'Built from scratch—earned couture shines brightest!',
  },
  {
    id: 'tp-k79-rocksolid',
    zhPhrase: '地基夯爆了',
    enIdiom: 'Rock-solid mastery',
    ipa: '/rɒk ˈsɒl.ɪd ˈmɑː.stər.i/',
    meaningZh: '2026《咬文嚼字》流行语“夯爆了”：基础打得极扎实、表现惊艳超强',
    usageExampleEn: 'After clearing the grammar vault, your foundation is rock-solid.',
    usageExampleZh: '把语法补漏区刷通后，你的英语地基直接夯爆了！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'tactical',
    category: 'campus_slang',
    comboCalloutZh: '这波语法准确度直接夯爆了！',
    comboCalloutEn: 'Rock-solid mastery—flawless accuracy!',
    petBubbleZh: '音标和词根地基夯爆了，长难词一眼看穿！',
    petBubbleEn: 'Rock-solid foundation—long words are easy now!',
  },
  {
    id: 'tp-k79-selfpride',
    zhPhrase: '爱你老己，稳步变强',
    enIdiom: 'Be proud of yourself',
    ipa: '/biː praʊd əv jɔːˈself/',
    meaningZh: '2025 青年年度正能量热词：懂得肯定自己的点滴努力，不自我内耗',
    usageExampleEn: 'Be proud of yourself—finishing one focused round beats procrastinating.',
    usageExampleZh: '爱你老己！今天能坐下来完成一轮专注，就已经赢过拖延！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '爱你老己！坚持到底的你超酷！',
    comboCalloutEn: 'Be proud of yourself—consistency wins!',
    petBubbleZh: '哪怕今天只攻克 5 个难词，也要说一声“爱你老己”！',
    petBubbleEn: 'Be proud of yourself for every step forward!',
  },
  {
    id: 'tp-k79-cultural-dna',
    zhPhrase: '中式美学 DNA 觉醒',
    enIdiom: 'Cultural pride awakens',
    ipa: '/ˈkʌl.tʃər.əl praɪd əˈweɪ.kənz/',
    meaningZh: '2026《咬文嚼字》流行语：用自信流畅的英语向世界讲好中国故事与东方美学',
    usageExampleEn: 'Sharing traditional tea culture in English makes our cultural pride awaken.',
    usageExampleZh: '用英语向国际友人介绍中式茶韵，中式美学 DNA 瞬间觉醒！',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    category: 'culture_tech',
    comboCalloutZh: '双语讲好东方韵味，文化自信满分！',
    comboCalloutEn: 'Cultural pride awakens—bilingual brilliance!',
    petBubbleZh: '用英文介绍桂花乌龙和青花瓷纹，超有格调！',
    petBubbleEn: 'Describing osmanthus oolong in English—pure elegance!',
  },

  // ======================== K10–K12 (高中思辨与国际视野期) ========================
  {
    id: 'tp-k1012-composed',
    zhPhrase: '从从容容 · 游刃有余',
    enIdiom: 'Composed and in full command',
    ipa: '/kəmˈpəʊzd ænd ɪn fʊl kəˈmɑːnd/',
    meaningZh: '2025《咬文嚼字》流行语：胸有成竹、从容破局的考场松弛感',
    usageExampleEn: 'With 90-point phase mastery, you walk into the exam composed and in full command.',
    usageExampleZh: '90 分阶段赛稳稳达标，走上考场自然从从容容、游刃有余。',
    ageBands: ['k10_12', 'k7_9'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '从从容容，游刃有余！高阶题轻松破局！',
    comboCalloutEn: 'Composed and in full command!',
    petBubbleZh: '慢一拍呼吸，从从容容读完长难句，答案就在眼前。',
    petBubbleEn: 'Breathe easy—composed and in full command.',
  },
  {
    id: 'tp-k1012-resilience',
    zhPhrase: '成长韧性拉满',
    enIdiom: 'Unbreakable resilience',
    ipa: '/ʌnˈbreɪ.kə.bəl rɪˈzɪl.jəns/',
    meaningZh: '2025 年度青年与《咬文嚼字》双榜热词“韧性”：遇挫迅速校准、越战越强',
    usageExampleEn: 'Turning every missed item into a rematch builds unbreakable resilience.',
    usageExampleZh: '把每道偏差题都靶向校准清零，就是真正的成长韧性。',
    ageBands: ['k10_12', 'k7_9'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '逆风翻盘，成长韧性拉满！',
    comboCalloutEn: 'Unbreakable resilience—epic comeback!',
    petBubbleZh: '一次偏差不算什么，校准之后你的韧性更强啦！',
    petBubbleEn: 'Calibrate and rise—unbreakable resilience!',
  },
  {
    id: 'tp-k1012-authentic',
    zhPhrase: '地道“活人感”表达',
    enIdiom: 'Authentic human voice',
    ipa: '/ɔːˈθen.tɪk ˈhjuː.mən vɔɪs/',
    meaningZh: '2025《咬文嚼字》热词“活人感”：告别僵硬模板，写出自然鲜活的高分英文',
    usageExampleEn: 'Specific stories give your English essay an authentic human voice.',
    usageExampleZh: '用真实细节替代空泛套话，英文作文立刻充满高级“活人感”！',
    ageBands: ['k10_12'],
    universe: 'both',
    category: 'culture_tech',
    comboCalloutZh: '地道德分句！充满高级活人感！',
    comboCalloutEn: 'Authentic human voice—band-8 phrasing!',
    petBubbleZh: '别背死板模板，用鲜活细节写出你的专属英文声音！',
    petBubbleEn: 'Skip stiff templates—write with an authentic human voice!',
  },
  {
    id: 'tp-k1012-curator',
    zhPhrase: '人生主理人 · 拿到大结果',
    enIdiom: 'Curate your own breakthrough',
    ipa: '/kjʊəˈreɪt jɔːr əʊn ˈbreɪk.θruː/',
    meaningZh: '2026《咬文嚼字》热词“大结果”×“主理人”：主动规划节奏，用小胜利汇成大突破',
    usageExampleEn: 'Treat each study sprint as a craft and curate your own breakthrough.',
    usageExampleZh: '做自己学习节奏的主理人，把每日小胜积攒成考场大结果！',
    ageBands: ['k10_12'],
    universe: 'both',
    category: 'growth_mindset',
    comboCalloutZh: '稳扎稳打，拿到今日阶段大结果！',
    comboCalloutEn: 'Curated your own breakthrough!',
    petBubbleZh: '欢迎回到你的星穹手账，今天也是掌控节奏的主理人！',
    petBubbleEn: 'Welcome back—curate your own breakthrough today!',
  },
];

/**
 * 16 Original Copyright-Free "谷子" (Goods) Collectibles across all 4 age bands & 4 craft types.
 */
export const ORIGINAL_GOODS_COLLECTION: readonly OriginalGoodsItem[] = [
  // K1–K3
  {
    id: 'gd-k13-star-badge',
    name: '元气小星软胶吧唧',
    enName: 'Sunny Star Soft Badge',
    kind: 'badge',
    kindLabel: '吧唧徽章',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'both',
    rarity: 'uncommon',
    accentHex: '#fbbf24',
    icon: '🌟',
    vibeNote: '圆润安全软胶质感，记录第一次全对的闪亮瞬间',
    englishWordHook: 'sparkle',
    englishWordZh: '闪烁；闪耀',
  },
  {
    id: 'gd-k13-bunny-stand',
    name: '糯米垂耳兔迷你立牌',
    enName: 'Mochi Bunny Mini Stand',
    kind: 'acrylic_stand',
    kindLabel: '亚克力立牌',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'starlight',
    rarity: 'rare',
    accentHex: '#f9a8d4',
    icon: '🐰',
    vibeNote: '抱胡萝卜看绘本的萌兔立牌，桌面陪伴超治愈',
    englishWordHook: 'cozy',
    englishWordZh: '温暖舒适的',
  },
  {
    id: 'gd-k13-rainbow-card',
    name: '彩虹词境闪耀透卡',
    enName: 'Rainbow Word Holo Card',
    kind: 'laser_card',
    kindLabel: '镭射透卡',
    ageBands: ['k1_3'],
    universe: 'both',
    rarity: 'uncommon',
    accentHex: '#38bdf8',
    icon: '🌈',
    vibeNote: '迎着阳光举起来，能透过透明卡片看到彩虹框',
    englishWordHook: 'bright',
    englishWordZh: '明亮的；聪明的',
  },
  {
    id: 'gd-k13-bell-chain',
    name: '云朵小铃铛书包挂链',
    enName: 'Cloud Chime Bag Charm',
    kind: 'charm_chain',
    kindLabel: '星光挂链',
    ageBands: ['k1_3', 'k4_6'],
    universe: 'starlight',
    rarity: 'rare',
    accentHex: '#93c5fd',
    icon: '🔔',
    vibeNote: '走起路来轻轻晃动的小云朵挂链，打卡 3 天就能领',
    englishWordHook: 'cheerful',
    englishWordZh: '快乐的；兴高采烈的',
  },

  // K4–K6
  {
    id: 'gd-k46-buddy-badge',
    name: '学习搭子双星吧唧',
    enName: 'Twin-Star Buddy Pin',
    kind: 'badge',
    kindLabel: '吧唧徽章',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'both',
    rarity: 'rare',
    accentHex: '#34d399',
    icon: '🤝',
    vibeNote: '马口铁细闪磨砂工艺，代表默契协作与双向奔赴',
    englishWordHook: 'teamwork',
    englishWordZh: '团队合作',
  },
  {
    id: 'gd-k46-corgi-stand',
    name: '布丁柯基书屋立牌',
    enName: 'Pudding Corgi Café Stand',
    kind: 'acrylic_stand',
    kindLabel: '亚克力立牌',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'starlight',
    rarity: 'epic',
    accentHex: '#fb923c',
    icon: '🐶',
    vibeNote: '戴着小贝雷帽端奶茶的柯基，双面高清夹层印刷',
    englishWordHook: 'loyal',
    englishWordZh: '忠诚的；可靠的',
  },
  {
    id: 'gd-k46-sky-card',
    name: '纸飞机航线镭射透卡',
    enName: 'Paper-Plane Skyline Card',
    kind: 'laser_card',
    kindLabel: '镭射透卡',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'both',
    rarity: 'rare',
    accentHex: '#60a5fa',
    icon: '✈️',
    vibeNote: '印有全球梦想城市坐标的透明手账卡，适合拍照打卡',
    englishWordHook: 'journey',
    englishWordZh: '旅程；成长之路',
  },
  {
    id: 'gd-k46-wing-chain',
    name: '星羽双面亚克力挂链',
    enName: 'Starfeather Acrylic Keychain',
    kind: 'charm_chain',
    kindLabel: '星光挂链',
    ageBands: ['k4_6', 'k7_9'],
    universe: 'both',
    rarity: 'epic',
    accentHex: '#a78bfa',
    icon: '🪶',
    vibeNote: '透亮渐变星羽吊坠，挂在痛包拉链上回头率满分',
    englishWordHook: 'soar',
    englishWordZh: '高飞；猛升',
  },

  // K7–K9
  {
    id: 'gd-k79-nova-badge',
    name: '星音社 · 鎏金镭射吧唧',
    enName: 'NOVA ECHO Gilded Holo Pin',
    kind: 'badge',
    kindLabel: '吧唧徽章',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'starlight',
    rarity: 'legendary',
    accentHex: '#f472b6',
    icon: '🎵',
    vibeNote: '星音社舞台应援典藏款，75mm 大尺寸星碎镭射膜，凭真实听力战绩解锁',
    englishWordHook: 'resonance',
    englishWordZh: '共鸣；回响',
  },
  {
    id: 'gd-k79-quicksand-stand',
    name: '极光花房流沙亚克力立牌',
    enName: 'Aurora Glasshouse Quicksand Stand',
    kind: 'acrylic_stand',
    kindLabel: '亚克力立牌',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'starlight',
    rarity: 'legendary',
    accentHex: '#2dd4bf',
    icon: '✨',
    vibeNote: '轻摇可见星尘流沙缓缓飘落，象征稳稳拿捏的松弛感',
    englishWordHook: 'serene',
    englishWordZh: '宁静从容的',
  },
  {
    id: 'gd-k79-apex-card',
    name: '苍穹精锐 · 银翼战术透卡',
    enName: 'Apex Wing Tactical Holo Card',
    kind: 'laser_card',
    kindLabel: '镭射透卡',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'tactical',
    rarity: 'epic',
    accentHex: '#38bdf8',
    icon: '🛡️',
    vibeNote: '几何金属线框全息卡，专为连胜破盾的硬核词境先锋打造',
    englishWordHook: 'precision',
    englishWordZh: '精准；精密',
  },
  {
    id: 'gd-k79-wolf-chain',
    name: '星狼极光痛包挂链',
    enName: 'Starwolf Aurora Bag Chain',
    kind: 'charm_chain',
    kindLabel: '星光挂链',
    ageBands: ['k7_9', 'k10_12'],
    universe: 'both',
    rarity: 'collection',
    accentHex: '#facc15',
    icon: '🐺',
    vibeNote: '暗金孤狼与星月链扣，男女生痛包/战术背包都百搭的硬核谷子',
    englishWordHook: 'fearless',
    englishWordZh: '无畏的；勇敢的',
  },

  // K10–K12
  {
    id: 'gd-k1012-oxford-badge',
    name: '牛津秋叶 · 暗纹烤漆吧唧',
    enName: 'Oxford Autumn Enamel Pin',
    kind: 'badge',
    kindLabel: '吧唧徽章',
    ageBands: ['k10_12', 'k7_9'],
    universe: 'both',
    rarity: 'legendary',
    accentHex: '#f59e0b',
    icon: '🍁',
    vibeNote: '仿古铜烤漆学院盾徽，纪念 90 分阶段赛实打实通关',
    englishWordHook: 'scholarship',
    englishWordZh: '学识；奖学金',
  },
  {
    id: 'gd-k1012-celestial-stand',
    name: '星穹圣羽 · 典藏棱镜立牌',
    enName: 'Celestial Plume Prism Stand',
    kind: 'acrylic_stand',
    kindLabel: '亚克力立牌',
    ageBands: ['k10_12', 'k7_9'],
    universe: 'starlight',
    rarity: 'collection',
    accentHex: '#fef08a',
    icon: '👑',
    vibeNote: '高透折光厚亚克力典藏摆件，只靠真实学术里程碑亲手点亮',
    englishWordHook: 'milestone',
    englishWordZh: '里程碑',
  },
  {
    id: 'gd-k1012-library-card',
    name: '伦敦雨雾书店 · 烫银藏书透卡',
    enName: 'London Bookshop Foil Card',
    kind: 'laser_card',
    kindLabel: '镭射透卡',
    ageBands: ['k10_12'],
    universe: 'starlight',
    rarity: 'epic',
    accentHex: '#c084fc',
    icon: '📖',
    vibeNote: '复古书票风格透明卡片，夹在单词本里仪式感与活人感拉满',
    englishWordHook: 'eloquent',
    englishWordZh: '雄辩的；表达流畅的',
  },
  {
    id: 'gd-k1012-compass-chain',
    name: '星轨罗盘金属挂链',
    enName: 'Astral Compass Metal Chain',
    kind: 'charm_chain',
    kindLabel: '星光挂链',
    ageBands: ['k10_12', 'k7_9'],
    universe: 'both',
    rarity: 'collection',
    accentHex: '#67e8f9',
    icon: '🧭',
    vibeNote: '刻有“Stay Composed”微铭文的精工罗盘挂链，象征长期主义与韧性',
    englishWordHook: 'resilience',
    englishWordZh: '韧性；抗压复原力',
  },
];

/**
 * 12 Original Café / Specialty Milk-Tea & Warm Drink Recipes (ZERO real beverage brands!).
 * Every recipe embeds authentic English ordering cues suitable for its age band.
 */
export const ORIGINAL_TEA_RECIPES: readonly OriginalTeaRecipe[] = [
  // K1–K3 (100% Caffeine-Free!)
  {
    id: 'tea-k13-honey-milk',
    name: '暖暖蜂蜜鲜奶',
    enName: 'Warm Honey Milk',
    ageBands: ['k1_3', 'k4_6'],
    caffeineFree: true,
    colorHex: '#fef3c7',
    accentHex: '#f59e0b',
    baseNote: '零咖啡因鲜奶 + 轻甜洋槐花蜜，护胃又暖心',
    orderPhraseEn: 'May I have a cup of warm honey milk, please?',
    orderPhraseZh: '请问可以给我一杯暖暖蜂蜜鲜奶吗？',
    keyVocabulary: [
      { en: 'warm milk', zh: '温牛奶' },
      { en: 'a cup of', zh: '一杯……' },
      { en: 'please', zh: '请（礼貌点单）' },
    ],
    quizPromptZh: '礼貌点一杯“温热的蜂蜜牛奶”，哪句英文最地道？',
    quizOptions: [
      'May I have a cup of warm honey milk, please?',
      'Give me ice water right now.',
      'I want a big spicy burger.',
      'Where is the bus station?',
    ],
    quizAnswerIndex: 0,
    quizExplanation: 'May I have..., please? 是国际通用最礼貌的点单句型，warm 表示“温热的”。',
  },
  {
    id: 'tea-k13-cloud-berry',
    name: '云朵草莓厚奶昔',
    enName: 'Cloud Berry Milkshake',
    ageBands: ['k1_3', 'k4_6'],
    caffeineFree: true,
    colorHex: '#fbcfe8',
    accentHex: '#ec4899',
    baseNote: '零咖啡因新鲜草莓打底 + 绵密云朵奶盖',
    orderPhraseEn: 'One cloud berry milkshake with less sugar, please!',
    orderPhraseZh: '请来一杯少糖的云朵草莓奶昔！',
    keyVocabulary: [
      { en: 'berry milkshake', zh: '莓果奶昔' },
      { en: 'less sugar', zh: '少糖' },
    ],
    quizPromptZh: '点云朵草莓奶昔时想表达“少糖”，英文怎么说？',
    quizOptions: ['less sugar', 'more salt', 'extra pepper', 'no cup'],
    quizAnswerIndex: 0,
    quizExplanation: 'less sugar 表示“少糖”，健康控糖在国外点单超级高频！',
  },
  {
    id: 'tea-k13-apple-fizz',
    name: '青苹果星光泡泡饮',
    enName: 'Green Apple Star Fizz',
    ageBands: ['k1_3', 'k4_6'],
    caffeineFree: true,
    colorHex: '#bbf7d0',
    accentHex: '#22c55e',
    baseNote: '零咖啡因青苹果鲜榨汁 + 清爽微气泡',
    orderPhraseEn: 'I would like a green apple fizz, no ice, please.',
    orderPhraseZh: '我想要一杯青苹果泡泡饮，去冰，谢谢。',
    keyVocabulary: [
      { en: 'I would like', zh: '我想要……' },
      { en: 'no ice', zh: '去冰' },
    ],
    quizPromptZh: '想要饮料“去冰（不加冰）”，应该告诉店员哪一项？',
    quizOptions: ['no ice', 'extra ice', 'hot soup', 'double cheese'],
    quizAnswerIndex: 0,
    quizExplanation: 'no ice = 去冰；less ice = 少冰；regular ice = 正常冰。',
  },

  // K4–K6
  {
    id: 'tea-k46-peach-fruit',
    name: '云朵白桃鲜果茶',
    enName: 'Cloud White Peach Fruit Tea',
    ageBands: ['k4_6', 'k7_9'],
    caffeineFree: false,
    colorHex: '#fed7aa',
    accentHex: '#fb923c',
    baseNote: '清甜水蜜桃果肉 + 低因轻焙果茶基底',
    orderPhraseEn: 'Can I get a white peach fruit tea, half sugar and less ice?',
    orderPhraseZh: '可以来一杯白桃果茶，半糖少冰吗？',
    keyVocabulary: [
      { en: 'half sugar', zh: '半糖 / 五分糖' },
      { en: 'less ice', zh: '少冰' },
      { en: 'fruit tea', zh: '果茶' },
    ],
    quizPromptZh: '点一杯“半糖、少冰”的白桃果茶，对应哪组英文关键词？',
    quizOptions: [
      'half sugar and less ice',
      'full salt and extra hot',
      'no tea and double onion',
      'cold bread and dry jam',
    ],
    quizAnswerIndex: 0,
    quizExplanation: 'half sugar（半糖/50%糖）+ less ice（少冰）是最经典的国际茶饮定制口语！',
  },
  {
    id: 'tea-k46-mango-pomelo',
    name: '星芒杨枝甘露雪泥',
    enName: 'Starlight Mango Pomelo Smoothie',
    ageBands: ['k4_6', 'k7_9'],
    caffeineFree: true,
    colorHex: '#fde047',
    accentHex: '#eab308',
    baseNote: '零咖啡因芒果果泥 + 西柚粒 + 轻椰乳',
    orderPhraseEn: 'One mango smoothie with coconut milk, regular ice, please.',
    orderPhraseZh: '一杯椰乳芒果雪泥，正常冰，谢谢。',
    keyVocabulary: [
      { en: 'smoothie', zh: '果昔 / 雪泥' },
      { en: 'coconut milk', zh: '椰乳' },
      { en: 'regular ice', zh: '正常冰' },
    ],
    quizPromptZh: '“用椰乳做的芒果果昔”里的“椰乳”英文是？',
    quizOptions: ['coconut milk', 'peanut butter', 'lemon juice', 'black pepper'],
    quizAnswerIndex: 0,
    quizExplanation: 'coconut milk 是“椰乳/椰奶”，smoothie 指绵密果昔/雪泥。',
  },
  {
    id: 'tea-k46-caramel-pudding',
    name: '焦糖布丁鲜奶冻',
    enName: 'Caramel Pudding Fresh Milk',
    ageBands: ['k4_6', 'k7_9'],
    caffeineFree: true,
    colorHex: '#fde68a',
    accentHex: '#d97706',
    baseNote: '零咖啡因醇厚鲜奶 + 嫩滑焦糖布丁',
    orderPhraseEn: 'Could you add pudding topping and make it warm?',
    orderPhraseZh: '可以加一份布丁小料，然后做成温热的吗？',
    keyVocabulary: [
      { en: 'topping', zh: '饮品小料（珍珠/布丁等）' },
      { en: 'make it warm', zh: '做成温热的' },
    ],
    quizPromptZh: '在饮品店想让店员“加一份小料”，英文中“饮品配料/小料”叫？',
    quizOptions: ['topping', 'ticket', 'notebook', 'helmet'],
    quizAnswerIndex: 0,
    quizExplanation: 'topping 泛指奶茶、披萨或甜品上添加的配料/小料（如 pudding / boba / jelly）。',
  },

  // K7–K9
  {
    id: 'tea-k79-peach-oolong',
    name: '云朵白桃乌龙',
    enName: 'Cloud White Peach Oolong',
    ageBands: ['k7_9', 'k10_12'],
    caffeineFree: false,
    colorHex: '#fecdd3',
    accentHex: '#fb7185',
    baseNote: '高山清香乌龙 + 白桃果露 + 轻芝士云顶',
    orderPhraseEn: 'One Cloud White Peach Oolong, half sugar, less ice, with oat milk, please.',
    orderPhraseZh: '来一杯云朵白桃乌龙，半糖、少冰、换燕麦奶，谢谢。',
    keyVocabulary: [
      { en: 'half sugar', zh: '半糖' },
      { en: 'less ice', zh: '少冰' },
      { en: 'oat milk', zh: '燕麦奶' },
      { en: 'oolong tea', zh: '乌龙茶' },
    ],
    quizPromptZh: '伦敦街头茶饮店想点“半糖、少冰、换燕麦奶”，应该怎么说？',
    quizOptions: [
      'half sugar, less ice, with oat milk',
      'double sugar, extra hot, no straw',
      'zero milk, heavy cream, extra salt',
      'three cups of plain tap water',
    ],
    quizAnswerIndex: 0,
    quizExplanation: 'oat milk（燕麦奶）在欧美咖啡/茶饮店极常见，搭配 half sugar, less ice 一步到位！',
  },
  {
    id: 'tea-k79-grape-sparkle',
    name: '青提冰萃星气泡',
    enName: 'Green Grape Cold-Brew Sparkle',
    ageBands: ['k7_9', 'k10_12'],
    caffeineFree: false,
    colorHex: '#a7f3d0',
    accentHex: '#10b981',
    baseNote: '手捣脆青提 + 冷萃茉莉茶 + 细密气泡',
    orderPhraseEn: 'I will take a green grape cold-brew sparkle, thirty percent sugar, to go.',
    orderPhraseZh: '我要一杯青提冰萃气泡，三分糖，打包带走。',
    keyVocabulary: [
      { en: 'cold-brew', zh: '冷萃' },
      { en: 'thirty percent sugar', zh: '三分糖（微糖）' },
      { en: 'to go', zh: '打包带走' },
    ],
    quizPromptZh: '店员问 "For here or to go?"，你想“打包带走”应该回答？',
    quizOptions: ['To go, please.', 'For school, please.', 'Too slow, please.', 'Go away, please.'],
    quizAnswerIndex: 0,
    quizExplanation: 'For here（堂食/在这里喝）vs To go / Takeaway（打包带走）是高频实战听力考点！',
  },
  {
    id: 'tea-k79-berry-mochi',
    name: '草莓厚乳麻薯杯',
    enName: 'Strawberry Thick-Milk Mochi Cup',
    ageBands: ['k7_9', 'k4_6'],
    caffeineFree: true,
    colorHex: '#f9a8d4',
    accentHex: '#f43f5e',
    baseNote: '零咖啡因软糯米麻薯 + 草莓果泥 + 丝滑厚乳',
    orderPhraseEn: 'Could I have a strawberry mochi milk with light sweetness and no ice?',
    orderPhraseZh: '可以来一杯微甜去冰的草莓厚乳麻薯吗？',
    keyVocabulary: [
      { en: 'light sweetness', zh: '微甜 / 轻糖' },
      { en: 'chewy mochi', zh: '软糯麻薯' },
    ],
    quizPromptZh: '除了 thirty percent sugar，下面哪个地道说法也表示“微甜/少甜”？',
    quizOptions: ['light sweetness', 'heavy spice', 'bitter roast', 'sour cream'],
    quizAnswerIndex: 0,
    quizExplanation: 'light sweetness / slightly sweet 都是礼貌自然的“微甜”表达。',
  },

  // K10–K12
  {
    id: 'tea-k1012-osmanthus-latte',
    name: '金桂冷萃乌龙拿铁',
    enName: 'Osmanthus Cold-Brew Oolong Latte',
    ageBands: ['k10_12', 'k7_9'],
    caffeineFree: false,
    colorHex: '#fde68a',
    accentHex: '#eab308',
    baseNote: '东方金桂花香 + 冷萃乌龙 + 绵密燕麦奶泡，中式美学 DNA 觉醒',
    orderPhraseEn: 'One iced osmanthus oolong latte with oat milk, unsweetened, for here please.',
    orderPhraseZh: '一杯冰金桂乌龙燕麦拿铁，无糖，堂食，谢谢。',
    keyVocabulary: [
      { en: 'osmanthus', zh: '桂花' },
      { en: 'unsweetened', zh: '无糖的 / 不加糖的' },
      { en: 'for here', zh: '堂食 / 店内享用' },
    ],
    quizPromptZh: '在国际校园咖啡馆点单时，“不额外加糖（无糖）”最精准的形容词是？',
    quizOptions: ['unsweetened', 'unopened', 'unplanned', 'unlimited'],
    quizAnswerIndex: 0,
    quizExplanation: 'unsweetened（不加糖的）是托福/雅思日常对话及海外点单高频词。',
  },
  {
    id: 'tea-k1012-earl-brulee',
    name: '伯爵茶烤布蕾拿铁',
    enName: 'Earl Grey Crème Brûlée Latte',
    ageBands: ['k10_12', 'k7_9'],
    caffeineFree: false,
    colorHex: '#e9d5ff',
    accentHex: '#a855f7',
    baseNote: '佛手柑伯爵红茶 + 轻焦糖脆顶 + 丝绒牛奶',
    orderPhraseEn: 'May I swap regular milk for oat milk and keep the caramelized top?',
    orderPhraseZh: '请问可以把普通牛奶换成燕麦奶，并保留焦糖脆顶吗？',
    keyVocabulary: [
      { en: 'swap A for B', zh: '把 A 换成 B' },
      { en: 'caramelized', zh: '焦糖化的' },
    ],
    quizPromptZh: '想把配料里的“普通牛奶换成燕麦奶”，哪个动词短语最地道？',
    quizOptions: [
      'swap regular milk for oat milk',
      'break regular milk into oat milk',
      'hide regular milk under oat milk',
      'throw regular milk at oat milk',
    ],
    quizAnswerIndex: 0,
    quizExplanation: 'swap A for B / substitute B for A 是高阶口语中表示“替换配料”的地道表达。',
  },
  {
    id: 'tea-k1012-yuzu-fizz',
    name: '青柚气泡冷萃茶',
    enName: 'Yuzu Sparkling Cold-Brew',
    ageBands: ['k10_12', 'k7_9'],
    caffeineFree: false,
    colorHex: '#fef08a',
    accentHex: '#2dd4bf',
    baseNote: '清爽青柚果香 + 气泡冷萃，复习冲刺提神不燥热',
    orderPhraseEn: 'A yuzu sparkling cold-brew with light ice—refreshing for an afternoon study session!',
    orderPhraseZh: '一杯少冰青柚气泡冷萃——午后冲刺复习清爽又提神！',
    keyVocabulary: [
      { en: 'refreshing', zh: '清爽提神的' },
      { en: 'sparkling', zh: '起泡的；闪亮的' },
    ],
    quizPromptZh: '形容一杯气泡果茶“清爽解渴、让人精神一振”，哪个高分形容词最贴切？',
    quizOptions: ['refreshing', 'exhausting', 'confusing', 'crowded'],
    quizAnswerIndex: 0,
    quizExplanation: 'refreshing 既可形容饮品“清爽提神”，也可形容观点“令人耳目一新”，写作听力双高分！',
  },
];

/**
 * 100% Original Virtual Youth Music Group: 「星音社 · NOVA ECHO」
 * Positive-fandom ("正向追星") design: fans unlock stage lights & collect goods
 * strictly through their own English growth, never via spending or online toxicity.
 */
export const NOVA_ECHO_BAND = {
  nameZh: '星音社',
  nameEn: 'NOVA ECHO',
  taglineZh: '以声传光，把热爱变成变强的节奏',
  taglineEn: 'Turn your passion into the rhythm of growth.',
  positiveFandomPledge:
    '正向追星公约：不攀比消费、不熬夜打榜——用每日真实英语进步点亮星音社应援灯海，和伙伴一起成为更好的自己！',
  members: [
    {
      id: 'lyra',
      nameZh: '林星弦',
      nameEn: 'Lyra',
      roleZh: '主唱 · 词曲创作',
      roleEn: 'Lead Vocal & Lyricist',
      accentHex: '#f472b6',
      signatureMottoZh: '每个认真跟读的音节，都是照亮舞台的星光！',
      signatureMottoEn: 'Every syllable you master lights up the stage!',
    },
    {
      id: 'orion',
      nameZh: '陆青屿',
      nameEn: 'Orion',
      roleZh: '吉他手 · 编曲制作',
      roleEn: 'Guitarist & Arranger',
      accentHex: '#38bdf8',
      signatureMottoZh: '节奏稳了，再难的乐句也能从从容容拿捏。',
      signatureMottoEn: 'Lock the rhythm, and tough lines feel effortless.',
    },
    {
      id: 'celine',
      nameZh: '苏璃',
      nameEn: 'Celine',
      roleZh: '键盘手 · 双语电台主持',
      roleEn: 'Keyboardist & Bilingual Host',
      accentHex: '#c084fc',
      signatureMottoZh: '好英文不是死背模板，而是有温度的“活人感”表达。',
      signatureMottoEn: 'Great English carries your warm, authentic voice.',
    },
    {
      id: 'blaze',
      nameZh: '周燃',
      nameEn: 'Blaze',
      roleZh: '鼓手 · 节拍领队',
      roleEn: 'Drummer & Beat Captain',
      accentHex: '#f59e0b',
      signatureMottoZh: '偏差别怕，校准拍点再来一次，韧性拉满！',
      signatureMottoEn: 'Missed a beat? Calibrate and crush the next bar!',
    },
  ] as readonly NovaEchoMember[],
} as const;

/**
 * 5 Original 「星音社 · NOVA ECHO」 Concert / Academy Stages
 * Mapped 1:1 to our 5 Exam Tournament Phases across all 4 age bands!
 */
export const ORIGINAL_MUSIC_STAGES: readonly OriginalMusicStagePrompt[] = [
  {
    id: 'nova-stage-1',
    stageNumber: 1,
    ageBands: ['k1_3', 'k4_6', 'k7_9', 'k10_12'],
    memberId: 'lyra',
    memberNameZh: '林星弦',
    memberNameEn: 'Lyra',
    songTitleZh: '《晨光出发》',
    songTitleEn: 'Morning Starlight',
    bpm: 108,
    cheerCryZh: '晨光亮起，元气满分，稳步起航！',
    cheerCryEn: 'Rise with the light, shine bright tonight!',
    interviewPromptEn: 'Lyra asks backstage: "How do you kick off a fresh study day?"',
    interviewPromptZh: '后台采访 · 林星弦问你：“你是怎么开启元气满满的新一天学习的？”',
    rhythmLyricEn: 'Step by step, I find my voice — learning every day by choice!',
    rhythmLyricZh: '一步一步找到自己的声音——每天主动进步是我的选择！',
    positiveValueNote: '阶段 1 正向理念：把学习从“被迫完成”变成“主动选择”的小成就感。',
    options: [
      'I start with a short ten-minute warm-up to build momentum.',
      'I never open my notes until midnight.',
      'I skip listening because it takes time.',
      'I guess every answer without reading.',
    ],
    answerIndex: 0,
    explanation: 'build momentum 意为“积攒势头/进入状态”，用 10 分钟热身是最科学的心流启动法！',
  },
  {
    id: 'nova-stage-2',
    stageNumber: 2,
    ageBands: ['k1_3', 'k4_6', 'k7_9', 'k10_12'],
    memberId: 'orion',
    memberNameZh: '陆青屿',
    memberNameEn: 'Orion',
    songTitleZh: '《音节节拍器》',
    songTitleEn: 'Syllable Groove',
    bpm: 116,
    cheerCryZh: '拍点踩准，拆解长词，水灵灵地拿下！',
    cheerCryEn: 'Catch the beat, make every word complete!',
    interviewPromptEn: 'Orion tunes his guitar: "What helps you remember a long English word?"',
    interviewPromptZh: '排练室 · 陆青屿调音时问你：“遇到超长英语单词，你靠什么秘诀记住它？”',
    rhythmLyricEn: 'Break the beats and hear the sound — solid skills will come around!',
    rhythmLyricZh: '拆开音节听清韵律——扎实的实力终会回响！',
    positiveValueNote: '阶段 2 正向理念：用音节拆分和慢读代替死记硬背，效率翻倍。',
    options: [
      'Breaking it into syllables and reading it aloud slowly.',
      'Staring at the ceiling and hoping to guess right.',
      'Copying only the first letter ten times.',
      'Avoiding all words longer than four letters.',
    ],
    answerIndex: 0,
    explanation: 'break... into syllables（按音节拆分）+ read aloud slowly（慢速朗读）是最稳的记忆编码策略。',
  },
  {
    id: 'nova-stage-3',
    stageNumber: 3,
    ageBands: ['k1_3', 'k4_6', 'k7_9', 'k10_12'],
    memberId: 'celine',
    memberNameZh: '苏璃',
    memberNameEn: 'Celine',
    songTitleZh: '《塞纳与伦敦来信》',
    songTitleEn: 'Postcards Across the Sky',
    bpm: 102,
    cheerCryZh: '双向奔赴，用英语读懂更大的世界！',
    cheerCryEn: 'Words build bridges across the sky!',
    interviewPromptEn: 'Celine hosts the bilingual radio: "Why do clues in context matter when reading?"',
    interviewPromptZh: '双语电台 · 苏璃提问：“做阅读和完形时，为什么抓上下文线索这么关键？”',
    rhythmLyricEn: 'Read the lines and trace the clue — every story opens up to you!',
    rhythmLyricZh: '顺着字句追踪线索——每个故事都会向你敞开！',
    positiveValueNote: '阶段 3 正向理念：英语不是孤立考题，而是探索世界与名校的通行证。',
    options: [
      'Context clues reveal the meaning and logic even when a word is new.',
      'Context never connects to the questions.',
      'Only the very last word of a passage matters.',
      'Reading faster means skipping all transition words.',
    ],
    answerIndex: 0,
    explanation: 'context clues（上下文线索）能帮你稳准推理生词词义与转折逻辑，完形阅读必备！',
  },
  {
    id: 'nova-stage-4',
    stageNumber: 4,
    ageBands: ['k1_3', 'k4_6', 'k7_9', 'k10_12'],
    memberId: 'blaze',
    memberNameZh: '周燃',
    memberNameEn: 'Blaze',
    songTitleZh: '《校准重燃》',
    songTitleEn: 'Calibrate & Ignite',
    bpm: 124,
    cheerCryZh: '错题清零，韧性拉满，含金量还在上升！',
    cheerCryEn: 'Calibrate the beat, never admit defeat!',
    interviewPromptEn: 'Blaze spins his drumsticks: "What is the coolest move right after missing a question?"',
    interviewPromptZh: '鼓点间歇 · 周燃笑着问你：“答偏一道题后，最酷的反击动作是什么？”',
    rhythmLyricEn: 'One small slip is just a spark — calibrate and hit the mark!',
    rhythmLyricZh: '一次小偏差只是火花——校准之后精准命中靶心！',
    positiveValueNote: '阶段 4 正向理念：把错题复盘转化为“韧性成长”，绝不自我否定。',
    options: [
      'Listen slowly, spot the pattern, and clear it in a rematch.',
      'Close the book immediately and feel discouraged.',
      'Hide the mistake so nobody ever sees it.',
      'Blame bad luck without checking the explanation.',
    ],
    answerIndex: 0,
    explanation: 'spot the pattern（找到规律）并靶向重测清零，是把薄弱点变成高分点的核心习惯！',
  },
  {
    id: 'nova-stage-5',
    stageNumber: 5,
    ageBands: ['k1_3', 'k4_6', 'k7_9', 'k10_12'],
    memberId: 'lyra',
    memberNameZh: '林星弦 · 星音社全员',
    memberNameEn: 'NOVA ECHO Full Band',
    songTitleZh: '《星穹大结果》',
    songTitleEn: 'Starlight Finale',
    bpm: 120,
    cheerCryZh: '从从容容，游刃有余，90 分星海由你点亮！',
    cheerCryEn: 'Composed and bold, watch your dreams unfold!',
    interviewPromptEn: 'NOVA ECHO final encore: "What makes an achievement feel truly unforgettable?"',
    interviewPromptZh: '压轴安可 · 星音社全员合唱前问你：“什么样的成就感最令人难忘？”',
    rhythmLyricEn: 'Handcrafted dreams, step after step — we keep every promise we have kept!',
    rhythmLyricZh: '一步步亲手筑起的星光梦想——守住每个成长的约定！',
    positiveValueNote: '阶段 5 正向理念：靠自己实拼与 90 分阶段赛赢来的星光礼裙与勋章，含金量最高。',
    options: [
      'Earning a 90-point breakthrough through consistent daily effort.',
      'Getting a prize without learning anything new.',
      'Comparing grades anxiously with everyone else.',
      'Rushing through tasks just to finish fast.',
    ],
    answerIndex: 0,
    explanation: 'consistent daily effort（持续的每日努力）换来的真实突破，才能带来最长久的自信与从容！',
  },
];

// ============================================================================
// ERGONOMIC SELECTOR & UI COPY HELPERS (READY FOR BOTH UNIVERSES!)
// ============================================================================

export function getTrendPhrasesForGrade(
  grade: number,
  universe: UniverseTheme = 'both'
): YouthTrendPhrase[] {
  const band = getAgeBandFromGrade(grade);
  const filtered = YOUTH_TREND_PHRASES.filter((item) => {
    const bandMatch = item.ageBands.includes(band);
    const universeMatch =
      universe === 'both' || item.universe === 'both' || item.universe === universe;
    return bandMatch && universeMatch;
  });
  return filtered.length > 0 ? filtered : [...YOUTH_TREND_PHRASES.slice(0, 4)];
}

/**
 * Picks an age-appropriate bilingual speech bubble for the 3D Pet companion or Lobby badge.
 */
export function pickPetSpeechBubble(
  grade: number,
  seed = 0
): { zh: string; en: string; phrase: string; idiom: string } {
  const pool = getTrendPhrasesForGrade(grade, 'starlight');
  const idx = Math.abs(Math.floor(seed)) % pool.length;
  const item = pool[idx];
  return {
    zh: item.petBubbleZh,
    en: item.petBubbleEn,
    phrase: item.zhPhrase,
    idiom: item.enIdiom,
  };
}

/**
 * Picks an age- and universe-appropriate positive combo / achievement encouragement callout.
 */
export function pickComboEncouragement(
  grade: number,
  combo: number,
  universe: UniverseTheme = 'both'
): { zh: string; en: string; badge: string } {
  const pool = getTrendPhrasesForGrade(grade, universe);
  const idx = Math.abs(Math.max(0, Math.floor(combo) - 1)) % pool.length;
  const item = pool[idx];
  return {
    zh: item.comboCalloutZh,
    en: item.comboCalloutEn,
    badge: item.zhPhrase,
  };
}

/**
 * Dignity-protecting error calibration copy tailored by age band & universe.
 * Strictly avoids shaming or judgmental error labels in favor of calm calibration copy.
 */
export function pickCalibrationMessage(
  grade: number,
  universe: UniverseTheme = 'tactical'
): { title: string; subtitle: string; confirmLabel: string } {
  const band = getAgeBandFromGrade(grade);
  if (universe === 'starlight') {
    if (band === 'k1_3') {
      return {
        title: '小星光歪了一点点 · 轻轻调准吧',
        subtitle: '慢速听一遍发音，我们马上就能记住它！',
        confirmLabel: '调准啦 · 继续点亮星星',
      };
    }
    return {
      title: '星光偏差 · 温柔校准',
      subtitle: '慢速复听并看一眼要点，稳稳拿捏下一题！',
      confirmLabel: '校准完成 · 继续前行',
    };
  }

  if (band === 'k1_3') {
    return {
      title: '弹道偏了一点点 · 瞄准校准',
      subtitle: '慢速听一遍正确读音，下一发稳稳命中！',
      confirmLabel: '校准完成 · 锁定下一目标',
    };
  }
  return {
    title: '弹道偏差 · 战术校准',
    subtitle: '0.75× 慢速复听强化音形记忆，靶向清零含金量更高！',
    confirmLabel: '校准完成 · 锁定下一目标',
  };
}

export function getGoodsForGrade(
  grade: number,
  universe: UniverseTheme = 'both'
): OriginalGoodsItem[] {
  const band = getAgeBandFromGrade(grade);
  const filtered = ORIGINAL_GOODS_COLLECTION.filter((item) => {
    const bandMatch = item.ageBands.includes(band);
    const universeMatch =
      universe === 'both' || item.universe === 'both' || item.universe === universe;
    return bandMatch && universeMatch;
  });
  return filtered.length > 0 ? filtered : [...ORIGINAL_GOODS_COLLECTION.slice(0, 6)];
}

export function getTeaRecipesForGrade(grade: number): OriginalTeaRecipe[] {
  const band = getAgeBandFromGrade(grade);
  const filtered = ORIGINAL_TEA_RECIPES.filter((item) => item.ageBands.includes(band));
  return filtered.length > 0 ? filtered : [...ORIGINAL_TEA_RECIPES.slice(0, 4)];
}

export function getMusicStagesForGrade(grade: number): OriginalMusicStagePrompt[] {
  const band = getAgeBandFromGrade(grade);
  const filtered = ORIGINAL_MUSIC_STAGES.filter((item) => item.ageBands.includes(band));
  return filtered.length > 0 ? filtered : [...ORIGINAL_MUSIC_STAGES];
}
