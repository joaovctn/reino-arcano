// Calças e botas: material de cada família (pintado no corpo por outfit_mats.js) e os volumes presos na coxa, no joelho, na canela e no pé.
// @imports-begin
import * as THREE from 'three';
import { orna, taperGeo } from './ornaments.js';
import { emblem } from './weapon_skins.js';
// @imports-end
/* calça · pat: material · thigh: o que vai na coxa · knee: joelheira. bota · boot: material · top: boca do cano (0 joelho, 1 tornozelo) · cuff: acabamento da boca · toe: bico · side: figura no tornozelo */
export const LEG_FAM = {
  couro:       { pat: 'wet', thigh: 'strap', knee: '', boot: 'leather', top: .30, cuff: 'fold', toe: '' },
  vigia:       { pat: 'bandage', thigh: 'lame', knee: 'cop', boot: 'steel', top: .16, cuff: 'plate', toe: 'cap' },
  artesao:     { pat: 'leather', thigh: 'pouch', knee: 'gear', boot: 'patch', top: .22, cuff: 'fold', toe: 'cap', side: 'gear' },
  ossos:       { pat: 'bandage', thigh: 'bones', knee: 'skull', boot: 'bone', top: .20, cuff: 'bones', toe: 'claw' },
  ignea:       { pat: 'lava', thigh: 'rocks', knee: 'rock', boot: 'stone', top: .18, cuff: 'rocks', toe: 'rock' },
  afogado:     { pat: 'wet', thigh: 'chain', knee: 'shell', boot: 'scales', top: .25, cuff: 'moss', toe: '', side: 'bell' },
  troll:       { pat: 'fur', thigh: 'fur', knee: 'ice', boot: 'leather', top: .24, cuff: 'fur', toe: 'claw' },
  lodo:        { pat: 'scute', thigh: 'thorns', knee: 'shell', boot: 'bark', top: .14, cuff: 'moss', toe: 'claw' },
  meianoite:   { pat: 'night', thigh: 'strap', knee: 'moon', boot: 'leather', top: .10, cuff: 'plate', toe: 'curl', side: 'moon' },
  real:        { pat: 'filigree', thigh: 'lame', knee: 'crown', boot: 'steel', top: .14, cuff: 'plate', toe: 'cap' },
  coroas:      { pat: 'crowns', thigh: 'thorns', knee: 'crown', boot: 'filigree', top: .18, cuff: 'crown', toe: 'claw', side: 'eye' },
  tempestade:  { pat: 'storm', thigh: 'lame', knee: 'bolt', boot: 'steel', top: .16, cuff: 'plate', toe: 'cap', side: 'wing' },
  mestre:      { pat: 'scales', thigh: 'lame', knee: 'horn', boot: 'steel', top: .12, cuff: 'crown', toe: 'spike' },
  ceu_partido: { pat: 'runestone', thigh: 'rocks', knee: 'gem', boot: 'stone', top: .20, cuff: 'rocks', toe: 'rock' },
  alturas:     { pat: 'scales', thigh: 'thorns', knee: 'horn', boot: 'scute', top: .15, cuff: 'bones', toe: 'claw', side: 'wing' },
  ysgarth:     { pat: 'flesh', thigh: 'bones', knee: 'eye', boot: 'scales', top: .16, cuff: 'bones', toe: 'claw' },
  fome_lua:    { pat: 'night', thigh: 'thorns', knee: 'mouth', boot: 'scales', top: .16, cuff: 'crown', toe: 'claw', side: 'moon' },
  cinzas:      { pat: 'ember', thigh: 'rocks', knee: 'sun', boot: 'steel', top: .18, cuff: 'crown', toe: 'spike' },
  ultimo_ceu:  { pat: 'stars', thigh: 'shards', knee: 'star', boot: 'filigree', top: .12, cuff: 'plate', toe: 'curl', side: 'wing' }
};
const LEG_TIER = ['couro', 'couro', 'vigia', 'artesao', 'real', 'ultimo_ceu']; // fora do online a peça só tem degrau
export const legFam = i => !i ? '' : LEG_FAM[String(i.id || '').replace(/^(calca|bota)_/, '')] ? i.id.replace(/^(calca|bota)_/, '') : LEG_TIER[Math.min(5, i.tier || 0)];
export const LEG_TINT = { ossos: { bone: '#c9bd9c', horn: '#8a7a5a', glow: '#a78bfa' }, ignea: { glow: '#ff7a1a' }, afogado: { glow: '#9fd8d0' }, troll: { fur: '#6d7d86', horn: '#cfd6da' }, lodo: { horn: '#b9b07c', wood: '#4a4a2c' }, meianoite: { glow: '#7f9cff' }, ysgarth: { bone: '#d2c4a4', horn: '#a8946c', glow: '#ff4a3a' }, fome_lua: { glow: '#ff5a7a', horn: '#8a7a94' }, cinzas: { glow: '#ff5a2a', horn: '#3a3238' }, tempestade: { glow: '#9fd0ff' }, ceu_partido: { glow: '#7fe0d0' }, alturas: { horn: '#d8b48a', glow: '#ffb35a', bone: '#d8b48a' }, ultimo_ceu: { glow: '#c8a8ff', ice: '#cbb8ff' }, coroas: { horn: '#d8b070' } };

