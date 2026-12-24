# Flagship Realistic 3D Pipeline (v16) — Blender 4.0 PBR `.glb` Asset Contract & Cinematic Three.js Rendering Spec

> **Document Owner**: `@lead_designer` (Audited directly against `weapons3d.ts`, `enemyModels3D.ts`, `tacticalVehicles3D.ts`, `environmentBuilder3D.ts`, `battlefieldMaps.ts`, `TacticalRange3D.tsx`, `TacticalRoamArena3D.tsx`, and `StarlightScene3D.tsx`)  
> **Target Pipeline**: **Blender 4.0.2 Headless Python (`bpy`) → glTF 2.0 Binary (`.glb`) → Three.js (`GLTFLoader` + Seamless PBR Maps + Physical Sky PMREM + ACES Filmic + Soft PCF Shadows + Desktop UnrealBloom)**  
> **Golden Rule**: Every `.glb` produced by Phase 1's four parallel 3D artists MUST conform 100% to this coordinate, scale, pivot, material-slot, and triangle-budget contract so every asset snaps into the live 3D engines with **zero flipped axes, zero floating/sinking, zero broken skin swaps, and locked 60fps on mobile!**

---

## 1. Universal Coordinate, Scale & Blender 4.0 Export Law (ZERO FLIPPED MODELS!)

### 1.1 Exact Blender → glTF 2.0 → Three.js Axis Transform
Blender uses right-handed **Z-Up** (`+X` right, `+Y` depth, `+Z` up).  
Three.js / glTF 2.0 uses right-handed **Y-Up** (`+X` right, `+Y` up, `+Z` toward viewer, `-Z` into screen).  
When exporting with Blender's default `export_yup=True`:

$$\text{Blender }(x,\ y,\ z) \;\xrightarrow{\text{export\_yup=True}}\; \text{Three.js }(x,\ z,\ -y)$$

**MANDATORY ORIENTATION TABLE (Verified against live `src/game3d/` & `src/starlight/`)**:

| Asset Category | Three.js Forward Direction | **Build Direction in Blender** | Origin `(0, 0, 0)` Rule |
| --- | --- | --- | --- |
| **First-Person Weapons & MP Decoder** (`weapons3d.ts` / `TacticalRange3D.tsx`) | **`-Z` (away from camera)** | **Muzzle points `+Y`**, Stock at `-Y`, Top Picatinny Rail at `+Z`, Ejection Port at `+X` (right), Charm Mount at `-X` (left) | Upper/lower receiver grip junction (`y=0, z=0`); matches `hipOffset (0.24, -0.22, -0.52)` & `adsOffset (0, -0.105~-0.142, -0.28~-0.36)` |
| **Enemies — Humanoids & Scout Drone** (`enemyModels3D.ts`) | **`+Z` (facing player)** | **Face / Chest / Rifle / Drone Optic points `-Y`**, Back at `+Y`, Head at `+Z` | **Ground contact center `(0, 0, 0)`** (`minZ = 0` in Blender → feet rest flush on `y = 0` in Three.js!). Exception: `enemy_scout_drone.glb` centered at `(0, 0, 0)` (hover height applied by rig) |
| **Vehicles — Tank, Gunship, Jet UAV** (`tacticalVehicles3D.ts`) | **`+Z` (nose/cannon forward)** | **Nose / 125mm Barrel / FLIR Turret points `-Y`**, Tail/Exhaust at `+Y`, Roof/Rotor at `+Z` | Tank: **Bottom of tracks at `z = 0` in Blender** (`y = 0` ground in Three.js). Gunship & Jet UAV: **Fuselage center at `(0, 0, 0)`** |
| **Battlefield Cover Props & Supply Crate** (`TacticalRoamArena3D.tsx` / `environmentBuilder3D.ts`) | **`+Z` (front lock/latch facing player)** | **Front lock/latch faces `-Y`**, Hinge at `+Y`, Top at `+Z` | **Ground contact center `(0, 0, 0)`** (`minZ = 0` in Blender → rests flush on `y = 0`) |
| **Starlight Café Counter, Couture Mannequin, Cute Pet** (`StarlightScene3D.tsx`) | **`+Z` (facing camera at `z = +4.35..5.15`)** | **Front face / pet eyes / dress front faces `-Y`**, Back/Tail at `+Y`, Top at `+Z` | **Ground contact center `(0, 0, 0)`** (`minZ = 0` in Blender → rests flush on café floor `y = 0`) |

