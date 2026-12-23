// What every interactive object says and does. label() returning null means "nothing to do here now".
import { LINES, ITEMS } from './story.js';
import { has, needsMet, missing, packLeft, breakerOk, canLeave } from './rules.js';
import * as tasks from '../ui/tasks.js';
import { openOS } from '../os/os.js';

const nice = { dKitchen: 'kitchen', dUtility: 'utility room', dBedroom: 'bedroom', dBath: 'bathroom', dEnsuite: 'bathroom', dDark: 'hidden room', dFront: 'front', dBalcony: 'balcony' };
const item = (id, verb, extra) => ({ label: (g) => (has(g.state, id) ? null : verb), use: (g) => { extra?.(g); g.take(id); } });
const proof = (id, verb) => ({ label: (g) => (g.state.ev.includes(id) ? null : verb), use: (g) => g.evidence(id, true) });

function tryLeave(g, route) {
  const s = g.state;
  if (canLeave(s, route)) return g.leave(route);
  if (s.act < 3) return g.say(LINES.notYet);
  const left = packLeft(s); g.say(LINES.notPacked); g.ui.toast('Still to pack', left.map((k) => ITEMS[k].name).join('\n')); g.audio.rattle();
}

export const HOTS = {
  mail: { label: (g) => (has(g.state, 'mailZ') ? null : 'Go through the mail'), use: (g) => { g.audio.paper(); g.evidence('mail', true, () => g.take('mailZ')); } },
  hallMirror: { label: () => 'Look in the mirror', use: (g) => { g.say(LINES.mirror); g.beat('hallMirror'); } },
  intercom: { label: () => 'Press the intercom', use: (g) => { g.audio.beep(300); g.audio.noise({ a: 0.1, d: 1.6, v: 0.1, f: 1800 }); setTimeout(() => g.audio.whisper(), 900); g.say(LINES.intercom); } },
  boxes: item('backpack', 'Open your moving box'),
  box2: item('charger', 'Open your moving box'),
  cabinet: { label: (g) => (g.state.flags.cabinet ? null : 'Push the cabinet aside'), use: (g) => { g.audio.drag(); g.busy(1.9, () => g.flag('cabinet'), (t) => { g.world.nodes.cabinet.position.x = 8.45 - 1.17 * t; }); } },

  crt: { label: (g) => (g.state.flags.power ? 'Use the computer' : 'Look at the computer'), use: (g) => { if (!g.state.flags.power) return g.say('Dead. It needs power, like everything else in here.'); g.sit(() => openOS(g)); } },
  sticky: { label: (g) => (g.state.flags.login ? null : 'Read the note'), use: (g) => { g.audio.paper(); g.say(LINES.sticky); } },
  ups: { label: () => 'Charge your phone', use: (g) => { if (!has(g.state, 'charger')) return g.say(LINES.upsNo); if (g.state.battery > 97) return g.say(LINES.upsFull); g.audio.beep(700); const from = g.state.battery; g.busy(3.2, () => { g.state.battery = 100; g.audio.beep(1040); g.save(); }, (t) => { g.state.battery = from + (100 - from) * t; }); } },
  radio: { label: () => 'Turn on the radio', use: (g) => { g.audio.click('sfx'); g.audio.tune({ bars: 8, v: 0.05, broken: true }); g.say(LINES.radio); } },
  machine: { label: (g) => (g.state.ev.includes('machine') ? 'Play the message again' : 'Play the message'), use: (g) => { g.audio.beep(880); g.audio.phoneVoice(6); g.evidence('machine', true); } },
  clock: { label: (g) => (!g.state.ev.includes('clock') ? 'Look at the clock' : has(g.state, 'spring') ? null : 'Take the clock apart'), use: (g) => { if (!g.state.ev.includes('clock')) return g.evidence('clock', true); if (!has(g.state, 'screwdriver')) return g.say(LINES.clockNo); g.audio.metal(0.2); g.busy(2, () => g.take('spring')); } },
  wallet: item('wallet', 'Take your wallet'),

  undersink: item('oil', 'Look under the sink', (g) => g.audio.door(true)),
  drawer: proof('agreement', 'Open the drawer'),
  calendar: proof('calendar', 'Look at the calendar'),
  freezer: { label: (g) => (has(g.state, 'ice') ? null : 'Open the freezer'), use: (g) => { g.audio.door(true); g.swing('freezer', -1.5, 0.6); setTimeout(() => g.take('ice'), 500); } },
  stove: { label: (g) => (has(g.state, 'brassKey') ? null : has(g.state, 'ice') && has(g.state, 'matches') ? 'Melt the ice' : 'Look at the stove'), use: (g) => {
    const s = g.state; if (!needsMet(s, ['ice', 'matches'])) return g.say(has(s, 'ice') ? LINES.stoveNoMatches : has(s, 'matches') ? LINES.stoveNoIce : LINES.stoveNo);
    const n = g.world.nodes; n.ice.setEnabled(true); n.flame.setEnabled(true); g.audio.fire(); g.audio.water(); g.busy(3.6, () => { g.take('brassKey'); setTimeout(() => { n.flame.setEnabled(false); n.ice.setEnabled(false); }, 600); }, (t) => { n.flame.scaling.y = 0.9 + 0.3 * Math.sin(t * 90); }); } },

  toolbox: item('screwdriver', 'Open the toolbox', (g) => g.audio.metal(0.2)),
  nameplate: proof('nameplate', 'Pick up the brass plate'),
  invoice: proof('invoice', 'Read the invoice'),
  breaker: { label: (g) => (!g.state.flags.power ? 'Throw the main breaker' : g.state.flags.fused ? 'Open the breaker board' : has(g.state, 'fuse') ? 'Fit the fuse' : 'Look at the breaker panel'), use: (g) => {
    const s = g.state; if (!s.flags.power) return g.powerOn();
    if (s.flags.fused) return tasks.breaker(g, (ok) => { g.state.flags.balanced = ok; g.syncBreakers(); g.save(); });
    if (has(s, 'fuse')) { g.audio.metal(0.2); return g.busy(1.8, () => { g.flag('fused'); g.audio.breaker(true); g.say('The slot marked SERVICE LIFT lights up. The board is overloaded now.'); }); }
    g.say('Everything is on. One slot is empty. The label says SERVICE LIFT, 30 A.'); } },
  lift: { label: (g) => { const f = g.state.flags; return !f.boards ? 'Pry off the boards' : f.called ? 'Get in the lift' : g.liftT > 0 ? null : 'Call the lift'; }, use: (g) => {
    const s = g.state, f = s.flags;
    if (!f.boards) { if (!has(s, 'crowbar')) return g.say(LINES.boards); g.audio.wood(); setTimeout(() => g.audio.wood(), 900); setTimeout(() => g.audio.wood(), 1800); return g.busy(2.6, () => g.flag('boards'), (t) => { g.world.nodes.boards.rotation.z = Math.sin(t * 20) * 0.02 * t; }); }
    if (f.called) return tryLeave(g, 'lift');
    if (!f.fused) { g.audio.click('sfx'); return g.say(LINES.liftDead); }
    if (!breakerOk(s)) { g.audio.click('sfx'); return g.say(LINES.liftUnbalanced); }
    if (s.act < 3) return g.say(LINES.notYet);
    if (packLeft(s).length) return tryLeave(g, 'lift');
    g.callLift(); } },

  firstPhoto: proof('firstPhoto', 'Pick up the framed photo'),
  nightstand: proof('clipping', 'Open the nightstand'),
  underbed: item('crowbar', 'Reach under the bed'),
  wardrobe: { label: (g) => (g.state.flags.wardrobe ? null : 'Open the wardrobe'), use: (g) => { g.audio.door(true); g.swing('wardL', 1.35, 0.9); g.swing('wardR', -1.35, 0.9); g.flag('wardrobe', false); g.say(LINES.wardrobe); } },
  matches: item('matches', 'Take the matches'),

  medicine: { label: (g) => (has(g.state, 'darkKey') ? 'Look in the mirror' : 'Look behind the mirror'), use: (g) => { if (has(g.state, 'darkKey')) return g.say(LINES.mirror); g.audio.door(true); g.swing('medicine', -1.2, 0.7); setTimeout(() => { g.take('darkKey'); setTimeout(() => { g.swing('medicine', 0, 0.8); g.beat('bathMirror'); }, 1500); }, 700); } },
  pipes: item('wrench', 'Take the pipe wrench', (g) => g.audio.metal(0.3)),

  enlarger: { label: (g) => (has(g.state, 'fuse') ? null : 'Take the fuse from the enlarger'), use: (g) => { g.audio.metal(0.2); g.busy(1.2, () => g.take('fuse')); } },
  tray: { label: (g) => (g.state.flags.tray ? null : 'Watch the photograph develop'), use: (g) => { g.say(LINES.tray); g.audio.water(); g.busy(4.2, () => { g.flag('tray', false); g.beat('tray'); }, (t) => g.develop(t)); } },
  letter: { label: (g) => (has(g.state, 'letterZ') ? null : 'Read the letter'), use: (g) => { g.audio.paper(); g.evidence('letter', true, () => g.take('letterZ')); } },
  camera: item('camera', 'Take her camera', (g) => g.audio.shutter()),
  photoWall: proof('photoWall', 'Look at the photographs'),

  jasmine: { label: () => 'Look at the plant', use: (g) => g.say(LINES.jasmine) },
  ladder: { label: (g) => { const f = g.state.flags; return f.ladder ? 'Climb down' : f.oiled ? 'Crank the ladder' : 'Free the ladder latch'; }, use: (g) => {
    const s = g.state, f = s.flags;
    if (f.ladder) return tryLeave(g, 'fire');
    if (!f.oiled) { if (!has(s, 'oil')) { g.audio.rattle(); return g.say(LINES.ladderStuck); } return g.busy(1.8, () => { g.flag('oiled'); g.audio.creak(0.12); }); }
    if (!has(s, 'wrench')) return g.say(LINES.ladderNoWrench);
    g.world.nodes.wrenchOn.setEnabled(true); tasks.crank(g, (t) => g.dropLadder(t), () => { g.flag('ladder'); g.audio.metal(0.5); g.audio.thunder(0.2); }); } },
};

