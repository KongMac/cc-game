# Apex Nova Academy — Native iOS, Android & Chromebook Packaging Guide

Production Capacitor packaging scaffold for the **Overseas Edition (`Apex Nova Academy` & `Starlight Café Global`)**, engineered for **Apple App Store Kids Category (9+)**, **Google Play Families Policy**, **COPPA / GDPR-K**, and **locked 60fps mobile WebGL**.

---

## 1. Quick Start: Build & Sync Native iOS / Android Projects

Run from the repository root (`cc-game/`):

```bash
# 1. Build optimized Vite production bundle into dist/
npm install
npm run build

# 2. Install Capacitor core, CLI, platforms, and lightweight native plugins
npm install @capacitor/core @capacitor/haptics @capacitor/status-bar @capacitor/splash-screen @capacitor/local-notifications
npm install -D @capacitor/cli @capacitor/ios @capacitor/android

# 3. Copy Capacitor config (or run directly inside native-app/ pointing webDir to ../dist)
cd native-app
npx cap add ios
npx cap add android
npx cap sync
```

> **Note:** `native-app/capacitor.config.json` points `"webDir": "../dist"` and sets `"backgroundColor": "#0d131d"` on both iOS (`WKWebView`) and Android (`WebView`) to guarantee **zero white launch flash** and zero blocking external CDN font fetches.

### Opening in Xcode & Android Studio

```bash
# From native-app/
npx cap open ios      # Opens Xcode workspace for iOS / iPadOS signing & TestFlight
npx cap open android  # Opens Android Studio for AAB signing & Play Console upload
```

---

## 2. Apple App Store (iOS / iPadOS Kids Category 9+ & COPPA)

### 2.1 Mandatory Privacy Manifest (`PrivacyInfo.xcprivacy`)
1. Copy `native-app/PrivacyInfo.xcprivacy` into `native-app/ios/App/App/PrivacyInfo.xcprivacy` and add it to the **App** target in Xcode (*Build Phases → Copy Bundle Resources*).
2. Pre-declared values:
   - `NSPrivacyTracking = false` (0 cross-app tracking, 0 IDFA requests, 0 ATT prompt needed)
   - `NSPrivacyTrackingDomains = []`
   - `NSPrivacyCollectedDataTypes = []` (all study mastery & parent settings stored locally on-device)
   - `NSPrivacyAccessedAPITypes`: `NSPrivacyAccessedAPICategoryUserDefaults` with reason `CA92.1`

### 2.2 Apple StoreKit 2 Subscriptions & Restore Purchases
1. Enable **In-App Purchase** capability in Xcode (*Signing & Capabilities*).
2. Register auto-renewable subscription SKUs in App Store Connect matching `STORE_PRODUCT_IDS` in `src/global/nativeAppBridge.ts`:
   - `com.apexnova.academy.scholar.monthly` (`$9.99 / month` equivalent across localized store currencies)
   - `com.apexnova.academy.family.annual` (`$69.99 / year` Family Pass, up to 3 learners)
3. Connect a StoreKit 2 Capacitor plugin exposing `purchaseProduct({ productId, currency })` and `restorePurchases()` under `Capacitor.Plugins.StoreKit2` (or `InAppPurchase`).
4. **Apple Kids Category Gatekeeping Rules (Already Enforced in Code)**:
   - Every IAP button, subscription comparison card, and external link lives strictly behind `GlobalParentalGateModal.tsx` (`createParentalGateChallenge()` randomized adult math challenge).
   - **Restore Purchases** (`restoreNativePurchases()`) is exposed inside the unlocked Parent Gate per Guideline 3.1.1.
   - **Kid-Safe Sci-Fi Mode** is ON by default (zero realistic firearms, zero blood, zero military gore; soft-toned `GLOBAL_SFX` synth/splash audio).
   - **Zero Third-Party Ad / Analytics SDKs** (no AdMob, no Meta SDK, no Firebase Analytics).

### 2.3 Dynamic Island, Home Indicator & iPad Verification
- `ios.contentInset = "automatic"` + `applyNativeRuntimeAttributes()` syncs `--native-safe-top` / `--native-safe-bottom` cleanly on iPhone 15/16/17 Dynamic Island and iPad Pro.
- Verify both portrait (`iPhone 6.9"`) and landscape (`iPad 13"`) layouts before uploading to TestFlight.

---

## 3. Google Play Families Policy & Billing 8+ (Android)

1. **Google Play Console → App Content → Target Audience & Content**:
   - Declare **Ages 6–12 / 9–12** (Families Policy compliant).
   - Confirm **Contains Ads = No** and **Data Safety = No data shared with third parties**.
2. **Google Play Billing Library 8+ (Required for all 2026/2027 Android releases)**:
   - Create matching subscription base plans in Play Console:
     - `scholar_monthly_sub`
     - `family_annual_sub`
   - Bind a Play Billing 8+ Capacitor plugin under `Capacitor.Plugins.GooglePlayBilling` (or `InAppPurchase`) — `requestStoreKitOrPlayPurchase()` automatically routes Android native traffic to it.
3. **Edge-to-Edge & Release Build**:
   - `android.allowMixedContent = false` and `android.webContentsDebuggingEnabled = false` are pre-configured for production security.
   - Build a signed 64-bit App Bundle:
     ```bash
     cd native-app/android
     ./gradlew bundleRelease
     ```

---

## 4. Chromebook PWA & School District Deployment

Chromebooks run `detectNativeAppRuntime() === 'chromebook_pwa'` automatically:
- **Zero blocked requests**: `index.html` has 0 Google Fonts / external CDN dependencies — works cleanly behind strict US/UK/EU/JP school firewalls.
- **Zero-install distribution**: Schools can pin the HTTPS URL (`dist/` deployed on GitHub Pages / Cloudflare Pages / Vercel) via Google Admin Console as a Managed Web App / PWA.
- **Keyboard + Touch + Trackpad ready**: Full keyboard shortcuts + multi-language `speakNativeOrWeb()` fallback across `en-US`, `ja-JP`, `ko-KR`, `es-ES`, `zh-CN`, and `zh-TW`.
- **Web Subscription Checkout**: Parents on Web/Chromebook unlock the same Parental Gate and use the transparent sandbox/Stripe flow without exposing billing UI to students.

---

## 5. Mobile 60fps & Battery Discipline Checklist

Before every store release, verify:
- [ ] `npm run build` outputs split chunks (`three-vendor`, `react-vendor`, `curriculum-data`, `game-catalog`, lazy modals/tabs) with 0 warnings.
- [ ] All WebGL canvases enforce `devicePixelRatio <= 1.5` on touch devices, disable MSAA on low-end GPUs, and cancel `requestAnimationFrame` on `visibilitychange`.
- [ ] `GLOBAL_SFX` suspends `AudioContext` on backgrounding and disconnects nodes `onended`.
- [ ] Zero console errors or WebGL context loss across 10 consecutive arena switches.
