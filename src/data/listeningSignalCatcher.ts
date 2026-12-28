/**
 * v20 K1-K12 Full-Term Listening Signal-Word Catcher Bank (`sc-01` .. `sc-30`)
 * - 30 high-impact drills (5 drills × 6 core listening traps) across ALL grade bands:
 *   - 6 Primary (G1-G6) everyday school/family drills (`gradeBand: 'primary'`, rec speed 0.85x)
 *   - 18 Junior (G7-G9) core drills split evenly across Midterm (9) & Final (9) (`gradeBand: 'junior'`, rec speed 1.0x)
 *   - 6 Senior (G10-G12) academic inference/attitude drills (`gradeBand: 'senior'`, rec speed 1.05x)
 * - Balanced 15 US + 15 UK Neural Voices & 15 Midterm + 15 Final term scopes.
 * - Strictly zero system emojis, zero child-facing exam jargon, zero third-party IP.
 */

export type SignalCatcherTrapType =
  | 'teens_vs_tens'
  | 'time_conversion'
  | 'price_change'
  | 'day_month_trap'
  | 'twist_reversal'
  | 'speaker_place_infer';

export type SignalCatcherGradeBand = 'primary' | 'junior' | 'senior';

export type SignalCatcherTermScope = 'midterm' | 'final';

export interface SignalCatcherTurn {
  speaker: 'M' | 'F' | 'N';
  name: string;
  text: string;
  zh: string;
  role: 'evidence' | 'distractor' | 'context';
}

export interface ConnectedSpeechTip {
  phrase: string;
  soundsLike: string;
  noteZh: string;
}

export interface SignalCatcherDrill {
  id: string;
  trapType: SignalCatcherTrapType;
  trapLabel: string;
  unitId: string;
  gradeBand: SignalCatcherGradeBand;
  examScope: SignalCatcherTermScope;
  accent: 'US' | 'UK';
  title: string;
  dialogueTurns: SignalCatcherTurn[];
  blankTurnIndex: number;
  blankSentenceEn: string;
  blankSentenceZh: string;
  signalChoices: [string, string, string, string];
  correctIndex: number;
  connectedSpeechTips: ConnectedSpeechTip[];
  trapExplainZh: string;
}

export function getRecommendedSpeedForGradeBand(gradeBand: SignalCatcherGradeBand): number {
  if (gradeBand === 'primary') return 0.85;
  if (gradeBand === 'senior') return 1.05;
  return 1.0;
}

export const SIGNAL_CATCHER_TRAP_META: Record<
  SignalCatcherTrapType,
  { label: string; shortLabel: string; tipZh: string }
> = {
  teens_vs_tens: {
    label: '十几 vs 几十辨音',
    shortLabel: '数字辨音',
    tipZh: '-teen 重音在后且元音拉长（thir-TEEN）；-ty 重音在前且短促轻读（THIR-ty）。',
  },
  time_conversion: {
    label: '时间换算',
    shortLabel: '时间换算',
    tipZh: '听清 past（过）/ to（差）/ quarter（15分）与 early/later 加减运算，边听边记数字！',
  },
  price_change: {
    label: '价格找零',
    shortLabel: '价格找零',
    tipZh: '区分单价、半价、满减与实付/找零，务必听完最后一轮结算！',
  },
  day_month_trap: {
    label: '星期日期',
    shortLabel: '星期日期',
    tipZh: '提防“原定日期 vs 改期日期”或“报名截止 vs 活动当天”的双日期混淆！',
  },
  twist_reversal: {
    label: '转折反转',
    shortLabel: '转折反转',
    tipZh: '一听见 but / however / actually / instead，前面的选项大概率被推翻，答案在后半句！',
  },
  speaker_place_infer: {
    label: '场景推断',
    shortLabel: '场景推断',
    tipZh: '抓高频场景关键词（如 student card / less ice / boarding pass）瞬间锁定地点与身份！',
  },
};

