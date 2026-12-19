import type { SectorId } from '../types/game';
import type { DialogueTurn } from '../utils/sound';

/**
 * Authentic Beijing Haidian District Grade 8 Fall Final English Exam (海淀区初二上期末英语统考)
 * + Beijing Middle School Listening & Speaking Computer Test + International High School Prep
 *
 * Full Coverage:
 * 1. Listening Comprehension (25 pts):
 *    - Part I: 听后选择 (Listen & Choose, dialogues with distractors)
 *    - Part II: 听后记录关键信息 (Listen & Fill Notes Table, 1 exact word per blank)
 *    - Part III: 听后回答 & 口语声纹复述 (Listen & Written/Spoken Answer with keyword rubric)
 * 2. Reading Passage A: 信息匹配 (Information Matching, 6 pts — guaranteed score booster!)
 * 3. Knowledge Use: 语篇短文语法填空 (Contextual Passage Grammar Fill — morphing & function words)
 * 4. Task-Based Reading: 阅读短文回答问题 / 阅读表达 (10 pts: Q1-Q3 2pts fact + Q4 4pts critical thinking!)
 */

export interface ListeningChoiceQ {
  id: string;
  prompt: string;
  options: [string, string, string];
  answerIndex: 0 | 1 | 2;
  tip: string;
}

export interface ListeningNoteBlank {
  id: string;
  labelZh: string;
  fieldEn: string;
  prefix: string;
  suffix: string;
  acceptedAnswers: string[];
  displayAnswer: string;
  tip: string;
}

export interface ListeningAnswerQ {
  id: string;
  prompt: string;
  requiredKeywords: string[];
  sampleAnswer: string;
  scoringTip: string;
}

export interface HaidianListeningMission {
  id: string;
  sector: SectorId;
  codename: string;
  sceneTitle: string;
  /** Part 1 & 3: Multi-speaker dialogue */
  dialogue: DialogueTurn[];
  choiceQuestions: ListeningChoiceQ[];
  answerQuestions: ListeningAnswerQ[];
  /** Part 2: Monologue announcement for table note-taking (1 word per blank) */
  monologueTitle: string;
  monologueTurns: DialogueTurn[];
  noteBlanks: ListeningNoteBlank[];
}

export interface InfoMatchMission {
  id: string;
  sector: SectorId;
  codename: string;
  briefZh: string;
  options: {
    code: 'A' | 'B' | 'C' | 'D';
    title: string;
    desc: string;
    highlightTags: string[];
  }[];
  requesters: {
    id: string;
    name: string;
    needEn: string;
    answerCode: 'A' | 'B' | 'C' | 'D';
    clueZh: string;
  }[];
}

export interface PassageGrammarBlank {
  index: number;
  baseWord?: string; // undefined => zero-prompt function word (a/the/in/to/and/if)
  acceptedAnswers: string[];
  displayAnswer: string;
  formula: string;
}

export interface PassageGrammarMission {
  id: string;
  sector: SectorId;
  codename: string;
  title: string;
  /** Uses {{1}}, {{2}}... placeholders */
  template: string;
  blanks: PassageGrammarBlank[];
}

export interface ReadingExprQuestion {
  id: string;
  points: 2 | 4;
  isOpenEnded?: boolean;
  prompt: string;
  requiredKeywords: string[];
  sampleAnswer: string;
  rubricZh: string;
}

export interface ReadingExprMission {
  id: string;
  sector: SectorId;
  codename: string;
  title: string;
  paragraphs: string[];
  glossary: { word: string; zh: string }[];
  questions: ReadingExprQuestion[];
}

