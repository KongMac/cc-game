const privacyResolvers = new Set();
let privacyListenerBound = false;
let activeHandler = null;

function ensureGlobalPrivacyListener() {
  if (privacyListenerBound) return;
  if (typeof wx !== 'undefined' && typeof wx.onNeedPrivacyAuthorization === 'function') {
    privacyListenerBound = true;
    wx.onNeedPrivacyAuthorization((resolve) => {
      privacyResolvers.add(resolve);
      if (activeHandler) {
        activeHandler();
      }
    });
  }
}

Component({
  data: {
    visible: false,
    privacyContractName: '《星穹词域助手用户隐私保护指引》',
  },

  lifetimes: {
    attached() {
      ensureGlobalPrivacyListener();
      this._openModal = () => {
        this.setData({ visible: true });
      };
      activeHandler = this._openModal;

      if (typeof wx !== 'undefined' && typeof wx.getPrivacySetting === 'function') {
        wx.getPrivacySetting({
          success: (res) => {
            if (res && res.privacyContractName) {
              this.setData({ privacyContractName: res.privacyContractName });
            }
          },
          fail: () => {},
        });
      }

      if (privacyResolvers.size > 0) {
        this.setData({ visible: true });
      }
    },

    detached() {
      if (activeHandler === this._openModal) {
        activeHandler = null;
      }
    },
  },

  pageLifetimes: {
    show() {
      activeHandler = this._openModal;
      if (privacyResolvers.size > 0) {
        this.setData({ visible: true });
      }
    },
  },

  methods: {
    noop() {},

    onOpenPrivacyContract() {
      if (typeof wx !== 'undefined' && typeof wx.openPrivacyContract === 'function') {
        wx.openPrivacyContract({
          fail: () => {
            wx.showToast({
              title: '请在小程序设置中查看隐私指引',
              icon: 'none',
            });
          },
        });
      }
    },

    onAgree() {
      this.setData({ visible: false });
      privacyResolvers.forEach((resolve) => {
        try {
          resolve({ buttonId: 'agree-privacy-btn', event: 'agree' });
        } catch {
          // Ignore already-settled resolvers
        }
      });
      privacyResolvers.clear();
      this.triggerEvent('agree');
    },

    onDisagree() {
      this.setData({ visible: false });
      privacyResolvers.forEach((resolve) => {
        try {
          resolve({ event: 'disagree' });
        } catch {
          // Ignore already-settled resolvers
        }
      });
      privacyResolvers.clear();
      wx.showToast({
        title: '您可继续使用无需授权的基础功能',
        icon: 'none',
      });
      this.triggerEvent('disagree');
    },
  },
});
