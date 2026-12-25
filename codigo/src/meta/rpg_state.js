// Estado e interfaces da Progressão MMORPG v44.0:
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { S, mods, player, stats } from '../state.js';
import { addXp, lvl, renderEvolutions } from './progress.js';
import { isAdmin } from './account.js';
import { refreshLiveStats } from './gear.js';
import { createMmoItem } from './gear_mmo.js';
import { spawnSpellbookDrop } from '../world/loot3d.js';
import { toast } from './achievements.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { applyHotbar } from '../ui/hotbar.js';
import { groundY } from '../world/buildings.js';
import { V } from '../core/util.js';
import { ATTR_INFO, ATTR_POINTS_PER_LEVEL, CLASS_EVOLUTIONS, DEFAULT_ATTRS, MMO_POTIONS, MMO_QUESTS, SPELLBOOKS, advanceQuestKill, availableEvolutions, calcPotionEffect, canBuySpellbook, canLearnSpellbook, classEvolutionBonuses, classEvolutionById, classEvolutionFor, computeAttrBonuses, questStatus, randomSpellbookForLevel } from './rpg_progression.js';
import { shockRing } from '../fx/spellfx.js';
import { heroClassBonuses } from './classes_calc.js';
import { online } from '../online/state.js';
import { curClass } from './tree_state.js';
import { rollLegendDrop, trialCardHtml, trialClaim, trialGoal } from './trials.js';
// @imports-end
// - Atributos manuais (INT/SAB/VIT/AGI) + +3 pontos por nível
// - Livraria de Magias & Evolução de Classe (Mestre Arcano Eldrin)
// - Alquimista Lyra (Poções HP/MP + Pergaminho de Retorno) + Barra Rápida de Poções no HUD
// - Quadro de Missões MMORPG (Capitão Varek — 12 missões progressivas Nv 1..45)

export function ensureRpgMeta() {
  meta.attrs ??= { ...DEFAULT_ATTRS };
  for (const k of ['int', 'sab', 'vit', 'agi']) if (!Number.isFinite(meta.attrs[k])) meta.attrs[k] = DEFAULT_ATTRS[k];
  meta.attrPts ??= Math.max(0, ((meta.lvl?.level || 1) - 1) * ATTR_POINTS_PER_LEVEL);
  meta.books ??= [];
  meta.mmoClass ??= 'apprentice';
  meta.mmoPotions ??= { hp_s: 3, mp_s: 2, town_portal: 2 };
  meta.mmoQuests ??= { active: {}, done: [] };
  meta.mmoQuests.active ??= {};
  meta.mmoQuests.done ??= [];
  meta.gold ??= 0;
}
ensureRpgMeta();

export function onRpgLevelUp() {
  ensureRpgMeta();
  meta.attrPts = (meta.attrPts || 0) + ATTR_POINTS_PER_LEVEL;
  if (lvl.level === 15) toast('🎓 Evolução de Classe!', 'Visite o Mestre Arcano Eldrin em Valdória para escolher sua especialização (Nv 15)!');
  if (lvl.level === 30) toast('👑 Classe Mestre Liberada!', 'Visite o Mestre Arcano Eldrin em Valdória para ascender à Classe Mestre (Nv 30)!');
  saveMeta();
}

export function allocateAttr(attrId) {
  ensureRpgMeta();
  if (!(attrId in meta.attrs) || (meta.attrPts || 0) < 1) return false;
  meta.attrs[attrId]++;
  meta.attrPts--;
  saveMeta();
  refreshLiveStats();
  sound.pickup?.();
  return true;
}

