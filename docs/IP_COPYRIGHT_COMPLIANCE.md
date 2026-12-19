# 双宇宙知识产权与版权合规全量审计及脱敏执行清单（IP & Copyright Compliance Spec）

> **审计基准**：微信小程序《运营规范》第 2.5.6 条 &《常见拒绝情形》第 1.1 条 · Apple App Store Review Guidelines 4.1 / 5.2 · 《中华人民共和国商标法》《著作权法》《反不正当竞争法》  
> **适用范围**：双宇宙全量代码（`src/`、`index.html`、`miniprogram/`、`public/`、`README.md`）  
> **双宇宙正式原创品牌**：  
> - **男生战术宇宙**：**《苍穹行动 · 战术词域》 (`APEX LEXICON`)**（短称：`苍穹 3D 靶场`）  
> - **女生梦想宇宙**：**《星穹手账 · 梦想咖啡与时尚学院》 (`STARLIGHT ATELIER`)**

---

## 1. 全量审计摘要与工程安全铁律

### 1.1 现网代码扫描结论（实测基线）
对全仓 `src/`、`index.html`、`miniprogram/`、`README.md` 与 `package.json` 进行只读扫描后，共识别出 **615 处第三方游戏/枪械/跨游元素文本风险点**（分布在 40+ 个文件中），核心集中在 5 类：
1. **腾讯 /《三角洲行动》强关联元素（极高危）**：品牌名「三角洲 / DELTA」、货币「哈夫币」、阵营与角色「阿萨拉 / 哈夫克 / 赛伊德 / 露娜 / 蜂医 / GTI」、地图「零号大坝 / 长弓溪谷 / 航天基地 / 巴克什」、玩法名「烽火地带 / 全面战场 / 黑鹰突击」、道具与典藏「曼德尔砖 / 非洲之心 / 王者之剑 / 神域忆章 / 棱镜攻势 / 微光赛季」。
2. **腾讯 /《王者荣耀》与微软 /《我的世界》标志性元素（高危）**：7 阶原样段位名（`倔强青铜 → 最强王者`）、`王者荣耀纪念碑`、`我的世界体素沙盒`、`下界合金`、`红石`、`附魔`、及 3 处词库/例句提及 `Minecraft` / `王者荣耀`。
3. **真实世界枪械与军工注册商标（高危 · App Store 重点审查）**：全仓 `src/data/gameCatalog.ts` 中全部 **32 把武器**多数直接使用真实军工商标（如 `HK416`、`MP5SD`、`SCAR-H`、`Vector`、`Desert Eagle/沙漠之鹰`、`AWM`、`M870`、`M249`、`AKM`、`P90`、`QBZ95-1`、`AUG`、`G18`、`UZI`、`MP7` 等），以及护甲中的 `凯夫拉 (Kevlar)`。
4. **教材同步与地区真题版权边界（中危 · 须补免责声明）**：使用「人教版 / 外研版 / 译林版 / 沪教牛津 / 北师大 / 冀教」属于《商标法》**指示性合理使用**，但必须附带「非官方独立教辅」免责声明，且严禁抄录原版课文、插图或官方录音。
5. **静态图片资产溯源（上线前必查）**：`public/assets/` 下存在 3 张静态 JPG（`operator-avatar.jpg`、`mythic-relic.jpg`、`tactical-valley.jpg`），上线前须确认 100% 原创/确权。
6. **核心优势（零风险资产）**：全部 3D 武器/场景/载具/敌人/萌宠均为 Three.js 程序化建模（**0 盗版 `.glb` 模型**）；全部音效均为 Web Audio API 实时合成（**0 版权音频**）；全部依赖（`react`/`three`/`lucide-react`/`vite`）均为 MIT/ISC/Apache-2.0（**0 GPL 风险**）；已移除外部 Google Fonts（**0 商用字体未授权风险**）。

### 1.2 工程脱敏黄金铁律（零破档原则）
> **⚠️ 严禁修改持久化键名与内部枚举 ID！**
> 1. **必须保留不变**：所有 `localStorage` 存储前缀（`delta_lexicon_save_v1_*`、`delta_lexicon_k12_v1_*`、`delta_lexicon_eco_v1_*`、`delta_lexicon_region_v1_*`、`delta_lexicon_cosmetics_v1_*`、`delta_lexicon_billing_v1_*`、`delta_lexicon_tournament_v1_*`、`starlight_atelier_v1_*`）、全部 32 把武器内部 `id`（`wp-basic`, `wp-mp5`, `vector_pulse`, `m870_dragon`, `k437_blade` 等）、地图/皮肤/材料/建筑内部键名（`zero_dam`, `excalibur_angel`, `netherite`, `redstone`, `lapis` 等），确保老用户存档与自动化测试 **100% 向后兼容、零数据丢失**。
> 2. **100% 彻底替换**：所有用户可见中文/英文文案、HTML `<title>` / `<meta>`、小程序 `navigationBarTitleText` / 分享标题 / 战报文本、控制台日志前缀及文档宣传词。

