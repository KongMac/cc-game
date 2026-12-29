// ============================================================================
// v24 HUMANITIES MASTERY ENGINE (CHINESE 语文 + HISTORY 历史 · GRADES 7 / 8 / 9)
// - Strictly grade-separated (7 / 8 / 9) concept micro-lessons (5 per grade) +
//   2-stage anti-cheat randomized challenge pools (5 dedicated questions per grade).
// - Zero cross-grade mixing, zero placeholder options, strictly 4 distinct options.
// - Strict rule: 0 UI emojis, 0 child-facing exam vocabulary.
// ============================================================================

export type HumanitiesSubject = 'chinese' | 'history';
export type HumanitiesGradeBand = '7' | '8' | '9';

export interface HumanitiesConceptCard {
  id: string;
  subject: HumanitiesSubject;
  gradeBand: HumanitiesGradeBand;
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
  gradeBand: HumanitiesGradeBand;
  chapter: string;
  tacticalTag: string;
  prompt: string;
  // Stage 1: Principle / Era-Causal Context Lock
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
  gradeBand: HumanitiesGradeBand;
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
  // ==================== CHINESE GRADE 7 ====================
  {
    id: 'cn-g7-imagery',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 古诗意象解码',
    title: '思乡与边塞意象情感矩阵',
    formula: '核心意象（明月/归雁/大漠/孤烟）+ 诗人身世处境 = 情感主旨',
    tacticalAnalogy: '如同识别战区地标：归雁与明月多指向思乡，折柳指向惜别，大漠孤烟指向边塞壮阔。',
    keyTrap: '不可脱离全诗语境孤立套用标签，需结合诗人当时心境综合判断。',
    workedExample: '「乡书何处达？归雁洛阳边」借北归大雁寄托游子思乡之情。',
  },
  {
    id: 'cn-g7-rhetoric',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 修辞手法辨析',
    title: '比喻拟人与非比喻排雷',
    formula: '点明修辞 + 事物特征（生动形象/气势磅礴）+ 情感态度',
    tacticalAnalogy: '像辨别配件效果：比喻把抽象变具体，拟人赋予情态，排比增强语言节奏。',
    keyTrap: '句子里有「像、仿佛」不一定是比喻（举例、猜测、同类比较均非比喻）！',
    workedExample: '「桃树、杏树、梨树，你不让我，我不让你」运用拟人写出春花竞放生机。',
  },
  {
    id: 'cn-g7-lunyu',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 论语与文言入门',
    title: '学习态度与方法名句精解',
    formula: '先辨通假与古义 → 再析「学」与「思」的辩证关系',
    tacticalAnalogy: '如同战后复盘：只训练不复盘容易盲目（罔），只空想不实战容易悬空（殆）。',
    keyTrap: '「不亦说乎」的「说」通「悦」（愉快），切忌读作说话的说！',
    workedExample: '「学而不思则罔，思而不学则殆」强调学习与思考必须相辅相成。',
  },
  {
    id: 'cn-g7-narration',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 记叙文人物描写',
    title: '动作神态与细节描写赏析',
    formula: '描写方法（动作/语言/神态/心理）+ 精准动词 + 人物性格/品质',
    tacticalAnalogy: '像慢动作回放战术操作，抓准关键动词就能读懂人物内心波动。',
    keyTrap: '不要只写「很生动」，必须落到具体人物性格或情感上！',
    workedExample: '朱自清《背影》中「攀、缩、倾」连贯动词凸显父爱的深沉厚重。',
  },
  {
    id: 'cn-g7-idioms',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 成语与词义辨析',
    title: '高频易误成语情感色彩与对象',
    formula: '辨褒贬色彩 + 看适用对象 + 防望文生义',
    tacticalAnalogy: '选词如选口径，褒义词不能装在反派行为上，适用对象错位就会卡壳。',
    keyTrap: '「忍俊不禁」已含「笑」意，后面绝不可再加「笑起来」造成语义重复！',
    workedExample: '「美轮美奂」形容房屋建筑高大华美，不可用于形容自然风景或表演。',
  },

