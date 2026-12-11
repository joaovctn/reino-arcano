// Marcos Arquitetônicos 3D e Ambientação Única por Reino (v47.0 — #3):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { M } from '../core/materials.js';
// @imports-end
// Cada um dos 4 reinos abertos ganha arquitetura, obeliscos/pirâmides/espirais vulcânicas
// e tonalidade de terreno próprias ao atravessar o portal!

const propGroups = {};
let activePropRealm = 'valdoria';

function buildGroupForRealm(realmId) {
  if (propGroups[realmId]) return propGroups[realmId];
  const g = new THREE.Group();
  g.visible = false;

  if (realmId === 'borealis') {
    // ❄️ Terras Gélidas de Borealis: obeliscos de gelo translúcido, pilares rúnicos e neve cristalina
    const iceM = new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.18, metalness: 0.35, emissive: '#1e3a8a', emissiveIntensity: 0.45 });
    const snowStone = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 });
    const spots = [[28, 45], [-32, 48], [65, 95], [-72, 110], [110, -45], [-125, -80], [0, 190], [80, 210], [-85, 220], [0, 295]];
    for (let i = 0; i < spots.length; i++) {
      const [x, z] = spots[i], y = groundY(x, z), h = 9 + (i % 4) * 4;
      const ob = new THREE.Mesh(new THREE.ConeGeometry(1.8 + (i % 3) * 0.6, h, 6), i % 2 ? iceM : snowStone);
      ob.position.set(x, y + h / 2 - 0.5, z); ob.castShadow = true; g.add(ob);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 6, 18), iceM);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y + 0.6, z); g.add(ring);
    }
    // Halo de neve no horizonte próximo
    const frostDisk = new THREE.Mesh(
      new THREE.RingGeometry(42, 420, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#c8def2', transparent: true, opacity: 0.22, depthWrite: false })
    );
    frostDisk.position.y = 0.25;
    g.add(frostDisk);
  } else if (realmId === 'tarkan') {
    // 🏜️ Deserto de Tarkan Rubro: pirâmides escalonadas, obeliscos areníticos e anéis solares
    const sandM = new THREE.MeshStandardMaterial({ color: '#a85a32', roughness: 0.92, metalness: 0.05 });
    const goldM = new THREE.MeshStandardMaterial({ color: '#d4a94c', roughness: 0.3, metalness: 0.85 });
    const pyrs = [[85, 65, 24], [-95, 90, 28], [140, -120, 32], [-160, -145, 26], [0, -255, 36]];
    for (const [x, z, s] of pyrs) {
      const y = groundY(x, z);
      const p = new THREE.Mesh(new THREE.ConeGeometry(s, s * 0.85, 4), sandM);
      p.position.set(x, y + s * 0.4 - 1.5, z); p.rotation.y = Math.PI / 4; p.castShadow = true; g.add(p);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(s * 0.18, s * 0.16, 4), goldM);
      cap.position.set(x, y + s * 0.82 - 1.5, z); cap.rotation.y = Math.PI / 4; g.add(cap);
    }
    const obSpots = [[26, 38], [-26, 38], [52, -45], [-55, -52], [0, -160]];
    for (const [x, z] of obSpots) {
      const y = groundY(x, z);
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 13, 2.2), sandM);
      col.position.set(x, y + 6, z); col.castShadow = true; g.add(col);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.4, 4), goldM);
      tip.position.set(x, y + 13.7, z); tip.rotation.y = Math.PI / 4; g.add(tip);
    }
    const sandWash = new THREE.Mesh(
      new THREE.RingGeometry(42, 420, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#b46230', transparent: true, opacity: 0.26, depthWrite: false })
    );
    sandWash.position.y = 0.25;
    g.add(sandWash);
  } else if (realmId === 'abyss') {
    // 🌋 Abismo de Obsidiana: espirais negras pontiagudas, pilares vulcânicos e fissuras de magma brilhante
    const obsM = new THREE.MeshStandardMaterial({ color: '#14121a', roughness: 0.35, metalness: 0.72 });
    const lavaM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 1.1, 0.2) });
    const spires = [[30, 46], [-34, 46], [78, 72], [-88, 84], [48, -110], [-64, -125], [140, 140], [-145, 130], [0, 275], [35, 305], [-35, 305]];
    for (let i = 0; i < spires.length; i++) {
      const [x, z] = spires[i], y = groundY(x, z), h = 14 + (i % 4) * 5;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(2.4 + (i % 3) * 0.7, h, 5), obsM);
      sp.position.set(x, y + h / 2 - 1, z); sp.rotation.z = (i % 2 ? 1 : -1) * 0.14; sp.castShadow = true; g.add(sp);
      const vein = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 12).rotateX(-Math.PI / 2), lavaM);
      vein.position.set(x, y + 0.35, z); g.add(vein);
    }
    const ashWash = new THREE.Mesh(
      new THREE.RingGeometry(42, 420, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#2b0c10', transparent: true, opacity: 0.35, depthWrite: false })
    );
    ashWash.position.y = 0.25;
    g.add(ashWash);
  }

  scene.add(g);
  propGroups[realmId] = g;
  return g;
}

export function setRealmVisualProps(realmId = 'valdoria') {
  activePropRealm = realmId;
  for (const [id, grp] of Object.entries(propGroups)) {
    grp.visible = id === realmId;
  }
  if (realmId !== 'valdoria' && realmId !== 'lost_tower') {
    buildGroupForRealm(realmId).visible = true;
  }
  // Adapta cor das folhas/pinheiros para refletir o bioma do Reino ativo!
  if (M.leaves && M.pine) {
    if (realmId === 'borealis') { M.leaves.color.set('#b8d4e8'); M.pine.color.set('#8cb0cc'); }
    else if (realmId === 'tarkan') { M.leaves.color.set('#9e7442'); M.pine.color.set('#7a5934'); }
    else if (realmId === 'abyss') { M.leaves.color.set('#3d2226'); M.pine.color.set('#2b181c'); }
    else { M.leaves.color.set('#ffffff'); M.pine.color.set('#ffffff'); }
  }
}

export function getActiveRealmPropsId() { return activePropRealm; }
