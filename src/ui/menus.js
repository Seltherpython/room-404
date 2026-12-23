import { h } from './dom.js';
import { HELP, NOTE, ENDINGS } from '../game/story.js';
import { portfolioView } from './portfolioView.js';

export const helpBlock = () => h('div', { class: 'help' }, h('p', null, HELP.line), HELP.rows.map((r) => h('a', { href: r.href, target: r.href.startsWith('http') ? '_blank' : null, rel: 'noopener' }, h('span', null, r.label), r.text)));

export function titleScreen(g, hasSave) {
  const start = (fresh) => { g.audio.start(); if (!g.settings.warned) contentNote(g, () => g.begin(fresh)); else g.begin(fresh); };
  const n = h('div', { class: 'screen title' }, h('div', { class: 'in' }, h('h1', null, 'ROOM ', h('b', null, '404')), h('p', { class: 'sub' }, 'You moved in tonight. The woman who lived here never moved out.'),
    h('div', { class: 'menu' }, hasSave && g.ui.btn('Continue', () => start(false), 'main', true), g.ui.btn(hasSave ? 'New game' : 'Enter the flat', () => start(true), hasSave ? '' : 'main', !hasSave), g.ui.btn('Settings', () => settings(g))),
    h('div', { class: 'foot' }, h('a', { class: 'link', href: './portfolio.html' }, 'Read the portfolio without the ghost'), h('button', { class: 'link', onclick: () => support(g) }, 'Support'))));
  return g.ui.open(n, { sticky: true });
}

function contentNote(g, go) {
  let n; const story = h('button', { class: 'btn', onclick: () => { g.setSetting('story', true); done(); } }, 'Start without the chase');
  const done = () => { g.setSetting('warned', true); g.ui.close(n); go(); };
  n = g.ui.dialog('Before you go in', [h('p', null, NOTE), h('p', { class: 'muted' }, 'Headphones help. “Without the chase” keeps the whole story and every puzzle, but the ghost never comes after you.')], [g.ui.btn('Go in', done, 'main', true), story, g.ui.btn('Support', () => support(g))], {});
}
export function support(g) { let n; n = g.ui.dialog('Support', helpBlock(), [g.ui.btn('Close', () => g.ui.close(n), 'main', true)]); }

const CONTROLS = { keys: [['WASD or arrows', 'Walk'], ['Shift', 'Hurry'], ['Mouse', 'Look'], ['E or click', 'Use what you are looking at'], ['F', 'Torch'], ['Tab', 'Phone'], ['Esc', 'Pause, or step back']], touch: [['Left thumb', 'Walk. Push far to hurry'], ['Drag', 'Look'], ['Tap a circle', 'Use it'], ['Hand button', 'Use what you are looking at'], ['Battery', 'Phone']], pad: [['Left stick', 'Walk, or move the cursor'], ['Right stick', 'Look'], ['A', 'Use'], ['X', 'Torch'], ['Y', 'Phone'], ['B', 'Step back'], ['Triggers', 'Hurry']] };
export function pause(g) {
  let n; n = g.ui.dialog('Paused', h('dl', { class: 'keys' }, CONTROLS[g.input.device].flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])), [g.ui.btn('Go back in', () => g.ui.close(n), 'main', true), g.ui.btn('Settings', () => settings(g)), g.ui.btn('Support', () => support(g)), g.ui.btn('Leave to title', () => g.toTitle())]);
}

export function settings(g) {
  let n; const S = g.settings, body = h('div');
  const step = (label, key, min, max, by, fmt) => { const o = h('output', null, fmt(S[key])); const mv = (d) => { g.setSetting(key, Math.min(max, Math.max(min, Math.round((S[key] + d * by) * 100) / 100))); o.textContent = fmt(S[key]); g.audio.click(); }; return h('div', { class: 'row' }, h('span', null, label), h('div', { class: 'step' }, h('button', { 'aria-label': `${label}: less`, onclick: () => mv(-1) }, '−'), o, h('button', { 'aria-label': `${label}: more`, onclick: () => mv(1) }, '+'))); };
  const flip = (label, key, note) => { const b = h('button', { class: 'btn', role: 'switch', 'aria-checked': String(!!S[key]), 'aria-label': label, onclick: () => { g.setSetting(key, !S[key]); b.textContent = S[key] ? 'On' : 'Off'; b.setAttribute('aria-checked', String(!!S[key])); g.audio.click(); } }, S[key] ? 'On' : 'Off'); return h('div', { class: 'row' }, h('span', null, label, note && h('span', { class: 'muted small', style: { display: 'block' } }, note)), b); };
  const pc = (v) => Math.round(v * 100) + '%', Q = ['auto', 'low', 'medium', 'high'];
  const q = h('button', { class: 'btn', onclick: () => { g.setSetting('quality', Q[(Q.indexOf(S.quality) + 1) % 4]); q.textContent = S.quality; } }, S.quality);
  body.append(step('Sound', 'master', 0, 1, 0.1, pc), step('Music and dread', 'music', 0, 1, 0.1, pc), step('Rain and room', 'ambience', 0, 1, 0.1, pc), step('Look speed', 'sens', 0.3, 3, 0.1, (v) => v.toFixed(1)), step('Brightness', 'bright', 0.7, 1.8, 0.1, pc), step('Caption size', 'cap', 0.8, 1.6, 0.1, pc),
    flip('Sound captions', 'captions'), flip('Without the chase', 'story', 'The ghost never comes after you'), flip('Less flicker', 'calm', 'No flashes, no head movement, less grain'), flip('Invert look', 'invert'), h('div', { class: 'row' }, h('span', null, 'Graphics', h('span', { class: 'muted small', style: { display: 'block' } }, 'Changes after a reload')), q));
  n = g.ui.dialog('Settings', body, [g.ui.btn('Done', () => g.ui.close(n), 'main', true)]);
}

export function ending(g, route) {
  const E = ENDINGS[route], lines = [...E.lines, ...ENDINGS.common]; if (g.state.ev.includes('nameplate')) lines.push(ENDINGS.plate); let d = 0.3;
  const p = (t) => { const el = h('p', { class: 'l' + (t[0] === '~' ? ' hand' : ''), style: { animationDelay: d + 's' } }, t.replace('~', '')); d += 1.5; return el; };
  const m = Math.floor(g.state.seconds / 60);
  const n = h('div', { class: 'screen end' }, h('div', { class: 'in' }, h('h1', null, E.title), lines.map(p), p(ENDINGS.promise),
    h('div', { style: { margin: '46px 0', borderTop: '1px solid var(--line)', paddingTop: '34px' } }, portfolioView({ heading: 'h2' })),
    h('p', { class: 'muted' }, `You got out in ${m} minute${m === 1 ? '' : 's'}. There are two other ways out.`),
    h('div', { class: 'menu', style: { marginBottom: '40px' } }, g.ui.btn('Back to the title', () => g.toTitle(true), 'main')), helpBlock(), h('p', { class: 'muted small', style: { marginTop: '40px' } }, 'ROOM 404 by Haziq Mahmood. Built with Babylon.js. Every person in it is invented except the one with the portfolio.')));
  g.ui.open(n, { sticky: true });
}
