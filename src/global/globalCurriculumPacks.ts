/**
 * Overseas Native iOS/Android & Chromebook Edition — Global Curriculum Packs
 * 100% original exam-aligned items across 4 major global tracks:
 * 1. Cambridge KET/PET/FCE & TOEFL Junior (International ESL)
 * 2. US Common Core Math G1–G8 & AMC 8
 * 3. US ELA / SSAT / SAT Greek & Latin Roots & Reading Inference
 * 4. Western K–12 Mandarin (Pinyin + Tones) & Spanish Foundations
 *
 * Strictly COPPA / GDPR-K / Apple Kids compliant: 0 third-party IP, pure 4-choice mastery.
 */

export type GlobalMarketId = 'intl_esl' | 'us_uk_native' | 'jp_kr_esl' | 'sea_tw_esl';

export type GlobalSubjectId =
  | 'cambridge_esl'
  | 'common_core_math'
  | 'us_ela'
  | 'mandarin_spanish';

export type GlobalLocaleCode = 'en-US' | 'ja-JP' | 'ko-KR' | 'zh-TW';

export type GlobalCurrencyCode = 'USD' | 'JPY' | 'KRW' | 'GBP' | 'EUR' | 'SGD' | 'TWD';

export interface GlobalQuizItem {
  id: string;
  subjectId: GlobalSubjectId;
  examStandard: string;
  gradeMin: number;
  gradeMax: number;
  skillTag: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  studyTip: string;
  audioText?: string;
  audioLang?: 'en-US' | 'en-GB' | 'zh-CN' | 'es-ES';
}

export interface GlobalCurriculumPack {
  id: GlobalSubjectId;
  title: string;
  shortTitle: string;
  questTitle: string;
  questShortTitle: string;
  questBadge: string;
  subtitle: string;
  icon: string;
  accentHex: string;
  targetExams: string[];
  recommendedMarkets: GlobalMarketId[];
  gradeRangeLabel: string;
  items: GlobalQuizItem[];
}

export interface GlobalMarketSpec {
  id: GlobalMarketId;
  name: string;
  regionLabel: string;
  flagBadge: string;
  defaultLocale: GlobalLocaleCode;
  defaultCurrency: GlobalCurrencyCode;
  primarySubjects: GlobalSubjectId[];
  keyExams: string[];
  complianceBadges: string[];
  description: string;
}

export const GLOBAL_MARKET_METADATA: Record<GlobalMarketId, GlobalMarketSpec> = {
  intl_esl: {
    id: 'intl_esl',
    name: 'Global International ESL',
    regionLabel: 'Europe · Worldwide · Overseas Families',
    flagBadge: '🌍',
    defaultLocale: 'en-US',
    defaultCurrency: 'USD',
    primarySubjects: ['cambridge_esl', 'common_core_math', 'us_ela'],
    keyExams: ['Cambridge KET (A2)', 'Cambridge PET (B1)', 'Cambridge FCE (B2)', 'TOEFL Junior'],
    complianceBadges: ['COPPA Safe', 'GDPR-K Ready', 'Apple Kids 9+'],
    description:
      'Designed for international learners preparing for Cambridge English Qualifications and TOEFL Junior alongside STEM math.',
  },
  us_uk_native: {
    id: 'us_uk_native',
    name: 'US · UK · CA · AU Native Track',
    regionLabel: 'North America · UK · Australia',
    flagBadge: '🇺🇸',
    defaultLocale: 'en-US',
    defaultCurrency: 'USD',
    primarySubjects: ['common_core_math', 'us_ela', 'mandarin_spanish'],
    keyExams: ['Common Core Math G1–G8', 'AMC 8', 'SSAT / ISEE Verbal', 'SAT Academic Roots'],
    complianceBadges: ['COPPA Verified', 'Kid-Safe Sci-Fi Mode', 'Zero Behavioral Ads'],
    description:
      'Built for native English K–12 students mastering Common Core Math, AMC 8 problem solving, academic ELA roots, and Mandarin/Spanish.',
  },
  jp_kr_esl: {
    id: 'jp_kr_esl',
    name: 'Japan & South Korea ESL',
    regionLabel: 'Tokyo · Osaka · Seoul · Busan',
    flagBadge: '🇯🇵',
    defaultLocale: 'ja-JP',
    defaultCurrency: 'JPY',
    primarySubjects: ['cambridge_esl', 'us_ela', 'common_core_math'],
    keyExams: ['EIKEN Grade 3 / Pre-2 / 2', 'TOEFL Junior', 'CSAT English Prep', 'Cambridge PET'],
    complianceBadges: ['Zero Ad SDKs', 'Parent Gate Protected', '90% Mastery Loop'],
    description:
      'Tailored for Japanese and Korean K–12 learners building practical English reading, collocations, listening inference, and exam stamina.',
  },
  sea_tw_esl: {
    id: 'sea_tw_esl',
    name: 'Singapore · HK · Taiwan · SEA',
    regionLabel: 'Singapore · Hong Kong · Taipei · Kuala Lumpur',
    flagBadge: '🇸🇬',
    defaultLocale: 'zh-TW',
    defaultCurrency: 'SGD',
    primarySubjects: ['cambridge_esl', 'common_core_math', 'us_ela'],
    keyExams: ['PSLE English & Math', 'GEPT Elementary/Intermediate', 'Cambridge KET/PET', 'AMC 8'],
    complianceBadges: ['PDPA / COPPA Safe', 'Bilingual Support', 'Apple Kids Ready'],
    description:
      'High-rigor bilingual track aligned with Singapore PSLE, Taiwan GEPT, Hong Kong schools, and international Cambridge exams.',
  },
};

export const GLOBAL_MARKETS: GlobalMarketSpec[] = Object.values(GLOBAL_MARKET_METADATA);

// ==================== 1. Cambridge KET / PET / FCE & TOEFL Junior (18 items) ====================

