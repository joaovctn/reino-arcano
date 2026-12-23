// v38.0 — 5 Melhorias Gráficas (Espuma/Brilho na Água, Luzes Dinâmicas nas Magias, Aurora & Estrelas Cadentes,
// Névoa Baixa nos Vales, Vaga-lumes/Pólen/Cinzas) + 5 Melhorias Físicas (Incêndio em Cadeia pelo Vento,
// Avalanche em Morros, Ondas Concêntricas na Água, Dano Progressivo em Construções, Bandeiras com Vento Real)
import * as THREE from 'three';
import {
  SPELL_LIGHT_POOL, WATER_RIPPLE_CFG, ambientParticleKind, auroraAlpha, buildingDamageStage,
  canSpreadFire, downhillDir, fireSpreadTarget, flagFlutterAngle, groundMistAlpha,
  isSteepSlope, rippleProgress, spellLightIntensity, sunGlitterStrength
} from './visphys38calc.js';
import { camera, scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { V, distXZ, prune } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { day } from '../core/daynight.js';
import { weather } from '../core/weather.js';
import { heightAt } from '../world/terrain.js';
import { WATER, waterLevelAt } from '../world/mapdata.js';
import { dust, fire, glow, smk } from './particles.js';
import { windField } from './physics.js';
import { emitters, hitThings, shatter } from './destruction.js';
import { near } from '../world/things.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { sound } from '../core/audio.js';
import { burst } from './rubble.js';
import { MOBILE } from '../config.js';
import { spellLightPoolSize } from '../core/enginecalc.js';
import { M } from '../core/materials.js';

function disposeObj(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
}

// ============================================================
// #2 POOL DE LUZES DINÂMICAS COLORIDAS NAS MAGIAS (pré-alocado no boot: zero recompilação de shader!)
// ============================================================
const lightPool = [];
export function initVisPhys38() {
  if (lightPool.length) return;
  const n = spellLightPoolSize(MOBILE);
  for (let i = 0; i < n; i++) {
    const l = new THREE.PointLight('#ffffff', 0, 42, 1.5);
    scene.add(l); // sempre visível, com força 0: mudar o NÚMERO de luzes recompila todos os materiais (engasgo)
    lightPool.push({ light: l, base: 0, t: 0, dur: 0.5 });
  }
}

export function pulseSpellLight(pos, color = '#ffaa44', intensity = 18, dist = 42, dur = 0.6) {
  if (!pos) return;
  initVisPhys38();
  // pega luz livre ou a que está quase apagando
  let slot = lightPool.find(s => s.t <= 0);
  if (!slot) slot = lightPool.reduce((a, b) => a.t < b.t ? a : b);
  slot.light.position.set(pos.x, pos.y + 2.5, pos.z);
  slot.light.color.set(color);
  slot.light.distance = dist;
  slot.light.intensity = intensity;
  slot.base = intensity; slot.t = dur; slot.dur = dur;
}

// ============================================================
// #3 AURORA BOREAL & ESTRELAS CADENTES À NOITE
// ============================================================
let auroraGroup = null;
const shootingStars = [];
const starGeo = new THREE.BoxGeometry(0.45, 0.45, 14);
const starMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.5, 4), fog: false });
let starTimer = 3.5;

function ensureAurora() {
  if (auroraGroup) return;
  auroraGroup = new THREE.Group();
  const cols = [new THREE.Color(0.3, 3.2, 2.0), new THREE.Color(1.4, 0.8, 3.8), new THREE.Color(0.4, 2.5, 3.6)];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(280, 46, 12, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: cols[i], transparent: true, opacity: 0.0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set((i - 1) * 90, 145 + i * 16, -240 - i * 40);
    m.rotation.y = (i - 1) * 0.25;
    auroraGroup.add(m);
  }
  scene.add(auroraGroup);
}

// ============================================================
// #4 NÉVOA BAIXA NOS VALES E NO LAGO (GROUND MIST)
// ============================================================
let mistGroup = null;
function ensureMist() {
  if (mistGroup) return;
  mistGroup = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: '#cbd5e1', transparent: true, opacity: 0.14, side: THREE.DoubleSide,
    depthWrite: false, fog: true
  });
  const spots = [[175, 135], [140, 150], [-40, -60], [60, -90], [-110, 70]];
  for (const [x, z] of spots) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(38, 20).rotateX(-Math.PI / 2), mat);
    m.position.set(x, Math.max(WATER + 0.5, heightAt(x, z) + 0.8), z);
    mistGroup.add(m);
  }
  scene.add(mistGroup);
}

