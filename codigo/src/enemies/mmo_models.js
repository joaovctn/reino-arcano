// Modelos 3D adultos (Dark/High-Fantasy) para as novas espécies MMORPG (v45.0):
// @imports-begin
import * as THREE from 'three';
import { humanoid } from './rig.js';
import { addRim } from './enemies.js';
import { Q } from '../config.js';
import { M } from '../core/materials.js';
import { DEEP_TYPES, deepModel } from './deep_models.js';
// @imports-end
// Lobo Cinzento, Javali Selvagem, Gosma Ácida, Goblin, Bandido, Aranha Sombria (8 patas),
// Orc Brutamontes, Cavaleiro Amaldiçoado, Troll de Gelo, Gárgula de Basalto,
// Minotauro de Tarkan, Elemental de Magma, Demônio Abissal e Wyvern Ancião.

export const MMO_ENEMY_TYPES = {
  boneco:        { hp: 9e5, speed: 0,   dmg: 0,  reach: 0,   cd: 9,    points: 0,   role: 'melee', dodge: 0,    height: 2.0, radius: 0.5 }, // boneco de treino da cidade (online)
  wolf:          { hp: 4,   speed: 5.4, dmg: 5,  reach: 1.7, cd: 0.9,  points: 10,  role: 'melee', dodge: 0.15, height: 1.1, radius: 0.55 },
  boar:          { hp: 6,   speed: 4.9, dmg: 6,  reach: 1.8, cd: 1.0,  points: 14,  role: 'melee', dodge: 0.05, height: 1.1, radius: 0.6 },
  acid_slime:    { hp: 7,   speed: 3.6, dmg: 7,  reach: 1.7, cd: 0.95, points: 16,  role: 'melee', dodge: 0,    height: 1.3, radius: 0.75 },
  goblin:        { hp: 9,   speed: 5.2, dmg: 9,  reach: 1.6, cd: 0.85, points: 22,  role: 'melee', dodge: 0.35, height: 1.45,radius: 0.4 },
  bandit:        { hp: 13,  speed: 5.0, dmg: 11, reach: 1.9, cd: 0.9,  points: 30,  role: 'melee', dodge: 0.5,  height: 2.1, radius: 0.45 },
  spider:        { hp: 20,  speed: 5.6, dmg: 15, reach: 2.0, cd: 0.85, points: 45,  role: 'melee', dodge: 0.25, height: 1.2, radius: 0.9 },
  orc:           { hp: 28,  speed: 4.3, dmg: 18, reach: 2.3, cd: 1.15, points: 65,  role: 'melee', dodge: 0.2,  height: 2.5, radius: 0.7 },
  cursed_knight: { hp: 38,  speed: 4.4, dmg: 22, reach: 2.4, cd: 1.05, points: 90,  role: 'melee', dodge: 0.45, height: 2.45,radius: 0.55 },
  troll:         { hp: 56,  speed: 3.6, dmg: 28, reach: 2.9, cd: 1.4,  points: 135, role: 'melee', dodge: 0.1,  height: 3.4, radius: 1.05 },
  gargoyle:      { hp: 64,  speed: 5.5, dmg: 32, reach: 2.5, cd: 1.15, points: 160, role: 'melee', dodge: 0.35, height: 2.4, radius: 0.75 },
  minotaur:      { hp: 88,  speed: 4.6, dmg: 38, reach: 3.0, cd: 1.3,  points: 220, role: 'melee', dodge: 0.15, height: 3.2, radius: 1.0 },
  magma_elem:    { hp: 115, speed: 4.0, dmg: 44, reach: 2.7, cd: 1.25, points: 280, role: 'melee', dodge: 0.2,  height: 2.9, radius: 0.9, element: 'fire' },
  abyss_demon:   { hp: 165, speed: 5.0, dmg: 54, reach: 3.1, cd: 1.2,  points: 420, role: 'melee', dodge: 0.3,  height: 3.3, radius: 0.95 },
  elder_wyvern:  { hp: 230, speed: 6.5, dmg: 65, reach: 3.6, cd: 1.4,  points: 600, role: 'melee', dodge: 0.25, height: 3.4, radius: 1.35 },
  ...DEEP_TYPES
};

