// Geometry kit. Everything in the flat is built from these primitives and merged per room + material,
// so a room costs a handful of draw calls. UVs are in metres, which keeps texture scale consistent.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const cache = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (c == null) return [1, 1, 1];
  if (!cache.has(c)) {
    const n = parseInt(c.slice(1), 16);
    cache.set(c, [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]);
  }
  return cache.get(c);
}

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const reseed = (s) => { seed = s; };

// ── primitives: each returns {p, n, u, i} centred on the origin ─────────────────────────────

/** Box with bevelled edges. The bevel shares face normals, so edges catch light softly. */
function cbox(w, h, d, bevel, swapGrain) {
  const half = [w / 2, h / 2, d / 2];
  const b = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45);
  const p = [], n = [], u = [], i = [];
  const idx = (sx, sy, sz, a) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + a;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const s = [sx, sy, sz];
    for (let a = 0; a < 3; a++) {
      const q = [0, 1, 2].map((k) => s[k] * (half[k] - (k === a ? 0 : b)));
      p.push(...q);
      n.push(a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0);
      const [k1, k2] = a === 0 ? [2, 1] : a === 1 ? [0, 2] : [0, 1];
      let uu = q[k1] + half[k1], vv = q[k2] + half[k2];
      if (swapGrain && half[k1] > half[k2]) [uu, vv] = [vv, uu];
      u.push(uu, vv);
    }
  }
  const quad = (a, b2, c, d2) => i.push(a, b2, c, a, c, d2);
  for (const s of [-1, 1]) {
    quad(idx(s, -1, -1, 0), idx(s, 1, -1, 0), idx(s, 1, 1, 0), idx(s, -1, 1, 0));
    quad(idx(-1, s, -1, 1), idx(1, s, -1, 1), idx(1, s, 1, 1), idx(-1, s, 1, 1));
    quad(idx(-1, -1, s, 2), idx(1, -1, s, 2), idx(1, 1, s, 2), idx(-1, 1, s, 2));
  }
  if (b > 0.0005) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      quad(idx(s, t, -1, 0), idx(s, t, 1, 0), idx(s, t, 1, 1), idx(s, t, -1, 1));
      quad(idx(s, -1, t, 0), idx(s, 1, t, 0), idx(s, 1, t, 2), idx(s, -1, t, 2));
      quad(idx(-1, s, t, 1), idx(1, s, t, 1), idx(1, s, t, 2), idx(-1, s, t, 2));
      for (const r of [-1, 1]) i.push(idx(s, t, r, 0), idx(s, t, r, 1), idx(s, t, r, 2));
    }
  }
  return { p, n, u, i };
}

