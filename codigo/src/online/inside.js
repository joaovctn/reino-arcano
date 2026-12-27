// Lugares de dentro: nome, objetivo e o mapinha da sala. Antes o jogo dizia "Vale de Valdória" e mostrava o lago em qualquer masmorra.
// @imports-begin
import { online } from './state.js';
import { player } from '../state.js';
import { BONES, BONE_R } from './carcass_calc.js';
import { onlineMobs, onlineOthers } from './world.js';
// @imports-end
export const PLACES = { cripta: '🕯️ Cripta de Valdória', fornalha: '🌋 Fornalha', catedral: '🔔 Catedral Submersa', raiz: '🐍 Raiz Afogada', trono: '👑 Sala do Trono', carcaca: '🫀 Carcaça de Ysgarth', raide: '👹 Raide', desafio: '⏱️ Desafio da Semana', abismo: '🕳️ Abismo', arena: '🏟️ Arena', vale: '🔥 Vale das Três Chamas', casa: '🏠 Casa' };
export const placeName = () => { const m = online.on && online.me?.inst ? online.me : null; return m ? m.house?.hall ? `🏰 Sede de ${m.house.name}` : m.place === 'casa' && m.house && !m.house.mine ? `🏠 Casa de ${m.house.name}` : PLACES[m.place] || PLACES.cripta : ''; };
export const placeGoal = () => { const p = online.me?.place, r = online.run; if (p === 'casa') return ''; if (p === 'vale') return 'Fique dentro dos círculos para acender as chamas'; if (p === 'arena') return 'Derrube o rival'; if (p === 'abismo') return 'Desça o mais fundo que puder'; return r?.done ? 'Vencido! A saída abre em instantes' : 'Avance até o fim e derrote o chefe'; };
// metade da largura e do comprimento de cada lugar, em metros
export function placeSize(cat, me) { if (me.place === 'vale') return [cat.vale.w, cat.vale.d]; if (me.place === 'casa') { const h = cat.homes[me.house?.tier || 0]; return [h.w, h.d]; } return me.place === 'arena' ? [21, 21] : [30, 62]; }
export function drawInside(g, W) {
  const me = online.on && online.me?.inst ? online.me : null; if (!me || !online.cat?.crypt) return false; const c = online.cat.crypt, cx = c[0] - 14, cz = c[1] + 50, [w, d] = placeSize(online.cat, me), k = W / (me.place === 'casa' ? 26 : me.place === 'arena' ? 56 : 84), X = x => W / 2 + (x - player.x) * k, Z = z => W / 2 + (z - player.z) * k, dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); };
  g.fillStyle = '#0b0c14'; g.fillRect(0, 0, W, W); g.fillStyle = '#2b2e40'; g.strokeStyle = '#c89b3c'; g.lineWidth = 3; g.beginPath(); if (me.place === 'arena') g.arc(X(cx), Z(cz), w * k, 0, 7); else g.rect(X(cx - w), Z(cz - d), w * 2 * k, d * 2 * k); g.fill(); g.stroke();
  if (!['arena', 'vale', 'casa'].includes(me.place)) { g.fillStyle = '#6b6f86'; for (const [x, z] of online.cat.cols) g.fillRect(X(x) - 3, Z(z) - 3, 6, 6); if (online.run?.gate) { g.strokeStyle = '#ff7a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(cx - w), Z(online.run.gate)); g.lineTo(X(cx + w), Z(online.run.gate)); g.stroke(); } }
  if (me.place === 'carcaca') for (const [x, z] of BONES) dot(cx + x, c[1] + z, BONE_R * k, '#d6c8a6'); for (const [x, z, on] of online.run?.seals || []) dot(x, z, 6, on ? '#4ade80' : '#ff8a3a');
  for (const [x, z, own] of online.vale?.flames || []) { g.strokeStyle = own > 0 ? '#4aa3ff' : own < 0 ? '#ff5a3a' : '#e8e2d0'; g.lineWidth = 4; g.beginPath(); g.arc(X(x), Z(z), online.cat.vale.r * k, 0, 7); g.stroke(); }
  const foes = new Set(); for (const m of onlineMobs().values()) if (m.alive) { if (m.rival) foes.add(m.rival); dot(m.pos.x, m.pos.z, m.boss ? 9 : 4.5, m.boss ? '#f97316' : '#ef4444'); }
  for (const o of onlineOthers().values()) if (o.g.visible && !foes.has(o.id)) dot(o.g.position.x, o.g.position.z, 5, '#60a5fa'); return true;
}
