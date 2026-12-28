// O que fica no quadro da esquerda e para onde a estrela aponta: quem escolhe é o jogador.
// @imports-begin
import { mkBtn, mkEl, openPanel, redrawPanel, renderOnlineUi } from './ui.js';
import { online } from './state.js';
import { SKY_GATE, inSky } from '../world/sky_isles_calc.js';
import { tr } from '../ui/i18n.js';
import { player } from '../state.js';
import { rideGoal } from './deeds.js';
// @imports-end
const KEY = 'reino-quadro', ROWS = [['main', '📜 Missão principal'], ['bounty', '🎯 Contrato de caça'], ['fac', '⚔️ Tarefa da facção'], ['trial', '⚜️ Juramento da classe'], ['tale', '📖 História da classe'], ['ride', '🐎 Missão da montaria']];
let cfg = { off: [], star: 'main' }; try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c) cfg = { off: Array.isArray(c.off) ? c.off : [], star: c.star || 'main' }; else if (localStorage.getItem('reino-segue-historia') === '1') cfg.star = 'tale'; } catch { /* sem armazenamento: tudo na tela */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* vale até fechar */ } renderOnlineUi(); };
export const shownRow = id => !cfg.off.includes(id), starOn = id => cfg.star === id;
export const setStar = id => { cfg.star = id; cfg.off = cfg.off.filter(x => x !== id); save(); };
const nearest = (id, me) => { const l = online.cat.camps.filter(c => !c.boss && c.mob === id).sort((a, z) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(z.x - me.x, z.z - me.z))[0]; return l && (inSky(l.x) && !inSky(me.x) ? SKY_GATE : { x: l.x, z: l.z }); };
export function bountyLine() { const t = online.me.bounty, m = t.mob && online.cat.mobs.find(q => q.id === t.mob); return m ? `🎯 ${tr(m.name)}: ${t.n >= t.count ? '✅' : `${t.n} / ${t.count}`}` : ''; }
/** O destino escolhido, ou null para seguir a missão principal (também quando a tarefa escolhida acabou). */
export function starGoal() {
  const me = online.me, t = me.bounty, F = me.fac; if (cfg.star === 'bounty' && t.mob) { if (t.n >= t.count) return { x: 10, z: -8, text: tr('Contrato pronto: receba no caderno 📜') }; const p = nearest(t.mob, player); return p && { ...p, text: tr('A estrela segue o contrato de caça') }; }
  if (cfg.star === 'fac' && F?.mob && F.n < online.cat.facNeed) { const p = nearest(F.mob, player); return p && { ...p, text: tr('A estrela segue a tarefa da facção') }; }
  return cfg.star === 'ride' ? rideGoal() : null;
}
export function openTracker() {
  if (!online.me) return; openPanel('📌 Quadro da tela', b => {
    b.append(mkEl('p', 'on-sum', 'Escolha o que aparece no canto da tela e o que a estrela ⭐ segue no mapa.'));
    for (const [id, name] of ROWS) {
      const on = shownRow(id), r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', name)); const bs = mkEl('div', 'on-two'); if (id !== 'trial') { const s = mkBtn(starOn(id) ? '⭐ Seguindo' : '☆ Seguir', () => { setStar(id); redrawPanel(); }, starOn(id) ? 'on-star' : ''); bs.append(s); }
      bs.append(mkBtn(on ? '👁️ Na tela' : '🚫 Escondida', () => { cfg.off = on ? [...cfg.off, id] : cfg.off.filter(x => x !== id); save(); redrawPanel(); }, on ? '' : 'off')); r.append(t, bs); b.append(r);
    }
  });
}
