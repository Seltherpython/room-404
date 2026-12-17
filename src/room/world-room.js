// Room 404 shell: walls, floor, window + rain, door, corkboard and wall decor.
import * as THREE from 'three';
import * as T from './textures.js';
import { ROOM, box, rbox, plane, cylinder, mesh, std } from './utils.js';

export function buildRoomShell(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'room-shell';
  scene.add(g);

  // Floor + rug
  plane(g, M.floor, 6.4, 5.6, [0, 0, 0], [-Math.PI / 2, 0, 0], { receive: true, uv: [2.3, 2.0], name: 'floor' });
  plane(g, M.rug, 2.7, 1.85, [0.12, 0.007, -0.38], [-Math.PI / 2, 0, 0.035], { receive: true, name: 'rug' });
  // A thin dark underside so the rug reads as a real object at grazing angles.
  box(g, M.rugSide, 2.7, 0.008, 1.85, [0.12, 0.003, -0.38], { rot: [0, 0.035, 0], cast: false, receive: true });

  // Ceiling
  plane(g, M.ceiling, 6.4, 5.6, [0, ROOM.height, 0], [Math.PI / 2, 0, 0], { receive: true, uv: [2.2, 1.9], name: 'ceiling' });

  // Back wall is built around the window opening: x [-2.25,-0.75], y [0.95,2.45].
  const backSegs = [
    [-3.2, -2.25, 0, 2.75],
    [-0.75, 3.2, 0, 2.75],
    [-2.25, -0.75, 0, 0.95],
    [-2.25, -0.75, 2.45, 2.75],
  ];
  for (const [x0, x1, y0, y1] of backSegs) {
    const w = x1 - x0;
    const h = y1 - y0;
    plane(g, M.wall, w, h, [(x0 + x1) / 2, (y0 + y1) / 2, -ROOM.halfD], [0, 0, 0], {
      cast: true,
      receive: true,
      uv: [w / 2.2, h / 2.2],
    });
  }
  plane(g, M.wall, 5.6, 2.75, [-ROOM.halfW, 1.375, 0], [0, Math.PI / 2, 0], { cast: true, uv: [5.6 / 2.2, 2.75 / 2.2] });
  plane(g, M.wall, 5.6, 2.75, [ROOM.halfW, 1.375, 0], [0, -Math.PI / 2, 0], { cast: true, uv: [5.6 / 2.2, 2.75 / 2.2] });
  plane(g, M.wall, 6.4, 2.75, [0, 1.375, ROOM.halfD], [0, Math.PI, 0], { cast: true, uv: [6.4 / 2.2, 2.75 / 2.2] });

  // Baseboards & crown moulding
  box(g, M.trim, 0.04, 0.14, 5.6, [-3.17, 0.07, 0], { cast: false });
  box(g, M.trim, 0.04, 0.14, 5.6, [3.17, 0.07, 0], { cast: false });
  box(g, M.trim, 6.4, 0.14, 0.04, [0, 0.07, -2.77], { cast: false });
  box(g, M.trim, 3.15, 0.14, 0.04, [-1.625, 0.07, 2.77], { cast: false });
  box(g, M.trim, 2.1, 0.14, 0.04, [2.15, 0.07, 2.77], { cast: false });
  box(g, M.trim, 0.07, 0.08, 5.6, [-3.155, 2.7, 0], { cast: false });
  box(g, M.trim, 0.07, 0.08, 5.6, [3.155, 2.7, 0], { cast: false });
  box(g, M.trim, 6.4, 0.08, 0.07, [0, 2.7, -2.755], { cast: false });
  box(g, M.trim, 6.4, 0.08, 0.07, [0, 2.7, 2.755], { cast: false });

  // A couple of loose, curling wallpaper seams near the ceiling for silhouette interest.
  const curlMat = M.wall.clone();
  curlMat.side = THREE.DoubleSide;
  const curl = (x, y, z, w, h, ry, rz) => {
    const geo = new THREE.PlaneGeometry(w, h, 6, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI) * 0.05);
    geo.computeVertexNormals();
    return mesh(geo, curlMat, { pos: [x, y, z], rot: [0, ry, rz], parent: g, cast: true, receive: true });
  };
  curl(-2.78, 2.42, -2.72, 0.36, 0.5, 0, 0.12);
  curl(2.94, 2.25, -2.72, 0.42, 0.8, 0, -0.08);
  return g;
}

