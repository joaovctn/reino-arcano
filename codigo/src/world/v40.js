// v40.0 — 8 Novidades Criativas (Halo de 6 Espadas, Catapulta Arcana, Simulador de Guerras IA×IA,
// Desenhar Runas no Toque, Eco do Passado, Chão Vivo Óleo/Lama/Gelo, Roleta do Caos, Cerco à Vila)
import * as THREE from 'three';
import {
  CATAPULT_CFG, CHAOS_WHEEL_INTERVAL, ECHO_CFG, SIEGE_CFG, SURFACE_TYPES, SWORDS_CFG,
  WAR_PRESETS, catapultArcPos, classifyTouchRune, inSurfacePatch, pickWarTarget,
  rollChaosRule, sampleEchoFrame, siegeWaveCount, swordHaloPos
} from './v40calc.js';
import { camera, scene } from '../core/engine.js';
import { S, mods, player, stats } from '../state.js';
import { V, distXZ, prune } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { groundY } from './buildings.js';
import { aimPoint } from '../aim.js';
import { center, launchMeteorAt, strike, withKind } from '../magic/spells.js';
import { damageEnemy, enemies, hurtArea, spawnEnemy } from '../enemies/enemies.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { meta, saveMeta } from '../meta/talents.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { dust, fire, glow, sparks } from '../fx/particles.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { applyBlast } from '../fx/physics.js';
import { animateWizard, buildWizard } from '../net/coop.js';

function disposeObj(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
}

// ============================================================
// #1 HALO DE 6 ESPADAS VOADORAS (ESTILO ANIME)
// ============================================================
const swords = { list: [], t: 0, fireT: 0, cd: 0, time: 0 };
const swordGeo = new THREE.ConeGeometry(0.14, 2.2, 4).rotateX(Math.PI / 2);
const swordMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 4.2, 6.5), fog: false });

export function castFlyingSwords() {
  if (swords.t > 0 && swords.list.length) {
    // Dispara todas as 6 espadas juntas na mira!
    const tgt = aimPoint(center()).clone(); tgt.y = groundY(tgt.x, tgt.z);
    swords.list.forEach((m, i) => {
      setTimeout(() => {
        if (!S.playing) return;
        beam(tgt.clone().add(V(rv(2.5), 0, rv(2.5))), [2.5, 4.5, 6.5], 28, 0.8, 0.35);
        sparks(tgt, 10, [2.5, 4.5, 6.5], 10);
      }, i * 55);
    });
    withKind('slash', () => hurtArea(tgt, 14, SWORDS_CFG.dmg * 3 * mods.dmg, 24, true));
    shockRing(tgt, [2.5, 4.5, 6.5], 1, 16, 0.6, 0.35);
    sound.zap?.();
    banner('⚔️ SALVA DAS 6 ESPADAS CELESTIAIS!', 2.0);
    return;
  }
  const now = performance.now();
  if (now - swords.cd < SWORDS_CFG.cd) { banner('⚔️ Espadas Voadoras recarregando...', 1.4); return; }
  swords.cd = now; swords.t = SWORDS_CFG.dur; swords.fireT = 0.4;
  for (const m of swords.list) scene.remove(m);
  swords.list.length = 0;
  for (let i = 0; i < SWORDS_CFG.count; i++) {
    const blade = new THREE.Mesh(swordGeo, swordMat);
    scene.add(blade); swords.list.push(blade);
  }
  sound.perk?.();
  banner('⚔️ HALO DE 6 ESPADAS! Elas atacam sozinhas (aperte de novo pra salva total)!', 2.6);
}

// ============================================================
// #2 CATAPULTA ARCANA FUNCIONAL (LANÇA VOCÊ A 115 m!)
// ============================================================
const cata = { mesh: null, pos: null, dir: new THREE.Vector3(0, 0, -1), flying: false, start: null, end: null, t: 0 };

