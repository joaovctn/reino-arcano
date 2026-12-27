// Combate montado, barris e pilares, e a caravana: o que se vê. Quem decide é o servidor (Zone.Field.cs).
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { online } from './state.js';
import { S, player } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { Kit, M, boxGeo, windU } from '../core/materials.js';
import { rand, rv } from '../core/math.js';
import { dust, fire, flashLight, glow, smoke, sparks } from '../fx/particles.js';
import { crescent, decal, dome, later } from '../fx/classfx.js';
import { shockRing } from '../fx/spellfx.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { buildMmoMountModel, mmoMount } from '../world/mmo_mounts.js';
import { getActiveHeroClass, playMove } from '../magic/class_skills.js';
import { onlineMobs, onlineOthers } from './world.js';
import { rumble } from '../ui/feedback.js';
import { enemies } from '../enemies/enemies.js';
// @imports-end
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String));

// ---------- barris e pilares ----------
let props = null, propCat = null; // { barrel, band, pillars: Map }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const barrelMat = M.wood.clone(), bandMat = new THREE.MeshStandardMaterial({ color: '#2a1512', roughness: .5, metalness: .7, emissive: new THREE.Color(1.6, .28, .06), emissiveIntensity: .5 });
function buildProps() {
  propCat = online.cat.props; const list = propCat, nb = list.filter(p => !p[2]).length; barrelMat.color.set('#8a4a34');
  const body = new THREE.CylinderGeometry(.42, .42, 1.15, 14, 4), p = body.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .16 * (1 - (p.getY(i) / .575) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } body.translate(0, .575, 0); body.computeVertexNormals();
  const kb = new Kit(); for (const y of [.2, .575, .95]) kb.add(new THREE.TorusGeometry(y === .575 ? .485 : .455, .028, 5, 16).rotateX(Math.PI / 2), M.dark, 0, y, 0); const band = kb.build().children[0].geometry;
  props = { barrel: new THREE.InstancedMesh(body, barrelMat, nb), band: new THREE.InstancedMesh(band, bandMat, nb), pillars: new Map(), idx: new Map(), t: 0, sig: '' }; let i = 0; list.forEach((q, id) => { if (!q[2]) props.idx.set(id, i++); });
  for (const m of [props.barrel, props.band]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); } props.sig = '?';
}
function pillarModel() { const k = new Kit(); k.add(boxGeo(1.5, .4, 1.5), M.stone, 0, .2, 0); k.add(new THREE.CylinderGeometry(.5, .58, 6.4, 10, 5), M.stone, 0, 3.5, 0); k.add(boxGeo(1.35, .5, 1.35), M.stone, 0, 6.9, 0); for (const [y, r] of [[1.6, .3], [3.1, -.5]]) k.add(new THREE.TorusGeometry(.56, .05, 4, 12, 4).rotateX(Math.PI / 2 + r * .3), M.dark, 0, y, 0, 0, r * 4); return k.build(); }
const deep = () => ['cripta', 'fornalha', 'catedral', 'raiz', 'trono', 'carcaca', 'raide', 'desafio', 'abismo'].includes(online.me?.place);
const seen = q => q[3] ? deep() : !online.me?.inst;
function syncProps() {
  const down = new Set(online.pd || []), sig = `${online.me?.inst}|${online.me?.place}|${[...down].join()}`; if (sig === props.sig) return; props.sig = sig;
  propCat.forEach((q, id) => {
    const up = seen(q) && !down.has(id), y = up ? groundY(q[0], q[1]) : 0;
    if (!q[2]) { const i = props.idx.get(id); if (up) _m.compose(V(q[0], y, q[1]), _q.setFromAxisAngle(V(0, 1, 0), id * 1.7), _s); for (const m of [props.barrel, props.band]) m.setMatrixAt(i, up ? _m : HIDE); return; }
    let g = props.pillars.get(id); if (up && !g) { g = pillarModel(); scene.add(g); props.pillars.set(id, g); } if (up) { g.position.set(q[0], y, q[1]); g.quaternion.identity(); g.visible = true; g.fall = null; } else if (g && !g.fall) g.visible = false;
  }); props.barrel.instanceMatrix.needsUpdate = props.band.instanceMatrix.needsUpdate = true;
}
// o golpe pega um barril ou pilar? Olha na direção do herói, no alcance da classe
let smashAt = 0;
export function smashAhead() {
  const now = performance.now(); if (!props || !online.on || now < smashAt) return; const melee = getActiveHeroClass().id === 'warrior', reach = melee ? 5.5 : 34, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), down = new Set(online.pd || []); let best = -1, bd = 1e9;
  propCat.forEach((q, id) => { if (!seen(q) || down.has(id)) return; const dx = q[0] - player.x, dz = q[1] - player.z, d = Math.hypot(dx, dz); if (d > reach || d < .1) return; const on = (dx * fx + dz * fz) / d, off = Math.abs(dx * fz - dz * fx); if (on < (melee ? .45 : .9) || !melee && off > 1.5) return; if (!melee && enemies.some(e => e.alive && distXZ(e.pos, player) < d - 1 && Math.abs((e.pos.x - player.x) * fz - (e.pos.z - player.z) * fx) < 1.2 && (e.pos.x - player.x) * fx + (e.pos.z - player.z) * fz > 0)) return; if (d < bd) { bd = d; best = id; } });
  if (best < 0) return; smashAt = now + 350; later(melee ? .18 : Math.min(.5, bd / 60), () => act('smash', best));
}
export function onBoom(id, yaw) {
  const q = propCat?.[id]; if (!q) return; const p = V(q[0], groundY(q[0], q[1]), q[1]), near = distXZ(p, player);
  if (!q[2]) {
    fire(p.clone().add(V(0, .6, 0)), 34, 2, 9, 2.6, 1); smoke(p.clone().add(V(0, 1.5, 0)), 8, 2, 3, 2.4, .1); sparks(p.clone().add(V(0, .8, 0)), 26, [5, 2.6, .7], 13); shockRing(p, [4.5, 1.9, .5], 1, 8.5, .5, .4); dome(p, 6, .35, '#ff8a3a', { burst: true }); decal('crack', p, 6, 5, '#ff5a14'); flashLight(p.clone().add(V(0, 2, 0)), '#ffa04a', 520, .4); dust(p, 10, 4, 4);
    for (let i = 0; i < 10; i++) glow.add(p.x + rv(.5), p.y + .8, p.z + rv(.5), rv(12), rand(4, 13), rv(12), rand(.6, 1.2), .3, .1, [.5, .28, .12], [.12, .06, .03], 1, .3, 20); sound.boom(p); if (near < 30) { S.shake = Math.max(S.shake, 1.1 * (1 - near / 34)); rumble(.7, 120); } return;
  }
  const g = props.pillars.get(id); if (!g) return; g.fall = { t: 0, ax: V(Math.cos(yaw), 0, -Math.sin(yaw)), yaw, hit: false }; sound.crumble(p); dust(p, 10, 2, 3); // tomba para longe de quem bateu; a sombra mostra onde
  const m = V(p.x + Math.sin(yaw) * 5, p.y, p.z + Math.cos(yaw) * 5); decal('mark', m, 4.6, .9, '#ffb35a');
}
function tickPillars(dt) {
  for (const g of props.pillars.values()) {
    const f = g.fall; if (!f) continue; f.t += dt; const k = Math.min(1, f.t / .9), a = k * k * k * (Math.PI / 2 - .04); g.quaternion.setFromAxisAngle(f.ax, a);
    if (k >= 1 && !f.hit) { f.hit = true; for (let i = 1; i < 6; i++) { const p = V(g.position.x + Math.sin(f.yaw) * i * 1.5, g.position.y, g.position.z + Math.cos(f.yaw) * i * 1.5); dust(p, 9, 2, 3.4); } const e = V(g.position.x + Math.sin(f.yaw) * 5, g.position.y, g.position.z + Math.cos(f.yaw) * 5); sound.groundSlam(e); shockRing(e, [2.2, 1.9, 1.5], 1, 8, .5, .3); if (distXZ(e, player) < 30) { S.shake = Math.max(S.shake, 1.3); rumble(.8, 160); } }
    if (f.t > 4) { g.position.y -= dt * 1.2; if (f.t > 5.5) { g.fall = null; g.visible = false; } }
  }
}
// caiu da ilha: o corpo segue para fora da beirada e some lá embaixo
export function onPlunge(e, x, z, by) { if (e) e.plunge = { x, z }; if (by === online.pid) { banner('🪂 Derrubado da ilha!', 1.8); S.hitStop = Math.max(S.hitStop || 0, .08); } }

