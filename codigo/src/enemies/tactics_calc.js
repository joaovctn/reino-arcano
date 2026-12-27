// Táticas dos monstros do mundo aberto (100% puro, testável em Node):
// 1) quem só corre não escapa: eles saltam no ponto para onde você vai e fecham a saída;
// 2) no bando há curandeiro, escudeiro e atirador; 3) cada chefe de mundo tem uma mecânica só dele.
// O servidor do mundo online tem as MESMAS tabelas em api/.../World/Tactics.cs; tests/v66.test.mjs confere se batem.

// ---------- salto e investida ----------
// min/max: a que distância usa · wind: preparo (o círculo aparece no chão) · air: tempo no ar · cd: descanso · r: raio do golpe
export const LEAPS = {
  wolf:          { kind: 'salto',     min: 5, max: 14, wind: .50, air: .42, cd: 5.0, r: 2.1, mul: 1.00 },
  boar:          { kind: 'investida', min: 6, max: 16, wind: .60, air: .50, cd: 6.0, r: 2.2, mul: 1.15 },
  acid_slime:    { kind: 'salto',     min: 5, max: 12, wind: .60, air: .55, cd: 6.0, r: 2.4, mul: 1.00 },
  goblin:        { kind: 'salto',     min: 5, max: 13, wind: .50, air: .42, cd: 5.5, r: 2.0, mul: 1.00 },
  bandit:        { kind: 'investida', min: 6, max: 15, wind: .50, air: .38, cd: 5.5, r: 2.1, mul: 1.10 },
  skeleton:      { kind: 'investida', min: 5, max: 14, wind: .55, air: .45, cd: 6.0, r: 2.1, mul: 1.10 },
  spider:        { kind: 'salto',     min: 5, max: 16, wind: .45, air: .48, cd: 4.5, r: 2.4, mul: 1.10 },
  orc:           { kind: 'investida', min: 6, max: 16, wind: .65, air: .50, cd: 6.0, r: 2.5, mul: 1.25 },
  cursed_knight: { kind: 'investida', min: 6, max: 16, wind: .55, air: .42, cd: 5.5, r: 2.4, mul: 1.20 },
  troll:         { kind: 'salto',     min: 6, max: 17, wind: .75, air: .62, cd: 7.0, r: 3.4, mul: 1.30 },
  gargoyle:      { kind: 'salto',     min: 6, max: 18, wind: .50, air: .50, cd: 5.0, r: 2.7, mul: 1.20 },
  minotaur:      { kind: 'investida', min: 7, max: 20, wind: .65, air: .52, cd: 6.0, r: 2.9, mul: 1.35 },
  magma_elem:    { kind: 'salto',     min: 6, max: 16, wind: .65, air: .55, cd: 6.0, r: 3.2, mul: 1.25 },
  abyss_demon:   { kind: 'salto',     min: 6, max: 19, wind: .50, air: .48, cd: 5.0, r: 3.0, mul: 1.25 },
  elder_wyvern:  { kind: 'salto',     min: 7, max: 22, wind: .55, air: .55, cd: 5.0, r: 3.4, mul: 1.25 }
};
export const LEAP_GAP = 1.1; // segundos entre dois saltos do bando no mesmo alvo: dá tempo de desviar de um de cada vez

// Onde o alvo vai estar daqui a t segundos, sem passar de `max` metros de quem salta.
// w = curva que ele vem fazendo (rad/s): correr em círculo também é previsível.
export function leadPoint(from, target, vx = 0, vz = 0, t = 0, max = 1e9, w = 0) {
  w = Math.max(-1.2, Math.min(1.2, w)); const s = Math.abs(w) < .05 ? t : Math.sin(w * t) / w, c = Math.abs(w) < .05 ? 0 : (1 - Math.cos(w * t)) / w;
  let x = target.x + vx * s - vz * c, z = target.z + vz * s + vx * c;
  const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz);
  if (d > max) { x = from.x + dx / d * max; z = from.z + dz / d * max; }
  return { x, z };
}
// Quem persegue vai atrás; os outros correm para a frente de quem foge, um de cada lado.
const CUT = [[.25, 0], [1.1, -3], [1.1, 3], [1.9, 0], [1.5, -5], [1.5, 5]];
export function chasePoint(slot, target, vx, vz) {
  const sp = Math.hypot(vx || 0, vz || 0); if (sp < 3) return { x: target.x, z: target.z };
  const [t, side] = CUT[((slot % CUT.length) + CUT.length) % CUT.length], fx = vx / sp, fz = vz / sp, ahead = Math.min(sp * t, 16);
  return { x: target.x + fx * ahead - fz * side, z: target.z + fz * ahead + fx * side };
}
// Longe do alvo, o bando aperta o passo (até +45%): perto, volta ao normal.
export const chaseMul = (d, runSpeed) => runSpeed < 3 ? 1 : 1 + .45 * Math.max(0, Math.min(1, (d - 4) / 8));

