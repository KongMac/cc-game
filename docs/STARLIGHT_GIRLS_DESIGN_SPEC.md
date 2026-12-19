# 《星穹手账 · 梦想咖啡与时尚学院》（STARLIGHT ATELIER）女生宇宙 UI/UX 与视觉设计规范

> **文档归属**：Product & Design Council — `@lead_designer`  
> **官方定名（#125）**：**《星穹手账 · 梦想咖啡与时尚学院》**（英文副标 `STARLIGHT ATELIER`）  
> **适用对象**：`@css_stylist`（落地 `.starlight-*` 主题样式）及 Group B 工程师（`StarlightAtelierApp.tsx`、`StarlightScene3D.tsx`、`StarlightWardrobeItaBag.tsx`、`StarlightPlayModals.tsx`、`starlightSound.ts`）  
> **共享内核**：与男生战术宇宙 **《苍穹行动 · 战术词域 / APEX LEXICON》** 100% 共享 `PlayerState`、全国 31 省市 K1–K12 教材、90 分硬核战考晋级体系、`DailyFullPlanModal`、家长 PIN 监控室及微信小程序桥接层（`platformBridge.ts`）。

---

## 0. 核心设计哲学与合规红线（Design Guardrails）

1. **视觉气质定位 —「星穹暮光手账（Starlight Twilight Atelier）」**  
   - 采用**护眼暮光星紫（Twilight Starry-Plum）+ 柔熏衣草玫瑰（Lavender-Rose）+ 香槟鎏金（Champagne Gold）+ 温润珍珠奶白文字**，而非刺眼的高亮荧光粉白底。
   - **为什么不用纯白亮粉？**
     - **零夜间刺眼眩光**：学生在晚间学习 20–60 分钟时，暮光深紫底色将正文对比度锁定在护眼黄金区间（`11.5:1 ~ 14.1:1`），显著缓解视疲劳，家长更安心；
     - **珠宝级 3D 衬托**：暖灯甜品咖啡屋、3D 萌宠、热气奶茶杯、樱花/极光粒子与 **T7「星穹圣光礼裙」** 在柔和暮光背景上呈现高级通透的发光质感；
     - **全龄段高级感**：小学低年级觉得梦幻可爱，初高中女生（K7–K12）觉得像精致时尚手账与轻奢咖啡馆——**绝不低幼、绝不俗气**。
2. **丰富但不杂乱（Rich Content, Ultra-Clean UI）**  
   - 24 套 7 阶高定礼裙、18 件原创谷子与 6 格痛包展示柜、8 只旅行萌宠、16 款原创特调奶茶、5 座世界城市咖啡馆与 5 种治愈天气，全部通过**渐进式信息披露**收纳进紧凑抽屉；
   - **3D 梦幻咖啡馆 & 萌宠主视口无遮挡硬指标**：桌面端 **≥ 62%**、手机 375–430px 竖屏 **≥ 55%** 居中纯享 3D 画面，严禁在 3D 画布上方堆叠多条横幅或广告卡片。
3. **100% 原创 IP 与未成年人零诱导边界**  
   - **0 第三方侵权元素**：不出现任何真实明星/偶像、第三方动漫/三丽鸥/迪士尼/任天堂视觉符号、真实奶茶品牌商标或版权旋律；全部为原创《星穹手账 · 梦想咖啡与时尚学院》与原创乐团「星音社 · NOVA ECHO」视觉资产。
   - **学生端 0 付费痕迹**：所有 7 阶高定礼裙（含 T7「星穹圣光礼裙」）、萌宠与谷子均凭**真实词汇/语法/听力掌握与 90 分战考认证**解锁；学生端严禁出现 `¥`、金额、抽奖或付费按钮。
4. **双端 60fps 性能与微信小程序原生适配**  
   - 严格继承 `src/index.css` 的 `:root` 微信胶囊变量（`--wx-capsule-right: 100px`、`--wx-capsule-top`）、国内零外链系统字体与 `--font-ipa` 音标栈；
   - 手机端叠加在 Three.js 3D 画布上的玻璃层统一遵循 **60fps 零回读原则**（`@media (max-width: 768px), (pointer: coarse)` 下关闭 `backdrop-filter` 改用高质感低透明暮光渐变 + `contain: layout style`）。

---

## 1. 暮光星紫护眼色板与 Design Tokens（`.starlight-app` 作用域）

> 所有女生宇宙专属变量以 `--sl-*` 命名并封装在 `.starlight-app` / `[data-universe="starlight"]` 内，与男生宇宙 `:root` 深蓝战术石板 **0 冲突**，并可实现 0ms 无闪烁双宇宙切换。

