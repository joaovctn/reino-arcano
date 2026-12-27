// Conjuntos salvos e a ficha do herói que você tocou.
// @imports-begin
import { online } from './state.js';
import { closePanel, itemRow, mkBtn, mkEl, openPanel, withEnc } from './ui.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { HERO_CLASSES } from '../meta/classes_calc.js';
import { onlineOthers } from './world.js';
import { toScreen } from '../aim.js';
import { S, player } from '../state.js';
import { distXZ } from '../core/util.js';
import { meta } from '../meta/talents.js';
import { signed } from './trade.js';
// @imports-end
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String));
const SLOTKEY = 'reino-kit-botoes'; // a barra de magias é do aparelho, não do servidor: guardada aqui, uma por conjunto
const bars = () => { try { return JSON.parse(localStorage.getItem(SLOTKEY) || '{}'); } catch { return {}; } };
const mine = n => `${online.me.cls}:${n}`;
export function openKits() {
  if (!online.me) return; openPanel('🎽 Conjuntos', b => {
    const me = online.me, kits = me.kits || [], spec = id => online.cat.specs?.find(s => s.id === id); b.append(mkEl('p', 'on-sum', 'Guarde o que está vestido, os talentos e os botões de magia. Depois, um toque troca tudo. Só não vale no meio da luta.'));
    kits.forEach((k, n) => {
      const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'), on = Object.values(k.eq).length && Object.entries(k.eq).every(([s, u]) => me.eq[s]?.[0] === u); const names = Object.entries(k.eq).map(([, uid]) => { const row = [...Object.values(me.eq), ...me.bag].find(x => x[0] === uid); return row ? `${online.cat.items[row[1]].icon} ${online.cat.items[row[1]].name}${row[2] ? ` +${row[2]}` : ''}` : '❔'; });
      const ttl = mkEl('b', '', k.name); ttl.translate = false; t.append(ttl, mkEl('small', '', names.join(' · ') || '—'), mkEl('small', '', `🌳 ${k.tal}${spec(k.spec) ? ` · ${spec(k.spec).icon} ${spec(k.spec).name}` : ''}`));
      const use = mkBtn(on ? '✔ Em uso' : 'Usar', () => { act('kit', 'use', n); const h = bars()[mine(n)]; if (h) { if (h.hotbar) meta.hotbar = h.hotbar; if (h.slots) (meta.classSlots ||= {})[me.cls] = h.slots; } }, 'on-main'); r.append(t, use, mkBtn('💾', () => save(n, k.name)), mkBtn('🗑️', () => { act('kit', 'drop', n); })); b.append(r);
    });
    if (kits.length < (online.cat.kitMax || 4)) { const row = mkEl('div', 'on-two'), i = document.createElement('input'); i.className = 'on-input'; i.onkeydown = e => e.stopPropagation(); i.maxLength = 16; i.placeholder = 'Nome (ex.: Chefe, X1)'; row.append(i, mkBtn('💾 Guardar o de agora', () => save(kits.length, i.value.trim()), 'on-main')); b.append(row); }
  });
}
function save(n, name) { const all = bars(); all[mine(n)] = { hotbar: meta.hotbar, slots: meta.classSlots?.[online.me.cls] }; try { localStorage.setItem(SLOTKEY, JSON.stringify(all)); } catch { /* sem armazenamento: o servidor guarda o resto */ } act('kit', 'save', n, name); sound.pickup(); }
export function onKit(name, lost) { banner(`🎽 ${name}`, 1.8); sound.perk(); if (lost) banner(`🎽 ${name}: ${lost} peça(s) não estão mais com você`, 3); }

// ---------- ficha do outro herói ----------
export const inspect = id => act('inspect', id);
export function onInspect(d) {
  const cls = HERO_CLASSES.find(c => c.id === d.cls), sp = online.cat.specs?.find(s => s.id === d.spec), pet = online.cat.pets?.find(p => p.id === d.pet), id = d.id;
  openPanel(`${cls?.icon || '⚔️'} ${d.name}`, b => {
    b.append(mkEl('p', 'on-sum', [`Nível ${d.lv}`, cls?.name, sp && `${sp.icon} ${sp.name}`, d.born && `🔆 ×${d.born}`].filter(Boolean).join(' · '))); if (d.title) b.append(mkEl('p', 'on-perk', `« ${d.title} »`)); if (d.clan) { const c = mkEl('p', 'on-sum', `⚜️ ${d.clan}`); b.append(c); }
    b.append(mkEl('p', 'on-sum', `⚔️ ${d.atk} · 🛡️ ${d.def} · ❤️ ${d.hp}${pet ? ` · ${pet.icon} ${pet.name}` : ''}`)); b.append(mkEl('h4', '', 'Vestido')); const eq = Object.values(d.eq); if (!eq.length) b.append(mkEl('p', 'on-empty', 'Nada equipado ainda.'));
    for (const [, iid, plus, enc, , by] of eq) if (online.cat.items[iid]) b.append(signed(withEnc(itemRow(online.cat.items[iid], plus), enc), by));
    b.append(mkEl('h4', '', 'Feitos')); const g = mkEl('div', 'on-facts'); for (const [ic, n, t] of [['🏅', `${d.ach}/${d.achs}`, 'conquistas'], ['💀', d.bosses, 'chefes'], ['🗡️', d.kills, 'monstros'], ['🕳️', d.abyss, 'andar no Abismo'], ['🏟️', `${d.won}–${d.lost}`, `arena · ${d.elo}`], ['🐾', d.hunts, 'caçadas']]) { const x = mkEl('div'); x.append(mkEl('b', '', `${ic} ${n}`), mkEl('small', '', t)); g.append(x); } b.append(g);
    const last = (d.last || []).map(a => online.cat.achs?.find(x => x.id === a)).filter(Boolean); if (last.length) b.append(mkEl('p', 'on-sum', last.map(a => `${a.icon} ${a.name}`).join(' · ')));
    const r = mkEl('div', 'on-pots'); r.append(mkBtn('👥 Convidar', () => { act('party', 'invite', id); closePanel(); }), mkBtn('🤝 Trocar', () => { act('trade', 'ask', id); closePanel(); }), mkBtn('💛 Amizade', () => { act('friend', 'ask', id); closePanel(); }), mkBtn('⚔️ Duelo', () => { act('arena', 'ask', id); closePanel(); })); b.append(r);
  });
}
// toque curto em cima de um herói abre a ficha dele
let tap = null;
export function initInspect() {
  addEventListener('pointerdown', e => { tap = online.on && S.playing && !S.paused && e.target?.id === 'world' && !document.pointerLockElement ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
  addEventListener('pointerup', e => {
    const t = tap; tap = null; if (!t || t.id !== e.pointerId || performance.now() - t.t > 280 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12 || online.me?.place === 'arena' || online.me?.place === 'vale') return; let best = null, bd = 46;
    for (const [id, o] of onlineOthers()) { if (!o.g.visible || distXZ(o.g.position, player) > 28) continue; const p = o.g.position.clone(); p.y += 1.2; const s = toScreen(p), d = s.front ? Math.hypot(s.x - t.x, (s.y - t.y) * .7) : 1e9; if (d < bd) { bd = d; best = id; } }
    if (best !== null) inspect(best);
  }, true);
}