### 1.2 Standard Blender 4.0 Export & Mesh-Quality Checklist (Required in Every Script)
1. **Meters (`1 Blender unit = 1.0 meter`)**, real-world proportions matching Section 3 dimensions.
2. **Real Chamfers & Smooth Shading (Eliminates Blocky Voxel Look!)**:
   - Apply `BEVEL` modifier (`segments=2` or `3`, `width=0.002–0.015m` depending on scale, `limit_method='ANGLE'`) on all hard-surface receivers, armor plates, tank hulls, and furniture.
   - Enable smooth shading (`mesh.polygons.foreach_set('use_smooth', ...)` + Blender 4.0 `Shade Smooth by Angle` / `WeightedNormal` modifier) so specular highlights wrap smoothly along curved bevels!
3. **Clean UVs**: Generate clean non-overlapping UVs (`bpy.ops.uv.smart_project(angle_limit=66)` or box projection) on every mesh so runtime PBR `normalMap` / `roughnessMap` / `sprayTex` maps cleanly without stretching.
4. **Apply Transforms on Geometry, Preserve Empty Pivots**: Run `transform_apply(location=False, rotation=True, scale=True)` on meshes before parenting to clean `EMPTY` pivot nodes (all pivots keep `(1, 1, 1)` scale and `(0, 0, 0)` rest rotation!).
5. **Exact Export Call (Blender 4.0.2)**:
   ```python
   bpy.ops.export_scene.gltf(
       filepath=out_path,
       export_format='GLB',
       export_yup=True,
       export_apply=True,
       export_normals=True,
       export_texcoords=True,
       export_materials='EXPORT',
       export_colors=False,
       export_cameras=False,
       export_lights=False,
       export_animations=False,
   )
   ```
6. **Strict Triangle & File-Size Budgets**:
   - Weapon / Decoder `.glb`: **2,500 – 6,500 tris**, **≤ 140 KB**
   - Enemy `.glb`: **1,800 – 4,500 tris**, **≤ 110 KB**
   - Vehicle `.glb`: **4,000 – 9,000 tris**, **≤ 190 KB**
   - Battlefield Prop / Starlight `.glb`: **1,500 – 6,000 tris**, **≤ 150 KB**
   - Total across all 25 `.glb` assets: **≤ 3.2 MB combined** (lazy-loaded & cached on demand!).

---

## 2. Canonical Material Slot Contract (100% Live Skin & Theme Swap Compatibility)

> **CRITICAL**: `applyWeaponCosmetics3D` (`weapons3d.ts:2995`), `StarlightScene3D.tsx` (`outfitAccentHex` / `activeTeaHex`), and `enemyModels3D.ts` (`setHitFlash`) dynamically inspect and tint materials at runtime! Every Blender material MUST use one of these **7 exact material names** (case-sensitive!) and physically calibrated PBR baseline values:

| Canonical Material Name | Assigned Parts | Base PBR Calibration (`metallic` / `roughness`) | Runtime Swap / Tint Behavior |
| --- | --- | --- | --- |
| **`mat_metal_primary`** | Weapon upper receiver, slide, handguard, tank hull/turret, armor plates, crate shell | `metallic: 0.86`, `roughness: 0.26`, base `#485464` (gunmetal) | **Weapons**: Replaced by `skinSpec.bodyHex` + optional `sprayTex` + `gunmetal_brushed` normal/roughness! **Crate**: Tinted by supply rarity (`#1e293b` / `#3f2e12` / `#45121d`). |
| **`mat_metal_dark`** | Barrels, lower receiver, Picatinny rails, gunship frame, tank tracks/mantlet, inner chassis | `metallic: 0.80`, `roughness: 0.36`, base `#252D38` | **Weapons**: Replaced by `skinSpec.receiverHex`. Preserves dark machined steel contrast! |
| **`mat_polymer`** | Grips, crane buttstock, foregrip, mag polymer, tires, soldier fatigues, crate bumpers, wood oak | `metallic: 0.08`, `roughness: 0.74`, base `#181E26` (tactical) or `#B9916B` (oak) | **Preserved matte polymer/cloth/wood** (subtle tint only on Tier-7 Collection skins). Never turns shiny chrome! |
| **`mat_accent`** | Bolt carrier, muzzle collars, faction chevrons, boss gold trim, Starlight brass/gold clasps & ribbon | `metallic: 0.92`, `roughness: 0.18`, base `#E2B86B` (brushed champagne gold) | **Weapons**: Replaced by `skinSpec.accentHex` (+ subtle emissive on Epic+). **Starlight**: Tinted by `outfitAccentHex` / champagne gold. |
| **`mat_glass`** | Optic lenses, sniper scope glass, cockpit canopy, riot shield viewport, Starlight tea glass & cloche | `metallic: 0.10`, `roughness: 0.06`, `alpha: 0.36`, base `#8AD8FF` / `#FFF8F0` | **PROTECTED**: `applyWeaponCosmetics3D` MUST SKIP `mat_glass` (never overwritten by opaque skin paint!). |
| **`mat_emissive`** | Optic red-dot, laser dot, Vector `sonicBars`, M870 `emberShells`, K437 `bladeRunes`, Railgun coils, drone eye, boss weak core, crate beacon | `metallic: 0.20`, `roughness: 0.22`, `emission_strength: 2.0` | **PROTECTED GLOW**: Tagged `userData.__preserveGlow = true`; triggers restrained desktop `UnrealBloomPass`! |
| **`mat_fabric_skin`** | Starlight silk ballgown skirt, porcelain tea cup, Carrara marble top, smooth pet fur, burlap sandbags | Silk: `m:0.04, r:0.46`; Marble: `m:0.02, r:0.18`; Fur: `m:0.0, r:0.78`; Sandbag: `m:0.0, r:0.92` | **Starlight Gown**: Tinted dynamically by `outfitAccentHex`; **Tea Liquid** (`mat_tea_liquid` optional sub-slot): Tinted live by `activeTeaHex`! |

