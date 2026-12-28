/**
 * 星穹词域助手 — 原生微信小程序 CDN 神经音频播放器（v20）
 * -------------------------------------------------------------------------
 * 封装微信原生 `wx.createInnerAudioContext()`，按需流式播放托管在 CDN 的
 * 多角色英美双音神经 MP3 听力素材，零本地 MP3 打包体积占用（包体 < 200 KB）。
 *
 * 核心能力：
 *  1. 懒加载并内存缓存 `${cdnBase}manifest.json`（含逐句 `[startSec, endSec]` 时间戳）
 *  2. `playTrack(trackId, opts)`：支持 0.8× / 1.0× / 1.15× 倍速、起止句切片、
 *     逐句高亮回调 `onTurnStart`、以及单句 A-B 复读（每次循环间带 320ms 呼吸停顿）
 *  3. `setPlaybackRate(rate)`：支持播放中实时切换倍速（0.8 | 1.0 | 1.15）
 *  4. `stop()`：立即停止音频并清理定时器与异步竞态令牌
 *  5. 离线或未配置微信 downloadFile / request 合法域名时优雅降级，绝不抛错崩溃
 */

const DEFAULT_CDN_BASE = 'https://kongmac.github.io/cc-game/audio/listening/';
const BREATH_PAUSE_MS = 320;
const TICK_INTERVAL_MS = 50;
const MIN_RATE = 0.5;
const MAX_RATE = 2.0;

let cdnBaseUrl = DEFAULT_CDN_BASE;
let manifestCache = null;
let manifestInflight = null;

let audioCtx = null;
let activeToken = 0;
let playing = false;
let currentRate = 1.0;
let pollTimer = null;
let breathTimer = null;
let activeSession = null;

function normalizeBaseUrl(url) {
  if (!url || typeof url !== 'string') return DEFAULT_CDN_BASE;
  const trimmed = url.trim();
  if (!trimmed) return DEFAULT_CDN_BASE;
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

function clampRate(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num)) return 1.0;
  return Math.max(MIN_RATE, Math.min(MAX_RATE, Math.round(num * 100) / 100));
}

function resolveBaseUrl() {
  try {
    if (typeof getApp === 'function') {
      const app = getApp();
      if (app && app.globalData && app.globalData.audioCdnBaseUrl) {
        return normalizeBaseUrl(app.globalData.audioCdnBaseUrl);
      }
    }
  } catch {
    // Fallback to module-level cdnBaseUrl when called outside page lifecycle
  }
  return cdnBaseUrl;
}

function setCdnBaseUrl(url) {
  const next = normalizeBaseUrl(url);
  if (next !== cdnBaseUrl) {
    cdnBaseUrl = next;
    manifestCache = null;
    manifestInflight = null;
  }
  return cdnBaseUrl;
}

function resolveTrackAudioUrl(trackId, entry) {
  const base = resolveBaseUrl();
  if (entry && typeof entry.url === 'string' && entry.url.trim()) {
    const raw = entry.url.trim();
    if (/^https?:\/\//i.test(raw)) {
      return raw;
    }
    const fileName = raw.replace(/^.*\/audio\/listening\//i, '').replace(/^audio\/listening\//i, '');
    return `${base}${fileName}`;
  }
  const safeId = encodeURIComponent(String(trackId || '').trim());
  return `${base}${safeId}.mp3`;
}

function clearTimers() {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (breathTimer !== null) {
    clearTimeout(breathTimer);
    breathTimer = null;
  }
}

function getManifest(forceRefresh) {
  if (manifestCache && !forceRefresh) {
    return Promise.resolve(manifestCache);
  }
  if (manifestInflight && !forceRefresh) {
    return manifestInflight;
  }

  const url = `${resolveBaseUrl()}manifest.json`;

  manifestInflight = new Promise((resolve) => {
    if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
      manifestInflight = null;
      resolve(null);
      return;
    }

    try {
      wx.request({
        url,
        method: 'GET',
        timeout: 6000,
        dataType: 'json',
        success: (res) => {
          manifestInflight = null;
          if (res && res.statusCode >= 200 && res.statusCode < 300 && res.data && typeof res.data === 'object') {
            manifestCache = res.data;
            resolve(manifestCache);
          } else {
            resolve(null);
          }
        },
        fail: () => {
          manifestInflight = null;
          resolve(null);
        },
      });
    } catch {
      manifestInflight = null;
      resolve(null);
    }
  });

  return manifestInflight;
}

