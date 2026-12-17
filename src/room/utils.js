// Shared constants, geometry helpers and material library for Room 404.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';

export const ROOM = { halfW: 3.2, halfD: 2.8, height: 2.75, eyeHeight: 1.62, playerRadius: 0.27 };
export const PLAYER_START = { x: 0.1, z: 1.9, yaw: 0.0, pitch: -0.02 };

// Axis-aligned blockers for the player controller (metres).
export const COLLIDERS = [
  { name: 'bed', minX: -3.2, maxX: -1.92, minZ: -1.78, maxZ: 0.66 },
  { name: 'desk', minX: 0.6, maxX: 3.2, minZ: -2.8, maxZ: -1.95 },
  { name: 'chair', minX: 1.42, maxX: 2.02, minZ: -1.68, maxZ: -1.1 },
  { name: 'dresser', minX: -3.2, maxX: -2.48, minZ: 1.14, maxZ: 2.46 },
  { name: 'wardrobe', minX: 2.44, maxX: 3.2, minZ: 1.28, maxZ: 2.5 },
];

export function box3(x1, y1, z1, x2, y2, z2) {
  return new THREE.Box3(new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2));
}

export function rboxGeo(w, h, d, radius = 0.02, segments = 3) {
  const r = Math.max(0.001, Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return new RoundedBoxGeometry(w, h, d, segments, r);
}

export function scaleUV(geo, su, sv, ou = 0, ov = 0) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
  uv.needsUpdate = true;
  return geo;
}

export function std(opts) {
  return new THREE.MeshStandardMaterial(opts);
}

/** Mesh helper: creates, positions, and shadow-flags a mesh. */
export function mesh(geo, mat, { pos = [0, 0, 0], rot = [0, 0, 0], cast = true, receive = true, parent = null, name = '' } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  if (parent) parent.add(m);
  return m;
}

/** A rounded box at an absolute or parent-relative centre. */
export function rbox(parent, mat, w, h, d, pos, { radius = 0.02, rot = [0, 0, 0], cast = true, receive = true, seg = 3, uv = null, name = '' } = {}) {
  const geo = rboxGeo(w, h, d, radius, seg);
  if (uv) scaleUV(geo, uv[0], uv[1]);
  return mesh(geo, mat, { pos, rot, cast, receive, parent, name });
}

/** A sharp box (cheaper for trims, frames and flat panels). */
export function box(parent, mat, w, h, d, pos, { rot = [0, 0, 0], cast = true, receive = true, uv = null, name = '' } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (uv) scaleUV(geo, uv[0], uv[1]);
  return mesh(geo, mat, { pos, rot, cast, receive, parent, name });
}

export function plane(parent, mat, w, h, pos, rot = [0, 0, 0], { cast = false, receive = true, uv = null, name = '' } = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  if (uv) scaleUV(geo, uv[0], uv[1]);
  return mesh(geo, mat, { pos, rot, cast, receive, parent, name });
}

export function cylinder(parent, mat, rTop, rBot, h, pos, { rot = [0, 0, 0], radial = 20, cast = true, receive = true, open = false, name = '' } = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, radial, 1, open);
  return mesh(geo, mat, { pos, rot, cast, receive, parent, name });
}

export function cable(parent, mat, pts, radius = 0.006, segments = 28) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  return mesh(geo, mat, { parent, cast: true, receive: true });
}

export function blobShadow(parent, mat, w, d, x, z, opacity = 0.5, y = 0.008) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

