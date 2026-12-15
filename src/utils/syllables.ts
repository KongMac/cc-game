/**
 * Dictionary-accurate syllable splits for all 154 PEP Grade 7-8 vocabulary words.
 * Used ONLY for optional spelling hints & error-review tips — NEVER to break up main word display.
 */
const DICTIONARY_SYLLABLES: Record<string, string[]> = {
  // G7
  usually: ['u', 'su', 'al', 'ly'],
  because: ['be', 'cause'],
  although: ['al', 'though'],
  decide: ['de', 'cide'],
  important: ['im', 'por', 'tant'],
  different: ['dif', 'fer', 'ent'],
  remember: ['re', 'mem', 'ber'],
  spend: ['spend'],
  bought: ['bought'],
  taught: ['taught'],
  improve: ['im', 'prove'],
  practice: ['prac', 'tice'],
  interest: ['in', 'ter', 'est'],
  healthy: ['heal', 'thy'],
  however: ['how', 'ev', 'er'],
  enough: ['e', 'nough'],
  arrive: ['ar', 'rive'],
  through: ['through'],
  // U1
  ancient: ['an', 'cient'],
  landscape: ['land', 'scape'],
  vacation: ['va', 'ca', 'tion'],
  fantastic: ['fan', 'tas', 'tic'],
  especially: ['es', 'pe', 'cial', 'ly'],
  anywhere: ['an', 'y', 'where'],
  comfortable: ['com', 'fort', 'a', 'ble'],
  bored: ['bored'],
  victory: ['vic', 'to', 'ry'],
  remind: ['re', 'mind'],
  peace: ['peace'],
  budget: ['bud', 'get'],
  passport: ['pass', 'port'],
  surprised: ['sur', 'prised'],
  probably: ['prob', 'a', 'bly'],
  breath: ['breath'],
  towards: ['to', 'wards'],
  countryside: ['coun', 'try', 'side'],
  // U2
  pack: ['pack'],
  invite: ['in', 'vite'],
  arrival: ['ar', 'ri', 'val'],
  borrow: ['bor', 'row'],
  treasure: ['trea', 'sure'],
  until: ['un', 'til'],
  community: ['com', 'mu', 'ni', 'ty'],
  rubbish: ['rub', 'bish'],
  journey: ['jour', 'ney'],
  luggage: ['lug', 'gage'],
  familiar: ['fa', 'mil', 'iar'],
  several: ['sev', 'er', 'al'],
  describe: ['de', 'scribe'],
  wherever: ['wher', 'ev', 'er'],
  decorate: ['dec', 'o', 'rate'],
  apartment: ['a', 'part', 'ment'],
  perhaps: ['per', 'haps'],
  balcony: ['bal', 'co', 'ny'],
  // U3
  compare: ['com', 'pare'],
  outgoing: ['out', 'go', 'ing'],
  'hard-working': ['hard', 'work', 'ing'],
  perform: ['per', 'form'],
  solve: ['solve'],
  attend: ['at', 'tend'],
  besides: ['be', 'sides'],
  appearance: ['ap', 'pear', 'ance'],
  personality: ['per', 'son', 'al', 'i', 'ty'],
  strength: ['strength'],
  population: ['pop', 'u', 'la', 'tion'],
  average: ['av', 'er', 'age'],
  difference: ['dif', 'fer', 'ence'],
  humour: ['hu', 'mour'],
  honest: ['hon', 'est'],
  expect: ['ex', 'pect'],
  situation: ['sit', 'u', 'a', 'tion'],
  friendship: ['friend', 'ship'],
  // U4
  bamboo: ['bam', 'boo'],
  actually: ['ac', 'tu', 'al', 'ly'],
  appear: ['ap', 'pear'],
  weigh: ['weigh'],
  connect: ['con', 'nect'],
  without: ['with', 'out'],
  imagine: ['im', 'ag', 'ine'],
  disappointed: ['dis', 'ap', 'point', 'ed'],
  planet: ['plan', 'et'],
  store: ['store'],
  ecosystem: ['e', 'co', 'sys', 'tem'],
  protect: ['pro', 'tect'],
  importance: ['im', 'por', 'tance'],
  climate: ['cli', 'mate'],
  except: ['ex', 'cept'],
  lively: ['live', 'ly'],
  pollination: ['pol', 'li', 'na', 'tion'],
  tiny: ['ti', 'ny'],
  // U5
  mix: ['mix'],
  bake: ['bake'],
  boil: ['boil'],
  pour: ['pour'],
  heat: ['heat'],
  simple: ['sim', 'ple'],
  ingredient: ['in', 'gre', 'di', 'ent'],
  instruction: ['in', 'struc', 'tion'],
  mess: ['mess'],
  memory: ['mem', 'o', 'ry'],
  visible: ['vis', 'i', 'ble'],
  recipe: ['rec', 'i', 'pe'],
  fill: ['fill'],
  university: ['u', 'ni', 'ver', 'si', 'ty'],
  sweetness: ['sweet', 'ness'],
  separate: ['sep', 'a', 'rate'],
  yourself: ['your', 'self'],
  // U6
  engineer: ['en', 'gi', 'neer'],
  designer: ['de', 'sign', 'er'],
  confidence: ['con', 'fi', 'dence'],
  resolution: ['res', 'o', 'lu', 'tion'],
  physical: ['phys', 'i', 'cal'],
  energetic: ['en', 'er', 'get', 'ic'],
  relationship: ['re', 'la', 'tion', 'ship'],
  achieve: ['a', 'chieve'],
  organized: ['or', 'ga', 'nized'],
  wisely: ['wise', 'ly'],
  essay: ['es', 'say'],
  fail: ['fail'],
  form: ['form'],
  athlete: ['ath', 'lete'],
  musician: ['mu', 'si', 'cian'],
  // U7
  prediction: ['pre', 'dic', 'tion'],
  technology: ['tech', 'nol', 'o', 'gy'],
  pollution: ['pol', 'lu', 'tion'],
  environment: ['en', 'vi', 'ron', 'ment'],
  positive: ['pos', 'i', 'tive'],
  challenge: ['chal', 'lenge'],
  replace: ['re', 'place'],
  creativity: ['cre', 'a', 'tiv', 'i', 'ty'],
  efficient: ['ef', 'fi', 'cient'],
  disappear: ['dis', 'ap', 'pear'],
  medical: ['med', 'i', 'cal'],
  influence: ['in', 'flu', 'ence'],
  develop: ['de', 'vel', 'op'],
  valuable: ['val', 'u', 'a', 'ble'],
  impossible: ['im', 'pos', 'si', 'ble'],
  education: ['ed', 'u', 'ca', 'tion'],
  // U8
  communicate: ['com', 'mu', 'ni', 'cate'],
  argue: ['ar', 'gue'],
  prefer: ['pre', 'fer'],
  calm: ['calm'],
  nervous: ['ner', 'vous'],
  stranger: ['stran', 'ger'],
  continue: ['con', 'tin', 'ue'],
  impolite: ['im', 'po', 'lite'],
  sincere: ['sin', 'cere'],
  pretend: ['pre', 'tend'],
  offer: ['of', 'fer'],
  opportunity: ['op', 'por', 'tu', 'ni', 'ty'],
  benefit: ['ben', 'e', 'fit'],
  reply: ['re', 'ply'],
  honour: ['hon', 'our'],
  patient: ['pa', 'tient'],
  // Additional long words from expanded 2025 New PEP Grade 8A (Units 1-8)
  scenery: ['sce', 'ne', 'ry'],
  something: ['some', 'thing'],
  everyone: ['ev', 'ery', 'one'],
  anything: ['an', 'y', 'thing'],
  nothing: ['noth', 'ing'],
  somewhere: ['some', 'where'],
  rainbow: ['rain', 'bow'],
  sunlight: ['sun', 'light'],
  regularly: ['reg', 'u', 'lar', 'ly'],
  accident: ['ac', 'ci', 'dent'],
  butterfly: ['but', 'ter', 'fly'],
  congratulation: ['con', 'grat', 'u', 'la', 'tion'],
  delicious: ['de', 'li', 'cious'],
  dictionary: ['dic', 'tio', 'na', 'ry'],
  electricity: ['e', 'lec', 'tric', 'i', 'ty'],
  experience: ['ex', 'pe', 'ri', 'ence'],
  government: ['gov', 'ern', 'ment'],
  hometown: ['home', 'town'],
  immediately: ['im', 'me', 'di', 'ate', 'ly'],
  independence: ['in', 'de', 'pen', 'dence'],
  information: ['in', 'for', 'ma', 'tion'],
  interesting: ['in', 'ter', 'est', 'ing'],
  invitation: ['in', 'vi', 'ta', 'tion'],
  literature: ['lit', 'er', 'a', 'ture'],
  magazine: ['mag', 'a', 'zine'],
  medicine: ['med', 'i', 'cine'],
  misunderstanding: ['mis', 'un', 'der', 'stand', 'ing'],
  necessary: ['nec', 'es', 'sa', 'ry'],
  newspaper: ['news', 'pa', 'per'],
  personal: ['per', 'son', 'al'],
  photographer: ['pho', 'tog', 'ra', 'pher'],
  pineapple: ['pine', 'ap', 'ple'],
  preparation: ['prep', 'a', 'ra', 'tion'],
  professional: ['pro', 'fes', 'sion', 'al'],
  pronunciation: ['pro', 'nun', 'ci', 'a', 'tion'],
  responsibility: ['re', 'spon', 'si', 'bil', 'i', 'ty'],
  restaurant: ['res', 'tau', 'rant'],
  sandwich: ['sand', 'wich'],
  scientist: ['sci', 'en', 'tist'],
  secretary: ['sec', 're', 'ta', 'ry'],
  similar: ['sim', 'i', 'lar'],
  strawberry: ['straw', 'ber', 'ry'],
  successful: ['suc', 'cess', 'ful'],
  supermarket: ['su', 'per', 'mar', 'ket'],
  temperature: ['tem', 'per', 'a', 'ture'],
  thousand: ['thou', 'sand'],
  together: ['to', 'geth', 'er'],
  traditional: ['tra', 'di', 'tion', 'al'],
  umbrella: ['um', 'brel', 'la'],
  understand: ['un', 'der', 'stand'],
  unfortunately: ['un', 'for', 'tu', 'nate', 'ly'],
  vegetable: ['veg', 'e', 'ta', 'ble'],
  volunteer: ['vol', 'un', 'teer'],
  watermelon: ['wa', 'ter', 'mel', 'on'],
  wonderful: ['won', 'der', 'ful'],
  yesterday: ['yes', 'ter', 'day'],
};

