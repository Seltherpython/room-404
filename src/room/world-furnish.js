// Bed, dresser, answering machine, alarm clock, wardrobe and lived-in clutter.
import * as THREE from 'three';
import * as T from './textures.js';
import { rbox, box, plane, cylinder, mesh, std, blobShadow } from './utils.js';

export function drawClockCanvas(canvas, { unlocked = false, colonOn = true } = {}) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#120906';
  ctx.fillRect(0, 0, W, H);
  // faint glass gradient
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(70,30,15,0.35)');
  g.addColorStop(0.5, 'rgba(20,8,4,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 118px "VT323", "Courier New", monospace';
  if (!colonOn) {
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(60,18,10,0.55)';
    ctx.fillText(unlocked ? '3 08' : '3 07', W / 2, H / 2 + 8);
    ctx.shadowColor = '#ff2e12';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ff5a35';
    ctx.fillText(unlocked ? '3 08' : '3 07', W / 2, H / 2 + 8);
  } else {
    ctx.shadowColor = '#ff2e12';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ff5a35';
    ctx.fillText(unlocked ? '3:08' : '3:07', W / 2, H / 2 + 8);
  }
  ctx.shadowBlur = 0;
  // glass scanline
  ctx.fillStyle = 'rgba(255,160,110,0.04)';
  ctx.fillRect(0, H * 0.22, W, 2);
}

