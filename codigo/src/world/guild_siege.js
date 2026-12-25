// Guildas com Brasão 3D na Capa (CanvasTexture — SEM ASAS!), Estandarte no Chão
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from './buildings.js';
import { enemies, spawnEnemy } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { spawnLootFountain } from './loot3d.js';
import { bloodCastle } from './blood_castle.js';
import { dungeon } from './dungeon.js';
import { meta, saveMeta } from '../meta/talents.js';
import { addXp, lvl } from '../meta/progress.js';
import { gearLook } from '../meta/gear.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { GUILD_COLORS, GUILD_CRESTS, SIEGE_CFG, createGuildCalc, createSiegeState, donateGuildCalc, guildPassives, guildXpNeed, stepSiegeState } from '../meta/guild_calc.js';
import { onlineBlocks } from '../online/state.js';
import { levelPower } from '../meta/skill_tree.js';
// @imports-end
// e Cerco ao Castelo Real (v49.0 — Onda C #8).

const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const capeTexCache = new Map();
let guildBannerMesh = null;
let modalEl = null;
let siegeHudEl = null;

export const castleSiege = {
  on: false,
  st: null,
  group: null,
  outerGate: null,
  innerGate: null,
  crownRing: null,
  spawnAcc: 0,
  rewarded: false
};

export function getGuild() {
  return meta.guild || null;
}

export function getGuildPassives() {
  return meta.guild ? guildPassives(meta.guild.level || 1) : { xpMul: 1, goldMul: 1, dropBonus: 0 };
}

// Gera CanvasTexture nítida com o Brasão da Guilda para pintar direto na Capa 3D do herói!
export function makeGuildCapeTexture(guild) {
  if (!guild) return null;
  const key = `${guild.crest}|${guild.color}|${guild.tag}`;
  if (capeTexCache.has(key)) return capeTexCache.get(key);
  if (typeof document === 'undefined') return null;

  const col = GUILD_COLORS.find(c => c.id === guild.color) || GUILD_COLORS[0];
  const crest = GUILD_CRESTS.find(c => c.id === guild.crest) || GUILD_CRESTS[0];
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');

  // Tecido escuro rico com textura sutil + borda metálica dourada
  const grd = ctx.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, col.hex);
  grd.addColorStop(1, '#0c0d14');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = col.accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 208, 208);

  // Escudo heráldico central
  ctx.fillStyle = '#0f121ce6';
  ctx.beginPath();
  ctx.moveTo(64, 52); ctx.lineTo(192, 52); ctx.lineTo(192, 134);
  ctx.quadraticCurveTo(192, 186, 128, 208);
  ctx.quadraticCurveTo(64, 186, 64, 134);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = col.accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Emblema + TAG
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '68px serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(crest.icon, 128, 114);
  ctx.font = '900 28px system-ui';
  ctx.fillStyle = col.accent;
  ctx.fillText(`[${guild.tag}]`, 128, 174);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  capeTexCache.set(key, tex);
  return tex;
}

export function applyGuildCapeCrest(wizardGroup, guild = meta.guild) {
  const cm = wizardGroup?.userData?.capeMat;
  if (!cm) return;
  if (!guild) {
    if (cm.map) { cm.map = null; cm.needsUpdate = true; }
    return;
  }
  const tex = makeGuildCapeTexture(guild);
  if (tex) {
    cm.map = tex;
    cm.color.set('#ffffff');
    cm.needsUpdate = true;
  }
}

