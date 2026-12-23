import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Player, clear } from './player.js';
import { Ghost } from './ghost.js';
import { Input } from './input.js';
import { HOTS } from './hots.js';
import { EVIDENCE, ITEMS, LINES, MESSAGES, CORE, ROUTES } from './story.js';
import { newState, has, objective, packed, VERSION, breakerOk } from './rules.js';
import { NAV, ROOMS } from '../world/layout.js';
import { UI } from '../ui/ui.js';
import { $ } from '../ui/dom.js';
import { openPhone } from '../ui/phone.js';
import { titleScreen, pause, ending } from '../ui/menus.js';
import { drawCrt } from '../os/os.js';

const SAVE = 'room404.save', PREFS = 'room404.settings', REACH = 2.15;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } } };
export const DEFAULTS = { master: 0.8, music: 0.7, ambience: 0.8, sfx: 0.9, voice: 0.9, sens: 1, bright: 1, cap: 1, captions: true, story: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, invert: false, quality: 'auto', warned: false };
export const loadSettings = () => ({ ...DEFAULTS, ...(store.get(PREFS) || {}) });

export class Game {
  constructor({ scene, camera, world, post, audio, settings }) {
    Object.assign(this, { scene, camera, world, post, audio, settings });
    this.state = newState(); this.mode = 'title'; this.time = 0; this.unread = 0; this.tweens = []; this.liftT = 0; this.beats = {}; this.torch = true; this.job = null; this.quiet = 12; this.fear = 0; this.power = 0; this.flicker = 0;
    this.player = new Player(camera, world); this.ghost = new Ghost(scene, world);
    this.ghost.onDoor = (d) => { if (this.mode === 'play') this.audio.door(true); };
    this.ui = new UI({ busy: (b) => this._busy(b) });
    this.input = new Input($('view'), (a, d) => this.action(a, d));
    document.body.dataset.input = this.input.device;
    audio.caption = (t) => this.ui.caption(t, 2.2, true);
    this.crtTex = world.mats.get('crt').metadata; this.devTex = world.mats.get('develop').metadata; this.crtT = 0;
    this.photoHall = new Image(); this.photoHall.src = './photos/last.webp';
    this._buttons(); this.applySettings(); this.ray = new Vector3();
  }

  // ── settings and saves ──
  setSetting(k, v) { this.settings[k] = v; store.set(PREFS, this.settings); this.applySettings(); }
  applySettings() {
    const S = this.settings; this.audio.setVol(S); this.input.sens = S.sens; this.input.invert = S.invert; this.player.motion = S.calm ? 0 : 1; this.world.lights.reduceFlash = S.calm; this.post.grain = S.calm ? 0.018 : 0.05; this.ui.captions = S.captions;
    this.scene.imageProcessingConfiguration.exposure = 1.4 * S.bright; document.documentElement.style.setProperty('--cap', S.cap);
  }
  save() { if (this.mode !== 'play' && this.mode !== 'seat') return; const p = this.player; this.state.pos = [p.x, p.z, p.yaw]; store.set(SAVE, this.state); }
  static saved() { const s = store.get(SAVE); return s && s.v === VERSION && s.act > 0 ? s : null; }

  // ── flow ──
  toTitle(done) {
    this.mode = 'title'; if (done) store.del(SAVE); this.input.unlock(); this.ui.closeAll(); this.ghost.hide(0.01); this.liftT = 0; $('lift').hidden = true; $('hud').hidden = true; this.tweens = []; this.job = null; this.ui.ring(0); this.ui.fade(false, 0.4);
    if (done || !Game.saved()) this.state = newState(); this.applyState(); titleScreen(this, !!Game.saved());
  }

  async begin(fresh) {
    await this.ui.fade(true, 0.5);
    const old = fresh ? null : Game.saved(); this.state = old || newState(); this.beats = {}; this.unread = 0; this.ui.badge(0); this.applyState();
    this.mode = 'play'; this.ui.closeAll(); $('hud').hidden = false; this.quiet = 25; this.ghost.timer = 40;
    const p = this.state.pos || [11.1, 4.95, -Math.PI / 2]; this.player.place(...p); this.torch = true; this.player.frozen = false; this.audio.start();
    if (!old) { this.audio.door(false, true); setTimeout(() => this.say(LINES.arrive, 6), 1400); } else this.say(this.state.act >= 3 ? 'Still here. Pack, then get out.' : 'Where was I?');
    store.set(SAVE, this.state); this.ui.fade(false, 1.4); this._busy(false);
  }

