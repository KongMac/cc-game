# Overseas Native App Product Strategy, Go-To-Market & Global Regulatory Compliance Spec

> **Product Suite**: **Apex Nova Academy & Starlight Café Global** (`com.apexnova.academy`)  
> **Primary Platforms**: Native **iOS (iPhone / iPad)** & **Android** Apps (Capacitor + StoreKit 2 + Google Play Billing 8+) + **Chromebook School PWA** (95% shared codebase via `src/global/nativeAppBridge.ts`)  
> **Positioning**: Kid-Safe 60fps 3D Dual-Universe Learning Platform — **100% Free Core for Kids & Classrooms, Zero Realistic Firearms, Zero Ad SDKs, COPPA (2026) & GDPR-K Certified**

---

## 1. Executive Vision & Competitive Moat

### 1.1 Why Overseas Native Apps Unlock a 10× Revenue Ceiling
While the China domestic edition scales organically inside WeChat Mini-Programs (`¥49.9/semester`), overseas K–12 families exhibit **4–7× higher subscription Willingness-to-Pay (WTP)** (benchmark: **Prodigy Math** \$58.95–\$118.95/yr; **Duolingo Super / Family** \$83.99–\$119.99/yr) and rely primarily on **Apple App Store (iOS/iPadOS)**, **Google Play (Android)**, and **School Chromebooks** (which command **60.1% of global K–12 education device share** and are the primary device in **42% of US school districts**, with **93% of US districts** continuing Chromebook procurement).

### 1.2 Winning Differentiation vs. Incumbents (Prodigy Math / Duolingo / Khan Academy Kids)

| Dimension | Prodigy Math | Duolingo | **Apex Nova & Starlight Global (Ours)** |
| :--- | :--- | :--- | :--- |
| **Visual Craft & Depth** | 2D Flash-era RPG battles | Flat 2D gamified drills | **True 60fps 3D Dual Universes**: Kid-Safe Sci-Fi Energy Arena (*Apex Nova Academy*) + Cozy 3D World Café & Pet Atelier (*Starlight Café Global*) |
| **Gender & Age Inclusivity** | Skews elementary fantasy (G1–G6) | Generalist, drops off with K–8 boys/girls | **Dual-Universe + 4 Age Bands (K1–K3, K4–K6, K7–K9, K10–K12)** appealing authentically to BOTH boys & girls from Age 6 to 16 |
| **Exam Rigor** | US/CA Math & basic English | General conversational language | **90-Point Mastery Exam-Tournament Engine** mapped to **Cambridge KET/PET/FCE, TOEFL Junior, EIKEN, CSAT, PSLE, US Common Core Math, AMC 8, SSAT/SAT ELA, Mandarin & Spanish** |
| **Fairness & Parent Trust** | Criticized for heavy in-game membership prompts to kids | Hearts/Energy paywall friction + ads on free tier | **Zero child-facing paywalls, ZERO ads, ZERO Pay-to-Win**: all 16 Sci-Fi Energy Casters & 24 Couture Outfits earned via real mastery; **\$69.99/yr Family Pass (up to 3 kids)** undercuts Prodigy Ultra (\$118.95/yr) by **41%** |

---

## 2. Two-Wave Global Market Expansion & Go-To-Market (GTM)

```mermaid
flowchart LR
    W1["Wave 1 (Months 1–4 · Fastest ROI)<br/>Non-Native ESL & Overseas Chinese<br/>JP (EIKEN) · KR (CSAT) · SG (PSLE) · HK/TW · SEA"] --> W2["Wave 2 (Months 5–12 · Largest TAM)<br/>US / UK / CA / AU Native Markets<br/>Common Core Math · AMC 8 · ELA/SSAT · Mandarin & Spanish"]
    W2 --> W3["Wave 3 (Year 2 · B2B2C Scale)<br/>Chromebook PWA + Google Classroom / Clever SSO<br/>Free for Teachers → Parent Family Pass Flywheel"]
```

### 2.1 Wave 1: Fastest ROI — High-Urgency Non-Native ESL & Global Overseas Chinese (Months 1–4)
*Global Digital English Learning reached **\$15.98B in 2026** (14.62% CAGR); Japan EdTech is **\$21.15B** (education apps growing 20.44% CAGR) and South Korea EdTech is **\$6.9B** (10.9% CAGR).*