export const SIGNAL_CATCHER_DRILLS: SignalCatcherDrill[] = [
  // ==================== 1. 十几 vs 几十辨音 (sc-01 .. sc-04) ====================
  {
    id: 'sc-01',
    trapType: 'teens_vs_tens',
    trapLabel: '十几 vs 几十辨音',
    unitId: 'G7',
    gradeBand: 'primary',
    examScope: 'midterm',
    accent: 'US',
    title: '校门口公交线路辨音',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Lily',
        text: 'Excuse me, does Bus 30 go to the city park?',
        zh: '打扰一下，30 路公交车去城市公园吗？',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Tom',
        text: 'No, take Bus 13 at Stop B. The ride is thirty minutes.',
        zh: '不是哦，在 B 站坐 13 路，车程三十分钟。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Lily',
        text: 'Thank you! Bus 13 at Stop B.',
        zh: '谢谢！在 B 站坐 13 路。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Lily should take ___ at Stop B to go to the city park.',
    blankSentenceZh: '莉莉应该在 B 站乘坐 ___ 路去城市公园。',
    signalChoices: ['Bus 13', 'Bus 30', 'Bus 3', 'Bus 31'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'Bus 13 / thirty', soundsLike: 'thir-TEEN vs THIR-dy', noteZh: 'thirteen 重音在后拉长；thirty 重音在前短促' },
      { phrase: 'at Stop B', soundsLike: 'ət-stop-BEE', noteZh: '介词 at 轻读，快速锁定关键站台与车次' },
    ],
    trapExplainZh: '对话先出现干扰问句 Bus 30 与耗时 thirty minutes，真正去城市公园的是重音在后的 Bus 13！',
  },
  {
    id: 'sc-02',
    trapType: 'teens_vs_tens',
    trapLabel: '十几 vs 几十辨音',
    unitId: 'U1',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '古地图特展数量核对',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Noah',
        text: 'Look at this museum hall! Are there fifty ancient star maps on display?',
        zh: '看这个博物馆展厅！这里展出了五十幅古星图吗？',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Clara',
        text: 'Fifty is the total number of items in the room. Only fifteen of them are ancient star maps.',
        zh: '五十是整个展厅的展品总数，其中只有十五幅是古星图。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Noah',
        text: 'Aha, fifteen star maps and thirty-five brass compasses!',
        zh: '啊哈，十五幅星图加三十五只黄铜指南针！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'There are ___ ancient star maps on display in the hall.',
    blankSentenceZh: '展厅里一共展出了 ___ 幅古星图。',
    signalChoices: ['50', '15', '35', '55'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'fifteen of them', soundsLike: 'fif-TEEN-əv-ðəm', noteZh: 'of 弱读为 /əv/ 并与 fifteen 连读' },
      { phrase: 'on display', soundsLike: 'on-dis-PLAY', noteZh: '短语整体重音落在 display 上' },
    ],
    trapExplainZh: '英音清晰区分 FIF-ty（50，展品总数）与 fif-TEEN（15，古星图数量），听准重音位置再锁定答案。',
  },
  {
    id: 'sc-03',
    trapType: 'teens_vs_tens',
    trapLabel: '十几 vs 几十辨音',
    unitId: 'U3',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'US',
    title: '新馆借阅时长播报',
    dialogueTurns: [
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Welcome to the West Wing Reading Hall, which now offers forty quiet study desks.',
        zh: '欢迎来到西翼阅读厅，这里现提供四十张安静自习桌。',
        role: 'distractor',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Students may borrow illustrated science guides and keep each book for fourteen days.',
        zh: '同学们可借阅科普插画指南，每本书可保留借阅十四天。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Please scan your student card before leaving the front desk.',
        zh: '离开前台前请记得扫描学生卡。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Students may keep each borrowed science guide for ___ days.',
    blankSentenceZh: '同学们借阅的科普指南可以保留 ___ 天。',
    signalChoices: ['40', '4', '14', '24'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'forty / fourteen', soundsLike: 'FOR-dy vs four-TEEN', noteZh: '美音 forty 中间 t 轻浊化，fourteen 重音落在 teen' },
      { phrase: 'keep each book', soundsLike: 'kee-peach-book', noteZh: 'keep 尾音 p 与 each 元音自然连读' },
    ],
    trapExplainZh: 'forty（40）指的是自习桌数量，而借阅天数是重音靠后且带鼻音 -n 的 fourteen（14）天。',
  },
  {
    id: 'sc-04',
    trapType: 'teens_vs_tens',
    trapLabel: '十几 vs 几十辨音',
    unitId: 'U7',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '太阳能模型车数量确认',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Hannah',
        text: 'Did eighty students come to watch our solar car demonstration yesterday?',
        zh: '昨天有八十名同学来观看我们的太阳能模型车展示吗？',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Owen',
        text: 'Yes, about eighty visitors came, and our club raced eighteen solar model cars on the track.',
        zh: '是的，大约来了八十位观众，我们社团在赛道上测试了十八辆太阳能模型车。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Hannah',
        text: 'Eighteen working solar cars—that is our best record yet!',
        zh: '十八辆能正常跑起来的太阳能车，这是我们至今最好的纪录！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The club raced ___ solar model cars on the track.',
    blankSentenceZh: '社团在赛道上一共测试了 ___ 辆太阳能模型车。',
    signalChoices: ['80', '8', '28', '18'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'eighty / eighteen', soundsLike: 'EI-tee vs ei-TEEN', noteZh: '英音 eighty 首音节重读清晰，eighteen 尾音 teen 拉长' },
      { phrase: 'came and our', soundsLike: 'kame-ən-our', noteZh: 'and 弱读成 /ən/ 串联前后词' },
    ],
    trapExplainZh: 'eighty（80）是到场观众人数，模型车数量是尾音重读的 eighteen（18）辆。',
  },

  // ==================== 2. 时间换算 (sc-05 .. sc-08) ====================
  {
    id: 'sc-05',
    trapType: 'time_conversion',
    trapLabel: '时间换算',
    unitId: 'G7',
    gradeBand: 'primary',
    examScope: 'midterm',
    accent: 'US',
    title: '动物故事片提前集合',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Ben',
        text: 'Does the panda movie start at nine o’clock?',
        zh: '熊猫电影是九点整开始吗？',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Amy',
        text: 'Yes, at nine. Let us meet fifteen minutes early at the school gate.',
        zh: '是的，九点开始。我们提前十五分钟在校门口集合吧。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Ben',
        text: 'Great! See you at a quarter to nine.',
        zh: '太好了！八点四十五见。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Ben and Amy will meet at the school gate at ___.',
    blankSentenceZh: '本和艾米将在 ___ 于校门口集合。',
    signalChoices: ['8:45', '9:00', '9:15', '8:15'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'a quarter to nine', soundsLike: 'ə-KWOR-der-tə-nine', noteZh: 'quarter to nine = 差一刻到九点 = 8:45' },
      { phrase: 'fifteen minutes early', soundsLike: 'fif-TEEN-MI-nits-UR-li', noteZh: '听到 early 做减法：9:00 减 15 分 = 8:45' },
    ],
    trapExplainZh: '9:00 是电影开场时间（干扰项），提前 15 分钟即 a quarter to nine，正确集合时间是 8:45。',
  },
  {
    id: 'sc-06',
    trapType: 'time_conversion',
    trapLabel: '时间换算',
    unitId: 'U2',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '志愿大巴顺延发车',
    dialogueTurns: [
      {
        speaker: 'N',
        name: 'Coordinator',
        text: 'Good morning, park volunteers! Here is a quick timing update for our shuttle bus.',
        zh: '各位公园志愿者早上好！这里有一条关于接驳大巴的时间更新。',
        role: 'context',
      },
      {
        speaker: 'N',
        name: 'Coordinator',
        text: 'We originally planned to leave at half past seven, but due to light fog we will leave twenty minutes later.',
        zh: '我们原计划七点半出发，但因晨雾稍浓，我们将推迟二十分钟发车。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Coordinator',
        text: 'Please gather calmly at Gate 2 with your water bottles.',
        zh: '请带上水壶在 2 号门从容集合。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The volunteer shuttle bus will actually depart at ___.',
    blankSentenceZh: '志愿者接驳大巴实际将于 ___ 发车。',
    signalChoices: ['7:10', '7:50', '7:30', '8:00'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'half past seven', soundsLike: 'haaf-paast-SE-vən', noteZh: '英音 half past seven 意为 7:30' },
      { phrase: 'twenty minutes later', soundsLike: 'TWEN-ti-MI-nits-LEI-tə', noteZh: '听到 later 立刻做加法：7:30 + 20分 = 7:50' },
    ],
    trapExplainZh: '原定 half past seven（7:30）+ 推迟 twenty minutes later（+20 分钟）= 7:50。切忌把 7:30 当最终答案！',
  },
  {
    id: 'sc-07',
    trapType: 'time_conversion',
    trapLabel: '时间换算',
    unitId: 'U4',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'US',
    title: '木工滑翔机工坊时长',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Grace',
        text: 'How long is Saturday’s wooden glider workshop, Lucas?',
        zh: '卢卡斯，周六的木质滑翔机工坊有多长时间？',
        role: 'context',
      },
      {
        speaker: 'M',
        name: 'Lucas',
        text: 'It runs from two fifteen to three forty-five in the afternoon.',
        zh: '从下午两点十五分一直到三点四十五分。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Grace',
        text: 'Nice! That leaves plenty of time to test our wings outside afterwards.',
        zh: '太棒了！结束后还有充足的时间去户外试飞。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The wooden glider workshop lasts for ___.',
    blankSentenceZh: '木质滑翔机工坊一共持续 ___。',
    signalChoices: ['1 hour', '2 hours', '1 hour 30 minutes', '45 minutes'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'from two fifteen to', soundsLike: 'frəm-two-fif-TEEN-tə', noteZh: 'from 和 to 在句中均弱读，紧抓起止数字 2:15 与 3:45' },
      { phrase: 'three forty-five', soundsLike: 'three-FOR-dy-five', noteZh: '3:45 - 2:15 = 1 小时 30 分钟' },
    ],
    trapExplainZh: '起止时间 2:15 到 3:45：3:45 减去 2:15 等于 1 小时 30 分钟（one and a half hours）。',
  },
  {
    id: 'sc-08',
    trapType: 'time_conversion',
    trapLabel: '时间换算',
    unitId: 'U8',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '高铁站候车倒计时',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Ben',
        text: 'What time is it now? I hope we are not late for the ten twenty train to Suzhou.',
        zh: '现在几点了？希望我们没误了十点二十去苏州的火车。',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Chloe',
        text: 'Relax, it is only nine fifty-five. We can grab two warm buns before boarding.',
        zh: '放轻松，现在才九点五十五。上车前我们还能买两个热包子。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Ben',
        text: 'Great! Let us walk over to Platform 6 right after that.',
        zh: '太好了！买完我们就直接去 6 号站台。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Ben and Chloe still have ___ before the train leaves.',
    blankSentenceZh: '离火车发车，本和克洛伊还有 ___ 的时间。',
    signalChoices: ['15 minutes', '20 minutes', '35 minutes', '25 minutes'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'ten twenty', soundsLike: 'ten-TWEN-ti', noteZh: '发车时刻 10:20' },
      { phrase: 'nine fifty-five', soundsLike: 'nine-FIF-ti-five', noteZh: '跨整点速算：9:55 到 10:00 是 5 分，再加 20 分 = 25 分钟' },
    ],
    trapExplainZh: '跨整点时间换算：从 9:55 到 10:00 有 5 分钟，再加上 10:00 到 10:20 的 20 分钟，合计 25 分钟。',
  },

  // ==================== 3. 价格找零 (sc-09 .. sc-12) ====================
  {
    id: 'sc-09',
    trapType: 'price_change',
    trapLabel: '价格找零',
    unitId: 'G7',
    gradeBand: 'primary',
    examScope: 'midterm',
    accent: 'US',
    title: '可爱书签周末特惠找零',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Sam',
        text: 'How much are these cute panda bookmarks? I want two, please.',
        zh: '这些可爱的熊猫书签多少钱？我想要两枚。',
        role: 'context',
      },
      {
        speaker: 'F',
        name: 'Clerk',
        text: 'One is twelve yuan, but today two bookmarks are twenty yuan.',
        zh: '一枚十二元，不过今天两枚特惠只要二十元。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Sam',
        text: 'Great! Here is fifty yuan.',
        zh: '太好了！给你五十元。',
        role: 'evidence',
      },
    ],
    blankTurnIndex: 2,
    blankSentenceEn: 'Sam should get ___ back from the clerk.',
    blankSentenceZh: '店员应该找给山姆 ___ 元零钱。',
    signalChoices: ['30 yuan', '26 yuan', '20 yuan', '38 yuan'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'two bookmarks are twenty', soundsLike: 'two-BUK-maarks-ə-TWEN-dy', noteZh: '直接抓两枚打包特惠价 20 元' },
      { phrase: 'Here is fifty yuan', soundsLike: 'hiə-riz-FIF-dy-yuan', noteZh: '付 50 元找零：50 - 20 = 30 元' },
    ],
    trapExplainZh: '别按原价 12×2=24 元去算（会误选 26 元）！特惠两枚 20 元，付 50 元，找零 50 - 20 = 30 元。',
  },
  {
    id: 'sc-10',
    trapType: 'price_change',
    trapLabel: '价格找零',
    unitId: 'U3',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '天文馆学生半价票核算',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Maya',
        text: 'Two student tickets for the Mars dome show, please. How much is each ticket?',
        zh: '请给我两张火星天象厅的学生票。每张票多少钱？',
        role: 'context',
      },
      {
        speaker: 'M',
        name: 'Staff',
        text: 'Adult tickets are thirty-six yuan each, and students enjoy half price.',
        zh: '成人票每张三十六元，学生享受半价优惠。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Maya',
        text: 'Great, here are our two student cards!',
        zh: '太好了，这是我们的两张学生证！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Maya will pay ___ in total for the two student tickets.',
    blankSentenceZh: '玛雅买这两张学生票一共需要支付 ___ 元。',
    signalChoices: ['18 yuan', '36 yuan', '72 yuan', '54 yuan'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'half price', soundsLike: 'haaf-PRAIS', noteZh: '听到 half price 立刻除以 2（36 ÷ 2 = 18 元/张）' },
      { phrase: 'two student tickets', soundsLike: 'two-STJU-dənt-TI-kits', noteZh: '问的是两张总价：18 × 2 = 36 元！' },
    ],
    trapExplainZh: '单张学生半价是 36 ÷ 2 = 18 元，但玛雅买了两张（two student tickets），总价 = 18 × 2 = 36 元！',
  },
  {
    id: 'sc-11',
    trapType: 'price_change',
    trapLabel: '价格找零',
    unitId: 'U5',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'US',
    title: '文具社团卡满减结算',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Noah',
        text: 'I want this grid notebook and a pack of blue gel pens, please.',
        zh: '你好，我要这本方格笔记本和一盒蓝色中性笔。',
        role: 'context',
      },
      {
        speaker: 'F',
        name: 'Cashier',
        text: 'The notebook is fifteen yuan and the gel pens are nine yuan.',
        zh: '笔记本十五元，中性笔九元。',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Cashier',
        text: 'Oh, you have a campus reading card! That takes four yuan off your bill today.',
        zh: '哦，你有校园阅读卡！今天账单直接减免四元。',
        role: 'evidence',
      },
    ],
    blankTurnIndex: 2,
    blankSentenceEn: 'With his campus reading card, Noah will pay ___ in total.',
    blankSentenceZh: '使用校园阅读卡优惠后，诺亚一共要付 ___ 元。',
    signalChoices: ['24 yuan', '19 yuan', '20 yuan', '15 yuan'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'takes four yuan off', soundsLike: 'takes-for-yuan-OFF', noteZh: 'take ... off 表示“减免/立减”' },
      { phrase: 'fifteen and nine', soundsLike: 'fif-TEEN-ən-nine', noteZh: '先加后减：15 + 9 = 24，再减 4 = 20 元' },
    ],
    trapExplainZh: '商品原总价为 15 + 9 = 24 元（常见干扰项），校园阅读卡立减 4 元，最终实付 24 - 4 = 20 元。',
  },
  {
    id: 'sc-12',
    trapType: 'price_change',
    trapLabel: '价格找零',
    unitId: 'U6',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '课后烘焙屋组合点单',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Clara',
        text: 'May I have three oat muffins and one cup of warm lemon tea, please?',
        zh: '你好，请给我三个燕麦松饼和一杯热柠檬茶。',
        role: 'context',
      },
      {
        speaker: 'M',
        name: 'Baker',
        text: 'Certainly! Each oat muffin is six yuan, and the warm lemon tea is eight yuan.',
        zh: '好的！燕麦松饼每个六元，热柠檬茶一杯八元。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Clara',
        text: 'Lovely, please pack the muffins in a paper bag.',
        zh: '太好了，松饼请帮我装进纸袋里。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Clara’s order comes to ___ altogether.',
    blankSentenceZh: '克拉拉的这份点单总共是 ___ 元。',
    signalChoices: ['14 yuan', '18 yuan', '24 yuan', '26 yuan'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'three oat muffins', soundsLike: 'three-out-MU-finz', noteZh: '抓住数量 three × 单价 6 元 = 18 元' },
      { phrase: 'six yuan and eight', soundsLike: 'six-yuan-ən-eit', noteZh: '再加柠檬茶 8 元：18 + 8 = 26 元' },
    ],
    trapExplainZh: '别忘了乘以数量！3 个松饼 = 3 × 6 = 18 元，加上 1 杯 8 元柠檬茶，总计 18 + 8 = 26 元。',
  },

  // ==================== 4. 星期日期 (sc-13 .. sc-16) ====================
  {
    id: 'sc-13',
    trapType: 'day_month_trap',
    trapLabel: '星期日期',
    unitId: 'G7',
    gradeBand: 'primary',
    examScope: 'final',
    accent: 'US',
    title: '班级草坪野餐顺延通知',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Mia',
        text: 'Today is Tuesday. Is our class picnic still on Thursday?',
        zh: '今天是星期二。我们班的野餐还是在星期四吗？',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Jack',
        text: 'Ms. Wang moved it one day later because of music practice.',
        zh: '王老师因为音乐排练把它往后推迟了一天。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Mia',
        text: 'Yay! That day will be sunny and warm.',
        zh: '耶！那天正好晴朗温暖。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The class picnic will now take place on ___.',
    blankSentenceZh: '班级野餐现在改在 ___ 举行。',
    signalChoices: ['Friday', 'Thursday', 'Tuesday', 'Wednesday'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'one day later', soundsLike: 'wun-dei-LEI-dər', noteZh: '原定 Thursday 往后顺延一天 → Friday' },
      { phrase: 'because of music', soundsLike: 'bi-KO-zəv-MYOO-zik', noteZh: 'because 尾音与 of 顺滑连读' },
    ],
    trapExplainZh: '对话先给今天 Tuesday 与原定 Thursday，顺延一天（one day later）后实际日期是 Friday！',
  },
  {
    id: 'sc-14',
    trapType: 'day_month_trap',
    trapLabel: '星期日期',
    unitId: 'U1',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '绿创科学节开幕与截止日',
    dialogueTurns: [
      {
        speaker: 'N',
        name: 'Host',
        text: 'Calling all young inventors! Registration for the Green Science Fair closes on October 8th.',
        zh: '各位小小发明家请注意！绿创科学节的报名将于 10 月 8 日截止。',
        role: 'distractor',
      },
      {
        speaker: 'N',
        name: 'Host',
        text: 'The official fair itself opens four days later on October 12th in the main courtyard.',
        zh: '科学节正展将在四天后于 10 月 12 日在主庭院正式开幕。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Host',
        text: 'Bring your team badge and eco-project poster early!',
        zh: '请提前带好你们的小队徽章和环保项目海报！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The Green Science Fair officially opens on ___.',
    blankSentenceZh: '绿创科学节将于 ___ 正式开幕。',
    signalChoices: ['October 8th', 'October 12th', 'October 4th', 'October 16th'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'closes on October 8th', soundsLike: 'CLOU-ziz-on-ok-TOU-bər-eith', noteZh: '先区分动作 closes（报名截止）vs opens（正式开幕）' },
      { phrase: 'four days later', soundsLike: 'for-deiz-LEI-tə', noteZh: '8 + 4 = 12，双重锁定 October 12th' },
    ],
    trapExplainZh: '10 月 8 日是报名截止日（closes），题目问的是开幕日（opens），对应 10 月 12 日（October 12th）。',
  },
  {
    id: 'sc-15',
    trapType: 'day_month_trap',
    trapLabel: '星期日期',
    unitId: 'U4',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'US',
    title: '水彩画社本周临时调课',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Lucas',
        text: 'Are we meeting for watercolor club this Wednesday as usual, Hannah?',
        zh: '汉娜，水彩画社这周还是像往常一样周三集合吗？',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Hannah',
        text: 'Usually Wednesday, yes, but this week only we moved it to Thursday because of the school sports day.',
        zh: '平时是周三没错，但仅限本周因为校园运动日，我们改到了周四。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Lucas',
        text: 'Good thing I asked! I will pack my brushes on Thursday morning.',
        zh: '幸好我问了一句！那我周四早上再装画笔。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'This week’s watercolor club meeting will be held on ___.',
    blankSentenceZh: '本周的水彩画社活动将在 ___ 举行。',
    signalChoices: ['Wednesday', 'Tuesday', 'Thursday', 'Friday'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'as usual', soundsLike: 'əz-YOO-zhu-əl', noteZh: 'as 弱读，遇到 as usual 要立刻警惕后面的 but 改期！' },
      { phrase: 'this week only', soundsLike: 'this-wee-KOUN-li', noteZh: '强调“仅限本周”的临时变动：Thursday' },
    ],
    trapExplainZh: 'Wednesday 是往常时间（usually），本题问的是本周（this week），因运动日临时改为 Thursday！',
  },
  {
    id: 'sc-16',
    trapType: 'day_month_trap',
    trapLabel: '星期日期',
    unitId: 'U7',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '春季植树与雨天备选日',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Grace',
        text: 'Our spring pine-planting trip is set for March 15th, with March 22nd as a rainy-day backup.',
        zh: '我们的春季植松之行定在 3 月 15 日，3 月 22 日作为雨天备选日。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Ethan',
        text: 'I just checked the weather chart—March 15th will be bright, sunny, and mild all day!',
        zh: '我刚查了天气图——3 月 15 日全天晴朗温暖！',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Grace',
        text: 'Awesome! Then we do not need the backup weekend at all.',
        zh: '太好了！那我们完全用不上备选周末了。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'The spring pine-planting trip will take place on ___.',
    blankSentenceZh: '春季植松之行将于 ___ 举行。',
    signalChoices: ['March 22nd', 'March 12th', 'March 25th', 'March 15th'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'set for March 15th', soundsLike: 'set-fə-maach-fif-TEENTH', noteZh: '原定日期 3 月 15 日' },
      { phrase: 'do not need', soundsLike: 'doo-not-NEED', noteZh: '明确排除备选日 March 22nd，确认如期 3 月 15 日举办' },
    ],
    trapExplainZh: '虽然提到了备选日 March 22nd，但预报显示 15 日晴朗且明确说不需要备选日，故如期在 March 15th 举行！',
  },

  // ==================== 5. 转折反转 (sc-17 .. sc-20) ====================
  {
    id: 'sc-17',
    trapType: 'twist_reversal',
    trapLabel: '转折反转',
    unitId: 'U2',
    gradeBand: 'primary',
    examScope: 'final',
    accent: 'US',
    title: '刮风天气出行改乘地铁',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Leo',
        text: 'Are we riding our bikes to the zoo this afternoon, Lucy?',
        zh: '露西，我们今天下午还骑自行车去动物园吗？',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Lucy',
        text: 'I wanted to ride bikes, but it is too windy now. Let us take the subway instead.',
        zh: '我也原本想骑车的，但现在风太大了。我们改坐地铁吧。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Leo',
        text: 'Good idea! The subway is warm and fast.',
        zh: '好主意！地铁既暖和又快。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Because it is too windy, they decide to go by ___.',
    blankSentenceZh: '因为风太大，他们决定改乘 ___ 去动物园。',
    signalChoices: ['subway', 'bicycle', 'ferry', 'foot'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'wanted to, but', soundsLike: 'WAN-tid-tə-bət', noteZh: 'wanted to 表原打算，听到 but 立刻准备抓反转！' },
      { phrase: 'instead', soundsLike: 'in-STED', noteZh: '句尾 instead 强势锁定最终出行方式：subway' },
    ],
    trapExplainZh: '前句 riding bikes 是原计划（干扰项），转折词 but + instead 把出行方式彻底反转为 subway！',
  },
  {
    id: 'sc-18',
    trapType: 'twist_reversal',
    trapLabel: '转折反转',
    unitId: 'U3',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '社团报名临门反转',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Chloe',
        text: 'I heard you signed up for the school chess club this term, Ben!',
        zh: '本，听说你这学期报了学校的象棋社！',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Ben',
        text: 'I planned to join chess at first. However, after trying a mini glider test, I joined the robotics club instead.',
        zh: '我一开始确实打算加象棋社。不过试完迷你滑翔机测试后，我改加入了机器人社。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Chloe',
        text: 'That fits you! You always love taking gears apart.',
        zh: '太适合你了！你一向喜欢拆装齿轮。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Which club did Ben finally join this term? The ___.',
    blankSentenceZh: '本这学期最终加入了 ___。',
    signalChoices: ['chess club', 'robotics club', 'choir club', 'drama club'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'at first, however', soundsLike: 'ət-FURST / hau-E-və', noteZh: 'at first（起初）+ However（然而）是经典反转双信号！' },
      { phrase: 'taking gears apart', soundsLike: 'tei-king-giəz-ə-PAAT', noteZh: '前后语境再次印证机器人社' },
    ],
    trapExplainZh: 'at first 引出“起初想报象棋社”，However + instead 彻底推翻前意，最终加入的是 robotics club！',
  },
  {
    id: 'sc-19',
    trapType: 'twist_reversal',
    trapLabel: '转折反转',
    unitId: 'U5',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'US',
    title: '纪录片观后感大逆转',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Noah',
        text: 'Did you get bored during that two-hour bird migration documentary?',
        zh: '看那部两小时的候鸟迁徙纪录片时你觉得无聊了吗？',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Clara',
        text: 'I expected it to be slow, yet I actually found every story deeply inspiring!',
        zh: '我原本以为节奏会很慢，可实际上我觉得每个故事都特别鼓舞人心！',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Noah',
        text: 'Really? Then I will watch it with my family tonight.',
        zh: '真的吗？那我今晚也和家人一起看。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Clara actually found the bird migration documentary deeply ___.',
    blankSentenceZh: '克拉拉实际上觉得那部候鸟纪录片非常 ___。',
    signalChoices: ['boring', 'slow', 'inspiring', 'confusing'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'expected it to be', soundsLike: 'ik-SPEK-tid-it-tə-bi', noteZh: 'expected 表“原以为”，往往铺垫转折' },
      { phrase: 'yet I actually', soundsLike: 'ye-tai-AK-chə-li', noteZh: 'yet + actually 双重反转信号，后面紧跟真实态度 inspiring' },
    ],
    trapExplainZh: 'bored 和 slow 都是问句与原以为的干扰印象，转折词 yet + actually 引出克拉拉真实评价：inspiring！',
  },
  {
    id: 'sc-20',
    trapType: 'twist_reversal',
    trapLabel: '转折反转',
    unitId: 'U8',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '科技节展位临时迁移',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Hannah',
        text: 'Owen, let us carry our solar water-filter posters over to Booth B14.',
        zh: '欧文，咱们把太阳能净水器海报搬去 B14 展位吧。',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Owen',
        text: 'Wait! B14 had no power socket, so actually we were moved to Booth C06 right beside the fountain.',
        zh: '等等！B14 没有电源插座，所以我们实际上改到了喷泉旁的 C06 展位。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Hannah',
        text: 'Oh, C06 is even brighter and easier to spot!',
        zh: '哦，C06 更亮堂也更好找呢！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Hannah and Owen should carry their posters to Booth ___.',
    blankSentenceZh: '汉娜和欧文应该把海报搬到 ___ 展位。',
    signalChoices: ['B14', 'A04', 'B06', 'C06'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'Wait! B14 had no', soundsLike: 'WEIT / bee-for-TEEN-həd-nou', noteZh: '听到打断词 Wait! 立刻丢掉前面的 B14' },
      { phrase: 'actually we were moved', soundsLike: 'AK-chə-li-wi-wə-moovd', noteZh: 'actually 引出变更后的新位置 C06' },
    ],
    trapExplainZh: 'B14 因缺少电源插座已被取消，Wait! + so actually 明确宣布新展位为 C06。',
  },

  // ==================== 6. 场景推断 (sc-21 .. sc-24) ====================
  {
    id: 'sc-21',
    trapType: 'speaker_place_infer',
    trapLabel: '场景推断',
    unitId: 'G7',
    gradeBand: 'primary',
    examScope: 'final',
    accent: 'US',
    title: '轻声借绘本场景快判',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Staff',
        text: 'Hello! Please keep quiet and show your reading card at the desk.',
        zh: '你好！请保持安静，并在柜台出示你的借阅卡。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Tom',
        text: 'Sure. May I borrow these two picture books for two weeks?',
        zh: '好的。请问这两本图画书我可以借两周吗？',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Staff',
        text: 'Yes! Just put them in the return box when you finish.',
        zh: '可以的！读完投入还书箱就行。',
        role: 'context',
      },
    ],
    blankTurnIndex: 0,
    blankSentenceEn: 'Where is this conversation most likely taking place? ___.',
    blankSentenceZh: '这段对话最有可能发生在 ___。',
    signalChoices: ['In a library', 'In a supermarket', 'At a train station', 'In a gym'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'keep quiet', soundsLike: 'keep-KWAI-ət', noteZh: '保持安静 + reading card + borrow books = 图书馆铁证' },
      { phrase: 'return box', soundsLike: 'ri-TURN-boks', noteZh: '还书箱进一步锁定图书馆场景' },
    ],
    trapExplainZh: '全文没直接说出 library，但 keep quiet / reading card / borrow books / return box 四个信号词直指图书馆！',
  },
  {
    id: 'sc-22',
    trapType: 'speaker_place_infer',
    trapLabel: '场景推断',
    unitId: 'U2',
    gradeBand: 'junior',
    examScope: 'midterm',
    accent: 'UK',
    title: '街角饮品点单场景快判',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Server',
        text: 'Good afternoon! What can I make for you today?',
        zh: '下午好！今天想为您调制些什么？',
        role: 'context',
      },
      {
        speaker: 'M',
        name: 'Lucas',
        text: 'One warm honey oat milk with half sugar and a blueberry scone, please.',
        zh: '请给我一杯半糖热蜂蜜燕麦奶，再加一块蓝莓司康。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Server',
        text: 'Would you like that for here or to go?',
        zh: '请问堂食还是打包带走？',
        role: 'evidence',
      },
    ],
    blankTurnIndex: 2,
    blankSentenceEn: 'Where are the two speakers right now? ___.',
    blankSentenceZh: '两位说话人此刻身处 ___。',
    signalChoices: ['At a post office', 'At a cozy cafe', 'In a physics lab', 'At a bike shop'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'for here or to go', soundsLike: 'fə-HIə-or-tə-GOU', noteZh: '餐饮点单高频金句：堂食还是外带？' },
      { phrase: 'with half sugar', soundsLike: 'wið-HAAF-shu-gə', noteZh: '饮品甜度定制 + scone 烘焙点心锁定咖啡茶饮屋' },
    ],
    trapExplainZh: '抓取核心场景线索：honey oat milk / half sugar / blueberry scone / for here or to go → 街角温馨咖啡饮品屋！',
  },
  {
    id: 'sc-23',
    trapType: 'speaker_place_infer',
    trapLabel: '场景推断',
    unitId: 'U5',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'US',
    title: '城际出行广播场景快判',
    dialogueTurns: [
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Welcome aboard Express G108 bound for Hangzhou East. Please stow backpacks in the overhead rack.',
        zh: '欢迎乘坐开往杭州东站的 G108 次列车，请将背包放入头顶行李架。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Our next stop is Suzhou North, and hot drinking water is available between Car 4 and Car 5.',
        zh: '下一站苏州北站，4 号与 5 号车厢连接处提供热水。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Please keep phones on silent mode for a peaceful ride.',
        zh: '请将手机调至静音，共享安静旅途。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Where can listeners hear this announcement? ___.',
    blankSentenceZh: '听众最有可能在 ___ 听到这段广播。',
    signalChoices: ['In a museum hall', 'At a swimming pool', 'On a high-speed train', 'In a bookstore'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'Welcome aboard', soundsLike: 'WEL-kəm-ə-BORD', noteZh: '登车/登机专用欢迎语，后接 G108 与 Car 4/5 车厢' },
      { phrase: 'overhead rack', soundsLike: 'ou-vər-hed-RAK', noteZh: '行李架 + 车厢号 Car 4 瞬间锁定高铁列车' },
    ],
    trapExplainZh: '由 Express G108 / overhead rack / next stop Suzhou North / Car 4 and Car 5 四个特征词直接锁定高铁列车！',
  },
  {
    id: 'sc-24',
    trapType: 'speaker_place_infer',
    trapLabel: '场景推断',
    unitId: 'U6',
    gradeBand: 'junior',
    examScope: 'final',
    accent: 'UK',
    title: '山顶星空观测场景快判',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Guide',
        text: 'Good evening, everyone! Please keep white phone screens dim so our eyes stay adjusted to the night sky.',
        zh: '大家晚上好！请调暗白色手机屏幕，让眼睛保持适应夜空暗光。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Grace',
        text: 'Whoa, I can see Saturn’s golden rings clearly through this lens!',
        zh: '哇，透过这枚目镜我能清清楚楚看到土星的金色光环！',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Guide',
        text: 'Next we will rotate the dome slightly east to spot the bright winter stars.',
        zh: '接下来我们把圆顶稍微向东旋转，观测明亮的冬季星群。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Where are the guide and Grace right now? ___.',
    blankSentenceZh: '向导和格蕾丝此刻身处 ___。',
    signalChoices: ['In a bakery', 'At a bus stop', 'In a gym hall', 'At an observatory'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'adjusted to the night sky', soundsLike: 'ə-JUS-tid-tə-ðə-nait-SKAI', noteZh: '暗适应 + Saturn’s rings + lens + rotate the dome 铁定天文台' },
      { phrase: 'through this lens', soundsLike: 'throo-ðis-LENZ', noteZh: '目镜 lens 是望远镜观测的核心标志词' },
    ],
    trapExplainZh: '虽未直说 observatory，但 night sky / Saturn’s golden rings / lens / rotate the dome 均精准指向天文台！',
  },

  // ==================== 7. 高阶学术与推理扩展 (sc-25 .. sc-30, Senior G10-G12, 6 traps) ====================
  {
    id: 'sc-25',
    trapType: 'teens_vs_tens',
    trapLabel: '十几 vs 几十辨音',
    unitId: 'U1',
    gradeBand: 'senior',
    examScope: 'midterm',
    accent: 'UK',
    title: '青年学术论坛论文数量辨音',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Chair',
        text: 'Our regional clean-energy forum seats ninety student delegates in Lecture Hall A.',
        zh: '我们的区域清洁能源论坛在 A 报告厅共设九十个学生代表席位。',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Daniel',
        text: 'Out of all the submissions, the review committee selected nineteen papers for live presentation.',
        zh: '在全部投稿中，评审委员会最终遴选了十九篇论文进行现场报告。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Chair',
        text: 'Nineteen live presentations means every presenter gets twelve focused minutes.',
        zh: '十九场现场报告意味着每位报告人都有十二分钟专注展示时间。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'How many student papers were selected for live presentation? ___.',
    blankSentenceZh: '共有 ___ 篇学生论文入选现场报告。',
    signalChoices: ['90', '19', '12', '29'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'ninety / nineteen', soundsLike: 'NAIN-ti vs nain-TEEN', noteZh: '英音 ninety 首重音清晰，nineteen 尾音节拉长' },
      { phrase: 'Out of all the', soundsLike: 'au-təv-AWL-ðə', noteZh: 'out of 连读，定位筛选结果 nineteen' },
    ],
    trapExplainZh: 'ninety（90）是报告厅席位数，入选现场报告的论文数量是尾音重读的 nineteen（19）篇。',
  },
  {
    id: 'sc-26',
    trapType: 'time_conversion',
    trapLabel: '时间换算',
    unitId: 'U3',
    gradeBand: 'senior',
    examScope: 'midterm',
    accent: 'US',
    title: '主旨演讲问答延时推算',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Moderator',
        text: 'Dr. Zhou’s keynote on sustainable architecture was scheduled to conclude at one forty-five.',
        zh: '周博士关于可持续建筑的主旨演讲原定于一点四十五分结束。',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Assistant',
        text: 'Because students raised so many insightful questions, we extended the session by thirty-five minutes.',
        zh: '由于同学们提出了许多有深度的提问，我们将本场环节延长了三十五分钟。',
        role: 'evidence',
      },
      {
        speaker: 'M',
        name: 'Moderator',
        text: 'Got it—let us inform the coffee lounge staff right away.',
        zh: '收到，我们马上通知茶歇区工作人员。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'With the extended Q&A session, Dr. Zhou’s talk actually ends at ___.',
    blankSentenceZh: '加上延长的问答环节后，周博士的演讲实际于 ___ 结束。',
    signalChoices: ['2:20', '2:10', '2:15', '1:45'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'scheduled to conclude', soundsLike: 'SKE-juld-tə-kən-KLOOD', noteZh: 'scheduled to 往往引出被改动的原定时间 1:45' },
      { phrase: 'extended ... by thirty-five', soundsLike: 'ik-STEN-did / bai-THUR-di-faiv', noteZh: '跨整点加法：1:45 + 15分 = 2:00，再加 20分 = 2:20' },
    ],
    trapExplainZh: '原定 1:45 结束，延长 35 分钟：1:45 + 15 分到达 2:00，再加剩余 20 分 = 2:20！',
  },
  {
    id: 'sc-27',
    trapType: 'price_change',
    trapLabel: '价格找零',
    unitId: 'U4',
    gradeBand: 'senior',
    examScope: 'midterm',
    accent: 'UK',
    title: '国际科学期刊学生折扣核算',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Elena',
        text: 'I would like to subscribe to the digital science digest. Is the standard rate sixteen pounds a month?',
        zh: '我想订阅这份数字科学文摘，标准月费是十六英镑吗？',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Advisor',
        text: 'That is right—sixteen pounds normally, yet high-school readers receive twenty-five percent off every month.',
        zh: '没错，标准费率是十六英镑，但高中生读者每月可享七五折（减免 25%）。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Elena',
        text: 'That makes it much more affordable for our entire study circle!',
        zh: '这样我们整个研学小组都能轻松负担了！',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'With the student discount, Elena will pay ___ per month.',
    blankSentenceZh: '享受学生折扣后，埃琳娜每月需支付 ___。',
    signalChoices: ['16 pounds', '14 pounds', '12 pounds', '10 pounds'],
    correctIndex: 2,
    connectedSpeechTips: [
      { phrase: 'twenty-five percent off', soundsLike: 'TWEN-ti-faiv-pə-SENT-of', noteZh: '25% off 即减掉四分之一：16 × 1/4 = 4，实付 16 - 4 = 12' },
      { phrase: 'sixteen pounds normally', soundsLike: 'sik-STEEN-paundz-NOR-mə-li', noteZh: 'normally 提示后面将出现折扣价' },
    ],
    trapExplainZh: '标准费率 16 英镑，减免 25%（即减免 16 ÷ 4 = 4 英镑），实际每月应付 16 - 4 = 12 英镑！',
  },
  {
    id: 'sc-28',
    trapType: 'day_month_trap',
    trapLabel: '星期日期',
    unitId: 'U6',
    gradeBand: 'senior',
    examScope: 'final',
    accent: 'US',
    title: '科研摘要提交与互评日期',
    dialogueTurns: [
      {
        speaker: 'M',
        name: 'Mentor',
        text: 'Please upload your robotics research abstract by November 14th so every reviewer has time to read it.',
        zh: '请在 11 月 14 日前上传机器人研究摘要，方便每位评阅人提前阅读。',
        role: 'distractor',
      },
      {
        speaker: 'F',
        name: 'Sophia',
        text: 'Got it! And when will our live peer-review roundtable take place?',
        zh: '明白！那我们的现场同伴互评圆桌会什么时候举行呢？',
        role: 'context',
      },
      {
        speaker: 'M',
        name: 'Mentor',
        text: 'Exactly six days after the upload deadline, right in the innovation commons.',
        zh: '就在提交截止日的整整六天后，地点在创新共享厅。',
        role: 'evidence',
      },
    ],
    blankTurnIndex: 2,
    blankSentenceEn: 'The live peer-review roundtable will take place on ___.',
    blankSentenceZh: '现场同伴互评圆桌会将于 ___ 举行。',
    signalChoices: ['November 14th', 'November 18th', 'November 22nd', 'November 20th'],
    correctIndex: 3,
    connectedSpeechTips: [
      { phrase: 'six days after', soundsLike: 'siks-deiz-AAF-tər', noteZh: '日期推算：14 + 6 = 20 → November 20th' },
      { phrase: 'upload deadline', soundsLike: 'UP-loud-DED-lain', noteZh: '精准区分上传截止日（14日）与圆桌会日期（20日）' },
    ],
    trapExplainZh: '11 月 14 日是摘要提交截止日（upload deadline），圆桌会在其整整六天后，即 14 + 6 = 11 月 20 日！',
  },
  {
    id: 'sc-29',
    trapType: 'twist_reversal',
    trapLabel: '转折反转',
    unitId: 'U7',
    gradeBand: 'senior',
    examScope: 'final',
    accent: 'UK',
    title: '屋顶农场态度转折推理',
    dialogueTurns: [
      {
        speaker: 'F',
        name: 'Reporter',
        text: 'Professor Lane, you were quite doubtful about urban rooftop farms two years ago.',
        zh: '莱恩教授，两年前您对城市屋顶农场还持相当怀疑的态度。',
        role: 'distractor',
      },
      {
        speaker: 'M',
        name: 'Professor',
        text: 'True—I worried about maintenance costs. Nevertheless, fresh data showing a forty percent drop in summer cooling bills completely won me over.',
        zh: '确实——我曾担心维护成本。不过最新数据显示它能降低四成夏季制冷能耗，这彻底说服了我。',
        role: 'evidence',
      },
      {
        speaker: 'F',
        name: 'Reporter',
        text: 'So you now recommend expanding them to public libraries as well?',
        zh: '所以您现在也建议把屋顶农场推广到公共图书馆？',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'What is Professor Lane’s current attitude toward urban rooftop farms? ___.',
    blankSentenceZh: '莱恩教授目前对城市屋顶农场的态度是 ___。',
    signalChoices: ['Supportive and convinced', 'Still doubtful', 'Indifferent', 'Strongly opposed'],
    correctIndex: 0,
    connectedSpeechTips: [
      { phrase: 'Nevertheless', soundsLike: 'ne-və-ðə-LES', noteZh: '高级强转折词，推翻前文的 doubtful 与 worried' },
      { phrase: 'won me over', soundsLike: 'wun-mi-OU-və', noteZh: '地道习语“彻底说服我/赢得我支持”，直接锁定 Supportive' },
    ],
    trapExplainZh: 'doubtful 是两年前的旧观点，强转折 Nevertheless + won me over（彻底说服我）表明教授现在完全支持！',
  },
  {
    id: 'sc-30',
    trapType: 'speaker_place_infer',
    trapLabel: '场景推断',
    unitId: 'U8',
    gradeBand: 'senior',
    examScope: 'final',
    accent: 'US',
    title: '国际出行登机口变更快判',
    dialogueTurns: [
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Attention, passengers on Flight CA937 to London. Please note a gate change from Gate B18 to Gate B24 in Terminal 2.',
        zh: '各位搭乘 CA937 次航班前往伦敦的旅客请注意，登机口由 2 号航站楼 B18 变更至 B24。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Have your boarding pass and passport ready, and make sure carry-on bags fit within the sizing frame.',
        zh: '请提前准备好登机牌与护照，并确认随身行李符合尺寸框标准。',
        role: 'evidence',
      },
      {
        speaker: 'N',
        name: 'Announcer',
        text: 'Priority boarding will begin in ten minutes. Thank you for your cooperation.',
        zh: '优先登机将于十分钟后开始，感谢您的配合。',
        role: 'context',
      },
    ],
    blankTurnIndex: 1,
    blankSentenceEn: 'Where is this announcement being broadcast? ___.',
    blankSentenceZh: '这段广播正在 ___ 播放。',
    signalChoices: ['At a ferry dock', 'At an airport terminal', 'Inside a subway car', 'At a science hotel'],
    correctIndex: 1,
    connectedSpeechTips: [
      { phrase: 'boarding pass and passport', soundsLike: 'BOR-ding-paas-ən-PAAS-port', noteZh: '登机牌 + 护照 + Terminal 2 航站楼直接锁定机场' },
      { phrase: 'carry-on bags', soundsLike: 'KA-ri-on-bagz', noteZh: '随身登机行李是航空出行的核心信号词' },
    ],
    trapExplainZh: '由 Flight CA937 / Terminal 2 / boarding pass / passport / carry-on bags 多重信号瞬间锁定机场航站楼！',
  },
];

export function getSignalCatcherDrillsByTrap(
  trapType?: SignalCatcherTrapType | 'all'
): SignalCatcherDrill[] {
  if (!trapType || trapType === 'all') return SIGNAL_CATCHER_DRILLS;
  return SIGNAL_CATCHER_DRILLS.filter((d) => d.trapType === trapType);
}

export function filterSignalCatcherDrills(opts?: {
  trapType?: SignalCatcherTrapType | 'all';
  gradeBand?: SignalCatcherGradeBand | 'all';
  examScope?: SignalCatcherTermScope | 'all';
}): SignalCatcherDrill[] {
  return SIGNAL_CATCHER_DRILLS.filter((d) => {
    if (opts?.trapType && opts.trapType !== 'all' && d.trapType !== opts.trapType) return false;
    if (opts?.gradeBand && opts.gradeBand !== 'all' && d.gradeBand !== opts.gradeBand) return false;
    if (opts?.examScope && opts.examScope !== 'all' && d.examScope !== opts.examScope) return false;
    return true;
  });
}

export function getSignalCatcherDrillById(id: string): SignalCatcherDrill | null {
  return SIGNAL_CATCHER_DRILLS.find((d) => d.id === id) ?? null;
}