  // ==================== CHINESE GRADE 8 ====================
  {
    id: 'cn-g8-zhi',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 文言高频虚词',
    title: '「之」「其」「而」多义定位',
    formula: '先判前后词性 → 代入结构（动+之=代词；主+之+谓=取消独立性）',
    tacticalAnalogy: '如同译码电台暗语：看清「之」左右站着名词还是动词，一秒确定身份。',
    keyTrap: '「主语 + 之 + 谓语」中的「之」无实义，翻译时直接省略不译！',
    workedExample: '「予独爱莲之出淤泥而不染」中「之」位于主谓之间，取消句子独立性。',
  },
  {
    id: 'cn-g8-gujin',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 文言古今异义',
    title: '单音节拆分还原古义法',
    formula: '把双音节词拆成两个单音节古词，结合语境还原',
    tacticalAnalogy: '古代密码常把两个词并列书写，「妻子」是妻和子，「交通」是交错相通。',
    keyTrap: '「走」在古文中多指「跑」，「去」多指「离开」，切勿按现代词义直译！',
    workedExample: '《桃花源记》「率妻子邑人来此绝境」中「绝境」指与世隔绝之地。',
  },
  {
    id: 'cn-g8-bingju',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 病句辨析与修改',
    title: '缺主语、否定不当与两面对一面',
    formula: '提主干（主谓宾搭配）→ 查介词/否定词/两面词呼应',
    tacticalAnalogy: '看到「通过……使……」先查主语是否被淹没，看到「防止不再」查否定是否说反。',
    keyTrap: '「能否」「是否」是两面词，后半句必须同样具备两面性才能匹配！',
    workedExample: '「通过演练，使我进步」删去「通过」或「使」即可补回主语。',
  },
  {
    id: 'cn-g8-shuoming',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 说明文方法与语言',
    title: '说明方法判定与准确性赏析',
    formula: '举例子/列数字/作比较/打比方 + 准确具体说明了事物某特征',
    tacticalAnalogy: '像武器参数手册：列数字讲精确，作比较显优势，打比方通俗易懂。',
    keyTrap: '「大约」「左右」「据统计」等限制词不可删除，删去会违背事实准确性！',
    workedExample: '「赵州桥全长 50.82 米」运用列数字，准确具体说明桥体规模。',
  },
  {
    id: 'cn-g8-news',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 新闻与实用文体',
    title: '倒金字塔结构与导语提炼',
    formula: '标题（核心事件）→ 导语（首段概括何人何时何地何事）→ 主体（细节补充）',
    tacticalAnalogy: '如同战地急报：最重要情报必须放在第一句，确保指挥官一秒抓取主干。',
    keyTrap: '压缩新闻一句话概括时，务必保留核心对象与关键动作，删去次要修饰！',
    workedExample: '消息导语通常位于正文第一段，集中交代新闻最核心的事实要素。',
  },

  // ==================== CHINESE GRADE 9 ====================
  {
    id: 'cn-g9-argument',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 议论文论证逻辑',
    title: '论点锁定与论证方法辨析',
    formula: '中心论点（明确判断句）+ 论证方法（举例/道理/对比/比喻论证）',
    tacticalAnalogy: '战报复盘先找结论（论点），再看支撑证据是典型案例还是名言道理。',
    keyTrap: '论题只是短语（如「谈专注」），中心论点必须是鲜明完整的判断句！',
    workedExample: '先举居里夫人事例再对比半途而废者，属于举例论证与对比论证结合。',
  },
  {
    id: 'cn-g9-transition',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 现代文篇章结构',
    title: '过渡段与首尾呼应功能',
    formula: '结构作用（承上启下/铺垫伏笔/照应开头）+ 内容概括',
    tacticalAnalogy: '过渡段像战区枢纽桥梁，前半句收束上文战果，后半句开启下一阶段推进。',
    keyTrap: '分析段落作用时必须同时兼顾「结构」与「内容」两层面，缺一不可！',
    workedExample: '「诚然……然而……」句式常承担承上启下的逻辑转折过渡作用。',
  },
  {
    id: 'cn-g9-novel-env',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 小说环境描写',
    title: '自然环境描写四重作用',
    formula: '交代背景 + 渲染气氛 + 烘托人物心情 + 推动情节发展',
    tacticalAnalogy: '就像战区切换暴雨或浓雾天气，既烘托紧迫氛围，又直接推动行动转折。',
    keyTrap: '切忌泛泛而谈「描写景色优美」，必须紧扣人物处境与后文情节变化！',
    workedExample: '《故乡》开篇阴晦深冬的苍黄天色，渲染萧索气氛并烘托「我」的悲凉心境。',
  },
  {
    id: 'cn-g9-prose-classic',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 经典古文主旨',
    title: '忧乐观与家国担当名篇精读',
    formula: '借景抒情 / 托物言志 / 叙议结合 → 升华士人济世情怀',
    tacticalAnalogy: '读《岳阳楼记》要看清「迁客骚人」的以物喜悲，如何反衬「古仁人」的先忧后乐。',
    keyTrap: '「微斯人，吾谁与归」中「微」意为「如果没有」，不是「微小」！',
    workedExample: '「先天下之忧而忧，后天下之乐而乐」集中彰显范仲淹的政治抱负。',
  },
  {
    id: 'cn-g9-poetry-eval',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 诗词炼字与用典',
    title: '典故解码与哲理诗句赏析',
    formula: '释典故原意 + 联诗人现实遭遇 + 悟蕴含的人生哲理',
    tacticalAnalogy: '用典如同调用历史加密指令，用短短几字压缩整段典故的情感厚度。',
    keyTrap: '「沉舟侧畔千帆过，病树前头万木春」既有身世感叹，更有新事物取代旧事物的豁达哲理！',
    workedExample: '李白「长风破浪会有时」借宗悫典故抒发冲破阻碍的豪迈信念。',
  },

