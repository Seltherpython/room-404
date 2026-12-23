// Every light belongs to one room and only lights that room's meshes, so nothing leaks through walls.
// Intensities change per frame; lights are never enabled/disabled, which would recompile shaders mid-game.
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const TUNGSTEN = new Color3(1, 0.62, 0.3), COOL = new Color3(0.72, 0.95, 0.82), MOON = new Color3(0.36, 0.52, 0.9), RED = new Color3(1, 0.07, 0.03), CRT = new Color3(0.4, 0.85, 0.95);

export class LightRig {
  constructor(world) {
    this.world = world; this.list = []; this.power = 0; this.safe = 0; this.crt = 0; this.lightning = 0; this.dread = 0; this.flashOn = true; this.flashLevel = 1; this.reduceFlash = false; this.rooms = {}; this.glow = 0; this.flashNear = 1;
    const { scene, quality } = world, low = quality === 'low';
    this.hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, 0.2), scene);
    this.hemi.diffuse = new Color3(0.5, 0.62, 0.85); this.hemi.groundColor = new Color3(0.2, 0.18, 0.2); this.hemi.specular = Color3.Black(); this.hemi.intensity = 0.1;

    this.flash = new SpotLight('flash', new Vector3(0, 1.5, 0), new Vector3(0, 0, 1), 1.3, 13, scene); // the cookie shapes only the diffuse light, so the exponent has to fade the highlights at the rim
    this.flash.diffuse = new Color3(1, 0.93, 0.8); this.flash.specular = new Color3(0.055, 0.05, 0.045); this.flash.range = 14; this.flash.shadowMinZ = 0.12; this.flash.shadowMaxZ = 12;
    this.flash.falloffType = SpotLight.FALLOFF_STANDARD; // true inverse square burns out anything at 2 m long before it reaches the end of the hall
    this.flash.projectionTexture = this._cookie(scene); this.flash.projectionTextureLightNear = 0.05; this.flash.projectionTextureLightFar = 16;
    if (!low) {
      const sg = (this.shadow = new ShadowGenerator(quality === 'high' ? 1024 : 512, this.flash));
      sg.usePercentageCloserFiltering = true; sg.filteringQuality = quality === 'high' ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
      sg.bias = 0.0016; sg.normalBias = 0.012; sg.darkness = 0;
      for (const id in world.rooms) for (const m of world.rooms[id]) if (!/glass|bulb|jar|ice|flame/.test(m.material.name)) sg.addShadowCaster(m, false);
    }

    const P = (room, kind, pos, I, col, bulb, opt) => { const l = new PointLight(`${room}-${kind}`, new Vector3(...pos), scene); l.diffuse = col; l.specular = col.scale(0.6); l.range = 9; this._own(l, room, kind, I, bulb, opt); return l; };
    P('hall', 'mains', [2.6, 2.2, 4.95], 6, TUNGSTEN, 'hall', { nervous: 0.4 }); P('hall', 'mains', [9.6, 2.2, 4.95], 6, TUNGSTEN, 'hall');
    P('living', 'mains', [0.42, 1.55, 0.5], 5.5, TUNGSTEN, 'living'); P('living', 'crt', [0.95, 1.02, 1.7], 1.5, CRT);
    if (!low) P('living', 'mains', [0.62, 1.05, 1.18], 1.1, TUNGSTEN);
    P('kitchen', 'mains', [7.8, 2.35, 2.1], 7, COOL, 'kitchen', { tube: true });
    P('utility', 'mains', [10.7, 2.15, 2.1], 5, TUNGSTEN, 'utility', { nervous: 0.8 });
    P('bedroom', 'mains', [0.34, 1.0, 6.94], 3, TUNGSTEN, 'bedroom'); P('bedroom', 'mains', [2.2, 2.35, 7.4], 3.4, TUNGSTEN, 'bedroom2');
    P('bath', 'mains', [6.55, 1.98, 7.3], 4, COOL, 'bath', { tube: true });
    P('darkroom', 'safe', [8.5, 2.1, 8.85], 6.5, RED); P('balcony', 'moon', [3.2, 3.4, -3.4], 16, MOON);

    // Moonlight and street glow through the windows, shaped by a painted window gobo
    const S = (room, pos, to, ang, I, w, h) => { const p = new Vector3(...pos), l = new SpotLight(`${room}-moon`, p, new Vector3(...to).subtract(p).normalize(), ang, 1, scene); l.diffuse = MOON; l.specular = MOON.scale(0.4); l.range = 18; l.projectionTexture = this._gobo(scene, w, h); l.projectionTextureLightNear = 0.5; l.projectionTextureLightFar = 20; this._own(l, room, 'moon', I); };
    S('hall', [-3.1, 3.15, 5.1], [2.2, 0.1, 4.9], 0.36, 46, 2, 0.62);
    if (!low) { S('living', [4.9, 3.6, -3.6], [3.7, 0, 2.6], 0.42, 60, 3, 0.62); S('kitchen', [7.4, 3.2, -3.2], [7.9, 0.4, 2.4], 0.34, 34, 3, 0.62); }
    S('bedroom', [2.7, 3.7, 12.9], [2.1, 0.2, 7.4], 0.4, 62, 3, 0.62);
    this._assign();
  }

  _own(light, room, kind, base, bulb, opt = {}) { this.list.push({ light, room, kind, base, bulb: bulb && this.world.mats.get('bulb_' + bulb), seed: this.list.length * 7.3, ...opt }); light.intensity = 0; }

  _assign() { for (const e of this.list) e.light.includedOnlyMeshes = [...this.world.rooms[e.room], ...(this.world.sharedMeshes[e.room] || [])]; }

  _cookie(scene) {
    const t = new DynamicTexture('cookie', 256, scene, true), g = t.getContext();
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 126);
    r.addColorStop(0, '#d9d6cf'); r.addColorStop(0.24, '#d2cfc8'); r.addColorStop(0.44, '#cbc7bf'); r.addColorStop(0.62, '#b0aba3'); r.addColorStop(0.78, '#686560'); r.addColorStop(0.9, '#242322'); r.addColorStop(0.97, '#080808'); r.addColorStop(1, '#000');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256); t.update(true); t.wrapU = t.wrapV = 0;
    return t;
  }

  _gobo(scene, cols, split) {
    const t = new DynamicTexture('gobo', 256, scene, true), g = t.getContext();
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.filter = 'blur(5px)';
    const m = 52, w = 256 - m * 2, gap = 9;
    for (let c = 0; c < cols; c++) for (const [y0, y1] of [[0, 1 - split], [1 - split, 1]]) { g.fillStyle = '#e8eefc'; g.fillRect(m + (w * c) / cols + gap / 2, m + w * y0 + gap / 2, w / cols - gap, w * (y1 - y0) - gap); }
    g.filter = 'none'; t.update(true); t.wrapU = t.wrapV = 0;
    return t;
  }

  update(dt, time) {
    const L = this.lightning = Math.max(0, this.lightning - dt * 2.6);
    const lk = this.reduceFlash ? L * 0.25 : L;
    this.hemi.intensity = 0.1 + this.power * 0.26 + lk * 0.5 + this.glow * 0.34 + (this.flashOn ? this.flashLevel * 0.15 : 0); // the last term is torch light bouncing around the room
    for (const e of this.list) {
      let k = 0;
      if (e.kind === 'mains') {
        k = this.rooms[e.room] === false ? 0 : this.power;
        const n = Math.sin(time * 13 + e.seed) * Math.sin(time * 5.7 + e.seed * 2);
        if (e.tube) k *= Math.sin(time * 2.1 + e.seed) + Math.sin(time * 7.7 + e.seed) > 1.72 && !this.reduceFlash ? 0.45 : 1;
        else k *= 1 - (e.nervous || 0.12) * 0.16 * (n + 1);
        if (this.dread > 0 && !this.reduceFlash) k *= 1 - this.dread * (0.45 + 0.55 * Math.sign(Math.sin(time * 23 + e.seed) + Math.sin(time * 9.1)));
        else if (this.dread > 0) k *= 1 - this.dread * 0.6;
      } else if (e.kind === 'moon') k = 1 + lk * 9;
      else if (e.kind === 'crt') k = this.crt * (0.94 + 0.06 * Math.sin(time * 31));
      else if (e.kind === 'safe') k = this.safe;
      e.light.intensity = e.base * Math.max(0, k);
      if (e.bulb) { const b = 0.03 + Math.max(0, k) * 1.25; e.bulb.emissiveColor.set(b, b * (e.tube ? 1 : 0.78), b * (e.tube ? 0.9 : 0.46)); }
    }
    const f = (this.flashOn ? this.flashLevel : 0) * this.flashNear;
    this.flash.intensity = 25 * f;
    this.world.sky.emissiveTexture.level = 0.95 + lk * 3;
  }
}
