// 星穹词域助手 (STARLIGHT LEXICON) — 纯原生微信小程序全局入口（v20 纯原生版）

const LOCAL_STUDY_STORAGE_KEY = 'starlight_mp_daily_v1';

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(now) {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return formatDateKey(prev);
}

App({
  globalData: {
    // 演播室级多角色英美神经 MP3 听力素材 CDN 基地址（零本地 MP3 打包，包体 < 200 KB）
    // 正式提审上线前，可替换为已完成国内 ICP 备案并在微信后台配置为 request/downloadFile 合法域名的自有 HTTPS CDN
    audioCdnBaseUrl: 'https://kongmac.github.io/cc-game/audio/listening/',

    // 【可选】微信云开发下单云函数名称（二期正式绑定商户号后填写）
    cloudFunctionPayName: '',

    // 【可选】自建 HTTPS 后端微信统一下单接口地址（二期正式绑定商户号后填写）
    payCreateOrderUrl: '',

    // 正式提审严禁暴露模拟支付：默认关闭
    allowSandboxFallback: false,

    // 首版纯免费过审安全开关：true 时小程序端全部核心功能免费开放，隐藏任何收费入口
    reviewSafeFreeMode: true,

    // 最新学习进度摘要，用于打卡本展示与自然分享标题
    latestSummary: {
      studentName: '星穹学员',
      gradeLabel: '全学段期中/期末听说训练',
      streakDays: 1,
      todayMasteredWords: 0,
      completedDimensionsCount: 1,
      estimatedScore: 90,
      shareTitle: '星穹词域助手｜情景词汇记忆与英美双音精听工具',
    },

    // 最近一次打卡本学习记录数据
    latestReport: null,

    // 服务确认回执（仅在二期正式开通商户通道后启用）
    pendingPayResult: null,
  },

  onLaunch() {
    this.platformInfo = this.getPlatformInfo();
    this.readLocalStudyStats();
  },

  /**
   * 使用微信新基础库 API（wx.getDeviceInfo + wx.getWindowInfo）读取设备与胶囊坐标，
   * 彻底取代已弃用的旧同步系统信息接口。
   */
  getPlatformInfo(forceRefresh) {
    if (this.platformInfo && !forceRefresh) {
      return this.platformInfo;
    }

    let platform = 'unknown';
    let statusBarHeight = 20;
    let safeAreaBottom = 0;
    let windowWidth = 375;
    let capsuleTop = 24;
    let capsuleRight = 100;
    let capsuleHeight = 32;

    try {
      if (typeof wx.getDeviceInfo === 'function') {
        const deviceInfo = wx.getDeviceInfo() || {};
        platform = String(deviceInfo.platform || 'unknown').toLowerCase();
      }
      if (typeof wx.getWindowInfo === 'function') {
        const winInfo = wx.getWindowInfo() || {};
        statusBarHeight = winInfo.statusBarHeight || 20;
        windowWidth = winInfo.windowWidth || 375;
        if (winInfo.safeArea && winInfo.screenHeight) {
          safeAreaBottom = Math.max(0, winInfo.screenHeight - winInfo.safeArea.bottom);
        }
      }
      if (typeof wx.getMenuButtonBoundingClientRect === 'function' && windowWidth > 0) {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.width > 0) {
          capsuleTop = Math.round(rect.top || statusBarHeight + 4);
          capsuleHeight = Math.round(rect.height || 32);
          capsuleRight = Math.max(92, Math.round(windowWidth - rect.left + 8));
        }
      }
    } catch (err) {
      console.warn('[StarlightMP] read device/window info failed:', err);
    }

    const info = {
      platform,
      isIOS: platform === 'ios',
      isDevTools: platform === 'devtools',
      statusBarHeight,
      safeAreaBottom,
      capsuleTop,
      capsuleRight,
      capsuleHeight,
    };
    this.platformInfo = info;
    return info;
  },

  /**
   * 读取并规范化本地原生每日速练、精听与打卡数据（wx.getStorageSync 持久化）
   */
  readLocalStudyStats() {
    const now = new Date();
    const todayKey = formatDateKey(now);
    const fallback = {
      dateKey: todayKey,
      lastCheckinDate: '',
      todayWords: 0,
      todayCorrect: 0,
      todayCheckins: 0,
      totalWords: 0,
      totalCorrect: 0,
      streakDays: 1,
      accuracyPct: 100,
    };

    try {
      const saved = wx.getStorageSync(LOCAL_STUDY_STORAGE_KEY);
      if (!saved || typeof saved !== 'object') {
        return fallback;
      }

      const isSameDay = saved.dateKey === todayKey;
      const todayWords = isSameDay ? Number(saved.todayWords) || 0 : 0;
      const todayCorrect = isSameDay ? Number(saved.todayCorrect) || 0 : 0;
      const todayCheckins = isSameDay ? Number(saved.todayCheckins) || 0 : 0;
      const totalWords = Number(saved.totalWords) || 0;
      const totalCorrect = Number(saved.totalCorrect) || 0;
      const streakDays = Math.max(1, Number(saved.streakDays) || 1);
      const accuracyBase = todayWords > 0 ? todayWords : totalWords;
      const accuracyHits = todayWords > 0 ? todayCorrect : totalCorrect;
      const accuracyPct =
        accuracyBase > 0 ? Math.round((accuracyHits / accuracyBase) * 100) : 100;

      const normalized = {
        dateKey: todayKey,
        lastCheckinDate: saved.lastCheckinDate || '',
        todayWords,
        todayCorrect,
        todayCheckins,
        totalWords,
        totalCorrect,
        streakDays,
        accuracyPct,
      };

      this.syncLocalStatsToSummary(normalized);
      return normalized;
    } catch {
      return fallback;
    }
  },

  /**
   * 记录一轮原生词卡速练或精听练习成绩并持久化，自动维护连续打卡天数
   */
  recordLocalQuizSession(wordCount, correctCount) {
    const now = new Date();
    const todayKey = formatDateKey(now);
    const yesterdayKey = getYesterdayKey(now);
    const prev = this.readLocalStudyStats();

    const safeWords = Math.max(1, Number(wordCount) || 1);
    const safeCorrect = Math.max(0, Math.min(safeWords, Number(correctCount) || 0));

    let nextStreak = prev.streakDays || 1;
    if (prev.lastCheckinDate === yesterdayKey) {
      nextStreak = (prev.streakDays || 1) + 1;
    } else if (prev.lastCheckinDate && prev.lastCheckinDate !== todayKey) {
      nextStreak = 1;
    }

    const nextTodayWords = prev.todayWords + safeWords;
    const nextTodayCorrect = prev.todayCorrect + safeCorrect;
    const nextTotalWords = prev.totalWords + safeWords;
    const nextTotalCorrect = prev.totalCorrect + safeCorrect;

    const next = {
      dateKey: todayKey,
      lastCheckinDate: todayKey,
      todayWords: nextTodayWords,
      todayCorrect: nextTodayCorrect,
      todayCheckins: prev.todayCheckins + 1,
      totalWords: nextTotalWords,
      totalCorrect: nextTotalCorrect,
      streakDays: nextStreak,
      accuracyPct:
        nextTodayWords > 0 ? Math.round((nextTodayCorrect / nextTodayWords) * 100) : 100,
    };

    try {
      wx.setStorageSync(LOCAL_STUDY_STORAGE_KEY, next);
    } catch (err) {
      console.warn('[StarlightMP] save local study stats failed:', err);
    }

    this.syncLocalStatsToSummary(next);
    return next;
  },

  syncLocalStatsToSummary(stats) {
    const current = this.globalData.latestSummary || {};
    this.globalData.latestSummary = Object.assign({}, current, {
      streakDays: Math.max(current.streakDays || 1, stats.streakDays || 1),
      todayMasteredWords: Math.max(current.todayMasteredWords || 0, stats.todayWords || 0),
      estimatedScore: stats.todayWords > 0 ? stats.accuracyPct : current.estimatedScore || 90,
    });
  },
});