```css
/* ==========================================================================
   《星穹手账 · 梦想咖啡与时尚学院》STARLIGHT ATELIER — Girls' Universe Scoped Theme Tokens
   Palette: Eye-Friendly Twilight Starry-Plum + Lavender-Rose + Champagne Gold + Aurora Mint
   ========================================================================== */

.starlight-app,
[data-universe="starlight"] {
  /* === 1. Eye-Friendly Twilight-Plum Surfaces (Zero Glare, Zero Pure Black) === */
  --sl-bg-base: #151126;             /* 主画布：温柔暮光星紫 */
  --sl-bg-inset: #100c1e;            /* 内嵌卡槽/输入底色 */
  --sl-bg-surface: #1e1836;          /* 标准手账卡片底色 */
  --sl-bg-elevated: #292149;         /* 抬升态/选中态卡片 */
  --sl-bg-hover: #342a5c;            /* 悬停/轻按态 */
  --sl-glass: rgba(24, 18, 44, 0.76);
  --sl-glass-strong: rgba(22, 17, 40, 0.90);
  --sl-glass-mobile: rgba(21, 16, 38, 0.92); /* 手机端 60fps 替代 blur 的高质感暮光底 */

  /* === 2. Delicate Satin Borders === */
  --sl-border-hairline: rgba(216, 180, 254, 0.14);
  --sl-border-strong: rgba(244, 180, 212, 0.28);
  --sl-border-gold: rgba(246, 201, 103, 0.48);

  /* === 3. Warm Pearl-Cream Typography Hierarchy (WCAG AA/AAA) === */
  --sl-text-primary: #faf5ff;        /* 珍珠奶白（对比度 ~14.1:1，无冷白刺眼感） */
  --sl-text-secondary: #cbbde0;      /* 浅薰衣草灰（对比度 ~7.9:1） */
  --sl-text-muted: #9484b2;          /* 柔紫辅助信息（对比度 ~4.6:1） */
  --sl-text-ipa: #93e2ff;            /* 清澈冰天蓝 IPA 国际音标 */

  /* === 4. Signature Starlight Semantic Accents === */
  --sl-rose: #f472b6;                /* 主视觉柔玫瑰粉（按钮高光/心形/樱花） */
  --sl-rose-soft: #f9a8d4;
  --sl-rose-dim: rgba(244, 114, 182, 0.16);
  --sl-gold: #f6c967;                /* 香槟鎏金（星尘币/礼赞/90分认证） */
  --sl-gold-dim: rgba(246, 201, 103, 0.17);
  --sl-lavender: #c4b5fd;            /* 薰衣草星光（手账装饰/痛包衬底） */
  --sl-lavender-dim: rgba(196, 181, 253, 0.16);
  --sl-mint: #5eead4;                /* 极光薄荷（20分钟护眼/答对治愈反馈） */
  --sl-mint-dim: rgba(94, 234, 212, 0.15);
  --sl-honey: #f5b041;               /* 暖蜜琥珀（温柔校准错题，严禁用刺眼报警红！） */
  --sl-honey-dim: rgba(245, 176, 65, 0.16);
  --sl-coral: #fb7185;               /* 仅限 T6 绯夜蔷薇 & 邮戳装饰 */

  /* === 5. Soft Couture Radii & Shadows === */
  --sl-radius-sm: 10px;
  --sl-radius-md: 14px;
  --sl-radius-lg: 20px;
  --sl-radius-pill: 999px;
  --sl-shadow-card: 0 12px 30px rgba(9, 6, 22, 0.44), inset 0 1px 0 rgba(255, 245, 255, 0.08);
  --sl-shadow-drawer: 0 -10px 36px rgba(9, 6, 22, 0.58), inset 0 1px 0 rgba(244, 180, 212, 0.16);
  --sl-shadow-btn-rose: 0 3px 0 #a33872, 0 8px 18px rgba(244, 114, 182, 0.28);
  --sl-shadow-btn-gold: 0 3px 0 #9f7520, 0 8px 18px rgba(246, 201, 103, 0.26);

  /* === 6. Seamless Bridge for Shared Modals (DailyFullPlan / ExamTournament / Curriculum) === */
  --bg-base: var(--sl-bg-base);
  --bg-inset: var(--sl-bg-inset);
  --bg-surface: var(--sl-bg-surface);
  --bg-elevated: var(--sl-bg-elevated);
  --bg-panel-hover: var(--sl-bg-hover);
  --border-hairline: var(--sl-border-hairline);
  --border-strong: var(--sl-border-strong);
  --text-primary: var(--sl-text-primary);
  --text-secondary: var(--sl-text-secondary);
  --text-muted: var(--sl-text-muted);
  --text-ipa: var(--sl-text-ipa);
  --accent-amber: var(--sl-gold);
  --accent-emerald: #34d399;
  --accent-teal: var(--sl-mint);

  /* Ambient twilight gradient (calm, starry, zero harsh glare) */
  background-color: var(--sl-bg-base);
  background-image:
    radial-gradient(ellipse 80% 42% at 20% -8%, rgba(244, 114, 182, 0.11), transparent 62%),
    radial-gradient(ellipse 70% 44% at 85% 6%, rgba(196, 181, 253, 0.12), transparent 64%),
    linear-gradient(180deg, #1a1430 0%, #130f22 100%);
  color: var(--sl-text-primary);
  min-height: 100dvh;
}

/* 家长监控室在双宇宙中始终保持「冷静智库深蓝石板风」，强化家长权威信任感 */
.starlight-app .parent-surface {
  --bg-base: #0d131d;
  --bg-surface: #131b29;
  --bg-elevated: #1b2638;
  --border-hairline: rgba(148, 175, 212, 0.14);
  --border-strong: rgba(148, 175, 212, 0.24);
  --text-primary: #edf3fa;
  --text-secondary: #9fb0c6;
  --accent-amber: #e5a93c;
}
```

---

## 2. 3D 梦幻咖啡馆 & 萌宠主视口布局（`StarlightAtelierApp.tsx` + `StarlightScene3D.tsx`）

### 2.1 「≥ 55% 无遮挡 3D 视口」极简两锚点布局

