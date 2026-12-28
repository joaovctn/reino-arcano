// Os modelos das armas novas, todos feitos aqui (nada para baixar). O punho fica na origem e a ponta em +Y, como em polearms.js.
// @imports-begin
import * as THREE from 'three';
import { limbGeo } from './armrig.js';
import { armAdder, armKit, armPlate } from './polearms.js';
import { skinEdge } from './weapon_skins.js';
// @imports-end
const metal3 = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const v2 = (x, y) => new THREE.Vector2(x, y), hdr = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
// Lâmina de verdade: seção em losango (fio, nervura, costas, nervura) que corre por uma linha. row = [x, y, nx, ny, fio, costas, grossura]
export function bladeGeo(rows) {
  rows = skinEdge(rows);
  const pos = [], idx = [], n = rows.length;
  for (const [x, y, nx, ny, a, b, t] of rows) { const l = Math.hypot(nx, ny) || 1, ux = nx / l, uy = ny / l; pos.push(x + ux * a, y + uy * a, 0, x, y, t, x - ux * b, y - uy * b, 0, x, y, -t); }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 4; s++) { const A = i * 4 + s, B = i * 4 + (s + 1) % 4; idx.push(A, B, A + 4, B, B + 4, A + 4); }
  idx.push(0, 2, 1, 0, 3, 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
const both = m => { const c = m.clone(); c.side = THREE.DoubleSide; if (m.userData.keep) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; } return c; };
const wraps = (P, K, y0, n, r, step = .021) => { for (let i = 0; i < n; i++) P(new THREE.TorusGeometry(r, .0045, 5, 12).rotateX(Math.PI / 2), K.wrap, 0, y0 + i * step, 0, i % 2 ? .2 : -.2); };
export const makeArm = f => (tier = 0, tint) => { const g = new THREE.Group(), K = armKit(tier, tint); K.edge2 = both(K.edge); K.steel2 = both(K.steel); f(g, K, armAdder(g)); return g; };

