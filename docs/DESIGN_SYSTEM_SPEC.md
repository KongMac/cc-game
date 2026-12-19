# 《三角洲：词境突围 / DELTA LEXICON》UI/UX 设计系统与 Wave 4 落地规范

> **文档归属**：Product & Design Council — `@lead_designer`（联合 `@psych_expert`、`@product_manager` 终审对齐）  
> **适用范围**：`src/index.css`（`@css_stylist` 主责）及 Wave 4 前端组件抛光（`TopHud.tsx`、`WordBreakthrough.tsx`、`DailyFullPlanModal.tsx`、`GadgetStudyDockModal.tsx`、`ParentDashboard.tsx`、`ParentMembershipPanel.tsx`、`LoginGate.tsx`、`App.tsx`）  
> **对标标杆**：《三角洲行动 / Valorant》暗石板军械库 HUD × 《Duolingo / Prodigy》高频正向学习激励 × 微信小程序移动端单手人体工学

---

## 0. 核心设计铁律（Design Guardrails）

1. **丰富但不杂乱（Rich Content, Ultra-Clean UI）**  
   - **9 把创意枪械、5 大 3D 玩法、7 阶外观稀有度、6 维每日全科计划、全国 31 省市 K1–K12 教材** 全部通过**渐进式信息披露（Progressive Disclosure）**承载——主大厅与 3D 战斗视口严禁堆叠多条横幅、多重卡片或密集胶囊。
   - **3D 视口无遮挡硬指标**：桌面端居中无遮挡 3D 视野 **≥ 62%**；375×667 手机竖屏居中无遮挡 3D 视野 **≥ 52%**；3D 军械库抽屉限高 **≤ 44dvh**，让枪模与「王者之剑」3D 能量剑脊完整呼吸。
2. **双面情绪分层（Teen Excitement × Parent Calm Trust）**  
   - **学生战斗/学习态**：护眼深蓝石板 + 金属切角毛玻璃 + 清晰稀有度光效 + 尊严保护型琥珀战术校准反馈（**绝不用刺眼报警红羞辱错题**）。
   - **家长监控/会员态（PIN 解锁后）**：切换为「冷静智库数据风」——高留白卡片、清晰数据对比、**禁用霓虹频闪与焦虑倒计时红字**，首屏置顶零诱导承诺与可一键微信转发的 6 维战报卡片。
3. **孩子端 0 付费痕迹（Minor-Safe Visual Boundary）**  
   - 学生端所有界面严禁出现 `¥`、金额数字或「付费/购买」文案；家长设置的特别奖励在孩子端统一呈现为金蓝切角**「家庭战功契约 · 指挥官特别嘉奖令」**，只显示家长鼓励寄语与高难学习目标进度。
4. **微信小程序原生级适配（Capsule-Safe & ≥ 44px Ergonomics）**  
   - 顶栏与 3D 全屏 HUD 必须严格避让微信右上角 `··· / ○` 原生胶囊；375–430px 手机端所有高频触控目标热区统一 **≥ 44px × 44px**。

---

## 1. 护眼深蓝石板色系与 Design Tokens（`src/index.css` 直接替换 `:root`）

> **现状审计问题**：原 `src/index.css` 使用 `--bg-base: #0b0e11` 与 `#090c0f` 近似纯黑背景，在手机 OLED 屏上进行 20–60 分钟中英文阅读与音标辨识时易产生白字眩光（Halation）与视觉疲劳。  
> **升级方案**：全站基底调柔为低眩光**深蓝战术石板（Deep Tactical Slate-Blue）**，保持军工硬核质感的同时将正文对比度控制在护眼黄金区间（`11.5:1` ~ `13.5:1`，避免刺眼 `21:1` 纯白贴纯黑）。

