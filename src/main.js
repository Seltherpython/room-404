import '@fontsource-variable/fraunces/index.css';
import '@fontsource/special-elite/index.css';
import '@fontsource/caveat/index.css';
import '@fontsource/vt323/index.css';
import './ui/style.css';
import './os/os.css';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Culling/ray';
import { World } from './world/world.js';
import { attachPost } from './world/post.js';
import { attachMirror } from './world/mirror.js';
import { Audio } from './audio/audio.js';
import { Game, loadSettings } from './game/game.js';
import { titleScreen } from './ui/menus.js';
import { $ } from './ui/dom.js';

const progress = (v, t) => { $('boot').querySelector('i').style.width = v * 100 + '%'; if (t) $('bootText').textContent = t; };
const fail = (title, text) => { $('boot').classList.remove('done'); $('boot').innerHTML = `<p class="logo">ROOM <b>404</b></p><p style="max-width:32em;text-align:center;margin:0 20px">${title}</p><p style="max-width:32em;text-align:center;margin:0 20px;color:#a8a48f">${text} <a href="./portfolio.html">Read the portfolio instead</a>.</p>`; };

function guessQuality(engine) {
  const touch = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, gpu = (engine.getGlInfo().renderer || '').toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (touch) return mem <= 4 || cores <= 4 || /adreno \(tm\) [3-5]\d\d|mali-[gt][3-6]|powervr/.test(gpu) ? 'low' : 'medium';
  if (/intel|uhd|iris/.test(gpu) || cores <= 4) return 'medium';
  return 'high';
}

async function boot() {
  const canvas = $('view'), settings = loadSettings(); let engine;
  try { engine = new Engine(canvas, false, { powerPreference: 'high-performance', stencil: false, adaptToDeviceRatio: false, audioEngine: false }); } catch { /* handled below */ }
  if (!engine || engine.webGLVersion < 2) return fail('This browser cannot draw the flat.', 'The game needs WebGL 2, which is switched off or missing here.');
  const want = new URLSearchParams(location.search).get('q') || settings.quality, quality = ['low', 'medium', 'high'].includes(want) ? want : guessQuality(engine);
  const scene = new Scene(engine); scene.clearColor = new Color4(0.004, 0.006, 0.01, 1); scene.skipPointerMovePicking = true; scene.autoClear = true; scene.detachControl();
  const camera = new UniversalCamera('eye', new Vector3(3, 1.5, 3), scene); camera.minZ = 0.05; camera.maxZ = 60; camera.inputs.clear();
  const fov = () => { const a = innerWidth / innerHeight; camera.fov = a >= 1 ? 1.08 : Math.min(1.5, 2 * Math.atan(Math.tan(0.41) / a)); }; fov();

  progress(0.15, 'Climbing four flights of stairs');
  const [baked] = await Promise.all([World.loadBake(), ...['20px "Fraunces Variable"', '20px "Special Elite"', '20px Caveat', '20px VT323'].map((f) => document.fonts.load(f).catch(() => {}))]);
  progress(0.35, 'Trying the third key');
  await new Promise((r) => setTimeout(r));
  const post = attachPost(scene, camera, quality), world = new World(scene, quality, { baked }).build(), audio = new Audio();
  const game = new Game({ scene, camera, world, post, audio, settings }); game.quality = quality; game.mirror = quality !== 'low' && attachMirror(game);
  progress(0.6, 'It is not usually this quiet');

  const dpr = () => Math.min(devicePixelRatio || 1, quality === 'high' ? 1.75 : quality === 'medium' ? 1.5 : 1.25);
  // Resizing wipes the canvas, so it only ever happens right before a frame is drawn. After one, the player would see a black flash.
  let scale = 1, stale = false; const resize = () => { stale = false; engine.setHardwareScalingLevel(scale / dpr()); engine.resize(); fov(); }, later = () => { stale = true; }; addEventListener('resize', later); addEventListener('orientationchange', () => setTimeout(later, 250)); resize();

  // Compile every shader before the player can move, so nothing hitches later
  world.lights.update(0, 0); for (const id in world.rooms) for (const m of world.rooms[id]) m.isVisible = true; game.ghost.mesh.isVisible = true;
  scene.render(); const left = Date.now() + 20000; await new Promise((ok) => { const t = setInterval(() => { const n = scene.getWaitingItemsCount(); progress(Math.min(0.97, 0.6 + 0.37 * (1 - n / 40))); if ((!n && scene.isReady()) || Date.now() > left) { clearInterval(t); ok(); } }, 120); });
  game.ghost.mesh.isVisible = false; world._cullKey = null;

  let slow = 0, frames = 0, since = performance.now();
  const frame = () => {
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000); if (document.hidden) return; if (stale) resize(); game.tick(dt); scene.render();
    // Resolution follows the measured frame rate
    frames++; const now = performance.now(); if (now - since > 1000) { const fps = (frames * 1000) / (now - since); frames = 0; since = now; game.fps = fps; if (fps < 40) { if (++slow > 1 && scale < 2) { scale = Math.min(2, scale * 1.18); slow = 0; later(); } } else { slow = 0; if (fps > 57 && scale > 1) { scale = Math.max(1, scale / 1.06); later(); } } }
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game.save(); });
  game.applyState(); titleScreen(game, !!Game.saved()); engine.runRenderLoop(frame); progress(1); $('boot').classList.add('done');
  if (import.meta.env.DEV) window.__game = game;
}
void Matrix;
boot().catch((e) => { console.error(e); fail('Something broke while opening the door.', 'Reload the page to try again.'); });
