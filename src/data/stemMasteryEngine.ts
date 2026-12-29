// ============================================================================
// v24 TRI-SUBJECT STEM MASTERY ENGINE (MATHEMATICS + PHYSICS)
// - Grade-aligned (7-9) interactive concept micro-lessons + parametric
//   anti-cheat randomized problem generators.
// - Every run regenerates fresh numbers & shuffled options so static photo-search
//   or answer memorization fails 100%.
// - 2-Stage Verification: Stage 1 (Formula / Law Lock) -> Stage 2 (Calculation).
// - Earning >= 90% with clean timing awards Math / Physics Gems & unlocks
//   PUBG Tactical Maps, Weather Modes, and 3D Vehicles!
// ============================================================================

export type StemSubject = 'math' | 'physics';

export interface StemConceptCard {
  id: string;
  subject: StemSubject;
  gradeBand: '7' | '8' | '9';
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
  chapter: string;
  tacticalTag: string;
  prompt: string;
  // Stage 1: Must pick the right law/theorem before solving (defeats blind guessing/calculators)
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
  // ---- MATH ----
  {
    id: 'math-pythagoras',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 勾股定理',
    title: '直角三角形斜边与战术测距',
    formula: 'a² + b² = c²（c 为斜边）',
    tacticalAnalogy: '无人机水平飞行 a 米、垂直爬升 b 米，与发射点的直线斜距就是 c。',
    keyTrap: '切忌把两条直角边直接相加 a + b，必须先各自平方求和再开方！',
    workedExample: '水平 60m、高度 80m → 斜距 c = √(60² + 80²) = √10000 = 100m。',
  },
  {
    id: 'math-linear-func',
    subject: 'math',
    gradeBand: '8',
    chapter: '八年级 · 一次函数',
    title: '斜率 k 与截距 b 的航线追踪',
    formula: 'y = kx + b（k ≠ 0）',
    tacticalAnalogy: 'k 决定载具爬坡速度（正增负减），b 是出发时刻的初始高度/位置。',
    keyTrap: '代入已知点求 b 时注意正负号，且当 x = 0 时 y = b，当 y = 0 时 x = -b/k。',
    workedExample: '已知 y = 3x - 4，当 x = 5 时 y = 11；与 y 轴交点为 (0, -4)。',
  },
  {
    id: 'math-linear-eq',
    subject: 'math',
    gradeBand: '7',
    chapter: '七年级 · 一元一次方程',
    title: '移项变号与行程追及解算',
    formula: '路程 s = 速度 v × 时间 t；追及时间 t = 初始距离 ÷ 速度差',
    tacticalAnalogy: '吉普车追击前方装甲车，用初始间距除以两车速度差即可算出拦截时刻。',
    keyTrap: '方程移项必须变号，同向追及用速度差，相向相遇用速度和！',
    workedExample: '相距 120km，快车 80km/h 追慢车 50km/h → t = 120 ÷ (80 - 50) = 4h。',
  },
  {
    id: 'math-quadratic',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 一元二次方程',
    title: '根的判别式与韦达定理',
    formula: 'Δ = b² - 4ac；x₁ + x₂ = -b/a，x₁·x₂ = c/a',
    tacticalAnalogy: 'Δ > 0 代表抛物线弹道与目标平面有两个交点，Δ = 0 恰好相切。',
    keyTrap: '韦达定理中两根之和有负号（-b/a），千万别漏掉负号！',
    workedExample: 'x² - 7x + 12 = 0 → Δ = 49 - 48 = 1 > 0，x₁ + x₂ = 7，x₁·x₂ = 12。',
  },
  {
    id: 'math-probability',
    subject: 'math',
    gradeBand: '9',
    chapter: '九年级 · 概率统计',
    title: '古典概型与空投补给期望',
    formula: 'P(A) = 有利结果数 m ÷ 总等可能结果数 n',
    tacticalAnalogy: '空投箱里混有多种补给模块，精准算出抽中核心零件的概率。',
    keyTrap: '放回抽样与不放回抽样的分母不同，不放回时第二次总数要减 1！',
    workedExample: '10 个补给箱含 3 个核心模块，随机开 1 个命中概率为 3/10 = 30%。',
  },
  // ---- PHYSICS ----
  {
    id: 'phys-kinematics',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 机械运动',
    title: '速度换算与平均速度陷阱',
    formula: 'v = s / t；1 m/s = 3.6 km/h',
    tacticalAnalogy: '战术载具仪表盘显示 km/h，弹道雷达常用 m/s，必须精准换算单位。',
    keyTrap: '平均速度 = 总路程 ÷ 总时间，绝不是两段速度简单加起来除以 2！',
    workedExample: '吉普以 72 km/h 行驶，换算为 72 ÷ 3.6 = 20 m/s，10 秒行驶 200 m。',
  },
  {
    id: 'phys-pressure-buoyancy',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 压强与浮力',
    title: '阿基米德原理与装甲接地压强',
    formula: 'p = F / S；F浮 = ρ液 · g · V排（g ≈ 10 N/kg）',
    tacticalAnalogy: '主战坦克采用宽履带增大受力面积 S 来减小对雪地/泥地的压强 p。',
    keyTrap: '受力面积 S 单位必须换算成 m²（1 cm² = 10⁻⁴ m²），V排 单位为 m³！',
    workedExample: '质量 2kg 物体（G = 20N）放在 0.04m² 钢板上，压强 p = 20 / 0.04 = 500 Pa。',
  },
  {
    id: 'phys-ohm-law',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 欧姆定律',
    title: '串并联电路与电磁护盾电流',
    formula: 'I = U / R；串联 R总 = R₁ + R₂；并联 1/R总 = 1/R₁ + 1/R₂',
    tacticalAnalogy: '极光站雷达供电回路中，串联分压、并联分流，算错电阻会烧毁核心。',
    keyTrap: '电阻是导体本身属性，不随电压电流变化；并联总电阻一定小于任一支路电阻！',
    workedExample: '12V 电源接 4Ω 与 2Ω 串联电阻 → R总 = 6Ω，电流 I = 12 / 6 = 2A。',
  },
  {
    id: 'phys-work-power',
    subject: 'physics',
    gradeBand: '8',
    chapter: '八年级 · 功与功率',
    title: '牵引力做功与载具发动机功率',
    formula: 'W = F · s；P = W / t = F · v',
    tacticalAnalogy: '雪地摩托在冰原匀速爬坡时，发动机功率等于牵引力乘以行驶速度。',
    keyTrap: '只有在力的方向上移动距离才做功；功率单位 W = J/s，1 kW = 1000 W。',
    workedExample: '牵引力 1500N 匀速行驶 20m/s → 功率 P = 1500 × 20 = 30000W = 30kW。',
  },
  {
    id: 'phys-electric-power',
    subject: 'physics',
    gradeBand: '9',
    chapter: '九年级 · 电功率与焦耳定律',
    title: '电磁炮电功率与热效应',
    formula: 'P = U · I = I² · R = U² / R；Q = I² · R · t',
    tacticalAnalogy: '计算战术激光瞄准镜与通信电台的额定功率与发热量。',
    keyTrap: '非纯电阻电路（如电动机）发热只能用 Q = I²Rt，不能用 U²t/R！',
    workedExample: '24V 电源通过 6Ω 纯电阻加热器 → 电功率 P = 24² / 6 = 96W。',
  },
];

function pickInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleWithAnswer(correct: string, distractors: string[]): {
  options: string[];
  answerIndex: number;
} {
  const unique = [correct];
  for (const d of distractors) {
    if (!unique.includes(d)) unique.push(d);
  }
  while (unique.length < 4) {
    unique.push(`${correct} (偏差项 ${unique.length})`);
  }
  const pool = unique.slice(0, 4);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return { options: pool, answerIndex: pool.indexOf(correct) };
}

function buildMathRun(gradeBand: '7' | '8' | '9'): StemDynamicQuestion[] {
  const runId = Date.now().toString(36);
  const questions: StemDynamicQuestion[] = [];

  // Q1: Pythagorean theorem (randomized scale of 3-4-5 or 5-12-13)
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
  const q1Formula = shuffleWithAnswer('勾股定理：c = √(a² + b²)', [
    '直接求和：c = a + b',
    '面积公式：c = (a × b) / 2',
    '周长均值：c = (a + b) / 2',
  ]);
  const q1Ans = shuffleWithAnswer(`${c} m`, [
    `${a + b} m`,
    `${Math.abs(b - a) + mult} m`,
    `${c + mult} m`,
  ]);
  questions.push({
    id: `m-pyth-${runId}`,
    subject: 'math',
    chapter: '勾股定理 · 无人机测距',
    tacticalTag: '几何弹道',
    prompt: `侦察无人机从发射车出发，先水平飞行 ${a} m，再垂直爬升 ${b} m。此时无人机与发射车的直线斜距是多少？`,
    formulaPrompt: '第一步（原理锁定）：求解直角三角形斜边应使用哪条数学定理？',
    formulaOptions: q1Formula.options,
    formulaAnswerIndex: q1Formula.answerIndex,
    options: q1Ans.options,
    answerIndex: q1Ans.answerIndex,
    formulaSummary: `c = √(${a}² + ${b}²) = ${c} m`,
    explanation: `水平与垂直构成直角，由勾股定理得 √(${a}² + ${b}²) = ${c} m（${base[0]}-${base[1]}-${base[2]} 的 ${mult} 倍）。`,
  });

  // Q2: Linear equation / pursuit problem
  const vSlow = pickInt(4, 7) * 10;
  const diff = pickInt(2, 4) * 10;
  const vFast = vSlow + diff;
  const tHours = pickInt(2, 5);
  const gapKm = diff * tHours;
  const q2Formula = shuffleWithAnswer('同向追及：时间 t = 初始间距 ÷ (快车速度 - 慢车速度)', [
    '同向追及：时间 t = 初始间距 ÷ (快车速度 + 慢车速度)',
    '同向追及：时间 t = 初始间距 × 速度差',
    '同向追及：时间 t = 快车速度 ÷ 慢车速度',
  ]);
  const q2Ans = shuffleWithAnswer(`${tHours} 小时`, [
    `${tHours + 1} 小时`,
    `${Math.max(1, tHours - 1)} 小时`,
    `${Math.round((gapKm / (vFast + vSlow)) * 10) / 10} 小时`,
  ]);
  questions.push({
    id: `m-pursuit-${runId}`,
    subject: 'math',
    chapter: '一元一次方程 · 载具拦截',
    tacticalTag: '行程追及',
    prompt: `突击吉普以 ${vFast} km/h 追击前方 ${gapKm} km 处同向行驶的敌方补给车（车速 ${vSlow} km/h）。几小时后刚好拦截？`,
    formulaPrompt: '第一步（原理锁定）：同向追及问题应建立哪个方程关系？',
    formulaOptions: q2Formula.options,
    formulaAnswerIndex: q2Formula.answerIndex,
    options: q2Ans.options,
    answerIndex: q2Ans.answerIndex,
    formulaSummary: `t = ${gapKm} ÷ (${vFast} - ${vSlow}) = ${tHours} 小时`,
    explanation: `每小时拉近 ${vFast} - ${vSlow} = ${diff} km，追上 ${gapKm} km 需 ${gapKm} ÷ ${diff} = ${tHours} 小时。`,
  });

  // Q3: Linear function coordinate evaluation
  const k = pickInt(2, 6) * (Math.random() > 0.35 ? 1 : -1);
  const bVal = pickInt(-9, 9);
  const xVal = pickInt(3, 8);
  const yVal = k * xVal + bVal;
  const bStr = bVal >= 0 ? `+ ${bVal}` : `- ${Math.abs(bVal)}`;
  const q3Formula = shuffleWithAnswer('将自变量 x 代入解析式 y = kx + b 直接求解', [
    '把 y 与 k 互换位置后再相加',
    '忽略常数项 b，只算 k × x',
    '用 b 除以 k 得到 y 值',
  ]);
  const q3Ans = shuffleWithAnswer(`y = ${yVal}`, [
    `y = ${k * xVal - bVal}`,
    `y = ${k + xVal + bVal}`,
    `y = ${yVal + (k > 0 ? 3 : -3)}`,
  ]);
  questions.push({
    id: `m-func-${runId}`,
    subject: 'math',
    chapter: '一次函数 · 航线雷达坐标',
    tacticalTag: '函数定位',
    prompt: `空投航线满足一次函数 y = ${k}x ${bStr}。当横坐标 x = ${xVal} 时，雷达纵坐标 y 等于多少？`,
    formulaPrompt: '第一步（原理锁定）：求一次函数在指定横坐标处的纵坐标方法是？',
    formulaOptions: q3Formula.options,
    formulaAnswerIndex: q3Formula.answerIndex,
    options: q3Ans.options,
    answerIndex: q3Ans.answerIndex,
    formulaSummary: `y = (${k}) × ${xVal} ${bStr} = ${yVal}`,
    explanation: `先算乘法 ${k} × ${xVal} = ${k * xVal}，再加常数项 ${bVal}，得 y = ${yVal}。`,
  });

  // Q4: Quadratic (Grade 9) or Percentage/Ratio (Grade 7/8)
  if (gradeBand === '9') {
    const r1 = pickInt(2, 7);
    const r2 = pickInt(2, 7);
    const sumRoots = r1 + r2;
    const prodRoots = r1 * r2;
    const q4Formula = shuffleWithAnswer('韦达定理：x₁ + x₂ = -b/a，x₁·x₂ = c/a', [
      '韦达定理：x₁ + x₂ = b/a，x₁·x₂ = -c/a',
      '直接取常数项 c 作为两根之和',
      '判别式 Δ = b² + 4ac 即为两根之和',
    ]);
    const q4Ans = shuffleWithAnswer(`和为 ${sumRoots}，积为 ${prodRoots}`, [
      `和为 -${sumRoots}，积为 ${prodRoots}`,
      `和为 ${prodRoots}，积为 ${sumRoots}`,
      `和为 ${sumRoots}，积为 -${prodRoots}`,
    ]);
    questions.push({
      id: `m-quad-${runId}`,
      subject: 'math',
      chapter: '一元二次方程 · 韦达定理',
      tacticalTag: '弹道双根',
      prompt: `已知弹道方程 x² - ${sumRoots}x + ${prodRoots} = 0 的两个实数根为 x₁、x₂，则两根之和与两根之积分别是多少？`,
      formulaPrompt: '第一步（原理锁定）：不解方程直接求两根之和与积，应使用哪条定理？',
      formulaOptions: q4Formula.options,
      formulaAnswerIndex: q4Formula.answerIndex,
      options: q4Ans.options,
      answerIndex: q4Ans.answerIndex,
      formulaSummary: `x₁ + x₂ = -(-${sumRoots})/1 = ${sumRoots}，x₁·x₂ = ${prodRoots}`,
      explanation: `方程中 a = 1，b = -${sumRoots}，c = ${prodRoots}，代入韦达定理注意 -b/a 负负得正。`,
    });
  } else {
    const baseHeight = pickInt(2, 5);
    const baseShadow = pickInt(3, 6);
    const factor = pickInt(4, 9);
    const towerShadow = baseShadow * factor;
    const towerHeight = baseHeight * factor;
    const q4Formula = shuffleWithAnswer('相似三角形对应边成比例：塔高 / 塔影 = 标杆高 / 标杆影', [
      '塔高 = 塔影 + 标杆高 - 标杆影',
      '塔高 = 标杆高 × 标杆影',
      '塔高 = 塔影 ÷ 标杆高',
    ]);
    const q4Ans = shuffleWithAnswer(`${towerHeight} m`, [
      `${towerHeight + baseHeight} m`,
      `${towerShadow + baseHeight - baseShadow} m`,
      `${Math.max(4, towerHeight - factor)} m`,
    ]);
    questions.push({
      id: `m-sim-${runId}`,
      subject: 'math',
      chapter: '比例与相似 · 雷达塔测高',
      tacticalTag: '相似测距',
      prompt: `同一时刻阳光下，高 ${baseHeight} m 的战术标杆影长 ${baseShadow} m，旁边雷达塔的影长为 ${towerShadow} m，求雷达塔实际高度。`,
      formulaPrompt: '第一步（原理锁定）：同一时刻利用影子测高依据什么几何性质？',
      formulaOptions: q4Formula.options,
      formulaAnswerIndex: q4Formula.answerIndex,
      options: q4Ans.options,
      answerIndex: q4Ans.answerIndex,
      formulaSummary: `H / ${towerShadow} = ${baseHeight} / ${baseShadow} → H = ${towerHeight} m`,
      explanation: `太阳光线平行，构成相似直角三角形，影长放大了 ${factor} 倍，故塔高为 ${baseHeight} × ${factor} = ${towerHeight} m。`,
    });
  }

  // Q5: Probability
  const totalBoxes = pickInt(2, 4) * 5; // 10, 15, 20
  const goodBoxes = pickInt(2, Math.min(7, totalBoxes - 2));
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  const g = gcd(goodBoxes, totalBoxes);
  const simNum = goodBoxes / g;
  const simDen = totalBoxes / g;
  const q5Formula = shuffleWithAnswer('古典概型：P = 目标补给数 ÷ 补给箱总数', [
    'P = 补给箱总数 ÷ 目标补给数',
    'P = (总数 - 目标数) ÷ 总数',
    'P = 目标数 × 总数',
  ]);
  const wrongDen = totalBoxes - goodBoxes;
  const g2 = gcd(wrongDen, totalBoxes);
  const q5Ans = shuffleWithAnswer(`${simNum}/${simDen}`, [
    `${wrongDen / g2}/${totalBoxes / g2}`,
    `1/${goodBoxes}`,
    `${Math.min(simDen - 1, simNum + 1)}/${simDen}`,
  ]);
  questions.push({
    id: `m-prob-${runId}`,
    subject: 'math',
    chapter: '概率统计 · 空投补给解码',
    tacticalTag: '概率分析',
    prompt: `战区共有 ${totalBoxes} 个外观相同的空投补给箱，其中 ${goodBoxes} 个装有高级载具芯片。随机开启 1 个，恰好拿到芯片的概率（最简分数）是？`,
    formulaPrompt: '第一步（原理锁定）：等可能事件的概率计算公式是什么？',
    formulaOptions: q5Formula.options,
    formulaAnswerIndex: q5Formula.answerIndex,
    options: q5Ans.options,
    answerIndex: q5Ans.answerIndex,
    formulaSummary: `P = ${goodBoxes}/${totalBoxes} = ${simNum}/${simDen}`,
    explanation: `分子分母同除以最大公约数 ${g}，化为最简分数 ${simNum}/${simDen}。`,
  });

  return questions;
}

