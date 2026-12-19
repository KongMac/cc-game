// ============================================================================
// EXAM-ALIGNED SENTENCE BANK & OPTIONAL PARENT-TOGGLED TACTICAL SPEAKING DECK
// - 100% 4-choice exam sentences (zero tedious typing)
// - Optional oral speaking tasks with built-in 4-choice quiet-mode fallbacks
// - Generous, encouraging speech-match evaluator for Chinese K1-K12 learners
// ============================================================================

export type GradeBand = 'primary' | 'middle' | 'high';

export type SentenceExamTag = '核心句型' | '情景交际' | '中英互译' | '语法造句';

export type SpeakingExamTag = '人机听说跟读' | '国际高中面试口语' | '情景应答口语';

export interface SentenceExamItem {
  id: string;
  gradeBand: GradeBand;
  examTag: SentenceExamTag;
  prompt: string;
  sentenceTemplate: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  speakText: string;
  phoneticHint?: string;
}

export interface SpeakingCommandItem {
  id: string;
  gradeBand: GradeBand;
  examTag: SpeakingExamTag;
  targetSentence: string;
  chineseCue: string;
  phoneticTips: string;
  keyWords: string[];
  fallbackOptions: [string, string, string, string];
  fallbackAnswerIndex: number;
}

export interface SpokenMatchResult {
  passed: boolean;
  scorePct: number;
  feedback: string;
}

export function getGradeBandForLevel(gradeLevel: number): GradeBand {
  if (gradeLevel <= 6) return 'primary';
  if (gradeLevel <= 9) return 'middle';
  return 'high';
}

// ============================================================================
// 1. EXAM-ALIGNED SENTENCE BANK (30 ITEMS: 10 PRIMARY · 12 MIDDLE · 8 HIGH)
// ============================================================================