  /** Makes the 3D flat match the saved state. */
  applyState() {
    const s = this.state, n = this.world.nodes, f = s.flags;
    n.cabinet.position.x = f.cabinet ? 7.28 : 8.45; this._cabCol();
    n.wallet.setEnabled(!has(s, 'wallet')); n.matches.setEnabled(!has(s, 'matches')); n.camera.setEnabled(!has(s, 'camera')); n.letter.setEnabled(!has(s, 'letterZ')); n.padlock.setEnabled(!f.padlock); n.boards.setEnabled(!f.boards); n.boards.rotation.z = 0;
    n.ice.setEnabled(false); n.flame.setEnabled(false); n.freezer.rotation.y = has(s, 'ice') ? 0.3 : 0; n.medicine.rotation.y = 0; n.wardL.rotation.y = f.wardrobe ? -1.75 : 0; n.wardR.rotation.y = f.wardrobe ? 1.75 : 0; n.wrenchOn.setEnabled(!!f.ladder); n.shutter.scaling.y = f.called ? 0.12 : 1; n.shutter.position.y = f.called ? 1.5 : 0;
    this.dropLadder(f.ladder ? 1 : 0, true);
    for (const id in this.world.doors) { const d = this.world.doors[id]; d.locked = id === 'dDark' ? !f.darkOpen : id === 'dBalcony' ? !f.padlock : !!d.def.locked; d.t = d.target = d.def.open ? 1 : 0; d.node.rotation.y = d.closed + d.sgn * d.t * 1.52; d.collider.on = d.t < 0.45; }
    this.power = f.power ? (s.act >= 3 ? 0.5 : 1) : 0; this.powerNow = this.power; this.syncBreakers(); this.develop(f.tray ? 1 : 0); this.world._cullKey = null;
  }
  syncBreakers() { this.world.lights.rooms = this.state.breakers; }
  _cabCol() { const c = this.world.cabinetCol, x = this.world.nodes.cabinet.position.x; c.x0 = x - 0.57; c.x1 = x + 0.57; }
  dropLadder(t, set) { const n = this.world.nodes; n.ladder.position.y = 0.9 - t * 1.9; n.crank.rotation.z = t * 14; if (!set) this.noise(0.1); }

  _busy(b) { document.body.classList.toggle('inui', b); if (b) this.ui.clearToasts(); this.input.release(); if (b) { this.input.playing = false; this.input.unlock(); } else if (this.mode === 'play') { this.input.playing = true; $('view').focus({ preventScroll: true }); this.input.lock(); } this.audio.pause(b); }

