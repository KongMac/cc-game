# 《苍穹行动 · 战术词域 / APEX LEXICON》Boys' Tactical UI v2 — AAA 视觉重构落地规范

> **文档归属**：`@lead_designer`（基于 `v10` 真机/桌面 5 张实拍截图像素级审计）  
> **对标标杆**：Valorant / Delta Force / Apex Legends Mobile / COD Mobile 极简精密军工 HUD  
> **执行角色**：`@css_stylist`（`src/index.css` 独立追加 Boys' Tactical UI v2 区块）+ `@investigator`（`TopHud.tsx` & `WordBreakthrough.tsx` 最小侵入 JSX 微调）

---

## 0. 绝对保护红线（Zero-Regression Guardrails）

1. **严格隔离其他宇宙与家长端**：所有 v2 样式通过 `.app-shell:not(.starlight-app):not(.global-app)` 或精准男孩战术类名限定，**严禁改动** `.starlight-app`（女生星穹手账）、`.global-app`（海外版）与 `.parent-surface`（家长冷静智库面板）。
2. **DOM `#id` 100% 零改动**：保留全部 `#nav-*`、`#mob-nav-*`、`#btn-open-records`、`#btn-toggle-ads`、`#btn-toggle-arsenal`、`#btn-wb-random-5`、`#armory-tab-*`、`#wb-snipe-opt-*` 等选择器，确保 QA 自动化 100% 通过。
3. **零学习/考试词污染**：保持 `v10` 全游戏化暗学文案（`0` 处试卷/考试/年级字样侵入儿童视图）。
4. **60fps 性能 & 全面屏零留白**：手机端（`@media (max-width: 768px), (pointer: coarse)`）强制保持 `-webkit-backdrop-filter: none; backdrop-filter: none;`；严禁破坏 `.range3d-stage-shell:not(.roam3d-shell)` 满屏零缝隙适配（`height: calc(100dvh - 122px - env(safe-area-inset-bottom))`）；所有循环动画仅限 `transform` / `opacity`。

---

## 1. 升级一：精密一体式顶部指挥栏与底部战术导航（`TopHud.tsx` + `src/index.css`）

### 实拍问题诊断（`v2_02` / `v5_01` / `v10_01`）
- **手机端**：顶栏呈现“8 个圆角/尺寸/色系不统一的盒子拼在一起”（方头像 + 粉紫椭圆 + 圆环 + 扁币框 + 4 个大灰方块），缺乏节奏与秩序。
- **桌面端**：导航栏被包在笨重的暗槽盒内，选中态缺少 AAA 级锐利琥珀金底光指示线，右侧工具栏无分组分割线。

### 精准 JSX 微调（`@investigator` → `src/components/TopHud.tsx`）
- 在 `.hud-status-group` 内，将 4 枚工具图标按钮（`#btn-switch-to-global`、`#btn-sound-toggle`、`#btn-parent-panel`、`#btn-switch-account`）用一层纯语义容器 `<div className="hud-icon-rail">...</div>` 包裹（零改 `#id` 与事件），并可在星盾币与工具轨之间放 `<span className="hud-v-divider" aria-hidden="true" />`。

