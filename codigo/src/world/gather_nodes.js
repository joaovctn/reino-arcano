// Coleta de Minérios & Ervas Raras no Mundo Aberto (v53.0 — Onda 3):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from './buildings.js';
import { meta, saveMeta } from '../meta/talents.js';
import { addXp } from '../meta/progress.js';
import { bloodCastle } from './blood_castle.js';
import { toast } from '../meta/achievements.js';
import { shockRing } from '../fx/spellfx.js';
import { sound } from '../core/audio.js';
import { V, distXZ } from '../core/util.js';
import { popNumber } from '../ui/hud.js';
import { online } from '../online/state.js';
import { trialGoal } from '../meta/trials.js';
// @imports-end
// Veios de Mitril (dourado/azul) e Ervas Arcanas (verde/violeta) espalhados pelos Reinos.

export const gatherNodes = [];
let built = false;
let btnEl = null;
let nearNode = null;

const NODE_COORDS = [
  // Valdória arredores
  { x: 68, z: 32, kind: 'ore' }, { x: -72, z: 48, kind: 'herb' }, { x: 84, z: -42, kind: 'ore' },
  { x: -66, z: -64, kind: 'herb' }, { x: 42, z: 95, kind: 'herb' }, { x: -48, z: 108, kind: 'ore' },
  // Floresta / Ruínas
  { x: 148, z: 65, kind: 'herb' }, { x: 175, z: -55, kind: 'ore' }, { x: -155, z: 75, kind: 'ore' },
  { x: -165, z: -85, kind: 'herb' }, { x: 120, z: 165, kind: 'ore' }, { x: -110, z: 175, kind: 'herb' },
  // Borealis / Tarkan / Abismo
  { x: -240, z: -220, kind: 'ore' }, { x: -280, z: -180, kind: 'herb' },
  { x: 260, z: -240, kind: 'ore' }, { x: 295, z: -195, kind: 'herb' },
  { x: 240, z: 260, kind: 'ore' }, { x: -250, z: 255, kind: 'herb' }
];

function buildGatherNodes() {
  if (built) return;
  built = true;
  const oreGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const herbGeo = new THREE.ConeGeometry(0.42, 0.95, 6);
  const oreMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75, metalness: 0.85, roughness: 0.2 });
  const herbMat = new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#16a34a', emissiveIntensity: 0.75, roughness: 0.45 });

  for (const s of NODE_COORDS) {
    const g = new THREE.Group();
    const y = groundY(s.x, s.z);
    g.position.set(s.x, y, s.z);
    const m = new THREE.Mesh(s.kind === 'ore' ? oreGeo : herbGeo, s.kind === 'ore' ? oreMat : herbMat);
    m.position.y = s.kind === 'ore' ? 0.55 : 0.48;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.92, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: s.kind === 'ore' ? '#38bdf8' : '#4ade80', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    halo.position.y = 0.08;
    g.add(m, halo);
    scene.add(g);
    gatherNodes.push({ ...s, g, mesh: m, respawnT: 0 });
  }
}

function ensureGatherBtn() {
  if (btnEl) return btnEl;
  btnEl = document.createElement('button');
  btnEl.id = 'gatherbtn';
  btnEl.hidden = true;
  btnEl.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    collectNearestGatherNode();
  });
  document.body.appendChild(btnEl);
  return btnEl;
}

export function collectNearestGatherNode() {
  if (online.on || !nearNode || nearNode.respawnT > 0 || !S.playing || S.mode !== 'mmorpg' || S.dungeon || bloodCastle.on) return false;
  const n = nearNode;
  n.respawnT = 45;
  n.g.visible = false;
  const goldGain = n.kind === 'ore' ? 35 : 22;
  meta.gold = (meta.gold || 0) + goldGain;
  meta.herbs = meta.herbs || {};
  const matKey = n.kind === 'ore' ? 'mitril' : 'erva_arcana';
  meta.herbs[matKey] = (meta.herbs[matKey] || 0) + 1; if (n.kind === 'herb') trialGoal('mat:erva');
  saveMeta();
  addXp(25);
  shockRing(V(n.x, groundY(n.x, n.z) + 0.2, n.z), n.kind === 'ore' ? [1, 3.5, 5.5] : [1, 5, 2], 0.5, 4, 0.55, 0.3);
  sound.pickup?.();
  popNumber(V(n.x, groundY(n.x, n.z) + 1.8, n.z), n.kind === 'ore' ? `⛏️ +1 Mitril · +${goldGain} ouro` : `🌿 +1 Erva Arcana · +${goldGain} ouro`, n.kind === 'ore' ? '#38bdf8' : '#4ade80');
  toast(n.kind === 'ore' ? '⛏️ Minério coletado!' : '🌿 Erva rara colhida!', `+${goldGain} ouro e +25 XP`);
  nearNode = null;
  if (btnEl) btnEl.hidden = true;
  return true;
}

export function updateGatherNodes(dt, now) {
  if (!built) buildGatherNodes();
  const btn = ensureGatherBtn();
  const openWorldMmo = !online.on && S.playing && /* online, a coleta é a do servidor (online/craft.js) */ !S.paused && S.mode === 'mmorpg' && !S.dungeon && !bloodCastle.on;
  if (!openWorldMmo) {
    for (const n of gatherNodes) n.g.visible = false;
    btn.hidden = true;
    nearNode = null;
    return;
  }
  let best = null, bestD = 5.0;
  for (const n of gatherNodes) {
    if (n.respawnT > 0) {
      n.respawnT = Math.max(0, n.respawnT - dt);
      n.g.visible = n.respawnT <= 0;
      if (n.respawnT > 0) continue;
    } else {
      n.g.visible = true;
    }
    n.mesh.rotation.y = now * 0.0018 + n.x;
    const d = distXZ(player, n);
    if (d < bestD) { bestD = d; best = n; }
  }
  nearNode = best;
  if (best) {
    btn.hidden = false;
    btn.textContent = best.kind === 'ore' ? '⛏️ Minerar Veio de Mitril' : '🌿 Colher Erva Arcana';
  } else {
    btn.hidden = true;
  }
}