---

## 2. 男生战术宇宙（《苍穹行动 · 战术词域》）脱敏替换总字典

### 2.1 品牌、货币、地图、阵营、模式与典藏外观映射表

| 风险类别 | 原侵权/高危文案（必须清除） | 100% 原创合规替换文案 | 备注（内部 ID 保持不变） |
| :--- | :--- | :--- | :--- |
| **主品牌名** | `三角洲：词境突围` / `三角洲行动` / `《三角洲行动》` | **`苍穹行动 · 战术词域`**（短称：**`苍穹行动`**） | 商标注册建议同步查重第 9 / 41 类 |
| **靶场短称** | `三角洲 3D 靶场` | **`苍穹 3D 靶场`** | `TopHud.tsx` 主标 |
| **英文代号** | `DELTA LEXICON` / `Delta Force` / `DELTA EXTRACTION` | **`APEX LEXICON`** / **`APEX EXTRACTION`** | 严禁搭配 `Legends` 字样以避开 EA 商标 |
| **游戏货币** | `哈夫币` | **`星盾币`** | 内部字段 `havocCoins` 保留不动 |
| **组织机构** | `GTI 特勤局` | **`苍穹特勤署`** | `deltaCosmetics.ts` |
| **敌对阵营/兵种** | `阿萨拉` / `阿萨拉突击兵` / `阿萨拉数码沙` | **`铁幕游骑`** / **`铁幕游骑兵`** / **`铁幕荒漠数码`** | `enemyModels3D.ts`, `deltaCosmetics.ts` |
| **重装阵营** | `哈夫克` / `哈夫克重装机甲兵` / `哈夫克量子实验室` | **`星穹重卫`** / **`星穹重装机甲兵`** / **`苍穹量子实验室`** | `enemyModels3D.ts`, `deltaCosmetics.ts` |
| **总 BOSS 名** | `赛伊德` / `赛伊德 · 哈夫克指挥官` | **`红隼指挥官`** / **`红隼 · 星穹重卫指挥官`** | `enemyModels3D.ts` |
| **干员道具名** | `露娜` / `露娜声呐透视` / `露娜侦察扫描脉冲` / `LUNA-RECON` | **`猎鹰`** / **`猎鹰声呐透视`** / **`猎鹰侦察扫描脉冲`** / **`FALCON-RECON`** | `tacticalEcosystem.ts`, `TacticalRoamArena3D.tsx` |
| **干员道具名** | `蜂医同款烟幕` / `M67-FRAG` / `M18-SMOKE` | **`战术快展烟幕`** / **`T67-FRAG`** / **`T18-SMOKE`** | `tacticalEcosystem.ts` |
| **5 张经典战区** | `零号大坝` / `零号大坝迷彩` | **`沧澜水坝`** / **`沧澜水坝迷彩`** | 内部 `id: 'zero_dam'` 不变 |
| **5 张经典战区** | `长弓溪谷` / `长弓古镇` | **`翠岭溪谷`** / **`翠岭古镇`** | 内部 `id: 'layali_grove'` 不变 |
| **5 张经典战区** | `航天基地` / `航天基地·2046` | **`星港基地`** / **`星港基地·2046`** | 内部 `id: 'space_city'` 不变 |
| **5 张经典战区** | `巴克什` / `巴克什古城` / `巴克什安全屋` / `巴克什皇室` | **`赤沙古城`** / **`赤沙安全屋`** / **`赤沙古殿`** | 内部 `id: 'brakkesh'` 不变 |
| **5 大作战模式** | `烽火地带` / `空降烽火地带` | **`苍穹突围`** / **`空降苍穹突围`** | 内部 `mode: 'roam'` 不变 |
| **5 大作战模式** | `全面战场` / `出击全面战场` | **`全域空防`** / **`出击全域空防`** | 内部 `mode: 'siege'` 不变 |
| **5 大作战模式** | `黑鹰突击` / `黑鹰攻坚推塔` / `黑鹰通讯官` / `黑鹰勋章` | **`苍鹰突击`** / **`苍鹰攻坚推塔`** / **`苍鹰通讯官`** / **`苍鹰勋章`** | 规避《黑鹰坠落》影视/游戏名 |
| **5 大作战模式** | `金库摸金` / `特勤靶场` | 保留通用词；副标题去除「非洲之心与曼德尔砖」→ **`赤星晶核与量子词砖`** | `deltaCosmetics.ts` |
| **核心战利品** | `曼德尔砖` / `曼德尔词境方砖` / `曼德尔微砖` / `曼德尔典藏` / `MANDEL COLLECTION` | **`量子词砖`** / **`量子词境方砖`** / **`量子微砖`** / **`苍穹典藏 · 圣金`** / **`APEX COLLECTION`** | `gameCatalog.ts`, `deltaCosmetics.ts`, `TacticalRoamArena3D.tsx`, `WordBreakthrough.tsx` |
| **核心战利品** | `非洲之心` / `非洲之心·红晶词核` | **`赤星之心`** / **`赤星之心 · 红晶词核`** | 规避标志性大红道具名 |
| **T7 典藏外观** | `王者之剑` / `王者之剑 · 天使圣光` / `王者之剑 · 恶魔炽焰` / `王者之剑 · 花瓣圣印` / `圣剑微章` | **`圣光剑影`** / **`圣光剑影 · 辉光圣刃`** / **`圣光剑影 · 绯红魔刃`** / **`圣光剑影 · 花瓣圣印`** / **`圣刃微章`** | 内部 `id: 'excalibur_angel' / 'excalibur_demon'` 不变 |
| **T7 典藏挂件** | `神域忆章` / `吞天凶狼典藏图腾` | **`星狼徽章`** / **`苍穹星狼典藏图腾`** | `deltaCosmetics.ts`, `WordBreakthrough.tsx`, `ParentMembershipPanel.tsx` |
| **皮肤/赛季名** | `棱镜攻势 · 极光` / `微光赛季` / `微光圣羽金纹` | **`极光棱镜 · 幻彩`** / **`星辉赛季`** / **`星辉圣羽金纹`** | 去除「三角洲人气系列」描述 |

