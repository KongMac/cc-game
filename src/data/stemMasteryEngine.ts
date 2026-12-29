// ============================================================================
// v24 STEM MASTERY ENGINE (MATHEMATICS + PHYSICS · GRADES 7 / 8 / 9)
// - Strictly grade-separated (7 / 8 / 9) interactive concept micro-lessons +
//   parametric anti-cheat randomized problem generators (5 distinct questions
//   per subject per grade).
// - Every run regenerates fresh numbers & 4 strictly distinct, non-equivalent
//   shuffled options (zero placeholder fallbacks).
// - 2-Stage Verification: Stage 1 (Formula / Law Lock) -> Stage 2 (Calculation).
// - Strict rule: 0 UI emojis, 0 child-facing exam vocabulary.
// ============================================================================

export type StemSubject = 'math' | 'physics';
export type StemGradeBand = '7' | '8' | '9';

export interface StemConceptCard {
  id: string;
  subject: StemSubject;
  gradeBand: StemGradeBand;
  chapter: string;
  title: string;
  formula: string;
  tacticalAnalogy: string;
  keyTrap: string;
  workedExample: string;
}

export interface StemDynamicQuestion {
  id: string;
  subject: StemSubject;
  gradeBand: StemGradeBand;
  chapter: string;
  tacticalTag: string;
  prompt: string;
  // Stage 1: Must pick the right law/theorem before solving
  formulaPrompt: string;
  formulaOptions: string[];
  formulaAnswerIndex: number;
  // Stage 2: Freshly parameterized calculation
  options: string[];
  answerIndex: number;
  formulaSummary: string;
  explanation: string;
}

