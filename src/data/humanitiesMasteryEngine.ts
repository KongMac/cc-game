// ============================================================================
// v24 HUMANITIES MASTERY ENGINE (CHINESE 语文 + HISTORY 历史)
// - Grade-aligned (7-9) interactive concept micro-lessons + 2-stage anti-cheat
//   randomized challenge pools.
// - Every run draws 5 randomized questions with shuffled Stage 1 (考点/背景锁定)
//   and Stage 2 (精准作答) options to prevent static answer memorization.
// - Earning >= 90% with clean timing awards Chinese / History Gems & unlocks
//   PUBG Tactical Maps, Weather Modes, and 3D Vehicles.
// - Strict rule: 0 UI emojis, 0 child-facing exam vocabulary.
// ============================================================================

export type HumanitiesSubject = 'chinese' | 'history';

export interface HumanitiesConceptCard {
  id: string;
  subject: HumanitiesSubject;
  gradeBand: '7' | '8' | '9';
  chapter: string;
  title: string;
  formula: string;
  tacticalAnalogy: string;
  keyTrap: string;
  workedExample: string;
}

export interface HumanitiesDynamicQuestion {
  id: string;
  subject: HumanitiesSubject;
  chapter: string;
  tacticalTag: string;
  prompt: string;
  // Stage 1: Principle /考点 / Era-Causal Context Lock
  formulaPrompt: string;
  formulaOptions: string[];
  formulaAnswerIndex: number;
  // Stage 2: Exact judgment / answer
  options: string[];
  answerIndex: number;
  formulaSummary: string;
  explanation: string;
}

interface HumanitiesQuestionTemplate {
  key: string;
  subject: HumanitiesSubject;
  gradeBand: '7' | '8' | '9';
  chapter: string;
  tacticalTag: string;
  prompt: string;
  formulaPrompt: string;
  formulaCorrect: string;
  formulaDistractors: [string, string, string];
  answerCorrect: string;
  answerDistractors: [string, string, string];
  formulaSummary: string;
  explanation: string;
}