---

## 3. Complete 25-Model `.glb` Asset Registry (`public/models/`) — Exact Dimensions & Pivot Nodes

> All coordinates below are specified in **Three.js World Meters (`+X` right, `+Y` up, `+Z` toward viewer)** so Three.js loaders and Blender artists share one unambiguous source of truth (remember: Three.js `(x, y, z)` = Blender `(x, -z, y)`!).

### Group A — Weapons & MP Star-Energy Decoder (`public/models/weapons/`, 11 `.glb`, Forward = `-Z`)

**Mandatory Child Empty Pivots on EVERY Weapon `.glb`**:
- `pivot_muzzle`: Exact barrel tip where muzzle flash, tracer origin, and smoke spawn (Three.js coordinates below).
- `pivot_eject`: Right-side ejection port (`x ≈ +0.036..0.046`, `y ≈ +0.028..0.042`, `z ≈ -0.02..+0.02`).
- `pivot_laser`: Side laser module emitter (`x ≈ +0.036`, `y ≈ +0.024`, `z ≈ -0.30`).
- `pivot_bolt`: Animated reciprocating bolt carrier / slide (moves `+Z` on fire recoil).
- `pivot_mag`: Detachable magazine group (moves `-Y` on reload animation).
- `pivot_charm`: Left-flank charm ring mount at **Three.js `(-0.036, +0.018, -0.09)`** (matches `weapons3d.ts:2487`).
- `pivot_optic`: Top rail optical center so `adsOffset` centers the glowing reticle cleanly!

