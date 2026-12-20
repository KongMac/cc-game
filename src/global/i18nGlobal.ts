/**
 * Overseas Native iOS / Android App Internationalization & Positive Youth Psychology Pack
 * (`Apex Nova Academy` & `Starlight Atelier Global`)
 *
 * Locales supported:
 * - en-US (US / UK / CA / AU / International)
 * - ja-JP (Japan — EIKEN & Global ESL)
 * - ko-KR (Korea — CSAT & Global ESL)
 * - zh-TW (Hong Kong / Taiwan / Overseas Chinese)
 *
 * Strict Global Safety & Compliance:
 * - 100% COPPA, GDPR-K, Apple App Store Kids Category (4+/9+), and Google Play Families safe.
 * - Zero shaming error copy; calm dignity-protecting calibration across every locale.
 * - Zero third-party trademarks, celebrity names, or toxic/vulgar slang.
 */

export type GlobalLocale = 'en-US' | 'ja-JP' | 'ko-KR' | 'zh-TW';

export type GlobalUniverseTrack = 'nova_scifi' | 'starlight_cafe';

export type GlobalSubjectKey =
  | 'cambridge_esl'
  | 'common_core_math'
  | 'us_ela'
  | 'mandarin_spanish';

export type GlobalCurrencyCode = 'USD' | 'JPY' | 'KRW' | 'GBP' | 'EUR' | 'SGD' | 'TWD';

export interface GlobalLocaleMeta {
  locale: GlobalLocale;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  flag: string;
  defaultCurrency: GlobalCurrencyCode;
  defaultMarketLabel: string;
  examFocusLabel: string;
  speechLang: string;
  dir: 'ltr';
}

export interface GlobalUserPrefs {
  locale: GlobalLocale;
  currency: GlobalCurrencyCode;
  activeSubject: GlobalSubjectKey;
  activeTrack: GlobalUniverseTrack;
  kidSafeSciFiMode: boolean;
  gradeLevel: number;
  eyeCareMinutes: 20 | 30 | 45;
}

export interface GlobalYouthPhrase {
  id: string;
  phrase: string;
  englishGloss: string;
  encouragementLine: string;
  vibeTag: string;
}

export interface GlobalI18nDict {
  // Brand & Top Navigation
  appTitle: string;
  appSubtitle: string;
  navHome: string;
  navNovaAcademy: string;
  navStarlightCafe: string;
  navExamMission: string;
  navParentGate: string;
  navSwitchDomestic: string;
  runtimeAppReadyBadge: string;
  runtimeWebBadge: string;

  // Dual-Track Overseas Experience
  trackNovaTitle: string;
  trackNovaSubtitle: string;
  trackNovaBadge: string;
  trackStarlightTitle: string;
  trackStarlightSubtitle: string;
  trackStarlightBadge: string;
  casterGalleryTitle: string;
  arenaGalleryTitle: string;
  cafeOrderCta: string;
  launchMissionCta: string;

  // Parent-facing explicit subjects (kept transparent inside GlobalParentalGateModal!)
  subjectCambridge: string;
  subjectMath: string;
  subjectEla: string;
  subjectLanguages: string;
  // Child-facing stealth-game quest labels (ZERO exam/school wording!)
  questStarComms: string;
  questQuantumLogic: string;
  questGalacticLore: string;
  questWorldVoyages: string;
  rankLevelLabel: string;
  examMasteryTitle: string;
  examPassThresholdLabel: string;
  examPhaseLocked: string;
  examPhaseCleared: string;
  examScoreLabel: string;
  examStreakLabel: string;
  nextQuestionCta: string;
  finishRoundCta: string;
  retryRoundCta: string;
  listenAudioCta: string;
  slowAudioCta: string;

  // Dignity-Protecting Calm Calibration & Positive Feedback
  calibrationTitle: string;
  calibrationSubtitle: string;
  calibrationConfirm: string;
  hitAwesome: string;
  hitComboLabel: string;

  // COPPA / GDPR-K / Apple Kids Parental Gate & Billing
  parentGateTitle: string;
  parentGateSubtitle: string;
  parentGateCoppaBadge: string;
  parentGateInputPlaceholder: string;
  parentGateUnlockCta: string;
  parentGateWrongAnswer: string;
  parentGatePrivacyTitle: string;
  parentGatePrivacyPledge: string;
  parentGateLocaleLabel: string;
  parentGateCurrencyLabel: string;
  parentGateSubjectLabel: string;
  parentGateSciFiModeLabel: string;
  parentGateSciFiModeDesc: string;
  parentGateEyeCareLabel: string;
  parentGatePlansTitle: string;
  parentGateSandboxNotice: string;
  parentGateFreeBadge: string;
  parentGateBestValueBadge: string;
  parentGateSubscribeCta: string;
  parentGateActivePlanBadge: string;
  parentGateCloseCta: string;

  // 20-20-20 Eye Care & Parent Growth-Mindset Praise
  eyeCareTitle: string;
  eyeCareDesc: string;
  eyeCareClaimCta: string;
  eyeCareSkipCta: string;
  parentPraiseLabel: string;
  parentPraiseDefault: string;
}

