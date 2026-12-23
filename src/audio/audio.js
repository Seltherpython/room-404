// Every sound is synthesised here. No audio files. Buses: music, ambience, sfx, voice, ui.
const V = (v) => v * v; // perceptual slider curve
const TRIM = { music: 1, ambience: 1.9, sfx: 1, voice: 1.1, ui: 1.1 }; // measured so rain sits under footsteps and footsteps under scares
const NOTE = { D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, A5: 880 };
// Noor's tune: eight bars in D minor
export const TUNE = [['D5', 1], ['F5', 1], ['E5', 1], ['D5', 2], ['A4', 1], ['Bb4', 1], ['D5', 1], ['C5', 1], ['A4', 3], ['G4', 1], ['Bb4', 1], ['A4', 1], ['F4', 2], ['E4', 1], ['F4', 1], ['G4', 1], ['E4', 1], ['D4', 3]];

export class Audio {
  constructor() { this.on = false; this.vol = { master: 0.8, music: 0.7, ambience: 0.8, sfx: 0.9, voice: 0.9, ui: 0.7 }; this.caption = () => {}; this.fear = 0; }

  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()); this.master = c.createGain();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.master.connect(comp); comp.connect(c.destination);
    this.bus = {}; for (const k of ['music', 'ambience', 'sfx', 'voice', 'ui']) { this.bus[k] = c.createGain(); this.bus[k].connect(this.master); }
    // Small-room reverb from a decaying noise burst
    const len = c.sampleRate * 1.7, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.4; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.32; this.verb.connect(vg); vg.connect(this.master);
    const n = (this.noiseBuf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)).getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.on = true; this.setVol({}); this._beds();
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend?.(); else if (!this.paused) c.resume?.(); });
  }
  setVol(v) { Object.assign(this.vol, v); if (!this.on) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(V(this.vol.master), t, 0.05); for (const k in this.bus) this.bus[k].gain.setTargetAtTime(TRIM[k] * V(this.vol[k]), t, 0.05); }
  pause(p) { this.paused = p; if (!this.on) return; this.bus.ambience.gain.setTargetAtTime(TRIM.ambience * V(this.vol.ambience) * (p ? 0.3 : 1), this.ctx.currentTime, 0.2); }

  // ── building blocks ──
  _env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _out(node, bus, wet = 0, pan = 0) { let n = node; if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; } n.connect(this.bus[bus]); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(this.verb); } }
  tone(f, { t = 0, a = 0.005, d = 0.2, v = 0.2, type = 'sine', to, bus = 'sfx', wet = 0.2, pan = 0 } = {}) { if (!this.on) return; const c = this.ctx, s = c.currentTime + t, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + a + d); this._env(g, s, a, d, v); o.connect(g); this._out(g, bus, wet, pan); o.start(s); o.stop(s + a + d + 0.05); }
  noise({ t = 0, a = 0.003, d = 0.15, v = 0.3, f = 1000, q = 1, type = 'bandpass', to, bus = 'sfx', wet = 0.2, pan = 0 } = {}) { if (!this.on) return; const c = this.ctx, s = c.currentTime + t, b = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); b.buffer = this.noiseBuf; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); if (to) l.frequency.exponentialRampToValueAtTime(to, s + a + d); this._env(g, s, a, d, v); b.connect(l); l.connect(g); this._out(g, bus, wet, pan); b.start(s, Math.random() * 2, a + d + 0.1); }

  _beds() {
    const c = this.ctx, loop = (type, f, q, v, bus) => { const b = c.createBufferSource(); b.buffer = this.noiseBuf; b.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = v; b.connect(l); l.connect(g); g.connect(this.bus[bus]); b.start(0, Math.random() * 2); return { l, g }; };
    this.rain = loop('lowpass', 900, 0.3, 0.1, 'ambience'); this.rainHi = loop('bandpass', 4200, 0.5, 0.018, 'ambience'); this.wind = loop('bandpass', 260, 3, 0.05, 'ambience');
    const hum = c.createOscillator(), hg = c.createGain(); hum.type = 'sawtooth'; hum.frequency.value = 100; const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 300; hg.gain.value = 0; hum.connect(hl); hl.connect(hg); hg.connect(this.bus.ambience); hum.start(); this.hum = hg;
    // Dread drone: detuned lows that open up with fear
    const dg = c.createGain(), dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 180; dg.gain.value = 0.05; for (const [f, d] of [[55, 0], [55, 9], [82.4, -6], [58.3, 4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; const g = c.createGain(); g.gain.value = f === 58.3 ? 0 : 0.25; if (f === 58.3) this.dis = g; o.connect(g); g.connect(dl); o.start(); } dl.connect(dg); dg.connect(this.bus.music); this.drone = { l: dl, g: dg };
    const w = c.createGain(); w.gain.value = 0; const wf = loop('bandpass', 1500, 6, 0.3, 'voice'); wf.g.disconnect(); wf.g.connect(w); this._out(w, 'voice', 0.6); this.breath = { g: w, l: wf.l };
  }

  /** Called every frame with the state of the world. */
  update(dt, { fear = 0, near = 0, power = 0, room = 'hall', outside = false, running = false }) {
    if (!this.on) return;
    const t = this.ctx.currentTime, set = (p, v, k = 0.4) => p.setTargetAtTime(v, t, k);
    this.fear += (fear - this.fear) * Math.min(1, dt * 1.5); const f = this.fear, win = { living: 1, bedroom: 1, hall: 0.6, kitchen: 0.8, bath: 0.5, utility: 0.25, darkroom: 0.2 }[room] ?? 1;
    set(this.rain.g.gain, outside ? 0.34 : 0.05 + 0.06 * win); set(this.rain.l.frequency, outside ? 5200 : 620 + 500 * win); set(this.rainHi.g.gain, outside ? 0.1 : 0.008 * win); set(this.wind.g.gain, 0.02 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.21))); set(this.wind.l.frequency, 220 + 90 * Math.sin(t * 0.13));
    set(this.hum.gain, power * 0.012 * (room === 'kitchen' || room === 'bath' ? 2 : 0.6));
    set(this.drone.g.gain, 0.035 + f * 0.13); set(this.drone.l.frequency, 130 + f * 900); set(this.dis.gain, f * 0.35);
    const br = near * (0.5 + 0.5 * Math.sin(t * 1.9)); set(this.breath.g.gain, br * 0.5, 0.1); set(this.breath.l.frequency, 900 + 700 * (0.5 + 0.5 * Math.sin(t * 1.9)), 0.2);
    this._hb = (this._hb || 0) - dt; const beat = f > 0.28 || running;
    if (beat && this._hb <= 0) { this._hb = 1.05 - f * 0.5; const v = 0.12 + f * 0.4; this.tone(62, { d: 0.14, v, to: 40, wet: 0 }); this.tone(56, { t: 0.17, d: 0.16, v: v * 0.7, to: 36, wet: 0 }); }
  }

  // ── effects ──
  foot(room, run) { const v = run ? 0.24 : 0.13, tile = room === 'bath' || room === 'kitchen', out = room === 'balcony' || room === 'utility'; if (tile) { this.noise({ d: 0.05, v: v * 0.8, f: 2100, q: 1.2, wet: room === 'bath' ? 0.9 : 0.35 }); this.tone(150, { d: 0.05, v: v * 0.6, to: 90 }); } else if (out) this.noise({ d: 0.08, v: v * 0.9, f: 700, q: 0.8 }); else { this.tone(96 + Math.random() * 14, { d: 0.08, v: v * 1.1, to: 58, wet: 0.3 }); this.noise({ d: 0.05, v: v * 0.5, f: 520, q: 0.7 }); if (Math.random() < 0.09) this.creak(0.05); } }
  creak(v = 0.13, pan = 0) { if (!this.on) return; const b = 170 + Math.random() * 160; for (let k = 0; k < 7; k++) this.tone(b + k * 16 + Math.random() * 30, { t: k * 0.055 + Math.random() * 0.02, d: 0.06, v: v * (0.5 + Math.random() * 0.5), type: 'sawtooth', wet: 0.6, pan }); }
  door(open, heavy) { this.creak(0.15); this.noise({ d: 0.09, v: 0.6, f: heavy ? 320 : 600, t: open ? 0 : 0.35 }); if (!open) this.tone(heavy ? 60 : 90, { t: 0.36, d: 0.18, v: 0.42, to: 42, wet: 0.5 }); }
  rattle() { for (let k = 0; k < 4; k++) this.noise({ t: k * 0.07, d: 0.05, v: 0.25, f: 1400 + Math.random() * 900, q: 3 }); this.tone(110, { d: 0.12, v: 0.25, to: 70 }); }
  click(bus = 'ui') { this.noise({ d: 0.025, v: 0.22, f: 2600, q: 2, bus, wet: 0 }); }
  paper() { for (let k = 0; k < 3; k++) this.noise({ t: k * 0.05, d: 0.08, v: 0.13, f: 3000 + Math.random() * 2000, q: 0.7 }); }
  pickup() { this.noise({ d: 0.05, v: 0.2, f: 1500 }); this.tone(520, { t: 0.03, d: 0.16, v: 0.08, bus: 'ui' }); this.tone(780, { t: 0.1, d: 0.22, v: 0.07, bus: 'ui' }); }
  evidence() { [392, 466, 587].forEach((f, k) => this.tone(f, { t: k * 0.09, d: 0.7, v: 0.07, type: 'triangle', bus: 'ui', wet: 0.8 })); }
  metal(v = 0.3) { [410, 733, 1190, 1630].forEach((f) => this.tone(f * (0.97 + Math.random() * 0.06), { d: 0.35, v: v * 0.25, type: 'triangle', wet: 0.6 })); this.noise({ d: 0.05, v, f: 2400 }); }
  wood() { this.noise({ d: 0.2, v: 0.5, f: 700, to: 200, q: 0.8, wet: 0.4 }); this.creak(0.16); this.tone(80, { d: 0.2, v: 0.4, to: 40 }); }
  drag() { for (let k = 0; k < 14; k++) this.noise({ t: k * 0.12, d: 0.14, v: 0.24, f: 190 + Math.random() * 130, q: 1.4, wet: 0.4 }); this.caption('Wood scraping on wood'); }
  breaker(on) { this.noise({ d: 0.06, v: 0.55, f: 900 }); this.tone(70, { d: 0.2, v: 0.5, to: 45 }); if (on) this.tone(100, { t: 0.08, d: 0.9, v: 0.08, type: 'sawtooth' }); }
  buzz() { for (const t of [0, 0.32]) { this.tone(165, { t, d: 0.2, a: 0.02, v: 0.12, type: 'square', bus: 'ui', wet: 0 }); } this.caption('Your phone buzzes'); }
  key() { this.noise({ d: 0.02, v: 0.12, f: 1800 + Math.random() * 1400, q: 2, bus: 'ui', wet: 0 }); }
  crtOn() { this.noise({ d: 0.1, v: 0.3, f: 900 }); this.tone(90, { d: 0.5, v: 0.3, to: 50 }); this.tone(9000, { t: 0.05, a: 0.2, d: 1.2, v: 0.012, wet: 0 }); }
  chime() { [523, 659, 784, 1046].forEach((f, k) => this.tone(f, { t: k * 0.13, d: 0.9, v: 0.06, type: 'triangle', bus: 'ui', wet: 0.6 })); }
  error() { this.tone(196, { d: 0.22, v: 0.12, type: 'square', bus: 'ui', wet: 0 }); }
  fire() { this.noise({ d: 0.4, v: 0.3, f: 1800, to: 500, q: 0.6 }); }
  water() { for (let k = 0; k < 6; k++) this.tone(500 + Math.random() * 700, { t: k * 0.3 + Math.random() * 0.2, d: 0.07, v: 0.06, to: 1300, wet: 0.5 }); }
  thunder(delay = 0.6) { this.noise({ t: delay, a: 0.05, d: 3.4, v: 1.1, f: 130, to: 45, type: 'lowpass', bus: 'ambience', wet: 0.7 }); this.noise({ t: delay + 0.35, a: 0.2, d: 2.6, v: 0.8, f: 80, type: 'lowpass', bus: 'ambience' }); }
  whisper(pan = 0) { if (!this.on) return; for (let k = 0; k < 6; k++) { this.noise({ t: k * 0.17 + Math.random() * 0.05, a: 0.03, d: 0.13, v: 0.38, f: [900, 1700, 2600, 1300, 2100, 700][k], q: 5, bus: 'voice', wet: 1.1, pan }); } this.caption('A whisper, too quiet to understand'); }
  knock(pan = 0) { for (const t of [0, 0.32, 0.64]) { this.tone(130, { t, d: 0.1, v: 0.5, to: 70, wet: 0.7, pan }); this.noise({ t, d: 0.05, v: 0.3, f: 500, wet: 0.6, pan }); } this.caption('Three knocks'); }
  sting(v = 1) { [233, 247, 349, 370].forEach((f) => this.tone(f, { a: 0.02, d: 1.7, v: 0.09 * v, type: 'sawtooth', to: f * 0.94, wet: 0.9 })); this.noise({ d: 0.9, v: 0.3 * v, f: 2600, to: 400, q: 0.8, wet: 0.8 }); this.tone(48, { d: 1.3, v: 0.5 * v, to: 30 }); }
  scream() { this.sting(1.5); this.noise({ a: 0.02, d: 1.1, v: 0.65, f: 1500, to: 3400, q: 3, bus: 'voice', wet: 0.9 }); }
  banish() { this.noise({ a: 0.2, d: 1.1, v: 0.35, f: 3000, to: 300, q: 2, bus: 'voice', wet: 1 }); this.tone(660, { a: 0.1, d: 1.3, v: 0.05, to: 220, wet: 1 }); }
  shutter() { this.noise({ d: 0.03, v: 0.4, f: 3400 }); this.noise({ t: 0.09, d: 0.04, v: 0.35, f: 1900 }); }
  lift() { this.tone(46, { a: 0.4, d: 3.2, v: 0.3, type: 'sawtooth', to: 52, wet: 0.4 }); this.metal(0.12); }
  beep(f = 880, t = 0) { this.tone(f, { t, d: 0.25, v: 0.1, type: 'square', bus: 'sfx', wet: 0.1 }); }
  /** A muffled human voice behind a phone line: formant noise, no words. The words are captioned. */
  phoneVoice(sec = 6) { let t = 0.5; while (t < sec) { const d = 0.08 + Math.random() * 0.16, f = 190 + Math.random() * 70; this.tone(f, { t, a: 0.02, d, v: 0.15, type: 'sawtooth', to: f * (0.85 + Math.random() * 0.25), bus: 'voice', wet: 0.05 }); this.noise({ t, a: 0.02, d, v: 0.1, f: 900 + Math.random() * 1400, q: 4, bus: 'voice', wet: 0 }); t += d + 0.03 + (Math.random() < 0.18 ? 0.35 : 0); } }

  tune({ bus = 'sfx', v = 0.07, slow = 1, bars = TUNE.length, broken = false } = {}) { if (!this.on) return 0; let t = 0.05; for (let k = 0; k < bars; k++) { const [n, l] = TUNE[k], f = NOTE[n] * 2 * (broken ? 0.985 + Math.random() * 0.03 : 1); this.tone(f, { t, d: 1.3, v, bus, wet: 0.9 }); this.tone(f * 2.76, { t, d: 0.3, v: v * 0.24, bus, wet: 0.6 }); this.tone(NOTE[n] / 2, { t, a: 0.05, d: l * 0.5, v: v * 0.5, type: 'triangle', bus, wet: 0.5 }); t += l * 0.34 * slow * (broken ? 0.9 + Math.random() * 0.35 : 1); } return t; }
}