export const SENTENCE_EXAM_ITEMS: SentenceExamItem[] = [
  // -------------------- PRIMARY (K1–K6 · 10 items) --------------------
  {
    id: 'sent-pr-01',
    gradeBand: 'primary',
    examTag: '核心句型',
    prompt: '小学核心句型 · There be 就近原则：课桌上有一本笔记本和两支钢笔。',
    sentenceTemplate: 'There ______ a notebook and two pens on the desk.',
    options: ['is', 'are', 'have', 'has'],
    answerIndex: 0,
    explanation: 'There be 句型遵循“就近原则”，紧跟其后的 a notebook 是单数，故填 is，且不可与 have/has 混用。',
    speakText: 'There is a notebook and two pens on the desk.',
    phoneticHint: 'There is 连读 /ðeər ɪz/，notebook 重音在首音节 /ˈnəʊtbʊk/',
  },
  {
    id: 'sent-pr-02',
    gradeBand: 'primary',
    examTag: '情景交际',
    prompt: '情景问答 · 对方问你平时怎么去上学，选出最恰当的回答：',
    sentenceTemplate: '— How do you usually go to school?\n— ______.',
    options: ['By subway.', 'At seven thirty.', 'With my sister.', 'In the classroom.'],
    answerIndex: 0,
    explanation: 'How 询问交通方式，用 “By + 交通工具（不加冠词）” 回答；At 回答时间，With 回答人物。',
    speakText: 'How do you usually go to school? By subway.',
    phoneticHint: 'usually /ˈjuːʒuəli/；subway /ˈsʌbweɪ/ 句末降调',
  },
  {
    id: 'sent-pr-03',
    gradeBand: 'primary',
    examTag: '中英互译',
    prompt: '中英互译 · 选出“我们这周六一起去科技馆吧”的正确英文表达：',
    sentenceTemplate: '______ to the science museum this Saturday.',
    options: ["Let's go", "Let's going", 'Let us to go', 'We lets go'],
    answerIndex: 0,
    explanation: "提议一起做某事用固定句型 Let's + 动词原形（Let's go），不加 to，也不加 -ing。",
    speakText: "Let's go to the science museum this Saturday.",
    phoneticHint: 'science /ˈsaɪəns/；museum 重音在第二音节 /mjuˈziːəm/',
  },
  {
    id: 'sent-pr-04',
    gradeBand: 'primary',
    examTag: '语法造句',
    prompt: '小学高段常考一般过去时：我姐姐上周末看望了爷爷奶奶。',
    sentenceTemplate: 'My sister ______ our grandparents last weekend.',
    options: ['visits', 'visited', 'is visiting', 'will visit'],
    answerIndex: 1,
    explanation: '时间标志词 last weekend 表示过去时间，动词 visit 要用过去式 visited。',
    speakText: 'My sister visited our grandparents last weekend.',
    phoneticHint: 'visited 词尾 -ed 发 /ɪd/，读作 /ˈvɪzɪtɪd/',
  },
  {
    id: 'sent-pr-05',
    gradeBand: 'primary',
    examTag: '核心句型',
    prompt: '固定搭配 · 汤姆擅长打篮球和游泳。',
    sentenceTemplate: 'Tom is good at ______ basketball and swimming.',
    options: ['play', 'plays', 'playing', 'played'],
    answerIndex: 2,
    explanation: 'be good at doing sth. 表示“擅长做某事”，介词 at 后接动词 -ing 形式 playing。',
    speakText: 'Tom is good at playing basketball and swimming.',
    phoneticHint: 'good at 连读 /ɡʊd æt/；basketball /ˈbɑːskɪtbɔːl/',
  },
  {
    id: 'sent-pr-06',
    gradeBand: 'primary',
    examTag: '情景交际',
    prompt: '情景交际 · 商店店员微笑问候 “Can I help you?”，最自然的回应是：',
    sentenceTemplate: '— Can I help you?\n— ______.',
    options: [
      "Yes, I'd like a blue schoolbag, please.",
      'Yes, you can help me do homework.',
      'No, I am a primary student.',
      'Thank you, it is Monday today.',
    ],
    answerIndex: 0,
    explanation: "购物场景中 Can I help you? 意为“您需要买点什么？”，礼貌回应用 Yes, I'd like..., please.",
    speakText: "Can I help you? Yes, I'd like a blue schoolbag, please.",
    phoneticHint: "I'd like /aɪd laɪk/ 语气温和，please 句尾轻扬表礼貌",
  },
  {
    id: 'sent-pr-07',
    gradeBand: 'primary',
    examTag: '中英互译',
    prompt: '中英互译 · “我今晚想读一本有趣的故事书” 应该怎么说？',
    sentenceTemplate: 'I ______ an interesting storybook tonight.',
    options: ['would like to read', 'would like reading', 'want read', 'am like to read'],
    answerIndex: 0,
    explanation: 'would like to do sth. = want to do sth.（想要做某事），不定式符号 to 不可省略。',
    speakText: 'I would like to read an interesting storybook tonight.',
    phoneticHint: 'interesting 常见三音节读法 /ˈɪntrəstɪŋ/',
  },
  {
    id: 'sent-pr-08',
    gradeBand: 'primary',
    examTag: '语法造句',
    prompt: '时态信号词 · 看！同学们正在公园里种小树苗。',
    sentenceTemplate: 'Look! The students ______ young trees in the park.',
    options: ['plant', 'planted', 'are planting', 'plants'],
    answerIndex: 2,
    explanation: '句首 Look! / Listen! 提示动作正在发生，需用现在进行时 be + doing（are planting）。',
    speakText: 'Look! The students are planting young trees in the park.',
    phoneticHint: 'Look 感叹短促有力；are planting /ɑː ˈplɑːntɪŋ/',
  },
  {
    id: 'sent-pr-09',
    gradeBand: 'primary',
    examTag: '核心句型',
    prompt: '频率问答 · 选出针对 “twice a week（每周两次）” 的正确特殊疑问词：',
    sentenceTemplate: '— ______ do you practice the piano?\n— Twice a week.',
    options: ['How long', 'How often', 'How many', 'How much'],
    answerIndex: 1,
    explanation: 'twice a week 表示频率，提问频率必用 How often；How long 问时间长度。',
    speakText: 'How often do you practice the piano? Twice a week.',
    phoneticHint: 'often /ˈɒfn/；twice a week 连读 /twaɪs ə wiːk/',
  },
  {
    id: 'sent-pr-10',
    gradeBand: 'primary',
    examTag: '情景交际',
    prompt: '情景交际 · 回答朋友关于北京今天天气的提问：',
    sentenceTemplate: "— What's the weather like in Beijing today?\n— ______.",
    options: [
      "It's sunny and warm.",
      'I like summer very much.',
      'It is ten kilometers away.',
      'Beijing is a big city.',
    ],
    answerIndex: 0,
    explanation: "What's the weather like...? 询问天气，答句固定用 It's + 天气形容词。",
    speakText: "What's the weather like in Beijing today? It's sunny and warm.",
    phoneticHint: 'weather /ˈweðə/ 注意咬舌音 /ð/',
  },

  // -------------------- MIDDLE (K7–K9 · 海淀八上/中考高频 12 items) --------------------
  {
    id: 'sent-md-01',
    gradeBand: 'middle',
    examTag: '核心句型',
    prompt: '海淀初二必考 · “每天骑车上学花费我大约二十分钟”：',
    sentenceTemplate: 'It takes me about twenty minutes ______ to school every day.',
    options: ['ride', 'riding', 'to ride', 'rode'],
    answerIndex: 2,
    explanation: '固定句型 It takes sb. + 时间 + to do sth.，形式主语 it 对应的真正主语必须用不定式 to ride。',
    speakText: 'It takes me about twenty minutes to ride to school every day.',
    phoneticHint: 'It takes me /ɪt teɪks miː/；minutes /ˈmɪnɪts/',
  },
  {
    id: 'sent-md-02',
    gradeBand: 'middle',
    examTag: '核心句型',
    prompt: '中考高频结果状语从句：这道数学题太难了，以至于几乎没人做出来。',
    sentenceTemplate: 'The math problem was ______ difficult ______ few students worked it out.',
    options: ['too; to', 'so; that', 'such; that', 'enough; to'],
    answerIndex: 1,
    explanation: 'so + 形容词/副词 + that 从句表示“如此……以至于……”；such 后接名词，too...to 后接动词原形而非从句。',
    speakText: 'The math problem was so difficult that few students worked it out.',
    phoneticHint: 'worked it out 连读 /wɜːkt ɪt aʊt/',
  },
  {
    id: 'sent-md-03',
    gradeBand: 'middle',
    examTag: '语法造句',
    prompt: '海淀期末/中考必考宾语从句语序：请问最近的图书馆在哪里？',
    sentenceTemplate: 'Could you tell me ______?',
    options: [
      'where is the nearest library',
      'where the nearest library is',
      'where was the nearest library',
      'where does the nearest library',
    ],
    answerIndex: 1,
    explanation: '宾语从句铁律：必须使用“引导词 + 主语 + 谓语”陈述语序，且 Could you... 表委婉请求并非过去时，故用 where the nearest library is。',
    speakText: 'Could you tell me where the nearest library is?',
    phoneticHint: 'Could you 连读 /ˈkʊdʒuː/；nearest /ˈnɪərɪst/',
  },
  {
    id: 'sent-md-04',
    gradeBand: 'middle',
    examTag: '中英互译',
    prompt: '中英互译 · “不仅我父母，连我也喜欢去山里徒步”：',
    sentenceTemplate: 'Not only my parents but also I ______ hiking in the mountains.',
    options: ['enjoy', 'enjoys', 'enjoying', 'to enjoy'],
    answerIndex: 0,
    explanation: 'not only...but also... 连接两个主语时遵循“就近原则”，靠近谓语的主语是 I，故用动词原形 enjoy。',
    speakText: 'Not only my parents but also I enjoy hiking in the mountains.',
    phoneticHint: 'Not only 连读 /nɒt ˈəʊnli/；mountains /ˈmaʊntənz/',
  },
  {
    id: 'sent-md-05',
    gradeBand: 'middle',
    examTag: '核心句型',
    prompt: '八上形容词最高级经典结构：北京是世界上最具历史底蕴的城市之一。',
    sentenceTemplate: 'Beijing is one of the ______ in the world.',
    options: [
      'most historic city',
      'more historic cities',
      'most historic cities',
      'historicest cities',
    ],
    answerIndex: 2,
    explanation: '固定句型 one of the + 形容词最高级 + 可数名词复数；多音节词 historic 的最高级用 most historic，city 变复数 cities。',
    speakText: 'Beijing is one of the most historic cities in the world.',
    phoneticHint: 'historic 重音在第二音节 /hɪˈstɒrɪk/',
  },
  {
    id: 'sent-md-06',
    gradeBand: 'middle',
    examTag: '情景交际',
    prompt: '北京听说交际高频陷阱题：同桌问 “Would you mind opening the window?”，你表示“不介意、请便”：',
    sentenceTemplate: '— Would you mind opening the window?\n— ______.',
    options: [
      'Of course not. Go right ahead.',
      'Yes, please open it now.',
      'Never mind, you are welcome.',
      "Yes, I don't mind at all.",
    ],
    answerIndex: 0,
    explanation: 'Would you mind...? 表示“你介意……吗？”，不介意必须用否定词开头（Of course not / Not at all），回答 Yes 反而表示“我介意”！',
    speakText: 'Would you mind opening the window? Of course not. Go right ahead.',
    phoneticHint: 'Go right ahead 连读 /ɡəʊ raɪt əˈhed/',
  },
  {
    id: 'sent-md-07',
    gradeBand: 'middle',
    examTag: '中英互译',
    prompt: '中考超高频对比 · “他过去很害羞，但现在习惯公开演讲了”：',
    sentenceTemplate: 'He ______ shy, but now he is used to ______ in public.',
    options: ['used to be; speaking', 'is used to; speak', 'used to being; speak', 'used to be; speak'],
    answerIndex: 0,
    explanation: 'used to do sth. 表示“过去常常做某事”；be used to doing sth. 表示“习惯于做某事”，其中 to 是介词，后接 speaking。',
    speakText: 'He used to be shy, but now he is used to speaking in public.',
    phoneticHint: 'used to 读作 /ˈjuːst tə/；in public /ɪn ˈpʌblɪk/',
  },
  {
    id: 'sent-md-08',
    gradeBand: 'middle',
    examTag: '语法造句',
    prompt: '中考现在完成时 + 延续性动词：这本科学杂志我们从上周一借到现在了。',
    sentenceTemplate: 'We ______ this science magazine since last Monday.',
    options: ['borrowed', 'have borrowed', 'have kept', 'keep'],
    answerIndex: 2,
    explanation: 'since last Monday 触发现在完成时，且必须搭配延续性动词，瞬间动词 borrow 要转换为 have kept。',
    speakText: 'We have kept this science magazine since last Monday.',
    phoneticHint: 'have kept /hæv kept/；magazine 重音在尾音节 /ˌmæɡəˈziːn/',
  },
  {
    id: 'sent-md-09',
    gradeBand: 'middle',
    examTag: '核心句型',
    prompt: '提建议句型 · 期末考前你最好不要熬夜太晚。',
    sentenceTemplate: 'You had better ______ up too late before the final exam.',
    options: ['not stay', 'not to stay', "don't stay", 'not staying'],
    answerIndex: 0,
    explanation: 'had better (not) do sth. 固定接动词原形，否定形式直接在 had better 后加 not，不可加 to。',
    speakText: 'You had better not stay up too late before the final exam.',
    phoneticHint: 'had better /hæd ˈbetə/；stay up 连读 /steɪ ʌp/',
  },
  {
    id: 'sent-md-10',
    gradeBand: 'middle',
    examTag: '情景交际',
    prompt: '情景应答 · 同学不小心打翻了你的水杯并连声道歉，大度回应应选：',
    sentenceTemplate: "— I'm terribly sorry I knocked over your water bottle.\n— ______.",
    options: [
      "Never mind. It doesn't matter.",
      "You're welcome. Don't mention it.",
      'Congratulations on your success.',
      "That's a great idea.",
    ],
    answerIndex: 0,
    explanation: "回应道歉用 Never mind / It doesn't matter / That's all right；You're welcome 用于回应感谢。",
    speakText: "I'm terribly sorry I knocked over your water bottle. Never mind. It doesn't matter.",
    phoneticHint: "knocked over 连读 /nɒkt ˈəʊvə/；doesn't matter /ˈdʌznt ˈmætə/",
  },
  {
    id: 'sent-md-11',
    gradeBand: 'middle',
    examTag: '中英互译',
    prompt: '中考感叹句易错题 · “我们的英语老师给了我们多么宝贵的建议啊！”',
    sentenceTemplate: '______ valuable advice our English teacher gave us!',
    options: ['What', 'What a', 'How', 'How a'],
    answerIndex: 0,
    explanation: '中心词 advice 是不可数名词！不可数名词前的感叹句用 What + 形容词 + 不可数名词，绝不能加 a！',
    speakText: 'What valuable advice our English teacher gave us!',
    phoneticHint: 'valuable /ˈvæljuəbl/；advice /ədˈvaɪs/ 不可数无复数',
  },
  {
    id: 'sent-md-12',
    gradeBand: 'middle',
    examTag: '语法造句',
    prompt: '八上核心 · if 条件状语从句“主将从现”：如果明天不下雨，我们就按时开运动会。',
    sentenceTemplate: "If it ______ tomorrow, we will hold the sports meeting on time.",
    options: ["doesn't rain", "won't rain", "didn't rain", "isn't raining"],
    answerIndex: 0,
    explanation: "if 引导条件状语从句遵循“主将从现”，主句用 will hold，从句用一般现在时 doesn't rain 表将来。",
    speakText: "If it doesn't rain tomorrow, we will hold the sports meeting on time.",
    phoneticHint: 'on time /ɒn taɪm/ 重音落在 time',
  },

  // -------------------- HIGH (K10–K12 · 高考/国际高中衔接 8 items) --------------------
  {
    id: 'sent-hi-01',
    gradeBand: 'high',
    examTag: '核心句型',
    prompt: '新高考定语从句 · 我们做实验的那间实验室已经升级改造完毕。',
    sentenceTemplate: 'The laboratory ______ we ran the experiment has been upgraded.',
    options: ['in which', 'that', 'which', 'what'],
    answerIndex: 0,
    explanation: '定语从句 we ran the experiment 主谓宾完整，缺地点状语（in the laboratory），故用介词+which（= where）。',
    speakText: 'The laboratory in which we ran the experiment has been upgraded.',
    phoneticHint: 'laboratory 英 /ləˈbɒrətri/ 美 /ˈlæbrətɔːri/；experiment /ɪkˈsperɪmənt/',
  },
  {
    id: 'sent-hi-02',
    gradeBand: 'high',
    examTag: '语法造句',
    prompt: '高考必考倒装句 · Not only 置于句首引发部分倒装：',
    sentenceTemplate: 'Not only ______ the report early, but she also checked every source.',
    options: ['did she finish', 'she finished', 'she did finish', 'finished she'],
    answerIndex: 0,
    explanation: '否定短语 Not only 位于句首时，所在分句必须部分倒装，将助动词 did 提至主语 she 之前，动词还原为 finish。',
    speakText: 'Not only did she finish the report early, but she also checked every source.',
    phoneticHint: 'Not only 语调微升强调，did she 连读 /dɪd ʃiː/',
  },
  {
    id: 'sent-hi-03',
    gradeBand: 'high',
    examTag: '中英互译',
    prompt: '中英互译 · 强调句：“正是通过持之以恒的练习，他才掌握了流利的英语。”',
    sentenceTemplate: 'It was through constant practice ______ he mastered fluent English.',
    options: ['that', 'when', 'where', 'which'],
    answerIndex: 0,
    explanation: '强调句结构为 It is/was + 被强调部分 + that/who + 其余部分；去掉 It was...that 后句子依然完整，因此只能填 that。',
    speakText: 'It was through constant practice that he mastered fluent English.',
    phoneticHint: 'constant /ˈkɒnstənt/；fluent /ˈfluːənt/',
  },
  {
    id: 'sent-hi-04',
    gradeBand: 'high',
    examTag: '核心句型',
    prompt: '新高考非谓语状语 · 面对突如其来的挑战，团队依然冷静专注。',
    sentenceTemplate: '______ with unexpected challenges, the team remained calm and focused.',
    options: ['Faced', 'Facing', 'To face', 'Having facing'],
    answerIndex: 0,
    explanation: '固定搭配 be faced with 表示“面对……”，作状语省略 be 后用过去分词 Faced（若用 Facing 则不加 with）。',
    speakText: 'Faced with unexpected challenges, the team remained calm and focused.',
    phoneticHint: 'unexpected /ˌʌnɪkˈspektɪd/；remained calm /rɪˈmeɪnd kɑːm/',
  },
  {
    id: 'sent-hi-05',
    gradeBand: 'high',
    examTag: '情景交际',
    prompt: '国际高中面试/学术研讨 · 如何既礼貌肯定对方观点，又提出补充思考？',
    sentenceTemplate: '— AI tools can finish drafts instantly.\n— ______, yet we should also consider the long-term impact.',
    options: [
      'I see your point',
      'You are totally wrong',
      'That makes no sense at all',
      'Never talk about that',
    ],
    answerIndex: 0,
    explanation: '国际高中面试与学术辩论极其看重建设性表达：先用 I see your point / That is a fair point 表达倾听，再用 yet/however 展开思辨。',
    speakText: 'I see your point, yet we should also consider the long-term impact.',
    phoneticHint: 'I see your point 停顿半拍后接 yet，语调沉稳',
  },
  {
    id: 'sent-hi-06',
    gradeBand: 'high',
    examTag: '语法造句',
    prompt: '高中虚拟语气 · 教练建议每位队员认真复盘比赛录像。',
    sentenceTemplate: 'The coach suggested that every player ______ the game video carefully.',
    options: ['review', 'reviews', 'reviewed', 'reviewing'],
    answerIndex: 0,
    explanation: 'suggest（建议）/ insist（坚持要求）/ demand 后的宾语从句需用虚拟语气 (should) + 动词原形，故填 review。',
    speakText: 'The coach suggested that every player review the game video carefully.',
    phoneticHint: 'suggested /səˈdʒestɪd/；review /rɪˈvjuː/',
  },
  {
    id: 'sent-hi-07',
    gradeBand: 'high',
    examTag: '中英互译',
    prompt: '中英互译 · “你越深入分析错题，进步就越快”：',
    sentenceTemplate: 'The more deeply you analyze your mistakes, ______ you will improve.',
    options: ['the faster', 'faster', 'the fastest', 'more fast'],
    answerIndex: 0,
    explanation: '“越……就越……”固定句型为 The + 比较级..., the + 比较级...，fast 的比较级为 faster，必须带定冠词 the。',
    speakText: 'The more deeply you analyze your mistakes, the faster you will improve.',
    phoneticHint: 'analyze /ˈænəlaɪz/；improve 重音在第二音节 /ɪmˈpruːv/',
  },
  {
    id: 'sent-hi-08',
    gradeBand: 'high',
    examTag: '核心句型',
    prompt: '高考写作高分句型 · 形式宾语 it：清晰的每日目标让我们在压力下更容易保持动力。',
    sentenceTemplate: 'Clear daily goals make ______ much easier to stay motivated under pressure.',
    options: ['it', 'that', 'this', 'one'],
    answerIndex: 0,
    explanation: 'make it + 形容词 + to do sth. 中只能用 it 作形式宾语，代替后方真正的不定式宾语 to stay motivated。',
    speakText: 'Clear daily goals make it much easier to stay motivated under pressure.',
    phoneticHint: 'motivated /ˈməʊtɪveɪtɪd/；pressure /ˈpreʃə/',
  },
];