| # | Output `.glb` Path | Mapped `WeaponArchetype3D` | Total Length (`Z` span in Three.js) | `pivot_muzzle` (Three.js) | `adsOffset` / `hipOffset` Match | Signature Realistic Details |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `public/models/weapons/wp_ar_tactical.glb` | `m4a1`, `hk416` | `0.86m` (`+0.38` stock → `-0.48` tip) | `(0, 0.026, -0.61)` | ADS `(0, -0.115, -0.33)` | Forged upper/lower receivers, ventilated M-LOK handguard, crane buttstock, angled foregrip, EOTech holographic hood (`mat_glass`), PEQ-15 box, curved 30rd PMAG |
| 2 | `public/models/weapons/wp_ak_heavy.glb` | `ak_pattern`, `scarh`, `scar` | `0.94m` (`+0.39` → `-0.55`) | `(0, 0.024, -0.64)` | ADS `(0, -0.130, -0.33)` | Heavy machined monolithic upper, gas block + fluted barrel, dual-chamber muzzle brake, folding cheek-riser stock, tapered waffle magazine, LPVO 1-6× optic |
| 3 | `public/models/weapons/wp_smg_compact.glb` | `mp5`, `vector_pulse` | `0.66m` (`+0.28` → `-0.38`) | `(0, 0.014, -0.49)` | ADS `(0, -0.112, -0.32)` | Super-V angled downward-recoil body + ribbed integral suppressor shroud, compact micro-reflex optic, side-mounted 6 glowing equalizer bars (`mesh_sonic_bars` w/ `mat_emissive`) |
| 4 | `public/models/weapons/wp_shotgun_breach.glb` | `m870_dragon` | `0.96m` (`+0.36` → `-0.60`) | `(0, 0.034, -0.685)` | ADS `(0, -0.112, -0.34)` | Heavy breacher pump forend, underbarrel tube magazine, perforated steel barrel heat-shield, side-saddle rack holding 4 glowing amber shells (`mat_emissive`) |
| 5 | `public/models/weapons/wp_sniper_magnum.glb` | `awm` | `1.14m` (`+0.42` → `-0.72`) | `(0, 0.026, -0.78)` | ADS `(0, -0.142, -0.28)` | Precision chassis stock with cheek rest, fluted heavy long barrel, 3-port rectangular muzzle brake, large 56mm illuminated sniper scope (`mat_glass`), folded twin bipod legs |
| 6 | `public/models/weapons/wp_railgun_gauss.glb` | `railgun` | `0.98m` (`+0.36` → `-0.62`) | `(0, 0.024, -0.59)` | ADS `(0, -0.130, -0.34)` | Split twin electromagnetic accelerator rails, exposed copper induction coils (`mat_accent`), central rotating plasma capacitor core (`pivot_rail_rotor` w/ `mat_emissive`), cryo-vents |
| 7 | `public/models/weapons/wp_blade_k437.glb` | `k437_blade` | `0.92m` (`+0.36` → `-0.56`) | `(0, 0.026, -0.605)` | ADS `(0, -0.115, -0.34)` | Sleek chamfered K-437 chassis, sculpted knight-crossguard muzzle shroud (`mat_accent`), twin glowing conduit inlays (`mat_emissive`), prestige holo rail |
| 8 | `public/models/weapons/wp_lmg_bullpup.glb` | `lmg_belt`, `bullpup` | `0.96m` (`+0.36` → `-0.60`) | `(0, 0.026, -0.63)` | ADS `(0, -0.128, -0.33)` | Perforated heavy cooling shroud, carry handle, side-feed armored box drum (`pivot_mag`), top rail optic & sturdy folded bipod |
| 9 | `public/models/weapons/wp_pistol_heavy.glb` | `pistol_heavy` | `0.36m` (`+0.12` → `-0.24`) | `(0, 0.022, -0.24)` | ADS `(0, -0.068, -0.26)` | Heavy beveled reciprocating slide (`pivot_bolt`), ventilated compensator cuts, textured ergonomic grip (`mat_polymer`), underbarrel laser module |
| 10 | `public/models/weapons/wp_tactical_bow.glb` | `tactical_bow` | `0.58m` deep × `0.78m` tall | `(0.016, 0.012, -0.52)` | ADS `(0.02, -0.060, -0.32)` | CNC-milled tactical riser, dual eccentric cams, curved carbon limbs, taut bowstring, illuminated fiber-optic pin sight (`mat_emissive`), nocked carbon arrow |
| 11 | `public/models/weapons/mp_star_decoder.glb` | WeChat MP Sci-Fi Decoder (`TacticalRange3D.tsx:62`) | `0.70m` (`+0.14` → `-0.56`) | `(0, 0.012, -0.62)` | ADS `(0, -0.11, -0.34)` | **100% NON-FIREARM**: Brushed titanium ergonomic telemetry grip + twin sapphire emitter prongs + concentric floating gyroscope ring (`pivot_rail_rotor`) + crystal prism emitter (`mat_glass` + `mat_emissive`) |

---

### Group B — Enemies (`public/models/enemies/`, 5 `.glb`, Forward = `+Z`, Ground `y = 0`)

**Mandatory Child Empty Pivots on Humanoid Enemies (`enemyModels3D.ts:2833-2880`)**:
- `pivot_leg_l` / `pivot_leg_r` (hip hinge, rotates around `X` for stride)
- `pivot_torso` (waist/pelvis hinge at `baseTorsoY`, breathes along `Y`, twists `Y`, recoils `X`)
- `pivot_head` (child of `pivot_torso`, scans `Y`, staggers `X`)
- `pivot_arm_l` / `pivot_arm_r` (children of `pivot_torso`, aim & recoil `X`)

