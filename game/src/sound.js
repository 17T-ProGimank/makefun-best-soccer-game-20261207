// Synthesized sound for EMBER CUP. One clear job: every whistle, thump, cheer
// and click is generated with WebAudio in code — no audio files, no network.
export function createSound() {
  const sound = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type, vol, slideTo) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, filterFreq) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.25, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t0);
    },
    kick(power) {
      this.tone(150, 0.12, 'sine', 0.3 + 0.25 * (power || 0), 55);
      this.noise(0.06, 0.12, 500);
    },
    whistle(long) {
      this.tone(2350, long ? 0.9 : 0.28, 'square', 0.06);
      this.tone(2480, long ? 0.9 : 0.28, 'square', 0.04);
    },
    cheer() {
      // A crowd swell: several seconds of band-passed noise, rising then falling.
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      this.noise(2.4, 0.32, 1100);
      this.noise(1.8, 0.2, 700);
      this.tone(520, 0.5, 'sine', 0.05, 780);
    },
    click() {
      this.tone(880, 0.06, 'triangle', 0.12);
    },
    pass() {
      this.tone(340, 0.09, 'sine', 0.16, 520);
    },
    tackle() {
      this.noise(0.14, 0.18, 300);
    },
  };
  return sound;
}
