# Flagship UI v13 — 全站跨代视觉重塑设计系统规范（Web 双宇宙 + 微信小程序瓷白编辑风）

> **文档归属**：`@lead_designer`（结合 `@qa_visual_ux` 17 张基线实拍图 + 十大病根审片 `#295` 联合定稿）  
> **视觉目标**：彻底告别“AI 页游 / 开发者原型感”，实现肉眼可见的跨代美学跃升——  
> - **男生战术版（Web）**：*Delta Force × Valorant × Apple Pro* — 90/8/2 哑光碳黑精密军工风  
> - **微信小程序原生端（`miniprogram/`）**：*微信读书 × 墨墨背单词 × Apple Health* — 温润瓷白编辑风（Porcelain Editorial Light UI）  
> - **女生版《星穹手账》**：*Ladurée × Vogue Atelier* — 暖香槟象牙白丝绸 & 玫瑰金杂志风  
> - **家长中心 & 学习实验室**：*Apple Screen Time × Linear* — 零套娃冷静数据面板 & 键帽级答题卡

---

## 0. 核心律令与十大病根精准清剿总表

### 0.1 90 / 8 / 2 高级克制配色律（v13 铁律）
- **90% 建筑级中性基底**：哑光碳黑（Web 男生）、温润瓷白（小程序）、暖珍珠象牙丝绸（女生星穹）——大面积克制留白，绝不让背景与装饰边框抢走焦点。
- **8% 精密结构与排版**：`1px` 极细半透分隔线 + 清晰字阶对比 + 统一 `1.5px` 描边几何 SVG 图标（`UiIcons.tsx`）。
- **2% 唯一主强调色**：每屏**最多只允许 1 枚实心主 CTA**（男生：拉丝香槟战术金 `#E2B86B`；小程序：克制靛蓝 `#2563EB`；女生：玫瑰香槟金 `#C86D88` / `#C48F45`）。其余次级按钮/标签一律降噪为中性暗石墨或素白描边，彻底消灭“同屏 16 色霓虹彩虹框”与“5 个亮黄按钮互打”！

### 0.2 不可破坏的 6 条硬不变量（Hard Invariants）
1. **手机端 `0` `backdrop-filter` 模糊**：`@media (max-width: 768px), (pointer: coarse)` 下强制 `-webkit-backdrop-filter: none; backdrop-filter: none;`（保 60fps 微信/移动端 WebGL）。
2. **高屏 `4px` 全面屏零黑边**：严禁破坏 `.range3d-stage-shell:not(.roam3d-shell)` 的 `height: calc(100dvh - 122px - env(safe-area-inset-bottom))`。
3. **儿童端 `0` 考试/学校词**：保持 `v10` 全游戏化暗学文案（家长 PIN 面板内保留完整学情透明度）。
4. **`0` 第三方 IP**：无真实枪械/动漫/奶茶/明星商标。
5. **微信小程序 `v12` 合规态 100% 完好**：`reviewSafeFreeMode`、0 枪械、0 随机盲盒、0 假支付、0 iOS 外链导流、`<privacy-popup />` 全部保持原样。
6. **全站 DOM `#id` 100% 零改动**：确保自动化与视觉对比脚本零回归。

### 0.3 十大病根（`#295`）→ v13 手术级解法映射

| # | 病根（`#295` 实锤） | v13 根治方案 | 主责角色 |
| --- | --- | --- | --- |
| 1 | 同屏 16–17 色霓虹边框 + 双亮黄按钮互打（`v13b_04/06/13`） | 严格 90/8/2：次级胶囊/未激活关点全中性碳黑化 + `6px` 微点提示；每屏仅留 1 枚香槟金主 CTA | `@css_stylist`, `@investigator`, `@parent_and_study_ui` |
| 2 | 系统 Emoji 杂烩 `🔫🚀🔴🔥✨☕📒`（`v13b_01/06/08/14` + MP） | 新建 `src/components/UiIcons.tsx`（统一 `1.5px` 描边 SVG）；MP 改纯 CSS 几何徽章 | 全员（`@parent_and_study_ui` 先建库） |
| 3 | `LoginGate` 11 层窄长黑盒溢出滚动条（`v13b_01~03`） | 桌面改 860px 不对称双栏大片布局（0 滚动条）；去亮黄双 Tab 改极简分段器；精简演示号为单行紧条 | `@investigator`, `@css_stylist` |
| 4 | 二级学习页 4 层黑盒套娃 + 手机前 65% 被选择器占死（`v13b_09~12`） | 压平为 2 层色调平面；手机端战区改单行横滑（`40px`）；全站 4 选 1 升级独立 `A/B/C/D` 键帽卡 | `@feedback_fixer`, `@css_stylist` |
| 5 | 家长中心 Bootstrap 3 模板感 + 四色撞色 KPI（`v13b_16~17`） | 升级 Apple Screen Time / Linear 风格：无框下划线导航 + 统一骨白 `32px` KPI + 双栏冷静洞察卡 | `@parent_and_study_ui`, `@css_stylist` |
| 6 | 微信小程序黑底发光页游套壳感（`miniprogram/`） | 彻底换血为**瓷白编辑风（`#F6F7FB` + `#FFFFFF` 浮雕卡 + `#0F172A` 深墨 + `#2563EB` 靛蓝）** | `@miniprogram_architect` |
| 7 | 女生版脏暗紫黑块贴在粉白 3D 咖啡馆上 + 手机顶栏断两行（`v13b_14~15`） | 升级**暖香槟象牙丝绸玻璃（`rgba(255,251,248,0.92)` + 深梅墨字 `#2B1E34` + 玫瑰金细边）** + 单行顶栏 | `@scene_3d_artist`, `@css_stylist` |
| 8 | 按钮圆角/切角/高饱和色规范分裂 | 统一 3 阶圆角（`6px / 10px / 14px`）+ 3 阶按钮语义（Primary 香槟金 / Secondary 石墨 / Ghost 细边） | `@css_stylist` |
| 9 | 手机端 `K41… Lv.2` 截断（`v13b_05`）+ `tts-fallback-toast` 遮挡选项 3/4（`v13b_07`） | 手机端 `<=410px` 右半格精简 `+42%` 保证 `K416-GHOST` 完整显示；`.tts-fallback-toast` 迁至顶部安全区 `top: calc(148px + env(safe-area-inset-top))` | `@css_stylist`, `@investigator` |
| 10 | 军械库 7 个报错红胶囊 + 密文突围 9 张同质黑卡拥挤（`v13b_06/11`） | 解锁条件改极简中性碳灰微进度点；9 战区引入推荐主卡高亮 + 次卡降噪留白 | `@investigator`, `@feedback_fixer`, `@css_stylist` |

