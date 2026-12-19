# DELTA LEXICON — 60fps WebGL / React / 微信 WebView 性能优化审计报告

> 审计人：`perf_engineer`（WebGL / React / 微信 WebView 性能优化）
> 范围：`index.html`、`vite.config.ts`、`src/game3d/*`、`src/App.tsx`、`src/components/WordBreakthrough.tsx`、`src/index.css`、`public/assets/*`

---

## 1. 已落地优化（`index.html` + `vite.config.ts` 实测收益）

### 1.1 `index.html` — 中国大陆 & 微信 WebView 0 阻塞首屏
- **移除 3 条外链阻塞请求**：删除 `https://fonts.googleapis.com` 与 `https://fonts.gstatic.com` 的 `<link rel="preconnect">` 及阻塞 CSS 请求（此前在中国大陆 4G / 微信 WebView 中会挂起 **15–30s** 直至 TCP 超时，导致长时间白屏/阻塞 FCP）。
- **彻底消除冷启动白屏闪烁**：
  - 同步 `<meta name="theme-color" content="#0d131d" />`、`color-scheme: dark`、`format-detection: telephone=no, email=no`（防止微信/iOS 将单词倒计时或编号误识别为电话链接）。
  - 在 `<head>` 内联极简关键样式：`html, body { background-color: #0d131d; }` + 零额外 DOM 的 `#root:empty::after` 暗色加载提示，React 挂载瞬间自动消失。

### 1.2 `vite.config.ts` — Vite 8 / Rolldown 智能分包与长效缓存
- 保留 `base: './'`（已验证 `dist/index.html` 全部生成 `./assets/...` 相对路径，100% 兼容 GitHub Pages 与微信小程序 `<web-view>`）。
- 启用 `target: 'es2020'`、`sourcemap: false`、`cssCodeSplit: true`、`chunkSizeWarningLimit: 700`，并使用 Vite 8 原生 `build.rolldownOptions.output.codeSplitting.groups`（0 废弃告警，规避 Rollup 对象式 `manualChunks` 在 Vite 8 报错问题）。
- **实测打包结果（`npx vite build`，1.62s–4.47s，0 warnings，0 errors）**：

| Chunk | Raw Size | Gzip Size | 加载时机 & 缓存策略 |
| --- | ---: | ---: | --- |
| `dist/index.html` | 2.57 kB | 1.27 kB | 首屏入口，0 外部阻塞字体 |
| `dist/assets/index-*.css` | 95.70 kB | 18.43 kB | 首屏样式 |
| `dist/assets/react-vendor-*.js` | 218.37 kB | 68.15 kB | 长效缓存（版本不变永不重下） |
| `dist/assets/icons-vendor-*.js` | 32.01 kB | 10.98 kB | 长效缓存 |
| `dist/assets/three-vendor-*.js` | 595.19 kB | 148.89 kB | 长效缓存（所有 3D 场景共享） |
| `dist/assets/game-catalog-*.js` | 159.39 kB | 58.50 kB | 独立业务目录缓存 |
| `dist/assets/curriculum-data-*.js` | 397.43 kB | 145.26 kB | 较初始合并减少 **-114.15 kB**（把非首屏真题/写作/付费数据留给懒加载页） |
| `dist/assets/index-*.js` | **374.20 kB** | **114.92 kB** | 相比优化前 643.56 kB（或未分包 2.08 MB）大幅瘦身 |
| **12 个按需懒加载 Chunk** | 4–92 kB | 1.6–27 kB | `ParentDashboard`(92 kB)、`RaidMission`(85 kB)、`WritingStudio`(49 kB)、`GadgetStudyDockModal`(30 kB) 等仅点击后下载 |

---

## 2. Top 5 关键 60fps 与内存泄漏根因（按优先级排序）

