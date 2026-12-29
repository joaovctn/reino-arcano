// Instância Castelo Rubro (v48.0 — Onda B #4):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { clearEnemies, enemies, spawnEnemy } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { dismount, wolf } from './mount.js';
import { dismountMmoMount } from './mmo_mounts.js';
import { leaveDungeon } from './dungeon.js';
import { resetLoot3D, spawnLootFountain } from './loot3d.js';
import { addXp, lvl } from '../meta/progress.js';
import { meta, saveMeta } from '../meta/talents.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { fire, glow } from '../fx/particles.js';
import { V } from '../core/util.js';
import { BLOOD_CASTLE, bloodCastleReward, clampBloodCastlePos, createBloodCastleState, insideBloodCastleBridge, stepBloodCastleState } from './blood_castle_calc.js';
import { onlineBlocks } from '../online/state.js';
import { levelPower } from '../meta/skill_tree.js';
import { offWorld } from '../meta/mmo_core.js';
// @imports-end
// Ponte de pedra suspensa sobre abismo vulcânico, cronômetro de 3 min, ondas densas,
// Portão de Obsidiana destrutível e Estátua de Cristal Arcano com Fonte de Loot 3D!

export const bloodCastle = {
  on: false,
  st: null,
  group: null,
  gateE: null,
  statueE: null,
  spawnAcc: 0,
  rewarded: false,
  savedPos: { x: 0, z: 14 },
  braziers: []
};

let hudEl = null; const hudTxt = ['', ''];

export function bloodCastleGround(x, z) {
  return bloodCastle.on && insideBloodCastleBridge(x, z) ? BLOOD_CASTLE.y : null;
}

function makeStaticTarget({ name, x, z, hp, radius, height, meshGroup, onBreak }) {
  const mats = [];
  meshGroup.traverse(o => { if (o.isMesh && o.material) mats.push(o.material); });
  meshGroup.position.set(x, BLOOD_CASTLE.y, z);
  scene.add(meshGroup);
  const e = {
    type: 'golem',
    mmoName: name,
    mobLevel: bloodCastle.st?.lv || 10,
    staticTarget: true,
    bcTarget: true,
    huge: true,
    alive: true,
    hp,
    maxHp: hp,
    dmg: 0,
    speed: 0,
    radius,
    height,
    points: 40,
    g: meshGroup,
    pos: meshGroup.position,
    mats,
    legs: [],
    arms: [],
    vel: V(),
    knock: V(),
    mv: V(),
    goal: V(x, BLOOD_CASTLE.y, z),
    state: 'idle',
    stun: 0,
    frozen: 0,
    chill: 0,
    mudT: 0,
    air: false,
    held: false,
    phase: 0,
    cdT: 99,
    swing: 0,
    hit: false,
    flash: 0,
    think: 99,
    slot: 0,
    strafe: 1,
    fear: 0,
    special: 99,
    summon: 99,
    enraged: false,
    onCustomKill: () => {
      e.gone = true;
      scene.remove(meshGroup);
      onBreak?.();
    }
  };
  enemies.push(e);
  return e;
}