// ============================================================================
// 2. OPTIONAL TACTICAL ORAL SPEAKING BANK (21 ITEMS WITH 4-CHOICE QUIET FALLBACK)
// ============================================================================

export const SPEAKING_COMMAND_ITEMS: SpeakingCommandItem[] = [
  // -------------------- PRIMARY (K1–K6 · 6 items) --------------------
  {
    id: 'spk-pr-01',
    gradeBand: 'primary',
    examTag: '人机听说跟读',
    targetSentence: 'I like reading English stories with my friends.',
    chineseCue: '大声清晰朗读：我喜欢和朋友们一起读英语故事。',
    phoneticTips: '注意 reading /ˈriːdɪŋ/ 长元音，friends 词尾 /dz/ 清晰发出。',
    keyWords: ['like', 'reading', 'english', 'stories', 'friends'],
    fallbackOptions: [
      'I like reading English stories with my friends.',
      'I like eat English story with friend.',
      'My friends reading story is English.',
      'I am liking read stories yesterday.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-pr-02',
    gradeBand: 'primary',
    examTag: '情景应答口语',
    targetSentence: 'Excuse me, where is the nearest subway station?',
    chineseCue: '问路情景应答：打扰一下，最近的地铁站在哪里？',
    phoneticTips: 'Excuse me 语气礼貌，where 重读，句末自然降调。',
    keyWords: ['excuse', 'where', 'nearest', 'subway', 'station'],
    fallbackOptions: [
      'Excuse me, where is the nearest subway station?',
      'Hello, how old is the subway station?',
      'Sorry, I am a subway station.',
      'Thank you, the station is eating lunch.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-pr-03',
    gradeBand: 'primary',
    examTag: '人机听说跟读',
    targetSentence: 'We usually play basketball after school on Friday.',
    chineseCue: '人机跟读训练：我们通常周五放学后打篮球。',
    phoneticTips: 'usually /ˈjuːʒuəli/ 流畅过渡，Friday /ˈfraɪdeɪ/ 首音节重读。',
    keyWords: ['usually', 'play', 'basketball', 'after', 'friday'],
    fallbackOptions: [
      'We usually play basketball after school on Friday.',
      'We usually playing basketball in Friday.',
      'Basketball plays us after school Friday.',
      'We did usually played basketball tomorrow.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-pr-04',
    gradeBand: 'primary',
    examTag: '情景应答口语',
    targetSentence: 'Could I have a glass of warm water, please?',
    chineseCue: '礼貌点单/求助：请问能给我一杯温水吗？',
    phoneticTips: 'Could I 连读 /kʊdaɪ/，a glass of 连读 /ə ɡlɑːs əv/，句尾升调显礼貌。',
    keyWords: ['could', 'glass', 'warm', 'water', 'please'],
    fallbackOptions: [
      'Could I have a glass of warm water, please?',
      'Give water me now quickly.',
      'I have two waters glass yesterday.',
      'Where does warm water go to school?',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-pr-05',
    gradeBand: 'primary',
    examTag: '人机听说跟读',
    targetSentence: 'My favorite season is autumn because the sky is clear.',
    chineseCue: '口语表达练习：我最喜欢的季节是秋天，因为天空很晴朗。',
    phoneticTips: 'favorite /ˈfeɪvərɪt/；autumn /ˈɔːtəm/ 词尾 n 不发音。',
    keyWords: ['favorite', 'season', 'autumn', 'because', 'clear'],
    fallbackOptions: [
      'My favorite season is autumn because the sky is clear.',
      'My favorite season are autumn so sky clear.',
      'Autumn likes me because sky is a book.',
      'I am favorite autumn in clear.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-pr-06',
    gradeBand: 'primary',
    examTag: '情景应答口语',
    targetSentence: 'Thank you so much for helping me carry these books.',
    chineseCue: '道谢情景应答：非常感谢你帮我搬这些书。',
    phoneticTips: 'Thank you 注意咬舌音 /θ/，helping me 自然连读。',
    keyWords: ['thank', 'much', 'helping', 'carry', 'books'],
    fallbackOptions: [
      'Thank you so much for helping me carry these books.',
      'Thank you so many to help carry book.',
      'Sorry for you helping my books.',
      'You are welcome for carrying me.',
    ],
    fallbackAnswerIndex: 0,
  },

  // -------------------- MIDDLE (K7–K9 · 北京中考听说机考 & 国际高中面试 9 items) --------------------
  {
    id: 'spk-md-01',
    gradeBand: 'middle',
    examTag: '人机听说跟读',
    targetSentence: 'Keeping a daily study plan helps us make steady progress.',
    chineseCue: '北京中考听说朗读：坚持每日学习计划有助于我们稳步进步。',
    phoneticTips: 'study plan /ˈstʌdi plæn/；steady progress /ˈstedi ˈprəʊɡres/，意群在 plan 后微停。',
    keyWords: ['daily', 'study', 'plan', 'steady', 'progress'],
    fallbackOptions: [
      'Keeping a daily study plan helps us make steady progress.',
      'Keep daily study plan helping us made progress.',
      'A daily plan are keeping steady progress.',
      'Studying steady plans makes daily help.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-02',
    gradeBand: 'middle',
    examTag: '情景应答口语',
    targetSentence: 'I would suggest reviewing our wrong answers before the exam.',
    chineseCue: '听说回答问题：考前你会给同学什么提分建议？',
    phoneticTips: 'suggest /səˈdʒest/ 重音在第二音节；wrong answers 连读 /rɒŋ ˈɑːnsəz/。',
    keyWords: ['suggest', 'reviewing', 'wrong', 'answers', 'exam'],
    fallbackOptions: [
      'I would suggest reviewing our wrong answers before the exam.',
      'I suggest to reviewed wrong answers after sleeping.',
      'Reviewing exam answers suggests us wrong.',
      'We had better forgot all wrong answers before exam.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-03',
    gradeBand: 'middle',
    examTag: '国际高中面试口语',
    targetSentence: 'My biggest strength is staying calm when solving difficult problems.',
    chineseCue: '国际高中面试高频题（自我优势）：我最大的优势是解难题时能保持冷静。',
    phoneticTips: 'strength /streŋθ/ 尾音清晰；staying calm /ˈsteɪɪŋ kɑːm/，自信沉稳。',
    keyWords: ['strength', 'staying', 'calm', 'solving', 'problems'],
    fallbackOptions: [
      'My biggest strength is staying calm when solving difficult problems.',
      'My big strong is stay calm solve problem.',
      'Difficult problems are my biggest calm strength.',
      'I am solving calm when problems stay big.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-04',
    gradeBand: 'middle',
    examTag: '人机听说跟读',
    targetSentence: 'Doing sports regularly is good for both our body and mind.',
    chineseCue: '北京中考听说短文朗读：规律运动对我们的身心都有益。',
    phoneticTips: 'regularly /ˈreɡjələli/ 拆音节读准；both...and... 语气并列重读。',
    keyWords: ['sports', 'regularly', 'good', 'body', 'mind'],
    fallbackOptions: [
      'Doing sports regularly is good for both our body and mind.',
      'Do sports regular are good to body with mind.',
      'Both body and mind is doing sports regularly.',
      'Sports regularly good for our minding body.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-05',
    gradeBand: 'middle',
    examTag: '情景应答口语',
    targetSentence: 'Could you please explain this grammar rule one more time?',
    chineseCue: '课堂情景应答：礼貌请老师再讲解一遍这条语法规则。',
    phoneticTips: 'Could you /ˈkʊdʒuː/；explain /ɪkˈspleɪn/；句末温和升调。',
    keyWords: ['please', 'explain', 'grammar', 'rule', 'time'],
    fallbackOptions: [
      'Could you please explain this grammar rule one more time?',
      'Explain me grammar rule right now!',
      'Could you explaining grammar rules two time?',
      'This grammar rule explained me yesterday.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-06',
    gradeBand: 'middle',
    examTag: '国际高中面试口语',
    targetSentence: 'I hope to join the robotics club and work with creative teammates.',
    chineseCue: '国际高中面试高频题（校园规划）：我希望加入机器人社团，与有创意的伙伴合作。',
    phoneticTips: 'robotics /rəʊˈbɒtɪks/；creative /kriˈeɪtɪv/；teammates /ˈtiːmmeɪts/。',
    keyWords: ['hope', 'join', 'robotics', 'club', 'teammates'],
    fallbackOptions: [
      'I hope to join the robotics club and work with creative teammates.',
      'I hope joining robotics club working creative.',
      'Creative teammates hope to club my robotics.',
      'I joined hope to work robotics yesterday.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-07',
    gradeBand: 'middle',
    examTag: '人机听说跟读',
    targetSentence: 'Although the challenge seemed hard at first, we never gave up.',
    chineseCue: '听说转述高频句：虽然挑战起初很难，但我们从未放弃。',
    phoneticTips: 'Although /ɔːlˈðəʊ/ 后勿加 but；gave up 连读 /ɡeɪv ʌp/。',
    keyWords: ['although', 'challenge', 'hard', 'never', 'gave'],
    fallbackOptions: [
      'Although the challenge seemed hard at first, we never gave up.',
      'Although the challenge was hard, but we never gave up.',
      'Because hard challenge, we gave never up.',
      'We never give up although challenge seeming hard.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-08',
    gradeBand: 'middle',
    examTag: '情景应答口语',
    targetSentence: 'Let us meet at the school gate at eight o clock tomorrow morning.',
    chineseCue: '约定时间地点：我们明天早上八点在学校门口集合吧。',
    phoneticTips: 'school gate /skuːl ɡeɪt/；eight o clock /eɪt əˈklɒk/ 清晰断句。',
    keyWords: ['meet', 'school', 'gate', 'eight', 'morning'],
    fallbackOptions: [
      'Let us meet at the school gate at eight o clock tomorrow morning.',
      'Let us meeting in school gate on eight tomorrow.',
      'School gate meets us at tomorrow eight.',
      'We met at the school gate tomorrow morning.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-md-09',
    gradeBand: 'middle',
    examTag: '国际高中面试口语',
    targetSentence: 'Reading English science articles has broadened my horizons a lot.',
    chineseCue: '国际高中面试表达：阅读英文科普文章极大地拓宽了我的视野。',
    phoneticTips: 'broadened /ˈbrɔːdnd/；horizons /həˈraɪznz/ 重音在第二音节。',
    keyWords: ['reading', 'science', 'articles', 'broadened', 'horizons'],
    fallbackOptions: [
      'Reading English science articles has broadened my horizons a lot.',
      'Read science articles have broad my horizon.',
      'My horizons is reading English science articles.',
      'English articles broaden reading my lot.',
    ],
    fallbackAnswerIndex: 0,
  },

  // -------------------- HIGH (K10–K12 · 高考听说/国际升学面试 6 items) --------------------
  {
    id: 'spk-hi-01',
    gradeBand: 'high',
    examTag: '国际高中面试口语',
    targetSentence: 'True leadership means listening carefully and helping every member shine.',
    chineseCue: '升学面试思辨题（领导力）：真正的领导力意味着认真倾听并帮助每位成员发光。',
    phoneticTips: 'leadership /ˈliːdəʃɪp/；listening 中 t 不发音 /ˈlɪsnɪŋ/。',
    keyWords: ['leadership', 'listening', 'carefully', 'helping', 'member'],
    fallbackOptions: [
      'True leadership means listening carefully and helping every member shine.',
      'True leader meaning listen careful help members.',
      'Every member shines because listening is leadership.',
      'Leadership is mean to listened carefully.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-hi-02',
    gradeBand: 'high',
    examTag: '人机听说跟读',
    targetSentence: 'Balancing technology with healthy daily habits is essential for teenagers.',
    chineseCue: '高考听说高阶朗读：在科技与健康日常习惯间保持平衡对青少年至关重要。',
    phoneticTips: 'Balancing /ˈbælənsɪŋ/；essential /ɪˈsenʃl/ 重音在第二音节。',
    keyWords: ['balancing', 'technology', 'healthy', 'habits', 'essential'],
    fallbackOptions: [
      'Balancing technology with healthy daily habits is essential for teenagers.',
      'Balance technology and healthy habit are essential.',
      'Teenagers are essential to balancing healthy technology.',
      'Healthy habits balancing technology is for teenager.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-hi-03',
    gradeBand: 'high',
    examTag: '情景应答口语',
    targetSentence: 'From my perspective, teamwork is just as important as individual talent.',
    chineseCue: '学术讨论观点表达：在我看来，团队合作与个人天赋同样重要。',
    phoneticTips: 'perspective /pəˈspektɪv/；individual /ˌɪndɪˈvɪdʒuəl/。',
    keyWords: ['perspective', 'teamwork', 'important', 'individual', 'talent'],
    fallbackOptions: [
      'From my perspective, teamwork is just as important as individual talent.',
      'In my perspective, teamwork are as important than talent.',
      'Individual talent is perspective to teamwork.',
      'From perspective, teamwork important individual.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-hi-04',
    gradeBand: 'high',
    examTag: '国际高中面试口语',
    targetSentence: 'Whenever I face a setback, I treat it as feedback for my next breakthrough.',
    chineseCue: '抗压与成长型思维表达：每当遇到挫折，我都把它视作下一次突破的反馈。',
    phoneticTips: 'setback /ˈsetbæk/；breakthrough /ˈbreɪkθruː/ 注意咬舌音 /θ/。',
    keyWords: ['setback', 'treat', 'feedback', 'next', 'breakthrough'],
    fallbackOptions: [
      'Whenever I face a setback, I treat it as feedback for my next breakthrough.',
      'When I facing setback, I treated as feedback breakthrough.',
      'Feedback treats my setback into next face.',
      'I never treat breakthrough as feedback whenever setback.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-hi-05',
    gradeBand: 'high',
    examTag: '人机听说跟读',
    targetSentence: 'Protecting clean energy and green spaces requires global cooperation.',
    chineseCue: '环保主题高阶朗读：保护清洁能源与绿色空间需要全球协作。',
    phoneticTips: 'requires /rɪˈkwaɪəz/；cooperation /kəʊˌɒpəˈreɪʃn/。',
    keyWords: ['protecting', 'energy', 'green', 'requires', 'cooperation'],
    fallbackOptions: [
      'Protecting clean energy and green spaces requires global cooperation.',
      'Protect clean energy requiring global cooperate.',
      'Global cooperation are protected by clean energy.',
      'Green spaces requires clean energy cooperating.',
    ],
    fallbackAnswerIndex: 0,
  },
  {
    id: 'spk-hi-06',
    gradeBand: 'high',
    examTag: '情景应答口语',
    targetSentence: 'Could you share the key evidence that supports your main conclusion?',
    chineseCue: '课堂研讨追问：你能分享支撑你主要结论的关键论据吗？',
    phoneticTips: 'evidence /ˈevɪdəns/；conclusion /kənˈkluːʒn/。',
    keyWords: ['share', 'evidence', 'supports', 'main', 'conclusion'],
    fallbackOptions: [
      'Could you share the key evidence that supports your main conclusion?',
      'Share me key evidence support your conclude.',
      'Your main conclusion could sharing key evidence?',
      'Evidence supports could you share main conclusion.',
    ],
    fallbackAnswerIndex: 0,
  },
];

// ============================================================================
// 3. SAFE SPEECH RECOGNITION DETECTION & GENEROUS SPOKEN-MATCH EVALUATOR
// ============================================================================

interface SpeechRecognitionHostWindow extends Window {
  SpeechRecognition?: unknown;
  webkitSpeechRecognition?: unknown;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const win = window as SpeechRecognitionHostWindow;
    return (
      typeof win.SpeechRecognition === 'function' ||
      typeof win.webkitSpeechRecognition === 'function'
    );
  } catch {
    return false;
  }
}

const CONTRACTION_EXPANSIONS: Array<[RegExp, string]> = [
  [/\bi['’]m\b/g, 'i am'],
  [/\bi['’]d\b/g, 'i would'],
  [/\bi['’]ll\b/g, 'i will'],
  [/\bi['’]ve\b/g, 'i have'],
  [/\bwe['’]re\b/g, 'we are'],
  [/\byou['’]re\b/g, 'you are'],
  [/\bthey['’]re\b/g, 'they are'],
  [/\bit['’]s\b/g, 'it is'],
  [/\bthat['’]s\b/g, 'that is'],
  [/\bwhat['’]s\b/g, 'what is'],
  [/\blet['’]s\b/g, 'let us'],
  [/\bdon['’]t\b/g, 'do not'],
  [/\bdoesn['’]t\b/g, 'does not'],
  [/\bdidn['’]t\b/g, 'did not'],
  [/\bcan['’]t\b/g, 'can not'],
  [/\bwon['’]t\b/g, 'will not'],
  [/\bisn['’]t\b/g, 'is not'],
  [/\baren['’]t\b/g, 'are not'],
  [/\bhaven['’]t\b/g, 'have not'],
  [/\bhasn['’]t\b/g, 'has not'],
];

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'am',
  'are',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'and',
  'or',
  'my',
  'our',
  'your',
  'this',
  'that',
  'it',
  'i',
  'we',
  'you',
]);

function normalizeToTokens(raw: string): string[] {
  let text = (raw || '').toLowerCase().trim();
  if (!text) return [];
  for (const [pattern, replacement] of CONTRACTION_EXPANSIONS) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(/[^a-z0-9\s]/g, ' ');
  return text.split(/\s+/).filter(Boolean);
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return 3;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function isGenerousWordMatch(spokenWord: string, expectedWord: string): boolean {
  if (spokenWord === expectedWord) return true;
  if (spokenWord.length < 2 || expectedWord.length < 2) return false;

  // Allow common inflection / stem overlap (e.g. play/plays/playing, city/cities, story/stories)
  const shorter = spokenWord.length <= expectedWord.length ? spokenWord : expectedWord;
  const longer = spokenWord.length <= expectedWord.length ? expectedWord : spokenWord;
  if (shorter.length >= 4 && longer.startsWith(shorter) && longer.length - shorter.length <= 3) {
    return true;
  }

  // Tolerate minor speech-recognition accent slips
  const maxDist = expectedWord.length >= 7 ? 2 : expectedWord.length >= 4 ? 1 : 0;
  return maxDist > 0 && editDistance(spokenWord, expectedWord) <= maxDist;
}

/**
 * Evaluates spoken transcript against an exam target sentence & keywords.
 * Generous, encouraging, teen-friendly scoring so genuine effort is rewarded
 * even with minor accent or browser ASR variations.
 */
export function evaluateSpokenMatch(
  transcript: string,
  targetSentence: string,
  keyWords: string[]
): SpokenMatchResult {
  const spokenTokens = normalizeToTokens(transcript);
  if (spokenTokens.length === 0) {
    return {
      passed: false,
      scorePct: 0,
      feedback: '未检测到清晰语音信号，可靠近麦克风重试一次，或一键切换「静音 4 选 1」继续作战！',
    };
  }

  const targetTokens = normalizeToTokens(targetSentence);
  const normalizedKeywords = Array.from(
    new Set(
      (keyWords.length > 0
        ? keyWords.flatMap((w) => normalizeToTokens(w))
        : targetTokens.filter((w) => !STOP_WORDS.has(w)))
    )
  );
  const effectiveKeywords = normalizedKeywords.length > 0 ? normalizedKeywords : targetTokens;

  let matchedKeywords = 0;
  for (const kw of effectiveKeywords) {
    if (spokenTokens.some((tok) => isGenerousWordMatch(tok, kw))) {
      matchedKeywords += 1;
    }
  }

  let matchedTargetTokens = 0;
  for (const tw of targetTokens) {
    if (spokenTokens.some((tok) => isGenerousWordMatch(tok, tw))) {
      matchedTargetTokens += 1;
    }
  }

  const keywordRatio =
    effectiveKeywords.length > 0 ? matchedKeywords / effectiveKeywords.length : 0;
  const targetRatio = targetTokens.length > 0 ? matchedTargetTokens / targetTokens.length : 0;

  // Weighted score prioritizes core exam keywords (65%) + overall sentence flow (35%)
  const rawScore = Math.round((keywordRatio * 0.65 + targetRatio * 0.35) * 100);
  const scorePct = Math.max(0, Math.min(100, rawScore));

  // Generous passing threshold so minor ASR quirks don't frustrate learners
  const requiredKw = Math.max(1, Math.ceil(effectiveKeywords.length * 0.6));
  const passed = scorePct >= 60 || (matchedKeywords >= requiredKw && scorePct >= 52);

  if (scorePct >= 90) {
    return {
      passed: true,
      scorePct,
      feedback: `语音校准满分（${scorePct}%）！核心关键词 ${matchedKeywords}/${effectiveKeywords.length} 全部命中，口语流畅清晰！`,
    };
  }
  if (scorePct >= 75) {
    return {
      passed: true,
      scorePct,
      feedback: `语音校准通过（${scorePct}%）！核心词命中 ${matchedKeywords}/${effectiveKeywords.length}，表达准确自然，继续保持！`,
    };
  }
  if (passed) {
    return {
      passed: true,
      scorePct,
      feedback: `语音校准达标（${scorePct}%）！核心意思已准确传达（命中 ${matchedKeywords}/${effectiveKeywords.length} 词），重读关键词会更地道！`,
    };
  }

  return {
    passed: false,
    scorePct,
    feedback: `语音信号略有偏差（${scorePct}%，已识别 ${matchedKeywords}/${effectiveKeywords.length} 核心词），放慢语速突出关键词再读一次，或一键切「静音 4 选 1」校准！`,
  };
}

// ============================================================================
// 4. GRADE-CALIBRATED TASK SELECTORS
// ============================================================================

function getBandOrder(primaryBand: GradeBand): GradeBand[] {
  if (primaryBand === 'primary') return ['primary', 'middle', 'high'];
  if (primaryBand === 'high') return ['high', 'middle', 'primary'];
  return ['middle', 'high', 'primary'];
}

function selectBalancedByTag<T extends { gradeBand: GradeBand; examTag: string }>(
  allItems: T[],
  gradeLevel: number,
  count: number
): T[] {
  const safeCount = Math.max(0, Math.min(Math.floor(count), allItems.length));
  if (safeCount === 0) return [];

  const bandOrder = getBandOrder(getGradeBandForLevel(gradeLevel));
  const picked: T[] = [];

  for (const band of bandOrder) {
    if (picked.length >= safeCount) break;
    const bandItems = allItems.filter((item) => item.gradeBand === band);
    // Group by examTag and round-robin so every returned batch mixes diverse exam task types
    const buckets = new Map<string, T[]>();
    for (const item of bandItems) {
      const list = buckets.get(item.examTag);
      if (list) list.push(item);
      else buckets.set(item.examTag, [item]);
    }
    const tagLists = Array.from(buckets.values());
    let round = 0;
    let addedInRound = true;
    while (picked.length < safeCount && addedInRound) {
      addedInRound = false;
      for (const list of tagLists) {
        if (round < list.length && picked.length < safeCount) {
          picked.push(list[round]);
          addedInRound = true;
        }
      }
      round += 1;
    }
  }

  return picked;
}

export function getSentenceExamTasks(gradeLevel: number, count = 4): SentenceExamItem[] {
  return selectBalancedByTag(SENTENCE_EXAM_ITEMS, gradeLevel, count);
}

export function getSpeakingCommandTasks(gradeLevel: number, count = 2): SpeakingCommandItem[] {
  return selectBalancedByTag(SPEAKING_COMMAND_ITEMS, gradeLevel, count);
}