  // ── feedback ──
  say(t, sec) { this.ui.caption(t, sec); }
  message(k, delay = 0) { setTimeout(() => { if (this.mode === 'title' || this.state.said.some((m) => m.text === MESSAGES[k].text)) return; const m = MESSAGES[k]; this.state.said.push(m); this.unread++; this.ui.badge(this.unread); this.audio.buzz(); this.ui.toast(m.from, m.text, 'msg'); this.save(); }, delay * 1000); }
  evidence(id, doc, then) {
    const s = this.state, isNew = !s.ev.includes(id); if (isNew) { s.ev.push(id); this.audio.evidence(); this.save(); this.quiet = Math.max(this.quiet, 8); }
    if (doc && EVIDENCE[id].doc) { this.audio.paper(); this.ui.document(id, { isNew, onclose: () => { then?.(); this._afterEvidence(isNew); } }); } else { if (isNew) this.ui.toast('Evidence', EVIDENCE[id].name); then?.(); }
  }
  _afterEvidence(isNew) { const n = CORE.filter((k) => this.state.ev.includes(k)).length; if (isNew && n === CORE.length && this.state.act === 1) this.say('I have enough. I should write down what happened, on my phone.', 6); if (isNew && n === 3) this.message('hello', 3); }
  take(id) { const s = this.state; if (has(s, id)) return; s.items.push(id); this.audio.pickup(); this.ui.toast(ITEMS[id].pack && s.act >= 3 ? 'Packed' : 'Taken', ITEMS[id].name); this.say(ITEMS[id].text); const n = this.world.nodes[{ letterZ: 'letter' }[id] || id]; if (['wallet', 'matches', 'camera', 'letterZ'].includes(id)) n?.setEnabled(false); this.save(); if (s.act >= 3 && packed(s)) { this.message('packed', 2); this.audio.chime(); } }
  flag(k, save = true) { this.state.flags[k] = true; if (k === 'cabinet') { this._cabCol(); this.say('A door. Somebody hid a door.'); } if (k === 'boards') this.world.nodes.boards.setEnabled(false); if (save) { const r = Object.values(ROUTES).find((q) => q.steps.some((st) => st.flag === k)); if (r) this.ui.toast(r.name, r.steps.find((st) => st.flag === k).text.replace(/ \(.*/, '') + ': done'); this.audio.pickup(); } this.save(); }

  busy(sec, done, each) { this.job = { t: 0, sec, done, each }; this.player.frozen = true; }
  tween(sec, fn, done) { this.tweens.push({ t: 0, sec, fn, done }); }
  swing(node, to, sec) { const n = this.world.nodes[node], a = n.rotation.y; this.tween(sec, (t) => { n.rotation.y = a + (to - a) * t * t * (3 - 2 * t); }); }
  noise(v) { if (this.state.act >= 3 && this.ghost.mode === 'gone') this.ghost.timer = Math.max(4, this.ghost.timer - v * 6); }
  toggleDoor(d, open = !d.target) { d.target = open ? 1 : 0; d.speed = 2.2; this.audio.door(open, d.def.heavy); }

  // ── story beats ──
  powerOn() {
    const s = this.state; this.audio.breaker(true); s.flags.power = true; s.act = 1; this.power = 1; this.flicker = 1.2; this.save(); setTimeout(() => this.say(LINES.lightsOn, 6), 1200); this.beats.hallGlimpse = 'armed'; this.quiet = 22;
  }
  sit(open) {
    const c = this.camera, a = c.position.clone(), r = c.rotation.clone(); let y = r.y; while (y - -Math.PI / 2 > Math.PI) y -= Math.PI * 2; while (y - -Math.PI / 2 < -Math.PI) y += Math.PI * 2;
    this.mode = 'seat'; this.input.playing = false; this.tween(0.75, (t) => { const k = t * t * (3 - 2 * t); c.position.set(a.x + (1.02 - a.x) * k, a.y + (1.03 - a.y) * k, a.z + (1.7 - a.z) * k); c.rotation.set(r.x * (1 - k), y + (-Math.PI / 2 - y) * k, 0); }, open);
  }
  onOSClosed() { if (this.mode !== 'seat') return; this.mode = 'play'; this.player.place(1.35, 1.62, -Math.PI / 2, 0.05); if (this.beats.login === 'armed') { this.beats.login = 'go'; this.ghost.show(3.1, 4.0, { fade: 0.2 }); this.audio.creak(0.12, 0.6); this.ghostRule = { seen: 0.9, near: 1.6, max: 14 }; } }
  onLogin() { this.say('The password is a flower. Of course it is.'); if (this.beats.login !== 'done') this.beats.login = 'armed'; this.message('login', 5); }
  startTransfer() { this.transfer = { p: 0 }; this.audio.chime(); this.say('It says it keeps sending if I walk away.'); }

  beat(k) {
    if (this.beats[k]) return; this.beats[k] = 'done';
    if (k === 'bathMirror') { const g = this.ghost; if (this.mirror) { g.mirrorOnly = true; g.twin.position.set(5.0, 0.01, 7.42); this.mirrorT = 3.2; g.tex.level = 0.7; g.mat.alpha = 0.95; g.twin.rotation.y = Math.PI / 2 + Math.PI; } else { g.show(4.95, 7.4, { fade: 0.1 }); this.ghostRule = { seen: 0.7, near: 0.8, max: 6 }; } this.audio.sting(0.8); this.flicker = 0.5; }
    if (k === 'tray') { this.say('It is this flat. It is tonight. And there is somebody behind me.', 5); this.audio.sting(0.6); this.ghost.show(8.45, 6.15, { fade: 0.2 }); this.ghostRule = { seen: 0.8, near: 1.1, max: 12 }; }
    if (k === 'hallMirror' && this.state.act === 1) { this.ghost.show(this.player.x > 9 ? 7.85 : 3.1, 4.9, { fade: 0.4 }); this.ghostRule = { seen: 0.6, near: 2, max: 9 }; }
  }

  async reveal() {
    const s = this.state, p = this.player; this.mode = 'scene'; this.input.playing = false; this.input.unlock(); p.frozen = true; this.ghost.hide(0.01); this.audio.breaker(false); this.power = this.powerNow = 0; this.torch = false; s.act = 2; this.audio.thunder(0.1);
    await wait(1500); this.audio.whisper(); await wait(1300);
    let at = null, best = 0; for (let k = 0; k < 24; k++) { const a = p.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26; for (const d of [2.4, 1.9, 1.5]) { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (clear(this.world, p.x, p.z, x, z) && free(this.world, x, z) && d > best) { best = d; at = [x, z, a]; } } if (at) break; }
    at ||= [...NAV.nodes[this.ghost.nearestNode(p.x, p.z)], p.yaw]; const yaw0 = p.yaw; let da = Math.atan2(at[0] - p.x, at[1] - p.z) - yaw0; da = Math.atan2(Math.sin(da), Math.cos(da)); const p0 = p.pitch;
    this.tween(0.9, (t) => { p.yaw = yaw0 + da * t; p.pitch = p0 * (1 - t) + 0.08 * t; }); await wait(900);
    this.ghost.show(at[0], at[1], { fade: 1.2 }); this.ghostRule = null; this.audio.sting(1); this.sceneGlow = 1; this.message('reveal', 1.4); this.say('Noor.', 3); await wait(4600);
    this.torch = true; this.ghost.hide(0.25); this.sceneGlow = 0; this.audio.banish(); await wait(700);
    s.act = 3; this.power = 0.5; this.flicker = 1.6; this.audio.breaker(true); this.mode = 'play'; p.frozen = false; this.ghost.timer = 32; this.say('She is still here. I need to pack, and I need a way out.', 6); this.save(); this._busy(false);
  }

  callLift() { this.liftT = 38; this.liftMax = 38; $('lift').hidden = false; this.audio.lift(); this.audio.beep(520); this.say('It is coming. Slowly. I have to wait.'); this.ghost.timer = 6; }

  leave(route) {
    this.mode = 'scene'; this.input.playing = false; this.player.frozen = true; this.state.route = route; this.ghost.hide(0.2); this.liftT = 0; $('lift').hidden = true;
    if (route === 'door') { const d = this.world.doors.dFront; d.locked = false; d.target = 1; d.speed = 0.7; this.audio.door(true, true); } else if (route === 'fire') this.audio.metal(0.5); else this.audio.lift();
    setTimeout(() => this.ui.fade(true, 1.6), 700); setTimeout(() => { this.audio.tune({ bus: 'music', v: 0.07, slow: 1.35 }); store.del(SAVE); $('hud').hidden = true; ending(this, route); this.ui.fade(false, 1.2); }, 3000);
  }

  caught() {
    this.state.caught++; this.audio.scream(); const f = $('face'); f.style.backgroundImage = 'url(./tex/ghost_near.webp)'; this.mode = 'scene'; this.input.playing = false; this.input.release(); this.player.shake = 1;
    f.animate(this.settings.calm ? [{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.08)', offset: 0.12 }, { opacity: 1, transform: 'scale(1.35)', offset: 0.75 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: this.settings.calm ? 1400 : 950, easing: 'ease-out' });
    this.ui.fade(true, 0.6); setTimeout(() => { this.player.place(2.95, 7.0, -2.2, 0.1); this.state.battery = Math.max(18, this.state.battery - 10); this.ghost.timer = this.liftT > 0 ? 12 : 38; this.mode = 'play'; this.player.frozen = false; this.job = null; this.ui.ring(0); this._busy(false); this.ui.fade(false, 1.6); this.say('I am in the bedroom. I still have everything. She held on, and then she let go.', 6); this.message('chase', 4); this.save(); }, 2300);
  }

  _ghostEvent(e) {
    if (e === 'banished') { this.audio.banish(); this.ghost.timer = (this.liftT > 0 ? 11 : 34) + Math.random() * 16; this.say(this.beats.firstBanish ? 'The light holds her back.' : 'The light. She backs away from the light.'); this.beats.firstBanish = 'done'; }
    if (e === 'lost') this.ghost.timer = 26 + Math.random() * 14;
    if (e === 'caught') this.caught();
  }

  _director(dt) {
    const s = this.state, g = this.ghost, p = this.player; this.quiet -= dt;
    // Scripted glimpses end when she has been seen, or approached
    if (g.mode === 'stand' && this.ghostRule) { const r = this.ghostRule; if (g.seen > 0 && !this._stung) { this._stung = true; this.audio.sting(0.45); this.flicker = Math.max(this.flicker, 0.7); } if (g.seen > r.seen || g.distance < r.near || g.life > r.max) { g.hide(0.3); this._stung = false; if (g.seen > 0) this.audio.banish(); this.quiet = 25; } }
    if (s.act === 1) {
      if (this.beats.hallGlimpse === 'armed' && (p.room === 'kitchen' || p.room === 'living')) { const arch = p.room === 'living'; if (arch || this.world.doors.dKitchen.t > 0.5) { this.beats.hallGlimpse = 'done'; arch ? g.show(3.1, 4.9, { fade: 0.5 }) : g.show(7.85, 5.0, { fade: 0.5 }); this.ghostRule = { seen: 1.3, near: 1.5, max: 20 }; } }
      if (p.room === 'darkroom' && !this.beats.dark) { this.beats.dark = 'done'; this.message('dark', 2); this.audio.tune({ bars: 6, v: 0.035, slow: 1.3 }); }
      if (this.quiet <= 0 && g.mode === 'gone') { this.quiet = 34 + Math.random() * 30; this._ambient(); }
    }
    if (s.act >= 3 && g.mode === 'gone' && !g.mirrorOnly) {
      g.timer -= dt;
      if (g.timer <= 0) {
        if (this.settings.story) { const k = g.spawnPoint(p.x, p.z); if (k) { g.show(...NAV.nodes[k]); this.ghostRule = { seen: 1.4, near: 2, max: 16 }; } g.timer = 45; return; }
        const k = g.spawnPoint(p.x, p.z); if (!k) { g.timer = 3; return; }
        const n = NAV.nodes[k]; g.speed = this.liftT > 0 ? 1.05 : packed(s) ? 0.95 : 0.8; g.need = 1.35 + Math.min(1, s.items.length * 0.02); g.show(n[0], n[1], { fade: 0.8, chase: true }); this.flicker = 0.8; const dx = n[0] - p.x, dz = n[1] - p.z; this.audio.whisper(Math.sign(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) * 0.8); if (!this.beats.firstChase) { this.beats.firstChase = 'done'; this.say('She is coming. Keep the torch on her.', 5); }
      }
    }
  }
  _ambient() {
    const p = this.player, pan = Math.random() < 0.5 ? -0.8 : 0.8, k = ['knock', 'door', 'dip', 'thunder', 'whisper', 'steps', 'tune'][Math.floor(Math.random() * 7)];
    if (k === 'door') { const d = ['dBedroom', 'dBath', 'dEnsuite', 'dKitchen', 'dUtility'].map((i) => this.world.doors[i]).filter((q) => Math.hypot((q.collider.x0 + q.collider.x1) / 2 - p.x, (q.collider.z0 + q.collider.z1) / 2 - p.z) > 1.8); const q = d[Math.floor(Math.random() * d.length)]; if (q) { q.target = q.target ? 0 : 1; q.speed = 0.5; this.audio.creak(0.16, pan); this.ui.caption('A door moves by itself', 2.4, true); return; } }
    if (k === 'dip') { this.flicker = 1.1; this.audio.tone(100, { d: 0.6, v: 0.08, type: 'sawtooth' }); } else if (k === 'thunder') this.lightning(); else if (k === 'whisper') this.audio.whisper(pan); else if (k === 'tune') { this.audio.tune({ bars: 5, v: 0.03, slow: 1.2, broken: true }); this.ui.caption('A music box, a few rooms away', 2.6, true); } else if (k === 'steps') { for (let i = 0; i < 5; i++) setTimeout(() => this.audio.foot('hall', false), i * 620); this.ui.caption('Footsteps in another room', 2.6, true); } else this.audio.knock(pan);
  }
  lightning() { this.world.lights.lightning = 1; this.audio.thunder(0.7 + Math.random()); }
  develop(t) { const im = this.photoHall; this.devTex.redraw((g, w, h) => { g.fillStyle = '#d6cfc0'; g.fillRect(0, 0, w, h); if (t > 0 && im.complete && im.naturalWidth) { g.globalAlpha = Math.min(1, t * t); g.drawImage(im, 0, 0, w, h); g.globalAlpha = 1; } }); }

  // ── input actions ──
  action(a, d) {
    if (a === 'device') { $('hud').classList.toggle('moved', false); return; }
    if (a === 'cursorClick') { const c = this.cur, on = c && document.elementFromPoint(c.x, c.y)?.closest('button, a, input'), el = on || (this.curMoved ? null : document.activeElement?.closest?.('#screens button, #screens a')); el?.focus?.(); el?.click?.(); return; }
    if (a === 'uiKey') return;
    if (this.ui.busy) { if (a === 'back' || (a === 'pause' && !d?.key) || (a === 'phone' && $('screens').lastChild?.classList.contains('phonewrap'))) { this.audio.click(); this.ui.back(); } return; }
    if (this.mode !== 'play') return;
    if (a === 'pause' || a === 'back' || a === 'unlocked') { pause(this); return; }
    if (a === 'phone') { openPhone(this); return; }
    if (this.job) return;
    if (a === 'torch') { this.torch = !this.torch; this.audio.click('sfx'); return; }
    if (a === 'interact') this.use(this.target);
    if (a === 'tap') this.use(this._pickAt(d.x, d.y) || (this.input.device === 'touch' ? null : this.target));
  }
  use(h) { if (!h || this.job) return; h.def.use(this); this._scan = 0; }
  _buttons() { const on = (id, f) => $(id).addEventListener('click', (e) => { e.preventDefault(); if (this.mode === 'play' && !this.ui.busy) f(); }); on('btnUse', () => this.action('interact')); on('btnTorch', () => this.action('torch')); on('phoneBtn', () => this.action('phone')); on('pauseBtn', () => pause(this)); document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.ui.busy) pause(this); }); }