### 2.2 跨游戏段位、体素建筑、材料与词库例句脱敏表（《王者荣耀》&《我的世界》清零）

| 原高危文案 | 100% 原创合规替换文案 | 涉及文件 |
| :--- | :--- | :--- |
| `倔强青铜` → `秩序白银` → `荣耀黄金` → `尊贵铂金` → `永恒钻石` → `至尊星耀` → `最强王者` | **`苍穹青铜`** → **`锋锐白银`** → **`耀星黄金`** → **`苍穹铂金`** → **`恒星钻石`** → **`天穹星耀`** → **`苍穹统帅`** (`COMMANDER`) | `src/data/gameCatalog.ts`, `src/data/sectors.ts` |
| `王者荣耀纪念碑` | **`苍穹荣誉纪念碑`** | `src/data/gameCatalog.ts` |
| `3D 我的世界体素沙盒 × 三角洲军械锻造 × 大红收藏馆` | **`3D 体素战术基地 × 苍穹军械锻造 × 绝密收藏馆`** | `src/components/VoxelBase.tsx` |
| `下界合金` / `下界合金泰坦重甲` / `下界红石方舟核心` (`Netherite`) | **`星钛合金`** / **`星钛合金泰坦重甲`** / **`星钛赤能方舟核心`** (`Star-Titan Alloy`) | `gameCatalog.ts`, `BountyBoard.tsx`, `OpsHub.tsx`, `sectors.ts`（保留键 `'netherite'`） |
| `红石能量` / `红石语法工坊` / `红石全息语义雷达` | **`赤能晶体`** / **`赤能语法工坊`** / **`赤能全息语义雷达`** | `gameCatalog.ts`（保留键 `'redstone'`） |
| `附魔词典台` / `附魔青金石` | **`星纹词典台`** / **`星蓝晶石`** | `gameCatalog.ts`, `sectors.ts`（保留键 `'lapis'`） |
| `轻型凯夫拉战术背心`（Kevlar 为杜邦商标） | **`轻型芳纶复合战术背心`** | `src/data/gameCatalog.ts:1424` |
| `王者荣耀 VICTORY！` / `类似三角洲背包` / `三角洲“大红”就是` | **`排位胜利 VICTORY！`** / **`类似战术背包`** / **`行动中的“绝密大红”就是`** | `src/data/vocab.ts` (`L204`, `L276`, `L980`) |
| `Minecraft 里的方块也是 block！` | **`积木与体素世界里的方块也是 block！`** | `src/data/vocabFull8aPart1.ts:90` |
| `Alex loves Minecraft and architecture.` | **`Alex loves voxel design and architecture.`** | `src/data/haidianExam.ts:810` |

### 2.3 全部 32 把枪械商标脱敏全映射表（`src/data/gameCatalog.ts`）

> 严格保留全部 32 个内部 `id`，**仅更新用户可见 `name` 与描述文本**，100% 消除 Heckler & Koch、FN Herstal、KRISS USA、Remington、Accuracy International、Magnum Research、Kalashnikov、Steyr、Beretta、Glock 等真枪商标风险：

