const app = getApp();
const { getListeningDrillsByScope } = require('../../data/quickVocab');
const audioPlayer = require('../../utils/audioPlayer');

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const SCOPE_OPTIONS = [
  { id: 'all', label: '全部题组' },
  { id: 'midterm', label: '期中前半册' },
  { id: 'final', label: '期末全册' },
];
const SPEED_OPTIONS = [
  { value: 0.8, label: '0.8× 拆听' },
  { value: 1.0, label: '1.0× 标准原速' },
  { value: 1.15, label: '1.15× 提速' },
];

function formatClock(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

Page({
  data: {
    optionLabels: OPTION_LABELS,
    scopeOptions: SCOPE_OPTIONS,
    speedOptions: SPEED_OPTIONS,
    activeScope: 'all',
    filteredDrills: [],
    activeDrillIndex: 0,
    currentDrill: null,
    playbackRate: 1.0,
    isPlaying: false,
    activeTurnIndex: -1,
    loopTurnIndex: -1,
    progressPct: 0,
    progressText: '0:00 / 0:00',
    showTranscript: false,
    audioNotice: '',
    answered: false,
    selectedOption: -1,
    isCorrect: false,
  },

  onLoad(options) {
    if (wx.showShareMenu) {
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
      });
    }

    const reqScope = options && (options.scope === 'midterm' || options.scope === 'final')
      ? options.scope
      : 'all';

    // 预热远端音频清单（离线或未配域名时静默降级，绝不抛错）
    audioPlayer.getManifest(false);
    this.applyScope(reqScope, 0);
  },

  onHide() {
    this.stopAudioCleanly();
  },

  onUnload() {
    this.stopAudioCleanly();
  },

  applyScope(scope, startIdx) {
    this.stopAudioCleanly();
    const list = getListeningDrillsByScope(scope);
    const safeIdx = Math.max(0, Math.min(list.length - 1, Number(startIdx) || 0));
    const drill = list[safeIdx] || null;
    const recRate = drill && drill.recommendedRate ? drill.recommendedRate : 1.0;
    audioPlayer.setPlaybackRate(recRate);

    this.setData({
      activeScope: scope,
      filteredDrills: list,
      activeDrillIndex: safeIdx,
      currentDrill: drill,
      playbackRate: recRate,
      showTranscript: false,
      audioNotice: '',
      answered: false,
      selectedOption: -1,
      isCorrect: false,
      progressPct: 0,
      progressText: '0:00 / 0:00',
    });
  },

  stopAudioCleanly() {
    audioPlayer.stop();
    this.setData({
      isPlaying: false,
      activeTurnIndex: -1,
      loopTurnIndex: -1,
    });
  },

  onSelectScope(event) {
    const nextScope = event.currentTarget.dataset.scope || 'all';
    if (nextScope === this.data.activeScope) return;
    this.applyScope(nextScope, 0);
  },

  onSelectDrill(event) {
    const idx = Number(event.currentTarget.dataset.idx);
    if (!Number.isFinite(idx) || idx === this.data.activeDrillIndex) return;
    this.applyScope(this.data.activeScope, idx);
  },

  onSelectSpeed(event) {
    const rate = Number(event.currentTarget.dataset.rate) || 1.0;
    const applied = audioPlayer.setPlaybackRate(rate);
    this.setData({ playbackRate: applied });
  },

  onTogglePlayFull() {
    const drill = this.data.currentDrill;
    if (!drill) return;

    if (this.data.isPlaying && this.data.loopTurnIndex === -1) {
      this.stopAudioCleanly();
      return;
    }

    this.setData({
      isPlaying: true,
      loopTurnIndex: -1,
      activeTurnIndex: 0,
      audioNotice: '',
      progressPct: 0,
    });

    audioPlayer.playTrack(drill.id, {
      playbackRate: this.data.playbackRate,
      onTurnStart: (turnIdx) => {
        this.setData({ activeTurnIndex: turnIdx });
      },
      onProgress: (curSec, durSec) => {
        const pct = durSec > 0 ? Math.min(100, Math.round((curSec / durSec) * 100)) : 0;
        this.setData({
          progressPct: pct,
          progressText: `${formatClock(curSec)} / ${formatClock(durSec)}`,
        });
      },
      onEnd: () => {
        this.setData({
          isPlaying: false,
          activeTurnIndex: -1,
          loopTurnIndex: -1,
          progressPct: 100,
        });
      },
      onError: (errInfo) => {
        this.setData({
          isPlaying: false,
          activeTurnIndex: -1,
          loopTurnIndex: -1,
          showTranscript: true,
          audioNotice:
            (errInfo && errInfo.offlineHint) ||
            '当前音频流暂不可用，已为您展开双语原文对照练习。',
        });
      },
    });
  },

  onToggleLoopTurn(event) {
    const drill = this.data.currentDrill;
    if (!drill) return;

    const turnIdx = Number(event.currentTarget.dataset.turn);
    if (!Number.isFinite(turnIdx)) return;

    if (this.data.isPlaying && this.data.loopTurnIndex === turnIdx) {
      this.stopAudioCleanly();
      return;
    }

    this.setData({
      isPlaying: true,
      loopTurnIndex: turnIdx,
      activeTurnIndex: turnIdx,
      audioNotice: '',
    });

    audioPlayer.playTrack(drill.id, {
      playbackRate: this.data.playbackRate,
      loopTurnIndex: turnIdx,
      onTurnStart: (idx) => {
        this.setData({ activeTurnIndex: idx });
      },
      onProgress: (curSec, durSec) => {
        const pct = durSec > 0 ? Math.min(100, Math.round((curSec / durSec) * 100)) : 0;
        this.setData({
          progressPct: pct,
          progressText: `${formatClock(curSec)} / ${formatClock(durSec)}`,
        });
      },
      onEnd: () => {
        this.setData({
          isPlaying: false,
          activeTurnIndex: -1,
          loopTurnIndex: -1,
        });
      },
      onError: (errInfo) => {
        this.setData({
          isPlaying: false,
          activeTurnIndex: -1,
          loopTurnIndex: -1,
          showTranscript: true,
          audioNotice:
            (errInfo && errInfo.offlineHint) ||
            '当前音频流暂不可用，已为您展开双语原文对照练习。',
        });
      },
    });
  },

  onToggleTranscript() {
    this.setData({ showTranscript: !this.data.showTranscript });
  },

  onPickOption(event) {
    if (this.data.answered || !this.data.currentDrill) return;
    const picked = Number(event.currentTarget.dataset.idx);
    const ok = picked === this.data.currentDrill.correctIndex;

    if (wx.vibrateShort) {
      wx.vibrateShort({ type: ok ? 'light' : 'medium' });
    }

    app.recordLocalQuizSession(1, ok ? 1 : 0);

    this.setData({
      answered: true,
      selectedOption: picked,
      isCorrect: ok,
      showTranscript: true,
    });
  },

  onNextDrill() {
    const total = this.data.filteredDrills.length;
    if (total === 0) return;
    const nextIdx = (this.data.activeDrillIndex + 1) % total;
    this.applyScope(this.data.activeScope, nextIdx);
  },

  onBackHome() {
    this.stopAudioCleanly();
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.reLaunch({ url: '/pages/home/index' });
    }
  },

  onShareAppMessage() {
    return {
      title: '星穹词域助手｜全学段英美双音精听与词汇训练工具',
      path: '/pages/home/index',
    };
  },

  onShareTimeline() {
    return {
      title: '星穹词域助手｜英美双音精听与日常词汇记忆工具',
      query: 'from=timeline',
    };
  },
});