export const HUMANITIES_CONCEPT_CARDS: HumanitiesConceptCard[] = [
  // ---- CHINESE (语文) ----
  {
    id: 'cn-poetry-imagery',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 古诗文意象与名句',
    title: '古典意象情感解码矩阵',
    formula: '意象特征 + 时代/处境背景 = 诗人核心情感',
    tacticalAnalogy: '就像通过战区地形标志判断伏击点：明月/鸿雁常指思乡，折柳指惜别，大漠/孤烟指边塞豪情。',
    keyTrap: '切忌脱离全诗语境孤立套标签，同一意象在喜境与悲境中情感色彩会反转。',
    workedExample: '「大漠孤烟直，长河落日圆」以壮阔边塞意象写奇特雄浑风光，体现慷慨开阔气度。',
  },
  {
    id: 'cn-classical-words',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 文言实词与虚词',
    title: '一词多义与高频虚词定位',
    formula: '先判词性（名/动/形/虚）→ 代入上下文检验通顺度',
    tacticalAnalogy: '如同破解加密电台暗语：「之」在动词后多作代词，在名词之间多作助词「的」，在主谓间取消句子独立性。',
    keyTrap: '古今异义词（如「妻子」「交通」「走」「去」）切不可直接按现代汉语字面硬套！',
    workedExample: '「予独爱莲之出淤泥而不染」中「之」位于主谓之间，取消句子独立性，无实义。',
  },
  {
    id: 'cn-rhetoric-grammar',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 修辞手法与表达效果',
    title: '修辞判定与赏析三步法',
    formula: '点明修辞 + 写出事物特征（生动形象/增强气势）+ 表达作者情感',
    tacticalAnalogy: '像识别武器配件效果：比喻让抽象变具象，拟人赋予情态，排比叠加节奏气势，对比突出反差。',
    keyTrap: '有「像、仿佛」的句子不一定是比喻（如表猜测、同类比较或举例均非比喻）。',
    workedExample: '「桃树、杏树、梨树，你不让我，我不让你，都开满了花赶趟儿」运用拟人，写出春花竞放的勃勃生机。',
  },
  {
    id: 'cn-sentence-fix',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 病句辨析与修改',
    title: '六大高频语病快速排雷',
    formula: '提主干（主谓宾搭配）→ 查枝叶（修饰语/否定词/两面词）',
    tacticalAnalogy: '如同枪械出战前故障排查：看到「通过……使……」先查是否缺主语，看到「能否/是否」查后半句是否一面对两面。',
    keyTrap: '「防止不再发生」「切忌不要」属于否定不当，双重否定叠加把原意说反了！',
    workedExample: '病句「通过这次演练，使我提升了战术意识」删去「通过」或「使」，补回句子主语。',
  },
  {
    id: 'cn-modern-logic',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 现代文主旨与论证逻辑',
    title: '论点锁定与论证方法辨析',
    formula: '中心论点（明确判断句）+ 论据（事实/道理）+ 论证方法（举例/比喻/对比/道理）',
    tacticalAnalogy: '如同战报复盘：标题和首尾段常藏核心结论，过渡段承担「承上启下」的枢纽作用。',
    keyTrap: '论题只是讨论对象（短语），中心论点必须是表态鲜明的完整判断句！',
    workedExample: '引用名人名言证明观点属于道理论证，能增强文章说服力与权威性。',
  },

  // ---- HISTORY (历史) ----
  {
    id: 'his-ancient-systems',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 中国古代史制度与变法',
    title: '中央集权制度与改革演进',
    formula: '社会矛盾/生产力发展 → 制度创新（郡县/科举/行省）→ 巩固统一与统治',
    tacticalAnalogy: '如同升级战区指挥链：秦废分封行郡县实现垂直指挥，隋唐创科举打破门第垄断，元朝设行省奠定省级区划基础。',
    keyTrap: '分清朝代对应制度：郡县制（秦）、推恩令（西汉）、科举制（隋创唐完善）、行省制（元）。',
    workedExample: '商鞅变法废井田、奖励耕战、确立县制，使秦国国富兵强，为统一六国奠定基础。',
  },
  {
    id: 'his-modern-treaties',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 中国近代史条约与变局',
    title: '三大不平等条约与社会性质演变',
    formula: '战争背景 → 核心条款（割地/赔款/通商/设厂）→ 半殖民地化程度加深',
    tacticalAnalogy: '用三阶坐标记住近代屈辱脉络：《南京条约》开始沦为 → 《马关条约》大大加深 → 《辛丑条约》完全陷入。',
    keyTrap: '允许外国在通商口岸开设工厂出自《马关条约》，划定东交民巷为使馆界出自《辛丑条约》，切勿混淆！',
    workedExample: '《辛丑条约》严禁人民参加反帝活动，标志清政府沦为帝国主义统治中国的工具。',
  },
  {
    id: 'his-modern-exploration',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 中国近代化救亡探索',
    title: '器物 → 制度 → 思想三层演进',
    formula: '洋务运动（技术）→ 戊戌变法/辛亥革命（制度）→ 新文化运动（思想）',
    tacticalAnalogy: '如同基地升级路线：先学西方造舰造枪（自强求富），再改政治体制（君主立宪→民主共和），最后革新思想（民主科学）。',
    keyTrap: '辛亥革命推翻的是「两千多年的君主专制制度」，不是封建土地制度！',
    workedExample: '洋务运动创办江南制造总局、汉阳铁厂，客观上促进了中国民族资本主义的产生。',
  },
  {
    id: 'his-world-industrial',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 世界近代史工业革命',
    title: '两次工业革命标志与世界格局',
    formula: '能源动力革新（蒸汽→电力/内燃）→ 交通通讯飞跃 → 生产力与世界市场扩张',
    tacticalAnalogy: '第一次工业革命以英国为中心进入「蒸汽时代」（火车/汽船），第二次以美德领先进入「电气时代」（汽车/飞机/电灯）。',
    keyTrap: '珍妮纺纱机标志着第一次工业革命开始，瓦特改良蒸汽机是标志性动力革新，切忌记反！',
    workedExample: '斯蒂芬森设计蒸汽机车开启铁路时代，极大缩短了地区间的空间距离。',
  },
  {
    id: 'his-causal-evidence',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 历史因果与史料实证',
    title: '史料价值分级与因果链分析',
    formula: '一手史料（实物/档案/当时文献）> 二手史料（后人著述/影视）；根本原因看经济与制度',
    tacticalAnalogy: '如同战场取证：现场弹壳与原始电文是一手实证，事后改编故事只能作参考，不可替代核心证据。',
    keyTrap: '区分「直接原因（导火索）」与「根本原因（深层矛盾）」：萨拉热窝事件是一战导火索，帝国主义政治经济发展不平衡才是根本原因。',
    workedExample: '出土的商代甲骨文属于研究商朝历史的第一手实物史料，可信度最高。',
  },
];

