# 《三角洲行动 · 零号大坝》UE5 电影级写实重构规范（v17 Realism Overhaul）

> **文档归属**：`@lead_designer`（基于 `environmentBuilder3D.ts`、`modes3d.ts`、`TacticalRoamArena3D.tsx`、`TacticalRange3D.tsx`、`StarlightScene3D.tsx` 逐行源码审计）  
> **核心目标**：100% 根除导致 v16 仍显“Q 版 / Roblox / 积木感”的 6 大病根，将全站 3D 场景推升至 ***Delta Force: Zero Dam* UE5 电影级写实军事质感**（女生版同步升维为 **ArchViz 巴黎/伦敦黄昏精品咖啡馆**），同时严守 **手机端 60fps、全套新资产 `≤ 2.2 MB`、0 第三方商标侵权、MP 合规态零破坏**！

---

## 0. v16「为什么仍然显 Q」6 大代码病根逐行定位表

| # | 病根现象 | 源码精确坐标（实查定位） | v17 彻底替换方案 |
| --- | --- | --- | --- |
| 1 | 建筑墙面贴满**荧光青色卡通方窗** + 荧光青绿水池 + 方块大坝 | `environmentBuilder3D.ts:385` (`#38bdf8` 亮青窗)、`L878–949` (`0x0d9488` 发光水 + `BoxGeometry(74,24,9)`)、`L1302/1317/1450` (星港亮青灯带) | 删除所有荧光青窗与发光水；替换为 **`env_zero_dam_backdrop.glb`** + **1024px 写实 `dam_concrete` / `bunker_facade` PBR** + 深灰钢色尾水（`#233038`，`emissive: 0`） |
| 2 | 攻城/空防背景 **9 座平滑 `ConeGeometry` 金字塔** + 120 颗白星星 + 充气枕头沙袋 + 荧光蓝 `HOSTILE` 街机牌 | `modes3d.ts:248–255` (`ConeGeometry(w,h,4)`)、`L258–271` (120 颗星点)、`L317–325` (`RoundedBoxGeometry` 枕头沙袋)、`L115–161` (`#38bdf8` 12px 荧光边) | 删除全部金字塔与星点；接入 **`env_combat_terrain_ring.glb`** + **2K 实景全景天空** + **`prop_hesco_bunker.glb`** + **`env_military_watchtower.glb`**；靶牌改军用哑光喷漆金属风 |
| 3 | 自由探索 **8–10 根 8.2m 彩虹冲天光柱** + 18m 荧光绿柱（像马里奥赛车） | `TacticalRoamArena3D.tsx:1501–1513` (`18m` 绿柱)、`L1576–1585` (`8.2m` 补给箱彩虹柱) | **彻底删除 8.2m 彩虹冲天柱！** 改箱体内置微光 LED 频闪灯 + 地面低姿战术环（`y=0.03m`，靠近/扫描才增亮）；撤离点改**绿灰战术信号烟雾弹羽流** |
| 4 | 3D 改枪台背景仍是户外卡通大坝，毫无军械间沉浸感 | `TacticalRange3D.tsx:2358` (`useBattlefieldEnv = gMode === 'range' \|\| isShowcase`)、`L1068–1133` | 检视时隐藏户外大坝，启用 **`env_gunsmith_armory.glb`**（混凝土暗堡墙 + 洞洞板 + 重型钢工作台 + 5.56 弹药箱 + 顶装工业灯管） |
| 5 | 靶场 `TARGET 01~04` 像发光蓝边街机屏 + 单薄铁杆 | `TacticalRange3D.tsx:1162–1218` (`RoundedBoxGeometry` + `BoxGeometry(0.08,1,0.08)` 细杆) | 挂载 **`env_range_target_stand.glb`**（双液压杆 + 斜面防弹挡板 + 铆钉钢框），靶面改军工暗钢喷漆模板风（骨白大字 + 哑光黄铜暴击铜锣） |
| 6 | 敌人略显大头短腿 Q 版 + 星穹咖啡馆圆柱窗帘/平面窗景 | `build_enemies_glb.py`、`StarlightScene3D.tsx:771–925`（10 根 `CylinderGeometry` 窗帘 + 程序化色块窗景） | 敌人重制为 **7.5 头身真实成人军迷比例**；星穹窗外接入实景 **`london_twilight`** 黄昏全景 + 1K `parquet_oak_marble` PBR + 波浪曲面丝绒帷幔 |

