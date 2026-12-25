// Sistema de 5 Reinos Conectados, Guardiã dos Portais Selene (5º NPC 3D) e Mapa-Múndi / Teleporte (v46.0).
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from './buildings.js';
import { registerTownNpc } from './town_npcs.js';
import { MMO_REALMS, canTravelRealm, realmById } from './realms_calc.js';
import { resetMobsMmo } from './mobs_mmo.js';
import { resetLoot3D } from './loot3d.js';
import { enterDungeon, leaveDungeon } from './dungeon.js';
import { setWeather } from '../core/weather.js';
import { day } from '../core/daynight.js';
import { lvl } from '../meta/progress.js';
import { isAdmin } from '../meta/account.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { V } from '../core/util.js';
import { setRealmVisualProps } from './realms_props.js';
import { enterBloodCastle, leaveBloodCastle } from './blood_castle.js';
import { buildRaidBoardNpc, preloadRegionGlbs } from './raid_systems.js';
import { buildEndgameTownNpcs } from './endgame_systems.js';
import { onlineBlocks } from '../online/state.js';
// @imports-end

let activeRealmId = 'valdoria';
let portalBuilt = false;
let portalRing = null;
let modalEl = null;

export function getActiveRealm() { return realmById(activeRealmId); }
export function getActiveRealmId() { return activeRealmId; }

export function buildRealmGatekeeper() {
  if (portalBuilt) return;
  portalBuilt = true;

  // 5º NPC 3D na Praça de Valdória: Guardiã dos Portais Selene
  registerTownNpc({
    id: 'gatekeeper',
    name: 'Guardiã dos Portais Selene',
    role: 'Teleporte entre 5 Reinos',
    icon: '🌀',
    x: 0, z: -13,
    eq: {
      armor: { tier: 5, color: '#131d36', plate: '#253559', trim: '#38bdf8', rune: '#38bdf8', plus: 13 },
      helm: { tier: 2, color: '#131d36', plate: '#253559', trim: '#38bdf8', rune: '#38bdf8' },
      gloves: { tier: 4, plate: '#253559', trim: '#38bdf8', rune: '#7dd3fc', plus: 13 },
      cloak: { tier: 4, color: '#0f172a' },
      staff: { tier: 5, trim: '#38bdf8', rune: '#38bdf8', plus: 13 }
    },
    beaconColor: [0.6, 2.8, 4.8],
    onInteract: () => openWorldMapModal()
  });

  // Arco de Portal Dimensional 3D atrás de Selene
  const y = groundY(0, -16.5);
  const arch = new THREE.Group();
  arch.position.set(0, y, -16.5);
  const stoneM = new THREE.MeshStandardMaterial({ color: '#1c202e', metalness: 0.45, roughness: 0.55 });
  const trimM = new THREE.MeshStandardMaterial({ color: '#c89b3c', metalness: 0.9, roughness: 0.25 });
  for (const s of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.6, 0.75), stoneM);
    pil.position.set(s * 2.0, 2.3, 0); pil.castShadow = true; arch.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.9), trimM);
    cap.position.set(s * 2.0, 4.65, 0); arch.add(cap);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.65, 0.85), stoneM);
  topBeam.position.set(0, 4.95, 0); topBeam.castShadow = true; arch.add(topBeam);

  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 4.8), transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  portalRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 10, 32), ringM);
  portalRing.position.set(0, 2.45, 0);
  arch.add(portalRing);
  const coreM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.1, 3.2), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  const core = new THREE.Mesh(new THREE.CircleGeometry(1.48, 24), coreM);
  core.position.set(0, 2.45, 0);
  arch.add(core); portalRing.userData.core = core;
  scene.add(arch);
  buildRaidBoardNpc();
  buildEndgameTownNpcs();
  preloadRegionGlbs('valdoria');
}

export function updateRealmPortal(dt, now) {
  if (portalRing) {
    const k = .28 + .72 * (day.k ?? 1); // de noite a câmera abre mais a luz: sem isto o portal cegava quem passava perto
    portalRing.material.color.setRGB(.5 * k, 2.2 * k, 4.8 * k); portalRing.userData.core?.material.color.setRGB(.3 * k, 1.1 * k, 3.2 * k);
    portalRing.rotation.z = now * 0.0018;
    portalRing.scale.setScalar(0.96 + Math.sin(now * 0.003) * 0.04);
  }
}

export function applyRealmAtmosphere(realm = getActiveRealm()) {
  if (!realm || realm.dungeon) return;
  try { setWeather(realm.weather || 'clear'); } catch {}
  if (typeof realm.dayTime === 'number') day.t = realm.dayTime;
  if (realm.fogTint && scene.fog?.color) {
    scene.fog.color.set(realm.fogTint);
  }
}

