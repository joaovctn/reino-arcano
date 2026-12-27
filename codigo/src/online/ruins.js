// Ruínas com enigma: quatro lugares no mundo, quatro jeitos de pensar. O servidor guarda as peças e confere (Zone.Ruins.cs); aqui é o lugar, o toque e o texto.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { Kit, M } from '../core/materials.js';
import { sound } from '../core/audio.js';
import { V } from '../core/util.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { dust, glow } from '../fx/particles.js';
import { banner } from '../ui/hud.js';
import { rand, rv } from '../core/math.js';
import { decal } from '../fx/classfx.js';
import { toast } from '../meta/achievements.js';
import { closePanel, mkBtn, mkEl, openPanel } from './ui.js';
// @imports-end
const TAU = Math.PI * 2, act = (...a) => online.act('Act', 'puzzle', a.map(String)), built = new Map(); let song = null, cell = -1, asked = '', nearPiece = null;
const BRONZE = () => new THREE.MeshStandardMaterial({ color: '#8a6a3a', metalness: .85, roughness: .42 }), lit = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
export const RIDDLE = {
  estatuas: ['Quatro olham e nenhum olha para você.', 'O Rei dá as costas para a guerra, e a guerra veio do norte.', 'A Viúva espera quem partiu com o sol da tarde.', 'O Ferreiro não aguenta ver a tristeza dela: olha para o lado oposto.', 'A Criança só olha para o Rei.'],
  coro: ['Cinco bocas de pedra, um só canto.', 'O canto muda a cada dia. Ouça uma vez, repita sem errar.', 'Quem erra recomeça. As pedras têm paciência.'],
  lajes: ['O Rei Descalço tinha medo da coroa e da espada.', 'Só pisava onde a água e a noite se alternam: primeiro o peixe, depois a lua, e de novo o peixe.', 'Um passo de cada vez, para o lado, para a frente ou na diagonal. Atravesse o salão até o trono.'],
  observatorio: ['Três anéis, três estrelas.', 'A mais velha, no anel de fora, olha o norte.', 'A do meio está dois passos à direita dela.', 'A mais nova, no anel de dentro, deu o dobro dos passos.']
};
const defs = () => online.cat?.puzzles || [], done = id => !!online.me?.puz?.includes(id) || solved.has(id), solved = new Set();
const put = (g, o, x, y, z, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; g.add(o); return o; };
function stele(g, x, z, y) { const k = new Kit(); k.add(new THREE.BoxGeometry(1.5, 2.1, .42), M.stone, 0, 1, 0, -.1, 0, 0); k.add(new THREE.BoxGeometry(2.1, .4, 1.1), M.rock, 0, .15, 0); k.add(new THREE.ConeGeometry(.62, .5, 4), M.stone, 0, 2.25, -.1, -.1, Math.PI / 4, 0); const o = put(g, k.build(), x, y, z); const runes = new THREE.Group(); for (let i = 0; i < 5; i++) for (let j = 0; j < 4 + i % 2; j++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.05 + (i * j % 3) * .05, .12, .02), lit(.7, 1.9, 2.2)); r.position.set(-.5 + j * .22, 1.62 - i * .26, .23 + (i - 2) * .026); runes.add(r); } o.add(runes); o.userData.runes = runes; return o; }
// ---------- as estátuas ----------
let PALE = null; // mármore claro: de noite, estátua escura sumia
function statue(i) {
  PALE ||= new THREE.MeshStandardMaterial({ color: '#d6d0c0', map: M.rock.map, bumpMap: M.rock.map, bumpScale: 2, roughness: .85, emissive: '#2a2e36', emissiveIntensity: .5 }); const k = new Kit(), h = [3.7, 3.3, 3.5, 2.1][i], s = h / 3.5; k.add(new THREE.CylinderGeometry(1.05 * s + .25, 1.25 * s + .3, .55, 12), M.rock, 0, .27, 0); const robe = new THREE.CylinderGeometry(.36 * s, .78 * s, 2.3 * s, 16, 5), p = robe.attributes.position; for (let q = 0; q < p.count; q++) { const a = Math.atan2(p.getZ(q), p.getX(q)), f = 1 + Math.sin(a * 9) * .06 * (1 - (p.getY(q) / (2.3 * s) + .5)); p.setX(q, p.getX(q) * f); p.setZ(q, p.getZ(q) * f); } robe.computeVertexNormals(); k.add(robe, PALE, 0, .55 + 1.15 * s, 0);
  k.add(new THREE.SphereGeometry(.42 * s, 16, 12).scale(1.25, .75, .8), PALE, 0, .55 + 2.35 * s, 0); k.add(new THREE.SphereGeometry(.25 * s, 16, 13).scale(.88, 1.15, 1), PALE, 0, .55 + 2.86 * s, .04); k.add(new THREE.ConeGeometry(.05 * s, .16 * s, 5).rotateX(Math.PI / 2), PALE, 0, .55 + 2.85 * s, .3 * s); for (const e of [-1, 1]) { k.add(new THREE.CapsuleGeometry(.1 * s, .75 * s, 4, 8), PALE, e * .43 * s, .55 + 1.95 * s, .16 * s, -.55, 0, e * .16); k.add(new THREE.CapsuleGeometry(.085 * s, .45 * s, 4, 8), PALE, e * .24 * s, .55 + 1.62 * s, .5 * s, -1.35, 0, e * -.7); }
  if (i === 0) for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; k.add(new THREE.ConeGeometry(.055, .34, 4), PALE, Math.cos(a) * .23, 4.02 - .23, Math.sin(a) * .23 + .04, Math.sin(a) * .16, 0, -Math.cos(a) * .16); } if (i === 1) { k.add(new THREE.SphereGeometry(.34, 18, 12, 0, TAU, 0, 2).scale(1, 1.5, 1.08), PALE, 0, 3.28, -.05); k.add(new THREE.CylinderGeometry(.34, .62, 1.3, 14, 1, true, Math.PI * .62, Math.PI * .76), PALE, 0, 2.6, -.02); } if (i === 2) { k.add(new THREE.CylinderGeometry(.05, .05, 1.5, 7), M.wood, 0, 1.75, .74); k.add(new THREE.BoxGeometry(.75, .34, .36), M.dark, 0, 2.55, .74); }
  const g = k.build(), eyes = new THREE.Group(); for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.035 * s, 7, 6), lit(.6, 1.8, 2.2)); m.position.set(e * .09 * s, .55 + 2.92 * s, .25 * s); eyes.add(m); } g.add(eyes); g.userData.eyes = eyes; return g;
}
const DIR = [Math.PI, Math.PI / 2, 0, -Math.PI / 2]; // norte, leste, sul, oeste: o modelo olha para +Z
const SPOT = [[0, -6.4], [6.4, 0], [-6.4, 0], [0, 6.4]], WHO = ['🔄 Girar o Rei', '🔄 Girar a Viúva', '🔄 Girar o Ferreiro', '🔄 Girar a Criança'];
function mkStatues(g, q, y) { const k = new Kit(); k.add(new THREE.CylinderGeometry(9.4, 10.2, 1.5, 44), M.rock, 0, -.6, 0); k.add(new THREE.TorusGeometry(8.6, .16, 6, 60).rotateX(Math.PI / 2), M.stone, 0, .2, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.add(new THREE.BoxGeometry(.3, .08, i % 2 ? 1.2 : 2.4), M.stone, Math.sin(a) * 3.4, .2, Math.cos(a) * 3.4, 0, a, 0); } put(g, k.build(), 0, y, 0); const parts = SPOT.map(([x, z], i) => { const s = put(g, statue(i), x, y + .15, z); return { o: s, x, z, r: 2.6, verb: WHO[i] }; }); return { parts, stele: [stele(g, 0, 0, y + .12), 0, 0], set: st => st.forEach((v, i) => { parts[i].to = DIR[v]; }) }; }
// ---------- o coro ----------
const TONE = [196, 233.1, 293.7, 349.2, 440], TINT = [[2.6, .7, .5], [2.6, 1.8, .5], [.7, 2.4, .8], [.5, 1.6, 2.8], [1.9, .8, 2.8]];
function mkChoir(g, q, y) {
  const parts = []; for (let i = 0; i < 5; i++) { const a = -1.15 + i * .575, x = Math.sin(a) * 7.2, z = -Math.cos(a) * 7.2, k = new Kit(), h = 3.1 + i * .42; k.add(new THREE.CylinderGeometry(.62, .95, h, 9, 4), M.rock, 0, h / 2 - .2, 0, .03, i, .02); k.add(new THREE.SphereGeometry(.72, 16, 12).scale(1, 1.25, .95), M.rock, 0, h + .3, 0); k.add(new THREE.TorusGeometry(.3, .09, 7, 18).scale(1, 1.4, 1), M.stone, 0, h + .12, .62); k.add(new THREE.BoxGeometry(.95, .16, .3), M.stone, 0, h + .74, .52, .2, 0, 0); const o = put(g, k.build(), x, y, z, -a), m = new THREE.Mesh(new THREE.CircleGeometry(.3, 20).scale(1, 1.4, 1), lit(...TINT[i].map(v => v * .12))); m.position.set(0, h + .12, .64); o.add(m); parts.push({ o, x, z, r: 2.4, verb: '👄 Tocar a pedra', mouth: m, i, glow: 0 }); }
  return { parts, stele: [stele(g, 0, 1.5, y), 0, 1.5], set() {} };
}
export function singStone(i, ok = true) { const b = built.get('coro'), p = b?.parts[i]; if (!p) return; p.glow = 1; const v = p.o.position, f = TONE[i]; sound.stoneSong?.(f, V(v.x + b.q.x, v.y, v.z + b.q.z), ok); shockRing(V(b.q.x + p.x, v.y + .2, b.q.z + p.z), TINT[i], .6, 3.4, .5, .3); }
// ---------- as lajes ----------
const SIGN = { p: '🐟', l: '🌙', c: '👑', e: '🗡️' };
function signTex(ch) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#6d6a66'; g.fillRect(0, 0, 96, 96); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${i % 2 ? 20 : 170},${i % 2 ? 20 : 165},${i % 2 ? 24 : 160},.09)`; g.fillRect(Math.random() * 96, Math.random() * 96, 3 + Math.random() * 7, 2 + Math.random() * 4); } g.strokeStyle = '#2b2a2c'; g.lineWidth = 5; g.strokeRect(5, 5, 86, 86); g.strokeStyle = '#d9cfa8'; g.fillStyle = '#d9cfa8'; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'; g.translate(48, 48);
  if (ch === 'p') { g.beginPath(); g.ellipse(-4, 0, 22, 12, 0, 0, 7); g.moveTo(17, 0); g.lineTo(31, -12); g.lineTo(31, 12); g.closePath(); g.stroke(); g.beginPath(); g.arc(-15, -3, 2.6, 0, 7); g.fill(); } else if (ch === 'l') { g.beginPath(); g.arc(0, 0, 25, .75, 5.5); g.arc(11, 0, 17, 5.1, 1.18, true); g.closePath(); g.fill(); } else if (ch === 'c') { g.beginPath(); g.moveTo(-25, 17); g.lineTo(-27, -15); g.lineTo(-12, 0); g.lineTo(0, -21); g.lineTo(12, 0); g.lineTo(27, -15); g.lineTo(25, 17); g.closePath(); g.stroke(); } else { g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 27); g.moveTo(-14, 12); g.lineTo(14, 12); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const slabAt = i => [(i % 6 - 2.5) * 2.2, 6.6 - Math.floor(i / 6) * 2.2];
