/**
 * 《星穹手账 · 梦想咖啡与时尚学院》 (STARLIGHT ATELIER)
 * 100% original, copyright-free procedural Web Audio API soundscape.
 * Zero external audio assets; mobile WebView & WeChat Mini-Program battery/GC safe.
 */

let starlightCtx: AudioContext | null = null;
let starlightNoiseBuffer: AudioBuffer | null = null;
let starlightSoundEnabled = true;

export function setStarlightSoundEnabled(enabled: boolean): void {
  starlightSoundEnabled = enabled;
}

export function isStarlightSoundEnabled(): boolean {
  return starlightSoundEnabled;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && starlightCtx && starlightCtx.state === 'running') {
      starlightCtx.suspend().catch(() => {});
    }
  });
}

function getStarlightCtx(): AudioContext | null {
  if (!starlightSoundEnabled) return null;
  if (typeof window === 'undefined') return null;
  if (typeof document !== 'undefined' && document.hidden) return null;
  if (!starlightCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      starlightCtx = new AudioContextCtor();
    }
  }
  if (starlightCtx && starlightCtx.state === 'suspended') {
    starlightCtx.resume().catch(() => {});
  }
  return starlightCtx;
}

function withStarlightCtx(fn: (ctx: AudioContext) => void): void {
  try {
    const ctx = getStarlightCtx();
    if (!ctx) return;
    fn(ctx);
  } catch {
    // Gracefully ignore Web Audio errors in headless or restricted contexts
  }
}

function getStarlightNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (starlightNoiseBuffer && starlightNoiseBuffer.sampleRate === ctx.sampleRate) {
    return starlightNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  starlightNoiseBuffer = buffer;
  return buffer;
}

interface StarlightToneOptions {
  type?: OscillatorType;
  startFreq: number;
  endFreq?: number;
  duration: number;
  volume: number;
  attack?: number;
  delay?: number;
  detune?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
  swell?: boolean;
  peakRatio?: number;
}

function playStarlightTone(ctx: AudioContext, opts: StarlightToneOptions): void {
  const {
    type = 'sine',
    startFreq,
    endFreq,
    duration,
    volume,
    attack = 0.008,
    delay = 0,
    detune = 0,
    filterType,
    filterFreq,
    filterEndFreq,
    filterQ = 1.0,
    swell = false,
    peakRatio = 0.35,
  } = opts;
  const now = ctx.currentTime + delay;
  const safeDuration = Math.max(0.015, duration);
  const safeAttack = Math.max(0.002, Math.min(attack, safeDuration * 0.45));
  const safeVol = Math.max(0.001, volume);

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
  if (detune !== 0) {
    osc.detune.setValueAtTime(detune, now);
  }
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + safeDuration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0008, now);
  if (swell) {
    const peakTime = now + Math.max(safeAttack, Math.min(safeDuration * peakRatio, safeDuration - 0.005));
    gain.gain.linearRampToValueAtTime(safeVol, peakTime);
  } else {
    gain.gain.linearRampToValueAtTime(safeVol, now + safeAttack);
  }
  gain.gain.exponentialRampToValueAtTime(0.0008, now + safeDuration);

  let activeFilter: BiquadFilterNode | null = null;
  if (filterType && filterFreq !== undefined) {
    activeFilter = ctx.createBiquadFilter();
    activeFilter.type = filterType;
    activeFilter.Q.setValueAtTime(filterQ, now);
    activeFilter.frequency.setValueAtTime(Math.max(20, filterFreq), now);
    if (filterEndFreq !== undefined) {
      activeFilter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEndFreq), now + safeDuration);
    }
    osc.connect(activeFilter);
    activeFilter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.onended = () => {
    try {
      osc.disconnect();
      activeFilter?.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
  };
  osc.start(now);
  osc.stop(now + safeDuration + 0.03);
}

interface StarlightNoiseOptions {
  duration: number;
  filterType: BiquadFilterType;
  startFreq: number;
  midFreq?: number;
  endFreq?: number;
  midRatio?: number;
  q?: number;
  volume: number;
  attack?: number;
  delay?: number;
  swell?: boolean;
}