/** Builds every procedural texture and material once. */
export function createMaterials() {
  const floor = T.makeFloorTextures();
  const wall = T.makeWallpaperTextures();
  const ceiling = T.makeCeilingTextures();
  const rug = T.makeRugTextures();
  const deskWood = T.makeWoodTexture({ base: [23, 44, 25], seed: 101, boards: 3 });
  const darkWood = T.makeWoodTexture({ base: [19, 40, 22], seed: 202, vertical: true, boards: 4 });
  const doorWood = T.makeWoodTexture({ base: [17, 44, 20], seed: 303, vertical: true, boards: 4 });
  const wardrobeWood = T.makeWoodTexture({ base: [21, 42, 23], seed: 404, vertical: true, boards: 4 });
  const plaid = T.makePlaidTextures();
  const noiseBump = T.makeNoiseBump();

  const woodMat = (set, roughness = 0.55, bumpScale = 0.012) =>
    std({ map: set.map, bumpMap: set.bumpMap, bumpScale, roughness, metalness: 0.03 });

  const M = {
    floor: std({ map: floor.map, bumpMap: floor.bumpMap, bumpScale: 0.045, roughness: 0.48, metalness: 0.04 }),
    wall: std({ map: wall.map, bumpMap: wall.bumpMap, bumpScale: 0.035, roughness: 0.93, metalness: 0 }),
    ceiling: std({ map: ceiling.map, bumpMap: ceiling.bumpMap, bumpScale: 0.04, roughness: 0.96, metalness: 0 }),
    rug: std({ map: rug.map, bumpMap: rug.bumpMap, bumpScale: 0.03, roughness: 0.94, metalness: 0 }),
    rugSide: std({ color: 0x241512, roughness: 0.95 }),
    deskWood: woodMat(deskWood, 0.48),
    darkWood: woodMat(darkWood, 0.62),
    doorWood: woodMat(doorWood, 0.56),
    wardrobeWood: woodMat(wardrobeWood, 0.6),
    trim: std({ color: 0x25211b, roughness: 0.58, metalness: 0.02 }),
    trimLight: std({ color: 0x8d8778, roughness: 0.72, metalness: 0.02, bumpMap: noiseBump, bumpScale: 0.008 }),
    windowFrame: std({ color: 0x8d897c, roughness: 0.74, metalness: 0.02, bumpMap: noiseBump, bumpScale: 0.018 }),
    plaid: std({ map: plaid.map, bumpMap: plaid.bumpMap, bumpScale: 0.02, roughness: 0.96, metalness: 0 }),
    sheet: std({ map: T.makeSheetTexture(), roughness: 0.95, metalness: 0 }),
    cork: std({ map: T.makeCorkTexture(), roughness: 0.95, metalness: 0 }),
    curtain: std({ map: T.makeCurtainTexture(), roughness: 0.96, metalness: 0, side: THREE.DoubleSide }),
    plasticBeige: std({ color: 0xc4b99e, roughness: 0.6, metalness: 0.02, bumpMap: noiseBump, bumpScale: 0.006 }),
    plasticBeigeDark: std({ color: 0x9e947e, roughness: 0.66, metalness: 0.02, bumpMap: noiseBump, bumpScale: 0.008 }),
    plasticDark: std({ color: 0x1c1b1a, roughness: 0.52, metalness: 0.05 }),
    plasticBlack: std({ color: 0x0c0c0d, roughness: 0.42, metalness: 0.08 }),
    bezelDark: std({ color: 0x262420, roughness: 0.62, metalness: 0.02 }),
    brass: std({ color: 0xb18a4c, roughness: 0.3, metalness: 0.92 }),
    brassDark: std({ color: 0x6f552c, roughness: 0.42, metalness: 0.85 }),
    steel: std({ color: 0x777b7f, roughness: 0.36, metalness: 0.85 }),
    darkMetal: std({ color: 0x1d1f21, roughness: 0.5, metalness: 0.65 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0x274b4d, roughness: 0.22, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
    paper: std({ color: 0xd8cfb8, roughness: 0.94, metalness: 0 }),
    whitePlastic: std({ color: 0xd9d6cc, roughness: 0.6, metalness: 0, bumpMap: noiseBump, bumpScale: 0.006 }),
    radiator: std({ color: 0x8f8b7f, roughness: 0.68, metalness: 0.28, bumpMap: noiseBump, bumpScale: 0.02 }),
    cardboard: std({ color: 0x7a5c3b, roughness: 0.94, metalness: 0, bumpMap: noiseBump, bumpScale: 0.02 }),
    fabricDark: std({ color: 0x1c2428, roughness: 0.97, metalness: 0 }),
    fabricNavy: std({ color: 0x1a2334, roughness: 0.97, metalness: 0 }),
    fabricOlive: std({ color: 0x353a2b, roughness: 0.97, metalness: 0 }),
    rubber: std({ color: 0x111111, roughness: 0.9, metalness: 0 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: 0x9da8b0, roughness: 0.06, metalness: 1, envMapIntensity: 1.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9eb8d8, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.14, clearcoat: 1, depthWrite: false }),
    blackMatte: std({ color: 0x08090b, roughness: 0.9, metalness: 0 }),
  };
  M.wall.shadowSide = THREE.DoubleSide;
  M.curtain.shadowSide = THREE.DoubleSide;
  for (const mat of [M.deskWood, M.darkWood, M.doorWood, M.wardrobeWood]) mat.shadowSide = THREE.DoubleSide;
  return M;
}
