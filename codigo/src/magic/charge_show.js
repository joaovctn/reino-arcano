// O que a carga acrescenta ao desenho de cada técnica do Guerreiro, do Arqueiro e do Mago das Trevas.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { V } from '../core/util.js';
import { arrowRain, crescent, decal, dome, later, spiritTo } from '../fx/classfx.js';
import { graspHand, lightArrow } from './class_show.js';
import { addActor } from './supreme.js';
import { beam, embers, shockRing, spike } from '../fx/spellfx.js';
import { dust, fire, flashLight, glow, sparks } from '../fx/particles.js';
import { S } from '../state.js';
import { rand, rv } from '../core/math.js';
import { sound } from '../core/audio.js';
import { impact } from '../fx/impact.js';
import { camera } from '../core/engine.js';
import { maxLevel } from './charge.js';
import { meteorGeo } from './spells.js';
import { M } from '../core/materials.js';
// @imports-end
// Nível 1: um reforço que se nota. Nível 2: a técnica muda de tamanho. Nível 3 (uma por classe): vira outra coisa.
// Regra: o que é grande nasce no alvo ou no chão, nunca entre a câmera e o herói. p: quem lançou · d: frente · c: alvo no chão. Vale também para o herói do amigo.
const TAU = Math.PI * 2, FIRE = [4, 1.4, .3], GOLD = [3.4, 2.3, .7], STEEL = [2.2, 2.3, 2.6], LEAF = [1.6, 3, .8], TOX = [1.2, 2.8, .4], VIO = [1.9, .55, 3.2], BLOOD = [3.2, .35, .4];
const ground = q => { q.y = groundY(q.x, q.z); return q; }, fwd = (p, d, r, s = 0) => ground(V(p.x + d.x * r - d.z * s, 0, p.z + d.z * r + d.x * s)), turn = (d, a) => V(d.x * Math.cos(a) - d.z * Math.sin(a), 0, d.x * Math.sin(a) + d.z * Math.cos(a));
const ringOf = (c, n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; f(ground(V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r)), i, a); } };
const ahead0 = (q, p, d) => (q.x - p.x) * d.x + (q.z - p.z) * d.z > -1.5; // nada grande nasce atrás do herói: é onde está a câmera
const face = (p, d) => Math.atan2(-d.x, -d.z), glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
// flecha de luz grande que cai do céu e fica cravada
function skyArrow(c, col, len, wait) { later(wait, () => { const g = lightArrow(col, len); g.lookAt(0, -1, .001); addActor(g, .95, (u, t) => { const k = Math.min(1, t / .22); g.position.set(c.x, c.y + len * .42 + (1 - k * k) * 34, c.z); g.scale.setScalar(u > .7 ? Math.max(.01, 1 - (u - .7) / .3) : 1); }); later(.22, () => { shockRing(c, col, .5, len * 1.5, .5, .35); sparks(c.clone().setY(c.y + .5), 22, col, 12, .5); decal('crack', c, len * .9, 3, '#ffcf5a'); dust(c, 8, 2, 4); S.shake = Math.max(S.shake, .45); }); }); }
// flechas ou lanças de sombra que voam ao lado da principal (só desenho; a força já está no golpe)
function escort(p, d, n, col, len, reach = 30) { for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 1.5 || .01, g = lightArrow(col, len); g.lookAt(d); addActor(g, .42, u => { const q = V(p.x + d.x * (1 + u * reach) - d.z * s * (1 - u * .8), p.y + 1.5 + Math.abs(s) * .12, p.z + d.z * (1 + u * reach) + d.x * s * (1 - u * .8)); g.position.copy(q); g.scale.setScalar(u > .85 ? Math.max(.01, (1 - u) * 6.6) : 1); }); } }