export function castCatapult() {
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  const pt = V(player.x + dir.x * 5, groundY(player.x + dir.x * 5, player.z + dir.z * 5), player.z + dir.z * 5);
  disposeObj(cata.mesh);
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 4.6), wood); base.position.y = 0.35;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.2, 0.5), wood); arm.position.set(0, 2.0, -0.5); arm.rotation.x = -0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.16, 8, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 0.8), fog: false }));
  ring.position.y = 0.25;
  g.add(base, arm, ring);
  g.position.copy(pt); g.rotation.y = Math.atan2(dir.x, dir.z);
  scene.add(g);
  cata.mesh = g; cata.pos = pt; cata.dir.copy(dir);
  sound.perk?.();
  banner('🎯 CATAPULTA ARCANA PRONTA! Pise no anel dourado pra voar 115 m!', 2.6);
}

// ============================================================
// #3 SIMULADOR DE GUERRAS IA × IA (DIRETOR DE BATALHA)
// ============================================================
let warOn = false;

export function openWarSimulator() {
  let ov = document.getElementById('warov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'warov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  ov.innerHTML = `<h2>⚔️ Simulador de Guerras (IA × IA)</h2>
    <p class="small">Escolha um confronto épico e assista Time Azul × Time Vermelho lutarem na sua frente!</p>
    <div style="display:flex;flex-direction:column;gap:8px;max-width:380px;margin:10px auto">
      ${WAR_PRESETS.map(p => `<button class="alt" data-wp="${p.id}" style="padding:10px">${p.icon} <b>${p.name}</b></button>`).join('')}
    </div>
    <button class="alt" id="warclose">Fechar</button>`;
  for (const b of ov.querySelectorAll('[data-wp]')) b.onclick = () => {
    ov.hidden = true;
    const p = WAR_PRESETS.find(x => x.id === b.dataset.wp);
    if (!p) return;
    warOn = true;
    const spawnSide = (team, type, count, sideSign) => {
      for (let i = 0; i < count; i++) {
        const x = player.x + sideSign * rand(18, 30) + rv(10), z = player.z + rv(18);
        const e = spawnEnemy(type, { x, z });
        if (e) { e.warTeam = team; e.dummy = true; e.label = team === 'blue' ? '🔵 Soldado Azul' : '🔴 Soldado Vermelho'; }
      }
    };
    spawnSide('blue', p.blue[0], p.blue[1], -1);
    spawnSide('red', p.red[0], p.red[1], 1);
    sound.wave?.();
    banner(`⚔️ GUERRA INICIADA! ${p.name}!`, 3.0);
  };
  ov.querySelector('#warclose').onclick = () => { ov.hidden = true; };
  ov.hidden = false;
}

// ============================================================
// #4 DESENHAR RUNAS NO TOQUE (SEM CÂMERA!)
// ============================================================
export function openTouchRunePad() {
  let pad = document.getElementById('runepad40');
  if (!pad) {
    pad = document.createElement('canvas'); pad.id = 'runepad40';
    pad.style.cssText = 'position:fixed;inset:0;z-index:76;background:#090518aa;touch-action:none;cursor:crosshair';
    document.body.appendChild(pad);
  }
  pad.width = innerWidth; pad.height = innerHeight;
  pad.hidden = false;
  const g = pad.getContext('2d');
  g.clearRect(0, 0, pad.width, pad.height);
  g.fillStyle = '#fde68a'; g.font = '700 18px system-ui'; g.textAlign = 'center';
  g.fillText('✍️ DESENHE UMA RUNA: Círculo (Onda) · Z (Raio) · Triângulo (Meteoro)', pad.width / 2, 54);
  let pts = [], drawing = false;
  pad.onpointerdown = e => { drawing = true; pts = [{ x: e.clientX, y: e.clientY }]; };
  pad.onpointermove = e => {
    if (!drawing) return;
    const p = { x: e.clientX, y: e.clientY }; pts.push(p);
    g.strokeStyle = '#38bdf8'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y); g.lineTo(p.x, p.y); g.stroke();
  };
  const finish = () => {
    if (!drawing) return; drawing = false; pad.hidden = true;
    const shape = classifyTouchRune(pts);
    const tgt = aimPoint(center()).clone(); tgt.y = groundY(tgt.x, tgt.z);
    if (shape === 'circle') {
      shockRing(V(player.x, groundY(player.x, player.z) + 0.4, player.z), [2, 4.5, 6], 2, 30, 0.8, 0.4);
      withKind('wave', () => hurtArea(V(player.x, 0, player.z), 26, 20 * mods.dmg, 30, true));
      banner('✍️ Runa Círculo → Onda Arcana!', 2.0);
    } else if (shape === 'zigzag') {
      strike(tgt); strike(tgt.clone().add(V(rv(8), 0, rv(8))));
      banner('✍️ Runa Z → Trovão Duplo!', 2.0);
    } else if (shape === 'triangle') {
      launchMeteorAt(tgt);
      banner('✍️ Runa Triângulo → Meteoro!', 2.0);
    } else {
      applyBlast(tgt, 24, 30, 1.0); shockRing(tgt, [5, 3, 1], 1, 20, 0.6, 0.35);
      banner('✍️ Runa Vento → Explosão!', 2.0);
    }
    sound.perk?.();
  };
  pad.onpointerup = finish; pad.onpointercancel = finish;
}

