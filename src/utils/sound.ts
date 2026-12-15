import type { LootRarity } from '../types/game';

let audioCtx: AudioContext | null = null;
let soundEnabledGlobal = true;

export function setGlobalSoundEnabled(enabled: boolean) {
  soundEnabledGlobal = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabledGlobal) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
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
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const SFX = {
  click() {
    playTone(680, 0.055, 'square', 0.05, 0, 420);
  },
  hit(combo = 1) {
    const base = 520 + Math.min(combo, 7) * 55;
    playTone(base, 0.09, 'triangle', 0.16, 0, base * 1.25);
    playTone(base * 1.5, 0.13, 'sine', 0.12, 0.055);
  },
  damage() {
    playTone(180, 0.18, 'sawtooth', 0.14, 0, 75);
    playTone(110, 0.2, 'square', 0.08, 0.06, 65);
  },
  shieldBlock() {
    playTone(420, 0.12, 'sine', 0.15, 0, 840);
    playTone(960, 0.18, 'triangle', 0.12, 0.06);
  },
  scanner() {
    playTone(880, 0.12, 'sine', 0.1, 0, 1320);
    playTone(1320, 0.16, 'sine', 0.08, 0.11, 1760);
  },
  craft() {
    playTone(320, 0.09, 'square', 0.12, 0, 220);
    playTone(640, 0.15, 'triangle', 0.14, 0.08, 880);
    playTone(960, 0.22, 'sine', 0.12, 0.16);
  },
  loot(rarity: LootRarity) {
    if (rarity === 'mythic' || rarity === 'legendary') {
      playTone(523.25, 0.14, 'triangle', 0.16, 0);
      playTone(659.25, 0.14, 'triangle', 0.16, 0.1);
      playTone(783.99, 0.18, 'triangle', 0.17, 0.2);
      playTone(1046.5, 0.38, 'sine', 0.2, 0.3);
    } else if (rarity === 'epic' || rarity === 'rare') {
      playTone(587.33, 0.12, 'triangle', 0.14, 0);
      playTone(880, 0.22, 'sine', 0.15, 0.1);
    } else {
      playTone(490, 0.11, 'sine', 0.1, 0, 620);
    }
  },
  extractSuccess() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      playTone(n, 0.22, 'triangle', 0.15, i * 0.09);
    });
  },
};

/** Native Web Speech API English pronunciation engine (zero cost, works offline) */
export function speakEnglish(text: string, rate = 0.92) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = Math.max(0.65, Math.min(1.2, rate));
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en[-_]US/i.test(v.lang) && /Samantha|Google US English|Natural|Aria|Jenny/i.test(v.name)) ||
      voices.find((v) => /en[-_](US|GB)/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    window.speechSynthesis.speak(utter);
  } catch {
    // Gracefully ignore in headless browsers without TTS
  }
}
