// Runtime 3D & HUD das 10 Melhorias de Raide e Combate (v59.3):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player, stats } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from './buildings.js';
import { enemies } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { flatForward } from '../magic/spells.js';
import { shockRing } from '../fx/spellfx.js';
import { dust, sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
import { banner, esc, popNumber, updateCrystals } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { meta, saveMeta } from '../meta/talents.js';
import { lvl } from '../meta/progress.js';
import { mission } from '../meta/missions.js';
import { tracked } from '../ui/questlog.js';
import { registerTownNpc } from './town_npcs.js';
import { loadGlbAsset } from '../core/assets3d.js';
import { setRaidMusicLevel } from '../core/music.js';
import { sendPartyChat } from '../net/coop_social.js';
import { WORLD_BOSSES_MMO } from './mobs_mmo_calc.js';
import { VAELGOR_RAID } from './raid_boss_calc.js';
import { COUNTER_WINDOW, DODGE_CFG, GROUP_SUPPORT_CFG, REGION_GLB_PRELOAD, TAUNT_CFG, buildRaidRecruitMessage, canDodgeRoll, computeGuideTarget, eclipseSetBonus, formatRespawnTimer, musicMoodForPosition, nextUnownedEclipsePiece, raidBonusReward, rankedRaidBoard, recordRaidContribution, stepStamina } from './raid_systems_calc.js';
import { enterEclipseCrypt, startValdoriaInvasion } from './endgame_systems.js';
import { online } from '../online/state.js';
import { guideDodge } from '../online/guide.js';
import { startRoll } from '../player.js';
import { drape } from '../aim.js';
// @imports-end

export const raidSys = {
  stamina: DODGE_CFG.maxStamina,
  dodgeCd: 0,
  totemCd: 0,
  tauntCd: 0,
  counterWindowT: 0,
  reviveT: 0,
  reviveUsed: false,
  raidTrack: null, // { x, z, label }
  board: {},       // actorId -> { id, name, dmg, tanked, healed }
  boardBossName: '',
  totems: [],      // { g, pos, life, tick }
  preloadedRealms: new Set()
};

let dpsEl = null;
let boardModalEl = null;
let guideArrow = null;
let raidBoardBuilt = false;
let dpsTick = 0;

function activeHeroName() {
  return meta.heroName || meta.accountUser || 'Herói';
}

// #1 Provocação (Taunt) do Guerreiro Tanque
export function triggerWarriorTaunt(force = false) { // force: vem da Muralha do Escudo, que promete provocar SEMPRE (a recarga da provocação é maior que a dela)
  if (!S.playing || S.paused) return false;
  if (raidSys.tauntCd > 0 && !force) return false;
  raidSys.tauntCd = TAUNT_CFG.cdMs / 1000;
  const pos = V(player.x, groundY(player.x, player.z), player.z);
  shockRing(pos.clone().add(V(0, 0.4, 0)), [5.0, 3.6, 0.8], 0.9, TAUNT_CFG.radius, 0.7, 0.35);
  sound.roar?.(pos);
  let pulled = 0;
  for (const e of enemies) {
    if (!e.alive || distXZ(e.pos, pos) > TAUNT_CFG.radius) continue;
    e.tauntT = TAUNT_CFG.durS;
    e.aggroed = true;
    e.leashing = false;
    pulled++;
    popNumber(e.pos.clone().add(V(0, (e.height || 2) + 0.6, 0)), '🛡️ PROVOCADO!', '#fde047');
  }
  if (pulled > 0) {
    recordRaidContribution(raidSys.board, 'local', activeHeroName(), { tanked: pulled * 45 });
    banner(`🛡️ PROVOCAÇÃO! ${pulled} inimigo(s) focado(s) em você por 6s!`, 2.2);
  }
  return true;
}

// #2 Tabela de Contribuição de Raide (DPS / Tanque / Cura)
export function recordRaidDmg(dmg, boss) {
  if (!boss || !(boss.worldBoss || boss.raidGroupBoss) || dmg <= 0) return;
  const bName = boss.mmoName || boss.bossLabel || 'Chefe';
  if (raidSys.boardBossName !== bName) {
    raidSys.board = {};
    raidSys.boardBossName = bName;
  }
  recordRaidContribution(raidSys.board, 'local', activeHeroName(), { dmg: Math.round(dmg) });
}

export function recordRaidTank(dmg) {
  if (!battle.boss?.alive || !(battle.boss.worldBoss || battle.boss.raidGroupBoss) || dmg <= 0) return;
  recordRaidContribution(raidSys.board, 'local', activeHeroName(), { tanked: Math.round(dmg) });
}

export function recordRaidHeal(heal) {
  if (!battle.boss?.alive || !(battle.boss.worldBoss || battle.boss.raidGroupBoss) || heal <= 0) return;
  recordRaidContribution(raidSys.board, 'local', activeHeroName(), { healed: Math.round(heal) });
}

export function finalizeRaidBoard(bossName = '') {
  const ranked = rankedRaidBoard(raidSys.board);
  if (!ranked.length) return;
  const me = ranked.find(r => r.id === 'local') || ranked[0];
  const bonus = raidBonusReward(me.rank, me.isTopTank);
  meta.crystals = (meta.crystals || 0) + bonus.crystals;
  meta.gold = (meta.gold || 0) + bonus.gold;
  saveMeta();
  updateCrystals?.();
  toast(
    `🏆 Contribuição de Raide (#${me.rank})`,
    `${bossName || raidSys.boardBossName}: +${bonus.crystals} 💎 · +${bonus.gold} ouro${me.isTopTank ? ' · 🛡️ Melhor Tanque!' : ''}`
  );
  raidSys.board = {};
  raidSys.boardBossName = '';
}

function ensureDpsEl() {
  if (dpsEl) return dpsEl;
  dpsEl = document.createElement('div');
  dpsEl.id = 'raiddps';
  dpsEl.style.cssText = 'position:fixed;right:10px;top:172px;z-index:42;width:176px;padding:6px 8px;border-radius:8px;background:rgba(10,12,20,.82);border:1px solid #ef444488;color:#f8fafc;font:11px/1.3 system-ui;pointer-events:none;display:none';
  document.body.appendChild(dpsEl);
  return dpsEl;
}

// #3 Loot Exclusivo de Raide: Conjunto do Eclipse (Vaelgor)
export function grantEclipseRaidLoot() {
  meta.inv = meta.inv || [];
  const piece = nextUnownedEclipsePiece(meta.inv, meta.eq || {});
  meta.inv.push(piece);
  saveMeta();
  toast(`🩸 Loot Mítico de Raide!`, `${piece.icon} ${piece.name} (+${piece.plus}) guardado na mochila!`);
  return piece;
}

// #4 Janela de Contra-Ataque (+50% Dano por 2.2s ao esquivar)
export function triggerCounterWindow() {
  raidSys.counterWindowT = COUNTER_WINDOW.durS;
  popNumber(V(player.x, groundY(player.x, player.z) + 2.5, player.z), '⚡ CONTRA-ATAQUE! +50% Dano', '#4ade80');
}

export function getCounterDamageMul() {
  return raidSys.counterWindowT > 0 ? COUNTER_WINDOW.dmgMul : 1.0;
}

// #6 Seta Guia 3D no Chão + Rastreador de Boss
export function toggleTrackVaelgor() {
  if (raidSys.raidTrack) {
    raidSys.raidTrack = null;
    banner('🧭 Rastreamento de Vaelgor desativado.', 1.8);
    return false;
  }
  raidSys.raidTrack = { x: VAELGOR_RAID.x, z: VAELGOR_RAID.z, label: VAELGOR_RAID.shortName };
  banner(`🧭 Seta guia ativada para ${VAELGOR_RAID.locationName} (${VAELGOR_RAID.x}, ${VAELGOR_RAID.z})!`, 2.6);
  return true;
}

function ensureGuideArrow() {
  if (guideArrow) return guideArrow;
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#8a6a2c', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  // três riscos em V no chão, como marca de batedor: apontam o caminho sem parecer uma placa amarela
  for (let k = 0; k < 3; k++) { const w = .34 - k * .07, t = .075, z = .5 - k * .30, sh = new THREE.Shape([[0, 0], [w, -w * .8], [w, -w * .8 - t * 1.6], [0, -t * 1.6], [-w, -w * .8 - t * 1.6], [-w, -w * .8]].map(([a, b]) => new THREE.Vector2(a, b))); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2).translate(0, 0, z), mat.clone()); m.userData.k = 1 - k * .3; g.add(m); }
  g.visible = false;
  scene.add(g);
  guideArrow = { g, mat };
  return guideArrow;
}

