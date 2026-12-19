# 苍穹行动 · 战术词域 × 星穹手账（APEX LEXICON）微信小程序部署与跨端指南

本目录为**可直接导入微信开发者工具（WeChat DevTools）**的原生微信小程序工程，与前端桥接层 [`src/platform/platformBridge.ts`](../src/platform/platformBridge.ts) 配合，实现：

- **双宇宙 3D 英语学习 WebView 托管**：流畅运行全学段 K1–K12《苍穹行动 · 战术词域》与《星穹手账 · 梦想咖啡与时尚学院》双宇宙体验；
- **微信原生「每日 6 维全科战报」卡片**：一键 `open-type="share"` 转发到家庭微信群与朋友圈；
- **家长专属合规收银台**：未成年人保护横幅 + 家长口算二次确认 + **iOS 虚拟支付自动合规检测** + 未绑定商户号前的**沙箱体验支付（0 扣款）** + 标准 `wx.requestPayment` 生产通道；
- **未来原生 App 零重构升级**：同一套前端代码与 `platformBridge.ts` 后续可直接通过 Capacitor 封装为 iOS / Android 原生 App。

> **独立教辅合规声明**：本应用为独立研发的英语同步学习辅助工具，与人民教育出版社、外语教学与研究出版社、译林出版社等教材出版机构无官方授权或从属关系；全部例句、情景对话与专项训练题均为贴合新课标与各省市考情风向的原创及改编内容。

---

## 一、工程目录结构

```text
miniprogram/
├── project.config.json        # 微信开发者工具配置（含 3 个内置调试编译条件）
├── app.json                   # 全局路由与深色战术导航栏 (#0b111b)
├── app.js                     # 全局配置（webBaseUrl、支付云函数/后端地址、平台检测）
├── app.wxss                   # 战术暗黑设计系统（与 Web 游戏视觉一致）
├── sitemap.json               # 小程序索引规则
├── pages/
│   ├── index/                 # <web-view> 游戏主容器、JS-SDK 消息接收与动态进度分享
│   ├── pay/                   # 家长专属收银台（iOS 合规拦截 + 家长验证 + 沙箱/微信支付）
│   └── report/                # 每日 6 维全科战报原生分享卡（词汇/语法/听力/完形/阅读/写作）
└── README.md                  # 本部署文档
```

---

## 二、1 分钟导入微信开发者工具并预览

1. 下载并打开 **[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)**。
2. 选择 **「导入项目」**：
   - **目录**：选择本仓库下的 `miniprogram/` 目录；
   - **AppID**：初次体验可保持默认的 `touristappid`（测试号），正式发布时填入微信公众平台申请的正式小程序 AppID（也可直接修改 `miniprogram/project.config.json` 中的 `"appid"` 字段）。
3. **本地预览设置**：
   - 在右上角 **「详情 → 本地设置」** 中，临时勾选 **「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」**，即可立即在模拟器中加载远程或本地 WebView 游戏。
4. **一键切换内置调试模式**（工具栏顶部「编译模式」下拉菜单已预置）：
   - `游戏主入口 (WebView)`：`pages/index/index`
   - `家长专属收银台 (沙箱预览)`：`pages/pay/index`
   - `每日6维全科战报卡`：`pages/report/index`

> 如需在微信开发者工具中直连本地 Vite 开发服务器，可在 `miniprogram/app.js` 中临时将 `globalData.webBaseUrl` 改为 `http://127.0.0.1:5173/?platform=wechat_mp`（仅限本地调试）。

---

## 三、正式上线配置（AppID + 业务域名）

### 1. 绑定正式 AppID
在微信公众平台（`mp.weixin.qq.com`）注册**企业或个体工商户主体**的小程序（个人主体小程序暂不支持 `<web-view>` 与微信支付），拿到正式 `AppID` 后替换 `miniprogram/project.config.json` 中的 `"appid"`。

### 2. 配置 `<web-view>` 业务域名
微信小程序要求 `<web-view>` 加载的域名必须满足：
- 已完成 **ICP 备案** 且启用 **HTTPS（TLS 1.2+）**；
- 在微信公众平台 **「开发管理 → 开发设置 → 业务域名」** 中添加自有域名（例如 `https://lexicon.yourdomain.com`），并将微信提供的校验文件（`*.txt`）上传至该域名根目录（可放在仓库 `public/` 目录随站点一同部署）；
- 将 `miniprogram/app.js` 中的 `globalData.webBaseUrl` 更新为自有备案域名：
  ```js
  webBaseUrl: 'https://lexicon.yourdomain.com/?platform=wechat_mp&v=7',
  ```

> 注意：`github.io` 域名无法进行国内 ICP 备案，适合开发阶段与浏览器直接访问；小程序提审正式发布前，请将 `dist/` 部署到已备案的自有 HTTPS 域名（如阿里云 OSS/ESA、腾讯云静态网站托管或 Cloudflare/国内 CDN）。

