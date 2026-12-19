import type { DeltaMapId, DeltaWeatherId } from '../data/battlefieldMaps';

// ============================================================================
// APEX NOVA ACADEMY — 100% APPLE KIDS 9+ & US/UK SCHOOL-SAFE SCI-FI CATALOG
// Zero realistic firearms · Zero military violence · 100% original IP
// ============================================================================

export type NovaCasterCategory =
  | 'pulse'
  | 'paint_burst'
  | 'scatter'
  | 'precision'
  | 'light_bow'
  | 'orbital_beam';

export type NovaCasterRarity =
  | 'standard'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'celestial';

export type NovaSoundCue = 'prismPulse' | 'paintBurst' | 'beamLockChime';

export type NovaSubjectSynergy =
  | 'cambridge_esl'
  | 'common_core_math'
  | 'us_ela'
  | 'mandarin_spanish'
  | 'all';

export interface NovaCasterCategoryMeta {
  id: NovaCasterCategory;
  label: string;
  icon: string;
}

export const NOVA_CASTER_CATEGORIES: NovaCasterCategoryMeta[] = [
  { id: 'pulse', label: 'Pulse Casters', icon: '⚡' },
  { id: 'paint_burst', label: 'Paint-Burst', icon: '🎨' },
  { id: 'scatter', label: 'Prism Scatter', icon: '☀️' },
  { id: 'precision', label: 'Optic Beams', icon: '🔭' },
  { id: 'light_bow', label: 'Light Bows', icon: '🏹' },
  { id: 'orbital_beam', label: 'Orbital Cores', icon: '🌌' },
];

export const NOVA_RARITY_META: Record<
  NovaCasterRarity,
  { label: string; color: string; bg: string; order: number }
