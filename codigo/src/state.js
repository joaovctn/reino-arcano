// Estado compartilhado do jogo. Fica num objeto único porque módulos ES
// não deixam outro arquivo reatribuir uma variável exportada.
export const S = {
  score: 0, shake: 0, screenFlash: 0,
  playing: false, paused: false, mode: 'free',
  hand: null, hand2: null, stroke: null, fistTime: 0, lastGesture: 'none', lastSlash: null,
  landmarker: null, noCamera: false,
  timeScale: 1, hitStop: 0, combo: 0, comboT: 0, kills: 0,
  dayCycle: true,
  // campos que nasciam "soltos" em outros módulos: declarados aqui (documentação viva e
  // reset previsível entre partidas — campo esquecido fora daqui já vazou estado entre modos)
  ar: false, fps: 0, dungeon: null, survival: null, ink: 0, tutorial: false,
  daily: false, duel: false, eventScore: 1, slowmo: 0, intro: false, cine: false,
  noMana: 0, hurtFrom: null, firstRun: false, twoFistT: 0, twoFistDone: false,
  noAdaptUntil: 0
};
export function holdPerfAdapt(ms = 5500) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  S.noAdaptUntil = Math.max(S.noAdaptUntil || 0, now + ms);
}
export const player = { x: 0, z: 45, yaw: 0, pitch: -.04, jump: 0, vy: 0, jumps: 0, vx: 0, vz: 0, invuln: 0, lastX: 0, lastZ: 45 };
export const stats = { hp: 100, maxHp: 100, mp: 100, hurtT: 0, lastHurt: 0 };
// modificadores ganhos com as melhorias entre ondas.
// O objeto inicial nasce de resetMods(): os campos das evoluções (craterBurn, boltDmg, shatter…)
// existem desde o começo — sem isso, magia lançada antes do resetMods virava NaN (inimigo imortal).
export const mods = {};
export function resetMods() { Object.assign(mods, { dmg: 1, manaRegen: 1, cost: 1, armor: 1, moveSpeed: 1, crit: 0, chain: 0, meteors: 1, freeze: 1, tornado: 6, echo: false, vamp: 0, reflect: 1, slashFire: false,
  craterBurn: 0, waveChill: 0, boltDmg: 1, shatter: 0, tornadoBolt: 0, rootLeech: 0, rootSize: 1, shieldCost: 1, sdmg: {}, scd: {}, scost: {} }); } // evoluções (meta/progress.js)
resetMods();