export const CHARGED = {
  // ===== GUERREIRO =====
  heavy_cleave: (lv, p, d) => later(.22, () => {
    crescent(p, face(p, d), { r: 3.6 + lv * .7, color: '#fff0c8', tilt: .16, life: .38, fly: 12, grow: .3 }); sparks(fwd(p, d, 3.2).setY(p.y + 1), 10 + lv * 8, GOLD, 9, .4);
    if (lv > 1) { for (const t of [.8, -.8]) crescent(p, face(p, d), { r: 4.6, color: '#ff8a3a', tilt: t, life: .42, grow: .35 }); for (let i = 0; i < 3; i++) later(i * .06, () => decal('crack', fwd(p, d, 3 + i * 2.6), 3.2, 2.4, '#ff7a2a')); }
  }),
  heroic_charge: (lv, p, d) => {
    for (let i = 0; i < 6; i++) later(.05 + i * .06, () => { const q = fwd(p, d, 2 + i * 2.3); decal('crack', q, 2.2 + lv * .6, 2.2, '#ffb84a'); dust(q, 3, 1.4, 3); if (lv > 1) for (const s of [-2.4, 2.4]) { const k = fwd(p, d, 2 + i * 2.3, s); spike(k.x, k.z, .45 + i * .1, s > 0 ? -.4 : .4, 1.1); } });
    later(.42, () => { const q = fwd(p, d, 13); shockRing(q, GOLD, 1, 7 + lv * 3, .5, .4); if (lv > 1) { dome(q, 6, .4, '#ffb84a', { burst: true }); beam(q, GOLD, 14, .8, .45); } });
  },
  whirlwind: (lv, p) => {
    for (let i = 0; i < 3 + lv * 3; i++) later(.06 + i * .09, () => { const h = lv > 1 ? .5 + i * .62 : .8 + i * .2; crescent(p, i * 2.3, { r: (lv > 1 ? 7.4 - i * .42 : 6.4), color: i % 2 ? '#e8eef6' : '#ff8a4a', tilt: rv(.1), life: .36, y: h, grow: .25 }); });
    shockRing(p, STEEL, 2, 9 + lv * 2, .6, .3); if (lv > 1) { ringOf(p, 10, 8, (q, i) => later(i * .05, () => { fire(q.setY(q.y + .3), 3, .5, 3, 1.1, .5); })); decal('mark', p, 9, 1.4, '#ff7a3a'); dust(p, 16, 8, 6); }
  },
  seismic_slam: (lv, p, d) => later(.34, () => {
    const c = fwd(p, d, 3.2); shockRing(c, FIRE, 1, 14 + lv * 3, .7, .4); ringOf(c, 12, 9.5, (q, i) => ahead0(q, p, d) && later(.1 + (i % 3) * .05, () => { spike(q.x, q.z, .7 + lv * .2, .45, 1.6); if (lv > 1 && i % 2) beam(q, FIRE, 7, .5, .5); }));
    if (lv < 3) return; // Ruptura do Mundo: o chão se abre em seis rasgos à sua frente e a rocha sobe em ondas
    decal('crack', c, 20, 7, '#ff5a14'); for (let k = 0; k < 6; k++) { const e = turn(d, (k - 2.5) * .62); for (let i = 1; i < 7; i++) later(i * .07, () => { const q = fwd(c, e, 2 + i * 2.7); spike(q.x, q.z, .8 + i * .22, .3, 2.2); decal('crack', q, 3.4, 5, '#ff4a12'); dust(q, 3, 1.4, 5); if (i % 2) embers(q, 7, 1.4); }); }
    for (const t of [.25, .5]) later(t, () => { shockRing(c, GOLD, 2, 24, .8, .5); S.shake = Math.max(S.shake, 1.6); sound.groundSlam?.(c); }); beam(c, FIRE, 40, 2.2, .9); flashLight(c.clone().setY(c.y + 4), '#ff7a2a', 500, .6);
    for (let i = 0; i < 11; i++) { const e = turn(d, (i - 5) * .26), m = new THREE.Mesh(meteorGeo, M.rock), k = rand(.35, .95), q = fwd(p, e, rand(8, 17)), up = rand(4, 8); addActor(m, 1.3, (u, t) => { m.userData.keep = true; m.scale.setScalar(k); m.position.set(q.x, q.y + Math.sin(u * Math.PI) * up, q.z); m.rotation.set(t * 3 + i, t * 2, 0); }); }
  }),
  war_flame_blade: (lv, p, d) => later(.24, () => {
    for (const a of lv > 1 ? [-.6, -.3, .3, .6] : [-.35, .35]) crescent(p, face(p, turn(d, a)), { r: 3 + lv * .5, color: '#ff5a14', tilt: Math.PI / 2, life: .5, fly: 15, fire: true });
    if (lv > 1) { crescent(p, face(p, d), { r: 5.6, color: '#ffe0a0', tilt: Math.PI / 2, life: .55, fly: 17, fire: true }); for (let i = -3; i <= 3; i++) later(.12 + Math.abs(i) * .04, () => { const q = fwd(p, turn(d, i * .2), 10); fire(q.setY(q.y + .4), 6, .8, 6, 1.7, .7); }); later(.15, () => beam(fwd(p, d, 6), FIRE, 13, 1.1, .5)); }
  }),
  // ===== ARQUEIRO =====
  rapid_shot: (lv, p, d) => { escort(p, d, lv * 2, lv > 1 ? GOLD : LEAF, 1.9); for (let i = 0; i < lv + 1; i++) later(i * .08, () => { const q = V(p.x + d.x * 1.4, p.y + 1.45, p.z + d.z * 1.4); sparks(q, 12, lv > 1 ? GOLD : LEAF, 13, .3); crescent(p, face(p, d), { r: 1.6 + lv * .4, color: '#ffe08a', life: .22, fly: 22, y: 1.4, tilt: Math.PI / 2 }); }); },
  piercing_arrow: (lv, p, d) => {
    escort(p, d, Math.min(2, lv) * 2, GOLD, 2.6, 38); for (let i = 1; i < 6; i++) later(i * .04, () => { const q = fwd(p, d, i * 5.5); sparks(q.setY(q.y + 1.2), 8, GOLD, 8, .4); if (lv > 1) decal('crack', q, 2.6, 2.4, '#ffcf5a'); });
    if (lv < 3) return; // Flecha do Sol: um sol se forma na ponta do arco e atravessa o campo
    const sun = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, .9) })), a = lightArrow(GOLD, 9); sun.add(core, a); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * .8, .07, 6, 52), glowMat(GOLD, .9 - i * .2)); r.userData.w = 5 - i * 1.6; sun.add(r); }
    sun.lookAt(d); addActor(sun, 1, (u, t) => { sun.position.set(p.x + d.x * (4 + u * 44), 0, p.z + d.z * (4 + u * 44)); sun.position.y = groundY(sun.position.x, sun.position.z) + 3.6; sun.scale.setScalar(Math.min(1, t * 6) * (u > .85 ? (1 - u) * 6.6 : 1) + .01); for (const r of sun.children) if (r.userData.w) r.rotation.z = t * r.userData.w; embers(sun.position, 3, 1.2); });
    for (let i = 1; i < 9; i++) later(.06 + i * .1, () => { const q = fwd(p, d, i * 5.4); beam(q, GOLD, 13, .55, .5); shockRing(q, GOLD, 1, 6, .45, .3); for (const s of [-1.8, 1.8]) { const k = fwd(p, d, i * 5.4, s); fire(k.setY(k.y + .2), 3, .4, 4, 1, .8); } S.shake = Math.max(S.shake, .5); }); flashLight(p.clone().add(V(d.x * 3, 2, d.z * 3)), '#ffcf5a', 420, .5);
  },
  arrow_rain: (lv, p, d, c) => { arrowRain(c, 13 + lv * 1.5, 26 * lv, 1.1); decal('mark', c, 13.5 + lv * 1.5, 1.8, lv > 1 ? '#ffcf5a' : '#d8e86a'); ringOf(c, 3 + lv, 8, (q, i) => skyArrow(q, lv > 1 ? GOLD : LEAF, 3.4, .55 + i * .1)); if (lv > 1) { skyArrow(c, GOLD, 9, 1.05); later(1.27, () => { dome(c, 9, .45, '#ffcf5a', { burst: true }); beam(c, GOLD, 22, 1, .6); }); } },
  arc_poison_arrow: (lv, p, d, c) => { escort(p, d, lv, TOX, 1.8, 14); later(.3, () => { decal('vortex', c, 3.5 + lv * 1.8, 3.6, '#7ac01a'); shockRing(c, TOX, .6, 5 + lv * 3, .55, .3); for (let i = 0; i < 18 * lv; i++) { const a = rand(0, TAU), r = rand(.4, 2.4 + lv * 1.8); glow.add(c.x + Math.cos(a) * r, c.y + rand(.1, .8), c.z + Math.sin(a) * r, rv(.6), rand(.6, 2.4), rv(.6), rand(.8, 1.6), .34, .5, TOX, [.2, .5, .05], .55, .8, -.3); } if (lv > 1) ringOf(c, 6, 4.2, (q, i) => later(i * .07, () => { beam(q, TOX, 5, .4, .55); sparks(q.setY(q.y + .5), 6, TOX, 6, .5); })); }); },
  // ===== MAGO DAS TREVAS =====
  shadow_lance: (lv, p, d) => later(.22, () => { escort(p, d, lv * 2, VIO, 2.4, 26); const q = V(p.x + d.x * 1.4, p.y + 1.5, p.z + d.z * 1.4); shockRing(fwd(p, d, 1.2), VIO, .4, 3 + lv, .35, 1.2); sparks(q, 10 * lv, VIO, 10, .4); if (lv > 1) for (let i = 1; i < 5; i++) later(i * .05, () => decal('vortex', fwd(p, d, i * 4), 2, 1.2, '#8b3fd6')); }),
  soul_drain: (lv, p, d) => { decal('rune', p, 3 + lv, 1.4, '#c04aff'); for (let i = 0; i < 9 * lv; i++) later(i * .035, () => { const a = (i / (9 * lv) - .5) * 2.2, q = fwd(p, turn(d, a), rand(7, 15)); spiritTo(q.setY(q.y + rand(.6, 2.2)), lv > 1 ? BLOOD : VIO, 0); }); if (lv > 1) { ringOf(p, 8, 4, (q, i, a) => ahead0(q, p, d) && graspHand(q, { s: 1.1, life: 1.2, yaw: -a, lean: -.3 })); shockRing(p, BLOOD, 15, 1, .7, .5); } },
  abyss_pit: (lv, p, d, c) => { decal('vortex', c, 11 + lv * 1.8, 6, '#c04aff'); ringOf(c, 3 + lv * 2, 6.5, (q, i, a) => later(.25 + i * .12, () => graspHand(q, { s: .9 + lv * .45, life: 2.2, yaw: Math.PI / 2 - a, lean: .5 }))); if (lv > 1) { for (const t of [.2, 1.6, 3, 4.4]) later(t, () => { shockRing(c, VIO, 14, 1, .8, .5); ringOf(c, 4, 9, q => beam(q, VIO, 8, .35, .5), t); }); decal('crack', c, 13, 6, '#8a35e0'); } },
  shadow_nova: (lv, p, d) => later(.3, () => {
    ringOf(p, 6 + lv * 2, 11, (q, i) => ahead0(q, p, d) && later(.08 + (i % 2) * .08, () => { beam(q, VIO, 8 + lv * 2, .5, .55); decal('rune', q, 1.8, 1.6, '#a855f7'); })); later(.28, () => shockRing(p, BLOOD, 2, 16 + lv * 2, .6, .5)); if (lv > 1) later(.2, () => ringOf(p, 10, 7, (q, i, a) => ahead0(q, p, d) && graspHand(q, { s: 1.5, life: 1.3, yaw: -a, lean: -.35 })));
    if (lv < 3) return; // Eclipse: um sol negro sobe, o céu apaga e ele despenca em pilares
    impact.darkT = Math.max(impact.darkT, 2.2); const g = new THREE.Group(), c = fwd(p, d, 6), ball = new THREE.Mesh(new THREE.SphereGeometry(3.6, 32, 20), new THREE.MeshBasicMaterial({ color: '#020004' })), halo = new THREE.Mesh(new THREE.RingGeometry(3.5, 5.4, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float t; varying vec2 v; void main(){ float r = length(v), a = atan(v.y, v.x), k = pow(clamp(1. - (r - 3.5) / 1.9, 0., 1.), 2.2) * (.75 + .25 * sin(a * 9. + t * 5.) * sin(a * 4. - t * 3.)); gl_FragColor = vec4(vec3(1.5, .55, 2.6) * k, k); }' })); g.add(ball, halo);
    addActor(g, 1.9, (u, t) => { const up = 1 - (1 - Math.min(1, t * 1.8)) ** 3, dn = Math.max(0, (t - 1.25) / .3); g.position.set(c.x, c.y + 13 * up - 12 * Math.min(1, dn * dn), c.z); g.scale.setScalar(Math.max(.01, up * (dn > 1 ? Math.max(0, 1 - (dn - 1) * 1.4) : 1))); halo.lookAt(camera.position); halo.material.uniforms.t.value = t; });
    later(1.55, () => { dome(c, 15, .6, '#6d28d9', { burst: true }); shockRing(c, VIO, 1, 24, .8, .5); beam(c, VIO, 40, 1.8, .7); decal('crack', c, 18, 6, '#a855f7'); ringOf(c, 12, 9, (q, i) => ahead0(q, p, d) && later(i * .03, () => beam(q, i % 2 ? VIO : BLOOD, 16, .6, .6))); S.shake = Math.max(S.shake, 1.8); sound.darkNova?.(); });
  }),
  dk_abyss_chains: (lv, p, d) => { ringOf(p, 8 + lv * 2, 9, (q, i) => ahead0(q, p, d) && later(.05 + i * .04, () => { decal('vortex', q, 2, 1.8, '#8a35e0'); spike(q.x, q.z, .5 + lv * .2, -.35, 1.8); })); shockRing(p, VIO, 15, 2, .6, .4); if (lv > 1) { ringOf(p, 9, 5.5, (q, i, a) => ahead0(q, p, d) && graspHand(q, { s: 1.7, life: 1.8, yaw: -a + Math.PI, lean: .4 })); decal('crack', p, 11, 3, '#c04aff'); } }
};
export function chargeShow(id, lv, p, d, c) { const f = lv > 0 && CHARGED[id]; if (!f) return; try { f(Math.min(lv, maxLevel(id)), p.clone(), d.clone().setY(0).normalize(), ground((c || V(p.x + d.x * 13, 0, p.z + d.z * 13)).clone())); } catch (e) { console.warn('[carga]', id, e); } }
