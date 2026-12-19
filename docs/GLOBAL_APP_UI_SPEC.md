# Apex Nova Academy & Starlight Café Global — Native iOS / Android / iPad / Chromebook UI & Storefront Design Specification

> **Document Owner**: `@lead_designer` (Product & Design Council — Overseas Native App Squad)  
> **Scope**: Native iOS (App Store Kids 9+ / Universal iPhone + iPad), Native Android (Google Play Families Policy / API 35–36 Edge-to-Edge), and Chromebook / Desktop PWA (`src/global/*`, `native-app/*`, and `.global-*` CSS extension layer).  
> **Zero-Collision Contract**: Strictly additive `.global-*` classes and `[data-edition="global"]` scopes — zero overrides to China Domestic `.top-hud`, tactical, or `.starlight-*` rules.

---

## 0. Core Overseas Design Principles (Store-Review & Kid-Safe Standards)

1. **Native Platform Ergonomics First (Feels 100% Native on iOS, Android, iPad & Chromebook)**
   - Honors **Apple Human Interface Guidelines (HIG)** (`44pt × 44pt` min hit targets, Dynamic Island `59pt` top / `34pt` home indicator safe zones, crisp SF Pro / Inter typography, subtle spring physics) and **Google Material 3** (`48dp × 48dp` min touch targets, Android 15/16 API 35–36 mandatory Edge-to-Edge `WindowInsets` clearance, gesture pill & 3-button nav safety).
   - Scales seamlessly from **375×667 small iPhones** → **440×956 iPhone 16 Pro Max** → **iPad Split View / 13" Landscape** → **Chromebook 1366×768 & 1920×1080** classroom screens (with full `1/2/3/4` & `Enter`/`Esc` keyboard navigation!).
2. **Apple Kids Category (Guideline 1.3) & US COPPA / EU GDPR-K Visual Firewall**
   - **Zero child-facing monetization signals**: No `$`/currency symbols, no "Upgrade", no "Pro", no "Subscribe", and no external hyperlinks anywhere outside the **Randomized Adult Parental Gate**.
   - **Zero realistic firearm or military violence imagery (Guideline 1.1.3 & US/UK School-Safe)**: Overseas Boys'/Action track defaults and locks to **Apex Nova Sci-Fi Energy Mode** (16 futuristic Prism/Pulse/Paint/Light-Bow Energy Casters + 5 Orbital Arenas + Holo-Bot Drones — Splatoon/Sci-Fi aesthetic, 100% school-approved!).
   - **Zero PII collection on child onboarding**: No email, no phone number, no real full name, no date of birth — kids pick a playful Explorer Callsign and start learning in under 30 seconds.
3. **Rich Content, Ultra-Clean UI ("丰富但不杂乱") + Locked 60fps Mobile WebView**
   - Uncluttered single-row top bar and **≥ 55% unobstructed center showcase/play viewport**.
   - All mobile WebGL/WebView overlays disable expensive per-frame `backdrop-filter: blur(...)` under `@media (max-width: 768px), (pointer: coarse)` and animate strictly GPU-composited `transform` / `opacity` properties.

---

## 1. Cross-Platform Safe Areas, Breakpoints & Multi-Script Typography

### 1.1 Native Safe-Area Cascade (iOS Dynamic Island + Android 15/16 Edge-to-Edge)

> **2026 Platform Reality**: Google Play enforces target SDK 36 (Android 16) with **mandatory Edge-to-Edge** (no opt-out), and Android System WebView `< 140` can misreport CSS `env(safe-area-inset-*)`. Therefore, `src/global/nativeAppBridge.ts` (`getNativeSafeAreaInsets()`) MUST inject `--native-safe-top/right/bottom/left` onto `:root`, while CSS falls back gracefully to Capacitor 8/9 `--safe-area-inset-*` and standard `env(safe-area-inset-*)`.

