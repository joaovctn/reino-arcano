// Os portais das masmorras: arco de pedra bruta com a porta acesa. Só existem no mundo online; quem abre a porta é o servidor.
// @imports-begin
import * as THREE from 'three';
import { Kit, M } from '../core/materials.js';
import { GATES, GATE_YAW, nearGate } from './gates_calc.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { online } from './state.js';
import { player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { tr } from '../ui/i18n.js';
import { openCrypt } from './realm.js';
// @imports-end
let set = null, seen = ''; const doors = [];
const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// a porta: névoa que gira para dentro. Dois ruídos baratos, para não pesar no celular
const FRAG = 'uniform float t; uniform vec3 c; uniform float on; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 p = (u - .5) * vec2(2., 2.7); float r = length(p * vec2(1., .78)), a = r * 2.6 - t * .35, m = n(mat2(cos(a), -sin(a), sin(a), cos(a)) * p * 2.6 + t * .12); m = m * .65 + .35 * n(p * 7. - vec2(0., t * .5)); float veio = pow(1. - abs(m - .5) * 2., 5.), borda = smoothstep(.55, .98, r); gl_FragColor = vec4(c * (.05 + .16 * m + .75 * veio * (.35 + borda) + .3 * borda) * on, (1. - smoothstep(.9, 1.06, r)) * .97); }';
function arch(i) { // dois blocos inclinados, a viga e pedras caídas: velho, não enfeitado
  const k = new Kit(); for (const s of [-1, 1]) { k.add(new THREE.BoxGeometry(1.1, 2.5, 1.2), M.rock, s * 2.05, 1.1, 0, 0, s * .12 + i * .3, s * -.03); k.add(new THREE.BoxGeometry(.95, 2.3, 1.05), M.rock, s * 1.98, 3.3, 0, .02, s * -.1 + i, s * .05); k.add(new THREE.DodecahedronGeometry(.62, 0), M.rock, s * 2.7, .25, .6 - i * .25, i, s, 0); }
  k.add(new THREE.BoxGeometry(5.5, .95, 1.25), M.rock, 0, 4.75, 0, 0, .03, .02 * (i - 1)); k.add(new THREE.DodecahedronGeometry(.8, 0), M.rock, .3 - i * .3, 5.2, 0, i, .4, i * 2); k.add(new THREE.BoxGeometry(5.6, .28, 2.8), M.stone, 0, .02, .5); for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(.26, .16, .3, 7), M.dark, s * 2.05, .95, 1.35); return k;
}
function build() {
  set = new THREE.Group(); doors.length = 0;
  GATES.forEach((g, i) => { const a = arch(i).build(), y = groundY(g.x, g.z), door = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.3), new THREE.ShaderMaterial({ uniforms: { t: { value: i * 7 }, c: { value: new THREE.Vector3(...g.color) }, on: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })); door.position.y = 2.3; a.add(door); a.position.set(g.x, y, g.z); a.rotation.y = GATE_YAW; set.add(a); doors.push({ g, door, y }); });
  scene.add(set);
}
function drop() { scene.remove(set); for (const d of doors) d.door.material.dispose(); set.traverse(o => o.isMesh && o.geometry.dispose()); set = null; doors.length = 0; }
export function tickGates(dt) {
  const on = online.on && online.me && !online.me.inst, d = on ? Math.hypot(player.x - GATES[1].x, player.z - GATES[1].z) : 1e9; if (d < 110 && !set) build(); else if (d > 130 && set) drop(); if (!set) return;
  const goal = online.goal?.go?.startsWith('run:') ? online.goal.go.slice(4) : ''; for (const o of doors) { const u = o.door.material.uniforms, open = online.me.lv >= (online.cat[o.g.lv] || 1); u.t.value += dt; u.on.value = open ? goal === o.g.id ? 1.5 + Math.sin(u.t.value * 3) * .4 : 1 : .22; if (open && d < 45 && Math.random() < dt * 9) { const [r, g, b] = o.g.color; glow.add(o.g.x + rv(1.3), o.y + rand(.3, 4), o.g.z + rv(.6), rv(.3), rand(.3, .9), rv(.3), rand(.6, 1.2), .16, .03, [r, g, b], [r * .2, g * .2, b * .2], 1, 0, 0); } }
}
// o convite na tela, no mesmo botão dos moradores
export function gatePrompt() {
  if (!online.on || !online.me || online.me.inst) return null; const n = nearGate(player); if (!n) return null; const g = n.gate, lv = online.cat[g.lv] || 1, low = online.me.lv < lv;
  return { d: n.d, npc: { id: 'gate_' + g.id, resident: true, icon: g.icon, name: g.name, verb: low ? `🔒 ${tr(g.name)} · ${tr('nível')} ${lv}` : `${g.icon} ${tr('Entrar')}: ${tr(g.name)}`, onInteract: () => openCrypt(g.id) } };
}
