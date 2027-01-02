import type { DeltaMapId, DeltaVehicleId, DeltaWeatherId } from './battlefieldMaps';
import { VOCAB_LIST } from './vocab';
import type { SectorId, VocabWord } from '../types/game';
import type { EnemyArchetypeId } from '../game3d/enemyModels3D';

// ============================================================================
// IMPLICIT LEARNING WORLD ENGINE
// Connects every 3D scene, weather, vehicle, prop/object, attack item, enemy,
// character mood, and friendly NPC dialogue to natural, zero-friction English
// clues & active-unit vocabulary so students absorb knowledge effortlessly.
// ============================================================================

export type AmbientClueCategory =
  | 'scene'
  | 'mood'
  | 'prop'
  | 'gadget'
  | 'enemy'
  | 'vehicle'
  | 'npc_clue'
  | 'house';

export interface AmbientLearningClue {
  category: AmbientClueCategory;
  categoryLabel: string;
  termEn: string;
  termZh: string;
  phonetic?: string;
  sentenceEn: string;
  sentenceZh: string;
  tip?: string;
  accentHex: string;
}

export type CharacterMoodId =
  | 'curious'
  | 'excited'
  | 'confident'
  | 'calm'
  | 'nervous'
  | 'relieved';

export interface CharacterMoodSpec {
  id: CharacterMoodId;
  en: string;
  zh: string;
  phonetic: string;
  accentHex: string;
  sentenceEn: string;
  sentenceZh: string;
  tip: string;
}

export const CHARACTER_MOODS: Record<CharacterMoodId, CharacterMoodSpec> = {
  curious: {
    id: 'curious',
    en: 'Curious',
    zh: '好奇探索',
    phonetic: '/ˈkjʊəriəs/',
    accentHex: '#38bdf8',
    sentenceEn: 'I feel curious about what supplies are hidden inside each house.',
    sentenceZh: '我很好奇每栋房区里藏着什么物资。',
    tip: '固定搭配：be curious about...（对……感到好奇）。',
  },
  excited: {
    id: 'excited',
    en: 'Excited',
    zh: '兴奋激昂',
    phonetic: '/ɪkˈsaɪtɪd/',
    accentHex: '#f59e0b',
    sentenceEn: 'I am so excited to drive across the map and collect new gear!',
    sentenceZh: '驾车穿越战区并收集新装备，我感到无比兴奋！',
    tip: '常考辨析：人感到兴奋用 excited (-ed)，事情令人兴奋用 exciting (-ing)！',
  },
  confident: {
    id: 'confident',
    en: 'Confident',
    zh: '自信从容',
    phonetic: '/ˈkɒnfɪdənt/',
    accentHex: '#10b981',
    sentenceEn: 'Stay confident — every word clue makes you stronger!',
    sentenceZh: '保持自信——每一条线索都会让你变得更强！',
    tip: '形容词 confident（自信的），名词 confidence（信心）。',
  },
  calm: {
    id: 'calm',
    en: 'Calm',
    zh: '冷静专注',
    phonetic: '/kɑːm/',
    accentHex: '#2dd4bf',
    sentenceEn: 'Keep calm and scan the surroundings before entering the house.',
    sentenceZh: '保持冷静，进房前先侦察周围环境。',
    tip: '短语 keep calm / calm down（保持冷静），字母 l 不发音！',
  },
  nervous: {
    id: 'nervous',
    en: 'Nervous',
    zh: '略感紧张',
    phonetic: '/ˈnɜːvəs/',
    accentHex: '#fb7185',
    sentenceEn: 'Do not feel nervous — use a first-aid kit or smoke cover right away!',
    sentenceZh: '别紧张——立刻使用急救包或烟雾弹掩护！',
    tip: 'feel nervous（感到紧张），常用 take a deep breath 来缓解。',
  },
  relieved: {
    id: 'relieved',
    en: 'Relieved',
    zh: '安心放松',
    phonetic: '/rɪˈliːvd/',
    accentHex: '#34d399',
    sentenceEn: 'What a relief! I feel relieved now that my armor and health are full.',
    sentenceZh: '太安心了！护甲和生命都回满后我彻底放松下来。',
    tip: '形容词 relieved（感到宽慰的），名词 relief（安心；解脱）。',
  },
};