```css
/* ==========================================================================
   GLOBAL EDITION — Native iOS / Android Edge-to-Edge & Multi-Device Tokens
   ========================================================================== */

:root[data-edition="global"],
.global-app {
  /* === 1. Bulletproof Safe-Area Cascade (Capacitor Native -> Cap Plugin -> CSS env()) === */
  --g-safe-top: var(--native-safe-top, var(--safe-area-inset-top, env(safe-area-inset-top, 0px)));
  --g-safe-bottom: var(--native-safe-bottom, var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  --g-safe-left: var(--native-safe-left, var(--safe-area-inset-left, env(safe-area-inset-left, 0px)));
  --g-safe-right: var(--native-safe-right, var(--safe-area-inset-right, env(safe-area-inset-right, 0px)));

  /* === 2. Calm Eye-Friendly Nova Sci-Fi Slate Surfaces (WCAG AA/AAA) === */
  --g-bg-base: #0c1220;             /* Deep Orbital Slate (zero pure-black OLED halation) */
  --g-bg-surface: #131c30;          /* Elevated Card Surface */
  --g-bg-elevated: #1b2844;         /* Active / Selected Surface */
  --g-bg-inset: #090e1a;            /* Input / Code / Math Slot Well */
  --g-glass: rgba(16, 24, 42, 0.84);
  --g-glass-mobile: rgba(15, 22, 38, 0.94);

  --g-border-hairline: rgba(148, 179, 224, 0.14);
  --g-border-strong: rgba(148, 179, 224, 0.28);

  --g-text-primary: #f1f5fc;        /* Contrast ~14.4:1 on #0c1220 */
  --g-text-secondary: #a2b4cf;      /* Contrast ~7.8:1 */
  --g-text-muted: #7085a6;          /* Contrast ~4.6:1 */

  /* === 3. Sci-Fi Kid-Safe Accents (Vibrant, Non-Violent, High Clarity) === */
  --g-prism-cyan: #38bdf8;          /* Nova Prism Energy / Primary Focus */
  --g-solar-gold: #fbbf24;          /* 90-Point Mastery / Best Value / Achievements */
  --g-nova-mint: #34d399;           /* Correct Solve / COPPA Safety Trust Seal */
  --g-starlight-rose: #f472b6;      /* Starlight Cozy Café Track Accent */
  --g-prism-violet: #a78bfa;        /* Orbital Arena / Holo-Bot Shield */
  --g-calibrate-amber: #f59e0b;     /* Calm Trajectory Calibration (NEVER harsh red!) */

  /* === 4. Platform-Aware Touch Targets & Radii === */
  --g-touch-min: 48px;              /* Exceeds both iOS 44pt HIG & Android 48dp Material 3 */
  --g-radius-sm: 10px;
  --g-radius-md: 14px;
  --g-radius-lg: 20px;
  --g-radius-pill: 999px;

  /* === 5. Native Typography Stacks (Zero Blocking External Fonts!) === */
  --g-font-sans: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display',
                 'Inter', 'Roboto', 'Segoe UI', system-ui, sans-serif;
  --g-font-display: -apple-system, BlinkMacSystemFont, 'SF Pro Rounded', 'SF Pro Display',
                    'Inter', 'Roboto', system-ui, sans-serif;
  --g-font-math: 'STIX Two Math', 'Cambria Math', 'SF Mono', 'JetBrains Mono',
                 'Roboto Mono', ui-monospace, monospace;
  --g-font-ipa: 'Charis SIL', 'Lucida Sans Unicode', 'Segoe UI', 'Noto Sans',
                -apple-system, sans-serif;

  background: radial-gradient(ellipse 85% 45% at 50% -10%, rgba(56, 189, 248, 0.12), transparent 62%),
              radial-gradient(ellipse 65% 40% at 92% 14%, rgba(167, 139, 250, 0.09), transparent 60%),
              linear-gradient(180deg, #0f172a 0%, #0a101d 100%);
  color: var(--g-text-primary);
  font-family: var(--g-font-sans);
  min-height: 100dvh;
}

/* Locale-Specific Zero-Latency System Font Tuning */
.global-app[data-locale="ja-JP"] {
  font-family: 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic UI',
               'Noto Sans JP', -apple-system, sans-serif;
  line-height: 1.65;
}
.global-app[data-locale="ko-KR"] {
  font-family: 'Apple SD Gothic Neo', 'Pretendard', 'Malgun Gothic',
               'Noto Sans KR', -apple-system, sans-serif;
  line-height: 1.62;
  word-break: keep-all; /* Prevents awkward mid-syllable Korean line breaks! */
}
.global-app[data-locale="zh-TW"] {
  font-family: 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC',
               -apple-system, sans-serif;
  line-height: 1.62;
}
```

### 1.2 Device-Class Responsive Breakpoint Matrix