export function applyRpgProgression() {
  ensureRpgMeta();
  const ab = computeAttrBonuses(meta.attrs);
  const cb = classEvolutionBonuses(meta.mmoClass);
  const hb = heroClassBonuses(meta.heroClass || 'mage');
  mods.dmg *= ab.dmgMul * cb.dmgMul * (hb.dmgMul || 1);
  mods.manaRegen *= ab.manaRegenMul * cb.manaRegenMul * (hb.manaRegenMul || 1);
  mods.cost *= ab.costMul * cb.costMul;
  mods.armor = (mods.armor || 1) * ab.armorMul * cb.armorMul / Math.max(0.5, hb.armorMul || 1);
  mods.moveSpeed = (mods.moveSpeed || 1) * ab.speedMul * (hb.speedMul || 1);
  mods.crit = Math.min(0.75, (mods.crit || 0) + ab.critBonus + cb.critBonus + (hb.critBonus || 0));
  mods.vamp = (mods.vamp || 0) + cb.vamp; // hb.lifeSteal é fração do dano, não vida por abate: quem usa é magic/class_skills.js
  const hpGain = ab.hpFlat + cb.hpFlat + Math.round(stats.maxHp * ((hb.hpMul || 1) - 1));
  stats.maxHp = Math.max(80, stats.maxHp + hpGain);
  stats.hp = Math.min(stats.maxHp, stats.hp + Math.max(0, hpGain));
}

export function learnSpellFromBook(bookId) {
  ensureRpgMeta();
  const book = SPELLBOOKS.find(b => b.id === bookId);
  if (!book) return false;
  meta.lvl.spells ??= [];
  if (!canLearnSpellbook(book, { level: lvl.level || 1, ownedSpells: meta.lvl.spells, isAdmin: isAdmin() })) return false;
  if (!meta.lvl.spells.includes(book.spellId)) meta.lvl.spells.push(book.spellId);
  meta.books = meta.books.filter(id => id !== book.id);
  saveMeta();
  applyHotbar();
  sound.perk?.();
  toast('📖 Magia Aprendida!', `${book.icon} ${book.name.replace('Livro: ', '')} adicionada à sua barra!`);
  return true;
}

export function onMmoEnemyKilled(e) {
  if (!e || e.dummy) return;
  ensureRpgMeta();
  const isBoss = !!(e.huge || e.regionBoss || e.worldBoss || e.type === 'boss' || e.type === 'dragon');
  const changes = advanceQuestKill(meta.mmoQuests, e.mmoSpecies || e.type, isBoss);
  if (changes.length) {
    saveMeta();
    for (const c of changes) {
      if (c.ready) toast('📜 Missão Pronta!', `${c.quest.title} (${c.count}/${c.quest.count}) — fale com o Capitão Varek!`);
    }
  }
  if (S.mode === 'mmorpg') { trialGoal(e.mmoSpecies || e.type); if (e.job) trialGoal('job:' + e.job); if (isBoss) { trialGoal('boss'); rollLegendDrop('boss', e.mobLevel || lvl.level || 1); meta.bossKills = (meta.bossKills || 0) + 1; } }
  // Chefes e elites têm chance de derrubar um Livro de Magia 3D no chão!
  if ((isBoss || e.elite) && Math.random() < (isBoss ? 0.35 : 0.14) && e.pos) {
    const mobLv = e.mobLevel || Math.max(2, lvl.level || 1);
    const book = randomSpellbookForLevel(mobLv);
    if (book && !(meta.lvl?.spells || []).includes(book.spellId)) {
      spawnSpellbookDrop(e.pos.x + 1.1, e.pos.z - 1.1, book);
    }
  }
}

export function hasReadyQuest() {
  ensureRpgMeta();
  const lv = lvl.level || 1, adm = isAdmin();
  return MMO_QUESTS.some(q => questStatus(q, meta.mmoQuests, lv, adm) === 'ready');
}

export function hasAvailableQuest() {
  ensureRpgMeta();
  const lv = lvl.level || 1, adm = isAdmin();
  return MMO_QUESTS.some(q => questStatus(q, meta.mmoQuests, lv, adm) === 'available');
}

// ============================================================
// POÇÕES RÁPIDAS NO HUD (#potionbar — fora do joystick e da barra de magias)
// ============================================================
let potBarEl = null;
let potCooldown = 0;