```
┌─────────────────────────────────────────────────────────────┐
│ [八上·海淀 ▾] [◎ 4/6 🔥7]   [🏆战考] [⚙家长] [⚡战术] (胶囊区) │ ← 顶栏单行 ≤52px，右侧自动避让微信胶囊
│                                                             │
│                                                             │
│              ★ 居中 ≥ 55%~65% 纯净 3D 梦幻舞台 ★            │ ← 拱形窗外5城景 + 3D暖灯茶台 +
│             （0 堆叠横幅 · 0 广告弹窗 · 0 杂乱按钮）          │   3D高定礼裙展示人台 + 跳跃萌宠
│                                                             │
│  ┌──────────────────────────────┐                           │
│  │ 🐾 奶糖：“Today's vibes are  │                           │ ← 左下轻浮萌宠双语气泡（来自
│  │    immaculate! 拿下今天！” 🔊 │                           │   youthCultureDeck，最多 2 行）
│  └──────────────────────────────┘                           │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ [☕ 茶饮点单]  [🐱 萌宠明信片]  [🎵 星音应援]  [👗 换装痛包] │ │ ← 底部轻玻璃控台第 1 行（4 枚 ≥48px）
│ │  🌸 京都樱花茶馆 · 樱雨  │  ✦ 星尘币 2,480  │  [◎ 六维计划] │ │ ← 第 2 行极简状态细条（≤34px）
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 3D 舞台与 5 城 × 5 天气光影配色协同表（供 `@scene_3d_artist` 对齐）

为保证 `StarlightScene3D.tsx` 的 Three.js 画面与 `.starlight-*` 界面浑然一体，建议 5 座城市与 5 种治愈天气遵循以下低饱和柔和光影基准（移动端粒子总量严格限额 **≤ 180**，桌面 **≤ 360**）：

| 城市 ID (`StarlightCityId`) | 场景主调 | 窗外地标剪影（100% 原创无侵权） | 暖灯/环境色建议 (`Hex`) |
| --- | --- | --- | --- |
| `london_bookshop` 伦敦雨雾书店 | 奶油琥珀书屋 + 雾蓝窗外 | 钟塔剪影 + 暖黄复古书架灯 | 天穹 `#33415c` / 窗灯 `#f6c967` |
| `paris_patisserie` 巴黎塞纳甜品屋 | 玫瑰香槟茶歇 + 暮粉晚霞 | 优雅铁艺拱塔剪影 + 露台花栏 | 天穹 `#4c2e56` / 窗灯 `#f9a8d4` |
| `oxford_autumn` 牛津秋日学院 | 焦糖枫叶红木 + 学院尖塔 | 哥特尖顶书院剪影 + 落叶微光 | 天穹 `#46324d` / 窗灯 `#fbbf24` |
| `kyoto_sakura` 京都樱花茶馆 | 樱粉原木茶室 + 暮樱月光 | 飞檐木窗格子（无神社宗教符号）+ 樱枝 | 天穹 `#3a264a` / 窗灯 `#fbcfe8` |
| `aurora_glasshouse` 极光玻璃花房 | 冰蓝极光穹顶 + 暖光玻璃房 | 拱形星穹玻璃温室 + 流动极光带 | 天穹 `#1b294b` / 极光 `#5eead4` |

| 天气 ID (`StarlightWeatherId`) | 粒子表现（严格零每帧 GC 分配） |
| --- | --- |
| `warm_sun` 暖阳微尘 | 金色浮尘光斑缓慢上升（`#fde68a`，opacity `0.55`） |
| `sakura_rain` 樱花微雨 | 柔和椭圆花瓣斜向轻飘（`#fbcfe8` / `#f9a8d4`） |
| `golden_sunset` 琥珀晚霞 | 暖橘金辉光点横向漂浮（`#fdba74` / `#f6c967`） |
| `aurora_night` 星穹极光 | 2 层轻薄半透极光带顶点正弦轻摆 + 微星点（`#5eead4` / `#c4b5fd`） |
| `gentle_snow` 温柔初雪 | 柔白圆雪点轻盈缓降（`#f8fafc`，opacity `0.65`） |

### 2.3 主容器与控台可直接落地的 CSS（供 `@css_stylist` 复用）

```css
.starlight-stage-shell {
  position: relative;
  width: 100%;
  height: 100dvh;
  max-height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.starlight-canvas-host {
  position: absolute;
  inset: 0;
  z-index: 1;
}

/* 1. Single-Row Minimalist Top Bar (WeChat Capsule Safe!) */
.starlight-top-bar {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: max(10px, var(--safe-top)) 14px 8px;
  background: linear-gradient(180deg, rgba(21, 17, 38, 0.84) 0%, rgba(21, 17, 38, 0) 100%);
  pointer-events: none;
  contain: layout style;
}

.starlight-top-bar > * {
  pointer-events: auto;
}

.starlight-top-left,
.starlight-top-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.starlight-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 38px;
  padding: 5px 11px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-glass-strong);
  border: 1px solid var(--sl-border-strong);
  color: var(--sl-text-primary);
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 0.12s ease, border-color 0.16s ease, background 0.16s ease;
}

.starlight-pill-btn:hover {
  border-color: var(--sl-rose-soft);
  background: var(--sl-bg-elevated);
}

.starlight-pill-btn:active {
  transform: scale(0.96);
}

/* 2. Cute Floating Pet Bilingual Catchphrase Bubble */
.starlight-pet-bubble {
  position: absolute;
  left: 14px;
  bottom: calc(146px + var(--safe-bottom));
  z-index: 14;
  max-width: min(310px, calc(100% - 28px));
  padding: 9px 13px;
  border-radius: 16px 16px 16px 4px;
  background: var(--sl-glass-strong);
  border: 1px solid rgba(249, 168, 212, 0.36);
  box-shadow: var(--sl-shadow-card);
  color: var(--sl-text-primary);
  font-size: 12.8px;
  line-height: 1.45;
  backdrop-filter: blur(10px);
  contain: layout style;
  animation: starlightFloatIn 0.24s ease-out;
}

.starlight-pet-bubble-en {
  font-weight: 700;
  color: var(--sl-gold);
}

/* 3. Compact 2-Row Bottom Translucent Dock (Preserves >=55% 3D Viewport!) */
.starlight-bottom-dock {
  position: absolute;
  left: 50%;
  bottom: calc(10px + var(--safe-bottom));
  transform: translateX(-50%);
  width: min(760px, calc(100% - 20px));
  z-index: 18;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border-radius: var(--sl-radius-lg);
  background: var(--sl-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--sl-border-strong);
  box-shadow: var(--sl-shadow-card);
  contain: layout style;
}

.starlight-dock-actions {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.starlight-dock-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 54px;
  padding: 7px 4px;
  border-radius: var(--sl-radius-md);
  background: linear-gradient(165deg, rgba(44, 34, 78, 0.92) 0%, rgba(26, 20, 48, 0.96) 100%);
  border: 1px solid rgba(216, 180, 254, 0.22);
  color: var(--sl-text-primary);
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  touch-action: manipulation;
  transition: transform 0.1s ease, border-color 0.15s ease, background 0.15s ease;
}

.starlight-dock-btn:hover {
  border-color: var(--sl-rose-soft);
  transform: translateY(-1px);
}

.starlight-dock-btn:active {
  transform: scale(0.96) translateY(1px);
}

.starlight-dock-btn.primary-concert {
  border-color: rgba(246, 201, 103, 0.56);
  background: linear-gradient(155deg, rgba(84, 52, 92, 0.85) 0%, rgba(34, 24, 62, 0.96) 100%);
}

.starlight-dock-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 4px 0;
  font-size: 11.5px;
  color: var(--sl-text-secondary);
}

@keyframes starlightFloatIn {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}
```

