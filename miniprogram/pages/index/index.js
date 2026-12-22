const app = getApp();

Page({
  data: {
    webUrl: '',
    loadError: false,
    errorDetail: '',
    isLoaded: false,
  },

  onLoad(options) {
    if (wx.showShareMenu) {
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    }

    const extraParams = {
      mp_mode: 'learning',
    };
    if (options && options.mode) {
      extraParams.mp_mode = options.mode === 'learning' ? 'learning' : options.mode;
    }
    if (options && options.universe) {
      extraParams.universe = options.universe;
    }
    if (options && options.guest) {
      extraParams.guest = options.guest;
    }
    if (options && options.fromShare) {
      extraParams.fromShare = options.fromShare;
    }
    if (options && options.tab) {
      extraParams.tab = options.tab;
    }

    this._launchParams = extraParams;

    this.setData({
      webUrl: app.buildWebViewUrl(extraParams),
      loadError: false,
      errorDetail: '',
    });
  },

  onShow() {
    if (app.globalData.reviewSafeFreeMode) {
      return;
    }
    // 消费正式商户支付页回传的结果，并附带回调参数刷新 WebView
    const payResult = app.globalData.pendingPayResult;
    if (payResult && payResult.orderId) {
      app.globalData.pendingPayResult = null;
      const nextUrl = app.buildWebViewUrl(
        Object.assign({}, this._launchParams || {}, {
          payStatus: payResult.status || 'success',
          payOrderId: payResult.orderId,
          payPlanId: payResult.planId || '',
          payMode: payResult.mode || 'live',
          payTxId: payResult.transactionId || '',
          payTs: String(payResult.timestamp || Date.now()),
          tab: payResult.returnTab || 'parent',
        }),
      );
      this.setData({
        webUrl: nextUrl,
        loadError: false,
      });
    }
  },

  /**
   * 接收来自 Web 端 `wx.miniProgram.postMessage` 的结构化消息队列
   */
  onWebMessage(event) {
    const messages = (event && event.detail && event.detail.data) || [];
    if (!Array.isArray(messages) || messages.length === 0) {
      return;
    }

    messages.forEach((msg) => {
      if (!msg || typeof msg !== 'object') {
        return;
      }

      if (msg.type === 'sync_summary') {
        const current = app.globalData.latestSummary || {};
        app.globalData.latestSummary = Object.assign({}, current, {
          studentName: msg.studentName || current.studentName,
          gradeLabel: msg.gradeLabel || current.gradeLabel,
          streakDays:
            typeof msg.streakDays === 'number' ? msg.streakDays : current.streakDays,
          todayMasteredWords:
            typeof msg.todayMasteredWords === 'number'
              ? msg.todayMasteredWords
              : current.todayMasteredWords,
          completedDimensionsCount:
            typeof msg.completedDimensionsCount === 'number'
              ? msg.completedDimensionsCount
              : current.completedDimensionsCount,
          estimatedScore:
            typeof msg.estimatedScore === 'number'
              ? msg.estimatedScore
              : current.estimatedScore,
          shareTitle: msg.shareTitle || current.shareTitle,
        });
      } else if (msg.type === 'share_report' && msg.report) {
        app.globalData.latestReport = msg.report;
        const report = msg.report;
        const completed =
          typeof report.completedDimensionsCount === 'number'
            ? report.completedDimensionsCount
            : 0;
        const dynamicTitle =
          msg.title ||
          `星穹词域助手｜今日学习打卡 ${report.todayMasteredWords || 0} 词，连续 ${report.streakDays || 1} 天`;

        app.globalData.latestSummary = Object.assign({}, app.globalData.latestSummary, {
          studentName: report.studentName || app.globalData.latestSummary.studentName,
          gradeLabel: report.gradeLabel || app.globalData.latestSummary.gradeLabel,
          streakDays: report.streakDays || 0,
          todayMasteredWords: report.todayMasteredWords || 0,
          completedDimensionsCount: completed,
          estimatedScore: report.estimatedScore || 0,
          shareTitle: dynamicTitle,
        });
      } else if (msg.type === 'haptic') {
        if (wx.vibrateShort) {
          wx.vibrateShort({ type: msg.style || 'light' });
        }
      }
    });
  },

  onWebLoad() {
    this.setData({
      isLoaded: true,
      loadError: false,
      errorDetail: '',
    });
  },

  onWebError(event) {
    const detail =
      (event && event.detail && (event.detail.errMsg || JSON.stringify(event.detail))) ||
      '互动页面加载失败，请检查网络连接';
    console.warn('[StarlightMP] web-view error:', detail);
    this.setData({
      loadError: true,
      errorDetail: detail,
    });
  },

  onRetryLoad() {
    this.setData({
      loadError: false,
      errorDetail: '',
      webUrl: app.buildWebViewUrl(
        Object.assign({}, this._launchParams || {}, { retryTs: String(Date.now()) }),
      ),
    });
  },

  onBackHome() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/home/index' });
    }
  },

  onOpenReportPreview() {
    wx.navigateTo({
      url: '/pages/report/index',
    });
  },

  buildDynamicShareTitle() {
    const summary = app.globalData.latestSummary || {};
    if (summary.todayMasteredWords > 0 || summary.streakDays > 0) {
      return `星穹词域助手｜连续打卡 ${summary.streakDays || 1} 天，今日练习 ${summary.todayMasteredWords || 0} 词`;
    }
    return '星穹词域助手｜情景词汇记忆与听说训练工具';
  },

  onShareAppMessage() {
    return {
      title: this.buildDynamicShareTitle(),
      path: '/pages/home/index',
    };
  },

  onShareTimeline() {
    return {
      title: this.buildDynamicShareTitle(),
      query: 'from=timeline',
    };
  },
});