1. **[P0 内存泄漏] 3D 换肤/换枪/切场未释放 GPU 资源**（`weapons3d.ts`、`TacticalRange3D.tsx`、`TacticalRoamArena3D.tsx`）
   - `applyWeaponCosmetics3D` 每次切换皮肤/喷漆都会新建 3 个 `MeshStandardMaterial` 且未 `dispose()` 旧材质；`swapWeapon` 丢弃整把旧枪未释放；`TacticalRange3D`/`TacticalRoamArena3D` 卸载时未释放地板 `1024×1024` 贴图、靶板 `CanvasTexture`、场景几何体与火花材质，微信 WebView 往返 3–4 次即触发 VRAM 暴涨或 WebGL Context Lost。
2. **[P0 卡顿抖动] `App.tsx` 每 1 秒全树重渲染 + 同步 `localStorage.setItem`**（`src/App.tsx:L182-187, L216-238`）
   - 活跃计时器每秒执行 `setState` 更新 `dailyLogs[today].activeSeconds`，直接触发 `App` → `WordBreakthrough` → 3D 容器重渲染，并且每秒执行 `JSON.stringify(state)` + 同步 `localStorage.setItem`（在移动端 WebGL 渲染期间制造规律性 **1Hz 掉帧抖动**）。
3. **[P0 60fps 杀手] 3D `animate()` 内高频 GC 分配 + 60Hz 小地图重绘 + Boss 击杀单帧创建 90 个新材质**（`TacticalRange3D.tsx`、`TacticalRoamArena3D.tsx`）
   - `TacticalRange3D.tsx` 每帧分配 4–7 个 `THREE.Vector3`/`Vector2`（L2033/2081/2128/2133/2138/2163/2507）。
   - `TacticalRoamArena3D.tsx` 每帧 60Hz 调用 `mm.getContext('2d')` 全量重绘小地图（L2968–3072），且 `spawnSparks` 在 `for` 循环内部为**每一颗火花单独 `new THREE.MeshBasicMaterial`**（击杀 Boss 单帧新建 **90 个 WebGL 材质**导致瞬间卡顿！）。
4. **[P0 移动端 GPU 合成杀手] 22 处 `backdrop-filter: blur()` + 5 处循环动画驱动 `box-shadow`**（`src/index.css`）
   - 手机端 WebView 叠加在 60fps WebGL `<canvas>` 上的高斯模糊每帧触发全屏帧缓冲回读；`ultPulse`、`ammoLowPulse`、`ammoEmptyFlash`、`gadgetActivePulse`、`goldDotPulse` 持续重绘 `box-shadow` 导致主线程/光栅化过热。
5. **[P1 电池与发烫 + 首屏体积] 后台切微信未彻底停 rAF & 3D 自由战场仍同步打包**
   - `TacticalRange3D`/`TacticalRoamArena3D` 在 `document.hidden` 时仅提前 `return` 但 rAF 仍持续空转；`DeltaVoxel3D`/`VoxelBase3D` 完全缺少 `document.hidden` 暂停且移动端 DPR 上限为 `2`（应限 `<= 1.5`）。
   - `WordBreakthrough.tsx` 仍同步导入 `TacticalRoamArena3D`（154 kB 源码）与 `TacticalTrialModal`（27 kB 源码），改为 `React.lazy` 后首屏 `index-*.js` 可再降 **~100 kB**。

---

## 3. 分模块精准修复清单（精确到文件与行号）

### 3.1 `@vehicles_3d` — 3D WebGL 引擎与材质资源治理

#### A. `src/game3d/weapons3d.ts`
- **L1815–1868 & L1922–1975（换肤材质泄漏）**：
  - 将新建的 `[bodyMat, receiverMat, accentMat]` 记录到 `built.root.userData.__activeSkinMaterials`。
  - 每次进入 `applyWeaponCosmetics3D`（L1897 前）先遍历并 `m.dispose()` 上一批 `__activeSkinMaterials`（**注意：不要 dispose `m.map`，`sprayTextureCache` 中的贴图是全局复用的**）。
- **新增导出 `disposeWeapon3D(built: BuiltWeapon3D)`**：
  - 先调用 `disposeCosmeticGroup(built.cosmeticGroup)` 与清理 `__activeSkinMaterials`，再遍历 `built.root` 释放唯一 `geometry` 与 `__baseMaterial`（跳过带有 `userData.__sharedResource === true` 的全局材质/贴图）。
