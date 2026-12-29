// v37.0 — 10 Novidades Cósmicas (Gravidade Zero, Gancho Arcano, Espelho Dimensional, Arco Celestial,
// @imports-begin
import { oldPower } from '../magic/spells.js';
// @imports-end
// Eclipse Solar Real, Prisão de Cristais, Colosso Guardião Aliado, Sinfonia Rúnica, Radar de Tesouro, Câmera Drone 360°)
import * as THREE from 'three';
import {
  BOW_CFG, DRONE_CFG, ECLIPSE_CFG, GRAPPLE_CFG, GUARDIAN_CFG, MIRROR_CFG, PRISON_CFG,
  SYMPHONY_NOTES, TREASURE_CFG, ZEROG_CFG, bowLineHit, checkSymphonyInput, clampInsidePrison,
  droneCameraPos, eclipseBonuses, generateSymphonySeq, grappleStep, inZeroGDome, mirrorHits,
  prisonPillarCoords, treasurePulseRate, treasureTempLabel
} from './epic37calc.js';
import { camera, scene } from '../core/engine.js';
import { S, mods, player, stats } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { groundY } from './buildings.js';
import { aimPoint } from '../aim.js';
import { cd, center, withKind } from '../magic/spells.js';
import { damageEnemy, enemies, hurtArea } from '../enemies/enemies.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { meta, saveMeta } from '../meta/talents.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { glow, sparks } from '../fx/particles.js';
import { impact, inkFrame } from '../fx/impact.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { applyBlast } from '../fx/physics.js';
import { rubble } from '../fx/rubble.js';
import { rollItem } from '../meta/gearcalc.js';

function disposeObj(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
}

// ============================================================
// #1 DOMO DE GRAVIDADE ZERO (ANTIGRAVIDADE 10 s)
// ============================================================
const zeroG = { center: null, t: 0, mesh: null, cd: 0 };

export function castZeroGravity() {
  const now = performance.now();
  if (now - zeroG.cd < ZEROG_CFG.cd) { banner('🪐 Domo de Gravidade Zero recarregando...', 1.4); return; }
  zeroG.cd = now; zeroG.t = ZEROG_CFG.dur;
  zeroG.center = V(player.x, groundY(player.x, player.z), player.z);
  disposeObj(zeroG.mesh);
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(ZEROG_CFG.radius, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 4.5), transparent: true, opacity: 0.22, side: THREE.DoubleSide, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(ZEROG_CFG.radius - 0.8, ZEROG_CFG.radius, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 3.6, 6.0), transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.position.y = 0.2;
  g.add(dome, ring); g.position.copy(zeroG.center); scene.add(g); zeroG.mesh = g;
  shockRing(zeroG.center, [1.2, 3.5, 6.0], 2, ZEROG_CFG.radius, 0.8, 0.4);
  sound.wave?.();
  banner('🪐 DOMO DE GRAVIDADE ZERO! Inimigos e escombros flutuam no ar (10s)!', 2.8);
}

// ============================================================
// #2 GANCHO ARCANO (GRAPPLE ESTILO AoT / HOMEM-ARANHA)
// ============================================================
const grapple = { on: false, target: null, line: null, cd: 0 };

export function castArcaneGrapple() {
  const now = performance.now();
  if (now - grapple.cd < GRAPPLE_CFG.cd) return;
  const pt = aimPoint(center()).clone();
  const d = Math.hypot(pt.x - player.x, pt.z - player.z);
  if (d > GRAPPLE_CFG.maxDist) {
    const dir = pt.clone().sub(V(player.x, groundY(player.x, player.z), player.z)).normalize();
    pt.set(player.x + dir.x * GRAPPLE_CFG.maxDist, groundY(player.x + dir.x * GRAPPLE_CFG.maxDist, player.z + dir.z * GRAPPLE_CFG.maxDist) + 8, player.z + dir.z * GRAPPLE_CFG.maxDist);
  } else {
    pt.y = Math.max(pt.y, groundY(pt.x, pt.z) + 4);
  }
  grapple.cd = now; grapple.on = true; grapple.target = pt;
  disposeObj(grapple.line);
  const geo = new THREE.BufferGeometry().setFromPoints([V(player.x, groundY(player.x, player.z) + 2, player.z), pt]);
  grapple.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
  scene.add(grapple.line);
  sound.zap?.();
  triggerFovPunch(6, 0.5);
  banner('🧲 GANCHO ARCANO! Voando até o alvo!', 1.5);
}

