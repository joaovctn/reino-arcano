// Karma / Modo PK e 4 Guardas Reais 3D de Valdória (v49.0 — Onda C #9):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from './buildings.js';
import { damagePlayer } from '../player.js';
import { dungeon } from './dungeon.js';
import { bloodCastle } from './blood_castle.js';
import { meta, saveMeta } from '../meta/talents.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { ROYAL_GUARD_POSTS, applyKillKarma, cleanseCost, karmaStatus } from '../meta/karma_calc.js';
import { attachGlbToGroup } from '../core/assets3d.js';
// @imports-end
// Inspirado em Lineage II: alternar 🛡️ Pacífico / ☠️ Caos (PK), Nome Vermelho + aura carmesim nos pés,
// Guardas Reais patrulham os portões e perseguem Foras-da-Lei, e purificação no Altar de Valdória.

export const royalGuards = [];
let built = false;
let outlawRing = null;
let modalEl = null;

function ensureKarmaMeta() {
  if (!Number.isFinite(meta.karma)) meta.karma = 0;
  if (typeof meta.pkMode !== 'boolean') meta.pkMode = false;
}

export function getKarmaStatus() {
  ensureKarmaMeta();
  return karmaStatus(meta.karma);
}

export function isPkChaosOn() {
  ensureKarmaMeta();
  return !!meta.pkMode;
}

export function recordKarmaEvent(targetType, mobLv = 1) {
  ensureKarmaMeta();
  const prev = karmaStatus(meta.karma);
  meta.karma = applyKillKarma({ pkOn: meta.pkMode, targetType, mobLv, karma: meta.karma });
  const next = karmaStatus(meta.karma);
  saveMeta();
  if (prev !== 'outlaw' && next === 'outlaw') {
    sound.roar?.(V(player.x, groundY(player.x, player.z), player.z));
    banner('☠️ NOME VERMELHO! Você virou FORA-DA-LEI — os Guardas Reais de Valdória irão atacá-lo!', 4.2);
  } else if (prev === 'outlaw' && next === 'peaceful') {
    banner('✨ Seu Karma foi purificado! Os Guardas Reais não o perseguem mais.', 3.2);
  }
}

function buildRoyalGuardMesh() {
  const g = new THREE.Group();
  const steelM = new THREE.MeshStandardMaterial({ color: '#9aa4b4', metalness: 0.9, roughness: 0.24 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#1e2433', metalness: 0.65, roughness: 0.4 });
  const goldM = new THREE.MeshStandardMaterial({ color: '#d4a644', metalness: 0.92, roughness: 0.22 });
  const capeM = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.72, side: THREE.DoubleSide });

  // Pernas com grevas de aço
  const legs = [];
  for (const s of [-0.16, 0.16]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.2), steelM);
    leg.position.set(s, 0.44, 0); leg.castShadow = true; g.add(leg);
    legs.push(leg);
  }
  // Peitoral completo + ombreiras douradas
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.34), steelM);
  torso.position.set(0, 1.24, 0); torso.castShadow = true; g.add(torso);
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.36), capeM);
  tabard.position.set(0, 1.15, 0); g.add(tabard);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), goldM);
    sh.position.set(s * 0.36, 1.54, 0); g.add(sh);
  }
  // Capa real nas costas
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.15), capeM);
  cape.position.set(0, 1.15, -0.22); g.add(cape);

  // Elmo fechado com crista dourada
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.36), steelM);
  helm.position.set(0, 1.84, 0); helm.castShadow = true; g.add(helm);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.42), goldM);
  crest.position.set(0, 2.08, -0.02); g.add(crest);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), darkM);
  visor.position.set(0, 1.84, 0.18); g.add(visor);

  // Alabarda longa na mão direita
  const armR = new THREE.Group();
  armR.position.set(0.38, 1.48, 0.08);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.6, 6), darkM);
  pole.position.set(0, -0.1, 0.28); armR.add(pole);
  const axe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.36), goldM);
  axe.position.set(0, 0.96, 0.38); armR.add(axe);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 4), steelM);
  tip.position.set(0, 1.38, 0.28); armR.add(tip);
  g.add(armR);

  // Escudo real no braço esquerdo
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.52), goldM);
  shield.position.set(-0.38, 1.18, 0.16); g.add(shield);

  g.userData = { legs, armR };
  return g;
}