export function plantGuildBanner() {
  if (!S.playing || !meta.guild) {
    toast('🏴 Guilda', 'Crie uma Guilda primeiro para plantar seu Estandarte 3D!');
    return false;
  }
  if (guildBannerMesh) {
    scene.remove(guildBannerMesh);
    guildBannerMesh.traverse(o => { o.geometry?.dispose?.(); });
    guildBannerMesh = null;
  }
  const col = GUILD_COLORS.find(c => c.id === meta.guild.color) || GUILD_COLORS[0];
  const tex = makeGuildCapeTexture(meta.guild);
  const g = new THREE.Group();
  const y = groundY(player.x, player.z);
  g.position.set(player.x, y, player.z);

  const poleM = new THREE.MeshStandardMaterial({ color: '#3b2d22', roughness: 0.7, metalness: 0.35 });
  const goldM = new THREE.MeshStandardMaterial({ color: col.accent, roughness: 0.25, metalness: 0.9 });
  const clothM = new THREE.MeshStandardMaterial({ map: tex, color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8), poleM);
  pole.position.y = 2.2; pole.castShadow = true; g.add(pole);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.1), goldM);
  bar.position.set(0, 4.15, 0); g.add(bar);
  const spear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 6), goldM);
  spear.position.set(0, 4.55, 0); g.add(spear);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.25), clothM);
  cloth.position.set(0, 3.0, 0.06); cloth.castShadow = true; g.add(cloth);
  g.userData.cloth = cloth;

  scene.add(g);
  guildBannerMesh = g;
  shockRing(V(player.x, y + 0.3, player.z), [3.8, 2.8, 0.8], 0.8, 6, 0.8, 0.3);
  sound.perk?.();
  banner(`🏴 Estandarte de [${meta.guild.tag}] ${meta.guild.name} erguido no campo!`, 3.2);
  return true;
}

function makeSiegeGate(name, x, z, hp, onBreak) {
  const y = groundY(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const stoneM = new THREE.MeshStandardMaterial({ color: '#2b2630', roughness: 0.78, metalness: 0.25 });
  const ironM = new THREE.MeshStandardMaterial({ color: '#451a1a', roughness: 0.4, metalness: 0.82, emissive: new THREE.Color(0.6, 0.1, 0.05) });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(12, 6.2, 1.8), ironM);
  slab.position.set(0, 3.1, 0); g.add(slab);
  for (const s of [-6.6, 6.6]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 8.5, 8), stoneM);
    tower.position.set(s, 4.25, 0); g.add(tower);
  }
  scene.add(g);
  const mats = [];
  g.traverse(o => { if (o.isMesh && o.material) mats.push(o.material); });
  const e = {
    type: 'golem', mmoName: name, mobLevel: castleSiege.st?.lv || 15, staticTarget: true, siegeTarget: true, huge: true,
    alive: true, hp, maxHp: hp, dmg: 0, speed: 0, radius: 5.2, height: 6.5, points: 60,
    g, pos: g.position, mats, legs: [], arms: [],
    vel: V(), knock: V(), mv: V(), goal: V(x, y, z), state: 'idle',
    stun: 0, frozen: 0, chill: 0, mudT: 0, air: false, held: false, phase: 0, cdT: 99, swing: 0, hit: false, flash: 0, think: 99, slot: 0, strafe: 1, fear: 0, special: 99, summon: 99, enraged: false,
    onCustomKill: () => { e.gone = true; scene.remove(g); onBreak?.(); }
  };
  enemies.push(e);
  return e;
}

function clearSiegeVisuals() {
  if (castleSiege.group) {
    scene.remove(castleSiege.group);
    castleSiege.group.traverse(o => { o.geometry?.dispose?.(); });
    castleSiege.group = null;
  }
  for (const e of [castleSiege.outerGate, castleSiege.innerGate]) {
    if (e?.alive) { e.alive = false; e.gone = true; scene.remove(e.g); }
  }
  castleSiege.outerGate = null;
  castleSiege.innerGate = null;
  castleSiege.crownRing = null;
  if (siegeHudEl) siegeHudEl.hidden = true;
}

function ensureSiegeHud() {
  if (siegeHudEl) return siegeHudEl;
  siegeHudEl = document.createElement('div');
  siegeHudEl.id = 'siegehud';
  siegeHudEl.hidden = true;
  siegeHudEl.style.cssText = 'position:fixed;bottom:148px;left:50%;transform:translateX(-50%);z-index:26;background:linear-gradient(180deg,#2b1c08ee,#120b03f2);border:1px solid #f59e0baa;border-radius:10px;padding:6px 12px;color:#fef3c7;font:600 12px system-ui;display:flex;align-items:center;gap:10px;box-shadow:0 4px 18px #000b;max-width:92vw;pointer-events:auto';
  document.body.appendChild(siegeHudEl);
  return siegeHudEl;
}