| Device Class | Viewport Range | Safe-Area Behavior | Layout & Ergonomic Rules |
| --- | --- | --- | --- |
| **iPhone Compact & Standard** | `375–430px` portrait | Top: `max(12px, --g-safe-top)` (Dynamic Island `59pt` / Notch `47pt`); Bottom: `max(16px, --g-safe-bottom)` (`34pt` Home Indicator) | Single-column flow; top bar `≤ 52px`; 4-choice options `2×2` or stacked `1×4` (`min-height: 52px`); primary CTA in lower thumb zone; `font-size: 16px` on inputs (prevents iOS zoom). |
| **Android Phone (API 35/36 E2E)** | `360–432px` portrait | Top: status bar + punch-hole (`24–40dp`); Bottom: gesture pill (`24dp`) or 3-button bar (`48dp`) via `--g-safe-bottom` | Material 3 `48dp` minimum hit targets; generous `8dp` gaps between options; zero floating buttons colliding with Android back-gesture left/right edges (`padding-inline: max(14px, --g-safe-left/right)`). |
| **Phone Landscape** | `≤ 520px` height, `≤ 960px` width | Left/Right cutouts padded via `--g-safe-left` / `--g-safe-right` | 2-column split: left side question prompt / 3D preview (`46%`), right side `2×2` answer buttons (`54%`); ultra-slim `40px` top bar. |
| **iPad Portrait / Split View / 13" Pro** | `768–1366px` | Stage Manager / rounded corner clearance `16px` | Max content container `1080px` centered; 2-column Hub (left: interactive Nova / Starlight dual-world card; right: 4-Subject Mission Runner); Parental Gate opens as crisp `540px` centered sheet. |
| **Chromebook & Desktop Web** | `1280–1920px` (`1366×768` classroom target!) | `0px` cutouts; `max-height: 100dvh` zero-scroll mission layout | Full keyboard shortcuts (`1`–`4` select choice, `Enter`/`Space` continue after calibration, `R` replay audio, `Esc` close drawer) with subtle `.global-kbd-hint` badges hidden on `@media (pointer: coarse)`! |

### 1.3 Multi-Script Expansion & Subject Typography Rules

- **Text Expansion Budget**: English, Spanish, Japanese, and Korean labels vary up to **+35%** in width compared to Simplified Chinese. Every `.global-pill-btn`, `.global-tab-btn`, and `.global-choice-btn` MUST allow `min-width: 0; white-space: normal; overflow-wrap: anywhere` (or concise icon + short label on `≤ 400px` screens) so zero text ever clips or overflows!
- **Math Equation Readability (Common Core G1–G8 & AMC 8)**:
  - Render numeric formulas, fractions (`3/4 + 5/8`), exponents, and inequalities inside `.global-math-expr` (`font-family: var(--g-font-math); font-variant-numeric: tabular-nums lining-nums; font-size: 17px; letter-spacing: 0.02em; background: rgba(56, 189, 248, 0.09); padding: 2px 8px; border-radius: 7px;`).
- **Mandarin Pinyin & Spanish Accents (`mandarin_spanish` track)**:
  - Tone marks (`ā á ǎ à`, `ñ`, `é`, `¿`, `¡`) require `line-height: 1.7` and `font-family: var(--g-font-ipa)` so stacked diacritics never clip against container borders.

---

## 2. 3-Step Global Onboarding UX (`< 30 Seconds`, 100% COPPA Zero-PII)

> **Design Goal**: A parent or student opening the App Store / Google Play build for the first time completes setup in **3 effortless taps** with **zero signup wall, zero email, and zero child PII**.

### Step 1 — Locale & Study Market (`选择语言与学习体系`)
```
┌────────────────────────────────────────────────────────┐
│  Step 1 of 3 · Welcome to Apex Nova & Starlight        │
│  [ EN English ]  [ 日本語 ]  [ 한국어 ]  [ 繁體中文 ]    │ ← Instant live UI translation!
│                                                        │
│  Select Your Learning Track Region:                    │
│  ┌──────────────────────┐ ┌──────────────────────┐     │
│  │ 🇺🇸🇬🇧 US / UK / CA / AU│ │ 🇯🇵🇰🇷 Japan & Korea   │     │
│  │ Common Core Math ·   │ │ EIKEN · CSAT ·       │     │
│  │ US ELA / SSAT / SAT  │ │ Cambridge KET / PET  │     │
│  └──────────────────────┘ └──────────────────────┘     │
│  ┌──────────────────────┐ ┌──────────────────────┐     │
│  │ 🇸🇬🇭🇰🇹🇼 SG / HK / TW  │ │ 🌍 Global ESL Track  │     │
│  │ PSLE · Cambridge     │ │ Cambridge KET/PET/   │     │
│  │ Bilingual Mastery    │ │ FCE · TOEFL Junior   │     │
│  └──────────────────────┘ └──────────────────────┘     │
│  [ Next: Grade & Subject → ]                           │
└────────────────────────────────────────────────────────┘
```

