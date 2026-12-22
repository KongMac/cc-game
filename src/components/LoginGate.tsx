import { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Crosshair,
  Flame,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
  User,
  UserPlus,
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
  isWeChatMpFreeReviewMode,
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
} from '../utils/mpCompliance';
import { SFX } from '../utils/sound';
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

  // New Operator Registration state (Parent 3-Step Region + Grade/Semester + Study Mode)
  const [regAccountId, setRegAccountId] = useState('');
  const [province, setProvince] = useState(defaults.province);
  const [cityId, setCityId] = useState(defaults.cityId);
  const [districtId, setDistrictId] = useState(defaults.districtId);
  const [grade, setGrade] = useState<number>(8);
  const [semester, setSemester] = useState<1 | 2>(1);
  const [studyMode, setStudyMode] = useState<StudyMode>(mpLearning ? 'daily' : 'sprint');
  const [sprintDaysLeft, setSprintDaysLeft] = useState<number>(30);
  const [sprintGoalLabel, setSprintGoalLabel] = useState(
    mpLearning ? '高效词汇强化计划' : '期末考试 + 国际高中突击'
  );
  const [regError, setRegError] = useState('');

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

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = passcode.trim();
    if (!cleanUser) {
      setLoginError(mpLearning ? '请输入学习账号 / 昵称' : '请输入特战代号 / 账号');
      return;
    }

    const preset = PRESET_ACCOUNTS.find((a) => a.username === cleanUser);
    if (preset && cleanPass !== preset.passcode) {
      setLoginError(`通行码不正确（提示：${preset.username} 初始通行码为 ${preset.passcode}）`);
      SFX.damage();
      return;
    }

    SFX.extractSuccess();
    onLogin(cleanUser, selectedUniverse);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAcc = regAccountId.trim().toLowerCase();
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

    setRegError('');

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
            ? '期末考试 + 国际高中突击'
            : '日常校内同步全科提升'),
    });

    SFX.extractSuccess();
    onLogin(cleanAcc, selectedUniverse);
  };

  const quickEnter = (acc: string) => {
    SFX.extractSuccess();
    onLogin(acc, selectedUniverse);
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
        className="panel"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: activeTab === 'register' ? 620 : 520,
          padding: '22px 20px',
          background: 'rgba(13, 19, 29, 0.96)',
          transition: 'max-width 0.2s ease',
        }}
      >
        {/* Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
          <img
            src="./assets/operator-avatar.jpg"
            alt="Operator"
            style={{
              width: 54,
              height: 54,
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
                fontSize: 11,
                color: selectedUniverse === 'starlight' ? '#f9a8d4' : 'var(--accent-amber)',
                letterSpacing: '0.08em',
              }}
            >
              {mpLearning ? 'STARLIGHT LEXICON TOOLKIT' : 'APEX LEXICON × STARLIGHT ATELIER'}
            </div>
            <h1 style={{ fontSize: 21, marginTop: 2 }}>
              {selectedUniverse === 'starlight'
                ? mpLearning
                  ? '星穹手账 · 英语梦想馆'
                  : '星穹手账 · 梦想咖啡与时尚学院'
                : mpLearning
                  ? '星穹词域助手 · 科幻星能词境'
                  : '苍穹行动 · 战术词域'}
            </h1>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {mpLearning
                ? '情景词汇记忆与听说训练工具 · 双主题进度互通 · 随时切换'
                : '双宇宙共享 K1–K12 31省市教材与 90 分战考进度 · 随时一键切换'}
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
            🚀 免登录游客体验（先试练 1 局）
          </button>
        )}

        {/* Sleek 2-Card Dual-Universe Picker */}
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
            <strong style={{ fontSize: 13.5, color: '#fde68a' }}>
              {mpLearning ? '⚡ 星穹词境 · 科幻解码' : '⚡ 苍穹行动 · 战术词域'}
            </strong>
            <span style={{ fontSize: 11, color: '#cbd5e1', textAlign: 'left', lineHeight: 1.35 }}>
              {mpLearning
                ? '科幻星能词阵 × 5大星域 × 典藏图鉴铸造'
                : '男生/战术向 · 32名枪×5地图×3D摸金战考'}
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
            <strong style={{ fontSize: 13.5, color: '#fbcfe8' }}>
              {mpLearning ? '✨ 星穹手账 · 英语梦想馆' : '✨ 星穹手账 · 时尚学院'}
            </strong>
            <span style={{ fontSize: 11, color: '#e9d5ff', textAlign: 'left', lineHeight: 1.35 }}>
              {mpLearning
                ? '3D 梦想咖啡馆 × 萌宠明信片 × 情景听说'
                : '女生/治愈向 · 3D咖啡馆×高定换装×萌宠痛包'}
            </span>
          </button>
        </div>

        {/* Web Secondary Guest Trial Button */}
        {!mpLearning && onGuestTrial && (
          <button
            id="btn-guest-trial"
            type="button"
            className="btn-guest-trial is-secondary"
            style={{ width: '100%', marginBottom: 10 }}
            onClick={handleGuestTrialClick}
          >
            🚀 免登录游客体验（先试练 1 局）
          </button>
        )}

        {onSwitchToGlobal && !mpFreeReview && (
          <button
            id="btn-switch-to-global"
            type="button"
            className="btn btn-secondary btn-sm"
            style={{
              width: '100%',
              maxWidth: '100%',
              minHeight: 44,
              marginBottom: 12,
              padding: '10px 12px',
              fontSize: 12.5,
              lineHeight: 1.35,
              whiteSpace: 'normal',
              textAlign: 'center',
              justifyContent: 'center',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              color: '#7dd3fc',
            }}
            onClick={() => {
              SFX.click();
              onSwitchToGlobal();
            }}
          >
            🌐 海外版 App · Global Edition (EN / JA / KO / TW)
          </button>
        )}

        {/* Two Mode Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
            marginBottom: 16,
          }}
        >
          <button
            id="login-tab-quick"
            type="button"
            className={`btn btn-sm ${activeTab === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ width: '100%', whiteSpace: 'normal', lineHeight: 1.25, padding: '9px 10px' }}
            onClick={() => {
              SFX.click();
              setActiveTab('login');
            }}
          >
            <Crosshair size={14} />
            <span>快速登录（已有账号）</span>
          </button>
          <button
            id="login-tab-register"
            type="button"
            className={`btn btn-sm ${activeTab === 'register' ? 'btn-emerald' : 'btn-secondary'}`}
            style={{ width: '100%', whiteSpace: 'normal', lineHeight: 1.25, padding: '9px 10px' }}
            onClick={() => {
              SFX.click();
              setActiveTab('register');
            }}
          >
            <UserPlus size={14} />
            <span>{mpLearning ? '新建学习档案（自定义词表等级）' : '新干员注册（家长配置区域与学段）'}</span>
          </button>
        </div>

        {/* ==================== TAB 1: QUICK LOGIN ==================== */}
        {activeTab === 'login' && (
          <>
            <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                  <KeyRound size={13} /> 通行码（自定义新号可留空）
                </label>
                <input
                  id="login-passcode"
                  type="password"
                  className="tactical-input"
                  placeholder="预设号输入通行码，自定义账号可直接登录"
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

              <button id="btn-login-submit" type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 2 }}>
                <Crosshair size={17} /> {mpLearning ? '进入词汇记忆工具' : '接入作战终端'}
              </button>
            </form>

            {/* Saved Local Accounts Quick-Chips */}
            {savedAccounts.length > 0 && (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  {mpLearning ? '本机已保存学习档案（点击一键登录）：' : '本机已保存干员档案（点击一键登录）：'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                  {savedAccounts.map((acc) => (
                    <button
                      key={acc.accountId}
                      id={`btn-saved-${acc.accountId}`}
                      type="button"
                      className="panel-inset"
                      style={{
                        padding: '7px 11px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 6,
                        borderColor: 'rgba(56, 189, 248, 0.35)',
                        textAlign: 'left',
                      }}
                      onClick={() => quickEnter(acc.accountId)}
                    >
                      <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#f8fafc' }}>
                        {acc.accountId}
                      </strong>
                      <span className="tag tag-cyan" style={{ fontSize: 10.5 }}>
                        {acc.regionLabel}
                      </span>
                      <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                        {acc.gradeLabel}
                      </span>
                      <span className={`tag ${acc.studyMode === 'sprint' ? 'tag-amber' : ''}`} style={{ fontSize: 10.5 }}>
                        {acc.studyMode === 'sprint' ? (mpLearning ? '强化' : '突击') : '日常'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Preset Accounts Quick Cards */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
                快捷通道（独立本地存档，互不干扰）：
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {PRESET_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    id={`btn-quick-${acc.username}`}
                    type="button"
                    className="panel-inset"
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      borderColor: acc.isDemo ? 'rgba(229,169,60,0.4)' : 'var(--border-hairline)',
                    }}
                    onClick={() => quickEnter(acc.username)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {acc.isDemo ? (
                          <Sparkles size={14} color="var(--accent-amber)" />
                        ) : (
                          <ShieldCheck size={14} color="var(--accent-emerald)" />
                        )}
                        <span>{mpLearning ? sanitizeTacticalCopyForMp(acc.displayName) : acc.displayName}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                        {mpLearning ? sanitizeTacticalCopyForMp(acc.roleDesc) : acc.roleDesc}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)', marginTop: 3 }}>
                        账号：{acc.username} / 通行码：{acc.passcode}
                      </div>
                    </div>
                    <span className={`tag ${acc.isDemo ? 'tag-amber' : 'tag-emerald'}`} style={{ flexShrink: 0 }}>
                      一键进入
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 2: NEW OPERATOR REGISTRATION ==================== */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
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
                  <Sparkles size={11} />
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

            <button id="btn-register-submit" type="submit" className="btn btn-emerald btn-lg">
              <UserPlus size={17} /> {mpLearning ? '完成配置并开启情景词汇工具' : '完成配置并开启专属作战终端'}
            </button>
          </form>
        )}

        <div
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
            fontSize: 11,
            color: 'var(--text-muted)',
            textAlign: 'center',
            lineHeight: 1.5,
          }}
        >
          {mpLearning
            ? '本应用为独立研发的英语情景词汇记忆与听说训练工具，全部例句与互动内容均为原创设计。'
            : '本应用为独立研发的英语同步学习辅助工具，与各教材出版机构无官方授权或从属关系；全部例句与专项练习均为贴合新课标与各地考情风向的原创及改编内容。'}
        </div>
      </div>
    </div>
  );
}
