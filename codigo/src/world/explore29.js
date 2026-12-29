// Exploração estilo mundo aberto (v29.0):
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from '../meta/talents.js';
import { M } from '../core/materials.js';
import { CAMPFIRES, CRYSTAL_VEINS, RUINS, WATCHTOWERS, restTimeOf, ruinMatchesElement, towerReached } from './explore29calc.js';
import { groundY } from './buildings.js';
import { scene } from '../core/engine.js';
import { rand, rv } from '../core/math.js';
import { LAKE, WATER } from './mapdata.js';
import { S, player, stats } from '../state.js';
import { COOK_RECIPES } from '../meta/meta29calc.js';
import { day } from '../core/daynight.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { cookDish } from '../meta/meta29.js';
import { V, distXZ } from '../core/util.js';
import { dust, fire, glow } from '../fx/particles.js';
import { spawnEnemy } from '../enemies/enemies.js';
import { reveal } from './travel.js';
import { online } from '../online/state.js';
import { flatForward, mageHands } from '../magic/spells.js';
// @imports-end
// #6 Torres de Vigia · #7 Fogueiras (descansar/hora + #16 Culinária) · #8 Vida selvagem · #9 Ruínas elementais · #10 Veios de cristal

let built = false;
const towers = [], fires = [], ruins = [], veins = [], birds = [], fishes = [];
let fireBtn = null, fireOv = null;

function buildWorld29() {
  built = true;
  meta.towers ??= []; meta.ruins ??= []; meta.veins ??= {};
  const stoneM = M.stone, goldM = M.gold;
  const beaconOff = new THREE.MeshStandardMaterial({ color: '#475569', emissive: '#1e293b', roughness: .4 });
  const beaconOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.8, 5.2) });

  // #6 Torres de Vigia
  for (const t of WATCHTOWERS) {
    const g = new THREE.Group(), gy = groundY(t.x, t.z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, t.h, 8), stoneM); col.position.y = t.h / 2; col.castShadow = true; g.add(col);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 1.2, 8), stoneM); top.position.y = t.h; g.add(top);
    const done = meta.towers.includes(t.id);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), done ? beaconOn : beaconOff.clone()); crystal.position.y = t.h + 2.4; g.add(crystal);
    g.position.set(t.x, gy, t.z); scene.add(g);
    towers.push({ ...t, gy, g, crystal, done });
  }

  // #7 Fogueiras
  const logGeo = new THREE.CylinderGeometry(.12, .14, 1.4, 6);
  for (const c of CAMPFIRES) {
    const g = new THREE.Group(), gy = groundY(c.x, c.z);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(logGeo, M.wood); l.position.y = .15; l.rotation.set(Math.PI / 2, i * .78, 0); g.add(l); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.24), stoneM); s.position.set(Math.cos(a) * .9, .15, Math.sin(a) * .9); g.add(s); }
    g.position.set(c.x, gy, c.z); scene.add(g);
    fires.push({ ...c, gy, g });
  }

  // #9 Ruínas Elementais
  const elemCol = { fire: '#ef4444', ice: '#38bdf8', bolt: '#a855f7' };
  for (const r of RUINS) {
    const g = new THREE.Group(), gy = groundY(r.x, r.z), done = meta.ruins.includes(r.id);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 2.2, 6), stoneM); ped.position.y = 1.1; g.add(ped);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(.65), new THREE.MeshBasicMaterial({ color: done ? '#4ade80' : elemCol[r.elem] })); orb.position.y = 3.1; g.add(orb);
    g.position.set(r.x, gy, r.z); scene.add(g);
    ruins.push({ ...r, gy, g, orb, done });
  }

  // #10 Veios de Cristal nas montanhas
  const cMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 3.2, 4.5) });
  const today = new Date().toISOString().slice(0, 10);
  for (const v of CRYSTAL_VEINS) {
    const g = new THREE.Group(), gy = groundY(v.x, v.z);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(.45, 1.8 + i * .3, 5), cMat);
      m.position.set(Math.cos(i * 1.6) * .7, .8, Math.sin(i * 1.6) * .7); m.rotation.z = (i - 1.5) * .25; g.add(m);
    }
    const mined = meta.veins[v.id] === today;
    g.visible = !mined; g.position.set(v.x, gy, v.z); scene.add(g);
    veins.push({ ...v, gy, g, mined });
  }

  // #8 Vida selvagem: pássaros e peixes no lago
  const birdMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: .6 });
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(.22, .65, 4).rotateX(Math.PI / 2), birdMat);
    const a = rand(0, Math.PI * 2), r = rand(35, 140);
    b.position.set(Math.cos(a) * r, groundY(Math.cos(a) * r, Math.sin(a) * r) + rand(8, 22), Math.sin(a) * r);
    scene.add(b);
    birds.push({ m: b, a, r, h: b.position.y, spd: rand(.2, .45) });
  }
  const fishMat = new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: .3 });
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(.18, .6, 5).rotateX(Math.PI / 2), fishMat);
    const a = rand(0, Math.PI * 2), r = rand(8, LAKE.r * .75);
    f.position.set(LAKE.x + Math.cos(a) * r, WATER - .45, LAKE.z + Math.sin(a) * r);
    scene.add(f);
    fishes.push({ m: f, a, r, spd: rand(.15, .35) });
  }

  // Botão discreto de fogueira (só aparece perto de uma fogueira)
  fireBtn = document.createElement('button');
  fireBtn.id = 'firebtn'; fireBtn.textContent = '🔥 Fogueira';
  fireBtn.style.cssText = 'position:fixed;left:50%;bottom:154px;transform:translateX(-50%);z-index:20;display:none;padding:8px 16px;border-radius:999px;background:#7c2d12ee;color:#fff;border:2px solid #fdba74;font:700 14px system-ui';
  fireBtn.onclick = e => { e.stopPropagation(); openCampfireUi(); };
  document.body.appendChild(fireBtn);
}