function mkSlabs(g, q, y) {
  const tex = {}, cells = [...q.signs].map((ch, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.06, .3, 2.06), new THREE.MeshStandardMaterial({ map: tex[ch] ||= signTex(ch), roughness: .85, emissive: '#000000' })), [x, z] = slabAt(i); m.position.set(x, y + .06, z); m.receiveShadow = true; g.add(m); return m; }), k = new Kit(); k.add(new THREE.BoxGeometry(14.6, .3, 16.8), M.rock, 0, -.06, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const h = i % 3 === 1 ? 2.1 : 4.8; k.add(new THREE.CylinderGeometry(.42, .52, h, 10), M.stone, s * 7.7, h / 2, 7.2 - i * 3.7); k.add(new THREE.BoxGeometry(1.3, .3, 1.3), M.stone, s * 7.7, .12, 7.2 - i * 3.7); if (h > 4) k.add(new THREE.BoxGeometry(1.2, .34, 1.2), M.stone, s * 7.7, h, 7.2 - i * 3.7); } k.add(new THREE.BoxGeometry(2.6, .7, 2), M.stone, 0, .3, -9.6); k.add(new THREE.BoxGeometry(2.1, 3.4, .5), M.stone, 0, 2.1, -10.4, -.06); k.add(new THREE.BoxGeometry(1.7, .4, 1.3), M.stone, 0, .95, -9.8); for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(.34, .9, 1.4), M.stone, s * 1, 1.3, -9.7); put(g, k.build(), 0, y, 0);
  return { parts: [], cells, stele: [stele(g, 0, 10.4, y), 0, 10.4], set() {} };
}
// ---------- o observatório ----------
function mkSky(g, q, y) {
  const br = BRONZE(), k = new Kit(); k.add(new THREE.CylinderGeometry(7.2, 7.6, .4, 40), M.stone, 0, .05, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, h = [4.4, 1.6, 5, 2.4, 4.7, 1.2][i]; k.add(new THREE.CylinderGeometry(.34, .44, h, 9), M.stone, Math.sin(a + .5) * 8.6, h / 2, Math.cos(a + .5) * 8.6); } k.add(new THREE.CylinderGeometry(.9, 1.2, .9, 10), M.rock, 0, .6, 0); put(g, k.build(), 0, y, 0);
  const tube = new THREE.Group(); tube.add(new THREE.Mesh(new THREE.CylinderGeometry(.32, .46, 2.9, 14), br)); for (const t of [-1.2, .1, 1.3]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.43 - t * .045, .05, 7, 18).rotateX(Math.PI / 2), br); r.position.y = t; tube.add(r); } tube.position.set(0, y + 2.3, 0); tube.rotation.set(.75, .6, 0); g.add(tube);
  const north = new THREE.Mesh(new THREE.ConeGeometry(.34, .9, 4).rotateX(-Math.PI / 2), lit(2.4, 1.9, .8)); north.position.set(0, y + .36, -6.9); g.add(north);
  const parts = [6, 4.6, 3.2].map((r, i) => { const o = new THREE.Group(), n = new THREE.Mesh(new THREE.TorusGeometry(r, .13, 8, 72).rotateX(Math.PI / 2), br); o.add(n); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU, d = new THREE.Mesh(new THREE.BoxGeometry(.12, .1, .5), br); d.position.set(Math.sin(a) * r, .06, -Math.cos(a) * r); d.rotation.y = -a; o.add(d); } const s = new THREE.Mesh(new THREE.OctahedronGeometry(.4 - i * .06, 0), lit(...[[3, 2.4, 1.2], [1.2, 2.2, 3], [2.6, 1.2, 2.6]][i])); s.position.set(0, .55, -r); o.add(s); put(g, o, 0, y + .42, 0); return { o, ring: r, x: 0, z: 0, r: 1, verb: ['🔄 Girar o anel de fora', '🔄 Girar o anel do meio', '🔄 Girar o anel de dentro'][i], star: s }; });
  return { parts, stele: [stele(g, 0, 7.9, y), 0, 7.9], set: st => st.forEach((v, i) => { parts[i].to = -v * TAU / 6; }) };
}
const MAKE = { estatuas: mkStatues, coro: mkChoir, lajes: mkSlabs, observatorio: mkSky };
function build(q) { const g = new THREE.Group(), y = groundY(q.x, q.z); g.position.set(q.x, 0, q.z); const b = { q, g, y, ...MAKE[q.id](g, q, y) }; for (const p of b.parts) p.o.rotation.y = p.to ?? p.o.rotation.y; g.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(g); built.set(q.id, b); return b; }
function wipe(id) { const b = built.get(id); if (!b) return; built.delete(id); scene.remove(b.g); b.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); b.cells?.forEach(m => { m.material.map?.dispose(); m.material.dispose(); }); }
// ---------- a cada quadro ----------
export function tickRuins(dt) {
  nearPiece = null; const on = online.on && S.playing && online.me && !online.me.inst; for (const q of defs()) { const d = on ? Math.hypot(player.x - q.x, player.z - q.z) : 1e9; if (d < 130 && !built.has(q.id)) build(q); else if (d > 160) wipe(q.id); if (!built.has(q.id)) continue; const b = built.get(q.id), t = performance.now() / 1000; b.stele[0].userData.runes.children.forEach((r, i) => { r.visible = Math.sin(t * 1.4 + i * .8) > -.75; });
    if (d < 24 && asked !== q.id && online.me.lv >= q.lv) { asked = q.id; act('look', q.id); } if (d > 40 && asked === q.id) { asked = ''; cell = -1; }
    for (const p of b.parts) { if (p.to !== undefined) { let k = p.to - p.o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); p.o.rotation.y += k * Math.min(1, dt * 3.4); if (Math.abs(k) > .05 && Math.random() < .3 && !p.ring) dust(V(q.x + p.x, b.y + .3, q.z + p.z), 1, .8, 1); } if (p.mouth) { p.glow = Math.max(0, p.glow - dt * 1.5); p.mouth.material.color.setRGB(...TINT[p.i].map(v => v * (.12 + p.glow * 1.3))); } if (p.star) p.star.rotation.y = t; }
    b.cells?.forEach(m => { const u = m.userData; if (u.k > 0) { u.k = Math.max(u.hold ? .55 : 0, u.k - dt * .8); m.material.emissive.setRGB(...u.c.map(v => v * u.k)); } });
    if (d > 24 || online.me.lv < q.lv) { if (d < 24) b.low = true; if (d < 13) { const [, sx, sz] = b.stele, e = Math.hypot(player.x - q.x - sx, player.z - q.z - sz); if (e < 3.4) nearPiece = { d: e, verb: '📜 Ler a inscrição', go: () => openRiddle(q) }; } continue; }
    let best = null, bd = 9; const lx = player.x - q.x, lz = player.z - q.z; { const [, sx, sz] = b.stele, e = Math.hypot(lx - sx, lz - sz); if (e < 2.6) { best = { verb: '📜 Ler a inscrição', go: () => openRiddle(q) }; bd = e; } } b.parts.forEach((p, i) => { const e = p.ring ? Math.abs(Math.hypot(lx, lz) - p.ring) * 1.6 : Math.hypot(lx - p.x, lz - p.z) - .8; if (e < (p.ring ? 1.1 : p.r) && e < bd) { bd = e; best = { verb: p.verb, go: () => { if (q.kind === 'coro') act('touch', q.id, i); else act('turn', q.id, i); } }; } }); if (best) nearPiece = { ...best, d: Math.max(.1, bd) };
    if (b.cells && player.jump < .35) { const cx = Math.round(lx / 2.2 + 2.5), cz = Math.round((6.6 - lz) / 2.2), i = cx >= 0 && cx < 6 && cz >= 0 && cz < 7 ? cz * 6 + cx : -1; if (i !== cell) { cell = i; if (i >= 0) act('step', q.id, i); } }
  }
  if (song && performance.now() >= song.at) { singStone(song.s[song.i]); song.at += 620; if (++song.i >= song.s.length) { song = null; banner('👂 Agora é a sua vez. Toque as pedras na mesma ordem', 3); } }
}
export const ruinPrompt = () => (nearPiece ? { d: nearPiece.d, npc: { id: 'ruina', resident: true, verb: nearPiece.verb, onInteract: nearPiece.go } } : null);
export const ruinMarks = () => (online.on && !online.me?.inst ? defs().filter(q => online.me?.lv >= q.lv - 4) : []).map(q => ({ x: q.x, z: q.z, icon: done(q.id) ? '✔️' : '🧩', color: done(q.id) ? '#94a3b8' : '#7dd3fc', name: q.name, r: 0 }));
function paint(b, i, c, hold) { const m = b.cells[i]; if (m) { m.userData.c = c; m.userData.k = 1; m.userData.hold = hold; } }
export function onPuzzle(id, how, state, step, n) {
  const b = built.get(id); if (!b) return; if (how === 'state' || how === 'turn') { b.set(state); if (how === 'turn') { sound.stoneTurn?.(V(b.q.x, b.y, b.q.z)); S.shake = Math.max(S.shake, .12); } return; }
  if (how === 'song') { song = { s: state, i: 0, at: performance.now() + 500 }; return; }
  if (how === 'ok') { if (b.cells) { const [x, z] = slabAt(n); paint(b, n, [.15, .75, .95], true); sound.stoneSong?.(262 * Math.pow(1.122, step), null, true); glow.add(b.q.x + x, b.y + .4, b.q.z + z, 0, 2, 0, .8, .5, .1, [.6, 2, 2.6], [.1, .4, .6], 1, 0, 0); } else singStone(n); return; }
  if (how === 'bad') { if (b.cells) { const [x, z] = slabAt(n), p = V(b.q.x + x, b.y + .2, b.q.z + z); b.cells.forEach(m => { m.userData.hold = false; }); paint(b, n, [1.4, .25, .05], false); if (step === 0 && (b.gone || n >= 0)) { beam(p, [3.4, .9, .2], 5, .8, .5); for (let i = 0; i < 22; i++) glow.add(p.x + rv(.8), p.y, p.z + rv(.8), rv(1.5), rand(2, 7), rv(1.5), rand(.4, .9), .4, .05, [3.6, 1.1, .2], [.6, .1, 0], 1, .5, -1); sound.burn?.(p); } } else { singStone(n, false); banner('🪨 As pedras se calam. Recomece', 1.8); } return; }
  if (how === 'done') { b.cells?.forEach((m, i) => { if (m.userData.hold) paint(b, i, [1.2, .95, .3], true); }); const p = V(b.q.x, b.y + .3, b.q.z); beam(p, [2.6, 2, .8], 46, 2.2, 1.6); shockRing(p, [2.4, 1.8, .7], 1, 18, 1, .5); decal('rune', p, 9, 5, '#ffd36b'); for (let i = 0; i < 50; i++) { const a = rand(0, TAU), r = rand(1, 8); glow.add(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 0, rand(2, 8), 0, rand(1, 2.2), .25, .04, [3, 2.2, .8], [.5, .3, .05], 1, .2, 0); } S.shake = Math.max(S.shake, .5); sound.win(); solved.add(id); asked = ''; if (n) { toast('🧩 Enigma resolvido', b.q.name); banner(`🧩 ${b.q.name}: ${b.q.reward}`, 5); } else banner('🧩 As pedras lembram de você', 2.6); }
}
export function openRiddle(q) {
  openPanel(`${q.icon} ${q.name}`, b => {
    const low = online.me.lv < q.lv; b.append(mkEl('p', 'on-sum', done(q.id) ? '✔ Você já resolveu este enigma. Pode refazer quando quiser.' : low ? `As letras só fazem sentido a partir do nível ${q.lv}.` : 'Letras antigas, gastas pelo vento:')); const box = mkEl('div', 'ruin-text'); for (const l of RIDDLE[q.id]) box.append(mkEl('p', '', l)); b.append(box);
    if (q.kind === 'coro' && !low) b.append(mkBtn('🎵 Ouvir o canto', () => { act('song', q.id); closePanel(); }, 'on-main')); if (q.kind === 'lajes') { const s = mkEl('p', 'on-sum', `${SIGN.p} ${SIGN.l} ${SIGN.p} ${SIGN.l} …`); b.append(s); } b.append(mkEl('p', 'on-empty', `🎁 ${q.reward}`));
  });
}
