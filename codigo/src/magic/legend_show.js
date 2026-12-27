// O que o lendário do céu acrescenta à magia, com corpo próprio: trovão, brasa, olho do furacão e a boca de Azhurel.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { V } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { addActor, glowM } from './supreme.js';
import { beam, embers, shockRing } from '../fx/spellfx.js';
import { dust, flashLight, glow, sparks } from '../fx/particles.js';
import { decal, later } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { S } from '../state.js';
import { skullParts } from './class_show.js';
// @imports-end
const TAU = Math.PI * 2, cl = v => Math.max(0, Math.min(1, v)), gy = (x, z) => groundY(x, z);
// raio de verdade: tubo quebrado em ziguezague, com galhos, que pisca e some
export function bolt(p, col = [1.4, 2.4, 4.4], h = 22, life = .38) {
  const g = new THREE.Group(), line = (a, b, n, r, j) => { const pts = []; for (let i = 0; i <= n; i++) { const w = a.clone().lerp(b, i / n); if (i && i < n) w.add(V(rv(j), 0, rv(j))); pts.push(w); } const c = new THREE.CurvePath(); for (let i = 0; i < n; i++) c.add(new THREE.LineCurve3(pts[i], pts[i + 1])); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, n * 2, r, 5), glowM(col)), new THREE.Mesh(new THREE.TubeGeometry(c, n * 2, r * .4, 4), glowM([4, 4, 4]))); return pts; };
  const m = line(p.clone().add(V(rv(5), h, rv(5))), p.clone(), 11, .13, 1.1); for (let i = 0; i < 3; i++) { const a = m[3 + i * 2]; line(a, a.clone().add(V(rv(5), -rand(2, 5), rv(5))), 4, .06, .6); }
  addActor(g, life, u => { const k = (1 - u) * (Math.random() < .25 ? .25 : 1); g.children.forEach(o => { o.material.opacity = k; }); }); shockRing(p, col, .3, 4, .3, .2); sparks(p.clone().setY(p.y + .3), 10, col, 10, .4); decal('crack', p, 2.4, 2, '#9fd0ff');
}
const SHOW = {
  seismic_slam: (q, d, mine) => later(.62, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = 3 + (i % 3) * 2; later(i * .045, () => { const x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; bolt(V(x, gy(x, z), z)); }); } flashLight(q.clone().setY(q.y + 4), '#9fd0ff', 420, .3); decal('crack', q, 10, 3.5, '#9fd0ff'); sound.thunder?.(q); if (mine) S.shake = Math.max(S.shake, 1.1); }),
  arrow_rain: (q, d) => { const hot = [3.8, 1.3, .25]; decal('mark', q, 13, 2.4, '#ff6a1a'); for (let i = 0; i < 12; i++) later(.4 + i * .06, () => { const a = i * 2.4, r = 2 + (i % 5) * 2, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, p = V(x, gy(x, z), z); for (let k = 0; k < 7; k++) glow.add(x + rv(.2), p.y + k * 1.7, z + rv(.2), rv(.4), -18, rv(.4), .16, .8, .2, hot, [.6, .1, 0], 1, 0, 0); later(.1, () => { beam(p, hot, 6, .45, .35); embers(p, 9, 1.8); decal('crack', p, 2, 2.6, '#ff7a2a'); }); }); },
  tornado: (q, d) => { for (let i = 0; i < 8; i++) later(.3 + i * .42, () => { const a = rand(0, TAU), r = rand(2, 7), w = q.clone().addScaledVector(d, i * 1.6), x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r; bolt(V(x, gy(x, z), z), [2.2, 1.2, 4.4], 18); sound.thunder?.(q); }); },
  abyss_pit: (q, d, mine) => { const g = skullParts(new THREE.MeshStandardMaterial({ color: '#6a5f68', roughness: .8, emissive: '#2c1f42', emissiveIntensity: .5, transparent: true }), glowM([3.8, 1.1, 4.6])), life = 2.4, yaw = Math.atan2(-d.x, -d.z); decal('crack', q, 9, 3, '#b48aff'); if (mine) S.shake = Math.max(S.shake, .8); sound.roar?.(q); later(1.15, () => { dust(q, 16, 5, 4); shockRing(q, [2, 1, 3.4], 1, 10, .5, .4); });
    addActor(g, life, (u, t) => { const up = 1 - (1 - cl(t * 2)) ** 3, shut = cl((t - .95) * 6), dn = cl((t - life + .5) / .5); g.scale.setScalar(7); g.position.set(q.x, q.y - 6 + 7.6 * up - 8 * dn * dn, q.z); g.rotation.set(-1.05 + .55 * shut, yaw, 0); g.userData.jaw.rotation.x = .85 * cl(t * 3) * (1 - shut * .9); }); } // sobe de boca aberta para o céu e fecha
};
export const SKY_LEGENDS = new Set(['leg_trovao', 'leg_poente', 'leg_olho', 'leg_boca']);
export const hasLegendShow = id => id in SHOW;
export function legendShow(id, q, d, mine = false) { try { SHOW[id]?.(q.clone(), d.clone(), mine); } catch (e) { console.warn('[lendário]', id, e); } }
