// 苍穹行动 · 战术词域 × 星穹手账 (APEX LEXICON) — 微信小程序全局入口
App({
  globalData: {
    // Web 端 3D 游戏主地址（上线前请将其域名加入微信公众平台「业务域名」白名单）
    webBaseUrl: 'https://kongmac.github.io/cc-game/?platform=wechat_mp&v=7',

    // 【可选】微信云开发下单云函数名称（留空则自动进入沙箱体验支付）
    cloudFunctionPayName: '',

    // 【可选】自建 HTTPS 后端微信统一下单接口地址（留空则自动进入沙箱体验支付）
    // 返回格式示例: { timeStamp, nonceStr, package, signType, paySign, transactionId }
    payCreateOrderUrl: '',

    // 未绑定商户密钥前，允许在非 iOS 端运行安全的沙箱体验支付（0 扣款）
    allowSandboxFallback: true,

    // 由 WebView 同步过来的最新学习进度摘要，用于动态生成微信转发标题
    latestSummary: {
      studentName: '特战学员',
      gradeLabel: 'K1–K12 全学段',
      streakDays: 0,
      todayMasteredWords: 0,
      completedDimensionsCount: 0,
      estimatedScore: 0,
      shareTitle: '苍穹行动·战术词域｜3D趣味闯关学英语，全学段免费畅学',
    },

    // 由 WebView 推送过来的最近一次 6 维战报数据
    latestReport: null,

    // 家长支付页返回给 WebView 的确认回执（在 pages/index/index onShow 时消费）
    pendingPayResult: null,
  },

  onLaunch() {
    this.platformInfo = this.getPlatformInfo();
  },

  /**
   * 兼容读取设备平台与安全区信息（包含 iOS 合规判断）
   */
  getPlatformInfo(forceRefresh) {
    if (this.platformInfo && !forceRefresh) {
      return this.platformInfo;
    }

    let platform = 'unknown';
    let statusBarHeight = 20;
    let safeAreaBottom = 0;
    let capsuleTop = 24;
    let capsuleRight = 100;
    let capsuleHeight = 32;

    try {
      const sysInfo = wx.getSystemInfoSync();
      platform = (sysInfo.platform || 'unknown').toLowerCase();
      statusBarHeight = sysInfo.statusBarHeight || 20;
      if (sysInfo.safeArea && sysInfo.screenHeight) {
        safeAreaBottom = Math.max(0, sysInfo.screenHeight - sysInfo.safeArea.bottom);
      }
      if (wx.getMenuButtonBoundingClientRect && sysInfo.windowWidth) {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.width > 0) {
          capsuleTop = Math.round(rect.top || statusBarHeight + 4);
          capsuleHeight = Math.round(rect.height || 32);
          capsuleRight = Math.max(
            92,
            Math.round(sysInfo.windowWidth - rect.left + 8),
          );
        }
      }
    } catch (err) {
      console.warn('[ApexLexicon MP] getSystemInfoSync failed:', err);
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
   * 构造传递给 <web-view> 的完整 URL，自动附加平台、系统与安全区/胶囊坐标参数
   */
  buildWebViewUrl(extraParams) {
    const base = this.globalData.webBaseUrl;
    const info = this.getPlatformInfo();
    const params = Object.assign(
      {
        platform: 'wechat_mp',
        os: info.isIOS ? 'ios' : info.platform === 'android' ? 'android' : 'other',
        safeTop: String(info.statusBarHeight || 0),
        capsuleTop: String(info.capsuleTop || 24),
        capsuleRight: String(info.capsuleRight || 100),
        capsuleHeight: String(info.capsuleHeight || 32),
      },
      extraParams || {},
    );

    const [urlWithoutHash, hashPart] = base.split('#');
    const [pathPart, existingQuery] = urlWithoutHash.split('?');
    const queryMap = {};

    if (existingQuery) {
      existingQuery.split('&').forEach((pair) => {
        if (!pair) return;
        const eqIdx = pair.indexOf('=');
        if (eqIdx === -1) {
          queryMap[decodeURIComponent(pair)] = '';
        } else {
          const k = decodeURIComponent(pair.slice(0, eqIdx));
          const v = decodeURIComponent(pair.slice(eqIdx + 1));
          queryMap[k] = v;
        }
      });
    }

    Object.keys(params).forEach((key) => {
      const val = params[key];
      if (val !== undefined && val !== null && val !== '') {
        queryMap[key] = String(val);
      }
    });

    const queryString = Object.keys(queryMap)
      .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(queryMap[k])}`)
      .join('&');

    return `${pathPart}${queryString ? `?${queryString}` : ''}${hashPart ? `#${hashPart}` : ''}`;
  },
});