/** Surface of revolution from a profile of [radius, y] points. Sharp profile corners stay sharp. */
function lathe(profile, seg = 16, sharp = false) {
  const p = [], n = [], u = [], i = [];
  let run = 0;
  const ring = (r, y, nr, ny, v) => {
    const base = p.length / 3;
    for (let k = 0; k <= seg; k++) {
      const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      p.push(c * r, y, s * r); n.push(c * nr, ny, s * nr); u.push((k / seg) * Math.max(0.05, r) * 6.283, v);
    }
    return base;
  };
  const nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
  for (let k = 0; k < profile.length - 1; k++) {
    const a = profile[k], b = profile[k + 1], m = nrm(a, b);
    let na = m, nb = m;
    if (!sharp) {
      if (k > 0) { const q = nrm(profile[k - 1], a); if (q[0] * m[0] + q[1] * m[1] > 0.4) na = [q[0] + m[0], q[1] + m[1]]; }
      if (k < profile.length - 2) { const q = nrm(b, profile[k + 2]); if (q[0] * m[0] + q[1] * m[1] > 0.4) nb = [q[0] + m[0], q[1] + m[1]]; }
      const la = Math.hypot(...na), lb = Math.hypot(...nb);
      na = [na[0] / la, na[1] / la]; nb = [nb[0] / lb, nb[1] / lb];
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const A = ring(a[0], a[1], na[0], na[1], run), B = ring(b[0], b[1], nb[0], nb[1], (run += len));
    for (let s = 0; s < seg; s++) i.push(A + s, A + s + 1, B + s + 1, A + s, B + s + 1, B + s);
  }
  return { p, n, u, i };
}

const cylinder = (r0, r1, h, seg = 14) => lathe([[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]], seg, true);

/** Superellipsoid: cushions, pillows, mattresses, anything soft. e = 1 is a sphere, 0.2 is boxy. */
function soft(w, h, d, e = 0.35, eh = e, seg = 14) {
  const p = [], n = [], u = [], i = [];
  const f = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  const rows = 10;
  for (let a = 0; a <= rows; a++) for (let b = 0; b <= seg; b++) {
    const v = -Math.PI / 2 + (a / rows) * Math.PI, t = -Math.PI + (b / seg) * Math.PI * 2;
    const cv = Math.cos(v), sv = Math.sin(v), ct = Math.cos(t), st = Math.sin(t);
    const x = f(cv, eh) * f(ct, e), y = f(sv, eh), z = f(cv, eh) * f(st, e);
    p.push(x * w / 2, y * h / 2, z * d / 2);
    const nx = f(cv, 2 - eh) * f(ct, 2 - e) / w, ny = f(sv, 2 - eh) / h, nz = f(cv, 2 - eh) * f(st, 2 - e) / d;
    const l = Math.hypot(nx, ny, nz) || 1;
    n.push(nx / l, ny / l, nz / l);
    u.push(x * w / 2 + (Math.abs(ny / l) > 0.5 ? 0 : z * d / 2), z * d / 2 + y * h / 2);
  }
  const W = seg + 1;
  for (let a = 0; a < rows; a++) for (let b = 0; b < seg; b++) {
    const k = a * W + b;
    i.push(k, k + 1, k + W + 1, k, k + W + 1, k + W);
  }
  return { p, n, u, i };
}

/** Parametric sheet: fn(s, t) -> [x, y, z] with s, t in 0..1. Normals are derived numerically. */
function sheet(fn, su, sv, uw = 1, vh = 1, uv01 = false, flip = false) {
  const p = [], n = [], u = [], i = [];
  for (let b = 0; b <= sv; b++) for (let a = 0; a <= su; a++) {
    const s = a / su, t = b / sv, q = fn(s, t), e = 0.004;
    const q1 = fn(s + e, t), q2 = fn(s, t + e);
    const A = [q1[0] - q[0], q1[1] - q[1], q1[2] - q[2]], B = [q2[0] - q[0], q2[1] - q[1], q2[2] - q[2]];
    const c = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = (Math.hypot(...c) || 1) * (flip ? -1 : 1);
    p.push(...q); n.push(c[0] / l, c[1] / l, c[2] / l);
    u.push(uv01 ? s : s * uw, uv01 ? t : t * vh);
  }
  const W = su + 1;
  for (let b = 0; b < sv; b++) for (let a = 0; a < su; a++) {
    const k = b * W + a;
    i.push(k, k + 1, k + W + 1, k, k + W + 1, k + W);
  }
  return { p, n, u, i };
}

/** Round tube along a polyline. */
function tube(pts, r, seg = 7) {
  const p = [], n = [], u = [], i = [];
  let len = 0;
  pts.forEach((q, k) => {
    const a = Vector3.FromArray(pts[Math.max(0, k - 1)]), b = Vector3.FromArray(pts[Math.min(pts.length - 1, k + 1)]);
    const t = b.subtract(a).normalize();
    const up = Math.abs(t.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const s = Vector3.Cross(t, up).normalize(), v = Vector3.Cross(s, t);
    if (k) len += Vector3.Distance(Vector3.FromArray(pts[k - 1]), Vector3.FromArray(q));
    for (let j = 0; j <= seg; j++) {
      const g = (j / seg) * Math.PI * 2, c = Math.cos(g), e = Math.sin(g);
      const nx = s.x * c + v.x * e, ny = s.y * c + v.y * e, nz = s.z * c + v.z * e;
      p.push(q[0] + nx * r, q[1] + ny * r, q[2] + nz * r); n.push(nx, ny, nz); u.push((j / seg) * r * 6.28, len);
    }
  });
  const W = seg + 1;
  for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < seg; j++) {
    const a = k * W + j;
    i.push(a, a + 1, a + W + 1, a, a + W + 1, a + W);
  }
  return { p, n, u, i };
}

/** Four-sided loft between a front rectangle and a back rectangle: CRT housings, lampshades, hoods. */
function loft(w0, h0, w1, h1, d, y1 = 0) {
  const F = [[-w0 / 2, -h0 / 2, -d / 2], [w0 / 2, -h0 / 2, -d / 2], [w0 / 2, h0 / 2, -d / 2], [-w0 / 2, h0 / 2, -d / 2]];
  const B = [[-w1 / 2, y1 - h1 / 2, d / 2], [w1 / 2, y1 - h1 / 2, d / 2], [w1 / 2, y1 + h1 / 2, d / 2], [-w1 / 2, y1 + h1 / 2, d / 2]];
  const p = [], n = [], u = [], i = [];
  const face = (a, b, c, e, out) => {
    const A = Vector3.FromArray(a), v = Vector3.Cross(Vector3.FromArray(b).subtract(A), Vector3.FromArray(c).subtract(A)).normalize();
    if (Vector3.Dot(v, out) < 0) v.scaleInPlace(-1);
    const k = p.length / 3;
    for (const q of [a, b, c, e]) { p.push(...q); n.push(v.x, v.y, v.z); u.push(q[0] + q[2], q[1] + q[2]); }
    i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  face(F[0], F[1], F[2], F[3], new Vector3(0, 0, -1)); face(B[0], B[1], B[2], B[3], new Vector3(0, 0, 1));
  face(F[0], F[1], B[1], B[0], new Vector3(0, -1, 0)); face(F[3], F[2], B[2], B[3], new Vector3(0, 1, 0));
  face(F[0], F[3], B[3], B[0], new Vector3(-1, 0, 0)); face(F[1], F[2], B[2], B[1], new Vector3(1, 0, 0));
  return { p, n, u, i };
}

const quadPrim = (w, h) => ({
  p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0],
  n: [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3], uv01: true,
});

// ── builder ─────────────────────────────────────────────────────────────────────────────────

const M = new Matrix(), Q = new Quaternion(), ONE = new Vector3(1, 1, 1), T = new Vector3(), O = new Vector3();

export class Builder {
  /** @param {object} world shared registry (scene, mats, occluders)  @param {string} room */
  constructor(world, room, name, node = null) {
    this.world = world; this.room = room; this.name = name; this.node = node;
    this.batches = new Map();
    this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9];
  }

  _put(prim, o, half) {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, m = 'paint', c, uvScale } = o;
    Quaternion.RotationYawPitchRollToRef(ry, rx, rz, Q);
    T.set(x, y, z);
    Matrix.ComposeToRef(ONE, Q, T, M);
    let b = this.batches.get(m);
    if (!b) this.batches.set(m, (b = { p: [], n: [], u: [], c: [], i: [] }));
    const base = b.p.length / 3, col = rgb(c), mat = this.world.mats.get(m);
    const sc = prim.uv01 || o.uv01 ? 1 : 1 / (uvScale || mat.metadata?.scale || 1);
    const ou = prim.uv01 || o.uv01 ? 0 : rnd(), ov = prim.uv01 || o.uv01 ? 0 : rnd();
    for (let k = 0; k < prim.p.length; k += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(prim.p[k], prim.p[k + 1], prim.p[k + 2], M, O);
      b.p.push(O.x, O.y, O.z);
      for (const [a, v] of [[0, O.x], [1, O.y], [2, O.z]]) { if (v < this.min[a]) this.min[a] = v; if (v > this.max[a]) this.max[a] = v; }
      Vector3.TransformNormalFromFloatsToRef(prim.n[k], prim.n[k + 1], prim.n[k + 2], M, O);
      b.n.push(O.x, O.y, O.z);
      b.c.push(col[0], col[1], col[2], 1);
    }
    for (let k = 0; k < prim.u.length; k += 2) {
      let uu = prim.u[k], vv = prim.u[k + 1];
      if (o.rot) [uu, vv] = [vv, uu];
      b.u.push(uu * sc + ou, vv * sc + ov);
    }
    // Babylon front faces wind so that cross(b-a, c-a) opposes the normal. Fix any triangle that does not.
    const P = b.p, N = b.n;
    for (let k = 0; k < prim.i.length; k += 3) {
      const a = base + prim.i[k]; let e = base + prim.i[k + 1], f = base + prim.i[k + 2];
      const ax = P[e * 3] - P[a * 3], ay = P[e * 3 + 1] - P[a * 3 + 1], az = P[e * 3 + 2] - P[a * 3 + 2];
      const bx = P[f * 3] - P[a * 3], by = P[f * 3 + 1] - P[a * 3 + 1], bz = P[f * 3 + 2] - P[a * 3 + 2];
      const nx = N[a * 3] + N[e * 3] + N[f * 3], ny = N[a * 3 + 1] + N[e * 3 + 1] + N[f * 3 + 1], nz = N[a * 3 + 2] + N[e * 3 + 2] + N[f * 3 + 2];
      if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz > 0) [e, f] = [f, e];
      b.i.push(a, e, f);
    }
    if (half && !this.node && o.ao !== false) this.world.occluders.push({ inv: Matrix.Invert(M).asArray().slice(), h: half, room: this.room });
    return this;
  }

  /** y is the underside, so furniture stacks naturally. */
  box(o) {
    const { w, h, d, b = 0.006 } = o;
    return this._put(cbox(w, h, d, b, o.m === 'wood' || o.m === 'woodlight'), { ...o, y: (o.y || 0) + h / 2 }, [w / 2, h / 2, d / 2]);
  }
  cyl(o) { const { r, r1 = r, h, seg } = o; const R = Math.max(r, r1); return this._put(cylinder(r, r1, h, seg), { ...o, y: (o.y || 0) + h / 2 }, [R * 0.85, h / 2, R * 0.85]); }
  lathe(o) { const R = Math.max(...o.pts.map((q) => q[0])), hs = o.pts.map((q) => q[1]); const h = Math.max(...hs) - Math.min(...hs); return this._put(lathe(o.pts, o.seg), o, o.solid === false ? null : [R * 0.6, h / 2, R * 0.6]); }
  soft(o) { return this._put(soft(o.w, o.h, o.d, o.e, o.eh, o.seg), { ...o, y: (o.y || 0) + o.h / 2 }, [o.w * 0.46, o.h * 0.44, o.d * 0.46]); }
  sheet(o) { return this._put(sheet(o.fn, o.su || 24, o.sv || 6, o.uw, o.vh, o.uv01, o.flip), o, null); }
  tube(o) { return this._put(tube(o.pts, o.r, o.seg), o, null); }
  loft(o) { return this._put(loft(o.w0, o.h0, o.w1, o.h1, o.d, o.y1), o, [(o.w0 + o.w1) / 4, (o.h0 + o.h1) / 4, o.d / 2]); }
  quad(o) { return this._put(quadPrim(o.w, o.h), o, null); }
  raw(prim, o) { return this._put(prim, o, null); }

  finish(opts = {}) {
    const out = [];
    for (const [m, b] of this.batches) {
      const mesh = new Mesh(`${this.room}/${this.name}/${m}`, this.world.scene);
      const vd = new VertexData();
      vd.positions = b.p; vd.normals = b.n; vd.uvs = b.u; vd.colors = b.c; vd.indices = b.i;
      if (b.u2) vd.uvs2 = b.u2;
      const ao = this.world.ao?.get(mesh.name);
      if (ao && ao.length * 4 === b.c.length) for (let k = 0; k < ao.length; k++) { const f = ao[k] / 255; b.c[k * 4] *= f; b.c[k * 4 + 1] *= f; b.c[k * 4 + 2] *= f; }
      vd.applyToMesh(mesh, !!opts.updatable);
      mesh.material = this.world.mats.get(m);
      mesh.isPickable = false;
      mesh.metadata = { room: this.room };
      if (this.node) mesh.parent = this.node; else mesh.freezeWorldMatrix();
      mesh.receiveShadows = !opts.noReceive;
      this.world.addMesh(mesh, this.room, !!this.node, opts);
      out.push(mesh);
    }
    this.meshes = out;
    return this;
  }
}

/** A movable object: its own node and pivot, local coordinates inside. */
export function movable(world, room, name, x, y, z, ry = 0) {
  const node = new TransformNode(name, world.scene);
  node.position.set(x, y, z); node.rotation.y = ry;
  return new Builder(world, room, name, node);
}