// ---------- combate montado ----------
let swingAt = 0, lanceAt = 0, side = 1; const lances = []; // { g, t, who }
function lanceModel() { const g = new THREE.Group(), w = new THREE.Mesh(new THREE.CylinderGeometry(.035, .055, 3.1, 8).rotateX(Math.PI / 2), M.wood), c = new THREE.Mesh(new THREE.ConeGeometry(.16, .34, 10, 1, true).rotateX(-Math.PI / 2), M.steel), t = new THREE.Mesh(new THREE.ConeGeometry(.06, .5, 8).rotateX(Math.PI / 2), M.steel); w.position.z = .5; c.position.z = -.35; t.position.z = 2.25; g.add(w, c, t); return g; }
export const riding = () => online.on && mmoMount.on;
export function rideSwing() {
  const now = performance.now(); if (now < swingAt || online.dead) return true; swingAt = now + 850; const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw); // lado: o do inimigo mais perto; sem inimigo, alterna
  let best = null, bd = 6; for (const e of enemies) if (e.alive) { const d = distXZ(e.pos, player) - (e.radius || .5); if (d < bd) { bd = d; best = e; } } side = best ? ((best.pos.x - player.x) * rx + (best.pos.z - player.z) * rz >= 0 ? 1 : -1) : -side; act('ride', 'swing', side > 0 ? 'd' : 'e'); swingFx(V(player.x, groundY(player.x, player.z), player.z), player.yaw, side, online.me?.cls); playMove(side > 0 ? 'swing0' : 'swing1', .5); smashAhead(); return true;
}
function swingFx(p, yaw, s, cls) { const c = { warrior: '#ffc48a', archer: '#cfe89a', mage: '#9bd8ff', dark_mage: '#c49bff' }[cls] || '#ffc48a'; crescent(p.clone().add(V(Math.cos(yaw) * s * .7 - Math.sin(yaw) * .6, 1.2, -Math.sin(yaw) * s * .7 - Math.cos(yaw) * .6)), yaw - s * .7, { r: 2.3, color: c, tilt: s * .35, life: .28 }); sound.swordSwing(s > 0 ? 0 : 1, true); }
export function rideLance() { const now = performance.now(); if (now < lanceAt || online.dead || !riding()) return false; lanceAt = now + 9000; mmoMount.chargeCd = 9; mmoMount.lance = 1.5; act('ride', 'lance'); startLance('me'); return true; }
function startLance(who) { const old = lances.find(l => l.who === who); if (old) { old.t = 0; return; } const g = lanceModel(); scene.add(g); lances.push({ g, t: 0, who }); const p = who === 'me' ? V(player.x, groundY(player.x, player.z), player.z) : onlineOthers().get(who)?.g.position; if (p) { sound.roar?.(p); dust(p, 10, 2, 3); } }
export const lanceSpeed = () => mmoMount.lance > 0 ? 1.45 : 1;
export function onRide(id, what, s) { if (what === 'fall') { banner('🐎 Você foi derrubado da montaria', 1.6); sound.hurt(); return; } const o = onlineOthers().get(id); if (!o || id === online.pid) return; if (what === 'swing') swingFx(o.g.position.clone(), o.g.rotation.y + Math.PI, s, o.cls); else startLance(id); }
function tickLances(dt) {
  if (mmoMount.lance > 0) { mmoMount.lance -= dt; if (!mmoMount.on) mmoMount.lance = 0; }
  for (let i = lances.length - 1; i >= 0; i--) {
    const l = lances[i], o = l.who === 'me' ? null : onlineOthers().get(l.who); l.t += dt; if (l.t > 1.5 || (l.who !== 'me' && !o) || l.who === 'me' && !mmoMount.on) { scene.remove(l.g); lances.splice(i, 1); continue; }
    const x = o ? o.g.position.x : player.x, z = o ? o.g.position.z : player.z, yaw = o ? o.g.rotation.y + Math.PI : player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), y = groundY(x, z) + 1.95 - Math.min(1, l.t * 5) * .25; l.g.position.set(x + Math.cos(yaw) * .62 + fx * .9, y, z - Math.sin(yaw) * .62 + fz * .9); l.g.rotation.set(0, Math.atan2(fx, fz), 0); l.g.rotateX((1 - Math.min(1, l.t * 5)) * -.9);
    const t = V(0, 0, 2.5).applyQuaternion(l.g.quaternion).add(l.g.position); for (let k = 0; k < 2; k++) glow.add(t.x + rv(.15), t.y + rv(.15), t.z + rv(.15), -fx * 6 + rv(1), rv(1), -fz * 6 + rv(1), .3, .26, .03, [4, 2.8, 1.2], [1, .4, .1], 1, 0, 0); if (Math.random() < .5) dust(V(x, groundY(x, z), z), 1, 1, 1.4);
  }
}