---

## 1. 全站清剿 Emoji：统一 `1.5px` 几何矢量图标库（`src/components/UiIcons.tsx`）

> **`@parent_and_study_ui` 在 Wave 2 最先落盘此文件**，供所有组件按需导入，**彻底替代导航栏、按钮、卡片标题、标签、登录页、抽卡台与女生版中的系统 Emoji**（仅允许保留纯文字/数据里的国旗或零散内容型表情，**UI 控件与标题 0 Emoji**）。

### 1.1 组件接口与规范
```tsx
export interface UiIconProps {
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}
// 统一基准：viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'}
// strokeWidth={strokeWidth ?? 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
```

### 1.2 必建 24 枚自定义几何 SVG 图标目录

| 导出组件名 | 替代的廉价 Emoji | 几何造型要点 | 主要使用处 |
| --- | --- | --- | --- |
| `IconBolt` | `⚡` | 锐利折线闪电 | 战术宇宙标识、战力、极速切换 |
| `IconStarlight` | `✨` `✦` `🌟` | 四芒精密星徽 + 微点 | 星穹手账、典藏、空投亮点 |
| `IconRocketLaunch` | `🚀` | 极简流线舱体矢量 | 免登录体验、快速启航 |
| `IconGlobe` | `🌐` | 经纬细线地球 | 海外版入口、多语言 |
| `IconKey` | `🔑` | 几何六角密匙 | 星穹密匙、解锁入口 |
| `IconCardDeck` | `🎴` `🃏` | 错位双卡轮廓 + 中心星菱 | 空投抽卡、王牌图鉴 |
| `IconCrown` | `👑` | 三峰几何王冠 | 典藏 EX、段位晋升 |
| `IconShield` | `🛡️` | 切角护盾 + 中心对勾 | 家长保护、合规承诺、暗影悬赏 |
| `IconCrosshair` | `🎯` | 外圈四向刻度准星 | 靶场、空降、任务锁敌 |
| `IconFlame` | `🔥` | 简约单笔火焰弧 | 连续打卡、连杀超频 |
| `IconDiamond` | `💎` | 菱面切角晶体 | 钻石材料、稀有度 |
| `IconOrbCore` | `🔴` `🟠` | 双环同心能量核 | 赤能材料、能源核 |
| `IconTrophy` | `🏆` | 极简奖杯轮廓 | 赛季闯关、星途、成就 |
| `IconCrate` | `📦` `🎁` | 立体等轴补给箱 | 战术补给、家长空投 |
| `IconRifle` | `🔫` | 极简直线战术步枪剪影 | 突击步枪分类（彻底消灭黄水枪！） |
| `IconSmg` | `⚡` | 紧凑冲锋枪剪影 | 冲锋枪分类 |
| `IconShotgun` | `💥` | 宽口径霰弹轮廓 | 霰弹枪分类 |
| `IconSniper` | `🔭` | 高倍十字瞄准镜 | 狙击/精准射手分类 |
| `IconBow` | `🏹` | 复合弓弦矢量 | 实验特战/复合弓分类 |
| `IconCoffee` | `☕` | 暖杯 + 双缕微烟 | 星穹国际茶饮点单 |
| `IconPostcard` | `💌` `📒` | 信封邮票角轮廓 | 萌宠明信片、学习打卡本 |
| `IconMusicWave` | `🎵` | 3 柱音律均衡器 | 星音社应援舞台 |
| `IconCouture` | `👗` | 极简高定礼裙裙摆线条 | 高定换装 |
| `IconItaBag` | `🎒` `🐾` | 透明视窗手提包轮廓 | 痛包谷子柜（另附 `IconPaw` 萌宠爪印） |