---

## 1. 《三角洲行动 · 零号大坝》UE5 电影级去饱和色板与光照铁律

> **写实第一法则**：真实世界不存在饱和度 `> 60%` 的大面积建筑或自然色。一切建筑、地面、装备必须回归**低饱和、高材质微对比、真实冷暖环境光分离**。

### 1.1 严禁清单（ABSOLUTE BAN LIST）
- **禁止**在任何建筑、窗格、水体、跑道、靶框、光柱上使用荧光青（`#00f5ff` / `#38bdf8` 大面积填充）、荧光绿（`#2dd48a` 冲天柱）、亮品红或纯黑死阴影。
- **禁止**使用任何 `ConeGeometry` 充当山体或屋顶，禁止在白天/黄昏/阴天战场撒 `Points` 白点星辰。
- **禁止**使用 `MeshBasicMaterial` 贴在场景建筑/水体/灯带表面（仅允许保留 100% 必需的文字清晰度靶面和极小 `<6cm` LED 指示灯）。

### 1.2 Delta Force Zero Dam 电影级色板标准

| 材质类别 | 标准写实 Hex 区间 | Metallic | Roughness | 环境光反射 (`envMapIntensity`) | 典型应用 |
| --- | --- | :---: | :---: | :---: | --- |
| **风化现浇混凝土 (`mat_concrete`)** | `#6B7075` ~ `#53585E` | `0.03` | `0.86 ~ 0.94` | `0.55` | 零号大坝坝体、泄洪墩、岗哨碉堡、防撞墩 |
| **旧化沥青 / 潮湿停机坪** | `#3A3E44` ~ `#2B2F35` | `0.06`（雨天 `0.18`） | `0.78`（雨天水渍 `0.16–0.45`） | `0.65`（雨天 `1.15`） | 靶场停机坪、基地道路、撤离停机坪 |
| **氧化军工重钢 (`mat_metal_dark`)** | `#2D333A` ~ `#20252B` | `0.82` | `0.36 ~ 0.48` | `0.95` | 泄洪闸门、靶架液压杆、楼梯、装甲裙板、改枪工作台 |
| **军绿 / 沙色战车涂装 (`mat_metal_primary`)** | 橄榄绿 `#4A5143` / 沙褐 `#8B7E6A` / 战灰 `#4B525A` | `0.35 ~ 0.65` | `0.42 ~ 0.56` | `0.85` | Humvee 装甲车、集装箱、主战坦克、武器机匣 |
| **工业旧化警示黄 (`mat_accent`)** | `#B88A32` ~ `#9E7628`（**严禁亮柠檬黄 `#fde047`！**） | `0.42` | `0.48` | `0.75` | 坝顶龙门吊、钢构扶手、弹药箱锁扣、暴击铜锣 |
| **深色防弹玻璃 (`mat_glass`)** | `#161E24` ~ `#1E2830`（`opacity: 0.42–0.58`） | `0.12` | `0.06` | `1.35` | 岗哨观察窗、Humvee 防弹风挡、武器瞄具镜片 |
| **粗麻袋 / 赫斯科土工笼 (`mat_burlap` / `mat_polymer`)** | 尘褐 `#8C7E68` / 泥灰 `#6E6557` | `0.00` | `0.92 ~ 0.98` | `0.35` | Hesco 掩体、沙袋、迷彩织物、防滑橡胶垫 |
| **电影感日光与雾气** | 晨曦暖阳 `#FFDCB0` + 冷蓝天光 `#8CA6C2` + 远山薄雾 `#7A8590`（`FogExp2` `0.0042–0.0075`） | — | — | — | 与 2K 全景天空 `zerodam_dawn / desert_ops / night_storm` 无缝融合 |

