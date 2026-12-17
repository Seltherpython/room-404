// Procedural PBR-ish texture painting. Every surface in Room 404 is drawn at
// runtime on a canvas, so the game ships with no heavy image files and works
// offline once built.
import * as THREE from 'three';

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function canvasTexture(c, { srgb = true, repeat = true, filter = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  if (!filter) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
  }
  t.needsUpdate = true;
  return t;
}

function grain(ctx, w, h, rng, amount = 0.06, count = 6000) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const a = rng() * amount;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }
}

function blotches(ctx, w, h, rng, colors, count = 12, maxR = 0.25) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = (0.08 + rng() * maxR) * Math.min(w, h);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colors[Math.floor(rng() * colors.length)]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function scratches(ctx, w, h, rng, count = 45, alpha = 0.14) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    ctx.strokeStyle = `rgba(${rng() > 0.5 ? '255,240,210' : '10,8,6'},${alpha * (0.3 + rng())})`;
    ctx.lineWidth = 0.5 + rng() * 1.2;
    ctx.beginPath();
    const x = rng() * w;
    const y = rng() * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 120, y + (rng() - 0.5) * 40);
    ctx.stroke();
  }
  ctx.restore();
}

// ── Hardwood floor ───────────────────────────────────────────────────────────
export function makeFloorTextures() {
  const W = 1024;
  const H = 1024;
  const { c, ctx } = makeCanvas(W, H);
  const b = makeCanvas(W, H);
  const bctx = b.ctx;
  const rng = makeRng(4041);
  const rows = 8;
  const rh = H / rows;
  ctx.fillStyle = '#23160f';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#6e6e6e';
  bctx.fillRect(0, 0, W, H);

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    let x = -rng() * 240;
    while (x < W) {
      const len = 230 + rng() * 260;
      const hue = 22 + rng() * 9;
      const sat = 34 + rng() * 14;
      const light = 20 + rng() * 10;
      const grad = ctx.createLinearGradient(x, y0, x + len, y0 + rh);
      grad.addColorStop(0, `hsl(${hue},${sat}%,${light}%)`);
      grad.addColorStop(0.5, `hsl(${hue},${sat}%,${light + 3}%)`);
      grad.addColorStop(1, `hsl(${hue},${sat}%,${light - 1}%)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y0, len, rh);

      // grain along each board
      for (let g = 0; g < 42; g++) {
        const gy = y0 + rng() * rh;
        const gx = x + rng() * len;
        const gl = 30 + rng() * 180;
        ctx.strokeStyle = `rgba(${rng() > 0.45 ? '20,10,5' : '190,130,80'},${0.05 + rng() * 0.13})`;
        ctx.lineWidth = 0.6 + rng() * 1.6;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.bezierCurveTo(gx + gl * 0.3, gy + (rng() - 0.5) * 9, gx + gl * 0.6, gy + (rng() - 0.5) * 7, gx + gl, gy + (rng() - 0.5) * 4);
        ctx.stroke();
      }
      // knots
      if (rng() < 0.36) {
        const kx = x + 40 + rng() * (len - 80);
        const ky = y0 + 30 + rng() * (rh - 60);
        for (let k = 4; k > 0; k--) {
          ctx.strokeStyle = `rgba(18,9,5,${0.15 + k * 0.05})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(kx, ky, k * 3.2, k * 2.1, 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // bump board edge + grain
      bctx.fillStyle = rng() > 0.5 ? '#858585' : '#7b7b7b';
      bctx.fillRect(x, y0, len, rh);
      for (let g = 0; g < 14; g++) {
        bctx.strokeStyle = `rgba(${rng() > 0.5 ? '255,255,255' : '0,0,0'},0.12)`;
        bctx.lineWidth = 1.5;
        const gy = y0 + rng() * rh;
        bctx.beginPath();
        bctx.moveTo(x + rng() * 40, gy);
        bctx.lineTo(x + len - rng() * 40, gy + (rng() - 0.5) * 6);
        bctx.stroke();
      }
      // end joint gap
      ctx.fillStyle = 'rgba(8,5,3,0.82)';
      ctx.fillRect(x + len - 1.5, y0, 3, rh);
      bctx.fillStyle = '#202020';
      bctx.fillRect(x + len - 2, y0, 4, rh);
      x += len;
    }
    // long gap between rows
    ctx.fillStyle = 'rgba(5,3,2,0.9)';
    ctx.fillRect(0, y0 + rh - 2, W, 4);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y0 + rh - 2.5, W, 5);
    ctx.fillStyle = 'rgba(255,220,175,0.05)';
    ctx.fillRect(0, y0 + rh + 2, W, 2);
  }
  scratches(ctx, W, H, rng, 70, 0.11);
  grain(ctx, W, H, rng, 0.05, 5000);
  // scuffs where a chair would roll
  blotches(ctx, W, H, rng, ['rgba(8,6,4,0.18)', 'rgba(160,120,80,0.07)'], 10, 0.22);

  const map = canvasTexture(c);
  const bumpMap = canvasTexture(b.c, { srgb: false });
  return { map, bumpMap };
}

