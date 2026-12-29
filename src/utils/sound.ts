import { FieldMixer, warmRangeSamples, type AtelierCue, type Cue, type Space } from './fieldAudio';
import type { LootRarity } from '../types/game';
import { getListeningAudioEntry } from '../data/listeningAudioManifest';
import { getConfiguredTtsBaseUrl, isWeChatMpLearningMode } from './mpCompliance';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let soundEnabledGlobal = true;
let mixer: FieldMixer | undefined;
let field: Space | undefined;

function speechActive() {
  const speech = window.speechSynthesis;
  return Boolean(speech?.speaking || speech?.pending ||
    (activeFallbackAudio && !activeFallbackAudio.paused) ||
    (listeningAudioEl && !listeningAudioEl.paused));
}

// Bind the soundscape to the actual mounted scene and drop stale React cleanups.
export function bindFieldAudio(map: string, weather: string, quiet = false) {
  if (isWeChatMpLearningMode()) return;
  const current = { map, weather, quiet };
  field = current;
  if (!mixer && soundEnabledGlobal) warmRangeSamples();
  mixer?.setScene(current);
  return () => {
    if (field !== current) return;
    field = undefined;
    mixer?.setScene();
  };
}

function recordedCue(id: Cue, combo?: number) {
  if (!soundEnabledGlobal) return true;
  if (isWeChatMpLearningMode()) return false;
  return getCtx() && mixer?.cue(id, combo);
}

export function playAtelierCue(cue: AtelierCue) {
  return recordedCue(cue);
}

// Both themes use the same mobile unlock, gain control and speech-priority bus.
export function atelierAudioContext() {
  return getCtx();
}

export function effectOutput(ctx: AudioContext): AudioNode {
  return mixer?.bus ?? ctx.destination;
}

function recordedWeapon(profile: string) {
  if (!soundEnabledGlobal) return true;
  return getCtx() && mixer?.weapon(profile);
}

export function setGlobalSoundEnabled(enabled: boolean) {
  if (soundEnabledGlobal === enabled) return;
  soundEnabledGlobal = enabled;
  mixer?.mute(!enabled);
  if (!enabled) stopSpeech();
  else getCtx();
}

export function isSoundEnabled(): boolean {
  return soundEnabledGlobal;
}

function getCtx(): AudioContext | null {
  if (!soundEnabledGlobal) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      try {
        audioCtx = new AudioContextCtor({ latencyHint: 'interactive' });
        mixer = new FieldMixer(audioCtx, speechActive);
        if (!isWeChatMpLearningMode()) {
          mixer.prime();
          mixer.setScene(field);
        }
      } catch {
        // Older WebViews can still use the original lightweight synthesis graph.
      }
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.14,
  delay = 0,
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(effectOutput(ctx));
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoiseBurst(
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  volume = 0.16,
  delay = 0,
  q = 1.2
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(effectOutput(ctx));
  src.start(now);
  src.stop(now + duration + 0.02);
}

let longNoiseBuffer: AudioBuffer | null = null;

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend().catch(() => {});
    }
  });
}

function withAudioCtx(fn: (ctx: AudioContext) => void): void {
  try {
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = getCtx();
    if (!ctx) return;
    fn(ctx);
  } catch {
    // Gracefully ignore Web Audio errors in headless or restricted contexts
  }
}

function getLongNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (longNoiseBuffer && longNoiseBuffer.sampleRate === ctx.sampleRate) return longNoiseBuffer;
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  longNoiseBuffer = buffer;
  return buffer;
}

interface SweptNoiseOptions {
  duration: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  midFreq?: number;
  midRatio?: number;
  q?: number;
  volume: number;
  attack?: number;
  delay?: number;
  swell?: boolean;
}

function playSweptNoise(ctx: AudioContext, opts: SweptNoiseOptions): void {
  const {
    duration,
    filterType,
    startFreq,
    endFreq,
    midFreq,
    midRatio = 0.42,
    q = 1.2,
    volume,
    attack = 0.01,
    delay = 0,
    swell = false,
  } = opts;
  const now = ctx.currentTime + delay;
  const safeDuration = Math.max(0.015, duration);
  const safeAttack = Math.max(0.002, Math.min(attack, safeDuration * 0.45));
  const safeVol = Math.max(0.001, volume);

  const src = ctx.createBufferSource();
  src.buffer = getLongNoiseBuffer(ctx);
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
  gain.connect(effectOutput(ctx));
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

interface ShapedToneOptions {
  type: OscillatorType;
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

function playShapedTone(ctx: AudioContext, opts: ShapedToneOptions): void {
  const {
    type,
    startFreq,
    endFreq,
    duration,
    volume,
    attack = 0.01,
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

  gain.connect(effectOutput(ctx));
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

type MpEnergyPulseVariant =
  | 'standard'
  | 'rapid'
  | 'spread'
  | 'precision'
  | 'heavy'
  | 'beam'
  | 'chime'
  | 'burst';

/**
 * WeChat Mini-Program Learning Mode (mp_mode=learning):
 * Soft, crisp sci-fi star-energy pulse audio replacing realistic gunpowder/explosive blasts.
 */
function playMpStarEnergyPulse(variant: MpEnergyPulseVariant = 'standard'): void {
  withAudioCtx((ctx) => {
    if (variant === 'rapid') {
      [0, 0.052].forEach((delay, idx) => {
        const lift = 1 + idx * 0.08;
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1480 * lift,
          endFreq: 720 * lift,
          duration: 0.052,
          volume: 0.095,
          attack: 0.003,
          delay,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 2220 * lift,
          endFreq: 1320 * lift,
          duration: 0.044,
          volume: 0.045,
          attack: 0.003,
          delay,
          filterType: 'bandpass',
          filterFreq: 2400,
          filterQ: 2.0,
        });
      });
      return;
    }

    if (variant === 'spread') {
      [880, 1108.73, 1318.51].forEach((freq, idx) => {
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: freq,
          endFreq: freq * 0.56,
          duration: 0.085,
          volume: 0.085,
          attack: 0.004,
          delay: idx * 0.014,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: freq * 1.5,
          endFreq: freq * 0.9,
          duration: 0.07,
          volume: 0.042,
          attack: 0.004,
          delay: idx * 0.014,
        });
      });
      return;
    }

    if (variant === 'precision') {
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1760,
        endFreq: 880,
        duration: 0.13,
        volume: 0.115,
        attack: 0.004,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 2637.02,
        endFreq: 1760,
        duration: 0.14,
        volume: 0.052,
        attack: 0.006,
        delay: 0.012,
        detune: 5,
      });
      return;
    }

    if (variant === 'heavy') {
      [0, 0.078].forEach((delay) => {
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 660,
          endFreq: 330,
          duration: 0.085,
          volume: 0.11,
          attack: 0.004,
          delay,
          filterType: 'lowpass',
          filterFreq: 1400,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1320,
          endFreq: 660,
          duration: 0.072,
          volume: 0.068,
          attack: 0.004,
          delay,
        });
      });
      return;
    }

    if (variant === 'beam') {
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 520,
        endFreq: 1760,
        duration: 0.08,
        volume: 0.09,
        attack: 0.006,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1567.98,
        endFreq: 783.99,
        duration: 0.14,
        volume: 0.11,
        attack: 0.005,
        delay: 0.065,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 2349.32,
        endFreq: 1318.51,
        duration: 0.12,
        volume: 0.048,
        attack: 0.005,
        delay: 0.072,
      });
      return;
    }

    if (variant === 'chime') {
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 659.25,
        endFreq: 523.25,
        duration: 0.15,
        volume: 0.1,
        attack: 0.004,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1975.53,
        endFreq: 1318.51,
        duration: 0.14,
        volume: 0.055,
        attack: 0.006,
        delay: 0.012,
      });
      return;
    }

    if (variant === 'burst') {
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 240,
        endFreq: 96,
        duration: 0.22,
        volume: 0.14,
        attack: 0.008,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 523.25,
        endFreq: 783.99,
        duration: 0.24,
        volume: 0.08,
        attack: 0.01,
        delay: 0.015,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        endFreq: 1567.98,
        duration: 0.22,
        volume: 0.055,
        attack: 0.012,
        delay: 0.025,
      });
      return;
    }

    // Default 'standard': crisp crystal star-energy pulse
    playShapedTone(ctx, {
      type: 'sine',
      startFreq: 1180,
      endFreq: 540,
      duration: 0.075,
      volume: 0.11,
      attack: 0.003,
    });
    playShapedTone(ctx, {
      type: 'triangle',
      startFreq: 2360,
      endFreq: 1320,
      duration: 0.06,
      volume: 0.055,
      attack: 0.003,
      filterType: 'bandpass',
      filterFreq: 2400,
      filterQ: 1.8,
    });
  });
}