const CHINESE_TEMPLATES: HumanitiesQuestionTemplate[] = [
  {
    key: 'cn-q1',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '古诗文意象 · 边塞豪情',
    tacticalTag: '意象解码',
    prompt: '王维《使至塞上》名句「大漠孤烟直，长河落日圆」描绘了怎样的画面意境？',
    formulaPrompt: '第一步（要点锁定）：赏析写景名句应优先从哪两个维度切入？',
    formulaCorrect: '抓取核心意象（大漠/孤烟/长河/落日）与炼字效果（直/圆）体会雄浑意境',
    formulaDistractors: [
      '只看诗句字数多少，忽略意象与空间感',
      '将其强行解读为描写江南水乡的柔美景色',
      '只分析押韵位置，不结合诗人出使边塞的背景',
    ],
    answerCorrect: '以「直」「圆」精准勾勒边塞奇特壮丽、雄浑开阔的苍茫风光',
    answerDistractors: [
      '表现春风和煦、百花争艳的江南园林雅趣',
      '纯粹抒发沉溺酒色、及时行乐的消极情绪',
      '描写市井繁华、车水马龙的都市夜景',
    ],
    formulaSummary: '意象组合（大漠/长河）+ 炼字（直/圆）→ 奇特壮美、雄浑开阔',
    explanation: '「直」写孤烟劲拔坚毅，「圆」写落日苍茫浑厚，勾勒出经典的边塞壮阔画卷。',
  },
  {
    key: 'cn-q2',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '古诗文意象 · 思乡惜别',
    tacticalTag: '意象辨析',
    prompt: '王湾《次北固山下》中「乡书何处达？归雁洛阳边」借用了哪一古典意象来传达情感？',
    formulaPrompt: '第一步（要点锁定）：古典诗词中「鸿雁/归雁」通常承载什么文化寓意？',
    formulaCorrect: '大雁南飞北归且有「鸿雁传书」典故，常寄托游子思乡与书信期盼',
    formulaDistractors: [
      '大雁专指战场凯旋的将领，与思乡无关',
      '大雁代表隐居山林的孤傲清高，仅用于咏物诗',
      '大雁是纯粹写实的农耕节气符号，不带任何情感',
    ],
    answerCorrect: '借「归雁」意象寄托漂泊旅途中对故乡洛阳的深切思念',
    answerDistractors: [
      '借「归雁」讽刺达官显贵奢侈腐化',
      '借「归雁」赞美春季农忙丰收的喜悦',
      '借「归雁」表达建功立业、封狼居胥的豪情',
    ],
    formulaSummary: '归雁（鸿雁传书）+ 乡书 → 游子浓烈思乡之情',
    explanation: '诗人望见北归大雁，托付家书飞往洛阳，将淡淡乡愁自然融入景物之中。',
  },
  {
    key: 'cn-q3',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '文言虚词 · 「之」字用法',
    tacticalTag: '文言虚词',
    prompt: '下列句子中，「之」字的用法与「予独爱莲之出淤泥而不染」完全相同的一项是？',
    formulaPrompt: '第一步（要点锁定）：先判断例句「莲之出淤泥而不染」中「之」的语法功能是什么？',
    formulaCorrect: '位于主语「莲」和谓语「出淤泥而不染」之间，取消句子独立性，无实义',
    formulaDistractors: [
      '作动词使用，意思是「到、往」',
      '作代词使用，指代前面提到的人或物',
      '作结构助词「的」，连接两个名词',
    ],
    answerCorrect: '无丝竹之乱耳，无案牍之劳形（《陋室铭》）',
    answerDistractors: [
      '送杜少府之任蜀州（动词：到、往）',
      '水陆草木之花，可爱者甚蕃（助词：的）',
      '何陋之有（宾语前置的标志）',
    ],
    formulaSummary: '主 + 之 + 谓 → 取消句子独立性（不译）',
    explanation: '「丝竹之乱耳」与「莲之出淤泥」均为「主语 + 之 + 谓语」结构，取消句子独立性。',
  },
  {
    key: 'cn-q4',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '文言实词 · 古今异义',
    tacticalTag: '文言实词',
    prompt: '陶渊明《桃花源记》中「率妻子邑人来此绝境」里的「妻子」与「绝境」在文言中分别指什么？',
    formulaPrompt: '第一步（要点锁定）：遇到文言古今异义词时，正确的翻译原则是？',
    formulaCorrect: '切忌望文生义，需拆分单音节古义并结合上下文还原语境意思',
    formulaDistractors: [
      '直接按现代汉语双音节词义直译即可',
      '把古今异义词当成通假字随便改字',
      '直接省略不译，只翻译句子首尾词',
    ],
    answerCorrect: '「妻子」指妻子和儿女；「绝境」指与人世隔绝的地方',
    answerDistractors: [
      '「妻子」仅指男子的配偶；「绝境」指没有出路的危险境地',
      '「妻子」指父母双亲；「绝境」指风景绝美的仙境',
      '「妻子」指同乡邻居；「绝境」指断绝粮食的荒漠',
    ],
    formulaSummary: '古汉语单音节为主：妻 + 子 = 妻子和儿女；绝 + 境 = 与世隔绝之地',
    explanation: '文言文中「妻」与「子」是两个词，「绝境」亦无现代「走投无路」的贬义。',
  },
  {
    key: 'cn-q5',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '修辞手法 · 精准辨析',
    tacticalTag: '修辞判断',
    prompt: '判断句子「像这样的战术协作精神，值得我们每一个人学习」是否使用了比喻修辞？',
    formulaPrompt: '第一步（要点锁定）：构成比喻修辞必须同时满足什么核心条件？',
    formulaCorrect: '本体与喻体必须是本质不同的两类事物，且存在相似点',
    formulaDistractors: [
      '只要句子中出现「像」「好像」「仿佛」就一定是比喻',
      '只要句子包含形容词描写就一定是比喻',
      '只要把事物写得像人一样说话就是比喻',
    ],
    answerCorrect: '不是比喻，这里的「像」表示举例说明，不存在本体与喻体的转换',
    answerDistractors: [
      '是明喻，把「精神」比作了「学习」',
      '是暗喻，省略了喻词「好像」',
      '是借喻，直接用「战术」代指「人物」',
    ],
    formulaSummary: '有「像」≠ 比喻（表举例、猜测、同类比较均非比喻）',
    explanation: '比喻要求不同类事物之间产生联想，「像这样」只是举例子，并非比喻。',
  },
  {
    key: 'cn-q6',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '病句修改 · 成分残缺与否定',
    tacticalTag: '语病排雷',
    prompt: '下面四个句子中，没有语病、表达完全规范的一项是？',
    formulaPrompt: '第一步（要点锁定）：快速排查病句时，遇到「通过……使……」「防止不再……」应重点检查什么？',
    formulaCorrect: '检查是否介词淹没导致缺主语、多重否定导致语意颠倒，以及前后两面是否呼应',
    formulaDistractors: [
      '只看句子长度，越长的句子越一定有语病',
      '只检查有没有标点符号，不看主谓宾搭配',
      '只要出现「能否」「是否」就一定属于正确句式',
    ],
    answerCorrect: '通过这次沉浸式战术演练，同学们的团队协作意识得到了显著提升。',
    answerDistractors: [
      '通过这次沉浸式战术演练，使同学们的团队协作意识得到了显著提升。',
      '为了防止此类安全事故不再发生，基地升级了全部预警装置。',
      '能否坚持每日复盘错题，是迅速提高解算准确率的关键所在。',
    ],
    formulaSummary: '去「使」留主语；防「防止不再」否定失当；防「能否」一面对两面',
    explanation: '另外三项分别存在「通过……使……」缺主语、「防止不再」否定不当、「能否……是关键」两面对一面问题。',
  },
  {
    key: 'cn-q7',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '现代文论证 · 论证方法与作用',
    tacticalTag: '论证逻辑',
    prompt: '议论文中，作者为了证明「专注与坚持成就卓越」，先列举居里夫人提炼镭的事例，再对比半途而废者的结局。这里主要运用了哪两种论证方法？',
    formulaPrompt: '第一步（要点锁定）：区分论证方法的核心标志是什么？',
    formulaCorrect: '列举典型人物事例为举例论证，将正反两面情况并列比较为对比论证',
    formulaDistractors: [
      '只要文章出现人名就是道理论证',
      '正反对比属于说明文中的列数字方法',
      '举例论证只能用来写记叙文，不能用于议论文',
    ],
    answerCorrect: '举例论证与对比论证，增强了观点的事实说服力与鲜明反差',
    answerDistractors: [
      '比喻论证与排比修辞，纯粹为了增加文采',
      '打比方与举例子，属于事物说明文方法',
      '道理论证与引用论证，完全依赖名人语录',
    ],
    formulaSummary: '典型事例 → 举例论证；正反对照 → 对比论证',
    explanation: '具体事例让论点有事实支撑，正反对比让是非得失更加突出，逻辑更有力量。',
  },
  {
    key: 'cn-q8',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '现代文结构 · 过渡段作用',
    tacticalTag: '行文结构',
    prompt: '某篇文章中间有一段话：「诚然，先进的装备能带来瞬间优势；然而，真正决定胜负的往往是冷静的判断力。」该段在全文结构上起什么作用？',
    formulaPrompt: '第一步（要点锁定）：分析文章中间过渡段的结构作用，标准思路是？',
    formulaCorrect: '前半分句总结上文内容，后半分句引出下文核心论述，形成承上启下',
    formulaDistractors: [
      '位于文章中间的段落只负责点明题目，不联系上下文',
      '转折句只能出现在结尾段，在中间段毫无作用',
      '该段仅用于补充无关背景，可以直接删除',
    ],
    answerCorrect: '承上启下（过渡作用）：承接上文对装备优势的讨论，引出下文对冷静判断力的深入剖析',
    answerDistractors: [
      '开篇点题、总领全文，奠定文章抒情基调',
      '篇末点题、首尾呼应，升华文章主旨',
      '设置悬念、埋下伏笔，推动小说情节高潮',
    ],
    formulaSummary: '前半承上（装备优势）+ 转折「然而」+ 后半启下（冷静判断力）',
    explanation: '抓「诚然……然而……」转折枢纽，一眼锁定承上启下的结构功能。',
  },
];