---

## 2. 新增 7 款写实 `.glb` 资产精确规格契约（Phase 1 必守）

> **统一坐标规则**：Blender `export_yup=True` 下 `(x, y, z)_Blender → (x, z, -y)_ThreeJS`。所有环境/载具/掩体在 Blender 内**正面朝 `-Y`**（导出后在 Three.js 精确朝 **`+Z` 面向玩家**），且最低点严格 **`minZ = 0`（Three.js `minY = 0`）**，禁止使用 Draco 压缩（保持原生 glTF 2.0 极速秒开），全部生成无拉伸 Box/Smart UV（`1 UV tile ≈ 2.0m × 2.0m`），7 款新增资产合计体积 **`≤ 2.2 MB`**！

### 2.1 `public/models/env/`（`@scene_3d_artist` 独占 5 款）

| # | 输出文件 | Three.js 精确尺寸 (`W × H × D`) | 必含规范材质槽（匹配 1K PBR 热挂载） | 必含结构与 Pivot 节点 |
| --- | --- | --- | --- | --- |
| 1 | `public/models/env/env_zero_dam_backdrop.glb` | **`44.0m W × 18.0m H × 12.0m D`**（底部 `y=0`，正面朝 `+Z`） | `mat_concrete`（→ `dam_concrete` 1K）、`mat_bunker_wall`（→ `bunker_facade` 1K）、`mat_metal_dark`、`mat_metal_primary`、`mat_accent`（旧化龙门吊黄）、`mat_glass`（深暗防弹窗，0 发光青！） | 5 座斜坡现浇泄洪墩、4 扇内凹钢闸门、顶部公路桥+钢护栏、2 台坝顶轨道龙门吊、粗野主义透平控制楼（内凹百叶通气窗，无发光窗！）、屋顶探照灯塔；预算 `≤ 650 KB` |
| 2 | `public/models/env/env_military_watchtower.glb` | **`5.5m W × 11.0m H × 5.5m D`**（底部 `y=0`） | `mat_concrete`、`mat_bunker_wall`、`mat_metal_dark`、`mat_glass`、`mat_accent`、`mat_emissive`（仅楼顶微型航空障碍红灯 `<8cm`） | 下层斜面装甲通讯地堡 + 重型防爆钢门、外挂Z字钢楼梯与扶手、顶层四面斜角装甲观察哨+暗色防弹玻璃、楼顶 SATCOM 卫星碟与微波天线；可选节点 `pivot_radar`；预算 `≤ 320 KB` |
| 3 | `public/models/env/env_gunsmith_armory.glb` | **`5.5m W × 3.2m H × 2.4m D`**（桌面工作台高精确 **`y = 1.08m`**，后墙位于 `z = -1.1m`，面向 `+Z` 摄像机） | `mat_concrete`（后墙现浇混凝）、`mat_metal_dark`（洞洞板/工作台钢架）、`mat_polymer`（防滑垫）、`mat_metal_primary`（橄榄绿 Pelican 步枪箱/5.56 弹药箱）、`mat_emissive`（顶置双管 LED 工业灯条） | 暗堡混凝土背景墙 + 金属穿孔工具洞洞板（挂战术挂钩/剪影配件）+ 螺栓钢框架重型改枪工作台 + 哑光黑拆解胶垫 + 侧放步枪箱与两只 5.56 弹药箱 + 顶部工业吊灯；空节点 `pivot_weapon_anchor` 置于 `(0, 1.52, 0.05)`；预算 `≤ 350 KB` |
| 4 | `public/models/env/env_combat_terrain_ring.glb` | **360° 环形山脊，内径 `42m` / 外径 `75m` / 峰高 `8m–24m`**（底部 `y = -0.5m` 防止地缝） | `mat_concrete` / `mat_rock`（→ 叠加 `dam_concrete` / `desert_sandstone` / `alpine_snow_rock` 1K 法线）+ 前沿偏流板 `mat_metal_dark` | 真实多层噪声置换雕刻的崎岖岩崖山脊与山谷剪影（100% 取代 `ConeGeometry` 金字塔！）+ 前沿 3 块倾斜风化混凝土机场尾流偏流盾；预算 `≤ 450 KB` |
| 5 | `public/models/env/env_range_target_stand.glb` | **`2.40m W × 2.25m H × 0.85m D`**（底部 `y = 0`，靶面框中心精确对准 `(0, 1.54, 0)`，面向 `+Z`） | `mat_metal_dark`（防弹底座/螺栓框架）、`mat_metal_primary`（斜置防弹偏转甲）、`mat_accent`（双液压镀铬活塞杆与顶挂铜锣支架） | 重型钢板底座 + 前置 45° 斜面跳弹防弹甲 + 双液压举升活塞杆 + 四角带螺栓加固的 `2.14m × 1.32m` 中空靶屏钢框（内腔精确留白容纳 `TacticalRange3D.tsx` 的 `2.02m × 1.18m` 文字屏在 `z = +0.082` 零穿模！）；预算 `≤ 180 KB` |

