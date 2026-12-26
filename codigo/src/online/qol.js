// Facilidades do mundo online (v79): caminhar até a missão, poção automática, ritmo da sessão, item melhor e volta ao jogo.
// @imports-begin
import { online } from './state.js';
import { bestSwaps, eta, gain, junk, junkGold, steer } from './qol_calc.js';
import { closePanel, mkBtn, mkEl, openPanel, redrawPanel, renderOnlineUi } from './ui.js';
import { player, stats } from '../state.js';
import { banner } from '../ui/hud.js';
import { saveSettings, settings } from '../core/settings.js';
import { tr } from '../ui/i18n.js';
import { getActiveHeroClass } from '../magic/class_skills.js';
import { chronicle } from './chronicle.js';
// @imports-end
// O servidor continua mandando em tudo: aqui só se escolhe QUANDO pedir o que o jogador já podia pedir à mão.
let sess = null, potT = 0, noteT = 0, found = null, walk = null, last = null, lvWas = null;
export const session = () => sess;
export function qolStart() { sess = { t: 0, xp: 0, kills: 0, gold: 0 }; walk = null; found = null; lvWas = null; setTimeout(welcomeBack, 1800); }
export function qolEvent(k, a) {
  if (!sess) return; if (k === 'xp') sess.xp += a; else if (k === 'gold') { sess.gold += a; sess.kills++; }
  else if (k === 'loot') setTimeout(() => { const me = online.me; if (!me) return; const best = bestSwaps(me, online.cat).find(s => s.id === a); if (best) { found = { ...best, t: 14 }; renderOnlineUi(); } }, 350);
}
// uma linha dentro da caixa da missão: não cria janela nova por cima do jogo
export function qolRows(box) {
  if (found) { const i = online.cat.items[found.id], b = mkBtn(`✨ Vestir ${i.name} (▲ ${found.g})`, () => { online.act('Equip', found.uid); found = null; renderOnlineUi(); }, 'on-go'); box.append(b); }
  if (walkable()) box.append(mkBtn(walk ? '✋ Parar' : '🧭 Ir até lá', () => { walk ? stopWalk() : startWalk(); }, 'on-go on-walk'));
}
const walkable = () => { const g = online.goal; return !!(g && Number.isFinite(g.x) && !online.me?.inst && !g.go && Math.hypot(g.x - player.x, g.z - player.z) > 18); };
export function startWalk() { if (!walkable()) return; walk = {}; last = { x: player.x, z: player.z, hp: stats.hp }; closePanel(); renderOnlineUi(); }
export function stopWalk(why = '') { if (!walk) return; walk = null; if (why) banner(why, 1.6); renderOnlineUi(); }
// direção pedida pela caminhada, ou null. O jogador sempre manda: encostou no controle, parou.
export function walkDir(dt) {
  if (!walk || !last) return null; const g = online.goal; if (!online.on || online.dead || online.me?.inst || !g || !Number.isFinite(g.x)) { stopWalk(); return null; }
  if (player.manualMoving || player.attackAnimT > 0 || player.castT > 0) { stopWalk(); return null; } if (stats.hp < last.hp - 1) { stopWalk('⚔️ Você foi atacado: caminhada interrompida'); return null; }
  const dx = g.x - player.x, dz = g.z - player.z; if (Math.hypot(dx, dz) < 9) { stopWalk('📍 Você chegou'); return null; }
  const s = steer(walk, dx, dz, Math.hypot(player.x - last.x, player.z - last.z), dt); last = { x: player.x, z: player.z, hp: stats.hp }; if (s.stuck) { stopWalk('🧭 Caminho bloqueado: contorne à mão'); return null; }
  const yaw = Math.atan2(-s.x, -s.z), d = Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)); player.yaw += d * Math.min(1, dt * 2.6); return s;
}
export function qolTick(dt) {
  if (!sess || !online.on || !online.me) return; sess.t += dt; if (found && (found.t -= dt) <= 0) { found = null; renderOnlineUi(); }
  // guarda a ficha de um segundo atrás: a nova às vezes chega antes do aviso de nível, e aí não haveria com o que comparar
  if ((noteT -= dt) <= 0) { noteT = 1; const m = online.me; if (!lvWas || lvWas.seen === m.lv) lvWas = { lv: m.lv, seen: m.lv, atk: m.atk, hp: m.hpMax, def: m.def, lock: locked() }; else lvWas.seen = m.lv; }
  potT -= dt; if (settings.autoPot && potT <= 0 && !online.dead && stats.hp > 0 && stats.hp < stats.maxHp * .35 && online.me.pots[0] > 0) { potT = 1.5; online.act('Potion', 'hp'); }
}
export function sessionLine() { if (!sess) return ''; const m = Math.floor(sess.t / 60), e = eta(online.me.xp, online.me.need, sess.xp, sess.t); return `Nesta sessão: ${sess.xp} XP · ${sess.kills} monstros · ${m} min` + (e ? ` · próximo nível em ~${e} min` : ''); }
const each = (list, what) => list.forEach((uid, n) => setTimeout(() => online.on && online.act(what, uid), n * 160));
export function bagTools(b) {
  const me = online.me, cat = online.cat, best = bestSwaps(me, cat), bad = junk(me, cat), row = mkEl('div', 'on-pots'); const l = sessionLine(); if (l) b.append(mkEl('p', 'on-empty', l));
  if (best.length) row.append(mkBtn(`✨ Vestir o melhor (${best.length})`, () => each(best.map(s => s.uid), 'Equip')));
  if (bad.length) { const x = mkBtn(`🪙 Vender os piores (${bad.length}) · ${junkGold(bad, cat)}`, () => { if (Math.hypot(player.x, player.z) > 26) { banner('Volte à praça de Valdória para negociar.', 2); return; } if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = tr('Confirmar a venda'); return; } each(bad.map(r => r[0]), 'Sell'); }); row.append(x); }
  row.append(mkBtn(settings.autoPot ? '🧪 Poção automática: sim' : '🧪 Poção automática: não', () => { settings.autoPot = !settings.autoPot; saveSettings(); redrawPanel(); })); b.append(row);
}
export function gainTag(row) { const g = gain(online.me, row, online.cat), el = mkEl('small', g > 0 ? 'on-up' : g < 0 ? 'on-down' : 'on-same', g > 0 ? `▲ ${g} que o vestido` : g < 0 ? `▼ ${-g} que o vestido` : 'igual ao vestido'); return el; }
// subiu de nível: mostra o que mudou de verdade, sem tapar a luta
const locked = () => getActiveHeroClass().skills.filter(s => online.locked?.(s.id)).map(s => s.id);
export function levelCard(lv) {
  const was = lvWas; setTimeout(() => { const me = online.me; if (!me || !was) return; const now = locked(), open = getActiveHeroClass().skills.filter(s => was.lock.includes(s.id) && !now.includes(s.id)); document.getElementById('onlvl')?.remove();
    const c = mkEl('div', 'on-lvl'); c.id = 'onlvl'; c.append(mkEl('b', '', `Nível ${lv}`), mkEl('span', '', [me.atk > was.atk && `⚔️ +${me.atk - was.atk}`, me.def > was.def && `🛡️ +${me.def - was.def}`, me.hpMax > was.hp && `❤️ +${me.hpMax - was.hp}`].filter(Boolean).join('   ')), ...open.map(s => mkEl('span', 'on-new', `${s.icon} Técnica nova: ${s.name}`))); document.body.append(c); setTimeout(() => c.remove(), 3600); }, 450);
}
// voltou depois de horas: lembra onde a história parou
function welcomeBack() {
  const me = online.me; if (!online.on || !me) return; let t = 0; const k = 'reino-ultima-' + me.id; try { t = +localStorage.getItem(k) || 0; localStorage.setItem(k, Date.now()); } catch { /* sem armazenamento: só não lembra */ }
  if (!t || Date.now() - t < 3 * 36e5 || me.inst || !me.quest || document.querySelector('.on-ov')) return; const d = online.cat.quests[me.quest.id], old = chronicle(online.cat.quests, me.quest.id).pop();
  openPanel('👋 Bem-vindo de volta', b => { b.append(mkEl('p', 'on-sum', `Nível ${me.lv} · 🪙 ${me.gold}`)); if (old) { const x = mkEl('div', 'on-tell'); x.append(mkEl('small', '', old.name), document.createTextNode(tr(old.text))); b.append(x); } b.append(mkEl('h4', '', d.name), mkEl('p', '', d.text)); if (online.goal?.text) b.append(mkEl('p', 'on-sum', online.goal.text)); if (walkable()) b.append(mkBtn('🧭 Ir até lá', startWalk, 'on-main')); b.append(mkBtn('Continuar', closePanel)); });
}