const CAMBRIDGE_ESL_ITEMS: GlobalQuizItem[] = [
  {
    id: 'esl-01',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge Movers / KET (A2)',
    gradeMin: 1,
    gradeMax: 4,
    skillTag: 'Everyday Grammar',
    prompt: 'Mia ______ her bicycle to the library every Saturday morning.',
    options: ['ride', 'rides', 'riding', 'is ride'],
    answerIndex: 1,
    explanation: 'With a singular third-person subject ("Mia") and a regular habit ("every Saturday"), present simple takes -s: "rides".',
    studyTip: 'Signal words like "every Saturday" or "usually" trigger Present Simple (add -s/-es for he/she/it).',
    audioText: 'Mia rides her bicycle to the library every Saturday morning.',
    audioLang: 'en-GB',
  },
  {
    id: 'esl-02',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge KET (A2)',
    gradeMin: 2,
    gradeMax: 5,
    skillTag: 'Prepositions of Time',
    prompt: 'The science museum opens ______ 9:30 a.m., so let us meet outside the main gate.',
    options: ['in', 'on', 'at', 'by'],
    answerIndex: 2,
    explanation: 'Exact clock times always take the preposition "at" (at 9:30 a.m.). Use "on" for days/dates and "in" for months/years.',
    studyTip: 'Quick ladder: AT exact clock time → ON specific day/date → IN month/season/year.',
    audioText: 'The science museum opens at nine thirty a.m.',
    audioLang: 'en-GB',
  },
  {
    id: 'esl-03',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge KET (A2)',
    gradeMin: 3,
    gradeMax: 6,
    skillTag: 'Collocation',
    prompt: 'Before choosing a club, students should ______ a careful decision about their weekly schedule.',
    options: ['do', 'make', 'take', 'give'],
    answerIndex: 1,
    explanation: '"Make a decision" is a fixed English collocation; "do" is used with tasks like "do homework" or "do chores".',
    studyTip: 'Signal Pair Tip: lock in high-frequency action pairs — make a decision / make a mistake / do chores.',
    audioText: 'Students should make a careful decision about their weekly schedule.',
    audioLang: 'en-US',
  },
  {
    id: 'esl-04',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge KET (A2)',
    gradeMin: 3,
    gradeMax: 6,
    skillTag: 'Quantifiers',
    prompt: 'There isn’t ______ orange juice left in the pitcher. Could we buy another carton?',
    options: ['many', 'few', 'much', 'several'],
    answerIndex: 2,
    explanation: '"Orange juice" is an uncountable noun, so in a negative sentence we use "much" (not "many" or "few").',
    studyTip: 'Uncountable liquids & materials (juice, water, advice, information) pair with "much / a little", never "many".',
  },
  {
    id: 'esl-05',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET (B1)',
    gradeMin: 5,
    gradeMax: 8,
    skillTag: 'Gerund Pattern',
    prompt: 'All fifth-grade volunteers are looking forward to ______ the new robotics workshop next Friday.',
    options: ['visit', 'visiting', 'visited', 'have visited'],
    answerIndex: 1,
    explanation: 'In "look forward to", "to" is a preposition rather than an infinitive marker, so it must be followed by a gerund ("visiting").',
    studyTip: 'Memorize the golden preposition-to trio: look forward to + -ing, be used to + -ing, object to + -ing.',
    audioText: 'All volunteers are looking forward to visiting the new robotics workshop next Friday.',
    audioLang: 'en-GB',
  },
  {
    id: 'esl-06',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET (B1)',
    gradeMin: 5,
    gradeMax: 8,
    skillTag: 'Phrasal Verb',
    prompt: 'We had to stop printing the school newsletter because the lab ______ paper halfway through.',
    options: ['ran out of', 'looked after', 'turned into', 'gave away'],
    answerIndex: 0,
    explanation: '"Run out of" means to have none left. The other phrasal verbs do not fit the cause of stopping a printer.',
    studyTip: 'Track cause-and-effect clues: "stop printing" → "ran out of paper".',
  },
  {
    id: 'esl-07',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET (B1)',
    gradeMin: 5,
    gradeMax: 9,
    skillTag: 'Conditionals',
    prompt: 'We will miss the harbor ferry ______ we leave the hotel within the next ten minutes.',
    options: ['if', 'unless', 'because', 'while'],
    answerIndex: 1,
    explanation: '"Unless" means "if ... not": we will miss the ferry if we do not leave within ten minutes.',
    studyTip: 'Test "unless" by mentally substituting "if ... not" — if the logic holds, "unless" is the exact match.',
  },
  {
    id: 'esl-08',
    subjectId: 'cambridge_esl',
    examStandard: 'TOEFL Junior',
    gradeMin: 5,
    gradeMax: 9,
    skillTag: 'Listening Inference',
    prompt: '[School Announcement] "Due to wet grass on the north field, today’s soccer practice will move to Gym B at 4:00 p.m. Please bring indoor sneakers instead of cleats."\nWhat are students asked to do?',
    options: [
      'Cancel soccer practice until next Monday.',
      'Wear indoor sneakers and go to Gym B.',
      'Meet on the north field at 4:30 p.m.',
      'Bring umbrellas to the outdoor track.',
    ],
    answerIndex: 1,
    explanation: 'The announcement states practice is moved (not canceled) to Gym B at 4:00 p.m. and asks students to wear indoor sneakers.',
    studyTip: 'Comms Relay Tip: catch 3 key broadcast details — what changed, new location/time, and required gear.',
    audioText: 'Due to wet grass on the north field, today’s soccer practice will move to Gym B at four p.m. Please bring indoor sneakers instead of cleats.',
    audioLang: 'en-US',
  },
  {
    id: 'esl-09',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET (B1)',
    gradeMin: 6,
    gradeMax: 9,
    skillTag: 'Present Perfect',
    prompt: 'Kenji ______ violin lessons since he moved to Kyoto three years ago.',
    options: ['takes', 'took', 'has taken', 'will take'],
    answerIndex: 2,
    explanation: 'An action that started in the past ("since he moved...") and continues into the present requires Present Perfect: "has taken".',
    studyTip: '"Since + past point in time" almost always pairs with Present Perfect in the main clause.',
  },
  {
    id: 'esl-10',
    subjectId: 'cambridge_esl',
    examStandard: 'TOEFL Junior',
    gradeMin: 6,
    gradeMax: 9,
    skillTag: 'Reading Inference',
    prompt: 'Although coral reefs cover less than 1% of the ocean floor, scientists estimate they provide shelter for nearly 25% of all marine species.\nWhat is the author’s main point?',
    options: [
      'Coral reefs are the largest structures on Earth.',
      'Even though reefs are small in area, they are vital to ocean life.',
      'Marine species can only survive in shallow pools.',
      'Scientists have finished mapping every ocean species.',
    ],
    answerIndex: 1,
    explanation: 'The contrast ("less than 1%" vs. "nearly 25%") highlights how disproportionately important coral reefs are for marine biodiversity.',
    studyTip: 'When a sentence opens with "Although X, Y", the author’s core message lives in clause Y!',
  },
  {
    id: 'esl-11',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET (B1)',
    gradeMin: 6,
    gradeMax: 10,
    skillTag: 'Passive Voice',
    prompt: 'Over two hundred solar panels ______ on the school’s gymnasium roof last summer.',
    options: ['installed', 'were installed', 'have installed', 'are installing'],
    answerIndex: 1,
    explanation: 'Solar panels receive the action (passive voice), and "last summer" specifies completed past time → "were installed".',
    studyTip: 'Always run the 2-step check: (1) Active or Passive? (2) Past, Present, or Future?',
  },
  {
    id: 'esl-12',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge PET / FCE',
    gradeMin: 7,
    gradeMax: 11,
    skillTag: 'Phrasal Verb',
    prompt: 'Because of the sudden thunderstorm, the outdoor astronomy night had to be ______ until Friday.',
    options: ['put off', 'put up', 'put on', 'put out'],
    answerIndex: 0,
    explanation: '"Put off" means to postpone to a later time ("until Friday"). "Put out" means to extinguish a fire.',
    studyTip: 'Pair "put off" with "postpone" — the time clue "until Friday" confirms postponement.',
  },
  {
    id: 'esl-13',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge FCE (B2)',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Collocation',
    prompt: 'The marine biologist’s new documentary has ______ public awareness of plastic pollution.',
    options: ['risen', 'raised', 'arisen', 'lifted up to'],
    answerIndex: 1,
    explanation: '"Raise" is transitive and takes a direct object ("raise awareness"); "rise" is intransitive and cannot take an object.',
    studyTip: 'Transitive vs. Intransitive classic: The sun rises (no object), but a campaign raises awareness (has object).',
  },
  {
    id: 'esl-14',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge FCE (B2)',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Modal Deduction',
    prompt: 'Elena’s coat and umbrella are still hanging by the door, so she ______ left the building yet.',
    options: ['must have', 'can’t have', 'shouldn’t have', 'might have'],
    answerIndex: 1,
    explanation: 'Strong logical deduction that a past action did NOT happen uses "can’t have + past participle".',
    studyTip: 'Logical certainty in the past: 99% YES → must have done; 99% NO → can’t have done.',
  },
  {
    id: 'esl-15',
    subjectId: 'cambridge_esl',
    examStandard: 'TOEFL Junior / FCE',
    gradeMin: 7,
    gradeMax: 12,
    skillTag: 'Relative Clauses',
    prompt: 'The community observatory, ______ telescope was upgraded by university engineers, welcomes student tours every weekend.',
    options: ['which', 'that', 'whose', 'where'],
    answerIndex: 2,
    explanation: '"Telescope" belongs to "the community observatory", so the possessive relative pronoun "whose" is required.',
    studyTip: 'Check the noun immediately after the blank: if you can say "its telescope", choose "whose"!',
  },
  {
    id: 'esl-16',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge FCE (B2)',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Reading Inference',
    prompt: 'In early experiments, the student’s prototype drone drifted sideways whenever wind speeds rose. Rather than redesigning the whole frame, she adjusted the rotor software—and stability tripled.\nWhat does the passage suggest about the student’s approach?',
    options: [
      'She spent extra budget replacing every mechanical part.',
      'She solved a physical problem efficiently through software tuning.',
      'She stopped testing the drone in windy conditions.',
      'She copied an existing commercial frame design.',
    ],
    answerIndex: 1,
    explanation: '"Rather than redesigning the whole frame, she adjusted the rotor software—and stability tripled" shows efficient software problem-solving.',
    studyTip: 'Watch for contrast pivots like "Rather than A, she did B" — that turn reveals the true intel!',
  },
  {
    id: 'esl-17',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge FCE (B2)',
    gradeMin: 9,
    gradeMax: 12,
    skillTag: 'Inversion & Emphasis',
    prompt: 'Not only ______ the regional robotics finals, but the team also published an open guide for younger students.',
    options: ['the team won', 'did the team win', 'won the team', 'has the team win'],
    answerIndex: 1,
    explanation: 'When a negative/restrictive adverbial like "Not only" opens a sentence, auxiliary-subject inversion is required: "did the team win".',
    studyTip: 'Sentence-initial "Not only / Never / Seldom / Rarely" triggers question-style inversion (aux + subject + base verb).',
  },
  {
    id: 'esl-18',
    subjectId: 'cambridge_esl',
    examStandard: 'Cambridge FCE / TOEFL',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Academic Linking',
    prompt: '______ the heavy rain earlier in the morning, the outdoor science fair drew over five hundred visitors.',
    options: ['Despite', 'Although', 'However', 'Because'],
    answerIndex: 0,
    explanation: '"The heavy rain earlier in the morning" is a noun phrase (no main verb), so we need the preposition "Despite" rather than the conjunction "Although".',
    studyTip: 'Despite / In spite of + NOUN PHRASE; Although / Even though + SUBJECT + VERB.',
  },
];

