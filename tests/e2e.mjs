// Plays the whole game in a real browser with real keys, mouse drags and clicks.
// Game state is only ever read, to decide where to walk and what to look at.
//   CHROME_PATH=/path/to/chrome npm run test:e2e -- door|fire|lift [touch] [medium]
// Needs the dev server running (npm run dev).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2), ROUTE = ['door', 'fire', 'lift'].find((r) => args.includes(r)) || 'door', TOUCH = args.includes('touch'), Q = args.includes('medium') ? 'medium' : 'low', STORY = args.includes('story');
const URL_ = process.env.URL || 'http://localhost:5173/', OUT = process.env.SHOTS || '.cache/e2e'; mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now(), log = (...a) => console.log(String(Math.round((Date.now() - T0) / 1000)).padStart(4) + 's', ...a);
const W = TOUCH ? 568 : 480, H = TOUCH ? 320 : 270;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: TOUCH, isMobile: TOUCH }), pg = await cx.newPage(), errors = [], notes = [];
pg.on('pageerror', (e) => { errors.push(e.message); log('PAGE ERROR', e.stack?.slice(0, 500)); }); pg.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); log('console', m.text().slice(0, 300)); } });
// Pointer lock is refused here, as it is in many embeds, so the mouse looks around by dragging
await pg.addInitScript(() => { HTMLElement.prototype.requestPointerLock = () => Promise.reject(new Error('refused')); });
const cdp = TOUCH ? await cx.newCDPSession(pg) : null;

const S = () => pg.evaluate(() => { const g = __game, p = g.player, s = g.state, q = g.ghost; return { mode: g.mode, x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, room: p.room, busy: g.ui.busy, job: !!g.job, target: g.target?.id, act: s.act, items: s.items, ev: s.ev, flags: s.flags, bat: s.battery, caught: s.caught, lift: g.liftT, fps: g.fps, sec: s.seconds, transfer: !!g.transfer, ghost: { mode: q.mode, d: q.distance, los: q.lineOfSight, x: q.x, z: q.z } }; });
const press = async (role, name, o = {}) => { const b = pg.getByRole(role, { name, exact: o.exact ?? true }).last(); if (TOUCH) await b.tap({ timeout: 9000 }); else await b.click({ timeout: 9000 }); };
const click = (n, o) => press('button', n, o);
const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });

