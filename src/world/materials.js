import { PBRMetallicRoughnessMaterial } from '@babylonjs/core/Materials/PBR/pbrMetallicRoughnessMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const col = (h) => Color3.FromHexString(h).toLinearSpace();

// tex: scanned surface, scale: metres per repeat
const DEFS = {
  wallpaper: { tex: 'wallpaper', scale: 1.15, tint: '#b9b9ae' },
  rose: { tex: 'wallpaper_rose', nr: 'wallpaper', scale: 1.15, tint: '#b8aca8' },
  parquet: { tex: 'parquet', scale: 1.5, tint: '#ffffff', bump: 0.9 },
  tile: { tex: 'tile', scale: 0.96, tint: '#c4cbc6', bump: 0.7 },
  tilefloor: { tex: 'tile', scale: 1.9, tint: '#777f7b', bump: 0.7 },
  plaster: { tex: 'plaster', scale: 2.1, tint: '#d2cdc2' },
  ceiling: { tex: 'plaster', scale: 2.6, tint: '#a5a29a' },
  teal: { tex: 'plaster', scale: 2.1, tint: '#8a9c92' },
  black: { tex: 'plaster', scale: 2.1, tint: '#3b3335' },
  concrete: { tex: 'plaster', scale: 1.7, tint: '#8a8680' },
  wood: { tex: 'wood', scale: 0.85, tint: '#d9ecf2', gain: 1.9 },
  woodlight: { tex: 'wood', scale: 0.85, tint: '#b9dadd', gain: 3 },
  fabric: { tex: 'fabric', scale: 0.4, tint: '#ffffff' },
  quilt: { tex: 'quilt', scale: 1.05, tint: '#c9c0b6' },
  rug: { tex: 'rug', nr: 'fabric', scale: 1, tint: '#b8aaa2', rough: 0.98, clamp: true },
  paint: { rough: 0.6 },
  satin: { rough: 0.32 },
  plastic: { rough: 0.42 },
  metal: { rough: 0.34, metal: 0.65 },
  paper: { rough: 0.92 },
  ceramic: { rough: 0.12 },
  leaf: { rough: 0.5, two: true },
  petal: { rough: 0.7, two: true },
};

export class Materials {
  constructor(scene, quality) {
    this.scene = scene; this.quality = quality; this.map = new Map(); this.textures = new Map();
    this.lights = quality === 'low' ? 4 : 6;
    for (const k in DEFS) this.map.set(k, this._make(k, DEFS[k]));
  }

  tex(name, { linear = false, scale = 1, clamp = false } = {}) {
    const key = `${name}|${linear}|${clamp}`;
    if (!this.textures.has(key)) {
      const t = new Texture(`./tex/${name}.webp`, this.scene, false, true);
      t.gammaSpace = !linear;
      t.anisotropicFilteringLevel = this.quality === 'low' ? 2 : 8;
      if (clamp) t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
      this.textures.set(key, t);
    }
    return this.textures.get(key);
  }

  _make(name, d) {
    const m = new PBRMetallicRoughnessMaterial(name, this.scene);
    m.baseColor = col(d.tint || '#ffffff').scale(d.gain || 1);
    m.metallic = d.metal ?? 0; m.roughness = d.rough ?? 1;
    m.maxSimultaneousLights = this.lights;
    m.metadata = { scale: d.scale || 1, def: d };
    if (d.two) { m.backFaceCulling = false; m.doubleSided = true; }
    if (d.tex) {
      m.baseTexture = this.tex(d.tex, { clamp: d.clamp });
      const nr = d.nr || d.tex;
      if (this.quality !== 'low') { m.normalTexture = this.tex(nr + '_n', { linear: true }); m.normalTexture.level = d.bump ?? 0.8; }
      if (d.rough == null) { m.metallicRoughnessTexture = this.tex(nr + '_r', { linear: true }); m.metallic = 1; }
    }
    return m;
  }

  /** Per-room copy so each room can carry its own baked shading map. */
  shell(base, room, lightmap) {
    const key = `${base}@${room}`;
    if (!this.map.has(key)) {
      const m = this._make(key, DEFS[base]);
      if (lightmap) { m.lightmapTexture = lightmap; m.useLightmapAsShadowmap = true; }
      this.map.set(key, m);
    }
    return key;
  }

  get(n) {
    const m = this.map.get(n);
    if (!m) throw new Error('unknown material ' + n);
    return m;
  }

  add(name, m, scale = 1) { m.metadata = { ...(m.metadata || {}), scale }; this.map.set(name, m); return name; }

  /** Unlit glowing surface (bulbs, screens, indicator lights). */
  glow(name, hex, k = 1) {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex).scale(k);
    m.fogEnabled = false;
    return this.add(name, m);
  }

  glass(name, hex, alpha) {
    const m = new PBRMetallicRoughnessMaterial(name, this.scene);
    m.baseColor = col(hex); m.metallic = 0; m.roughness = 0.06; m.alpha = alpha; m.maxSimultaneousLights = this.lights;
    m.backFaceCulling = false;
    return this.add(name, m);
  }

  /** Lit surface with a drawn texture: posters, labels, clock faces, calendars. */
  canvas(name, w, h, draw, { rough = 0.85, emissive = 0, alpha = false } = {}) {
    const t = new DynamicTexture(name, { width: w, height: h }, this.scene, true);
    const g = t.getContext();
    const redraw = (fn = draw) => { g.save(); fn(g, w, h); g.restore(); t.update(true); };
    redraw();
    let m;
    if (emissive) {
      m = new StandardMaterial(name, this.scene);
      m.disableLighting = true; m.emissiveTexture = t; t.level = emissive;
    } else {
      m = new PBRMetallicRoughnessMaterial(name, this.scene);
      m.baseTexture = t; m.metallic = 0; m.roughness = rough; m.maxSimultaneousLights = this.lights;
    }
    if (alpha) { t.hasAlpha = true; if (m.baseTexture) { m.transparencyMode = 1; m.alphaCutOff = 0.4; } }
    m.metadata = { redraw, texture: t };
    return this.add(name, m);
  }

  image(name, url, { rough = 0.5, emissive = 0 } = {}) {
    const t = new Texture(url, this.scene, false, true);
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    if (emissive) {
      const s = new StandardMaterial(name, this.scene);
      s.disableLighting = true; s.emissiveTexture = t; t.level = emissive;
      return this.add(name, s);
    }
    const m = new PBRMetallicRoughnessMaterial(name, this.scene);
    m.baseTexture = t; m.metallic = 0; m.roughness = rough; m.maxSimultaneousLights = this.lights;
    return this.add(name, m);
  }
}
