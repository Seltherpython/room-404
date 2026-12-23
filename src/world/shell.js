// Walls, floors, ceilings, trim, doors and windows, generated from layout.js.
import { ROOMS, OPENINGS, CEIL, WALL } from './layout.js';
import { Builder, movable } from './kit.js';

const I = WALL / 2;

export const FINISH = {
  living: { wall: 'wallpaper', floor: 'parquet', base: '#5b4636', rail: 2.32 },
  hall: { wall: 'wallpaper', floor: 'parquet', base: '#6e5140', wainscot: 0.98 },
  kitchen: { wall: 'teal', floor: 'tilefloor', base: '#7c8079' },
  utility: { wall: 'concrete', floor: 'concrete', base: null },
  bedroom: { wall: 'rose', floor: 'parquet', base: '#5b4636', rail: 2.32 },
  bath: { wall: 'plaster', floor: 'tilefloor', base: null, tileTo: 1.5 },
  darkroom: { wall: 'black', floor: 'parquet', base: '#2b2224' },
};

const DENS = 24, AW = 512, AH = 256;

/** Shelf-packs each room's surfaces into one 512x256 shading map. Shared with the bake tool. */
export function atlas(id) {
  const r = ROOMS[id], x0 = r.x0 + I, x1 = r.x1 - I, z0 = r.z0 + I, z1 = r.z1 - I, w = x1 - x0, d = z1 - z0;
  const surf = [
    { k: 'floor', a: w, b: d, o: [x0, 0, z0], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0] },
    { k: 'ceil', a: w, b: d, o: [x0, CEIL, z0], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0] },
    { k: 'S', a: w, b: CEIL, o: [x0, 0, z0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] },
    { k: 'N', a: w, b: CEIL, o: [x0, 0, z1], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, -1] },
    { k: 'W', a: d, b: CEIL, o: [x0, 0, z0], u: [0, 0, 1], v: [0, 1, 0], n: [1, 0, 0] },
    { k: 'E', a: d, b: CEIL, o: [x1, 0, z0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] },
  ];
  let px = 2, py = 2, row = 0;
  for (const s of [...surf].sort((p, q) => q.b - p.b)) {
    const pw = Math.ceil(s.a * DENS), ph = Math.ceil(s.b * DENS);
    if (px + pw + 2 > AW) { px = 2; py += row + 3; row = 0; }
    s.px = px; s.py = py; s.pw = pw; s.ph = ph;
    px += pw + 3; row = Math.max(row, ph);
  }
  if (py + row > AH) throw new Error('lightmap atlas overflow: ' + id);
  return { surf, W: AW, H: AH };
}

export function sideOpenings(id, side) {
  const r = ROOMS[id];
  const axis = side === 'S' || side === 'N' ? 'z' : 'x';
  const at = { S: r.z0, N: r.z1, W: r.x0, E: r.x1 }[side];
  return OPENINGS.filter((o) => o.axis === axis && Math.abs(o.at - at) < 1e-6 && o.rooms.includes(id));
}

function wallRects(a0, a1, ops) {
  const out = [];
  let c = a0;
  for (const o of [...ops].sort((p, q) => p.a - q.a)) {
    out.push([c, o.a, 0, CEIL]);
    if (o.base) out.push([o.a, o.b, 0, o.base]);
    out.push([o.a, o.b, o.top, CEIL]);
    c = o.b;
  }
  out.push([c, a1, 0, CEIL]);
  return out.filter((q) => q[1] - q[0] > 0.01);
}