### Step 2 — Grade & Exam Subject Focus (`年级与核心学科`)
- Clean horizontal grade chips (`G1–G3`, `G4–G6`, `G7–G9`, `G10–G12` → specific grade pill).
- 4 tactile subject cards (selectable primary focus, all 4 always playable for free!):
  1. `📘 Cambridge KET/PET & TOEFL Jr` (ESL Vocabulary, Collocations, Listening & Inference)
  2. `📐 US Common Core Math & AMC 8` (Fractions, Ratios, Algebra, Geometry, Logic)
  3. `📖 US ELA / SSAT / SAT Vocab` (Greek & Latin Roots, Context Clues, Reading Analysis)
  4. `🌐 Mandarin & Spanish` (Pinyin with tones, everyday conversation, global culture)
- Auto-generated playful Explorer Handle (`NovaSpark-42`, `StarlightFox-18`) — editable pseudonym ONLY, explicit note: *"Never use your real full name — 100% kid-private."*

### Step 3 — Choose Your 3D World (`选择你的 3D 学习宇宙`)
- Two equal-prestige, zero-stereotype visual cards (`min-height: 124px` each):
  - **⚡ Apex Nova Academy (Kid-Safe Sci-Fi Energy Mode)** — Deep Orbital Slate + Prism Cyan glow (`#38bdf8`). Subtitle: *"16 Sci-Fi Energy Casters · 5 Orbital Arenas · Holo-Bot Drones (100% School-Safe)"*.
  - **✨ Starlight Café Global (Cozy Boba & Fashion Atelier)** — Twilight Starry-Plum + Lavender-Rose glow (`#f472b6`). Subtitle: *"3D Dream Café · 24 Couture Outfits · Cute Travel Pets · Pin Board"*.
- Reassurance banner beneath both cards: **`100% shared progress & 90-Point Mastery Certificate — switch worlds anytime in 1 tap!`**
- Primary CTA: **`Launch My World →`** (`min-height: 52px`).

---

## 3. Apple Kids Category & COPPA / GDPR-K Parental Gate UX (`GlobalParentalGateModal.tsx`)

> **Mandatory App Store Review Compliance (Guideline 1.3 Kids Category, US FTC COPPA 2026 Rule & Google Play Families Policy)**:
> Any feature involving **purchases (Apple StoreKit 2 / Google Play Billing Library 8+)**, **subscription management**, **Restore Purchases**, **external Privacy Policy / Terms / Support links**, or **account/mode configuration** MUST sit behind an effective, randomized **Adult Parental Gate**.

### 3.1 Gate Entry & Locked Challenge Screen

- **Entry Point**: Single subtle, calm button in the top bar: `🔒 Parents` (localized: `保護者` / `부모님` / `家長專區`), `min-height: 44px`, styled in low-key muted slate — **never** pulsed, highlighted, or accompanied by sale/discount badges on child screens!
- **Locked Gate Modal Anatomy (`.global-gate-modal`)**:
  1. **Trust Header**: Emerald shield icon + **`Parents & Guardians Only`** + pill **`COPPA · GDPR-K · Zero-Tracking Certified`**.
  2. **Randomized Adult Arithmetic Challenge** (powered by `createParentalGateChallenge()` from `src/global/globalBillingCatalog.ts`, e.g., `18 × 4 − 13 = ?` or `27 + 19 × 2 = ?` — non-trivial for kids under 10, instant for adults!):
     - Large centered high-contrast formula (`font-family: var(--g-font-math); font-size: 26px; font-weight: 800;`).
     - Numeric answer input (`type="text" inputmode="numeric" pattern="[0-9]*" font-size: 20px`) + optional quick `↻ New Question` button (generates fresh challenge).
     - On wrong answer: calm neutral message (`"Not quite — try a fresh equation"`), auto-refreshes challenge after 2 failed tries so kids cannot brute-force by guessing.
  3. **Zero Child-Facing Pricing**: Locked gate shows **ZERO** prices, plan names, or purchase buttons until unlocked!

