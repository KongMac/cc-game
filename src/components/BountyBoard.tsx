import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, ShieldAlert, Swords, Trophy, Volume2 } from 'lucide-react';
import { RANK_LADDER } from '../data/gameCatalog';
import { VOCAB_LIST } from '../data/vocab';
import {
  ALL_PARAMETRIC_MODULE_IDS,
  resolveModuleIdForUnit,
  synthesizeIsomorphicGrammarTwin,
  synthesizeParametricGrammarBatch,
  type GrammarFormatMode,
} from '../engine/parametricGrammarEngine';
import type { GrammarQuestion, PlayerState, VocabModality, VocabWord, WrongBounty } from '../types/game';
import {
  buildIsomorphicVocabRetest,
  buildTransferVocabQuestion,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import { getActiveAccountId } from '../utils/storage';

interface BountyBoardProps {
  state: PlayerState;
  onDefeatBounty: (bountyId: string, rewardCoins: number) => void;
  onFinishPromoExam: (passed: boolean, correctCount: number, total: number) => void;
}

interface ActiveRevengeChallenge {
  attempt: number;
  prompt: string;
  subPrompt?: string;
  passageExcerpt?: string;
  options: [string, string, string, string] | null;
  answerIndex: number;
  correctAnswer: string;
  ruleOrTip: string;
  explanation: string;
  audioText?: string;
  blindAudio?: boolean;
  isIsomorphicTwin: boolean;
  conceptId: string;
  conceptType: 'vocab' | 'grammar';
  modalityOrFormat: string;
  fingerprint: string;
  moduleId?: string;
  ruleId?: string;
  lexicalKey?: string;
  formatMode?: GrammarFormatMode;
  wordId?: string;
  modality?: VocabModality;
}

interface PromoQuestionItem extends GrammarQuestion {
  isVocab: boolean;
  audioText?: string;
  blindAudio?: boolean;
  conceptId: string;
  conceptType: 'vocab' | 'grammar';
  modalityOrFormat: string;
  fingerprint: string;
}

function fisherYates<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function findVocabForBounty(bounty: WrongBounty): VocabWord | undefined {
  if (bounty.wordId) {
    const byId = VOCAB_LIST.find((w) => w.id === bounty.wordId);
    if (byId) return byId;
  }
  const ansLow = bounty.correctAnswer.trim().toLowerCase();
  if (!ansLow) return undefined;
  return VOCAB_LIST.find(
    (w) => w.word.trim().toLowerCase() === ansLow || w.zh.trim().toLowerCase() === ansLow
  );
}

function synthesizeRevengeChallenge(
  bounty: WrongBounty,
  accountId: string,
  attempt: number,
  prev?: ActiveRevengeChallenge,
  seenFingerprints?: Set<string>
): ActiveRevengeChallenge {
  // 1. Grammar bounties -> always synthesize a fresh isomorphic twin on entry & on every retry!
  if (bounty.sourceType === 'grammar') {
    const modId = prev?.moduleId || bounty.moduleId || resolveModuleIdForUnit(bounty.sector);
    const twin = synthesizeIsomorphicGrammarTwin(
      {
        moduleId: modId,
        ruleId: prev?.ruleId || bounty.ruleId,
        lexicalKey: prev?.lexicalKey || bounty.lexicalKey,
        formatMode: prev?.formatMode || bounty.formatMode,
        answerIndex: prev?.answerIndex,
      },
      seenFingerprints
    );
    seenFingerprints?.add(twin.fingerprint);
    recordDynamicMutationServed(accountId, 1);
    return {
      attempt,
      prompt: twin.prompt,
      subPrompt: `同考点异构变式 #${attempt} · ${twin.ruleLabel}`,
      options: twin.options,
      answerIndex: twin.answerIndex,
      correctAnswer: twin.options[twin.answerIndex],
      ruleOrTip: twin.tacticalTip || bounty.ruleOrTip,
      explanation: twin.explanation,
      isIsomorphicTwin: true,
      conceptId: twin.ruleId,
      conceptType: 'grammar',
      modalityOrFormat: twin.formatMode,
      fingerprint: twin.fingerprint,
      moduleId: twin.moduleId,
      ruleId: twin.ruleId,
      lexicalKey: twin.lexicalKey,
      formatMode: twin.formatMode,
    };
  }

  // 2. Vocab bounties -> cross-modal isomorphic retest (never replays verbatim or same answer slot!)
  const matchedWord = bounty.sourceType === 'vocab' ? findVocabForBounty(bounty) : undefined;
  if (matchedWord) {
    const sectorPool = VOCAB_LIST.filter((w) => w.sector === matchedWord.sector);
    const pool = sectorPool.length >= 6 ? sectorPool : VOCAB_LIST;
    const missedModality: VocabModality =
      prev?.modality || bounty.modality || (/[\u4e00-\u9fff]/.test(bounty.correctAnswer) ? 'en2zh' : 'zh2en');
    const retest = buildIsomorphicVocabRetest(matchedWord, pool, missedModality, {
      missedAnswerIndex: prev?.answerIndex,
      fallbackPool: VOCAB_LIST,
      accountId,
    });
    seenFingerprints?.add(retest.fingerprint);
    recordDynamicMutationServed(accountId, 1);
    return {
      attempt,
      prompt: retest.blindAudio ? '点击下方声纹播放，盲听锁定正确词义' : retest.prompt,
      subPrompt: `跨模态异构复测 #${attempt} · ${retest.modalityLabel}`,
      passageExcerpt: retest.passageExcerpt,
      options: retest.options as [string, string, string, string],
      answerIndex: retest.answerIndex,
      correctAnswer: retest.correctText,
      ruleOrTip: retest.tacticalTip || bounty.ruleOrTip,
      explanation: retest.explanation,
      audioText: retest.audioText,
      blindAudio: retest.blindAudio,
      isIsomorphicTwin: true,
      conceptId: matchedWord.id,
      conceptType: 'vocab',
      modalityOrFormat: retest.modality,
      fingerprint: retest.fingerprint,
      wordId: matchedWord.id,
      modality: retest.modality,
    };
  }

  // 3. Listening / Cloze / Reading bounties with 4 options -> balanced reshuffle avoiding previous letter!
  if (bounty.options && bounty.options.length >= 2) {
    const rawOpts = bounty.options.slice(0, 4);
    const ansLow = bounty.correctAnswer.trim().toLowerCase();
    const rawCorrectIdx = Math.max(
      0,
      rawOpts.findIndex((o) => o.trim().toLowerCase() === ansLow)
    );
    const sh = shuffleOptionsBalanced(rawOpts, rawCorrectIdx, `bounty:${bounty.id}:${attempt}`, {
      avoidAnswerIndex: prev?.answerIndex,
    });
    recordDynamicMutationServed(accountId, 1);
    return {
      attempt,
      prompt: bounty.prompt,
      subPrompt: attempt > 1 ? `选项重排复测 #${attempt}` : '暗影追缉校准',
      options: sh.options,
      answerIndex: sh.answerIndex,
      correctAnswer: sh.options[sh.answerIndex],
      ruleOrTip: bounty.ruleOrTip,
      explanation: bounty.ruleOrTip,
      isIsomorphicTwin: false,
      conceptId: bounty.id,
      conceptType: bounty.sourceType === 'vocab' ? 'vocab' : 'grammar',
      modalityOrFormat: bounty.sourceType,
      fingerprint: `${bounty.id}:a${attempt}:${sh.answerIndex}`,
    };
  }

  // 4. Fallback typed-key bounty
  return {
    attempt,
    prompt: bounty.prompt,
    options: null,
    answerIndex: 0,
    correctAnswer: bounty.correctAnswer,
    ruleOrTip: bounty.ruleOrTip,
    explanation: bounty.ruleOrTip,
    isIsomorphicTwin: false,
    conceptId: bounty.id,
    conceptType: bounty.sourceType === 'vocab' ? 'vocab' : 'grammar',
    modalityOrFormat: bounty.sourceType,
    fingerprint: `${bounty.id}:typed:${attempt}`,
  };
}

export function BountyBoard({ state, onDefeatBounty, onFinishPromoExam }: BountyBoardProps) {
  const accountId = getActiveAccountId() || 'default';
  const [mode, setMode] = useState<'board' | 'revenge' | 'promo'>('board');
  const activeBounties = useMemo(
    () => state.wrongBounties.filter((b) => !b.defeated),
    [state.wrongBounties]
  );

  const [targetBounty, setTargetBounty] = useState<WrongBounty | null>(null);
  const [revengeChallenge, setRevengeChallenge] = useState<ActiveRevengeChallenge | null>(null);
  const [revengeSeenFps, setRevengeSeenFps] = useState<Set<string>>(() => new Set());
  const [revengePickedIdx, setRevengePickedIdx] = useState<number | null>(null);
  const [revengeInput, setRevengeInput] = useState('');
  const [revengeMsg, setRevengeMsg] = useState('');
  const [revengeCleared, setRevengeCleared] = useState(false);

  const [promoQs, setPromoQs] = useState<PromoQuestionItem[]>([]);
  const [promoIdx, setPromoIdx] = useState(0);
  const [promoHits, setPromoHits] = useState(0);
  const [promoPicked, setPromoPicked] = useState<number | null>(null);
  const [promoDone, setPromoDone] = useState(false);

  const currentRank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];
  const nextRank = RANK_LADDER[Math.min(RANK_LADDER.length - 1, state.rankIndex + 1)];

  useEffect(() => () => stopSpeech(), []);

  const startRevenge = (b: WrongBounty) => {
    SFX.click();
    stopSpeech();
    const seen = new Set<string>();
    const challenge = synthesizeRevengeChallenge(b, accountId, 1, undefined, seen);
    setTargetBounty(b);
    setRevengeSeenFps(seen);
    setRevengeChallenge(challenge);
    setRevengePickedIdx(null);
    setRevengeInput('');
    setRevengeMsg('');
    setRevengeCleared(false);
    setMode('revenge');
    if (challenge.blindAudio && challenge.audioText) {
      speakEnglish(challenge.audioText, state.speechRate);
    }
  };

  const retryWithFreshTwin = () => {
    if (!targetBounty || !revengeChallenge) return;
    SFX.click();
    stopSpeech();
    const nextSeen = new Set(revengeSeenFps);
    const nextChallenge = synthesizeRevengeChallenge(
      targetBounty,
      accountId,
      revengeChallenge.attempt + 1,
      revengeChallenge,
      nextSeen
    );
    setRevengeSeenFps(nextSeen);
    setRevengeChallenge(nextChallenge);
    setRevengePickedIdx(null);
    setRevengeInput('');
    setRevengeMsg('');
    if (nextChallenge.blindAudio && nextChallenge.audioText) {
      speakEnglish(nextChallenge.audioText, state.speechRate);
    }
  };

  const checkRevengeOption = (optIdx: number) => {
    if (!targetBounty || !revengeChallenge || revengeCleared || revengePickedIdx !== null) return;
    setRevengePickedIdx(optIdx);
    const isCorrect = optIdx === revengeChallenge.answerIndex;
    if (isCorrect) {
      SFX.extractSuccess();
      recordConceptTransferPass(accountId, {
        conceptId: revengeChallenge.conceptId,
        conceptType: revengeChallenge.conceptType,
        modalityOrFormat: revengeChallenge.modalityOrFormat,
        fingerprint: revengeChallenge.fingerprint,
        isIsomorphicRetest: true,
      });
      onDefeatBounty(targetBounty.id, targetBounty.rewardCoins);
      setRevengeCleared(true);
      setRevengeMsg(`目标已击溃！异构变式校验通过，赏金 +${targetBounty.rewardCoins.toLocaleString()} 星盾币已入账！`);
      const speakTarget = revengeChallenge.audioText || revengeChallenge.correctAnswer;
      if (/[a-zA-Z]{2,}/.test(speakTarget) && !/[\u4e00-\u9fff]/.test(speakTarget)) {
        speakEnglish(speakTarget, state.speechRate);
      }
    } else {
      SFX.damage();
      const speakTarget = revengeChallenge.audioText || revengeChallenge.correctAnswer;
      if (/[a-zA-Z]{2,}/.test(speakTarget) && !/[\u4e00-\u9fff]/.test(speakTarget)) {
        speakEnglish(speakTarget, Math.min(0.75, state.speechRate));
      }
      setRevengeMsg(
        `弹道偏差 · 正确选项为「${revengeChallenge.correctAnswer}」。先吃透解析，再换一道同考点变式重新锁定！`
      );
    }
  };

  const checkRevengeTyped = (val: string) => {
    if (!targetBounty || !revengeChallenge || revengeCleared) return;
    if (val.trim().toLowerCase() === revengeChallenge.correctAnswer.trim().toLowerCase()) {
      SFX.extractSuccess();
      recordConceptTransferPass(accountId, {
        conceptId: revengeChallenge.conceptId,
        conceptType: revengeChallenge.conceptType,
        modalityOrFormat: revengeChallenge.modalityOrFormat,
        fingerprint: revengeChallenge.fingerprint,
        isIsomorphicRetest: true,
      });
      onDefeatBounty(targetBounty.id, targetBounty.rewardCoins);
      setRevengeCleared(true);
      setRevengeMsg(`目标已击溃！赏金 +${targetBounty.rewardCoins.toLocaleString()} 星盾币已入账！`);
      if (/[a-zA-Z]{2,}/.test(revengeChallenge.correctAnswer)) {
        speakEnglish(revengeChallenge.correctAnswer, state.speechRate);
      }
    } else {
      SFX.damage();
      setRevengeMsg(`密钥偏差 · 先核对下方提示再重输：${revengeChallenge.ruleOrTip}`);
    }
  };

  const startPromoExam = () => {
    SFX.click();
    stopSpeech();

    // 5 dynamic parametric grammar items spanning distinct Pre-8A + 8A modules (0 static repeats!)
    const pickedModules = fisherYates(ALL_PARAMETRIC_MODULE_IDS).slice(0, 5);
    const seenFps = new Set<string>();
    const gPool: PromoQuestionItem[] = pickedModules.map((modId) => {
      const [item] = synthesizeParametricGrammarBatch(modId, 1, { excludeFingerprints: seenFps });
      seenFps.add(item.fingerprint);
      const sh = shuffleOptionsBalanced(item.options, item.answerIndex, `promo:${item.ruleId}`);
      return {
        id: `pg-${item.id}`,
        sector: (item.unitId && ['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'].includes(item.unitId)
          ? item.unitId
          : 'G7') as GrammarQuestion['sector'],
        tag: `构装精炼 · ${item.ruleLabel}`,
        prompt: item.prompt,
        options: sh.options,
        answerIndex: sh.answerIndex,
        formula: item.tacticalTip,
        explanation: item.explanation,
        isVocab: false,
        conceptId: item.ruleId,
        conceptType: 'grammar',
        modalityOrFormat: item.formatMode,
        fingerprint: item.fingerprint,
      };
    });

    // 3 cross-modal transfer vocab items using smart POS/length distractors + balanced shuffling
    const promoModalities: VocabModality[] = ['context_cloze', 'morph_form', 'audio_only'];
    const vPool: PromoQuestionItem[] = fisherYates(VOCAB_LIST)
      .slice(0, 3)
      .map((w, idx) => {
        const sectorWords = VOCAB_LIST.filter((x) => x.sector === w.sector);
        const q = buildTransferVocabQuestion(w, sectorWords.length >= 6 ? sectorWords : VOCAB_LIST, {
          modality: promoModalities[idx % promoModalities.length],
          record: state.vocabMastery[w.id],
          fallbackPool: VOCAB_LIST,
          accountId,
        });
        return {
          id: `pv-${w.id}-${idx}`,
          sector: w.sector,
          tag: `${q.modalityLabel} · ${w.sector}`,
          prompt: q.blindAudio
            ? '点击下方声纹播放，盲听锁定对应含义'
            : q.passageExcerpt
              ? `${q.prompt}\n${q.passageExcerpt}`
              : q.prompt,
          options: q.options as [string, string, string, string],
          answerIndex: q.answerIndex,
          formula: q.tacticalTip,
          explanation: q.explanation,
          isVocab: true,
          audioText: q.audioText,
          blindAudio: q.blindAudio,
          conceptId: w.id,
          conceptType: 'vocab',
          modalityOrFormat: q.modality,
          fingerprint: q.fingerprint,
        };
      });

    recordDynamicMutationServed(accountId, gPool.length + vPool.length);
    const mixed = fisherYates([...gPool, ...vPool]);
    setPromoQs(mixed);
    setPromoIdx(0);
    setPromoHits(0);
    setPromoPicked(null);
    setPromoDone(false);
    setMode('promo');
    if (mixed[0]?.blindAudio && mixed[0].audioText) {
      speakEnglish(mixed[0].audioText, state.speechRate);
    }
  };

  const pickPromoOption = (idx: number) => {
    if (promoPicked !== null) return;
    const q = promoQs[promoIdx];
    const correct = idx === q.answerIndex;
    setPromoPicked(idx);
    if (correct) {
      SFX.hit(promoHits + 1);
      setPromoHits((h) => h + 1);
      recordConceptTransferPass(accountId, {
        conceptId: q.conceptId,
        conceptType: q.conceptType,
        modalityOrFormat: q.modalityOrFormat,
        fingerprint: q.fingerprint,
      });
    } else {
      SFX.damage();
      const speakText = q.audioText || q.options[q.answerIndex];
      if (q.isVocab && speakText) {
        speakEnglish(speakText, Math.min(0.75, state.speechRate));
      }
    }
  };

  const nextPromoQ = () => {
    stopSpeech();
    if (promoIdx + 1 < promoQs.length) {
      const nextIdx = promoIdx + 1;
      setPromoIdx(nextIdx);
      setPromoPicked(null);
      const nextQ = promoQs[nextIdx];
      if (nextQ?.blindAudio && nextQ.audioText) {
        speakEnglish(nextQ.audioText, state.speechRate);
      }
    } else {
      const passed = promoHits >= 6;
      if (passed) SFX.extractSuccess();
      setPromoDone(true);
      onFinishPromoExam(passed, promoHits, promoQs.length);
    }
  };

  // Desktop Space / Enter shortcut to continue after reviewing feedback (never hijacks text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (mode === 'promo' && !promoDone && promoPicked !== null) {
        e.preventDefault();
        nextPromoQ();
      } else if (mode === 'revenge' && revengeCleared) {
        e.preventDefault();
        stopSpeech();
        setMode('board');
      } else if (mode === 'revenge' && !revengeCleared && revengePickedIdx !== null) {
        e.preventDefault();
        retryWithFreshTwin();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (mode === 'revenge' && targetBounty && revengeChallenge) {
    const isCleared = revengeCleared;
    const isWrongAttempt = !isCleared && revengePickedIdx !== null;
    const speakTarget = revengeChallenge.audioText || revengeChallenge.correctAnswer;
    const canSpeakAnswer =
      (isCleared || isWrongAttempt || Boolean(revengeChallenge.blindAudio)) &&
      /[a-zA-Z]{2,}/.test(speakTarget) &&
      !/[\u4e00-\u9fff]/.test(speakTarget);

    return (
      <div className="panel" style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="section-header">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="tag tag-crimson">暗影悬赏追缉行动 · 赏金 +{targetBounty.rewardCoins.toLocaleString()} 币</span>
            {revengeChallenge.subPrompt && (
              <span className="tag tag-amber">{revengeChallenge.subPrompt}</span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              stopSpeech();
              setMode('board');
            }}
          >
            返回追缉榜
          </button>
        </div>

        <div className="panel-inset" style={{ fontSize: 16.5, fontWeight: 700, whiteSpace: 'pre-line', marginBottom: 14 }}>
          {revengeChallenge.prompt}
          {revengeChallenge.passageExcerpt && (
            <div style={{ marginTop: 8, fontSize: 14.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
              {revengeChallenge.passageExcerpt}
            </div>
          )}
          {revengeChallenge.blindAudio && revengeChallenge.audioText && (
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => speakEnglish(revengeChallenge.audioText!, state.speechRate)}
              >
                <Volume2 size={14} /> 播放声纹信号
              </button>
            </div>
          )}
        </div>

        <div className="formula-pill" style={{ marginBottom: 14 }}>
          战术提示：{revengeChallenge.ruleOrTip}
        </div>

        {revengeChallenge.options && revengeChallenge.options.length > 0 ? (
          <div className="option-grid">
            {revengeChallenge.options.map((opt, i) => {
              const isCorrectOpt = i === revengeChallenge.answerIndex;
              const isPicked = revengePickedIdx === i;
              let cls = 'v13-option-btn option-btn';
              if (revengePickedIdx !== null) {
                if (isCorrectOpt) cls += ' correct';
                else if (isPicked) cls += ' wrong';
              }
              return (
                <button
                  key={`${revengeChallenge.fingerprint}-${i}`}
                  type="button"
                  className={cls}
                  disabled={revengePickedIdx !== null || isCleared}
                  onClick={() => checkRevengeOption(i)}
                >
                  <span className="opt-keycap option-key">{String.fromCharCode(65 + i)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              type="text"
              className="tactical-input"
              placeholder="输入正确密钥完成追缉..."
              value={revengeInput}
              disabled={isCleared}
              onChange={(e) => setRevengeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && checkRevengeTyped(revengeInput)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={isCleared || !revengeInput.trim()}
              onClick={() => checkRevengeTyped(revengeInput)}
            >
              锁定击溃
            </button>
          </div>
        )}

        {revengeMsg && (
          <div className={`killcam-box ${isCleared ? '' : 'miss'}`}>
            <div style={{ fontWeight: 700 }}>{revengeMsg}</div>
            {revengeChallenge.explanation && revengeChallenge.explanation !== revengeChallenge.ruleOrTip && (
              <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-secondary)' }}>
                {revengeChallenge.explanation}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
              {canSpeakAnswer && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(speakTarget, Math.min(0.75, state.speechRate))}
                >
                  <Volume2 size={14} /> 0.75× 慢速重听
                </button>
              )}
              {isCleared ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    stopSpeech();
                    setMode('board');
                  }}
                >
                  校准完成 · 锁定下一目标 →
                </button>
              ) : isWrongAttempt ? (
                <button
                  id="btn-bounty-retry-twin"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={retryWithFreshTwin}
                >
                  <RotateCcw size={14} /> 已吃透规律 · 换一道同考点变式再追缉 →
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'promo') {
    const q = promoQs[promoIdx];
    const isPromoWrong = q && promoPicked !== null && promoPicked !== q.answerIndex;
    const isVocabPromo = Boolean(q?.isVocab);
    return (
      <div className="panel" style={{ maxWidth: 780, margin: '0 auto' }}>
        {!promoDone && q ? (
          <>
            <div className="section-header">
              <div>
                <span className="tag tag-amber">荣耀排位晋级战 · 8 回合动态防背变式（胜 6 回合连升 2 星 + 星钛合金）</span>
                <h2 style={{ fontSize: 20, marginTop: 6 }}>
                  Round {promoIdx + 1} / {promoQs.length} · {q.tag}
                </h2>
              </div>
              <span className="tag tag-emerald">当前击杀：{promoHits}</span>
            </div>

            <div className="panel-inset" style={{ fontSize: 16, fontWeight: 600, whiteSpace: 'pre-line' }}>
              {q.prompt}
              {q.blindAudio && q.audioText && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => speakEnglish(q.audioText!, state.speechRate)}
                  >
                    <Volume2 size={14} /> 重播声纹信号
                  </button>
                </div>
              )}
            </div>

            <div className="option-grid">
              {q.options.map((opt, idx) => {
                let cls = 'v13-option-btn option-btn';
                if (promoPicked !== null) {
                  if (idx === q.answerIndex) cls += ' correct';
                  else if (idx === promoPicked) cls += ' wrong';
                }
                return (
                  <button
                    key={`${q.id}-${idx}`}
                    type="button"
                    className={cls}
                    disabled={promoPicked !== null}
                    onClick={() => pickPromoOption(idx)}
                  >
                    <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {promoPicked !== null && (
              <div className={`killcam-box ${isPromoWrong ? 'miss' : ''}`}>
                <div style={{ fontWeight: 700, color: isPromoWrong ? '#fde68a' : 'var(--accent-emerald)' }}>
                  {isPromoWrong
                    ? `弹道偏差 · 战术校准 · 正确答案：${q.options[q.answerIndex]}`
                    : `命中目标！正确答案：${q.options[q.answerIndex]}`}
                </div>
                <div className="formula-pill">{q.formula}</div>
                <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--text-secondary)' }}>{q.explanation}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                  {isVocabPromo && (q.audioText || q.options[q.answerIndex]) && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        speakEnglish(
                          q.audioText || q.options[q.answerIndex],
                          isPromoWrong ? Math.min(0.75, state.speechRate) : state.speechRate
                        )
                      }
                    >
                      <Volume2 size={14} /> {isPromoWrong ? '0.75× 慢速重听' : '重听发音'}
                    </button>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={nextPromoQ}>
                    {isPromoWrong
                      ? promoIdx + 1 < promoQs.length
                        ? '校准完成 · 锁定下一目标 →'
                        : '校准完成 · 查看排位结算'
                      : promoIdx + 1 < promoQs.length
                        ? '下一回合 →'
                        : '查看排位结算'}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <Trophy size={48} color={promoHits >= 6 ? '#E2B86B' : '#9AA6B8'} />
            <h2 style={{ fontSize: 28, marginTop: 10 }}>
              {promoHits >= 6 ? 'MVP 晋级成功！排位 +2 星，星钛合金 ×1 + 5,000 币！' : '惜败一局！调整状态再来一把！'}
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              本局排位战命中 <strong>{promoHits} / {promoQs.length}</strong> 回合（胜利线 6 回合）
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={startPromoExam}>
                再来一局排位
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setMode('board')}>
                返回大厅
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="section-header">
          <div>
            <span className="tag tag-amber">HONOR RANK ARENA · 荣耀排位晋级战</span>
            <h1 style={{ fontSize: 24, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={22} color={currentRank.color} /> 当前段位：{currentRank.name} ({state.rankStars}/
              {currentRank.starsRequired} 星)
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '4px 0 0' }}>
              距离晋级 <strong style={{ color: nextRank.color }}>{nextRank.name}</strong> 还差{' '}
              {Math.max(1, currentRank.starsRequired - state.rankStars)} 颗星！赢下 8 回合极限排位赛立送 2 星 + 稀有星钛合金！
            </p>
          </div>
          <button id="btn-start-promo-exam" type="button" className="btn btn-primary btn-lg" onClick={startPromoExam}>
            <Swords size={18} /> 开启 8 回合排位晋级战
          </button>
        </div>

        <div style={{ display: 'flex', gap: 9, overflowX: 'auto', paddingBottom: 4, marginTop: 12 }}>
          {RANK_LADDER.map((tier, idx) => {
            const reached = idx <= state.rankIndex;
            const current = idx === state.rankIndex;
            return (
              <div
                key={tier.enName}
                className="panel-inset"
                style={{
                  minWidth: 130,
                  textAlign: 'center',
                  borderRadius: 11,
                  borderColor: current ? 'rgba(234, 180, 77, 0.36)' : 'rgba(196, 214, 240, 0.065)',
                  background: current
                    ? 'linear-gradient(180deg, rgba(234, 180, 77, 0.15) 0%, rgba(234, 180, 77, 0.06) 100%)'
                    : 'rgba(7, 11, 19, 0.56)',
                  boxShadow: current
                    ? 'inset 0 1px 0 rgba(247, 216, 139, 0.24), 0 6px 18px rgba(2, 6, 14, 0.30)'
                    : 'inset 0 1px 3px rgba(0, 0, 0, 0.28)',
                  opacity: reached ? 1 : 0.62,
                }}
              >
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', color: current ? '#F7D88B' : '#8EA2BC' }}>{tier.enName}</div>
                <div style={{ fontWeight: 800, fontSize: 14.5, marginTop: 2, color: current ? '#F6F9FF' : '#CBD8E8' }}>{tier.name}</div>
                <div style={{ fontSize: 11, marginTop: 2, color: current ? '#D6C29A' : '#7F92AB' }}>
                  {current ? `${state.rankStars} 星冲分中` : reached ? '已登顶' : '待解锁'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="section-header">
          <div>
            <h2 style={{ fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={20} color="var(--accent-crimson)" /> 暗影悬赏追缉令 ({activeBounties.length})
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              之前在行动中逃脱的棘手目标都在这里——单挑拿下即可夺回双倍星盾币！
            </p>
          </div>
          <span className="tag tag-emerald">
            <Award size={13} /> 累计已追缉击溃：{state.wrongBounties.filter((b) => b.defeated).length} 个
          </span>
        </div>

        {activeBounties.length === 0 ? (
          <div className="panel-inset" style={{ textAlign: 'center', padding: '32px 16px' }}>
            <CheckCircle2 size={36} color="var(--accent-emerald)" />
            <div style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>当前暗影悬赏已全部清空！</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              去「撤离行动」挑战更高难度的橙区/红区地图，或者直接打一把排位冲刺下一段位！
            </div>
          </div>
        ) : (
          <div className="grid-2">
            {activeBounties.map((b) => (
              <div key={b.id} className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tag tag-crimson">
                    {b.sector} · {b.sourceType.toUpperCase()}
                  </span>
                  <span className="tag tag-amber">
                    <Flame size={12} /> 赏金 +{b.rewardCoins.toLocaleString()} 币
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'pre-line' }}>{b.prompt}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>上次失手记录：{b.userAnswer}</div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ marginTop: 'auto' }}
                  onClick={() => startRevenge(b)}
                >
                  锁定目标 · 夺回赏金
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
