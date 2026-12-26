// ASHFALL ISLE — character & creature models built from Babylon primitives.
// game.js animates these by rotating the returned part groups.
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { shadowify } from "./world.js";

let matCounter = 0;
function cmat(scene, hex, o = {}) {
  const m = new StandardMaterial("charMat" + matCounter++, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  if (o.emissive) m.emissiveColor = Color3.FromHexString(o.emissive);
  const sp = o.specular ?? 0.06;
  m.specularColor = new Color3(sp, sp, sp);
  if (o.alpha !== undefined) m.alpha = o.alpha;
  if (o.disableLighting) m.disableLighting = true;
  if (o.doubleSide) m.backFaceCulling = false;
  return m;
}
function part(parent, mesh, x, y, z, mat, shadow = true) {
  mesh.parent = parent;
  mesh.position.set(x, y, z);
  if (mat) mesh.material = mat;
  if (shadow) shadowify(mesh);
  else mesh.isPickable = false;
  return mesh;
}
const box = (scene, parent, w, h, d, x, y, z, mat, shadow = true) =>
  part(parent, MeshBuilder.CreateBox("cp", { width: w, height: h, depth: d }, scene), x, y, z, mat, shadow);
const cyl = (scene, parent, rT, rB, h, x, y, z, mat, seg = 9, shadow = true) =>
  part(parent, MeshBuilder.CreateCylinder("cp", { diameterTop: rT * 2, diameterBottom: rB * 2, height: h, tessellation: seg }, scene), x, y, z, mat, shadow);
const sph = (scene, parent, dia, x, y, z, mat, sx = 1, sy = 1, sz = 1, shadow = true) => {
  const m = part(parent, MeshBuilder.CreateSphere("cp", { diameter: dia, segments: 12 }, scene), x, y, z, mat, shadow);
  m.scaling.set(sx, sy, sz);
  return m;
};

// Humanoid facing +Z. opts: skin, torso, legs, hair (hex), longHair, scale
export function makeHumanoid(scene, opts = {}) {
  const skin = cmat(scene, opts.skin || "#c9976f");
  const torsoM = cmat(scene, opts.torso || "#7a5a36");
  const legsM = cmat(scene, opts.legs || "#4f4234");
  const hairM = cmat(scene, opts.hair || "#3d2817");
  const darkM = cmat(scene, "#221c16");
  const root = new TransformNode("humanoid", scene);

  const mkLeg = (side) => {
    const hip = new TransformNode("legHip", scene);
    hip.parent = root; hip.position.set(0.17 * side, 0.98, 0);
    cyl(scene, hip, 0.09, 0.11, 0.85, 0, -0.45, 0, legsM);
    box(scene, hip, 0.16, 0.1, 0.3, 0, -0.9, 0.06, darkM);
    return hip;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // torso + belt + collar strap
  cyl(scene, root, 0.27, 0.35, 0.82, 0, 1.38, 0, torsoM, 12);
  box(scene, root, 0.58, 0.14, 0.48, 0, 1.08, 0, darkM);
  const strap = box(scene, root, 0.62, 0.13, 0.5, 0, 1.52, 0, darkM);
  strap.rotation.z = 0.6;

  // head
  const headG = new TransformNode("head", scene);
  headG.parent = root; headG.position.set(0, 1.82, 0);
  cyl(scene, headG, 0.11, 0.12, 0.18, 0, 0.06, 0, skin);
  sph(scene, headG, 0.52, 0, 0.32, 0, skin);
  sph(scene, headG, 0.56, 0, 0.4, -0.04, hairM, 1, 0.8, 1);
  if (opts.longHair) {
    const back = cyl(scene, headG, 0.2, 0.3, 0.85, 0, -0.05, -0.2, hairM, 9);
    back.rotation.x = 0.12;
    box(scene, headG, 0.4, 0.5, 0.12, 0, -0.28, -0.28, hairM);
  } else {
    box(scene, headG, 0.42, 0.3, 0.12, 0, 0.14, -0.26, hairM);
  }
  const eyeM = cmat(scene, "#14100c", { emissive: "#0a0806" });
  sph(scene, headG, 0.055, -0.1, 0.34, 0.24, eyeM, 1, 1, 0.6, false);
  sph(scene, headG, 0.055, 0.1, 0.34, 0.24, eyeM, 1, 1, 0.6, false);
  box(scene, headG, 0.08, 0.1, 0.06, 0, 0.24, 0.27, skin);

  const mkArm = (side) => {
    const sh = new TransformNode("arm", scene);
    sh.parent = root; sh.position.set(0.43 * side, 1.68, 0);
    cyl(scene, sh, 0.085, 0.075, 0.62, 0, -0.31, 0, torsoM);
    sph(scene, sh, 0.13, 0, -0.66, 0, skin);
    return sh;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  armL.rotation.z = 0.12; armR.rotation.z = -0.12;
  const weaponMount = new TransformNode("weaponMount", scene);
  weaponMount.parent = armR;
  weaponMount.position.set(0, -0.7, 0.03);
  root.scaling.set(opts.scale || 1,opts.scale || 1,opts.scale || 1);
  return { root, legL, legR, armL, armR, headG, weaponMount };
}

export function makeWeapon(scene, kind) {
  const root = new TransformNode("weapon_" + kind, scene);
  const woodM = cmat(scene, "#7a5230");
  const darkM = cmat(scene, "#4f3a26");
  if (kind === "club") {
    cyl(scene, root, 0.05, 0.09, 1.0, 0, 0.42, 0, woodM, 8);
    sph(scene, root, 0.3, 0, 0.95, 0, darkM, 1, 1.15, 1);
  } else if (kind === "spear") {
    cyl(scene, root, 0.035, 0.045, 2.4, 0, 0.95, 0, woodM, 8);
    const tip = cyl(scene, root, 0.001, 0.11, 0.55, 0, 2.4, 0, cmat(scene, "#9a9a94", { specular: 0.5 }), 8);
    tip.rotation.x = 0; // cone point up by construction (top radius ~0)
    cyl(scene, root, 0.06, 0.06, 0.22, 0, 2.08, 0, darkM, 8);
  } else if (kind === "staff") {
    cyl(scene, root, 0.04, 0.055, 2.2, 0, 0.9, 0, cmat(scene, "#5d4630"), 8);
    const gem = sph(scene, root, 0.26, 0, 2.12, 0, cmat(scene, "#7fe3d4", { emissive: "#1d7a6e", disableLighting: true }), 1, 1.3, 1, false);
    gem.isPickable = false;
  } else if (kind === "emberblade") {
    cyl(scene, root, 0.045, 0.055, 0.5, 0, 0.2, 0, darkM, 8);
    box(scene, root, 0.34, 0.09, 0.12, 0, 0.5, 0, cmat(scene, "#c9a24a", { specular: 0.6 }));
    const blade = box(scene, root, 0.07, 1.25, 0.2, 0, 1.15, 0, cmat(scene, "#ff8a3c", { emissive: "#cc4400", specular: 0.4 }));
    blade.rotation.x = 0.0;
    const tip = cyl(scene, root, 0.001, 0.1, 0.4, 0, 1.95, 0, cmat(scene, "#ffb066", { emissive: "#dd5500" }), 4);
    tip.scaling.z = 1.8;
  }
  return root;
}

// Thornback boar — day beast. Facing +Z (head at +Z).
export function makeBoar(scene) {
  const fur = cmat(scene, "#4a3826");
  const furDark = cmat(scene, "#33261a");
  const snoutM = cmat(scene, "#6b4e35");
  const tuskM = cmat(scene, "#e3d9bd");
  const eyeM = cmat(scene, "#ff5040", { emissive: "#ff2010", disableLighting: true });
  const root = new TransformNode("boar", scene);
  const bodyG = new TransformNode("boarBody", scene);
  bodyG.parent = root; bodyG.position.y = 0.95;
  sph(scene, bodyG, 1.5, 0, 0, 0, fur, 0.85, 0.72, 1.3);
  sph(scene, bodyG, 1.1, 0, 0.18, -0.5, furDark, 0.8, 0.6, 1.1);
  for (let i = 0; i < 5; i++) {
    const spike = box(scene, bodyG, 0.09, 0.42, 0.3, 0, 0.62, -0.8 + i * 0.38, furDark);
    spike.rotation.x = -0.35 - i * 0.06;
  }
  const headG = new TransformNode("boarHead", scene);
  headG.parent = bodyG; headG.position.set(0, -0.08, 1.25);
  sph(scene, headG, 0.8, 0, 0, 0, fur, 1, 0.9, 1);
  const snout = cyl(scene, headG, 0.2, 0.24, 0.5, 0, -0.08, 0.45, snoutM, 10);
  snout.rotation.x = Math.PI / 2;
  sph(scene, headG, 0.13, -0.22, 0.14, 0.38, eyeM, 1, 1, 1, false);
  sph(scene, headG, 0.13, 0.22, 0.14, 0.38, eyeM, 1, 1, 1, false);
  for (const s of [-1, 1]) {
    const ear = cyl(scene, headG, 0.001, 0.16, 0.4, 0.32 * s, 0.42, -0.1, furDark, 4);
    ear.rotation.z = -0.5 * s;
    const tusk = cyl(scene, headG, 0.001, 0.07, 0.42, 0.24 * s, -0.16, 0.52, tuskM, 6);
    tusk.rotation.x = -0.7;
  }
  const legs = [];
  for (const [lx, lz] of [[-0.42, 0.55], [0.42, 0.55], [-0.42, -0.6], [0.42, -0.6]]) {
    const hip = new TransformNode("boarLeg", scene);
    hip.parent = root; hip.position.set(lx, 0.62, lz);
    cyl(scene, hip, 0.11, 0.09, 0.62, 0, -0.3, 0, furDark, 7);
    box(scene, hip, 0.18, 0.12, 0.26, 0, -0.6, 0.04, furDark);
    legs.push(hip);
  }
  const tail = cyl(scene, root, 0.03, 0.05, 0.55, 0, 1.15, -1.35, furDark, 6);
  tail.rotation.x = 0.8;
  root.scaling.set(1.12,1.12,1.12);
  return { root, legs, headG, bodyG };
}

// Hollow Shade — night ghost of the cursed village.
export function makeShade(scene, variant = 0) {
  const robeM = cmat(scene, variant ? "#5a4a72" : "#2e4a52", { emissive: "#12262e", alpha: 0.82 });
  const paleM = cmat(scene, "#e6f2ec", { emissive: "#2a4a44", alpha: 0.95 });
  const eyeM = cmat(scene, "#7fe3d4", { emissive: "#36e0c8", disableLighting: true });
  const root = new TransformNode("shade", scene);
  const robe = cyl(scene, root, 0.3, 0.72, 1.8, 0, 1.0, 0, robeM, 9, false);
  robe.castShadow = false;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const tatter = cyl(scene, root, 0.09, 0.001, 0.55, Math.cos(a) * 0.6, 0.22, Math.sin(a) * 0.6, robeM, 5, false);
    tatter.rotation.x = Math.PI; // point down
    tatter.castShadow = false;
  }
  const shoulders = sph(scene, root, 0.85, 0, 1.82, 0, robeM, 1.35, 0.55, 1, false);
  shoulders.castShadow = false;
  const headG = new TransformNode("shadeHead", scene);
  headG.parent = root; headG.position.set(0, 2.08, 0);
  sph(scene, headG, 0.52, 0, 0.1, 0, robeM, 1, 1.15, 1, false).castShadow = false;
  sph(scene, headG, 0.44, 0, 0.08, 0.09, paleM, 0.92, 1.08, 0.9, false).castShadow = false;
  sph(scene, headG, 0.09, -0.11, 0.14, 0.3, eyeM, 1, 1.4, 0.5, false);
  sph(scene, headG, 0.09, 0.11, 0.14, 0.3, eyeM, 1, 1.4, 0.5, false);
  const mouth = sph(scene, headG, 0.11, 0, -0.12, 0.3, cmat(scene, "#101418"), 0.7, 1.3, 0.4, false);
  mouth.castShadow = false;
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new TransformNode("shadeArm", scene);
    sh.parent = root; sh.position.set(0.55 * s, 1.78, 0);
    const arm = cyl(scene, sh, 0.06, 0.045, 1.1, 0, -0.55, 0, robeM, 7, false);
    arm.castShadow = false;
    sph(scene, sh, 0.15, 0, -1.12, 0, paleM, 1, 1.25, 1, false).castShadow = false;
    sh.rotation.z = 0.35 * s;
    arms.push(sh);
  }
  return { root, arms, headG };
}

// Duneskitter crab — low beach threat.
export function makeCrab(scene) {
  const shellM = cmat(scene, "#8a4a2a");
  const shellD = cmat(scene, "#6e3822");
  const eyeM = cmat(scene, "#ff5040", { emissive: "#cc1808", disableLighting: true });
  const root = new TransformNode("crab", scene);
  sph(scene, root, 1.1, 0, 0.45, 0, shellM, 1.35, 0.5, 1.05);
  sph(scene, root, 0.8, 0, 0.62, -0.1, shellD, 1.3, 0.45, 0.95);
  const legs = [], claws = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const hip = new TransformNode("crabLeg", scene);
      hip.parent = root; hip.position.set(0.65 * s, 0.4, -0.3 + i * 0.32);
      const leg = cyl(scene, hip, 0.035, 0.05, 0.85, 0.3 * s, -0.18, 0, shellD, 6);
      leg.rotation.z = 1.0 * s;
      legs.push(hip);
    }
    const clawG = new TransformNode("crabClaw", scene);
    clawG.parent = root; clawG.position.set(0.62 * s, 0.42, 0.55);
    sph(scene, clawG, 0.42, 0.12 * s, 0, 0.15, shellM, 1, 0.8, 1.25);
    const pincer = cyl(scene, clawG, 0.001, 0.13, 0.55, 0.16 * s, 0.08, 0.55, shellD, 6);
    pincer.rotation.x = Math.PI / 2 - 0.35;
    claws.push(clawG);
    const stalk = cyl(scene, root, 0.03, 0.04, 0.35, 0.18 * s, 0.72, 0.42, shellD, 6);
    stalk.rotation.x = -0.3;
    sph(scene, root, 0.11, 0.18 * s, 0.92, 0.5, eyeM, 1, 1, 1, false);
  }
  return { root, legs, claws };
}

export function makeHealthBar(scene, colorHex = "#7fc96b") {
  const root = new TransformNode("hpbar", scene);
  const bgM = cmat(scene, "#000000", { alpha: 0.62, disableLighting: true, doubleSide: true });
  const bg = MeshBuilder.CreatePlane("hpbgMesh", { width: 1.3, height: 0.18 }, scene);
  bg.parent = root; bg.material = bgM; bg.isPickable = false;
  const fgM = cmat(scene, colorHex, { emissive: colorHex, alpha: 0.95, disableLighting: true, doubleSide: true });
  const fg = MeshBuilder.CreatePlane("hpfgMesh", { width: 1.2, height: 0.11 }, scene);
  fg.parent = root; fg.position.z = 0.02; fg.material = fgM; fg.isPickable = false;
  return { root, fg, width: 1.2 };
}
