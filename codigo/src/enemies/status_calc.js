// Efeitos que ficam no inimigo (modo solo): veneno, sangramento, maldição, fraqueza e exposição — regras puras.
// Antes, "ENVENENADO" e "AMALDIÇOADO" eram só palavras na tela: o veneno não tirava vida e a maldição só deixava lento.
//   veneno      5 s, meio golpe por segundo
//   sangramento 4 s, um quarto de golpe por segundo
//   maldição    leva +15% de dano e causa −15%
//   fraqueza    causa −30%
//   exposição   leva +20%
// Os três últimos não se somam consigo mesmos: aplicar de novo só renova o tempo.
export const FX = {
  poison: { t: 5, dps: .5, icon: '☠️', word: 'ENVENENADO', color: '#a3d65a' },
  bleed: { t: 4, dps: .25, icon: '🩸', word: 'SANGRANDO', color: '#f87171' },
  curse: { t: 6, icon: '🟣', word: 'AMALDIÇOADO', color: '#c084fc' },
  weak: { t: 6, icon: '💔', word: 'ENFRAQUECIDO', color: '#fca5a5' },
  expose: { t: 5, icon: '🎯', word: 'EXPOSTO', color: '#fde047' }
};
export const bossLike = e => !!(e.huge || e.worldBoss || e.raidGroupBoss);

// power = quanto vale um golpe de força 1 de quem aplicou (só importa para veneno e sangramento)
export function applyFx(e, id, power = 0, { dotMul = 1, t = 0 } = {}) {
  const f = FX[id]; if (!f || !e || !e.alive) return false;
  const k = id + 'T', was = (e[k] || 0) > 0; e[k] = Math.max(e[k] || 0, t || f.t);
  if (f.dps) e[id + 'D'] = Math.max(was ? e[id + 'D'] || 0 : 0, power * f.dps * dotMul); // renovar nunca enfraquece um veneno mais forte
  return !was; // true = acabou de entrar (é quando vale mostrar a palavra)
}
// Passa o tempo de todos os efeitos. hit(id, dano) é chamado uma vez por segundo para cada dano contínuo.
export function tickFx(e, dt, hit) {
  for (const id of ['curse', 'weak', 'expose']) if (e[id + 'T'] > 0) e[id + 'T'] = Math.max(0, e[id + 'T'] - dt);
  if (e.chill > 0) e.chill = Math.max(0, e.chill - dt * .3); // o frio passa: de 100% a zero em pouco mais de 3 s
  for (const id of ['poison', 'bleed']) {
    if (!(e[id + 'T'] > 0)) continue;
    e[id + 'T'] -= dt; e[id + 'A'] = (e[id + 'A'] || 0) + dt;
    if (e[id + 'A'] >= 1) { e[id + 'A'] -= 1; if (e[id + 'D'] > 0) hit(id, e[id + 'D']); if (!e.alive) return; }
    if (e[id + 'T'] <= 0) { e[id + 'T'] = 0; e[id + 'A'] = 0; e[id + 'D'] = 0; }
  }
}
export const takenMul = e => (e.curseT > 0 ? 1.15 : 1) * (e.exposeT > 0 ? 1.2 : 1);
export const dealtMul = e => (e.curseT > 0 ? .85 : 1) * (e.weakT > 0 ? .7 : 1);
// ícones na ordem em que mais importam na luta (o HUD mostra acima da cabeça)
export function fxIcons(e) {
  if (e.online) { const f = e.fx || 0; return [[1, '🐌'], [4, '🔥'], [2, '☠️'], [128, '🩸'], [8, '🟣'], [32, '💔'], [64, '🎯'], [16, '🌿']].filter(x => f & x[0]).map(x => x[1]).join(''); } // o servidor manda um número com um bit por efeito
  let s = '';
  if (e.frozen > 0) s += '❄️'; else if (e.stun > .35) s += '💫'; else if (e.chill > .3 || e.slowT > 0 || e.mudT > 0) s += '🐌';
  if (e.burnT > 0) s += '🔥'; if (e.wet > 0) s += '💧'; if (e.shockT > 0) s += '⚡';
  for (const id of ['poison', 'bleed', 'curse', 'weak', 'expose']) if (e[id + 'T'] > 0) s += FX[id].icon;
  return s;
}

// ---------- chefes ----------
// Chefe pode ser atordoado, mas pouco: no máximo 0,9 s (1,2 s se for gelo) e depois fica 6 s sem aceitar outro.
// Sem isso, atacar rápido parava o chefe: todo golpe com empurrão dava 0,3 s de atordoamento.
export const BOSS_STUN = .9, BOSS_FREEZE = 1.2, BOSS_CC_REST = 6;
// devolve 'resist' quando segurou um atordoamento que não valeu (para o jogo avisar na tela)
export function bossGuard(e, dt) {
  if (!bossLike(e)) return '';
  const caught = e.stun > 0 || e.frozen > 0; e.ccT = Math.max(0, (e.ccT || 0) - dt);
  if (e.ccHold > 0) { // preso agora: o tempo combinado manda, golpes novos não esticam
    e.ccHold -= dt; if (e.ccHold <= 0) { e.ccHold = 0; e.ccT = BOSS_CC_REST; e.stun = 0; if (e.frozen > 0) e.frozen = .001; }
    return '';
  }
  if (!caught) return '';
  if (e.ccT > 0) { const big = e.stun > .5 || e.frozen > .5; e.stun = 0; if (e.frozen > 0) e.frozen = .001; return big ? 'resist' : ''; }
  if (e.frozen > 0) { e.frozen = Math.min(e.frozen, BOSS_FREEZE); e.ccHold = e.frozen; } else { e.stun = Math.min(e.stun, BOSS_STUN); e.ccHold = e.stun; }
  return '';
}
