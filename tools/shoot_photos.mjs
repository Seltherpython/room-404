// Shoots Noor's photographs inside the running game (needs `npm run dev`), as raw PNGs for tools/grade_photos.py.
// Also used for look checks: node tools/shoot_photos.mjs <outdir> [list.json]
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
const out = process.argv[2] || '.cache/photos', custom = process.argv[3]; mkdirSync(out, { recursive: true });
const LIST = custom ? JSON.parse(readFileSync(custom, 'utf8')) : [
  { n: 'hall', p: [1.2, 4.95, 1.571, 0.02], flash: 1, ghost: [9.4, 5.05], level: 0.4 },
  { n: 'desk', p: [2.05, 2.35, -1.95, 0.16], eye: 1.35, power: 0.35, crt: 1.6 },
  { n: 'kitchen', p: [8.9, 3.5, -2.5, 0.42], eye: 0.75, power: 0.9 },
  { n: 'bed', p: [3.3, 6.2, -0.7, 0.18], power: 0.9 },
  { n: 'mirror', p: [5.35, 7.3, 1.571, -0.02], power: 0.6, eye: 1.6, fov: 0.62 },
  { n: 'last', p: [11.55, 5.05, -1.62, 0.12], flash: 1, power: 0.55, ghost: [7.0, 5.0], level: 0.9 },
];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (!custom) { const st = await b.newPage({ viewport: { width: 1350, height: 960 } }); await st.goto('http://localhost:5173/src/dev/studio.html'); await st.waitForFunction(() => window.studio, null, { timeout: 60000 }); await st.evaluate(() => window.studio()); await st.screenshot({ path: `${out}/jasmine.png`, omitBackground: true }); await st.close(); console.log('jasmine'); }
const pg = await b.newPage({ viewport: { width: +process.env.W || 900, height: +process.env.H || 640 } }); pg.on('pageerror', (e) => console.log(e.message));
await pg.goto(`http://localhost:5173/?q=${process.env.Q || 'high'}`); await pg.waitForSelector('#boot.done', { state: 'attached', timeout: 120000 });
await pg.evaluate(() => { const g = __game, e = g.scene.getEngine(); g.ui.closeAll(); e.stopRenderLoop(); e.setHardwareScalingLevel(1); e.resize(); document.querySelectorAll('#hud, #boot, #screens').forEach((n) => (n.style.display = 'none')); });
for (const s of LIST) {
  await pg.evaluate(async (s) => {
    const g = __game, L = g.world.lights, p = g.player; g.mode = 'shot'; Object.assign(g.state.flags, { power: true, login: !!s.login }); if (s.cabinet) g.world.nodes.cabinet.position.x = 7.28;
    for (const id in g.world.doors) { const d = g.world.doors[id], on = (s.doors || []).includes(id) || d.def.open; d.t = on ? 0.999 : 0.001; d.target = on ? 1 : 0; }
    for (const [k, v] of Object.entries(s.rot || {})) g.world.nodes[k].rotation.y = v;
    p.eye = s.eye || 1.58; p.motion = 0; p.place(...s.p); p.apply(0); g.camera.fov = s.fov || 1.08; g.torch = !!s.flash; g.power = g.powerNow = s.power || 0; g.flicker = 0;
    if (s.ghost) { g.ghost.show(s.ghost[0], s.ghost[1], { fade: 0.01 }); } else { g.ghost.hide(0.01); }
    g.sceneGlow = L.glow = s.glow || 0; if (s.fear !== undefined) g.fear = s.fear;
    for (let k = 0; k < 14; k++) { if (s.bolt) L.lightning = s.bolt; const crt = g.crtT; g.crtT = 0; g.tick(0.02); void crt; g.ghost.update(0.05, p, s.torchOnHer ? 1 : 0, () => {}); if (s.level) g.ghost.tex.level = s.level; if (s.crt) L.crt = s.crt; g.world.cull(p.room); g.scene.render(); if (k === 6) await g.scene.whenReadyAsync(); }
    await new Promise((r) => requestAnimationFrame(r));
  }, s);
  await pg.evaluate(() => { __game.scene.render(); }); await pg.screenshot({ path: `${out}/${s.n}.png`, timeout: 90000 }); console.log(s.n);
}
await b.close();