// ── body ──
async function drag(dx, dy) {
  if (TOUCH) { const x0 = W * 0.7, y0 = H * 0.45, k = 1 / 2.6; dx *= k; dy *= 1 / 2.4; const n = 3; await T('touchStart', [{ x: x0, y: y0, id: 2 }]); for (let i = 1; i <= n; i++) await T('touchMove', [{ x: x0 + (dx * i) / n, y: y0 + (dy * i) / n, id: 2 }]); await T('touchEnd', []); return; }
  dx /= 1.4; dy /= 1.4; const x0 = W / 2 - dx / 2, y0 = H / 2 - dy / 2; await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.mouse.move(x0 + dx, y0 + dy, { steps: 2 }); await pg.mouse.up();
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
async function look(yaw, pitch = null, eps = 0.035) {
  for (let k = 0; k < 14; k++) { const s = await S(); if (s.busy || s.mode !== 'play') return; const dy = wrap(yaw - s.yaw), dp = pitch === null ? 0 : pitch - s.pitch; if (Math.abs(dy) < eps && Math.abs(dp) < eps) return; const c = (v, m) => Math.max(-m, Math.min(m, v)); let px = c(dy / 0.0021, 420), py = c(dp / 0.0021, 220); if (Math.hypot(px, py) < 14) { const f = 14 / Math.hypot(px, py); px *= f; py *= f; } await drag(px, py); await wait(90); }
}
let walking = false, stick = null;
async function go(on, run) {
  if (TOUCH) { if (on && !walking) { stick = { x: W * 0.16, y: H * 0.72, id: 1 }; await T('touchStart', [stick]); await T('touchMove', [{ ...stick, y: stick.y - (run ? 84 : 52) }]); } else if (!on && walking) await T('touchEnd', []); } else if (on) { await pg.keyboard.down('KeyW'); if (run) await pg.keyboard.down('ShiftLeft'); } else { await pg.keyboard.up('KeyW'); await pg.keyboard.up('ShiftLeft'); }
  walking = on;
}

/** If she is close and visible, stop and hold the torch on her. */
async function defend(s) {
  if (s.ghost.mode !== 'walk' || !s.ghost.los || s.ghost.d > 6.5) return false;
  await go(false); let n = 0; const t = Date.now();
  while (Date.now() - t < 20000) { s = await S(); if (s.ghost.mode !== 'walk' || s.mode !== 'play') break; if (!s.ghost.los && ++n > 10) break; const a = Math.atan2(s.ghost.x - s.x, s.ghost.z - s.z); if (Math.abs(wrap(a - s.yaw)) > 0.08 || Math.abs(s.pitch - 0.05) > 0.2) await look(a, 0.05, 0.08); else await wait(80); }
  s = await S(); log(`  she came to ${s.ghost.d?.toFixed(1)} m, now ${s.ghost.mode}, caught ${s.caught}`); return true;
}
async function settle() { for (let k = 0; k < 120; k++) { const s = await S(); if (s.mode === 'play' && !s.busy) return s; if (s.busy && s.mode !== 'scene' && s.mode !== 'title') return s; await wait(200); } throw new Error('never settled'); }

async function walkTo(x, z, near = 0.22, run = true) {
  let stuck = 0, last = null; const t = Date.now();
  for (;;) {
    let s = await S(); if (s.mode !== 'play') { walking = false; await go(false); await settle(); return false; } if (Date.now() - t > 60000) throw new Error(`cannot reach ${x},${z} from ${s.x.toFixed(2)},${s.z.toFixed(2)} (${s.room})`);
    if (s.busy) throw new Error('a screen is open while walking'); if (await defend(s)) continue;
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < near) { await go(false); return true; }
    const a = Math.atan2(dx, dz), e = Math.abs(wrap(a - s.yaw)); if (e > (d < 0.8 ? 0.25 : 0.12)) { if (e > 0.5 || TOUCH) await go(false); await look(a, 0.12, 0.1); }
    await go(true, run && d > 1.2); await wait(70); if (d < 1.2 && run) { await pg.keyboard.up('ShiftLeft').catch(() => {}); }
    if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.015) { if (++stuck > 12) { await go(false); notes.push(`stuck at ${s.x.toFixed(2)},${s.z.toFixed(2)} going to ${x},${z}`); log('  ' + notes.at(-1)); return false; } } else stuck = 0; last = s;
  }
}
const plan = (id, skip) => pg.evaluate(([id, skip]) => {
  const g = __game, G = g.ghost, h = g.world.hots.get(id), b = g._box(h), p = g.player, N = Object.entries(window.__nav), c = (n) => { const dx = Math.max(Math.abs(b.x - n[0]) - b.hx, 0), dz = Math.max(Math.abs(b.z - n[1]) - b.hz, 0); return Math.hypot(dx, dz); };
  const from = G.nearestNode(p.x, p.z), ok = N.filter(([, n]) => c(n) < 1.9 && (h.door || __room(n[0], n[1]) === h.room)).map(([k, n]) => [k, c(n), G.route(from, k)]).filter((q) => q[2]).sort((a, q) => a[1] + a[2].length * 0.03 - q[1] - q[2].length * 0.03);
  const pick = ok[skip % ok.length]; return ok.length ? { nodes: pick[2].nodes.map((k) => [k, ...g_n(k)]), hot: [b.x, b.y, b.z] } : null; function g_n(k) { return window.__nav[k]; }
}, [id, skip]);
const EDGE = { 'kitN|hallM': 'dKitchen', 'kitE|utW': 'dUtility', 'hallW|bedS': 'dBedroom', 'bedE|batW': 'dEnsuite', 'batS|hallC': 'dBath', 'hallM|darkS': 'dDark', 'livS|balW': 'dBalcony' };