const HISTORY_TEMPLATES: HumanitiesQuestionTemplate[] = [
  {
    key: 'his-q1',
    subject: 'history',
    gradeBand: '7',
    chapter: '中国古代史 · 秦朝中央集权',
    tacticalTag: '制度创新',
    prompt: '秦始皇统一六国后，在地方废除西周以来的分封制，全面推行郡县制。这一变革最深远的历史意义在于？',
    formulaPrompt: '第一步（时代背景锁定）：分封制与郡县制的本质区别是什么？',
    formulaCorrect: '郡县长官由朝廷直接任免且不得世袭，实现了中央对地方的垂直掌控',
    formulaDistractors: [
      '郡县长官由诸侯王世袭，地方拥有独立军队和财政',
      '郡县制只负责征收粮食，不管地方行政与司法',
      '郡县制是唐朝科举制推行之后才出现的官僚制度',
    ],
    answerCorrect: '加强了中央集权，开创了此后我国历代王朝地方行政的基本模式',
    answerDistractors: [
      '扩大了诸侯王国割据势力，导致春秋战国分裂',
      '彻底废除了皇帝制度，实行贵族共和政治',
      '确立了闭关锁国政策，断绝了丝绸之路贸易',
    ],
    formulaSummary: '废分封 → 行郡县（官僚任免制）→ 奠定后世地方行政基本模式',
    explanation: '郡县制用流动的官僚政治取代血缘世袭分封，极大强化了大一统国家治理。',
  },
  {
    key: 'his-q2',
    subject: 'history',
    gradeBand: '7',
    chapter: '中国古代史 · 科举制与选官',
    tacticalTag: '选官制度',
    prompt: '隋炀帝设置进士科标志着科举制正式确立。与魏晋南北朝的九品中正制相比，科举制最大的历史进步性是？',
    formulaPrompt: '第一步（因果背景锁定）：隋唐推行科举制主要针对此前选官制度的哪一大弊端？',
    formulaCorrect: '九品中正制被门阀世族垄断，「上品无寒门」，科举制改为凭才学选拔',
    formulaDistractors: [
      '此前选官只看武功高低，完全不招录文官',
      '此前选官只面向海外商人，不面向本国士人',
      '科举制是为了扩大地方节度使的自主任官权',
    ],
    answerCorrect: '打破了门第世袭垄断，扩大了统治基础，促进了社会阶层流动与文化繁荣',
    answerDistractors: [
      '将选官权完全下放给地方宗族长老',
      '废除了儒家经典教育，只考察算术与兵法',
      '导致唐朝疆域迅速缩小、经济衰退',
    ],
    formulaSummary: '看门第（九品中正）→ 看才学（科举制）→ 选官权收归中央 + 阶层流动',
    explanation: '科举制把选拔官吏的权力收归中央，成为中国古代延续一千三百多年的重要制度。',
  },
  {
    key: 'his-q3',
    subject: 'history',
    gradeBand: '8',
    chapter: '中国近代史 · 不平等条约演变',
    tacticalTag: '条约坐标',
    prompt: '甲午中日战争后签订的《马关条约》中，哪一条款标志着列强对华经济侵略从「商品输出」转向「资本输出」？',
    formulaPrompt: '第一步（时代背景锁定）：19 世纪末帝国主义阶段，列强对华经济侵略的新特点是什么？',
    formulaCorrect: '不再局限于倾销商品，而是要求直接在中国通商口岸投资开设工厂',
    formulaDistractors: [
      '仅仅要求五口通商并协定关税',
      '要求清政府保证严禁人民参加反帝活动',
      '只要求割让香港岛作为海军补给站',
    ],
    answerCorrect: '允许日本在通商口岸开设工厂',
    answerDistractors: [
      '开放广州、厦门、福州、宁波、上海五处为通商口岸',
      '划定北京东交民巷为使馆界，不准中国人居住',
      '割让香港岛给英国并赔款 2100 万银元',
    ],
    formulaSummary: '《马关条约》（1895）→ 允许设厂 → 资本输出 + 半殖民地化大大加深',
    explanation: '允许外国在华设厂直接利用中国廉价原料与劳动力，沉重打击了中国民族工业。',
  },
  {
    key: 'his-q4',
    subject: 'history',
    gradeBand: '8',
    chapter: '中国近代史 · 近代化救亡阶梯',
    tacticalTag: '近代探索',
    prompt: '从洋务运动到戊戌变法、辛亥革命，再到新文化运动，中国近代化探索呈现出的演进轨迹是？',
    formulaPrompt: '第一步（因果脉络锁定）：按时间先后梳理四次探索各自聚焦的核心层面是？',
    formulaCorrect: '洋务运动学军事与工业技术，维新/辛亥改政治制度，新文化运动革新思想文化',
    formulaDistractors: [
      '先改思想文化，再改政治制度，最后才引进西方机器',
      '四次运动全部停留在购买军舰与枪炮的层面',
      '四次运动均由清政府主动发起以维护君主专制',
    ],
    answerCorrect: '由表及里、层层递进：学习西方器物技术 → 变革政治制度 → 解放思想文化',
    answerDistractors: [
      '由内而外：思想启蒙 → 政治维新 → 军事仿造',
      '始终围绕恢复古代分封制与井田制展开',
      '完全照搬苏联模式，未经历制度与思想探索',
    ],
    formulaSummary: '器物（洋务）→ 制度（维新/辛亥）→ 思想（新文化）',
    explanation: '每一次挫折都推动先进中国人向更深层反思，构成中国近代化的三阶跃升。',
  },
  {
    key: 'his-q5',
    subject: 'history',
    gradeBand: '8',
    chapter: '中国近代史 · 辛亥革命意义',
    tacticalTag: '历史评价',
    prompt: '历史学界高度评价 1911 年辛亥革命是中国近代化的重要里程碑，其最核心的政治成就是？',
    formulaPrompt: '第一步（史实边界锁定）：评价辛亥革命时，必须准确区分它「推翻了什么」和「没有彻底改变什么」？',
    formulaCorrect: '推翻清朝统治、宣告两千多年君主专制制度终结，但未彻底改变半殖民地半封建社会性质',
    formulaDistractors: [
      '彻底完成了反帝反封建任务并建立了社会主义制度',
      '仅仅是一次改良，保留了清朝皇帝的绝对统治权',
      '直接促成了第一次世界大战的结束',
    ],
    answerCorrect: '推翻了清王朝的反动统治，宣告了中国两千多年君主专制制度的终结，使民主共和观念深入人心',
    answerDistractors: [
      '彻底废除了所有不平等条约，实现了民族完全独立',
      '确立了君主立宪制，由光绪皇帝继续掌权',
      '开创了中国近代第一批官办军事工业',
    ],
    formulaSummary: '辛亥革命（1911）→ 终结君主专制 + 建立中华民国 + 民主共和观念',
    explanation: '牢记「终结君主专制制度」这一精准表述，避免误写成「彻底推翻封建制度」。',
  },
  {
    key: 'his-q6',
    subject: 'history',
    gradeBand: '9',
    chapter: '世界近代史 · 第一次工业革命',
    tacticalTag: '工业革命',
    prompt: '18 世纪 60 年代至 19 世纪中期，英国率先完成第一次工业革命。使工厂彻底摆脱自然水力限制、将人类带入「蒸汽时代」的关键突破是？',
    formulaPrompt: '第一步（时代因果锁定）：在棉纺织业机械化之后，制约工厂选址与规模扩张的瓶颈是什么？',
    formulaCorrect: '早期机器依赖水力必须建在河边，急需不受地理与季节限制的通用动力源',
    formulaDistractors: [
      '当时已经普及了高压电网与内燃机汽车',
      '英国缺乏铁矿与煤炭资源，只能完全依赖进口电力',
      '蒸汽机最早是为了给航天火箭提供推进动力',
    ],
    answerCorrect: '瓦特改进的蒸汽机投入使用，提供了高效便捷的通用动力',
    answerDistractors: [
      '爱迪生发明耐用白炽灯泡，开启电气照明',
      '莱特兄弟试飞双翼飞机，实现人类蓝天梦想',
      '卡尔·本茨制造出内燃机驱动的三轮汽车',
    ],
    formulaSummary: '珍妮机（开端）→ 瓦特改良蒸汽机（核心动力）→ 蒸汽时代',
    explanation: '瓦特改良蒸汽机是第一次工业革命最标志性的动力革新；电灯、汽车、飞机均属第二次工业革命。',
  },
  {
    key: 'his-q7',
    subject: 'history',
    gradeBand: '9',
    chapter: '世界近代史 · 第二次工业革命',
    tacticalTag: '科技跃迁',
    prompt: '与第一次工业革命相比，19 世纪六七十年代兴起的第二次工业革命最显著的时代特征是？',
    formulaPrompt: '第一步（时代对比锁定）：两次工业革命在「科学与技术结合」及「领先国家」上有什么差异？',
    formulaCorrect: '第二次工业革命中科学研究与工业生产紧密结合，且在美、德等多国同时展开',
    formulaDistractors: [
      '第二次工业革命仅在英国一国发生，其他国家毫无参与',
      '第二次工业革命完全靠工匠凭经验摸索，与科学理论无关',
      '第二次工业革命的主要能源仍是水力与风力',
    ],
    answerCorrect: '电力和内燃机成为新能源动力，科学研究同工业生产紧密结合，人类迈入「电气时代」',
    answerDistractors: [
      '手工作坊彻底取代现代大工厂成为主流生产方式',
      '人类首次发明造纸术与活字印刷术',
      '欧洲开始新航路开辟，哥伦布首次到达美洲',
    ],
    formulaSummary: '电力/内燃机 + 科产紧密结合 + 美德领先 → 电气时代',
    explanation: '电磁感应理论直接催生发电机与电动机，使科技成为驱动生产力的核心引擎。',
  },
  {
    key: 'his-q8',
    subject: 'history',
    gradeBand: '9',
    chapter: '历史方法论 · 史料实证与因果',
    tacticalTag: '史料实证',
    prompt: '研究商朝社会经济与政治生活时，下列四项材料中属于可信度最高「第一手史料」的是？',
    formulaPrompt: '第一步（史学原则锁定）：区分第一手史料与第二手史料的标准是什么？',
    formulaCorrect: '第一手史料是历史事件发生当时留下的实物、铭文或原始记录，未经后人再加工',
    formulaDistractors: [
      '凡是现代拍成纪录片或电视剧的都属于第一手史料',
      '篇幅越长、文采越华丽的后世小说可信度越高',
      '民间口耳相传的神话故事比考古文物更直接可靠',
    ],
    answerCorrect: '河南安阳殷墟考古发掘出土的商代甲骨文卜辞与青铜器',
    answerDistractors: [
      '明代神魔小说《封神演义》中关于商纣王的描写',
      '现代历史畅销书作家改编的商朝人物传记',
      '当代影视剧《封神》中的服装与宫殿布景',
    ],
    formulaSummary: '第一手史料 = 当时实物/遗址/原始铭文（殷墟甲骨文）',
    explanation: '殷墟甲骨文是商朝人当时刻写的占卜与记事档案，属于直接还原商史的一手实证。',
  },
];

