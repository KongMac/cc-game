import type { DialogueTurn } from '../utils/sound';

// ============================================================================
// SONAR LISTENING & SPEAKING TRAINING + ASSESSMENT BANK (v15)
// - 14 Listening Packs x 4 Questions = 56 original 4-choice scenarios
//   covering short_dialogue, long_dialogue, monologue, and number_time_trap
// - 28 Speaking Tasks (7 per type) covering read_aloud, listen_answer,
//   retell, and interview — every task supports both live mic keyword scoring
//   and 1-tap silent 4-choice fallback
// - Zero exam-trigger wording in child-facing copy, zero emojis, zero 3P IP
// ============================================================================

export type ListeningStageBand = 'g7a' | 'g7b' | 'g8a_1_4' | 'g8a_5_8' | 'comprehensive';

export type ListeningTaskType =
  | 'short_dialogue'
  | 'long_dialogue'
  | 'monologue'
  | 'number_time_trap';

export type SpeakingTaskType = 'read_aloud' | 'listen_answer' | 'retell' | 'interview';

export interface ListeningExamQuestion {
  id: string;
  packId: string;
  stageBand: ListeningStageBand;
  taskType: ListeningTaskType;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  ruleHint: string;
  /** Parent/analytics-only prototype label — never display raw tag in child UI */
  sourceTag: string;
}

export interface ListeningExamPack {
  id: string;
  title: string;
  subtitle: string;
  stageBand: ListeningStageBand;
  taskType: ListeningTaskType;
  recommendedRate: number;
  /** Parent/analytics-only prototype label */
  sourceTag: string;
  dialogueTurns: DialogueTurn[];
  transcriptEn: string[];
  transcriptZh: string[];
  questions: [
    ListeningExamQuestion,
    ListeningExamQuestion,
    ListeningExamQuestion,
    ListeningExamQuestion,
  ];
}

export interface ListeningComprehensiveItem extends ListeningExamQuestion {
  packTitle: string;
  dialogueTurns: DialogueTurn[];
  transcriptEn: string[];
  transcriptZh: string[];
}

export interface SpeakingExamTask {
  id: string;
  taskType: SpeakingTaskType;
  stageBand: Exclude<ListeningStageBand, 'comprehensive'>;
  title: string;
  subtitle: string;
  prompt: string;
  promptAudioEn: string;
  dialogueTurns?: DialogueTurn[];
  mindMapNodes?: [string, string, string, string];
  modelAnswerEn: string;
  modelAnswerZh: string;
  keywords: string[];
  hintZh: string;
  phoneticTip: string;
  silentChoices: [string, string, string, string];
  silentAnswerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  /** Parent/analytics-only prototype label */
  sourceTag: string;
}

export interface SpeakingChoiceAdapterItem {
  id: string;
  taskId: string;
  taskType: SpeakingTaskType;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  ruleHint: string;
  sourceTag: string;
}

export interface ListeningPackRecord {
  packId: string;
  taskType: ListeningTaskType;
  stageBand: ListeningStageBand;
  bestScorePct: number;
  attempts: number;
  blindModeCleared: boolean;
  lastUpdatedAt: string;
}

export interface SpeakingTaskRecord {
  taskId: string;
  taskType: SpeakingTaskType;
  bestScorePct: number;
  attempts: number;
  usedLiveMic: boolean;
  lastUpdatedAt: string;
}

export interface ListeningSpeakingProgress {
  accountId: string;
  listeningPacks: Record<string, ListeningPackRecord>;
  speakingTasks: Record<string, SpeakingTaskRecord>;
  listeningComprehensiveBestPct: number;
  listeningComprehensiveAttempts: number;
  speakingComprehensiveBestPct: number;
  speakingComprehensiveAttempts: number;
  updatedAt: string;
}

export interface TypeCompletionMetric {
  completed: number;
  total: number;
  avgBestPct: number;
}

export interface ListeningSpeakingSummary {
  accountId: string;
  passThresholdPct: number;
  listeningPacksCompleted: number;
  listeningPacksTotal: number;
  listeningByType: Record<ListeningTaskType, TypeCompletionMetric>;
  listeningComprehensiveBestPct: number;
  passedListeningComprehensive: boolean;
  speakingTasksCompleted: number;
  speakingTasksTotal: number;
  speakingByType: Record<SpeakingTaskType, TypeCompletionMetric>;
  speakingComprehensiveBestPct: number;
  passedSpeakingComprehensive: boolean;
  overallListeningPct: number;
  overallSpeakingPct: number;
}

export const LISTENING_STAGE_META: Record<
  ListeningStageBand,
  { id: ListeningStageBand; label: string; shortLabel: string; description: string }
> = {
  g7a: {
    id: 'g7a',
    label: '七上筑基',
    shortLabel: '七上',
    description: '校园日常、社团时间、基础购物与图书馆广播听辨',
  },
  g7b: {
    id: 'g7b',
    label: '七下进阶',
    shortLabel: '七下',
    description: '天气变化、交通换乘、展馆长对话与数字时间改期',
  },
  g8a_1_4: {
    id: 'g8a_1_4',
    label: '八上 U1–U4',
    shortLabel: '八上前半',
    description: '假期游记、频率习惯、比较级优选与绿道骑行简报',
  },
  g8a_5_8: {
    id: 'g8a_5_8',
    label: '八上 U5–U8',
    shortLabel: '八上后半',
    description: '纪录片观点、职业计划、未来温室独白与食谱步骤',
  },
  comprehensive: {
    id: 'comprehensive',
    label: '综合盲听验收',
    shortLabel: '综合验收',
    description: '跨话题高密度声呐盲听与细节干扰综合演练',
  },
};

export const LISTENING_TASK_TYPE_META: Record<
  ListeningTaskType,
  { id: ListeningTaskType; label: string; shortLabel: string; tip: string }
> = {
  short_dialogue: {
    id: 'short_dialogue',
    label: '短对话听选',
    shortLabel: '短对话',
    tip: '抓准第二说话人的转折词 but / actually / instead。',
  },
  long_dialogue: {
    id: 'long_dialogue',
    label: '长对话深听',
    shortLabel: '长对话',
    tip: '边听边区分人物立场、最终决定与原因细节。',
  },
  monologue: {
    id: 'monologue',
    label: '独白信息捕捉',
    shortLabel: '独白捕捉',
    tip: '锁定时间、地点、数量与规则四要素。',
  },
  number_time_trap: {
    id: 'number_time_trap',
    label: '细节数字时间陷阱',
    shortLabel: '数字陷阱',
    tip: '留心改期、折扣、人数增减与时刻加减计算。',
  },
};

export const SPEAKING_TASK_TYPE_META: Record<
  SpeakingTaskType,
  { id: SpeakingTaskType; label: string; shortLabel: string; tip: string }
> = {
  read_aloud: {
    id: 'read_aloud',
    label: '听后朗读跟读',
    shortLabel: '跟读朗读',
    tip: '注意意群停顿、重读实词与句尾升降调。',
  },
  listen_answer: {
    id: 'listen_answer',
    label: '听后快速回答',
    shortLabel: '听后快答',
    tip: '先听清疑问词 What / When / Where / Why，再用完整短句作答。',
  },
  retell: {
    id: 'retell',
    label: '听后要点转述',
    shortLabel: '要点转述',
    tip: '按 4 个思维导图节点串联时间、人物、事件与收获。',
  },
  interview: {
    id: 'interview',
    label: '国际情景口述',
    shortLabel: '情景对话',
    tip: '采用“观点 + 理由 + 具体例子”三步结构，清晰自然。',
  },
};

// ============================================================================
// 1. LISTENING PACKS (14 PACKS x 4 QUESTIONS = 56 ORIGINAL SCENARIO ITEMS)
// ============================================================================