| # | 内部 `id`（不动） | 品类 | 原真实枪械商标名 | 脱敏后原创战术代号 |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `wp-basic` | 突击步枪 | `M4A1 战术突击步枪` | **`M4-T 战术突击步枪`** |
| 2 | `ar-car15` | 突击步枪 | `CAR-15 战术卡宾步枪` | **`C-15 战术卡宾步枪`** |
| 3 | `ar-akm` | 突击步枪 | `AKM 突击步枪` | **`AK-47X 突击步枪`** |
| 4 | `ar-qbz95` | 突击步枪 | `QBZ95-1 无托步枪` | **`QB-95 无托步枪`** |
| 5 | `wp-iron` | 突击步枪 | `K416 (HK416) 幽灵特战步枪` | **`K-416 幽灵特战步枪`** |
| 6 | `ar-aug` | 突击步枪 | `AUG 光学突击步枪` | **`AU-77 光学突击步枪`** |
| 7 | `wp-scar` | 突击步枪 | `SCAR-H 沙漠重型战斗步枪` | **`SC-H 沙漠重型战斗步枪`** |
| 8 | `ar-asval` | 突击步枪 | `AS Val 微声突击步枪` | **`AS-9 微声突击步枪`** |
| 9 | `k437_blade` | 突击步枪 | `K437 · 王者之剑突击步枪` | **`K-437 · 圣光剑影步枪`** |
| 10 | `smg-uzi` | 冲锋枪 | `UZI 微型冲锋枪` | **`UZ-9 微型冲锋枪`** |
| 11 | `wp-mp5` | 冲锋枪 | `MP5SD 暗夜消音冲锋枪` | **`MP-5S 暗夜消音冲锋枪`** |
| 12 | `vector_pulse` | 冲锋枪 | `Vector · 声波脉冲冲锋枪` | **`V-45 · 声波脉冲冲锋枪`** |
| 13 | `smg-mp7` | 冲锋枪 | `MP7 穿甲冲锋枪` | **`MP-7X 穿甲冲锋枪`** |
| 14 | `smg-p90` | 冲锋枪 | `P90 水平弹匣冲锋枪` | **`PDW-90 水平弹匣冲锋枪`** |
| 15 | `m870_dragon` | 霰弹枪 | `M870 · 龙息词阵霰弹枪` | **`SG-870 · 龙息词阵霰弹枪`** |
| 16 | `sg-m1014` | 霰弹枪 | `M1014 半自动破门霰弹枪` | **`SG-1014 半自动破门霰弹枪`** |
| 17 | `sg-s12k` | 霰弹枪 | `S12K 弹匣连发霰弹枪` | **`S-12K 弹匣连发霰弹枪`** |
| 18 | `lmg-m249` | 轻机枪 | `M249 班用弹链机枪` | **`M-249 班用弹链机枪`** |
| 19 | `lmg-qjb201` | 轻机枪 | `QJB201 新锐弹鼓机枪` | **`MG-201 新锐弹鼓机枪`** |
| 20 | `lmg-pkm` | 轻机枪 | `PKM 重装通用机枪` | **`PK-762 重装通用机枪`** |
| 21 | `dmr-mini14` | 精准射手 | `Mini-14 射手步枪` | **`MN-14 射手步枪`** |
| 22 | `dmr-sks` | 精准射手 | `SKS 战术射手步枪` | **`SK-56 战术射手步枪`** |
| 23 | `dmr-vss` | 精准射手 | `VSS 微声神射步枪` | **`VS-9 微声神射步枪`** |
| 24 | `dmr-sr25` | 精准射手 | `SR-25 精准射手步枪` | **`SR-762 精准射手步枪`** |
| 25 | `snp-m700` | 狙击步枪 | `M700 轻量战术栓狙` | **`SN-700 轻量战术栓狙`** |
| 26 | `snp-r93` | 狙击步枪 | `R93 直拉栓极速狙` | **`RS-93 直拉栓极速狙`** |
| 27 | `wp-diamond` | 狙击步枪 | `AWM 绝密穿甲重狙` | **`AW-98 冰川穿甲重狙`** |
| 28 | `pst-g18` | 手枪副武 | `G18 全自动战术手枪` | **`GL-18 全自动战术手枪`** |
| 29 | `pst-93r` | 手枪副武 | `93R 三连发战术手枪` | **`BR-93 三连发战术手枪`** |
| 30 | `pst-deagle` | 手枪副武 | `沙漠之鹰重口径手炮` | **`DE-50 沙暴重型手炮`** |
| 31 | `spc-bow` | 实验特战 | `复合战术弓 · 猎鹰` | **`复合战术弓 · 苍鹰`** *(原创合规)* |
| 32 | `wp-railgun` | 实验特战 | `GAUSS-X 天穹磁轨炮` | **`GAUSS-X 苍穹磁轨炮`** *(原创合规)* |