// ============================================================================
// 1. HAIDIAN LISTENING MISSIONS (9 Sectors: G7 + 2025 PEP 8A U1-U8)
// ============================================================================
export const HAIDIAN_LISTENING_MISSIONS: HaidianListeningMission[] = [
  {
    id: 'lst-g7',
    sector: 'G7',
    codename: '零号频段 · 周末行动简报',
    sceneTitle: 'Haidian Weekend Club Plan',
    dialogue: [
      { speaker: 'F', text: 'Hi, Leo! Did you go to the science museum last Saturday?' },
      { speaker: 'M', text: 'Not last Saturday. It rained heavily, so I stayed at home and practiced basketball skills indoors.' },
      { speaker: 'F', text: 'Oh, what a pity! Are you free this Sunday morning? Our school robotics club will hold an open show at 9:30.' },
      { speaker: 'M', text: 'Wait—9:30? I have a piano lesson until 9:00, so I can take the subway and arrive right on time!' },
      { speaker: 'F', text: 'Great! Remember to bring your student card so you can try the VR drones for free.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-g7-c1',
        prompt: 'Why didn’t Leo go to the science museum last Saturday?',
        options: ['A. He had a piano lesson.', 'B. It rained heavily.', 'C. He lost his student card.'],
        answerIndex: 1,
        tip: '海淀高频干扰陷阱：piano lesson 是“本周日早上”的事，上周六没去是因为 It rained heavily！',
      },
      {
        id: 'lst-g7-c2',
        prompt: 'How will Leo go to the robotics open show this Sunday?',
        options: ['A. By bus.', 'B. By bike.', 'C. By subway.'],
        answerIndex: 2,
        tip: '抓动词短语 take the subway = by subway。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-g7-a1',
        prompt: 'What time will the robotics club open show start?',
        requiredKeywords: ['9:30', 'nine thirty', 'half past nine'],
        sampleAnswer: 'At 9:30 (on Sunday morning).',
        scoringTip: '海淀听后回答：时间前面加介词 At 9:30，精准不丢分！',
      },
      {
        id: 'lst-g7-a2',
        prompt: 'What does Leo need to bring to try the VR drones for free?',
        requiredKeywords: ['student', 'card'],
        sampleAnswer: 'His student card.',
        scoringTip: '注意转换人称：对话里是 your student card，回答时用 His student card 更地道！',
      },
    ],
    monologueTitle: 'School Library Notice (听独白记录关键信息 · 每空仅填1词)',
    monologueTurns: [
      {
        speaker: 'N',
        text: 'Good morning, everyone. Here is a notice about our school library reading week.',
      },
      {
        speaker: 'N',
        text: 'The event will start this Friday afternoon on the third floor.',
      },
      {
        speaker: 'N',
        text: 'Students can borrow up to five English storybooks and join a fun reading quiz.',
      },
      {
        speaker: 'N',
        text: 'Please keep quiet inside the hall and return all books before next Monday.',
      },
    ],
    noteBlanks: [
      {
        id: 'lst-g7-n1',
        labelZh: '开始时间',
        fieldEn: 'Start Day',
        prefix: 'This ',
        suffix: ' afternoon',
        acceptedAnswers: ['friday'],
        displayAnswer: 'Friday',
        tip: '海淀听记必考：星期首字母建议大写 Friday！',
      },
      {
        id: 'lst-g7-n2',
        labelZh: '所在楼层',
        fieldEn: 'Location',
        prefix: 'On the ',
        suffix: ' floor',
        acceptedAnswers: ['third', '3rd'],
        displayAnswer: 'third',
        tip: '序数词 third (3rd) 是北京听力填空超级常客！',
      },
      {
        id: 'lst-g7-n3',
        labelZh: '可借数量',
        fieldEn: 'Book Limit',
        prefix: 'Borrow up to ',
        suffix: ' English storybooks',
        acceptedAnswers: ['five', '5'],
        displayAnswer: 'five',
        tip: '数字 five / 5 均可得分。',
      },
      {
        id: 'lst-g7-n4',
        labelZh: '场内要求',
        fieldEn: 'Rule',
        prefix: 'Please keep ',
        suffix: ' inside the hall',
        acceptedAnswers: ['quiet'],
        displayAnswer: 'quiet',
        tip: '注意区分 quiet（安静的）和 quite（相当），千万别拼反字母顺序！',
      },
    ],
  },
  {
    id: 'lst-u1',
    sector: 'U1',
    codename: '一号频段 · 假期云海回传',
    sceneTitle: 'Unit 1: Yunnan Vacation Report',
    dialogue: [
      { speaker: 'F', text: 'Welcome back, Sam! Did you go anywhere interesting during the holiday?' },
      { speaker: 'M', text: 'Yes! My parents took me to Mount Huangshan first, and then we stayed in an ancient town.' },
      { speaker: 'F', text: 'Wow, did you see the Sea of Clouds? My cousin said it was foggy last month.' },
      { speaker: 'M', text: 'Luckily, the sky cleared up on the second morning! The view literally took my breath away.' },
      { speaker: 'F', text: 'Did you buy anything special?' },
      { speaker: 'M', text: 'I bought a silk scarf for my grandma and tasted steamed chicken soup. Nothing tasted better!' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u1-c1',
        prompt: 'When did Sam see the Sea of Clouds?',
        options: ['A. On the first night.', 'B. On the second morning.', 'C. Last month.'],
        answerIndex: 1,
        tip: '排除干扰：last month 是 cousin 去的，Sam 是在 on the second morning 看到云海！',
      },
      {
        id: 'lst-u1-c2',
        prompt: 'What did Sam buy for his grandma?',
        options: ['A. Steamed chicken soup.', 'B. A silk scarf.', 'C. A camera.'],
        answerIndex: 1,
        tip: '区分动作：bought a silk scarf（买）vs tasted steamed chicken soup（尝）。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u1-a1',
        prompt: 'Who did Sam go to Mount Huangshan with?',
        requiredKeywords: ['parents', 'father', 'mother'],
        sampleAnswer: 'His parents.',
        scoringTip: '抓关键词 My parents took me → 回答 His parents。',
      },
      {
        id: 'lst-u1-a2',
        prompt: 'How did Sam feel about the view of the Sea of Clouds?',
        requiredKeywords: ['breath', 'amazing', 'fantastic', 'great', 'wonderful', 'beautiful'],
        sampleAnswer: 'It took his breath away (It was amazing).',
        scoringTip: '直接借用本单元核心短语 took his breath away，阅卷老师眼前一亮！',
      },
    ],
    monologueTitle: 'Summer Camp Packing Guide (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Attention campers! Our summer mountain trip begins at seven o’clock tomorrow.' },
      { speaker: 'N', text: 'The weather on the mountain changes quickly, so pack a warm jacket in your bag.' },
      { speaker: 'N', text: 'We will walk along a famous forest trail and take photos near a clear lake.' },
      { speaker: 'N', text: 'Remember to bring a notebook to write down your favorite memories.' },
    ],
    noteBlanks: [
      { id: 'lst-u1-n1', labelZh: '出发时间', fieldEn: 'Time', prefix: 'At ', suffix: ' o’clock tomorrow', acceptedAnswers: ['seven', '7'], displayAnswer: 'seven', tip: '数字 seven / 7。' },
      { id: 'lst-u1-n2', labelZh: '必带衣物', fieldEn: 'Clothes', prefix: 'Pack a warm ', suffix: ' in your bag', acceptedAnswers: ['jacket'], displayAnswer: 'jacket', tip: 'jacket 夹克，高频生活词。' },
      { id: 'lst-u1-n3', labelZh: '拍照地点', fieldEn: 'Photo Spot', prefix: 'Near a clear ', suffix: '', acceptedAnswers: ['lake'], displayAnswer: 'lake', tip: 'a clear lake 清澈的湖。' },
      { id: 'lst-u1-n4', labelZh: '记录工具', fieldEn: 'Item', prefix: 'Bring a ', suffix: ' for memories', acceptedAnswers: ['notebook'], displayAnswer: 'notebook', tip: '合成词 notebook（note+book，中间无空格）。' },
    ],
  },
  {
    id: 'lst-u2',
    sector: 'U2',
    codename: '二号频段 · 家庭协作指令',
    sceneTitle: 'Unit 2: Getting Ready for Guests',
    dialogue: [
      { speaker: 'F', text: 'Eric, Grandma is arriving at six tonight. Could you help me pack up the books on the sofa?' },
      { speaker: 'M', text: 'Sure, Mom! Could I hang out with Alex after I finish?' },
      { speaker: 'F', text: 'Of course you can, as long as you come back before five thirty.' },
      { speaker: 'M', text: 'No problem! Should I also sweep the floor in the living room?' },
      { speaker: 'F', text: 'Dad already swept it. Just water the flowers on the balcony, please.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u2-c1',
        prompt: 'Who swept the floor in the living room?',
        options: ['A. Eric.', 'B. Mom.', 'C. Dad.'],
        answerIndex: 2,
        tip: '海淀经典“张冠李戴”题：Eric 问要不要扫地，妈妈说 Dad already swept it！',
      },
      {
        id: 'lst-u2-c2',
        prompt: 'When must Eric come back home?',
        options: ['A. Before 5:30.', 'B. At 6:00.', 'C. After 6:30.'],
        answerIndex: 0,
        tip: '6:00 是奶奶到达时间，Eric 必须在 before five thirty 回家！',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u2-a1',
        prompt: 'Where are the books that Eric needs to pack up?',
        requiredKeywords: ['sofa'],
        sampleAnswer: 'On the sofa.',
        scoringTip: '精准介词短语 On the sofa 即可拿满分 2 分。',
      },
      {
        id: 'lst-u2-a2',
        prompt: 'What else does Mom ask Eric to do on the balcony?',
        requiredKeywords: ['water', 'flowers'],
        sampleAnswer: 'To water the flowers.',
        scoringTip: '抓动词短语 water the flowers。',
      },
    ],
    monologueTitle: 'Community Clean-Up Day (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Hello neighbors! This Saturday is our Haidian Community Clean-Up Day.' },
      { speaker: 'N', text: 'Volunteers will meet at the south gate at eight thirty in the morning.' },
      { speaker: 'N', text: 'We will plant fresh flowers, paint wooden benches, and sort waste paper.' },
      { speaker: 'N', text: 'Every helper will receive a free green bag and cold water.' },
    ],
    noteBlanks: [
      { id: 'lst-u2-n1', labelZh: '集合地点', fieldEn: 'Meeting Point', prefix: 'At the ', suffix: ' gate', acceptedAnswers: ['south'], displayAnswer: 'south', tip: '方位词 south（南门）。' },
      { id: 'lst-u2-n2', labelZh: '活动一', fieldEn: 'Task 1', prefix: 'Plant fresh ', suffix: '', acceptedAnswers: ['flowers'], displayAnswer: 'flowers', tip: '注意复数 s：flowers！' },
      { id: 'lst-u2-n3', labelZh: '活动二', fieldEn: 'Task 2', prefix: 'Sort waste ', suffix: '', acceptedAnswers: ['paper'], displayAnswer: 'paper', tip: 'paper 不可数，不加 s。' },
      { id: 'lst-u2-n4', labelZh: '纪念品', fieldEn: 'Gift', prefix: 'A free ', suffix: ' bag', acceptedAnswers: ['green'], displayAnswer: 'green', tip: '颜色词 green。' },
    ],
  },
  {
    id: 'lst-u3',
    sector: 'U3',
    codename: '三号频段 · 双子干员对比',
    sceneTitle: 'Unit 3: Twin Brothers & Talent Show',
    dialogue: [
      { speaker: 'F', text: 'Are those twin brothers in your class, Tom and Tim? They look almost the same!' },
      { speaker: 'M', text: 'Yes, they are! But their personalities are quite different.' },
      { speaker: 'F', text: 'Really? Who is more outgoing?' },
      { speaker: 'M', text: 'Tom is much funnier and talks to everyone, while Tim is quieter and works harder at math.' },
      { speaker: 'F', text: 'What about the school music festival? Did both of them join?' },
      { speaker: 'M', text: 'Yes! Tom plays the drums louder, and Tim sings as clearly as a professional singer.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u3-c1',
        prompt: 'What is Tim like compared with Tom?',
        options: ['A. Funnier and louder.', 'B. Quieter and more hard-working.', 'C. Taller and more outgoing.'],
        answerIndex: 1,
        tip: '注意区分双胞胎名字：Tom 更外向爱讲笑话，Tim 更安静且数学更努力（works harder）！',
      },
      {
        id: 'lst-u3-c2',
        prompt: 'What does Tom do in the school music festival?',
        options: ['A. He sings songs.', 'B. He plays the piano.', 'C. He plays the drums.'],
        answerIndex: 2,
        tip: 'Tom plays the drums louder。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u3-a1',
        prompt: 'Which subject does Tim work harder at?',
        requiredKeywords: ['math', 'maths'],
        sampleAnswer: 'Math.',
        scoringTip: '精准回答 Math 即可！',
      },
      {
        id: 'lst-u3-a2',
        prompt: 'How does Tim sing?',
        requiredKeywords: ['clearly', 'professional', 'singer'],
        sampleAnswer: 'He sings as clearly as a professional singer.',
        scoringTip: 'U3 核心句型 as + 副词原级 + as！',
      },
    ],
    monologueTitle: 'School Friendship Club Speech (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'A true friend does not have to be the same as you.' },
      { speaker: 'N', text: 'My best friend Maya is braver than me, and she always shares smart ideas.' },
      { speaker: 'N', text: 'When I feel nervous before a big test, she listens carefully and makes me laugh.' },
      { speaker: 'N', text: 'Good friends respect each other and grow stronger together.' },
    ],
    noteBlanks: [
      { id: 'lst-u3-n1', labelZh: '朋友性格', fieldEn: 'Trait', prefix: 'Maya is ', suffix: ' than the speaker', acceptedAnswers: ['braver'], displayAnswer: 'braver', tip: 'brave 比较级直接加 r → braver！' },
      { id: 'lst-u3-n2', labelZh: '考前情绪', fieldEn: 'Feeling', prefix: 'Feels ', suffix: ' before a big test', acceptedAnswers: ['nervous'], displayAnswer: 'nervous', tip: '高频情绪形容词 nervous。' },
      { id: 'lst-u3-n3', labelZh: '倾听方式', fieldEn: 'Action', prefix: 'She listens ', suffix: '', acceptedAnswers: ['carefully'], displayAnswer: 'carefully', tip: '副词修饰动词 listens → carefully（双写 l 加 y）！' },
      { id: 'lst-u3-n4', labelZh: '共同成长', fieldEn: 'Goal', prefix: 'Grow ', suffix: ' together', acceptedAnswers: ['stronger'], displayAnswer: 'stronger', tip: 'strong 比较级 stronger。' },
    ],
  },
  {
    id: 'lst-u4',
    sector: 'U4',
    codename: '四号频段 · 生态极境档案',
    sceneTitle: 'Unit 4: Amazing Nature Exhibition',
    dialogue: [
      { speaker: 'M', text: 'Hey Lucy, I visited the Beijing Nature Museum yesterday. Have you been there?' },
      { speaker: 'F', text: 'Not yet! Which hall is the most popular among students?' },
      { speaker: 'M', text: 'Definitely the Amazing Animals Hall! They showed that the blue whale is the largest animal on Earth, even bigger than dinosaurs.' },
      { speaker: 'F', text: 'Cool! What surprised you the most?' },
      { speaker: 'M', text: 'Actually, bees! Without bees pollinating flowers, over seventy percent of our crops would disappear.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u4-c1',
        prompt: 'Which hall is the most popular at the museum?',
        options: ['A. The Dinosaur Hall.', 'B. The Amazing Animals Hall.', 'C. The Space Hall.'],
        answerIndex: 1,
        tip: '排除干扰词 dinosaurs，最受欢迎展厅是 Amazing Animals Hall。',
      },
      {
        id: 'lst-u4-c2',
        prompt: 'Why are bees so important according to the boy?',
        options: ['A. They make the sweetest honey.', 'B. They help pollinate crops.', 'C. They are the fastest insects.'],
        answerIndex: 1,
        tip: '听关键词 pollinating flowers / crops would disappear。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u4-a1',
        prompt: 'What is the largest animal on Earth mentioned in the dialogue?',
        requiredKeywords: ['blue', 'whale'],
        sampleAnswer: 'The blue whale.',
        scoringTip: 'U4 最高级标配：The blue whale。',
      },
      {
        id: 'lst-u4-a2',
        prompt: 'What percentage of crops depend on bees?',
        requiredKeywords: ['70', 'seventy'],
        sampleAnswer: 'Over 70 percent (seventy percent).',
        scoringTip: '注意 seventy 和 seventeen 的重音与尾音区分！',
      },
    ],
    monologueTitle: 'Bamboo Forest Eco-Guide (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Bamboo is one of the fastest-growing plants in the natural world.' },
      { speaker: 'N', text: 'Some bamboo shoots can grow nearly one meter in a single day.' },
      { speaker: 'N', text: 'Besides feeding giant pandas, people use bamboo to build strong houses and clean chopsticks.' },
      { speaker: 'N', text: 'Protecting bamboo forests helps keep our air fresh and our soil safe.' },
    ],
    noteBlanks: [
      { id: 'lst-u4-n1', labelZh: '日生长高度', fieldEn: 'Growth', prefix: 'Nearly one ', suffix: ' in a single day', acceptedAnswers: ['meter', 'metre'], displayAnswer: 'meter', tip: '长度单位 meter / metre。' },
      { id: 'lst-u4-n2', labelZh: '主要食客', fieldEn: 'Animal', prefix: 'Feeds giant ', suffix: '', acceptedAnswers: ['pandas'], displayAnswer: 'pandas', tip: '复数 pandas！' },
      { id: 'lst-u4-n3', labelZh: '建筑用途', fieldEn: 'Usage', prefix: 'Build ', suffix: ' houses', acceptedAnswers: ['strong'], displayAnswer: 'strong', tip: '形容词 strong。' },
      { id: 'lst-u4-n4', labelZh: '生态作用', fieldEn: 'Benefit', prefix: 'Keep our air ', suffix: '', acceptedAnswers: ['fresh'], displayAnswer: 'fresh', tip: 'keep + 名词 + 形容词：keep air fresh。' },
    ],
  },
  {
    id: 'lst-u5',
    sector: 'U5',
    codename: '五号频段 · 野战炊事密码',
    sceneTitle: 'Unit 5: Cooking Competition',
    dialogue: [
      { speaker: 'F', text: 'What a delicious smell! Are you making banana milkshakes, Kevin?' },
      { speaker: 'M', text: 'Close! I am practicing stir-fried eggs with tomatoes for our school cooking contest.' },
      { speaker: 'F', text: 'Awesome! How many tomatoes do you need?' },
      { speaker: 'M', text: 'Three ripe tomatoes and four eggs. First, wash and cut the tomatoes into small pieces.' },
      { speaker: 'F', text: 'What is your secret tip to make it taste better?' },
      { speaker: 'M', text: 'Add one spoon of sugar at the end! That balances the sour taste perfectly.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u5-c1',
        prompt: 'What dish is Kevin practicing?',
        options: ['A. Banana milkshakes.', 'B. Stir-fried eggs with tomatoes.', 'C. Mashed potatoes.'],
        answerIndex: 1,
        tip: '排除干扰：女孩先猜了 banana milkshakes，Kevin 说 Close!（差点猜对），实际做的是番茄炒蛋！',
      },
      {
        id: 'lst-u5-c2',
        prompt: 'What is Kevin’s secret tip?',
        options: ['A. Adding one spoon of sugar at the end.', 'B. Using cold water.', 'C. Boiling the eggs first.'],
        answerIndex: 0,
        tip: '抓关键词 secret tip → one spoon of sugar。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u5-a1',
        prompt: 'How many eggs does Kevin need?',
        requiredKeywords: ['four', '4'],
        sampleAnswer: 'Four eggs.',
        scoringTip: '分清数量：3 个西红柿，4 个鸡蛋！',
      },
      {
        id: 'lst-u5-a2',
        prompt: 'What is the first step Kevin does with the tomatoes?',
        requiredKeywords: ['wash', 'cut'],
        sampleAnswer: 'He washes and cuts them into small pieces.',
        scoringTip: '注意第三人称单数 washes and cuts 或用原形 Wash and cut。',
      },
    ],
    monologueTitle: 'Healthy Breakfast Steps (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Making a healthy fruit sandwich takes only five minutes.' },
      { speaker: 'N', text: 'First, put two slices of brown bread on a clean plate.' },
      { speaker: 'N', text: 'Next, spread thick yogurt on the bread and add sweet strawberry slices.' },
      { speaker: 'N', text: 'Finally, cut the sandwich into two halves and enjoy it with warm milk.' },
    ],
    noteBlanks: [
      { id: 'lst-u5-n1', labelZh: '制作耗时', fieldEn: 'Time', prefix: 'Only ', suffix: ' minutes', acceptedAnswers: ['five', '5'], displayAnswer: 'five', tip: '数字 five。' },
      { id: 'lst-u5-n2', labelZh: '面包类型', fieldEn: 'Bread', prefix: 'Two slices of ', suffix: ' bread', acceptedAnswers: ['brown'], displayAnswer: 'brown', tip: 'brown bread 全麦/棕色面包。' },
      { id: 'lst-u5-n3', labelZh: '涂抹配料', fieldEn: 'Topping', prefix: 'Spread thick ', suffix: ' on bread', acceptedAnswers: ['yogurt', 'yoghurt'], displayAnswer: 'yogurt', tip: 'U5 重点词 yogurt（酸奶）。' },
      { id: 'lst-u5-n4', labelZh: '搭配饮品', fieldEn: 'Drink', prefix: 'Enjoy it with warm ', suffix: '', acceptedAnswers: ['milk'], displayAnswer: 'milk', tip: 'warm milk 温牛奶。' },
    ],
  },
  {
    id: 'lst-u6',
    sector: 'U6',
    codename: '六号频段 · 新年作战目标',
    sceneTitle: 'Unit 6: New Year Resolutions',
    dialogue: [
      { speaker: 'F', text: 'Hi Jack! What are you going to do for your winter holiday resolution?' },
      { speaker: 'M', text: 'I used to want to be an actor, but now I’m going to learn coding and become an AI engineer!' },
      { speaker: 'F', text: 'That sounds so cool! How are you going to make it happen?' },
      { speaker: 'M', text: 'I plan to take two online Python classes every week and read English tech magazines.' },
      { speaker: 'F', text: 'Don’t forget physical health! Let’s run for twenty minutes together every afternoon.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u6-c1',
        prompt: 'What does Jack want to become now?',
        options: ['A. An actor.', 'B. An AI engineer.', 'C. A P.E. teacher.'],
        answerIndex: 1,
        tip: '抓转折词 but now：used to want to be an actor 是过去，现在想当 AI engineer！',
      },
      {
        id: 'lst-u6-c2',
        prompt: 'How often will Jack take online Python classes?',
        options: ['A. Once a week.', 'B. Twice a week.', 'C. Every day.'],
        answerIndex: 1,
        tip: 'two online Python classes every week = twice a week（海淀高频同义替换！）。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u6-a1',
        prompt: 'What kind of magazines does Jack plan to read?',
        requiredKeywords: ['english', 'tech'],
        sampleAnswer: 'English tech magazines.',
        scoringTip: '听清修饰词 English tech magazines。',
      },
      {
        id: 'lst-u6-a2',
        prompt: 'How long will they run every afternoon?',
        requiredKeywords: ['20', 'twenty'],
        sampleAnswer: 'For 20 minutes (twenty minutes).',
        scoringTip: '回答 How long 记得带介词 For！',
      },
    ],
    monologueTitle: 'Smart Goal-Setting Tips (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Many students make New Year plans, yet few keep them until March.' },
      { speaker: 'N', text: 'First, keep your goal small and clear instead of too big.' },
      { speaker: 'N', text: 'Second, write your plan on a bright card and stick it above your desk.' },
      { speaker: 'N', text: 'Finally, reward yourself whenever you finish a weekly milestone.' },
    ],
    noteBlanks: [
      { id: 'lst-u6-n1', labelZh: '放弃月份', fieldEn: 'Drop Month', prefix: 'Few keep them until ', suffix: '', acceptedAnswers: ['march'], displayAnswer: 'March', tip: '月份首字母大写 March！' },
      { id: 'lst-u6-n2', labelZh: '目标特点', fieldEn: 'Goal Style', prefix: 'Keep your goal ', suffix: ' and clear', acceptedAnswers: ['small'], displayAnswer: 'small', tip: 'small and clear。' },
      { id: 'lst-u6-n3', labelZh: '张贴位置', fieldEn: 'Place', prefix: 'Stick it above your ', suffix: '', acceptedAnswers: ['desk'], displayAnswer: 'desk', tip: 'above your desk 书桌上方。' },
      { id: 'lst-u6-n4', labelZh: '坚持秘诀', fieldEn: 'Action', prefix: '', suffix: ' yourself every week', acceptedAnswers: ['reward'], displayAnswer: 'Reward', tip: '动词 reward（奖励自己），句首大写 Reward。' },
    ],
  },
  {
    id: 'lst-u7',
    sector: 'U7',
    codename: '七号频段 · 2046未来预测',
    sceneTitle: 'Unit 7: Life in the Year 2046',
    dialogue: [
      { speaker: 'M', text: 'Emma, do you think students will still go to school in twenty years?' },
      { speaker: 'F', text: 'Yes, I think they will! Robots can explain math, but computers cannot replace real teamwork and laughter.' },
      { speaker: 'M', text: 'Good point! What about city traffic in Beijing?' },
      { speaker: 'F', text: 'There will be fewer fuel cars and much less air pollution because solar buses will be everywhere.' },
      { speaker: 'M', text: 'I hope people will also have more free time to travel to space stations!' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u7-c1',
        prompt: 'Why does Emma think students will still go to school in 20 years?',
        options: [
          'A. Computers cannot replace real teamwork and laughter.',
          'B. Robots will be too expensive.',
          'C. There will be no online classes.',
        ],
        answerIndex: 0,
        tip: '海淀高频思辨考点：抓关键词 cannot replace real teamwork and laughter。',
      },
      {
        id: 'lst-u7-c2',
        prompt: 'What does Emma predict about future city traffic?',
        options: [
          'A. More fuel cars.',
          'B. Fewer fuel cars and less pollution.',
          'C. No buses at all.',
        ],
        answerIndex: 1,
        tip: 'U7 必考语法联动：fewer + 可数 cars，less + 不可数 pollution！',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u7-a1',
        prompt: 'What kind of buses will be everywhere according to Emma?',
        requiredKeywords: ['solar'],
        sampleAnswer: 'Solar buses.',
        scoringTip: '抓关键词 solar buses（太阳能公交车）。',
      },
      {
        id: 'lst-u7-a2',
        prompt: 'Where does the boy hope people will travel in the future?',
        requiredKeywords: ['space', 'station'],
        sampleAnswer: 'To space stations.',
        scoringTip: '抓关键词 travel to space stations。',
      },
    ],
    monologueTitle: 'Future Home Robot Intro (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Meet Nova, a smart home helper designed for busy families in 2040.' },
      { speaker: 'N', text: 'It uses clean energy and can speak twelve different languages.' },
      { speaker: 'N', text: 'Every morning, Nova checks the weather report and prepares healthy breakfasts.' },
      { speaker: 'N', text: 'Best of all, it reminds elderly grandparents to take medicine safely.' },
    ],
    noteBlanks: [
      { id: 'lst-u7-n1', labelZh: '能源类型', fieldEn: 'Energy', prefix: 'Uses ', suffix: ' energy', acceptedAnswers: ['clean'], displayAnswer: 'clean', tip: 'clean energy 清洁能源。' },
      { id: 'lst-u7-n2', labelZh: '语言能力', fieldEn: 'Languages', prefix: 'Can speak ', suffix: ' languages', acceptedAnswers: ['twelve', '12'], displayAnswer: 'twelve', tip: '注意 twelve 的拼写（ve 结尾）！' },
      { id: 'lst-u7-n3', labelZh: '早晨功能', fieldEn: 'Morning', prefix: 'Checks the ', suffix: ' report', acceptedAnswers: ['weather'], displayAnswer: 'weather', tip: 'weather report 天气预报。' },
      { id: 'lst-u7-n4', labelZh: '安全看护', fieldEn: 'Care', prefix: 'Reminds grandparents to take ', suffix: '', acceptedAnswers: ['medicine'], displayAnswer: 'medicine', tip: 'U6/U7 核心拼写词 medicine！' },
    ],
  },
  {
    id: 'lst-u8',
    sector: 'U8',
    codename: '八号频段 · 国际交流邀约',
    sceneTitle: 'Unit 8: Invitation to Tech Debate',
    dialogue: [
      { speaker: 'F', text: 'Hi David! Our English club is holding a debate next Thursday afternoon. Would you like to join?' },
      { speaker: 'M', text: 'I’d love to! What is the topic?' },
      { speaker: 'F', text: 'Whether teenagers should use AI tools to check homework. If you join, you will practice public speaking with exchange students!' },
      { speaker: 'M', text: 'Sounds exciting! Where will it take place?' },
      { speaker: 'F', text: 'In Room 302 of the Art Building. Please reply by Tuesday so we can save your seat.' },
    ],
    choiceQuestions: [
      {
        id: 'lst-u8-c1',
        prompt: 'When will the English club debate be held?',
        options: ['A. Next Tuesday afternoon.', 'B. Next Thursday afternoon.', 'C. This Friday morning.'],
        answerIndex: 1,
        tip: '海淀高频时间陷阱：Tuesday 是回复截止日期（reply by Tuesday），辩论是在 next Thursday afternoon！',
      },
      {
        id: 'lst-u8-c2',
        prompt: 'What will David gain if he joins the debate?',
        options: [
          'A. A free AI tablet.',
          'B. Practice in public speaking with exchange students.',
          'C. Extra math homework.',
        ],
        answerIndex: 1,
        tip: '抓 if 条件句结果：you will practice public speaking with exchange students。',
      },
    ],
    answerQuestions: [
      {
        id: 'lst-u8-a1',
        prompt: 'Where will the debate take place?',
        requiredKeywords: ['302', 'art'],
        sampleAnswer: 'In Room 302 of the Art Building.',
        scoringTip: '房间号 302 + Art Building 写全拿满 2 分！',
      },
      {
        id: 'lst-u8-a2',
        prompt: 'When should David reply to save his seat?',
        requiredKeywords: ['tuesday'],
        sampleAnswer: 'By Tuesday.',
        scoringTip: '介词 by 表示“在……之前”，By Tuesday 极其精准！',
      },
    ],
    monologueTitle: 'Good Communication Guide (听独白填1词)',
    monologueTurns: [
      { speaker: 'N', text: 'Good communication helps you solve problems calmly with parents and friends.' },
      { speaker: 'N', text: 'First, put down your phone and look at the speaker with a warm smile.' },
      { speaker: 'N', text: 'Second, wait patiently until the other person finishes speaking.' },
      { speaker: 'N', text: 'If you stay honest and polite, people will trust your words much more.' },
    ],
    noteBlanks: [
      { id: 'lst-u8-n1', labelZh: '第一步动作', fieldEn: 'Step 1', prefix: 'Put down your ', suffix: '', acceptedAnswers: ['phone'], displayAnswer: 'phone', tip: 'put down your phone。' },
      { id: 'lst-u8-n2', labelZh: '表情礼仪', fieldEn: 'Expression', prefix: 'Look with a warm ', suffix: '', acceptedAnswers: ['smile'], displayAnswer: 'smile', tip: 'a warm smile。' },
      { id: 'lst-u8-n3', labelZh: '倾听态度', fieldEn: 'Manner', prefix: 'Wait ', suffix: ' until they finish', acceptedAnswers: ['patiently'], displayAnswer: 'patiently', tip: '副词 patiently（耐心地）。' },
      { id: 'lst-u8-n4', labelZh: '核心品质', fieldEn: 'Quality', prefix: 'Stay ', suffix: ' and polite', acceptedAnswers: ['honest'], displayAnswer: 'honest', tip: 'U3/U8 必考词 honest（h 不发音）。' },
    ],
  },
];