- **共享资源标记**：为 `sprayTextureCache` 创建的 `CanvasTexture`（L1410）标记 `tex.userData.__sharedResource = true`，避免外部 `scene.traverse` 卸载误释放导致二次进入 3D 变黑。

#### B. `src/game3d/TacticalRange3D.tsx`
- **L635–645（移动端抗锯齿与 DPR）**：
  ```ts
  const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900;
  const isLowEndMobile = isTouchDevice && ((navigator.hardwareConcurrency || 4) <= 4 || (window.devicePixelRatio || 1) >= 3);
  const renderer = new THREE.WebGLRenderer({ antialias: !isLowEndMobile, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2));
  ```
- **L1158–1176 & L2516–2520（火花材质泄漏 + 弹道/冲击波几何复用）**：
  - 用 `sparkMatCache = new Map<number, THREE.MeshBasicMaterial>()` 按 `colorHex` 复用火花材质（卸载时统一 `dispose()`）；
  - `spawnTracer`（L1206）复用单个单位长度 `unitTracerGeo = new THREE.CylinderGeometry(1, 0.7, 1, 8).rotateX(Math.PI / 2)`，通过 `mesh.scale.set(radius, radius, len)` 缩放，到期只 `dispose()` 材质（不每次重建几何体）；
  - `spawnShockRing`（L1224）复用单个 `sharedRingGeo = new THREE.RingGeometry(0.18, 0.28, 24)`。
- **L1265–1287（`swapWeapon` 泄漏）**：
  - 移除旧 `builtWeapon.root` 前先 `builtWeapon.muzzlePoint.remove(flashGroup)`，再调用 `disposeWeapon3D(builtWeapon)`。
- **L1695, L2033, L2081, L2128, L2133–2138, L2163, L2507（消除 `animate()` 每帧 GC 分配）**：
  - 在 `animate` 外层预分配复用对象：`const _tmpCamPos = new THREE.Vector3()`, `_tmpHipPos`, `_tmpBasePos`, `_tmpBriefPos = new THREE.Vector3(0.05, -0.15, -0.54)`, `_tmpPetalPos`, `_tmpNdc = new THREE.Vector2()`。
  - L2507 改写为 `_tmpPetalPos.copy(p.basePos).multiplyScalar(spread); p.mesh.position.lerp(_tmpPetalPos, ...)`。
- **L1946–1951（`visibilitychange` 真停循环）**：
  - 监听 `document.addEventListener('visibilitychange', onVisChange)`：隐藏时调用 `cancelAnimationFrame(rafId); rafId = 0;`；恢复可见时重置 `lastNow = performance.now()` 并重新 `requestAnimationFrame(animate)`，切微信聊天 0% GPU/电量消耗。
- **L2573–2592（卸载全量释放 VRAM）**：
  - 在 `renderer.dispose()` 前调用 `disposeWeapon3D(builtWeapon)`，释放 `concrete.map`/`concrete.bump`/`floorTex`/`headshotGongTex`、全部 `targetRigs[i].texture`、`siegeWorld.drones[i].texture`、`sparkGeo`/`shellGeo`/`shellMat`/`sparkMatCache`/`laserGeo`/`laserMat`，并遍历 `scene` 释放未标记 `__sharedResource` 的剩余几何体与材质。

#### C. `src/game3d/TacticalRoamArena3D.tsx`
- **L1143–1148**：同上接入 `isLowEndMobile` 动态 `antialias` 与 `isTouchDevice ? 1.5 : 2` 的 `setPixelRatio`。
- **L1813–1828 & L2952–2960（Boss 击杀 90 材质尖刺修复）**：
  - 立即将 `new THREE.MeshBasicMaterial({ color: colorHex })` 移出 `for (let i = 0; i < count; i++)` 循环并接入 `sparkMatCache: Map<number, THREE.MeshBasicMaterial>`；到期时从 L2957 移除单颗 `material.dispose()`，改为卸载时统一释放缓存。
  - `spawnTracer`（L1797）改用单位圆柱几何体 `unitTracerGeo` + `mesh.scale.set(r, r, dist)`。