| # | Output `.glb` Path | Mapped Archetypes | Height / Span (Three.js) | Exact Pivot Heights (`Y`) & Special Nodes | Realistic Details |
| --- | --- | --- | --- | --- | --- |
| 12 | `public/models/enemies/enemy_scout_drone.glb` | `scout_drone` | `0.96m` wide × `0.42m` tall (centered `0,0,0`) | `pivot_rotor_1..4` (4 spinning carbon props), `pivot_gimbal` (underbelly FLIR eye w/ `mat_emissive`) | Faceted military stealth quad-rotor carbon hull, protective ducted shroud rings, glowing amber-red optical eye |
| 13 | `public/models/enemies/enemy_trooper.glb` | `assault_trooper`, `sniper_ghost` | **`1.82m` tall** (`y: 0 → 1.82`) | `hipY=0.86`, `torsoY=0.95`, `headY=+0.62` (world `1.57`), `armX=±0.32` | Realistic modern tactical operator: FAST ballistic helmet + NVG mount + glowing amber visor (`mat_emissive`), plate carrier vest w/ mag pouches, kneepads, combat boots, compact carbine in right arm |
| 14 | `public/models/enemies/enemy_breacher.glb` | `shield_breacher` | **`1.88m` tall** (`y: 0 → 1.88`) | `hipY=0.88`, `torsoY=0.98`, `headY=+0.66`, `armX=±0.37`; `mesh_shield` child of `pivot_arm_l` | Heavy CQB helmet + visor, shoulder pauldrons, curved beveled ballistic riot shield (`0.72m × 1.18m`) with armored glass viewport (`mat_glass`) & cyan light strip (`mat_emissive`) |
| 15 | `public/models/enemies/enemy_juggernaut.glb` | `heavy_juggernaut` | **`2.14m` tall** (`y: 0 → 2.14`) | `hipY=0.94`, `torsoY=1.04`, `headY=+0.72`, `armX=±0.49`; `pivot_rotary_barrel` on right arm | Bulk armored exosuit with hydraulic thigh pistons, heavy blast collar, armored skull-visor mask (`mat_emissive`), 6-barrel rotary minigun |
| 16 | `public/models/enemies/enemy_boss_commander.glb` | `boss_commander` | **`2.48m` tall** (`y: 0 → 2.48`) | `hipY=1.08`, `torsoY=1.18`, `headY=+0.84` (world `2.02`, matches `headHitbox y=2.26`), `armX=±0.45` | 红隼 Commander obsidian-crimson-gold heavy exosuit, sculpted crown-visor helmet (`mat_accent` + `mat_emissive`), layered beveled chest armor, dorsal cape stabilizer fins |

---

### Group C — Vehicles & Battlefield Props (`public/models/vehicles/` & `public/models/props/`, 6 `.glb`, Forward = `+Z`)

| # | Output `.glb` Path | Consumer & Rig | Bounding Dimensions (Three.js) | Exact Pivot Nodes (Three.js) | Realistic Details |
| --- | --- | --- | --- | --- | --- |
| 17 | `public/models/vehicles/veh_mbt_tank.glb` | `tacticalVehicles3D.ts` (`TankRig3D`) | `3.55m W × 2.25m H × 4.80m L` (tracks at `y = 0`, cannon tip `+2.94m`) | `pivot_hull`, `pivot_turret` `(0, 1.22, 0.08)`, `pivot_cannon` `(0, 0.42, 1.06)` inside turret, `pivot_barrel_recoil`, `pivot_muzzle` `(0, 0.02, 2.94)`, `pivot_weak_core` `(0, 1.04, -0.22)` inside turret | Sloped composite hull, angled ERA reactive armor tiles, armored side skirts, 6 pairs of road wheels, turret bustle rack, fume extractor + muzzle brake on 125mm smoothbore, optical commander CITV cupola |
| 18 | `public/models/vehicles/veh_attack_gunship.glb` | `tacticalVehicles3D.ts` (`gunship`) | `2.65m W × 1.45m H × 3.70m L` (centered `0,0,0`) | `pivot_body`, `pivot_main_rotor` `(0, 0.68, -0.04)` (4 swept blades), `pivot_tail_rotor` `(0.13, 0.50, -2.04)` (spins X), `pivot_muzzle` `(0, -0.40, 1.82)` | Faceted stealth fuselage, tandem beveled canopy (`mat_glass`), chin FLIR turret + 30mm autocannon, twin stub wings with 7-tube rocket pods & AGM missiles, twin turboshaft exhausts |
| 19 | `public/models/vehicles/veh_stealth_uav.glb` | `tacticalVehicles3D.ts` (`jet_drone`) | `2.80m W × 0.55m H × 2.10m L` (centered `0,0,0`) | `pivot_body`, `pivot_muzzle` `(0, -0.19, 0.98)`, `mesh_afterburner_l/r` (`mat_emissive`) | Swept diamond flying-wing UCAV silhouette, dorsal S-duct intake, twin angular exhaust nozzles, ventral electro-optical targeting pod |
| 20 | `public/models/props/prop_supply_crate.glb` | `TacticalRoamArena3D.tsx:1442` | **`1.40m W × 0.98m H × 0.96m D`** (`y = 0` base) | `pivot_lid` at **`(0, 0.76, -0.47)`** (rotates `-X` to open backward!), `mesh_status_trim` (`mat_emissive`) | Realistic Pelican-style molded military case: structural rib grooves, reinforced corner bumpers (`mat_polymer`), dual heavy metallic butterfly latches (`mat_accent`), front biometric lock bar |
| 21 | `public/models/props/prop_jersey_barrier.glb` | `environmentBuilder3D.ts:2297` | **`2.40m W × 1.15m H × 0.78m D`** (`y = 0` base; scalable cleanly to `w/h/d` coverBoxes!) | Root at `(0, 0, 0)` | Authentic tapered-profile weathered concrete Jersey barrier with chamfered top ridge, forklift lift slots at base, topped with 5 organically pillowed burlap sandbags (`mat_fabric_skin`) |
| 22 | `public/models/props/prop_cargo_container.glb` | `environmentBuilder3D.ts:2243` | **`6.00m W × 2.60m H × 2.44m D`** (`y = 0` base; scaled cleanly to coverBox dims!) | Root at `(0, 0, 0)` | Real corrugated ISO shipping container: stamped trapezoidal steel side ribs, ISO corner castings, double end doors with vertical galvanized locking bars (`mat_metal_dark`) |

