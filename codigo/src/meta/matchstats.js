// Números de UMA partida, para a tela de resultado (as estatísticas gerais ficam em stats.js).
// O recorde anterior é guardado no começo: no fim da partida o stats2.best já pode ter sido
// atualizado com a pontuação nova, e aí a comparação daria sempre "igual".
// Item 21 — relatório da partida: dano por magia (por tipo de dano), tempo por onda e maior
// sequência de acertos. A sequência conta acertos seguidos sem levar dano: cada dano real
// aplicado soma 1 (mHit) e qualquer dano sofrido zera a sequência atual (mHurt).
export const match = { casts: {}, maxCombo: 0, maxStyle: 1, dmg: 0, kills: 0, hurt: 0, prevBest: 0, t0: 0, dmgByKind: {}, waveTimes: [], hitStreak: 0, maxHitStreak: 0, waveT0: 0 };
export function resetMatch(prevBest) {
  Object.assign(match, { casts: {}, maxCombo: 0, maxStyle: 1, dmg: 0, kills: 0, hurt: 0, prevBest: prevBest || 0, t0: performance.now(), dmgByKind: {}, waveTimes: [], hitStreak: 0, maxHitStreak: 0, waveT0: 0 });
}
export const mCast = id => { match.casts[id] = (match.casts[id] || 0) + 1; };
export function topSpell() { let best = null, n = 0; for (const [id, c] of Object.entries(match.casts)) if (c > n) { n = c; best = id; } return best ? { id: best, n } : null; }
// dano causado por um tipo de dano (hitKind.k: 'fire', 'bolt', ...). O total (match.dmg) continua
// sendo somado aqui, para o número não ser contado em dois lugares.
export function mDmg(kind, amount) { const k = kind || 'outro'; match.dmg += amount; match.dmgByKind[k] = (match.dmgByKind[k] || 0) + amount; }
export function topDmg(n = 3) { return Object.entries(match.dmgByKind).sort((a, b) => b[1] - a[1]).slice(0, n).map(([kind, dmg]) => ({ kind, dmg })); }
export function mHit() { match.hitStreak++; match.maxHitStreak = Math.max(match.maxHitStreak, match.hitStreak); }
export function mHurt() { match.hitStreak = 0; }
// tempo por onda (em segundos): abrir uma onda fecha a anterior; fechar sem onda aberta não faz nada.
export function waveStart(now) { if (match.waveT0) match.waveTimes.push((now - match.waveT0) / 1000); match.waveT0 = now; }
export function waveEnd(now) { if (match.waveT0) { match.waveTimes.push((now - match.waveT0) / 1000); match.waveT0 = 0; } }
// nomes dos tipos de dano para o relatório (o símbolo vem de ELEM_SYMBOL, em magic/elements.js)
export const KIND_NAME = { fire: 'Fogo', ice: 'Gelo', bolt: 'Raio', water: 'Água', earth: 'Terra', arcane: 'Arcano', wind: 'Vento', nature: 'Natureza', force: 'Força', blade: 'Lâmina', outro: 'Outros' };
export const fmtDur = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