export const SFX = {
  footstep(fast: boolean) {
    if (soundEnabledGlobal && !isWeChatMpLearningMode()) mixer?.step(fast);
  },

  incoming(dx: number, dz: number, yaw: number, sniper: boolean) {
    if (soundEnabledGlobal && !isWeChatMpLearningMode()) mixer?.incoming(dx, dz, yaw, sniper);
  },

  /** Crisp tactile UI click */
  click() {
    if (recordedCue('click')) return;
    playTone(720, 0.045, 'square', 0.045, 0, 440);
  },

  /** Mechanical keypad tap for hands-on spelling crates */
  keyTap() {
    if (recordedCue('keyTap')) return;
    playNoiseBurst(0.03, 'bandpass', 2400, 0.09, 0, 2.0);
    playTone(540, 0.035, 'triangle', 0.06, 0, 320);
  },

  /** Realistic suppressed tactical rifle shot (punchy bass + sharp crack + bolt click) */
  rifleShot(overdrive = false) {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse(overdrive ? 'precision' : 'standard');
      return;
    }
    if (recordedWeapon(overdrive ? 'heavy' : 'm4a1')) return;
    playNoiseBurst(0.085, 'bandpass', overdrive ? 1900 : 1450, 0.22, 0, 0.9);
    playTone(overdrive ? 210 : 165, 0.09, 'sawtooth', 0.16, 0, 42);
    playTone(980, 0.035, 'square', 0.05, 0.03, 620);
  },

  /** Signature realistic Web Audio gunshot tailored to each equipped firearm! */
  weaponFire(
    archetype:
      | 'm4a1'
      | 'mp5'
      | 'hk416'
      | 'scarh'
      | 'awm'
      | 'railgun'
      | 'vector'
      | 'vector_pulse'
      | 'sonic'
      | 'm870'
      | 'm870_dragon'
      | 'dragon'
      | 'k437'
      | 'k437_blade'
      | 'excalibur'
      | 'lmg'
      | 'lmg_belt'
      | 'pistol'
      | 'pistol_heavy'
      | 'deagle'
      | 'bow'
      | 'tactical_bow'
      | 'ak_pattern'
      | 'bullpup'
      | 'rifle'
      | 'smg'
      | 'heavy'
      | 'sniper' = 'm4a1'
  ) {
    if (isWeChatMpLearningMode()) {
      if (archetype === 'sonic' || archetype === 'vector' || archetype === 'vector_pulse' || archetype === 'mp5' || archetype === 'smg') {
        playMpStarEnergyPulse('rapid');
      } else if (archetype === 'dragon' || archetype === 'm870' || archetype === 'm870_dragon') {
        playMpStarEnergyPulse('spread');
      } else if (archetype === 'awm' || archetype === 'sniper' || archetype === 'excalibur' || archetype === 'k437' || archetype === 'k437_blade') {
        playMpStarEnergyPulse('precision');
      } else if (archetype === 'lmg' || archetype === 'lmg_belt' || archetype === 'scarh' || archetype === 'heavy') {
        playMpStarEnergyPulse('heavy');
      } else if (archetype === 'railgun') {
        playMpStarEnergyPulse('beam');
      } else if (archetype === 'bow' || archetype === 'tactical_bow') {
        playMpStarEnergyPulse('chime');
      } else {
        playMpStarEnergyPulse('standard');
      }
      return;
    }
    if (archetype === 'sonic' || archetype === 'vector' || archetype === 'vector_pulse') {
      this.fireSonicVector();
    } else if (archetype === 'dragon' || archetype === 'm870' || archetype === 'm870_dragon') {
      this.fireDragonShotgun();
    } else if (archetype === 'excalibur' || archetype === 'k437' || archetype === 'k437_blade') {
      this.fireExcaliburRifle();
    } else if (archetype === 'lmg' || archetype === 'lmg_belt') {
      this.fireHeavyLmg();
    } else if (archetype === 'pistol' || archetype === 'pistol_heavy' || archetype === 'deagle') {
      this.fireDesertEagle(archetype);
    } else if (archetype === 'bow' || archetype === 'tactical_bow') {
      this.fireTacticalBow();
    } else if (archetype === 'mp5' || archetype === 'smg') {
      if (recordedWeapon(archetype)) return;
      // Silenced rapid 2-round SMG phut-phut
      [0, 0.075].forEach((d) => {
        playNoiseBurst(0.055, 'bandpass', 2100, 0.17, d, 1.4);
        playTone(230, 0.06, 'triangle', 0.12, d, 75);
      });
    } else if (archetype === 'hk416') {
      if (recordedWeapon(archetype)) return;
      // Tactical crisp 3-round spec-ops burst!
      [0, 0.068, 0.136].forEach((d) => {
        playNoiseBurst(0.068, 'bandpass', 1650, 0.2, d, 1.0);
        playTone(185, 0.075, 'sawtooth', 0.15, d, 50);
      });
    } else if (archetype === 'scarh' || archetype === 'heavy') {
      if (recordedWeapon(archetype)) return;
      // Heavy 7.62mm booming battle rifle punch
      playNoiseBurst(0.13, 'lowpass', 1200, 0.26, 0, 0.7);
      playNoiseBurst(0.07, 'highpass', 2200, 0.14, 0, 1.1);
      playTone(135, 0.15, 'sawtooth', 0.22, 0, 32);
      playTone(860, 0.04, 'square', 0.06, 0.05, 420);
    } else if (archetype === 'awm' || archetype === 'sniper') {
      if (recordedWeapon(archetype)) return;
      // Thunderous .338 Magnum sniper crack + metallic bolt-action clack-clack!
      playNoiseBurst(0.22, 'lowpass', 950, 0.3, 0, 0.6);
      playNoiseBurst(0.09, 'bandpass', 2600, 0.22, 0, 0.9);
      playTone(115, 0.24, 'sawtooth', 0.25, 0, 26);
      // Crisp bolt-cycle after shot
      playNoiseBurst(0.04, 'highpass', 3000, 0.1, 0.24, 2.2);
      playTone(1250, 0.045, 'square', 0.06, 0.25, 920);
      playTone(1480, 0.05, 'square', 0.06, 0.34, 1720);
    } else if (archetype === 'railgun') {
      // Electromagnetic hyper-plasma charge whine + bass blast!
      playTone(320, 0.09, 'sine', 0.14, 0, 1950);
      playNoiseBurst(0.18, 'bandpass', 2400, 0.24, 0.07, 1.3);
      playTone(140, 0.26, 'sawtooth', 0.24, 0.07, 28);
      playTone(1680, 0.14, 'triangle', 0.12, 0.08, 420);
    } else {
      // M4-T balanced tactical crack
      this.rifleShot(archetype === 'ak_pattern');
    }
  },

  /** Crisp bullet snap into magazine (Phase 1 brief load) */
  loadBullet() {
    if (recordedCue('loadBullet')) return;
    playNoiseBurst(0.035, 'highpass', 2800, 0.12, 0, 2.0);
    playTone(880, 0.05, 'square', 0.07, 0, 1320);
    playTone(420, 0.05, 'triangle', 0.08, 0.04, 280);
  },

  /** Metallic magazine insert + bolt rack reload */
  reloadWeapon() {
    if (recordedCue('reloadWeapon')) return;
    playNoiseBurst(0.05, 'bandpass', 1800, 0.12, 0, 1.8);
    playTone(340, 0.06, 'square', 0.07, 0, 220);
    playNoiseBurst(0.045, 'highpass', 2600, 0.13, 0.14, 2.0);
    playTone(920, 0.06, 'square', 0.08, 0.15, 1460);
    playTone(1180, 0.07, 'triangle', 0.09, 0.24, 680);
  },

  /** Crisp headshot kill confirm + rising combo chime */
  hit(combo = 1) {
    if (recordedCue('hit', combo)) return;
    // Classic crisp hitmarker snap
    playNoiseBurst(0.04, 'highpass', 3200, 0.16, 0, 1.5);
    const base = 520 + Math.min(combo, 7) * 60;
    playTone(base, 0.09, 'triangle', 0.17, 0.01, base * 1.25);
    playTone(base * 1.5, 0.16, 'sine', 0.15, 0.06);
    if (combo >= 3) {
      playTone(base * 2, 0.22, 'triangle', 0.13, 0.12);
    }
  },

  /** Metallic bullet ricochet on wrong decoy hit */
  ricochet() {
    if (recordedCue('ricochet')) return;
    playTone(1850, 0.14, 'sawtooth', 0.1, 0, 620);
    playNoiseBurst(0.07, 'highpass', 2600, 0.11, 0.02);
  },

  /** Armor damage thud */
  damage() {
    if (recordedCue('damage')) return;
    playTone(160, 0.19, 'sawtooth', 0.16, 0, 58);
    playNoiseBurst(0.12, 'lowpass', 500, 0.15, 0.02);
  },

  /** Tactical jump boost */
  jump() {
    if (recordedCue('jump')) return;
    playTone(210, 0.11, 'sine', 0.08, 0, 440);
  },

  /** Armor medkit / type-to-heal confirmation */
  heal() {
    playTone(440, 0.11, 'sine', 0.14, 0, 660);
    playTone(660, 0.14, 'triangle', 0.14, 0.08, 880);
    playTone(1100, 0.22, 'sine', 0.12, 0.17);
  },

  /** Energy shield block clang */
  shieldBlock() {
    if (recordedCue('shieldBlock')) return;
    playTone(380, 0.14, 'sine', 0.16, 0, 860);
    playTone(980, 0.2, 'triangle', 0.13, 0.05);
  },

  /** Radar ping pulse */
  scanner() {
    playTone(880, 0.12, 'sine', 0.11, 0, 1320);
    playTone(1320, 0.18, 'sine', 0.1, 0.11, 1760);
    playTone(1760, 0.2, 'sine', 0.07, 0.22);
  },

  /** Voxel anvil / tactical crafting sound */
  craft() {
    playNoiseBurst(0.06, 'bandpass', 2200, 0.14, 0);
    playTone(340, 0.09, 'square', 0.12, 0, 220);
    playTone(680, 0.14, 'triangle', 0.15, 0.08, 920);
    playTone(1040, 0.24, 'sine', 0.14, 0.16);
  },

  /** Floor loot pickup pop */
  pickup(rarity: LootRarity) {
    if (rarity === 'mythic' || rarity === 'legendary') {
      // Iconic "出大红" bass drop + crystalline fanfare!
      playTone(130, 0.35, 'sawtooth', 0.18, 0, 55);
      playTone(523.25, 0.15, 'triangle', 0.18, 0.04);
      playTone(659.25, 0.15, 'triangle', 0.18, 0.13);
      playTone(783.99, 0.18, 'triangle', 0.19, 0.22);
      playTone(1046.5, 0.42, 'sine', 0.22, 0.32);
      playTone(1318.5, 0.36, 'sine', 0.14, 0.42);
    } else if (rarity === 'epic' || rarity === 'rare') {
      playTone(587.33, 0.12, 'triangle', 0.14, 0);
      playTone(880, 0.22, 'sine', 0.15, 0.09);
    } else {
      playTone(540, 0.09, 'sine', 0.11, 0, 740);
    }
  },

  /** Alias for backward compatibility */
  loot(rarity: LootRarity) {
    this.pickup(rarity);
  },

  /** Radio squelch beep for Haidian SIGINT listening broadcasts */
  radioBeep() {
    playNoiseBurst(0.05, 'bandpass', 2800, 0.1, 0, 2.2);
    playTone(1040, 0.08, 'sine', 0.09, 0.02, 1280);
  },

  /** Helicopter extraction victory fanfare */
  extractSuccess() {
    playNoiseBurst(0.24, 'lowpass', 320, 0.12, 0);
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      playTone(n, 0.24, 'triangle', 0.16, i * 0.085);
    });
  },

  /** Frag Grenade: deep sub-bass boom + filtered burst noise + metallic shrapnel crackle */
  fragExplode(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('burst');
      return;
    }
    if (recordedCue('fragExplode')) return;
    withAudioCtx((ctx) => {
      // Initial detonation crack & mid-low punch
      playSweptNoise(ctx, {
        duration: 0.15,
        filterType: 'bandpass',
        startFreq: 1850,
        endFreq: 320,
        q: 0.9,
        volume: 0.24,
        attack: 0.004,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 240,
        endFreq: 46,
        duration: 0.13,
        volume: 0.22,
        attack: 0.004,
      });

      // Deep sub-bass boom + gritty low-end body
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 118,
        endFreq: 24,
        duration: 0.56,
        volume: 0.3,
        attack: 0.008,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 84,
        endFreq: 22,
        duration: 0.48,
        volume: 0.18,
        attack: 0.006,
        filterType: 'lowpass',
        filterFreq: 270,
        filterEndFreq: 65,
      });

      // Rolling debris blast tail
      playSweptNoise(ctx, {
        duration: 0.62,
        filterType: 'lowpass',
        startFreq: 960,
        endFreq: 140,
        q: 0.8,
        volume: 0.26,
        attack: 0.012,
        delay: 0.018,
      });

      // Metallic shrapnel crackle & flying fragment pings
      const shrapnelHits: Array<{ delay: number; freq: number; dur: number; vol: number }> = [
        { delay: 0.055, freq: 3800, dur: 0.032, vol: 0.11 },
        { delay: 0.105, freq: 2750, dur: 0.038, vol: 0.095 },
        { delay: 0.165, freq: 4600, dur: 0.028, vol: 0.085 },
        { delay: 0.235, freq: 3100, dur: 0.04, vol: 0.07 },
        { delay: 0.32, freq: 4200, dur: 0.035, vol: 0.055 },
      ];
      shrapnelHits.forEach((hit) => {
        playSweptNoise(ctx, {
          duration: hit.dur,
          filterType: 'bandpass',
          startFreq: hit.freq,
          endFreq: hit.freq * 0.62,
          q: 3.4,
          volume: hit.vol,
          attack: 0.003,
          delay: hit.delay,
        });
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 3250,
        endFreq: 1380,
        duration: 0.075,
        volume: 0.045,
        attack: 0.003,
        delay: 0.09,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 2680,
        endFreq: 1120,
        duration: 0.08,
        volume: 0.04,
        attack: 0.003,
        delay: 0.19,
      });
    });
  },

  /** Tactical Smoke Grenade: sharp canister pop + smooth sweeping bandpass white-noise hiss (~0.8s) */
  smokeHiss(): void {
    withAudioCtx((ctx) => {
      // Sharp canister primer pop + aluminum ping
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 430,
        endFreq: 108,
        duration: 0.065,
        volume: 0.18,
        attack: 0.003,
      });
      playSweptNoise(ctx, {
        duration: 0.048,
        filterType: 'bandpass',
        startFreq: 2650,
        endFreq: 1200,
        q: 2.0,
        volume: 0.2,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1940,
        endFreq: 1620,
        duration: 0.055,
        volume: 0.05,
        attack: 0.003,
        delay: 0.008,
      });

      // Smooth ~0.82s sweeping pressurized bandpass white-noise hiss
      playSweptNoise(ctx, {
        duration: 0.82,
        filterType: 'bandpass',
        startFreq: 1150,
        midFreq: 3350,
        endFreq: 1480,
        midRatio: 0.34,
        q: 1.65,
        volume: 0.2,
        attack: 0.065,
        delay: 0.038,
      });
      // Airy upper-band steam sizzle for realism
      playSweptNoise(ctx, {
        duration: 0.76,
        filterType: 'highpass',
        startFreq: 3500,
        endFreq: 2150,
        q: 0.9,
        volume: 0.085,
        attack: 0.085,
        delay: 0.055,
      });
    });
  },

  /** Recon Arrow: futuristic tactical sonar ping + harmonic high-tech sweep */
  reconPulse(): void {
    withAudioCtx((ctx) => {
      // Telemetry lock micro-chirp
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2420,
        endFreq: 3240,
        duration: 0.038,
        volume: 0.08,
        attack: 0.003,
      });

      // Signature crystalline sonar ping + octave & fifth harmonics
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        endFreq: 1328,
        duration: 0.5,
        volume: 0.17,
        attack: 0.008,
        delay: 0.02,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2637.02,
        duration: 0.35,
        volume: 0.08,
        attack: 0.008,
        delay: 0.025,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1975.53,
        duration: 0.28,
        volume: 0.055,
        attack: 0.01,
        delay: 0.03,
      });

      // High-tech harmonic radar scan sweep + subtle bounce echo
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 340,
        endFreq: 1760,
        duration: 0.34,
        volume: 0.11,
        attack: 0.018,
        delay: 0.045,
      });
      playSweptNoise(ctx, {
        duration: 0.42,
        filterType: 'bandpass',
        startFreq: 920,
        endFreq: 4200,
        q: 4.5,
        volume: 0.08,
        attack: 0.04,
        delay: 0.04,
        swell: true,
        midRatio: 0.45,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.32,
        volume: 0.075,
        attack: 0.012,
        delay: 0.26,
      });
    });
  },

  /** Combat Stim: crisp pneumatic injector click + uplifting dual-oscillator heal chime */
  stimInject(): void {
    withAudioCtx((ctx) => {
      // Crisp pneumatic injector latch click
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 1480,
        endFreq: 620,
        duration: 0.028,
        volume: 0.085,
        attack: 0.002,
      });
      playSweptNoise(ctx, {
        duration: 0.024,
        filterType: 'highpass',
        startFreq: 3400,
        q: 1.8,
        volume: 0.13,
        attack: 0.002,
      });

      // Compressed-air micro-hiss
      playSweptNoise(ctx, {
        duration: 0.095,
        filterType: 'bandpass',
        startFreq: 4200,
        endFreq: 1750,
        q: 2.2,
        volume: 0.14,
        attack: 0.008,
        delay: 0.022,
      });

      // Uplifting dual-oscillator heal chime (sine + detuned warm triangle pair)
      const chimeNotes = [523.25, 659.25, 783.99, 1046.5];
      chimeNotes.forEach((freq, i) => {
        const delay = 0.085 + i * 0.068;
        const dur = i === chimeNotes.length - 1 ? 0.34 : 0.19;
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: dur,
          volume: 0.125,
          attack: 0.012,
          delay,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: freq,
          duration: dur * 0.92,
          volume: 0.068,
          attack: 0.014,
          delay,
          detune: 7,
        });
      });
      // Top harmonic sparkle
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.28,
        volume: 0.07,
        attack: 0.015,
        delay: 0.31,
      });
    });
  },

  /** EMP / C4 Armor-Breaker: electric arc zap + descending bass power-down wobble */
  empDetonate(): void {
    withAudioCtx((ctx) => {
      // High-voltage electric arc zaps
      const zaps: Array<{ delay: number; start: number; end: number; dur: number; vol: number }> = [
        { delay: 0, start: 2900, end: 680, dur: 0.055, vol: 0.14 },
        { delay: 0.036, start: 3450, end: 920, dur: 0.05, vol: 0.13 },
        { delay: 0.078, start: 2150, end: 420, dur: 0.075, vol: 0.12 },
      ];
      zaps.forEach((z) => {
        playShapedTone(ctx, {
          type: 'sawtooth',
          startFreq: z.start,
          endFreq: z.end,
          duration: z.dur,
          volume: z.vol,
          attack: 0.002,
          delay: z.delay,
          filterType: 'bandpass',
          filterFreq: 2400,
          filterEndFreq: 900,
          filterQ: 2.2,
        });
      });
      playSweptNoise(ctx, {
        duration: 0.18,
        filterType: 'bandpass',
        startFreq: 5200,
        endFreq: 1400,
        q: 3.2,
        volume: 0.19,
        attack: 0.003,
      });

      // Descending EMP bass power-down wobble with decelerating LFO filter modulation
      const start = ctx.currentTime + 0.04;
      const dur = 0.62;
      const carrier = ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(240, start);
      carrier.frequency.exponentialRampToValueAtTime(34, start + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(4.2, start);
      filter.frequency.setValueAtTime(1350, start);
      filter.frequency.exponentialRampToValueAtTime(140, start + dur);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(16, start);
      lfo.frequency.exponentialRampToValueAtTime(4.5, start + dur);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(360, start);
      lfoDepth.gain.exponentialRampToValueAtTime(45, start + dur);

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0008, start);
      amp.gain.linearRampToValueAtTime(0.21, start + 0.025);
      amp.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      lfo.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);
      carrier.connect(filter);
      filter.connect(amp);
      amp.connect(effectOutput(ctx));

      carrier.start(start);
      lfo.start(start);
      carrier.stop(start + dur + 0.03);
      lfo.stop(start + dur + 0.03);

      // Supporting clean sub-bass drop
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 140,
        endFreq: 28,
        duration: 0.62,
        volume: 0.22,
        attack: 0.014,
        delay: 0.04,
      });
    });
  },

  /** Tank Boss 120mm Cannon: heavy low-end cannon thump + resonant metallic barrel ring */
  tankCannon(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('burst');
      return;
    }
    if (recordedCue('tankCannon')) return;
    withAudioCtx((ctx) => {
      // Thunderous 120mm muzzle shockwave + sharp exit crack
      playSweptNoise(ctx, {
        duration: 0.48,
        filterType: 'lowpass',
        startFreq: 1500,
        endFreq: 180,
        q: 0.8,
        volume: 0.3,
        attack: 0.005,
      });
      playSweptNoise(ctx, {
        duration: 0.11,
        filterType: 'bandpass',
        startFreq: 2200,
        endFreq: 650,
        q: 0.9,
        volume: 0.22,
        attack: 0.003,
      });

      // Heavy low-end cannon thump
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 135,
        endFreq: 24,
        duration: 0.52,
        volume: 0.32,
        attack: 0.005,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 98,
        endFreq: 26,
        duration: 0.42,
        volume: 0.22,
        attack: 0.005,
        filterType: 'lowpass',
        filterFreq: 320,
        filterEndFreq: 70,
      });

      // Steel breech & barrel resonant metallic ring (inharmonic partials)
      const partials: Array<{ type: OscillatorType; freq: number; dur: number; vol: number }> = [
        { type: 'sine', freq: 412, dur: 0.65, vol: 0.09 },
        { type: 'triangle', freq: 685, dur: 0.52, vol: 0.065 },
        { type: 'sine', freq: 1140, dur: 0.38, vol: 0.045 },
        { type: 'sine', freq: 1790, dur: 0.26, vol: 0.025 },
      ];
      partials.forEach((p) => {
        playShapedTone(ctx, {
          type: p.type,
          startFreq: p.freq,
          endFreq: p.freq * 0.985,
          duration: p.dur,
          volume: p.vol,
          attack: 0.008,
          delay: 0.025,
        });
      });
    });
  },

  /** Attack Gunship / Fighter Drone: short Doppler jet & rotor whoosh sweep */
  aircraftPass(): void {
    if (recordedCue('aircraftPass')) return;
    withAudioCtx((ctx) => {
      // Sweeping Doppler airframe jet whoosh
      playSweptNoise(ctx, {
        duration: 0.68,
        filterType: 'bandpass',
        startFreq: 420,
        midFreq: 2600,
        endFreq: 340,
        midRatio: 0.42,
        q: 1.9,
        volume: 0.22,
        attack: 0.03,
        swell: true,
      });
      playSweptNoise(ctx, {
        duration: 0.62,
        filterType: 'highpass',
        startFreq: 1900,
        midFreq: 3500,
        endFreq: 1100,
        midRatio: 0.4,
        q: 0.9,
        volume: 0.085,
        attack: 0.04,
        delay: 0.02,
        swell: true,
      });

      // Doppler turbine whine
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 920,
        endFreq: 310,
        duration: 0.62,
        volume: 0.095,
        attack: 0.04,
        delay: 0.02,
        filterType: 'bandpass',
        filterFreq: 1650,
        filterEndFreq: 480,
        filterQ: 2.4,
        swell: true,
        peakRatio: 0.38,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1840,
        endFreq: 620,
        duration: 0.56,
        volume: 0.04,
        attack: 0.04,
        delay: 0.03,
        swell: true,
        peakRatio: 0.38,
      });

      // Gunship rotor blade chop flutter (AM LFO)
      const start = ctx.currentTime + 0.03;
      const dur = 0.6;
      const rotorOsc = ctx.createOscillator();
      rotorOsc.type = 'triangle';
      rotorOsc.frequency.setValueAtTime(98, start);
      rotorOsc.frequency.exponentialRampToValueAtTime(66, start + dur);

      const rotorFilter = ctx.createBiquadFilter();
      rotorFilter.type = 'lowpass';
      rotorFilter.frequency.setValueAtTime(260, start);
      rotorFilter.frequency.exponentialRampToValueAtTime(140, start + dur);

      const chopGain = ctx.createGain();
      chopGain.gain.setValueAtTime(0.55, start);

      const chopLfo = ctx.createOscillator();
      chopLfo.type = 'sine';
      chopLfo.frequency.setValueAtTime(19, start);
      chopLfo.frequency.exponentialRampToValueAtTime(13, start + dur);

      const chopDepth = ctx.createGain();
      chopDepth.gain.setValueAtTime(0.42, start);

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0008, start);
      envGain.gain.linearRampToValueAtTime(0.13, start + dur * 0.4);
      envGain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      chopLfo.connect(chopDepth);
      chopDepth.connect(chopGain.gain);
      rotorOsc.connect(rotorFilter);
      rotorFilter.connect(chopGain);
      chopGain.connect(envGain);
      envGain.connect(effectOutput(ctx));

      rotorOsc.start(start);
      chopLfo.start(start);
      rotorOsc.stop(start + dur + 0.03);
      chopLfo.stop(start + dur + 0.03);
    });
  },

  /** Parent Reward Airdrop & Grade Upgrade: bright, rewarding heroic fanfare chord */
  parentAirdrop(): void {
    withAudioCtx((ctx) => {
      // Warm heroic bass foundation + sparkle swoosh
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 130.81,
        duration: 0.78,
        volume: 0.15,
        attack: 0.02,
      });
      playSweptNoise(ctx, {
        duration: 0.2,
        filterType: 'bandpass',
        startFreq: 2400,
        endFreq: 5800,
        q: 2.6,
        volume: 0.065,
        attack: 0.02,
        swell: true,
        midRatio: 0.5,
      });

      // Ascending heroic pickup notes into triumphant C-major-9th fanfare chord
      const pickupNotes = [
        { freq: 523.25, delay: 0.0 },
        { freq: 783.99, delay: 0.075 },
        { freq: 880.0, delay: 0.145 },
      ];
      pickupNotes.forEach((n) => {
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: n.freq,
          duration: 0.15,
          volume: 0.13,
          attack: 0.008,
          delay: n.delay,
        });
      });

      // Full heroic chord swell
      const lowerTriad = [523.25, 659.25, 783.99];
      lowerTriad.forEach((freq) => {
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: freq,
          duration: 0.64,
          volume: 0.11,
          attack: 0.018,
          delay: 0.21,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: 0.62,
          volume: 0.06,
          attack: 0.022,
          delay: 0.21,
          detune: 4,
        });
      });
      const upperSparkle = [1046.5, 1174.66, 1318.51];
      upperSparkle.forEach((freq, i) => {
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: freq,
          duration: 0.66,
          volume: 0.09,
          attack: 0.024,
          delay: 0.22 + i * 0.018,
        });
      });
      // Celebratory crystalline bell crown
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1567.98,
        duration: 0.48,
        volume: 0.075,
        attack: 0.014,
        delay: 0.34,
      });
    });
  },

  /** Magazine Empty: crisp dry-fire metallic click when ammo hits 0 */
  ammoEmpty(): void {
    if (recordedCue('ammoEmpty')) return;
    withAudioCtx((ctx) => {
      // Trigger sear snap + sharp firing-pin tick
      playSweptNoise(ctx, {
        duration: 0.018,
        filterType: 'highpass',
        startFreq: 3600,
        q: 1.8,
        volume: 0.17,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 2450,
        endFreq: 980,
        duration: 0.022,
        volume: 0.095,
        attack: 0.002,
      });

      // Hollow empty-chamber metallic clack
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1180,
        endFreq: 540,
        duration: 0.042,
        volume: 0.105,
        attack: 0.003,
        delay: 0.012,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 3150,
        endFreq: 2400,
        duration: 0.032,
        volume: 0.06,
        attack: 0.002,
        delay: 0.014,
      });
    });
  },

  /** 圣光剑影 (Excalibur) Inspect/Equip: crystalline metallic blade draw shimmer + radiant golden chord */
  excaliburUnsheathe(): void {
    withAudioCtx((ctx) => {
      // Scabbard release latch + upward metallic steel draw sweep
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 2100,
        endFreq: 940,
        duration: 0.026,
        volume: 0.075,
        attack: 0.002,
      });
      playSweptNoise(ctx, {
        duration: 0.3,
        filterType: 'bandpass',
        startFreq: 1400,
        midFreq: 5600,
        endFreq: 3100,
        midRatio: 0.58,
        q: 4.2,
        volume: 0.14,
        attack: 0.015,
        swell: true,
      });

      // Crystalline steel blade resonance sliding clear
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1760,
        endFreq: 2349.32,
        duration: 0.28,
        volume: 0.07,
        attack: 0.014,
        delay: 0.01,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 2637.02,
        endFreq: 3520,
        duration: 0.24,
        volume: 0.048,
        attack: 0.012,
        delay: 0.03,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 4186.01,
        duration: 0.22,
        volume: 0.035,
        attack: 0.01,
        delay: 0.09,
      });

      // Blade-tip crystalline ring-out (detuned shimmer pair)
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1174.66,
        duration: 0.46,
        volume: 0.1,
        attack: 0.008,
        delay: 0.2,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1174.66,
        duration: 0.44,
        volume: 0.06,
        attack: 0.01,
        delay: 0.2,
        detune: 6,
      });

      // Radiant golden D-major-add9 angelic/knightly chord swell
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 146.83,
        duration: 0.68,
        volume: 0.13,
        attack: 0.03,
        delay: 0.22,
      });
      const goldenChord: Array<{ freq: number; delay: number; vol: number; dur: number }> = [
        { freq: 587.33, delay: 0.24, vol: 0.105, dur: 0.66 },
        { freq: 739.99, delay: 0.265, vol: 0.095, dur: 0.64 },
        { freq: 880.0, delay: 0.29, vol: 0.1, dur: 0.64 },
        { freq: 1318.51, delay: 0.32, vol: 0.085, dur: 0.62 },
        { freq: 1760.0, delay: 0.35, vol: 0.065, dur: 0.56 },
      ];
      goldenChord.forEach((n) => {
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: n.freq,
          duration: n.dur,
          volume: n.vol,
          attack: 0.02,
          delay: n.delay,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: n.freq,
          duration: n.dur * 0.94,
          volume: n.vol * 0.55,
          attack: 0.024,
          delay: n.delay,
          detune: 5,
        });
      });
    });
  },

  /** 圣光剑影 (Excalibur) Hit/Kill: bright luminous harmonic petal & sword-flash chime */
  petalKillChime(): void {
    withAudioCtx((ctx) => {
      // Luminous sword-slash light-flash air swish + crisp blade ping
      playSweptNoise(ctx, {
        duration: 0.095,
        filterType: 'bandpass',
        startFreq: 2400,
        endFreq: 6200,
        q: 3.0,
        volume: 0.11,
        attack: 0.005,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2349.32,
        endFreq: 1760,
        duration: 0.08,
        volume: 0.095,
        attack: 0.003,
      });

      // Sparkling rose-petal / light-feather harmonic cascade
      const petalNotes: Array<{ freq: number; delay: number; dur: number; vol: number }> = [
        { freq: 880.0, delay: 0.015, dur: 0.18, vol: 0.115 },
        { freq: 1108.73, delay: 0.055, dur: 0.2, vol: 0.115 },
        { freq: 1318.51, delay: 0.095, dur: 0.24, vol: 0.12 },
        { freq: 1760.0, delay: 0.135, dur: 0.34, vol: 0.125 },
      ];
      petalNotes.forEach((p, idx) => {
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: p.freq,
          duration: p.dur,
          volume: p.vol,
          attack: 0.008,
          delay: p.delay,
        });
        if (idx >= 2) {
          playShapedTone(ctx, {
            type: 'triangle',
            startFreq: p.freq,
            duration: p.dur * 0.88,
            volume: p.vol * 0.48,
            attack: 0.01,
            delay: p.delay,
            detune: 6,
          });
        }
      });

      // Airy crystalline overtone bloom
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2637.02,
        duration: 0.3,
        volume: 0.055,
        attack: 0.012,
        delay: 0.165,
      });
    });
  },

  /** V-45 声波脉冲冲锋枪: crisp high-RPM sci-fi acoustic pulse chirp + tight sub-thump */
  fireSonicVector(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('rapid');
      return;
    }
    if (recordedWeapon('vector')) return;
    withAudioCtx((ctx) => {
      // High-RPM 3-pulse downward-recoil acoustic micro-burst (~1250 RPM cadence)
      const pulses = [0, 0.048, 0.096];
      pulses.forEach((delay, idx) => {
        const pitchLift = 1 + idx * 0.04;
        // Sci-fi acoustic pulse chirp
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 1560 * pitchLift,
          endFreq: 540 * pitchLift,
          duration: 0.044,
          volume: 0.135,
          attack: 0.002,
          delay,
          filterType: 'bandpass',
          filterFreq: 2200,
          filterEndFreq: 900,
          filterQ: 2.2,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 3120 * pitchLift,
          endFreq: 1260 * pitchLift,
          duration: 0.036,
          volume: 0.065,
          attack: 0.002,
          delay,
        });
        // Tight downward-recoil sub-thump
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 198,
          endFreq: 52,
          duration: 0.048,
          volume: 0.155,
          attack: 0.002,
          delay,
        });
        // Crisp acoustic air-snap transient
        playSweptNoise(ctx, {
          duration: 0.032,
          filterType: 'bandpass',
          startFreq: 3400,
          endFreq: 1750,
          q: 2.6,
          volume: 0.115,
          attack: 0.002,
          delay,
        });
      });

      // Subtle side equalizer acoustic resonance tail
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 880,
        endFreq: 1320,
        duration: 0.06,
        volume: 0.045,
        attack: 0.006,
        delay: 0.125,
      });
    });
  },

  /** SG-870 龙息词阵霰弹枪: booming multi-pellet shotgun blast + sizzling ember crackle tail */
  fireDragonShotgun(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('spread');
      return;
    }
    if (recordedWeapon('m870')) return;
    withAudioCtx((ctx) => {
      // Heavy 12-gauge booming low-end chest punch
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 128,
        endFreq: 26,
        duration: 0.3,
        volume: 0.3,
        attack: 0.004,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 104,
        endFreq: 28,
        duration: 0.26,
        volume: 0.21,
        attack: 0.004,
        filterType: 'lowpass',
        filterFreq: 620,
        filterEndFreq: 110,
      });
      playSweptNoise(ctx, {
        duration: 0.32,
        filterType: 'lowpass',
        startFreq: 1650,
        endFreq: 220,
        q: 0.75,
        volume: 0.28,
        attack: 0.004,
      });

      // Staggered 5-pellet incendiary scatter crack
      const pellets: Array<{ delay: number; freq: number; vol: number }> = [
        { delay: 0.0, freq: 2900, vol: 0.15 },
        { delay: 0.011, freq: 2350, vol: 0.14 },
        { delay: 0.022, freq: 3450, vol: 0.13 },
        { delay: 0.034, freq: 2600, vol: 0.12 },
        { delay: 0.047, freq: 3150, vol: 0.11 },
      ];
      pellets.forEach((p) => {
        playSweptNoise(ctx, {
          duration: 0.042,
          filterType: 'bandpass',
          startFreq: p.freq,
          endFreq: p.freq * 0.55,
          q: 1.5,
          volume: p.vol,
          attack: 0.002,
          delay: p.delay,
        });
      });

      // Fiery dragon's-breath magnesium whoosh + sizzling ember crackle tail
      playSweptNoise(ctx, {
        duration: 0.36,
        filterType: 'bandpass',
        startFreq: 2800,
        endFreq: 1150,
        q: 1.4,
        volume: 0.13,
        attack: 0.015,
        delay: 0.055,
      });
      const embers: Array<{ delay: number; freq: number; dur: number; vol: number }> = [
        { delay: 0.1, freq: 4800, dur: 0.024, vol: 0.09 },
        { delay: 0.155, freq: 5600, dur: 0.02, vol: 0.08 },
        { delay: 0.215, freq: 4400, dur: 0.026, vol: 0.075 },
        { delay: 0.28, freq: 6100, dur: 0.022, vol: 0.068 },
        { delay: 0.35, freq: 5100, dur: 0.024, vol: 0.06 },
        { delay: 0.42, freq: 5800, dur: 0.022, vol: 0.05 },
      ];
      embers.forEach((e) => {
        playSweptNoise(ctx, {
          duration: e.dur,
          filterType: 'highpass',
          startFreq: e.freq,
          q: 2.2,
          volume: e.vol,
          attack: 0.002,
          delay: e.delay,
        });
      });
    });
  },

  /** K-437 圣光剑影突击步枪: refined metallic rifle crack + brief shimmering sword-steel harmonic overtone */
  fireExcaliburRifle(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('precision');
      return;
    }
    if (recordedWeapon('excalibur')) return;
    withAudioCtx((ctx) => {
      // Refined supersonic rifle crack + tight chamber punch
      playSweptNoise(ctx, {
        duration: 0.078,
        filterType: 'bandpass',
        startFreq: 2350,
        endFreq: 820,
        q: 1.1,
        volume: 0.21,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 190,
        endFreq: 44,
        duration: 0.095,
        volume: 0.17,
        attack: 0.003,
        filterType: 'lowpass',
        filterFreq: 860,
        filterEndFreq: 180,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 155,
        endFreq: 42,
        duration: 0.09,
        volume: 0.14,
        attack: 0.003,
      });
      // Crisp metallic bolt-carrier snap
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 1120,
        endFreq: 640,
        duration: 0.032,
        volume: 0.055,
        attack: 0.002,
        delay: 0.024,
      });

      // Brief shimmering sword-steel harmonic overtone
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1760,
        endFreq: 1774,
        duration: 0.22,
        volume: 0.068,
        attack: 0.006,
        delay: 0.012,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2637.02,
        duration: 0.18,
        volume: 0.042,
        attack: 0.006,
        delay: 0.016,
        detune: 6,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 3520,
        duration: 0.12,
        volume: 0.025,
        attack: 0.005,
        delay: 0.02,
      });
    });
  },

  /** Gunsmith Switch / Inspect: tactile crisp bolt & latch metallic click */
  weaponInspectClick(): void {
    if (recordedCue('weaponInspectClick')) return;
    withAudioCtx((ctx) => {
      // Precision selector/latch detent tick
      playSweptNoise(ctx, {
        duration: 0.018,
        filterType: 'highpass',
        startFreq: 3800,
        q: 2.0,
        volume: 0.13,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 2200,
        endFreq: 1080,
        duration: 0.02,
        volume: 0.075,
        attack: 0.002,
      });

      // Solid machined-steel bolt/latch seat click
      playSweptNoise(ctx, {
        duration: 0.032,
        filterType: 'bandpass',
        startFreq: 2800,
        endFreq: 1650,
        q: 2.6,
        volume: 0.11,
        attack: 0.002,
        delay: 0.026,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 920,
        endFreq: 520,
        duration: 0.042,
        volume: 0.085,
        attack: 0.003,
        delay: 0.028,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2680,
        endFreq: 2320,
        duration: 0.036,
        volume: 0.048,
        attack: 0.003,
        delay: 0.03,
      });
    });
  },

  /** 轻机枪 (M-249 / MG-201 / PK-762): deep rhythmic heavy machine-gun thud + metallic belt-clink transient */
  fireHeavyLmg(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('heavy');
      return;
    }
    if (recordedWeapon('lmg')) return;
    withAudioCtx((ctx) => {
      // Rhythmic 3-round heavy belt-fed burst (deep ~680 RPM cadence)
      const shots = [0, 0.088, 0.176];
      shots.forEach((delay, idx) => {
        // Heavy open-bolt receiver thud + low-end chest punch
        playShapedTone(ctx, {
          type: 'sawtooth',
          startFreq: 138 - idx * 3,
          endFreq: 32,
          duration: 0.095,
          volume: 0.21,
          attack: 0.003,
          delay,
          filterType: 'lowpass',
          filterFreq: 680,
          filterEndFreq: 120,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 112,
          endFreq: 30,
          duration: 0.09,
          volume: 0.18,
          attack: 0.003,
          delay,
        });
        // Dense muzzle bark
        playSweptNoise(ctx, {
          duration: 0.085,
          filterType: 'bandpass',
          startFreq: 1280,
          endFreq: 420,
          q: 0.85,
          volume: 0.22,
          attack: 0.003,
          delay,
        });
        // Metallic ammo-belt clink & open-bolt cycle transient
        playSweptNoise(ctx, {
          duration: 0.022,
          filterType: 'highpass',
          startFreq: 3600,
          q: 2.4,
          volume: 0.09,
          attack: 0.002,
          delay: delay + 0.032,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 2450 + idx * 140,
          endFreq: 1680 + idx * 90,
          duration: 0.028,
          volume: 0.055,
          attack: 0.002,
          delay: delay + 0.035,
        });
      });

      // Trailing spent brass link settle clink
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 3100,
        endFreq: 2200,
        duration: 0.035,
        volume: 0.04,
        attack: 0.003,
        delay: 0.245,
      });
    });
  },

  /** 手枪副武 / DE-50 沙暴手炮: massive hand-cannon punch + crisp steel slide-snap ring */
  fireDesertEagle(profile = 'deagle'): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('standard');
      return;
    }
    if (recordedWeapon(profile)) return;
    withAudioCtx((ctx) => {
      // Thunderous .50 AE hand-cannon low-end blast & sharp muzzle whip
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 148,
        endFreq: 28,
        duration: 0.22,
        volume: 0.29,
        attack: 0.003,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 132,
        endFreq: 32,
        duration: 0.19,
        volume: 0.22,
        attack: 0.003,
        filterType: 'lowpass',
        filterFreq: 920,
        filterEndFreq: 160,
      });
      playSweptNoise(ctx, {
        duration: 0.16,
        filterType: 'bandpass',
        startFreq: 2100,
        endFreq: 460,
        q: 0.8,
        volume: 0.27,
        attack: 0.002,
      });
      playSweptNoise(ctx, {
        duration: 0.065,
        filterType: 'highpass',
        startFreq: 3000,
        q: 1.2,
        volume: 0.16,
        attack: 0.002,
      });

      // Heavy stainless-steel slide recoil slam + forward battery lock snap
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 1420,
        endFreq: 720,
        duration: 0.028,
        volume: 0.085,
        attack: 0.002,
        delay: 0.042,
      });
      playSweptNoise(ctx, {
        duration: 0.024,
        filterType: 'highpass',
        startFreq: 3400,
        q: 2.0,
        volume: 0.12,
        attack: 0.002,
        delay: 0.085,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1860,
        endFreq: 1120,
        duration: 0.038,
        volume: 0.085,
        attack: 0.002,
        delay: 0.086,
      });

      // Signature crisp metallic slide ring
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2780,
        endFreq: 2690,
        duration: 0.15,
        volume: 0.055,
        attack: 0.004,
        delay: 0.045,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 4120,
        duration: 0.095,
        volume: 0.032,
        attack: 0.003,
        delay: 0.088,
      });
    });
  },

  /** 复合战术弓 · 苍鹰: taut carbon bowstring twang + sleek whistling arrow whoosh */
  fireTacticalBow(): void {
    if (isWeChatMpLearningMode()) {
      playMpStarEnergyPulse('chime');
      return;
    }
    if (recordedWeapon('bow')) return;
    withAudioCtx((ctx) => {
      // Release-aid caliper snap + damped carbon limb recoil thump
      playSweptNoise(ctx, {
        duration: 0.016,
        filterType: 'highpass',
        startFreq: 3800,
        q: 2.0,
        volume: 0.12,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 165,
        endFreq: 62,
        duration: 0.075,
        volume: 0.16,
        attack: 0.003,
      });

      // Taut carbon bowstring twang (tension pitch drop + tight harmonic overtones)
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 295,
        endFreq: 218,
        duration: 0.24,
        volume: 0.17,
        attack: 0.003,
        delay: 0.006,
        filterType: 'lowpass',
        filterFreq: 1800,
        filterEndFreq: 520,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 590,
        endFreq: 436,
        duration: 0.18,
        volume: 0.075,
        attack: 0.003,
        delay: 0.006,
        filterType: 'bandpass',
        filterFreq: 1200,
        filterEndFreq: 480,
        filterQ: 3.0,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 885,
        endFreq: 654,
        duration: 0.12,
        volume: 0.045,
        attack: 0.004,
        delay: 0.008,
      });

      // Sleek high-velocity carbon arrow air-slice & whistle whoosh
      playSweptNoise(ctx, {
        duration: 0.31,
        filterType: 'bandpass',
        startFreq: 1300,
        midFreq: 4200,
        endFreq: 1600,
        midRatio: 0.36,
        q: 2.8,
        volume: 0.17,
        attack: 0.014,
        delay: 0.018,
        swell: true,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2480,
        endFreq: 1520,
        duration: 0.24,
        volume: 0.05,
        attack: 0.02,
        delay: 0.03,
        swell: true,
        peakRatio: 0.32,
      });
    });
  },

  /** Tactical Gacha Orbital Drop-Pod Charge: electromagnetic power-up sweep + metallic lock-in */
  gachaCharge(): void {
    withAudioCtx((ctx) => {
      // Rising orbital capacitor turbine & sub-bass tension swell
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 95,
        endFreq: 620,
        duration: 0.45,
        volume: 0.145,
        attack: 0.03,
        filterType: 'lowpass',
        filterFreq: 360,
        filterEndFreq: 2400,
        filterQ: 2.6,
        swell: true,
        peakRatio: 0.86,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 62,
        endFreq: 165,
        duration: 0.44,
        volume: 0.19,
        attack: 0.03,
        swell: true,
        peakRatio: 0.88,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 440,
        endFreq: 1760,
        duration: 0.44,
        volume: 0.08,
        attack: 0.03,
        swell: true,
        peakRatio: 0.9,
      });
      // Atmospheric orbital light-pillar air rush
      playSweptNoise(ctx, {
        duration: 0.46,
        filterType: 'bandpass',
        startFreq: 450,
        endFreq: 3600,
        q: 2.2,
        volume: 0.12,
        attack: 0.03,
        swell: true,
        midRatio: 0.82,
      });

      // Dramatic hydraulic clamp slam + metallic latch tension lock-in
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 220,
        endFreq: 58,
        duration: 0.085,
        volume: 0.21,
        attack: 0.003,
        delay: 0.44,
      });
      playShapedTone(ctx, {
        type: 'square',
        startFreq: 1850,
        endFreq: 860,
        duration: 0.028,
        volume: 0.095,
        attack: 0.002,
        delay: 0.445,
      });
      playSweptNoise(ctx, {
        duration: 0.022,
        filterType: 'highpass',
        startFreq: 3800,
        q: 2.2,
        volume: 0.14,
        attack: 0.002,
        delay: 0.445,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.13,
        volume: 0.095,
        attack: 0.005,
        delay: 0.46,
      });
    });
  },

  /** Tactical Gacha Holographic Card Flip: silky foil air whoosh + iridescent glint */
  gachaFlip(): void {
    withAudioCtx((ctx) => {
      // Silky luminous card-edge air swoosh
      playSweptNoise(ctx, {
        duration: 0.2,
        filterType: 'bandpass',
        startFreq: 1100,
        midFreq: 4600,
        endFreq: 1900,
        midRatio: 0.45,
        q: 2.5,
        volume: 0.145,
        attack: 0.012,
        swell: true,
      });
      // Crisp holographic foil micro-snap
      playSweptNoise(ctx, {
        duration: 0.018,
        filterType: 'highpass',
        startFreq: 4800,
        q: 2.4,
        volume: 0.09,
        attack: 0.002,
        delay: 0.035,
      });
      // Refractive crystalline foil glint sweep
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        endFreq: 2093.0,
        duration: 0.14,
        volume: 0.075,
        attack: 0.006,
        delay: 0.025,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1567.98,
        endFreq: 2637.02,
        duration: 0.13,
        volume: 0.045,
        attack: 0.006,
        delay: 0.045,
        detune: 7,
      });
    });
  },

  /** Tactical Gacha Rarity Reveal: 5 ascending sound signatures (R → SR → SSR → UR → EX) */
  gachaReveal(rarity: 'R' | 'SR' | 'SSR' | 'UR' | 'EX'): void {
    withAudioCtx((ctx) => {
      if (rarity === 'R') {
        // R (精良蓝): crisp optic lock ping + clean tactical two-note chime
        playSweptNoise(ctx, {
          duration: 0.018,
          filterType: 'highpass',
          startFreq: 3600,
          q: 2.0,
          volume: 0.08,
          attack: 0.002,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 659.25,
          duration: 0.18,
          volume: 0.135,
          attack: 0.005,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 987.77,
          duration: 0.28,
          volume: 0.125,
          attack: 0.006,
          delay: 0.075,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1318.51,
          duration: 0.24,
          volume: 0.07,
          attack: 0.006,
          delay: 0.13,
        });
        return;
      }

      if (rarity === 'SR') {
        // SR (史诗紫): prism shimmer swoosh + ascending crystal synth triad
        playSweptNoise(ctx, {
          duration: 0.16,
          filterType: 'bandpass',
          startFreq: 1800,
          endFreq: 5200,
          q: 2.8,
          volume: 0.085,
          attack: 0.012,
          swell: true,
        });
        const triad = [
          { freq: 587.33, delay: 0.0, dur: 0.22, vol: 0.12 },
          { freq: 739.99, delay: 0.065, dur: 0.24, vol: 0.12 },
          { freq: 880.0, delay: 0.13, dur: 0.28, vol: 0.125 },
          { freq: 1174.66, delay: 0.195, dur: 0.4, vol: 0.13 },
        ];
        triad.forEach((n) => {
          playShapedTone(ctx, {
            type: 'triangle',
            startFreq: n.freq,
            duration: n.dur,
            volume: n.vol,
            attack: 0.006,
            delay: n.delay,
          });
          playShapedTone(ctx, {
            type: 'sine',
            startFreq: n.freq,
            duration: n.dur * 0.94,
            volume: n.vol * 0.55,
            attack: 0.008,
            delay: n.delay,
            detune: 6,
          });
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1760.0,
          duration: 0.34,
          volume: 0.07,
          attack: 0.008,
          delay: 0.22,
        });
        return;
      }

      if (rarity === 'SSR') {
        // SSR (传说鎏金): starburst punch + golden flourish into triumphant C-major-9th chord
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 145,
          endFreq: 48,
          duration: 0.24,
          volume: 0.21,
          attack: 0.005,
        });
        playSweptNoise(ctx, {
          duration: 0.26,
          filterType: 'bandpass',
          startFreq: 2000,
          endFreq: 6200,
          q: 2.6,
          volume: 0.095,
          attack: 0.018,
          swell: true,
        });
        const flourish = [
          { freq: 523.25, delay: 0.0 },
          { freq: 783.99, delay: 0.07 },
          { freq: 1046.5, delay: 0.14 },
        ];
        flourish.forEach((n) => {
          playShapedTone(ctx, {
            type: 'triangle',
            startFreq: n.freq,
            duration: 0.16,
            volume: 0.125,
            attack: 0.005,
            delay: n.delay,
          });
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 130.81,
          duration: 0.72,
          volume: 0.15,
          attack: 0.018,
          delay: 0.19,
        });
        const goldChord = [523.25, 659.25, 783.99, 987.77, 1174.66];
        goldChord.forEach((freq, idx) => {
          playShapedTone(ctx, {
            type: 'triangle',
            startFreq: freq,
            duration: 0.68,
            volume: 0.095 - idx * 0.006,
            attack: 0.014,
            delay: 0.19 + idx * 0.014,
          });
          playShapedTone(ctx, {
            type: 'sine',
            startFreq: freq,
            duration: 0.7,
            volume: 0.06,
            attack: 0.016,
            delay: 0.19 + idx * 0.014,
            detune: 5,
          });
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1567.98,
          duration: 0.52,
          volume: 0.08,
          attack: 0.012,
          delay: 0.3,
        });
        return;
      }

      if (rarity === 'UR') {
        // UR (绝密绯红): seismic crimson bass-impact + plasma shimmer + noble power chord
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 132,
          endFreq: 26,
          duration: 0.62,
          volume: 0.3,
          attack: 0.005,
        });
        playShapedTone(ctx, {
          type: 'sawtooth',
          startFreq: 96,
          endFreq: 28,
          duration: 0.5,
          volume: 0.18,
          attack: 0.006,
          filterType: 'lowpass',
          filterFreq: 420,
          filterEndFreq: 90,
        });
        playSweptNoise(ctx, {
          duration: 0.42,
          filterType: 'lowpass',
          startFreq: 1600,
          endFreq: 200,
          q: 0.85,
          volume: 0.2,
          attack: 0.005,
        });
        playSweptNoise(ctx, {
          duration: 0.34,
          filterType: 'bandpass',
          startFreq: 3200,
          midFreq: 6800,
          endFreq: 2400,
          midRatio: 0.44,
          q: 3.2,
          volume: 0.11,
          attack: 0.015,
          delay: 0.03,
          swell: true,
        });

        const crimsonChord = [293.66, 440.0, 587.33, 739.99, 880.0, 1318.51];
        crimsonChord.forEach((freq, idx) => {
          playShapedTone(ctx, {
            type: idx < 3 ? 'triangle' : 'sine',
            startFreq: freq,
            duration: 0.86,
            volume: 0.095 - idx * 0.007,
            attack: 0.02,
            delay: 0.1 + idx * 0.016,
          });
          playShapedTone(ctx, {
            type: 'sine',
            startFreq: freq,
            duration: 0.82,
            volume: 0.052,
            attack: 0.022,
            delay: 0.1 + idx * 0.016,
            detune: 6,
          });
        });

        const shimmerCascade = [1174.66, 1479.98, 1760.0, 2349.32];
        shimmerCascade.forEach((freq, idx) => {
          playShapedTone(ctx, {
            type: 'sine',
            startFreq: freq,
            duration: 0.46,
            volume: 0.072 - idx * 0.006,
            attack: 0.008,
            delay: 0.22 + idx * 0.075,
          });
        });
        return;
      }

      // EX (星穹典藏 · 全息幻彩): monumental orbital bass-drop + 3-octave celestial cascade + radiant EX fanfare
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 140,
        endFreq: 28,
        duration: 0.72,
        volume: 0.3,
        attack: 0.006,
      });
      playShapedTone(ctx, {
        type: 'sawtooth',
        startFreq: 110,
        endFreq: 55,
        duration: 0.65,
        volume: 0.15,
        attack: 0.01,
        filterType: 'lowpass',
        filterFreq: 380,
        filterEndFreq: 110,
      });
      playSweptNoise(ctx, {
        duration: 0.55,
        filterType: 'bandpass',
        startFreq: 1600,
        midFreq: 7200,
        endFreq: 3200,
        midRatio: 0.48,
        q: 2.8,
        volume: 0.115,
        attack: 0.02,
        swell: true,
      });

      // 3-octave ascending celestial crystal harp cascade
      const exCascade = [
        261.63, 392.0, 493.88, 587.33, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093.0,
      ];
      exCascade.forEach((freq, i) => {
        playShapedTone(ctx, {
          type: i < 5 ? 'triangle' : 'sine',
          startFreq: freq,
          duration: 0.56,
          volume: 0.068 - i * 0.002,
          attack: 0.006,
          delay: 0.04 + i * 0.036,
          detune: i % 2 === 0 ? 4 : -4,
        });
      });

      // Monumental multi-octave radiant EX fanfare chord
      const exChordVoices: Array<{ freq: number; type: OscillatorType; vol: number; detune: number }> = [
        { freq: 130.81, type: 'triangle', vol: 0.115, detune: 0 },
        { freq: 196.0, type: 'triangle', vol: 0.085, detune: -3 },
        { freq: 261.63, type: 'triangle', vol: 0.08, detune: 3 },
        { freq: 329.63, type: 'sine', vol: 0.072, detune: -5 },
        { freq: 392.0, type: 'triangle', vol: 0.075, detune: 5 },
        { freq: 523.25, type: 'triangle', vol: 0.082, detune: -4 },
        { freq: 659.25, type: 'sine', vol: 0.074, detune: 5 },
        { freq: 783.99, type: 'triangle', vol: 0.072, detune: -5 },
        { freq: 987.77, type: 'sine', vol: 0.065, detune: 4 },
        { freq: 1174.66, type: 'sine', vol: 0.062, detune: -4 },
        { freq: 1567.98, type: 'sine', vol: 0.058, detune: 6 },
      ];
      exChordVoices.forEach((v, idx) => {
        playShapedTone(ctx, {
          type: v.type,
          startFreq: v.freq,
          duration: 1.12,
          volume: v.vol,
          attack: 0.045,
          delay: 0.34 + idx * 0.012,
          detune: v.detune,
          swell: true,
          peakRatio: 0.28,
        });
      });

      // Soaring twin celestial starlight crown chimes
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2093.0,
        duration: 0.85,
        volume: 0.07,
        attack: 0.012,
        delay: 0.58,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2637.02,
        duration: 0.8,
        volume: 0.058,
        attack: 0.014,
        delay: 0.72,
        detune: 5,
      });
    });
  },

  /** Warm resonant two-tone listening pre-prompt bell chime (E5 -> C5, studio Ding-Dong) */
  examChime(): void {
    withAudioCtx((ctx) => {
      // Note 1: "Ding" — warm resonant E5 (659.25 Hz) + bell overtones
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 659.25,
        duration: 0.72,
        volume: 0.145,
        attack: 0.008,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 659.25,
        duration: 0.42,
        volume: 0.055,
        attack: 0.008,
        filterType: 'lowpass',
        filterFreq: 1600,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.36,
        volume: 0.052,
        attack: 0.005,
        detune: 4,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1975.53,
        duration: 0.14,
        volume: 0.022,
        attack: 0.004,
      });

      // Note 2: "Dong" — warm mellow C5 (523.25 Hz) + bell overtones
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 523.25,
        duration: 0.78,
        volume: 0.155,
        attack: 0.009,
        delay: 0.32,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 523.25,
        duration: 0.48,
        volume: 0.058,
        attack: 0.009,
        delay: 0.32,
        filterType: 'lowpass',
        filterFreq: 1350,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1046.5,
        duration: 0.42,
        volume: 0.05,
        attack: 0.006,
        delay: 0.32,
        detune: 4,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1567.98,
        duration: 0.16,
        volume: 0.02,
        attack: 0.005,
        delay: 0.32,
      });
    });
  },

  /** Tactical sprint knee-slide friction whoosh (concrete/tarmac rush + low grounded thump) */
  slideWhoosh(): void {
    if (recordedCue('slideWhoosh')) return;
    withAudioCtx((ctx) => {
      // Grounded low impact thump as operator drops into slide
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 118,
        endFreq: 44,
        duration: 0.14,
        volume: 0.16,
        attack: 0.005,
      });
      // Main tarmac/concrete abrasion whoosh
      playSweptNoise(ctx, {
        duration: 0.34,
        filterType: 'bandpass',
        startFreq: 860,
        midFreq: 2450,
        endFreq: 460,
        midRatio: 0.34,
        q: 1.45,
        volume: 0.145,
        attack: 0.018,
        swell: true,
      });
      // Crisp air-rush / gear cloth layer
      playSweptNoise(ctx, {
        duration: 0.26,
        filterType: 'highpass',
        startFreq: 2600,
        endFreq: 1100,
        q: 0.85,
        volume: 0.062,
        attack: 0.012,
        delay: 0.02,
      });
    });
  },

  /** Active Reload sweet-spot lock-in: crisp twin bolt-latch clicks + harmonic overdrive chime */
  activeReloadSuccess(): void {
    withAudioCtx((ctx) => {
      // Crisp mechanical latch snap #1 (mag seated)
      playSweptNoise(ctx, {
        duration: 0.036,
        filterType: 'bandpass',
        startFreq: 3100,
        endFreq: 1400,
        q: 2.6,
        volume: 0.135,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 240,
        endFreq: 115,
        duration: 0.055,
        volume: 0.11,
        attack: 0.003,
      });
      // Mechanical bolt lock #2 (chambered)
      playSweptNoise(ctx, {
        duration: 0.044,
        filterType: 'bandpass',
        startFreq: 4200,
        endFreq: 1900,
        q: 3.0,
        volume: 0.15,
        attack: 0.002,
        delay: 0.058,
      });
      // Crisp uplifting harmonic ready-lock chime (A5 -> E6)
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 880,
        duration: 0.19,
        volume: 0.105,
        attack: 0.006,
        delay: 0.072,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1318.51,
        duration: 0.32,
        volume: 0.11,
        attack: 0.006,
        delay: 0.135,
        detune: 3,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1760,
        duration: 0.24,
        volume: 0.05,
        attack: 0.005,
        delay: 0.145,
      });
    });
  },

  /** Precision critical hit / headshot confirmation (MP-safe crystal harmonic ping in learning mode) */
  headshot(): void {
    if (recordedCue('headshot')) return;
    withAudioCtx((ctx) => {
      const mpSafe = isWeChatMpLearningMode();
      if (mpSafe) {
        // Pure non-violent crystal resonance double-chime for WeChat Mini-Program learning mode
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1174.66,
          duration: 0.18,
          volume: 0.12,
          attack: 0.004,
        });
        playShapedTone(ctx, {
          type: 'sine',
          startFreq: 1760,
          duration: 0.28,
          volume: 0.115,
          attack: 0.004,
          delay: 0.045,
          detune: 4,
        });
        playShapedTone(ctx, {
          type: 'triangle',
          startFreq: 2349.32,
          duration: 0.22,
          volume: 0.055,
          attack: 0.004,
          delay: 0.055,
        });
        return;
      }

      // Iconic Delta Force crisp metallic helmet-dink + tight precision punch
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 195,
        endFreq: 68,
        duration: 0.075,
        volume: 0.17,
        attack: 0.002,
      });
      playSweptNoise(ctx, {
        duration: 0.045,
        filterType: 'bandpass',
        startFreq: 4800,
        endFreq: 2200,
        q: 3.4,
        volume: 0.14,
        attack: 0.002,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2349.32,
        duration: 0.22,
        volume: 0.13,
        attack: 0.003,
        delay: 0.012,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 3520,
        duration: 0.16,
        volume: 0.078,
        attack: 0.003,
        delay: 0.016,
        detune: -6,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 4186.01,
        duration: 0.12,
        volume: 0.042,
        attack: 0.003,
        delay: 0.022,
      });
    });
  },

  /** Gunsmith modular rail attachment slide + torque-lever ratchet lock + gold confirmation tick */
  attachmentInstall(): void {
    if (recordedCue('attachmentInstall')) return;
    withAudioCtx((ctx) => {
      // Precision Picatinny rail slide zip
      playSweptNoise(ctx, {
        duration: 0.092,
        filterType: 'bandpass',
        startFreq: 1750,
        midFreq: 3550,
        endFreq: 2100,
        midRatio: 0.6,
        q: 2.8,
        volume: 0.115,
        attack: 0.006,
      });
      // Authoritative machined locking detent clack
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 235,
        endFreq: 96,
        duration: 0.07,
        volume: 0.15,
        attack: 0.003,
        delay: 0.088,
      });
      playSweptNoise(ctx, {
        duration: 0.034,
        filterType: 'bandpass',
        startFreq: 3600,
        endFreq: 1650,
        q: 3.2,
        volume: 0.13,
        attack: 0.002,
        delay: 0.092,
      });
      // Refined brushed-gold calibration confirmation chime (E5 -> B5)
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 659.25,
        duration: 0.18,
        volume: 0.088,
        attack: 0.006,
        delay: 0.12,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 987.77,
        duration: 0.28,
        volume: 0.092,
        attack: 0.006,
        delay: 0.175,
        detune: 3,
      });
    });
  },
  /** Crystalline frosted-glass & titanium bell harmonic triad for non-vocab gem drops (MP-safe) */
  gemDrop(): void {
    withAudioCtx((ctx) => {
      // Shimmering A-major crystalline arpeggio (A5 -> C#6 -> E6 -> A6) + subtle glass overtone
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 880.0,
        duration: 0.26,
        volume: 0.095,
        attack: 0.004,
        delay: 0,
      });
      playShapedTone(ctx, {
        type: 'triangle',
        startFreq: 1760.0,
        duration: 0.16,
        volume: 0.032,
        attack: 0.003,
        delay: 0.004,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1108.73,
        duration: 0.28,
        volume: 0.09,
        attack: 0.004,
        delay: 0.068,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1318.51,
        duration: 0.34,
        volume: 0.096,
        attack: 0.004,
        delay: 0.138,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 1760.0,
        duration: 0.46,
        volume: 0.088,
        attack: 0.005,
        delay: 0.21,
        detune: 4,
      });
      playShapedTone(ctx, {
        type: 'sine',
        startFreq: 2637.02,
        duration: 0.32,
        volume: 0.028,
        attack: 0.004,
        delay: 0.215,
      });
    });
  },
};

