// Conjunto de ataque: tamanho, toque folgado, segurar para bater e aperto adiantado.
// @imports-begin
import { MOBILE } from '../config.js';
import { S, stats } from '../state.js';
import { castBasicClassAttack, castClassSkill, classState, getActiveHeroClass, refreshClassSkillBar } from '../magic/class_skills.js';
import { BUFFER_MS, magePages, nearestButton, padScale } from './combat_pad_calc.js';
import { clampTouchScale, settings } from '../core/settings.js';
import { mageSkill, online } from '../online/state.js';
import { SPELL, SPELLS, cdFrac, cdLeft, costOf, forced, tapSlash, tryCast } from '../magic/spells.js';
import { meta } from '../meta/talents.js';
import { isLocked } from '../meta/grimoire.js';
import { sound } from '../core/audio.js';
import { castExtraSpell, getExtraHotbarIds } from '../world/chaos39.js';
import { EXTRA_SPELLS } from '../world/chaos39calc.js';
import { mount } from '../world/mount.js';
import { battle } from '../enemies/battle.js';
import { openSpellSlots } from './spell_slots.js';
import { allSkills } from '../meta/classes_calc.js';
import { held, holdDown, holdUp } from '../magic/hold_cast.js';
import { rideSwing, riding } from '../online/field.js';
import { basicReady, heroArm } from '../magic/arm_combat.js';
import { chainHot } from '../online/chain_hint.js';
// @imports-end
// O desenho é de class_skills.js (refreshClassSkillBar); aqui fica o que faz o botão ser fácil de acertar.
let hold = null, wait = null, mageDown = null; const flash = {};
export const mageHasPad = () => MOBILE && S.playing && getActiveHeroClass().id === 'mage' && !S.landmarker;
export function applyPad() { const r = document.documentElement.style, sp = document.getElementById('spells'); r.setProperty('--ck', padScale(innerWidth, innerHeight, clampTouchScale(settings.touchScale))); r.setProperty('--sb', `${sp && sp.style.display !== 'none' ? sp.offsetHeight : 0}px`); }
export const pressed = id => id === held.id || (flash[id] || 0) > performance.now();
const mark = id => { flash[id] = performance.now() + 140; };
function run(b, e) {
  const d = b.dataset; if (riding() && (d.cbasic || d.msp === 'storm')) { mark(d.cbasic ? 'atk' : 'storm'); rideSwing(); if (d.cbasic) hold = { pid: e.pointerId }; return; } if (d.mpage === 'edit') { sound.pickup?.(); openSpellSlots({ page }); return; } if (d.mpage) { page++; sound.pickup?.(); return; } if (d.mex) { mark(d.mex); castExtraSpell(d.mex.slice(3)); return; } if (d.msp === 'slash') { mark('slash'); tryCast('slash', tapSlash); return; } if (d.msp) { mark(d.msp); mageDown = { id: d.msp, pid: e.pointerId }; document.getElementById('sp-' + d.msp)?.onpointerdown(e); return; }
  if (d.cbasic) { mark('atk'); castBasicClassAttack(); hold = { pid: e.pointerId }; return; }
  const cls = getActiveHeroClass(), sk = d.csk !== undefined ? cls.skills[+d.csk] : allSkills(cls).find(s => s.id === d.cskId); if (!sk) return; mark(sk.id); const left = (classState.cooldowns[sk.id] || 0) - performance.now();
  if (left > 0 && left <= BUFFER_MS || classState.cast) wait = { id: sk.id, until: performance.now() + BUFFER_MS + 250 }; else if (!holdDown(sk, e.pointerId)) castClassSkill(sk.id);
}
export function padDown(e) { e.preventDefault(); e.stopPropagation(); run(e.currentTarget, e); refreshClassSkillBar(); }
const wasCd = {}, NO_DMG = new Set(['heal', 'shield', 'blink', 'storm']); // pulsam só as técnicas que valem guardar para a finalização
let page = 0; const pages = () => magePages(meta.hotbar, id => !isLocked(id), online.on, online.on ? [] : getExtraHotbarIds());
function up(e) { holdUp(e.pointerId); if (hold?.pid === e.pointerId) hold = null; if (mageDown?.pid === e.pointerId) { const m = mageDown; mageDown = null; document.getElementById('sp-' + m.id)?.onpointerup(e); } }
export function tickPad() {
  if (!S.playing || S.paused || online.dead) { hold = wait = null; if (mageDown) { document.getElementById('sp-' + mageDown.id)?.onpointerleave(); mageDown = null; } return; }
  const now = performance.now(), cls = getActiveHeroClass(); if (hold && riding()) rideSwing(); else if (hold && basicReady() && !classState.cast && now >= (classState.cooldowns[cls.basicAttack.id] || 0)) castBasicClassAttack(); // segurar = continuar batendo
  if (wait) { if (now > wait.until) wait = null; else if (!classState.cast && now >= (classState.cooldowns[wait.id] || 0)) { const id = wait.id; wait = null; castClassSkill(id); } }
}
export function initPad() {
  applyPad(); addEventListener('resize', applyPad); setInterval(applyPad, 1000); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('blur', () => { hold = null; });
  // toque que caiu ao lado do botão: antes virava giro de câmera e o golpe não saía
  addEventListener('pointerdown', e => {
    if (!S.playing || S.paused || e.pointerType === 'mouse' || e.target?.id !== 'world') return; const bs = [...document.querySelectorAll('#l2cluster button')]; if (!bs.length) return;
    const i = nearestButton(e.clientX, e.clientY, bs.map(b => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width ? r.width / 2 : -1e6 }; })); if (i < 0) return; e.preventDefault(); e.stopPropagation(); run(bs[i], e); refreshClassSkillBar();
  }, true);
}
// arco do mago: os mesmos botões da barra dele, grandes e no polegar. Cada toque é repassado ao botão original
export function magePadHtml() {
  const now = performance.now(), btn = (id, at) => { const s = SPELL[id], b = at < 0, f = cdFrac(id, now), low = stats.mp < costOf(id), left = cdLeft(id), cd = f > .02 ? `<span class="l2-cd" style="inset:auto 0 0 0;height:${Math.round(f * 100)}%;border-radius:0"></span><b class="l2-sec">${Math.ceil(left / 1000)}</b>` : ''; if (left > 0) wasCd[id] = now; const fresh = wasCd[id] && left <= 0 && now - wasCd[id] < 700, exec = left <= 0 && !low && battle.boss?.brokenT > 0 && !NO_DMG.has(id); return `<button ${b ? 'id="l2atkbtn"' : ''} class="${b ? 'l2-atk' : `l2-sk l2-sk-${at}`} ${low ? 'low' : ''} ${fresh ? 'fresh' : ''} ${exec ? 'exec' : ''} ${chainHot(mageSkill(id), now) ? 'chainhot' : ''} ${forced[id] ? 'on' : ''} ${pressed(id) ? 'press' : ''}" data-msp="${id}" title="${s.name}"><span class="l2-ico">${s.icon}</span>${b ? '<span class="l2-lab">ATK</span>' : `<span class="l2-k">${Math.round(costOf(id))}</span>`}${cd}</button>`; };
  const all = pages(), now5 = all[page %= all.length], ex = (id, at) => { const e = EXTRA_SPELLS.find(q => q.id === id.slice(3)); return e ? `<button class="l2-sk l2-sk-${at} ${pressed(id) ? 'press' : ''}" data-mex="${id}" title="${e.name}"><span class="l2-ico">${e.icon}</span></button>` : ''; };
  const arm = heroArm(), left = basicReady() ? Math.max(0, (classState.cooldowns.basic_arcane || 0) - now) / 1000 : 0; // com varinha, lâmina ou esfera, o botão grande é o golpe da arma
  return (basicReady() ? `<button id="l2atkbtn" class="l2-atk${pressed('atk') ? ' press' : ''}" data-cbasic="1" title="${arm.label}"><span class="l2-ico">${arm.icon}</span><span class="l2-lab">ATK</span>${left > .35 ? `<span class="l2-cd">${left.toFixed(1)}</span>` : ''}</button>` : btn('storm', -1)) + now5.map((id, i) => id.startsWith('ex:') ? ex(id, i) : btn(id, i)).join('') + (all.length > 1 && !mount.on ? `<button id="magepg" data-mpage="1" title="Mais magias">🔄<small>${page + 1}/${all.length}</small></button>` : '') + (mount.on ? '' : '<button id="mageed" data-mpage="edit" title="Escolher magias">✏️</button>');
}
export function syncMageBar(on) { document.body.classList.toggle('mage-pad', on); const mine = on ? SPELLS.map(q => q.id) : []; for (const s of SPELLS) document.getElementById('sp-' + s.id)?.classList.toggle('inpad', mine.includes(s.id)); }
