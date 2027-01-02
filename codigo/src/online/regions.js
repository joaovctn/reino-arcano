// Diário das regiões: o que você já viu e o que falta em cada canto do mapa.
// @imports-begin
import { online } from './state.js';
import { regionOf, regionPct } from './regions_calc.js';
import { player } from '../state.js';
import { feed, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { tr } from '../ui/i18n.js';
import { sound } from '../core/audio.js';
import { toast } from '../meta/achievements.js';
import { forYou, lvRange, regionThreat } from './threat_calc.js';
import { riskAreas } from './risk_calc.js';
import { guideUp } from './guide.js';
// @imports-end
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String)), KINDS = [['p', '📍 Lugares'], ['m', '🐾 Criaturas · 20 de cada'], ['b', '👑 Chefes'], ['s', '🔮 Segredos'], ['q', '🧩 Enigmas']];
let now = '', cardT = 0, waitT = 0, open = '', held = null, tutEl = null;
// v172: com o guia (ou o tutorial) na tela o cartão não aparece: espera na fila e sai depois
const guiding = () => guideUp() || !!(tutEl ??= document.getElementById('tutorial')) && !tutEl.hidden;
const pctOf = r => regionPct(r, online.me?.reg?.[r.id]);
export function openRegions(id = '') {
  if (!online.me?.reg) return; open = id || regionOf(player.x, player.z); openPanel('🧭 Diário das regiões', b => {
    const me = online.me, tabs = mkEl('div', 'on-tabs'); for (const r of online.cat.regions) tabs.append(mkBtn(`${r.icon} ${pctOf(r)}%`, () => { open = r.id; redrawPanel(); }, open === r.id ? 'on' : '')); b.append(tabs);
    const r = online.cat.regions.find(x => x.id === open), row = me.reg[open], done = new Set(row.done), pct = pctOf(r), bar = mkEl('span', 'on-jobbar'), f = mkEl('i'); f.style.width = `${pct}%`; bar.append(f);
    b.append(mkEl('h4', '', `${r.icon} ${tr(r.name)} · ${pct}%`), bar); { const dl = dangerLine(r); if (dl) b.append(dl, mkEl('p', 'on-sum', 'A cor compara o nível dos monstros com o seu: ○ cinza quase não rende, ▽ verde rende menos, ◆ no seu nível rende cheio, ▲ laranja e ☠ vermelho rendem mais XP e ouro.')); } for (const a of riskAreas(online.cat)) if (a.region === r.id) b.append(mkEl('p', 'on-sum on-riskline', `⚠️ ${tr('Terra de risco')}: ${tr(a.name)} · ${tr(lvRange(a.lv))}. ${tr('O que você apanhar aqui fica em risco até sair a pé ou guardar na sua fogueira.')} ${tr('Se cair, a sacola fica no chão e você tem 5 minutos para buscar.').replace('5', Math.round((online.cat.risk.spoilSecs || 300) / 60))}`)); /* v170 */ if (row.paid) b.append(mkEl('p', 'on-sum', `✔ ${tr('Completa. Você usa o título')} “${tr(r.title)}”`)); else { const x = mkBtn(pct < 100 ? `${tr('Prêmio')}: ${r.gold} 🪙 · 20 ✨ · 💎 · “${tr(r.title)}”` : 'Receber prêmio', () => act('region', r.id), pct < 100 ? '' : 'on-main'); x.disabled = pct < 100; b.append(x); }
    for (const [k, name] of KINDS) { const g = r.goals.filter(q => q[0][0] === k); if (!g.length) continue; const box = mkEl('div', 'on-goals'); b.append(mkEl('h4', '', `${tr(name)} · ${g.filter(q => done.has(q[0])).length}/${g.length}`)); for (const [gid, text] of g) { const ok = done.has(gid), n = k === 'm' && !ok ? Math.min(20, me.beast?.[gid.slice(2)] || 0) : 0, hide = !ok && (k === 's' || k === 'q'); box.append(mkEl('span', ok ? 'ok' : '', `${ok ? '✔' : '·'} ${hide ? '???' : tr(text)}${n ? ` ${n}/20` : ''}`)); } b.append(box); }
  });
}
// v167: "níveis 20–26 · ▲ perigoso para você": a faixa da região (catálogo) contra o meu nível
function dangerLine(r) { const th = regionThreat(r?.lv, online.me?.lv, online.cat); if (!th) return null; const p = mkEl('em', 'on-reglv', `${tr(lvRange(r.lv))} · `), b = mkEl('b', '', `${th.sym} ${tr(forYou(th))}`); b.style.color = th.color; p.append(b); return p; }
function card(small, big, pct, r) { if (guiding()) { held = { a: [small, big, pct, r], t: 30 }; return; } held = null; document.getElementById('onregion')?.remove(); const c = mkEl('div', 'on-region'); c.id = 'onregion'; c.append(mkEl('small', '', small), mkEl('b', '', big)); const dl = r && dangerLine(r); if (dl) c.append(dl); if (pct >= 0) { const bar = mkEl('span', 'on-jobbar'), f = mkEl('i'); f.style.width = `${pct}%`; bar.append(f); c.append(bar, mkEl('small', '', `${tr('Diário')} · ${pct}%`)); } document.body.append(c); cardT = 3.6; }
export function onPlace(name, rid) { const r = online.cat.regions?.find(x => x.id === rid); sound.perk(); feed(`📍 ${tr(name)}`); setTimeout(() => { if (online.on && r) card(tr('Lugar descoberto'), tr(name), pctOf(r)); }, 500); }
export function onRegionDone(id, name, title) { sound.win(); toast(`🧭 ${tr(name)} · 100%`, `${tr('Título novo')}: ${tr(title)}`); }
// entrou numa região diferente: o nome dela aparece uma vez, fora da luta
export function tickRegions(dt) {
  if (cardT > 0 && (cardT -= dt) <= 0) document.getElementById('onregion')?.remove(); if (!online.me?.reg || online.me.inst || online.dead) return; if (held) { if ((held.t -= dt) <= 0) held = null; else if (!guiding() && !document.body.classList.contains('in-fight') && !document.querySelector('.on-ov')) card(...held.a); } /* lugar descoberto que esperava o guia sair (30 s no máximo) */ const id = regionOf(player.x, player.z); if (id === now) { waitT = 0; return; }
  if (!now) { now = id; return; } if (document.body.classList.contains('in-fight') || document.querySelector('.on-ov') || guiding() || (waitT += dt) < 1.5) return; /* com o guia na tela a região nova fica pendente: o cartão sai quando ele fechar */ now = id; waitT = 0; const r = online.cat.regions.find(x => x.id === id); if (r) card(r.icon, tr(r.name), pctOf(r), r);
}
export const dropRegions = () => { now = ''; cardT = 0; held = null; document.getElementById('onregion')?.remove(); };