function renderSiegeHud() {
  const h = ensureSiegeHud();
  if (!castleSiege.on || !castleSiege.st) { h.hidden = true; return; }
  const st = castleSiege.st;
  const mm = Math.floor(st.timeLeft / 60);
  const ss = String(Math.floor(st.timeLeft % 60)).padStart(2, '0');
  const obj = st.stage === 'outer_gate'
    ? `Quebre o Portão Externo (${Math.ceil(st.outerHp)} HP)`
    : st.stage === 'inner_gate'
      ? `Quebre o Portão Interno (${Math.ceil(st.innerHp)} HP)`
      : st.stage === 'crown'
        ? `Canalize a Coroa do Trono (${st.crownProgress.toFixed(1)}/${st.crownGoal} s)`
        : '👑 CASTELO CONQUISTADO!';
  h.hidden = false;
  h.innerHTML = `<span style="color:#facc15;font-weight:800">🏰 Cerco ao Castelo · ${mm}:${ss}</span><span>${obj}</span><button id="siegeexit" class="alt" style="padding:3px 8px;font-size:11px;min-height:24px">🚪 Sair</button>`;
  h.querySelector('#siegeexit').onclick = () => stopCastleSiege(false);
}

export function startCastleSiege() {
  if (onlineBlocks('Cerco')) return false;
  if (!S.playing) { toast('🏰 Cerco ao Castelo', 'Entre no mundo primeiro!'); return false; }
  if (bloodCastle.on || dungeon.on) { toast('🏰 Cerco ao Castelo', 'Saia da instância atual antes do Cerco!'); return false; }
  if (!meta.guild) {
    meta.guild = createGuildCalc({ name: 'Guarda de Valdória', tag: 'VAL', crest: 'crown', color: 'crimson' });
    saveMeta(); gearLook();
  }
  clearSiegeVisuals();
  castleSiege.st = createSiegeState(lvl.level || 15);
  castleSiege.on = true;
  castleSiege.rewarded = false;
  castleSiege.spawnAcc = 0;

  const g = new THREE.Group();
  const cy = groundY(SIEGE_CFG.fortressX, SIEGE_CFG.crownZ);
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.3, 0.5), transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const crownRing = new THREE.Mesh(new THREE.RingGeometry(SIEGE_CFG.crownRadius - 0.55, SIEGE_CFG.crownRadius, 36).rotateX(-Math.PI / 2), ringM);
  crownRing.position.set(SIEGE_CFG.fortressX, cy + 0.25, SIEGE_CFG.crownZ);
  g.add(crownRing);
  const throne = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 2.2), new THREE.MeshStandardMaterial({ color: '#c89b3c', metalness: 0.9, roughness: 0.22 }));
  throne.position.set(SIEGE_CFG.fortressX, cy + 1.9, SIEGE_CFG.crownZ - 2.6);
  g.add(throne);
  scene.add(g);
  castleSiege.group = g;
  castleSiege.crownRing = crownRing;

  castleSiege.outerGate = makeSiegeGate('🛡️ Portão Externo da Fortaleza', SIEGE_CFG.fortressX, SIEGE_CFG.outerGateZ, castleSiege.st.outerHp, () => {
    if (!castleSiege.st) return;
    castleSiege.st.outerHp = 0;
    shockRing(V(0, groundY(0, SIEGE_CFG.outerGateZ) + 1, SIEGE_CFG.outerGateZ), [4, 2.2, 0.5], 1.5, 14, 1, 0.4);
    sound.boom?.(V(0, groundY(0, SIEGE_CFG.outerGateZ) + 1, SIEGE_CFG.outerGateZ));
    banner('💥 Portão Externo derrubado! Avance para o Portão Interno!', 3.4);
    if (castleSiege.innerGate?.alive) battle.boss = castleSiege.innerGate;
  });
  castleSiege.innerGate = makeSiegeGate('⚔️ Portão Interno do Trono', SIEGE_CFG.fortressX, SIEGE_CFG.innerGateZ, castleSiege.st.innerHp, () => {
    if (!castleSiege.st) return;
    castleSiege.st.innerHp = 0;
    shockRing(V(0, groundY(0, SIEGE_CFG.innerGateZ) + 1, SIEGE_CFG.innerGateZ), [4.5, 3.2, 0.6], 1.5, 14, 1, 0.4);
    sound.boom?.(V(0, groundY(0, SIEGE_CFG.innerGateZ) + 1, SIEGE_CFG.innerGateZ));
    banner('👑 Portão do Trono aberto! Fique no Círculo Dourado por 15 s para conquistar Valdória!', 4.2);
    battle.boss = null;
  });

  // Teleporta o jogador à frente da Fortaleza do Norte (olhando para -Z, rumo aos portões)
  player.x = 0; player.z = SIEGE_CFG.outerGateZ + 22; player.yaw = 0; player.jump = 0; player.vy = 0;
  battle.boss = castleSiege.outerGate;
  sound.roar?.(V(0, groundY(0, SIEGE_CFG.outerGateZ), SIEGE_CFG.outerGateZ));
  banner(`🏰 CERCO AO CASTELO REAL (4 min) · [${meta.guild.tag}] derrube os 2 portões e tome a Coroa!`, 4.4);
  renderSiegeHud();
  return true;
}