---

### Group D — Starlight Atelier ArchViz Café, Couture & Pet (`public/models/starlight/`, 3 `.glb`, Forward = `+Z`, Ground `y = 0`)

| # | Output `.glb` Path | Consumer & Scene Anchor (`StarlightScene3D.tsx`) | Bounding Dimensions (Three.js) | Exact Pivot Nodes & Material Slots | Realistic ArchViz / Luxury Craft Details |
| --- | --- | --- | --- | --- | --- |
| 23 | `public/models/starlight/starlight_cafe_counter.glb` | `StarlightScene3D.tsx` counter & `teaCupGroup` (`y = 1.05`) | **`2.40m W × 1.38m H × 0.92m D`** (countertop surface at exact **`y = 1.05m`**!) | `pivot_tea_cup` at `(-0.34, 1.05, 0.08)` containing `mat_glass` cup, `mat_tea_liquid`, `mat_accent` brass saucer & straw | Luxury Paris/Kyoto patisserie counter: fluted warm oak slat paneling (`mat_polymer`), beveled Carrara marble top (`mat_fabric_skin`), brushed brass plinth & trim (`mat_accent`), 2-tier porcelain macaron stand + crystal glass pastry cloche (`mat_glass`) |
| 24 | `public/models/starlight/starlight_couture_mannequin.glb` | `StarlightScene3D.tsx:1025` (`(-1.38, 0, -0.32)`) | **`1.05m W × 2.08m H × 1.05m D`** (`y = 0` base) | `pivot_gown` (smooth turntable sway), `mat_fabric_skin` (draped silk skirt & bodice tinted by `outfitAccentHex`), `mat_accent` (brass waist clasp, crown finial & base ring) | High-fashion couture dress form: sculpted multi-pleat draped satin ballgown folds (NOT stacked cones!), fitted corseted bodice, bow ribbon sash, turned brass pedestal stand |
| 25 | `public/models/starlight/starlight_pet_companion.glb` | `StarlightScene3D.tsx:1218` (`(0.02, 0.03, 1.02)`) | **`0.62m W × 0.92m H × 0.72m D`** (`y = 0` paws) | `pivot_body`, `pivot_head` `(0, 0.62, 0.05)`, `pivot_ear_l` `(-0.18, 0.24, 0)`, `pivot_ear_r` `(0.18, 0.24, 0)`, `pivot_tail` `(0, 0.20, -0.30)` | Pixar/animated-film quality smooth sculpted companion cat silhouette (soft subdivided organic curves, layered cornea `mat_glass` over glossy iris eyes for real catchlights, dainty sculpted paws, silk collar + golden bell `mat_accent`) |

---

## 4. Seamless 512×512 PBR Texture Wiring Map (`public/textures/pbr/`)

`@perf_engineer` generates 8 seamless tileable `512×512` texture triplets (`*_albedo.jpg`, `*_normal.jpg`, `*_roughness.jpg`) under `public/textures/pbr/`. Phase 2 engineers wire them via a shared cached loader (`src/game3d/pbrTextures.ts` or `glbLoader.ts`) with:
- `albedo.colorSpace = THREE.SRGBColorSpace`
- `normal.colorSpace = THREE.NoColorSpace` & `roughness.colorSpace = THREE.NoColorSpace`
- `wrapS = wrapT = THREE.RepeatWrapping`, `anisotropy = isMobile ? 2 : 8`