// ── Faded sage wallpaper ─────────────────────────────────────────────────────
export function makeWallpaperTextures() {
  const W = 512;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  const b = makeCanvas(W, H);
  const bctx = b.ctx;
  const rng = makeRng(8804);
  ctx.fillStyle = '#4c5041';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  const stripeW = 64;
  for (let i = 0; i < W / stripeW; i++) {
    const x = i * stripeW;
    ctx.fillStyle = i % 2 ? 'rgba(20,22,16,0.12)' : 'rgba(190,185,130,0.055)';
    ctx.fillRect(x, 0, stripeW, H);
    ctx.fillStyle = 'rgba(190,185,130,0.10)';
    ctx.fillRect(x + 4, 0, 1.5, H);
    ctx.fillRect(x + stripeW - 6, 0, 1.5, H);
    bctx.fillStyle = i % 2 ? '#777777' : '#898989';
    bctx.fillRect(x, 0, stripeW, H);

    // damask-like motif down the centre of each stripe
    for (let y = 32; y < H; y += 128) {
      const cx = x + stripeW / 2;
      ctx.save();
      ctx.translate(cx, y);
      ctx.strokeStyle = 'rgba(196,190,142,0.18)';
      ctx.fillStyle = 'rgba(196,190,142,0.10)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(20, -20, 22, -6, 0, 0);
      ctx.bezierCurveTo(-22, -6, -20, -20, 0, -34);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.bezierCurveTo(20, 20, 22, 6, 0, 0);
      ctx.bezierCurveTo(-22, 6, -20, 20, 0, 34);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      bctx.strokeStyle = 'rgba(255,255,255,0.14)';
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(cx, y - 32);
      bctx.bezierCurveTo(cx + 18, y - 14, cx + 10, y, cx, y);
      bctx.stroke();
    }
  }

  // damp blooms, yellowing and grime
  blotches(ctx, W, H, rng, ['rgba(28,26,16,0.24)', 'rgba(80,72,42,0.18)', 'rgba(190,170,100,0.08)'], 16, 0.3);
  blotches(ctx, W, H, rng, ['rgba(10,12,8,0.28)'], 8, 0.38);
  // vertical peel cracks
  ctx.strokeStyle = 'rgba(14,12,9,0.4)';
  for (let i = 0; i < 5; i++) {
    let x = rng() * W;
    let y = rng() * H;
    ctx.lineWidth = 1 + rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (rng() - 0.5) * 24;
      y += 14 + rng() * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    bctx.strokeStyle = 'rgba(0,0,0,0.4)';
    bctx.lineWidth = 2;
    bctx.stroke();
  }
  grain(ctx, W, H, rng, 0.07, 7000);
  grain(bctx, W, H, rng, 0.1, 6000);

  return { map: canvasTexture(c), bumpMap: canvasTexture(b.c, { srgb: false }) };
}