export interface WorldSceneTermSpec {
  en: string;
  zh: string;
  sentenceEn: string;
  sentenceZh: string;
}

export const MAP_BILINGUAL_CLUES: Record<DeltaMapId, WorldSceneTermSpec> = {
  brakkesh: {
    en: 'Ancient Desert',
    zh: '赤沙沙漠古城',
    sentenceEn: 'Warm wind sweeps across the ancient desert and sandstone towers.',
    sentenceZh: '热风掠过古老的沙漠与砂岩哨塔。',
  },
  vikendi_glacier: {
    en: 'Freezing Snowfield',
    zh: '极寒冰原雪地',
    sentenceEn: 'Tall snowy mountains surround the freezing snowfield.',
    sentenceZh: '高耸的雪山环绕着极寒冰原。',
  },
  arctic_outpost: {
    en: 'Arctic Research Station',
    zh: '极光雪原科研站',
    sentenceEn: 'Bright green aurora lights dance above the Arctic station.',
    sentenceZh: '绚丽的极光在极地科研站上空起舞。',
  },
  erangel_island: {
    en: 'Coastal Island',
    zh: '艾伦湾经典海岛',
    sentenceEn: 'We landed safely on the green coastal island to search six houses.',
    sentenceZh: '我们安全空降到苍翠的海岛上，准备搜刮六栋房区。',
  },
  sanhok_jungle: {
    en: 'Tropical Rainforest',
    zh: '萨诺秘境雨林',
    sentenceEn: 'Thick mist floats among the tall trees of the tropical rainforest.',
    sentenceZh: '浓雾漂浮在热带雨林的高大树冠之间。',
  },
  zero_dam: {
    en: 'Concrete Dam',
    zh: '沧澜水坝枢纽',
    sentenceEn: 'Heavy shipping containers line the road beside the concrete dam.',
    sentenceZh: '沉重的集装箱排列在混凝土大坝旁的道路两侧。',
  },
  layali_grove: {
    en: 'Hillside Villa',
    zh: '翠岭溪谷庄园',
    sentenceEn: 'A quiet stone villa overlooks the sunny valley below.',
    sentenceZh: '静谧的石砌庄园俯瞰着下方阳光明媚的溪谷。',
  },
  space_city: {
    en: 'Future Starport',
    zh: '星港科幻基地',
    sentenceEn: 'Shiny titanium hangars stand inside the futuristic starport.',
    sentenceZh: '闪亮的钛合金机库矗立在未来星港基地之中。',
  },
};

export const WEATHER_BILINGUAL_CLUES: Record<DeltaWeatherId, WorldSceneTermSpec> = {
  clear_day: {
    en: 'Clear & Sunny',
    zh: '晴空微光',
    sentenceEn: 'Under the clear sunny sky, we can spot every building clearly.',
    sentenceZh: '在晴朗的蓝天下，每栋建筑都清晰可见。',
  },
  golden_dusk: {
    en: 'Golden Sunset',
    zh: '黄昏余晖',
    sentenceEn: 'The golden sunset paints long shadows across the courtyard.',
    sentenceZh: '金色夕阳在广场上投下长长的影子。',
  },
  storm_rain: {
    en: 'Heavy Rainstorm',
    zh: '暴雨雷电',
    sentenceEn: 'Listen to the heavy rainstorm falling on the metal roof!',
    sentenceZh: '听，倾盆暴雨正敲打在金属屋顶上！',
  },
  sandstorm: {
    en: 'Golden Sandstorm',
    zh: '沙尘风暴',
    sentenceEn: 'Follow the glowing beacons to stay on track in the sandstorm.',
    sentenceZh: '在沙尘风暴中跟随发光信标，绝不会迷路。',
  },
  blizzard_night: {
    en: 'Snowy Blizzard',
    zh: '极夜风雪',
    sentenceEn: 'A snowy blizzard blows outside, so step inside a warm house!',
    sentenceZh: '屋外风雪交加，快步入温暖的房区搜刮吧！',
  },
  dense_fog: {
    en: 'Thick Fog',
    zh: '绝地浓雾',
    sentenceEn: 'Use your radar and compass to navigate through the thick fog.',
    sentenceZh: '借助雷达与指南针轻松穿越浓雾。',
  },
  aurora_night: {
    en: 'Northern Aurora',
    zh: '极光磁暴夜',
    sentenceEn: 'The colorful aurora lights up the peaceful polar night.',
    sentenceZh: '绚丽的极光点亮了静谧的极夜。',
  },
  emp_eclipse: {
    en: 'Solar Eclipse',
    zh: '电磁日蚀',
    sentenceEn: 'During the solar eclipse, glowing neon lights guide our path.',
    sentenceZh: '电磁日蚀之下，霓虹信标照亮我们的前进路线。',
  },
};

