import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, ROUTES, EVIDENCE, CORE, STATEMENT, WORDS, PACK, BREAKERS, wordKnown } from '../src/game/story.js';
import { newState, has, canTake, needsMet, packed, routeReady, canLeave, statementScore, breakerOk, objective, roomOpen } from '../src/game/rules.js';
import { NAV, OPENINGS, ROOMS, roomAt } from '../src/world/layout.js';

const collect = (s) => { for (let again = true; again;) { again = false; for (const k in ITEMS) if (canTake(s, k)) { s.items.push(k); again = true; } } };
const ready = () => { const s = newState(); s.act = 3; s.flags.login = true; s.flags.cabinet = true; return s; };

test('every item can be collected and none needs itself', () => { const s = ready(); collect(s); for (const k in ITEMS) assert.ok(has(s, k), k); assert.ok(packed(s)); });
test('the darkroom stays shut until the cabinet moves and the key is found', () => { const s = newState(); assert.equal(roomOpen(s, 'darkroom'), false); assert.equal(canTake(s, 'fuse'), false); s.flags.cabinet = true; assert.equal(roomOpen(s, 'darkroom'), false); s.items.push('darkKey'); assert.ok(canTake(s, 'fuse')); });
for (const r in ROUTES) test(`route "${r}" can be finished on its own`, () => {
  const s = ready(); collect(s); let guard = 0;
  while (!routeReady(s, r)) { const st = ROUTES[r].steps.find((x) => !has(s, x.flag)); assert.ok(needsMet(s, st.needs), `stuck at ${st.flag}`); s.flags[st.flag] = true; assert.ok(guard++ < 9); }
  assert.ok(canLeave(s, r));
  for (const o in ROUTES) if (o !== r) assert.equal(routeReady(s, o), false, 'routes must be independent');
});
test('nobody leaves before the truth is known and everything is packed', () => { const s = ready(); collect(s); for (const st of ROUTES.door.steps) s.flags[st.flag] = true; assert.ok(canLeave(s, 'door')); s.items = s.items.filter((k) => k !== 'portfolio'); assert.equal(canLeave(s, 'door'), false); s.items.push('portfolio'); s.act = 1; assert.equal(canLeave(s, 'door'), false); });
test('every answer to the case statement is unlocked by core evidence', () => { const s = newState(); for (const q of STATEMENT) assert.equal(wordKnown(s, q.answer), false); s.ev = [...CORE]; for (const q of STATEMENT) { assert.ok(wordKnown(s, q.answer), q.id); s.stmt[q.id] = q.answer; for (const o of q.options) assert.ok(WORDS[o]); } assert.equal(statementScore(s), 5); });
test('the breaker board has at least two solutions and does not start solved', () => { const s = newState(); assert.equal(breakerOk(s), false); let n = 0; for (let m = 0; m < 1 << BREAKERS.length; m++) { BREAKERS.forEach((b, k) => { s.breakers[b.id] = !!(m & (1 << k)); }); if (breakerOk(s)) n++; } assert.ok(n >= 2, `${n} solutions`); });
test('objectives always say something', () => { for (const act of [0, 1, 3]) { const s = newState(); s.act = act; assert.ok(objective(s).length > 5); } });
test('all rooms are connected in the navigation graph', () => { const seen = new Set(['hallE']), q = ['hallE']; while (q.length) { const a = q.pop(); for (const [x, y] of NAV.edges) { const o = x === a ? y : y === a ? x : null; if (o && !seen.has(o)) { seen.add(o); q.push(o); } } } assert.equal(seen.size, Object.keys(NAV.nodes).length); const rooms = new Set(Object.values(NAV.nodes).map((p) => roomAt(...p))); for (const r in ROOMS) assert.ok(rooms.has(r), r); });
test('navigation edges only cross rooms at a named opening', () => { const ids = new Set(OPENINGS.map((o) => o.id)); for (const [a, b, d] of NAV.edges) { const ra = roomAt(...NAV.nodes[a]), rb = roomAt(...NAV.nodes[b]); if (ra !== rb) assert.ok(d && ids.has(d), `${a}-${b}`); } });
test('packing list is seven things and includes the portfolio', () => { assert.equal(PACK.length, 7); assert.ok(PACK.includes('portfolio')); assert.equal(CORE.length, 10); for (const k in EVIDENCE) assert.ok(EVIDENCE[k].short); });