| Market | Target Exams & Curriculum Alignment (`globalCurriculumPacks.ts`) | Locale (`i18nGlobal.ts`) | Primary Devices & Acquisition Channels | Why Fast ROI |
| :--- | :--- | :---: | :--- | :--- |
| **Japan (日本)** | **EIKEN (英検 5级–2级)** + MEXT Junior/Senior High + GIGA School English | `ja-JP` | iOS (iPhone/iPad >65% share) + School Chromebooks (GIGA School Program \$2.2B surge) | High parent subscription retention; strong affinity for polished 3D Sci-Fi + Cozy Café/Pet aesthetics |
| **South Korea (韩国)** | **CSAT (수능)** foundational vocab/inference + Cambridge KET/PET + Hagwon prep | `ko-KR` | Android (Galaxy) + iPad + iOS; Naver Mom Cafés, YouTube Kids-safe parent creators | Highest per-capita K–12 English tutoring spend globally; parents actively pay for measurable 90-point mastery |
| **Singapore / HK / TW** | **Singapore PSLE**, **HK DSE**, **TW GEPT (全民英檢)**, Cambridge YLE/KET/PET/FCE | `en-US` / `zh-TW` | iOS / iPad / Android; Parent WhatsApp/LINE/Facebook groups, Xiaohongshu overseas Chinese parents | Bilingual bridge; existing English + Mandarin strength enables immediate cross-sell |
| **SE Asia & Global Chinese Diaspora** | **Cambridge KET/PET/FCE** + **TOEFL Junior** + Heritage Mandarin (Pinyin + Tones) | `en-US` / `zh-TW` | iOS / Android / iPad; Overseas Chinese parent communities (US/CA/AU/UK/SG) | Near-zero localization friction; immediate word-of-mouth from China domestic parent referrals |

### 2.2 Wave 2: Largest TAM — US / UK / CA / AU Native Markets (Months 5–12)
*The US K–12 EdTech market reached **\$31.24B in 2026** (software segment growing 10.9% CAGR across 49M+ students and 130,000 schools).*

- **Core Subject Wedge (`common_core_math` + `us_ela` + `mandarin_spanish`)**:
  1. **US Common Core Math (G1–G8) & AMC 8**: Fractions, ratios, linear equations, geometry/angles, probability, and multi-step word problems with step-by-step calm explanations (`Trajectory Calibration`). Directly attacks Prodigy Math's core market with modern 3D gameplay and zero nagging.
  2. **US ELA / SSAT / SAT Academic Vocab**: Greek & Latin root decoding, context-clue inference, and evidence-based reading — high urgency for Grades 4–10 private/magnet school prep and state literacy mandates.
  3. **Mandarin & Spanish Second-Language Tracks**: High-demand K–12 world languages in US/UK/AU schools (Mandarin with Pinyin + tone cues; Spanish everyday conversational blocks) — pairing naturally with *Starlight Café Global* cultural dialogues!
- **Hero Positioning for Western Parents & Teachers**:
  - *"Screen time parents actually cheer for — 100% ad-free, violence-free Sci-Fi & Cozy 3D adventures powered by Common Core Math, Cambridge English & AMC 8."*

---

## 3. Global Regulatory, Privacy & App Store Compliance Architecture (2026 Standards)

Every rule below is enforced **at the architecture level** (not just legal boilerplate) across `src/global/*` and `native-app/*`:

### 3.1 Legal & Child Privacy Matrix (2026 Enforcement Baseline)

