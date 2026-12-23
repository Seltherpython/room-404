// A tiny sunlit set, used once to take Noor's first photograph (tools/shoot_photos.mjs).
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Materials } from '../world/materials.js';
import { Builder, reseed } from '../world/kit.js';
import { jasmine } from '../world/props.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';

const engine = new Engine(document.getElementById('view'), true, { preserveDrawingBuffer: true }), scene = new Scene(engine); scene.clearColor = new Color4(0, 0, 0, 0);
scene.imageProcessingConfiguration.toneMappingEnabled = true; scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; scene.imageProcessingConfiguration.exposure = 1.25;
const cam = new UniversalCamera('c', new Vector3(0.16, 0.8, -0.62), scene); cam.fov = 0.62; cam.minZ = 0.02; cam.setTarget(new Vector3(0.0, 0.68, 0));
const world = { scene, occluders: [], rooms: {}, ao: null, mats: new Materials(scene, 'high'), addMesh() {} };
reseed(31); const B = new Builder(world, 'studio', 'plant'); B.lathe({ x: 0, y: 0, z: 0, pts: [[0, 0], [0.12, 0], [0.17, 0.26], [0.18, 0.28], [0.15, 0.27], [0, 0.25]], seg: 40, m: 'paint', c: '#a8603c' }); jasmine(B, { x: 0, y: 0.25, z: 0, stems: 30 }); B.finish();
const sun = new DirectionalLight('sun', new Vector3(-0.75, -0.7, 0.55), scene); sun.diffuse = new Color3(1, 0.83, 0.58); sun.intensity = 5.2; sun.position = new Vector3(2, 2.4, -1.6);
const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); sky.diffuse = new Color3(0.75, 0.85, 1); sky.groundColor = new Color3(0.55, 0.42, 0.3); sky.intensity = 1.1;
const sg = new ShadowGenerator(2048, sun); sg.usePercentageCloserFiltering = true; sg.bias = 0.002; for (const m of scene.meshes) { sg.addShadowCaster(m); m.receiveShadows = true; }
window.studio = async () => { await scene.whenReadyAsync(); for (let k = 0; k < 3; k++) scene.render(); };
