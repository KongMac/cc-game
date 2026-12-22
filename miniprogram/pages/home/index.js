const app = getApp();
const { pickFiveQuizItems } = require('../../data/quickVocab');

const DAILY_GOAL_WORDS = 15;
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

Page({
  data: {
    dailyGoalWords: DAILY_GOAL_WORDS,
    optionLabels: OPTION_LABELS,
    reviewSafeFreeMode: true,
    stats: {
      todayWords: 0,
      totalWords: 0,
      streakDays: 1,
      todayCheckins: 0,
      accuracyPct: 100,
    },
    ringDeg: 0,
    roundIndex: 0,
    quizItems: [],
    currentIndex: 0,
    currentItem: null,
    answered: false,
    selectedOption: -1,
    isCurrentCorrect: false,
    roundCorrectCount: 0,
    roundDone: false,
    roundAccuracyPct: 0,
  },

  onLoad() {
    if (wx.showShareMenu) {
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    }

    const stats = app.readLocalStudyStats();
    const initialRound = stats.todayCheckins || 0;
    this.setData({
      reviewSafeFreeMode: Boolean(app.globalData.reviewSafeFreeMode),
    });
    this.syncStatsToView(stats);
    this.loadQuizRound(initialRound);
  },

  onShow() {
    const stats = app.readLocalStudyStats();
    this.setData({
      reviewSafeFreeMode: Boolean(app.globalData.reviewSafeFreeMode),
    });
    this.syncStatsToView(stats);
  },

  syncStatsToView(stats) {
    const ratio = Math.min(1, (stats.todayWords || 0) / DAILY_GOAL_WORDS);
    const ringDeg = Math.round(ratio * 360);
    this.setData({
      stats,
      ringDeg,
    });
  },

  loadQuizRound(roundIndex) {
    const items = pickFiveQuizItems(roundIndex);
    this.setData({
      roundIndex,
      quizItems: items,
      currentIndex: 0,
      currentItem: items[0] || null,
      answered: false,
      selectedOption: -1,
      isCurrentCorrect: false,
      roundCorrectCount: 0,
      roundDone: false,
      roundAccuracyPct: 0,
    });
  },

  onPickOption(event) {
    if (this.data.answered || this.data.roundDone || !this.data.currentItem) {
      return;
    }

    const picked = Number(event.currentTarget.dataset.idx);
    const isCorrect = picked === this.data.currentItem.answerIndex;

    if (wx.vibrateShort) {
      wx.vibrateShort({ type: isCorrect ? 'light' : 'medium' });
    }

    this.setData({
      answered: true,
      selectedOption: picked,
      isCurrentCorrect: isCorrect,
      roundCorrectCount: isCorrect
        ? this.data.roundCorrectCount + 1
        : this.data.roundCorrectCount,
    });
  },

  onNextWord() {
    if (!this.data.answered) {
      return;
    }

    const nextIdx = this.data.currentIndex + 1;
    const total = this.data.quizItems.length;

    if (nextIdx >= total) {
      const correctCount = this.data.roundCorrectCount;
      const accuracyPct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const nextStats = app.recordLocalQuizSession(total, correctCount);
      this.syncStatsToView(nextStats);
      this.setData({
        roundDone: true,
        roundAccuracyPct: accuracyPct,
      });
      wx.showToast({
        title: `本轮完成！准确率 ${accuracyPct}%`,
        icon: 'success',
      });
      return;
    }

    this.setData({
      currentIndex: nextIdx,
      currentItem: this.data.quizItems[nextIdx],
      answered: false,
      selectedOption: -1,
      isCurrentCorrect: false,
    });
  },

  onStartNextRound() {
    this.loadQuizRound(this.data.roundIndex + 1);
  },

  onEnterStarEnergy() {
    wx.navigateTo({
      url: '/pages/index/index?mode=learning&guest=1',
    });
  },

  onEnterStarlightAtelier() {
    wx.navigateTo({
      url: '/pages/index/index?mode=learning&universe=starlight&guest=1',
    });
  },

  onOpenReport() {
    wx.navigateTo({
      url: '/pages/report/index',
    });
  },

  onOpenServiceInfo() {
    wx.navigateTo({
      url: '/pages/pay/index',
    });
  },

  onShareAppMessage() {
    const { stats } = this.data;
    const title =
      stats.todayWords > 0
        ? `星穹词域助手｜今日已练习 ${stats.todayWords} 词，连续打卡 ${stats.streakDays} 天`
        : '星穹词域助手｜情景词汇记忆与听说训练工具';
    return {
      title,
      path: '/pages/home/index',
    };
  },

  onShareTimeline() {
    return {
      title: '星穹词域助手｜每日 5 词情景记忆与听说训练工具',
      query: 'from=timeline',
    };
  },
});