function getTrackMeta(trackId) {
  return getManifest(false).then((manifest) => {
    if (manifest && manifest[trackId]) {
      return manifest[trackId];
    }
    return null;
  });
}

function ensureAudioContext() {
  if (audioCtx) {
    return audioCtx;
  }
  if (typeof wx === 'undefined' || typeof wx.createInnerAudioContext !== 'function') {
    return null;
  }

  const ctx = wx.createInnerAudioContext({ useWebAudioImplement: false });
  if (typeof ctx.obeyMuteSwitch !== 'undefined') {
    ctx.obeyMuteSwitch = false;
  }

  ctx.onCanplay(() => {
    const sess = activeSession;
    if (!sess || sess.token !== activeToken) return;
    applyRateToContext(ctx, sess.rate);
    if (sess.pendingInitialSeek !== null) {
      const targetSec = sess.pendingInitialSeek;
      sess.pendingInitialSeek = null;
      if (targetSec > 0.01 && typeof ctx.seek === 'function') {
        try {
          ctx.seek(targetSec);
        } catch {
          // Ignore seek errors on early metadata
        }
      }
    }
  });

  ctx.onPlay(() => {
    const sess = activeSession;
    if (!sess || sess.token !== activeToken) return;
    playing = true;
    applyRateToContext(ctx, sess.rate);
  });

  ctx.onTimeUpdate(() => {
    evaluatePlaybackTick();
  });

  ctx.onEnded(() => {
    const sess = activeSession;
    if (!sess || sess.token !== activeToken) return;
    if (sess.loopTurn) {
      scheduleLoopBreath(sess);
      return;
    }
    finishPlayback(sess);
  });

  ctx.onError((err) => {
    const sess = activeSession;
    if (!sess || sess.token !== activeToken) return;
    const rawMsg = (err && (err.errMsg || err.message)) || '音频流加载失败';
    const errCode = (err && err.errCode) || -1;
    stopInternal(false);
    if (typeof sess.onError === 'function') {
      sess.onError({
        code: errCode,
        message: rawMsg,
        offlineHint: '当前网络离线或尚未配置音频 CDN 合法域名，可先展开双语原文对照练习。',
      });
    }
  });

  audioCtx = ctx;
  return audioCtx;
}

function applyRateToContext(ctx, rate) {
  if (!ctx) return;
  try {
    ctx.playbackRate = clampRate(rate);
  } catch {
    // Some older WeChat base libraries ignore playbackRate updates gracefully
  }
}

function findActiveTurnIndex(turns, sec) {
  if (!Array.isArray(turns) || turns.length === 0) return -1;
  for (let i = 0; i < turns.length; i += 1) {
    const t = turns[i];
    if (sec >= t.startSec - 0.04 && sec <= t.endSec + 0.08) {
      return i;
    }
  }
  // If in a brief inter-turn pause, keep the most recently started turn
  let latest = -1;
  for (let i = 0; i < turns.length; i += 1) {
    if (sec >= turns[i].startSec - 0.04) {
      latest = i;
    }
  }
  return latest;
}

function scheduleLoopBreath(sess) {
  if (!sess || sess.token !== activeToken || sess.inBreathPause || !sess.loopTurn) {
    return;
  }
  sess.inBreathPause = true;
  if (audioCtx && typeof audioCtx.pause === 'function') {
    try {
      audioCtx.pause();
    } catch {
      // Ignore pause errors
    }
  }
  if (breathTimer !== null) {
    clearTimeout(breathTimer);
  }
  breathTimer = setTimeout(() => {
    breathTimer = null;
    if (!activeSession || activeSession.token !== sess.token || !audioCtx) {
      return;
    }
    sess.inBreathPause = false;
    sess.lastEmittedTurn = -1;
    try {
      audioCtx.seek(sess.loopTurn.startSec);
      applyRateToContext(audioCtx, sess.rate);
      audioCtx.play();
      if (typeof sess.onTurnStart === 'function') {
        sess.lastEmittedTurn = sess.loopTurn.index;
        sess.onTurnStart(sess.loopTurn.index, sess.loopTurn);
      }
    } catch {
      // Recover gracefully if context cannot resume
      stopInternal(false);
    }
  }, BREATH_PAUSE_MS);
}

