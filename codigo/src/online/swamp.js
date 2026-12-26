// Pântano Sombrio no mundo online: as Palafitas (refúgio), as ruínas da capital afundada, a Hidra, o trono e o livro dos nomes.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { S, player } from '../state.js';
import { closePanel, mkBtn } from './ui.js';
import { groundY } from '../world/buildings.js';
import { Kit, M } from '../core/materials.js';
import { scene } from '../core/engine.js';
import { fire, glow, smk, smoke, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { V } from '../core/util.js';
import { banner, popNumber } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { decal } from '../fx/classfx.js';
import { beam, embers, shockRing } from '../fx/spellfx.js';
import { impact } from '../fx/impact.js';
// @imports-end
const act = (what, ...a) => online.act('Act', what, a.map(String)); let post = null, ruins = null; const lamps = [];
export const inBog = () => { const c = online.cat?.bog; return !!c && !online.me?.inst && Math.hypot(player.x - c[0], player.z - c[1]) < c[2]; };
const inSwamp = () => player.x > 430 && player.z > 590 && player.z < 790;
export const swampZone = () => !online.on || online.me?.inst || !online.cat?.bog ? '' : inBog() ? '🛡️ Palafitas' : inSwamp() ? '🐸 Pântano Sombrio' : '';
export function bogButton() {
  const me = online.me, cat = online.cat; if (!me || !cat?.bog) return null; const back = inBog(), low = me.lv < cat.swampLv, town = !me.inst && Math.hypot(player.x, player.z) < 78, b = mkBtn(back ? '🏰 Voltar a Valdória' : low ? `🐸 Pântano Sombrio (Nv ${cat.swampLv})` : '🐸 Ir ao Pântano Sombrio', () => { act('travel', back ? 'cidade' : 'pantano'); closePanel(); }); b.disabled = !back && (low || !town); return b;
}
// ---------- cenário ----------
const put = (g, k, x, z, r = 0, y = 0) => { const o = k.build(); o.position.set(x, groundY(x, z) + y, z); o.rotation.y = r; g.add(o); return o; };
function hut(i) { const k = new Kit(); for (const x of [-1.7, 1.7]) for (const z of [-1.5, 1.5]) k.add(new THREE.CylinderGeometry(.13, .17, 3.4, 6), M.bark, x, .8, z, 0, 0, x * .03); k.add(new THREE.BoxGeometry(4.6, .18, 4.2), M.wood, 0, 2.1, 0); k.add(new THREE.BoxGeometry(3.3, 1.9, 2.9), M.wood, 0, 3.1, -.3); k.add(new THREE.ConeGeometry(3, 1.7, 4, 1), M.thatch, 0, 4.9, -.3, 0, Math.PI / 4, 0); k.add(new THREE.BoxGeometry(.8, 1.4, .1), M.dark, .5, 2.9, 1.18); for (let s = 0; s < 6; s++) k.add(new THREE.BoxGeometry(1, .1, .28), M.wood, -1.2, .3 + s * .34, 3.5 - s * .3); k.add(new THREE.CylinderGeometry(.04, .04, 1.4, 5), M.dark, 2.1, 2.8, 1.9 + i * .05); return k; }
function buildPost(x, z) { // casas sobre estacas em roda, passarelas e lanternas verdes; no meio, a roda de pedras da viagem
  post = new THREE.Group(); lamps.length = 0; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .4, X = x + Math.cos(a) * 12, Z = z + Math.sin(a) * 12; put(post, hut(i), X, Z, -a + Math.PI / 2 + Math.PI); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .1, X = x + Math.cos(a) * 7, Z = z + Math.sin(a) * 7, k = new Kit(); k.add(new THREE.CylinderGeometry(.07, .1, 3, 6), M.bark, 0, 1.4, 0, 0, 0, (i % 2 ? 1 : -1) * .07); k.add(new THREE.BoxGeometry(.7, .06, .06), M.bark, .3, 2.7, 0); k.add(new THREE.CylinderGeometry(.16, .12, .34, 6), M.dark, .6, 2.42, 0); put(post, k, X, Z, a); lamps.push([X + Math.cos(-a) * .6, groundY(X, Z) + 2.42, Z + Math.sin(-a) * .6]); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, k = new Kit(); k.add(new THREE.DodecahedronGeometry(.62, 0).scale(.7, 1.7, .5), M.rock, 0, .9, 0, .05, i * 1.3, (i % 2 ? 1 : -1) * .08); put(post, k, x + Math.cos(a) * 4, z + Math.sin(a) * 4, a); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 1.8, .7), transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(x, groundY(x, z) + .1, z); post.add(ring); post.userData.ring = ring; scene.add(post);
}
const hash = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
function buildRuins() { // a capital: colunas tortas, arcos pela metade e telhados que sobraram para fora do lodo. Tudo em poucas malhas
  ruins = new THREE.Group(); const camps = online.cat.camps.filter(c => c.x > 500 && c.z > 600 && !c.boss), kit = new Kit(); let n = 0;
  for (let i = 0; i < 130 && n < 62; i++) {
    const x = 545 + hash(i) * 345, z = 655 + (x - 545) * .16 + (hash(i + 500) - .5) * 92, y = groundY(x, z), sl = Math.abs(groundY(x + 3, z) - y) + Math.abs(groundY(x, z + 3) - y); if (sl > 2.6 || Math.hypot(x - online.cat.bog[0], z - online.cat.bog[1]) < 26 || camps.some(c => Math.hypot(c.x - x, c.z - z) < 7)) continue; n++; const t = i % 7, a = hash(i + 90) * 6.28, lean = (hash(i + 40) - .5) * .5;
    if (t < 3) { const h = 3 + hash(i + 7) * 6; kit.add(new THREE.CylinderGeometry(.62, .74, h, 10), M.stone, x, y + h / 2 - .8, z, lean, a, lean * .6); kit.add(new THREE.BoxGeometry(1.9, .5, 1.9), M.stone, x, y + .1, z, lean * .3, a, 0); }
    else if (t === 3) { for (const s of [-1, 1]) kit.add(new THREE.BoxGeometry(1, 5, 1.1), M.stone, x + Math.cos(a) * s * 2.2, y + 1.7, z - Math.sin(a) * s * 2.2, 0, a, lean * .3); kit.add(new THREE.TorusGeometry(2.2, .55, 6, 10, i % 2 ? 3.14 : 1.9), M.stone, x, y + 4.1, z, 0, a, lean * .3); }
    else if (t === 4) { kit.add(new THREE.ConeGeometry(3.6, 3.2, 4, 1), M.roof, x, y + .5, z, .28 + lean, a, .2); kit.add(new THREE.CylinderGeometry(.09, .12, 2.6, 5), M.dark, x, y + 2.6, z, .28 + lean, 0, .2); }
    else if (t === 5) { kit.add(new THREE.BoxGeometry(5 + hash(i) * 4, 2.6, .9), M.stone, x, y + .5, z, .1, a, lean * .4); }
    else { kit.add(new THREE.CylinderGeometry(.16, .4, 7, 6), M.bark, x, y + 2.8, z, lean, a, lean); for (let b = 0; b < 4; b++) kit.add(new THREE.CylinderGeometry(.04, .12, 2.8, 4), M.bark, x + Math.cos(b * 1.7) * .9, y + 4 + b * .5, z + Math.sin(b * 1.7) * .9, Math.sin(b * 1.7) * .9, 0, -Math.cos(b * 1.7) * .9); } // árvore morta
  }
  const T = [872, 742], y = groundY(...T); for (const s of [-1, 1]) { kit.add(new THREE.BoxGeometry(5, 22, 5), M.stone, T[0] + 6, y + 7, T[1] + s * 9, s * -.05, .2, -.12); kit.add(new THREE.ConeGeometry(3.9, 6, 4, 1), M.roof, T[0] + 8.2, y + 20, T[1] + s * 9.6, s * -.05, Math.PI / 4 + .2, -.12); } kit.add(new THREE.BoxGeometry(4, 12, 15), M.stone, T[0] + 6.5, y + 3, T[1], 0, .2, -.12); kit.add(new THREE.BoxGeometry(.5, 6, 4.6), M.dark, T[0] + 4.2, y + 2, T[1], 0, .2, -.12); // o palácio, afundado e torto, no fim do vale
  ruins.add(kit.build());
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1c2a16', roughness: .08, metalness: .4, transparent: true, opacity: .8, depthWrite: false })), im = new THREE.InstancedMesh(pool.geometry, pool.material, 46), o = new THREE.Object3D(); let k = 0; for (let i = 0; i < 160 && k < 46; i++) { const x = 548 + hash(i + 900) * 320, z = 662 + (x - 548) * .16 + (hash(i + 1300) - .5) * 80, r = 2.5 + hash(i + 77) * 4.5, h = groundY(x, z); let top = h; for (let a = 0; a < 6; a++) top = Math.max(top, groundY(x + Math.cos(a) * r, z + Math.sin(a) * r)); if (top - h > .8) continue; o.position.set(x, top + .07, z); o.rotation.y = i; o.scale.set(r, 1, r * (.6 + hash(i) * .5)); o.updateMatrix(); im.setMatrixAt(k++, o.matrix); } im.count = k; im.frustumCulled = false; ruins.add(im); // poças paradas
  scene.add(ruins);
}
const wipe = g => { scene.remove(g); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.isInstancedMesh) o.material.dispose(); } }); };
export function tickSwamp() {
  const c = online.on && !online.me?.inst ? online.cat?.bog : null, d = c ? Math.hypot(player.x - c[0], player.z - c[1]) : 1e9, r = c ? Math.hypot(player.x - 700, player.z - 700) : 1e9;
  if (d < 170 && !post) buildPost(c[0], c[1]); else if (d > 200 && post) { post.userData.ring.material.dispose(); wipe(post); post = null; } if (r < 340 && !ruins) buildRuins(); else if (r > 380 && ruins) { wipe(ruins); ruins = null; }
  if (post) { post.userData.ring.material.opacity = .45 + Math.sin(performance.now() / 700) * .2; if (d < 90) for (const [x, y, z] of lamps) if (Math.random() < .3) glow.add(x + rv(.1), y, z + rv(.1), 0, rand(.3, .8), 0, rand(.5, 1), .4, .1, [.7, 2.6, .8], [.1, .5, .1], 1, 0, 0); }
  if (ruins && inSwamp() && Math.random() < .5) { const a = rand(0, 6.283), q = rand(6, 26), x = player.x + Math.cos(a) * q, z = player.z + Math.sin(a) * q; if (Math.random() < .75) glow.add(x, groundY(x, z) + rand(.3, 2.4), z, rv(.4), rv(.3), rv(.4), rand(1.6, 3), .11, .02, [1.4, 2.6, .5], [.2, .5, .05], 1, 0, 0); else smk.add(x, groundY(x, z) + .5, z, rv(.5), .15, rv(.5), 4, 1.6, 4.5, [.13, .18, .11], [.08, .11, .07], .16, 0, 0); }
}
// ---------- a Hidra ----------
export function onHydra(what, x, z) {
  const p = x !== undefined ? V(x, groundY(x, z), z) : null;
  if (what === 'wake') { banner('🐍 A Hidra acordou! Corte as cabeças e queime os tocos: fique perto deles por dois segundos', 5); sound.roar?.(V(player.x, player.y || 0, player.z)); S.shake = Math.max(S.shake, 1.2); }
  else if (what === 'cut') { decal('crack', p, 4, 3, '#7ac01a'); shockRing(p, [1, 2.8, .5], 1, 8, .5, .4); sparks(p.clone().setY(p.y + 2), 26, [1.2, 2.8, .4], 9, .7); banner('✂️ Cabeça cortada! Queime o toco antes que ela volte!', 2.6); sound.crumble(p); }
  else if (what === 'burn') { beam(p, [4, 1.5, .3], 12, 1, .8); embers(p, 26, 3); decal('crack', p, 3.4, 5, '#ff6a1a'); banner('🔥 Toco queimado!', 1.8); sound.perk(); }
  else if (what === 'grow') { decal('vortex', p, 4, 1.6, '#4f8f2a'); banner('🐍 A cabeça voltou!', 2.2); sound.roar?.(p); }
  else if (what === 'heart') { banner(`❤️‍🔥 O coração está aberto! ${x} segundos: ataquem tudo!`, 3.2); sound.warCry(); S.shake = Math.max(S.shake, .8); }
  else if (what === 'back') { banner('🐍 As três cabeças brotaram de novo', 2.8); sound.roar?.(V(player.x, 0, player.z)); }
}
let pulse = 0;
// tocos: círculo no chão com o prazo; com alguém perto o fogo cresce
export function stumps(r, dt) {
  const beat = (pulse -= dt) <= 0; if (beat) pulse = .45; for (const [x, z, on, k, back] of r?.seals || []) {
    const p = V(x, groundY(x, z), z); if (beat) { decal('rune', p, 3, .6, on ? '#ff7a2a' : back <= 5 ? '#ff3a2a' : '#c8e87a'); if (!on && back) popNumber(p.clone().setY(p.y + 2.2), `${back}`, back <= 5 ? '#f87171' : '#d9f99d'); }
    if (on || k > .02) { if (Math.random() < .8) fire(p.clone().add(V(rv(.6), .3, rv(.6))), on ? 1 : 1 + Math.round(k * 2), .5, 2 + 2 * k, .9, .5); } else if (Math.random() < .3) glow.add(x + rv(.5), p.y + .5, z + rv(.5), rv(.4), rand(.5, 1.5), rv(.4), .8, .3, .06, [1, 2.4, .4], [.1, .4, .05], 1, 0, 0);
  }
}
// ---------- o Rei e o livro ----------
export function onKing() { banner('👑 O Rei levantou a SUA sombra. Ela luta com o seu nome.', 4); impact.darkT = Math.max(impact.darkT, 6); sound.abyss(); }
export function onFate(side) { if (side === 'a') { banner('📖 Você leu os nomes. A praça ficou de pé até o último.', 6); sound.bell?.(V(player.x, 0, player.z)); beam(V(player.x, groundY(player.x, player.z), player.z), [2.6, 2.4, 1.8], 24, 1.4, 2.4); } else { banner('🔥 O livro queimou. Ninguém na praça olhou para você.', 6); embers(V(player.x, groundY(player.x, player.z), player.z), 40, 2); sound.crumble?.(); } }
export const fateOf = () => { const t = online.me?.titles || []; return t.includes('voz_afogados') ? 'a' : t.includes('guarda_silencio') ? 'b' : ''; };
