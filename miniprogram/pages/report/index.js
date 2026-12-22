const app = getApp();

const DIMENSION_META = [
  { id: 'vocab', label: '词汇', color: '#38bdf8', defaultDetail: '情景词卡记忆' },
  { id: 'grammar', label: '句型', color: '#e5a93c', defaultDetail: '高频表达搭配' },
  { id: 'listening', label: '听辨', color: '#2dd48a', defaultDetail: '声音线索辨识' },
  { id: 'cloze', label: '语境', color: '#fb923c', defaultDetail: '上下文逻辑推演' },
  { id: 'reading', label: '理解', color: '#7dd3fc', defaultDetail: '短文信息提取' },
  { id: 'writing', label: '表达', color: '#f43f5e', defaultDetail: '日常书面表达' },
];

function safeDecode(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  try {
    return decodeURIComponent(String(value));
  } catch {
    return String(value);
  }
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDimensions(rawDims, localStats) {
  const byId = {};
  if (Array.isArray(rawDims)) {
    rawDims.forEach((item) => {
      if (item && item.id) {
        byId[item.id] = item;
      }
    });
  }

  const baseVocabScore =
    localStats && localStats.todayWords > 0
      ? Math.max(60, Math.min(100, localStats.accuracyPct || 85))
      : 78;

  return DIMENSION_META.map((meta, idx) => {
    const incoming = byId[meta.id] || {};
    const hasScore = typeof incoming.score === 'number' && Number.isFinite(incoming.score);
    const fallbackScore = [baseVocabScore, 82, 84, 80, 86, 78][idx];
    const score = Math.max(0, Math.min(100, Math.round(hasScore ? incoming.score : fallbackScore)));
    const completed =
      typeof incoming.completed === 'boolean' ? incoming.completed : score >= 75;

    return {
      id: meta.id,
      label: incoming.label || meta.label,
      color: meta.color,
      score,
      barWidth: Math.max(8, score),
      completed,
      detail: incoming.detail || meta.defaultDetail,
    };
  });
}

Page({
  data: {
    report: {
      studentName: '星穹学员',
      dateKey: getTodayDateString(),
      gradeLabel: '情景词汇训练',
      regionLabel: '日常练习记录',
      editionLabel: '',
      streakDays: 1,
      todayMasteredWords: 0,
      totalMasteredWords: 0,
      estimatedScore: 90,
      completedDimensionsCount: 1,
      highlightText: '坚持每天 5 分钟情景词卡练习，稳步积累词汇量与语感！',
      praiseScript: '今天专注完成了词汇打卡，遇到生词耐心看音节校准，学习节奏很稳！',
    },
    avatarChar: '星',
    curriculumSubtitle: '星穹词域助手 · 情景词汇与听说训练',
    dimensions: normalizeDimensions([], null),
  },

  onLoad(options) {
    if (wx.showShareMenu) {
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    }

    const safeOptions = options || {};
    const localStats = app.readLocalStudyStats ? app.readLocalStudyStats() : null;
    const cached = app.globalData.latestReport || {};
    let parsedDims = Array.isArray(cached.dimensions) ? cached.dimensions : null;

    if (safeOptions.dims) {
      try {
        const decoded = JSON.parse(safeDecode(safeOptions.dims, '[]'));
        if (Array.isArray(decoded) && decoded.length > 0) {
          parsedDims = decoded;
        }
      } catch (err) {
        console.warn('[StarlightMP Report] Failed to parse dims query param:', err);
      }
    }

    const dimensions = normalizeDimensions(parsedDims, localStats);
    const computedDoneCount = dimensions.filter((item) => item.completed).length;

    const studentName = safeDecode(safeOptions.studentName, cached.studentName || '星穹学员');
    const dateKey = safeDecode(safeOptions.dateKey, cached.dateKey || getTodayDateString());
    const gradeLabel = safeDecode(safeOptions.gradeLabel, cached.gradeLabel || '情景词汇训练');
    const regionLabel = safeDecode(safeOptions.regionLabel, cached.regionLabel || '每日词汇打卡');
    const editionLabel = safeDecode(safeOptions.editionLabel, cached.editionLabel || '');

    const defaultStreak = localStats ? localStats.streakDays : 1;
    const defaultTodayWords = localStats ? localStats.todayWords : 0;
    const defaultTotalWords = localStats ? localStats.totalWords : 0;
    const defaultScore = localStats ? localStats.accuracyPct : 90;

    const streakDays =
      Number(safeDecode(safeOptions.streakDays, cached.streakDays ?? defaultStreak)) || 1;
    const todayMasteredWords =
      Number(
        safeDecode(safeOptions.todayMasteredWords, cached.todayMasteredWords ?? defaultTodayWords),
      ) || 0;
    const totalMasteredWords =
      Number(
        safeDecode(
          safeOptions.totalMasteredWords,
          cached.totalMasteredWords ?? Math.max(todayMasteredWords, defaultTotalWords),
        ),
      ) || 0;
    const estimatedScore =
      Number(safeDecode(safeOptions.estimatedScore, cached.estimatedScore ?? defaultScore)) || 0;
    const completedDimensionsCount =
      safeOptions.completedDimensionsCount !== undefined
        ? Number(safeDecode(safeOptions.completedDimensionsCount, computedDoneCount)) || 0
        : typeof cached.completedDimensionsCount === 'number'
          ? cached.completedDimensionsCount
          : computedDoneCount;

    const highlightText = safeDecode(
      safeOptions.highlightText,
      cached.highlightText ||
        (todayMasteredWords > 0
          ? `今日已完成 ${todayMasteredWords} 个情景词汇练习，保持了 ${streakDays} 天连续打卡节奏，状态很稳！`
          : '今日已完成打卡热身，可返回首页来一组「5 词原生速练」巩固日常记忆。'),
    );

    const defaultPraise =
      todayMasteredWords >= 10
        ? `今天把 ${todayMasteredWords} 个词汇拆成音节一步步记牢了，这种专注稳扎稳打的习惯特别棒！`
        : `今天坚持打开工具完成日常打卡（连续 ${streakDays} 天），遇到生词耐心校准，这个习惯非常值得肯定！`;

    const praiseScript = safeDecode(
      safeOptions.praiseScript,
      cached.praiseScript || defaultPraise,
    );

    const curriculumSubtitle =
      [regionLabel, editionLabel, gradeLabel].filter(Boolean).join(' · ') ||
      '星穹词域助手 · 情景词汇训练';

    this.setData({
      report: {
        studentName,
        dateKey,
        gradeLabel,
        regionLabel,
        editionLabel,
        streakDays,
        todayMasteredWords,
        totalMasteredWords,
        estimatedScore,
        completedDimensionsCount,
        highlightText,
        praiseScript,
      },
      avatarChar: studentName ? studentName.slice(0, 1) : '星',
      curriculumSubtitle,
      dimensions,
    });
  },

  buildPlainTextReport() {
    const { report, dimensions, curriculumSubtitle } = this.data;
    const lines = [
      '📒 星穹词域助手 · 今日学习打卡记录',
      `📅 日期：${report.dateKey}  【${report.studentName}】`,
      `📚 记录：${curriculumSubtitle}`,
      `🔥 连续打卡：${report.streakDays} 天 ｜ 今日练习词汇：${report.todayMasteredWords} 词`,
      `✅ 练习准确率：${report.estimatedScore}% ｜ 6 维打卡：${report.completedDimensionsCount}/6`,
      '──────────',
    ];

    dimensions.forEach((dim) => {
      lines.push(
        `${dim.completed ? '✅' : '⏳'} ${dim.label} ${dim.score}%（${dim.detail}）`,
      );
    });

    lines.push('──────────');
    lines.push(`💡 学习小结：${report.highlightText}`);
    if (report.praiseScript) {
      lines.push(`🌿 亲子鼓励参考：“${report.praiseScript}”`);
    }
    lines.push('🛡️ 星穹词域助手 · 核心情景词汇记忆功能免费开放');
    return lines.join('\n');
  },

  onCopyTextReport() {
    const text = this.buildPlainTextReport();
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({
          title: '打卡记录已复制',
          icon: 'success',
        });
      },
      fail: () => {
        wx.showToast({
          title: '请先同意隐私指引后再复制',
          icon: 'none',
        });
      },
    });
  },

  onBackToHome() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/home/index' });
    }
  },

  buildShareQuery() {
    const { report, dimensions } = this.data;
    const compactDims = dimensions.map((item) => ({
      id: item.id,
      label: item.label,
      score: item.score,
      completed: item.completed,
      detail: item.detail,
    }));

    const params = {
      studentName: report.studentName,
      dateKey: report.dateKey,
      gradeLabel: report.gradeLabel,
      regionLabel: report.regionLabel,
      editionLabel: report.editionLabel,
      streakDays: report.streakDays,
      todayMasteredWords: report.todayMasteredWords,
      estimatedScore: report.estimatedScore,
      completedDimensionsCount: report.completedDimensionsCount,
      highlightText: report.highlightText,
      praiseScript: report.praiseScript,
      dims: JSON.stringify(compactDims),
    };

    return Object.keys(params)
      .filter((k) => params[k] !== undefined && params[k] !== '')
      .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
      .join('&');
  },

  buildShareTitle() {
    const { report } = this.data;
    return `📒 ${report.studentName}今日学习打卡：连续 ${report.streakDays} 天，练习 ${report.todayMasteredWords} 词`;
  },

  onShareAppMessage() {
    return {
      title: this.buildShareTitle(),
      path: `/pages/report/index?${this.buildShareQuery()}`,
    };
  },

  onShareTimeline() {
    return {
      title: this.buildShareTitle(),
      query: this.buildShareQuery(),
    };
  },
});
