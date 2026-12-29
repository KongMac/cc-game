// One graph for recorded effects and procedural fallbacks. Speech stays on its own channel.
const core = [
  'carbine0', 'carbine1', 'carbine2', 'rifle', 'marksman', 'shotgun', 'smg', 'pistol', 'bow',
  'reload', 'bolt', 'empty', 'snap', 'key', 'latch', 'plate0', 'plate1', 'plate2', 'miss', 'armor',
  'blast', 'flyby', 'slide',
] as const;
type Surface = 'grass' | 'gravel' | 'stone' | 'snow';
export type AtelierCue = 'stamp' | 'pour' | 'tap' | 'pin';
type Loop = 'wind' | 'gust' | 'rain';
type Sample = typeof core[number] | `${Surface}${0 | 1 | 2 | 3}` | Loop | Exclude<AtelierCue, 'pin'>;
type Space = { map: string; weather: string; quiet: boolean };
type Cue = AtelierCue | 'click' | 'keyTap' | 'loadBullet' | 'reloadWeapon' | 'weaponInspectClick' |
  'attachmentInstall' | 'ammoEmpty' | 'hit' | 'headshot' | 'ricochet' | 'damage' |
  'fragExplode' | 'tankCannon' | 'aircraftPass' | 'slideWhoosh' | 'jump' | 'shieldBlock';
type Voice = { source: AudioBufferSourceNode; volume: GainNode; stop: () => void };
const jitter = (range: number) => 1 + (Math.random() * 2 - 1) * range;
const clamp = (value: number) => Math.min(1, Math.max(-1, value));

const buffers = new Map<Sample, AudioBuffer>();
const pending = new Map<Sample, Promise<AudioBuffer | undefined>>();
const retryAfter = new Map<Sample, number>();

function loadSample(ctx: BaseAudioContext, name: Sample): Promise<AudioBuffer | undefined> {
  if (buffers.has(name)) return Promise.resolve(buffers.get(name));
  if ((retryAfter.get(name) ?? 0) > Date.now()) return Promise.resolve(undefined);
  const cached = pending.get(name);
  if (cached) return cached;
  const task = fetch(new URL('audio/fx-v1/' + name + '.mp3', document.baseURI))
    .then(r => {
      if (!r.ok) throw new Error('Missing sample');
      return r.arrayBuffer();
    })
    .then(bytes => ctx.decodeAudioData(bytes))
    .then(buffer => {
      buffers.set(name, buffer);
      return buffer;
    })
    .catch(() => {
      retryAfter.set(name, Date.now() + 30000);
      return undefined;
    })
    .finally(() => pending.delete(name));
  pending.set(name, task);
  return task;
}

// A returning player can shoot before the first pointerdown unlocks output.
// Decode without a playback device so the first hit also uses a recording.
export function warmRangeSamples() {
  if (typeof OfflineAudioContext === 'undefined' || buffers.has('carbine0') || pending.has('carbine0')) return;
  try {
    const decoder = new OfflineAudioContext(1, 1, 44100);
    for (const name of core) void loadSample(decoder, name);
  } catch {
    // The normal gesture-driven graph can still load them.
  }
}

class FieldMixer {
  readonly bus: GainNode;
  private readonly ctx: AudioContext;
  private readonly output: GainNode;
  private readonly reflections: DelayNode;
  private readonly voices = new Set<Voice>();
  private readonly loops = new Set<Voice>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly variants = new Map<string, number>();
  private scene?: Space;
  private sceneRevision = 0;
  private muted = false;
  private talking = false;
  private left = false;

