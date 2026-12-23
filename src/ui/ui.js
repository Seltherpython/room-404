// Screen stack and HUD. Knows nothing about 3D.
import { h, $, para } from './dom.js';
import { EVIDENCE } from '../game/story.js';

export class UI {
  constructor(hooks) { this.hooks = hooks; this.stack = []; this.capT = 0; this.root = $('screens'); this.captions = true; this.queue = []; this.dots = [...Array(7)].map(() => $('dots').appendChild(h('i'))); }

  get busy() { return this.stack.length > 0; }
  /** @param node a .screen element. opts: close (called when it goes), sticky (Back does not close it) */
  open(node, opts = {}) {
    const was = this.busy; this.stack.push({ node, ...opts, focus: document.activeElement }); this.root.append(node);
    for (const s of this.stack.slice(0, -1)) s.node.inert = true;
    if (!was) this.hooks.busy(true);
    const f = node.querySelector('[data-focus]') || node.querySelector('button:not(:disabled), a, input'); f?.focus({ preventScroll: true });
    return node;
  }
  close(node) {
    const i = node ? this.stack.findIndex((s) => s.node === node) : this.stack.length - 1; if (i < 0) return;
    const [s] = this.stack.splice(i, 1); s.node.remove(); const top = this.stack[this.stack.length - 1]; if (top) { top.node.inert = false; s.focus?.focus?.({ preventScroll: true }); }
    s.close?.(); if (!this.busy) this.hooks.busy(false);
  }
  closeAll() { while (this.busy) { const s = this.stack.pop(); s.node.remove(); s.close?.(); } this.hooks.busy(false); }
  back() { const s = this.stack[this.stack.length - 1]; if (!s) return false; if (s.back) s.back(); else if (!s.sticky) this.close(); return true; }

  // ── HUD ──
  objective(t) { const o = $('objective'); if (o.textContent !== t) o.textContent = t; }
  battery(v, torch) { const b = $('phoneBtn'), n = Math.round(v); if (this._b === n && this._t === torch) return; this._b = n; this._t = torch; $('batText').textContent = n + '%'; b.classList.toggle('low', n <= 15); b.querySelector('i').style.width = n + '%'; $('btnTorch').classList.toggle('off', !torch); }
  prompt(t, hot, device) {
    const key = t + device; if (this._p === key && this._h === hot) return; this._p = key; this._h = hot; const p = $('prompt'); p.textContent = '';
    if (t) { if (device === 'keys') p.append(h('kbd', null, 'E')); if (device === 'pad') p.append(h('kbd', null, 'A')); p.append(t); } p.classList.toggle('on', !!t); $('cross').classList.toggle('hot', hot); $('btnUse').classList.toggle('hot', hot);
  }
  markers(list) { this.dots.forEach((d, k) => { const m = list[k]; d.className = m ? (m.sel ? 'on sel' : 'on') : ''; if (m) d.style.transform = `translate(${m.x}px, ${m.y}px)`; }); }
  ring(v) { $('ring').classList.toggle('on', v > 0); $('ringArc').style.strokeDasharray = `${v * 100} 100`; }
  caption(text, sec, sound) { if (sound && (!this.captions || this.busy)) return; if (sound && this.capT > 0 && !this._sound) return; const c = $('caption'); c.textContent = sound ? `[${text}]` : text; c.className = 'on' + (sound ? ' sound' : ''); this._sound = sound; this.capT = sec || Math.max(2.6, 1.2 + text.length * 0.055); }
  tick(dt) { if (this.capT > 0 && (this.capT -= dt) <= 0) $('caption').classList.remove('on'); }
  toast(title, text, kind = '') { const t = h('div', { class: 'toast ' + kind }, h('b', null, title), text); $('toasts').append(t); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5800); }
  clearToasts() { $('toasts').replaceChildren(); }
  badge(n) { const b = $('phoneBadge'); b.hidden = !n; b.textContent = n; }
  fade(on, sec = 0.5) { const b = $('black'); b.style.transitionDuration = sec + 's'; b.style.opacity = on ? 1 : 0; return new Promise((r) => setTimeout(r, sec * 1000)); }

  // ── common screens ──
  dialog(title, body, buttons, opts = {}) { const s = h('div', { class: 'screen dimmed ' + (opts.class || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'card' }, h('h2', null, title), body, buttons && h('div', { class: 'menu' }, buttons))); return this.open(s, opts); }
  btn(text, fn, cls = '', focus) { return h('button', { class: 'btn ' + cls, 'data-focus': focus, onclick: fn }, text); }

  document(id, { onclose, isNew } = {}) {
    const e = EVIDENCE[id], d = e.doc; let node;
    node = h('div', { class: 'screen dimmed', role: 'dialog', 'aria-modal': 'true', 'aria-label': d.title, onclick: (ev) => { if (ev.target === node) this.close(node); } },
      h('div', { class: 'doc ' + d.kind }, d.img && h('img', { src: `./photos/${d.img}.webp`, alt: '' }), h('h2', null, d.title), d.body.map(para), isNew && h('p', { class: 'ev' }, e.core ? 'Added to the case on your phone.' : 'Noted on your phone.'), h('button', { class: 'btn', 'data-focus': true, onclick: () => this.close(node) }, 'Put it down')));
    return this.open(node, { close: onclose });
  }
}