// #7 Esquiva / Rolamento com Invulnerabilidade (i-frames) e Stamina
export function triggerDodgeRoll() {
  if (!S.playing || S.paused || online.dead) return false;
  if (!canDodgeRoll({ stamina: raidSys.stamina, cd: raidSys.dodgeCd })) {
    return false;
  }
  guideDodge(); raidSys.stamina = Math.max(0, raidSys.stamina - DODGE_CFG.staminaCost);
  raidSys.dodgeCd = DODGE_CFG.cdS;
  player.invuln = Math.max(player.invuln || 0, DODGE_CFG.iframeS);
  const w = player.wish, wl = w ? Math.hypot(w.x, w.z) : 1, f = w ? { x: w.x / wl, z: w.z / wl } : flatForward(); startRoll(f.x, f.z);
  player.mx = f.x * DODGE_CFG.impulse;
  player.mz = f.z * DODGE_CFG.impulse;
  const pos = V(player.x, groundY(player.x, player.z), player.z);
  dust(pos, 12, 2.2, 3.5);
  sound.dodge?.(); if (online.on) online.act('Act', 'dodge', []);
  popNumber(pos.clone().add(V(0, 2.1, 0)), '💨 ROLAMENTO!', '#7dd3fc');
  return true;
}

// #8 Totem de Cura em Grupo + Ressurreição em Combate (Segunda Chance)
export function castHealingTotem() {
  if (!S.playing || S.paused) return false;
  if (raidSys.totemCd > 0) {
    banner(`🌿 Totem de Cura em recarga (${Math.ceil(raidSys.totemCd)}s)`, 1.4);
    return false;
  }
  raidSys.totemCd = GROUP_SUPPORT_CFG.totemCdS;
  const x = player.x, z = player.z, y = groundY(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 1.9, 6),
    new THREE.MeshStandardMaterial({ color: '#14532d', emissive: '#22c55e', emissiveIntensity: 0.65 })
  );
  pole.position.y = 0.95;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(GROUP_SUPPORT_CFG.totemRadius - 0.25, GROUP_SUPPORT_CFG.totemRadius, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.position.y = 0.14;
  g.add(pole, ring);
  scene.add(g);
  raidSys.totems.push({ g, pos: V(x, y, z), life: GROUP_SUPPORT_CFG.totemDurS, tick: 0 });
  sound.perk?.();
  banner('🌿 Totem de Cura erguido! Cura o grupo por 8 s', 2.4);
  return true;
}