export interface DialogueTurn {
  speaker: 'M' | 'F' | 'N';
  text: string;
}

let dialogueToken = 0;
let speechStartTimer: number | null = null;
let resumeSpeechAt = 0;

function cancelNativeSpeech() {
  const synth = window.speechSynthesis;
  if (!synth?.speaking && !synth?.pending) return;
  resumeSpeechAt = performance.now() + 64;
  synth.cancel();
}

// WebKit/Chromium can drop an utterance submitted in the same task as cancel().
// Keep the first, un-interrupted utterance synchronous for gesture-gated playback.
function speakCurrent(utter: SpeechSynthesisUtterance, token: number, failed: () => void, leadMs = 0) {
  const run = () => {
    if (token !== dialogueToken) return;
    speechStartTimer = null;
    try {
      window.speechSynthesis.speak(utter);
    } catch {
      failed();
    }
  };
  const delay = Math.max(leadMs, resumeSpeechAt - performance.now());
  if (delay > 0) speechStartTimer = window.setTimeout(run, Math.ceil(delay));
  else run();
}
let activeFallbackAudio: HTMLAudioElement | null = null;
let speechWatchdogTimer: number | null = null;
let wordEnZhPauseTimer: number | null = null;
let wordEnZhWatchdogTimer: number | null = null;