// ---------- guerreiro ----------
export const buildGreatsword = makeArm((g, K, P) => {
  P(new THREE.CylinderGeometry(.017, .019, .44, 10), K.wood, 0, -.12); wraps(P, K, -.31, 18, .0195); P(new THREE.CylinderGeometry(.024, .024, .02, 12), K.gold, 0, -.12);
  P(new THREE.SphereGeometry(.036, 14, 10), K.gold, 0, -.36).scale.set(1, .8, .62); P(new THREE.CylinderGeometry(.03, .024, .05, 8), K.dark, 0, .115);
  for (const s of [-1, 1]) { P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .13, 0], [s * .09, .135, 0], [s * .17, .155, 0], [s * .215, .20, 0]].map(p => new THREE.Vector3(...p))), 12, .0125, 7), K.dark); P(new THREE.OctahedronGeometry(.022, 0), K.gold, s * .22, .212); P(armPlate([[s * .03, .30], [s * .105, .335], [s * .03, .375]], .010, .004), K.steel); } // guarda e ganchos de aparar
  const w = [[.14, .034], [.31, .034], [.36, .062], [.70, .061], [1.05, .056], [1.28, .046], [1.40, .024], [1.45, .001]]; P(bladeGeo(w.map(([y, a]) => [0, y, 1, 0, a, a, .0095 * (y > 1.3 ? .6 : 1)])), K.edge2);
  P(new THREE.BoxGeometry(.024, .80, .0215), K.dark, 0, .74); if (K.rune) for (let i = 0; i < 5; i++) P(new THREE.BoxGeometry(.006, .055, .0245), K.rune, 0, .46 + i * .13, 0, 0, 0, i % 2 ? .5 : -.5);
  if (K.t >= 3) for (const s of [-1, 1]) P(armPlate([[s * .048, .46], [s * .085, .53], [s * .047, .56]], .008, .003), K.edge);
});
export const buildHammer = makeArm((g, K, P) => {
  P(new THREE.CylinderGeometry(.021, .023, 1.32, 10), K.wood, 0, .28); wraps(P, K, -.26, 22, .0245); for (const y of [-.30, .24, .62]) P(new THREE.CylinderGeometry(.031, .031, .03, 12), K.gold, 0, y); P(new THREE.OctahedronGeometry(.045, 0), K.dark, 0, -.41);
  P(new THREE.CylinderGeometry(.05, .042, .27, 8), K.dark, 0, .93); const head = new THREE.LatheGeometry([v2(.001, -.20), v2(.098, -.20), v2(.112, -.185), v2(.112, -.13), v2(.088, -.115), v2(.084, .05), v2(.066, .09), v2(.001, .09)], 8).rotateZ(-Math.PI / 2); head.scale(-1, 1, 1); const h = P(head, both(K.steel), .02, .95); h.material.flatShading = true;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i - 1.5) ** 2 + (j - 1.5) ** 2 < 4) P(new THREE.ConeGeometry(.018, .035, 4), K.edge, .232, .95 + (i - 1.5) * .043, (j - 1.5) * .043, 0, 0, -Math.PI / 2); // face dentada
  P(new THREE.ConeGeometry(.045, .23, 5), K.edge, -.17, .95, 0, 0, 0, Math.PI / 2 + .12); P(new THREE.ConeGeometry(.026, .15, 5), K.steel, 0, 1.13); P(new THREE.TorusGeometry(.089, .009, 6, 20).rotateY(Math.PI / 2), K.gold, .06, .95); P(new THREE.TorusGeometry(.089, .009, 6, 20).rotateY(Math.PI / 2), K.gold, -.02, .95);
  if (K.rune) for (const s of [-1, 1]) { P(new THREE.TorusGeometry(.036, .005, 5, 18), K.rune, .025, .95, s * .088); P(new THREE.OctahedronGeometry(.018, 0), K.rune, .025, .95, s * .09); }
});
export const buildKatana = makeArm((g, K, P) => {
  const red = metal3('#4a0f16', 0, .85); P(new THREE.CylinderGeometry(.0155, .0165, .30, 10), red, 0, -.03).scale.z = 1.25; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) P(new THREE.BoxGeometry(.036, .006, .003), K.wrap, 0, -.15 + i * .031, s * .0195, 0, 0, i % 2 ? .75 : -.75);
  P(new THREE.CylinderGeometry(.019, .019, .02, 12), K.gold, 0, -.185); P(new THREE.CylinderGeometry(.056, .056, .009, 20), K.dark, 0, .128); P(new THREE.TorusGeometry(.056, .005, 6, 24).rotateX(Math.PI / 2), K.gold, 0, .128); P(new THREE.CylinderGeometry(.018, .020, .035, 10), K.gold, 0, .15);
  const rows = []; for (let i = 0; i <= 14; i++) { const u = i / 14, y = .15 + u * .98, x = -.105 * u * u, tip = u > .93 ? (1 - u) / .07 : 1; rows.push([x, y, 1, .21 * u, .020 * tip * (1 - u * .15) + .0008, .015 * (u > .93 ? .25 + .75 * tip : 1), .0062 * (1 - u * .35)]); } P(bladeGeo(rows), K.edge2);
  P(bladeGeo(rows.map(([x, y, a, b, f, c, t]) => [x - .008, y, a, b, .003, c * .55, t * 1.18])), K.dark); if (K.rune) P(bladeGeo(rows.slice(1, 12).map(([x, y, a, b]) => [x + .010, y, a, b, .0022, .0022, .0072])), K.rune);
  const cord = metal3('#7a1520', 0, .9); for (let i = 0; i < 3; i++) P(new THREE.CylinderGeometry(.004, .003, .16, 5), cord, .012 + i * .006, -.26, 0, 0, 0, .10 * (i - 1));
});
// ---------- arqueiro ----------
export const buildLongbow = makeArm((g, K, P) => {
  const yew = K.limb || metal3(['#7a4a24', '#5b3a24', '#3a2a30', '#242a38', '#1a1922'][K.t], .06 + K.t * .1, .5);
  for (const s of [1, -1]) {
    P(limbGeo([[0, .07, 0], [0, .30, .012], [0, .54, -.022], [0, .70, -.085], [0, .795, -.14]].map(([x, y, z]) => new THREE.Vector3(x, s * y, z)), .019, .009, .0155, .007), yew); P(new THREE.ConeGeometry(.012, .075, 6), metal3('#d8cbb0', .05, .5), 0, s * .80, -.145, s > 0 ? -.5 : Math.PI + .5);
    for (const y of [.10, .34, .56]) P(new THREE.TorusGeometry(.0205 - y * .010, .0055, 6, 12).rotateX(Math.PI / 2), K.gold, 0, s * y, y < .2 ? .003 : y < .4 ? .010 : -.028); if (K.rune) for (const y of [.18, .24, .42]) P(new THREE.BoxGeometry(.005, .03, .004), K.rune, 0, s * y, .029, 0, 0, .5);
    if (K.t >= 2) P(armPlate([[0, s * .12], [.045, s * .20], [0, s * .30]], .005, .003), K.steel, .012, 0, .008);
  }
  P(new THREE.CylinderGeometry(.022, .022, .17, 10), K.wrap); const cordM = new THREE.MeshBasicMaterial({ color: '#e6dcc4' }); g.userData.cord = [0, 1].map(() => P(new THREE.CylinderGeometry(.0028, .0028, 1, 4).translate(0, .5, 0), cordM));
});
export const buildCrossbow = makeArm((g, K, P) => { // +Y = para onde atira, +Z = para cima
  P(armPlate([[-.021, -.36], [.021, -.36], [.021, .46], [-.021, .46]], .042, .006), K.wood, 0, 0, .012); P(new THREE.BoxGeometry(.036, .20, .085), K.wood, 0, -.30, -.022, .16); P(new THREE.BoxGeometry(.04, .012, .10), K.gold, 0, -.405, -.036, .16); P(new THREE.BoxGeometry(.030, .055, .11), K.wrap, 0, .0, -.05, -.22);
  P(new THREE.BoxGeometry(.05, .10, .052), K.dark, 0, .42, .012); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, .455, .02], [s * .14, .46, .02], [s * .28, .415, .02], [s * .375, .33, .02]].map(p => new THREE.Vector3(...p))); P(new THREE.TubeGeometry(c, 14, .014, 6), K.steel); P(new THREE.OctahedronGeometry(.017, 0), K.gold, s * .378, .327, .02); const L = Math.hypot(.375, .22); P(new THREE.CylinderGeometry(.0032, .0032, L, 4), hdr('#d9d2c0', .8), s * .1875, .22, .04, 0, 0, s * -Math.atan2(.375, .22)); P(armPlate([[s * .10, .47], [s * .19, .505], [s * .22, .44]], .006, .003), K.edge, 0, 0, .02); }
  P(new THREE.TorusGeometry(.045, .007, 6, 16, Math.PI), K.dark, 0, .47, .01); P(new THREE.CylinderGeometry(.016, .016, .05, 10).rotateZ(Math.PI / 2), K.gold, 0, .11, .04); P(new THREE.BoxGeometry(.007, .05, .045), K.dark, 0, .06, -.03, .5);
  const bolt = new THREE.Group(); armAdder(bolt)(new THREE.CylinderGeometry(.0055, .0055, .38, 6), metal3('#3a2a1c', 0, .7), 0, .30, 0); armAdder(bolt)(new THREE.ConeGeometry(.014, .06, 4), K.edge, 0, .51, 0); for (const r of [0, 1.57]) armAdder(bolt)(new THREE.BoxGeometry(.034, .06, .002), metal3('#7a1f1f', 0, .9), 0, .15, 0, 0, r); bolt.position.z = .045; g.add(bolt); g.userData.bolt = bolt;
  if (K.rune) for (const y of [-.14, -.05, .20, .29]) P(new THREE.BoxGeometry(.007, .035, .003), K.rune, .022, y, .012, 0, Math.PI / 2, .5);
});
export const buildKnife = makeArm((g, K, P) => {
  P(new THREE.CylinderGeometry(.0115, .0125, .115, 8), K.wrap, 0, -.005); P(new THREE.TorusGeometry(.019, .0045, 6, 16), K.dark, 0, -.085); P(new THREE.BoxGeometry(.062, .012, .018), K.dark, 0, .062);
  P(bladeGeo([[0, .07, 1, 0, .012, .012, .006], [0, .12, 1, 0, .023, .023, .007], [0, .20, 1, 0, .018, .018, .006], [0, .335, 1, 0, .001, .001, .001]]), K.edge2); if (K.rune) P(new THREE.BoxGeometry(.004, .11, .016), K.rune, 0, .16); const c = metal3('#5a1418', 0, .95); P(new THREE.CylinderGeometry(.003, .005, .10, 4), c, .012, -.14, 0, 0, 0, .25);
});
// ---------- mago ----------
const spark = tier => ['#7fd0ff', '#7fd0ff', '#8fb8ff', '#ffb36a', '#d59aff'][Math.min(4, tier)];
export const buildWand = makeArm((g, K, P) => {
  const c = spark(K.t); P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.11, 0], [.006, 0, .004], [-.007, .12, 0], [.006, .24, -.005], [0, .33, 0]].map(p => new THREE.Vector3(...p))), 30, .0105, 8), K.wood); for (let i = 0; i < 22; i++) { const u = i / 21, a = u * 15; P(new THREE.SphereGeometry(.0042, 6, 5), K.gold, Math.cos(a) * .0135, .06 + u * .25, Math.sin(a) * .0135); }
  P(new THREE.SphereGeometry(.019, 10, 8), K.gold, 0, -.115); P(new THREE.CylinderGeometry(.016, .016, .018, 10), K.gold, 0, .055); for (let i = 0; i < 4; i++) { const a = i * 1.571; P(new THREE.ConeGeometry(.006, .075, 5), K.gold, Math.cos(a) * .021, .355, Math.sin(a) * .021, -Math.sin(a) * .28, 0, Math.cos(a) * .28); } P(new THREE.OctahedronGeometry(.021, 0), hdr(c, 2.2), 0, .375).scale.y = 1.9;
});
export const buildSpellblade = makeArm((g, K, P) => {
  const c = spark(K.t), glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  P(new THREE.CylinderGeometry(.015, .017, .21, 10), K.wood, 0, -.02); wraps(P, K, -.11, 9, .0175); P(new THREE.OctahedronGeometry(.026, 0), hdr(c, 1.6), 0, -.15); for (const s of [-1, 1]) P(armPlate([[0, .10], [s * .06, .105, s * .125, .20], [s * .07, .16, s * .02, .165]], .014, .004), K.gold);
  for (const s of [-1, 1]) P(bladeGeo([[s * .026, .15, s, 0, .013, .008, .006], [s * .034, .34, s, 0, .014, .008, .006], [s * .024, .56, s, 0, .002, .004, .002]]), K.steel2); // dois trilhos de aço que seguram a luz
  P(bladeGeo([[0, .15, 1, 0, .017, .017, .005], [0, .5, 1, 0, .022, .022, .006], [0, .86, 1, 0, .017, .017, .005], [0, 1.08, 1, 0, .001, .001, .001]]), both(hdr(c, 1.9))); P(bladeGeo([[0, .14, 1, 0, .036, .036, .012], [0, .5, 1, 0, .046, .046, .014], [0, .9, 1, 0, .034, .034, .011], [0, 1.14, 1, 0, .001, .001, .001]]), glowM);
});
export const buildAstral = makeArm((g, K, P) => {
  const c = spark(K.t); P(new THREE.IcosahedronGeometry(.075, 1), hdr(c, 1.25)); P(new THREE.IcosahedronGeometry(.098, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(.9), transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }));
  g.userData.rings = [[.135, .55, 0], [.165, -.8, .6], [.195, 1.35, 1.2]].map(([r, a, b]) => { const q = new THREE.Group(), R = armAdder(q); R(new THREE.TorusGeometry(r, .0055, 6, 40), K.gold); for (let i = 0; i < 4; i++) R(new THREE.OctahedronGeometry(.011, 0), K.steel, Math.cos(i * 1.571) * r, Math.sin(i * 1.571) * r); q.rotation.set(a, b, 0); g.add(q); return q; });
});
// ---------- mago das trevas ----------
const soul = tier => ['#8fe08a', '#8fe08a', '#7fd8c8', '#ff6a3a', '#b46aff'][Math.min(4, tier)], bone = () => metal3('#cfc3a4', .02, .62);
export const buildScythe = makeArm((g, K, P) => {
  const B = bone(); P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.02, -.72, 0], [-.02, -.35, 0], [0, 0, 0], [.03, .45, 0], [.0, .85, 0], [-.03, 1.08, 0]].map(p => new THREE.Vector3(...p))), 40, .0175, 8), K.wood); wraps(P, K, -.09, 10, .021); wraps(P, K, .34, 7, .021);
  for (let i = 0; i < 6; i++) { const y = .56 + i * .072; P(new THREE.CylinderGeometry(.026, .021, .034, 7), B, .022 - i * .006, y); P(new THREE.ConeGeometry(.009, .05, 5), B, -.012 - i * .006, y, 0, 0, 0, 1.9); } // espinha de osso subindo o cabo
  const rows = []; for (let i = 0; i <= 18; i++) { const u = i / 18, a = 1.72 - u * 1.62, R = .80, x = -.04 + Math.cos(a) * R * .98 + .10, y = .34 + Math.sin(a) * R * .92, w = Math.sin(Math.min(1, u * 1.6 + .25) * Math.PI / 2) * (1 - u ** 2.4); rows.push([x, y, -Math.cos(a), -Math.sin(a), .085 * w + .0008, .030 * w + .0008, .0085 * (1 - u * .6)]); }
  P(bladeGeo(rows), K.edge2); P(bladeGeo(rows.slice(0, 15).map(([x, y, a, b, f, c, t]) => [x - a * .012, y - b * .012, a, b, .012, c * .9, t * 1.3])), both(K.dark)); if (K.rune) P(bladeGeo(rows.slice(2, 14).map(([x, y, a, b, f]) => [x + a * f * .42, y + b * f * .42, a, b, .003, .003, .0095])), K.rune);
  const sk = skull(B, soul(K.t), .8); sk.position.set(-.03, 1.10, .0); g.add(sk); P(armPlate([[-.03, 1.04], [-.13, 1.03, -.20, .93], [-.11, .985, -.03, .97]], .012, .005), K.steel);
});
export const boneSkull = c => skull(bone(), c);
function skull(B, c, s = 1) {
  const g = new THREE.Group(), P = armAdder(g), k = P(new THREE.SphereGeometry(.062, 16, 12), B, 0, .035); k.scale.set(.92, .95, 1.12); P(new THREE.BoxGeometry(.066, .046, .062), B, 0, -.022, .028); P(new THREE.BoxGeometry(.056, .020, .046), B, 0, -.058, .028, .22); const eye = hdr(c, 2.4), hole = new THREE.MeshBasicMaterial({ color: '#050304' });
  for (const x of [-1, 1]) { P(new THREE.SphereGeometry(.018, 10, 8), hole, x * .024, .022, .056); P(new THREE.SphereGeometry(.0075, 8, 6), eye, x * .024, .022, .071); P(new THREE.SphereGeometry(.014, 8, 6), B, x * .044, -.004, .040); } P(new THREE.ConeGeometry(.008, .018, 3), hole, 0, -.006, .064); for (let i = 0; i < 6; i++) P(new THREE.BoxGeometry(.0065, .013, .005), B, (i - 2.5) * .0088, -.046, .060); g.scale.setScalar(s); return g;
}
export const buildSkullstaff = makeArm((g, K, P) => {
  const B = bone(); P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1.02, 0], [.015, -.5, 0], [-.012, 0, .01], [.014, .42, 0], [0, .72, 0]].map(p => new THREE.Vector3(...p))), 36, .0185, 8), K.wood); wraps(P, K, -.08, 9, .022); for (const y of [-1.0, .30, .70]) P(new THREE.CylinderGeometry(.027, .027, .028, 10), K.gold, 0, y);
  for (const s of [-1, 1]) P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .66, 0], [s * .085, .72, -.01], [s * .125, .84, -.01], [s * .075, .98, 0]].map(p => new THREE.Vector3(...p))), 16, .0125, 6), B); // garras de costela em volta
  const sk = skull(B, soul(K.t), 1.35); sk.position.set(0, .85, 0); g.add(sk); for (const s of [-1, 1]) P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * .05, .93, 0], [s * .12, 1.0, -.02], [s * .125, 1.10, .01], [s * .075, 1.17, .05]].map(p => new THREE.Vector3(...p))), 14, .013, 7), K.dark);
  for (let i = 0; i < 3; i++) P(new THREE.OctahedronGeometry(.012, 0), hdr(soul(K.t), 1.8), 0, .36 + i * .10, .022); const c = metal3('#231028', 0, .95, { side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) P(new THREE.PlaneGeometry(.03, .26 + i % 2 * .08), c, Math.cos(i * 1.571) * .028, .55, Math.sin(i * 1.571) * .028, 0, i * 1.571);
});
export const buildAthame = makeArm((g, K, P) => {
  const rows = []; for (let i = 0; i <= 16; i++) { const u = i / 16, w = .021 * (1 - u ** 3) + .001; rows.push([Math.sin(u * 11) * .013 * (1 - u * .4), .075 + u * .37, 1, 0, w, w, .006 * (1 - u * .6)]); } P(bladeGeo(rows), K.edge2); P(bladeGeo(rows.slice(0, 13).map(([x, y]) => [x, y, 1, 0, .0035, .0035, .0078])), hdr('#c01828', 1.6));
  P(new THREE.CylinderGeometry(.013, .015, .13, 8), metal3('#2a0c14', .1, .7), 0, 0); wraps(P, K, -.05, 5, .0155); for (const s of [-1, 1]) P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .068, 0], [s * .045, .062, 0], [s * .07, .10, 0], [s * .055, .135, 0]].map(p => new THREE.Vector3(...p))), 10, .008, 6), K.dark); const sk = skull(bone(), '#ff3040', .42); sk.position.set(0, -.088, 0); g.add(sk);
});