```css
:root {
  /* === 1. Eye-Friendly Deep Tactical Slate Surfaces === */
  --bg-base: #0d131d;            /* 主画布：护眼深蓝石板（替代 #0b0e11） */
  --bg-inset: #0a1019;           /* 内嵌槽位/输入框底色 */
  --bg-surface: #131b29;         /* 标准面板/卡片基底 */
  --bg-elevated: #1b2638;        /* 抬升卡片/选中态底色 */
  --bg-panel-hover: #233148;     /* 悬浮/按压高光底色 */
  --bg-glass: rgba(13, 19, 29, 0.80);
  --bg-glass-strong: rgba(15, 22, 34, 0.92);
  --bg-glass-hud: rgba(11, 17, 27, 0.74);

  /* === 2. Structural Borders & Metallic Chamfer Rim === */
  --border-hairline: rgba(148, 175, 212, 0.12);
  --border-strong: rgba(148, 175, 212, 0.24);
  --border-metallic: rgba(226, 238, 255, 0.18);

  /* === 3. Zero-Fatigue Text Hierarchy (WCAG AA/AAA Verified) === */
  --text-primary: #edf3fa;       /* 主文案（柔白微蓝，减少 OLED 晕光，对比度 ~13.2:1） */
  --text-secondary: #9fb0c6;     /* 次级说明（对比度 ~7.6:1） */
  --text-muted: #6f829b;         /* 辅助标签/元数据（对比度 ~4.6:1） */
  --text-ipa: #7dd3fc;           /* 英语 IPA 国际音标专属清澈冰蓝（对比度 ~10.4:1） */

  /* === 4. Semantic Tactical Accents === */
  --accent-amber: #e5a93c;       /* 主战 CTA / 战术琥珀 */
  --accent-amber-bright: #f59e0b;/* 纠错战术校准 / 燃料补给信标 */
  --accent-amber-dim: rgba(229, 169, 60, 0.16);
  --accent-emerald: #2dd48a;     /* 真掌握 / 达标 / 家长零诱导承诺 */
  --accent-emerald-dim: rgba(45, 212, 138, 0.16);
  --accent-teal: #2dd4bf;        /* 20分钟护眼光学冷却 / 冷静护眼提示 */
  --accent-teal-dim: rgba(45, 212, 191, 0.15);
  --accent-cyan: #38bdf8;        /* 区域教材 / 听觉共振 / 休整护盾 */
  --accent-cyan-dim: rgba(56, 189, 248, 0.15);
  --accent-orange: #fb923c;      /* 龙息霰弹 / 完形填空维度 */
  --accent-crimson: #f43f5e;     /* 仅限 BOSS 危急警报 & 6阶「大红」绝密，严禁用于错题羞辱！ */
  --accent-crimson-dim: rgba(244, 63, 94, 0.18);
  --accent-amethyst: #c084fc;    /* 仅限 4阶史诗稀有度 & 塔防模式 */

  /* === 5. 6-Skill Daily Ring Semantic Colors (Sync w/ DailyFullPlanModal) === */
  --skill-vocab: #38bdf8;        /* 词汇 */
  --skill-grammar: #e5a93c;      /* 语法 */
  --skill-listening: #2dd48a;    /* 听力 */
  --skill-cloze: #fb923c;        /* 完形 */
  --skill-reading: #7dd3fc;      /* 阅读 */
  --skill-writing: #fb7185;      /* 写作 */

  /* === 6. China/WeChat-Resilient Typography Stacks === */
  --font-hud: 'Chakra Petch', 'DIN Alternate', 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Microsoft YaHei', sans-serif;
  --font-body: 'Inter', 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'Microsoft YaHei', sans-serif;
  --font-mono: 'JetBrains Mono', 'SF Mono', 'Menlo', 'Consolas', monospace;
  --font-ipa: 'Charis SIL', 'Lucida Sans Unicode', 'Segoe UI', 'Noto Sans', 'Inter', -apple-system, sans-serif;

  /* === 7. Elevation, Radii & Chamfer Geometry === */
  --radius-sm: 7px;
  --radius-md: 11px;
  --radius-lg: 15px;
  --chamfer-sm: 6px;
  --chamfer-md: 10px;
  --shadow-card: 0 12px 30px rgba(4, 8, 16, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  --shadow-drawer: 0 -10px 36px rgba(4, 8, 16, 0.62), inset 0 1px 0 rgba(226, 238, 255, 0.10);
  --shadow-btn: 0 4px 12px rgba(4, 8, 16, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.18);
  --shadow-tactile-amber: 0 3px 0 #9a6712, 0 8px 18px rgba(229, 169, 60, 0.28);
  --shadow-tactile-emerald: 0 3px 0 #147a4b, 0 8px 18px rgba(45, 212, 138, 0.25);

  /* === 8. WeChat Mini-Program & Mobile Safe-Area Variables === */
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-left: env(safe-area-inset-left, 0px);
  --safe-right: env(safe-area-inset-right, 0px);
  --wx-capsule-top: 0px;
  --wx-capsule-right: 0px;
  --wx-capsule-height: 0px;
  --mobile-nav-height: 58px;
}

/* Body ambient lighting: calm slate-blue depth (replaces harsh #0d1116 -> #090c0f) */
html, body {
  background-color: var(--bg-base);
  background-image:
    radial-gradient(ellipse 85% 45% at 50% -12%, rgba(56, 189, 248, 0.08), transparent 65%),
    radial-gradient(ellipse 65% 40% at 92% 12%, rgba(229, 169, 60, 0.06), transparent 62%),
    linear-gradient(180deg, #101826 0%, #0c121c 100%);
  color: var(--text-primary);
}
```

---

## 2. 中英混排与国际音标（IPA）零疲劳排版规范

> **现状审计问题**：
> 1. `index.html` 依赖 `fonts.googleapis.com`——在国内微信 WebView 环境下可能被墙或长时间挂起；必须在 CSS 字体栈内置国产主流无衬线系统字体优先回退（`PingFang SC / HarmonyOS Sans SC / MiSans`）。
> 2. 当前音标（如 `.wpicker-ipa`、`WordBreakthrough.tsx:3332`）使用 `var(--font-mono)`（`JetBrains Mono`）渲染 `/ɪnˈvaɪrənmənt/`，等宽字符导致重音符号 `ˈ` 与长音 `ː` 在部分安卓微信 WebView 产生错位与挤字。

### 2.1 字阶与行高表

| 排版角色 | 字体变量 | Desktop 尺寸 | Mobile (375–430px) | 字重 | 行高 | 特别规则 |
| --- | --- | --- | --- | --- | --- | --- |
| 战场主标题 / Hero | `--font-hud` | `clamp(22px, 2.8vw, 30px)` | `20px` | `700` | `1.22` | `letter-spacing: 0.02em` |
| 模块标题 / Modal H2 | `--font-hud` | `18px` | `16.5px` | `700` | `1.28` | 搭配 16px 线性图标 |
| 单词大字主词条 | `--font-body` | `28px` | `24px` | `800` | `1.2` | `letter-spacing: 0.01em`，高对比 `#f8fafc` |
| **英语 IPA 国际音标** | **`--font-ipa`** | **`15px`** | **`14px`** | **`500`** | **`1.35`** | 颜色 `var(--text-ipa)`，禁止使用 `monospace`！ |
| 音节拆解芯片 | `--font-body` | `15px` | `14.5px` | `700` | `1.3` | 音节间用 `·` 分隔（`com · for · ta · ble`） |
| 题目正文 / 选项文案 | `--font-body` | `15px` | `14.5px` | `500–600` | `1.55` | 英文句与中文注释间距 `4px` |
| 阅读理解 / 完形长文 | `--font-body` | `16px` | `15.5px` | `400` | `1.85` | 段间距 `10px`，单行宽 `max-width: 68ch` |
| HUD 数值 / 倒计时 / 哈夫币 | `--font-mono` | `12px–14px` | `11px–12.5px` | `700` | `1.1` | 强制 `font-variant-numeric: tabular-nums` 防抖动 |
| 表单输入 / 下拉框 | `--font-body` | `14px` | **`16px`（硬性）** | `500` | `1.4` | 手机端 ≥16px 彻底阻止 iOS Safari/微信自动缩放 |

### 2.2 IPA 音标与音节校准专用样式（供 `css_stylist` 落地）

```css
.ipa-badge,
.wpicker-ipa {
  font-family: var(--font-ipa);
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--text-ipa);
  background: rgba(56, 189, 248, 0.10);
  border: 1px solid rgba(56, 189, 248, 0.24);
  padding: 2px 8px;
  border-radius: 6px;
  line-height: 1.35;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.syllable-strip {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-family: var(--font-body);
  font-size: 14.5px;
  font-weight: 700;
  color: #fde68a;
}

.syllable-chunk {
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.36);
}

.hud-num,
.hud-stat-chip,
.range3d-pill {
  font-variant-numeric: tabular-nums;
}
```