export const LISTENING_EXAM_PACKS: ListeningExamPack[] = [
  // -------------------- G7A (3 PACKS · 12 QUESTIONS) --------------------
  {
    id: 'ls-g7a-01',
    title: '社团招新与课后安排',
    subtitle: '短对话听选 · 锁定学科兴趣、社团地点与最终时间',
    stageBand: 'g7a',
    taskType: 'short_dialogue',
    recommendedRate: 0.9,
    sourceTag: '海淀七上短对话听选原型',
    dialogueTurns: [
      { speaker: 'F', text: 'Hi, Leo! Are you joining the football club after class today?' },
      {
        speaker: 'M',
        text: 'I wanted to, Nora, but I joined the robotics club instead. I love building small cars.',
      },
      { speaker: 'F', text: 'Cool! Where do you meet, in the science building?' },
      {
        speaker: 'M',
        text: 'Not there. We meet in Room 204 of the Art and Design Center every Wednesday at four fifteen.',
      },
      { speaker: 'F', text: 'Can I come and watch this Wednesday? My violin lesson finishes at four.' },
      { speaker: 'M', text: 'Sure! Just bring a notebook so you can write down our coding steps.' },
    ],
    transcriptEn: [
      'F: Hi, Leo! Are you joining the football club after class today?',
      'M: I wanted to, Nora, but I joined the robotics club instead. I love building small cars.',
      'F: Cool! Where do you meet, in the science building?',
      'M: Not there. We meet in Room 204 of the Art and Design Center every Wednesday at four fifteen.',
      'F: Can I come and watch this Wednesday? My violin lesson finishes at four.',
      'M: Sure! Just bring a notebook so you can write down our coding steps.',
    ],
    transcriptZh: [
      '女：嗨，利奥！你今天下课后去足球社吗？',
      '男：我本来想去，诺拉，但我改报了机器人社。我喜欢拼装小车。',
      '女：太酷了！你们在哪里集合，在科学楼吗？',
      '男：不是那里。我们每周三下午四点十五分在艺术设计中心 204 室活动。',
      '女：这周三我能去参观吗？我的小提琴课四点结束。',
      '男：当然可以！带个笔记本就行，方便记录我们的编程步骤。',
    ],
    questions: [
      {
        id: 'ls-g7a-01-q1',
        packId: 'ls-g7a-01',
        stageBand: 'g7a',
        taskType: 'short_dialogue',
        prompt: 'Which club did Leo finally join?',
        options: ['The football club', 'The robotics club', 'The violin club', 'The painting club'],
        answerIndex: 1,
        explanation: '利奥用转折词 but 和 instead 说明自己放弃了足球社，最终加入了机器人社（robotics club）。',
        ruleHint: '听到 wanted to ... but ... instead 时，重点锁定后面的最终选择。',
        sourceTag: '海淀七上短对话转折干扰型',
      },
      {
        id: 'ls-g7a-01-q2',
        packId: 'ls-g7a-01',
        stageBand: 'g7a',
        taskType: 'short_dialogue',
        prompt: 'Where does the club meet?',
        options: [
          'In the science building',
          'On the school playground',
          'In Room 204 of the Art and Design Center',
          'In the music hall',
        ],
        answerIndex: 2,
        explanation: '男生先否定了科学楼（Not there），随后明确说出地点是艺术设计中心 204 室。',
        ruleHint: '地点题常先抛出错误猜测，注意听否定词 Not there 之后的真实信息。',
        sourceTag: '海淀七上地点排除型',
      },
      {
        id: 'ls-g7a-01-q3',
        packId: 'ls-g7a-01',
        stageBand: 'g7a',
        taskType: 'short_dialogue',
        prompt: 'When does Leo’s club activity start?',
        options: ['At 4:00 p.m.', 'At 4:15 p.m.', 'At 4:30 p.m.', 'At 4:45 p.m.'],
        answerIndex: 1,
        explanation: '4:00 是诺拉小提琴课下课时间，机器人社开始时间是 four fifteen（4:15）。',
        ruleHint: '区分两个人物各自对应的时间，避免把女生的下课时间误当成社团开始时间。',
        sourceTag: '海淀七上双时间区分型',
      },
      {
        id: 'ls-g7a-01-q4',
        packId: 'ls-g7a-01',
        stageBand: 'g7a',
        taskType: 'short_dialogue',
        prompt: 'What does Leo ask Nora to bring?',
        options: ['A laptop', 'A small model car', 'A notebook', 'Her violin'],
        answerIndex: 2,
        explanation: '对话末尾明确提到 Just bring a notebook，方便记录编程步骤。',
        ruleHint: '结尾句常藏有携带物品或下一步行动的细节信息。',
        sourceTag: '海淀七上细节捕捉型',
      },
    ],
  },
  {
    id: 'ls-g7a-02',
    title: '文具店优惠与清单核算',
    subtitle: '细节数字时间陷阱 · 核对单价、折扣、数量与营业时间',
    stageBand: 'g7a',
    taskType: 'number_time_trap',
    recommendedRate: 0.9,
    sourceTag: '西城七上购物数字计算原型',
    dialogueTurns: [
      { speaker: 'F', text: 'Welcome to Star Stationery! How can I help you?' },
      {
        speaker: 'M',
        text: 'Hello! I need three gel pens and a sketch pad. How much are the gel pens?',
      },
      {
        speaker: 'F',
        text: 'They are usually four yuan each, but today there is a weekend sale: three pens for ten yuan.',
      },
      {
        speaker: 'M',
        text: 'Great! I will take the three-pen pack. What about this blue sketch pad?',
      },
      {
        speaker: 'F',
        text: 'The blue one is eighteen yuan, and the green one is fifteen yuan. They have the exact same paper.',
      },
      {
        speaker: 'M',
        text: 'Then I will take the green sketch pad. By the way, do you close at eight tonight?',
      },
      { speaker: 'F', text: 'On weekdays we close at eight, but on Saturday we stay open until nine thirty.' },
    ],
    transcriptEn: [
      'F: Welcome to Star Stationery! How can I help you?',
      'M: Hello! I need three gel pens and a sketch pad. How much are the gel pens?',
      'F: They are usually four yuan each, but today there is a weekend sale: three pens for ten yuan.',
      'M: Great! I will take the three-pen pack. What about this blue sketch pad?',
      'F: The blue one is eighteen yuan, and the green one is fifteen yuan. They have the exact same paper.',
      'M: Then I will take the green sketch pad. By the way, do you close at eight tonight?',
      'F: On weekdays we close at eight, but on Saturday we stay open until nine thirty.',
    ],
    transcriptZh: [
      '女：欢迎光临星光文具店！请问需要什么？',
      '男：你好！我需要三支中性笔和一本素描本。中性笔多少钱？',
      '女：平时每支四元，但今天周末特惠：三支打包十元。',
      '男：太好了！我要三支装。这本蓝色素描本多少钱？',
      '女：蓝色十八元，绿色十五元，纸张完全一样。',
      '男：那我拿绿色素描本。顺便问一下，你们今晚八点关门吗？',
      '女：工作日八点关门，不过周六会营业到九点半。',
    ],
    questions: [
      {
        id: 'ls-g7a-02-q1',
        packId: 'ls-g7a-02',
        stageBand: 'g7a',
        taskType: 'number_time_trap',
        prompt: 'How much does the boy pay for the three gel pens today?',
        options: ['8 yuan', '10 yuan', '12 yuan', '14 yuan'],
        answerIndex: 1,
        explanation: '平时每支 4 元（3 支 12 元），但今天有周末特惠 three pens for ten yuan，实际只需 10 元。',
        ruleHint: '听到 usually 与 but today sale 对比时，以今天的优惠价为准。',
        sourceTag: '西城七上折扣价格陷阱型',
      },
      {
        id: 'ls-g7a-02-q2',
        packId: 'ls-g7a-02',
        stageBand: 'g7a',
        taskType: 'number_time_trap',
        prompt: 'Which sketch pad does the boy choose?',
        options: [
          'The 18-yuan blue one',
          'The 15-yuan green one',
          'Both the blue and green ones',
          'A yellow notebook',
        ],
        answerIndex: 1,
        explanation: '听说纸张相同且绿色只要 15 元后，男生选择了绿色素描本（the green sketch pad）。',
        ruleHint: '先听对比条件，再抓男生最终的决定句 Then I will take ...。',
        sourceTag: '西城七上颜色价格对应型',
      },
      {
        id: 'ls-g7a-02-q3',
        packId: 'ls-g7a-02',
        stageBand: 'g7a',
        taskType: 'number_time_trap',
        prompt: 'How much will the boy spend in total?',
        options: ['22 yuan', '25 yuan', '27 yuan', '28 yuan'],
        answerIndex: 1,
        explanation: '三支笔特惠价 10 元 + 绿色素描本 15 元 = 25 元（干扰项 28 元是用 10+18 算出来的陷阱）。',
        ruleHint: '总价题务必把每件商品的最终成交价相加：10 + 15 = 25。',
        sourceTag: '西城七上总价核算型',
      },
      {
        id: 'ls-g7a-02-q4',
        packId: 'ls-g7a-02',
        stageBand: 'g7a',
        taskType: 'number_time_trap',
        prompt: 'When does the shop close on Saturday?',
        options: ['At 8:00 p.m.', 'At 8:30 p.m.', 'At 9:00 p.m.', 'At 9:30 p.m.'],
        answerIndex: 3,
        explanation: '8:00 是工作日关门时间，周六延长至 nine thirty（9:30）。',
        ruleHint: '注意区分 weekdays 与 Saturday/weekend 的不同时间安排。',
        sourceTag: '西城七上营业时间对比型',
      },
    ],
  },
  {
    id: 'ls-g7a-03',
    title: '校园图书馆新馆广播',
    subtitle: '独白信息捕捉 · 提取楼层分区、借阅上限与开馆规则',
    stageBand: 'g7a',
    taskType: 'monologue',
    recommendedRate: 0.9,
    sourceTag: '朝阳七上校园广播独白原型',
    dialogueTurns: [
      {
        speaker: 'N',
        text: 'Good morning, students. Welcome to our new school library.',
      },
      {
        speaker: 'N',
        text: 'Storybooks and English magazines are on the second floor, while science books and quiet study desks are on the third floor.',
      },
      {
        speaker: 'N',
        text: 'With your student card, you can borrow up to four books at a time and keep them for fourteen days.',
      },
      {
        speaker: 'N',
        text: 'Please remember: water bottles with tight lids are fine, but snacks and hot drinks are not allowed inside.',
      },
      {
        speaker: 'N',
        text: 'This Friday afternoon, a local cartoon artist will give a free drawing talk at three thirty in the reading hall.',
      },
    ],
    transcriptEn: [
      'N: Good morning, students. Welcome to our new school library.',
      'N: Storybooks and English magazines are on the second floor, while science books and quiet study desks are on the third floor.',
      'N: With your student card, you can borrow up to four books at a time and keep them for fourteen days.',
      'N: Please remember: water bottles with tight lids are fine, but snacks and hot drinks are not allowed inside.',
      'N: This Friday afternoon, a local cartoon artist will give a free drawing talk at three thirty in the reading hall.',
    ],
    transcriptZh: [
      '播音：同学们早上好，欢迎来到我们新建的校园图书馆。',
      '播音：故事书和英文杂志在二楼，科学类书籍和安静自习桌在三楼。',
      '播音：凭学生证一次最多可借四本书，借期十四天。',
      '播音：请记住：拧紧盖子的水壶可以带入，但零食和热饮不允许带进馆内。',
      '播音：本周五下午三点半，一位本地漫画家将在阅览大厅举办免费绘画讲座。',
    ],
    questions: [
      {
        id: 'ls-g7a-03-q1',
        packId: 'ls-g7a-03',
        stageBand: 'g7a',
        taskType: 'monologue',
        prompt: 'Where can students find science books?',
        options: ['On the first floor', 'On the second floor', 'On the third floor', 'In the reading hall'],
        answerIndex: 2,
        explanation: '二楼是故事书和英文杂志，科学书籍与安静自习桌位于三楼（the third floor）。',
        ruleHint: '并列信息出现 while 时，前后对应关系要一一对齐。',
        sourceTag: '朝阳七上楼层对应独白型',
      },
      {
        id: 'ls-g7a-03-q2',
        packId: 'ls-g7a-03',
        stageBand: 'g7a',
        taskType: 'monologue',
        prompt: 'How many books can a student borrow at one time?',
        options: ['Two', 'Three', 'Four', 'Fourteen'],
        answerIndex: 2,
        explanation: '广播明确说明 borrow up to four books（一次最多借 4 本）；14 是可借天数（fourteen days）。',
        ruleHint: '数字题切忌把“本数 4”和“天数 14”混淆。',
        sourceTag: '朝阳七上借阅数字区分型',
      },
      {
        id: 'ls-g7a-03-q3',
        packId: 'ls-g7a-03',
        stageBand: 'g7a',
        taskType: 'monologue',
        prompt: 'What are students allowed to bring into the library?',
        options: [
          'Snacks in small bags',
          'Hot milk tea',
          'Water bottles with tight lids',
          'Lunch boxes',
        ],
        answerIndex: 2,
        explanation: 'water bottles with tight lids are fine（带紧盖的水壶允许带入），零食和热饮禁止入内。',
        ruleHint: '留意 are fine（允许）与 are not allowed（禁止）的肯定/否定边界。',
        sourceTag: '朝阳七上规则正误辨析型',
      },
      {
        id: 'ls-g7a-03-q4',
        packId: 'ls-g7a-03',
        stageBand: 'g7a',
        taskType: 'monologue',
        prompt: 'What special event will take place this Friday at 3:30 p.m.?',
        options: [
          'An English book sale',
          'A free drawing talk by a cartoon artist',
          'A library volunteer meeting',
          'A silent reading race',
        ],
        answerIndex: 1,
        explanation: '周五下午 3:30 将有一位本地漫画家带来免费绘画讲座（a free drawing talk）。',
        ruleHint: '独白结尾通常是活动预告，重点听人名身份 + 活动主题。',
        sourceTag: '朝阳七上活动主题捕捉型',
      },
    ],
  },

  // -------------------- G7B (3 PACKS · 12 QUESTIONS) --------------------
  {
    id: 'ls-g7b-04',
    title: '周末天气突变与出行改线',
    subtitle: '短对话听选 · 捕捉天气变化、出行方式与集合入口',
    stageBand: 'g7b',
    taskType: 'short_dialogue',
    recommendedRate: 0.92,
    sourceTag: '海淀七下天气出行短对话原型',
    dialogueTurns: [
      { speaker: 'M', text: 'Mia, are we still riding our bikes to West Lake Park tomorrow morning?' },
      {
        speaker: 'F',
        text: 'I just checked the weather report. It is sunny today, but tomorrow will be windy with light rain.',
      },
      { speaker: 'M', text: 'Oh, cycling in the rain is unsafe. Should we take Bus 16 or the subway?' },
      {
        speaker: 'F',
        text: 'The subway is faster and drops us right outside the South Gate. Let us meet there at nine.',
      },
      { speaker: 'M', text: 'Sounds smart! I will bring two folding umbrellas and some warm sandwiches.' },
    ],
    transcriptEn: [
      'M: Mia, are we still riding our bikes to West Lake Park tomorrow morning?',
      'F: I just checked the weather report. It is sunny today, but tomorrow will be windy with light rain.',
      'M: Oh, cycling in the rain is unsafe. Should we take Bus 16 or the subway?',
      'F: The subway is faster and drops us right outside the South Gate. Let us meet there at nine.',
      'M: Sounds smart! I will bring two folding umbrellas and some warm sandwiches.',
    ],
    transcriptZh: [
      '男：米娅，我们明天早上还骑自行车去西湖公园吗？',
      '女：我刚查了天气预报。今天是晴天，但明天有风还有小雨。',
      '男：哦，雨天骑车不安全。那我们坐 16 路公交还是地铁？',
      '女：地铁更快，而且直达南门外。我们九点在那里集合吧。',
      '男：很聪明！我带两把折叠伞和一些热三明治。',
    ],
    questions: [
      {
        id: 'ls-g7b-04-q1',
        packId: 'ls-g7b-04',
        stageBand: 'g7b',
        taskType: 'short_dialogue',
        prompt: 'What will the weather be like tomorrow?',
        options: ['Sunny and hot', 'Windy with light rain', 'Snowy and cold', 'Cloudy and dry'],
        answerIndex: 1,
        explanation: 'sunny 是今天（today）的天气，明天（tomorrow）是有风伴小雨（windy with light rain）。',
        ruleHint: '天气题高频陷阱：混淆 today 与 tomorrow 的天气描述。',
        sourceTag: '海淀七下今明天天气区分型',
      },
      {
        id: 'ls-g7b-04-q2',
        packId: 'ls-g7b-04',
        stageBand: 'g7b',
        taskType: 'short_dialogue',
        prompt: 'How will they go to West Lake Park?',
        options: ['By bike', 'By Bus 16', 'By subway', 'On foot'],
        answerIndex: 2,
        explanation: '因为下雨放弃骑车，公交和地铁二选一后，最终决定坐更快的地铁（the subway）。',
        ruleHint: '多交通方式出现时，以双方达成一致的最终方案为准。',
        sourceTag: '海淀七下交通方式优选型',
      },
      {
        id: 'ls-g7b-04-q3',
        packId: 'ls-g7b-04',
        stageBand: 'g7b',
        taskType: 'short_dialogue',
        prompt: 'Where will they meet at 9:00 a.m.?',
        options: ['At the bus stop', 'Outside the North Gate', 'Outside the South Gate', 'At Mia’s home'],
        answerIndex: 2,
        explanation: '女生说 drops us right outside the South Gate. Let us meet there，指代南门外。',
        ruleHint: '注意代词 there 回指前一句刚提到的地点 South Gate。',
        sourceTag: '海淀七下指代定位型',
      },
      {
        id: 'ls-g7b-04-q4',
        packId: 'ls-g7b-04',
        stageBand: 'g7b',
        taskType: 'short_dialogue',
        prompt: 'What will the boy bring tomorrow?',
        options: [
          'Two bikes and helmets',
          'Folding umbrellas and sandwiches',
          'A camera and a map',
          'Raincoats and fruit juice',
        ],
        answerIndex: 1,
        explanation: '男生最后表示会带两把折叠伞和热三明治（two folding umbrellas and some warm sandwiches）。',
        ruleHint: '抓住末尾承诺动作 I will bring ... 即可稳拿细节分。',
        sourceTag: '海淀七下物品承诺型',
      },
    ],
  },
  {
    id: 'ls-g7b-05',
    title: '科技馆机器人特展游记',
    subtitle: '长对话深听 · 理清参观最爱展区、出发时刻、票价与午餐',
    stageBand: 'g7b',
    taskType: 'long_dialogue',
    recommendedRate: 0.92,
    sourceTag: '西城七下展馆长对话原型',
    dialogueTurns: [
      { speaker: 'F', text: 'How was your trip to the City Science Museum last Sunday, Eric?' },
      {
        speaker: 'M',
        text: 'It was fantastic! My cousin and I left home at eight twenty so we could beat the crowd.',
      },
      { speaker: 'F', text: 'Which exhibition hall did you like best? The space rockets?' },
      {
        speaker: 'M',
        text: 'The rockets were awesome, yet the underwater rescue robots amazed me the most. One robot could pick up plastic bottles from a deep pool.',
      },
      { speaker: 'F', text: 'Was the special ticket expensive?' },
      {
        speaker: 'M',
        text: 'Adults pay forty yuan, and students get half price, so I only paid twenty yuan.',
      },
      { speaker: 'F', text: 'Did you eat in the museum cafe?' },
      {
        speaker: 'M',
        text: 'No, the line was too long. We walked across the street and had beef noodles at a quiet family restaurant.',
      },
    ],
    transcriptEn: [
      'F: How was your trip to the City Science Museum last Sunday, Eric?',
      'M: It was fantastic! My cousin and I left home at eight twenty so we could beat the crowd.',
      'F: Which exhibition hall did you like best? The space rockets?',
      'M: The rockets were awesome, yet the underwater rescue robots amazed me the most. One robot could pick up plastic bottles from a deep pool.',
      'F: Was the special ticket expensive?',
      'M: Adults pay forty yuan, and students get half price, so I only paid twenty yuan.',
      'F: Did you eat in the museum cafe?',
      'M: No, the line was too long. We walked across the street and had beef noodles at a quiet family restaurant.',
    ],
    transcriptZh: [
      '女：埃里克，上周日去市科技馆玩得怎么样？',
      '男：太棒了！我和表哥八点二十就出门避开人流了。',
      '女：你最喜欢哪个展厅？太空火箭吗？',
      '男：火箭很酷，但水下救援机器人最令我震撼。有一台机器人能从深水池里捡塑料瓶。',
      '女：特展门票贵吗？',
      '男：成人四十元，学生半价，所以我只花了二十元。',
      '女：你们在馆内咖啡厅吃的午饭吗？',
      '男：没有，队太长了。我们走到街对面一家安静的家庭餐馆吃了牛肉面。',
    ],
    questions: [
      {
        id: 'ls-g7b-05-q1',
        packId: 'ls-g7b-05',
        stageBand: 'g7b',
        taskType: 'long_dialogue',
        prompt: 'What time did Eric leave home last Sunday?',
        options: ['At 8:00 a.m.', 'At 8:15 a.m.', 'At 8:20 a.m.', 'At 8:40 a.m.'],
        answerIndex: 2,
        explanation: '埃里克明确提到 left home at eight twenty（8:20）以避开高峰人流。',
        ruleHint: '数字发音注意区分 twenty (20) 与 twelve (12) / forty (40)。',
        sourceTag: '西城七下时间细节型',
      },
      {
        id: 'ls-g7b-05-q2',
        packId: 'ls-g7b-05',
        stageBand: 'g7b',
        taskType: 'long_dialogue',
        prompt: 'Which part of the museum impressed Eric the most?',
        options: [
          'The space rockets',
          'The underwater rescue robots',
          'The dinosaur models',
          'The 3D planet cinema',
        ],
        answerIndex: 1,
        explanation: '火箭虽然很棒，但用转折词 yet 引出了真正最震撼的展项：水下救援机器人（underwater rescue robots）。',
        ruleHint: '长对话中 yet / however 后的内容往往对应 the most / best 类提问。',
        sourceTag: '西城七下态度优选型',
      },
      {
        id: 'ls-g7b-05-q3',
        packId: 'ls-g7b-05',
        stageBand: 'g7b',
        taskType: 'long_dialogue',
        prompt: 'How much did Eric pay for his student ticket?',
        options: ['10 yuan', '20 yuan', '30 yuan', '40 yuan'],
        answerIndex: 1,
        explanation: '成人票 40 元，学生半价（half price），所以埃里克只付了 20 元。',
        ruleHint: '听到 half price 自动做除以 2 运算并核对说话人自报结果。',
        sourceTag: '西城七下半价核算型',
      },
      {
        id: 'ls-g7b-05-q4',
        packId: 'ls-g7b-05',
        stageBand: 'g7b',
        taskType: 'long_dialogue',
        prompt: 'Why did they skip the museum cafe?',
        options: [
          'The food was too spicy.',
          'It was closed for cleaning.',
          'The waiting line was too long.',
          'They brought their own lunch.',
        ],
        answerIndex: 2,
        explanation: '埃里克回答 No, the line was too long，因此改去街对面吃了牛肉面。',
        ruleHint: '原因题紧盯拒绝回答 No 后紧跟的解释句。',
        sourceTag: '西城七下因果推断型',
      },
    ],
  },
  {
    id: 'ls-g7b-06',
    title: '社区植树志愿队改期通知',
    subtitle: '细节数字时间陷阱 · 识别集合改时、车次更正与人数增减',
    stageBand: 'g7b',
    taskType: 'number_time_trap',
    recommendedRate: 0.92,
    sourceTag: '海淀七下改期与人数计算原型',
    dialogueTurns: [
      {
        speaker: 'N',
        text: 'Attention, Green Hands volunteers! Here is an update for Sunday’s tree-planting trip.',
      },
      {
        speaker: 'N',
        text: 'We planned to leave at seven thirty, but because of road repair, the departure time is moved thirty minutes later to eight o’clock.',
      },
      {
        speaker: 'N',
        text: 'Do not wait at Bus Stop 5. Our shuttle will pick everyone up at Gate 3 near the sports field.',
      },
      {
        speaker: 'N',
        text: 'Eighteen students signed up last week, and four new classmates joined yesterday morning, so we now have twenty-two volunteers in total.',
      },
      {
        speaker: 'N',
        text: 'Each pair of volunteers will plant three young pine trees, and cotton gloves will be handed out on the bus.',
      },
    ],
    transcriptEn: [
      'N: Attention, Green Hands volunteers! Here is an update for Sunday’s tree-planting trip.',
      'N: We planned to leave at seven thirty, but because of road repair, the departure time is moved thirty minutes later to eight o’clock.',
      'N: Do not wait at Bus Stop 5. Our shuttle will pick everyone up at Gate 3 near the sports field.',
      'N: Eighteen students signed up last week, and four new classmates joined yesterday morning, so we now have twenty-two volunteers in total.',
      'N: Each pair of volunteers will plant three young pine trees, and cotton gloves will be handed out on the bus.',
    ],
    transcriptZh: [
      '播音：绿手志愿者请注意！以下是周日植树活动的最新调整通知。',
      '播音：原定七点半出发，因道路维修，出发时间顺延三十分钟至八点整。',
      '播音：不要在 5 号公交站等候。班车将在运动场旁的 3 号门接大家。',
      '播音：上周有十八名同学报名，昨天上午又新增四位同学，目前共有二十二名志愿者。',
      '播音：每两位志愿者为一组种植三棵小松树，棉手套将在车上发放。',
    ],
    questions: [
      {
        id: 'ls-g7b-06-q1',
        packId: 'ls-g7b-06',
        stageBand: 'g7b',
        taskType: 'number_time_trap',
        prompt: 'When will the volunteers actually leave on Sunday?',
        options: ['At 7:00 a.m.', 'At 7:30 a.m.', 'At 8:00 a.m.', 'At 8:30 a.m.'],
        answerIndex: 2,
        explanation: '原定 7:30，因修路推迟 30 分钟至 8:00（moved thirty minutes later to eight o’clock）。',
        ruleHint: '听到 planned to ... but ... moved later 时，淘汰原计划时间，选改后时间。',
        sourceTag: '海淀七下改期推迟陷阱型',
      },
      {
        id: 'ls-g7b-06-q2',
        packId: 'ls-g7b-06',
        stageBand: 'g7b',
        taskType: 'number_time_trap',
        prompt: 'Where should volunteers wait for the shuttle bus?',
        options: ['At Bus Stop 5', 'At Gate 3', 'At Gate 5', 'Inside the library'],
        answerIndex: 1,
        explanation: '通知明确强调 Do not wait at Bus Stop 5，应在运动场旁的 Gate 3 候车。',
        ruleHint: '数字编号紧跟否定祈使句 Do not 时必定是干扰项。',
        sourceTag: '海淀七下编号否定排除型',
      },
      {
        id: 'ls-g7b-06-q3',
        packId: 'ls-g7b-06',
        stageBand: 'g7b',
        taskType: 'number_time_trap',
        prompt: 'How many volunteers are going in total now?',
        options: ['14', '18', '20', '22'],
        answerIndex: 3,
        explanation: '原有 18 人加上昨天新加入的 4 人，总计 22 人（twenty-two volunteers in total）。',
        ruleHint: '人数变动题留心 joined（增加）与 cancelled（减少）的方向。',
        sourceTag: '海淀七下人数增减核算型',
      },
      {
        id: 'ls-g7b-06-q4',
        packId: 'ls-g7b-06',
        stageBand: 'g7b',
        taskType: 'number_time_trap',
        prompt: 'How many young pine trees will each pair of volunteers plant?',
        options: ['Two', 'Three', 'Four', 'Six'],
        answerIndex: 1,
        explanation: '广播说明 Each pair of volunteers will plant three young pine trees（每组两人种 3 棵）。',
        ruleHint: '审清题干问的是 each pair（每组）还是每人或总数。',
        sourceTag: '海淀七下量词配对细节型',
      },
    ],
  },

  // -------------------- G8A U1-U4 (3 PACKS · 12 QUESTIONS) --------------------
  {
    id: 'ls-g8a14-07',
    title: '山谷摄影营与日常习惯',
    subtitle: '长对话深听 · 对应八上 U1–U2 假期经历与频率表达',
    stageBand: 'g8a_1_4',
    taskType: 'long_dialogue',
    recommendedRate: 0.94,
    sourceTag: '海淀八上 U1-U2 假期与频率原型',
    dialogueTurns: [
      { speaker: 'F', text: 'Welcome back, Owen! Did you go anywhere interesting during the holiday?' },
      {
        speaker: 'M',
        text: 'Yes! I spent five days at a nature photography camp in Yellow Mountain Valley with my uncle.',
      },
      { speaker: 'F', text: 'Did you get up early every morning to take sunrise photos?' },
      {
        speaker: 'M',
        text: 'Almost every day. On the third morning it rained heavily, so we stayed in the wooden cabin and learned how to edit light and shadow.',
      },
      { speaker: 'F', text: 'How often do you practice photography now that school has started?' },
      {
        speaker: 'M',
        text: 'I used to shoot only once a month, but now I take street photos twice a week after finishing my homework.',
      },
      { speaker: 'F', text: 'That sounds rewarding! Which photo from the camp are you proudest of?' },
      {
        speaker: 'M',
        text: 'A close-up of a golden squirrel holding a pinecone right after the rain stopped.',
      },
    ],
    transcriptEn: [
      'F: Welcome back, Owen! Did you go anywhere interesting during the holiday?',
      'M: Yes! I spent five days at a nature photography camp in Yellow Mountain Valley with my uncle.',
      'F: Did you get up early every morning to take sunrise photos?',
      'M: Almost every day. On the third morning it rained heavily, so we stayed in the wooden cabin and learned how to edit light and shadow.',
      'F: How often do you practice photography now that school has started?',
      'M: I used to shoot only once a month, but now I take street photos twice a week after finishing my homework.',
      'F: That sounds rewarding! Which photo from the camp are you proudest of?',
      'M: A close-up of a golden squirrel holding a pinecone right after the rain stopped.',
    ],
    transcriptZh: [
      '女：欢迎回来，欧文！假期你去什么有趣的地方了吗？',
      '男：去了！我和叔叔在黄山谷的自然摄影营待了五天。',
      '女：你们每天早上都早起拍日出吗？',
      '男：几乎每天。第三天早上下大雨，所以我们留在木屋里学习调节光影。',
      '女：开学后你现在多久练习一次摄影？',
      '男：我以前一个月才拍一次，但现在做完作业后每周拍两次街景。',
      '女：听起来真有收获！营地里你最自豪的是哪张照片？',
      '男：雨刚停时拍到的一张金色松鼠抱着松果的特写。',
    ],
    questions: [
      {
        id: 'ls-g8a14-07-q1',
        packId: 'ls-g8a14-07',
        stageBand: 'g8a_1_4',
        taskType: 'long_dialogue',
        prompt: 'How long did Owen stay at the nature photography camp?',
        options: ['Three days', 'Four days', 'Five days', 'Seven days'],
        answerIndex: 2,
        explanation: '欧文说 spent five days at a nature photography camp（5 天）；three 是下雨的那一天（the third morning）。',
        ruleHint: '区分总天数（five days）与序数词某一天（the third morning）。',
        sourceTag: '海淀八上 U1 时长与序数区分型',
      },
      {
        id: 'ls-g8a14-07-q2',
        packId: 'ls-g8a14-07',
        stageBand: 'g8a_1_4',
        taskType: 'long_dialogue',
        prompt: 'What did Owen do on the rainy third morning?',
        options: [
          'He climbed to the mountain top.',
          'He learned photo light editing in the cabin.',
          'He took sunrise photos by a river.',
          'He went back home early.',
        ],
        answerIndex: 1,
        explanation: '下大雨时他们待在木屋里学习调节照片光影（learned how to edit light and shadow）。',
        ruleHint: '定位时间状语 On the third morning 后的动作结果。',
        sourceTag: '海淀八上 U1 过去事件细节型',
      },
      {
        id: 'ls-g8a14-07-q3',
        packId: 'ls-g8a14-07',
        stageBand: 'g8a_1_4',
        taskType: 'long_dialogue',
        prompt: 'How often does Owen take photos now?',
        options: ['Once a month', 'Once a week', 'Twice a week', 'Every single day'],
        answerIndex: 2,
        explanation: 'once a month 是过去习惯（used to），现在开学后的频率是 twice a week（每周两次）。',
        ruleHint: '听到 used to ... but now ... 时，现在频率看 but now 之后。',
        sourceTag: '海淀八上 U2 频率今昔对比型',
      },
      {
        id: 'ls-g8a14-07-q4',
        packId: 'ls-g8a14-07',
        stageBand: 'g8a_1_4',
        taskType: 'long_dialogue',
        prompt: 'What is in Owen’s favorite camp photo?',
        options: [
          'A wooden cabin in fog',
          'A bright orange sunrise',
          'A golden squirrel with a pinecone',
          'A crowded city street',
        ],
        answerIndex: 2,
        explanation: '欧文最自豪的照片是雨后一只抱着松果的金色松鼠特写（a golden squirrel holding a pinecone）。',
        ruleHint: '题干 favorite 与原文 proudest of 属于同义替换。',
        sourceTag: '海淀八上同义替换捕捉型',
      },
    ],
  },
  {
    id: 'ls-g8a14-08',
    title: '校园才艺秀与剧场优选',
    subtitle: '短对话听选 · 对应八上 U3–U4 比较级、最高级与人物特点',
    stageBand: 'g8a_1_4',
    taskType: 'short_dialogue',
    recommendedRate: 0.94,
    sourceTag: '海淀八上 U3-U4 比较级最高级原型',
    dialogueTurns: [
      { speaker: 'M', text: 'Claire, which theater should our class book for the autumn talent show?' },
      {
        speaker: 'F',
        text: 'Starlight Hall has the biggest screen, but Maple Theater has much better sound and more comfortable seats.',
      },
      { speaker: 'M', text: 'Since we have live singing and acoustic guitars, clear sound matters the most. Let us pick Maple Theater!' },
      { speaker: 'F', text: 'Agreed. By the way, are the twin sisters Tara and Tina both singing?' },
      {
        speaker: 'M',
        text: 'Tara sings more loudly and confidently, while Tina is quieter, so Tina will play the piano for her sister.',
      },
    ],
    transcriptEn: [
      'M: Claire, which theater should our class book for the autumn talent show?',
      'F: Starlight Hall has the biggest screen, but Maple Theater has much better sound and more comfortable seats.',
      'M: Since we have live singing and acoustic guitars, clear sound matters the most. Let us pick Maple Theater!',
      'F: Agreed. By the way, are the twin sisters Tara and Tina both singing?',
      'M: Tara sings more loudly and confidently, while Tina is quieter, so Tina will play the piano for her sister.',
    ],
    transcriptZh: [
      '男：克莱尔，我们班秋季才艺秀该订哪家剧场？',
      '女：星光厅屏幕最大，但枫叶剧场音效好得多，座位也更舒适。',
      '男：既然有现场演唱和木吉他，清晰音效最重要。就选枫叶剧场吧！',
      '女：同意。对了，双胞胎姐妹塔拉和蒂娜都会唱歌吗？',
      '男：塔拉唱得更响亮自信，蒂娜比较文静，所以蒂娜将为姐姐弹钢琴伴奏。',
    ],
    questions: [
      {
        id: 'ls-g8a14-08-q1',
        packId: 'ls-g8a14-08',
        stageBand: 'g8a_1_4',
        taskType: 'short_dialogue',
        prompt: 'Which theater do they decide to book?',
        options: ['Starlight Hall', 'Maple Theater', 'City Cinema', 'The school gym'],
        answerIndex: 1,
        explanation: '星光厅仅屏幕大，综合现场演唱需求后，他们决定预订枫叶剧场（Maple Theater）。',
        ruleHint: '抓住最终拍板句 Let us pick ... 与 Agreed。',
        sourceTag: '海淀八上 U4 最高级择优型',
      },
      {
        id: 'ls-g8a14-08-q2',
        packId: 'ls-g8a14-08',
        stageBand: 'g8a_1_4',
        taskType: 'short_dialogue',
        prompt: 'Why is clear sound the most important factor for their show?',
        options: [
          'They will watch a silent movie.',
          'They have live singing and acoustic guitars.',
          'The tickets are cheaper there.',
          'It is closer to the subway.',
        ],
        answerIndex: 1,
        explanation: '男生用 Since 引出原因：有现场演唱和木吉他（live singing and acoustic guitars）。',
        ruleHint: '连词 since 在句首常表“既然/因为”，直接给出原因。',
        sourceTag: '海淀八上因果逻辑型',
      },
      {
        id: 'ls-g8a14-08-q3',
        packId: 'ls-g8a14-08',
        stageBand: 'g8a_1_4',
        taskType: 'short_dialogue',
        prompt: 'What is Starlight Hall’s main advantage?',
        options: [
          'The newest piano',
          'The most comfortable seats',
          'The biggest screen',
          'The clearest sound',
        ],
        answerIndex: 2,
        explanation: '女生提到 Starlight Hall has the biggest screen（屏幕最大）。',
        ruleHint: '对比两处场所时，把每个最高级特征与对应名称绑牢。',
        sourceTag: '海淀八上 U4 属性匹配型',
      },
      {
        id: 'ls-g8a14-08-q4',
        packId: 'ls-g8a14-08',
        stageBand: 'g8a_1_4',
        taskType: 'short_dialogue',
        prompt: 'What will Tina do in the talent show?',
        options: [
          'Sing a solo song',
          'Play the acoustic guitar',
          'Play the piano for Tara',
          'Host the opening speech',
        ],
        answerIndex: 2,
        explanation: '塔拉负责唱歌，较文静的蒂娜为姐姐弹钢琴伴奏（play the piano for her sister）。',
        ruleHint: '双胞胎人名发音相近（Tara / Tina），听清人物分工不要张冠李戴。',
        sourceTag: '海淀八上 U3 人物对比型',
      },
    ],
  },
  {
    id: 'ls-g8a14-09',
    title: '城市绿道骑行挑战简报',
    subtitle: '独白信息捕捉 · 掌握里程、补给站、雨天预案与安全须知',
    stageBand: 'g8a_1_4',
    taskType: 'monologue',
    recommendedRate: 0.94,
    sourceTag: '西城八上户外活动独白原型',
    dialogueTurns: [
      {
        speaker: 'N',
        text: 'Hello, junior riders! Welcome to the Autumn City Greenway Cycling Challenge.',
      },
      {
        speaker: 'N',
        text: 'The youth route is twelve kilometers long, running smoothly from Lotus Bridge to Pine Hill Park.',
      },
      {
        speaker: 'N',
        text: 'There is a free water and banana station at the halfway mark, six kilometers from the start.',
      },
      {
        speaker: 'N',
        text: 'For safety, every rider must wear a helmet and keep to the right lane—racing ahead of the lead coach is not allowed.',
      },
      {
        speaker: 'N',
        text: 'If heavy rain arrives on Saturday, the ride will move to Sunday morning at the exact same hour, eight thirty.',
      },
    ],
    transcriptEn: [
      'N: Hello, junior riders! Welcome to the Autumn City Greenway Cycling Challenge.',
      'N: The youth route is twelve kilometers long, running smoothly from Lotus Bridge to Pine Hill Park.',
      'N: There is a free water and banana station at the halfway mark, six kilometers from the start.',
      'N: For safety, every rider must wear a helmet and keep to the right lane—racing ahead of the lead coach is not allowed.',
      'N: If heavy rain arrives on Saturday, the ride will move to Sunday morning at the exact same hour, eight thirty.',
    ],
    transcriptZh: [
      '播音：各位青少年骑手大家好！欢迎参加秋季城市绿道骑行挑战赛。',
      '播音：青少年路线全长十二公里，从荷花桥平缓骑行至松岭公园。',
      '播音：在距离起点六公里的半程点设有免费饮水和香蕉补给站。',
      '播音：为了安全，每位骑手必须佩戴头盔并靠右车道骑行，严禁超过领骑教练。',
      '播音：如果周六下大雨，骑行将顺延至周日上午同一时间八点半举行。',
    ],
    questions: [
      {
        id: 'ls-g8a14-09-q1',
        packId: 'ls-g8a14-09',
        stageBand: 'g8a_1_4',
        taskType: 'monologue',
        prompt: 'How long is the youth cycling route?',
        options: ['6 kilometers', '8 kilometers', '12 kilometers', '18 kilometers'],
        answerIndex: 2,
        explanation: '青少年路线全长 twelve kilometers（12 公里）；6 公里是半程补给站的位置。',
        ruleHint: '分清全程（total/route）与半程（halfway mark）两个距离。',
        sourceTag: '西城八上距离捕捉型',
      },
      {
        id: 'ls-g8a14-09-q2',
        packId: 'ls-g8a14-09',
        stageBand: 'g8a_1_4',
        taskType: 'monologue',
        prompt: 'What is offered for free at the halfway station?',
        options: [
          'Milk and bread',
          'Water and bananas',
          'Helmets and maps',
          'Orange juice and apples',
        ],
        answerIndex: 1,
        explanation: '广播说明在半程 6 公里处提供免费饮水和香蕉（free water and banana station）。',
        ruleHint: '关键词 free 后面通常紧跟具体提供的物资名称。',
        sourceTag: '西城八上补给细节型',
      },
      {
        id: 'ls-g8a14-09-q3',
        packId: 'ls-g8a14-09',
        stageBand: 'g8a_1_4',
        taskType: 'monologue',
        prompt: 'Which action is NOT allowed during the ride?',
        options: [
          'Wearing a safety helmet',
          'Keeping to the right lane',
          'Stopping for water at 6 km',
          'Racing ahead of the lead coach',
        ],
        answerIndex: 3,
        explanation: '独白明确要求不得超过领骑教练（racing ahead of the lead coach is not allowed）。',
        ruleHint: '审清否定题干 NOT allowed，与文中规则逐条比对。',
        sourceTag: '西城八上安全规则辨析型',
      },
      {
        id: 'ls-g8a14-09-q4',
        packId: 'ls-g8a14-09',
        stageBand: 'g8a_1_4',
        taskType: 'monologue',
        prompt: 'When will the ride happen if it rains heavily on Saturday?',
        options: [
          'Saturday at 9:30 a.m.',
          'Sunday at 8:00 a.m.',
          'Sunday at 8:30 a.m.',
          'Next Saturday at 8:30 a.m.',
        ],
        answerIndex: 2,
        explanation: '若周六大雨则顺延至周日上午同一时间 8:30（Sunday morning at eight thirty）。',
        ruleHint: '条件句 If heavy rain ... 之后对应备选日期与时刻。',
        sourceTag: '西城八上条件预案型',
      },
    ],
  },

  // -------------------- G8A U5-U8 (3 PACKS · 12 QUESTIONS) --------------------
  {
    id: 'ls-g8a58-10',
    title: '纪录片之夜与未来志向',
    subtitle: '长对话深听 · 对应八上 U5–U6 影视观点与职业规划',
    stageBand: 'g8a_5_8',
    taskType: 'long_dialogue',
    recommendedRate: 0.95,
    sourceTag: '海淀八上 U5-U6 观点与规划原型',
    dialogueTurns: [
      { speaker: 'F', text: 'Have you seen the new ocean documentary Blue Planet Voices, Jason?' },
      {
        speaker: 'M',
        text: 'Yes! I usually do not mind cartoons, but I find nature documentaries far more educational and inspiring.',
      },
      { speaker: 'F', text: 'Did it change what you want to be when you grow up?' },
      {
        speaker: 'M',
        text: 'Definitely. Before watching it, I planned to be a pilot. Now I want to become a marine engineer who designs clean-energy ships.',
      },
      { speaker: 'F', text: 'That is a big goal! How are you going to prepare for it?' },
      {
        speaker: 'M',
        text: 'I am going to study physics harder and join the school model-ship workshop every Friday afternoon.',
      },
      { speaker: 'F', text: 'Our class is re-watching Episode Two in the media room tonight at six forty. Want to come?' },
      { speaker: 'M', text: 'Count me in! I will arrive ten minutes early to help set up the projector.' },
    ],
    transcriptEn: [
      'F: Have you seen the new ocean documentary Blue Planet Voices, Jason?',
      'M: Yes! I usually do not mind cartoons, but I find nature documentaries far more educational and inspiring.',
      'F: Did it change what you want to be when you grow up?',
      'M: Definitely. Before watching it, I planned to be a pilot. Now I want to become a marine engineer who designs clean-energy ships.',
      'F: That is a big goal! How are you going to prepare for it?',
      'M: I am going to study physics harder and join the school model-ship workshop every Friday afternoon.',
      'F: Our class is re-watching Episode Two in the media room tonight at six forty. Want to come?',
      'M: Count me in! I will arrive ten minutes early to help set up the projector.',
    ],
    transcriptZh: [
      '女：杰森，你看过新出的海洋纪录片《蓝色星球之声》吗？',
      '男：看过！我平时不介意看动画片，但我觉得自然纪录片更有教育意义、更鼓舞人心。',
      '女：它改变你长大后的理想职业了吗？',
      '男：当然。看之前我打算当飞行员，现在我想成为设计清洁能源轮船的海洋工程师。',
      '女：很棒的目标！你打算怎么为此准备？',
      '男：我打算更努力学物理，并每周五下午参加学校的船模工坊。',
      '女：我们班今晚六点四十在多媒体室重看第二集，要一起来吗？',
      '男：算我一个！我会提前十分钟到，帮忙调试投影仪。',
    ],
    questions: [
      {
        id: 'ls-g8a58-10-q1',
        packId: 'ls-g8a58-10',
        stageBand: 'g8a_5_8',
        taskType: 'long_dialogue',
        prompt: 'What does Jason think of nature documentaries?',
        options: [
          'He cannot stand them.',
          'He thinks they are educational and inspiring.',
          'He thinks cartoons are more useful.',
          'He finds them too long to finish.',
        ],
        answerIndex: 1,
        explanation: '杰森明确评价自然纪录片 far more educational and inspiring（更有教育意义且鼓舞人心）。',
        ruleHint: '观点题注意区分 do not mind（不介意）与真正赞赏的形容词。',
        sourceTag: '海淀八上 U5 喜好态度型',
      },
      {
        id: 'ls-g8a58-10-q2',
        packId: 'ls-g8a58-10',
        stageBand: 'g8a_5_8',
        taskType: 'long_dialogue',
        prompt: 'What is Jason’s dream job now?',
        options: [
          'A pilot',
          'A film director',
          'A marine engineer',
          'A physics teacher',
        ],
        answerIndex: 2,
        explanation: '飞行员是看片之前的想法（Before watching it），现在想成为海洋工程师（a marine engineer）。',
        ruleHint: '职业理想题紧抓 Before ... Now ... 的时间线转变。',
        sourceTag: '海淀八上 U6 职业规划转变型',
      },
      {
        id: 'ls-g8a58-10-q3',
        packId: 'ls-g8a58-10',
        stageBand: 'g8a_5_8',
        taskType: 'long_dialogue',
        prompt: 'How is Jason going to prepare for his goal?',
        options: [
          'By taking swimming lessons twice a week',
          'By studying physics harder and joining a model-ship workshop',
          'By writing film reviews every night',
          'By traveling to coastal cities every weekend',
        ],
        answerIndex: 1,
        explanation: '他计划努力学物理并参加周五下午的船模工坊（study physics harder and join the school model-ship workshop）。',
        ruleHint: '听到 be going to 结构即为未来计划的核心答案区。',
        sourceTag: '海淀八上 U6 计划行动型',
      },
      {
        id: 'ls-g8a58-10-q4',
        packId: 'ls-g8a58-10',
        stageBand: 'g8a_5_8',
        taskType: 'long_dialogue',
        prompt: 'When will Jason arrive at the media room tonight?',
        options: ['At 6:20 p.m.', 'At 6:30 p.m.', 'At 6:40 p.m.', 'At 6:50 p.m.'],
        answerIndex: 1,
        explanation: '放映开始时间是 6:40，杰森说提前 10 分钟到达（arrive ten minutes early），即 6:30。',
        ruleHint: '时间加减计算题：6:40 减去 10 分钟 = 6:30。',
        sourceTag: '海淀八上时刻加减陷阱型',
      },
    ],
  },
  {
    id: 'ls-g8a58-11',
    title: '未来智慧温室科技播报',
    subtitle: '独白信息捕捉 · 对应八上 U7 未来预测与环保数据',
    stageBand: 'g8a_5_8',
    taskType: 'monologue',
    recommendedRate: 0.95,
    sourceTag: '海淀八上 U7 科技预测独白原型',
    dialogueTurns: [
      {
        speaker: 'N',
        text: 'Welcome to the Future Eco-Lab showcase on smart rooftop greenhouses.',
      },
      {
        speaker: 'N',
        text: 'In the next ten years, more city schools will grow fresh vegetables right on their roofs instead of shipping them from faraway farms.',
      },
      {
        speaker: 'N',
        text: 'Solar-powered sensors check soil moisture every hour and send exact drops of water to plant roots, saving about sixty percent of water.',
      },
      {
        speaker: 'N',
        text: 'Small wheeled robots will not replace student gardeners; instead, they will carry heavy soil bags and scan leaves for early plant illness.',
      },
      {
        speaker: 'N',
        text: 'Our greenhouse opens to student visitors every Thursday from four to five thirty in the afternoon.',
      },
    ],
    transcriptEn: [
      'N: Welcome to the Future Eco-Lab showcase on smart rooftop greenhouses.',
      'N: In the next ten years, more city schools will grow fresh vegetables right on their roofs instead of shipping them from faraway farms.',
      'N: Solar-powered sensors check soil moisture every hour and send exact drops of water to plant roots, saving about sixty percent of water.',
      'N: Small wheeled robots will not replace student gardeners; instead, they will carry heavy soil bags and scan leaves for early plant illness.',
      'N: Our greenhouse opens to student visitors every Thursday from four to five thirty in the afternoon.',
    ],
    transcriptZh: [
      '播音：欢迎来到未来生态实验室的智慧屋顶温室展区。',
      '播音：未来十年，更多城市学校将在屋顶直接种植新鲜蔬菜，而无需从遥远农场运送。',
      '播音：太阳能传感器每小时检测土壤湿度并精准滴灌到根部，可节约约百分之六十的水资源。',
      '播音：小型轮式机器人不会取代学生园丁，而是负责搬运沉重的土袋并扫描叶片早期病害。',
      '播音：温室每周四下午四点至五点半向学生参观者开放。',
    ],
    questions: [
      {
        id: 'ls-g8a58-11-q1',
        packId: 'ls-g8a58-11',
        stageBand: 'g8a_5_8',
        taskType: 'monologue',
        prompt: 'Where will more city schools grow fresh vegetables in the next ten years?',
        options: [
          'In underground rooms',
          'On their rooftops',
          'Inside sports halls',
          'In faraway mountain farms',
        ],
        answerIndex: 1,
        explanation: '独白指出城市学校将在屋顶直接种植新鲜蔬菜（right on their roofs）。',
        ruleHint: '留意 instead of 后面是被替代的旧方式，不是新方案。',
        sourceTag: '海淀八上 U7 预测场景型',
      },
      {
        id: 'ls-g8a58-11-q2',
        packId: 'ls-g8a58-11',
        stageBand: 'g8a_5_8',
        taskType: 'monologue',
        prompt: 'How much water can the solar sensors save?',
        options: ['About 16%', 'About 30%', 'About 50%', 'About 60%'],
        answerIndex: 3,
        explanation: '太阳能精准滴灌可节约约 60% 的水（saving about sixty percent of water）。',
        ruleHint: '高频音近陷阱：分辨 sixteen (16) 与 sixty (60) 的重音位置。',
        sourceTag: '海淀八上 -teen/-ty 发音陷阱型',
      },
      {
        id: 'ls-g8a58-11-q3',
        packId: 'ls-g8a58-11',
        stageBand: 'g8a_5_8',
        taskType: 'monologue',
        prompt: 'What will the small wheeled robots do in the greenhouse?',
        options: [
          'Replace all student gardeners',
          'Cook vegetables for the canteen',
          'Carry heavy soil bags and scan leaves',
          'Sell fresh fruit to neighbors',
        ],
        answerIndex: 2,
        explanation: '机器人不会取代学生，而是搬运土袋和扫描叶片病害（carry heavy soil bags and scan leaves）。',
        ruleHint: 'will not ... instead, they will ... 构成典型正反考法。',
        sourceTag: '海淀八上 U7 机器人功能型',
      },
      {
        id: 'ls-g8a58-11-q4',
        packId: 'ls-g8a58-11',
        stageBand: 'g8a_5_8',
        taskType: 'monologue',
        prompt: 'How long is the greenhouse open to students each Thursday?',
        options: ['Half an hour', 'One hour', 'One and a half hours', 'Two hours'],
        answerIndex: 2,
        explanation: '开放时间是下午 4:00 至 5:30，持续时长为 1.5 小时（One and a half hours）。',
        ruleHint: '起止时刻转时长题：5:30 - 4:00 = 1.5 小时。',
        sourceTag: '海淀八上时段时长核算型',
      },
    ],
  },
  {
    id: 'ls-g8a58-12',
    title: '芒果燕麦酸奶杯制作流程',
    subtitle: '细节数字时间陷阱 · 对应八上 U8 食材用量、步骤顺序与冷藏时长',
    stageBand: 'g8a_5_8',
    taskType: 'number_time_trap',
    recommendedRate: 0.94,
    sourceTag: '西城八上 U8 食谱用量与顺序原型',
    dialogueTurns: [
      { speaker: 'F', text: 'Let us make healthy mango yogurt cups for the weekend picnic, Sam!' },
      {
        speaker: 'M',
        text: 'Sure! How many mangoes do we need? Three?',
      },
      {
        speaker: 'F',
        text: 'Two ripe mangoes are enough for four cups. Peel and cut them into small cubes first.',
      },
      {
        speaker: 'M',
        text: 'Got it. Should I pour in the yogurt right away, or add oats at the bottom?',
      },
      {
        speaker: 'F',
        text: 'Put three spoons of toasted oats at the bottom first, then pour half a cup of yogurt over them, and place the mango cubes on top.',
      },
      {
        speaker: 'M',
        text: 'Can we eat them immediately, or should we chill them in the fridge?',
      },
      {
        speaker: 'F',
        text: 'Chill them for twenty-five minutes so the oats turn soft. Just before serving, add one teaspoon of honey.',
      },
    ],
    transcriptEn: [
      'F: Let us make healthy mango yogurt cups for the weekend picnic, Sam!',
      'M: Sure! How many mangoes do we need? Three?',
      'F: Two ripe mangoes are enough for four cups. Peel and cut them into small cubes first.',
      'M: Got it. Should I pour in the yogurt right away, or add oats at the bottom?',
      'F: Put three spoons of toasted oats at the bottom first, then pour half a cup of yogurt over them, and place the mango cubes on top.',
      'M: Can we eat them immediately, or should we chill them in the fridge?',
      'F: Chill them for twenty-five minutes so the oats turn soft. Just before serving, add one teaspoon of honey.',
    ],
    transcriptZh: [
      '女：萨姆，我们为周末野餐做健康芒果酸奶杯吧！',
      '男：好啊！我们需要几个芒果？三个吗？',
      '女：两个熟芒果就够做四杯了。先削皮切成小块。',
      '男：明白。我应该立刻倒酸奶，还是先在杯底放燕麦？',
      '女：先在杯底放三勺烤燕麦，再倒半杯酸奶，最后把芒果块铺在最上面。',
      '男：做完能马上吃吗，还是要放冰箱冷藏？',
      '女：冷藏二十五分钟让燕麦变软。端上桌前再加一茶匙蜂蜜。',
    ],
    questions: [
      {
        id: 'ls-g8a58-12-q1',
        packId: 'ls-g8a58-12',
        stageBand: 'g8a_5_8',
        taskType: 'number_time_trap',
        prompt: 'How many mangoes do they need for four cups?',
        options: ['One', 'Two', 'Three', 'Four'],
        answerIndex: 1,
        explanation: '男生猜 3 个，女生纠正 Two ripe mangoes are enough for four cups（2 个芒果做 4 杯）。',
        ruleHint: '数字纠错题：不要被提问人的猜测数字 Three 误导。',
        sourceTag: '西城八上 U8 食材数量纠错型',
      },
      {
        id: 'ls-g8a58-12-q2',
        packId: 'ls-g8a58-12',
        stageBand: 'g8a_5_8',
        taskType: 'number_time_trap',
        prompt: 'What goes into the bottom of the cup first?',
        options: [
          'Half a cup of yogurt',
          'Small mango cubes',
          'Three spoons of toasted oats',
          'One teaspoon of honey',
        ],
        answerIndex: 2,
        explanation: '装杯顺序：杯底先放三勺烤燕麦（toasted oats at the bottom first），再倒酸奶，顶部放芒果。',
        ruleHint: '流程题盯紧序数词与连接词 first / then / on top / before serving。',
        sourceTag: '西城八上 U8 步骤顺序型',
      },
      {
        id: 'ls-g8a58-12-q3',
        packId: 'ls-g8a58-12',
        stageBand: 'g8a_5_8',
        taskType: 'number_time_trap',
        prompt: 'How long should the cups stay in the fridge?',
        options: ['15 minutes', '20 minutes', '25 minutes', '35 minutes'],
        answerIndex: 2,
        explanation: '女生要求冷藏 twenty-five minutes（25 分钟）让燕麦吸汁变软。',
        ruleHint: '准确记下复合数字 twenty-five，勿听漏 five。',
        sourceTag: '西城八上时长细节型',
      },
      {
        id: 'ls-g8a58-12-q4',
        packId: 'ls-g8a58-12',
        stageBand: 'g8a_5_8',
        taskType: 'number_time_trap',
        prompt: 'When should they add the honey?',
        options: [
          'Before cutting the mangoes',
          'Mixed with the dry oats',
          'Right before putting them in the fridge',
          'Just before serving',
        ],
        answerIndex: 3,
        explanation: '最后一句说明 Just before serving, add one teaspoon of honey（上桌前再淋一茶匙蜂蜜）。',
        ruleHint: '最后一步收尾动作是食谱类听力的高频设问点。',
        sourceTag: '西城八上 U8 收尾步骤型',
      },
    ],
  },

  // -------------------- COMPREHENSIVE BLIND ASSESSMENT (2 PACKS · 8 QUESTIONS) --------------------
  {
    id: 'ls-comp-13',
    title: '绿创科技节布展协同',
    subtitle: '综合盲听 · 多重干扰、立场推断与行动决策',
    stageBand: 'comprehensive',
    taskType: 'long_dialogue',
    recommendedRate: 0.98,
    sourceTag: '北京初中英语听说综合长对话原型',
    dialogueTurns: [
      { speaker: 'M', text: 'Hannah, our solar water-filter booth opens in two hours, and the display board still is not dry.' },
      {
        speaker: 'F',
        text: 'Do not panic, Daniel. We can place it near the sunny window for twenty minutes while we test the pump.',
      },
      { speaker: 'M', text: 'Good idea! Wait—did Mr. Lin change our booth number from B12 to C08?' },
      {
        speaker: 'F',
        text: 'He sent a message ten minutes ago. B12 had no power outlet, so we moved to C08 right beside the main stage.',
      },
      { speaker: 'M', text: 'That is even better! More visitors will pass by. Should we hand out paper flyers?' },
      {
        speaker: 'F',
        text: 'Let us skip paper flyers to match our eco theme. Visitors can scan a wooden QR board to see how the filter works.',
      },
    ],
    transcriptEn: [
      'M: Hannah, our solar water-filter booth opens in two hours, and the display board still is not dry.',
      'F: Do not panic, Daniel. We can place it near the sunny window for twenty minutes while we test the pump.',
      'M: Good idea! Wait—did Mr. Lin change our booth number from B12 to C08?',
      'F: He sent a message ten minutes ago. B12 had no power outlet, so we moved to C08 right beside the main stage.',
      'M: That is even better! More visitors will pass by. Should we hand out paper flyers?',
      'F: Let us skip paper flyers to match our eco theme. Visitors can scan a wooden QR board to see how the filter works.',
    ],
    transcriptZh: [
      '男：汉娜，我们的太阳能净水器展位两小时后开放，展板还没干。',
      '女：别慌，丹尼尔。我们可以趁测试水泵的二十分钟把它放在向阳窗边晾干。',
      '男：好主意！等等——林老师把我们的展位号从 B12 改到 C08 了吗？',
      '女：他十分钟前发了消息。B12 没有电源插座，所以我们搬到了主舞台旁的 C08。',
      '男：那反而更好！经过的观众更多。我们要发纸质传单吗？',
      '女：为了契合环保主题，不发纸质传单了。观众扫一块木质二维码牌就能看到净水原理。',
    ],
    questions: [
      {
        id: 'ls-comp-13-q1',
        packId: 'ls-comp-13',
        stageBand: 'comprehensive',
        taskType: 'long_dialogue',
        prompt: 'What problem does Daniel mention at the beginning?',
        options: [
          'The water pump is broken.',
          'The display board is still wet.',
          'The solar panel is missing.',
          'The event starts ten minutes late.',
        ],
        answerIndex: 1,
        explanation: '开场丹尼尔提到 the display board still is not dry，同义替换为 still wet（还没干）。',
        ruleHint: '综合听力高频考法：否定反义替换（not dry = wet）。',
        sourceTag: '北京综合盲听同义替换型',
      },
      {
        id: 'ls-comp-13-q2',
        packId: 'ls-comp-13',
        stageBand: 'comprehensive',
        taskType: 'long_dialogue',
        prompt: 'Why did their team move to Booth C08?',
        options: [
          'B12 was too small for three people.',
          'B12 did not have a power outlet.',
          'C08 had a brighter window.',
          'Another team asked to trade booths.',
        ],
        answerIndex: 1,
        explanation: '汉娜说明原展位 B12 没有电源插座（had no power outlet），因此调整至 C08。',
        ruleHint: '位置变动题不仅记新编号，更要抓变更原因。',
        sourceTag: '北京综合盲听因果定位型',
      },
      {
        id: 'ls-comp-13-q3',
        packId: 'ls-comp-13',
        stageBand: 'comprehensive',
        taskType: 'long_dialogue',
        prompt: 'How does Daniel feel about moving to C08?',
        options: ['Worried', 'Annoyed', 'Pleased', 'Confused'],
        answerIndex: 2,
        explanation: '丹尼尔说 That is even better! More visitors will pass by，体现出开心满意（Pleased）的态度。',
        ruleHint: '态度推断题结合语气词 That is even better 推理情感选项。',
        sourceTag: '北京综合盲听情绪推断型',
      },
      {
        id: 'ls-comp-13-q4',
        packId: 'ls-comp-13',
        stageBand: 'comprehensive',
        taskType: 'long_dialogue',
        prompt: 'How will visitors learn about the filter at the booth?',
        options: [
          'By reading paper flyers',
          'By listening to a stage speech',
          'By scanning a wooden QR board',
          'By taking home a printed booklet',
        ],
        answerIndex: 2,
        explanation: '他们放弃纸质传单（skip paper flyers），改为扫描木质二维码展示牌（scan a wooden QR board）。',
        ruleHint: '动词 skip 表示“跳过/不用”，答案在后续替代方案中。',
        sourceTag: '北京综合盲听方案替代型',
      },
    ],
  },
  {
    id: 'ls-comp-14',
    title: '青少年天文台观星夜播报',
    subtitle: '综合盲听 · 高密度时间、装备禁令与分组人数播报',
    stageBand: 'comprehensive',
    taskType: 'monologue',
    recommendedRate: 0.98,
    sourceTag: '北京初中英语听说综合独白原型',
    dialogueTurns: [
      {
        speaker: 'N',
        text: 'Good evening, young astronomers! Thank you for joining Star Watch Night at North Ridge Observatory.',
      },
      {
        speaker: 'N',
        text: 'Our telescope viewing begins at seven forty-five and lasts until nine fifteen, so please finish dinner beforehand.',
      },
      {
        speaker: 'N',
        text: 'Remember to bring a warm jacket because the hilltop temperature drops quickly after sunset, and please keep white phone flashlights off so everyone’s eyes stay adjusted to the dark.',
      },
      {
        speaker: 'N',
        text: 'We have divided today’s thirty-six students into three groups of twelve, each guided by a university astronomy volunteer.',
      },
      {
        speaker: 'N',
        text: 'If clouds cover the sky, do not worry—we will switch smoothly to the indoor planetarium dome for a guided Mars journey.',
      },
    ],
    transcriptEn: [
      'N: Good evening, young astronomers! Thank you for joining Star Watch Night at North Ridge Observatory.',
      'N: Our telescope viewing begins at seven forty-five and lasts until nine fifteen, so please finish dinner beforehand.',
      'N: Remember to bring a warm jacket because the hilltop temperature drops quickly after sunset, and please keep white phone flashlights off so everyone’s eyes stay adjusted to the dark.',
      'N: We have divided today’s thirty-six students into three groups of twelve, each guided by a university astronomy volunteer.',
      'N: If clouds cover the sky, do not worry—we will switch smoothly to the indoor planetarium dome for a guided Mars journey.',
    ],
    transcriptZh: [
      '播音：各位小小天文学家晚上好！欢迎来到北岭天文台参加观星之夜。',
      '播音：望远镜观测从七点四十五开始，持续到九点十五，请提前吃好晚餐。',
      '播音：山顶日落后降温很快，请记得带保暖外套；并关闭手机白光手电，以免影响大家暗适应。',
      '播音：今天三十六位同学分为三组，每组十二人，由高校天文志愿者分别带队。',
      '播音：如果多云遮住夜空也别担心，我们将顺利转入室内天象厅球幕，体验火星导览之旅。',
    ],
    questions: [
      {
        id: 'ls-comp-14-q1',
        packId: 'ls-comp-14',
        stageBand: 'comprehensive',
        taskType: 'monologue',
        prompt: 'How long will the telescope viewing last?',
        options: ['1 hour', '1 hour 15 minutes', '1 hour 30 minutes', '2 hours'],
        answerIndex: 2,
        explanation: '从 7:45 到 9:15 共计 1 小时 30 分钟（1 hour 30 minutes）。',
        ruleHint: '跨整点时刻计算：7:45 → 8:45（1小时）→ 9:15（+30分钟）。',
        sourceTag: '北京综合盲听跨点计时型',
      },
      {
        id: 'ls-comp-14-q2',
        packId: 'ls-comp-14',
        stageBand: 'comprehensive',
        taskType: 'monologue',
        prompt: 'Why should students keep white phone flashlights off?',
        options: [
          'To save phone battery for photos',
          'To keep everyone’s eyes adjusted to the dark',
          'Because phones are not allowed on the hill',
          'Because flashlights attract insects',
        ],
        answerIndex: 1,
        explanation: '关闭白光手电的原因是让大家的眼睛保持暗环境适应（stay adjusted to the dark）。',
        ruleHint: '听清目的状语 so ... 即可精准锁定原因。',
        sourceTag: '北京综合盲听目的原因型',
      },
      {
        id: 'ls-comp-14-q3',
        packId: 'ls-comp-14',
        stageBand: 'comprehensive',
        taskType: 'monologue',
        prompt: 'How many students are in each group?',
        options: ['3', '12', '18', '36'],
        answerIndex: 1,
        explanation: '总人数 36 人，分成 3 组，每组 12 人（three groups of twelve）。',
        ruleHint: '警惕把总人数 36 或组数 3 错当成每组人数 12。',
        sourceTag: '北京综合盲听分组数字型',
      },
      {
        id: 'ls-comp-14-q4',
        packId: 'ls-comp-14',
        stageBand: 'comprehensive',
        taskType: 'monologue',
        prompt: 'What will happen if the sky becomes cloudy?',
        options: [
          'The event will be cancelled.',
          'Students will watch a Mars show in the indoor dome.',
          'The viewing will move to midnight.',
          'Everyone will build paper rockets.',
        ],
        answerIndex: 1,
        explanation: '多云时会转入室内天象厅球幕体验火星导览（indoor planetarium dome for a guided Mars journey）。',
        ruleHint: '综合独白结尾常设“突发天气/备用方案”考题。',
        sourceTag: '北京综合盲听备选预案型',
      },
    ],
  },
];

