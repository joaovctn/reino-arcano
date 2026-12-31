// Barra de magias personalizável (item 3).
// @imports-begin
import { SPELL, SPELLS } from '../magic/spells.js';
import { meta, saveMeta } from '../meta/talents.js';
import { S } from '../state.js';
import { bindExtraBarEditor, buildExtraBarEditorHtml, renderExtraHotbarButtons } from '../world/chaos39.js';
import { mageHasPad } from './combat_pad.js';
import { openSpellSlots } from './spell_slots.js';
import { DEFAULT_KEYS, keyLabel, setKeyOrder, spellKey } from '../core/settings.js';
import { chainsHtml } from './skill_order.js';
// @imports-end
//
// A barra era fixa: todas as magias, sempre na mesma ordem. Agora você escolhe:
//   - quais magias ficam na barra principal e em que ordem (setas ◀ ▶);
//   - uma segunda barra opcional, logo acima, para as que sobraram.
// Guardamos só a lista de ids (meta.hotbar = ['meteor', 'wave', ...] e meta.hotbar2 = true/false).
// Os botões continuam sendo os mesmos elementos #sp-<id> criados pelo hud.js: aqui só MOVEMOS esses
// elementos entre #spells e #spells2. Mover um nó no DOM não perde os eventos (onpointerdown etc.),
// então todo o resto — recarga, mana, teclas — continua funcionando sem mudar nada.

const ids = () => SPELLS.map(s => s.id);
function order() {
  const all = ids(), saved = (meta.hotbar || []).filter(id => all.includes(id));
  return meta.hotbar ? saved : all; // sem escolha salva = todas, na ordem original
}
export function applyHotbar() {
  const main = document.getElementById('spells'); if (!main) return;
  let two = document.getElementById('spells2');
  if (!two) { two = document.createElement('div'); two.id = 'spells2'; main.parentNode.insertBefore(two, main); }
  const on = order(), rest = ids().filter(id => !on.includes(id));
  for (const id of on) { const b = document.getElementById('sp-' + id); if (b) { main.appendChild(b); b.style.display = ''; } }
  for (const id of rest) { const b = document.getElementById('sp-' + id); if (b) { two.appendChild(b); b.style.display = meta.hotbar2 ? '' : 'none'; } }
  let gear = document.getElementById('hbgear');
  if (!gear) { gear = document.createElement('div'); gear.id = 'hbgear'; gear.className = 'sp'; gear.title = 'Montar a barra (,)'; gear.textContent = '⚙️'; gear.onpointerdown = e => { e.stopPropagation(); openHotbarEditor(); }; }
  main.appendChild(gear);
  const extraCount = renderExtraHotbarButtons(main, two, !!meta.hotbar2);
  two.style.display = meta.hotbar2 && (rest.length > 0 || extraCount > 0) ? 'flex' : 'none';
  keyCache = null; barKeyOrder(); labelKeys(); // a ordem mudou: os números mudam junto
}
// a ordem que está NA TELA (barra principal, depois a segunda): é ela que dá o número de cada magia
let keyCache = null, keyAt = -1e9;
export function barKeyOrder() {
  const now = performance.now(); if (keyCache && now - keyAt < 300) return keyCache; keyAt = now; const out = [];
  for (const box of ['spells', 'spells2']) { const el = document.getElementById(box); if (!el || el.style.display === 'none') continue; for (const b of el.children) if (b.id?.startsWith('sp-') && b.style.display !== 'none' && !b.hidden && b.id.slice(3) in DEFAULT_KEYS) out.push(b.id.slice(3)); }
  const changed = !keyCache || out.join() !== keyCache.join(); keyCache = out; if (changed) labelKeys(); return out;
}
function labelKeys() { for (const id of Object.keys(DEFAULT_KEYS)) { const b = document.getElementById('sp-' + id); if (!b) continue; let i = b.querySelector(':scope > i'); const k = spellKey(id); if (!i && k) { i = document.createElement('i'); b.appendChild(i); } if (i) i.textContent = k ? keyLabel(k) : ''; } }
setKeyOrder(barKeyOrder);
let el = null, wasPaused = false;
export function openHotbarEditor() {
  if (mageHasPad()) { openSpellSlots(); return; } // no celular a barra é o arco de botões
  if (!el) {
    el = document.createElement('div'); el.id = 'hbedit'; document.body.appendChild(el);
    el.style.cssText = 'position:fixed;inset:0;z-index:74;display:grid;place-items:center;background:#05030fd0';
    el.onclick = e => { if (e.target === el) close(); };
  }
  wasPaused = S.paused; if (S.playing) S.paused = true; el.hidden = false; render();
}
function close() { el.hidden = true; if (S.playing) S.paused = wasPaused; applyHotbar(); }
function render() {
  const on = order(), off = ids().filter(id => !on.includes(id));
  const chip = (id, inBar) => { const s = SPELL[id]; return `<div style="display:flex;align-items:center;gap:6px;padding:6px 8px;margin:3px 0;border-radius:10px;background:${inBar ? '#7c3aed55' : '#ffffff10'}">
    <span style="font-size:20px">${s.icon}</span><span style="flex:1">${s.name}</span>
    ${inBar ? `<button data-a="up" data-id="${id}">◀</button><button data-a="down" data-id="${id}">▶</button><button data-a="off" data-id="${id}">➖</button>` : `<button data-a="on" data-id="${id}">➕</button>`}</div>`; };
  el.innerHTML = `<div style="width:min(540px,95vw);max-height:86vh;overflow:auto;background:#140e2bf2;border:1px solid #a78bfa66;border-radius:16px;padding:14px;color:#fff;font:14px system-ui">
    <b style="font-size:18px">⚙️ Montar a barra de magias</b>
    <p style="opacity:.75;margin:6px 0">◀ ▶ mudam a ordem · ➖ tira da barra · ➕ põe de volta. Escolha também seus Poderes Especiais favoritos!</p>
    <b style="display:block;margin-top:12px">Magias clássicas na barra (${on.length})</b>${on.map(id => chip(id, true)).join('')}
    <b style="display:block;margin-top:8px">Fora da barra (${off.length})</b>${off.map(id => chip(id, false)).join('') || '<p style="opacity:.6">Nenhuma.</p>'}
    <div class="so-chains">${chainsHtml('mage', id => SPELL[id])}</div>
    <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" id="hb2" ${meta.hotbar2 ? 'checked' : ''}> Mostrar as que estão fora numa segunda barra</label>
    <div style="display:flex;gap:8px"><button id="hbreset" style="flex:1;padding:8px">Voltar ao padrão</button><button id="hbok" style="flex:1;padding:8px;background:#7c3aed;color:#fff;border:0;border-radius:8px">Pronto</button></div></div>`;
  for (const b of el.querySelectorAll('button[data-a]')) b.onclick = () => {
    const id = b.dataset.id, list = order(), i = list.indexOf(id);
    if (b.dataset.a === 'on') list.push(id);
    if (b.dataset.a === 'off' && list.length > 1) list.splice(i, 1); // pelo menos uma fica
    if (b.dataset.a === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    if (b.dataset.a === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
    meta.hotbar = list; saveMeta(); render();
  };
  el.querySelector('#hb2').onchange = e => { meta.hotbar2 = e.target.checked; saveMeta(); };
  el.querySelector('#hbreset').onclick = () => { meta.hotbar = null; meta.hotbar2 = false; meta.extraHotbar = null; saveMeta(); render(); };
  el.querySelector('#hbok').onclick = close;
}