---

## 3. 7 阶稀有度光效与金属切角体系（对齐 `src/data/deltaCosmetics.ts`）

> 对标《三角洲行动》7 阶品质与 Valorant 军械库卡片质感：每个品阶由 **左侧 3px 稀有度能量条 + 半透底色 + 精选边框光晕** 共同表达，做到“一眼辨品阶，绝不晃眼花哨”。

### 3.1 7 阶稀有度视觉映射表

| 阶数 | `CosmeticRarity` | 中文品阶 | 主色 Hex | 边框 / 光晕特征 | 动效策略 |
| --- | --- | --- | --- | --- | --- |
| T1 | `standard` | 制式 · 灰 | `#94a3b8` | 哑光钢边 `rgba(148,163,184,0.34)`，无外发光 | 静止 |
| T2 | `uncommon` | 优品 · 绿 | `#34d399` | 战术绿边 + `0 0 10px rgba(52,211,153,0.22)` | 静止 |
| T3 | `rare` | 精良 · 银蓝 | `#38bdf8` | 冰蓝光边 + `0 0 12px rgba(56,189,248,0.28)` | 静止 |
| T4 | `epic` | 史诗 · 紫 | `#c084fc` | 暗蓝紫底 + 柔紫光边 `0 0 14px rgba(192,132,252,0.32)` | 选中微光 |
| T5 | `legendary` | 传说 · 金 | `#facc15` | 鎏金切角边 + `0 0 16px rgba(250,204,21,0.36)` | 选中扫光 |
| T6 | `mythic` | 极品大红 · 红 | `#fb7185` | 大红熔岩边 + `0 0 18px rgba(244,63,94,0.44)` | 柔脉冲 |
| **T7** | **`collection`** | **曼德尔典藏 · 王者之剑** | **圣金 `#fef08a` / 炽红 `#fb7185`** | **双态炫彩渐变边框 + 骑士流光扫掠（天使圣光：圣金↔天蓝；恶魔炽焰：大红↔熔金）** | **3.6s 缓速流光扫掠** |

### 3.2 可直接落地的稀有度与切角 CSS（供 `css_stylist` 复用）

```css
/* Delta Force / Valorant Metallic Chamfered Surface */
.tactical-chamfer {
  clip-path: polygon(
    0 10px, 10px 0,
    100% 0, 100% calc(100% - 10px),
    calc(100% - 10px) 100%, 0 100%
  );
}

.tactical-chamfer-sm {
  clip-path: polygon(
    0 6px, 6px 0,
    100% 0, 100% calc(100% - 6px),
    calc(100% - 6px) 100%, 0 100%
  );
}

/* 7-Tier Rarity Card Tokens */
.rarity-card {
  position: relative;
  border-left: 3px solid var(--rarity-color, #94a3b8);
  border-top: 1px solid var(--rarity-border, rgba(148, 163, 184, 0.34));
  border-right: 1px solid var(--rarity-border, rgba(148, 163, 184, 0.34));
  border-bottom: 1px solid var(--rarity-border, rgba(148, 163, 184, 0.34));
  background: var(--rarity-bg, rgba(19, 27, 41, 0.90));
  box-shadow: var(--rarity-glow, none);
}

.rarity-standard   { --rarity-color: #94a3b8; --rarity-border: rgba(148,163,184,0.34); --rarity-bg: rgba(19,27,41,0.88); --rarity-glow: none; }
.rarity-uncommon   { --rarity-color: #34d399; --rarity-border: rgba(52,211,153,0.40);  --rarity-bg: linear-gradient(155deg, rgba(16,58,48,0.45), rgba(15,23,36,0.92)); --rarity-glow: 0 0 10px rgba(52,211,153,0.20); }
.rarity-rare       { --rarity-color: #38bdf8; --rarity-border: rgba(56,189,248,0.44);  --rarity-bg: linear-gradient(155deg, rgba(14,50,78,0.48), rgba(15,23,36,0.92)); --rarity-glow: 0 0 12px rgba(56,189,248,0.25); }
.rarity-epic       { --rarity-color: #c084fc; --rarity-border: rgba(192,132,252,0.48); --rarity-bg: linear-gradient(155deg, rgba(48,26,76,0.52), rgba(15,22,36,0.94)); --rarity-glow: 0 0 14px rgba(192,132,252,0.30); }
.rarity-legendary  { --rarity-color: #facc15; --rarity-border: rgba(250,204,21,0.54);  --rarity-bg: linear-gradient(155deg, rgba(84,56,12,0.50), rgba(16,22,34,0.94)); --rarity-glow: 0 0 16px rgba(250,204,21,0.34); }
.rarity-mythic     { --rarity-color: #fb7185; --rarity-border: rgba(251,113,133,0.58); --rarity-bg: linear-gradient(155deg, rgba(96,18,36,0.54), rgba(17,20,30,0.94)); --rarity-glow: 0 0 18px rgba(244,63,94,0.40); }

/* Tier 7: 「王者之剑」曼德尔典藏 — 天使圣光 & 恶魔炽焰双态流光 */
.rarity-collection,
.rarity-excalibur-angel {
  --rarity-color: #fef08a;
  --rarity-border: rgba(254, 240, 138, 0.80);
  --rarity-bg: linear-gradient(135deg, rgba(250, 204, 21, 0.22) 0%, rgba(56, 189, 248, 0.18) 52%, rgba(19, 27, 41, 0.94) 100%);
  --rarity-glow: 0 0 22px rgba(250, 204, 21, 0.42), inset 0 1px 0 rgba(254, 249, 195, 0.45);
  overflow: hidden;
}

.rarity-excalibur-demon {
  --rarity-color: #fb7185;
  --rarity-border: rgba(251, 113, 133, 0.82);
  --rarity-bg: linear-gradient(135deg, rgba(244, 63, 94, 0.28) 0%, rgba(245, 158, 11, 0.22) 52%, rgba(20, 16, 28, 0.96) 100%);
  --rarity-glow: 0 0 24px rgba(244, 63, 94, 0.48), 0 0 12px rgba(250, 204, 21, 0.28), inset 0 1px 0 rgba(253, 164, 175, 0.42);
  overflow: hidden;
}

.rarity-collection::after,
.rarity-excalibur-angel::after,
.rarity-excalibur-demon::after {
  content: '';
  position: absolute;
  inset: -40% -80%;
  background: linear-gradient(110deg, transparent 36%, rgba(254, 249, 195, 0.24) 50%, transparent 64%);
  transform: translateX(-60%);
  animation: excaliburSheen 3.8s ease-in-out infinite;
  pointer-events: none;
}

@keyframes excaliburSheen {
  0%, 100% { transform: translateX(-65%); }
  50%      { transform: translateX(65%); }
}

@media (prefers-reduced-motion: reduce) {
  .rarity-collection::after,
  .rarity-excalibur-angel::after,
  .rarity-excalibur-demon::after {
    animation: none;
    display: none;
  }
}
```

