// ============================================================================
// WECHAT MINI-PROGRAM COMPLIANCE & SCI-FI ENERGY LEARNING MODE UTILITIES
// - Plain Web browsers (without `?mp_mode=learning` or `?platform=wechat_mp`
//   or Mini-Program WebView UA) ALWAYS remain in full v11 Web mode (`false`).
// - Only WeChat Mini-Program or explicit `?mp_mode=learning` activates
//   review-safe Sci-Fi Energy Decoder framing, deterministic collection
//   forging, guest trial auto-entry, and zero-payment free-review mode.
// ============================================================================

import { NOVA_CASTERS, type NovaCasterSpec } from '../global/sciFiBlasterCatalog';

export interface MpSafeBlasterInfo {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
  coreHex: string;
}

interface WeChatComplianceWindow extends Window {
  __wxjs_environment?: string;
  __APEX_TTS_BASE_URL__?: string;
}

function getQueryParam(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return null;
    const params = new URLSearchParams(window.location.search);
    const val = params.get(key);
    return val === null ? null : val.trim();
  } catch {
    return null;
  }
}

/**
 * Returns true when running inside WeChat Mini-Program WebView or explicitly
 * simulated via `?platform=wechat_mp` (unless overridden with `?platform=web`).
 */
export function isWeChatMpEnv(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const queryPlatform = (getQueryParam('platform') || '').toLowerCase();
    if (queryPlatform === 'web' || queryPlatform === 'native_app') {
      return false;
    }
    if (queryPlatform === 'wechat_mp') {
      return true;
    }
    const win = window as WeChatComplianceWindow;
    if (win.__wxjs_environment === 'miniprogram') {
      return true;
    }
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    return /miniProgram/i.test(ua);
  } catch {
    return false;
  }
}

/**
 * Returns true ONLY when `?mp_mode=learning` is present, OR when running in
 * WeChat Mini-Program without `?mp_mode=full`. Plain Web browsers return false.
 */
export function isWeChatMpLearningMode(): boolean {
  const mpMode = (getQueryParam('mp_mode') || '').toLowerCase();
  if (mpMode === 'learning') return true;
  if (mpMode === 'full') return false;
  return isWeChatMpEnv();
}

/**
 * Returns true in WeChat MP first-release free review mode (hides all payment
 * buttons, sandbox billing buttons, and external iOS purchase links unless
 * explicitly enabled with `?mp_pay=1`).
 */
export function isWeChatMpFreeReviewMode(): boolean {
  return isWeChatMpLearningMode() && getQueryParam('mp_pay') !== '1';
}

/**
 * Returns true when URL requests immediate guest trial entry (`?guest=1`).
 */
export function isGuestAutoEntryRequested(): boolean {
  return getQueryParam('guest') === '1';
}

/**
 * Reads optional static TTS audio CDN base URL from `?tts_base=...` or
 * `window.__APEX_TTS_BASE_URL__` for Android WeChat XWeb speech fallback.
 */