// ============================================================
// #3 ESPELHO DIMENSIONAL (REFLETOR DE MAGIAS 2×)
// ============================================================
const mirror = { pos: null, normal: new THREE.Vector3(0, 0, 1), t: 0, mesh: null, cd: 0 };

export function castDimensionalMirror() {
  const now = performance.now();
  if (now - mirror.cd < MIRROR_CFG.cd) { banner('🪞 Espelho Dimensional recarregando...', 1.4); return; }
  mirror.cd = now; mirror.t = MIRROR_CFG.dur;
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  mirror.normal.copy(dir);
  mirror.pos = V(player.x + dir.x * 5.5, groundY(player.x + dir.x * 5.5, player.z + dir.z * 5.5), player.z + dir.z * 5.5);
  disposeObj(mirror.mesh);
  const g = new THREE.Group();
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(MIRROR_CFG.width, MIRROR_CFG.height),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.8, 5.5), transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(MIRROR_CFG.width + 0.4, MIRROR_CFG.height + 0.4, 0.25),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.5, 1.2), wireframe: true, fog: false })
  );
  g.add(pane, frame);
  g.position.set(mirror.pos.x, mirror.pos.y + MIRROR_CFG.height * 0.5, mirror.pos.z);
  g.rotation.y = Math.atan2(dir.x, dir.z);
  scene.add(g); mirror.mesh = g;
  sound.perk?.();
  banner('🪞 ESPELHO DIMENSIONAL! Reflete projéteis com 2× de dano (8s)!', 2.4);
}

export function checkMirrorReflect(pos, dmg, ownerEnemy) {
  if (mirror.t <= 0 || !mirror.pos) return false;
  if (!mirrorHits(mirror.pos, mirror.normal, pos)) return false;
  sparks(pos, 26, [2, 4.5, 6], 12);
  shockRing(pos, [2, 4.5, 6], 0.5, 8, 0.45, 0.3);
  sound.zap?.();
  if (ownerEnemy?.alive) {
    damageEnemy(ownerEnemy, dmg * MIRROR_CFG.dmgMul, mirror.pos, 18);
    banner('🪞 MAGIA REFLETIDA COM 2× DE DANO!', 1.8);
  }
  return true;
}

// ============================================================
// #4 ARCO CELESTIAL (DISPARO PERFURANTE + CHUVA DE 20 FLECHAS)
// ============================================================
let bowCd = 0;

export function castCelestialBow() {
  const now = performance.now();
  if (now - bowCd < BOW_CFG.cd) { banner('🏹 Arco Celestial recarregando...', 1.4); return; }
  bowCd = now;
  const from = V(player.x, groundY(player.x, player.z) + 2, player.z);
  const tgt = aimPoint(center()).clone();
  tgt.y = groundY(tgt.x, tgt.z);
  const dir = tgt.clone().sub(from); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  // Raio perfurante dourado em linha reta
  for (let d = 3; d < Math.min(BOW_CFG.range, from.distanceTo(tgt) + 6); d += 2.2) {
    glow.add(from.x + dir.x * d, from.y, from.z + dir.z * d, rv(0.4), rv(0.4), rv(0.4), 0.55, 0.45, 0.08, [6, 4.8, 1.2], [4, 2.2, 0.4], 1, 0, 0);
  }
  for (const e of enemies) {
    if (e.alive && bowLineHit(from, dir, e.pos)) {
      damageEnemy(e, BOW_CFG.pierceDmg * mods.dmg, from, 16);
    }
  }
  // Chuva de 20 flechas luminosas no destino
  shockRing(tgt, [6, 4.8, 1.2], 2, BOW_CFG.rainR + 2, 0.9, 0.4);
  for (let i = 0; i < BOW_CFG.rainCount; i++) {
    setTimeout(() => {
      if (!S.playing) return;
      const p = tgt.clone().add(V(rv(BOW_CFG.rainR), 0, rv(BOW_CFG.rainR)));
      p.y = groundY(p.x, p.z);
      beam(p, [6, 4.8, 1.2], 32, 0.65, 0.25);
      sparks(p, 8, [6, 4.8, 1.2], 8);
      if (i % 4 === 0) withKind('lightning', () => hurtArea(p, 5, BOW_CFG.rainDmg * 0.45 * mods.dmg, 6, true));
    }, i * 45);
  }
  triggerFovPunch(7, 0.6);
  sound.zap?.(); sound.perk?.();
  banner('🏹 ARCO CELESTIAL! Flecha perfurante + chuva de 20 flechas de luz!', 2.6);
}

