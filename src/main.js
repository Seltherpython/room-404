// ASHFALL ISLE — The Cursed Village. Babylon.js entry point.
// Engine + camera + render loop; all gameplay lives in game.js.
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { startGame } from "./game.js";

const canvas = document.getElementById("renderCanvas");
canvas.focus && canvas.focus();

const engine = new Engine(canvas, true, { stencil: true });
const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
engine.setHardwareScalingLevel(1 / pixelRatio);

const scene = new Scene(engine);
scene.clearColor = new Color4(0.35, 0.55, 0.75, 1);

const camera = new FreeCamera("playerCam", new Vector3(13, 8, 40), scene);
camera.minZ = 0.1;
camera.maxZ = 650;
camera.fov = 0.95;
camera.speed = 0; // controlled manually in game.js
if (camera.inputs && camera.inputs.clear) camera.inputs.clear(); // no built-in mouse/keyboard control

let game = null;
try {
  game = startGame(scene, camera, canvas);
} catch (err) {
  console.error("Ashfall Isle failed to start:", err);
  const div = document.createElement("div");
  div.style.cssText = "position:fixed;inset:auto 12px 12px 12px;z-index:99;background:#3a0d0d;color:#ffd7d7;border:1px solid #e05252;border-radius:10px;padding:12px 16px;font:14px ui-monospace,monospace;";
  div.textContent = "Game failed to start: " + (err && err.message ? err.message : err) + " — see console (F12).";
  document.body.appendChild(div);
  throw err;
}

let last = performance.now();
engine.runRenderLoop(() => {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (game) game.update(dt);
  scene.render();
});

window.addEventListener("resize", () => engine.resize());
window.addEventListener("beforeunload", () => { try { game && game.save(); } catch (e) { /* ignore */ } });
window.addEventListener("error", (e) => console.error("[Ashfall]", e.message));