// ============================================================================
// 2. HAIDIAN READING PASSAGE A: INFORMATION MATCHING (信息匹配 · 6分必拿满)
// ============================================================================
export const INFO_MATCH_MISSIONS: InfoMatchMission[] = [
  {
    id: 'im-1',
    sector: 'U1',
    codename: '情报配对 · 周末研学路线派单',
    briefZh: '海淀阅读 A 篇同款（6分白捡必拿满）！快速圈出每位队友的「核心需求关键词」，从 A/B/C/D 四条战区路线中精准派单（1 项多余）。',
    options: [
      {
        code: 'A',
        title: 'Fragrant Hills Eco-Trail',
        desc: 'Walk along quiet mountain paths, breathe fresh forest air, and take photos of red maple leaves and wild birds.',
        highlightTags: ['mountain', 'fresh air', 'photos', 'nature'],
      },
      {
        code: 'B',
        title: 'Zhongguancun AI & Robotics Lab',
        desc: 'Code mini smart cars, test VR flight simulators, and talk with young university engineers about future robots.',
        highlightTags: ['code', 'VR', 'robots', 'AI'],
      },
      {
        code: 'C',
        title: 'Old Beijing Hutong Food Walk',
        desc: 'Learn how to make traditional dumplings and steamed snacks with local chefs, and taste famous street dishes.',
        highlightTags: ['cook', 'dumplings', 'taste', 'food'],
      },
      {
        code: 'D',
        title: 'Olympic Park Sports Camp',
        desc: 'Join fast-paced 3-on-3 basketball games and sprint training with national-level coaches to build stamina.',
        highlightTags: ['basketball', 'sprint', 'sports'],
      },
    ],
    requesters: [
      {
        id: 'im-1-q1',
        name: '1. Kevin（极客小队）',
        needEn: 'Kevin is crazy about technology. He plans to build his own smart robot and wants to learn programming from engineers.',
        answerCode: 'B',
        clueZh: '关键词对齐：smart robot + programming + engineers → 秒选 B（AI & Robotics Lab）！',
      },
      {
        id: 'im-1-q2',
        name: '2. Maya（摄影侦察兵）',
        needEn: 'Maya loves peaceful outdoor nature. She wants to hike in the mountains and take breathtaking landscape photos.',
        answerCode: 'A',
        clueZh: '关键词对齐：outdoor nature + mountains + landscape photos → 秒选 A（Fragrant Hills Eco-Trail）！',
      },
      {
        id: 'im-1-q3',
        name: '3. Leo（美食补给手）',
        needEn: 'Leo enjoys cooking for his family on weekends. He hopes to learn how to make traditional Chinese dishes from chefs.',
        answerCode: 'C',
        clueZh: '关键词对齐：cooking + traditional Chinese dishes + chefs → 秒选 C（Hutong Food Walk）！',
      },
    ],
  },
  {
    id: 'im-2',
    sector: 'U6',
    codename: '情报配对 · 国际高中社团招新',
    briefZh: '三位初二干员想通过社团提升英语与综合素养，请抓「核心目标词」帮他们匹配最合适的社团！',
    options: [
      {
        code: 'A',
        title: 'Model UN & English Debate Club',
        desc: 'Practice public speaking, research global topics, and express your ideas clearly in English every Thursday.',
        highlightTags: ['public speaking', 'debate', 'global topics'],
      },
      {
        code: 'B',
        title: 'Green Planet Conservation Squad',
        desc: 'Study endangered animals like pandas and bees, design recycling posters, and organize weekend park clean-ups.',
        highlightTags: ['animals', 'environment', 'recycling'],
      },
      {
        code: 'C',
        title: 'Voxel Architecture & 3D Design',
        desc: 'Build virtual smart cities using 3D blocks, learn geometry ratios, and present your designs to teachers.',
        highlightTags: ['3D blocks', 'smart cities', 'design'],
      },
      {
        code: 'D',
        title: 'Acoustic Guitar & Band Studio',
        desc: 'Write original English songs, play drums or guitar together, and perform at the New Year concert.',
        highlightTags: ['music', 'guitar', 'concert'],
      },
    ],
    requesters: [
      {
        id: 'im-2-q1',
        name: '1. Sophia（演说家）',
        needEn: 'Sophia is preparing for an international high school interview. She wants to improve her English public speaking and debate skills.',
        answerCode: 'A',
        clueZh: '关键词对齐：public speaking + debate skills → 秒选 A！',
      },
      {
        id: 'im-2-q2',
        name: '2. Alex（方块建造师）',
        needEn: 'Alex loves voxel design and architecture. He dreams of designing future eco-friendly cities in 3D.',
        answerCode: 'C',
        clueZh: '关键词对齐：architecture + future cities + 3D → 秒选 C！',
      },
      {
        id: 'im-2-q3',
        name: '3. Mia（自然守护者）',
        needEn: 'Mia cares deeply about wild animals and climate change. She wants to do real volunteer work to protect nature.',
        answerCode: 'B',
        clueZh: '关键词对齐：wild animals + protect nature → 秒选 B！',
      },
    ],
  },
  {
    id: 'im-3',
    sector: 'U8',
    codename: '情报配对 · 学习效率急救指南',
    briefZh: '海淀期末高频“解决烦恼类”信息匹配！读懂每位同学遇到的难题，匹配最对症的战术锦囊。',
    options: [
      {
        code: 'A',
        title: 'The 15-Minute Active Recall Method',
        desc: 'Instead of only reading word lists, close the book and write down tricky words from memory while speaking them aloud.',
        highlightTags: ['word lists', 'write from memory', 'spelling'],
      },
      {
        code: 'B',
        title: 'Calm Talk Protocol with Parents',
        desc: 'Choose a relaxed time after dinner, listen patiently to your parents’ worries, and share your weekly plan honestly.',
        highlightTags: ['parents', 'listen', 'communication'],
      },
      {
        code: 'C',
        title: 'Sleep & Focus Reset Plan',
        desc: 'Turn off bright screens 30 minutes before bed and get 8 hours of sleep so your brain stays sharp in morning classes.',
        highlightTags: ['sleep', 'screens', 'tired'],
      },
      {
        code: 'D',
        title: 'Speed Reading Evidence Radar',
        desc: 'Read the questions first, underline names or numbers, and locate the exact evidence sentence in the passage.',
        highlightTags: ['reading', 'questions first', 'evidence'],
      },
    ],
    requesters: [
      {
        id: 'im-3-q1',
        name: '1. Jason（默写卡壳）',
        needEn: 'Jason recognizes many English words when reading, but he always forgets how to spell them during dictation tests.',
        answerCode: 'A',
        clueZh: '关键词对齐：spell them + dictation tests → 对应 A（write from memory）！',
      },
      {
        id: 'im-3-q2',
        name: '2. Emma（阅读超时）',
        needEn: 'Emma reads too slowly in exams. She often wastes time rereading whole passages when looking for answers.',
        answerCode: 'D',
        clueZh: '关键词对齐：reads too slowly + looking for answers → 对应 D（locate evidence sentence）！',
      },
      {
        id: 'im-3-q3',
        name: '3. Daniel（家庭沟通）',
        needEn: 'Daniel argued with his dad about weekend gaming time. He wants to explain his study schedule peacefully.',
        answerCode: 'B',
        clueZh: '关键词对齐：argued with dad + explain peacefully → 对应 B（Calm Talk with Parents）！',
      },
    ],
  },
];

