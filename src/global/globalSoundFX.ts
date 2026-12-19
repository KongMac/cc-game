/**
 * Apex Nova Academy & Starlight Global — Overseas Native App Soundscape
 * 100% kid-safe (Apple Kids 4+/9+, COPPA/GDPR-K safe), copyright-free procedural Web Audio SFX.
 * Zero realistic weapon/gunshot audio, zero external assets, mobile WebView/Capacitor battery & GC safe.
 */

let globalFxCtx: AudioContext | null = null;
let globalFxNoiseBuffer: AudioBuffer | null = null;
let globalFxEnabled = true;

export function setGlobalFXEnabled(enabled: boolean): void {
  globalFxEnabled = enabled;
}

export function isGlobalFXEnabled(): boolean {
  return globalFxEnabled;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && globalFxCtx && globalFxCtx.state === 'running') {
      globalFxCtx.suspend().catch(() => {});
    }
  });
}

function getGlobalFxCtx(): AudioContext | null {
  if (!globalFxEnabled) return null;
  if (typeof window === 'undefined') return null;
  if (typeof document !== 'undefined' && document.hidden) return null;
  if (!globalFxCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      globalFxCtx = new AudioContextCtor();
    }
  }
  if (globalFxCtx && globalFxCtx.state === 'suspended') {
    globalFxCtx.resume().catch(() => {});
  }
  return globalFxCtx;
}

function withGlobalFxCtx(fn: (ctx: AudioContext) => void): void {
  try {
    const ctx = getGlobalFxCtx();
    if (!ctx) return;
    fn(ctx);
  } catch {
    // Gracefully ignore Web Audio errors in headless or restricted contexts
  }
}

function getGlobalFxNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (globalFxNoiseBuffer && globalFxNoiseBuffer.sampleRate === ctx.sampleRate) {
    return globalFxNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.8);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  globalFxNoiseBuffer = buffer;
  return buffer;
}

