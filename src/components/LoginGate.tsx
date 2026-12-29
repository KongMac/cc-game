import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  Target,
  Upload,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  applyParentCurriculumSetting,
  getGradeLabel,
  loadCurriculumSettings,
} from '../data/k12Curriculum';
import {
  CHINA_CITY_REGIONS,
  getChinaProvinces,
  getCitiesByProvince,
  loadRegionStudyProfile,
  matchRegionCurriculum,
  saveRegionStudyProfile,
  type StudyMode,
} from '../data/regionCurriculumMap';
import {
  hasAccountPasscode,
  importAccountSnapshot,
  mirrorAccountToIndexedDB,
  registerAccountPasscode,
  verifyAccountPasscode,
} from '../utils/accountVault';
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
  IconRocketLaunch,
  IconShield,
  IconStarlight,
} from './UiIcons';
import { PRESET_ACCOUNTS } from '../utils/storage';

export type GameUniverse = 'tactical' | 'starlight';

export interface LoginGateProps {
  onLogin: (accountId: string, preferredUniverse?: GameUniverse) => void;
  initialUniverse?: GameUniverse;
  onSwitchToGlobal?: () => void;
  onGuestTrial?: (preferredUniverse?: GameUniverse) => void;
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

interface SavedLocalAccountSummary {
  accountId: string;
  regionLabel: string;
  gradeLabel: string;
  studyMode: StudyMode;
}

function discoverSavedLocalAccounts(): SavedLocalAccountSummary[] {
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
          if (acc && !presetSet.has(acc)) {
            ids.add(acc);
          }
          break;
        }
      }
    }
  } catch {
    return [];
  }

  return Array.from(ids)
    .sort()
    .map((accountId) => {
      try {
        const reg = loadRegionStudyProfile(accountId);
        const cur = loadCurriculumSettings(accountId);
        return {
          accountId,
          regionLabel: `${reg.cityName}·${reg.districtName}`,
          gradeLabel: getGradeLabel(cur.currentGrade, cur.currentSemester),
          studyMode: reg.studyMode,
        };
      } catch {
        return {
          accountId,
          regionLabel: '本地档案',
          gradeLabel: '八年级上册',
          studyMode: 'sprint' as StudyMode,
        };
      }
    });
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
  onGuestTrial,
}: LoginGateProps) {
  const mpLearning = useMemo(() => isWeChatMpLearningMode(), []);
  const mpFreeReview = useMemo(() => isWeChatMpFreeReviewMode(), []);
  const defaults = useMemo(() => getDefaultRegionSelection(), []);
  const provinces = useMemo(() => getChinaProvinces(), []);

  const [activeTab, setActiveTab] = useState<GateTab>('login');
  const [selectedUniverse, setSelectedUniverse] = useState<GameUniverse>(initialUniverse);

  // Existing Quick Login state
  const [username, setUsername] = useState('test');
  const [passcode, setPasscode] = useState('123456');
  const [loginError, setLoginError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // New Operator Registration state (Parent 3-Step Region + Grade/Semester + Study Mode + Local SHA-256 Passcode)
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

  // Cross-Device Backup / Sync Code Restore Modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRaw, setImportRaw] = useState('');
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const loginPasscodeRef = useRef<HTMLInputElement | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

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
    const cleanPass = passcode.trim();
    if (!cleanUser) {
      setLoginError(mpLearning ? '请输入学习账号 / 昵称' : '请输入特战代号 / 账号');
      return;
    }

    const preset = PRESET_ACCOUNTS.find((a) => a.username === cleanUser);
    if (preset) {
      if (cleanPass !== preset.passcode) {
        setLoginError(`通行码不正确（提示：${preset.username} 初始通行码为 ${preset.passcode}）`);
        SFX.damage();
        return;
      }
      SFX.extractSuccess();
      onLogin(cleanUser, selectedUniverse);
      return;
    }

    if (hasAccountPasscode(cleanUser)) {
      if (!cleanPass) {
        setLoginError('该账号已启用本地 SHA-256 安全密码，请输入通行码验证登录');
        SFX.damage();
        loginPasscodeRef.current?.focus();
        return;
      }
      setAuthBusy(true);
      try {
        const verified = await verifyAccountPasscode(cleanUser, cleanPass);
        if (!verified.ok) {
          setLoginError('安全密码不正确，请核对后重试（或通过下方备份恢复）');
          SFX.damage();
          return;
        }
      } finally {
        setAuthBusy(false);
      }
    }

    SFX.extractSuccess();
    onLogin(cleanUser, selectedUniverse);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    const cleanAcc = regAccountId.trim().toLowerCase();
    const cleanPass = regPasscode.trim();
    const cleanConfirm = regPasscodeConfirm.trim();

    if (!cleanAcc) {
      setRegError('请输入新账号 / 昵称（例如 aaa 或 xiaoming）');
      SFX.damage();
      return;
    }
    if (cleanAcc.length > 24) {
      setRegError('账号代号请控制在 24 个字符以内');
      SFX.damage();
      return;
    }
    if (PRESET_ACCOUNTS.some((a) => a.username === cleanAcc)) {
      setRegError(`「${cleanAcc}」为系统体验账号，请换一个专属代号注册`);
      SFX.damage();
      return;
    }
    if (cleanPass.length < 4 || cleanPass.length > 16) {
      setRegError('请设置 4–16 位专属安全密码（字母或数字均可）');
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
      applyParentCurriculumSetting(cleanAcc, currentSettings, {
        edition: matchedCurriculum.edition,
        grade,
        semester,
      });

      const finalCity = selectedCity || CHINA_CITY_REGIONS[0];
      const finalDistrict = selectedDistrict || finalCity.districts[0];

      saveRegionStudyProfile(cleanAcc, {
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

      await registerAccountPasscode(cleanAcc, cleanPass);
      void mirrorAccountToIndexedDB(cleanAcc);
      SFX.extractSuccess();
      onLogin(cleanAcc, selectedUniverse);
    } catch {
      setRegError('本地加密写入失败，请检查浏览器存储权限后重试');
      SFX.damage();
    } finally {
      setAuthBusy(false);
    }
  };

  const quickEnter = (acc: string) => {
    const isPreset = PRESET_ACCOUNTS.some((a) => a.username === acc);
    if (!isPreset && hasAccountPasscode(acc)) {
      SFX.click();
      setUsername(acc);
      setPasscode('');
      setLoginError(`已选中加密账号 ${acc}，请输入安全密码后点击登录`);
      loginPasscodeRef.current?.focus();
      return;
    }
    SFX.extractSuccess();
    onLogin(acc, selectedUniverse);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportRaw(text);
      setImportError('');
      setImportSuccess('');
    };
    reader.onerror = () => {
      setImportError('读取备份文件失败，请确认选择了正确的 .json 备份文件');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportBackupSubmit = () => {
    const cleanInput = importRaw.trim();
    if (!cleanInput) {
      setImportError('请粘贴 APEX-SYNC-v1:... 同步码，或选择本地 .json 备份文件');
      SFX.damage();
      return;
    }
    const res = importAccountSnapshot(cleanInput);
    if (!res.ok || !res.accountId) {
      setImportError(res.error || '备份校验未通过，请确认同步码或 JSON 文件完整未被截断');
      SFX.damage();
      return;
    }
    void mirrorAccountToIndexedDB(res.accountId);
    setImportError('');
    setImportSuccess(`已恢复账号 ${res.accountId}（共 ${res.restoredKeys ?? 0} 项数据），正在进入...`);
    SFX.extractSuccess();
    const restoredAcc = res.accountId;
    setShowImportModal(false);
    onLogin(restoredAcc, selectedUniverse);
  };

  const handleGuestTrialClick = () => {
    if (!onGuestTrial) return;
    SFX.extractSuccess();
    onGuestTrial(selectedUniverse);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(16px, env(safe-area-inset-top)) 14px max(20px, env(safe-area-inset-bottom))',
        position: 'relative',
        overflowX: 'hidden',
      }}
    >
      <img
        src="./assets/tactical-valley.jpg"
        alt="Tactical Valley"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'brightness(0.28) contrast(1.08)',
          zIndex: 0,
        }}
      />

      <div
        className="panel login-hero-card"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
        }}
      >
        <div className="login-hero-grid">
          {/* LEFT COLUMN: Brand Editorial Hero & Dual-Universe Selector */}
          <div className="login-hero-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <img
                src="./assets/operator-avatar.jpg"
                alt="Operator"
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  objectFit: 'cover',
                  border: '1px solid var(--border-strong)',
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    color: selectedUniverse === 'starlight' ? '#E598AE' : '#E2B86B',
                    letterSpacing: '0.1em',
                    fontWeight: 700,
                  }}
                >
                  {mpLearning ? 'STARLIGHT LEXICON TOOLKIT' : 'APEX LEXICON · DUAL UNIVERSE'}
                </div>
                <h1 style={{ fontSize: 22, marginTop: 2, letterSpacing: '-0.01em' }}>
                  {selectedUniverse === 'starlight'
                    ? mpLearning
                      ? '星穹手账 · 英语梦想馆'
                      : '星穹手账 · 梦想咖啡与时尚学院'
                    : mpLearning
                      ? '星穹词域助手 · 科幻星能词境'
                      : '苍穹行动 · 战术词域'}
                </h1>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {mpLearning
                    ? '情景词汇记忆与听说训练工具 · 双主题进度互通'
                    : '双宇宙共享全学段同步词库与进阶进度 · 随时一键切换'}
                </div>
              </div>
            </div>

            {/* MP Prominent Top Guest Trial Button (Zero Login Wall for WeChat Reviewers!) */}
            {mpLearning && onGuestTrial && (
              <button
                id="btn-guest-trial"
                type="button"
                className="btn-guest-trial"
                style={{ width: '100%', marginBottom: 12 }}
                onClick={handleGuestTrialClick}
              >
                <IconRocketLaunch size={15} />
                <span>免登录游客体验（先试练 1 局）</span>
              </button>
            )}

            {/* Sleek 2-Card Dual-Universe Picker (0 Emoji, 90/8/2 Matte Carbon vs Warm Silk) */}
            <div
              className="universe-picker-grid"
              role="radiogroup"
              aria-label="选择学习主题"
              style={{ marginBottom: 14 }}
            >
              <button
                id="btn-pick-universe-tactical"
                type="button"
                role="radio"
                aria-checked={selectedUniverse === 'tactical'}
                className={`universe-picker-card tactical ${selectedUniverse === 'tactical' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setSelectedUniverse('tactical');
                }}
              >
                <strong
                  style={{
                    fontSize: 13.5,
                    color: '#F0CF8E',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <IconBolt size={14} color="#E2B86B" />
                  <span>{mpLearning ? '星穹词境 · 科幻解码' : '苍穹行动 · 战术词域'}</span>
                </strong>
                <span style={{ fontSize: 11.5, color: '#9AA6B8', textAlign: 'left', lineHeight: 1.4 }}>
                  {mpLearning
                    ? '科幻星能词阵 · 5 大星域 · 典藏图鉴铸造'
                    : '男生战术向 · 32 名枪 · 5 地图 · 3D 词境闯关'}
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
                  setSelectedUniverse('starlight');
                }}
              >
                <strong
                  style={{
                    fontSize: 13.5,
                    color: '#F5C4D4',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <IconStarlight size={14} color="#E598AE" />
                  <span>{mpLearning ? '星穹手账 · 英语梦想馆' : '星穹手账 · 时尚学院'}</span>
                </strong>
                <span style={{ fontSize: 11.5, color: '#C9B5D6', textAlign: 'left', lineHeight: 1.4 }}>
                  {mpLearning
                    ? '3D 梦想咖啡馆 · 萌宠明信片 · 情景听说'
                    : '女生治愈向 · 3D 咖啡馆 · 高定换装 · 萌宠痛包'}
                </span>
              </button>
            </div>

            {/* Subtle Low-Key Secondary Utility Row (Never Competes with Main CTA!) */}
            {((!mpLearning && onGuestTrial) || (onSwitchToGlobal && !mpFreeReview)) && (
              <div className="login-aux-grid">
                {!mpLearning && onGuestTrial && (
                  <button
                    id="btn-guest-trial"
                    type="button"
                    className="btn-guest-trial is-secondary"
                    onClick={handleGuestTrialClick}
                  >
                    <IconRocketLaunch size={14} />
                    <span>免登录游客体验</span>
                  </button>
                )}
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
              </div>
            )}

            <div className="login-brand-disclaimer">
              {mpLearning
                ? '本应用为独立研发的英语情景词汇记忆与听说训练工具，全部例句与互动内容均为原创设计。'
                : '本应用为独立研发的英语同步学习辅助工具，与各教材出版机构无官方授权或从属关系；全部例句与专项练习均为原创及改编内容。'}
            </div>
          </div>

          {/* RIGHT COLUMN: Pure Segmented Access Terminal */}
          <div className="login-hero-terminal">
            {/* Apple-Style Segmented Mode Switcher */}
            <div className="login-segmented-tabs" role="tablist" aria-label="登录与注册切换">
              <button
                id="login-tab-quick"
                type="button"
                role="tab"
                aria-selected={activeTab === 'login'}
                className={`login-segmented-btn ${activeTab === 'login' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setActiveTab('login');
                }}
              >
                <IconCrosshair size={14} />
                <span>快速登录</span>
              </button>
              <button
                id="login-tab-register"
                type="button"
                role="tab"
                aria-selected={activeTab === 'register'}
                className={`login-segmented-btn ${activeTab === 'register' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setActiveTab('register');
                }}
              >
                <UserPlus size={14} />
                <span>{mpLearning ? '新建学习档案' : '新干员注册（家长配置）'}</span>
              </button>
            </div>

            {/* ==================== TAB 1: QUICK LOGIN ==================== */}
            {activeTab === 'login' && (
              <>
                <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  <div>
                    <label
                      htmlFor="login-username"
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        marginBottom: 5,
                      }}
                    >
                      <User size={13} /> 干员账号 / 代号
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      className="tactical-input"
                      placeholder="输入账号（如 test、cc 或 aaa）"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setLoginError('');
                      }}
                      autoComplete="username"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-passcode"
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        marginBottom: 5,
                      }}
                    >
                      <KeyRound size={13} /> 通行码（设密账号必填 · 旧号可留空）
                    </label>
                    <input
                      ref={loginPasscodeRef}
                      id="login-passcode"
                      type="password"
                      className="tactical-input"
                      placeholder="输入账号通行码（未设密旧号可直接登录）"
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
                    className="btn btn-primary btn-lg"
                    disabled={authBusy}
                    style={{ marginTop: 4 }}
                  >
                    <IconCrosshair size={16} />
                    <span>{authBusy ? '正在校验本地加密...' : mpLearning ? '进入词汇记忆工具' : '接入作战终端'}</span>
                  </button>

                  <button
                    id="btn-login-import-backup"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ justifyContent: 'center', minHeight: 38 }}
                    onClick={() => {
                      SFX.click();
                      setImportError('');
                      setImportSuccess('');
                      setShowImportModal(true);
                    }}
                  >
                    <Upload size={14} color="#E2B86B" />
                    <span>导入备份 / 同步码恢复账号</span>
                  </button>
                </form>

                {/* Saved Local Accounts Quick-Chips */}
                {savedAccounts.length > 0 && (
                  <div style={{ marginTop: 12, paddingTop: 11, borderTop: '1px solid var(--border-hairline)' }}>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>
                      {mpLearning ? '本机已保存档案：' : '本机已保存干员档案：'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {savedAccounts.map((acc) => {
                        const locked = hasAccountPasscode(acc.accountId);
                        return (
                          <button
                            key={acc.accountId}
                            id={`btn-saved-${acc.accountId}`}
                            type="button"
                            className="login-demo-chip"
                            onClick={() => quickEnter(acc.accountId)}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              {locked && <Lock size={11} color="#E2B86B" />}
                              <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#F4F6FA' }}>
                                {acc.accountId}
                              </strong>
                            </span>
                            <span style={{ fontSize: 11, color: '#9AA6B8' }}>{acc.gradeLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compact Single-Row Preset Demo Strip (Zero Nested Heavy Boxes!) */}
                <div style={{ marginTop: 12, paddingTop: 11, borderTop: '1px solid var(--border-hairline)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 7 }}>
                    快捷体验通道（独立本地存档）：
                  </div>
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
                            <IconStarlight size={13} color="#E2B86B" />
                          ) : (
                            <IconShield size={13} color="#34D399" />
                          )}
                          <strong style={{ fontSize: 12.5, color: '#F4F6FA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {mpLearning ? sanitizeTacticalCopyForMp(acc.displayName) : acc.displayName}
                          </strong>
                        </span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#9AA6B8', flexShrink: 0 }}>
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
            {/* Account ID */}
            <div>
              <label
                htmlFor="register-account-id"
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  marginBottom: 5,
                }}
              >
                <User size={13} /> {mpLearning ? '新学习账号 / 昵称 *' : '新干员账号 / 孩子代号 *'}
              </label>
              <input
                id="register-account-id"
                type="text"
                className="tactical-input"
                placeholder="输入专属代号（如 aaa、xiaoming，支持英文/数字）"
                value={regAccountId}
                onChange={(e) => {
                  setRegAccountId(e.target.value);
                  setRegError('');
                }}
                maxLength={24}
                autoComplete="off"
              />
            </div>

            {/* Salted SHA-256 Local Passcode + Confirm */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                  gap: 9,
                }}
              >
                <div>
                  <label
                    htmlFor="register-passcode"
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      marginBottom: 5,
                    }}
                  >
                    <KeyRound size={13} color="#E2B86B" /> 设置安全密码 * (4–16位)
                  </label>
                  <input
                    id="register-passcode"
                    type="password"
                    className="tactical-input"
                    placeholder="4–16 位字母或数字"
                    value={regPasscode}
                    onChange={(e) => {
                      setRegPasscode(e.target.value);
                      setRegError('');
                    }}
                    minLength={4}
                    maxLength={16}
                    autoComplete="new-password"
                  />
                </div>
                <div>
                  <label
                    htmlFor="register-passcode-confirm"
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      marginBottom: 5,
                    }}
                  >
                    <Lock size={13} color="#2DD48A" /> 确认安全密码 *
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
                    minLength={4}
                    maxLength={16}
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 10px',
                  borderRadius: 7,
                  background: 'rgba(45, 212, 138, 0.08)',
                  border: '1px solid rgba(45, 212, 138, 0.25)',
                  fontSize: 11.5,
                  color: '#6EE7B7',
                }}
              >
                <ShieldCheck size={13} style={{ flexShrink: 0 }} />
                <span>SHA-256 本地加密 · IndexedDB 双写防丢 · 支持跨设备同步码备份</span>
              </div>
            </div>

            {/* 3-Step Cascading Selector: Province -> City -> District */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 9,
              }}
            >
              <div>
                <label
                  htmlFor="register-province"
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    marginBottom: 5,
                  }}
                >
                  <MapPin size={13} color="var(--accent-amber)" /> 省份 / 直辖市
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
                <label
                  htmlFor="register-city"
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    marginBottom: 5,
                  }}
                >
                  <MapPin size={13} color="var(--accent-cyan)" /> 所在城市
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
                <label
                  htmlFor="register-district"
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    marginBottom: 5,
                  }}
                >
                  <MapPin size={13} color="var(--accent-emerald)" /> 所在区县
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

            {/* Starting Grade + Semester */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: 10,
              }}
            >
              <div>
                <label
                  htmlFor="register-grade"
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    marginBottom: 5,
                  }}
                >
                  <GraduationCap size={13} color="var(--accent-amber)" />
                  {mpLearning ? '起始词表进阶等级' : '起始学习年级（小学一年级–高中三年级）'}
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
                <span
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    marginBottom: 5,
                  }}
                >
                  <BookOpen size={13} color="var(--accent-amber)" /> {mpLearning ? '阶段分册' : '学期'}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  <button
                    id="register-sem-1"
                    type="button"
                    className={`btn btn-sm ${semester === 1 ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ width: '100%', padding: '10px 8px' }}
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
                    style={{ width: '100%', padding: '10px 8px' }}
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

            {/* Parent Grade Lock Notice */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 11px',
                borderRadius: 8,
                background: 'rgba(229, 169, 60, 0.1)',
                border: '1px solid rgba(229, 169, 60, 0.35)',
                fontSize: 11.8,
                color: '#fde68a',
                lineHeight: 1.4,
              }}
            >
              <Lock size={13} style={{ flexShrink: 0 }} />
              <span>
                {mpLearning
                  ? '起始词表等级设定后支持自主向上进阶，回调可在家长中心调整'
                  : '起始年级由家长设定，进入后孩子可升至高年级，调低需家长端修改'}
              </span>
            </div>

            {/* Auto-Matched Official Textbook & Local Past-Exam Question Bank Preview Card */}
            <div
              id="register-match-preview"
              className="panel-inset"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                borderColor: 'rgba(56, 189, 248, 0.48)',
                background:
                  'linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(14, 18, 23, 0.94) 70%)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span className="tag tag-cyan">
                  <IconStarlight size={11} />
                  {mpLearning ? '已匹配专属情景词汇与听说词表' : '已锁定本地区专属教材与过往真题库'}
                </span>
                <span className="tag tag-emerald">
                  {mpLearning
                    ? `Lv.${grade}${semester === 1 ? '上' : '下'} 情景词表`
                    : `${STAGE_BAND_LABELS[matchedCurriculum.stageBand]} · ${getGradeLabel(grade, semester)}`}
                </span>
              </div>

              <div style={{ fontSize: 14.5, fontWeight: 800, color: '#f8fafc', lineHeight: 1.35 }}>
                {matchedCurriculum.province === matchedCurriculum.cityName
                  ? matchedCurriculum.cityName
                  : `${matchedCurriculum.province} · ${matchedCurriculum.cityName}`}{' '}
                · {matchedCurriculum.districtName} ｜{' '}
                <span style={{ color: '#fde047' }}>
                  {mpLearning ? '情景词汇记忆与听说训练词库' : matchedCurriculum.editionDisplayName}
                </span>
              </div>

              {!mpLearning && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="tag tag-amber">{matchedCurriculum.pastExamTag}</span>
                    <span style={{ fontSize: 12.2, color: '#e2e8f0', fontWeight: 600 }}>
                      {matchedCurriculum.examProfileName}
                    </span>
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

            {/* Study Mode Selector: Daily vs Sprint */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                {mpLearning
                  ? '选择每日情景词汇训练节奏（进入后可随时切换）：'
                  : '选择当前学习节奏（进入后也可随时在每日全科计划中切换）：'}
              </span>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
                  gap: 9,
                }}
              >
                <button
                  id="register-mode-daily"
                  type="button"
                  onClick={() => {
                    SFX.click();
                    setStudyMode('daily');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '11px 12px',
                    borderRadius: 10,
                    background:
                      studyMode === 'daily'
                        ? 'rgba(45, 212, 138, 0.16)'
                        : 'rgba(14, 18, 23, 0.86)',
                    border:
                      studyMode === 'daily'
                        ? '1.5px solid var(--accent-emerald)'
                        : '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, color: '#f8fafc' }}>
                      <Target size={14} color="var(--accent-emerald)" /> {mpLearning ? '日常情景记忆' : '日常稳步学习'}
                    </span>
                    {studyMode === 'daily' && <span className="tag tag-emerald">已选</span>}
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
                  style={{
                    textAlign: 'left',
                    padding: '11px 12px',
                    borderRadius: 10,
                    background:
                      studyMode === 'sprint'
                        ? 'rgba(229, 169, 60, 0.18)'
                        : 'rgba(14, 18, 23, 0.86)',
                    border:
                      studyMode === 'sprint'
                        ? '1.5px solid var(--accent-amber)'
                        : '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, color: '#fde047' }}>
                      <Flame size={14} color="var(--accent-amber)" /> {mpLearning ? '高效词汇强化' : '考前突击冲刺'}
                    </span>
                    <span className="tag tag-amber" style={{ fontSize: 10 }}>
                      {mpLearning ? '加量情景巩固' : '推荐当前期末/国际高中突击'}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {mpLearning
                      ? '加量高频词汇记忆 + 听说辨音与薄弱词定向巩固，快速扩充词汇量！'
                      : '高强度考前突击：优先跨年级补漏 + 清零高频错题 + 加量六维全科全真训练！'}
                  </div>
                </button>
              </div>

              {/* Sprint Options */}
              {studyMode === 'sprint' && (
                <div
                  className="panel-inset"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                    borderColor: 'rgba(229, 169, 60, 0.38)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 12, color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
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
                      placeholder={mpLearning ? '例如：30天高效词汇强化' : '例如：期末考试 + 国际高中突击'}
                      value={sprintGoalLabel}
                      onChange={(e) => setSprintGoalLabel(e.target.value)}
                      maxLength={40}
                    />
                  </div>
                </div>
              )}
            </div>

            {regError && (
              <div style={{ fontSize: 12.5, color: 'var(--accent-crimson)', fontWeight: 700 }}>
                {regError}
              </div>
            )}

            <button
              id="btn-register-submit"
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={authBusy}
            >
              <UserPlus size={17} />{' '}
              {authBusy
                ? '正在写入本地加密档案...'
                : mpLearning
                  ? '完成配置并开启情景词汇工具'
                  : '完成配置并开启专属作战终端'}
            </button>
          </form>
            )}
          </div>
        </div>
      </div>

      {/* Cross-Device Backup / Sync Code Restore Modal (#login-import-modal, 0 backdrop-filter!) */}
      {showImportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-import-modal-title"
          onClick={() => setShowImportModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 160,
            background: 'rgba(6, 9, 14, 0.84)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14,
          }}
        >
          <div
            id="login-import-modal"
            className="panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(500px, 100%)',
              padding: 18,
              background: '#111620',
              border: '1px solid rgba(226, 184, 107, 0.34)',
              boxShadow: '0 22px 54px rgba(0, 0, 0, 0.72)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} color="#E2B86B" />
                <h3 id="login-import-modal-title" style={{ margin: 0, fontSize: 16, color: '#F4F6FA' }}>
                  导入备份 / 同步码恢复账号
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ minHeight: 32, padding: '4px 8px' }}
                aria-label="关闭导入窗口"
                onClick={() => setShowImportModal(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ fontSize: 12.5, color: '#9AA6B8', lineHeight: 1.55 }}>
              支持从其他设备「系统终端 → 账号安全密码与全量存档容灾备份」导出的{' '}
              <code style={{ color: '#F0CF8E' }}>APEX-SYNC-v1:...</code> 同步码或{' '}
              <code style={{ color: '#F0CF8E' }}>.json</code> 全量备份文件，校验通过后自动登录恢复全部进度与装备。
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                ref={importFileRef}
                id="input-login-import-file"
                type="file"
                accept=".json,application/json,text/plain"
                style={{ display: 'none' }}
                onChange={handleImportFileChange}
              />
              <button
                id="btn-login-pick-json"
                type="button"
                className="btn btn-outline-gold btn-sm"
                onClick={() => importFileRef.current?.click()}
              >
                <Upload size={14} /> 选择本地 .json 备份文件
              </button>
              <span style={{ fontSize: 11.5, color: '#647287' }}>或在下方直接粘贴同步码</span>
            </div>

            <textarea
              id="input-login-import-text"
              className="tactical-textarea"
              style={{ minHeight: 112, fontFamily: 'var(--font-mono)', fontSize: 12 }}
              placeholder="在此粘贴 APEX-SYNC-v1:... 同步码，或完整的 JSON 备份内容..."
              value={importRaw}
              onChange={(e) => {
                setImportRaw(e.target.value);
                setImportError('');
                setImportSuccess('');
              }}
            />

            {importError && (
              <div style={{ fontSize: 12.5, color: 'var(--accent-crimson)', fontWeight: 700 }}>
                {importError}
              </div>
            )}
            {importSuccess && (
              <div style={{ fontSize: 12.5, color: '#2DD48A', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} /> {importSuccess}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowImportModal(false)}
              >
                取消
              </button>
              <button
                id="btn-login-import-confirm"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleImportBackupSubmit}
              >
                <CheckCircle2 size={14} /> 校验并恢复登录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