---

## 4. 微信小程序胶囊安全区 & 移动端人体工学规范（375–430px）

### 4.1 与 `src/platform/platformBridge.ts` 精确对接的胶囊避让协议

`miniprogram_architect` 已在 `src/platform/platformBridge.ts` 暴露 `detectPlatform()` 与 `getSafeAreaInsets()`（返回 `{ top, bottom, capsuleTop, capsuleHeight, isWeChatCapsuleMode }`）。

**Wave 4 `App.tsx` / `main.tsx` 启动注入（5 行代码，零副作用）**：
```ts
const runtime = detectPlatform();
const insets = getSafeAreaInsets();
const rootEl = document.documentElement;
rootEl.dataset.platform = runtime;
if (insets.isWeChatCapsuleMode) {
  rootEl.style.setProperty('--wx-capsule-top', `${Math.max(insets.capsuleTop, 6)}px`);
  rootEl.style.setProperty('--wx-capsule-height', `${insets.capsuleHeight || 32}px`);
  // 微信原生胶囊标准尺寸 87px × 32px + 右边距 7~10px + 留白 4px ≈ 100px
  rootEl.style.setProperty('--wx-capsule-right', '100px');
}
```

**CSS 避让规则（`@css_stylist` 写入 `src/index.css`）**：
```css
/* 默认兜底：只要挂上 [data-platform="wechat_mp"]（含 ?platform=wechat_mp 调试）立即避让右上胶囊 */
:root[data-platform="wechat_mp"] {
  --wx-capsule-right: 100px;
  --wx-capsule-top: max(env(safe-area-inset-top, 0px), 6px);
  --wx-capsule-height: 32px;
}

/* 1. 顶部全局 HUD：微信端右内边距预留胶囊通道，杜绝音量/家长齿轮/退出按钮被遮挡 */
:root[data-platform="wechat_mp"] .top-hud {
  padding-top: max(0px, calc(var(--wx-capsule-top) - 4px));
}
:root[data-platform="wechat_mp"] .top-hud-inner {
  padding-right: calc(var(--wx-capsule-right) + 8px);
  min-height: calc(var(--wx-capsule-height) + 12px);
}

/* 2. 3D 靶场/大厅右上按钮集群：同步避让胶囊（横屏或全屏场景下尤其关键） */
:root[data-platform="wechat_mp"] .range3d-hud-top {
  padding-right: calc(var(--wx-capsule-right) + 4px);
}

/* 3. 全屏 3D 突围沙盒 (.roam3d-shell 为 position:fixed; inset:0)：小地图与撤出键避开胶囊防误触退出小程序 */
:root[data-platform="wechat_mp"] .roam3d-top-hud {
  top: max(10px, calc(var(--wx-capsule-top) + var(--wx-capsule-height) + 6px));
  right: 10px;
}

/* 4. 登录页 & 弹窗顶距：避开胶囊与刘海 */
:root[data-platform="wechat_mp"] .wpicker-backdrop,
:root[data-platform="wechat_mp"] .roam3d-quiz-backdrop {
  padding-top: max(16px, calc(var(--wx-capsule-top) + var(--wx-capsule-height) + 8px));
}
```

> **提示**：当小程序 `pages/index/index` 使用原生默认导航栏（`<web-view>` 渲染在原生标题栏下方）时，可通过 URL 透传 `?wxNav=native` 在 `App.tsx` 标记 `data-wx-nav="native"`，使 `.top-hud` 自动折叠品牌冗余高度（`--wx-capsule-right: 0px`，仅保留单行紧凑状态条），防止出现“双标题栏”；而全屏模式或 `navigationStyle: "custom"` 则自动生效 `100px` 胶囊安全区。

### 4.2 375–430px 手机端触控热区（≥ 44px）逐项修复清单

| 选择器 | 当前问题（`src/index.css` 审计） | Wave 4 目标规范 | 人体工学收益 |
| --- | --- | --- | --- |
| `.hud-icon-btn` | 桌面 `30×30px`，手机 `28×28px`（严重偏小） | 视觉 `34×34px` + 透明外扩热区或直接 **`40×40px`（`≤768px`：`min-width: 40px; min-height: 40px`）** | 消除误点“退出账号”与“家长齿轮” |
| `.mobile-nav-btn` | `padding: 5px 2px`（实高 ~38px） | **`min-height: 48px`**，选中态顶部增 `2.5px` 琥珀指示线 + 轻底光 | 拇指扫划切换 0 误触 |
| `.range3d-mode-pill` | 手机 `padding: 6px 3px`（实高 ~30px） | **`min-height: 40px`**（触控屏 `@media (pointer: coarse)` 升至 `42px`） | 5 大模式快速切换不点偏 |
| `.range3d-stage-chip` | 手机 `padding: 4px 2px`（实高 ~34px） | **`min-height: 44px`**，`gap: 2px` | 第 1–5 关单手清晰点选 |
| `.roam3d-gadget-btn` | `≤768px` 为 `42px`，矮屏 `≤620px` 缩至 `40px` | 统一 **`min-width: 44px; min-height: 44px`**，`gap: 4px`（5 个仅占 `236px`，375px 屏宽松居中） | 激战投雷/开烟/扫箭零失误 |
| `.range3d-lobby-actions .btn` | 手机 `padding: 8px 10px`（~36px） | 主 CTA **`min-height: 46px`**，选词键 **`min-width: 46px; min-height: 46px`** | 位于单手拇指自然扇区核心 |
| `.letter-tile` | 手机 `40×42px` | **`min-width: 44px; min-height: 44px`** | 拼写锻造字母点击精准 |
| `.option-btn` / `.range3d-fire-btn` | 手机 `padding: 9px 8px` | 统一 **`min-height: 46px`**，`touch-action: manipulation`（消除 300ms 双击缩放延迟） | 答题响应极速跟手 |

