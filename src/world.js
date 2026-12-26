// ASHFALL ISLE — world building: terrain, sky, shipwreck, cursed village,
// resource nodes and placeable structures. Pure Babylon scene construction;
// all gameplay state lives in game.js.
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Scene } from "@babylonjs/core/scene";
import { Engine } from "@babylonjs/core/Engines/engine";
import "@babylonjs/core/Meshes/instancedMesh"; // side-effect: enables mesh.createInstance (grass, stars)
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import "@babylonjs/core/Particles/particleHelper";

// ---------------- deterministic rng + math helpers ----------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function mixColor(a, b, t) {
  return new Color3(lerp(a.r, b.r, t), lerp(a.g, b.g, t), lerp(a.b, b.b, t));
}
const C = (hex) => Color3.FromHexString(hex);

// ---------------- island shape ----------------
export const VILLAGE = { x: -22, z: -14 };
export const WRECK = { x: 18, z: 58 };
export const SPAWN = { x: 13, z: 50 };
export const NAILA_SPOT = { x: 38, z: -28 };
export const SHRINE = { x: VILLAGE.x, z: VILLAGE.z - 13 };

function gauss(x, z, cx, cz, amp, r) {
  const dx = x - cx, dz = z - cz;
  return amp * Math.exp(-(dx * dx + dz * dz) / (r * r));
}
export function rawHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = -4.5 + 15 * Math.pow(Math.max(0, 1 - d / 98), 1.35);
  h += 1.6 * Math.sin(x * 0.055 + 1.7) * Math.cos(z * 0.06 - 0.6);
  h += 0.9 * Math.sin(x * 0.16) * Math.sin(z * 0.14 + 2.0);
  h += 0.45 * Math.sin(x * 0.45 + z * 0.3);
  h += gauss(x, z, -45, -52, 7, 22);
  h += gauss(x, z, 30, -58, 5, 18);
  h += gauss(x, z, -58, 18, 4, 16);
  return h;
}
const NAILA_H = rawHeight(NAILA_SPOT.x, NAILA_SPOT.z);
export function heightAt(x, z) {
  let h = rawHeight(x, z);
  // village plateau
  const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
  h = lerp(3.1, h, smoothstep(16, 30, dv));
  // wreck beach
  const dw = Math.hypot(x - WRECK.x, z - WRECK.z);
  h = lerp(0.9, h, smoothstep(8, 19, dw));
  // naila's clearing
  const dn = Math.hypot(x - NAILA_SPOT.x, z - NAILA_SPOT.z);
  h = lerp(NAILA_H, h, smoothstep(4, 11, dn));
  return Math.max(h, -5);
}
function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1e-6;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}


// ---------------- procedural surface textures (pattern-01) ----------------
// Tileable value-noise heightfield -> normal map; voronoi-crack -> normal map;
// radial glow/blob sprites; rain streak; sky-gradient reflection environment.
const procCache = new WeakMap();
function procTex(scene) {
  if (procCache.has(scene)) return procCache.get(scene);
  const rng = mulberry32(7717);
  const dyn = (name, w, h, draw) => {
    const t = new DynamicTexture(name, { width: w, height: h }, scene, true);
    const ctx = t.getContext();
    draw(ctx, w, h);
    t.update();
    return t;
  };
  const S = 256;
  function octave(cells) {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    const h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const gx = (x / S) * cells, gy = (y / S) * cells;
        const ix = Math.floor(gx), iy = Math.floor(gy);
        let fx = gx - ix, fy = gy - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const x0 = ((ix % cells) + cells) % cells, x1 = (x0 + 1) % cells;
        const y0 = ((iy % cells) + cells) % cells, y1 = (y0 + 1) % cells;
        const v00 = g[y0 * cells + x0], v10 = g[y0 * cells + x1], v01 = g[y1 * cells + x0], v11 = g[y1 * cells + x1];
        h[y * S + x] = v00 + (v10 - v00) * fx + (v01 - v00) * fy + (v00 - v10 - v01 + v11) * fx * fy;
      }
    }
    return h;
  }
  const hNoise = new Float32Array(S * S);
  { const a = octave(4), b = octave(8), c = octave(16), d = octave(32);
    for (let i = 0; i < hNoise.length; i++) hNoise[i] = a[i] * 0.5 + b[i] * 0.28 + c[i] * 0.14 + d[i] * 0.08; }
  const hCrack = new Float32Array(S * S);
  { const pts = []; for (let i = 0; i < 44; i++) pts.push([rng() * S, rng() * S]);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let f1 = 1e9, f2 = 1e9;
        for (const [px, py] of pts) {
          let dx = Math.abs(x - px); dx = Math.min(dx, S - dx);
          let dy = Math.abs(y - py); dy = Math.min(dy, S - dy);
          const dd = dx * dx + dy * dy;
          if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
        }
        hCrack[y * S + x] = clamp((Math.sqrt(f2) - Math.sqrt(f1)) / 7, 0, 1) * 0.85 + hNoise[y * S + x] * 0.15;
      }
    } }
  function normalImageData(heights, strength) {
    const cv = document.createElement("canvas");
    const cctx = cv.getContext("2d");
    const img = cctx.createImageData(S, S);
    const at = (x, y) => heights[((y + S) % S) * S + ((x + S) % S)];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const i = (y * S + x) * 4;
        img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
        img.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
        img.data[i + 2] = inv * 255;
        img.data[i + 3] = 255;
      }
    }
    return img;
  }
  const noiseImg = normalImageData(hNoise, 2.0);
  const crackImg = normalImageData(hCrack, 2.2);
  const fromImage = (name, img) => dyn(name, S, S, (ctx) => ctx.putImageData(img, 0, 0));
  const radial = (name, stops) => dyn(name, 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });
  const streak = dyn("rainStreak", 64, 64, (ctx) => {
    const img = ctx.createImageData(64, 64);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const cx = Math.abs(x - 32) / 32;
        const fall = Math.max(0, 1 - cx * 6);
        const vert = Math.sin((y / 64) * Math.PI);
        const i = (y * 64 + x) * 4;
        img.data[i] = 235; img.data[i + 1] = 245; img.data[i + 2] = 255;
        img.data[i + 3] = Math.pow(fall, 1.6) * vert * 220;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const envGrad = dyn("envGrad", 512, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#5f96c8"); g.addColorStop(0.38, "#9dbfd9"); g.addColorStop(0.5, "#e3edf0");
    g.addColorStop(0.56, "#8b8172"); g.addColorStop(1, "#413b31");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  });
  envGrad.coordinatesMode = Texture.SPHERICAL_MODE;
  const out = {
    noiseNormal: fromImage("noiseNormal", noiseImg),
    crackNormal: fromImage("crackNormal", crackImg),
    noiseNormalTex: (name) => fromImage(name, noiseImg),
    crackNormalTex: (name) => fromImage(name, crackImg),
    glow: radial("glowWarm", [[0, "rgba(255,196,120,0.9)"], [0.35, "rgba(255,150,60,0.42)"], [1, "rgba(255,120,40,0)"]]),
    glowCyan: radial("glowCyan", [[0, "rgba(170,245,230,0.85)"], [0.4, "rgba(90,220,205,0.35)"], [1, "rgba(60,200,190,0)"]]),
    blob: radial("blobShadow", [[0, "rgba(0,0,0,0.55)"], [0.55, "rgba(0,0,0,0.38)"], [0.8, "rgba(0,0,0,0.12)"], [1, "rgba(0,0,0,0)"]]),
    streak, envGrad,
  };
  for (const t of [out.noiseNormal, out.crackNormal]) { t.wrapU = Texture.WRAP_ADDRESS_MODE; t.wrapV = Texture.WRAP_ADDRESS_MODE; }
  procCache.set(scene, out);
  return out;
}