export function buildShell(world, id) {
  const r = ROOMS[id], F = FINISH[id], { mats } = world;
  const lm = world.lightmap(id);
  const at = atlas(id);
  const B = new Builder(world, id, 'shell');
  const S = Object.fromEntries(at.surf.map((s) => [s.k, s]));

  // Emits one rectangle on a surface with world-metre UVs and atlas UV2s.
  const put = (s, a0, a1, b0, b1, base) => {
    const m = mats.shell(base, id, lm);
    let b = B.batches.get(m);
    if (!b) B.batches.set(m, (b = { p: [], n: [], u: [], u2: [], c: [], i: [] }));
    const sc = 1 / mats.get(m).metadata.scale, k = b.p.length / 3;
    const horiz = s.k === 'floor' || s.k === 'ceil';
    for (const [a, v] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) {
      b.p.push(s.o[0] + s.u[0] * a + s.v[0] * v, s.o[1] + s.u[1] * a + s.v[1] * v, s.o[2] + s.u[2] * a + s.v[2] * v);
      b.n.push(...s.n);
      const wa = a + (horiz ? s.o[0] : s.u[0] ? s.o[0] : s.o[2]), wv = v + (horiz ? s.o[2] : 0);
      if (base === 'wood') b.u.push(wv * sc, wa * sc); else b.u.push(wa * sc, wv * sc);
      b.u2.push((s.px + 0.5 + (a / s.a) * (s.pw - 1)) / at.W, 1 - (s.py + 0.5 + (v / s.b) * (s.ph - 1)) / at.H);
      b.c.push(1, 1, 1, 1);
    }
    const nx = s.u[1] * s.v[2] - s.u[2] * s.v[1], ny = s.u[2] * s.v[0] - s.u[0] * s.v[2], nz = s.u[0] * s.v[1] - s.u[1] * s.v[0];
    const same = nx * s.n[0] + ny * s.n[1] + nz * s.n[2] > 0;
    if (same) b.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };

  put(S.floor, 0, S.floor.a, 0, S.floor.b, F.floor);
  put(S.ceil, 0, S.ceil.a, 0, S.ceil.b, 'ceiling');

  const T = new Builder(world, id, 'trim');
  for (const k of ['S', 'N', 'W', 'E']) {
    const s = S[k], ops = sideOpenings(id, k), along = s.u[0] ? s.o[0] : s.o[2];
    const local = ops.map((o) => ({ ...o, a: o.a - along, b: o.b - along }));
    for (const [a, b, y0, y1] of wallRects(0, s.a, local)) {
      const cut = F.wainscot || F.tileTo;
      if (cut && y0 < cut) {
        put(s, a, b, y0, Math.min(cut, y1), F.wainscot ? 'wood' : 'tile');
        if (y1 > cut) put(s, a, b, cut, y1, F.wall);
      } else put(s, a, b, y0, y1, F.wall);
    }
    // Trim boxes, laid along the wall in short runs that skip openings
    const strip = (y, h, d, m, c, skipDoors, skipAll) => {
      let c0 = 0;
      const cuts = local.filter((o) => (skipAll ? true : skipDoors ? o.type !== 'window' : false)).sort((p, q) => p.a - q.a);
      const seg = (a, b) => {
        if (b - a < 0.03) return;
        const mid = along + (a + b) / 2, L = b - a;
        const nx = s.n[0], nz = s.n[2];
        T.box(s.u[0] ? { w: L, h, d, x: mid, y, z: s.o[2] + nz * d / 2, m, c, b: 0.004 } : { w: d, h, d: L, x: s.o[0] + nx * d / 2, y, z: mid, m, c, b: 0.004 });
      };
      for (const o of cuts) { seg(c0, o.a - 0.055); c0 = o.b + 0.055; }
      seg(c0, s.a);
    };
    if (F.base) strip(0, 0.11, 0.016, 'satin', F.base, true);
    if (F.wainscot) {
      strip(F.wainscot, 0.045, 0.034, 'wood', '#ffffff', true, true);
      strip(F.wainscot - 0.11, 0.09, 0.014, 'wood', '#e8ddd2', true, true);
      for (let a = 0.35; a < s.a - 0.2; a += 0.62) {
        if (local.some((o) => a > o.a - 0.12 && a < o.b + 0.12)) continue;
        const q = along + a, w = 0.075, h = F.wainscot - 0.2;
        T.box(s.u[0] ? { w, h, d: 0.014, x: q, y: 0.1, z: s.o[2] + s.n[2] * 0.007, m: 'wood', b: 0.004 } : { w: 0.014, h, d: w, x: s.o[0] + s.n[0] * 0.007, y: 0.1, z: q, m: 'wood', b: 0.004 });
      }
    }
    if (F.tileTo) strip(F.tileTo, 0.03, 0.012, 'ceramic', '#2f4a43', true, true);
    if (F.rail) strip(F.rail, 0.035, 0.022, 'satin', '#5b4636', false);
    if (id !== 'utility') strip(CEIL - 0.06, 0.06, 0.035, 'paint', '#8d887c', false);

    // Colliders for this side, leaving doors and arches open
    let c0 = 0;
    const solid = (a, b) => {
      if (b - a < 0.02) return;
      const n = s.n, o = s.o;
      world.collide(s.u[0]
        ? { x0: along + a, x1: along + b, z0: n[2] > 0 ? o[2] - WALL : o[2], z1: n[2] > 0 ? o[2] : o[2] + WALL, wall: true }
        : { z0: along + a, z1: along + b, x0: n[0] > 0 ? o[0] - WALL : o[0], x1: n[0] > 0 ? o[0] : o[0] + WALL, wall: true });
    };
    for (const o of local.filter((q) => q.type !== 'window').sort((p, q) => p.a - q.a)) { solid(c0 - 0.1, o.a); c0 = o.b; }
    solid(c0, s.a + 0.1);
  }
  B.finish({ shell: true });
  T.finish();
}