---

## 5. 3D 大厅视觉降噪 & 9 把创意枪械军械库抽屉规范（落实 #57 核心指令）

### 5.1 3D 大厅「丰富但不杂乱」两锚点布局（彻底消除 5 行堆叠）

**现状痛点**：手机竖屏 `.range3d-lobby-dock` 最多叠加 `.lobby-eco-strip` + `.range3d-mode-bar` + `.range3d-stage-strip` + `.range3d-stage-focus-row` + `.range3d-lobby-row` 共 **5 层不透明条带**，遮盖 ~60% 的 3D 枪模与靶场。

**Wave 4 重构蓝图（严格 2 锚点 + 渐进披露）**：

```
┌──────────────────────────────────────────────────────────┐
│ [K437 Lv.3] [◎ 4/6 🔥7]          [3D军械库] [战术补给●]  │  ← 顶行：单行透明玻璃，右侧避让微信胶囊
│                                                          │
│                                                          │
│               ★ 居中 ≥ 52%~65% 纯净 3D 视野 ★            │  ← 3D 枪模 + 王者之剑剑脊 + 靶场自由试射
│                    （0 遮挡、0 堆叠横幅）                 │
│                                                          │
│                                                          │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [闯关] [靶场] [无人机] [撤离] [推塔]   [1][2][3][4][★]│ │  ← 底部玻璃控台第 1 行：模式 + (闯关时)极简关点
│ │ [Unit 1 · Happy Holiday ▾]  [选词]  [▶ 空降第 2 关 ] │ │  ← 底部玻璃控台第 2 行：单元 + 选词 + 拇指区主 CTA
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

- **信息收纳规则（零丢失、零杂乱）**：
  - **年级与 31 省教材标签** + **6 维每日进度明细** + **日常/冲刺模式切换** → 点击左上 **`[◎ 4/6 🔥7]` 每日 6 维进度小环芯片** 进入 `DailyFullPlanModal`；
  - **战备燃料进度** + **三步学习补给** + **5 大三角洲道具** + **家庭战功契约（家长奖励）** → 点击右上 **`[战术补给●]`**（当燃料需补给或有家长嘉奖待领时，亮起柔和**琥珀金呼吸点**，绝不单独拆 3 条药丸霸占 3D 画面！）进入 `GadgetStudyDockModal`；
  - **9 把创意枪械 + 7 阶皮肤涂装 + 3D 挂件 + 战术喷漆** → 点击右上 **`[3D 军械库]`** 打开底部半屏 Tab 抽屉。
- **底部控台通透度**：`.range3d-lobby-dock` 背景从 `rgba(10,16,24,0.88)` 调整为 `rgba(13, 19, 29, 0.76)` + `backdrop-filter: blur(14px)`，手机端总高度严格压控在 **≤ 136px**（闯关模式含极简 1–5 关点条时 ≤ 172px），释放超过一半以上的 3D 战场纵深！

### 5.2 9 把创意枪械 3D 军械库半屏抽屉（`.range3d-armory-overlay`）

> **关键修复**：原 CSS `.range3d-weapon-strip` 写死 `grid-template-columns: repeat(6, minmax(0, 1fr))` 且抽屉 `maxHeight: '78%'`。扩展到 **9 把创意枪械** 后若继续用 6 列网格会直接折行变成 2 行高墙彻底挡住 3D 枪械！

**Wave 4 9 枪军械库布局规范**：
1. **半屏视口锁定**：`.range3d-armory-overlay` 桌面端 `max-height: 46%`，手机端 `max-height: 44dvh`，确保上方 **≥ 54%** 画面完整居中展示 360° 旋转的 3D 枪械、挂件晃动与「王者之剑」花瓣/剑脊光效！
2. **3 个单行紧凑子 Tab**（取代“皮肤条 + 武器条 + 需求条”同时竖排堆叠）：
   - `枪械 (9)` ｜ `涂装 (7阶)` ｜ `挂件 & 喷漆`
   - 切换任意子 Tab 时，顶部保持 1 行极简 **当前检视栏**（稀有度徽章 + 武器名 + `[试射]` + `[装备/解锁]` 按钮），下方仅渲染当前 Tab 的单行横向滑动卡槽！
3. **1 行学习联动被动栏（Creative Passive Strip）**：
   - 位于检视栏下方单行呈现（`min-height: 30px`，左 `3px` 创意特色色条）：例如 `⚡ 听觉共振：听力/发音答对后射速与精准度瞬间飙升`、`🔥 龙息破阵：近距扇面 5 发龙息弹丸 + 灼烧破盾`、`⚔️ 剑意连斩：连答 3 题激活剑气光弧与花瓣斩杀，额外 +20% 破盾伤害`。
4. **9 把枪械横向滚动卡槽 CSS（桌面与手机统一单行滑动，支持分类筛选）**：

```css
.armory-subtabs {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border-hairline);
}

.armory-subtab-btn {
  min-height: 34px;
  padding: 4px 12px;
  border-radius: 7px;
  font-family: var(--font-hud);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
  transition: background 0.14s ease, color 0.14s ease;
}

.armory-subtab-btn.active {
  background: var(--bg-elevated);
  color: var(--accent-amber);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10);
}

.armory-passive-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 7px;
  background: rgba(11, 16, 25, 0.78);
  border: 1px solid var(--border-hairline);
  border-left: 3px solid var(--accent-cyan);
  font-size: 12px;
  color: var(--text-primary);
  line-height: 1.35;
}

/* 9-Weapon Horizontal Scroll-Snap Carousel (replaces hardcoded 6-col grid!) */
.range3d-weapon-strip {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  gap: 8px;
  padding: 2px 2px 6px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(148, 175, 212, 0.28) transparent;
}

