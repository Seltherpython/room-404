// Hands-on tasks. Each opens a small panel over the live 3D view and calls done() on success.
import { h } from './dom.js';
import { PADLOCK, BREAKERS, LIFT_LOAD } from '../game/story.js';
import { breakerLoad, breakerOk } from '../game/rules.js';

const panel = (g, title, body, opts) => { const n = h('div', { class: 'screen task', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'card' }, h('h2', null, title), body)); return g.ui.open(n, opts); };
const leave = (g, node) => g.ui.btn('Step away', () => g.ui.close(node()));

export function padlock(g, done) {
  const v = [0, 0, 0, 0]; let node; const hint = h('p', { class: 'hint', role: 'status' }, 'Four digits. A day and a month.');
  const outs = v.map(() => h('output', null, '0'));
  const turn = (k, d) => { v[k] = (v[k] + d + 10) % 10; outs[k].textContent = v[k]; g.audio.click('sfx'); if (v.join('') === PADLOCK) { g.audio.metal(0.4); setTimeout(() => { g.ui.close(node); done(); }, 350); } };
  node = panel(g, 'Padlock', [h('div', { class: 'dials' }, v.map((_, k) => h('div', { class: 'dial' }, h('button', { 'aria-label': `Digit ${k + 1} up`, onclick: () => turn(k, 1) }, '▲'), outs[k], h('button', { 'aria-label': `Digit ${k + 1} down`, onclick: () => turn(k, -1) }, '▼')))), hint, h('div', { class: 'menu' }, leave(g, () => node))]);
  if (g.state.ev.includes('machine')) hint.textContent = 'A birthday her sister never missed. Day, then month.';
}

export function lock(g, done) {
  const N = 4, easy = g.settings.story, pins = [], target = [0.56, 0.34, 0.68, 0.46], size = easy ? 0.3 : 0.2; let cur = 0, t = 0, raf, node, last = performance.now(), over = false;
  const hint = h('p', { class: 'hint', role: 'status' }, 'Press when the moving pin is inside the marked band.');
  const box = h('div', { class: 'pins' }, target.map((q) => { const i = h('i'), p = h('div', { class: 'pin' }, h('u', { style: { bottom: (q - size / 2) * 100 + '%', height: size * 100 + '%' } }), i); pins.push({ p, i, h: 0 }); return p; }));
  const go = () => {
    if (over) return; const c = pins[cur], q = target[cur], mid = c.h;
    if (Math.abs(mid - q) <= size / 2) { c.p.className = 'pin set'; g.audio.metal(0.18); cur++; t = 0; hint.textContent = cur < N ? `Pin ${cur} holds.` : 'Every pin holds.'; if (cur === N) { over = true; g.audio.metal(0.5); setTimeout(() => { g.ui.close(node); done(); }, 600); } }
    else { g.audio.rattle(); if (cur > 0) { cur--; pins[cur].p.className = 'pin'; hint.textContent = 'It slips. One pin drops back.'; } else hint.textContent = 'Too soon or too late. Try again.'; g.noise?.(0.3); }
  };
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (cur < N && !over) { t += dt * (easy ? 1 : 1.35 + cur * 0.22); const c = pins[cur]; c.h = 0.5 - 0.42 * Math.cos(t * 1.9); pins.forEach((x, k) => x.p.classList.toggle('cur', k === cur)); } pins.forEach((x, k) => { const y = k < cur ? target[k] : k === cur ? x.h : 0.08; x.i.style.bottom = `calc(${y * 100}% - 20px)`; }); raf = requestAnimationFrame(loop); };
  node = panel(g, 'Rebuild the lock', [h('p', { class: 'muted' }, 'New spring in, old key turning. Set the four pins from left to right.'), box, h('button', { class: 'btn main', 'data-focus': true, style: { width: '100%', minHeight: '64px' }, onclick: go }, 'Set the pin'), hint, h('div', { class: 'menu' }, leave(g, () => node))], { close: () => cancelAnimationFrame(raf) });
  raf = requestAnimationFrame(loop);
}

export function breaker(g, onchange) {
  const s = g.state; let node; const bar = h('div', { class: 'load' }), hint = h('p', { class: 'hint', role: 'status' }), sw = h('div', { class: 'sw' });
  const total = BREAKERS.reduce((n, b) => n + b.a, 0);
  const draw = () => {
    const l = breakerLoad(s), ok = breakerOk(s);
    sw.replaceChildren(...BREAKERS.map((b) => h('button', { 'aria-pressed': String(s.breakers[b.id]), onclick: () => { s.breakers[b.id] = !s.breakers[b.id]; g.audio.breaker(s.breakers[b.id]); onchange(breakerOk(s)); draw(); } }, h('div', null, h('b', null, b.name), h('br'), s.breakers[b.id] ? 'On' : 'Off'), h('span', null, b.a + ' A'))));
    bar.className = 'load' + (ok ? ' ok' : ''); bar.replaceChildren(h('i', { style: { width: (l / total) * 100 + '%' } }), h('u', { style: { left: (LIFT_LOAD / total) * 100 + '%' } }));
    hint.textContent = ok ? `${l} A. Balanced. The lift has power.` : `${l} A on. The lift needs exactly ${LIFT_LOAD} A. ${l > LIFT_LOAD ? 'Switch rooms off.' : 'Switch a room back on.'}`;
  };
  node = panel(g, 'Breaker board', [h('p', { class: 'muted' }, `The lift motor only starts when exactly ${LIFT_LOAD} A is left on. Rooms you switch off go dark.`), bar, sw, hint, h('div', { class: 'menu' }, g.ui.btn('Close the panel', () => g.ui.close(node), 'main'))]);
  draw();
}

export function crank(g, onmove, done) {
  let v = 0, side = 0, node; const N = 16, p = h('i'), hint = h('p', { class: 'hint', role: 'status' }, 'Pull, then push. Left, then right.');
  const L = h('button', { class: 'next', 'data-focus': true }, 'Pull'), R = h('button', null, 'Push');
  const hit = (k) => { if (k !== side) { g.audio.click('sfx'); hint.textContent = side ? 'Now push.' : 'Now pull.'; return; } side = 1 - side; v++; g.audio.metal(0.16); g.audio.creak(0.05); g.player.shake = 0.25; L.classList.toggle('next', side === 0); R.classList.toggle('next', side === 1); (side ? R : L).focus({ preventScroll: true }); p.style.width = (v / N) * 100 + '%'; onmove(v / N); if (v === N) setTimeout(() => { g.ui.close(node); done(); }, 300); };
  L.onclick = () => hit(0); R.onclick = () => hit(1);
  const key = (e) => { if (e.code === 'KeyA' || e.code === 'ArrowLeft') hit(0); if (e.code === 'KeyD' || e.code === 'ArrowRight') hit(1); };
  addEventListener('keydown', key);
  node = panel(g, 'Crank the ladder down', [h('div', { class: 'prog' }, p), h('div', { class: 'crank' }, L, R), hint, h('div', { class: 'menu' }, leave(g, () => node))], { close: () => removeEventListener('keydown', key) });
}