  // ==================== HISTORY GRADE 7 ====================
  {
    id: 'his-g7-qin',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 秦朝中央集权',
    title: '废分封行郡县与大一统巩固',
    formula: '郡县制（官僚任免不世袭）+ 统一文字度量衡货币 → 巩固中央集权',
    tacticalAnalogy: '用中央直管指挥官取代世袭诸侯，彻底打通全国垂直指挥链。',
    keyTrap: '郡县制开创了此后我国历代王朝地方行政的基本模式，而非西周分封制！',
    workedExample: '秦始皇以小篆统一文字、圆形方孔半两钱统一货币，促进经济文化交流。',
  },
  {
    id: 'his-g7-shangyang',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 战国商鞅变法',
    title: '耕战改革与秦国崛起根源',
    formula: '废井田允买卖 + 奖励耕织军功 + 确立县制 → 秦国国富兵强',
    tacticalAnalogy: '按战功授爵打破旧贵族躺赢机制，让全军战斗力瞬间飙升。',
    keyTrap: '商鞅变法中最触动旧贵族世袭特权的是「废除贵族的世袭特权、奖励军功」！',
    workedExample: '商鞅变法使秦国一跃成为战国后期最强盛的诸侯国，为统一奠基。',
  },
  {
    id: 'his-g7-silkroad',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 汉通西域与丝绸之路',
    title: '张骞通西域与东西方交通动脉',
    formula: '长安 → 河西走廊 → 西域 → 中亚西亚 → 欧洲（大秦）',
    tacticalAnalogy: '如同开辟跨大陆战略补给线，丝绸漆器西出，良马葡萄胡琴东来。',
    keyTrap: '西汉设置「西域都护」（公元前 60 年）标志西域正式归属中央政权！',
    workedExample: '丝绸之路成为古代东西方往来的大动脉，极大促进了中外交往。',
  },
  {
    id: 'his-g7-keju',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 隋唐科举制',
    title: '从门第世袭到凭才学选官',
    formula: '隋炀帝创进士科 → 唐太宗扩充 / 武则天创殿试 → 打破门第垄断',
    tacticalAnalogy: '把选拔指挥官的权力从世家大族收归中央，寒门俊才也能凭实力入局。',
    keyTrap: '科举制正式确立的标志是「隋炀帝创立进士科」，不是唐太宗！',
    workedExample: '科举制扩大了统治基础，促进了社会阶层流动与唐诗文化繁荣。',
  },
  {
    id: 'his-g7-yuan-province',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 元朝行省与边疆治理',
    title: '行省制度与台湾西藏管辖',
    formula: '中书省直辖腹里 + 地方设行中书省 + 澎湖巡检司（台湾）+ 宣政院（西藏）',
    tacticalAnalogy: '面对空前辽阔疆域，建立省级战区网格，实现边疆与内地一体化管辖。',
    keyTrap: '宣政院管辖西藏，澎湖巡检司管辖澎湖和琉球（台湾），切忌记混！',
    workedExample: '元朝行省制度在历史上影响深远，奠定了今天我国省级行政区划基础。',
  },

  // ==================== HISTORY GRADE 8 ====================
  {
    id: 'his-g8-treaties',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 不平等条约演变',
    title: '南京 / 马关 / 辛丑三阶半殖民地化',
    formula: '《南京条约》开始沦为 → 《马关条约》大大加深 → 《辛丑条约》完全陷入',
    tacticalAnalogy: '用三阶坐标锁定近代屈辱转折：商品输出 → 允许设厂资本输出 → 严禁反帝沦为工具。',
    keyTrap: '允许在通商口岸开设工厂出自《马关条约》，划东交民巷为使馆界出自《辛丑条约》！',
    workedExample: '《辛丑条约》标志着中国完全陷入半殖民地半封建社会的深渊。',
  },
  {
    id: 'his-g8-modernization',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 近代化救亡探索',
    title: '器物 → 制度 → 思想三阶递进',
    formula: '洋务运动（技术）→ 戊戌变法/辛亥革命（制度）→ 新文化运动（思想）',
    tacticalAnalogy: '基地升级先学造舰造枪，再革新政治体制，最后解放思想观念。',
    keyTrap: '洋务运动的根本目的是维护清王朝统治，客观上促进了民族资本主义产生！',
    workedExample: '中国近代化探索呈现出由表及里、层层深入的鲜明历史轨迹。',
  },
  {
    id: 'his-g8-xinhai',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 辛亥革命与民国建立',
    title: '终结君主专制与民主共和观念',
    formula: '武昌起义（1911）→ 中华民国建立 → 《中华民国临时约法》',
    tacticalAnalogy: '一举推翻统治两千余年的帝制架构，开启近代政治民主化新篇章。',
    keyTrap: '辛亥革命终结的是「两千多年的君主专制制度」，并未彻底改变半殖民地半封建社会性质！',
    workedExample: '《中华民国临时约法》是中国历史上第一部具有资产阶级共和国宪法性质的重要文件。',
  },
  {
    id: 'his-g8-may4',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 五四运动与新民主主义开端',
    title: '爱国风暴与工人阶级登上历史舞台',
    formula: '巴黎和会外交失败（导火索）→ 北京学生先锋 → 上海工人主力 → 新民主主义革命开端',
    tacticalAnalogy: '运动中心从北京转到上海、主力从学生转向工人，推动救亡力量质变升级。',
    keyTrap: '五四运动标志中国旧民主主义革命走向新民主主义革命的伟大转折！',
    workedExample: '五四运动促进了马克思主义同中国工人运动的结合。',
  },
  {
    id: 'his-g8-anti-japanese',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 抗日战争与民族觉醒',
    title: '全民族抗战与伟大胜利意义',
    formula: '九一八（局部开端）→ 七七事变（全民族抗战）→ 抗日民族统一战线 → 1945 伟大胜利',
    tacticalAnalogy: '正面战场与敌后战场战略协同，凝聚全民族力量赢得近代首次完全胜利。',
    keyTrap: '九一八事变（1931）是局部抗战起点，七七事变（1937）是全民族抗战起点！',
    workedExample: '抗日战争的胜利洗雪了近代以来的民族耻辱，成为中华民族走向复兴的重要转折点。',
  },