function playStarlightNoise(ctx: AudioContext, opts: StarlightNoiseOptions): void {
  const {
    duration,
    filterType,
    startFreq,
    midFreq,
    endFreq,
    midRatio = 0.48,
    q = 1.4,
    volume,
    attack = 0.008,
    delay = 0,
    swell = false,
  } = opts;
  const now = ctx.currentTime + delay;
  const safeDuration = Math.max(0.015, duration);
  const safeAttack = Math.max(0.002, Math.min(attack, safeDuration * 0.45));
  const safeVol = Math.max(0.001, volume);

  const src = ctx.createBufferSource();
  src.buffer = getStarlightNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, now);
  filter.frequency.setValueAtTime(Math.max(20, startFreq), now);
  if (midFreq !== undefined) {
    const midTime = now + Math.max(0.004, Math.min(safeDuration * midRatio, safeDuration - 0.004));
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, midFreq), midTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq ?? startFreq),
      now + safeDuration
    );
  } else if (endFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + safeDuration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0008, now);
  if (swell) {
    const peakTime = now + Math.max(safeAttack, Math.min(safeDuration * midRatio, safeDuration - 0.005));
    gain.gain.linearRampToValueAtTime(safeVol, peakTime);
  } else {
    gain.gain.linearRampToValueAtTime(safeVol, now + safeAttack);
  }
  gain.gain.exponentialRampToValueAtTime(0.0008, now + safeDuration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.onended = () => {
    try {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
  };
  src.start(now);
  src.stop(now + safeDuration + 0.03);
}

const POP_PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export const STARLIGHT_SFX = {
  /** Milk-Tea Order Complete: crisp ice-cube clink + creamy rising pour sparkle */
  teaShakePour(): void {
    withStarlightCtx((ctx) => {
      // Three crisp glassy ice-cube clinks in shaker cup
      const iceClinks: Array<{ delay: number; freqA: number; freqB: number; vol: number }> = [
        { delay: 0.0, freqA: 2960, freqB: 3140, vol: 0.075 },
        { delay: 0.075, freqA: 4180, freqB: 4460, vol: 0.068 },
        { delay: 0.155, freqA: 3520, freqB: 3740, vol: 0.082 },
      ];
      iceClinks.forEach((c) => {
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: c.freqA,
          endFreq: c.freqA * 0.96,
          duration: 0.065,
          volume: c.vol,
          attack: 0.002,
          delay: c.delay,
        });
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: c.freqB,
          endFreq: c.freqB * 0.97,
          duration: 0.055,
          volume: c.vol * 0.65,
          attack: 0.002,
          delay: c.delay + 0.005,
        });
        playStarlightNoise(ctx, {
          duration: 0.02,
          filterType: 'highpass',
          startFreq: 4200,
          q: 2.0,
          volume: 0.065,
          attack: 0.002,
          delay: c.delay,
        });
      });

      // Creamy rising milk-tea pour swirl (rising pitch simulates cup filling)
      playStarlightNoise(ctx, {
        duration: 0.42,
        filterType: 'bandpass',
        startFreq: 680,
        midFreq: 1950,
        endFreq: 1320,
        midRatio: 0.62,
        q: 2.6,
        volume: 0.125,
        attack: 0.035,
        delay: 0.14,
        swell: true,
      });
      // Soft frothy bubble blips
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 520,
        endFreq: 780,
        duration: 0.065,
        volume: 0.045,
        attack: 0.006,
        delay: 0.26,
      });
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 660,
        endFreq: 990,
        duration: 0.065,
        volume: 0.048,
        attack: 0.006,
        delay: 0.36,
      });

      // Warm café order-ready sparkle bell
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        duration: 0.24,
        volume: 0.09,
        attack: 0.008,
        delay: 0.44,
      });
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 1567.98,
        duration: 0.28,
        volume: 0.07,
        attack: 0.008,
        delay: 0.52,
      });
    });
  },

  /** Cute Pet Companion: adorable soft melodic two-note happy chirp */
  petChirp(): void {
    withStarlightCtx((ctx) => {
      // First soft rising chirp
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 740,
        endFreq: 1108.73,
        duration: 0.115,
        volume: 0.13,
        attack: 0.01,
      });
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 1480,
        endFreq: 2217.46,
        duration: 0.1,
        volume: 0.04,
        attack: 0.01,
        filterType: 'lowpass',
        filterFreq: 3200,
      });

      // Delicate paw-hop micro-pop
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 340,
        endFreq: 520,
        duration: 0.042,
        volume: 0.045,
        attack: 0.004,
        delay: 0.112,
      });

      // Second playful happy melodic hop chirp
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 987.77,
        endFreq: 1479.98,
        duration: 0.16,
        volume: 0.145,
        attack: 0.01,
        delay: 0.12,
        swell: true,
        peakRatio: 0.35,
      });
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 987.77,
        endFreq: 1479.98,
        duration: 0.15,
        volume: 0.052,
        attack: 0.012,
        delay: 0.12,
        detune: 5,
        swell: true,
        peakRatio: 0.35,
      });
    });
  },

  /** Ita-Bag (痛包) Pinning: crisp enamel-pin metallic click + star shimmer */
  badgePinClick(): void {
    withStarlightCtx((ctx) => {
      // Crisp butterfly-clutch pin click
      playStarlightNoise(ctx, {
        duration: 0.016,
        filterType: 'highpass',
        startFreq: 4600,
        q: 2.4,
        volume: 0.11,
        attack: 0.002,
      });
      playStarlightTone(ctx, {
        type: 'square',
        startFreq: 2680,
        endFreq: 1420,
        duration: 0.018,
        volume: 0.06,
        attack: 0.002,
      });

      // Solid enamel-badge seat tap
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 1280,
        endFreq: 760,
        duration: 0.032,
        volume: 0.08,
        attack: 0.002,
        delay: 0.022,
      });
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 3420,
        endFreq: 2980,
        duration: 0.028,
        volume: 0.05,
        attack: 0.002,
        delay: 0.024,
      });

      // Holographic star shimmer tail
      const starNotes: Array<{ freq: number; delay: number; dur: number; vol: number }> = [
        { freq: 1318.51, delay: 0.045, dur: 0.18, vol: 0.08 },
        { freq: 1975.53, delay: 0.09, dur: 0.22, vol: 0.072 },
        { freq: 2637.02, delay: 0.135, dur: 0.26, vol: 0.06 },
      ];
      starNotes.forEach((n) => {
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: n.freq,
          duration: n.dur,
          volume: n.vol,
          attack: 0.006,
          delay: n.delay,
        });
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: n.freq,
          duration: n.dur * 0.9,
          volume: n.vol * 0.45,
          attack: 0.008,
          delay: n.delay,
          detune: 6,
        });
      });
      playStarlightNoise(ctx, {
        duration: 0.16,
        filterType: 'bandpass',
        startFreq: 3800,
        endFreq: 6800,
        q: 3.5,
        volume: 0.045,
        attack: 0.015,
        delay: 0.05,
        swell: true,
      });
    });
  },

  /** Tier-7 星穹圣光礼裙 Preview/Unlock: radiant celestial harp & chime arpeggio */
  coutureSparkle(): void {
    withStarlightCtx((ctx) => {
      // Silky stardust ribbon swoosh
      playStarlightNoise(ctx, {
        duration: 0.42,
        filterType: 'bandpass',
        startFreq: 2200,
        midFreq: 6400,
        endFreq: 3600,
        midRatio: 0.55,
        q: 3.2,
        volume: 0.065,
        attack: 0.03,
        swell: true,
      });

      // Cascading celestial F-major-9th harp arpeggio
      const harpNotes = [
        349.23, 440.0, 523.25, 659.25, 783.99, 880.0, 1046.5, 1318.51, 1567.98, 2093.0,
      ];
      harpNotes.forEach((freq, i) => {
        const delay = 0.01 + i * 0.052;
        const dur = i >= 7 ? 0.58 : 0.44;
        playStarlightTone(ctx, {
          type: 'triangle',
          startFreq: freq,
          duration: dur,
          volume: 0.088 - i * 0.003,
          attack: 0.006,
          delay,
        });
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: dur * 1.05,
          volume: 0.072,
          attack: 0.008,
          delay,
          detune: i >= 5 ? 4 : 0,
        });
      });

      // Warm velvet starlight chord bloom
      const padChord = [349.23, 523.25, 880.0];
      padChord.forEach((freq) => {
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: 0.82,
          volume: 0.052,
          attack: 0.14,
          delay: 0.28,
          swell: true,
          peakRatio: 0.38,
        });
      });
    });
  },

  /** 星音社 (NOVA ECHO) Stage Answer: upbeat pentatonic pop-rhythm chord chime */
  concertBeatChime(combo = 1): void {
    withStarlightCtx((ctx) => {
      const idx = Math.max(0, Math.min(4, Math.floor(combo) - 1));
      const root = POP_PENTATONIC_HZ[idx];
      const third = POP_PENTATONIC_HZ[idx + 2];
      const fifth = POP_PENTATONIC_HZ[idx + 3];

      // Upbeat pop synth-kick + crisp snap beat
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 150,
        endFreq: 56,
        duration: 0.075,
        volume: 0.13,
        attack: 0.003,
      });
      playStarlightNoise(ctx, {
        duration: 0.042,
        filterType: 'bandpass',
        startFreq: 2400,
        endFreq: 3600,
        q: 1.8,
        volume: 0.085,
        attack: 0.003,
        delay: 0.008,
      });

      // Bright rhythmic pop synth-bell triad
      const chord = [
        { freq: root, delay: 0.01, vol: 0.125 },
        { freq: third, delay: 0.052, vol: 0.115 },
        { freq: fifth, delay: 0.095, vol: 0.12 },
      ];
      chord.forEach((n) => {
        playStarlightTone(ctx, {
          type: 'triangle',
          startFreq: n.freq,
          duration: 0.22,
          volume: n.vol,
          attack: 0.006,
          delay: n.delay,
        });
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: n.freq,
          duration: 0.26,
          volume: n.vol * 0.6,
          attack: 0.008,
          delay: n.delay,
          detune: 5,
        });
      });

      // Celebratory high pop sparkle when streak combo >= 3
      if (combo >= 3) {
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: root * 2,
          duration: 0.3,
          volume: 0.085,
          attack: 0.008,
          delay: 0.14,
        });
        playStarlightTone(ctx, {
          type: 'sine',
          startFreq: fifth * 2,
          duration: 0.26,
          volume: 0.06,
          attack: 0.008,
          delay: 0.185,
        });
      }
    });
  },

  /** Pet Travel Postcard: cozy warm wooden wax-seal stamp sound */
  postcardStamp(): void {
    withStarlightCtx((ctx) => {
      // Warm wooden stamp handle press onto parchment
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 215,
        endFreq: 82,
        duration: 0.095,
        volume: 0.21,
        attack: 0.004,
      });
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 380,
        endFreq: 160,
        duration: 0.085,
        volume: 0.12,
        attack: 0.004,
        filterType: 'lowpass',
        filterFreq: 780,
      });
      playStarlightNoise(ctx, {
        duration: 0.07,
        filterType: 'lowpass',
        startFreq: 950,
        endFreq: 240,
        q: 1.0,
        volume: 0.14,
        attack: 0.003,
      });

      // Soft tactile warm wax-seal press rustle
      playStarlightNoise(ctx, {
        duration: 0.065,
        filterType: 'bandpass',
        startFreq: 1450,
        endFreq: 720,
        q: 1.6,
        volume: 0.065,
        attack: 0.008,
        delay: 0.032,
      });

      // Cozy wooden marimba double-chime confirmation
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 783.99,
        duration: 0.15,
        volume: 0.085,
        attack: 0.006,
        delay: 0.075,
      });
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        duration: 0.18,
        volume: 0.09,
        attack: 0.006,
        delay: 0.145,
      });
    });
  },

  /** Soft pastel marimba UI tap for tabs & drawer transitions */
  softTap(): void {
    withStarlightCtx((ctx) => {
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 690,
        endFreq: 520,
        duration: 0.048,
        volume: 0.065,
        attack: 0.003,
      });
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 1380,
        endFreq: 1080,
        duration: 0.035,
        volume: 0.03,
        attack: 0.003,
      });
    });
  },

  /** Calm warm calibration cue (non-harsh, zero shame buzzer for 星光偏差 · 温柔校准) */
  gentleCalibrate(): void {
    withStarlightCtx((ctx) => {
      playStarlightTone(ctx, {
        type: 'sine',
        startFreq: 587.33,
        endFreq: 523.25,
        duration: 0.16,
        volume: 0.085,
        attack: 0.012,
      });
      playStarlightTone(ctx, {
        type: 'triangle',
        startFreq: 440.0,
        duration: 0.22,
        volume: 0.075,
        attack: 0.015,
        delay: 0.11,
        filterType: 'lowpass',
        filterFreq: 1200,
      });
    });
  },
};
