// Clima das masmorras: sombra de tocha, névoa rasteira, pó no ar e luz que desce por frestas do teto.
// @imports-begin
import * as THREE from 'three';
import { Q } from '../config.js';
import { AE_NOISE, RICH, aetherT } from '../fx/aether.js';
import { groundY } from './buildings.js';
import { renderer, scene, sun } from '../core/engine.js';
import { player } from '../state.js';
// @imports-end
// SOMBRA DE TOCHA SEM LUZ NOVA: uma luz pontual com sombra redesenha a cena 6 vezes por quadro, caro demais no celular. Lá dentro o sol não
// serve para nada, então ele é virado: passa a vir da tocha mais próxima. A sombra que ele já fazia vira sombra de tocha, longa e tremida, e
// gira quando você passa por ela.
const TIER = () => Q.cells > 60 ? 2 : Q.cells > 40 ? 1 : 0;
let mood = null; const dir = new THREE.Vector3(.4, .8, .3), want = new THREE.Vector3();
const STILL = new Set(['arena', 'vale', 'casa', 'carcaca']); // estes têm luz própria
const TINT = { cripta: ['#8f86a8', '#ffd9a0'], fornalha: ['#b0563a', '#ffab70'], catedral: ['#5fa3ad', '#a8f4ff'], raide: ['#a3574a', '#ff9a7a'], desafio: ['#8a78b8', '#d6b8ff'], raiz: ['#7f9a5c', '#d9ff9a'], trono: ['#7e8cc0', '#cfdcff'], abismo: ['#6a55a8', '#c9a8ff'] };
const TAKE = `uniform float t; uniform vec3 c;${AE_NOISE}`;
function build(place, cx, cz, W, L) {
  const [fogC, dustC] = TINT[place] || TINT.cripta, tier = TIER(), g = new THREE.Group(), u = { t: aetherT, c: { value: new THREE.Color(fogC) } };
  // névoa: camadas que acompanham o chão, cada uma com o seu desenho
  const layers = [1, 3, 5][tier]; for (let k = 0; k < layers; k++) {
    const geo = new THREE.PlaneGeometry(W * 2, L * 2, 14, 28).rotateX(-Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(cx + p.getX(i), cz + p.getZ(i)) + .22 + k * .3);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, k: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `uniform float k; varying vec3 w; ${TAKE} void main(){ float d = distance(w, cameraPosition); float n = aef(vec3(w.xz * (.13 + k * .02) + vec2(t * .10, t * .06) * (1. + k * .3), k * 2.7 + t * .05)); float a = smoothstep(.40 + k * .035, .80, n) * (.44 - k * .055) * smoothstep(2.5, 9., d) * (1. - smoothstep(34., 60., d)); if (a < .004) discard; gl_FragColor = vec4(c * (.42 + .5 * n), a); }` }));
    m.position.set(cx, 0, cz); m.renderOrder = 1; m.frustumCulled = false; g.add(m);
  }
  // pó: uma caixa de pontos que anda com a câmera e dá a volta (o ponto que sai de um lado entra do outro)
  const N = [90, 220, 420][tier], pos = new Float32Array(N * 3), sd = new Float32Array(N); for (let i = 0; i < N; i++) { pos.set([Math.random() * 26, Math.random() * 9, Math.random() * 26], i * 3); sd[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { t: aetherT, c: { value: new THREE.Color(dustC) }, px: { value: 1 }, up: { value: place === 'fornalha' || place === 'raide' ? .5 : -.09 }, hot: { value: place === 'fornalha' || place === 'raide' ? 1 : 0 } }, transparent: true, depthWrite: false, ...RICH,
    vertexShader: 'attribute float sd; uniform float t, px, up; varying float a; void main(){ vec3 q = position + vec3(sin(t * .3 + sd * 40.) * .8, t * up * (.5 + sd), cos(t * .24 + sd * 60.) * .8); vec3 b = vec3(26., 9., 26.), o = cameraPosition - vec3(13., 4.5, 13.); q = mod(q - o, b) + o; vec4 v = viewMatrix * vec4(q, 1.); float d = -v.z; a = (.35 + .65 * pow(.5 + .5 * sin(t * (1. + sd * 2.) + sd * 90.), 3.)) * smoothstep(.8, 3., d) * (1. - smoothstep(9., 14., d)); gl_PointSize = clamp((9. + 9. * sd) * px / max(d, .5), 1., 9.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'uniform vec3 c; uniform float hot; varying float a; void main(){ float r = length(gl_PointCoord - .5) * 2.; float k = (1. - smoothstep(.1, 1., r)) * a; gl_FragColor = vec4(c * k * (.55 + hot * 1.3), k * .2); }' })); dust.frustumCulled = false; dust.renderOrder = 2; g.add(dust);
  // frestas no teto: feixes largos que descem até o chão
  if (tier && !['catedral', 'trono', 'fornalha'].includes(place)) { const mat = new THREE.ShaderMaterial({ uniforms: { t: aetherT, c: { value: new THREE.Color(dustC) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...RICH, vertexShader: 'varying vec2 u; varying vec3 w, n; void main(){ u = uv; w = (modelMatrix * vec4(position, 1.)).xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w, n; ${TAKE} void main(){ float f = pow(abs(dot(normalize(n), normalize(cameraPosition - w))), 2.2), q = aef(vec3(w.xz * .8, w.y * .16 - t * .12)); float a = f * smoothstep(0., .35, u.y) * (.45 + .8 * smoothstep(.35, .7, q)) * smoothstep(3., 9., distance(w, cameraPosition)) * .30; gl_FragColor = vec4(c * a, a * .25); }` });
    const geo = new THREE.CylinderGeometry(1.5, 3, 20, 20, 1, true).translate(0, 10, 0); for (let i = 0; i < 6; i++) { const x = cx + (i % 2 ? 7.5 : -8) + (i * 37 % 5 - 2), z = cz - 48 + i * 18; const b = new THREE.Mesh(geo, mat); b.position.set(x, groundY(x, z) - .3, z); b.rotation.set(.10, i, (i % 3 - 1) * .10); b.renderOrder = 2; g.add(b); } }
  g.userData = { place, dust }; scene.add(g); return g;
}
export function dropMood() { if (!mood) return; scene.remove(mood); mood.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); mood = null; }
/** Chamada logo depois da luz do salão. */
export function tickMood(dt, place, cx, cz, torches, W, L) {
  if (STILL.has(place)) { dropMood(); return; } if (mood?.userData.place !== place) { dropMood(); mood = build(place, cx, cz, W, L); }
  mood.userData.dust.material.uniforms.px.value = Math.min(2, renderer.getPixelRatio()) * 4;
  let best = null, bd = 1e9; for (const t of torches) { const d = (t.x - player.x) ** 2 + (t.z - player.z) ** 2; if (d < bd) { bd = d; best = t; } } if (!best) return; const n = performance.now() / 1000, d = Math.sqrt(bd) || 1;
  want.set((best.x - player.x) / d, .62 + Math.min(.5, 2.4 / d), (best.z - player.z) / d).normalize(); dir.lerp(want, 1 - Math.exp(-dt * 2.2)).normalize();
  sun.userData.dir = dir.clone().add(want.set(Math.sin(n * 9.1), 0, Math.cos(n * 7.3)).multiplyScalar(.012)).normalize(); // a chama treme e a sombra também
  sun.intensity *= .93 + Math.sin(n * 11) * .035 + Math.sin(n * 23.7) * .03;
}