type TtsFallbackReason =
  | 'unsupported'
  | 'android_wechat_no_voice'
  | 'speech_error'
  | 'speech_timeout'
  | 'mp3_error';

function clearSpeechWatchdog(): void {
  if (speechStartTimer !== null) {
    window.clearTimeout(speechStartTimer);
    speechStartTimer = null;
  }
  if (speechWatchdogTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(speechWatchdogTimer);
  }
  speechWatchdogTimer = null;
}

function clearWordEnZhTimers(): void {
  if (typeof window !== 'undefined') {
    if (wordEnZhPauseTimer !== null) {
      window.clearTimeout(wordEnZhPauseTimer);
    }
    if (wordEnZhWatchdogTimer !== null) {
      window.clearTimeout(wordEnZhWatchdogTimer);
    }
  }
  wordEnZhPauseTimer = null;
  wordEnZhWatchdogTimer = null;
}

function clearActiveFallbackAudio(): void {
  if (!activeFallbackAudio) return;
  try {
    activeFallbackAudio.onended = null;
    activeFallbackAudio.onerror = null;
    activeFallbackAudio.pause();
    activeFallbackAudio.src = '';
  } catch {
    // ignore
  }
  activeFallbackAudio = null;
}

function isAndroidWeChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /MicroMessenger/i.test(ua) && /Android/i.test(ua);
}

