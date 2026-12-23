// The player's phone: case file, bag, exits, map, messages, received files.
import { h, para } from './dom.js';
import { EVIDENCE, CORE, STATEMENT, WORDS, ITEMS, PACK, ROUTES, wordKnown } from '../game/story.js';
import { has, statementFull, statementScore, missing } from '../game/rules.js';
import { ROOMS, OPENINGS } from '../world/layout.js';
import { portfolioView } from './portfolioView.js';

const TABS = [['case', 'Case'], ['bag', 'Bag'], ['exits', 'Exits'], ['map', 'Map'], ['msgs', 'Messages']];

export function openPhone(g, tab) {
  const s = g.state; let cur = tab || g.phoneTab || 'case';
  const main = h('main', { tabindex: '-1' }), nav = h('nav', { role: 'tablist' });
  const node = h('div', { class: 'screen dimmed phonewrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Phone', onclick: (e) => { if (e.target === node) g.ui.close(node); } },
    h('div', { class: 'phone' }, h('header', null, h('span', null, `1:${String(47 + Math.min(12, Math.floor(s.seconds / 240))).padStart(2, '0')} AM · ${Math.round(s.battery)}%`), h('button', { class: 'x', 'aria-label': 'Put the phone away', 'data-focus': true, onclick: () => g.ui.close(node) }, '×')), main, nav));

  const show = (t) => {
    cur = g.phoneTab = t; if (t === 'msgs') { g.unread = 0; g.ui.badge(0); }
    nav.replaceChildren(...TABS.map(([k, n]) => h('button', { role: 'tab', 'aria-selected': String(k === cur), onclick: () => { g.audio.click(); show(k); } }, n, k === 'msgs' && g.unread ? h('span', { class: 'badge' }, g.unread) : null)));
    main.replaceChildren(...VIEWS[t]().flat(3).filter(Boolean)); main.scrollTop = 0;
  };

  const VIEWS = {
    case: () => {
      const found = CORE.filter((k) => s.ev.includes(k)), extra = s.ev.filter((k) => !EVIDENCE[k].core);
      const out = [h('h2', null, 'Who lived here?')];
      if (s.act >= 3) out.push(h('p', null, 'Her name was Noor Javed. On the night of 14 March, three years ago, she took her own life. Mr Baig hid it so he could rent the flat. She is still here because two promises were never kept.'));
      else if (s.act >= 1) out.push(h('p', { class: 'muted' }, found.length ? 'Choose what you can prove. Answers fill in as you find evidence.' : 'Look around. Everything you find is kept here.'), statement());
      out.push(h('h3', null, `Evidence, ${found.length} of ${CORE.length}`));
      out.push(h('div', { class: 'list' }, [...found, ...extra].map((k) => { const e = EVIDENCE[k], in_ = [h('b', null, e.name), h('span', null, e.short)]; return e.doc ? h('button', { onclick: () => g.ui.document(k) }, in_) : h('div', null, in_); }), found.length < CORE.length && h('div', { class: 'no' }, `${CORE.length - found.length} more to find`)));
      return out;
    },
    bag: () => {
      const tools = s.items.filter((k) => !ITEMS[k].pack);
      return [h('h2', null, s.act >= 3 ? 'Take everything' : 'Bag'), h('div', null, PACK.map((k) => { const ok = has(s, k), name = s.act >= 3 || ok ? ITEMS[k].name : null; return name && h('div', { class: 'tick' + (ok ? ' done' : '') }, h('i', null, ok ? '✓' : '○'), h('div', null, name, !ok && h('span', { class: 'muted small', style: { display: 'block' } }, WHERE[k]))); })),
        h('h3', null, 'Tools'), tools.length ? h('div', { class: 'list' }, tools.map((k) => h('div', null, h('b', null, ITEMS[k].name), h('span', null, ITEMS[k].text)))) : h('p', { class: 'muted' }, 'Nothing yet.')];
    },
    exits: () => [h('h2', null, 'Ways out'), h('p', { class: 'muted' }, s.act < 3 ? 'You can prepare a way out now. You will not leave until you know what happened here.' : 'You only need one.'),
      Object.entries(ROUTES).map(([k, r]) => [h('h3', null, r.name), h('p', { class: 'muted small', style: { margin: '0 0 4px' } }, r.hint), h('div', null, r.steps.map((st) => { const ok = has(s, st.flag), miss = missing(s, st.needs || []).filter((m) => ITEMS[m]); return h('div', { class: 'tick' + (ok ? ' done' : '') }, h('i', null, ok ? '✓' : '○'), h('div', null, st.text, !ok && miss.length ? h('span', { class: 'muted small', style: { display: 'block' } }, 'Still need: ' + miss.map((m) => ITEMS[m].name.toLowerCase()).join(', ')) : null)); }))])],
    map: () => [h('h2', null, ROOMS[g.player.room]?.name || 'Flat 404'), map(g)],
    msgs: () => [h('h2', null, 'Messages'), g.state.said.length ? g.state.said.map((m) => h('div', null, h('p', { class: 'muted small', style: { margin: '6px 0 4px' } }, m.from), h('div', { class: 'bubble' }, m.text))) : h('p', { class: 'muted' }, 'No messages.'),
      has(s, 'portfolio') && [h('h3', null, 'Received file'), h('button', { class: 'btn', onclick: () => { const v = h('div', { class: 'screen dimmed', role: 'dialog', 'aria-label': 'Portfolio' }, h('div', { class: 'card' }, portfolioView(), h('div', { class: 'menu' }, g.ui.btn('Close', () => g.ui.close(v), 'main', true)))); g.ui.open(v); } }, 'Haziq_Portfolio')]],
  };

  const statement = () => {
    const res = h('p', { role: 'status', style: { margin: '12px 0 0' } }), wrap = h('div');
    const draw = () => {
      wrap.replaceChildren(...STATEMENT.map((q) => h('div', { class: 'q' }, h('p', null, q.before + ' …'), h('div', { class: 'opts' }, q.options.map((o) => { const known = wordKnown(s, o); return h('button', { class: 'opt', disabled: !known, 'aria-pressed': String(s.stmt[q.id] === o), onclick: () => { s.stmt[q.id] = o; g.audio.click(); g.save(); res.textContent = ''; draw(); } }, known ? WORDS[o] : 'Something I have not found yet'); })))),
        h('button', { class: 'btn main', style: { width: '100%', marginTop: '8px' }, disabled: !statementFull(s), onclick: () => { const n = statementScore(s); if (n === STATEMENT.length) { g.ui.close(node); g.reveal(); } else { g.audio.error(); s.tries++; res.textContent = `${n} of 5 fit the evidence. ${s.tries > 1 ? 'Read the evidence below again.' : ''}`; } } }, 'This is what happened'), res);
    };
    draw(); return wrap;
  };

  g.audio.click(); show(cur); g.ui.open(node); return node;
}

