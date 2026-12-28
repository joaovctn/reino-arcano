// NPCs 3D Interativos na Praça de Valdória (Zona Segura) — v44.0 + extensível para Fase 5 (Gatekeeper):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { distXZ } from '../core/util.js';
import { groundY } from './buildings.js';
import { buildWizard } from '../net/coop.js';
import { applyPaperdoll3D } from './paperdoll3d.js';
import { renderGear } from '../meta/gear.js';
import { hasAvailableQuest, hasReadyQuest, openAlchemistModal, openMageMasterModal, openQuestCaptainModal } from '../meta/rpg_state.js';
import { dungeon } from './dungeon.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { createContactShadow } from './contact_shadows.js';
import { onlineNpc } from '../online/ui.js';
import { nearResident, talking } from './residents.js';
import { gatePrompt } from '../online/gates.js';
import { ruinPrompt } from '../online/ruins.js';
import { alleyPrompt } from '../online/alley.js';
import { homePrompt } from '../online/home.js';
import { MOBILE } from '../config.js';
// @imports-end
const KEY_E = MOBILE ? '' : ' [E]';
// 1. 📚 Mestre Arcano Eldrin (-10, 6)  — Livros de Magia & Evolução de Classe
// 2. ⚒️ Ferreiro Borin (5, 8)          — Equipamento 3D, Ferreiro +1..+15 & Loja de Ouro
// 3. 🧪 Alquimista Lyra (-5.5, -12.5)  — Poções HP/MP & Pergaminho de Retorno
// 4. 📜 Capitão Varek (10, -8)         — Missões MMORPG (! / ?)

export const townNpcs = [];
let built = false;
let promptEl = null;
let activeNpc = null;

const SPECS = [
  {
    id: 'mage_master',
    name: 'Mestre Arcano Eldrin',
    role: 'Livros de Magia e Classe',
    icon: '📚',
    x: -10, z: 6,
    eq: {
      armor: { tier: 2, color: '#2b1b4d', plate: '#4c347a', trim: '#e5b94c', rune: '#a855f7', plus: 9 },
      helm: { tier: 2, color: '#2b1b4d', plate: '#4c347a', trim: '#e5b94c', rune: '#a855f7' },
      gloves: { tier: 2, plate: '#4c347a', trim: '#e5b94c', rune: '#c084fc', plus: 9 },
      cloak: { tier: 2, color: '#21133b' },
      staff: { tier: 4, trim: '#e5b94c', rune: '#c084fc', plus: 11 }
    },
    beaconColor: [2.2, 1.0, 4.0],
    onInteract: () => openMageMasterModal()
  },
  {
    id: 'blacksmith',
    name: 'Ferreiro Borin',
    role: 'Forja +15 e Equipamentos',
    icon: '⚒️',
    x: 5, z: 8, // fora da casa: em (10, 6) ele nascia dentro da parede
    eq: {
      armor: { tier: 3, color: '#3b1d14', plate: '#4a4e57', trim: '#f97316', rune: '#fb923c', plus: 11 },
      helm: { tier: 1, color: '#3a3d45', plate: '#4a4e57', trim: '#d97706' },
      gloves: { tier: 3, plate: '#4a4e57', trim: '#f97316', rune: '#fb923c', plus: 9 },
      cloak: { tier: 1, color: '#451a03' },
      staff: { tier: 3, trim: '#f97316', rune: '#f97316', plus: 11 }
    },
    beaconColor: [4.0, 1.8, 0.4],
    onInteract: () => { renderGear(); const o = document.getElementById('gearov'); if (o) o.hidden = false; }
  },
  {
    id: 'alchemist',
    name: 'Alquimista Lyra',
    role: 'Poções e Pergaminhos',
    icon: '🧪',
    x: -5.5, z: -12.5,
    eq: {
      armor: { tier: 2, color: '#14332a', plate: '#1e4d3f', trim: '#d4a94c', rune: '#34d399', plus: 7 },
      helm: { tier: 2, color: '#14332a', plate: '#1e4d3f', trim: '#d4a94c', rune: '#34d399' },
      gloves: { tier: 2, plate: '#1e4d3f', trim: '#d4a94c', rune: '#34d399', plus: 7 },
      cloak: { tier: 2, color: '#0f2922' },
      staff: { tier: 2, trim: '#d4a94c', rune: '#34d399', plus: 7 }
    },
    beaconColor: [0.5, 3.6, 1.8],
    onInteract: () => openAlchemistModal()
  },
  {
    id: 'quest_captain',
    name: 'Capitão Varek',
    role: 'Missões de Valdória',
    icon: '📜',
    x: 10, z: -8,
    eq: {
      armor: { tier: 4, color: '#2b1218', plate: '#3a3f4d', trim: '#e5b94c', rune: '#facc15', plus: 11 },
      helm: { tier: 3, color: '#2b1218', plate: '#3a3f4d', trim: '#e5b94c', rune: '#facc15' },
      gloves: { tier: 3, plate: '#3a3f4d', trim: '#e5b94c', rune: '#facc15', plus: 9 },
      cloak: { tier: 3, color: '#5c141d' },
      staff: { tier: 3, trim: '#e5b94c', rune: '#facc15', plus: 9 }
    },
    beaconColor: [4.2, 3.2, 0.5],
    onInteract: () => openQuestCaptainModal()
  }
];