export function buildWindow(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'window';
  scene.add(g);

  // Night sky and distant buildings seen through the opening.
  const backdropMat = new THREE.MeshBasicMaterial({ map: T.makeNightBackdropTexture(), toneMapped: false });
  const backdrop = mesh(new THREE.PlaneGeometry(4.6, 3.1), backdropMat, { pos: [-1.5, 1.68, -3.42], cast: false, receive: false, parent: g });
  refs.backdrop = backdrop;
  refs.backdropMat = backdropMat;

  // Animated rain shader: three parallax layers of wind-driven streaks.
  const rainUniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uFlash;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float layer(vec2 uv, float cols, float speed, float seed, float tail) {
        float cx = uv.x * cols;
        float col = floor(cx);
        float fx = fract(cx);
        float rnd = hash(vec2(col, seed));
        float y = fract(uv.y * 0.62 - uTime * speed + rnd * 9.0);
        float xpos = 0.2 + rnd * 0.6;
        float width = 0.035 + rnd * 0.03;
        float xm = smoothstep(width, 0.0, abs(fx - xpos));
        float ym = smoothstep(0.0, 0.03, y) * (1.0 - smoothstep(tail, 1.0, y));
        // slight diagonal wind lean
        xm *= 0.65 + 0.35 * smoothstep(0.0, 1.0, y);
        return xm * ym * (0.55 + 0.45 * rnd);
      }
      void main() {
        vec2 uv = vUv * vec2(1.45, 1.0);
        float a = layer(uv, 23.0, 0.34, 1.0, 0.42) * 0.42;
        a += layer(uv, 37.0, 0.5, 4.0, 0.5) * 0.34;
        a += layer(uv, 53.0, 0.72, 9.0, 0.58) * 0.24;
        a += layer(uv, 71.0, 0.95, 13.0, 0.64) * 0.14;
        vec3 col = mix(vec3(0.45, 0.58, 0.9), vec3(0.8, 0.88, 1.0), uFlash * 0.5 + 0.1);
        col += uFlash * 0.35;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));
      }
    `,
  });
  mesh(new THREE.PlaneGeometry(3.7, 2.55), rainMat, { pos: [-1.5, 1.68, -3.05], cast: false, receive: false, parent: g });
  refs.rainUniforms = rainUniforms;

  // Glass panes (subtle reflections, no refraction cost).
  const paneW = 0.705;
  const paneH = 0.705;
  for (const x of [-1.875, -1.125]) {
    for (const y of [1.325, 2.075]) {
      mesh(new THREE.PlaneGeometry(paneW, paneH), M.glass, { pos: [x, y, -2.777], cast: false, receive: false, parent: g });
    }
  }
  // Frame + mullions. These cast the window lattice shadow across the room.
  const F = M.windowFrame;
  box(g, F, 0.075, 1.6, 0.11, [-2.25, 1.7, -2.755]);
  box(g, F, 0.075, 1.6, 0.11, [-0.75, 1.7, -2.755]);
  box(g, F, 1.58, 0.075, 0.11, [-1.5, 2.45, -2.755]);
  box(g, F, 1.7, 0.075, 0.2, [-1.5, 0.95, -2.72]);
  box(g, F, 0.055, 1.5, 0.075, [-1.5, 1.7, -2.76]);
  box(g, F, 1.5, 0.05, 0.075, [-1.5, 1.7, -2.76]);
  // outer casings
  box(g, M.trim, 0.07, 1.66, 0.05, [-2.315, 1.7, -2.775]);
  box(g, M.trim, 0.07, 1.66, 0.05, [-0.685, 1.7, -2.775]);
  box(g, M.trim, 1.7, 0.07, 0.05, [-1.5, 2.515, -2.775]);
  // latch
  box(g, M.brassDark, 0.035, 0.09, 0.04, [-1.5, 1.58, -2.7]);
  // a lucky dead moth / dirt specks resting on the sill
  for (let i = 0; i < 5; i++) {
    mesh(new THREE.SphereGeometry(0.008 + (i % 2) * 0.004, 6, 4), M.plasticDark, { pos: [-1.9 + i * 0.2, 0.994, -2.67 - (i % 3) * 0.02], parent: g, cast: false });
  }

  // Curtains: folded planes with soft vertical pleats.
  const curtainGeo = new THREE.PlaneGeometry(0.5, 1.84, 18, 1);
  const pos = curtainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const fx = pos.getX(i) / 0.5 + 0.5;
    pos.setZ(i, Math.sin(fx * Math.PI * 7) * 0.025 + Math.sin(fx * Math.PI * 16) * 0.012);
  }
  curtainGeo.computeVertexNormals();
  const leftCurtain = mesh(curtainGeo, M.curtain, { pos: [-2.06, 1.61, -2.665], rot: [0, 0, 0.01], parent: g });
  const rightCurtain = mesh(curtainGeo, M.curtain, { pos: [-0.94, 1.61, -2.665], rot: [0, 0, -0.015], parent: g });
  leftCurtain.scale.x = -1;
  refs.curtains = [leftCurtain, rightCurtain];
  // rod, rings, finials
  cylinder(g, M.darkMetal, 0.013, 0.013, 2.0, [-1.5, 2.565, -2.63], { rot: [0, 0, Math.PI / 2], radial: 12 });
  for (const x of [-1.55, -1.45]) mesh(new THREE.SphereGeometry(0.032, 12, 8), M.darkMetal, { pos: [x, 2.565, -2.63], parent: g });
  for (let i = 0; i < 8; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 12), M.darkMetal, { pos: [-2.3 + i * 0.115, 2.555, -2.655], rot: [0, 0, 0], parent: g, cast: false });
    ring.scale.set(0.55, 1, 1);
  }

  // Cast-iron radiator under the sill.
  for (let i = 0; i < 12; i++) {
    rbox(g, M.radiator, 0.055, 0.6, 0.095, [-2.11 + i * 0.111, 0.36, -2.7], { radius: 0.024 });
    box(g, M.radiator, 0.105, 0.035, 0.075, [-2.11 + i * 0.111 - 0.055, 0.33, -2.7]);
  }
  cylinder(g, M.radiator, 0.022, 0.022, 0.26, [-2.2, 0.12, -2.68], { radial: 12 });
  cylinder(g, M.radiator, 0.022, 0.022, 0.26, [-0.8, 0.12, -2.68], { radial: 12 });
  cylinder(g, M.brassDark, 0.03, 0.03, 0.06, [-2.2, 0.25, -2.66], { rot: [0, 0, 0], radial: 10 });
  return g;
}

export function buildCorkboard(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'corkboard';
  scene.add(g);
  const cx = -0.08;
  const cy = 1.75;
  const z = -2.765;

  // Frame
  box(g, M.darkWood, 1.09, 0.055, 0.05, [cx, cy + 0.43, z], { uv: [1.6, 0.4] });
  box(g, M.darkWood, 1.09, 0.055, 0.05, [cx, cy - 0.43, z], { uv: [1.6, 0.4] });
  box(g, M.darkWood, 0.055, 0.81, 0.05, [cx - 0.52, cy, z], { uv: [0.3, 1.5] });
  box(g, M.darkWood, 0.055, 0.81, 0.05, [cx + 0.52, cy, z], { uv: [0.3, 1.5] });
  mesh(new THREE.PlaneGeometry(1.0, 0.81), M.cork, { pos: [cx, cy, z + 0.027], receive: true, cast: false, parent: g });

  const paperMat = (tex) => std({ map: tex, roughness: 0.9, metalness: 0 });
  const addPaper = (tex, w, h, x, y, rz, zOff = 0.035) => {
    const p = mesh(new THREE.PlaneGeometry(w, h), paperMat(tex), { pos: [x, y, z + zOff], rot: [0, 0, rz], parent: g, cast: false, receive: true });
    return p;
  };

  // Missing flyer + polaroids + sticky note + clipping.
  const flyer = addPaper(T.makeMissingPosterTexture(), 0.31, 0.42, cx - 0.29, cy + 0.02, 0.028);
  flyer.castShadow = false;
  addPaper(T.makePolaroidTexture('desk'), 0.145, 0.174, cx + 0.02, cy + 0.2, -0.075);
  addPaper(T.makePolaroidTexture('ghost'), 0.145, 0.174, cx + 0.22, cy - 0.1, 0.09);
  addPaper(T.makeStickyTexture(), 0.15, 0.15, cx + 0.34, cy + 0.24, 0.07);
  addPaper(
    T.makeLabelTexture('STILL MISSING', {
      width: 256, height: 180, bg: '#c9bda0', color: '#1e1914',
      font: '900 31px "IBM Plex Mono", monospace', sub: 'ROOM 404 · 3:07 AM', subColor: '#443427', border: '#4b3b2c',
    }),
    0.2, 0.14, cx + 0.32, cy - 0.21, -0.055,
  );

  // Red string linking the evidence.
  const pts = [
    [cx - 0.29, cy + 0.16, 1], [cx + 0.02, cy + 0.235, 1], [cx - 0.07, cy - 0.12, 1],
    [cx + 0.22, cy - 0.055, 1], [cx + 0.34, cy + 0.275, 1],
  ];
  const linePts = [];
  for (let i = 0; i < pts.length - 1; i++) {
    linePts.push(new THREE.Vector3(pts[i][0], pts[i][1], z + 0.042));
    linePts.push(new THREE.Vector3(pts[i + 1][0], pts[i + 1][1], z + 0.042));
  }
  const stringGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  const string = new THREE.LineSegments(stringGeo, new THREE.LineBasicMaterial({ color: 0x9e2a24 }));
  g.add(string);
  const pinColors = [0xb72c25, 0xd7b04a, 0x3d6b8f, 0xb72c25, 0xd7b04a];
  pts.forEach(([px, py], i) => {
    mesh(new THREE.SphereGeometry(0.012, 10, 8), std({ color: pinColors[i], roughness: 0.35, metalness: 0.2 }), { pos: [px, py, z + 0.047], parent: g, cast: false });
  });

  // spare pins stuck into the cork
  for (const [px, py, col] of [[cx - 0.48, cy + 0.3, 0x3d6b8f], [cx + 0.45, cy + 0.08, 0xc23b2c], [cx - 0.45, cy - 0.31, 0xd7b04a]]) {
    mesh(new THREE.SphereGeometry(0.01, 8, 6), std({ color: col, roughness: 0.4 }), { pos: [px, py, z + 0.038], parent: g, cast: false });
  }
  refs.corkboard = g;
  return g;
}

export function buildDoor(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'door';
  scene.add(g);
  const x = 0.55;
  const z = 2.775;

  // Frame
  box(g, M.trim, 0.08, 2.16, 0.12, [x - 0.52, 1.08, 2.75]);
  box(g, M.trim, 0.08, 2.16, 0.12, [x + 0.52, 1.08, 2.75]);
  box(g, M.trim, 1.12, 0.08, 0.12, [x, 2.12, 2.75]);

  // Slab
  const slab = rbox(g, M.doorWood, 0.93, 2.04, 0.055, [x, 1.02, 2.785], { radius: 0.012, uv: [1.4, 2.3] });
  slab.name = 'door-slab';
  // Recessed panels (slightly darker inlay with a bevelled highlight frame)
  const panelMat = M.doorWood.clone();
  panelMat.color = new THREE.Color(0xcbb9a0);
  const panelGlow = M.doorWood.clone();
  panelGlow.color = new THREE.Color(0x8f7d66);
  const addPanel = (px, py, w, h) => {
    box(g, panelGlow, w, h, 0.012, [px, py, 2.753]);
    box(g, panelMat, w - 0.045, h - 0.045, 0.016, [px, py, 2.748], { uv: [1.1, 1.8] });
  };
  addPanel(x - 0.225, 1.55, 0.34, 0.72);
  addPanel(x + 0.225, 1.55, 0.34, 0.72);
  addPanel(x - 0.225, 0.58, 0.34, 0.68);
  addPanel(x + 0.225, 0.58, 0.34, 0.68);

  // Hinges
  for (const hy of [0.38, 1.04, 1.7]) {
    cylinder(g, M.brassDark, 0.014, 0.014, 0.1, [x - 0.455, hy, 2.735], { radial: 10 });
  }
  // Knob with rose + lever shadow
  cylinder(g, M.brassDark, 0.045, 0.045, 0.016, [x + 0.36, 1.02, 2.742], { rot: [Math.PI / 2, 0, 0], radial: 20 });
  cylinder(g, M.brass, 0.017, 0.022, 0.05, [x + 0.36, 1.02, 2.705], { rot: [Math.PI / 2, 0, 0], radial: 16 });
  mesh(new THREE.SphereGeometry(0.043, 20, 14), M.brass, { pos: [x + 0.36, 1.02, 2.676], parent: g });
  // keyhole plate beneath
  box(g, M.brassDark, 0.055, 0.085, 0.01, [x + 0.36, 0.89, 2.745]);

  // Deadbolt plate + LED + thumb turn
  box(g, M.brassDark, 0.078, 0.17, 0.018, [x + 0.36, 1.3, 2.741]);
  const ledMat = std({ color: 0x220504, emissive: 0xff2a18, emissiveIntensity: 2.6, roughness: 0.3 });
  mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 14), ledMat, { pos: [x + 0.36, 1.355, 2.728], rot: [Math.PI / 2, 0, 0], parent: g, cast: false });
  const deadbolt = box(g, M.brass, 0.065, 0.02, 0.02, [x + 0.36, 1.27, 2.724], { rot: [0, 0, 0.95] });
  refs.doorLedMat = ledMat;
  refs.deadbolt = deadbolt;
  refs.doorMechanism = g;

  // Peephole
  cylinder(g, M.brassDark, 0.017, 0.017, 0.02, [x, 1.56, 2.742], { rot: [Math.PI / 2, 0, 0], radial: 16 });
  mesh(new THREE.SphereGeometry(0.009, 10, 8), M.plasticBlack, { pos: [x, 1.56, 2.731], parent: g, cast: false });

  // Room number plate, facing into the room
  const plateMat = new THREE.MeshStandardMaterial({
    map: T.makeLabelTexture('404', {
      width: 256, height: 128, bg: '#15130f', color: '#d9b36a', font: '700 104px "VT323", monospace',
      border: '#8c6c3a',
    }),
    roughness: 0.4, metalness: 0.55, emissive: 0x211507, emissiveIntensity: 0.35,
  });
  mesh(new THREE.PlaneGeometry(0.25, 0.125), plateMat, { pos: [x, 1.72, 2.745], rot: [0, Math.PI, 0], parent: g, cast: false });

  // Fire-exit plan taped beside the door
  const planMat = new THREE.MeshStandardMaterial({
    map: T.makeLabelTexture('FIRE EXIT', {
      width: 256, height: 190, bg: '#d0c4a6', color: '#6b1f1a', font: '900 38px "IBM Plex Mono", monospace',
      sub: 'ASHGROVE HALL · LEVEL 4', subColor: '#2e261e', border: '#7f7560',
    }),
    roughness: 0.92,
  });
  mesh(new THREE.PlaneGeometry(0.24, 0.18), planMat, { pos: [x - 0.7, 1.5, 2.772], rot: [0, Math.PI, 0], parent: g, cast: false });

  // Warm sliver of hallway light under the door, plus a soft pool on the floorboards.
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffb46a, transparent: true, opacity: 0.62, toneMapped: false });
  const strip = mesh(new THREE.PlaneGeometry(0.86, 0.028), stripMat, { pos: [x, 0.016, 2.739], rot: [0, Math.PI, 0], parent: g, cast: false, receive: false });
  refs.doorStripMat = stripMat;
  const soft = T.makeSoftShadowTexture();
  const poolMat = new THREE.MeshBasicMaterial({ map: soft, color: 0xffa95c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pool = mesh(new THREE.PlaneGeometry(1.15, 0.42), poolMat, { pos: [x, 0.013, 2.6], rot: [-Math.PI / 2, 0, 0], parent: g, cast: false, receive: false });
  pool.renderOrder = 2;
  refs.doorPoolMat = poolMat;
  return g;
}

export function buildDecor(scene, M, refs) {
  const g = new THREE.Group();
  g.name = 'decor';
  scene.add(g);

  // Ashgrove Hall poster on the right wall.
  const posterTex = T.makeAshgrovePosterTexture();
  const posterMat = new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.82, metalness: 0, emissive: 0x0c1114, emissiveIntensity: 0.25 });
  mesh(new THREE.PlaneGeometry(0.82, 1.12), posterMat, { pos: [3.172, 1.84, -0.42], rot: [0, -Math.PI / 2, 0.012], parent: g, cast: false, receive: true });
  // masking-tape corners
  const tapeMat = std({ color: 0xbfb28e, roughness: 0.85 });
  for (const [dy, dz, rz] of [[0.53, -0.34, 0.5], [0.53, 0.34, -0.45], [-0.53, -0.34, -0.5], [-0.53, 0.34, 0.5]]) {
    box(g, tapeMat, 0.004, 0.055, 0.1, [3.165, 1.84 + dy, -0.42 + dz], { rot: [rz, 0, 0], cast: false });
  }

  // Hanging ceiling bulb — unlit until the case is solved.
  cylinder(g, M.plasticDark, 0.006, 0.006, 0.36, [-0.18, 2.57, -0.25], { radial: 8, cast: false });
  const shadeGeo = new THREE.ConeGeometry(0.195, 0.17, 24, 1, true);
  const shadeMat = std({ color: 0x34453b, roughness: 0.56, metalness: 0.35, side: THREE.DoubleSide, bumpMap: T.makeNoiseBump(), bumpScale: 0.015 });
  mesh(shadeGeo, shadeMat, { pos: [-0.18, 2.405, -0.25], parent: g, cast: true, receive: true });
  cylinder(g, M.darkMetal, 0.035, 0.04, 0.05, [-0.18, 2.5, -0.25], { radial: 14 });
  const bulbMat = std({ color: 0x3a2c1c, emissive: 0xffc27a, emissiveIntensity: 0.02, roughness: 0.25 });
  mesh(new THREE.SphereGeometry(0.042, 16, 12), bulbMat, { pos: [-0.18, 2.35, -0.25], parent: g, cast: false });
  const bulbLight = new THREE.PointLight(0xffc58c, 0, 6.5, 2);
  bulbLight.position.set(-0.18, 2.3, -0.25);
  g.add(bulbLight);
  refs.bulbMat = bulbMat;
  refs.bulbLight = bulbLight;

  // Wall hook by the door with a worn jacket (simple, readable silhouette).
  const hookMat = M.brassDark;
  box(g, hookMat, 0.03, 0.09, 0.03, [-0.82, 1.72, 2.765], { cast: false });
  rbox(g, M.fabricOlive, 0.34, 0.64, 0.09, [-0.82, 1.33, 2.71], { radius: 0.04, rot: [-0.06, 0, 0.04] });
  rbox(g, M.fabricOlive, 0.11, 0.52, 0.1, [-1.0, 1.36, 2.705], { radius: 0.045, rot: [0, 0, 0.16] });
  rbox(g, M.fabricOlive, 0.11, 0.52, 0.1, [-0.64, 1.36, 2.705], { radius: 0.045, rot: [0, 0, -0.16] });
  return g;
}
