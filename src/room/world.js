// Assembles Room 404 and owns its living systems: lights, CRT screen, alarm
// clock, drawer slide, lightning, reels and the hotspot map used for interaction.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as T from './textures.js';
import { ROOM, COLLIDERS, PLAYER_START, createMaterials, box3 } from './utils.js';
import { buildRoomShell, buildWindow, buildCorkboard, buildDoor, buildDecor } from './world-room.js';
import { buildDesk } from './world-desk.js';
import { buildBed, buildDresser, buildWardrobe, buildClutter, drawClockCanvas } from './world-furnish.js';

export { ROOM, COLLIDERS, PLAYER_START };

// Interaction boxes are intentionally a little generous so the mystery feels
// tactile rather than pixel-hunty. Each is [minX,minY,minZ, maxX,maxY,maxZ, maxDistance].
const HOTSPOT_DEFS = [
  ['pc', 'Use the computer', [1.14, 0.8, -2.76, 1.88, 1.44, -2.02], 2.15],
  ['lamp', 'Switch desk lamp off', [0.95, 0.98, -2.68, 1.3, 1.38, -2.22], 2.2],
  ['drawer', 'Open the desk drawer', [2.38, 0.28, -2.26, 3.0, 0.8, -1.74], 2.1],
  ['corkboard', 'Read the corkboard', [-0.64, 1.29, -2.8, 0.48, 2.23, -2.59], 3.0],
  ['clock', 'Inspect alarm clock', [-2.86, 0.94, 1.95, -2.5, 1.12, 2.27], 2.25],
  ['voicemail', 'Play answering machine', [-2.86, 0.94, 1.29, -2.44, 1.12, 1.72], 2.25],
  ['door', 'Try the door', [-0.02, 0.0, 2.66, 1.12, 2.16, 2.88], 2.9],
  ['window', 'Look outside', [-2.3, 0.9, -2.84, -0.7, 2.5, -2.58], 3.0],
  ['poster', 'Read the poster', [3.09, 1.16, -0.95, 3.22, 2.44, 0.05], 2.9],
  ['wardrobe', 'Open the wardrobe', [2.4, 0.04, 1.28, 3.22, 2.16, 2.48], 2.6],
  ['shoebox', 'Examine the shoebox', [-2.1, 0.0, 0.04, -1.66, 0.24, 0.52], 2.15],
];

