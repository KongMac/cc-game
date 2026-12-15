import type { LootRarity } from '../types/game';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let soundEnabledGlobal = true;

export function setGlobalSoundEnabled(enabled: boolean) {
  soundEnabledGlobal = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabledGlobal) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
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
  gain.connect(ctx.destination);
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
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

export const SFX = {
  /** Crisp tactile UI click */
  click() {
    playTone(720, 0.045, 'square', 0.045, 0, 440);
  },

  /** Mechanical keypad tap for hands-on spelling crates */
  keyTap() {
    playNoiseBurst(0.03, 'bandpass', 2400, 0.09, 0, 2.0);
    playTone(540, 0.035, 'triangle', 0.06, 0, 320);
  },

  /** Realistic suppressed tactical rifle shot (punchy bass + sharp crack + bolt click) */
  rifleShot(overdrive = false) {
    playNoiseBurst(0.085, 'bandpass', overdrive ? 1900 : 1450, 0.22, 0, 0.9);
    playTone(overdrive ? 210 : 165, 0.09, 'sawtooth', 0.16, 0, 42);
    playTone(980, 0.035, 'square', 0.05, 0.03, 620);
  },

  /** Signature realistic Web Audio gunshot tailored to each equipped firearm! */
  weaponFire(archetype: 'm4a1' | 'mp5' | 'hk416' | 'scarh' | 'awm' | 'railgun' = 'm4a1') {
    if (archetype === 'mp5') {
      // Silenced rapid 2-round SMG phut-phut
      [0, 0.075].forEach((d) => {
        playNoiseBurst(0.055, 'bandpass', 2100, 0.17, d, 1.4);
        playTone(230, 0.06, 'triangle', 0.12, d, 75);
      });
    } else if (archetype === 'hk416') {
      // Tactical crisp 3-round spec-ops burst!
      [0, 0.068, 0.136].forEach((d) => {
        playNoiseBurst(0.068, 'bandpass', 1650, 0.2, d, 1.0);
        playTone(185, 0.075, 'sawtooth', 0.15, d, 50);
      });
    } else if (archetype === 'scarh') {
      // Heavy 7.62mm booming battle rifle punch
      playNoiseBurst(0.13, 'lowpass', 1200, 0.26, 0, 0.7);
      playNoiseBurst(0.07, 'highpass', 2200, 0.14, 0, 1.1);
      playTone(135, 0.15, 'sawtooth', 0.22, 0, 32);
      playTone(860, 0.04, 'square', 0.06, 0.05, 420);
    } else if (archetype === 'awm') {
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
      // M4A1 balanced tactical crack
      this.rifleShot(false);
    }
  },

  /** Crisp bullet snap into magazine (Phase 1 brief load) */
  loadBullet() {
    playNoiseBurst(0.035, 'highpass', 2800, 0.12, 0, 2.0);
    playTone(880, 0.05, 'square', 0.07, 0, 1320);
    playTone(420, 0.05, 'triangle', 0.08, 0.04, 280);
  },

  /** Metallic magazine insert + bolt rack reload */
  reloadWeapon() {
    playNoiseBurst(0.05, 'bandpass', 1800, 0.12, 0, 1.8);
    playTone(340, 0.06, 'square', 0.07, 0, 220);
    playNoiseBurst(0.045, 'highpass', 2600, 0.13, 0.14, 2.0);
    playTone(920, 0.06, 'square', 0.08, 0.15, 1460);
    playTone(1180, 0.07, 'triangle', 0.09, 0.24, 680);
  },

  /** Crisp headshot kill confirm + rising combo chime */
  hit(combo = 1) {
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
    playTone(1850, 0.14, 'sawtooth', 0.1, 0, 620);
    playNoiseBurst(0.07, 'highpass', 2600, 0.11, 0.02);
  },

  /** Armor damage thud */
  damage() {
    playTone(160, 0.19, 'sawtooth', 0.16, 0, 58);
    playNoiseBurst(0.12, 'lowpass', 500, 0.15, 0.02);
  },

  /** Tactical jump boost */
  jump() {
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
    playTone(380, 0.14, 'sine', 0.16, 0, 860);
    playTone(980, 0.2, 'triangle', 0.13, 0.05);
  },

  /** Radar ping pulse */
  scanner() {
    playTone(880, 0.12, 'sine', 0.11, 0, 1320);
    playTone(1320, 0.18, 'sine', 0.1, 0.11, 1760);
    playTone(1760, 0.2, 'sine', 0.07, 0.22);
  },

  /** Minecraft anvil / tactical crafting sound */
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
};

export interface DialogueTurn {
  speaker: 'M' | 'F' | 'N';
  text: string;
}

let dialogueToken = 0;

export function stopSpeech() {
  dialogueToken += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

let mobileAudioUnlocked = false;

/** Unlock Web Audio & iOS/WeChat SpeechSynthesis on first user touch/click gesture */
export function unlockMobileAudio() {
  if (mobileAudioUnlocked || typeof window === 'undefined') return;
  mobileAudioUnlocked = true;
  try {
    getCtx();
    if ('speechSynthesis' in window) {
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
  window.addEventListener('pointerdown', onceUnlock, { once: true, passive: true });
  window.addEventListener('touchstart', onceUnlock, { once: true, passive: true });
}

/** Native Web Speech API English pronunciation engine (zero cost, works offline & mobile-safe) */
export function speakEnglish(text: string, rate = 0.92) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    dialogueToken += 1;
    // Avoid iOS Safari bug where unconditional cancel() right before speak() drops audio
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = Math.max(0.65, Math.min(1.2, rate));
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(
        (v) => /en[-_]US/i.test(v.lang) && /Samantha|Google US English|Natural|Aria|Jenny/i.test(v.name)
      ) || voices.find((v) => /en[-_](US|GB)/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    window.speechSynthesis.speak(utter);
  } catch {
    // Gracefully ignore in headless browsers
  }
}

/**
 * Plays a realistic multi-turn English listening dialogue or monologue with
 * distinct Male / Female / Narrator pitches & optional "Play Twice" (读两遍) exam mode.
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
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onFinish?.();
    return;
  }

  const token = ++dialogueToken;
  const rate = Math.max(0.68, Math.min(1.18, options?.rate ?? 0.9));
  const totalPasses = options?.repeatTwice ? 2 : 1;

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  const voices = window.speechSynthesis.getVoices();
  const enVoices = voices.filter((v) => /^en[-_]/i.test(v.lang));
  const femaleVoice =
    enVoices.find((v) => /Samantha|Aria|Jenny|Victoria|Karen|Google US English|Zira/i.test(v.name)) ||
    enVoices[0];
  const maleVoice =
    enVoices.find((v) => /Alex|Daniel|Guy|David|Fred|Matthew|Tom|Google UK English Male/i.test(v.name)) ||
    enVoices[1] ||
    enVoices[0];

  SFX.radioBeep();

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

      utter.onend = () => {
        if (token !== dialogueToken) return;
        window.setTimeout(() => playStep(pass, idx + 1), 360);
      };
      utter.onerror = () => {
        if (token !== dialogueToken) return;
        options?.onFinish?.();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      options?.onFinish?.();
    }
  };

  playStep(1, 0);
}

