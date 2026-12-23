// Noor. A drifting figure that glows faintly by herself and answers to the torch.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { NAV, roomAt } from '../world/layout.js';
import { clear } from './player.js';

const NX = 8, NY = 18, H = 1.74, W = H * (512 / 1164);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Ghost {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.mode = 'gone'; this.alpha = 0; this.want = 0; this.x = 0; this.z = 0; this.t = 0; this.seen = 0; this.burn = 0; this.path = []; this.timer = 20; this.speed = 0.85; this.walk = 0; this.chase = false; this.calm = false;
    this.mesh = this._mesh('ghost'); this.twin = this._mesh('ghost-mirror'); this.twin.isVisible = false;
    this.light = 0;
  }

  _mesh(name) {
    const m = new Mesh(name, this.scene), p = [], u = [], i = [];
    for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { p.push((x / NX - 0.5) * W, (y / NY) * H, 0); u.push(x / NX, y / NY); }
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = y * (NX + 1) + x; i.push(a, a + 1, a + NX + 2, a, a + NX + 2, a + NX + 1); }
    const v = new VertexData(); v.positions = p; v.uvs = u; v.indices = i; v.normals = p.map((_, k) => (k % 3 === 2 ? -1 : 0)); v.applyToMesh(m, true);
    if (!this.mat) {
      const t = new Texture('./tex/ghost_body.webp', this.scene, false, true); t.hasAlpha = true;
      const mat = (this.mat = new StandardMaterial('ghost', this.scene));
      mat.disableLighting = true; mat.emissiveTexture = t; mat.opacityTexture = t; mat.backFaceCulling = false; mat.emissiveColor = Color3.Black(); mat.disableDepthWrite = true; mat.fogEnabled = false; this.tex = t;
    }
    m.material = this.mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.isVisible = false; this.base = p;
    return m;
  }

  // ── placing ──
  show(x, z, { fade = 0.5, chase = false } = {}) { this.x = x; this.z = z; this.want = 1; this.fade = fade; this.mode = chase ? 'walk' : 'stand'; this.seen = 0; this.burn = 0; this.life = 0; this.path = []; }
  hide(fade = 0.35) { this.want = 0; this.fade = fade; if (this.mode !== 'gone') this.mode = 'fading'; }

  nearestNode(x, z) {
    let best = null, bd = 1e9;
    for (const k in NAV.nodes) { const n = NAV.nodes[k], d = Math.hypot(n[0] - x, n[1] - z); if (d < bd && (d < 0.4 || clear(this.world, x, z, n[0], n[1]))) { bd = d; best = k; } }
    if (!best) for (const k in NAV.nodes) { const d = dist(NAV.nodes[k], [x, z]); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  /** Shortest route over the navigation graph. She can open unlocked doors. */
  route(from, to) {
    const D = { [from]: 0 }, prev = {}, open = new Set([from]);
    while (open.size) {
      let c = null; for (const k of open) if (c === null || D[k] < D[c]) c = k;
      open.delete(c); if (c === to) break;
      for (const [a, b, door] of NAV.edges) {
        const o = a === c ? b : b === c ? a : null; if (!o) continue;
        const d = door && this.world.doors[door]; if (d?.locked) continue;
        const w = D[c] + dist(NAV.nodes[a], NAV.nodes[b]);
        if (w < (D[o] ?? 1e9)) { D[o] = w; prev[o] = c; open.add(o); }
      }
    }
    if (D[to] === undefined) return null;
    const out = [to]; while (out[0] !== from) out.unshift(prev[out[0]]);
    return { nodes: out, length: D[to] };
  }

  /** Chooses an entrance out of sight, a fair distance away by foot. */
  spawnPoint(px, pz) {
    const to = this.nearestNode(px, pz), opts = [];
    for (const k in NAV.nodes) { const [x, z] = NAV.nodes[k]; if (Math.hypot(x - px, z - pz) < 4 || clear(this.world, px, pz, x, z)) continue; const r = this.route(k, to); if (r && r.length > 5 && r.length < 13) opts.push(k); }
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
  }

  // ── per frame ──
  update(dt, p, torch, ev) {
    this.t += dt;
    const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz) || 1e-4, room = roomAt(this.x, this.z);
    const see = this.alpha > 0.15 && clear(this.world, p.x, p.z, this.x, this.z);
    const facing = (dx * p.fwd.x + dz * p.fwd.z) / d / (Math.hypot(p.fwd.x, p.fwd.z) || 1), beam = (dx * p.aim.x + dz * p.aim.z) / d / (Math.hypot(p.aim.x, p.aim.z) || 1);
    this.inView = see && facing > 0.6; this.distance = d; this.lineOfSight = see;
    const lit = see && torch > 0.3 && beam > 0.955 && d < 8;
    if (this.inView) this.seen += dt;
    this.life = (this.life || 0) + dt;

    if (this.mode === 'walk') {
      if (lit) { this.burn += dt; if (this.burn > 0.25) this.recoil = 0.35; } else this.burn = Math.max(0, this.burn - dt * 0.5);
      this.recoil = Math.max(0, (this.recoil || 0) - dt);
      if (this.burn > (this.need || 1.5)) { this.hide(0.5); ev('banished'); }
      else {
        const sp = this.speed * (this.recoil > 0 ? 0.12 : 1); this.walk += sp * dt; this._step(dt, p, sp);
        if (d < 0.72 && see) { this.hide(0.05); ev('caught'); }
        if (this.life > 45 && !see) { this.hide(0.3); ev('lost'); }
      }
    }
    if (this.alpha !== this.want) { const k = dt / Math.max(0.01, this.fade || 0.4); this.alpha = this.want > this.alpha ? Math.min(this.want, this.alpha + k) : Math.max(this.want, this.alpha - k); if (this.alpha === 0 && this.mode === 'fading') { this.mode = 'gone'; ev('gone'); } }
    this.mesh.isVisible = this.alpha > 0.01 && !this.mirrorOnly;
    if (!this.mesh.isVisible && !this.mirrorOnly) return;

    // Brightness: moonlit by default, brighter in a lit room, bleached by the torch
    const flick = 0.92 + 0.08 * Math.sin(this.t * 17) * Math.sin(this.t * 5.3);
    // Her cloth catches the beam like the walls do, or she would melt into them; `wash` is how much of it reaches her
    const wash = see ? torch * Math.max(0, Math.min(1, (beam - 0.8) / 0.16)) * Math.max(0, 1 - d / 15) : 0;
    // Capped: above 1 she blooms into a white cut-out
    const target = Math.min(1.02, 0.42 + (this.glow || 0) * 0.75 + (this.world.lights.power * 0.5) + wash * 0.95); this.light += (target - this.light) * Math.min(1, dt * 7);
    this.tex.level = this.light * flick; this.mat.alpha = this.alpha * (lit ? (0.76 + 0.16 * Math.sin(this.t * 34)) * (1 - 0.5 * Math.min(1, this.burn / (this.need || 1.5))) : 0.96);
    const face = Math.atan2(-dx, -dz) + Math.PI, bob = Math.sin(this.t * 1.5) * 0.012;
    this.mesh.position.set(this.x, 0.015 + bob, this.z); this.mesh.rotation.y = face;
    this._sway(this.mesh, lit ? 1 : 0);
  }

  _sway(mesh, pain) {
    const q = this._buf || (this._buf = new Float32Array(this.base.length)), b = this.base, t = this.t;
    for (let k = 0; k < b.length; k += 3) {
      const y = b[k + 1], h = y / H, low = Math.max(0, 0.55 - h), hair = Math.max(0, 1 - Math.abs(h - 0.68) * 4) * Math.abs(b[k]) * 3;
      q[k] = b[k] + Math.sin(t * 1.7 + y * 4.2) * (0.05 * low + 0.018 * hair) + Math.sin(t * 0.9) * 0.02 * h * h + (pain ? Math.sin(t * 60 + y * 30) * 0.014 : 0);
      q[k + 1] = y; q[k + 2] = Math.sin(t * 1.3 + b[k] * 9) * 0.03 * low;
    }
    mesh.updateVerticesData('position', q);
  }

  _step(dt, p, sp) {
    this.re = (this.re || 0) - dt;
    const direct = clear(this.world, this.x, this.z, p.x, p.z);
    if (direct) { this.path = [[p.x, p.z]]; } else if (this.re <= 0 || !this.path.length) {
      this.re = 0.6; const a = this.nearestNode(this.x, this.z), b = this.nearestNode(p.x, p.z), r = this.route(a, b);
      if (r) { this.path = r.nodes.map((n) => NAV.nodes[n]); if (this.path.length > 1 && dist(this.path[1], [this.x, this.z]) < dist(this.path[0], this.path[1]) + 0.05) this.path.shift(); this.path.push([p.x, p.z]); }
    }
    const q = this.path[0]; if (!q) return;
    const dx = q[0] - this.x, dz = q[1] - this.z, l = Math.hypot(dx, dz);
    if (l < 0.12) { this.path.shift(); return; }
    this.x += (dx / l) * sp * dt; this.z += (dz / l) * sp * dt;
    for (const id in this.world.doors) { const D = this.world.doors[id], c = D.collider; if (!D.locked && D.target < 0.5 && Math.hypot((c.x0 + c.x1) / 2 - this.x, (c.z0 + c.z1) / 2 - this.z) < 0.8) { D.target = 1; D.speed = 1.1; this.onDoor?.(D); } }
  }
}