export function drinkQuickPotion(kind) {
  if (online.on) { online.act('Potion', kind); return true; }
  ensureRpgMeta();
  if (!S.playing || S.paused) return false;
  if (potCooldown > 0) return false;
  const bag = meta.mmoPotions;
  let chosen = null;
  if (kind === 'hp') {
    if (stats.hp >= stats.maxHp) { toast('🧪 Vida cheia', 'Você já está com 100% de HP.'); return false; }
    chosen = (bag.hp_l > 0 && 'hp_l') || (bag.hp_m > 0 && 'hp_m') || (bag.hp_s > 0 && 'hp_s') || null;
  } else if (kind === 'mp') {
    if (stats.mp >= 99) { toast('💧 Mana cheia', 'Sua mana já está cheia.'); return false; }
    chosen = (bag.mp_m > 0 && 'mp_m') || (bag.mp_s > 0 && 'mp_s') || null;
  } else if (kind === 'portal') {
    chosen = bag.town_portal > 0 ? 'town_portal' : null;
  }
  if (!chosen) {
    toast('🧪 Sem estoque', 'Compre poções e pergaminhos com a Alquimista Lyra em Valdória!');
    return false;
  }
  const fx = calcPotionEffect(chosen, stats);
  if (!fx) return false;
  bag[chosen]--;
  potCooldown = 0.8;
  saveMeta();
  if (fx.kind === 'hp') {
    stats.hp = fx.hp;
    sound.heal?.(V(player.x, groundY(player.x, player.z), player.z));
    shockRing(V(player.x, groundY(player.x, player.z) + 0.2, player.z), [0.4, 3.8, 1.0], 0.5, 3.2, 0.5, 0.25);
  } else if (fx.kind === 'mp') {
    stats.mp = fx.mp;
    sound.pickup?.();
    shockRing(V(player.x, groundY(player.x, player.z) + 0.2, player.z), [0.5, 1.8, 4.5], 0.5, 3.2, 0.5, 0.25);
  } else if (fx.kind === 'portal') {
    player.x = fx.x; player.z = fx.z; player.jump = 0; player.vy = 0; player.mx = 0; player.mz = 0;
    sound.blink?.();
    shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), [1.2, 2.6, 5.0], 0.6, 5.5, 0.9, 0.35);
    banner('📜 Pergaminho de Retorno → Zona Segura de Valdória!', 2.6);
  }
  renderPotionBar();
  return true;
}

function buildPotionBar() {
  if (potBarEl) return;
  potBarEl = document.createElement('div');
  potBarEl.id = 'potionbar';
  potBarEl.hidden = true;
  document.body.appendChild(potBarEl);
  potBarEl.innerHTML = `
    <button data-pk="hp" title="Poção de Vida">🧪<b id="pbhp">0</b></button>
    <button data-pk="mp" title="Poção de Mana">💧<b id="pbmp">0</b></button>
    <button data-pk="portal" title="Pergaminho de Retorno (Valdória)">📜<b id="pbtp">0</b></button>`;
  for (const b of potBarEl.querySelectorAll('button')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drinkQuickPotion(b.dataset.pk); });
  }
}

export function renderPotionBar() {
  ensureRpgMeta();
  if (!potBarEl) buildPotionBar();
  const bag = meta.mmoPotions;
  const hpN = (bag.hp_s || 0) + (bag.hp_m || 0) + (bag.hp_l || 0);
  const mpN = (bag.mp_s || 0) + (bag.mp_m || 0);
  const tpN = bag.town_portal || 0;
  potBarEl.querySelector('#pbhp').textContent = hpN;
  potBarEl.querySelector('#pbmp').textContent = mpN;
  potBarEl.querySelector('#pbtp').textContent = tpN;
}

export function updateRpgUi(dt) {
  if (potCooldown > 0) potCooldown = Math.max(0, potCooldown - dt);
  if (!potBarEl) buildPotionBar();
  const show = S.playing && !S.paused && !S.ar;
  potBarEl.hidden = !show;
  if (show) renderPotionBar();
}