- **L2968–3072（60Hz 小地图 Canvas 降频至 12–15Hz）**：
  - 在循环外缓存 `let mmCtx: CanvasRenderingContext2D | null = null` 与 `let lastMinimapSync = 0`。
  - 仅在 `!pausedRef.current && now - lastMinimapSync > 75` 时重绘小地图，直接减少 75%+ 2D Canvas 栅格化与合成纹理上传开销。
- **L2017–2018, L2097, L2564–2570, L2595–2600（消除热路径分配与冗余 DOM 写入）**：
  - 预分配 `_tmpHipPos`、`_tmpWpPos`、`_tmpNdc2`、`_tmpAimPoint` 及复用数组 `aliveHitboxes: THREE.Object3D[] = []`（每次 `aliveHitboxes.length = 0` 填充）。
  - L2555–2574 `host.dataset.*` 仅在值变化时写入（或用简单整数计数循环替代 `.filter()` 临时数组）。
- **L2503–2508 & L3079–3096**：
  - 接入 `visibilitychange` 真停/重启 rAF；卸载时调用 `disposeWeapon3D(builtWeapon)`，释放 `groundTex`、`sparkGeo`、`sparkMatCache` 及所有非共享场景几何体/材质。

#### D. `src/game3d/tacticalVehicles3D.ts`（已很干净，补 1 处防误释放保护）
- `animateTankRig` / `animateAircraftRig` 已零分配，`.dispose()` 完备。
- 仅需在 `getVehiclePalette()`（L291–378）中为共享材质和 4 张共享 `CanvasTexture` 标记 `userData.__sharedResource = true`，防止 `TacticalRange3D` ↔ `TacticalRoamArena3D` 切换卸载时 `scene.traverse` 误释放全局缓存池。

#### E. `src/game3d/DeltaVoxel3D.tsx` & `src/game3d/VoxelBase3D.tsx`
- `DeltaVoxel3D.tsx`（L476–477, L1588, L1882）与 `VoxelBase3D.tsx`（L45–46, L411）：
  - 移动端 `setPixelRatio` 上限从 `2` 收紧为 `isTouchDevice ? 1.5 : 2`，低端机关闭 `antialias`。
  - 补充 `visibilitychange` 后台暂停 rAF 护栏与卸载场景资源清理。

---

### 3.2 `@investigator` — `src/App.tsx` 主线程 1Hz 序列化卡顿消除

- **核心问题（`src/App.tsx:L182-187` 与 `L206-245`）**：
  - `setInterval(..., 1000)` 每秒调用 `setState` 修改 `dailyLogs[today].activeSeconds + 1` → 触发整个 `<App />`（含 `<TopHud />` 和 `<WordBreakthrough />`）每秒重渲染，并触发 `useEffect([accountId, state])` 每秒同步执行 `JSON.stringify(state)` + `localStorage.setItem(...)`，在移动端 3D 射击中造成明显 **1Hz 周期性微卡顿**！
- **精准修复方案**：
  1. 用 `pendingActiveSecRef = useRef(0)` 累计活跃秒数，每累计满 **10–15 秒**（或在 `visibilitychange -> hidden` / `pagehide` / 切换 Tab / 组件卸载时）批量合并写回一次 `setState`；
  2. 在 `useEffect([accountId, state])` 中对 `savePlayerState(accountId, state)` 增加 **400ms 防抖**（并在 `pagehide` / `visibilitychange` 隐藏时立即 flush 最新 `stateRef.current`，保证存档 0 丢失！）；
  3. 仅在 `state.soundEnabled` 变化时单独 `useEffect(() => setGlobalSoundEnabled(state.soundEnabled), [state.soundEnabled])`；
  4. **顺手一提**：L7–33 已完成 9 个二级 Tab 的 `React.lazy`（极赞！实测首屏包直降 270+ kB！）。

---