> = {
  standard: { label: 'Standard', color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', order: 0 },
  uncommon: { label: 'Uncommon', color: '#34d399', bg: 'rgba(52,211,153,0.18)', order: 1 },
  rare: { label: 'Rare', color: '#38bdf8', bg: 'rgba(56,189,248,0.18)', order: 2 },
  epic: { label: 'Epic', color: '#c084fc', bg: 'rgba(192,132,252,0.2)', order: 3 },
  legendary: { label: 'Legendary', color: '#facc15', bg: 'rgba(250,204,21,0.22)', order: 4 },
  mythic: { label: 'Mythic', color: '#fb7185', bg: 'rgba(251,113,133,0.24)', order: 5 },
  celestial: {
    label: 'Celestial',
    color: '#fef08a',
    bg: 'linear-gradient(135deg, rgba(254,240,138,0.28), rgba(56,189,248,0.24))',
    order: 6,
  },
};

export interface NovaCasterSpec {
  id: string;
  code: string;
  name: string;
  category: NovaCasterCategory;
  categoryLabel: string;
  rarity: NovaCasterRarity;
  primaryHex: string;
  beamHex: string;
  accentHex: number;
  icon: string;
  soundCue: NovaSoundCue;
  beamCount: number;
  energyCapacity: number;
  innovationTag: string;
  passiveTitle: string;
  passiveDesc: string;
  subjectSynergy: NovaSubjectSynergy;
  unlockMinSolved: number;
  unlockMinMasteryPct: number;
  unlockLabel: string;
  /** Non-violent Sci-Fi safety badge for Parent Gate & Apple Kids 9+ transparency. */
  kidSafeNote: string;
}

export const NOVA_CASTERS: NovaCasterSpec[] = [
  {
    id: 'nova-prism-01',
    code: 'NP-01',
    name: 'Nova Prism Blaster',
    category: 'pulse',
    categoryLabel: 'Pulse Casters',
    rarity: 'standard',
    primaryHex: '#38bdf8',
    beamHex: '#7dd3fc',
    accentHex: 0x38bdf8,
    icon: '💎',
    soundCue: 'prismPulse',
    beamCount: 1,
    energyCapacity: 24,
    innovationTag: 'Core Prism',
    passiveTitle: 'Core Calibration',
    passiveDesc: 'Every correct answer adds +10% bonus prism energy to charge your arena shield.',
    subjectSynergy: 'all',
    unlockMinSolved: 0,
    unlockMinMasteryPct: 0,
    unlockLabel: 'Starter Academy Gear',
    kidSafeNote: 'Pure crystal light beam · Zero realistic firearm geometry',
  },
  {
    id: 'nova-aero-paint',
    code: 'AP-02',
    name: 'Aero Paint-Burst Launcher',
    category: 'paint_burst',
    categoryLabel: 'Paint-Burst',
    rarity: 'uncommon',
    primaryHex: '#f472b6',
    beamHex: '#f9a8d4',
    accentHex: 0xf472b6,
    icon: '🎨',
    soundCue: 'paintBurst',
    beamCount: 3,
    energyCapacity: 28,
    innovationTag: 'Color Splash',
    passiveTitle: 'Splash Hint',
    passiveDesc: 'A 3-answer streak splashes neon paint onto 1 distractor option for quick elimination.',
    subjectSynergy: 'all',
    unlockMinSolved: 6,
    unlockMinMasteryPct: 70,
    unlockLabel: 'Solve 6 Challenges · ≥70% Mastery',
    kidSafeNote: 'Playful neon ink-droplet bursts · Kid-friendly arcade feel',
  },
  {
    id: 'nova-sonic-wave',
    code: 'SW-03',
    name: 'Sonic Wave Pulse-Emitter',
    category: 'pulse',
    categoryLabel: 'Pulse Casters',
    rarity: 'uncommon',
    primaryHex: '#22d3ee',
    beamHex: '#67e8f9',
    accentHex: 0x22d3ee,
    icon: '🔊',
    soundCue: 'prismPulse',
    beamCount: 2,
    energyCapacity: 34,
    innovationTag: 'Audio Sync',
    passiveTitle: 'Vocab Resonance',
    passiveDesc: 'Cambridge ESL & listening solves amplify side equalizer rings for +25% pulse speed.',
    subjectSynergy: 'cambridge_esl',
    unlockMinSolved: 10,
    unlockMinMasteryPct: 75,
    unlockLabel: 'Solve 10 Challenges · ≥75% Mastery',
    kidSafeNote: 'Harmonic soundwave emitter · Syncs with English audio',
  },
  {
    id: 'nova-chroma-sprayer',
    code: 'CS-04',
    name: 'Chroma Splash Emitter',
    category: 'paint_burst',
    categoryLabel: 'Paint-Burst',
    rarity: 'rare',
    primaryHex: '#a855f7',
    beamHex: '#d8b4fe',
    accentHex: 0xa855f7,
    icon: '🌈',
    soundCue: 'paintBurst',
    beamCount: 4,
    energyCapacity: 36,
    innovationTag: 'Dual Nozzle',
    passiveTitle: 'Root Palette',
    passiveDesc: 'Greek & Latin root matches coat Holo-Bots in starlight foam, slowing barrier regen.',
    subjectSynergy: 'us_ela',
    unlockMinSolved: 14,
    unlockMinMasteryPct: 75,
    unlockLabel: 'Solve 14 Challenges · ≥75% Mastery',
    kidSafeNote: 'Colorful foam-paint stream · Zero realistic elements',
  },
  {
    id: 'nova-solar-scatter',
    code: 'SF-05',
    name: 'Solar Flare Scatter-Beam',
    category: 'scatter',
    categoryLabel: 'Prism Scatter',
    rarity: 'rare',
    primaryHex: '#f59e0b',
    beamHex: '#fde047',
    accentHex: 0xf59e0b,
    icon: '☀️',
    soundCue: 'prismPulse',
    beamCount: 5,
    energyCapacity: 20,
    innovationTag: '5-Ray Prism',
    passiveTitle: 'Logic Shield-Break',
    passiveDesc: '5-ray sunlight fan dissolves Barrier Prism-Bot hex shields 2× faster on Math ratios.',
    subjectSynergy: 'common_core_math',
    unlockMinSolved: 18,
    unlockMinMasteryPct: 80,
    unlockLabel: 'Solve 18 Challenges · ≥80% Mastery',
    kidSafeNote: 'Warm golden sunbeam fan · Pure light optics',
  },
  {
    id: 'nova-echo-arc',
    code: 'EA-06',
    name: 'Echo Harmonic Caster',
    category: 'pulse',
    categoryLabel: 'Pulse Casters',
    rarity: 'rare',
    primaryHex: '#10b981',
    beamHex: '#6ee7b7',
    accentHex: 0x10b981,
    icon: '🎵',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 30,
    innovationTag: 'Tone Wave',
    passiveTitle: 'Language Harmony',
    passiveDesc: 'Mandarin Pinyin & Spanish dialogue solves generate +20% bonus combo crystals.',
    subjectSynergy: 'mandarin_spanish',
    unlockMinSolved: 24,
    unlockMinMasteryPct: 80,
    unlockLabel: 'Solve 24 Challenges · ≥80% Mastery',
    kidSafeNote: 'Musical crystal pulse wave · Promotes phonetic mastery',
  },
  {
    id: 'nova-photon-fan',
    code: 'PF-07',
    name: 'Photon Prism Spreader',
    category: 'scatter',
    categoryLabel: 'Prism Scatter',
    rarity: 'epic',
    primaryHex: '#06b6d4',
    beamHex: '#a5f3fc',
    accentHex: 0x06b6d4,
    icon: '💠',
    soundCue: 'prismPulse',
    beamCount: 5,
    energyCapacity: 26,
    innovationTag: 'Refract Array',
    passiveTitle: 'Multi-Bot Sweep',
    passiveDesc: 'Rapid solves refract across 2 Scout Hover-Bots simultaneously with crystal chimes.',
    subjectSynergy: 'all',
    unlockMinSolved: 30,
    unlockMinMasteryPct: 82,
    unlockLabel: 'Solve 30 Challenges · ≥82% Mastery',
    kidSafeNote: 'Geometric refraction prism · Educational optics theme',
  },
  {
    id: 'nova-cryo-lens',
    code: 'CL-08',
    name: 'Cryo-Lens Precision Beam',
    category: 'precision',
    categoryLabel: 'Optic Beams',
    rarity: 'epic',
    primaryHex: '#60a5fa',
    beamHex: '#bfdbfe',
    accentHex: 0x60a5fa,
    icon: '❄️',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 16,
    innovationTag: 'Frost Focus',
    passiveTitle: 'Calm Time-Freeze',
    passiveDesc: 'Precision lens chills Holo-Bot countdown rings, granting +4s calm thinking time.',
    subjectSynergy: 'us_ela',
    unlockMinSolved: 36,
    unlockMinMasteryPct: 84,
    unlockLabel: 'Solve 36 Challenges · ≥84% Mastery',
    kidSafeNote: 'Ice-crystal telescope emitter · Zero realistic weaponry',
  },
  {
    id: 'nova-falcon-bow',
    code: 'FB-09',
    name: 'Falcon Light Bow',
    category: 'light_bow',
    categoryLabel: 'Light Bows',
    rarity: 'epic',
    primaryHex: '#2dd4bf',
    beamHex: '#99f6e4',
    accentHex: 0x2dd4bf,
    icon: '🏹',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 20,
    innovationTag: 'Hologram Arc',
    passiveTitle: 'Clue Trajectory',
    passiveDesc: 'Holographic energy arrows highlight key reading evidence clues on tricky passages.',
    subjectSynergy: 'cambridge_esl',
    unlockMinSolved: 42,
    unlockMinMasteryPct: 85,
    unlockLabel: 'Solve 42 Challenges · ≥85% Mastery',
    kidSafeNote: 'Futuristic cyan hologram light-bow · Fantasy-sport style',
  },
  {
    id: 'nova-aurora-bow',
    code: 'AB-10',
    name: 'Aurora Ribbon Light-Bow',
    category: 'light_bow',
    categoryLabel: 'Light Bows',
    rarity: 'legendary',
    primaryHex: '#34d399',
    beamHex: '#a7f3d0',
    accentHex: 0x34d399,
    icon: '🌠',
    soundCue: 'beamLockChime',
    beamCount: 2,
    energyCapacity: 24,
    innovationTag: 'Aurora Stream',
    passiveTitle: 'Polar Ribbon Chain',
    passiveDesc: 'Consecutive answers weave aurora ribbons that double Starlight Crystal rewards.',
    subjectSynergy: 'mandarin_spanish',
    unlockMinSolved: 50,
    unlockMinMasteryPct: 86,
    unlockLabel: 'Solve 50 Challenges · ≥86% Mastery',
    kidSafeNote: 'Northern lights energy ribbon bow · Cozy sci-fi magic',
  },
  {
    id: 'nova-starlight-blade',
    code: 'SB-11',
    name: 'Starlight Blade-Arc Caster',
    category: 'pulse',
    categoryLabel: 'Pulse Casters',
    rarity: 'legendary',
    primaryHex: '#facc15',
    beamHex: '#fef08a',
    accentHex: 0xfacc15,
    icon: '✨',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 32,
    innovationTag: 'Crescent Arc',
    passiveTitle: 'Starlight Crest Surge',
    passiveDesc: '3-streak unleashes a glowing crescent light arc & petal sparkle shattering Boss rings.',
    subjectSynergy: 'all',
    unlockMinSolved: 60,
    unlockMinMasteryPct: 88,
    unlockLabel: 'Solve 60 Challenges · ≥88% Mastery',
    kidSafeNote: 'Winged crystal prism emitter · Luminous starlight arc',
  },
  {
    id: 'nova-nebula-paint',
    code: 'NP-12',
    name: 'Nebula Star-Paint Cannon',
    category: 'paint_burst',
    categoryLabel: 'Paint-Burst',
    rarity: 'legendary',
    primaryHex: '#ec4899',
    beamHex: '#fbcfe8',
    accentHex: 0xec4899,
    icon: '🪐',
    soundCue: 'paintBurst',
    beamCount: 5,
    energyCapacity: 40,
    innovationTag: 'Cosmic Paint',
    passiveTitle: 'Galaxy Beacon',
    passiveDesc: 'Projects sparkling nebula paint orbs that reveal bonus weakpoint multipliers.',
    subjectSynergy: 'all',
    unlockMinSolved: 70,
    unlockMinMasteryPct: 88,
    unlockLabel: 'Solve 70 Challenges · ≥88% Mastery',
    kidSafeNote: 'Cosmic glitter paint-orb projector · Playful celebration FX',
  },
  {
    id: 'nova-chrono-beam',
    code: 'CB-13',
    name: 'Chrono-Optic Logic Beam',
    category: 'precision',
    categoryLabel: 'Optic Beams',
    rarity: 'mythic',
    primaryHex: '#fbbf24',
    beamHex: '#fde68a',
    accentHex: 0xfbbf24,
    icon: '⏱️',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 18,
    innovationTag: 'Math Turbo',
    passiveTitle: 'Math Speed-Boost',
    passiveDesc: 'Solving Common Core Math or AMC 8 puzzles under 8s doubles Mastery Progress.',
    subjectSynergy: 'common_core_math',
    unlockMinSolved: 82,
    unlockMinMasteryPct: 90,
    unlockLabel: 'Solve 82 Challenges · ≥90% Mastery',
    kidSafeNote: 'Golden astronomical astrolabe optic · Logic theme',
  },
  {
    id: 'nova-plasma-vortex',
    code: 'PV-14',
    name: 'Vortex Ring Scatter-Core',
    category: 'scatter',
    categoryLabel: 'Prism Scatter',
    rarity: 'mythic',
    primaryHex: '#818cf8',
    beamHex: '#c7d2fe',
    accentHex: 0x818cf8,
    icon: '🌀',
    soundCue: 'prismPulse',
    beamCount: 5,
    energyCapacity: 30,
    innovationTag: 'Spinning Ring',
    passiveTitle: 'Mistake Converter',
    passiveDesc: 'Every mastered review mistake charges a spinning light-ring wave for instant shield clears.',
    subjectSynergy: 'all',
    unlockMinSolved: 95,
    unlockMinMasteryPct: 90,
    unlockLabel: 'Solve 95 Challenges · ≥90% Mastery',
    kidSafeNote: 'Magnetic floating light-ring diffuser · Rewards mistake review',
  },
  {
    id: 'nova-orbit-gauss',
    code: 'OG-15',
    name: 'Orbit Gauss Rail-Beam',
    category: 'orbital_beam',
    categoryLabel: 'Orbital Cores',
    rarity: 'mythic',
    primaryHex: '#38bdf8',
    beamHex: '#e0f2fe',
    accentHex: 0x38bdf8,
    icon: '🛸',
    soundCue: 'beamLockChime',
    beamCount: 1,
    energyCapacity: 14,
    innovationTag: 'Flux Bridge',
    passiveTitle: 'Titan Piercer',
    passiveDesc: 'Twin magnetic light-bridge clears multi-layer Titan Core-Mech energy shields in one beam.',
    subjectSynergy: 'common_core_math',
    unlockMinSolved: 110,
    unlockMinMasteryPct: 90,
    unlockLabel: 'Solve 110 Challenges · ≥90% Mastery',
    kidSafeNote: 'Sci-fi physics accelerator beam · Zero realistic weaponry',
  },
  {
    id: 'nova-celestial-crest',
    code: 'CC-16',
    name: 'Celestial Star-Crest Scepter',
    category: 'orbital_beam',
    categoryLabel: 'Orbital Cores',
    rarity: 'celestial',
    primaryHex: '#fef08a',
    beamHex: '#7dd3fc',
    accentHex: 0xfef08a,
    icon: '👑',
    soundCue: 'beamLockChime',
    beamCount: 3,
    energyCapacity: 36,
    innovationTag: 'Starlight Crown',
    passiveTitle: 'Grand Scholar Resonance',
    passiveDesc: 'Crowned prism scepter grants +30% Nova Energy & constellation fireworks across all subjects.',
    subjectSynergy: 'all',
    unlockMinSolved: 130,
    unlockMinMasteryPct: 90,
    unlockLabel: 'Solve 130 Challenges · 90% Grand Mastery',
    kidSafeNote: 'Earned strictly by 90% scholarship mastery · Zero pay-to-win',
  },
];

// ============================================================================
// 5 KID-SAFE SCI-FI ORBITAL ARENAS & 5 WEATHER / AURORA LIGHTING MOODS
// ============================================================================

export type NovaArenaId =
  | 'azure_hydro_dome'
  | 'emerald_sky_garden'
  | 'starport_launchpad'
  | 'solar_canyon_outpost'
  | 'aurora_ice_station';

export type NovaWeatherMoodId =
  | 'orbital_daylight'
  | 'amber_twilight'
  | 'ion_shower'
  | 'solar_breeze'
  | 'polar_aurora';

export interface NovaArenaSpec {
  id: NovaArenaId;
  code: string;
  name: string;
  subtitle: string;
  icon: string;
  badgeColor: string;
  description: string;
  defaultMood: NovaWeatherMoodId;
  linkedMapId: DeltaMapId;
  recommendedPhase: 1 | 2 | 3 | 4 | 5;
}

export const NOVA_ARENAS: NovaArenaSpec[] = [
  {
    id: 'azure_hydro_dome',
    code: 'AHD-01',
    name: 'Azure Hydro-Dome',
    subtitle: 'Crystal Waterfalls & Solar Turbine Deck',
    icon: '🌊',
    badgeColor: '#38bdf8',
    description: 'Sunlit orbital hydro-engineering dome with turquoise spillways and glowing beacon decks.',
    defaultMood: 'orbital_daylight',
    linkedMapId: 'zero_dam',
    recommendedPhase: 1,
  },
  {
    id: 'emerald_sky_garden',
    code: 'ESG-02',
    name: 'Emerald Sky-Garden',
    subtitle: 'Botanical Terraces & Observatory Dome',
    icon: '🌿',
    badgeColor: '#34d399',
    description: 'Floating hillside conservatory with arched walkways, cypress terraces, and telemetry dishes.',
    defaultMood: 'amber_twilight',
    linkedMapId: 'layali_grove',
    recommendedPhase: 2,
  },
  {
    id: 'starport_launchpad',
    code: 'SLP-03',
    name: 'Starport Launchpad',
    subtitle: 'Orbital Rocket Gantry & Glass Control Tower',
    icon: '🚀',
    badgeColor: '#818cf8',
    description: 'Futuristic aerospace launch campus with illuminated cyan taxiways and satellite relays.',
    defaultMood: 'orbital_daylight',
    linkedMapId: 'space_city',
    recommendedPhase: 3,
  },
  {
    id: 'solar_canyon_outpost',
    code: 'SCO-04',
    name: 'Solar Canyon Outpost',
    subtitle: 'Golden Sandstone Arches & Solar Mirrors',
    icon: '🏜️',
    badgeColor: '#f59e0b',
    description: 'Warm sandstone academy citadel powered by parabolic solar arrays overlooking golden dunes.',
    defaultMood: 'solar_breeze',
    linkedMapId: 'brakkesh',
    recommendedPhase: 4,
  },
  {
    id: 'aurora_ice_station',
    code: 'AIS-05',
    name: 'Aurora Ice Station',
    subtitle: 'Polar Geodesic Domes & Northern Lights',
    icon: '❄️',
    badgeColor: '#22d3ee',
    description: 'High-latitude arctic science observatory glowing beneath emerald-cyan aurora ribbons.',
    defaultMood: 'polar_aurora',
    linkedMapId: 'arctic_outpost',
    recommendedPhase: 5,
  },
];

export interface NovaWeatherMoodSpec {
  id: NovaWeatherMoodId;
  name: string;
  icon: string;
  accentHex: string;
  description: string;
  linkedWeatherId: DeltaWeatherId;
}

export const NOVA_WEATHER_MOODS: NovaWeatherMoodSpec[] = [
  {
    id: 'orbital_daylight',
    name: 'Orbital Daylight',
    icon: '☀️',
    accentHex: '#38bdf8',
    description: 'Crisp blue skies, bright horizon light, and gentle floating sun motes.',
    linkedWeatherId: 'clear_day',
  },
  {
    id: 'amber_twilight',
    name: 'Amber Twilight',
    icon: '🌇',
    accentHex: '#fb923c',
    description: 'Warm sunset amber clouds and soft violet horizon reflections.',
    linkedWeatherId: 'golden_dusk',
  },
  {
    id: 'ion_shower',
    name: 'Ion Rain Shower',
    icon: '🌧️',
    accentHex: '#60a5fa',
    description: 'Shimmering blue rain streaks reflecting cleanly off wet arena decks.',
    linkedWeatherId: 'storm_rain',
  },
  {
    id: 'solar_breeze',
    name: 'Solar Dust Breeze',
    icon: '🌬️',
    accentHex: '#f59e0b',
    description: 'Golden desert star-dust drifting gracefully across sunlit canyon walls.',
    linkedWeatherId: 'sandstorm',
  },
  {
    id: 'polar_aurora',
    name: 'Polar Aurora Night',
    icon: '🌌',
    accentHex: '#34d399',
    description: 'Dancing northern lights ribbons and soft drifting crystalline snow.',
    linkedWeatherId: 'blizzard_night',
  },
];

// ============================================================================
// 5 NON-VIOLENT HOLO-BOT DRONE TARGETS (100% KID-SAFE SCI-FI TRAINING BOTS!)
// ============================================================================

export type NovaHoloBotId =
  | 'scout_hover_bot'
  | 'barrier_prism_bot'
  | 'laser_beacon_bot'
  | 'titan_core_mech'
  | 'nova_commander_ai';

export interface NovaHoloBotSpec {
  id: NovaHoloBotId;
  name: string;
  roleTag: string;
  icon: string;
  accentHex: string;
  shieldLayers: number;
  studyTip: string;
  rewardStars: number;
}

export const NOVA_HOLO_BOTS: NovaHoloBotSpec[] = [
  {
    id: 'scout_hover_bot',
    name: 'Scout Hover-Bot',
    roleTag: 'Speed Quiz Drone',
    icon: '🛸',
    accentHex: '#38bdf8',
    shieldLayers: 1,
    studyTip: 'Fast floating quad-orb — lock onto its glowing sensor core with quick recall!',
    rewardStars: 30,
  },
  {
    id: 'barrier_prism_bot',
    name: 'Barrier Prism-Bot',
    roleTag: 'Hex Shield Bot',
    icon: '🛡️',
    accentHex: '#34d399',
    shieldLayers: 2,
    studyTip: 'Projects a translucent quiz prism — solve grammar/math ratios to dissolve its barrier!',
    rewardStars: 45,
  },
  {
    id: 'laser_beacon_bot',
    name: 'Laser-Beacon Bot',
    roleTag: 'Focus Timing Bot',
    icon: '📡',
    accentHex: '#f59e0b',
    shieldLayers: 2,
    studyTip: 'Projects a bright scanline before pulsing — answer accurately to intercept its signal!',
    rewardStars: 55,
  },
  {
    id: 'titan_core_mech',
    name: 'Titan Core-Mech',
    roleTag: 'Multi-Step Guardian',
    icon: '🤖',
    accentHex: '#c084fc',
    shieldLayers: 3,
    studyTip: 'Armored hologram mech with orbiting energy rings — chain 3 solves to deactivate its core!',
    rewardStars: 85,
  },
  {
    id: 'nova_commander_ai',
    name: 'Nova Commander AI',
    roleTag: '90% Mastery Boss',
    icon: '👑',
    accentHex: '#facc15',
    shieldLayers: 4,
    studyTip: 'Academy exam proctor hologram with twin crystal pylons — pass 90% mastery to clear the phase!',
    rewardStars: 150,
  },
];

// ============================================================================
// LOOKUP & LEARNING-MILESTONE UNLOCK HELPERS
// ============================================================================

export function getNovaCasterById(id?: string): NovaCasterSpec {
  return NOVA_CASTERS.find((c) => c.id === id) || NOVA_CASTERS[0];
}

export function getNovaArenaById(id?: string): NovaArenaSpec {
  return NOVA_ARENAS.find((a) => a.id === id) || NOVA_ARENAS[0];
}

export function getNovaWeatherMoodById(id?: string): NovaWeatherMoodSpec {
  return NOVA_WEATHER_MOODS.find((w) => w.id === id) || NOVA_WEATHER_MOODS[0];
}

export function getNovaHoloBotById(id?: string): NovaHoloBotSpec {
  return NOVA_HOLO_BOTS.find((b) => b.id === id) || NOVA_HOLO_BOTS[0];
}

export interface NovaCasterUnlockStatus {
  unlocked: boolean;
  progressPct: number;
  missingText: string;
}

/**
 * Evaluates fair, 100% learning-gated unlock status for any Sci-Fi Nova Caster.
 * Zero pay-to-win shortcuts: every advanced caster is earned through genuine mastery!
 */
export function evaluateNovaCasterUnlock(
  caster: NovaCasterSpec,
  solvedCount: number,
  masteryPct: number
): NovaCasterUnlockStatus {
  if (caster.unlockMinSolved <= 0 && caster.unlockMinMasteryPct <= 0) {
    return { unlocked: true, progressPct: 100, missingText: '' };
  }
  const solvedMet = solvedCount >= caster.unlockMinSolved;
  const masteryMet = masteryPct >= caster.unlockMinMasteryPct;
  const unlocked = solvedMet && masteryMet;

  const solvedFrac =
    caster.unlockMinSolved > 0 ? Math.min(1, solvedCount / caster.unlockMinSolved) : 1;
  const masteryFrac =
    caster.unlockMinMasteryPct > 0 ? Math.min(1, masteryPct / caster.unlockMinMasteryPct) : 1;
  const progressPct = unlocked ? 100 : Math.round(((solvedFrac + masteryFrac) / 2) * 100);

  const missing: string[] = [];
  if (!solvedMet) missing.push(`${solvedCount}/${caster.unlockMinSolved} solved`);
  if (!masteryMet) missing.push(`${masteryPct}%/${caster.unlockMinMasteryPct}% mastery`);

  return {
    unlocked,
    progressPct,
    missingText: missing.join(' · '),
  };
}
