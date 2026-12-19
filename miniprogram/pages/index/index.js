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

    const extraParams = {};
    if (options && options.fromShare) {
      extraParams.fromShare = options.fromShare;
    }
    if (options && options.tab) {
      extraParams.tab = options.tab;
    }

    this.setData({
      webUrl: app.buildWebViewUrl(extraParams),
      loadError: false,
      errorDetail: '',
    });
  },

  onShow() {
    // 消费家长支付页回传的结果，并附带回调参数刷新 WebView
    const payResult = app.globalData.pendingPayResult;
    if (payResult && payResult.orderId) {
      app.globalData.pendingPayResult = null;
      const nextUrl = app.buildWebViewUrl({
        payStatus: payResult.status || 'success',
        payOrderId: payResult.orderId,
        payPlanId: payResult.planId || '',
        payMode: payResult.mode || 'sandbox',
        payTxId: payResult.transactionId || '',
        payTs: String(payResult.timestamp || Date.now()),
        tab: payResult.returnTab || 'parent',
      });
      this.setData({
        webUrl: nextUrl,
        loadError: false,
      });
    }
  },

  /**
   * 接收来自 Web 端 `wx.miniProgram.postMessage` 的结构化消息队列
   * 注意：微信会在分享、后退、组件销毁等时机批量回调 data 数组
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
        const nextSummary = Object.assign({}, current, {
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
        app.globalData.latestSummary = nextSummary;
      } else if (msg.type === 'share_report' && msg.report) {
        app.globalData.latestReport = msg.report;
        const report = msg.report;
        const completed =
          typeof report.completedDimensionsCount === 'number'
            ? report.completedDimensionsCount
            : 0;
        const dynamicTitle =
          msg.title ||
          `🎯 ${report.studentName || '特战学员'}今日战报：打卡${report.streakDays || 1}天，攻克${report.todayMasteredWords || 0}词（6维达标${completed}/6）`;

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
      'WebView 加载失败，请检查网络连接或业务域名配置';
    console.warn('[ApexLexicon MP] web-view error:', detail);
    this.setData({
      loadError: true,
      errorDetail: detail,
    });
  },

  onRetryLoad() {
    this.setData({
      loadError: false,
      errorDetail: '',
      webUrl: app.buildWebViewUrl({ retryTs: String(Date.now()) }),
    });
  },

  onOpenReportPreview() {
    wx.navigateTo({
      url: '/pages/report/index',
    });
  },

  onOpenPayPreview() {
    wx.navigateTo({
      url:
        '/pages/pay/index?orderId=AL-SANDBOX-PREVIEW&planId=semester_pass&planName=' +
        encodeURIComponent('全学期提分季卡') +
        '&amountYuan=49.90&mode=sandbox',
    });
  },

  buildDynamicShareTitle() {
    const summary = app.globalData.latestSummary || {};
    if (summary.todayMasteredWords > 0 || summary.streakDays > 0) {
      const namePrefix = summary.studentName ? `${summary.studentName}` : '特战学员';
      const dimPart =
        summary.completedDimensionsCount > 0
          ? `，6维达标${summary.completedDimensionsCount}/6`
          : '';
      return `🎯 ${namePrefix}词境突围战报：连续打卡${summary.streakDays || 1}天，今日攻克${summary.todayMasteredWords || 0}词${dimPart}`;
    }
    return (
      summary.shareTitle ||
      '苍穹行动·战术词域｜3D趣味闯关学英语，K1–K12全学段免费畅学'
    );
  },

  onShareAppMessage() {
    return {
      title: this.buildDynamicShareTitle(),
      path: '/pages/index/index?fromShare=1',
    };
  },

  onShareTimeline() {
    return {
      title: this.buildDynamicShareTitle(),
      query: 'fromTimeline=1',
    };
  },
});