export const VEHICLE_BILINGUAL_CLUES: Record<DeltaVehicleId, WorldSceneTermSpec> = {
  none: {
    en: 'On Foot',
    zh: '轻装步行',
    sentenceEn: 'Moving on foot makes it easy to walk straight through doorways.',
    sentenceZh: '轻装步行可以轻松穿过每栋房区的大门。',
  },
  uaz_jeep: {
    en: 'Off-Road Jeep',
    zh: '战术越野吉普',
    sentenceEn: 'This sturdy off-road jeep drives smoothly over rough ground.',
    sentenceZh: '这辆结实的越野吉普在崎岖地面上行驶非常平稳。',
  },
  armored_buggy: {
    en: 'Desert Buggy',
    zh: '沙漠装甲突击车',
    sentenceEn: 'The fast desert buggy races across the sand in seconds!',
    sentenceZh: '高速沙漠突击车瞬间就能穿越整片沙地！',
  },
  snowmobile: {
    en: 'Arctic Snowmobile',
    zh: '极地雪地摩托',
    sentenceEn: 'An arctic snowmobile glides smoothly over deep white snow.',
    sentenceZh: '极地雪地摩托在厚厚白雪上轻快滑行。',
  },
  main_tank: {
    en: 'Heavy Tank',
    zh: '重装主战坦克',
    sentenceEn: 'Nothing can stop our heavy armored tank on the road!',
    sentenceZh: '重装主战坦克在战区大道上所向披靡！',
  },
  stealth_gunship: {
    en: 'Rescue Helicopter',
    zh: '黑鹰撤离直升机',
    sentenceEn: 'The rescue helicopter is waiting on the northern helipad!',
    sentenceZh: '撤离直升机正在北坪停机坪待命！',
  },
};

export const ENEMY_BILINGUAL_NAMES: Record<EnemyArchetypeId, { en: string; zh: string }> = {
  scout_drone: { en: 'Scout Drone', zh: '侦察无人机' },
  assault_trooper: { en: 'Guard Trooper', zh: '巡逻哨兵' },
  shield_breacher: { en: 'Shield Guard', zh: '防爆盾卫' },
  sniper_ghost: { en: 'Ghost Sniper', zh: '幽灵狙击手' },
  heavy_juggernaut: { en: 'Heavy Mech', zh: '重装机甲' },
  boss_commander: { en: 'Boss Commander', zh: '终圈首领' },
};

// ============================================================================
// INTERACTIVE 3D WORLD PROPS & OBJECTS (道具与场景物体 — 零压力拾取即学!)
// ============================================================================

export type WorldPropKind =
  | 'first_aid_kit'
  | 'armor_vest'
  | 'ammo_crate'
  | 'energy_drink'
  | 'compass'
  | 'intel_notebook';

export interface WorldPropSpawnSpec {
  id: string;
  kind: WorldPropKind;
  en: string;
  zh: string;
  phonetic: string;
  effectLabel: string;
  sentenceEn: string;
  sentenceZh: string;
  tip: string;
  accentHex: number;
  accentCss: string;
  x: number;
  z: number;
}

