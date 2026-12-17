// Fully synthesised soundscape — no audio files. Rain, low drone, PC hum,
// thunder, footsteps, door hardware and little 90s UI blips are all generated
// with the Web Audio API after the first user gesture.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.volume = 0.8;
    this.osOpen = false;
    this.pcLevel = 0;
    this.lastStep = 0;
    this._thunderIndex = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this._masterGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.buses = {};
    for (const [name, gain] of [['ambience', 0.9], ['sfx', 0.9], ['ui', 0.65], ['music', 0.8], ['pc', 0.9]]) {
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(this.master);
      this.buses[name] = g;
    }

    // 2 seconds of white noise reused by rain, thunder, footsteps and paper.
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this._startRain();
    this._startDrone();
    this._startPcHum();
    this.ready = true;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  _masterGain() {
    return this.muted ? 0 : Math.pow(this.volume, 2) * 0.9;
  }

  _now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  _ramp(param, value, time = 0.25, start = null) {
    if (!this.ctx) return;
    const t = start ?? this._now();
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value, t, time);
  }

  setMasterVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this._ramp(this.master.gain, this._masterGain(), 0.08);
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master) this._ramp(this.master.gain, this._masterGain(), 0.05);
    if (this.muted && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Duck ambience slightly while the CRT overlay is open. */
  setOverlay(open) {
    this.osOpen = !!open;
    if (!this.ready) return;
    this._ramp(this.buses.ambience.gain, open ? 0.5 : 0.9, 0.3);
    this._ramp(this.buses.music.gain, open ? 0.55 : 0.8, 0.3);
  }

  /** 0..1 proximity to the CRT — drives the PC fan/hum. */
  setPcProximity(level) {
    this.pcLevel = Math.max(0, Math.min(1, level));
    if (this.buses?.pc) this._ramp(this.buses.pc.gain, (this.osOpen ? 0.05 : 0.04) + this.pcLevel * 0.085, 0.15);
  }

  _startRain() {
    const ctx = this.ctx;
    const mk = (type, freq, q, gainVal) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.frequency.value = freq;
      flt.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(flt).connect(g).connect(this.buses.ambience);
      src.start();
      return g;
    };
    const hiss = mk('bandpass', 2300, 0.32, 0.075);
    const wash = mk('lowpass', 520, 0.4, 0.11);
    mk('highpass', 5200, 0.4, 0.018);
    // slow gusts
    for (const [param, depth, rate] of [[hiss.gain, 0.022, 0.09], [wash.gain, 0.035, 0.055]]) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const lg = ctx.createGain();
      lg.gain.value = depth;
      lfo.connect(lg).connect(param);
      lfo.start();
    }
  }

  _startDrone() {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.055;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 210;
    lp.Q.value = 1.2;
    out.connect(lp).connect(this.buses.music);
    for (const [freq, type, gain] of [[49, 'sine', 0.55], [73.4, 'triangle', 0.16], [98.3, 'sine', 0.14], [146.8, 'sine', 0.035]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(out);
      o.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = ctx.createGain();
    lg.gain.value = 0.02;
    lfo.connect(lg).connect(out.gain);
    lfo.start();
  }

  _startPcHum() {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.buses.pc);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const pre = ctx.createGain();
    pre.gain.value = 0.7;
    pre.connect(lp).connect(out);
    for (const [freq, type, gain] of [[60, 'sawtooth', 0.32], [120, 'sine', 0.22], [180, 'sine', 0.05]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(pre);
      o.start();
    }
    // tiny fan whirr
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 2.2;
    const ng = ctx.createGain();
    ng.gain.value = 0.09;
    src.connect(bp).connect(ng).connect(pre);
    src.start();
  }

  _tone({ freq = 440, endFreq = null, dur = 0.08, type = 'square', gain = 0.04, bus = 'ui', attack = 0.004, delay = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.buses[bus]);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  _noise({ dur = 0.2, type = 'bandpass', freq = 800, endFreq = null, q = 1, gain = 0.1, bus = 'sfx', attack = 0.004, delay = 0, curve = 2.2 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(freq, t0);
    if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(this.buses[bus]);
    src.start(t0, Math.random() * 1.4);
    src.stop(t0 + dur + 0.05);
    void curve;
  }

  // ── UI sounds ───────────────────────────────────────────────────────────────
  uiClick() { this._tone({ freq: 880, endFreq: 620, dur: 0.035, type: 'square', gain: 0.022 }); }
  uiOpen() { this._tone({ freq: 520, endFreq: 900, dur: 0.08, type: 'triangle', gain: 0.05 }); }
  uiClose() { this._tone({ freq: 700, endFreq: 340, dur: 0.08, type: 'triangle', gain: 0.045 }); }
  uiKey() { this._noise({ dur: 0.025, type: 'highpass', freq: 2600, gain: 0.035, bus: 'ui' }); this._tone({ freq: 1200 + Math.random() * 180, dur: 0.018, type: 'square', gain: 0.012, bus: 'ui' }); }
  uiError() { this._tone({ freq: 220, endFreq: 130, dur: 0.16, type: 'square', gain: 0.05, delay: 0 }); this._tone({ freq: 160, endFreq: 90, dur: 0.22, type: 'sawtooth', gain: 0.04, delay: 0.14 }); }
  uiSuccess() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone({ freq: f, dur: 0.22, type: 'triangle', gain: 0.055, delay: i * 0.085 })); this._noise({ dur: 0.5, type: 'highpass', freq: 4000, gain: 0.025, bus: 'ui', delay: 0.25 }); }
  uiShutdown() { [784, 659, 523, 392].forEach((f, i) => this._tone({ freq: f, dur: 0.2, type: 'triangle', gain: 0.05, delay: i * 0.11 })); }

  // ── In-room interaction sounds ─────────────────────────────────────────────
  footstep(intensity = 1) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStep < 0.19) return;
    this.lastStep = now;
    const v = 0.7 + Math.random() * 0.3;
    this._noise({ dur: 0.1, type: 'bandpass', freq: 380 + Math.random() * 140, endFreq: 170, q: 1.1, gain: 0.075 * intensity * v, bus: 'sfx' });
    this._tone({ freq: 92 + Math.random() * 16, endFreq: 54, dur: 0.09, type: 'sine', gain: 0.065 * intensity * v, bus: 'sfx' });
    if (Math.random() < 0.3) this._noise({ dur: 0.22, type: 'bandpass', freq: 1600, q: 3, gain: 0.022 * intensity, bus: 'sfx', delay: 0.03 });
  }
  drawer() {
    this._noise({ dur: 0.42, type: 'bandpass', freq: 240, endFreq: 520, q: 2.2, gain: 0.11, bus: 'sfx' });
    this._tone({ freq: 70, endFreq: 46, dur: 0.2, type: 'sine', gain: 0.07, bus: 'sfx', delay: 0.3 });
    this._noise({ dur: 0.16, type: 'bandpass', freq: 900, q: 0.8, gain: 0.06, bus: 'sfx', delay: 0.3 });
  }
  paper() { this._noise({ dur: 0.28, type: 'highpass', freq: 2400, gain: 0.06, bus: 'sfx' }); this._noise({ dur: 0.2, type: 'bandpass', freq: 3800, q: 0.7, gain: 0.045, bus: 'sfx', delay: 0.14 }); }
  lampClick() { this._noise({ dur: 0.035, type: 'highpass', freq: 2000, gain: 0.09, bus: 'sfx' }); this._tone({ freq: 170, endFreq: 80, dur: 0.05, type: 'square', gain: 0.035, bus: 'sfx' }); }
  flashlightClick() { this._noise({ dur: 0.03, type: 'highpass', freq: 3200, gain: 0.08, bus: 'sfx' }); this._tone({ freq: 1300, endFreq: 700, dur: 0.03, type: 'square', gain: 0.022, bus: 'sfx' }); }
  pickup() { this._tone({ freq: 660, endFreq: 990, dur: 0.09, type: 'triangle', gain: 0.05, bus: 'sfx' }); }
  noteAdded() { [659.25, 987.77].forEach((f, i) => this._tone({ freq: f, dur: 0.18, type: 'triangle', gain: 0.045, bus: 'sfx', delay: i * 0.09 })); }
  knock() { this._tone({ freq: 110, endFreq: 48, dur: 0.16, type: 'sine', gain: 0.14, bus: 'sfx' }); this._noise({ dur: 0.07, type: 'bandpass', freq: 260, q: 1.5, gain: 0.13, bus: 'sfx' }); }
  lockedRattle() {
    for (let i = 0; i < 3; i++) this._noise({ dur: 0.07, type: 'bandpass', freq: 1500 + i * 350, q: 5, gain: 0.075, bus: 'sfx', delay: i * 0.08 });
    this._tone({ freq: 130, endFreq: 70, dur: 0.1, type: 'square', gain: 0.05, bus: 'sfx', delay: 0.04 });
  }
  flashlightBattery() { this._noise({ dur: 0.04, type: 'highpass', freq: 2400, gain: 0.05, bus: 'sfx' }); }
  unlockLatch() {
    // heavy solenoid clunk + spring release
    this._tone({ freq: 86, endFreq: 38, dur: 0.3, type: 'sine', gain: 0.24, bus: 'sfx' });
    this._noise({ dur: 0.12, type: 'bandpass', freq: 420, q: 1.3, gain: 0.22, bus: 'sfx' });
    this._noise({ dur: 0.08, type: 'bandpass', freq: 2300, q: 3, gain: 0.12, bus: 'sfx', delay: 0.11 });
    this._tone({ freq: 1480, endFreq: 980, dur: 0.22, type: 'triangle', gain: 0.03, bus: 'sfx', delay: 0.14 });
    this._tone({ freq: 190, endFreq: 80, dur: 0.2, type: 'square', gain: 0.035, bus: 'sfx', delay: 0.26 });
  }
  doorOpen() {
    this._noise({ dur: 1.0, type: 'bandpass', freq: 310, endFreq: 170, q: 2.2, gain: 0.085, bus: 'sfx' });
    this._noise({ dur: 1.4, type: 'lowpass', freq: 280, gain: 0.11, bus: 'sfx', delay: 0.15 });
  }
  tapeStart() {
    this._noise({ dur: 0.05, type: 'bandpass', freq: 2200, q: 2, gain: 0.12, bus: 'sfx' });
    this._tone({ freq: 980, dur: 0.11, type: 'sine', gain: 0.04, bus: 'sfx', delay: 0.06 });
    this._noise({ dur: 0.3, type: 'bandpass', freq: 3000, q: 0.6, gain: 0.04, bus: 'sfx', delay: 0.08 });
  }
  tapeStop() {
    this._noise({ dur: 0.04, type: 'bandpass', freq: 1400, q: 2, gain: 0.11, bus: 'sfx' });
    this._tone({ freq: 620, endFreq: 280, dur: 0.14, type: 'sine', gain: 0.035, bus: 'sfx' });
  }
  tapeStatic(dur = 2) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.048, t0 + 0.08);
    g.gain.setValueAtTime(0.03, t0 + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(this.buses.sfx);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Optional low, uncanny narration for the answering machine (captions carry the clue). */
  speak(text, { pitch = 0.3, rate = 0.86, volume = 0.85 } = {}) {
    if (!this.ready || this.muted || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = pitch; u.rate = rate; u.volume = volume;
      const voices = synth.getVoices();
      const v = voices.find((x) => /^en/i.test(x.lang) && /daniel|george|david|alex|male|england/i.test(x.name)) || voices.find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v;
      synth.speak(u);
    } catch { /* speech synthesis is a nice-to-have */ }
  }
  stopSpeaking() {
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
  }

  thunder(strength = 1) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.25 + Math.random() * 0.35;
    this._thunderIndex++;
    const dur = 2.6 + Math.random() * 1.4;
    // low rolling rumble
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t0);
    lp.frequency.exponentialRampToValueAtTime(55, t0 + dur);
    lp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.34 * strength, t0 + 0.06);
    g.gain.exponentialRampToValueAtTime(0.12 * strength, t0 + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(lp).connect(g).connect(this.buses.ambience);
    src.start(t0);
    src.stop(t0 + dur + 0.1);
    // crack + sub thump
    this._noise({ dur: 0.3, type: 'bandpass', freq: 1100, endFreq: 320, q: 0.6, gain: 0.17 * strength, bus: 'ambience', delay: 0.25 + Math.random() * 0.2 });
    this._tone({ freq: 52, endFreq: 28, dur: 1.5, type: 'sine', gain: 0.16 * strength, bus: 'ambience', delay: 0.27 });
    // second distant roll
    this._noise({ dur: 1.8, type: 'lowpass', freq: 180, endFreq: 70, q: 0.6, gain: 0.12 * strength, bus: 'ambience', delay: 0.85 + Math.random() * 0.35, attack: 0.35 });
  }
}
