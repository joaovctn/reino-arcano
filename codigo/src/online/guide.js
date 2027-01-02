// Começo guiado no mundo online: um cartão pequeno, um passo por vez, e o botão certo brilhando.
// @imports-begin
import { GUIDE, forMe, guideStep, wantsGuide } from './guide_calc.js';
import { MOBILE } from '../config.js';
import { online } from './state.js';
import { S, player } from '../state.js';
import { onlineMobs } from './world.js';
import { distXZ } from '../core/util.js';
import { sound } from '../core/audio.js';
// @imports-end
const KEY = 'reino-guia'; let el = null, at = -1, s = null, lit = null, last = null, shown = -1, asked = false, endT = 0, checkT = 0;
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, save = v => { try { localStorage.setItem(KEY, v); } catch { /* sem armazenamento: vale até fechar */ } };
const fresh = () => ({ walked: 0, turned: 0, basics: 0, skills: 0, dodges: 0, kills: 0, foe: 999, quest: -1, need: 1, done: 0, worn: 0, tree: 0, slots: 0 });
/** O cartão do guia está na tela agora? (o cartão de região e o de terra de risco esperam ele sair: caíam em cima, nas três orientações) */
export const guideUp = () => !!el && !el.hidden;
export function startGuide(from = 0) { s = fresh(); at = from; shown = -1; last = null; }
export function stopGuide(done) { save(done ? 'fim' : 'fechou'); at = -1; unlight(); el?.remove(); el = null; }
function unlight() { for (const e of lit || []) e.classList.remove('guide-hl'); lit = null; }
export function guideKill() { if (s) s.kills++; }
export function guideCast(basic) { if (s) basic ? s.basics++ : s.skills++; }
export function guideOpen(what) { if (s) s[what]++; }
export function guideDodge() { if (s) s.dodges++; }
function draw() {
  shown = at; unlight(); if (!el) { el = document.createElement('div'); el.id = 'guide'; document.body.append(el); el.onclick = e => { if (e.target.dataset?.g === 'x') stopGuide(false); }; }
  const g = GUIDE[at]; el.innerHTML = g ? `<i>${g.icon}</i><div><b>${g.title}</b><span>${g[MOBILE ? 'touch' : 'pc']}</span><small>${at + 1} / ${GUIDE.length}</small></div><button data-g="x" title="Fechar o guia">✕</button>` : '<i>🏅</i><div><b>Você está pronto</b><span>Em ☰ você acha grupo, arena, facções e conquistas. O Abismo abre no nível 10.</span><span>Ficar um tempo fora deixa o herói descansado: XP de abate em dobro até o fôlego acabar.</span></div><button data-g="x" title="Fechar o guia">✕</button>';
}
export function tickGuide(dt) {
  const me = online.me; if (!online.on || !me) { if (el) { el.remove(); el = null; shown = -1; } unlight(); return; }
  if (at < 0) { if (!asked && wantsGuide(saved(), me)) { asked = true; startGuide(); } return; } if (el) el.hidden = !!document.querySelector('.on-ov') || S.paused || online.dead;
  if (last) { s.walked += Math.min(3, Math.hypot(player.x - last[0], player.z - last[1])); s.turned += Math.abs(Math.atan2(Math.sin(player.yaw - last[2]), Math.cos(player.yaw - last[2]))); } last = [player.x, player.z, player.yaw];
  if ((checkT -= dt) > 0) return; checkT = .2; s.done = me.questsDone || 0; s.quest = me.quest ? me.quest.n : -1; s.need = me.quest?.count || 1; s.worn = Object.keys(me.eq).length; s.mage = me.cls === 'mage'; s.foe = 999; for (const e of onlineMobs().values()) if (e.alive) s.foe = Math.min(s.foe, distXZ(e.pos, player));
  if (at < GUIDE.length) { const n = guideStep(at, s); if (n !== at) { at = at + 1; while (at < GUIDE.length && !forMe(GUIDE[at], s)) at++; sound.perk(); if (at === GUIDE.length) endT = 14; } } else if ((endT -= .2) <= 0) { stopGuide(true); return; }
  if (at !== shown || !el) draw(); const g = GUIDE[at]; if (g?.glow) { const want = [...document.querySelectorAll(g.glow)]; if (!lit || want.some(e => !e.classList.contains('guide-hl'))) { lit = want; for (const e of want) e.classList.add('guide-hl'); } }
}
