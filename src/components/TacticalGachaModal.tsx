import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Layers,
  Volume2,
  X,
} from 'lucide-react';
import {
  DAILY_GACHA_KEY_CAP,
  GACHA_CATEGORY_META,
  GACHA_EX_PITY_THRESHOLD,
  GACHA_KEY_SHARDS_PER_KEY,
  GACHA_KEY_SOURCES,
  GACHA_RARITY_META,
  GACHA_RARITY_ORDER,
  GACHA_SHARDS_PER_KEY,
  GACHA_SR_PITY_THRESHOLD,
  GACHA_SSR_PITY_THRESHOLD,
  GACHA_UR_PITY_THRESHOLD,
  TACTICAL_GACHA_CARDS,
  craftKeyFromKeyShards,
  exchangeShardsForKey,
  forgeDeterministicCard,
  getDeterministicForgeKeyCost,
  getGachaCollectionStats,
  getNextDeterministicForgeCard,
  performGachaDraw,
  setFeaturedGachaCard,
  type GachaArtMotif,
  type GachaCardCategory,
  type GachaCardSpec,
  type GachaDrawOutcome,
  type GachaRarity,
  type TacticalGachaState,
} from '../data/tacticalGachaCards';
import {
  applyMpCopySanitization,
  isWeChatMpLearningMode,
} from '../utils/mpCompliance';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import {
  IconBolt,
  IconCardDeck,
  IconCheck,
  IconCrate,
  IconCrosshair,
  IconCrown,
  IconDiamond,
  IconKey,
  IconLock,
  IconOrbCore,
  IconRifle,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';

function GachaCategoryIcon({
  category,
  mpMode,
  size = 12,
}: {
  category: GachaCardCategory;
  mpMode: boolean;
  size?: number;
}) {
  switch (category) {
    case 'operator':
      return <IconShield size={size} />;
    case 'weapon':
      return mpMode ? <IconOrbCore size={size} /> : <IconRifle size={size} />;
    case 'vehicle':
      return <IconBolt size={size} />;
    case 'relic':
    default:
      return <IconDiamond size={size} />;
  }
}

function GachaKeySourceIcon({ id, size = 13 }: { id: string; size?: number }) {
  if (id.includes('stage') || id.includes('roam') || id.includes('range')) {
    return <IconCrosshair size={size} color="var(--v13-gold, #E2B86B)" />;
  }
  if (id.includes('study') || id.includes('dock') || id.includes('supply')) {
    return <IconCrate size={size} color="var(--v13-gold, #E2B86B)" />;
  }
  if (id.includes('daily') || id.includes('plan') || id.includes('check')) {
    return <IconTrophy size={size} color="var(--v13-gold, #E2B86B)" />;
  }
  if (id.includes('boss') || id.includes('phase') || id.includes('tour')) {
    return <IconCrown size={size} color="var(--v13-gold, #E2B86B)" />;
  }
  return <IconKey size={size} color="var(--v13-gold, #E2B86B)" />;
}

export interface TacticalGachaModalProps {
  open: boolean;
  onClose: () => void;
  accountId: string;
  gachaState: TacticalGachaState;
  onUpdateGachaState: (next: TacticalGachaState, bonusCoins?: number) => void;
  onGoEarnKeys: () => void;
  onOpenWarehouse?: () => void;
  speechRate?: number;
  mpLearningMode?: boolean;
}

type GachaTab = 'draw' | 'binder';
type DrawPhase = 'idle' | 'charging' | 'revealing';

const SHOWCASE_EX_IDS = ['ex-holy-dawn', 'ex-crimson-blade', 'ex-apex-titan'] as const;

const MP_CATEGORY_LABELS: Record<GachaCardCategory, string> = {
  operator: '星域领航员',
  weapon: '星能装备',
  vehicle: '星际载具',
  relic: '绝密藏品',
};

const MP_SAFE_MOTIF_MAP: Partial<Record<GachaArtMotif, GachaArtMotif>> = {
  falcon_rifle: 'quantum_cube',
  knight_rifle: 'holy_sword_dawn',
  sonic_smg: 'starport_beacon',
  dragon_shotgun: 'crimson_heart_relic',
  glacier_sniper: 'starwolf_crest',
  ghost_sniper: 'recon_swarm',
  storm_handcannon: 'crimson_heart_relic',
  gauss_railgun: 'starport_beacon',
  apex_main_tank: 'exo_juggernaut',
  thunder_gunship: 'recon_swarm',
};

function resolveMpSafeMotif(motif: GachaArtMotif, mpLearningMode: boolean): GachaArtMotif {
  if (!mpLearningMode) return motif;
  const mapped = MP_SAFE_MOTIF_MAP[motif];
  if (mapped) return mapped;
  if (/(rifle|smg|shotgun|sniper|handcannon|pistol|gun|railgun|tank)/i.test(motif)) {
    return 'quantum_cube';
  }
  return motif;
}

function sanitizeCardTextForMp(text: string): string {
  return applyMpCopySanitization(text)
    .replace(/\bK-416\b/g, 'S-01')
    .replace(/\bK-437\b/g, 'S-07')
    .replace(/\bV-45\b/g, 'P-45')
    .replace(/\bSG-870\b/g, 'E-87')
    .replace(/\bAW-98\b/g, 'L-98')
    .replace(/\bDE-50\b/g, 'C-50')
    .replace(/\bAK-47X?\b/g, 'S-09')
    .replace(/\bGAUSS-X\b/g, 'NOVA-X')
    .replace(/冲锋枪|霰弹枪|散弹枪|突击步枪|步枪|重狙|狙击枪|手炮|手枪|磁轨炮|炮|军械/g, '星能解码器')
    .replace(/武装直升机|主战坦克|战机/g, '星际载具')
    .replace(/狙击官/g, '侦察官')
    .replace(/战术总指挥/g, '星域总领航');
}

function sanitizeCardEnglishTitleForMp(title: string): string {
  return title
    .replace(/\bK-416\b/gi, 'S-01')
    .replace(/\bK-437\b/gi, 'S-07')
    .replace(/\bV-45\b/gi, 'P-45')
    .replace(/\bSG-870\b/gi, 'E-87')
    .replace(/\bAW-98\b/gi, 'L-98')
    .replace(/\bDE-50\b/gi, 'C-50')
    .replace(/\bAK-47X?\b/gi, 'S-09')
    .replace(/\bGAUSS-X\b/gi, 'NOVA-X')
    .replace(/\b(CARBINE|RIFLE)\b/gi, 'PRISM DECODER')
    .replace(/\b(SMG|SHOTGUN)\b/gi, 'PULSE EMITTER')
    .replace(/\b(SNIPER|MARKSMAN)\b/gi, 'OPTIC SCOUT')
    .replace(/\b(HANDCANNON|MAGNUM|PISTOL)\b/gi, 'STAR CORE')
    .replace(/\bORBITAL RAIL\b/gi, 'ORBITAL PRISM')
    .replace(/\b(GUNSHIP|BATTLE TANK)\b/gi, 'STAR CRUISER')
    .replace(/\bGUN\b/gi, 'EMITTER');
}

const RARITY_BEAM_COLORS: Record<GachaRarity, { core: string; halo: string; label: string; mpLabel: string }> = {
  R: { core: '#7dd3fc', halo: 'rgba(56, 189, 248, 0.45)', label: '精良蓝空投信号锁定', mpLabel: '精良蓝星能矩阵充能完成' },
  SR: { core: '#d8b4fe', halo: 'rgba(168, 85, 247, 0.52)', label: '史诗紫棱镜光柱降临！', mpLabel: '史诗紫棱镜星芒铸造中！' },
  SSR: { core: '#E2B86B', halo: 'rgba(226, 184, 107, 0.62)', label: '耀星鎏金传说空投突破大气层！', mpLabel: '耀星鎏金典藏卡星能凝聚！' },
  UR: { core: '#fda4af', halo: 'rgba(244, 63, 94, 0.68)', label: '绝密绯红曜焰 · 最高警戒空投！', mpLabel: '绝密绯红典藏卡共振铸造！' },
  EX: {
    core: '#F0CF8E',
    halo: 'rgba(226, 184, 107, 0.78)',
    label: '星穹典藏 EX · 全息幻彩圣光降临',
    mpLabel: '星穹典藏 EX · 全息幻彩圣光铸造完成',
  },
};

// ============================================================================
// BESPOKE LAYERED VECTOR ARTWORK FOR ALL 24 COLLECTIBLE CARD MOTIFS
// ============================================================================

function TacticalMotifArt({
  motif,
  primaryHex,
  secondaryHex,
  glowHex,
  rarity,
}: {
  motif: GachaArtMotif;
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  rarity: GachaRarity;
}) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `bg-${uid}`;
  const mainGradId = `mg-${uid}`;
  const accentGradId = `ag-${uid}`;
  const haloId = `hl-${uid}`;
  const isHighTier = rarity === 'SSR' || rarity === 'UR' || rarity === 'EX';

  const renderHeroShape = () => {
    switch (motif) {
      case 'holy_sword_dawn':
        return (
          <g>
            {/* Radiant angelic feather wings */}
            <path
              d="M110 88 C78 66, 52 50, 28 36 C42 62, 54 78, 78 94 C54 88, 38 80, 22 72 C40 94, 64 106, 94 106 Z"
              fill={`url(#${accentGradId})`}
              opacity="0.88"
            />
            <path
              d="M110 88 C142 66, 168 50, 192 36 C178 62, 166 78, 142 94 C166 88, 182 80, 198 72 C180 94, 156 106, 126 106 Z"
              fill={`url(#${accentGradId})`}
              opacity="0.88"
            />
            {/* Celestial halo ring */}
            <circle cx="110" cy="84" r="46" fill="none" stroke={primaryHex} strokeWidth="1.4" strokeDasharray="6 4" opacity="0.7" />
            {/* Heroic angled holy greatsword */}
            <polygon points="110,14 121,34 117,114 103,114 99,34" fill={`url(#${mainGradId})`} stroke="#ffffff" strokeWidth="1.2" />
            <line x1="110" y1="22" x2="110" y2="108" stroke="#ffffff" strokeWidth="2.2" opacity="0.92" />
            {/* Sculpted crossguard & crystal core */}
            <polygon points="74,112 110,104 146,112 136,121 110,117 84,121" fill={`url(#${mainGradId})`} stroke="#fffbeb" strokeWidth="1" />
            <polygon points="110,104 118,113 110,122 102,113" fill={secondaryHex} stroke="#ffffff" strokeWidth="1.2" />
            <rect x="106" y="121" width="8" height="24" rx="2" fill="#334155" stroke={primaryHex} strokeWidth="1" />
            <polygon points="110,154 117,145 103,145" fill={primaryHex} />
            {/* Floating starlight petals */}
            <polygon points="48,30 51,37 58,40 51,43 48,50 45,43 38,40 45,37" fill="#fef08a" opacity="0.92" />
            <polygon points="172,28 174,33 179,35 174,37 172,42 170,37 165,35 170,33" fill="#bae6fd" opacity="0.9" />
          </g>
        );

      case 'crimson_blade_flare':
        return (
          <g>
            {/* Molten slash crescent */}
            <path d="M26 130 Q110 20 194 42 Q122 52 54 142 Z" fill={`url(#${accentGradId})`} opacity="0.34" />
            {/* Jagged crimson aura wings */}
            <polygon points="104,92 36,42 62,84 26,96 76,108" fill={primaryHex} opacity="0.72" />
            <polygon points="116,92 184,42 158,84 194,96 144,108" fill={primaryHex} opacity="0.72" />
            {/* Obsidian-crimson twin-edged demonic saber */}
            <polygon points="148,18 160,26 98,122 86,114" fill="#1e1b2e" stroke={primaryHex} strokeWidth="1.8" />
            <polygon points="150,21 156,26 102,114 96,110" fill={`url(#${mainGradId})`} opacity="0.92" />
            <polygon points="74,104 112,126 104,134 68,112" fill={secondaryHex} stroke="#fecdd3" strokeWidth="1" />
            <line x1="88" y1="122" x2="66" y2="148" stroke="#fda4af" strokeWidth="7" strokeLinecap="round" />
            <circle cx="92" cy="116" r="5" fill="#fef08a" />
            <circle cx="152" cy="40" r="3" fill="#fde047" />
            <circle cx="62" cy="54" r="2.5" fill="#fb7185" />
          </g>
        );

      case 'apex_titan_mech':
        return (
          <g>
            {/* Celestial orbital halo behind titan */}
            <ellipse cx="110" cy="86" rx="74" ry="26" fill="none" stroke={secondaryHex} strokeWidth="1.5" opacity="0.65" transform="rotate(-14 110 86)" />
            <ellipse cx="110" cy="86" rx="74" ry="26" fill="none" stroke={primaryHex} strokeWidth="1.5" opacity="0.65" transform="rotate(14 110 86)" />
            {/* Massive armored pauldrons */}
            <polygon points="44,74 78,62 82,118 48,128 32,96" fill="#1e293b" stroke={primaryHex} strokeWidth="1.6" />
            <polygon points="176,74 142,62 138,118 172,128 188,96" fill="#1e293b" stroke={primaryHex} strokeWidth="1.6" />
            {/* Chest core armor */}
            <polygon points="76,72 144,72 136,144 84,144" fill={`url(#${mainGradId})`} stroke="#e2e8f0" strokeWidth="1.3" />
            <polygon points="110,94 126,108 110,124 94,108" fill={secondaryHex} stroke="#ffffff" strokeWidth="1.6" />
            {/* Crowned Mech Head + V-crest */}
            <polygon points="90,40 130,40 134,74 110,84 86,74" fill="#0f172a" stroke={primaryHex} strokeWidth="1.6" />
            <polygon points="110,16 116,42 146,28 122,52 110,46 98,52 74,28 104,42" fill={secondaryHex} stroke="#ffffff" strokeWidth="1" />
            <polygon points="95,56 125,56 120,65 100,65" fill="#38bdf8" />
          </g>
        );

      case 'gauss_railgun':
        return (
          <g>
            {/* Plasma energy discharge beam */}
            <line x1="176" y1="74" x2="216" y2="74" stroke="#7dd3fc" strokeWidth="8" opacity="0.35" />
            <line x1="176" y1="74" x2="216" y2="74" stroke="#ffffff" strokeWidth="2.6" />
            {/* Twin electromagnetic rails */}
            <rect x="78" y="61" width="102" height="9" rx="2" fill="#1e293b" stroke={primaryHex} strokeWidth="1.4" />
            <rect x="78" y="79" width="102" height="9" rx="2" fill="#1e293b" stroke={primaryHex} strokeWidth="1.4" />
            {/* Glowing plasma core between rails */}
            <rect x="86" y="71" width="90" height="7" rx="2" fill={`url(#${mainGradId})`} />
            {[96, 118, 140, 162].map((x) => (
              <rect key={x} x={x} y="58" width="6" height="33" rx="1.5" fill={secondaryHex} opacity="0.88" />
            ))}
            {/* Heavy futuristic receiver & stock */}
            <polygon points="24,84 82,60 92,98 62,102 52,126 36,126 44,102 22,104" fill="#0f172a" stroke={primaryHex} strokeWidth="1.6" />
            <rect x="54" y="47" width="38" height="10" rx="3" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.4" />
            <polygon points="98,92 118,92 114,122 94,118" fill="#1e293b" stroke={secondaryHex} strokeWidth="1.3" />
          </g>
        );

      case 'skyhawk_bow':
        return (
          <g>
            {/* Swept carbon compound limbs */}
            <path d="M92 22 C148 36, 160 66, 152 84 C160 102, 148 132, 92 146" fill="none" stroke={`url(#${mainGradId})`} strokeWidth="7" strokeLinecap="round" />
            <path d="M98 28 C140 42, 149 68, 142 84 C149 100, 140 126, 98 140" fill="none" stroke="#0f172a" strokeWidth="2.5" />
            {/* Twin rotating cam pulleys */}
            <circle cx="92" cy="24" r="9" fill="#0f172a" stroke={primaryHex} strokeWidth="2" />
            <circle cx="92" cy="144" r="9" fill="#0f172a" stroke={primaryHex} strokeWidth="2" />
            {/* Glowing energy bowstring */}
            <polyline points="92,24 58,84 92,144" fill="none" stroke={secondaryHex} strokeWidth="2.4" />
            {/* Nocked luminous carbon arrow + broadhead */}
            <line x1="56" y1="84" x2="188" y2="84" stroke="#ffffff" strokeWidth="3.2" />
            <polygon points="198,84 176,74 182,84 176,94" fill={primaryHex} stroke="#ffffff" strokeWidth="1" />
            <polygon points="56,84 44,77 50,84 44,91" fill={secondaryHex} />
            <line x1="152" y1="84" x2="176" y2="92" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
          </g>
        );

      case 'crimson_commander':
        return (
          <g>
            {/* Orbiting twin shield-pylon orbs */}
            <circle cx="42" cy="64" r="11" fill={`url(#${accentGradId})`} stroke="#fef08a" strokeWidth="1.5" />
            <circle cx="178" cy="64" r="11" fill={`url(#${accentGradId})`} stroke="#fef08a" strokeWidth="1.5" />
            <line x1="53" y1="68" x2="82" y2="78" stroke={secondaryHex} strokeWidth="1.3" strokeDasharray="4 3" />
            <line x1="167" y1="68" x2="138" y2="78" stroke={secondaryHex} strokeWidth="1.3" strokeDasharray="4 3" />
            {/* Warlord cape & armored collar */}
            <polygon points="44,148 76,94 144,94 176,148" fill="#450a0a" stroke={primaryHex} strokeWidth="1.6" />
            <polygon points="68,104 110,92 152,104 142,138 78,138" fill="#18181b" stroke={secondaryHex} strokeWidth="1.6" />
            {/* Gilded knight-ops warlord helmet */}
            <polygon points="84,42 110,24 136,42 138,88 110,100 82,88" fill="#18181b" stroke={primaryHex} strokeWidth="1.8" />
            <polygon points="90,58 110,66 130,58 126,70 110,76 94,70" fill={secondaryHex} />
            <polygon points="110,18 118,36 110,44 102,36" fill={secondaryHex} />
          </g>
        );

      case 'crimson_heart_relic':
        return (
          <g>
            {/* Concentric golden containment gyro-rings */}
            <circle cx="110" cy="84" r="56" fill="none" stroke={secondaryHex} strokeWidth="1.5" strokeDasharray="10 5" opacity="0.72" />
            <ellipse cx="110" cy="84" rx="64" ry="22" fill="none" stroke={primaryHex} strokeWidth="1.6" transform="rotate(-24 110 84)" opacity="0.8" />
            <ellipse cx="110" cy="84" rx="64" ry="22" fill="none" stroke={secondaryHex} strokeWidth="1.6" transform="rotate(24 110 84)" opacity="0.8" />
            {/* Multi-faceted crimson relic crystal */}
            <polygon points="110,26 146,66 132,126 110,144 88,126 74,66" fill={`url(#${mainGradId})`} stroke="#fecdd3" strokeWidth="1.8" />
            <polygon points="110,26 128,70 110,144 92,70" fill="#ffffff" opacity="0.22" />
            <polygon points="110,48 124,78 110,114 96,78" fill="#fef08a" opacity="0.75" />
          </g>
        );

      case 'apex_main_tank':
        return (
          <g>
            {/* Ground radar grid */}
            <line x1="22" y1="136" x2="198" y2="136" stroke={secondaryHex} strokeWidth="1.4" opacity="0.5" />
            {/* Main smoothbore cannon */}
            <rect x="116" y="64" width="84" height="8" rx="2" fill={`url(#${mainGradId})`} stroke="#e2e8f0" strokeWidth="1" />
            <rect x="150" y="61" width="16" height="14" rx="2" fill="#334155" stroke={primaryHex} strokeWidth="1.2" />
            {/* Sloped reactive-armor turret */}
            <polygon points="62,86 80,58 134,58 148,86" fill="#1e293b" stroke={primaryHex} strokeWidth="1.8" />
            <rect x="88" y="48" width="22" height="10" rx="2" fill="#0f172a" stroke={secondaryHex} strokeWidth="1.3" />
            {/* Armored hull */}
            <polygon points="32,110 54,86 168,86 186,108 172,126 44,126" fill={`url(#${mainGradId})`} stroke="#f8fafc" strokeWidth="1.3" />
            {/* Heavy tracks & road wheels */}
            <rect x="42" y="114" width="134" height="20" rx="10" fill="#0f172a" stroke={secondaryHex} strokeWidth="1.8" />
            {[58, 82, 106, 130, 154].map((cx) => (
              <circle key={cx} cx={cx} cy="124" r="6" fill="#334155" stroke={primaryHex} strokeWidth="1.4" />
            ))}
          </g>
        );

      case 'thunder_gunship':
        return (
          <g>
            {/* Spinning translucent main rotor disc */}
            <ellipse cx="110" cy="40" rx="82" ry="7" fill={secondaryHex} opacity="0.28" />
            <line x1="28" y1="40" x2="192" y2="40" stroke={primaryHex} strokeWidth="2.5" />
            <rect x="106" y="40" width="8" height="18" fill="#64748b" />
            {/* Tail boom & rear rotor */}
            <polygon points="34,76 92,72 92,90 34,84" fill="#1e293b" stroke={primaryHex} strokeWidth="1.3" />
            <polygon points="24,62 40,62 36,88 26,88" fill="#334155" stroke={primaryHex} strokeWidth="1.3" />
            <circle cx="30" cy="70" r="10" fill="none" stroke={secondaryHex} strokeWidth="1.5" strokeDasharray="4 3" />
            {/* Armored tandem fuselage & canopy */}
            <polygon points="82,60 156,64 190,94 156,108 82,102" fill={`url(#${mainGradId})`} stroke="#f8fafc" strokeWidth="1.3" />
            <polygon points="122,64 154,68 172,88 122,84" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.4" />
            {/* Stub wing & rocket pods */}
            <polygon points="94,90 138,94 134,112 96,108" fill="#0f172a" stroke={secondaryHex} strokeWidth="1.5" />
            <line x1="168" y1="106" x2="196" y2="112" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );

      case 'knight_rifle':
        return (
          <g>
            {/* Winged emblem halo */}
            <path d="M52 46 Q110 22 168 46" fill="none" stroke={primaryHex} strokeWidth="1.4" opacity="0.6" />
            {/* Gilded carbine body */}
            <polygon points="24,84 58,72 152,72 156,92 66,94 46,116 30,114" fill={`url(#${mainGradId})`} stroke="#ffffff" strokeWidth="1.3" />
            <rect x="152" y="76" width="44" height="7" rx="2" fill="#e2e8f0" stroke={secondaryHex} strokeWidth="1.2" />
            <rect x="86" y="56" width="38" height="14" rx="3" fill="#0f172a" stroke={primaryHex} strokeWidth="1.5" />
            <line x1="94" y1="63" x2="116" y2="63" stroke={secondaryHex} strokeWidth="2.2" />
            <polygon points="108,92 126,92 132,126 114,128" fill="#1e293b" stroke={primaryHex} strokeWidth="1.5" />
            {/* Glowing sword-crest side sigil */}
            <polygon points="88,78 104,82 88,86 92,82" fill="#ffffff" />
          </g>
        );

      case 'quantum_cube':
        return (
          <g>
            {/* Outer isometric glowing tesseract */}
            <polygon points="110,24 164,54 164,114 110,144 56,114 56,54" fill="none" stroke={primaryHex} strokeWidth="2" />
            <polygon points="110,24 164,54 110,84 56,54" fill={primaryHex} opacity="0.22" />
            <polygon points="56,54 110,84 110,144 56,114" fill={secondaryHex} opacity="0.26" />
            <polygon points="164,54 110,84 110,144 164,114" fill={primaryHex} opacity="0.34" />
            {/* Inner levitating energy cube */}
            <polygon points="110,50 138,66 138,100 110,116 82,100 82,66" fill={`url(#${mainGradId})`} stroke="#ffffff" strokeWidth="1.5" />
            <line x1="110" y1="50" x2="110" y2="116" stroke="#ffffff" strokeWidth="1.3" opacity="0.7" />
            <polyline points="82,66 110,82 138,66" fill="none" stroke="#ffffff" strokeWidth="1.3" opacity="0.8" />
          </g>
        );

      case 'starwolf_crest':
        return (
          <g>
            {/* Armored crest shield */}
            <polygon points="110,20 162,42 152,110 110,148 68,110 58,42" fill="#0f172a" stroke={primaryHex} strokeWidth="2.2" />
            <polygon points="110,28 152,47 144,104 110,136 76,104 68,47" fill="none" stroke={secondaryHex} strokeWidth="1.2" opacity="0.7" />
            {/* Geometric star-wolf head */}
            <polygon points="84,54 96,40 104,58 116,58 124,40 136,54 130,86 110,114 90,86" fill={`url(#${mainGradId})`} stroke="#ffffff" strokeWidth="1.3" />
            <polygon points="96,74 105,78 98,82" fill="#0f172a" />
            <polygon points="124,74 115,78 122,82" fill="#0f172a" />
            <polygon points="110,94 116,102 110,108 104,102" fill="#0f172a" />
          </g>
        );

      case 'sonic_smg':
        return (
          <g>
            {/* Concentric violet-cyan acoustic pulse waves */}
            <path d="M164 60 A24 24 0 0 1 164 102" fill="none" stroke={secondaryHex} strokeWidth="2.4" />
            <path d="M178 48 A36 36 0 0 1 178 114" fill="none" stroke={primaryHex} strokeWidth="2" opacity="0.72" />
            <path d="M192 38 A48 48 0 0 1 192 124" fill="none" stroke={secondaryHex} strokeWidth="1.6" opacity="0.45" />
            {/* Compact angled Vector-style futuristic SMG */}
            <polygon points="34,76 74,64 148,66 154,84 118,92 108,128 88,126 94,94 58,96 42,118 28,114" fill={`url(#${mainGradId})`} stroke="#f8fafc" strokeWidth="1.4" />
            <rect x="86" y="52" width="32" height="11" rx="2" fill="#0f172a" stroke={secondaryHex} strokeWidth="1.4" />
            <line x1="120" y1="75" x2="146" y2="75" stroke="#ffffff" strokeWidth="2.5" />
          </g>
        );

      case 'dragon_shotgun':
        return (
          <g>
            {/* Incendiary flame fan */}
            <polygon points="164,74 206,46 196,74 208,102 164,84" fill={`url(#${accentGradId})`} opacity="0.78" />
            <polygon points="164,77 194,64 188,79 194,92" fill="#fef08a" opacity="0.88" />
            {/* Heavy ribbed scattergun */}
            <polygon points="24,94 64,72 162,70 164,88 74,94 42,118 24,114" fill="#1e293b" stroke={primaryHex} strokeWidth="1.8" />
            <rect x="100" y="88" width="46" height="11" rx="3" fill={`url(#${mainGradId})`} />
            {[112, 124, 136, 148].map((x) => (
              <rect key={x} x={x} y="73" width="6" height="6" rx="1" fill="#fde047" />
            ))}
          </g>
        );

      case 'glacier_sniper':
        return (
          <g>
            {/* Frost diamond crystalline accents */}
            <polygon points="178,42 186,52 178,62 170,52" fill="#bae6fd" opacity="0.7" />
            <polygon points="46,44 52,52 46,60 40,52" fill="#7dd3fc" opacity="0.65" />
            {/* Long precision bolt sniper */}
            <polygon points="18,86 64,74 134,74 138,90 74,94 52,116 32,114 20,104" fill={`url(#${mainGradId})`} stroke="#e0f2fe" strokeWidth="1.3" />
            <rect x="134" y="77" width="66" height="6" rx="2" fill="#e0f2fe" stroke={primaryHex} strokeWidth="1.1" />
            {/* Oversized telescopic optic */}
            <rect x="74" y="54" width="54" height="12" rx="4" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.6" />
            <circle cx="128" cy="60" r="6" fill="#38bdf8" opacity="0.85" />
            <line x1="146" y1="84" x2="156" y2="112" stroke="#94a3b8" strokeWidth="2.5" />
            <line x1="146" y1="84" x2="136" y2="112" stroke="#94a3b8" strokeWidth="2.5" />
          </g>
        );

      case 'ghost_sniper':
        return (
          <g>
            {/* Diagonal stealth targeting laser */}
            <line x1="138" y1="66" x2="206" y2="48" stroke="#f43f5e" strokeWidth="1.8" opacity="0.85" />
            {/* Hooded cloak silhouette */}
            <path d="M56 148 Q64 76 110 30 Q156 76 164 148 Z" fill="#0f172a" stroke={primaryHex} strokeWidth="1.8" />
            <path d="M84 56 Q110 38 136 56 L130 92 Q110 100 90 92 Z" fill="#1e293b" />
            {/* Triple glowing emerald NVG goggles */}
            <circle cx="98" cy="70" r="6" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.5" />
            <circle cx="122" cy="70" r="6" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.5" />
            <circle cx="110" cy="58" r="5" fill="#34d399" stroke="#d1fae5" strokeWidth="1.3" />
          </g>
        );

      case 'exo_juggernaut':
        return (
          <g>
            {/* Dual glowing back power vents */}
            <rect x="46" y="42" width="18" height="36" rx="4" fill="#1e293b" stroke={secondaryHex} strokeWidth="1.8" />
            <rect x="156" y="42" width="18" height="36" rx="4" fill="#1e293b" stroke={secondaryHex} strokeWidth="1.8" />
            <rect x="50" y="50" width="10" height="20" rx="2" fill={secondaryHex} />
            <rect x="160" y="50" width="10" height="20" rx="2" fill={secondaryHex} />
            {/* Ultra-wide heavy juggernaut armor */}
            <polygon points="48,80 172,80 162,146 58,146" fill={`url(#${mainGradId})`} stroke="#e2e8f0" strokeWidth="1.5" />
            {/* Domed heavy helmet + glowing visor */}
            <path d="M80 80 A30 30 0 0 1 140 80 Z" fill="#0f172a" stroke={primaryHex} strokeWidth="1.8" />
            <rect x="88" y="64" width="44" height="10" rx="4" fill="#38bdf8" />
            <circle cx="110" cy="112" r="14" fill="#0f172a" stroke={secondaryHex} strokeWidth="2.2" />
            <circle cx="110" cy="112" r="6" fill={secondaryHex} />
          </g>
        );

      case 'polar_icebreaker':
        return (
          <g>
            {/* Aurora sky arc */}
            <path d="M24 44 Q110 14 196 48" fill="none" stroke="#5eead4" strokeWidth="5" opacity="0.45" />
            {/* Heavy armored snow cruiser */}
            <polygon points="36,112 52,72 146,72 184,96 194,116 40,116" fill={`url(#${mainGradId})`} stroke="#e0f2fe" strokeWidth="1.6" />
            <polygon points="118,78 144,78 164,94 118,94" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.3" />
            <rect x="78" y="58" width="28" height="14" rx="2" fill="#1e293b" stroke={primaryHex} strokeWidth="1.4" />
            <line x1="106" y1="64" x2="140" y2="60" stroke="#7dd3fc" strokeWidth="3.5" />
            {/* 3 heavy polar wheels */}
            {[64, 112, 158].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="122" r="14" fill="#0f172a" stroke={primaryHex} strokeWidth="2.2" />
                <circle cx={cx} cy="122" r="5" fill={secondaryHex} />
              </g>
            ))}
          </g>
        );

      case 'falcon_rifle':
        return (
          <g>
            <polygon points="24,84 62,74 146,74 150,90 66,94 44,118 28,116" fill={`url(#${mainGradId})`} stroke="#bae6fd" strokeWidth="1.3" />
            <rect x="148" y="78" width="44" height="6" rx="2" fill="#cbd5e1" />
            <rect x="82" y="60" width="30" height="12" rx="2" fill="#0f172a" stroke={secondaryHex} strokeWidth="1.4" />
            <polygon points="104,90 120,90 124,124 108,126" fill="#1e293b" stroke={primaryHex} strokeWidth="1.4" />
          </g>
        );

      case 'storm_handcannon':
        return (
          <g>
            {/* Desert amber muzzle flash */}
            <polygon points="168,66 196,52 186,68 198,84 168,74" fill={secondaryHex} opacity="0.82" />
            {/* Sculpted polygonal flat-top heavy pistol */}
            <polygon points="56,56 164,56 166,82 104,84 94,132 66,132 76,84 54,82" fill={`url(#${mainGradId})`} stroke="#fef3c7" strokeWidth="1.6" />
            <rect x="64" y="62" width="88" height="8" rx="2" fill="#0f172a" opacity="0.45" />
            <circle cx="156" cy="54" r="3" fill="#2dd48a" />
          </g>
        );

      case 'shield_vanguard':
        return (
          <g>
            {/* 3-panel beveled ballistic riot shield */}
            <polygon points="64,26 156,26 164,46 160,136 110,152 60,136 56,46" fill="#1e293b" stroke={primaryHex} strokeWidth="2.2" />
            <rect x="78" y="46" width="64" height="18" rx="4" fill={secondaryHex} stroke="#ffffff" strokeWidth="1.5" />
            {/* Yellow-black tactical hazard chevrons */}
            <polygon points="72,112 148,112 144,126 76,126" fill="#f59e0b" />
            {[82, 102, 122].map((x) => (
              <polygon key={x} points={`${x},112 ${x + 10},112 ${x + 4},126 ${x - 6},126`} fill="#0f172a" />
            ))}
          </g>
        );

      case 'recon_swarm':
        return (
          <g>
            {[
              { cx: 110, cy: 62, s: 1 },
              { cx: 56, cy: 102, s: 0.72 },
              { cx: 164, cy: 102, s: 0.72 },
            ].map((d, i) => (
              <g key={i} transform={`translate(${d.cx} ${d.cy}) scale(${d.s})`}>
                <polygon points="-24,14 24,14 36,52 -36,52" fill={secondaryHex} opacity="0.16" />
                <line x1="-26" y1="-12" x2="26" y2="12" stroke={primaryHex} strokeWidth="3.5" />
                <line x1="26" y1="-12" x2="-26" y2="12" stroke={primaryHex} strokeWidth="3.5" />
                <ellipse cx="-26" cy="-12" rx="12" ry="4" fill={secondaryHex} opacity="0.7" />
                <ellipse cx="26" cy="-12" rx="12" ry="4" fill={secondaryHex} opacity="0.7" />
                <ellipse cx="-26" cy="12" rx="12" ry="4" fill={secondaryHex} opacity="0.7" />
                <ellipse cx="26" cy="12" rx="12" ry="4" fill={secondaryHex} opacity="0.7" />
                <circle cx="0" cy="0" r="9" fill="#0f172a" stroke={primaryHex} strokeWidth="2" />
                <circle cx="0" cy="0" r="4" fill="#f59e0b" />
              </g>
            ))}
          </g>
        );

      case 'azure_dam_fortress':
        return (
          <g>
            {/* Reservoir water & sloped concrete hydroelectric dam */}
            <rect x="20" y="114" width="180" height="36" fill="#0e7490" opacity="0.65" />
            <polygon points="24,116 56,48 164,48 196,116" fill="#334155" stroke={primaryHex} strokeWidth="1.6" />
            {[74, 98, 122, 146].map((x) => (
              <polygon key={x} points={`${x},54 ${x + 12},54 ${x + 18},116 ${x - 6},116`} fill={secondaryHex} opacity="0.58" />
            ))}
            <rect x="48" y="40" width="124" height="10" rx="2" fill={`url(#${mainGradId})`} />
          </g>
        );

      case 'starport_beacon':
      default:
        return (
          <g>
            {/* Orbital uplink beam */}
            <line x1="110" y1="12" x2="110" y2="146" stroke={primaryHex} strokeWidth="10" opacity="0.22" />
            <line x1="110" y1="12" x2="110" y2="146" stroke="#ffffff" strokeWidth="2" opacity="0.85" />
            {/* Launchpad gantry tower */}
            <polygon points="88,144 98,42 122,42 132,144" fill="#1e293b" stroke={primaryHex} strokeWidth="1.8" />
            <line x1="94" y1="74" x2="126" y2="74" stroke={secondaryHex} strokeWidth="2" />
            <line x1="92" y1="106" x2="128" y2="106" stroke={secondaryHex} strokeWidth="2" />
            <circle cx="110" cy="36" r="10" fill={`url(#${mainGradId})`} stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="110" cy="36" r="24" fill="none" stroke={primaryHex} strokeWidth="1.3" strokeDasharray="5 4" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 220 166"
      width="100%"
      height="100%"
      style={{ display: 'block' }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor={glowHex} stopOpacity={isHighTier ? 0.36 : 0.22} />
          <stop offset="58%" stopColor={primaryHex} stopOpacity="0.1" />
          <stop offset="100%" stopColor="#090e1a" stopOpacity="0.96" />
        </radialGradient>
        <linearGradient id={mainGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primaryHex} />
          <stop offset="100%" stopColor={secondaryHex} />
        </linearGradient>
        <linearGradient id={accentGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={secondaryHex} />
          <stop offset="50%" stopColor={glowHex} />
          <stop offset="100%" stopColor={primaryHex} />
        </linearGradient>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={glowHex} stopOpacity="0.6" />
          <stop offset="100%" stopColor={glowHex} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Deep tactical obsidian-aurora backdrop */}
      <rect x="0" y="0" width="220" height="166" fill={`url(#${bgId})`} />

      {/* Subtle holographic geometric grid */}
      <g stroke={primaryHex} strokeWidth="0.5" opacity="0.18">
        <line x1="0" y1="42" x2="220" y2="42" />
        <line x1="0" y1="84" x2="220" y2="84" />
        <line x1="0" y1="126" x2="220" y2="126" />
        <line x1="55" y1="0" x2="55" y2="166" />
        <line x1="110" y1="0" x2="110" y2="166" />
        <line x1="165" y1="0" x2="165" y2="166" />
      </g>

      {/* Center energy aura */}
      <circle cx="110" cy="84" r={isHighTier ? 66 : 50} fill={`url(#${haloId})`} />

      {/* Bespoke card vector artwork */}
      {renderHeroShape()}

      {/* Micro tactical corner reticles */}
      <g stroke={primaryHex} strokeWidth="1.6" fill="none" opacity="0.72">
        <polyline points="8,20 8,8 20,8" />
        <polyline points="200,8 212,8 212,20" />
        <polyline points="8,146 8,158 20,158" />
        <polyline points="200,158 212,158 212,146" />
      </g>

      {/* Extra floating holographic diamond sparkles on SSR/UR/EX */}
      {isHighTier && (
        <g fill="#fef9c3" opacity="0.88">
          <circle cx="28" cy="26" r="1.8" />
          <circle cx="192" cy="30" r="2.1" />
          <circle cx="34" cy="140" r="1.6" />
          <circle cx="188" cy="134" r="1.9" />
        </g>
      )}
    </svg>
  );
}

// ============================================================================
// INTERACTIVE 3D HOLOGRAPHIC CARD COMPONENT (EXPORTED FOR REUSE)
// ============================================================================

export interface TacticalCardFaceProps {
  card: GachaCardSpec;
  size?: 'sm' | 'md' | 'lg';
  isNew?: boolean;
  ownedCount?: number;
  isFeatured?: boolean;
  interactiveTilt?: boolean;
  onClick?: () => void;
  speechRate?: number;
  mpLearningMode?: boolean;
}

export function TacticalCardFace({
  card,
  size = 'md',
  isNew = false,
  ownedCount,
  isFeatured = false,
  interactiveTilt = true,
  onClick,
  speechRate = 0.9,
  mpLearningMode = false,
}: TacticalCardFaceProps) {
  const rarityMeta = GACHA_RARITY_META[card.rarity];
  const catMeta = GACHA_CATEGORY_META[card.category];
  const displayName = mpLearningMode ? sanitizeCardTextForMp(card.name) : card.name;
  const displayEnglishTitle = mpLearningMode
    ? sanitizeCardEnglishTitleForMp(card.englishTitle)
    : card.englishTitle;
  const displayMotif = resolveMpSafeMotif(card.artMotif, mpLearningMode);
  const displayCatLabel = mpLearningMode ? MP_CATEGORY_LABELS[card.category] : catMeta.label;
  const displayFlavor = mpLearningMode ? sanitizeCardTextForMp(card.flavorLine) : card.flavorLine;
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number; active: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 35,
    active: false,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactiveTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 16;
    const rx = (0.5 - py) * 14;
    setTilt({ rx, ry, gx: Math.round(px * 100), gy: Math.round(py * 100), active: true });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  };

  const isCompact = size === 'sm';
  const isHero = size === 'lg';
  const artHeight = isHero ? 195 : isCompact ? 112 : 146;

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`gacha-card-3d gacha-rarity-${card.rarity}`}
      style={{
        position: 'relative',
        borderRadius: isHero ? 16 : 12,
        padding: 2,
        background: rarityMeta.borderGradient,
        boxShadow:
          card.rarity === 'EX'
            ? `0 0 28px ${rarityMeta.glowColor}, 0 12px 30px rgba(0,0,0,0.58)`
            : card.rarity === 'UR' || card.rarity === 'SSR'
              ? `0 0 20px ${rarityMeta.glowColor}, 0 10px 24px rgba(0,0,0,0.52)`
              : `0 6px 18px rgba(0,0,0,0.44)`,
        transform: tilt.active
          ? `perspective(860px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.02)`
          : 'perspective(860px) rotateX(0deg) rotateY(0deg)',
        transition: tilt.active ? 'transform 0.08s ease-out' : 'transform 0.28s ease',
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Inner obsidian-titanium card frame */}
      <div
        style={{
          position: 'relative',
          borderRadius: isHero ? 14 : 10,
          background: 'linear-gradient(168deg, #131c2e 0%, #0b111e 55%, #090e18 100%)',
          padding: isHero ? '12px 13px' : isCompact ? '7px 8px' : '9px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: isHero ? 9 : isCompact ? 5 : 7,
          overflow: 'hidden',
        }}
      >
        {/* Dynamic holographic foil specular sheen */}
        <div
          className="gacha-card-foil"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              card.rarity === 'EX'
                ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(254, 249, 195, 0.34), rgba(244, 114, 182, 0.14) 36%, rgba(56, 189, 248, 0.12) 62%, transparent 78%)`
                : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${rarityMeta.glowColor}, transparent 68%)`,
            opacity: tilt.active ? 0.9 : card.rarity === 'EX' ? 0.55 : 0.26,
            transition: 'opacity 0.2s ease',
            zIndex: 3,
          }}
        />

        {/* Top Meta Bar: Rarity Crest + Serial + Power */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 4,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              padding: isCompact ? '2px 6px' : '2px 8px',
              borderRadius: 6,
              background: rarityMeta.badgeBg,
              border: `1px solid ${rarityMeta.textColor}66`,
              color: rarityMeta.textColor,
              fontFamily: 'var(--font-mono)',
              fontSize: isCompact ? 10 : 11,
              fontWeight: 900,
              letterSpacing: '0.03em',
            }}
          >
            {card.rarity === 'EX' && <IconCrown size={10} />}
            <span>{isCompact ? card.rarity : rarityMeta.shortTag}</span>
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {isNew && (
              <span
                style={{
                  padding: '1px 5px',
                  borderRadius: 5,
                  background: '#2dd48a',
                  color: '#06281c',
                  fontSize: 9.5,
                  fontWeight: 900,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                NEW
              </span>
            )}
            {isFeatured && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  padding: '1px 5px',
                  borderRadius: 5,
                  background: 'rgba(226, 184, 107, 0.2)',
                  color: '#F0CF8E',
                  fontSize: 9.5,
                  fontWeight: 800,
                }}
              >
                <IconCrown size={9} /> 王牌
              </span>
            )}
            {ownedCount !== undefined && ownedCount > 1 && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  fontWeight: 800,
                  color: '#94a3b8',
                }}
              >
                ×{ownedCount}
              </span>
            )}
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: isCompact ? 9.5 : 10.5,
                color: '#94a3b8',
                fontWeight: 700,
              }}
            >
              NO.{card.serialNo}
            </span>
          </div>
        </div>

        {/* SVG Artwork Window */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: artHeight,
            borderRadius: 9,
            overflow: 'hidden',
            border: `1px solid ${card.primaryHex}44`,
            background: '#090e18',
            zIndex: 1,
          }}
        >
          <TacticalMotifArt
            motif={displayMotif}
            primaryHex={card.primaryHex}
            secondaryHex={card.secondaryHex}
            glowHex={card.glowHex}
            rarity={card.rarity}
          />
          <span
            style={{
              position: 'absolute',
              left: 6,
              bottom: 5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '2px 6px',
              borderRadius: 5,
              background: 'rgba(9, 12, 17, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              fontSize: 9.5,
              color: '#cbd5e1',
              fontWeight: 700,
            }}
          >
            <GachaCategoryIcon category={card.category} mpMode={Boolean(mpLearningMode)} size={10} />
            <span>{displayCatLabel}</span>
          </span>
          <span
            style={{
              position: 'absolute',
              right: 6,
              bottom: 5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              padding: '2px 6px',
              borderRadius: 5,
              background: 'rgba(9, 12, 17, 0.88)',
              border: `1px solid ${rarityMeta.textColor}44`,
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              color: rarityMeta.textColor,
              fontWeight: 800,
            }}
          >
            <IconBolt size={10} />
            <span>{card.powerRating}</span>
          </span>
        </div>

        {/* Title Plaque */}
        <div style={{ position: 'relative', zIndex: 2, minWidth: 0 }}>
          <div
            style={{
              fontSize: isHero ? 17 : isCompact ? 12 : 13.5,
              fontWeight: 900,
              color: '#f8fafc',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {displayName}
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: isHero ? 11.5 : 9.5,
              color: rarityMeta.textColor,
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              opacity: 0.92,
            }}
          >
            {displayEnglishTitle}
          </div>
        </div>

        {/* Compact ATK / DEF / TECH Stat Bars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: isCompact ? 4 : 6,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {[
            { label: 'ATK', val: card.statAtk, col: card.primaryHex },
            { label: 'DEF', val: card.statDef, col: card.secondaryHex },
            { label: 'TECH', val: card.statTech, col: rarityMeta.textColor },
          ].map((st) => (
            <div key={st.label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-mono)',
                  fontSize: isCompact ? 9 : 10,
                  color: '#94a3b8',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>{st.label}</span>
                <strong style={{ color: '#e2e8f0' }}>{st.val}</strong>
              </div>
              <div
                style={{
                  height: isCompact ? 3.5 : 4.5,
                  borderRadius: 99,
                  background: 'rgba(148, 163, 184, 0.2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, st.val)}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: st.col,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Hero Inspector Extra Lore + Audio English Motto */}
        {isHero && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              paddingTop: 6,
              borderTop: '1px solid rgba(148, 163, 184, 0.18)',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div style={{ fontSize: 12.2, color: '#cbd5e1', lineHeight: 1.5 }}>{displayFlavor}</div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{
                minHeight: 40,
                justifyContent: 'space-between',
                textAlign: 'left',
                color: '#7dd3fc',
                padding: '6px 10px',
              }}
              onClick={(e) => {
                e.stopPropagation();
                speakEnglish(card.englishMotto, speechRate);
              }}
            >
              <span style={{ fontStyle: 'italic', fontSize: 12 }}>“{card.englishMotto}”</span>
              <Volume2 size={14} style={{ flexShrink: 0 }} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// MAIN HOLOGRAPHIC GACHA & 24-CARD COLLECTOR BINDER MODAL