/** Casing, lining and threshold for every opening. */
export function buildFrames(world) {
  for (const o of OPENINGS) {
    const room = o.rooms.find((r) => r && r !== 'balcony');
    const B = new Builder(world, room, 'frame-' + o.id);
    const D = WALL + 0.036, W = 0.075, mid = (o.a + o.b) / 2, len = o.b - o.a;
    const wood = !['wKitchen', 'wBath'].includes(o.id);
    const m = wood ? 'wood' : 'paint', c = wood ? '#f4e9df' : '#8e9189';
    const put = (along, y, w, h, d = D, mm = m, cc = c) => B.box(o.axis === 'z' ? { w, h, d, x: along, y, z: o.at, m: mm, c: cc } : { w: d, h, d: w, x: o.at, y, z: along, m: mm, c: cc });
    const base = o.base || 0;
    put(o.a - W / 2 + 0.025, base, W, o.top - base + 0.05); put(o.b + W / 2 - 0.025, base, W, o.top - base + 0.05);
    put(mid, o.top, len + W * 2 - 0.05, W);
    if (o.type === 'door' || o.type === 'arch') put(mid, -0.004, len, 0.012, WALL, 'wood', '#b5a598');
    if (o.type === 'window') {
      const inward = o.axis === 'z' ? (o.at === 9.3 ? -1 : 1) : 1;
      const sill = 0.2;
      B.box(o.axis === 'z' ? { w: len + 0.16, h: 0.035, d: sill, x: mid, y: o.base - 0.035, z: o.at + inward * 0.05, m, c } : { w: sill, h: 0.035, d: len + 0.16, x: o.at + inward * 0.05, y: o.base - 0.035, z: mid, m, c });
      const bars = o.id === 'wBath' ? 1 : 2;
      for (let k = 1; k < bars + 1; k++) put(o.a + (len * k) / (bars + 1), o.base, 0.032, o.top - o.base, 0.04);
      put(mid, o.base + (o.top - o.base) * 0.62, len, 0.032, 0.04);
      put(o.a + 0.035, o.base, 0.04, o.top - o.base, 0.045); put(o.b - 0.035, o.base, 0.04, o.top - o.base, 0.045);
      put(mid, o.base, len, 0.045, 0.045); put(mid, o.top - 0.04, len, 0.04, 0.045);
      B.quad(o.axis === 'z' ? { w: len, h: o.top - o.base, x: mid, y: (o.base + o.top) / 2, z: o.at, m: 'glass' } : { w: len, h: o.top - o.base, x: o.at, y: (o.base + o.top) / 2, z: mid, ry: Math.PI / 2, m: 'glass' });
      // Iron window grille on the outside, as on most flats in the city
      const out = -inward;
      for (let k = 0; k <= Math.round(len / 0.14); k++) {
        const q = o.a + (k * len) / Math.round(len / 0.14);
        B.box(o.axis === 'z' ? { w: 0.011, h: o.top - o.base, d: 0.011, x: q, y: o.base, z: o.at + out * 0.075, m: 'metal', c: '#26282a', ao: false, b: 0 } : { w: 0.011, h: o.top - o.base, d: 0.011, x: o.at + out * 0.075, y: o.base, z: q, m: 'metal', c: '#26282a', ao: false, b: 0 });
      }
      if (!o.rooms.includes('balcony')) world.collide(o.axis === 'z' ? { x0: o.a, x1: o.b, z0: o.at - 0.06, z1: o.at + 0.06 } : { z0: o.a, z1: o.b, x0: o.at - 0.06, x1: o.at + 0.06 });
    }
    B.finish({ shared: o.rooms.filter((r) => r && r !== room && r !== 'balcony') });
  }
}