export function buildRoyalGuards() {
  if (built) return;
  built = true;
  ensureKarmaMeta();
  for (const post of ROYAL_GUARD_POSTS) {
    const mesh = buildRoyalGuardMesh();
    const y = groundY(post.x, post.z);
    mesh.position.set(post.x, y, post.z);
    mesh.rotation.y = post.yaw;
    scene.add(mesh);
    attachGlbToGroup(mesh, 'royal_guard');
    royalGuards.push({
      id: post.id,
      home: { x: post.x, z: post.z, yaw: post.yaw },
      g: mesh,
      atkCd: 0,
      shouted: false,
      phase: Math.random() * 6
    });
  }
  outlawRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 0.25, 0.2), transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  outlawRing.visible = false;
  scene.add(outlawRing);
}

export function updateRoyalGuards(dt, now) {
  if (!built) return;
  ensureKarmaMeta();
  const status = karmaStatus(meta.karma);
  const outlaw = status === 'outlaw';
  const visible = !dungeon.on && !bloodCastle.on;

  // Aura carmesim discreta nos pés do Fora-da-Lei (SEM ASAS!)
  if (outlawRing) {
    outlawRing.visible = S.playing && outlaw;
    if (outlawRing.visible) {
      outlawRing.position.set(player.x, groundY(player.x, player.z) + 0.08, player.z);
      outlawRing.rotation.z = -now * 0.002;
      if (Math.random() < 0.28) {
        const a = Math.random() * 6.28;
        glow.add(player.x + Math.cos(a) * 0.7, groundY(player.x, player.z) + 0.2, player.z + Math.sin(a) * 0.7, 0, 1.3, 0, 0.5, 0.22, 0.04, [3.8, 0.3, 0.25], [1, 0.1, 0.1], 0.8, 0, 0);
      }
    }
  }

  for (const gd of royalGuards) {
    gd.g.visible = visible;
    if (!visible || !S.playing || S.paused) continue;
    gd.atkCd = Math.max(0, gd.atkCd - dt);
    const dPlayer = distXZ(gd.g.position, player);
    const dHome = distXZ(gd.g.position, gd.home);
    const pNearCity = Math.hypot(player.x, player.z) < 62;

    if (outlaw && pNearCity && dPlayer < 36) {
      if (!gd.shouted) {
        gd.shouted = true;
        banner('⚔️ GUARDA REAL: "Pare em nome de Valdória, Fora-da-Lei!"', 3.2);
      }
      const dx = player.x - gd.g.position.x, dz = player.z - gd.g.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      gd.g.rotation.y = Math.atan2(dx, dz);
      if (dist > 2.6) {
        gd.g.position.x += (dx / dist) * 7.8 * dt;
        gd.g.position.z += (dz / dist) * 7.8 * dt;
        gd.phase += dt * 10;
      } else if (gd.atkCd <= 0) {
        gd.atkCd = 1.4;
        gd.g.userData.armR.rotation.x = -1.15;
        // Guardas Reais podem aplicar justiça mesmo dentro da Zona Segura!
        const prevMode = S.mode;
        S.mode = 'battle';
        damagePlayer(14, { pos: gd.g.position });
        S.mode = prevMode;
        sound.hit?.();
      }
    } else {
      gd.shouted = false;
      if (dHome > 0.6) {
        const dx = gd.home.x - gd.g.position.x, dz = gd.home.z - gd.g.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        gd.g.position.x += (dx / dist) * 5.2 * dt;
        gd.g.position.z += (dz / dist) * 5.2 * dt;
        gd.g.rotation.y = Math.atan2(dx, dz);
        gd.phase += dt * 7;
      } else {
        gd.g.rotation.y = gd.home.yaw + Math.sin(now * 0.0007 + gd.phase) * 0.25;
      }
    }
    gd.g.position.y = groundY(gd.g.position.x, gd.g.position.z);
    const sw = Math.sin(gd.phase) * 0.45 * (dHome > 0.6 || (outlaw && pNearCity && dPlayer < 36) ? 1 : 0);
    gd.g.userData.legs[0].rotation.x = sw;
    gd.g.userData.legs[1].rotation.x = -sw;
    gd.g.userData.armR.rotation.x += (0 - gd.g.userData.armR.rotation.x) * Math.min(1, dt * 8);
  }
}