---

## 3. 女生梦想宇宙（《星穹手账 · 梦想咖啡与时尚学院》）零侵权红线规范

本宇宙为全新 100% 原创模块（`src/starlight/*` + `src/data/youthCultureDeck.ts`），所有研发、文案与美术人员必须严守以下 **6 条零容忍红线**：

| 合规域 | 严禁出现的侵权/高危元素（Zero Tolerance） | 原创安全替代方案 |
| :--- | :--- | :--- |
| **1. 品牌与竞品隔离** | 严禁使用米哈游《崩坏：星穹铁道》任何设定词（列车/星核/开拓者/星琼/三月七/流萤等）或叠纸《闪耀暖暖/无限暖暖》文案与商标词 | 固定使用官方定名 **《星穹手账 · 梦想咖啡与时尚学院》 (`STARLIGHT ATELIER`)**；货币统一为 **`星尘币`**；T7 礼裙统一为 **`星穹圣光礼裙 · 晨曦星羽 / 绯夜玫瑰`** |
| **2. 真人明星与偶像** | 严禁任何国内外真人歌手/演员/男团女团/虚拟歌姬名称、应援口号、肖像或真实专辑名（如周杰伦、时代少年团、TFBOYS、BLACKPINK、Taylor Swift、初音未来等） | 100% 原创校园/虚拟乐团 **`「星音社 · NOVA ECHO」`**，正向励志舞台英文问答与节奏打拍，引导健康追梦审美 |
| **3. 动漫、潮玩与萌宠** | 严禁三丽鸥（Hello Kitty/库洛米/玉桂狗/美乐蒂）、迪士尼（玲娜贝儿/星黛露/艾莎）、宝可梦/任天堂、泡泡玛特（LABUBU/Molly）、吉伊卡哇（Chiikawa）、蛋仔派对等任何形象或名称 | 8 只原创萌宠（`布偶猫·奶糖 / 垂耳兔·糯米 / 柯基·布丁 / 柴犬·柚子 / 三花猫·团子 / 雪鸮·星羽 / 小狐狸·琥珀 / 独角小马·星尘`）+ 18 件原创谷子（吧唧/亚克力立牌/镭射透卡/星光挂件） |
| **4. 茶饮与咖啡品牌** | 严禁喜茶、霸王茶姬、蜜雪冰城、奈雪、茶百道、古茗、瑞幸、星巴克、CoCo、一点点、沪上阿姨及独家注册爆品名（如「伯牙绝弦」「多肉葡萄」「冰鲜柠檬水」） | 16 款原创特调命名（如 `云朵白桃乌龙 / 星海椰香拿铁 / 青提冰萃气泡 / 草莓厚乳麻薯 / 焦糖烤布蕾奶茶` — *提示：用「椰香拿铁」替代「生椰拿铁」彻底规避商标争议*）+ 标准地道英文点单语块（`half sugar, less ice, oat milk`） |
| **5. 版权音乐与热梗** | 严禁嵌入任何受版权保护的歌曲音频、主旋律 MIDI 或原版商业歌词；严禁低俗/饭圈互撕/控评/拉踩梗 | `starlightSound.ts` 100% Web Audio API 原创程序化合成；`youthCultureDeck.ts` 仅收录健康正向、家长认可的 2025–2026 分龄校园双语热词（K1–K3 / K4–K6 / K7–K9 / K10–K12） |
| **6. 世界城市地标建筑** | 严禁使用真实摄影版权图、真实高校官方校徽（牛津/剑桥官方纹章）或直接复刻法国埃菲尔铁塔受版权保护的夜间闪烁灯光秀图案 | `StarlightScene3D.tsx` 仅使用 100% 原创低多边形艺术化剪影窗景（伦敦雨雾书店/巴黎塞纳甜品屋/牛津秋日学院/京都木檐樱花茶馆/极光玻璃花房），巴黎窗景优先采用日光/暖金黄昏色调 |

---

## 4. 教材同步、开源依赖与静态资产合规核查

### 4.1 教材版本与地方考情（「指示性合理使用」4 项强制条款）
1. **允许范围**：在 `k12Curriculum.ts`、`regionCurriculumMap.ts`、`LoginGate.tsx` 中标示「适配人教版 / 外研版 / 译林版 / 沪教牛津 / 北师大 / 冀教教材教学进度」属于我国《商标法》允许的**指示性合理使用**。
2. **严禁行为**：不得复制、扫描原版教材正文课文、配套插图、原声 MP3 录音或出版社官方 Logo；不得直接抓取商业题库（如学科网/万唯/五三）带版权原卷。
3. **命题标注规范**：所有本地练习题统一标注为 **`「本地中考/期末考点风向 · 原创改编模拟题」`**。
4. **必加免责声明（放置于登录页底部、课程选择弹窗底部与小程序隐私/关于页）**：
   > 「本应用为独立研发的英语同步学习辅助工具，与人民教育出版社、外语教学与研究出版社、译林出版社等教材出版机构无官方授权或从属关系；全部例句、情景对话与专项训练题均为贴合新课标与各省市考情风向的原创及改编内容。」

