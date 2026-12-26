// ASHFALL ISLE — The Cursed Village. Babylon.js entry point.
// Engine + camera + render loop; all gameplay lives in game.js.
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { startGame } from "./game.js";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";

const canvas = document.getElementById("renderCanvas");
canvas.focus && canvas.focus();

const engine = new Engine(canvas, true, { stencil: true });
const isMobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75);
engine.setHardwareScalingLevel(1 / pixelRatio);

const scene = new Scene(engine);
scene.clearColor = new Color4(0.35, 0.55, 0.75, 1);

const camera = new FreeCamera("playerCam", new Vector3(13, 8, 40), scene);
camera.minZ = 0.1;
camera.maxZ = 650;
camera.fov = 0.95;
camera.speed = 0; // controlled manually in game.js
// pattern-01 HDR grade: ACES filmic tonemapping everywhere; bloom on desktop, off on mobile for frame budget
const pipeline = new DefaultRenderingPipeline("ashfallPipeline", true, scene, [camera]);
pipeline.bloomEnabled = !isMobile;
pipeline.bloomThreshold = 0.8;
pipeline.bloomWeight = 0.55;
pipeline.bloomKernel = 64;
pipeline.samples = isMobile ? 1 : 4;
const ipc = pipeline.imageProcessingConfiguration;
if (ipc) {
  ipc.toneMappingEnabled = true;
  ipc.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ipc.exposure = 1.12;
  ipc.contrast = 1.06;
}
if (camera.inputs && camera.inputs.clear) camera.inputs.clear(); // no built-in mouse/keyboard control

let game = null;
try {
  game = startGame(scene, camera, canvas, { isMobile });
} catch (err) {
  console.error("Ashfall Isle failed to start:", err);
  const div = document.createElement("div");
  div.style.cssText = "position:fixed;inset:0;z-index:99;background:rgba(20,4,4,.92);color:#ffd7d7;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:16px/1.5 system-ui,sans-serif;cursor:pointer;";
  div.textContent = "Ashfall Isle could not start on this device (" + (err && err.message ? err.message : err) + "). This usually means WebGL2 is unavailable. Tap anywhere to reload and try again.";
  div.addEventListener("click", () => location.reload());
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