### 2.2 `public/models/props/`（`@vehicles_3d` 新增 2 款 + UV 升级 2 款）

| # | 输出文件 | Three.js 精确尺寸 (`W × H × D`) | 规范材质槽 | 写实军工细节 |
| --- | --- | --- | --- | --- |
| 6 | `public/models/props/prop_military_humvee.glb` | **`2.20m W × 2.10m H × 4.60m L`**（车轮底面 `y = 0`，车头朝 `+Z`） | `mat_metal_primary`（橄榄绿/沙色防弹车身）、`mat_metal_dark`（防撞杠/轮毂/机枪护盾）、`mat_polymer`（深齿越野胎）、`mat_glass`（内凹暗色防弹风挡）、`mat_accent`（油桶/反光灯） | 标志性宽体斜机盖、前防撞牛栏、内凹防弹挡风玻璃、4 只深花纹越野胎+螺栓轮毂、车顶旋转炮塔环与防弹护盾、车尾备胎与双金属油桶；预算 `≤ 320 KB` |
| 7 | `public/models/props/prop_hesco_bunker.glb` | **`3.60m W × 1.45m H × 1.20m D`**（底部 `y = 0`，正面朝 `+Z`） | `mat_burlap`（→ `hesco_burlap` 1K 编织土工布与沙袋）、`mat_metal_dark`（镀锌铁丝网笼与蛇腹铁丝网立柱）、`mat_concrete`（顶部夯实碎石填土） | 3 联军用 Hesco 铁丝网土工防爆笼 + 顶部凹凸夯实碎石土 + 真实褶皱错落堆叠沙袋顶冠（绝非圆润枕头！）+ 顶缘一排螺旋刀片铁丝网环；预算 `≤ 220 KB` |

### 2.3 敌人 7.5 头身成人军迷比例升级（`@enemy_3d_artist` → `public/models/enemies/*.glb`）
- **根除 Q 版大头短腿比例**：严格遵循真实战术特战人体解剖比例（以 `1.82m` `enemy_trooper.glb` 为基准）：
  - **头盔总高 `0.24m`**（约总身高的 `1/7.5`，旧版偏大显 Q！）；肩宽 `0.50m`；腿长（脚底到髋 `hipY = 0.90m`，占身高 ~49%）；躯干含 JPC 防弹插板背心与三联弹匣袋 `0.58m`；头盔加装 FAST 导轨 + NVG 底座 + Comtac 战术降噪耳机；步枪以标准战术持枪姿态端握于胸前。
  - 保留既有全部关节命名（`pivot_leg_l/r`、`pivot_torso`、`pivot_head`、`pivot_arm_l/r`、`pivot_rotor_1..4`、`pivot_rotary_barrel`），`enemyModels3D.ts` 零改代码即无缝驱动动画！