### 4.2 静态图片、字体、3D 模型与开源许可证审计
| 资产类别 | 当前状态 | 风险评级 | 上线前整改动作 |
| :--- | :--- | :---: | :--- |
| **3D 模型** (`src/game3d/*`, `src/starlight/*`) | 100% Three.js 代码程序化几何体 | **安全（低）** | 保持现状；移除 `weapons3d.ts` / `modes3d.ts` 注释中的真枪/他游名称 |
| **音频音效** (`sound.ts`, `starlightSound.ts`) | 100% Web Audio 合成 + 系统 TTS | **安全（低）** | 保持现状；绝不引入未授权 MP3/BGM |
| **字体资源** (`index.html`, `src/index.css`) | 100% 系统原生字体栈（已清 Google Fonts） | **安全（低）** | 严禁打包未获商业授权的第三方 `.ttf/.woff2` 字体 |
| **开源依赖** (`package.json`) | `react`/`three`/`vite`/`typescript`/`oxlint` (MIT/Apache-2.0)、`lucide-react` (ISC) | **安全（低）** | 保持零 GPL 依赖 |
| **静态图片** (`public/assets/*.jpg`) | `operator-avatar.jpg`、`mythic-relic.jpg`、`tactical-valley.jpg` | **待确权（中）** | 上线前确认上述 3 张 JPG 均为自有原创/合法 AI 生成且无他游水印；若存疑，立即替换为 100% 原创自绘/SVG 战术徽章；清理未使用的模板图 `src/assets/hero.png` |

---

## 5. 按文件拆解的一键脱敏执行清单（5 个零冲突并行批次）

工程师按以下 5 个互不重叠批次即可在一轮内完成全仓 100% 脱敏清零（**仅改用户可见文本与元数据，绝不改 `localStorage` 键名与内部对象 `id`**）：

### Batch 1 — 品牌外壳、微信小程序与跨端桥接（11 个文件）
| 文件路径 | 必改项（精确目标） |
| :--- | :--- |
| `index.html` | `<title>` → `苍穹行动·战术词域 × 星穹手账｜全学段 3D 英语学习`；`<meta description>` 去除 `DELTA LEXICON`；启动文案 → `APEX LEXICON · 战术系统初始化…` |
| `miniprogram/app.json` & `pages/index/index.json` | `navigationBarTitleText` → `苍穹词域 · 星穹手账`（或单宇宙标题 `苍穹行动：战术词域`） |
| `miniprogram/app.js` & `pages/index/index.js` | `shareTitle` / 兜底标题由 `三角洲：词境突围` → `苍穹行动·战术词域｜3D趣味闯关学英语，全学段免费畅学`；日志前缀 `[DeltaLexicon MP]` → `[ApexLexicon MP]` |
| `miniprogram/pages/index/index.wxml` & `pages/report/index.wxml` | `DELTA LEXICON` → `APEX LEXICON` |
| `miniprogram/pages/report/index.js` & `pages/pay/index.js` | 分享标题 `三角洲：词境突围` → `苍穹行动 · 战术词域`；日志前缀同步更新 |
| `miniprogram/project.config.json` & `miniprogram/README.md` & `README.md` | 项目描述、标题、`npx cap init` 包名由 `com.deltalexicon.app` → **`com.apexlexicon.app`**，中文品牌名全面替换 |
| `src/platform/platformBridge.ts` | 文件头注释与 `formatDailyShareReportText` 抬头 `三角洲：词境突围` → `苍穹行动 · 战术词域`（注：`window.DeltaLexiconNative` 可保留别名兼容并优先支持 `window.ApexLexiconNative`） |