export type GlobalI18nKey = keyof GlobalI18nDict;

export const GLOBAL_LOCALES: readonly GlobalLocaleMeta[] = [
  {
    locale: 'en-US',
    shortLabel: 'EN',
    nativeName: 'English',
    englishName: 'English (US / UK / Intl)',
    flag: '🌎',
    defaultCurrency: 'USD',
    defaultMarketLabel: 'US / UK / International',
    examFocusLabel: 'Common Core Math · ELA · Cambridge KET/PET',
    speechLang: 'en-US',
    dir: 'ltr',
  },
  {
    locale: 'ja-JP',
    shortLabel: '日本語',
    nativeName: '日本語',
    englishName: 'Japanese (Japan)',
    flag: '🇯🇵',
    defaultCurrency: 'JPY',
    defaultMarketLabel: '日本 (Japan)',
    examFocusLabel: '英検 (EIKEN) · Cambridge KET/PET · 英語4技能',
    speechLang: 'ja-JP',
    dir: 'ltr',
  },
  {
    locale: 'ko-KR',
    shortLabel: '한국어',
    nativeName: '한국어',
    englishName: 'Korean (Korea)',
    flag: '🇰🇷',
    defaultCurrency: 'KRW',
    defaultMarketLabel: '대한민국 (Korea)',
    examFocusLabel: '수능/내신 영어 · TOEFL Junior · Cambridge',
    speechLang: 'ko-KR',
    dir: 'ltr',
  },
  {
    locale: 'zh-TW',
    shortLabel: '繁中',
    nativeName: '繁體中文',
    englishName: 'Traditional Chinese (HK / TW)',
    flag: '🌏',
    defaultCurrency: 'TWD',
    defaultMarketLabel: '港澳台及海外華語區',
    examFocusLabel: '全民英檢 · Cambridge KET/PET · TOEFL Junior',
    speechLang: 'zh-TW',
    dir: 'ltr',
  },
];

const VALID_LOCALES: readonly GlobalLocale[] = ['en-US', 'ja-JP', 'ko-KR', 'zh-TW'];
const VALID_CURRENCIES: readonly GlobalCurrencyCode[] = [
  'USD',
  'JPY',
  'KRW',
  'GBP',
  'EUR',
  'SGD',
  'TWD',
];
const VALID_SUBJECTS: readonly GlobalSubjectKey[] = [
  'cambridge_esl',
  'common_core_math',
  'us_ela',
  'mandarin_spanish',
];
const VALID_TRACKS: readonly GlobalUniverseTrack[] = ['nova_scifi', 'starlight_cafe'];

export function getGlobalLocaleMeta(locale: GlobalLocale): GlobalLocaleMeta {
  return GLOBAL_LOCALES.find((item) => item.locale === locale) ?? GLOBAL_LOCALES[0];
}

