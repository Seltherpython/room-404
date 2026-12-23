// One set of named actions fed by keyboard + mouse, touch and gamepad.
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run' };
const PRESS = { KeyE: 'interact', Enter: 'interact', Space: 'interact', KeyF: 'torch', Tab: 'phone', KeyQ: 'phone', KeyP: 'pause', Escape: 'back' };

export class Input {
  /** @param {HTMLElement} view canvas  @param {(name: string, data?: any) => void} emit */
  constructor(view, emit) {
    this.view = view; this.emit = emit; this.held = {}; this.lookX = 0; this.lookY = 0; this.stick = { x: 0, y: 0, run: false }; this.pad = { x: 0, y: 0, run: false };
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.playing = false; this.fresh = true; this.sens = 1; this.invert = false; this.padButtons = [];
    this.knob = document.getElementById('stick'); this._keys(); this._mouse(); this._touch();
    addEventListener('blur', () => this.release());
  }

  setDevice(d) { if (this.device !== d) { this.device = d; document.body.dataset.input = d; this.emit('device', d); } }
  release() { this.held = {}; this.stick = { x: 0, y: 0, run: false }; this.move = null; this.look = null; this.knob.classList.remove('on'); }

  _keys() {
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) { if (e.code === 'Escape') this.emit('back'); return; }
      const inUI = !this.playing;
      if (KEYS[e.code]) { this.held[KEYS[e.code]] = true; if (!inUI) e.preventDefault(); this.setDevice('keys'); }
      const a = PRESS[e.code];
      if (!a || e.repeat) return;
      if (inUI && (e.code === 'Enter' || e.code === 'Space')) { this.emit('uiKey', e); return; }
      if (inUI && e.code === 'Tab') return;
      e.preventDefault(); this.setDevice('keys'); this.emit(a, { key: true });
    });
    addEventListener('keyup', (e) => { if (KEYS[e.code]) this.held[KEYS[e.code]] = false; });
  }

  get locked() { return document.pointerLockElement === this.view; }
  lock() {
    if (this.device !== 'keys' || !this.view.requestPointerLock || this.locked || this.asking) return;
    this.asking = true; setTimeout(() => { this.asking = false; }, 400);
    try { const p = this.view.requestPointerLock(); p?.catch?.(() => {});  } catch { /* drag to look still works */ }
  }
  unlock() { this.had = false; if (document.pointerLockElement) document.exitPointerLock(); }

  _mouse() {
    let drag = null;
    this.view.addEventListener('mousedown', (e) => {
      if (!this.playing || this.touching) return;
      this.setDevice('keys');
      if (this.locked) { if (e.button === 0) this.emit('interact'); return; }
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
      this.lock();
    });
    addEventListener('mousemove', (e) => {
      if (!this.playing || this.touching) return;
      if (this.locked) {
        // The first move after a capture is the browser re-basing the cursor, not the player. It can arrive late, so go by order, not by time.
        if (this.fresh) { if (e.movementX || e.movementY) this.fresh = false; return; }
        if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
        this.lookX += e.movementX; this.lookY += e.movementY;
      } else if (drag) { this.lookX += e.movementX * 1.4; this.lookY += e.movementY * 1.4; drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY); }
    });
    addEventListener('mouseup', (e) => { if (drag && !this.locked && this.playing && drag.moved < 6) this.emit('tap', { x: e.clientX, y: e.clientY }); drag = null; });
    document.addEventListener('pointerlockchange', () => {
      if (this.locked) { this.had = true; this.fresh = true; drag = null; if (!this.playing) this.unlock(); return; }
      this.fresh = true; if (!this.had) return; // only a lock the player gave up counts as asking to pause
      this.had = false; this.held = {}; if (this.playing) this.emit('unlocked');
    });
    this.view.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _touch() {
    const R = 52, v = this.view;
    v.addEventListener('touchstart', (e) => {
      e.preventDefault(); this.touching = true; this.setDevice('touch');
      if (!this.playing) return;
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && t.clientY > innerHeight * 0.3 && !this.move) {
          this.move = { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now(), far: 0 };
          this.knob.style.left = t.clientX + 'px'; this.knob.style.top = t.clientY + 'px'; this.knob.classList.add('on');
        } else if (!this.look) this.look = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), far: 0 };
      }
    }, { passive: false });
    v.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.move?.id === t.identifier) {
          let dx = t.clientX - this.move.x, dy = t.clientY - this.move.y; const l = Math.hypot(dx, dy), k = Math.min(1, l / R); this.move.far = Math.max(this.move.far, l);
          if (l > 0) { dx = (dx / l) * k; dy = (dy / l) * k; }
          this.stick = { x: dx, y: -dy, run: l > R * 1.5 };
          this.knob.style.setProperty('--x', dx * R + 'px'); this.knob.style.setProperty('--y', dy * R + 'px'); this.knob.classList.toggle('run', this.stick.run);
        } else if (this.look?.id === t.identifier) {
          const l = this.look, dx = t.clientX - l.x, dy = t.clientY - l.y; l.x = t.clientX; l.y = t.clientY; l.far = Math.max(l.far, Math.hypot(t.clientX - l.sx, t.clientY - l.sy));
          this.lookX += dx * 2.6; this.lookY += dy * 2.4;
        }
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) for (const k of ['move', 'look']) {
        const s = this[k];
        if (s?.id !== t.identifier) continue;
        if (e.type === 'touchend' && this.playing && s.far < 10 && performance.now() - s.t < 320) this.emit('tap', { x: t.clientX, y: t.clientY });
        this[k] = null;
        if (k === 'move') { this.stick = { x: 0, y: 0, run: false }; this.knob.classList.remove('on', 'run'); this.knob.style.setProperty('--x', '0px'); this.knob.style.setProperty('--y', '0px'); }
      }
      if (!e.touches.length) setTimeout(() => { this.touching = false; }, 600);
    };
    v.addEventListener('touchend', end, { passive: false }); v.addEventListener('touchcancel', end, { passive: false });
  }

  poll(dt) {
    const p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.mapping === 'standard') || [...(navigator.getGamepads?.() || [])].find((g) => g?.connected);
    this.cursor = null;
    if (!p) { this.pad = { x: 0, y: 0, run: false }; return; }
    const dead = (x, y) => { const l = Math.hypot(x, y); if (l < 0.2) return [0, 0]; const k = Math.min(1, (l - 0.2) / 0.8) / l; return [x * k, y * k]; };
    const [lx, ly] = dead(p.axes[0] || 0, p.axes[1] || 0), [rx, ry] = dead(p.axes[2] || 0, p.axes[3] || 0);
    if (lx || ly || rx || ry || p.buttons.some((b) => b.pressed)) this.setDevice('pad');
    if (this.playing) { this.pad = { x: lx, y: -ly, run: p.buttons[10]?.pressed || p.buttons[7]?.pressed || p.buttons[6]?.pressed }; this.lookX += rx * Math.abs(rx) * 1500 * dt; this.lookY += ry * Math.abs(ry) * 1000 * dt; }
    else if (this.device === 'pad') this.cursor = { x: lx + rx * 0, y: ly, scroll: ry };
    const map = { 0: 'interact', 1: 'back', 2: 'torch', 3: 'phone', 9: 'pause', 8: 'phone' };
    for (const k in map) { const d = p.buttons[k]?.pressed; if (d && !this.padButtons[k]) { if (!this.playing && k === '0') this.emit('cursorClick'); else this.emit(map[k]); } this.padButtons[k] = d; }
  }

  /** Movement vector in the player's frame, length up to 1. */
  vector() {
    const h = this.held; let x = (h.right ? 1 : 0) - (h.left ? 1 : 0), y = (h.up ? 1 : 0) - (h.down ? 1 : 0);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    x += this.stick.x + this.pad.x; y += this.stick.y + this.pad.y; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    return { x, y, run: !!(h.run || this.stick.run || this.pad.run) };
  }
  takeLook() { const k = 0.0021 * this.sens, r = { x: this.lookX * k, y: this.lookY * k * (this.invert ? -1 : 1) }; this.lookX = this.lookY = 0; return r; }
}