| Framework & Effective Status | Mandatory Legal Requirements | Our Architectural Enforcement (`src/global/` & `native-app/`) |
| :--- | :--- | :--- |
| **US FTC Amended COPPA Rule** *(Fully enforceable since **April 22, 2026**)* | ① Primary Verifiable Parental Consent (VPC) before collecting personal info from children under 13;<br>② **2025/2026 Dual-Consent Overlay**: separate, unbundled opt-in VPC required before disclosing child data to third parties for targeted ads **OR AI model training** (FTC ruled neither is integral);<br>③ Strict data retention & written security program. | ① **Zero-PII Child Onboarding**: child plays via pseudonymous callsign + local-first storage (`apex_global_*`), collecting **0 real names, 0 emails, 0 precise GPS, 0 voice recordings stored on servers**;<br>② **ZERO third-party ad SDKs & ZERO child data sent to train external AI models** (completely eliminating Dual-Consent risk!);<br>③ Parent email/payment is collected **strictly behind the Adult Parental Gate** with explicit VPC + 1-tap full data deletion. |
| **EU GDPR-K (Art. 8)** & **UK ICO Children's Code** *(Enforcement-led posture since Dec 2025/2026)* | Digital consent age 13–16 across EU states; UK Age Appropriate Design Code's 15 standards require **High Privacy by Default**, **Data Minimization**, and **Zero Dark-Pattern "Nudge Techniques"** pushing kids to stay online longer or make purchases. | ① High privacy ON by default; zero public profiles, zero open chat, zero loot-box RNG;<br>② **Anti-Over-Immersion by Design**: 20-minute non-blocking eye-rest nudge (*"Optics Cooldown"*) + Study Fuel cycle explicitly protects child well-being (strong positive evidence for ICO audits!). |
| **US School Privacy (FERPA, SOPIPA, NY Ed Law 2-d)** *(Required for Wave 2 Chromebook schools)* | Prohibits selling student records, building commercial profiles from school usage, or displaying ads in classroom deployments. | Classroom/Chromebook PWA mode ships with **Zero Ads, Zero Commercial Upsells inside Student View**, and supports Student Data Privacy Consortium (SDPC) standard DPA signing. |

### 3.2 Apple App Store & Google Play Store Mandatory Technical Rules

| Store & Policy | Mandatory Technical & Content Gates | Implementation Verification |
| :--- | :--- | :--- |
| **Apple App Store Kids Category (Guideline 1.3 · Age 4+ / 9+)** | ① **Mandatory Randomized Adult Parental Gate** before ANY IAP checkout, subscription management, external link, or account creation;<br>② **Zero third-party behavioral analytics / ad SDKs**;<br>③ **Mandatory Privacy Manifest (`PrivacyInfo.xcprivacy`)** declaring `NSPrivacyTracking: false` and `NSPrivacyAccessedAPICategoryUserDefaults` reason `CA92.1`;<br>④ **Zero Realistic Firearms / Military Violence** for 4+/9+ Kids rating. | ① `GlobalParentalGateModal.tsx` enforces randomized adult arithmetic (`createParentalGateChallenge()`) before revealing pricing or settings;<br>② `native-app/PrivacyInfo.xcprivacy` committed & validated;<br>③ **Kid-Safe Sci-Fi Energy Mode Default ON** (`sciFiBlasterCatalog.ts`: 16 Nova Prism/Sonic Energy Casters + non-violent Holo-Bot Drones + `globalSoundFX.ts` synth blips with **0 realistic gunshots**);<br>④ **StoreKit 2** + Apple Small Business Program (**15% fee** under \$1M/yr). |
| **Google Play Families Policy & Billing Library 8+ Mandate** *(**CRITICAL 2026 ALERT**)* | ① **Play Billing Library 7 final extension ended November 1, 2026!** All new Android apps & updates submitted from late 2026 onward **MUST target Google Play Billing Library 8+** (supported through Aug 31, 2027);<br>② **Families Policy (2025–2026 update)**: strictly bans anonymous chat targeting children, restricts SDKs to Families Self-Certified list (using 0 ad SDKs guarantees cleanest approval), requires clear IAP disclosure;<br>③ ESRB `Everyone (E)` / PEGI `3` rating. | ① Android Capacitor billing wrapper MUST pin **Google Play Billing Library 8.x** (replacing any legacy Billing 7 plugin before Play Console upload!);<br>② **0 chat features, 0 ad SDKs**;<br>③ Enrollment in Google Play **15% First-\$1M Service Fee Program** (and 15% on auto-renewing subscriptions from Day 1). |

---

## 4. Native Monetization Strategy, Localized Pricing & Unit Economics