function buildBridge() {
  clearBridge();
  const g = new THREE.Group();
  const y = BLOOD_CASTLE.y;
  const len = BLOOD_CASTLE.zMax - BLOOD_CASTLE.zMin;
  const midZ = (BLOOD_CASTLE.zMin + BLOOD_CASTLE.zMax) * 0.5;

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#242029', roughness: 0.85, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#47252d', roughness: 0.65, metalness: 0.4 });
  const lavaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.28, 0.12) });
  const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.0, 0.2) });

  // Deck da ponte gótica
  const deck = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.8, len), stoneMat);
  deck.position.set(0, y - 0.9, midZ);
  deck.receiveShadow = true;
  g.add(deck);

  // Tapete central carmesim de pedra rúnica
  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, len - 4), trimMat);
  runner.position.set(0, y + 0.04, midZ);
  runner.receiveShadow = true;
  g.add(runner);

  // Parapeitos laterais + pilares com braseiros flamejantes
  bloodCastle.braziers = [];
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.4, len), stoneMat);
    rail.position.set(s * 7.6, y + 0.7, midZ);
    g.add(rail);
    for (let z = 6; z <= 130; z += 18) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 1.3), stoneMat);
      pil.position.set(s * 7.7, y + 2.3, z);
      g.add(pil);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), emberMat);
      flame.position.set(s * 7.7, y + 4.95, z);
      g.add(flame);
      bloodCastle.braziers.push(flame);
    }
  }

  // Plataforma final do Altar da Estátua
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.6, 0.8, 12), trimMat);
  altar.position.set(0, y + 0.2, BLOOD_CASTLE.statueZ);
  g.add(altar);

  // Abismo de magma abaixo da ponte
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(160, 220).rotateX(-Math.PI / 2), lavaMat);
  abyss.position.set(0, y - 22, midZ);
  g.add(abyss);

  // Arco de entrada atrás do jogador
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8, 1.6), stoneMat);
    col.position.set(s * 6.5, y + 4, 0);
    g.add(col);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(15, 1.6, 1.8), trimMat);
  archTop.position.set(0, y + 8.4, 0);
  g.add(archTop);

  scene.add(g);
  bloodCastle.group = g;

  // Portão de Obsidiana destrutível (alvo real em z = 92)
  const gateG = new THREE.Group();
  const obsMat = new THREE.MeshStandardMaterial({ color: '#14121b', roughness: 0.45, metalness: 0.72 });
  const runeMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: new THREE.Color(1.4, 0.2, 0.15), roughness: 0.3 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(13.6, 6.8, 1.6), obsMat);
  slab.position.set(0, 3.4, 0);
  gateG.add(slab);
  for (const s of [-4.2, 0, 4.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.8, 1.85), runeMat);
    bar.position.set(s, 3.2, 0);
    gateG.add(bar);
  }
  bloodCastle.gateE = makeStaticTarget({
    name: '🚪 Portão de Obsidiana',
    x: 0,
    z: BLOOD_CASTLE.gateZ,
    hp: bloodCastle.st.gateMaxHp,
    radius: 5.5,
    height: 6.8,
    meshGroup: gateG,
    onBreak: () => {
      if (!bloodCastle.st) return;
      bloodCastle.st.gateHp = 0;
      shockRing(V(0, y + 1, BLOOD_CASTLE.gateZ), [3.8, 0.7, 0.3], 1.5, 14, 1.0, 0.4);
      sound.boom?.(V(0, y + 1, BLOOD_CASTLE.gateZ));
      banner('💥 Portão de Obsidiana destruído! Quebre a Estátua de Cristal no altar!', 3.6);
      if (bloodCastle.statueE?.alive) battle.boss = bloodCastle.statueE;
    }
  });

  // Estátua de Cristal Arcano no altar final (z = 124)
  const stG = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.6, 8), stoneMat);
  ped.position.set(0, 0.8, 0);
  stG.add(ped);
  const cryMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: new THREE.Color(0.5, 1.8, 3.2), metalness: 0.3, roughness: 0.15 });
  const cry = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), cryMat);
  cry.position.set(0, 3.3, 0);
  cry.scale.set(0.85, 1.45, 0.85);
  stG.add(cry);
  stG.userData.crystal = cry;
  bloodCastle.statueE = makeStaticTarget({
    name: '💎 Estátua de Cristal Arcano',
    x: 0,
    z: BLOOD_CASTLE.statueZ,
    hp: bloodCastle.st.statueMaxHp,
    radius: 2.8,
    height: 5.0,
    meshGroup: stG,
    onBreak: () => {
      if (!bloodCastle.st) return;
      bloodCastle.st.statueHp = 0;
    }
  });
}

function clearBridge() {
  if (bloodCastle.group) {
    scene.remove(bloodCastle.group);
    bloodCastle.group.traverse(o => {
      o.geometry?.dispose?.();
      if (o.material && !Array.isArray(o.material)) o.material.dispose?.();
    });
    bloodCastle.group = null;
  }
  bloodCastle.gateE = null;
  bloodCastle.statueE = null;
  bloodCastle.braziers = [];
}

function ensureHud() {
  if (hudEl) return hudEl;
  hudEl = document.createElement('div');
  hudEl.id = 'bchud';
  hudEl.hidden = true;
  hudEl.style.cssText = 'position:fixed;bottom:148px;left:50%;transform:translateX(-50%);z-index:26;background:linear-gradient(180deg,#2a0b12ee,#110509f2);border:1px solid #ef4444aa;border-radius:10px;padding:6px 12px;color:#fde8e8;font:600 12px system-ui;display:flex;align-items:center;gap:10px;box-shadow:0 4px 18px #000b;max-width:92vw;pointer-events:auto';
  document.body.appendChild(hudEl);
  return hudEl;
}