### Batch 2 — 核心战术数据目录（8 个文件，最高命中密度）
| 文件路径 | 命中数 | 必改项（精确目标） |
| :--- | :-: | :--- |
| `src/data/gameCatalog.ts` | 84 | ① 全部 **32 把武器 `name`** 按第 2.3 节表脱敏（保留 `id`）；② 7 阶 `RANK_LADDER` 段位名按第 2.2 节替换为 `苍穹青铜 → 苍穹统帅`；③ `LOOT_POOL` 去除 `曼德尔/三角洲/非洲之心/下界红石`；④ `MATERIAL_META` 与 `BASE_BUILDINGS` 将 `下界合金/红石/附魔/王者荣耀纪念碑` 改为 `星钛合金/赤能晶体/星纹词典台/苍穹荣誉纪念碑`；⑤ `凯夫拉` → `芳纶复合` |
| `src/data/deltaCosmetics.ts` | 58 | ① `RARITY_META.collection` 改为 `苍穹典藏 · 圣金` / `APEX COLLECTION`；② `DELTA_SKINS` 全面替换 `GTI/长弓溪谷/哈夫克/棱镜攻势/三角洲/巴克什/航天基地/王者之剑/微光赛季/曼德尔砖` → 见第 2.1 节；③ `WEAPON_CHARMS` 替换 `黑鹰勋章/曼德尔微砖/非洲之心/神域忆章/吞天凶狼/圣剑微章` → `苍鹰勋章/量子微砖/赤星之心/星狼徽章/圣刃微章`；④ `WEAPON_SPRAYS` 替换 `零号大坝/阿萨拉/微光/王者之剑`；⑤ `DELTA_MISSION_MODES` 替换 `烽火地带/全面战场/黑鹰突击` 与副标题 |
| `src/data/battlefieldMaps.ts` | 34 | 4 张地图显示名与描述替换为 **`沧澜水坝`、`翠岭溪谷`、`星港基地`、`赤沙古城`**（保留内部 `id`：`zero_dam` 等不变！） |
| `src/data/sectors.ts` | 20 | 所有 `unitLabel`、`tacticalName`、`description` 与 30 天计划中的 `零号大坝/长弓古镇/巴克什/航天基地/哈夫币/非洲之心/下界合金/秩序白银/至尊星耀/最强王者/AWM` 全部按第 2 节映射替换 |
| `src/data/tacticalEcosystem.ts` | 5+ | 道具 `codename/tagline` 替换 `M67-FRAG/M18-SMOKE/LUNA-RECON/蜂医/露娜` → `T67-FRAG/T18-SMOKE/FALCON-RECON/战术快展烟幕/猎鹰声呐透视`；预设空投描述去除 `三角洲` |
| `src/data/examTournamentEngine.ts` | 9 | 5 阶段赛事标题与徽章名：`零号大坝/长弓溪谷/航天基地/巴克什/三角洲` → `沧澜水坝/翠岭溪谷/星港基地/赤沙古城/苍穹战术` |
| `src/data/campaignSystem.ts` | 1+ | `黑鹰通讯官` → `苍鹰通讯官` |
| `src/data/monetizationCatalog.ts` | 5 | 替换 `《三角洲》5 大作战模式`、`王者之剑`、`神域忆章`、`【三角洲·词境突围】` → `5 大战术作战模式`、`圣光剑影`、`星狼徽章`、`【苍穹行动 · 战术词域】` |

### Batch 3 — 3D 引擎、工具与教材数据零星残留（10 个文件）
| 文件路径 | 必改项（精确目标） |
| :--- | :--- |
| `src/game3d/enemyModels3D.ts` | `阿萨拉突击兵` → `铁幕游骑兵`；`哈夫克重装机甲兵` → `星穹重装机甲兵`；`赛伊德 · 哈夫克指挥官` → `红隼 · 星穹重卫指挥官` |
| `src/game3d/TacticalRoamArena3D.tsx` | `RELIC_NAMES`（`L359`）去除 `曼德尔砖/非洲之心` → `量子词砖/赤星之心`；所有 `哈夫币` → `星盾币`；`露娜侦察扫描脉冲`（`L2176`）→ `猎鹰侦察扫描脉冲` |
| `src/game3d/TacticalRange3D.tsx`、`weapons3d.ts`、`modes3d.ts`、`src/utils/sound.ts` | 清理注释中 `Delta Force / 王者之剑 / HK416 / KRISS / FN SCAR / Accuracy International / Honor of Kings` 等历史开发注记（不改代码逻辑） |
| `src/utils/storage.ts` | `roleDesc`（`L39`）`零号大坝起航` → `沧澜水坝起航`；战报抬头（`L733`）`《三角洲：词境突围》` → `《苍穹行动 · 战术词域》` |
| `src/data/vocab.ts` (`L204/276/980`)、`vocabFull8aPart1.ts` (`L90`)、`haidianExam.ts` (`L810`) | 清除 `王者荣耀`、`三角洲`、`Minecraft` 4 处示例词（按第 2.2 节表替换） |

