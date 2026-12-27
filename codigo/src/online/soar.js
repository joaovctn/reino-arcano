// Voo entre as ilhas do céu: pule da beirada segurando o pulo e o manto abre. Soltar fecha o manto e mergulha; as colunas de vento levantam.
// @imports-begin
import * as THREE from 'three';
import { S, player } from '../state.js';
import { online } from './state.js';
import { GLIDE_CLOAK, GLIDE_S, ISLES, UPDRAFTS, inSky, onIsles, skyY } from '../world/sky_isles_calc.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { dust, glow } from '../fx/particles.js';
import { shockRing } from '../fx/spellfx.js';
import { rand } from '../core/math.js';
import { scene } from '../core/engine.js';
// @imports-end
// O servidor conta os segundos sem chão e devolve quem demora demais (Zone.Ruins.cs). A altura aqui é só do desenho.
const SPEED = 15.5, SINK = 1.7, DIVE = 15, cl = v => Math.max(0, Math.min(1, v)); let said = 0, wing = null, tipped = false;
export const mayLeap = (held, x, z) => held && player.jump > .25 && !player.soar && !onIsles(x, z) && !S.dungeon && !(online.on && online.me?.inst);
export function leap(ox, oz) { const f = Math.hypot(player.mx, player.mz) || 1; player.soar = { y: skyY(ox, oz) + player.jump, vy: 1.5, t: 0, open: 1, spd: Math.max(8, f), yaw: player.yaw, from: [ox, oz], lift: 0 }; sound.gust?.(); sound.cloak?.(); if (!tipped) { tipped = true; banner('🪂 Segure o pulo para planar. Solte para mergulhar. O vento em coluna levanta você', 4.6); } }
const limit = () => GLIDE_S + (online.on && Object.values(online.me?.eq || {}).some(e => e[1] === 'manto_vento') ? GLIDE_CLOAK : 0);
function land() { const s = player.soar; player.soar = null; player.jump = 0; player.vy = 0; player.jumps = 0; player.landT = 0; player.landK = Math.min(1, .3 + Math.max(0, -s.vy) * .06); const p = V(player.x, groundY(player.x, player.z), player.z); dust(p, 14, 2.6, 4); shockRing(p, [1.6, 2, 2.6], .5, 4, .3, .4); sound.step?.('stone', true); player.mx = -Math.sin(s.yaw) * s.spd * .5; player.mz = -Math.cos(s.yaw) * s.spd * .5; bar?.remove(); bar = null; }
let bar = null; function drawBar() { if (!bar) { bar = document.createElement('div'); bar.id = 'soarbar'; bar.append(document.createElement('i')); document.body.append(bar); } bar.firstChild.style.width = `${soarLeft() * 100}%`; }
export function soarFell() { player.soar = null; bar?.remove(); bar = null; player.jump = 0; player.vy = 0; S.screenFlash = .5; sound.gust?.(); banner('🌫️ As nuvens não seguram ninguém. O vento devolveu você à beirada', 3.2); }
// um passo do voo; devolve true enquanto estiver no ar
export function tickSoar(dt, held, turn, push) {
  const s = player.soar; if (!s) return false; if (!inSky(player.x) || online.dead) { player.soar = null; bar?.remove(); bar = null; return false; } s.t += dt; s.open += ((held ? 1 : 0) - s.open) * Math.min(1, dt * 7);
  let d = Math.atan2(Math.sin(player.yaw - s.yaw), Math.cos(player.yaw - s.yaw)); const want = d + -turn * .9; s.yaw += want * Math.min(1, dt * 2.6); s.bank = (s.bank || 0) + (Math.max(-1, Math.min(1, want * 1.5)) - (s.bank || 0)) * Math.min(1, dt * 4); // vira para onde a câmera olha, e o direcional inclina
  const v = SPEED * (.82 + .18 * s.open) + (1 - s.open) * 6 + push * 2.5; s.spd += (v - s.spd) * Math.min(1, dt * 1.8); s.lift = 0; for (const [x, z, r, top] of UPDRAFTS) { const q = Math.hypot(player.x - x, player.z - z); if (q < r && s.y < top) s.lift = Math.max(s.lift, 1 - (q / r) ** 3); }
  const vy = s.lift && s.open > .3 ? 11 * s.lift : -(SINK * s.open + DIVE * (1 - s.open)); s.vy += (vy - s.vy) * Math.min(1, dt * (s.lift ? 3 : 2.4)); s.y += s.vy * dt; let x = player.x - Math.sin(s.yaw) * s.spd * dt, z = player.z - Math.cos(s.yaw) * s.spd * dt;
  if (onIsles(x, z)) { const g = skyY(x, z); if (s.y <= g + .15) { if (s.y < g - 2.6) { x = player.x; z = player.z; s.spd = 2; s.vy = Math.min(s.vy, -4); if (!s.hit) { s.hit = 1; S.shake = Math.max(S.shake, .5); dust(V(x, s.y, z), 8, 1.5, 2); } } else { player.x = x; player.z = z; land(); return false; } } } // bateu na parede da ilha: escorrega; por cima da borda: pousa
  player.x = x; player.z = z; player.mx = player.mz = 0; player.jump = s.y - groundY(x, z); player.vy = 0; player.jumps = 1; const low = Math.min(...ISLES.map(([a, b, r, y]) => Math.hypot(x - a, z - b) < r + 60 ? y : 1e9));
  if (s.t > limit() || s.y < (low < 1e8 ? low : 300) - 46) { if (online.on) online.act('Act', 'soar', ['fall']); else { player.x = s.from[0]; player.z = s.from[1]; soarFell(); } player.soar = null; player.jump = 0; bar?.remove(); bar = null; return false; }
  if (online.on && (said -= dt) <= 0) { said = .35; online.act('Act', 'soar', [s.y.toFixed(1)]); }
  drawBar(); const n = s.open > .5 ? .9 : .4; if (Math.random() < n) { const a = rand(0, 6.283), r = rand(2, 5); glow.add(player.x - Math.sin(s.yaw) * 7 + Math.cos(a) * r, s.y + Math.sin(a) * r, player.z - Math.cos(s.yaw) * 7 + Math.sin(a) * r, Math.sin(s.yaw) * s.spd, 0, Math.cos(s.yaw) * s.spd, .5, .07, .02, [1.3, 1.5, 1.8], [.3, .35, .45], .5, 0, 0); } return true;
}
export const soarLeft = () => (player.soar ? cl(1 - player.soar.t / limit()) : 0);
// ---------- o manto aberto: um pano preso nos punhos e nos tornozelos, que enche e bate ----------
const cloth = c => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 }, c: { value: new THREE.Color(c) } }, side: THREE.DoubleSide, vertexShader: 'uniform float t, k; varying vec2 u; varying vec3 n; void main(){ u = uv; vec3 p = position; float e = abs(uv.x - .5) * 2.; float b = (1. - e * e) * .42 * k + sin(uv.y * 9. - t * 13. + uv.x * 5.) * .045 * (.4 + uv.y) + sin(uv.x * 17. + t * 9.) * .02; p.y += b; n = normalize(vec3((uv.x - .5) * -1.6 * k, 1., .25)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
  fragmentShader: 'uniform vec3 c; varying vec2 u; varying vec3 n; float h(float x){ return fract(sin(x * 91.3) * 4375.5); } void main(){ float tail = .93 - h(floor(u.x * 17.)) * .13 - abs(fract(u.x * 17.) - .5) * .06; if (u.y > tail) discard; float rib = smoothstep(.0, .05, abs(fract(u.x * 4.) - .5)); vec3 k = c * (.42 + .75 * max(0., n.y) * (.6 + .4 * rib)); k *= .75 + .35 * h(floor(u.x * 90.) + floor(u.y * 60.)); float hem = smoothstep(.0, .025, u.y) ; k = mix(vec3(.62, .48, .24), k, hem); if (!gl_FrontFacing) k *= .6; gl_FragColor = vec4(k, 1.);\n#include <colorspace_fragment>\n}' });