export function openCampfireUi() {
  if (!fireOv) {
    fireOv = document.createElement('div');
    fireOv.style.cssText = 'position:fixed;inset:0;z-index:85;display:grid;place-items:center;background:#000a';
    document.body.appendChild(fireOv);
  }
  fireOv.hidden = false; S.paused = true;
  fireOv.innerHTML = `<div style="width:min(460px,92vw);max-height:85vh;overflow:auto;background:#140e2bf5;border:1px solid #f59e0b;border-radius:16px;padding:16px;color:#fff;font:14px system-ui">
    <h3 style="margin:0 0 8px">🔥 Fogueira — Descansar e Cozinhar</h3>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
      <button data-rest="dawn" class="alt">🌅 Amanhecer</button>
      <button data-rest="noon" class="alt">☀️ Meio-dia</button>
      <button data-rest="night" class="alt">🌙 Noite</button>
    </div>
    <b style="display:block;margin-bottom:6px">🍲 Culinária (buffs de 3 min)</b>
    <div style="display:grid;gap:6px">${COOK_RECIPES.map(r => `<button data-cook="${r.id}" class="alt" style="text-align:left;padding:8px 10px">${r.icon} <b>${r.name}</b> · ${r.cost} 💎<br><small style="opacity:.8">${r.desc}</small></button>`).join('')}</div>
    <button id="fireclose" style="width:100%;margin-top:12px">Fechar</button>
  </div>`;
  fireOv.querySelectorAll('[data-rest]').forEach(b => b.onclick = () => {
    day.t = restTimeOf(b.dataset.rest);
    stats.hp = stats.maxHp; stats.mp = 100;
    sound.pickup?.();
    banner('🔥 Você descansou na fogueira! Vida e mana cheias.', 2.2);
    fireOv.hidden = true; S.paused = false;
  });
  fireOv.querySelectorAll('[data-cook]').forEach(b => b.onclick = () => {
    if (cookDish(b.dataset.cook)) { fireOv.hidden = true; S.paused = false; }
  });
  fireOv.querySelector('#fireclose').onclick = () => { fireOv.hidden = true; S.paused = false; };
}