---

## 3. 7 套 1024px Megascans 级 PBR 贴图 + 3 套 2K 实景全景天空映射规范

`@perf_engineer` 将 Coordinator 生成的高清写实源图处理为无接缝 1024×1024 PBR 贴图集（`public/textures/pbr/<name>_{albedo,normal,roughness}.jpg`）与 2048×1024 全景天空（`public/textures/sky/<name>.jpg`），在 `src/game3d/PhotorealPBR.ts` 中统一加载：

| 资产路径 | 替换目标与 UV 策略 | 电影级光照与反射校准 |
| --- | --- | --- |
| `textures/pbr/dam_concrete_*` | `env_zero_dam_backdrop.glb`、`env_military_watchtower.glb`、`prop_jersey_barrier.glb`、靶场混泥土地面（`normalScale: 0.95`） | `roughness: 0.90`, `metalness: 0.04` |
| `textures/pbr/tarmac_asphalt_*` | `zero_dam` / `space_city` / 攻城前线停机坪路面（`repeat 14×14`）；`storm_rain` 自动压低 `roughness: 0.32` 显湿滑反光 | `roughness: 0.80`（雨天 `0.32`） |
| `textures/pbr/bunker_facade_*` | 零号大坝透平厂房、观察碉堡外墙、战区建筑立面（**100% 取代 `environmentBuilder3D.ts:371` 的青窗画布！**） | `roughness: 0.86`, `metalness: 0.08` |
| `textures/pbr/corrugated_steel_*` | `prop_cargo_container.glb`（20 尺波纹箱）与基地厂房钢墙 | `roughness: 0.46`, `metalness: 0.68` |
| `textures/pbr/gunmetal_wear_*` | 所有 32 枪 `mat_metal_primary`/`mat_metal_dark`、靶架钢框、坦克装甲与改枪台工作台 | `roughness: 0.28`, `metalness: 0.88` |
| `textures/pbr/hesco_burlap_*` | `prop_hesco_bunker.glb` 与所有沙袋掩体 | `roughness: 0.95`, `metalness: 0.0` |
| `textures/pbr/london_twilight.jpg` | `StarlightScene3D.tsx` 拱形落地窗外真实伦敦/欧式黄昏实景背景板（柔焦景深感） | `SRGBColorSpace`, 窗框透光暖灯 |
| `textures/sky/zerodam_dawn.jpg` | `clear_day` / `golden_dusk` 主全景天空球 + `PMREMGenerator.fromEquirectangular(tex)` 真实 HDR 环境光！ | `toneMappingExposure: 1.02`, 暖阳 `#FFDCB0` |
| `textures/sky/desert_ops.jpg` | `sandstorm` / `brakkesh` / `layali_grove` 全景天空 + PMREM | `toneMappingExposure: 1.00`, 沙雾 `#A88966` |
| `textures/sky/night_storm.jpg` | `storm_rain` / `blizzard_night` / 攻城空防 (`siege`) 全景天空 + PMREM | `toneMappingExposure: 0.96`, 冷月 `#8FB0D0` |

---

## 4. Phase 2 五大 3D 场景逐文件精准替换清单