// ============================================================
// #5 RITUAL DO ECLIPSE SOLAR REAL (2× CRISTAIS + COROA SOLAR)
// ============================================================
const eclipse = { t: 0, mesh: null, cd: 0 };
export const eclipseDmgMul = () => eclipseBonuses(eclipse.t > 0).dmgMul;
export const eclipseCrystalMul = () => eclipseBonuses(eclipse.t > 0).crystalMul;

export function castSolarEclipse() {
  const now = performance.now();
  if (now - eclipse.cd < ECLIPSE_CFG.cd) { banner('🌑 Eclipse Solar recarregando...', 1.4); return; }
  eclipse.cd = now; eclipse.t = ECLIPSE_CFG.dur;
  impact.darkT = Math.max(impact.darkT || 0, ECLIPSE_CFG.dur);
  disposeObj(eclipse.mesh);
  const g = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 18), new THREE.MeshBasicMaterial({ color: '#050208', fog: false }));
  const corona = new THREE.Mesh(
    new THREE.RingGeometry(14.2, 22, 48),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.2, 0.6), transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  g.add(moon, corona);
  scene.add(g); eclipse.mesh = g;
  inkFrame(0.08, '#04010c', '#fbbf24');
  sound.wave?.(); sound.perk?.();
  banner('🌑 ECLIPSE SOLAR! Céu escurecido, +35% poder cósmico e 2× cristais (18s)!', 3.2);
}

// ============================================================
// #6 PRISÃO DE CRISTAIS (JAULA RÚNICA DE 8 PILARES)
// ============================================================
const prison = { center: null, t: 0, mesh: null, cd: 0, shockT: 0 };

export function castCrystalPrison() {
  const now = performance.now();
  if (now - prison.cd < PRISON_CFG.cd) { banner('💎 Prisão de Cristais recarregando...', 1.4); return; }
  prison.cd = now; prison.t = PRISON_CFG.dur; prison.shockT = 0;
  const pt = aimPoint(center()).clone(); pt.y = groundY(pt.x, pt.z);
  prison.center = pt;
  disposeObj(prison.mesh);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: new THREE.Color(2.2, 0.8, 4.5), transparent: true, opacity: 0.82, roughness: 0.2 });
  const geo = new THREE.ConeGeometry(0.9, 9.5, 6);
  for (const c of prisonPillarCoords(pt.x, pt.z)) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(c.x, groundY(c.x, c.z) + 4.5, c.z);
    g.add(m);
  }
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(PRISON_CFG.radius, 0.22, 8, 40).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.4, 6.0), blending: THREE.AdditiveBlending, fog: false })
  );
  ring.position.set(pt.x, pt.y + 4.5, pt.z);
  g.add(ring); scene.add(g); prison.mesh = g;
  shockRing(pt, [3.2, 1.2, 6.0], 1, PRISON_CFG.radius + 2, 0.6, 0.35);
  sound.perk?.();
  banner('💎 PRISÃO DE CRISTAIS! Inimigos presos na jaula rúnica (9s)!', 2.4);
}

// ============================================================
// #7 COLOSSO GUARDIÃO ALIADO (12 METROS)
// ============================================================
const guardian = { mesh: null, pos: null, t: 0, stompT: 0, cd: 0 };