// ============================================================================

export function TacticalGachaModal(props: TacticalGachaModalProps) {
  if (!props.open) return null;
  return <TacticalGachaSession key={`gacha-${props.accountId}`} {...props} />;
}

function TacticalGachaSession({
  onClose,
  accountId,
  gachaState,
  onUpdateGachaState,
  onGoEarnKeys,
  onOpenWarehouse,
  speechRate = 0.9,
  mpLearningMode,
}: TacticalGachaModalProps) {
  const mpMode = mpLearningMode ?? isWeChatMpLearningMode();
  const [activeTab, setActiveTab] = useState<GachaTab>('draw');
  const [drawPhase, setDrawPhase] = useState<DrawPhase>('idle');
  const [currentOutcome, setCurrentOutcome] = useState<GachaDrawOutcome | null>(null);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [noKeyBanner, setNoKeyBanner] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [rarityFilter, setRarityFilter] = useState<GachaRarity | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<GachaCardCategory | 'ALL'>('ALL');
  const [inspectedCard, setInspectedCard] = useState<GachaCardSpec | null>(null);

  const timersRef = useRef<number[]>([]);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      stopSpeech();
    };
  }, [clearAllTimers]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (inspectedCard) {
          setInspectedCard(null);
        } else {
          clearAllTimers();
          stopSpeech();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearAllTimers, inspectedCard, onClose]);

  const stats = useMemo(() => getGachaCollectionStats(gachaState), [gachaState]);
  const keyShards = Math.max(0, Math.floor(gachaState.keyShards ?? 0));
  const keyShardsPct = Math.min(100, Math.round((keyShards / GACHA_KEY_SHARDS_PER_KEY) * 100));
  const dailyKeysUsed = Math.max(0, Math.floor(gachaState.dailyMissionKeysEarned ?? 0));
  const remainingUnowned = Math.max(0, stats.totalCards - stats.ownedUniqueCount);
  const nextForgeCard = useMemo(
    () => (mpMode ? getNextDeterministicForgeCard(gachaState) : null),
    [gachaState, mpMode]
  );
  const nextForgeCost = nextForgeCard ? getDeterministicForgeKeyCost(nextForgeCard.rarity) : 1;

  const showcaseCards = useMemo(
    () =>
      SHOWCASE_EX_IDS.map((id) => TACTICAL_GACHA_CARDS.find((c) => c.id === id)).filter(
        (c): c is GachaCardSpec => Boolean(c)
      ),
    []
  );
  const activeShowcase =
    (mpMode && nextForgeCard) ||
    showcaseCards[showcaseIdx % Math.max(1, showcaseCards.length)] ||
    TACTICAL_GACHA_CARDS[0];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    const id = window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2800);
    timersRef.current.push(id);
  }, []);

  const revealAllCardsNow = useCallback(
    (outcome: GachaDrawOutcome) => {
      clearAllTimers();
      setDrawPhase('revealing');
      setFlippedIndices(outcome.pulls.map((_, i) => i));
      SFX.gachaReveal(outcome.highestRarity);
    },
    [clearAllTimers]
  );

  const launchCeremony = useCallback(
    (outcome: GachaDrawOutcome) => {
      setCurrentOutcome(outcome);
      setFlippedIndices([]);
      setDrawPhase('charging');
      SFX.gachaCharge();

      // 0.55s Orbital Charge Light Pillar → Staggered 3D Card-Flip Reveal
      const tCharge = window.setTimeout(() => {
        setDrawPhase('revealing');
        outcome.pulls.forEach((entry, i) => {
          const delay = outcome.pulls.length === 1 ? 80 : 120 + i * 190;
          const tFlip = window.setTimeout(() => {
            setFlippedIndices((prev) => (prev.includes(i) ? prev : [...prev, i]));
            SFX.gachaFlip();
            if (i === outcome.pulls.length - 1 || entry.card.rarity === 'EX' || entry.card.rarity === 'UR') {
              const tRev = window.setTimeout(() => {
                SFX.gachaReveal(entry.card.rarity);
              }, 110);
              timersRef.current.push(tRev);
            }
          }, delay);
          timersRef.current.push(tFlip);
        });
      }, 550);
      timersRef.current.push(tCharge);
    },
    []
  );

  const handleDeterministicForge = useCallback(
    (preferredCardId?: string) => {
      if (drawPhase === 'charging') return;
      const targetCard = getNextDeterministicForgeCard(gachaState, preferredCardId);
      const requiredKeys = targetCard ? getDeterministicForgeKeyCost(targetCard.rarity) : 1;

      if (gachaState.keys < requiredKeys) {
        const shortfall = requiredKeys - gachaState.keys;
        SFX.ricochet();
        setInspectedCard(null);
        setActiveTab('draw');
        setNoKeyBanner(
          targetCard
            ? `铸造 ${targetCard.rarity} 级「${sanitizeCardTextForMp(targetCard.name)}」需 ${requiredKeys} 枚星穹密匙（当前 ${gachaState.keys} 枚，还差 ${shortfall} 枚）！完成高难词汇、句法构装与每日满勤积累密匙碎片或宝箱即可合成！`
            : `星穹密匙不足（需 ${requiredKeys} 枚，当前 ${gachaState.keys} 枚，还差 ${shortfall} 枚）！完成星能词阵或句法构装任务即可积累密匙碎片。`
        );
        return;
      }

      setNoKeyBanner('');
      setInspectedCard(null);
      setActiveTab('draw');
      clearAllTimers();
      stopSpeech();

      const forged = forgeDeterministicCard(gachaState, preferredCardId);
      if (!forged) {
        const shortfall = Math.max(1, requiredKeys - gachaState.keys);
        setNoKeyBanner(
          `星穹密匙不足（需 ${requiredKeys} 枚，当前 ${gachaState.keys} 枚，还差 ${shortfall} 枚）！继续积累密匙碎片或通关高难挑战即可铸造。`
        );
        return;
      }

      onUpdateGachaState(forged.nextState, 0);
      const outcome: GachaDrawOutcome = {
        ok: true,
        pulls: [
          {
            card: forged.card,
            isNew: forged.isNew,
            newCount: forged.nextState.ownedCardCounts[forged.card.id] || 1,
            shardsGained: forged.shardsGained,
            bonusCoinsGained: 0,
          },
        ],
        highestRarity: forged.card.rarity,
        totalShardsGained: forged.shardsGained,
        totalBonusCoins: 0,
        nextState: forged.nextState,
      };
      launchCeremony(outcome);
    },
    [clearAllTimers, drawPhase, gachaState, launchCeremony, onUpdateGachaState]
  );

  const handleDraw = useCallback(
    (count: 1 | 5) => {
      if (mpMode) {
        handleDeterministicForge();
        return;
      }
      if (drawPhase === 'charging') return;
      if (gachaState.keys < count) {
        const shortfall = count - gachaState.keys;
        SFX.ricochet();
        setNoKeyBanner(
          count === 5
            ? `五连空投需要 5 枚星穹密匙（当前 ${gachaState.keys} 枚，还差 ${shortfall} 枚）！完成整段语法全通、90 分整单元战役或攒满 ${GACHA_KEY_SHARDS_PER_KEY} 密匙碎片即可合成！`
            : `星穹密匙待补充（当前 0 枚）！常规训练可攒密匙碎片（满 ${GACHA_KEY_SHARDS_PER_KEY} 合成 1 把），高难整单元行动与金箱直出完整密匙！`
        );
        return;
      }

      setNoKeyBanner('');
      clearAllTimers();
      stopSpeech();

      const outcome = performGachaDraw(accountId, count);
      if (!outcome.ok) {
        setNoKeyBanner(outcome.reason || '星穹密匙待补充！完成高难行动或用密匙碎片合成即可开启。');
        return;
      }

      onUpdateGachaState(outcome.nextState, outcome.totalBonusCoins);
      launchCeremony(outcome);
    },
    [accountId, clearAllTimers, drawPhase, gachaState.keys, handleDeterministicForge, launchCeremony, mpMode, onUpdateGachaState]
  );

  const handleCraftKeyShards = () => {
    const res = craftKeyFromKeyShards(accountId);
    if (!res.ok) {
      SFX.ricochet();
      showToast(res.reason || `集齐 ${GACHA_KEY_SHARDS_PER_KEY} 密匙碎片即可合成 +1 星穹密匙`);
      return;
    }
    SFX.pickup('legendary');
    onUpdateGachaState(res.nextState);
    setNoKeyBanner('');
    showToast(`已用 ${GACHA_KEY_SHARDS_PER_KEY} 密匙碎片合成 +1 枚星穹密匙！`);
  };

  const handleExchangeShards = () => {
    const res = exchangeShardsForKey(accountId);
    if (!res.ok) {
      SFX.ricochet();
      showToast(res.reason || `集齐 ${GACHA_SHARDS_PER_KEY} 星芒碎片即可兑换 +1 密匙`);
      return;
    }
    SFX.pickup('legendary');
    onUpdateGachaState(res.nextState);
    setNoKeyBanner('');
    showToast(`已用 ${GACHA_SHARDS_PER_KEY} 星芒碎片兑换 +1 枚星穹密匙！`);
  };

  const handleSetFeatured = (card: GachaCardSpec) => {
    SFX.click();
    const next = setFeaturedGachaCard(accountId, card.id);
    onUpdateGachaState(next);
    const labelName = mpMode ? sanitizeCardTextForMp(card.name) : card.name;
    showToast(`已将「${labelName}」设为大厅王牌展示卡！`);
  };

  const filteredBinderCards = useMemo(() => {
    return TACTICAL_GACHA_CARDS.filter((c) => {
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, rarityFilter]);

  const allRevealed =
    currentOutcome !== null && flippedIndices.length >= currentOutcome.pulls.length;

  return (
    <div
      id="tactical-gacha-modal"
      className="wpicker-backdrop gacha-modal-backdrop"
      onClick={() => {
        clearAllTimers();
        stopSpeech();
        onClose();
      }}
    >
      <div
        className="wpicker-modal gacha-modal-card"
        style={{
          width: 'min(960px, 100%)',
          maxHeight: 'min(93dvh, 860px)',
          background: 'linear-gradient(170deg, #10151E 0%, #090C11 100%)',
          borderColor: 'rgba(255, 255, 255, 0.12)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 28px 72px rgba(0, 0, 0, 0.84)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wpicker-header" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.07)', paddingBottom: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {mpMode ? (
                <span className="mp-scifi-badge">
                  <IconStarlight size={11} /> 100% 确定性阶梯铸造 · 0 随机
                </span>
              ) : (
                <span
                  className="tag"
                  style={{
                    background: 'rgba(226, 184, 107, 0.11)',
                    color: '#E2B86B',
                    border: '1px solid rgba(226, 184, 107, 0.28)',
                  }}
                >
                  <IconCardDeck size={11} /> 稀缺典藏卡池 · 全靠战功免费赢取
                </span>
              )}
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#9AA6B8',
                }}
              >
                图鉴 {stats.ownedUniqueCount}/{stats.totalCards} ({stats.completionPct}%)
              </span>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: dailyKeysUsed >= DAILY_GACHA_KEY_CAP ? '#E2B86B' : '#9AA6B8',
                }}
              >
                今日密匙 {dailyKeysUsed}/{DAILY_GACHA_KEY_CAP}
              </span>
            </div>
            <h2 style={{ fontSize: 19, color: '#F4F6FA', marginTop: 5, letterSpacing: '-0.01em' }}>
              {mpMode ? '星穹典藏图鉴馆 · 阶梯成就铸造' : '王牌军械盲盒 · 24 张稀缺全息图鉴'}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {onOpenWarehouse && (
              <button
                id="btn-gacha-open-warehouse"
                type="button"
                className="btn btn-secondary btn-sm"
                style={{
                  minHeight: 40,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  borderColor: 'rgba(226, 184, 107, 0.32)',
                  color: '#F0CF8E',
                }}
                onClick={() => {
                  SFX.click();
                  clearAllTimers();
                  stopSpeech();
                  onClose();
                  onOpenWarehouse();
                }}
              >
                <IconCrate size={13} /> {mpMode ? '物资仓库' : '战备仓库'}
              </button>
            )}
            <button
              id="btn-close-gacha-modal"
              type="button"
              className="hud-icon-btn"
              style={{ minWidth: 42, minHeight: 42 }}
              onClick={() => {
                clearAllTimers();
                stopSpeech();
                onClose();
              }}
              aria-label={mpMode ? '关闭星穹典藏图鉴馆' : '关闭空投抽卡中心'}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Resource & Tab Strip (v13 clean underline tabs + restrained carbon resource chips) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '2px 2px 8px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            flexShrink: 0,
          }}
        >
          {/* 2 Underline Tabs */}
          <div className="v13-underline-tabs" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              id="gacha-tab-draw"
              type="button"
              className={`v13-underline-tab ${activeTab === 'draw' ? 'active' : ''}`}
              style={{ minHeight: 40 }}
              onClick={() => {
                SFX.click();
                setActiveTab('draw');
              }}
            >
              <IconStarlight size={14} /> {mpMode ? '成就铸造台' : '抽卡空投台'}
            </button>
            <button
              id="gacha-tab-binder"
              type="button"
              className={`v13-underline-tab ${activeTab === 'binder' ? 'active' : ''}`}
              style={{ minHeight: 40 }}
              onClick={() => {
                SFX.click();
                setActiveTab('binder');
              }}
            >
              <Layers size={14} /> {mpMode ? '典藏图鉴' : '王牌图鉴'} ({stats.ownedUniqueCount}/{stats.totalCards})
            </button>
          </div>

          {/* Live Keys, Key Shards (X/100), Star Shards (X/150) & Progress/Pity Counter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
            <span
              id="gacha-key-balance"
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: 12,
                background: 'rgba(226, 184, 107, 0.12)',
                border: '1px solid rgba(226, 184, 107, 0.32)',
                color: '#F0CF8E',
              }}
            >
              <IconKey size={12} /> 星穹密匙 {gachaState.keys}
            </span>

            {/* Mission Key Shards Indicator Bar (X/100) */}
            <div
              id="gacha-key-shards-pill"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 9px',
                borderRadius: 7,
                background: 'rgba(255, 255, 255, 0.04)',
                border:
                  keyShards >= GACHA_KEY_SHARDS_PER_KEY
                    ? '1px solid rgba(226, 184, 107, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.09)',
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                color: '#CBD4E1',
              }}
            >
              <IconBolt size={11} color="#E2B86B" />
              <span>
                密匙碎片 <strong style={{ color: '#F0CF8E' }}>{keyShards}</strong>/{GACHA_KEY_SHARDS_PER_KEY}
              </span>
              <span
                style={{
                  width: 38,
                  height: 4,
                  borderRadius: 99,
                  background: 'rgba(255, 255, 255, 0.1)',
                  overflow: 'hidden',
                  display: 'inline-block',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    width: `${keyShardsPct}%`,
                    height: '100%',
                    background: '#E2B86B',
                    borderRadius: 99,
                  }}
                />
              </span>
              {keyShards >= GACHA_KEY_SHARDS_PER_KEY && (
                <button
                  id="btn-gacha-craft-key-shards"
                  type="button"
                  onClick={handleCraftKeyShards}
                  style={{
                    padding: '2px 7px',
                    borderRadius: 5,
                    border: 'none',
                    background: '#E2B86B',
                    color: '#090C11',
                    fontSize: 10.5,
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  合成 +1
                </button>
              )}
            </div>

            <span
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                color: '#CBD4E1',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
              }}
            >
              <IconStarlight size={11} color="#C084FC" /> 星芒碎片 {gachaState.starShards}/{GACHA_SHARDS_PER_KEY}
            </span>

            {mpMode ? (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                  color: '#9AA6B8',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {remainingUnowned > 0 ? (
                  <>
                    剩余待铸造 <strong style={{ color: '#F0CF8E' }}>{remainingUnowned}</strong> 张
                  </>
                ) : (
                  <strong style={{ color: '#2dd48a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <IconCheck size={12} /> 24 张全图鉴已集齐
                  </strong>
                )}
              </span>
            ) : (
              <span
                id="gacha-pity-strip"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  color: '#9AA6B8',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                保底 SR+ <strong style={{ color: '#CBD4E1' }}>{stats.pullsToSrPity}</strong> · SSR+{' '}
                <strong style={{ color: '#F0CF8E' }}>{stats.pullsToSsrPity}</strong> · UR+{' '}
                <strong style={{ color: '#FDA4AF' }}>{stats.pullsToUrPity}</strong> · EX{' '}
                <strong style={{ color: '#E2B86B' }}>{stats.pullsToExPity}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Status Toast */}
        {toastMsg && (
          <div
            className="range3d-killfeed ok"
            style={{ width: '100%', justifyContent: 'center', padding: '7px 12px', flexShrink: 0 }}
          >
            <CheckCircle2 size={14} /> {toastMsg}
          </div>
        )}

        {/* Scrollable Content Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            paddingRight: 2,
          }}
        >
          {/* ==================== TAB 1: DRAW / DETERMINISTIC FORGE STAGE & CEREMONY ==================== */}
          {activeTab === 'draw' && (
            <>
              {/* PHASE: CHARGING ORBITAL DROP BEAM (0.55s) */}
              {drawPhase === 'charging' && currentOutcome && (
                <div
                  className={`panel-inset gacha-stage gacha-stage-beam beam-${currentOutcome.highestRarity}`}
                  style={{
                    minHeight: 340,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 16,
                    position: 'relative',
                    overflow: 'hidden',
                    background: `radial-gradient(circle at 50% 50%, ${RARITY_BEAM_COLORS[currentOutcome.highestRarity].halo}, #090C11 72%)`,
                    borderColor: RARITY_BEAM_COLORS[currentOutcome.highestRarity].core,
                  }}
                >
                  {/* Vertical Orbital Light Pillar */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '50%',
                      width: currentOutcome.highestRarity === 'EX' ? 110 : 68,
                      transform: 'translateX(-50%)',
                      background: `linear-gradient(180deg, transparent 0%, ${RARITY_BEAM_COLORS[currentOutcome.highestRarity].core} 50%, transparent 100%)`,
                      opacity: 0.72,
                      pointerEvents: 'none',
                    }}
                  />
                  <IconStarlight size={46} color={RARITY_BEAM_COLORS[currentOutcome.highestRarity].core} />
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#F4F6FA',
                      textAlign: 'center',
                      position: 'relative',
                      zIndex: 2,
                    }}
                  >
                    {mpMode
                      ? RARITY_BEAM_COLORS[currentOutcome.highestRarity].mpLabel
                      : RARITY_BEAM_COLORS[currentOutcome.highestRarity].label}
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40, position: 'relative', zIndex: 2 }}
                    onClick={() => revealAllCardsNow(currentOutcome)}
                  >
                    跳过充能动画 →
                  </button>
                </div>
              )}

              {/* PHASE: 3D CARD-FLIP REVEAL */}
              {drawPhase === 'revealing' && currentOutcome && (
                <div
                  className="panel-inset"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                    background: 'linear-gradient(165deg, #111622 0%, #090C11 100%)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        className="tag"
                        style={{
                          background: GACHA_RARITY_META[currentOutcome.highestRarity].badgeBg,
                          color: GACHA_RARITY_META[currentOutcome.highestRarity].textColor,
                          fontWeight: 900,
                        }}
                      >
                        <Award size={12} /> {mpMode ? '铸造解锁' : '最高斩获'}：{GACHA_RARITY_META[currentOutcome.highestRarity].label}
                      </span>
                      {currentOutcome.totalShardsGained > 0 && (
                        <span
                          className="tag"
                          style={{
                            color: '#CBD4E1',
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.09)',
                          }}
                        >
                          {mpMode ? `星芒结晶 +${currentOutcome.totalShardsGained} 碎片` : `重复转化 +${currentOutcome.totalShardsGained} 星芒碎片`}
                        </span>
                      )}
                      {!mpMode && currentOutcome.totalBonusCoins > 0 && (
                        <span className="tag tag-amber">
                          +{currentOutcome.totalBonusCoins.toLocaleString()} 星盾币
                        </span>
                      )}
                    </div>

                    {!allRevealed && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 38 }}
                        onClick={() => revealAllCardsNow(currentOutcome)}
                      >
                        一键全翻
                      </button>
                    )}
                  </div>

                  {/* Pulled / Forged Cards Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        currentOutcome.pulls.length === 1
                          ? 'minmax(0, 310px)'
                          : 'repeat(auto-fit, minmax(162px, 1fr))',
                      justifyContent: 'center',
                      gap: 10,
                    }}
                  >
                    {currentOutcome.pulls.map((entry, idx) => {
                      const isFlipped = flippedIndices.includes(idx);
                      const rMeta = GACHA_RARITY_META[entry.card.rarity];

                      if (!isFlipped) {
                        return (
                          <button
                            key={`back-${idx}`}
                            type="button"
                            onClick={() => {
                              setFlippedIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
                              SFX.gachaFlip();
                              SFX.gachaReveal(entry.card.rarity);
                            }}
                            style={{
                              minHeight: currentOutcome.pulls.length === 1 ? 300 : 210,
                              borderRadius: 12,
                              background: 'linear-gradient(155deg, #161D2A 0%, #0C1018 100%)',
                              border: `1.5px solid ${rMeta.textColor}88`,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              cursor: 'pointer',
                              color: rMeta.textColor,
                            }}
                          >
                            <IconStarlight size={26} />
                            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                              {mpMode ? 'STAR FORGE' : 'APEX DROP'}
                            </strong>
                            <span style={{ fontSize: 11, color: '#9AA6B8' }}>点击翻开全息卡</span>
                          </button>
                        );
                      }

                      return (
                        <div key={`pull-${idx}-${entry.card.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <TacticalCardFace
                            card={entry.card}
                            size={currentOutcome.pulls.length === 1 ? 'lg' : 'sm'}
                            isNew={entry.isNew}
                            ownedCount={entry.newCount}
                            isFeatured={gachaState.featuredCardId === entry.card.id}
                            speechRate={speechRate}
                            mpLearningMode={mpMode}
                            onClick={() => {
                              SFX.click();
                              setInspectedCard(entry.card);
                            }}
                          />
                          {!entry.isNew && (
                            <div
                              style={{
                                fontSize: 10.5,
                                textAlign: 'center',
                                color: '#9AA6B8',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              {mpMode
                                ? `全图鉴回馈 +${entry.shardsGained} 星芒碎片`
                                : `重复 +${entry.shardsGained} 碎片 · +${entry.bonusCoinsGained} 币`}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Post-Reveal Action Bar (Single Primary CTA discipline) */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', paddingTop: 4 }}>
                    {mpMode ? (
                      <>
                        <button
                          type="button"
                          className="btn gacha-forge-btn btn-primary"
                          style={{ minHeight: 44, padding: '8px 18px' }}
                          onClick={() => handleDeterministicForge()}
                        >
                          <IconStarlight size={15} />{' '}
                          {nextForgeCard
                            ? gachaState.keys >= nextForgeCost
                              ? `继续铸造下一张 ${nextForgeCard.rarity} 卡（${nextForgeCost} 密匙 · 剩 ${gachaState.keys}）`
                              : `下一张 ${nextForgeCard.rarity} 卡需 ${nextForgeCost} 密匙（还差 ${nextForgeCost - gachaState.keys} 把）`
                            : `继续铸造星芒结晶（1 密匙 · 剩 ${gachaState.keys}）`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 44 }}
                          onClick={() => {
                            SFX.click();
                            setActiveTab('binder');
                            setDrawPhase('idle');
                          }}
                        >
                          <Layers size={14} /> 去图鉴定向铸造
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 44 }}
                          onClick={() => {
                            SFX.click();
                            setDrawPhase('idle');
                          }}
                        >
                          返回铸造台
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 44, padding: '8px 16px' }}
                          onClick={() => handleDraw(1)}
                        >
                          <IconKey size={14} /> 再抽 1 次（剩余 {gachaState.keys} 密匙）
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: 44, padding: '8px 18px' }}
                          onClick={() => handleDraw(5)}
                        >
                          <IconStarlight size={14} /> 五连空投（5 密匙 · 加速保底）
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 44 }}
                          onClick={() => {
                            SFX.click();
                            setDrawPhase('idle');
                          }}
                        >
                          返回空投台
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* PHASE: IDLE SPOTLIGHT BANNER (Obsidian museum showcase so EX card is hero!) */}
              {drawPhase === 'idle' && (
                <div
                  className="panel-inset"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: 18,
                    alignItems: 'center',
                    padding: '18px 16px',
                    background: 'linear-gradient(155deg, #131926 0%, #0B0F17 78%)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  {/* Left: Interactive 3D Showcase / Next Deterministic Forge Card */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 295, width: '100%', margin: '0 auto' }}>
                    {mpMode && nextForgeCard && (
                      <div style={{ textAlign: 'center', fontSize: 11.5, fontWeight: 700, color: '#9AA6B8', fontFamily: 'var(--font-mono)' }}>
                        下一张确定铸造目标 · NO.{nextForgeCard.serialNo} · {nextForgeCost} 密匙
                      </div>
                    )}
                    <TacticalCardFace
                      card={activeShowcase}
                      size="md"
                      isFeatured={gachaState.featuredCardId === activeShowcase.id}
                      ownedCount={gachaState.ownedCardCounts[activeShowcase.id]}
                      speechRate={speechRate}
                      mpLearningMode={mpMode}
                      onClick={() => {
                        SFX.click();
                        setInspectedCard(activeShowcase);
                      }}
                    />
                    {!mpMode && (
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                        {showcaseCards.map((sc, i) => (
                          <button
                            key={sc.id}
                            type="button"
                            className={`btn btn-sm ${i === showcaseIdx ? 'btn-outline-gold' : 'btn-secondary'}`}
                            style={{ minHeight: 36, fontSize: 11.5, padding: '4px 12px', fontFamily: 'var(--font-mono)' }}
                            onClick={() => {
                              SFX.click();
                              setShowcaseIdx(i);
                            }}
                          >
                            EX-{i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right: Mission-Earned Key Sources + Restrained Forge / Draw CTAs */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {mpMode ? (
                          <>
                            <span className="mp-scifi-badge">
                              <IconCrown size={11} /> 100% 确定解锁新典藏卡
                            </span>
                            <span
                              className="tag"
                              style={{
                                background: 'rgba(255, 255, 255, 0.04)',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                color: '#9AA6B8',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              R:1 · SR:2 · SSR:3 · UR:5 · EX:8 密匙
                            </span>
                          </>
                        ) : (
                          <>
                            <span
                              className="tag"
                              style={{
                                background: 'rgba(226, 184, 107, 0.12)',
                                border: '1px solid rgba(226, 184, 107, 0.3)',
                                color: '#F0CF8E',
                              }}
                            >
                              <IconCrown size={11} /> 稀缺典藏 · 真实战功铸就
                            </span>
                            <span
                              className="tag"
                              style={{
                                background: 'rgba(255, 255, 255, 0.04)',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                color: '#CBD4E1',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              {GACHA_SR_PITY_THRESHOLD}抽SR+ · {GACHA_SSR_PITY_THRESHOLD}抽SSR+ · {GACHA_UR_PITY_THRESHOLD}抽UR+ · {GACHA_EX_PITY_THRESHOLD}抽EX
                            </span>
                          </>
                        )}
                      </div>
                      <h3 style={{ fontSize: 18, color: '#F4F6FA', marginTop: 8, letterSpacing: '-0.01em' }}>
                        {mpMode
                          ? '完成高难词汇与句法任务，积累星穹密匙阶梯铸造'
                          : '攻克硬核学习里程碑，赢取稀缺星穹密匙'}
                      </h3>
                      <div style={{ fontSize: 12.2, color: '#9AA6B8', marginTop: 4, lineHeight: 1.55 }}>
                        {mpMode
                          ? `阶梯密匙铸造：R 1把 · SR 2把 · SSR 3把 · UR 5把 · EX 8把（日获密匙上限 ${DAILY_GACHA_KEY_CAP} 把 · ${GACHA_KEY_SHARDS_PER_KEY} 密匙碎片或 ${GACHA_SHARDS_PER_KEY} 星芒碎片合 1 把）。`
                          : `稀缺爆率公示：R ${GACHA_RARITY_META.R.dropRatePct}% · SR ${GACHA_RARITY_META.SR.dropRatePct}% · SSR ${GACHA_RARITY_META.SSR.dropRatePct}% · UR ${GACHA_RARITY_META.UR.dropRatePct}% · EX ${GACHA_RARITY_META.EX.dropRatePct}%（日上限 ${DAILY_GACHA_KEY_CAP} 密匙 · ${GACHA_SHARDS_PER_KEY} 碎片换 1 把）`}
                      </div>
                    </div>

                    {/* 4 Free Mission-Earned Key Source Chips (Neutral carbon + geometric UiIcons) */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(154px, 1fr))',
                        gap: 7,
                      }}
                    >
                      {GACHA_KEY_SOURCES.map((src) => (
                        <div
                          key={src.id}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            fontSize: 11.8,
                          }}
                        >
                          <span style={{ color: '#CBD4E1', display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <GachaKeySourceIcon id={src.id} size={13} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {mpMode ? sanitizeCardTextForMp(src.label) : src.label}
                            </span>
                          </span>
                          <strong style={{ color: '#E2B86B', fontFamily: 'var(--font-mono)', flexShrink: 0, fontSize: 11.5 }}>
                            {src.rewardText}
                          </strong>
                        </div>
                      ))}
                    </div>

                    {/* Forge (MP) OR Draw (Web: Single = Matte Graphite, 5x = Sole Champagne Gold Primary CTA!) */}
                    {mpMode ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button
                          id="btn-gacha-draw-1"
                          type="button"
                          className="btn gacha-forge-btn btn-primary"
                          style={{
                            flex: '1 1 240px',
                            minHeight: 48,
                            fontWeight: 800,
                            fontSize: 14,
                          }}
                          onClick={() => handleDeterministicForge()}
                        >
                          <IconStarlight size={16} />
                          {nextForgeCard
                            ? gachaState.keys >= nextForgeCost
                              ? `确定铸造 ${nextForgeCard.rarity} 典藏卡（${nextForgeCost} 密匙 · 100% 必得）`
                              : `铸造 ${nextForgeCard.rarity} 典藏卡需 ${nextForgeCost} 密匙（还差 ${nextForgeCost - gachaState.keys} 把）`
                            : '成就铸造星芒结晶（1 密匙 · +30 星芒碎片）'}
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        <button
                          id="btn-gacha-draw-1"
                          type="button"
                          className="btn btn-secondary"
                          style={{
                            flex: '1 1 150px',
                            minHeight: 48,
                            fontWeight: 700,
                            fontSize: 14,
                          }}
                          onClick={() => handleDraw(1)}
                        >
                          <IconKey size={15} /> 单抽空投 (1 密匙)
                        </button>
                        <button
                          id="btn-gacha-draw-5"
                          type="button"
                          className="btn btn-primary"
                          style={{
                            flex: '1 1 185px',
                            minHeight: 48,
                            fontWeight: 800,
                            fontSize: 14,
                          }}
                          onClick={() => handleDraw(5)}
                        >
                          <IconStarlight size={15} /> 五连空投 (5 密匙 · 加速保底)
                        </button>
                      </div>
                    )}

                    {/* Shard Exchange Quick Pill when >= GACHA_SHARDS_PER_KEY (150) */}
                    {gachaState.starShards >= GACHA_SHARDS_PER_KEY && (
                      <button
                        id="btn-gacha-exchange-shard"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{
                          minHeight: 42,
                          borderColor: 'rgba(226, 184, 107, 0.36)',
                          color: '#F0CF8E',
                        }}
                        onClick={handleExchangeShards}
                      >
                        <IconBolt size={14} /> 消耗 {GACHA_SHARDS_PER_KEY} 星芒碎片兑换 +1 星穹密匙（当前 {gachaState.starShards}）
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Motivating Zero-Key Prompt Banner (Restrained carbon + champagne accent stripe) */}
              {(noKeyBanner || gachaState.keys === 0) && drawPhase !== 'charging' && (
                <div
                  id="gacha-earn-keys-banner"
                  className="panel-inset"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    background: '#111722',
                    borderColor: 'rgba(255, 255, 255, 0.09)',
                    borderLeft: '3px solid #E2B86B',
                  }}
                >
                  <div style={{ flex: '1 1 240px', fontSize: 12.8, color: '#E2E8F0', lineHeight: 1.5 }}>
                    <strong>
                      {noKeyBanner ||
                        (mpMode
                          ? `星穹密匙待补充！完成星能词阵、句法构装或攒满 ${GACHA_KEY_SHARDS_PER_KEY} 密匙碎片，即可合成密匙阶梯铸造典藏卡！`
                          : `星穹密匙待补充！常规训练攒密匙碎片（满 ${GACHA_KEY_SHARDS_PER_KEY} 合 1 把），整段语法全通与 90 分整单元战役直奖完整密匙！`)}
                    </strong>
                  </div>
                  <button
                    id="btn-gacha-go-earn"
                    type="button"
                    className="btn btn-outline-gold btn-sm"
                    style={{ minHeight: 42, padding: '8px 14px', fontWeight: 700 }}
                    onClick={() => {
                      SFX.click();
                      clearAllTimers();
                      stopSpeech();
                      onGoEarnKeys();
                    }}
                  >
                    <IconCrosshair size={14} /> {mpMode ? '去星能词阵赢密匙' : '去闯关赢密匙'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* ==================== TAB 2: 24-CARD HOLOGRAPHIC COLLECTOR BINDER ==================== */}
          {activeTab === 'binder' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Rarity Filter + Shard Exchange Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div className="v13-sector-strip" style={{ flex: '1 1 auto' }}>
                  <button
                    type="button"
                    className={`v13-sector-chip ${rarityFilter === 'ALL' ? 'active' : ''}`}
                    style={{ minHeight: 38 }}
                    onClick={() => setRarityFilter('ALL')}
                  >
                    全部 ({stats.ownedUniqueCount}/{stats.totalCards})
                  </button>
                  {GACHA_RARITY_ORDER.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`v13-sector-chip ${rarityFilter === r ? 'active' : ''}`}
                      style={{
                        minHeight: 38,
                        fontFamily: 'var(--font-mono)',
                      }}
                      onClick={() => setRarityFilter(r)}
                    >
                      {r} ({stats.byRarity[r].owned}/{stats.byRarity[r].total})
                    </button>
                  ))}
                </div>

                <button
                  id="btn-gacha-binder-exchange"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{
                    minHeight: 38,
                    borderColor:
                      gachaState.starShards >= GACHA_SHARDS_PER_KEY
                        ? 'rgba(226, 184, 107, 0.45)'
                        : undefined,
                  }}
                  disabled={gachaState.starShards < GACHA_SHARDS_PER_KEY}
                  onClick={handleExchangeShards}
                >
                  <IconStarlight size={13} /> 碎片换密匙 ({gachaState.starShards}/{GACHA_SHARDS_PER_KEY})
                </button>
              </div>

              {/* Category Filter Strip (Horizontal scroll, geometric UiIcons, 0 emojis) */}
              <div className="v13-sector-strip">
                <button
                  type="button"
                  className={`v13-sector-chip ${categoryFilter === 'ALL' ? 'active' : ''}`}
                  style={{ minHeight: 38, fontSize: 11.8 }}
                  onClick={() => setCategoryFilter('ALL')}
                >
                  全部类型
                </button>
                {(Object.keys(GACHA_CATEGORY_META) as GachaCardCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`v13-sector-chip ${categoryFilter === cat ? 'active' : ''}`}
                    style={{ minHeight: 38, fontSize: 11.8 }}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    <GachaCategoryIcon category={cat} mpMode={mpMode} size={12} />
                    <span>{mpMode ? MP_CATEGORY_LABELS[cat] : GACHA_CATEGORY_META[cat].label}</span>
                  </button>
                ))}
              </div>

              {/* 24-Card Collector Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))',
                  gap: 10,
                }}
              >
                {filteredBinderCards.map((card) => {
                  const count = gachaState.ownedCardCounts[card.id] || 0;
                  const owned = count > 0;
                  const rMeta = GACHA_RARITY_META[card.rarity];
                  const catMeta = GACHA_CATEGORY_META[card.category];
                  const cardDisplayName = mpMode ? sanitizeCardTextForMp(card.name) : card.name;
                  const catDisplayLabel = mpMode ? MP_CATEGORY_LABELS[card.category] : catMeta.label;

                  if (!owned) {
                    return (
                      <div
                        key={card.id}
                        role={mpMode ? 'button' : undefined}
                        tabIndex={mpMode ? 0 : undefined}
                        onClick={
                          mpMode
                            ? () => {
                                SFX.click();
                                setInspectedCard(card);
                              }
                            : undefined
                        }
                        onKeyDown={
                          mpMode
                            ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  SFX.click();
                                  setInspectedCard(card);
                                }
                              }
                            : undefined
                        }
                        style={{
                          borderRadius: 12,
                          padding: '10px 9px',
                          background: '#0E131C',
                          border: '1px dashed rgba(255, 255, 255, 0.14)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 8,
                          minHeight: 204,
                          opacity: mpMode ? 0.94 : 0.82,
                          cursor: mpMode ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontFamily: 'var(--font-mono)' }}>
                          <span style={{ color: rMeta.textColor, fontWeight: 800 }}>{card.rarity}</span>
                          <span style={{ color: '#647287' }}>NO.{card.serialNo}</span>
                        </div>
                        <div
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            borderRadius: 8,
                            background: '#090C11',
                            color: '#647287',
                            padding: '8px 6px',
                            textAlign: 'center',
                          }}
                        >
                          <IconLock size={22} color={`${rMeta.textColor}88`} />
                          <span style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <GachaCategoryIcon category={card.category} mpMode={mpMode} size={11} />
                            <span>{catDisplayLabel}</span>
                          </span>
                          {mpMode && (
                            <span style={{ fontSize: 11, color: '#cbd5e1', fontWeight: 700, lineHeight: 1.3 }}>
                              {cardDisplayName}
                            </span>
                          )}
                        </div>
                        {mpMode ? (
                          (() => {
                            const cardCost = getDeterministicForgeKeyCost(card.rarity);
                            const canAfford = gachaState.keys >= cardCost;
                            return (
                              <button
                                id={`btn-binder-forge-${card.id}`}
                                type="button"
                                className="gacha-binder-forge-chip"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 4,
                                  opacity: canAfford ? 1 : 0.78,
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  SFX.click();
                                  setInspectedCard(card);
                                }}
                              >
                                <IconCrosshair size={11} />
                                {canAfford
                                  ? `定向铸造（${cardCost} 密匙）`
                                  : `需 ${cardCost} 密匙（差 ${cardCost - gachaState.keys}）`}
                              </button>
                            );
                          })()
                        ) : (
                          <div style={{ textAlign: 'center', fontSize: 11.5, color: '#647287', fontWeight: 700 }}>
                            ??? · 空投解锁
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <TacticalCardFace
                      key={card.id}
                      card={card}
                      size="sm"
                      ownedCount={count}
                      isFeatured={gachaState.featuredCardId === card.id}
                      speechRate={speechRate}
                      mpLearningMode={mpMode}
                      onClick={() => {
                        SFX.click();
                        setInspectedCard(card);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ==================== FULL-SIZE 3D TILT CARD INSPECTOR OVERLAY ==================== */}
        {inspectedCard && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 120,
              background: 'rgba(6, 9, 14, 0.90)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => setInspectedCard(null)}
          >
            <div
              style={{
                width: 'min(360px, 100%)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <TacticalCardFace
                card={inspectedCard}
                size="lg"
                ownedCount={gachaState.ownedCardCounts[inspectedCard.id]}
                isFeatured={gachaState.featuredCardId === inspectedCard.id}
                speechRate={speechRate}
                mpLearningMode={mpMode}
              />

              <div style={{ display: 'flex', gap: 8 }}>
                {(gachaState.ownedCardCounts[inspectedCard.id] || 0) > 0 ? (
                  <button
                    id="btn-gacha-set-featured"
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, minHeight: 44 }}
                    disabled={gachaState.featuredCardId === inspectedCard.id}
                    onClick={() => handleSetFeatured(inspectedCard)}
                  >
                    <IconCrown size={15} />
                    {gachaState.featuredCardId === inspectedCard.id ? '已设为大厅王牌卡' : '设为大厅王牌卡'}
                  </button>
                ) : mpMode ? (
                  (() => {
                    const inspectedCost = getDeterministicForgeKeyCost(inspectedCard.rarity);
                    const shortfall = Math.max(0, inspectedCost - gachaState.keys);
                    return (
                      <button
                        id="btn-gacha-targeted-forge"
                        type="button"
                        className="btn gacha-forge-btn btn-primary"
                        style={{ flex: 1, minHeight: 44 }}
                        onClick={() => handleDeterministicForge(inspectedCard.id)}
                      >
                        <IconCrosshair size={15} />
                        {shortfall === 0
                          ? `定向铸造 ${inspectedCard.rarity} 卡（${inspectedCost} 密匙）`
                          : `需 ${inspectedCost} 密匙（当前 ${gachaState.keys} · 还差 ${shortfall} 把）`}
                      </button>
                    );
                  })()
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 44, padding: '0 16px' }}
                  onClick={() => setInspectedCard(null)}
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
