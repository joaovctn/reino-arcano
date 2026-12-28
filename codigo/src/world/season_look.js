// Estações do reino: a cada semana o mundo troca de roupa. Outono de folha seca, inverno de geada, primavera em flor, verão verde.
// @imports-begin
import * as THREE from 'three';
import { seasonState } from './seasons.js';
import { S, player } from '../state.js';
import { online } from '../online/state.js';
import { inSky } from './sky_isles_calc.js';
import { Q } from '../config.js';
import { rand, rv } from '../core/math.js';
import { groundY } from './buildings.js';
import { smk } from '../fx/particles.js';
import { windField } from '../fx/physics.js';
// @imports-end
// Nada é recriado: as árvores, a grama e o chão leem os mesmos números (seaU) e a troca acontece devagar. Todos veem a mesma estação,
// porque ela sai da data (UTC). Na semana de festa do calendário (world/seasons.js), a estação da festa manda.
const ORDER = ['autumn', 'winter', 'spring', 'summer'];
export const LOOKS = {
  summer: { a: [.50, .62, .24], b: [.42, .56, .20], mix: 0, snow: 0, grass: [1, 1, 1], fall: 0 },
  autumn: { a: [1.05, .46, .10], b: [1.10, .74, .14], mix: .92, snow: 0, grass: [1.55, .92, .46], fall: 1 },
  winter: { a: [.72, .70, .66], b: [.62, .60, .55], mix: .80, snow: 1, grass: [1.02, .84, .62], fall: 0 },
  spring: { a: [1.16, .66, .80], b: [.56, .82, .30], mix: .85, snow: 0, grass: [1.02, 1.22, .74], fall: 2 }
};
/** Estação da semana. Pura, testada no Node. A semana vira na segunda-feira, 00:00 UTC. */
export function weekSeason(now = Date.now()) { const w = Math.floor((now / 864e5 + 3) / 7); return ORDER[((w - 2974) % 4 + 4) % 4]; }
export const seasonNow = (now = Date.now()) => { const f = seasonState(new Date(now)); return f.festival ? f.id : weekSeason(now); };
export const seaU = { a: { value: new THREE.Color(1, 1, 1) }, b: { value: new THREE.Color(1, 1, 1) }, mix: { value: 0 }, snow: { value: 0 }, grass: { value: new THREE.Color(1, 1, 1) } };
export const seasonLook = { id: '', force: '' }; let t = 0, first = true, leafT = 0;
export function updateSeasonLook(dt) {
  if ((t -= dt) <= 0) { t = 20; seasonLook.id = seasonNow(); } const L = LOOKS[seasonLook.force || seasonLook.id]; if (!L) return; const k = first || seasonLook.force ? 1 : Math.min(1, dt * .25); first = false;
  const go = (c, v) => { c.r += (v[0] - c.r) * k; c.g += (v[1] - c.g) * k; c.b += (v[2] - c.b) * k; }; go(seaU.a.value, L.a); go(seaU.b.value, L.b); go(seaU.grass.value, L.grass); seaU.mix.value += (L.mix - seaU.mix.value) * k; seaU.snow.value += (L.snow - seaU.snow.value) * k;
  if (!L.fall || S.paused || !S.playing || S.dungeon || online.me?.inst || inSky(player.x) || (leafT -= dt) > 0) return; leafT = Q.cells > 40 ? .10 : .28; // folha seca ou pétala caindo em volta
  const x = player.x + rv(20), z = player.z + rv(20), y = groundY(x, z) + rand(3, 9), p = L.fall === 2, c = p ? [1, .62, .76] : Math.random() < .5 ? [.86, .38, .08] : [.92, .62, .14]; smk.add(x, y, z, (windField.x || 1) * .8 + rv(.7), rand(-1.6, -.7), (windField.z || .6) * .8 + rv(.7), rand(3, 5), p ? .10 : .15, p ? .09 : .13, c, c, .95, .2, .25);
}