// ==================== 2. US Common Core Math G1–G8 & AMC 8 (18 verified items) ====================

const COMMON_CORE_MATH_ITEMS: GlobalQuizItem[] = [
  {
    id: 'math-01',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 2.OA / 3.OA',
    gradeMin: 1,
    gradeMax: 3,
    skillTag: 'Two-Step Arithmetic',
    prompt: 'Maya buys 4 packs of colored pencils. Each pack has 6 pencils, and she already has 5 loose pencils in her desk. How many pencils does she have in all?',
    options: ['24', '29', '30', '35'],
    answerIndex: 1,
    explanation: 'First multiply 4 × 6 = 24 pencils in the packs. Then add the 5 loose pencils: 24 + 5 = 29.',
    studyTip: 'Break word problems into clean steps: find the equal-groups total first, then add leftovers.',
  },
  {
    id: 'math-02',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 3.NF / 4.NF',
    gradeMin: 3,
    gradeMax: 5,
    skillTag: 'Equivalent Fractions',
    prompt: 'Which fraction is equivalent to 2/3?',
    options: ['4/9', '6/8', '8/12', '10/12'],
    answerIndex: 2,
    explanation: 'Multiply both numerator and denominator of 2/3 by 4: (2 × 4) / (3 × 4) = 8/12.',
    studyTip: 'To make an equivalent fraction, multiply or divide BOTH top and bottom by the exact same nonzero number.',
  },
  {
    id: 'math-03',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 4.MD',
    gradeMin: 3,
    gradeMax: 5,
    skillTag: 'Area & Perimeter',
    prompt: 'A rectangular garden has an area of 36 square meters and a length of 9 meters. What is the perimeter of the garden?',
    options: ['13 meters', '24 meters', '26 meters', '36 meters'],
    answerIndex: 2,
    explanation: 'Width = Area ÷ Length = 36 ÷ 9 = 4 meters. Perimeter = 2 × (9 + 4) = 2 × 13 = 26 meters.',
    studyTip: 'Don’t stop after finding the width! Re-read the question: it asked for PERIMETER = 2 × (L + W).',
  },
  {
    id: 'math-04',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 5.OA',
    gradeMin: 4,
    gradeMax: 6,
    skillTag: 'Order of Operations',
    prompt: 'Evaluate the expression: 3 + 4 × (10 - 6)',
    options: ['19', '28', '34', '46'],
    answerIndex: 0,
    explanation: 'Parentheses first: 10 - 6 = 4. Multiply next: 4 × 4 = 16. Add last: 3 + 16 = 19.',
    studyTip: 'Follow PEMDAS strictly: Parentheses → Exponents → Multiply/Divide → Add/Subtract.',
  },
  {
    id: 'math-05',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 5.NF',
    gradeMin: 4,
    gradeMax: 6,
    skillTag: 'Fractions of a Set',
    prompt: 'A bakery made 24 blueberry muffins. By noon, 2/3 of the muffins were sold. How many muffins were left?',
    options: ['6', '8', '12', '16'],
    answerIndex: 1,
    explanation: '2/3 of 24 = (24 ÷ 3) × 2 = 16 sold. Leftover muffins = 24 - 16 = 8 (which is 1/3 of 24).',
    studyTip: 'Shortcut: if 2/3 were sold, 1/3 remained — and 1/3 of 24 is immediately 8!',
  },
  {
    id: 'math-06',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 6.RP',
    gradeMin: 5,
    gradeMax: 7,
    skillTag: 'Ratios & Proportions',
    prompt: 'A pancake recipe uses a ratio of 3 cups of flour to 2 cups of milk. If a chef uses 12 cups of flour, how many cups of milk are needed?',
    options: ['6 cups', '8 cups', '9 cups', '18 cups'],
    answerIndex: 1,
    explanation: 'Scale factor from 3 cups to 12 cups is 12 ÷ 3 = 4. Multiply the milk amount by 4: 2 × 4 = 8 cups.',
    studyTip: 'Find the scale multiplier first (3 → 12 is ×4), then apply the same multiplier to the paired quantity.',
  },
  {
    id: 'math-07',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 6.RP',
    gradeMin: 5,
    gradeMax: 7,
    skillTag: 'Percent Discount',
    prompt: 'A backpack originally costs $40 and is on sale for 25% off. What is the sale price before tax?',
    options: ['$10', '$25', '$30', '$35'],
    answerIndex: 2,
    explanation: '25% of $40 is $40 × 0.25 = $10 off. Sale price = $40 - $10 = $30.',
    studyTip: '25% off means you pay 75% (three-quarters) of the original price: 3/4 of $40 = $30.',
  },
  {
    id: 'math-08',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 6.RP',
    gradeMin: 5,
    gradeMax: 7,
    skillTag: 'Unit Rate',
    prompt: 'A high-speed train travels 180 miles in 3 hours at a constant speed. How far will it travel in 5 hours?',
    options: ['240 miles', '270 miles', '300 miles', '360 miles'],
    answerIndex: 2,
    explanation: 'Unit rate = 180 ÷ 3 = 60 miles per hour. In 5 hours: 60 × 5 = 300 miles.',
    studyTip: 'Always convert to the 1-hour unit rate first, then multiply by the target hours.',
  },
  {
    id: 'math-09',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 7.EE',
    gradeMin: 6,
    gradeMax: 8,
    skillTag: 'Linear Equations',
    prompt: 'Solve for x: 3x - 7 = 17',
    options: ['x = 6', 'x = 8', 'x = 10', 'x = 24'],
    answerIndex: 1,
    explanation: 'Add 7 to both sides: 3x = 24. Divide both sides by 3: x = 8. Check: 3(8) - 7 = 24 - 7 = 17.',
    studyTip: 'Undo operations in reverse order (add/subtract first, multiply/divide second) and plug back in to verify.',
  },
  {
    id: 'math-10',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 7.G',
    gradeMin: 6,
    gradeMax: 8,
    skillTag: 'Triangle Angles',
    prompt: 'Two interior angles of a triangle measure 52° and 68°. What is the measure of the third angle?',
    options: ['50°', '60°', '70°', '120°'],
    answerIndex: 1,
    explanation: 'The interior angles of every triangle sum to 180°. 52° + 68° = 120°, so the third angle is 180° - 120° = 60°.',
    studyTip: 'Sum of triangle angles = 180°. Always add the known angles first, then subtract from 180°.',
  },
  {
    id: 'math-11',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 7.SP',
    gradeMin: 6,
    gradeMax: 8,
    skillTag: 'Probability',
    prompt: 'A pouch contains 3 red marbles, 5 blue marbles, and 2 green marbles. If you draw one marble at random, what is the probability of drawing a blue marble?',
    options: ['1/5', '3/10', '1/2', '3/5'],
    answerIndex: 2,
    explanation: 'Total marbles = 3 + 5 + 2 = 10. Probability of blue = 5/10, which simplifies to 1/2.',
    studyTip: 'Probability = (favorable outcomes) ÷ (total outcomes), always simplified to lowest terms.',
  },
  {
    id: 'math-12',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 7.RP / AMC 8',
    gradeMin: 6,
    gradeMax: 9,
    skillTag: 'Percent Change',
    prompt: 'The coding club grew from 20 members in September to 25 members in October. What was the percent increase?',
    options: ['5%', '20%', '25%', '30%'],
    answerIndex: 2,
    explanation: 'Increase = 25 - 20 = 5 members. Divide by the ORIGINAL count (20): 5/20 = 1/4 = 25%.',
    studyTip: 'Percent Change = (New - Old) ÷ OLD × 100%. Never divide by the new number!',
  },
  {
    id: 'math-13',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 8.G',
    gradeMin: 7,
    gradeMax: 10,
    skillTag: 'Pythagorean Theorem',
    prompt: 'A right triangle has legs of length 6 cm and 8 cm. What is the length of its hypotenuse?',
    options: ['10 cm', '12 cm', '14 cm', '48 cm'],
    answerIndex: 0,
    explanation: 'By a² + b² = c²: 6² + 8² = 36 + 64 = 100, and √100 = 10 cm (the classic 3-4-5 triangle scaled by 2!).',
    studyTip: 'Memorize favorite Pythagorean triples: (3, 4, 5), (6, 8, 10), (5, 12, 13), and (8, 15, 17).',
  },
  {
    id: 'math-14',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 8.EE',
    gradeMin: 7,
    gradeMax: 10,
    skillTag: 'Linear Slope',
    prompt: 'What is the slope of the straight line passing through the points (1, 4) and (3, 10)?',
    options: ['2', '3', '4', '6'],
    answerIndex: 1,
    explanation: 'Slope m = (y₂ - y₁) / (x₂ - x₁) = (10 - 4) / (3 - 1) = 6 / 2 = 3.',
    studyTip: 'Slope = Rise over Run = change in y divided by change in x.',
  },
  {
    id: 'math-15',
    subjectId: 'common_core_math',
    examStandard: 'Common Core 8.EE',
    gradeMin: 7,
    gradeMax: 10,
    skillTag: 'Laws of Exponents',
    prompt: 'What is the value of 2³ × 2⁴?',
    options: ['32', '64', '128', '256'],
    answerIndex: 2,
    explanation: 'When multiplying powers with the same base, add the exponents: 2³ × 2⁴ = 2^(3+4) = 2⁷ = 128.',
    studyTip: 'Same base multiplication → ADD exponents (a^m × a^n = a^(m+n)); power of a power → MULTIPLY exponents.',
  },
  {
    id: 'math-16',
    subjectId: 'common_core_math',
    examStandard: 'AMC 8 Combinatorics',
    gradeMin: 6,
    gradeMax: 10,
    skillTag: 'Counting Principle',
    prompt: 'At a school lunch stand, you can choose 1 main dish (3 choices), 1 drink (4 choices), and 1 fruit (2 choices). How many different lunch combos are possible?',
    options: ['9', '14', '24', '36'],
    answerIndex: 2,
    explanation: 'By the Fundamental Counting Principle, multiply the independent choices: 3 × 4 × 2 = 24 combos.',
    studyTip: 'Independent choices in sequence ("AND") multiply; mutually exclusive choices ("OR") add.',
  },
  {
    id: 'math-17',
    subjectId: 'common_core_math',
    examStandard: 'AMC 8 Statistics',
    gradeMin: 6,
    gradeMax: 11,
    skillTag: 'Weighted Mean',
    prompt: 'Noah has an average score of 85 across his first 4 arena rounds. What score does he need on his 5th round to raise his 5-round average to 88?',
    options: ['91', '95', '98', '100'],
    answerIndex: 3,
    explanation: 'Current sum = 4 × 85 = 340. Target sum for 5 rounds = 5 × 88 = 440. Needed score = 440 - 340 = 100.',
    studyTip: 'Quantum Logic Trick: convert every "average" puzzle into TOTAL SUMS immediately (Sum = Mean × Count)!',
  },
  {
    id: 'math-18',
    subjectId: 'common_core_math',
    examStandard: 'AMC 8 Geometry',
    gradeMin: 6,
    gradeMax: 11,
    skillTag: 'Composite Area',
    prompt: 'A square picture frame has an outer side length of 10 cm and a square inner opening of side length 6 cm. What is the area of the wooden border?',
    options: ['16 cm²', '36 cm²', '64 cm²', '80 cm²'],
    answerIndex: 2,
    explanation: 'Outer square area = 10² = 100 cm². Inner opening area = 6² = 36 cm². Border area = 100 - 36 = 64 cm².',
    studyTip: 'For hollow frames or shaded borders, subtract the inner area from the outer total area.',
  },
];