### Batch 4 — 前端 UI 组件与页面（17 个文件）
| 文件路径 | 必改项（精确目标） |
| :--- | :--- |
| `src/components/WordBreakthrough.tsx` (112 处) | CTA 文案 `空降烽火地带/出击全面战场/黑鹰攻坚推塔` → `空降苍穹突围/出击全域空防/苍鹰攻坚推塔`；战利品 `曼德尔砖` → `量子词砖`；所有 `哈夫币` → `星盾币`；`三角洲大红撤离成功` → `苍穹大红撤离成功`；Tab 文案 `王者之剑/神域忆章` → `圣光剑影/星狼徽章`；地图弹窗 `《三角洲行动》经典战区` → `5 张苍穹经典战区` |
| `src/components/TopHud.tsx` | `三角洲 3D 靶场` → `苍穹 3D 靶场`；`DELTA LEXICON` → `APEX LEXICON`；`哈夫币` → `星盾币` |
| `src/components/LoginGate.tsx` | `DELTA LEXICON` → `APEX LEXICON`；`三角洲：词境突围` → `苍穹行动 · 战术词域`；底部补充 1 行「独立同步学习工具 · 非教材出版社官方」免责声明 |
| `src/App.tsx` | 全部 `哈夫币` → `星盾币`；`L1183` 匹配词 `drop.title.includes('王者之剑')` 扩展兼容 `drop.title.includes('圣光剑影') || drop.title.includes('典藏')` |
| `src/components/VoxelBase.tsx` | `3D 我的世界体素沙盒 × 三角洲军械锻造` → `3D 体素战术基地 × 苍穹军械锻造`；所有 `哈夫币` → `星盾币` |
| `src/components/RaidMission.tsx`、`BountyBoard.tsx`、`VocabArmory.tsx`、`HaidianOpsLab.tsx`、`MathPreview.tsx`、`DailyFullPlanModal.tsx` | 统一替换全部 `哈夫币` → `星盾币`、`下界合金` → `星钛合金`、`DELTA EXTRACTION` → `APEX EXTRACTION` |
| `src/components/GadgetStudyDockModal.tsx`、`ParentRewardVault.tsx`、`ParentMembershipPanel.tsx`、`ParentDashboard.tsx`、`ExamTournamentModal.tsx`、`OpsHub.tsx` | 统一替换 `三角洲战术补给舱/三角洲战术道具礼包/5 大三角洲作战模式/王者之剑/哈夫币/下界合金/Delta Lexicon` → `苍穹战术补给舱/苍穹战术道具礼包/5 大战术作战模式/圣光剑影/星盾币/星钛合金/Apex Lexicon` |

### Batch 5 — 女生宇宙上线前复检门禁（`src/starlight/*` + `src/data/youthCultureDeck.ts`）
- 待 Group A/B 全部落盘后，执行下方自动化验毒命令，确保**男生宇宙 + 女生宇宙 + 流行文化库 + 小程序**全部 **0 命中**！

---

## 6. 一键自动化 IP 验毒门禁命令（CI / 发布前必跑）

完成上述 Batch 1–5 脱敏后，在仓库根目录执行以下 2 条只读扫描命令；**两条命令输出均必须为 `0`（仅允许 `docs/IP_COPYRIGHT_COMPLIANCE.md` 自身文档出现对照记录）**，方可通过微信小程序与 App Store 上架前 IP 终审：

```bash
# 1. 男生宇宙第三方游戏 & 真实枪械商标验毒（目标：0 matches）
rg -n "三角洲|DELTA LEXICON|Delta Force|哈夫币|哈夫克|阿萨拉|赛伊德|露娜|蜂医|威龙|红狼|曼德尔|烽火地带|全面战场|黑鹰|零号大坝|长弓溪谷|长弓古镇|航天基地|巴克什|王者之剑|神域忆章|王者荣耀|王者营地|我的世界|Minecraft|下界合金|非洲之心|倔强青铜|秩序白银|荣耀黄金|尊贵铂金|永恒钻石|至尊星耀|最强王者|凯夫拉|HK416|MP5SD|SCAR-H|KRISS|沙漠之鹰|Desert Eagle|QBZ95|M870 ·|M249 |AWM |AKM |P90 |K437 ·" \
  src/ index.html miniprogram/ README.md

# 2. 女生宇宙 & 流行文化第三方品牌/明星/动漫/茶饮验毒（目标：0 matches）
rg -n "喜茶|霸王茶姬|蜜雪冰城|奈雪|茶百道|古茗|瑞幸|星巴克|Starbucks|一点点|沪上阿姨|CoCo|伯牙绝弦|多肉葡萄|生椰拿铁|三丽鸥|Hello Kitty|库洛米|玉桂狗|美乐蒂|迪士尼|Disney|玲娜贝儿|星黛露|宝可梦|皮卡丘|任天堂|泡泡玛特|LABUBU|周杰伦|TFBOYS|时代少年团|BLACKPINK|Taylor Swift|初音未来|原神|崩坏|星穹铁道|星琼|开拓者|闪耀暖暖|无限暖暖|蛋仔派对|和平精英|绝地求生|穿越火线|Valorant|Fortnite|Roblox|Tarkov" \
  src/ index.html miniprogram/ README.md
```