export function mmoEnemyModel(type) {
  const g = new THREE.Group(), mats = [];
  const own = m => { const c = m.clone(); if (c.isMeshStandardMaterial) addRim(c); mats.push(c); return c; };
  const std = opts => own(new THREE.MeshStandardMaterial(opts));
  const glowMat = (r, gr, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gr, b) });
  const part = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!Q.shadow; parent.add(m); return m; };
  const pivot = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
  let legs = [], arms = [], R = null;
  const H = { g, own, part };

  if (DEEP_TYPES[type]) { deepModel(type, H); return { g, mats, legs, arms, rig: null }; }
  if (type === 'boneco') {
    const wood = std({ color: '#5b4028', roughness: .92 }), straw = std({ color: '#a88a52', roughness: 1 }), iron = std({ color: '#5a606b', roughness: .5, metalness: .8 }), cloth = std({ color: '#6b1f22', roughness: .95 });
    part(new THREE.CylinderGeometry(.08, .1, 1.9, 8), wood, 0, .95, 0); part(new THREE.CylinderGeometry(.42, .5, .12, 10), wood, 0, .06, 0); const bar = part(new THREE.CylinderGeometry(.055, .055, 1.35, 7), wood, 0, 1.38, 0); bar.rotation.z = Math.PI / 2;
    part(new THREE.CylinderGeometry(.3, .24, .78, 10), straw, 0, 1.12, 0); for (const y of [.86, 1.12, 1.38]) part(new THREE.TorusGeometry(.29, .025, 5, 14), wood, 0, y, 0).rotation.x = Math.PI / 2;
    part(new THREE.SphereGeometry(.2, 12, 9), straw, 0, 1.72, 0); part(new THREE.SphereGeometry(.23, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), iron, 0, 1.74, 0); part(new THREE.BoxGeometry(.05, .2, .05), iron, 0, 1.68, .2);
    part(new THREE.BoxGeometry(.4, .5, .03), cloth, 0, 1.12, .29); part(new THREE.CylinderGeometry(.33, .33, .05, 12), iron, .62, 1.3, .1).rotation.x = Math.PI / 2;
  } else if (type === 'wolf' || type === 'boar') {
    const isBoar = type === 'boar';
    const fur = std({ color: isBoar ? '#4a3225' : '#4a5059', roughness: 0.88 });
    const dark = std({ color: isBoar ? '#291b14' : '#262b33', roughness: 0.9 });
    const eye = glowMat(isBoar ? 4 : 3.5, isBoar ? 1.0 : 2.5, 0.3);
    // Corpo quadrúpede robusto
    const body = part(new THREE.BoxGeometry(isBoar ? .58 : .44, isBoar ? .48 : .42, isBoar ? 1.05 : 1.15), fur, 0, .62, 0);
    body.scale.set(1, 1, 1);
    const chest = part(new THREE.BoxGeometry(isBoar ? .62 : .48, isBoar ? .50 : .46, .42), dark, 0, .66, .35);
    chest.rotation.x = .08;
    // Cabeça + focinho + orelhas/presas
    const hd = pivot(0, .74, .62);
    part(new THREE.BoxGeometry(isBoar ? .38 : .30, isBoar ? .34 : .28, .36), fur, 0, 0, .1, hd);
    part(new THREE.BoxGeometry(isBoar ? .24 : .18, .16, isBoar ? .22 : .28), dark, 0, -.05, .34, hd);
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(.05, .04, .04), eye, s * .10, .06, .27, hd).castShadow = false;
      part(new THREE.ConeGeometry(.05, .16, 4), dark, s * .11, .21, .02, hd);
      if (isBoar) {
        const tusk = part(new THREE.ConeGeometry(.032, .22, 5), M.bone || M.steel, s * .14, -.04, .40, hd);
        tusk.rotation.set(0.7, 0, -s * 0.45);
      }
    }
    if (!isBoar) { const tail = part(new THREE.CylinderGeometry(.04, .07, .55, 6), dark, 0, .68, -.68); tail.rotation.x = -.75; }
    else part(new THREE.BoxGeometry(.08, .16, .82), dark, 0, .90, .05); // crina de javali
    // 4 patas articuladas (legs[0] = frente+trás esq, legs[1] = frente+trás dir)
    const lFL = pivot(-.18, .48, .38), lFR = pivot(.18, .48, .38);
    const lBL = pivot(-.18, .48, -.38), lBR = pivot(.18, .48, -.38);
    for (const L of [lFL, lFR, lBL, lBR]) part(new THREE.CylinderGeometry(.065, .05, .48, 7), dark, 0, -.24, 0, L);
    legs = [lFL, lFR]; arms = [lBL, lBR];
  } else if (type === 'acid_slime') {
    const gel = std({ color: '#22c55e', roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.82, emissive: '#14532d', emissiveIntensity: 0.7 });
    const core = glowMat(1.2, 4.5, 0.8);
    const body = part(new THREE.SphereGeometry(0.68, 16, 12), gel, 0, 0.52, 0);
    body.scale.set(1.15, 0.78, 1.15);
    g.userData.body = body;
    part(new THREE.OctahedronGeometry(0.26, 0), core, 0, 0.48, 0).castShadow = false;
  } else if (type === 'spider') {
    const chitin = std({ color: '#1a1622', roughness: 0.35, metalness: 0.35 });
    const stripe = std({ color: '#7f1d1d', roughness: 0.6 });
    const eye = glowMat(4.5, 0.4, 0.4);
    const abd = part(new THREE.SphereGeometry(.55, 14, 10), chitin, 0, .62, -.48); abd.scale.set(1.05, .85, 1.25);
    part(new THREE.BoxGeometry(.22, .12, .55), stripe, 0, 1.02, -.48);
    const ceph = part(new THREE.SphereGeometry(.34, 12, 8), chitin, 0, .54, .28); ceph.scale.set(1.05, .8, 1.1);
    for (const [ex, ey] of [[-.14, .62], [-.05, .65], [.05, .65], [.14, .62]]) part(new THREE.SphereGeometry(.045, 6, 6), eye, ex, ey, .58).castShadow = false;
    const grpL = pivot(0, .52, 0), grpR = pivot(0, .52, 0);
    for (let i = 0; i < 4; i++) {
      const zOff = .30 - i * .22, spread = .65 + (i === 1 || i === 2 ? .22 : 0);
      for (const s of [-1, 1]) {
        const host = s < 0 ? grpL : grpR;
        const femur = part(new THREE.CylinderGeometry(.045, .035, .75, 6), chitin, s * .42, .18, zOff, host);
        femur.rotation.z = -s * 1.05;
        const tibia = part(new THREE.CylinderGeometry(.035, .018, .85, 6), chitin, s * spread, -.18, zOff, host);
        tibia.rotation.z = s * .25;
      }
    }
    legs = [grpL, grpR];
  } else if (type === 'goblin' || type === 'orc') {
    const isOrc = type === 'orc';
    const skin = std({ color: isOrc ? '#3d5734' : '#4b6b3c', roughness: 0.72 });
    const armor = std({ color: isOrc ? '#382a22' : '#4a3a2c', roughness: 0.78, metalness: 0.28 });
    const steel = std({ color: '#7d8594', metalness: 0.88, roughness: 0.3 });
    R = humanoid({ mats: { torso: armor, arm: skin, leg: armor, boot: armor, head: skin, hand: skin }, bulk: isOrc ? 1.38 : 0.78 }, H);
    legs = R.legs; arms = R.arms;
    if (!isOrc) g.scale.setScalar(0.76); else g.scale.setScalar(1.16);
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(.045, .022, .02), glowMat(4, 1.5, 0.3), s * .06, .025, .148, R.head).castShadow = false;
      const ear = part(new THREE.ConeGeometry(.04, isOrc ? .12 : .20, 4), skin, s * .18, .02, -.01, R.head);
      ear.rotation.z = -s * 1.25;
      if (isOrc) part(new THREE.SphereGeometry(.16, 10, 8), steel, 0, .05, 0, R.arms[s > 0 ? 1 : 0]).scale.set(1.2, .75, 1.15);
    }
    // Machado ou adaga na mão direita
    part(new THREE.CylinderGeometry(.024, .026, isOrc ? 1.2 : 0.65, 7), M.wood, 0, 0, isOrc ? .45 : .25, R.hands[1]).rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(isOrc ? .32 : .12, .04, isOrc ? .28 : .26), steel, 0, 0, isOrc ? .85 : .48, R.hands[1]);
  } else if (type === 'bandit' || type === 'cursed_knight') {
    const cursed = type === 'cursed_knight';
    const bodyM = std({ color: cursed ? '#1d1c29' : '#2f2925', metalness: cursed ? 0.9 : 0.2, roughness: cursed ? 0.28 : 0.75 });
    const trimM = std({ color: cursed ? '#9333ea' : '#6b4c35', metalness: cursed ? 0.85 : 0.25, roughness: 0.38 });
    const cloakM = std({ color: cursed ? '#3b0764' : '#3d241c', roughness: 0.82, side: THREE.DoubleSide });
    R = humanoid({ mats: { torso: bodyM, arm: bodyM, leg: bodyM, boot: bodyM, head: bodyM, hand: bodyM }, bulk: cursed ? 1.22 : 0.96, hood: cursed ? null : cloakM }, H);
    legs = R.legs; arms = R.arms;
    if (cursed) {
      g.scale.setScalar(1.15);
      part(new THREE.BoxGeometry(.22, .035, .03), glowMat(3.4, 0.8, 5.2), 0, .02, .17, R.head).castShadow = false;
      for (const s of [-1, 1]) {
        const h = part(new THREE.ConeGeometry(.04, .28, 6), trimM, s * .15, .18, 0, R.head); h.rotation.z = -s * .45;
        part(new THREE.BoxGeometry(.18, .08, .22), trimM, 0, .08, 0, R.arms[s > 0 ? 1 : 0]);
      }
      // Espada longa amaldiçoada
      part(new THREE.BoxGeometry(.07, .02, 1.35), std({ color: '#c4b5fd', metalness: 0.9, roughness: 0.2, emissive: '#6d28d9', emissiveIntensity: 0.8 }), 0, 0, .72, R.hands[1]);
    } else {
      for (const s of [-1, 1]) part(new THREE.BoxGeometry(.04, .016, .02), glowMat(3.5, 2.2, 0.8), s * .055, .02, .15, R.head).castShadow = false;
      part(new THREE.BoxGeometry(.05, .014, .82), M.steel, 0, 0, .44, R.hands[1]);
    }
  } else if (type === 'troll' || type === 'minotaur' || type === 'abyss_demon' || type === 'magma_elem') {
    const isMin = type === 'minotaur', isDem = type === 'abyss_demon', isMag = type === 'magma_elem';
    const skin = std({
      color: isDem ? '#380e14' : isMag ? '#1e1918' : isMin ? '#523424' : '#4a6070',
      roughness: isMag ? 0.9 : 0.65, metalness: isMag ? 0.15 : 0.25,
      emissive: isMag ? '#ea580c' : isDem ? '#7f1d1d' : '#000000',
      emissiveIntensity: isMag ? 0.85 : isDem ? 0.45 : 0
    });
    const trim = std({ color: isDem ? '#f59e0b' : isMag ? '#fb923c' : '#8f9aa8', metalness: 0.82, roughness: 0.3 });
    R = humanoid({ mats: { torso: skin, arm: skin, leg: skin, boot: trim, head: skin, hand: skin }, bulk: 1.48 }, H);
    legs = R.legs; arms = R.arms;
    g.scale.setScalar(isDem ? 1.48 : isMin ? 1.42 : 1.38);
    const eyeC = isDem || isMag ? glowMat(5, 1.4, 0.2) : isMin ? glowMat(4.5, 0.6, 0.2) : glowMat(0.8, 3.2, 5);
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(.055, .025, .025), eyeC, s * .065, .03, .16, R.head).castShadow = false;
      if (isMin || isDem) {
        const horn = part(new THREE.ConeGeometry(.055, .44, 6), isDem ? trim : M.bone || trim, s * .19, .18, .04, R.head);
        horn.rotation.z = -s * (isMin ? 1.05 : 0.55); horn.rotation.x = 0.25;
      }
      if (type === 'troll') { // cristais de gelo nas costas/ombros
        part(new THREE.ConeGeometry(.08, .35, 5), glowMat(0.9, 2.6, 4.2), s * .24, .58, -.08, R.torso).rotation.z = -s * .4;
      }
    }
    if (isMag) {
      part(new THREE.OctahedronGeometry(.22, 0), glowMat(5, 1.8, 0.2), 0, .38, .12, R.torso).castShadow = false;
    }
    // Arma colossal (Machado de Minotauro / Espada Flamejante / Clava de Troll)
    const wepMat = isDem ? glowMat(5.2, 1.4, 0.3) : trim;
    part(new THREE.BoxGeometry(isMin ? .38 : .10, isMin ? .05 : .03, 1.45), wepMat, 0, 0, .72, R.hands[1]);
  } else if (type === 'gargoyle' || type === 'elder_wyvern') {
    const isWyv = type === 'elder_wyvern';
    const stone = std({ color: isWyv ? '#2d1218' : '#3a3f4a', roughness: isWyv ? 0.45 : 0.85, metalness: isWyv ? 0.35 : 0.18 });
    const wingM = std({ color: isWyv ? '#4c141d' : '#262a33', roughness: 0.78, side: THREE.DoubleSide });
    const eye = glowMat(isWyv ? 5 : 4.5, isWyv ? 2.2 : 0.5, 0.2);
    R = humanoid({ mats: { torso: stone, arm: stone, leg: stone, boot: stone, head: stone, hand: stone }, bulk: isWyv ? 1.35 : 1.12 }, H);
    legs = R.legs; arms = R.arms;
    g.scale.setScalar(isWyv ? 1.45 : 1.15);
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(.05, .025, .02), eye, s * .06, .03, .15, R.head).castShadow = false;
      const horn = part(new THREE.ConeGeometry(.045, .32, 5), stone, s * .14, .18, -.02, R.head);
      horn.rotation.z = -s * .5;
      // Asas de monstro (APENAS em monstros gárgula/wyvern — NUNCA no herói!)
      const w = part(new THREE.BoxGeometry(isWyv ? 1.4 : .95, isWyv ? .85 : .65, .05), wingM, s * (isWyv ? .82 : .58), .48, -.20, R.torso);
      w.rotation.y = -s * .35; w.rotation.z = s * .18;
    }
    if (isWyv) { const tail = part(new THREE.ConeGeometry(.14, 1.4, 6), stone, 0, .02, -.72, R.torso); tail.rotation.x = -1.2; }
  }

  return { g, mats, legs, arms, rig: R };
}