export const WORLD_PROP_SPAWNS: WorldPropSpawnSpec[] = [
  {
    id: 'prop-medkit-south',
    kind: 'first_aid_kit',
    en: 'First-Aid Kit',
    zh: '战地急救包',
    phonetic: '/ˌfɜːst ˈeɪd kɪt/',
    effectLabel: '生命 +35 · 心情转为安心',
    sentenceEn: 'This first-aid kit helped me recover my strength quickly.',
    sentenceZh: '这个急救包帮我迅速恢复了体力。',
    tip: '高频词组：first aid（急救）；recover（恢复）。',
    accentHex: 0x34d399,
    accentCss: '#34d399',
    x: -5.8,
    z: 11.8,
  },
  {
    id: 'prop-vest-east',
    kind: 'armor_vest',
    en: 'Armor Vest',
    zh: '防弹护甲衣',
    phonetic: '/ˈɑːmə vest/',
    effectLabel: '护甲 +40 · 防护升级',
    sentenceEn: 'Putting on a strong armor vest protects you from surprise hits.',
    sentenceZh: '穿上坚固的防弹衣可以保护你免受偷袭。',
    tip: '动词搭配：protect sb. from...（保护某人免受……）。',
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    x: 6.4,
    z: 9.8,
  },
  {
    id: 'prop-ammo-mid',
    kind: 'ammo_crate',
    en: 'Ammo Crate',
    zh: '军用弹药箱',
    phonetic: '/ˈæməʊ kreɪt/',
    effectLabel: '弹匣装满 · 道具冷却清零',
    sentenceEn: 'I opened a wooden ammo crate and refilled all my tactical gear.',
    sentenceZh: '我打开了木质弹药箱，把所有战术装备装满。',
    tip: 'crate 意为“条板箱/物资箱”，refill 表示“重新装满”。',
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
    x: -6.2,
    z: 1.5,
  },
  {
    id: 'prop-drink-mid',
    kind: 'energy_drink',
    en: 'Energy Drink',
    zh: '战术能量饮料',
    phonetic: '/ˈenədʒi drɪŋk/',
    effectLabel: '移速提升 18 秒 · 心情兴奋',
    sentenceEn: 'Drinking an energy drink makes me feel energetic and fast!',
    sentenceZh: '喝下一瓶能量饮料让我精力充沛、步伐飞快！',
    tip: '词族关联：energy (名词: 能量) → energetic (形容词: 精力充沛的)。',
    accentHex: 0x2dd4bf,
    accentCss: '#2dd4bf',
    x: 6.8,
    z: -1.8,
  },
  {
    id: 'prop-compass-north',
    kind: 'compass',
    en: 'Tactical Compass',
    zh: '战术指南针',
    phonetic: '/ˈkʌmpəs/',
    effectLabel: '声呐定位全部房区与敌军',
    sentenceEn: 'A reliable compass always points north and guides explorers home.',
    sentenceZh: '可靠的指南针永远指向北方，引导探索者前行。',
    tip: 'direction 方向词：north (北) / south (南) / east (东) / west (西)。',
    accentHex: 0xfbbf24,
    accentCss: '#fbbf24',
    x: -5.4,
    z: -10.4,
  },
  {
    id: 'prop-notebook-north',
    kind: 'intel_notebook',
    en: 'Field Notebook',
    zh: '战地情报笔记',
    phonetic: '/ˈnəʊtbʊk/',
    effectLabel: '解锁本单元解题秘籍线索',
    sentenceEn: 'Taking clear notes in a notebook helps us remember key grammar rules.',
    sentenceZh: '在笔记本上记清要点能帮我们牢记核心语法规则。',
    tip: '短语 take notes（做笔记）；remember to do（记得要做）。',
    accentHex: 0xf97316,
    accentCss: '#f97316',
    x: 5.2,
    z: -12.2,
  },
];

// ============================================================================
// TACTICAL ATTACK / SUPPORT ITEMS HOTBAR ([1] [2] [3] [4])
// ============================================================================

export type TacticalGadgetId = 'frag' | 'smoke' | 'recon' | 'medkit';

export interface TacticalGadgetSpec {
  id: TacticalGadgetId;
  keyNum: '1' | '2' | '3' | '4';
  en: string;
  shortEn: string;
  zh: string;
  shortZh: string;
  cooldownSec: number;
  accentHex: string;
  sentenceEn: string;
  sentenceZh: string;
  tip: string;
}

