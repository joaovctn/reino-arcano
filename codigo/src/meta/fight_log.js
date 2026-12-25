// Conta da luta (modo solo): o que você causou, o que sofreu, quanto recuperou e os últimos golpes.
// Puro: nada de tela aqui. O desenho fica em ui/fight_card.js e serve também para o resumo que vem do servidor online.
export const FIGHT_GAP = 9; // segundos sem trocar golpes: a próxima luta começa do zero (o mesmo do servidor)
const newFight = () => ({ secs: 0, idle: 0, dealt: {}, taken: {}, healed: 0, end: [] });
export const fight = { cur: null, hp: null, max: null, got: 0 };
export function resetFight() { fight.cur = null; fight.hp = null; fight.got = 0; }
const open = () => { const f = fight.cur ??= newFight(); f.idle = 0; return f; };
export function fightDealt(name, n) { if (n > 0) { const f = open(), k = name || 'outro'; f.dealt[k] = (f.dealt[k] || 0) + n; } }
export function whoIs(src) { return src?.mmoName || src?.bossLabel || src?.nemesisName || src?.eliteName || src?.label || (src?.type ? src.type : 'Perigo do mundo'); }
export function fightTaken(src, how, n) {
  if (!(n > 0)) return; const f = open(), who = whoIs(src), k = who + '|' + (how || ''); f.taken[k] = (f.taken[k] || 0) + n; fight.got += n; f.end.push([who, how || '', n]); if (f.end.length > 4) f.end.shift();
}
// uma vez por quadro: o que a vida subiu além do esperado é cura (poção, roubo de vida, regeneração)
export function tickFight(dt, hp, maxHp) {
  if (fight.cur && fight.hp !== null && fight.max === maxHp) { const up = hp - (fight.hp - fight.got); if (up > .01) fight.cur.healed += up; }
  fight.hp = hp; fight.max = maxHp; fight.got = 0; const f = fight.cur; if (!f) return; f.idle += dt; if (f.idle > FIGHT_GAP) { fight.cur = null; return; } if (f.idle < 3) f.secs += dt;
}
const topRows = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => [k, Math.round(n)]);
const total = o => Math.round(Object.values(o).reduce((a, n) => a + n, 0));
export function fightReport(why, name) {
  const f = fight.cur; if (!f) return null; fight.cur = null;
  return { why, name, secs: Math.max(1, Math.round(f.secs)), dealt: total(f.dealt), taken: total(f.taken), healed: Math.round(f.healed), by: topRows(f.dealt), from: topRows(f.taken), end: f.end.map(([w, h, n]) => [w, h, Math.round(n)]) };
}
// o servidor online manda ["fight", why, nome, segundos, causado, sofrido, cura, por técnica, de quem, últimos golpes]
export function onlineReport([, why, name, secs, dealt, taken, healed, by, from, end]) { return { why, name, secs, dealt, taken, healed, by, from, end }; }
// o conselho certo para o golpe que derrubou
export const FIGHT_TIPS = {
  salto: 'O círculo laranja no chão avisa onde ele vai cair. Mude de direção ou role.', investida: 'Ele mira onde você vai estar. Mude de direção assim que o círculo aparecer.',
  tiro: 'O atirador mira na sua frente. Quebre a linha reta ou derrube-o primeiro.', 'golpe pesado': 'Saia da área vermelha antes que ela encha.', grito: 'Concentre o dano no escudo do chefe: se ele quebrar, não há grito.',
  fuga: 'Corra para fora do círculo assim que ele aparecer.', abrigo: 'O lugar seguro é colado no chefe, dentro do azul.', cruz: 'Ande no mesmo sentido em que os feixes giram, ou pule.', chuva: 'Não pare: as crateras caem onde você está.',
  'explosão': 'A presa explosiva estoura ao cair. Afaste-se assim que ela morrer.', espinhos: 'Cada golpe seu volta em parte. Bata menos vezes, com mais força.',
  ondas: 'Entre no anel que acabou de bater: ele já está livre.', '': 'Dê um passo para trás quando ele armar o golpe, ou role.'
};
export const HOW_NAME = { salto: 'salto', investida: 'investida', tiro: 'tiro', 'golpe pesado': 'golpe pesado', grito: 'grito de guerra', fuga: 'explosão sombria', abrigo: 'tempestade', cruz: 'feixe', chuva: 'cratera', ondas: 'onda de choque', 'explosão': 'explosão', espinhos: 'espinhos' };
