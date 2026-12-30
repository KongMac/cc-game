import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Cloud,
  Flame,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  Target,
  User,
  UserPlus,
} from 'lucide-react';
import {
  buildParentCurriculumSetting,
  getGradeLabel,
  loadCurriculumSettings,
} from '../data/k12Curriculum';
import {
  CHINA_CITY_REGIONS,
  getChinaProvinces,
  getCitiesByProvince,
  matchRegionCurriculum,
  normalizeProfile,
  type StudyMode,
} from '../data/regionCurriculumMap';
import {
  hasAccountPasscode,
  buildAccountSnapshotObject,
  verifyAccountPasscode,
} from '../utils/accountVault';
import { authenticate } from '../utils/cloudVaultSync';
import { validPassword, validUsername } from '../../server/vaultKeys.mjs';
import {
  isWeChatMpFreeReviewMode,
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
} from '../utils/mpCompliance';
import { SFX } from '../utils/sound';
import {
  IconBolt,
  IconCrosshair,
  IconGlobe,
  IconShield,
  IconStarlight,
} from './UiIcons';
import { PRESET_ACCOUNTS } from '../utils/storage';

export type GameUniverse = 'tactical' | 'starlight';

export interface LoginGateProps {
  onLogin: (accountId: string, preferredUniverse?: GameUniverse) => void;
  initialUniverse?: GameUniverse;
  onSwitchToGlobal?: () => void;
}

type GateTab = 'login' | 'register';

const GRADE_GROUPS: { label: string; grades: { value: number; name: string }[] }[] = [
  {
    label: '小学阶段（1–6年级）',
    grades: [
      { value: 1, name: '小学一年级' },
      { value: 2, name: '小学二年级' },
      { value: 3, name: '小学三年级' },
      { value: 4, name: '小学四年级' },
      { value: 5, name: '小学五年级' },
      { value: 6, name: '小学六年级' },
    ],
  },
  {
    label: '初中阶段（7–9年级）',
    grades: [
      { value: 7, name: '初一（七年级）' },
      { value: 8, name: '初二（八年级）' },
      { value: 9, name: '初三（九年级）' },
    ],
  },
  {
    label: '高中阶段（高一–高三）',
    grades: [
      { value: 10, name: '高一（十年级）' },
      { value: 11, name: '高二（十一年级）' },
      { value: 12, name: '高三（十二年级）' },
    ],
  },
];

const STAGE_BAND_LABELS: Record<'primary' | 'junior' | 'senior', string> = {
  primary: '小学学段',
  junior: '初中学段',
  senior: '高中学段',
};

const SPRINT_DAY_OPTIONS = [15, 30, 45, 60] as const;

const SAVE_KEY_PREFIXES = [
  'delta_lexicon_save_v1_',
  'delta_lexicon_k12_v1_',
  'delta_lexicon_region_v1_',
];

function discoverSavedLocalAccounts(): string[] {
  if (typeof window === 'undefined') return [];
  const presetSet = new Set(PRESET_ACCOUNTS.map((a) => a.username));
  const ids = new Set<string>();
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      for (const prefix of SAVE_KEY_PREFIXES) {
        if (key.startsWith(prefix)) {
          const acc = key.slice(prefix.length).trim().toLowerCase();
          if (validUsername(acc) && !presetSet.has(acc)) {
            ids.add(acc);
          }
          break;
        }
      }
    }
  } catch {
    return [];
  }

  return Array.from(ids).sort();
}

function getDefaultRegionSelection() {
  const provinces = getChinaProvinces();
  const defaultCity =
    CHINA_CITY_REGIONS.find((c) => c.id === 'beijing') || CHINA_CITY_REGIONS[0];
  const defaultProvince = defaultCity?.province || provinces[0] || '北京市';
  const defaultDistrict =
    defaultCity?.districts.find((d) => d.id === 'haidian') || defaultCity?.districts[0];
  return {
    province: defaultProvince,
    cityId: defaultCity?.id || 'beijing',
    districtId: defaultDistrict?.id || 'haidian',
  };
}

