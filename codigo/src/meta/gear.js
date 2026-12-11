// Equipamento: cajado, anel e capa. Caem dos inimigos com atributos sorteados e raridade.
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { S, mods, stats } from '../state.js';
import { handMats } from '../hand/handmesh.js';
import { coop, coopSend } from '../net/coop.js';
import { toast } from './achievements.js';
import { sound } from '../core/audio.js';
import { $ } from '../core/util.js';
import { boughtToday, buyOffer, rankOf, shopOffers } from './rep.js';
import { updateCrystals } from '../ui/hud.js';
import { activeSetBonuses, canFuse, fuseThreeItems } from './content31calc.js';
// @imports-end
//   cajado → dano das magias      anel → mana (custo menor / recupera mais)      capa → vida e defesa
// A capa muda a cor da manga do seu braço (e do mago que seu amigo vê no cooperativo);
// o anel muda o metal dos anéis da mão.
// Sorteio puro (raridade, valor, nome) em ./gearcalc.js — aqui só a aplicação (inventário, cena).
import { RARITY, RINGS, SLOT, describe, rollItem as rollItemCalc } from './gearcalc.js';
export { RARITY, SLOT, describe };
meta.inv ??= []; meta.eq ??= { staff: null, ring: null, cloak: null };

export function rollItem(slot, forceRare = 0) { return rollItemCalc(slot, Math.random, forceRare); }

// chamado no começo de cada partida (depois de talentos e evoluções)
export function applyGear() {
  const e = meta.eq;
  if (e.staff) mods.dmg *= 1 + e.staff.v * .08;
  if (e.ring) { mods.cost *= 1 - e.ring.v * .06; mods.manaRegen *= 1 + e.ring.v * .1; }
  if (e.cloak) { stats.maxHp += Math.round(e.cloak.v * 12); stats.hp = stats.maxHp; mods.armor = (mods.armor || 1) * (1 - e.cloak.v * .05); }
  // v31.0: bônus de conjunto (2 ou 3 peças iguais)
  for (const { set, count } of activeSetBonuses(e)) {
    const k = count >= 3 ? 3 : 2;
    if (set['dmg' + k]) mods.dmg *= set['dmg' + k];
    if (set['armor' + k]) mods.armor = (mods.armor || 1) * set['armor' + k];
    if (set['mana' + k]) mods.manaRegen *= set['mana' + k];
    if (set['cost' + k]) mods.cost *= set['cost' + k];
    if (set['hp' + k]) { stats.maxHp += set['hp' + k]; stats.hp = stats.maxHp; }
  }
  gearLook();
}
export function gearLook() {
  const e = meta.eq;
  if (e.cloak) { handMats.cloth.color.set(e.cloak.color); handMats.cloth.needsUpdate = true; }
  const [c, rough] = RINGS[e.ring ? e.ring.rar : 1]; handMats.ring.color.set(c); handMats.ring.roughness = rough;
  if (coop.on) shareGear();
}
export function shareGear() { try { coopSend({ gear: meta.eq.cloak?.color || '#7c2d12', look: meta.look || {} }); } catch { /* sem conexão */ } }

// queda: 5% por inimigo comum, sempre nos chefes (pelo menos raro)
export function gearDrop(e) {
  if (!(S.mode === 'mmorpg' || S.mode === 'battle' || S.mode === 'story' || S.dungeon)) return;
  const boss = e.huge || e.regionBoss || e.elite || e.type === 'mimic'; // chefes, elites e mímicos: item garantido (pelo menos raro)
  if (!boss && Math.random() > .05) return;
  if (meta.inv.length >= 24) return;
  const it = rollItem(null, boss ? 1 : 0); meta.inv.push(it); saveMeta();
  toast(`${SLOT[it.slot]} ${it.name}`, `${RARITY[it.rar].name} · ${describe(it)}`); sound.pickup();
}

