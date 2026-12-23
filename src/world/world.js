import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { ROOMS } from './layout.js';
import { Materials } from './materials.js';
import { buildShell, buildFrames, buildDoors } from './shell.js';
import { buildProps } from './props.js';
import { LightRig } from './lights.js';

export class World {
  constructor(scene, quality, { baked } = {}) {
    this.scene = scene; this.quality = quality;
    this.occluders = []; this.colliders = []; this.hots = new Map(); this.nodes = {}; this.rooms = {}; this.sharedMeshes = {};
    this.ao = baked?.ao || null; this.useBake = !!baked;
    this.mats = new Materials(scene, quality);
  }

  static async loadBake() {
    try {
      const [idx, bin] = await Promise.all([fetch('./bake/ao.json').then((r) => r.json()), fetch('./bake/ao.bin').then((r) => r.arrayBuffer())]);
      const ao = new Map(), u8 = new Uint8Array(bin);
      let o = 0;
      for (const [name, n] of idx) { ao.set(name, u8.subarray(o, o + n)); o += n; }
      return { ao };
    } catch { return null; }
  }

  lightmap(id) {
    if (!this.useBake) return null;
    const t = new Texture(`./bake/${id}.webp`, this.scene, false, true);
    t.coordinatesIndex = 1; t.gammaSpace = false; t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  }

  build() {
    buildProps(this);
    for (const id in ROOMS) if (!ROOMS[id].outside) buildShell(this, id);
    buildFrames(this);
    this.doors = buildDoors(this);
    this._outside();
    this.lights = new LightRig(this);
    return this;
  }

  addMesh(mesh, room, dynamic, opts) { (this.rooms[room] ||= []).push(mesh); mesh.metadata.dynamic = dynamic; mesh.metadata.shell = !!opts.shell; if (opts.shared?.length) for (const r of opts.shared) (this.sharedMeshes[r] ||= []).push(mesh); }
  collide(c) { c.on ??= true; this.colliders.push(c); return c; }
  solid(x0, z0, x1, z1) { return this.collide({ x0, z0, x1, z1 }); }

  /** Register something the player can point at. Half extents hx, hy, hz. `node` makes it follow a movable. */
  hot(id, room, o) { const h = { id, room, on: true, ...o }; this.hots.set(id, h); return h; }

  _outside() {
    const { scene } = this;
    const sky = new StandardMaterial('sky', scene);
    sky.disableLighting = true; sky.emissiveTexture = new Texture('./tex/skyline.webp', scene, false, true); sky.fogEnabled = false; sky.backFaceCulling = false;
    this.sky = sky; this.outside = [];
    for (const [x, z, ry, w] of [[3, -16, Math.PI, 40], [4, 26, 0, 40], [-16, 5, -Math.PI / 2, 40]]) {
      const p = CreatePlane('sky', { width: w, height: 20 }, scene);
      p.position.set(x, 3.4, z); p.rotation.y = ry; p.material = sky; p.isPickable = false; p.freezeWorldMatrix(); p.applyFog = false; this.outside.push(p);
    }
    // Rain: two scrolling streak sheets per opening side
    const streaks = () => {
    const t = new DynamicTexture('rain', { width: 256, height: 512 }, scene, true);
    const g = t.getContext();
    g.clearRect(0, 0, 256, 512);
    for (let k = 0; k < 150; k++) { const x = Math.random() * 256, y = Math.random() * 512, l = 20 + Math.random() * 60, a = 0.12 + Math.random() * 0.3; for (const dy of [0, -512]) { const gr = g.createLinearGradient(0, y + dy, 0, y + dy + l); gr.addColorStop(0, 'rgba(170,190,215,0)'); gr.addColorStop(1, `rgba(190,208,230,${a})`); g.strokeStyle = gr; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x + 1.5, y + dy + l); g.stroke(); } }
    t.update(true); t.hasAlpha = true; return t;
    };
    this.rainTex = [];
    for (const [k, sp] of [[1, 1], [2, 1.5]]) {
      const c = streaks(); c.uScale = k === 1 ? 5 : 3; c.vScale = k === 1 ? 1.6 : 1; c.metadata = { sp };
      const m = new StandardMaterial('rain' + k, scene); m.disableLighting = true; m.emissiveColor = new Color3(0.5, 0.58, 0.7); m.opacityTexture = c; m.alpha = 0.75; m.disableDepthWrite = true; m.fogEnabled = false; m.backFaceCulling = false;
      this.rainTex.push(c);
      for (const [x, z, ry, w] of [[3.6, -1.7 - k * 0.7, 0, 14], [3, 9.7 + k * 0.6, 0, 12], [-0.6 - k * 0.6, 5, Math.PI / 2, 6]]) { const p = CreatePlane('rainsheet', { width: w, height: 5 }, scene); p.position.set(x, 1.6, z); p.rotation.y = ry; p.material = m; p.isPickable = false; p.freezeWorldMatrix(); this.outside.push(p); }
    }
  }

  update(dt, time) {
    for (const c of this.rainTex) c.vOffset = (time * c.metadata.sp * 1.3) % 1;
    for (const id in this.doors) {
      const d = this.doors[id];
      if (d.t !== d.target) {
        const s = d.speed * dt;
        d.t = Math.abs(d.target - d.t) <= s ? d.target : d.t + Math.sign(d.target - d.t) * s;
        const e = d.t * d.t * (3 - 2 * d.t);
        d.node.rotation.y = d.closed + d.sgn * e * 1.52;
        d.collider.on = d.t < 0.45;
      }
    }
    this.lights.update(dt, time);
  }

  /** Only rooms reachable through open doors (three hops) are drawn. */
  cull(room, eye) {
    const seen = new Set([room, 'balcony']), q = [[room, 0]];
    while (q.length) {
      const [r, n] = q.shift();
      if (n >= 3) continue;
      for (const [a, b, d] of LINKS) {
        const o = a === r ? b : b === r ? a : null;
        if (!o || seen.has(o) || (d && this.doors[d].t < 0.02)) continue;
        seen.add(o); q.push([o, n + 1]);
      }
    }
    if (room === 'balcony') { seen.add('living'); }
    const key = [...seen].sort().join();
    if (key === this._cullKey) return;
    this._cullKey = key;
    for (const id in this.rooms) { const on = seen.has(id); for (const m of this.rooms[id]) if (m.isVisible !== on) m.isVisible = on; }
    for (const id of seen) for (const m of this.sharedMeshes[id] || []) m.isVisible = true;
  }
}

const LINKS = [['living', 'hall'], ['living', 'kitchen'], ['kitchen', 'hall', 'dKitchen'], ['kitchen', 'utility', 'dUtility'], ['hall', 'bedroom', 'dBedroom'], ['hall', 'bath', 'dBath'], ['bedroom', 'bath', 'dEnsuite'], ['hall', 'darkroom', 'dDark']];