// ============================================================
// #8 ONDAS CONCÊNTRICAS E COLUNAS D'ÁGUA NO LAGO
// ============================================================
const waterRipples = [];
const rippleGeo = new THREE.RingGeometry(0.85, 1.0, 32).rotateX(-Math.PI / 2);

export function spawnWaterImpact(pos, power = 1) {
  if (!pos) return;
  const wy = waterLevelAt(pos.x, pos.z);
  const gy = heightAt(pos.x, pos.z);
  if (gy > wy + 1.5) return; // só sobre água
  for (let i = 0; i < WATER_RIPPLE_CFG.rings; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 3.2, 4.5), transparent: true, opacity: 0.75,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(rippleGeo, mat);
    m.position.set(pos.x, wy + 0.12, pos.z);
    scene.add(m);
    waterRipples.push({ mesh: m, t: -i * 0.22, dur: WATER_RIPPLE_CFG.dur, scaleMul: Math.min(2.2, 0.7 + power * 0.6) });
  }
  // Coluna d'água (espirro gigante)
  const count = Math.min(26, Math.round(10 + power * 10));
  for (let i = 0; i < count; i++) {
    glow.add(pos.x + rv(1.6), wy + 0.4, pos.z + rv(1.6), rv(3.5), rand(6, 14) * Math.min(1.8, power), rv(3.5), rand(0.4, 0.9), 0.7, 0.12, [1.2, 2.8, 4.2], [0.5, 1.2, 2.2], 0.9, 0.25, 16);
  }
}

// ============================================================
// #7 AVALANCHE E DESLIZAMENTO DE PEDREGULHOS EM MORROS
// ============================================================
const boulders = [];
const boulderGeo = new THREE.DodecahedronGeometry(1.3, 0);
const boulderMat = new THREE.MeshStandardMaterial({ color: '#6b655c', roughness: 0.92 });

export function triggerAvalanche(pos, power = 1) {
  if (!pos || boulders.length > 18) return;
  const hc = heightAt(pos.x, pos.z), hx = heightAt(pos.x + 4, pos.z), hz = heightAt(pos.x, pos.z + 4);
  if (!isSteepSlope(hc, hx, hz)) return;
  const dir = downhillDir(hc, hx, hz);
  const n = Math.min(6, Math.max(3, Math.round(3 + power * 2)));
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(boulderGeo, boulderMat);
    const sc = rand(0.7, 1.45);
    m.scale.setScalar(sc);
    m.position.set(pos.x + rv(4), hc + rand(1.5, 4), pos.z + rv(4));
    m.castShadow = true;
    scene.add(m);
    boulders.push({
      mesh: m, r: 1.3 * sc,
      v: V(dir.x * rand(8, 15) + rv(2.5), rand(2, 5), dir.z * rand(8, 15) + rv(2.5)),
      life: rand(5.5, 8.5)
    });
  }
  dust(pos, 14, 5, 4);
  sound.crumble?.(pos);
}

// ============================================================
// #9 DANO PROGRESSIVO EM CONSTRUÇÕES (RACHADURAS + TELHAS CAINDO)
// ============================================================
export function onBuildingCracked(t, hitPos) {
  if (!t || t.kind !== 'building') return;
  const stage = buildingDamageStage(t.hp, 3);
  if (stage !== 'cracked') return;
  // Solta telhas/tijolos reais e poeira na primeira pancada antes de desabar!
  burst(t.mats?.length ? t.mats : [M.stone], hitPos || t.pos, 2.2, Math.max(2, t.height * 0.6), hitPos || t.pos, 0.65, 0.35);
  dust(t.pos.clone().setY(t.pos.y + t.height * 0.5), 10, 3.5, 3);
  sound.crumble?.(t.pos);
}

// ============================================================
// #10 BANDEIRAS DA VILA REAGINDO AO VENTO REAL
// ============================================================
const flags38 = [];
function ensureVillageFlags() {
  if (flags38.length) return;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#4a3520', roughness: 0.85 });
  const cols = ['#dc2626', '#2563eb', '#d97706', '#7c3aed'];
  const spots = [[-14, 14], [14, 14], [-14, -14], [14, -14]];
  spots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.5, 6), poleMat);
    pole.position.y = 3.75;
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.3).translate(1.2, 0, 0),
      new THREE.MeshStandardMaterial({ color: cols[i], side: THREE.DoubleSide, roughness: 0.6 })
    );
    cloth.position.y = 6.6;
    g.add(pole, cloth);
    g.position.set(x, heightAt(x, z), z);
    scene.add(g);
    flags38.push({ cloth, phase: i * 1.4 });
  });
}