function drawCrtScreen(refs, t = 0) {
  const canvas = refs.crtCanvas;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const unlocked = refs.caseUnlocked;
  const font = '"IBM Plex Mono", "Courier New", monospace';

  // Wallpaper
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0d5552');
  grad.addColorStop(0.55, '#083c40');
  grad.addColorStop(1, '#052b31');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(130,220,210,0.06)';
  ctx.lineWidth = 2;
  for (let i = -H; i < W; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }

  // Desktop icons (two columns on the left)
  const icons = [
    ['My Portfolio', '#e8bd4e', 'folder'],
    ['Projects', '#e8bd4e', 'folder'],
    ['Case File 404', unlocked ? '#7ed96a' : '#cfc8b5', unlocked ? 'folder' : 'lock'],
    ['Terminal', '#1d1d1d', 'term'],
    ['ReadMe.txt', '#ece5d4', 'doc'],
    ['Recycle Bin', '#9eb8c2', 'bin'],
  ];
  icons.forEach(([label, color, kind], i) => {
    const x = 26;
    const y = 28 + i * 51;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 2, y + 2, 24, 23);
    ctx.fillStyle = color;
    if (kind === 'folder') {
      ctx.fillRect(x, y + 4, 26, 18);
      ctx.fillRect(x, y, 11, 6);
    } else if (kind === 'term') {
      ctx.fillRect(x, y, 26, 22);
      ctx.fillStyle = '#7df0bc';
      ctx.font = `700 13px ${font}`;
      ctx.fillText('>_', x + 3, y + 16);
    } else if (kind === 'lock') {
      ctx.fillRect(x + 3, y + 9, 20, 14);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 13, y + 9, 6, Math.PI, 0);
      ctx.stroke();
    } else if (kind === 'bin') {
      ctx.fillRect(x + 4, y + 4, 18, 18);
      ctx.fillStyle = '#5e757e';
      ctx.fillRect(x + 2, y, 22, 4);
    } else {
      ctx.fillRect(x + 3, y, 20, 24);
      ctx.fillStyle = '#8b8374';
      for (let l = 0; l < 4; l++) ctx.fillRect(x + 6, y + 5 + l * 4, 14, 1.5);
    }
    ctx.fillStyle = '#e7f4f0';
    ctx.font = `500 10.5px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 13, y + 37);
  });

  // Main window
  const wx = 128, wy = 36, ww = 350, wh = 250;
  ctx.fillStyle = '#c5bda9';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = '#f2ecde';
  ctx.lineWidth = 4;
  ctx.strokeRect(wx + 2, wy + 2, ww - 4, wh - 4);
  ctx.strokeStyle = '#5a554a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wx + 5, wy + 5, ww - 10, wh - 10);
  const tg = ctx.createLinearGradient(wx, wy, wx + ww, wy);
  tg.addColorStop(0, '#0a1c66');
  tg.addColorStop(1, '#1d4a9e');
  ctx.fillStyle = tg;
  ctx.fillRect(wx + 7, wy + 7, ww - 14, 24);
  ctx.fillStyle = '#f4efe2';
  ctx.font = `700 13px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText('My Portfolio — HAZIQ.OS 98', wx + 16, wy + 24);
  ['_', '□', '×'].forEach((s, i) => {
    ctx.fillStyle = '#c5bda9';
    ctx.fillRect(wx + ww - 68 + i * 20, wy + 10, 17, 17);
    ctx.fillStyle = '#121212';
    ctx.font = `700 12px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(s, wx + ww - 59.5 + i * 20, wy + 23);
  });
  // Window body: mini portfolio hero
  ctx.fillStyle = '#1f3f66';
  ctx.fillRect(wx + 22, wy + 48, 62, 62);
  ctx.strokeStyle = '#e8bd4e';
  ctx.lineWidth = 2;
  ctx.strokeRect(wx + 25, wy + 51, 56, 56);
  ctx.fillStyle = '#f1e7c8';
  ctx.font = `700 30px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('HM', wx + 53, wy + 88);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17140f';
  ctx.font = `700 23px ${font}`;
  ctx.fillText('HAZIQ MAHMOOD', wx + 98, wy + 68);
  ctx.fillStyle = '#4b453a';
  ctx.font = `600 11.5px ${font}`;
  ctx.fillText('CREATIVE DEVELOPER & INTERACTION DESIGNER', wx + 98, wy + 86);
  ctx.fillStyle = '#1b6358';
  ctx.fillRect(wx + 98, wy + 96, 160, 16);
  ctx.fillStyle = '#e8f3ea';
  ctx.font = `600 10.5px ${font}`;
  ctx.fillText('● OPEN TO SELECT PROJECTS — 2026', wx + 105, wy + 108);
  ctx.fillStyle = '#2c281f';
  ctx.font = `500 12.5px ${font}`;
  ctx.fillText("I build strange, tactile things for the web.", wx + 22, wy + 140);
  ctx.fillStyle = '#555044';
  ctx.font = `500 10.5px ${font}`;
  ctx.fillText('Design + code · three.js · Web Audio · installations', wx + 22, wy + 158);
  // selected work tiles
  const tiles = [['01', 'NOCTURNE FM', '#ff6a3d'], ['02', 'PAPER TRAIL', '#f2c14e'], ['03', 'TOUCHGRASS', '#9be564']];
  tiles.forEach(([num, name, col], i) => {
    const tx = wx + 22 + i * 104;
    const ty = wy + 174;
    ctx.fillStyle = '#1d1a16';
    ctx.fillRect(tx, ty, 96, 50);
    ctx.fillStyle = col;
    ctx.fillRect(tx, ty, 6, 50);
    ctx.fillStyle = '#f0e6cc';
    ctx.font = `700 17px ${font}`;
    ctx.fillText(num, tx + 14, ty + 22);
    ctx.fillStyle = col;
    ctx.font = `700 9.5px ${font}`;
    ctx.fillText(name, tx + 14, ty + 38);
  });

  if (unlocked) {
    // Alert dialog announcing the solved case
    const ax = 168, ay = 138, aw = 272, ah = 116;
    ctx.fillStyle = '#c8c1ae';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.strokeStyle = '#f3eee2';
    ctx.lineWidth = 4;
    ctx.strokeRect(ax + 2, ay + 2, aw - 4, ah - 4);
    ctx.fillStyle = '#155d35';
    ctx.fillRect(ax + 6, ay + 6, aw - 12, 22);
    ctx.fillStyle = '#f0f5e8';
    ctx.font = `700 12.5px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillText('CASE FILE 404 — UNLOCKED', ax + 14, ay + 22);
    ctx.fillStyle = '#1c1a16';
    ctx.font = `700 21px ${font}`;
    ctx.fillText('ACCESS GRANTED', ax + 18, ay + 59);
    ctx.font = `500 11.5px ${font}`;
    ctx.fillStyle = '#3e3a32';
    ctx.fillText('The deadbolt just released.', ax + 18, ay + 78);
    ctx.fillStyle = '#155d35';
    ctx.fillText('IT IS NOW 3:08 AM.', ax + 18, ay + 96);
  }

  // Taskbar
  const ty = H - 32;
  ctx.fillStyle = '#c5bda9';
  ctx.fillRect(0, ty, W, 32);
  ctx.fillStyle = '#f2ecde';
  ctx.fillRect(0, ty, W, 2);
  ctx.fillStyle = '#c5bda9';
  ctx.fillRect(4, ty + 5, 68, 23);
  ctx.strokeStyle = '#f3eee2';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(4, ty + 28); ctx.lineTo(4, ty + 5); ctx.lineTo(72, ty + 5); ctx.stroke();
  ctx.strokeStyle = '#514c42';
  ctx.beginPath(); ctx.moveTo(72, ty + 5); ctx.lineTo(72, ty + 28); ctx.lineTo(4, ty + 28); ctx.stroke();
  ctx.fillStyle = '#1a1712';
  ctx.font = `700 13px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText('▣ Start', 13, ty + 21);
  // taskbar window buttons
  ctx.fillStyle = '#b7af9c';
  ctx.fillRect(84, ty + 5, 104, 22);
  ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 1.5; ctx.strokeRect(84.5, ty + 5.5, 103, 21);
  ctx.fillStyle = '#26231e'; ctx.font = `600 11px ${font}`;
  ctx.fillText('▤ My Portfolio', 92, ty + 20);
  ctx.fillStyle = '#a7a08f';
  ctx.fillRect(194, ty + 5, 100, 22);
  ctx.fillStyle = '#3d392f';
  ctx.fillText(unlocked ? '▤ Case File 404' : '▤ Case File 404', 202, ty + 20);
  // tray
  ctx.fillStyle = '#b1a996';
  ctx.fillRect(W - 86, ty + 5, 80, 22);
  ctx.fillStyle = '#e7f4f0';
  ctx.fillRect(W - 86, ty + 5, 80, 1);
  ctx.fillStyle = '#17140f';
  ctx.font = `700 12px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText(unlocked ? '3:08 AM' : '3:07 AM', W - 46, ty + 20);

  // CRT glass: scanlines, vignette, rolling refresh band
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  const bandY = ((t * 0.055) % 1) * (H + 90) - 45;
  const band = ctx.createLinearGradient(0, bandY - 40, 0, bandY + 40);
  band.addColorStop(0, 'rgba(150,235,255,0)');
  band.addColorStop(0.5, 'rgba(150,235,255,0.075)');
  band.addColorStop(1, 'rgba(150,235,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, bandY - 40, W, 80);
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.68);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  refs.crtTex.needsUpdate = true;
}

function addDust(scene) {
  const count = 300;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  let s = 404;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = -2.9 + rnd() * 5.8;
    pos[i * 3 + 1] = 0.25 + rnd() * 2.35;
    pos[i * 3 + 2] = -2.55 + rnd() * 5.0;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffdcaa, size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0.42,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'dust';
  points.frustumCulled = false;
  scene.add(points);
  return points;
}

/** First-person flashlight: a shadowless spot parented to the camera. */
function addFlashlight(scene, camera) {
  scene.add(camera);
  const light = new THREE.SpotLight(0xfff1d6, 0, 11, 0.47, 0.6, 1.5);
  light.position.set(0.13, -0.14, -0.04);
  light.target.position.set(0, -0.08, -1.5);
  camera.add(light);
  camera.add(light.target);
  return light;
}

export function buildWorld({ scene, renderer, camera, onLightning = () => {} }) {
  const refs = {
    caseUnlocked: false,
    doorUnlocked: false,
    lampOn: true,
    flashlightOn: false,
    osOpen: false,
    reducedFlash: false,
    tapePlaying: false,
    drawCrt: (t) => drawCrtScreen(refs, t),
  };

  // Image-based lighting for believable glossy plastic, brass and glass.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.24;
  envScene.dispose();
  pmrem.dispose();
  scene.background = new THREE.Color(0x030509);
  scene.fog = new THREE.FogExp2(0x06090f, 0.024);

  const M = createMaterials();
  buildRoomShell(scene, M, refs);
  buildWindow(scene, M, refs);
  buildCorkboard(scene, M, refs);
  buildDoor(scene, M, refs);
  buildDecor(scene, M, refs);
  buildDesk(scene, M, refs);
  buildBed(scene, M, refs);
  buildDresser(scene, M, refs);
  buildWardrobe(scene, M, refs);
  buildClutter(scene, M, refs);

  // ── Lights ─────────────────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight(0x5d719c, 0x1b130e, 0.34);
  scene.add(hemi);

  // Cold rain light pouring through the window (casts the mullion lattice).
  const moon = new THREE.DirectionalLight(0x9bb9ff, 1.55);
  moon.position.set(-2.6, 3.6, -5.6);
  moon.target.position.set(0.25, 0.42, 0.7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -4.2;
  moon.shadow.camera.right = 4.2;
  moon.shadow.camera.top = 4.2;
  moon.shadow.camera.bottom = -4.2;
  moon.shadow.camera.near = 0.5;
  moon.shadow.camera.far = 14;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.035;
  moon.shadow.radius = 2.2;
  scene.add(moon, moon.target);
  refs.moon = moon;

  // Warm desk lamp.
  const sp = refs.lampShadePos;
  const lamp = new THREE.SpotLight(0xffb166, 0, 5.6, 1.02, 0.78, 1.7);
  lamp.position.set(sp.x, sp.y - 0.075, sp.z + 0.02);
  lamp.target.position.set(1.5, 0.76, -2.08);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.15;
  lamp.shadow.camera.far = 5.5;
  lamp.shadow.bias = -0.0009;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 2;
  scene.add(lamp, lamp.target);
  refs.lamp = lamp;

  // Lightning burst fill.
  const lightning = new THREE.PointLight(0xcfe2ff, 0, 14, 2);
  lightning.position.set(-1.3, 2.05, -2.25);
  scene.add(lightning);
  refs.lightning = lightning;

  // Flashlight (off until the player presses F).
  refs.flashlight = addFlashlight(scene, camera);
  refs.dust = addDust(scene);

  // ── Timers / animation state ───────────────────────────────────────────────
  const state = {
    lastTime: 0,
    drawerCur: 0,
    drawerTarget: 0,
    lampCur: 1,
    nextLightning: 6 + Math.random() * 5,
    flashStart: -100,
    crate: null,
    lastCrtDraw: -1,
    lastClockDraw: -1,
    clockColon: true,
    bulbStart: null,
    unlockFx: 0,
    unlockedAt: 0,
  };

  function triggerLightning(strength = 1) {
    state.flashStart = state.lastTime;
    state.flashStrength = strength;
    state.nextLightning = state.lastTime + 11 + Math.random() * 13;
    onLightning(strength);
  }

  function flashLevel(dt) {
    if (dt < 0 || dt > 1.05) return 0;
    const s = state.flashStrength ?? 1;
    if (dt < 0.055) return s;
    if (dt < 0.13) return 0.12 * s;
    if (dt < 0.22) return 0.9 * s;
    if (dt < 0.4) return 0.3 * s * (1 - (dt - 0.22) / 0.18);
    if (dt < 0.95) return 0.7 * s * (1 - (dt - 0.4) / 0.55);
    return 0;
  }

  function update(dt, t, { osOpen = false } = {}) {
    state.lastTime = t;
    refs.osOpen = osOpen;

    // Lightning clock
    if (!osOpen && t >= state.nextLightning) triggerLightning(0.85 + Math.random() * 0.15);
    let flash = flashLevel(t - state.flashStart);
    if (refs.reducedFlash) flash = Math.min(flash, 0.22);
    refs.lightning.intensity = flash * 42;
    refs.rainUniforms.uTime.value = t;
    refs.rainUniforms.uFlash.value = flash;
    refs.backdropMat.color.setRGB(1 + flash * 1.9, 1 + flash * 1.9, 1 + flash * 2.2);
    refs.dust.material.opacity = 0.42;

    // Drawer slide (exponential smoothing, frame-rate independent)
    state.drawerCur += (state.drawerTarget - state.drawerCur) * (1 - Math.exp(-11 * dt));
    refs.drawer.position.z = -2.094 + state.drawerCur * 0.265;

    // Desk lamp with a tiny mains flicker
    const lampTarget = refs.lampOn ? 1 : 0;
    state.lampCur += (lampTarget - state.lampCur) * (1 - Math.exp(-9 * dt));
    const lampFlicker = 1 + 0.018 * Math.sin(t * 11.3) + 0.012 * Math.sin(t * 27.1) + (Math.sin(t * 0.71) > 0.997 ? -0.18 : 0);
    refs.lamp.intensity = 27 * state.lampCur * lampFlicker;
    refs.lampBulbMat.emissiveIntensity = 4.4 * state.lampCur * lampFlicker;

    // CRT glow + screen life
    const screenFlicker = 0.93 + 0.05 * Math.sin(t * 17.3) + 0.025 * Math.sin(t * 43.7) + (Math.sin(t * 2.3) > 0.992 ? -0.25 : 0);
    const crtBoost = refs.caseUnlocked ? 1.12 : 1;
    refs.crtLight.intensity = (1.55 * screenFlicker + flash * 1.4) * crtBoost;
    const tint = (0.97 + 0.03 * screenFlicker) * (1 + flash * 0.5);
    refs.crtScreenMat.color.setRGB(tint, tint, tint * 1.015);
    refs.hddLedMat.emissiveIntensity = Math.sin(t * 21.0) > 0.25 || Math.sin(t * 5.3) > 0.8 ? 3.2 : 0.25;
    if (state.lastCrtDraw < 0 || t - state.lastCrtDraw > 0.24 || flash > 0.3) {
      drawCrtScreen(refs, t);
      state.lastCrtDraw = t;
    }

    // Alarm clock colon blink + freeze at 3:07 / 3:08
    const colon = Math.floor(t * 2) % 2 === 0;
    const clockKey = `${colon ? 1 : 0}:${refs.caseUnlocked ? 1 : 0}`;
    if (clockKey !== state.crate) {
      state.crate = clockKey;
      drawClockCanvas(refs.clockCanvas, { unlocked: refs.caseUnlocked, colonOn: colon });
      refs.clockTex.needsUpdate = true;
    }
    refs.clockGlow.intensity = (refs.caseUnlocked ? 0.55 : 0.38) * (0.86 + 0.14 * Math.sin(t * 3.2));

    // Answering machine reels + LED
    if (refs.tapePlaying) {
      refs.reelA.rotation.y += dt * 2.9;
      refs.reelB.rotation.y += dt * 2.2;
      refs.voicemailLedMat.emissiveIntensity = 1.6 + Math.sin(t * 8) * 0.9;
    } else {
      refs.voicemailLedMat.emissiveIntensity = 0.85 + 0.45 * (Math.sin(t * 2.1) > 0.55 ? 1 : 0);
    }

    // Hanging bulb warms up after the case is solved, mostly steady for readability.
    if (state.bulbStart !== null) {
      const bt = t - state.bulbStart;
      let level;
      if (bt < 2.0 && !refs.reducedFlash) {
        level = 0.22 + 0.65 * (Math.sin(bt * 47) > 0.15 ? 1 : 0.1) * (1 - bt / 2.4);
      } else {
        level = 0.24 + 0.02 * Math.sin(t * 9.1) + 0.012 * Math.sin(t * 23.7);
      }
      refs.bulbLight.intensity = level * 4.6;
      refs.bulbMat.emissiveIntensity = 0.35 + level * 6.5;
    }

    // Curtains breathe
    refs.curtains[0].rotation.z = 0.01 + Math.sin(t * 0.64) * 0.007 + Math.sin(t * 1.7) * 0.002;
    refs.curtains[1].rotation.z = -0.015 + Math.sin(t * 0.57 + 1.2) * 0.007 + Math.sin(t * 1.4 + 0.6) * 0.002;

    // Hallway light under the door
    refs.doorStripMat.opacity = (refs.doorUnlocked ? 0.86 : 0.56) + 0.07 * Math.sin(t * 5.1) + 0.035 * Math.sin(t * 12.7);
    refs.doorPoolMat.opacity = (refs.doorUnlocked ? 0.36 : 0.2) + 0.025 * Math.sin(t * 4.1);

    // Dust drifts
    refs.dust.position.y = Math.sin(t * 0.11) * 0.06;
    refs.dust.rotation.y = Math.sin(t * 0.035) * 0.045;

    // Flashlight tiny warm-up
    if (refs.flashlightOn) refs.flashlight.intensity = 34;
  }

  function setLamp(on) {
    refs.lampOn = on;
  }

  function setFlashlight(on) {
    refs.flashlightOn = on;
    refs.flashlight.intensity = on ? 34 : 0;
  }

  function openDrawer() {
    state.drawerTarget = 1;
  }

  function setTapePlaying(on) {
    refs.tapePlaying = !!on;
  }

  function setCaseUnlocked() {
    if (refs.caseUnlocked) return;
    refs.caseUnlocked = true;
    state.bulbStart = state.lastTime;
    drawCrtScreen(refs, state.lastTime);
    triggerLightning(1);
  }

  function setDoorUnlocked() {
    if (refs.doorUnlocked) return;
    refs.doorUnlocked = true;
    refs.doorLedMat.color.setHex(0x05280d);
    refs.doorLedMat.emissive.setHex(0x35ff62);
    refs.deadbolt.rotation.z = 0.02;
    // A second, softer flash is handled by the main loop through triggerLightning().
  }

  function setReducedFlash(on) {
    refs.reducedFlash = !!on;
  }

  /** Lower shadow cost on weak GPUs. */
  function setQuality(quality) {
    const high = quality === 'high';
    moon.castShadow = high;
    lamp.castShadow = high;
    moon.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    lamp.shadow.mapSize.set(high ? 1024 : 512, high ? 1024 : 512);
    refs.dust.visible = high;
  }

  const hotspots = HOTSPOT_DEFS.map(([id, label, b, maxDist]) => ({
    id, label, box: box3(b[0], b[1], b[2], b[3], b[4], b[5]), maxDist,
  }));

  // First desktop frame can be drawn immediately (caller refreshes again after fonts load).
  drawCrtScreen(refs, 0);

  /** Put every prop and light back to its opening state for a fresh run. */
  function reset() {
    refs.caseUnlocked = false;
    refs.doorUnlocked = false;
    refs.lampOn = true;
    refs.flashlightOn = false;
    refs.tapePlaying = false;
    state.drawerTarget = 0;
    state.drawerCur = 0;
    state.lampCur = 1;
    state.bulbStart = null;
    state.flashStart = -100;
    state.nextLightning = state.lastTime + 8 + Math.random() * 5;
    refs.doorLedMat.color.setHex(0x220504);
    refs.doorLedMat.emissive.setHex(0xff2a18);
    refs.doorLedMat.emissiveIntensity = 2.6;
    refs.deadbolt.rotation.z = 0;
    refs.flashlight.intensity = 0;
    refs.bulbLight.intensity = 0;
    refs.bulbMat.emissiveIntensity = 0.02;
    refs.drawer.position.z = -2.094;
    state.lastCrtDraw = -1;
    state.crate = null;
    drawCrtScreen(refs, state.lastTime);
  }

  return {
    refs, state, hotspots, triggerLightning, update, reset,
    setLamp, setFlashlight, openDrawer, setTapePlaying, setCaseUnlocked, setDoorUnlocked, setReducedFlash, setQuality,
    getDrawerOpen: () => state.drawerTarget === 1,
    getFlashPosition: () => refs.flashlight.getWorldPosition(new THREE.Vector3()),
  };
}
