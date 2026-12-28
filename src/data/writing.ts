import type { SectorId, WritingMission } from '../types/game';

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

export type WritingMissionWithGuided = WritingMission & {
  guidedSentenceFrames: GuidedSentenceFrame[];
};

/**
 * 9 Scaffolded 3-Stage Writing Forge Missions aligned with
 * 2025 PEP Grade 8A (Units 1–8) + Grade 7 Foundation + Guided 5-Sentence Paragraph Builders.
 */
const BASE_WRITING_MISSIONS: WritingMission[] = [
  {
    id: 'wr-g7',
    sector: 'G7',
    title: '我的学习逆袭计划 (My Daily Study Habit)',
    examPromptZh: '期末考试还有一个多月，请写一篇不少于 70 词的英语短文，介绍你过去的不足、现在每天 1 小时的具体学习习惯以及你的目标。',
    minWords: 65,
    puzzles: [
      {
        id: 'pz-g7-1',
        zhPrompt: '虽然以前我的英语基础较弱，但我决定每天进步一点点。',
        chunks: ['Although', 'my English', 'was weak before,', 'I decided', 'to improve', 'every day.'],
        correctOrder: ['Although', 'my English', 'was weak before,', 'I decided', 'to improve', 'every day.'],
        grammarHint: 'Although 引导让步状语从句，后句绝对不能加 but！',
      },
      {
        id: 'pz-g7-2',
        zhPrompt: '我每天晚上花一个小时练习拼写单词和阅读短文。',
        chunks: ['I spend', 'one hour', 'practicing', 'spelling and reading', 'every evening.'],
        correctOrder: ['I spend', 'one hour', 'practicing', 'spelling and reading', 'every evening.'],
        grammarHint: 'spend time (in) doing sth. 固定结构！',
      },
      {
        id: 'pz-g7-3',
        zhPrompt: '每天复习错题对我们来说非常重要。',
        chunks: ['It is', 'very important', 'for us', 'to review mistakes', 'every day.'],
        correctOrder: ['It is', 'very important', 'for us', 'to review mistakes', 'every day.'],
        grammarHint: '万能高分句型：It is + adj. + for sb. + to do sth.',
      },
    ],
    blueprint: {
      openingStarter: 'In the past, I was not good at English because...',
      openingHint: '开头（2句）：点明自己曾遇到的问题与现在的决心。',
      bodyStarter: 'First, I spend 20 minutes... Besides, I practice...',
      bodyHint: '正文（3-4句）：用 First / Besides / However 描述具体行动（单词、语法、阅读）。',
      closingStarter: 'In a word, I firmly believe that if I keep working hard...',
      closingHint: '结尾（1-2句）：总结信心，点明期末或国际高中目标。',
    },
    phrasePills: [
      { en: 'First of all,', zh: '首先', category: '连接词' },
      { en: 'Besides,', zh: '除此之外', category: '连接词' },
      { en: 'However,', zh: '然而', category: '连接词' },
      { en: 'In a word,', zh: '总而言之', category: '连接词' },
      { en: 'spend one hour doing', zh: '花一小时做', category: '核心表达' },
      { en: 'review my mistakes', zh: '复习错题', category: '核心表达' },
      { en: 'It is crucial for me to', zh: '对我来说至关重要的是', category: '高分加分' },
      { en: 'nothing is impossible if', zh: '只要……没有什么不可能', category: '高分加分' },
    ],
    targetKeywords: ['although', 'spend', 'practice', 'improve', 'important', 'mistake', 'plan'],
    intlUpgrades: [
      { basic: 'important', upgraded: 'crucial / essential', zh: '重要的 → 至关重要的' },
      { basic: 'good', upgraded: 'effective / remarkable', zh: '好的 → 高效的/卓越的' },
      { basic: 'think', upgraded: 'firmly believe', zh: '认为 → 坚信' },
    ],
    modelEssay:
      'In the past, I was worried about English because I often forgot basic words and grammar rules. However, I decided to change myself before the final exam.\n\nFirst of all, I spend one hour practicing English every evening. I listen to words and spell them instead of only reading silently. Besides, it is crucial for me to review my mistakes carefully and read one short passage every day.\n\nIn a word, although the challenge is big, I firmly believe that nothing is impossible if I stick to my daily habit.',
  },
  {
    id: 'wr-u1',
    sector: 'U1',
    title: '一次难忘的假期 (My Unforgettable Holiday)',
    examPromptZh: '请用一般过去时写一篇不少于 75 词的假期日记，介绍你去了哪里、做了什么特别的事、景色或美食如何，以及你的感受。',
    minWords: 70,
    puzzles: [
      {
        id: 'pz-u1-1',
        zhPrompt: '去年暑假，我和家人去了云南某个特别的地方。',
        chunks: ['Last summer,', 'my family', 'went', 'somewhere special', 'in Yunnan.'],
        correctOrder: ['Last summer,', 'my family', 'went', 'somewhere special', 'in Yunnan.'],
        grammarHint: '肯定句用 somewhere，形容词 special 必须后置！',
      },
      {
        id: 'pz-u1-2',
        zhPrompt: '那里的古老风景美得令人惊叹。',
        chunks: ['The ancient', 'landscape', 'there', 'took my', 'breath away.'],
        correctOrder: ['The ancient', 'landscape', 'there', 'took my', 'breath away.'],
        grammarHint: 'Unit 1 满分短语：take one’s breath away（过去式 took）！',
      },
      {
        id: 'pz-u1-3',
        zhPrompt: '这些照片总是让我想起那次极好的旅行。',
        chunks: ['These photos', 'always', 'remind me of', 'that fantastic', 'vacation.'],
        correctOrder: ['These photos', 'always', 'remind me of', 'that fantastic', 'vacation.'],
        grammarHint: 'remind sb. of sth. 表示“使某人想起某事”。',
      },
    ],
    blueprint: {
      openingStarter: 'Last summer vacation, I went somewhere special with...',
      openingHint: '开头：交代时间、地点、同行人与天气（全部用一般过去时！）。',
      bodyStarter: 'On the first day, we visited... Especially, the landscape took my breath away. We also tasted...',
      bodyHint: '正文：写 2-3 件具体活动，用上 ancient / fantastic / comfortable / something special。',
      closingStarter: 'Although I felt a little tired, I was not bored at all. This fantastic trip reminded me...',
      closingHint: '结尾：抒发收获与感悟（peace / relaxing / remind me of）。',
    },
    phrasePills: [
      { en: 'During the vacation,', zh: '在假期期间', category: '连接词' },
      { en: 'On the first morning,', zh: '在第一天早上', category: '连接词' },
      { en: 'Especially,', zh: '尤其是', category: '连接词' },
      { en: 'somewhere special', zh: '某个特别的地方', category: '核心表达' },
      { en: 'took my breath away', zh: '令我叹为观止', category: '核心表达' },
      { en: 'reminded me of', zh: '让我想起了', category: '核心表达' },
      { en: 'an unforgettable experience', zh: '一次难忘的经历', category: '高分加分' },
      { en: 'broadened my horizons', zh: '开阔了我的眼界（国际高加分）', category: '高分加分' },
    ],
    targetKeywords: ['vacation', 'ancient', 'landscape', 'fantastic', 'somewhere', 'breath', 'remind'],
    intlUpgrades: [
      { basic: 'very beautiful', upgraded: 'breathtaking / magnificent', zh: '非常美 → 令人屏息的' },
      { basic: 'very good', upgraded: 'fantastic / unforgettable', zh: '非常好 → 极好的/难忘的' },
      { basic: 'happy', upgraded: 'thrilled / delighted', zh: '开心的 → 欣喜若狂的' },
    ],
    modelEssay:
      'During the last summer vacation, my family went somewhere special—an ancient town in Yunnan. The weather was cool and comfortable, and everyone felt excited.\n\nOn the first morning, we climbed a famous mountain. The amazing landscape and Sea of Clouds truly took my breath away! Especially, we tasted local steamed chicken soup and bought a silk scarf for my grandma. There was nothing boring at all.\n\nIn short, it was a fantastic and relaxing journey. Those photos still remind me of the peaceful scenery and broadened my horizons.',
  },
  {
    id: 'wr-u2',
    sector: 'U2',
    title: '温馨的家与分担家务 (Home Sweet Home)',
    examPromptZh: '请写一篇不少于 75 词的短文，谈谈你在家平时如何帮父母分担家务或美化房间，以及你对“家”的理解。',
    minWords: 70,
    puzzles: [
      {
        id: 'pz-u2-1',
        zhPrompt: '我们应该和父母一起分担家务，让家更温馨。',
        chunks: ['We should', 'share the housework', 'with our parents', 'to make home', 'sweeter.'],
        correctOrder: ['We should', 'share the housework', 'with our parents', 'to make home', 'sweeter.'],
        grammarHint: 'share sth. with sb. + 不定式 to make 表目的。',
      },
      {
        id: 'pz-u2-2',
        zhPrompt: '直到把客厅打扫干净我才去休息。',
        chunks: ['I did not', 'rest', 'until', 'I cleaned up', 'the living room.'],
        correctOrder: ['I did not', 'rest', 'until', 'I cleaned up', 'the living room.'],
        grammarHint: 'not...until...（直到……才……）。',
      },
      {
        id: 'pz-u2-3',
        zhPrompt: '无论我去哪里，家永远是我心中最温暖的地方。',
        chunks: ['Wherever', 'I go,', 'home is always', 'the warmest place', 'in my heart.'],
        correctOrder: ['Wherever', 'I go,', 'home is always', 'the warmest place', 'in my heart.'],
        grammarHint: 'Wherever = No matter where 引导让步状语从句。',
      },
    ],
    blueprint: {
      openingStarter: 'Home is the warmest place in everyone’s life. As a Grade 8 student, I believe...',
      openingHint: '开头：引出“家的意义”和青少年分担家务的重要性。',
      bodyStarter: 'First, I usually pack up my bedroom and... Besides, last weekend I helped decorate...',
      bodyHint: '正文：写平时做的家务（clean up / take out the rubbish / decorate the balcony）和一次具体事例。',
      closingStarter: 'No matter where I go in the future, home will always bring me joy and...',
      closingHint: '结尾：升华亲情与责任感。',
    },
    phrasePills: [
      { en: 'First of all,', zh: '首先', category: '连接词' },
      { en: 'What’s more,', zh: '此外', category: '连接词' },
      { en: 'In my opinion,', zh: '在我看来', category: '连接词' },
      { en: 'pack up my bedroom', zh: '收拾我的卧室', category: '核心表达' },
      { en: 'share housework with', zh: '与……分担家务', category: '核心表达' },
      { en: 'decorate the balcony with', zh: '用……装饰阳台', category: '核心表达' },
      { en: 'develop a sense of responsibility', zh: '培养责任感（国际高加分）', category: '高分加分' },
      { en: 'No matter where I go,', zh: '无论我去哪里', category: '高分加分' },
    ],
    targetKeywords: ['home', 'pack', 'clean', 'share', 'decorate', 'rubbish', 'wherever', 'joy'],
    intlUpgrades: [
      { basic: 'help parents', upgraded: 'share domestic responsibilities', zh: '帮父母 → 分担家庭责任' },
      { basic: 'clean', upgraded: 'spotless / well-organized', zh: '干净的 → 一尘不染/井井有条' },
      { basic: 'happy', upgraded: 'filled with joy and warmth', zh: '开心 → 充满喜悦与温暖' },
    ],
    modelEssay:
      'Home is the warmest treasure in our lives. In my opinion, teenagers should share housework with their parents instead of waiting for everything to be done.\n\nFirst of all, I always pack up my bedroom and take out the rubbish after school. What’s more, last Saturday I helped my mom clean up the living room and decorate the balcony with fresh plants and paper-cuts. Doing chores also helps me develop a strong sense of responsibility.\n\nNo matter where I go in the future, the familiar smell of home will always fill my heart with joy.',
  },
  {
    id: 'wr-u3',
    sector: 'U3',
    title: '我和我的好朋友 (Same or Different?)',
    examPromptZh: '请写一篇不少于 75 词的英语短文，对比你和好朋友在性格、爱好或学习上的相同点与不同点，并谈谈你对真正友谊的看法。',
    minWords: 70,
    puzzles: [
      {
        id: 'pz-u3-1',
        zhPrompt: '我最好的朋友比我更外向、更幽默。',
        chunks: ['My best friend', 'is much', 'more outgoing', 'and funnier', 'than me.'],
        correctOrder: ['My best friend', 'is much', 'more outgoing', 'and funnier', 'than me.'],
        grammarHint: 'much 修饰比较级 more outgoing and funnier + than。',
      },
      {
        id: 'pz-u3-2',
        zhPrompt: '多亏了他的帮助，我解出了那道数学难题。',
        chunks: ['Thanks to', 'his help,', 'I solved', 'that difficult', 'math problem.'],
        correctOrder: ['Thanks to', 'his help,', 'I solved', 'that difficult', 'math problem.'],
        grammarHint: 'Thanks to...（多亏了……），后面接名词短语！',
      },
      {
        id: 'pz-u3-3',
        zhPrompt: '真正的朋友总是关心你并随时伸出援手。',
        chunks: ['True friends', 'always', 'care about you', 'and lend', 'a hand.'],
        correctOrder: ['True friends', 'always', 'care about you', 'and lend', 'a hand.'],
        grammarHint: 'Unit 3 核心搭配：care about + lend a hand。',
      },
    ],
    blueprint: {
      openingStarter: 'My best friend is..., and we have both similarities and differences.',
      openingHint: '开头：引出好朋友，点题“异同共存”。',
      bodyStarter: 'On one hand, we have a lot in common... On the other hand, he is much more... than me, while I am...',
      bodyHint: '正文：必用至少 2 个比较级句子（more outgoing / harder-working / as...as）和 Thanks to。',
      closingStarter: 'In my opinion, good friendship doesn’t mean being the same; it means...',
      closingHint: '结尾：升华友谊观（mirror / bring out the best / silver lining）。',
    },
    phrasePills: [
      { en: 'On one hand,', zh: '一方面', category: '连接词' },
      { en: 'On the other hand,', zh: '另一方面', category: '连接词' },
      { en: 'Thanks to', zh: '多亏了', category: '连接词' },
      { en: 'have a lot in common', zh: '有很多共同点', category: '核心表达' },
      { en: 'is much more outgoing than', zh: '比……外向得多', category: '核心表达' },
      { en: 'a great sense of humour', zh: '极佳的幽默感', category: '核心表达' },
      { en: 'bring out the best in each other', zh: '激发出彼此最好的一面', category: '高分加分' },
      { en: 'lend me a hand whenever', zh: '每当……都帮我一把', category: '高分加分' },
    ],
    targetKeywords: ['compare', 'different', 'common', 'outgoing', 'humour', 'honest', 'friendship', 'than'],
    intlUpgrades: [
      { basic: 'hard-working', upgraded: 'diligent / self-disciplined', zh: '勤奋的 → 勤勉自律的' },
      { basic: 'same', upgraded: 'alike / share similar values', zh: '一样的 → 拥有相似价值观' },
      { basic: 'help', upgraded: 'support / lend a hand', zh: '帮助 → 支持/伸出援手' },
    ],
    modelEssay:
      'My best friend is Kevin. Although we have many things in common, we also have interesting differences.\n\nOn one hand, we both love basketball and strategy games, and we spend our spare time studying together. On the other hand, Kevin is much more outgoing and has a better sense of humour than me, while I am quieter and more patient in solving math problems. Thanks to his honest advice, I have become much braver.\n\nIn my opinion, true friendship doesn’t require being the same. Good friends always care about each other and bring out the best in one another.',
  },
  {
    id: 'wr-u4',
    sector: 'U4',
    title: '保护我们的神奇生态 (Protect Our Amazing Ecosystem)',
    examPromptZh: '请写一篇不少于 80 词的英语短文，介绍一种神奇的动植物（如竹子、银杏或蜜蜂），用上最高级说明它的重要性，并呼吁大家采取环保行动。',
    minWords: 75,
    puzzles: [
      {
        id: 'pz-u4-1',
        zhPrompt: '蜜蜂是地球上对人类最重要的昆虫之一。',
        chunks: ['Bees are', 'one of', 'the most important', 'insects', 'on Earth.'],
        correctOrder: ['Bees are', 'one of', 'the most important', 'insects', 'on Earth.'],
        grammarHint: 'one of the + 最高级 + 可数名词复数！',
      },
      {
        id: 'pz-u4-2',
        zhPrompt: '没有授粉，许多植物就无法结果。',
        chunks: ['Without', 'pollination,', 'many plants', 'could not', 'grow fruit.'],
        correctOrder: ['Without', 'pollination,', 'many plants', 'could not', 'grow fruit.'],
        grammarHint: 'Without + 名词短语表“如果没有……”。',
      },
      {
        id: 'pz-u4-3',
        zhPrompt: '每个人都应该在保护生态系统中发挥作用。',
        chunks: ['Everyone should', 'play a role', 'in protecting', 'the ecosystem.'],
        correctOrder: ['Everyone should', 'play a role', 'in protecting', 'the ecosystem.'],
        grammarHint: 'play a role/part in + V-ing！',
      },
    ],
    blueprint: {
      openingStarter: 'Among all living things on our planet, ... is one of the most amazing...',
      openingHint: '开头：用最高级引出主题动植物（bees / bamboo / ginkgo）。',
      bodyStarter: 'In fact, it is closely connected with human life... However, because of climate change and pollution...',
      bodyHint: '正文：写它为什么重要（Without... / in order to...）以及当前面临的危机。',
      closingStarter: 'For this reason, we must take action right now. First, we can... Let’s protect...',
      closingHint: '结尾：提出 2 条具体行动呼吁（take action / play a role in）。',
    },
    phrasePills: [
      { en: 'In fact,', zh: '事实上', category: '连接词' },
      { en: 'For this reason,', zh: '出于这个原因', category: '连接词' },
      { en: 'Therefore,', zh: '因此', category: '连接词' },
      { en: 'one of the most important', zh: '最重要的……之一', category: '核心表达' },
      { en: 'be connected with', zh: '与……紧密相连', category: '核心表达' },
      { en: 'play an important role in', zh: '在……中起重要作用', category: '核心表达' },
      { en: 'take immediate action to', zh: '立即采取行动去（国际高加分）', category: '高分加分' },
      { en: 'keep the balance of our ecosystem', zh: '维持生态系统平衡', category: '高分加分' },
    ],
    targetKeywords: ['ecosystem', 'protect', 'importance', 'connected', 'without', 'planet', 'role', 'action'],
    intlUpgrades: [
      { basic: 'very small', upgraded: 'tiny yet essential', zh: '很小 → 微小却不可或缺' },
      { basic: 'stop pollution', upgraded: 'reduce environmental pollution', zh: '阻止污染 → 减少环境污染' },
      { basic: 'save nature', upgraded: 'preserve biodiversity', zh: '拯救自然 → 保护生物多样性' },
    ],
    modelEssay:
      'Among all animals on our planet, the tiny honeybee is one of the most important helpers in nature.\n\nIn fact, bees are closely connected with human life. Through pollination, they help over 80 per cent of plants grow fruits and vegetables. Without bees, our ecosystem would be in serious danger. However, climate change and pollution are reducing their numbers rapidly.\n\nFor this reason, we must take immediate action. We can plant more flowers and use fewer harmful chemicals. Everyone plays a vital role in protecting our lively planet!',
  },
  {
    id: 'wr-u5',
    sector: 'U5',
    title: '介绍一道我的拿手美食 (How to Make My Favorite Dish)',
    examPromptZh: '请写一篇不少于 75 词的英语说明文，用 First, Next, Then, Finally 介绍一道你喜欢的美食（如土豆泥、西红柿炒蛋或南瓜派）的做法，并至少使用 1 个感叹句。',
    minWords: 70,
    puzzles: [
      {
        id: 'pz-u5-1',
        zhPrompt: '这是一道多么简单又美味的菜啊！',
        chunks: ['What a', 'simple and', 'delicious dish', 'this is!'],
        correctOrder: ['What a', 'simple and', 'delicious dish', 'this is!'],
        grammarHint: '中心词 dish 是可数名词单数 → What a + adj. + n. + 主谓！',
      },
      {
        id: 'pz-u5-2',
        zhPrompt: '接下来，在平底锅里把油加热。',
        chunks: ['Next,', 'heat', 'some oil', 'in a pan.'],
        correctOrder: ['Next,', 'heat', 'some oil', 'in a pan.'],
        grammarHint: '祈使句动词原形 heat 开头！',
      },
      {
        id: 'pz-u5-3',
        zhPrompt: '最后，把热汤小心倒入碗中。',
        chunks: ['Finally,', 'pour', 'the hot soup', 'into the bowl', 'carefully.'],
        correctOrder: ['Finally,', 'pour', 'the hot soup', 'into the bowl', 'carefully.'],
        grammarHint: 'pour sth. into sth. 固定搭配！',
      },
    ],
    blueprint: {
      openingStarter: 'My favorite home-cooked dish is... Here is my simple recipe for it.',
      openingHint: '开头：引出美食名称及所需核心食材（ingredients）。',
      bodyStarter: 'First, wash and cut up... Next, heat some oil... Then, mix... with... Finally, pour...',
      bodyHint: '正文：严格用 First / Next / Then / Finally + 祈使句动词原形！',
      closingStarter: 'What a delicious meal it is! Cooking is truly love made visible, and...',
      closingHint: '结尾：加一个感叹句 + 家庭温暖回忆（memory / sweetness）。',
    },
    phrasePills: [
      { en: 'First,', zh: '首先', category: '连接词' },
      { en: 'Next,', zh: '接下来', category: '连接词' },
      { en: 'Then,', zh: '然后', category: '连接词' },
      { en: 'Finally,', zh: '最后', category: '连接词' },
      { en: 'cut them into small pieces', zh: '切成小块', category: '核心表达' },
      { en: 'heat some oil in a pan', zh: '在锅里热油', category: '核心表达' },
      { en: 'What a delicious meal it is!', zh: '多么美味的一餐啊！', category: '高分加分' },
      { en: 'Cooking is love made visible.', zh: '烹饪是看得见的爱。', category: '高分加分' },
    ],
    targetKeywords: ['recipe', 'ingredient', 'first', 'next', 'then', 'finally', 'mix', 'delicious'],
    intlUpgrades: [
      { basic: 'very tasty', upgraded: 'mouth-watering / flavorful', zh: '很好吃 → 令人垂涎的' },
      { basic: 'easy', upgraded: 'simple yet nutritious', zh: '简单 → 简单又营养的' },
      { basic: 'good smell', upgraded: 'wonderful aroma', zh: '香味 → 迷人香气' },
    ],
    modelEssay:
      'My favorite home-cooked dish is stir-fried tomatoes with eggs. To make it, we only need fresh ingredients: two tomatoes, three eggs, a little oil, and salt.\n\nFirst, wash the tomatoes and cut them into small pieces. Next, break the eggs into a bowl and mix them well. Then, heat some oil in a pan, cook the eggs first, and add the tomatoes to stir-fry for three minutes. Finally, add a little salt and pour the dish onto a plate.\n\nWhat a simple and delicious meal it is! Cooking for my family is truly love made visible and brings warm memories.',
  },
  {
    id: 'wr-u6',
    sector: 'U6',
    title: '我的新年成长计划 (My Plan for Myself)',
    examPromptZh: '请写一篇不少于 80 词的英语短文，围绕“自我提升与未来梦想”，用 be going to 介绍你在学习（如备考国际高中）、身体健康和个人习惯三方面的具体计划。',
    minWords: 75,
    puzzles: [
      {
        id: 'pz-u6-1',
        zhPrompt: '我打算每天早上做俯卧撑来保持精力充沛。',
        chunks: ['I am going to', 'do push-ups', 'every morning', 'to stay', 'energetic.'],
        correctOrder: ['I am going to', 'do push-ups', 'every morning', 'to stay', 'energetic.'],
        grammarHint: 'be going to + V原形；to stay 不定式表目的！',
      },
      {
        id: 'pz-u6-2',
        zhPrompt: '我想长大后成为一名人工智能工程师。',
        chunks: ['I want', 'to be', 'an AI engineer', 'when I', 'grow up.'],
        correctOrder: ['I want', 'to be', 'an AI engineer', 'when I', 'grow up.'],
        grammarHint: 'want to be + 职业名词；AI engineer 元音音素开头用 an！',
      },
      {
        id: 'pz-u6-3',
        zhPrompt: '只要我坚持这些小步骤，我就一定能实现目标。',
        chunks: ['If I', 'stick to', 'these small steps,', 'I will', 'achieve my goal.'],
        correctOrder: ['If I', 'stick to', 'these small steps,', 'I will', 'achieve my goal.'],
        grammarHint: 'stick to 坚持 + achieve one’s goal 实现目标！',
      },
    ],
    blueprint: {
      openingStarter: 'At the beginning of this year, I made three practical resolutions for myself.',
      openingHint: '开头：引出目标与新年决心（resolutions）。',
      bodyStarter: 'First, to prepare for international high school, I am going to... Second, for my physical health, I plan to... Third, I want to form an organized habit...',
      bodyHint: '正文：分三点写学习、体能、时间管理，多用 be going to / plan to / wisely。',
      closingStarter: 'Although keeping resolutions is not always easy, I am sure I will build confidence and achieve...',
      closingHint: '结尾：展现毅力与信心（confidence / achieve）。',
    },
    phrasePills: [
      { en: 'At the beginning of', zh: '在……开始时', category: '连接词' },
      { en: 'First of all,', zh: '首先', category: '连接词' },
      { en: 'Secondly,', zh: '其次', category: '连接词' },
      { en: 'Last but not least,', zh: '最后同样重要的是', category: '连接词' },
      { en: 'am going to improve', zh: '打算提高', category: '核心表达' },
      { en: 'improve my physical health', zh: '提升身体健康', category: '核心表达' },
      { en: 'use my time wisely', zh: '明智利用时间', category: '高分加分' },
      { en: 'achieve my dream of', zh: '实现我……的梦想', category: '高分加分' },
    ],
    targetKeywords: ['resolution', 'going to', 'engineer', 'physical', 'energetic', 'confidence', 'achieve', 'wisely'],
    intlUpgrades: [
      { basic: 'study hard', upgraded: 'prepare systematically for my goals', zh: '努力学 → 系统备考目标' },
      { basic: 'make a plan', upgraded: 'set specific and achievable goals', zh: '定计划 → 设定具体可达成目标' },
      { basic: 'do well', upgraded: 'make remarkable progress', zh: '做得好 → 取得显著进步' },
    ],
    modelEssay:
      'At the beginning of the new year, I made three clear resolutions for myself so that I can become a better student.\n\nFirst of all, I am going to improve my English and math to prepare for international high school. I plan to memorize 20 words and finish one reading passage daily. Secondly, to keep my physical health strong, I am going to do push-ups and run for 20 minutes to feel energetic. Last but not least, I will become more organized and use my spare time wisely.\n\nI believe that if I stick to these plans, I will build strong confidence and achieve my dream of becoming an AI engineer.',
  },
  {
    id: 'wr-u7',
    sector: 'U7',
    title: '20年后的未来生活 (When Tomorrow Comes)',
    examPromptZh: '请写一篇不少于 80 词的英语短文，用一般将来时 will 和 more/less/fewer 预测 20 年后的城市、科技与学习生活，并表达你的态度。',
    minWords: 75,
    puzzles: [
      {
        id: 'pz-u7-1',
        zhPrompt: '二十年后，空气污染会更少，绿色树木会更多。',
        chunks: ['In 20 years,', 'there will be', 'less pollution', 'and more', 'green trees.'],
        correctOrder: ['In 20 years,', 'there will be', 'less pollution', 'and more', 'green trees.'],
        grammarHint: 'There will be + less(不可数) / more！',
      },
      {
        id: 'pz-u7-2',
        zhPrompt: '智能科技将让我们的学习更加高效。',
        chunks: ['Smart technology', 'will make', 'our learning', 'much more', 'efficient.'],
        correctOrder: ['Smart technology', 'will make', 'our learning', 'much more', 'efficient.'],
        grammarHint: 'make + sth. + 形容词比较级！',
      },
      {
        id: 'pz-u7-3',
        zhPrompt: '机器人不会取代人类的创造力与情感。',
        chunks: ['Robots', 'won’t replace', 'human creativity', 'and', 'feelings.'],
        correctOrder: ['Robots', 'won’t replace', 'human creativity', 'and', 'feelings.'],
        grammarHint: 'won’t + 动词原形 replace！',
      },
    ],
    blueprint: {
      openingStarter: 'What will life be like in 20 years? I have some positive predictions about the future.',
      openingHint: '开头：用设问句引入，亮明乐观积极态度（positive predictions）。',
      bodyStarter: 'First, our environment will be much cleaner because there will be fewer... and less... Second, AI and smart technology will influence education...',
      bodyHint: '正文：从环境交通（fewer cars / less pollution）和 AI 教育（efficient / won’t replace creativity）展开。',
      closingStarter: 'In short, tomorrow will bring both challenges and opportunities. We should study hard today to...',
      closingHint: '结尾：把未来科技拉回当下青少年的行动！',
    },
    phrasePills: [
      { en: 'In 20 years,', zh: '20年后', category: '连接词' },
      { en: 'Moreover,', zh: '此外（高级连接词）', category: '连接词' },
      { en: 'However,', zh: '然而', category: '连接词' },
      { en: 'there will be less pollution', zh: '将会有更少的污染', category: '核心表达' },
      { en: 'will make transport more efficient', zh: '将使交通更高效', category: '核心表达' },
      { en: 'won’t replace human creativity', zh: '不会取代人类创造力', category: '核心表达' },
      { en: 'hold a positive attitude towards', zh: '对……持积极态度（国际高加分）', category: '高分加分' },
      { en: 'bring both challenges and opportunities', zh: '同时带来挑战与机遇', category: '高分加分' },
    ],
    targetKeywords: ['future', 'will', 'technology', 'pollution', 'less', 'fewer', 'creativity', 'positive'],
    intlUpgrades: [
      { basic: 'change our life', upgraded: 'reshape the way we live and learn', zh: '改变生活 → 重塑生活与学习方式' },
      { basic: 'very useful', upgraded: 'extremely efficient and valuable', zh: '很有用 → 极其高效且宝贵' },
      { basic: 'I think future is good', upgraded: 'I hold a positive attitude towards tomorrow', zh: '我觉得未来好 → 对未来持积极态度' },
    ],
    modelEssay:
      'What will our lives be like in 20 years? I hold a positive attitude towards tomorrow and have several exciting predictions.\n\nFirst, our cities will become greener and cleaner. There will be fewer fuel cars and much less air pollution because smart public transport will be faster and more efficient. Moreover, AI technology will deeply influence education by offering personal study plans. However, robots won’t replace real teachers or human creativity.\n\nIn short, the future will bring both challenges and valuable opportunities. Let’s build a solid foundation today to embrace tomorrow!',
  },
  {
    id: 'wr-u8',
    sector: 'U8',
    title: '如何更好沟通 / 英文邀请函 (Let’s Communicate!)',
    examPromptZh: '请写一篇不少于 80 词的英语建议信或短文，给经常因为发微信/短信而产生误解的同学提出 3 条有效沟通建议（至少使用 2 个 if 主将从现句子）。',
    minWords: 75,
    puzzles: [
      {
        id: 'pz-u8-1',
        zhPrompt: '如果你保持冷静并倾听对方，你们很快就会和好。',
        chunks: ['If you', 'stay calm', 'and listen,', 'you will', 'make up soon.'],
        correctOrder: ['If you', 'stay calm', 'and listen,', 'you will', 'make up soon.'],
        grammarHint: 'if 条件从句铁律：主将从现！',
      },
      {
        id: 'pz-u8-2',
        zhPrompt: '如果你想解决问题，面对面交流通常效果最好。',
        chunks: ['If you want', 'to solve the problem,', 'a face-to-face talk', 'usually works', 'the best.'],
        correctOrder: ['If you want', 'to solve the problem,', 'a face-to-face talk', 'usually works', 'the best.'],
        grammarHint: 'Unit 8 课文原句！a face-to-face talk 面对面交谈。',
      },
      {
        id: 'pz-u8-3',
        zhPrompt: '我们期待您的早日回复。',
        chunks: ['We are', 'looking forward to', 'your early', 'reply.'],
        correctOrder: ['We are', 'looking forward to', 'your early', 'reply.'],
        grammarHint: '书信/邀请函结尾黄金万能句！',
      },
    ],
    blueprint: {
      openingStarter: 'Good communication skills are the key to building strong friendships. Here are three useful tips for you.',
      openingHint: '开头：点明良好沟通的重要性，引出 3 条建议。',
      bodyStarter: 'First, talk face to face instead of only texting. If you..., ... will... Second, be a sincere listener... Third, pay attention to body language...',
      bodyHint: '正文：必用至少 2 句 if 条件从句（主将从现）+ sincere / calm / body language。',
      closingStarter: 'If you practice these simple skills, you will find communicating much easier and enjoy better relationships!',
      closingHint: '结尾：用 if 主将从现收尾，鼓励对方行动！',
    },
    phrasePills: [
      { en: 'To begin with,', zh: '首先（高级过渡）', category: '连接词' },
      { en: 'In addition,', zh: '此外', category: '连接词' },
      { en: 'Finally,', zh: '最后', category: '连接词' },
      { en: 'talk face to face', zh: '面对面交谈', category: '核心表达' },
      { en: 'stay calm and sincere', zh: '保持冷静和真诚', category: '核心表达' },
      { en: 'show genuine interest in', zh: '表现出真诚的兴趣', category: '核心表达' },
      { en: 'avoid unnecessary misunderstandings', zh: '避免不必要的误解（国际高加分）', category: '高分加分' },
      { en: 'Looking forward to your reply.', zh: '期待您的回复（书信必备）', category: '高分加分' },
    ],
    targetKeywords: ['communicate', 'if', 'will', 'calm', 'face to face', 'sincere', 'listen', 'body language'],
    intlUpgrades: [
      { basic: 'talk', upgraded: 'communicate effectively', zh: '说话 → 高效沟通' },
      { basic: 'angry', upgraded: 'upset / frustrated', zh: '生气的 → 沮丧恼火的' },
      { basic: 'good way', upgraded: 'practical approach', zh: '好办法 → 切实可行的方法' },
    ],
    modelEssay:
      'Good communication skills are the key to strong friendships. If you often have misunderstandings when texting, here are three practical tips for you.\n\nTo begin with, talk face to face whenever there is a problem. Text messages hide your tone of voice, while a calm talk helps you make up quickly. In addition, be a patient and sincere listener. If you show genuine interest in others’ hobbies, they will gladly continue the conversation. Finally, pay attention to your body language—smile and stand straight.\n\nIf you practice these tips regularly, you will avoid misunderstandings and build lasting trust with everyone around you.',
  },
];