---

## 3. 7 阶高定礼裙稀有度光效体系（对齐 `starlightCatalog.ts` 24 套原创服饰）

与男生宇宙 7 阶军械稀有度形成镜像对等荣誉感，但造型语言采用**星芒柔光绸缎边框 + 右上星标 `✦`**；**T7「星穹圣光礼裙」**严格绑定真实学习里程碑与 90 分战考成就，零氪可凭硬核实力解锁！

### 3.1 7 阶高定品阶色表

| 阶数 | CSS 类名 | 中文品阶 | 主题色 Hex | 边框 / 柔光质感 | 动效策略 |
| --- | --- | --- | --- | --- | --- |
| T1 | `.starlight-tier-1` | 素雅日常 · 珠白 | `#cbd5e1` | 柔雾珠光边 `rgba(203,213,225,0.32)` | 静止 |
| T2 | `.starlight-tier-2` | 清新茶语 · 奶绿 | `#6ee7b7` | 薄荷柔边 + `0 0 10px rgba(110,231,183,0.20)` | 静止 |
| T3 | `.starlight-tier-3` | 晴空漫游 · 冰蓝 | `#7dd3fc` | 天蓝纱边 + `0 0 12px rgba(125,211,252,0.26)` | 静止 |
| T4 | `.starlight-tier-4` | 薰衣草梦 · 柔紫 | `#c4b5fd` | 梦紫绸边 + `0 0 14px rgba(196,181,253,0.32)` | 选中微光 |
| T5 | `.starlight-tier-5` | 鎏金礼赞 · 香槟金 | `#fcd34d` | 鎏金细边 + `0 0 16px rgba(252,211,77,0.34)` | 选中微光 |
| T6 | `.starlight-tier-6` | 绯夜蔷薇 · 丝绒红 | `#fb7185` | 蔷薇丝绒边 + `0 0 18px rgba(251,113,133,0.40)` | 柔光 |
| **T7** | **`.starlight-tier-7`** | **星穹圣光礼裙 · 典藏** | **晨曦圣金 `#fef08a` / 绯夜极光 `#f9a8d4`** | **双态星穹幻彩边（`starlight-couture-dawn` 晨曦星羽 / `starlight-couture-rose` 绯夜玫瑰）+ 缓速丝缎流光** | **4.0s GPU `transform` 流光** |

### 3.2 7 阶礼裙与 T7「星穹圣光礼裙」CSS