### 直接落地 CSS（`@css_stylist` → `src/index.css`）
```css
/* ==================== Boys' Tactical UI v2: 1. Precision-Machined Top Command Bar ==================== */
.app-shell:not(.starlight-app):not(.global-app) .top-hud {
  background: linear-gradient(180deg, rgba(18, 26, 40, 0.96) 0%, rgba(10, 15, 24, 0.98) 100%);
  border-bottom: 1px solid rgba(148, 175, 212, 0.18);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.08), 0 6px 20px rgba(4, 8, 16, 0.45);
}

.hud-nav {
  background: transparent;
  border: none;
  padding: 0;
  gap: 4px;
}

.hud-nav-btn {
  position: relative;
  padding: 8px 12px;
  border-radius: 6px;
  color: #8fa3bd;
  font-family: var(--font-hud);
  font-size: 12.5px;
  letter-spacing: 0.03em;
}

.hud-nav-btn.active {
  background: linear-gradient(180deg, rgba(229, 169, 60, 0.14) 0%, rgba(229, 169, 60, 0.04) 100%);
  color: #fde68a;
  box-shadow: none;
}

.hud-nav-btn.active::after {
  content: '';
  position: absolute;
  left: 16%;
  right: 16%;
  bottom: -1px;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(90deg, transparent, #f6c453 25%, #f6c453 75%, transparent);
}

.hud-v-divider {
  width: 1px;
  height: 20px;
  background: rgba(148, 175, 212, 0.18);
  flex-shrink: 0;
}

/* Unified Obsidian-Titanium Utility Rail (eliminates 4 disjoint floating squares!) */
.hud-icon-rail {
  display: inline-flex;
  align-items: center;
  background: rgba(12, 19, 31, 0.94);
  border: 1px solid rgba(148, 175, 212, 0.20);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.07);
}

.hud-icon-rail .hud-icon-btn {
  border: none;
  border-radius: 0;
  background: transparent;
  border-right: 1px solid rgba(148, 175, 212, 0.12);
}

.hud-icon-rail .hud-icon-btn:last-child {
  border-right: none;
}

.hud-icon-rail .hud-icon-btn:hover {
  background: rgba(56, 189, 248, 0.12);
  color: #f8fafc;
}

/* Sleek Tactical Mobile Bottom Nav */
@media (max-width: 768px) {
  .hud-v-divider { display: none; }
  .top-hud .hud-stat-chip.hud-coin-chip {
    min-height: 36px;
    padding: 4px 8px;
    border-radius: 8px;
    background: rgba(16, 24, 38, 0.94);
    border-color: rgba(229, 169, 60, 0.30);
  }
  .top-hud .universe-switcher-pill {
    min-height: 36px;
    border-radius: 8px;
  }
  .hud-icon-rail .hud-icon-btn {
    width: 38px;
    min-width: 38px;
    height: 38px;
    min-height: 38px;
  }
  .mobile-bottom-nav {
    background: linear-gradient(180deg, #101826 0%, #090e18 100%);
    border-top: 1px solid rgba(148, 175, 212, 0.22);
    box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.07);
  }
  .mobile-nav-btn.active {
    background: radial-gradient(ellipse 75% 65% at 50% 0%, rgba(229, 169, 60, 0.22), transparent 76%);
    color: #fde68a;
  }
  .mobile-nav-btn.active::before {
    left: 26%;
    right: 26%;
    height: 2.5px;
    background: linear-gradient(90deg, #f59e0b, #fef08a, #f59e0b);
    box-shadow: 0 2px 10px rgba(245, 158, 11, 0.55);
  }
}
```

---

## 2. 升级二：雕塑感悬浮大厅控制台与融合遥测铭牌（`WordBreakthrough.tsx` + `src/index.css`）

### 实拍问题诊断（`v2_02` / `v5_01`）
- 左上 `K416-GHOST Lv.2` 与 `⚡ 战力 +42%` 是两枚拼贴胶囊；右上 `开镜` 与 `3D 换枪/皮肤` 在 `v5_01` 手机端纵向错位折行。
- 桌面端 `.lobby-eco-strip` 第 6 枚芯片（`沧澜水坝...`）在右边缘被硬裁一半；手机端第 3 枚芯片右边缘无滑动渐变提示。
- `.range3d-lobby-dock` 外观像普通网页圆角表单，主开战 CTA 缺少金属切角视觉压迫力。

### 精准 JSX 微调（`@investigator` → `src/components/WordBreakthrough.tsx`）
1. **左上融合武器遥测铭牌**：当 `phase === 'map' && !showArsenal` 时，将武器徽章 `<span>` 与 `#btn-open-records` 放进 `<div className="range3d-telemetry-plate">...</div>`（两格无缝一体铭牌，中间自动细钢分割，保留 `#btn-open-records` 点击查看存档！）。
2. **右上对齐动作组**：给右侧 `.range3d-hud-cluster` 补充类 `range3d-hud-actions`（确保桌面/手机端始终单行水平紧贴右上角，永不纵向折行）。
3. **主开战 CTA**：给 `#btn-wb-random-5` 追加类 `btn-launch-aaa`。