interface GlobalToneOptions {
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

function playGlobalTone(ctx: AudioContext, opts: GlobalToneOptions): void {
  const {
    type = 'sine',
    startFreq,
    endFreq,
    duration,
    volume,
    attack = 0.006,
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

interface GlobalNoiseOptions {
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

function playGlobalNoise(ctx: AudioContext, opts: GlobalNoiseOptions): void {
  const {
    duration,
    filterType,
    startFreq,
    midFreq,
    endFreq,
    midRatio = 0.42,
    q = 1.6,
    volume,
    attack = 0.006,
    delay = 0,
    swell = false,
  } = opts;
  const now = ctx.currentTime + delay;
  const safeDuration = Math.max(0.015, duration);
  const safeAttack = Math.max(0.002, Math.min(attack, safeDuration * 0.45));
  const safeVol = Math.max(0.001, volume);

  const src = ctx.createBufferSource();
  src.buffer = getGlobalFxNoiseBuffer(ctx);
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

export const GLOBAL_SFX = {
  /** Kid-Safe Sci-Fi Energy Caster: crisp synth plasma blip + prismatic sparkle */
  prismPulse(): void {
    withGlobalFxCtx((ctx) => {
      // Crisp downward crystalline plasma chirp
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 1680,
        endFreq: 420,
        duration: 0.095,
        volume: 0.15,
        attack: 0.002,
      });
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 2520,
        endFreq: 840,
        duration: 0.085,
        volume: 0.085,
        attack: 0.002,
        filterType: 'bandpass',
        filterFreq: 2800,
        filterEndFreq: 900,
        filterQ: 2.4,
      });
      // Bouncy tight energy sub-blip
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 240,
        endFreq: 95,
        duration: 0.075,
        volume: 0.13,
        attack: 0.003,
      });
      // Prismatic sparkle overtone tail
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 2093.0,
        endFreq: 2637.02,
        duration: 0.13,
        volume: 0.048,
        attack: 0.006,
        delay: 0.04,
        detune: 5,
      });
    });
  },

  /** Color Paint-Burst Launcher: playful cartoon bubble-pop + juicy paint splash */
  paintBurst(): void {
    withGlobalFxCtx((ctx) => {
      // Bouncy cork-pop launch
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 220,
        endFreq: 780,
        duration: 0.055,
        volume: 0.17,
        attack: 0.002,
      });
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 640,
        endFreq: 180,
        duration: 0.065,
        volume: 0.12,
        attack: 0.003,
        delay: 0.042,
      });

      // Juicy liquid color-paint splash sweep
      playGlobalNoise(ctx, {
        duration: 0.19,
        filterType: 'bandpass',
        startFreq: 900,
        midFreq: 3100,
        endFreq: 1200,
        midRatio: 0.35,
        q: 2.2,
        volume: 0.16,
        attack: 0.008,
        delay: 0.03,
        swell: true,
      });

      // Playful staggered paint-droplet plops
      const drops: Array<{ delay: number; start: number; end: number; vol: number }> = [
        { delay: 0.075, start: 480, end: 920, vol: 0.07 },
        { delay: 0.125, start: 620, end: 1180, vol: 0.065 },
        { delay: 0.175, start: 540, end: 1040, vol: 0.055 },
      ];
      drops.forEach((d) => {
        playGlobalTone(ctx, {
          type: 'sine',
          startFreq: d.start,
          endFreq: d.end,
          duration: 0.045,
          volume: d.vol,
          attack: 0.003,
          delay: d.delay,
        });
      });
    });
  },

  /** Harmonic Crystal Beam Lock: precision optic focus sweep + pure crystal chord lock */
  beamLockChime(): void {
    withGlobalFxCtx((ctx) => {
      // Precision crystal focus glide
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 659.25,
        endFreq: 1318.51,
        duration: 0.1,
        volume: 0.095,
        attack: 0.005,
      });
      // Optic-shutter micro-click
      playGlobalNoise(ctx, {
        duration: 0.016,
        filterType: 'highpass',
        startFreq: 4400,
        q: 2.2,
        volume: 0.075,
        attack: 0.002,
        delay: 0.075,
      });
      // Shimmering fifth + octave crystal lock
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 880.0,
        duration: 0.26,
        volume: 0.11,
        attack: 0.006,
        delay: 0.075,
      });
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.28,
        volume: 0.105,
        attack: 0.006,
        delay: 0.095,
      });
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 1318.51,
        duration: 0.24,
        volume: 0.045,
        attack: 0.008,
        delay: 0.095,
        detune: 5,
      });
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 1760.0,
        duration: 0.24,
        volume: 0.07,
        attack: 0.008,
        delay: 0.115,
      });
    });
  },

  /** Math / ELA / ESL Solved Fanfare: bright uplifting G-major-9th victory chord */
  mathSolvedFanfare(): void {
    withGlobalFxCtx((ctx) => {
      // Bright pickup arpeggio
      const pickup: Array<{ freq: number; delay: number }> = [
        { freq: 392.0, delay: 0.0 },
        { freq: 493.88, delay: 0.06 },
        { freq: 587.33, delay: 0.12 },
      ];
      pickup.forEach((n) => {
        playGlobalTone(ctx, {
          type: 'triangle',
          startFreq: n.freq,
          duration: 0.15,
          volume: 0.115,
          attack: 0.005,
          delay: n.delay,
        });
        playGlobalTone(ctx, {
          type: 'sine',
          startFreq: n.freq * 2,
          duration: 0.13,
          volume: 0.055,
          attack: 0.005,
          delay: n.delay,
        });
      });

      // Warm root foundation + sparkling G-major-9th solved chord
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 196.0,
        duration: 0.52,
        volume: 0.115,
        attack: 0.015,
        delay: 0.18,
      });
      const chordVoices = [783.99, 987.77, 1174.66, 1760.0];
      chordVoices.forEach((freq, idx) => {
        playGlobalTone(ctx, {
          type: 'triangle',
          startFreq: freq,
          duration: 0.5,
          volume: 0.088 - idx * 0.008,
          attack: 0.012,
          delay: 0.18 + idx * 0.012,
        });
        playGlobalTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: 0.52,
          volume: 0.065,
          attack: 0.014,
          delay: 0.18 + idx * 0.012,
          detune: 4,
        });
      });
      // High starlight sparkle crown
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 1567.98,
        duration: 0.4,
        volume: 0.075,
        attack: 0.01,
        delay: 0.26,
      });
      playGlobalNoise(ctx, {
        duration: 0.18,
        filterType: 'bandpass',
        startFreq: 3000,
        endFreq: 6200,
        q: 3.0,
        volume: 0.045,
        attack: 0.02,
        delay: 0.18,
        swell: true,
      });
    });
  },

  /** COPPA / Apple Kids Parental Gate Unlock: clean subtle security chime */
  parentGateUnlock(): void {
    withGlobalFxCtx((ctx) => {
      // Quiet clean vault-latch micro-click
      playGlobalNoise(ctx, {
        duration: 0.014,
        filterType: 'bandpass',
        startFreq: 3200,
        q: 2.5,
        volume: 0.055,
        attack: 0.002,
      });
      // Minimalist two-note trustworthy security chime (F5 -> C6)
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 698.46,
        duration: 0.15,
        volume: 0.095,
        attack: 0.006,
        delay: 0.015,
      });
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        duration: 0.24,
        volume: 0.105,
        attack: 0.006,
        delay: 0.105,
      });
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 2093.0,
        duration: 0.2,
        volume: 0.032,
        attack: 0.008,
        delay: 0.11,
      });
    });
  },

  /** Calm Non-Punitive Calibration Cue: warm woody marimba interval (zero harsh buzzer) */
  gentleRetry(): void {
    withGlobalFxCtx((ctx) => {
      // Warm marimba note 1 (E5)
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 659.25,
        duration: 0.16,
        volume: 0.105,
        attack: 0.006,
      });
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 1318.51,
        duration: 0.09,
        volume: 0.04,
        attack: 0.005,
        filterType: 'lowpass',
        filterFreq: 1600,
        filterEndFreq: 600,
      });

      // Warm marimba note 2 (D5)
      playGlobalTone(ctx, {
        type: 'sine',
        startFreq: 587.33,
        duration: 0.21,
        volume: 0.095,
        attack: 0.008,
        delay: 0.115,
      });
      playGlobalTone(ctx, {
        type: 'triangle',
        startFreq: 1174.66,
        duration: 0.12,
        volume: 0.035,
        attack: 0.006,
        delay: 0.115,
        filterType: 'lowpass',
        filterFreq: 1400,
        filterEndFreq: 520,
      });
    });
  },
};
