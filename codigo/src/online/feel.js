// v173: "o golpe sentido". UM ponto (hitImpact) recebe cada acerto CONFIRMADO pelo servidor e decide, pela força (feel_calc.js),
// @imports-begin
import * as THREE from 'three';
import { CHAIN_LOOK, GAP_HIT_MS, JOLT_T, RECOIL_T, SIGNATURE, chordFreqs, feelLevel, feelPlan, groupGrow, hdr, hitForce, joltAt, newGate, numGroup, numStyle, recoilAt, signOf, soundPlan, stopGate, wordGate } from './feel_calc.js';
import { settings } from '../core/settings.js';
import { dust, flashLight, glow, smk } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { buildArrow } from '../fx/armrig.js';
import { scene } from '../core/engine.js';
import { warm } from '../core/lighten.js';
import { nz, sound, tn, vol } from '../core/audio.js';
import { smp } from '../core/samples.js';
import { elemColor } from './marks_calc.js';
import { crescent, decal } from '../fx/classfx.js';
import { rumble } from '../ui/feedback.js';
import { tr } from '../ui/i18n.js';
import { popDmg } from '../ui/hud.js';
import { distXZ } from '../core/util.js';
import { CHAINS } from './chain_hint.js';
import { eyeWarm } from './looks.js';
// @imports-end
// o que a tela faz junto: pausa curtíssima, tranco da câmera na direção do golpe, recuo e clarão do alvo, número, som em camadas
// e a assinatura da classe. Nada aqui muda regra: é só o que se vê e se ouve.
// LEVE: tudo o que aparece sai de piscinas montadas UMA vez (anéis, mordidas, fios de sombra, flechas cravadas) ou do pool de partículas.
// Nenhuma malha, material, geometria ou textura nasce por golpe; nada é descartado (os programas de shader ficam prontos).
const root = new THREE.Group(); root.name = 'feel'; root.userData.__keepVisible = true;
let built = false, warmN = 0, extra = null;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Object3D(), _z = new THREE.Vector3(0, 0, 1), _k = new THREE.Color(), _c1 = [0, 0, 0], NONE = {};
const gate = newGate(), jolt = { t: 9, a: 0, x: 0, z: 0 }, words = new Map(), groups = new Map(), tally = { hits: 0, stops: 0, words: 0, bites: 0, wisps: 0, arrows: 0, rings: 0, traits: 0, kills: 0, chains: 0, accents: 0 };
const hdrMemo = new Map(), rgb = css => { let v = hdrMemo.get(css); if (!v) { v = hdr(css); hdrMemo.set(css, v); } return v; };
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** Nível do ajuste "Impacto dos golpes" que vale agora. */
export const feelNow = () => feelLevel(settings.feel, settings.calm, !!reduced?.matches);
const dim = (c, k) => { _c1[0] = c[0] * k; _c1[1] = c[1] * k; _c1[2] = c[2] * k; return _c1; };
// fagulhas do pool, jogadas para o lado do golpe (dx, dz) e sem criar lista nenhuma
function burst(x, y, z, dx, dz, n, c, speed, life = .5, size = .32, grav = 14) { const d = dim(c, .3); for (let i = 0; i < n; i++) glow.add(x, y, z, dx * speed * rand(.2, .9) + rv(speed * .55), rand(0, speed), dz * speed * rand(.2, .9) + rv(speed * .55), life * rand(.45, 1), size, .08, c, d, 1, .5, grav); }

