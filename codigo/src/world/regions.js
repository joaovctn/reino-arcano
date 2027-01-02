// Regiões do mapa: cada uma tem clima, cor de chão, inimigos e um chefe próprio.
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from '../meta/talents.js';
import { heightAt } from './terrain.js';
import { M } from '../core/materials.js';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { banner } from '../ui/hud.js';
import { track } from '../meta/telemetry.js';
import { setWeather, weather } from '../core/weather.js';
import { sound } from '../core/audio.js';
import { V } from '../core/util.js';
import { hurtArea, spawnEnemy } from '../enemies/enemies.js';
import { DESERT, VOLCANO } from './mapdata.js';
import { damagePlayer } from '../player.js';
import { shockRing } from '../fx/spellfx.js';
import { glow, smoke } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { eruptGeyser, geyserFx, geyserTick, geyserVents, pickVent } from './geyser.js';
import { toast } from '../meta/achievements.js';
import { online } from '../online/state.js';
import { day } from '../core/daynight.js';
// @imports-end
// A região é um círculo grande; perto da borda o efeito vai sumindo (k de 0 a 1), então a
// transição é gradual — o chão vai embranquecendo aos poucos quando você sobe para os picos.
export const REGIONS = [
  { id: 'snow', name: 'Picos Gelados', icon: '🏔️', x: -540, z: -640, r: 300, weather: 'snow', types: ['skeleton', 'warden', 'golem', 'wisp'], boss: 'boss', bossName: 'Colosso de Gelo', reward: 40 },
  { id: 'swamp', name: 'Pântano Sombrio', icon: '🐸', x: 600, z: 620, r: 280, weather: 'fog', types: ['slime', 'necro', 'skeleton', 'wisp'], boss: 'lich', bossName: 'Lich do Pântano', reward: 40 },
  { id: 'forest', name: 'Floresta Antiga', icon: '🌲', x: 640, z: -620, r: 280, weather: 'cloudy', types: ['assassin', 'archer', 'shaman', 'knight'], boss: 'dragon', bossName: 'Dragão da Floresta', reward: 50 },
  { id: 'volcano', name: 'Costa Vulcânica', icon: '🌋', x: VOLCANO.x, z: VOLCANO.z, r: VOLCANO.r, weather: 'cloudy', types: ['efire', 'golem', 'shaman', 'wisp'], boss: 'boss', bossName: 'Colosso de Magma', reward: 50 },
  // v27: 5ª região, no leste. Clima limpo e quente; o guardião é um colosso de arenito
  { id: 'desert', name: 'Deserto de Areia Rubra', icon: '🏜️', x: DESERT.x, z: DESERT.z, r: DESERT.r, weather: 'clear', types: ['assassin', 'archer', 'golem', 'efire'], boss: 'boss', bossName: 'Colosso das Areias', reward: 60 }
];
export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// região onde (x, z) está e com que força (1 no centro, some na borda)
// O ar de cada região: cor e peso da neblina. É de graça para o celular (são dois números por quadro) e é o que mais muda a cara
// de um lugar: os Picos ficam azul-claros, o Pântano verde e fechado, a Costa em brasa, o Deserto dourado e aberto.
export const MOOD = { snow: ['#cfe4ff', 1.25], swamp: ['#5d7a4e', 1.7], forest: ['#3f6b4a', 1.2], volcano: ['#8a3a22', 1.35], desert: ['#d8a868', .88] };
const _mood = new THREE.Color();
export function regionMood() {
  const fog = scene.fog; if (!fog || S.dungeon || online.run) return 0; const at = regionAt(player.x, player.z), m = at && MOOD[at.R.id]; if (!m || at.k <= 0) return 0;
  fog.color.lerp(_mood.set(m[0]).multiplyScalar(.22 + .78 * (day.k ?? 1)), at.k * .55); fog.density *= 1 + (m[1] - 1) * at.k; return at.k;
}
export function regionAt(x, z) {
  for (const R of REGIONS) { const d = Math.hypot(x - R.x, z - R.z); if (d < R.r) return { R, k: 1 - smoothstep(R.r * .65, R.r, d) }; }
  return null;
}
export const region = { cur: null, k: 0, altars: [] };
meta.regions ??= {};

