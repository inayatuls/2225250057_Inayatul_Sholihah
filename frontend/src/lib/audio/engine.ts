/**
 * Mesin audio Kartesia — musik latar & efek suara yang DIBANGKITKAN dengan Web Audio API.
 * Tidak ada berkas audio: komposisinya orisinal (progresi akor lembut + petikan pentatonik),
 * sehingga bebas masalah lisensi dan tidak menambah ukuran aplikasi.
 *
 * Browser hanya mengizinkan suara setelah ada interaksi pengguna; karena itu konteks audio
 * dibuat/di-resume lewat unlock() yang dipanggil dari ketukan/klik pertama.
 */

type Ctx = AudioContext;

// Progresi akor (frekuensi Hz): Cmaj7 → Am7 → Fmaj7 → G6, masing-masing 4 ketukan.
const CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
];
// Skala pentatonik C (dua oktaf di atas) untuk petikan melodi
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const BEAT = 1.0; // detik per ketukan (60 bpm, tenang)
const BEATS_PER_CHORD = 4;

class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private timer: number | null = null;
  private nextBeatTime = 0;
  private beat = 0;
  private seed = 7;
  private playing = false;
  private listeners = new Set<() => void>();

  /** Apakah browser mendukung Web Audio. */
  get supported(): boolean {
    return typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  private ensure(): Ctx | null {
    if (!this.supported) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      master.connect(comp).connect(ctx.destination);

      // Musik: filter hangat + gema pendek agar terasa lapang tapi lembut
      const musicBus = ctx.createGain();
      musicBus.gain.value = 0;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 2200;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.38;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.22;
      const wet = ctx.createGain();
      wet.gain.value = 0.25;
      musicBus.connect(tone);
      tone.connect(master);
      tone.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(master);

      const sfxBus = ctx.createGain();
      sfxBus.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
    }
    return this.ctx;
  }

  /** Panggil dari interaksi pengguna (ketukan/klik) agar suara boleh diputar. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Volume: muted mematikan semuanya; music/sfx 0–1. */
  setLevels({ muted, music, sfx }: { muted: boolean; music: number; sfx: number }): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    const t = ctx.currentTime;
    this.master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.playing ? music * 0.55 : 0, t, 0.4);
    this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
  }

  // ------------------------------------------------------------ musik latar

  startMusic(volume: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.musicBus || this.playing) return;
    this.playing = true;
    this.nextBeatTime = ctx.currentTime + 0.1;
    this.musicBus.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(volume * 0.55, ctx.currentTime, 0.8);
    this.timer = window.setInterval(() => this.schedule(), 200);
    this.schedule();
    this.emit();
  }

  stopMusic(): void {
    if (!this.playing) return;
    this.playing = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    this.emit();
  }

  /** Jeda saat tab disembunyikan, lanjut saat terlihat lagi (hemat baterai & sopan). */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private rand(): number {
    // LCG sederhana: melodi bervariasi tapi tetap tenang
    this.seed = (this.seed * 1103515245 + 12345) % 2147483648;
    return this.seed / 2147483648;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    while (this.nextBeatTime < ctx.currentTime + 0.6) {
      const t = this.nextBeatTime;
      const chord = CHORDS[Math.floor(this.beat / BEATS_PER_CHORD) % CHORDS.length];
      if (this.beat % BEATS_PER_CHORD === 0) this.pad(chord, t, BEAT * BEATS_PER_CHORD);
      if (this.rand() < 0.55) {
        const note = PENTA[Math.floor(this.rand() * PENTA.length)];
        this.pluck(note, t + (this.rand() < 0.3 ? BEAT / 2 : 0));
      }
      this.nextBeatTime += BEAT;
      this.beat += 1;
    }
  }

  private pad(freqs: number[], t: number, dur: number): void {
    const ctx = this.ctx!;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.09, t + 1.2);
    env.gain.setValueAtTime(0.09, t + dur - 0.6);
    env.gain.linearRampToValueAtTime(0, t + dur + 1.2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    env.connect(lp).connect(this.musicBus!);
    for (const f of freqs) {
      for (const detune of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f / 2;
        o.detune.value = detune;
        o.connect(env);
        o.start(t);
        o.stop(t + dur + 1.4);
      }
    }
  }

  private pluck(freq: number, t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 1.7);
  }

  // ------------------------------------------------------------ efek suara

  /** Klik lembut untuk tombol. */
  click(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.sfxBus) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.1);
  }

  /** Dua nada naik yang lembut — untuk mencoba suara di Pengaturan. */
  chime(): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + 0.02;
    [659.25, 987.77].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const s = t + i * 0.12;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.12, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
      o.connect(g).connect(this.sfxBus!);
      o.start(s);
      o.stop(s + 0.55);
    });
  }
}

export const audio = new AudioEngine();