function buildStaticTtsMp3Url(baseUrl: string, text: string): string {
  const trimmedBase = baseUrl.trim().replace(/\/+$/, '');
  const trimmedText = text.trim();
  if (!trimmedBase || !trimmedText) return '';
  const slug = trimmedText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  if (!slug) return '';
  if (trimmedBase.includes('{text}') || trimmedBase.includes('{slug}')) {
    return trimmedBase
      .replace(/\{text\}/g, encodeURIComponent(trimmedText))
      .replace(/\{slug\}/g, encodeURIComponent(slug));
  }
  return `${trimmedBase}/${encodeURIComponent(slug)}.mp3`;
}

/** Gentle dual-syllable acoustic cue pulse when native speech synthesis is unavailable or silent */
function playSoftTtsCuePulse(): void {
  withAudioCtx((ctx) => {
    playShapedTone(ctx, {
      type: 'sine',
      startFreq: 659.25,
      endFreq: 698.46,
      duration: 0.11,
      volume: 0.085,
      attack: 0.01,
    });
    playShapedTone(ctx, {
      type: 'triangle',
      startFreq: 329.63,
      duration: 0.1,
      volume: 0.04,
      attack: 0.012,
      filterType: 'lowpass',
      filterFreq: 1100,
    });
    playShapedTone(ctx, {
      type: 'sine',
      startFreq: 783.99,
      endFreq: 880.0,
      duration: 0.15,
      volume: 0.09,
      attack: 0.012,
      delay: 0.095,
    });
    playShapedTone(ctx, {
      type: 'triangle',
      startFreq: 392.0,
      duration: 0.14,
      volume: 0.042,
      attack: 0.014,
      delay: 0.095,
      filterType: 'lowpass',
      filterFreq: 1200,
    });
  });
}