function shuffleWithAnswer(
  correct: string,
  distractors: string[]
): { options: string[]; answerIndex: number } {
  const unique = [correct];
  for (const d of distractors) {
    if (!unique.includes(d)) unique.push(d);
  }
  const pool = unique.slice(0, 4);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return { options: pool, answerIndex: pool.indexOf(correct) };
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateHumanitiesChallengeRun(
  subject: HumanitiesSubject,
  gradeBand: '7' | '8' | '9' = '8'
): HumanitiesDynamicQuestion[] {
  const runId = Date.now().toString(36);
  const bank = subject === 'chinese' ? CHINESE_TEMPLATES : HISTORY_TEMPLATES;

  // Prioritize grade-band matched items first, then fill to 5 randomized questions
  const matched = shuffleArray(bank.filter((q) => q.gradeBand === gradeBand));
  const others = shuffleArray(bank.filter((q) => q.gradeBand !== gradeBand));
  const selected = shuffleArray([...matched, ...others].slice(0, 5));

  return selected.map((tpl, idx) => {
    const stage1 = shuffleWithAnswer(tpl.formulaCorrect, tpl.formulaDistractors);
    const stage2 = shuffleWithAnswer(tpl.answerCorrect, tpl.answerDistractors);
    return {
      id: `${tpl.key}-${runId}-${idx}`,
      subject: tpl.subject,
      chapter: tpl.chapter,
      tacticalTag: tpl.tacticalTag,
      prompt: tpl.prompt,
      formulaPrompt: tpl.formulaPrompt,
      formulaOptions: stage1.options,
      formulaAnswerIndex: stage1.answerIndex,
      options: stage2.options,
      answerIndex: stage2.answerIndex,
      formulaSummary: tpl.formulaSummary,
      explanation: tpl.explanation,
    };
  });
}