// ============================================================================
// 2. SPEAKING TASKS (4 TYPES x 7 TASKS = 28 ORIGINAL SPEAKING SCENARIOS)
// ============================================================================

export const SPEAKING_EXAM_TASKS: SpeakingExamTask[] = [
  // -------------------- TYPE 1: READ ALOUD (7 TASKS) --------------------
  {
    id: 'spk-ra-01',
    taskType: 'read_aloud',
    stageBand: 'g7a',
    title: '晨读节奏 · 校园社团日',
    subtitle: '听后朗读跟读 · 抓准连读与句尾降调',
    prompt: '先听标准示范音，再清晰、有节奏地跟读下面两句话：',
    promptAudioEn:
      'Every Friday afternoon, our science club meets in the garden lab. We build small solar fans and share our bright ideas together.',
    modelAnswerEn:
      'Every Friday afternoon, our science club meets in the garden lab. We build small solar fans and share our bright ideas together.',
    modelAnswerZh: '每周五下午，我们的科学社都在花园实验室集合。我们组装小型太阳能风扇，一起分享奇思妙想。',
    keywords: ['Friday', 'science', 'club', 'solar', 'ideas', 'together'],
    hintZh: '重点清晰读出 Friday、science club、solar fans 和 together，逗号处轻停顿半拍。',
    phoneticTip: 'science /ˈsaɪəns/；meets in 连读 /miːts ɪn/；ideas 重音在第二音节 /aɪˈdɪəz/。',
    silentChoices: [
      'Every Friday afternoon, our science club meets in the garden lab and builds solar fans together.',
      'Every Monday morning, our science club sleeps in the garden lab and breaks fans.',
      'Every Friday afternoon, our science club meeting in garden lab build solar.',
      'Friday science club always forgot where the garden lab was located.',
    ],
    silentAnswerIndex: 0,
    explanation: '标准朗读应保持时态一致（meets / builds）且完整准确传达社团时间、地点与活动内容。',
    sourceTag: '北京听说朗读基础韵律型',
  },
  {
    id: 'spk-ra-02',
    taskType: 'read_aloud',
    stageBand: 'g7a',
    title: '音节清晰 · 绿色骑行通勤',
    subtitle: '听后朗读跟读 · 练习辅音群与动词第三人称单数',
    prompt: '先听示范音，再流畅跟读关于绿色出行的短句：',
    promptAudioEn:
      'Riding a bicycle to school keeps my body strong and reduces air pollution. It only takes fifteen minutes along the tree-lined street.',
    modelAnswerEn:
      'Riding a bicycle to school keeps my body strong and reduces air pollution. It only takes fifteen minutes along the tree-lined street.',
    modelAnswerZh: '骑自行车上学既能强身健体，又能减少空气污染。沿着林荫道只需十五分钟。',
    keywords: ['bicycle', 'strong', 'reduces', 'pollution', 'fifteen', 'minutes'],
    hintZh: '清晰发出 keeps、reduces、takes 的词尾 -s/-es，注意 fifteen 重音在后半音节。',
    phoneticTip: 'reduces /rɪˈdjuːsɪz/；pollution /pəˈluːʃn/；fifteen /ˌfɪfˈtiːn/。',
    silentChoices: [
      'Riding a bicycle to school keeps me strong and cuts down air pollution in fifteen minutes.',
      'Ride bicycle school keep body weak and make more pollution fifty minutes.',
      'Driving a giant truck to school takes fifty hours along the street.',
      'A bicycle never moves along any tree-lined street in the morning.',
    ],
    silentAnswerIndex: 0,
    explanation: '准确朗读需注意动名词作主语（Riding a bicycle）配单数谓语（keeps / reduces）以及数字 fifteen。',
    sourceTag: '北京听说朗读词尾发音型',
  },
  {
    id: 'spk-ra-03',
    taskType: 'read_aloud',
    stageBand: 'g7b',
    title: '过去式尾音 · 博物馆探索',
    subtitle: '听后朗读跟读 · 精准分辨 -ed 三种读音',
    prompt: '听完示范后跟读，重点读准 visited、watched 和 learned 的词尾：',
    promptAudioEn:
      'Last Sunday, we visited the city museum, watched a clever robot arm, and learned how engineers protect clean rivers.',
    modelAnswerEn:
      'Last Sunday, we visited the city museum, watched a clever robot arm, and learned how engineers protect clean rivers.',
    modelAnswerZh: '上周日，我们参观了市博物馆，观看了灵巧的机械臂，还学到了工程师如何保护洁净河流。',
    keywords: ['Sunday', 'visited', 'museum', 'watched', 'robot', 'engineers', 'rivers'],
    hintZh: 'visited 尾音读 /ɪd/，watched 尾音清辅音读 /t/，learned 尾音浊辅音读 /d/。',
    phoneticTip: 'visited /ˈvɪzɪtɪd/；watched /wɒtʃt/；engineers /ˌendʒɪˈnɪəz/。',
    silentChoices: [
      'Last Sunday we visited the museum, watched a robot arm, and learned how engineers protect rivers.',
      'Next Sunday we visited museum and forget all clean rivers forever.',
      'Last Sunday we watching a robot arm and never learned anything.',
      'Engineers broke the museum robot arm last Wednesday night.',
    ],
    silentAnswerIndex: 0,
    explanation: '一般过去时并列谓语 visited / watched / learned 需保持过去式一致，尾音发音各有区别。',
    sourceTag: '北京听说朗读过去式尾音型',
  },
  {
    id: 'spk-ra-04',
    taskType: 'read_aloud',
    stageBand: 'g8a_1_4',
    title: '语调起伏 · 好友互助成长',
    subtitle: '听后朗读跟读 · 练习比较级重读与情感语调',
    prompt: '听清比较级词重音，带着温暖语气流畅跟读：',
    promptAudioEn:
      'A true friend is more patient when you feel nervous and always encourages you to try one more time.',
    modelAnswerEn:
      'A true friend is more patient when you feel nervous and always encourages you to try one more time.',
    modelAnswerZh: '真正的朋友在你紧张时会更有耐心，并总是鼓励你再试一次。',
    keywords: ['true', 'friend', 'patient', 'nervous', 'encourages', 'try'],
    hintZh: '重读 true、more patient、encourages 和 one more time，体现支持与温暖的语气。',
    phoneticTip: 'patient /ˈpeɪʃnt/；nervous /ˈnɜːvəs/；encourages /ɪnˈkʌrɪdʒɪz/。',
    silentChoices: [
      'A true friend stays more patient when you feel nervous and encourages you to try again.',
      'A true friend is angrier when you feel nervous and stops you from trying.',
      'True friends are patientest when you nervous and never encourage.',
      'A true friend always forgets your name when you try one more time.',
    ],
    silentAnswerIndex: 0,
    explanation: '多音节形容词 patient 的比较级是 more patient，且 encourages 第三人称单数发 /ɪz/。',
    sourceTag: '海淀八上朗读比较级语调型',
  },
  {
    id: 'spk-ra-05',
    taskType: 'read_aloud',
    stageBand: 'g8a_1_4',
    title: '意群断句 · 山谷晨雾远足',
    subtitle: '听后朗读跟读 · 长句自然意群切分',
    prompt: '按照意群停顿，自然朗读这段旅行日记：',
    promptAudioEn:
      'Although the mountain trail was steep and misty, the golden view at the top made every single step worthwhile.',
    modelAnswerEn:
      'Although the mountain trail was steep and misty, the golden view at the top made every single step worthwhile.',
    modelAnswerZh: '尽管山路陡峭且雾气缭绕，但山顶的金色风景让每一步都格外值得。',
    keywords: ['Although', 'mountain', 'trail', 'golden', 'view', 'worthwhile'],
    hintZh: '前半句 Although ... misty 尾音微升，逗号后主句平稳下降，突出 worthwhile。',
    phoneticTip: 'Although /ɔːlˈðəʊ/；steep /stiːp/；worthwhile /ˌwɜːθˈwaɪl/。',
    silentChoices: [
      'Although the mountain trail was steep and misty, the golden view at the top made every step worthwhile.',
      'Although the mountain trail was steep, but the view was boring and grey.',
      'Mountain trail although misty steep, golden view made step nothing.',
      'Because the trail was flat and dry, nobody climbed to the top.',
    ],
    silentAnswerIndex: 0,
    explanation: '英文中 Although 不能与 but 连用；朗读让步状语从句时，从句句末微扬能明显提升自然度。',
    sourceTag: '海淀八上朗读从句意群型',
  },
  {
    id: 'spk-ra-06',
    taskType: 'read_aloud',
    stageBand: 'g8a_5_8',
    title: '科技播报 · 太阳能校园',
    subtitle: '听后朗读跟读 · 清晰朗读复合词与将来时',
    prompt: '模拟校园科学播报员，清晰自信地朗读：',
    promptAudioEn:
      'In the near future, smart sensors will save clean water and help students turn empty rooftops into lively green gardens.',
    modelAnswerEn:
      'In the near future, smart sensors will save clean water and help students turn empty rooftops into lively green gardens.',
    modelAnswerZh: '在不久的将来，智能传感器将节约净水，帮助同学们把空屋顶变成生机勃勃的绿色花园。',
    keywords: ['future', 'sensors', 'save', 'water', 'rooftops', 'gardens'],
    hintZh: '注意 future、sensors、rooftops、lively 的清晰饱满发音，语速均匀不吞音。',
    phoneticTip: 'sensors /ˈsensəz/；rooftops /ˈruːftɒps/；lively /ˈlaɪvli/。',
    silentChoices: [
      'In the near future, smart sensors will save water and help students turn rooftops into green gardens.',
      'In the near future, smart sensors will wasting water and close all gardens.',
      'In past centuries, smart sensors never saved a drop of clean water.',
      'Students will turn lively green gardens into empty dusty rooftops.',
    ],
    silentAnswerIndex: 0,
    explanation: 'will 后接动词原形 save / help，搭配 turn A into B（把 A 变成 B），重读核心实词更有播报感。',
    sourceTag: '海淀八上 U7 朗读科技播报型',
  },
  {
    id: 'spk-ra-07',
    taskType: 'read_aloud',
    stageBand: 'g8a_5_8',
    title: '步骤表达 · 周末厨房小厨',
    subtitle: '听后朗读跟读 · 祈使句轻快停顿与顺序词重读',
    prompt: '带着轻快的讲解节奏跟读这段水果酸奶杯小指南：',
    promptAudioEn:
      'First, wash the fresh strawberries carefully. Next, mix them with cold yogurt, and finally add a spoon of crunchy oats on top.',
    modelAnswerEn:
      'First, wash the fresh strawberries carefully. Next, mix them with cold yogurt, and finally add a spoon of crunchy oats on top.',
    modelAnswerZh: '首先仔细洗净新鲜草莓，接着拌入冰酸奶，最后在表面撒上一勺脆燕麦。',
    keywords: ['First', 'strawberries', 'Next', 'yogurt', 'finally', 'oats'],
    hintZh: '把 First / Next / finally 三个步骤信号词读得清脆突出，中间留出自然停顿。',
    phoneticTip: 'strawberries /ˈstrɔːbəriz/；yogurt /ˈjɒɡət/；crunchy /ˈkrʌntʃi/。',
    silentChoices: [
      'First wash the strawberries carefully, next mix them with cold yogurt, and finally add crunchy oats.',
      'First burning the strawberries, next forget yogurt, and never add oats.',
      'First washed strawberries, next mixing yogurt, finally added a spoon.',
      'Pour hot soup over fresh strawberries and boil them for three hours.',
    ],
    silentAnswerIndex: 0,
    explanation: '步骤说明类句子均使用动词原形开头的祈使句（wash / mix / add），顺序词重读可大幅提升口语清晰度。',
    sourceTag: '西城八上 U8 朗读步骤祈使型',
  },

  // -------------------- TYPE 2: LISTEN & ANSWER (7 TASKS) --------------------
  {
    id: 'spk-la-01',
    taskType: 'listen_answer',
    stageBand: 'g7a',
    title: '听后快答 · 周六去哪儿',
    subtitle: '听对话并开口回答地点提问',
    prompt: '先听两人的简短对话，再用英文完整回答：Where are they going this Saturday?',
    promptAudioEn:
      'Boy: Shall we go to the zoo this Saturday? Girl: It might be too crowded. Let us visit the planetarium instead. Question: Where are they going this Saturday?',
    dialogueTurns: [
      { speaker: 'M', text: 'Shall we go to the zoo this Saturday?' },
      { speaker: 'F', text: 'It might be too crowded. Let us visit the planetarium instead.' },
      { speaker: 'N', text: 'Question: Where are they going this Saturday?' },
    ],
    modelAnswerEn: 'They are going to the planetarium this Saturday.',
    modelAnswerZh: '他们这周六要去天文馆。',
    keywords: ['planetarium', 'Saturday', 'going'],
    hintZh: '回答要点：不要说 zoo，说出最终去的地点 planetarium，尽量用完整句 They are going to ...。',
    phoneticTip: 'planetarium /ˌplænɪˈteəriəm/，重音在 -te- 音节。',
    silentChoices: [
      'They are going to the planetarium this Saturday.',
      'They are going to the crowded zoo this Saturday.',
      'They are staying at school all weekend.',
      'They went to the library last Friday.',
    ],
    silentAnswerIndex: 0,
    explanation: '女生觉得动物园太挤，提议改去天文馆（visit the planetarium instead），所以完整回答应指向 planetarium。',
    sourceTag: '北京听说听后快答地点转折型',
  },
  {
    id: 'spk-la-02',
    taskType: 'listen_answer',
    stageBand: 'g7a',
    title: '听后快答 · 借书归还时间',
    subtitle: '听清时间信号并准确开口作答',
    prompt: '听完对话后用英文回答：When will Amy return the storybook?',
    promptAudioEn:
      'Boy: Amy, can I borrow your space storybook tomorrow? Girl: Sure, I will finish reading it tonight and return it to you on Thursday morning. Question: When will Amy return the storybook?',
    dialogueTurns: [
      { speaker: 'M', text: 'Amy, can I borrow your space storybook tomorrow?' },
      {
        speaker: 'F',
        text: 'Sure, I will finish reading it tonight and return it to you on Thursday morning.',
      },
      { speaker: 'N', text: 'Question: When will Amy return the storybook?' },
    ],
    modelAnswerEn: 'She will return the storybook on Thursday morning.',
    modelAnswerZh: '她将在周四上午归还故事书。',
    keywords: ['Thursday', 'morning', 'return'],
    hintZh: '回答要点：具体某一天上午用介词 on（on Thursday morning），别和 tonight 混淆。',
    phoneticTip: 'Thursday /ˈθɜːzdeɪ/，咬舌轻吐 /θ/ 音。',
    silentChoices: [
      'She will return the storybook on Thursday morning.',
      'She will return the storybook tonight at nine.',
      'She will keep the storybook for a whole year.',
      'She already returned it last Tuesday.',
    ],
    silentAnswerIndex: 0,
    explanation: 'tonight 是读完的时间，归还时间明确为 on Thursday morning。',
    sourceTag: '北京听说听后快答时间精准型',
  },
  {
    id: 'spk-la-03',
    taskType: 'listen_answer',
    stageBand: 'g7b',
    title: '听后快答 · 为何迟到五分钟',
    subtitle: '听清原因并用 Because 完整口头回复',
    prompt: '听对话并回答原因：Why was Kevin five minutes late for band practice?',
    promptAudioEn:
      'Girl: Kevin, you are usually early. Why were you five minutes late today? Boy: Sorry! My bike chain fell off near the park corner, so I had to fix it first. Question: Why was Kevin five minutes late?',
    dialogueTurns: [
      { speaker: 'F', text: 'Kevin, you are usually early. Why were you five minutes late today?' },
      {
        speaker: 'M',
        text: 'Sorry! My bike chain fell off near the park corner, so I had to fix it first.',
      },
      { speaker: 'N', text: 'Question: Why was Kevin five minutes late?' },
    ],
    modelAnswerEn: 'Because his bike chain fell off and he had to fix it.',
    modelAnswerZh: '因为他的自行车掉链子了，他得先修好。',
    keywords: ['because', 'bike', 'chain', 'fix'],
    hintZh: '回答 Why 提问时直接用 Because 开头，并把人称 I/my 转换为 he/his。',
    phoneticTip: 'chain /tʃeɪn/；fell off 连读 /fel ɒf/。',
    silentChoices: [
      'Because his bike chain fell off and he had to fix it.',
      'Because he forgot his music sheets at home.',
      'Because he missed the morning subway train.',
      'Because he overslept after watching cartoons.',
    ],
    silentAnswerIndex: 0,
    explanation: '听后回答 Why 题型要注意人称转换（my bike → his bike）并准确转述掉链子修车的原因。',
    sourceTag: '北京听说听后快答人称转换原因型',
  },
  {
    id: 'spk-la-04',
    taskType: 'listen_answer',
    stageBand: 'g7b',
    title: '听后快答 · 锻炼频率统计',
    subtitle: '听清频率词并精准口答 How often',
    prompt: '听完对话后回答：How often does Lily practice swimming?',
    promptAudioEn:
      'Boy: You swim so fast, Lily! Do you train every day? Girl: Not every day. I practice three times a week, on Monday, Wednesday, and Saturday. Question: How often does Lily practice swimming?',
    dialogueTurns: [
      { speaker: 'M', text: 'You swim so fast, Lily! Do you train every day?' },
      {
        speaker: 'F',
        text: 'Not every day. I practice three times a week, on Monday, Wednesday, and Saturday.',
      },
      { speaker: 'N', text: 'Question: How often does Lily practice swimming?' },
    ],
    modelAnswerEn: 'She practices swimming three times a week.',
    modelAnswerZh: '她每周练习三次游泳。',
    keywords: ['three', 'times', 'week', 'swimming'],
    hintZh: '注意三单形式 She practices，核心频率词 three times a week 咬字清晰。',
    phoneticTip: 'practices /ˈpræktɪsɪz/；three /θriː/。',
    silentChoices: [
      'She practices swimming three times a week.',
      'She trains in the pool every single day.',
      'She only swims once a month on Sunday.',
      'She stopped swimming two weeks ago.',
    ],
    silentAnswerIndex: 0,
    explanation: '莉莉先否定 every day，再明确说明频率是 three times a week。',
    sourceTag: '北京听说听后快答频率型',
  },
  {
    id: 'spk-la-05',
    taskType: 'listen_answer',
    stageBand: 'g8a_1_4',
    title: '听后快答 · 选定演出曲目',
    subtitle: '听清比较理由并口头回答决定',
    prompt: '听对话并回答：Which song did they decide to play for the music festival?',
    promptAudioEn:
      'Girl: The rock song is louder, but the folk melody sounds warmer and fits our flute and guitar much better. Boy: You are right. Let us perform the folk melody! Question: Which song did they decide to play?',
    dialogueTurns: [
      {
        speaker: 'F',
        text: 'The rock song is louder, but the folk melody sounds warmer and fits our flute and guitar much better.',
      },
      { speaker: 'M', text: 'You are right. Let us perform the folk melody!' },
      { speaker: 'N', text: 'Question: Which song did they decide to play?' },
    ],
    modelAnswerEn: 'They decided to play the folk melody.',
    modelAnswerZh: '他们决定演奏民谣旋律。',
    keywords: ['folk', 'melody', 'decided', 'play'],
    hintZh: '回答要点：使用过去式 They decided to play，突出核心名词 the folk melody。',
    phoneticTip: 'folk /fəʊk/（l 不发音）；melody /ˈmelədi/。',
    silentChoices: [
      'They decided to play the folk melody.',
      'They decided to play the loud rock song.',
      'They decided to cancel the guitar performance.',
      'They decided to play a drum solo instead.',
    ],
    silentAnswerIndex: 0,
    explanation: '比较摇滚和民谣后，两人最终一致决定演奏民谣旋律（the folk melody）。',
    sourceTag: '海淀八上听后快答优选决策型',
  },
  {
    id: 'spk-la-06',
    taskType: 'listen_answer',
    stageBand: 'g8a_5_8',
    title: '听后快答 · 假期志愿计划',
    subtitle: '听清将来时打算并准确转述',
    prompt: '听对话并回答：What is Ben going to do during the winter break?',
    promptAudioEn:
      'Girl: Are you going to travel abroad this winter break, Ben? Boy: Not this year. I am going to volunteer at the community library and help younger kids read picture books. Question: What is Ben going to do during the winter break?',
    dialogueTurns: [
      { speaker: 'F', text: 'Are you going to travel abroad this winter break, Ben?' },
      {
        speaker: 'M',
        text: 'Not this year. I am going to volunteer at the community library and help younger kids read picture books.',
      },
      { speaker: 'N', text: 'Question: What is Ben going to do during the winter break?' },
    ],
    modelAnswerEn:
      'He is going to volunteer at the community library and help younger kids read.',
    modelAnswerZh: '他打算去社区图书馆做志愿者，帮低年级小朋友读绘本。',
    keywords: ['volunteer', 'community', 'library', 'kids', 'read'],
    hintZh: '用 He is going to 接原形动词 volunteer，点出 community library 与 help kids read。',
    phoneticTip: 'volunteer /ˌvɒlənˈtɪə/；community /kəˈmjuːnəti/。',
    silentChoices: [
      'He is going to volunteer at the community library and help younger kids read.',
      'He is going to fly abroad for a ski holiday.',
      'He is going to work at a fast-food shop.',
      'He plans to stay home and play chess all winter.',
    ],
    silentAnswerIndex: 0,
    explanation: '本否定了出国旅行，明确打算在社区图书馆当志愿者陪伴低龄儿童阅读。',
    sourceTag: '海淀八上 U6 听后快答计划型',
  },
  {
    id: 'spk-la-07',
    taskType: 'listen_answer',
    stageBand: 'g8a_5_8',
    title: '听后快答 · 环保建议采纳',
    subtitle: '听清建议细节并简洁清晰作答',
    prompt: '听对话并回答：What does Grace suggest doing with old textbooks?',
    promptAudioEn:
      'Boy: I have piles of old textbooks from seventh grade. Should I throw them away? Girl: Do not throw them away! Why not donate the clean ones to our school book-sharing shelf? Question: What does Grace suggest doing with the old textbooks?',
    dialogueTurns: [
      { speaker: 'M', text: 'I have piles of old textbooks from seventh grade. Should I throw them away?' },
      {
        speaker: 'F',
        text: 'Do not throw them away! Why not donate the clean ones to our school book-sharing shelf?',
      },
      { speaker: 'N', text: 'Question: What does Grace suggest doing with the old textbooks?' },
    ],
    modelAnswerEn: 'She suggests donating the clean textbooks to the school book-sharing shelf.',
    modelAnswerZh: '她建议把干净的旧课本捐赠给学校的共享书架。',
    keywords: ['donate', 'clean', 'school', 'shelf', 'book'],
    hintZh: '可用 She suggests donating ... 或 She advises him to donate ... 清晰表达建议。',
    phoneticTip: 'donate /dəʊˈneɪt/；shelf /ʃelf/。',
    silentChoices: [
      'She suggests donating the clean textbooks to the school book-sharing shelf.',
      'She suggests throwing all seventh-grade books into the bin.',
      'She suggests selling the old textbooks online for high prices.',
      'She suggests locking the textbooks in a dark box forever.',
    ],
    silentAnswerIndex: 0,
    explanation: 'Why not donate ... 是典型建议句型，重点传达捐赠给校园共享书架（school book-sharing shelf）。',
    sourceTag: '北京听说听后快答建议转述型',
  },

  // -------------------- TYPE 3: RETELL WITH MIND-MAP (7 TASKS) --------------------
  {
    id: 'spk-rt-01',
    taskType: 'retell',
    stageBand: 'g7a',
    title: '要点转述 · 校园旧书义卖',
    subtitle: '听后根据 4 个思维导图节点串联复述',
    prompt: '听完短文后，结合 4 个提示节点，用 3–4 句连贯英文转述关键信息：',
    promptAudioEn:
      'Last Friday afternoon, Class Two held a secondhand book fair on the school playground. Students brought storybooks and comic books from home and sold each book for five yuan. They raised six hundred yuan in two hours and used the money to buy new sports balls for a village primary school. Everyone felt proud to help others while giving old books a second life.',
    mindMapNodes: ['Last Friday · Playground', 'Storybooks · 5 yuan', 'Raised 600 yuan', 'Buy sports balls · Proud'],
    modelAnswerEn:
      'Last Friday afternoon, Class Two held a secondhand book fair on the playground. Students sold storybooks for five yuan each and raised six hundred yuan. They used the money to buy sports balls for a village school, and everyone felt proud.',
    modelAnswerZh:
      '上周五下午，二班在操场举办了二手书义卖。同学们每本五元卖出了故事书，筹集了六百元。他们用这笔钱为乡村小学买了体育用球，每个人都感到很自豪。',
    keywords: ['Friday', 'book', 'five', 'hundred', 'sports', 'proud'],
    hintZh: '依次串联 4 个节点：时间地点 → 物品价格 → 筹款金额 → 用途与感受，保持一般过去时。',
    phoneticTip: 'secondhand /ˌsekəndˈhænd/；raised /reɪzd/。',
    silentChoices: [
      'Last Friday Class Two held a playground book fair, sold books for 5 yuan each, raised 600 yuan to buy sports balls for a village school, and felt proud.',
      'Last Monday Class Two bought expensive toys on the playground and spent 600 yuan on snacks for themselves.',
      'Next Friday Class Two will cancel the book fair because nobody brought storybooks.',
      'Last Friday Class Two threw away old comic books and got 5 yuan from the school library.',
    ],
    silentAnswerIndex: 0,
    explanation: '优质转述须完整覆盖时间、活动、关键数字（5元/600元）与最终用途和感受，且时态统一用过去时。',
    sourceTag: '北京听说听后转述公益活动型',
  },
  {
    id: 'spk-rt-02',
    taskType: 'retell',
    stageBand: 'g7b',
    title: '要点转述 · 雨天护送同学',
    subtitle: '按时间顺序串联事件与收获',
    prompt: '听短文后根据 4 个导图节点，用连贯英文复述故事：',
    promptAudioEn:
      'Yesterday after school, dark clouds suddenly brought heavy rain. Lucas saw his neighbor Tom waiting without an umbrella at the school gate. Lucas shared his large blue umbrella and walked Tom safely home along Elm Road. Although Lucas’s shoes got a little wet, he felt warm inside because kindness makes rainy days brighter.',
    mindMapNodes: ['Yesterday · Heavy rain', 'Tom · No umbrella', 'Shared blue umbrella', 'Wet shoes · Warm heart'],
    modelAnswerEn:
      'Yesterday after school, it rained heavily. Lucas saw his neighbor Tom waiting without an umbrella at the gate. He shared his blue umbrella and walked Tom home safely. Even though Lucas’s shoes got wet, he felt warm inside.',
    modelAnswerZh:
      '昨天放学后下起大雨。卢卡斯看到邻居汤姆没带伞在校门口等候。他分享了自己的蓝色大雨伞，安全送汤姆回家。尽管鞋子湿了，他心里却很温暖。',
    keywords: ['rain', 'umbrella', 'shared', 'walked', 'home', 'warm'],
    hintZh: '用 Yesterday 开头，串起“下雨 → 没伞 → 共享蓝伞送回家 → 鞋子微湿但内心温暖”。',
    phoneticTip: 'umbrella /ʌmˈbrelə/；although /ɔːlˈðəʊ/。',
    silentChoices: [
      'Yesterday in heavy rain, Lucas saw Tom without an umbrella, shared his blue umbrella to walk him home, and felt warm despite wet shoes.',
      'Yesterday on a sunny day, Lucas borrowed Tom’s blue umbrella and forgot to walk home.',
      'Yesterday Lucas took a taxi alone because he did not want his new shoes to get wet.',
      'Tomorrow Lucas will buy a yellow umbrella for Tom at Elm Road.',
    ],
    silentAnswerIndex: 0,
    explanation: '准确涵盖背景天气、助人动作（shared / walked home）与结尾感悟（felt warm），即为高分转述。',
    sourceTag: '北京听说听后转述叙事感悟型',
  },
  {
    id: 'spk-rt-03',
    taskType: 'retell',
    stageBand: 'g8a_1_4',
    title: '要点转述 · 每日 20 分钟健步计划',
    subtitle: '转述人物习惯转变与变化对比',
    prompt: '听完短文后按 4 个节点复述马可的习惯改变：',
    promptAudioEn:
      'Six months ago, Marco spent too much time indoors playing video games and often felt tired in class. His PE teacher advised him to try a twenty-minute brisk walk after dinner every day. At first it was hard to stick to, yet Marco invited his dad to walk with him and track steps together. Now Marco sleeps much better and feels full of energy every morning.',
    mindMapNodes: ['6 months ago · Tired', 'Teacher · 20-min walk', 'Walked with dad', 'Better sleep · Energetic'],
    modelAnswerEn:
      'Six months ago, Marco often felt tired because he stayed indoors too much. His PE teacher advised him to take a twenty-minute walk after dinner. Marco walked with his dad every evening, and now he sleeps better and feels energetic.',
    modelAnswerZh:
      '六个月前，马可因为总待在室内常感到疲倦。体育老师建议他晚饭后每天快走二十分钟。马可拉上爸爸一起散步打卡，现在他睡眠更好、精力充沛。',
    keywords: ['tired', 'teacher', 'twenty', 'walk', 'dad', 'sleep', 'energy'],
    hintZh: '注意时态切换：前半段过去情况用过去时，最后现在的变化切回一般现在时（sleeps / feels）。',
    phoneticTip: 'brisk /brɪsk/；energetic /ˌenəˈdʒetɪk/。',
    silentChoices: [
      'Six months ago Marco felt tired indoors; his PE teacher suggested a 20-minute evening walk, he walked with his dad, and now he sleeps better with more energy.',
      'Six months ago Marco ran a marathon alone and stopped talking to his PE teacher.',
      'Marco’s dad asked him to play video games for twenty minutes after dinner to fall asleep.',
      'Now Marco feels more tired than before because walking after dinner takes three hours.',
    ],
    silentAnswerIndex: 0,
    explanation: '习惯类转述的关键是“过去问题 → 改进方法 → 坚持方式 → 现在收获”四步闭环与今昔时态切换。',
    sourceTag: '海淀八上 U2 听后转述健康习惯型',
  },
  {
    id: 'spk-rt-04',
    taskType: 'retell',
    stageBand: 'g8a_1_4',
    title: '要点转述 · 社区音乐角志愿演出',
    subtitle: '抓住人物特长分工与现场反馈',
    prompt: '听完独白后结合 4 个导图节点复述社区演出经历：',
    promptAudioEn:
      'On Sunday morning, three eighth-grade students visited Sunrise Community Center to play live music for elderly neighbors. Mia played the violin, Leo played the guitar, and Sophie sang classic folk songs. Over forty seniors clapped along and smiled warmly during the forty-minute show. The students promised to come back next month with even more cheerful songs.',
    mindMapNodes: ['Sunday · Community Center', 'Violin · Guitar · Singing', '40+ seniors smiled', 'Return next month'],
    modelAnswerEn:
      'On Sunday morning, three students played live music at Sunrise Community Center. Mia played the violin, Leo played the guitar, and Sophie sang folk songs. More than forty seniors enjoyed the show, and the students promised to return next month.',
    modelAnswerZh:
      '周日上午，三名初二学生在旭日社区中心为老人们现场演奏。米娅拉小提琴，利奥弹吉他，索菲唱民谣。四十多位老人开心鼓掌，同学们约定下个月再来。',
    keywords: ['Sunday', 'community', 'violin', 'guitar', 'seniors', 'month'],
    hintZh: '把三位同学的乐器/演唱分工清晰列出，并保留人数 forty seniors 与结尾约定 next month。',
    phoneticTip: 'seniors /ˈsiːniəz/；promised /ˈprɒmɪst/。',
    silentChoices: [
      'On Sunday three students played violin, guitar, and folk songs at Sunrise Community Center; over 40 seniors enjoyed it and they promised to return next month.',
      'On Sunday three seniors taught students how to build guitars at the school gym.',
      'Only four neighbors came to the community center, so the students left after five minutes.',
      'The students decided never to play folk songs again because everyone preferred quiet reading.',
    ],
    silentAnswerIndex: 0,
    explanation: '完整覆盖时间地点、乐器分工、观众反响与后续约定，信息零遗漏。',
    sourceTag: '海淀八上听后转述社区志愿型',
  },
  {
    id: 'spk-rt-05',
    taskType: 'retell',
    stageBand: 'g8a_5_8',
    title: '要点转述 · 班级纸桥承重挑战',
    subtitle: '复述实验问题、改进方案与团队成果',
    prompt: '听短文后根据 4 个导图节点复述纸桥科学小实验：',
    promptAudioEn:
      'In science class, Emma’s team had to build a bridge using only paper and tape. Their first flat bridge bent quickly under two textbooks. Instead of giving up, Emma folded the paper into triangle shapes to make the bridge much stronger. In the final round, their triangle bridge held eight heavy books and won the Best Design prize.',
    mindMapNodes: ['Paper & tape bridge', 'Flat bridge bent', 'Folded into triangles', 'Held 8 books · Prize'],
    modelAnswerEn:
      'In science class, Emma’s team built a bridge with paper and tape. Their first flat bridge bent under two books, so Emma folded the paper into triangles to make it stronger. Finally, it held eight heavy books and won Best Design.',
    modelAnswerZh:
      '科学课上，艾玛小组只用纸和胶带造桥。第一座平板桥放两本书就弯了，于是艾玛把纸折成三角形增强承重。最终纸桥撑住了八本厚书并赢得最佳设计奖。',
    keywords: ['paper', 'bridge', 'triangles', 'stronger', 'eight', 'prize'],
    hintZh: '抓住对比转折：first flat bridge（2本压弯）→ folded into triangles → held eight books。',
    phoneticTip: 'triangle /ˈtraɪæŋɡl/；held /held/（hold 的过去式）。',
    silentChoices: [
      'Emma’s team made a paper-and-tape bridge; after a flat version bent under 2 books, folding triangles made it hold 8 heavy books and win Best Design.',
      'Emma’s team used iron bars and wood glue to hold two notebooks in art class.',
      'Their first flat paper bridge held eighty books without bending at all.',
      'Emma gave up after the paper tore and switched to drawing a bridge on the board.',
    ],
    silentAnswerIndex: 0,
    explanation: '工程探索类转述的灵魂在于“失败原因 → 科学改进（triangles）→ 量化结果（8 books）”。',
    sourceTag: '海淀八上听后转述科学探究型',
  },
  {
    id: 'spk-rt-06',
    taskType: 'retell',
    stageBand: 'g8a_5_8',
    title: '要点转述 · 校园雨水花园改造',
    subtitle: '复述校园环保改造步骤与生态效益',
    prompt: '听完介绍后依据 4 个导图节点复述雨水花园项目：',
    promptAudioEn:
      'Last spring, our eco club turned a muddy corner behind the gym into a rain garden. First, students dug a shallow basin and filled it with small stones to collect rainwater. Next, they planted native grasses and purple iris flowers that drink up extra water naturally. Today, the corner stays clean after storms and attracts colorful butterflies every week.',
    mindMapNodes: ['Muddy gym corner', 'Shallow basin & stones', 'Native grass & iris', 'Clean · Butterflies'],
    modelAnswerEn:
      'Last spring, the eco club turned a muddy corner behind the gym into a rain garden. They dug a shallow basin with stones to collect rainwater and planted native grasses and flowers. Now the area stays clean after storms and attracts butterflies.',
    modelAnswerZh:
      '去年春天，环保社把体育馆后的泥泞角落改造成雨水花园。同学们挖浅洼铺石子蓄水，并种下本土草和鸢尾花。如今雨后地面整洁，还每周吸引蝴蝶。',
    keywords: ['rain', 'garden', 'stones', 'planted', 'clean', 'butterflies'],
    hintZh: '用 First / Next / Today 串联改造前后对比，关键词 rain garden、stones、planted、butterflies。',
    phoneticTip: 'shallow /ˈʃæləʊ/；butterflies /ˈbʌtəflaɪz/。',
    silentChoices: [
      'Last spring the eco club built a rain garden behind the gym with stones and native plants; now it stays clean after storms and attracts butterflies.',
      'Last winter the eco club covered the gym roof with concrete so no butterflies could land.',
      'Students removed all flowers behind the gym to build a noisy parking lot.',
      'The muddy corner flooded worse after storms because they forgot to plant anything.',
    ],
    silentAnswerIndex: 0,
    explanation: '环保类转述重点突出改造措施（stones + native plants）和生态成效（clean + butterflies）。',
    sourceTag: '北京听说听后转述环保项目型',
  },
  {
    id: 'spk-rt-07',
    taskType: 'retell',
    stageBand: 'g8a_5_8',
    title: '要点转述 · 英语播客小组诞生',
    subtitle: '复述兴趣落地、分工协作与成长收获',
    prompt: '听完短文后按 4 个导图节点复述播客小组的故事：',
    promptAudioEn:
      'To practice spoken English in a fun way, four classmates started a five-minute weekly school podcast called Campus Voice. Every Tuesday, two members interview teachers or students about hobbies, while the other two edit clear background music. After ten episodes, over three hundred listeners follow their channel. The team says speaking into a microphone made them braver and clearer communicators.',
    mindMapNodes: ['4 classmates · Podcast', 'Interview & edit weekly', '10 episodes · 300+ fans', 'Braver & clearer'],
    modelAnswerEn:
      'Four classmates started a weekly English podcast called Campus Voice to practice speaking. Every Tuesday they interview guests and edit music. After ten episodes, over three hundred listeners follow them, and the team became braver and clearer speakers.',
    modelAnswerZh:
      '四位同学创办了每周五分钟的英文播客《校园之声》来练口语。每周二两人采访、两人配乐剪辑。十期之后已有三百多位听众，大家变得更勇敢、表达更清晰。',
    keywords: ['podcast', 'weekly', 'interview', 'episodes', 'braver', 'clearer'],
    hintZh: '串联目的（practice speaking）→ 分工（interview / edit）→ 成果（300+ listeners）→ 成长（braver / clearer）。',
    phoneticTip: 'podcast /ˈpɒdkɑːst/；episodes /ˈepɪsəʊdz/。',
    silentChoices: [
      'Four classmates launched a weekly English podcast, interviewing guests and editing music; after 10 episodes they gained 300+ listeners and grew braver and clearer.',
      'Four teachers stopped students from recording English interviews on Tuesday.',
      'Only three listeners followed their podcast after one hundred episodes.',
      'The team quit after one week because editing music took too little time.',
    ],
    silentAnswerIndex: 0,
    explanation: '完整涵盖人数、节目名/形式、量化数据（10期/300+听众）与能力提升，逻辑流畅。',
    sourceTag: '北京听说听后转述成长收获型',
  },

  // -------------------- TYPE 4: INTERNATIONAL SITUATIONAL INTERVIEW (7 TASKS) --------------------
  {
    id: 'spk-iv-01',
    taskType: 'interview',
    stageBand: 'g7a',
    title: '情景口述 · 我最喜欢的校园社团',
    subtitle: '校园主题 · 观点 + 理由 + 具体事例',
    prompt: '国际交流伙伴问你：Which school club do you enjoy most, and what have you learned from it?',
    promptAudioEn:
      'Which school club do you enjoy most, and what have you learned from it?',
    modelAnswerEn:
      'I enjoy the robotics and coding club most because it turns creative ideas into real projects. Last month, my partner and I built a small line-following car, which taught me patience and teamwork.',
    modelAnswerZh:
      '我最喜欢机器人编程社，因为它能把创意变成真实作品。上个月我和搭档做了一辆循迹小车，让我学会了耐心和团队合作。',
    keywords: ['club', 'because', 'creative', 'teamwork', 'learned'],
    hintZh: '套用三步法：① 说出社团名（I enjoy ... most）② 给理由（because ...）③ 举一个小成果或收获（teamwork / patience）。',
    phoneticTip: 'creative /kriˈeɪtɪv/；teamwork /ˈtiːmwɜːk/。',
    silentChoices: [
      'I enjoy the robotics club most because it turns ideas into real projects and taught me teamwork.',
      'I do not know any club and I never talk to classmates at school.',
      'School clubs are only for sleeping after lunch on rainy Mondays.',
      'Yes, I like blue apples more than playing football in winter.',
    ],
    silentAnswerIndex: 0,
    explanation: '高分情景应答须正面回应两个小问（最喜欢什么社团 + 学到了什么），有具体理由与收获。',
    sourceTag: '国际中学口述校园话题原型',
  },
  {
    id: 'spk-iv-02',
    taskType: 'interview',
    stageBand: 'g7b',
    title: '情景口述 · 难忘的一次旅行',
    subtitle: '旅行主题 · 地点 + 见闻 + 独特收获',
    prompt: '请用 2–3 句英文回答：Could you share a memorable trip you took and explain why it stayed in your mind?',
    promptAudioEn:
      'Could you share a memorable trip you took and explain why it stayed in your mind?',
    modelAnswerEn:
      'My most memorable trip was hiking in a misty mountain valley with my family last autumn. Seeing the sunrise above the clouds taught me that patience always leads to beautiful views.',
    modelAnswerZh:
      '我最难忘的旅行是去年秋天和家人在薄雾山谷徒步。看到云海日出让我明白，坚持与耐心总能迎来最美的风景。',
    keywords: ['trip', 'family', 'mountain', 'sunrise', 'taught', 'memorable'],
    hintZh: '回答要点：交代时间地点人物 + 一个画面细节（sunrise / museum / coast）+ 个人感悟。',
    phoneticTip: 'memorable /ˈmemərəbl/；autumn /ˈɔːtəm/。',
    silentChoices: [
      'My most memorable trip was hiking in a mountain valley with my family, where the sunrise taught me patience.',
      'I forgot all trips and have nothing to say about traveling.',
      'A trip means sitting at my desk copying numbers for ten minutes.',
      'Yes, the train ticket costs five yuan on Wednesdays.',
    ],
    silentAnswerIndex: 0,
    explanation: '包含具体旅行事件、感官画面与个人反思，切合情景问答评分标准。',
    sourceTag: '国际中学口述旅行经历原型',
  },
  {
    id: 'spk-iv-03',
    taskType: 'interview',
    stageBand: 'g8a_1_4',
    title: '情景口述 · 青少年的日常环保行动',
    subtitle: '环保主题 · 2 条可执行行动 + 环保价值',
    prompt: '请用英文阐述你的观点：What small daily habits can teenagers adopt to protect our planet?',
    promptAudioEn:
      'What small daily habits can teenagers adopt to protect our planet?',
    modelAnswerEn:
      'Teenagers can bring reusable water bottles, sort waste carefully, and walk or ride bikes for short trips. When millions of students practice these small habits every day, we save huge amounts of energy and plastic.',
    modelAnswerZh:
      '青少年可以自带可重复使用的水杯、认真做好垃圾分类，短途出行步行或骑车。当千千万万同学坚持这些小习惯，就能节约大量能源、减少塑料污染。',
    keywords: ['reusable', 'bottles', 'waste', 'bikes', 'save', 'energy'],
    hintZh: '用 2–3 个具体动词短语举例（bring reusable bottles / sort waste / ride bikes），最后升华集体力量。',
    phoneticTip: 'reusable /ˌriːˈjuːzəbl/；plastic /ˈplæstɪk/。',
    silentChoices: [
      'We can carry reusable bottles, sort waste, and bike for short trips to save energy and reduce plastic.',
      'Teenagers should use twenty plastic cups every morning and leave all lights on.',
      'Only astronauts in space can protect Earth’s environment.',
      'I prefer eating strawberries with cold yogurt after dinner.',
    ],
    silentAnswerIndex: 0,
    explanation: '环保类口述讲究行动具体、动词地道（carry reusable bottles / sort waste）且有意义总结。',
    sourceTag: '国际中学口述环保行动原型',
  },
  {
    id: 'spk-iv-04',
    taskType: 'interview',
    stageBand: 'g8a_5_8',
    title: '情景口述 · 科技与 AI 如何助力学习',
    subtitle: '科技主题 · 理性看待利弊 + 主动思考原则',
    prompt: '请用英文回答：How do you use smart technology wisely in your study life?',
    promptAudioEn:
      'How do you use smart technology wisely in your study life?',
    modelAnswerEn:
      'I use smart tools to check pronunciation and organize weak words, but I always solve problems by myself first. Technology works best as a helpful coach, never as a replacement for independent thinking.',
    modelAnswerZh:
      '我用智能工具校准发音、整理薄弱词汇，但总是先自己独立思考解题。科技最适合做帮手教练，而不是替代独立思考。',
    keywords: ['technology', 'pronunciation', 'myself', 'coach', 'thinking'],
    hintZh: '亮点表达：正面用途（check pronunciation）+ 自律边界（solve by myself first / independent thinking）。',
    phoneticTip: 'pronunciation /prəˌnʌnsiˈeɪʃn/；independent /ˌɪndɪˈpendənt/。',
    silentChoices: [
      'I use smart tools to check pronunciation and review weak words, while keeping independent thinking first.',
      'I let software do every single assignment so I never need to read anything.',
      'Smart technology cannot play audio or organize study notes at all.',
      'My favorite animal at the zoo is a sleeping panda.',
    ],
    silentAnswerIndex: 0,
    explanation: '理性辩证地谈科技“善用工具 + 保持独立思考”，是国际口述中极受认可的高分视角。',
    sourceTag: '国际中学口述科技思辨原型',
  },
  {
    id: 'spk-iv-05',
    taskType: 'interview',
    stageBand: 'g8a_5_8',
    title: '情景口述 · 我的未来成长蓝图',
    subtitle: '成长规划 · 未来理想 + 当下两项行动',
    prompt: '请用英文聊聊你的成长目标：What kind of person or professional do you hope to become, and what step are you taking now?',
    promptAudioEn:
      'What kind of person or professional do you hope to become, and what step are you taking now?',
    modelAnswerEn:
      'I hope to become a clean-energy engineer who builds greener cities. Right now, I am strengthening my math, physics, and English reading skills so I can collaborate with global teams in the future.',
    modelAnswerZh:
      '我希望成为一名建设绿色城市的清洁能源工程师。现在我正在夯实数学、物理和英文阅读能力，将来好与全球团队协作。',
    keywords: ['engineer', 'future', 'math', 'English', 'global', 'teams'],
    hintZh: '使用 I hope to become ... 引出愿景，再用 Right now, I am ... 说明当下的踏实行动。',
    phoneticTip: 'collaborate /kəˈlæbəreɪt/；global /ˈɡləʊbl/。',
    silentChoices: [
      'I hope to become a clean-energy engineer, so right now I am building strong math, science, and English skills.',
      'I have no plans at all and prefer waiting without learning anything new.',
      'Last Thursday I visited a bookstore and bought two green notebooks.',
      'Clean energy only exists in ancient storybooks.',
    ],
    silentAnswerIndex: 0,
    explanation: '将长远目标（clean-energy engineer）与当下行动（building math/science/English skills）紧密衔接，结构完整。',
    sourceTag: '国际中学口述成长规划原型',
  },
  {
    id: 'spk-iv-06',
    taskType: 'interview',
    stageBand: 'g8a_1_4',
    title: '情景口述 · 化解小组意见分歧',
    subtitle: '团队协作 · 倾听 + 折中 + 共赢方案',
    prompt: '请用英文回答：What do you do when teammates disagree on how to finish a group project?',
    promptAudioEn:
      'What do you do when teammates disagree on how to finish a group project?',
    modelAnswerEn:
      'First, I listen calmly to everyone’s idea and list the strengths of each plan. Then we combine the best parts or vote fairly so every teammate feels respected and motivated.',
    modelAnswerZh:
      '首先我会冷静倾听每个人的想法并列出各自优点，然后融合精华或公平表决，让每位队友都感到受尊重并充满干劲。',
    keywords: ['listen', 'calmly', 'combine', 'fairly', 'respected'],
    hintZh: '突出积极沟通关键词：listen calmly、strengths、combine the best parts、respected。',
    phoneticTip: 'calmly /ˈkɑːmli/；motivated /ˈməʊtɪveɪtɪd/。',
    silentChoices: [
      'I listen calmly to each idea, list the strengths, and combine the best parts fairly so everyone feels respected.',
      'I shout louder than everyone else until my teammates stop speaking.',
      'I walk out of the classroom and let nobody finish the project.',
      'Group projects never need communication or shared plans.',
    ],
    silentAnswerIndex: 0,
    explanation: '展现倾听、融合与尊重的成熟合作方式，表达条理清晰（First ... Then ...）。',
    sourceTag: '国际中学口述团队协作原型',
  },
  {
    id: 'spk-iv-07',
    taskType: 'interview',
    stageBand: 'g8a_5_8',
    title: '情景口述 · 向国际朋友介绍中国文化',
    subtitle: '文化交流 · 选取代表元素 + 背后寓意',
    prompt: '国际伙伴来访，请用英文回答：Which Chinese traditional festival or art would you love to introduce to an international friend?',
    promptAudioEn:
      'Which Chinese traditional festival or art would you love to introduce to an international friend?',
    modelAnswerEn:
      'I would love to introduce the Mid-Autumn Festival. Families gather under the bright full moon, share sweet mooncakes, and send warm wishes for reunion and harmony.',
    modelAnswerZh:
      '我很乐意介绍中秋节。家人们在明亮的满月下团聚，分享香甜的月饼，传递团圆与和谐的美好祝愿。',
    keywords: ['Mid-Autumn', 'Festival', 'moon', 'mooncakes', 'reunion', 'harmony'],
    hintZh: '点出节日或艺术名称 + 典型习俗（gather / share mooncakes）+ 文化精神（reunion and harmony）。',
    phoneticTip: 'reunion /ˌriːˈjuːniən/；harmony /ˈhɑːməni/。',
    silentChoices: [
      'I would introduce the Mid-Autumn Festival, when families gather under the full moon, share mooncakes, and celebrate reunion and harmony.',
      'I would not introduce anything because festivals are too hard to explain.',
      'The Mid-Autumn Festival is about riding bicycles in heavy snow every January.',
      'Mooncakes are made of paper and tape for building bridges.',
    ],
    silentAnswerIndex: 0,
    explanation: '跨文化介绍做到“名称 + 习俗 + 文化价值”三要素齐备，优雅地道。',
    sourceTag: '国际中学口述文化自信原型',
  },
];