export const GUIDED_SENTENCE_FRAMES_BY_SECTOR: Record<SectorId, GuidedSentenceFrame[]> = {
  G7: [
    {
      id: 'gf-g7-1',
      paragraph: 1,
      zhIntent: '开篇点明过去薄弱之处与改变决心（Although 让步从句）',
      skeleton: 'Although [过去不足], I decided to [建立新计划].',
      branches: [
        {
          id: 'gf-g7-1a',
          label: '稳健切入 · 单词薄弱',
          en: 'Although my English was weak in the past, I decided to follow a clear daily study plan to improve myself.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Although I used to struggle with basic English words, I decided to follow a structured daily plan to make steady progress.',
        },
        {
          id: 'gf-g7-1b',
          label: '反思型 · 缺乏坚持',
          en: 'Although I often forgot new words before, I decided to build a steady habit and improve my English every day.',
        },
        {
          id: 'gf-g7-1c',
          label: '自信起航 · 明确目标',
          en: 'Although English felt difficult at first, I have made a practical plan to improve my skills step by step.',
        },
      ],
    },
    {
      id: 'gf-g7-2',
      paragraph: 2,
      zhIntent: '第一条具体习惯：每天固定时长练习核心技能（First of all + spend doing）',
      skeleton: 'First of all, I spend [时长] practicing [技能] every evening.',
      branches: [
        {
          id: 'gf-g7-2a',
          label: '听读结合 · 30分钟',
          en: 'First of all, I spend thirty minutes practicing listening and spelling new words aloud every evening.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'First of all, I spend thirty minutes practicing pronunciation and spelling core words aloud every single evening.',
        },
        {
          id: 'gf-g7-2b',
          label: '晨读精练 · 20分钟',
          en: 'First of all, I spend twenty minutes reading short English passages aloud every morning before school.',
        },
        {
          id: 'gf-g7-2c',
          label: '句型造句 · 25分钟',
          en: 'First of all, I spend twenty-five minutes practicing useful sentence patterns and writing short notes every day.',
        },
      ],
    },
    {
      id: 'gf-g7-3',
      paragraph: 2,
      zhIntent: '第二条具体习惯：定期复盘错因（Besides + It is important for me to）',
      skeleton: 'Besides, it is important for me to [复盘动作].',
      branches: [
        {
          id: 'gf-g7-3a',
          label: '复盘纠偏 · 高频稳健',
          en: 'Besides, it is very important for me to review my mistakes carefully so that I will not repeat them.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Besides, it is crucial for me to review every mistake carefully so that I can turn weak points into strengths.',
        },
        {
          id: 'gf-g7-3b',
          label: '整理笔记 · 清晰条理',
          en: 'Besides, it is important for me to write down tricky grammar rules and check them every weekend.',
        },
        {
          id: 'gf-g7-3c',
          label: '跟读模音 · 听说联动',
          en: 'Besides, it is important for me to practice speaking with clear pronunciation and review my notes.',
        },
      ],
    },
    {
      id: 'gf-g7-4',
      paragraph: 2,
      zhIntent: '转折突出心态与自我调整（However + 积极行动）',
      skeleton: 'However, whenever [遇到困难], I [应对方式].',
      branches: [
        {
          id: 'gf-g7-4a',
          label: '迎难而上 · 保持耐心',
          en: 'However, when a task feels tough, I stay patient and ask my teacher for helpful advice.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'However, whenever a challenge feels tough, I stay calm and seek effective guidance instead of giving up.',
        },
        {
          id: 'gf-g7-4b',
          label: '化整为零 · 小步快跑',
          en: 'However, whenever I feel tired, I break my plan into small steps and finish them one by one.',
        },
        {
          id: 'gf-g7-4c',
          label: '同伴互助 · 共同进步',
          en: 'However, I never study alone for too long; I practice dialogues with my partner to stay motivated.',
        },
      ],
    },
    {
      id: 'gf-g7-5',
      paragraph: 3,
      zhIntent: '总结收尾表达信念（In a word + I firmly believe）',
      skeleton: 'In a word, I firmly believe that if I [坚持习惯], I will [达成目标].',
      branches: [
        {
          id: 'gf-g7-5a',
          label: '坚定收尾 · 滴水穿石',
          en: 'In a word, I firmly believe that if I stick to this daily plan, my English will improve greatly.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'In a word, I firmly believe that nothing is impossible if I stick to this effective daily habit.',
        },
        {
          id: 'gf-g7-5b',
          label: '展望未来 · 充满自信',
          en: 'In a word, I think good habits matter most, and I will become much more confident in English soon.',
        },
        {
          id: 'gf-g7-5c',
          label: '行动宣言 · 立即出发',
          en: 'In a word, every small step counts, and I am ready to practice harder and reach my goal.',
        },
      ],
    },
  ],

  U1: [
    {
      id: 'gf-u1-1',
      paragraph: 1,
      zhIntent: '交代假期时间、特别地点与同行人（过去时 + somewhere special）',
      skeleton: 'During the last vacation, I went somewhere special—[地点] with [同行人].',
      branches: [
        {
          id: 'gf-u1-1a',
          label: '云南古镇 · 家庭出游',
          en: 'During the last summer vacation, my family went somewhere special—an ancient town in Yunnan.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'During the last summer vacation, my family traveled somewhere special—a peaceful ancient town in Yunnan.',
        },
        {
          id: 'gf-u1-1b',
          label: '黄山云海 · 徒步探险',
          en: 'Last summer vacation, I went somewhere special with my parents to visit Mount Huangshan.',
        },
        {
          id: 'gf-u1-1c',
          label: '海滨古城 · 清凉之旅',
          en: 'During the holiday, my cousin and I went somewhere special by the sea and enjoyed the cool breeze.',
        },
      ],
    },
    {
      id: 'gf-u1-2',
      paragraph: 2,
      zhIntent: '描写震撼自然或人文景观（First + took my breath away）',
      skeleton: 'First, we visited [景点], and the [景色] took my breath away.',
      branches: [
        {
          id: 'gf-u1-2a',
          label: '山巅云海 · 叹为观止',
          en: 'First, we climbed a famous mountain, and the ancient landscape under the morning clouds truly took my breath away.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'First of all, we climbed the misty peak at sunrise, and the breathtaking ancient landscape truly took my breath away.',
        },
        {
          id: 'gf-u1-2b',
          label: '古街石桥 · 宁静雅致',
          en: 'First, we walked along the quiet stone streets, and the fantastic old houses took my breath away.',
        },
        {
          id: 'gf-u1-2c',
          label: '湖光山色 · 如诗如画',
          en: 'First, we rode bikes around the clear lake, and the peaceful green landscape took my breath away.',
        },
      ],
    },
    {
      id: 'gf-u1-3',
      paragraph: 2,
      zhIntent: '补充特色美食或暖心纪念品（Besides + 过去时细节）',
      skeleton: 'Besides, we tasted [当地美食] and bought [纪念品].',
      branches: [
        {
          id: 'gf-u1-3a',
          label: '特色美食 · 丝巾伴手礼',
          en: 'Besides, we tasted delicious local steamed chicken soup and bought a silk scarf for my grandma.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Besides, we savored freshly made local steamed chicken soup and picked out a handmade silk scarf for my grandma.',
        },
        {
          id: 'gf-u1-3b',
          label: '地道小吃 · 拍照留念',
          en: 'Besides, we tried sweet flower cakes and took dozens of bright photos with friendly local people.',
        },
        {
          id: 'gf-u1-3c',
          label: '手工集市 · 收获惊喜',
          en: 'Besides, we explored a lively night market and found something special for every friend back home.',
        },
      ],
    },
    {
      id: 'gf-u1-4',
      paragraph: 2,
      zhIntent: '用让步句表达虽累但毫不无聊（Although + 不定代词）',
      skeleton: 'Although we felt a little tired, [积极感受与发现].',
      branches: [
        {
          id: 'gf-u1-4a',
          label: '毫无乏味 · 全程精彩',
          en: 'Although we walked for hours and felt a little tired, there was nothing boring during the whole trip.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Although we walked for miles and felt slightly tired, everyone felt delighted and there was nothing boring at all.',
        },
        {
          id: 'gf-u1-4b',
          label: '舒适放松 · 收获友谊',
          en: 'Although the road was long, the hotel was comfortable and everyone had a fantastic time together.',
        },
        {
          id: 'gf-u1-4c',
          label: '晴雨皆美 · 处处惊喜',
          en: 'Although it rained lightly on the second afternoon, the fresh mountain air made everything look even cleaner.',
        },
      ],
    },
    {
      id: 'gf-u1-5',
      paragraph: 3,
      zhIntent: '结尾感悟与美好回忆（In short + remind me of）',
      skeleton: 'In short, it was a fantastic trip, and those photos still remind me of [美好回忆].',
      branches: [
        {
          id: 'gf-u1-5a',
          label: '开阔眼界 · 珍藏回忆',
          en: 'In short, it was a fantastic vacation, and those photos still remind me of the peaceful scenery and broadened my horizons.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'In short, it was an unforgettable journey whose photos still remind me of that serene landscape and broadened my horizons.',
        },
        {
          id: 'gf-u1-5b',
          label: '期待重游 · 温暖铭记',
          en: 'In short, this relaxing vacation reminded me of the beauty of nature, and I hope to visit it again.',
        },
        {
          id: 'gf-u1-5c',
          label: '亲子时光 · 满心欢喜',
          en: 'In short, the fantastic trip brought my family closer and left me with warm memories forever.',
        },
      ],
    },
  ],

  U2: [
    {
      id: 'gf-u2-1',
      paragraph: 1,
      zhIntent: '开篇点出家的温暖与分担家务的观点（In my opinion + share）',
      skeleton: 'Home is [家的意义], and in my opinion, we should share [家务].',
      branches: [
        {
          id: 'gf-u2-1a',
          label: '温暖港湾 · 共同分担',
          en: 'Home is the warmest place in our lives, and in my opinion, teenagers should share housework with their parents.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Home is the warmest treasure in our lives, and in my opinion, teenagers should share domestic responsibilities with their parents.',
        },
        {
          id: 'gf-u2-1b',
          label: '全家合力 · 共建温馨',
          en: 'Home brings everyone comfort and joy, so I believe every family member should help keep it clean.',
        },
        {
          id: 'gf-u2-1c',
          label: '成长起点 · 学会担当',
          en: 'In my opinion, home is not a hotel, and sharing daily chores helps us grow into independent people.',
        },
      ],
    },
    {
      id: 'gf-u2-2',
      paragraph: 2,
      zhIntent: '平时常规家务习惯（First of all + pack up / take out the rubbish）',
      skeleton: 'First of all, I usually [整理卧室/倒垃圾] every day.',
      branches: [
        {
          id: 'gf-u2-2a',
          label: '整理卧室 + 倒垃圾',
          en: 'First of all, I usually pack up my bedroom neatly and take out the rubbish after dinner.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'First of all, I keep my bedroom well-organized and always take out the rubbish without being asked.',
        },
        {
          id: 'gf-u2-2b',
          label: '扫地洗碗 · 分忧解劳',
          en: 'First of all, I sweep the floor and wash the dishes so my parents can rest after work.',
        },
        {
          id: 'gf-u2-2c',
          label: '整理书桌 · 浇花护绿',
          en: 'First of all, I tidy up my desk every evening and water the green plants on the balcony.',
        },
      ],
    },
    {
      id: 'gf-u2-3',
      paragraph: 2,
      zhIntent: '上周末一次具体的美化家居事例（What’s more + clean up / decorate）',
      skeleton: 'What’s more, last weekend I helped [打扫客厅/装饰阳台].',
      branches: [
        {
          id: 'gf-u2-3a',
          label: '清洁客厅 + 装点阳台',
          en: 'What’s more, last Saturday I helped my mom clean up the living room and decorate the balcony with fresh flowers.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'What’s more, last Saturday I helped make the living room spotless and decorated the balcony with fresh plants and paper-cuts.',
        },
        {
          id: 'gf-u2-3b',
          label: '大扫除 · 迎接长辈',
          en: 'What’s more, last weekend I cleaned the windows and decorated the dining room for my grandparents’ arrival.',
        },
        {
          id: 'gf-u2-3c',
          label: '整理衣橱 · 焕然一新',
          en: 'What’s more, last Sunday I sorted out old books and cleaned up the study until everything shone.',
        },
      ],
    },
    {
      id: 'gf-u2-4',
      paragraph: 2,
      zhIntent: '做家务带来的成长与成就感（Besides + responsibility）',
      skeleton: 'Besides, doing chores helps me [收获与成长].',
      branches: [
        {
          id: 'gf-u2-4a',
          label: '培养责任感与耐心',
          en: 'Besides, sharing chores at home helps me develop a strong sense of responsibility and understand my parents better.',
        },
        {
          id: 'gf-u2-4b',
          label: '劳动减压 · 身心舒畅',
          en: 'Besides, cleaning the room clears my mind and fills our home with joy and laughter.',
        },
        {
          id: 'gf-u2-4c',
          label: '学会生活 · 受益终生',
          en: 'Besides, learning to cook and clean prepares me to take good care of myself in the future.',
        },
      ],
    },
    {
      id: 'gf-u2-5',
      paragraph: 3,
      zhIntent: '升华对家的深情（Wherever / No matter where）',
      skeleton: 'Wherever I go in the future, home will always [带给我温暖与喜悦].',
      branches: [
        {
          id: 'gf-u2-5a',
          label: '无论远方 · 满心喜悦',
          en: 'Wherever I go in the future, home will always fill my heart with joy and warmth.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'No matter where I travel in the future, the familiar warmth of home will always fill my heart with joy.',
        },
        {
          id: 'gf-u2-5b',
          label: '守护小家 · 感恩亲情',
          en: 'Wherever life takes me, I will always cherish my family and do my part to make home sweeter.',
        },
        {
          id: 'gf-u2-5c',
          label: '温暖港湾 · 永不褪色',
          en: 'Wherever I go, a tidy and loving home will always give me strength to move forward.',
        },
      ],
    },
  ],

  U3: [
    {
      id: 'gf-u3-1',
      paragraph: 1,
      zhIntent: '引出好朋友并点明异同共存（Although + in common / different）',
      skeleton: 'My best friend is [姓名], and although we have [共同点], we are also different in some ways.',
      branches: [
        {
          id: 'gf-u3-1a',
          label: '异同共存 · 自然引入',
          en: 'My best friend is Kevin, and although we have many things in common, we are also quite different.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'My best friend is Kevin; although we share similar values and hobbies, our personalities are delightfully different.',
        },
        {
          id: 'gf-u3-1b',
          label: '互为镜子 · 共同成长',
          en: 'My best friend is Leo, and when I compare myself with him, I see both similarities and interesting differences.',
        },
        {
          id: 'gf-u3-1c',
          label: '默契搭档 · 亮点各异',
          en: 'My best friend is Mia, and even though we look different, we always understand each other well.',
        },
      ],
    },
    {
      id: 'gf-u3-2',
      paragraph: 2,
      zhIntent: '描写共同爱好与日常互动（On one hand + common）',
      skeleton: 'On one hand, we both love [共同爱好] and [共同行动].',
      branches: [
        {
          id: 'gf-u3-2a',
          label: '运动 + 结伴学习',
          en: 'On one hand, we both love basketball and reading, and we often spend our spare time studying together.',
        },
        {
          id: 'gf-u3-2b',
          label: '音乐 + 分享见解',
          en: 'On one hand, we both enjoy music and science projects, so we always have plenty of topics to discuss.',
        },
        {
          id: 'gf-u3-2c',
          label: '同样勤奋 · 目标一致',
          en: 'On one hand, I work as hard as he does in class, and we both care about honest friendship.',
        },
      ],
    },
    {
      id: 'gf-u3-3',
      paragraph: 2,
      zhIntent: '用比较级对比性格差异（On the other hand + much more ... than）',
      skeleton: 'On the other hand, he is much more [形容词比较级] than me, while I am [另一特点].',
      branches: [
        {
          id: 'gf-u3-3a',
          label: '外向幽默 vs 沉稳耐心',
          en: 'On the other hand, he is much more outgoing and has a better sense of humour than me, while I am quieter and more patient.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'On the other hand, he is far more outgoing and witty than I am, while I tend to be calmer and more diligent in solving hard problems.',
        },
        {
          id: 'gf-u3-3b',
          label: '体育健将 vs 英语达人',
          en: 'On the other hand, he runs much faster than me in PE class, while I am more careful in English writing.',
        },
        {
          id: 'gf-u3-3c',
          label: '大胆表达 vs 细腻倾听',
          en: 'On the other hand, he is braver at speaking on stage than me, while I am a more patient listener.',
        },
      ],
    },
    {
      id: 'gf-u3-4',
      paragraph: 2,
      zhIntent: '用事例体现真挚互助（Thanks to + honest / lend a hand）',
      skeleton: 'Thanks to his [帮助/建议], I became [进步成果].',
      branches: [
        {
          id: 'gf-u3-4a',
          label: '真诚建议 · 克服怯场',
          en: 'Thanks to his honest advice and encouragement, I became much braver when speaking in front of the class.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Thanks to his sincere encouragement and willingness to lend a hand, I have grown far more confident in public speaking.',
        },
        {
          id: 'gf-u3-4b',
          label: '攻克难题 · 共同进步',
          en: 'Thanks to his patient help, I solved a tough math problem and improved my study habits.',
        },
        {
          id: 'gf-u3-4c',
          label: '低谷陪伴 · 温暖前行',
          en: 'Whenever I feel upset, he always lends me a hand and helps me find the silver lining.',
        },
      ],
    },
    {
      id: 'gf-u3-5',
      paragraph: 3,
      zhIntent: '总结真正友谊观（In my opinion + friendship）',
      skeleton: 'In my opinion, true friendship means [相互成就].',
      branches: [
        {
          id: 'gf-u3-5a',
          label: '互相激发最好一面',
          en: 'In my opinion, true friendship does not mean being identical; good friends respect differences and bring out the best in each other.',
        },
        {
          id: 'gf-u3-5b',
          label: '真诚互信 · 携手成长',
          en: 'In my opinion, honest communication and mutual support are the true secrets of a lasting friendship.',
        },
        {
          id: 'gf-u3-5c',
          label: '和而不同 · 珍贵财富',
          en: 'In my opinion, our differences make our friendship even richer, and I will cherish it forever.',
        },
      ],
    },
  ],

  U4: [
    {
      id: 'gf-u4-1',
      paragraph: 1,
      zhIntent: '用最高级引出神奇动植物（one of the most ...）',
      skeleton: 'Among all living things on our planet, [动植物] is one of the most [最高级] helpers.',
      branches: [
        {
          id: 'gf-u4-1a',
          label: '蜜蜂 · 生态卫士',
          en: 'Among all animals on our planet, the tiny honeybee is one of the most important helpers in our ecosystem.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Among all creatures on our planet, the tiny yet essential honeybee is one of the most vital protectors of our ecosystem.',
        },
        {
          id: 'gf-u4-1b',
          label: '竹子 · 生长奇迹',
          en: 'Among all plants on our planet, bamboo is one of the fastest-growing and most useful plants in nature.',
        },
        {
          id: 'gf-u4-1c',
          label: '银杏 · 活化石',
          en: 'Among all trees on our planet, the golden ginkgo is one of the oldest and most amazing living treasures.',
        },
      ],
    },
    {
      id: 'gf-u4-2',
      paragraph: 2,
      zhIntent: '阐述它与人类生活的紧密联系（In fact + connected with）',
      skeleton: 'In fact, it is closely connected with human life because [重要性].',
      branches: [
        {
          id: 'gf-u4-2a',
          label: '授粉助力农作物',
          en: 'In fact, bees are closely connected with human life because they pollinate flowers and help plants grow fruits and vegetables.',
        },
        {
          id: 'gf-u4-2b',
          label: '竹林庇护熊猫与净气',
          en: 'In fact, bamboo is closely connected with daily life because it cleans the air and provides food for giant pandas.',
        },
        {
          id: 'gf-u4-2c',
          label: '维持自然食物链',
          en: 'In fact, every plant and animal is closely connected with our survival and shows the importance of nature.',
        },
      ],
    },
    {
      id: 'gf-u4-3',
      paragraph: 2,
      zhIntent: '反面假设 + 现状危机（Without ... / However）',
      skeleton: 'Without [保护对象], [严重后果]. However, [当前威胁].',
      branches: [
        {
          id: 'gf-u4-3a',
          label: '生态失衡 + 污染危机',
          en: 'Without bees, our ecosystem would lose many crops; however, pollution and climate change are reducing their numbers fast.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Without bees, global food supplies would face grave danger; however, environmental pollution and habitat loss are threatening them rapidly.',
        },
        {
          id: 'gf-u4-3b',
          label: '森林锐减 + 栖息地受损',
          en: 'Without healthy forests, wild animals cannot survive; however, human waste and pollution are still harming nature.',
        },
        {
          id: 'gf-u4-3c',
          label: '生态链脆弱 + 亟待守护',
          en: 'Without clean water and green habitats, biodiversity drops sharply; however, many people still ignore this danger.',
        },
      ],
    },
    {
      id: 'gf-u4-4',
      paragraph: 2,
      zhIntent: '提出具体环保举措（For this reason + take action）',
      skeleton: 'For this reason, we must take action by [具体环保行动].',
      branches: [
        {
          id: 'gf-u4-4a',
          label: '种花护绿 + 减少污染',
          en: 'For this reason, we must take immediate action to plant more flowers and reduce harmful pollution in our neighborhoods.',
        },
        {
          id: 'gf-u4-4b',
          label: '绿色出行 + 节约资源',
          en: 'For this reason, we should take action by saving paper, sorting waste, and riding bikes more often.',
        },
        {
          id: 'gf-u4-4c',
          label: '科普宣传 + 拒用有害品',
          en: 'For this reason, we can take action by learning about wildlife and encouraging our friends to protect nature.',
        },
      ],
    },
    {
      id: 'gf-u4-5',
      paragraph: 3,
      zhIntent: '号召全员参与保护生态（Therefore + play a role in doing）',
      skeleton: 'Therefore, everyone should play a role in protecting [家园].',
      branches: [
        {
          id: 'gf-u4-5a',
          label: '人人尽责 · 守护星球',
          en: 'Therefore, everyone plays an active role in protecting our ecosystem and keeping our planet green and lively.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Therefore, every citizen plays a vital role in preserving biodiversity and keeping our shared planet thriving.',
        },
        {
          id: 'gf-u4-5b',
          label: '从我做起 · 和谐共生',
          en: 'Therefore, let us start with small daily habits and play a positive role in protecting nature together.',
        },
        {
          id: 'gf-u4-5c',
          label: '守护当下 · 惠及未来',
          en: 'Therefore, protecting wild life means protecting ourselves, and every small effort makes a big difference.',
        },
      ],
    },
  ],

  U5: [
    {
      id: 'gf-u5-1',
      paragraph: 1,
      zhIntent: '引出拿手美食及核心食材（recipe + ingredients）',
      skeleton: 'My favorite home-cooked dish is [菜名], and this simple recipe only needs [食材].',
      branches: [
        {
          id: 'gf-u5-1a',
          label: '西红柿炒蛋 · 国民经典',
          en: 'My favorite dish is stir-fried tomatoes with eggs, and this simple recipe only needs fresh ingredients: two tomatoes, three eggs, oil, and salt.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'My favorite home-cooked dish is stir-fried tomatoes with eggs, a simple yet nutritious recipe using fresh tomatoes, eggs, oil, and a pinch of salt.',
        },
        {
          id: 'gf-u5-1b',
          label: '香浓土豆泥 · 暖心西餐',
          en: 'My favorite dish is creamy mashed potatoes, and this easy recipe needs three fresh ingredients: potatoes, warm milk, and a spoon of butter.',
        },
        {
          id: 'gf-u5-1c',
          label: '鲜果酸奶杯 · 清爽甜点',
          en: 'My favorite snack is a honey fruit bowl, and this healthy recipe only needs simple ingredients like apples, bananas, yogurt, and honey.',
        },
      ],
    },
    {
      id: 'gf-u5-2',
      paragraph: 2,
      zhIntent: '步骤一：清洗切配（First + 祈使句）',
      skeleton: 'First, wash [食材] and cut them into [形状].',
      branches: [
        {
          id: 'gf-u5-2a',
          label: '洗净切块 · 干脆利落',
          en: 'First, wash the fresh tomatoes carefully and cut them into small pieces on a clean board.',
        },
        {
          id: 'gf-u5-2b',
          label: '去皮切丁 · 准备下锅',
          en: 'First, wash and peel the potatoes, then cut them into even pieces so they cook quickly.',
        },
        {
          id: 'gf-u5-2c',
          label: '水果切粒 · 保留鲜甜',
          en: 'First, wash all the fresh fruit cleanly and cut the apples and bananas into bite-sized pieces.',
        },
      ],
    },
    {
      id: 'gf-u5-3',
      paragraph: 2,
      zhIntent: '步骤二：搅拌调和与加热（Next + mix / heat）',
      skeleton: 'Next, [打蛋搅拌/煮熟捣泥], and then heat [油/锅].',
      branches: [
        {
          id: 'gf-u5-3a',
          label: '打蛋搅匀 + 热锅倒油',
          en: 'Next, break the eggs into a bowl, mix them well with chopsticks, and heat two spoons of oil in a pan.',
        },
        {
          id: 'gf-u5-3b',
          label: '煮软捣泥 + 拌入奶香',
          en: 'Next, boil the potatoes until they become soft, then mash them smoothly and mix in warm milk and butter.',
        },
        {
          id: 'gf-u5-3c',
          label: '拌入酸奶 + 滴加蜂蜜',
          en: 'Next, put the fruit pieces into a large glass bowl and mix them gently with cold yogurt and sweet honey.',
        },
      ],
    },
    {
      id: 'gf-u5-4',
      paragraph: 2,
      zhIntent: '步骤三与收尾装盘（Then ... Finally + pour）',
      skeleton: 'Then, [翻炒/调味]. Finally, [装盘上桌].',
      branches: [
        {
          id: 'gf-u5-4a',
          label: '翻炒三分钟 + 加盐装盘',
          en: 'Then, cook the eggs first and add the tomatoes to stir-fry for three minutes; finally, add a little salt and pour the dish onto a warm plate.',
        },
        {
          id: 'gf-u5-4b',
          label: '撒黑胡椒 + 趁热上桌',
          en: 'Then, stir the mixture evenly with a pinch of salt and pepper; finally, spoon the creamy potatoes into a serving bowl.',
        },
        {
          id: 'gf-u5-4c',
          label: '撒上坚果 + 清爽摆盘',
          en: 'Then, sprinkle a few crunchy nuts on top for extra flavor; finally, serve the colorful bowl right away.',
        },
      ],
    },
    {
      id: 'gf-u5-5',
      paragraph: 3,
      zhIntent: '用感叹句赞美美食并升华家的温暖（What a ...! + delicious）',
      skeleton: 'What a [感叹句] it is! Cooking for family [温暖感悟].',
      branches: [
        {
          id: 'gf-u5-5a',
          label: '感叹句 + 烹饪即看得见的爱',
          en: 'What a simple and delicious dish it is! Cooking for my family is truly love made visible and brings warm memories.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'What a mouth-watering and flavorful meal it is! Its wonderful aroma always fills our kitchen with love and warm memories.',
        },
        {
          id: 'gf-u5-5b',
          label: '感叹句 + 共享美味时光',
          en: 'What a delicious and healthy meal it is! Sharing homemade food with loved ones always makes me happy.',
        },
        {
          id: 'gf-u5-5c',
          label: '感叹句 + 劳动的快乐',
          en: 'What a wonderful recipe this is! Making a meal by myself teaches me patience and joy.',
        },
      ],
    },
  ],

  U6: [
    {
      id: 'gf-u6-1',
      paragraph: 1,
      zhIntent: '开篇点出新年决心与目标（At the beginning of + resolution）',
      skeleton: 'At the beginning of this year, I made [三个目标] resolutions for myself.',
      branches: [
        {
          id: 'gf-u6-1a',
          label: '三条清晰成长计划',
          en: 'At the beginning of this year, I made three clear resolutions for myself so that I can become a better learner.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'At the beginning of this year, I set three specific and achievable resolutions to elevate both my mind and body.',
        },
        {
          id: 'gf-u6-1b',
          label: '冲刺梦想 · 锚定方向',
          en: 'At the beginning of the new term, I wrote down three practical resolutions to move closer to my dream.',
        },
        {
          id: 'gf-u6-1c',
          label: '自律启程 · 全新蜕变',
          en: 'Everyone needs a clear direction, so I made three realistic resolutions to improve myself this year.',
        },
      ],
    },
    {
      id: 'gf-u6-2',
      paragraph: 2,
      zhIntent: '计划一：学习与未来职业梦想（First of all + be going to + engineer）',
      skeleton: 'First of all, I am going to [学习行动] because I want to be [职业梦想].',
      branches: [
        {
          id: 'gf-u6-2a',
          label: '英语与科技 · AI 工程师梦',
          en: 'First of all, I am going to improve my English and science every day because I dream of becoming an AI engineer.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'First of all, I am going to prepare systematically in English and STEM subjects to achieve my dream of becoming an AI engineer.',
        },
        {
          id: 'gf-u6-2b',
          label: '每日阅读 · 拓展思维',
          en: 'First of all, I am going to memorize twenty new words and finish one English reading passage every evening.',
        },
        {
          id: 'gf-u6-2c',
          label: '理科攻坚 · 稳步跃升',
          en: 'First of all, I am going to review math and English notes carefully after class to build a solid foundation.',
        },
      ],
    },
    {
      id: 'gf-u6-3',
      paragraph: 2,
      zhIntent: '计划二：体能锻炼与精力充沛（Secondly + physical / energetic）',
      skeleton: 'Secondly, to improve my physical health, I am going to [运动习惯] to stay energetic.',
      branches: [
        {
          id: 'gf-u6-3a',
          label: '晨跑 + 俯卧撑',
          en: 'Secondly, to improve my physical health, I am going to do push-ups and run for twenty minutes daily so I stay energetic.',
        },
        {
          id: 'gf-u6-3b',
          label: '打篮球 + 规律作息',
          en: 'Secondly, I am going to play basketball with friends three times a week and sleep early to stay energetic.',
        },
        {
          id: 'gf-u6-3c',
          label: '均衡饮食 + 户外骑行',
          en: 'Secondly, I plan to eat healthier meals and ride my bike outdoors every weekend to boost my physical health.',
        },
      ],
    },
    {
      id: 'gf-u6-4',
      paragraph: 2,
      zhIntent: '计划三：明智管理时间与条理习惯（Last but not least + wisely）',
      skeleton: 'Last but not least, I will become more organized and use my time wisely by [做法].',
      branches: [
        {
          id: 'gf-u6-4a',
          label: '列出清单 · 告别拖延',
          en: 'Last but not least, I will use my spare time wisely by making a nightly checklist and finishing tasks on time.',
        },
        {
          id: 'gf-u6-4b',
          label: '减少刷屏 · 专注高效',
          en: 'Last but not least, I am going to spend less time on phones and use every evening wisely.',
        },
        {
          id: 'gf-u6-4c',
          label: '周末复盘 · 稳步纠偏',
          en: 'Last but not least, I will check my weekly plan every Sunday to keep myself organized and focused.',
        },
      ],
    },
    {
      id: 'gf-u6-5',
      paragraph: 3,
      zhIntent: '结尾展现自信与必达目标的决心（In a word + confidence / achieve）',
      skeleton: 'In a word, although keeping plans takes effort, I will build confidence and achieve [目标].',
      branches: [
        {
          id: 'gf-u6-5a',
          label: '坚持小步 · 赢得自信',
          en: 'In a word, if I stick to these steps, I will build strong confidence and achieve my goal step by step.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'In a word, although keeping resolutions requires discipline, I am sure I will make remarkable progress and achieve my dream.',
        },
        {
          id: 'gf-u6-5b',
          label: '行胜于言 · 兑现承诺',
          en: 'In a word, actions speak louder than words, and I will keep working hard to achieve every resolution.',
        },
        {
          id: 'gf-u6-5c',
          label: '蓄力当下 · 奔赴未来',
          en: 'In a word, these daily habits will give me lasting confidence and help me achieve a brighter future.',
        },
      ],
    },
  ],

  U7: [
    {
      id: 'gf-u7-1',
      paragraph: 1,
      zhIntent: '设问引入 20 年后的未来并表明积极态度（In 20 years + positive）',
      skeleton: 'What will our future be like in 20 years? I hold a positive attitude and [引出预测].',
      branches: [
        {
          id: 'gf-u7-1a',
          label: '设问开篇 · 积极展望',
          en: 'What will life be like in twenty years? I hold a positive attitude towards the future and have several exciting predictions.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'What will our future look like in twenty years? I hold a positive attitude towards tomorrow and believe technology will reshape our world.',
        },
        {
          id: 'gf-u7-1b',
          label: '科技变革 · 值得期待',
          en: 'In twenty years, our future life will look very different, and I feel positive about the smart changes ahead.',
        },
        {
          id: 'gf-u7-1c',
          label: '绿色智能 · 未来画卷',
          en: 'Whenever I imagine the future in twenty years, I see cleaner cities, smarter schools, and a positive world.',
        },
      ],
    },
    {
      id: 'gf-u7-2',
      paragraph: 2,
      zhIntent: '环境与交通预测（First + there will be fewer / less）',
      skeleton: 'First, there will be fewer [可数复数] and less [不可数名词] in our cities.',
      branches: [
        {
          id: 'gf-u7-2a',
          label: '更少燃油车 + 更少污染',
          en: 'First, our cities will be much greener because there will be fewer fuel cars and less air pollution.',
        },
        {
          id: 'gf-u7-2b',
          label: '清洁能源 + 静音高速交通',
          en: 'First, there will be less pollution and fewer traffic jams because clean smart transport will be much faster.',
        },
        {
          id: 'gf-u7-2c',
          label: '更多公园 + 清新天空',
          en: 'First, there will be fewer crowded roads, less noise, and more green trees around every community.',
        },
      ],
    },
    {
      id: 'gf-u7-3',
      paragraph: 2,
      zhIntent: '智能科技对学习的赋能（Moreover + technology + will）',
      skeleton: 'Moreover, smart technology will make [学习/生活] much more [形容词].',
      branches: [
        {
          id: 'gf-u7-3a',
          label: 'AI 定制学习 · 更高效',
          en: 'Moreover, smart technology will offer personal study plans and make our learning much more efficient.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Moreover, smart technology will reshape how we study, making daily learning extremely efficient and valuable.',
        },
        {
          id: 'gf-u7-3b',
          label: '家庭助手 · 释放时间',
          en: 'Moreover, home technology will handle boring housework so families will have more spare time together.',
        },
        {
          id: 'gf-u7-3c',
          label: '云端课堂 · 跨越距离',
          en: 'Moreover, future technology will connect students worldwide and let us explore science labs virtually.',
        },
      ],
    },
    {
      id: 'gf-u7-4',
      paragraph: 2,
      zhIntent: '辩证思考：机器不会取代人类创造力（However + creativity）',
      skeleton: 'However, robots won’t replace [人类创造力与温情].',
      branches: [
        {
          id: 'gf-u7-4a',
          label: '创造力与情感不可替代',
          en: 'However, robots won’t replace human creativity, kindness, or the warm encouragement from real teachers.',
        },
        {
          id: 'gf-u7-4b',
          label: '工具为辅 · 人类掌舵',
          en: 'However, smart machines will only serve as tools; human creativity will still guide every great invention.',
        },
        {
          id: 'gf-u7-4c',
          label: '平衡科技与真实连接',
          en: 'However, technology cannot replace real friendship, so we will still value face-to-face communication.',
        },
      ],
    },
    {
      id: 'gf-u7-5',
      paragraph: 3,
      zhIntent: '立足当下拥抱未来（In short + challenges and opportunities）',
      skeleton: 'In short, tomorrow will bring [机遇与挑战], so we should [当下行动].',
      branches: [
        {
          id: 'gf-u7-5a',
          label: '夯实当下 · 迎接明天',
          en: 'In short, the future will bring both challenges and opportunities, so we should study hard today to embrace tomorrow.',
        },
        {
          id: 'gf-u7-5b',
          label: '保持好奇 · 创造未来',
          en: 'In short, the best way to predict the future is to create it with curiosity, courage, and positive effort.',
        },
        {
          id: 'gf-u7-5c',
          label: '练就本领 · 逐梦星辰',
          en: 'In short, if we keep learning and stay creative, we will enjoy a brighter future in twenty years.',
        },
      ],
    },
  ],

  U8: [
    {
      id: 'gf-u8-1',
      paragraph: 1,
      zhIntent: '开篇点明良好沟通的重要性并引出建议（communicate + tips）',
      skeleton: 'Good communication helps us [建立信任], so here are three tips to communicate better.',
      branches: [
        {
          id: 'gf-u8-1a',
          label: '化解文字误解 · 三条妙招',
          en: 'Good skills to communicate are the key to strong friendships, so here are three practical tips to avoid texting misunderstandings.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'Learning to communicate effectively is the cornerstone of lasting trust, so here is a practical approach with three useful tips.',
        },
        {
          id: 'gf-u8-1b',
          label: '直击痛点 · 暖心建议',
          en: 'Many students run into misunderstandings while texting, so I want to share three simple ways to communicate better.',
        },
        {
          id: 'gf-u8-1c',
          label: '尊重倾听 · 沟通桥梁',
          en: 'Clear communication builds warm relationships, and three easy habits can help you communicate smoothly with everyone.',
        },
      ],
    },
    {
      id: 'gf-u8-2',
      paragraph: 2,
      zhIntent: '建议一：面对面冷静沟通（To begin with + face to face + if 主将从现）',
      skeleton: 'To begin with, talk face to face; if you [保持冷静], you will [化解误解].',
      branches: [
        {
          id: 'gf-u8-2a',
          label: '面对面交谈 + 保持冷静',
          en: 'To begin with, talk face to face when a problem appears; if you stay calm, you will solve the misunderstanding quickly.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'To begin with, choose a calm talk face to face whenever you feel upset; if you express yourself gently, you will resolve things smoothly.',
        },
        {
          id: 'gf-u8-2b',
          label: '少发情绪文字 · 多用语音/面谈',
          en: 'To begin with, text messages hide your tone; if you talk face to face in a calm voice, your friend will understand you easily.',
        },
        {
          id: 'gf-u8-2c',
          label: '及时澄清 · 不留隔夜愁',
          en: 'To begin with, never wait too long to clear up a doubt; if you talk face to face early, the problem will stay small.',
        },
      ],
    },
    {
      id: 'gf-u8-3',
      paragraph: 2,
      zhIntent: '建议二：做真诚耐心的倾听者（In addition + sincere + listen）',
      skeleton: 'In addition, be a sincere listener; if you [认真倾听], others will [信任你].',
      branches: [
        {
          id: 'gf-u8-3a',
          label: '真诚倾听 · 赢得信赖',
          en: 'In addition, be a sincere and patient listener; if you listen carefully without interrupting, your friends will trust you more.',
        },
        {
          id: 'gf-u8-3b',
          label: '关注对方兴趣 · 延续话题',
          en: 'In addition, stay sincere and listen with genuine interest, and others will happily share their true thoughts with you.',
        },
        {
          id: 'gf-u8-3c',
          label: '换位思考 · 温暖共情',
          en: 'In addition, listen patiently and put yourself in others’ shoes, because sincere respect always opens hearts.',
        },
      ],
    },
    {
      id: 'gf-u8-4',
      paragraph: 2,
      zhIntent: '建议三：留意肢体语言（Finally + body language）',
      skeleton: 'Finally, pay attention to your body language, such as [微笑/眼神交流].',
      branches: [
        {
          id: 'gf-u8-4a',
          label: '微笑 + 眼神交流',
          en: 'Finally, pay attention to your body language—a warm smile and friendly eye contact show that you truly care.',
        },
        {
          id: 'gf-u8-4b',
          label: '挺直站姿 + 点头回应',
          en: 'Finally, use positive body language like nodding gently and keeping an open posture while you listen.',
        },
        {
          id: 'gf-u8-4c',
          label: '语气温和 + 礼貌手势',
          en: 'Finally, match your calm words with polite body language so nobody feels ignored or judged.',
        },
      ],
    },
    {
      id: 'gf-u8-5',
      paragraph: 3,
      zhIntent: '用 if 主将从现鼓励行动收尾（If you practice ... you will ...）',
      skeleton: 'If you practice these skills, you will [收获更棒的人际关系].',
      branches: [
        {
          id: 'gf-u8-5a',
          label: '坚持练习 · 收获长久友谊',
          en: 'If you practice these three simple habits every day, you will communicate smoothly and enjoy much closer friendships.',
          upgradeLabel: '进阶润色',
          upgradedEn: 'If you put this practical approach into practice daily, you will avoid unnecessary misunderstandings and build lasting trust.',
        },
        {
          id: 'gf-u8-5b',
          label: '期待反馈 · 温暖收尾',
          en: 'If you try these tips right away, you will feel more confident in every conversation, and I look forward to your reply.',
        },
        {
          id: 'gf-u8-5c',
          label: '点亮桥梁 · 共赢成长',
          en: 'If we all stay calm, sincere, and attentive, we will turn every talk into a bridge of understanding.',
        },
      ],
    },
  ],
};

export const WRITING_MISSIONS: WritingMissionWithGuided[] = BASE_WRITING_MISSIONS.map((m) => ({
  ...m,
  guidedSentenceFrames: GUIDED_SENTENCE_FRAMES_BY_SECTOR[m.sector] || [],
}));

export function getGuidedSentenceFrames(sector: SectorId): GuidedSentenceFrame[] {
  return GUIDED_SENTENCE_FRAMES_BY_SECTOR[sector] || [];
}