export const GLOBAL_I18N: Record<GlobalLocale, GlobalI18nDict> = {
  'en-US': {
    appTitle: 'Apex Nova Academy',
    appSubtitle: '3D Starlight Adventure · Global App Edition',
    navHome: 'Academy Hub',
    navNovaAcademy: 'Nova Sci-Fi',
    navStarlightCafe: 'Starlight Café',
    navExamMission: 'Star Quests',
    navParentGate: 'Parent Gate',
    navSwitchDomestic: 'China Edition',
    runtimeAppReadyBadge: 'iOS / Android App Ready',
    runtimeWebBadge: 'Chromebook & Web Ready',

    trackNovaTitle: 'Nova Sci-Fi Academy',
    trackNovaSubtitle: '16 Kid-Safe Prism Energy Casters · 5 Orbital Arenas · Holo-Bot Arena',
    trackNovaBadge: 'Apple Kids 9+ Safe',
    trackStarlightTitle: 'Starlight Cozy Café',
    trackStarlightSubtitle: 'Global Boba & Bakery Orders · Dream Couture · Cute Companion Pets',
    trackStarlightBadge: 'Cozy World Tour',
    casterGalleryTitle: 'Kid-Safe Prism Energy Casters',
    arenaGalleryTitle: 'Orbital Adventure Arenas',
    cafeOrderCta: 'Take Café Order',
    launchMissionCta: 'Launch 4-Choice Quest',

    subjectCambridge: 'Cambridge KET/PET & TOEFL Jr.',
    subjectMath: 'US Common Core Math & AMC 8',
    subjectEla: 'US ELA, Roots & SSAT Vocab',
    subjectLanguages: 'Mandarin & Spanish Foundations',
    questStarComms: 'Star Comms Quest',
    questQuantumLogic: 'Quantum Logic Arena',
    questGalacticLore: 'Galactic Lore',
    questWorldVoyages: 'World Voyages',
    rankLevelLabel: 'Rank',
    examMasteryTitle: 'Star Rank ≥90% Track',
    examPassThresholdLabel: 'Rank ≥90% Unlocks Next Sector',
    examPhaseLocked: 'Reach Rank 90% in the current sector to unlock',
    examPhaseCleared: 'Sector Cleared · Rank S (90%+)',
    examScoreLabel: 'Sector Rank',
    examStreakLabel: 'Energy Streak',
    nextQuestionCta: 'Next Stage',
    finishRoundCta: 'Complete & Claim Stars',
    retryRoundCta: 'Rematch for Rank S',
    listenAudioCta: 'Listen',
    slowAudioCta: 'Slow 0.75×',

    calibrationTitle: 'Trajectory Calibration',
    calibrationSubtitle: 'Take a calm breath, check the clue, and lock onto the next target!',
    calibrationConfirm: 'Calibrated · Next Target',
    hitAwesome: 'Direct Hit! Energy Charged!',
    hitComboLabel: 'Streak',

    parentGateTitle: 'Parent Control & Family Pass',
    parentGateSubtitle: 'Solve the quick adult check to access settings, privacy & plans.',
    parentGateCoppaBadge: 'Parents Only · COPPA & GDPR-K Zero-Tracking Certified',
    parentGateInputPlaceholder: 'Enter answer',
    parentGateUnlockCta: 'Verify & Unlock',
    parentGateWrongAnswer: 'Not quite — try a fresh adult check below.',
    parentGatePrivacyTitle: 'Zero-Tracking Kid Privacy Certificate',
    parentGatePrivacyPledge:
      '0 Third-Party Ad SDKs · 0 Behavioral Tracking · 100% Learning-Earned Progression · Zero Child-Facing Paywalls.',
    parentGateLocaleLabel: 'App Language',
    parentGateCurrencyLabel: 'Display Currency',
    parentGateSubjectLabel: 'Active Curriculum Track',
    parentGateSciFiModeLabel: 'Kid-Safe Sci-Fi Energy Mode',
    parentGateSciFiModeDesc:
      'Replaces all realistic weaponry with bright prism energy casters and friendly Holo-Bots (App Store Kids 9+ compliant).',
    parentGateEyeCareLabel: '20-20-20 Eye-Rest Reminder',
    parentGatePlansTitle: 'Optional Family Pass (Core Learning Free Forever)',
    parentGateSandboxNotice:
      'Sandbox Preview Mode — no real charge is processed before StoreKit 2 / Play Billing 8+ release.',
    parentGateFreeBadge: 'Free Forever',
    parentGateBestValueBadge: 'Best Value · Up to 3 Kids',
    parentGateSubscribeCta: 'Preview Parent Pass',
    parentGateActivePlanBadge: 'Active Plan',
    parentGateCloseCta: 'Close Parent Gate',

    eyeCareTitle: '20-20-20 Optical Cool-Down',
    eyeCareDesc:
      'Awesome 20-minute adventure! Look 20 feet away for 20 seconds to refresh your eyes and claim +300 Star Coins.',
    eyeCareClaimCta: 'Eyes Refreshed · Claim +300',
    eyeCareSkipCta: 'Skip This Time',
    parentPraiseLabel: 'Today’s Growth-Mindset Praise Tip',
    parentPraiseDefault:
      'Try saying: "I noticed how calmly you checked the clue and calibrated after a tricky stage—that persistence really pays off!"',
  },

  'ja-JP': {
    appTitle: 'エイペックス・ノヴァ学院',
    appSubtitle: '3D 星域アドベンチャー · グローバルアプリ版',
    navHome: '学院ホーム',
    navNovaAcademy: 'ノヴァSF',
    navStarlightCafe: 'スターライトカフェ',
    navExamMission: 'スタークエスト',
    navParentGate: '保護者ゲート',
    navSwitchDomestic: '中国本土版へ',
    runtimeAppReadyBadge: 'iOS / Android アプリ対応',
    runtimeWebBadge: 'Chromebook / Web 対応',

    trackNovaTitle: 'ノヴァ・サイファイ学院',
    trackNovaSubtitle: '16種のプリズム光線ギア · 5つの軌道アリーナ · ホロロボット対戦',
    trackNovaBadge: 'Apple Kids 9+ 安心設計',
    trackStarlightTitle: 'スターライト・カフェ学院',
    trackStarlightSubtitle: '世界カフェの注文クエスト · ドリームコーデ · 癒やしペット',
    trackStarlightBadge: 'おしゃれ世界旅',
    casterGalleryTitle: 'キッズ安心・プリズムエネルギーギア',
    arenaGalleryTitle: '軌道アドベンチャーアリーナ',
    cafeOrderCta: 'カフェ注文に挑戦',
    launchMissionCta: '4択クエスト開始',

    subjectCambridge: '英検 / Cambridge KET・PET / TOEFL Jr.',
    subjectMath: 'US Common Core 算数・数学 / AMC 8',
    subjectEla: '英語読解・語源 (US ELA / SSAT)',
    subjectLanguages: '中国語・スペイン語 入門',
    questStarComms: 'スター通信クエスト',
    questQuantumLogic: '量子ロジックアリーナ',
    questGalacticLore: '銀河ロア解読',
    questWorldVoyages: 'ワールド航海ギルド',
    rankLevelLabel: 'ランク',
    examMasteryTitle: 'スターランク90%ルート',
    examPassThresholdLabel: '星評価90%以上で次エリア解放',
    examPhaseLocked: 'このエリアで星評価90%達成すると解放されます',
    examPhaseCleared: 'エリアクリア · ランクS (90%+)',
    examScoreLabel: '星評価',
    examStreakLabel: '連続コンボ',
    nextQuestionCta: '次のステージへ',
    finishRoundCta: '完了してスター獲得',
    retryRoundCta: 'ランクSへ再挑戦',
    listenAudioCta: '音声を聞く',
    slowAudioCta: 'ゆっくり 0.75×',

    calibrationTitle: 'やさしい軌道修正',
    calibrationSubtitle: '焦らなくて大丈夫。ヒントを確認して、次のターゲットを決めよう！',
    calibrationConfirm: '軌道OK · 次のターゲットへ',
    hitAwesome: 'ナイスヒット！エネルギー全開！',
    hitComboLabel: 'コンボ',

    parentGateTitle: '保護者専用管理・ファミリーパス',
    parentGateSubtitle: '設定・プライバシー・プランの確認には保護者認証が必要です。',
    parentGateCoppaBadge: '保護者専用 · COPPA / GDPR-K トラッキングゼロ認証',
    parentGateInputPlaceholder: '計算の答えを入力',
    parentGateUnlockCta: '認証してロック解除',
    parentGateWrongAnswer: '答えが一致しません。別の問題でお試しください。',
    parentGatePrivacyTitle: 'お子さまプライバシー保護宣言',
    parentGatePrivacyPledge:
      '外部広告SDK 0件 · 行動追跡 0件 · 学習成果で100%解放 · お子さま画面への課金誘導ゼロ。',
    parentGateLocaleLabel: '表示言語',
    parentGateCurrencyLabel: '表示通貨',
    parentGateSubjectLabel: '学習カリキュラム',
    parentGateSciFiModeLabel: 'キッズ安心・サイファイモード',
    parentGateSciFiModeDesc:
      'リアルな銃器表現をすべて明るい光線ギアとホロロボット演習に統一します（App Store Kids 9+ 準拠）。',
    parentGateEyeCareLabel: '20分ごとのアイケア休憩リマインダー',
    parentGatePlansTitle: '任意のファミリーパス（基礎学習は永久無料）',
    parentGateSandboxNotice:
      'サンドボックス体験モード：StoreKit 2 / Google Play Billing 8+ 接続前は実際の請求は発生しません。',
    parentGateFreeBadge: 'ずっと無料',
    parentGateBestValueBadge: '一番お得 · 最大3名まで',
    parentGateSubscribeCta: '保護者パスを体験',
    parentGateActivePlanBadge: '利用中プラン',
    parentGateCloseCta: '保護者ゲートを閉じる',

    eyeCareTitle: '20-20-20 アイケア休憩タイム',
    eyeCareDesc:
      '20分間の大冒険おつかれさま！20秒だけ遠くを見て目を休めると、+300 スターコインをプレゼント！',
    eyeCareClaimCta: 'リフレッシュ完了 · +300獲得',
    eyeCareSkipCta: '今回はスキップ',
    parentPraiseLabel: '今日のほめ方ヒント（成長マインドセット）',
    parentPraiseDefault:
      'おすすめの声かけ：「難しい場面でも慌てずヒントを見て軌道修正できたね！その粘り強さがすごいよ」',
  },

  'ko-KR': {
    appTitle: '에이펙스 노바 아카데미',
    appSubtitle: '3D 스타라이트 어드벤처 · 글로벌 앱 에디션',
    navHome: '아카데미 홈',
    navNovaAcademy: '노바 SF',
    navStarlightCafe: '스타라이트 카페',
    navExamMission: '스타 퀘스트',
    navParentGate: '보호자 게이트',
    navSwitchDomestic: '중국 본토판',
    runtimeAppReadyBadge: 'iOS / Android 앱 지원',
    runtimeWebBadge: 'Chromebook · 웹 지원',

    trackNovaTitle: '노바 SF 아카데미',
    trackNovaSubtitle: '어린이 안전 프리즘 캐스터 16종 · 5대 궤도 아레나 · 홀로봇 챌린지',
    trackNovaBadge: 'Apple Kids 9+ 안심',
    trackStarlightTitle: '스타라이트 코지 카페',
    trackStarlightSubtitle: '글로벌 카페 주문 퀘스트 · 드림 코디 · 힐링 펫 메이트',
    trackStarlightBadge: '코지 월드 투어',
    casterGalleryTitle: '안심 프리즘 에너지 캐스터',
    arenaGalleryTitle: '궤도 어드벤처 아레나',
    cafeOrderCta: '카페 주문 시작',
    launchMissionCta: '4지선다 퀘스트 시작',

    subjectCambridge: 'Cambridge KET/PET · TOEFL Junior',
    subjectMath: '미국 Common Core 수학 · AMC 8',
    subjectEla: '미국 ELA · 어근 · SSAT 어휘',
    subjectLanguages: '중국어 · 스페인어 기초',
    questStarComms: '스타 통신 퀘스트',
    questQuantumLogic: '퀀텀 로직 아레나',
    questGalacticLore: '은하 로어 해독',
    questWorldVoyages: '월드 항해 길드',
    rankLevelLabel: '랭크',
    examMasteryTitle: '스타 랭크 90% 트랙',
    examPassThresholdLabel: '랭크 90% 이상 시 다음 구역 해금',
    examPhaseLocked: '현재 구역 랭크 90% 달성 시 열립니다',
    examPhaseCleared: '구역 클리어 · 랭크 S (90%+)',
    examScoreLabel: '구역 랭크',
    examStreakLabel: '에너지 스트릭',
    nextQuestionCta: '다음 스테이지',
    finishRoundCta: '완료하고 별 받기',
    retryRoundCta: '랭크 S 재도전',
    listenAudioCta: '다시 듣기',
    slowAudioCta: '천천히 0.75×',

    calibrationTitle: '부드러운 교정',
    calibrationSubtitle: '잠깐 숨 고르고 핵심 단서를 확인해요. 다음 타깃은 완벽하게 명중할 거예요!',
    calibrationConfirm: '교정 완료 · 다음 타깃',
    hitAwesome: '완벽 명중! 에너지 충전 완료!',
    hitComboLabel: '콤보',

    parentGateTitle: '보호자 전용 설정 · 패밀리 패스',
    parentGateSubtitle: '설정, 개인정보 보호 및 구독 확인을 위해 보호자 인증이 필요합니다.',
    parentGateCoppaBadge: '보호자 전용 · COPPA / GDPR-K 무추적 인증',
    parentGateInputPlaceholder: '정답을 입력하세요',
    parentGateUnlockCta: '인증하고 열기',
    parentGateWrongAnswer: '정답이 맞지 않아요. 새 문제로 다시 확인해 주세요.',
    parentGatePrivacyTitle: '어린이 개인정보 무추적 보증서',
    parentGatePrivacyPledge:
      '제3자 광고 SDK 0개 · 행동 추적 0건 · 학습 성과 100% 해금 · 아동 화면 결제 유도 없음.',
    parentGateLocaleLabel: '앱 언어',
    parentGateCurrencyLabel: '표시 통화',
    parentGateSubjectLabel: '학습 트랙',
    parentGateSciFiModeLabel: '안심 SF 에너지 모드',
    parentGateSciFiModeDesc:
      '실사 총기 대신 밝은 프리즘 에너지 캐스터와 친근한 홀로봇으로 전환합니다(App Store Kids 9+ 준수).',
    parentGateEyeCareLabel: '20-20-20 눈 휴식 알림',
    parentGatePlansTitle: '선택형 패밀리 패스 (핵심 학습 평생 무료)',
    parentGateSandboxNotice:
      '샌드박스 체험 모드: StoreKit 2 / Google Play Billing 8+ 연동 전에는 실제 결제가 발생하지 않습니다.',
    parentGateFreeBadge: '평생 무료',
    parentGateBestValueBadge: '최고 혜택 · 자녀 최대 3명',
    parentGateSubscribeCta: '패밀리 패스 체험',
    parentGateActivePlanBadge: '이용 중',
    parentGateCloseCta: '보호자 게이트 닫기',

    eyeCareTitle: '20-20-20 눈 휴식 쿨다운',
    eyeCareDesc:
      '20분 동안 멋지게 모험했어요! 20초만 먼 곳을 바라보며 눈을 쉬면 +300 스타 코인을 드려요.',
    eyeCareClaimCta: '눈 휴식 완료 · +300 받기',
    eyeCareSkipCta: '이번엔 건너뛰기',
    parentPraiseLabel: '오늘의 성장형 칭찬 한마디',
    parentPraiseDefault:
      '추천 칭찬: "헷갈린 구간에서도 당황하지 않고 단서를 확인해서 교정하는 모습이 정말 멋졌어!"',
  },

  'zh-TW': {
    appTitle: '蒼穹星艦學院',
    appSubtitle: '3D 星域探索冒險 · 全球 App 版',
    navHome: '學院總覽',
    navNovaAcademy: '星艦科幻',
    navStarlightCafe: '星穹咖啡館',
    navExamMission: '星域闖關',
    navParentGate: '家長驗證門',
    navSwitchDomestic: '返回國內版',
    runtimeAppReadyBadge: 'iOS / Android App 就緒',
    runtimeWebBadge: 'Chromebook 與跨端網頁版',

    trackNovaTitle: '星艦科幻競技學院',
    trackNovaSubtitle: '16 款兒童安心稜鏡光能裝備 · 5 大軌道競技場 · 全像機器人挑戰',
    trackNovaBadge: 'Apple Kids 9+ 安心分級',
    trackStarlightTitle: '星穹手作咖啡與時尚學院',
    trackStarlightSubtitle: '國際茶飲點單冒險 · 高定夢幻換裝 · 療癒萌寵搭檔',
    trackStarlightBadge: '治癒系環球漫遊',
    casterGalleryTitle: '安心稜鏡光能裝備庫',
    arenaGalleryTitle: '星際軌道競技場',
    cafeOrderCta: '開啟茶飲點單',
    launchMissionCta: '啟動四選一闖關',

    subjectCambridge: '劍橋 KET/PET 與 TOEFL Junior',
    subjectMath: '美國 Common Core 數學與 AMC 8',
    subjectEla: '美式 ELA 閱讀、字根與 SSAT 詞彙',
    subjectLanguages: '國際華語與西班牙語入門',
    questStarComms: '星際通訊任務',
    questQuantumLogic: '量子邏輯競技場',
    questGalacticLore: '銀河秘典破譯',
    questWorldVoyages: '環球航海公會',
    rankLevelLabel: '星階',
    examMasteryTitle: '星區評級 ≥90% 晉升線',
    examPassThresholdLabel: '評級 ≥90% 解鎖下一星區',
    examPhaseLocked: '本星區達 90% 評級即可解鎖',
    examPhaseCleared: '星區通關 · S 級評定 (90%+)',
    examScoreLabel: '星區評級',
    examStreakLabel: '星能連擊',
    nextQuestionCta: '下一關卡',
    finishRoundCta: '完成並領取星光獎勵',
    retryRoundCta: '再戰衝刺 S 級',
    listenAudioCta: '重聽訊號',
    slowAudioCta: '慢速 0.75×',

    calibrationTitle: '溫柔校準',
    calibrationSubtitle: '放輕鬆看一眼關鍵線索，慢速複聽後下一目標一定穩穩命中！',
    calibrationConfirm: '校準完成 · 鎖定下一目標',
    hitAwesome: '漂亮命中！星能全開！',
    hitComboLabel: '連擊',

    parentGateTitle: '家長專屬驗證與家庭方案',
    parentGateSubtitle: '完成成人算術驗證即可管理語言、隱私承諾與家庭進階權益。',
    parentGateCoppaBadge: '家長專屬 · COPPA 與 GDPR-K 零追蹤認證',
    parentGateInputPlaceholder: '請輸入計算結果',
    parentGateUnlockCta: '驗證並解鎖',
    parentGateWrongAnswer: '驗證結果不符，請嘗試下方新算式。',
    parentGatePrivacyTitle: '兒童零追蹤隱私保障書',
    parentGatePrivacyPledge:
      '0 第三方廣告 SDK · 0 行為追蹤 · 100% 憑學習實力解鎖 · 兒童介面零付費誘導。',
    parentGateLocaleLabel: '介面語言',
    parentGateCurrencyLabel: '顯示幣別',
    parentGateSubjectLabel: '目前國際課程軌道',
    parentGateSciFiModeLabel: '兒童安心科幻光能模式',
    parentGateSciFiModeDesc:
      '全場採用明亮稜鏡光能裝備與全像機器人演練，零寫實武器畫面（符合 App Store Kids 9+ 規範）。',
    parentGateEyeCareLabel: '20-20-20 護眼節律提醒',
    parentGatePlansTitle: '家長自選家庭方案（核心課程永久免費）',
    parentGateSandboxNotice:
      '沙盒體驗模式：正式接入 StoreKit 2 / Google Play Billing 8+ 結帳前不會產生真實扣款。',
    parentGateFreeBadge: '永久免費',
    parentGateBestValueBadge: '最超值 · 最多 3 位孩子共享',
    parentGateSubscribeCta: '沙盒體驗家長方案',
    parentGateActivePlanBadge: '目前生效',
    parentGateCloseCta: '關閉家長驗證門',

    eyeCareTitle: '20-20-20 光學護眼冷卻',
    eyeCareDesc:
      '已經冒險 20 分鐘囉！抬頭遠眺窗外 20 秒讓雙眼放鬆，完成立領 +300 星光幣！',
    eyeCareClaimCta: '護眼完成 · 領取 +300',
    eyeCareSkipCta: '本次先略過',
    parentPraiseLabel: '今日成長型思維誇獎建議',
    parentPraiseDefault:
      '試著對孩子說：「看到你遇到難關沒有急躁，而是靜下心看線索校準，這份專注力超讚！」',
  },
};