// ---------- anéis (chão) ----------
const RING_GEO = new THREE.RingGeometry(.8, 1, 40).rotateX(-Math.PI / 2), RINGS = 6, rings = []; let ringM = null; // malha instanciada: todos os anéis = 1 chamada de desenho
function ring(x, y, z, css, r0, r1, life) {
  let o = rings[0]; for (const q of rings) { if (q.life <= 0) { o = q; break; } if (q.life < o.life) o = q; }
  o.life = o.max = life; o.r0 = r0; o.r1 = r1; o.x = x; o.y = y + .14; o.z = z; o.c.set(css); tally.rings++;
}
function tickRings(dt) {
  let n = 0;
  for (const o of rings) {
    if (o.life <= 0) continue; o.life -= dt; if (o.life <= 0) continue; const k = 1 - o.life / o.max, f = (1 - k) * (1 - k) * .9;
    _o.position.set(o.x, o.y, o.z); _o.quaternion.identity(); _o.scale.setScalar(o.r0 + (o.r1 - o.r0) * (1 - (1 - k) * (1 - k))); _o.updateMatrix(); ringM.setMatrixAt(n, _o.matrix); ringM.setColorAt(n, _k.copy(o.c).multiplyScalar(f)); n++; // soma de luz: apagar é escurecer a cor
  }
  ringM.count = n; ringM.visible = n > 0; if (n) { ringM.instanceMatrix.needsUpdate = true; ringM.instanceColor.needsUpdate = true; }
}
// ---------- Mago das Trevas: a sombra que morde e volta ----------
// Uma boca de sombra: duas fileiras de presas (a de baixo é a de cima espelhada) num arco escuro. Abre em volta do alvo, fecha de uma vez
// e se desfaz em fios que correm de volta para o mago. Geometria montada uma vez; todas as bocas saem de UMA malha instanciada (um material só).
function jawGeo() {
  const parts = [], N = 7, col = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = f(p.getY(i)); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g; };
  for (let i = 0; i < N; i++) { // presas: as do meio maiores; a ponta (para baixo) clara, a raiz some no escuro
    const u = i / (N - 1) - .5, a = u * 2.1, big = 1 - Math.abs(u) * 1.15, h = .3 + .42 * big, c = new THREE.ConeGeometry(.06 + .055 * big, h, 5).toNonIndexed(); c.rotateX(Math.PI);
    col(c, y => { const k = Math.max(0, Math.min(1, .5 - y / h)); return [.05 + 1.9 * k * k, .0 + 1.05 * k * k, .09 + 2.5 * k * k]; }); c.translate(Math.sin(a) * .62, .3 * Math.cos(a) + .06 - h / 2, 0); parts.push(c);
  }
  const P = [], S = 14; for (let i = 0; i < S; i++) { const a0 = (i / S - .5) * 2.5, a1 = ((i + 1) / S - .5) * 2.5, q = (a, r) => [Math.sin(a) * r, .3 * Math.cos(a) * (r / .62) + .06, 0]; P.push(...q(a0, .6), ...q(a1, .6), ...q(a1, .86), ...q(a0, .6), ...q(a1, .86), ...q(a0, .86)); } // a gengiva: um arco de sombra
  const gum = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); col(gum, () => [.03, 0, .06]); parts.push(gum);
  const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g;
}
const BITES = 4, bites = [], wisps = []; let biteM = null; // malha instanciada: as duas fileiras de presas de todas as bocas = 1 chamada de desenho
/** A mordida. to: para quem os fios voltam (posição do mago; null = o herói desta tela). n: quantos fios. */
function bite(x, y, z, dx, dz, s, n, to) {
  let o = bites[0]; for (const q of bites) { if (q.t >= q.life) { o = q; break; } if (q.t > o.t) o = q; }
  o.t = 0; o.s = s; o.bit = false; o.n = n; o.to = to; o.x = x; o.y = y; o.z = z; _o.position.set(x, y, z); _a.set(x - dx, y, z - dz); _o.lookAt(_a); o.q.copy(_o.quaternion); tally.bites++; // a boca abre virada para quem lançou
}
function wisp(x, y, z, to, c) {
  let o = null; for (const q of wisps) if (!q.on) { o = q; break; } if (!o) return;
  o.on = true; o.t = 0; o.x = x; o.y = y; o.z = z; o.vx = rv(4.5); o.vy = rand(2.5, 5.5); o.vz = rv(4.5); o.to = to; o.c = c; tally.wisps++;
}
function tickBites(dt) {
  let n = 0;
  for (const o of bites) {
    if (o.t >= o.life) continue; o.t += dt; if (o.t >= o.life) continue;
    const shut = Math.min(1, o.t / .09), k = shut * shut, gap = .62 * (1 - k), fade = o.t < .17 ? 1 : 1 - (o.t - .17) / (o.life - .17), punch = o.t > .09 ? 1 + .16 * Math.max(0, 1 - (o.t - .09) / .08) : 1, sc = o.s * punch * (.7 + .3 * shut) * Math.min(1, o.t / .04) * (.35 + .65 * fade);
    _k.setScalar(fade); // a sombra não fica transparente: escurece e encolhe até sumir
    for (let j = 0; j < 2; j++) { const up = j ? -1 : 1; _a.set(0, up * gap * sc, 0).applyQuaternion(o.q); _o.position.set(o.x + _a.x, o.y + _a.y, o.z + _a.z); _o.quaternion.copy(o.q); _o.scale.set(sc, up * sc, sc); _o.updateMatrix(); biteM.setMatrixAt(n, _o.matrix); biteM.setColorAt(n, _k); n++; }
    if (!o.bit && o.t >= .09) { o.bit = true; burst(o.x, o.y, o.z, 0, 0, 6 + o.n * 3, SIGNATURE.dark_mage.rgb, 5, .4, .3, 3); for (let i = 0; i < o.n; i++) wisp(o.x, o.y, o.z, o.to, SIGNATURE.dark_mage.rgb); } // fechou: o que sobrou da sombra corre de volta
  }
  biteM.count = n; biteM.visible = n > 0; if (n) { biteM.instanceMatrix.needsUpdate = true; biteM.instanceColor.needsUpdate = true; }
}
const SHADE = [.05, .0, .09];
function tickWisps(dt) {
  for (const o of wisps) {
    if (!o.on) continue; o.t += dt; const tx = o.to ? o.to.x : player.x, tz = o.to ? o.to.z : player.z, ty = (o.to ? o.to.y : groundY(player.x, player.z)) + 1.2, dx = tx - o.x, dy = ty - o.y, dz = tz - o.z, d = Math.hypot(dx, dy, dz) || 1;
    if (d < .6 || o.t > 1.6) { o.on = false; burst(o.x, o.y, o.z, 0, 0, 4, o.c, 2, .3, .26, 0); continue; }
    const sp = (7 + o.t * 26) / d, k = Math.min(1, dt * (3 + o.t * 9)); o.vx += (dx * sp - o.vx) * k; o.vy += (dy * sp - o.vy) * k; o.vz += (dz * sp - o.vz) * k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
    glow.add(o.x, o.y, o.z, 0, .3, 0, .3, .36, .04, o.c, dim(o.c, .12), .95, .6, 0); smk.add(o.x, o.y, o.z, 0, .1, 0, .34, .5, .18, SHADE, SHADE, .55, .4, 0); // miolo roxo, rabo de sombra
  }
}
// ---------- Arqueiro: a flecha cravada (malha instanciada: todas as flechas = 2 chamadas de desenho) ----------
const ARROWS = 14, stuck = []; let arrowM = null;
function stick(e, dx, dz, h) {
  let o = stuck[0]; for (const q of stuck) { if (q.life <= 0) { o = q; break; } if (q.life < o.life) o = q; }
  const r = (e.radius || .6) * .55, py = (e.height || 1.6) * h, len = .85 - .2; // a ponta entra um palmo
  o.e = e; o.life = 1.7; o.dx = dx + rv(.12); o.dy = rand(-.28, .05); o.dz = dz + rv(.12); const l = Math.hypot(o.dx, o.dy, o.dz) || 1; o.dx /= l; o.dy /= l; o.dz /= l;
  o.ox = -dx * r - o.dx * len + rv(.1); o.oy = py - o.dy * len; o.oz = -dz * r - o.dz * len + rv(.1); tally.arrows++;
}
function tickArrows(dt) {
  if (!arrowM) return; let n = 0;
  for (const o of stuck) {
    if (o.life <= 0) continue; o.life -= dt; const p = o.e?.pos; if (o.life <= 0 || !p) { o.life = 0; o.e = null; continue; }
    _o.position.set(p.x + o.ox, p.y + o.oy, p.z + o.oz); _a.set(o.dx, o.dy, o.dz); _o.quaternion.setFromUnitVectors(_z, _a); _o.scale.setScalar(1.15 * Math.min(1, o.life * 4)); _o.updateMatrix(); for (const m of arrowM) m.setMatrixAt(n, _o.matrix); n++;
  }
  for (const m of arrowM) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
}
// ---------- montar uma vez, aquecer, reaproveitar ----------
function build() {
  if (built) return; built = true;
  ringM = new THREE.InstancedMesh(RING_GEO, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), RINGS); ringM.renderOrder = 3;
  biteM = new THREE.InstancedMesh(jawGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false }), BITES * 2); biteM.renderOrder = 5;
  for (const m of [ringM, biteM]) { m.frustumCulled = false; m.visible = false; for (let i = 0; i < m.instanceMatrix.count; i++) { m.setMatrixAt(i, _o.matrix); m.setColorAt(i, _k.setScalar(1)); } m.count = 0; root.add(m); }
  for (let i = 0; i < RINGS; i++) rings.push({ life: 0, max: 1, r0: 1, r1: 2, x: 0, y: 0, z: 0, c: new THREE.Color() });
  for (let i = 0; i < BITES; i++) bites.push({ t: 9, life: .36, s: 1, bit: false, n: 1, to: null, x: 0, y: 0, z: 0, q: new THREE.Quaternion() }); for (let i = 0; i < 10; i++) wisps.push({ on: false, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, to: null, c: SIGNATURE.dark_mage.rgb });
  const src = buildArrow(), parts = src.children.slice(0, 2); arrowM = parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, p.material, ARROWS); m.frustumCulled = false; m.visible = false; m.count = 0; root.add(m); return m; });
  extra = eyeWarm(); extra.visible = false; root.add(extra);
  for (let i = 0; i < ARROWS; i++) stuck.push({ e: null, life: 0, ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 1 });
}
/** Entrou no mundo: monta as piscinas e compila os shaders AGORA (fora da luta), para o primeiro golpe não engasgar. */
export function feelWarm() {
  build(); if (!root.parent) scene.add(root); if (warmN) return; warmN = 4;
  _o.position.set(player.x, -500, player.z); _o.quaternion.identity(); _o.scale.setScalar(.01); _o.updateMatrix(); for (const m of [ringM, biteM, ...arrowM]) { m.visible = true; m.count = 1; m.setMatrixAt(0, _o.matrix); m.instanceMatrix.needsUpdate = true; }
  extra.visible = true; extra.position.set(player.x, -500, player.z);
  try { warm(root); } catch { /* sem aquecer: os quadros abaixo compilam do mesmo jeito */ }
}
function warmTick() { if (--warmN > 0) return; warmN = -1; for (const m of [ringM, biteM, ...arrowM]) { m.count = 0; m.visible = false; } extra.visible = false; }

