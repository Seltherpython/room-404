// Image finishing. High and medium run one HDR pipeline plus a small horror pass; low tone-maps in the material.
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Effect } from '@babylonjs/core/Materials/effect';

Effect.ShadersStore.dreadFragmentShader = `
precision highp float;
varying vec2 vUV; uniform sampler2D textureSampler; uniform float time, fear, grain, glitch; uniform vec2 res;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 uv = vUV, c = uv - .5; float r = dot(c, c);
  uv += c * r * fear * .16 * sin(time * 2.1);
  if (glitch > 0.) { float l = floor(uv.y * 90.); float n = h(vec2(l, floor(time * 24.))); if (n < glitch * .35) uv.x += (h(vec2(l, time)) - .5) * .09 * glitch; }
  float ab = (.0012 + fear * .006 + glitch * .012) * (r * 4. + .1);
  vec3 col = vec3(texture2D(textureSampler, uv + c * ab).r, texture2D(textureSampler, uv).g, texture2D(textureSampler, uv - c * ab).b);
  float l = dot(col, vec3(.3, .59, .11));
  col = mix(col, vec3(l) * vec3(.86, .95, 1.05), .1 + fear * .5);
  float g = h(floor(vUV * res * .75) + fract(time) * 71.) - .5;
  col += g * grain * (.35 + .65 * (1. - l));
  col *= 1. - smoothstep(.12, .62, r) * (.72 + fear * .28);
  gl_FragColor = vec4(col, 1.);
}`;

export function attachPost(scene, camera, quality) {
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.4; ip.contrast = 1.18;
  const state = { fear: 0, glitch: 0, grain: 0.05, time: 0, pipeline: null };
  if (quality === 'low') return state;
  const p = new DefaultRenderingPipeline('main', true, scene, [camera]);
  p.samples = quality === 'high' ? 4 : 1; p.fxaaEnabled = quality !== 'high';
  p.bloomEnabled = true; p.bloomThreshold = 0.72; p.bloomWeight = 0.34; p.bloomKernel = quality === 'high' ? 72 : 44; p.bloomScale = quality === 'high' ? 0.5 : 0.3;
  p.imageProcessingEnabled = true;
  const post = new PostProcess('dread', 'dread', ['time', 'fear', 'grain', 'glitch', 'res'], null, 1, camera);
  post.onApply = (e) => { e.setFloat('time', state.time % 1000); e.setFloat('fear', state.fear); e.setFloat('grain', state.grain); e.setFloat('glitch', state.glitch); e.setFloat2('res', post.width, post.height); };
  state.pipeline = p; state.post = post;
  return state;
}