---

## 2. 男生战术版 Web — Flagship 90/8/2 哑光碳黑设计系统（`src/index.css`）

> 对标 *Delta Force / Valorant / Apple Pro*：大幅降低视觉噪音，让 3D 场景、英文主词与唯一主 CTA 拥有奢侈品级焦距。

### 2.1 v13 旗舰碳黑令牌与统一圆角/按钮系统（追加于 `src/index.css` v13 Flagship 区块）

```css
/* ==========================================================================
   === FLAGSHIP UI v13: 90/8/2 Matte Carbon Obsidian & Restraint System ===
   Strictly scoped away from .starlight-app, .global-app, and preserves all hard invariants.
   ========================================================================== */
:root {
  --v13-canvas: #090C11;             /* 90% 哑光碳黑主画布 */
  --v13-surface: #10151E;            /* 一级浮雕卡（去蓝脏底） */
  --v13-elevated: #161D2A;           /* 二级交互面 */
  --v13-inset: #0C1018;              /* 凹槽与输入框 */
  --v13-rim: rgba(255, 255, 255, 0.08);
  --v13-rim-strong: rgba(255, 255, 255, 0.14);
  --v13-specular: inset 0 1px 0 rgba(255, 255, 255, 0.08);

  --v13-ink: #F4F6FA;                /* 骨白主字 */
  --v13-ink-2: #9AA6B8;              /* 冷静钢灰次字 */
  --v13-ink-3: #647287;              /* 辅助元数据 */

  /* 2% 唯一主强调色：拉丝香槟战术金（克制、高贵、不刺眼！） */
  --v13-gold: #E2B86B;
  --v13-gold-hi: #F0CF8E;
  --v13-gold-lo: #B88B3D;
  --v13-gold-soft: rgba(226, 184, 107, 0.13);
  --v13-gold-rim: rgba(226, 184, 107, 0.36);

  /* 严格 3 阶圆角统一 */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
}

.app-shell:not(.starlight-app):not(.global-app) {
  --bg-base: var(--v13-canvas);
  --bg-surface: var(--v13-surface);
  --bg-elevated: var(--v13-elevated);
  --bg-inset: var(--v13-inset);
  --border-hairline: var(--v13-rim);
  --border-strong: var(--v13-rim-strong);
  --text-primary: var(--v13-ink);
  --text-secondary: var(--v13-ink-2);
  --text-muted: var(--v13-ink-3);
  --accent-amber: var(--v13-gold);
}

/* 2A. 90/8/2 按钮语义重构：收敛高饱和霓虹，确立唯一拉丝香槟金主按钮 */
.app-shell:not(.starlight-app):not(.global-app) .btn-primary {
  background: linear-gradient(180deg, #EBC882 0%, #CFA04E 100%);
  color: #090C11;
  border: 1px solid rgba(248, 224, 174, 0.45);
  border-radius: var(--radius-md);
  font-weight: 800;
  box-shadow: inset 0 1px 0 rgba(255, 250, 235, 0.42), 0 4px 14px rgba(0, 0, 0, 0.36);
}

.app-shell:not(.starlight-app):not(.global-app) .btn-secondary {
  background: var(--v13-elevated);
  color: var(--v13-ink);
  border: 1px solid var(--v13-rim-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--v13-specular);
}

.app-shell:not(.starlight-app):not(.global-app) .btn-outline-gold {
  background: var(--v13-gold-soft);
  color: var(--v13-gold-hi);
  border: 1px solid var(--v13-gold-rim);
  border-radius: var(--radius-md);
  font-weight: 700;
}

/* 2B. 大厅生态栏 & 关卡栏「彻底去彩虹边框」：全中性碳黑 + 微状态点 */
.lobby-eco-strip > button,
.lobby-grade-pill,
.lobby-fuel-pill,
.lobby-parent-drop-pill,
.lobby-gacha-pill {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid rgba(255, 255, 255, 0.10) !important;
  color: #CBD4E1 !important;
  box-shadow: none !important;
  border-radius: 8px !important;
}

.lobby-eco-strip > button:hover {
  background: rgba(255, 255, 255, 0.08) !important;
  border-color: rgba(255, 255, 255, 0.20) !important;
  color: #F4F6FA !important;
}

/* 仅当真正可领奖/有密匙时，给克制香槟金细描边（绝不紫粉红绿五色大撞色！） */
.lobby-parent-drop-pill.has-unclaimed,
.lobby-parent-drop-pill.ready,
.lobby-gacha-pill.has-keys {
  border-color: var(--v13-gold-rim) !important;
  color: var(--v13-gold-hi) !important;
  background: rgba(226, 184, 107, 0.09) !important;
}

/* 5 关芯片去红/紫/绿四色杂框：未选中统一哑光碳灰，选中给清晰香槟金边 */
.range3d-stage-chip {
  background: rgba(255, 255, 255, 0.035) !important;
  border: 1px solid rgba(255, 255, 255, 0.08) !important;
  color: #9AA6B8 !important;
  border-radius: 8px !important;
}
.range3d-stage-chip.active {
  background: rgba(226, 184, 107, 0.11) !important;
  border-color: var(--v13-gold) !important;
  color: #F4F6FA !important;
  box-shadow: inset 0 1px 0 rgba(255, 245, 215, 0.18) !important;
}

/* 次级领奖按钮降格为优雅金描边，绝不与「空降第 3 关」实心主 CTA 互打！ */
.range3d-claim-cta {
  background: var(--v13-gold-soft) !important;
  color: var(--v13-gold-hi) !important;
  border: 1px solid var(--v13-gold-rim) !important;
  box-shadow: none !important;
}

/* 2C. 军械库解锁条件：7 个刺眼红报错胶囊 -> 冷静碳灰微进度芯片 */
#armory-weapon-reqs {
  background: rgba(255, 255, 255, 0.025) !important;
  border: 1px solid rgba(255, 255, 255, 0.07) !important;
}
#armory-weapon-reqs .tag:not(.tag-emerald) {
  background: rgba(255, 255, 255, 0.045) !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  color: #A6B3C6 !important;
}

/* 2D. 精准修复 #295 病根 #9：手机端 K416-GHOST 零截断 + tts-fallback-toast 不遮挡答题键！ */
@media (max-width: 768px) {
  .range3d-telemetry-plate > .range3d-pill:first-child {
    flex-shrink: 0;
    white-space: nowrap;
  }
  .range3d-telemetry-plate .telemetry-power-label {
    display: none; /* 手机端 <=420px 隐藏“战力”二字，仅显 ⚡+42%，腾出空间让 K416-GHOST 完整展示！ */
  }
  .tts-fallback-toast {
    top: calc(146px + env(safe-area-inset-top));
    bottom: auto !important;
    background: rgba(12, 17, 26, 0.94);
    border: 1px solid rgba(56, 189, 248, 0.36);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.48);
  }
}
```