export function tryCombatRevive() {
  // Segunda Chance em Raide/Chefe: uma vez por combate, revive o herói com 55% HP após clarão dourado
  if (!battle.boss?.alive || raidSys.reviveUsed) return false;
  raidSys.reviveUsed = true;
  stats.hp = Math.max(1, Math.round((stats.maxHp || 100) * GROUP_SUPPORT_CFG.reviveHpPct));
  player.invuln = 2.5;
  const pos = V(player.x, groundY(player.x, player.z), player.z);
  shockRing(pos.clone().add(V(0, 0.5, 0)), [5.5, 4.5, 1.2], 0.8, 9.0, 0.8, 0.4);
  sparks(pos.clone().add(V(0, 1.4, 0)), 24, [5.5, 4.5, 1.5], 9);
  sound.perk?.();
  banner('✨ RESSURREIÇÃO DE COMBATE! Erguido com 55% de Vida!', 3.2);
  return true;
}

// #9 Pré-carregamento Inteligente de GLBs por Região
export function preloadRegionGlbs(realmId = 'valdoria') {
  if (raidSys.preloadedRealms.has(realmId)) return;
  raidSys.preloadedRealms.add(realmId);
  const list = REGION_GLB_PRELOAD[realmId] || [];
  list.forEach((assetId, idx) => {
    setTimeout(() => { try { loadGlbAsset?.(assetId); } catch {} }, idx * 160);
  });
}