### 3.2 Unlocked Parent Control Room (`.global-parent-surface`)

Calm, high-whitespace executive layout (zero flashing neon animations):

1. **Top Privacy Certificate Card (`.global-privacy-cert`)**:
   - Emerald-tinted verification bar explicitly summarizing `native-app/PrivacyInfo.xcprivacy` & 2026 FTC COPPA compliance:
     - `✓ 0 Third-Party Ad SDKs` · `✓ 0 IDFA / Behavioral Tracking` · `✓ 0 Child Data for External AI Training` · `✓ Local / Parent-Controlled Progress` · `✓ Kid-Safe Sci-Fi Mode Enforced`.
2. **Global Preferences Strip**:
   - **Language (`Locale`)**: `English (US)` / `日本語` / `한국어` / `繁體中文`
   - **Display Currency**: `USD ($)` / `JPY (¥)` / `KRW (₩)` / `GBP (£)` / `EUR (€)` / `SGD (S$)` / `TWD (NT$)`
   - **Active Exam Track**: 4-pill switcher (`Cambridge ESL` / `Common Core Math` / `US ELA` / `Mandarin & Spanish`)
   - **Kid-Safe Sci-Fi Mode Toggle**: Prominent green-checked switch (**Default ON** for Overseas — ensures all 3D visualizers strictly use futuristic Energy Casters & Holo-Bot Drones with zero realistic firearms).
3. **Localized 3-Tier Subscription Cards** (detailed in Section 4 below).
4. **Mandatory Store Footer Links (Strictly Inside Gate!)**:
   - `[ Restore Purchases ]` button (required by Apple Guideline 3.1.1 — crisp secondary button, `min-height: 44px`).
   - Clean text links: `Privacy Policy` · `Terms of Use (EULA)` · `Parent Support`.

---

## 4. Localized Multi-Currency Subscription Cards (StoreKit 2 / Google Play Billing 8+)

### 4.1 Pricing & Localization Display Matrix (Synced 1:1 with `globalBillingCatalog.ts` `formatGlobalPrice`)

| Plan ID | Tier Name | Badge | USD | JPY | KRW | GBP | EUR | SGD | TWD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `free_starter` | **Free Starter** | Always Free Core | `$0` | `¥0` | `₩0` | `£0` | `€0` | `S$0` | `NT$0` |
| `scholar_monthly` | **Scholar Monthly** | Flexible Monthly | `$9.99/mo` | `¥1,500/月` | `₩13,800/월` | `£7.99/mo` | `€9.49/mo` | `S$13.49/mo` | `NT$320/月` |
| `family_annual` | **Family Pass** | **Best Value · Up to 3 Kids** | `$69.99/yr` | `¥10,500/年` | `₩96,600/년` | `£55.99/yr` | `€64.99/yr` | `S$93.99/yr` | `NT$2,240/年` |

### 4.2 Card Visual Hierarchy & Mandatory Store Disclosures

- **Free Core (`free_starter`)**: Calm slate border (`--g-border-strong`), emerald checkmarks highlighting **"All 4 subjects, 16 Sci-Fi Casters, 24 Starlight Outfits & 90-Point Mastery — 100% Free to Earn!"** (builds massive parent trust vs paywalled competitors!).
- **Scholar Monthly (`scholar_monthly`)**: Crisp cyan accent border (`rgba(56, 189, 248, 0.50)`), monthly mastery diagnostics, unlimited offline practice packs, parent weekly email/export digest.
- **Family Annual (`family_annual` — Hero Card)**: Brushed solar-gold border (`1.5px solid rgba(251, 191, 36, 0.78)`), pill tag **`BEST VALUE · SAVE 42% · UP TO 3 KIDS`**, includes all Scholar perks across 3 independent child profiles + full AMC 8 / Cambridge / SSAT deep explanations.
- **Sandbox Indicator (Web Preview)**: When running outside native StoreKit 2 / Google Play Billing (`detectNativeAppRuntime() === 'web'`), show a crisp amber pill `Sandbox Demo · No Real Charge` directly above the CTA so reviewers and parents know it is a safe preview.
- **Mandatory Legal Auto-Renewal Micro-Copy (11.5px, `--g-text-muted`, placed immediately beneath subscription grid)**:
  > *"Payment will be charged to your Apple ID / Google Play account at confirmation of purchase. Subscription automatically renews unless canceled at least 24 hours before the end of the current period. Manage or cancel anytime in Account Settings."*

---