---

## 3. 微信小程序原生端 — 瓷白编辑风（Porcelain Editorial Light UI，`miniprogram/`）

> **跨代跃升核心**：对标 **微信读书 × 墨墨背单词 × Apple Health**！彻底扔掉 `#0b111b` 黑底发光盒子与彩虹渐变入口条，让微信开发者工具一打开即呈现“50 万级商业大厂旗舰教育工具”的洁净高级感。

### 3.1 `miniprogram/app.json` 原生导航栏配置
```json
"window": {
  "navigationBarBackgroundColor": "#F6F7FB",
  "navigationBarTitleText": "星穹词域助手",
  "navigationBarTextStyle": "black",
  "backgroundColor": "#F6F7FB",
  "backgroundTextStyle": "dark"
}
```

### 3.2 `miniprogram/app.wxss` 全局瓷白编辑风基础样式（完整替换骨架）
```css
/* 星穹词域助手 — Porcelain Editorial Light UI (微信读书 × Apple Health 风格) */
page {
  background-color: #F6F7FB;
  color: #0F172A;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'HarmonyOS Sans SC', 'Helvetica Neue', sans-serif;
  box-sizing: border-box;
  min-height: 100vh;
}

.page-shell {
  min-height: 100vh;
  padding: 24rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
  background: #F6F7FB;
}

/* 纯白轻浮雕卡片：高呼吸留白 + 柔弥漫阴影 + 零厚重彩框 */
.tactical-card {
  background-color: #FFFFFF;
  border: 1rpx solid rgba(15, 23, 42, 0.05);
  border-radius: 28rpx;
  padding: 32rpx 30rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 6rpx 28rpx rgba(15, 23, 42, 0.05), 0 1rpx 3rpx rgba(15, 23, 42, 0.03);
}

.tactical-card--emerald {
  background-color: #FFFFFF;
  border-left: 6rpx solid #059669;
}

.tactical-card--amber {
  background-color: #FFFFFF;
  border-left: 6rpx solid #D97706;
}

.tactical-card--cyan {
  background-color: #FFFFFF;
  border-left: 6rpx solid #2563EB;
}

/* 克制轻色胶囊标签 */
.badge-pill {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 0.5rpx;
}
.badge-pill--cyan    { background: #EFF6FF; color: #2563EB; border: none; }
.badge-pill--emerald { background: #ECFDF5; color: #059669; border: none; }
.badge-pill--amber   { background: #FFFBEB; color: #B45309; border: none; }

/* 旗舰按钮体系：主操作用深靛蓝 #2563EB / 正向达标用翡翠 #059669 / 次级用柔灰 */
.btn-primary {
  width: 100%; height: 92rpx; line-height: 92rpx; border-radius: 20rpx;
  font-size: 30rpx; font-weight: 700; text-align: center;
  color: #FFFFFF; background: #2563EB; border: none;
  box-shadow: 0 8rpx 20rpx rgba(37, 99, 235, 0.22);
}
.btn-emerald {
  width: 100%; height: 92rpx; line-height: 92rpx; border-radius: 20rpx;
  font-size: 30rpx; font-weight: 700; text-align: center;
  color: #FFFFFF; background: #059669; border: none;
  box-shadow: 0 8rpx 20rpx rgba(5, 150, 105, 0.20);
}
.btn-ghost {
  width: 100%; height: 86rpx; line-height: 86rpx; border-radius: 20rpx;
  font-size: 28rpx; font-weight: 600; text-align: center;
  color: #334155; background: #F1F5F9; border: none;
}
.text-muted   { color: #64748B; }
.text-amber   { color: #D97706; }
.text-emerald { color: #059669; }
.text-cyan    { color: #2563EB; }
```