// ==================== 3. US ELA / SSAT / SAT Greek & Latin Roots & Inference (14 items) ====================

const US_ELA_ITEMS: GlobalQuizItem[] = [
  {
    id: 'ela-01',
    subjectId: 'us_ela',
    examStandard: 'Common Core ELA G3–G5',
    gradeMin: 2,
    gradeMax: 5,
    skillTag: 'Latin Roots',
    prompt: 'The Latin root "aud-" means "to hear." Which word means "loud enough to be heard"?',
    options: ['Visible', 'Audible', 'Portable', 'Flexible'],
    answerIndex: 1,
    explanation: '"Aud-" (hear) + "-ible" (able to be) literally forms "audible" — able to be heard.',
    studyTip: 'Connect word families together: audio, audience, auditorium, audible all share "aud-" (hear).',
  },
  {
    id: 'ela-02',
    subjectId: 'us_ela',
    examStandard: 'Common Core ELA G4–G6',
    gradeMin: 3,
    gradeMax: 6,
    skillTag: 'Figurative Language',
    prompt: 'Read the sentence: "The autumn wind whispered secrets through the golden maples."\nWhich literary device is used here?',
    options: ['Simile', 'Personification', 'Alliteration', 'Onomatopoeia'],
    answerIndex: 1,
    explanation: 'Giving a non-human thing (the wind) a human action ("whispered secrets") is personification.',
    studyTip: 'Simile uses "like/as"; Metaphor equates two things directly; Personification gives human traits to non-humans.',
  },
  {
    id: 'ela-03',
    subjectId: 'us_ela',
    examStandard: 'Common Core ELA / SSAT Elementary',
    gradeMin: 4,
    gradeMax: 7,
    skillTag: 'Greek Roots',
    prompt: 'The Greek root "chron-" means "time." What does it mean to arrange historical events in "chronological" order?',
    options: [
      'Ordered by alphabetical title',
      'Ordered by how large each city was',
      'Ordered from earliest to latest in time',
      'Ordered by personal preference',
    ],
    answerIndex: 2,
    explanation: '"Chron-" (time) + "logical" (order/study) means arranging events in the exact sequence of time.',
    studyTip: 'Related "chron-" words: chronicle, synchronize (happen at the same time), chronometer (precision clock).',
  },
  {
    id: 'ela-04',
    subjectId: 'us_ela',
    examStandard: 'SSAT Middle Level',
    gradeMin: 5,
    gradeMax: 8,
    skillTag: 'Latin Roots',
    prompt: 'Since the Latin root "bene-" means "good" or "well," a "benevolent" leader is most likely:',
    options: [
      'Kind and eager to help others',
      'Secretive and hard to trust',
      'Too busy to speak in public',
      'Strictly focused on winning prizes',
    ],
    answerIndex: 0,
    explanation: '"Bene-" (good) + "vol-" (wish/will) means wishing good upon others — kind and generous.',
    studyTip: 'Contrast positive "bene-" (benefit, benevolent) against negative "mal-" (malfunction, malicious).',
  },
  {
    id: 'ela-05',
    subjectId: 'us_ela',
    examStandard: 'Common Core ELA / SSAT',
    gradeMin: 5,
    gradeMax: 8,
    skillTag: 'Context Clues',
    prompt: 'Even after the storm knocked out power twice, the student team remained "resilient" and finished their solar lantern on schedule.\nWhat does "resilient" mean in this sentence?',
    options: [
      'Easily discouraged by delays',
      'Able to recover quickly from setbacks',
      'Unwilling to work with teammates',
      'Confused by technical instructions',
    ],
    answerIndex: 1,
    explanation: 'The context ("Even after ... knocked out power twice, ... finished on schedule") shows bouncing back strongly from obstacles.',
    studyTip: 'Underline contrast clues ("Even after...") and outcome clues ("finished on schedule") to lock in unknown words.',
  },
  {
    id: 'ela-06',
    subjectId: 'us_ela',
    examStandard: 'SSAT Middle Level',
    gradeMin: 5,
    gradeMax: 9,
    skillTag: 'Latin Roots',
    prompt: 'The Latin root "spect-" means "to look." Which word refers to a person’s particular way of viewing a situation?',
    options: ['Perspective', 'Perimeter', 'Prediction', 'Prescription'],
    answerIndex: 0,
    explanation: '"Per-" (through) + "spect-" (look) forms "perspective" — the lens through which someone views an issue.',
    studyTip: 'Look for "spect-" in inspect (look into), spectator (onlooker), and retrospect (look back).',
  },
  {
    id: 'ela-07',
    subjectId: 'us_ela',
    examStandard: 'SSAT Middle / Upper',
    gradeMin: 6,
    gradeMax: 10,
    skillTag: 'Academic Vocabulary',
    prompt: 'The watchmaker was "meticulous," inspecting every tiny brass gear under a magnifier before sealing the case.\nWhich word is the closest synonym for "meticulous"?',
    options: ['Careless', 'Thorough', 'Hasty', 'Ordinary'],
    answerIndex: 1,
    explanation: 'Inspecting every tiny gear carefully proves "meticulous" means extremely careful and thorough with details.',
    studyTip: 'Lore Decoder Tip: swap the target word with each option and check which matches the exact mood.',
  },
  {
    id: 'ela-08',
    subjectId: 'us_ela',
    examStandard: 'Common Core ELA G7–G9',
    gradeMin: 6,
    gradeMax: 10,
    skillTag: 'Latin Roots',
    prompt: 'Knowing that "tract-" means "to pull" or "drag," what does it mean to "extract" key evidence from an article?',
    options: [
      'To rewrite the entire article from memory',
      'To pull out the exact supporting details needed',
      'To ignore quotes that disagree with you',
      'To publish the article online',
    ],
    answerIndex: 1,
    explanation: '"Ex-" (out) + "tract-" (pull) literally means to pull or draw out specific information.',
    studyTip: 'Same root family: tractor (pulls farm gear), attract (pull toward), distract (pull attention away).',
  },
  {
    id: 'ela-09',
    subjectId: 'us_ela',
    examStandard: 'SSAT Upper / Pre-SAT',
    gradeMin: 7,
    gradeMax: 11,
    skillTag: 'Context & Nuance',
    prompt: 'Because the lab instructions were "ambiguous," two student groups interpreted Step 3 in completely opposite ways.\nWhat does "ambiguous" mean?',
    options: [
      'Unusually short and easy',
      'Open to more than one interpretation; unclear',
      'Written in an ancient language',
      'Verified by three different teachers',
    ],
    answerIndex: 1,
    explanation: 'Two groups interpreting the same step in opposite ways directly signals that the wording was unclear or double-meaning ("ambi-" = both).',
    studyTip: 'Prefix "ambi-" means "both" (ambidextrous = skilled with both hands; ambiguous = pointing both ways).',
  },
  {
    id: 'ela-10',
    subjectId: 'us_ela',
    examStandard: 'SAT / SSAT Reading',
    gradeMin: 7,
    gradeMax: 12,
    skillTag: 'Author Purpose',
    prompt: 'A science essay begins by describing how medieval shipbuilders bent oak planks with steam, before explaining how modern engineers shape biodegradable bamboo bikes.\nWhy did the author open with medieval shipbuilders?',
    options: [
      'To argue that bamboo bikes should be used on ships',
      'To connect a modern green innovation to a time-tested craft principle',
      'To prove that modern engineers rarely read history',
      'To criticize wooden ship construction',
    ],
    answerIndex: 1,
    explanation: 'Pairing a historical craft technique with a modern eco-friendly invention bridges past wisdom and current engineering.',
    studyTip: 'When an essay opens with a historical anecdote, ask: how does it set up the modern topic that follows?',
  },
  {
    id: 'ela-11',
    subjectId: 'us_ela',
    examStandard: 'SAT Academic Vocab',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Greek Roots',
    prompt: 'Morning dew and desert wildflowers are often described as "ephemeral" because they appear vividly and fade within hours.\n"Ephemeral" means:',
    options: ['Lasting for a very brief time', 'Dangerous to local wildlife', 'Impossible to photograph', 'Repeating every century'],
    answerIndex: 0,
    explanation: 'From Greek "ephemeros" (lasting only a day), "ephemeral" describes things that are fleeting or short-lived.',
    studyTip: 'Rare Lore Rune: ephemeral = short-lived / fleeting (opposite: enduring / permanent).',
  },
  {
    id: 'ela-12',
    subjectId: 'us_ela',
    examStandard: 'SAT / AP English Foundations',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Latin Roots',
    prompt: 'In literature, an "omniscient" narrator ("omni-" = all, "sci-" = know) can:',
    options: [
      'Tell the story only from a single character’s diary',
      'Reveal the inner thoughts and feelings of every character',
      'Speak solely in rhyming couplets',
      'Describe outdoor landscapes without dialogue',
    ],
    answerIndex: 1,
    explanation: '"Omni-" (all) + "sci-" (know, as in science) literally means all-knowing — seeing every character’s thoughts.',
    studyTip: 'Pair "omni-" (omnivore, omnipresent, omniscient) with "sci-" (science, conscious) to decode academic terms fast.',
  },
  {
    id: 'ela-13',
    subjectId: 'us_ela',
    examStandard: 'SSAT / SAT Evidence',
    gradeMin: 7,
    gradeMax: 12,
    skillTag: 'Tone & Attitude',
    prompt: 'Passage: "While early critics dismissed urban rooftop gardens as quaint hobbies, recent data shows they lower summer building temperatures by up to 4°C."\nThe author’s tone toward rooftop gardens is best described as:',
    options: ['Skeptical and dismissive', 'Appreciative and evidence-based', 'Indifferent and bored', 'Nostalgic and sorrowful'],
    answerIndex: 1,
    explanation: 'The author refutes early criticism with concrete temperature data, demonstrating an appreciative, evidence-based stance.',
    studyTip: 'Watch for the shift word "While critics said X, recent data shows Y" — the author always endorses Y.',
  },
  {
    id: 'ela-14',
    subjectId: 'us_ela',
    examStandard: 'Common Core / SAT Grammar',
    gradeMin: 8,
    gradeMax: 12,
    skillTag: 'Concision & Rhetoric',
    prompt: 'Which revision makes the sentence most concise without losing meaning?\nOriginal: "In the event that the weather happens to become rainy, we will hold the concert indoors."',
    options: [
      'In the event of rain happening to occur, we will hold the concert indoors.',
      'If it rains, we will hold the concert indoors.',
      'Due to the fact that rain might possibly happen, we will hold it inside.',
      'Whenever rain may potentially be happening, the concert will be held indoors.',
    ],
    answerIndex: 1,
    explanation: '"If it rains" expresses the exact condition cleanly in three words, removing wordy filler ("in the event that", "happens to become").',
    studyTip: 'Crystal Signal Tip: the clearest, shortest complete sentence almost always unlocks the gate!',
  },
];