function renderHud() {
  const h = ensureHud();
  if (!bloodCastle.on || !bloodCastle.st) { h.hidden = true; return; }
  const st = bloodCastle.st;
  const mm = Math.floor(st.timeLeft / 60);
  const ss = String(Math.floor(st.timeLeft % 60)).padStart(2, '0');
  const obj = st.stage === 'bridge'
    ? `Derrote ${st.waveKills}/${st.waveTarget} defensores na ponte`
    : st.stage === 'gate'
      ? `Destrua o Portão de Obsidiana (${Math.ceil(st.gateHp)} HP)`
      : st.stage === 'statue'
        ? `Quebre a Estátua de Cristal (${Math.ceil(st.statueHp)} HP)`
        : st.stage === 'won'
          ? '🏆 VITÓRIA! Pegue o tesouro na fonte!'
          : '💀 Tempo esgotado!';
  h.hidden = false;
  if (!h.firstChild) { // monta uma vez só: refeito a cada quadro, o botão sumia debaixo do dedo e o toque nunca valia
    h.innerHTML = '<span style="color:#f87171;font-weight:800"></span><span></span><button id="bcexit" class="alt" style="padding:3px 8px;font-size:11px;min-height:24px">🚪 Sair</button>';
    h.querySelector('#bcexit').onclick = () => leaveBloodCastle(false);
  }
  const title = `🩸 Castelo Rubro · ${mm}:${ss}`;
  if (hudTxt[0] !== title) h.children[0].textContent = hudTxt[0] = title;
  if (hudTxt[1] !== obj) h.children[1].textContent = hudTxt[1] = obj;
}

function spawnBridgeMob(z) {
  const lv = bloodCastle.st?.lv || 10;
  const pool = lv >= 26 ? ['cursed_knight', 'abyss_demon', 'gargoyle'] : lv >= 14 ? ['skeleton', 'cursed_knight', 'orc'] : ['skeleton', 'goblin', 'orc'];
  const sp = pool[Math.floor(Math.random() * pool.length)];
  const x = (Math.random() - 0.5) * 10.5;
  const e = spawnEnemy(sp, { x, z });
  if (!e) return null;
  e.hp = e.maxHp = Math.round((45 + lv * 14) * levelPower(lv));
  e.dmg = Math.round(7 + lv * 0.8);
  e.mobLevel = lv;
  e.bcDefender = true;
  e.onCustomKill = () => {
    if (bloodCastle.st) bloodCastle.st.waveKills++;
  };
  return e;
}

export function enterBloodCastle() {
  if (onlineBlocks('Castelo Rubro')) return false;
  if (!S.playing) {
    toast('🩸 Castelo Rubro', 'Entre no mundo primeiro para desafiar a ponte!');
    return false;
  }
  if (bloodCastle.on) return true;
  dismount();
  dismountMmoMount();
  if (wolf.on) { wolf.on = false; if (wolf.g) wolf.g.visible = false; player.ride = 0; }
  leaveDungeon();
  bloodCastle.savedPos = { x: player.x, z: player.z };
  bloodCastle.st = createBloodCastleState(lvl.level || 10);
  bloodCastle.on = true; offWorld.on = true;
  bloodCastle.rewarded = false;
  bloodCastle.spawnAcc = 0;

  clearEnemies();
  resetLoot3D();
  buildBridge();

  player.x = 0;
  player.z = 8;
  player.yaw = Math.PI; // olha para +Z (ao longo da ponte até o portão e altar)
  player.jump = 0;
  player.vy = 0;
  player.mx = 0;
  player.mz = 0;

  // Primeira onda imediata na ponte
  for (let i = 0; i < 6; i++) spawnBridgeMob(28 + i * 9);

  sound.roar?.(V(0, BLOOD_CASTLE.y, 40));
  banner('🩸 CASTELO RUBRO (3 min) · Atravesse a ponte, derrube o Portão e quebre o Cristal!', 4.2);
  renderHud();
  return true;
}

export function leaveBloodCastle(silent = false) {
  if (!bloodCastle.on) return;
  bloodCastle.on = false; offWorld.on = false;
  bloodCastle.st = null;
  clearEnemies();
  clearBridge();
  if (battle.boss?.bcTarget) battle.boss = null;
  if (hudEl) hudEl.hidden = true;
  player.x = bloodCastle.savedPos?.x ?? 0;
  player.z = bloodCastle.savedPos?.z ?? 14;
  player.yaw = 0;
  player.jump = 0;
  player.vy = 0;
  if (!silent) {
    sound.blink?.();
    banner('🏰 Retornando à Zona Segura de Valdória!', 2.6);
  }
}