export function stopCastleSiege(silent = false) {
  if (!castleSiege.on) return;
  castleSiege.on = false;
  castleSiege.st = null;
  clearSiegeVisuals();
  if (battle.boss?.siegeTarget) battle.boss = null;
  if (!silent) banner('🏰 Cerco ao Castelo encerrado.', 2.2);
}

export function updateCastleSiege(dt, now) {
  if (guildBannerMesh?.userData?.cloth) {
    guildBannerMesh.userData.cloth.rotation.y = Math.sin(now * 0.0035) * 0.14;
  }
  if (!castleSiege.on || !castleSiege.st) return;
  if (!S.playing) { stopCastleSiege(true); return; }

  const st = castleSiege.st;
  st.outerHp = castleSiege.outerGate?.alive ? castleSiege.outerGate.hp : 0;
  st.innerHp = castleSiege.innerGate?.alive ? castleSiege.innerGate.hp : 0;

  // Defensores do castelo
  castleSiege.spawnAcc += dt;
  if (castleSiege.spawnAcc >= 4.2 && st.stage !== 'won' && st.stage !== 'lost') {
    castleSiege.spawnAcc = 0;
    const defenders = enemies.filter(e => e.alive && e.siegeDefender).length;
    if (defenders < 5) {
      const z = st.stage === 'outer_gate' ? SIEGE_CFG.outerGateZ + 5 : SIEGE_CFG.crownZ + 6;
      const e = spawnEnemy('cursed_knight', { x: (Math.random() - 0.5) * 14, z });
      if (e) { e.siegeDefender = true; e.mobLevel = st.lv; e.hp = e.maxHp = Math.round((75 + st.lv * 14) * levelPower(st.lv) * 1.4); }
    }
  }

  const insideCrown = distXZ(player, { x: SIEGE_CFG.fortressX, z: SIEGE_CFG.crownZ }) <= SIEGE_CFG.crownRadius;
  if (castleSiege.crownRing) {
    castleSiege.crownRing.rotation.z = now * 0.0015;
    if (st.stage === 'crown' && insideCrown && Math.random() < 0.45) {
      glow.add(player.x, groundY(player.x, player.z) + 0.5, player.z, 0, 3.2, 0, 0.7, 0.35, 0.06, [4.6, 3.4, 0.6], [1.2, 0.8, 0.1], 0.9, 0, 0);
    }
  }

  stepSiegeState(st, dt, insideCrown);
  renderSiegeHud();

  if (st.stage === 'won' && !castleSiege.rewarded) {
    castleSiege.rewarded = true;
    if (meta.guild) {
      meta.guild.lord = true;
      meta.guild.lastTaxDay = new Date().toISOString().slice(0, 10);
    }
    meta.gold = (meta.gold || 0) + SIEGE_CFG.dailyTaxGold;
    saveMeta();
    addXp(700 + st.lv * 55);
    spawnLootFountain(SIEGE_CFG.fortressX, SIEGE_CFG.crownZ, st.lv, 3);
    shockRing(V(SIEGE_CFG.fortressX, groundY(SIEGE_CFG.fortressX, SIEGE_CFG.crownZ) + 0.6, SIEGE_CFG.crownZ), [4.5, 3.6, 0.7], 2, 18, 1.2, 0.5);
    sound.levelUp?.();
    banner(`👑 VITÓRIA NO CERCO! [${meta.guild?.tag || 'VAL'}] agora é LORDE DE VALDÓRIA (+${SIEGE_CFG.dailyTaxGold} 🪙)!`, 5.5);
    setTimeout(() => stopCastleSiege(true), 6000);
  } else if (st.stage === 'lost') {
    banner('💀 O tempo do Cerco ao Castelo acabou! Defensores mantiveram a fortaleza.', 3.6);
    stopCastleSiege(true);
  }
}