// ---------- som em camadas (sem arquivo novo: as amostras e os sons calculados que já existem, com tom, volume e filtro) ----------
let sndAt = 0;
function sfx(cls, tier, kind, pos, e, mine, css) {
  if (e) sound.mobHit(e, pos, tier >= 1); const now = performance.now(); if (!mine || now - sndAt < 55) return; sndAt = now;
  const sp = soundPlan(cls, tier, kind === 'kill'), v = vol(pos), k = sp.gain * v;
  if (sp.smp) { if (!smp(sp.smp, { gain: .75 * k, rate: sp.rate, vary: .06, rev: tier === 2 ? .3 : .1 })) nz(.08, { f0: 1800 * sp.rate, f1: 300, gain: .4 * k }); }
  else { const f = css === '#9be3ff' ? 1400 : css === '#fde047' ? 1100 : css === '#ff6a1a' ? 420 : 700; tn(.1 + .07 * tier, { type: 'triangle', f0: f * sp.rate * 1.6, f1: f * sp.rate * .55, gain: .2 * k, rev: .2 }); nz(.09 + .05 * tier, { type: 'bandpass', f0: f * 3.2, f1: f, q: 2.5, gain: .3 * k }); } // o estouro do elemento: a altura segue a cor
  if (sp.crack) nz(.035, { type: 'highpass', f0: 5600, f1: 3200, gain: (cls === 'archer' ? .3 : .16) * k });                       // o estalo seco
  if (sp.sub) tn(.2 + .08 * tier, { f0: sp.sub * 1.7, f1: sp.sub * .6, gain: .5 * k, attack: .004 });                               // o peso
  if (cls === 'dark_mage' && tier >= 1) nz(.26, { type: 'bandpass', f0: 320, f1: 1900, q: 3, gain: .16 * k, delay: .09, rev: .4 }); // a sombra voltando
  if (sp.tail) nz(.45, { f0: 800, f1: 90, gain: .24 * v, rev: .5 });                                                                 // o abate
}

