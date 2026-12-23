// Furniture and set dressing. Positions are world metres; see layout.js for the plan.
import { Builder, movable, rnd, reseed } from './kit.js';

const PI = Math.PI;
const WOOD = '#ffffff', DARKWOOD = '#a08d82';

const paperLines = (g, x, y, w, n, step, col = '#4a463e') => {
  g.strokeStyle = col; g.lineWidth = 1.4;
  for (let k = 0; k < n; k++) { g.beginPath(); g.moveTo(x, y + k * step); g.lineTo(x + w * (0.62 + rnd() * 0.38), y + k * step); g.stroke(); }
};

function frame(B, { x, y, z, w, h, face, m, c = '#6b5140', tilt = 0 }) {
  // face: 'S' looks south (-z) etc. The picture sits just in front of the backing.
  const ry = { S: 0, N: PI, E: -PI / 2, W: PI / 2 }[face];
  const n = { S: [0, -1], N: [0, 1], E: [1, 0], W: [-1, 0] }[face];
  const t = 0.022;
  const rot = { ry, rz: tilt };
  const off = (dx, dy, dz) => {
    const ca = Math.cos(tilt), sa = Math.sin(tilt), lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
    const cr = Math.cos(ry), sr = Math.sin(ry);
    return { x: x + lx * cr + dz * sr, y: y + ly, z: z - lx * sr + dz * cr };
  };
  const bar = (dx, dy, bw, bh) => { const p = off(dx, dy, -0.012); B.box({ w: bw, h: bh, d: 0.026, x: p.x, y: p.y - bh / 2, z: p.z, ...rot, m: 'wood', c, ao: false }); };
  bar(0, h / 2, w + t * 2, t); bar(0, -h / 2, w + t * 2, t); bar(-w / 2, 0, t, h); bar(w / 2, 0, t, h);
  const p = off(0, 0, -0.008);
  B.quad({ w, h, x: p.x, y: p.y, z: p.z, ...rot, m });
  return n;
}

function books(B, { x, y, z, len, axis = 'x', max = 0.23, depth = 0.16, face = 1 }) {
  const cols = ['#5a2b26', '#2f3f4b', '#6d5a34', '#39432f', '#7a7060', '#43303f', '#8a8372', '#25282c', '#74442c'];
  let t = 0;
  while (t < len - 0.03) {
    if (rnd() < 0.08) { t += 0.05 + rnd() * 0.05; continue; }
    const w = 0.018 + rnd() * 0.03, h = max * (0.68 + rnd() * 0.32), d = depth * (0.8 + rnd() * 0.2), lean = rnd() < 0.09 ? 0.16 : 0;
    const c = cols[Math.floor(rnd() * cols.length)];
    if (axis === 'x') B.box({ w, h, d, x: x + t + w / 2, y, z: z + face * d / 2, rz: lean, m: 'paper', c, b: 0.003, ao: false });
    else B.box({ w: d, h, d: w, x: x + face * d / 2, y, z: z + t + w / 2, rx: lean, m: 'paper', c, b: 0.003, ao: false });
    t += w + 0.002 + lean * 0.12;
  }
}

function cardboard(B, x, y, z, w, h, d, ry = 0, label) {
  B.box({ w, h, d, x, y, z, ry, m: 'paper', c: '#9b7a52', b: 0.004 });
  B.box({ w: 0.055, h: 0.002, d: d + 0.002, x, y: y + h, z, ry, m: 'satin', c: '#b79a66', b: 0, ao: false });
  if (label) B.quad({ w: 0.24, h: 0.12, x: x - Math.sin(ry) * (d / 2 + 0.003), y: y + h * 0.55, z: z - Math.cos(ry) * (d / 2 + 0.003), ry, m: label });
}

function legs(B, x, z, w, d, h, r = 0.022, c = WOOD, y = 0) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.cyl({ r: r * 0.7, r1: r, h, x: x + sx * (w / 2 - r * 1.6), y, z: z + sz * (d / 2 - r * 1.6), m: 'wood', c, seg: 8 });
}