### 直接落地 CSS（`@css_stylist` → `src/index.css`）
```css
/* ==================== Boys' Tactical UI v2: 2. Sculpted Lobby Console & Telemetry Plates ==================== */
/* Fused Top-Left Weapon Telemetry Plate */
.range3d-telemetry-plate {
  display: inline-flex;
  align-items: stretch;
  border-radius: 7px;
  overflow: hidden;
  background: linear-gradient(165deg, rgba(16, 24, 38, 0.92) 0%, rgba(10, 15, 24, 0.95) 100%);
  border: 1px solid rgba(148, 175, 212, 0.28);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.12), 0 6px 18px rgba(4, 8, 16, 0.45);
}

.range3d-telemetry-plate > .range3d-pill {
  border: none !important;
  border-radius: 0 !important;
  background: transparent !important;
  padding: 5px 10px;
}

.range3d-telemetry-plate > #btn-open-records {
  border-left: 1px solid rgba(148, 175, 212, 0.22) !important;
  background: linear-gradient(180deg, rgba(45, 212, 138, 0.14), rgba(16, 64, 52, 0.22)) !important;
  color: #6ee7b7;
}

.range3d-hud-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap !important;
  gap: 6px;
}

.range3d-hud-actions .btn-sm {
  background: linear-gradient(175deg, rgba(22, 33, 50, 0.92) 0%, rgba(12, 19, 31, 0.96) 100%);
  border: 1px solid rgba(148, 175, 212, 0.28);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.12), 0 4px 12px rgba(4, 8, 16, 0.42);
}

/* Sculpted Floating AAA Tactical Command Deck (corner brackets + top cyan-gold hairline, zero select clipping) */
.range3d-lobby-dock {
  width: min(888px, calc(100% - 24px));
  border-radius: 10px;
  background: linear-gradient(178deg, rgba(19, 28, 43, 0.90) 0%, rgba(10, 15, 24, 0.95) 100%);
  border: 1px solid rgba(148, 175, 212, 0.24);
  box-shadow:
    inset 0 1px 0 rgba(226, 238, 255, 0.14),
    0 18px 42px rgba(3, 7, 15, 0.68);
  padding: 10px 12px;
}

/* Machined cyan-gold hairline top accent + subtle corner ticks */
.range3d-lobby-dock::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 18px;
  right: 18px;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.72) 22%, rgba(246, 196, 83, 0.88) 50%, rgba(56, 189, 248, 0.72) 78%, transparent);
  pointer-events: none;
}

.range3d-lobby-dock::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 10px;
  background:
    linear-gradient(#f6c453, #f6c453) top left / 10px 1.5px no-repeat,
    linear-gradient(#f6c453, #f6c453) top left / 1.5px 10px no-repeat,
    linear-gradient(#f6c453, #f6c453) top right / 10px 1.5px no-repeat,
    linear-gradient(#f6c453, #f6c453) top right / 1.5px 10px no-repeat;
  pointer-events: none;
  opacity: 0.75;
}

/* Fix Desktop 6th-Chip Clipping: compact desktop chip rhythm so ALL 6 fit unclipped */
.lobby-eco-strip {
  gap: 5px;
  justify-content: flex-start;
  overflow-x: auto;
  scrollbar-width: none;
}
.lobby-eco-strip::-webkit-scrollbar { display: none; }

@media (min-width: 769px) {
  .lobby-eco-strip {
    justify-content: space-between;
  }
  .lobby-eco-strip > button {
    flex: 0 1 auto;
    padding: 4px 8px;
    font-size: 11px;
    gap: 4px;
  }
}

/* Mobile horizontal scroll-fade cue (replaces harsh right-edge slice!) */
@media (max-width: 768px) {
  .lobby-eco-strip {
    padding-right: 18px;
    -webkit-mask-image: linear-gradient(to right, #000 0%, #000 88%, transparent 100%);
    mask-image: linear-gradient(to right, #000 0%, #000 88%, transparent 100%);
  }
  .range3d-telemetry-plate > .range3d-pill {
    padding: 4px 7px;
    font-size: 11px;
  }
}

/* Refined 5-Mode Tactical Selector Bar */
.range3d-mode-bar.five-modes .range3d-mode-pill {
  background: linear-gradient(180deg, rgba(22, 32, 49, 0.90) 0%, rgba(13, 20, 32, 0.94) 100%);
  border: 1px solid rgba(148, 175, 212, 0.20);
  border-radius: 7px;
  font-family: var(--font-hud);
  letter-spacing: 0.02em;
}

.range3d-mode-bar.five-modes .range3d-mode-pill.active {
  background: linear-gradient(180deg, rgba(34, 48, 72, 0.98) 0%, rgba(18, 27, 42, 0.98) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 14px rgba(246, 196, 83, 0.24);
}

/* Bold Chamfered Metallic-Gold Primary Launch CTA */
.btn-launch-aaa {
  clip-path: polygon(0 7px, 7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%);
  border-radius: 0 !important;
  background: linear-gradient(180deg, #fbd166 0%, #e5a324 55%, #bf7b0f 100%) !important;
  color: #0b1019 !important;
  font-family: var(--font-hud);
  font-weight: 900;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 0 rgba(255, 245, 210, 0.35);
  box-shadow: inset 0 1px 0 rgba(255, 251, 235, 0.55), 0 6px 20px rgba(229, 163, 36, 0.38);
}

.btn-launch-aaa:active:not(:disabled) {
  transform: scale(0.97) translateY(1px);
  filter: brightness(1.06);
}
```

