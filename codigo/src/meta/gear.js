// Equipamento MMORPG v43.0: 7 slots (6 visíveis em 3D no herói: Arma, Túnica, Luvas, Elmo, Botas, Capa + Anel),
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
import { lvl } from './progress.js';
import { isAdmin } from './account.js';
import { spawnLootFromEnemy } from '../world/loot3d.js';
import { refreshGearPreview } from '../ui/gearpreview3d.js';
import { MMO_GEMS, MMO_GEM_KEYS, MMO_RARITY, MMO_SLOTS, MMO_SLOT_KEYS, WEAPON_STYLES, activeMmoSetBonuses, canEquipItem, describeMmoItem, enchantAuraSpec, itemDisplayName, merchantCatalog, mmoGearTotals, socketGem, socketsForRarity, tryUpgradeItem, upgradeCost } from './gear_mmo.js';
import { ENCHANTS, enchantCost, enchantItem, enchantRoom, enchantText, recycleYield } from './enchant_calc.js';
// @imports-end
// prévia 3D giratória em tempo real, Ferreiro +1..+15 com Jóias da Bênção/Alma e Loja de Equipamentos por Nível.
import { RARITY, RINGS, SLOT, describe, rollItem as rollItemCalc } from './gearcalc.js';
export { RARITY, SLOT, describe };

export function ensureGearState() {
  meta.inv ??= [];
  meta.eq ??= {};
  for (const k of MMO_SLOT_KEYS) if (!(k in meta.eq)) meta.eq[k] = null;
  meta.jewels ??= { bless: 0, soul: 0 };
  meta.gems ??= { ruby: 0, sapphire: 0, topaz: 0, onyx: 0, emerald: 0 };
  meta.gold ??= 0;
  for (const it of [meta.eq.staff, ...meta.inv]) if (it && String(it.id).startsWith('starter_')) { it.slot ??= 'staff'; it.v ??= 1; } // arma inicial de saves antigos vinha sem força: a tela mostrava NaN
}
ensureGearState();

export function rollItem(slot, forceRare = 0) { return rollItemCalc(slot, Math.random, forceRare); }

const gearLookHooks = [];
export function onGearLook(fn) { if (typeof fn === 'function') gearLookHooks.push(fn); }

let liveStatsRefresher = null;
export function setLiveStatsRefresher(fn) { liveStatsRefresher = fn; }
export function refreshLiveStats() { if (S.playing) liveStatsRefresher?.(); }

// Compacta os 6 slots visíveis em 3D para sincronizar no Cooperativo sem enviar dados desnecessários
export function serializeEq3D(eq = meta.eq) {
  const out = {};
  for (const k of ['staff', 'armor', 'gloves', 'helm', 'boots', 'cloak']) {
    const it = eq?.[k];
    if (!it) continue;
    out[k] = {
      tier: it.tier || 0,
      plus: it.plus || 0,
      weaponStyle: k === 'staff' ? (it.weaponStyle || 'staff') : undefined,
      gems: Array.isArray(it.gems) ? it.gems.slice(0, 3) : [],
      color: it.color || '#242938',
      plate: it.plate || '#373e4c',
      trim: it.trim || '#c89b3c',
      rune: it.rune || '#60a5fa'
    };
  }
  return out;
}

// chamado no começo de cada partida (e ao vivo quando o jogador equipa/aprimora no MMORPG)
export function applyGear() {
  ensureGearState();
  const e = meta.eq;
  const tot = mmoGearTotals(e);
  mods.dmg *= tot.dmgMul;
  const hpUp = tot.hpFlat + Math.round((stats.maxHp + tot.hpFlat) * tot.hpPct); stats.maxHp += hpUp;
  stats.hp = Math.min(stats.maxHp, stats.hp + hpUp);
  mods.armor = (mods.armor || 1) * tot.armorMul;
  mods.manaRegen *= tot.manaRegenMul;
  mods.cost *= tot.costMul;
  mods.moveSpeed = (mods.moveSpeed || 1) * tot.speedMul;
  mods.crit = Math.min(0.65, (mods.crit || 0) + tot.critChance);
  if (tot.vamp) mods.vamp = (mods.vamp || 0) + tot.vamp;
  // v31.0: bônus de conjunto legado (2 ou 3 peças iguais)
  for (const { set, count } of activeSetBonuses(e)) {
    const k = count >= 3 ? 3 : 2;
    if (set['dmg' + k]) mods.dmg *= set['dmg' + k];
    if (set['armor' + k]) mods.armor = (mods.armor || 1) * set['armor' + k];
    if (set['mana' + k]) mods.manaRegen *= set['mana' + k];
    if (set['cost' + k]) mods.cost *= set['cost' + k];
    if (set['hp' + k]) { stats.maxHp += set['hp' + k]; stats.hp = Math.min(stats.maxHp, stats.hp + set['hp' + k]); }
  }
  gearLook();
}