  // ── finding what the player points at ──
  _box(h) {
    if (h.door && h.door.t > 0.1) { const d = h.door, a = d.node.rotation.y, c = Math.cos(a), s = Math.sin(a), n = d.node.position; return { x: n.x + c * 0.43, y: 1.05, z: n.z - s * 0.43, hx: Math.abs(c) * 0.42 + 0.07, hy: 0.85, hz: Math.abs(s) * 0.42 + 0.07 }; }
    if (h.node) return { x: h.x + h.node.position.x, y: h.y + h.node.position.y, z: h.z + h.node.position.z, hx: h.hx, hy: h.hy, hz: h.hz };
    return h;
  }
  _usable() {
    const p = this.player, e = this.camera.position, out = [];
    for (const [id, h] of this.world.hots) {
      const b = this._box(h), dx = Math.max(Math.abs(b.x - e.x) - b.hx, 0), dz = Math.max(Math.abs(b.z - e.z) - b.hz, 0); if (Math.hypot(dx, dz) > REACH) continue;
      const def = HOTS[id]; if (!def) continue; const label = def.label(this); if (!label) continue;
      const tx = Math.max(b.x - b.hx, Math.min(p.x, b.x + b.hx)), tz = Math.max(b.z - b.hz, Math.min(p.z, b.z + b.hz)); if (!clear(this.world, p.x, p.z, (tx + b.x) / 2, (tz + b.z) / 2, h.door?.collider)) continue;
      out.push({ id, def, label, b, door: !!h.door });
    }
    return out;
  }
  _cast(o, d, list, grow = 0.045) {
    let best = null, bt = 1e9;
    for (const h of list) { const b = h.b, g = h.door ? 0 : grow; let t0 = 0, t1 = REACH + 0.55, ok = true; for (const [oo, dd, c, hh] of [[o.x, d.x, b.x, b.hx + g], [o.y, d.y, b.y, b.hy + g], [o.z, d.z, b.z, b.hz + g]]) { if (Math.abs(dd) < 1e-6) { if (Math.abs(oo - c) > hh) { ok = false; break; } continue; } let a = (c - hh - oo) / dd, z = (c + hh - oo) / dd; if (a > z) [a, z] = [z, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, z); if (t0 > t1) { ok = false; break; } } const w = t0 + (h.door ? 0.35 : 0) + Math.min(0.3, b.hx * b.hy * b.hz * 2); if (ok && w < bt) { bt = w; best = h; } }
    return best;
  }
  _near(o, d, list, cos) { let best = null, bs = cos; for (const h of list) { if (h.door) continue; const x = h.b.x - o.x, y = h.b.y - o.y, z = h.b.z - o.z, l = Math.hypot(x, y, z) || 1, c = (x * d.x + y * d.y + z * d.z) / l; if (c > bs) { bs = c; best = h; } } return best; }
  _pickAt(x, y) { const c = $('view').getBoundingClientRect(), r = this.scene.createPickingRay(((x - c.left) / c.width) * this.scene.getEngine().getRenderWidth() * 1, ((y - c.top) / c.height) * this.scene.getEngine().getRenderHeight(), Matrix.Identity(), this.camera); const L = this._usable(); return this._cast(r.origin, r.direction, L, 0.09) || this._near(r.origin, r.direction, L, 0.985); }