// ============================================================================
// 3. SELECTORS & ANTI-MEMORIZE ADAPTERS
// ============================================================================

export function getListeningPacksByStage(
  stageBand?: ListeningStageBand | 'all'
): ListeningExamPack[] {
  if (!stageBand || stageBand === 'all') return LISTENING_EXAM_PACKS;
  return LISTENING_EXAM_PACKS.filter((p) => p.stageBand === stageBand);
}

export function getListeningComprehensivePool(): ListeningComprehensiveItem[] {
  const result: ListeningComprehensiveItem[] = [];
  for (const pack of LISTENING_EXAM_PACKS) {
    for (const q of pack.questions) {
      result.push({
        ...q,
        packTitle: pack.title,
        dialogueTurns: pack.dialogueTurns,
        transcriptEn: pack.transcriptEn,
        transcriptZh: pack.transcriptZh,
      });
    }
  }
  return result;
}

export function getSpeakingTasksByType(
  taskType?: SpeakingTaskType | 'all'
): SpeakingExamTask[] {
  if (!taskType || taskType === 'all') return SPEAKING_EXAM_TASKS;
  return SPEAKING_EXAM_TASKS.filter((t) => t.taskType === taskType);
}

/**
 * Adapts a SpeakingExamTask into a ChoiceQuestionLike object so the silent
 * 4-choice mode & anti-memorize shuffler can randomize option order cleanly.
 */
