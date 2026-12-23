// Ambient occlusion bake. Dev only: run `node tools/bake.mjs` after changing the flat's layout or furniture.
// Shell surfaces go to one small texture per room; furniture gets one byte per vertex.
import { ROOMS, OPENINGS, CEIL, WALL } from '../world/layout.js';
import { atlas } from '../world/shell.js';

const REACH = 1.25, I = WALL / 2;

function dirs(n) {
  const out = [];
  for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, a = k * 2.399963; const r = Math.sqrt(u), z = Math.sqrt(1 - u); out.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
  return out;
}

export function bake(world) {
  const occ = {};
  for (const o of world.occluders) {
    const m = o.inv, h = o.h;
    // Centre in world space: solve inv * c = 0. Rotation is orthonormal, so transpose it.
    const c = [0, 1, 2].map((k) => -(m[12] * m[k * 4] + m[13] * m[k * 4 + 1] + m[14] * m[k * 4 + 2]));
    (occ[o.room] ||= []).push({ m, h, c, r: Math.hypot(...h) });
  }
  const cast = (p, n, rays, room, near) => {
    const r = ROOMS[room], b = [r.x0 + I, 0, r.z0 + I, r.x1 - I, CEIL, r.z1 - I];
    const t = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let tx = t[1] * n[2] - t[2] * n[1], ty = t[2] * n[0] - t[0] * n[2], tz = t[0] * n[1] - t[1] * n[0]; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l;
    const bx = n[1] * tz - n[2] * ty, by = n[2] * tx - n[0] * tz, bz = n[0] * ty - n[1] * tx;
    let sum = 0;
    for (const q of rays) {
      const dx = tx * q[0] + bx * q[1] + n[0] * q[2], dy = ty * q[0] + by * q[1] + n[1] * q[2], dz = tz * q[0] + bz * q[1] + n[2] * q[2];
      let hit = REACH;
      if (!r.outside) {
        const ex = dx > 0 ? (b[3] - p[0]) / dx : dx < 0 ? (b[0] - p[0]) / dx : 1e9, ey = dy > 0 ? (b[4] - p[1]) / dy : dy < 0 ? (b[1] - p[1]) / dy : 1e9, ez = dz > 0 ? (b[5] - p[2]) / dz : dz < 0 ? (b[2] - p[2]) / dz : 1e9;
        const e = Math.min(ex, ey, ez);
        if (e >= 0 && e < hit) {
          let open = false;
          if (e !== ey) { const wx = p[0] + dx * e, wy = p[1] + dy * e, wz = p[2] + dz * e; for (const o of OPENINGS) if (o.rooms.includes(room) && o.type !== 'door' && wy > (o.base || 0) && wy < o.top && (o.axis === 'z' ? e === ez && Math.abs(wz - o.at) < 0.1 && wx > o.a && wx < o.b : e === ex && Math.abs(wx - o.at) < 0.1 && wz > o.a && wz < o.b)) open = true; }
          if (!open) hit = e;
        }
      }
      for (const o of near) {
        const m = o.m, h = o.h;
        const ox = p[0] * m[0] + p[1] * m[4] + p[2] * m[8] + m[12], oy = p[0] * m[1] + p[1] * m[5] + p[2] * m[9] + m[13], oz = p[0] * m[2] + p[1] * m[6] + p[2] * m[10] + m[14];
        const vx = dx * m[0] + dy * m[4] + dz * m[8], vy = dx * m[1] + dy * m[5] + dz * m[9], vz = dx * m[2] + dy * m[6] + dz * m[10];
        let t0 = -1e9, t1 = 1e9, ok = true;
        for (const [oo, vv, hh] of [[ox, vx, h[0]], [oy, vy, h[1]], [oz, vz, h[2]]]) {
          if (Math.abs(vv) < 1e-6) { if (Math.abs(oo) > hh) { ok = false; break; } continue; }
          let a = (-hh - oo) / vv, z = (hh - oo) / vv; if (a > z) [a, z] = [z, a];
          if (a > t0) t0 = a; if (z < t1) t1 = z; if (t0 > t1) { ok = false; break; }
        }
        if (ok && t0 > 0.0005 && t0 < hit) hit = t0;
      }
      const f = 1 - hit / REACH; sum += f;
    }
    return Math.max(0, 1 - (sum / rays.length) * 1.35);
  };
  const nearby = (p, list) => list.filter((o) => Math.hypot(o.c[0] - p[0], o.c[1] - p[1], o.c[2] - p[2]) < o.r + REACH);

  const maps = {}, R = dirs(56), V = dirs(28);
  for (const id in ROOMS) {
    if (ROOMS[id].outside) continue;
    const at = atlas(id), buf = new Float32Array(at.W * at.H).fill(-1), list = occ[id] || [];
    for (const s of at.surf) for (let y = 0; y < s.ph; y++) for (let x = 0; x < s.pw; x++) {
      const a = ((x + 0.02) / (s.pw - 1 + 0.04)) * s.a, v = ((y + 0.02) / (s.ph - 1 + 0.04)) * s.b;
      const p = [0, 1, 2].map((k) => s.o[k] + s.u[k] * a + s.v[k] * v + s.n[k] * 0.006);
      buf[(s.py + y) * at.W + s.px + x] = cast(p, s.n, R, id, nearby(p, list));
    }
    // Pad edges so filtering never reads an empty texel
    for (let pass = 0; pass < 2; pass++) { const c = buf.slice(); for (let y = 0; y < at.H; y++) for (let x = 0; x < at.W; x++) { const k = y * at.W + x; if (c[k] >= 0) continue; let s = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= at.W || Y >= at.H) continue; const q = c[Y * at.W + X]; if (q >= 0) { s += q; n++; } } if (n) buf[k] = s / n; } }
    const cv = document.createElement('canvas'); cv.width = at.W; cv.height = at.H; const g = cv.getContext('2d'), im = g.createImageData(at.W, at.H);
    for (let k = 0; k < buf.length; k++) { const v = Math.round((0.22 + 0.78 * Math.max(0, buf[k])) * 255); im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); maps[id] = cv.toDataURL('image/webp', 0.9);
  }

  const index = [], chunks = [];
  for (const room in world.rooms) for (const mesh of world.rooms[room]) {
    if (mesh.metadata.dynamic || mesh.metadata.shell) continue;
    const P = mesh.getVerticesData('position'), N = mesh.getVerticesData('normal'), out = new Uint8Array(P.length / 3), list = occ[room] || [];
    for (let k = 0; k < out.length; k++) { const n = [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]], p = [P[k * 3] + n[0] * 0.012, P[k * 3 + 1] + n[1] * 0.012, P[k * 3 + 2] + n[2] * 0.012]; let a = cast(p, n, V, room, nearby(p, list)); if (/fabric|quilt/.test(mesh.name)) { const m = n.map((q) => -q), q = p.map((v, i) => v + m[i] * 0.024); a = Math.max(a, cast(q, m, V, room, nearby(q, list))); } out[k] = Math.round((0.24 + 0.76 * a) * 255); }
    index.push([mesh.name, out.length]); chunks.push(out);
  }
  let n = 0; for (const c of chunks) n += c.length;
  const all = new Uint8Array(n); n = 0; for (const c of chunks) { all.set(c, n); n += c.length; }
  let s = ''; for (let k = 0; k < all.length; k += 8192) s += String.fromCharCode(...all.subarray(k, k + 8192));
  return { maps, index, ao: btoa(s) };
}