  _targets(dt) {
    this._scan = (this._scan || 0) - dt; if (this._scan > 0) return; this._scan = 0.09;
    if (this.mode !== 'play' || this.ui.busy || this.job) { this.target = null; this.ui.prompt('', false, this.input.device); this.ui.markers([]); return; }
    const L = this._usable(), o = this.camera.position, d = this.player.fwd; this.target = this._cast(o, d, L) || this._near(o, d, L, this.input.device === 'keys' ? 0.985 : 0.965);
    this.ui.prompt(this.target?.label || '', !!this.target, this.input.device);
    const E = this.scene.getEngine(), vp = this.camera.viewport.toGlobal(E.getRenderWidth(), E.getRenderHeight()), r = $('view').clientWidth / E.getRenderWidth(), marks = [];
    for (const h of L) { if (h.door && h !== this.target) continue; this.ray.set(h.b.x, h.door ? 1.02 : h.b.y, h.b.z); const v = Vector3.Project(this.ray, Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), vp); if (v.z > 0 && v.z < 1 && v.x > 0 && v.y > 0 && v.x < vp.width && v.y < vp.height) marks.push({ x: v.x * r, y: v.y * r, sel: h === this.target }); }
    this.ui.markers(marks.sort((a, b) => b.sel - a.sel));
  }

  // ── frame ──
  tick(dt) {
    this.time += dt; const s = this.state, L = this.world.lights, p = this.player, g = this.ghost, playing = this.mode === 'play' && !this.ui.busy;
    this.input.poll(dt); this._cursor(dt); if (!this.ui.busy) this.ui.tick(dt);
    for (const t of [...this.tweens]) { t.t += dt / t.sec; t.fn(Math.min(1, t.t)); if (t.t >= 1) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done?.(); } }
    if (this.mode === 'title') this._titleCam(); else if (playing) {
      s.seconds += dt; const mv = this.input.vector(); if ((mv.x || mv.y) && !this._moved) { this._moved = true; $('hud').classList.add('moved'); }
      p.update(dt, mv, this.input.takeLook(), (r, run) => { this.audio.foot(r, run); if (run) this.noise(0.05); });
      if (this.torch) s.battery = Math.max(0, s.battery - dt * 0.16);
      if (this.job) { const j = this.job; j.t += dt / j.sec; j.each?.(Math.min(1, j.t)); this.ui.ring(Math.min(1, j.t)); if (j.t >= 1) { this.job = null; p.frozen = false; this.ui.ring(0); j.done?.(); } }
      this._director(dt); this._lift(dt); this._thunder = (this._thunder ?? 18) - dt; if (this._thunder < 0) { this._thunder = 28 + Math.random() * 40; this.lightning(); }
    } else if (this.mode === 'scene') p.apply(dt);
    if (this.mode === 'seat' || this.ui.busy) this.input.takeLook();
    if (this.transfer) this._transfer(dt);
    if (playing || this.mode === 'scene') g.update(dt, p, this.torch && s.battery > 0 ? 1 : 0, (e) => this._ghostEvent(e));
    if (this.mirrorT > 0) { this.mirrorT -= dt; if (this.mirrorT <= 0) g.mirrorOnly = false; g._sway(g.twin, 0); }

    // Fear drives picture and sound together
    const near = g.alpha > 0.1 && g.mode !== 'fading' ? Math.max(0, 1 - g.distance / 8) * (g.mode === 'walk' ? 1 : 0.5) : 0;
    this.fear += ((playing || this.mode === 'scene' ? near : 0) - this.fear) * Math.min(1, dt * 2.2); const P = this.post; P.time = this.time; P.fear = this.settings.calm ? this.fear * 0.4 : this.fear; P.glitch = this.settings.calm ? 0 : Math.max(0, this.fear - 0.62) * 1.6;
    this.audio.update(dt, { fear: this.fear, near: g.mode === 'walk' ? near : 0, power: this.powerNow, room: p.room, outside: p.room === 'balcony', running: playing && p.speed > 2.4 });

    this.powerNow += ((this.mode === 'title' ? 1 : this.power) - this.powerNow) * Math.min(1, dt * 5); this.flicker = Math.max(0, this.flicker - dt);
    L.power = this.powerNow * (this.flicker > 0 && !this.settings.calm ? (Math.sin(this.time * 47) + Math.sin(this.time * 29) > -0.2 ? 1 : 0.22) : 1); L.dread = g.mode === 'walk' ? near * 0.8 : 0;
    L.crt = this.mode === 'title' || s.flags.power ? 1 : 0; L.safe = s.flags.power || this.mode === 'title' ? 1 : 0.35; L.flashOn = this.torch && this.mode !== 'title'; L.flashLevel = s.battery > 0 ? (s.battery < 10 && Math.sin(this.time * 21) > 0.7 && !this.settings.calm ? 0.35 : 1) : 0.12; L.glow += ((this.sceneGlow || 0) - L.glow) * Math.min(1, dt * 1.6); g.glow = L.glow;
    this.crtT -= dt; if (this.crtT <= 0 && (p.room === 'living' || this.mode === 'title' || p.room === 'hall')) { this.crtT = 0.5; this.crtTex.redraw((c, w, h) => { if (L.crt) drawCrt(c, w, h, s, this.time); else { c.fillStyle = '#040505'; c.fillRect(0, 0, w, h); } }); }
    this.world.update(dt, this.time); this.world.nodes.fan.rotation.y = (this.time * (s.flags.power ? 0.5 : 0.08)) % 6.28318;
    this.world.cull(this.mode === 'title' ? 'living' : p.room);
    this._targets(dt); if (this.mode !== 'title') { this.ui.objective(objective(s)); this.ui.battery(s.battery, this.torch); }
  }

  _transfer(dt) {
    const t = this.transfer, s = this.state; t.stall = s.battery < 4; if (t.stall || this.mode === 'title') { if (this.mode === 'title') this.transfer = null; return; }
    t.p += dt / 16; s.battery = Math.max(2, s.battery - (dt / 16) * 6); if (t.p >= 1) { this.transfer = null; this.take('portfolio'); this.audio.chime(); }
  }
  _lift(dt) {
    if (this.liftT <= 0) return; this.liftT -= dt; const n = 1 - this.liftT / this.liftMax, f = Math.min(4, Math.floor(n * 4.2)), el = $('lift'); if (this._f !== f) { this._f = f; el.replaceChildren(...['G', '1', '2', '3', '4'].flatMap((x, k) => { const e = document.createElement(k === f ? 'b' : 'span'); e.textContent = x; return [e]; })); this.audio.beep(440 + f * 40); }
    if (this.liftT <= 0) { this.liftT = 0; el.hidden = true; this.state.flags.called = true; this.audio.metal(0.5); this.audio.beep(880); const m = this.world.nodes.shutter; this.tween(1.4, (t) => { m.scaling.y = 1 - 0.88 * t; m.position.y = 1.5 * t; }); this.say('It is here.'); this.save(); }
  }
  _titleCam() { const t = this.time * 0.05, c = this.camera; c.position.set(3.35 + Math.sin(t) * 0.22, 1.42 + Math.sin(t * 1.7) * 0.04, 3.35 + Math.cos(t * 0.8) * 0.15); c.rotation.set(0.07, 3.62 + Math.sin(t * 0.9) * 0.05, 0); }
  _cursor(dt) {
    const el = $('cursor'), c = this.input.cursor, on = this.input.device === 'pad' && !this.input.playing && (this.ui.busy || this.mode === 'title'); el.classList.toggle('on', on); if (!on) { this.cur = null; this.curMoved = false; return; }
    this.cur ||= { x: innerWidth / 2, y: innerHeight * 0.6 }; if (c) { if (c.x || c.y) this.curMoved = true; this.cur.x = Math.max(4, Math.min(innerWidth - 4, this.cur.x + c.x * 760 * dt)); this.cur.y = Math.max(4, Math.min(innerHeight - 4, this.cur.y + c.y * 760 * dt)); if (c.scroll) { let e = document.elementFromPoint(this.cur.x, this.cur.y); while (e && e.scrollHeight <= e.clientHeight + 2) e = e.parentElement; e?.scrollBy(0, c.scroll * 900 * dt); } }
    el.style.left = this.cur.x + 'px'; el.style.top = this.cur.y + 'px';
  }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const free = (w, x, z) => { for (const c of w.colliders) if (c.on && x > c.x0 - 0.25 && x < c.x1 + 0.25 && z > c.z0 - 0.25 && z < c.z1 + 0.25) return false; return Object.values(ROOMS).some((r) => x > r.x0 + 0.3 && x < r.x1 - 0.3 && z > r.z0 + 0.3 && z < r.z1 - 0.3); };