---

## 3. 升级三：零截断 AAA 3D 军械库抽屉（彻底修复 `v3_boys_gunsmith_desktop.png` 枪卡腰斩！）

### 实拍问题诊断（`v3_boys_gunsmith_desktop.png`）
- 底部 32 把名枪卡片（`M4T-TAC`、`G15-OPS`、`AK47X-762`…）仅露出顶部 `14px` 被容器腰斩！
- **根因**：`armoryTab === 'weapons'` 内垂直堆叠了 **6 层**，其中第 4 层 `.armory-skin-strip`（制式/银/紫/金/红 5 皮肤条）与顶栏第 2 个子 Tab **`稀有皮肤 · 圣光剑影 (9)` 完全重复**，白白吃掉 `48px` 黄金高度！

### 精准 JSX 微调（`@investigator` → `src/components/WordBreakthrough.tsx`）
1. **将 `.armory-skin-strip` 移入 `armoryTab === 'skins'` 顶部**（或仅在 `armoryTab === 'skins'` 显示，保留全部 `#arsenal-skin-*` DOM ID 可测，不再占领 `weapons` Tab 的垂直空间！）。
   - *注*：若 QA 期望打开军械库即可直接点 `#arsenal-skin-silver` 而未切 Tab，也可保留但改为 **单行极简圆点色块内联到标题行右侧**（`height: 24px` 零独立占行），两种方式均瞬间释放 **≥ 52px** 垂直高度！**推荐方案：保留 `#arsenal-skin-*` 并内联为 24px 紧凑色标胶囊条（`armory-skin-strip-compact`）置于标题行旁，既有 0 QA 风险又 100% 消除垂直浪费！**
2. **紧凑化标题与被动行**：武器名 + 稀有度标签 + 品类标签同行左对齐，操作按钮（`试射` / `主枪装备`）同行右对齐；被动说明限制 `1 行 ellipsis`；解锁条件 `#armory-weapon-reqs` 采用单行横向紧凑条（`padding: 3px 7px`）。

### 直接落地 CSS（`@css_stylist` → `src/index.css`）
```css
/* ==================== Boys' Tactical UI v2: 3. Zero-Scroll-Trap AAA 3D Gunsmith ==================== */
.range3d-armory-overlay {
  padding: 10px 12px;
  gap: 6px;
  border-radius: 10px;
  background: linear-gradient(178deg, rgba(16, 24, 38, 0.94) 0%, rgba(9, 14, 23, 0.97) 100%);
  border: 1px solid rgba(229, 169, 60, 0.34);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.16), 0 -10px 32px rgba(3, 7, 15, 0.65);
}

/* Desktop: guarantee FULL uncut weapon cards with ZERO vertical scroll trap */
@media (min-width: 769px) {
  .range3d-armory-overlay {
    max-height: min(56%, 355px);
    overflow-y: auto;
  }
  .range3d-armory-detail {
    gap: 8px;
  }
  .range3d-armory-desc {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 68ch;
  }
  #armory-weapon-reqs {
    padding: 4px 8px !important;
    gap: 4px !important;
  }
  .armory-skin-strip {
    display: flex;
    gap: 5px;
  }
  .armory-skin-pill {
    padding: 3px 8px;
    min-height: 28px;
    font-size: 11px;
  }
  .armory-cat-pills {
    gap: 5px;
  }
  .armory-cat-pill {
    padding: 3px 9px;
    min-height: 28px;
    font-size: 11px;
  }
  .range3d-weapon-strip {
    padding: 2px 2px 4px;
    min-height: 80px;
  }
  .range3d-wp-tab {
    flex: 0 0 154px;
    min-height: 72px;
    padding: 7px 9px;
    background: linear-gradient(165deg, rgba(22, 32, 48, 0.94) 0%, rgba(12, 19, 31, 0.96) 100%);
    border: 1px solid rgba(148, 175, 212, 0.22);
    border-left: 3px solid rgba(148, 175, 212, 0.45);
  }
  .range3d-wp-tab.active {
    background: linear-gradient(165deg, rgba(56, 42, 16, 0.62) 0%, rgba(18, 27, 42, 0.98) 100%);
    box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.25), 0 0 14px rgba(229, 169, 60, 0.22);
  }
}

/* Mobile Gunsmith stays <=46dvh keeping >=45% live 3D weapon preview unobstructed */
@media (max-width: 768px) {
  .range3d-armory-overlay {
    max-height: 46dvh !important;
    padding: 8px 9px;
    gap: 5px;
  }
}
```