export function updateBloodCastle(dt, now) {
  if (!bloodCastle.on || !bloodCastle.st) return;
  if (!S.playing) { leaveBloodCastle(true); return; }

  const st = bloodCastle.st;
  // Mantém jogador e mobs dentro da ponte
  const gateAlive = !!(bloodCastle.gateE && bloodCastle.gateE.alive);
  clampBloodCastlePos(player, gateAlive);
  for (const e of enemies) if (e.alive && !e.bcTarget) clampBloodCastlePos(e.pos, gateAlive); // o empurrão jogava o defensor para fora da ponte

  // Sincroniza HP real dos alvos 3D com a máquina de estados
  st.gateHp = bloodCastle.gateE?.alive ? bloodCastle.gateE.hp : 0;
  st.statueHp = bloodCastle.statueE?.alive ? bloodCastle.statueE.hp : 0;

  if (st.stage === 'gate' && bloodCastle.gateE?.alive) battle.boss = bloodCastle.gateE;
  if (st.stage === 'statue' && bloodCastle.statueE?.alive) battle.boss = bloodCastle.statueE;

  // Animação dos braseiros e do cristal do altar
  for (let i = 0; i < bloodCastle.braziers.length; i++) {
    const f = bloodCastle.braziers[i];
    f.rotation.y = now * 0.002 + i;
    f.scale.setScalar(0.88 + Math.sin(now * 0.007 + i) * 0.14);
  }
  if (bloodCastle.statueE?.alive && bloodCastle.statueE.g.userData.crystal) {
    const c = bloodCastle.statueE.g.userData.crystal;
    c.rotation.y = now * 0.0018;
    c.position.y = 3.3 + Math.sin(now * 0.004) * 0.25;
  }

  // Spawna reforços enquanto luta na ponte ou diante do portão
  bloodCastle.spawnAcc += dt;
  if (bloodCastle.spawnAcc >= 2.2 && (st.stage === 'bridge' || st.stage === 'gate')) {
    bloodCastle.spawnAcc = 0;
    const defenders = enemies.filter(e => e.alive && e.bcDefender).length;
    if (defenders < 8) {
      const z = st.stage === 'bridge' ? 34 + Math.random() * 48 : 74 + Math.random() * 14;
      spawnBridgeMob(z);
    }
  }

  const prevStage = st.stage;
  stepBloodCastleState(st, dt);

  if (prevStage === 'bridge' && st.stage === 'gate') {
    banner('🚪 Defensores derrotados! Destrua o Portão de Obsidiana!', 3.2);
    sound.roar?.(V(0, BLOOD_CASTLE.y, BLOOD_CASTLE.gateZ));
  }

  // Vitória: dispara Fonte de Loot 3D + recompensas garantidas!
  if (st.stage === 'won' && !bloodCastle.rewarded) {
    bloodCastle.rewarded = true;
    for (const e of enemies) if (e.alive && !e.bcTarget) { e.alive = false; e.gone = true; scene.remove(e.g); } // venceu: quem sobrou some, senão matava o herói durante a festa
    const rw = bloodCastleReward(st.lv);
    meta.gold = (meta.gold || 0) + rw.gold;
    meta.jewels ??= { bless: 0, soul: 0 };
    meta.jewels.bless = (meta.jewels.bless || 0) + rw.bless;
    meta.jewels.soul = (meta.jewels.soul || 0) + rw.soul;
    saveMeta();
    addXp(rw.xp);
    spawnLootFountain(0, BLOOD_CASTLE.statueZ - 4, st.lv, rw.gearCount);
    shockRing(V(0, BLOOD_CASTLE.y + 1, BLOOD_CASTLE.statueZ), [4.2, 3.2, 0.8], 1.8, 16, 1.2, 0.45);
    for (let i = 0; i < 24; i++) {
      glow.add((Math.random() - 0.5) * 6, BLOOD_CASTLE.y + 1.5, BLOOD_CASTLE.statueZ - 2 + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, 4 + Math.random() * 6, (Math.random() - 0.5) * 4, 1.2, 0.4, 0.08, [4.5, 3.4, 0.8], [1, 0.5, 0.1], 1, 0, 0);
    }
    fire(V(0, BLOOD_CASTLE.y + 1, BLOOD_CASTLE.statueZ), 14, 3, 4, 4, 1);
    sound.levelUp?.();
    banner(`🏆 CASTELO RUBRO CONCLUÍDO! +${rw.gold} 🪙 · +${rw.xp} XP · +${rw.bless} 🔷 · +${rw.soul} 🟣!`, 5.5);
  }

  if (prevStage !== 'lost' && st.stage === 'lost') {
    banner('💀 O tempo do Castelo Rubro acabou! Voltando a Valdória...', 3.5);
  }

  renderHud();

  if ((st.stage === 'won' || st.stage === 'lost') && st.endTimer <= 0) {
    leaveBloodCastle(false);
  }
}