export function getConfiguredTtsBaseUrl(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const queryBase = getQueryParam('tts_base');
    const winBase = (window as WeChatComplianceWindow).__APEX_TTS_BASE_URL__;
    const raw = (queryBase || (typeof winBase === 'string' ? winBase : '')).trim();
    if (!raw) return null;
    if (!/^(https?:\/\/|\/|\.\.?\/)/i.test(raw)) return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

const MP_COPY_REPLACEMENTS: Array<[RegExp, string]> = [
  // Multi-word compound phrases first so they map cleanly without leftovers or duplication
  [/K1[–—-]K12/gi, '分级情景'],
  [/\bK12\b/gi, '分级情景'],
  [/海淀期末真题|海淀真题|各地真题|近3年真题|近三年真题|期末真题|中考真题|高考真题|名校真题|真题/g, '高频情景例句'],
  [/学科辅导|课外培优|同步辅导|培优|提分/g, '词汇记忆强化'],
  [/期末考试|单元测试|模拟考试|中考|高考|考试|期末/g, '阶段词汇检测'],
  [/王牌军械盲盒抽卡|全息抽卡机|盲盒抽卡机|盲盒抽卡|王牌军械盲盒|全息抽卡|抽卡空投台|抽卡机|盲盒|抽卡/g, '星穹典藏铸造'],
  [/五连空投|五连抽|单抽/g, '确定铸造'],
  [/爆率|掉率|保底/g, '铸造进度'],
  [/3D\s*换枪\/皮肤|3D\s*换枪|换枪/g, '星能器校准'],
  [/3D\s*靶场|特勤靶场|苍穹\s*3D\s*靶场|靶场/g, '星能词阵台'],
  [/战术突击步枪|突击步枪|卡宾步枪|无托步枪|特战步枪|战斗步枪|射手步枪|狙击步枪|步枪/g, '星能脉冲解码器'],
  [/消音冲锋枪|脉冲冲锋枪|穿甲冲锋枪|微型冲锋枪|冲锋枪/g, '声波谐振解码器'],
  [/破门霰弹枪|连发霰弹枪|词阵霰弹枪|霰弹枪|散弹枪/g, '光束散射解码器'],
  [/弹链机枪|弹鼓机枪|通用机枪|轻机枪|机枪/g, '持续光能发射器'],
  [/战术栓狙|极速狙|穿甲重狙|冰川重狙|重狙|狙击枪|栓狙/g, '光学聚焦解码仪'],
  [/战术手枪|手枪副武|手枪|重型手炮|手炮/g, '便携星能脉冲仪'],
  [/主战枪械|战术枪械|军械库|军械|枪械|枪族|名枪|主枪/g, '星能解码器'],
  [/磁轨炮|轨道炮/g, '磁能聚焦轨'],
  [/考前冲刺|考前突击|突击冲刺|30天突击|突击模式|突击/g, '高效词汇强化'],
  [/爆头击杀|精准爆头|爆头/g, '精准共振'],
  [/击杀|消灭|点杀|斩杀|击毙/g, '净化'],
  [/弹匣|弹鼓|弹链|弹药|子弹/g, '能量槽'],
  [/血条|生命值/g, '护盾值'],
  [/开火|开枪|点射|连射|扫射|试射|射击/g, '发射脉冲'],
  [/火药|枪声|枪响|枪口|枪膛|枪身|枪管|拉栓|退壳|换弹/g, '充能校准'],
  [/手榴弹|破片手雷|手雷|炸药/g, '星能脉冲球'],
  [/空降作战|空降/g, '跃迁进入'],
];

/**
 * Pure text transformer that maps military/firearm/gacha/exam copy to
 * WeChat Mini-Program review-safe Sci-Fi Energy & Vocabulary Tool copy.
 */
export function applyMpCopySanitization(text: string): string {
  if (!text) return text;
  let result = text;
  for (const [pattern, replacement] of MP_COPY_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Sanitizes tactical/firearm/gacha/exam wording ONLY when `isWeChatMpLearningMode()`
 * is true. In plain Web browsers, returns `text` byte-for-byte unchanged.
 */
export function sanitizeTacticalCopyForMp(text: string): string {
  if (!text || !isWeChatMpLearningMode()) return text;
  return applyMpCopySanitization(text);
}

const CASTER_ZH_META: Record<string, { name: string; subtitle: string }> = {
  'nova-prism-01': {
    name: '星穹棱镜解码器',
    subtitle: '标准蓝晶脉冲 · 稳定词义校准光束',
  },
  'nova-aero-paint': {
    name: '流光彩绘发射器',
    subtitle: '双色星雾能量 · 轻快节奏语音互动',
  },
  'nova-sonic-wave': {
    name: '声波脉冲谐振器',
    subtitle: '高频声纹律动 · 精准听辨共振增益',
  },
  'nova-chroma-sprayer': {
    name: '虹彩星云喷绘器',
    subtitle: '宽幅星辉能量 · 轻量连击词汇充能',
  },
  'nova-solar-scatter': {
    name: '耀斑散射光束器',
    subtitle: '五向太阳棱镜 · 近距广域护盾净化',
  },
  'nova-echo-arc': {
    name: '回声电弧谐振仪',
    subtitle: '蓝紫星弧脉冲 · 连续答对加速充能',
  },
  'nova-photon-fan': {
    name: '光子扇阵展开器',
    subtitle: '多束稳态光栅 · 持续扫描词阵节点',
  },
  'nova-cryo-lens': {
    name: '极光晶镜聚焦仪',
    subtitle: '冰晶光学锁距 · 远距高频精准共振',
  },
  'nova-falcon-bow': {
    name: '苍鹰光羽能量弓',
    subtitle: '静音光箭追踪 · 声呐透视全景解析',
  },
  'nova-aurora-bow': {
    name: '极光丝带能量弓',
    subtitle: '双频彩翼光弦 · 优雅流光精准锁定',
  },
  'nova-starlight-blade': {
    name: '星辉光弧解译刃',
    subtitle: '骑士圣金棱镜 · 三连共振激发星弧',
  },
  'nova-nebula-paint': {
    name: '星云彩晶发射塔',
    subtitle: '高容星尘能量 · 持久续航稳定输出',
  },
  'nova-chrono-beam': {
    name: '时序光学逻辑仪',
    subtitle: '精密相位聚焦 · 上下文线索秒速定位',
  },
  'nova-plasma-vortex': {
    name: '涡旋星环展开核',
    subtitle: '环形能量波纹 · 群组词阵同步解码',
  },
  'nova-orbit-gauss': {
    name: '天穹磁能聚焦轨',
    subtitle: '12MJ 超导星光 · 全屏能量贯穿校准',
  },
  'nova-celestial-crest': {
    name: '星穹圣徽权杖仪',
    subtitle: '典藏全息晶核 · 满级荣誉星能共振',
  },
};

const WEAPON_TO_CASTER_ID: Record<string, string> = {
  'wp-basic': 'nova-prism-01',
  'ar-car15': 'nova-aero-paint',
  'ar-akm': 'nova-echo-arc',
  'ar-qbz95': 'nova-chrono-beam',
  'wp-iron': 'nova-prism-01',
  'ar-aug': 'nova-cryo-lens',
  'wp-scar': 'nova-plasma-vortex',
  'ar-asval': 'nova-echo-arc',
  k437_blade: 'nova-starlight-blade',
  'smg-uzi': 'nova-chroma-sprayer',
  'wp-mp5': 'nova-sonic-wave',
  vector_pulse: 'nova-sonic-wave',
  'smg-mp7': 'nova-echo-arc',
  'smg-p90': 'nova-nebula-paint',
  m870_dragon: 'nova-solar-scatter',
  'sg-m1014': 'nova-photon-fan',
  'sg-s12k': 'nova-plasma-vortex',
  'lmg-m249': 'nova-nebula-paint',
  'lmg-qjb201': 'nova-photon-fan',
  'lmg-pkm': 'nova-plasma-vortex',
  'dmr-mini14': 'nova-chrono-beam',
  'dmr-sks': 'nova-chrono-beam',
  'dmr-vss': 'nova-cryo-lens',
  'dmr-sr25': 'nova-cryo-lens',
  'snp-m700': 'nova-cryo-lens',
  'snp-r93': 'nova-cryo-lens',
  'wp-diamond': 'nova-cryo-lens',
  'pst-g18': 'nova-aero-paint',
  'pst-93r': 'nova-chroma-sprayer',
  'pst-deagle': 'nova-solar-scatter',
  'spc-bow': 'nova-falcon-bow',
  'wp-railgun': 'nova-orbit-gauss',
};

const CASTER_BY_ID: Map<string, NovaCasterSpec> = new Map(
  NOVA_CASTERS.map((caster) => [caster.id, caster])
);

function hashWeaponId(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically maps any internal weapon ID to one of the 16 non-realistic
 * Sci-Fi Energy Decoders from `src/global/sciFiBlasterCatalog.ts`.
 */
export function getMpSafeBlasterInfo(weaponId: string): MpSafeBlasterInfo {
  const key = (weaponId || '').trim();
  const mappedId = WEAPON_TO_CASTER_ID[key];
  let caster: NovaCasterSpec | undefined = mappedId ? CASTER_BY_ID.get(mappedId) : undefined;
  if (!caster && NOVA_CASTERS.length > 0) {
    const idx = key ? hashWeaponId(key) % NOVA_CASTERS.length : 0;
    caster = NOVA_CASTERS[idx];
  }
  const safeCaster = caster || NOVA_CASTERS[0];
  const zh = CASTER_ZH_META[safeCaster.id] || {
    name: '星穹棱镜解码器',
    subtitle: '纯光学星能脉冲 · 词汇情景校准装置',
  };
  return {
    id: safeCaster.id,
    name: zh.name,
    subtitle: zh.subtitle,
    accentHex: safeCaster.primaryHex,
    coreHex: safeCaster.beamHex,
  };
}