export function buildBed(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'bed';
  scene.add(g);
  const X = -2.60;
  const topY = 0.55;

  // Frame and legs
  rbox(g, M.darkWood, 1.16, 0.2, 2.24, [X, 0.24, -0.56], { radius: 0.02, uv: [1.2, 2.2] });
  for (const [lx, lz] of [[-3.12, -1.62], [-2.08, -1.62], [-3.12, 0.5], [-2.08, 0.5]]) {
    box(g, M.darkWood, 0.09, 0.26, 0.09, [lx, 0.13, lz], { uv: [0.1, 0.3] });
  }
  // Headboard + footboard
  rbox(g, M.darkWood, 1.18, 0.92, 0.07, [X, 0.68, -1.705], { radius: 0.018, uv: [1.2, 0.9] });
  rbox(g, M.darkWood, 1.2, 0.07, 0.1, [X, 1.15, -1.705], { radius: 0.02, uv: [1.2, 0.08] });
  rbox(g, M.darkWood, 1.18, 0.54, 0.06, [X, 0.56, 0.56], { radius: 0.018, uv: [1.2, 0.6] });
  rbox(g, M.darkWood, 1.2, 0.065, 0.09, [X, 0.85, 0.56], { radius: 0.02, uv: [1.2, 0.08] });
  // headboard inset panels
  for (const bx of [-2.86, -2.34]) {
    rbox(g, M.doorWood, 0.42, 0.58, 0.025, [bx, 0.71, -1.667], { radius: 0.01, uv: [0.45, 0.6] });
  }

  // Mattress
  rbox(g, M.sheet, 1.1, 0.22, 2.12, [X, 0.43, -0.56], { radius: 0.075, seg: 4, uv: [1.6, 2.8] });
  // Fitted sheet / soft top sheet fold
  rbox(g, M.sheet, 1.11, 0.03, 0.3, [X, topY + 0.008, -0.96], { radius: 0.014, uv: [1.6, 0.4] });

  // Pillow (slightly squashed, leaning on the headboard)
  const pillow = mesh(new RoundedPillowGeo(0.7, 0.15, 0.4), M.sheet, { pos: [-2.64, 0.6, -1.43], rot: [-0.08, 0.07, 0.02], parent: g });
  pillow.castShadow = true;
  pillow.receiveShadow = true;
  // A second thinner pillow behind it
  mesh(new RoundedPillowGeo(0.68, 0.11, 0.3), M.sheet, { pos: [-2.6, 0.69, -1.58], rot: [-0.32, -0.04, 0], parent: g });

  // Plaid blanket: top sheet, folded edge, drapes over the right side and foot
  rbox(g, M.plaid, 1.16, 0.06, 1.42, [X, topY + 0.04, -0.19], { radius: 0.025, seg: 4, uv: [2.1, 2.5] });
  rbox(g, M.plaid, 0.055, 0.085, 1.42, [X + 0.56, topY + 0.01, -0.19], { radius: 0.026, seg: 4, uv: [0.15, 2.5] });
  rbox(g, M.plaid, 0.04, 0.34, 1.42, [-2.0, 0.43, -0.19], { radius: 0.018, seg: 3, uv: [0.1, 2.5] });
  rbox(g, M.plaid, 1.16, 0.36, 0.045, [X, 0.42, 0.542], { radius: 0.018, seg: 3, uv: [2.1, 0.55] });
  rbox(g, M.plaid, 1.16, 0.06, 0.08, [X, topY + 0.035, 0.51], { radius: 0.025, seg: 3 });
  // rumpled lumps to break up the flat top
  for (const [lx, ly, lz, sx, sy, sz, ry] of [[-2.42, topY + 0.075, -0.35, 0.42, 0.055, 0.3, 0.2], [-2.7, topY + 0.08, -0.02, 0.36, 0.06, 0.24, -0.3], [-2.48, topY + 0.07, 0.22, 0.35, 0.05, 0.2, 0.1]]) {
    const lump = mesh(new THREE.SphereGeometry(1, 20, 12), M.plaid, { pos: [lx, ly, lz], rot: [0, ry, 0], parent: g });
    lump.scale.set(sx, sy, sz);
  }
  // A corner of the blanket left hanging off the side
  rbox(g, M.plaid, 0.045, 0.5, 0.48, [-1.995, 0.33, 0.26], { radius: 0.02, rot: [0.06, 0, -0.04], uv: [0.15, 0.9] });

  // Shoebox peeking out from under the foot of the bed
  const shoebox = new THREE.Group();
  shoebox.position.set(-1.88, 0.0, 0.27);
  shoebox.rotation.y = 0.12;
  g.add(shoebox);
  rbox(shoebox, M.cardboard, 0.32, 0.13, 0.34, [0, 0.066, 0], { radius: 0.012, uv: [1, 1] });
  rbox(shoebox, M.cardboard, 0.335, 0.03, 0.355, [0.005, 0.143, 0], { radius: 0.01, rot: [0, 0.06, 0], uv: [1, 1] });
  mesh(new THREE.PlaneGeometry(0.11, 0.065), new THREE.MeshStandardMaterial({ map: T.makeLabelTexture('FLOPPIES', { width: 256, height: 128, bg: '#d9d1bd', color: '#27221c', font: '700 38px "IBM Plex Mono", monospace', sub: 'v1 — DO NOT OPEN', subColor: '#6b1f1a' }), roughness: 0.9 }), { pos: [0.1, 0.067, 0.172], parent: shoebox, cast: false });
  refs.shoebox = shoebox;

  // Slippers by the bed
  for (const [sx, sz, ry] of [[-1.74, 0.12, 0.35], [-1.68, 0.26, -0.1]]) {
    const slipper = new THREE.Group();
    slipper.position.set(sx, 0, sz);
    slipper.rotation.y = ry;
    g.add(slipper);
    rbox(slipper, std({ color: 0x4a3a33, roughness: 0.97 }), 0.095, 0.045, 0.24, [0, 0.024, 0], { radius: 0.022, seg: 4 });
    rbox(slipper, std({ color: 0x6e5b4d, roughness: 0.98 }), 0.1, 0.055, 0.115, [0, 0.064, -0.055], { radius: 0.04, seg: 4 });
  }
  return g;
}