function finishPlayback(sess) {
  if (!sess || sess.token !== activeToken) return;
  const onEnd = sess.onEnd;
  stopInternal(false);
  if (typeof onEnd === 'function') {
    onEnd();
  }
}

function evaluatePlaybackTick() {
  const sess = activeSession;
  if (!sess || sess.token !== activeToken || !audioCtx || sess.inBreathPause) {
    return;
  }

  const cur = Number(audioCtx.currentTime) || 0;
  const dur = Number(audioCtx.duration) || sess.durationSec || 0;

  if (typeof sess.onProgress === 'function' && dur > 0) {
    sess.onProgress(cur, dur);
  }

  // Single-sentence A-B loop check (millisecond boundary + 320ms breath pause)
  if (sess.loopTurn) {
    if (sess.lastEmittedTurn !== sess.loopTurn.index && cur >= sess.loopTurn.startSec - 0.05) {
      sess.lastEmittedTurn = sess.loopTurn.index;
      if (typeof sess.onTurnStart === 'function') {
        sess.onTurnStart(sess.loopTurn.index, sess.loopTurn);
      }
    }
    if (cur >= sess.loopTurn.endSec - 0.03) {
      scheduleLoopBreath(sess);
    }
    return;
  }

  // Multi-turn highlight tracking
  if (sess.turns.length > 0) {
    const turnIdx = findActiveTurnIndex(sess.turns, cur);
    if (turnIdx >= 0 && turnIdx !== sess.lastEmittedTurn) {
      sess.lastEmittedTurn = turnIdx;
      if (typeof sess.onTurnStart === 'function') {
        sess.onTurnStart(turnIdx, sess.turns[turnIdx]);
      }
    }
  }

  // Bounded stopAfterTurnIndex slice check
  if (sess.stopAtSec !== null && cur >= sess.stopAtSec - 0.03) {
    finishPlayback(sess);
  }
}

function stopInternal(bumpToken) {
  if (bumpToken) {
    activeToken += 1;
  }
  clearTimers();
  activeSession = null;
  playing = false;
  if (audioCtx) {
    try {
      audioCtx.stop();
    } catch {
      try {
        audioCtx.pause();
      } catch {
        // Ignore teardown errors
      }
    }
  }
}

function stop() {
  stopInternal(true);
}

function destroy() {
  stopInternal(true);
  if (audioCtx) {
    try {
      audioCtx.destroy();
    } catch {
      // Ignore destroy errors
    }
    audioCtx = null;
  }
}

function setPlaybackRate(rate) {
  const safe = clampRate(rate);
  currentRate = safe;
  if (activeSession) {
    activeSession.rate = safe;
  }
  if (audioCtx) {
    applyRateToContext(audioCtx, safe);
  }
  return safe;
}

function getCurrentRate() {
  return currentRate;
}

function isPlaying() {
  return playing;
}

/**
 * 播放指定 trackId 的 CDN 神经 MP3 听力素材，支持：
 * - playbackRate: 0.8 | 1.0 | 1.15（默认当前倍速）
 * - startTurnIndex: 起始句索引
 * - stopAfterTurnIndex: 截止句索引（播放完该句自动停止并触发 onEnd）
 * - loopTurnIndex: 单句 A-B 复读索引（自动循环并在每轮间停顿 320ms）
 * - onTurnStart(turnIdx, turnMeta), onProgress(curSec, durSec), onReady(meta), onEnd(), onError(info)
 */