### 3.3 `miniprogram/pages/home`、`report`、`pay` 视觉精雕规范
1. **顶部卡片（`pages/home`）**：纯白卡面 + 左侧深墨标题（`38rpx` `font-weight: 800` `#0F172A`）+ 右侧清爽环形进度环（轨道 `#E2E8F0`、进度弧 `#2563EB`、中心纯白 `#FFFFFF` 显示深墨数字）+ 下方 4 格浅瓷底 `#F8FAFC` 数据槽（`#0F172A` 统一深墨数值，去红蓝绿黄大撞色！）。
2. **「5 词原生速练」核心画廊卡**：
   - `.word-stage`：浅云底 `#F8FAFC`、`padding: 36rpx 24rpx`、`border-radius: 22rpx`；英文主词 `58rpx` 超清晰深墨 `#0F172A` + 优雅音标 `#475569` + 柔和音节胶囊（`#EFF6FF` 底 + `#1D4ED8` 字）。
   - `.opt-btn`：纯白浮卡 + `2rpx solid #E2E8F0` + 左侧 `48rpx×48rpx` 圆角键帽（`#F1F5F9` 底 `#334155` 字）；选对呈柔翠 `#ECFDF5` + `#059669` 边；选偏呈暖琥珀 `#FFFBEB` + `#D97706` 边 + 底部校准解析条（保留错题定格绝不自动跳！）。
3. **情景互动空间列表（彻底消灭 Emoji 与彩虹边框！）**：
   - 移除 `.entry-item--cyan / --rose / --emerald` 的廉价彩色渐变框！全部统一为纯净白卡内的极细分割线列表（`border-bottom: 1rpx solid #F1F5F9`），左侧图标改用 **`72rpx×72rpx` 纯色微晕圆角徽章 + 极简纯 CSS 几何徽标**（如双星菱 `mp-glyph--star`、杯形弧 `mp-glyph--atelier`、手账页 `mp-glyph--book`、护盾 `mp-glyph--shield`），彻底清剿 `✨☕📒🛡️🧭💡🌿📤` 系统 Emoji！
4. **`pages/report` 打卡本与 `pages/pay` 免费声明页**：同步切换纯白浮雕卡 + 深墨数据排版 + 暖薄荷 `#F0FDFA` 亲子鼓励引文卡（左侧 `6rpx solid #0D9488`），`pay` 页保持 `v12` 全部合规逻辑不变。

---

## 4. 女生版《星穹手账》— 暖香槟象牙丝绸 & 玫瑰金杂志风重塑

> **精准根治 `#295` 病根 #7（`v13b_14` & `v13b_15`）**：背景 3D 咖啡馆是通透奶油白与樱花粉，前景 UI 必须顺应场景光线切换为**暖香槟象牙白丝绸玻璃（Warm Champagne Silk）**，彻底消灭“脏暗紫黑块硬贴在奶油咖啡馆上”的撕裂感！