  // ==================== HISTORY GRADE 9 ====================
  {
    id: 'his-g9-renaissance',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 文艺复兴与新航路开辟',
    title: '人文主义思潮与世界开始连为整体',
    formula: '文艺复兴（人文主义思想解放）+ 新航路开辟（世界市场雏形）→ 促进资本主义发展',
    tacticalAnalogy: '一面打破中世纪思想枷锁，一面打通跨洋航道让世界从分散走向整体。',
    keyTrap: '麦哲伦船队完成人类首次环球航行，哥伦布发现美洲新大陆，达·伽马到达印度！',
    workedExample: '文艺复兴核心思想是人文主义，强调以人为中心而非以神为中心。',
  },
  {
    id: 'his-g9-industrial1',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 第一次工业革命',
    title: '蒸汽时代与现代工厂制度确立',
    formula: '珍妮纺纱机（开端）→ 瓦特改良蒸汽机（核心动力）→ 蒸汽机车/铁路时代',
    tacticalAnalogy: '蒸汽机让工厂彻底摆脱河流选址限制，生产效率爆发式跃升。',
    keyTrap: '第一次工业革命以英国为中心，珍妮机是开端，瓦特改良蒸汽机是标志性动力突破！',
    workedExample: '斯蒂芬森设计蒸汽机车开启铁路时代，极大缩短了地域时空距离。',
  },
  {
    id: 'his-g9-industrial2',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 第二次工业革命',
    title: '电气时代与科学研究紧密结合',
    formula: '电力/内燃机新能源 + 科学与技术紧密结合 + 美德领先 → 垄断组织与电气时代',
    tacticalAnalogy: '电灯、汽车、飞机相继问世，科学理论直接转化为前沿工业战力。',
    keyTrap: '第二次工业革命最显著特点是「科学研究同工业生产紧密结合」且美德领先！',
    workedExample: '卡尔·本茨制造内燃机汽车、莱特兄弟试飞飞机均属第二次工业革命成就。',
  },
  {
    id: 'his-g9-ww1-causes',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 一战根源与世界格局',
    title: '根本原因与导火索精准区分',
    formula: '根本原因（帝国主义政治经济发展不平衡）vs 直接导火索（萨拉热窝事件）',
    tacticalAnalogy: '火药桶早已堆满（深层利益冲突），导火索只是一颗火星，绝不能把火星当成根本原因。',
    keyTrap: '一战性质是帝国主义掠夺战争，两大军事集团为三国同盟与三国协约！',
    workedExample: '萨拉热窝事件成为第一次世界大战爆发的直接导火索。',
  },
  {
    id: 'his-g9-evidence',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 史料实证方法论',
    title: '第一手史料与第二手史料辨析',
    formula: '第一手史料（当时实物/遗址/原始档案）可信度 > 第二手史料（后人著述/影视）',
    tacticalAnalogy: '如同战地取证：原始电报与出土实物是铁证，后世小说与影视只能作参考。',
    keyTrap: '考古出土的遗址文物、当时官方档案与亲历者日记均属于第一手史料！',
    workedExample: '河南安阳殷墟出土的商代甲骨文属于研究商朝历史的第一手实物史料。',
  },
];

// ============================================================================
// CHINESE QUESTIONS: 5 DEDICATED PER GRADE (7 / 8 / 9) = 15 TOTAL
// ============================================================================