```css
.starlight-couture-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 11px 12px;
  border-radius: var(--sl-radius-md);
  background: var(--sl-tier-bg, rgba(30, 24, 54, 0.92));
  border: 1.5px solid var(--sl-tier-border, rgba(203, 213, 225, 0.28));
  border-top: 3px solid var(--sl-tier-color, #cbd5e1);
  box-shadow: var(--sl-tier-glow, none);
  text-align: left;
  transition: transform 0.12s ease, border-color 0.16s ease;
  overflow: hidden;
}

.starlight-couture-card:active {
  transform: scale(0.97);
}

.starlight-tier-1 { --sl-tier-color: #cbd5e1; --sl-tier-border: rgba(203,213,225,0.30); --sl-tier-bg: rgba(30,24,54,0.90); --sl-tier-glow: none; }
.starlight-tier-2 { --sl-tier-color: #6ee7b7; --sl-tier-border: rgba(110,231,183,0.38); --sl-tier-bg: linear-gradient(155deg, rgba(24,62,64,0.48), rgba(26,20,48,0.94)); --sl-tier-glow: 0 0 10px rgba(110,231,183,0.18); }
.starlight-tier-3 { --sl-tier-color: #7dd3fc; --sl-tier-border: rgba(125,211,252,0.42); --sl-tier-bg: linear-gradient(155deg, rgba(24,52,82,0.50), rgba(26,20,48,0.94)); --sl-tier-glow: 0 0 12px rgba(125,211,252,0.22); }
.starlight-tier-4 { --sl-tier-color: #c4b5fd; --sl-tier-border: rgba(196,181,253,0.46); --sl-tier-bg: linear-gradient(155deg, rgba(64,42,102,0.54), rgba(26,20,48,0.94)); --sl-tier-glow: 0 0 14px rgba(196,181,253,0.28); }
.starlight-tier-5 { --sl-tier-color: #fcd34d; --sl-tier-border: rgba(252,211,77,0.52);  --sl-tier-bg: linear-gradient(155deg, rgba(92,64,28,0.48), rgba(28,21,48,0.94)); --sl-tier-glow: 0 0 16px rgba(252,211,77,0.30); }
.starlight-tier-6 { --sl-tier-color: #fb7185; --sl-tier-border: rgba(251,113,133,0.56); --sl-tier-bg: linear-gradient(155deg, rgba(102,28,54,0.54), rgba(28,19,44,0.95)); --sl-tier-glow: 0 0 18px rgba(251,113,133,0.36); }

/* Tier 7: 「星穹圣光礼裙」— 晨曦星羽 & 绯夜玫瑰双态流光 */
.starlight-tier-7,
.starlight-couture-dawn {
  --sl-tier-color: #fef08a;
  --sl-tier-border: rgba(254, 240, 138, 0.82);
  --sl-tier-bg: linear-gradient(135deg, rgba(254, 240, 138, 0.24) 0%, rgba(249, 168, 212, 0.22) 50%, rgba(147, 197, 253, 0.22) 100%);
  --sl-tier-glow: 0 0 22px rgba(254, 240, 138, 0.36), inset 0 1px 0 rgba(255, 251, 235, 0.45);
}

.starlight-couture-rose {
  --sl-tier-color: #f9a8d4;
  --sl-tier-border: rgba(249, 168, 212, 0.82);
  --sl-tier-bg: linear-gradient(135deg, rgba(251, 113, 133, 0.28) 0%, rgba(246, 201, 103, 0.24) 52%, rgba(167, 139, 250, 0.24) 100%);
  --sl-tier-glow: 0 0 22px rgba(244, 114, 182, 0.40), inset 0 1px 0 rgba(253, 242, 248, 0.42);
}

.starlight-tier-7::after,
.starlight-couture-dawn::after,
.starlight-couture-rose::after {
  content: '';
  position: absolute;
  inset: -45% -85%;
  background: linear-gradient(112deg, transparent 36%, rgba(255, 250, 235, 0.26) 50%, transparent 64%);
  transform: translateX(-65%);
  animation: starlightCoutureSheen 4.0s ease-in-out infinite;
  pointer-events: none;
}

@keyframes starlightCoutureSheen {
  0%, 100% { transform: translateX(-65%); }
  50%      { transform: translateX(65%); }
}

@media (prefers-reduced-motion: reduce) {
  .starlight-tier-7::after,
  .starlight-couture-dawn::after,
  .starlight-couture-rose::after {
    animation: none;
    display: none;
  }
}
```

---

## 4. 痛包（Ita-Bag）透明展示窗与谷子展示柜规范（`StarlightWardrobeItaBag.tsx`）

> 精准复刻中国 Z 世代/中小学生喜爱的**「谷子痛包」仪式感**（纯 CSS 透明 PVC 展示窗 + 菱格珠光衬底 + 6 个可自由别上/取下的徽章位），100% 原创图案与图标，配 `STARLIGHT_SFX.badgePinClick()` 拟真金属别针咔嗒声！

### 4.1 抽屉高度与 3 子 Tab 架构

- **抽屉容器 `.starlight-drawer`**：桌面 `max-height: 60%`，手机 `max-height: 58dvh`（确保上方留出 ≥42% 实时预览 3D 换装人台与萌宠状态！）。
- **3 个紧凑子 Tab（`.starlight-subtabs`，每个按钮 `min-height: 40px`）**：
  1. `👗 高定换装 (24)` — 品类筛选胶囊（全部 / 礼裙 / 发型 / 配饰）+ 2 列（手机）/ 3 列（桌面）7 阶礼裙卡片；
  2. `🎒 痛包与谷子柜 (18)` — 上半区：**星穹痛包 6 格透明展示窗（3×2）**；下半区：已解锁/待解锁原创谷子托盘（吧唧 / 立牌 / 镭射透卡 / 挂件），点击即可“别上/取下”；
  3. `🐾 萌宠与场景` — 8 只萌宠卡片（展示旅行城市与亲密度）+ 5 座世界城市 + 5 种治愈天气横向快切条。

### 4.2 痛包透明窗与 4 类谷子形态 CSS

