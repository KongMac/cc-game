import type { AiSettings, WritingMission } from '../types/game';

export interface WritingSentenceIssue {
  sentenceIndex: number;
  sentence: string;
  badSnippet: string;
  suggestedFix: string;
  rule: string;
}

export interface WritingEvaluationResult {
  score: number; // 0-15 Beijing Exam Band Score
  bandLabel: string;
  wordCount: number;
  keywordsHit: string[];
  keywordsMissing: string[];
  connectorsHit: string[];
  grammarWarnings: { issue: string; fix: string }[];
  sentenceIssues: WritingSentenceIssue[];
  spamDetected: boolean;
  spamReason?: string;
  validClauseRatio: number;
  upgradeHints: { basic: string; upgraded: string; zh: string }[];
  praise: string;
  aiCritique?: string;
}

export type WritingEvalReport = WritingEvaluationResult;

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
  'last but not least',
];

interface GrammarDiagnosticRule {
  id: string;
  regex: RegExp;
  rule: string;
  issue: string;
  fix: string;
  suggestedFix: (matched: string) => string;
}

/**
 * 28 authentic Grade 7-9 Beijing middle-school grammar & Chinglish diagnostic rules
 * evaluated per sentence for exact localization (`sentenceIssues`).
 */
export const GRAMMAR_DIAGNOSTIC_RULES: GrammarDiagnosticRule[] = [
  {
    id: 'although-but',
    regex: /\b(although|though)\b[^.!?]*\bbut\b/i,
    rule: '连词互斥：although/though 与 but 不可连用',
    issue: '检测到「although / though ... but」连用！',
    fix: '英语中 although 和 but 只能留一个，删除 but 即可秒变标准句。',
    suggestedFix: (m) => m.replace(/\bbut\b\s*/i, ''),
  },
  {
    id: 'because-so',
    regex: /\bbecause\b[^.!?]*\bso\b/i,
    rule: '连词互斥：because 与 so 不可连用',
    issue: '检测到「because ... so」连用！',
    fix: '英语铁律：because 和 so 不能同时出现，保留其中一个即可。',
    suggestedFix: (m) => m.replace(/\bso\b\s*/i, ''),
  },
  {
    id: 'very-like-verb',
    regex: /\b(i|we|you|they|he|she)\s+very\s+(like|love|enjoy|want|miss|hate|need)\b/i,
    rule: '副词误用：very 不能直接修饰动词',
    issue: '检测到中式英语「very + 动词」（如 I very like）！',
    fix: 'very 不能直接修饰动词，请改为 “really like / like ... very much”。',
    suggestedFix: (m) => m.replace(/\bvery\b/i, 'really'),
  },
  {
    id: 'double-comparative',
    regex: /\bmore\s+(better|worse|faster|bigger|taller|older|younger|smaller|easier|harder|hotter|happier|quieter|braver|stronger|closer|cleaner|greener|warmer|funnier)\b/i,
    rule: '比较级误用：严禁 more + -er 双重比较级',
    issue: '检测到双重比较级（如 more better / more faster）！',
    fix: '比较级前不能加 more，加强语气请改为 “much + 比较级”（如 much faster）。',
    suggestedFix: (m) => m.replace(/^more\b/i, 'much'),
  },
  {
    id: 'double-superlative',
    regex: /\bmost\s+(best|worst|fastest|biggest|tallest|oldest|youngest|smallest|easiest|hardest|hottest|happiest|warmest|cleanest)\b/i,
    rule: '最高级误用：严禁 most + -est 双重最高级',
    issue: '检测到双重最高级（如 most best / most fastest）！',
    fix: '已有 -est 或 best/worst 最高级形式时，去掉前面的 most。',
    suggestedFix: (m) => m.replace(/^most\s+/i, ''),
  },
  {
    id: 'third-sg-dont',
    regex: /\b(he|she|it)\s+don['’]t\b/i,
    rule: '一般现在时三单否定：he/she/it 配 doesn’t',
    issue: '检测到三单否定错误「he/she/it don’t」！',
    fix: '第三人称单数否定必须用 doesn’t + 动词原形。',
    suggestedFix: (m) => m.replace(/don['’]t/i, "doesn't"),
  },
  {
    id: 'doesnt-non-base',
    regex: /\b(doesn['’]t|does\s+not)\s+(goes|has|likes|wants|needs|makes|takes|plays|works|looks|comes|says|gives|knows|gets|sees|lives|studies|visits|helps|reads|writes|eats|runs|speaks|went|had|liked|wanted|made|took|played|visited|saw|bought|ate)\b/i,
    rule: '助动词还原：doesn’t 后必须接动词原形',
    issue: '检测到 doesn’t 后未还原动词原形！',
    fix: '助动词 doesn’t 已经承担了三单变化，后面实义动词必须立刻还原为原形。',
    suggestedFix: () => "doesn't + 动词原形",
  },
  {
    id: 'didnt-past-verb',
    regex: /\b(didn['’]t|did\s+not)\s+(went|saw|bought|took|ate|had|made|came|gave|found|felt|got|knew|told|left|met|ran|wrote|readed|visited|played|watched|liked|wanted|cleaned|worked|studied|helped|decided|tried|stayed|finished|enjoyed|climbed|tasted)\b/i,
    rule: '助动词还原：didn’t 后必须接动词原形',
    issue: '检测到 didn’t 后仍误用动词过去式！',
    fix: '助动词 didn’t 已标明过去时，后面的动词必须回归原形（如 didn’t go / didn’t visit）。',
    suggestedFix: () => "didn't + 动词原形",
  },
  {
    id: 'did-question-past',
    regex: /\bdid\s+(you|he|she|they|we|i)\s+(went|saw|bought|took|ate|had|made|came|gave|found|felt|visited|played|liked|wanted|cleaned|worked|studied|helped|climbed|tasted)\b/i,
    rule: '过去时疑问句：Did + 主语 + 动词原形',
    issue: '检测到 Did 疑问句中动词未还原为原形！',
    fix: 'Did 引导一般过去时疑问句，主语后的实义动词必须用原形（如 Did you go / visit）。',
    suggestedFix: () => 'Did + 主语 + 动词原形',
  },
  {
    id: 'if-clause-will',
    regex: /\bif\b[^,!.?]*\bwill\b/i,
    rule: '条件状语从句铁律：if 主将从现',
    issue: '检测到 if 条件从句中误用了 will！',
    fix: 'if 引导的条件从句必须用一般现在时表将来，主句才用 will！',
    suggestedFix: (m) => m.replace(/\bwill\s+/i, ''),
  },
  {
    id: 'modal-to-verb',
    regex: /\b(can|could|will|would|should|must|may|might)\s+to\s+[a-z]+\b/i,
    rule: '情态动词铁律：后接动词原形，绝不加 to',
    issue: '检测到情态动词后误加了 to（如 can to do / will to go）！',
    fix: '情态动词 can/could/will/should/must 后直接接动词原形，去掉 to！',
    suggestedFix: (m) => m.replace(/\s+to\s+/i, ' '),
  },
  {
    id: 'modal-inflected-verb',
    regex: /\b(can|could|will|would|should|must|may|might)\s+(goes|likes|makes|takes|plays|works|studies|visits|went|saw|bought|took|made|did|had|is|are|was|were|going|doing|playing|studying|working)\b/i,
    rule: '情态动词铁律：后必须接动词原形',
    issue: '检测到情态动词后误接了三单/过去式/进行时动词！',
    fix: '情态动词（can/will/should/must 等）后永远只接动词原形（如 will be / can go / should study）。',
    suggestedFix: () => '情态动词 + 动词原形',
  },
  {
    id: 'there-be-have',
    regex: /\bthere\s+(?:is|are|was|were|will\s+be)\s+[^.!?]*\bhave\b|\bthere\s+(?:will\s+have|has|have)\b/i,
    rule: 'There be 句型铁律：不可与 have 混用',
    issue: '检测到「There be」与「have」混用（如 There will have / There have）！',
    fix: '表示“某地有某物”只能用 There is / are / was / were / will be，切忌用 have。',
    suggestedFix: (m) => m.replace(/\bwill\s+have\b/i, 'will be').replace(/\b(has|have)\b/i, 'is/are'),
  },
  {
    id: 'be-mismatch-present',
    regex: /\b(i|we|you|they)\s+is\b|\b(he|she|it)\s+are\b|\bi\s+are\b/i,
    rule: '主谓一致：一般现在时 be 动词搭配',
    issue: '主谓一致错误：人称代词与 is/are 搭配不当！',
    fix: 'I 配 am，he/she/it 配 is，we/you/they 配 are。',
    suggestedFix: (m) =>
      m
        .replace(/\bi\s+(is|are)\b/i, 'I am')
        .replace(/\b(we|you|they)\s+is\b/i, '$1 are')
        .replace(/\b(he|she|it)\s+are\b/i, '$1 is'),
  },
  {
    id: 'be-mismatch-past',
    regex: /\b(we|you|they)\s+was\b|\b(he|she|it)\s+were\b/i,
    rule: '主谓一致：一般过去时 was/were 搭配',
    issue: '过去时 be 动词主谓不一致（如 they was / he were）！',
    fix: 'he/she/it 配 was，we/you/they 配 were。',
    suggestedFix: (m) =>
      m.replace(/\b(we|you|they)\s+was\b/i, '$1 were').replace(/\b(he|she|it)\s+were\b/i, '$1 was'),
  },
  {
    id: 'lowercase-i',
    regex: /(?:^|\s)i(?:\s|$|[,.!?])/,
    rule: '英文书写规范：第一人称 I 永远大写',
    issue: '第一人称代词「I」未大写！',
    fix: '无论在句首还是句中，英文单字母“我”永远要大写为 I。',
    suggestedFix: () => 'I',
  },
  {
    id: 'spend-to-do',
    regex: /\b(spend|spends|spent)\s+[^.!?]{1,36}\s+to\s+[a-z]+\b/i,
    rule: '固定搭配：spend time/money (in) doing sth.',
    issue: '检测到 spend 后误接 to do！',
    fix: 'spend time/money 后必须接 V-ing（如 spend one hour practicing），不能接 to do！',
    suggestedFix: () => 'spend ... doing sth.',
  },
  {
    id: 'gerund-verb-to',
    regex: /\b(enjoy|enjoys|enjoyed|practice|practices|practiced|practise|finish|finishes|finished|mind|keep\s+on|keeps\s+on|avoid|suggest)\s+to\s+[a-z]+\b/i,
    rule: '非谓语铁律：enjoy/practice/finish/keep on + doing',
    issue: '检测到 enjoy / practice / finish / keep on 后误接 to do！',
    fix: 'enjoy / practice / finish / mind / keep on 后必须直接接 V-ing（动名词）。',
    suggestedFix: () => '改为 V-ing 形式',
  },
  {
    id: 'look-forward-to-base',
    regex: /\blooking?\s+forward\s+to\s+(hear|see|meet|visit|get|have|go|come|receive|join|work|study|talk)\b/i,
    rule: '高频陷阱：look forward to + doing / 名词',
    issue: '检测到 look forward to 后接了动词原形！',
    fix: 'look forward to 中的 to 是介词，后面动词必须加 -ing（如 looking forward to hearing）。',
    suggestedFix: (m) => `${m}ing`,
  },
  {
    id: 'article-a-before-vowel',
    regex: /\ba\s+(apple|orange|umbrella|hour|honest|interesting|exciting|important|amazing|ancient|unforgettable|outgoing|engineer|ecosystem|idea|egg|active|organized|efficient|english|ai)\b/i,
    rule: '冠词规范：元音音素开头前用 an',
    issue: '检测到元音音素开头的词前误用了 a！',
    fix: 'apple / hour / honest / ancient / unforgettable / AI engineer 等以元音音素开头，前面要用 an。',
    suggestedFix: (m) => m.replace(/^a\s+/i, 'an '),
  },
  {
    id: 'article-an-before-consonant',
    regex: /\ban\s+(university|useful|unit|book|car|friend|happy|big|good|small|new|great|simple|warm|beautiful|delicious|fantastic|wonderful|special)\b/i,
    rule: '冠词规范：辅音音素开头前用 a',
    issue: '检测到辅音音素开头的词前误用了 an！',
    fix: 'university / useful / book / great 等以辅音音素开头，前面应使用 a。',
    suggestedFix: (m) => m.replace(/^an\s+/i, 'a '),
  },
  {
    id: 'one-of-singular',
    regex: /\bone\s+of\s+the\s+(?:most\s+[a-z]+|[a-z]+est)\s+(insect|animal|student|friend|place|city|plan|skill|tip|book|helper|teacher|way|day|dish|thing|robot|problem|dream|mountain)\b/i,
    rule: '最高级高频坑：one of the + 最高级 + 复数名词',
    issue: '检测到「one of the + 最高级」后误用了单数名词！',
    fix: 'one of the + 最高级后必须接可数名词复数（如 one of the most important insects）。',
    suggestedFix: (m) => `${m}s`,
  },
  {
    id: 'indefinite-pronoun-plural',
    regex: /\b(everyone|everybody|everything|someone|somebody|something|anyone|anybody|anything|nobody|nothing)\s+(are|were|have)\b/i,
    rule: '主谓一致：复合不定代词作主语一律视为单数',
    issue: '检测到复合不定代词（everyone/everything 等）后误用复数动词！',
    fix: 'everyone / everything / nothing 等作主语永远配单数动词（is / was / has / looks）。',
    suggestedFix: (m) =>
      m.replace(/\bare\b/i, 'is').replace(/\bwere\b/i, 'was').replace(/\bhave\b/i, 'has'),
  },
  {
    id: 'prep-before-home',
    regex: /\b(go|went|come|came|get|got|arrive|arrived|return|returned)\s+to\s+(home|here|there)\b/i,
    rule: '地点副词规范：home / here / there 前不加 to',
    issue: '检测到 home / here / there 前多加了介词 to！',
    fix: 'home / here / there 是地点副词，前面不加 to（直接用 go home / arrive home / get there）。',
    suggestedFix: (m) => m.replace(/\s+to\s+/i, ' '),
  },
  {
    id: 'much-many-fewer-less',
    regex: /\b(much|less)\s+(books|friends|cars|trees|students|people|things|words|mistakes|tips|plans|apples|tomatoes|eggs|insects|flowers|robots|skills|photos)\b|\b(many|fewer)\s+(pollution|water|milk|honey|butter|homework|advice|information|news|rubbish|salt|oil|sugar|soup|juice)\b/i,
    rule: '可数与不可数限定词：many/fewer 配复数，much/less 配不可数',
    issue: '检测到 many/fewer 与 much/less 可数/不可数搭配混淆！',
    fix: '可数名词复数前用 many / fewer（如 fewer cars），不可数名词前用 much / less（如 less pollution）。',
    suggestedFix: (m) =>
      m
        .replace(/^much\b/i, 'many')
        .replace(/^less\b/i, 'fewer')
        .replace(/^many\b/i, 'much')
        .replace(/^fewer\b/i, 'less'),
  },
  {
    id: 'adj-before-indefinite',
    regex: /\b(special|interesting|boring|amazing|important|new|good|bad|wrong|different)\s+(something|anything|nothing|everything|somewhere|anywhere)\b/i,
    rule: '语序铁律：形容词修饰不定代词必须后置',
    issue: '检测到形容词放在了不定代词前面（如 special anything / special somewhere）！',
    fix: '形容词修饰 something / anything / somewhere 时必须后置（如 somewhere special / anything interesting）。',
    suggestedFix: (m) => {
      const [adj, pron] = m.split(/\s+/);
      return `${pron} ${adj}`;
    },
  },
  {
    id: 'want-plan-ing',
    regex: /\b(want|wants|wanted|decide|decides|decided|plan|plans|planned|hope|hopes|hoped|expect|expects)\s+(going|buying|visiting|seeing|making|doing|playing|studying|working|improving|learning|helping|becoming)\b/i,
    rule: '动词不定式：want/decide/plan/hope + to do',
    issue: '检测到 want / decide / plan / hope 后误接了 V-ing！',
    fix: 'want / decide / plan / hope / expect 后应接动词不定式 to do（如 decided to improve）。',
    suggestedFix: () => '改为 to + 动词原形',
  },
  {
    id: 'play-role-in-base',
    regex: /\bplay\s+(?:a|an)\s+(?:[a-z]+\s+)?(?:role|part)\s+in\s+(protect|save|help|keep|build|make|improve|clean|reduce|change)\b/i,
    rule: '介词后动名词：play a role in + doing',
    issue: '检测到 play a role in 后接了动词原形！',
    fix: '介词 in 后面接动词必须用 V-ing（如 play a role in protecting）。',
    suggestedFix: (m) => `${m}ing`,
  },
];

// High-coverage finite / auxiliary / imperative verb detector for real-clause verification
const CLAUSE_VERB_RE =
  /\b(am|is|are|was|were|be|been|being|have|has|had|do|does|did|don't|doesn't|didn't|don’t|doesn’t|didn’t|will|won't|won’t|would|can|can't|can’t|cannot|could|couldn't|should|shouldn't|must|may|might|go|goes|went|going|come|comes|came|get|gets|got|make|makes|made|take|takes|took|give|gives|gave|find|finds|found|think|thinks|thought|believe|believes|know|knows|knew|see|sees|saw|feel|feels|felt|become|becomes|became|leave|leaves|left|keep|keeps|kept|bring|brings|brought|begin|begins|began|help|helps|helped|talk|talks|talked|turn|turns|turned|start|starts|started|show|shows|showed|hear|hears|heard|play|plays|played|run|runs|ran|move|moves|moved|live|lives|lived|hold|holds|held|write|writes|wrote|sit|sits|sat|stand|stands|stood|lose|loses|lost|pay|pays|paid|meet|meets|met|include|learn|learns|learned|learnt|change|changes|changed|watch|watches|watched|follow|follows|followed|stop|stops|stopped|create|creates|created|speak|speaks|spoke|read|reads|spend|spends|spent|grow|grows|grew|open|opens|opened|walk|walks|walked|win|wins|won|offer|offers|offered|remember|love|loves|loved|like|likes|liked|consider|appear|buy|buys|bought|wait|waits|waited|serve|die|send|expect|build|builds|built|stay|stays|stayed|fall|falls|fell|cut|cuts|reach|kill|remain|suggest|raise|pass|sell|require|report|decide|decides|decided|pull|visit|visits|visited|practice|practices|practiced|practise|improve|improves|improved|review|reviews|reviewed|stick|sticks|stuck|remind|reminds|reminded|taste|tastes|tasted|climb|climbs|climbed|pack|packs|packed|clean|cleans|cleaned|share|shares|shared|decorate|decorates|decorated|develop|develops|developed|fill|fills|filled|solve|solves|solved|care|cares|cared|lend|lends|lent|compare|protect|protects|protected|reduce|reduces|reduced|preserve|plant|plants|planted|use|uses|used|wash|washes|washed|heat|heats|heated|mix|mixes|mixed|pour|pours|poured|add|adds|added|break|breaks|broke|cook|cooks|cooked|stir-fry|achieve|achieves|achieved|prepare|prepares|prepared|memorize|memorizes|finish|finishes|finished|influence|influences|replace|replaces|reshape|embrace|listen|listens|listened|work|works|worked|avoid|avoids|enjoy|enjoys|enjoyed|try|tries|tried|need|needs|needed|want|wants|wanted|hope|hopes|hoped|plan|plans|planned|say|says|said|tell|tells|told|ask|asks|asked|look|looks|looked|seem|seems|seemed|forgot|forget|forgets|broadened|broaden|let's|let’s)\b/i;

const CLAUSE_SUBJECT_RE =
  /\b(i|we|you|they|he|she|it|there|this|that|these|those|my|our|your|his|her|their|the|a|an|everyone|everybody|everything|someone|anyone|nobody|nothing|bees|robots|smart|good|true|home|cooking|doing|learning|playing|reading|writing|many|every|most|some|all|what|when|if|although|though|while|because|since|wherever|who|which|let's|let’s)\b/i;

const IMPERATIVE_START_RE =
  /^(?:wash|cut|heat|mix|pour|add|break|cook|boil|mash|put|sprinkle|serve|stir|talk|stay|be|pay|plant|use|make|try|choose|listen|keep|take|start|protect|share|clean|pack|review|practice|spend|let's|let’s)\s+[a-z]{2,}/i;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitIntoSentences(cleaned: string): string[] {
  const chunks = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return chunks;
}

function hasValidEnglishClause(sentence: string): boolean {
  const totalWords = (sentence.match(/[A-Za-z0-9'’-]+/g) || []).length;
  const commaCount = (sentence.match(/,/g) || []).length;
  // Comma-separated keyword dump (e.g. "first, besides, spend, practice, improve, plan...")
  if (commaCount >= 4 && commaCount / Math.max(1, totalWords) >= 0.25) {
    return false;
  }

  // Require at least one real comma-free sub-clause (>= 3 words) with grammatical Subject + Verb (or Imperative + Object)
  const subClauses = sentence
    .split(/[,;:—–]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const sub of subClauses) {
    const subWords = sub.match(/[A-Za-z0-9'’-]+/g) || [];
    if (subWords.length < 3) continue;
    if (IMPERATIVE_START_RE.test(sub)) {
      return true;
    }
    const hasSubj = CLAUSE_SUBJECT_RE.test(sub);
    const hasVerb = CLAUSE_VERB_RE.test(sub);
    // Reject unpunctuated keyword soup where > 55% of words are raw connectors/verbs without determiners/pronouns
    const hasCoreFunctionWord =
      /\b(i|we|you|they|he|she|it|my|our|your|his|her|their|the|a|an|is|are|was|were|am|will|won't|won’t|can|should|must|would|to|of|for|with|in|on|at|by|from|that|this|these|those|not|don't|doesn't|didn't)\b/i.test(
        sub
      );
    if (hasSubj && hasVerb && hasCoreFunctionWord) {
      return true;
    }
  }
  return false;
}

function analyzeSpamAndClauses(
  words: string[],
  sentences: string[],
  keywordsHit: string[],
  connectorsHit: string[]
): { spamDetected: boolean; spamReason?: string; validClauseRatio: number } {
  const wordCount = words.length;
  if (wordCount === 0) {
    return { spamDetected: false, validClauseRatio: 0 };
  }

  const lowerWords = words.map((w) => w.toLowerCase());
  const uniqueWordCount = new Set(lowerWords).size;
  const uniqueWordRatio = uniqueWordCount / wordCount;

  // Detect gibberish/keyboard-mash tokens (e.g., asdfghjkl, zzzzz, qqqqqq)
  let gibberishCount = 0;
  for (const w of lowerWords) {
    if (/(.)\1\1\1/.test(w) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(w)) {
      gibberishCount += 1;
    }
  }
  const gibberishRatio = gibberishCount / wordCount;

  // Measure real Subject+Verb clause validity per sentence
  let validClauseSentences = 0;
  let commaStuffedSentences = 0;
  for (const s of sentences) {
    const sWords = s.match(/[A-Za-z0-9'’-]+/g) || [];
    const commaCount = (s.match(/,/g) || []).length;
    if (commaCount >= 5 && commaCount / Math.max(1, sWords.length) >= 0.28) {
      commaStuffedSentences += 1;
    }
    if (sWords.length >= 4 && hasValidEnglishClause(s)) {
      validClauseSentences += 1;
    }
  }

  const validClauseRatio =
    sentences.length > 0 ? Number((validClauseSentences / sentences.length).toFixed(2)) : 0;

  // Check keyword/connector density without genuine verb clauses
  const kwAndConnTokens = new Set<string>();
  for (const k of [...keywordsHit, ...connectorsHit]) {
    for (const part of k.toLowerCase().split(/\s+/)) {
      if (part.length >= 2) kwAndConnTokens.add(part);
    }
  }
  const stuffedHits = lowerWords.filter((w) => kwAndConnTokens.has(w)).length;
  const keywordOnlyRatio = stuffedHits / wordCount;

  if (gibberishRatio >= 0.18 && wordCount >= 8) {
    return {
      spamDetected: true,
      spamReason: '检测到大量乱码或无意义字母串，请使用真实英语单词造句。',
      validClauseRatio,
    };
  }
  if (commaStuffedSentences > 0) {
    return {
      spamDetected: true,
      spamReason: '检测到大量逗号罗列单词（词块堆砌），请改写成带完整“主语 + 谓语”的标准英语句子。',
      validClauseRatio,
    };
  }
  if (wordCount >= 18 && uniqueWordRatio < 0.38) {
    return {
      spamDetected: true,
      spamReason: '检测到大量重复堆砌词汇（去重词比过低），请用不同完整句子表达清晰含义。',
      validClauseRatio,
    };
  }
  if (wordCount >= 18 && (validClauseRatio < 0.45 || validClauseSentences === 0)) {
    return {
      spamDetected: true,
      spamReason: '检测到关键词/连接词堆砌，缺少真实“主语 + 谓语动词”完整英语句子结构。',
      validClauseRatio,
    };
  }
  if (wordCount >= 20 && keywordOnlyRatio > 0.55 && validClauseSentences < 2) {
    return {
      spamDetected: true,
      spamReason: '仅罗列目标词与连接词无法得分，请将词汇串联成带完整主谓结构的英语句子。',
      validClauseRatio,
    };
  }

  return { spamDetected: false, validClauseRatio };
}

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

  const sentences = splitIntoSentences(cleaned);
  const grammarWarnings: { issue: string; fix: string }[] = [];
  const seenWarningRules = new Set<string>();
  const sentenceIssues: WritingSentenceIssue[] = [];

  sentences.forEach((sent, sIdx) => {
    for (const rule of GRAMMAR_DIAGNOSTIC_RULES) {
      const m = rule.regex.exec(sent);
      if (m) {
        const badSnippet = m[0].trim();
        sentenceIssues.push({
          sentenceIndex: sIdx,
          sentence: sent,
          badSnippet,
          suggestedFix: rule.suggestedFix(badSnippet),
          rule: rule.rule,
        });
        if (!seenWarningRules.has(rule.id)) {
          seenWarningRules.add(rule.id);
          grammarWarnings.push({ issue: rule.issue, fix: rule.fix });
        }
      }
    }
  });

  // Check sentence count & punctuation
  if (wordCount >= 30 && sentences.length < 3) {
    grammarWarnings.push({
      issue: '断句偏少（疑似“一逗到底”或缺少句号）！',
      fix: '英文每个完整主谓句结尾必须用句号(.)/问号(?)/感叹号(!)切分，建议写 5–7 个清晰句子。',
    });
  }
  if (cleaned.length > 0 && /^[a-z]/.test(cleaned)) {
    grammarWarnings.push({
      issue: '首字母未大写！',
      fix: '每个英文句子的第一个字母必须大写。',
    });
    if (sentences[0]) {
      sentenceIssues.push({
        sentenceIndex: 0,
        sentence: sentences[0],
        badSnippet: sentences[0].slice(0, 12),
        suggestedFix: sentences[0][0].toUpperCase() + sentences[0].slice(1, 12),
        rule: '句首规范：英文句首字母必须大写',
      });
    }
  }

  const { spamDetected, spamReason, validClauseRatio } = analyzeSpamAndClauses(
    words,
    sentences,
    keywordsHit,
    uniqueConnectors
  );

  if (spamDetected && spamReason) {
    grammarWarnings.unshift({
      issue: `反堆砌拦截：${spamReason}`,
      fix: '请使用「引导 5 句搭积木」或写出包含真实“主语 + 动词 + 宾语/表语”的完整英语句子。',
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

  // 4. Grammar Accuracy, Valid Clauses & Paragraphs (0-3)
  const paragraphBonus = cleaned.includes('\n') ? 0.6 : 0;
  const grammarBase = Math.max(0, 2.4 - grammarWarnings.length * 0.65);
  score += Math.min(3, grammarBase + paragraphBonus);

  // Scale down when validClauseRatio is weak, and strictly cap spam < 7/15!
  if (wordCount >= 15 && validClauseRatio < 0.65) {
    score *= Math.max(0.45, validClauseRatio + 0.15);
  }
  if (spamDetected) {
    score = Math.min(score, 6);
  }
  if (wordCount < 15) score = Math.min(score, 3);
  const finalScore = Math.max(1, Math.min(15, Math.round(score)));

  let bandLabel = 'C 级 · 信号偏短（继续补充词块）';
  let praise = '已经成功接通电台！点几个上方引导句或战术词块补全战报，评级和奖励马上飙升！';
  if (spamDetected) {
    bandLabel = 'D 级 · 疑似词块堆砌（请组成完整句子）';
    praise = spamReason || '仅堆砌关键词无法拿高分！切换到「引导 5 句搭积木」拼出地道完整段落吧。';
  } else if (finalScore >= 13) {
    bandLabel = 'S 级 · 王牌绝密战报 (13–15)';
    praise = '顶级特工水准！逻辑紧凑、词块老道、句式流畅，直接触发皇家金箔徽章与满额钻石空投！';
  } else if (finalScore >= 10) {
    bandLabel = 'A 级 · 精锐前线战报 (10–12)';
    praise = '非常稳健！核心信息清晰到位，再微调下方提示点并换 1–2 个高阶词即可冲上 S 级！';
  } else if (finalScore >= 7) {
    bandLabel = 'B 级 · 骨架已成型 (7–9)';
    praise = '主线意思已经打通！补充几个连接词（First / Besides / However）和目标词，立刻冲破 A 级拿重奖！';
  }

  // Real token check (fixed dead `|| true` bug!): surface upgrades matching basic words still in draft
  const genericStop = new Set(['very', 'the', 'a', 'an', 'to', 'i', 'is', 'are', 'in', 'of']);
  const upgradeHints = mission.intlUpgrades.filter((u) => {
    const upgradedTokens = u.upgraded
      .toLowerCase()
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    // Already upgraded in essay -> no need to nag
    if (upgradedTokens.some((up) => up.length >= 4 && lower.includes(up))) {
      return false;
    }
    const basicPhrase = u.basic.toLowerCase().trim();
    if (basicPhrase.length >= 3 && lower.includes(basicPhrase)) {
      return true;
    }
    const substantiveTokens = basicPhrase
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !genericStop.has(t));
    return substantiveTokens.some((tok) => new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'i').test(cleaned));
  });

  return {
    score: finalScore,
    bandLabel,
    wordCount,
    keywordsHit,
    keywordsMissing,
    connectorsHit: uniqueConnectors,
    grammarWarnings,
    sentenceIssues,
    spamDetected,
    spamReason,
    validClauseRatio,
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