// ---------- a assinatura de cada classe ----------
function sign(cls, kind, force, P, pos, dx, dz, o) {
  const S0 = signOf(cls), e = o.e, kill = kind === 'kill', gy = e ? e.pos.y : groundY(pos.x, pos.z), css = cls === 'mage' ? elemColor(o.elem || 'arcano') : S0.css, c = cls === 'mage' ? rgb(css) : S0.rgb;
  if (!kill && P.sparks) burst(pos.x, pos.y, pos.z, dx, dz, P.sparks, c, 4 + 7 * force, .3 + .3 * force);
  if (o.accent && !kill && P.sparks) tally.accents++; if (o.accent && !kill && P.sparks) burst(pos.x, pos.y, pos.z, dx, dz, Math.max(2, o.accent.subtle ? 2 : 4), rgb(o.accent.color), 3 + 3 * force, .55, .26, 4); // o traço da variação ou do caminho também aparece no acerto
  if (cls === 'warrior') { // peso e chão: poeira sobe dos pés do alvo, o chão acusa os golpes fortes
    if (P.tier >= 1 || kill) { dust(_a.set(pos.x, gy, pos.z), kill ? 7 : 3, .8, 1.6 + force); ring(pos.x, gy, pos.z, '#ffb060', .5, 1.6 + 2.6 * force, .3 + .12 * force); }
    if (kill || P.tier === 2) decal('crack', _a.set(pos.x, gy, pos.z), 1.8 + 1.6 * force, 2.2, '#ff7a1a');
  } else if (cls === 'archer') { // estalo seco e a flecha que fica
    if (e && !kill) stick(e, dx, dz, rand(.42, .72)); if (kill && e) { stick(e, dx, dz, .5); stick(e, dx, dz, .68); }
    if (P.tier === 2 || kill) ring(pos.x, gy, pos.z, '#fde68a', .3, 2.2, .24);
  } else if (cls === 'mage') { // o estouro na cor do elemento
    if (P.tier >= 1 || kill) ring(pos.x, gy, pos.z, css, .4, 1.8 + 2.8 * force, .34);
    if (kill || P.tier === 2) { burst(pos.x, pos.y, pos.z, 0, 0, kill ? 18 : 10, c, 9, .55, .42, 2); flashLight(_a.set(pos.x, pos.y + .3, pos.z), css, kill ? 260 : 150, .22); }
  } else { // Mago das Trevas: a sombra morde e volta
    const s = ((e?.radius || .6) * 1.5 + .55) * (.85 + .5 * force);
    if (kill) { bite(pos.x, pos.y, pos.z, dx, dz, s * 1.25, 3, o.from || null); decal('vortex', _a.set(pos.x, gy, pos.z), 2.4, 1.1, '#2a0f45'); }
    else if (P.tier >= 1 || kind !== 'hit') bite(pos.x, pos.y, pos.z, dx, dz, s, P.tier === 2 ? 2 : 1, o.from || null);
  }
}
/**
 * O PONTO ÚNICO. kind: 'hit' | 'crit' | 'back' | 'chain' | 'gap' (brecha) | 'kill' | 'resist' | 'dot' · strength: 0..1 (feel_calc.js: hitForce)
 * pos: onde bateu (peito do alvo) · dir: para onde o golpe empurra ({ x, z }, normalizado)
 * o: { e: o monstro, cls: classe de quem bateu, mine: golpe do herói desta tela (só ele mexe na câmera), from: posição de quem bateu (null = eu),
 *      elem: elemento (Mago), accent: traço da variação/caminho (feel_calc.js), boss, quiet: sem som }
 */