function playTrack(trackId, options) {
  const opts = options || {};
  stopInternal(true);
  const token = activeToken;

  const rate = clampRate(opts.playbackRate !== undefined ? opts.playbackRate : currentRate);
  currentRate = rate;

  const ctx = ensureAudioContext();
  if (!ctx) {
    const errInfo = {
      code: -2,
      message: 'InnerAudioContext unavailable',
      offlineHint: '当前运行环境不支持原生音频组件，可先阅读双语原文练习。',
    };
    if (typeof opts.onError === 'function') {
      opts.onError(errInfo);
    }
    return Promise.resolve({ ok: false, error: errInfo });
  }

  return getTrackMeta(trackId)
    .then((entry) => {
      if (token !== activeToken) {
        return { ok: false, canceled: true };
      }

      const turns = entry && Array.isArray(entry.turns) ? entry.turns : [];
      const durationSec = entry && Number(entry.durationSec) > 0 ? Number(entry.durationSec) : 0;
      const audioUrl = resolveTrackAudioUrl(trackId, entry);

      let startSec = 0;
      let stopAtSec = null;
      let loopTurn = null;

      if (typeof opts.loopTurnIndex === 'number' && turns[opts.loopTurnIndex]) {
        loopTurn = turns[opts.loopTurnIndex];
        startSec = loopTurn.startSec;
        stopAtSec = loopTurn.endSec;
      } else {
        if (typeof opts.startTurnIndex === 'number' && turns[opts.startTurnIndex]) {
          startSec = turns[opts.startTurnIndex].startSec;
        }
        if (typeof opts.stopAfterTurnIndex === 'number' && turns[opts.stopAfterTurnIndex]) {
          stopAtSec = turns[opts.stopAfterTurnIndex].endSec;
        }
      }

      activeSession = {
        token,
        trackId,
        rate,
        turns,
        durationSec,
        stopAtSec,
        loopTurn,
        inBreathPause: false,
        lastEmittedTurn: -1,
        pendingInitialSeek: startSec > 0.01 ? startSec : null,
        onTurnStart: opts.onTurnStart,
        onProgress: opts.onProgress,
        onEnd: opts.onEnd,
        onError: opts.onError,
      };

      if (typeof opts.onReady === 'function') {
        opts.onReady({
          trackId,
          url: audioUrl,
          accent: (entry && entry.accent) || 'US',
          durationSec,
          turns,
          hasTimestamps: turns.length > 0,
        });
      }

      try {
        ctx.startTime = startSec;
        ctx.src = audioUrl;
        applyRateToContext(ctx, rate);
        ctx.play();
        playing = true;
      } catch (err) {
        stopInternal(false);
        const errInfo = {
          code: -3,
          message: (err && err.message) || '音频启动失败',
          offlineHint: '当前网络不可用，可展开双语原文继续精听练习。',
        };
        if (typeof opts.onError === 'function') {
          opts.onError(errInfo);
        }
        return { ok: false, error: errInfo };
      }

      if (turns.length > 0 && typeof opts.onTurnStart === 'function') {
        const initIdx = loopTurn
          ? loopTurn.index
          : typeof opts.startTurnIndex === 'number'
            ? opts.startTurnIndex
            : 0;
        if (turns[initIdx]) {
          activeSession.lastEmittedTurn = initIdx;
          opts.onTurnStart(initIdx, turns[initIdx]);
        }
      }

      // 50ms precision timer ensures crisp [startSec, endSec] A-B looping on iOS/Android WeChat
      pollTimer = setInterval(evaluatePlaybackTick, TICK_INTERVAL_MS);

      return {
        ok: true,
        trackId,
        url: audioUrl,
        accent: (entry && entry.accent) || 'US',
        durationSec,
      };
    })
    .catch((err) => {
      if (token !== activeToken) {
        return { ok: false, canceled: true };
      }
      stopInternal(false);
      const errInfo = {
        code: -4,
        message: (err && err.message) || '音频清单加载失败',
        offlineHint: '当前处于离线状态，可展开原文对照完成本组练习。',
      };
      if (typeof opts.onError === 'function') {
        opts.onError(errInfo);
      }
      return { ok: false, error: errInfo };
    });
}

module.exports = {
  DEFAULT_CDN_BASE,
  BREATH_PAUSE_MS,
  setCdnBaseUrl,
  getManifest,
  getTrackMeta,
  playTrack,
  stop,
  destroy,
  setPlaybackRate,
  getCurrentRate,
  isPlaying,
};