/** A pillow-like rounded shape with slightly sharper corners than a capsule. */
function RoundedPillowGeo(w, h, d) {
  const geo = new THREE.SphereGeometry(1, 28, 18);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // superellipsoid-ish: pushes the sphere toward a plump rectangle
    const k = 0.58;
    const nx = Math.sign(x) * Math.pow(Math.abs(x), k);
    const ny = Math.sign(y) * Math.pow(Math.abs(y), k);
    const nz = Math.sign(z) * Math.pow(Math.abs(z), k);
    p.setXYZ(i, nx * (w / 2), ny * (h / 2), nz * (d / 2));
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildDresser(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'dresser';
  scene.add(g);
  const topY = 0.955;
  // Carcass + top slab (front faces +X, back against the left wall)
  rbox(g, M.darkWood, 0.62, 0.9, 1.1, [-2.9, 0.49, 1.8], { radius: 0.015, uv: [0.7, 1.2] });
  rbox(g, M.deskWood, 0.66, 0.035, 1.14, [-2.89, 0.9375, 1.8], { radius: 0.012, uv: [0.7, 1.2] });
  for (const [fx, fz] of [[-3.14, 1.3], [-2.66, 1.3], [-3.14, 2.3], [-2.66, 2.3]]) box(g, M.trim, 0.08, 0.08, 0.08, [fx, 0.04, fz]);
  // Four drawers facing +X
  const drawerYs = [0.81, 0.59, 0.36, 0.15];
  drawerYs.forEach((dy, i) => {
    rbox(g, M.deskWood, 0.03, 0.19, 0.98, [-2.575, dy, 1.8], { radius: 0.01, uv: [0.2, 1.05] });
    for (const kz of [1.63, 1.97]) {
      cylinder(g, M.brassDark, 0.028, 0.028, 0.008, [-2.557, dy, kz], { rot: [0, 0, Math.PI / 2], radial: 16 });
      mesh(new THREE.SphereGeometry(0.018, 14, 10), M.brass, { pos: [-2.535, dy, kz], parent: g });
    }
    if (i === 0) mesh(new THREE.PlaneGeometry(0.1, 0.035), new THREE.MeshBasicMaterial({ map: T.makeLabelTexture('PRIVATE', { width: 256, height: 96, bg: '#d8cfb8', color: '#3a3025', font: '700 46px "IBM Plex Mono", monospace' }), toneMapped: true }), { pos: [-2.558, dy + 0.035, 1.8], rot: [0, Math.PI / 2, 0], parent: g, cast: false });
  });

  // ── Alarm clock ────────────────────────────────────────────────────────────
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 128;
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  clockTex.anisotropy = 8;
  drawClockCanvas(clockCanvas, { unlocked: false, colonOn: true });
  clockTex.needsUpdate = true;
  const clock = new THREE.Group();
  clock.name = 'alarm-clock';
  clock.position.set(-2.735, topY, 2.11);
  clock.rotation.y = Math.PI / 2;
  g.add(clock);
  // wedge-shaped body: back taller, front sloping
  rbox(clock, std({ color: 0x201a16, roughness: 0.55, metalness: 0.05 }), 0.26, 0.12, 0.085, [0, 0.06, -0.006], { radius: 0.018 });
  rbox(clock, std({ color: 0x15110f, roughness: 0.42 }), 0.225, 0.1, 0.018, [0, 0.06, 0.036], { radius: 0.01 });
  mesh(new THREE.PlaneGeometry(0.205, 0.102), new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false }), { pos: [0, 0.06, 0.0465], parent: clock, cast: false });
  for (const bx of [-0.075, 0, 0.075]) rbox(clock, M.plasticDark, 0.045, 0.014, 0.025, [bx, 0.126, 0.005], { radius: 0.005 });
  for (const fx of [-0.1, 0.1]) cylinder(clock, M.rubber, 0.016, 0.016, 0.015, [fx, 0.008, 0.02], { rot: [0, 0, Math.PI / 2], radial: 10 });
  // soft red glow plate around the display
  const clockGlow = new THREE.PointLight(0xff4b2a, 0.35, 0.65, 2);
  clockGlow.position.set(-2.56, topY + 0.06, 2.11);
  g.add(clockGlow);
  refs.clockCanvas = clockCanvas;
  refs.clockTex = clockTex;
  refs.clockGlow = clockGlow;

  // ── Answering machine ──────────────────────────────────────────────────────
  const vm = new THREE.Group();
  vm.name = 'answering-machine';
  vm.position.set(-2.72, topY, 1.47);
  vm.rotation.y = Math.PI / 2;
  g.add(vm);
  const vmShell = std({ color: 0x272523, roughness: 0.5, metalness: 0.04 });
  rbox(vm, vmShell, 0.35, 0.078, 0.22, [0, 0.039, 0], { radius: 0.016, seg: 4 });
  // sloped top front panel
  rbox(vm, std({ color: 0x34312e, roughness: 0.46 }), 0.335, 0.016, 0.085, [0, 0.082, 0.063], { radius: 0.006, rot: [0.16, 0, 0] });
  // handset resting on the back
  rbox(vm, std({ color: 0x1d1b1a, roughness: 0.42 }), 0.29, 0.038, 0.07, [0, 0.102, -0.055], { radius: 0.016, seg: 4 });
  for (const hx of [-0.115, 0.115]) rbox(vm, std({ color: 0x181615, roughness: 0.5 }), 0.062, 0.04, 0.076, [hx, 0.088, -0.055], { radius: 0.014, seg: 4 });
  // cassette window + reels (reels spin while the tape plays)
  rbox(vm, std({ color: 0x0d0d0e, roughness: 0.2, metalness: 0.1 }), 0.145, 0.008, 0.062, [0.045, 0.089, 0.047], { radius: 0.008, rot: [0.16, 0, 0] });
  const reelMat = std({ color: 0xc7bda6, roughness: 0.55 });
  const mkReel = (x) => {
    const r = new THREE.Group();
    r.position.set(x, 0.095, 0.047);
    r.rotation.x = 0.16;
    vm.add(r);
    const wheel = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20), reelMat, { parent: r, cast: false });
    const hub = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 12), M.plasticDark, { parent: r, cast: false });
    const spoke = box(r, M.plasticDark, 0.04, 0.008, 0.004, [0, 0.001, 0], { cast: false });
    void wheel; void hub; void spoke;
    return r;
  };
  refs.reelA = mkReel(0.008);
  refs.reelB = mkReel(0.082);
  // buttons + LED
  for (let i = 0; i < 4; i++) rbox(vm, std({ color: i === 0 ? 0x7e2d26 : 0x4d4843, roughness: 0.5 }), 0.032, 0.012, 0.02, [-0.13 + i * 0.043, 0.089, 0.094 + i * 0.001], { radius: 0.004, cast: false });
  const vmLedMat = std({ color: 0x2a0703, emissive: 0xff321c, emissiveIntensity: 1.0, roughness: 0.3 });
  mesh(new THREE.SphereGeometry(0.008, 10, 8), vmLedMat, { pos: [0.13, 0.09, 0.094], parent: vm, cast: false });
  // speaker grille
  for (let i = 0; i < 5; i++) box(vm, M.plasticDark, 0.085, 0.003, 0.004, [-0.105, 0.031 + i * 0.007, 0.111], { cast: false });
  mesh(new THREE.PlaneGeometry(0.085, 0.03), new THREE.MeshStandardMaterial({ map: T.makeLabelTexture('MESSAGE', { width: 256, height: 80, bg: 'transparent', color: '#d8cdb6', font: '700 40px "IBM Plex Mono", monospace' }), transparent: true, roughness: 0.7 }), { pos: [0.085, 0.043, 0.1115], parent: vm, cast: false });
  refs.voicemailLedMat = vmLedMat;

  // Photo frame on the dresser
  const pf = new THREE.Group();
  pf.position.set(-2.8, topY, 1.78);
  pf.rotation.y = Math.PI / 2;
  g.add(pf);
  rbox(pf, M.darkWood, 0.14, 0.18, 0.02, [0, 0.09, 0], { radius: 0.006, rot: [-0.14, 0, 0] });
  mesh(new THREE.PlaneGeometry(0.105, 0.14), new THREE.MeshStandardMaterial({ map: T.makePolaroidTexture('ghost'), roughness: 0.7 }), { pos: [0, 0.09, 0.015], rot: [-0.14, 0, 0], parent: pf, cast: false });
  box(pf, M.darkWood, 0.02, 0.03, 0.09, [0, 0.015, -0.045], { rot: [-0.14, 0, 0] });

  // Half-dead snake plant in a chipped pot
  const pot = new THREE.Group();
  pot.position.set(-2.93, topY, 2.27);
  g.add(pot);
  const potMat = std({ color: 0x8a5a3f, roughness: 0.86, bumpMap: T.makeNoiseBump(), bumpScale: 0.012 });
  mesh(new THREE.CylinderGeometry(0.055, 0.043, 0.11, 20, 1, true), potMat, { pos: [0, 0.055, 0], parent: pot });
  mesh(new THREE.CircleGeometry(0.043, 20), potMat, { pos: [0, 0.002, 0], rot: [-Math.PI / 2, 0, 0], parent: pot });
  mesh(new THREE.CircleGeometry(0.054, 20), std({ color: 0x1e1610, roughness: 1 }), { pos: [0, 0.098, 0], rot: [-Math.PI / 2, 0, 0], parent: pot, cast: false });
  const leafMat = std({ color: 0x2f4a32, roughness: 0.8 });
  for (const [lx, lz, rx, rz, h] of [[0, 0, 0.05, 0.02, 0.3], [0.02, 0.01, 0.15, -0.2, 0.25], [-0.02, -0.01, -0.1, 0.3, 0.27], [0.01, -0.02, 0.2, 0.1, 0.2], [-0.015, 0.015, -0.2, -0.25, 0.22]]) {
    const leaf = mesh(new THREE.ConeGeometry(0.022, h, 5), leafMat, { pos: [lx, 0.1 + h * 0.42, lz], rot: [rx, 0.3, rz], parent: pot });
    leaf.scale.set(1, 1, 0.35);
  }
  return g;
}