const WHERE = { backpack: 'In your moving boxes, in the hallway', charger: 'In your moving box, by the desk', wallet: 'You last saw it in the living room', camera: 'In the darkroom', letterZ: 'On the darkroom desk', mailZ: 'On the cabinet by the front door', portfolio: 'On the computer: open PhoneLink and pair your phone' };

function map(g) {
  const k = 30, ns = 'http://www.w3.org/2000/svg', e = (t, a, txt) => { const n = document.createElementNS(ns, t); for (const q in a) n.setAttribute(q, a[q]); if (txt) n.textContent = txt; return n; };
  const X = (x) => 14 + x * k, Y = (z) => 14 + (9.3 - z) * k, svg = e('svg', { viewBox: `0 0 ${12 * k + 28} ${10.8 * k + 28}`, class: 'map', role: 'img', 'aria-label': 'Map of the flat' }), dark = g.state.flags.cabinet;
  for (const id in ROOMS) { const r = ROOMS[id], here = g.player.room === id, hide = id === 'darkroom' && !dark; svg.append(e('rect', { x: X(r.x0), y: Y(r.z1), width: (r.x1 - r.x0) * k, height: (r.z1 - r.z0) * k, fill: hide ? '#0c100d' : here ? '#3c421f' : '#1a2019', stroke: '#8d8a72', 'stroke-width': 1.5, 'stroke-dasharray': r.outside || hide ? '4 4' : 'none' })); svg.append(e('text', { x: X((r.x0 + r.x1) / 2), y: Y((r.z0 + r.z1) / 2) + (id === 'hall' ? 4 : 4), fill: here ? '#e6dfcb' : '#a8a48f', 'font-size': 13, 'text-anchor': 'middle', 'font-family': 'inherit' }, hide ? '?' : id === 'utility' ? 'Utility' : r.name)); }
  for (const o of OPENINGS) { if (o.type === 'window' || (o.id === 'dDark' && !dark)) continue; const d = g.world.doors[o.id], locked = d?.locked; const a = { stroke: locked ? '#c8553f' : '#d3cb84', 'stroke-width': 4 }; svg.append(e('line', o.axis === 'z' ? { x1: X(o.a), x2: X(o.b), y1: Y(o.at), y2: Y(o.at), ...a } : { x1: X(o.at), x2: X(o.at), y1: Y(o.a), y2: Y(o.b), ...a })); }
  const p = g.player, t = (p.yaw * 180) / Math.PI; svg.append(e('path', { d: 'M0 -10 L7 8 L0 4 L-7 8 Z', fill: '#d3cb84', transform: `translate(${X(p.x)} ${Y(p.z)}) rotate(${t})` }));
  return h('div', null, svg, h('p', { class: 'muted small' }, 'Yellow doors open. Red doors are locked.'));
}