// ---------- funções no bando ----------
export const JOBS = {
  curandeiro: { icon: '✚', color: '#4ade80', hp: .85, dmg: .6,  speed: .95, name: 'Curandeiro' },
  escudeiro:  { icon: '🛡️', color: '#93c5fd', hp: 1.2, dmg: .9,  speed: .95, name: 'Escudeiro' },
  atirador:   { icon: '🏹', color: '#fbbf24', hp: .85, dmg: .85, speed: 1,   name: 'Atirador' },
  conjurador:  { icon: '💜', color: '#c084fc', hp: 1,   dmg: 1,   speed: 1,   name: 'Conjurador' } // só no mundo online: o necromante dos Picos já nasce com o cajado
};
export const PACK_JOBS = {
  goblin: ['atirador', 'curandeiro'], bandit: ['escudeiro', 'atirador'], skeleton: ['escudeiro', 'atirador', 'curandeiro'],
  orc: ['escudeiro', 'curandeiro'], cursed_knight: ['escudeiro', 'atirador', 'curandeiro'], abyss_demon: ['escudeiro', 'atirador', 'curandeiro']
};
export const HEAL = { cd: 5, cast: 1.4, range: 18, pct: .12 };          // interrompível: atordoe ou empurre durante o canto
export const PIERCERS = new Set(['piercing_arrow', 'shadow_lance', 'arc_hunt', 'dk_reaper', 'arc_dragon', 'dk_gate']); // ponta de flecha e lança passam pelo escudo e ainda o racham
export const GUARD = { front: 1.05, block: .3, area: .7, back: 1.25, breakPct: .4, stun: 2.4 }; // some depois de aparar 40% da vida dele
export const SHOT = { cd: 2.6, wind: .7, speed: 24, near: 11, far: 24, r: 1.3 };
// Qual função falta no bando? (as já vivas não se repetem)
export function nextJob(species, alive) { for (const j of PACK_JOBS[species] || []) if (!alive.includes(j)) return j; return null; }
// O golpe veio pela frente? yaw = para onde o monstro olha (0 = +z)
export function fromFront(mob, yaw, src) { const a = Math.atan2(src.x - mob.x, src.z - mob.z) - yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GUARD.front; }
// Quem precisa de cura: o mais ferido, em proporção, sem contar quem está cheio.
export function pickHurt(list) { let best = null, k = .92; for (const o of list) { const r = o.hp / o.maxHp; if (r < k) { k = r; best = o; } } return best; }

// ---------- mecânica de cada chefe ----------
// escudo: quebre antes do tempo acabar · fuga: saia de perto · abrigo: chegue perto · cruz: feixes que giram ·
// chuva: não pare de andar · ondas: três anéis, um de cada vez
export const BOSS_MECHS = { krag: 'escudo', malakor: 'fuga', glacius: 'abrigo', khepri: 'cruz', ignis: 'chuva', mundial: 'ondas', guardiao: 'abrigo' };
export const MECH = { first: 9, every: 19, fury: 14, reach: 34 };
export const MECHS = {
  escudo: { dur: 9,   pct: .07, mul: 2.4, r: 24, open: 4 },
  fuga:   { dur: 2.7, zones: [{ at: 0, r0: 0, r1: 15, fuse: 2.7, mul: 3.0 }] },
  abrigo: { dur: 3.2, zones: [{ at: 0, r0: 6.5, r1: 30, fuse: 3.2, mul: 3.0 }] },
  ondas:  { dur: 4.6, zones: [{ at: 0, r0: 0, r1: 9, fuse: 1.8, mul: 2.2 }, { at: 1.4, r0: 9, r1: 18, fuse: 1.8, mul: 2.2 }, { at: 2.8, r0: 18, r1: 27, fuse: 1.8, mul: 2.2 }] },
  chuva:  { dur: 5,   zones: [0, .7, 1.4, 2.1, 2.8, 3.5].map(at => ({ at, r0: 0, r1: 4.4, fuse: 1.15, mul: 1.5, aim: 1 })) },
  cruz:   { dur: 6.5, warn: 1.5, arms: 4, len: 24, half: 1.3, spin: .55, tick: .5, mul: .8 }
};
export const MECH_TEXT = {
  escudo: '🛡️ Escudo de guerra! Quebre antes do grito!', fuga: '☠️ Saia de perto do chefe!', abrigo: '🌀 Corra para perto do chefe!',
  cruz: '✴️ Desvie dos feixes que giram!', chuva: '☄️ Não pare de correr!', ondas: '🌊 Três ondas: entre onde a última já bateu!'
};
export const inRing = (d, z) => d >= z.r0 && d <= z.r1;
// Ângulo em relação ao braço mais próximo da cruz → distância lateral até o feixe
export function onCross(dx, dz, ang, c = MECHS.cruz) {
  const d = Math.hypot(dx, dz); if (d > c.len) return false; if (d < 1.2) return true;
  const step = Math.PI * 2 / c.arms; let a = (Math.atan2(dx, dz) - ang) % step; if (a < 0) a += step; a = Math.min(a, step - a);
  return Math.sin(a) * d < c.half;
}
// Equilíbrio dos conjuntos: cada ponto a mais rende menos que o anterior, mas sempre rende (meta/gear_mmo.js)
export const softBonus = x => Math.log1p(Math.max(0, x));
export const softArmor = r => Math.max(.45, 1 / (1 + Math.max(0, r))); // pouca armadura vale o que o item diz; muita rende cada vez menos