for (const id in nice) HOTS[id] = {
  label: (g) => {
    const d = g.world.doors[id], s = g.state;
    if (id === 'dDark' && !s.flags.cabinet) return null;
    if (id === 'dFront') return s.flags.lockFixed ? 'Leave the flat' : needsMet(s, ['brassKey', 'spring', 'screwdriver']) ? 'Rebuild the lock' : 'Try the front door';
    if (id === 'dBalcony' && d.locked) return 'Look at the padlock';
    if (id === 'dDark' && d.locked) return has(s, 'darkKey') ? 'Unlock the hidden door' : 'Try the hidden door';
    return `${d.target ? 'Close' : 'Open'} the ${nice[id]} door`;
  },
  use: (g) => {
    const d = g.world.doors[id], s = g.state;
    if (id === 'dFront') {
      if (s.flags.lockFixed) return tryLeave(g, 'door');
      if (needsMet(s, ['brassKey', 'spring', 'screwdriver'])) return tasks.lock(g, () => { g.flag('lockFixed'); g.say(s.act < 3 ? 'It works. I could go now. But I want to know who she was.' : 'It turns.'); });
      g.audio.rattle(); g.say(s.act === 0 ? LINES.frontLocked : LINES.frontEarly); const m = missing(s, ['brassKey', 'spring', 'screwdriver']); if (s.act > 0) g.ui.toast('To rebuild the lock', m.map((k) => ITEMS[k].name).join('\n')); return;
    }
    if (id === 'dBalcony' && d.locked) return tasks.padlock(g, () => { g.flag('padlock'); g.world.nodes.padlock.setEnabled(false); d.locked = false; g.toggleDoor(d, true); });
    if (id === 'dDark' && d.locked) { if (!has(s, 'darkKey')) { g.audio.rattle(); return g.say(LINES.darkLocked); } g.audio.metal(0.25); d.locked = false; g.flag('darkOpen', false); return g.toggleDoor(d, true); }
    g.toggleDoor(d);
  },
};
