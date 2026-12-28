# 星穹词域助手（STARLIGHT LEXICON）纯原生微信小程序指南（v20 云端神经精听版）

本目录为 **100% 纯原生微信小程序工程（零内置网页容器、零本地 MP3 打包、总包体 < 200 KB）**，采用 **Porcelain Editorial Light UI（温润瓷白编辑风）**，面向全学段期中/期末日常词汇记忆与英美双音精听训练，默认开启 **纯免费过审安全态**（`reviewSafeFreeMode: true`、`allowSandboxFallback: false`、`__usePrivacyCheck__: true`）。

---

## 一、v20 纯原生架构与云端 CDN 神经音频流

```text
miniprogram/
├── project.config.json              # 微信开发者工具配置（已内置 4 个原生编译模式）
├── app.json                         # pages[0] 为原生首页 pages/home/index；瓷白导航栏 #F6F7FB + __usePrivacyCheck__: true
├── app.js                           # 全局配置（audioCdnBaseUrl 云端 MP3 基址、新 API getDeviceInfo/getWindowInfo、本地打卡持久化）
├── app.wxss                         # Porcelain Editorial Light UI 温润瓷白样式 + 纯 CSS 几何徽标系统（0 系统 Emoji）
├── sitemap.json                     # 小程序索引规则
├── utils/
│   └── audioPlayer.js               # 原生 wx.createInnerAudioContext() CDN 神经 MP3 播放器（manifest 缓存、倍速、逐句切片、320ms 单句复读、离线降级）
├── data/
│   └── quickVocab.js                # 24 词本地原生情景词库 + 6 组期中/期末多角色精听训练题组（零外部依赖）
├── components/
│   └── privacy-popup/               # 微信隐私授权弹窗组件（wx.onNeedPrivacyAuthorization + agreePrivacyAuthorization）
└── pages/
    ├── home/                        # 【首屏】瓷白纯白浮雕卡 + 进度环 + 58rpx「5 词原生速练」 + 期中/期末精听入口
    ├── index/                       # 【原生精听】声呐精听工坊（0.8×/1.0×/1.15× 倍速、逐句高亮、单句 A-B 复读、盲听切换、错题定格校准）
    ├── report/                      # 原生「今日学习打卡本」（纯白数据排版 + 暖薄荷亲子鼓励引文卡，0 诱导分享）
    └── pay/                         # 合规服务说明页（reviewSafeFreeMode 下纯免费开放；iOS 端严禁外部导流链接）
```

### 核心合规与体验保障
1. **100% 纯原生页面（个人与企业主体均可独立运行）**：全站零网页套壳组件，核心词卡速练与英美双音精听均由原生 WXML/WXSS/JS 与 `wx.createInnerAudioContext()` 驱动。
2. **零本地 MP3 打包，包体 < 200 KB**：所有演播室级多角色神经 MP3 素材与 `manifest.json` 均通过 HTTPS CDN 按需流式加载，且离线或未配白名单域名时自动展开双语原文优雅降级，绝不报错崩溃。
3. **隐私协议与新基础库 API**：`app.json` 启用 `"__usePrivacyCheck__": true`，全 4 页挂载 `<privacy-popup />`；全量使用 `wx.getDeviceInfo()` + `wx.getWindowInfo()`。
4. **首版纯免费与 iOS 零导流**：`reviewSafeFreeMode: true` 与 `allowSandboxFallback: false`，iOS 端仅保留中性合规提示，无任何外部支付导流链接。

---

## 二、微信开发者工具导入与正式提审清单

1. 使用微信开发者工具导入 `miniprogram/`，内置编译模式：`原生首页 · 5词速练`、`声呐精听工坊 · 期中前半册`、`声呐精听工坊 · 期末全册`、`今日学习打卡本`。
2. 正式发布前配置项：
   - 将 `project.config.json` 中 `"appid": "touristappid"` 替换为正式 AppID 并完成工信部小程序备案；
   - 在微信公众平台 **「开发管理 → 服务器域名」** 中将音频素材 CDN 域名（默认 `https://kongmac.github.io/cc-game/audio/listening/`，正式上线建议替换为国内已 ICP 备案的自有 HTTPS CDN 并在 `app.js` 更新 `audioCdnBaseUrl`）加入 `request` 与 `downloadFile` 合法域名；
   - 在 **「服务内容声明 → 用户隐私保护指引」** 声明剪切板写入（仅用于“复制文字打卡”）。