/** Hinged doors. Returned objects hold the pivot node, collider and open/close state. */
export function buildDoors(world) {
  const doors = {};
  for (const o of OPENINGS.filter((q) => q.type === 'door')) {
    const len = o.b - o.a - 0.07, h = o.top - 0.045;
    const hinge = o.hinge === 'a' ? o.a + 0.035 : o.b - 0.035;
    const dir = o.hinge === 'a' ? 1 : -1;
    const x = o.axis === 'z' ? hinge : o.at, z = o.axis === 'z' ? o.at : hinge;
    // Babylon yaw t maps local +x to (cos t, -sin t) in (x, z)
    const closed = o.axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    const r = ROOMS[o.into], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const side = (t) => { const px = x + Math.cos(t) * 0.5, pz = z - Math.sin(t) * 0.5; return o.axis === 'z' ? Math.sign(pz - o.at) === Math.sign(cz - o.at) : Math.sign(px - o.at) === Math.sign(cx - o.at); };
    const sgn = side(closed + 1) ? 1 : -1;
    const room = o.rooms.includes('hall') ? 'hall' : o.rooms.find((q) => q && q !== 'balcony');
    const B = movable(world, room, 'door-' + o.id, x, 0.012, z, closed);
    const light = o.id === 'dBath' || o.id === 'dEnsuite', c = o.heavy ? '#a99384' : light ? '#cfc7b4' : '#f0e4d8', m = light ? 'paint' : 'wood';
    const cc = light ? '#9b9786' : c;
    const L = (q) => B.box({ m, c: cc, ...q });
    if (o.glass) {
      L({ w: 0.09, h, d: 0.04, x: 0.045 }); L({ w: 0.09, h, d: 0.04, x: len - 0.045 });
      L({ w: len, h: 0.1, d: 0.04, x: len / 2, y: h - 0.1 }); L({ w: len, h: 0.5, d: 0.04, x: len / 2 }); L({ w: len, h: 0.04, d: 0.035, x: len / 2, y: 1.25 });
      B.quad({ w: len - 0.16, h: h - 0.58, x: len / 2, y: 0.5 + (h - 0.6) / 2, m: 'glass' });
    } else {
      L({ w: len, h, d: o.heavy ? 0.05 : 0.034, x: len / 2 });
      const t = o.heavy ? 0.033 : 0.025;
      for (const s of [-1, 1]) {
        const st = 0.1;
        L({ w: st, h, d: 0.012, x: st / 2, z: s * t }); L({ w: st, h, d: 0.012, x: len - st / 2, z: s * t });
        for (const [y, hh] of o.heavy ? [[0, 0.16], [0.62, 0.1], [1.25, 0.1], [h - 0.12, 0.12]] : [[0, 0.18], [0.86, 0.13], [h - 0.12, 0.12]]) L({ w: len - st * 2 + 0.01, h: hh, d: 0.012, x: len / 2, y, z: s * t });
        if (o.heavy) L({ w: 0.09, h: h - 0.2, d: 0.012, x: len / 2, y: 0.1, z: s * t });
      }
    }
    for (const s of [-1, 1]) {
      const zz = s * (o.heavy ? 0.045 : 0.036);
      B.box({ w: 0.036, h: 0.17, d: 0.008, x: len - 0.06, y: 0.94, z: zz, m: 'metal', c: '#8a6a34' });
      B.cyl({ r: 0.009, h: 0.045, x: len - 0.06, y: 1.0, z: zz + s * 0.02, rx: Math.PI / 2, m: 'metal', c: '#8a6a34', seg: 8 });
      B.box({ w: 0.115, h: 0.018, d: 0.016, x: len - 0.105, y: 1.014, z: zz + s * 0.045, m: 'metal', c: '#a37d3e', b: 0.006 });
    }
    B.finish({ shared: o.rooms.filter((r) => r && r !== room && r !== 'balcony') });
    const seg = o.axis === 'z' ? { x0: o.a, x1: o.b, z0: o.at - 0.05, z1: o.at + 0.05 } : { z0: o.a, z1: o.b, x0: o.at - 0.05, x1: o.at + 0.05 };
    const door = { id: o.id, def: o, node: B.node, closed, sgn, t: o.open ? 1 : 0, target: o.open ? 1 : 0, speed: 2.2, locked: !!o.locked, collider: world.collide({ ...seg, door: true, on: !o.open }) };
    door.node.rotation.y = closed + sgn * door.t * 1.52;
    doors[o.id] = door;
    world.hot(o.id, room, { x: (seg.x0 + seg.x1) / 2, y: 1.05, z: (seg.z0 + seg.z1) / 2, hx: o.axis === 'z' ? 0.42 : 0.08, hy: 0.85, hz: o.axis === 'z' ? 0.08 : 0.42, door });
  }
  return doors;
}