export function toSpeakingChoiceQuestion(task: SpeakingExamTask): SpeakingChoiceAdapterItem {
  return {
    id: `${task.id}-silent`,
    taskId: task.id,
    taskType: task.taskType,
    prompt: task.prompt,
    options: task.silentChoices,
    answerIndex: task.silentAnswerIndex,
    explanation: task.explanation,
    ruleHint: task.hintZh,
    sourceTag: task.sourceTag,
  };
}

// ============================================================================
// 4. PER-ACCOUNT PERSISTENCE & SUMMARY ENGINE
//    - `aaa` (and any fresh account) strictly starts at 0 progress
//    - `test` seeds a modest demo subset (2 listening packs + 2 speaking tasks)
// ============================================================================

const STORAGE_PREFIX = 'delta_lexicon_ls_progress_v1_';

function normalizeAccountId(accountId: string): string {
  const clean = (accountId || 'guest').trim().toLowerCase();
  return clean || 'guest';
}

function getStorageKey(accountId: string): string {
  return `${STORAGE_PREFIX}${normalizeAccountId(accountId)}`;
}

function createEmptyProgress(accountId: string): ListeningSpeakingProgress {
  return {
    accountId: normalizeAccountId(accountId),
    listeningPacks: {},
    speakingTasks: {},
    listeningComprehensiveBestPct: 0,
    listeningComprehensiveAttempts: 0,
    speakingComprehensiveBestPct: 0,
    speakingComprehensiveAttempts: 0,
    updatedAt: new Date().toISOString(),
  };
}