async function aim(id, tries = 16) {
  for (let k = 0; k < tries; k++) {
    const s = await S(); if (await defend(s)) continue; if (s.target === id) return true;
    const h = await pg.evaluate((id) => { const g = __game, b = g._box(g.world.hots.get(id)); return [b.x, b.y, b.z, b.hx, b.hy, b.hz, g.camera.position.y]; }, id);
    const f = k < 3 ? 0 : ((k % 3) - 1) * 0.7, y = h[1] + (k < 3 ? 0 : [0, 0.6, -0.6][Math.floor(k / 3) % 3] * h[4]); const ox = h[0] + f * h[3], oz = h[2] + f * h[5];
    const dx = ox - s.x, dz = oz - s.z; await look(Math.atan2(dx, dz), Math.atan2(h[6] - y, Math.hypot(dx, dz)), 0.03); await wait(180);
  }
  return (await S()).target === id;
}
const use = async () => { if (TOUCH) await pg.locator('#btnUse').tap(); else await pg.keyboard.press('KeyE'); };
async function openDoor(d) { for (let k = 0; k < 4; k++) { const st = await pg.evaluate((d) => { const D = __game.world.doors[d]; return [D.target, D.locked]; }, d); if (st[0] > 0.5) { await wait(350); return; } if (!(await aim(d))) { notes.push('could not aim at door ' + d); log('  ' + notes.at(-1)); return; } await use(); await wait(700); } }
async function reach(id, skip = 0) {
  for (let t = 0; t < 6; t++) {
    const p = await plan(id, skip); if (!p) throw new Error('no route to ' + id); let ok = true;
    for (let k = 0; k < p.nodes.length; k++) { const [n, x, z] = p.nodes[k]; if (k) { const a = p.nodes[k - 1][0], d = EDGE[`${a}|${n}`] || EDGE[`${n}|${a}`]; if (d) await openDoor(d); } if (!(await walkTo(x, z, k === p.nodes.length - 1 ? 0.2 : 0.35))) { ok = false; break; } }
    if (ok) return true;
  } return false;
}
async function hit(id, check, label = id) {
  for (let t = 0; t < 5; t++) {
    // A slow frame rate can finish the last attempt late
    if (t && check) { const s = await S(); if (s.mode === 'play' && !s.job && (await check(s))) { log('ok', label, '(late)'); return s; } }
    await reach(id, t); if (!(await aim(id, t < 4 ? 7 : 16))) { const s = await S(); notes.push(`moved: could not aim at ${id} from ${s.x.toFixed(2)},${s.z.toFixed(2)}; saw ${s.target}`); log('  ' + notes.at(-1)); continue; }
    await use(); for (let k = 0; k < 220; k++) { await wait(150); const s = await S(); if (s.mode === 'scene' && check?.(s)) return s; if (s.mode !== 'play') { const q = await settle(); if (check?.(q)) { log('ok', label); return q; } break; } if (!s.job) { if (!check || (await check(s))) { log('ok', label, `act ${s.act} bat ${Math.round(s.bat)} fps ${s.fps?.toFixed(0)}`); return s; } if (k > (s.fps < 15 ? 58 : 14)) break; } else if (k > 59 && !(s.fps < 15)) break; }
  }
  throw new Error('failed: ' + label);
}
const doc = async (id, ev = id) => { await hit(id, (s) => s.ev.includes(ev) && s.busy); if (args.includes('docs')) await pg.screenshot({ path: `${OUT}/doc-${id}.png` }); await click('Put it down'); await wait(250); };
const get = (id, item = id) => hit(id, (s) => s.items.includes(item), `${id} → ${item}`);
const flag = (id, f) => hit(id, (s) => !!s.flags[f], `${id} → ${f}`);
const shot = (n) => pg.screenshot({ path: `${OUT}/${ROUTE}-${n}.png` });
async function charge() { if ((await S()).bat < 55) await hit('ups', (s) => s.bat > 97, 'charge phone'); }