```css
.starlight-drawer {
  position: fixed;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: min(860px, 100%);
  max-height: min(62dvh, 560px);
  z-index: 80;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px calc(14px + var(--safe-bottom));
  border-radius: 22px 22px 0 0;
  background: var(--sl-glass-strong);
  backdrop-filter: blur(14px);
  border-top: 1.5px solid var(--sl-border-strong);
  box-shadow: var(--sl-shadow-drawer);
  overflow: hidden;
  contain: layout style;
}

.starlight-drawer-handle {
  width: 40px;
  height: 4px;
  margin: 0 auto 2px;
  border-radius: 99px;
  background: rgba(216, 180, 254, 0.36);
}

/* Ita-Bag Outer Tote Frame */
.starlight-itabag-frame {
  position: relative;
  padding: 12px;
  border-radius: 18px;
  background: linear-gradient(155deg, #2e214c 0%, #201638 100%);
  border: 2px solid rgba(249, 168, 212, 0.46);
  box-shadow: 0 10px 26px rgba(8, 5, 20, 0.45), inset 0 1px 0 rgba(255, 240, 250, 0.16);
}

.starlight-itabag-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--sl-rose-soft);
}

/* Clear PVC Vinyl Showcase Window with Subtle Gloss Reflection */
.starlight-itabag-window {
  position: relative;
  padding: 12px;
  border-radius: 14px;
  background-color: #19132d;
  background-image:
    radial-gradient(circle at 2px 2px, rgba(216, 180, 254, 0.12) 1px, transparent 0);
  background-size: 14px 14px; /* 痛包经典细网扎板质感 */
  border: 1.5px dashed rgba(249, 168, 212, 0.42);
  overflow: hidden;
}

.starlight-itabag-window::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    126deg,
    rgba(255, 255, 255, 0.13) 0%,
    rgba(255, 255, 255, 0.03) 26%,
    transparent 44%,
    rgba(249, 168, 212, 0.05) 100%
  );
  pointer-events: none;
}

/* 6-Slot Interactive Pin Grid (3x2 on mobile & desktop, >=68px touch targets) */
.starlight-itabag-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.starlight-pin-slot {
  position: relative;
  min-height: 78px;
  padding: 8px 6px;
  border-radius: 14px;
  background: rgba(16, 12, 30, 0.56);
  border: 1px dashed rgba(196, 181, 253, 0.34);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--sl-text-muted);
  font-size: 11px;
  touch-action: manipulation;
  transition: transform 0.12s ease, border-color 0.15s ease;
}

.starlight-pin-slot.filled {
  border-style: solid;
  border-color: rgba(246, 201, 103, 0.56);
  background: rgba(38, 29, 68, 0.78);
  color: var(--sl-text-primary);
  animation: starlightPinSnap 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 4 Distinct Goods Silhouettes */
.starlight-goods-emblem {
  width: 40px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  position: relative;
}

/* 吧唧徽章：圆金属马口铁徽章 + 高光点 */
.starlight-goods-emblem.goods-badge {
  border-radius: 50%;
  background: radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.35), rgba(244, 114, 182, 0.24) 55%, rgba(30, 24, 54, 0.9) 100%);
  border: 2px solid rgba(246, 201, 103, 0.78);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.36);
}

/* 亚克力立牌：透明水晶立边 + 底座投影 */
.starlight-goods-emblem.goods-standee {
  border-radius: 9px 9px 4px 4px;
  background: linear-gradient(160deg, rgba(196, 181, 253, 0.28), rgba(255, 255, 255, 0.12));
  border: 1.5px solid rgba(255, 255, 255, 0.52);
  box-shadow: 0 4px 0 rgba(249, 168, 212, 0.45);
}

/* 镭射透卡：竖卡幻彩折射边 */
.starlight-goods-emblem.goods-holocard {
  width: 34px;
  height: 44px;
  border-radius: 7px;
  background: linear-gradient(135deg, rgba(125, 211, 252, 0.30), rgba(249, 168, 212, 0.28), rgba(254, 240, 138, 0.28));
  border: 1.5px solid rgba(254, 240, 138, 0.68);
}

/* 星光挂件：柔菱形吊坠 */
.starlight-goods-emblem.goods-charm {
  border-radius: 12px;
  background: linear-gradient(145deg, rgba(94, 234, 212, 0.24), rgba(196, 181, 253, 0.28));
  border: 1.5px solid rgba(94, 234, 212, 0.62);
}

@keyframes starlightPinSnap {
  0%   { transform: scale(0.84); }
  65%  { transform: scale(1.06); }
  100% { transform: scale(1); }
}
```

---

## 5. 三大趣味学习弹窗与温柔纠错规范（`StarlightPlayModals.tsx`）

所有学习任务均支持**零打字 4 选 1**、中译英默写前静音、以及家长开关控制的口语跟读（带一键静音四选一退路）。

### 5.1 三大核心玩法视觉语言区分

| 模式 ID | 顶部视觉母题 | 核心学习体验设计 | 完成即时正反馈 |
| --- | --- | --- | --- |
| `cafe_order` **国际茶饮点单台** | 顶部奶油手写风点单票据（`.starlight-order-ticket`）+ 英文甜度冰度标签（`half sugar` / `less ice` / `oat milk`）+ 实时着色奶茶杯预览 | 听/读点单需求 → 4 选 1 选出正确英文词汇/句型（严格绑定当前 K1–K12 单元词库） | `teaShakePour()` 摇茶音效 + 3D 奶茶杯换色 + `+星尘币` |
| `pet_postcard` **萌宠名校明信片** | 粉蓝航空信封边框（`.starlight-postcard-frame`）+ 顶部邮票角 + 16px/1.85 零疲劳英文阅读排版 + `--font-ipa` 音标 | 阅读萌宠从牛津/剑桥/伦敦/京都寄回的双语明信片 → 完成阅读理解/完形/语法 4 选 1 | `postcardStamp()` 火漆印章盖章动效 + 萌宠爱心 + 收藏明信片 |
| `nova_concert` **星音社应援舞台** | 极光玫瑰音浪头条 + **90 分战考晋级认证徽章**（直接关联 `ExamTournamentModal` 阶段赛）+ 应援棒连击计数 | 流行乐词句/语法/可选跟读 4 选 1 应援挑战（附一键 `🔇 静音四选一` 保护社恐或公共场合学习） | `concertBeatChime(combo)` 五声音阶和弦 + 谷子吧唧解锁 |

### 5.2 尊严保护型「星光偏差 · 温柔校准」错题卡（严禁报警红！）

与男生宇宙 `.quiz-hold-banner` 心理学内核 100% 一致，视觉切换为**暮光星紫 + 暖蜜琥珀校准左条**：