export function gearLook() {
  ensureGearState();
  const e = meta.eq;
  const clothCol = e.armor?.color || e.cloak?.color;
  if (clothCol) { handMats.cloth.color.set(clothCol); handMats.cloth.needsUpdate = true; }
  const ringRar = Math.min(RINGS.length - 1, e.ring ? e.ring.rar : 1);
  const [c, rough] = RINGS[ringRar] || RINGS[1];
  handMats.ring.color.set(c); handMats.ring.roughness = rough;
  for (const fn of gearLookHooks) { try { fn(e, meta.look || {}); } catch {} }
  const ov = $('gearov');
  if (ov && !ov.hidden) refreshGearPreview(e, meta.look || {});
  if (coop.on) shareGear();
}

export function shareGear() {
  try {
    coopSend({
      gear: meta.eq.cloak?.color || meta.eq.armor?.color || '#242938',
      look: meta.look || {},
      eq3d: serializeEq3D(meta.eq)
    });
  } catch { /* sem conexão */ }
}

// Loot 3D visível no chão com feixes coloridos por raridade (world/loot3d.js)
export function gearDrop(e) {
  if (!(S.mode === 'mmorpg' || S.mode === 'battle' || S.mode === 'story' || S.dungeon)) return;
  spawnLootFromEnemy(e);
}

function slotIcon(slot) { return MMO_SLOTS[slot]?.icon || SLOT[slot] || '🎒'; }
function itemDesc(it) { return it?.mmo ? describeMmoItem(it) : describe(it); }
function itemRarInfo(it) { return it?.mmo ? (MMO_RARITY[it.rar] || MMO_RARITY[0]) : (RARITY[it?.rar || 0] || RARITY[0]); }
function itemSellValue(it) {
  if (it?.mmo) return { amount: itemRarInfo(it).sellGold || 35, unit: '🪙', key: 'gold' };
  return { amount: RARITY[it?.rar || 0]?.sell || 5, unit: '💎', key: 'crystals' };
}

function compareItem(it) {
  const eq = meta.eq[it.slot];
  if (!eq) return '<em class="cmp up">▲ espaço vazio</em>';
  const curP = (eq.v || 1) * (1 + (eq.plus || 0) * 0.1);
  const newP = (it.v || 1) * (1 + (it.plus || 0) * 0.1);
  const pct = Math.round(((newP - curP) / Math.max(0.1, curP)) * 100);
  if (pct === 0) return '<em class="cmp">= igual</em>';
  return `<em class="cmp ${pct > 0 ? 'up' : 'down'}">${pct > 0 ? '▲ +' : '▼ '}${pct}% poder</em>`;
}

function renderSummary() {
  const tot = mmoGearTotals(meta.eq);
  const sum = $('gearsum');
  if (!sum) return;
  sum.innerHTML = `
    <div class="gstat"><span>⚔️ Dano</span><b>+${Math.round((tot.dmgMul - 1) * 100)}%</b></div>
    <div class="gstat"><span>❤️ Vida</span><b>+${tot.hpFlat}</b></div>
    <div class="gstat"><span>🛡️ Defesa</span><b>+${Math.round((1 - tot.armorMul) * 100)}%</b></div>
    <div class="gstat"><span>🎯 Crítico</span><b>+${Math.round(tot.critChance * 100)}%</b></div>
    <div class="gstat"><span>💨 Velocidade</span><b>+${Math.round((tot.speedMul - 1) * 100)}%</b></div>
    <div class="gstat"><span>💧 Mana/s</span><b>+${Math.round((tot.manaRegenMul - 1) * 100)}%</b></div>
    <div class="gstat gold"><span>🪙 Ouro</span><b>${meta.gold || 0}</b></div>
    <div class="gstat"><span>🔷/🟣 Jóias</span><b>${meta.jewels.bless || 0} / ${meta.jewels.soul || 0}</b></div>
    <p class="gnote">Cada peça a mais soma um pouco menos que a anterior. Os totais acima já são os reais.</p>`;
}