export function castAlliedColossus() {
  const now = performance.now();
  if (now - guardian.cd < GUARDIAN_CFG.cd) { banner('🗿 Colosso Guardião recarregando...', 1.4); return; }
  guardian.cd = now; guardian.t = GUARDIAN_CFG.dur; guardian.stompT = 0.8;
  const pt = V(player.x + 8, groundY(player.x + 8, player.z + 8), player.z + 8);
  guardian.pos = pt.clone();
  disposeObj(guardian.mesh);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', emissive: new THREE.Color(1.4, 2.8, 5.5), transparent: true, opacity: 0.86, roughness: 0.35 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.5, 2.8), mat); torso.position.y = 7.2;
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 5, 7), fog: false })); head.position.y = 11.2;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.5, 1.6), mat); legL.position.set(-1.3, 2.25, 0);
  const legR = legL.clone(); legR.position.x = 1.3;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.0, 1.3), mat); armL.position.set(-3.1, 7.0, 0);
  const armR = armL.clone(); armR.position.x = 3.1;
  g.add(torso, head, legL, legR, armL, armR);
  g.position.copy(pt); scene.add(g); guardian.mesh = g;
  shockRing(pt, [1.5, 3.5, 6.0], 2, 22, 0.8, 0.4);
  sound.boom?.(pt);
  banner('🗿 COLOSSO GUARDIÃO INVOCADO! Ele esmaga inimigos por 20s!', 2.8);
}

// ============================================================
// #8 SINFONIA RÚNICA (MINI-JOGO DE RITMO DE 4 NOTAS)
// ============================================================
let invincibleUntil = 0;
export const isSymphonyInvincible = () => performance.now() < invincibleUntil;

export function openRunicSymphony() {
  let ov = document.getElementById('symov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'symov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const seq = generateSymphonySeq();
  let step = 0;
  const draw = (msg = 'Toque as 4 runas na ordem certa!') => {
    const seqHtml = seq.map((id, i) => {
      const n = SYMPHONY_NOTES.find(x => x.id === id);
      return `<span style="display:inline-block;padding:6px 10px;margin:0 4px;border-radius:10px;font-size:22px;background:${i < step ? '#16a34a' : i === step ? '#f59e0b' : '#ffffff18'}">${n.icon}</span>`;
    }).join('');
    ov.innerHTML = `<h2>🎵 Sinfonia Rúnica</h2>
      <p class="small">${msg}</p>
      <div style="margin:12px 0">${seqHtml}</div>
      <div class="row" style="justify-content:center;gap:10px;margin:12px 0">
        ${SYMPHONY_NOTES.map(n => `<button class="alt" data-sn="${n.id}" style="font-size:26px;padding:12px 16px">${n.icon}<br><small style="font-size:11px">${n.name}</small></button>`).join('')}
      </div>
      <button class="alt" id="symclose">Fechar</button>`;
    for (const b of ov.querySelectorAll('[data-sn]')) b.onclick = () => {
      const res = checkSymphonyInput(seq, step, b.dataset.sn);
      if (!res.ok) {
        step = 0; sound.hurt?.();
        draw('❌ Errou a nota! Tente a sequência de novo!');
        return;
      }
      step++; sound.perk?.();
      if (res.done) {
        ov.hidden = true;
        stats.hp = stats.maxHp; stats.mp = 100;
        for (const k in cd) cd[k] = 0;
        invincibleUntil = performance.now() + 6000;
        shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), [6, 5, 1.5], 1, 28, 0.9, 0.45);
        banner('🎵 SINFONIA PERFEITA! Vida e mana 100%, recargas zeradas e 6s invencível!', 3.2);
      } else {
        draw(`✅ Nota ${step}/4 certa!`);
      }
    };
    ov.querySelector('#symclose').onclick = () => { ov.hidden = true; };
  };
  draw(); ov.hidden = false;
}

// ============================================================
// #9 RADAR DE TESOURO ENTERRADO (QUENTE / FRIO)
// ============================================================
const treasure = { on: false, pos: null, pulseT: 0, hud: null };

export function toggleTreasureRadar() {
  if (treasure.on) {
    treasure.on = false; if (treasure.hud) treasure.hud.hidden = true;
    banner('🧭 Radar de Tesouro desligado.', 1.4);
    return;
  }
  const a = Math.random() * Math.PI * 2;
  const r = rand(TREASURE_CFG.minR, TREASURE_CFG.maxR);
  const x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r;
  treasure.on = true; treasure.pos = V(x, groundY(x, z), z); treasure.pulseT = 0;
  if (!treasure.hud) {
    const h = document.createElement('div'); h.id = 'treashud';
    h.style.cssText = 'position:fixed;top:96px;left:50%;transform:translateX(-50%);z-index:44;padding:6px 14px;border-radius:12px;background:#140e2bdd;border:1px solid #f59e0b;color:#fde68a;font:700 13px system-ui;cursor:pointer';
    h.onclick = () => checkTreasureDig(V(player.x, groundY(player.x, player.z), player.z));
    document.body.appendChild(h); treasure.hud = h;
  }
  treasure.hud.hidden = false;
  banner('🧭 RADAR DE TESOURO LIGADO! Siga os pulsos e cave com Terremoto ou Meteoro!', 3.0);
}