export const TACTICAL_GADGETS: TacticalGadgetSpec[] = [
  {
    id: 'frag',
    keyNum: '1',
    en: 'Frag Grenade',
    shortEn: 'Frag',
    zh: '破片手雷',
    shortZh: '手雷',
    cooldownSec: 8,
    accentHex: '#f97316',
    sentenceEn: 'Throw a frag grenade to clear nearby guards in one blast!',
    sentenceZh: '投掷一颗破片手雷，瞬间震慑前方守卫！',
    tip: '动词 throw（投掷，过去式 threw / 过去分词 thrown）。',
  },
  {
    id: 'smoke',
    keyNum: '2',
    en: 'Smoke Cover',
    shortEn: 'Smoke',
    zh: '战术烟雾弹',
    shortZh: '烟雾',
    cooldownSec: 10,
    accentHex: '#94a3b8',
    sentenceEn: 'White smoke spreads quickly and hides us safely from snipers.',
    sentenceZh: '白色烟雾迅速扩散，把我们安全隐藏起来。',
    tip: '动词 spread（扩散，三态同形 spread-spread-spread）与 hide（隐藏）。',
  },
  {
    id: 'recon',
    keyNum: '3',
    en: 'Sonar Scanner',
    shortEn: 'Sonar',
    zh: '声呐侦察波',
    shortZh: '声呐',
    cooldownSec: 9,
    accentHex: '#38bdf8',
    sentenceEn: 'Use the sonar scanner to discover hidden objects and enemy scouts.',
    sentenceZh: '开启声呐扫描，发现隐藏物资与巡逻敌军。',
    tip: '动词 discover（发现）→ 名词 discovery（发现）。',
  },
  {
    id: 'medkit',
    keyNum: '4',
    en: 'Quick Medkit',
    shortEn: 'Medkit',
    zh: '随身急救针',
    shortZh: '急救',
    cooldownSec: 10,
    accentHex: '#34d399',
    sentenceEn: 'Use the quick medkit whenever your health drops — stay safe!',
    sentenceZh: '血量下降时随时用急救针回满，稳稳吃鸡！',
    tip: '短语 stay safe / keep healthy（保持安全 / 保持健康）。',
  },
];

// ============================================================================
// UNIT-ALIGNED ENEMY WORD PACK & NPC IMPLICIT STUDY CLUES
// ============================================================================

export function pickUnitEnemyWords(sectorId: SectorId, count: number): VocabWord[] {
  const exact = VOCAB_LIST.filter((w) => w.sector === sectorId);
  const pool = exact.length >= count ? exact : [...exact, ...VOCAB_LIST];
  const out: VocabWord[] = [];
  const used = new Set<string>();
  for (let i = 0; i < pool.length && out.length < count; i++) {
    const w = pool[i];
    if (used.has(w.word.toLowerCase())) continue;
    used.add(w.word.toLowerCase());
    out.push(w);
  }
  return out;
}

export const HOUSE_IMPLICIT_STUDY_HINTS: Record<number, { title: string; en: string; zh: string }> = {
  0: {
    title: 'B1 声呐监听站线索',
    en: 'Listen for turning words like "but", "actually", and "instead" — the real answer often comes right after!',
    zh: '听力抓转折词 but / actually / instead，真正答案往往紧跟在转折后面！',
  },
  1: {
    title: 'B2 军械构装库线索',
    en: 'Remember: "-ed" describes how people feel (excited), while "-ing" describes things (exciting)!',
    zh: '语法口诀：-ed 修饰人（感到兴奋 excited），-ing 修饰事物（令人兴奋 exciting）！',
  },
  2: {
    title: 'B3 密文档案馆线索',
    en: 'In cloze tests, always read the sentence AFTER the blank for hidden context clues.',
    zh: '完形填空别只看空格前，空后的下一句常常藏着原词复现线索！',
  },
  3: {
    title: 'B4 指挥情报楼线索',
    en: 'Scan the questions first, then locate keywords (time, place, reason) directly in the passage.',
    zh: '阅读双篇先看题干关键词（时间/地点/原因），再回原文精准定位原句！',
  },
  4: {
    title: 'B5 工程维修站线索',
    en: 'Check tense markers like "yesterday / last week" (past) or "usually / every day" (present).',
    zh: '构装先找时间信号词：yesterday/last 用过去式，usually/every day 用一般现在时！',
  },
  5: {
    title: 'B6 电报撤离塔线索',
    en: 'Use linking words like "First, Besides, What a wonderful trip!" to make your writing shine.',
    zh: '战地电报加上衔接词 First / Besides 和感叹句收尾，表达立刻提档！',
  },
};