function renderForge() {
  const box = $('gearforge');
  if (!box) return;
  const equipped = MMO_SLOT_KEYS.map(k => meta.eq[k]).filter(Boolean);
  if (!equipped.length) {
    box.innerHTML = '<p class="small">Equipe qualquer item acima para aprimorá-lo no Ferreiro (+1 até +15).</p>';
    return;
  }
  box.innerHTML = equipped.map(it => {
    const plus = it.plus || 0;
    const aura = enchantAuraSpec(plus);
    if (plus >= 15) {
      return `<div class="ginv"><button class="gear r${it.rar}" disabled><big>${slotIcon(it.slot)}</big><b>${itemDisplayName(it)}</b><small>✨ Encantamento Máximo (+15)</small></button></div>`;
    }
    const c = upgradeCost(plus);
    const jIcon = c.jewel === 'bless' ? '🔷 Bênção' : '🟣 Alma';
    const okGold = (meta.gold || 0) >= c.gold;
    const okJewel = (meta.jewels[c.jewel] || 0) >= c.jewelCount;
    const can = okGold && okJewel;
    return `<div class="ginv">
      <button class="gear r${it.rar}" disabled>
        <big>${slotIcon(it.slot)}</big>
        <b>${itemDisplayName(it)}</b>
        <small>${aura.active ? aura.label + ' · ' : ''}Chance: ${Math.round(c.rate * 100)}% → +${c.next}</small>
      </button>
      <button class="alt upg" data-slot="${it.slot}" ${can ? '' : 'disabled'}>⚒️ +${c.next} (${c.gold}🪙 + ${c.jewelCount} ${jIcon})</button>
    </div>`;
  }).join('');

  for (const b of box.querySelectorAll('.upg')) {
    b.onclick = () => {
      const slot = b.dataset.slot, it = meta.eq[slot];
      if (!it) return;
      const res = tryUpgradeItem(it, { gold: meta.gold || 0, bless: meta.jewels.bless || 0, soul: meta.jewels.soul || 0 });
      if (!res.ok) {
        toast('⚒️ Ferreiro', res.reason === 'no_gold' ? 'Ouro insuficiente!' : 'Jóias insuficientes!');
        return;
      }
      meta.gold -= res.cost.gold;
      meta.jewels[res.cost.jewel] -= res.cost.jewelCount;
      it.plus = res.to;
      saveMeta();
      if (S.playing) liveStatsRefresher?.();
      gearLook();
      if (res.success) {
        sound.perk?.();
        const aura = enchantAuraSpec(it.plus);
        toast('⚒️ Aprimoramento Sucesso!', `${itemDisplayName(it)}${aura.active ? ' · ' + aura.label + '!' : ''}`);
      } else {
        sound.hurt?.();
        toast('⚒️ A forja falhou', `${itemDisplayName(it)} (permaneceu em +${it.plus})`);
      }
      renderGear();
    };
  }
}