// ============================================================
// #5 ECO DO PASSADO (REPLAY FANTASMA 8 s)
// ============================================================
const echo = { state: 'idle', frames: [], t: 0, sampleT: 0, ghost: null, castT: 0 };

export function castEchoPast() {
  if (echo.state === 'idle') {
    echo.state = 'rec'; echo.frames = []; echo.t = 0; echo.sampleT = 0;
    banner('👻 GRAVANDO ECO DO PASSADO (8s)... Mova-se e ataque!', 2.6);
  } else if (echo.state === 'rec') {
    startEchoReplay();
  } else {
    disposeObj(echo.ghost); echo.ghost = null; echo.state = 'idle';
    banner('👻 Eco do Passado encerrado.', 1.4);
  }
}

function startEchoReplay() {
  if (!echo.frames.length) { echo.state = 'idle'; return; }
  echo.state = 'play'; echo.t = 0; echo.castT = 0.8;
  disposeObj(echo.ghost);
  const w = buildWizard();
  w.traverse(m => { if (m.material) { const one = q => { const c = q.clone(); c.transparent = true; c.opacity = 0.62; c.emissive?.set('#22d3ee'); return c; }; m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); } });
  scene.add(w); echo.ghost = w;
  sound.perk?.();
  banner('👻 ECO DO PASSADO LIBERADO! Lutando junto com seu eu gravado!', 2.6);
}

// ============================================================
// #6 CHÃO VIVO (ÓLEO EXPLOSIVO, LAMA PEGAJOSA, PISTA DE GELO)
// ============================================================
const patches = [];
const patchGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
const patchMats = Object.fromEntries(Object.values(SURFACE_TYPES).map(sp => [
  sp.id, new THREE.MeshBasicMaterial({ color: sp.col, transparent: true, opacity: 0.78, depthWrite: false })
]));

export function castSurfacePaint(typeId = 'oil') {
  const sp = SURFACE_TYPES[typeId] || SURFACE_TYPES.oil;
  const pt = aimPoint(center()).clone(); pt.y = groundY(pt.x, pt.z) + 0.08;
  const m = new THREE.Mesh(patchGeo, patchMats[sp.id] || patchMats.oil);
  m.scale.setScalar(sp.r);
  m.position.copy(pt); scene.add(m);
  patches.push({ type: sp.id, x: pt.x, z: pt.z, r: sp.r, mesh: m, t: sp.dur });
  sound.pickup?.();
  banner(`${sp.icon} ${sp.name} espalhado no chão!`, 1.8);
}

export function igniteOilChain(pos) {
  if (!pos || !patches.length) return;
  for (const p of patches) {
    if (p.type !== 'oil' || p.done) continue;
    if (Math.hypot(p.x - pos.x, p.z - pos.z) <= p.r + 8) {
      p.done = true; scene.remove(p.mesh);
      const c = V(p.x, groundY(p.x, p.z), p.z);
      fire(c, 45, 4, 12, 3, 1.3);
      shockRing(c, [6, 2.8, 0.4], 1, 18, 0.65, 0.35);
      withKind('fire', () => hurtArea(c, 14, 24 * mods.dmg, 24, true));
      sound.boom?.(c);
      setTimeout(() => { if (S.playing) igniteOilChain(c); }, 140); // reação em cadeia!
    }
  }
}