export function buildWardrobe(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'wardrobe';
  scene.add(g);
  // body against the right wall, doors facing -X
  rbox(g, M.wardrobeWood, 0.64, 2.06, 1.08, [2.86, 1.03, 1.88], { radius: 0.015, uv: [0.7, 2.2] });
  rbox(g, M.wardrobeWood, 0.7, 0.08, 1.14, [2.84, 2.1, 1.88], { radius: 0.02, uv: [0.7, 0.1] });
  box(g, M.trim, 0.68, 0.08, 1.1, [2.85, 0.04, 1.88]);
  // doors
  for (const dz of [1.61, 2.15]) {
    rbox(g, M.doorWood, 0.035, 1.92, 0.5, [2.535, 1.05, dz], { radius: 0.012, uv: [0.55, 2.0] });
    rbox(g, M.wardrobeWood, 0.014, 1.64, 0.34, [2.515, 1.05, dz], { radius: 0.01, uv: [0.38, 1.75] });
  }
  // mirror inset on the near door
  mesh(new THREE.PlaneGeometry(0.27, 0.72), M.mirror, { pos: [2.506, 1.5, 2.15], rot: [0, -Math.PI / 2, 0], parent: g, cast: false, receive: false });
  rbox(g, M.brass, 0.02, 0.8, 0.04, [2.502, 1.5, 2.0], { radius: 0.008 });
  rbox(g, M.brass, 0.02, 0.8, 0.04, [2.502, 1.5, 2.3], { radius: 0.008 });
  rbox(g, M.brass, 0.02, 0.04, 0.3, [2.502, 1.9, 2.15], { radius: 0.008 });
  rbox(g, M.brass, 0.02, 0.04, 0.3, [2.502, 1.1, 2.15], { radius: 0.008 });
  // handles
  for (const hz of [1.88, 1.9]) {
    cylinder(g, M.brassDark, 0.02, 0.02, 0.012, [2.5, 1.04, hz], { rot: [0, 0, Math.PI / 2], radial: 12 });
    mesh(new THREE.SphereGeometry(0.024, 14, 10), M.brass, { pos: [2.48, 1.04, hz], parent: g });
  }
  // a scarf caught in the door
  rbox(g, std({ color: 0x6a2a2d, roughness: 0.95 }), 0.03, 0.5, 0.07, [2.51, 0.84, 1.87], { radius: 0.014, rot: [0.1, 0, 0.05] });
  return g;
}