// ============================================================
// PAINEL DE ATRIBUTOS (INT / SAB / VIT / AGI) DENTRO DE #talentsov
// ============================================================
export function renderAttributesBlock(containerId = 'attrpanel') {
  ensureRpgMeta();
  const box = document.getElementById(containerId);
  if (!box) return;
  const pts = meta.attrPts || 0;
  const curCls = classEvolutionFor(meta.mmoClass, meta.heroClass);
  const ab = computeAttrBonuses(meta.attrs);
  box.innerHTML = `
    <div class="mmo-card" style="width:min(900px,96vw);margin-bottom:10px;text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px">
        <b style="font-size:15px">${curCls.icon} Classe: ${curCls.name}</b>
        <span class="gold">⭐ Pontos de Atributo: <b>${pts}</b> (+${ATTR_POINTS_PER_LEVEL}/nível)</span>
      </div>
      <div class="attr-grid">${ATTR_INFO.map(a => `
        <div class="attr-row">
          <div><b>${a.icon} ${a.short} · ${a.name}</b><small>${a.desc}</small></div>
          <div class="attr-val"><b>${meta.attrs[a.id]}</b><button class="alt" data-attr="${a.id}" ${pts > 0 ? '' : 'disabled'}>+1</button></div>
        </div>`).join('')}
      </div>
      <p class="small" style="margin-top:8px">Bônus ativos: +${Math.round((ab.dmgMul - 1) * 100)}% dano · +${ab.hpFlat} vida · +${Math.round((ab.manaRegenMul - 1) * 100)}% mana/s · +${Math.round(ab.critBonus * 100)}% crítico · +${Math.round((ab.speedMul - 1) * 100)}% velocidade</p>
    </div>`;
  for (const b of box.querySelectorAll('[data-attr]')) {
    b.onclick = () => { if (allocateAttr(b.dataset.attr)) renderAttributesBlock(containerId); };
  }
}

// ============================================================
// MODAIS DOS NPCs DA CIDADE DE VALDÓRIA
// ============================================================
let npcModalEl = null;
function ensureNpcModal() {
  if (!npcModalEl) {
    npcModalEl = document.createElement('div');
    npcModalEl.id = 'mmonpcov';
    npcModalEl.className = 'overlay';
    npcModalEl.hidden = true;
    document.body.appendChild(npcModalEl);
  }
  return npcModalEl;
}

// 1. Mestre Arcano Eldrin: Livros de Magia (Ouro) + Evolução de Classe (Nv 15 & Nv 30)
export function openMageMasterModal() {
  ensureRpgMeta();
  const el = ensureNpcModal();
  const lv = lvl.level || 1, adm = isAdmin();
  const ownedSpells = meta.lvl?.spells || [];
  const curCls = classEvolutionFor(meta.mmoClass, meta.heroClass);
  const nextEvos = availableEvolutions(meta.mmoClass, lv, adm).map(c => classEvolutionFor(c.id, meta.heroClass)), hero = curClass();

  // Livros já na mochila (dropados de chefes)
  const bagBooksHtml = !hero && (meta.books || []).length
    ? `<h3 class="mmo-sec">📕 Livros na Mochila (Toque para Ler)</h3><div class="gearrow">${meta.books.map(bid => {
        const b = SPELLBOOKS.find(x => x.id === bid);
        if (!b) return '';
        const ok = canLearnSpellbook(b, { level: lv, ownedSpells, isAdmin: adm });
        return `<div class="ginv"><button class="gear r3" data-read="${b.id}" ${ok ? '' : 'disabled'}><big>${b.icon}</big><b>${b.name}</b><small>Nv ${b.reqLv} · ${b.desc}</small></button></div>`;
      }).join('')}</div>` : '';

  const evoHtml = nextEvos.length
    ? `<h3 class="mmo-sec">👑 Evolução de Classe Disponível!</h3><div class="gearrow">${nextEvos.map(c => `
        <div class="ginv"><button class="gear r4" data-evo="${c.id}"><big>${c.icon}</big><b>${c.name}</b><small>Nv ${c.reqLv} · ${c.desc}</small></button></div>`).join('')}</div>`
    : `<p class="small">Classe atual: <b>${curCls.icon} ${curCls.name}</b> (${curCls.desc}). ${curCls.tier === 0 ? 'Próxima evolução no Nv 15.' : curCls.tier === 1 ? 'Classe Mestre libera no Nv 30.' : 'Você chegou ao topo da sua classe!'}</p>`;

  el.innerHTML = `<div class="mmo-card" style="width:min(820px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">📚 Mestre Arcano Eldrin</h2>
      <span class="gold">Nv ${lv} · 🪙 ${meta.gold || 0} Ouro</span>
    </div>
    <p class="small">${hero ? '"Livros de magia não servem para você. Mas eu sei reconhecer quem está pronto para subir de posto."' : '"O verdadeiro mago domina o conhecimento em pergaminhos antigos. Compre Livros de Magia ou evolua sua Classe."'}</p>
    ${evoHtml}
    ${bagBooksHtml}
    <div class="row"><button id="npctree">${hero ? '🌳 Abrir a árvore de técnicas' : '📖 Abrir o Grimório'}</button></div>
    ${hero ? '' : `<h3 class="mmo-sec">📖 Livraria de Magias (Compre e Aprenda na Hora)</h3>
    <div class="gearrow">${SPELLBOOKS.map(b => {
      const learned = ownedSpells.includes(b.spellId);
      const can = canBuySpellbook(b, { gold: meta.gold || 0, level: lv, ownedSpells, books: meta.books, isAdmin: adm });
      const btnText = learned ? '✅ Aprendida' : (!adm && lv < b.reqLv) ? `🔒 Nv ${b.reqLv}` : `🪙 Comprar ${b.goldPrice}`;
      return `<div class="ginv">
        <button class="gear ${learned ? 'r1' : 'r2'}" disabled><big>${b.icon}</big><b>${b.name}</b><small>Nv ${b.reqLv} · ${b.desc}</small></button>
        <button class="alt" data-buybook="${b.id}" ${can ? '' : 'disabled'}>${btnText}</button>
      </div>`;
    }).join('')}</div>`}
    <div class="row" style="margin-top:10px"><button id="npcclose">Fechar</button></div>
  </div>`;
  el.hidden = false;

  for (const b of el.querySelectorAll('[data-read]')) b.onclick = () => { if (learnSpellFromBook(b.dataset.read)) openMageMasterModal(); };
  for (const b of el.querySelectorAll('[data-buybook]')) b.onclick = () => {
    const book = SPELLBOOKS.find(x => x.id === b.dataset.buybook);
    if (!book || !canBuySpellbook(book, { gold: meta.gold || 0, level: lv, ownedSpells: meta.lvl.spells || [], books: meta.books, isAdmin: adm })) return;
    meta.gold -= book.goldPrice;
    meta.books.push(book.id);
    learnSpellFromBook(book.id);
    openMageMasterModal();
  };
  for (const b of el.querySelectorAll('[data-evo]')) b.onclick = () => {
    const cls = classEvolutionFor(b.dataset.evo, meta.heroClass);
    if (cls.id !== b.dataset.evo) return;
    meta.mmoClass = cls.id;
    saveMeta();
    refreshLiveStats();
    sound.perk?.();
    banner(`👑 Evolução de Classe: ${cls.icon} ${cls.name}!`, 3.5);
    openMageMasterModal();
  };
  const tr = el.querySelector('#npctree'); if (tr) tr.onclick = () => { el.hidden = true; renderEvolutions(); document.getElementById('evoov').hidden = false; };
  el.querySelector('#npcclose').onclick = () => { el.hidden = true; };
}