// ============================================================================
// 3. HAIDIAN PASSAGE GRAMMAR FILL (语篇短文语法填空 · 8-10分核心提分项)
// ============================================================================
export const PASSAGE_GRAMMAR_MISSIONS: PassageGrammarMission[] = [
  {
    id: 'pg-u1',
    sector: 'U1',
    codename: '电码修复 · 云南古城任务日志',
    title: 'A Special Holiday Mission (初一过去时 + U1 不定代词)',
    template:
      'Last summer, I {{1}} (go) to an ancient town in Yunnan with my family. On the first morning, we climbed a green hill and the view was so {{2}} (wonder) that it took my breath away. Everything in the town {{3}} (look) peaceful and clean. After lunch, we walked along {{4}} old stone street and tasted steamed chicken soup. Did we buy {{5}} (something) special? Yes! I bought a handmade scarf {{6}} my grandma. It was the best trip ever!',
    blanks: [
      { index: 1, baseWord: 'go', acceptedAnswers: ['went'], displayAnswer: 'went', formula: 'Last summer 标志一般过去时：go → went！' },
      { index: 2, baseWord: 'wonder', acceptedAnswers: ['wonderful'], displayAnswer: 'wonderful', formula: 'was so 后接形容词：wonder → wonderful！' },
      { index: 3, baseWord: 'look', acceptedAnswers: ['looked'], displayAnswer: 'looked', formula: '全文叙述去年暑假，主从时态一致用过去式 looked！' },
      { index: 4, acceptedAnswers: ['an'], displayAnswer: 'an', formula: '无提示冠词填空：old 以元音音素 /əʊ/ 开头 → an！' },
      { index: 5, baseWord: 'something', acceptedAnswers: ['anything'], displayAnswer: 'anything', formula: '疑问句中 something 变 anything！' },
      { index: 6, acceptedAnswers: ['for'], displayAnswer: 'for', formula: '固定搭配：buy sth. for sb.（给某人买某物）！' },
    ],
  },
  {
    id: 'pg-u34',
    sector: 'U4',
    codename: '电码修复 · 比较级与最高级生态报',
    title: 'Amazing Partners in Nature (U3 比较级 + U4 最高级)',
    template:
      'Nature is full of surprises. The blue whale is the {{1}} (large) animal on Earth, while the cheetah runs much {{2}} (fast) than any other land animal. However, tiny bees are just {{3}} important as giant whales! Bees play a key role in {{4}} (help) plants grow fruit and vegetables. Without them, there would be {{5}} (little) food for humans. Let’s protect every living creature, because one of the {{6}} (good) ways to save ourselves is to save nature.',
    blanks: [
      { index: 1, baseWord: 'large', acceptedAnswers: ['largest'], displayAnswer: 'largest', formula: 'the + 最高级 + 范围 on Earth：large → largest！' },
      { index: 2, baseWord: 'fast', acceptedAnswers: ['faster'], displayAnswer: 'faster', formula: 'much + 比较级 + than：fast → faster！' },
      { index: 3, acceptedAnswers: ['as'], displayAnswer: 'as', formula: '无提示原级比较结构：as + adj. + as（和……一样）！' },
      { index: 4, baseWord: 'help', acceptedAnswers: ['helping'], displayAnswer: 'helping', formula: 'play a role in + V-ing（介词 in 后加 ing）！' },
      { index: 5, baseWord: 'little', acceptedAnswers: ['less'], displayAnswer: 'less', formula: 'food 不可数，little 的比较级为 less！' },
      { index: 6, baseWord: 'good', acceptedAnswers: ['best'], displayAnswer: 'best', formula: 'one of the + 最高级 + 复数名词：good → best！' },
    ],
  },
  {
    id: 'pg-u78',
    sector: 'U8',
    codename: '电码修复 · 2046 未来蓝图',
    title: 'My Plan for Tomorrow (U6 计划 + U7 将来时 + U8 if 主将从现)',
    template:
      'What will our life be like in 20 years? I believe there will {{1}} (be) more green parks and {{2}} (few) fuel cars in Beijing. As for me, I am going to teach {{3}} (I) robotics and improve my English every day. If I {{4}} (stick) to my 60-minute daily plan, I will enter my dream international high school! My teacher says, "{{5}} you never give up, nothing is impossible." I am really looking forward to {{6}} (see) a brighter future!',
    blanks: [
      { index: 1, baseWord: 'be', acceptedAnswers: ['be'], displayAnswer: 'be', formula: 'There will be 句型：will 后接动词原形 be（绝不能填 have）！' },
      { index: 2, baseWord: 'few', acceptedAnswers: ['fewer'], displayAnswer: 'fewer', formula: 'cars 为可数名词复数，对应 more green parks 用比较级 fewer！' },
      { index: 3, baseWord: 'I', acceptedAnswers: ['myself'], displayAnswer: 'myself', formula: 'teach oneself（自学）→ I 变反身代词 myself！' },
      { index: 4, baseWord: 'stick', acceptedAnswers: ['stick'], displayAnswer: 'stick', formula: 'if 条件状语从句“主将从现”：从句用一般现在时 stick！' },
      { index: 5, acceptedAnswers: ['if'], displayAnswer: 'If', formula: '无提示连词：表示条件“如果永不放弃”，句首填 If！' },
      { index: 6, baseWord: 'see', acceptedAnswers: ['seeing'], displayAnswer: 'seeing', formula: 'look forward to + V-ing（to 是介词，海淀压轴必考点）！' },
    ],
  },
];