### 4.1 `src/game3d/environmentBuilder3D.ts`（彻底去卡通大坝、去亮青窗、去 Cone 山体）
1. **彻底重写 `generateBuildingTexture`（L371–448）**：移除 `#38bdf8` 亮青窗与 `#fb923c` 霓虹窗，改用深暗哑光内凹玻璃 `#141A22` + 极偶尔微弱暖灰内光 `#484238`；优先在材质上挂载 1K **`bunker_facade`** PBR 贴图集！
2. **零号大坝（`buildZeroDamLandmark`, L838–1038）**：
   - 将 `BoxGeometry(74, 24, 9)` 粗坝体与黄盒子吊机替换为 `mountGlbSwap(..., 'models/env/env_zero_dam_backdrop.glb')`（位于 `(0, 0, damZ)`，`scale = 1.45` 跨度达 `64m` 气势恢宏），两侧对称布置 **`env_military_watchtower.glb`**（`x = ±26, z = damZ + 12`）。
   - 水体 `waterMat`（L877）移除 `emissive: 0x094945` 与 `0x99f6e4` 荧光泡沫，改为深灰钢水色 `color: 0x243138, roughness: 0.14, metalness: 0.42` 反射真实 2K 全景天空！
3. **全景山脊与写实载具掩体**：
   - 全部 5 张地图（尤其 `zero_dam`、`layali_grove`、`arctic_outpost`）外圈挂入 **`env_combat_terrain_ring.glb`**，彻底删除 L1134/L1186/L1721 的 `ConeGeometry` 金字塔山峰！
   - 在大厅/靶场侧翼与自由探索基地内，按既有 `coverBoxes` 碰撞位置停放 **`prop_military_humvee.glb`**（如 `x = -11.5, z = -16, yaw = 0.42`）与 **`prop_hesco_bunker.glb`**，令玩家一进大厅就像置身真实军事前线靶场！
   - 地面材质接入 **`tarmac_asphalt`** / **`dam_concrete`** 1K PBR，取消 `space_city` 亮青色 `0x38bdf8` 屋顶灯条（改低调暗钢+微弱跑道引航点）。

### 4.2 `src/game3d/modes3d.ts`（攻城/空防/星库/推塔写实重塑）
1. **删除 `L248–255` 9 座 `ConeGeometry` 金字塔与 `L258–271` 120 颗白星星**：改为挂载 **`env_combat_terrain_ring.glb`** + 2K `night_storm` / `zerodam_dawn` 全景天空。
2. **删除 `L317–325` 充气枕头沙袋**：前沿防线改用 **`prop_hesco_bunker.glb`**（左右两侧配 **`env_military_watchtower.glb`** + 停放 **`prop_military_humvee.glb`**），地面挂载 **`tarmac_asphalt`** 1K PBR！
3. **重写 `paintHoloTag`（L99–201）**：废除 12px 发光亮青 `#38bdf8` 街机框，改用 **Delta Force 军用光学模板风格**：深炭橄榄半透底 `rgba(11, 14, 18, 0.88)` + 细锐 `3px` 暗钢边（悬停/锁定转哑光战术金 `#C8A665`，命中转翡翠 `#2DD48A`）+ 四角 14px 军用准星折线角标 + 超清晰骨白 `#F4F6FA` 大字词条（确保手机与桌面远距 100% 清晰可读！）。

### 4.3 `src/game3d/TacticalRoamArena3D.tsx`（消灭 8.2m 彩虹冲天柱！）
1. **彻底删除 L1576–1585 全部补给箱 8.2m 彩虹光柱 (`CylinderGeometry(0.16, 0.36, 8.2)`)**！
   - 替换为：**箱盖内置低矮战术频闪灯（`0.12m` 扁平胶囊光点）+ 贴地微光指示环（`RingGeometry(0.75, 0.92, 24)`, `y = 0.03`, `opacity = 0.16`）**，仅当玩家靠近 `< 11m` 或开启「侦察扫描箭」时临时提亮至 `0.48`——既保持 100% 游戏可寻路性，又彻底告别马里奥赛车既视感！
2. **彻底删除 L1501–1513 18m 荧光绿柱 (`padBeam`)**：
   - 在撤离停机坪中央放置军用信号烟雾罐 + 轻量级 18 粒子循环飘升的**低饱和军绿灰战术信号烟羽（`#6B8E78`, `opacity: 0.28`, 上升至 `5.5m` 柔和消散）** + 四角停机坪琥珀频闪信标。
