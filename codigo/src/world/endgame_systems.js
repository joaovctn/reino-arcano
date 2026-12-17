// Runtime 3D & UI das 10 Melhorias de Endgame, Progressão e Mundo Vivo (v59.6)
// @imports-begin
import { S, player, stats } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { damageEnemy, enemies, spawnEnemy } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { withKind } from '../magic/spells.js';
import { shockRing } from '../fx/spellfx.js';
import { sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
import { banner, popNumber, updateCrystals } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { meta, saveMeta } from '../meta/talents.js';
import { lvl } from '../meta/progress.js';
import { isAdmin } from '../meta/account.js';
import { refreshLiveStats } from '../meta/gear.js';
import { registerTownNpc } from './town_npcs.js';
import { MMO_MOBS } from './mobs_mmo_calc.js';
import { grantEclipseRaidLoot, raidSys } from './raid_systems.js';
import { DODGE_CFG } from './raid_systems_calc.js';
import { GEM_IDS, GEM_TYPES, INVASION_CFG, INVASION_GENERALS, SUBCLASS_REQ_LV, VAULT_MAX_SLOTS, aggregateGemBonuses, bestiaryMasteryFor, canChooseSubclass, cryptStageByIndex, depositVaultItem, dropTableForSpecies, invasionBuffMultiplier, maxSocketsForRarity, resolveCrossClassCombo, rotatingMarketStock, staminaBarPct, subclassById, subclassCombatBonuses, subclassesForClass, vaultKeyForAccount, withdrawVaultItem } from '../meta/endgame_calc.js';
// @imports-end

export const endgameState = {
  ultCd: 0,
  elixirT: 0,
  invasionCd: INVASION_CFG.intervalS,
  invasion: null, // { general, entity, active }
  crypt: { on: false, stage: 0, mobs: [], returnPos: null }
};

let subModalEl = null;
let gemModalEl = null;
let vaultModalEl = null;
let bestiaryModalEl = null;
let marketModalEl = null;
let staminaBarEl = null;
let counterGlowEl = null;
let townEndgameBuilt = false;
let hudAcc = 0;

function activeAccountUser() {
  return meta.accountUser || meta.heroName || 'guest';
}

function ensureModal(id, z = 66) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'overlay';
    el.style.zIndex = String(z);
    el.hidden = true;
    document.body.appendChild(el);
  }
  return el;
}

// ---------- #1 Subclasses (Nível 20) ----------
export function getActiveSubclass() {
  const cls = meta.heroClass || 'mage';
  const sub = subclassById(meta.subclassByClass?.[cls]);
  return sub && sub.baseClass === cls ? sub : null;
}

export function getActiveSubclassBonuses() {
  return subclassCombatBonuses(getActiveSubclass()?.id);
}

export function castSubclassUltimate() {
  if (!S.playing || S.paused) return false;
  const sub = getActiveSubclass();
  if (!sub) {
    openSubclassModal();
    return false;
  }
  if (endgameState.ultCd > 0) {
    banner(`${sub.ultIcon} ${sub.ultName} em recarga (${Math.ceil(endgameState.ultCd)}s)`, 1.5);
    return false;
  }
  endgameState.ultCd = sub.ultCdS;
  const pos = V(player.x, groundY(player.x, player.z), player.z);
  shockRing(pos.clone().add(V(0, 0.5, 0)), [5.2, 2.2, 5.5], 1.2, 18, 0.9, 0.5);
  sparks(pos.clone().add(V(0, 1.5, 0)), 28, [5.0, 3.2, 5.0], 11);
  sound.boom?.(pos);
  S.shake = Math.max(S.shake, 0.85);
  const dmg = 65 + (lvl.level || 1) * 4;
  for (const e of enemies) {
    if (e.alive && distXZ(e.pos, pos) <= 18) {
      withKind(sub.baseClass === 'dark_mage' ? 'shadow' : 'storm', () => damageEnemy(e, dmg, pos, 10, true));
    }
  }
  if (sub.id === 'paladin' || sub.id === 'death_lord') {
    const heal = Math.round((stats.maxHp || 100) * 0.35);
    stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
  }
  banner(`${sub.ultIcon} ULTIMATE: ${sub.ultName}!`, 2.8);
  return true;
}