// 2. Alquimista Lyra: Poções de HP/MP e Pergaminho de Retorno
export function openAlchemistModal() {
  ensureRpgMeta();
  const el = ensureNpcModal();
  el.innerHTML = `<div class="mmo-card" style="width:min(720px,95vw);max-height:86vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">🧪 Alquimista Lyra</h2>
      <span class="gold">🪙 ${meta.gold || 0} Ouro</span>
    </div>
    <p class="small">"Nunca saia das muralhas de Valdória sem poções de cura e um Pergaminho de Retorno!"</p>
    <div class="gearrow">${MMO_POTIONS.map(p => {
      const qty = meta.mmoPotions[p.id] || 0;
      const can = (meta.gold || 0) >= p.goldPrice;
      return `<div class="ginv">
        <button class="gear r1" disabled><big>${p.icon}</big><b>${p.name}</b><small>${p.desc} · Na bolsa: ${qty}</small></button>
        <button class="alt" data-buypot="${p.id}" ${can ? '' : 'disabled'}>🪙 Comprar ${p.goldPrice}</button>
      </div>`;
    }).join('')}</div>
    <div class="row" style="margin-top:10px"><button id="npcclose">Fechar</button></div>
  </div>`;
  el.hidden = false;
  for (const b of el.querySelectorAll('[data-buypot]')) b.onclick = () => {
    const p = MMO_POTIONS.find(x => x.id === b.dataset.buypot);
    if (!p || (meta.gold || 0) < p.goldPrice) return;
    meta.gold -= p.goldPrice;
    meta.mmoPotions[p.id] = (meta.mmoPotions[p.id] || 0) + 1;
    saveMeta(); sound.pickup?.(); renderPotionBar();
    toast(`${p.icon} Comprado!`, `${p.name} (total: ${meta.mmoPotions[p.id]})`);
    openAlchemistModal();
  };
  el.querySelector('#npcclose').onclick = () => { el.hidden = true; };
}

