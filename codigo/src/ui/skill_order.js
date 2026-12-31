// Trocar as técnicas de lugar (Guerreiro, Arqueiro, Mago das Trevas). O Mago tem a tela própria (✏️ Escolher magias).
// @imports-begin
import { ensureClassSlots, getActiveHeroClass, openClassShopModal, refreshClassSkillBar } from '../magic/class_skills.js';
import { tr } from './i18n.js';
import { sound } from '../core/audio.js';
import { classSkillById } from '../meta/classes_calc.js';
import { CHAIN_FX, chainsOf } from '../online/chain_hint.js';
// @imports-end
// A ordem vale para os botões do celular e para as teclas 1 a 5 do computador: o número é sempre o do lugar.
// Fica guardada neste aparelho, por classe.
const KEY = 'reino-padorder'; let saved = null, ov = null, pick = -1;
function load() { if (saved) return saved; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { saved = {}; } return saved; }
/** Para cada lugar (0 a 4), qual técnica da classe mora nele. */
export function padOrder(cls) {
  const n = cls?.skills?.length || 0, o = load()[cls?.id]; if (Array.isArray(o) && o.length === n && [...o].sort().join() === [...Array(n).keys()].join()) return o;
  return [...Array(n).keys()];
}
function store(cls, o) { load()[cls.id] = o; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sem espaço: vale só nesta sessão */ } }
function draw() {
  const cls = getActiveHeroClass(), o = padOrder(cls), box = ov.querySelector('.so-list:not(.so-slots)'); box.replaceChildren();
  o.forEach((si, pos) => { const sk = cls.skills[si], b = document.createElement('button'); b.className = 'so-item' + (pick === pos ? ' on' : ''); b.innerHTML = `<i>${pos + 1}</i><span>${sk.icon}</span><b></b>`; b.querySelector('b').textContent = tr(sk.name);
    b.onclick = () => { if (pick < 0) pick = pos; else if (pick === pos) pick = -1; else { const n = [...o]; [n[pick], n[pos]] = [n[pos], n[pick]]; store(cls, n); pick = -1; sound.pickup?.(); refreshClassSkillBar(); } draw(); }; box.append(b); });
  // os dois botões da barra de baixo (6 e 7): cada um leva uma técnica exclusiva comprada na loja da classe
  const slots = ensureClassSlots(cls.id), sbox = ov.querySelector('.so-slots'); sbox.replaceChildren();
  slots.forEach((id, i) => { const sk = id ? classSkillById(cls.id, id) : null, b = document.createElement('button'); b.className = 'so-item'; b.innerHTML = `<i>${i + 6}</i><span>${sk ? sk.icon : '＋'}</span><b></b><em>${tr('Trocar')}</em>`; b.querySelector('b').textContent = sk ? tr(sk.name) : tr('Vazio');
    b.onclick = () => { ov.hidden = true; pick = -1; openClassShopModal(i); }; sbox.append(b); });
  ov.querySelector('.so-chains').innerHTML = chainsHtml(cls.id, id => classSkillById(cls.id, id) || cls.skills.find(s => s.id === id));
  ov.querySelector('.so-hint').textContent = pick < 0 ? tr('Toque numa técnica e depois na outra: as duas trocam de lugar.') : tr('Agora toque na técnica que vai trocar com ela.');
}
export function openSkillOrder() {
  if (getActiveHeroClass().id === 'mage') return;
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'skillorder'; ov.innerHTML = `<div class="so-card"><div class="so-head"><b>✏️ ${tr('Trocar técnicas de lugar')}</b><button class="so-x">✕</button></div><p class="so-hint"></p><div class="so-list"></div><p class="so-sub">${tr('Botões 6 e 7 da barra de baixo')}</p><div class="so-list so-slots"></div><div class="so-chains"></div><div class="so-foot"><button class="so-reset">${tr('Voltar à ordem original')}</button><button class="so-ok">${tr('Pronto')}</button></div></div>`;
    document.body.append(ov); const close = () => { ov.hidden = true; pick = -1; }; ov.querySelector('.so-x').onclick = ov.querySelector('.so-ok').onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
    ov.querySelector('.so-reset').onclick = () => { const cls = getActiveHeroClass(); store(cls, [...Array(cls.skills.length).keys()]); pick = -1; refreshClassSkillBar(); draw(); };
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'keydown']) ov.addEventListener(ev, e => e.stopPropagation());
  }
  ov.hidden = false; pick = -1; draw();
}
/** O quadro das sequências da classe: qual técnica abre, qual fecha e o que ganha. name(id) devolve { icon, name } da técnica. */
export function chainsHtml(clsId, skill) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rows = chainsOf(clsId).map(c => { const a = skill(c.first), b = skill(c.then); if (!a || !b) return ''; return `<p>${a.icon} ${esc(tr(a.name))} → ${b.icon} ${esc(tr(b.name))}: <b>${esc(tr(c.name))}</b> · +${Math.round((c.mult - 1) * 100)}%${c.fx ? ' · ' + esc(tr(CHAIN_FX[c.fx])) : ''}</p>`; }).join('');
  return rows ? `<b>⛓️ ${tr('Sequências')}</b><small>${tr('Acerte a primeira e, em até 5 s, a segunda no mesmo monstro. O botão da segunda acende.')}</small>${rows}` : '';
}