const VOWEL_GROUP = /[aeiouy]+/gi;

function fallbackSyllabify(word: string): string[] {
  if (word.length <= 5) return [word];
  const lower = word.toLowerCase();
  const vowelMatches = [...lower.matchAll(VOWEL_GROUP)];
  // Exclude trailing silent 'e' (unless word ends in consonant + 'le')
  const effective = vowelMatches.filter((m, idx) => {
    const isLast = idx === vowelMatches.length - 1;
    if (isLast && m[0] === 'e' && (m.index ?? 0) === lower.length - 1 && !/[^aeiou]le$/.test(lower)) {
      return false;
    }
    return true;
  });
  if (effective.length <= 1) return [word];

  const cuts: number[] = [];
  for (let i = 0; i < effective.length - 1; i++) {
    const currEnd = (effective[i].index ?? 0) + effective[i][0].length;
    const nextStart = effective[i + 1].index ?? 0;
    const gap = nextStart - currEnd;
    if (gap <= 1) {
      cuts.push(currEnd);
    } else {
      const cluster = lower.slice(currEnd, nextStart);
      if (['ch', 'sh', 'th', 'ph', 'wh', 'tr', 'dr', 'pr', 'br', 'cr', 'gr', 'pl', 'bl', 'cl', 'fl', 'st'].includes(cluster)) {
        cuts.push(currEnd);
      } else {
        cuts.push(currEnd + Math.floor(gap / 2));
      }
    }
  }

  const parts: string[] = [];
  let prev = 0;
  for (const cut of cuts) {
    if (cut - prev >= 2 && word.length - cut >= 2) {
      parts.push(word.slice(prev, cut));
      prev = cut;
    }
  }
  parts.push(word.slice(prev));
  return parts.length > 0 ? parts : [word];
}

export function splitSyllables(word: string): string[] {
  const clean = word.trim();
  const mapped = DICTIONARY_SYLLABLES[clean.toLowerCase()];
  if (mapped) return mapped;
  if (clean.includes(' ')) return clean.split(' ');
  if (clean.includes('-')) return clean.split('-');
  return fallbackSyllabify(clean);
}
