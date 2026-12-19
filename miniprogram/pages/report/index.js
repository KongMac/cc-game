const app = getApp();

const DIMENSION_META = [
  { id: 'vocab', label: '词汇', color: '#38bdf8', defaultDetail: '3 阶默写与拼写' },
  { id: 'grammar', label: '语法', color: '#e5a93c', defaultDetail: '核心句型与填空' },
  { id: 'listening', label: '听力', color: '#2dd48a', defaultDetail: '情报听辨实战' },
  { id: 'cloze', label: '完形', color: '#fb923c', defaultDetail: '语境逻辑推演' },
  { id: 'reading', label: '阅读', color: '#7dd3fc', defaultDetail: '长难句信息定位' },
  { id: 'writing', label: '写作', color: '#f43f5e', defaultDetail: '高分三段式表达' },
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

function normalizeDimensions(rawDims) {
  const byId = {};
  if (Array.isArray(rawDims)) {
    rawDims.forEach((item) => {
      if (item && item.id) {
        byId[item.id] = item;
      }
    });
  }

  return DIMENSION_META.map((meta, idx) => {
    const incoming = byId[meta.id] || {};
    const hasScore = typeof incoming.score === 'number' && Number.isFinite(incoming.score);
    const fallbackScore = [92, 86, 88, 82, 90, 84][idx];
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
      studentName: '特战学员',
      dateKey: getTodayDateString(),
      gradeLabel: '八年级上',
      regionLabel: '全国通配考纲',
      editionLabel: '人教版',
      streakDays: 7,
      todayMasteredWords: 24,
      totalMasteredWords: 168,
      estimatedScore: 92,
      completedDimensionsCount: 6,
      highlightText: '今日全科 6 维学习节奏稳定，词汇拼写与阅读定位表现突出，继续保持每日护眼高效打卡！',
    },
    avatarChar: '战',
    curriculumSubtitle: '全国通配考纲 · 人教版 · 八年级上',
    dimensions: normalizeDimensions([]),
  },

  onLoad(options) {
    if (wx.showShareMenu) {
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    }

    const cached = app.globalData.latestReport || {};
    let parsedDims = Array.isArray(cached.dimensions) ? cached.dimensions : null;

    if (options && options.dims) {
      try {
        const decoded = JSON.parse(safeDecode(options.dims, '[]'));
        if (Array.isArray(decoded) && decoded.length > 0) {
          parsedDims = decoded;
        }
      } catch (err) {
        console.warn('[ApexLexicon Report] Failed to parse dims query param:', err);
      }
    }

    const dimensions = normalizeDimensions(parsedDims);
    const computedDoneCount = dimensions.filter((item) => item.completed).length;

    const studentName = safeDecode(options.studentName, cached.studentName || '特战学员');
    const dateKey = safeDecode(options.dateKey, cached.dateKey || getTodayDateString());
    const gradeLabel = safeDecode(options.gradeLabel, cached.gradeLabel || '八年级上');
    const regionLabel = safeDecode(options.regionLabel, cached.regionLabel || '全国考纲同步');
    const editionLabel = safeDecode(options.editionLabel, cached.editionLabel || '');
    const streakDays = Number(safeDecode(options.streakDays, cached.streakDays ?? 7)) || 0;
    const todayMasteredWords =
      Number(safeDecode(options.todayMasteredWords, cached.todayMasteredWords ?? 24)) || 0;
    const totalMasteredWords =
      Number(
        safeDecode(
          options.totalMasteredWords,
          cached.totalMasteredWords ?? Math.max(todayMasteredWords, 120),
        ),
      ) || 0;
    const estimatedScore =
      Number(safeDecode(options.estimatedScore, cached.estimatedScore ?? 92)) || 0;
    const completedDimensionsCount =
      options && options.completedDimensionsCount !== undefined
        ? Number(safeDecode(options.completedDimensionsCount, computedDoneCount)) || 0
        : typeof cached.completedDimensionsCount === 'number'
          ? cached.completedDimensionsCount
          : computedDoneCount;

    const highlightText = safeDecode(
      options.highlightText,
      cached.highlightText ||
        `今日完成 ${completedDimensionsCount}/6 维训练，攻克核心词汇 ${todayMasteredWords} 词，已连续坚持打卡 ${streakDays} 天！`,
    );

    const defaultPraise =
      todayMasteredWords >= 15
        ? `今天你把 ${todayMasteredWords} 个词汇拆成音节一步步攻克下来，而且 6 维达标 ${completedDimensionsCount}/6，这种专注稳扎稳打的节奏特别棒！`
        : `今天坚持完成了 ${completedDimensionsCount}/6 维训练、连续打卡 ${streakDays} 天，遇到生词没有跳过而是耐心校准，这个学习习惯非常值得肯定！`;

    const praiseScript = safeDecode(
      options.praiseScript,
      cached.praiseScript || defaultPraise,
    );

    const curriculumSubtitle = [regionLabel, editionLabel, gradeLabel]
      .filter(Boolean)
      .join(' · ');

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
      avatarChar: studentName ? studentName.slice(0, 1) : '战',
      curriculumSubtitle: curriculumSubtitle || gradeLabel,
      dimensions,
    });
  },

  buildPlainTextReport() {
    const { report, dimensions, curriculumSubtitle } = this.data;
    const lines = [
      '🎯 苍穹行动 · 战术词域 · 每日 6 维全科战报',
      `📅 日期：${report.dateKey}  【${report.studentName}】`,
      `📚 考纲：${curriculumSubtitle}`,
      `🔥 连续打卡：${report.streakDays} 天 ｜ 今日攻克词汇：${report.todayMasteredWords} 词`,
      `🏅 考场估分：${report.estimatedScore} 分 ｜ 6 维达标：${report.completedDimensionsCount}/6`,
      '──────────',
    ];

    dimensions.forEach((dim) => {
      lines.push(
        `${dim.completed ? '✅' : '⏳'} ${dim.label} ${dim.score}%（${dim.detail}）`,
      );
    });

    lines.push('──────────');
    lines.push(`💬 亮点点评：${report.highlightText}`);
    if (report.praiseScript) {
      lines.push(`🌿 亲子夸奖建议：“${report.praiseScript}”`);
    }
    lines.push('🛡️ 家长伴学见证 · 核心全学段学习永久免费');
    return lines.join('\n');
  },

  onCopyTextReport() {
    const text = this.buildPlainTextReport();
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({
          title: '战报文字已复制',
          icon: 'success',
        });
      },
    });
  },

  onBackToGame() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/index/index' });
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
    return `🎯 ${report.studentName}今日 6 维战报：连续打卡 ${report.streakDays} 天，攻克 ${report.todayMasteredWords} 词（估分 ${report.estimatedScore} 分）`;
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