// #10 Mural de Raides e Quadro de Grupo na Vila de Valdória
export function buildRaidBoardNpc() {
  if (raidBoardBuilt) return;
  raidBoardBuilt = true;
  registerTownNpc({
    id: 'raid_board',
    name: 'Mural de Raides',
    role: 'Vaelgor & Chefes de Mundo',
    icon: '☠️',
    x: 14, z: -12,
    eq: {
      armor: { tier: 4, color: '#2a0b12', plate: '#450a0a', trim: '#ef4444', rune: '#ef4444', plus: 9 },
      helm: { tier: 2, color: '#2a0b12', plate: '#450a0a', trim: '#fca5a5', rune: '#ef4444' },
      cloak: { tier: 4, color: '#450a0a' },
      staff: { tier: 4, trim: '#ef4444', rune: '#ef4444', plus: 9 }
    },
    beaconColor: [4.6, 0.7, 0.7],
    onInteract: () => openRaidBoardModal()
  });
}

export function openRaidBoardModal(respawnMap = {}) {
  if (!boardModalEl) {
    boardModalEl = document.createElement('div');
    boardModalEl.id = 'raidboardov';
    boardModalEl.className = 'overlay';
    boardModalEl.style.zIndex = '64';
    boardModalEl.hidden = true;
    document.body.appendChild(boardModalEl);
  }
  const setInfo = eclipseSetBonus(meta.eq || {});
  const tracking = Boolean(raidSys.raidTrack);
  const vaelgorTimer = formatRespawnTimer(respawnMap.vaelgor || 0);

  boardModalEl.innerHTML = `<div class="mmo-card" style="width:min(520px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
      <h2 style="margin:0;color:#fca5a5">☠️ Mural de Raides · Valdória</h2>
      <span style="font-size:11px;color:#fde68a">Conjunto Eclipse: <b>${setInfo.pieces}/4</b></span>
    </div>
    <div style="background:linear-gradient(160deg,#2a0b12ee,#0f172aee);border:1.5px solid #ef4444aa;border-radius:10px;padding:10px;margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <b style="color:#fca5a5">☠️ [RAIDE · Nv ${VAELGOR_RAID.lv}] ${VAELGOR_RAID.name}</b>
        <span style="font-size:11px;padding:2px 6px;border-radius:4px;background:#0008;color:${vaelgorTimer === 'DISPONÍVEL' ? '#4ade80' : '#fbbf24'}">${vaelgorTimer}</span>
      </div>
      <div style="font-size:11px;color:#fde68a;margin-top:3px">📍 ${VAELGOR_RAID.locationName} (${VAELGOR_RAID.x}, ${VAELGOR_RAID.z}) · Recomendado: Grupo de 3+ heróis</div>
      <div style="font-size:11px;opacity:.88;margin-top:4px">Recompensa: <b>+${VAELGOR_RAID.crystals} 💎</b>, <b>+${VAELGOR_RAID.gold} ouro</b> e <b>1 peça garantida do Conjunto Mítico do Eclipse</b>!</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <button id="rbtrack" style="padding:6px 10px;font-size:12px">${tracking ? '🧭 Parar Rastreamento' : '🧭 Rastrear Vaelgor (Seta 3D)'}</button>
        <button id="rbrecruit" class="alt" style="padding:6px 10px;font-size:12px">📣 Recrutar para Raide</button>
        <button id="rbcrypt" class="alt" style="padding:6px 10px;font-size:12px">🩸 Cripta do Eclipse (3 Salas)</button>
        <button id="rbinv" class="alt" style="padding:6px 10px;font-size:12px">🔥 Invasão de Valdória</button>
      </div>
    </div>
    <div style="font-size:12px;font-weight:700;color:#fde68a;margin-bottom:6px">👑 Chefes de Mundo:</div>
    <div style="display:grid;gap:6px;margin-bottom:10px">
      ${WORLD_BOSSES_MMO.map(b => {
        const st = formatRespawnTimer(respawnMap[b.id] || 0);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 9px;border-radius:8px;background:#0f172acc;border:1px solid #334155;font-size:12px">
          <span><b>[Nv ${b.lv}]</b> ${b.name} <small style="opacity:.7">(${b.realm})</small></span>
          <span style="color:${st === 'DISPONÍVEL' ? '#4ade80' : '#fbbf24'};font-weight:700;font-size:11px">${st}</span>
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="justify-content:flex-end">
      <button id="rbclose" class="alt">Fechar</button>
    </div>
  </div>`;

  boardModalEl.hidden = false;
  boardModalEl.querySelector('#rbclose').onclick = () => { boardModalEl.hidden = true; };
  boardModalEl.querySelector('#rbcrypt').onclick = () => { boardModalEl.hidden = true; enterEclipseCrypt(); };
  boardModalEl.querySelector('#rbinv').onclick = () => { boardModalEl.hidden = true; startValdoriaInvasion(); };
  boardModalEl.querySelector('#rbtrack').onclick = () => {
    toggleTrackVaelgor();
    boardModalEl.hidden = true;
  };
  boardModalEl.querySelector('#rbrecruit').onclick = () => {
    const msg = buildRaidRecruitMessage({
      bossName: VAELGOR_RAID.name,
      locationName: VAELGOR_RAID.locationName,
      heroName: activeHeroName(),
      lv: lvl.level || 1
    });
    try { sendPartyChat?.(msg); } catch {}
    banner(msg, 3.6);
    if (!raidSys.raidTrack) toggleTrackVaelgor();
    boardModalEl.hidden = true;
  };
}

