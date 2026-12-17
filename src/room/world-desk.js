// The heart of Room 404: the desk, the beige tower, the HAZIQVISION CRT, the
// desk lamp, the interactive top drawer and the chair pushed back from it.
import * as THREE from 'three';
import * as T from './textures.js';
import { cable, cylinder, mesh, plane, rbox, std, box, scaleUV, rboxGeo } from './utils.js';

export function buildDesk(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'desk';
  scene.add(g);

  // ── Desk carcass ───────────────────────────────────────────────────────────
  // Top surface is at y = 0.7625; x spans 0.63..2.97, z spans -2.79..-2.01.
  rbox(g, M.deskWood, 2.34, 0.055, 0.78, [1.80, 0.735, -2.40], { radius: 0.018, uv: [2.2, 0.75] });
  box(g, M.deskWood, 2.2, 0.1, 0.04, [1.78, 0.655, -2.04], { uv: [2, 0.1] });
  for (const lx of [0.69, 2.91, 2.5]) {
    for (const lz of [-2.73, -2.09]) {
      if (lx === 2.5 && lx > 2.4) continue; // pedestal carries the right front
      box(g, M.deskWood, 0.065, 0.71, 0.065, [lx, 0.355, lz], { uv: [0.08, 0.8] });
    }
  }
  // Pedestal: x 2.47..2.93, y 0.08..0.71, z -2.75..-2.11.
  rbox(g, M.darkWood, 0.46, 0.63, 0.64, [2.70, 0.395, -2.43], { radius: 0.012, uv: [0.5, 0.7] });
  box(g, M.darkWood, 0.46, 0.07, 0.05, [2.70, 0.035, -2.42], { uv: [0.5, 0.07] });
  // two fixed lower drawer fronts
  for (const [fy, i] of [[0.43, 1], [0.24, 2]]) {
    rbox(g, M.deskWood, 0.41, 0.17, 0.028, [2.70, fy, -2.10], { radius: 0.01, uv: [0.45, 0.2] });
    cylinder(g, M.brass, 0.019, 0.019, 0.03, [2.70, fy, -2.078], { rot: [Math.PI / 2, 0, 0], radial: 16 });
    cylinder(g, M.brassDark, 0.03, 0.03, 0.008, [2.70, fy, -2.084], { rot: [Math.PI / 2, 0, 0], radial: 16 });
  }

  // ── Interactive top drawer (local origin = centre of its closed front) ──────
  const drawer = new THREE.Group();
  drawer.position.set(2.70, 0.62, -2.094);
  g.add(drawer);
  const drawerWood = M.deskWood;
  rbox(drawer, drawerWood, 0.41, 0.17, 0.028, [0, 0, 0.012], { radius: 0.01, uv: [0.45, 0.2] });
  const trayMat = M.darkWood.clone();
  trayMat.color = new THREE.Color(0xb5a08a);
  box(drawer, trayMat, 0.38, 0.012, 0.5, [0, -0.07, -0.25]);
  box(drawer, trayMat, 0.014, 0.1, 0.5, [-0.19, -0.025, -0.25]);
  box(drawer, trayMat, 0.014, 0.1, 0.5, [0.19, -0.025, -0.25]);
  box(drawer, trayMat, 0.38, 0.11, 0.014, [0, -0.015, -0.5]);
  // brass pull
  cylinder(drawer, M.brassDark, 0.031, 0.031, 0.008, [0, 0, 0.032], { rot: [Math.PI / 2, 0, 0], radial: 18 });
  cylinder(drawer, M.brass, 0.019, 0.019, 0.032, [0, 0, 0.048], { rot: [Math.PI / 2, 0, 0], radial: 18 });
  mesh(new THREE.SphereGeometry(0.022, 16, 12), M.brass, { pos: [0, 0, 0.066], parent: drawer });
  // the folded note that slides out with the drawer
  const noteMat = new THREE.MeshStandardMaterial({ map: T.makeDrawerNoteTexture(), roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  const note = mesh(new THREE.PlaneGeometry(0.27, 0.34), noteMat, { pos: [0.005, -0.059, -0.21], rot: [-Math.PI / 2, 0, 0.14], parent: drawer, cast: false, receive: true });
  note.name = 'drawer-note';
  refs.drawer = drawer;
  refs.drawerNote = note;

  // ── Desk lamp (left end, arm reaching over the desk) ───────────────────────
  const lamp = new THREE.Group();
  lamp.name = 'desk-lamp';
  g.add(lamp);
  const lampBaseX = 0.86, lampBaseZ = -2.63, topY = 0.7625;
  cylinder(lamp, M.darkMetal, 0.09, 0.105, 0.026, [lampBaseX, topY + 0.013, lampBaseZ], { radial: 24 });
  cylinder(lamp, M.brassDark, 0.045, 0.055, 0.035, [lampBaseX, topY + 0.04, lampBaseZ], { radial: 18 });
  const armMat = M.brassDark;
  const lowerArm = new THREE.Vector3(lampBaseX, topY + 0.06, lampBaseZ);
  const elbow = new THREE.Vector3(lampBaseX - 0.045, topY + 0.39, lampBaseZ - 0.02);
  const wrist = new THREE.Vector3(lampBaseX + 0.22, topY + 0.48, lampBaseZ + 0.2);
  const seg = (a, b, r = 0.011) => {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const m = cylinder(lamp, armMat, r, r, len, [mid.x, mid.y, mid.z], { radial: 10 });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  };
  seg(lowerArm, elbow, 0.012);
  seg(elbow, wrist, 0.011);
  for (const p of [elbow, wrist]) mesh(new THREE.SphereGeometry(0.019, 12, 10), M.brass, { pos: [p.x, p.y, p.z], parent: lamp });
  // shade: open cone hanging from the wrist, pointing down and slightly toward the screen
  const shadePos = new THREE.Vector3(wrist.x + 0.03, wrist.y - 0.055, wrist.z + 0.075);
  const shadeGeo = new THREE.ConeGeometry(0.125, 0.14, 28, 1, true);
  const shadeMat = std({ color: 0x243a32, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide, bumpMap: T.makeNoiseBump(), bumpScale: 0.008 });
  const shade = mesh(shadeGeo, shadeMat, { pos: [shadePos.x, shadePos.y, shadePos.z], rot: [0.42, 0, 0.28], parent: lamp });
  const rim = mesh(new THREE.TorusGeometry(0.124, 0.007, 8, 30), M.brass, { pos: [shadePos.x, shadePos.y - 0.07, shadePos.z], rot: [Math.PI / 2 + 0.42, 0, 0.28], parent: lamp });
  rim.castShadow = false;
  const bulbMat = std({ color: 0xfff0cc, emissive: 0xffb45e, emissiveIntensity: 4.2, roughness: 0.3 });
  mesh(new THREE.SphereGeometry(0.04, 16, 12), bulbMat, { pos: [shadePos.x, shadePos.y - 0.045, shadePos.z + 0.012], parent: lamp, cast: false });
  cylinder(lamp, M.brassDark, 0.022, 0.03, 0.05, [wrist.x, wrist.y - 0.02, wrist.z + 0.025], { rot: [0.42, 0, 0.28], radial: 12 });
  refs.lampBulbMat = bulbMat;
  refs.lampShadePos = shadePos.clone();
  // lamp cord
  cable(g, M.rubber, [[lampBaseX - 0.09, topY + 0.02, lampBaseZ], [lampBaseX - 0.17, topY + 0.014, lampBaseZ + 0.1], [lampBaseX - 0.14, topY + 0.012, lampBaseZ + 0.24], [lampBaseX - 0.19, topY - 0.1, lampBaseZ + 0.3]], 0.006, 20);

  // ── Clutter on the desk ────────────────────────────────────────────────────
  // Stack of books under the lamp arm
  const bookCols = [0x5e2b27, 0x20364a, 0x70603b, 0x2a3e33];
  [[1.03, 0.017, -2.44, 0.24, 0.034, 0.17, 0.06], [1.02, 0.05, -2.45, 0.22, 0.03, 0.16, -0.1], [1.05, 0.081, -2.44, 0.2, 0.032, 0.145, 0.04]].forEach(([bx, by, bz, bw, bh, bd, ry], i) => {
    rbox(g, std({ color: bookCols[i], roughness: 0.82 }), bw, bh, bd, [bx, topY + by, bz], { radius: 0.006, rot: [0, ry, 0] });
    box(g, M.paper, bw - 0.02, bh - 0.014, bd + 0.002, [bx + 0.006, topY + by, bz], { rot: [0, ry, 0], cast: false });
  });
  // Spilled floppy disks by the keyboard
  for (const [fx, fz, ry, col] of [[1.02, -2.115, 0.3, 0x26354a], [1.08, -2.075, -0.18, 0xa3452f], [0.99, -2.07, 0.62, 0x2a2a2a]]) {
    rbox(g, std({ color: col, roughness: 0.55 }), 0.09, 0.008, 0.094, [fx, topY + 0.006, fz], { radius: 0.003, rot: [0, ry, 0] });
    box(g, M.steel, 0.055, 0.002, 0.036, [fx, topY + 0.011, fz - 0.018], { rot: [0, ry, 0], cast: false });
    box(g, M.paper, 0.045, 0.002, 0.03, [fx, topY + 0.012, fz + 0.024], { rot: [0, ry, 0], cast: false });
  }
  // Cassette tape
  const cassette = rbox(g, std({ color: 0x1f1d1b, roughness: 0.5 }), 0.105, 0.015, 0.068, [2.22, topY + 0.009, -2.14], { radius: 0.005, rot: [0, -0.35, 0] });
  box(g, std({ color: 0xd8cfb6, roughness: 0.85 }), 0.085, 0.002, 0.042, [2.22, topY + 0.018, -2.14], { rot: [0, -0.35, 0], cast: false });
  for (const dx of [-0.022, 0.022]) {
    cylinder(g, M.plasticDark, 0.011, 0.011, 0.003, [2.22 + dx * Math.cos(-0.35), topY + 0.02, -2.14 + dx * Math.sin(-0.35)], { radial: 14, cast: false });
  }
  // Mug + pencils
  const mug = new THREE.Group();
  mug.position.set(2.25, topY, -2.35);
  g.add(mug);
  const mugBody = mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.108, 24, 1, true), M.ceramic, { pos: [0, 0.054, 0], parent: mug });
  const mugInner = mesh(new THREE.CylinderGeometry(0.044, 0.039, 0.104, 24, 1, true), M.ceramic, { pos: [0, 0.055, 0], parent: mug });
  mugInner.material = M.ceramic.clone();
  mugInner.material.side = THREE.BackSide;
  mesh(new THREE.CircleGeometry(0.039, 24), M.ceramic, { pos: [0, 0.003, 0], rot: [-Math.PI / 2, 0, 0], parent: mug });
  mesh(new THREE.CircleGeometry(0.04, 24), std({ color: 0x1a0f08, roughness: 0.18 }), { pos: [0, 0.086, 0], rot: [-Math.PI / 2, 0, 0], parent: mug, cast: false });
  const handle = mesh(new THREE.TorusGeometry(0.03, 0.009, 10, 18, Math.PI * 1.25), M.ceramic, { pos: [0.048, 0.055, 0], rot: [0, 0, -0.6], parent: mug });
  handle.scale.set(1, 1.05, 1);
  void mugBody;
  for (const [px, pz, rx, rz, col] of [[0.01, 0.005, 0.14, 0.1, 0xd4a83a], [-0.014, -0.004, -0.16, -0.12, 0x3d6b8f], [0.0, 0.011, 0.09, -0.18, 0xb6433a]]) {
    const pencil = cylinder(mug, std({ color: col, roughness: 0.6 }), 0.005, 0.005, 0.17, [px, 0.15, pz], { radial: 8 });
    pencil.rotation.set(rx, 0, rz);
    mesh(new THREE.ConeGeometry(0.005, 0.02, 8), std({ color: 0xd9c39a, roughness: 0.9 }), { pos: [px - Math.sin(rz) * 0.095, 0.235, pz + Math.sin(rx) * 0.09], rot: [rx, 0, rz], parent: mug, cast: false });
  }
  // Framed photo at the back of the desk
  const frame = new THREE.Group();
  frame.position.set(2.15, topY, -2.66);
  frame.rotation.y = -0.22;
  g.add(frame);
  rbox(frame, M.darkWood, 0.15, 0.19, 0.022, [0, 0.095, 0], { radius: 0.006, rot: [-0.12, 0, 0] });
  mesh(new THREE.PlaneGeometry(0.11, 0.145), new THREE.MeshStandardMaterial({ map: T.makePolaroidTexture('ghost'), roughness: 0.7, emissive: 0x11151b, emissiveIntensity: 0.25 }), { pos: [0, 0.097, 0.014], rot: [-0.12, 0, 0], parent: frame, cast: false });
  box(frame, M.darkWood, 0.02, 0.03, 0.12, [0, 0.02, -0.055], { rot: [-0.12, 0, 0] });

  // ── HAZIQVISION 17" CRT ────────────────────────────────────────────────────
  const crt = new THREE.Group();
  crt.name = 'crt';
  crt.position.set(1.50, topY, -2.36);
  crt.rotation.y = 0.035;
  g.add(crt);
  // pedestal base + neck
  rbox(crt, M.plasticBeige, 0.38, 0.035, 0.27, [0, 0.0175, -0.02], { radius: 0.015 });
  rbox(crt, M.plasticBeigeDark, 0.26, 0.035, 0.22, [0, 0.05, -0.04], { radius: 0.012 });
  // main front shell
  rbox(crt, M.plasticBeige, 0.57, 0.46, 0.42, [0, 0.31, -0.16], { radius: 0.045, seg: 4 });
  // tapered rear housing
  rbox(crt, M.plasticBeigeDark, 0.4, 0.34, 0.3, [0, 0.32, -0.49], { radius: 0.06, seg: 4 });
  rbox(crt, M.plasticBeigeDark, 0.27, 0.22, 0.1, [0, 0.32, -0.66], { radius: 0.04 });
  // vent slats on top
  for (let i = 0; i < 7; i++) {
    box(crt, M.bezelDark, 0.3, 0.006, 0.016, [0, 0.541, -0.33 - i * 0.028], { cast: false });
  }
  // bezel recess + inner black frame
  rbox(crt, M.bezelDark, 0.505, 0.395, 0.012, [0, 0.33, 0.048], { radius: 0.028 });
  // screen canvas texture
  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = 512;
  crtCanvas.height = 384;
  const crtTex = new THREE.CanvasTexture(crtCanvas);
  crtTex.colorSpace = THREE.SRGBColorSpace;
  crtTex.anisotropy = 8;
  const crtScreenMat = new THREE.MeshBasicMaterial({ map: crtTex, toneMapped: false });
  const screen = mesh(new THREE.PlaneGeometry(0.45, 0.3375), crtScreenMat, { pos: [0, 0.33, 0.0545], parent: crt, cast: false, receive: false });
  screen.name = 'crt-screen';
  refs.crtCanvas = crtCanvas;
  refs.crtTex = crtTex;
  refs.crtScreenMat = crtScreenMat;
  refs.crt = crt;
  // brand badge, power button, LEDs, knobs
  const badgeMat = new THREE.MeshBasicMaterial({ map: T.makeLabelTexture('HAZIQVISION', { width: 512, height: 96, bg: 'transparent', color: '#4a4438', font: '700 54px "IBM Plex Mono", monospace' }), transparent: true, toneMapped: true });
  mesh(new THREE.PlaneGeometry(0.16, 0.03), badgeMat, { pos: [-0.03, 0.118, 0.0538], parent: crt, cast: false });
  rbox(crt, M.plasticDark, 0.032, 0.022, 0.008, [0.185, 0.112, 0.052], { radius: 0.004 });
  const ledMat = std({ color: 0x0b2a10, emissive: 0x3dff6a, emissiveIntensity: 3.2, roughness: 0.3 });
  mesh(new THREE.SphereGeometry(0.0075, 10, 8), ledMat, { pos: [0.228, 0.112, 0.054], parent: crt, cast: false });
  rbox(crt, M.plasticDark, 0.022, 0.022, 0.01, [0.15, 0.112, 0.051], { radius: 0.005, rot: [0, 0, Math.PI / 4] });
  for (const kx of [0.09, 0.125]) cylinder(crt, M.plasticBeigeDark, 0.012, 0.012, 0.018, [kx, 0.112, 0.056], { rot: [Math.PI / 2, 0, 0], radial: 14 });
  // sticky note stuck on the top-left of the bezel
  const stickySmall = new THREE.MeshStandardMaterial({ map: T.makeLabelTexture("DON'T\nLOOK BACK", { width: 256, height: 256, bg: '#d9c36b', color: '#2a241b', font: 'italic 700 40px "IBM Plex Mono", monospace' }), roughness: 0.9 });
  mesh(new THREE.PlaneGeometry(0.085, 0.085), stickySmall, { pos: [-0.2, 0.485, 0.0535], rot: [0, 0, 0.08], parent: crt, cast: false });
  // cables from the monitor
  cable(g, M.rubber, [[1.58, topY + 0.3, -2.92], [1.75, topY + 0.15, -2.86], [2.1, topY + 0.06, -2.74], [2.34, topY + 0.12, -2.6], [2.42, topY + 0.2, -2.5]], 0.008, 24);
  cable(g, M.rubber, [[1.47, topY + 0.31, -2.92], [1.32, topY + 0.14, -2.85], [1.08, topY + 0.025, -2.8], [0.75, topY + 0.025, -2.78]], 0.007, 24);

  // CRT glow light spills onto the keyboard, desk and wall behind.
  const crtLight = new THREE.PointLight(0x86c8ff, 1.6, 3.4, 2);
  crtLight.position.set(1.48, topY + 0.34, -2.02);
  g.add(crtLight);
  refs.crtLight = crtLight;

  // ── PC tower ───────────────────────────────────────────────────────────────
  const tower = new THREE.Group();
  tower.name = 'tower';
  tower.position.set(2.52, topY, -2.46);
  tower.rotation.y = 0.03;
  g.add(tower);
  rbox(tower, M.plasticBeige, 0.24, 0.45, 0.44, [0, 0.225, 0], { radius: 0.018, seg: 4 });
  box(tower, M.plasticBeigeDark, 0.205, 0.39, 0.012, [0, 0.225, 0.222]);
  // drive bays
  for (const by of [0.365, 0.31]) {
    rbox(tower, M.plasticDark, 0.178, 0.042, 0.018, [0, by, 0.231], { radius: 0.005 });
    box(tower, M.plasticBeigeDark, 0.17, 0.012, 0.006, [0, by, 0.242], { cast: false });
    rbox(tower, M.plasticBeige, 0.02, 0.01, 0.008, [0.06, by - 0.012, 0.245], { radius: 0.003, cast: false });
  }
  // floppy drive
  rbox(tower, M.plasticBeige, 0.178, 0.038, 0.018, [0, 0.252, 0.231], { radius: 0.005 });
  box(tower, M.plasticDark, 0.145, 0.009, 0.006, [0, 0.252, 0.242], { cast: false });
  rbox(tower, M.plasticDark, 0.03, 0.012, 0.012, [-0.06, 0.238, 0.243], { radius: 0.003, cast: false });
  // power button + LEDs
  cylinder(tower, M.plasticBeige, 0.015, 0.015, 0.012, [0.06, 0.185, 0.232], { rot: [Math.PI / 2, 0, 0], radial: 18 });
  const towerLedMat = std({ color: 0x0b2a10, emissive: 0x4dff72, emissiveIntensity: 3.5, roughness: 0.3 });
  mesh(new THREE.SphereGeometry(0.0065, 10, 8), towerLedMat, { pos: [-0.045, 0.19, 0.233], parent: tower, cast: false });
  const hddLedMat = std({ color: 0x2b1504, emissive: 0xff8a2a, emissiveIntensity: 1.2, roughness: 0.3 });
  mesh(new THREE.SphereGeometry(0.0065, 10, 8), hddLedMat, { pos: [-0.075, 0.19, 0.233], parent: tower, cast: false });
  refs.hddLedMat = hddLedMat;
  // floppy slot grille lines
  for (let i = 0; i < 5; i++) box(tower, M.plasticDark, 0.17, 0.006, 0.004, [0, 0.1 - i * 0.016, 0.231], { cast: false });
  mesh(new THREE.PlaneGeometry(0.12, 0.028), new THREE.MeshBasicMaterial({ map: T.makeLabelTexture('HAZIQ 404', { width: 384, height: 96, bg: 'transparent', color: '#51493a', font: '700 52px "IBM Plex Mono", monospace' }), transparent: true }), { pos: [0, 0.035, 0.229], parent: tower, cast: false });
  // tower feet
  for (const [fx, fz] of [[-0.08, -0.17], [0.08, -0.17], [-0.08, 0.17], [0.08, 0.17]]) cylinder(tower, M.plasticDark, 0.02, 0.02, 0.014, [fx, -0.007, fz], { radial: 10 });

  // ── Keyboard, mouse, mousepad ──────────────────────────────────────────────
  const kb = new THREE.Group();
  kb.name = 'keyboard';
  kb.position.set(1.50, topY, -2.13);
  kb.rotation.y = 0.045;
  g.add(kb);
  rbox(kb, M.plasticBeige, 0.46, 0.021, 0.165, [0, 0.0105, 0], { radius: 0.008 });
  const kbTex = T.makeKeyboardTexture();
  const kbMat = new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.62, metalness: 0.02, bumpMap: T.makeNoiseBump(), bumpScale: 0.004 });
  mesh(new THREE.PlaneGeometry(0.445, 0.148), kbMat, { pos: [0, 0.0216, 0.002], rot: [-Math.PI / 2, 0, 0], parent: kb, cast: false, receive: true });
  // raised top edge bar and rubber feet
  rbox(kb, M.plasticBeigeDark, 0.45, 0.012, 0.014, [0, 0.017, -0.079], { radius: 0.004 });
  cable(g, M.rubber, [[1.72, topY + 0.014, -2.16], [1.86, topY + 0.012, -2.25], [2.2, topY + 0.03, -2.34], [2.42, topY + 0.1, -2.38], [2.49, topY + 0.2, -2.42]], 0.0055, 24);
  // mousepad
  rbox(g, std({ color: 0x1a2433, roughness: 0.92 }), 0.3, 0.005, 0.24, [2.02, topY + 0.003, -2.135], { radius: 0.005, rot: [0, -0.04, 0] });
  box(g, std({ color: 0x7c2f26, roughness: 0.92 }), 0.27, 0.002, 0.012, [2.02, topY + 0.0065, -2.04], { rot: [0, -0.04, 0], cast: false });
  // mouse: squashed sphere + buttons seam
  const mouse = new THREE.Group();
  mouse.position.set(2.01, topY + 0.008, -2.14);
  mouse.rotation.y = -0.08;
  g.add(mouse);
  const mouseBody = mesh(new THREE.SphereGeometry(0.055, 24, 16), M.plasticBeige, { parent: mouse });
  mouseBody.scale.set(0.95, 0.62, 1.55);
  mouseBody.position.y = 0.03;
  box(mouse, M.plasticDark, 0.003, 0.003, 0.055, [0, 0.062, -0.035], { rot: [-0.1, 0, 0], cast: false });
  box(mouse, M.plasticDark, 0.03, 0.003, 0.003, [0, 0.05, -0.03], { cast: false });
  cable(g, M.rubber, [[2.01, topY + 0.03, -2.2], [2.06, topY + 0.02, -2.28], [2.28, topY + 0.04, -2.37], [2.48, topY + 0.12, -2.4]], 0.005, 20);

  // ── Chair (pulled back, angled toward the screen) ──────────────────────────
  const chair = new THREE.Group();
  chair.name = 'chair';
  chair.position.set(1.72, 0, -1.36);
  chair.rotation.y = 0.42;
  g.add(chair);
  const seatY = 0.47;
  rbox(chair, M.darkWood, 0.44, 0.045, 0.42, [0, seatY, 0], { radius: 0.016, uv: [0.5, 0.5] });
  rbox(chair, M.fabricDark, 0.39, 0.045, 0.37, [0, seatY + 0.04, 0], { radius: 0.035, seg: 4 });
  for (const [lx, lz] of [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]]) {
    box(chair, M.darkWood, 0.045, seatY, 0.045, [lx, seatY / 2, lz], { uv: [0.06, 0.5] });
  }
  // stretchers
  box(chair, M.darkWood, 0.36, 0.03, 0.03, [0, 0.16, -0.16]);
  box(chair, M.darkWood, 0.36, 0.03, 0.03, [0, 0.16, 0.16]);
  // back uprights + slats (local +z is the back of the chair)
  for (const bx of [-0.19, 0.19]) {
    box(chair, M.darkWood, 0.045, 0.52, 0.045, [bx, seatY + 0.24, 0.19], { rot: [-0.09, 0, 0], uv: [0.06, 0.55] });
  }
  for (const [by, bh] of [[0.74, 0.085], [0.87, 0.06], [0.97, 0.07]]) {
    rbox(chair, M.darkWood, 0.37, bh, 0.03, [0, by, 0.205 + (by - 0.74) * 0.09], { radius: 0.012, rot: [-0.09, 0, 0], uv: [0.45, 0.1] });
  }
  // a hoodie slung over the chair back
  rbox(chair, M.fabricNavy, 0.36, 0.28, 0.09, [0.03, 0.85, 0.17], { radius: 0.055, rot: [-0.16, 0, 0.06], seg: 4 });
  rbox(chair, M.fabricNavy, 0.1, 0.4, 0.08, [0.2, 0.7, 0.2], { radius: 0.04, rot: [-0.08, 0, -0.05] });

  // desk casters/feet shadow will be added by soft blobs; expose desk top height
  refs.deskTopY = topY;
  return g;
}