---

## 4. 升级四：精密 AAA 实战 HUD — 目标锁定答题卡、通讯横幅与光学摇杆/扳机环（`src/index.css`）

### 实拍问题诊断（`v10_01_siege_snipe_390x844.png` & `v10_04_roam_sandbox_390x844.png`）
- **2×2 答题按键**：呈现 4 个呆板纯黑方框，且手机端 `.kbd-key` 被 `display: none` 隐藏，导致与天上 `[1] DRONE` ~ `[4] DRONE` 失去编号视觉呼应！
- **顶部题目条**：普通圆角暗框 + 细黄线，缺少战术目标锁定感。
- **摇杆与开火键**：亮白实心圆球 + 卡通实心红/黄圆块，与 3D 硬核武器画风割裂。
- **技能槽条**：右侧第 4 个技能被硬截断，缺少渐隐滚动引导。

### 直接落地 CSS（`@css_stylist` → `src/index.css`，零需改 DOM 结构！）
```css
/* ==================== Boys' Tactical UI v2: 4. Precision AAA Combat HUD ==================== */
/* 4A. HUD Target-Lock Comms Strip (Top Combat Prompt Banner) */
.range3d-intel-banner {
  border-radius: 8px;
  background:
    linear-gradient(#38bdf8, #38bdf8) top left / 10px 1.5px no-repeat,
    linear-gradient(#38bdf8, #38bdf8) top left / 1.5px 10px no-repeat,
    linear-gradient(#38bdf8, #38bdf8) top right / 10px 1.5px no-repeat,
    linear-gradient(#38bdf8, #38bdf8) top right / 1.5px 10px no-repeat,
    linear-gradient(#f59e0b, #f59e0b) bottom left / 10px 1.5px no-repeat,
    linear-gradient(#f59e0b, #f59e0b) bottom left / 1.5px 10px no-repeat,
    linear-gradient(#f59e0b, #f59e0b) bottom right / 10px 1.5px no-repeat,
    linear-gradient(#f59e0b, #f59e0b) bottom right / 1.5px 10px no-repeat,
    linear-gradient(178deg, rgba(16, 25, 40, 0.94) 0%, rgba(10, 16, 27, 0.96) 100%);
  border: 1px solid rgba(148, 175, 212, 0.24);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.12), 0 10px 26px rgba(3, 7, 15, 0.56);
}

/* 4B. Chamfered 2x2 Tactical Target-Lock Answer Cards (Re-enable [1]-[4] Optic Index on Mobile!) */
.range3d-fire-btn {
  position: relative;
  justify-content: flex-start;
  text-align: left;
  padding: 10px 12px;
  min-height: 48px;
  border-radius: 7px;
  clip-path: polygon(0 6px, 6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%);
  background: linear-gradient(172deg, rgba(21, 31, 48, 0.94) 0%, rgba(11, 17, 28, 0.97) 100%);
  border: 1px solid rgba(148, 175, 212, 0.28);
  border-left: 3px solid rgba(56, 189, 248, 0.68);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.12), 0 6px 16px rgba(3, 7, 15, 0.48);
  color: #f1f5f9;
  transition: transform 0.08s ease, border-color 0.12s ease, background 0.12s ease;
}

.range3d-fire-btn:active:not(:disabled) {
  transform: scale(0.975) translateY(1px);
  border-left-color: #facc15;
}

.range3d-fire-btn .kbd-key {
  display: inline-flex !important; /* Always match [1]-[4] 3D Drones/Targets on Mobile + Desktop! */
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 4px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.48);
  color: #7dd3fc;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 800;
}

.range3d-fire-btn.correct {
  border-color: rgba(45, 212, 138, 0.85);
  border-left-color: #2dd48a;
  background: linear-gradient(165deg, rgba(16, 74, 56, 0.92), rgba(10, 32, 28, 0.96));
}

.range3d-fire-btn.wrong {
  border-color: rgba(245, 158, 11, 0.85);
  border-left-color: #f59e0b;
  background: linear-gradient(165deg, rgba(66, 40, 14, 0.92), rgba(24, 18, 16, 0.96));
}

/* Combat Skill Strip Right-Edge Fade Cue */
.range3d-skills-row {
  scrollbar-width: none;
  padding-right: 16px;
  -webkit-mask-image: linear-gradient(to right, #000 0%, #000 88%, transparent 100%);
  mask-image: linear-gradient(to right, #000 0%, #000 88%, transparent 100%);
}
.range3d-skills-row::-webkit-scrollbar { display: none; }

/* 4C. Precision Tactical Optical Rings (Replaces Cartoon Solid Joystick & Fire Circle!) */
.roam3d-joystick,
.range3d-mobile-joy {
  border: 1.5px solid rgba(125, 211, 252, 0.56);
  background:
    radial-gradient(circle, rgba(10, 18, 30, 0.34) 48%, rgba(56, 189, 248, 0.14) 100%);
  box-shadow:
    inset 0 0 0 6px rgba(10, 17, 28, 0.42),
    inset 0 0 0 7px rgba(125, 211, 252, 0.22),
    0 6px 20px rgba(3, 7, 15, 0.48);
}

.roam3d-joy-knob {
  background: radial-gradient(circle at 35% 30%, #2b3c56 0%, #121c2c 72%, #0a101b 100%);
  border: 1.5px solid rgba(125, 211, 252, 0.85);
  color: #bae6fd;
  box-shadow: inset 0 1px 0 rgba(224, 242, 254, 0.35), 0 4px 12px rgba(3, 7, 15, 0.65);
  letter-spacing: 0.04em;
}

.roam3d-fire-circle,
.range3d-mobile-fire {
  border: 2px solid rgba(251, 191, 36, 0.90);
  background: radial-gradient(circle at 35% 28%, rgba(196, 120, 18, 0.90) 0%, rgba(112, 42, 16, 0.92) 65%, rgba(28, 16, 22, 0.96) 100%);
  color: #fef3c7;
  box-shadow:
    inset 0 0 0 4px rgba(10, 15, 24, 0.52),
    inset 0 0 0 5px rgba(253, 224, 71, 0.38),
    0 8px 22px rgba(245, 158, 11, 0.36);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);
}

.roam3d-fire-circle:active,
.range3d-mobile-fire:active {
  transform: scale(0.92);
  border-color: #fef08a;
  box-shadow:
    inset 0 0 0 4px rgba(245, 158, 11, 0.35),
    0 0 22px rgba(251, 191, 36, 0.62);
}

/* 4D. Machined Roam Minimap & Boss Bar Polish */
.roam3d-minimap {
  border: 1.5px solid rgba(56, 189, 248, 0.45);
  box-shadow: inset 0 0 0 1px rgba(226, 238, 255, 0.08), 0 6px 18px rgba(3, 7, 15, 0.55);
}

.roam3d-boss-bar {
  border-radius: 7px;
  background: linear-gradient(175deg, rgba(24, 18, 30, 0.94) 0%, rgba(11, 15, 24, 0.96) 100%);
  border: 1px solid rgba(244, 63, 94, 0.48);
  border-left: 3px solid #f43f5e;
  box-shadow: inset 0 1px 0 rgba(253, 164, 175, 0.16), 0 8px 22px rgba(3, 7, 15, 0.55);
}
```

