// Opens every hands-on panel on small screens and checks each button can really be tapped: on screen, uncovered, at least 40 px.
// CHROME_PATH=/path/to/chrome node tests/panels.mjs   (needs npm run dev)
import { chromium } from 'playwright-core';
const URL_ = process.env.URL || 'http://localhost:5173/', SIZES = [[740, 360], [667, 375], [568, 320], [568, 256], [480, 270], [390, 844], [320, 568], [1024, 600]], SHOTS = process.env.SHOTS; let bad = 0;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ hasTouch: true, isMobile: true, viewport: { width: 740, height: 360 } })).newPage(); await pg.goto(`${URL_}?q=low`); await pg.waitForSelector('#boot.done', { state: 'attached', timeout: 90000 });
for (const [w, h] of SIZES) { await pg.setViewportSize({ width: w, height: h });
  for (const name of ['padlock', 'lock', 'breaker', 'crank']) {
    const faults = await pg.evaluate(async (name) => { const m = await import('/src/ui/tasks.js'), g = __game; g.ui.closeAll(); m[name](g, () => {}, () => {}); await new Promise((r) => setTimeout(r, 700));
      const s = [...document.querySelectorAll('.screen.task')].pop(), out = []; for (const e of s.querySelectorAll('button')) { const r = e.getBoundingClientRect(), n = e.getAttribute('aria-label') || e.textContent; if (Math.min(r.width, r.height) < 40) out.push(`${n}: ${Math.round(r.width)}×${Math.round(r.height)}`); for (const [u, v] of [[0.5, 0.5], [0.5, 0.12], [0.5, 0.88]]) { const t = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); if (!e.contains(t)) { out.push(`${n}: covered or off screen at ${v}`); break; } } } const hint = s.querySelector('.hint'), m2 = s.querySelector('.menu').getBoundingClientRect(); if (hint.getBoundingClientRect().bottom > m2.top + 12) out.push('hint covered'); return out; }, name);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/panel-${w}x${h}-${name}.png` }); if (faults.length) { bad++; console.log(`FAIL ${w}×${h} ${name}: ${faults.join('; ')}`); }
  } }
console.log(bad ? `${bad} of ${SIZES.length * 4} panels at fault` : `PASS ${SIZES.length * 4} panels`); process.exitCode = bad ? 1 : 0; await b.close();