// o que cada tipo põe em cada mão. kind diz ao fx/armrig.js como segurar; len e base são do rastro da lâmina
export const ARSENAL = {
  greatsword: [{ kind: 'sword', hand: 'R', build: buildGreatsword, len: 1.40, base: .4 }], hammer: [{ kind: 'sword', hand: 'R', build: buildHammer, len: 1.10, base: .78 }], katana: [{ kind: 'sword', hand: 'R', build: buildKatana, len: 1.10, base: .2 }],
  longbow: [{ kind: 'bow', hand: 'L', build: buildLongbow, scale: 1.26 }], crossbow: [{ kind: 'xbow', hand: 'R', build: buildCrossbow, scale: 1.12 }], knives: [{ kind: 'sword', hand: 'R', build: buildKnife, scale: 1.4, len: .33, base: .08 }, { kind: 'sword', hand: 'L', build: buildKnife, scale: 1.4, len: .33, base: .08 }],
  wand: [{ kind: 'staff', hand: 'R', build: buildWand, scale: 1.4 }], spellblade: [{ kind: 'sword', hand: 'R', build: buildSpellblade, len: 1.08, base: .2 }], astral: [{ kind: 'astral', hand: 'R', build: buildAstral }],
  scythe: [{ kind: 'sword', hand: 'R', build: buildScythe, len: 1.12, base: .7, out: .55 }], skullstaff: [{ kind: 'staff', hand: 'R', build: buildSkullstaff }], athame: [{ kind: 'sword', hand: 'R', build: buildAthame, len: .44, base: .08 }]
};