function chair(B, x, z, ry, c = WOOD) {
  const P = (dx, dz) => ({ x: x + dx * Math.cos(ry) + dz * Math.sin(ry), z: z - dx * Math.sin(ry) + dz * Math.cos(ry) });
  B.box({ w: 0.42, h: 0.035, d: 0.42, x, y: 0.44, z, ry, m: 'wood', c, b: 0.012 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = P(sx * 0.18, sz * 0.18); B.box({ w: 0.036, h: sz > 0 ? 0.94 : 0.44, d: 0.036, ...p, ry, m: 'wood', c, b: 0.008 }); }
  for (const y of [0.6, 0.72, 0.85]) { const p = P(0, 0.182); B.box({ w: 0.33, h: 0.055, d: 0.018, ...p, y, ry, m: 'wood', c }); }
  const a = P(0, 0); B.soft({ w: 0.4, h: 0.06, d: 0.4, x: a.x, y: 0.47, z: a.z, ry, e: 0.3, m: 'fabric', c: '#6d3f33' });
}

function curtain(B, { a, b, axis, at, y0, y1, c, m = 'fabric', amp = 0.032, folds = 9, seed = 0 }) {
  const L = b - a;
  B.sheet({ m, c, su: folds * 8, sv: 8, uw: L * 1.6, vh: y1 - y0, fn: (s, t) => {
    const f = Math.sin(s * folds * PI * 2 + seed + Math.sin(t * 3 + seed) * 0.4) * amp * (0.55 + 0.45 * (1 - t)) + Math.sin(s * 7 + seed) * 0.01;
    const q = a + s * L, y = y0 + t * (y1 - y0);
    return axis === 'z' ? [q, y, at + f] : [at + f, y, q];
  } });
}

function lampshade(B, x, y, z, r0, r1, h, c) { B.lathe({ x, y, z, pts: [[r0, 0], [r1, h]], seg: 20, m: 'shade', c, solid: false }); }

// ─────────────────────────────────────────────────────────────────────────────────────────────

export function drawTextures(world) {
  const { mats } = world;
  const paper = (g, w, h, c = '#d8cfb8') => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(90,70,40,${rnd() * 0.05})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * w * 0.16, 0, 7); g.fill(); } };
  mats.canvas('calendar', 512, 720, (g, w, h) => {
    paper(g, w, h, '#ddd5c0'); g.fillStyle = '#6d2a22'; g.fillRect(0, 0, w, 190);
    g.fillStyle = '#e9dcc0'; g.textAlign = 'center'; g.font = '84px Fraunces, serif'; g.fillText('MARCH', w / 2, 112); g.font = '26px "Special Elite", monospace'; g.fillText('Gulmohar Pharmacy · 24 hrs', w / 2, 160);
    g.font = '34px Fraunces, serif'; let d = 1;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { if (r === 0 && c < 2) continue; if (d > 31) break; const x = 48 + c * 69, y = 262 + r * 84; g.fillStyle = c === 0 ? '#8d2f24' : '#2c2923'; g.fillText(d, x, y); if (d < 14) { g.strokeStyle = '#26324f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 20, y - 28); g.lineTo(x + 20, y + 8); g.stroke(); } if (d === 14) { g.strokeStyle = '#a8281c'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y - 10, 36, 32, 0.2, 0, 7); g.stroke(); } d++; }
  });
  mats.canvas('clockface', 256, 256, (g, w) => {
    g.fillStyle = '#d9d1ba'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
    g.translate(w / 2, w / 2); g.fillStyle = '#26221c'; g.font = '30px Fraunces, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) { const a = k * PI / 6 - PI / 2; g.fillText(k, Math.cos(a) * 98, Math.sin(a) * 98); }
    const hand = (a, l, t) => { g.save(); g.rotate(a); g.fillRect(-t / 2, -l, t, l + 14); g.restore(); };
    hand((4 + 4 / 60) * PI / 6, 58, 7); hand(4 * PI / 30, 86, 5);
  });
  mats.canvas('envelope', 256, 160, (g, w, h) => { paper(g, w, h, '#d6cbb0'); g.font = '19px Caveat, cursive'; g.fillStyle = '#27355c'; g.fillText('Noor Javed', 78, 84); g.fillText('Flat 404, Gulmohar Hts', 78, 106); g.strokeStyle = '#a8281c'; g.fillStyle = '#a8281c'; g.lineWidth = 3; g.save(); g.translate(128, 74); g.rotate(-0.18); g.strokeRect(-104, -22, 208, 44); g.font = '23px "Special Elite", monospace'; g.textAlign = 'center'; g.fillText('NO SUCH TENANT', 0, 8); g.restore(); g.fillStyle = '#3c6b57'; g.fillRect(214, 12, 28, 34); });
  mats.canvas('invoice', 360, 500, (g, w, h) => { paper(g, w, h, '#d9d2c2'); g.fillStyle = '#2b2620'; g.font = '30px "Special Elite", monospace'; g.fillText('INVOICE', 30, 60); paperLines(g, 30, 105, 300, 12, 25); g.fillStyle = '#7b2a1e'; g.font = '26px Caveat, cursive'; g.fillText('paid cash — Baig', 120, 455); });
  mats.canvas('label1', 256, 128, (g, w, h) => { g.fillStyle = '#e4dcc6'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f1c18'; g.font = '52px Caveat, cursive'; g.textAlign = 'center'; g.fillText('MY STUFF :)', w / 2, 78); });
  mats.canvas('label2', 256, 128, (g, w, h) => { g.fillStyle = '#e4dcc6'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f1c18'; g.font = '52px Caveat, cursive'; g.textAlign = 'center'; g.fillText('kitchen', w / 2, 78); });
  mats.canvas('sticky', 128, 128, (g, w) => { g.fillStyle = '#c9b04c'; g.fillRect(0, 0, w, w); g.fillStyle = '#28241c'; g.font = '21px Caveat, cursive'; g.fillText('password =', 12, 34); g.fillText('my first photo', 12, 60); g.fillText('(the flower)', 12, 86); });
  mats.canvas('letter', 300, 420, (g, w, h) => { paper(g, w, h, '#d8cdb2'); g.fillStyle = '#27355c'; g.font = '30px Caveat, cursive'; g.fillText('Dear Zara,', 30, 56); paperLines(g, 30, 90, 240, 13, 22, '#3a4769'); });
  mats.canvas('panel', 256, 360, (g, w, h) => {
    g.fillStyle = '#5c625d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#343a36'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#c9b04c'; g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w / 2 + 24, 64); g.lineTo(w / 2 - 24, 64); g.fill(); g.fillStyle = '#1c1d1a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('!', w / 2, 60);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { g.fillStyle = '#1b1e1c'; g.fillRect(42 + c * 96, 96 + r * 78, 76, 54); g.fillStyle = '#8f918a'; g.fillRect(66 + c * 96, 104 + r * 78, 28, 22); }
  });
  mats.canvas('paintcan', 256, 128, (g, w, h) => { g.fillStyle = '#8b2c22'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5dcc6'; g.fillRect(0, 34, w, 60); g.fillStyle = '#2b2620'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('SEAL-IT', w / 2, 76); });
  mats.canvas('nameplate', 256, 80, (g, w, h) => { g.fillStyle = '#8f7436'; g.fillRect(0, 0, w, h); g.fillStyle = '#231c0c'; g.font = '40px Fraunces, serif'; g.textAlign = 'center'; g.fillText('N. JAVED', w / 2, 54); }, { rough: 0.3 });
  mats.canvas('number', 256, 128, (g, w, h) => { g.fillStyle = '#8f7436'; g.fillRect(0, 0, w, h); g.fillStyle = '#231c0c'; g.font = '92px Fraunces, serif'; g.textAlign = 'center'; g.fillText('404', w / 2, 96); }, { rough: 0.3 });
  mats.canvas('blank', 64, 64, (g, w) => { g.fillStyle = '#c9c0a8'; g.fillRect(0, 0, w, w); });
}

function hall(w) {
  const B = new Builder(w, 'hall', 'props');
  // Runner with woven borders
  B.box({ w: 6.6, h: 0.012, d: 0.82, x: 5.6, z: 4.95, m: 'fabric', c: '#5a1f1b', uvScale: 0.6 });
  for (const z of [4.58, 4.63, 5.27, 5.32]) B.box({ w: 6.6, h: 0.0135, d: 0.014, x: 5.6, z, m: 'fabric', c: '#a98845', b: 0, ao: false });
  for (const x of [2.34, 8.86]) B.box({ w: 0.05, h: 0.0135, d: 0.82, x, z: 4.95, m: 'fabric', c: '#a98845', b: 0, ao: false });
  B.box({ w: 0.42, h: 0.014, d: 0.74, x: 11.58, z: 4.95, m: 'fabric', c: '#4a3b2a' });

  // Shoe cabinet with the returned mail
  B.box({ w: 1.0, h: 0.78, d: 0.28, x: 10.8, z: 5.5, m: 'wood', c: DARKWOOD }); B.box({ w: 1.06, h: 0.03, d: 0.31, x: 10.8, y: 0.78, z: 5.485, m: 'wood' });
  for (const s of [-1, 1]) { B.box({ w: 0.46, h: 0.64, d: 0.016, x: 10.8 + s * 0.245, y: 0.07, z: 5.355, m: 'wood' }); B.lathe({ x: 10.8 + s * 0.05, y: 0.45, z: 5.335, rx: -PI / 2, pts: [[0, 0], [0.012, 0], [0.016, 0.014], [0, 0.02]], seg: 10, m: 'metal', c: '#a37d3e' }); }
  w.solid(10.3, 5.33, 11.33, 5.66);
  for (let k = 0; k < 9; k++) B.box({ w: 0.21, h: 0.004, d: 0.13, x: 10.72 + (rnd() - 0.5) * 0.09, y: 0.812 + k * 0.0045, z: 5.48 + (rnd() - 0.5) * 0.05, ry: (rnd() - 0.5) * 0.9, m: 'paper', c: '#cdbf9f', b: 0, ao: false });
  B.quad({ w: 0.21, h: 0.13, x: 10.73, y: 0.856, z: 5.475, rx: PI / 2, ry: 0.22, m: 'envelope' });
  w.hot('mail', 'hall', { x: 10.73, y: 0.87, z: 5.47, hx: 0.17, hy: 0.09, hz: 0.13 });
  B.lathe({ x: 11.12, y: 0.81, z: 5.49, pts: [[0, 0.004], [0.05, 0.004], [0.095, 0.05], [0.1, 0.05], [0.055, 0], [0, 0]], seg: 18, m: 'ceramic', c: '#3f5a57' });
  frame(B, { x: 10.8, y: 1.52, z: 5.625, w: 0.62, h: 0.86, face: 'S', m: 'mirror', c: '#c7a56a' });
  w.hot('hallMirror', 'hall', { x: 10.8, y: 1.52, z: 5.62, hx: 0.3, hy: 0.42, hz: 0.05 });

  // Coats: a person-shaped shadow by the door
  B.box({ w: 0.9, h: 0.09, d: 0.02, x: 10.9, y: 1.68, z: 4.275, m: 'wood' });
  for (let k = 0; k < 4; k++) B.tube({ pts: [[10.56 + k * 0.23, 1.73, 4.285], [10.56 + k * 0.23, 1.72, 4.34], [10.56 + k * 0.23, 1.755, 4.352]], r: 0.007, m: 'metal', c: '#8a6a34' });
  const coat = (x, c, L, W) => B.sheet({ m: 'fabric', c, su: 26, sv: 10, uw: 0.6, vh: L, fn: (s, t) => { const a = (s - 0.5) * PI * 1.05, width = W * (0.4 + 0.6 * Math.min(1, (1 - t) * 2.4)) * (1 + 0.14 * (1 - t)); return [x + Math.sin(a) * width / 2, 1.72 - L + t * L, 4.29 + Math.cos(a) * 0.1 * (0.6 + 0.6 * (1 - t)) + Math.sin(s * 26) * 0.008 * (1 - t)]; } });
  coat(10.62, '#2b2f36', 1.02, 0.36); coat(11.08, '#5e5648', 0.78, 0.32);

  // Your moving boxes and the backpack
  cardboard(B, 9.58, 0, 4.5, 0.5, 0.36, 0.38, 0.05, 'label1'); cardboard(B, 9.55, 0.362, 4.49, 0.42, 0.28, 0.34, -0.14, 'label2');
  w.solid(9.3, 4.24, 9.86, 4.7); w.hot('boxes', 'hall', { x: 9.57, y: 0.34, z: 4.5, hx: 0.26, hy: 0.32, hz: 0.21 });

  // End table, dried jasmine
  B.box({ w: 0.3, h: 0.03, d: 0.72, x: 0.22, y: 0.7, z: 4.95, m: 'wood' }); legs(B, 0.22, 4.95, 0.28, 0.68, 0.7, 0.018);
  B.lathe({ x: 0.22, y: 0.73, z: 4.95, pts: [[0, 0], [0.045, 0], [0.07, 0.07], [0.05, 0.15], [0.028, 0.2], [0.036, 0.23]], seg: 16, m: 'ceramic', c: '#42607a' });
  for (let k = 0; k < 9; k++) { const a = k * 0.7, r = 0.05 + rnd() * 0.12; B.tube({ pts: [[0.22, 0.9, 4.95], [0.22 + Math.cos(a) * r * 0.5, 1.08, 4.95 + Math.sin(a) * r * 0.5], [0.22 + Math.cos(a) * r, 1.17 + rnd() * 0.1, 4.95 + Math.sin(a) * r]], r: 0.0028, seg: 4, m: 'paint', c: '#4d3f28' }); B.soft({ w: 0.028, h: 0.024, d: 0.028, x: 0.22 + Math.cos(a) * r, y: 1.18 + rnd() * 0.1, z: 4.95 + Math.sin(a) * r, seg: 6, m: 'paper', c: '#9a8a63' }); }
  w.solid(0, 4.55, 0.4, 5.35);

  // Pictures on the south wall
  frame(B, { x: 4.5, y: 1.55, z: 4.272, w: 0.3, h: 0.4, face: 'N', m: 'photo_street' }); frame(B, { x: 5.25, y: 1.6, z: 4.272, w: 0.46, h: 0.32, face: 'N', m: 'photo_rain', tilt: 0.05 }); frame(B, { x: 6.0, y: 1.54, z: 4.272, w: 0.3, h: 0.38, face: 'N', m: 'blank' });
  // Pale rectangles where photographs used to hang
  for (const [x, y, a, b] of [[6.7, 1.58, 0.34, 0.44], [0.75, 1.55, 0.3, 0.4]]) B.quad({ w: a, h: b, x, y, z: 4.2625, ry: PI, m: 'paper', c: '#7c8064' });

  B.box({ w: 0.03, h: 0.2, d: 0.13, x: 11.92, y: 1.32, z: 5.52, m: 'plastic', c: '#b7b09c' }); for (let k = 0; k < 5; k++) B.box({ w: 0.004, h: 0.004, d: 0.07, x: 11.904, y: 1.43 + k * 0.012, z: 5.52, m: 'plastic', c: '#2b2a26', b: 0, ao: false });
  w.hot('intercom', 'hall', { x: 11.9, y: 1.42, z: 5.52, hx: 0.06, hy: 0.14, hz: 0.1 });
  for (const x of [2.6, 9.6]) { B.lathe({ x, y: CEILY, z: 4.95, pts: [[0, 0], [0.06, 0], [0.05, -0.035], [0.012, -0.04], [0.012, -0.2], [0, -0.2]], seg: 14, m: 'metal', c: '#5e4a2a', solid: false }); lampshade(B, x, 2.3, 4.95, 0.17, 0.09, 0.15, '#d9b98a'); B.soft({ w: 0.075, h: 0.1, d: 0.075, x, y: 2.34, z: 4.95, e: 1, m: 'bulb_hall' }); }
  B.finish();

  // The cabinet that hides the darkroom door. It slides west.
  const C = movable(w, 'hall', 'cabinet', 8.45, 0, 5.43);
  C.box({ w: 1.08, h: 2.12, d: 0.36, m: 'wood', c: DARKWOOD }); C.box({ w: 1.16, h: 0.05, d: 0.41, y: 2.12, z: -0.01, m: 'wood' }); C.box({ w: 1.12, h: 0.09, d: 0.38, z: -0.01, m: 'wood' });
  for (const s of [-1, 1]) { C.box({ w: 0.5, h: 1.9, d: 0.02, x: s * 0.265, y: 0.14, z: -0.19, m: 'wood' }); C.box({ w: 0.36, h: 0.8, d: 0.012, x: s * 0.265, y: 0.24, z: -0.202, m: 'wood', c: '#c9b9ab' }); C.box({ w: 0.36, h: 0.78, d: 0.012, x: s * 0.265, y: 1.14, z: -0.202, m: 'wood', c: '#c9b9ab' }); C.cyl({ r: 0.008, h: 0.16, x: s * 0.05, y: 0.98, z: -0.215, m: 'metal', c: '#8a6a34' }); }
  C.finish(); w.nodes.cabinet = C.node;
  w.cabinetCol = w.collide({ x0: 7.88, x1: 9.02, z0: 5.22, z1: 5.7 });
  w.hot('cabinet', 'hall', { x: 0, y: 1.1, z: 0, hx: 0.55, hy: 1.0, hz: 0.2, node: C.node });
  const S = new Builder(w, 'hall', 'scrapes');
  for (let k = 0; k < 5; k++) S.sheet({ m: 'paper', c: '#8a7a66', su: 18, sv: 1, fn: (s, t) => { const a = PI * 1.5 - s * 0.9; return [8.35 - 0.95 * s, 0.0145, 5.2 - 0.03 * k + Math.sin(s * 9 + k) * 0.004 + t * 0.005]; } });
  S.finish({ noReceive: true });

  // Front door hardware
  const L = movable(w, 'hall', 'lockplate', 11.925, 1.18, 4.62);
  L.box({ w: 0.03, h: 0.2, d: 0.1, y: -0.1, m: 'metal', c: '#79705c' }); L.lathe({ x: -0.018, rz: PI / 2, pts: [[0, 0], [0.026, 0], [0.024, 0.012], [0, 0.014]], seg: 18, m: 'metal', c: '#b08f4c' }); L.box({ w: 0.006, h: 0.024, d: 0.004, x: -0.034, y: -0.012, m: 'metal', c: '#17140f', b: 0 });
  for (const [y, z] of [[-0.08, -0.035], [-0.08, 0.035], [0.08, -0.035], [0.08, 0.035]]) L.lathe({ x: -0.015, y, z, rz: PI / 2, pts: [[0, 0], [0.007, 0], [0.005, 0.005], [0, 0.005]], seg: 8, m: 'metal', c: '#5c5444' });
  L.finish(); w.nodes.lock = L.node;
}
const CEILY = 2.7;

function living(w) {
  const { mats } = w, B = new Builder(w, 'living', 'props');
  B.quad({ w: 2.7, h: 1.8, x: 2.95, y: 0.008, z: 1.95, rx: PI / 2, ry: 0.03, m: 'rug' });

  // Desk
  B.box({ w: 0.74, h: 0.035, d: 1.55, x: 0.47, y: 0.715, z: 1.7, m: 'wood', b: 0.01 }); B.box({ w: 0.68, h: 0.1, d: 1.46, x: 0.46, y: 0.615, z: 1.7, m: 'wood', c: DARKWOOD });
  for (const z of [0.98, 2.42]) for (const x of [0.14, 0.79]) B.box({ w: 0.055, h: 0.62, d: 0.055, x, z, m: 'wood' });
  B.box({ w: 0.6, h: 0.5, d: 0.42, x: 0.45, y: 0.1, z: 2.17, m: 'wood', c: DARKWOOD }); for (const y of [0.13, 0.36]) { B.box({ w: 0.014, h: 0.2, d: 0.38, x: 0.755, y, z: 2.17, m: 'wood' }); B.box({ w: 0.02, h: 0.014, d: 0.09, x: 0.772, y: y + 0.1, z: 2.17, m: 'metal', c: '#8a6a34' }); }
  w.solid(0, 0.92, 0.86, 2.48);
  // CRT monitor facing east
  const pl = '#b5a98a';
  B.box({ w: 0.24, h: 0.02, d: 0.26, x: 0.42, y: 0.75, z: 1.7, m: 'plastic', c: pl }); B.cyl({ r: 0.075, r1: 0.1, h: 0.035, x: 0.42, y: 0.768, z: 1.7, m: 'plastic', c: '#a3987b' });
  const cy = 0.985;
  B.loft({ w0: 0.45, h0: 0.375, w1: 0.27, h1: 0.24, d: 0.34, y1: -0.02, x: 0.36, y: cy, z: 1.7, ry: -PI / 2, m: 'plastic', c: pl });
  const bez = (dz, dy, a, b) => B.box({ w: 0.05, h: b, d: a, x: 0.545, y: cy + dy - b / 2, z: 1.7 + dz, m: 'plastic', c: pl, b: 0.012 });
  bez(0, 0.176, 0.47, 0.044); bez(0, -0.168, 0.47, 0.066); bez(-0.214, 0, 0.044, 0.39); bez(0.214, 0, 0.044, 0.39);
  B.sheet({ m: 'crt', su: 12, sv: 10, uv01: true, flip: true,  fn: (s, t) => { const a = (s - 0.5) * 2, b = (t - 0.5) * 2; return [0.556 - (a * a + b * b) * 0.011, cy + 0.013 + b * 0.147, 1.7 + a * 0.194]; } });
  B.cyl({ r: 0.008, h: 0.006, x: 0.572, y: cy - 0.176, z: 1.88, rz: PI / 2, m: 'led', seg: 8 });
  for (let k = 0; k < 6; k++) B.box({ w: 0.2, h: 0.003, d: 0.008, x: 0.34, y: cy + 0.166 - k * 0.0006, z: 1.62 + k * 0.03, rz: 0.17, m: 'plastic', c: '#6f674f', b: 0, ao: false });
  w.hot('crt', 'living', { x: 0.5, y: cy, z: 1.7, hx: 0.16, hy: 0.22, hz: 0.26 });
  // Keyboard, mouse, clutter
  B.box({ w: 0.15, h: 0.022, d: 0.44, x: 0.735, y: 0.752, z: 1.66, m: 'plastic', c: pl, rz: 0.05 });
  for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) B.box({ w: 0.02, h: 0.01, d: 0.024, x: 0.682 + r * 0.025, y: 0.772 - r * 0.0014, z: 1.475 + k * 0.0285, m: 'plastic', c: (r + k) % 6 === 0 ? '#8f8569' : '#cbc0a2', b: 0.003, ao: false });
  B.soft({ w: 0.1, h: 0.034, d: 0.06, x: 0.73, y: 0.75, z: 2.02, m: 'plastic', c: pl, e: 0.6 }); B.tube({ pts: [[0.68, 0.76, 2.02], [0.55, 0.755, 2.05], [0.4, 0.755, 1.95], [0.2, 0.756, 1.9]], r: 0.003, m: 'plastic', c: '#8f8569' });
  B.quad({ w: 0.075, h: 0.075, x: 0.5725, y: cy - 0.135, z: 1.555, ry: -PI / 2, m: 'sticky' });
  w.hot('sticky', 'living', { x: 0.58, y: cy - 0.135, z: 1.55, hx: 0.03, hy: 0.05, hz: 0.05 });
  books(B, { x: 0.12, y: 0.75, z: 2.2, len: 0.24, axis: 'z', max: 0.22 });
  B.cyl({ r: 0.04, r1: 0.044, h: 0.09, x: 0.7, y: 0.75, z: 1.25, m: 'ceramic', c: '#6c7f79' }); B.tube({ pts: [[0.7, 0.82, 1.205], [0.7, 0.82, 1.18], [0.7, 0.78, 1.175], [0.7, 0.77, 1.205]], r: 0.006, m: 'ceramic', c: '#6c7f79' });
  // Desk lamp
  B.cyl({ r: 0.075, r1: 0.065, h: 0.02, x: 0.25, y: 0.75, z: 1.12, m: 'metal', c: '#3d4a43' }); B.tube({ pts: [[0.25, 0.77, 1.12], [0.21, 1.02, 1.1], [0.36, 1.17, 1.16]], r: 0.008, m: 'metal', c: '#3d4a43' });
  B.lathe({ x: 0.4, y: 1.15, z: 1.18, rz: 0.5, pts: [[0.025, 0.07], [0.04, 0.06], [0.085, -0.04]], seg: 16, m: 'metal', c: '#3d4a43' }); B.soft({ w: 0.05, h: 0.06, d: 0.05, x: 0.41, y: 1.11, z: 1.18, m: 'bulb_living', e: 1 });
  // UPS and cables under the desk
  B.box({ w: 0.3, h: 0.2, d: 0.13, x: 0.5, y: 0.012, z: 1.2, m: 'plastic', c: '#34373a', b: 0.012 }); B.cyl({ r: 0.008, h: 0.004, x: 0.652, y: 0.15, z: 1.2, rz: PI / 2, m: 'led', seg: 8 });
  B.tube({ pts: [[0.36, 0.1, 1.2], [0.2, 0.02, 1.3], [0.12, 0.2, 1.5], [0.12, 0.7, 1.65]], r: 0.006, m: 'plastic', c: '#1b1c1d' }); B.tube({ pts: [[0.36, 0.14, 1.22], [0.2, 0.015, 1.45], [0.3, 0.015, 1.7], [0.5, 0.3, 1.95]], r: 0.005, m: 'plastic', c: '#1b1c1d' });
  w.hot('ups', 'living', { x: 0.56, y: 0.13, z: 1.2, hx: 0.17, hy: 0.14, hz: 0.12 });
  chair(B, 1.12, 2.2, -1.9); w.solid(0.9, 1.98, 1.34, 2.42);

  // Bookshelf
  B.box({ w: 0.3, h: 2.0, d: 0.03, x: 0.22, z: 2.86, m: 'wood' }); B.box({ w: 0.3, h: 2.0, d: 0.03, x: 0.22, z: 3.94, m: 'wood' }); B.box({ w: 0.02, h: 2.0, d: 1.1, x: 0.075, z: 3.4, m: 'wood', c: DARKWOOD });
  [0.06, 0.45, 0.84, 1.23, 1.62, 1.98].forEach((y, k) => { B.box({ w: 0.3, h: 0.025, d: 1.06, x: 0.22, y, z: 3.4, m: 'wood' }); if (k < 5 && k !== 2) books(B, { x: 0.12, y: y + 0.025, z: 2.89, len: k === 4 ? 0.55 : 1.0, axis: 'z', max: 0.31 }); });
  B.box({ w: 0.2, h: 0.15, d: 0.32, x: 0.24, y: 0.865, z: 3.2, m: 'wood', c: '#7a6353' }); B.cyl({ r: 0.05, h: 0.01, x: 0.345, y: 0.935, z: 3.14, rz: PI / 2, m: 'plastic', c: '#2b2723' }); B.cyl({ r: 0.014, h: 0.012, x: 0.346, y: 0.94, z: 3.3, rz: PI / 2, m: 'metal', c: '#a37d3e' });
  w.hot('radio', 'living', { x: 0.3, y: 0.94, z: 3.2, hx: 0.1, hy: 0.1, hz: 0.17 });
  B.lathe({ x: 0.23, y: 0.865, z: 3.62, pts: [[0, 0], [0.05, 0], [0.06, 0.03], [0.03, 0.09], [0.022, 0.16], [0.03, 0.17]], seg: 14, m: 'ceramic', c: '#80503a' });
  w.solid(0, 2.82, 0.4, 3.98);

  // Side table and answering machine
  B.box({ w: 0.4, h: 0.025, d: 0.36, x: 4.18, y: 0.53, z: 3.93, m: 'wood' }); legs(B, 4.18, 3.93, 0.36, 0.32, 0.53, 0.016);
  B.box({ w: 0.2, h: 0.045, d: 0.22, x: 4.18, y: 0.555, z: 3.94, m: 'plastic', c: '#2c2b2a', b: 0.01 }); B.box({ w: 0.07, h: 0.002, d: 0.04, x: 4.14, y: 0.6, z: 3.9, m: 'plastic', c: '#5b5a55', b: 0, ao: false }); B.cyl({ r: 0.007, h: 0.004, x: 4.24, y: 0.6, z: 3.89, m: 'ledred', seg: 8 });
  B.box({ w: 0.05, h: 0.03, d: 0.2, x: 4.235, y: 0.602, z: 3.96, m: 'plastic', c: '#201f1e', b: 0.012 });
  w.hot('machine', 'living', { x: 4.18, y: 0.6, z: 3.93, hx: 0.16, hy: 0.09, hz: 0.15 }); w.solid(3.98, 3.75, 4.38, 4.14);

  // Sofa
  const sc = '#6d6a3f';
  B.box({ w: 1.46, h: 0.2, d: 0.78, x: 5.18, y: 0.1, z: 3.72, m: 'fabric', c: sc, b: 0.03 }); B.soft({ w: 1.46, h: 0.62, d: 0.26, x: 5.18, y: 0.26, z: 3.99, m: 'fabric', c: sc, e: 0.2, eh: 0.35 });
  for (const s of [-1, 1]) { B.soft({ w: 0.2, h: 0.4, d: 0.8, x: 5.18 + s * 0.68, y: 0.2, z: 3.72, m: 'fabric', c: sc, e: 0.25, eh: 0.4 }); B.soft({ w: 0.6, h: 0.17, d: 0.6, x: 5.18 + s * 0.3, y: 0.28, z: 3.62, m: 'fabric', c: '#7a7648', e: 0.22, eh: 0.5 }); }
  B.soft({ w: 0.4, h: 0.36, d: 0.13, x: 4.82, y: 0.44, z: 3.76, rx: 0.35, rz: 0.12, m: 'quilt', e: 0.35, eh: 0.4 });
  B.sheet({ m: 'quilt', su: 14, sv: 16, uw: 0.7, vh: 1.1, fn: (s, t) => { const x = 5.36 + s * 0.44, k = t * 1.05; const y = k < 0.42 ? 0.44 + k * 0.03 + 0.02 : 0.47 + (k - 0.42) * 0.68; const z = k < 0.42 ? 3.33 + k : 3.76 + (k - 0.42) * 0.22; return [x + Math.sin(t * 9) * 0.008, y + Math.sin(s * 9 + t * 4) * 0.008, z]; } });
  w.solid(4.42, 3.32, 5.94, 4.14);
  // Coffee table, wallet, magazines
  B.box({ w: 0.98, h: 0.03, d: 0.48, x: 5.12, y: 0.37, z: 2.78, m: 'wood', b: 0.01 }); legs(B, 5.12, 2.78, 0.92, 0.44, 0.37, 0.022); B.box({ w: 0.86, h: 0.015, d: 0.38, x: 5.12, y: 0.13, z: 2.78, m: 'wood', c: DARKWOOD });
  B.box({ w: 0.21, h: 0.008, d: 0.28, x: 5.32, y: 0.4, z: 2.8, ry: 0.3, m: 'paper', c: '#7b3b2f' }); B.box({ w: 0.21, h: 0.008, d: 0.28, x: 5.34, y: 0.408, z: 2.79, ry: -0.12, m: 'paper', c: '#b3ab95' });
  B.lathe({ x: 4.8, y: 0.4, z: 2.9, pts: [[0, 0.004], [0.04, 0.004], [0.055, 0.025], [0.06, 0.025], [0.045, 0], [0, 0]], seg: 16, m: 'ceramic', c: '#87603d' });
  w.solid(4.62, 2.52, 5.62, 3.04);
  // Armchair by the window
  B.soft({ w: 0.72, h: 0.3, d: 0.7, x: 5.36, y: 0.12, z: 0.62, ry: 0.7, m: 'fabric', c: '#5a3a30', e: 0.25, eh: 0.4 }); B.soft({ w: 0.7, h: 0.66, d: 0.2, x: 5.53, y: 0.24, z: 0.42, ry: 0.7 + PI, m: 'fabric', c: '#5a3a30', e: 0.25, eh: 0.35 });
  B.soft({ w: 0.16, h: 0.42, d: 0.66, x: 5.13, y: 0.14, z: 0.39, ry: 0.7, m: 'fabric', c: '#5a3a30', e: 0.3, eh: 0.4 }); B.soft({ w: 0.16, h: 0.42, d: 0.66, x: 5.6, y: 0.14, z: 0.82, ry: 0.7, m: 'fabric', c: '#5a3a30', e: 0.3, eh: 0.4 });
  w.solid(4.98, 0.08, 5.92, 1.02);
  // Floor lamp
  B.cyl({ r: 0.13, r1: 0.11, h: 0.025, x: 0.36, z: 0.42, m: 'metal', c: '#6d5427' }); B.cyl({ r: 0.011, h: 1.38, x: 0.36, y: 0.02, z: 0.42, m: 'metal', c: '#6d5427', seg: 8 }); lampshade(B, 0.36, 1.36, 0.42, 0.21, 0.13, 0.25, '#c9a877'); B.soft({ w: 0.07, h: 0.09, d: 0.07, x: 0.36, y: 1.42, z: 0.42, e: 1, m: 'bulb_living' });
  w.solid(0.2, 0.26, 0.52, 0.58);
  cardboard(B, 1.25, 0, 0.36, 0.5, 0.4, 0.4, 0.2, 'label1'); w.solid(0.95, 0.1, 1.55, 0.62); w.hot('box2', 'living', { x: 1.25, y: 0.22, z: 0.36, hx: 0.26, hy: 0.21, hz: 0.22 });
  // Curtains, rail
  B.tube({ pts: [[1.95, 2.3, 0.12], [5.75, 2.3, 0.12]], r: 0.012, m: 'metal', c: '#6d5427' });
  curtain(B, { a: 2.0, b: 2.42, axis: 'z', at: 0.14, y0: 0.03, y1: 2.3, c: '#5d3a30', folds: 5 }); curtain(B, { a: 3.3, b: 3.86, axis: 'z', at: 0.14, y0: 0.03, y1: 2.3, c: '#5d3a30', folds: 6, seed: 2 }); curtain(B, { a: 5.12, b: 5.7, axis: 'z', at: 0.14, y0: 0.03, y1: 2.3, c: '#5d3a30', folds: 6, seed: 4 });
  // Frames above the sofa
  frame(B, { x: 4.75, y: 1.58, z: 4.127, w: 0.42, h: 0.3, face: 'S', m: 'photo_kite' }); frame(B, { x: 5.4, y: 1.66, z: 4.127, w: 0.3, h: 0.4, face: 'S', m: 'photo_cat', tilt: -0.04 });
  // Ceiling fan
  B.cyl({ r: 0.012, h: 0.24, x: 3, y: 2.44, z: 2.1, m: 'metal', c: '#7d7a70' }); B.lathe({ x: 3, y: 2.36, z: 2.1, pts: [[0, 0], [0.07, 0.01], [0.1, 0.05], [0.07, 0.1], [0, 0.11]], seg: 18, m: 'metal', c: '#7d7a70' });
  B.finish();
  const F = movable(w, 'living', 'fan', 3, 2.42, 2.1);
  for (let k = 0; k < 3; k++) { const a = k * PI * 2 / 3; F.box({ w: 0.56, h: 0.008, d: 0.12, x: Math.cos(a) * 0.4, z: -Math.sin(a) * 0.4, ry: a, rx: 0.12, m: 'satin', c: '#8b877a' }); }
  F.finish(); w.nodes.fan = F.node;

  // Stopped clock on the east wall: its spring is what the front door needs
  const C = movable(w, 'living', 'clock', 5.925, 1.78, 2.95, PI / 2);
  C.lathe({ rx: -PI / 2, pts: [[0, 0], [0.17, 0], [0.175, 0.03], [0.15, 0.045], [0.145, 0.03]], seg: 28, m: 'wood' }); C.quad({ w: 0.285, h: 0.285, z: -0.032, m: 'clockface' });
  C.finish(); w.nodes.clock = C.node;
  w.hot('clock', 'living', { x: 5.9, y: 1.78, z: 2.95, hx: 0.08, hy: 0.19, hz: 0.19 });

  const W = movable(w, 'living', 'wallet', 5.0, 0.402, 2.66, 0.4);
  W.box({ w: 0.11, h: 0.02, d: 0.085, m: 'fabric', c: '#3b2416', b: 0.006 }); W.box({ w: 0.085, h: 0.003, d: 0.054, x: 0.01, y: 0.02, z: -0.01, ry: 0.2, m: 'plastic', c: '#8aa0a3', b: 0 }); W.finish(); w.nodes.wallet = W.node;
  w.hot('wallet', 'living', { x: 5.0, y: 0.43, z: 2.66, hx: 0.12, hy: 0.06, hz: 0.1 });

  // Balcony bar and padlock
  const P = movable(w, 'living', 'padlock', 2.85, 1.08, 0.075);
  P.box({ w: 1.02, h: 0.05, d: 0.02, y: -0.025, m: 'metal', c: '#4d4a44' }); P.box({ w: 0.075, h: 0.085, d: 0.03, x: 0.3, y: -0.14, z: 0.025, m: 'metal', c: '#a98a4a', b: 0.008 }); P.tube({ pts: [[0.278, -0.06, 0.025], [0.278, -0.02, 0.025], [0.3, 0, 0.025], [0.322, -0.02, 0.025], [0.322, -0.06, 0.025]], r: 0.006, m: 'metal', c: '#9a9a94' });
  for (let k = 0; k < 4; k++) P.cyl({ r: 0.009, h: 0.012, x: 0.277 + k * 0.0155, y: -0.105, z: 0.041, rz: PI / 2, m: 'metal', c: '#2a2823', seg: 8 });
  P.finish(); w.nodes.padlock = P.node;
}

function kitchen(w) {
  const B = new Builder(w, 'kitchen', 'props');
  const cab = '#7d8a78', top = '#4a4640';
  // Base units along the south wall
  B.box({ w: 2.56, h: 0.78, d: 0.54, x: 8.02, y: 0.09, z: 0.35, m: 'paint', c: cab }); B.box({ w: 2.56, h: 0.09, d: 0.48, x: 8.02, z: 0.33, m: 'paint', c: '#2a2a27' });
  B.box({ w: 2.6, h: 0.035, d: 0.6, x: 8.02, y: 0.87, z: 0.37, m: 'satin', c: top, b: 0.01 });
  for (let k = 0; k < 5; k++) { const x = 6.99 + k * 0.515; const dr = k >= 3; B.box({ w: 0.49, h: dr ? 0.54 : 0.72, d: 0.018, x, y: 0.12, z: 0.63, m: 'paint', c: '#8d9a87', b: 0.005 }); B.box({ w: 0.37, h: dr ? 0.42 : 0.6, d: 0.006, x, y: 0.18, z: 0.641, m: 'paint', c: '#7d8a78', b: 0.003 }); if (dr) { B.box({ w: 0.49, h: 0.155, d: 0.018, x, y: 0.685, z: 0.63, m: 'paint', c: '#8d9a87', b: 0.005 }); B.box({ w: 0.11, h: 0.012, d: 0.02, x, y: 0.755, z: 0.65, m: 'metal', c: '#9a978c' }); } B.box({ w: 0.012, h: 0.1, d: 0.02, x: x + (k % 2 ? -0.19 : 0.19), y: 0.5, z: 0.65, m: 'metal', c: '#9a978c' }); }
  w.solid(6.05, 0, 9.35, 0.68);
  w.hot('undersink', 'kitchen', { x: 7.51, y: 0.45, z: 0.62, hx: 0.24, hy: 0.34, hz: 0.08 }); w.hot('drawer', 'kitchen', { x: 8.535, y: 0.76, z: 0.63, hx: 0.24, hy: 0.08, hz: 0.08 });
  // Sink
  B.box({ w: 0.58, h: 0.012, d: 0.44, x: 7.65, y: 0.902, z: 0.36, m: 'metal', c: '#8b8d8a' }); B.box({ w: 0.48, h: 0.014, d: 0.34, x: 7.65, y: 0.903, z: 0.35, m: 'metal', c: '#3a3c3b' }); B.tube({ pts: [[7.65, 0.9, 0.13], [7.65, 1.14, 0.13], [7.65, 1.18, 0.19], [7.65, 1.15, 0.27], [7.65, 1.11, 0.28]], r: 0.012, m: 'metal', c: '#a5a7a4' });
  // Drying plates, jars
  for (let k = 0; k < 5; k++) B.lathe({ x: 8.12 + k * 0.03, y: 1.0, z: 0.34, rz: PI / 2 - 0.12, pts: [[0, 0], [0.05, 0], [0.1, 0.012]], seg: 18, m: 'ceramic', c: k % 2 ? '#a9b0a6' : '#c9c4b2', solid: false });
  for (let k = 0; k < 4; k++) { B.cyl({ r: 0.042, h: 0.12, x: 8.62 + k * 0.11, y: 0.905, z: 0.2, m: 'jar', seg: 12 }); B.cyl({ r: 0.038, h: 0.07 + k * 0.01, x: 8.62 + k * 0.11, y: 0.908, z: 0.2, m: 'paper', c: ['#8c5a28', '#b89a52', '#6d2f1f', '#d1c6a8'][k], seg: 12 }); B.cyl({ r: 0.044, h: 0.018, x: 8.62 + k * 0.11, y: 1.025, z: 0.2, m: 'metal', c: '#6c6a5e', seg: 12 }); }
  B.quad({ w: 3.28, h: 0.58, x: 7.7, y: 1.2, z: 0.0675, ry: PI, m: 'tile', uvScale: 0.96 });
  // Gas stove
  B.box({ w: 0.6, h: 0.86, d: 0.56, x: 6.41, z: 0.36, m: 'satin', c: '#b7b3a4' }); B.box({ w: 0.6, h: 0.03, d: 0.56, x: 6.41, y: 0.86, z: 0.36, m: 'satin', c: '#24221f' }); B.box({ w: 0.48, h: 0.42, d: 0.012, x: 6.41, y: 0.16, z: 0.645, m: 'satin', c: '#1d1c1a' }); B.box({ w: 0.42, h: 0.016, d: 0.03, x: 6.41, y: 0.62, z: 0.665, m: 'metal', c: '#9a978c' });
  for (let k = 0; k < 4; k++) B.cyl({ r: 0.02, h: 0.022, x: 6.23 + k * 0.12, y: 0.745, z: 0.65, rx: PI / 2, m: 'plastic', c: '#201f1d', seg: 12 });
  for (const [x, z] of [[6.27, 0.24], [6.55, 0.24], [6.27, 0.48], [6.55, 0.48]]) { B.cyl({ r: 0.05, h: 0.012, x, y: 0.89, z, m: 'metal', c: '#3a3936', seg: 14 }); B.box({ w: 0.2, h: 0.01, d: 0.012, x, y: 0.912, z, m: 'metal', c: '#1a1a19', b: 0, ao: false }); B.box({ w: 0.012, h: 0.01, d: 0.2, x, y: 0.912, z, m: 'metal', c: '#1a1a19', b: 0, ao: false }); }
  B.lathe({ x: 6.27, y: 0.922, z: 0.24, pts: [[0, 0], [0.085, 0], [0.095, 0.03], [0.08, 0.1], [0.03, 0.125], [0.014, 0.14], [0, 0.15]], seg: 20, m: 'metal', c: '#8f3f2e' }); B.tube({ pts: [[6.27, 1.02, 0.17], [6.27, 1.12, 0.18], [6.27, 1.13, 0.3], [6.27, 1.02, 0.31]], r: 0.007, m: 'plastic', c: '#201f1d' });
  w.hot('stove', 'kitchen', { x: 6.45, y: 0.95, z: 0.4, hx: 0.24, hy: 0.12, hz: 0.24 });
  // Wall units
  for (const [x, ww] of [[6.45, 0.78], [8.84, 0.9]]) { B.box({ w: ww, h: 0.7, d: 0.32, x, y: 1.5, z: 0.23, m: 'paint', c: cab }); for (const s of [-1, 1]) { B.box({ w: ww / 2 - 0.02, h: 0.66, d: 0.016, x: x + s * ww / 4, y: 1.52, z: 0.4, m: 'paint', c: '#8d9a87', b: 0.005 }); B.box({ w: 0.012, h: 0.09, d: 0.02, x: x + s * 0.045, y: 1.56, z: 0.415, m: 'metal', c: '#9a978c' }); } }
  // Fridge
  B.box({ w: 0.6, h: 1.7, d: 0.62, x: 6.38, y: 0.03, z: 3.78, m: 'satin', c: '#a9a898', b: 0.02 }); B.box({ w: 0.03, h: 1.14, d: 0.6, x: 6.69, y: 0.05, z: 3.78, m: 'satin', c: '#b7b6a6', b: 0.012 }); B.box({ w: 0.018, h: 0.32, d: 0.02, x: 6.72, y: 0.8, z: 3.53, m: 'metal', c: '#8b8d8a' });
  for (const [y, z, c] of [[1.0, 3.86, '#7b3b2f'], [0.92, 3.98, '#2f5b63'], [1.05, 3.72, '#a98845']]) B.box({ w: 0.006, h: 0.03, d: 0.03, x: 6.708, y, z, m: 'plastic', c, ao: false });
  B.quad({ w: 0.12, h: 0.085, x: 6.7065, y: 0.9, z: 3.82, ry: -PI / 2, rz: 0.06, m: 'photo_jasmine' });
  w.solid(6.05, 3.44, 6.74, 4.16);
  // Table and stools
  B.box({ w: 0.56, h: 0.028, d: 0.86, x: 9.04, y: 0.72, z: 1.36, m: 'wood', b: 0.01 }); legs(B, 9.04, 1.36, 0.52, 0.8, 0.72, 0.02); w.solid(8.76, 0.92, 9.34, 1.8);
  for (const [x, z] of [[8.52, 1.14], [8.98, 2.06]]) { B.cyl({ r: 0.15, h: 0.03, x, y: 0.43, z, m: 'wood', seg: 18 }); for (let k = 0; k < 3; k++) { const a = k * 2.1; B.tube({ pts: [[x + Math.cos(a) * 0.14, 0, z + Math.sin(a) * 0.14], [x + Math.cos(a) * 0.08, 0.43, z + Math.sin(a) * 0.08]], r: 0.012, m: 'wood' }); } }
  w.solid(8.4, 1.02, 8.64, 1.26);
  B.cyl({ r: 0.034, r1: 0.037, h: 0.075, x: 8.95, y: 0.75, z: 1.2, m: 'ceramic', c: '#c9c4b2' }); B.cyl({ r: 0.09, r1: 0.1, h: 0.014, x: 9.05, y: 0.75, z: 1.52, m: 'ceramic', c: '#a9b0a6', seg: 18 });
  // Calendar
  B.quad({ w: 0.3, h: 0.42, x: 8.85, y: 1.5, z: 4.127, m: 'calendar' }); B.cyl({ r: 0.006, h: 0.012, x: 8.85, y: 1.715, z: 4.12, rx: PI / 2, m: 'metal', c: '#8a6a34', seg: 8 }); w.hot('calendar', 'kitchen', { x: 8.85, y: 1.5, z: 4.11, hx: 0.17, hy: 0.23, hz: 0.04 });
  // Fluorescent fitting
  B.box({ w: 1.2, h: 0.05, d: 0.1, x: 7.8, y: 2.64, z: 2.1, m: 'paint', c: '#a5a294' }); B.cyl({ r: 0.016, h: 1.12, x: 7.8, y: 2.62 - 0.56, z: 2.1, rz: PI / 2, m: 'bulb_kitchen', seg: 10 });
  // Net curtain
  curtain(B, { a: 6.95, b: 7.3, axis: 'z', at: 0.1, y0: 1.2, y1: 2.14, c: '#8b8a78', folds: 5, amp: 0.018 }); curtain(B, { a: 8.02, b: 8.36, axis: 'z', at: 0.1, y0: 1.2, y1: 2.14, c: '#8b8a78', folds: 5, amp: 0.018, seed: 3 });
  B.finish();
  const D = movable(w, 'kitchen', 'freezer', 6.7, 1.22, 3.48);
  D.box({ w: 0.03, h: 0.48, d: 0.6, z: 0.3, m: 'satin', c: '#b7b6a6', b: 0.012 }); D.box({ w: 0.018, h: 0.2, d: 0.02, x: 0.03, y: 0.05, z: 0.05, m: 'metal', c: '#8b8d8a' }); D.finish(); w.nodes.freezer = D.node;
  w.hot('freezer', 'kitchen', { x: 6.68, y: 1.46, z: 3.78, hx: 0.08, hy: 0.24, hz: 0.3 });
  const K = movable(w, 'kitchen', 'flame', 6.55, 0.915, 0.48); for (let k = 0; k < 10; k++) { const a = k * 0.628; K.lathe({ x: Math.cos(a) * 0.042, z: Math.sin(a) * 0.042, pts: [[0, 0], [0.007, 0.006], [0, 0.032]], seg: 6, m: 'flame' }); } K.finish(); K.node.setEnabled(false); w.nodes.flame = K.node;
  const I = movable(w, 'kitchen', 'ice', 6.55, 0.925, 0.48); I.cyl({ r: 0.085, r1: 0.1, h: 0.05, m: 'metal', c: '#77766e', seg: 18 }); I.soft({ w: 0.12, h: 0.07, d: 0.1, y: 0.02, e: 0.4, m: 'ice' }); I.finish(); I.node.setEnabled(false); w.nodes.ice = I.node;
}

function utility(w) {
  const B = new Builder(w, 'utility', 'props');
  // Washing machine
  B.box({ w: 0.58, h: 0.84, d: 0.58, x: 9.8, y: 0.01, z: 0.42, m: 'satin', c: '#a8a89c', b: 0.02 }); B.lathe({ x: 9.8, y: 0.44, z: 0.71, rx: PI / 2, pts: [[0.13, 0], [0.19, 0], [0.2, 0.02], [0.17, 0.035], [0.135, 0.02]], seg: 26, m: 'metal', c: '#8f918b' }); B.lathe({ x: 9.8, y: 0.44, z: 0.71, rx: PI / 2, pts: [[0, -0.01], [0.135, 0.01]], seg: 26, m: 'satin', c: '#101314' }); B.box({ w: 0.5, h: 0.07, d: 0.01, x: 9.8, y: 0.74, z: 0.713, m: 'plastic', c: '#5d6260' });
  w.solid(9.46, 0.06, 10.12, 0.74);
  B.cyl({ r: 0.17, h: 0.32, x: 9.85, y: 0.85, z: 0.4, r1: 0.2, m: 'fabric', c: '#8d7b58', seg: 16 });
  // Shelf, tools, paint
  for (const y of [0.42, 0.86, 1.3]) B.box({ w: 1.4, h: 0.025, d: 0.32, x: 11.15, y, z: 3.96, m: 'wood', c: DARKWOOD }); for (const x of [10.47, 11.83]) for (const z of [3.83, 4.1]) B.box({ w: 0.03, h: 1.6, d: 0.03, x, z, m: 'metal', c: '#55534b' });
  w.solid(10.42, 3.78, 11.9, 4.16);
  const can = (x, y, z) => { B.cyl({ r: 0.075, h: 0.15, x, y, z, m: 'paintcan', seg: 18, uvScale: 0.47 }); B.cyl({ r: 0.079, h: 0.01, x, y: y + 0.15, z, m: 'metal', c: '#8c8a80', seg: 18 }); };
  can(11.55, 0.885, 3.94); can(11.7, 0.445, 3.96); can(11.36, 0.885, 4.0);
  B.box({ w: 0.24, h: 0.02, d: 0.1, x: 11.05, y: 1.327, z: 3.94, m: 'paint', c: '#c9c4b2' }); B.cyl({ r: 0.028, h: 0.2, x: 11.05, y: 1.265, z: 3.88, rz: PI / 2, m: 'fabric', c: '#c9c4b2', seg: 10 });
  B.quad({ w: 0.1, h: 0.032, x: 11.62, y: 1.352, z: 3.86, rx: 0.5, m: 'nameplate' }); w.hot('nameplate', 'utility', { x: 11.62, y: 1.36, z: 3.88, hx: 0.09, hy: 0.06, hz: 0.07 });
  B.quad({ w: 0.21, h: 0.295, x: 10.85, y: 1.72, z: 4.132, rz: 0.03, m: 'invoice' }); w.hot('invoice', 'utility', { x: 10.85, y: 1.72, z: 4.12, hx: 0.13, hy: 0.17, hz: 0.04 });
  // Breaker panel, conduit, meter
  B.box({ w: 0.07, h: 0.56, d: 0.4, x: 11.905, y: 1.2, z: 2.35, m: 'metal', c: '#7a807a', b: 0.008 }); B.quad({ w: 0.37, h: 0.53, x: 11.868, y: 1.48, z: 2.35, ry: PI / 2, m: 'panel' });
  B.tube({ pts: [[11.9, 1.76, 2.3], [11.9, 2.62, 2.3], [10.75, 2.66, 2.3]], r: 0.014, m: 'metal', c: '#77766e' }); B.tube({ pts: [[11.9, 1.2, 2.42], [11.9, 0.3, 2.42], [11.9, 0.2, 1.7]], r: 0.012, m: 'metal', c: '#77766e' }); w.hot('breaker', 'utility', { x: 11.88, y: 1.48, z: 2.35, hx: 0.08, hy: 0.3, hz: 0.22 });
  // Water heater and pipes
  B.lathe({ x: 11.6, y: 1.35, z: 0.42, pts: [[0, 0], [0.14, 0], [0.2, 0.04], [0.2, 0.7], [0.14, 0.74], [0, 0.74]], seg: 20, m: 'satin', c: '#9a978a' }); B.tube({ pts: [[11.55, 1.36, 0.42], [11.55, 0.6, 0.42], [11.55, 0.1, 0.2]], r: 0.012, m: 'metal', c: '#8a5a34' }); B.tube({ pts: [[11.65, 1.36, 0.42], [11.65, 0.8, 0.42], [11.65, 0.1, 0.24]], r: 0.012, m: 'metal', c: '#8a5a34' });
  w.solid(11.42, 0.06, 11.94, 0.62);
  // Mop, bucket
  B.cyl({ r: 0.12, r1: 0.15, h: 0.24, x: 11.68, z: 1.05, m: 'plastic', c: '#3b5560', seg: 18 }); B.tube({ pts: [[11.68, 0.05, 1.05], [11.86, 1.35, 1.22]], r: 0.011, m: 'wood' });
  // Pendant bulb
  B.tube({ pts: [[10.7, 2.7, 2.1], [10.7, 2.36, 2.1]], r: 0.004, m: 'plastic', c: '#1a1a19' }); B.cyl({ r: 0.018, h: 0.05, x: 10.7, y: 2.32, z: 2.1, m: 'plastic', c: '#1a1a19', seg: 10 }); B.soft({ w: 0.066, h: 0.09, d: 0.066, x: 10.7, y: 2.235, z: 2.1, e: 1, m: 'bulb_utility' });
  // Service lift surround and shutter
  B.box({ w: 0.08, h: 1.72, d: 0.06, x: 10.36, z: 0.085, m: 'metal', c: '#5d5f58' }); B.box({ w: 0.08, h: 1.72, d: 0.06, x: 11.34, z: 0.085, m: 'metal', c: '#5d5f58' }); B.box({ w: 1.06, h: 0.09, d: 0.06, x: 10.85, y: 1.68, z: 0.085, m: 'metal', c: '#5d5f58' });
  B.box({ w: 0.07, h: 0.12, d: 0.02, x: 11.44, y: 1.1, z: 0.075, m: 'metal', c: '#7a807a' }); B.cyl({ r: 0.014, h: 0.012, x: 11.44, y: 1.155, z: 0.09, rx: PI / 2, m: 'liftled', seg: 12 });
  B.box({ w: 0.9, h: 1.68, d: 0.01, x: 10.85, z: 0.066, m: 'satin', c: '#050505', b: 0 });
  B.finish();
  const G = movable(w, 'utility', 'shutter', 10.85, 0, 0.09); for (let k = 0; k < 14; k++) G.box({ w: 0.89, h: 0.115, d: 0.016, y: k * 0.12, m: 'metal', c: '#6d6f68', b: 0.01 }); G.box({ w: 0.2, h: 0.02, d: 0.03, y: 0.3, z: 0.016, m: 'metal', c: '#2a2a28' }); G.finish(); w.nodes.shutter = G.node;
  const P = movable(w, 'utility', 'boards', 10.85, 0, 0.13); for (const [y, r] of [[0.32, 0.05], [0.78, -0.07], [1.22, 0.04]]) { P.box({ w: 1.12, h: 0.15, d: 0.022, y, rz: r, m: 'woodlight', c: '#b79c7a', b: 0.004 }); for (const x of [-0.5, 0.5]) P.cyl({ r: 0.006, h: 0.01, x, y: y + 0.07 + r * x, z: 0.014, rx: PI / 2, m: 'metal', c: '#3a3936', seg: 6 }); } P.finish(); w.nodes.boards = P.node;
  w.hot('lift', 'utility', { x: 10.85, y: 0.95, z: 0.12, hx: 0.5, hy: 0.75, hz: 0.1 });
  const T = movable(w, 'utility', 'toolbox', 10.8, 0.885, 3.93, 0.1); T.box({ w: 0.4, h: 0.15, d: 0.19, m: 'metal', c: '#8a3a2a', b: 0.012 }); T.box({ w: 0.41, h: 0.03, d: 0.2, y: 0.15, m: 'metal', c: '#732f22' }); T.tube({ pts: [[-0.09, 0.17, 0], [-0.09, 0.22, 0], [0.09, 0.22, 0], [0.09, 0.17, 0]], r: 0.008, m: 'metal', c: '#2a2a28' }); T.finish();
  w.hot('toolbox', 'utility', { x: 10.8, y: 0.98, z: 3.92, hx: 0.22, hy: 0.13, hz: 0.12 });
}

function bedroom(w) {
  const B = new Builder(w, 'bedroom', 'props');
  // Bed
  B.box({ w: 2.0, h: 0.22, d: 1.46, x: 1.1, y: 0.2, z: 8.0, m: 'wood', c: DARKWOOD }); B.box({ w: 0.06, h: 1.12, d: 1.56, x: 0.1, z: 8.0, m: 'wood' }); B.box({ w: 0.03, h: 0.5, d: 1.24, x: 0.135, y: 0.5, z: 8.0, m: 'wood', c: '#c9b9ab' }); B.box({ w: 0.05, h: 0.62, d: 1.56, x: 2.12, z: 8.0, m: 'wood' });
  B.soft({ w: 1.94, h: 0.24, d: 1.42, x: 1.12, y: 0.4, z: 8.0, m: 'fabric', c: '#b9b2a0', e: 0.12, eh: 0.3, seg: 26 });
  B.sheet({ m: 'quilt', su: 28, sv: 26, uw: 1.35, vh: 1.9, fn: (s, t) => { const q = (t - 0.5) * 1.92, over = Math.max(0, Math.abs(q) - 0.71); const x = 0.78 + s * 1.3; return [x, 0.676 - over * 1.35 + (Math.sin(x * 9 + q * 4) * 0.012 + Math.sin(q * 13 + x * 3) * 0.007) * (over ? 0.4 : 1), 8.0 + Math.sign(q) * Math.min(Math.abs(q), 0.725 + over * 0.12)]; } });
  B.soft({ w: 0.42, h: 0.16, d: 0.62, x: 0.42, y: 0.61, z: 7.66, ry: 0.08, rz: 0.12, m: 'fabric', c: '#cfc7b4', e: 0.35, eh: 0.6 }); B.soft({ w: 0.42, h: 0.16, d: 0.62, x: 0.42, y: 0.61, z: 8.34, ry: -0.1, rz: 0.12, m: 'fabric', c: '#cfc7b4', e: 0.35, eh: 0.6 });
  w.solid(0.06, 7.2, 2.2, 8.8); w.hot('underbed', 'bedroom', { x: 1.5, y: 0.14, z: 7.32, hx: 0.42, hy: 0.14, hz: 0.12 });
  B.tube({ pts: [[1.2, 0.03, 7.42], [1.75, 0.03, 7.36], [1.8, 0.05, 7.35]], r: 0.012, m: 'metal', c: '#7b2f24' });
  // Nightstand
  B.box({ w: 0.4, h: 0.5, d: 0.4, x: 0.3, z: 6.9, m: 'wood', c: DARKWOOD }); B.box({ w: 0.44, h: 0.025, d: 0.44, x: 0.3, y: 0.5, z: 6.9, m: 'wood' }); for (const y of [0.08, 0.29]) { B.box({ w: 0.014, h: 0.17, d: 0.35, x: 0.505, y, z: 6.9, m: 'wood' }); B.cyl({ r: 0.013, h: 0.018, x: 0.52, y: y + 0.08, z: 6.9, rz: PI / 2, m: 'metal', c: '#a37d3e', seg: 10 }); }
  w.solid(0.06, 6.68, 0.54, 7.12); w.hot('nightstand', 'bedroom', { x: 0.42, y: 0.4, z: 6.9, hx: 0.13, hy: 0.16, hz: 0.2 });
  B.lathe({ x: 0.24, y: 0.525, z: 6.94, pts: [[0, 0], [0.065, 0], [0.07, 0.02], [0.03, 0.05], [0.045, 0.13], [0.018, 0.21], [0.012, 0.26]], seg: 16, m: 'ceramic', c: '#4f6b66' }); lampshade(B, 0.24, 0.79, 6.94, 0.13, 0.085, 0.16, '#d2ad7c'); B.soft({ w: 0.055, h: 0.075, d: 0.055, x: 0.24, y: 0.82, z: 6.94, e: 1, m: 'bulb_bedroom' });
  B.box({ w: 0.12, h: 0.022, d: 0.17, x: 0.38, y: 0.525, z: 6.78, ry: 0.3, m: 'paper', c: '#3d4a5e' });
  // Dresser and mirror
  B.box({ w: 0.92, h: 0.76, d: 0.4, x: 3.78, z: 9.02, m: 'wood', c: DARKWOOD }); B.box({ w: 0.98, h: 0.03, d: 0.44, x: 3.78, y: 0.76, z: 9.01, m: 'wood' }); for (const y of [0.06, 0.29, 0.52]) for (const s of [-1, 1]) { B.box({ w: 0.43, h: 0.2, d: 0.014, x: 3.78 + s * 0.225, y, z: 8.815, m: 'wood' }); B.cyl({ r: 0.012, h: 0.016, x: 3.78 + s * 0.225, y: y + 0.09, z: 8.8, rx: PI / 2, m: 'metal', c: '#a37d3e', seg: 10 }); }
  frame(B, { x: 3.78, y: 1.35, z: 9.222, w: 0.62, h: 0.78, face: 'S', m: 'mirror' }); w.solid(3.28, 8.78, 4.36, 9.26);
  B.box({ w: 0.21, h: 0.16, d: 0.014, x: 3.52, y: 0.79, z: 8.98, rx: 0.16, m: 'wood', c: '#c7a56a' }); B.quad({ w: 0.175, h: 0.125, x: 3.52, y: 0.872, z: 8.969, rx: 0.16, m: 'photo_jasmine' }); w.hot('firstPhoto', 'bedroom', { x: 3.52, y: 0.88, z: 8.97, hx: 0.13, hy: 0.11, hz: 0.07 });
  for (const [x, h, c] of [[3.9, 0.11, '#7b3b2f'], [3.99, 0.08, '#4f6b66'], [4.07, 0.13, '#a98845']]) B.lathe({ x, y: 0.79, z: 9.05, pts: [[0, 0], [0.022, 0], [0.024, h * 0.6], [0.008, h * 0.75], [0.01, h]], seg: 10, m: 'jar', c });
  // Wardrobe
  for (const q of [[0.03, 2.06, 1.24, 4.32, 0, 6.52], [0.56, 2.06, 0.025, 4.05, 0, 5.912], [0.56, 2.06, 0.025, 4.05, 0, 7.128], [0.56, 0.06, 1.24, 4.05, 0, 6.52], [0.56, 0.03, 1.24, 4.05, 2.03, 6.52], [0.52, 0.02, 1.2, 4.06, 0.34, 6.52]]) B.box({ w: q[0], h: q[1], d: q[2], x: q[3], y: q[4], z: q[5], m: 'wood', c: DARKWOOD, ao: false });
  B.tube({ pts: [[4.05, 1.86, 5.93], [4.05, 1.86, 7.11]], r: 0.012, m: 'metal', c: '#8d7a55' });
  [[6.08, '#2f6a45', 0.78], [6.2, '#8a3f33', 0.92], [6.33, '#b8a988', 1.12], [6.47, '#3b3f55', 0.98], [6.98, '#5b5a3c', 0.86]].forEach(([z, c, l], k) => {
    B.sheet({ fn: (u, v) => { const g = u * Math.PI * 2, sh = Math.min(1, v * 7 + 0.25), w = (0.19 + 0.02 * v) * sh, t = (0.022 + 0.03 * v) * (1 + 0.25 * Math.sin(g * 5 + k)); return [4.05 + Math.cos(g) * w, 1.8 - v * l + 0.03 * (1 - sh), z + Math.sin(g) * t]; }, su: 40, sv: 8, m: 'fabric', c });
    B.tube({ pts: [[4.05, 1.8, z], [4.05, 1.89, z], [4.07, 1.875, z]], r: 0.004, seg: 5, m: 'metal', c: '#b0b0a8' });
  });
  B.box({ w: 0.3, h: 0.17, d: 0.36, x: 4.04, y: 0.36, z: 6.8, m: 'paper', c: '#7a5e42' }); for (const z of [6.1, 6.32]) for (const o of [0, 0.095]) B.soft({ w: 0.24, h: 0.07, d: 0.08, x: 4.02, y: 0.06, z: z + o, m: 'fabric', c: '#2c2622', e: 0.6 }); B.box({ w: 0.62, h: 0.06, d: 1.32, x: 4.03, y: 2.06, z: 6.52, m: 'wood' }); w.solid(3.74, 5.88, 4.36, 7.16);
  // Window, sill, candle and matches
  B.tube({ pts: [[1.4, 2.32, 9.16], [3.35, 2.32, 9.16]], r: 0.011, m: 'metal', c: '#6d5427' }); curtain(B, { a: 1.45, b: 1.85, axis: 'z', at: 9.15, y0: 0.4, y1: 2.32, c: '#6f5648', folds: 5 }); curtain(B, { a: 2.95, b: 3.3, axis: 'z', at: 9.15, y0: 0.4, y1: 2.32, c: '#6f5648', folds: 4, seed: 2 });
  B.cyl({ r: 0.02, h: 0.05, x: 2.3, y: 0.9, z: 9.19, m: 'paper', c: '#cfc7b4', seg: 12 }); B.cyl({ r: 0.045, r1: 0.05, h: 0.008, x: 2.3, y: 0.9, z: 9.19, m: 'ceramic', c: '#6c7f79', seg: 16 });
  // Low rug, slippers, book stack
  B.quad({ w: 1.5, h: 1.0, x: 2.95, y: 0.008, z: 7.85, rx: PI / 2, ry: PI / 2, m: 'rug', c: '#b9b9c9' }); for (const s of [0, 0.12]) B.soft({ w: 0.09, h: 0.035, d: 0.23, x: 2.35 + s, y: 0.012, z: 7.55 + s * 0.4, ry: 0.2 + s, m: 'fabric', c: '#7b3b2f', e: 0.7 });
  for (let k = 0; k < 6; k++) B.box({ w: 0.2, h: 0.03, d: 0.15, x: 0.34, y: k * 0.031, z: 6.2, ry: (rnd() - 0.5) * 0.5, m: 'paper', c: ['#5a2b26', '#2f3f4b', '#6d5a34', '#39432f', '#7a7060', '#43303f'][k] });
  for (const [x, y, a, b, p, t] of [[0.6, 1.62, 0.42, 0.3, 'photo_rain', 0.03], [1.15, 1.7, 0.24, 0.32, 'photo_street', -0.02], [1.6, 1.58, 0.3, 0.22, 'photo_kite', 0]]) B.quad({ w: b > a ? a : a, h: b, x: 0.0665, y, z: 7.4 + x * 0.7, ry: -PI / 2, rz: t, m: p });
  B.lathe({ x: 2.2, y: 2.7, z: 7.4, pts: [[0, 0], [0.16, 0], [0.15, -0.05], [0, -0.09]], seg: 22, m: 'bulb_bedroom2', solid: false });
  B.finish();
  // Wardrobe doors open for a look inside
  for (const [k, z, s] of [['wardL', 5.91, 1], ['wardR', 7.13, -1]]) { const D = movable(w, 'bedroom', k, 3.765, 0.06, z); D.box({ w: 0.022, h: 1.96, d: 0.6, z: s * 0.305, m: 'wood' }); D.box({ w: 0.012, h: 1.6, d: 0.42, x: -0.014, y: 0.18, z: s * 0.305, m: 'wood', c: '#c9b9ab' }); D.cyl({ r: 0.012, h: 0.02, x: -0.025, y: 0.98, z: s * 0.55, rz: PI / 2, m: 'metal', c: '#a37d3e', seg: 10 }); D.finish(); w.nodes[k] = D.node; }
  w.hot('wardrobe', 'bedroom', { x: 3.78, y: 1.05, z: 6.52, hx: 0.1, hy: 0.95, hz: 0.6 });
  const M = movable(w, 'bedroom', 'matches', 2.62, 0.9, 9.2, 0.5); M.box({ w: 0.055, h: 0.016, d: 0.038, m: 'paper', c: '#a33a28' }); M.box({ w: 0.056, h: 0.008, d: 0.03, y: 0.004, m: 'paper', c: '#d1c6a8' }); M.finish(); w.nodes.matches = M.node; w.hot('matches', 'bedroom', { x: 2.62, y: 0.92, z: 9.19, hx: 0.09, hy: 0.06, hz: 0.07 });
}

function bath(w) {
  const B = new Builder(w, 'bath', 'props'), por = '#c3c2b4';
  // Tub
  B.box({ w: 1.86, h: 0.5, d: 0.08, x: 5.98, z: 8.5, m: 'ceramic', c: por, b: 0.02 }); B.box({ w: 1.86, h: 0.5, d: 0.08, x: 5.98, z: 9.18, m: 'ceramic', c: por, b: 0.02 }); B.box({ w: 0.1, h: 0.5, d: 0.72, x: 5.1, z: 8.84, m: 'ceramic', c: por, b: 0.02 }); B.box({ w: 0.12, h: 0.5, d: 0.72, x: 6.85, z: 8.84, m: 'ceramic', c: por, b: 0.02 }); B.box({ w: 1.7, h: 0.06, d: 0.64, x: 5.98, y: 0.08, z: 8.84, m: 'ceramic', c: '#a9a898' }); B.soft({ w: 1.92, h: 0.06, d: 0.1, x: 5.98, y: 0.48, z: 8.5, m: 'ceramic', c: por, e: 0.25 });
  B.tube({ pts: [[6.9, 0.7, 8.84], [6.78, 0.72, 8.84], [6.74, 0.66, 8.84]], r: 0.016, m: 'metal', c: '#9a9c98' }); w.solid(5.03, 8.44, 6.95, 9.26);
  B.tube({ pts: [[5.02, 2.05, 8.41], [6.94, 2.05, 8.41]], r: 0.01, m: 'metal', c: '#9a9c98' }); curtain(B, { a: 5.75, b: 6.88, axis: 'z', at: 8.405, y0: 0.14, y1: 2.05, c: '#8f9488', folds: 11, amp: 0.028 });
  // Sink
  B.soft({ w: 0.44, h: 0.17, d: 0.56, x: 6.7, y: 0.68, z: 7.3, m: 'ceramic', c: por, e: 0.4, eh: 0.4 }); B.soft({ w: 0.32, h: 0.06, d: 0.42, x: 6.68, y: 0.8, z: 7.3, m: 'ceramic', c: '#8f8e82', e: 0.7 }); B.cyl({ r: 0.07, r1: 0.055, h: 0.68, x: 6.78, z: 7.3, m: 'ceramic', c: por, seg: 16 }); B.tube({ pts: [[6.88, 0.84, 7.3], [6.88, 0.95, 7.3], [6.8, 0.96, 7.3], [6.77, 0.93, 7.3]], r: 0.011, m: 'metal', c: '#9a9c98' }); B.tube({ pts: [[6.9, 0.35, 7.42], [6.72, 0.32, 7.42], [6.7, 0.5, 7.4], [6.7, 0.68, 7.38]], r: 0.016, m: 'metal', c: '#77766e' });
  w.solid(6.46, 7.02, 6.95, 7.58); w.hot('pipes', 'bath', { x: 6.72, y: 0.3, z: 7.3, hx: 0.18, hy: 0.28, hz: 0.26 });
  // Toilet
  B.soft({ w: 0.46, h: 0.4, d: 0.36, x: 6.56, z: 6.3, m: 'ceramic', c: por, e: 0.55, eh: 0.3 }); B.soft({ w: 0.46, h: 0.05, d: 0.38, x: 6.56, y: 0.39, z: 6.3, m: 'ceramic', c: '#a9a898', e: 0.55 }); B.box({ w: 0.17, h: 0.36, d: 0.4, x: 6.85, y: 0.4, z: 6.3, m: 'ceramic', c: por, b: 0.02 }); w.solid(6.34, 6.1, 6.95, 6.52);
  // Mat, basket, towel
  B.soft({ w: 0.5, h: 0.02, d: 0.75, x: 5.95, y: 0.004, z: 7.35, m: 'fabric', c: '#6c7f79', e: 0.15 }); B.cyl({ r: 0.15, r1: 0.18, h: 0.48, x: 4.72, z: 6.95, m: 'fabric', c: '#8d7b58', seg: 18 }); w.solid(4.52, 6.75, 4.92, 7.12);
  B.tube({ pts: [[4.52, 1.3, 6.0], [4.52, 1.3, 6.6]], r: 0.009, m: 'metal', c: '#9a9c98' }); B.sheet({ m: 'fabric', c: '#7b5a4c', su: 10, sv: 8, uw: 0.45, vh: 0.6, fn: (s, t) => [4.54 + Math.sin(s * 12) * 0.008, 0.72 + t * 0.6, 6.06 + s * 0.44] });
  B.box({ w: 0.04, h: 0.06, d: 0.34, x: 6.915, y: 2.06, z: 7.3, m: 'metal', c: '#77766e' }); B.cyl({ r: 0.022, h: 0.3, x: 6.89, y: 1.94, z: 7.3, rx: PI / 2, m: 'bulb_bath', seg: 10 });
  B.finish();
  const C = movable(w, 'bath', 'medicine', 6.93, 1.32, 7.02); C.box({ w: 0.03, h: 0.62, d: 0.56, x: -0.03, z: 0.28, m: 'paint', c: '#a9a898' }); C.quad({ w: 0.51, h: 0.57, x: -0.047, y: 0.31, z: 0.28, ry: PI / 2, m: 'bathmirror' }); C.finish(); w.nodes.medicine = C.node;
  w.hot('medicine', 'bath', { x: 6.88, y: 1.63, z: 7.3, hx: 0.08, hy: 0.32, hz: 0.29 });
}

function darkroom(w) {
  const B = new Builder(w, 'darkroom', 'props');
  // Wet bench with trays
  B.box({ w: 2.8, h: 0.04, d: 0.6, x: 8.5, y: 0.84, z: 8.93, m: 'wood', c: DARKWOOD }); B.box({ w: 2.8, h: 0.03, d: 0.5, x: 8.5, y: 0.28, z: 8.95, m: 'wood', c: DARKWOOD }); for (const x of [7.18, 8.5, 9.82]) for (const z of [8.68, 9.18]) B.box({ w: 0.055, h: 0.84, d: 0.055, x, z, m: 'wood' }); w.solid(7.06, 8.6, 9.94, 9.26);
  const tray = (x, c) => { for (const s of [-1, 1]) { B.box({ w: 0.46, h: 0.055, d: 0.014, x, y: 0.88, z: 8.9 + s * 0.17, m: 'plastic', c }); B.box({ w: 0.014, h: 0.055, d: 0.34, x: x + s * 0.225, y: 0.88, z: 8.9, m: 'plastic', c }); } B.box({ w: 0.44, h: 0.01, d: 0.33, x, y: 0.88, z: 8.9, m: 'plastic', c }); };
  tray(7.6, '#8f8f86'); tray(8.2, '#8a4a3c'); tray(8.8, '#4f6b66');
  B.quad({ w: 0.29, h: 0.2, x: 8.2, y: 0.905, z: 8.9, rx: PI / 2, ry: 0.06, m: 'develop' }); w.hot('tray', 'darkroom', { x: 8.2, y: 0.93, z: 8.9, hx: 0.24, hy: 0.07, hz: 0.18 });
  for (let k = 0; k < 6; k++) B.lathe({ x: 9.25 + (k % 3) * 0.13, y: 0.88, z: 8.82 + Math.floor(k / 3) * 0.16, pts: [[0, 0], [0.042, 0], [0.045, 0.02], [0.045, 0.14], [0.016, 0.19], [0.016, 0.22], [0, 0.22]], seg: 12, m: 'jar', c: ['#4a2f1a', '#2f3b33', '#5a3a1a'][k % 3] });
  for (let k = 0; k < 4; k++) B.box({ w: 0.36, h: 0.06, d: 0.3, x: 7.6 + k * 0.55, y: 0.31, z: 8.95, ry: (rnd() - 0.5) * 0.3, m: 'paper', c: ['#7b6b45', '#2f3b33', '#5a2b26', '#8a8372'][k] });
  // Enlarger bench
  B.box({ w: 0.6, h: 0.04, d: 1.3, x: 7.4, y: 0.76, z: 7.5, m: 'wood', c: DARKWOOD }); for (const x of [7.16, 7.64]) for (const z of [6.92, 8.08]) B.box({ w: 0.05, h: 0.76, d: 0.05, x, z, m: 'wood' }); w.solid(7.06, 6.84, 7.72, 8.16);
  B.box({ w: 0.42, h: 0.03, d: 0.38, x: 7.4, y: 0.8, z: 7.15, m: 'plastic', c: '#2b2a28' }); B.box({ w: 0.035, h: 0.72, d: 0.035, x: 7.18, y: 0.82, z: 7.15, m: 'metal', c: '#8b8d8a' }); B.box({ w: 0.26, h: 0.05, d: 0.09, x: 7.3, y: 1.24, z: 7.15, m: 'metal', c: '#3a3936' }); B.lathe({ x: 7.42, y: 1.14, z: 7.15, pts: [[0, 0], [0.03, 0], [0.034, 0.05], [0.085, 0.1], [0.09, 0.24], [0.06, 0.34], [0, 0.36]], seg: 18, m: 'metal', c: '#4a4a46' }); w.hot('enlarger', 'darkroom', { x: 7.4, y: 1.15, z: 7.15, hx: 0.19, hy: 0.36, hz: 0.19 });
  // Letter desk with the lamp she never turned off
  B.box({ w: 0.56, h: 0.035, d: 1.2, x: 9.64, y: 0.72, z: 7.5, m: 'wood' }); for (const x of [9.42, 9.86]) for (const z of [6.96, 8.04]) B.box({ w: 0.045, h: 0.72, d: 0.045, x, z, m: 'wood' }); w.solid(9.34, 6.88, 9.94, 8.12);
  B.cyl({ r: 0.02, h: 0.1, x: 9.78, y: 0.755, z: 7.95, m: 'ceramic', c: '#4f6b66', seg: 12 }); for (let k = 0; k < 4; k++) B.tube({ pts: [[9.78, 0.8, 7.95], [9.78 + (rnd() - 0.5) * 0.06, 0.93, 7.95 + (rnd() - 0.5) * 0.06]], r: 0.004, seg: 5, m: 'paint', c: '#a98845' });
  B.cyl({ r: 0.15, h: 0.03, x: 9.05, y: 0.46, z: 7.55, m: 'wood', seg: 18 }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; B.tube({ pts: [[9.05 + Math.cos(a) * 0.15, 0, 7.55 + Math.sin(a) * 0.15], [9.05 + Math.cos(a) * 0.08, 0.46, 7.55 + Math.sin(a) * 0.08]], r: 0.012, m: 'wood' }); } w.solid(8.92, 7.42, 9.18, 7.68);
  // Wall of photographs with red thread
  const ph = ['photo_kite', 'photo_cat', 'photo_hall', 'photo_desk', 'photo_rain', 'photo_street', 'photo_jasmine', 'photo_kitchen', 'photo_bed', 'photo_self', 'photo_street', 'photo_kite'];
  const pins = [];
  ph.forEach((p, k) => { const z = 6.85 + (k % 4) * 0.42 + (rnd() - 0.5) * 0.08, y = 1.22 + Math.floor(k / 4) * 0.34 + (rnd() - 0.5) * 0.05; B.quad({ w: 0.25, h: 0.18, x: 9.932, y, z, ry: PI / 2, rz: (rnd() - 0.5) * 0.2, m: p }); pins.push([9.925, y + 0.08, z]); });
  for (const [a, b] of [[0, 5], [5, 2], [2, 7], [7, 10], [4, 9], [9, 3]]) B.tube({ pts: [pins[a], pins[b]], r: 0.0022, seg: 4, m: 'paint', c: '#8d1f18' });
  w.hot('photoWall', 'darkroom', { x: 9.92, y: 1.55, z: 7.5, hx: 0.05, hy: 0.5, hz: 0.85 });
  // Drying lines
  for (const [z, y] of [[6.95, 1.98], [8.2, 2.02]]) { B.tube({ pts: [[7.06, y + 0.04, z], [8.5, y, z], [9.94, y + 0.04, z]], r: 0.0025, seg: 4, m: 'paper', c: '#b3ab95' }); for (let k = 0; k < 7; k++) { const x = 7.35 + k * 0.38 + (rnd() - 0.5) * 0.06; if (z < 7 && x > 8.0 && x < 9.0) continue; B.quad({ w: 0.2, h: 0.28, x, y: y - 0.16, z, ry: (rnd() - 0.5) * 0.4, m: ph[(k * 5 + (z > 7 ? 3 : 0)) % ph.length] }); B.box({ w: 0.012, h: 0.045, d: 0.012, x, y: y - 0.03, z, m: 'wood', c: '#e8d8c0', ao: false }); } }
  // Safelight
  B.box({ w: 0.3, h: 0.16, d: 0.12, x: 8.5, y: 2.2, z: 9.18, m: 'metal', c: '#2b2a28' }); B.quad({ w: 0.26, h: 0.12, x: 8.5, y: 2.28, z: 9.117, m: 'safelight' });
  // Boarded window
  for (let k = 0; k < 4; k++) B.box({ w: 0.9, h: 0.16, d: 0.02, x: 8.5, y: 1.35 + k * 0.175, z: 9.225, rz: (rnd() - 0.5) * 0.04, m: 'woodlight', c: '#8f7a60' });
  B.finish();
  const L = movable(w, 'darkroom', 'letter', 9.6, 0.757, 7.45, 1.45); L.quad({ w: 0.2, h: 0.28, rx: PI / 2, y: 0.002, m: 'letter' }); L.box({ w: 0.24, h: 0.003, d: 0.12, x: 0.2, z: 0.05, ry: 0.4, m: 'paper', c: '#cdbf9f', b: 0 }); L.finish(); w.nodes.letter = L.node; w.hot('letter', 'darkroom', { x: 9.6, y: 0.78, z: 7.45, hx: 0.17, hy: 0.07, hz: 0.2 });
  const K = movable(w, 'darkroom', 'camera', 7.4, 0.8, 7.82, -1.2); K.box({ w: 0.15, h: 0.085, d: 0.045, m: 'plastic', c: '#1d1c1b', b: 0.01 }); K.box({ w: 0.15, h: 0.022, d: 0.046, y: 0.074, m: 'metal', c: '#a5a7a4' }); K.box({ w: 0.05, h: 0.03, d: 0.04, y: 0.09, m: 'metal', c: '#a5a7a4' }); K.lathe({ y: 0.045, z: -0.02, rx: -PI / 2, pts: [[0, 0], [0.034, 0], [0.034, 0.02], [0.03, 0.045], [0.022, 0.045], [0.018, 0.03], [0, 0.03]], seg: 18, m: 'metal', c: '#2a2a28' }); K.tube({ pts: [[-0.075, 0.07, 0], [-0.13, 0.02, 0.06], [-0.05, 0.004, 0.13], [0.09, 0.004, 0.1], [0.075, 0.07, 0]], r: 0.005, m: 'fabric', c: '#5a3a1a' }); K.finish(); w.nodes.camera = K.node; w.hot('camera', 'darkroom', { x: 7.4, y: 0.86, z: 7.82, hx: 0.14, hy: 0.09, hz: 0.13 });
}

function balcony(w) {
  const B = new Builder(w, 'balcony', 'props');
  B.box({ w: 4.1, h: 0.14, d: 1.56, x: 3.6, y: -0.15, z: -0.74, m: 'concrete', b: 0 });
  // Outer wall seen from the balcony
  const wall = (x0, x1, y0, y1) => B.quad({ w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: -0.062, m: 'concrete' });
  wall(0, 2.4, -0.2, 3); wall(3.3, 3.7, -0.2, 3); wall(5.3, 7, -0.2, 3); wall(2.4, 3.3, 2.08, 3); wall(3.7, 5.3, 2.15, 3); wall(3.7, 5.3, -0.2, 0.85);
  // Railing
  B.box({ w: 4.0, h: 0.04, d: 0.05, x: 3.6, y: 1.0, z: -1.46, m: 'metal', c: '#3a4a45' }); B.box({ w: 4.0, h: 0.03, d: 0.03, x: 3.6, y: 0.08, z: -1.46, m: 'metal', c: '#3a4a45' }); for (let k = 0; k <= 28; k++) B.box({ w: 0.014, h: 0.92, d: 0.014, x: 1.62 + k * 0.1415, y: 0.09, z: -1.46, m: 'metal', c: '#3a4a45', b: 0, ao: false });
  B.box({ w: 0.05, h: 0.04, d: 1.4, x: 1.62, y: 1.0, z: -0.76, m: 'metal', c: '#3a4a45' }); for (let k = 0; k <= 10; k++) B.box({ w: 0.014, h: 0.95, d: 0.014, x: 1.62, y: 0.06, z: -1.44 + k * 0.135, m: 'metal', c: '#3a4a45', b: 0, ao: false });
  w.collide({ x0: 1.4, x1: 5.8, z0: -1.7, z1: -1.4, wall: true }); w.collide({ x0: 1.4, x1: 1.68, z0: -1.6, z1: 0, wall: true }); w.collide({ x0: 5.5, x1: 5.8, z0: -1.6, z1: 0, wall: true });
  // Her jasmine
  B.lathe({ x: 1.98, y: 0, z: -0.42, pts: [[0, 0], [0.12, 0], [0.17, 0.26], [0.18, 0.28], [0.15, 0.27], [0, 0.25]], seg: 18, m: 'paint', c: '#7a4a32' }); jasmine(B, { x: 1.98, y: 0.25, z: -0.42, dead: true }); w.solid(1.78, -0.62, 2.18, -0.22); w.hot('jasmine', 'balcony', { x: 1.98, y: 0.6, z: -0.42, hx: 0.22, hy: 0.4, hz: 0.22 });
  B.finish();
  // Fire-escape ladder: slides down when cranked
  const L = movable(w, 'balcony', 'ladder', 5.0, 0.9, -1.4); for (const s of [-1, 1]) L.box({ w: 0.035, h: 2.2, d: 0.035, x: s * 0.23, m: 'metal', c: '#7a3f2c' }); for (let k = 0; k < 8; k++) L.cyl({ r: 0.012, h: 0.44, x: 0, y: 0.15 + k * 0.27 - 0.22, rz: PI / 2, m: 'metal', c: '#6b3a2a', seg: 8 }); L.finish(); w.nodes.ladder = L.node;
  const G = new Builder(w, 'balcony', 'gear'); G.box({ w: 0.2, h: 0.24, d: 0.12, x: 4.62, y: 0.78, z: -1.4, m: 'metal', c: '#6b4433', b: 0.012 }); G.finish();
  const C = movable(w, 'balcony', 'crank', 4.62, 0.9, -1.32); C.cyl({ r: 0.022, h: 0.05, y: -0.025, rx: PI / 2, m: 'metal', c: '#8b8d8a', seg: 6 }); C.finish(); w.nodes.crank = C.node;
  const H = movable(w, 'balcony', 'wrenchOn', 0, 0, -0.03); H.box({ w: 0.03, h: 0.26, d: 0.012, m: 'metal', c: '#9a3a28' }); H.finish(); H.node.parent = C.node; H.node.setEnabled(false); w.nodes.wrenchOn = H.node;
  w.hot('ladder', 'balcony', { x: 4.8, y: 0.95, z: -1.38, hx: 0.4, hy: 0.45, hz: 0.12 });
}

/** Her jasmine. Dead on the balcony tonight, except for one stem; in flower for the photograph she took as a child. */
export function jasmine(B, { x, y, z, dead, stems = 14, size = 1 }) {
  const leaf = (px, py, pz, l, ry, rx, c, curl) => { const w = l * 0.26, N = 6; B.sheet({ fn: (u, v) => { const t = v, side = (u - 0.5) * 2, half = w * Math.sin(Math.PI * (0.03 + 0.94 * t ** 0.72)) , sx = side * half, up = Math.abs(side) * half * 0.55 - curl * t * t * l; const zz = t * l; const cy = Math.cos(ry), sy = Math.sin(ry), yy = up * Math.cos(rx) + zz * Math.sin(rx), z2 = zz * Math.cos(rx) - up * Math.sin(rx); return [px + sx * cy + z2 * sy, py + yy, pz - sx * sy + z2 * cy]; }, su: 4, sv: N, m: 'leaf', c }); };
  const flower = (px, py, pz, r, ry, rx) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; B.sheet({ fn: (u, v) => { const side = (u - 0.5) * 2, half = r * 0.3 * Math.sin(Math.PI * (0.08 + 0.85 * v) ** 0.9), d = v * r, lift = r * 0.35 * v * (1 - v * 0.7) + Math.abs(side) * half * 0.2; const lx = Math.cos(a) * d - Math.sin(a) * side * half, ly = Math.sin(a) * d + Math.cos(a) * side * half; const y1 = ly * Math.cos(rx) - lift * Math.sin(rx), z1 = ly * Math.sin(rx) + lift * Math.cos(rx); return [px + lx * Math.cos(ry) + z1 * Math.sin(ry), py + y1, pz - lx * Math.sin(ry) + z1 * Math.cos(ry)]; }, su: 4, sv: 6, m: 'petal', c: '#fbf8ee' }); } B.soft({ w: r * 0.18, h: r * 0.18, d: r * 0.18, x: px, y: py - r * 0.05, z: pz, m: 'petal', c: '#e8d98a', seg: 8 }); };
  for (let k = 0; k < stems; k++) {
    const a = k * 2.4, r = (0.1 + rnd() * 0.24) * size, h = (0.42 + rnd() * 0.42) * size, live = !dead || k === 3, P = [];
    for (let j = 0; j <= 7; j++) { const t = j / 7; P.push([x + Math.cos(a + t * 0.7) * r * t ** 1.4 + Math.sin(t * 9 + k) * 0.012, y + h * (t - 0.28 * t ** 4 * (dead && !live ? 1.8 : 1)), z + Math.sin(a + t * 0.7) * r * t ** 1.4 + Math.cos(t * 8 + k) * 0.012]); }
    B.tube({ pts: P, r: live ? 0.0036 : 0.003, seg: 5, m: 'paint', c: live ? '#4d6a35' : '#4a3b28' });
    for (let j = 2; j <= 7; j++) for (const sd of [0, Math.PI]) {
      if (dead && !live && rnd() < 0.42) continue; const q = P[j], c = live ? ['#3f7a35', '#4f8c3d', '#356b30', '#62993f'][(j + k) % 4] : ['#6b5a34', '#5a4326', '#77663d'][(j + k) % 3];
      leaf(q[0], q[1], q[2], (live ? 0.055 : 0.042) * (0.8 + rnd() * 0.5), a + sd + rnd() * 1.4, live ? 0.25 + rnd() * 0.5 : -0.9 - rnd() * 0.5, c, live ? 0.35 : 0.9);
    }
    if (!dead) for (let j = 4; j <= 7; j++) for (let f = 0; f < 2; f++) if (rnd() < 0.75) { const q = P[j]; flower(q[0] + (rnd() - 0.5) * 0.07, q[1] + 0.02 + rnd() * 0.04, q[2] + (rnd() - 0.5) * 0.07, 0.024 + rnd() * 0.008, a + rnd() * 2, 0.5 + rnd() * 0.8); }
  }
}

export function buildProps(w) {
  const { mats } = w;
  reseed(404);
  drawTextures(w);
  mats.glass('glass', '#5d7480', 0.2); mats.glass('jar', '#6a7a70', 0.42); mats.glass('ice', '#bfe0ee', 0.62);
  mats.glow('led', '#6fe08a', 1); mats.glow('ledred', '#ff4a32', 1); mats.glow('liftled', '#30201c', 1); mats.glow('flame', '#5fa2ff', 1.1); mats.glow('safelight', '#ff2a18', 1);
  for (const k of ['hall', 'living', 'kitchen', 'utility', 'bedroom', 'bedroom2', 'bath']) mats.glow('bulb_' + k, '#ffd9a0', 0.05);
  const shade = mats._make('shade', { rough: 0.95, tint: '#cbb28a' }); shade.doubleSided = true; shade.backFaceCulling = false; mats.add('shade', shade);
  for (const k of ['jasmine', 'kite', 'rain', 'street', 'cat', 'self', 'hall', 'desk', 'kitchen', 'bed']) mats.image('photo_' + k, `./photos/${k}.webp`, { rough: 0.42 });
  for (const n of ['mirror', 'bathmirror']) mats.canvas(n, 256, 320, (g, a, b) => {
    const r = g.createLinearGradient(0, 0, a, b); r.addColorStop(0, '#27353a'); r.addColorStop(0.45, '#48595c'); r.addColorStop(0.55, '#354448'); r.addColorStop(1, '#161f23'); g.fillStyle = r; g.fillRect(0, 0, a, b);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '14,12,10' : '150,160,150'},${rnd() * 0.08})`; g.beginPath(); const e = rnd() * 6.28, q = 0.42 + rnd() * 0.12; g.arc(a / 2 + Math.cos(e) * a * q, b / 2 + Math.sin(e) * b * q, 4 + rnd() * 22, 0, 7); g.fill(); }
  }, { rough: 0.12 });
  mats.canvas('develop', 256, 180, (g, a, b) => { g.fillStyle = '#d6cfc0'; g.fillRect(0, 0, a, b); });
  mats.canvas('crt', 512, 384, (g, a, b) => { g.fillStyle = '#050607'; g.fillRect(0, 0, a, b); }, { emissive: 1 });
  for (const n of ['fabric', 'quilt', 'paper', 'photo_kite', 'photo_cat', 'photo_hall', 'photo_desk', 'photo_rain', 'photo_street', 'photo_jasmine', 'photo_kitchen', 'photo_bed', 'photo_self']) { const m = mats.get(n); m.backFaceCulling = false; m.doubleSided = n === 'fabric' || n === 'quilt'; }
  hall(w); living(w); kitchen(w); utility(w); bedroom(w); bath(w); darkroom(w); balcony(w);
}
