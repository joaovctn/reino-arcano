// Profissões (item 12): Alquimia avançada e Encantamento.
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { S, mods, stats } from '../state.js';
import { HERBS, POTIONS } from '../world/village2.js';
import { SLOT, describe } from './gear.js';
import { toast } from './achievements.js';
// @imports-end
//
// ALQUIMIA AVANÇADA: junta POÇÕES prontas (não ervas) em elixires mais fortes.
//   🌟 Elixir do Arquimago  = ❤️ + 💧 → enche vida e mana e corta 40% do custo das magias por 20 s
//   🛡️ Elixir de Pedra      = ❤️ + 💨 → 50% menos dano recebido por 20 s
//   ⚡ Elixir da Tormenta    = 💧 + 💨 → recarga das magias 35% mais rápida por 20 s
// ENCANTAMENTO: gasta cristais + ervas para encantar o item EQUIPADO (+10% no valor dele por nível,
// até 3 níveis). O nome ganha "+1", "+2", "+3".
// Cada vez que você usa uma profissão, ganha pontos nela (meta.prof). Subir de nível dá vantagens:
//   Alquimia nível 2+: 25% de chance de fazer 2 elixires de uma vez.
//   Encantamento: cada nível tira 2 💎 do preço.

export const ELIXIRS = {
  arch: { icon: '🌟', name: 'Elixir do Arquimago', need: { red: 1, blue: 1 }, desc: 'vida e mana cheias, −40% de custo por 20 s' },
  stone: { icon: '🛡️', name: 'Elixir de Pedra', need: { red: 1, green: 1 }, desc: '−50% de dano recebido por 20 s' },
  storm: { icon: '⚡', name: 'Elixir da Tormenta', need: { blue: 1, green: 1 }, desc: 'recarga 35% mais rápida por 20 s' },
};
meta.prof ??= { alch: 0, ench: 0 }; meta.elixirs ??= {};
export const profLevel = xp => xp >= 60 ? 3 : xp >= 20 ? 2 : 1;
export const elixirBuff = { id: null, t: 0, undo: null };

export function brewElixir(id) {
  const E = ELIXIRS[id]; if (!E) return false;
  if (Object.entries(E.need).some(([k, n]) => (meta.potions[k] || 0) < n)) { sound.nomana(); return false; }
  for (const [k, n] of Object.entries(E.need)) meta.potions[k] -= n;
  const two = profLevel(meta.prof.alch) >= 2 && Math.random() < .25;
  meta.elixirs[id] = (meta.elixirs[id] || 0) + (two ? 2 : 1); meta.prof.alch += 3; saveMeta(); sound.heal();
  if (two) banner(`⚗️ Alquimia caprichada: saíram 2 × ${E.name}!`, 2.5);
  return true;
}
export function drinkElixir(id) {
  const E = ELIXIRS[id]; if (!E || !meta.elixirs[id] || !S.playing) { sound.nomana(); return false; }
  endElixir(); meta.elixirs[id]--; saveMeta();
  if (id === 'arch') { stats.hp = stats.maxHp; stats.mp = 100; mods.cost *= .6; elixirBuff.undo = () => { mods.cost /= .6; }; }
  if (id === 'stone') { mods.armor = (mods.armor || 1) * .5; elixirBuff.undo = () => { mods.armor /= .5; }; }
  if (id === 'storm') { mods.cdMul = (mods.cdMul || 1) * .65; elixirBuff.undo = () => { mods.cdMul /= .65; }; }
  elixirBuff.id = id; elixirBuff.t = 20; banner(`${E.icon} ${E.name}: ${E.desc}`, 2.5); sound.heal();
  return true;
}
function endElixir() { if (elixirBuff.undo) elixirBuff.undo(); elixirBuff.undo = null; elixirBuff.id = null; elixirBuff.t = 0; }
export function updateProfessions(dt) {
  if (elixirBuff.id && ((elixirBuff.t -= dt) <= 0 || !S.playing)) endElixir(); // acabou o tempo ou a partida: desfaz o bônus
}