// ---------------- shared palette ----------------
const paletteCache = new WeakMap();
export function palette(scene) {
  if (paletteCache.has(scene)) return paletteCache.get(scene);
  const mk = (name, hex, o = {}) => {
    const m = new StandardMaterial("pal_" + name, scene);
    m.diffuseColor = C(hex);
    if (o.emissive) m.emissiveColor = C(o.emissive);
    const sp = o.specular ?? 0.08;
    m.specularColor = new Color3(sp, sp, sp);
    if (o.alpha !== undefined) m.alpha = o.alpha;
    if (o.disableLighting) m.disableLighting = true;
    if (o.doubleSide) m.backFaceCulling = false;
    return m;
  };
  const p = {
    wood: mk("wood", "#7a5230"), woodDark: mk("woodDark", "#4f3a26"), woodPale: mk("woodPale", "#a07a4a"),
    trunk: mk("trunk", "#6b4a2f"), stone: mk("stone", "#8d8d89"), stoneDark: mk("stoneDark", "#5f625e"),
    rock: mk("rock", "#6e7069"), leaf: mk("leaf", "#4d7038"), leafDark: mk("leafDark", "#37542a"),
    leafLight: mk("leafLight", "#6f9a4a"), plaster: mk("plaster", "#b5a98d"), roof: mk("roof", "#5d4630"),
    char: mk("char", "#2b2320"), cloth: mk("cloth", "#b8a888", { doubleSide: true }), clothRed: mk("clothRed", "#9c4a3a"),
    gold: mk("gold", "#c9a24a", { emissive: "#4a3208", specular: 0.6 }),
    rust: mk("rust", "#8a5a3a", { specular: 0.35 }),
    bone: mk("bone", "#ddd6c0"), berry: mk("berry", "#c23b4e", { emissive: "#30040a" }),
    flower: mk("flower", "#e8c85a", { emissive: "#3a2c05" }), flowerPink: mk("flowerPink", "#d98ab8", { emissive: "#33101f" }),
    windowDark: mk("windowDark", "#10141a", { emissive: "#0e2a33" }),
    flameO: mk("flameO", "#ff7b24", { emissive: "#ff6a00", disableLighting: true, alpha: 0.62 }),
    flameY: mk("flameY", "#ffd23e", { emissive: "#ffbe00", disableLighting: true }),
    ghost: mk("ghost", "#8fd8d8", { emissive: "#14424a", alpha: 0.78 }),
    ghostPale: mk("ghostPale", "#e6f2ec", { emissive: "#2a4a44", alpha: 0.92 }),
    eyeCyan: mk("eyeCyan", "#7fe3d4", { emissive: "#36e0c8", disableLighting: true }),
    eyeRed: mk("eyeRed", "#ff5040", { emissive: "#ff2010", disableLighting: true }),
    water: mk("water", "#175263", { alpha: 0.82, emissive: "#06222b", specular: 0.35 }),
    cloud: mk("cloud", "#e8eef2", { alpha: 0.5, emissive: "#5a6a76" }),
    skin: mk("skin", "#c9976f"), skin2: mk("skin2", "#a87a54"),
    hairBrown: mk("hairBrown", "#3d2817"), hairBlack: mk("hairBlack", "#17130f"),
    clothTeal: mk("clothTeal", "#2e6b66"), clothRust: mk("clothRust", "#9c5a38"),
    dark: mk("dark", "#1c1a17"),
  };

  // ---- pattern-01 surface pass: procedural micro-normals + PBR metals/glass/water ----
  const PT = procTex(scene);
  const bump = (mat, maker, su, sv) => {
    const t = maker(mat.name + "_bump");
    t.uScale = su; t.vScale = sv;
    t.wrapU = Texture.WRAP_ADDRESS_MODE; t.wrapV = Texture.WRAP_ADDRESS_MODE;
    mat.bumpTexture = t;
  };
  bump(p.wood, PT.noiseNormalTex, 2, 2); bump(p.woodDark, PT.noiseNormalTex, 2, 2); bump(p.woodPale, PT.noiseNormalTex, 2, 2);
  bump(p.trunk, PT.noiseNormalTex, 3, 1);
  bump(p.stone, PT.crackNormalTex, 1.5, 1.5); bump(p.stoneDark, PT.crackNormalTex, 1.5, 1.5); bump(p.rock, PT.crackNormalTex, 2, 2);
  bump(p.plaster, PT.noiseNormalTex, 2, 2); bump(p.roof, PT.noiseNormalTex, 4, 4); bump(p.char, PT.crackNormalTex, 2, 2);
  bump(p.leaf, PT.noiseNormalTex, 3, 3); bump(p.leafDark, PT.noiseNormalTex, 3, 3); bump(p.leafLight, PT.noiseNormalTex, 3, 3);
  const pbr = (name, hex, o = {}) => {
    const m = new PBRMaterial("pbr_" + name, scene);
    m.albedoColor = C(hex);
    m.metallic = o.metallic ?? 0;
    m.roughness = o.roughness ?? 0.6;
    if (o.emissive) m.emissiveColor = C(o.emissive);
    if (o.alpha !== undefined) m.alpha = o.alpha;
    if (o.clearcoat) { m.clearCoat.isEnabled = true; m.clearCoat.intensity = o.clearcoat; m.clearCoat.roughness = o.clearcoatRoughness ?? 0.25; }
    m.reflectionTexture = PT.envGrad;
    return m;
  };
  p.gold = pbr("gold", "#c9a24a", { metallic: 0.92, roughness: 0.32, emissive: "#4a3208", clearcoat: 0.5, clearcoatRoughness: 0.18 });
  p.rust = pbr("rust", "#8a5a3a", { metallic: 0.65, roughness: 0.52 });
  // weathered painted hull metal: mirror-sharp clearcoat + beaded rain micro-normals (build-car paint values on build-ship hull)
  p.hullPaint = pbr("hullPaint", "#3d5a60", { metallic: 0.08, roughness: 0.5, clearcoat: 0.95, clearcoatRoughness: 0.07 });
  { const t = PT.noiseNormalTex("hullBeads"); t.uScale = 9; t.vScale = 9; t.wrapU = Texture.WRAP_ADDRESS_MODE; t.wrapV = Texture.WRAP_ADDRESS_MODE; p.hullPaint.normalTexture = t; }
  p.windowDark = pbr("glass", "#10141a", { metallic: 0.05, roughness: 0.05, emissive: "#0e2a33" });
  p.water = pbr("water", "#175263", { metallic: 0.0, roughness: 0.16, alpha: 0.9, emissive: "#06222b" });
  { const t = PT.noiseNormalTex("waterNormal"); t.uScale = 26; t.vScale = 26; t.wrapU = Texture.WRAP_ADDRESS_MODE; t.wrapV = Texture.WRAP_ADDRESS_MODE; p.water.normalTexture = t; }
  // soft contact-shadow blob + additive glow materials
  p.blobShadow = new StandardMaterial("blobShadowMat", scene);
  p.blobShadow.diffuseTexture = PT.blob; p.blobShadow.diffuseColor = C("#ffffff");
  p.blobShadow.disableLighting = true; p.blobShadow.specularColor = new Color3(0, 0, 0);
  p.blobShadow.alpha = 0.92; p.blobShadow.useAlphaFromDiffuseTexture = true;
  try { p.blobShadow.disableDepthWrite = true; } catch (e) { /* older builds */ }
  const glowMk = (name, tex) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseTexture = tex; m.diffuseColor = C("#ffffff"); m.specularColor = new Color3(0, 0, 0);
    m.disableLighting = true; m.alphaMode = Engine.ALPHA_ADD; m.alpha = 0.8;
    try { m.disableDepthWrite = true; } catch (e) { /* older builds */ }
    return m;
  };
  p.glowMat = glowMk("glowWarmMat", PT.glow);
  p.glowCyanMat = glowMk("glowCyanMat", PT.glowCyan);
  paletteCache.set(scene, p);
  return p;
}
export function shadowify(mesh, receive = false) {
  mesh.castShadow = true;
  if (receive) mesh.receiveShadows = true;
  mesh.isPickable = false;
  return mesh;
}
function box(parent, name, w, h, d, mat, x, y, z, ry = 0, shadow = true) {
  const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, parent.getScene());
  m.parent = parent; m.position.set(x, y, z); m.rotation.y = ry; m.material = mat;
  if (shadow) shadowify(m);
  return m;
}
function cyl(parent, name, rTop, rBot, h, mat, x, y, z, seg = 10) {
  const m = MeshBuilder.CreateCylinder(name, { diameterTop: rTop * 2, diameterBottom: rBot * 2, height: h, tessellation: seg }, parent.getScene());
  m.parent = parent; m.position.set(x, y, z); m.material = mat;
  shadowify(m);
  return m;
}
function sph(parent, name, dia, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = MeshBuilder.CreateSphere(name, { diameter: dia, segments: 12 }, parent.getScene());
  m.parent = parent; m.position.set(x, y, z); m.scaling.set(sx, sy, sz); m.material = mat;
  shadowify(m);
  return m;
}

