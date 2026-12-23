// Bakes contact shading into public/bake/. Usage: npm run dev, then CHROME_PATH=... node tools/bake.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.error(e));
await p.goto(`${process.env.BASE_URL || 'http://localhost:5173'}/viewer.html?nobake&q=low`);
await p.waitForFunction(() => window.ready);
const t = Date.now(), r = await p.evaluate(() => window.bake());
fs.mkdirSync('public/bake', { recursive: true });
for (const id in r.maps) fs.writeFileSync(`public/bake/${id}.webp`, Buffer.from(r.maps[id].split(',')[1], 'base64'));
fs.writeFileSync('public/bake/ao.bin', Buffer.from(r.ao, 'base64'));
fs.writeFileSync('public/bake/ao.json', JSON.stringify(r.index));
console.log(`baked ${Object.keys(r.maps).length} rooms, ${r.index.length} meshes in ${Date.now() - t} ms`);
await b.close();