export function LoginGate({
  onLogin,
  initialUniverse = 'tactical',
  onSwitchToGlobal,
}: LoginGateProps) {
  const mpLearning = useMemo(() => isWeChatMpLearningMode(), []);
  const mpFreeReview = useMemo(() => isWeChatMpFreeReviewMode(), []);
  const defaults = useMemo(() => getDefaultRegionSelection(), []);
  const provinces = useMemo(() => getChinaProvinces(), []);

  const [activeTab, setActiveTab] = useState<GateTab>('login');
  const [themeChosen, setThemeChosen] = useState(false);
  const [selectedUniverse, setSelectedUniverse] = useState<GameUniverse>(initialUniverse);

  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [regAccountId, setRegAccountId] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [regPasscodeConfirm, setRegPasscodeConfirm] = useState('');
  const [province, setProvince] = useState(defaults.province);
  const [cityId, setCityId] = useState(defaults.cityId);
  const [districtId, setDistrictId] = useState(defaults.districtId);
  const [grade, setGrade] = useState<number>(8);
  const [semester, setSemester] = useState<1 | 2>(1);
  const [studyMode, setStudyMode] = useState<StudyMode>(mpLearning ? 'daily' : 'sprint');
  const [sprintDaysLeft, setSprintDaysLeft] = useState<number>(30);
  const [sprintGoalLabel, setSprintGoalLabel] = useState(
    mpLearning ? '高效词汇强化计划' : '期中/期末 + 国际高中突击'
  );
  const [regError, setRegError] = useState('');

  const loginPasscodeRef = useRef<HTMLInputElement | null>(null);
  const [legacyPassword, setLegacyPassword] = useState('');
  const migrating = hasAccountPasscode(regAccountId.trim().toLowerCase());
  const savedAccounts = useMemo(() => discoverSavedLocalAccounts(), []);

  const citiesInProvince = useMemo(() => {
    const list = getCitiesByProvince(province);
    return list.length > 0 ? list : CHINA_CITY_REGIONS;
  }, [province]);

  const selectedCity = useMemo(
    () => citiesInProvince.find((c) => c.id === cityId) || citiesInProvince[0] || CHINA_CITY_REGIONS[0],
    [citiesInProvince, cityId]
  );

  const selectedDistrict = useMemo(
    () =>
      selectedCity?.districts.find((d) => d.id === districtId) || selectedCity?.districts[0],
    [districtId, selectedCity]
  );

  const matchedCurriculum = useMemo(
    () =>
      matchRegionCurriculum(
        selectedCity?.id || 'beijing',
        selectedDistrict?.id || 'haidian',
        grade
      ),
    [grade, selectedCity, selectedDistrict]
  );

  const handleProvinceChange = (nextProvince: string) => {
    SFX.click();
    setProvince(nextProvince);
    const nextCities = getCitiesByProvince(nextProvince);
    const firstCity = nextCities[0];
    if (firstCity) {
      setCityId(firstCity.id);
      if (firstCity.districts.length > 0) {
        setDistrictId(firstCity.districts[0].id);
      }
    }
  };

  const handleCityChange = (nextCityId: string) => {
    SFX.click();
    setCityId(nextCityId);
    const cityObj = citiesInProvince.find((c) => c.id === nextCityId);
    if (cityObj && cityObj.districts.length > 0) {
      setDistrictId(cityObj.districts[0].id);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = passcode;
    if (!cleanUser) {
      setLoginError(mpLearning ? '请输入学习账号 / 昵称' : '请输入特战代号 / 账号');
      return;
    }

    const preset = PRESET_ACCOUNTS.find((a) => a.username === cleanUser);
    if (preset) {
      if (cleanPass !== preset.passcode) {
        setLoginError(`体验号密码不正确（提示：${preset.username} 体验密码为 ${preset.passcode}）`);
        SFX.damage();
        return;
      }
      SFX.extractSuccess();
      onLogin(cleanUser, selectedUniverse);
      return;
    }

    if (!cleanPass) {
      setLoginError('请输入密码');
      loginPasscodeRef.current?.focus();
      return;
    }
    setAuthBusy(true);
    setLoginError('');
    try {
      const result = await authenticate(cleanUser, cleanPass);
      if (!result.ok) {
        setLoginError(result.error || '登录失败，请重试');
        return;
      }
      SFX.extractSuccess();
      onLogin(cleanUser, themeChosen ? selectedUniverse : undefined);
    } catch {
      setLoginError('无法加载存档，请检查浏览器存储空间后重试');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    const cleanAcc = regAccountId.trim().toLowerCase();
    const cleanPass = regPasscode;
    const cleanConfirm = regPasscodeConfirm;

    if (!cleanAcc) {
      setRegError('请输入新账号 / 昵称（例如 aaa 或 xiaoming）');
      SFX.damage();
      return;
    }
    if (!validUsername(cleanAcc)) {
      setRegError('请换一个游戏用户名，可用中文、字母、数字、下划线或短横线');
      SFX.damage();
      return;
    }
    if (!validPassword(cleanPass)) {
      setRegError('请设置 8–64 位密码');
      SFX.damage();
      return;
    }
    if (cleanPass !== cleanConfirm) {
      setRegError('两次输入的安全密码不一致，请核对后再提交');
      SFX.damage();
      return;
    }

    setRegError('');
    setAuthBusy(true);
    try {
      const currentSettings = loadCurriculumSettings(cleanAcc);
      const settings = buildParentCurriculumSetting(currentSettings, {
        edition: matchedCurriculum.edition,
        grade,
        semester,
      });

      const finalCity = selectedCity || CHINA_CITY_REGIONS[0];
      const finalDistrict = selectedDistrict || finalCity.districts[0];

      const profile = normalizeProfile({
        province: finalCity.province,
        cityId: finalCity.id,
        districtId: finalDistrict.id,
        cityName: finalCity.name,
        districtName: finalDistrict.name,
        studyMode,
        sprintDaysLeft: studyMode === 'sprint' ? Math.max(7, Math.min(180, sprintDaysLeft)) : 30,
        sprintGoalLabel:
          sprintGoalLabel.trim() ||
          (mpLearning
            ? studyMode === 'sprint'
              ? '高效词汇强化计划'
              : '日常情景词汇记忆'
            : studyMode === 'sprint'
              ? '期中/期末 + 国际高中突击'
              : '日常校内同步全科提升'),
      });

      if (migrating && !(await verifyAccountPasscode(cleanAcc, legacyPassword)).ok) {
        setRegError('请核对本机旧档密码，或使用新的用户名');
        return;
      }
      // Stage new settings in memory. A duplicate name or network failure must leave the device untouched.
      const snapshot = buildAccountSnapshotObject(cleanAcc, migrating ? undefined : {
        ['delta_lexicon_k12_v1_' + cleanAcc]: JSON.stringify(settings),
        ['delta_lexicon_region_v1_' + cleanAcc]: JSON.stringify(profile),
        ['apex_universe_pref_v1_' + cleanAcc]: selectedUniverse,
      });
      const result = await authenticate(cleanAcc, cleanPass, snapshot);
      if (!result.ok) {
        setRegError(result.error || '注册失败，请重试');
        return;
      }
      if (migrating) localStorage.removeItem('apex_account_auth_v1_' + cleanAcc);

      SFX.extractSuccess();
      onLogin(cleanAcc, selectedUniverse);
    } catch {
      setRegError('档案初始化失败，请检查浏览器存储权限后重试');
      SFX.damage();
    } finally {
      setAuthBusy(false);
    }
  };

  const quickEnter = (acc: string) => {
    const isPreset = PRESET_ACCOUNTS.some((a) => a.username === acc);
    if (authBusy) return;
    if (!isPreset) {
      SFX.click();
      setUsername(acc);
      setPasscode('');
      setLoginError('');
      loginPasscodeRef.current?.focus();
      return;
    }
    SFX.extractSuccess();
    onLogin(acc, selectedUniverse);
  };

  return (
    <div className="login-gate-shell">
      <img
        src="./assets/tactical-valley.jpg"
        alt="Tactical Valley"
        className="login-hero-bg"
      />
      <div className="login-hero-scrim" aria-hidden="true" />
      <div className="login-viewport-frame" aria-hidden="true">
        <span className="login-frame-tag top-left">
          {mpLearning ? 'STARLEX // STUDIO NODE' : 'APEX NEXUS // TACTICAL ENTRY'}
        </span>
        <span className="login-frame-tag top-right">CLOUD VAULT · READY</span>
      </div>

      <div className="login-hero-card">
        <div className="login-hero-grid">
          {/* LEFT COLUMN: AAA Game Title Stage & Dual-Universe Selector */}
          <div className="login-hero-brand">
            <div className="login-title-lockup">
              <div className="login-emblem-frame">
                <img
                  src="./assets/operator-avatar.jpg"
                  alt="Operator"
                  className="login-emblem-img"
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  className={`login-eyebrow ${selectedUniverse === 'starlight' ? 'is-starlight' : ''}`}
                >
                  {mpLearning ? 'STARLIGHT LEXICON TOOLKIT' : 'APEX NEXUS · 五科全境战术终端'}
                </div>
                <h1 className="login-display-title">
                  {selectedUniverse === 'starlight'
                    ? mpLearning
                      ? '星穹手账 · 英语梦想馆'
                      : '星穹手账 · 梦想咖啡与时尚学院'
                    : mpLearning
                      ? '星穹词域助手 · 科幻星能词境'
                      : '苍穹行动 · 智域突围'}
                </h1>
                <div className="login-display-sub">
                  {mpLearning
                    ? '情景词汇记忆与听说训练工具 · 双主题进度互通'
                    : '英语、数学、物理、历史、语文 · 登录后跨设备同步进度'}
                </div>
              </div>
            </div>

            {/* Concise 3-Item Tactical Capability Spec Strip */}
            <div className="login-capability-bar" aria-label="核心能力概览">
              <div className="login-capability-item">
                <span className="login-capability-idx">01</span>
                <div className="login-capability-copy">
                  <strong>{mpLearning ? '3D 情景词境' : '3D 实景靶场'}</strong>
                  <span>{mpLearning ? '五维听读联动' : '8 战区 · 8 天气 · 6 载具'}</span>
                </div>
              </div>
              <div className="login-capability-item">
                <span className="login-capability-idx">02</span>
                <div className="login-capability-copy">
                  <strong>{mpLearning ? '防死记微训' : '五科防作弊演练'}</strong>
                  <span>{mpLearning ? '语境盲听双核' : '英 / 数 / 理 / 语 / 史'}</span>
                </div>
              </div>
              <div className="login-capability-item">
                <span className="login-capability-idx">03</span>
                <div className="login-capability-copy">
                  <strong>{mpLearning ? '云端学习档案' : '云端战备档案'}</strong>
                  <span>跨设备实时同步</span>
                </div>
              </div>
            </div>

            {/* World Selector: Brushed Tactical Gold vs Champagne-Rose Titanium (Zero Purple) */}
            <div className="login-world-block">
              <div className="login-section-kicker">WORLD SELECT · 选择进入主题</div>
              <div
                className="universe-picker-grid"
                role="radiogroup"
                aria-label="选择学习主题"
              >
                <button
                  id="btn-pick-universe-tactical"
                  type="button"
                  role="radio"
                  aria-checked={selectedUniverse === 'tactical'}
                  className={`universe-picker-card tactical ${selectedUniverse === 'tactical' ? 'active' : ''}`}
                  onClick={() => {
                    SFX.click();
                    setThemeChosen(true);
                    setSelectedUniverse('tactical');
                  }}
                >
                  <strong className="universe-card-title tactical">
                    <IconBolt size={14} color="#E2A93B" />
                    <span>{mpLearning ? '星穹词境 · 科幻解码' : '苍穹行动 · 智域突围'}</span>
                  </strong>
                  <span className="universe-card-desc">
                    {mpLearning
                      ? '科幻星能词阵 · 5 大星域 · 典藏图鉴铸造'
                      : '3D 英语靶场 · 数理文史闯关 · 8 张地图'}
                  </span>
                </button>

                <button
                  id="btn-pick-universe-starlight"
                  type="button"
                  role="radio"
                  aria-checked={selectedUniverse === 'starlight'}
                  className={`universe-picker-card starlight ${selectedUniverse === 'starlight' ? 'active' : ''}`}
                  onClick={() => {
                    SFX.click();
                    setThemeChosen(true);
                    setSelectedUniverse('starlight');
                  }}
                >
                  <strong className="universe-card-title starlight">
                    <IconStarlight size={14} color="#E8C6AB" />
                    <span>{mpLearning ? '星穹手账 · 英语梦想馆' : '星穹手账 · 时尚学院'}</span>
                  </strong>
                  <span className="universe-card-desc starlight">
                    {mpLearning
                      ? '3D 梦想咖啡馆 · 萌宠明信片 · 情景听说'
                      : '女生治愈向 · 3D 咖啡馆 · 高定换装 · 萌宠痛包'}
                  </span>
                </button>
              </div>
            </div>

            <div className="login-brand-footer">
              {onSwitchToGlobal && !mpFreeReview && (
                <button
                  id="btn-switch-to-global"
                  type="button"
                  className="btn btn-secondary btn-sm login-global-btn"
                  onClick={() => {
                    SFX.click();
                    onSwitchToGlobal();
                  }}
                >
                  <IconGlobe size={14} />
                  <span>海外版 Global (EN/JA/KO/TW)</span>
                </button>
              )}

              <div className="login-brand-disclaimer">
                {mpLearning
                  ? '本应用为独立研发的英语情景词汇记忆与听说训练工具，全部例句与互动内容均为原创设计。'
                  : '本应用为独立研发的五科学习辅助工具，与各教材出版机构无官方授权或从属关系；全部例句与专项练习均为原创及改编内容。'}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Flush Access Terminal (Zero Double-Nested Borders) */}
          <div className="login-hero-terminal">
            <div className="login-segmented-tabs" role="tablist" aria-label="登录与注册切换">
              <button
                id="login-tab-quick"
                type="button"
                role="tab"
                disabled={authBusy}
                aria-selected={activeTab === 'login'}
                className={`login-segmented-btn ${activeTab === 'login' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setActiveTab('login');
                }}
              >
                <IconCrosshair size={14} />
                <span>干员登录</span>
              </button>
              <button
                id="login-tab-register"
                type="button"
                role="tab"
                disabled={authBusy}
                aria-selected={activeTab === 'register'}
                className={`login-segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setActiveTab('register');
                }}
              >
                <UserPlus size={14} />
                <span>注册新账号</span>
              </button>
            </div>

            {/* ==================== TAB 1: QUICK LOGIN ==================== */}
            {activeTab === 'login' && (
              <>
                <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label htmlFor="login-username" className="login-field-label">
                      <User size={13} color="#8A99AE" /> 用户名
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      className="tactical-input"
                      placeholder="输入游戏用户名"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setLoginError('');
                      }}
                      autoComplete="username"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-passcode" className="login-field-label">
                      <KeyRound size={13} color="#8A99AE" /> 密码
                    </label>
                    <input
                      ref={loginPasscodeRef}
                      id="login-passcode"
                      type="password"
                      className="tactical-input"
                      placeholder="输入密码"
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        setLoginError('');
                      }}
                      autoComplete="current-password"
                    />
                  </div>

                  {loginError && (
                    <div style={{ fontSize: 12.5, color: 'var(--accent-crimson)', fontWeight: 600 }}>
                      {loginError}
                    </div>
                  )}

                  <button
                    id="btn-login-submit"
                    type="submit"
                    className="btn btn-primary btn-lg btn-deploy-aaa"
                    disabled={authBusy}
                    style={{ marginTop: 4, width: '100%' }}
                  >
                    <IconCrosshair size={16} />
                    <span>{authBusy ? '正在验证并部署…' : '登录并进入游戏'}</span>
                  </button>

                  <div className="login-sync-note">
                    <Cloud size={13} color="#2EC486" />
                    <span>同一账号登录，自动同步云端战备与全科进度</span>
                  </div>
                </form>

                {/* Saved Local Accounts Quick-Chips */}
                {savedAccounts.length > 0 && (
                  <div className="login-sub-section">
                    <div className="login-section-kicker">
                      {mpLearning ? '本机已保存档案' : '本机已保存干员档案'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {savedAccounts.map((acc) => {
                        return (
                          <button
                            key={acc}
                            id={`btn-saved-${acc}`}
                            type="button"
                            className="login-demo-chip"
                            onClick={() => quickEnter(acc)}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Lock size={11} color="#E2A93B" />
                              <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#EEF2F7' }}>
                                {acc}
                              </strong>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compact Preset Demo Strip */}
                <div className="login-sub-section">
                  <div className="login-section-kicker">快捷体验通道 · 独立本地存档</div>
                  <div className="login-demo-strip">
                    {PRESET_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.username}
                        id={`btn-quick-${acc.username}`}
                        type="button"
                        className="login-demo-chip"
                        title={`${mpLearning ? sanitizeTacticalCopyForMp(acc.roleDesc) : acc.roleDesc} · 账号 ${acc.username} / 通行码 ${acc.passcode}`}
                        onClick={() => quickEnter(acc.username)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          {acc.isDemo ? (
                            <IconStarlight size={13} color="#E2A93B" />
                          ) : (
                            <IconShield size={13} color="#2EC486" />
                          )}
                          <strong style={{ fontSize: 12.5, color: '#EEF2F7', whiteSpace: 'nowrap' }}>
                            {acc.isDemo
                              ? '演示体验号'
                              : acc.username === 'cc'
                                ? '开荒零进度号'
                                : mpLearning
                                  ? sanitizeTacticalCopyForMp(acc.displayName)
                                  : acc.displayName}
                          </strong>
                        </span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#8A99AE', flexShrink: 0 }}>
                          {acc.username}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ==================== TAB 2: NEW OPERATOR REGISTRATION ==================== */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="login-register-form" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div>
                  <label htmlFor="register-account-id" className="login-field-label">
                    <User size={13} color="#8A99AE" /> 用户名
                  </label>
                  <input
                    id="register-account-id"
                    type="text"
                    className="tactical-input"
                    placeholder="1–24 位中文、字母、数字、下划线或短横线"
                    value={regAccountId}
                    onChange={(e) => {
                      setRegAccountId(e.target.value);
                      setRegError('');
                    }}
                    maxLength={24}
                    autoComplete="username"
                  />
                </div>

                {migrating && (
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                    本机有同名旧档。输入旧密码并注册，即可沿用原进度和教材。
                    <input
                      className="tactical-input"
                      type="password"
                      autoComplete="current-password"
                      placeholder="本机旧档密码"
                      value={legacyPassword}
                      onChange={(e) => setLegacyPassword(e.target.value)}
                    />
                  </label>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: 9,
                    }}
                  >
                    <div>
                      <label htmlFor="register-passcode" className="login-field-label">
                        <KeyRound size={13} color="#8A99AE" /> 设置密码
                      </label>
                      <input
                        id="register-passcode"
                        type="password"
                        className="tactical-input"
                        placeholder="8–64 位"
                        value={regPasscode}
                        onChange={(e) => {
                          setRegPasscode(e.target.value);
                          setRegError('');
                        }}
                        minLength={8}
                        maxLength={64}
                        autoComplete="new-password"
                      />
                    </div>
                    <div>
                      <label htmlFor="register-passcode-confirm" className="login-field-label">
                        <Lock size={13} color="#8A99AE" /> 确认密码
                      </label>
                      <input
                        id="register-passcode-confirm"
                        type="password"
                        className="tactical-input"
                        placeholder="再次输入确认"
                        value={regPasscodeConfirm}
                        onChange={(e) => {
                          setRegPasscodeConfirm(e.target.value);
                          setRegError('');
                        }}
                        minLength={8}
                        maxLength={64}
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                  <div className="login-security-notice">
                    <ShieldCheck size={13} color="#2EC486" style={{ flexShrink: 0 }} />
                    <span>密码无法找回，请妥善保存用户名和密码。</span>
                  </div>
                </div>

                {!migrating && (
                  <details className="login-optional-details">
                    <summary className="login-optional-summary">
                      学习设置（可选） · {getGradeLabel(grade, semester)} · {matchedCurriculum.editionDisplayName}
                    </summary>
                    <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                          gap: 8,
                        }}
                      >
                        <div>
                          <label htmlFor="register-province" className="login-field-label">
                            <MapPin size={12} color="#8A99AE" /> 省份 / 直辖市
                          </label>
                          <select
                            id="register-province"
                            className="tactical-select"
                            value={province}
                            onChange={(e) => handleProvinceChange(e.target.value)}
                          >
                            {provinces.map((prov) => (
                              <option key={prov} value={prov}>
                                {prov}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="register-city" className="login-field-label">
                            <MapPin size={12} color="#8A99AE" /> 所在城市
                          </label>
                          <select
                            id="register-city"
                            className="tactical-select"
                            value={selectedCity?.id || ''}
                            onChange={(e) => handleCityChange(e.target.value)}
                          >
                            {citiesInProvince.map((city) => (
                              <option key={city.id} value={city.id}>
                                {city.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="register-district" className="login-field-label">
                            <MapPin size={12} color="#8A99AE" /> 所在区县
                          </label>
                          <select
                            id="register-district"
                            className="tactical-select"
                            value={selectedDistrict?.id || ''}
                            onChange={(e) => {
                              SFX.click();
                              setDistrictId(e.target.value);
                            }}
                          >
                            {(selectedCity?.districts || []).map((dist) => (
                              <option key={dist.id} value={dist.id}>
                                {dist.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                          gap: 9,
                        }}
                      >
                        <div>
                          <label htmlFor="register-grade" className="login-field-label">
                            <GraduationCap size={13} color="#8A99AE" />
                            {mpLearning ? '起始词表进阶等级' : '起始学习年级'}
                          </label>
                          <select
                            id="register-grade"
                            className="tactical-select"
                            value={grade}
                            onChange={(e) => {
                              SFX.click();
                              setGrade(Number(e.target.value));
                            }}
                          >
                            {GRADE_GROUPS.map((grp) => (
                              <optgroup key={grp.label} label={grp.label}>
                                {grp.grades.map((g) => (
                                  <option key={g.value} value={g.value}>
                                    {g.name}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </div>

                        <div>
                          <span className="login-field-label">
                            <BookOpen size={13} color="#8A99AE" /> {mpLearning ? '阶段分册' : '学期'}
                          </span>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                            <button
                              id="register-sem-1"
                              type="button"
                              className={`btn btn-sm ${semester === 1 ? 'btn-primary' : 'btn-secondary'}`}
                              style={{ width: '100%', padding: '9px 8px' }}
                              onClick={() => {
                                SFX.click();
                                setSemester(1);
                              }}
                            >
                              上册
                            </button>
                            <button
                              id="register-sem-2"
                              type="button"
                              className={`btn btn-sm ${semester === 2 ? 'btn-primary' : 'btn-secondary'}`}
                              style={{ width: '100%', padding: '9px 8px' }}
                              onClick={() => {
                                SFX.click();
                                setSemester(2);
                              }}
                            >
                              下册
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="login-lock-notice">
                        <Lock size={12} color="#E2A93B" style={{ flexShrink: 0 }} />
                        <span>
                          {mpLearning
                            ? '起始词表等级设定后支持自主向上进阶，回调可在家长中心调整'
                            : '起始年级由家长设定，进入后孩子可升至高年级，调低需家长端修改'}
                        </span>
                      </div>

                      <div id="register-match-preview" className="login-match-preview">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 700, color: '#CBD5E1', letterSpacing: '0.05em' }}>
                            {mpLearning ? '已匹配专属情景词表' : '已锁定本地区教材与题库'}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#2EC486' }}>
                            {mpLearning
                              ? `Lv.${grade}${semester === 1 ? '上' : '下'} 情景词表`
                              : `${STAGE_BAND_LABELS[matchedCurriculum.stageBand]} · ${getGradeLabel(grade, semester)}`}
                          </span>
                        </div>

                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#EEF2F7', lineHeight: 1.35 }}>
                          {matchedCurriculum.province === matchedCurriculum.cityName
                            ? matchedCurriculum.cityName
                            : `${matchedCurriculum.province} · ${matchedCurriculum.cityName}`}{' '}
                          · {matchedCurriculum.districtName} ｜{' '}
                          <span style={{ color: '#E2A93B' }}>
                            {mpLearning ? '情景词汇记忆与听说训练词库' : matchedCurriculum.editionDisplayName}
                          </span>
                        </div>

                        {!mpLearning && (
                          <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12, color: '#CBD5E1' }}>
                              <span style={{ color: '#E2A93B', fontWeight: 700 }}>{matchedCurriculum.pastExamTag}</span>
                              <span>·</span>
                              <span>{matchedCurriculum.examProfileName}</span>
                            </div>

                            {matchedCurriculum.examHighlights.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                                {matchedCurriculum.examHighlights.map((hl) => (
                                  <span key={hl} className="tag" style={{ fontSize: 11 }}>
                                    {hl}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {mpLearning
                            ? '选择每日情景词汇训练节奏（进入后可随时切换）：'
                            : '选择当前学习节奏（进入后也可随时在每日全科计划中切换）：'}
                        </span>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                            gap: 8,
                          }}
                        >
                          <button
                            id="register-mode-daily"
                            type="button"
                            onClick={() => {
                              SFX.click();
                              setStudyMode('daily');
                            }}
                            className={`login-pace-card ${studyMode === 'daily' ? 'is-active-emerald' : ''}`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: '#EEF2F7' }}>
                                <Target size={13} color={studyMode === 'daily' ? '#2EC486' : '#8A99AE'} /> {mpLearning ? '日常情景记忆' : '日常稳步学习'}
                              </span>
                              {studyMode === 'daily' && (
                                <span style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#2EC486' }}>ACTIVE</span>
                              )}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              {mpLearning
                                ? '每天 20–30 分钟均衡练习词汇、听说与情景表达，循序渐进养成好习惯。'
                                : '同步校内进度，每日词/语/听/完/阅/写六维全科打卡，循序渐进稳步提分。'}
                            </div>
                          </button>

                          <button
                            id="register-mode-sprint"
                            type="button"
                            onClick={() => {
                              SFX.click();
                              setStudyMode('sprint');
                            }}
                            className={`login-pace-card ${studyMode === 'sprint' ? 'is-active-gold' : ''}`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: studyMode === 'sprint' ? '#F3CA6B' : '#EEF2F7' }}>
                                <Flame size={13} color={studyMode === 'sprint' ? '#E2A93B' : '#8A99AE'} /> {mpLearning ? '高效词汇强化' : '考前突击冲刺'}
                              </span>
                              {studyMode === 'sprint' && (
                                <span style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#E2A93B' }}>ACTIVE</span>
                              )}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              {mpLearning
                                ? '加量高频词汇记忆 + 听说辨音与薄弱词定向巩固，快速扩充词汇量！'
                                : '高强度考前突击：优先跨年级补漏 + 清零高频错题 + 加量六维全科全真训练！'}
                            </div>
                          </button>
                        </div>

                        {studyMode === 'sprint' && (
                          <div className="login-match-preview">
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                              <span style={{ fontSize: 12, color: '#F3CA6B', display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                                <Clock size={13} /> {mpLearning ? '强化计划周期天数：' : '冲刺倒计时天数：'}
                              </span>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {SPRINT_DAY_OPTIONS.map((days) => (
                                  <button
                                    key={days}
                                    type="button"
                                    className={`btn btn-sm ${sprintDaysLeft === days ? 'btn-primary' : 'btn-secondary'}`}
                                    style={{ padding: '4px 10px', fontSize: 12 }}
                                    onClick={() => {
                                      SFX.click();
                                      setSprintDaysLeft(days);
                                    }}
                                  >
                                    {days}天
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="register-sprint-goal"
                                style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}
                              >
                                {mpLearning ? '强化目标名称' : '冲刺目标名称'}
                              </label>
                              <input
                                id="register-sprint-goal"
                                type="text"
                                className="tactical-input"
                                placeholder={mpLearning ? '例如：30天高效词汇强化' : '例如：期末挑战 + 国际高中突击'}
                                value={sprintGoalLabel}
                                onChange={(e) => setSprintGoalLabel(e.target.value)}
                                maxLength={40}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </details>
                )}

                {regError && (
                  <div style={{ fontSize: 12.5, color: 'var(--accent-crimson)', fontWeight: 700 }}>
                    {regError}
                  </div>
                )}

                <button
                  id="btn-register-submit"
                  type="submit"
                  className="btn btn-primary btn-lg btn-deploy-aaa"
                  disabled={authBusy}
                  style={{ width: '100%' }}
                >
                  <UserPlus size={17} />
                  <span>{authBusy ? '正在注册…' : migrating ? '注册并同步旧档' : '注册并进入游戏'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
