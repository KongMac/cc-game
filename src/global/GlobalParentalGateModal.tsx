import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  Globe,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GLOBAL_COMPLIANCE_PLEDGE,
  GLOBAL_CURRENCIES,
  GLOBAL_PLANS,
  GLOBAL_SANDBOX_NOTICE,
  activateGlobalSandboxPlan,
  createParentalGateChallenge,
  formatGlobalPrice,
  getDefaultCurrencyForLocale,
  getGlobalEntitlements,
  loadGlobalBillingState,
  resetGlobalBillingToFree,
  restoreGlobalSandboxPurchases,
  updateGlobalBillingPrefs,
  verifyParentalGateAnswer,
  type GlobalBillingState,
  type GlobalCurrency,
  type GlobalPlanId,
  type GlobalStoreChannel,
  type ParentalGateChallenge,
} from './globalBillingCatalog';
import { GLOBAL_SFX } from './globalSoundFX';
import {
  GLOBAL_LOCALES,
  saveGlobalPrefs,
  tGlobal,
  type GlobalLocale,
  type GlobalSubjectKey,
  type GlobalUserPrefs,
} from './i18nGlobal';
import {
  detectNativeAppRuntime,
  getNativeRuntimeBadgeLabel,
  requestStoreKitOrPlayPurchase,
  restoreNativePurchases,
  triggerNativeHaptic,
  type StorePurchaseChannel,
} from './nativeAppBridge';

export interface GlobalParentalGateModalProps {
  open: boolean;
  onClose: () => void;
  accountId: string;
  prefs: GlobalUserPrefs;
  onUpdatePrefs: (next: GlobalUserPrefs) => void;
  billingState?: GlobalBillingState;
  onBillingChange?: (next: GlobalBillingState) => void;
}

const SUBJECT_TRACKS: {
  id: GlobalSubjectKey;
  i18nKey: 'subjectCambridge' | 'subjectMath' | 'subjectEla' | 'subjectLanguages';
  subLabel: string;
}[] = [
  { id: 'cambridge_esl', i18nKey: 'subjectCambridge', subLabel: 'KET · PET · FCE · TOEFL Jr' },
  { id: 'common_core_math', i18nKey: 'subjectMath', subLabel: 'Common Core G1–G8 · AMC 8' },
  { id: 'us_ela', i18nKey: 'subjectEla', subLabel: 'Greek/Latin Roots · SSAT · SAT' },
  { id: 'mandarin_spanish', i18nKey: 'subjectLanguages', subLabel: 'Mandarin Pinyin · Spanish' },
];

const EYE_CARE_OPTIONS: readonly (20 | 30 | 45)[] = [20, 30, 45];

function mapStoreChannel(ch: StorePurchaseChannel, sandbox: boolean): GlobalStoreChannel {
  if (ch === 'storekit2_ios') {
    return sandbox ? 'apple_storekit_sandbox' : 'apple_storekit_live';
  }
  if (ch === 'play_billing_android') {
    return sandbox ? 'google_play_sandbox' : 'google_play_live';
  }
  return 'stripe_web_sandbox';
}

export function GlobalParentalGateModal(props: GlobalParentalGateModalProps) {
  if (!props.open) return null;
  return (
    <GlobalParentalGateSession
      key={`gate-${props.accountId}-${props.prefs.locale}`}
      {...props}
    />
  );
}