// ============================================================
// LOOP PRINCIPAL v38 (chamado em main.js)
// ============================================================
let fireSpreadT = 2.2, ambientT = 0, foamT = 0, time38 = 0;

export function updateVisPhys38(dt) {
  if (!S.playing) return;
  time38 += dt;
  const dayK = day?.k ?? 0.8;
  const rain = weather.k?.rain || 0;

  // #2 Atualiza pool de luzes dinâmicas de magias
  for (const s of lightPool) {
    if (s.t <= 0) continue;
    s.t -= dt;
    s.light.intensity = spellLightIntensity(s.base, s.t, s.dur);
    if (s.t <= 0) s.light.intensity = 0;
  }

  // #3 Aurora Boreal + Estrelas Cadentes à noite
  ensureAurora();
  const aAlpha = auroraAlpha(dayK, rain);
  auroraGroup.visible = !S.dungeon && !S.ar && aAlpha > 0.02;
  if (auroraGroup.visible) {
    auroraGroup.position.set(player.x, 0, player.z);
    auroraGroup.children.forEach((m, i) => {
      m.material.opacity = aAlpha * (0.55 + 0.45 * Math.sin(time38 * (0.4 + i * 0.15) + i));
      m.position.x = (i - 1) * 90 + Math.sin(time38 * 0.25 + i) * 18;
    });
    starTimer -= dt;
    if (starTimer <= 0 && shootingStars.length < 3) {
      starTimer = rand(3.0, 7.5);
      const sx = player.x + rv(180), sy = rand(120, 175), sz = player.z - rand(110, 220);
      const line = new THREE.Mesh(starGeo, starMat);
      line.position.set(sx, sy, sz);
      const vel = V(rand(-75, 75), rand(-35, -18), rand(25, 65));
      line.lookAt(sx + vel.x, sy + vel.y, sz + vel.z);
      scene.add(line);
      shootingStars.push({ mesh: line, vel, t: 1.4 });
    }
  }
  for (const st of shootingStars) {
    st.t -= dt; st.mesh.position.addScaledVector(st.vel, dt);
    if (st.t <= 0) { scene.remove(st.mesh); st.done = true; }
  }
  prune(shootingStars, s => !s.done);

  // #4 Névoa Baixa nos Vales e Lago
  ensureMist();
  const mAlpha = groundMistAlpha(dayK);
  mistGroup.visible = !S.dungeon && !S.ar && mAlpha > 0.08;
  if (mistGroup.visible) {
    mistGroup.children.forEach((m, i) => {
      m.material.opacity = mAlpha * 0.45;
      m.rotation.z += dt * (i % 2 ? 0.04 : -0.04);
    });
  }

  // #1 Espuma Viva na Beira do Lago + Brilho do Sol na Água
  foamT -= dt;
  const glitter = sunGlitterStrength(dayK, rain);
  if (foamT <= 0 && !S.dungeon && !S.ar) {
    foamT = 0.22;
    const lx = player.x + rv(26), lz = player.z + rv(26);
    const gy = heightAt(lx, lz), wy = waterLevelAt(lx, lz);
    const depth = wy - gy;
    if (depth > 0.02 && depth < 0.95) {
      // espuma na margem
      glow.add(lx, wy + 0.06, lz, rv(0.3), 0.15, rv(0.3), rand(0.4, 0.9), 0.7, 0.1, [1.5, 1.9, 2.2], [0.9, 1.2, 1.5], 0.65, 0, 0);
    } else if (depth >= 0.95 && glitter > 0.25) {
      // brilho cintilante do sol no lago
      glow.add(lx, wy + 0.08, lz, 0, 0.1, 0, rand(0.25, 0.55), 0.35, 0.05, [5.5, 4.8, 3.0], [2.0, 2.2, 2.5], glitter * 0.85, 0, 0);
    }
  }

  // #5 Vida Atmosférica (Vaga-lumes à noite, Pólen de dia, Cinzas perto de fogo/crateras)
  ambientT -= dt;
  if (ambientT <= 0 && !S.dungeon) {
    ambientT = 0.16;
    const nearFire = emitters.length > 0 && emitters.some(e => distXZ(e.p, player) < 40);
    const kind = ambientParticleKind(dayK, nearFire);
    const px = player.x + rv(22), pz = player.z + rv(22), py = heightAt(px, pz) + rand(0.8, 4.5);
    const wx = (windField.x || 0) * 0.35, wz = (windField.z || 0) * 0.35;
    if (kind === 'firefly') {
      glow.add(px, py, pz, wx + rv(0.5), rand(-0.2, 0.5), wz + rv(0.5), rand(0.14, 0.26), 1.4, 0.04, [1.8, 5.5, 1.4], [0.4, 2.2, 0.3], 0.9, 0, 0);
    } else if (kind === 'ash') {
      glow.add(px, py, pz, wx + rv(0.8), rand(0.8, 2.4), wz + rv(0.8), rand(0.12, 0.22), 1.2, 0.04, [4.5, 1.6, 0.4], [0.6, 0.2, 0.1], 0.8, 0, 0);
    } else {
      glow.add(px, py, pz, wx + rv(0.6), rand(-0.1, 0.35), wz + rv(0.6), rand(0.1, 0.18), 1.6, 0.03, [4.2, 3.6, 1.4], [2.0, 1.8, 0.6], 0.55, 0, 0);
    }
  }

  // #6 Propagação real de fogo guiada pelo vento (apaga na chuva)
  if (rain > 0.35 && emitters.length > 0) {
    emitters.length = 0; // chuva apaga incêndios!
  } else if ((fireSpreadT -= dt) <= 0 && canSpreadFire(rain, emitters.length)) {
    fireSpreadT = 2.6;
    const src = emitters[Math.floor(Math.random() * emitters.length)];
    if (src?.p) {
      const tgt = fireSpreadTarget(src.p, windField.x || 1, windField.z || 0.5, 9);
      for (const t of near(tgt.x, tgt.z, 7)) {
        if (!t.dead && (t.kind === 'tree' || t.kind === 'building')) {
          fire(t.pos.clone().setY(t.pos.y + 1.5), 14, 2.5, 5, 2.2, 1.0);
          emitters.push({ p: V(t.pos.x, t.pos.y + 0.5, t.pos.z), life: rand(5, 9), spread: 2.2 });
          if (t.kind === 'tree' && Math.random() < 0.35) shatter(t, src.p, 0.5, true);
          break;
        }
      }
    }
  }

  // #7 Pedregulhos de Avalanche rolando morro abaixo
  for (const b of boulders) {
    b.life -= dt;
    b.v.y -= 24 * dt;
    b.mesh.position.addScaledVector(b.v, dt);
    b.mesh.rotation.x += b.v.z * dt * 0.45;
    b.mesh.rotation.z -= b.v.x * dt * 0.45;
    const gy = heightAt(b.mesh.position.x, b.mesh.position.z) + b.r * 0.7;
    if (b.mesh.position.y < gy) {
      b.mesh.position.y = gy;
      b.v.y = Math.max(2.5, -b.v.y * 0.42);
      const dir = downhillDir(gy, heightAt(b.mesh.position.x + 3, b.mesh.position.z), heightAt(b.mesh.position.x, b.mesh.position.z + 3), 3);
      b.v.x += dir.x * 6 * dt; b.v.z += dir.z * 6 * dt;
      if (Math.random() < 0.35) dust(b.mesh.position, 4, 1.6, 1.6);
    }
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, b.mesh.position) < b.r + e.radius + 0.6) {
        damageEnemy(e, 14, b.mesh.position, 22);
      }
    }
    if (b.life <= 0) { scene.remove(b.mesh); b.done = true; }
  }
  prune(boulders, b => !b.done);

  // #8 Ondas concêntricas na água
  for (const r of waterRipples) {
    r.t += dt;
    if (r.t < 0) continue;
    const p = rippleProgress(r.t, r.dur);
    r.mesh.scale.setScalar(p.scale * r.scaleMul);
    r.mesh.material.opacity = p.opacity;
    if (r.t >= r.dur) { scene.remove(r.mesh); r.mesh.material.dispose(); r.done = true; }
  }
  prune(waterRipples, r => !r.done);

  // #10 Bandeiras da vila balançando na direção exata do vento
  ensureVillageFlags();
  const windAng = Math.atan2(windField.x || 1, windField.z || 0.2);
  for (const f of flags38) {
    f.cloth.rotation.y = windAng + flagFlutterAngle(time38, windField.strength, f.phase);
  }
}

export function resetVisPhys38() {
  for (const s of lightPool) { s.t = 0; s.light.intensity = 0; }
  for (const st of shootingStars) scene.remove(st.mesh);
  shootingStars.length = 0;
  for (const b of boulders) scene.remove(b.mesh);
  boulders.length = 0;
  for (const r of waterRipples) { scene.remove(r.mesh); r.mesh.material.dispose(); }
  waterRipples.length = 0;
}
