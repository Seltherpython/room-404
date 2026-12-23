// The bathroom mirror is a true reflection. It is also the only place she can be seen that day.
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

export function attachMirror(game) {
  const { world, scene, ghost } = game, mesh = world.rooms.bath.find((m) => m.material.name === 'bathmirror'); if (!mesh) return null;
  const rt = new MirrorTexture('bathMirror', 512, scene, true, 2), P = new Vector3(), N = new Vector3();
  rt.renderList = [...world.rooms.bath, ...(world.sharedMeshes.bath || []), ghost.mesh, ghost.twin].filter((m) => m !== mesh); rt.level = 0.85;
  const m = new StandardMaterial('mirror-live', scene); m.disableLighting = true; m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.emissiveColor = new Color3(0.012, 0.018, 0.02); m.reflectionTexture = rt; mesh.material = m;
  rt.onBeforeRenderObservable.add(() => { ghost.twin.isVisible = !!ghost.mirrorOnly; });
  rt.onAfterRenderObservable.add(() => { ghost.twin.isVisible = false; });
  scene.onBeforeRenderObservable.add(() => {
    if (!mesh.isVisible) return; const w = mesh.computeWorldMatrix(true); Vector3.TransformCoordinatesFromFloatsToRef(-0.047, 0.31, 0.28, w, P); Vector3.TransformNormalFromFloatsToRef(1, 0, 0, w, N); N.normalize(); rt.mirrorPlane = new Plane(N.x, N.y, N.z, -Vector3.Dot(P, N));
  });
  return rt;
}