## 5. Playable Overseas Hub & `.global-*` CSS Component Spec (`GlobalEditionHub.tsx`)

### 5.1 Uncluttered Global Hub Layout (Desktop & Mobile)

```
┌────────────────────────────────────────────────────────────────┐
│ [🌐 EN ▾] [📱 iOS/Android Ready]   [🔒 Parents] [🇨🇳 国内版]     │ ← Single-Row Top Bar (Safe-Area Aware!)
├────────────────────────────────────────────────────────────────┤
│  [ ⚡ Nova Sci-Fi Academy ]     [ ✨ Starlight Cozy Café ]     │ ← Clean 2-Tab Dual-World Showcase Switcher
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Interactive Dual-Track Showcase Stage                   │  │ ← Displays selected 16 Kid-Safe Energy Casters
│  │  • Nova: Selected Energy Caster + Passive + Orbital Arena│  │   & 5 Arenas OR Cozy Boba Café + Pets
│  │  • Starlight: Dream Café + Cute Pet + Couture Preview    │  │
│  └──────────────────────────────────────────────────────────┘  │
│  90-Point Mastery Bar: [████████████░░░░░░] 82 / 90 pts        │ ← Shared Real Mastery Progress
│  Subject Track: [Cambridge ESL] [Math] [US ELA] [中文/ES]       │ ← Horizontal Scroll-Snap Subject Tabs
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Live 4-Choice Exam Mission Runner                       │  │ ← 100% 4-choice, zero typing blanks,
│  │  Question Prompt + Math/IPA Pill + [🔊 Listen]           │  │   Calm Amber Trajectory Calibration!
│  │  [ A ... ]  [ B ... ]  [ C ... ]  [ D ... ]              │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

### 5.2 Copy-Pasteable `.global-*` CSS System (Mobile 60fps & Zero Collision)

```css
/* Top Bar with Native iOS Dynamic Island & Android Edge-to-Edge Clearance */
.global-top-bar {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: max(10px, var(--g-safe-top))
           max(14px, var(--g-safe-right))
           10px
           max(14px, var(--g-safe-left));
  background: var(--g-glass);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--g-border-hairline);
  contain: layout style;
}