// comparação com o que está equipado no mesmo espaço (item 11): seta verde = melhor, vermelha = pior
const UNIT = { staff: [8, '% dano'], ring: [6, '% custo'], cloak: [12, ' vida'] };
function compare(it) {
  const eq = meta.eq[it.slot], [k, u] = UNIT[it.slot], d = Math.round((it.v - (eq?.v || 0)) * k);
  if (!eq) return '<em class="cmp up">▲ espaço vazio</em>';
  return d === 0 ? '<em class="cmp">= igual</em>' : `<em class="cmp ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲ +' : '▼ '}${d}${u}</em>`;
}
function renderShop() {
  const offers = shopOffers(), vr = rankOf('vila');
  $('shopnote').textContent = `Novas ofertas todo dia. 💎 ${meta.crystals}` + (vr ? ` · desconto da Vila: ${vr * 5}%` : '');
  $('shoprow').innerHTML = offers.map(o => { const it = o.it, sold = boughtToday(it.id);
    return `<div class="ginv"><button class="gear r${it.rar}" disabled><big>${SLOT[it.slot]}</big><b>${it.name}</b><small>${describe(it)}</small></button>${compare(it)}<button class="alt buy" data-id="${it.id}" ${sold ? 'disabled' : ''}>${sold ? 'vendido' : `comprar ${o.price} 💎`}</button></div>`; }).join('');
  for (const b of document.querySelectorAll('#shoprow .buy')) b.onclick = () => {
    const r = buyOffer(b.dataset.id);
    if (r === 'poor') toast('🛒 Mercador', 'Cristais insuficientes'); else if (r === 'full') toast('🛒 Mercador', 'Mochila cheia (24)');
    renderGear(); updateCrystals();
  };
}
export function renderGear() {
  const e = meta.eq, cell = (it, act) => it ? `<button class="gear r${it.rar}" data-act="${act}" data-id="${it.id}"><big>${SLOT[it.slot]}</big><b>${it.name}</b><small>${describe(it)}</small></button>` : '';
  const sets = activeSetBonuses(e);
  const setHtml = sets.length ? `<div class="small" style="width:100%;text-align:center;color:#fde047;margin-top:4px">${sets.map(s => `${s.set.icon} <b>Conjunto ${s.set.name} (${s.count}/3)</b>: ${s.count >= 3 ? s.set.bonus3 : s.set.bonus2}`).join(' · ')}</div>` : '';
  const fuseHtml = `<div style="width:100%;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px">
    <button class="alt" data-fuse="0" ${canFuse(meta.inv, 0) ? '' : 'disabled'}>⚒️ Fundir 3 Comuns → Raro</button>
    <button class="alt" data-fuse="1" ${canFuse(meta.inv, 1) ? '' : 'disabled'}>⚒️ Fundir 3 Raros → Épico</button>
  </div>`;
  $('gearslots').innerHTML = Object.keys(SLOT).map(s => e[s] ? cell(e[s], 'off') : `<div class="gear empty"><big>${SLOT[s]}</big><small>vazio</small></div>`).join('') + setHtml + fuseHtml;
  $('gearinv').innerHTML = meta.inv.length ? meta.inv.map(it => `<div class="ginv">${cell(it, 'on')}${compare(it)}<button class="alt sell" data-id="${it.id}">vender ${RARITY[it.rar].sell} 💎</button></div>`).join('') : '<p class="small">Derrote inimigos no modo batalha para encontrar itens (chefes sempre deixam um).</p>';
  for (const b of document.querySelectorAll('#gearov [data-act]')) b.onclick = () => {
    if (b.dataset.act === 'on') { const i = meta.inv.findIndex(x => x.id === b.dataset.id); if (i < 0) return; const it = meta.inv[i]; meta.inv.splice(i, 1); if (e[it.slot]) meta.inv.push(e[it.slot]); e[it.slot] = it; }
    else { const it = Object.values(e).find(x => x?.id === b.dataset.id); if (!it) return; e[it.slot] = null; meta.inv.push(it); }
    saveMeta(); gearLook(); renderGear();
  };
  for (const b of document.querySelectorAll('#gearov [data-fuse]')) b.onclick = () => {
    const res = fuseThreeItems(meta.inv, +b.dataset.fuse, rollItem);
    if (!res) return;
    meta.inv = res.inv; saveMeta(); sound.perk?.();
    toast('⚒️ Fusão concluída!', `${SLOT[res.item.slot]} ${res.item.name} (${RARITY[res.item.rar].name})`);
    renderGear();
  };
  for (const b of document.querySelectorAll('#gearov .sell')) b.onclick = () => { const i = meta.inv.findIndex(x => x.id === b.dataset.id); if (i < 0) return; meta.crystals += RARITY[meta.inv[i].rar].sell; meta.inv.splice(i, 1); saveMeta(); renderGear(); };
  renderShop(); // mercador do dia (meta/rep.js)
}