// ── Ceiling plaster ──────────────────────────────────────────────────────────
export function makeCeilingTextures() {
  const W = 512;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  const b = makeCanvas(W, H);
  const rng = makeRng(7331);
  ctx.fillStyle = '#68665d';
  ctx.fillRect(0, 0, W, H);
  b.ctx.fillStyle = '#808080';
  b.ctx.fillRect(0, 0, W, H);
  blotches(ctx, W, H, rng, ['rgba(40,34,22,0.26)', 'rgba(110,93,55,0.28)', 'rgba(160,150,125,0.12)'], 16, 0.3);
  blotches(b.ctx, W, H, rng, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.18)'], 16, 0.24);
  // water stain rings
  for (let i = 0; i < 3; i++) {
    const cx = 80 + rng() * 350;
    const cy = 80 + rng() * 350;
    for (let r = 70 - i * 12; r > 12; r -= 12) {
      ctx.strokeStyle = `rgba(86,62,30,${0.08 + rng() * 0.08})`;
      ctx.lineWidth = 2 + rng() * 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.7, rng(), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // cracks
  ctx.strokeStyle = 'rgba(15,13,10,0.5)';
  b.ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  let x = 60;
  let y = 30;
  ctx.beginPath();
  b.ctx.beginPath();
  ctx.moveTo(x, y);
  b.ctx.moveTo(x, y);
  for (let s = 0; s < 18; s++) {
    x += 8 + rng() * 26;
    y += (rng() - 0.3) * 34;
    ctx.lineTo(x, y);
    b.ctx.lineTo(x, y);
  }
  ctx.lineWidth = 1.4;
  b.ctx.lineWidth = 2;
  ctx.stroke();
  b.ctx.stroke();
  grain(ctx, W, H, rng, 0.08, 6000);
  return { map: canvasTexture(c), bumpMap: canvasTexture(b.c, { srgb: false }) };
}

// ── Worn Persian rug ─────────────────────────────────────────────────────────
export function makeRugTextures() {
  const W = 1024;
  const H = 700;
  const { c, ctx } = makeCanvas(W, H);
  const b = makeCanvas(W, H);
  const bctx = b.ctx;
  const rng = makeRng(1907);
  const NAVY = '#18213a';
  const DEEP = '#3f1416';
  const RED = '#6e2020';
  const GOLD = '#b28a4a';
  const CREAM = '#c8b58a';
  const TEAL = '#24464a';

  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, W, H);

  // outer border bands
  const bands = [
    [16, 16, W - 32, H - 32, NAVY, GOLD],
    [46, 46, W - 92, H - 92, DEEP, CREAM],
    [98, 98, W - 196, H - 196, GOLD, NAVY],
    [108, 108, W - 216, H - 216, DEEP, CREAM],
  ];
  for (const [x, y, w, h, fill, stroke] of bands) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  // border motifs along edges
  function borderRow(horizontal, x0, x1, fixed, step, altFixed) {
    let i = 0;
    for (let p = x0; p <= x1; p += step) {
      const px = horizontal ? p : fixed;
      const py = horizontal ? fixed : p;
      const fill = i % 2 ? GOLD : TEAL;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = fill;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(-step * 0.32, 0);
        ctx.lineTo(0, -11);
        ctx.lineTo(step * 0.32, 0);
        ctx.lineTo(0, 11);
      } else {
        ctx.moveTo(0, -step * 0.32);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, step * 0.32);
        ctx.lineTo(-11, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (altFixed !== undefined) {
        const ax = horizontal ? p : altFixed;
        const ay = horizontal ? altFixed : p;
        ctx.fillStyle = i % 2 ? TEAL : GOLD;
        ctx.beginPath();
        ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      i++;
    }
  }
  borderRow(true, 34, W - 34, 72, 34, 84);
  borderRow(true, 34, W - 34, H - 72, 34, H - 84);
  borderRow(false, 34, H - 34, 72, 34, 84);
  borderRow(false, 34, H - 34, W - 72, 34, W - 84);

  // field
  ctx.fillStyle = RED;
  ctx.fillRect(126, 126, W - 252, H - 252);
  const fieldGrad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 430);
  fieldGrad.addColorStop(0, 'rgba(120,35,30,0.8)');
  fieldGrad.addColorStop(0.55, 'rgba(70,18,20,0.5)');
  fieldGrad.addColorStop(1, 'rgba(20,10,15,0.55)');
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(126, 126, W - 252, H - 252);

  // field lattice of small diamonds
  ctx.save();
  ctx.beginPath();
  ctx.rect(128, 128, W - 256, H - 256);
  ctx.clip();
  for (let gy = 150; gy < H - 120; gy += 46) {
    for (let gx = 150; gx < W - 120; gx += 46) {
      const off = ((gy / 46) | 0) % 2 ? 23 : 0;
      const d = 5 + (rng() * 4);
      ctx.fillStyle = rng() > 0.6 ? 'rgba(178,138,74,0.55)' : 'rgba(36,70,74,0.55)';
      ctx.beginPath();
      ctx.moveTo(gx + off, gy - d);
      ctx.lineTo(gx + off + d * 1.4, gy);
      ctx.lineTo(gx + off, gy + d);
      ctx.lineTo(gx + off - d * 1.4, gy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // central medallion
  ctx.save();
  ctx.translate(W / 2, H / 2);
  const layers = [
    [260, 165, NAVY],
    [236, 146, GOLD],
    [220, 134, DEEP],
    [186, 112, TEAL],
    [164, 98, DEEP],
    [108, 66, GOLD],
    [88, 54, RED],
    [48, 30, CREAM],
  ];
  for (const [rx, ry, fill] of layers) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.quadraticCurveTo(rx * 0.22, -ry * 0.86, rx, 0);
    ctx.quadraticCurveTo(rx * 0.22, ry * 0.86, 0, ry);
    ctx.quadraticCurveTo(-rx * 0.22, ry * 0.86, -rx, 0);
    ctx.quadraticCurveTo(-rx * 0.22, -ry * 0.86, 0, -ry);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // corner pendants
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.ellipse(sx * 150, sy * 88, 26, 16, sx * sy * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = NAVY;
      ctx.beginPath();
      ctx.ellipse(sx * 150, sy * 88, 13, 8, sx * sy * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // fringe suggestion at top and bottom
  for (let x = 14; x < W - 12; x += 7) {
    ctx.strokeStyle = 'rgba(206,190,150,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 15);
    ctx.lineTo(x + (rng() - 0.5) * 6, 2 + rng() * 8);
    ctx.moveTo(x, H - 15);
    ctx.lineTo(x + (rng() - 0.5) * 6, H - 2 - rng() * 8);
    ctx.stroke();
  }

  // wear and age
  blotches(ctx, W, H, rng, ['rgba(10,8,6,0.25)', 'rgba(190,160,120,0.10)', 'rgba(30,20,15,0.2)'], 26, 0.18);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(200,180,140,${0.03 + rng() * 0.07})`;
    ctx.lineWidth = 1 + rng() * 2;
    const x = 130 + rng() * (W - 260);
    const y = 130 + rng() * (H - 260);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 70, y + (rng() - 0.5) * 22);
    ctx.stroke();
  }
  grain(ctx, W, H, rng, 0.1, 14000);
  grain(bctx, W, H, rng, 0.12, 8000);

  // bump: derive from colour after a short weave pass
  bctx.globalAlpha = 0.45;
  bctx.drawImage(c, 0, 0);
  bctx.globalAlpha = 1;
  for (let y = 0; y < H; y += 3) {
    bctx.fillStyle = y % 6 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    bctx.fillRect(0, y, W, 1);
  }
  return { map: canvasTexture(c, { repeat: false }), bumpMap: canvasTexture(b.c, { srgb: false, repeat: false }) };
}

// ── Generic wood grain for furniture ─────────────────────────────────────────
export function makeWoodTexture({ base = [26, 42, 30], seed = 1, vertical = false, size = 512, boards = 0 } = {}) {
  const { c, ctx } = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const bctx = b.ctx;
  const rng = makeRng(seed);
  const [h, s, l] = base;
  ctx.save();
  if (vertical) {
    ctx.translate(size, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fillStyle = `hsl(${h},${s}%,${l}%)`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  if (boards > 0) {
    const bh = size / boards;
    for (let i = 0; i < boards; i++) {
      ctx.fillStyle = `hsla(${h + (rng() - 0.5) * 6},${s}%,${l + (rng() - 0.5) * 7}%,0.7)`;
      ctx.fillRect(0, i * bh, size, bh);
      ctx.fillStyle = 'rgba(5,3,2,0.55)';
      ctx.fillRect(0, i * bh, size, 2);
      bctx.fillStyle = '#252525';
      bctx.fillRect(0, i * bh, size, 3);
      ctx.fillStyle = 'rgba(255,230,190,0.07)';
      ctx.fillRect(0, i * bh + 2, size, 1.5);
    }
  }
  // broad tonal streaks
  for (let i = 0; i < 14; i++) {
    const y = rng() * size;
    const hgt = 8 + rng() * 34;
    ctx.fillStyle = `hsla(${h + (rng() - 0.5) * 8},${s}%,${l + (rng() > 0.5 ? 6 : -6)}%,0.2)`;
    ctx.fillRect(0, y, size, hgt);
  }
  // grain lines
  for (let i = 0; i < 150; i++) {
    const y = rng() * size;
    const amp = 2 + rng() * 14;
    const freq = 0.004 + rng() * 0.01;
    const phase = rng() * Math.PI * 2;
    ctx.strokeStyle = `rgba(${rng() > 0.35 ? '15,8,4' : '235,190,130'},${0.05 + rng() * 0.14})`;
    ctx.lineWidth = 0.6 + rng() * 1.8;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase) * amp * 0.3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    bctx.strokeStyle = `rgba(${rng() > 0.5 ? '255,255,255' : '0,0,0'},0.12)`;
    bctx.lineWidth = 1 + rng() * 1.6;
    bctx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const yy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) bctx.moveTo(x, yy);
      else bctx.lineTo(x, yy);
    }
    bctx.stroke();
  }
  // knots
  for (let k = 0; k < 3; k++) {
    const kx = rng() * size;
    const ky = rng() * size;
    for (let r = 7; r > 0; r--) {
      ctx.strokeStyle = `rgba(12,7,4,${0.12 + (7 - r) * 0.035})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 8, r * 2.8, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  scratches(ctx, size, size, rng, 26, 0.1);
  grain(ctx, size, size, rng, 0.05, 4000);
  return { map: canvasTexture(c), bumpMap: canvasTexture(b.c, { srgb: false }) };
}

export function makePlaidTextures() {
  const W = 512;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  const b = makeCanvas(W, H);
  const rng = makeRng(6006);
  ctx.fillStyle = '#5b2320';
  ctx.fillRect(0, 0, W, H);
  b.ctx.fillStyle = '#808080';
  b.ctx.fillRect(0, 0, W, H);
  const period = 128;
  for (let i = 0; i < W; i += period) {
    ctx.fillStyle = 'rgba(24,52,38,0.72)';
    ctx.fillRect(i + 28, 0, 44, H);
    ctx.fillRect(0, i + 28, W, 44);
    ctx.fillStyle = 'rgba(18,22,46,0.62)';
    ctx.fillRect(i + 82, 0, 12, H);
    ctx.fillRect(0, i + 82, W, 12);
    ctx.fillStyle = 'rgba(222,199,150,0.55)';
    ctx.fillRect(i + 6, 0, 3, H);
    ctx.fillRect(0, i + 6, W, 3);
    ctx.fillRect(i + 100, 0, 2, H);
    ctx.fillRect(0, i + 100, W, 2);
  }
  // woven roughness
  for (let i = 0; i < 9000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,225,190,0.07)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(x, y, 2, 1);
  }
  blotches(ctx, W, H, rng, ['rgba(10,8,8,0.25)', 'rgba(150,115,80,0.08)'], 10, 0.2);
  blotches(b.ctx, W, H, rng, ['rgba(0,0,0,0.22)', 'rgba(255,255,255,0.2)'], 20, 0.2);
  return { map: canvasTexture(c), bumpMap: canvasTexture(b.c, { srgb: false }) };
}

export function makeSheetTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rng = makeRng(23);
  ctx.fillStyle = '#b8b19f';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 26) {
    ctx.fillStyle = 'rgba(86,98,112,0.55)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(80,70,55,0.28)';
    ctx.fillRect(x + 11, 0, 1.5, 256);
  }
  blotches(ctx, 256, 256, rng, ['rgba(70,58,38,0.22)', 'rgba(240,230,200,0.15)'], 8, 0.3);
  grain(ctx, 256, 256, rng, 0.08, 3000);
  return canvasTexture(c);
}

export function makeCorkTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  const rng = makeRng(7123);
  ctx.fillStyle = '#7a5733';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 0.8 + rng() * 3.6;
    ctx.fillStyle = `hsla(${26 + rng() * 12},${40 + rng() * 25}%,${22 + rng() * 28}%,${0.25 + rng() * 0.45})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rng() * 0.6), rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  blotches(ctx, 512, 512, rng, ['rgba(30,18,8,0.3)', 'rgba(180,140,90,0.12)'], 12, 0.25);
  return canvasTexture(c);
}

// ── Furniture fabric / curtain ────────────────────────────────────────────────
export function makeCurtainTexture() {
  const W = 256;
  const H = 1024;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(3131);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#263b39');
  grad.addColorStop(0.5, '#20312f');
  grad.addColorStop(1, '#172321');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x++) {
    const f = 0.72 + 0.28 * Math.sin((x / W) * Math.PI * 10 + 0.4) + 0.08 * Math.sin((x / W) * Math.PI * 23);
    ctx.fillStyle = `rgba(${f > 0.85 ? '150,165,140' : '4,8,7'},${Math.abs(f - 0.8) * 0.7})`;
    ctx.fillRect(x, 0, 1, H);
  }
  // woven specks
  grain(ctx, W, H, rng, 0.05, 4000);
  // dust/damp at hem
  const hem = ctx.createLinearGradient(0, H - 150, 0, H);
  hem.addColorStop(0, 'rgba(20,18,12,0)');
  hem.addColorStop(1, 'rgba(20,18,12,0.45)');
  ctx.fillStyle = hem;
  ctx.fillRect(0, H - 150, W, 150);
  return canvasTexture(c, { repeat: false });
}

// ── Keyboard keycaps ─────────────────────────────────────────────────────────
export function makeKeyboardTexture() {
  const W = 1024;
  const H = 340;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = '#1c1915';
  ctx.fillRect(0, 0, W, H);

  const rows = [
    ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'],
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Back'],
    ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
    ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter'],
    ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Shift'],
    ['Ctrl', 'Alt', 'Space', 'Alt', 'Ctrl', '←', '↓', '→'],
  ];
  const special = {
    Esc: 1.4, F1: 1, F2: 1, F3: 1, F4: 1, F5: 1, F6: 1, F7: 1, F8: 1, F9: 1, F10: 1, F11: 1, F12: 1,
    Back: 1.7, Tab: 1.5, Caps: 1.75, Enter: 1.9, Shift: 2.1, Ctrl: 1.4, Alt: 1.3, Space: 5.6,
  };
  const marginX = 20;
  const marginY = 16;
  const gap = 7;
  rows.forEach((row, r) => {
    const isFn = r === 0;
    const y = marginY + r * ((H - marginY * 2) / 6);
    const kh = (H - marginY * 2) / 6 - gap;
    let weights = row.map((k) => special[k] ?? 1);
    const totalW = W - marginX * 2 - gap * (row.length - 1);
    const unit = totalW / weights.reduce((a, b) => a + b, 0);
    let x = marginX;
    row.forEach((key, i) => {
      const kw = unit * weights[i];
      const font = isFn ? 16 : key.length > 2 ? 16 : 24;
      // key side / shadow
      ctx.fillStyle = '#6d6555';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 5, kw, kh, 6);
      ctx.fill();
      // key face
      const g = ctx.createLinearGradient(x, y, x, y + kh);
      g.addColorStop(0, '#e3dbc5');
      g.addColorStop(0.15, '#d4cbb4');
      g.addColorStop(1, '#b9af96');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, kw, kh - 3, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,50,35,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f2ead6';
      ctx.fillRect(x + 6, y + 3, kw - 12, 2);
      // label
      ctx.fillStyle = isFn ? '#6a3a24' : '#2d2a24';
      ctx.font = `700 ${font}px "IBM Plex Mono", "Courier New", monospace`;
      ctx.textAlign = key === 'Space' ? 'left' : 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key, key === 'Space' ? x + 18 : x + kw / 2, y + (kh - 2) / 2 + 2);
      x += kw + gap;
    });
  });
  scratch: {
    const rng = makeRng(777);
    scratches(ctx, W, H, rng, 30, 0.1);
  }
  const t = canvasTexture(c, { repeat: false });
  t.anisotropy = 16;
  return t;
}

// ── Night window backdrop & label textures ───────────────────────────────────
export function makeNightBackdropTexture() {
  const W = 768;
  const H = 512;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(1138);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#060b1c');
  sky.addColorStop(0.5, '#13213c');
  sky.addColorStop(1, '#1b2a3c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // moon glow behind clouds
  const mg = ctx.createRadialGradient(W * 0.72, H * 0.2, 10, W * 0.72, H * 0.2, 190);
  mg.addColorStop(0, 'rgba(190,210,255,0.5)');
  mg.addColorStop(0.3, 'rgba(120,150,210,0.2)');
  mg.addColorStop(1, 'rgba(20,30,60,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(0, 0, W, H);
  // clouds
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(${rng() > 0.5 ? '90,110,150' : '10,16,32'},${0.06 + rng() * 0.13})`;
    ctx.beginPath();
    ctx.ellipse(rng() * W, 30 + rng() * 180, 80 + rng() * 170, 18 + rng() * 36, rng() * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant buildings
  let x = -20;
  while (x < W) {
    const bw = 50 + rng() * 90;
    const bh = 110 + rng() * 190;
    const by = H - bh;
    ctx.fillStyle = `hsl(${215 + rng() * 15},${16 + rng() * 12}%,${6 + rng() * 5}%)`;
    ctx.fillRect(x, by, bw, bh + 4);
    // roof bits
    ctx.fillRect(x + bw * 0.2, by - 14 - rng() * 24, 4, 40);
    for (let wy = by + 16; wy < H - 24; wy += 24) {
      for (let wx = x + 10; wx < x + bw - 12; wx += 19) {
        if (rng() < 0.24) {
          ctx.fillStyle = `rgba(${rng() > 0.3 ? '255,196,110' : '150,200,255'},${0.35 + rng() * 0.5})`;
          ctx.fillRect(wx, wy, 8, 11);
        } else if (rng() < 0.2) {
          ctx.fillStyle = 'rgba(5,8,14,0.7)';
          ctx.fillRect(wx, wy, 8, 11);
        }
      }
    }
    x += bw + 4 + rng() * 20;
  }
  // rain haze
  for (let i = 0; i < 520; i++) {
    const rx = rng() * W;
    const ry = rng() * H;
    const len = 14 + rng() * 34;
    ctx.strokeStyle = `rgba(180,205,255,${0.05 + rng() * 0.16})`;
    ctx.lineWidth = 0.7 + rng();
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.28, ry + len);
    ctx.stroke();
  }
  // fog at the bottom
  const fg = ctx.createLinearGradient(0, H - 140, 0, H);
  fg.addColorStop(0, 'rgba(90,110,140,0)');
  fg.addColorStop(1, 'rgba(120,140,165,0.25)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, H - 140, W, 140);
  return canvasTexture(c, { repeat: false });
}

function agedPaper(ctx, W, H, rng, base = '#d8c9a5') {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  blotches(ctx, W, H, rng, ['rgba(90,65,30,0.18)', 'rgba(50,38,20,0.14)', 'rgba(255,245,215,0.2)'], 12, 0.35);
  // edge darkening
  const eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.26, W / 2, H / 2, Math.max(W, H) * 0.72);
  eg.addColorStop(0, 'rgba(0,0,0,0)');
  eg.addColorStop(1, 'rgba(45,28,10,0.42)');
  ctx.fillStyle = eg;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, rng, 0.07, 3500);
}

export function makeMissingPosterTexture() {
  const W = 512;
  const H = 700;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(1017);
  agedPaper(ctx, W, H, rng, '#d9cba8');
  ctx.fillStyle = '#1a1714';
  ctx.textAlign = 'center';
  ctx.font = '900 92px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('MISSING', W / 2, 112);
  ctx.fillRect(46, 130, W - 92, 5);
  // portrait block
  ctx.fillStyle = '#1c1b19';
  ctx.fillRect(146, 158, 220, 250);
  const pg = ctx.createLinearGradient(146, 158, 366, 408);
  pg.addColorStop(0, '#34332e');
  pg.addColorStop(1, '#0b0b0c');
  ctx.fillStyle = pg;
  ctx.fillRect(156, 168, 200, 230);
  // grainy silhouette for the portrait
  ctx.fillStyle = '#a39a84';
  ctx.beginPath();
  ctx.ellipse(256, 260, 46, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#131313';
  ctx.beginPath();
  ctx.ellipse(256, 238, 52, 38, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#24282c';
  ctx.beginPath();
  ctx.moveTo(170, 398);
  ctx.quadraticCurveTo(180, 326, 240, 314);
  ctx.lineTo(272, 314);
  ctx.quadraticCurveTo(332, 326, 342, 398);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = `rgba(255,240,210,${rng() * 0.09})`;
    ctx.fillRect(156 + rng() * 200, 168 + rng() * 230, 1.5, 1.5);
  }
  ctx.fillStyle = '#181512';
  ctx.textAlign = 'center';
  ctx.font = '700 38px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('HAZIQ MAHMOOD', W / 2, 458);
  ctx.font = '500 27px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('LAST SEEN: ASHGROVE HALL', W / 2, 500);
  ctx.fillText('ROOM 404 · 17 OCT · 3:07 AM', W / 2, 536);
  ctx.font = 'italic 24px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('“No sign of forced entry.”', W / 2, 584);
  // tear-off tabs
  ctx.strokeStyle = 'rgba(30,24,18,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const tx = 26 + i * 66;
    ctx.strokeRect(tx, 620, 64, 64);
    ctx.save();
    ctx.translate(tx + 32, 656);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '600 16px "IBM Plex Mono", "Courier New", monospace';
    ctx.fillStyle = '#2e271e';
    ctx.fillText('ROOM 404 · 3:07', 0, 6);
    ctx.restore();
  }
  grain(ctx, W, H, rng, 0.05, 2000);
  return canvasTexture(c, { repeat: false });
}

export function makePolaroidTexture(kind = 'desk') {
  const W = 300;
  const H = 360;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(kind === 'desk' ? 55 : 77);
  ctx.fillStyle = '#d7d1c2';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#171617';
  ctx.fillRect(22, 22, W - 44, 250);
  if (kind === 'desk') {
    // CRT glow in a dark room
    const g = ctx.createLinearGradient(0, 22, 0, 272);
    g.addColorStop(0, '#0b1020');
    g.addColorStop(1, '#1b1b22');
    ctx.fillStyle = g;
    ctx.fillRect(22, 22, W - 44, 250);
    ctx.fillStyle = '#3c3a36';
    ctx.fillRect(146, 112, 108, 88);
    ctx.fillStyle = '#8ec7e6';
    ctx.fillRect(158, 124, 84, 62);
    ctx.fillStyle = '#d6cfbd';
    ctx.fillRect(140, 200, 120, 16);
    ctx.fillStyle = 'rgba(142,199,230,0.22)';
    ctx.beginPath();
    ctx.moveTo(200, 190);
    ctx.lineTo(110, 272);
    ctx.lineTo(290, 272);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f0d0b';
    ctx.fillRect(0, 232, W, 40);
  } else {
    // long-exposure ghost silhouette in a corridor
    const g = ctx.createLinearGradient(0, 22, 0, 272);
    g.addColorStop(0, '#1c2228');
    g.addColorStop(1, '#0a0b0d');
    ctx.fillStyle = g;
    ctx.fillRect(22, 22, W - 44, 250);
    ctx.fillStyle = 'rgba(190,210,220,0.18)';
    ctx.beginPath();
    ctx.ellipse(150, 140, 42, 90, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,230,235,0.28)';
    ctx.beginPath();
    ctx.ellipse(150, 96, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,235,240,0.2)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30 + i * 18, 30);
      ctx.lineTo(30 + i * 18 + rng() * 12, 268);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng() * 0.07})`;
    ctx.fillRect(22 + rng() * (W - 44), 22 + rng() * 250, 1.5, 1.5);
  }
  ctx.fillStyle = '#2b2622';
  ctx.font = 'italic 600 25px "IBM Plex Mono", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'desk' ? 'the desk, before.' : 'room 404 — 3:07am', W / 2, 322);
  grain(ctx, W, H, rng, 0.05, 1500);
  return canvasTexture(c, { repeat: false });
}

export function makeStickyTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rng = makeRng(32);
  ctx.fillStyle = '#dcc66f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(90,70,20,0.22)';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = 'rgba(255,248,190,0.25)';
  ctx.fillRect(12, 26, 232, 218);
  ctx.fillStyle = '#252019';
  ctx.font = 'italic 700 42px "IBM Plex Mono", "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText("It's 3:07.", 24, 96);
  ctx.fillText("It's always", 24, 150);
  ctx.fillText('3:07.', 24, 204);
  grain(ctx, 256, 256, rng, 0.06, 900);
  return canvasTexture(c, { repeat: false });
}

export function makeDrawerNoteTexture() {
  const W = 512;
  const H = 640;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(808);
  agedPaper(ctx, W, H, rng, '#d6c7a2');
  // ruled lines
  ctx.strokeStyle = 'rgba(80,95,110,0.22)';
  ctx.lineWidth = 2;
  for (let y = 120; y < H - 40; y += 46) {
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(W - 30, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a2219';
  ctx.font = 'italic 600 36px "IBM Plex Mono", "Courier New", monospace';
  const lines = ['H —', 'If the lock clicks,', "don't panic.", 'Open CASE FILE 404.', 'Tell it what happened', 'at 3:08.', 'Then leave. Please.', '', '— H'];
  lines.forEach((line, i) => ctx.fillText(line, 46, 94 + i * 52));
  // tea ring
  ctx.strokeStyle = 'rgba(92,60,25,0.25)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(400, 540, 52, 0.4, 5.8);
  ctx.stroke();
  // crease
  ctx.strokeStyle = 'rgba(60,42,20,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 330);
  ctx.lineTo(W, 324);
  ctx.stroke();
  grain(ctx, W, H, rng, 0.05, 1600);
  return canvasTexture(c, { repeat: false });
}

export function makeAshgrovePosterTexture() {
  const W = 512;
  const H = 700;
  const { c, ctx } = makeCanvas(W, H);
  const rng = makeRng(1977);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0f2f33');
  bg.addColorStop(0.6, '#0c1c22');
  bg.addColorStop(1, '#150f12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // crescent moon
  ctx.fillStyle = '#e6c777';
  ctx.beginPath();
  ctx.arc(W / 2, 250, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d2126';
  ctx.beginPath();
  ctx.arc(W / 2 + 46, 224, 108, 0, Math.PI * 2);
  ctx.fill();
  // tower silhouette
  ctx.fillStyle = '#070b0d';
  ctx.fillRect(196, 250, 120, 230);
  ctx.beginPath();
  ctx.moveTo(186, 254);
  ctx.lineTo(256, 176);
  ctx.lineTo(326, 254);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e6c777';
  for (let r = 0; r < 4; r++) {
    ctx.fillRect(234, 286 + r * 44, 16, 24);
    ctx.fillRect(270, 286 + r * 44, 16, 24);
  }
  ctx.fillStyle = '#070b0d';
  ctx.fillRect(240, 426, 32, 54);
  // title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eadfbe';
  ctx.font = '900 62px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('ASHGROVE', W / 2, 86);
  ctx.font = '700 42px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('H A L L', W / 2, 138);
  ctx.fillStyle = '#d9b15c';
  ctx.font = '700 32px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('NIGHT SCHOOL', W / 2, 556);
  ctx.fillStyle = '#e8dfc8';
  ctx.font = '500 24px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('OCT 17  ·  3:07 AM  ·  ROOM 404', W / 2, 600);
  ctx.fillStyle = '#9fa698';
  ctx.font = '500 20px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('“THE BUILDING IS LISTENING”', W / 2, 642);
  // worn paper
  blotches(ctx, W, H, rng, ['rgba(230,220,190,0.1)', 'rgba(0,0,0,0.28)'], 16, 0.22);
  ctx.strokeStyle = 'rgba(220,205,170,0.14)';
  for (let i = 0; i < 45; i++) {
    ctx.lineWidth = 1 + rng() * 2;
    const x = rng() * W;
    const y = rng() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 60, y + (rng() - 0.5) * 24);
    ctx.stroke();
  }
  grain(ctx, W, H, rng, 0.08, 4500);
  return canvasTexture(c, { repeat: false });
}

/** Simple typographic label (signs, badges, drive labels, tape labels). */
export function makeLabelTexture(text, {
  width = 256, height = 128, bg = '#1a1713', color = '#e8dcc0',
  font = '700 48px "IBM Plex Mono", "Courier New", monospace', border = null, sub = null, subColor = null,
} = {}) {
  const { c, ctx } = makeCanvas(width, height);
  if (bg === 'transparent') ctx.clearRect(0, 0, width, height);
  else {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(4, Math.floor(height * 0.045));
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, width - ctx.lineWidth, height - ctx.lineWidth);
  }
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, sub ? height * 0.4 : height * 0.52);
  if (sub) {
    ctx.fillStyle = subColor ?? color;
    ctx.font = `600 ${Math.floor(height * 0.18)}px "IBM Plex Mono", "Courier New", monospace`;
    ctx.fillText(sub, width / 2, height * 0.74);
  }
  return canvasTexture(c, { repeat: false });
}

export function makeSoftShadowTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  g.addColorStop(0, 'rgba(0,0,0,0.82)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.46)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(c, { repeat: false });
}

export function makeNoiseBump() {
  const { c, ctx } = makeCanvas(256, 256);
  const rng = makeRng(999);
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 108 + rng() * 40;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(c, { srgb: false });
}
