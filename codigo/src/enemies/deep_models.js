// Criaturas do Pântano Sombrio (v86): as humanoides usam os modelos .glb com pele e adereços próprios; o sapo e a hidra são esculpidos aqui.
// @imports-begin
import * as THREE from 'three';
import { online } from '../online/state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { SKY_COAT, SKY_TYPES, skyCoat, skyModel } from './sky_models.js';
import { NIGHT_TYPES } from './night_models.js';
import { CARCASS_TYPES } from './carcass_models.js';
// @imports-end
export const DEEP_TYPES = {
  drowned:    { hp: 60, speed: 5, dmg: 30, reach: 2.2, cd: 1.1, points: 150, role: 'melee', dodge: .1, height: 2.0, radius: .55 },
  bogtoad:    { hp: 80, speed: 5, dmg: 34, reach: 2.6, cd: 1.2, points: 180, role: 'melee', dodge: 0, height: 1.9, radius: 1.2 },
  hag:        { hp: 70, speed: 5, dmg: 38, reach: 2.2, cd: 1.1, points: 200, role: 'melee', dodge: .1, height: 2.2, radius: .55 },
  kingsguard: { hp: 95, speed: 5, dmg: 42, reach: 2.6, cd: 1.1, points: 240, role: 'melee', dodge: .2, height: 2.5, radius: .7 },
  hydra_head: { hp: 90, speed: 0, dmg: 40, reach: 3, cd: 1.2, points: 200, role: 'melee', dodge: 0, height: 5.4, radius: 1.3 },
  hydra:      { hp: 400, speed: 0, dmg: 44, reach: 4, cd: 1.6, points: 900, role: 'melee', dodge: 0, height: 5.2, radius: 2.6 },
  devourer:   { hp: 900, speed: 4, dmg: 60, reach: 4, cd: 1.4, points: 3000, role: 'melee', dodge: 0, height: 3.5, radius: 1.2 },
  watcher:    { hp: 60, speed: 3, dmg: 30, reach: 20, cd: 2, points: 60, role: 'melee', dodge: 0, height: 4.6, radius: .9 },
  lost_soul:  { hp: 40, speed: 3, dmg: 0, reach: 1, cd: 9, points: 30, role: 'melee', dodge: 0, height: 2.2, radius: .6 },
  nameless:   { hp: 400, speed: 5, dmg: 50, reach: 3, cd: 1.2, points: 1200, role: 'melee', dodge: .2, height: 3.4, radius: .9 },
  ...SKY_TYPES, ...NIGHT_TYPES, ...CARCASS_TYPES
};
const glowOf = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
// casca com relevo: cor por vértice (barriga clara, dorso escuro) e verrugas ou escamas empurradas para fora
function hide(geo, back, belly, bump = 0, freq = 5) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), A = new THREE.Color(back), B = new THREE.Color(belly), C = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = Math.max(0, Math.sin(x * freq + z * 2.1) * Math.sin(y * freq * 1.1 + x) * Math.sin(z * freq + y * 1.7)); C.copy(A).lerp(B, Math.min(1, Math.max(0, -n.getY(i) * 1.1 + .1))).multiplyScalar(.72 + w * 1.1 + (y > 0 ? .1 : 0)); c.set([C.r, C.g, C.b], i * 3); const k = bump * w; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); return geo;
}
// relevo pintado uma vez só: escamas em leque (cobra) ou couro com verrugas (sapo)
const reliefs = {};
function relief(kind) {
  if (reliefs[kind]) return reliefs[kind]; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#444'; g.fillRect(0, 0, n, n);
  if (kind === 'scale') { const w = 32, h = 22; for (let y = n + h; y > -h * 2; y -= h) for (let x = -w; x < n + w; x += w) { const X = x + (Math.round(y / h) % 2 ? w / 2 : 0), q = g.createRadialGradient(X, y + 4, 2, X, y, w * .62); q.addColorStop(0, '#fff'); q.addColorStop(.72, '#8a8a8a'); q.addColorStop(1, '#000'); g.fillStyle = q; g.beginPath(); g.ellipse(X, y, w * .56, h * .95, 0, 0, 7); g.fill(); } }
  else for (let i = 0; i < 420; i++) { const x = (i * 97.3) % n, y = (i * 53.9 + i * i * .37) % n, r = 2 + (i * 7) % 9, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 3 ? '#d8d8d8' : '#fff'); q.addColorStop(.6, '#777'); q.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(kind === 'scale' ? 3 : 2, kind === 'scale' ? 2 : 1.4); return (reliefs[kind] = t);
}
const skin = (rough = .38, kind = 'scale', b = 5) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: .05, bumpMap: relief(kind), bumpScale: b, roughnessMap: relief(kind) });
function toad(H) {
  const { part, own } = H, m = own(skin(.75, 'wart', 7)), dark = own(new THREE.MeshStandardMaterial({ color: '#1c1a12', roughness: .5 })), body = new THREE.Group(); H.g.add(body); const P = (g, mt, x, y, z, par = body) => part(g, mt, x, y, z, par);
  P(hide(new THREE.SphereGeometry(1, 30, 22).scale(1.18, .82, 1.28), '#2e3420', '#6b6040', .16, 6), m, 0, .95, -.1);
  const head = new THREE.Group(); head.position.set(0, 1.12, .82); body.add(head); P(hide(new THREE.SphereGeometry(.86, 26, 16).scale(1.12, .56, .86), '#333a22', '#6f6444', .1, 7), m, 0, .08, .06, head);
  const jaw = new THREE.Group(); jaw.position.set(0, -.1, -.3); head.add(jaw); P(hide(new THREE.SphereGeometry(.84, 24, 12, 0, 6.283, 1.5, 1.7).scale(1.12, .5, .9), '#4a4630', '#7a6c4a', .05, 7), m, 0, .02, .36, jaw); P(new THREE.SphereGeometry(.72, 18, 8, 0, 6.283, 0, 1.6).scale(1.1, .08, .9), own(new THREE.MeshStandardMaterial({ color: '#5a1a1e', roughness: .25 })), 0, .03, .4, jaw);
  const sac = P(hide(new THREE.SphereGeometry(.5, 18, 12), '#7a6438', '#9a8450', 0), m, 0, .55, .95);
  for (const s of [-1, 1]) {
    P(hide(new THREE.SphereGeometry(.24, 14, 10), '#2e3420', '#3f4028', .03, 9), m, s * .5, .48, .16, head); P(new THREE.SphereGeometry(.13, 14, 10), glowOf(1.5, .55, .05), s * .57, .5, .3, head).castShadow = false; P(new THREE.BoxGeometry(.17, .035, .05), dark, s * .6, .5, .42, head).castShadow = false;
    const th = P(hide(new THREE.CapsuleGeometry(.34, .8, 5, 12), '#2c321e', '#5a5236', .09, 7), m, s * 1.08, .62, -.62); th.rotation.set(1.05, 0, s * -.5); const sh = P(hide(new THREE.CapsuleGeometry(.17, .85, 4, 10), '#2a301d', '#5a5236', .05, 8), m, s * 1.34, .3, -.2); sh.rotation.set(1.45, 0, s * .1);
    const arm = P(hide(new THREE.CapsuleGeometry(.17, .55, 4, 10), '#2c321e', '#5a5236', .05, 8), m, s * .86, .42, .72); arm.rotation.set(-.35, 0, s * .35);
    for (let i = -1; i < 2; i++) { const f = P(new THREE.ConeGeometry(.07, .42, 5), dark, s * .95 + i * .13, .06, 1.0); f.rotation.x = 1.5; f.rotation.z = -i * .35; const b = P(new THREE.ConeGeometry(.09, .6, 5), dark, s * 1.36 + i * .17, .06, .42); b.rotation.x = 1.5; b.rotation.z = -i * .4; }
  }
  for (let i = 0; i < 13; i++) { const a = -1.15 + i / 12 * 2.3, q = P(new THREE.ConeGeometry(.035, .2 + (i * 7 % 3) * .05, 5), dark, Math.sin(a) * .86, -.02, .06 + Math.cos(a) * .68, head); q.rotation.x = Math.PI; } // dentes finos, tortos
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .35 + (i % 4) * .17; P(new THREE.SphereGeometry(.07 + (i % 3) * .035, 8, 6), i % 3 ? m : own(new THREE.MeshStandardMaterial({ color: '#8fae3a', emissive: '#6a9a1a', emissiveIntensity: .7, roughness: .3 })), Math.cos(a) * r * 1.3, 1.66 - r * .28, -.2 + Math.sin(a) * r); } // glândulas de veneno
  H.g.userData.live = (e, dt, t) => { const s = .72 + Math.max(0, Math.sin(t * 2.6 + e.phase)) * .3; sac.scale.setScalar(s); const run = Math.min(1, (e.spd || 0) / 4), hop = run * Math.abs(Math.sin(t * 6 + e.phase)); body.position.y = hop * .5; body.rotation.x = -run * .12 + hop * .16; const bite = e.swing > 0 ? Math.sin(Math.min(1, e.swing / .7) * Math.PI) : 0; jaw.rotation.x = .06 + bite * .8; head.rotation.x = -bite * .35; };
}
const SCALE = ['#1a2620', '#5f6238'];
function serpentHead(P, own, s = 1) { // cabeça de víbora: focinho em cunha, crista de espinhos, presas e olhos que brilham
  const g = new THREE.Group(), m = own(skin(.32)), bone = own(new THREE.MeshStandardMaterial({ color: '#d8cfa8', roughness: .4 })), dark = own(new THREE.MeshStandardMaterial({ color: '#15100e', roughness: .5 })); const top = new THREE.Group(), jaw = new THREE.Group(); g.add(top, jaw); jaw.position.set(0, -.18, -.1);
  P(hide(new THREE.SphereGeometry(.72, 24, 16).scale(1, .62, 1.1), ...SCALE, .06, 9), m, 0, .08, 0, top); P(hide(new THREE.CylinderGeometry(.3, .62, 1.35, 16, 4).rotateX(Math.PI / 2).scale(1.05, .6, 1), ...SCALE, .05, 9), m, 0, .02, .95, top); P(hide(new THREE.CylinderGeometry(.24, .54, 1.5, 14, 3).rotateX(Math.PI / 2).scale(1.05, .34, 1), '#38422c', '#a89a62', .02, 9), m, 0, -.06, .78, jaw); P(hide(new THREE.SphereGeometry(.31, 16, 12).scale(1.04, .62, .8), ...SCALE, .04, 9), m, 0, .02, 1.62, top); P(hide(new THREE.SphereGeometry(.25, 14, 10).scale(1.04, .36, .7), '#38422c', '#8a7c50', .02, 9), m, 0, -.06, 1.52, jaw); for (const k of [-1, 1]) P(new THREE.SphereGeometry(.05, 8, 6), dark, k * .13, .14, 1.82, top);
  P(new THREE.SphereGeometry(.4, 14, 8).scale(1, .2, 1.7), own(new THREE.MeshStandardMaterial({ color: '#6a1418', emissive: '#4a0a0a', emissiveIntensity: .5, roughness: .25 })), 0, .04, .75, jaw);
  for (const k of [-1, 1]) { P(new THREE.SphereGeometry(.13, 12, 8), glowOf(3.4, 2.2, .3), k * .46, .3, .5, top).castShadow = false; const brow = P(new THREE.ConeGeometry(.16, .75, 5), dark, k * .46, .48, .2, top); brow.rotation.set(-1.1, 0, k * -.25); for (let i = 0; i < 4; i++) { const h = P(new THREE.ConeGeometry(.1 - i * .012, .85 - i * .14, 5), dark, k * (.34 + i * .1), .42 - i * .17, -.5, top); h.rotation.set(-1.9, 0, k * -.45); }
    const f = P(new THREE.ConeGeometry(.07, .55, 6), bone, k * .24, -.24, 1.42, top); f.rotation.x = 3.05; for (let i = 0; i < 4; i++) { const q = P(new THREE.ConeGeometry(.04, .2, 5), bone, k * (.3 + i * .05), -.2, 1.1 - i * .28, top); q.rotation.x = Math.PI; const r = P(new THREE.ConeGeometry(.04, .2, 5), bone, k * (.24 + i * .05), .16, 1.3 - i * .28, jaw); r.rotation.x = 0; } }
  g.scale.setScalar(s); g.userData = { jaw, top }; return g;
}
function hydraHead(H) { // pescoço de gomos que se curva; a cabeça olha para quem ataca
  const { part, own } = H, m = own(skin(.32)), dark = own(new THREE.MeshStandardMaterial({ color: '#15100e', roughness: .5 })), seg = [], N = 16, P = (g, mt, x, y, z, par) => part(g, mt, x, y, z, par || H.g);
  for (let i = 0; i < N; i++) { const r = .92 - i * .031, s = new THREE.Group(); H.g.add(s); P(hide(new THREE.SphereGeometry(r, 16, 11), ...SCALE, .05, 8), m, 0, 0, 0, s); const sp = P(new THREE.ConeGeometry(.13, .7 - i * .03, 5), dark, 0, .1, -r * .92, s); sp.rotation.x = -1.9; seg.push(s); }
  const head = serpentHead(P, own, 1.12); H.g.add(head); const mud = P(new THREE.TorusGeometry(1.25, .34, 8, 20).rotateX(Math.PI / 2), own(new THREE.MeshStandardMaterial({ color: '#2a2418', roughness: .35 })), 0, .08, 0); mud.castShadow = false;
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  H.g.userData.live = (e, dt, t) => {
    const q = t * 1.3 + e.phase * 6, bite = e.swing > 0 ? Math.sin(Math.min(1, (.7 - e.swing) / .7) * Math.PI) : 0, rise = Math.min(1, (e.born = (e.born || 0) + dt) * 1.4); // brota do lodo
    for (let i = 0; i < N; i++) { const k = i / (N - 1), a = Math.sin(q + k * 2.6) * .75 * k; seg[i].position.set(a, (.35 + k * 4.5 - bite * 2.1 * k * k) * rise - (1 - rise) * 1.2, Math.sin(k * 3.4) * -1.15 + k * k * (1.5 + bite * 3.4) + Math.cos(q * .8 + k * 2) * .25 * k); }
    v.copy(seg[N - 1].position); w.copy(seg[N - 3].position); head.position.copy(v).add({ x: 0, y: .25, z: .45 }); head.rotation.set((v.y - w.y) * -.05 + .22 + bite * .35, (v.x - w.x) * -.35, Math.sin(q * .7) * .1); head.userData.jaw.rotation.x = .1 + Math.max(0, Math.sin(q * 1.7)) * .12 + bite * .75; head.userData.top.rotation.x = -bite * .28;
  };
}
function hydra(H) { // o corpo meio enterrado: três tocos de pescoço, crista e o coração que só aparece quando se abre
  const { part, own } = H, m = own(skin(.32)), dark = own(new THREE.MeshStandardMaterial({ color: '#15100e', roughness: .5 })), P = (g, mt, x, y, z, par) => part(g, mt, x, y, z, par || H.g), body = new THREE.Group(); H.g.add(body);
  P(hide(new THREE.SphereGeometry(2.7, 36, 24).scale(1.15, .95, 1.35), ...SCALE, .16, 3.4), m, 0, 1.3, -.8, body); P(hide(new THREE.CapsuleGeometry(1.15, 3.2, 6, 16), ...SCALE, .1, 4), m, 0, .5, -4.4, body).rotation.x = 1.45;
  for (let i = 0; i < 9; i++) { const c = P(new THREE.ConeGeometry(.32 - i * .02, 1.6 - Math.abs(i - 3) * .16, 5), dark, 0, 3.75 - i * .36 - (i > 5 ? .3 : 0), .3 - i * .72, body); c.rotation.x = -.55; }
  for (const s of [-1, 0, 1]) { const n = P(hide(new THREE.CylinderGeometry(.78, 1.05, 1.5, 16, 3), ...SCALE, .06, 6), m, s * 1.75, 2.9 - Math.abs(s) * .45, 1.2, body); n.rotation.set(.75, 0, s * -.5); }
  for (const s of [-1, 1]) { const l = P(hide(new THREE.CapsuleGeometry(.62, 1.5, 5, 12), ...SCALE, .06, 6), m, s * 2.75, .7, .9, body); l.rotation.set(.7, 0, s * .55); for (let i = -1; i < 2; i++) { const c = P(new THREE.ConeGeometry(.14, .8, 5), dark, s * 3.05 + i * .32, .16, 2.2, body); c.rotation.x = 1.45; } }
  for (let i = 0; i < 34; i++) { const a = i * 2.4, u = .25 + (i / 34) * .75, y = 1.3 + 2.35 * Math.cos(u * 1.55), r = 2.75 * Math.sin(u * 1.55), x = Math.cos(a) * r * 1.08, z = -.8 + Math.sin(a) * r * 1.28; if (z > 1.3 && y < 3) continue; const q = P(new THREE.ConeGeometry(.2 + (i % 3) * .07, .5 + (i % 4) * .16, 5), dark, x, y, z, body); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x * .5, y - .6, (z + .8) * .5 - .5).normalize()); } // placas pontudas no lombo
  const ribs = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const r = P(new THREE.CapsuleGeometry(.16, 1.5, 4, 8), dark, s * .42, 1.9 - i * .42, 2.72 + (i === 1 ? .12 : 0) - (i === 3 ? .22 : 0), body); r.rotation.set(.15, 0, s * 1.35); r.userData.s = s; ribs.push(r); }
  const heart = P(new THREE.IcosahedronGeometry(.72, 2), glowOf(3.6, .5, .25), 0, 1.35, 2.55, body); heart.castShadow = false;
  H.g.userData.live = (e, dt, t) => { const open = online.run?.open > 0 ? 1 : 0; e.openK = (e.openK || 0) + (open - (e.openK || 0)) * Math.min(1, dt * 3); const b = 1 + Math.max(0, Math.sin(t * (open ? 7 : 2.6))) * .16; heart.scale.setScalar((.25 + e.openK * 1.05) * b); for (const r of ribs) { r.position.x = r.userData.s * (.42 + e.openK * .75); r.rotation.y = r.userData.s * e.openK * .7; } body.scale.set(1, 1 + Math.sin(t * 1.5) * .025, 1); body.rotation.x = e.swing > 0 ? Math.sin(e.swing * 4.5) * .06 : 0; if (e.openK > .4 && Math.random() < .5) glow.add(e.pos.x + rv(.6), e.pos.y + 1.4 + rv(.6), e.pos.z + rv(.6), rv(1.5), rand(1, 3), rv(1.5), .6, .5, .08, [3.4, .5, .2], [.4, 0, 0], 1, 0, 0); };
}
export function deepModel(type, H) { if (type === 'bogtoad') toad(H); else if (type === 'hydra_head') hydraHead(H); else if (type === 'hydra') hydra(H); else if (type === 'watcher') watcher(H); else skyModel(type, H); }
function watcher(H) { // um olho do tamanho de uma pessoa, preso por nervos, boiando no ar
  const { part, own } = H, b = new THREE.Group(), P = (g, m, x, y, z, p) => part(g, m, x, y, z, p || b), c = document.createElement('canvas'); H.g.add(b); c.width = 512; c.height = 256; const g = c.getContext('2d'); { const w = g.createRadialGradient(384, 128, 50, 384, 128, 260); w.addColorStop(0, '#b8a27c'); w.addColorStop(.4, '#8a5a46'); w.addColorStop(1, '#4a1a1a'); g.fillStyle = w; g.fillRect(0, 0, 512, 256); } g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const a = i * 2.399, R = 150 + (i * 17) % 60; g.strokeStyle = i % 3 ? '#a01a1e' : '#5a0a10'; g.beginPath(); for (let k = 0; k < 9; k++) { const q = R - k * (R - 58) / 8, b = a + Math.sin(i * 3 + k * 1.9) * .09, x = 384 + Math.cos(b) * q, y = 128 + Math.sin(b) * q * .8; g.lineWidth = 3.4 - k * .35; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } // veias que correm para a íris
  const q = g.createRadialGradient(384, 128, 4, 384, 128, 62); q.addColorStop(0, '#000'); q.addColorStop(.3, '#050202'); q.addColorStop(.36, '#ffb020'); q.addColorStop(.62, '#d8341a'); q.addColorStop(.92, '#3a0606'); q.addColorStop(1, 'rgba(60,6,6,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(384, 128, 62, 62, 0, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.ellipse(384, 128, 9, 40, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const eye = P(new THREE.SphereGeometry(.92, 32, 22), own(new THREE.MeshStandardMaterial({ map: t, roughness: .16, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })), 0, 0, 0); eye.rotation.y = Math.PI; const ball = new THREE.Group(); b.add(ball); ball.add(eye);
  const flesh = own(skin(.4, 'wart', 6)), lid = P(hide(new THREE.SphereGeometry(1.03, 26, 14, 0, 6.283, 0, 1.32), '#4a1418', '#6a2a24', .05, 8), flesh, 0, 0, 0), low = P(hide(new THREE.SphereGeometry(1.03, 26, 12, 0, 6.283, 2.05, 1.1), '#4a1418', '#6a2a24', .05, 8), flesh, 0, 0, 0); low.rotation.x = -.12;
  const nerves = []; for (let i = 0; i < 9; i++) { const a = i * .7, n = new THREE.Group(); n.position.set(Math.cos(a) * .4, -.7, Math.sin(a) * .4 - .2); b.add(n); const list = []; for (let k = 0; k < 6; k++) list.push(P(hide(new THREE.SphereGeometry(.17 - k * .018, 8, 6).scale(1, 2.1, 1), '#5a1a1c', '#7a3028'), flesh, 0, -k * .26, 0, n)); nerves.push({ list, a }); }
  H.g.userData.live = (e, dt, t2) => { b.position.y = 3.4 + Math.sin(t2 * 1.5 + e.phase) * .35; const w = e.swing > 0 ? 1 : 0; lid.rotation.x = .18 - w * .6 + (Math.sin(t2 * .9 + e.phase * 3) > .97 ? .6 : 0); ball.rotation.y = Math.sin(t2 * .8 + e.phase) * .18; ball.rotation.x = .12; for (const n of nerves) n.list.forEach((s, k) => { s.position.x = Math.sin(t2 * 2 + n.a * 2 + k * .7) * .06 * k + Math.cos(n.a) * .05 * k; s.position.z = Math.cos(t2 * 1.7 + n.a + k * .6) * .06 * k + Math.sin(n.a) * .05 * k; }); };
}
// ---------- pele dos modelos .glb ----------
const COAT = { drowned: [[1.5, 2, 1.9], '#1d5a5a', .3, .28], hag: [[1.25, 1.5, .85], '#2a4a12', .25, .7], kingsguard: [[1.9, 1.8, 1.55], '#2a2a3a', .2, .3], nameless: [[.62, .58, .72], '#1a1030', .5, .24], devourer: [[.5, .34, .36], '#6a1406', .2, .42], ...SKY_COAT };
export function coat(type, inst, g) {
  if (type === 'lost_soul') { const m = new THREE.MeshStandardMaterial({ color: '#8fd8e8', emissive: '#1f7a92', emissiveIntensity: .9, transparent: true, opacity: .46, roughness: .4 }); inst.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; } }); g.userData.live = (e, dt, t) => { m.opacity = .36 + .16 * Math.sin(t * 3 + e.phase); if (Math.random() < .4) glow.add(e.pos.x + rv(.4), e.pos.y + rand(0, 2), e.pos.z + rv(.4), rv(.2), rand(.4, 1.2), rv(.2), rand(.6, 1.1), .34, .05, [.6, 1.8, 2.4], [.05, .3, .4], .8, 0, 0); }; return; } // o mesmo corpo do afogado, feito de luz fria
  const c = COAT[type]; if (!c) return; const tint = new THREE.Color(...c[0]); inst.traverse(o => { if (!o.isMesh || !o.material) return; const one = m => { const k = m.clone(); k.color?.multiply(tint); if (k.emissive) { k.emissive.set(c[1]); k.emissiveIntensity = c[2]; } if ('roughness' in k) k.roughness = c[3]; return k; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  const h = (g.userData.tall || 2) / 2; if (type in SKY_COAT) { skyCoat(type, g, h); return; }
  const head = g.__glbSockets?.head, hand = g.__glbSockets?.rightHand, sc = o => { const w = new THREE.Vector3(); o.updateWorldMatrix(true, false); o.getWorldScale(w); const gw = new THREE.Vector3(); g.getWorldScale(gw); return h * gw.x / (w.x || 1); };
  const steel = c2 => new THREE.MeshStandardMaterial({ color: c2, metalness: .92, roughness: .28 }), hold = (bone, o) => { if (!bone) return; o.scale.setScalar(sc(bone)); bone.add(o); o.traverse(m => { m.castShadow = true; }); };
  if (type === 'devourer') { // sete coroas roubadas giram em volta dele, e a barriga tem uma boca
    const gold = steel('#c9a14a'); gold.emissive.set('#5a3408'); gold.emissiveIntensity = .5; gold.side = THREE.DoubleSide; const ring = new THREE.Group(); ring.position.y = 1.72 * h; ring.scale.setScalar(h); g.add(ring); ring.userData.__keepVisible = true; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, c = new THREE.Group(); c.position.set(Math.cos(a) * .95, Math.sin(a * 2) * .12, Math.sin(a) * .95); c.rotation.set(.3, a, .2); c.add(new THREE.Mesh(new THREE.CylinderGeometry(.13, .11, .08, 12, 1, true), gold)); for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.024, .13, 4), gold); p.position.set(Math.cos(k * 1.047) * .125, .09, Math.sin(k * 1.047) * .125); c.add(p); } ring.add(c); }
    g.userData.live = (e, dt, t) => { ring.rotation.y += dt * (e.phase3 ? 2.4 : .7); ring.position.y = 1.72 * h + Math.sin(t * 1.4) * .08; };
  }
  if (type === 'kingsguard' || type === 'nameless') { // no lugar do rosto, uma chapa lisa. Na mão, uma espada longa
    const king = type === 'nameless', f = new THREE.Group(), mask = new THREE.Mesh(new THREE.SphereGeometry(.132, 18, 14).scale(.92, 1.25, 1.05), king ? new THREE.MeshBasicMaterial({ color: '#020204' }) : steel('#c8cad2')); mask.position.set(0, .085, .045); f.add(mask);
    if (king) { const gold = steel('#c9a14a'); gold.emissive.set('#5a3408'); gold.emissiveIntensity = .4; const band = new THREE.Mesh(new THREE.CylinderGeometry(.15, .135, .07, 18, 1, true), gold); band.material.side = THREE.DoubleSide; band.position.set(0, .2, 0); f.add(band); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, p = new THREE.Mesh(new THREE.ConeGeometry(.024, i % 2 ? .12 : .21, 4), gold); p.position.set(Math.cos(a) * .148, .27, Math.sin(a) * .148); f.add(p); } }
    hold(head, f); if (king) { // manto comprido, rasgado na barra, preso nos ombros
      const cg = new THREE.CylinderGeometry(.24, .62, 1.62, 18, 10, true, Math.PI * .62, Math.PI * .76), P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getX(i), P.getZ(i)), low = (.81 - y) / 1.62, k = 1 + Math.sin(a * 9) * .07 * low; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); if (y < -.8) P.setY(i, y + Math.abs(Math.sin(a * 13)) * .2); } cg.computeVertexNormals();
      const cape = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: '#2a0a10', roughness: .85, side: THREE.DoubleSide, emissive: '#1a0408', emissiveIntensity: .5 })); cape.position.set(0, .72 * h, .02 * h); cape.scale.setScalar(h); cape.castShadow = true; cape.userData.__keepVisible = true; g.add(cape); g.userData.live = (e, dt, t) => { cape.rotation.x = Math.sin(t * 1.4) * .03 + Math.min(.3, (e.spd || 0) * .05); }; }
    const sw = new THREE.Group(), L = king ? 1.75 : 1.25, bl = new THREE.Mesh(new THREE.BoxGeometry(king ? .15 : .08, L, .02), king ? new THREE.MeshStandardMaterial({ color: '#1a1c26', metalness: .9, roughness: .2, emissive: '#5a4a8a', emissiveIntensity: .25 }) : steel('#a8adb8')); bl.position.y = L / 2 + .12; const tip = new THREE.Mesh(new THREE.ConeGeometry(king ? .106 : .057, .2, 4).rotateY(Math.PI / 4).scale(1, 1, .16), bl.material); tip.position.y = L + .22; const gd = new THREE.Mesh(new THREE.BoxGeometry(king ? .46 : .3, .05, .07), steel('#8a6a34')); gd.position.y = .1; const gr = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 7), steel('#2a2018')); gr.position.y = -.05; sw.add(bl, tip, gd, gr); sw.rotation.set(1.45, 0, 0); hold(hand, sw);
  }
}