/**
 * 100% COPPA-Safe, Positive Regional Youth Catchphrases per Locale (2025–2026)
 */
export const GLOBAL_YOUTH_PHRASES: Record<GlobalLocale, readonly GlobalYouthPhrase[]> = {
  'en-US': [
    {
      id: 'en-locked-in',
      phrase: 'Locked in!',
      englishGloss: 'Super focused and in the zone',
      encouragementLine: 'You are totally locked in—keep that smooth momentum going!',
      vibeTag: 'Focus Flow',
    },
    {
      id: 'en-crushed-it',
      phrase: 'You crushed it!',
      englishGloss: 'Completed a tough challenge with flying colors',
      encouragementLine: 'Whoa, you crushed it! Every clear move counts.',
      vibeTag: 'Victory Boost',
    },
    {
      id: 'en-big-brain',
      phrase: 'Big brain move!',
      englishGloss: 'Clever strategy and sharp intuition',
      encouragementLine: 'Spotting that clue right away—certified big brain move!',
      vibeTag: 'Smart Strategy',
    },
    {
      id: 'en-main-character',
      phrase: 'Main character energy!',
      englishGloss: 'Confident, upbeat, shining at your best',
      encouragementLine: 'Stepping into the next star arena with main character energy!',
      vibeTag: 'Confidence',
    },
    {
      id: 'en-level-up',
      phrase: 'Level-up unlocked!',
      englishGloss: 'Steady daily quests turning into real rank power',
      encouragementLine: 'Another milestone earned from scratch—level-up unlocked!',
      vibeTag: 'Growth',
    },
  ],
  'ja-JP': [
    {
      id: 'ja-kamikai',
      phrase: '神回きた！',
      englishGloss: 'An epic, unforgettable round!',
      encouragementLine: 'この集中力はまさに神回！ランクSがすぐそこ！',
      vibeTag: 'ハイライト',
    },
    {
      id: 'ja-oshikatsu',
      phrase: '推し活パワー全開！',
      englishGloss: 'Positive starlight energy powering your quest!',
      encouragementLine: '好きな世界観と一緒に冒険すれば、やる気パワー全開だね！',
      vibeTag: 'ポジティブ',
    },
    {
      id: 'ja-taipa',
      phrase: 'リズム最強モード！',
      englishGloss: 'Super smooth adventure rhythm!',
      encouragementLine: 'テンポよくステージ攻略、最高の星域アドベンチャータイム！',
      vibeTag: 'ベストテンポ',
    },
    {
      id: 'ja-tensai',
      phrase: 'ナイスひらめき！',
      englishGloss: 'Brilliant flash of insight!',
      encouragementLine: 'ヒントをすぐ見抜くなんて、ナイスひらめき！',
      vibeTag: 'ひらめき',
    },
    {
      id: 'ja-yurufuwa',
      phrase: 'マイペースにコツコツ最強',
      englishGloss: 'Calm, steady consistency wins!',
      encouragementLine: '焦らずマイペースに進めるのが、いちばん強い実力になるよ。',
      vibeTag: '継続力',
    },
  ],
  'ko-KR': [
    {
      id: 'ko-gotsaeng',
      phrase: '완전 갓생 루틴!',
      englishGloss: 'Living your best, energetic day!',
      encouragementLine: '오늘도 흔들림 없이 체크인! 완전 갓생 어드벤처 루틴이에요!',
      vibeTag: '갓생 습관',
    },
    {
      id: 'ko-luckyvicky',
      phrase: '초긍정 마인드!',
      englishGloss: 'Super-positive growth mindset!',
      encouragementLine: '지금 궤도를 딱 맞춰서 다음 라운드 완전 럭키한 찬스예요!',
      vibeTag: '긍정 에너지',
    },
    {
      id: 'ko-form',
      phrase: '오늘 폼 미쳤다!',
      englishGloss: 'Your focus and form are unreal today!',
      encouragementLine: '연속 명중 행진! 오늘 플레이 폼이 완전히 올라왔어요!',
      vibeTag: '최고 컨디션',
    },
    {
      id: 'ko-mate',
      phrase: '최고의 모험 메이트!',
      englishGloss: 'Awesome co-op squad teamwork!',
      encouragementLine: '혼자보다 함께라 더 즐거운 시간, 최고의 모험 메이트예요!',
      vibeTag: '함께 성장',
    },
    {
      id: 'ko-sohwakhaeng',
      phrase: '소확행 클리어 달성!',
      englishGloss: 'Small, certain happiness from daily wins!',
      encouragementLine: '하루 10분 작은 클리어가 쌓여서 랭크 S 대도약을 만들어요!',
      vibeTag: '성취감',
    },
  ],
  'zh-TW': [
    {
      id: 'tw-nanie',
      phrase: '穩穩拿捏！',
      englishGloss: 'Nailed it with calm confidence!',
      encouragementLine: '抓到關鍵線索後直接穩穩拿捏，實力超有感！',
      vibeTag: '精準掌控',
    },
    {
      id: 'tw-boost',
      phrase: '情緒價值拉滿！',
      englishGloss: 'Full uplifting positive energy!',
      encouragementLine: '在夢想咖啡館輕鬆破關，成就感跟情緒價值一起拉滿！',
      vibeTag: '療癒陪伴',
    },
    {
      id: 'tw-value',
      phrase: '含金量持續上升！',
      englishGloss: 'Your rank keeps growing in value!',
      encouragementLine: '今天校準收服的每一關，星區戰力含金量都在持續上升！',
      vibeTag: '長期實力',
    },
    {
      id: 'tw-composed',
      phrase: '從從容容破關！',
      englishGloss: 'Composed and in full command!',
      encouragementLine: '不急不慌、從從容容解開訊號，S 級評定自然水到渠成！',
      vibeTag: '鬆弛自信',
    },
    {
      id: 'tw-buddy',
      phrase: '神仙冒險搭子！',
      englishGloss: 'Best co-op squad synergy!',
      encouragementLine: '和萌寵搭子一起每日打卡闖關，雙向奔赴進步超快！',
      vibeTag: '正向同行',
    },
  ],
};