try {
  await pg.goto(`${URL_}?q=${Q}`); await pg.waitForSelector('#boot.done', { state: 'attached', timeout: 90000 });
  await pg.evaluate(async () => { const L = await import('/src/world/layout.js'); window.__nav = L.NAV.nodes; window.__room = L.roomAt; });
  await click('Enter the flat'); await wait(400); await click(STORY ? 'Start without the chase' : 'Go in'); await wait(2500); log('in', JSON.stringify(await S()).slice(0, 120));

  // Act 0–1
  await flag('breaker', 'power'); await get('toolbox', 'screwdriver'); await doc('nameplate'); await doc('invoice'); await shot('1-power');
  await get('undersink', 'oil'); await doc('drawer', 'agreement');
  await doc('calendar'); await get('freezer', 'ice');
  await get('box2', 'charger'); await doc('machine'); await doc('clock'); await get('clock', 'spring'); await get('wallet');
  await get('boxes', 'backpack'); await hit('mail', (s) => s.ev.includes('mail') && s.busy); await click('Put it down'); await wait(400); if (!(await S()).items.includes('mailZ')) throw new Error('letters not taken');
  await doc('firstPhoto'); await hit('nightstand', (s) => s.ev.includes('clipping') && s.busy); await click('Put it down'); await wait(300);
  await get('matches'); await get('underbed', 'crowbar'); await get('pipes', 'wrench'); await get('medicine', 'darkKey'); await wait(2500); await shot('2-bath');

  // The computer
  await hit('crt', (s) => s.busy, 'sit at the computer'); await wait(900); await shot('3-login');
  const inp = pg.getByLabel('Password'); await inp.fill('mango'); await click('Log in'); await wait(200); await inp.fill('Jasmine'); await click('Log in'); await wait(500); await shot('4-desktop');
  const app = async (n) => { await pg.locator('.icon', { hasText: n }).first()[TOUCH ? 'tap' : 'click'](); await wait(350); };
  await app('Diary'); for (let k = 0; k < 14; k++) { const b = pg.getByRole('button', { name: 'Next page' }); if (!(await b.count())) break; await b.click(); await wait(60); } await click('Close Diary');
  await app('Mail'); await pg.getByRole('tab', { name: /Drafts/ }).click(); await wait(200); if (!(await S()).ev.includes('drafts')) await pg.locator('.win.top .item').first().click(); await click('Close Mail');
  await app('Gallery'); await pg.locator('.win.top .grid button').first().click(); for (let k = 0; k < 14 && !(await S()).ev.includes('gallery'); k++) await pg.locator('.win.top').getByRole('button', { name: /Next/ }).click(); await click('Close Gallery');
  let s = await S(); for (const k of ['diary', 'drafts', 'gallery']) if (!s.ev.includes(k)) throw new Error('OS evidence missing: ' + k);
  await click('Step away'); await wait(1500); log('ok computer', s.ev.length, 'evidence'); await charge();

  // Hidden room
  await flag('cabinet', 'cabinet'); await openDoor('dDark'); await openDoor('dDark'); await shot('5-darkdoor');
  await get('enlarger', 'fuse'); await flag('tray', 'tray'); await shot('6-tray'); await wait(2500); await doc('photoWall'); await get('camera'); await hit('letter', (q) => q.ev.includes('letter') && q.busy); await click('Put it down'); await wait(400);

  // Save, reload, continue
  await pg.reload(); await pg.waitForSelector('#boot.done', { state: 'attached', timeout: 90000 }); await pg.evaluate(async () => { const L = await import('/src/world/layout.js'); window.__nav = L.NAV.nodes; window.__room = L.roomAt; });
  const before = 1; await click('Continue'); await wait(2500); s = await S(); if (!s.items.includes('letterZ')) throw new Error('save did not restore'); log('ok reload and continue', s.items.length, 'items', before);

  // Case statement
  if (TOUCH) await pg.locator('#phoneBtn').tap(); else await pg.keyboard.press('Tab'); await wait(400); await pg.getByRole('tab', { name: 'Case' }).click(); await shot('7-case');
  for (const t of ['Noor Javed', '14 March', 'took her own life', 'Baig', 'promises']) { const o = pg.locator('.opt', { hasText: new RegExp(t, 'i') }); if (!(await o.count())) throw new Error('no option ' + t); await o.first().click(); }
  await click('This is what happened'); for (let k = 0; k < 90 && (await S()).act < 3; k++) { if (k === 22) await shot('8-reveal'); await wait(200); } await settle(); log('ok reveal, act', (await S()).act);

  // Pack and leave
  if (ROUTE !== 'door') { /* items for this route are already in the bag */ }
  await hit('crt', (q) => q.busy, 'computer again'); await wait(900); await app('PhoneLink'); await click('Pair my phone'); await wait(300); const code = (await pg.locator('.toast', { hasText: 'Pairing code' }).last().textContent()).replace(/\D/g, ''); await click(code); await wait(300); await shot('9-phonelink'); await click('Send'); await wait(400); await click('Step away'); await wait(1300);
  for (let k = 0; k < 140 && !(await S()).items.includes('portfolio'); k++) { await defend(await S()); await wait(200); } s = await S(); log('portfolio on phone:', s.items.includes('portfolio'), 'bat', Math.round(s.bat)); await charge();

  if (ROUTE === 'door') { await hit('stove', (q) => q.items.includes('brassKey'), 'melt the key'); await hit('dFront', (q) => q.busy, 'open the lock'); await wait(300); await shot('10-lock');
    for (let k = 0; k < 400 && !(await S()).flags.lockFixed; k++) { const inBand = await pg.evaluate(() => { const p = document.querySelector('.pin.cur'); if (!p) return false; const a = p.querySelector('i').getBoundingClientRect(), b = p.querySelector('u').getBoundingClientRect(), y = (a.top + a.bottom) / 2; return y > b.top + 3 && y < b.bottom - 3; }); if (inBand) { await pg.locator('.card .btn.main').click({ force: true, timeout: 800 }).catch(() => {}); } await wait(25); }
    await hit('dFront', (q) => q.mode === 'scene' || q.mode === 'play', 'leave').catch(() => {}); }
  if (ROUTE === 'fire') { await hit('dBalcony', (q) => q.busy, 'padlock'); for (const [i, n] of [[1, 1], [2, 7], [4, -1]]) for (let k = 0; k < Math.abs(n); k++) await click(`Digit ${i} ${n > 0 ? 'up' : 'down'}`); await wait(1200); await shot('10-balcony'); await flag('ladder', 'oiled'); await hit('ladder', (q) => q.busy, 'crank'); for (let k = 0; k < 8; k++) { await click('Pull'); await click('Push'); } await wait(700); if (!(await S()).flags.ladder) throw new Error('ladder'); await shot('11-ladder'); await use().catch(() => {}); if ((await S()).mode === 'play') await hit('ladder', null, 'leave').catch(() => {}); }
  if (ROUTE === 'lift') { await flag('lift', 'boards'); await flag('breaker', 'fused'); await hit('breaker', (q) => q.busy, 'board'); await shot('10-breakers'); const { solve } = await pg.evaluate(async () => { const { BREAKERS, LIFT_LOAD } = await import('/src/game/story.js'); for (let m = 0; m < 1 << BREAKERS.length; m++) { const on = BREAKERS.filter((_, i) => m & (1 << i)); if (on.reduce((n, b) => n + b.a, 0) === LIFT_LOAD) return { solve: BREAKERS.filter((b) => !on.includes(b)).map((b) => b.name) }; } return {}; }); for (const n of solve) await pg.locator('.sw button', { hasText: n }).first().click(); await click('Close the panel'); await wait(300);
    await hit('lift', (q) => q.lift > 0, 'call the lift'); for (let k = 0; k < 500; k++) { s = await S(); if (s.flags.called) break; if (s.mode !== 'play') await settle(); await defend(s); await wait(150); } log('lift came', !!s.flags.called, 'caught', s.caught); await shot('11-lift'); await hit('lift', null, 'leave').catch(() => {}); }

  for (let k = 0; k < 80 && !(await pg.locator('.screen.end').count()); k++) await wait(250);
  if (!(await pg.locator('.screen.end').count())) throw new Error('no ending'); await wait(9000); await shot('12-ending'); log('ENDING:', await pg.locator('.screen.end h1').first().textContent()); await click('Back to the title'); await wait(1200); if (await pg.getByRole('button', { name: 'Continue' }).count()) throw new Error('old save still offered');
  log('PASS', ROUTE, TOUCH ? 'touch' : 'keys', `| notes ${notes.length} | errors ${errors.length}`); if (errors.length) process.exitCode = 1;
} catch (e) { const s = await S().catch(() => ({})); log('FAIL', e.message, JSON.stringify(s)); await shot('fail').catch(() => {}); process.exitCode = 1; }
await browser.close();