// ==================== 4. Western K–12 Mandarin (Pinyin + Tones) & Spanish (14 items) ====================

const MANDARIN_SPANISH_ITEMS: GlobalQuizItem[] = [
  // ---------- Mandarin Foundations (7 items) ----------
  {
    id: 'lang-zh-01',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / HSK 1 Mandarin',
    gradeMin: 1,
    gradeMax: 6,
    skillTag: 'Mandarin Greetings',
    prompt: 'How do you politely say "Thank you" in Mandarin Chinese?',
    options: ['你好 (nǐ hǎo)', '谢谢 (xièxie)', '再见 (zàijiàn)', '早安 (zǎo’ān)'],
    answerIndex: 1,
    explanation: '谢谢 (xièxie) means "Thank you." 你好 = Hello; 再见 = Goodbye; 早安 = Good morning.',
    studyTip: 'Reply politely to 谢谢 (xièxie) with 不客气 (bú kèqi — "You’re welcome")!',
    audioText: '谢谢',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-02',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / HSK 1 Mandarin',
    gradeMin: 2,
    gradeMax: 8,
    skillTag: 'Mandarin Pinyin & Tones',
    prompt: 'In Mandarin, tone changes word meaning! Which Pinyin tone pair matches "马 (horse)" vs. "妈 (mom)"?',
    options: [
      'mǎ (3rd tone = horse) · mā (1st tone = mom)',
      'mā (1st tone = horse) · mǎ (3rd tone = mom)',
      'mà (4th tone = horse) · má (2nd tone = mom)',
      'má (2nd tone = horse) · mà (4th tone = mom)',
    ],
    answerIndex: 0,
    explanation: '1st tone high-flat mā means 妈 (mom); 3rd tone dipping mǎ means 马 (horse).',
    studyTip: 'Remember the 4 tone shapes: 1st flat (ā), 2nd rising (á), 3rd dipping (ǎ), 4th falling (à).',
    audioText: '妈妈和小马',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-03',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / HSK 1 Mandarin',
    gradeMin: 2,
    gradeMax: 9,
    skillTag: 'Mandarin Café Dialogue',
    prompt: 'You are ordering at a café in Taipei or Beijing:\n"请问，我可以要一杯温水吗？(Qǐngwèn, wǒ kěyǐ yào yì bēi wēnshuǐ ma?)"\nWhat are you asking for?',
    options: [
      'A slice of chocolate cake',
      'A cup of warm water, please',
      'The Wi-Fi password',
      'Directions to the train station',
    ],
    answerIndex: 1,
    explanation: '请问 (excuse me) + 我可以要 (may I have) + 一杯温水 (one cup of warm water) + 吗 (question particle).',
    studyTip: 'Learn the versatile ordering frame: 我可以要一杯 ___ 吗？(May I have a cup of ___?)',
    audioText: '请问，我可以要一杯温水吗？',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-04',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / HSK 1 Mandarin',
    gradeMin: 3,
    gradeMax: 9,
    skillTag: 'Mandarin Days & Numbers',
    prompt: 'In Mandarin, weekdays simply count from 1 to 6 after 星期 (xīngqī). Which day is "星期三 (xīngqīsān)"?',
    options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    answerIndex: 2,
    explanation: '三 (sān) = 3, so 星期三 is the 3rd day of the school week: Wednesday!',
    studyTip: '星期一 Mon · 星期二 Tue · 星期三 Wed · 星期四 Thu · 星期五 Fri · 星期六 Sat · 星期天 Sun.',
    audioText: '星期三',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-05',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice-High / HSK 2 Mandarin',
    gradeMin: 4,
    gradeMax: 10,
    skillTag: 'Mandarin Measure Words',
    prompt: 'Choose the right Mandarin measure word for "one book": 一 ______ 书 (yì ___ shū).',
    options: ['杯 (bēi)', '本 (běn)', '只 (zhī)', '张 (zhāng)'],
    answerIndex: 1,
    explanation: '本 (běn) is the measure word for bound books and notebooks: 一本书 (yì běn shū).',
    studyTip: 'Top 4 measure words: 个 (general), 本 (books), 杯 (cups/drinks), 只 (small animals/pets).',
    audioText: '一本书',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-06',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice-High / HSK 2 Mandarin',
    gradeMin: 4,
    gradeMax: 12,
    skillTag: 'Mandarin Campus Vocab',
    prompt: 'Your classmate says: "放学后我们去图书馆复习吧！(Fàngxué hòu wǒmen qù túshūguǎn fùxí ba!)"\nWhere are you going after school?',
    options: ['To the cafeteria', 'To the library', 'To the swimming pool', 'To the bus stop'],
    answerIndex: 1,
    explanation: '图书馆 (túshūguǎn) means "library" (图 pictures + 书 books + 馆 hall/building).',
    studyTip: 'Character clue: 馆 (guǎn) often marks public halls — 图书馆 (library), 博物馆 (museum), 体育馆 (gym).',
    audioText: '放学后我们去图书馆复习吧！',
    audioLang: 'zh-CN',
  },
  {
    id: 'lang-zh-07',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / HSK 1 Mandarin',
    gradeMin: 2,
    gradeMax: 10,
    skillTag: 'Mandarin Politeness',
    prompt: 'When someone says "谢谢你！(Xièxie nǐ!)", what is the natural Mandarin reply?',
    options: ['对不起 (duìbuqǐ)', '不客气 (bú kèqi)', '没关系 (méi guānxi)', '请问 (qǐngwèn)'],
    answerIndex: 1,
    explanation: '不客气 (bú kèqi) means "You’re welcome / Don’t be overly formal." 没关系 replies to 对不起 (Sorry).',
    studyTip: 'Pair the polite duos: 谢谢 ↔ 不客气; 对不起 ↔ 没关系!',
    audioText: '不客气',
    audioLang: 'zh-CN',
  },

  // ---------- Spanish Foundations (7 items) ----------
  {
    id: 'lang-es-01',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / Spanish I',
    gradeMin: 1,
    gradeMax: 6,
    skillTag: 'Spanish Greetings',
    prompt: 'How do you greet your teacher in Spanish when arriving at school in the morning?',
    options: ['¡Buenas noches!', '¡Buenos días!', '¡Hasta luego!', '¡Lo siento!'],
    answerIndex: 1,
    explanation: '"¡Buenos días!" means "Good morning!" ("Buenas noches" = Good night; "Hasta luego" = See you later).',
    studyTip: 'Time-of-day trio: Buenos días (morning) · Buenas tardes (afternoon) · Buenas noches (evening/night).',
    audioText: 'Buenos días, profesora.',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-02',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / Spanish I',
    gradeMin: 2,
    gradeMax: 8,
    skillTag: 'Spanish Café Dialogue',
    prompt: 'What does this polite Spanish café phrase mean?\n"Quisiera un vaso de agua, por favor."',
    options: [
      'Where is the nearest bookstore?',
      'I would like a glass of water, please.',
      'How much is this backpack?',
      'My favorite subject is music.',
    ],
    answerIndex: 1,
    explanation: '"Quisiera" = I would like (polite), "un vaso de agua" = a glass of water, "por favor" = please.',
    studyTip: '"Quisiera + [item], por favor" is the gold-standard polite way to order anywhere in the Spanish-speaking world.',
    audioText: 'Quisiera un vaso de agua, por favor.',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-03',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / Spanish I',
    gradeMin: 3,
    gradeMax: 9,
    skillTag: 'Spanish Numbers',
    prompt: 'Which Spanish number matches 20?',
    options: ['doce', 'quince', 'veinte', 'treinta'],
    answerIndex: 2,
    explanation: 'veinte = 20 (doce = 12, quince = 15, treinta = 30).',
    studyTip: 'Checkpoints by tens: diez (10), veinte (20), treinta (30), cuarenta (40), cincuenta (50).',
    audioText: 'veinte',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-04',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice-Mid / Spanish I',
    gradeMin: 4,
    gradeMax: 10,
    skillTag: 'Spanish School Schedule',
    prompt: 'Read the sentence: "La clase de matemáticas empieza a las nueve."\nWhen does math class begin?',
    options: ['At 7:00', 'At 8:00', 'At 9:00', 'At 11:00'],
    answerIndex: 2,
    explanation: '"a las nueve" means "at nine o’clock" (empieza = starts/begins).',
    studyTip: 'Telling time in Spanish: "a la una" (at 1:00), "a las dos / tres / nueve" (at 2 / 3 / 9).',
    audioText: 'La clase de matemáticas empieza a las nueve.',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-05',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice-High / Spanish I–II',
    gradeMin: 5,
    gradeMax: 11,
    skillTag: 'Spanish Grammar (Ser vs. Estar)',
    prompt: 'Choose the correct verb for location: "Nosotros ______ en la biblioteca." (We are in the library.)',
    options: ['somos', 'estamos', 'tenemos', 'vamos'],
    answerIndex: 1,
    explanation: 'Physical location always uses the verb "estar" ("nosotros estamos"), never "ser" ("somos").',
    studyTip: 'Famous Spanish rhyme: "For how you feel and where you are, always use the verb ESTAR!"',
    audioText: 'Nosotros estamos en la biblioteca.',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-06',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / Spanish I',
    gradeMin: 3,
    gradeMax: 10,
    skillTag: 'Spanish Weather',
    prompt: 'Your friend in Madrid texts: "¡Hace mucho sol hoy!" What is the weather like?',
    options: ['It is snowing heavily.', 'It is very sunny today.', 'It is windy and foggy.', 'It is raining all night.'],
    answerIndex: 1,
    explanation: 'Spanish uses "hace + weather noun": "Hace mucho sol" literally says "It makes much sun" = It is very sunny.',
    studyTip: 'Core weather trio with "hace": hace sol (sunny), hace calor (hot), hace frío (cold).',
    audioText: 'Hace mucho sol hoy.',
    audioLang: 'es-ES',
  },
  {
    id: 'lang-es-07',
    subjectId: 'mandarin_spanish',
    examStandard: 'ACTFL Novice / Spanish I',
    gradeMin: 2,
    gradeMax: 10,
    skillTag: 'Spanish Farewells',
    prompt: 'As you leave class, your classmate smiles and says "¡Hasta mañana!" What does that mean?',
    options: ['Good afternoon!', 'See you tomorrow!', 'Nice to meet you!', 'Congratulations!'],
    answerIndex: 1,
    explanation: '"Hasta" = until, "mañana" = tomorrow → "¡Hasta mañana!" means "See you tomorrow!"',
    studyTip: 'Build easy farewells with "Hasta": Hasta mañana (tomorrow), Hasta pronto (soon), Hasta luego (later).',
    audioText: 'Hasta mañana.',
    audioLang: 'es-ES',
  },
];

