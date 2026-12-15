import type { AiSettings, WritingMission } from '../types/game';

export interface WritingEvaluationResult {
  score: number; // 0-15 Beijing Exam Band Score
  bandLabel: string;
  wordCount: number;
  keywordsHit: string[];
  keywordsMissing: string[];
  connectorsHit: string[];
  grammarWarnings: { issue: string; fix: string }[];
  upgradeHints: { basic: string; upgraded: string; zh: string }[];
  praise: string;
  aiCritique?: string;
}

const CONNECTORS = [
  'first',
  'first of all',
  'to begin with',
  'second',
  'secondly',
  'next',
  'then',
  'besides',
  'moreover',
  'what’s more',
  "what's more",
  'in addition',
  'however',
  'although',
  'because',
  'therefore',
  'for this reason',
  'finally',
  'in a word',
  'in short',
  'in my opinion',
  'on one hand',
  'on the other hand',
];

const CHINGLISH_CHECKS: { regex: RegExp; issue: string; fix: string }[] = [
  {
    regex: /\b(although|though)\b[^.!?]*\bbut\b/i,
    issue: '检测到「although / though ... but」连用！',
    fix: '英语中 although 和 but 只能留一个，删除 but 即可秒变标准句。',
  },
  {
    regex: /\bbecause\b[^.!?]*\bso\b/i,
    issue: '检测到「because ... so」连用！',
    fix: '英语铁律：because 和 so 不能同时出现，保留其中一个即可。',
  },
  {
    regex: /\bi\s+very\s+like\b/i,
    issue: '检测到中式英语「I very like」！',
    fix: 'very 不能直接修饰动词 like，应改为 “I like ... very much / really like”。',
  },
  {
    regex: /\bmore\s+(better|faster|bigger|taller|older|younger|smaller|easier|harder)\b/i,
    issue: '检测到双重比较级（如 more better / more faster）！',
    fix: '比较级不能叠加 more，加强语气请改为 “much better / a lot faster”。',
  },
  {
    regex: /\b(he|she|it)\s+don['’]t\b/i,
    issue: '检测到三单否定错误「he/she/it don’t」！',
    fix: '第三人称单数否定必须用 doesn’t + 动词原形。',
  },
  {
    regex: /\bif\b[^,!.?]*\bwill\b/i,
    issue: '检测到 if 条件从句中误用了 will！',
    fix: '记住 Unit 8 铁律“主将从现”：if 引导的条件从句用一般现在时，主句才用 will！',
  },
  {
    regex: /\b(can|could|will|should|must)\s+to\s+[a-z]+\b/i,
    issue: '检测到情态动词后误加了 to（如 can to do / will to go）！',
    fix: '情态动词 can/could/will/should/must 后直接接动词原形，去掉 to！',
  },
  {
    regex: /\bthere\s+(is|are|will\s+be)\s+[^.!?]*\bhave\b/i,
    issue: '疑似「There be」与「have」混用！',
    fix: '表示“某地有某物”只用 There is/are/will be，不要再加 have。',
  },
  {
    regex: /\b(i|we|you|they)\s+is\b/i,
    issue: '主谓一致错误：I/we/you/they 不能配 is！',
    fix: 'I 配 am，we/you/they 配 are。',
  },
  {
    regex: /\s+i\s+/g,
    issue: '第一人称代词「I」未大写！',
    fix: '无论在句中任何位置，英文单字母“我”永远要大写为 I。',
  },
];

/** Instant offline writing rubric evaluator tailored for Beijing Grade 8 15-point writing */
export function evaluateEssayLocally(
  text: string,
  mission: WritingMission
): WritingEvaluationResult {
  const cleaned = text.trim();
  const words = cleaned.match(/[A-Za-z0-9'’-]+/g) || [];
  const wordCount = words.length;
  const lower = cleaned.toLowerCase();

  const keywordsHit = mission.targetKeywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const keywordsMissing = mission.targetKeywords.filter((kw) => !lower.includes(kw.toLowerCase()));

  const connectorsHit = CONNECTORS.filter((c) => lower.includes(c));
  const uniqueConnectors = Array.from(new Set(connectorsHit));

  const grammarWarnings: { issue: string; fix: string }[] = [];
  for (const check of CHINGLISH_CHECKS) {
    if (check.regex.test(cleaned)) {
      grammarWarnings.push({ issue: check.issue, fix: check.fix });
    }
  }

  // Check sentence count & punctuation
  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (wordCount >= 30 && sentences.length < 3) {
    grammarWarnings.push({
      issue: '断句偏少（疑似“一逗到底”或缺少句号）！',
      fix: '英文每个完整主谓句结尾必须用句号(.)/问号(?)/感叹号(!)切分，建议写 5–7 个清晰句子。',
    });
  }
  if (cleaned.length > 0 && cleaned[0] !== cleaned[0].toUpperCase()) {
    grammarWarnings.push({
      issue: '首字母未大写！',
      fix: '每个英文句子的第一个字母必须大写。',
    });
  }

  // Score calculation (out of 15)
  let score = 0;
  // 1. Word count (0-4.5)
  const countRatio = Math.min(1, wordCount / mission.minWords);
  score += countRatio * 4.5;

  // 2. Unit Target Vocabulary (0-4)
  const kwRatio = Math.min(1, keywordsHit.length / Math.max(4, mission.targetKeywords.length * 0.6));
  score += kwRatio * 4.0;

  // 3. Connectors & Structure (0-3.5)
  const connScore = Math.min(3.5, uniqueConnectors.length * 1.15);
  score += connScore;

  // 4. Grammar Accuracy & Paragraphs (0-3)
  const paragraphBonus = cleaned.includes('\n') ? 0.6 : 0;
  const grammarBase = Math.max(0, 2.4 - grammarWarnings.length * 0.75);
  score += Math.min(3, grammarBase + paragraphBonus);

  if (wordCount < 15) score = Math.min(score, 3);
  const finalScore = Math.max(1, Math.min(15, Math.round(score)));

  let bandLabel = 'C 级 · 信号偏短（继续补充词块）';
  let praise = '已经成功接通电台！点几个上方绿色战术词块补全战报，评级和奖励马上飙升！';
  if (finalScore >= 13) {
    bandLabel = 'S 级 · 王牌绝密战报 (13–15)';
    praise = '顶级特工水准！逻辑紧凑、词块老道、句式流畅，直接触发皇家金箔徽章与满额钻石空投！';
  } else if (finalScore >= 10) {
    bandLabel = 'A 级 · 精锐前线战报 (10–12)';
    praise = '非常稳健！核心信息清晰到位，再微调下方提示点并换 1–2 个高阶词即可冲上 S 级！';
  } else if (finalScore >= 7) {
    bandLabel = 'B 级 · 骨架已成型 (7–9)';
    praise = '主线意思已经打通！补充几个连接词（First / Besides / However）和目标词，立刻冲破 A 级拿重奖！';
  }

  const upgradeHints = mission.intlUpgrades.filter((u) => {
    const basicToken = u.basic.toLowerCase().split(' ')[0];
    return lower.includes(basicToken) || true;
  });

  return {
    score: finalScore,
    bandLabel,
    wordCount,
    keywordsHit,
    keywordsMissing,
    connectorsHit: uniqueConnectors,
    grammarWarnings,
    upgradeHints,
    praise,
  };
}

/** Optional OpenAI-compatible AI Deep Critique (configured in Parent Dashboard) */
export async function requestAiEssayCritique(
  text: string,
  mission: WritingMission,
  ai: AiSettings
): Promise<string> {
  if (!ai.enabled || !ai.apiKey.trim()) {
    throw new Error('未开启或未配置 AI API Key');
  }
  const url = ai.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ai.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: ai.model || 'deepseek-chat',
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            '你是一位北京资深初二英语特级教师兼国际高中入学考辅导教练。请用鼓励、精炼、结构化的中文对学生作文进行批改：1) 给出15分制得分与简评；2) 逐条指出语法/拼写错误及修改后句子；3) 给出2个国际高中进阶升级表达；4) 输出一段基于学生原意的满分润色版。',
        },
        {
          role: 'user',
          content: `题目：${mission.title}\n要求：${mission.examPromptZh}\n\n学生作文：\n${text}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI 接口返回错误 (${res.status}): ${errText.slice(0, 140)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || 'AI 返回内容为空。';
}