// ============================================================================
// 4. HAIDIAN TASK-BASED READING: 阅读短文回答问题 / 阅读表达 (10分核心大题)
// ============================================================================
export const READING_EXPR_MISSIONS: ReadingExprMission[] = [
  {
    id: 're-1',
    sector: 'U6',
    codename: '总控问询 · 海淀阅读表达 10 分实测（微习惯）',
    title: 'The Power of Small Daily Habits (2分×3 + 4分开放思辨)',
    paragraphs: [
      'Many middle school students make big study plans at the start of a new term, such as memorizing 100 words every night. However, most of them give up within two weeks because the goal feels too heavy.',
      'Researchers at a university in Beijing found a much smarter way called "Micro-Habits." Instead of studying for three exhausting hours at once, students break their work into fun 15-minute missions—like spelling 8 words or listening to one short dialogue.',
      'Even better, when students link a small reward to finishing each mission, their brains release dopamine and start enjoying the process. Over 30 days, those small 15-minute steps add up to huge progress before final exams.',
    ],
    glossary: [
      { word: 'exhausting', zh: '令人精疲力竭的' },
      { word: 'micro-habit', zh: '微习惯' },
      { word: 'dopamine', zh: '多巴胺（快乐激励信号）' },
    ],
    questions: [
      {
        id: 're-1-q1',
        points: 2,
        prompt: '1. Why do most students give up their big study plans within two weeks? (2分)',
        requiredKeywords: ['goal', 'heavy', 'too'],
        sampleAnswer: 'Because the goal feels too heavy.',
        rubricZh: '海淀采分点：用 Because 开头，包含 "the goal feels too heavy"（原文第1段末句直取！）。',
      },
      {
        id: 're-1-q2',
        points: 2,
        prompt: '2. What is the smarter method found by researchers called? (2分)',
        requiredKeywords: ['micro', 'habit'],
        sampleAnswer: 'It is called "Micro-Habits."',
        rubricZh: '海淀采分点：定位第2段引号词 Micro-Habits，完整句回答更稳妥！',
      },
      {
        id: 're-1-q3',
        points: 2,
        prompt: '3. How long is each fun mission in the Micro-Habits method? (2分)',
        requiredKeywords: ['15', 'fifteen'],
        sampleAnswer: '15 minutes (Fifteen minutes).',
        rubricZh: '海淀采分点：精准提取数字 15 minutes。',
      },
      {
        id: 're-1-q4',
        points: 4,
        isOpenEnded: true,
        prompt: '4. Would you like to try "Micro-Habits" before your final exam? Why or why not? (4分 · 海淀压轴开放题 / 国际高中思辨衔接)',
        requiredKeywords: ['yes', 'no', 'because', 'help', 'easy', 'fun', 'progress', 'habit', 'study'],
        sampleAnswer: 'Yes, I would. Because breaking big tasks into 15-minute missions makes studying less stressful and helps me stick to my plan every day.',
        rubricZh: '海淀 4 分满分公式：① 明确亮观点（Yes, I would. / No, I wouldn’t.）② 用 Because / First... Second... 给出 1-2 条合乎逻辑的英文理由（不少于 12 词）！',
      },
    ],
  },
  {
    id: 're-2',
    sector: 'U7',
    codename: '总控问询 · 海淀阅读表达 10 分实测（AI 时代学习）',
    title: 'Will AI Replace Human Teachers? (2分×3 + 4分开放思辨)',
    paragraphs: [
      'In recent years, AI learning tools have become popular in Beijing schools. They can check grammar mistakes in seconds and generate personalized word lists for every student.',
      'Some people worry that AI robots might replace human teachers in the future. Yet most education experts disagree. While AI is great at giving quick answers, it cannot feel a student’s nervousness before a test or celebrate a breakthrough with a real smile.',
      'In fact, the best classrooms of tomorrow will combine both. AI will handle boring repetition and instant feedback, so human teachers will have more time to inspire creativity, teamwork, and critical thinking.',
    ],
    glossary: [
      { word: 'personalized', zh: '个性化的' },
      { word: 'breakthrough', zh: '突破' },
      { word: 'inspire', zh: '激发；鼓舞' },
    ],
    questions: [
      {
        id: 're-2-q1',
        points: 2,
        prompt: '1. What can AI learning tools do in seconds according to Paragraph 1? (2分)',
        requiredKeywords: ['grammar', 'mistakes', 'check'],
        sampleAnswer: 'They can check grammar mistakes in seconds.',
        rubricZh: '海淀采分点：定位第1段第2句 check grammar mistakes in seconds。',
      },
      {
        id: 're-2-q2',
        points: 2,
        prompt: '2. Do most education experts agree that AI will replace human teachers? (2分)',
        requiredKeywords: ['no', 'disagree', 'don’t', "don't", 'not'],
        sampleAnswer: 'No, they don’t. (Most education experts disagree.)',
        rubricZh: '海淀一般疑问句铁律：先明确答 No, they don’t! 再可补充 disagree。',
      },
      {
        id: 're-2-q3',
        points: 2,
        prompt: '3. What will human teachers have more time to inspire in the classrooms of tomorrow? (2分)',
        requiredKeywords: ['creativity', 'teamwork', 'thinking'],
        sampleAnswer: 'Creativity, teamwork, and critical thinking.',
        rubricZh: '海淀采分点：第3段末句三项并列写出至少两项即可得满 2 分！',
      },
      {
        id: 're-2-q4',
        points: 4,
        isOpenEnded: true,
        prompt: '4. Do you think teenagers should use AI tools to help with English learning? Why or why not? (4分 · 开放思辨)',
        requiredKeywords: ['yes', 'no', 'because', 'fast', 'check', 'think', 'lazy', 'learn', 'practice'],
        sampleAnswer: 'Yes, I think so. Because AI tools can give instant feedback on my spelling and pronunciation, as long as I still think independently and do not copy answers.',
        rubricZh: '海淀 & 国际高中高分公式：立场清晰（Yes/No）+ 连接词（Because / First / However）+ 辩证视角（善用反馈但不抄答案）直接稳拿 4/4！',
      },
    ],
  },
];