export const GLOBAL_CURRICULUM_PACKS: Record<GlobalSubjectId, GlobalCurriculumPack> = {
  cambridge_esl: {
    id: 'cambridge_esl',
    title: 'Cambridge KET / PET / FCE & TOEFL Junior',
    shortTitle: 'Cambridge & TOEFL',
    questTitle: 'Star Comms Quest',
    questShortTitle: 'Star Comms',
    questBadge: 'Signal Relay',
    subtitle: 'Collocations, phrasal verbs, academic reading inference & listening cues',
    icon: '🛰️',
    accentHex: '#38bdf8',
    targetExams: ['Cambridge KET (A2)', 'Cambridge PET (B1)', 'Cambridge FCE (B2)', 'TOEFL Junior', 'EIKEN'],
    recommendedMarkets: ['intl_esl', 'jp_kr_esl', 'sea_tw_esl'],
    gradeRangeLabel: 'Grades 1–12',
    items: CAMBRIDGE_ESL_ITEMS,
  },
  common_core_math: {
    id: 'common_core_math',
    title: 'US Common Core Math & AMC 8',
    shortTitle: 'Common Core Math',
    questTitle: 'Quantum Logic Arena',
    questShortTitle: 'Quantum Logic',
    questBadge: 'Core Solver',
    subtitle: 'Fractions, ratios, linear equations, geometry, probability & contest logic',
    icon: '⚡',
    accentHex: '#2dd48a',
    targetExams: ['Common Core G1–G8', 'AMC 8', 'PSLE Math', 'ISEE Quantitative'],
    recommendedMarkets: ['us_uk_native', 'sea_tw_esl', 'intl_esl'],
    gradeRangeLabel: 'Grades 1–10',
    items: COMMON_CORE_MATH_ITEMS,
  },
  us_ela: {
    id: 'us_ela',
    title: 'US ELA · SSAT · SAT Academic Vocab',
    shortTitle: 'ELA & SSAT/SAT',
    questTitle: 'Galactic Lore Codex',
    questShortTitle: 'Galactic Lore',
    questBadge: 'Rune Cipher',
    subtitle: 'Greek & Latin roots, context clues, figurative language & reading inference',
    icon: '🔮',
    accentHex: '#f59e0b',
    targetExams: ['Common Core ELA', 'SSAT Verbal', 'SAT Academic Roots', 'AP Foundations'],
    recommendedMarkets: ['us_uk_native', 'intl_esl', 'sea_tw_esl'],
    gradeRangeLabel: 'Grades 3–12',
    items: US_ELA_ITEMS,
  },
  mandarin_spanish: {
    id: 'mandarin_spanish',
    title: 'Mandarin (Pinyin + Tones) & Spanish',
    shortTitle: 'Mandarin & Spanish',
    questTitle: 'World Voyages Guild',
    questShortTitle: 'World Voyages',
    questBadge: 'Travel Beacon',
    subtitle: 'Practical world-language dialogues, Pinyin tones, measure words & Spanish grammar',
    icon: '🧭',
    accentHex: '#f472b6',
    targetExams: ['ACTFL Novice–Intermediate', 'HSK 1–2', 'Spanish I–II', 'DELE A1'],
    recommendedMarkets: ['us_uk_native', 'intl_esl'],
    gradeRangeLabel: 'Grades 1–12',
    items: MANDARIN_SPANISH_ITEMS,
  },
};