function GlobalParentalGateSession({
  onClose,
  accountId,
  prefs,
  onUpdatePrefs,
  billingState: controlledBilling,
  onBillingChange,
}: GlobalParentalGateModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [challenge, setChallenge] = useState<ParentalGateChallenge>(() =>
    createParentalGateChallenge()
  );
  const [answerInput, setAnswerInput] = useState('');
  const [gateError, setGateError] = useState('');

  const [localBilling, setLocalBilling] = useState<GlobalBillingState>(() =>
    controlledBilling || loadGlobalBillingState(accountId)
  );
  const [busyPlanId, setBusyPlanId] = useState<GlobalPlanId | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const billing = controlledBilling || localBilling;
  const locale = prefs.locale;
  const currency: GlobalCurrency = prefs.currency || billing.currency || 'USD';
  const runtime = useMemo(() => detectNativeAppRuntime(), []);
  const runtimeBadge = useMemo(() => getNativeRuntimeBadgeLabel(runtime), [runtime]);
  const entitlements = useMemo(() => getGlobalEntitlements(billing), [billing]);

  const showToast = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? '' : prev));
    }, 3400);
  }, []);

  const commitBilling = useCallback(
    (next: GlobalBillingState) => {
      setLocalBilling(next);
      onBillingChange?.(next);
    },
    [onBillingChange]
  );

  const commitPrefs = useCallback(
    (patch: Partial<GlobalUserPrefs>) => {
      const next: GlobalUserPrefs = { ...prefs, ...patch };
      saveGlobalPrefs(accountId, next);
      onUpdatePrefs(next);
    },
    [accountId, onUpdatePrefs, prefs]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyParentalGateAnswer(challenge, answerInput)) {
      GLOBAL_SFX.parentGateUnlock();
      triggerNativeHaptic('success');
      const verifiedState = updateGlobalBillingPrefs(accountId, {
        parentalConsentVerifiedAt: Date.now(),
      });
      commitBilling(verifiedState);
      setGateError('');
      setUnlocked(true);
    } else {
      GLOBAL_SFX.gentleRetry();
      triggerNativeHaptic('warning');
      setGateError(tGlobal(locale, 'parentGateWrongAnswer'));
      setAnswerInput('');
      setChallenge(createParentalGateChallenge());
    }
  };

  const handleSelectLocale = (nextLocale: GlobalLocale) => {
    triggerNativeHaptic('light');
    const suggestedCurrency = getDefaultCurrencyForLocale(nextLocale);
    commitPrefs({ locale: nextLocale, currency: suggestedCurrency });
    const nextBill = updateGlobalBillingPrefs(accountId, { currency: suggestedCurrency });
    commitBilling(nextBill);
  };

  const handleSelectCurrency = (nextCurrency: GlobalCurrency) => {
    triggerNativeHaptic('light');
    commitPrefs({ currency: nextCurrency });
    const nextBill = updateGlobalBillingPrefs(accountId, { currency: nextCurrency });
    commitBilling(nextBill);
  };

  const handleSelectSubject = (nextSubject: GlobalSubjectKey) => {
    triggerNativeHaptic('light');
    commitPrefs({ activeSubject: nextSubject });
    showToast(`Active curriculum track updated.`);
  };

  const handleToggleSciFiMode = (enabled: boolean) => {
    triggerNativeHaptic('medium');
    commitPrefs({ kidSafeSciFiMode: enabled });
    const nextBill = updateGlobalBillingPrefs(accountId, { kidSafeSciFiMode: enabled });
    commitBilling(nextBill);
    showToast(
      enabled
        ? 'Kid-Safe Sci-Fi Energy Mode enabled (Apple Kids 9+ & School Safe).'
        : 'Standard tactical visual mode selected.'
    );
  };

  const handleSelectPlan = async (planId: GlobalPlanId) => {
    if (busyPlanId) return;
    setBusyPlanId(planId);
    triggerNativeHaptic('medium');

    try {
      if (planId === 'free_starter') {
        const nextBill = resetGlobalBillingToFree(accountId);
        commitBilling(nextBill);
        showToast('Switched to $0 Forever-Free Core plan.');
        return;
      }

      const nativeRes = await requestStoreKitOrPlayPurchase(planId, currency);
      if (!nativeRes.ok) {
        GLOBAL_SFX.gentleRetry();
        showToast(nativeRes.message || 'Purchase cancelled — no charge was made.');
        return;
      }

      const storeChannel = mapStoreChannel(nativeRes.channel, nativeRes.sandbox);
      const { state: nextBill, order } = activateGlobalSandboxPlan(accountId, planId, {
        currency,
        storeChannel,
        note: nativeRes.message,
      });
      commitBilling(nextBill);
      GLOBAL_SFX.mathSolvedFanfare();
      triggerNativeHaptic('success');
      showToast(
        `${order.planName} (${order.displayPrice}) activated in Sandbox Mode · Ref ${order.orderId}`
      );
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleRestorePurchases = async () => {
    if (restoring) return;
    setRestoring(true);
    triggerNativeHaptic('light');
    try {
      await restoreNativePurchases();
      const restored = restoreGlobalSandboxPurchases(accountId);
      commitBilling(restored.state);
      showToast(restored.message);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      id="global-parental-gate-modal"
      className="wpicker-backdrop global-gate-backdrop"
      onClick={onClose}
    >
      <div
        className="wpicker-modal parent-surface global-gate-card"
        style={{
          width: unlocked ? 'min(920px, 100%)' : 'min(480px, 100%)',
          maxHeight: 'min(92dvh, 840px)',
          background: '#0f1724',
          borderColor: unlocked ? 'rgba(45, 212, 138, 0.45)' : 'rgba(56, 189, 248, 0.5)',
          transition: 'width 0.18s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span className="tag tag-emerald">
                <ShieldCheck size={12} /> {tGlobal(locale, 'parentGateCoppaBadge')}
              </span>
              <span className="tag tag-cyan" style={{ fontSize: 11 }}>
                {runtimeBadge}
              </span>
            </div>
            <h2 style={{ fontSize: 18.5, color: '#f8fafc', marginTop: 6 }}>
              {tGlobal(locale, 'parentGateTitle')}
            </h2>
          </div>

          <button
            id="btn-close-global-parent-gate"
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 44, minHeight: 44 }}
            onClick={onClose}
            aria-label={tGlobal(locale, 'parentGateCloseCta')}
          >
            <X size={16} />
          </button>
        </div>

        {/* ==================== LOCKED VIEW: COPPA / APPLE KIDS ADULT GATE ==================== */}
        {!unlocked ? (
          <form
            onSubmit={handleUnlockSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 4 }}
          >
            <div
              className="panel-inset"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 10,
                padding: '18px 16px',
                borderColor: 'rgba(56, 189, 248, 0.35)',
                background: 'rgba(19, 27, 41, 0.94)',
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  background: 'rgba(56, 189, 248, 0.14)',
                  border: '1px solid rgba(56, 189, 248, 0.42)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Lock size={22} color="#38bdf8" />
              </div>

              <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>
                {tGlobal(locale, 'parentGateSubtitle')}
              </div>

              <div
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'rgba(13, 19, 29, 0.92)',
                  border: '1px solid rgba(229, 169, 60, 0.42)',
                }}
              >
                <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 4 }}>
                  {challenge.localizedPrompt[locale]}
                </div>
                <div
                  id="global-parent-gate-question"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 24,
                    fontWeight: 800,
                    color: '#fde047',
                    letterSpacing: '0.04em',
                  }}
                >
                  {challenge.question}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                <input
                  id="global-parent-gate-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="tactical-input"
                  style={{
                    textAlign: 'center',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 18,
                    fontWeight: 800,
                    minHeight: 46,
                  }}
                  placeholder={tGlobal(locale, 'parentGateInputPlaceholder')}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setGateError('');
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minWidth: 46, minHeight: 46, padding: '0 12px' }}
                  onClick={() => {
                    triggerNativeHaptic('light');
                    setChallenge(createParentalGateChallenge());
                    setAnswerInput('');
                    setGateError('');
                  }}
                  aria-label="New verification question"
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              {gateError && (
                <div style={{ fontSize: 12.5, color: '#fde68a', fontWeight: 700 }}>{gateError}</div>
              )}

              <button
                id="btn-global-parent-gate-unlock"
                type="submit"
                className="btn btn-emerald"
                style={{ width: '100%', minHeight: 46, fontSize: 14.5 }}
                disabled={!answerInput.trim()}
              >
                <ShieldCheck size={16} /> {tGlobal(locale, 'parentGateUnlockCta')}
              </button>
            </div>

            <div
              style={{
                fontSize: 11.5,
                color: '#94a3b8',
                textAlign: 'center',
                lineHeight: 1.5,
              }}
            >
              Parents Only · COPPA &amp; GDPR-K Zero-Tracking Certified · 0 Third-Party Ad SDKs
            </div>
          </form>
        ) : (
          /* ==================== UNLOCKED VIEW: CALM PARENT SETTINGS & BILLING ==================== */
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              paddingRight: 2,
            }}
          >
            {statusBanner && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '9px 13px',
                  borderRadius: 9,
                  background: 'rgba(6, 78, 59, 0.85)',
                  border: '1px solid rgba(45, 212, 138, 0.6)',
                  color: '#a7f3d0',
                  fontSize: 12.8,
                  fontWeight: 700,
                }}
              >
                <Check size={15} /> {statusBanner}
              </div>
            )}

            {/* Section 1: Locale & Currency */}
            <div className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 800, color: '#f8fafc' }}>
                <Globe size={16} color="#38bdf8" />
                <span>
                  {tGlobal(locale, 'parentGateLocaleLabel')} &amp; {tGlobal(locale, 'parentGateCurrencyLabel')}
                </span>
              </div>

              <div>
                <div style={{ fontSize: 11.8, color: 'var(--text-muted)', marginBottom: 6 }}>
                  {tGlobal(locale, 'parentGateLocaleLabel')}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 7 }}>
                  {GLOBAL_LOCALES.map((loc) => {
                    const active = loc.locale === locale;
                    return (
                      <button
                        key={loc.locale}
                        id={`btn-global-locale-${loc.locale}`}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ minHeight: 44, justifyContent: 'flex-start', padding: '8px 11px' }}
                        onClick={() => handleSelectLocale(loc.locale)}
                      >
                        <span>{loc.flag}</span>
                        <span>{loc.nativeName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11.8, color: 'var(--text-muted)', marginBottom: 6 }}>
                  {tGlobal(locale, 'parentGateCurrencyLabel')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {GLOBAL_CURRENCIES.map((cur) => {
                    const active = cur.code === currency;
                    return (
                      <button
                        key={cur.code}
                        id={`btn-global-currency-${cur.code}`}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-emerald' : 'btn-secondary'}`}
                        style={{ minHeight: 42, minWidth: 44, fontFamily: 'var(--font-mono)', fontSize: 12 }}
                        onClick={() => handleSelectCurrency(cur.code)}
                      >
                        {cur.nativeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section 2: Subject Track + Kid-Safe Sci-Fi Mode + Eye Care */}
            <div className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', marginBottom: 7 }}>
                  {tGlobal(locale, 'parentGateSubjectLabel')}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                  {SUBJECT_TRACKS.map((tr) => {
                    const active = prefs.activeSubject === tr.id;
                    return (
                      <button
                        key={tr.id}
                        id={`btn-global-subject-${tr.id}`}
                        type="button"
                        onClick={() => handleSelectSubject(tr.id)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          minHeight: 54,
                          borderRadius: 9,
                          background: active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(13, 19, 29, 0.84)',
                          border: active
                            ? '1.5px solid #38bdf8'
                            : '1px solid var(--border-hairline)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                          cursor: 'pointer',
                        }}
                      >
                        <strong style={{ fontSize: 13, color: active ? '#7dd3fc' : '#f1f5f9' }}>
                          {tGlobal(locale, tr.i18nKey)}
                        </strong>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {tr.subLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kid-Safe Sci-Fi Mode Toggle */}
              <label
                htmlFor="toggle-global-scifi-mode"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 11,
                  padding: '11px 13px',
                  borderRadius: 10,
                  background: prefs.kidSafeSciFiMode
                    ? 'rgba(45, 212, 138, 0.1)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${
                    prefs.kidSafeSciFiMode ? 'rgba(45, 212, 138, 0.45)' : 'var(--border-hairline)'
                  }`,
                  cursor: 'pointer',
                }}
              >
                <input
                  id="toggle-global-scifi-mode"
                  type="checkbox"
                  checked={prefs.kidSafeSciFiMode}
                  onChange={(e) => handleToggleSciFiMode(e.target.checked)}
                  style={{ width: 18, height: 18, marginTop: 2, accentColor: '#2dd48a', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13.5, color: '#f8fafc' }}>
                      {tGlobal(locale, 'parentGateSciFiModeLabel')}
                    </strong>
                    <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                      Apple Kids 9+ &amp; School Safe
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {tGlobal(locale, 'parentGateSciFiModeDesc')}
                  </span>
                </div>
              </label>

              {/* Eye-Care Break Cadence */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 12.5, color: '#cbd5e1', fontWeight: 600 }}>
                  {tGlobal(locale, 'parentGateEyeCareLabel')}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {EYE_CARE_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      className={`btn btn-sm ${prefs.eyeCareMinutes === mins ? 'btn-emerald' : 'btn-secondary'}`}
                      style={{ minHeight: 42, minWidth: 56, fontFamily: 'var(--font-mono)' }}
                      onClick={() => {
                        triggerNativeHaptic('light');
                        commitPrefs({ eyeCareMinutes: mins });
                      }}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 3: Transparent 3-Tier App Store / Google Play Subscription Cards */}
            <div className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <CreditCard size={16} color="#e5a93c" />
                  <strong style={{ fontSize: 15, color: '#f8fafc' }}>
                    {tGlobal(locale, 'parentGatePlansTitle')}
                  </strong>
                </div>
                <button
                  id="btn-global-restore-purchases"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 42 }}
                  disabled={restoring}
                  onClick={handleRestorePurchases}
                >
                  <RefreshCw size={13} /> {restoring ? 'Restoring...' : 'Restore Purchases'}
                </button>
              </div>

              <div
                style={{
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: 'rgba(229, 169, 60, 0.1)',
                  border: '1px dashed rgba(229, 169, 60, 0.4)',
                  fontSize: 12,
                  color: '#fde68a',
                  lineHeight: 1.45,
                }}
              >
                {tGlobal(locale, 'parentGateSandboxNotice').replace(/Billing 7\b/g, 'Billing 8+')} (
                {GLOBAL_SANDBOX_NOTICE.replace(/Billing 7\b/g, 'Billing 8+')})
              </div>

              <div
                className="global-plan-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(235px, 1fr))',
                  gap: 10,
                }}
              >
                {GLOBAL_PLANS.map((plan) => {
                  const isActive = entitlements.effectivePlanId === plan.id;
                  const priceLabel = formatGlobalPrice(plan.usdCents, currency);
                  const periodSuffix =
                    plan.billingPeriod === 'monthly'
                      ? '/mo'
                      : plan.billingPeriod === 'annual'
                        ? '/yr'
                        : '';

                  return (
                    <div
                      key={plan.id}
                      id={`global-plan-card-${plan.id}`}
                      className="global-plan-card"
                      style={{
                        padding: '13px 14px',
                        borderRadius: 11,
                        background: plan.isBestValue
                          ? 'linear-gradient(155deg, rgba(229, 169, 60, 0.14), rgba(16, 24, 38, 0.96) 70%)'
                          : 'rgba(13, 19, 29, 0.88)',
                        border: isActive
                          ? `1.5px solid ${plan.accentHex}`
                          : plan.isBestValue
                            ? '1.5px solid rgba(229, 169, 60, 0.55)'
                            : '1px solid var(--border-hairline)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            className="tag"
                            style={{
                              background: `${plan.accentHex}22`,
                              color: plan.accentHex,
                              fontWeight: 800,
                            }}
                          >
                            {plan.id === 'free_starter'
                              ? tGlobal(locale, 'parentGateFreeBadge')
                              : plan.isBestValue
                                ? tGlobal(locale, 'parentGateBestValueBadge')
                                : plan.badge || 'Parent Plan'}
                          </span>
                          {isActive && (
                            <span className="tag tag-emerald">
                              <CheckCircle2 size={11} /> {tGlobal(locale, 'parentGateActivePlanBadge')}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: 15.5, fontWeight: 800, color: '#f8fafc' }}>
                          {plan.localizedNames[locale] || plan.name}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 22,
                              fontWeight: 900,
                              color: plan.accentHex,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {priceLabel}
                          </span>
                          {periodSuffix && (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {periodSuffix}
                            </span>
                          )}
                          <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 4 }}>
                            · Up to {plan.maxLearnerProfiles} {plan.maxLearnerProfiles > 1 ? 'kids' : 'kid'}
                          </span>
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {plan.tagline}
                        </div>

                        <ul
                          style={{
                            margin: '4px 0 0',
                            paddingLeft: 16,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            fontSize: 11.8,
                            color: '#cbd5e1',
                            lineHeight: 1.4,
                          }}
                        >
                          {plan.highlights.map((hl) => (
                            <li key={hl}>{hl}</li>
                          ))}
                        </ul>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 10.8, color: 'var(--text-muted)' }}>
                          {plan.complianceNote}
                        </div>
                        <button
                          id={`btn-global-plan-${plan.id}`}
                          type="button"
                          disabled={isActive || busyPlanId !== null}
                          className={`btn btn-sm ${
                            isActive
                              ? 'btn-secondary'
                              : plan.isBestValue
                                ? 'btn-primary'
                                : 'btn-emerald'
                          }`}
                          style={{ width: '100%', minHeight: 42 }}
                          onClick={() => void handleSelectPlan(plan.id)}
                        >
                          {isActive ? (
                            <>
                              <CheckCircle2 size={14} /> {tGlobal(locale, 'parentGateActivePlanBadge')}
                            </>
                          ) : busyPlanId === plan.id ? (
                            'Verifying Sandbox...'
                          ) : plan.id === 'free_starter' ? (
                            'Keep $0 Free Core'
                          ) : (
                            <>
                              <Sparkles size={14} /> {tGlobal(locale, 'parentGateSubscribeCta')} (Sandbox)
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Transparent Recent Sandbox Orders */}
              {billing.orders.length > 0 && (
                <div style={{ paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>
                    Recent Sandbox Receipts ({billing.orders.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {billing.orders.slice(0, 3).map((ord) => (
                      <div
                        key={ord.orderId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                          fontSize: 11.5,
                          color: '#cbd5e1',
                          padding: '5px 8px',
                          borderRadius: 6,
                          background: 'rgba(13, 19, 29, 0.72)',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        <span>
                          {ord.orderId} · {ord.planName}
                        </span>
                        <span style={{ color: '#2dd48a' }}>
                          {ord.displayPrice} · {ord.storeChannel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: COPPA & GDPR-K Privacy Certificate Panel */}
            <div
              id="global-privacy-certificate"
              className="panel-inset global-privacy-cert"
              style={{
                borderColor: 'rgba(45, 212, 138, 0.42)',
                background: 'linear-gradient(145deg, rgba(6, 78, 59, 0.24), rgba(15, 23, 36, 0.94))',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 800, color: '#6ee7b7' }}>
                <ShieldCheck size={17} color="#2dd48a" />
                <span>{tGlobal(locale, 'parentGatePrivacyTitle')}</span>
              </div>

              <div style={{ fontSize: 12.6, fontWeight: 700, color: '#f8fafc' }}>
                0 Third-Party Ad SDKs · 0 Behavioral Tracking · Local/Encrypted Parent Control
              </div>

              <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.5 }}>
                {tGlobal(locale, 'parentGatePrivacyPledge')}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {GLOBAL_COMPLIANCE_PLEDGE.badges.map((badge) => (
                  <span key={badge} className="tag tag-emerald" style={{ fontSize: 11 }}>
                    <Check size={11} /> {badge}
                  </span>
                ))}
              </div>

              <ul
                style={{
                  margin: '2px 0 0',
                  paddingLeft: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                  fontSize: 11.5,
                  color: '#94a3b8',
                  lineHeight: 1.45,
                }}
              >
                {GLOBAL_COMPLIANCE_PLEDGE.guarantees.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