// 3. Capitão Varek: Cadeia de 12 Missões MMORPG (! / ?)
export function openQuestCaptainModal() {
  ensureRpgMeta();
  const el = ensureNpcModal();
  const lv = lvl.level || 1, adm = isAdmin();
  el.innerHTML = `<div class="mmo-card" style="width:min(780px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">📜 Capitão Varek — Missões de Valdória</h2>
      <span class="gold">Nv ${lv} · 🪙 ${meta.gold || 0} Ouro</span>
    </div>
    <p class="small">"Os monstros se multiplicam além dos portões. Aceite contratos para ganhar XP, Ouro, Jóias e Equipamentos!"</p>
    ${trialCardHtml()}<div style="display:flex;flex-direction:column;gap:8px;margin:10px 0">${MMO_QUESTS.map(q => {
      const st = questStatus(q, meta.mmoQuests, lv, adm);
      const cur = meta.mmoQuests.active[q.id] || 0;
      const badge = st === 'done' ? '✅ Concluída' : st === 'ready' ? '❓ Pronta!' : st === 'active' ? `⚔️ ${cur}/${q.count}` : st === 'available' ? '❗ Disponível' : `🔒 Nv ${q.reqLv}`;
      const btn = st === 'available' ? `<button data-qacc="${q.id}">❗ Aceitar</button>`
        : st === 'ready' ? `<button data-qturn="${q.id}">🎁 Resgatar</button>`
        : `<button class="alt" disabled>${badge}</button>`;
      const jIcon = q.jewel === 'soul' ? '🟣 Alma' : '🔷 Bênção';
      return `<div class="quest${st === 'ready' || st === 'done' ? ' done' : ''}" style="justify-content:space-between;max-width:none;margin:0">
        <div>
          <b>[Nv ${q.reqLv}] ${q.title}</b> <small class="gold">(${badge})</small><br>
          <span class="small">${q.desc}</span><br>
          <small class="small">Prêmio: ⭐ ${q.xp} XP · 🪙 ${q.gold} Ouro · +1 ${jIcon} · 🎒 Item Tier ${q.gearTier + 1}</small>
        </div>
        ${btn}
      </div>`;
    }).join('')}</div>
    <div class="row" style="margin-top:8px"><button id="npcclose">Fechar</button></div>
  </div>`;
  el.hidden = false;

  el.querySelector('[data-trial]')?.addEventListener('click', () => { if (trialClaim()) openQuestCaptainModal(); });
  for (const b of el.querySelectorAll('[data-qacc]')) b.onclick = () => {
    const q = MMO_QUESTS.find(x => x.id === b.dataset.qacc);
    if (!q) return;
    meta.mmoQuests.active[q.id] = 0;
    saveMeta(); sound.pickup?.();
    toast('📜 Missão Aceita!', `${q.title} — ${q.desc}`);
    openQuestCaptainModal();
  };
  for (const b of el.querySelectorAll('[data-qturn]')) b.onclick = () => {
    const q = MMO_QUESTS.find(x => x.id === b.dataset.qturn);
    if (!q) return;
    delete meta.mmoQuests.active[q.id];
    if (!meta.mmoQuests.done.includes(q.id)) meta.mmoQuests.done.push(q.id);
    meta.gold = (meta.gold || 0) + q.gold;
    meta.jewels ??= { bless: 0, soul: 0 };
    meta.jewels[q.jewel] = (meta.jewels[q.jewel] || 0) + 1;
    meta.inv ??= [];
    const rewardGear = createMmoItem(null, q.gearTier, q.gearTier >= 3 ? 3 : 2);
    if (meta.inv.length < 36) meta.inv.push(rewardGear);
    addXp(q.xp);
    saveMeta(); sound.perk?.();
    toast('🏆 Missão Concluída!', `+${q.xp} XP · +${q.gold} 🪙 · ${rewardGear.name}`);
    openQuestCaptainModal();
  };
  el.querySelector('#npcclose').onclick = () => { el.hidden = true; };
}