export const GLOBAL_SUBJECT_LIST: GlobalCurriculumPack[] = [
  GLOBAL_CURRICULUM_PACKS.cambridge_esl,
  GLOBAL_CURRICULUM_PACKS.common_core_math,
  GLOBAL_CURRICULUM_PACKS.us_ela,
  GLOBAL_CURRICULUM_PACKS.mandarin_spanish,
];

/**
 * Returns a pure game-adventure skill tag for child-facing mission cards
 * (hides clinical school/exam terminology while preserving real skillTag for Parent analytics).
 */
export function getChildMissionSkillTag(item: GlobalQuizItem): string {
  const raw = item.skillTag.toLowerCase();
  if (raw.includes('listening')) return 'Sonar Decode';
  if (raw.includes('reading') || raw.includes('inference') || raw.includes('author') || raw.includes('tone')) {
    return 'Intel Decode';
  }
  if (raw.includes('root') || raw.includes('figurative') || raw.includes('context')) {
    return 'Ancient Rune';
  }
  if (raw.includes('grammar') || raw.includes('clause') || raw.includes('passive') || raw.includes('tense') || raw.includes('perfect') || raw.includes('conditional') || raw.includes('modal') || raw.includes('inversion') || raw.includes('gerund')) {
    return 'Signal Lock';
  }
  if (raw.includes('phrasal') || raw.includes('collocation') || raw.includes('preposition') || raw.includes('quantifier') || raw.includes('linking') || raw.includes('concision')) {
    return 'Comms Boost';
  }
  if (raw.includes('mandarin') || raw.includes('pinyin') || raw.includes('spanish') || raw.includes('dialogue') || raw.includes('greeting') || raw.includes('café') || raw.includes('cafe') || raw.includes('farewell')) {
    return 'Voyage Code';
  }
  if (item.subjectId === 'common_core_math') {
    return 'Quantum Core';
  }
  if (item.subjectId === 'us_ela') {
    return 'Lore Cipher';
  }
  if (item.subjectId === 'mandarin_spanish') {
    return 'Travel Signal';
  }
  return 'Star Signal';
}

