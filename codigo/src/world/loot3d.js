// Loot 3D visível no chão com feixes de luz coloridos por raridade (estilo MU Online / Diablo).
// Ao derrotar inimigos, caem moedas de Ouro, Jóias (Bênção/Alma), Equipamentos ou Livros de Magia
// que você coleta passando perto!
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { distXZ, prune } from '../core/util.js';
import { groundY } from './buildings.js';
import { MMO_RARITY, MMO_SLOTS, itemDisplayName, rollMmoItemForLevel } from '../meta/gear_mmo.js';
import { meta, saveMeta } from '../meta/talents.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';

export const lootDrops = [];

const dropGeo = new THREE.OctahedronGeometry(0.32, 0);
const beamGeo = new THREE.CylinderGeometry(0.12, 0.36, 7.5, 10, 1, true);
beamGeo.translate(0, 3.75, 0);
const goldMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 2.5, 0.4) });
const blessMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.8, 4.5) });
const soulMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.8, 4.5) });
const bookMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.4, 4.2) });

function spawnBeamDrop({ x, z, kind, label, beamRgb, mat, payload }) {
  if (lootDrops.length >= 28) {
    const old = lootDrops.shift();
    old?.payload?.ownMat?.dispose?.();
    removeDrop(old);
  }
  const y = groundY(x, z);
  const g = new THREE.Group();
  const core = new THREE.Mesh(dropGeo, mat);
  core.position.y = 0.55;
  g.add(core);
  let beamMat = null;
  if (beamRgb) {
    beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(...beamRgb), transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    g.add(new THREE.Mesh(beamGeo, beamMat));
  }
  g.position.set(x, y, z);
  scene.add(g);
  lootDrops.push({ g, core, beamMat, x, z, kind, label, payload, life: 75 });
}

function removeDrop(d) {
  if (!d) return;
  scene.remove(d.g);
  d.beamMat?.dispose?.();
}

export function spawnLootFromEnemy(e) {
  if (!e?.pos) return;
  const mobLv = e.mobLevel || Math.max(1, Math.round(Math.sqrt((e.maxHp || 10) / 2)));
  const boss = !!(e.huge || e.regionBoss || e.elite || e.worldBoss || e.type === 'mimic');
  const px = e.pos.x, pz = e.pos.z;

  // 1. Sempre cai Ouro (escalado pelo nível do monstro!)
  const goldAmt = Math.round((12 + mobLv * 7) * (boss ? 4.5 : 1) * (0.85 + Math.random() * 0.35));
  spawnBeamDrop({
    x: px + (Math.random() - 0.5) * 1.6,
    z: pz + (Math.random() - 0.5) * 1.6,
    kind: 'gold',
    label: `+${goldAmt} 🪙`,
    beamRgb: boss ? [3.2, 2.3, 0.4] : null,
    mat: goldMat,
    payload: { gold: goldAmt }
  });

  // 2. Chance de Jóia da Bênção (8% comum / 65% chefe) ou Jóia da Alma (4% Nv 10+ / 50% chefe)
  if (boss ? Math.random() < 0.7 : Math.random() < 0.08) {
    const isSoul = mobLv >= 10 && Math.random() < 0.45;
    spawnBeamDrop({
      x: px + (Math.random() - 0.5) * 2.2,
      z: pz + (Math.random() - 0.5) * 2.2,
      kind: isSoul ? 'soul' : 'bless',
      label: isSoul ? '🟣 Jóia da Alma' : '🔷 Jóia da Bênção',
      beamRgb: isSoul ? [2.8, 0.7, 4.4] : [0.5, 2.4, 4.2],
      mat: isSoul ? soulMat : blessMat,
      payload: { jewel: isSoul ? 'soul' : 'bless' }
    });
  }

  // 3. Equipamento 3D no chão (16% mob comum, 100% elite/chefe!)
  if (boss || Math.random() < 0.16) {
    const it = rollMmoItemForLevel(mobLv, { minRar: boss ? 2 : 0 });
    const R = MMO_RARITY[it.rar] || MMO_RARITY[0];
    const itemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...R.beam) });
    itemMat.userData.pd = true;
    spawnBeamDrop({
      x: px + (Math.random() - 0.5) * 2.4,
      z: pz + (Math.random() - 0.5) * 2.4,
      kind: 'gear',
      label: `${MMO_SLOTS[it.slot]?.icon || '🎒'} ${itemDisplayName(it)}`,
      beamRgb: R.beam,
      mat: itemMat,
      payload: { item: it, ownMat: itemMat }
    });
  }
}

export function spawnSpellbookDrop(x, z, book) {
  if (!book) return;
  spawnBeamDrop({
    x, z,
    kind: 'spellbook',
    label: `📕 ${book.name}`,
    beamRgb: [3.4, 1.2, 4.2],
    mat: bookMat,
    payload: { book }
  });
}

function collectDrop(d) {
  meta.jewels ??= { bless: 0, soul: 0 };
  meta.inv ??= [];
  if (d.kind === 'gold') {
    meta.gold = (meta.gold || 0) + d.payload.gold;
    sound.pickup?.();
  } else if (d.kind === 'bless' || d.kind === 'soul') {
    meta.jewels[d.payload.jewel] = (meta.jewels[d.payload.jewel] || 0) + 1;
    toast(d.label, 'Use no Ferreiro (🎒 Equipamento) para aprimorar até +15!');
    sound.perk?.();
  } else if (d.kind === 'gear') {
    if (meta.inv.length >= 36) {
      meta.gold = (meta.gold || 0) + (MMO_RARITY[d.payload.item.rar]?.sellGold || 40);
      toast('🎒 Mochila cheia', `${d.payload.item.name} convertido em Ouro!`);
    } else {
      meta.inv.push(d.payload.item);
      const R = MMO_RARITY[d.payload.item.rar] || MMO_RARITY[0];
      toast(`${MMO_SLOTS[d.payload.item.slot]?.icon || '🎒'} ${d.payload.item.name}`, `${R.name} · Nv ${d.payload.item.reqLv}`);
    }
    sound.perk?.();
    d.payload.ownMat?.dispose?.();
  } else if (d.kind === 'spellbook') {
    meta.books ??= [];
    if (!meta.books.includes(d.payload.book.id)) meta.books.push(d.payload.book.id);
    toast('📕 Livro de Magia!', `${d.payload.book.name} guardado no Grimório!`);
    sound.perk?.();
  }
  saveMeta();
}

export function updateLoot3D(dt, now) {
  if (!S.playing || !lootDrops.length) return;
  for (const d of lootDrops) {
    d.life -= dt;
    d.core.rotation.y = now * 0.0028;
    d.core.position.y = 0.55 + Math.sin(now * 0.004 + d.x) * 0.14;
    if (distXZ(player, d) < 3.8) {
      collectDrop(d);
      removeDrop(d);
      d.done = true;
      continue;
    }
    if (d.life <= 0) {
      d.payload?.ownMat?.dispose?.();
      removeDrop(d);
      d.done = true;
    }
  }
  prune(lootDrops, d => !d.done);
}

export function resetLoot3D() {
  for (const d of lootDrops) {
    d.payload?.ownMat?.dispose?.();
    removeDrop(d);
  }
  lootDrops.length = 0;
}
