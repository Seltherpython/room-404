import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { World } from '../world/world.js';
const q = new URLSearchParams(location.search);
const quality = q.get('q') || 'high';
const engine = new Engine(document.getElementById('view'), true, { preserveDrawingBuffer: true });
const scene = new Scene(engine); scene.clearColor = new Color4(0, 0, 0, 1);
const cam = new UniversalCamera('c', new Vector3(3, 1.6, 2), scene); cam.minZ = 0.05; cam.fov = 1.15;
const { attachPost } = await import('../world/post.js');
attachPost(scene, cam, quality);
const w = new World(scene, quality, { baked: q.has('nobake') ? null : await World.loadBake() }).build();
window.W = w; window.scene = scene; window.engine = engine;
window.look = async (x, y, z, yaw, pitch = 0, opt = {}) => {
  cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0);
  Object.assign(w.lights, { power: 0, safe: 0, crt: 0, flashOn: false }, opt);
  for (const d in opt.doors || {}) { w.doors[d].t = 0.99; w.doors[d].target = 1; }
  if (opt.cabinet) w.nodes.cabinet.position.x = 7.28;
  const dir = cam.getDirection(new Vector3(0, 0, 1));
  const fl = w.lights.flash; fl.position = fl.position.copyFrom(cam.position).addInPlace(cam.getDirection(new Vector3(0.12, -0.1, 0))); fl.direction = fl.direction.copyFrom(dir);
  if (opt.fov) cam.fov = opt.fov;
  opt.pre?.(w);
  for (let k = 0; k < 3; k++) { w.update(0.05, opt.time || 1); scene.render(); }
  await scene.whenReadyAsync();
  for (let k = 0; k < 2; k++) { w.update(0.001, opt.time || 1); scene.render(); }
  return { calls: scene.getActiveMeshes().length, mats: scene.materials.length, verts: scene.getTotalVertices() };
};
window.ready = true;
window.bake = async () => (await import('./bake.js')).bake(w);