export function getGlobalMarketSpec(marketId?: string): GlobalMarketSpec {
  if (marketId && marketId in GLOBAL_MARKET_METADATA) {
    return GLOBAL_MARKET_METADATA[marketId as GlobalMarketId];
  }
  return GLOBAL_MARKET_METADATA.intl_esl;
}

export function getGlobalCurriculumPack(subjectId?: string): GlobalCurriculumPack {
  if (subjectId && subjectId in GLOBAL_CURRICULUM_PACKS) {
    return GLOBAL_CURRICULUM_PACKS[subjectId as GlobalSubjectId];
  }
  return GLOBAL_CURRICULUM_PACKS.cambridge_esl;
}

function gradeDistance(item: GlobalQuizItem, gradeLevel: number): number {
  if (gradeLevel >= item.gradeMin && gradeLevel <= item.gradeMax) {
    return 0;
  }
  return Math.min(Math.abs(gradeLevel - item.gradeMin), Math.abs(gradeLevel - item.gradeMax));
}

/**
 * Returns grade-matched 4-choice global quest tasks for the selected track.
 * Prioritizes items whose [gradeMin, gradeMax] bracket includes `gradeLevel`,
 * then fills smoothly from the nearest grade bands with zero duplicates.
 */
export function getGlobalQuizTasks(
  subjectId: GlobalSubjectId,
  gradeLevel: number,
  count = 6
): GlobalQuizItem[] {
  const pack = GLOBAL_CURRICULUM_PACKS[subjectId] ?? GLOBAL_CURRICULUM_PACKS.cambridge_esl;
  const clampedGrade = Math.max(1, Math.min(12, Math.round(gradeLevel || 6)));
  const safeCount = Math.max(1, Math.min(pack.items.length, Math.round(count || 6)));

  const ranked = [...pack.items].sort((a, b) => {
    const distDiff = gradeDistance(a, clampedGrade) - gradeDistance(b, clampedGrade);
    if (distDiff !== 0) return distDiff;
    const midA = (a.gradeMin + a.gradeMax) / 2;
    const midB = (b.gradeMin + b.gradeMax) / 2;
    return Math.abs(midA - clampedGrade) - Math.abs(midB - clampedGrade);
  });

  return ranked.slice(0, safeCount);
}