  constructor(ctx: AudioContext, speechActive: () => boolean) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.output = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 9;
    limiter.ratio.value = 7;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.19;
    this.bus.connect(limiter).connect(this.output).connect(ctx.destination);
    this.reflections = ctx.createDelay(0.2);
    const wall = ctx.createBiquadFilter();
    wall.type = 'lowpass';
    wall.frequency.value = 2400;
    const wet = ctx.createGain();
    wet.gain.value = 0.14;
    this.reflections.connect(wall).connect(wet).connect(this.bus);
    document.addEventListener('visibilitychange', () => this.syncVolume());
    // Native speech and media-element playback can start asynchronously.
    window.setInterval(() => {
      const active = speechActive();
      if (active !== this.talking) {
        this.talking = active;
        this.bus.gain.setTargetAtTime(active ? 0.22 : 1, ctx.currentTime, active ? 0.018 : 0.15);
      }
    }, 60);
    this.syncVolume();
  }

  private syncVolume() {
    const silent = this.muted || document.hidden;
    this.output.gain.setTargetAtTime(silent ? 0 : 0.88, this.ctx.currentTime, silent ? 0.008 : 0.06);
    if (silent) for (const voice of this.voices) voice.stop();
    this.setScene(this.scene);
  }

  mute(value: boolean) {
    if (this.muted === value) return;
    this.muted = value;
    this.syncVolume();
  }

  prime() {
    for (const name of ['tap', 'stamp', 'pour', 'snap', 'key', 'latch', 'plate0', 'plate1', 'plate2', 'miss', 'reload', 'empty'] as const) void loadSample(this.ctx, name);
  }

  private surface(): Surface {
    const map = this.scene?.map ?? '';
    if (/glacier|arctic/.test(map)) return 'snow';
    if (/grove|forest|jungle|island/.test(map)) return 'grass';
    return /city|base|station/.test(map) ? 'stone' : 'gravel';
  }

  setScene(scene?: Space) {
    for (const voice of this.loops) voice.stop();
    const revision = ++this.sceneRevision;
    this.scene = scene;
    if (!scene || this.muted || document.hidden) return;
    const surface = this.surface();
    this.reflections.delayTime.setTargetAtTime(surface === 'stone' ? 0.046 : 0.117, this.ctx.currentTime, 0.02);
    for (const name of core) void loadSample(this.ctx, name);
    for (const i of [0, 1, 2, 3] as const) void loadSample(this.ctx, `${surface}${i}`);
    const storm = /storm|blizzard|snow|sand|wind/.test(scene.weather);
    const wet = /rain|thunder/.test(scene.weather);
    const loop = (name: Loop, gain: number, rate: number, pan: number) => {
      void loadSample(this.ctx, name).then(buffer => {
        if (!buffer || revision !== this.sceneRevision || document.hidden || this.muted) return;
        this.play(name, gain * (scene.quiet ? 0.45 : 1), rate, pan, 0, { loop: true });
      });
    };
    loop(storm ? 'gust' : 'wind', storm ? 0.084 : 0.048, /arctic|glacier|blizzard/.test(scene.map + scene.weather) ? 0.78 : 1, -0.16);
    if (wet) loop('rain', 0.31, 1, 0.18);
  }

  private play(name: Sample, gain: number, rate = 1, pan = 0, delay = 0,
    options: { loop?: boolean; cutoff?: number; reflect?: boolean; sweep?: boolean } = {}): boolean {
    if (document.hidden || this.muted) return true;
    const buffer = buffers.get(name);
    if (!buffer) {
      // Don't play a stale shot when a slow download eventually finishes.
      void loadSample(this.ctx, name);
      return false;
    }
    const { ctx } = this;
    const set = options.loop ? this.loops : this.voices;
    if (!options.loop && set.size >= 24) set.values().next().value?.stop();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = Boolean(options.loop);
    const volume = ctx.createGain();
    const at = ctx.currentTime + delay;
    volume.gain.value = options.loop ? 0 : gain;
    if (options.loop) volume.gain.setTargetAtTime(gain, at, 0.4);
    let tail: AudioNode = source;
    if (options.cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = options.cutoff;
      tail = tail.connect(filter);
    }
    if (ctx.createStereoPanner && (pan || options.sweep)) {
      const spatial = ctx.createStereoPanner();
      spatial.pan.value = clamp(pan);
      if (options.sweep) {
        spatial.pan.setValueAtTime(-0.9, at);
        spatial.pan.linearRampToValueAtTime(0.88, at + 4.4 / rate);
      }
      tail = tail.connect(spatial);
    }
    tail.connect(volume).connect(this.bus);
    if (options.reflect && this.scene) volume.connect(this.reflections);
    const voice = { source, volume, stop: () => {
      if (!set.delete(voice)) return;
      const fade = options.loop ? 0.085 : 0.005;
      volume.gain.setTargetAtTime(0, ctx.currentTime, fade);
      source.stop(ctx.currentTime + fade * 5);
    }};
    source.onended = () => {
      set.delete(voice);
      source.disconnect();
      volume.disconnect();
    };
    set.add(voice);
    source.start(at, options.loop ? Math.random() * buffer.duration : 0);
    return true;
  }

  private repeated(id: string, seconds: number) {
    const now = this.ctx.currentTime;
    if (now - (this.lastPlayed.get(id) ?? -10) < seconds) return true;
    this.lastPlayed.set(id, now);
    return false;
  }

  private vary(id: string, count: number) {
    const last = this.variants.get(id) ?? 0;
    const next = (last + 1 + Math.floor(Math.random() * (count - 1))) % count;
    this.variants.set(id, next);
    return next;
  }

  weapon(profile: string) {
    if (profile === 'railgun') return false;
    if (this.repeated('fire', 0.021)) return true;
    const fire = (name: Sample, rate: number, gain: number) =>
      this.play(name, gain * jitter(0.04), rate * jitter(0.032), 0.07, 0, { reflect: true });
    if (/bow/.test(profile)) return fire('bow', 1, 0.58);
    if (/dragon|m870|shotgun/.test(profile)) return fire('shotgun', 0.92, 0.81);
    if (/awm|sniper|marksman/.test(profile)) return fire('marksman', 0.88, 0.72);
    if (/deagle|pistol/.test(profile)) return fire('pistol', profile === 'pistol' ? 1 : 0.82, 0.68);
    if (/vector|sonic|mp5|smg/.test(profile)) return fire('smg', profile === 'mp5' ? 0.98 : 1.12, 0.51);
    if (/lmg|heavy|scarh|ak_pattern/.test(profile)) return fire('rifle', /lmg/.test(profile) ? 0.81 : 0.9, 0.65);
    const variant = this.vary('carbine', 3);
    return fire(('carbine' + variant) as Sample, profile === 'hk416' ? 1.07 : 1, variant === 0 ? 0.72 : 0.63);
  }

  incoming(dx: number, dz: number, yaw: number, sniper: boolean) {
    if (this.repeated('incoming', 0.075)) return;
    const distance = Math.max(1, Math.hypot(dx, dz));
    const pan = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) / distance;
    this.play(sniper ? 'marksman' : 'rifle', 0.36 / (1 + distance / 14), jitter(0.05), pan,
      Math.min(0.24, distance / 343), { cutoff: Math.max(950, 7800 / (1 + distance / 15)), reflect: true });
  }

  step(fast: boolean) {
    const surface = this.surface();
    const index = this.vary(surface, 4);
    this.left = !this.left;
    this.play((surface + index) as Sample, fast ? 0.28 : 0.19, (fast ? 1.06 : 0.97) * jitter(0.065),
      this.left ? -0.17 : 0.17, 0, { cutoff: /snow|blizzard/.test(this.scene?.weather ?? '') ? 2300 : 8700 });
  }

  cue(id: Cue, combo = 1) {
    const impact = id === 'hit' || id === 'headshot';
    if (this.repeated(impact ? 'plate' : id, id === 'aircraftPass' ? 4 : impact ? 0.043 : 0.028)) return true;
    const rate = jitter(0.046);
    switch (id) {
      case 'pour': return this.play('pour', 0.27, rate);
      case 'stamp': return this.play('stamp', 0.32, rate);
      case 'pin': return this.play('snap', 0.31, rate * 1.12);
      case 'tap': return this.play('tap', 0.155, rate, 0, 0, { cutoff: 3600 });
      case 'click': return this.play('snap', 0.23, rate * 1.24);
      case 'keyTap': return this.play('key', 0.105, rate * 1.1);
      case 'loadBullet': return this.play('latch', 0.31, rate * 1.25);
      case 'reloadWeapon': return this.play('reload', 0.51, rate, 0.18);
      case 'weaponInspectClick': return this.play('bolt', 0.43, rate, 0.16);
      case 'attachmentInstall': return this.play('latch', 0.34, rate * 0.9);
      case 'ammoEmpty': return this.play('empty', 0.41, rate);
      case 'hit':
      case 'headshot': {
        const name = ('plate' + this.vary('plate', 3)) as Sample;
        const head = id === 'headshot' || combo >= 5;
        const ok = this.play(name, head ? 0.57 : 0.43, rate * (head ? 1.25 : 1), 0, 0.044);
        if (ok && head) this.play('snap', 0.42, 1.34, -0.17, 0.102);
        return ok;
      }
      case 'ricochet': return this.play('miss', 0.42, rate * 0.9, Math.random() < 0.5 ? -0.58 : 0.58, 0.038);
      case 'damage': return this.play('armor', 0.57, rate);
      case 'shieldBlock': return this.play('plate1', 0.45, rate * 0.75);
      case 'jump': return this.play('gravel1', 0.21, 1.14);
      case 'fragExplode': return this.play('blast', 0.52, rate, 0, 0, { reflect: true });
      case 'tankCannon': return this.play('blast', 0.54, 0.79, 0, 0, { cutoff: 3800, reflect: true });
      case 'aircraftPass': return this.play('flyby', 0.173, rate, 0, 0, { sweep: true });
      case 'slideWhoosh': return this.play('slide', 0.51, rate * 1.28);
    }
  }
}

export { FieldMixer, type Space, type Cue };