### 4.1 `.starlight-app` v13 丝绸令牌升级（`@css_stylist` → `src/index.css`）
```css
/* === Flagship v13 Starlight Atelier: Warm Champagne Silk & Rose-Gold Editorial === */
.starlight-app,
[data-universe="starlight"] {
  --sl-bg-base: #FAF5F1;                              /* 暖香槟象牙底 */
  --sl-bg-inset: #F3EAE4;                             /* 丝绸内嵌槽 */
  --sl-bg-surface: #FFFDFB;                           /* 珍珠瓷白卡片 */
  --sl-bg-elevated: #FFF8F4;                          /* 轻暖浮雕面 */
  --sl-bg-hover: #F9EFEA;
  --sl-glass: rgba(255, 251, 248, 0.88);              /* 桌面端丝绸透光玻璃 */
  --sl-glass-strong: rgba(255, 251, 248, 0.95);
  --sl-glass-mobile: rgba(255, 250, 246, 0.96);       /* 手机端 0-blur 60fps 暖丝绸实底 */

  --sl-border-hairline: rgba(186, 138, 152, 0.20);
  --sl-border-strong: rgba(198, 138, 154, 0.36);      /* 玫瑰金细描边 */
  --sl-border-gold: rgba(202, 152, 78, 0.48);

  --sl-text-primary: #2B1E34;                         /* 深梅丝绒墨（在象牙底对比度 >12.8:1！） */
  --sl-text-secondary: #6E5978;                       /* 优雅烟紫灰（对比度 >5.9:1） */
  --sl-text-muted: #9883A3;
  --sl-text-ipa: #2563EB;                             /* 清澈音标蓝 */

  --sl-rose: #C86382;                                 /* 高级莫兰迪干枯玫瑰粉 */
  --sl-rose-soft: #E598AE;
  --sl-gold: #B68236;                                 /* 香槟古铜金 */
  --sl-lavender: #7C5EB5;
  --sl-mint: #0F9D8A;
  --sl-honey: #C97A18;

  --sl-shadow-card: 0 10px 28px rgba(74, 42, 66, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.92);
  --sl-shadow-drawer: 0 -10px 34px rgba(74, 42, 66, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.96);

  /* Shared modal bridge (DailyFullPlan / Tournament / Curriculum inherit warm porcelain harmony!) */
  --bg-base: var(--sl-bg-base);
  --bg-inset: var(--sl-bg-inset);
  --bg-surface: var(--sl-bg-surface);
  --bg-elevated: var(--sl-bg-elevated);
  --border-hairline: var(--sl-border-hairline);
  --border-strong: var(--sl-border-strong);
  --text-primary: var(--sl-text-primary);
  --text-secondary: var(--sl-text-secondary);
  --text-muted: var(--sl-text-muted);
  --accent-amber: var(--sl-gold);

  color: var(--sl-text-primary);
  background: linear-gradient(180deg, #FDF8F5 0%, #F5ECE7 100%);
}

/* 顶部条：去黑渐隐顶栏，改通透柔白晨曦渐隐 */
.starlight-top-bar {
  background: linear-gradient(180deg, rgba(255, 250, 246, 0.72) 0%, rgba(255, 250, 246, 0) 100%);
}

.starlight-pill-btn {
  background: var(--sl-glass-strong);
  border: 1px solid var(--sl-border-strong);
  color: var(--sl-text-primary);
  box-shadow: 0 4px 14px rgba(74, 42, 66, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

/* 奶糖气泡 & 底部丝绸控制台：完美融入粉白奶油 3D 咖啡馆！ */
.starlight-pet-bubble {
  background: var(--sl-glass-strong);
  border: 1px solid rgba(200, 140, 158, 0.34);
  color: var(--sl-text-primary);
  box-shadow: 0 10px 26px rgba(74, 42, 66, 0.12);
}
.starlight-pet-bubble-en { color: #9A5B2C; }

.starlight-bottom-dock {
  background: var(--sl-glass);
  border: 1px solid rgba(205, 152, 166, 0.34);
  box-shadow: var(--sl-shadow-card);
}

.starlight-dock-btn {
  background: linear-gradient(180deg, #FFFFFF 0%, #FDF6F2 100%);
  border: 1px solid rgba(200, 145, 160, 0.24);
  color: var(--sl-text-primary);
  box-shadow: 0 2px 8px rgba(74, 42, 66, 0.06);
}
.starlight-dock-btn.primary-concert {
  background: linear-gradient(135deg, #FBF0E4 0%, #FCEBF1 100%);
  border-color: rgba(200, 130, 145, 0.52);
}

/* 痛包展示窗：轻奢香槟珍珠手包质感 */
.starlight-itabag-frame {
  background: linear-gradient(160deg, #F9ECEF 0%, #F3E4E8 100%);
  border: 1.5px solid rgba(200, 130, 150, 0.45);
  box-shadow: 0 8px 22px rgba(74, 42, 66, 0.10);
}
.starlight-itabag-window {
  background-color: #FFFDFC;
  background-image: radial-gradient(circle at 2px 2px, rgba(200, 140, 160, 0.16) 1px, transparent 0);
  border-color: rgba(200, 130, 150, 0.38);
}
.starlight-pin-slot {
  background: rgba(250, 242, 245, 0.72);
  border-color: rgba(190, 140, 160, 0.35);
  color: var(--sl-text-secondary);
}
.starlight-pin-slot.filled {
  background: #FFFFFF;
  border-color: rgba(198, 146, 86, 0.55);
  box-shadow: 0 4px 12px rgba(74, 42, 66, 0.08);
}

/* 精准修复 v13b_15 手机端顶部 5 胶囊断成不对称两行 -> 强制单行平衡排布！ */
@media (max-width: 768px) {
  .starlight-top-bar {
    flex-wrap: nowrap !important;
    padding: max(8px, var(--safe-top)) 8px 6px;
    gap: 4px;
  }
  .starlight-top-left,
  .starlight-top-right {
    flex-wrap: nowrap;
    gap: 4px;
  }
  .starlight-pill-btn,
  .starlight-app .universe-switcher-pill {
    min-height: 36px;
    padding: 4px 8px !important;
    font-size: 11px !important;
  }
}
```
> **重要**：`@scene_3d_artist` 在 `StarlightAtelierApp.tsx` / `StarlightWardrobeItaBag.tsx` / `StarlightPlayModals.tsx` 中同步清理内联硬编码暗色文字（如 `fill="#faf5ff"` → `fill="var(--sl-text-primary)"`、`color="#fde68a"` → `color="var(--sl-gold)"`）并替换顶栏/气泡/痛包内 Emoji 为 `UiIcons`；家长中心 `.starlight-app .parent-surface` 仍保持独立权威深蓝石板风不变！