/** Grade a Haidian written answer (Listening Answer or Reading Expression Q1-Q4) */
export function evaluateHaidianAnswer(
  userText: string,
  requiredKeywords: string[],
  isOpenEnded = false
): { passed: boolean; scoreRatio: number; feedback: string } {
  const clean = userText.trim().toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);

  if (clean.length < 2) {
    return {
      passed: false,
      scoreRatio: 0,
      feedback: '请输入英文回答（哪怕先写核心关键词短语，别留空！）',
    };
  }

  if (isOpenEnded) {
    const hasStance = /\b(yes|no|i would|i wouldn't|i think|i agree|i disagree|sure|definitely)\b/i.test(clean);
    const hasReason = /\b(because|so|first|second|help|helps|make|makes|can|will|improve|good|useful|fun|easy|important)\b/i.test(clean);
    const enoughWords = words.length >= 9;

    if (hasStance && hasReason && enoughWords) {
      return {
        passed: true,
        scoreRatio: 1,
        feedback: `满分思路（4/4）！观点清晰 + 含因果理由链（${words.length} 词），完全达到海淀期末 & 国际高中思辨标准！`,
      };
    }
    if ((hasStance || hasReason) && words.length >= 5) {
      return {
        passed: true,
        scoreRatio: 0.75,
        feedback: `达标（3/4）！${!hasStance ? '建议开头先亮观点（Yes, I would.）' : '建议补上 Because + 具体理由凑足 12 词冲满分！'}`,
      };
    }
    return {
      passed: false,
      scoreRatio: 0.25,
      feedback: '4分开放题不能只写一两个词！请用「Yes/No + Because + 完整理由（至少9词）」补全再提交！',
    };
  }

  // Fact-extraction rubric (match at least one core keyword or >= 50% when multiple required)
  const hitCount = requiredKeywords.filter((kw) => clean.includes(kw.toLowerCase())).length;
  const needed = requiredKeywords.length <= 2 ? 1 : Math.min(2, requiredKeywords.length);

  if (hitCount >= needed) {
    return {
      passed: true,
      scoreRatio: 1,
      feedback: '采分点精准命中（2/2）！海淀阅卷最爱这种干净准确的关键词答语！',
    };
  }
  return {
    passed: false,
    scoreRatio: 0,
    feedback: '未命中核心采分关键词！请回听/回看原文定位细节，参照提示修正后再提交！',
  };
}