// ---------- encantar: a essência vem de reciclar itens e das caçadas ----------
function renderEnchant() {
  const box = $('gearenchant'); if (!box) return; const list = MMO_SLOT_KEYS.map(k => meta.eq[k]).filter(it => it?.mmo), have = meta.essence || 0;
  box.innerHTML = `<p class="small" style="grid-column:1/-1">Você tem ✨ <b>${have}</b> de essência. Recicle itens da mochila ou vença caçadas para conseguir mais.</p>` + (list.map(it => {
    const c = enchantCost(it), enc = it.enc || [], full = enc.length >= enchantRoom(it), ok = have >= c.essence && (meta.gold || 0) >= c.gold, price = `${c.essence} ✨ + ${c.gold} 🪙`;
    return `<div class="ginv"><button class="gear r${it.rar}" disabled><big>${slotIcon(it.slot)}</big><b>${itemDisplayName(it)}</b><small>${enc.length ? enc.map(e => enchantText(e)).join(' · ') : 'sem encantamento'} (${enc.length}/${enchantRoom(it)})</small></button>${full ? enc.map((e, i) => `<button class="alt ench" data-slot="${it.slot}" data-at="${i}" ${ok ? '' : 'disabled'}>Refazer ${ENCHANTS[e.split(':')[0]]?.icon || ''} · ${price}</button>`).join('') : `<button class="alt ench" data-slot="${it.slot}" data-at="-1" ${ok ? '' : 'disabled'}>✨ Encantar · ${price}</button>`}</div>`;
  }).join('') || '<p class="small">Equipe um item para encantar.</p>');
  for (const b of box.querySelectorAll('.ench')) b.onclick = () => { const it = meta.eq[b.dataset.slot]; if (!it) return; const r = enchantItem(it, +b.dataset.at, { essence: meta.essence, gold: meta.gold }); if (!r.ok) return; meta.essence -= r.cost.essence; meta.gold -= r.cost.gold; saveMeta(); if (S.playing) liveStatsRefresher?.(); sound.perk?.(); toast('✨ Encantado', `${itemDisplayName(it)}: ${enchantText(r.got)}`); renderGear(); };
}
function recycleItem(id, btn) {
  const i = meta.inv.findIndex(x => x.id === id), it = meta.inv[i]; if (!it) return; if ((it.rar || 0) >= 3 && !btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Confirmar?'; return; } // épico para cima: pede confirmação
  const n = recycleYield(it); meta.inv.splice(i, 1); meta.essence = (meta.essence || 0) + n; saveMeta(); sound.crumble?.(); toast('♻️ Reciclado', `${itemDisplayName(it)} virou ${n} ✨`); renderGear();
}

function renderMmoShop() {
  const box = $('gearmmoshop');
  if (!box) return;
  const lv = lvl.level || 1, adm = isAdmin();
  const cat = merchantCatalog(adm ? 45 : lv);
  box.innerHTML = cat.map((entry, idx) => {
    const it = entry.item;
    const canBuy = (meta.gold || 0) >= entry.goldPrice;
    return `<div class="ginv">
      <button class="gear r${it.rar}" disabled>
        <big>${slotIcon(it.slot)}</big>
        <b>${it.name}</b>
        <small>${describeMmoItem(it)}</small>
      </button>
      <button class="alt mmobuy" data-idx="${idx}" ${canBuy ? '' : 'disabled'}>🪙 Comprar ${entry.goldPrice}</button>
    </div>`;
  }).join('');

  for (const b of box.querySelectorAll('.mmobuy')) {
    b.onclick = () => {
      const entry = cat[+b.dataset.idx];
      if (!entry) return;
      if ((meta.gold || 0) < entry.goldPrice) { toast('🛒 Loja', 'Ouro insuficiente'); return; }
      if (meta.inv.length >= 36) { toast('🛒 Loja', 'Mochila cheia (36)'); return; }
      meta.gold -= entry.goldPrice;
      meta.inv.push({ ...entry.item, id: 'm' + Math.floor(Math.random() * 1e9).toString(36) });
      saveMeta(); sound.pickup?.();
      toast('🛒 Equipamento comprado!', `${slotIcon(entry.item.slot)} ${entry.item.name}`);
      renderGear();
    };
  }
}

function renderShop() {
  const offers = shopOffers(), vr = rankOf('vila');
  if ($('shopnote')) $('shopnote').textContent = `Novas ofertas todo dia. 💎 ${meta.crystals}` + (vr ? ` · desconto da Vila: ${vr * 5}%` : '');
  if (!$('shoprow')) return;
  $('shoprow').innerHTML = offers.map(o => {
    const it = o.it, sold = boughtToday(it.id);
    return `<div class="ginv"><button class="gear r${it.rar}" disabled><big>${slotIcon(it.slot)}</big><b>${it.name}</b><small>${itemDesc(it)}</small></button>${compareItem(it)}<button class="alt buy" data-id="${it.id}" ${sold ? 'disabled' : ''}>${sold ? 'vendido' : `comprar ${o.price} 💎`}</button></div>`;
  }).join('');
  for (const b of document.querySelectorAll('#shoprow .buy')) b.onclick = () => {
    const r = buyOffer(b.dataset.id);
    if (r === 'poor') toast('🛒 Mercador', 'Cristais insuficientes'); else if (r === 'full') toast('🛒 Mercador', 'Mochila cheia');
    renderGear(); updateCrystals();
  };
}

function renderGems() {
  const box = $('geargems');
  if (!box) return;
  meta.gems ??= { ruby: 0, sapphire: 0, topaz: 0, onyx: 0, emerald: 0 };
  const bagLine = `<div class="small" style="grid-column:1/-1;text-align:center;margin-bottom:4px">Suas Gemas: ${MMO_GEM_KEYS.map(k => `${MMO_GEMS[k].icon} <b>${meta.gems[k] || 0}</b> ${MMO_GEMS[k].name.split(' ')[0]}`).join(' · ')}</div>`;
  const socketables = MMO_SLOT_KEYS.map(s => meta.eq[s]).filter(it => it && (it.sockets ?? socketsForRarity(it.rar || 0)) > 0);
  if (!socketables.length) {
    box.innerHTML = bagLine + '<p class="small" style="grid-column:1/-1">Equipe um item Raro, Épico, Lendário ou Mítico para engastar gemas!</p>';
    return;
  }
  box.innerHTML = bagLine + socketables.map(it => {
    const maxS = it.sockets ?? socketsForRarity(it.rar || 0);
    const cur = it.gems || [];
    const free = maxS - cur.length;
    const gemIcons = cur.map(g => MMO_GEMS[g]?.icon || '◆').join('') + '◇'.repeat(Math.max(0, free));
    const btns = free > 0 ? MMO_GEM_KEYS.map(gid => {
      const g = MMO_GEMS[gid], n = meta.gems[gid] || 0;
      return `<button class="alt sock" data-slot="${it.slot}" data-gem="${gid}" ${n > 0 ? '' : 'disabled'} style="padding:4px 7px;font-size:11px">${g.icon}+</button>`;
    }).join('') : '<small class="small">✅ Engastes cheios</small>';
    return `<div class="ginv">
      <button class="gear r${it.rar}" disabled><big>${slotIcon(it.slot)}</big><b>${itemDisplayName(it)}</b><small>Sockets: ${gemIcons}</small></button>
      <div style="display:flex;gap:3px;justify-content:center;flex-wrap:wrap">${btns}</div>
    </div>`;
  }).join('');
  for (const b of box.querySelectorAll('.sock')) {
    b.onclick = () => {
      const it = meta.eq[b.dataset.slot];
      const res = socketGem(it, b.dataset.gem, meta.gems);
      if (!res.ok) { toast('💎 Gemas', 'Sem gemas ou sem engaste livre.'); return; }
      saveMeta();
      if (S.playing) liveStatsRefresher?.();
      gearLook();
      sound.perk?.();
      toast('💎 Gema Engastada!', `${res.gem.icon} ${res.gem.name} aplicada em ${it.name}!`);
      renderGear();
    };
  }
}

export function renderGear() {
  ensureGearState();
  const e = meta.eq, lv = lvl.level || 1, adm = isAdmin();
  const cell = (it, act) => {
    if (!it) return '';
    const locked = act === 'on' && !canEquipItem(it, lv, adm);
    const title = itemDisplayName(it);
    const rarName = itemRarInfo(it).name;
    const icon = it.slot === 'staff' && it.weaponStyle && WEAPON_STYLES[it.weaponStyle] ? WEAPON_STYLES[it.weaponStyle].icon : slotIcon(it.slot);
    return `<button class="gear r${it.rar}${locked ? ' locked' : ''}" data-act="${act}" data-id="${it.id}">
      <big>${icon}</big>
      <b>${title}</b>
      <small>${rarName} · ${itemDesc(it)}${(it.enc || []).map(e => ' · ' + enchantText(e)).join('')}${locked ? ` · 🔒 Nv ${it.reqLv}` : ''}</small>
    </button>`;
  };
  const sets = activeSetBonuses(e);
  const mmoSets = activeMmoSetBonuses(e);
  const mmoSetHtml = mmoSets.length ? `<div class="small" style="grid-column:1/-1;text-align:center;color:#facc15;margin-top:4px">${mmoSets.map(s => `🔥 <b>Set ${s.tag} (${s.count}/6 · Nível ${s.rank})</b>: +${Math.round(s.bonus.dmgPct * 100)}% dano · +${s.bonus.hpFlat} vida${s.rank === 6 ? ' · ✨ Halo 3D Ativo!' : ''}`).join(' · ')}</div>` : '';
  const setHtml = sets.length ? `<div class="small" style="grid-column:1/-1;text-align:center;color:#fde047;margin-top:4px">${sets.map(s => `${s.set.icon} <b>Conjunto ${s.set.name} (${s.count}/3)</b>: ${s.count >= 3 ? s.set.bonus3 : s.set.bonus2}`).join(' · ')}</div>` : '';
  const commonCount = meta.inv.filter(it => it.rar === 0).length;
  const fuseHtml = `<div style="grid-column:1/-1;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px">
    <button class="alt" data-fuse="0" ${canFuse(meta.inv, 0) ? '' : 'disabled'}>⚒️ Fundir 3 Comuns → Raro</button>
    <button class="alt" data-fuse="1" ${canFuse(meta.inv, 1) ? '' : 'disabled'}>⚒️ Fundir 3 Raros → Épico</button>
    <button class="alt" data-sell-common="1" ${commonCount ? '' : 'disabled'}>💰 Vender Comuns (${commonCount})</button>
  </div>`;
  $('gearslots').innerHTML = MMO_SLOT_KEYS.map(s => e[s] ? cell(e[s], 'off') : `<div class="gear empty"><big>${MMO_SLOTS[s].icon}</big><b>${MMO_SLOTS[s].label}</b><small>vazio</small></div>`).join('') + mmoSetHtml + setHtml + fuseHtml;
  $('gearinv').innerHTML = meta.inv.length ? meta.inv.map(it => {
    const sv = itemSellValue(it);
    return `<div class="ginv">${cell(it, 'on')}${compareItem(it)}<button class="alt sell" data-id="${it.id}">vender ${sv.amount} ${sv.unit}</button><button class="alt recy" data-id="${it.id}">reciclar +${recycleYield(it)} ✨</button></div>`;
  }).join('') : '<p class="small">Derrote monstros no mundo aberto para coletar equipamentos 3D no chão (ou compre na Loja de Ouro abaixo).</p>';

  for (const b of document.querySelectorAll('#gearov [data-act]')) b.onclick = () => {
    if (b.dataset.act === 'on') {
      const i = meta.inv.findIndex(x => x.id === b.dataset.id); if (i < 0) return;
      const it = meta.inv[i];
      if (!canEquipItem(it, lv, adm)) {
        toast('🔒 Nível insuficiente', `Precisa de Nv ${it.reqLv} para equipar ${it.name}`);
        return;
      }
      meta.inv.splice(i, 1);
      if (e[it.slot]) meta.inv.push(e[it.slot]);
      e[it.slot] = it;
      sound.pickup?.();
    } else {
      const it = Object.values(e).find(x => x?.id === b.dataset.id); if (!it) return;
      e[it.slot] = null;
      meta.inv.push(it);
    }
    saveMeta();
    if (S.playing) liveStatsRefresher?.();
    gearLook();
    renderGear();
  };
  for (const b of document.querySelectorAll('#gearov [data-fuse]')) b.onclick = () => {
    const res = fuseThreeItems(meta.inv, +b.dataset.fuse, rollItem);
    if (!res) return;
    meta.inv = res.inv; saveMeta(); sound.perk?.();
    toast('⚒️ Fusão concluída!', `${slotIcon(res.item.slot)} ${res.item.name} (${RARITY[res.item.rar].name})`);
    renderGear();
  };
  const sellCommonBtn = document.querySelector('#gearov [data-sell-common]');
  if (sellCommonBtn) sellCommonBtn.onclick = () => {
    let sold = 0, goldEarned = 0, crystEarned = 0;
    const keep = [];
    for (const it of meta.inv) {
      if (it.rar === 0) {
        const sv = itemSellValue(it);
        meta[sv.key] = (meta[sv.key] || 0) + sv.amount;
        if (sv.key === 'gold') goldEarned += sv.amount; else crystEarned += sv.amount;
        sold++;
      } else keep.push(it);
    }
    if (!sold) return;
    meta.inv = keep;
    saveMeta(); sound.pickup?.(); renderGear(); updateCrystals();
    toast('💰 Comuns vendidos!', `${sold} itens vendidos (+${goldEarned} ouro${crystEarned ? ` · +${crystEarned} 💎` : ''})`);
  };
  for (const b of document.querySelectorAll('#gearov .sell')) b.onclick = () => {
    const i = meta.inv.findIndex(x => x.id === b.dataset.id); if (i < 0) return;
    const sv = itemSellValue(meta.inv[i]);
    meta[sv.key] = (meta[sv.key] || 0) + sv.amount;
    meta.inv.splice(i, 1);
    saveMeta(); renderGear(); updateCrystals();
  };
  renderSummary();
  renderForge(); renderEnchant(); for (const b of document.querySelectorAll('#gearinv .recy')) b.onclick = () => recycleItem(b.dataset.id, b);
  renderGems();
  renderMmoShop();
  renderShop();
  requestAnimationFrame(() => refreshGearPreview(meta.eq, meta.look || {}));
}