---

## 5. LoginGate、二级学习实验室、每日行动与家长中心旗舰升级

### 5.1 `LoginGate.tsx` — 摆脱 11 层拥挤表单，打造桌面双栏零滚动品牌大片
- **桌面端（`>=900px`）**：外层卡片扩展为 `max-width: 860px` 的 **2 栏非对称玻璃大片壳**（`.login-hero-grid`：`grid-template-columns: 1.05fr 0.95fr; gap: 24px`），`1440×900` **100% 一屏完整展现，彻底消灭垂直滚动条！**
  - **左栏（品牌与双宇宙选择）**：精炼品牌头 + 2 张高质感双宇宙卡（男生哑光碳黑香槟金细边 vs 女生暖香槟玫瑰金细边，**0 Emoji，用 `IconBolt` / `IconStarlight`**）+ 底部极简 2 列辅助入口（`免登录游客体验` & `海外版 Global`，均采用低调碳灰描边，不再和主登录键争锋；MP 合规态下免登入口置顶突出保留！）。
  - **右栏（纯净通行终端）**：
    - 顶部改为 **Apple 风格极简滑槽分段器**（`.login-segmented-tabs`：`快速登录` | `新建档案`，暗底高亮滑块，彻底移除“亮黄 Tab 与亮黄登录键互打”！）；
    - 精简表单输入 + **全屏唯一拉丝香槟金主 CTA**（`接入作战终端`）；
    - 快捷演示号（`TEST-DEMO` / `ALPHA-08`）收拢为 **2 枚紧凑单行芯片行**（各占 `44px` 高度，不再嵌套大卡片！）。

### 5.2 二级学习实验室（`HaidianOpsLab` / `RaidMission` / `WritingStudio` / `VocabArmory` / `BountyBoard`）& `DailyFullPlanModal`
1. **压平 4 层套娃 → 2 层干净色调平面**：
   - 顶层子模式栏与战区选择栏移除多余 `.panel` 外套框，改用 **无外框底部细线 Tab 栏（`.v13-underline-tabs`）** 与 **单行横向滑动战区胶囊（`.v13-sector-strip`）**——手机端 `390×844` 顶部导航总高严格压控在 **`≤ 96px`**（原占 65% 屏高！），确保真正英文题目 **100% 首屏居中可见**！
2. **旗舰 `A / B / C / D` 键帽答题卡（全站所有 4 选 1 统一！）**：
   ```css
   .v13-option-btn,
   .app-shell:not(.starlight-app):not(.global-app) .option-btn {
     display: flex;
     align-items: center;
     gap: 12px;
     padding: 13px 15px;
     min-height: 52px;
     border-radius: 10px;
     background: #131924;
     border: 1px solid rgba(255, 255, 255, 0.09);
     color: #F4F6FA;
     font-size: 15px;
     font-weight: 500;
     text-align: left;
     transition: border-color 0.14s ease, background 0.14s ease, transform 0.08s ease;
   }
   .v13-option-btn:hover:not(:disabled),
   .app-shell:not(.starlight-app):not(.global-app) .option-btn:hover:not(:disabled) {
     background: #182030;
     border-color: rgba(226, 184, 107, 0.45);
   }
   .opt-keycap {
     width: 28px; height: 28px; flex-shrink: 0;
     display: inline-flex; align-items: center; justify-content: center;
     border-radius: 7px;
     background: rgba(255, 255, 255, 0.06);
     border: 1px solid rgba(255, 255, 255, 0.10);
     color: #9AA6B8;
     font-family: var(--font-mono); font-size: 12.5px; font-weight: 700;
   }
   ```
3. **`DailyFullPlanModal` & `TacticalGachaModal` 去多黄打架**：
   - `DailyFullPlanModal` 内 6 张技能卡的跳转按钮统一改为 **哑光石墨 `.btn-secondary`**（仅最右下角满勤/下一项按钮为唯一拉丝香槟金主 CTA），弹窗外框改 `1px solid rgba(255,255,255,0.12)`。
   - `TacticalGachaModal` 外框去亮黄粗边；`#btn-gacha-draw-1`（单抽）改为 **石墨描边按钮**，`#btn-gacha-draw-5`（五连）改为 **唯一拉丝香槟金主按钮**（去除刺眼黄粉渐变！），让中央 EX 全息卡成为全场绝对视觉焦点！

