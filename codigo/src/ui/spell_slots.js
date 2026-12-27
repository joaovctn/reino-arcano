// Escolher as magias dos botões do Mago: toque no espaço, toque na magia. Vale no online e no solo.
// @imports-begin
import { mageOrder, placeSpell } from './combat_pad_calc.js';
import { meta, saveMeta } from '../meta/talents.js';
import { UNLOCKS, isLocked } from '../meta/grimoire.js';
import { online } from '../online/state.js';
import { getExtraHotbarIds } from '../world/chaos39.js';
import { EXTRA_SPELLS } from '../world/chaos39calc.js';
import { SPELL } from '../magic/spells.js';
import { S } from '../state.js';
import { applyHotbar } from './hotbar.js';
import { sound } from '../core/audio.js';
import { guideOpen } from '../online/guide.js';
// @imports-end
// Só guarda a ORDEM (meta.hotbar): nenhuma magia aberta some, a que saiu do espaço vai para o lugar da que entrou.
export const MAGE_TREE = ['storm', 'wave', 'shield', 'heal', 'ice', 'slash', 'roots', 'blink', 'tornado', 'pillar', 'quake', 'spikes', 'meteor', 'rockfall', 'horizon', 'cataclysm', 'singularity'];
export const MAGE_TEXT = {
  storm: 'Raios onde você mira. É o seu ataque comum: segure para continuar.', wave: 'Empurra e fere todos em volta de você.', shield: 'Corta o dano por alguns segundos.', heal: 'Cura você e o grupo por perto.',
  ice: 'Segure: um sopro que deixa lento e congela quem está à frente.', slash: 'Uma lâmina rápida no inimigo mais perto da mira.', roots: 'Prende quem está no círculo.', blink: 'Salta para onde você olha.',
  tornado: 'Anda para a frente e fere sem parar quem ele pega.', pillar: 'Uma coluna de pedra sobe embaixo do alvo e atordoa.', quake: 'Racha o chão em linha e atordoa.', spikes: 'Uma fileira de espinhos à sua frente.',
  meteor: 'Demora a cair, mas é o maior golpe em área.', rockfall: 'Várias pedras caem no lugar mirado.', horizon: 'Segure até brilhar e solte: corta tudo à frente.', cataclysm: 'Suprema. O céu rasga e cinco rochas em brasa caem onde você mira.', singularity: 'Segunda suprema. Uma estrela negra puxa tudo para o centro e explode.'
};
let ov = null, slot = -1, spell = null, tab = 0, paused = false;
const order = () => mageOrder(meta.hotbar, id => !isLocked(id), online.on, online.on ? [] : getExtraHotbarIds());
const info = id => (id.startsWith('ex:') ? EXTRA_SPELLS.find(e => e.id === id.slice(3)) : SPELL[id]);
export function openSpellSlots({ page = 0, pick = null } = {}) {
  if (!ov) { ov = document.createElement('div'); ov.id = 'slotov'; document.body.append(ov); ov.onclick = e => { if (e.target === ov) closeSpellSlots(); }; }
  const n = Math.max(1, Math.ceil(order().length / 5)); guideOpen('slots'); tab = ((page % n) + n) % n; slot = -1; spell = pick; paused = S.paused; if (S.playing && !online.on) S.paused = true; ov.hidden = false; draw();
}
export function closeSpellSlots() { if (!ov || ov.hidden) return; ov.hidden = true; if (S.playing && !online.on) S.paused = paused; applyHotbar(); }
function put() {
  if (slot < 0 || !spell) return; meta.hotbar = placeSpell(order(), spell, slot); saveMeta(); sound.pickup?.(); slot = -1; spell = null;
}
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
function draw() {
  const o = order(), pages = Math.max(1, Math.ceil(o.length / 5)), box = el('div', 'slotbox'), head = el('div', 'slothead'), x = el('button', '', 'Pronto'); x.onclick = closeSpellSlots;
  head.append(el('b', '', '✏️ Escolher magias'), x);
  const say = el('p', '', spell ? `${info(spell).name}: agora toque no espaço onde ela vai ficar.` : slot >= 0 ? 'Agora toque na magia que vai nesse espaço.' : 'Toque num espaço e depois na magia. A que estava lá troca de lugar.');
  const tabs = el('div', 'slottabs'); for (let i = 0; i < pages; i++) { const t = el('button', i === tab ? 'on' : '', `Página ${i + 1}`); t.onclick = () => { tab = i; draw(); }; tabs.append(t); }
  const row = el('div', 'slotrow'); for (let i = tab * 5; i < tab * 5 + 5; i++) { const id = o[i], b = el('button', slot === i ? 'on' : ''); if (id) { b.append(el('i', '', info(id).icon), el('small', '', info(id).name)); b.dataset.slot = i; b.onclick = () => { slot = slot === i ? -1 : i; put(); draw(); }; } else { b.disabled = true; b.append(el('i', '', '·')); } row.append(b); }
  const grid = el('div', 'slotgrid'), all = [...MAGE_TREE.filter(id => id !== 'storm'), ...o.filter(id => id.startsWith('ex:') || !MAGE_TREE.includes(id))];
  for (const id of all) {
    const s = info(id), lock = !id.startsWith('ex:') && isLocked(id), b = el('button', (spell === id ? 'on' : '') + (lock ? ' lock' : '')), at = o.indexOf(id); b.dataset.spell = id;
    b.append(el('i', '', s.icon), el('b', '', s.name), el('small', '', lock ? `🔒 nível ${online.on ? online.cat?.open?.[id] || '?' : UNLOCKS[id]?.level || '?'}` : at >= 0 ? `página ${Math.floor(at / 5) + 1}` : ''));
    b.disabled = lock || at < 0; b.onclick = () => { spell = spell === id ? null : id; put(); draw(); }; grid.append(b);
  }
  const back = el('button', 'slotreset', '↺ Voltar à ordem do jogo'); back.onclick = () => { meta.hotbar = null; saveMeta(); slot = -1; spell = null; draw(); };
  const y = ov.querySelector('.slotbody')?.scrollTop || 0, body = el('div', 'slotbody'); body.append(say, tabs, row, grid, back); box.append(head, body); ov.replaceChildren(box); body.scrollTop = y;
}