### 4.1 Multi-Rail Payment Architecture (`globalBillingCatalog.ts` + `nativeAppBridge.ts`)
- **iOS Native App**: **Apple StoreKit 2** (in-app auto-renewing subscriptions & Family Sharing support; strictly unlocked behind Adult Parental Gate; **15% commission** via Small Business Program).
- **Android Native App**: **Google Play Billing Library 8+** (**15% commission** on subscriptions from Day 1).
- **Chromebook / Parent Web Portal**: **Stripe Checkout / Stripe Billing** (**2.9% + \$0.30** fee — highest gross margin channel, ideal for B2B2C teacher-referred parent upgrades!).
- **Single Entitlement Truth**: Cross-platform subscription entitlements sync cleanly via parent account ID across iOS, Android, iPad, and Chromebook Web (buy once on Web or iOS, unlock on all family devices).

### 4.2 Value Ladder & Localized Pricing Matrix

| Plan ID (`globalBillingCatalog.ts`) | Plan Name | USD Price | Localized Display (`JPY / KRW / GBP / EUR / SGD / TWD`) | Included Value (100% Parent-Controlled) |
| :--- | :--- | :---: | :--- | :--- |
| `free_starter` | **Free Forever Core** | **\$0** | `¥0 / ₩0 / £0 / €0 / S$0 / NT$0` | Full access to Grades 1–12 across all 4 global subjects, BOTH *Apex Nova Sci-Fi* & *Starlight Café* universes, all 16 Energy Casters & 24 Couture Outfits earned via real mastery, 100% free for classroom teachers. |
| `scholar_monthly` | **Scholar Monthly** | **\$9.99 / mo** | `¥1,500 · ₩13,900 · £7.99 · €8.99 · S$13.98 · NT$310` | Everything in Free + Unlimited Exam Sprint Banks (EIKEN / PSLE / KET-FCE / AMC 8 / SSAT) + Deep Mastery Diagnostics & Weak-Skill Auto-Drills + Offline Native Audio/Pack Downloads + Weekly Parent Progress Digest. |
| `family_annual` *(Best Value)* | **Family Annual Pass (Up to 3 Kids)** | **\$69.99 / yr** *(Save 42% · \$1.94/kid/mo)* | `¥10,500 · ₩96,600 · £55.99 · €64.99 · S$93.99 · NT$2,240` | Everything in Scholar Monthly for **up to 3 children** across iOS / Android / iPad / Chromebook + Parent Custom Learning-Goal Rewards + Multi-Subject Progress Comparison + Priority New Exam Packs. |

### 4.3 Overseas Unit Economics Model (12-Month Steady-State Projections)

| Metric | Wave 1 (East Asia ESL) | Wave 2 (US/UK + Chromebook) | Blended Overseas Target | Notes & Benchmarks |
| :--- | :---: | :---: | :---: | :--- |
| Active Family → Paid Conversion (90d) | 6.0% | 7.5% | **6.8%** | Higher than China domestic (5.5%); aligned with Duolingo (8%–9%) & Prodigy (5%–8%) |
| Paid Plan Mix (`Monthly` vs `Family Annual`) | 35% Mo / 65% Annual | 25% Mo / 75% Annual | **30% Mo / 70% Annual** | 42% annual discount + 3-kid coverage drives strong upfront cash flow |
| Gross Revenue / Paid Family (Year 1) | \$78.50 | \$79.90 | **\$79.40** | Weighted avg of \$69.99 annual + ~10 mo avg retention on \$9.99 monthly |
| Blended Payment Channel Fee | 14.5% *(iOS/Play heavy)* | 10.5% *(35% Stripe Web via Chromebook)* | **12.2%** | Apple Small Business 15% / Google Play Subs 15% / Stripe Web 3.2% |
| Cloud Sync, Audio & Infra Variable Cost | 4.5% | 4.0% | **4.2%** | Local-first architecture + procedural 3D/SFX keeps server COGS minimal |
| **Net Gross Margin / Paid Family (Year 1)** | **\$63.59 (81.0%)** | **\$68.31 (85.5%)** | **\$66.38 (83.6%)** | Software-grade SaaS margin with zero live-tutor labor cost |
| Estimated 24-Month Paid Family LTV | \$108 | \$126 | **\$118** | Multi-grade K–12 curriculum + sibling hand-me-down yields 65%+ Year-2 renewal |
| Blended CAC per Paid Family | \$28 *(ASO + Mom Cafés)* | \$22 *(Chromebook Teacher B2B2C)* | **\$24.50** | Teacher-led classroom adoption slashes paid UA reliance by >50% |
| **LTV / CAC Ratio** | **3.86×** | **5.73×** | **4.82× (Elite SaaS Health)** | Self-funding payback period **< 4.5 months** |