---

## 5. 升级五：二级战术页与弹窗全站钛金表面统一（`src/index.css`）

覆盖 `ExamTournamentModal`、`DailyFullPlanModal`、`GadgetStudyDockModal`、`CurriculumSelectorModal`、`HaidianOpsLab`、`RaidMission`、`WritingStudio`、`VocabArmory`、`BountyBoard` 全部男孩战术容器（严格排除女生 `.starlight-app`、海外 `.global-app` 与家长 `.parent-surface`）：

```css
/* ==================== Boys' Tactical UI v2: 5. Cohesive Obsidian-Titanium Panels & Modals ==================== */
.app-shell:not(.starlight-app):not(.global-app) .panel:not(.parent-surface *) {
  background: linear-gradient(172deg, rgba(22, 31, 46, 0.94) 0%, rgba(12, 18, 28, 0.97) 100%);
  border: 1px solid rgba(148, 175, 212, 0.18);
  box-shadow: inset 0 1px 0 rgba(226, 238, 255, 0.08), 0 12px 28px rgba(3, 7, 15, 0.46);
}

.app-shell:not(.starlight-app):not(.global-app) .panel-inset:not(.parent-surface *) {
  background: rgba(9, 14, 23, 0.88);
  border: 1px solid rgba(148, 175, 212, 0.14);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.36);
}

.app-shell:not(.starlight-app):not(.global-app) .wpicker-modal {
  background: linear-gradient(176deg, #152032 0%, #0c1320 100%);
  border: 1px solid rgba(229, 169, 60, 0.36);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.14), 0 22px 58px rgba(2, 6, 14, 0.78);
}

.app-shell:not(.starlight-app):not(.global-app) .option-btn {
  border-left: 3px solid rgba(148, 175, 212, 0.32);
  background: linear-gradient(172deg, rgba(19, 28, 43, 0.92), rgba(11, 17, 27, 0.96));
}

.app-shell:not(.starlight-app):not(.global-app) .option-btn:hover:not(:disabled) {
  border-color: rgba(229, 169, 60, 0.65);
  border-left-color: #f6c453;
}
```

