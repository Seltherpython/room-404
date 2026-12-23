// Pure game rules. No rendering, no DOM, so tests can run every route in Node.
import { ITEMS, PACK, ROUTES, STATEMENT, CORE, BREAKERS, LIFT_LOAD } from './story.js';

export const VERSION = 3;
export const newState = () => ({ v: VERSION, act: 0, flags: {}, ev: [], items: [], said: [], battery: 74, stmt: {}, tries: 0, breakers: Object.fromEntries(BREAKERS.map((b) => [b.id, true])), route: null, seconds: 0, caught: 0, pos: null });

export const has = (s, k) => s.items.includes(k) || !!s.flags[k];
export const needsMet = (s, list = []) => list.every((k) => has(s, k));
export const missing = (s, list = []) => list.filter((k) => !has(s, k));

/** Can this room be entered with the current state? */
export const roomOpen = (s, room) => (room === 'darkroom' ? !!s.flags.cabinet && has(s, 'darkKey') : room === 'balcony' ? !!s.flags.padlock : true);
export const canTake = (s, id) => { const it = ITEMS[id]; return !has(s, id) && needsMet(s, it.needs) && roomOpen(s, it.room); };

export const packed = (s) => PACK.every((k) => has(s, k));
export const packLeft = (s) => PACK.filter((k) => !has(s, k));

export function statementScore(s) { return STATEMENT.filter((q) => s.stmt[q.id] === q.answer).length; }
export const statementFull = (s) => STATEMENT.every((q) => s.stmt[q.id]);

export const breakerLoad = (s) => BREAKERS.reduce((n, b) => n + (s.breakers[b.id] ? b.a : 0), 0);
export const breakerOk = (s) => breakerLoad(s) === LIFT_LOAD;

export const routeStep = (s, r) => ROUTES[r].steps.find((st) => !has(s, st.flag)) || null;
export const routeReady = (s, r) => !routeStep(s, r);
export const canLeave = (s, r) => s.act >= 3 && packed(s) && routeReady(s, r);

export function objective(s) {
  if (s.act === 0) return 'Find the breaker in the utility room';
  if (s.act === 1) {
    const n = CORE.filter((k) => s.ev.includes(k)).length;
    if (s.flags.login !== true && s.ev.includes('firstPhoto')) return 'Log in to the computer';
    if (n >= 5 && !s.flags.cabinet) return 'Something is behind the tall cabinet in the hallway';
    if (s.flags.cabinet && !has(s, 'darkKey')) return 'Find the key to the hidden room';
    return n < CORE.length ? `Find out who lived here (${n} of ${CORE.length})` : 'Complete the case statement on your phone';
  }
  if (s.act >= 3) {
    const left = packLeft(s).length;
    if (left) return `Pack up: ${left} thing${left > 1 ? 's' : ''} left`;
    const ready = Object.keys(ROUTES).find((r) => routeReady(s, r));
    return ready ? `Leave by the ${ROUTES[ready].name.toLowerCase()}` : 'Open one way out: front door, fire escape or service lift';
  }
  return '';
}