```css
.starlight-order-ticket {
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(150deg, rgba(46, 35, 76, 0.94), rgba(26, 20, 48, 0.98));
  border: 1px dashed rgba(246, 201, 103, 0.48);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.starlight-postcard-frame {
  padding: 14px 16px;
  border-radius: 14px;
  background: #1b1532;
  border: 1px solid rgba(249, 168, 212, 0.34);
  border-top: 4px solid transparent;
  background-image:
    linear-gradient(#1b1532, #1b1532),
    repeating-linear-gradient(135deg, #f472b6 0 10px, #1b1532 10px 16px, #7dd3fc 16px 26px, #1b1532 26px 32px);
  background-origin: border-box;
  background-clip: padding-box, border-box;
  font-size: 15.5px;
  line-height: 1.85;
  color: var(--sl-text-primary);
}

.starlight-option-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 11px 14px;
  border-radius: 12px;
  background: rgba(30, 24, 54, 0.92);
  border: 1.5px solid rgba(216, 180, 254, 0.24);
  color: var(--sl-text-primary);
  font-size: 14.5px;
  font-weight: 600;
  text-align: left;
  touch-action: manipulation;
  transition: transform 0.1s ease, border-color 0.14s ease, background 0.14s ease;
}

.starlight-option-btn:hover:not(:disabled) {
  border-color: var(--sl-rose-soft);
  background: var(--sl-bg-elevated);
}

.starlight-option-btn.correct {
  background: rgba(94, 234, 212, 0.16);
  border-color: var(--sl-mint);
  color: #ccfbf1;
}

.starlight-option-btn.calibrate {
  background: rgba(245, 176, 65, 0.16);
  border-color: var(--sl-honey);
  color: #fef3c7;
}

/* Gentle Dignity-Protecting Calibration Banner (Zero Shaming Red!) */
.starlight-calibration-banner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(38, 28, 66, 0.96) 0%, rgba(25, 19, 46, 0.98) 100%);
  border: 1px solid rgba(245, 176, 65, 0.50);
  box-shadow: inset 4px 0 0 var(--sl-honey), 0 10px 26px rgba(9, 6, 22, 0.45);
  color: var(--sl-text-primary);
  font-size: 13.5px;
  line-height: 1.58;
}

.starlight-calibration-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-weight: 800;
  color: #fde68a;
}

.starlight-calibration-confirm {
  width: 100%;
  min-height: 46px;
  padding: 10px 18px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f472b6 0%, #f6c967 100%);
  color: #1a1128;
  font-weight: 900;
  font-size: 14.5px;
  box-shadow: var(--sl-shadow-btn-rose);
  touch-action: manipulation;
}
```

> 视听协同（对齐 `starlightSound.ts` #126）：按钮轻点配合 `STARLIGHT_SFX.softTap()`，错题温柔校准卡片弹入配合 `STARLIGHT_SFX.gentleCalibrate()`，点单完成/盖章/换装/别徽章分别触发 `teaShakePour()`、`postcardStamp()`、`coutureSparkle()`、`badgePinClick()`。

---

## 6. 双宇宙一键切换器与分龄视觉适配（K1–K12 全学段）

### 6.1 双宇宙切换体验（无刻板印象，进度 100% 互通）

1. **`LoginGate` 注册/登录页双宇宙入口**：
   - 并列提供两张同等精致度的卡片（手机端 2 列紧凑或上下卡片，每张 `min-height: 76px`）：
     - **⚡ 苍穹行动 · 战术词域**（`APEX LEXICON` · 深蓝石板 + 琥珀金属切角 · 3D 靶场与创意枪械）
     - **✨ 星穹手账 · 梦想咖啡与时尚学院**（`STARLIGHT ATELIER` · 暮光星紫 + 柔玫瑰鎏金 · 3D 梦幻咖啡馆、高定换装与萌宠痛包）
   - 底部统一说明：`两套世界 100% 共享同一份单词/语法进度、31省教材与 90 分战考证书，随时一键切换！`
2. **游戏内顶栏 1 键传送胶囊（`.universe-switcher-pill`）**：
   - 在《星穹手账 · 梦想咖啡与时尚学院》内显示 `⚡ 切换战术宇宙`（深蓝琥珀渐变边）；
   - 在《苍穹行动 · 战术词域》内显示 `✨ 切换星穹手账`（暮光玫瑰渐变边）；
   - 点击 0ms 无损切换渲染树，保持当前登录账号、年级、今日 6 维进度与战考状态完全不断档。

```css
.universe-switcher-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 36px;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 0.12s ease, filter 0.15s ease;
}

.universe-switcher-pill.to-tactical {
  background: linear-gradient(135deg, rgba(19, 32, 52, 0.94), rgba(32, 46, 70, 0.94));
  border: 1px solid rgba(229, 169, 60, 0.62);
  color: #fde68a;
}

.universe-switcher-pill.to-starlight {
  background: linear-gradient(135deg, rgba(46, 28, 78, 0.94), rgba(74, 34, 72, 0.94));
  border: 1px solid rgba(249, 168, 212, 0.65);
  color: #fbcfe8;
}

.universe-switcher-pill:active {
  transform: scale(0.95);
}
```

### 6.2 分龄段视觉与排版微调（`[data-age-band]`，对齐 `youthCultureDeck.ts`）

通过 `getAgeBandFromGrade(grade)` 在容器挂载 `data-age-band="k1_3" | "k4_6" | "k7_9" | "k10_12"`，精准拿捏不同学段审美，彻底避免“给初高中生看低幼界面”或“给低年级字太小”：

