// Companheiro de batalha: lobo, corvo ou esqueleto. Anda com o herói e SÓ ataca quando o jogador aperta o botão (o servidor confere: Zone.Wild.cs).
// @imports-begin
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { createContactShadow } from '../world/contact_shadows.js';
import { scene } from '../core/engine.js';
import { dust, smk, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { crescent, decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { S, player } from '../state.js';
import { online } from './state.js';
import { banner } from '../ui/hud.js';
import { softTarget } from '../magic/class_skills.js';
import { closePanel, mkBtn, mkEl, openPanel } from './ui.js';
// @imports-end
const TAU = Math.PI * 2, cl = v => Math.max(0, Math.min(1, v)), live = new Map(); let readyAt = 0, btn = null, hold = 0;
export const PET_COLOR = { lobo: '#c9b28a', corvo: '#8b93b8', esqueleto: '#cfc6ae' };
const std = o => new THREE.MeshStandardMaterial(o);
// ---------- corvo: penas em camadas, bate asa de verdade ----------
function crow() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); const ink = std({ color: '#262834', roughness: .42, metalness: .2, side: THREE.DoubleSide }), sheen = std({ color: '#2f3347', roughness: .32, metalness: .35, side: THREE.DoubleSide }), horn = std({ color: '#2c2a28', roughness: .35 }), eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .5, .3) });
  const P = (geo, m, x, y, z, par = b) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; par.add(q); return q; };
  const body = [new THREE.SphereGeometry(.13, 16, 12).scale(.72, .78, 1.6)]; for (let i = 0; i < 9; i++) body.push(new THREE.ConeGeometry(.035, .15, 4).scale(1, 1, .4).rotateX(-1.9).translate(Math.sin(i * 2.4) * .08, .04 + Math.cos(i * 2.4) * .05, -.03 - i * .012)); P(mergeGeometries(body.map(x => x.index ? x.toNonIndexed() : x)), ink, 0, 0, 0);
  const hd = new THREE.Group(); hd.position.set(0, .1, .2); b.add(hd); P(new THREE.SphereGeometry(.068, 14, 11).scale(.9, .95, 1.1), sheen, 0, .02, 0, hd); P(new THREE.ConeGeometry(.032, .19, 6).rotateX(Math.PI / 2 + .12).scale(.8, 1.1, 1), horn, 0, .005, .14, hd); for (const s of [-1, 1]) P(new THREE.SphereGeometry(.014, 7, 6), eye, s * .054, .034, .04, hd);
  const tail = []; for (let i = -2; i < 3; i++) tail.push(new THREE.PlaneGeometry(.055, .32).rotateX(-Math.PI / 2).translate(0, 0, -.16).rotateY(i * .17)); P(mergeGeometries(tail), ink, 0, 0, -.2);
  const wings = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .09, .05, .05); b.add(a); const f = (n, l0, x0, dx, m, par) => { const L = []; for (let i = 0; i < n; i++) { const l = l0 * (1 - Math.abs(i / n - .55) * .35); L.push(new THREE.PlaneGeometry(.062, l).rotateX(-Math.PI / 2).translate(0, -i * .002, -l / 2 + .05).rotateY(s * -(i / n) * .5).translate(s * (x0 + i * dx), 0, 0)); } P(mergeGeometries(L), m, 0, 0, 0, par); }; f(7, .27, .02, .042, sheen, a); const o = new THREE.Group(); o.position.x = s * .3; a.add(o); f(8, .36, .01, .04, ink, o); return [a, o, s]; });
  g.userData.fly = (t, k, glide) => { const f = Math.sin(t * 17) * k; for (const [a, o, s] of wings) { a.rotation.z = s * (.12 + f * .8 - glide * .1); o.rotation.z = s * (f * .55 - .1); const fold = 1 - Math.max(k, glide); a.rotation.y = s * fold * 1.3; o.rotation.y = s * fold * .32; a.rotation.z = a.rotation.z * (1 - fold) - s * fold * .22; a.rotation.x = 0; } b.position.y = -f * .04; hd.rotation.y = Math.sin(t * 1.3) * .5 * (1 - k); }; return g;
}
const BODY = { lobo: ['mob_wolf', 1.12], esqueleto: ['mob_skeleton', 1.72] };
function make(kind) { const g = new THREE.Group(), f = { kind, g, pos: new THREE.Vector3(), yaw: 0, spd: 0, go: null, ph: Math.random() * 6 }; if (kind === 'corvo') { const c = crow(); c.scale.setScalar(.95); g.add(c); f.crow = c; } else attachGlbToGroup(g, BODY[kind][0], { targetHeight: BODY[kind][1] }); g.add(createContactShadow(kind === 'corvo' ? .3 : .55, .6)); scene.add(g); return f; }
function free(id) { const f = live.get(id); if (!f) return; live.delete(id); f.g.__glbAnim?.dispose?.(); scene.remove(f.g); }
const puff = (p, c, n = 14) => { for (let i = 0; i < n; i++) smk.add(p.x + rv(.4), p.y + rand(0, 1), p.z + rv(.4), rv(1.4), rand(.2, 1.4), rv(1.4), rand(.5, 1), .3, 1, c, c.map(v => v * .4), .5, 0, 0); };
// ---------- o golpe, visto por quem estiver perto ----------
function bitten(f, e, n) {
  const c = e.pos.clone().setY(e.pos.y + (e.height || 2) * .5), yaw = Math.atan2(f.pos.x - e.pos.x, f.pos.z - e.pos.z); f.g.__glbAnim?.play('attack', .06, true); e.flash = .7; e.flinch = 1;
  if (f.kind === 'lobo') { crescent(e.pos, yaw + Math.PI, { r: 1.25, color: '#ffd0b0', tilt: .9 - n * .9, life: .2, y: 1 }); crescent(e.pos, yaw + Math.PI, { r: 1.05, color: '#c02a20', tilt: 1.1 - n * .9, life: .24, y: .9 }); sparks(c, 9, [1.6, .12, .08], 7, .5); sound.petBite?.(e.pos); }
  else if (f.kind === 'corvo') { for (let i = 0; i < 3; i++) crescent(e.pos, yaw + Math.PI, { r: .9 + i * .16, color: '#b9c3ff', tilt: .5 + i * .22, life: .22, y: (e.height || 2) * .72 }); puff(c, [.05, .05, .09], 16); sparks(c, 10, [1.2, 1.3, 2.6], 8, .5); sound.petCrow?.(e.pos); }
  else { const q = V(e.pos.x, groundY(e.pos.x, e.pos.z), e.pos.z); crescent(e.pos, yaw + Math.PI, { r: 2, color: '#e8dfc4', tilt: Math.PI / 2, life: .26, y: 1.2 }); decal('crack', q, 3.2, 2.4, '#d8cba0'); shockRing(q, [1.8, 1.6, 1.1], .5, 4.4, .3, .3); dust(q, 9, 2, 2); sparks(c, 14, [2.2, 1.9, 1.2], 9, .5); sound.petBone?.(e.pos); if (distXZ(e.pos, player) < 12) S.shake = Math.max(S.shake, .3); }
}
export function onPet(id, what, a, b) {
  const mine = id === online.pid; if (what === 'pick') { const f = live.get(mine ? 'me' : id); if (f) puff(f.pos, [.2, .2, .26]); if (mine && a) { sound.perk(); banner(`🐾 ${online.cat.pets.find(p => p.id === a)?.name}: ao seu lado. Aperte o botão para ele atacar`, 3.4); } return; }
  const f = live.get(mine ? 'me' : id), e = online.mobOf?.(a); if (mine) readyAt = performance.now() + b * 1000; if (!f || !e) return; f.go = { e, t: 0, n: 0, from: f.pos.clone(), hits: online.cat.pets.find(p => p.id === f.kind)?.hits || 1 }; sound.petGo?.(f.kind, f.pos);
}
function follow(f, w, dt, t) {
  const far = Math.hypot(w.x - f.pos.x, w.z - f.pos.z); if (far > 26 || !f.on) { f.pos.set(w.x + 1, w.y, w.z + 1); f.on = true; f.go = null; }
  const bx = Math.sin(w.yaw), bz = Math.cos(w.yaw), rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw); let tx, tz, y;
  if (f.go) {
    const G = f.go, e = G.e; G.t += dt; const crowd = f.kind === 'corvo', r = crowd ? .2 : (e.radius || .8) + .55, a = Math.atan2(G.from.x - e.pos.x, G.from.z - e.pos.z) + (f.kind === 'lobo' ? Math.max(0, G.n - 1) * 1.9 : 0), k = cl(G.t / .5), s = k * k * (3 - 2 * k), ex = e.pos.x + Math.sin(a) * r, ez = e.pos.z + Math.cos(a) * r;
    if (G.n < 1) { tx = G.from.x + (ex - G.from.x) * s; tz = G.from.z + (ez - G.from.z) * s; } else { const q = 1 - Math.exp(-dt * 12); tx = f.pos.x + (ex - f.pos.x) * q; tz = f.pos.z + (ez - f.pos.z) * q; }
    y = groundY(tx, tz); if (crowd) y = G.n < 1 ? G.from.y + (e.pos.y + (e.height || 2) * .85 - G.from.y) * s + Math.sin(k * Math.PI) * 3.4 : f.pos.y + dt * 5; else if (G.n < 1) y += Math.sin(cl((k - .55) / .45) * Math.PI) * 1.1; // bote final
    f.spd = 9; f.yaw = Math.atan2(e.pos.x - tx, e.pos.z - tz); if (G.t >= .5 + G.n * .32 && G.n < G.hits) { bitten(f, e, G.n); G.n++; } if (G.n >= G.hits && G.t > .5 + G.hits * .32 + .3 || e.alive === false) f.go = null;
  } else if (f.kind === 'corvo') { const still = w.v < .6, o = t * .8 + f.ph; tx = still ? w.x + rx * .34 - bx * .02 : w.x + rx * 1.1 + Math.cos(o) * .5 + bx * .7; tz = still ? w.z + rz * .34 - bz * .02 : w.z + rz * 1.1 + Math.sin(o) * .5 + bz * .7; y = w.y + (still ? 1.7 : 2.5 + Math.sin(t * 2) * .14); const q = 1 - Math.exp(-dt * (still ? 5 : 4)); tx = f.pos.x + (tx - f.pos.x) * q; tz = f.pos.z + (tz - f.pos.z) * q; y = f.pos.y + (y - f.pos.y) * q; f.perch = (f.perch || 0) + ((still && Math.hypot(tx - w.x - rx * .34, tz - w.z - rz * .34) < .18 ? 1 : 0) - (f.perch || 0)) * Math.min(1, dt * 6); f.yaw = f.perch > .5 || still ? w.yaw + Math.PI : Math.atan2(tx - f.pos.x, tz - f.pos.z); }
  else { const gx = w.x + rx * 1.35 + bx * 1.2, gz = w.z + rz * 1.35 + bz * 1.2, dx = gx - f.pos.x, dz = gz - f.pos.z, d = Math.hypot(dx, dz), run = f.run = d > (f.run ? .25 : 1) , v = run ? Math.min(17, Math.max(1.4, d * 3.6)) : 0, st = Math.min(d, v * dt); tx = f.pos.x + (d > .01 ? dx / d * st : 0); tz = f.pos.z + (d > .01 ? dz / d * st : 0); y = groundY(tx, tz); f.spd += (v - f.spd) * Math.min(1, dt * 9); if (v > .5) f.yaw = Math.atan2(dx, dz); }
  f.pos.set(tx, y, tz); f.g.position.copy(f.pos); let dy = f.yaw - f.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.g.rotation.y += dy * Math.min(1, dt * 11);
  if (f.crow) { const k = f.go ? (f.go.n < 1 && f.go.t > .2 ? .25 : 1) : 1 - (f.perch || 0); f.crow.userData.fly(t + f.ph, k, f.go && f.go.n < 1 ? .9 : 0); f.crow.rotation.x = f.go && f.go.n < 1 ? .7 * cl(f.go.t / .5 * 2 - .8) : 0; } else if (!f.go || f.go.n < 1) f.g.__glbAnim?.move(f.go ? 8 : f.spd);
}
export function tickCompanions(dt, others) {
  const me = online.me, t = performance.now() / 1000; drawButton(me); if (!online.on || !S.playing) { for (const id of [...live.keys()]) free(id); return; }
  const keep = (id, kind, w) => { let f = live.get(id); if (f && f.kind !== kind) { free(id); f = null; } if (!kind || !(kind === 'corvo' || BODY[kind])) return; if (!f) { f = make(kind); live.set(id, f); } f.seen = t; w.v = f.px === undefined ? 0 : Math.hypot(w.x - f.px, w.z - f.pz) / Math.max(.001, dt); f.v = (f.v || 0) + (w.v - (f.v || 0)) * .2; w.v = f.v; f.px = w.x; f.pz = w.z; f.g.visible = w.show; if (w.show) follow(f, w, dt, t); else f.on = false; };
  if (me) keep('me', me.pet, { x: player.x, y: groundY(player.x, player.z) + (player.jump || 0), z: player.z, yaw: player.yaw, show: !online.dead && !['arena', 'vale', 'casa'].includes(me.place) && !me.mount });
  for (const o of others.values()) keep(o.id, o.pet, { x: o.g.position.x, y: o.g.position.y, z: o.g.position.z, yaw: o.g.rotation.y + Math.PI, show: o.g.visible && !o.horse && distXZ(o.g.position, player) < 45 }); for (const [id, f] of live) if (f.seen !== t) free(id);
}
// ---------- botão: toque = ataque; segurar = trocar de companheiro ----------
export function petAttack() {
  const me = online.me; if (!me || online.dead) return; if (!me.pet) { openPets(); return; } const D = online.cat.pets.find(p => p.id === me.pet); if (performance.now() < readyAt) return;
  const e = softTarget(D.range, .5); if (!e?.netId) { sound.nomana(); banner(`${D.icon} Mire num inimigo e aperte de novo`, 1.6); return; } online.act('Act', 'pet', ['go', String(e.netId)]);
}
function drawButton(me) {
  const show = online.on && S.playing && me && me.lv >= (online.cat?.petLv || 10) && !online.dead && !['arena', 'vale', 'casa'].includes(me.place); if (!btn) {
    if (!show) return; btn = document.createElement('button'); btn.id = 'petbtn'; btn.title = 'Companheiro (tecla ,): toque para atacar, segure para trocar'; const ic = document.createElement('span'), cd = document.createElement('b'); btn.append(ic, cd); btn.ic = ic; btn.cd = cd; document.body.append(btn);
    btn.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); hold = setTimeout(() => { hold = 0; openPets(); }, 480); }; btn.onpointerup = e => { e.stopPropagation(); if (hold) { clearTimeout(hold); hold = 0; petAttack(); } }; btn.onpointercancel = btn.onpointerleave = () => { clearTimeout(hold); hold = 0; }; btn.oncontextmenu = e => e.preventDefault(); addEventListener('keydown', e => { if (e.code === 'Comma' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') && !btn.hidden) petAttack(); });
  }
  btn.hidden = !show; if (!show) return; const ic = online.cat.pets.find(p => p.id === me.pet)?.icon || '🐾', left = me.pet ? Math.max(0, (readyAt - performance.now()) / 1000) : 0, tx = left > 0 ? left.toFixed(left < 3 ? 1 : 0) : ''; if (btn.ic.textContent !== ic) btn.ic.textContent = ic; if (btn.cd.textContent !== tx) { btn.cd.textContent = tx; btn.classList.toggle('cool', !!tx); }
}
export function openPets() {
  if (!online.me) return; openPanel('🐾 Companheiro de batalha', b => {
    const me = online.me, low = me.lv < online.cat.petLv; b.append(mkEl('p', 'on-sum', low ? `Abre no nível ${online.cat.petLv}.` : 'Ele anda com você e só ataca quando você aperta o botão. Segure o botão para voltar aqui.'));
    const g = mkEl('div', 'pet-three'); for (const p of online.cat.pets) { const on = me.pet === p.id, x = mkBtn('', () => { online.act('Act', 'pet', ['pick', p.id]); closePanel(); }, `spec-card${on ? ' on' : ''}${low ? ' low' : ''}`); x.style.setProperty('--sc', PET_COLOR[p.id]); x.append(mkEl('i', '', p.icon), mkEl('b', '', p.name), mkEl('small', '', p.text), mkEl('small', 'sg', `⏳ ${p.cd} s · 🎯 ${p.range} m`), mkEl('span', '', on ? '✔ Com você' : 'Levar comigo')); x.disabled = low || on; g.append(x); } b.append(g);
    if (me.pet) b.append(mkBtn('Seguir sem companheiro', () => { online.act('Act', 'pet', ['pick', '']); closePanel(); }));
  });
}