// gêiseres da Costa Vulcânica (item 28): a erupção vive em ./geyser.js (testável no
// Node); aqui só os efeitos de verdade, com as dependências injetadas (I14).
const GEYSER_FX = geyserFx({ V, shockRing, smoke, glow, sound, hurtArea, damagePlayer, player, S, rand, rv });
let geyserT = 0;
export function buildRegions() {
  for (const R of REGIONS) {
    const g = new THREE.Group(), y = heightAt(R.x, R.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 160, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1, 3), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 80; g.add(beam);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.2, 1.2, 8), M.stone); stone.position.y = .6; stone.castShadow = true; g.add(stone);
    if (R.id === 'volcano') for (const v of geyserVents(R, heightAt)) { // cones dos gêiseres: basalto escuro com a boca aberta
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(.5, 2.2, 2.4, 8), M.rock); cone.position.set(v.x - R.x, heightAt(v.x, v.z) - y + 1, v.z - R.z); cone.castShadow = true; g.add(cone);
    }
    g.position.set(R.x, y, R.z); scene.add(g);
    region.altars.push({ R, g, beam, spawned: false });
  }
  syncAltars();
}
let altarsOn = null;
export function syncAltars() { altarsOn = !online.on; for (const a of region.altars) a.g.visible = altarsOn && !meta.regions[a.R.id]; } // no online os guardiões não existem: o aviso prometia um chefe que nunca vinha

export function updateRegions(dt, now) {
  const hit = S.dungeon ? null : regionAt(player.x, player.z);
  const cur = hit && hit.k > .35 ? hit.R : null;
  region.k = hit ? hit.k : 0;
  if (cur !== region.cur) {
    region.cur = cur;
    if (cur) { if (!online.on) banner(`${cur.icon} ${cur.name}`, 3); /* v172: com conta conectada quem anuncia a região é o cartão do online (online/regions.js): uma faixa só */ track('region', cur.id); }
  }
  // dentro da região o clima dela "puxa": troca para o clima da região e segura enquanto você estiver lá
  if (cur && weather.kind !== cur.weather) setWeather(cur.weather);
  if (cur) weather.t = Math.max(weather.t, 30);
  if (cur?.id === 'volcano') { // gêiseres: uma erupção a cada 5–9 s perto de você (I14: o temporizador é geyserTick)
    const g = geyserTick(geyserT, dt, S.playing); geyserT = g.t;
    if (g.erupt) eruptGeyser(pickVent(geyserVents(cur, heightAt), player.x, player.z), heightAt, GEYSER_FX);
  }
  if (altarsOn !== !online.on) syncAltars();
  for (const a of region.altars) {
    if (!a.g.visible) continue;
    a.beam.material.opacity = (.25 + Math.sin(now / 400) * .1) * Math.max(0, Math.min(1, (320 - Math.hypot(player.x - a.R.x, player.z - a.R.z)) / 160)); a.beam.rotation.y += dt * .3;
    const d = Math.hypot(player.x - a.R.x, player.z - a.R.z);
    if (d < 14 && !a.spawned && S.playing) {
      if (!(S.mode === 'mmorpg' || S.mode === 'battle' || S.mode === 'story')) { if (Math.random() < dt) banner(`${a.R.icon} Volte no modo Mundo (MMORPG) ou Batalha para desafiar: ${a.R.bossName}`, 2); continue; }
      a.spawned = true; banner(`⚠️ ${a.R.bossName} despertou!`, 3.5); sound.roar(V(a.R.x, 0, a.R.z));
      const e = spawnEnemy(a.R.boss, { x: a.R.x + 10, z: a.R.z + 10 });
      if (e) { e.regionBoss = a.R.id; if (a.R.id === 'snow') for (const m of e.mats) m.color?.lerp(new THREE.Color('#bfe3ff'), .6); if (a.R.id === 'volcano') for (const m of e.mats) m.color?.lerp(new THREE.Color('#ff6b35'), .6); } // chefe de fogo: tingido de brasa
    }
  }
}
// chamado quando um inimigo morre
export function regionKill(e) {
  if (!e.regionBoss) return;
  const R = REGIONS.find(r => r.id === e.regionBoss); meta.regions[R.id] = true; meta.crystals += R.reward; saveMeta(); syncAltars();
  const nf = ['snow', 'swamp', 'forest', 'volcano'].filter(id => meta.regions[id]).length; // cada guardião guardava um fragmento do selo do Titã
  banner(`🏆 ${R.bossName} derrotado! +${R.reward} 💎 · 🔹 Fragmento do selo ${nf}/4`, 4.5); toast(`${R.icon} ${R.name}`, nf >= 4 ? 'Selo completo: o Titã vai enfrentar você enfraquecido' : 'Região libertada! Cada fragmento enfraquece o Titã');
  for (const a of region.altars) a.spawned = false;
}
// inimigos da região aparecem mais quando você luta dentro dela
export function regionType() { return region.cur && Math.random() < .55 * region.k ? region.cur.types[Math.floor(Math.random() * region.cur.types.length)] : null; }
export function resetRegions() { for (const a of region.altars) a.spawned = false; }