export function openGuildModal() {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'guildov';
    modalEl.className = 'overlay';
    modalEl.hidden = true;
    document.body.appendChild(modalEl);
  }
  const g = meta.guild;
  const today = new Date().toISOString().slice(0, 10);

  if (!g) {
    modalEl.innerHTML = `<div class="mmo-card" style="width:min(540px,95vw);max-height:88vh;overflow:auto;text-align:left">
      <h2 style="margin:0 0 6px">🏰 Fundar Guilda & Brasão 3D</h2>
      <p class="small">Crie sua Guilda com brasão pintado em tempo real na sua Capa 3D (sem asas!), ganhe bônus passivos de XP/Ouro e lidere o Cerco ao Castelo Real!</p>
      <div style="display:grid;gap:8px;margin:10px 0">
        <label class="small">Nome da Guilda <input id="gname" maxlength="20" value="Ordem Arcana" style="width:100%;margin-top:3px"></label>
        <label class="small">Sigla [TAG] (2–4 letras) <input id="gtag" maxlength="4" value="ARC" style="width:100%;margin-top:3px;text-transform:uppercase"></label>
        <div>
          <span class="small">Brasão da Capa 3D:</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${GUILD_CRESTS.map((c, i) => `<button type="button" class="${i === 0 ? '' : 'alt'}" data-crest="${c.id}" style="padding:6px 10px">${c.icon} ${c.name}</button>`).join('')}</div>
        </div>
        <div>
          <span class="small">Cor do Estandarte:</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${GUILD_COLORS.map((c, i) => `<button type="button" class="${i === 0 ? '' : 'alt'}" data-gcol="${c.id}" style="padding:6px 10px;border-color:${c.accent}">${c.name}</button>`).join('')}</div>
        </div>
      </div>
      <div class="row" style="justify-content:space-between">
        <button id="gcreate">🏰 Fundar Guilda (Grátis)</button>
        <button id="gclose" class="alt">Fechar</button>
      </div>
    </div>`;
    let selCrest = 'lion', selCol = 'crimson';
    for (const b of modalEl.querySelectorAll('[data-crest]')) b.onclick = () => {
      selCrest = b.dataset.crest;
      modalEl.querySelectorAll('[data-crest]').forEach(x => { x.className = x === b ? '' : 'alt'; });
    };
    for (const b of modalEl.querySelectorAll('[data-gcol]')) b.onclick = () => {
      selCol = b.dataset.gcol;
      modalEl.querySelectorAll('[data-gcol]').forEach(x => { x.className = x === b ? '' : 'alt'; });
    };
    modalEl.querySelector('#gcreate').onclick = () => {
      meta.guild = createGuildCalc({
        name: modalEl.querySelector('#gname').value,
        tag: modalEl.querySelector('#gtag').value,
        crest: selCrest,
        color: selCol
      });
      saveMeta();
      gearLook();
      sound.levelUp?.();
      toast('🏰 Guilda Fundada!', `[${meta.guild.tag}] ${meta.guild.name} — Brasão aplicado na sua Capa 3D!`);
      openGuildModal();
    };
    modalEl.querySelector('#gclose').onclick = () => { modalEl.hidden = true; };
    modalEl.hidden = false;
    return;
  }

  const p = guildPassives(g.level || 1);
  const need = guildXpNeed(g.level || 1);
  const crest = GUILD_CRESTS.find(c => c.id === g.crest) || GUILD_CRESTS[0];
  const canTax = g.lord && g.lastTaxDay !== today;

  modalEl.innerHTML = `<div class="mmo-card" style="width:min(580px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">${crest.icon} [${esc(g.tag)}] ${esc(g.name)}</h2>
      <span class="gold">Nível ${g.level || 1} · ${g.lord ? '👑 Lorde de Valdória' : 'Guilda Ativa'}</span>
    </div>
    <p class="small" style="margin:6px 0">XP da Guilda: ${g.xp || 0} / ${need} · Bônus Passivos: <b>+${Math.round((p.xpMul - 1) * 100)}% XP</b> · <b>+${Math.round((p.goldMul - 1) * 100)}% Ouro</b> · <b>+${Math.round(p.dropBonus * 100)}% Drop</b></p>
    <p class="small" style="color:#facc15;margin-bottom:10px">✨ Seu brasão já está pintado na Capa 3D do herói!</p>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:10px">
      <button id="gdonate" class="alt">🪙 Doar 200 Ouro (+100 XP)</button>
      <button id="gbanner" class="alt">🏴 Plantar Estandarte 3D</button>
      <button id="gsiege">🏰 Iniciar Cerco ao Castelo (4 min)</button>
      ${g.lord ? `<button id="gtax" class="${canTax ? '' : 'alt'}" ${canTax ? '' : 'disabled'}>${canTax ? `👑 Coletar Imposto (+${SIEGE_CFG.dailyTaxGold} 🪙)` : '✅ Imposto diário coletado'}</button>` : ''}
    </div>
    <div class="row" style="justify-content:space-between">
      <button id="greset" class="alt">🎨 Alterar Brasão</button>
      <button id="gclose" class="alt">Fechar</button>
    </div>
  </div>`;

  modalEl.querySelector('#gdonate').onclick = () => {
    if ((meta.gold || 0) < 200) { toast('🪙 Ouro insuficiente', 'Precisa de 200 Ouro para doar à Guilda.'); return; }
    meta.gold -= 200;
    const res = donateGuildCalc(meta.guild, 200);
    meta.guild = res.guild;
    saveMeta();
    sound.perk?.();
    toast('🏰 Doação à Guilda', res.leveled ? `Guilda subiu para o Nível ${meta.guild.level}!` : `+${res.xpGain} XP da Guilda!`);
    openGuildModal();
  };
  modalEl.querySelector('#gbanner').onclick = () => { modalEl.hidden = true; plantGuildBanner(); };
  modalEl.querySelector('#gsiege').onclick = () => { modalEl.hidden = true; startCastleSiege(); };
  const taxBtn = modalEl.querySelector('#gtax');
  if (taxBtn) taxBtn.onclick = () => {
    if (!canTax) return;
    meta.guild.lastTaxDay = today;
    meta.gold = (meta.gold || 0) + SIEGE_CFG.dailyTaxGold;
    saveMeta();
    sound.pickup?.();
    toast('👑 Imposto Real', `+${SIEGE_CFG.dailyTaxGold} 🪙 coletados como Lorde de Valdória!`);
    openGuildModal();
  };
  modalEl.querySelector('#greset').onclick = () => { meta.guild = null; saveMeta(); gearLook(); openGuildModal(); };
  modalEl.querySelector('#gclose').onclick = () => { modalEl.hidden = true; };
  modalEl.hidden = false;
}