function dispatchTtsFallbackEvent(text: string, reason: TtsFallbackReason): void {
  playSoftTtsCuePulse();
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function' &&
    typeof CustomEvent !== 'undefined'
  ) {
    try {
      window.dispatchEvent(
        new CustomEvent('apex-tts-fallback', {
          detail: { text, reason },
        })
      );
    } catch {
      // ignore in restricted environments
    }
  }
}

function triggerTtsFallback(
  text: string,
  reason: TtsFallbackReason,
  token: number,
  rate: number,
  onComplete?: (usedAudio: boolean) => void
): void {
  if (token !== dialogueToken) return;
  const baseUrl = getConfiguredTtsBaseUrl();
  if (baseUrl && typeof Audio !== 'undefined') {
    const mp3Url = buildStaticTtsMp3Url(baseUrl, text);
    if (mp3Url) {
      clearActiveFallbackAudio();
      let settled = false;
      const audio = new Audio(mp3Url);
      activeFallbackAudio = audio;
      try {
        audio.playbackRate = Math.max(0.65, Math.min(1.25, rate));
      } catch {
        // ignore unsupported playbackRate
      }
      const handleFailure = () => {
        if (settled || token !== dialogueToken) return;
        settled = true;
        if (activeFallbackAudio === audio) {
          activeFallbackAudio = null;
        }
        dispatchTtsFallbackEvent(text, 'mp3_error');
        onComplete?.(false);
      };
      audio.onended = () => {
        if (settled) return;
        settled = true;
        if (activeFallbackAudio === audio) {
          activeFallbackAudio = null;
        }
        if (token === dialogueToken) {
          onComplete?.(true);
        }
      };
      audio.onerror = handleFailure;
      try {
        const playResult = audio.play();
        if (playResult && typeof playResult.catch === 'function') {
          playResult.catch(handleFailure);
        }
        return;
      } catch {
        handleFailure();
        return;
      }
    }
  }
  dispatchTtsFallbackEvent(text, reason);
  onComplete?.(false);
}

export function stopSpeech() {
  stopListeningAudioOnly();
  dialogueToken += 1;
  clearSpeechWatchdog();
  clearWordEnZhTimers();
  clearActiveFallbackAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      cancelNativeSpeech();
    } catch {
      // ignore
    }
  }
}

let mobileAudioUnlocked = false;

/** Unlock Web Audio & iOS/WeChat SpeechSynthesis on first user touch/click gesture */
export function unlockMobileAudio() {
  if (typeof window === 'undefined') return;
  getCtx();
  if (mobileAudioUnlocked) return;
  mobileAudioUnlocked = true;
  try {
    if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      window.speechSynthesis.getVoices();
      // Silent primer utterance unlocks iOS Safari TTS for subsequent async playback
      const primer = new SpeechSynthesisUtterance('');
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    }
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  const onceUnlock = () => unlockMobileAudio();
  window.addEventListener('keydown', onceUnlock, { once: true, passive: true });
  window.addEventListener('pointerdown', onceUnlock, { once: true, passive: true });
  window.addEventListener('touchstart', onceUnlock, { once: true, passive: true });
}