export const STEM_CONCEPT_CARDS: StemConceptCard[] = [
  // ==================== MATH GRADE 7 ====================
  {
    id: 'math-g7-rational',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 有理数运算',
    title: '正负数海拔与温差净变化',
    formula: '净变化 = 初始值 + 上升量 - 下降量；减去负数等于加上它的相反数',
    tacticalAnalogy: '无人机在峡谷中爬升记为正、俯冲记为负，按符号代数和即可定位实时高度。',
    keyTrap: '切忌把 a - (-b) 算成 a - b，减去负数必须变号为加正数！',
    workedExample: '初始海拔 -12 m，上升 35 m 再下降 9 m → -12 + 35 - 9 = +14 m。',
  },
  {
    id: 'math-g7-pursuit',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 一元一次方程',
    title: '移项变号与行程追及解算',
    formula: '追及时间 t = 初始距离 ÷ (快车速度 - 慢车速度)',
    tacticalAnalogy: '吉普车同向追击前方补给车，用初始间距除以两车速度差即可算出拦截时刻。',
    keyTrap: '同向追及用速度差，相向相遇才用速度和，移项必须变号！',
    workedExample: '相距 120 km，快车 80 km/h 追慢车 50 km/h → t = 120 ÷ (80 - 50) = 4 小时。',
  },
  {
    id: 'math-g7-polynomial',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 整式代入求值',
    title: '先化简再代入的火力算式',
    formula: '合并同类项后按先乘方、再乘除、后加减顺序代入求值',
    tacticalAnalogy: '把多个重复弹药箱先合并清点，再代入单箱重量，计算又快又不易出错。',
    keyTrap: '代入负数时务必加括号，区分 (-2)² = 4 与 -2² = -4！',
    workedExample: '当 x = 3 时，2x² - 4x + 5 = 2×9 - 12 + 5 = 11。',
  },
  {
    id: 'math-g7-parallel',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 平行线与角',
    title: '三线八角与航道偏角测算',
    formula: '两直线平行：同位角相等、内错角相等、同旁内角互补（和为 180°）',
    tacticalAnalogy: '两条平行跑道被雷达扫描线斜穿，已知一侧夹角即可秒推另一侧同旁内角。',
    keyTrap: '看清是同位角/内错角（相等）还是同旁内角（相加等于 180°），不要混用！',
    workedExample: '两平行线被截，若一角为 65°，其同旁内角为 180° - 65° = 115°。',
  },
  {
    id: 'math-g7-coord-shift',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 平面直角坐标系',
    title: '坐标平移口诀与战术定位',
    formula: '向右加 x、向左减 x；向上加 y、向下减 y',
    tacticalAnalogy: '战术地图网格中，东西移动改横坐标 x，南北移动改纵坐标 y。',
    keyTrap: '左右平移只影响横坐标 x，上下平移只影响纵坐标 y，切忌横纵加反！',
    workedExample: '点 (-2, 5) 向右平移 4 格、向下平移 3 格 → (-2+4, 5-3) = (2, 2)。',
  },

  // ==================== MATH GRADE 8 ====================
  {
    id: 'math-g8-pythagoras',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 勾股定理',
    title: '直角三角形斜边与无人机测距',
    formula: 'a² + b² = c²（c 为斜边）',
    tacticalAnalogy: '无人机水平飞行 a 米、垂直爬升 b 米，与发射点的直线斜距就是 c。',
    keyTrap: '切忌把两条直角边直接相加 a + b，必须先各自平方求和再开方！',
    workedExample: '水平 60 m、高度 80 m → 斜距 c = √(60² + 80²) = 100 m。',
  },
  {
    id: 'math-g8-linear-func',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 一次函数',
    title: '斜率 k 与截距 b 的航线追踪',
    formula: 'y = kx + b（k ≠ 0）',
    tacticalAnalogy: 'k 决定载具爬升斜率（正增负减），b 是出发时刻的初始截距位置。',
    keyTrap: '代入负数 k 或负数 b 时要严守符号运算，切勿漏掉常数项 b。',
    workedExample: 'y = 3x - 4，当 x = 5 时 y = 11；与 y 轴交点为 (0, -4)。',
  },
  {
    id: 'math-g8-isosceles',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 等腰三角形',
    title: '等边对等角与三角形内角和',
    formula: '顶角 + 2 × 底角 = 180°；底角 = (180° - 顶角) ÷ 2',
    tacticalAnalogy: '对称双翼侦察阵型的两翼夹角相等，已知顶角即可算出两底角。',
    keyTrap: '等腰三角形的底角只能是锐角（< 90°），钝角只能作顶角！',
    workedExample: '等腰三角形顶角为 40°，则每个底角为 (180° - 40°) ÷ 2 = 70°。',
  },
  {
    id: 'math-g8-fraction-work',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 分式工程问题',
    title: '双队协作效率与总工期方程',
    formula: '总工作量看作 1；合作效率 = 1/a + 1/b；合作时间 t = 1 ÷ (1/a + 1/b)',
    tacticalAnalogy: '两支工程小队同时抢修掩体，效率相加而非时间直接平均！',
    keyTrap: '合作时间一定小于任一队单独完成时间，绝不是 (a + b) ÷ 2！',
    workedExample: '甲单干 6 小时、乙单干 3 小时 → 合作效率 1/6 + 1/3 = 1/2，需 2 小时。',
  },
  {
    id: 'math-g8-linear-system',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 二元一次方程组',
    title: '加减消元与双物资配比解算',
    formula: '设未知数 x、y 列两组等量关系，消元求解后检验',
    tacticalAnalogy: '已知吉普与摩托总辆数和总轮胎数，联立两方程瞬间反推各自数量。',
    keyTrap: '列方程组时两个等量关系必须独立，解完记得核对总量与分项是否都吻合！',
    workedExample: 'x + y = 10 且 4x + 2y = 32 → 2x = 12 → x = 6，y = 4。',
  },

  // ==================== MATH GRADE 9 ====================
  {
    id: 'math-g9-vieta',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 一元二次方程',
    title: '根的判别式与韦达定理',
    formula: 'Δ = b² - 4ac；x₁ + x₂ = -b/a，x₁·x₂ = c/a',
    tacticalAnalogy: 'Δ > 0 代表抛物线弹道与目标平面有两个交点，韦达定理可直接跳过求根算和与积。',
    keyTrap: '两根之和带负号（-b/a），方程一次项系数 b 为负时负负得正！',
    workedExample: 'x² - 7x + 12 = 0 → x₁ + x₂ = 7，x₁·x₂ = 12。',
  },
  {
    id: 'math-g9-similar',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 相似三角形',
    title: '平行光线下的雷达塔比例测高',
    formula: '塔高 / 塔影长 = 标杆高 / 标杆影长',
    tacticalAnalogy: '同一时刻太阳光线平行，标杆与雷达塔构成相似直角三角形，对应边成比例。',
    keyTrap: '分子分母对应位置必须一致（高对高、影对影），不要上下颠倒！',
    workedExample: '高 2 m 标杆影长 3 m，塔影 18 m → 塔高 = 2 × (18 ÷ 3) = 12 m。',
  },
  {
    id: 'math-g9-trig',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 锐角三角函数',
    title: '特殊角正弦余弦正切与仰角解算',
    formula: 'sin30° = 1/2，cos60° = 1/2，tan45° = 1；对边 = 斜边 × sinθ',
    tacticalAnalogy: '已知激光测距仪斜距与仰角 30°，立刻算出敌方哨塔垂直高度。',
    keyTrap: '牢记 sin = 对边/斜边、cos = 邻边/斜边、tan = 对边/邻边，切勿混淆对边与邻边！',
    workedExample: '仰角 30°、斜距 120 m → 高度 h = 120 × sin30° = 60 m。',
  },
  {
    id: 'math-g9-circle-angle',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 圆的性质',
    title: '同弧所对圆心角与圆周角关系',
    formula: '同弧所对的圆心角 = 2 × 圆周角（直径所对圆周角 = 90°）',
    tacticalAnalogy: '雷达圆盘中心观测角永远是圆周边缘观测同一扇区弧段角度的 2 倍。',
    keyTrap: '必须是「同弧或等弧」所对的角才满足 2 倍关系！',
    workedExample: '同弧所对圆周角为 38°，则圆心角为 2 × 38° = 76°。',
  },
  {
    id: 'math-g9-probability',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 概率统计',
    title: '古典概型与最简分数化简',
    formula: 'P(A) = 有利结果数 m ÷ 总等可能结果数 n（化为最简分数）',
    tacticalAnalogy: '空投箱混有多种补给模块，精准算出抽中核心零件的最简概率。',
    keyTrap: '求得分数后必须用最大公约数约分至最简形式！',
    workedExample: '12 个补给箱含 4 个核心模块 → P = 4/12 = 1/3。',
  },

  // ==================== PHYSICS GRADE 7 ====================
  {
    id: 'phys-g7-speed-unit',
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 机械运动',
    title: '速度单位换算与匀速路程',
    formula: '1 m/s = 3.6 km/h；s = v · t',
    tacticalAnalogy: '载具仪表盘显示 km/h，弹道雷达常用 m/s，必须先统一单位再乘时间。',
    keyTrap: 'km/h 换算 m/s 是除以 3.6，绝不是乘以 3.6！',
    workedExample: '72 km/h = 20 m/s，匀速行驶 8 s 路程 s = 20 × 8 = 160 m。',
  },
  {
    id: 'phys-g7-echo',
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 声现象',
    title: '声速回声测距与单程折半',
    formula: 's = v声 · t ÷ 2（常温空气中 v声 = 340 m/s）',
    tacticalAnalogy: '声呐脉冲从发射到撞击山壁返回走了「一个来回」，距离必须除以 2。',
    keyTrap: '最常见失误是忘记除以 2，把双程总路程当成单程距离！',
    workedExample: '发出信号 4 s 后听到回声 → 距离 s = 340 × 4 ÷ 2 = 680 m。',
  },
  {
    id: 'phys-g7-reflection',
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 光的反射',
    title: '入射角反射角与法线基准',
    formula: '反射角 = 入射角；入射角 = 90° - 入射光线与镜面夹角',
    tacticalAnalogy: '潜望镜激光校准时，角度一律以垂直于镜面的「法线」为基准。',
    keyTrap: '题目给的是「与镜面夹角」时，必须先用 90° 减它才是入射角！',
    workedExample: '激光与镜面成 35° 角 → 入射角 = 90° - 35° = 55°，反射角 = 55°。',
  },
  {
    id: 'phys-g7-density',
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 质量与密度',
    title: '装甲材料密度与质量换算',
    formula: 'ρ = m / V；m = ρ · V（1 g/cm³ = 1000 kg/m³）',
    tacticalAnalogy: '相同体积的钛合金与钢板质量不同，密度是辨别装甲材质的核心指纹。',
    keyTrap: '注意单位配套：g 配 cm³ 得 g/cm³，kg 配 m³ 得 kg/m³！',
    workedExample: '密度 8 g/cm³ 的金属块体积 50 cm³ → 质量 m = 8 × 50 = 400 g。',
  },
  {
    id: 'phys-g7-lever',
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 简单机械杠杆',
    title: '杠杆平衡条件与省力配重',
    formula: 'F₁ · L₁ = F₂ · L₂',
    tacticalAnalogy: '用撬棍抬起卡住的补给箱，动力臂越长所需人力越小。',
    keyTrap: '力臂必须与对应的力配对相乘，且两侧力臂单位必须一致！',
    workedExample: '阻力 600 N、阻力臂 0.5 m，动力臂 1.5 m → 动力 F₁ = 600×0.5 ÷ 1.5 = 200 N。',
  },

  // ==================== PHYSICS GRADE 8 ====================
  {
    id: 'phys-g8-avg-speed',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 平均速度',
    title: '两段行程总路程与总时间',
    formula: 'v平均 = s总 ÷ t总 = (s₁ + s₂) ÷ (t₁ + t₂)',
    tacticalAnalogy: '突击车先过泥地再上高速，全程平均速度必须用总里程除以总耗时。',
    keyTrap: '严禁把两段速度直接相加除以 2，必须算总路程与总时间之比！',
    workedExample: '前 60 m 用 4 s，后 90 m 用 6 s → v平均 = (60+90) ÷ (4+6) = 15 m/s。',
  },
  {
    id: 'phys-g8-pressure',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 固体压强',
    title: '装甲车重力与履带接地压强',
    formula: 'F = G = m · g；p = F / S（g = 10 N/kg）',
    tacticalAnalogy: '主战坦克用宽履带增大受力面积 S，降低对雪地冰面的压强 p 防止下陷。',
    keyTrap: '先乘 g = 10 将质量 kg 转为重力 N，再除以总受力面积 S！',
    workedExample: '8000 kg 装甲车接地面积 4 m² → F = 80000 N，p = 20000 Pa = 20 kPa。',
  },
  {
    id: 'phys-g8-buoyancy',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 阿基米德原理',
    title: '排水体积与流体浮力解算',
    formula: 'F浮 = ρ水 · g · V排（ρ水 = 1000 kg/m³，g = 10 N/kg）',
    tacticalAnalogy: '侦察浮标排开多少淡水，就受到等于这部分水重的向上浮力。',
    keyTrap: 'V排 单位必须换算为 m³（1 L = 0.001 m³，1 L 淡水产生 10 N 浮力）！',
    workedExample: '排开 40 L 淡水（0.04 m³）→ F浮 = 1000 × 10 × 0.04 = 400 N。',
  },
  {
    id: 'phys-g8-power',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 功与功率',
    title: '恒定牵引力与发动机输出功率',
    formula: 'W = F · s；P = W / t = F · v（1 kW = 1000 W）',
    tacticalAnalogy: '雪地摩托在冰原匀速推进时，发动机输出功率等于牵引力乘以车速。',
    keyTrap: 'F·v 算出的是瓦特（W），换算千瓦（kW）需除以 1000！',
    workedExample: '牵引力 2000 N、速度 15 m/s → P = 30000 W = 30 kW。',
  },
  {
    id: 'phys-g8-efficiency',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 机械效率',
    title: '滑轮组有用功与总功比值',
    formula: 'W有用 = G · h；η = (W有用 ÷ W总) × 100%',
    tacticalAnalogy: '基地起重机吊装弹药箱，摩擦与动滑轮自重产生额外功，机械效率恒小于 100%。',
    keyTrap: '有用功是克服物重做的功 Gh，总功是拉力做的功 Fs，切勿分子分母写反！',
    workedExample: 'W有用 = 600 J，W总 = 750 J → 机械效率 η = 600/750 × 100% = 80%。',
  },

  // ==================== PHYSICS GRADE 9 ====================
  {
    id: 'phys-g9-series-ohm',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 串联欧姆定律',
    title: '串联分压与雷达供电电流',
    formula: 'R总 = R₁ + R₂；I = U / R总；U₁ = I · R₁',
    tacticalAnalogy: '串联回路中电流处处相等，电阻越大分得的电压越高。',
    keyTrap: '先求串联总电阻再求电流，不要直接用电源总电压除以单个电阻！',
    workedExample: 'U = 18 V，R₁ = 4 Ω、R₂ = 2 Ω 串联 → I = 3 A，U₁ = 12 V。',
  },
  {
    id: 'phys-g9-parallel-ohm',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 并联分流电路',
    title: '并联等压与干路总电流',
    formula: 'U₁ = U₂ = U；I₁ = U / R₁，I₂ = U / R₂；I总 = I₁ + I₂',
    tacticalAnalogy: '两套并联防空模块共享电源电压，干路总电流等于各支路电流之和。',
    keyTrap: '并联总电阻小于任一支路电阻，干路电流一定大于任一支路电流！',
    workedExample: 'U = 12 V 并联 4 Ω 与 6 Ω → I₁ = 3 A，I₂ = 2 A，I总 = 5 A。',
  },
  {
    id: 'phys-g9-joule',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 电功率与焦耳定律',
    title: '纯电阻发热功率与焦耳热',
    formula: 'P = I² · R；Q = I² · R · t',
    tacticalAnalogy: '极地防雾加热丝电流翻倍时，发热量变为原来的 4 倍（平方关系）。',
    keyTrap: '电流 I 必须平方！非纯电阻器件发热也必须用 Q = I²Rt 计算。',
    workedExample: 'I = 3 A、R = 5 Ω 通电 10 s → P = 45 W，Q = 450 J。',
  },
  {
    id: 'phys-g9-specific-heat',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 内能与比热容',
    title: '水冷散热吸热量计算',
    formula: 'Q吸 = c · m · Δt（水的比热容 c = 4.2 × 10³ J/(kg·℃)）',
    tacticalAnalogy: '水的比热容大，少量循环冷却水即可带走电磁炮大量废热。',
    keyTrap: 'Δt 是温度变化量（末温 - 初温），切忌直接把末温当 Δt 代入！',
    workedExample: '2 kg 水升温 10 ℃ → Q吸 = 4.2 × 2 × 10 = 84 kJ。',
  },
  {
    id: 'phys-g9-electric-work',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 电能与电功率',
    title: '基地大功率设备耗电量计算',
    formula: 'W = P · t（kW × h = kW·h，1 kW·h = 1 度电）',
    tacticalAnalogy: '监控基地雷达站连续运行耗电量，直接用千瓦数乘以小时数得度数。',
    keyTrap: '计算千瓦时（度）时功率必须用 kW、时间必须用 h，不可混用 W 与分钟！',
    workedExample: '功率 2.5 kW 的雷达连续运行 4 h → 耗电 W = 2.5 × 4 = 10 kW·h。',
  },
];

function pickInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function gcd(x: number, y: number): number {
  const a = Math.abs(x);
  const b = Math.abs(y);
  return b === 0 ? a : gcd(b, a % b);
}

function shufflePool(items: string[]): string[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/**
 * Shuffles 1 correct answer with 3 guaranteed-distinct distractors.
 * Throws in dev if fewer than 4 distinct options were provided (never emits placeholder text).
 */
function shuffleDistinctOptions(
  correct: string,
  candidates: string[]
): { options: string[]; answerIndex: number } {
  const unique: string[] = [correct];
  for (const item of candidates) {
    if (item && !unique.includes(item)) {
      unique.push(item);
    }
    if (unique.length === 4) break;
  }
  if (unique.length < 4) {
    throw new Error(`Expected 4 unique options for "${correct}", got ${unique.length}`);
  }
  const shuffled = shufflePool(unique);
  return { options: shuffled, answerIndex: shuffled.indexOf(correct) };
}

/**
 * Builds 4 strictly distinct numeric options formatted with `format(n)`.
 */
function buildNumericOptions(
  correctVal: number,
  preferredWrong: number[],
  format: (val: number) => string,
  step = 1,
  allowNegative = true
): { options: string[]; answerIndex: number } {
  const seen = new Set<string>([format(correctVal)]);
  const wrongFormatted: string[] = [];

  for (const candidate of preferredWrong) {
    if (!Number.isFinite(candidate)) continue;
    if (!allowNegative && candidate <= 0) continue;
    const label = format(candidate);
    if (!seen.has(label)) {
      seen.add(label);
      wrongFormatted.push(label);
    }
    if (wrongFormatted.length === 3) break;
  }

  // Deterministic clean numeric fallback offsets (never produces placeholder labels)
  let delta = step;
  while (wrongFormatted.length < 3) {
    for (const sign of [1, -1]) {
      const val = correctVal + sign * delta;
      if (!allowNegative && val <= 0) continue;
      const label = format(val);
      if (!seen.has(label)) {
        seen.add(label);
        wrongFormatted.push(label);
        if (wrongFormatted.length === 3) break;
      }
    }
    delta += step;
  }

  return shuffleDistinctOptions(format(correctVal), wrongFormatted);
}

/**
 * Builds 4 strictly distinct, non-equivalent reduced fractions.
 */
function buildFractionOptions(
  num: number,
  den: number
): { options: string[]; answerIndex: number; reduced: string } {
  const g0 = gcd(num, den);
  const simNum = num / g0;
  const simDen = den / g0;
  const correctLabel = `${simNum}/${simDen}`;
  const correctValue = simNum / simDen;

  const seenValues = new Set<number>([Number(correctValue.toFixed(6))]);
  const wrongLabels: string[] = [];

  const candidatePairs: [number, number][] = [
    [den - num, den],
    [num + 1, den],
    [Math.max(1, num - 1), den],
    [1, den],
    [num, den + 2],
    [num + 2, den + 1],
    [Math.max(1, simNum), simDen + 1],
    [simNum + 1, simDen + 2],
    [1, simDen + 1],
    [2, simDen + 3],
  ];

  for (const [cn, cd] of candidatePairs) {
    if (cn <= 0 || cd <= cn) continue;
    const cg = gcd(cn, cd);
    const rn = cn / cg;
    const rd = cd / cg;
    const val = Number((rn / rd).toFixed(6));
    if (!seenValues.has(val)) {
      seenValues.add(val);
      wrongLabels.push(`${rn}/${rd}`);
      if (wrongLabels.length === 3) break;
    }
  }

  return {
    ...shuffleDistinctOptions(correctLabel, wrongLabels),
    reduced: correctLabel,
  };
}

// ============================================================================
// MATH GENERATORS BY GRADE (7 / 8 / 9)
// ============================================================================

function buildMathGrade7(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // G7-Q1: Rational numbers (signed elevation)
  const startElev = -pickInt(8, 25);
  const climb = pickInt(26, 48);
  const drop = pickInt(6, 18);
  const finalElev = startElev + climb - drop;
  const q1F = shuffleDistinctOptions(
    '有理数加减法：按正负符号累加（初始海拔 + 上升量 - 下降量）',
    [
      '忽略负号，把三个数直接全部相加',
      '用上升量减去初始海拔的绝对值再加下降量',
      '把上升量与下降量相乘再除以初始海拔',
    ]
  );
  const q1A = buildNumericOptions(
    finalElev,
    [-startElev + climb - drop, startElev + climb + drop, startElev - climb + drop],
    (v) => `${v >= 0 ? '+' : ''}${v} m`,
    3,
    true
  );
  questions.push({
    id: `m7-rat-${runId}`,
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 有理数运算',
    tacticalTag: '正负海拔',
    prompt: `潜航无人机从海平面以下 ${Math.abs(startElev)} m（记作 ${startElev} m）处起飞，先垂直上升 ${climb} m，再下降 ${drop} m，此时无人机的海拔高度是多少？`,
    formulaPrompt: '第一步（原理锁定）：求解带正负号的高度净变化应遵循哪条法则？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `${startElev} + ${climb} - ${drop} = ${finalElev >= 0 ? '+' : ''}${finalElev} m`,
    explanation: `起点为负数 ${startElev}，上升加 ${climb} 得 ${startElev + climb}，再下降减 ${drop} 得 ${finalElev >= 0 ? '+' : ''}${finalElev} m。`,
  });

  // G7-Q2: Linear equation pursuit
  const vSlow = pickInt(4, 7) * 10;
  const diff = pickInt(2, 4) * 10;
  const vFast = vSlow + diff;
  const tHours = pickInt(2, 6);
  const gapKm = diff * tHours;
  const q2F = shuffleDistinctOptions(
    '同向追及方程：时间 t = 初始间距 ÷ (快车速度 - 慢车速度)',
    [
      '同向追及方程：时间 t = 初始间距 ÷ (快车速度 + 慢车速度)',
      '同向追及方程：时间 t = 初始间距 × 速度差',
      '同向追及方程：时间 t = 快车速度 ÷ 慢车速度',
    ]
  );
  const q2A = buildNumericOptions(
    tHours,
    [tHours + 1, tHours + 2, Math.max(1, tHours - 1)],
    (v) => `${v} 小时`,
    1,
    false
  );
  questions.push({
    id: `m7-pursuit-${runId}`,
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 一元一次方程',
    tacticalTag: '行程追及',
    prompt: `突击吉普以 ${vFast} km/h 追击前方 ${gapKm} km 处同向行驶的补给车（车速 ${vSlow} km/h），几小时后恰好追上？`,
    formulaPrompt: '第一步（原理锁定）：同向追及问题应建立哪个方程关系？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `t = ${gapKm} ÷ (${vFast} - ${vSlow}) = ${tHours} 小时`,
    explanation: `每小时拉近 ${vFast} - ${vSlow} = ${diff} km，追上 ${gapKm} km 需要 ${tHours} 小时。`,
  });

  // G7-Q3: Polynomial evaluation
  const aCoef = pickInt(2, 4);
  const bCoef = pickInt(2, 5);
  const cConst = pickInt(3, 9);
  const xVal = -pickInt(2, 4);
  const polyVal = aCoef * xVal * xVal - bCoef * xVal + cConst;
  const wrongSignSq = -aCoef * xVal * xVal - bCoef * xVal + cConst;
  const wrongMidSign = aCoef * xVal * xVal + bCoef * xVal + cConst;
  const q3F = shuffleDistinctOptions(
    '先算乘方 (-x)² 为正，再算 -b·x 负负得正，最后依次相加',
    [
      '负数平方后仍保持负号，再减去常数项',
      '把系数直接相加后再乘以 x',
      '先做加减运算，最后再算平方',
    ]
  );
  const q3A = buildNumericOptions(
    polyVal,
    [wrongSignSq, wrongMidSign, polyVal - 2 * cConst],
    (v) => `${v}`,
    2,
    true
  );
  questions.push({
    id: `m7-poly-${runId}`,
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 整式代入求值',
    tacticalTag: '代数求值',
    prompt: `已知能量整式 E = ${aCoef}x² - ${bCoef}x + ${cConst}，当 x = ${xVal} 时，E 的值是多少？`,
    formulaPrompt: '第一步（原理锁定）：把负数 x 代入含平方项的整式时，正确运算顺序是？',
    formulaOptions: q3F.options,
    formulaAnswerIndex: q3F.answerIndex,
    options: q3A.options,
    answerIndex: q3A.answerIndex,
    formulaSummary: `E = ${aCoef}×(${xVal})² - ${bCoef}×(${xVal}) + ${cConst} = ${polyVal}`,
    explanation: `(${xVal})² = ${xVal * xVal}，故 ${aCoef}×${xVal * xVal} + ${-bCoef * xVal} + ${cConst} = ${polyVal}。`,
  });

  // G7-Q4: Parallel lines co-interior angle
  const angle1 = pickInt(42, 78);
  const angle2 = 180 - angle1;
  const q4F = shuffleDistinctOptions(
    '两直线平行，同旁内角互补（两角之和等于 180°）',
    [
      '两直线平行，同旁内角互余（两角之和等于 90°）',
      '两直线平行，同旁内角一定相等',
      '两直线平行，同旁内角之和等于 360°',
    ]
  );
  const q4A = buildNumericOptions(
    angle2,
    [angle1, 90 - angle1, angle2 - 10],
    (v) => `${v}°`,
    5,
    false
  );
  questions.push({
    id: `m7-parallel-${runId}`,
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 平行线角度',
    tacticalTag: '几何夹角',
    prompt: `两条平行战术跑道 a ∥ b 被一条斜向雷达扫描线截过，若测得其中一个内角为 ${angle1}°，则它的同旁内角是多少度？`,
    formulaPrompt: '第一步（原理锁定）：两条平行线被第三条直线所截，同旁内角满足什么性质？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `180° - ${angle1}° = ${angle2}°`,
    explanation: `因为 a ∥ b，同旁内角互补，所以另一角为 180° - ${angle1}° = ${angle2}°。`,
  });

  // G7-Q5: 2D Coordinate translation
  const x0 = pickInt(-6, 5);
  const y0 = pickInt(-5, 6);
  const dx = pickInt(3, 8);
  const dy = pickInt(2, 7);
  const nx = x0 + dx;
  const ny = y0 - dy;
  const q5F = shuffleDistinctOptions(
    '向右平移横坐标加、向左减；向上平移纵坐标加、向下减',
    [
      '向右平移横坐标减、向下平移纵坐标加',
      '平移时横坐标和纵坐标同时加上相同数值',
      '向右平移改变纵坐标，向下平移改变横坐标',
    ]
  );
  const q5A = shuffleDistinctOptions(`(${nx}, ${ny})`, [
    `(${x0 - dx}, ${y0 + dy})`,
    `(${x0 + dx}, ${y0 + dy})`,
    `(${x0 - dx}, ${y0 - dy})`,
    `(${nx + 2}, ${ny - 2})`,
  ]);
  questions.push({
    id: `m7-coord-${runId}`,
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 平面直角坐标系',
    tacticalTag: '坐标平移',
    prompt: `侦察点 P(${x0}, ${y0}) 在平面直角坐标系中先向右平移 ${dx} 个单位，再向下平移 ${dy} 个单位，得到的新坐标是？`,
    formulaPrompt: '第一步（原理锁定）：平面直角坐标系中点的平移规律是什么？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: q5A.options,
    answerIndex: q5A.answerIndex,
    formulaSummary: `(${x0} + ${dx}, ${y0} - ${dy}) = (${nx}, ${ny})`,
    explanation: `向右平移横坐标加 ${dx} 得 ${nx}，向下平移纵坐标减 ${dy} 得 ${ny}，新坐标为 (${nx}, ${ny})。`,
  });

  return questions;
}

function buildMathGrade8(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // G8-Q1: Pythagorean theorem
  const pythBases: [number, number, number][] = [
    [3, 4, 5],
    [5, 12, 13],
    [8, 15, 17],
  ];
  const base = pythBases[pickInt(0, pythBases.length - 1)];
  const mult = pickInt(2, 6) * 5;
  const a = base[0] * mult;
  const b = base[1] * mult;
  const c = base[2] * mult;
  const q1F = shuffleDistinctOptions('勾股定理：c = √(a² + b²)', [
    '直接求和：c = a + b',
    '面积公式：c = (a × b) / 2',
    '周长均值：c = (a + b) / 2',
  ]);
  const q1A = buildNumericOptions(
    c,
    [a + b, Math.abs(b - a) + mult, c + mult],
    (v) => `${v} m`,
    mult,
    false
  );
  questions.push({
    id: `m8-pyth-${runId}`,
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 勾股定理',
    tacticalTag: '几何弹道',
    prompt: `侦察无人机从发射车出发，先水平飞行 ${a} m，再垂直爬升 ${b} m。此时无人机与发射车的直线斜距是多少？`,
    formulaPrompt: '第一步（原理锁定）：求解直角三角形斜边应使用哪条数学定理？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `c = √(${a}² + ${b}²) = ${c} m`,
    explanation: `水平与垂直构成直角，由勾股定理得 √(${a}² + ${b}²) = ${c} m（${base[0]}-${base[1]}-${base[2]} 的 ${mult} 倍）。`,
  });

  // G8-Q2: Linear function coordinate
  const k = pickInt(2, 6) * (Math.random() > 0.35 ? 1 : -1);
  const bVal = pickInt(2, 9) * (Math.random() > 0.5 ? 1 : -1);
  const xVal = pickInt(3, 8);
  const yVal = k * xVal + bVal;
  const bStr = bVal >= 0 ? `+ ${bVal}` : `- ${Math.abs(bVal)}`;
  const q2F = shuffleDistinctOptions('将自变量 x 代入解析式 y = kx + b 直接求解', [
    '把 y 与 k 互换位置后再相加',
    '忽略常数项 b，只算 k × x',
    '用 b 除以 k 得到 y 值',
  ]);
  const q2A = buildNumericOptions(
    yVal,
    [k * xVal - bVal, k + xVal + bVal, k * xVal],
    (v) => `y = ${v}`,
    3,
    true
  );
  questions.push({
    id: `m8-func-${runId}`,
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 一次函数',
    tacticalTag: '函数定位',
    prompt: `空投航线满足一次函数 y = ${k}x ${bStr}。当横坐标 x = ${xVal} 时，雷达纵坐标 y 等于多少？`,
    formulaPrompt: '第一步（原理锁定）：求一次函数在指定横坐标处的纵坐标方法是？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `y = (${k}) × ${xVal} ${bStr} = ${yVal}`,
    explanation: `先算乘法 ${k} × ${xVal} = ${k * xVal}，再加常数项 ${bVal}，得 y = ${yVal}。`,
  });

  // G8-Q3: Isosceles triangle base angle
  const vertexAngle = pickInt(15, 58) * 2; // even 30..116
  const baseAngle = (180 - vertexAngle) / 2;
  const q3F = shuffleDistinctOptions(
    '等腰三角形两底角相等且内角和为 180°：底角 = (180° - 顶角) ÷ 2',
    [
      '底角直接等于顶角的一半：底角 = 顶角 ÷ 2',
      '底角 = 180° - 顶角',
      '底角 = 90° - 顶角',
    ]
  );
  const q3A = buildNumericOptions(
    baseAngle,
    [180 - vertexAngle, vertexAngle / 2, baseAngle + 10],
    (v) => `${v}°`,
    5,
    false
  );
  questions.push({
    id: `m8-iso-${runId}`,
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 等腰三角形',
    tacticalTag: '对称阵型',
    prompt: `双翼侦察机编队构成等腰三角形，已知顶角为 ${vertexAngle}°，则它的每一个底角是多少度？`,
    formulaPrompt: '第一步（原理锁定）：已知等腰三角形顶角求底角，依据哪条几何关系？',
    formulaOptions: q3F.options,
    formulaAnswerIndex: q3F.answerIndex,
    options: q3A.options,
    answerIndex: q3A.answerIndex,
    formulaSummary: `(180° - ${vertexAngle}°) ÷ 2 = ${baseAngle}°`,
    explanation: `三角形内角和 180°，减去顶角 ${vertexAngle}° 后平分给两个相等底角，每个底角为 ${baseAngle}°。`,
  });

  // G8-Q4: Rational equation work problem (guaranteed integer answer)
  const workTriples: [number, number, number][] = [
    [6, 3, 2],
    [12, 4, 3],
    [12, 6, 4],
    [15, 10, 6],
    [20, 5, 4],
    [18, 9, 6],
    [24, 8, 6],
    [30, 15, 10],
  ];
  const [teamA, teamB, teamTogether] = workTriples[pickInt(0, workTriples.length - 1)];
  const q4F = shuffleDistinctOptions(
    '把总工程量设为 1：合作时间 t = 1 ÷ (1/甲时间 + 1/乙时间)',
    [
      '直接求平均时间：t = (甲时间 + 乙时间) ÷ 2',
      '直接相加：t = 甲时间 + 乙时间',
      '用较大时间减去较小时间：t = 甲时间 - 乙时间',
    ]
  );
  const q4A = buildNumericOptions(
    teamTogether,
    [Math.round((teamA + teamB) / 2), teamA - teamB, teamTogether + 1],
    (v) => `${v} 小时`,
    1,
    false
  );
  questions.push({
    id: `m8-work-${runId}`,
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 分式工程问题',
    tacticalTag: '协作工期',
    prompt: `抢修战区防御掩体，甲工程队单独完成需 ${teamA} 小时，乙工程队单独完成需 ${teamB} 小时。若两队同时合作，几小时可以完工？`,
    formulaPrompt: '第一步（原理锁定）：双队同时合作完成同一项工程，如何列分式关系？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `1 ÷ (1/${teamA} + 1/${teamB}) = ${teamTogether} 小时`,
    explanation: `甲乙每小时共完成 1/${teamA} + 1/${teamB} = 1/${teamTogether}，因此合作 ${teamTogether} 小时即可完工。`,
  });

  // G8-Q5: System of linear equations (4-wheel jeeps & 2-wheel motorcycles)
  const jeeps = pickInt(3, 9);
  const motos = pickInt(3, 9);
  const totalVehicles = jeeps + motos;
  const totalWheels = 4 * jeeps + 2 * motos;
  const q5F = shuffleDistinctOptions(
    '设吉普 x 辆、摩托 y 辆，列方程组 x + y = 总辆数 且 4x + 2y = 总轮数，消元求解',
    [
      '直接用总轮数除以总辆数即可得到吉普辆数',
      '把总辆数乘以 2 直接作为吉普辆数',
      '用总轮数减去总辆数除以 4 得到吉普辆数',
    ]
  );
  const q5A = buildNumericOptions(
    jeeps,
    [motos, jeeps + 2, Math.max(1, jeeps - 2)],
    (v) => `${v} 辆`,
    1,
    false
  );
  questions.push({
    id: `m8-sys-${runId}`,
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 二元一次方程组',
    tacticalTag: '车库清点',
    prompt: `基地车库停放着四轮吉普与两轮摩托共 ${totalVehicles} 辆，合计共有 ${totalWheels} 个车轮。车库里有多少辆四轮吉普？`,
    formulaPrompt: '第一步（原理锁定）：已知载具总数与车轮总数，应如何建立方程组求解？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: q5A.options,
    answerIndex: q5A.answerIndex,
    formulaSummary: `x + y = ${totalVehicles}，4x + 2y = ${totalWheels} → 2x = ${totalWheels - 2 * totalVehicles} → x = ${jeeps}`,
    explanation: `将第一式乘 2 得 2x + 2y = ${2 * totalVehicles}，与第二式相减得 2x = ${totalWheels - 2 * totalVehicles}，解得吉普 ${jeeps} 辆。`,
  });

  return questions;
}

function buildMathGrade9(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // G9-Q1: Quadratic Vieta's formulas (ensure sumRoots !== prodRoots by picking r1 >= 2, r2 >= 3)
  const r1 = pickInt(2, 6);
  const r2 = pickInt(3, 8);
  const sumRoots = r1 + r2;
  const prodRoots = r1 * r2;
  const q1F = shuffleDistinctOptions('韦达定理：x₁ + x₂ = -b/a，x₁·x₂ = c/a', [
    '韦达定理：x₁ + x₂ = b/a，x₁·x₂ = -c/a',
    '直接取常数项 c 作为两根之和',
    '判别式 Δ = b² + 4ac 即为两根之和',
  ]);
  const q1A = shuffleDistinctOptions(`和为 ${sumRoots}，积为 ${prodRoots}`, [
    `和为 -${sumRoots}，积为 ${prodRoots}`,
    `和为 ${prodRoots}，积为 ${sumRoots}`,
    `和为 ${sumRoots}，积为 -${prodRoots}`,
  ]);
  questions.push({
    id: `m9-vieta-${runId}`,
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 一元二次方程',
    tacticalTag: '韦达定理',
    prompt: `已知弹道方程 x² - ${sumRoots}x + ${prodRoots} = 0 的两个实数根为 x₁、x₂，则两根之和与两根之积分别是多少？`,
    formulaPrompt: '第一步（原理锁定）：不解方程直接求两根之和与积，应使用哪条定理？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `x₁ + x₂ = -(-${sumRoots})/1 = ${sumRoots}，x₁·x₂ = ${prodRoots}`,
    explanation: `方程中 a = 1，b = -${sumRoots}，c = ${prodRoots}，代入韦达定理注意 -b/a 负负得正。`,
  });

  // G9-Q2: Similar triangles shadow height
  const baseHeight = pickInt(2, 5);
  const baseShadow = pickInt(3, 6);
  const factor = pickInt(4, 9);
  const towerShadow = baseShadow * factor;
  const towerHeight = baseHeight * factor;
  const q2F = shuffleDistinctOptions('相似三角形对应边成比例：塔高 / 塔影 = 标杆高 / 标杆影', [
    '塔高 = 塔影 + 标杆高 - 标杆影',
    '塔高 = 标杆高 × 标杆影',
    '塔高 = 塔影 ÷ 标杆高',
  ]);
  const q2A = buildNumericOptions(
    towerHeight,
    [towerHeight + baseHeight, towerShadow + baseHeight - baseShadow, towerHeight - factor],
    (v) => `${v} m`,
    baseHeight,
    false
  );
  questions.push({
    id: `m9-sim-${runId}`,
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 相似三角形',
    tacticalTag: '相似测高',
    prompt: `同一时刻阳光下，高 ${baseHeight} m 的战术标杆影长 ${baseShadow} m，旁边雷达塔的影长为 ${towerShadow} m，求雷达塔实际高度。`,
    formulaPrompt: '第一步（原理锁定）：同一时刻利用影子测高依据什么几何性质？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `H / ${towerShadow} = ${baseHeight} / ${baseShadow} → H = ${towerHeight} m`,
    explanation: `太阳光线平行构成相似直角三角形，影长放大了 ${factor} 倍，故塔高为 ${baseHeight} × ${factor} = ${towerHeight} m。`,
  });

  // G9-Q3: Acute trigonometry (30° / 45° / 60°)
  const trigCase = pickInt(0, 2);
  if (trigCase === 0) {
    const hyp = pickInt(4, 14) * 10; // 40..140
    const height = hyp / 2;
    const q3F = shuffleDistinctOptions('正弦定义：对边 = 斜边 × sin30°（sin30° = 1/2）', [
      '正弦定义：对边 = 斜边 × 2',
      '余弦定义：对边 = 斜边 × tan45°',
      '对边 = 斜边 - 30',
    ]);
    const q3A = buildNumericOptions(
      height,
      [hyp * 2, height + 10, hyp - 30],
      (v) => `${v} m`,
      10,
      false
    );
    questions.push({
      id: `m9-trig-${runId}`,
      subject: 'math',
      gradeBand: '9',
      chapter: '九年级 · 锐角三角函数',
      tacticalTag: '仰角测高',
      prompt: `激光测距仪测得山顶哨塔的斜距为 ${hyp} m，仰角为 30°，则哨塔高出观测点的垂直高度是多少？`,
      formulaPrompt: '第一步（原理锁定）：已知直角三角形斜边与 30° 仰角，求对边高度用哪个公式？',
      formulaOptions: q3F.options,
      formulaAnswerIndex: q3F.answerIndex,
      options: q3A.options,
      answerIndex: q3A.answerIndex,
      formulaSummary: `h = ${hyp} × sin30° = ${hyp} × 1/2 = ${height} m`,
      explanation: `在直角三角形中 30° 所对直角边等于斜边的一半，即 ${hyp} × 1/2 = ${height} m。`,
    });
  } else if (trigCase === 1) {
    const dist = pickInt(3, 12) * 10;
    const height = dist;
    const q3F = shuffleDistinctOptions('正切定义：对边 = 邻边 × tan45°（tan45° = 1）', [
      '正切定义：对边 = 邻边 × 1/2',
      '正切定义：对边 = 邻边 × 2',
      '对边 = 邻边 + 45',
    ]);
    const q3A = buildNumericOptions(
      height,
      [dist / 2, dist * 2, dist + 45],
      (v) => `${v} m`,
      10,
      false
    );
    questions.push({
      id: `m9-trig-${runId}`,
      subject: 'math',
      gradeBand: '9',
      chapter: '九年级 · 锐角三角函数',
      tacticalTag: '正切测距',
      prompt: `在距离信号塔底部水平 ${dist} m 处测得塔顶仰角为 45°，则该信号塔的高度是多少？`,
      formulaPrompt: '第一步（原理锁定）：已知水平邻边与 45° 仰角，求垂直对边用哪个三角函数？',
      formulaOptions: q3F.options,
      formulaAnswerIndex: q3F.answerIndex,
      options: q3A.options,
      answerIndex: q3A.answerIndex,
      formulaSummary: `h = ${dist} × tan45° = ${dist} × 1 = ${height} m`,
      explanation: `tan45° = 1（等腰直角三角形两直角边相等），故塔高等于水平距离 ${height} m。`,
    });
  } else {
    const hyp = pickInt(4, 14) * 10;
    const horiz = hyp / 2;
    const q3F = shuffleDistinctOptions('余弦定义：邻边 = 斜边 × cos60°（cos60° = 1/2）', [
      '余弦定义：邻边 = 斜边 × 2',
      '正切定义：邻边 = 斜边 - 60',
      '邻边 = 斜边 ÷ 3',
    ]);
    const q3A = buildNumericOptions(
      horiz,
      [hyp * 2, Math.max(10, hyp - 60), horiz + 15],
      (v) => `${v} m`,
      10,
      false
    );
    questions.push({
      id: `m9-trig-${runId}`,
      subject: 'math',
      gradeBand: '9',
      chapter: '九年级 · 锐角三角函数',
      tacticalTag: '余弦投影',
      prompt: `空中悬停无人机与地面的斜线距离为 ${hyp} m，与地面夹角为 60°，它在地面的水平投影距离是多少？`,
      formulaPrompt: '第一步（原理锁定）：已知斜边与 60° 夹角，求水平邻边用哪个三角函数？',
      formulaOptions: q3F.options,
      formulaAnswerIndex: q3F.answerIndex,
      options: q3A.options,
      answerIndex: q3A.answerIndex,
      formulaSummary: `d = ${hyp} × cos60° = ${hyp} × 1/2 = ${horiz} m`,
      explanation: `cos60° = 1/2，因此水平投影距离为 ${hyp} × 1/2 = ${horiz} m。`,
    });
  }

  // G9-Q4: Central angle & inscribed angle
  const inscribed = pickInt(24, 68);
  const central = inscribed * 2;
  const q4F = shuffleDistinctOptions(
    '圆周角定理：同弧所对的圆心角等于圆周角的 2 倍',
    [
      '圆周角定理：同弧所对的圆心角等于圆周角的一半',
      '圆周角定理：圆心角与圆周角一定相等',
      '圆周角定理：圆心角与圆周角相加等于 180°',
    ]
  );
  const q4A = buildNumericOptions(
    central,
    [inscribed, 180 - inscribed, inscribed + 30],
    (v) => `${v}°`,
    6,
    false
  );
  questions.push({
    id: `m9-circle-${runId}`,
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 圆心角与圆周角',
    tacticalTag: '圆周定理',
    prompt: `在圆形战术雷达盘上，弧 AB 所对的圆周角 ∠ACB = ${inscribed}°，则同弧 AB 所对的圆心角 ∠AOB 是多少度？`,
    formulaPrompt: '第一步（原理锁定）：同弧所对的圆心角与圆周角满足什么数量关系？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `∠AOB = 2 × ∠ACB = 2 × ${inscribed}° = ${central}°`,
    explanation: `依据圆周角定理，同弧所对圆心角是圆周角的 2 倍，即 2 × ${inscribed}° = ${central}°。`,
  });

  // G9-Q5: Classical probability (reduced distinct fractions)
  const totalBoxes = pickInt(2, 4) * 5; // 10, 15, 20
  const goodBoxes = pickInt(2, Math.min(8, totalBoxes - 2));
  const fracRes = buildFractionOptions(goodBoxes, totalBoxes);
  const g = gcd(goodBoxes, totalBoxes);
  const q5F = shuffleDistinctOptions('古典概型：P = 目标补给数 ÷ 补给箱总数（化为最简分数）', [
    'P = 补给箱总数 ÷ 目标补给数',
    'P = (总数 - 目标数) ÷ 总数',
    'P = 目标数 × 总数',
  ]);
  questions.push({
    id: `m9-prob-${runId}`,
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 概率统计',
    tacticalTag: '最简概率',
    prompt: `战区共有 ${totalBoxes} 个外观相同的空投补给箱，其中 ${goodBoxes} 个装有高级载具芯片。随机开启 1 个，恰好拿到芯片的概率（最简分数）是？`,
    formulaPrompt: '第一步（原理锁定）：等可能事件的概率计算公式是什么？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: fracRes.options,
    answerIndex: fracRes.answerIndex,
    formulaSummary: `P = ${goodBoxes}/${totalBoxes} = ${fracRes.reduced}`,
    explanation: `分子分母同除以最大公约数 ${g}，化为最简分数 ${fracRes.reduced}。`,
  });

  return questions;
}

// ============================================================================
// PHYSICS GENERATORS BY GRADE (7 / 8 / 9)
// ============================================================================

function buildPhysicsGrade7(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // P7-Q1: Speed unit conversion + distance
  const vMs = pickInt(10, 30);
  // Preserve the exact speed given to the learner. Rounding changes the correct distance.
  const vKmh = (vMs * 36) / 10;
  const tSec = pickInt(4, 12);
  const distM = vMs * tSec;
  const q1F = shuffleDistinctOptions('先换算 1 m/s = 3.6 km/h，再用 s = v × t', [
    '直接用 km/h 乘以秒数 t 即可得米',
    '先乘以 3.6 换算成 m/s，再除以 t',
    '用速度除以时间 v ÷ t 求路程',
  ]);
  const q1A = buildNumericOptions(
    distM,
    [(distM * 36) / 10, distM + vMs * 2, Math.max(10, distM - vMs)],
    (v) => `${v} m`,
    vMs,
    false
  );
  questions.push({
    id: `p7-speed-${runId}`,
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 速度单位换算',
    tacticalTag: '运动学',
    prompt: `装甲突击车以 ${vKmh} km/h 的速度在平直公路上匀速行驶，经过 ${tSec} s 行驶的路程是多少米？`,
    formulaPrompt: '第一步（原理锁定）：已知速度（km/h）与时间（s）求路程（m），正确步骤是？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `v = ${vKmh} ÷ 3.6 = ${vMs} m/s，s = ${vMs} × ${tSec} = ${distM} m`,
    explanation: `先将 ${vKmh} km/h 除以 3.6 化为 ${vMs} m/s，再乘以 ${tSec} s 得 ${distM} m。`,
  });

  // P7-Q2: Sound echo ranging
  const tEcho = pickInt(2, 6);
  const echoDist = (340 * tEcho) / 2;
  const q2F = shuffleDistinctOptions('回声走过双程：单程距离 s = v声 × t ÷ 2（v声 = 340 m/s）', [
    '单程距离直接等于 s = 340 × t（无需除以 2）',
    '单程距离 s = 340 ÷ t',
    '单程距离 s = 340 × t × 2',
  ]);
  const q2A = buildNumericOptions(
    echoDist,
    [340 * tEcho, echoDist + 170, Math.max(170, echoDist - 170)],
    (v) => `${v} m`,
    170,
    false
  );
  questions.push({
    id: `p7-echo-${runId}`,
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 声速回声测距',
    tacticalTag: '声呐测距',
    prompt: `侦察兵向对面峡谷岩壁发射声波信号，经过 ${tEcho} s 后接收到回声（声速取 340 m/s）。侦察兵距离岩壁多少米？`,
    formulaPrompt: '第一步（原理锁定）：利用回声时间测算障碍物距离必须遵循哪条公式？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `s = 340 × ${tEcho} ÷ 2 = ${echoDist} m`,
    explanation: `声波往返总路程为 340 × ${tEcho} = ${340 * tEcho} m，除以 2 得单程距离 ${echoDist} m。`,
  });

  // P7-Q3: Law of reflection
  const mirrorAngle = pickInt(20, 65);
  const incidenceAngle = 90 - mirrorAngle;
  const q3F = shuffleDistinctOptions(
    '先求入射角 = 90° - 与镜面夹角，再由反射定律得反射角 = 入射角',
    [
      '反射角直接等于入射光线与镜面的夹角',
      '反射角等于与镜面夹角的 2 倍',
      '反射角等于 180° 减去与镜面夹角',
    ]
  );
  const q3A = buildNumericOptions(
    incidenceAngle,
    [mirrorAngle, mirrorAngle * 2, 180 - mirrorAngle],
    (v) => `${v}°`,
    5,
    false
  );
  questions.push({
    id: `p7-refl-${runId}`,
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 光的反射角度',
    tacticalTag: '光学反射',
    prompt: `一束激光以与平面镜表面成 ${mirrorAngle}° 夹角的方向射向反射镜，此时反射角是多少度？`,
    formulaPrompt: '第一步（原理锁定）：已知入射光线与镜面夹角，求反射角的正确步骤是？',
    formulaOptions: q3F.options,
    formulaAnswerIndex: q3F.answerIndex,
    options: q3A.options,
    answerIndex: q3A.answerIndex,
    formulaSummary: `入射角 = 90° - ${mirrorAngle}° = ${incidenceAngle}°，反射角 = ${incidenceAngle}°`,
    explanation: `法线垂直于镜面，入射角为 90° - ${mirrorAngle}° = ${incidenceAngle}°，反射角等于入射角。`,
  });

  // P7-Q4: Mass & density (ρ = m / V)
  const rho = pickInt(3, 9); // g/cm^3
  const vol = pickInt(4, 12) * 10; // 40..120 cm^3
  const massG = rho * vol;
  const q4F = shuffleDistinctOptions('密度公式变形：质量 m = ρ × V', [
    '质量 m = ρ ÷ V',
    '质量 m = V ÷ ρ',
    '质量 m = ρ + V',
  ]);
  const q4A = buildNumericOptions(
    massG,
    [massG + vol, Math.max(20, massG - vol), rho + vol],
    (v) => `${v} g`,
    vol,
    false
  );
  questions.push({
    id: `p7-dens-${runId}`,
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 质量与密度',
    tacticalTag: '装甲材质',
    prompt: `一块特种合金装甲样本的密度为 ${rho} g/cm³，测得其体积为 ${vol} cm³，这块合金的质量是多少克？`,
    formulaPrompt: '第一步（原理锁定）：已知密度 ρ 与体积 V，求质量 m 应使用哪个公式？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `m = ρ × V = ${rho} × ${vol} = ${massG} g`,
    explanation: `单位配套（g/cm³ 与 cm³），直接相乘得 m = ${rho} × ${vol} = ${massG} g。`,
  });

  // P7-Q5: Lever equilibrium (F1 * L1 = F2 * L2)
  const f1Ans = pickInt(12, 35) * 10; // 120..350 N
  const ratio = pickInt(2, 4);
  const l2 = pickInt(2, 5) * 10; // cm
  const l1 = l2 * ratio;
  const f2 = f1Ans * ratio;
  const q5F = shuffleDistinctOptions('杠杆平衡条件：F₁ · L₁ = F₂ · L₂，故 F₁ = (F₂ · L₂) ÷ L₁', [
    '杠杆平衡条件：F₁ = (F₂ · L₁) ÷ L₂',
    '杠杆平衡条件：F₁ = F₂ + L₁ - L₂',
    '杠杆平衡条件：F₁ = F₂ × (L₁ + L₂)',
  ]);
  const q5A = buildNumericOptions(
    f1Ans,
    [f2 * ratio, f2, f1Ans + 50],
    (v) => `${v} N`,
    30,
    false
  );
  questions.push({
    id: `p7-lever-${runId}`,
    subject: 'physics',
    gradeBand: '7',
    chapter: '七年级 · 杠杆平衡',
    tacticalTag: '力学杠杆',
    prompt: `使用轻质撬棍撬动重物，阻力 F₂ = ${f2} N，阻力臂 L₂ = ${l2} cm，动力臂 L₁ = ${l1} cm。要使杠杆水平平衡，所需动力 F₁ 是多少牛？`,
    formulaPrompt: '第一步（原理锁定）：求解杠杆平衡时的动力 F₁ 依据哪条平衡条件？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: q5A.options,
    answerIndex: q5A.answerIndex,
    formulaSummary: `F₁ = (${f2} × ${l2}) ÷ ${l1} = ${f1Ans} N`,
    explanation: `动力臂是阻力臂的 ${ratio} 倍，属于省力杠杆，动力只需阻力的 1/${ratio}，即 ${f1Ans} N。`,
  });

  return questions;
}

function buildPhysicsGrade8(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // P8-Q1: Average speed across two segments (avoiding (v1+v2)/2 trap)
  const vAvg = pickInt(12, 22);
  const t1 = pickInt(3, 6);
  const t2 = pickInt(4, 7);
  const totalT = t1 + t2;
  const totalS = vAvg * totalT;
  const s1 = pickInt(3, 6) * 10;
  const s2 = totalS - s1;
  const v1 = Math.round(s1 / t1);
  const v2 = Math.round(s2 / t2);
  const naiveMean = Math.round((v1 + v2) / 2);
  const q1F = shuffleDistinctOptions('平均速度等于总路程除以总时间：v平均 = (s₁ + s₂) ÷ (t₁ + t₂)', [
    '把两段速度简单相加再除以 2',
    '只用后半段路程除以总时间',
    '用总路程乘以总时间',
  ]);
  const q1A = buildNumericOptions(
    vAvg,
    [naiveMean === vAvg ? vAvg + 2 : naiveMean, vAvg + 4, Math.max(4, vAvg - 3)],
    (v) => `${v} m/s`,
    2,
    false
  );
  questions.push({
    id: `p8-avg-${runId}`,
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 平均速度',
    tacticalTag: '两段行程',
    prompt: `突击车前段路程行驶 ${s1} m 用时 ${t1} s，后段路程行驶 ${s2} m 用时 ${t2} s。该车在全程中的平均速度是多少？`,
    formulaPrompt: '第一步（原理锁定）：计算多段路程的全程平均速度，正确公式是？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `v平均 = (${s1} + ${s2}) ÷ (${t1} + ${t2}) = ${totalS} ÷ ${totalT} = ${vAvg} m/s`,
    explanation: `总路程 ${totalS} m 除以总时间 ${totalT} s，精准得平均速度 ${vAvg} m/s。`,
  });

  // P8-Q2: Pressure p = F / S
  const areaM2 = pickInt(2, 5);
  const pressureKpa = pickInt(12, 36);
  const massKg = (pressureKpa * 1000 * areaM2) / 10;
  const forceN = massKg * 10;
  const q2F = shuffleDistinctOptions('重力 G = mg，接地压强 p = F / S', [
    '压强 p = F × S',
    '压强 p = m / S（不用乘 g）',
    '压强 p = S / F',
  ]);
  const q2A = buildNumericOptions(
    pressureKpa,
    [pressureKpa * 2, Math.max(2, Math.round(pressureKpa / 2)), pressureKpa + 10],
    (v) => `${v} kPa`,
    4,
    false
  );
  questions.push({
    id: `p8-press-${runId}`,
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 重力与接地压强',
    tacticalTag: '力学压强',
    prompt: `一台质量为 ${massKg} kg 的极地装甲车静止在雪地冰面，履带总接地面积为 ${areaM2} m²（取 g = 10 N/kg），它对冰面的压强是多少 kPa？`,
    formulaPrompt: '第一步（原理锁定）：计算水平地面压强需要哪组物理公式？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `F = G = ${forceN} N，p = ${forceN} ÷ ${areaM2} = ${pressureKpa * 1000} Pa = ${pressureKpa} kPa`,
    explanation: `先求压力 F = mg = ${forceN} N，再除以总面积 ${areaM2} m² 得 ${pressureKpa} kPa。`,
  });

  // P8-Q3: Archimedes buoyancy
  const vDispLiters = pickInt(2, 9) * 10;
  const fBuoy = vDispLiters * 10;
  const q3F = shuffleDistinctOptions('阿基米德原理：F浮 = ρ水 · g · V排', [
    '浮力只取决于物体密度，与排开液体体积无关',
    'F浮 = ρ水 ÷ V排',
    'F浮 = V排 × g（漏乘水的密度）',
  ]);
  const q3A = buildNumericOptions(
    fBuoy,
    [fBuoy * 10, fBuoy / 10, fBuoy + 50],
    (v) => `${v} N`,
    50,
    false
  );
  questions.push({
    id: `p8-buoy-${runId}`,
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 阿基米德浮力',
    tacticalTag: '流体浮力',
    prompt: `一艘侦察浮标浸入淡水中，排开水的体积为 ${vDispLiters} L（即 ${vDispLiters / 1000} m³，ρ水 = 1000 kg/m³，g = 10 N/kg）。它受到的浮力是多少？`,
    formulaPrompt: '第一步（原理锁定）：求浸在液体中的物体所受浮力应使用哪条定律？',
    formulaOptions: q3F.options,
    formulaAnswerIndex: q3F.answerIndex,
    options: q3A.options,
    answerIndex: q3A.answerIndex,
    formulaSummary: `F浮 = 1000 × 10 × ${vDispLiters / 1000} = ${fBuoy} N`,
    explanation: `排开 ${vDispLiters} L 淡水（${vDispLiters / 1000} m³）所受浮力为 ${fBuoy} N。`,
  });

  // P8-Q4: Work & Power P = F * v
  const tractionN = pickInt(12, 35) * 100;
  const speedMs = pickInt(10, 25);
  const powerKw = Number(((tractionN * speedMs) / 1000).toFixed(1));
  const q4F = shuffleDistinctOptions('匀速行驶功率公式：P = W / t = F · v', [
    '功率公式：P = F / v',
    '功率公式：P = F + v',
    '功率公式：P = ½ · F · v²',
  ]);
  const q4A = buildNumericOptions(
    powerKw,
    [Number((powerKw * 10).toFixed(1)), Number((powerKw + 5).toFixed(1)), Number((powerKw + 12).toFixed(1))],
    (v) => `${v} kW`,
    4,
    false
  );
  questions.push({
    id: `p8-power-${runId}`,
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 功与功率',
    tacticalTag: '能量功率',
    prompt: `雪地摩托以 ${speedMs} m/s 的速度在冰原匀速推进，发动机牵引力恒为 ${tractionN} N，此时发动机的输出功率是多少 kW？`,
    formulaPrompt: '第一步（原理锁定）：已知恒定牵引力 F 与匀速速度 v，求功率 P 用哪个公式？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `P = F · v = ${tractionN} × ${speedMs} = ${tractionN * speedMs} W = ${powerKw} kW`,
    explanation: `P = Fv 算出瓦特（W）后除以 1000 换算为千瓦（kW），即 ${powerKw} kW。`,
  });

  // P8-Q5: Mechanical efficiency η = W有用 / W总
  const effChoices = [60, 70, 75, 80, 85];
  const eta = effChoices[pickInt(0, effChoices.length - 1)];
  const wTotal = pickInt(4, 10) * 200; // 800..2000 J (divisible by 100 & 20)
  const wUseful = Math.round((wTotal * eta) / 100);
  const q5F = shuffleDistinctOptions('机械效率公式：η = (W有用 ÷ W总) × 100%', [
    '机械效率公式：η = (W总 ÷ W有用) × 100%',
    '机械效率公式：η = W总 - W有用',
    '机械效率公式：η = (W额外 ÷ W有用) × 100%',
  ]);
  const q5A = buildNumericOptions(
    eta,
    [100 - eta, Math.min(95, eta + 10), Math.max(25, eta - 15)],
    (v) => `${v}%`,
    5,
    false
  );
  questions.push({
    id: `p8-eff-${runId}`,
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 机械效率',
    tacticalTag: '起重效率',
    prompt: `基地滑轮组吊装补给箱时，克服箱重做有用功 W有用 = ${wUseful} J，拉力做总功 W总 = ${wTotal} J，该滑轮组的机械效率是多少？`,
    formulaPrompt: '第一步（原理锁定）：求解机械效率 η 应使用哪条公式？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: q5A.options,
    answerIndex: q5A.answerIndex,
    formulaSummary: `η = (${wUseful} ÷ ${wTotal}) × 100% = ${eta}%`,
    explanation: `有用功占总功的百分比为 ${wUseful} / ${wTotal} × 100% = ${eta}%。`,
  });

  return questions;
}

function buildPhysicsGrade9(runId: string): StemDynamicQuestion[] {
  const questions: StemDynamicQuestion[] = [];

  // P9-Q1: Series Ohm's law
  const r1 = pickInt(2, 8);
  const r2 = pickInt(2, 8);
  const currentA = pickInt(1, 4);
  const rTotal = r1 + r2;
  const voltageV = currentA * rTotal;
  const u1 = currentA * r1;
  const q1F = shuffleDistinctOptions('串联总电阻 R总 = R₁ + R₂，欧姆定律 I = U / R总', [
    '串联总电阻 R总 = R₁ × R₂',
    '串联电路各处电流不相等，电压处处相等',
    '欧姆定律 I = U × R总',
  ]);
  const q1A = shuffleDistinctOptions(`电流 ${currentA} A，R₁ 两端电压 ${u1} V`, [
    `电流 ${currentA * 2} A，R₁ 两端电压 ${u1} V`,
    `电流 ${currentA} A，R₁ 两端电压 ${voltageV} V`,
    `电流 ${currentA + 1} A，R₁ 两端电压 ${u1 + r1} V`,
  ]);
  questions.push({
    id: `p9-series-${runId}`,
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 串联欧姆定律',
    tacticalTag: '串联分压',
    prompt: `电源电压 U = ${voltageV} V，将电阻 R₁ = ${r1} Ω 与 R₂ = ${r2} Ω 串联接入电路。求电路电流 I 与电阻 R₁ 两端的分压 U₁。`,
    formulaPrompt: '第一步（原理锁定）：求解串联电路电流与分压遵循哪条规律？',
    formulaOptions: q1F.options,
    formulaAnswerIndex: q1F.answerIndex,
    options: q1A.options,
    answerIndex: q1A.answerIndex,
    formulaSummary: `R总 = ${r1} + ${r2} = ${rTotal} Ω → I = ${voltageV}/${rTotal} = ${currentA} A → U₁ = ${currentA}×${r1} = ${u1} V`,
    explanation: `串联总电阻相加得 ${rTotal} Ω，电流为 ${currentA} A，因此 U₁ = IR₁ = ${u1} V。`,
  });

  // P9-Q2: Parallel current division
  const parallelPairs: [number, number, number][] = [
    [12, 4, 6],   // I1=3, I2=2, I=5
    [12, 3, 6],   // I1=4, I2=2, I=6
    [24, 6, 8],   // I1=4, I2=3, I=7
    [24, 4, 12],  // I1=6, I2=2, I=8
    [18, 6, 9],   // I1=3, I2=2, I=5
    [20, 4, 5],   // I1=5, I2=4, I=9
  ];
  const [uPar, rA, rB] = parallelPairs[pickInt(0, parallelPairs.length - 1)];
  const iA = uPar / rA;
  const iB = uPar / rB;
  const iTotal = iA + iB;
  const q2F = shuffleDistinctOptions(
    '并联电路各支路电压等于电源电压：I₁ = U/R₁，I₂ = U/R₂，干路 I总 = I₁ + I₂',
    [
      '并联电路总电阻等于 R₁ + R₂，干路电流 I = U / (R₁ + R₂)',
      '并联电路各支路电流一定相等',
      '干路总电流等于两支路电流之差 I₁ - I₂',
    ]
  );
  const q2A = buildNumericOptions(
    iTotal,
    [iA, iB, Math.abs(iA - iB) + 1],
    (v) => `${v} A`,
    1,
    false
  );
  questions.push({
    id: `p9-parallel-${runId}`,
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 并联分流电路',
    tacticalTag: '并联分流',
    prompt: `将电阻 R₁ = ${rA} Ω 与 R₂ = ${rB} Ω 并联接入电压 U = ${uPar} V 的电源两端，求干路总电流 I总。`,
    formulaPrompt: '第一步（原理锁定）：求解并联电路干路总电流遵循哪条规律？',
    formulaOptions: q2F.options,
    formulaAnswerIndex: q2F.answerIndex,
    options: q2A.options,
    answerIndex: q2A.answerIndex,
    formulaSummary: `I₁ = ${uPar}/${rA} = ${iA} A，I₂ = ${uPar}/${rB} = ${iB} A → I总 = ${iTotal} A`,
    explanation: `并联各支路电压均为 ${uPar} V，分别算得支路电流 ${iA} A 与 ${iB} A，相加得干路电流 ${iTotal} A。`,
  });

  // P9-Q3: Electric power & Joule's law
  const iAmp = pickInt(2, 5);
  const rOhm = pickInt(3, 10);
  const pWatt = iAmp * iAmp * rOhm;
  const tSecHeat = pickInt(5, 15);
  const qJoule = pWatt * tSecHeat;
  const q3F = shuffleDistinctOptions('纯电阻电功率 P = I²R，产热 Q = I²Rt', [
    '电功率 P = I · R（漏平方）',
    '产热 Q = I · R / t',
    '电功率 P = R / I²',
  ]);
  const q3A = shuffleDistinctOptions(`功率 ${pWatt} W，产热 ${qJoule} J`, [
    `功率 ${iAmp * rOhm} W，产热 ${iAmp * rOhm * tSecHeat} J`,
    `功率 ${pWatt} W，产热 ${pWatt + tSecHeat} J`,
    `功率 ${pWatt + rOhm} W，产热 ${qJoule + 100} J`,
  ]);
  questions.push({
    id: `p9-joule-${runId}`,
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 电功率与焦耳定律',
    tacticalTag: '焦耳热',
    prompt: `某纯电阻电热防雾模块阻值 R = ${rOhm} Ω，通过电流 I = ${iAmp} A，连续通电 ${tSecHeat} s。求它的电功率 P 与产生的热量 Q。`,
    formulaPrompt: '第一步（原理锁定）：已知电流 I 与电阻 R，求纯电阻功率与热量公式是？',
    formulaOptions: q3F.options,
    formulaAnswerIndex: q3F.answerIndex,
    options: q3A.options,
    answerIndex: q3A.answerIndex,
    formulaSummary: `P = ${iAmp}² × ${rOhm} = ${pWatt} W；Q = ${pWatt} × ${tSecHeat} = ${qJoule} J`,
    explanation: `电流平方 I² = ${iAmp * iAmp}，故 P = ${pWatt} W，通电 ${tSecHeat} s 产热 ${qJoule} J。`,
  });

  // P9-Q4: Specific heat capacity Q = c * m * Δt
  const massWater = pickInt(2, 5); // kg
  const tStart = pickInt(15, 25); // ℃
  const deltaT = pickInt(2, 6) * 5; // 10..30 ℃
  const tEnd = tStart + deltaT;
  const qKj = Number((4.2 * massWater * deltaT).toFixed(1));
  const q4F = shuffleDistinctOptions('吸热公式：Q吸 = c · m · Δt = c · m · (t末 - t初)', [
    '吸热公式：Q吸 = c · m · t末（直接代入末温）',
    '吸热公式：Q吸 = (c × m) ÷ Δt',
    '吸热公式：Q吸 = m × Δt（忽略比热容 c）',
  ]);
  const wrongEndT = Number((4.2 * massWater * tEnd).toFixed(1));
  const q4A = buildNumericOptions(
    qKj,
    [wrongEndT, Number((qKj / 2).toFixed(1)), Number((qKj + 42).toFixed(1))],
    (v) => `${v} kJ`,
    21,
    false
  );
  questions.push({
    id: `p9-heat-${runId}`,
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 比热容吸热',
    tacticalTag: '水冷散热',
    prompt: `水冷系统中有 ${massWater} kg 冷却水，温度从 ${tStart} ℃ 升高到 ${tEnd} ℃ [水的比热容 c = 4.2 × 10³ J/(kg·℃)]，这些水吸收的热量是多少 kJ？`,
    formulaPrompt: '第一步（原理锁定）：计算水升温吸收的热量应使用哪条热学公式？',
    formulaOptions: q4F.options,
    formulaAnswerIndex: q4F.answerIndex,
    options: q4A.options,
    answerIndex: q4A.answerIndex,
    formulaSummary: `Δt = ${tEnd} - ${tStart} = ${deltaT} ℃，Q = 4.2 × ${massWater} × ${deltaT} = ${qKj} kJ`,
    explanation: `温度升高了 Δt = ${deltaT} ℃，代入 Q = cmΔt 得 ${qKj} kJ。`,
  });

  // P9-Q5: Electrical energy W = P * t (kW·h)
  const powerKwVal = pickInt(3, 9) * 0.5; // 1.5 .. 4.5 kW
  const hoursVal = pickInt(2, 8);
  const energyKwh = Number((powerKwVal * hoursVal).toFixed(1));
  const q5F = shuffleDistinctOptions('电能公式：W = P · t（功率用 kW、时间用 h，结果单位为 kW·h）', [
    '电能公式：W = P ÷ t',
    '电能公式：W = P + t',
    '电能公式：W = P · t²',
  ]);
  const q5A = buildNumericOptions(
    energyKwh,
    [
      Number((energyKwh + powerKwVal).toFixed(1)),
      Number((powerKwVal + hoursVal).toFixed(1)),
      Number((energyKwh * 2).toFixed(1)),
    ],
    (v) => `${v} kW·h`,
    2,
    false
  );
  questions.push({
    id: `p9-energy-${runId}`,
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 电能与电功率',
    tacticalTag: '基站能耗',
    prompt: `极光站雷达发射机的额定功率为 ${powerKwVal} kW，连续满功率工作 ${hoursVal} h，总共消耗多少千瓦时（度）电能？`,
    formulaPrompt: '第一步（原理锁定）：已知设备功率（kW）与运行时间（h），求消耗电能（kW·h）用哪个公式？',
    formulaOptions: q5F.options,
    formulaAnswerIndex: q5F.answerIndex,
    options: q5A.options,
    answerIndex: q5A.answerIndex,
    formulaSummary: `W = P · t = ${powerKwVal} kW × ${hoursVal} h = ${energyKwh} kW·h`,
    explanation: `直接用千瓦乘以小时：${powerKwVal} × ${hoursVal} = ${energyKwh} kW·h（度）。`,
  });

  return questions;
}

export function generateStemChallengeRun(
  subject: StemSubject,
  gradeBand: StemGradeBand = '8'
): StemDynamicQuestion[] {
  const runId = `${Date.now().toString(36)}-${Math.floor(Math.random() * 10000).toString(36)}`;
  if (subject === 'math') {
    if (gradeBand === '7') return buildMathGrade7(runId);
    if (gradeBand === '9') return buildMathGrade9(runId);
    return buildMathGrade8(runId);
  }
  if (gradeBand === '7') return buildPhysicsGrade7(runId);
  if (gradeBand === '9') return buildPhysicsGrade9(runId);
  return buildPhysicsGrade8(runId);
}