export function openSubclassModal() {
  subModalEl = ensureModal('subclassov', 66);
  const cls = meta.heroClass || 'mage';
  const lv = lvl.level || 1;
  const unlocked = canChooseSubclass(lv, isAdmin());
  const list = subclassesForClass(cls);
  const cur = getActiveSubclass();

  subModalEl.innerHTML = `<div class="mmo-card" style="width:min(520px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <h2 style="margin:0;color:#fde68a">⚡ Subclasse · Nível ${SUBCLASS_REQ_LV}+</h2>
      <span style="font-size:11px;color:${unlocked ? '#4ade80' : '#fca5a5'}">${unlocked ? '✅ Liberado' : `🔒 Nv ${lv}/${SUBCLASS_REQ_LV}`}</span>
    </div>
    <p class="small" style="margin:0 0 10px">Escolha sua especialização avançada para ganhar uma passiva permanente e uma Ultimate exclusiva:</p>
    <div style="display:grid;gap:8px;margin-bottom:12px">
      ${list.map(s => {
        const active = cur?.id === s.id;
        return `<div style="padding:10px;border-radius:10px;background:#0f172acc;border:1.5px solid ${active ? '#facc15' : '#334155'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div>
              <b style="font-size:15px">${s.icon} ${s.name}</b> <small style="color:#93c5fd">(${s.role})</small>
              <div style="font-size:11px;color:#fde68a;margin-top:3px">Passiva: ${s.passive}</div>
              <div style="font-size:11px;opacity:.88;margin-top:2px">Ultimate: <b>${s.ultIcon} ${s.ultName}</b> (${s.ultCdS}s)</div>
            </div>
            <button data-pick-sub="${s.id}" ${unlocked ? '' : 'disabled'} style="padding:7px 11px;font-size:12px;white-space:nowrap">${active ? '✅ Ativa' : 'Escolher'}</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="justify-content:space-between;gap:8px">
      ${cur ? `<button id="subultbtn">${cur.ultIcon} Usar ${cur.ultName}</button>` : '<span></span>'}
      <button id="subclose" class="alt">Fechar</button>
    </div>
  </div>`;
  subModalEl.hidden = false;
  subModalEl.querySelector('#subclose').onclick = () => { subModalEl.hidden = true; };
  const ultBtn = subModalEl.querySelector('#subultbtn');
  if (ultBtn) ultBtn.onclick = () => { subModalEl.hidden = true; castSubclassUltimate(); };
  subModalEl.querySelectorAll('[data-pick-sub]').forEach(b => {
    b.onclick = () => {
      if (!unlocked) return;
      meta.subclassByClass = meta.subclassByClass || {};
      meta.subclassByClass[cls] = b.dataset.pickSub;
      saveMeta();
      refreshLiveStats?.();
      sound.perk?.();
      const chosen = subclassById(b.dataset.pickSub);
      banner(`${chosen.icon} Subclasse ativa: ${chosen.name}!`, 3.0);
      openSubclassModal();
    };
  });
}

// ---------- #2 Sistema de Gemas e Engastes (Sockets) ----------
export function dropRandomGem(chance = 0.25) {
  if (Math.random() > chance) return null;
  const gid = GEM_IDS[Math.floor(Math.random() * GEM_IDS.length)];
  meta.gems = meta.gems || {};
  meta.gems[gid] = (meta.gems[gid] || 0) + 1;
  saveMeta();
  const g = GEM_TYPES[gid];
  toast(`${g.icon} Gema encontrada!`, `${g.name} (${g.statLabel})`);
  return gid;
}

export function getEquippedGemBonuses() {
  return aggregateGemBonuses(meta.eq || {});
}

export function openGemsModal() {
  gemModalEl = ensureModal('gemsov', 66);
  meta.gems = meta.gems || {};
  const eq = meta.eq || {};
  const slots = ['staff', 'armor', 'helm', 'ring'];
  const totals = aggregateGemBonuses(eq);

  gemModalEl.innerHTML = `<div class="mmo-card" style="width:min(520px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <h2 style="margin:0;color:#c084fc">💎 Gemas & Engastes</h2>
      <span style="font-size:11px;color:#fde68a">Ativas: ${totals.count} gema(s)</span>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
      ${GEM_IDS.map(id => {
        const g = GEM_TYPES[id];
        return `<span style="padding:4px 8px;border-radius:6px;background:#0f172acc;border:1px solid ${g.color}88;font-size:11px">${g.icon} <b>${meta.gems[id] || 0}×</b> ${g.name} <small>(${g.statLabel})</small></span>`;
      }).join('')}
    </div>
    <div style="display:grid;gap:8px;margin-bottom:12px">
      ${slots.map(sl => {
        const it = eq[sl];
        if (!it) return `<div style="padding:8px;border-radius:8px;background:#0f172a88;border:1px dashed #334155;font-size:12px;opacity:.7">Slot ${sl}: vazio</div>`;
        const maxS = Math.max(1, maxSocketsForRarity(it.r || 2));
        const curG = Array.isArray(it.gems) ? it.gems : [];
        return `<div style="padding:9px;border-radius:8px;background:#0f172acc;border:1px solid #475569">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <b style="font-size:13px">${it.icon || '⚔️'} ${it.name || sl}</b>
            <span style="font-size:11px;color:#fde68a">Engastes: ${curG.length}/${maxS} ${curG.map(id => GEM_TYPES[id]?.icon || '').join('')}</span>
          </div>
          ${curG.length < maxS ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">
            ${GEM_IDS.map(gid => `<button data-sock-slot="${sl}" data-sock-gem="${gid}" ${(meta.gems[gid] || 0) <= 0 ? 'disabled' : ''} style="padding:4px 7px;font-size:11px">Engastar ${GEM_TYPES[gid].icon}</button>`).join('')}
          </div>` : `<div style="font-size:11px;color:#4ade80;margin-top:4px">✅ Engastes completos</div>`}
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="justify-content:flex-end"><button id="gemclose" class="alt">Fechar</button></div>
  </div>`;
  gemModalEl.hidden = false;
  gemModalEl.querySelector('#gemclose').onclick = () => { gemModalEl.hidden = true; };
  gemModalEl.querySelectorAll('[data-sock-slot]').forEach(b => {
    b.onclick = () => {
      const sl = b.dataset.sockSlot, gid = b.dataset.sockGem;
      const it = meta.eq?.[sl];
      if (!it || (meta.gems[gid] || 0) <= 0) return;
      it.gems = Array.isArray(it.gems) ? it.gems : [];
      it.gems.push(gid);
      meta.gems[gid] -= 1;
      saveMeta();
      refreshLiveStats?.();
      sound.perk?.();
      toast(`${GEM_TYPES[gid].icon} Gema engastada!`, `${it.name} agora tem ${GEM_TYPES[gid].statLabel}`);
      openGemsModal();
    };
  });
}

// ---------- #3 Baú Compartilhado da Conta ----------
function loadAccountVault() {
  try {
    const raw = localStorage.getItem(vaultKeyForAccount(activeAccountUser()));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function saveAccountVault(arr) {
  try { localStorage.setItem(vaultKeyForAccount(activeAccountUser()), JSON.stringify(arr)); } catch {}
}

export function openAccountVaultModal() {
  vaultModalEl = ensureModal('vaultov', 66);
  const vault = loadAccountVault();
  const inv = meta.inv || [];

  vaultModalEl.innerHTML = `<div class="mmo-card" style="width:min(540px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <h2 style="margin:0;color:#fde68a">📦 Baú Compartilhado da Conta</h2>
      <span style="font-size:11px;color:#93c5fd">${vault.length}/${VAULT_MAX_SLOTS} slots · Conta: <b>${activeAccountUser()}</b></span>
    </div>
    <p class="small" style="margin:0 0 8px">Transfira itens do Conjunto Eclipse e equipamentos raros entre os 4 heróis da sua conta.</p>
    <div style="font-size:12px;font-weight:700;color:#fde68a;margin-bottom:4px">No Baú (clique para retirar):</div>
    <div style="display:grid;gap:5px;margin-bottom:10px;max-height:26vh;overflow:auto">
      ${vault.length ? vault.map(it => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:#0f172acc;border:1px solid #c89b3c66;font-size:12px">
        <span>${it.icon || '⚔️'} <b>${it.name}</b> ${it.plus ? `+${it.plus}` : ''}</span>
        <button data-vtake="${it.vaultUid || it.uid}" style="padding:4px 8px;font-size:11px">Retirar</button>
      </div>`).join('') : '<div class="small" style="opacity:.7">Baú vazio.</div>'}
    </div>
    <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:4px">Sua Mochila (clique para guardar):</div>
    <div style="display:grid;gap:5px;margin-bottom:10px;max-height:24vh;overflow:auto">
      ${inv.length ? inv.slice(0, 12).map((it, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:#111827cc;border:1px solid #334155;font-size:12px">
        <span>${it.icon || '🎒'} <b>${it.name || 'Item'}</b> ${it.plus ? `+${it.plus}` : ''}</span>
        <button data-vput="${idx}" style="padding:4px 8px;font-size:11px">Guardar</button>
      </div>`).join('') : '<div class="small" style="opacity:.7">Mochila vazia.</div>'}
    </div>
    <div class="row" style="justify-content:flex-end"><button id="vaultclose" class="alt">Fechar</button></div>
  </div>`;
  vaultModalEl.hidden = false;
  vaultModalEl.querySelector('#vaultclose').onclick = () => { vaultModalEl.hidden = true; };
  vaultModalEl.querySelectorAll('[data-vput]').forEach(b => {
    b.onclick = () => {
      const idx = Number(b.dataset.vput);
      const item = (meta.inv || [])[idx];
      if (!item) return;
      const res = depositVaultItem(loadAccountVault(), item);
      if (!res.ok) { banner('📦 Baú cheio!', 1.8); return; }
      saveAccountVault(res.vault);
      meta.inv.splice(idx, 1);
      saveMeta();
      sound.pickup?.();
      openAccountVaultModal();
    };
  });
  vaultModalEl.querySelectorAll('[data-vtake]').forEach(b => {
    b.onclick = () => {
      const res = withdrawVaultItem(loadAccountVault(), b.dataset.vtake);
      if (!res.ok || !res.item) return;
      saveAccountVault(res.vault);
      meta.inv = meta.inv || [];
      meta.inv.push(res.item);
      saveMeta();
      sound.pickup?.();
      openAccountVaultModal();
    };
  });
}

// ---------- #4 Combos Sinérgicos entre Classes ----------
export function checkCrossClassCombo(e, hitKind) {
  if (!e || !e.alive) return 1.0;
  const combo = resolveCrossClassCombo({
    poisoned: (e.poisonT || 0) > 0,
    frozen: (e.frozen || 0) > 0,
    cursed: (e.slowT || 0) > 0
  }, hitKind);
  if (!combo) return 1.0;
  e.poisonT = 0;
  popNumber(e.pos.clone().add(V(0, (e.height || 2) + 1.1, 0)), combo.name, combo.color);
  shockRing(e.pos.clone().add(V(0, 0.4, 0)), [4.5, 1.5, 4.5], 0.6, 7.5, 0.55, 0.3);
  sound.boom?.(e.pos);
  return combo.dmgMul;
}

// ---------- #5 Bestiário com Maestria de Caça ----------
export function recordSpeciesKill(speciesId) {
  if (!speciesId) return;
  meta.speciesKills = meta.speciesKills || {};
  meta.speciesKills[speciesId] = (meta.speciesKills[speciesId] || 0) + 1;
  saveMeta();
}

export function speciesMasteryMul(speciesId) {
  if (!speciesId) return 1.0;
  return bestiaryMasteryFor(meta.speciesKills?.[speciesId] || 0).bonusMul;
}

export function openBestiaryMasteryModal() {
  bestiaryModalEl = ensureModal('bestiarymasteryov', 66);
  const killsMap = meta.speciesKills || {};
  const list = Object.values(MMO_MOBS);

  bestiaryModalEl.innerHTML = `<div class="mmo-card" style="width:min(540px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <h2 style="margin:0 0 6px;color:#fde68a">📖 Bestiário & Maestria de Caça</h2>
    <p class="small" style="margin:0 0 10px">Abata 25 / 100 / 250 de uma espécie para ganhar +5% / +10% / +15% de dano permanente contra ela.</p>
    <div style="display:grid;gap:6px;margin-bottom:12px">
      ${list.map(m => {
        const ms = bestiaryMasteryFor(killsMap[m.id] || 0);
        const drops = dropTableForSpecies(m.id).join(' · ');
        return `<div style="padding:7px 9px;border-radius:8px;background:#0f172acc;border:1px solid ${ms.tier > 0 ? '#facc1588' : '#334155'};font-size:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <b>[Nv ${m.lv}] ${m.name}</b>
            <span style="color:#4ade80;font-size:11px">Abates: ${ms.kills}${ms.nextKills ? `/${ms.nextKills}` : ' (MÁX)'} · Bônus: +${Math.round((ms.bonusMul - 1) * 100)}%</span>
          </div>
          <div style="font-size:10px;opacity:.78;margin-top:2px">Drops: ${drops}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="justify-content:flex-end"><button id="bmclose" class="alt">Fechar</button></div>
  </div>`;
  bestiaryModalEl.hidden = false;
  bestiaryModalEl.querySelector('#bmclose').onclick = () => { bestiaryModalEl.hidden = true; };
}

// ---------- #6 Masmorra de Raide Instanciada: Cripta do Eclipse ----------
function spawnCryptStage(idx) {
  const st = cryptStageByIndex(idx);
  if (!st) return;
  endgameState.crypt.stage = idx;
  endgameState.crypt.mobs = [];
  const baseX = player.x, baseZ = player.z;
  for (let i = 0; i < st.count; i++) {
    const ang = (i / Math.max(1, st.count)) * Math.PI * 2;
    const rad = st.count === 1 ? 16 : 14;
    const e = spawnEnemy(st.species, { x: baseX + Math.cos(ang) * rad, z: baseZ + Math.sin(ang) * rad });
    if (!e) continue;
    const base = MMO_MOBS[st.species] || MMO_MOBS.orc;
    e.hp = e.maxHp = Math.round(base.hp * st.hpMul);
    e.dmg = Math.round(base.dmg * st.dmgMul);
    e.mobLevel = Math.min(55, base.lv + 8);
    e.mmoName = st.count === 1 ? st.bossName : `${st.bossName} #${i + 1}`;
    e.mmoSpecies = st.species;
    e.raidGroupMob = true;
    if (st.stage === 3) { e.raidGroupBoss = true; e.worldBoss = true; e.huge = true; battle.boss = e; }
    endgameState.crypt.mobs.push(e);
  }
  sound.roar?.(V(baseX, groundY(baseX, baseZ), baseZ));
  banner(`🩸 Cripta do Eclipse — ${st.name}!`, 3.5);
}

export function enterEclipseCrypt() {
  if (endgameState.crypt.on) return false;
  endgameState.crypt.on = true;
  endgameState.crypt.returnPos = { x: player.x, z: player.z };
  spawnCryptStage(0);
  return true;
}

export function leaveEclipseCrypt(won = false) {
  if (!endgameState.crypt.on) return;
  for (const e of endgameState.crypt.mobs) {
    if (e.alive) { e.alive = false; e.gone = true; scene.remove(e.g); }
  }
  endgameState.crypt.mobs = [];
  endgameState.crypt.on = false;
  if (won) {
    grantEclipseRaidLoot();
    dropRandomGem(1.0);
    meta.crystals = (meta.crystals || 0) + 40;
    saveMeta();
    updateCrystals?.();
    banner('🏆 CRIPTA DO ECLIPSE CONCLUÍDA! (+40 💎 + Peça do Eclipse!)', 4.8);
  }
}

// ---------- #7 Eventos Globais de Invasão (Generais de Vaelgor) ----------
export function startValdoriaInvasion() {
  if (endgameState.invasion?.active) return false;
  const gen = INVASION_GENERALS[Math.floor(Math.random() * INVASION_GENERALS.length)];
  const e = spawnEnemy(gen.species, { x: gen.x, z: gen.z });
  if (!e) return false;
  e.hp = e.maxHp = gen.hp;
  e.dmg = gen.dmg;
  e.mobLevel = gen.lv;
  e.mmoName = gen.name;
  e.mmoSpecies = gen.species;
  e.worldBoss = true;
  e.huge = true;
  e.g.scale.multiplyScalar(2.1);
  e.height *= 2.1;
  e.radius *= 1.8;
  endgameState.invasion = { general: gen, entity: e, active: true };
  sound.roar?.(e.pos);
  banner(`🔥 INVASÃO DE VALDÓRIA! ${gen.name} marcha aos portões!`, 4.5);
  return true;
}

export function getInvasionXpGoldMul() {
  return invasionBuffMultiplier(meta.invasionBuffUntil || 0, Date.now());
}

// ---------- #9 Mercado Dinâmico do Reino (15 min) ----------
export function openRelicMarketModal() {
  marketModalEl = ensureModal('marketov', 66);
  const stock = rotatingMarketStock(Date.now());
  const gold = meta.gold || 0;

  marketModalEl.innerHTML = `<div class="mmo-card" style="width:min(500px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <h2 style="margin:0;color:#fde68a">🛒 Mercador de Relíquias · Valdória</h2>
      <span style="font-size:12px;color:#facc15;font-weight:700">🪙 ${gold} ouro</span>
    </div>
    <p class="small" style="margin:0 0 10px">Estoque rotativo renovado a cada 15 minutos:</p>
    <div style="display:grid;gap:8px;margin-bottom:12px">
      ${stock.items.map(it => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;background:#0f172acc;border:1px solid #334155">
        <div>
          <b style="font-size:13px">${it.icon} ${it.name}</b>
          <div style="font-size:11px;opacity:.82">${it.desc}</div>
        </div>
        <button data-buy-mkt="${it.id}" ${gold < it.price ? 'disabled' : ''} style="padding:6px 10px;font-size:12px;white-space:nowrap">🪙 ${it.price}</button>
      </div>`).join('')}
    </div>
    <div class="row" style="justify-content:flex-end"><button id="mktclose" class="alt">Fechar</button></div>
  </div>`;
  marketModalEl.hidden = false;
  marketModalEl.querySelector('#mktclose').onclick = () => { marketModalEl.hidden = true; };
  marketModalEl.querySelectorAll('[data-buy-mkt]').forEach(b => {
    b.onclick = () => {
      const it = stock.items.find(x => x.id === b.dataset.buyMkt);
      if (!it || (meta.gold || 0) < it.price) return;
      meta.gold -= it.price;
      if (it.kind === 'gem') {
        meta.gems = meta.gems || {};
        meta.gems[it.gemId] = (meta.gems[it.gemId] || 0) + 1;
      } else if (it.kind === 'scroll') {
        meta.forgeProtectionScrolls = (meta.forgeProtectionScrolls || 0) + 1;
      } else if (it.kind === 'elixir') {
        stats.hp = stats.maxHp || 100;
        stats.mp = stats.maxMp || 100;
        endgameState.elixirT = 60;
      }
      saveMeta();
      sound.perk?.();
      toast(`🛒 Compra realizada!`, `${it.icon} ${it.name}`);
      openRelicMarketModal();
    };
  });
}

// ---------- NPCs 3D de Valdória (Baú Compartilhado + Mercador de Relíquias) ----------
export function buildEndgameTownNpcs() {
  if (townEndgameBuilt) return;
  townEndgameBuilt = true;
  registerTownNpc({
    id: 'account_vault',
    name: 'Baú do Reino (Conta)',
    role: 'Cofre entre os 4 Heróis',
    icon: '📦',
    x: -14, z: -12,
    eq: {
      armor: { tier: 3, color: '#1e293b', plate: '#334155', trim: '#facc15', rune: '#facc15', plus: 7 },
      cloak: { tier: 3, color: '#1e1b4b' }
    },
    beaconColor: [3.8, 3.0, 0.8],
    onInteract: () => openAccountVaultModal()
  });
  registerTownNpc({
    id: 'relic_merchant',
    name: 'Mercador de Relíquias',
    role: 'Gemas & Pergaminhos (15m)',
    icon: '🛒',
    x: 14, z: 10,
    eq: {
      armor: { tier: 3, color: '#2e1065', plate: '#4c1d95', trim: '#c084fc', rune: '#c084fc', plus: 7 },
      cloak: { tier: 3, color: '#3b0764' }
    },
    beaconColor: [2.8, 1.2, 4.4],
    onInteract: () => openRelicMarketModal()
  });
}

// ---------- #10 Barra Discreta de Stamina + Brilho de Contra-Ataque ----------
function ensureEndgameHud() {
  if (!staminaBarEl) {
    staminaBarEl = document.createElement('div');
    staminaBarEl.id = 'staminabar';
    staminaBarEl.style.cssText = 'position:fixed;left:50%;bottom:54px;transform:translateX(-50%);width:min(210px,46vw);height:4px;border-radius:3px;background:rgba(0,0,0,.65);border:1px solid #38bdf866;z-index:41;pointer-events:none;overflow:hidden;display:none';
    staminaBarEl.innerHTML = '<div class="st-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#0284c7,#38bdf8);transition:width .1s"></div>';
    document.body.appendChild(staminaBarEl);
  }
  if (!counterGlowEl) {
    counterGlowEl = document.createElement('div');
    counterGlowEl.id = 'counterglow';
    counterGlowEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:38;box-shadow:inset 0 0 42px rgba(74,222,128,.55);opacity:0;transition:opacity .12s';
    document.body.appendChild(counterGlowEl);
  }
}

export function updateEndgameSystems(dt) {
  if (!S.playing) {
    if (staminaBarEl) staminaBarEl.style.display = 'none';
    if (counterGlowEl) counterGlowEl.style.opacity = '0';
    return;
  }
  if (endgameState.ultCd > 0) endgameState.ultCd = Math.max(0, endgameState.ultCd - dt);
  if (endgameState.elixirT > 0) endgameState.elixirT = Math.max(0, endgameState.elixirT - dt);

  // #6 Progresso da Cripta do Eclipse (3 salas)
  if (endgameState.crypt.on) {
    const alive = endgameState.crypt.mobs.some(e => e.alive);
    if (!alive) {
      if (endgameState.crypt.stage < 2) {
        spawnCryptStage(endgameState.crypt.stage + 1);
      } else {
        leaveEclipseCrypt(true);
      }
    }
  }

  // #7 Evento Global de Invasão de Valdória
  if (S.mode === 'mmorpg') {
    if (endgameState.invasion?.active) {
      if (!endgameState.invasion.entity?.alive) {
        endgameState.invasion.active = false;
        meta.invasionBuffUntil = Date.now() + INVASION_CFG.buffDurS * 1000;
        meta.crystals = (meta.crystals || 0) + INVASION_CFG.rewardCrystals;
        meta.gold = (meta.gold || 0) + INVASION_CFG.rewardGold;
        saveMeta();
        updateCrystals?.();
        banner(`🏆 INVASÃO REPELIDA! Bênção do Reino (+20% XP/Ouro por 15 min) +${INVASION_CFG.rewardCrystals} 💎!`, 5.0);
      }
    } else {
      endgameState.invasionCd -= dt;
      if (endgameState.invasionCd <= 0) {
        endgameState.invasionCd = INVASION_CFG.intervalS;
        startValdoriaInvasion();
      }
    }
  }

  // #10 HUD discreto de Stamina + Brilho de Contra-Ataque
  hudAcc += dt;
  if (hudAcc >= 0.12) {
    hudAcc = 0;
    ensureEndgameHud();
    const pct = staminaBarPct(raidSys.stamina, DODGE_CFG.maxStamina);
    staminaBarEl.style.display = pct < 100 ? 'block' : 'none';
    staminaBarEl.firstElementChild.style.width = `${pct}%`;
    counterGlowEl.style.opacity = raidSys.counterWindowT > 0 ? '1' : '0';
  }
}