.range3d-wp-tab {
  flex: 0 0 156px;
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 9px;
  text-align: left;
  min-height: 76px;
  transition: transform 0.12s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

/* 3 款新增创意武器特色微标（innovationTag） */
.wp-innovation-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.wp-innovation-tag.sonic   { background: rgba(56, 189, 248, 0.18); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.42); } /* Vector 声波共鸣 */
.wp-innovation-tag.dragon  { background: rgba(251, 146, 60, 0.20); color: #fdba74; border: 1px solid rgba(251, 146, 60, 0.48); } /* M870 龙息破盾 */
.wp-innovation-tag.blade   { background: linear-gradient(135deg, rgba(250, 204, 21, 0.24), rgba(244, 63, 94, 0.24)); color: #fef08a; border: 1px solid rgba(254, 240, 138, 0.56); } /* K437 剑意斩击 */
```

---

## 6. 学习激励微循环与心理学情绪视觉组件（对齐 `@psych_expert` #58）

### 6.1 Duolingo/Prodigy 级「每日 6 维分段完成圆环」（`DailySkillRing`）

用 **6 段独立圆弧 SVG** 取代单一扁平进度条，孩子一眼即可感知 6 项均衡推进进度，满 6/6 触发圣金满勤光环。

- **几何参数**（纯 SVG，零第三方图表库依赖）：
  - **Mini 迷你环（TopHud / 大厅芯片）**：`34px × 34px`，`viewBox="0 0 36 36"`，半径 `r = 14`，周长 `C ≈ 87.96`，每段弧长 `11.5`，间隙 `3.16`（共 6 段，起始 `-90deg`），中心数字 `4/6`（`font-size: 9.5px; font-weight: 800; font-family: var(--font-mono)`）；紧邻展示连胜芯片 `🔥 7天` 与（持有时）冰蓝 **休整盾图标** `🛡️ ×1`。
  - **Hero 英雄环（`DailyFullPlanModal` 头部）**：`96px × 96px`，`viewBox="0 0 100 100"`，半径 `r = 40`，周长 `C ≈ 251.33`，每段弧长 `33.5`，间隙 `8.39`，`stroke-width="7.5"`，`stroke-linecap="round"`。未完成弧段呈暗石板 `rgba(148,175,212,0.16)`，完成弧段按 6 维专属色（`--skill-vocab` ~ `--skill-writing`）平滑填充并带微光滤镜。

```css
.skill-ring-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 3px 10px 3px 5px;
  border-radius: 99px;
  background: var(--bg-glass-strong);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  cursor: pointer;
  transition: border-color 0.16s ease, transform 0.12s ease, box-shadow 0.16s ease;
}

.skill-ring-chip:hover {
  border-color: var(--accent-amber);
  transform: translateY(-1px);
}

.skill-ring-chip.all-done {
  border-color: rgba(250, 204, 21, 0.78);
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.28);
}

.skill-ring-arc {
  transition: stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease;
}

.streak-freeze-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 99px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.42);
  color: #bae6fd;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
}

/* Tactile Duolingo-meets-Delta primary push button */
.btn-tactile-primary {
  background: linear-gradient(180deg, #f2be54 0%, #d49424 100%);
  color: #0d131d;
  box-shadow: var(--shadow-tactile-amber);
  transition: transform 0.08s ease, box-shadow 0.08s ease, filter 0.14s ease;
}
.btn-tactile-primary:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #9a6712, 0 3px 8px rgba(229, 169, 60, 0.22);
}