---

## 四、接入真实微信支付（商户号 / 云开发下单）

默认情况下，`app.js` 中的 `cloudFunctionPayName` 与 `payCreateOrderUrl` 均为空，非 iOS 端会自动进入**沙箱体验支付模式（0 扣款）**，完整跑通「家长确认 → 生成回执 → 返回 WebView 解锁权益」闭环，便于验收测试。

正式接入微信支付有两种推荐方式（二选一）：

### 方式 A：微信云开发（推荐，免自建服务器）
1. 在微信开发者工具开通 **微信云开发** 并绑定微信支付商户号。
2. 新建云函数 `createParentOrder`，调用 `cloud.cloudPay.unifiedOrder(...)` 创建预支付单，返回 `payment` 对象（含 `timeStamp`、`nonceStr`、`package`、`signType`、`paySign`）。
3. 在 `miniprogram/app.js` 的 `onLaunch()` 中初始化 `wx.cloud.init({ env: '你的云环境ID' })`，并将：
   ```js
   cloudFunctionPayName: 'createParentOrder',
   ```

### 方式 B：自建 HTTPS 后端统一下单接口
1. 后端实现 `POST /api/wechat/pay/unified-order`，接收 `{ orderId, planId, planName, amountFen, accountId }`，调用微信支付 V3 JSAPI 下单接口并返回：
   ```json
   {
     "timeStamp": "1734624000",
     "nonceStr": "5K8264ILTKCH16CQ2502SI8ZNMTM67VS",
     "package": "prepay_id=wx201410272009395522657a690389285100",
     "signType": "RSA",
     "paySign": "签名字符串",
     "transactionId": "WX-20261219-0001"
   }
   ```
2. 在微信公众平台配置该接口域名为 **request 合法域名**，并在 `miniprogram/app.js` 中填入：
   ```js
   payCreateOrderUrl: 'https://api.yourdomain.com/api/wechat/pay/unified-order',
   ```
3. 前端调用 `navigateToMiniProgramPay({ ...order, mode: 'live' })` 即可自动切换为真实 `wx.requestPayment` 收银台。

---

## 五、未成年人保护与 iOS 端合规说明

1. **核心永久免费承诺**：K1–K12 全学段教材、31 省市真题、双宇宙 5 大模式与全部装备/高定学习解锁永久免费，绝不向未成年人弹窗催付。
2. **家长专属防误触**：进入支付页需经过家长 PIN 解锁 + 家长口算监护验证 + 主动勾选自愿协议。
3. **iOS 端虚拟支付自动合规**：
   - `pages/pay/index.js` 通过 `wx.getSystemInfoSync().platform === 'ios'` 自动识别 iOS 设备；
   - iOS 微信小程序端严格隐藏并禁用虚拟商品直接支付入口，展示清晰合规指引与「返回继续免费学习」按钮，完全符合苹果 App Store 与微信平台运营审核规范。

---

## 六、后续打包 iOS / Android 原生 App 路线图（Capacitor）

前端已通过 [`src/platform/platformBridge.ts`](../src/platform/platformBridge.ts) 做好跨端解耦（自动识别 `'wechat_mp' | 'native_app' | 'web'`），后续推出独立 App **无需重写任何游戏和 UI 代码**：

1. **初始化 Capacitor 容器**（在项目根目录执行）：
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/haptics @capacitor/share
   npx cap init "苍穹行动 · 战术词域" "com.apexlexicon.app" --web-dir dist
   npm run build
   npx cap add ios
   npx cap add android
   ```
2. **自动命中 `native_app` 运行时**：
   - `platformBridge.ts` 已内置 `window.Capacitor.isNativePlatform()`、`window.ApexLexiconNative` 与 `window.webkit.messageHandlers.apexLexicon` 检测（同时向后兼容旧版桥接别名）；
   - 自动切换顶部徽标为 `App 原生版`，并可通过 `ApexLexiconNative` 桥接：
     - **iOS 端**：接入 Apple StoreKit 2（IAP 应用内购买）与系统 `UIImpactFeedbackGenerator` 触感反馈；
     - **Android 端**：接入微信 App 支付 / 支付宝 App 支付 / 应用商店联运 SDK；
     - **原生分享**：直连 iOS `UIActivityViewController` / Android `Intent.ACTION_SEND` 或微信 OpenSDK 分享战报卡片。
3. **一次构建，三端同步**：
   - Web 网页端（GitHub Pages / 自有域名）
   - 微信小程序端（`miniprogram/` `<web-view>` + 原生战报卡/收银台）
   - iOS / Android 原生 App（Capacitor 离线内置 `dist/` 资源，实现弱网/离线极速启动）