const CHINESE_TEMPLATES: HumanitiesQuestionTemplate[] = [
  // ---- CHINESE GRADE 7 (5 QUESTIONS) ----
  {
    key: 'cn-g7-q1',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 古诗意象解码',
    tacticalTag: '思乡意象',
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
    key: 'cn-g7-q2',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 修辞手法辨析',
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
    key: 'cn-g7-q3',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 论语名句精解',
    tacticalTag: '文言启蒙',
    prompt: '《论语》名句「学而不思则罔，思而不学则殆」中的「罔」与「殆」分别是什么意思？',
    formulaPrompt: '第一步（要点锁定）：理解这句对举名言的核心切入点是什么？',
    formulaCorrect: '抓住「学」与「思」的辩证互补关系，推知偏废任何一方产生的负面后果',
    formulaDistractors: [
      '把「罔」直接按现代字义理解成渔网',
      '认为这句话主张只读书不用思考',
      '认为这句话主张只空想不用学习',
    ],
    answerCorrect: '「罔」指迷惑而无所得；「殆」指疑惑、陷入困境',
    answerDistractors: [
      '「罔」指编织渔网；「殆」指非常快乐',
      '「罔」指忘记时间；「殆」指精力充沛',
      '「罔」指目光短浅；「殆」指迅速成功',
    ],
    formulaSummary: '只学不思 → 罔（迷惑）；只思不学 → 殆（疑惑）',
    explanation: '学习与思考必须结合，死读书会感到迷惑，凭空冥想则容易陷入疑惑困境。',
  },
  {
    key: 'cn-g7-q4',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 人物细节描写',
    tacticalTag: '动作赏析',
    prompt: '朱自清《背影》中写父亲买橘子：「他用两手攀着上面，两脚再向上缩；他肥胖的身子向左微倾，显出努力的样子。」这段描写最核心的表达效果是？',
    formulaPrompt: '第一步（要点锁定）：赏析连续动词组成的动作描写应从哪一步入手？',
    formulaCorrect: '紧扣「攀、缩、倾」等精准动词，体会人物动作艰难背后的深厚情感',
    formulaDistractors: [
      '只说明月台修得太高，与人物感情无关',
      '把它当成夸张修辞，纯粹为了制造滑稽效果',
      '只关注句子字数长短，忽略动词的精准性',
    ],
    answerCorrect: '通过「攀、缩、倾」等细腻动作描写，真实刻画父亲爬月台的艰难，饱含深沉无私的父爱',
    answerDistractors: [
      '运用排比修辞展示父亲身手矫健、行动迅速',
      '通过环境描写渲染车站喧闹繁华的气氛',
      '用心理描写直接批判旧社会铁路设施落后',
    ],
    formulaSummary: '动作细节（攀/缩/倾）→ 刻画艰难 → 凸显深沉父爱',
    explanation: '几个极朴实的动词把父亲不顾年迈体胖、执意为儿子买橘子的深情刻画得感人至深。',
  },
  {
    key: 'cn-g7-q5',
    subject: 'chinese',
    gradeBand: '7',
    chapter: '七年级 · 成语辨析运用',
    tacticalTag: '成语排雷',
    prompt: '下列句子中，加括号成语使用完全恰当的一项是？',
    formulaPrompt: '第一步（要点锁定）：辨析成语正误必须核查哪三大维度？',
    formulaCorrect: '核查成语本身含义（防语义重复）、褒贬情感色彩及适用对象是否匹配',
    formulaDistractors: [
      '只要成语听起来文雅四字整齐就一定正确',
      '不用管褒贬色彩，好词坏词可以随意混用',
      '只看句子里有没有出现标点符号即可判断',
    ],
    answerCorrect: '经过反复调试，这台新型模拟舱的每一个细节都设计得（精益求精）。',
    answerDistractors: [
      '听了这个幽默的战术段子，大家（忍俊不禁）地大笑起来。',
      '山谷间瀑布飞泻、云雾缭绕，自然风光真是（美轮美奂）。',
      '他为了这次团队演练（处心积虑）地准备了整整一周。',
    ],
    formulaSummary: '忍俊不禁含「笑」意忌重复；美轮美奂指建筑；处心积虑为贬义词',
    explanation: '「精益求精」指好了还求更好，符合语境；其余三项分别存在语义重复、对象错位、褒贬误用。',
  },

  // ---- CHINESE GRADE 8 (5 QUESTIONS) ----
  {
    key: 'cn-g8-q1',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 文言虚词定位',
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
    key: 'cn-g8-q2',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 文言古今异义',
    tacticalTag: '古今异义',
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
    key: 'cn-g8-q3',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 病句辨析修改',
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
    explanation: '其余三项分别存在缺主语、否定不当与两面对一面语病。',
  },
  {
    key: 'cn-g8-q4',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 说明方法与语言',
    tacticalTag: '说明方法',
    prompt: '茅以升《中国石拱桥》写道：「赵州桥非常雄伟，全长 50.82 米，两端宽 9.6 米，中部略窄，宽约 9 米。」句中的「约」字能否删去？为什么？',
    formulaPrompt: '第一步（要点锁定）：分析说明文限制性词语（「约、大约、左右」）能否删去的规范思路是？',
    formulaCorrect: '表态不能删 + 解释词语表估计/限制含义 + 说明删后与客观事实不符，体现说明文语言准确性',
    formulaDistractors: [
      '可以删去，因为说明文不需要精确表达数据',
      '可以删去，去掉「约」字后句子变得更简短有力',
      '不能删是因为「约」字运用了拟人修辞手法',
    ],
    answerCorrect: '不能删去；「约」表示估计，说明中部宽度接近 9 米而非绝对精准，删去后与事实不符，体现了说明文语言的准确严密',
    answerDistractors: [
      '可以删去；因为前文已经有了小数数据，这里不必再严谨',
      '不能删去；因为「约」字渲染了石拱桥神秘浪漫的抒情氛围',
      '可以删去；去掉后反而能增强议论文的辩论气势',
    ],
    formulaSummary: '「约」表估计 → 体现说明文语言准确性与严密性',
    explanation: '说明文限制性词语精准界定事实边界，删去会使表述过于绝对而失实。',
  },
  {
    key: 'cn-g8-q5',
    subject: 'chinese',
    gradeBand: '8',
    chapter: '八年级 · 边塞诗炼字赏析',
    tacticalTag: '边塞炼字',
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

  // ---- CHINESE GRADE 9 (5 QUESTIONS) ----
  {
    key: 'cn-g9-q1',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 议论文论证方法',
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
    key: 'cn-g9-q2',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 现代文过渡结构',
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
  {
    key: 'cn-g9-q3',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 小说环境描写',
    tacticalTag: '环境烘托',
    prompt: '鲁迅小说《故乡》开篇写道：「时候既然是深冬；渐近故乡时，天气又阴晦了，冷风吹进船舱中，呜呜的响……」这段自然环境描写的主要作用是？',
    formulaPrompt: '第一步（要点锁定）：分析小说中自然环境描写的作用应紧扣哪几方面？',
    formulaCorrect: '交代时间背景，渲染荒凉萧索气氛，烘托人物悲凉心境并为后文情节铺垫',
    formulaDistractors: [
      '仅仅是作者随手记录天气预报，与主题无关',
      '说明故乡冬季风景秀丽宜人、生机勃勃',
      '纯粹为了凑足文章字数，可以随意删去',
    ],
    answerCorrect: '交代深冬回乡背景，渲染阴冷萧索的气氛，烘托「我」看到故乡破败时的悲凉心境',
    answerDistractors: [
      '赞美江南冬日银装素裹、喜庆祥和的节日景象',
      '表现主人公衣锦还乡、意气风发的自豪心情',
      '运用列数字方法说明船舱的保温性能',
    ],
    formulaSummary: '深冬阴晦冷风 → 渲染萧索气氛 + 烘托悲凉心境',
    explanation: '景语即情语，阴晦冷风为全篇定下沉重悲凉的感情基调。',
  },
  {
    key: 'cn-g9-q4',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 岳阳楼记名句',
    tacticalTag: '古文主旨',
    prompt: '范仲淹《岳阳楼记》中「微斯人，吾谁与归」里的「微」字如何准确理解？',
    formulaPrompt: '第一步（要点锁定）：理解文言虚词/实词在假设感叹句中的古义，应如何切入？',
    formulaCorrect: '结合前文对「古仁人」先忧后乐品格的赞叹，判断「微」表否定假设「如果没有」',
    formulaDistractors: [
      '直接按现代汉语词义理解为「微小、微弱」',
      '理解为「微笑着看待那个人」',
      '理解为「稍微走近一点」',
    ],
    answerCorrect: '「微」意为「如果没有」；全句意为：如果没有这种人，我同谁一道呢',
    answerDistractors: [
      '「微」意为「卑微」；全句意为：那样卑微的人不值得交往',
      '「微」意为「细小」；全句意为：细小的事情不用放在心上',
      '「微」意为「隐蔽」；全句意为：藏起来的人找不到回家的路',
    ],
    formulaSummary: '微 = 如果没有（否定假设）→ 抒发寻找志同道合者与自勉情怀',
    explanation: '「微斯人，吾谁与归」既表达对古仁人的追慕，也委婉勉励友人滕子京与自己共勉。',
  },
  {
    key: 'cn-g9-q5',
    subject: 'chinese',
    gradeBand: '9',
    chapter: '九年级 · 诗词哲理与用典',
    tacticalTag: '哲理名句',
    prompt: '刘禹锡《酬乐天扬州初逢席上见赠》中「沉舟侧畔千帆过，病树前头万木春」蕴含了怎样的人生哲理与心胸？',
    formulaPrompt: '第一步（要点锁定）：品读富含哲理的写景名句，应如何由「物象」升华到「理趣」？',
    formulaCorrect: '看清「沉舟/病树」（旧事物/个人坎坷）与「千帆/万木春」（新事物/时代生机）的鲜明对比',
    formulaDistractors: [
      '只字面理解为港口发生了沉船事故与森林病虫害',
      '认为诗人彻底绝望、对未来失去一切信心',
      '认为这两句只描写了春季造船业的繁荣',
    ],
    answerCorrect: '虽含身世之叹，但更以豁达乐观胸襟揭示「新事物必将取代旧事物」的客观规律',
    answerDistractors: [
      '宣扬及时行乐、逃避现实的消极避世思想',
      '单纯抱怨友人在席间没有为自己准备丰盛酒菜',
      '表达对古代造船技术落后的强烈不满',
    ],
    formulaSummary: '沉舟/病树 vs 千帆/万木春 → 豁达乐观 + 新陈代谢客观规律',
    explanation: '诗人以沉舟病树自喻却不消沉，借千帆竞发、万木争春展现昂扬旷达的哲理境界。',
  },
];

// ============================================================================
// HISTORY QUESTIONS: 5 DEDICATED PER GRADE (7 / 8 / 9) = 15 TOTAL
// ============================================================================

const HISTORY_TEMPLATES: HumanitiesQuestionTemplate[] = [
  // ---- HISTORY GRADE 7 (5 QUESTIONS) ----
  {
    key: 'his-g7-q1',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 秦朝中央集权',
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
    key: 'his-g7-q2',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 商鞅变法',
    tacticalTag: '战国变法',
    prompt: '战国时期秦孝公任用商鞅变法，其中哪一项举措最直接触动了旧贵族的世袭特权并极大提升了秦军战斗力？',
    formulaPrompt: '第一步（因果背景锁定）：商鞅变法如何在军事与社会阶层上激发秦国活力？',
    formulaCorrect: '废除贵族世袭特权，改为按军功大小授予爵位和田宅',
    formulaDistractors: [
      '把所有土地重新分封给周王室血亲贵族',
      '下令解散常备军、禁止百姓参军作战',
      '规定只有旧贵族子弟才能担任官职',
    ],
    answerCorrect: '废除贵族的世袭特权，奖励军功，对有军功者授予爵位并赏赐土地',
    answerDistractors: [
      '实行「推恩令」，允许诸侯王把封地分给所有子弟',
      '推行「焚书坑儒」，统一全国思想文化',
      '在长安设立太学，专门讲授儒家经典',
    ],
    formulaSummary: '奖励军功 + 废世袭特权 → 打击旧贵族 + 打造虎狼之师',
    explanation: '奖励军功使平民可以通过战功晋升，极大激发了秦军士气，使秦国迅速富强。',
  },
  {
    key: 'his-g7-q3',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 汉通西域',
    tacticalTag: '丝绸之路',
    prompt: '西汉时期，哪一机构的设置标志着西域（今新疆地区）正式归属中央政权管辖？',
    formulaPrompt: '第一步（时代坐标锁定）：张骞出使西域之后，西汉政府采取什么行政措施确保丝绸之路畅通？',
    formulaCorrect: '公元前 60 年西汉政府在西域设立最高行政与军事管理机构——西域都护',
    formulaDistractors: [
      '秦始皇修筑万里长城直接管辖西域各国',
      '元朝设立澎湖巡检司负责管理西域地区',
      '明朝郑和下西洋顺道设立西域行省',
    ],
    answerCorrect: '公元前 60 年西汉朝廷设置的西域都护',
    answerDistractors: [
      '唐朝在岭南地区设置的市舶司',
      '元朝在中央设立的宣政院',
      '清朝在伊犁设立的军机处',
    ],
    formulaSummary: '张骞通西域 → 公元前 60 年设西域都护 → 新疆正式归属中央政权',
    explanation: '西域都护的设立是今新疆地区自古以来就是中国领土不可分割一部分的重要历史实证。',
  },
  {
    key: 'his-g7-q4',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 隋唐科举制',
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
      '废除了儒家经典教育，只注重算术与兵法',
      '导致唐朝疆域迅速缩小、经济衰退',
    ],
    formulaSummary: '看门第（九品中正）→ 看才学（科举制）→ 选官权收归中央 + 阶层流动',
    explanation: '科举制把选拔官吏的权力收归中央，成为中国古代延续一千三百多年的重要制度。',
  },
  {
    key: 'his-g7-q5',
    subject: 'history',
    gradeBand: '7',
    chapter: '七年级 · 元朝行省与边疆',
    tacticalTag: '边疆治理',
    prompt: '元朝疆域空前辽阔，为加强对西藏地区的有效管辖，元政府在中央设立了哪一专门机构？',
    formulaPrompt: '第一步（朝代制度锁定）：区分元朝分别管辖全国地方、西藏与台湾的三大制度机构是？',
    formulaCorrect: '地方行省制管各省，宣政院管西藏，澎湖巡检司管澎湖和琉球（台湾）',
    formulaDistractors: [
      '全部交由西域都护统一管辖',
      '由驻藏大臣直接管理西藏并取消行省',
      '元朝对西藏和台湾未设立任何行政机构',
    ],
    answerCorrect: '设立宣政院，由宣政院直接统辖西藏军民各项事务，西藏正式成为中央直接管辖下的地方行政区域',
    answerDistractors: [
      '设立澎湖巡检司，专门负责管辖西藏事务',
      '设立锦衣卫，直接驻守拉萨处理政务',
      '设立安西都护府，负责管辖吐蕃与琉球',
    ],
    formulaSummary: '元朝：宣政院（西藏）+ 澎湖巡检司（台湾）+ 行省制（地方）',
    explanation: '元朝设立宣政院，从此中央政府对西藏正式行使行政管辖权。',
  },

  // ---- HISTORY GRADE 8 (5 QUESTIONS) ----
  {
    key: 'his-g8-q1',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 不平等条约演变',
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
    key: 'his-g8-q2',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 近代化救亡探索',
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
    key: 'his-g8-q3',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 辛亥革命意义',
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
    key: 'his-g8-q4',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 五四运动转折',
    tacticalTag: '新民主主义',
    prompt: '1919 年爆发的五四运动之所以被视为中国新民主主义革命的开端，最关键的历史依据是？',
    formulaPrompt: '第一步（阶级力量锁定）：五四运动后期（6 月初以后）运动中心与主力军发生了什么质变？',
    formulaCorrect: '运动中心由北京转移到上海，中国工人阶级开始以独立政治力量登上历史舞台',
    formulaDistractors: [
      '运动全程只由清朝官员领导，没有群众参与',
      '运动直接推翻了北洋军阀统治并实现全国统一',
      '运动主张全面恢复古代科举制度',
    ],
    answerCorrect: '中国工人阶级作为独立的政治力量登上历史舞台，并促进了马克思主义与中国工人运动的结合',
    answerDistractors: [
      '资产阶级维新派在京城组织了公车上书',
      '农民阶级在广西金田村发动了太平天国起义',
      '清政府主动宣布废除所有不平等条约',
    ],
    formulaSummary: '1919 五四运动 → 工人阶级登上历史舞台 → 新民主主义革命开端',
    explanation: '无产阶级领导权的确立趋势是区分旧民主主义革命与新民主主义革命的根本标志。',
  },
  {
    key: 'his-g8-q5',
    subject: 'history',
    gradeBand: '8',
    chapter: '八年级 · 全民族抗战',
    tacticalTag: '抗战脉络',
    prompt: '区分中国抗日战争两个关键时间节点：1931 年「九一八事变」与 1937 年「七七事变（卢沟桥事变）」各自的历史标志是？',
    formulaPrompt: '第一步（时间轴锁定）：抗日战争从局部抗战发展到全民族抗战的演进顺序是？',
    formulaCorrect: '1931 年九一八事变揭开局部抗战（及世界反法西斯战争）序幕；1937 年七七事变标志全民族抗战开始',
    formulaDistractors: [
      '1937 年七七事变发生在九一八事变之前',
      '九一八事变标志着抗日战争取得最终胜利',
      '七七事变仅仅是一次小规模边境摩擦，未引发全面抗战',
    ],
    answerCorrect: '九一八事变成为中国人民抗日战争的起点；七七事变标志着中国全民族抗战的开始',
    answerDistractors: [
      '九一八事变标志着全民族抗战结束；七七事变是解放战争开端',
      '两次事变均发生在 1945 年日本投降之后',
      '九一八事变促使清政府签订《辛丑条约》',
    ],
    formulaSummary: '1931 九一八（局部抗战起点）→ 1937 七七事变（全民族抗战开始）',
    explanation: '精准区分 1931 局部起点与 1937 全民族抗战起点，牢记十四年抗战历史脉络。',
  },

  // ---- HISTORY GRADE 9 (5 QUESTIONS) ----
  {
    key: 'his-g9-q1',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 文艺复兴与新航路',
    tacticalTag: '思想与航海',
    prompt: '14—16 世纪欧洲兴起的文艺复兴运动，其最核心的指导思想以及新航路开辟最深远的全球影响分别是？',
    formulaPrompt: '第一步（时代联动锁定）：文艺复兴（思想层面）与新航路开辟（空间层面）各自推动了什么历史转变？',
    formulaCorrect: '文艺复兴以「人文主义」解放思想，新航路开辟打破隔绝使世界开始连为一个整体',
    formulaDistractors: [
      '文艺复兴强化了中世纪教会神学统治',
      '新航路开辟使欧亚非各大洲彻底断绝贸易往来',
      '两场运动均发生在第二次世界大战结束之后',
    ],
    answerCorrect: '核心思想是人文主义；新航路开辟使世界开始连为一个整体，世界观念逐步确立',
    answerDistractors: [
      '核心思想是君权神授；新航路开辟确立了古代丝绸之路',
      '核心思想是闭关锁国；新航路开辟导致资本主义彻底衰落',
      '核心思想是无为而治；新航路开辟仅限于地中海沿岸航行',
    ],
    formulaSummary: '文艺复兴（人文主义）+ 新航路开辟（世界连为整体）→ 近代化双引擎',
    explanation: '「人的发现」与「世界的发现」共同为欧洲资本主义社会的产生奠定了思想与经济基础。',
  },
  {
    key: 'his-g9-q2',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 第一次工业革命',
    tacticalTag: '蒸汽时代',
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
    key: 'his-g9-q3',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 第二次工业革命',
    tacticalTag: '电气时代',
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
    key: 'his-g9-q4',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 一战因果分析',
    tacticalTag: '因果辨析',
    prompt: '分析 1914 年第一次世界大战爆发的原因时，史学界普遍指出「萨拉热窝事件」与「帝国主义政治经济发展不平衡」分别扮演了什么角色？',
    formulaPrompt: '第一步（因果分层锁定）：历史归因中如何严格区分「根本原因」与「直接导火索」？',
    formulaCorrect: '深层长期的利益与实力结构矛盾是根本原因，突发偶然触发点是直接导火索',
    formulaDistractors: [
      '突发偶然事件就是战争爆发的唯一根本原因',
      '经济实力发展不平衡与国际战争毫无关系',
      '导火索与根本原因完全等价，无需区分',
    ],
    answerCorrect: '帝国主义政治经济发展不平衡是根本原因，萨拉热窝事件是直接导火索',
    answerDistractors: [
      '萨拉热窝事件是根本原因，工业革命是直接导火索',
      '两项均属于第二次世界大战爆发的原因',
      '两次事件都是为了维护世界永久和平而发起的会议',
    ],
    formulaSummary: '根本原因 = 帝国主义发展不平衡；导火索 = 萨拉热窝事件',
    explanation: '后起的德国等列强要求重新瓜分殖民地是战争爆发的深层根源，萨拉热窝刺杀只是引爆火星。',
  },
  {
    key: 'his-g9-q5',
    subject: 'history',
    gradeBand: '9',
    chapter: '九年级 · 史料实证方法',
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
  distractors: [string, string, string]
): { options: string[]; answerIndex: number } {
  const unique = [correct];
  for (const d of distractors) {
    if (d && !unique.includes(d)) unique.push(d);
  }
  if (unique.length < 4) {
    throw new Error(`Expected 4 unique humanities options for "${correct}"`);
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
  gradeBand: HumanitiesGradeBand = '8'
): HumanitiesDynamicQuestion[] {
  const runId = `${Date.now().toString(36)}-${Math.floor(Math.random() * 10000).toString(36)}`;
  const bank = subject === 'chinese' ? CHINESE_TEMPLATES : HISTORY_TEMPLATES;

  // Strictly grade-separated: every grade (7/8/9) has its own dedicated 5 questions
  const gradeQuestions = shuffleArray(bank.filter((q) => q.gradeBand === gradeBand));

  return gradeQuestions.map((tpl, idx) => {
    const stage1 = shuffleWithAnswer(tpl.formulaCorrect, tpl.formulaDistractors);
    const stage2 = shuffleWithAnswer(tpl.answerCorrect, tpl.answerDistractors);
    return {
      id: `${tpl.key}-${runId}-${idx}`,
      subject: tpl.subject,
      gradeBand: tpl.gradeBand,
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