| Texture Set (`public/textures/pbr/<name>_*.jpg`) | Applied Surfaces & Recommended UV Repeat | Roughness / Metalness Tuning |
| --- | --- | --- |
| `concrete_weathered` | `zero_dam` ground (`repeat 14×14`), Range shooting floor, Jersey barriers (`2×1`) | `roughness: 0.88`, `metalness: 0.05`, `normalScale: (0.9, 0.9)` |
| `asphalt_wet` | `space_city` tarmac (`14×14`), `storm_rain` weather override on ALL maps! | `roughness: 0.42` (wet specular streaks!), `metalness: 0.18`, `normalScale: (0.7, 0.7)` |
| `desert_sandstone` | `brakkesh` ground (`14×14`) & sandstone arches, `layali_grove` stone walls | `roughness: 0.92`, `metalness: 0.03`, `normalScale: (1.0, 1.0)` |
| `alpine_snow_rock` | `arctic_outpost` snow/slate terrain (`14×14`) | `roughness: 0.56`, `metalness: 0.10`, `normalScale: (0.85, 0.85)` |
| `steel_deck_industrial` | Shipping containers (`2×1`), extraction pad, gunsmith bench, tank armor | `roughness: 0.44`, `metalness: 0.72`, `normalScale: (0.8, 0.8)` |
| `gunmetal_brushed` | `mat_metal_primary` & `mat_metal_dark` across all 32 weapons & vehicle barrels | `roughness: 0.28`, `metalness: 0.88`, `normalScale: (0.45, 0.45)` |
| `burlap_sandbag` | Sandbag fortifications on barriers & range parapets (`2×2`) | `roughness: 0.94`, `metalness: 0.0`, `normalScale: (1.1, 1.1)` |
| `parquet_oak_marble` | `StarlightScene3D.tsx` herringbone oak floor (`6×6`) & marble countertop (`2×2`) | Oak: `roughness: 0.36, metalness: 0.04`; Marble: `roughness: 0.18, metalness: 0.02` |

---

## 5. Unreal / HDRP Cinematic Three.js Rendering Upgrade Spec (Phase 2)

### 5.1 5 Maps × 5 Weathers Cinematic Lighting & Atmosphere Matrix
Upgrade `TacticalRange3D.tsx`, `TacticalRoamArena3D.tsx`, `environmentBuilder3D.ts`, and `StarlightScene3D.tsx` from flat unshadowed rendering to true PBR cinematography:

1. **Physical Atmospheric Sky + Dynamic PMREM IBL**:
   - Replace flat `RoomEnvironment` on outdoor maps with **`PMREMGenerator.fromScene(skyScene)`** baked from Three.js `Sky` (Preetham atmospheric scattering shader, `turbidity` / `rayleigh` / `mieCoefficient` calibrated per weather) + directional sun disc!
   - Result: Brushed gunmetal (`wp_*.glb`), wet asphalt (`storm_rain`), tank armor, and sniper lenses reflect **real golden dusk orange, crisp daylight blue, or cold arctic aurora teal** instead of sterile gray!
   - Cache the baked `envMap` `WebGLRenderTarget` per `weatherId` (5 total, disposed cleanly on unmount — **0 per-frame cost!**).

| `DeltaWeatherId` | Sun Elevation / Azimuth | Exposure (`ACESFilmic`) | Shadow Bias & Intensity | Atmospheric Sky / Fog Tuning |
| --- | --- | --- | --- | --- |
| `clear_day` | Elev `42°`, Az `38°` | `1.06` | `sunIntensity: 2.4`, `hemi: 0.85` | Crisp Rayleigh blue sky (`turbidity: 3.2`), soft horizon haze `FogExp2(#7AA6CA, 0.0048)` |
| `golden_dusk` | Elev `12°`, Az `-55°` | `1.10` | `sunIntensity: 2.6`, warm `#FFA657` + cool `#5B8DEF` rim | Dramatic sunset scatter (`turbidity: 7.5, mie: 0.014`), rich golden-violet fog `#7E5544` |
| `storm_rain` | Elev `34°`, Az `130°` | `0.98` | `sunIntensity: 1.35`, wet `asphalt_wet` `roughness: 0.35` | Overcast brooding slate sky (`turbidity: 14`), high specular puddle reflections, lightning flash |
| `sandstorm` | Elev `24°`, Az `58°` | `1.04` | `sunIntensity: 1.95`, `#FFD08A` | Warm dusty scatter (`turbidity: 16`), desert dust fog `#A87B49` (`density: 0.012`) |
| `blizzard_night` | Moon Elev `30°`, Az `-135°` | `1.02` | `sunIntensity: 1.45` (`#93D5FF`) + warm base lamps | Deep arctic night dome + subtle additive aurora ribbon, crisp ice specular (`roughness: 0.40`) |