.global-main-shell {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 14px max(14px, var(--g-safe-right)) calc(28px + var(--g-safe-bottom)) max(14px, var(--g-safe-left));
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Dual-World Segmented Switcher (Nova Sci-Fi <-> Starlight Cozy Café) */
.global-world-switcher {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 4px;
  border-radius: var(--g-radius-md);
  background: var(--g-bg-inset);
  border: 1px solid var(--g-border-hairline);
}

.global-world-tab {
  min-height: var(--g-touch-min);
  padding: 8px 12px;
  border-radius: var(--g-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-family: var(--g-font-display);
  font-size: 13.5px;
  font-weight: 800;
  color: var(--g-text-secondary);
  touch-action: manipulation;
  transition: transform 0.1s ease, background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.global-world-tab.active-nova {
  background: linear-gradient(135deg, rgba(14, 58, 96, 0.92), rgba(24, 38, 68, 0.96));
  border: 1px solid rgba(56, 189, 248, 0.62);
  color: #e0f2fe;
}

.global-world-tab.active-starlight {
  background: linear-gradient(135deg, rgba(72, 32, 86, 0.92), rgba(34, 22, 58, 0.96));
  border: 1px solid rgba(244, 114, 182, 0.62);
  color: #fce7f3;
}

/* 16 Sci-Fi Energy Caster Horizontal Scroll-Snap Strip */
.global-caster-strip {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  gap: 9px;
  padding: 2px 2px 6px;
  -webkit-overflow-scrolling: touch;
}

.global-caster-card {
  flex: 0 0 176px;
  scroll-snap-align: start;
  padding: 10px 12px;
  border-radius: var(--g-radius-md);
  background: var(--g-bg-surface);
  border: 1px solid var(--g-border-strong);
  border-left: 3px solid var(--g-prism-cyan);
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  min-height: 86px;
  touch-action: manipulation;
  transition: transform 0.12s ease, border-color 0.15s ease;
}

.global-caster-card.active {
  background: var(--g-bg-elevated);
  border-color: var(--g-prism-cyan);
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.24);
}

/* 4-Choice Exam Runner & Calm Trajectory Calibration (Zero Shaming Red!) */
.global-choice-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.global-choice-btn {
  min-height: 52px;
  padding: 12px 14px;
  border-radius: var(--g-radius-md);
  background: var(--g-bg-surface);
  border: 1.5px solid var(--g-border-strong);
  color: var(--g-text-primary);
  font-size: 14.5px;
  font-weight: 600;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 10px;
  touch-action: manipulation;
  transition: transform 0.1s ease, border-color 0.14s ease, background 0.14s ease;
}

.global-choice-btn.correct {
  background: rgba(52, 211, 153, 0.16);
  border-color: var(--g-nova-mint);
  color: #d1fae5;
}

.global-choice-btn.calibrate {
  background: rgba(245, 158, 11, 0.16);
  border-color: var(--g-calibrate-amber);
  color: #fef3c7;
}

.global-calibration-box {
  padding: 13px 15px;
  border-radius: var(--g-radius-md);
  background: linear-gradient(145deg, rgba(22, 33, 56, 0.96), rgba(15, 23, 42, 0.98));
  border: 1px solid rgba(245, 158, 11, 0.50);
  border-left: 4px solid var(--g-calibrate-amber);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.global-math-expr {
  font-family: var(--g-font-math);
  font-variant-numeric: tabular-nums lining-nums;
  font-size: 17px;
  font-weight: 700;
  color: #e0f2fe;
}

/* COPPA Parental Gate & Localized Subscription Cards */
.global-parent-surface {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.global-privacy-cert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 11px 14px;
  border-radius: var(--g-radius-md);
  background: rgba(16, 76, 58, 0.30);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #d1fae5;
  font-size: 12.5px;
}

.global-plan-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.global-plan-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: var(--g-radius-md);
  background: #121b2e;
  border: 1px solid var(--g-border-strong);
}

.global-plan-card.best-value {
  background: linear-gradient(165deg, rgba(72, 52, 16, 0.36) 0%, #131d32 62%);
  border: 1.5px solid rgba(251, 191, 36, 0.78);
}

.global-store-legal {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--g-text-muted);
}

.global-kbd-hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  font-family: var(--g-font-math);
  font-size: 12px;
  font-weight: 700;
  color: var(--g-solar-gold);
}

/* Mobile & Coarse Pointer 60fps WebView + Touch Ergonomics */
@media (max-width: 768px), (pointer: coarse) {
  .global-top-bar {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    background: var(--g-glass-mobile);
  }
  .global-choice-grid,
  .global-plan-grid {
    grid-template-columns: 1fr;
  }
  .global-kbd-hint {
    display: none;
  }
  .global-app input,
  .global-app select {
    font-size: 16px; /* Prevents iOS Safari / WKWebView auto-zoom */
  }
}

@media (prefers-reduced-motion: reduce) {
  .global-app *,
  .global-app *::before,
  .global-app *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 6. App Store & Google Play Promotional Screenshot Blueprint (2026 Exact Specs)

### 6.1 Required 2026 Store Asset Specifications

| Storefront & Display Class | Required Pixel Size (Portrait / Landscape) | Format & Rules |
| --- | --- | --- |
| **Apple App Store — iPhone 6.9" (Large)** | **`1320 × 2868 px`** (or `1290 × 2796 px`) | PNG/JPG, **RGB, zero alpha channel**; Apple frames only; >50% of slides MUST show real in-use app UI (Guideline 2.3.3). |
| **Apple App Store — iPhone 6.3" Dynamic Island** | **`1206 × 2622 px`** (or `1179 × 2556 px`) | Mandatory medium display class in late 2026 App Store Connect (auto-scales to smaller iPhones). |
| **Apple App Store — iPad Pro 13"** | **`2064 × 2752 px`** (or `2048 × 2732 px`) | Mandatory for Universal iOS/iPadOS apps; showcase split 3D + 4-Subject Mission Runner. |
| **Google Play — Phone** | **`1080 × 1920 px`** (9:16) | 2–8 screenshots; headlines ≤20% of image area; **NO** superlatives (`"Best"`, `"#1"`, `"Top"`, `"Free"`). |
| **Google Play — Tablet & Chromebook** | **`1920 × 1080 px`** (16:9) | Dedicated Chromebook classroom & Android tablet landscape view. |
| **Google Play — Feature Graphic** | **`1024 × 500 px`** | Clean dual-world split artwork + title; zero small text near outer 15% safe border. |

### 6.2 High-Conversion 6-Frame Storefront Storyboard (Front-Loaded Offer → Proof → Safety)

> **ASO Golden Rule**: Over 75% of parents decide within **Frames 1–3** in App Store / Play Store search results. Every frame maintains **12% top/bottom safe margin**, high-contrast 2-line display headline (`≤ 6 words`), and genuine in-app UI!

| Frame | Strategic Role | EN Headline (`en-US`) | JA / KO / ZH-TW Adaptation | Featured Real App UI & Visual Composition |
| --- | --- | --- | --- | --- |
| **1** | **Hero Offer (Dual Worlds)** | **Two 3D Worlds. One Mastery Habit.** | JA: 2つの3D世界で、毎日夢中に学ぶ<br>KO: 두 개의 3D 세계, 매일 즐거운 학습<br>TW: 雙重 3D 世界，愛上每日英語與數學 | Diagonal split-frame showing **Apex Nova Sci-Fi Orbital Arena** (cyan/gold) + **Starlight Dream Café & Cute Pet** (twilight-plum/rose) with clean device frame & 90-Point Mastery ring. |
| **2** | **Proof — Academic Rigor** | **Math, Cambridge ESL, ELA & Languages** | JA: 英検・ケンブリッジ英語＆算数完全対応<br>KO: 캠브리지 영어·미국 수학·어휘 한 번에<br>TW: 劍橋英檢、美國數學、雙語一網打盡 | Live 4-Subject Mission Runner displaying a crisp Common Core Math problem + Cambridge KET/PET reading card + IPA badge (`--font-ipa`). |
| **3** | **Kid-Safe Sci-Fi Motivation** | **16 Sci-Fi Casters. Earned by Learning.** | JA: 16種のSFエネルギー装備を学習で解放<br>KO: 16종 SF 에너지 장비, 실력으로 해금<br>TW: 16 款科幻能量裝備，憑實力免費解鎖 | `Nova Prism Blaster` & `Sonic Wave Pulse-Emitter` showcase + study passive strip + clear `"0 Pay-to-Win"` visual callout (**ZERO realistic firearms!**). |
| **4** | **Cozy Café, Pets & Badges** | **Brew Drinks, Style Couture & Collect Pins** | JA: 夢のカフェ経営・着せ替え・痛バッグ<br>KO: 드림 카페·7등급 드레스·뱃지 꾸미기<br>TW: 夢想咖啡館、七階高訂與痛包徽章櫃 | 3D Kyoto/Paris Dream Café with hopping 3D pet + 6-slot Ita-Bag transparent enamel pin showcase window. |
| **5** | **Zero-Shame 90% Mastery Loop** | **90% Exam Mastery. Gentle Calibration.** | JA: 90点合格ロック＆やさしい軌道修正<br>KO: 90점 마스터리 인증 & 부드러운 교정<br>TW: 90 分實戰認證 × 溫柔軌跡校準 | Calm amber **Trajectory Calibration** card with `0.75×` slow pronunciation & syllable breakdown + 90-point Mastery Progress bar. |
| **6** | **Parent Trust & COPPA Safety** | **100% Kid-Safe. Zero Ads. Parental Gate.** | JA: 広告ゼロ・保護者ゲートで安心設計<br>KO: 광고 제로 · COPPA 준수 학부모 게이트<br>TW: 零廣告零追蹤，家長專屬安全鎖 | **Randomized Adult Parental Gate** + Emerald Privacy Certificate (`0 Ad SDKs · 0 Tracking · Up to 3 Kids Family Pass`). |

### 6.3 Pre-Submission Store Visual QA Checklist

- [ ] **Apple Kids 1.3 Audit**: Zero `$`/prices, zero "Subscribe", zero external URLs visible in Frames 1–5 or any child screen; Parental Gate blocks 100% of billing & web links.
- [ ] **Weapon-Free Kid-Safe Visual Check**: Every Overseas screenshot and default 3D viewport uses strictly futuristic **Nova Sci-Fi Energy Casters & Holo-Bot Drones** (zero realistic military rifles/explosions).
- [ ] **iPhone Dynamic Island & Android SDK 36 Check**: No clipped headers or home-indicator overlap across `375×667`, `430×932`, `1206×2622`, `1320×2868`, `2064×2752`, and `1366×768` Chromebook viewports.
- [ ] **Localization Overflow Audit**: Verified `en-US`, `ja-JP`, `ko-KR` (`word-break: keep-all`), and `zh-TW` across all buttons, badges, and currency labels with zero ellipsis truncation on primary CTAs.
