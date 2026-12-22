# 星穹词域助手（STARLIGHT LEXICON）微信小程序部署与过审指南（v13 瓷白旗舰合规版）

本目录为按 **2025–2026 微信小程序「工具 · 词典 / 语言记忆」类目高过审率标准** 打造的 **Porcelain Editorial Light UI（温润瓷白编辑风，对标微信读书 × 墨墨 × Apple Health）** 原生 + 混合架构工程，已默认启用 **首版纯免费过审安全态**（`reviewSafeFreeMode: true`、`allowSandboxFallback: false`、`mp_mode=learning`、`__usePrivacyCheck__: true`）。

---

## 一、v13 瓷白旗舰与过审合规核心架构

```text
miniprogram/
├── project.config.json              # 微信开发者工具配置（已内置 4 个调试编译模式）
├── app.json                         # pages[0] 为原生首页 pages/home/index；瓷白导航栏 #F6F7FB + __usePrivacyCheck__: true
├── app.js                           # 全局配置（mp_mode=learning&v=13、新 API getDeviceInfo/getWindowInfo、本地打卡持久化）
├── app.wxss                         # Porcelain Editorial Light UI 温润瓷白样式 + 纯 CSS 几何徽标系统（0 系统 Emoji）
├── sitemap.json                     # 小程序索引规则
├── data/
│   └── quickVocab.js                # 24 词本地原生情景词库（含音标/音节/4选1/原创例句，首帧秒开）
├── components/
│   └── privacy-popup/               # 微信隐私授权弹窗组件（wx.onNeedPrivacyAuthorization + agreePrivacyAuthorization）
└── pages/
    ├── home/                        # 【首屏】瓷白纯白浮雕卡 + 进度环 + 58rpx「5 词原生速练」 + 纯净分割线情景入口
    ├── index/                       # <web-view> 情景互动容器（自动附带 mp_mode=learning & guest=1 & 胶囊坐标）
    ├── report/                      # 原生「今日学习打卡本」（纯白数据排版 + 暖薄荷亲子鼓励引文卡，0 诱导分享）
    └── pay/                         # 合规服务说明页（reviewSafeFreeMode 下纯免费开放；iOS 端严禁外部导流链接）
```

### 已在代码层落地的 8 项微信审核硬要求
1. **打破“纯 WebView 套壳”**：首屏 `pages/home/index` 为完整可用的原生词卡工具（原生进度环、每日打卡、`wx.getStorageSync` 持久化、离线 24 词库「5 词速练」4 选 1 与错题定格校准），无需打开 `<web-view>` 即可闭环使用。
2. **隐私协议与新基础库 API**：`app.json` 开启 `"__usePrivacyCheck__": true`，全 4 页挂载 `<privacy-popup />`（接入 `wx.onNeedPrivacyAuthorization` 与 `open-type="agreePrivacyAuthorization"`）；全量替换弃用的 `wx.getSystemInfoSync()` 为 `wx.getDeviceInfo()` + `wx.getWindowInfo()`。
3. **免登游客先体验**：首页进入 3D 互动场景默认携带 `guest=1&mp_mode=learning`，审核员与用户无需注册登录即可完整体验。
4. **0 写实枪械 / 0 盲盒抽卡**：`mp_mode=learning` 自动切换前端为科幻星能词阵解码与 100% 确定性典藏图鉴铸造（无随机抽卡/爆率/写实枪械）。
5. **首版纯免费、0 沙箱假支付**：`app.js` 默认 `reviewSafeFreeMode: true` 与 `allowSandboxFallback: false`，彻底隐藏所有沙箱支付与假充值入口。
6. **iOS 零外部导流红线**：`pages/pay` 已彻底删除所有“复制外部网页链接 / 去桌面浏览器或 Android 购买”代码，iOS 端仅保留中性提示「当前系统暂不支持此项服务」。
7. **自然分享、0 诱导**：全页分享卡片仅展示学习打卡进度，不含任何“转发解锁/分享领奖励”文案。
8. **非双减学科培训表述**：定位为情景词汇记忆与听说辅助工具，不含学科校外培训/真题押题/K12 考纲培优宣传。

---

## 二、微信开发者工具导入与本地预览

1. 打开 **[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)**，选择 **「导入项目」**，目录指向本仓库下的 `miniprogram/`。
2. 工具栏顶部「编译模式」已预置 4 个入口：
   - `原生首页 · 5词速练`（默认首屏）
   - `3D 星能词境 (免登体验)`
   - `星穹手账 · 英语梦想馆`
   - `今日学习打卡本`
3. 本地调试 `<web-view>` 时，可在右上角 **「详情 → 本地设置」** 临时勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」。

---

## 三、正式提审前必须由开发者/主体完成的 5 项外部配置

1. **企业或个体工商户主体 + 正式 AppID**：
   - 个人主体小程序**无法使用 `<web-view>` 与微信支付**；请在微信公众平台注册企业/个体户主体小程序（微信认证 ¥300/年），并将 `miniprogram/project.config.json` 中的 `"appid": "touristappid"` 替换为正式 AppID。
2. **完成工信部「小程序备案」**：
   - 在微信公众平台提交小程序备案（免费，通常 7–20 个工作日）；未备案无法发布上线。
3. **替换为国内已 ICP 备案的自有 HTTPS 业务域名**：
   - `github.io` 无法在中国大陆完成 ICP 备案，正式环境 `<web-view>` 会被微信拦截白屏。
   - 请将根目录 `npm run build` 产出的 `dist/` 部署到国内已完成 ICP 备案的自有 HTTPS 域名（如腾讯云静态网站托管 / 阿里云 OSS + CDN），在微信公众平台 **「开发管理 → 业务域名」** 上传校验 `.txt` 文件后，修改 `miniprogram/app.js`：
     ```js
     webBaseUrl: 'https://lexicon.yourdomain.com/?platform=wechat_mp&mp_mode=learning&v=12',
     ```
4. **配置《小程序用户隐私保护指引》**：
   - 在微信公众平台 **「设置 → 服务内容声明 → 用户隐私保护指引」** 中如实声明：使用 **剪切板写入（仅用于用户主动点击“复制文字打卡”）**，提交审核通过（约 5 分钟生效），避免调用 `wx.setClipboardData` 触发 `errno: 112`。
5. **选择合规类目**：
   - 优先选择 **「工具 → 词典 / 备忘录 / 信息查询」** 等非学科培训类目；切勿误选「游戏」类目（一旦选定游戏类目不可修改回普通小程序，且强制受未成年人防沉迷时段限制）。

---

## 四、二期正式开通商户支付说明（首版过审后可选）

首版建议保持 `reviewSafeFreeMode: true` 纯免费上线以追求最高过审率（80%+）。上线稳定后，如需在非 iOS 端开通家长自愿增值工具会员：
1. 在微信公众平台绑定同主体微信支付商户号，并部署微信云开发下单云函数（或已备案 HTTPS 统一下单接口）。
2. 在 `miniprogram/app.js` 填入 `cloudFunctionPayName` 或 `payCreateOrderUrl`，并将 `reviewSafeFreeMode` 改为 `false`（**切勿重新开启 `allowSandboxFallback`**）。
3. iOS 端自动展示中性提示「当前系统暂不支持此项服务」，请始终勿在 iOS 端添加任何外部网页支付导流按钮。

---

## 五、独立工具合规声明

星穹词域助手为独立研发的情景词汇记忆与听说辅助工具，与任何教材出版机构无官方授权或从属关系；内置词库、例句与互动内容均为原创编写。
