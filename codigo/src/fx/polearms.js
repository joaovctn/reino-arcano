// Machado de duas mãos e lança: modelos feitos à mão, com o cabo na origem e a ponta em +Y (o punho do fx/armrig.js segura no zero).
// @imports-begin
import * as THREE from 'three';
import { skinKit } from './weapon_skins.js';
// @imports-end
const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const RUNE = ['', '', '#7ec8ff', '#ff7a3a', '#c084fc', '#ffd36b'], HAFT = ['#5a4028', '#4a3222', '#33241c', '#241c22', '#1b171d'];
export const armKit = (tier, tint) => { const t = Math.min(4, tier); return skinKit({ t, wood: std(HAFT[t], .05, .72), dark: std('#2a2c33', .85, .42), steel: std(tint || ['#8b8d92', '#a3a9b3', '#aeb6c4', '#8f93a4', '#a8a2b8'][t], .92, .3), edge: std('#c4cbd6', .85, .36), gold: std(['#6d5a3a', '#8c7a4f', '#b08d49', '#c9a052', '#dcb765'][t], .9, .34), wrap: std('#1f1512', 0, .95), rune: RUNE[t] ? new THREE.MeshBasicMaterial({ color: new THREE.Color(RUNE[t]).multiplyScalar(1.7) }) : null }); };
export const armAdder = g => (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };
export const armPlate = (pts, depth, bevel, curves) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p); s.closePath(); void curves; return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel * .8, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -depth / 2); };
export function buildAxe(tier = 0, tint) {
  const g = new THREE.Group(), K = armKit(tier, tint), P = armAdder(g), w = new THREE.CatmullRomCurve3([[0, -.34, 0], [0, -.05, .004], [.004, .35, 0], [0, .75, -.004], [0, 1.05, 0]].map(p => new THREE.Vector3(...p)));
  P(new THREE.TubeGeometry(w, 24, .0195, 9), K.wood); for (let i = 0; i < 9; i++) P(new THREE.TorusGeometry(.0212, .0045, 5, 12).rotateX(Math.PI / 2), K.wrap, 0, -.1 + i * .022, 0, .18); for (const y of [-.13, .11, .56]) P(new THREE.CylinderGeometry(.026, .026, .028, 12), K.gold, 0, y);
  P(new THREE.OctahedronGeometry(.045, 0), K.dark, 0, -.36).scale.y = 1.5; for (const s of [-1, 1]) P(new THREE.BoxGeometry(.012, .36, .012), K.dark, 0, .72, s * .021); // reforço de ferro ao longo do cabo
  P(new THREE.CylinderGeometry(.036, .034, .24, 10), K.dark, 0, .92); P(new THREE.ConeGeometry(.022, .2, 6), K.steel, 0, 1.17); // miolo e ponta
  // lâmina barbada: corpo escuro por dentro, fio polido por fora
  P(armPlate([[.02, .82], [.12, .84, .2, .66], [.245, .615], [.335, .86, .27, 1.17], [.2, 1.1, .1, 1.02], [.02, 1.03]], .017, .007), K.steel); P(armPlate([[.243, .62], [.36, .88, .272, 1.185], [.312, .88, .243, .62]], .005, .006), K.edge); P(armPlate([[.03, .87], [.1, .87, .18, .78], [.232, .9, .2, 1.03], [.1, .98, .03, .985]], .026, .003), K.dark);
  P(armPlate([[-.02, .85], [-.1, .87, -.21, .8], [-.1, .93, -.02, .98]], .02, .006), K.steel); // gancho de trás
  if (K.rune) for (const [x, y, l, r] of [[.09, .925, .06, .4], [.135, .93, .075, -.25], [.175, .915, .06, .55]]) P(new THREE.BoxGeometry(.007, l, .036), K.rune, x, y, 0, 0, 0, r);
  if (K.t >= 2) for (const s of [-1, 1]) P(new THREE.ConeGeometry(.011, .07, 5), K.gold, -.02, .92 + s * .1, 0, 0, 0, 1.4); if (K.t >= 3) { P(new THREE.OctahedronGeometry(.026, 0), K.rune, 0, .925, .04); P(new THREE.OctahedronGeometry(.026, 0), K.rune, 0, .925, -.04); P(armPlate([[-.02, .9], [-.16, .96, -.17, 1.1], [-.1, .99, -.02, .96]], .014, .005), K.edge); }
  return g;
}
export function buildSpear(tier = 0, tint) {
  const g = new THREE.Group(), K = armKit(tier, tint), P = armAdder(g); P(new THREE.CylinderGeometry(.0165, .0185, 1.98, 10), K.wood, 0, .14); for (let i = 0; i < 11; i++) P(new THREE.TorusGeometry(.0195, .004, 5, 12).rotateX(Math.PI / 2), K.wrap, 0, -.11 + i * .021, 0, .15); for (const y of [-.14, .14, .5]) P(new THREE.CylinderGeometry(.024, .024, .024, 12), K.gold, 0, y);
  P(new THREE.ConeGeometry(.022, .2, 6).rotateX(Math.PI), K.dark, 0, -.94); P(new THREE.CylinderGeometry(.018, .03, .17, 10), K.dark, 0, 1.17); P(new THREE.TorusGeometry(.03, .008, 6, 14).rotateX(Math.PI / 2), K.gold, 0, 1.1);
  const blade = new THREE.CylinderGeometry(0, .062, .36, 4).rotateY(Math.PI / 4).scale(1, 1, .24), low = new THREE.CylinderGeometry(.062, .012, .1, 4).rotateY(Math.PI / 4).scale(1, 1, .24); P(blade, K.edge, 0, 1.5); P(low, K.steel, 0, 1.27); P(new THREE.BoxGeometry(.011, .36, .03), K.steel, 0, 1.42); // folha losangular com nervura
  for (const s of [-1, 1]) P(armPlate([[0, 1.2], [s * .07, 1.2, s * .135, 1.31], [s * .06, 1.265, 0, 1.262]], .012, .005), K.steel); // asas: seguram a presa na ponta
  const cloth = std('#5a1418', 0, .95, { side: THREE.DoubleSide }); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; P(new THREE.ConeGeometry(.011, .2 + (i % 3) * .04, 4).rotateX(Math.PI), cloth, Math.cos(a) * .024, .98, Math.sin(a) * .024, Math.sin(a) * .13, 0, -Math.cos(a) * .13); }
  if (K.rune) { P(new THREE.BoxGeometry(.006, .2, .034), K.rune, 0, 1.42); for (const y of [.62, .74, .86]) P(new THREE.TorusGeometry(.0195, .0035, 5, 14).rotateX(Math.PI / 2), K.rune, 0, y); } if (K.t >= 3) for (const s of [-1, 1]) P(armPlate([[0, 1.26], [s * .1, 1.32, s * .1, 1.46], [s * .045, 1.36, 0, 1.33]], .009, .004), K.edge);
  return g;
}
// no lugar do modelo simples do boneco de reserva (world/paperdoll3d.js)
export const POLE = { axe_2h: { build: buildAxe, len: 1.08, base: .78, grip: .34 }, spear: { build: buildSpear, len: 1.66, base: 1.18, grip: .46 } };
/** Onde a segunda mão pega no mesmo cabo, medido da primeira (m). */
export const GRIP2 = { greatsword: .19, hammer: .36, katana: .12, scythe: -.38, spellblade: .1 };