function buildPhysicsRun(gradeBand: '7' | '8' | '9'): StemDynamicQuestion[] {
  const runId = Date.now().toString(36);
  const questions: StemDynamicQuestion[] = [];

  // Q1: Kinematics unit conversion + distance
  const vMs = pickInt(10, 30); // m/s
  const vKmh = Math.round(vMs * 3.6);
  const tSec = pickInt(4, 12);
  const distM = vMs * tSec;
  const q1Formula = shuffleWithAnswer('先换算 1 m/s = 3.6 km/h，再用 s = v × t', [
    '直接用 km/h 乘以秒数 t 即可得米',
    '先乘以 3.6 换算成 m/s，再除以 t',
    '用速度除以时间 v ÷ t 求路程',
  ]);
  const q1Ans = shuffleWithAnswer(`${distM} m`, [
    `${vKmh * tSec} m`,
    `${distM + vMs * 2} m`,
    `${Math.max(10, distM - vMs)} m`,
  ]);
  questions.push({
    id: `p-kin-${runId}`,
    subject: 'physics',
    chapter: '机械运动 · 载具速度换算',
    tacticalTag: '运动学',
    prompt: `装甲突击车以 ${vKmh} km/h 的速度在平直公路上匀速行驶，经过 ${tSec} s 行驶的路程是多少米？`,
    formulaPrompt: '第一步（原理锁定）：已知速度（km/h）与时间（s）求路程（m），正确步骤是？',
    formulaOptions: q1Formula.options,
    formulaAnswerIndex: q1Formula.answerIndex,
    options: q1Ans.options,
    answerIndex: q1Ans.answerIndex,
    formulaSummary: `v = ${vKmh} ÷ 3.6 = ${vMs} m/s，s = ${vMs} × ${tSec} = ${distM} m`,
    explanation: `单位必须统一：${vKmh} km/h = ${vMs} m/s，再乘以 ${tSec} s 得 ${distM} m。`,
  });

  // Q2: Pressure p = F / S
  const massKg = pickInt(4, 12) * 1000; // 4000-12000 kg
  const forceN = massKg * 10; // g = 10 N/kg
  const areaM2 = pickInt(2, 5); // m^2
  const pressurePa = Math.round(forceN / areaM2);
  const pressureKpa = pressurePa / 1000;
  const q2Formula = shuffleWithAnswer('重力 G = mg，接地压强 p = F / S', [
    '压强 p = F × S',
    '压强 p = m / S（不用乘 g）',
    '压强 p = S / F',
  ]);
  const q2Ans = shuffleWithAnswer(`${pressureKpa} kPa`, [
    `${pressureKpa / 10} kPa`,
    `${(forceN * areaM2) / 1000} kPa`,
    `${pressureKpa * 2} kPa`,
  ]);
  questions.push({
    id: `p-press-${runId}`,
    subject: 'physics',
    chapter: '压强 · 坦克履带接地分析',
    tacticalTag: '力学压强',
    prompt: `一台质量为 ${massKg} kg 的极地装甲车静止在雪地冰面，履带总接地面积为 ${areaM2} m²（取 g = 10 N/kg），它对冰面的压强是多少 kPa？`,
    formulaPrompt: '第一步（原理锁定）：计算水平地面压强需要哪组物理公式？',
    formulaOptions: q2Formula.options,
    formulaAnswerIndex: q2Formula.answerIndex,
    options: q2Ans.options,
    answerIndex: q2Ans.answerIndex,
    formulaSummary: `F = G = ${forceN} N，p = ${forceN} ÷ ${areaM2} = ${pressurePa} Pa = ${pressureKpa} kPa`,
    explanation: `先求压力 F = mg = ${massKg} × 10 = ${forceN} N，再除以总面积 ${areaM2} m² 得 ${pressureKpa} kPa。`,
  });

  // Q3: Ohm's law series circuit
  const r1 = pickInt(2, 8);
  const r2 = pickInt(2, 8);
  const currentA = pickInt(1, 4);
  const rTotal = r1 + r2;
  const voltageV = currentA * rTotal;
  const u1 = currentA * r1;
  const q3Formula = shuffleWithAnswer('串联总电阻 R总 = R₁ + R₂，欧姆定律 I = U / R总', [
    '串联总电阻 R总 = R₁ × R₂',
    '串联电路各处电流不相等，电压处处相等',
    '欧姆定律 I = U × R总',
  ]);
  const q3Ans = shuffleWithAnswer(`电流 ${currentA} A，R₁ 两端电压 ${u1} V`, [
    `电流 ${currentA * 2} A，R₁ 两端电压 ${u1} V`,
    `电流 ${currentA} A，R₁ 两端电压 ${voltageV} V`,
    `电流 ${Math.max(1, currentA - 1)} A，R₁ 两端电压 ${currentA * r2} V`,
  ]);
  questions.push({
    id: `p-ohm-${runId}`,
    subject: 'physics',
    chapter: '欧姆定律 · 雷达供电串联电路',
    tacticalTag: '电学电路',
    prompt: `电源电压 U = ${voltageV} V，将电阻 R₁ = ${r1} Ω 与 R₂ = ${r2} Ω 串联接入电路。求电路电流 I 与电阻 R₁ 两端的分压 U₁。`,
    formulaPrompt: '第一步（原理锁定）：求解串联电路电流与分压遵循哪条规律？',
    formulaOptions: q3Formula.options,
    formulaAnswerIndex: q3Formula.answerIndex,
    options: q3Ans.options,
    answerIndex: q3Ans.answerIndex,
    formulaSummary: `R总 = ${r1} + ${r2} = ${rTotal} Ω → I = ${voltageV}/${rTotal} = ${currentA} A → U₁ = ${currentA}×${r1} = ${u1} V`,
    explanation: `串联总电阻直接相加得 ${rTotal} Ω，电流处处相等为 ${currentA} A，因此 U₁ = IR₁ = ${u1} V。`,
  });

  // Q4: Work & Power P = F * v
  const tractionN = pickInt(12, 35) * 100; // 1200-3500 N
  const speedMs = pickInt(10, 25);
  const powerKw = (tractionN * speedMs) / 1000;
  const q4Formula = shuffleWithAnswer('匀速行驶功率公式：P = W / t = F · v', [
    '功率公式：P = F / v',
    '功率公式：P = F + v',
    '功率公式：P = ½ · F · v²',
  ]);
  const q4Ans = shuffleWithAnswer(`${powerKw} kW`, [
    `${powerKw * 10} kW`,
    `${Math.round((tractionN / speedMs) * 10) / 10} kW`,
    `${powerKw + 5} kW`,
  ]);
  questions.push({
    id: `p-power-${runId}`,
    subject: 'physics',
    chapter: '功与功率 · 载具引擎输出',
    tacticalTag: '能量功率',
    prompt: `雪地摩托以 ${speedMs} m/s 的速度在冰原匀速推进，发动机牵引力恒为 ${tractionN} N，此时发动机的输出功率是多少 kW？`,
    formulaPrompt: '第一步（原理锁定）：已知恒定牵引力 F 与匀速速度 v，求功率 P 用哪个公式？',
    formulaOptions: q4Formula.options,
    formulaAnswerIndex: q4Formula.answerIndex,
    options: q4Ans.options,
    answerIndex: q4Ans.answerIndex,
    formulaSummary: `P = F · v = ${tractionN} × ${speedMs} = ${tractionN * speedMs} W = ${powerKw} kW`,
    explanation: `P = Fv 算出单位是瓦特（W），除以 1000 换算为千瓦（kW），即 ${powerKw} kW。`,
  });

  // Q5: Electric Power (Grade 9) or Buoyancy (Grade 7/8)
  if (gradeBand === '9') {
    const iAmp = pickInt(2, 5);
    const rOhm = pickInt(3, 10);
    const pWatt = iAmp * iAmp * rOhm;
    const tSecHeat = pickInt(5, 15);
    const qJoule = pWatt * tSecHeat;
    const q5Formula = shuffleWithAnswer('纯电阻电功率 P = I²R，产热 Q = I²Rt', [
      '电功率 P = I · R（漏平方）',
      '产热 Q = I · R / t',
      '电功率 P = R / I²',
    ]);
    const q5Ans = shuffleWithAnswer(`功率 ${pWatt} W，产热 ${qJoule} J`, [
      `功率 ${iAmp * rOhm} W，产热 ${iAmp * rOhm * tSecHeat} J`,
      `功率 ${pWatt} W，产热 ${Math.round(pWatt / tSecHeat)} J`,
      `功率 ${pWatt + rOhm} W，产热 ${qJoule + 100} J`,
    ]);
    questions.push({
      id: `p-joule-${runId}`,
      subject: 'physics',
      chapter: '电功率与焦耳定律 · 电磁模块散热',
      tacticalTag: '焦耳热',
      prompt: `某纯电阻电热防雾模块阻值 R = ${rOhm} Ω，通过电流 I = ${iAmp} A，连续通电 ${tSecHeat} s。求它的电功率 P 与产生的热量 Q。`,
      formulaPrompt: '第一步（原理锁定）：已知电流 I 与电阻 R，求纯电阻功率与热量公式是？',
      formulaOptions: q5Formula.options,
      formulaAnswerIndex: q5Formula.answerIndex,
      options: q5Ans.options,
      answerIndex: q5Ans.answerIndex,
      formulaSummary: `P = ${iAmp}² × ${rOhm} = ${pWatt} W；Q = ${pWatt} × ${tSecHeat} = ${qJoule} J`,
      explanation: `注意电流要平方：I² = ${iAmp * iAmp}，故 P = ${pWatt} W，通电 ${tSecHeat} s 产热 ${qJoule} J。`,
    });
  } else {
    const vDispLiters = pickInt(2, 9) * 10; // 20-90 L => 0.02-0.09 m^3
    const fBuoy = vDispLiters * 10; // rho=1000, g=10 => 1000*10*(L/1000) = 10*L N
    const q5Formula = shuffleWithAnswer('阿基米德原理：F浮 = ρ水 · g · V排', [
      '浮力只取决于物体密度，与排开液体体积无关',
      'F浮 = ρ水 ÷ V排',
      'F浮 = V排 × g（漏乘水的密度）',
    ]);
    const q5Ans = shuffleWithAnswer(`${fBuoy} N`, [
      `${fBuoy * 10} N`,
      `${fBuoy / 10} N`,
      `${fBuoy + 50} N`,
    ]);
    questions.push({
      id: `p-buoy-${runId}`,
      subject: 'physics',
      chapter: '浮力 · 武装快艇排水量',
      tacticalTag: '流体浮力',
      prompt: `一艘侦察浮标浸入淡水中，排开水的体积为 ${vDispLiters} L（即 ${vDispLiters / 1000} m³，ρ水 = 1000 kg/m³，g = 10 N/kg）。它受到的浮力是多少？`,
      formulaPrompt: '第一步（原理锁定）：求浸在液体中的物体所受浮力应使用哪条定律？',
      formulaOptions: q5Formula.options,
      formulaAnswerIndex: q5Formula.answerIndex,
      options: q5Ans.options,
      answerIndex: q5Ans.answerIndex,
      formulaSummary: `F浮 = 1000 × 10 × ${vDispLiters / 1000} = ${fBuoy} N`,
      explanation: `1 L 水重约 10 N，排开 ${vDispLiters} L 淡水所受浮力恰好为 ${fBuoy} N。`,
    });
  }

  return questions;
}

export function generateStemChallengeRun(
  subject: StemSubject,
  gradeBand: '7' | '8' | '9' = '8'
): StemDynamicQuestion[] {
  return subject === 'math' ? buildMathRun(gradeBand) : buildPhysicsRun(gradeBand);
}