// ---------- encantamento ----------
export const enchCost = it => ({ crystals: Math.max(4, 10 + 6 * (it.ench || 0) - 2 * profLevel(meta.prof.ench)), herbs: 2 + (it.ench || 0) });
const HERB_FOR = { staff: 'red', ring: 'blue', cloak: 'green' }; // cada espaço pede uma erva
export function enchant(slot) {
  const it = meta.eq[slot]; if (!it || (it.ench || 0) >= 3) return 'max';
  const c = enchCost(it), h = HERB_FOR[slot];
  if (meta.crystals < c.crystals || (meta.herbs[h] || 0) < c.herbs) return 'poor';
  meta.crystals -= c.crystals; meta.herbs[h] -= c.herbs;
  it.v = +(it.v * 1.1).toFixed(2); it.ench = (it.ench || 0) + 1; it.name = it.name.replace(/ \+\d$/, '') + ' +' + it.ench;
  meta.prof.ench += 4; saveMeta(); sound.pickup(); return 'ok';
}

// ---------- tela ----------
export function openProfessions() {
  let el = document.getElementById('profov');
  if (!el) { el = document.createElement('div'); el.id = 'profov'; document.body.appendChild(el); }
  el.style.cssText = 'position:fixed;inset:6vh 50% auto auto;transform:translateX(50%);z-index:76;width:min(500px,94vw);max-height:86vh;overflow:auto;padding:16px 18px;border-radius:16px;background:rgba(14,10,30,.96);border:1px solid #6d5bd0;color:#fff;font:15px system-ui';
  const la = profLevel(meta.prof.alch), le = profLevel(meta.prof.ench);
  const eRow = id => { const E = ELIXIRS[id], ok = Object.entries(E.need).every(([k, n]) => (meta.potions[k] || 0) >= n);
    return `<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #ffffff18"><span style="font-size:26px">${E.icon}</span>
      <div style="flex:1"><b>${E.name}</b> <small>× ${meta.elixirs[id] || 0}</small><br><small style="opacity:.75">${E.desc} · usa ${Object.keys(E.need).map(k => POTIONS[k].icon).join(' + ')}</small></div>
      <button data-x="${id}" ${ok ? '' : 'disabled'}>Fazer</button><button data-y="${id}" ${meta.elixirs[id] ? '' : 'disabled'}>Beber</button></div>`; };
  const sRow = slot => { const it = meta.eq[slot];
    if (!it) return `<div style="padding:8px 0;border-top:1px solid #ffffff18;opacity:.6">${SLOT[slot]} vazio — equipe algo na 🎒 Mochila</div>`;
    const c = enchCost(it), max = (it.ench || 0) >= 3;
    return `<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #ffffff18"><span style="font-size:24px">${SLOT[slot]}</span>
      <div style="flex:1"><b>${it.name}</b><br><small style="opacity:.75">${describe(it)}${max ? ' · máximo' : ` · custa ${c.crystals} 💎 + ${c.herbs} ${HERBS[HERB_FOR[slot]].icon}`}</small></div>
      <button data-e="${slot}" ${max ? 'disabled' : ''}>Encantar</button></div>`; };
  el.innerHTML = `<b style="font-size:20px">⚒️ Profissões</b>
    <h3 style="margin:10px 0 2px">⚗️ Alquimia avançada <small>nível ${la}</small></h3><p style="margin:0;opacity:.75;font-size:13px">Junte poções prontas em elixires. ${la >= 2 ? 'Bônus: 25% de chance de sair dobrado.' : 'No nível 2: chance de sair dobrado.'}</p>
    ${Object.keys(ELIXIRS).map(eRow).join('')}
    <h3 style="margin:12px 0 2px">✨ Encantamento <small>nível ${le}</small></h3><p style="margin:0;opacity:.75;font-size:13px">+10% no item equipado por nível (até +3). Vale a partir da próxima partida.</p>
    ${Object.keys(SLOT).map(sRow).join('')}
    <button id="profClose" style="width:100%;margin-top:10px">Fechar</button>`;
  el.hidden = false;
  for (const b of el.querySelectorAll('[data-x]')) b.onclick = () => { brewElixir(b.dataset.x); openProfessions(); };
  for (const b of el.querySelectorAll('[data-y]')) b.onclick = () => { if (drinkElixir(b.dataset.y)) el.hidden = true; else openProfessions(); };
  for (const b of el.querySelectorAll('[data-e]')) b.onclick = () => { const r = enchant(b.dataset.e); if (r === 'poor') toast('✨ Encantamento', 'Faltam cristais ou ervas'); openProfessions(); };
  el.querySelector('#profClose').onclick = () => { el.hidden = true; };
}