export function hitImpact(kind, strength, pos, dir, o = NONE) {
  build(); const mine = o.mine !== false, e = o.e || null, P = feelPlan(kind, strength, { mine, level: feelNow(), boss: !!o.boss }), dx = dir?.x || 0, dz = dir?.z || 0, cls = o.cls || 'warrior'; tally.hits++;
  if (e && e.alive !== false) { e.flash = Math.max(e.flash || 0, P.flash); e.flinch = e.worldBoss ? .35 : 1; e.flK = P.flinch; e.hitT = Math.max(e.hitT || 0, .1 + .14 * strength); if (P.recoil > 0) { e.rcT = 0; e.rcA = P.recoil; e.rcX = dx; e.rcZ = dz; } }
  if (mine) {
    const st = stopGate(gate, performance.now(), P.stop); if (st > 0) { S.hitStop = Math.max(S.hitStop || 0, st); tally.stops++; }
    if (P.shake > 0) S.shake = Math.max(S.shake, P.shake); if (P.jolt > 0) { jolt.t = 0; jolt.a = P.jolt; jolt.x = dx; jolt.z = dz; } if (P.tier === 2 && P.stop > 0) rumble(.25 + .35 * strength);
  }
  if (kind !== 'resist' && kind !== 'dot') sign(cls, kind, strength, P, pos, dx, dz, o);
  if (!o.quiet && kind !== 'dot') sfx(cls, P.tier, kind, pos, e, mine, cls === 'mage' ? elemColor(o.elem || 'arcano') : '');
  return P;
}
// ---------- números: um por rajada, que cresce ----------
const TXT = { back: 'costas' };
/** O número do golpe. Golpes seguidos no mesmo alvo (até 0,38 s um do outro) somam no MESMO número, que cresce: sem chuva de números. */
export function hitNumber(e, dmg, kind, force, mine, color) {
  const key = (mine ? 1 : -1) * ((e.netId ?? 0) * 2 + (kind === 'dot' ? 1 : 0) + 1), now = performance.now(), old = groups.get(key), g = numGroup(old && old.n && old.n.t > .25 ? old : null, now, dmg, kind), st = numStyle(g.kind, force, mine);
  const text = g.kind === 'resist' ? `🛡️ ${g.sum}` : g.kind === 'back' ? `${g.sum} ${tr(TXT.back)}!` : `${g.sum}${st.tail}`, size = Math.min(2.1, st.size * groupGrow(g.hits));
  if (g.fresh) { if (groups.size > 80) groups.clear(); g.n = popDmg(e.pos.x + rv(.5), e.pos.y + (e.height || 1.6) + (kind === 'dot' ? .1 : .3), e.pos.z + rv(.3), text, color || st.color, size); groups.set(key, g); }
  else if (g.n) { g.n.value = text; g.n.size = Math.max(g.n.size, size); g.n.color = color || st.color; g.n.t = Math.max(g.n.t, .9); } // o mesmo número: soma, cresce e dá um pulo
  return g;
}
/** Palavra curta de destaque em cima do alvo ("ESMAGAR!"). No máximo uma a cada 0,6 s por herói (who = id de quem fez). Devolve se saiu. */
export function feelWord(text, css, x, y, z, who = 0, first = false) {
  let g = words.get(who); if (!g) { if (words.size > 40) words.clear(); g = { at: -1e9, n: null }; words.set(who, g); }
  if (!wordGate(g, performance.now())) { if (!first) return false; if (g.n) g.n.t = 0; } // first: a palavra da sequência tem a vez; a que estava na tela (ex.: MIRA FIRME) sai para não ficarem uma em cima da outra
  g.n = popDmg(x, y, z, text, css, 1.3); tally.words++; return true;
}
/** Acerto confirmado pelo servidor (evento "dmg"). c: 0 comum, 1 crítico, 6 aparado pelo escudo, 7 pelas costas. who: { cls, from, elem, accent }. */
export function feelHit(e, dmg, c, mine, who = NONE) {
  const now = performance.now(), chain = e.chainT > now && e.chainBy === (who.id ?? 0) && (!who.skill || who.skill === e.chainThen), /* só os golpes da técnica que fechou a sequência; um básico logo depois é golpe comum */ gap = e.gapHitT > now && e.gapBy === (who.id ?? 0), /* v174: o servidor avisa (gap … 0) logo antes do golpe que gastou a brecha */ kind = c === 6 ? 'resist' : gap ? 'gap' : chain ? 'chain' : c === 7 ? 'back' : c ? 'crit' : 'hit', boss = !!(e.boss || e.worldBoss);
  if (gap) e.gapHitT = 0;
  const force = hitForce({ dmg, maxHp: e.realMax || 0, crit: c === 1, chain, back: c === 7, gap, boss, resist: c === 6 }), fx = who.from ? who.from.x : player.x, fz = who.from ? who.from.z : player.z;
  let dx = e.pos.x - fx, dz = e.pos.z - fz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; _b.set(e.pos.x, e.pos.y + (e.height || 1.6) * .55, e.pos.z); jd.x = dx; jd.z = dz;
  if (c === 6) burst(_b.x, _b.y, _b.z, -dx, -dz, 5, PARRY, 4, .4); // o escudeiro aparou
  hitImpact(kind, force, _b, jd, { e, cls: who.cls, mine, from: who.from || null, elem: who.elem, accent: who.accent, boss });
  if (mine || distXZ(e.pos, player) < 30) hitNumber(e, dmg, kind, force, mine);
  return force;
}
const jd = { x: 0, z: 1 }, PARRY = [4, 4, 3];
/** O abate (evento "die"): peso próprio, na direção do último golpe. hit: o que world.js anotou do último golpe ({ x, z, cls, force, mine, from, elem }). */
export function feelKill(e, hit) {
  if (!hit) return; let dx = e.pos.x - hit.x, dz = e.pos.z - hit.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; jd.x = dx; jd.z = dz; _b.set(e.pos.x, e.pos.y + (e.height || 1.6) * .55, e.pos.z); tally.kills++;
  hitImpact('kill', hitForce({ dmg: 1, maxHp: 1, kill: true }) * (.75 + .25 * (hit.force || 0)), _b, jd, { e, cls: hit.cls, mine: !!hit.mine, from: hit.from || null, elem: hit.elem, boss: !!(e.boss || e.worldBoss) });
}
/** Sequência fechada (aviso "sign chain" do servidor, 1× por fechamento): o segundo golpe sai com a tinta e a forma da sequência, acorde e a palavra. */
export function feelChain(id, e, by, mine, who = NONE) {
  const L = Object.hasOwn(CHAIN_LOOK, id ?? '') ? CHAIN_LOOK[id] : null; if (!L || !e) return; const now = performance.now(), cls = who.cls || 'warrior', c = rgb(L.color), gy = e.pos.y, h = e.height || 1.6, fx = who.from ? who.from.x : player.x, fz = who.from ? who.from.z : player.z;
  e.chainT = now + 1500; e.chainBy = by; e.chainThen = chainThen(id); tally.chains++; let dx = e.pos.x - fx, dz = e.pos.z - fz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  feelWord(`${tr(chainName(id))}!`, L.color, e.pos.x, gy + h + 1.75, e.pos.z, by, true); // acima do número do golpe, para um não cobrir o outro
  ring(e.pos.x, gy, e.pos.z, L.color, .6, L.r, .42); ring(e.pos.x, gy, e.pos.z, L.color, .3, L.r * .62, .3); if (L.decal) decal(L.decal, _a.set(e.pos.x, gy, e.pos.z), L.r, 2.4, L.color);
  if (L.arc) crescent(_a.set(fx, who.from ? who.from.y : groundY(fx, fz), fz), Math.atan2(-dx, -dz), { r: Math.min(9, l + 1.4), color: L.color, life: .34, grow: .3, tilt: .35 }); // a lâmina de ar, ampliada, na cor da sequência
  burst(e.pos.x, gy + h * .55, e.pos.z, dx, dz, 16, c, 9, .6, .4, 6); for (let i = 0; i < 10; i++) glow.add(e.pos.x + rv(L.r * .45), gy + .15, e.pos.z + rv(L.r * .45), rv(.5), rand(1.5, 4.5), rv(.5), rand(.5, 1), .18, .03, c, dim(c, .15), 1, 1, 0);
  if (L.back) bite(e.pos.x, gy + h * .55, e.pos.z, dx, dz, ((e.radius || .6) * 1.5 + .55) * 1.5, 3, who.from || null); // a sombra come e volta (Lança Faminta cura; Colheita amaldiçoa)
  if (mine || distXZ(e.pos, player) < 30) { const fs = chordFreqs(cls), v = vol(e.pos) * (mine ? 1 : .5); for (let i = 0; i < fs.length; i++) tn(.5, { type: i ? 'triangle' : 'sine', f0: fs[i], f1: fs[i] * 1.004, gain: .09 * v, attack: .012, delay: i * .035, rev: .5 }); } // o acorde da classe
}
const chainThen = id => { for (const c of CHAINS) if (c.id === id) return c.then; return ''; };
const chainName = id => { for (const c of CHAINS) if (c.id === id) return c.name; return id; };