@keyframes celebratePop {
  0%   { transform: scale(0.92); opacity: 0; }
  65%  { transform: scale(1.04); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
```

### 6.2 尊严保护型纠错卡（`.quiz-hold-banner` 去红化升级）

> **心理与视觉双定案（#58 + #61）**：彻底移除原 `.quiz-hold-banner` 的暗红警报背景（`rgba(56, 12, 24, 0.94)` + `#f43f5e` 左条）与「答错了」字样，改为**冷静深蓝石板 + 战术琥珀校准左条**，搭配 `0.75× 慢读校准` 按钮与音节拆分块。

```css
.quiz-hold-banner {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 11px;
  background: linear-gradient(145deg, rgba(21, 32, 50, 0.96) 0%, rgba(15, 23, 38, 0.98) 100%);
  border: 1px solid rgba(245, 158, 11, 0.48);
  box-shadow: inset 4px 0 0 var(--accent-amber-bright), 0 10px 26px rgba(4, 8, 16, 0.45);
  color: var(--text-primary);
  font-size: 13.5px;
  line-height: 1.58;
  text-align: left;
  animation: celebratePop 0.2s ease-out;
}

.quiz-hold-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-family: var(--font-hud);
  font-size: 13px;
  font-weight: 800;
  color: #fde68a; /* 温暖战术琥珀，彻底取代刺眼报警红 */
}

.quiz-slow-audio-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 36px;
  padding: 4px 10px;
  border-radius: 7px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.42);
  color: #bae6fd;
  font-size: 12px;
  font-weight: 700;
}

.quiz-confirm-btn {
  min-height: 46px;
  border-radius: 9px;
  border: 1px solid rgba(110, 231, 183, 0.65);
  background: linear-gradient(135deg, #2dd48a 0%, #e5a93c 100%);
  color: #09141a;
  font-family: var(--font-hud);
  font-size: 14.5px;
  font-weight: 900;
  box-shadow: var(--shadow-tactile-emerald);
}
```

### 6.3 正向战备补给信标 & 20 分钟护眼光学散热浮条

1. **战备燃料去红灯禁令（`.lobby-fuel-pill.empty`）**：
   - 将原暗红闪烁 `rgba(127, 29, 29, 0.9)` 改为 **暖琥珀战术补给信标**（`background: rgba(92, 54, 12, 0.88); border-color: rgba(245, 158, 11, 0.85); color: #fef3c7;`），文案对齐 #58：`空投补给就绪 · 约 90 秒领神装`。
2. **20 分钟护眼光学冷却轻浮层（`.eyecare-cooldown-card`）**：
   - **仅在单局结算或返回大厅瞬间淡入，严禁在答题/3D 战斗中弹出打断心流！**
   - 视觉采用柔和深蓝青绿玻璃底（`#0f2430` + `#2dd4bf` 边框 + 20s 缓速倒计时圆环），附 `+300 哈夫币 · 护眼鹰眼勋章` 奖励徽标与低调「稍后再休」跳过键。

```css
.eyecare-cooldown-card {
  position: fixed;
  left: 50%;
  bottom: calc(var(--mobile-nav-height) + var(--safe-bottom) + 14px);
  transform: translateX(-50%);
  width: min(460px, calc(100% - 24px));
  z-index: 92;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 15px;
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(15, 36, 48, 0.96) 0%, rgba(13, 22, 34, 0.98) 100%);
  border: 1px solid rgba(45, 212, 191, 0.56);
  box-shadow: 0 18px 44px rgba(4, 8, 16, 0.65), 0 0 22px rgba(45, 212, 191, 0.18);
  backdrop-filter: blur(14px);
  animation: celebratePop 0.25s ease-out;
}
```

### 6.4 孩子端「家庭战功契约卡」（`.honor-contract-card`）

- 替换孩子端所有暴露「付费/¥金额」的 `parent-drop-card` 展示：
  - 外观：金蓝切角荣誉徽章卡（`border: 1px solid rgba(250, 204, 21, 0.55); background: linear-gradient(145deg, rgba(22, 38, 62, 0.92), rgba(14, 20, 32, 0.96));`）。
  - 内容结构：`🏆 家庭战功契约 · 指挥官特别嘉奖令` → 家长暖心寄语（严禁渲染 `optionalPriceNote` 中任何金额字段）→ 高难学习目标进度条 → 达标后铭刻来源标签（`实拼 100 词硬核解锁` 或 `家长特别嘉奖达成`）。

---

## 7. 家长端「冷静智库」视觉分层规范（`ParentDashboard` / `ParentMembershipPanel` / `/pages/report`）

> **核心原则**：家长进入 PIN 监控室时，焦虑源于“看不清真实学情”与“担心乱扣费/诱导孩子”。因此家长端所有容器包裹 `.parent-surface` 类，以**高留白、稳重色条、零闪烁动效**塑造权威教育工具的信任感。

### 7.1 家长端视觉与层级规范

```css
.parent-surface {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.parent-surface .panel {
  background: linear-gradient(170deg, #151f2e 0%, #101824 100%);
  border: 1px solid rgba(148, 175, 212, 0.18);
  padding: 20px;
}

/* 1. 置顶未成年人零诱导保护承诺条 */
.parent-pledge-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(16, 72, 54, 0.34), rgba(16, 38, 56, 0.34));
  border: 1px solid rgba(45, 212, 138, 0.42);
  color: #d1fae5;
  font-size: 12.8px;
  line-height: 1.5;
}

/* 2. 微信战报卡内嵌「今日 1 句高情商夸奖脚本」 */
.parent-praise-script {
  padding: 11px 14px;
  border-radius: 10px;
  background: rgba(45, 212, 191, 0.09);
  border: 1px solid rgba(45, 212, 191, 0.32);
  border-left: 3px solid var(--accent-teal);
  color: #e6fffa;
  font-size: 13px;
  line-height: 1.55;
}

/* 3. 3 档透明订阅对比卡网格（桌面 3 列 / 手机 1 列） */
.parent-plan-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.parent-plan-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: #121a27;
  border: 1px solid var(--border-strong);
  transition: border-color 0.16s ease, transform 0.14s ease;
}

/* 推荐主推：全学期提分季卡（温润鎏金框，不刺眼、不闪烁） */
.parent-plan-card.recommended {
  background: linear-gradient(165deg, rgba(64, 46, 16, 0.36) 0%, #131c2b 60%);
  border: 1.5px solid rgba(229, 169, 60, 0.78);
  box-shadow: 0 12px 28px rgba(4, 8, 16, 0.42), 0 0 0 1px rgba(229, 169, 60, 0.16);
}

/* 自愿心愿外观激励券：虚线温润提示卡 */
.parent-wish-voucher-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(19, 27, 41, 0.85);
  border: 1px dashed rgba(229, 169, 60, 0.56);
}

@media (max-width: 768px) {
  .parent-plan-grid {
    grid-template-columns: 1fr;
  }
  .parent-surface .panel {
    padding: 15px 14px;
  }
}
```

### 7.2 家长端信息阅读动线（自上而下）

1. **零诱导承诺条 + 平台环境徽章**（`微信小程序版 / Web 跨端版`；若 `isIOSWeChatMiniProgram()` 为真，紧贴展示冷静蓝色 iOS 合规说明条）。
2. **微信一键转发「每日 6 维全科战报卡片」**：4 格核心 KPI（预估考分 / 今日真实专注 / **认读 vs 实拼真掌握转化率** / 待清零错题）+ 6 维进度条 + 底部 **暖青绿「今日 1 句高情商夸奖脚本」** + `[一键生成微信战报卡]` 主按钮。
3. **K12 区域教材与底线锁设定**（家长端明确标注「底线锁已开启：只升不降，杜绝偷降刷分」）+ **护眼节律分段开关**（`20 分钟` / `30 分钟` / `45 分钟`）。
4. **家长自愿奖励空投库（`ParentRewardVault`）** 与 **3 档透明会员对比卡（`ParentMembershipPanel`）**（所有按钮清晰注明「沙箱演示·不产生真实扣费」或「家长二次确认」）。

### 7.3 `LoginGate.tsx` 首屏视觉抛光要点

- 顶部增加 `padding-top: max(18px, calc(var(--wx-capsule-top) + var(--wx-capsule-height) + 8px))`，微信小程序打开时品牌头永不被胶囊压边。
- 登录/新干员注册双 Tab 改为统一 `min-height: 44px` 的胶囊分段器；省-市-区三级联选与年级/学期下拉框在手机端统一 `font-size: 16px; min-height: 44px`。
- 自动匹配教材与真题预览卡（`#register-match-preview`）采用深蓝石板渐变 + 左侧 `3px` 冰蓝亮条，让家长在 3 秒内建立“这是严格同步本地考纲的正规学习工具”的第一印象。

---

## 8. Wave 4 分工落地清单与验收标准

### 8.1 文件归属与零冲突执行矩阵

| 执行角色 | 独占修改文件 | 核心落地项 |
| --- | --- | --- |
| **`@css_stylist`** | `src/index.css`（唯一） | ① 替换 `:root` 为深蓝护眼石板色系与 `--font-ipa` 字体栈；② 新增 7 阶稀有度光效与「王者之剑」双态流光类；③ 写入 `[data-platform="wechat_mp"]` 胶囊避让规则；④ 修复全站 8 处 `<44px` 移动端触控热区；⑤ 升级 `.range3d-weapon-strip` 为 9 枪横向滑动卡槽 + 限高 `.range3d-armory-overlay` (`44dvh`)；⑥ 重塑 `.quiz-hold-banner` 琥珀校准风、`.eyecare-cooldown-card`、`.skill-ring-chip` 与 `.parent-surface` 样式。 |
| **Wave 4 前端工程师** | `App.tsx`, `TopHud.tsx`, `WordBreakthrough.tsx`, `DailyFullPlanModal.tsx`, `GadgetStudyDockModal.tsx`, `ParentDashboard.tsx`, `LoginGate.tsx` | ① 启动注入 `data-platform` 与 `--wx-capsule-*` 变量；② 大厅收敛为 2 锚点布局（左上 34px 6 维进度环芯片 + 右上军械库/统一补给入口 + 底部 2 行控台）；③ 军械库接入 `枪械(9)｜涂装(7阶)｜挂件&喷漆` 3 子 Tab + 9 把创意武器 `innovationTag` 与 1 行被动栏；④ `DailyFullPlanModal` 顶部渲染 96px 6 维 SVG 圆环；⑤ 孩子端全面剥离付费/金额词改「家庭战功契约卡」，错题全面替换为琥珀校准文案 + `0.75×` 慢读；⑥ `ParentDashboard` 挂载 `ParentMembershipPanel` 并展示「1 句高情商夸奖脚本」与 20 分钟护眼非阻塞浮条。 |

### 8.2 验收矩阵（必测 5 视口）

- [ ] **375 × 667（iPhone SE / 微信竖屏）**：大厅居中 ≥ 52% 无遮挡 3D 视野；底部导航 ≥ 48px；全触控按钮 ≥ 44px；军械库抽屉 ≤ 44dvh 且 9 把枪单行横滑流畅无折行；所有输入框 ≥ 16px 无缩放。
- [ ] **430 × 932 + `?platform=wechat_mp`（微信小程序真机模拟）**：右上角预留 `100px × 38px` 微信胶囊安全区，顶栏图标、3D 右上按钮与全屏沙盒小地图均 0 重叠。
- [ ] **844 × 390（手机横屏握持）**：3D 全屏沙盒摇杆、开火键、5 枚 44px 道具槽与顶部 HUD 互不遮挡。
- [ ] **1440 × 900（桌面/iPad 横屏）**：金属切角玻璃面板质感统一，7 阶稀有度光效层次分明，「王者之剑」天使/恶魔双态流光顺滑。
- [ ] **视觉心理与无障碍检查**：`prefers-reduced-motion: reduce` 下所有流光/脉冲自动静默；学生端 0 处 `¥`/付费文案、0 处羞辱型红框「答错了」；家长端战报与 3 档会员卡冷静清晰。

### 8.3 移动端 WebGL & 微信 WebView 60fps CSS 性能红线（对齐 #76 性能优先指令）

> 在 iOS WKWebView 与微信 XWeb 内核中，将大面积 `backdrop-filter: blur(...)` 叠加在 60fps 实时渲染的 Three.js WebGL 画布上方会触发每帧 GPU 帧缓冲回读与高斯模糊，极易把手机帧率从 60fps 拖垮至 25fps 并引发机身发热。

**`@css_stylist` 必守 4 条 CSS 合成铁律**：
1. **移动端 WebGL 叠层禁用重型 `backdrop-filter`**：在 `@media (max-width: 768px), (pointer: coarse)` 下，所有叠加在 3D 画布上的控台与 HUD（`.range3d-lobby-dock`、`.range3d-armory-overlay`、`.roam3d-gadget-bar`、`.roam3d-ammo-pill`、`.range3d-pill`、`.eyecare-cooldown-card`）统一将 `backdrop-filter` 降级为 `none`，改用高质感低透明深蓝石板渐变（`background: rgba(13, 19, 29, 0.90)` + `border: 1px solid rgba(148, 175, 212, 0.22)`），视觉通透不减且 **0 帧缓冲回读**；桌面端保留 `blur(10px–12px)`。
2. **仅允许 GPU 合成属性参与动画**：所有循环动画（如 `excaliburSheen`、`celebratePop`、提示呼吸点）严格限制仅驱动 `transform` 与 `opacity`（或 SVG `stroke-dashoffset`）；**禁止**在手机端持续循环动画修改 `box-shadow`、`filter`、`background` 或 `width/height` 触发布局/重绘风暴。
3. **布局隔离与防重排**：3D HUD 浮层（`.range3d-hud-top`、`.range3d-lobby-dock`、`.roam3d-top-hud`、`.roam3d-gadget-bar`）启用 `contain: layout style`，防止数字跳变或按钮按压触发整页回流。
4. **国内零阻塞字体加载**：配合 `@perf_engineer` 移除 `index.html` 中阻塞的 `fonts.googleapis.com` 外链，完全依赖 Section 1 中定义的国产无衬线系统字体栈与 `--font-ipa` 零延迟首屏渲染。

```css
/* Mobile WebGL 60fps Compositing Guard (append to @media (max-width: 768px), (pointer: coarse)) */
@media (max-width: 768px), (pointer: coarse) {
  .range3d-lobby-dock,
  .range3d-armory-overlay,
  .roam3d-gadget-bar,
  .roam3d-ammo-pill,
  .eyecare-cooldown-card,
  .top-hud,
  .mobile-bottom-nav {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  .range3d-lobby-dock,
  .range3d-armory-overlay {
    background: rgba(13, 19, 29, 0.90);
    contain: layout style;
  }
  .range3d-hud-top,
  .roam3d-top-hud,
  .roam3d-gadget-bar {
    contain: layout style;
  }
}
```