2. **Grounded Soft Shadows (`PCFSoftShadowMap`)**:
   - **Desktop (`!isTouchDevice`)**: Enable `renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;`. Key `sunLight.castShadow = true` (`shadow.mapSize: 1024×1024`, `shadow.bias: -0.0005`, `shadow.normalBias: 0.02`, tight frustum `[-28, 28]` in Roam / `[-12, 12]` in Range / `[-4, 4]` in Starlight Café!). Enable `castShadow` on hero weapons/enemies/vehicles/cover/Starlight furniture and `receiveShadow` on ground/floors/countertops!
   - **Mobile (`isTouchDevice`)**: Keep `renderer.shadowMap.enabled = false` on low-end mobile (or `512×512` ONLY in Starlight single-room café), pairing with lightweight dark radial **contact-shadow disc decals** under soldiers, crates, vehicles, and Starlight pet/mannequin so mobile stays **locked 60fps** while still looking 100% grounded!

3. **Restrained Desktop `UnrealBloomPass` (Zero Washout!)**:
   - Strictly desktop (`!isTouchDevice`): `EffectComposer` → `RenderPass` → `UnrealBloomPass(res, strength: 0.26, radius: 0.32, threshold: 0.92)` → `OutputPass` (so ACES Filmic tone mapping executes cleanly ONCE in `OutputPass`!).
   - With `threshold: 0.92`, ONLY true HDR `toneMapped: false` / high-emissive elements (muzzle flash, reticle, K-437 blade runes, railgun core, boss weak core, Starlight fairy lights & T7 couture shimmer) get a silky filmic halo — UI and regular surfaces stay razor-sharp!
   - Mobile bypasses `EffectComposer` completely and renders directly (`renderer.render(scene, camera)`), preserving `DPR <= 1.5` and zero extra render-target bandwidth!

4. **Shared `src/game3d/glbLoader.ts` Streaming & Zero-Leak Architecture**:
   - Singleton `GLTFLoader` + `Map<string, Promise<THREE.Group>>` cache + `cloneGlbScene(template)` helper that clones meshes & per-instance materials safely while sharing `BufferGeometry` & external PBR textures (`userData.__sharedResource = true`)!
   - **Zero-Wait Progressive Swap**: Existing procedural geometry renders at `t = 0ms` (or lightweight silhouette), and the moment the `.glb` finishes loading (`~40–120ms` locally / cached thereafter), the rig seamlessly hot-swaps the high-precision Blender mesh into the exact same pivot root — **zero white screen, zero layout jump, 100% graceful offline fallback!**

---

## 6. Phase 1 Four-Artist Parallel Production Matrix (Zero Collision)

| Phase 1 Artist | Blender Script (`scripts/blender_assets/`) | Output `.glb` Assets (`public/models/`) | Count |
| --- | --- | --- | :---: |
| **Artist 1 (Weapons & MP Decoder)** | `build_weapons_glb.py` | `public/models/weapons/{wp_ar_tactical, wp_ak_heavy, wp_smg_compact, wp_shotgun_breach, wp_sniper_magnum, wp_railgun_gauss, wp_blade_k437, wp_lmg_bullpup, wp_pistol_heavy, wp_tactical_bow, mp_star_decoder}.glb` | **11** |
| **Artist 2 (Enemies)** | `build_enemies_glb.py` | `public/models/enemies/{enemy_scout_drone, enemy_trooper, enemy_breacher, enemy_juggernaut, enemy_boss_commander}.glb` | **5** |
| **Artist 3 (Vehicles & Props)** | `build_vehicles_props_glb.py` | `public/models/vehicles/{veh_mbt_tank, veh_attack_gunship, veh_stealth_uav}.glb` + `public/models/props/{prop_supply_crate, prop_jersey_barrier, prop_cargo_container}.glb` | **6** |
| **Artist 4 (Starlight ArchViz)** | `build_starlight_glb.py` | `public/models/starlight/{starlight_cafe_counter, starlight_couture_mannequin, starlight_pet_companion}.glb` | **3** |

> **Verification Gate for Every Phase 1 Artist**: Every script MUST run headless via `blender --background --python scripts/blender_assets/<script>.py`, verify every output `.glb` exists, is `> 5 KB` and `< 200 KB`, passes glTF 2.0 JSON header inspection (`node` script checking required `pivot_*` node names + `mat_*` material names + bounding-box dimensions & forward axis!), and render at least 1 Blender Eevee/Workbench preview PNG into `scratch/` to eyeball geometry before posting `[done]`!