3. **全景天空 + PMREM**：同步接入 `PhotorealPBR.ts` 2K 全景天空与 `PMREM`，全地形无缝叠加 1K PBR，战区实装 Humvee 与 Hesco 掩体。

### 4.4 `src/game3d/TacticalRange3D.tsx`（Delta Force 专属暗堡改枪台 + 液压防弹靶架）
1. **360° 改枪室专属军械暗堡（`armoryPedestalGroup`, L1068–1133 & L2358）**：
   - 将 `L2358` 改为 `const useBattlefieldEnv = gMode === 'range' && !isShowcase;`（进入改枪台时隐藏户外大坝，切换场景背景为 `#12151A` 并挂入 **`models/env/env_gunsmith_armory.glb`** 于 `(0, 0.28, -1.65)`！）。
   - 用温暖顶置工业灯管光（`0xfff1dc`）+ 冷钢侧逆光（`0x9bb5d4`）打亮枪身 `gunmetal_wear` 1K 拉丝微磨损纹理，彻底呈现 *Delta Force / COD* 军械库大片既视感！
2. **液压防弹靶架（L1146–1218）**：
   - 将 4 组靶架的简易铁箱与双细杆替换为 **`models/env/env_range_target_stand.glb`**（保持上排竖屏隐藏底座防穿模逻辑与 `bodyHitbox` / `headHitbox` 射线检测零改动！）。
   - 将 `paintTargetPlate` 重塑为**风化暗钢喷漆军事靶板**：哑光炭灰底 `#161A20`、四周 `4px` 旧化钢框 `#4B545E`（锁定高亮 `#D4A853`）、左上 stenciled `01`–`04` 编号、骨白大字词条 `#F4F6FA`，彻底告别蓝边电子街机屏！

### 4.5 `src/starlight/StarlightScene3D.tsx`（女生版同步升维 ArchViz 写实精品馆）
1. **窗外实景**：拱形窗外平铺柔焦实景 **`textures/pbr/london_twilight.jpg`**，替代扁平程序化色块建筑。
2. **地面与台面 1K PBR**：接入 `parquet_oak_marble` 法式人字橡木与卡拉拉白大理石法线/粗糙度贴图。
3. **帷幔与萌宠质感**：将 10 根圆管 `CylinderGeometry` 窗帘改为柔滑弯曲褶皱丝绒面（`roughness: 0.78`），萌宠材质升级柔和绒毛粗糙度（`0.76`）+ 高光双层玻璃眼珠，与写实巴黎甜品台浑然一体。

---

## 5. 验收硬标准（v17 Visual QA Sign-Off Gate）

- [ ] **0 Q 版 / Roblox 残留**：大厅、改枪台、攻城空防、自由探索 4 张主视图中 **0 荧光青方窗、0 `ConeGeometry` 金字塔、0 8.2m 彩虹冲天柱、0 18m 绿柱、0 充气枕头沙袋**。
- [ ] **Delta Force Zero Dam 电影感**：2K 实景全景天空 + 真实 PMREM 枪钢/湿滑地面反射 + 1K 无缝风化混凝土/柏油/波纹钢/赫斯科 PBR + Humvee 装甲车 + 零号大坝泄洪闸与岗哨 + 专属暗堡改枪工作台。
- [ ] **真实比例与可读性**：7.5 头身真实特战敌人 + 液压钢框靶板清晰骨白单词（儿童 0 考试词、MP 0 枪械合规态 100% 完好）。
- [ ] **性能零退化**：25+7 全部 `.glb` 体积达标，桌面 `1440×900` & 手机 `390×844` 均 0 Console/WebGL 报错、手机保持 `0` `backdrop-filter` 与 60fps 流畅运行！