// ---------- o traço da variação de maestria, no lançamento (os outros jogadores veem o mesmo) ----------
/** t: traço (feel_calc.js: MOD_TRAIT). x, y, z: pés de quem lançou · dx, dz: frente. Só partículas do pool, anéis da piscina e a lâmina de ar do classfx. */
export function traitShow(t, x, y, z, dx, dz) {
  if (!t) return; build(); const c = rgb(t.color), yaw = Math.atan2(-dx, -dz), ax = x + dx * 2.6, az = z + dz * 2.6, n = t.n, h = y + 1.15; tally.traits++;
  switch (t.shape) {
    case 'heavy': ring(ax, y, az, t.color, .5, 3.4 * t.size, .5); for (let i = 0; i < n; i++) glow.add(ax + rv(1.1), h + rand(.2, 1.2), az + rv(1.1), rv(1.2), rand(.5, 2.5), rv(1.2), rand(.7, 1.2), .5, .12, c, dim(c, .2), 1, .3, 9); dust(_a.set(ax, y, az), 3, 1, 2.2); break; // brasa pesada que cai
    case 'quick': for (let i = 0; i < 2; i++) crescent(_a.set(x, y, z), yaw + (i ? .3 : -.3), { r: 2.1, color: t.color, life: .16, fly: 16, tilt: i ? .5 : -.5, grow: 0 }); for (let i = 0; i < n; i++) glow.add(x + dx * rand(.5, 4), h + rv(.4), z + dz * rand(.5, 4), dx * 14, 0, dz * 14, .16, .16, .03, c, dim(c, .3), 1, 0, 0); break; // riscos finos
    case 'thrift': for (let i = 0; i < n; i++) { const a = rand(0, 6.283), r = rand(.8, 1.4); glow.add(x + Math.cos(a) * r, h + rv(.5), z + Math.sin(a) * r, -Math.cos(a) * 1.6, .2, -Math.sin(a) * 1.6, .55, .2, .05, c, dim(c, .3), .8, .4, 0); } break; // o brilho volta para dentro
    case 'greed': burst(x + dx * .6, h, z + dz * .6, dx, dz, n, c, 10, .45, .3, 10); break;
    case 'shackle': ring(ax, y, az, t.color, 2.6, .7, .55); for (let i = 0; i < n; i++) { const a = i / n * 6.283; glow.add(ax + Math.cos(a) * 1.5, y + .9, az + Math.sin(a) * 1.5, 0, -1.6, 0, .6, .22, .1, c, dim(c, .4), .9, 0, 2); } break; // o anel fecha no chão
    case 'lock': ring(ax, y, az, t.color, .3, 1.9, .2); for (let i = 0; i < n; i++) { const a = i / n * 6.283; glow.add(ax, h, az, Math.cos(a) * 6, Math.sin(a) * 6, 0, .22, .3, .04, c, dim(c, .4), 1, 3, 0); } break; // estalo em estrela
    case 'leech': for (let i = 0; i < n; i++) { const k = rand(.5, 1); glow.add(ax + rv(.7), h + rv(.5), az + rv(.7), -dx * 5 * k, rand(.2, 1.2), -dz * 5 * k, .5, .24, .06, c, dim(c, .3), 1, .2, 0); } break; // as gotas voltam
    case 'bleed': crescent(_a.set(x, y, z), yaw, { r: 2.6, color: t.color, life: .3, tilt: .9, grow: .1 }); for (let i = 0; i < n; i++) glow.add(ax + rv(.9), h + rand(0, .8), az + rv(.9), rv(.5), rand(-.5, .5), rv(.5), rand(.5, .9), .22, .07, c, dim(c, .5), 1, 0, 7); break; // o fio pinga
    case 'fan': for (let i = -1; i <= 1; i++) crescent(_a.set(x, y, z), yaw + i * .55, { r: 3 * t.size, color: t.color, life: .3, grow: .2 }); break;
    case 'focus': for (let i = 0; i < n * 2; i++) { const k = i / (n * 2) * 6 + .6; glow.add(x + dx * k, h, z + dz * k, dx * 2, 0, dz * 2, .3, .2, .03, c, dim(c, .5), 1, 0, 0); } break; // uma linha só
    case 'long': ring(x, y, z, t.color, .8, 3.2, 1.1); for (let i = 0; i < n; i++) { const a = i / n * 6.283; glow.add(x + Math.cos(a) * 1.6, y + .2, z + Math.sin(a) * 1.6, 0, .7, 0, 1.2, .2, .04, c, dim(c, .2), .8, 0, 0); } break;
    default: ring(x, y, z, t.color, 2.6, .5, .2); burst(x, h, z, 0, 0, n, c, 4, .25, .24, 0); // 'short': fecha de uma vez
  }
}

