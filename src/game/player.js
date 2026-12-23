// First-person body: walking, collision, head movement and the torch in the player's hand.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { roomAt } from '../world/layout.js';

const R = 0.23, EYE = 1.58;

export class Player {
  constructor(camera, world) {
    this.cam = camera; this.world = world; this.x = 11.1; this.z = 4.95; this.yaw = -Math.PI / 2; this.pitch = 0; this.vx = 0; this.vz = 0; this.step = 0; this.bob = 0; this.motion = 1; this.eye = EYE; this.frozen = false; this.room = 'hall'; this.shake = 0;
    this.fwd = new Vector3(0, 0, 1); this.aim = new Vector3(0, 0, 1); this.right = new Vector3();
  }

  place(x, z, yaw, pitch = 0) { this.x = x; this.z = z; this.yaw = yaw; this.pitch = pitch; this.vx = this.vz = 0; this.room = roomAt(x, z) || this.room; this.aim.set(Math.sin(yaw), 0, Math.cos(yaw)); }

  update(dt, mv, look, onStep) {
    this.yaw += look.x; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + look.y));
    const sp = this.frozen ? 0 : mv.run ? 3.05 : 1.75, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const tx = (s * mv.y + c * mv.x) * sp, tz = (c * mv.y - s * mv.x) * sp, k = 1 - Math.exp(-dt * 11);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    const n = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.08));
    for (let i = 0; i < n; i++) { this.x += (this.vx * dt) / n; this.z += (this.vz * dt) / n; this._collide(); }
    this.speed = Math.hypot(this.vx, this.vz);
    this.room = roomAt(this.x, this.z) || this.room;
    this.step += this.speed * dt;
    const stride = mv.run ? 0.95 : 0.72;
    if (this.step > stride) { this.step -= stride; onStep?.(this.room, mv.run); }
    this.bob += (Math.min(1, this.speed / 2) - this.bob) * Math.min(1, dt * 8);
    this.apply(dt);
  }

  apply(dt = 0) {
    const p = (this.step / 0.72) * Math.PI, b = this.bob * this.motion;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = this.shake * this.motion * 0.03;
    this.cam.position.set(this.x + Math.cos(this.yaw) * Math.sin(p) * 0.012 * b, this.eye + Math.abs(Math.sin(p)) * 0.026 * b, this.z - Math.sin(this.yaw) * Math.sin(p) * 0.012 * b);
    this.cam.rotation.set(this.pitch + (Math.random() - 0.5) * sh, this.yaw + (Math.random() - 0.5) * sh, Math.sin(p) * 0.0035 * b);
    const cp = Math.cos(this.pitch);
    this.fwd.set(Math.sin(this.yaw) * cp, -Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    // The beam trails the eye slightly, which is what makes a torch feel hand held
    const k = dt ? 1 - Math.exp(-dt * 14) : 1; this.aim.x += (this.fwd.x - this.aim.x) * k; this.aim.y += (this.fwd.y - this.aim.y) * k; this.aim.z += (this.fwd.z - this.aim.z) * k; this.aim.normalize();
    const f = this.world.lights.flash; this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // Assign, never just mutate: the beam's cookie is only re-aimed by these setters
    f.position = f.position.set(this.cam.position.x + this.right.x * 0.13, this.cam.position.y - 0.14, this.cam.position.z + this.right.z * 0.13); f.direction = f.direction.copyFrom(this.aim);
    // Eyes adapt: the closer the lit surface, the softer the beam, so a panel at arm's length stays readable
    const d = this._reach(), want = Math.max(0.4, Math.min(1, (d / 2.4) ** 0.6)), L = this.world.lights; L.flashNear = dt ? L.flashNear + (want - L.flashNear) * Math.min(1, dt * 6) : want;
  }

  /** Distance along the beam to the first solid thing. */
  _reach() {
    const a = this.aim, y = this.cam.position.y; let best = a.y < -0.05 ? y / -a.y : a.y > 0.05 ? (2.7 - y) / a.y : 9;
    for (const c of this.world.colliders) {
      if (!c.on) continue; let t0 = 0, t1 = best, ok = true;
      for (const [o, d, lo, hi] of [[this.x, a.x, c.x0, c.x1], [this.z, a.z, c.z0, c.z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { ok = false; break; } continue; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) { ok = false; break; } }
      if (!ok || t0 >= best) continue; if (!c.wall && !c.door && y + a.y * t0 > (c.top || 1.15)) continue; best = t0;
    }
    return Math.max(0.2, best);
  }

  _collide() {
    for (let pass = 0; pass < 2; pass++) for (const c of this.world.colliders) {
      if (!c.on) continue;
      const nx = Math.max(c.x0, Math.min(this.x, c.x1)), nz = Math.max(c.z0, Math.min(this.z, c.z1)), dx = this.x - nx, dz = this.z - nz, d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-5) { this.x = nx + (dx / d) * R; this.z = nz + (dz / d) * R; continue; }
      const l = this.x - c.x0, r = c.x1 - this.x, b = this.z - c.z0, t = c.z1 - this.z, m = Math.min(l, r, b, t);
      if (m === l) this.x = c.x0 - R; else if (m === r) this.x = c.x1 + R; else if (m === b) this.z = c.z0 - R; else this.z = c.z1 + R;
    }
  }
}

/** True when nothing solid (walls, closed doors) stands between two floor points. */
export function clear(world, ax, az, bx, bz, ignore) {
  const dx = bx - ax, dz = bz - az;
  for (const c of world.colliders) {
    if (!c.on || c === ignore || !(c.wall || c.door)) continue;
    let t0 = 0, t1 = 0.985, ok = true;
    for (const [o, d, a, b] of [[ax, dx, c.x0 + 0.01, c.x1 - 0.01], [az, dz, c.z0 + 0.01, c.z1 - 0.01]]) {
      if (Math.abs(d) < 1e-7) { if (o < a || o > b) { ok = false; break; } continue; }
      let p = (a - o) / d, q = (b - o) / d; if (p > q) [p, q] = [q, p];
      t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) { ok = false; break; }
    }
    if (ok) return false;
  }
  return true;
}