export function checkTreasureDig(pos) {
  if (!treasure.on || !treasure.pos || !pos) return false;
  if (distXZ(pos, treasure.pos) > TREASURE_CFG.digR) return false;
  treasure.on = false; if (treasure.hud) treasure.hud.hidden = true;
  const bonus = TREASURE_CFG.rewardCrystals * eclipseCrystalMul();
  meta.crystals += bonus;
  const item = rollItem(2);
  if (meta.inv.length < 24) meta.inv.push(item);
  saveMeta();
  shockRing(treasure.pos, [6, 4.8, 1.2], 1, 24, 0.9, 0.45);
  beam(treasure.pos, [6, 4.8, 1.2], 120, 4, 1.1);
  sound.perk?.();
  toast('🧰 TESOURO LENDÁRIO!', `+${bonus} 💎 e ${item.name}!`);
  banner(`🧰 TESOURO DESENTERRADO! +${bonus} 💎 + ${item.name}!`, 3.4);
  return true;
}

// ============================================================
// #10 CÂMERA DRONE LIVRE 360° (CÂMERA LENTA 15%)
// ============================================================
const drone = { on: false, yaw: 0, pitch: 0.35, dist: 22, focus: null, bar: null };
export const isDroneCamActive = () => drone.on;

export function toggleDroneCam() {
  drone.on = !drone.on;
  if (drone.on) {
    drone.focus = V(player.x, groundY(player.x, player.z) + 2, player.z);
    drone.yaw = player.yaw; drone.pitch = 0.35; drone.dist = 22;
    S.cine = true;
    if (!drone.bar) {
      const b = document.createElement('div'); b.id = 'dronebar';
      b.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:72;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;background:#0e0a24ee;padding:8px 12px;border-radius:14px;border:1px solid #38bdf8';
      b.innerHTML = '<button class="alt" id="drL">⬅️ Girar</button><button class="alt" id="drR">➡️ Girar</button><button class="alt" id="drIn">🔍 +</button><button class="alt" id="drOut">🔍 −</button><button class="alt" id="drExit">❌ Sair Drone</button>';
      document.body.appendChild(b);
      b.querySelector('#drL').onclick = () => { drone.yaw -= 0.45; };
      b.querySelector('#drR').onclick = () => { drone.yaw += 0.45; };
      b.querySelector('#drIn').onclick = () => { drone.dist = Math.max(DRONE_CFG.minDist, drone.dist - 5); };
      b.querySelector('#drOut').onclick = () => { drone.dist = Math.min(DRONE_CFG.maxDist, drone.dist + 5); };
      b.querySelector('#drExit').onclick = () => toggleDroneCam();
      drone.bar = b;
    }
    drone.bar.hidden = false;
    banner('🎥 CÂMERA DRONE 360°! Tempo em câmera lenta — gire à vontade!', 2.6);
  } else {
    S.cine = false; S.slowmo = 0;
    if (drone.bar) drone.bar.hidden = true;
    banner('🎥 Câmera normal restaurada.', 1.4);
  }
}