export function updateRaidSystems(dt) {
  if (!S.playing) {
    if (dpsEl) dpsEl.style.display = 'none';
    if (guideArrow) guideArrow.g.visible = false;
    setRaidMusicLevel?.(0);
    return;
  }

  // Cooldowns & Stamina
  raidSys.stamina = stepStamina(raidSys.stamina, dt);
  if (raidSys.dodgeCd > 0) raidSys.dodgeCd = Math.max(0, raidSys.dodgeCd - dt);
  if (raidSys.totemCd > 0) raidSys.totemCd = Math.max(0, raidSys.totemCd - dt);
  if (raidSys.tauntCd > 0) raidSys.tauntCd = Math.max(0, raidSys.tauntCd - dt);
  if (raidSys.counterWindowT > 0) raidSys.counterWindowT = Math.max(0, raidSys.counterWindowT - dt);
  if (!battle.boss?.alive) raidSys.reviveUsed = false;

  // #6 Seta Guia 3D no Chão
  const arrow = ensureGuideArrow();
  const goal = computeGuideTarget({
    raidTrack: raidSys.raidTrack,
    missionMarker: mission?.marker || null,
    tracked: tracked?.() || null,
    playerPos: player
  });
  if (goal && !S.dungeon && Math.hypot(goal.x - player.x, goal.z - player.z) > 14) { // perto do destino a seta não ajuda
    const f = flatForward(), ahead = (Math.sin(Math.atan2(goal.x - player.x, goal.z - player.z)) * f.x + Math.cos(Math.atan2(goal.x - player.x, goal.z - player.z)) * f.z + 1) / 2, reach = 1 + ahead * 1.6; // atrás de você ela ficava colada na câmera e enchia a tela
    arrow.g.visible = true; arrow.g.scale.setScalar(.5 + ahead * .35); for (const m of arrow.g.children) m.material.opacity = m.userData.k * (.34 + .16 * Math.sin(performance.now() / 420 - m.userData.k * 5));
    for (const m of arrow.g.children) m.material.color.set(goal.color).multiplyScalar(.7);
    const ang = Math.atan2(goal.x - player.x, goal.z - player.z);
    const ax = player.x + Math.sin(ang) * reach;
    const az = player.z + Math.cos(ang) * reach;
    arrow.g.position.set(ax, groundY(ax, az) + 0.22, az);
    arrow.g.rotation.y = ang; drape(arrow.g, .14);
  } else {
    arrow.g.visible = false;
  }

  // #8 Totens de Cura ativos
  for (let i = raidSys.totems.length - 1; i >= 0; i--) {
    const t = raidSys.totems[i];
    t.life -= dt;
    t.tick += dt;
    t.g.children[1].rotation.z += dt * 1.4;
    if (t.tick >= GROUP_SUPPORT_CFG.tickS) {
      t.tick = 0;
      if (distXZ(player, t.pos) <= GROUP_SUPPORT_CFG.totemRadius && stats.hp < (stats.maxHp || 100)) {
        const heal = GROUP_SUPPORT_CFG.healPerTick;
        stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
        recordRaidHeal(heal);
        popNumber(V(player.x, groundY(player.x, player.z) + 2.2, player.z), `+${heal} 🌿`, '#4ade80');
      }
    }
    if (t.life <= 0) {
      t.g.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); } });
      scene.remove(t.g);
      raidSys.totems.splice(i, 1);
    }
  }

  // #9 Trilha Dinâmica de Raide (Cicatriz de Obsidiana / Vaelgor)
  const mood = musicMoodForPosition({
    x: player.x,
    z: player.z,
    raidPos: VAELGOR_RAID,
    hasRaidBoss: Boolean(battle.boss?.alive && battle.boss.raidGroupBoss),
    hasWorldBoss: Boolean(battle.boss?.alive && battle.boss.worldBoss)
  });
  setRaidMusicLevel?.(mood === 'raid' ? 1 : 0);

  // #2 HUD compacto do Medidor de Contribuição de Raide (apenas durante Chefe de Mundo/Raide)
  dpsTick += dt;
  if (dpsTick >= 0.35) {
    dpsTick = 0;
    const el = ensureDpsEl();
    const showDps = !online.on && Boolean(battle.boss?.alive && (battle.boss.worldBoss || battle.boss.raidGroupBoss));
    if (!showDps) {
      el.style.display = 'none';
    } else {
      const ranked = rankedRaidBoard(raidSys.board).slice(0, 4);
      el.style.display = 'block';
      el.innerHTML = `<div style="font-weight:700;color:#fca5a5;margin-bottom:3px;border-bottom:1px solid #ef444455;padding-bottom:2px">⚔️ Raide · Contribuição</div>` +
        (ranked.length
          ? ranked.map(r => `<div style="display:flex;justify-content:space-between;gap:4px">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.isTopTank ? '🛡️' : '⚔️'} ${esc(r.name)}</span>
              <b style="color:#fde68a">${r.dmg} <small style="opacity:.75">(${r.pct}%)</small></b>
            </div>`).join('')
          : '<div style="opacity:.75">Ataque para pontuar...</div>');
    }
  }
}