### 3.3 `@feedback_fixer` — `src/components/WordBreakthrough.tsx` 首屏再降 ~100 kB

- `CurriculumSelectorModal`、`DailyFullPlanModal`、`GadgetStudyDockModal` 已完成 `React.lazy`（L121–128，非常赞！）。
- **剩余 2 个重型同步导入（L105 & L119）**：
  - **L105**：`TacticalRoamArena3D`（154 kB 源码，仅点击「3D 自由摸金战场」时才渲染）→ 改为 `const TacticalRoamArena3D = lazy(() => import('../game3d/TacticalRoamArena3D').then((m) => ({ default: m.TacticalRoamArena3D })))`（保留 `import type { RoamArenaResult }`），在 L2269 外包 `<Suspense fallback={...}>`。
  - **L119**：`TacticalTrialModal`（27 kB 源码，仅在弹窗打开时渲染）→ 同样改为 `React.lazy` + `<Suspense fallback={null}>`。
  - **预计收益**：首屏 `index-*.js` 再降 **~95–110 kB（~30 kB gzip）**，登录进入大厅 TTI 进一步显著提速！

---

### 3.4 `@css_stylist` — `src/index.css` 移动端 WebView 60fps 合成规范（对齐 `#78`）

1. **移动端关闭 WebGL 叠加层 `backdrop-filter: blur()`**（全文件共 **22 处**，尤其是 L158 `.top-hud`、L1631 `.mobile-bottom-nav`、L1444 `.fps-modal-backdrop`、L2541 `.wpicker-backdrop`、L3481 `.roam3d-quiz-backdrop`、L2232 `.range3d-pill`、L2268 `.range3d-hud-bottom-slim`、L2282 `.range3d-intel-banner`、L2305 `.range3d-repair-box`、L2322 `.range3d-killfeed`、L2351 `.range3d-fire-btn`、L2390 `.range3d-armory-overlay`、L2450 `.range3d-lobby-dock`、L2734 `.range3d-streak-callout`、L2789 `.range3d-skill-chip`、L2837 `.range3d-extract-card`、L4398 `.roam3d-ammo-pill`、L4435 `.roam3d-gadget-bar`）：
   - 在 `@media (max-width: 768px), (pointer: coarse)` 下统一覆写 `backdrop-filter: none; -webkit-backdrop-filter: none;`，以 `rgba(13, 19, 29, 0.92)` 实色半透背景替代，并在高频刷新 HUD 卡片上加 `contain: layout style;` 隔离回流。
2. **消除 5 处循环 `@keyframes` 的 `box-shadow` 重绘**（改为 GPU 合成属性 `transform` / `opacity`）：
   - **L2805** `@keyframes ultPulse`
   - **L4278** `@keyframes ammoLowPulse`
   - **L4287** `@keyframes ammoEmptyFlash`
   - **L4300** `@keyframes gadgetActivePulse`
   - **L4309** `@keyframes goldDotPulse`（改用 `transform: scale(1 -> 1.35); opacity: 1 -> 0.55;`）
3. **3D 画布容器隔离**：为 `.range3d-stage` / `.roam3d-stage` 增加 `contain: layout paint style;` 与 `touch-action: none;`，阻止滚动联动的整页重绘。

---

## 4. P2 静态资源体积提醒（后续压缩可再省 ~1.8 MB）

当前 `public/assets/` 中 3 张图片合计 **2.04 MB**（且 `LoginGate.tsx` 首屏同时加载其中 2 张 = **1.36 MB**）：
- `public/assets/tactical-valley.jpg`：721 KB（`LoginGate.tsx:L304`, `OpsHub.tsx:L99`）
- `public/assets/operator-avatar.jpg`：636 KB（`LoginGate.tsx:L333`, `TopHud.tsx:L59`）
- `public/assets/mythic-relic.jpg`：686 KB（`VoxelBase.tsx:L448`）

建议后续压缩/转码至合适尺寸（头像 ≤ 256px ~20 KB，背景 ≤ 1280px ~80 KB），微信 4G 首屏图片下载流量立省 **90%+**。
