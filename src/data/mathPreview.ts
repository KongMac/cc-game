import type { MathQuestion } from '../types/game';

/**
 * Preview Module for 人教版八年级上册数学 (PEP Grade 8 Vol. 1 Math):
 * Covers all 5 core chapters so the architecture proves seamless expansion to Math next!
 * Ch11 三角形 | Ch12 全等三角形 | Ch13 轴对称 | Ch14 整式乘法与因式分解 | Ch15 分式
 */
export const MATH_PREVIEW_QUESTIONS: MathQuestion[] = [
  {
    id: 'm-1',
    chapter: '第11章 · 三角形三边关系',
    prompt: '以下列各组线段长为边，能组成三角形的是（  ）',
    options: ['2, 3, 6', '3, 4, 7', '4, 5, 8', '1, 2, 4'],
    answerIndex: 2,
    formula: '三角形任意两边之和 > 第三边（速判法：较短两边之和 > 最长边）',
    explanation: '4 + 5 = 9 > 8，满足三角形三边关系；其余三组均 ≤ 最长边，不能组成三角形。',
  },
  {
    id: 'm-2',
    chapter: '第11章 · 多边形内角和',
    prompt: '一个正六边形（6条边）的内角和等于多少度？',
    options: ['360°', '540°', '720°', '900°'],
    answerIndex: 2,
    formula: 'n 边形内角和公式：(n - 2) × 180°',
    explanation: '代入 n = 6：(6 - 2) × 180° = 4 × 180° = 720°。',
  },
  {
    id: 'm-3',
    chapter: '第12章 · 全等三角形判定',
    prompt: '下列哪一组条件「不能」判定两个普通三角形全等？',
    options: ['SSS（三边对应相等）', 'SAS（两边及其夹角相等）', 'ASA（两角及其夹边相等）', 'SSA（两边及其中一边的对角相等）'],
    answerIndex: 3,
    formula: '全等判定五大铁律：SSS / SAS / ASA / AAS / HL（直角）——严禁 SSA 与 AAA！',
    explanation: 'SSA（边边角）在普通三角形中无法唯一确定三角形形状，是八上最经典陷阱！',
  },
  {
    id: 'm-4',
    chapter: '第12章 · 角平分线性质',
    prompt: '点 P 在 ∠AOB 的平分线上，点 P 到 OA 的距离是 5 cm，则点 P 到 OB 的距离为（  ）',
    options: ['2.5 cm', '5 cm', '10 cm', '无法确定'],
    answerIndex: 1,
    formula: '角平分线上的点到角两边的距离相等！',
    explanation: '由角平分线核心性质直接秒杀：距离相等，为 5 cm。',
  },
  {
    id: 'm-5',
    chapter: '第13章 · 轴对称坐标变换',
    prompt: '在平面直角坐标系中，点 A(3, -2) 关于 x 轴对称的点的坐标是（  ）',
    options: ['(-3, -2)', '(3, 2)', '(-3, 2)', '(-2, 3)'],
    answerIndex: 1,
    formula: '口诀：关于谁对称，谁不变，另一个变号！（关于 x 轴：x 不变，y 变号）',
    explanation: '关于 x 轴对称，横坐标 3 不变，纵坐标 -2 变为 +2，即 (3, 2)。',
  },
  {
    id: 'm-6',
    chapter: '第13章 · 等腰三角形',
    prompt: '已知一个等腰三角形的顶角是 80°，则它的一个底角是多少度？',
    options: ['80°', '50°', '40°', '100°'],
    answerIndex: 1,
    formula: '等边对等角 + 内角和 180° → 底角 = (180° - 顶角) ÷ 2',
    explanation: '(180° - 80°) ÷ 2 = 50°。（注意若题目没说80°是顶角还是底角，则要分类讨论！）',
  },
  {
    id: 'm-7',
    chapter: '第14章 · 幂的运算',
    prompt: '计算 (a²)³ · a⁴ 的结果是（  ）',
    options: ['a⁹', 'a¹⁰', 'a²⁴', 'a¹²'],
    answerIndex: 1,
    formula: '幂的乘方指数相乘：(aᵐ)ⁿ = aᵐⁿ；同底数幂相乘指数相加：aᵐ · aⁿ = aᵐ⁺ⁿ',
    explanation: '(a²)³ = a⁶，再乘 a⁴ 得 a⁶⁺⁴ = a¹⁰。',
  },
  {
    id: 'm-8',
    chapter: '第14章 · 平方差公式',
    prompt: '运用平方差公式计算 (2x + 3)(2x - 3) 的结果是（  ）',
    options: ['2x² - 9', '4x² - 9', '4x² - 6', '4x² + 9'],
    answerIndex: 1,
    formula: '(a + b)(a - b) = a² - b²（注意把 2x 整体平方！）',
    explanation: '(2x)² - 3² = 4x² - 9，千万别漏把系数 2 平方！',
  },
  {
    id: 'm-9',
    chapter: '第14章 · 因式分解',
    prompt: '将多项式 x² - 6x + 9 因式分解，结果是（  ）',
    options: ['(x - 3)²', '(x + 3)²', '(x - 3)(x + 3)', '(x - 9)(x + 1)'],
    answerIndex: 0,
    formula: '完全平方公式：a² - 2ab + b² = (a - b)²',
    explanation: 'x² - 2·x·3 + 3² = (x - 3)²。',
  },
  {
    id: 'm-10',
    chapter: '第15章 · 分式有意义条件',
    prompt: '要使分式 (x + 2) / (x - 3) 有意义，x 必须满足的条件是（  ）',
    options: ['x ≠ -2', 'x ≠ 3', 'x = 3', 'x ≠ 0'],
    answerIndex: 1,
    formula: '分式有意义 ⇔ 分母 ≠ 0（跟分子无关！）',
    explanation: '令分母 x - 3 ≠ 0，解得 x ≠ 3。',
  },
];