function makeQuestSprite(symbol, color) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 104px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = '#18100a';
  ctx.strokeText(symbol, 64, 68);
  ctx.fillStyle = color;
  ctx.fillText(symbol, 64, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(0.85, 0.85, 1);
  sp.position.y = 3.15;
  sp.userData.__keepVisible = true;
  return sp;
}

export function registerTownNpc(spec) {
  if (townNpcs.some(n => n.id === spec.id)) return;
  const g = buildWizard();
  applyPaperdoll3D(g, spec.eq || {}, {});
  const y = groundY(spec.x, spec.z);
  g.position.set(spec.x, y, spec.z);

  // Pedestal rúnico discreto e cristal indicador flutuante acima da cabeça
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: '#222633', metalness: 0.5, roughness: 0.6 })
  );
  ped.position.y = 0.08;
  ped.userData.__keepVisible = true;
  g.add(ped);

  const markerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(spec.beaconColor || [3.5, 2.8, 0.6])) });
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), markerMat);
  marker.position.y = 2.65;
  marker.userData.__keepVisible = true;
  g.add(marker);

  let qBang = null, qAsk = null;
  if (spec.id === 'quest_captain') {
    qBang = makeQuestSprite('!', '#facc15');
    qAsk = makeQuestSprite('?', '#4ade80');
    qAsk.visible = false;
    g.add(qBang, qAsk);
  }

  g.add(createContactShadow(0.84, 0.8));
  scene.add(g);
  const npcAssetId = spec.id === 'mage_master' ? 'npc_mage' : spec.id === 'quest_captain' ? 'npc_captain' : `npc_${spec.id}`;
  attachGlbToGroup(g, npcAssetId);
  townNpcs.push({ ...spec, g, marker, markerMat, qBang, qAsk, baseY: y });
}

export function buildTownNpcs() {
  if (built) return;
  built = true;
  for (const s of SPECS) registerTownNpc(s);
}

function ensurePrompt() {
  if (promptEl) return promptEl;
  promptEl = document.createElement('button');
  promptEl.id = 'npcprompt';
  promptEl.hidden = true;
  promptEl.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    interactNearestTownNpc();
  });
  document.body.appendChild(promptEl);
  return promptEl;
}

export function interactNearestTownNpc() {
  if (!activeNpc || !S.playing || S.paused) return false;
  if (activeNpc.resident || !onlineNpc(activeNpc.id)) activeNpc.onInteract();
  return true;
}

export function updateTownNpcs(dt, now) {
  if (!built) buildTownNpcs();
  const pr = ensurePrompt();
  if (!S.playing || S.paused || dungeon.on) {
    pr.hidden = true;
    activeNpc = null;
    for (const n of townNpcs) n.g.visible = !dungeon.on;
    return;
  }

  let best = null, bestD = 7.2;
  const qReady = hasReadyQuest(), qAvail = hasAvailableQuest();
  for (const n of townNpcs) {
    n.g.visible = true;
    const d = distXZ(player, n);
    // Animação sutil do marcador acima da cabeça
    n.marker.position.y = 2.68 + Math.sin(now * 0.004 + n.x) * 0.14;
    n.marker.rotation.y = now * 0.0025;
    if (n.id === 'quest_captain') {
      if (qReady) n.markerMat.color.setRGB(0.6, 4.2, 1.4); // verde-esmeralda: missão pronta (?)
      else if (qAvail) n.markerMat.color.setRGB(4.5, 3.4, 0.4); // ouro vivo: missão disponível (!)
      else n.markerMat.color.setRGB(1.4, 1.4, 1.8);
      if (n.qBang && n.qAsk) {
        n.qAsk.visible = qReady;
        n.qBang.visible = !qReady && qAvail;
        const bobY = 3.22 + Math.sin(now * 0.005) * 0.14;
        n.qAsk.position.y = n.qBang.position.y = bobY;
      }
    }
    if (d < 16) {
      // NPC vira suavemente para olhar para o herói
      const targetYaw = Math.atan2(player.x - n.x, player.z - n.z);
      let diff = targetYaw - n.g.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      n.g.rotation.y += diff * Math.min(1, dt * 5);
    }
    if (d < bestD) { bestD = d; best = n; }
  }

  const res = nearResident(); if (res && res.d < bestD) best = res.npc; // um morador mais perto ganha a vez
  const gate = gatePrompt(); if (gate && (!best || gate.d < bestD)) { best = gate.npc; bestD = gate.d; } // portal das masmorras
  for (const q of [ruinPrompt(), alleyPrompt(), homePrompt()]) if (q && (!best || q.d < bestD)) { best = q.npc; bestD = q.d; }
  activeNpc = best;
  if (best && !talking()) { // conversando, o convite some: a fala ocupa o lugar dele
    const qTag = best.id === 'quest_captain' ? (qReady ? ' ❓' : qAvail ? ' ❗' : '') : '';
    pr.textContent = best.verb ? `${best.verb}${KEY_E}` : `${best.icon} Falar com ${best.name}${qTag} · ${best.role}${KEY_E}`;
    pr.hidden = false;
  } else {
    pr.hidden = true;
  }
}