/** Coxa: x para fora, y do quadril para baixo. Só o lado de fora e a frente, para não raspar quando as pernas se cruzam. */
export function thighArt(k, s, f) {
  const o = orna, t = f.thigh; const band = (y, r = .098, m = 'leather') => { k.add(m, o.cyl(r, r - .004, .030, 16, 1), 0, y, 0); k.add('trim', o.ball(.013, 8, 6), s * .02, y, r + .004, 0, 0, 0, [1.5, 1, .6]); };
  if (t === 'strap' || t === 'pouch') { band(-.20); band(-.30, .092); if (t === 'pouch') { k.add('leather', new THREE.BoxGeometry(.045, .095, .070), s * .112, -.25, .01); k.add('trim', new THREE.BoxGeometry(.012, .02, .03), s * .137, -.235, .01); k.add('plate', o.cyl(.007, .007, .10, 6), s * .125, -.19, .02); } }
  else if (t === 'lame') for (let i = 0; i < 3; i++) { k.add('plate', o.slab([[-.062, .045], [.062, .045], [.054, -.04], [0, -.062], [-.054, -.04]], .012, .004), s * (.100 - i * .006), -.13 - i * .085, .012, 0, s * 1.25, s * .06); k.add('trim', o.ball(.0085, 7, 5), s * (.112 - i * .006), -.115 - i * .085, .012); }
  else if (t === 'bones') for (let i = 0; i < 3; i++) k.add('bone', taperGeo([[s * .03, 0, .092], [s * .09, -.012, .055], [s * .108, .01, -.01]], .014 - i * .001, .005, 9, 6), 0, -.15 - i * .075, 0);
  else if (t === 'rocks') { const r = o.rnd(17); for (let i = 0; i < 7; i++) { const a = .3 + r() * 1.5; k.add(i % 2 ? 'rock' : 'rock2', o.oct(.030 + r() * .016), s * Math.sin(a) * .092, -.12 - i * .035, Math.cos(a) * .088, r() * 3, r() * 3, r()); } k.add('glow', o.oct(.017), s * .096, -.21, .04); }
  else if (t === 'chain') { o.chain(k, [[0, -.14, .095], [s * .09, -.20, .055], [s * .102, -.16, -.03]], 11); o.chain(k, [[0, -.20, .092], [s * .088, -.28, .05], [s * .098, -.23, -.03]], 11); }
  else if (t === 'fur') o.furRing(k, 'fur', .098, .094, -.33, .075, 26, 90 + s, .95);
  else if (t === 'thorns') for (let i = 0; i < 4; i++) k.add('horn', taperGeo([[0, 0, 0], [s * .040, .012, 0], [s * .062, .050, 0]], .016 - i * .002, .001, 8, 6), s * .086, -.13 - i * .065, .012);
  else if (t === 'shards') for (let i = 0; i < 4; i++) o.crystal(k, i % 2 ? 'glow' : 'ice', s * .088, -.14 - i * .062, .01, .2, -s * (1.0 - i * .1), .085 - i * .008, .012);
}
export function kneeArt(k, s, f) {
  const o = orna, t = f.knee; if (!t) return; if (['cop', 'horn', 'shell', 'rock', 'ice'].includes(t)) { k.add(t === 'shell' ? 'shell' : t === 'rock' ? 'rock2' : 'plate', o.ball(.068, 12, 8), 0, 0, .040, 0, 0, 0, [1.15, 1.15, 1.0]); if (t !== 'rock') k.add('trim', o.ring(.056, .006), 0, 0, .092); }
  if (t === 'horn') k.add('horn', taperGeo([[0, 0, 0], [0, .018, .045], [0, .062, .070]], .020, .002, 9, 7), 0, 0, .090); else if (t === 'rock') { for (let i = 0; i < 3; i++) k.add('rock', o.cone(.020, .07, 5), (i - 1) * .034, .03, .085, .9, 0, -(i - 1) * .5); k.add('glow', o.oct(.014), 0, -.01, .100); } else if (t === 'ice') for (let i = -1; i < 2; i++) o.crystal(k, 'ice', i * .026, .01, .088, .8, -i * .5, .085 - Math.abs(i) * .02, .013); else if (t === 'shell') for (let i = 0; i < 5; i++) k.add('trim', o.cyl(.003, .005, .085, 5), (i - 2) * .013, 0, .098 - Math.abs(i - 2) * .004, 0, 0, -(i - 2) * .22);
  else if (t !== 'cop') { k.add(['mouth', 'eye'].includes(t) ? 'flesh' : 'plate', o.ball(.062, 12, 8), 0, 0, .036, 0, 0, 0, [1.12, 1.12, 1.05]); emblem(k, t, 0, 0, .104, { gear: .62, skull: .62, moon: .52, crown: .72, bolt: .50, gem: .75, eye: .68, mouth: .62, sun: .50, star: .50 }[t] || .6); }
}
/** Canela: a boca do cano fica em y (a mesma linha onde a pintura da bota começa). */
export function shinArt(k, s, f, y, low = 0) { // low: a barra da túnica tapa a canela, então o cano é curto
  const o = orna, c = f.cuff, R = low ? .076 : .098, q = low ? .55 : 1; if (c === 'fold') { k.add('leather', o.cyl(R + .016, R, .070, 16, 1), 0, y - .015, -.006); k.add('trim', o.ring(R + .015, .0045).rotateX(Math.PI / 2), 0, y + .020, -.006); k.add('leather', o.cyl(R - .012, R - .014, .022, 16, 1), 0, y - .16 * q, -.004); k.add('trim', new THREE.BoxGeometry(.026, .028, .010), s * .02, y - .16 * q, R - .016); }
  else if (c === 'plate') { k.add('plate', o.slab([[-.060, .0], [0, .075], [.060, 0], [.046, -.20 * q], [0, -.27 * q], [-.046, -.20 * q]], .012, .004), 0, y - .01, R - .008, -.05); k.add('trim', o.slab([[-.006, .05], [.006, .05], [.004, -.22 * q], [-.004, -.22 * q]], .010, .002), 0, y, R + .004, -.05); k.add('trim', o.ring(R + .002, .006).rotateX(Math.PI / 2), 0, y - .005, -.004); }
  else if (c === 'crown') { k.add('trim', o.cyl(R + .004, R + .002, .024, 18, 1), 0, y - .01, -.004); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 4.4; k.add('trim', o.cone(.012, i % 2 ? .045 : .075, 4), Math.sin(a) * (R + .004), y + (i % 2 ? .018 : .032), Math.cos(a) * (R + .004), Math.cos(a) * .15, 0, -Math.sin(a) * .15); } }
  else if (c === 'fur') { o.furRing(k, 'fur', R, R, y, .080, 28, 95 + s, .9); o.furRing(k, 'fur', R - .010, R - .010, y - .15, .060, 22, 97 + s, .95); for (const e of [0, 1]) k.add('leather', o.ring(R - .004 - e * .008, .006).rotateX(Math.PI / 2 + .12), 0, y - .055 - e * .16, 0); }
  else if (c === 'bones') { for (const e of [-1, 1]) k.add('bone', taperGeo([[e * .064, .035 * q, .055], [e * .062, -.10 * q, .070], [e * .036, -.27 * q, .074]], .015, .008, 10, 6), 0, y, 0); for (let i = 0; i < 3; i++) k.add('bone', o.cyl(.010, .010, .085, 6), 0, y - .03 - i * .085 * q, R - .010 - i * .003, 0, 0, Math.PI / 2 + (i % 2 ? .18 : -.18)); }
  else if (c === 'rocks') { const r = o.rnd(31); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 4.2; k.add(i % 2 ? 'rock' : 'rock2', o.cone(.022, .07 + r() * .04, 5), Math.sin(a) * R, y + .01, Math.cos(a) * R, Math.cos(a) * .35, 0, -Math.sin(a) * .35); } k.add('glow', o.oct(.016), 0, y - .10 * q, R - .002, 0, 0, 0, [1, 1.7, 1]); }
  else if (c === 'moss') for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.add('moss', taperGeo([[0, 0, 0], [Math.sin(a) * .018, -.03, Math.cos(a) * .018], [Math.sin(a) * .012, -.09 - i % 3 * .03, Math.cos(a) * .012]], .013, .002, 6, 5), Math.sin(a) * R, y + .005, Math.cos(a) * R); }
}
/** Pé: tornozelo no zero, bico para a frente (z). */
export function footArt(k, s, f, g) {
  const o = orna, t = f.toe, y = g.y, z = g.z; if (t === 'cap' || t === 'spike' || t === 'curl') { k.add('plate', o.ball(1, 14, 8), 0, y + .020, z - .045, 0, 0, 0, [.050, .040, .060]); k.add('trim', o.ring(.044, .005, Math.PI).rotateX(-.25), 0, y + .022, z - .085); if (t === 'spike') k.add('trim', o.cone(.014, .075, 6), 0, y + .020, z + .030, Math.PI / 2); if (t === 'curl') k.add('trim', taperGeo([[0, 0, 0], [0, .010, .045], [0, .055, .062], [0, .070, .035]], .017, .003, 12, 7), 0, y + .018, z - .005); }
  else if (t === 'claw') for (let i = -1; i < 2; i++) k.add('horn', taperGeo([[0, 0, 0], [i * .008, .010, .035], [i * .012, -.018, .068]], .014, .001, 8, 6), i * .026, y + .022, z - .020 - Math.abs(i) * .012);
  else if (t === 'rock') { for (let i = 0; i < 4; i++) k.add(i % 2 ? 'rock' : 'rock2', o.oct(.030), (i % 2 - .5) * .045, y + .030, z - .02 - i * .026, i, i * 2, i); k.add('glow', o.oct(.012), 0, y + .056, z - .045); }
  if (f.side) emblem(k, f.side, s * .052, -.005, .0, { wing: .42, gear: .38, moon: .30, eye: .38, bell: .30 }[f.side] || .34, s * Math.PI / 2);
}