export function buildClutter(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'clutter';
  scene.add(g);

  // Backpack slumped by the foot of the bed
  const bp = new THREE.Group();
  bp.position.set(-1.58, 0.0, 0.93);
  bp.rotation.y = 0.55;
  g.add(bp);
  rbox(bp, M.fabricDark, 0.34, 0.42, 0.19, [0, 0.22, 0], { radius: 0.075, seg: 5, rot: [-0.1, 0, 0.04] });
  rbox(bp, M.fabricNavy, 0.26, 0.2, 0.075, [0, 0.15, 0.112], { radius: 0.045, seg: 4, rot: [-0.12, 0, 0.04] });
  rbox(bp, M.fabricNavy, 0.28, 0.05, 0.2, [0, 0.43, -0.01], { radius: 0.03, rot: [-0.1, 0, 0.04] });
  const strapMat = M.rubber;
  rbox(bp, strapMat, 0.04, 0.42, 0.02, [-0.11, 0.24, -0.11], { radius: 0.01, rot: [-0.15, 0, 0.08] });
  rbox(bp, strapMat, 0.04, 0.42, 0.02, [0.11, 0.24, -0.11], { radius: 0.01, rot: [-0.15, 0, -0.05] });
  box(bp, M.brassDark, 0.04, 0.025, 0.02, [0, 0.24, 0.153], { rot: [-0.12, 0, 0], cast: false });

  // Discarded clothes
  for (const [x, z, sx, sy, sz, ry, mat] of [[-1.25, 1.25, 0.3, 0.045, 0.24, 0.4, M.fabricOlive], [-1.42, 1.48, 0.25, 0.035, 0.2, -0.5, M.fabricNavy], [-1.06, 1.52, 0.2, 0.03, 0.16, 0.2, M.fabricDark]]) {
    const lump = mesh(new THREE.SphereGeometry(1, 20, 12), mat, { pos: [x, sy, z], rot: [0, ry, 0], parent: g });
    lump.scale.set(sx, sy, sz);
    lump.receiveShadow = true;
  }

  // Wire-mesh waste basket with crumpled paper
  const bin = new THREE.Group();
  bin.position.set(0.38, 0.0, -2.48);
  g.add(bin);
  const binMat = M.darkMetal.clone();
  binMat.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 20, 1, true), binMat, { pos: [0, 0.16, 0], parent: bin });
  mesh(new THREE.CircleGeometry(0.11, 20), binMat, { pos: [0, 0.006, 0], rot: [-Math.PI / 2, 0, 0], parent: bin });
  mesh(new THREE.TorusGeometry(0.14, 0.007, 8, 24), binMat, { pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0], parent: bin });
  const paperMat = std({ color: 0xc9c1ab, roughness: 0.96, flatShading: true });
  const ballGeo = new THREE.IcosahedronGeometry(0.042, 1);
  for (const [px, py, pz, s] of [[0.02, 0.26, 0.01, 1], [-0.05, 0.22, -0.03, 0.85], [0.05, 0.2, -0.04, 0.9], [-0.01, 0.31, -0.02, 0.7]]) {
    const ball = mesh(ballGeo, paperMat, { pos: [px, py, pz], parent: bin });
    ball.scale.set(s, s * 0.9, s);
    ball.rotation.set(px * 20, py * 12, pz * 9);
  }
  // paper balls that missed
  for (const [x, z, r] of [[0.18, -2.25, 0.4], [0.62, -2.28, 1.2], [0.22, -2.8, 2.1]]) {
    const b = mesh(ballGeo, paperMat, { pos: [x, 0.042, z], parent: g });
    b.scale.set(1.05, 0.9, 1);
    b.rotation.set(r, r * 2, r);
  }

  // Soft contact shadows ground the big furniture even where lamps do not reach.
  const softTex = T.makeSoftShadowTexture();
  const shadowMat = (opacity) => new THREE.MeshBasicMaterial({ map: softTex, transparent: true, opacity, depthWrite: false, color: 0x000000 });
  blobShadow(g, shadowMat(0.62), 2.1, 3.0, -2.55, -0.55, 0.62, 0.011);
  blobShadow(g, shadowMat(0.58), 3.0, 1.3, 1.85, -2.38, 0.58, 0.011);
  blobShadow(g, shadowMat(0.55), 1.35, 1.9, -2.72, 1.8, 0.55, 0.011);
  blobShadow(g, shadowMat(0.6), 1.45, 1.8, 2.72, 1.88, 0.6, 0.011);
  blobShadow(g, shadowMat(0.5), 0.9, 0.9, 1.72, -1.36, 0.5, 0.012);
  blobShadow(g, shadowMat(0.42), 0.65, 0.6, -1.58, 0.93, 0.42, 0.012);
  blobShadow(g, shadowMat(0.45), 0.42, 0.42, 0.38, -2.48, 0.45, 0.012);
  return g;
}