### 5.3 `ParentDashboard.tsx` — Apple Screen Time / Linear 权威数据面板
1. **顶部 6 项锚点栏**：取消灰框套 6 个灰按钮，改用 **无外框底部 `1px` 细线水平导航（`.parent-anchor-nav`）**，字号 `13px`，悬停/激活呈清晰骨白 + 香槟金细下划线。
2. **4 格核心 KPI（终结红/绿/蓝/黄大撞色）**：所有 4 个大数字统一采用 **骨白 `#F4F6FA` `32px` 等宽数字（`tabular-nums`）**，仅在标签左侧用 `7px` 语义圆点表达维度（仅待清零错题 `>0` 时数值微调为克制珊瑚 `#FB7185`）。
3. **2 条洞察建议条**：桌面端改为 **2 列并排哑光卡片**（`#10151E` 实底 + `1px solid rgba(255,255,255,0.07)` + 左侧 `2.5px` 细色条），彻底告别 Bootstrap 3 全屏彩框 Alert！
4. **分数线与难度调节**：采用 iOS/Linear 风格 **滑槽分段控件（`.parent-segmented`）**，选中态为精致亮石墨 `#20293A` + 顶部微高光 + 极细金字（去掉刺眼荧光绿满填按钮）。

---

## 6. Wave 2 六人零冲突并行施工矩阵

| 执行工程师 | 独占修改文件（严禁越界！） | 核心交付验收点 |
| --- | --- | --- |
| **`@parent_and_study_ui`** | `src/components/UiIcons.tsx`（**先新建并通告！**）、`src/components/ParentDashboard.tsx`、`src/components/DailyFullPlanModal.tsx` | 24 枚 `1.5px` 几何 SVG 图标库；ParentDashboard 升级 Apple Screen Time/Linear 风格（骨白 KPI + 无框锚点栏 + 双栏洞察卡 + 分段器）；DailyFullPlanModal 降噪为单一主 CTA + 去 Emoji。 |
| **`@css_stylist`** | `src/index.css`（唯一） | 追加完整 Flagship v13 CSS：① 男生 90/8/2 碳黑香槟金令牌 + 去大厅/关卡/军械库彩虹边框；② 女生 `.starlight-app` 暖香槟象牙丝绸全面翻新 + 手机单行顶栏；③ `.v13-underline-tabs` / `.opt-keycap` / `.parent-anchor-nav` / `.login-hero-grid`；④ 修复手机 `K416-GHOST` 截断与 `.tts-fallback-toast` 迁至顶部；⑤ 死守手机 `0` `backdrop-filter` 与高屏 `4px` 零黑边。 |
| **`@investigator`** | `src/components/LoginGate.tsx`、`src/components/TopHud.tsx`、`src/components/WordBreakthrough.tsx` | LoginGate 桌面双栏零滚动大片 + 分段 Tab + 精简演示条；TopHud & WordBreakthrough 全量以 `UiIcons` 替代 Emoji + 移动端 `telemetry-power-label` 隐藏防 `K41…` 截断 + `range3d-claim-cta` 降格金描边。 |
| **`@feedback_fixer`** | `src/components/HaidianOpsLab.tsx`、`src/components/RaidMission.tsx`、`src/components/WritingStudio.tsx`、`src/components/VocabArmory.tsx`、`src/components/BountyBoard.tsx`、`src/components/TacticalGachaModal.tsx` | 压平 4 层套娃面板 → 2 层平面；手机端战区改单行横滑（首屏露题）；全站 4 选 1 注入 `.opt-keycap` (`A/B/C/D`)；全量清除 Emoji 换 `UiIcons`；TacticalGachaModal 去亮黄粗边与黄粉渐变键，凸显 EX 卡。 |
| **`@scene_3d_artist`** | `src/starlight/StarlightAtelierApp.tsx`、`src/starlight/StarlightWardrobeItaBag.tsx`、`src/starlight/StarlightPlayModals.tsx` | 全面适配暖香槟象牙丝绸前景（修复内联亮白字为深梅墨 `var(--sl-text-primary)`、SVG 环深字可读性、手机单行平衡顶栏），以 `UiIcons` 替换界面 Emoji，严守 3D 画布与游戏逻辑零回归。 |
| **`@miniprogram_architect`** | `miniprogram/app.{json,wxss}`、`miniprogram/pages/{home,report,pay}/index.{wxml,wxss}` | 全面换血为 **Porcelain Editorial Light UI 瓷白编辑风**（`#F6F7FB` 导航与画布、`#FFFFFF` 柔影卡、`#0F172A` 深墨大字词卡、`#2563EB` 靛蓝主按钮），用纯 CSS 几何徽标替换全部 Emoji，100% 保持 `v12` 过审合规态。 |

> **验收红线（交由 `@qa_visual_ux` 同机位复拍 `v13b_01~17` 对比）**：同屏边框色数量由 `16–17` 种降至 `≤ 4` 种；UI 控件系统 Emoji 降至 `0`；`LoginGate` 桌面 `0` 滚动条；手机端 `v13b_05` 武器名完整、`v13b_07` TTS 提示 0 遮挡、`v13b_10` 题目首屏可见、`v13b_15` 女生顶栏单行丝绸与 3D 奶油咖啡馆浑然一体；`miniprogram/` 呈现旗舰瓷白编辑风！
