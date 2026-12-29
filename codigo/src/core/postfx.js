// Pós-processamento extra (só nos gráficos Médio e Alto):
// @imports-begin
import * as THREE from 'three';
import { MOBILE, level } from '../config.js';
import { camera, composer, grade, onResize, scene, sunDir } from './engine.js';
import { S, player } from '../state.js';
import { weather } from './weather.js';
import { settings } from './settings.js';
// @imports-end
//  • raios de sol ("god rays"): para cada pixel, andamos em direção ao sol na tela somando
//    o que é muito claro. Onde uma árvore tapa o céu, a soma cai: aparecem os feixes.
//  • halo suave no sol, que some quando algo o tapa (os aros e hexágonos de lente saíram: boiavam na frente do herói).
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { godRaySamples } from './enginecalc.js';

const N = godRaySamples(level, MOBILE);
export const rays = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector2(.5, .5) }, strength: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sun; uniform float strength; varying vec2 vUv;
    float ok1(float x){ return x < 48.0 ? max(x, 0.0) : (x >= 48.0 ? 48.0 : 0.0); } vec3 ok3(vec3 c){ return vec3(ok1(c.r), ok1(c.g), ok1(c.b)); }
    void main(){
      vec4 c = vec4(ok3(texture2D(tDiffuse, vUv).rgb), 1.0);
      if (strength <= .001) { gl_FragColor = c; return; }
      vec2 d = (vUv - sun) * (.85 / ${N}.0);
      // v41.0: dithering por pixel elimina faixas (banding) nos raios de sol usando 30-42% menos leituras de textura
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 uv = vUv - d * jitter; float decay = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < ${N}; i++) { uv -= d; vec3 s = ok3(texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb); acc += min(s, vec3(3.0)) * max(0.0, dot(s, vec3(.3, .59, .11)) - 1.7) * decay; decay *= .93; }
      float nearSun = exp(-length((vUv - sun) * vec2(1.6, 1.0)) * 2.5); // os feixes nascem perto do sol
      gl_FragColor = vec4(c.rgb + acc * strength * nearSun * (1.25 / ${N}.0) * vec3(1.0, .88, .7), c.a);
    }`
});
// • borrão de movimento: quando a câmera vira depressa (ou o herói dispara montado), cada pixel é espalhado na direção do movimento.
//   O meio da tela, onde fica o herói e a mira, continua nítido. Com a câmera parada o passe desliga: custo zero.
const BN = MOBILE ? 6 : 9;
export const motionBlur = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vel: { value: new THREE.Vector2() }, zoom: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 vel; uniform float zoom; varying vec2 vUv;
    float ok1(float x){ return x < 48.0 ? max(x, 0.0) : (x >= 48.0 ? 48.0 : 0.0); } vec3 ok3(vec3 c){ return vec3(ok1(c.r), ok1(c.g), ok1(c.b)); }
    void main(){
      vec2 c = vUv - .5; float edge = smoothstep(.09, .40, length(c)); vec2 v = (vel + c * zoom) * edge;
      float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 acc = vec3(0.0); // o ruído por pixel troca "fantasmas" repetidos por um grão fino
      for (int i = 0; i < ${BN}; i++) acc += ok3(texture2D(tDiffuse, clamp(vUv + v * ((float(i) + j) / ${BN}.0 - .5), 0.0, 1.0)).rgb);
      gl_FragColor = vec4(acc / ${BN}.0, 1.0);
    }`
});
motionBlur.enabled = false;
// quanto a imagem andou na tela neste quadro: [dx, dy] da virada da câmera (em fração da tela) e o "túnel" da corrida (pela velocidade do herói: em terceira pessoa a câmera gira em volta dele e pareceria correr)
const prevFwd = new THREE.Vector3(), prevPos = new THREE.Vector3(), bv = new THREE.Vector3(), bq = new THREE.Quaternion(); let blurAt = 0, blurK = 0;
export function motionOf(now) {
  const dt = (now - blurAt) / 1000; blurAt = now; camera.getWorldDirection(tmpFwd);
  if (!(dt > .004 && dt < .12)) { prevFwd.copy(tmpFwd); prevPos.set(player.x, 0, player.z); return null; } // primeiro quadro, pausa ou engasgo: sem rastro falso
  bv.copy(prevFwd).applyQuaternion(camera.getWorldQuaternion(bq).invert()); const th = Math.tan(camera.fov * Math.PI / 360), z = Math.max(.2, -bv.z); bv.set(bv.x / z / (th * camera.aspect), bv.y / z / th, 0); // para onde o centro da tela do quadro anterior foi parar agora (as matrizes da câmera só se atualizam no desenho, por isso a conta é feita à mão)
  const speed = Math.hypot(player.x - prevPos.x, player.z - prevPos.z) / dt, turned = prevFwd.dot(tmpFwd);
  prevFwd.copy(tmpFwd); prevPos.set(player.x, 0, player.z); if (speed > 70 || turned < .5) return null; // teleporte ou corte de câmera
  const k = Math.min(1, (1 / 60) / dt) * .55; return [bv.x * .5 * k, bv.y * .5 * k, Math.max(0, Math.min(1, (speed - 9) / 14)) * .035]; // obturador de meia volta: o rastro é metade do que a imagem andou
}
function updateBlur() {
  const on = settings.motionBlur !== false && !settings.calm && settings.postfx !== 'off' && (S.fxTier || 0) < 1 && S.playing && !S.paused && !S.intro && !S.ar, m = on ? motionOf(performance.now()) : (blurAt = 0, null);
  if (!m) { blurK = 0; motionBlur.enabled = false; return; }
  let [x, y, z] = m; const len = Math.hypot(x, y), max = .045; if (len > max) { x *= max / len; y *= max / len; }
  const want = Math.hypot(x, y) > .0025 || z > .002 ? 1 : 0; blurK += (want - blurK) * .35; // entra e sai macio, sem piscar
  motionBlur.uniforms.vel.value.set(x * blurK, y * blurK); motionBlur.uniforms.zoom.value = z * blurK; motionBlur.enabled = blurK > .04;
}
let flareLight = null;
export function setupPostFx() {
  if (!composer) return;
  const passes = composer.passes;
  // (testei a oclusão de ambiente GTAO: deixava manchas pretas no céu, então ficou de fora)
  const outIdx = passes.indexOf(grade);
  passes.splice(outIdx < 0 ? passes.length : outIdx, 0, rays, motionBlur); // em HDR, antes de converter as cores
  // reflexo de lente: luz "fantasma" (intensidade 0) longe, na direção do sol.
  // O Lensflare lê a tela para saber se o sol está tapado, e isso não funciona com antisserrilhado
  // por amostras (MSAA, usado no Alto). Por isso ele só liga no Médio.
  if (level === 2) return;
  const tex = (draw, size = 128) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return new THREE.CanvasTexture(c); };
  const glowT = tex((g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(.25, 'rgba(255,220,170,.5)'); gr.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, 256);
  flareLight = new THREE.Object3D(); // só carrega o reflexo de lente: como PointLight, aparecer/sumir com as nuvens recompilava todos os shaders
  const lf = new Lensflare();
  lf.addElement(new LensflareElement(glowT, 190, 0, new THREE.Color(.5, .44, .34)));
  flareLight.add(lf); scene.add(flareLight); flareLight.userData.keepAR = false;
}
const tmp = new THREE.Vector3(), tmpFwd = new THREE.Vector3();
export function updatePostFx() {
  if (!composer) return;
  updateBlur();
  const up = sunDir.y > .02 && !S.dungeon && !S.ar;
  tmp.copy(camera.position).addScaledVector(sunDir, 3000);
  if (flareLight) { flareLight.position.copy(tmp); flareLight.visible = up && weather.k.cloud < .6; }
  // posição do sol na tela (0..1) e força dos raios: de frente para o sol, de dia e com pouca nuvem
  const facing = camera.getWorldDirection(tmpFwd).dot(sunDir);
  tmp.project(camera);
  rays.uniforms.sun.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5);
  const s = up ? Math.max(0, facing) ** 1.5 * Math.min(1, sunDir.y * 6) * (1 - weather.k.cloud * .8) * (1 - weather.k.fog * .5) : 0;
  rays.uniforms.strength.value = s * (level === 2 ? 1 : .8);
  rays.enabled = s > .01 && (S.fxTier || 0) < 1;
}