export function openKarmaModal() {
  ensureKarmaMeta();
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'karmaov';
    modalEl.className = 'overlay';
    modalEl.hidden = true;
    document.body.appendChild(modalEl);
  }
  const st = karmaStatus(meta.karma);
  const cost = cleanseCost(meta.karma);
  const stLabel = st === 'outlaw' ? '☠️ FORA-DA-LEI (Nome Vermelho)' : st === 'suspect' ? '⚠️ Suspeito' : '🛡️ Cidadão Pacífico';
  const stCol = st === 'outlaw' ? '#ef4444' : st === 'suspect' ? '#f59e0b' : '#4ade80';

  modalEl.innerHTML = `<div class="mmo-card" style="width:min(520px,95vw);max-height:86vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">⚖️ Karma, Modo PK e Guardas Reais</h2>
      <span style="color:${stCol};font-weight:800">${stLabel}</span>
    </div>
    <p class="small" style="margin:8px 0">Karma Atual: <b>${meta.karma}</b> · Modo de Combate: <b>${meta.pkMode ? '☠️ Caos (PK Ativo)' : '🛡️ Pacífico'}</b></p>
    <p class="small">No modo Caos, ações PK derrubam seu Karma. Jogadores com Nome Vermelho (&le; −50 Karma) ganham aura carmesim e são perseguidos pelos 4 Guardas Reais de Valdória! Purifique caçando monstros Nv 15+ ou pagando Indulgência no Altar.</p>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;margin:12px 0">
      <button id="kmtoggle" class="${meta.pkMode ? '' : 'alt'}">${meta.pkMode ? '🛡️ Voltar para Modo Pacífico' : '☠️ Ativar Modo Caos (PK)'}</button>
      <button id="kminf" class="alt">🔥 Simular Infração PK (−60 Karma)</button>
      <button id="kmclean" class="${cost > 0 ? '' : 'alt'}" ${cost > 0 ? '' : 'disabled'}>${cost > 0 ? `🙏 Purificar no Altar (${cost} 🪙)` : '✅ Karma já está limpo'}</button>
    </div>
    <div class="row"><button id="kmclose" class="alt">Fechar</button></div>
  </div>`;

  modalEl.querySelector('#kmtoggle').onclick = () => {
    meta.pkMode = !meta.pkMode;
    saveMeta();
    sound.pickup?.();
    toast('⚖️ Modo PK', meta.pkMode ? '☠️ Modo Caos (PK) ATIVADO!' : '🛡️ Modo Pacífico ativado.');
    openKarmaModal();
  };
  modalEl.querySelector('#kminf').onclick = () => {
    meta.pkMode = true;
    recordKarmaEvent('infraction', 1);
    openKarmaModal();
  };
  modalEl.querySelector('#kmclean').onclick = () => {
    const c = cleanseCost(meta.karma);
    if (c <= 0) return;
    if ((meta.gold || 0) < c) { toast('🪙 Ouro insuficiente', `Precisa de ${c} Ouro para purificar seu Karma.`); return; }
    meta.gold -= c;
    meta.karma = 0;
    meta.pkMode = false;
    saveMeta();
    sound.levelUp?.();
    toast('🙏 Karma Purificado', 'Sua honra foi restaurada no Altar de Valdória!');
    openKarmaModal();
  };
  modalEl.querySelector('#kmclose').onclick = () => { modalEl.hidden = true; };
  modalEl.hidden = false;
}