---

## 6. 极速落地与验收清单（`@css_stylist` & `@investigator`）

| 负责人 | 文件 | 改动项（严格零越界） |
| --- | --- | --- |
| **`@investigator`** | `src/components/TopHud.tsx` | 用 `.hud-icon-rail` 包裹 4 枚工具按钮 + 插入 `.hud-v-divider`（保留全部 `#id`）。 |
| **`@investigator`** | `src/components/WordBreakthrough.tsx` | ① 左上武器徽章 + `#btn-open-records` 融合入 `.range3d-telemetry-plate`；② 右上按钮簇加 `.range3d-hud-actions`；③ `#btn-wb-random-5` 加 `.btn-launch-aaa`；④ 军械库 `weapons` Tab 收紧标题/被动为紧凑单行（或把 5 色涂装浓缩为 28px 紧条）确保桌面 32 枪卡 100% 完整无截断。 |
| **`@css_stylist`** | `src/index.css` | 追加第 1–5 节 Boys' Tactical UI v2 CSS（确保放于男生基础区之后、`.starlight-app` / `.global-app` / `.parent-surface` 保护段之前或用 `:not(...)` 隔离，且保留手机端 `backdrop-filter: none` 与 `calc(100dvh - 122px)` 满屏规则）。 |

### 视觉验收 5 铁证（复测 5 张对标截图）
1. **Desktop Lobby (`1440×900`)**：顶栏金线激活 + 融合武器铭牌 + 切角金属控制台 + 6 枚生态芯片 100% 无裁切 + 金属切角开战 CTA。
2. **Mobile Lobby (`430×932` & `390×844`)**：顶栏工具轨一体整齐、`开镜`+`3D换枪` 单行右对齐、生态条右边缘柔和渐隐、底部导航发光金条、零缝隙贴底。
3. **Desktop Gunsmith (`1440×900`)**：4 子 Tab + 武器规格 + 8 分类胶囊 + **整排 32 名枪卡片 100% 完整露出零腰斩**；手机端 `<=46dvh` 上方保留 `≥45%` 3D 枪模。
4. **Mobile Siege/Snipe (`390×844`)**：顶部四角准星目标锁定横幅 + 2×2 切角卡片清晰显示 `[1]`–`[4]` 冰蓝编号 + 精密光学摇杆与双环扳机键。
5. **Mobile Roam Sandbox (`390×844`)**：精密光学摇杆/开火双环 + 锋利小地图钢边 + Boss 血条零遮挡 + 手机端 0 `backdrop-filter` 满 60fps。
