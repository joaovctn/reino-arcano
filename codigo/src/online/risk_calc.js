// v170: terra de risco.
// @imports-begin
import { lvRange, threatOf } from './threat_calc.js';
// @imports-end
// Quem decide tudo é o servidor (WorldData.Risk.cs → catálogo "risk"; ficha com "risk": a sacola e o espólio).
// Aqui ficam só a LEITURA e os textos. Sem three nem DOM: os testes do Node leem este arquivo. Nenhum número de regra mora aqui.

export const riskOn = cat => !!cat?.risk?.areas?.length;
export const riskAreas = cat => cat?.risk?.areas || [];
export const riskArea = (cat, id) => riskAreas(cat).find(a => a.id === id) || null;
// em que terra de risco este ponto cai (pad alarga o círculo). É só para desenhar: quem abre e fecha a incursão é o servidor.
export function riskAreaAt(cat, x, z, pad = 0) { for (const a of riskAreas(cat)) if (Math.hypot(x - a.x, z - a.z) < a.r + pad) return a; return null; }

// ---------- a sacola ----------
// { open, area, n, gold, empty }: o que está em risco agora
export function riskBag(me, cat) { const r = me?.risk, area = r?.area ? riskArea(cat, r.area) : null; return { open: !!r?.area, area, n: r?.n || 0, gold: r?.gold || 0, empty: !(r?.n || r?.gold) }; }
// o aviso permanente, em duas larguras: [tela larga, celular]. Sacola vazia: só o nome do que é.
export function riskChip(bag, tr = s => s) {
  if (!bag.open) return null; if (bag.empty) return [tr('terra de risco'), tr('terra de risco')];
  const mats = `${bag.n} ${tr(bag.n === 1 ? 'material' : 'materiais')}`, wide = [bag.n ? mats : '', bag.gold ? `${bag.gold} ${tr('ouro')}` : ''].filter(Boolean).join(' · '), narrow = [bag.n ? `${bag.n} 📦` : '', bag.gold ? `${bag.gold} 🪙` : ''].filter(Boolean).join(' · ');
  return [`${tr('em risco')}: ${wide}`, `${tr('em risco')}: ${narrow}`];
}
// "12 materiais e 340 de ouro" · "12 materiais" · "340 de ouro"
export function lootText(n, gold, tr = s => s) { return [n ? `${n} ${tr(n === 1 ? 'material' : 'materiais')}` : '', gold ? `${gold} ${tr('de ouro')}` : ''].filter(Boolean).join(` ${tr('e')} `); }
// materiais da sacola ou do espólio, com o ícone de cada um: "🌱 12  🎭 3"
export const matIcons = (mats, cat) => Object.entries(mats || {}).filter(([, n]) => n > 0).map(([k, n]) => `${cat?.mats?.[k]?.icon || '📦'} ${n}`).join('  ');

// ---------- o espólio ----------
export const mmss = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// me.risk.spoil traz "left" (segundos que faltavam quando a ficha saiu do servidor); gotAt = quando ela chegou aqui (ms)
export function spoilOf(me, gotAt, now) { const s = me?.risk?.spoil; if (!s) return null; const left = s.left - (now - gotAt) / 1000; return left > 0 ? { ...s, left } : null; }
export const spoilNear = (spoil, x, z, cat) => !!spoil && Math.hypot(spoil.x - x, spoil.z - z) <= (cat?.risk?.takeR ?? 5);

// ---------- entrada ----------
// o cartão ao cruzar a fronteira: { name, lv, th, deadly, rule }
export function entryCard(area, myLv, cat) {
  if (!area) return null; const th = threatOf(Math.round((area.lv[0] + area.lv[1]) / 2), myLv, cat);
  return { name: area.name, lv: lvRange(area.lv), th, deadly: th.tier === 4, rule: 'O que você apanhar aqui fica em risco até sair a pé ou guardar na sua fogueira.' };
}
// ---------- a tela de "Você caiu" ----------
// fell = o aviso do servidor: { n, gold, secs, why, lost }. Devolve as frases (já traduzidas pelo tr que vier) ou null.
export function deathNote(fell, tr = s => s) {
  if (!fell || !(fell.n || fell.gold)) return null;
  const lines = [`${tr('Ficou no espólio, onde você caiu')}: ${lootText(fell.n, fell.gold, tr)}.`, `${tr('Você tem')} ${mmss(fell.secs)} ${tr('para voltar e pegar. Depois disso, some.')}`];
  if (fell.lost) lines.push(tr('O espólio que você tinha deixado antes sumiu.'));
  return lines;
}
// a frase de quando o servidor guarda (saiu a pé ou fogueira) ou devolve o espólio
/** v172: pegou o espólio mas nem tudo coube (teto de 999 por material): o resto continua no chão. */
export const leftText = (left, tr = s => s) => left > 0 ? `⚠️ ${tr('Não coube tudo')}: ${left} ${tr(left === 1 ? 'material continua no espólio' : 'materiais continuam no espólio')}.` : '';
export function keptText(how, n, gold, tr = s => s) {
  const what = lootText(n, gold, tr); if (!what) return how === 'out' ? tr('Você saiu da terra de risco.') : '';
  return how === 'took' ? `💰 ${tr('Espólio recuperado')}: ${what}. ${tr('Ainda está em risco: saia a pé ou guarde na fogueira.')}` : `✅ ${tr(how === 'kept' ? 'Guardado na fogueira' : 'Guardado: agora é seu')}: ${what}.`;
}
// o botão de ação: 'take' (em cima do espólio) · 'stash' (ao lado da MINHA fogueira, com algo na sacola) · null
export function riskAction({ spoil, near, bag, fire, fireR = 6, dead }) {
  if (dead) return null; if (spoil && near) return 'take'; if (bag?.open && !bag.empty && fire && fire.d <= fireR) return 'stash'; return null;
}