// ============================================================
// MODAL CÓSMICO v37 (chamado direto do Arsenal Épico 🌀)
// ============================================================
export function openEpic37Modal() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  let ov = document.getElementById('epic37ov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'epic37ov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const items = [
    ['zerog', '🪐', 'Gravidade Zero', 'Domo que faz tudo flutuar (10s)'],
    ['grapple', '🧲', 'Gancho Arcano', 'Puxa você voando até a mira'],
    ['mirror', '🪞', 'Espelho Dimensional', 'Reflete magias com 2× dano (8s)'],
    ['bow', '🏹', 'Arco Celestial', 'Flecha perfurante + chuva de 20 flechas'],
    ['eclipse', '🌑', 'Eclipse Solar', 'Escurece o céu + 2× cristais (18s)'],
    ['prison', '💎', 'Prisão de Cristais', 'Jaula de 8 pilares na mira (9s)'],
    ['colossus', '🗿', 'Colosso Guardião', 'Gigante aliado de 12 m (20s)'],
    ['symphony', '🎵', 'Sinfonia Rúnica', 'Ritmo: cura 100% + zera recargas'],
    ['radar', '🧭', treasure.on ? 'Desligar Radar' : 'Radar de Tesouro', 'Ache baús lendários enterrados'],
    ['drone', '🎥', drone.on ? 'Sair Câmera Drone' : 'Câmera Drone 360°', 'Órbita livre em câmera lenta']
  ];
  ov.innerHTML = `<h2>🌌 Poderes Cósmicos v37</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;max-width:540px;margin:10px auto">
      ${items.map(([id, ic, nm, ds]) => `<button class="alt" data-e37="${id}" style="padding:9px;text-align:center"><div style="font-size:22px">${ic}</div><b>${nm}</b><br><small style="opacity:.8">${ds}</small></button>`).join('')}
    </div>
    <button class="alt" id="e37close">Fechar</button>`;
  for (const b of ov.querySelectorAll('[data-e37]')) b.onclick = () => {
    ov.hidden = true;
    const id = b.dataset.e37;
    if (id === 'zerog') castZeroGravity();
    else if (id === 'grapple') castArcaneGrapple();
    else if (id === 'mirror') castDimensionalMirror();
    else if (id === 'bow') castCelestialBow();
    else if (id === 'eclipse') castSolarEclipse();
    else if (id === 'prison') castCrystalPrison();
    else if (id === 'colossus') castAlliedColossus();
    else if (id === 'symphony') openRunicSymphony();
    else if (id === 'radar') toggleTreasureRadar();
    else if (id === 'drone') toggleDroneCam();
  };
  ov.querySelector('#e37close').onclick = () => { ov.hidden = true; };
  ov.hidden = false;
}