export function makeWing(color = '#2b3242') { const g = new THREE.Group(), w = new THREE.PlaneGeometry(2.25, 1.75, 22, 14).rotateX(-Math.PI / 2), p = w.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getZ(i) + .875) / 1.75; p.setX(i, p.getX(i) * (1 - v * .52)); } const uv = w.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); const m = new THREE.Mesh(w, cloth(color)); m.frustumCulled = false; g.add(m); g.userData.m = m; return g; }
// põe o corpo deitado no ar e o manto por cima; vale para você e para os amigos
export function poseSoar(avatar, open, bank, t) {
  let w = avatar.userData.wing; if (!w) { w = avatar.userData.wing = makeWing(); w.userData.__keepVisible = true; avatar.add(w); } w.visible = open > .12; const u = w.userData.m.material.uniforms; u.t.value = t; u.k.value = open; w.position.set(0, 1.18, -.16); w.rotation.set(-Math.PI / 2 + .06, 0, 0); w.scale.set(.35 + open * .75, 1, 1);
  avatar.rotation.order = 'YXZ'; avatar.rotation.x = 1.18 * open + (1 - open) * 1.75 + Math.sin(t * 2) * .03; avatar.rotation.z = bank * .75;
}
export const dropWing = avatar => { if (avatar?.userData.wing) avatar.userData.wing.visible = false; };
// ---------- amigos voando ----------
export function onSoar(o, y) { if (!o) return; if (!y) { o.soar = null; dropWing(o.g); o.g.rotation.x = o.g.rotation.z = 0; } else { o.soar ||= { y }; o.soar.to = y; o.soar.at = performance.now(); } }
export function tickOtherSoar(o, dt) { const s = o.soar; if (!s) return false; if (performance.now() - s.at > 3000) { onSoar(o, 0); return false; } s.y += (s.to - s.y) * Math.min(1, dt * 3); o.g.position.y = s.y; const yaw = o.g.rotation.y, b = Math.atan2(Math.sin(yaw - (s.yaw ?? yaw)), Math.cos(yaw - (s.yaw ?? yaw))); s.yaw = yaw; s.bank = (s.bank || 0) + (Math.max(-1, Math.min(1, b * 14)) - (s.bank || 0)) * Math.min(1, dt * 4); poseSoar(o.g, 1, s.bank, performance.now() / 1000); return true; }
// ---------- as colunas de vento ----------
let drafts = null;
export function tickDrafts() {
  const up = inSky(player.x) && S.playing && !online.me?.inst; if (!up) { if (drafts) { scene.remove(drafts); drafts.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); drafts = null; } return; }
  if (!drafts) { drafts = new THREE.Group(); for (const [x, z, r, top] of UPDRAFTS) { const h = 74, m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * .8, h, 30, 1, true), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float t; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(vec2(mod(i.x, 12.), i.y)), h(vec2(mod(i.x + 1., 12.), i.y)), f.x), mix(h(vec2(mod(i.x, 12.), i.y + 1.)), h(vec2(mod(i.x + 1., 12.), i.y + 1.)), f.x), f.y); } void main(){ float s = n(vec2((u.x + u.y * .55) * 12., u.y * 5. - t * 1.5)); s = smoothstep(.62, .9, s); gl_FragColor = vec4(vec3(.62, .8, 1.) * s * .34 * smoothstep(0., .25, u.y) * (1. - smoothstep(.7, 1., u.y)), 1.); }' })); m.position.set(x, top - h / 2 + 4, z); m.renderOrder = 4; drafts.add(m); } scene.add(drafts); }
  const t = performance.now() / 1000; drafts.children.forEach((m, i) => { m.material.uniforms.t.value = t + i * 7; });
}