export function travelToRealm(realmId) {
  if (onlineBlocks('Viajar entre reinos')) return false;
  const r = realmById(realmId);
  const lv = lvl.level || 1, adm = isAdmin();
  if (!canTravelRealm(r.id, lv, adm)) {
    toast('🔒 Reino Bloqueado', `Precisa de Nível ${r.reqLv} para entrar em ${r.name}.`);
    return false;
  }
  if (modalEl) modalEl.hidden = true;
  leaveBloodCastle(true);
  if (r.dungeon) {
    activeRealmId = r.id;
    enterDungeon(1, false);
    banner(`🗼 Entrando na ${r.name} (Nv ${r.minLv}–${r.maxLv})!`, 3.2);
    return true;
  }
  leaveDungeon();
  activeRealmId = r.id;
  resetLoot3D();
  resetMobsMmo(r.id);
  preloadRegionGlbs(r.id);
  setRealmVisualProps(r.id);
  player.x = 0; player.z = 14; player.yaw = 0; player.jump = 0; player.vy = 0; player.mx = 0; player.mz = 0;
  applyRealmAtmosphere(r);
  sound.blink?.();
  shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), [0.8, 2.6, 5.2], 0.8, 7.5, 1.0, 0.4);
  banner(`${r.icon} ${r.name} (Nv ${r.minLv}–${r.maxLv}) · Chefe: ${r.bossName}`, 3.8);
  return true;
}

export function resetRealmState() {
  activeRealmId = 'valdoria';
  setRealmVisualProps('valdoria');
}

export function openWorldMapModal() {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'realmov';
    modalEl.className = 'overlay';
    modalEl.hidden = true;
    document.body.appendChild(modalEl);
  }
  const lv = lvl.level || 1, adm = isAdmin();
  modalEl.innerHTML = `<div class="mmo-card" style="width:min(820px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">🌀 Mapa-Múndi · 5 Reinos Conectados</h2>
      <span class="gold">Seu Nível: ${lv}${adm ? ' (ADM)' : ''}</span>
    </div>
    <p class="small">Viaje instantaneamente entre os 5 mapas do Reino Arcano. Cada mapa tem clima, territórios de monstros e Chefes de Mundo próprios!</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:10px;margin:10px 0">${MMO_REALMS.map(r => {
      const cur = activeRealmId === r.id && !r.dungeon;
      const ok = canTravelRealm(r.id, lv, adm);
      const btn = cur ? '📍 Você está aqui' : ok ? `🌀 Viajar para ${r.icon}` : `🔒 Libera no Nv ${r.reqLv}`;
      return `<div class="mmo-card" style="padding:12px;border-color:${cur ? '#facc15' : '#c89b3c55'}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b>${r.icon} ${r.name}</b>
          <span class="gold" style="font-size:11px">Nv ${r.minLv}–${r.maxLv}</span>
        </div>
        <p class="small" style="margin:4px 0 6px">${r.desc}</p>
        <p class="small" style="color:#f59e0b;margin-bottom:8px">👑 Chefe: ${r.bossName}</p>
        <button class="${cur || !ok ? 'alt' : ''}" data-realm="${r.id}" ${cur || !ok ? 'disabled' : ''} style="width:100%">${btn}</button>
      </div>`;
    }).join('')}
      <div class="mmo-card" style="padding:12px;border-color:#ef4444aa;background:linear-gradient(180deg,#2a0b12ee,#12070cf2)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b>🩸 Castelo de Sangue</b>
          <span style="color:#f87171;font-size:11px;font-weight:700">Instância · 3 min</span>
        </div>
        <p class="small" style="margin:4px 0 6px">Atravesse a ponte sobre o abismo, quebre o Portão de Obsidiana e a Estátua de Cristal antes do tempo acabar!</p>
        <p class="small" style="color:#facc15;margin-bottom:8px">🏆 Prêmio: Fonte de Loot 3D + Jóias + Gemas</p>
        <button id="realmbc" style="width:100%">🩸 Entrar no Castelo de Sangue</button>
      </div>
    </div>
    <div class="row"><button id="realmclose" class="alt">Fechar</button></div>
  </div>`;
  modalEl.hidden = false;
  for (const b of modalEl.querySelectorAll('[data-realm]')) {
    b.onclick = () => { if (S.playing) travelToRealm(b.dataset.realm); else toast('🌀 Portais', 'Entre no mundo primeiro para viajar!'); };
  }
  modalEl.querySelector('#realmbc').onclick = () => { modalEl.hidden = true; enterBloodCastle(); };
  modalEl.querySelector('#realmclose').onclick = () => { modalEl.hidden = true; };
}