// ---------- caravana ----------
let cart = null;
function buildCart() {
  const g = new THREE.Group(), k = new Kit(); k.add(boxGeo(1.7, .16, 3.3, 1), M.wood, 0, .92, 0); for (const s of [-1, 1]) { k.add(boxGeo(.1, .55, 3.3, 1), M.timber, s * .82, 1.25, 0); k.add(boxGeo(.09, .09, 2.6, 1), M.wood, s * .5, .95, 2.7); } k.add(boxGeo(1.7, .55, .1, 1), M.timber, 0, 1.25, -1.62); k.add(boxGeo(1.5, .08, .45, 1), M.wood, 0, 1.45, 1.45);
  for (const [x, z, h] of [[-.4, -.9, .6], [.42, -.7, .5], [.05, .1, .7]]) k.add(boxGeo(.7, h, .7, 1), M.wood, x, 1 + h / 2, z, 0, x); k.add(new THREE.CylinderGeometry(1.02, 1.02, 2.3, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), M.sail, 0, 1.5, -.45); for (const z of [-1.6, -.45, .7]) k.add(new THREE.TorusGeometry(1.03, .035, 5, 14, Math.PI), M.wood, 0, 1.5, z); g.add(k.build());
  const wheels = []; for (const s of [-1, 1]) for (const z of [-1.1, 1.1]) { const w = new Kit(); w.add(new THREE.TorusGeometry(.58, .06, 6, 18), M.dark); w.add(new THREE.CylinderGeometry(.11, .11, .2, 8).rotateX(Math.PI / 2), M.dark); for (let i = 0; i < 4; i++) w.add(boxGeo(.07, 1.12, .05, 1), M.wood, 0, 0, 0, 0, 0, i * Math.PI / 4); const m = w.build(); const h = new THREE.Group(); h.rotation.y = Math.PI / 2; h.position.set(s * .98, .6, z); h.add(m); g.add(h); wheels.push(m); }
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.14), M.lantern); lamp.position.set(.8, 1.9, 1.6); g.add(lamp); const horse = buildMmoMountModel('warhorse'); horse.g.position.set(0, 0, 4.1); g.add(horse.g); scene.add(g); return { g, wheels, horse, x: 0, z: 0, set: false, ph: 0 };
}
export const cartSpot = () => online.on && online.cart && !online.me?.inst ? online.cart : null;
export const cartLine = () => { const c = online.cart, d = Math.round(Math.hypot(c.x - player.x, c.z - player.z)); return `🛒 Caravana · ${c.k}% da estrada · ❤️ ${c.hp}%${c.left ? ` · ${c.left} ladrões` : c.go ? '' : ' · parada: chegue perto'}${d > 26 ? ` · ${d} m` : ''}`; };
function tickCart(dt) {
  const c = cartSpot(); if (!c) { if (cart) { scene.remove(cart.g); cart.horse.g.__glbAnim?.dispose?.(); cart = null; } return; } if (!cart) cart = buildCart(); const q = cart; if (!q.set || Math.hypot(q.x - c.x, q.z - c.z) > 25) { q.x = c.x; q.z = c.z; q.set = true; } const ox = q.x, oz = q.z, k = 1 - Math.exp(-dt * 4); q.x += (c.x - q.x) * k; q.z += (c.z - q.z) * k; const v = Math.hypot(q.x - ox, q.z - oz) / Math.max(dt, .001), y = groundY(q.x, q.z), fx = Math.sin(c.y), fz = Math.cos(c.y), ya = groundY(q.x + fx * 1.6, q.z + fz * 1.6), yb = groundY(q.x - fx * 1.6, q.z - fz * 1.6);
  q.ph += dt * v; q.g.position.set(q.x, y + Math.abs(Math.sin(q.ph * 1.7)) * .03 * Math.min(1, v), q.z); q.g.rotation.set(0, c.y, 0); q.g.rotateX(-Math.atan2(ya - yb, 3.2)); for (const w of q.wheels) w.rotation.z += v * dt / .6 * -1; q.horse.g.__glbAnim?.play(v > .5 ? 'walk' : 'idle'); q.horse.g.__glbAnim?.mixer?.update(dt); if (v > 1 && Math.random() < .15) dust(V(q.x - fx, y, q.z - fz), 1, .8, 1);
  if (c.hp < 40 && Math.random() < dt * 5) smoke(V(q.x, y + 2, q.z), 1, .6, 1.4, 1.6, .1);
}
export function onCart(what, a, b, c) {
  if (what === 'start') { banner('🛒 Uma caravana sai pela estrada do leste. Escolte-a!', 4); sound.banner(); } else if (what === 'ambush') { banner(`⚔️ Emboscada! Proteja a carroça (${a} de 3)`, 3); sound.roar?.(V(player.x, 0, player.z)); }
  else if (what === 'win') { banner('🏆 A caravana chegou inteira ao povoado!', 3.5); sound.win(); } else if (what === 'lose') banner('🛒 A caravana se perdeu', 3); else if (what === 'prize') later(1.2, () => banner(`🎁 Escolta: ${a}º de ${b} · carroça com ${c}% de vida`, 3.5));
}
export function tickField(dt) {
  if (!online.on) { if (props) { props.barrel.visible = props.band.visible = false; for (const g of props.pillars.values()) g.visible = false; props.sig = '?'; } tickCart(dt); return; }
  if (online.cat?.props && propCat !== online.cat.props) { if (props) { scene.remove(props.barrel, props.band); for (const g of props.pillars.values()) scene.remove(g); } buildProps(); } if (props) { props.barrel.visible = props.band.visible = true; syncProps(); tickPillars(dt); bandMat.emissiveIntensity = .35 + .25 * Math.sin(windU.value * 3); } tickLances(dt); tickCart(dt);
}
void onlineMobs;