/** Native Web Speech API English pronunciation engine with Android WeChat XWeb MP3 & acoustic cue fallback */
export function speakEnglish(text: string, rate = 0.92) {
  const trimmed = text.trim();
  if (!trimmed || typeof window === 'undefined') return;

  stopListeningAudioOnly();
  const token = ++dialogueToken;
  clearSpeechWatchdog();
  clearWordEnZhTimers();
  clearActiveFallbackAudio();

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    triggerTtsFallback(trimmed, 'unsupported', token, rate);
    return;
  }

  try {
    const voices = window.speechSynthesis.getVoices();
    const enVoices = voices.filter((v) => /^en[-_]/i.test(v.lang));
    if (isAndroidWeChatBrowser() && enVoices.length === 0) {
      triggerTtsFallback(trimmed, 'android_wechat_no_voice', token, rate);
      return;
    }

    // Avoid iOS Safari bug where unconditional cancel() right before speak() drops audio
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      cancelNativeSpeech();
    }
    const utter = new SpeechSynthesisUtterance(trimmed);
    utter.lang = 'en-US';
    utter.rate = Math.max(0.65, Math.min(1.2, rate));
    utter.pitch = 1.0;

    const preferred =
      voices.find(
        (v) => /en[-_]US/i.test(v.lang) && /Samantha|Google US English|Natural|Aria|Jenny/i.test(v.name)
      ) || voices.find((v) => /en[-_](US|GB)/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    let started = false;
    let settled = false;

    utter.onstart = () => {
      if (settled || token !== dialogueToken) return;
      started = true;
      clearSpeechWatchdog();
    };
    utter.onend = () => {
      if (settled || token !== dialogueToken) return;
      settled = true;
      clearSpeechWatchdog();
    };
    utter.onerror = (ev) => {
      if (settled || token !== dialogueToken) return;
      clearSpeechWatchdog();
      const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
      if (errCode === 'canceled' || errCode === 'interrupted') return;
      settled = true;
      triggerTtsFallback(trimmed, 'speech_error', token, rate);
    };

    speechWatchdogTimer = window.setTimeout(() => {
      speechWatchdogTimer = null;
      if (settled || started || token !== dialogueToken) return;
      if (window.speechSynthesis.speaking) return;
      settled = true;
      try {
        cancelNativeSpeech();
      } catch {
        // ignore
      }
      triggerTtsFallback(trimmed, 'speech_timeout', token, rate);
    }, 1200);

    speakCurrent(utter, token, () => {
      settled = true;
      clearSpeechWatchdog();
      triggerTtsFallback(trimmed, 'speech_error', token, rate);
    });
  } catch {
    clearSpeechWatchdog();
    triggerTtsFallback(trimmed, 'speech_error', token, rate);
  }
}

interface SpeakDialogueInternalOptions {
  rate?: number;
  repeatTwice?: boolean;
  onTurnChange?: (turnIndex: number, pass: 1 | 2) => void;
  onFinish?: () => void;
  skipRadioBeep?: boolean;
}

/**
 * Plays a realistic multi-turn English listening dialogue or monologue with
 * distinct Male / Female / Narrator pitches, optional "Play Twice" (读两遍) mode,
 * and automatic Android WeChat XWeb MP3 / acoustic-cue fallback.
 */
export function speakDialogue(
  turns: DialogueTurn[],
  options?: {
    rate?: number;
    repeatTwice?: boolean;
    onTurnChange?: (turnIndex: number, pass: 1 | 2) => void;
    onFinish?: () => void;
  }
) {
  stopListeningAudioOnly();
  speakDialogueCore(turns, options);
}

function speakDialogueCore(turns: DialogueTurn[], options?: SpeakDialogueInternalOptions) {
  if (typeof window === 'undefined') {
    options?.onFinish?.();
    return;
  }

  const token = ++dialogueToken;
  clearSpeechWatchdog();
  clearWordEnZhTimers();
  clearActiveFallbackAudio();

  const rate = Math.max(0.68, Math.min(1.25, options?.rate ?? 0.9));
  const totalPasses = options?.repeatTwice ? 2 : 1;

  const speechSupported =
    'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const voices = speechSupported ? window.speechSynthesis.getVoices() : [];
  const enVoices = voices.filter((v) => /^en[-_]/i.test(v.lang));
  const forceFallback = !speechSupported || (isAndroidWeChatBrowser() && enVoices.length === 0);
  const initialFallbackReason: TtsFallbackReason = !speechSupported
    ? 'unsupported'
    : 'android_wechat_no_voice';

  if (speechSupported) {
    try {
      cancelNativeSpeech();
    } catch {
      // ignore
    }
  }

  const femaleVoice =
    enVoices.find((v) => /Samantha|Aria|Jenny|Victoria|Karen|Google US English|Zira/i.test(v.name)) ||
    enVoices[0];
  const maleVoice =
    enVoices.find((v) => /Alex|Daniel|Guy|David|Fred|Matthew|Tom|Google UK English Male/i.test(v.name)) ||
    enVoices[1] ||
    enVoices[0];

  if (!options?.skipRadioBeep) {
    SFX.radioBeep();
  }

  const playStep = (pass: 1 | 2, idx: number) => {
    if (token !== dialogueToken) return;
    if (idx >= turns.length) {
      if (pass < totalPasses) {
        window.setTimeout(() => {
          if (token !== dialogueToken) return;
          SFX.radioBeep();
          playStep(2, 0);
        }, 900);
      } else {
        options?.onFinish?.();
      }
      return;
    }

    const turn = turns[idx];
    options?.onTurnChange?.(idx, pass);

    const advanceAfterFallback = (usedAudio: boolean) => {
      if (token !== dialogueToken) return;
      const delayMs = usedAudio ? 360 : 1100;
      window.setTimeout(() => playStep(pass, idx + 1), delayMs);
    };

    if (forceFallback) {
      triggerTtsFallback(turn.text, initialFallbackReason, token, rate, advanceAfterFallback);
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(turn.text);
      utter.lang = 'en-US';
      utter.rate = rate;
      if (turn.speaker === 'M') {
        utter.pitch = 0.86;
        if (maleVoice) utter.voice = maleVoice;
      } else if (turn.speaker === 'F') {
        utter.pitch = 1.14;
        if (femaleVoice) utter.voice = femaleVoice;
      } else {
        utter.pitch = 1.0;
        if (femaleVoice) utter.voice = femaleVoice;
      }

      let started = false;
      let settled = false;

      utter.onstart = () => {
        if (settled || token !== dialogueToken) return;
        started = true;
        clearSpeechWatchdog();
      };
      utter.onend = () => {
        if (settled || token !== dialogueToken) return;
        clearSpeechWatchdog();
        settled = true;
        window.setTimeout(() => playStep(pass, idx + 1), 360);
      };
      utter.onerror = (ev) => {
        if (settled || token !== dialogueToken) return;
        clearSpeechWatchdog();
        const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
        if (errCode === 'canceled' || errCode === 'interrupted') return;
        settled = true;
        triggerTtsFallback(turn.text, 'speech_error', token, rate, advanceAfterFallback);
      };

      speechWatchdogTimer = window.setTimeout(() => {
        speechWatchdogTimer = null;
        if (settled || started || token !== dialogueToken) return;
        if (window.speechSynthesis.speaking) return;
        settled = true;
        try {
          cancelNativeSpeech();
        } catch {
          // ignore
        }
        triggerTtsFallback(turn.text, 'speech_timeout', token, rate, advanceAfterFallback);
      }, 1400);

      speakCurrent(utter, token, () => {
        settled = true;
        clearSpeechWatchdog();
        triggerTtsFallback(turn.text, 'speech_error', token, rate, advanceAfterFallback);
      });
    } catch {
      clearSpeechWatchdog();
      triggerTtsFallback(turn.text, 'speech_error', token, rate, advanceAfterFallback);
    }
  };

  playStep(1, 0);
}

const POS_PREFIX_RE =
  /^(?:(?:modal\s+)?(?:vt|vi|adj|adv|prep|conj|pron|num|art|int|aux|phr|n|v)\.(?:\s*[/&·]\s*(?:vt|vi|adj|adv|prep|conj|pron|num|art|int|aux|phr|n|v)\.)*\s*)+/i;

function countZhChars(text: string): number {
  const matches = text.match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

function trimToMaxZhChars(text: string, maxZh: number): string {
  if (countZhChars(text) <= maxZh) return text;
  let zhSeen = 0;
  let cutIdx = text.length;
  for (let i = 0; i < text.length; i++) {
    if (/[\u4e00-\u9fff]/.test(text[i])) {
      zhSeen += 1;
      if (zhSeen > maxZh) {
        cutIdx = i;
        break;
      }
    }
  }
  return text
    .slice(0, cutIdx)
    .replace(/[，,、/；;：:\s]+$/, '')
    .trim();
}

/**
 * Cleans a vocab Chinese gloss for crisp combat pronunciation:
 * - Strips POS prefixes (n., v., vt., vi., adj., adv., prep., conj., pron., num., art., int.)
 * - Removes parenthetical notes (...) / （...）
 * - Splits on ; / ； and joins at most the first 1–2 concise meanings (<= 10 Chinese chars)
 */
export function cleanSpokenZhMeaning(rawZh: string): string {
  if (!rawZh) return '';
  let stripped = rawZh.trim();
  if (!stripped) return '';

  // Remove parenthetical notes (2 passes handle adjacent/nested notes)
  for (let pass = 0; pass < 2; pass++) {
    stripped = stripped.replace(/[（(][^）)]*[）)]/g, '');
  }

  // Turn space-separated secondary POS markers into semicolon splits
  stripped = stripped.replace(
    /\s+(?=(?:modal\s+)?(?:vt|vi|adj|adv|prep|conj|pron|num|art|int|aux|phr|n|v)\.\s*)/gi,
    '；'
  );

  const rawSegments = stripped.split(/[;；]+/);
  const cleanedSegments: string[] = [];
  for (const seg of rawSegments) {
    const cleaned = seg
      .trim()
      .replace(POS_PREFIX_RE, '')
      .replace(/^[/&·、，,\s]+/, '')
      .replace(/[/&·、，,\s]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned && !cleanedSegments.includes(cleaned)) {
      cleanedSegments.push(cleaned);
    }
  }

  if (cleanedSegments.length === 0) return '';

  let first = cleanedSegments[0];
  if (countZhChars(first) > 10) {
    const subParts = first
      .split(/[，,、/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (subParts.length > 0 && countZhChars(subParts[0]) > 0 && countZhChars(subParts[0]) <= 10) {
      first = subParts[0];
    } else {
      first = trimToMaxZhChars(first, 10);
    }
  }

  if (cleanedSegments.length >= 2) {
    const second = cleanedSegments[1];
    const firstCount = countZhChars(first);
    const secondCount = countZhChars(second);
    if (secondCount > 0 && firstCount + secondCount <= 10) {
      return `${first}，${second}`;
    }
  }

  return first;
}

/**
 * Rapid bilingual combat pronunciation: speaks wordEn (en-US) -> 90ms pause -> concise Chinese meaning (zh-CN).
 * The mixer lowers background effects while pronunciation is active.
 * Respects muted state, interrupts cleanly via shared dialogueToken/stopSpeech(), and guarantees onEnd via 3.2s watchdog.
 */
export function speakWordEnZh(
  wordEn: string,
  meaningZh: string,
  opts?: { rate?: number; afterShot?: boolean; onEnd?: () => void }
): boolean {
  if (!isSoundEnabled()) return false;
  const trimmedEn = wordEn.trim();
  if (!trimmedEn || typeof window === 'undefined') return false;

  stopListeningAudioOnly();
  const token = ++dialogueToken;
  clearSpeechWatchdog();
  clearWordEnZhTimers();
  clearActiveFallbackAudio();

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    opts?.onEnd?.();
    return false;
  }

  const enRate = Math.max(0.8, Math.min(1.15, opts?.rate ?? 1.0));
  const cleanedZh = cleanSpokenZhMeaning(meaningZh);

  let finished = false;
  const finishOnce = () => {
    if (finished || token !== dialogueToken) return;
    finished = true;
    clearWordEnZhTimers();
    opts?.onEnd?.();
  };

  try {
    const voices = window.speechSynthesis.getVoices();
    const enVoices = voices.filter((v) => /^en[-_]/i.test(v.lang));
    if (isAndroidWeChatBrowser() && enVoices.length === 0) {
      triggerTtsFallback(trimmedEn, 'android_wechat_no_voice', token, enRate, () => finishOnce());
      return true;
    }

    // Avoid iOS Safari bug where unconditional cancel() right before speak() drops audio
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      cancelNativeSpeech();
    }

    const enVoice =
      voices.find(
        (v) => /en[-_]US/i.test(v.lang) && /Samantha|Google US English|Natural|Aria|Jenny/i.test(v.name)
      ) ||
      voices.find((v) => /en[-_](US|GB)/i.test(v.lang)) ||
      enVoices[0];

    const zhVoice =
      voices.find(
        (v) =>
          /zh[-_]CN/i.test(v.lang) &&
          /Ting-?Ting|Xiaoxiao|Meijia|Google 普通话|Natural|Microsoft/i.test(v.name)
      ) ||
      voices.find((v) => /zh[-_](CN|Hans)/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang));

    const enUtter = new SpeechSynthesisUtterance(trimmedEn);
    enUtter.lang = 'en-US';
    enUtter.rate = enRate;
    enUtter.pitch = 1.0;
    if (enVoice) enUtter.voice = enVoice;

    wordEnZhWatchdogTimer = window.setTimeout(() => {
      wordEnZhWatchdogTimer = null;
      if (finished || token !== dialogueToken) return;
      try {
        cancelNativeSpeech();
      } catch {
        // ignore
      }
      finishOnce();
    }, 3200);

    enUtter.onend = () => {
      if (finished || token !== dialogueToken || !isSoundEnabled()) return;
      if (!cleanedZh) {
        finishOnce();
        return;
      }
      wordEnZhPauseTimer = window.setTimeout(() => {
        wordEnZhPauseTimer = null;
        if (finished || token !== dialogueToken || !isSoundEnabled()) return;
        try {
          const zhUtter = new SpeechSynthesisUtterance(cleanedZh);
          zhUtter.lang = 'zh-CN';
          zhUtter.rate = 1.08;
          zhUtter.pitch = 1.0;
          if (zhVoice) zhUtter.voice = zhVoice;
          zhUtter.onend = () => finishOnce();
          zhUtter.onerror = (ev) => {
            if (finished || token !== dialogueToken) return;
            const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
            if (errCode === 'canceled' || errCode === 'interrupted') return;
            finishOnce();
          };
          speakCurrent(zhUtter, token, finishOnce);
        } catch {
          finishOnce();
        }
      }, 90);
    };

    enUtter.onerror = (ev) => {
      if (finished || token !== dialogueToken) return;
      const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
      if (errCode === 'canceled' || errCode === 'interrupted') return;
      finishOnce();
    };

    // Leave room for the initial shot and the 44 ms impact before the first phoneme.
    speakCurrent(enUtter, token, finishOnce, opts?.afterShot && mobileAudioUnlocked ? 175 : 0);
    return true;
  } catch {
    finishOnce();
    return false;
  }
}

