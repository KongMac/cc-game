const app = getApp();

const MATH_CHALLENGES = [
  { question: '14 × 6 = ?', answer: 84, options: [78, 84, 92] },
  { question: '17 × 4 = ?', answer: 68, options: [64, 68, 72] },
  { question: '13 × 7 = ?', answer: 91, options: [87, 91, 96] },
  { question: '16 × 5 = ?', answer: 80, options: [75, 80, 85] },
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

Page({
  data: {
    reviewSafeFreeMode: true,
    order: {
      orderId: '',
      planId: 'tool_pass',
      planName: '家长督学工具服务',
      amountYuan: '0.00',
      amountFen: 0,
      accountId: 'default',
      description: '核心情景词汇记忆与日常练习永久免费。',
      returnTab: 'parent',
    },
    isIOS: false,
    isLiveMerchantReady: false,
    mathChallenge: MATH_CHALLENGES[0],
    selectedMathAnswer: null,
    parentVerified: false,
    consentChecked: false,
    canSubmit: false,
    submitting: false,
    payState: 'ready',
    transactionId: '',
    statusNotice: '',
  },

  onLoad(options) {
    const info = app.getPlatformInfo();
    const isIOS = Boolean(info && info.isIOS);
    const reviewSafeFreeMode = Boolean(app.globalData.reviewSafeFreeMode);

    const amountNum = Number(safeDecode(options && options.amountYuan, '0.00'));
    const safeAmountYuan =
      Number.isFinite(amountNum) && amountNum >= 0 ? amountNum.toFixed(2) : '0.00';
    const parsedFen = Number(safeDecode(options && options.amountFen, ''));
    const safeAmountFen =
      Number.isFinite(parsedFen) && parsedFen >= 0
        ? Math.round(parsedFen)
        : Math.round(Number(safeAmountYuan) * 100);

    const hasCloudPay = Boolean(app.globalData.cloudFunctionPayName);
    const hasHttpPay = Boolean(app.globalData.payCreateOrderUrl);
    const isLiveMerchantReady = !reviewSafeFreeMode && !isIOS && (hasCloudPay || hasHttpPay);

    const challenge = MATH_CHALLENGES[Math.floor(Math.random() * MATH_CHALLENGES.length)];

    this.setData({
      reviewSafeFreeMode,
      order: {
        orderId: safeDecode(options && options.orderId, `SL-${Date.now()}`),
        planId: safeDecode(options && options.planId, 'tool_pass'),
        planName: safeDecode(options && options.planName, '家长督学工具服务'),
        amountYuan: safeAmountYuan,
        amountFen: safeAmountFen,
        accountId: safeDecode(options && options.accountId, 'default'),
        description: safeDecode(
          options && options.description,
          '家长自愿可选辅助工具，核心学习与练习功能永久免费。',
        ),
        returnTab: safeDecode(options && options.returnTab, 'parent'),
      },
      isIOS,
      isLiveMerchantReady,
      mathChallenge: challenge,
    });
  },

  onPickMathAnswer(event) {
    const picked = Number(event.currentTarget.dataset.val);
    const ok = picked === this.data.mathChallenge.answer;
    this.setData({
      selectedMathAnswer: picked,
      parentVerified: ok,
      canSubmit: ok && this.data.consentChecked,
      statusNotice: ok ? '' : '请由成年监护人完成上方口算验证后继续。',
    });
  },

  onToggleConsent() {
    const next = !this.data.consentChecked;
    this.setData({
      consentChecked: next,
      canSubmit: next && this.data.parentVerified,
    });
  },

  onSubmitPayment() {
    if (this.data.reviewSafeFreeMode || this.data.isIOS || !this.data.isLiveMerchantReady) {
      wx.showToast({
        title: '当前系统暂不支持此项服务',
        icon: 'none',
      });
      return;
    }

    if (!this.data.canSubmit || this.data.submitting) {
      this.setData({
        statusNotice: '请先完成家长口算验证并勾选自愿确认。',
      });
      return;
    }

    this.setData({
      submitting: true,
      statusNotice: '',
    });

    this.runWeChatLivePayment();
  },

  /**
   * 正式微信支付流程（仅在 reviewSafeFreeMode === false、非 iOS 且已绑定真实商户下单服务时调用）
   */
  runWeChatLivePayment() {
    const { order } = this.data;

    const invokeWxPay = (payParams) => {
      if (
        !payParams ||
        !payParams.timeStamp ||
        !payParams.nonceStr ||
        !payParams.package ||
        !payParams.paySign
      ) {
        this.setData({
          submitting: false,
          statusNotice: '下单返回参数不完整，请稍后重试。',
        });
        return;
      }

      wx.requestPayment({
        timeStamp: String(payParams.timeStamp),
        nonceStr: String(payParams.nonceStr),
        package: String(payParams.package),
        signType: payParams.signType || 'RSA',
        paySign: String(payParams.paySign),
        success: () => {
          const txId = payParams.transactionId || `WX-${order.orderId}`;
          this.completePayment(txId);
        },
        fail: (err) => {
          const canceled = err && /cancel/i.test(err.errMsg || '');
          this.setData({
            submitting: false,
            statusNotice: canceled ? '已取消本次支付，未产生扣款。' : '支付未完成，请稍后重试。',
          });
        },
      });
    };

    if (app.globalData.cloudFunctionPayName && wx.cloud && wx.cloud.callFunction) {
      wx.cloud.callFunction({
        name: app.globalData.cloudFunctionPayName,
        data: {
          orderId: order.orderId,
          planId: order.planId,
          planName: order.planName,
          amountFen: order.amountFen,
          accountId: order.accountId,
        },
        success: (res) => {
          invokeWxPay(res && res.result ? res.result.payment || res.result : null);
        },
        fail: (err) => {
          console.error('[StarlightMP Pay] cloudFunction failed:', err);
          this.setData({
            submitting: false,
            statusNotice: '下单服务连接失败，请稍后重试。',
          });
        },
      });
      return;
    }

    wx.request({
      url: app.globalData.payCreateOrderUrl,
      method: 'POST',
      data: {
        orderId: order.orderId,
        planId: order.planId,
        planName: order.planName,
        amountFen: order.amountFen,
        accountId: order.accountId,
      },
      success: (res) => {
        const body = res && res.data ? res.data : null;
        invokeWxPay(body && body.payment ? body.payment : body);
      },
      fail: (err) => {
        console.error('[StarlightMP Pay] unified-order request failed:', err);
        this.setData({
          submitting: false,
          statusNotice: '下单接口请求失败，请检查网络或服务配置。',
        });
      },
    });
  },

  completePayment(transactionId) {
    const { order } = this.data;
    const timestamp = Date.now();

    app.globalData.pendingPayResult = {
      status: 'success',
      orderId: order.orderId,
      planId: order.planId,
      mode: 'live',
      transactionId,
      returnTab: order.returnTab || 'parent',
      timestamp,
    };

    if (wx.vibrateShort) {
      wx.vibrateShort({ type: 'medium' });
    }

    this.setData({
      submitting: false,
      payState: 'success',
      transactionId,
      statusNotice: '',
    });

    wx.showToast({
      title: '支付成功',
      icon: 'success',
    });
  },

  onCancelPay() {
    const { order } = this.data;
    if (!this.data.reviewSafeFreeMode && this.data.isLiveMerchantReady) {
      app.globalData.pendingPayResult = {
        status: 'cancel',
        orderId: order.orderId,
        planId: order.planId,
        mode: 'live',
        returnTab: order.returnTab || 'parent',
        timestamp: Date.now(),
      };
    }
    this.onReturnHome();
  },

  onReturnHome() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/home/index' });
    }
  },
});