---

## 5. Chromebook School Distribution & Native App Packaging Funnel

### 5.1 The "Free-for-Teachers" Chromebook B2B2C Growth Engine (Beating Prodigy at Its Own Playbook)
1. **Classroom Wedge (Zero Cost, Zero Procurement Friction)**:
   - Ship a lightweight **Chromebook Managed PWA** (installable via Google Admin Console across entire school districts in 1 click, full keyboard + touchscreen support — 52% of school Chromebooks have touchscreens!).
   - Integrate **Google Classroom** (31% K–12 LMS share) and **Clever SSO** (Phase 2) so teachers assign a 15-minute Common Core Math or Cambridge ESL mission in 30 seconds — **100% free forever for teachers and schools**.
2. **Home-Bridge Conversion Loop (100% COPPA-Compliant)**:
   - Students earn a printable / email-ready **"Parent Progress Pass (6-Digit Family Link Code)"** showing their 90-point mastery growth and unlocked Sci-Fi Casters / Starlight Café achievements.
   - Parents link on their own iPhone/Android/Web browser → view clean weekly diagnostics → upgrade voluntarily to the **\$69.99/yr Family Annual Pass** via **Stripe Web (97% net margin)** or **StoreKit 2 / Play Billing 8+ (85% net margin)**.
   - **Zero upsell modals ever appear during school hours (Mon–Fri 8:00–15:00 local school IP/Classroom mode)** — earning fierce teacher advocacy!

### 5.2 Native App Technical Packaging & Pre-Launch Release Checklist (`native-app/`)

| Milestone | Concrete Engineering & Compliance Deliverables | Target Owner / Artifacts |
| :--- | :--- | :--- |
| **Step 1: Capacitor Native Packaging** | Build `dist/` → run `npx cap add ios && npx cap add android && npx cap sync` using `native-app/capacitor.config.json` (`com.apexnova.academy`, `webDir: "../dist"`, `allowMixedContent: false`, dark status bar `#0d131d`). | `native-app/capacitor.config.json`, `native-app/README.md`, `src/global/nativeAppBridge.ts` |
| **Step 2: Apple App Store Kids 4+/9+ Submission** | ① Embed `native-app/PrivacyInfo.xcprivacy` (`NSPrivacyTracking: false`, `CA92.1`);<br>② Wire StoreKit 2 native plugin behind `GlobalParentalGateModal.tsx` randomized adult math gate;<br>③ Verify Kid-Safe Sci-Fi Mode is locked ON by default (0 realistic firearms/gunshots);<br>④ Prepare 6.9" iPhone + 13" iPad localized screenshots (`en-US`, `ja-JP`, `ko-KR`, `zh-TW`) per `docs/GLOBAL_APP_UI_SPEC.md`;<br>⑤ Enroll in **Apple App Store Small Business Program (15%)**. | iOS Release Engineering + `docs/GLOBAL_APP_UI_SPEC.md` |
| **Step 3: Google Play Families Submission** | ① Pin **Google Play Billing Library 8.x+** (mandatory since Nov 1, 2026!);<br>② Complete Google Play **Target Audience & Content** (Ages 6–12 & 13–15) + **Data Safety Form** (Zero Data Shared with Third Parties, Zero Ad SDKs);<br>③ Confirm ESRB `E` / PEGI `3` questionnaire;<br>④ Enroll in **Google Play 15% Reduced Service Fee**. | Android Release Engineering |
| **Step 4: Chromebook PWA & District Readiness** | ① Add Web App Manifest (`manifest.webmanifest`) + Service Worker offline shell cache for low-bandwidth classrooms;<br>② Publish clear **COPPA (2026) / GDPR-K / FERPA Privacy Policy URL** + Parent Data Deletion portal;<br>③ Launch Wave 1 soft-launch in **Singapore + Taiwan + Japan** (2 weeks telemetry & retention validation: D1 ≥ 42%, D7 ≥ 18%, crash-free ≥ 99.6%), then open global Wave 1/2 rollout. | Web / Growth / Legal Ops |