/**
 * Translates a typed UI key for the given locale, with safe `{var}` interpolation
 * and guaranteed fallback to `en-US`.
 */
export function tGlobal(
  locale: GlobalLocale,
  key: GlobalI18nKey,
  vars?: Record<string, string | number>
): string {
  const dict = GLOBAL_I18N[locale] ?? GLOBAL_I18N['en-US'];
  let text = dict[key] ?? GLOBAL_I18N['en-US'][key] ?? String(key);
  if (vars) {
    for (const [varName, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${varName}}`, String(value));
    }
  }
  return text;
}

/**
 * Picks a COPPA-safe, positive regional youth catchphrase for the given locale.
 */
export function pickGlobalYouthPhrase(locale: GlobalLocale, seed = 0): GlobalYouthPhrase {
  const list = GLOBAL_YOUTH_PHRASES[locale] ?? GLOBAL_YOUTH_PHRASES['en-US'];
  const idx = Math.abs(Math.floor(seed)) % list.length;
  return list[idx];
}

/**
 * Detects a sensible initial GlobalLocale from browser settings (safe in SSR/Node).
 */
export function detectDefaultGlobalLocale(): GlobalLocale {
  try {
    if (typeof navigator === 'undefined') return 'en-US';
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('ja')) return 'ja-JP';
    if (lang.startsWith('ko')) return 'ko-KR';
    if (lang === 'zh-tw' || lang === 'zh-hk' || lang === 'zh-hant') return 'zh-TW';
  } catch {
    // ignore environment restrictions
  }
  return 'en-US';
}

export const DEFAULT_GLOBAL_PREFS: GlobalUserPrefs = {
  locale: 'en-US',
  currency: 'USD',
  activeSubject: 'cambridge_esl',
  activeTrack: 'nova_scifi',
  kidSafeSciFiMode: true,
  gradeLevel: 6,
  eyeCareMinutes: 20,
};

const GLOBAL_PREFS_STORAGE_PREFIX = 'apex_global_prefs_v1_';

function getGlobalPrefsStorageKey(accountId: string): string {
  const safeAccount = (accountId || 'default').trim() || 'default';
  return `${GLOBAL_PREFS_STORAGE_PREFIX}${safeAccount}`;
}

function isValidLocale(val: unknown): val is GlobalLocale {
  return typeof val === 'string' && (VALID_LOCALES as readonly string[]).includes(val);
}

function isValidCurrency(val: unknown): val is GlobalCurrencyCode {
  return typeof val === 'string' && (VALID_CURRENCIES as readonly string[]).includes(val);
}

function isValidSubject(val: unknown): val is GlobalSubjectKey {
  return typeof val === 'string' && (VALID_SUBJECTS as readonly string[]).includes(val);
}

function isValidTrack(val: unknown): val is GlobalUniverseTrack {
  return typeof val === 'string' && (VALID_TRACKS as readonly string[]).includes(val);
}

export function loadGlobalPrefs(accountId: string): GlobalUserPrefs {
  const fallback: GlobalUserPrefs = { ...DEFAULT_GLOBAL_PREFS };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(getGlobalPrefsStorageKey(accountId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;

    const locale = isValidLocale(obj.locale) ? obj.locale : fallback.locale;
    const currency = isValidCurrency(obj.currency)
      ? obj.currency
      : getGlobalLocaleMeta(locale).defaultCurrency;
    const activeSubject = isValidSubject(obj.activeSubject)
      ? obj.activeSubject
      : fallback.activeSubject;
    const activeTrack = isValidTrack(obj.activeTrack) ? obj.activeTrack : fallback.activeTrack;
    const kidSafeSciFiMode =
      typeof obj.kidSafeSciFiMode === 'boolean' ? obj.kidSafeSciFiMode : true;
    const rawGrade = Number(obj.gradeLevel);
    const gradeLevel =
      Number.isFinite(rawGrade) && rawGrade >= 1 && rawGrade <= 12
        ? Math.round(rawGrade)
        : fallback.gradeLevel;
    const eyeCareMinutes: 20 | 30 | 45 =
      obj.eyeCareMinutes === 30 || obj.eyeCareMinutes === 45 ? obj.eyeCareMinutes : 20;

    return {
      locale,
      currency,
      activeSubject,
      activeTrack,
      kidSafeSciFiMode,
      gradeLevel,
      eyeCareMinutes,
    };
  } catch {
    return fallback;
  }
}

export function saveGlobalPrefs(accountId: string, prefs: GlobalUserPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getGlobalPrefsStorageKey(accountId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private browsing errors cleanly
  }
}