// ============================================================
// #7 ROLETA DO CAOS (EVENTOS A CADA 25 s)
// ============================================================
const wheel = { on: false, rule: null, t: 0, hud: null, barrelT: 0 };

export function toggleChaosWheel() {
  wheel.on = !wheel.on;
  if (!wheel.on) {
    wheel.rule = null; if (wheel.hud) wheel.hud.hidden = true;
    banner('🎲 Roleta do Caos desligada.', 1.6);
    return;
  }
  spinWheelNow();
}

function spinWheelNow() {
  wheel.rule = rollChaosRule(wheel.rule?.id);
  wheel.t = CHAOS_WHEEL_INTERVAL; wheel.barrelT = 1.5;
  if (!wheel.hud) {
    const h = document.createElement('div'); h.id = 'wheelhud';
    h.style.cssText = 'position:fixed;top:128px;left:50%;transform:translateX(-50%);z-index:44;padding:5px 12px;border-radius:12px;background:#240a36ee;border:1px solid #f472b6;color:#fbcfe8;font:700 12px system-ui';
    document.body.appendChild(h); wheel.hud = h;
  }
  wheel.hud.hidden = false;
  sound.perk?.();
  banner(`🎲 ROLETA DO CAOS: ${wheel.rule.icon} ${wheel.rule.name} — ${wheel.rule.desc}`, 3.0);
}

// ============================================================
// #8 CERCO À VILA (DEFESA COM SINO DE ALERTA E CRISTAL)
// ============================================================
const siege = { on: false, wave: 0, hp: SIEGE_CFG.crystalHp, mesh: null, hud: null };

export function startVillageSiege() {
  if (siege.on) { stopSiege(); return; }
  siege.on = true; siege.wave = 1; siege.hp = SIEGE_CFG.crystalHp;
  disposeObj(siege.mesh);
  const cy = groundY(0, 0) + 3.5;
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.4, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 4.5, 6.5), fog: false })
  );
  m.position.set(0, cy, 0); scene.add(m); siege.mesh = m;
  if (!siege.hud) {
    const h = document.createElement('div'); h.id = 'siegehud';
    h.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:45;padding:6px 14px;border-radius:12px;background:#1e1038ee;border:2px solid #38bdf8;color:#fff;font:700 13px system-ui';
    document.body.appendChild(h); siege.hud = h;
  }
  siege.hud.hidden = false;
  spawnSiegeWave();
  sound.wave?.();
  banner('🔔 CERCO À VILA! Defenda o Cristal da praça central por 3 ondas!', 3.2);
}

function spawnSiegeWave() {
  const n = siegeWaveCount(siege.wave);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const e = spawnEnemy(i % 3 === 0 ? 'golem' : 'knight', { x: Math.cos(a) * 58, z: Math.sin(a) * 58 });
    if (e) e.siegeRaider = true;
  }
}

function stopSiege() {
  siege.on = false; disposeObj(siege.mesh); siege.mesh = null;
  if (siege.hud) siege.hud.hidden = true;
}