| 学段 (`data-age-band`) | 圆角与字号调整 | 流行文化气泡风格（来自 `youthCultureDeck.ts`） |
| --- | --- | --- |
| `k1_3`（小学 1–3 年级） | `--sl-radius-md: 18px`，题目字号 `16.5px`，图标放大 `+2px` | 软萌童趣双语鼓励 + 大号贴纸感表情 |
| `k4_6`（小学 4–6 年级） | `--sl-radius-md: 15px`，题目字号 `15.5px` | 校园流行搭子语录 + 奶茶/萌宠互动气泡 |
| `k7_9`（初中 7–9 年级） | `--sl-radius-md: 13px`，题目字号 `15px`，更清透细金边 | 轻潮手账美学 + 酷飒双语口头禅（含金量/情绪价值/拿捏） |
| `k10_12`（高中 10–12 年级） | `--sl-radius-md: 10px`，长文行高 `1.9`，突出 `--font-ipa` | 轻奢杂志手账质感 + 高级英文表达与国际高中/高考冲刺节奏 |

```css
.starlight-app[data-age-band="k1_3"]   { --sl-radius-md: 18px; --sl-radius-lg: 24px; font-size: 16px; }
.starlight-app[data-age-band="k4_6"]   { --sl-radius-md: 15px; --sl-radius-lg: 20px; font-size: 15.5px; }
.starlight-app[data-age-band="k7_9"]   { --sl-radius-md: 13px; --sl-radius-lg: 18px; font-size: 15px; }
.starlight-app[data-age-band="k10_12"] { --sl-radius-md: 10px; --sl-radius-lg: 14px; font-size: 15px; }
```

---

## 7. 微信小程序胶囊避让、≥44px 触控人体工学与 60fps 性能红线

### 7.1 微信小程序胶囊避让（直接复用全局 `--wx-capsule-*`）

```css
:root[data-platform="wechat_mp"] .starlight-top-bar {
  padding-top: max(8px, var(--wx-capsule-top));
  padding-right: calc(var(--wx-capsule-right) + 8px);
}

:root[data-platform="wechat_mp"] .starlight-play-backdrop {
  padding-top: max(16px, calc(var(--wx-capsule-top) + var(--wx-capsule-height) + 8px));
}
```

### 7.2 移动端（375–430px）触控热区 & 60fps WebGL 零模糊回读保护

```css
@media (max-width: 768px), (pointer: coarse) {
  /* 60fps Mobile WebGL Guard: disable expensive per-frame backdrop-filter over Three.js canvas */
  .starlight-top-bar,
  .starlight-bottom-dock,
  .starlight-pet-bubble,
  .starlight-drawer,
  .starlight-pill-btn {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .starlight-bottom-dock,
  .starlight-pet-bubble,
  .starlight-drawer {
    background: var(--sl-glass-mobile);
    contain: layout style;
  }

  /* >=44px Mobile Touch Ergonomics */
  .starlight-pill-btn,
  .universe-switcher-pill {
    min-height: 40px;
    padding: 6px 10px;
    font-size: 11.5px;
  }

  .starlight-dock-btn {
    min-height: 52px;
    font-size: 11px;
    padding: 6px 3px;
  }

  .starlight-pin-slot {
    min-height: 74px;
  }

  .starlight-option-btn,
  .starlight-calibration-confirm {
    min-height: 48px;
  }

  .starlight-pet-bubble {
    bottom: calc(138px + var(--safe-bottom));
    font-size: 12px;
    padding: 8px 11px;
  }
}

/* Smartphone Landscape (e.g. 844x390) */
@media (max-height: 520px) and (max-width: 960px) {
  .starlight-bottom-dock {
    padding: 6px 8px;
    gap: 4px;
  }
  .starlight-dock-btn {
    flex-direction: row;
    min-height: 40px;
    padding: 4px 8px;
    gap: 5px;
  }
  .starlight-pet-bubble {
    bottom: calc(92px + var(--safe-bottom));
    max-width: 260px;
  }
}
```

---

## 8. 团队交接类名字典（Zero-Collision Class Contract）

| 组件 / 工程师 | 建议使用的核心 `.starlight-*` 类名 |
| --- | --- |
| `@miniprogram_architect` (`StarlightAtelierApp.tsx`) | `.starlight-app`, `.starlight-stage-shell`, `.starlight-canvas-host`, `.starlight-top-bar`, `.starlight-top-left`, `.starlight-top-right`, `.starlight-pill-btn`, `.universe-switcher-pill.to-tactical`, `.starlight-pet-bubble`, `.starlight-bottom-dock`, `.starlight-dock-actions`, `.starlight-dock-btn`, `.starlight-dock-status` |
| `@enemy_3d_artist` (`StarlightWardrobeItaBag.tsx`) | `.starlight-drawer`, `.starlight-drawer-handle`, `.starlight-couture-card`, `.starlight-tier-1` ~ `.starlight-tier-7`, `.starlight-couture-dawn`, `.starlight-couture-rose`, `.starlight-itabag-frame`, `.starlight-itabag-window`, `.starlight-itabag-grid`, `.starlight-pin-slot`, `.starlight-goods-emblem` (`.goods-badge` / `.goods-standee` / `.goods-holocard` / `.goods-charm`) |
| `@parent_and_study_ui` (`StarlightPlayModals.tsx`) | `.starlight-play-backdrop`, `.starlight-order-ticket`, `.starlight-postcard-frame`, `.starlight-option-btn` (`.correct` / `.calibrate`), `.starlight-calibration-banner`, `.starlight-calibration-title`, `.starlight-calibration-confirm`, `.ipa-badge`, `.syllable-strip` |
| `@css_stylist` (`src/index.css`) | 在文件末尾独立新增 `/* === STARLIGHT ATELIER (Girls' Universe) === */` 分区，完整落盘第 1–7 节 CSS，严禁覆盖现有男生宇宙类名。 |