function createDemoTestProgress(): ListeningSpeakingProgress {
  const now = new Date().toISOString();
  return {
    accountId: 'test',
    listeningPacks: {
      'ls-g7a-01': {
        packId: 'ls-g7a-01',
        taskType: 'short_dialogue',
        stageBand: 'g7a',
        bestScorePct: 100,
        attempts: 1,
        blindModeCleared: true,
        lastUpdatedAt: now,
      },
      'ls-g8a14-07': {
        packId: 'ls-g8a14-07',
        taskType: 'long_dialogue',
        stageBand: 'g8a_1_4',
        bestScorePct: 100,
        attempts: 1,
        blindModeCleared: true,
        lastUpdatedAt: now,
      },
    },
    speakingTasks: {
      'spk-ra-01': {
        taskId: 'spk-ra-01',
        taskType: 'read_aloud',
        bestScorePct: 92,
        attempts: 1,
        usedLiveMic: true,
        lastUpdatedAt: now,
      },
      'spk-la-01': {
        taskId: 'spk-la-01',
        taskType: 'listen_answer',
        bestScorePct: 88,
        attempts: 1,
        usedLiveMic: false,
        lastUpdatedAt: now,
      },
    },
    listeningComprehensiveBestPct: 0,
    listeningComprehensiveAttempts: 0,
    speakingComprehensiveBestPct: 0,
    speakingComprehensiveAttempts: 0,
    updatedAt: now,
  };
}