// #9 e #10: chamado por magias/explosões para resolver ruínas e quebrar veios de cristal
export function hitExplore29(pos, elem, radius = 10) {
  if (!built || S.dungeon || S.ar) return;
  for (const r of ruins) {
    if (r.done || distXZ(pos, r) > radius) continue;
    if (ruinMatchesElement(r, elem)) {
      r.done = true; r.orb.material.color.set('#4ade80');
      meta.ruins.push(r.id); meta.crystals += 20; saveMeta();
      dust(V(r.x, r.gy + 2, r.z), 16, 4, 4); sound.perk?.();
      banner(`🏛️ Ruína resolvida: ${r.name}! +20 💎`, 3);
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  for (const v of veins) {
    if (v.mined || distXZ(pos, v) > radius) continue;
    v.mined = true; v.g.visible = false;
    meta.veins[v.id] = today; meta.crystals += 8; saveMeta();
    dust(V(v.x, v.gy + 1, v.z), 14, 3, 4); sound.pickup?.();
    banner('💎 Veio de cristal minerado! +8 💎', 2.4);
    if (Math.random() < .5) spawnEnemy('golem', { x: v.x + 6, z: v.z + 6 });
  }
}

// quem não é mago não tem fogo, gelo nem raio: o golpe dado de frente resolve a ruína e quebra o veio
export function exploreStrike(reach) {
  if (!built || online.on || mageHands()) return;
  const f = flatForward();
  for (const o of [...ruins, ...veins]) {
    if (o.done || o.mined) continue; const dx = o.x - player.x, dz = o.z - player.z, d = Math.hypot(dx, dz);
    if (d < reach && (d < 2.5 || (dx * f.x + dz * f.z) / d > .7)) return hitExplore29(V(o.x, 0, o.z), o.elem, 1);
  }
}

export function updateExplore29(dt, now) {
  if (!built && S.playing) buildWorld29();
  if (!built) return;
  const show = S.playing && !S.dungeon && !S.ar;
  const py = groundY(player.x, player.z) + (player.jump || 0) + (player.fly || 0);

  // #6 Torres de Vigia
  for (const t of towers) {
    t.g.visible = show;
    if (!show) continue;
    t.crystal.rotation.y += dt * 1.4;
    if (!t.done && towerReached(player.x, py, player.z, t, t.gy)) {
      t.done = true; t.crystal.material.color.setRGB(1.2, 3.8, 5.2);
      meta.towers.push(t.id); meta.crystals += 15; saveMeta();
      reveal(t.x, t.z, 260); sound.perk?.();
      banner(`🗼 ${t.name} ativada! Mapa da região revelado +15 💎`, 3.5);
    }
  }

  // #7 Fogueiras
  let nearFire = false;
  for (const c of fires) {
    c.g.visible = show;
    if (!show) continue;
    const d = distXZ(player, c);
    if (d < 45 && Math.random() < .35) fire(V(c.x, c.gy + .35, c.z), 1, .3, 2, .9, .5);
    if (d < 4.8 && !S.paused) nearFire = true;
  }
  if (fireBtn) fireBtn.style.display = nearFire ? '' : 'none';

  // #9 Ruínas e #10 Veios
  for (const r of ruins) { r.g.visible = show; if (show) r.orb.rotation.y += dt * 1.5; }
  for (const v of veins) v.g.visible = show && !v.mined;

  // #8 Vida selvagem (pássaros, peixes e vagalumes à noite)
  for (const b of birds) {
    b.m.visible = show; if (!show) continue;
    b.a += b.spd * dt;
    b.m.position.set(Math.cos(b.a) * b.r, b.h + Math.sin(now / 500 + b.a) * 1.8, Math.sin(b.a) * b.r);
    b.m.rotation.y = -b.a;
  }
  for (const f of fishes) {
    f.m.visible = show; if (!show) continue;
    f.a += f.spd * dt;
    f.m.position.set(LAKE.x + Math.cos(f.a) * f.r, WATER - .45, LAKE.z + Math.sin(f.a) * f.r);
    f.m.rotation.y = -f.a;
  }
  if (show && day.night > .5 && Math.random() < .25) {
    const fx = player.x + rv(24), fz = player.z + rv(24);
    glow.add(fx, groundY(fx, fz) + rand(.6, 3.2), fz, rv(.4), rand(.2, .6), rv(.4), 1.4, .22, .05, [2.5, 3.5, .8], [.8, 1.2, .2], .9, 0, 0);
  }
}
