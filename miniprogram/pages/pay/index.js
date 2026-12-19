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
    order: {
      orderId: 'DL-PARENT-001',
      planId: 'semester_pass',
      planName: '全学期提分季卡',
      amountYuan: '49.90',
      amountFen: 4990,
      accountId: 'default',
      description: '包含 AI 错题诊断周报、31 省市真题精讲包与护眼学习周报（可选增值）',
      mode: 'sandbox',
      returnTab: 'parent',
    },
    platform: 'unknown',
    platformLabel: '微信小程序',
    isIOS: false,
    isLiveMerchantReady: false,
    mathChallenge: MATH_CHALLENGES[0],
    selectedMathAnswer: null,
    parentVerified: false,
    consentChecked: false,
    canSubmit: false,
    submitting: false,
    payState: 'ready', // ready | success
    lastPayMode: 'sandbox',
    transactionId: '',
    statusNotice: '',
  },

  onLoad(options) {
    // 严格执行微信 iOS 虚拟支付合规检测
    let platform = 'unknown';
    try {
      const sysInfo = wx.getSystemInfoSync();
      platform = (sysInfo.platform || 'unknown').toLowerCase();
    } catch (err) {
      console.warn('[ApexLexicon Pay] getSystemInfoSync failed:', err);
    }

    const isIOS = platform === 'ios';
    const platformLabel = isIOS
      ? 'iOS 微信小程序'
      : platform === 'android'
        ? 'Android 微信小程序'
        : platform === 'devtools'
          ? '微信开发者工具'
          : `微信小程序 (${platform})`;

    const amountNum = Number(safeDecode(options.amountYuan, '49.90'));
    const safeAmountYuan = Number.isFinite(amountNum) && amountNum >= 0 ? amountNum.toFixed(2) : '49.90';
    const parsedFen = Number(safeDecode(options.amountFen, ''));
    const safeAmountFen =
      Number.isFinite(parsedFen) && parsedFen >= 0
        ? Math.round(parsedFen)
        : Math.round(Number(safeAmountYuan) * 100);

    const hasCloudPay = Boolean(app.globalData.cloudFunctionPayName);
    const hasHttpPay = Boolean(app.globalData.payCreateOrderUrl);
    const requestedMode = safeDecode(options.mode, 'sandbox');
    const isLiveMerchantReady = (hasCloudPay || hasHttpPay) && requestedMode !== 'sandbox';

    const challenge = MATH_CHALLENGES[Math.floor(Math.random() * MATH_CHALLENGES.length)];

    this.setData({
      order: {
        orderId: safeDecode(options.orderId, `DL-${Date.now()}`),
        planId: safeDecode(options.planId, 'semester_pass'),
        planName: safeDecode(options.planName, '全学期提分季卡'),
        amountYuan: safeAmountYuan,
        amountFen: safeAmountFen,
        accountId: safeDecode(options.accountId, 'default'),
        description: safeDecode(
          options.description,
          '家长自愿可选督学工具，核心全学段学习与战斗永久免费。',
        ),
        mode: requestedMode,
        returnTab: safeDecode(options.returnTab, 'parent'),
      },
      platform,
      platformLabel,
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
      statusNotice: ok ? '' : '请由家长完成上方口算验证后继续。',
    });
  },

  onToggleConsent() {
    const next = !this.data.consentChecked;
    this.setData({
      consentChecked: next,
      canSubmit: next && this.data.parentVerified,
    });
  },

  /**
   * 标准支付调度入口：
   * 1. 若检测到 iOS，直接阻断并返回合规提示
   * 2. 若已配置云函数或后端统一下单地址，拉起真实 wx.requestPayment
   * 3. 否则执行安全的沙箱体验支付（0 扣款），完整演示支付回执闭环
   */
  onSubmitPayment() {
    if (this.data.isIOS) {
      wx.showToast({
        title: 'iOS 端暂不支持虚拟商品支付',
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

    if (this.data.isLiveMerchantReady) {
      this.runWeChatLivePayment();
    } else if (app.globalData.allowSandboxFallback) {
      this.runSandboxPayment();
    } else {
      this.setData({
        submitting: false,
        statusNotice: '尚未配置微信支付商户号与统一下单服务，请先在 app.js 中配置后再试。',
      });
    }
  },

  /**
   * 正式微信支付流程（对接云开发下单云函数或自建 HTTPS 后端）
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
          statusNotice: '后端统一下单返回参数不完整，请检查微信支付签名配置。',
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
          this.completePayment('live', txId);
        },
        fail: (err) => {
          const canceled = err && /cancel/i.test(err.errMsg || '');
          this.setData({
            submitting: false,
            statusNotice: canceled ? '已取消本次微信支付，未产生扣款。' : '微信支付未完成，请稍后重试。',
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
          console.error('[ApexLexicon Pay] cloudFunction failed:', err);
          this.setData({
            submitting: false,
            statusNotice: '云开发下单失败，请检查云函数配置或网络连接。',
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
        console.error('[ApexLexicon Pay] unified-order request failed:', err);
        this.setData({
          submitting: false,
          statusNotice: '连接统一下单接口失败，请确认 HTTPS 合法域名配置。',
        });
      },
    });
  },

  /**
   * 沙箱体验支付（0 扣款，便于在接入真实商户号前完整验收家长端权益流）
   */
  runSandboxPayment() {
    wx.showLoading({
      title: '沙箱确认中...',
      mask: true,
    });

    setTimeout(() => {
      wx.hideLoading();
      const txId = `SBX-${Date.now().toString(36).toUpperCase()}`;
      this.completePayment('sandbox', txId);
    }, 550);
  },

  completePayment(mode, transactionId) {
    const { order } = this.data;
    const timestamp = Date.now();

    app.globalData.pendingPayResult = {
      status: 'success',
      orderId: order.orderId,
      planId: order.planId,
      mode,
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
      lastPayMode: mode,
      transactionId,
      statusNotice: '',
    });

    wx.showToast({
      title: mode === 'live' ? '支付成功' : '沙箱体验开通成功',
      icon: 'success',
    });
  },

  onCopyParentWebUrl() {
    const cleanUrl = app.globalData.webBaseUrl.split('?')[0];
    wx.setClipboardData({
      data: cleanUrl,
      success: () => {
        wx.showToast({
          title: '链接已复制，可在电脑浏览器打开',
          icon: 'none',
        });
      },
    });
  },

  onCancelPay() {
    const { order } = this.data;
    app.globalData.pendingPayResult = {
      status: 'cancel',
      orderId: order.orderId,
      planId: order.planId,
      mode: this.data.isLiveMerchantReady ? 'live' : 'sandbox',
      returnTab: order.returnTab || 'parent',
      timestamp: Date.now(),
    };
    this.onReturnGame();
  },

  onReturnGame() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/index/index' });
    }
  },
});