export function loadListeningSpeakingProgress(accountId: string): ListeningSpeakingProgress {
  const norm = normalizeAccountId(accountId);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getStorageKey(norm));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ListeningSpeakingProgress>;
        if (parsed && typeof parsed === 'object') {
          return {
            accountId: norm,
            listeningPacks:
              parsed.listeningPacks && typeof parsed.listeningPacks === 'object'
                ? parsed.listeningPacks
                : {},
            speakingTasks:
              parsed.speakingTasks && typeof parsed.speakingTasks === 'object'
                ? parsed.speakingTasks
                : {},
            listeningComprehensiveBestPct: Number(parsed.listeningComprehensiveBestPct) || 0,
            listeningComprehensiveAttempts: Number(parsed.listeningComprehensiveAttempts) || 0,
            speakingComprehensiveBestPct: Number(parsed.speakingComprehensiveBestPct) || 0,
            speakingComprehensiveAttempts: Number(parsed.speakingComprehensiveAttempts) || 0,
            updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
          };
        }
      }
    }
  } catch {
    // Fallback cleanly if storage is unavailable or corrupted
  }

  if (norm === 'test') {
    return createDemoTestProgress();
  }
  return createEmptyProgress(norm);
}

export function saveListeningSpeakingProgress(
  accountId: string,
  progress: ListeningSpeakingProgress
): void {
  const norm = normalizeAccountId(accountId);
  const payload: ListeningSpeakingProgress = {
    ...progress,
    accountId: norm,
    updatedAt: new Date().toISOString(),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getStorageKey(norm), JSON.stringify(payload));
    }
  } catch {
    // Ignore storage quota errors in restricted WebViews
  }
}

export interface RecordListeningPackResultParams {
  packId: string;
  scorePct: number;
  blindMode?: boolean;
  /** Set true when recording the 10-question comprehensive blind test */
  isComprehensiveTest?: boolean;
}

export function recordListeningPackResult(
  accountId: string,
  params: RecordListeningPackResultParams
): ListeningSpeakingProgress {
  const current = loadListeningSpeakingProgress(accountId);
  const clampedPct = Math.max(0, Math.min(100, Math.round(params.scorePct)));
  const now = new Date().toISOString();

  if (params.isComprehensiveTest || params.packId === 'comprehensive_test') {
    const next: ListeningSpeakingProgress = {
      ...current,
      listeningComprehensiveBestPct: Math.max(current.listeningComprehensiveBestPct, clampedPct),
      listeningComprehensiveAttempts: current.listeningComprehensiveAttempts + 1,
      updatedAt: now,
    };
    saveListeningSpeakingProgress(accountId, next);
    return next;
  }

  const pack = LISTENING_EXAM_PACKS.find((p) => p.id === params.packId);
  const prev = current.listeningPacks[params.packId];
  const nextRec: ListeningPackRecord = {
    packId: params.packId,
    taskType: pack?.taskType ?? prev?.taskType ?? 'short_dialogue',
    stageBand: pack?.stageBand ?? prev?.stageBand ?? 'g8a_1_4',
    bestScorePct: Math.max(prev?.bestScorePct ?? 0, clampedPct),
    attempts: (prev?.attempts ?? 0) + 1,
    blindModeCleared: Boolean(prev?.blindModeCleared) || (Boolean(params.blindMode) && clampedPct >= 75),
    lastUpdatedAt: now,
  };

  const next: ListeningSpeakingProgress = {
    ...current,
    listeningPacks: {
      ...current.listeningPacks,
      [params.packId]: nextRec,
    },
    updatedAt: now,
  };
  saveListeningSpeakingProgress(accountId, next);
  return next;
}

export interface RecordSpeakingTaskResultParams {
  taskId: string;
  scorePct: number;
  usedLiveMic?: boolean;
  /** Set true when recording the 4-type comprehensive speaking check */
  isComprehensiveTest?: boolean;
}

export function recordSpeakingTaskResult(
  accountId: string,
  params: RecordSpeakingTaskResultParams
): ListeningSpeakingProgress {
  const current = loadListeningSpeakingProgress(accountId);
  const clampedPct = Math.max(0, Math.min(100, Math.round(params.scorePct)));
  const now = new Date().toISOString();

  if (params.isComprehensiveTest || params.taskId === 'comprehensive_test') {
    const next: ListeningSpeakingProgress = {
      ...current,
      speakingComprehensiveBestPct: Math.max(current.speakingComprehensiveBestPct, clampedPct),
      speakingComprehensiveAttempts: current.speakingComprehensiveAttempts + 1,
      updatedAt: now,
    };
    saveListeningSpeakingProgress(accountId, next);
    return next;
  }

  const task = SPEAKING_EXAM_TASKS.find((t) => t.id === params.taskId);
  const prev = current.speakingTasks[params.taskId];
  const nextRec: SpeakingTaskRecord = {
    taskId: params.taskId,
    taskType: task?.taskType ?? prev?.taskType ?? 'read_aloud',
    bestScorePct: Math.max(prev?.bestScorePct ?? 0, clampedPct),
    attempts: (prev?.attempts ?? 0) + 1,
    usedLiveMic: Boolean(prev?.usedLiveMic) || Boolean(params.usedLiveMic),
    lastUpdatedAt: now,
  };

  const next: ListeningSpeakingProgress = {
    ...current,
    speakingTasks: {
      ...current.speakingTasks,
      [params.taskId]: nextRec,
    },
    updatedAt: now,
  };
  saveListeningSpeakingProgress(accountId, next);
  return next;
}