// ============================================================
// LOOP DE ATUALIZAÇÃO v40 (chamado em main.js)
// ============================================================
export function updateV40(dt) {
  if (!S.playing) return;

  // #1 Halo de 6 Espadas Voadoras
  if (swords.t > 0) {
    swords.t -= dt; swords.time += dt; swords.fireT -= dt;
    const py = groundY(player.x, player.z) + (player.jump || 0);
    swords.list.forEach((m, i) => {
      const p = swordHaloPos(player.x, py, player.z, player.yaw, i, swords.time);
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = player.yaw;
    });
    if (swords.fireT <= 0) {
      let best = null, bd = SWORDS_CFG.range;
      for (const e of enemies) if (e.alive) { const d = distXZ(e.pos, player); if (d < bd) { bd = d; best = e; } }
      if (best) {
        swords.fireT = SWORDS_CFG.fireCd;
        damageEnemy(best, SWORDS_CFG.dmg * mods.dmg, player, 8);
        sparks(best.pos, 10, [2.2, 4.2, 6.5], 8); sound.zap?.();
      }
    }
    if (swords.t <= 0) { for (const m of swords.list) scene.remove(m); swords.list.length = 0; }
  }

  // #2 Catapulta Arcana
  if (cata.pos && !cata.flying && distXZ(player, cata.pos) < CATAPULT_CFG.triggerR) {
    cata.flying = true; cata.t = 0;
    cata.start = V(player.x, groundY(player.x, player.z), player.z);
    const ex = player.x + cata.dir.x * CATAPULT_CFG.dist, ez = player.z + cata.dir.z * CATAPULT_CFG.dist;
    cata.end = V(ex, groundY(ex, ez), ez);
    triggerFovPunch(10, 0.9); sound.wave?.();
    banner('🎯 LANÇADO PELA CATAPULTA!', 1.8);
  }
  if (cata.flying) {
    cata.t += dt;
    const u = cata.t / CATAPULT_CFG.dur;
    const p = catapultArcPos(cata.start, cata.end, u);
    player.x = p.x; player.z = p.z;
    player.jump = Math.max(0, p.y - groundY(p.x, p.z));
    if (u >= 1) {
      cata.flying = false; player.jump = 0;
      dust(V(player.x, groundY(player.x, player.z), player.z), 16, 4, 4);
      S.shake = Math.max(S.shake, 0.8);
    }
  }

  // #3 Simulador de Guerras IA × IA
  if (warOn) {
    let anyWar = false;
    for (const e of enemies) {
      if (!e.alive || !e.warTeam) continue;
      anyWar = true;
      const foe = pickWarTarget(e, enemies);
      if (!foe) continue;
      const d = distXZ(e.pos, foe.pos);
      if (d > 3.2) {
        e.pos.x += ((foe.pos.x - e.pos.x) / d) * 6.5 * dt;
        e.pos.z += ((foe.pos.z - e.pos.z) / d) * 6.5 * dt;
        e.pos.y = groundY(e.pos.x, e.pos.z);
        e.g.position.copy(e.pos);
        e.g.rotation.y = Math.atan2(foe.pos.x - e.pos.x, foe.pos.z - e.pos.z);
      } else {
        e.warAtk = (e.warAtk || 0) - dt;
        if (e.warAtk <= 0) {
          e.warAtk = 0.85;
          damageEnemy(foe, 6, e.pos, 8);
          sparks(foe.pos, 8, e.warTeam === 'blue' ? [1, 3, 6] : [6, 1.5, 1], 6);
        }
      }
    }
    if (!anyWar) warOn = false;
  }

  // #5 Eco do Passado
  if (echo.state === 'rec') {
    echo.t += dt; echo.sampleT -= dt;
    if (echo.sampleT <= 0) {
      echo.sampleT = 1 / ECHO_CFG.sampleHz;
      echo.frames.push({ x: player.x, z: player.z, yaw: player.yaw });
    }
    if (echo.t >= ECHO_CFG.dur) startEchoReplay();
  } else if (echo.state === 'play' && echo.ghost) {
    echo.t += dt; echo.castT -= dt;
    const f = sampleEchoFrame(echo.frames, echo.t, ECHO_CFG.dur);
    if (f) {
      echo.ghost.position.set(f.x, groundY(f.x, f.z), f.z);
      echo.ghost.rotation.y = f.yaw + Math.PI;
      animateWizard(echo.ghost, { speed: 6, dt, castT: echo.castT > 0.5 ? 0.4 : 0 });
      if (echo.castT <= 0) {
        echo.castT = 1.6;
        const t = V(f.x - Math.sin(f.yaw) * 14, groundY(f.x - Math.sin(f.yaw) * 14, f.z - Math.cos(f.yaw) * 14), f.z - Math.cos(f.yaw) * 14);
        strike(t);
      }
    }
    if (echo.t >= ECHO_CFG.dur) { disposeObj(echo.ghost); echo.ghost = null; echo.state = 'idle'; }
  }

  // #6 Chão Vivo (Lama & Gelo)
  for (const p of patches) {
    p.t -= dt;
    for (const e of enemies) {
      if (!e.alive || !inSurfacePatch(p, e.pos)) continue;
      if (p.type === 'mud') e.chill = Math.max(e.chill || 0, 0.85);
      else if (p.type === 'ice') { e.pos.x += (e.vel?.x || 2) * dt * 2.2; e.pos.z += (e.vel?.z || 2) * dt * 2.2; }
    }
    if (p.t <= 0) { scene.remove(p.mesh); p.done = true; }
  }
  prune(patches, p => !p.done);

  // #7 Roleta do Caos
  if (wheel.on && wheel.rule) {
    wheel.t -= dt;
    if (wheel.hud) wheel.hud.textContent = `🎲 ${wheel.rule.icon} ${wheel.rule.name} · ${Math.ceil(wheel.t)}s`;
    if (wheel.rule.id === 'infmana') stats.mp = 100;
    if (wheel.rule.id === 'moon' && player.jump > 0 && player.vy < 0) player.vy *= Math.max(0.5, 1 - dt * 2.5);
    if (wheel.rule.id === 'bighead') { for (const e of enemies) if (e.alive && e.g.scale.x < 1.5) e.g.scale.setScalar(1.6); }
    if (wheel.rule.id === 'barrels') {
      wheel.barrelT -= dt;
      if (wheel.barrelT <= 0) {
        wheel.barrelT = 2.8;
        const bx = player.x + rv(24), bz = player.z + rv(24), bp = V(bx, groundY(bx, bz), bz);
        shockRing(bp, [6, 2.2, 0.4], 1, 14, 0.6, 0.35);
        withKind('fire', () => hurtArea(bp, 12, 16 * mods.dmg, 20, true));
        sound.boom?.(bp);
      }
    }
    if (wheel.t <= 0) spinWheelNow();
  }

  // #8 Cerco à Vila
  if (siege.on) {
    if (siege.mesh) siege.mesh.rotation.y += dt * 1.5;
    let aliveRaiders = 0;
    for (const e of enemies) {
      if (!e.alive || !e.siegeRaider) continue;
      aliveRaiders++;
      if (Math.hypot(e.pos.x, e.pos.z) < 6) {
        siege.hp = Math.max(0, siege.hp - dt * 8);
      }
    }
    if (siege.hud) siege.hud.textContent = `🔔 Cerco Onda ${siege.wave}/${SIEGE_CFG.waves} · 💎 Cristal ${Math.round(siege.hp)}% · Inimigos: ${aliveRaiders}`;
    if (siege.hp <= 0) {
      stopSiege(); banner('💀 O Cristal da Vila caiu no Cerco!', 3.0);
    } else if (aliveRaiders === 0) {
      if (siege.wave >= SIEGE_CFG.waves) {
        stopSiege(); meta.crystals += SIEGE_CFG.reward; saveMeta();
        sound.perk?.(); toast('🏆 CERCO VENCIDO!', `+${SIEGE_CFG.reward} 💎`);
        banner(`🏆 VILA SALVA! +${SIEGE_CFG.reward} 💎!`, 3.4);
      } else {
        siege.wave++; spawnSiegeWave();
        banner(`🔔 Onda ${siege.wave} do Cerco chegando!`, 2.4);
      }
    }
  }
}

export function resetV40() {
  for (const m of swords.list) scene.remove(m);
  swords.list.length = 0; swords.t = 0;
  disposeObj(cata.mesh); cata.mesh = null; cata.pos = null; cata.flying = false;
  warOn = false;
  disposeObj(echo.ghost); echo.ghost = null; echo.state = 'idle'; echo.frames.length = 0;
  for (const p of patches) scene.remove(p.mesh);
  patches.length = 0;
  wheel.on = false; wheel.rule = null; if (wheel.hud) wheel.hud.hidden = true;
  stopSiege();
}