/* =========================================================================
 * v20 Neural MP3 Studio Listening Player (Millisecond Per-Turn Timestamps)
 * ========================================================================= */

let listeningAudioEl: HTMLAudioElement | null = null;
let listeningCurrentUrl = '';
let listeningSessionToken = 0;
let listeningRafId: number | null = null;
let listeningLoopTimer: number | null = null;
let listeningSpeechFallbackActive = false;

/**
 * Resolves a public/ audio path cleanly across local dev (`/`),
 * GitHub Pages subpath (`/cc-game/`), and relative Capacitor (`./`) builds.
 */
function resolveListeningAssetUrl(relativePath: string): string {
  const clean = (relativePath || '').replace(/^\/+/, '');
  let base = './';
  try {
    const envBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL;
    if (typeof envBase === 'string' && envBase.trim().length > 0) {
      base = envBase.trim();
    }
  } catch {
    base = './';
  }
  if (!base.endsWith('/')) {
    base = `${base}/`;
  }
  return `${base}${clean}`;
}

function clearListeningWatchers(): void {
  if (typeof window !== 'undefined') {
    if (listeningRafId !== null && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(listeningRafId);
    }
    if (listeningLoopTimer !== null) {
      window.clearTimeout(listeningLoopTimer);
    }
  }
  listeningRafId = null;
  listeningLoopTimer = null;
}

function stopListeningAudioOnly(): void {
  listeningSessionToken += 1;
  listeningSpeechFallbackActive = false;
  clearListeningWatchers();
  if (listeningAudioEl) {
    try {
      listeningAudioEl.ontimeupdate = null;
      listeningAudioEl.onloadedmetadata = null;
      listeningAudioEl.onended = null;
      listeningAudioEl.onerror = null;
      listeningAudioEl.onplay = null;
      listeningAudioEl.pause();
    } catch {
      // ignore
    }
  }
}

/** Stops any active neural MP3 listening track, sentence loop, or speech-fallback loop cleanly. */
export function stopListeningLoop(): void {
  const wasSpeechFallback = listeningSpeechFallbackActive;
  stopListeningAudioOnly();
  if (wasSpeechFallback) {
    dialogueToken += 1;
    clearSpeechWatchdog();
    clearWordEnZhTimers();
    clearActiveFallbackAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        cancelNativeSpeech();
      } catch {
        // ignore
      }
    }
  }
}

function applyAudioRateWithPitchPreservation(audio: HTMLAudioElement, rate: number): void {
  try {
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    const pitchAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ('preservesPitch' in pitchAudio) pitchAudio.preservesPitch = true;
    if ('mozPreservesPitch' in pitchAudio) pitchAudio.mozPreservesPitch = true;
    if ('webkitPreservesPitch' in pitchAudio) pitchAudio.webkitPreservesPitch = true;
  } catch {
    // ignore unsupported properties
  }
}

export interface PlayListeningTrackOptions {
  rate?: number;
  isMutatedDynamic?: boolean;
  startTurnIndex?: number;
  stopAfterTurnIndex?: number;
  loopTurnIndex?: number;
  onTurnStart?: (turnIdx: number) => void;
  onProgress?: (curSec: number, durSec: number) => void;
  onEnd?: () => void;
}

export interface PlayListeningTrackResult {
  mode: 'neural_mp3' | 'speech_fallback';
  accent?: 'US' | 'UK';
}

/**
 * Plays a studio-quality multi-speaker neural MP3 listening track with millisecond
 * per-turn timestamps, single-sentence looping, pitch-preserved speed control (0.7x–1.25x),
 * and seamless automatic fallback to `speakDialogue` when mutated dynamically or offline.
 */
export function playListeningTrack(
  trackId: string,
  fallbackTurns: Array<{ speaker: 'M' | 'F' | 'N'; text: string }>,
  opts?: PlayListeningTrackOptions
): PlayListeningTrackResult {
  stopSpeech();

  const clampedRate = Math.max(0.7, Math.min(1.25, opts?.rate ?? 1.0));
  const entry = getListeningAudioEntry(trackId);
  const sessionToken = ++listeningSessionToken;

  const runSpeechFallback = () => {
    if (sessionToken !== listeningSessionToken) return;
    if (fallbackTurns.length === 0) {
      opts?.onEnd?.();
      return;
    }

    listeningSpeechFallbackActive = true;

    if (opts?.loopTurnIndex !== undefined) {
      const targetIdx = Math.max(0, Math.min(fallbackTurns.length - 1, opts.loopTurnIndex));
      const loopSingle = () => {
        if (sessionToken !== listeningSessionToken) return;
        speakDialogueCore([fallbackTurns[targetIdx]], {
          rate: clampedRate,
          skipRadioBeep: true,
          onTurnChange: () => {
            if (sessionToken === listeningSessionToken) {
              opts.onTurnStart?.(targetIdx);
            }
          },
          onFinish: () => {
            if (sessionToken !== listeningSessionToken) return;
            listeningLoopTimer = window.setTimeout(() => {
              listeningLoopTimer = null;
              loopSingle();
            }, 320);
          },
        });
      };
      loopSingle();
      return;
    }

    const startIdx = Math.max(0, Math.min(fallbackTurns.length - 1, opts?.startTurnIndex ?? 0));
    const endIdx =
      opts?.stopAfterTurnIndex !== undefined
        ? Math.max(startIdx, Math.min(fallbackTurns.length - 1, opts.stopAfterTurnIndex))
        : fallbackTurns.length - 1;
    const slicedTurns = fallbackTurns.slice(startIdx, endIdx + 1);

    speakDialogueCore(slicedTurns, {
      rate: clampedRate,
      skipRadioBeep: startIdx > 0 || opts?.stopAfterTurnIndex !== undefined,
      onTurnChange: (localIdx) => {
        if (sessionToken === listeningSessionToken) {
          opts?.onTurnStart?.(startIdx + localIdx);
        }
      },
      onFinish: () => {
        if (sessionToken !== listeningSessionToken) return;
        listeningSpeechFallbackActive = false;
        opts?.onEnd?.();
      },
    });
  };

  if (
    !entry ||
    opts?.isMutatedDynamic ||
    typeof window === 'undefined' ||
    typeof Audio === 'undefined'
  ) {
    runSpeechFallback();
    return { mode: 'speech_fallback', accent: entry?.accent };
  }

  const turns = entry.turns;
  const findTurn = (idx: number) => turns.find((t) => t.index === idx) ?? turns[idx] ?? null;

  const isLoopMode = opts?.loopTurnIndex !== undefined;
  const loopTurn = isLoopMode && opts?.loopTurnIndex !== undefined ? findTurn(opts.loopTurnIndex) : null;
  const startTurn =
    !isLoopMode && opts?.startTurnIndex !== undefined ? findTurn(opts.startTurnIndex) : null;
  const stopTurn =
    !isLoopMode && opts?.stopAfterTurnIndex !== undefined ? findTurn(opts.stopAfterTurnIndex) : null;

  const startSec = isLoopMode
    ? Math.max(0, loopTurn ? loopTurn.startSec : 0)
    : Math.max(0, startTurn ? startTurn.startSec : 0);
  const stopSec: number | null = isLoopMode
    ? Math.max(startSec + 0.08, loopTurn ? loopTurn.endSec : entry.durationSec)
    : stopTurn
      ? Math.max(startSec + 0.08, stopTurn.endSec)
      : null;

  const url = resolveListeningAssetUrl(entry.url);
  if (!listeningAudioEl) {
    listeningAudioEl = new Audio();
  }
  const audio = listeningAudioEl;
  audio.preload = 'auto';

  let finished = false;
  let fellBack = false;
  let didSeekInitial = startSec === 0;
  let loopPausePending = false;
  let lastReportedTurnIdx = -1;

  const finishOnce = () => {
    if (finished || sessionToken !== listeningSessionToken) return;
    finished = true;
    clearListeningWatchers();
    opts?.onEnd?.();
  };

  const fallbackOnce = () => {
    if (fellBack || finished || sessionToken !== listeningSessionToken) return;
    fellBack = true;
    clearListeningWatchers();
    try {
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onplay = null;
      audio.pause();
    } catch {
      // ignore
    }
    runSpeechFallback();
  };

  const getTotalDuration = (): number => {
    const d = audio.duration;
    return Number.isFinite(d) && d > 0 ? d : entry.durationSec;
  };

  const seekSafely = (targetSec: number): boolean => {
    try {
      const maxDur = getTotalDuration();
      const clamped = Math.max(0, Math.min(targetSec, Math.max(0, maxDur - 0.02)));
      audio.currentTime = clamped;
      return true;
    } catch {
      return false;
    }
  };

  const resolveTurnIndexAt = (curSec: number): number => {
    if (turns.length === 0) return -1;
    let active = turns[0].index;
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i];
      if (curSec >= t.startSec - 0.04) {
        active = t.index;
      } else {
        break;
      }
    }
    return active;
  };

  const reportTurnIfChanged = (curSec: number) => {
    const idx =
      isLoopMode && opts?.loopTurnIndex !== undefined
        ? opts.loopTurnIndex
        : resolveTurnIndexAt(curSec);
    if (idx >= 0 && idx !== lastReportedTurnIdx) {
      lastReportedTurnIdx = idx;
      opts?.onTurnStart?.(idx);
    }
  };

  const scheduleLoopRestart = () => {
    if (loopPausePending || sessionToken !== listeningSessionToken) return;
    loopPausePending = true;
    clearListeningWatchers();
    try {
      audio.pause();
    } catch {
      // ignore
    }
    const dur = getTotalDuration();
    if (stopSec !== null) {
      opts?.onProgress?.(Math.min(stopSec, dur), dur);
    }
    listeningLoopTimer = window.setTimeout(() => {
      listeningLoopTimer = null;
      if (sessionToken !== listeningSessionToken || fellBack || finished) return;
      loopPausePending = false;
      seekSafely(startSec);
      applyAudioRateWithPitchPreservation(audio, clampedRate);
      if (opts?.loopTurnIndex !== undefined) {
        lastReportedTurnIdx = opts.loopTurnIndex;
        opts.onTurnStart?.(opts.loopTurnIndex);
      }
      try {
        const playRes = audio.play();
        if (playRes && typeof playRes.catch === 'function') {
          playRes.catch(fallbackOnce);
        }
        startRafWatcher();
      } catch {
        fallbackOnce();
      }
    }, 320);
  };

  const syncPlayback = () => {
    if (sessionToken !== listeningSessionToken || finished || fellBack || loopPausePending) return;
    if (!didSeekInitial) return;

    const curSec = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const totalDur = getTotalDuration();
    opts?.onProgress?.(curSec, totalDur);
    reportTurnIfChanged(curSec);

    if (stopSec !== null && curSec >= stopSec - 0.02) {
      if (isLoopMode) {
        scheduleLoopRestart();
      } else {
        try {
          audio.pause();
        } catch {
          // ignore
        }
        opts?.onProgress?.(Math.min(stopSec, totalDur), totalDur);
        finishOnce();
      }
    }
  };

  const rafTick = () => {
    listeningRafId = null;
    if (sessionToken !== listeningSessionToken || finished || fellBack || loopPausePending) return;
    syncPlayback();
    if (
      sessionToken === listeningSessionToken &&
      !finished &&
      !fellBack &&
      !loopPausePending &&
      !audio.paused &&
      typeof window.requestAnimationFrame === 'function'
    ) {
      listeningRafId = window.requestAnimationFrame(rafTick);
    }
  };

  const startRafWatcher = () => {
    if (
      listeningRafId === null &&
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function'
    ) {
      listeningRafId = window.requestAnimationFrame(rafTick);
    }
  };

  audio.ontimeupdate = syncPlayback;
  audio.onplay = () => {
    if (sessionToken !== listeningSessionToken) return;
    applyAudioRateWithPitchPreservation(audio, clampedRate);
    if (didSeekInitial) {
      reportTurnIfChanged(Number.isFinite(audio.currentTime) ? audio.currentTime : startSec);
    }
    startRafWatcher();
  };
  audio.onended = () => {
    if (sessionToken !== listeningSessionToken || finished || fellBack) return;
    if (isLoopMode) {
      scheduleLoopRestart();
    } else {
      const totalDur = getTotalDuration();
      opts?.onProgress?.(totalDur, totalDur);
      finishOnce();
    }
  };
  audio.onerror = fallbackOnce;

  const sameSourceLoaded = listeningCurrentUrl === url && audio.readyState >= 1;
  if (sameSourceLoaded) {
    didSeekInitial = seekSafely(startSec) || startSec === 0;
    applyAudioRateWithPitchPreservation(audio, clampedRate);
    reportTurnIfChanged(startSec);
  } else {
    listeningCurrentUrl = url;
    audio.onloadedmetadata = () => {
      if (sessionToken !== listeningSessionToken || finished || fellBack) return;
      if (!didSeekInitial) {
        didSeekInitial = seekSafely(startSec) || true;
      }
      applyAudioRateWithPitchPreservation(audio, clampedRate);
      reportTurnIfChanged(startSec);
      startRafWatcher();
    };
    audio.src = url;
    try {
      audio.load();
    } catch {
      // ignore in mocked Audio environments
    }
    applyAudioRateWithPitchPreservation(audio, clampedRate);
    if (didSeekInitial) {
      reportTurnIfChanged(startSec);
    }
  }

  try {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(fallbackOnce);
    }
    startRafWatcher();
  } catch {
    fallbackOnce();
    return { mode: 'speech_fallback', accent: entry.accent };
  }

  return { mode: 'neural_mp3', accent: entry.accent };
}