/** A cada quadro. dt: tempo do jogo (anda devagar na pausa de impacto); a câmera assenta pelo relógio de verdade, mesmo durante a pausa. */
let lastT = 0;
/**
 * v174 — a brecha (evento "gap" do servidor). ms > 0: abriu para `by` neste monstro (palavra + brilho no alvo enquanto a janela durar);
 * ms == 0: o próximo "dmg" dele é o golpe que gastou. Só partículas do pool e a palavra flutuante: nada é criado aqui.
 */
let gapFoe = null; const GAP_C0 = [3.2, 1.5, 3.6], GAP_C1 = [.5, .08, .6];
export function feelGap(e, by, ms, mine) {
  const now = performance.now(); e.gapBy = by;
  if (!(ms > 0)) { e.gapT = 0; e.gapHitT = now + GAP_HIT_MS; if (gapFoe === e) gapFoe = null; return; }
  e.gapT = now + ms; e.gapHitT = 0; if (!mine) return; gapFoe = e; feelWord(`${tr('BRECHA')}!`, '#f0abfc', e.pos.x, e.pos.y + (e.height || 1.6) + 1.75, e.pos.z, by);
}
function tickGap(dt, now) {
  const e = gapFoe; if (!(e.gapT > now) || !e.pos || e.dead) { gapFoe = null; return; } if (Math.random() >= dt * 24) return;
  const a = Math.random() * 6.283, r = (e.radius || .6) * 1.15; glow.add(e.pos.x + Math.cos(a) * r, e.pos.y + rand(.15, e.height || 1.6), e.pos.z + Math.sin(a) * r, 0, rand(.7, 1.7), 0, rand(.3, .55), .17, .03, GAP_C0, GAP_C1, .9, .6, 0);
}
export const gapOpenOn = () => gapFoe;
export function feelFrame(dt) {
  const nowT = performance.now(), real = Math.min(.05, Math.max(0, (nowT - lastT) / 1000)); lastT = nowT;
  if (jolt.t < JOLT_T) { jolt.t += real; const k = joltAt(jolt.t, jolt.a); S.joltX = jolt.x * k; S.joltZ = jolt.z * k; } else if (S.joltX || S.joltZ) S.joltX = S.joltZ = 0;
  if (!built) return; if (warmN > 0) { warmTick(); return; } // aquecendo: as malhas ficam à mostra (longe, minúsculas) por 4 quadros para a placa montar os programas
  tickRings(dt); tickBites(dt); tickWisps(dt); tickArrows(dt); if (gapFoe) tickGap(dt, nowT);
}
/** O recuo do alvo (chamado por world.js em cada monstro): devolve quantos metros ele está deslocado agora, na direção (e.rcX, e.rcZ). */
export function feelRecoil(e, dt) { if (!(e.rcA > 0)) return 0; e.rcT += dt; if (e.rcT >= RECOIL_T) { e.rcA = 0; return 0; } return recoilAt(e.rcT, e.rcA); }
/** Saiu do mundo: nada fica aceso. As piscinas continuam montadas (ninguém descarta material). */
export function feelReset() {
  for (const o of rings) o.life = 0; for (const o of bites) o.t = 9; if (built) for (const m of [ringM, biteM]) { m.count = 0; m.visible = false; } for (const o of wisps) o.on = false; for (const o of stuck) { o.life = 0; o.e = null; } if (arrowM) for (const m of arrowM) { m.count = 0; m.visible = false; }
  gapFoe = null; groups.clear(); words.clear(); jolt.t = 9; S.joltX = S.joltZ = 0; gate.at = gate.win = -1e9; gate.n = 0; if (root.parent) scene.remove(root); if (warmN > 0) warmN = 0;
}
export const feelState = () => ({ ...tally, level: feelNow(), built, warm: warmN, ringsOn: rings.filter(o => o.life > 0).length, bitesOn: bites.filter(o => o.t < o.life).length, wispsOn: wisps.filter(o => o.on).length, arrowsOn: stuck.filter(o => o.life > 0).length, groups: groups.size, jolt: +(Math.hypot(S.joltX || 0, S.joltZ || 0)).toFixed(3), pool: { rings: rings.length, bites: bites.length, wisps: wisps.length, arrows: stuck.length }, inScene: !!root.parent });