// ============================================================
// LOOP DE ATUALIZAÇÃO (chamado em main.js)
// ============================================================
export function updateEpic37(dt) {
  if (!S.playing) return;

  // #1 Domo de Gravidade Zero
  if (zeroG.t > 0 && zeroG.center) {
    zeroG.t -= dt;
    if (zeroG.mesh) zeroG.mesh.rotation.y += dt * 0.4;
    for (const e of enemies) {
      if (e.alive && inZeroGDome(zeroG.center, e.pos)) {
        e.air = true;
        e.vel.y = Math.max(e.vel.y, ZEROG_CFG.lift * 0.65);
      }
    }
    for (const r of rubble) {
      if (r.mesh && inZeroGDome(zeroG.center, r.mesh.position)) {
        r.mesh.position.y += ZEROG_CFG.lift * dt * 0.6;
      }
    }
    if (inZeroGDome(zeroG.center, player)) player.jump = Math.min(22, (player.jump || 0) + dt * 4.5);
    if (zeroG.t <= 0) { disposeObj(zeroG.mesh); zeroG.mesh = null; zeroG.center = null; }
  }

  // #2 Gancho Arcano
  if (grapple.on && grapple.target) {
    const cur = { x: player.x, y: groundY(player.x, player.z) + (player.jump || 0), z: player.z };
    const next = grappleStep(cur, grapple.target, dt);
    player.x = next.x; player.z = next.z;
    player.jump = Math.max(0, next.y - groundY(next.x, next.z));
    if (grapple.line) {
      const posArr = grapple.line.geometry.attributes.position;
      posArr.setXYZ(0, player.x, next.y + 1.5, player.z);
      posArr.needsUpdate = true;
    }
    if (next.done) {
      grapple.on = false; disposeObj(grapple.line); grapple.line = null; grapple.target = null;
      shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), [1.5, 3.8, 6], 0.5, 6, 0.4, 0.3);
    }
  }

  // #3 Espelho Dimensional
  if (mirror.t > 0) {
    mirror.t -= dt;
    if (mirror.t <= 0) { disposeObj(mirror.mesh); mirror.mesh = null; mirror.pos = null; }
  }

  // #5 Eclipse Solar Real
  if (eclipse.t > 0) {
    eclipse.t -= dt;
    if (eclipse.mesh) {
      eclipse.mesh.position.set(player.x + 80, 150, player.z - 120);
      eclipse.mesh.lookAt(camera.position);
    }
    if (eclipse.t <= 0) { disposeObj(eclipse.mesh); eclipse.mesh = null; }
  }

  // #6 Prisão de Cristais
  if (prison.t > 0 && prison.center) {
    prison.t -= dt; prison.shockT -= dt;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, prison.center) > PRISON_CFG.radius + 3) continue;
      const cl = clampInsidePrison(prison.center, e.pos);
      if (cl.hitWall) {
        e.pos.x = cl.x; e.pos.z = cl.z;
        if (prison.shockT <= 0) damageEnemy(e, PRISON_CFG.shockDmg * mods.dmg, prison.center, 4);
      }
    }
    if (prison.shockT <= 0) prison.shockT = 0.7;
    if (prison.t <= 0) { disposeObj(prison.mesh); prison.mesh = null; prison.center = null; }
  }

  // #7 Colosso Guardião Aliado
  if (guardian.t > 0 && guardian.mesh && guardian.pos) {
    guardian.t -= dt; guardian.stompT -= dt;
    let best = null, bd = 70;
    for (const e of enemies) if (e.alive) { const d = distXZ(e.pos, guardian.pos); if (d < bd) { bd = d; best = e; } }
    if (best && bd > 5) {
      const dx = best.pos.x - guardian.pos.x, dz = best.pos.z - guardian.pos.z;
      guardian.pos.x += (dx / bd) * GUARDIAN_CFG.speed * dt;
      guardian.pos.z += (dz / bd) * GUARDIAN_CFG.speed * dt;
      guardian.pos.y = groundY(guardian.pos.x, guardian.pos.z);
      guardian.mesh.rotation.y = Math.atan2(dx, dz);
    }
    guardian.mesh.position.copy(guardian.pos);
    if (guardian.stompT <= 0 && best && bd < GUARDIAN_CFG.stompR) {
      guardian.stompT = GUARDIAN_CFG.stompCd;
      shockRing(guardian.pos, [1.5, 3.8, 6.0], 2, GUARDIAN_CFG.stompR, 0.7, 0.4);
      withKind('quake', () => hurtArea(guardian.pos, GUARDIAN_CFG.stompR, GUARDIAN_CFG.stompDmg * mods.dmg, 28, true));
      applyBlast(guardian.pos, 22, 25, 0.8);
      sound.boom?.(guardian.pos);
    }
    if (guardian.t <= 0) { disposeObj(guardian.mesh); guardian.mesh = null; guardian.pos = null; }
  }

  // #9 Radar de Tesouro Enterrado
  if (treasure.on && treasure.pos) {
    const d = distXZ(player, treasure.pos);
    if (treasure.hud) treasure.hud.textContent = `🧭 ${Math.round(d)}m · ${treasureTempLabel(d)}`;
    treasure.pulseT -= dt;
    if (treasure.pulseT <= 0) {
      treasure.pulseT = treasurePulseRate(d);
      shockRing(V(player.x, groundY(player.x, player.z) + 0.25, player.z), [6, 4.5, 1.0], 1, 7, 0.45, 0.3);
      if (d < 16) sound.pickup?.();
    }
  }

  // #10 Câmera Drone Livre 360°
  if (drone.on && drone.focus) {
    S.slowmo = Math.max(S.slowmo || 0, 0.4);
    drone.yaw += dt * 0.25;
    const p = droneCameraPos(drone.focus, drone.yaw, drone.pitch, drone.dist);
    camera.position.set(p.x, Math.max(p.y, groundY(p.x, p.z) + 2), p.z);
    camera.lookAt(drone.focus);
  }
}

export function resetEpic37() {
  disposeObj(zeroG.mesh); zeroG.mesh = null; zeroG.center = null; zeroG.t = 0;
  disposeObj(grapple.line); grapple.line = null; grapple.on = false; grapple.target = null;
  disposeObj(mirror.mesh); mirror.mesh = null; mirror.pos = null; mirror.t = 0;
  disposeObj(eclipse.mesh); eclipse.mesh = null; eclipse.t = 0;
  disposeObj(prison.mesh); prison.mesh = null; prison.center = null; prison.t = 0;
  disposeObj(guardian.mesh); guardian.mesh = null; guardian.pos = null; guardian.t = 0;
  invincibleUntil = 0;
  treasure.on = false; treasure.pos = null; if (treasure.hud) treasure.hud.hidden = true;
  drone.on = false; drone.focus = null; if (drone.bar) drone.bar.hidden = true;
}