export function getListeningSpeakingSummary(
  accountId: string,
  passThresholdPct = 80
): ListeningSpeakingSummary {
  const progress = loadListeningSpeakingProgress(accountId);
  const safeThreshold = Math.max(60, Math.min(100, Math.round(passThresholdPct)));

  const listeningTypes: ListeningTaskType[] = [
    'short_dialogue',
    'long_dialogue',
    'monologue',
    'number_time_trap',
  ];
  const listeningByType = {} as Record<ListeningTaskType, TypeCompletionMetric>;
  let listeningPacksCompleted = 0;

  for (const type of listeningTypes) {
    const typePacks = LISTENING_EXAM_PACKS.filter((p) => p.taskType === type);
    let completed = 0;
    let sumPct = 0;
    let attempted = 0;
    for (const p of typePacks) {
      const rec = progress.listeningPacks[p.id];
      if (rec) {
        attempted += 1;
        sumPct += rec.bestScorePct;
        if (rec.bestScorePct >= safeThreshold) {
          completed += 1;
          listeningPacksCompleted += 1;
        }
      }
    }
    listeningByType[type] = {
      completed,
      total: typePacks.length,
      avgBestPct: attempted > 0 ? Math.round(sumPct / attempted) : 0,
    };
  }

  const speakingTypes: SpeakingTaskType[] = ['read_aloud', 'listen_answer', 'retell', 'interview'];
  const speakingByType = {} as Record<SpeakingTaskType, TypeCompletionMetric>;
  let speakingTasksCompleted = 0;
  // Speaking uses a forgiving floor (at least 60% or passThresholdPct - 10) for live ASR fairness
  const speakingPassBar = Math.max(60, Math.min(safeThreshold, safeThreshold - 10));

  for (const type of speakingTypes) {
    const typeTasks = SPEAKING_EXAM_TASKS.filter((t) => t.taskType === type);
    let completed = 0;
    let sumPct = 0;
    let attempted = 0;
    for (const t of typeTasks) {
      const rec = progress.speakingTasks[t.id];
      if (rec) {
        attempted += 1;
        sumPct += rec.bestScorePct;
        if (rec.bestScorePct >= speakingPassBar) {
          completed += 1;
          speakingTasksCompleted += 1;
        }
      }
    }
    speakingByType[type] = {
      completed,
      total: typeTasks.length,
      avgBestPct: attempted > 0 ? Math.round(sumPct / attempted) : 0,
    };
  }

  const listeningPacksTotal = LISTENING_EXAM_PACKS.length;
  const speakingTasksTotal = SPEAKING_EXAM_TASKS.length;

  return {
    accountId: progress.accountId,
    passThresholdPct: safeThreshold,
    listeningPacksCompleted,
    listeningPacksTotal,
    listeningByType,
    listeningComprehensiveBestPct: progress.listeningComprehensiveBestPct,
    passedListeningComprehensive: progress.listeningComprehensiveBestPct >= safeThreshold,
    speakingTasksCompleted,
    speakingTasksTotal,
    speakingByType,
    speakingComprehensiveBestPct: progress.speakingComprehensiveBestPct,
    passedSpeakingComprehensive: progress.speakingComprehensiveBestPct >= safeThreshold,
    overallListeningPct:
      listeningPacksTotal > 0 ? Math.round((listeningPacksCompleted / listeningPacksTotal) * 100) : 0,
    overallSpeakingPct:
      speakingTasksTotal > 0 ? Math.round((speakingTasksCompleted / speakingTasksTotal) * 100) : 0,
  };
}

// ============================================================================
// v20 INTENSIVE LISTENING ANNOTATIONS (ACCENT, EVIDENCE/DISTRACTOR TURNS,
// CONNECTED-SPEECH TIPS & WH-KEYWORD PRE-LISTEN GUIDES FOR ALL 14 PACKS)
// ============================================================================

export interface PackConnectedSpeechTip {
  phrase: string;
  soundsLike: string;
  noteZh: string;
}

export interface PackListeningAnnotation {
  accent: 'US' | 'UK';
  gradeBand: 'primary' | 'junior' | 'senior';
  examScope: 'midterm' | 'final';
  recommendedRate: number;
  evidenceTurnIndices: number[];
  distractorTurnIndices: number[];
  connectedSpeechTips: PackConnectedSpeechTip[];
  questionKeywords: Record<string, string>;
}

const CURATED_PACK_ANNOTATIONS: Record<string, Omit<PackListeningAnnotation, 'questionKeywords' | 'recommendedRate'>> = {
  'ls-g7a-01': {
    accent: 'US',
    gradeBand: 'primary',
    examScope: 'midterm',
    evidenceTurnIndices: [1, 3, 5],
    distractorTurnIndices: [0, 2, 4],
    connectedSpeechTips: [
      { phrase: 'wanted to, but', soundsLike: 'WAN-tid-tə-bət', noteZh: 'wanted to 表原想法，听到 but 立刻锁定新社团 robotics' },
      { phrase: 'four fifteen', soundsLike: 'for-fif-TEEN', noteZh: '区别 4:00（小提琴下课）与 4:15（社团开始）' },
      { phrase: 'write down our', soundsLike: 'rai-daun-our', noteZh: 'write 尾音 t 略读，顺滑连向 down our' },
    ],
  },
  'ls-g7a-02': {
    accent: 'UK',
    gradeBand: 'primary',
    examScope: 'midterm',
    evidenceTurnIndices: [2, 4, 5, 6],
    distractorTurnIndices: [1, 3],
    connectedSpeechTips: [
      { phrase: 'three pens for ten', soundsLike: 'three-penz-fə-ten', noteZh: 'for 弱读为 /fə/，区分原价 4 元/支与特惠 3 支 10 元' },
      { phrase: 'eighteen / fifteen', soundsLike: 'ei-TEEN vs fif-TEEN', noteZh: '蓝色 18 元与绿色 15 元，记住最终选的是绿色 15 元' },
      { phrase: 'until nine thirty', soundsLike: 'ən-TIL-nain-THUR-ti', noteZh: '工作日 8:00 关门，周六延迟到 9:30' },
    ],
  },
  'ls-g7a-03': {
    accent: 'US',
    gradeBand: 'primary',
    examScope: 'final',
    evidenceTurnIndices: [1, 2, 3, 4],
    distractorTurnIndices: [0],
    connectedSpeechTips: [
      { phrase: 'up to four books', soundsLike: 'up-tə-for-buks', noteZh: 'up to 表示“最多不超过”，后接核心数字 4 本' },
      { phrase: 'at a time', soundsLike: 'æ-tə-TAIM', noteZh: '高频连读：at 与 a 闪音连读如 /ædə/' },
      { phrase: 'not allowed inside', soundsLike: 'no-tə-LAUD-in-said', noteZh: '听到 but + not allowed 立刻区分允许与禁止物品' },
    ],
  },
  'ls-g7b-04': {
    accent: 'US',
    gradeBand: 'junior',
    examScope: 'midterm',
    evidenceTurnIndices: [1, 3, 4],
    distractorTurnIndices: [0, 2],
    connectedSpeechTips: [
      { phrase: 'sunny today, but tomorrow', soundsLike: 'SU-ni-tə-dei / bət-tə-MO-rou', noteZh: '对比今天晴与明天有风小雨，选明天天气' },
      { phrase: 'right outside the', soundsLike: 'rai-taut-SAID-ðə', noteZh: 'right 尾音 t 顺连 outside，定位南门外' },
      { phrase: 'folding umbrellas', soundsLike: 'FOUL-ding-əm-BRE-ləz', noteZh: '抓住出行携带物：折叠伞 + 热三明治' },
    ],
  },
  'ls-g7b-05': {
    accent: 'UK',
    gradeBand: 'junior',
    examScope: 'final',
    evidenceTurnIndices: [1, 3, 5, 7],
    distractorTurnIndices: [2, 4, 6],
    connectedSpeechTips: [
      { phrase: 'beat the crowd', soundsLike: 'bee-ðə-KRAUD', noteZh: 'beat 尾音 t 失爆，意为“错峰避开人潮”' },
      { phrase: 'awesome, yet the', soundsLike: 'AW-səm / yet-ðə', noteZh: 'yet 转折，真正最震撼的是水下救援机器人' },
      { phrase: 'half price', soundsLike: 'haaf-PRAIS', noteZh: '成人 40 元半价 → 学生票 20 元' },
    ],
  },
  'ls-g7b-06': {
    accent: 'US',
    gradeBand: 'junior',
    examScope: 'final',
    evidenceTurnIndices: [1, 2, 3, 4],
    distractorTurnIndices: [0],
    connectedSpeechTips: [
      { phrase: 'thirty minutes later', soundsLike: 'THUR-di-MI-nits-LEI-dər', noteZh: '原定 7:30 加 30 分钟 → 实际 8:00 发车' },
      { phrase: 'pick everyone up', soundsLike: 'pi-KEV-ri-wun-up', noteZh: '连续辅元连读，地点改为 Gate 3' },
      { phrase: 'eighteen ... four new', soundsLike: 'ei-TEEN + for = 22', noteZh: '注意总人数要相加：18 + 4 = 22 人' },
    ],
  },
  'ls-g8a14-07': {
    accent: 'UK',
    gradeBand: 'junior',
    examScope: 'midterm',
    evidenceTurnIndices: [1, 3, 5, 7],
    distractorTurnIndices: [0, 2, 4],
    connectedSpeechTips: [
      { phrase: 'used to shoot', soundsLike: 'YOOS-tə-shoot', noteZh: 'used to 表过去频率（每月一次），but now 引出当前频率（每周两次）' },
      { phrase: 'light and shadow', soundsLike: 'lai-tən-SHA-dou', noteZh: 'and 弱读为 /ən/，定位雨天木屋活动' },
      { phrase: 'right after the rain', soundsLike: 'rai-taaf-tə-ðə-rein', noteZh: '迅速捕捉最自豪照片主角：抱着松果的金松鼠' },
    ],
  },
  'ls-g8a14-08': {
    accent: 'US',
    gradeBand: 'junior',
    examScope: 'midterm',
    evidenceTurnIndices: [1, 2, 4],
    distractorTurnIndices: [0, 3],
    connectedSpeechTips: [
      { phrase: 'biggest screen, but', soundsLike: 'BI-gist-skreen-bət', noteZh: 'but 转折：最终因音响更清晰定下 Maple Theater' },
      { phrase: 'matters the most', soundsLike: 'MA-dərz-ðə-moust', noteZh: '美音 t 闪音，强调决定性原因：现场演唱与吉他' },
      { phrase: 'while Tina is quieter', soundsLike: 'wail-TEE-nə-iz-KWAI-ə-dər', noteZh: 'while 对比双胞胎分工：Tara 唱、Tina 弹钢琴' },
    ],
  },
  'ls-g8a14-09': {
    accent: 'UK',
    gradeBand: 'junior',
    examScope: 'midterm',
    evidenceTurnIndices: [1, 2, 3, 4],
    distractorTurnIndices: [0],
    connectedSpeechTips: [
      { phrase: 'twelve kilometers long', soundsLike: 'twelv-ki-LO-mi-təz-long', noteZh: '全程 12 公里，区分半程 6 公里补给站' },
      { phrase: 'is not allowed', soundsLike: 'iz-no-tə-LAUD', noteZh: '严禁动作信号词：不得超越领骑教练' },
      { phrase: 'at the exact same hour', soundsLike: 'ət-ði-ig-ZAKT-seim-auə', noteZh: '下雨顺延到周日，时间点不变仍是 8:30' },
    ],
  },
  'ls-g8a58-10': {
    accent: 'US',
    gradeBand: 'junior',
    examScope: 'final',
    evidenceTurnIndices: [1, 3, 5, 6, 7],
    distractorTurnIndices: [0, 2, 4],
    connectedSpeechTips: [
      { phrase: 'Before watching it, I planned', soundsLike: 'bi-FOR-wo-ching-it', noteZh: 'pilot 是过去的打算，Now 引出当前梦想 marine engineer' },
      { phrase: 'Count me in', soundsLike: 'kaunt-mi-IN', noteZh: '地道口语“算我一个”，紧跟关键时间运算' },
      { phrase: 'ten minutes early', soundsLike: 'ten-MI-nits-UR-li', noteZh: '6:40 提前 10 分钟到达 → 6:30' },
    ],
  },
  'ls-g8a58-11': {
    accent: 'UK',
    gradeBand: 'senior',
    examScope: 'final',
    evidenceTurnIndices: [1, 2, 3, 4],
    distractorTurnIndices: [0],
    connectedSpeechTips: [
      { phrase: 'instead of shipping', soundsLike: 'in-STE-dəv-SHI-ping', noteZh: 'instead of 排除远距离农场运输，锁定屋顶种植' },
      { phrase: 'about sixty percent', soundsLike: 'ə-BAUT-SIK-sti-pə-sent', noteZh: '清晰区分 60%（sixty）与 16%（sixteen）' },
      { phrase: 'from four to five thirty', soundsLike: 'frəm-for-tə-faiv-THUR-ti', noteZh: '开放时长换算：4:00 到 5:30 = 1.5 小时' },
    ],
  },
  'ls-g8a58-12': {
    accent: 'US',
    gradeBand: 'junior',
    examScope: 'final',
    evidenceTurnIndices: [2, 4, 6],
    distractorTurnIndices: [1, 3, 5],
    connectedSpeechTips: [
      { phrase: 'Three? — Two ripe mangoes', soundsLike: 'three? / two-raip-MANG-gouz', noteZh: '否定猜测 3 个，实际只需要 2 个芒果' },
      { phrase: 'at the bottom first', soundsLike: 'ət-ðə-BO-dəm-furst', noteZh: '流程顺序词 first 锁定最底层：三勺烤燕麦' },
      { phrase: 'Just before serving', soundsLike: 'jəs-bi-FOR-sur-ving', noteZh: 'just 尾音 t 略读，定位加蜂蜜的准确时机' },
    ],
  },
  'ls-comp-13': {
    accent: 'US',
    gradeBand: 'senior',
    examScope: 'final',
    evidenceTurnIndices: [0, 3, 4, 5],
    distractorTurnIndices: [1, 2],
    connectedSpeechTips: [
      { phrase: 'still is not dry', soundsLike: 'stil-iz-not-DRAI', noteZh: '同义转换关键点：not dry = still wet（展板还没干）' },
      { phrase: 'from B12 to C08', soundsLike: 'frəm-bee-twelv-tə-see-ou-eit', noteZh: 'B12 无电源插座 → 迁至主舞台旁 C08' },
      { phrase: 'even better', soundsLike: 'EE-vən-BE-dər', noteZh: '语气词 even better 直接反映 Daniel 高兴的态度' },
    ],
  },
  'ls-comp-14': {
    accent: 'UK',
    gradeBand: 'senior',
    examScope: 'final',
    evidenceTurnIndices: [1, 2, 3, 4],
    distractorTurnIndices: [0],
    connectedSpeechTips: [
      { phrase: 'seven forty-five until nine fifteen', soundsLike: 'SE-vən-FOR-ti-faiv / nain-fif-TEEN', noteZh: '时长换算：9:15 - 7:45 = 1 小时 30 分钟' },
      { phrase: 'adjusted to the dark', soundsLike: 'ə-JUS-tid-tə-ðə-daak', noteZh: '解释关掉手机白光的原因：保护暗光视觉适应' },
      { phrase: 'three groups of twelve', soundsLike: 'three-groops-əv-twelv', noteZh: '总人数 36，每组人数是 12（别误选 3 或 36）' },
    ],
  },
};

function recommendedRateForBand(band: 'primary' | 'junior' | 'senior'): number {
  if (band === 'primary') return 0.85;
  if (band === 'senior') return 1.05;
  return 1.0;
}

function extractWhKeywordGuide(prompt: string): string {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  if (/^how much\b/.test(lower)) return '听价格/数量 · 留心原价与优惠核算';
  if (/^how many\b/.test(lower)) return '听具体个数 · 核对总数还是单项数';
  if (/^how long\b/.test(lower)) return '听持续时长 · 起止时间相减换算';
  if (/^how often\b/.test(lower)) return '听频率词 · 区分过去与现在变化';
  if (/^how does\b|^how will\b|^how is\b/.test(lower)) return '听方式/态度 · 抓动词短语或语气词';
  if (/^when\b|^what time\b/.test(lower)) return '听时间点 · 提防提前/推迟加减陷阱';
  if (/^where\b/.test(lower)) return '听地点方位 · 留心改址或楼层区分';
  if (/^why\b/.test(lower)) return '听因果线索 · 抓 because / since / so';
  if (/^which\b/.test(lower)) return '听对比选项 · 留心 but / yet 后反转';
  if (/not allowed/i.test(lower)) return '听禁止条款 · 抓 not allowed / mustn’t';
  return '抓核心名词与转折词 · 定位关键证据句';
}

/**
 * Returns intensive-listening metadata (US/UK accent, K1-K12 gradeBand, midterm/final scope,
 * recommended playback rate, evidence/distractor turn highlights, authentic connected-speech
 * phonetic tips, and per-question WH-keyword guides) for any pack in `LISTENING_EXAM_PACKS`.
 */
export function getPackListeningAnnotations(packId: string): PackListeningAnnotation {
  const pack = LISTENING_EXAM_PACKS.find((p) => p.id === packId);
  const curated = CURATED_PACK_ANNOTATIONS[packId];

  const questionKeywords: Record<string, string> = {};
  if (pack) {
    for (const q of pack.questions) {
      questionKeywords[q.id] = extractWhKeywordGuide(q.prompt);
    }
  }

  if (curated) {
    return {
      accent: curated.accent,
      gradeBand: curated.gradeBand,
      examScope: curated.examScope,
      recommendedRate: recommendedRateForBand(curated.gradeBand),
      evidenceTurnIndices: [...curated.evidenceTurnIndices],
      distractorTurnIndices: [...curated.distractorTurnIndices],
      connectedSpeechTips: curated.connectedSpeechTips.map((t) => ({ ...t })),
      questionKeywords,
    };
  }

  // Automatic fallback for any future or comprehensive synthetic track ID
  const turnCount = pack?.dialogueTurns.length ?? 4;
  const evidenceTurnIndices: number[] = [];
  const distractorTurnIndices: number[] = [];
  for (let i = 0; i < turnCount; i += 1) {
    if (i % 2 === 1) evidenceTurnIndices.push(i);
    else distractorTurnIndices.push(i);
  }
  const fallbackScope: 'midterm' | 'final' =
    pack?.stageBand === 'g7a' || pack?.stageBand === 'g8a_1_4' ? 'midterm' : 'final';
  return {
    accent: 'US',
    gradeBand: 'junior',
    examScope: fallbackScope,
    recommendedRate: 1.0,
    evidenceTurnIndices,
    distractorTurnIndices,
    connectedSpeechTips: [
      {
        phrase: 'but / however / actually',
        soundsLike: 'bət / hau-E-vər / AK-chə-li',
        noteZh: '转折信号词一出，紧跟其后的信息往往才是最终证据',
      },
    ],
    questionKeywords,
  };
}