// ---------------- world construction ----------------
export function buildWorld(scene, opts = {}) {
  const isMobile = !!opts.isMobile;
  const P = palette(scene);
  const rng = mulberry32(1337);
  const colliders = [];
  const nodes = [];
  const torchFlames = [];
  const state = { haunted: 0, rain: 0 }; // haunted + rain driven by game.js (0..1)
  const sailCloth = { mesh: null, base: null, idx: null };

  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.006;

  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.85;
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, -0.3), scene);
  sun.intensity = 1.1;
  sun.position.set(-40, 60, -30);
  sun.autoCalcShadowZBounds = true;
  sun.shadowEnabled = true;
  sun.shadowMaxZ = 260;
  const shadowGen = new ShadowGenerator(isMobile ? 1024 : 2048, sun);
  shadowGen.useBlurExponentialShadowMap = true;
  shadowGen.blurKernel = 32;
  shadowGen.setTransparencyShadow = true;
  scene.shadowsEnabled = true;

  // ----- terrain with vertex colors -----
  {
    const N = 110, SIZE = 240;
    const verts = (N + 1) * (N + 1);
    const positions = new Float32Array(verts * 3);
    const normals = new Float32Array(verts * 3);
    const colors = new Float32Array(verts * 4);
    const uvs = new Float32Array(verts * 2);
    const indices = [];
    const sandWet = C("#8a7a54"), sand = C("#c2a878"), grassA = C("#56713c"), grassB = C("#6f8f4a"),
      grassDark = C("#3f5c2e"), rockC = C("#7a7568"), dirt = C("#8b7355");
    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const x = -SIZE / 2 + (ix / N) * SIZE;
        const z = -SIZE / 2 + (iz / N) * SIZE;
        const h = heightAt(x, z);
        const i = iz * (N + 1) + ix;
        positions[i * 3] = x; positions[i * 3 + 1] = h; positions[i * 3 + 2] = z;
        uvs[i * 2] = ix / N; uvs[i * 2 + 1] = iz / N;
        let col;
        const patch = 0.5 + 0.5 * Math.sin(x * 0.14 + Math.sin(z * 0.11) * 2) * Math.cos(z * 0.13 + 1);
        col = mixColor(grassA, grassB, patch);
        if (patch > 0.72) col = mixColor(col, grassDark, 0.6);
        if (h < 1.3) col = mixColor(col, sand, smoothstep(1.3, 0.4, h));
        if (h < -0.4) col = mixColor(col, sandWet, smoothstep(-0.4, -2.5, h));
        if (h > 7.5) col = mixColor(col, rockC, smoothstep(7.5, 11, h));
        const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
        if (dv < 24) col = mixColor(col, dirt, 0.55 * smoothstep(24, 12, dv));
        const dp = Math.min(
          distToSegment(x, z, SPAWN.x, SPAWN.z, -4, 28),
          distToSegment(x, z, -4, 28, -15, 4),
          distToSegment(x, z, -15, 4, VILLAGE.x, VILLAGE.z),
          distToSegment(x, z, VILLAGE.x, VILLAGE.z, 10, -16),
          distToSegment(x, z, 10, -16, NAILA_SPOT.x, NAILA_SPOT.z)
        );
        if (dp < 3.2 && h > 0.2) col = mixColor(col, dirt, 0.65 * smoothstep(3.2, 1.2, dp));
        colors[i * 4] = col.r; colors[i * 4 + 1] = col.g; colors[i * 4 + 2] = col.b; colors[i * 4 + 3] = 1;
      }
    }
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const a = iz * (N + 1) + ix, b = a + 1, c = a + N + 1, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    VertexData.ComputeNormals(positions, indices, normals);
    for (let i = 0; i < normals.length; i++) normals[i] = -normals[i]; // Babylon clockwise front faces -> flip to point skyward
    const vd = new VertexData();
    vd.positions = positions; vd.normals = normals; vd.indices = indices; vd.colors = colors; vd.uvs = uvs;
    const terrain = MeshBuilder.CreateGround("terrain", { width: SIZE, height: SIZE, subdivisions: 1 }, scene);
    vd.applyToMesh(terrain);
    terrain.useVertexColors = true;
    const tm = new StandardMaterial("terrainMat", scene);
    tm.diffuseColor = C("#ffffff");
    tm.specularColor = new Color3(0.03, 0.03, 0.03);
    tm.backFaceCulling = false;
    terrain.material = tm;
    { const bt = procTex(scene).noiseNormalTex("terrainBump"); bt.uScale = 54; bt.vScale = 54; bt.wrapU = Texture.WRAP_ADDRESS_MODE; bt.wrapV = Texture.WRAP_ADDRESS_MODE; tm.bumpTexture = bt; }
    terrain.receiveShadows = true;
    terrain.isPickable = false;
  }

  // ----- water, sky bodies, stars, clouds -----
  const water = MeshBuilder.CreateGround("water", { width: 540, height: 540, subdivisions: 1 }, scene);
  water.position.y = 0.05;
  water.material = P.water;
  water.isPickable = false;

  const sunMesh = MeshBuilder.CreateSphere("sunMesh", { diameter: 8, segments: 12 }, scene);
  sunMesh.material = new StandardMaterial("sunMat", scene);
  sunMesh.material.diffuseColor = C("#ffd98a"); sunMesh.material.emissiveColor = C("#ffcf6e");
  sunMesh.material.disableLighting = true; sunMesh.isPickable = false;
  const moonMesh = MeshBuilder.CreateSphere("moonMesh", { diameter: 5, segments: 12 }, scene);
  moonMesh.material = new StandardMaterial("moonMat", scene);
  moonMesh.material.diffuseColor = C("#dfe8f2"); moonMesh.material.emissiveColor = C("#aebfd2");
  moonMesh.material.disableLighting = true; moonMesh.isPickable = false;

  const starBase = MeshBuilder.CreateSphere("starSrc", { diameter: 0.9, segments: 4 }, scene);
  const starMat = new StandardMaterial("starMat", scene);
  starMat.disableLighting = true; starMat.emissiveColor = C("#ffffff"); starMat.diffuseColor = C("#ffffff");
  starMat.alpha = 0;
  starBase.material = starMat;
  starBase.position.set(0, -60, 0);
  starBase.isPickable = false;
  for (let i = 0; i < 260; i++) {
    const th = rng() * Math.PI * 2, ph = Math.acos(rng() * 0.85);
    const r = 235;
    const inst = starBase.createInstance("star" + i);
    inst.position.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) + 8, r * Math.sin(ph) * Math.sin(th));
    const s = 0.5 + rng() * 1.3;
    inst.scaling.set(s, s, s);
    inst.isPickable = false;
  }

  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const root = new TransformNode("cloud" + i, scene);
    root.position.set(-160 + rng() * 320, 38 + rng() * 20, -160 + rng() * 320);
    for (let j = 0; j < 3; j++) {
      const s = sph(root, "puff", 12 + rng() * 10, P.cloud, (j - 1) * 9, rng() * 2, rng() * 4, 1, 0.32, 1);
      s.castShadow = false;
    }
    clouds.push({ root, speed: 0.8 + rng() * 0.9 });
  }

  // ----- shared little props -----
  function makeCrate(parent, x, y, z, size, ry) {
    const g = new TransformNode("crate", scene);
    g.parent = parent; g.position.set(x, y, z); g.rotation.y = ry;
    box(g, "crateBody", size, size, size, P.wood, 0, 0, 0);
    box(g, "crateBand", size * 1.02, size * 0.16, size * 1.02, P.woodDark, 0, size * 0.22, 0);
    box(g, "crateDiag", size * 1.03, size * 0.14, size * 0.2, P.woodDark, 0, -size * 0.1, size * 0.51).rotation.z = 0.7;
    return g;
  }
  function makeBarrel(parent, x, y, z) {
    const g = new TransformNode("barrel", scene);
    g.parent = parent; g.position.set(x, y, z);
    cyl(g, "barrelBody", 0.42, 0.42, 1.0, P.woodDark, 0, 0, 0, 12);
    for (const dy of [-0.3, 0.3]) {
      const ring = MeshBuilder.CreateTorus("ring", { diameter: 0.9, thickness: 0.05, tessellation: 14 }, scene);
      ring.parent = g; ring.position.y = dy; ring.rotation.x = Math.PI / 2; ring.material = P.rust;
      shadowify(ring);
    }
    return g;
  }


  // ----- pattern-01 helpers: soft contact shadows + billboard glows -----
  function contactShadow(parent, w, d, x = 0, y = 0.04, z = 0) {
    const m = MeshBuilder.CreatePlane("blobShadow", { width: w, height: d }, scene);
    m.parent = parent; m.position.set(x, y, z); m.rotation.x = -Math.PI / 2;
    m.material = P.blobShadow; m.isPickable = false; m.renderingGroupId = 1;
    return m;
  }
  function makeGlow(parent, x, y, z, size, mat = null) {
    const m = MeshBuilder.CreatePlane("glow", { width: size, height: size }, scene);
    m.parent = parent; m.position.set(x, y, z);
    m.billboardMode = Mesh.BILLBOARDMODE_ALL;
    m.material = mat || P.glowMat; m.isPickable = false; m.renderingGroupId = 3;
    return m;
  }
  // ----- shipwreck -----
  {
    const g = new TransformNode("shipwreck", scene);
    g.position.set(WRECK.x, heightAt(WRECK.x, WRECK.z), WRECK.z);
    g.rotation.y = 0.55;
    box(g, "hullBase", 10, 1.1, 3.2, P.woodDark, 0, 0.8, 0);
    const sideL = box(g, "hullL", 10, 2.2, 0.3, P.hullPaint, 0, 1.9, 1.7); sideL.rotation.x = 0.38;
    const sideR = box(g, "hullR", 10, 1.6, 0.3, P.hullPaint, 0, 1.6, -1.7); sideR.rotation.x = -0.5;
    box(g, "bow", 3.4, 1.8, 2.6, P.woodDark, 5.6, 1.7, 0).rotation.z = -0.35;
    for (let i = 0; i < 7; i++) {
      const p = box(g, "plank", 0.5, 2.6 + rng() * 1.4, 0.14, i % 2 ? P.woodPale : P.wood, -4 + i * 1.3, 2.4, 1.95 + rng() * 0.3);
      p.rotation.x = 0.25 + rng() * 0.5; p.rotation.z = (rng() - 0.5) * 0.4;
    }
    const mast = cyl(g, "mast", 0.14, 0.22, 8, P.trunk, 0.6, 5.2, 0, 8);
    mast.rotation.z = 0.24;
    const yard = cyl(g, "yard", 0.09, 0.09, 4.6, P.trunk, 0.1, 7.6, 0, 8);
    yard.rotation.z = Math.PI / 2 + 0.24; yard.rotation.y = 0.3;
    const sail = MeshBuilder.CreateGround("tornSail", { width: 3.6, height: 4.2, subdivisionsX: 10, subdivisionsY: 10 }, scene);
    sail.parent = g; sail.position.set(0.75, 6.2, 0.35); sail.rotation.set(-Math.PI / 2 + 0.18, 0.45, 0.1); sail.material = P.cloth;
    shadowify(sail);
    sailCloth.mesh = sail;
    sailCloth.base = sail.getVerticesData("position").slice();
    sailCloth.idx = sail.getIndices();
    colliders.push({ x: WRECK.x, z: WRECK.z, r: 3.4 }, { x: WRECK.x + 4.5, z: WRECK.z - 3, r: 2.2 });
  }

  // ----- cursed village -----
  const bellPivotHolder = { bellPivot: null };
  function ruinHouse(x, z, ry, opt = {}) {
    const g = new TransformNode("house", scene);
    const gy = heightAt(x, z);
    g.position.set(x, gy, z); g.rotation.y = ry;
    const wallMat = opt.charred ? P.char : (rng() > 0.45 ? P.plaster : P.wood);
    const W = 6, D = 5, wallH = opt.wallH || 2.7;
    box(g, "floor", W + 0.6, 0.35, D + 0.6, P.stoneDark, 0, 0.18, 0, 0, true).receiveShadows = true;
    contactShadow(g, W + 3.4, D + 3.0, 0, 0.05, 0);
    box(g, "backWall", W, wallH, 0.3, wallMat, 0, wallH / 2 + 0.35, -D / 2);
    box(g, "sideL", 0.3, wallH * 0.92, D, wallMat, -W / 2, wallH * 0.46 + 0.35, 0);
    const sideR = box(g, "sideR", 0.3, wallH * (opt.broken ? 0.55 : 0.92), D, wallMat, W / 2, wallH * (opt.broken ? 0.28 : 0.46) + 0.35, 0);
    sideR.rotation.z = opt.broken ? 0.12 : 0;
    // front wall with door gap
    box(g, "frontL", 2.2, wallH, 0.3, wallMat, -1.9, wallH / 2 + 0.35, D / 2);
    box(g, "frontR", 2.2, wallH * 0.8, 0.3, wallMat, 1.9, wallH * 0.4 + 0.35, D / 2, opt.broken ? 0.2 : 0);
    box(g, "lintel", 1.8, 0.5, 0.3, P.woodDark, 0, wallH + 0.5, D / 2);
    // windows (dark planes that faintly glow at night when haunted)
    for (const wx of [-W / 2 - 0.17, W / 2 + 0.17]) {
      const win = MeshBuilder.CreatePlane("win", { width: 0.9, height: 1.1 }, scene);
      win.parent = g; win.position.set(wx, 1.8, 0.4); win.rotation.y = wx < 0 ? -Math.PI / 2 : Math.PI / 2;
      win.material = P.windowDark; win.isPickable = false;
    }
    if (!opt.roofless) {
      const roofH = 1.9, slopeLen = Math.hypot(D / 2 + 0.7, roofH), ang = Math.atan2(roofH, D / 2 + 0.7);
      const rf = box(g, "roofF", W + 1.1, 0.18, slopeLen, P.roof, 0, wallH + 0.35 + roofH / 2, D / 4 + 0.15);
      rf.rotation.x = ang;
      if (!opt.collapsed) {
        const rb = box(g, "roofB", W + 1.1, 0.18, slopeLen, P.roof, 0, wallH + 0.35 + roofH / 2, -D / 4 - 0.15);
        rb.rotation.x = -ang;
      } else {
        const fallen = box(g, "roofFallen", W * 0.8, 0.16, slopeLen * 0.8, P.roof, 1.4, 0.7, 0.4);
        fallen.rotation.set(0.5, 0.4, 0.25);
      }
    }
    // debris
    for (let i = 0; i < 3; i++) {
      const d = box(g, "debris", 1.6 + rng() * 1.4, 0.14, 0.4, P.woodDark, (rng() - 0.5) * 5, 0.45, (rng() - 0.5) * 4, rng() * 3);
      d.rotation.z = (rng() - 0.5) * 0.5;
    }
    if (opt.barrel) makeBarrel(g, 2.2, 0.85, 1.6);
    if (opt.crate) makeCrate(g, -2.4, 0.8, 1.4, 0.9, rng());
    colliders.push({ x, z, r: 3.4 });
    return g;
  }
  {
    const spots = [
      { a: 0.5, r: 13 }, { a: 1.25, r: 15, broken: true }, { a: 2.0, r: 13.5, collapsed: true },
      { a: 2.8, r: 16 }, { a: 3.6, r: 13, charred: true, roofless: true }, { a: 4.4, r: 15.5, broken: true, barrel: true },
      { a: 5.0, r: 13, collapsed: true, crate: true }, { a: 5.7, r: 17 },
    ];
    for (const s of spots) {
      const x = VILLAGE.x + Math.cos(s.a) * s.r;
      const z = VILLAGE.z + Math.sin(s.a) * s.r;
      const ry = Math.atan2(VILLAGE.x - x, VILLAGE.z - z);
      ruinHouse(x, z, ry, s);
    }
    // well at plaza edge
    const well = new TransformNode("well", scene);
    well.position.set(VILLAGE.x + 3.5, heightAt(VILLAGE.x + 3.5, VILLAGE.z + 2.5), VILLAGE.z + 2.5);
    contactShadow(well, 3.4, 3.4, 0, 0.04, 0);
    cyl(well, "wellWall", 1.0, 1.1, 1.0, P.stone, 0, 0.5, 0, 12);
    cyl(well, "wellDark", 0.85, 0.85, 0.1, P.dark, 0, 0.95, 0, 12).castShadow = false;
    box(well, "wellPostL", 0.16, 2.4, 0.16, P.woodDark, -1.0, 1.2, 0);
    box(well, "wellPostR", 0.16, 2.4, 0.16, P.woodDark, 1.0, 1.2, 0);
    const wroof = box(well, "wellRoof", 2.7, 0.14, 1.9, P.roof, 0, 2.55, 0); wroof.rotation.x = 0.22;
    cyl(well, "wellAxle", 0.07, 0.07, 2.1, P.wood, 0, 2.25, 0, 8).rotation.z = Math.PI / 2;
    colliders.push({ x: VILLAGE.x + 3.5, z: VILLAGE.z + 2.5, r: 1.4 });

    // shrine + dawn bell
    const shrine = new TransformNode("shrine", scene);
    shrine.position.set(SHRINE.x, heightAt(SHRINE.x, SHRINE.z), SHRINE.z);
    cyl(shrine, "shrineBase", 3.0, 3.4, 0.5, P.stoneDark, 0, 0.25, 0, 14);
    box(shrine, "pillarL", 0.55, 3.6, 0.55, P.stone, -1.7, 2.3, -0.8);
    box(shrine, "pillarR", 0.55, 3.1, 0.55, P.stoneDark, 1.7, 2.05, -0.8).rotation.z = 0.06;
    box(shrine, "lintel", 4.4, 0.5, 0.8, P.stone, 0, 4.3, -0.8);
    const bellPivot = new TransformNode("bellPivot", scene);
    bellPivot.parent = shrine; bellPivot.position.set(0, 4.05, -0.8);
    const bell = cyl(bellPivot, "bell", 0.32, 0.85, 1.15, P.gold, 0, -0.85, 0, 14);
    bell.material = P.gold;
    sph(bellPivot, "bellKnob", 0.28, P.gold, 0, -0.2, 0);
    bellPivotHolder.bellPivot = bellPivot;
    makeGlow(shrine, 0, 3.1, -0.8, 5.2, P.glowCyanMat);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.5;
      const rs = cyl(shrine, "runeStone", 0.3, 0.45, 1.5, P.stoneDark, Math.cos(ang) * 2.7, 1.0, Math.sin(ang) * 2.7, 6);
      rs.rotation.z = (rng() - 0.5) * 0.25;
      const orb = sph(shrine, "runeOrb", 0.16, P.eyeCyan, Math.cos(ang) * 2.7, 1.85, Math.sin(ang) * 2.7);
      orb.castShadow = false;
      makeGlow(shrine, Math.cos(ang) * 2.7, 1.85, Math.sin(ang) * 2.7, 1.5, P.glowCyanMat);
    }
    colliders.push({ x: SHRINE.x, z: SHRINE.z, r: 2.4 });
    const shrineLight = new PointLight("shrineLight", new Vector3(0, 2.6, 0), scene);
    shrineLight.parent = shrine;
    shrineLight.diffuse = C("#57d8c8"); shrineLight.intensity = 0; shrineLight.range = 22;

    // graves + dead tree
    for (let i = 0; i < 6; i++) {
      const gx = VILLAGE.x + 9 + rng() * 8, gz = VILLAGE.z - 6 + rng() * 10;
      const grave = new TransformNode("grave", scene);
      grave.position.set(gx, heightAt(gx, gz), gz);
      grave.rotation.y = rng() * 0.8 - 0.4; grave.rotation.z = (rng() - 0.5) * 0.22;
      const st = box(grave, "headstone", 0.85, 1.5, 0.18, P.stoneDark, 0, 0.7, 0);
      st.rotation.x = -0.1;
    }
    const dead = new TransformNode("deadTree", scene);
    dead.position.set(VILLAGE.x - 8, heightAt(VILLAGE.x - 8, VILLAGE.z + 7), VILLAGE.z + 7);
    const dt1 = cyl(dead, "deadTrunk", 0.3, 0.5, 4.4, P.char, 0, 2.2, 0, 8); dt1.rotation.z = 0.12;
    for (let i = 0; i < 4; i++) {
      const br = cyl(dead, "deadBranch", 0.05, 0.14, 2.2, P.char, Math.cos(i * 1.7) * 0.9, 4.0 + i * 0.3, Math.sin(i * 1.7) * 0.9, 6);
      br.rotation.set(Math.sin(i * 2.1) * 0.9, 0, Math.cos(i * 1.7) * 0.9);
    }
    colliders.push({ x: VILLAGE.x - 8, z: VILLAGE.z + 7, r: 0.9 });

    // torches round the plaza
    const torchAt = (x, z, withLight) => {
      const g = new TransformNode("torch", scene);
      g.position.set(x, heightAt(x, z), z);
      cyl(g, "torchPole", 0.06, 0.09, 2.2, P.woodDark, 0, 1.1, 0, 7);
      const flame = MeshBuilder.CreateCylinder("torchFlame", { diameterTop: 0.02, diameterBottom: 0.34, height: 0.85, tessellation: 8 }, scene);
      flame.parent = g; flame.position.y = 2.55; flame.material = P.flameO; flame.isPickable = false;
      const core = MeshBuilder.CreateCylinder("torchCore", { diameterTop: 0.02, diameterBottom: 0.17, height: 0.8, tessellation: 8 }, scene);
      core.parent = g; core.position.y = 2.75; core.material = P.flameY; core.isPickable = false;
      torchFlames.push({ mesh: flame, core, base: 1, phase: rng() * 10 });
      makeGlow(g, 0, 2.55, 0, 3.0);
      if (withLight) {
        const li = new PointLight("torchLight", new Vector3(0, 2.7, 0), scene);
        li.parent = g; li.diffuse = C("#ff9a3c"); li.intensity = 0; li.range = 15;
      }
      colliders.push({ x, z, r: 0.35 });
    };
    torchAt(VILLAGE.x - 4, VILLAGE.z + 5, true);
    torchAt(VILLAGE.x + 6, VILLAGE.z - 3, false);
    torchAt(SHRINE.x + 3.4, SHRINE.z + 2.6, false);
    torchAt(VILLAGE.x - 6, VILLAGE.z - 6, false);
  }

  // ----- watchtower (Naila's spot) -----
  {
    const g = new TransformNode("watchtower", scene);
    g.position.set(NAILA_SPOT.x, heightAt(NAILA_SPOT.x, NAILA_SPOT.z), NAILA_SPOT.z);
    g.rotation.y = 0.7;
    const legs = [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]];
    for (const [lx, lz] of legs) {
      const leg = cyl(g, "towerLeg", 0.11, 0.16, 5.6, P.trunk, lx * 0.82, 2.8, lz * 0.82, 7);
      leg.rotation.z = -lx * 0.055; leg.rotation.x = lz * 0.055;
    }
    box(g, "platform", 3.6, 0.25, 3.6, P.wood, 0, 5.4, 0);
    box(g, "railF", 3.6, 0.14, 0.14, P.woodDark, 0, 6.2, 1.75);
    box(g, "railL", 0.14, 0.14, 3.6, P.woodDark, -1.75, 6.2, 0);
    const roofP = box(g, "towerRoof", 4.0, 0.14, 4.0, P.roof, -0.4, 7.6, -0.3);
    roofP.rotation.set(0.16, 0, 0.22);
    box(g, "towerPost", 0.16, 2.2, 0.16, P.woodDark, 1.5, 6.5, 1.5);
    for (let i = 0; i < 6; i++) box(g, "rung", 0.9, 0.09, 0.09, P.woodPale, 0, 0.8 + i * 0.85, 1.72 - i * 0.1);
    contactShadow(g, 7, 7, 0, 0.05, 0);
    makeCrate(g, 1.3, 0.45, 1.2, 0.85, 0.4);
    sph(g, "sitRock", 1.5, P.rock, -2.6, 0.5, 0.6, 1, 0.75, 1);
    colliders.push({ x: NAILA_SPOT.x, z: NAILA_SPOT.z, r: 2.0 });
  }

  // ----- resource nodes -----
  let nodeId = 0;
  function addNode(kind, x, z, root, parts) {
    const node = { id: "n" + nodeId++, kind, x, z, root, parts, available: true, respawnIn: 0 };
    nodes.push(node);
    return node;
  }
  function scatterOK(x, z, minVillageR) {
    const h = heightAt(x, z);
    if (h < 0.45 || h > 10) return false;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < minVillageR) return false;
    if (Math.hypot(x - WRECK.x, z - WRECK.z) < 9) return false;
    if (Math.hypot(x - NAILA_SPOT.x, z - NAILA_SPOT.z) < 7) return false;
    const dp = Math.min(
      distToSegment(x, z, SPAWN.x, SPAWN.z, -4, 28),
      distToSegment(x, z, -4, 28, -15, 4),
      distToSegment(x, z, VILLAGE.x, VILLAGE.z, NAILA_SPOT.x, NAILA_SPOT.z)
    );
    return dp > 4;
  }
  const forestPoints = [];
  // trees — layered canopies for depth: dark inner core, mid ring, sunlit top accents, bare branches
  {
    let placed = 0, tries = 0;
    while (placed < 58 && tries < 3000) {
      tries++;
      const a = rng() * Math.PI * 2, r = 6 + rng() * 80;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!scatterOK(x, z, 21)) continue;
      // denser forest east + north
      const forestBias = (x > 5 ? 0.35 : 0) + (z < -15 ? 0.3 : 0);
      if (rng() > 0.45 + forestBias) continue;
      const gy = heightAt(x, z);
      const g = new TransformNode("tree", scene);
      g.position.set(x, gy, z); g.rotation.y = rng() * Math.PI * 2; g.rotation.z = (rng() - 0.5) * 0.05;
      const pine = rng() > 0.62;
      const trunkH = 2.8 + rng() * 1.2;
      const trunk = cyl(g, "trunk", 0.15, 0.32, trunkH, P.trunk, 0, trunkH / 2, 0, 8);
      const canopy = [];
      const leafSet = rng() > 0.5 ? [P.leaf, P.leafDark, P.leafLight] : [P.leafDark, P.leaf, P.leafLight];
      if (pine) {
        for (let i = 0; i < 4; i++) {
          const cone = MeshBuilder.CreateCylinder("pineCone", { diameterTop: 0.06, diameterBottom: 2.7 - i * 0.55, height: 1.8, tessellation: 9 }, scene);
          cone.parent = g;
          cone.position.set((rng() - 0.5) * 0.22, trunkH + 0.55 + i * 0.92, (rng() - 0.5) * 0.22);
          cone.rotation.y = rng() * 3;
          cone.material = i === 0 ? leafSet[1] : (i % 2 ? leafSet[0] : leafSet[1]);
          shadowify(cone); canopy.push(cone);
        }
      } else {
        const core = sph(g, "canopyCore", 2.7 + rng() * 0.6, leafSet[1], 0, trunkH + 1.05, 0, 1, 0.78, 1);
        canopy.push(core);
        for (let i = 0; i < 3; i++) {
          const ang = rng() * Math.PI * 2, rr = 0.85 + rng() * 0.5;
          canopy.push(sph(g, "canopyMid", 1.7 + rng() * 0.9, leafSet[0], Math.cos(ang) * rr, trunkH + 1.15 + rng() * 0.7, Math.sin(ang) * rr, 1, 0.8, 1));
        }
        for (let i = 0; i < 2; i++) {
          const ang = rng() * Math.PI * 2, rr = 0.4 + rng() * 0.6;
          canopy.push(sph(g, "canopyTop", 1.0 + rng() * 0.6, leafSet[2], Math.cos(ang) * rr, trunkH + 1.85 + rng() * 0.5, Math.sin(ang) * rr, 1, 0.75, 1));
        }
        for (let i = 0; i < 2; i++) {
          const br = cyl(g, "branch", 0.05, 0.1, 1.5, P.trunk, Math.cos(i * 2.4 + 1) * 0.55, trunkH + 0.75, Math.sin(i * 2.4 + 1) * 0.55, 6);
          br.rotation.set(Math.sin(i * 2.1) * 0.8, 0, Math.cos(i * 2.4 + 1) * 0.8);
        }
      }
      const sc = 0.85 + rng() * 0.5;
      g.scaling.set(sc, sc, sc);
      contactShadow(g, 3.8, 3.8, 0, 0.04, 0);
      colliders.push({ x, z, r: 0.55 });
      addNode("tree", x, z, g, { trunk, canopy, trunkH });
      forestPoints.push({ x, z });
      placed++;
    }
  }
  // rocks
  for (let i = 0; i < 16; i++) {
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 60 && !ok; t++) {
      const a = rng() * Math.PI * 2, r = 10 + rng() * 75;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      ok = scatterOK(x, z, 17);
    }
    if (!ok) continue;
    const g = new TransformNode("rockNode", scene);
    g.position.set(x, heightAt(x, z), z); g.rotation.y = rng() * 3;
    const s = 0.9 + rng() * 1.1;
    const main = MeshBuilder.CreateSphere("rockMain", { diameter: 1.6, segments: 7 }, scene);
    main.parent = g; main.position.y = 0.5 * s; main.scaling.set(s, s * 0.75, s * 0.9); main.material = P.rock;
    main.rotation.set(rng(), rng() * 3, rng() * 0.4);
    shadowify(main);
    colliders.push({ x, z, r: 1.0 * s });
    addNode("rock", x, z, g, { main });
  }
  // berry bushes
  for (let i = 0; i < 22; i++) {
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 60 && !ok; t++) {
      const a = rng() * Math.PI * 2, r = 8 + rng() * 78;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      ok = scatterOK(x, z, 19);
    }
    if (!ok) continue;
    const g = new TransformNode("bush", scene);
    g.position.set(x, heightAt(x, z), z);
    sph(g, "bushBody", 1.5, P.leafDark, 0, 0.55, 0, 1, 0.72, 1);
    sph(g, "bushBody2", 1.0, P.leaf, 0.5, 0.75, 0.3, 1, 0.8, 1);
    const berries = [];
    for (let j = 0; j < 6; j++) {
      const b = sph(g, "berry", 0.14, P.berry, (rng() - 0.5) * 1.4, 0.7 + rng() * 0.5, (rng() - 0.5) * 1.4);
      b.castShadow = false; berries.push(b);
    }
    addNode("bush", x, z, g, { berries });
  }
  // herb patches
  for (let i = 0; i < 18; i++) {
    let x = 0, z = 0, ok = false;
    for (let t = 0; t < 60 && !ok; t++) {
      const a = rng() * Math.PI * 2, r = 8 + rng() * 76;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      ok = scatterOK(x, z, 15);
    }
    if (!ok) continue;
    const g = new TransformNode("herbs", scene);
    g.position.set(x, heightAt(x, z), z);
    const flowers = [];
    for (let j = 0; j < 6; j++) {
      const fx = (rng() - 0.5) * 1.8, fz = (rng() - 0.5) * 1.8;
      const leafCone = MeshBuilder.CreateCylinder("herbLeaf", { diameterTop: 0.02, diameterBottom: 0.3, height: 0.65, tessellation: 6 }, scene);
      leafCone.parent = g; leafCone.position.set(fx, 0.32, fz); leafCone.material = P.leafLight;
      leafCone.isPickable = false;
      const fl = sph(g, "herbFlower", 0.17, rng() > 0.5 ? P.flower : P.flowerPink, fx, 0.68, fz);
      fl.castShadow = false; flowers.push(fl);
    }
    addNode("herb", x, z, g, { flowers });
  }
  // shipwreck salvage
  {
    const spots = [
      { x: WRECK.x - 4, z: WRECK.z + 3.5, crate: true }, { x: WRECK.x - 2.6, z: WRECK.z + 4.6, barrel: true },
      { x: WRECK.x + 1.5, z: WRECK.z + 4.2, crate: true }, { x: WRECK.x + 5.5, z: WRECK.z + 2.5, barrel: true },
      { x: WRECK.x + 6.4, z: WRECK.z - 1.5, crate: true }, { x: WRECK.x - 5.8, z: WRECK.z - 1, barrel: true },
    ];
    for (const s of spots) {
      const g = new TransformNode("salvage", scene);
      g.position.set(s.x, heightAt(s.x, s.z), s.z);
      if (s.crate) makeCrate(g, 0, 0.55, 0, 1.1, rng() * 3);
      else makeBarrel(g, 0, 0.5, 0);
      addNode("salvage", s.x, s.z, g, {});
      colliders.push({ x: s.x, z: s.z, r: 0.8 });
    }
  }
  // palms near beach + grass tufts & flowers (instanced decor)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 1.1 + 0.6;
    const r = 66 + rng() * 16;
    const x = Math.cos(a) * r, z = Math.abs(Math.sin(a)) * r * 0.9 + 18;
    if (heightAt(x, z) < 0.6) continue;
    const g = new TransformNode("palm", scene);
    g.position.set(x, heightAt(x, z), z); g.rotation.y = rng() * 3;
    let px = 0, py = 0;
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const seg = cyl(g, "palmSeg", 0.16, 0.22, 1.5, P.trunk, px, py + 0.75, 0, 7);
      seg.rotation.z = -0.22;
      px += 0.34; py += 1.42;
    }
    for (let f = 0; f < 6; f++) {
      const frond = box(g, "frond", 2.6, 0.06, 0.5, P.leafLight, px + Math.cos(f * 1.05) * 1.1, py + 0.25, Math.sin(f * 1.05) * 1.1, -f * 1.05);
      frond.rotation.z = -0.5;
      frond.castShadow = false;
    }
    colliders.push({ x, z, r: 0.5 });
  }
  {
    const grassBase = MeshBuilder.CreateCylinder("grassSrc", { diameterTop: 0.02, diameterBottom: 0.22, height: 0.55, tessellation: 5 }, scene);
    grassBase.material = P.leafDark;
    grassBase.position.set(0, -60, 0); grassBase.isPickable = false;
    let placedG = 0, triesG = 0;
    while (placedG < (isMobile ? 200 : 420) && triesG < 4000) {
      triesG++;
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 92;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = heightAt(x, z);
      if (h < 0.4 || h > 11) continue;
      const inst = grassBase.createInstance("grass" + placedG);
      inst.position.set(x, h + 0.25, z);
      inst.rotation.y = rng() * 3;
      const s = 0.7 + rng() * 1.1;
      inst.scaling.set(s, s * (0.8 + rng() * 0.7), s);
      inst.isPickable = false;
      placedG++;
    }
  }


  // ----- weather particles: GPU rain streaks + drifting dust motes -----
  const PTW = procTex(scene);
  function makeRain() {
    const capacity = isMobile ? 900 : 2600;
    const ps = new ParticleSystem("rain", capacity, scene);
    ps.particleTexture = PTW.streak;
    ps.emitter = new Vector3(0, 26, 0);
    ps.minEmitBox = new Vector3(-30, 0, -30);
    ps.maxEmitBox = new Vector3(30, 2, 30);
    ps.color1 = new Color4(0.72, 0.84, 1.0, 0.45);
    ps.color2 = new Color4(0.55, 0.7, 0.95, 0.32);
    ps.colorDead = new Color4(0.6, 0.75, 1.0, 0);
    ps.minSize = 0.6; ps.maxSize = 1.15;
    ps.minLifeTime = 0.5; ps.maxLifeTime = 0.85;
    ps.direction1 = new Vector3(-0.08, -1, -0.04);
    ps.direction2 = new Vector3(0.08, -1, 0.04);
    ps.minEmitPower = 24; ps.maxEmitPower = 33;
    ps.gravity = Vector3.Zero();
    ps.emitRate = 0;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
    return ps;
  }
  function makeDust() {
    const ps = new ParticleSystem("dust", isMobile ? 220 : 520, scene);
    ps.particleTexture = PTW.glow;
    ps.emitter = new Vector3(0, 2, 0);
    ps.minEmitBox = new Vector3(-26, -0.5, -26);
    ps.maxEmitBox = new Vector3(26, 7, 26);
    ps.color1 = new Color4(1.0, 0.9, 0.7, 0.16);
    ps.color2 = new Color4(1.0, 0.85, 0.6, 0.1);
    ps.colorDead = new Color4(1.0, 0.9, 0.7, 0);
    ps.minSize = 0.05; ps.maxSize = 0.16;
    ps.minLifeTime = 2.5; ps.maxLifeTime = 5.5;
    ps.direction1 = new Vector3(-0.3, -0.05, -0.3);
    ps.direction2 = new Vector3(0.3, 0.22, 0.3);
    ps.minEmitPower = 0.08; ps.maxEmitPower = 0.35;
    ps.gravity = Vector3.Zero();
    ps.emitRate = 0;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.start();
    return ps;
  }
  const rain = makeRain();
  const dust = makeDust();
  // ----- placeable structures (built by game.js crafting) -----
  function createStructure(type, x, z, rotY) {
    const gy = heightAt(x, z);
    const g = new TransformNode("struct_" + type, scene);
    g.position.set(x, gy, z); g.rotation.y = rotY;
    const meta = { type, x, z, rot: rotY, flames: [], lights: [], collider: null };
    g.metadata = meta;
    const addCollider = (r) => { meta.collider = { x, z, r }; colliders.push(meta.collider); };
    if (type === "campfire" || type === "watchfire") {
      const big = type === "watchfire";
      const R = big ? 1.15 : 0.85;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        sph(g, "fireStone", 0.42, P.stoneDark, Math.cos(a) * R, 0.18, Math.sin(a) * R, 1, 0.7, 1);
      }
      for (let i = 0; i < 4; i++) {
        const log = cyl(g, "fireLog", 0.09, 0.11, big ? 1.9 : 1.4, P.woodDark, 0, big ? 0.85 : 0.55, 0, 7);
        log.rotation.z = 0.85; log.rotation.y = (i / 4) * Math.PI * 2;
      }
      const pit = cyl(g, "firePit", big ? 0.9 : 0.55, big ? 1.1 : 0.7, big ? 1.5 : 0.35, big ? P.stoneDark : P.char, 0, big ? 0.75 : 0.17, 0, 10);
      pit.castShadow = big;
      const flame = MeshBuilder.CreateCylinder("structFlame", { diameterTop: 0.03, diameterBottom: big ? 0.85 : 0.55, height: big ? 1.7 : 1.15, tessellation: 8 }, scene);
      flame.parent = g; flame.position.y = (big ? 1.5 : 0.35) + (big ? 0.85 : 0.57); flame.material = P.flameO; flame.isPickable = false;
      const core = MeshBuilder.CreateCylinder("structCore", { diameterTop: 0.03, diameterBottom: big ? 0.45 : 0.3, height: big ? 1.5 : 1.0, tessellation: 8 }, scene);
      core.parent = g; core.position.y = flame.position.y + 0.08; core.material = P.flameY; core.isPickable = false;
      meta.flames.push({ mesh: flame, core, base: 1, phase: rng() * 10 });
      contactShadow(g, big ? 4.6 : 3.4, big ? 4.6 : 3.4, 0, 0.04, 0);
      makeGlow(g, 0, (big ? 1.5 : 0.35) + (big ? 0.85 : 0.57), 0, big ? 4.4 : 2.7);
      const li = new PointLight(type + "Light", new Vector3(0, big ? 2.2 : 1.4, 0), scene);
      li.parent = g; li.diffuse = C("#ff9a3c"); li.intensity = 0; li.range = big ? 20 : 13;
      meta.lights.push(li);
      addCollider(big ? 1.5 : 1.1);
    } else if (type === "shelter") {
      contactShadow(g, 5.4, 4.6, 0, 0.04, 0);
      for (const [px, pz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]])
        cyl(g, "shelterPost", 0.09, 0.12, 2.3, P.trunk, px, 1.15, pz, 7);
      const back = box(g, "shelterBack", 3.4, 1.9, 0.16, P.wood, 0, 1.05, -1.25);
      back.rotation.x = 0.1;
      const roof = box(g, "shelterRoof", 3.9, 0.14, 3.2, P.clothRed, 0, 2.45, 0.1);
      roof.rotation.x = 0.32;
      const roof2 = box(g, "shelterRoof2", 3.9, 0.12, 1.4, P.cloth, 0, 2.15, 1.35);
      roof2.rotation.x = 0.55;
      const bed = box(g, "bedroll", 1.1, 0.22, 2.0, P.cloth, -0.6, 0.12, 0.2);
      bed.rotation.y = 0.12;
      box(g, "shelterCrate", 0.8, 0.8, 0.8, P.woodPale, 1.2, 0.4, 0.7, 0.4);
      addCollider(1.9);
    } else if (type === "garden") {
      contactShadow(g, 4.8, 4.0, 0, 0.04, 0);
      box(g, "soil", 3.4, 0.35, 2.6, P.char, 0, 0.18, 0).receiveShadows = true;
      for (let rI = 0; rI < 3; rI++) {
        for (let cI = 0; cI < 4; cI++) {
          const cx = -1.2 + cI * 0.8, cz = -0.8 + rI * 0.8;
          const crop = MeshBuilder.CreateCylinder("crop", { diameterTop: 0.03, diameterBottom: 0.26, height: 0.55, tessellation: 6 }, scene);
          crop.parent = g; crop.position.set(cx, 0.6, cz); crop.material = P.leafLight; crop.isPickable = false;
          sph(g, "cropTop", 0.24, P.flower, cx, 0.92, cz).castShadow = false;
        }
      }
      for (const [fx, fz] of [[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]])
        box(g, "fencePost", 0.14, 0.9, 0.14, P.woodDark, fx, 0.45, fz);
      box(g, "fenceRail", 3.7, 0.1, 0.1, P.wood, 0, 0.72, -1.4);
      box(g, "fenceRail", 3.7, 0.1, 0.1, P.wood, 0, 0.72, 1.4);
      addCollider(1.9);
    } else if (type === "storage") {
      contactShadow(g, 5.2, 4.4, 0, 0.04, 0);
      box(g, "hutFloor", 3.6, 0.3, 3.0, P.stoneDark, 0, 0.15, 0);
      box(g, "hutBack", 3.4, 2.0, 0.22, P.wood, 0, 1.3, -1.4);
      box(g, "hutL", 0.22, 2.0, 2.8, P.woodDark, -1.7, 1.3, 0);
      box(g, "hutR", 0.22, 2.0, 2.8, P.woodDark, 1.7, 1.3, 0);
      const rf = box(g, "hutRoofF", 3.9, 0.16, 2.1, P.roof, 0, 2.75, 0.8); rf.rotation.x = 0.5;
      const rb = box(g, "hutRoofB", 3.9, 0.16, 2.1, P.roof, 0, 2.75, -0.8); rb.rotation.x = -0.5;
      makeCrate(g, -0.9, 0.75, 0.2, 0.9, 0.3);
      makeBarrel(g, 0.8, 0.8, 0.5);
      addCollider(2.2);
    }
    return g;
  }

  // ----- environment / day-night -----
  const daySky = C("#87b5d6"), duskSky = C("#d98a5a"), nightSky = C("#0a1420");
  function updateEnvironment(hour, dt, elapsed) {
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const elev = Math.sin(sunAngle);
    const dayFactor = clamp((elev + 0.12) / 0.55, 0, 1);
    const duskFactor = clamp(1 - Math.abs(elev) * 3.2, 0, 1);
    const nightFactor = clamp(1 - dayFactor, 0, 1);

    sun.position.set(Math.cos(sunAngle) * 90, Math.sin(sunAngle) * 90 + 6, -45);
    sun.setDirectionToTarget(Vector3.Zero());
    sun.intensity = clamp(elev * 1.5, 0, 1.15);
    hemi.intensity = 0.27 + dayFactor * 0.65;
    hemi.diffuseColor = mixColor(C("#2a3d55"), C("#bcd8ee"), dayFactor);
    hemi.groundColor = mixColor(C("#14100c"), C("#5c5240"), dayFactor);

    let sky;
    if (elev > 0.18) sky = mixColor(duskSky, daySky, smoothstep(0.18, 0.65, elev));
    else sky = mixColor(nightSky, duskSky, smoothstep(-0.25, 0.18, elev));
    if (state.rain > 0.02) sky = mixColor(sky, C("#6b7681"), state.rain * 0.45);
    scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
    scene.fogColor = sky;
    scene.fogDensity = lerp(0.006, 0.0135, nightFactor) + duskFactor * 0.0022 + state.haunted * nightFactor * 0.002 + state.rain * 0.0045;

    const R = 225;
    sunMesh.position.set(Math.cos(sunAngle) * R, Math.sin(sunAngle) * R, -70);
    sunMesh.isVisible = elev > -0.18;
    moonMesh.position.set(-Math.cos(sunAngle) * R, -Math.sin(sunAngle) * R, -60);
    moonMesh.isVisible = elev < 0.25;
    starMat.alpha = clamp(nightFactor * 1.4 - 0.15, 0, 0.95);

    water.position.y = 0.05 + Math.sin(elapsed * 0.55) * 0.07;
    P.water.emissiveColor = mixColor(C("#06222b"), C("#02161d"), nightFactor);
    if (P.water.normalTexture) { P.water.normalTexture.uOffset += dt * 0.011; P.water.normalTexture.vOffset += dt * 0.007; }
    P.glowMat.alpha = 0.25 + nightFactor * 0.75;
    P.glowCyanMat.alpha = 0.2 + nightFactor * 0.65 * (0.82 + 0.18 * Math.sin(elapsed * 2.3));

    for (const cl of clouds) {
      cl.root.position.x += cl.speed * dt;
      if (cl.root.position.x > 190) cl.root.position.x = -190;
    }
    P.cloud.alpha = 0.22 + dayFactor * 0.3;

    const flick = (ph) => 0.88 + 0.18 * Math.sin(elapsed * 11 + ph) + 0.1 * Math.sin(elapsed * 23 + ph * 2);
    for (const tf of torchFlames) {
      const f = (0.35 + nightFactor * 0.85) * flick(tf.phase);
      tf.mesh.scaling.set(f, f * (1 + 0.1 * Math.sin(elapsed * 17 + tf.phase)), f);
      tf.core.scaling.set(f, f, f);
    }
    const ghostGlow = nightFactor * (0.25 + state.haunted * 0.9);
    P.windowDark.emissiveColor = new Color3(0.05 * ghostGlow, 0.35 * ghostGlow, 0.38 * ghostGlow);
    if (bellPivotHolder.bellPivot) {
      bellPivotHolder.bellPivot.rotation.x = Math.sin(elapsed * 0.8) * 0.03 * (1 + state.haunted);
    }
    // torn sail cloth ripple (CPU vertex wave, 121 verts)
    if (sailCloth.mesh && sailCloth.base) {
      const pos = sailCloth.mesh.getVerticesData("position");
      const base = sailCloth.base;
      for (let i = 0; i < pos.length; i += 3) {
        const bx = base[i], bz = base[i + 2];
        const edge = clamp((2.1 - bz) / 4.2, 0, 1);
        pos[i + 1] = Math.sin(bx * 1.7 + elapsed * 2.3 + bz * 1.1) * 0.13 * edge + Math.sin(bz * 3.0 - elapsed * 3.9) * 0.05 * edge;
      }
      sailCloth.mesh.updateVerticesData("position", pos, false);
      const nArr = new Float32Array(pos.length);
      VertexData.ComputeNormals(pos, sailCloth.idx, nArr);
      sailCloth.mesh.updateVerticesData("normal", nArr, false);
    }
    return { elev, dayFactor, nightFactor, duskFactor, isNight: hour >= 19 || hour < 5.5 };
  }

  // ----- planar reflection for the sea (desktop); mobile keeps sky-gradient env reflection -----
  let waterMirror = null;
  if (!isMobile) {
    waterMirror = new MirrorTexture("waterMirror", { ratio: 0.35 }, scene, true);
    waterMirror.mirrorPlane = Plane.FromPositionAndNormal(new Vector3(0, 0.06, 0), new Vector3(0, 1, 0));
    const excludedMirror = (m) => m === water || m.name.startsWith("grass") || m.name.startsWith("star") || m.name === "glow" || m.name === "blobShadow";
    waterMirror.renderList = scene.meshes.filter((m) => !excludedMirror(m) && m.isEnabled());
    waterMirror.adaptiveRefreshThreshold = 120;
    P.water.reflectionTexture = waterMirror;
  }
  // hold references game.js needs for shrine light flicker
  const shrineLightHolder = { light: null };
  scene.onReadyObservable.add(() => {
    // shrineLight was created inside the village block; find it by name
    shrineLightHolder.light = scene.getLightByName("shrineLight");
  });

  return {
    colliders, nodes, forestPoints, state,
    hemi, sun, sunMesh, moonMesh, starMat, water,
    bellPivot: bellPivotHolder.bellPivot,
    getShrineLight: () => scene.getLightByName("shrineLight"),
    windowMat: P.windowDark,
    createStructure,
    updateEnvironment,
    torchFlames,
    rain, dust, waterMirror,
  };
}
