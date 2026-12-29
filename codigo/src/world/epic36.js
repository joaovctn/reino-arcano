// v36.0 — 10 Novidades Épicas + Polimentos (Choque de Poderes, Portais Duplos, Clones, Tsunami,
// @imports-begin
import { oldPower } from '../magic/spells.js';
// @imports-end
// Telecinese Colossal, Corrida Aérea de Dragão, Modo Arquiteto, Avatar Elemental, Cartas Arcanas, Pesca & Serpente)
import * as THREE from 'three';
import {
  ARCANA_CARDS, AVATAR_FORMS, CLASH_CFG, CLONE_CFG, COLOSSAL_CFG, FISHING_SPOTS,
  MAX_ARCANA, PORTAL_CD_MS, PORTAL_RADIUS, SANDBOX_PIECES, SKY_RACE_RINGS, TSUNAMI_CFG,
  avatarBonus, canExecuteBoss, clashOutcome, clashStep, clashTap, cloneOffsets,
  colossalOrbitPos, portalDest, rollFishCatch, skyRaceMedal, toggleArcanaList, tsunamiHits
} from './epic36calc.js';
import { camera, scene } from '../core/engine.js';
import { S, mods, player, stats } from '../state.js';
import { V, distXZ, prune } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { groundY } from './buildings.js';
import { aimPoint } from '../aim.js';
import { center, launchMeteorAt, strike, withKind } from '../magic/spells.js';
import { damageEnemy, enemies, hurtArea, spawnEnemy } from '../enemies/enemies.js';
import { damagePlayer } from '../player.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { meta, saveMeta } from '../meta/talents.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { fire, glow, sparks } from '../fx/particles.js';
import { bigHit, inkFrame } from '../fx/impact.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { killCam } from '../fx/cinema.js';
import { applyBlast } from '../fx/physics.js';
import { carve } from './terrain.js';
import { effR, near, things } from './things.js';
import { shatter } from '../fx/destruction.js';
import { clearFires } from './extras.js';
import { animateWizard, buildWizard } from '../net/coop.js';
import { mount, toggleMount } from './mount.js';
import { openEpic37Modal } from './epic37.js';

function disposeObj(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
}

// ============================================================
// #9 PACTO DAS CARTAS ARCANAS (helpers globais usados por spells/enemies)
// ============================================================
export function activeArcana() {
  if (!Array.isArray(meta.arcana)) meta.arcana = [];
  return meta.arcana;
}
export function hasArcana(id) { return activeArcana().includes(id); }

export function openArcanaModal() {
  let ov = document.getElementById('arcanaov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'arcanaov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const draw = () => {
    const cur = activeArcana();
    ov.innerHTML = `<h2>🃏 Pacto das Cartas Arcanas (${cur.length}/${MAX_ARCANA})</h2>
      <p class="small">Escolha até ${MAX_ARCANA} cartas que mudam como suas magias funcionam!</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;max-width:520px;margin:10px auto">
        ${ARCANA_CARDS.map(c => {
          const on = cur.includes(c.id);
          return `<button class="alt" data-ac="${c.id}" style="padding:10px;border:${on ? '2px solid #f59e0b;background:#3b1f0b' : '1px solid #ffffff30'}">
            <div style="font-size:24px">${c.icon}</div><b>${c.name}</b><br><small style="opacity:.85">${c.desc}</small>
          </button>`;
        }).join('')}
      </div>
      <button class="alt" id="acclose">Fechar</button>`;
    for (const b of ov.querySelectorAll('[data-ac]')) b.onclick = () => {
      meta.arcana = toggleArcanaList(activeArcana(), b.dataset.ac);
      saveMeta(); sound.perk?.(); draw();
    };
    ov.querySelector('#acclose').onclick = () => { ov.hidden = true; };
  };
  draw(); ov.hidden = false;
}

// ============================================================
// #1 CHOQUE DE PODERES (BEAM CLASH ESTILO ANIME)
// ============================================================
const clash = { on: false, meter: 0.5, t: 0, foePos: null, onWin: null, onLose: null, mesh: null, bar: null };
export const isBeamClashActive = () => clash.on;

export function triggerBeamClash(foePos, onWin, onLose) {
  if (clash.on || !S.playing) return false;
  clash.on = true; clash.meter = CLASH_CFG.start; clash.t = CLASH_CFG.dur;
  clash.foePos = foePos.clone(); clash.onWin = onWin; clash.onLose = onLose;
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5, 2), fog: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(3.5, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 4, 6), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  g.add(core, halo); scene.add(g); clash.mesh = g;
  if (!clash.bar) {
    const d = document.createElement('div'); d.id = 'clashbar';
    d.style.cssText = 'position:fixed;bottom:110px;left:50%;transform:translateX(-50%);z-index:68;width:min(360px,88vw);padding:10px 14px;border-radius:14px;background:#100a24ee;border:2px solid #f59e0b;color:#fff;font:700 14px system-ui;text-align:center';
    d.innerHTML = '<div>⚡ CHOQUE DE PODERES! TOQUE RÁPIDO!</div><div style="height:14px;background:#7f1d1d;border-radius:8px;overflow:hidden;margin:6px 0"><i id="clashfill" style="display:block;height:100%;width:45%;background:linear-gradient(90deg,#38bdf8,#facc15)"></i></div><button id="clashbtn" style="width:100%;padding:10px;font-size:16px">💥 EMPURRAR! (Espaço / Toque)</button>';
    document.body.appendChild(d);
    d.querySelector('#clashbtn').addEventListener('pointerdown', e => { e.preventDefault(); tapBeamClash(); });
    clash.bar = d;
  }
  clash.bar.hidden = false;
  inkFrame(0.06, '#08041c', '#fde047');
  triggerFovPunch(7, 0.7);
  sound.wave?.();
  banner('⚡ CHOQUE DE PODERES! Aperte rápido pra empurrar!', 2.2);
  return true;
}

export function tapBeamClash() {
  if (!clash.on) return;
  clash.meter = clashTap(clash.meter);
  S.shake = Math.max(S.shake, 0.4);
  sound.zap?.();
}

function endBeamClash(win) {
  clash.on = false;
  disposeObj(clash.mesh); clash.mesh = null;
  if (clash.bar) clash.bar.hidden = true;
  if (win) {
    const p = clash.foePos || V(player.x, groundY(player.x, player.z), player.z);
    shockRing(p, [5, 4, 1.2], 2, 34, 0.9, 0.45);
    bigHit(p, 1.4, { ground: true, size: 28, runeColor: [4, 3, 1] });
    withKind('lightning', () => hurtArea(p, 24, 38 * mods.dmg, 30, true));
    banner('🏆 CHOQUE VENCIDO! Poder devolvido!', 2.4);
    clash.onWin?.();
  } else {
    damagePlayer(18);
    banner('💥 O poder rival venceu o choque!', 2.0);
    clash.onLose?.();
  }
}

// ============================================================
// #2 PORTAIS ESPACIAIS DUPLOS (PORTAL A <-> PORTAL B)
// ============================================================
const portals = { a: null, b: null, meshA: null, meshB: null, lastWarp: 0 };

function makePortalMesh(col) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.24, 10, 40), new THREE.MeshBasicMaterial({ color: col, fog: false }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  g.add(ring, disc); g.position.y = 2.2;
  return g;
}

export function placePortal(slot = 'a') {
  const pt = aimPoint(center()).clone();
  pt.y = groundY(pt.x, pt.z);
  const isA = slot === 'a';
  if (isA) {
    disposeObj(portals.meshA);
    portals.a = pt;
    portals.meshA = makePortalMesh(new THREE.Color(0.5, 2.8, 6.0));
    portals.meshA.position.set(pt.x, pt.y + 2.2, pt.z);
    scene.add(portals.meshA);
    banner('🌀 Portal Azul (A) aberto!', 1.8);
  } else {
    disposeObj(portals.meshB);
    portals.b = pt;
    portals.meshB = makePortalMesh(new THREE.Color(6.0, 3.2, 0.5));
    portals.meshB.position.set(pt.x, pt.y + 2.2, pt.z);
    scene.add(portals.meshB);
    banner('🌀 Portal Dourado (B) aberto!', 1.8);
  }
  sound.perk?.();
  shockRing(pt, isA ? [0.6, 3, 6] : [6, 3.5, 0.6], 0.5, 6, 0.45, 0.3);
}

export function redirectThroughPortal(pos) {
  if (!portals.a || !portals.b || !pos) return pos;
  if (distXZ(pos, portals.a) < PORTAL_RADIUS * 1.6) {
    shockRing(portals.b, [6, 3.5, 0.6], 1, 10, 0.5, 0.35);
    return portals.b.clone();
  }
  if (distXZ(pos, portals.b) < PORTAL_RADIUS * 1.6) {
    shockRing(portals.a, [0.6, 3, 6], 1, 10, 0.5, 0.35);
    return portals.a.clone();
  }
  return pos;
}

// ============================================================
// #3 CLONES DAS SOMBRAS (ILUSÃO ARCANA)
// ============================================================
const clones = { list: [], t: 0, cd: 0 };
let mirroring = false;

export function castShadowClones() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (now - clones.cd < CLONE_CFG.cd) { banner('🪞 Clones recarregando...', 1.4); return; }
  clones.cd = now; clones.t = CLONE_CFG.dur;
  for (const c of clones.list) disposeObj(c.mesh);
  clones.list.length = 0;
  const offs = cloneOffsets(player.yaw);
  for (const o of offs) {
    const w = buildWizard();
    w.traverse(m => {
      if (m.material) {
        // o corpo do mago junta várias cores numa malha só: o material pode ser uma lista
        const one = q => { const c = q.clone(); c.transparent = true; c.opacity = 0.58; c.emissive?.set('#6366f1'); return c; };
        m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
      }
    });
    const x = player.x + o.x, z = player.z + o.z;
    w.position.set(x, groundY(x, z), z);
    scene.add(w);
    clones.list.push({ mesh: w, off: o });
    shockRing(w.position, [2, 2, 6], 0.5, 5, 0.4, 0.3);
  }
  sound.wave?.();
  banner('🪞 CLONES DAS SOMBRAS! Suas magias saem em triplo (12s)!', 2.6);
}

export function mirrorSpellWithClones(kind, target) {
  if (mirroring || clones.t <= 0 || !clones.list.length || !target) return;
  mirroring = true;
  try {
    for (const c of clones.list) {
      if (c.mesh.userData) c.mesh.userData.castT = 0.45;
      const t2 = target.clone().add(V(rv(5), 0, rv(5)));
      t2.y = groundY(t2.x, t2.z);
      if (kind === 'meteor') launchMeteorAt(t2);
      else if (kind === 'strike') strike(t2);
      else if (kind === 'slash') {
        shockRing(t2, [2.2, 2.8, 6.0], 1, 10, 0.4, 0.3);
        withKind('slash', () => hurtArea(t2, 9, 8 * CLONE_CFG.dmgMul * mods.dmg, 12, true));
      }
    }
  } finally { mirroring = false; }
}

// ============================================================
// #4 TSUNAMI & DOBRAR ÁGUA
// ============================================================
const tsunamis = [];
let tsunamiCd = 0;

export function castTsunami() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (now - tsunamiCd < TSUNAMI_CFG.cd) { banner('🌊 Tsunami recarregando...', 1.4); return; }
  tsunamiCd = now;
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.6, TSUNAMI_CFG.width, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: new THREE.Color(0.2, 1.4, 2.8), transparent: true, opacity: 0.78, roughness: 0.2 })
  );
  const foam = new THREE.Mesh(
    new THREE.BoxGeometry(TSUNAMI_CFG.width, 1.4, 2.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 4.2, 5.5), transparent: true, opacity: 0.85, fog: false })
  );
  foam.position.set(0, 3.6, 1.2);
  g.add(body, foam);
  const pos = V(player.x + dir.x * 6, groundY(player.x, player.z), player.z + dir.z * 6);
  g.position.copy(pos);
  g.rotation.y = Math.atan2(dir.x, dir.z);
  scene.add(g);
  tsunamis.push({ mesh: g, pos, dir, t: TSUNAMI_CFG.dur, hitSet: new Set() });
  clearFires();
  sound.wave?.();
  S.shake = Math.max(S.shake, 1.1);
  banner('🌊 TSUNAMI ARCANA! A onda varre tudo à frente!', 2.4);
}

// ============================================================
// #5 TELECINESE COLOSSAL (ARRANCAR ROCHAS GIGANTES)
// ============================================================
const colossal = { rock: null, t: 0, thrown: false, vel: new THREE.Vector3(), angle: 0, cd: 0 };

export function castColossalThrow() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  if (colossal.rock && !colossal.thrown) {
    // arremessa agora!
    const tgt = aimPoint(center()).clone();
    tgt.y = groundY(tgt.x, tgt.z);
    colossal.vel.copy(tgt).sub(colossal.rock.position).normalize().multiplyScalar(COLOSSAL_CFG.throwSpeed);
    colossal.thrown = true;
    sound.wave?.();
    banner('🪨 ROCHA COLOSSAL ARREMESSADA!', 1.8);
    return;
  }
  const now = performance.now();
  if (now - colossal.cd < COLOSSAL_CFG.cd) { banner('🪨 Telecinese Colossal recarregando...', 1.4); return; }
  colossal.cd = now; colossal.t = COLOSSAL_CFG.holdDur; colossal.thrown = false; colossal.angle = 0;
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(3.4, 1),
    new THREE.MeshStandardMaterial({ color: '#57534e', emissive: new THREE.Color(1.4, 0.7, 2.6), roughness: 0.85 })
  );
  rock.position.set(player.x, groundY(player.x, player.z) + 2, player.z);
  scene.add(rock);
  colossal.rock = rock;
  sound.perk?.();
  banner('🪨 ROCHA COLOSSAL ERGUIDA! Aperte de novo pra arremessar!', 2.6);
}

// ============================================================
// #6 CORRIDA AÉREA DE DRAGÃO (ANÉIS NO CÉU)
// ============================================================
const skyRace = { on: false, idx: 0, t: 0, rings: [], hud: null };

export function startSkyRace() {
  stopSkyRace();
  skyRace.on = true; skyRace.idx = 0; skyRace.t = 0;
  for (let i = 0; i < SKY_RACE_RINGS.length; i++) {
    const r = SKY_RACE_RINGS[i];
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.55, 10, 36),
      new THREE.MeshBasicMaterial({ color: i === 0 ? new THREE.Color(5, 4, 0.8) : new THREE.Color(1.2, 2.8, 5), fog: false })
    );
    m.position.set(r.x, r.y, r.z);
    const next = SKY_RACE_RINGS[(i + 1) % SKY_RACE_RINGS.length];
    m.lookAt(next.x, next.y, next.z);
    scene.add(m);
    skyRace.rings.push(m);
  }
  if (!mount.on) toggleMount();
  player.x = 0; player.z = -12; player.jump = 28;
  if (!skyRace.hud) {
    const h = document.createElement('div'); h.id = 'skyracehud';
    h.style.cssText = 'position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:45;padding:6px 14px;border-radius:12px;background:#100a24dd;border:1px solid #f59e0b;color:#fde68a;font:700 14px system-ui';
    document.body.appendChild(h); skyRace.hud = h;
  }
  skyRace.hud.hidden = false;
  banner('🪁 CORRIDA AÉREA DE DRAGÃO! Passe pelos 10 anéis dourados!', 3.0);
}

export function stopSkyRace() {
  skyRace.on = false;
  for (const m of skyRace.rings) disposeObj(m);
  skyRace.rings.length = 0;
  if (skyRace.hud) skyRace.hud.hidden = true;
}

// ============================================================
// #7 MODO ARQUITETO / DESTRUIÇÃO LIVRE (SANDBOX)
// ============================================================
const sandboxList = [];

export function placeSandboxPiece(pieceId) {
  const p = SANDBOX_PIECES.find(x => x.id === pieceId); if (!p) return;
  const pt = aimPoint(center()).clone();
  pt.y = groundY(pt.x, pt.z);
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(p.w, p.h, p.d),
    new THREE.MeshStandardMaterial({ color: p.col, roughness: 0.78 })
  );
  mesh.position.y = p.h * 0.5;
  mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh);
  g.position.copy(pt);
  g.rotation.y = player.yaw;
  scene.add(g);
  const entry = { g, pos: pt.clone(), r: Math.max(p.w, p.d) * 0.55, kind: p.id === 'barrel' ? 'crate' : 'house', dead: false, sandbox: true };
  things.push(entry);
  sandboxList.push(entry);
  sound.perk?.();
  banner(`${p.icon} ${p.name} posicionado! Destrua com suas magias!`, 1.8);
}

export function clearSandbox() {
  for (const t of sandboxList) {
    disposeObj(t.g);
    const i = things.indexOf(t); if (i >= 0) things.splice(i, 1);
  }
  sandboxList.length = 0;
  banner('🧱 Construções do Arquiteto limpas.', 1.6);
}

export function openArchitectModal() {
  let ov = document.getElementById('archov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'archov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  ov.innerHTML = `<h2>🧱 Modo Arquiteto (Sandbox)</h2>
    <p class="small">Posicione estruturas onde você está mirando, destrua com suas magias e rebobine com Voltar no Tempo!</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;max-width:460px;margin:10px auto">
      ${SANDBOX_PIECES.map(p => `<button class="alt" data-sp="${p.id}" style="padding:10px"><div style="font-size:24px">${p.icon}</div><b>${p.name}</b></button>`).join('')}
    </div>
    <div class="row" style="justify-content:center;margin-top:8px">
      <button class="alt" id="archclr">🗑️ Limpar tudo (${sandboxList.length})</button>
      <button class="alt" id="archclose">Fechar</button>
    </div>`;
  for (const b of ov.querySelectorAll('[data-sp]')) b.onclick = () => { ov.hidden = true; placeSandboxPiece(b.dataset.sp); };
  ov.querySelector('#archclr').onclick = () => { clearSandbox(); ov.hidden = true; };
  ov.querySelector('#archclose').onclick = () => { ov.hidden = true; };
  ov.hidden = false;
}

// ============================================================
// #8 TRANSFORMAÇÃO ELEMENTAL (AVATAR PURO 15 s)
// ============================================================
const avatar = { form: null, t: 0, mesh: null, cd: 0 };
export const avatarDmgMul = () => avatar.t > 0 ? avatarBonus(avatar.form).dmgMul : 1;
export const avatarSpeedMul = () => avatar.t > 0 ? avatarBonus(avatar.form).speedMul : 1;

export function castAvatar(formId = 'flame') {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (now - avatar.cd < 25000) { banner('🔥 Avatar Elemental recarregando...', 1.4); return; }
  const f = AVATAR_FORMS.find(x => x.id === formId) || AVATAR_FORMS[0];
  avatar.cd = now; avatar.form = f.id; avatar.t = f.dur;
  disposeObj(avatar.mesh);
  const g = new THREE.Group();
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.5, 3.6, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...f.glow), transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  aura.position.y = 1.8;
  const crown = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.12, 8, 28).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...f.glow), blending: THREE.AdditiveBlending, fog: false })
  );
  crown.position.y = 3.5;
  g.add(aura, crown); scene.add(g); avatar.mesh = g;
  shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), f.glow, 1, 20, 0.7, 0.4);
  triggerFovPunch(7, 0.7);
  sound.perk?.(); sound.wave?.();
  banner(`${f.icon} ${f.name.toUpperCase()}! Dano ×${f.dmgMul} e aura pura (${f.dur}s)!`, 2.8);
}

// ============================================================
// #10 PESCA ARCANA & SERPENTE DO LAGO
// ============================================================
let fishLine = null, fishTimer = 0;

export function castFishingLine() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  if (fishTimer > 0) return;
  let spot = FISHING_SPOTS[0], best = 1e9;
  for (const s of FISHING_SPOTS) {
    const d = Math.hypot(player.x - s.x, player.z - s.z);
    if (d < best) { best = d; spot = s; }
  }
  if (best > 48) {
    player.x = spot.x - 10; player.z = spot.z - 10;
    banner('🎣 Teleportado para a beira do lago! Jogando linha arcana...', 2.0);
  } else {
    banner('🎣 Linha arcana lançada no lago...', 1.8);
  }
  const from = V(player.x, groundY(player.x, player.z) + 2, player.z);
  const to = V(spot.x, groundY(spot.x, spot.z) + 0.4, spot.z);
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  fishLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
  scene.add(fishLine);
  shockRing(to, [0.8, 3.5, 5.5], 0.4, 5, 0.8, 0.3);
  fishTimer = 1.6;
  sound.pickup?.();
}

// ============================================================
// POLIMENTO: GOLPE DE FINALIZAÇÃO CINEMATOGRÁFICO EM CHEFES (<15% HP)
// ============================================================
let execBtn = null, execTarget = null;
function executeBossNow() {
  const e = execTarget;
  if (!canExecuteBoss(e)) return;
  if (execBtn) execBtn.hidden = true;
  killCam(e, true);
  inkFrame(0.09, '#080318', '#fde047');
  triggerFovPunch(11, 0.9);
  beam(e.pos, [6, 4.5, 1.5], 160, 8, 1.2);
  shockRing(e.pos, [6, 4.5, 1.2], 2, 48, 0.9, 0.45);
  damageEnemy(e, e.hp + 999, e.pos, 35);
  sound.boom?.(e.pos);
  banner('⚡ EXECUÇÃO ARCANA! Chefe finalizado!', 2.6);
}

// ============================================================
// PAINEL UNIFICADO: ARSENAL ÉPICO v36 (1 BOTÃO NA QUICKBAR)
// ============================================================
export function openEpic36Modal() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  let ov = document.getElementById('epic36ov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'epic36ov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const items = [
    ['pa', '🌀', 'Portal Azul (A)', 'Abre Portal A na mira'],
    ['pb', '🟠', 'Portal Dourado (B)', 'Abre Portal B ligado ao A'],
    ['clones', '🪞', 'Clones das Sombras', '2 clones copiam suas magias'],
    ['tsunami', '🌊', 'Tsunami Arcana', 'Onda gigante que varre tudo'],
    ['colossal', '🪨', colossal.rock && !colossal.thrown ? 'Arremessar Rocha!' : 'Telecinese Colossal', 'Arranca e arremessa rocha gigante'],
    ['av_flame', '🔥', 'Avatar de Chamas', 'Transformação pura (15s)'],
    ['av_storm', '⚡', 'Espectro de Raio', 'Velocidade + dano elétrico (15s)'],
    ['av_crystal', '💎', 'Titã de Cristal', 'Aura cristalina poderosa (15s)'],
    ['skyrace', '🪁', skyRace.on ? 'Parar Corrida Aérea' : 'Corrida de Dragão', '10 anéis no céu com medalhas'],
    ['arch', '🧱', 'Modo Arquiteto', 'Construa e destrua fortalezas'],
    ['arcana', '🃏', 'Cartas Arcanas', `Tarô modificador (${activeArcana().length}/${MAX_ARCANA})`],
    ['fish', '🎣', 'Pesca Arcana', 'Pesque runas ou a Serpente do Lago'],
    ['v37', '🌌', 'Poderes Cósmicos v37', 'Gravidade Zero, Gancho, Eclipse, Drone e +6!']
  ];
  ov.innerHTML = `<h2>🌀 Arsenal Épico v36</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;max-width:540px;margin:10px auto">
      ${items.map(([id, ic, nm, ds]) => `<button class="alt" data-e36="${id}" style="padding:9px;text-align:center"><div style="font-size:22px">${ic}</div><b>${nm}</b><br><small style="opacity:.8">${ds}</small></button>`).join('')}
    </div>
    <button class="alt" id="e36close">Fechar</button>`;
  for (const b of ov.querySelectorAll('[data-e36]')) b.onclick = () => {
    ov.hidden = true;
    const id = b.dataset.e36;
    if (id === 'pa') placePortal('a');
    else if (id === 'pb') placePortal('b');
    else if (id === 'clones') castShadowClones();
    else if (id === 'tsunami') castTsunami();
    else if (id === 'colossal') castColossalThrow();
    else if (id.startsWith('av_')) castAvatar(id.slice(3));
    else if (id === 'skyrace') { if (skyRace.on) stopSkyRace(); else startSkyRace(); }
    else if (id === 'arch') openArchitectModal();
    else if (id === 'arcana') openArcanaModal();
    else if (id === 'fish') castFishingLine();
    else if (id === 'v37') openEpic37Modal();
  };
  ov.querySelector('#e36close').onclick = () => { ov.hidden = true; };
  ov.hidden = false;
}

// ============================================================
// LOOP DE ATUALIZAÇÃO (chamado em main.js)
// ============================================================
export function updateEpic36(dt, now) {
  if (!S.playing) return;

  // #9 Cartas Arcanas passivas: A Estrela (+50% regen de mana)
  if (hasArcana('estrela') && stats.mp < 100) stats.mp = Math.min(100, stats.mp + dt * 6);

  // #1 Beam Clash
  if (clash.on) {
    clash.t -= dt;
    clash.meter = clashStep(clash.meter, dt);
    const fill = document.getElementById('clashfill');
    if (fill) fill.style.width = `${(clash.meter * 100).toFixed(1)}%`;
    if (clash.mesh && clash.foePos) {
      const pPos = V(player.x, groundY(player.x, player.z) + 2, player.z);
      clash.mesh.position.lerpVectors(pPos, clash.foePos, clash.meter);
      clash.mesh.rotation.y += dt * 6;
      clash.mesh.scale.setScalar(0.9 + Math.sin(now * 0.03) * 0.15);
      sparks(clash.mesh.position, 4, [5, 4, 1.5], 8);
    }
    const res = clashOutcome(clash.meter, clash.t);
    if (res === 'win') endBeamClash(true);
    else if (res === 'lose') endBeamClash(false);
  }

  // #2 Portais Espaciais Duplos
  if (portals.meshA) portals.meshA.rotation.z += dt * 1.8;
  if (portals.meshB) portals.meshB.rotation.z -= dt * 1.8;
  if (portals.a && portals.b && now - portals.lastWarp > PORTAL_CD_MS) {
    const nearA = Math.hypot(player.x - portals.a.x, player.z - portals.a.z) < PORTAL_RADIUS;
    const nearB = Math.hypot(player.x - portals.b.x, player.z - portals.b.z) < PORTAL_RADIUS;
    if (nearA || nearB) {
      const dst = portalDest(nearA, portals.a, portals.b);
      if (dst) {
        portals.lastWarp = now;
        player.x = dst.x; player.z = dst.z;
        shockRing(V(dst.x, dst.y + 0.3, dst.z), nearA ? [6, 3.5, 0.6] : [0.6, 3, 6], 1, 8, 0.5, 0.35);
        sound.pickup?.();
        S.screenFlash = Math.max(S.screenFlash, 0.25);
      }
    }
  }

  // #3 Clones das Sombras
  if (clones.t > 0) {
    clones.t -= dt;
    const offs = cloneOffsets(player.yaw);
    clones.list.forEach((c, i) => {
      const tx = player.x + offs[i].x, tz = player.z + offs[i].z;
      c.mesh.position.x += (tx - c.mesh.position.x) * Math.min(1, dt * 6);
      c.mesh.position.z += (tz - c.mesh.position.z) * Math.min(1, dt * 6);
      c.mesh.position.y = groundY(c.mesh.position.x, c.mesh.position.z);
      c.mesh.rotation.y = player.yaw + Math.PI;
      if (c.mesh.userData) c.mesh.userData.castT = Math.max(0, (c.mesh.userData.castT || 0) - dt);
      animateWizard(c.mesh, { speed: 4, dt, castT: c.mesh.userData?.castT || 0 });
    });
    if (clones.t <= 0) { for (const c of clones.list) disposeObj(c.mesh); clones.list.length = 0; }
  }

  // #4 Tsunami
  for (const w of tsunamis) {
    w.t -= dt;
    w.pos.addScaledVector(w.dir, TSUNAMI_CFG.speed * dt);
    w.pos.y = groundY(w.pos.x, w.pos.z);
    w.mesh.position.copy(w.pos);
    if (Math.random() < 0.7) glow.add(w.pos.x + rv(8), w.pos.y + rand(1, 5), w.pos.z + rv(8), rv(2), rand(2, 5), rv(2), 0.5, 0.9, 0.1, [1.5, 3.8, 6], [0.4, 1.5, 3.5], 1, 0.2, 0);
    for (const e of enemies) {
      if (e.alive && !w.hitSet.has(e) && tsunamiHits(w.pos, w.dir, e.pos)) {
        w.hitSet.add(e);
        damageEnemy(e, TSUNAMI_CFG.dmg * mods.dmg, w.pos, TSUNAMI_CFG.push);
      }
    }
    if (w.t <= 0) { disposeObj(w.mesh); w.done = true; }
  }
  prune(tsunamis, w => !w.done);

  // #5 Telecinese Colossal
  if (colossal.rock) {
    colossal.t -= dt;
    if (!colossal.thrown) {
      colossal.angle += dt * 2.4;
      const o = colossalOrbitPos(player.x, groundY(player.x, player.z), player.z, colossal.angle);
      colossal.rock.position.set(o.x, o.y, o.z);
      colossal.rock.rotation.x += dt * 1.5; colossal.rock.rotation.y += dt * 2.1;
      if (colossal.t <= 0) castColossalThrow();
    } else {
      colossal.vel.y -= 18 * dt;
      colossal.rock.position.addScaledVector(colossal.vel, dt);
      colossal.rock.rotation.x += dt * 4;
      const gy = groundY(colossal.rock.position.x, colossal.rock.position.z);
      if (colossal.rock.position.y <= gy + 1.5 || colossal.t <= -4) {
        const p = colossal.rock.position.clone(); p.y = gy;
        disposeObj(colossal.rock); colossal.rock = null;
        carve([{ x: p.x, z: p.z, r: 12, depth: 3.5, burn: 0.4 }]);
        for (const t of near(p.x, p.z, 18)) if (!t.dead && distXZ(t.pos, p) - effR(t) < 14) shatter(t, p, 1.5, false);
        withKind('quake', () => hurtArea(p, COLOSSAL_CFG.blastR, COLOSSAL_CFG.dmg * mods.dmg, 36, true));
        applyBlast(p, 35, 38, 0.9);
        shockRing(p, [3.5, 2.2, 5.5], 1.5, 28, 0.7, 0.4);
        sound.boom?.(p); S.shake = Math.max(S.shake, 2.2);
      }
    }
  }

  // #6 Corrida Aérea de Dragão
  if (skyRace.on) {
    skyRace.t += dt;
    const r = SKY_RACE_RINGS[skyRace.idx];
    const py = groundY(player.x, player.z) + (player.jump || 0);
    if (skyRace.hud) skyRace.hud.textContent = `🪁 Anel ${skyRace.idx + 1}/${SKY_RACE_RINGS.length} · ${skyRace.t.toFixed(1)}s`;
    if (r && Math.hypot(player.x - r.x, py - r.y, player.z - r.z) < 11) {
      sound.perk?.();
      if (skyRace.rings[skyRace.idx]) skyRace.rings[skyRace.idx].visible = false;
      skyRace.idx++;
      if (skyRace.idx >= SKY_RACE_RINGS.length) {
        const med = skyRaceMedal(skyRace.t);
        meta.crystals += med.reward; saveMeta();
        banner(`${med.icon} Corrida concluída em ${skyRace.t.toFixed(1)}s! Medalha ${med.name} (+${med.reward} 💎)!`, 3.8);
        stopSkyRace();
      } else if (skyRace.rings[skyRace.idx]) {
        skyRace.rings[skyRace.idx].material.color.setRGB(5, 4, 0.8);
      }
    }
  }

  // #8 Avatar Elemental
  if (avatar.t > 0) {
    avatar.t -= dt;
    const f = AVATAR_FORMS.find(x => x.id === avatar.form);
    if (avatar.mesh) {
      avatar.mesh.position.set(player.x, groundY(player.x, player.z) + (player.jump || 0), player.z);
      avatar.mesh.rotation.y += dt * 3;
    }
    if (f && Math.random() < dt * 18) {
      glow.add(player.x + rv(1.2), groundY(player.x, player.z) + rand(0.3, 2.6), player.z + rv(1.2), rv(0.8), rand(1.5, 4), rv(0.8), 0.35, 0.5, 0.08, f.glow, [0.5, 0.5, 0.5], 1, 0.1, 0);
    }
    if (avatar.t <= 0) { disposeObj(avatar.mesh); avatar.mesh = null; avatar.form = null; }
  }

  // #10 Pesca Arcana
  if (fishTimer > 0) {
    fishTimer -= dt;
    if (fishTimer <= 0) {
      disposeObj(fishLine); fishLine = null;
      const res = rollFishCatch(Math.random());
      if (res.boss) {
        const s = spawnEnemy('golem', { x: player.x + 14, z: player.z + 14 });
        if (s) { s.label = '🐍 Serpente do Lago'; s.maxHp = s.hp = 65; s.boss = true; }
        banner('🐍 VOCÊ PESCOU A SERPENTE DO LAGO! Prepare-se!', 3.2);
        sound.boom?.();
      } else {
        meta.crystals += res.reward; saveMeta();
        toast(`${res.icon} Pesca Arcana`, `${res.name} (+${res.reward} 💎)`);
        sound.perk?.();
      }
    }
  }

  // Polimento: Botão de Execução Cinematográfica em Chefes (< 15% HP)
  execTarget = enemies.find(canExecuteBoss) || null;
  if (execTarget) {
    if (!execBtn) {
      execBtn = document.createElement('button'); execBtn.id = 'execbtn';
      execBtn.style.cssText = 'position:fixed;bottom:145px;left:50%;transform:translateX(-50%);z-index:55;padding:10px 18px;border-radius:999px;border:2px solid #fde047;background:linear-gradient(135deg,#b45309,#dc2626);color:#fff;font:800 15px system-ui;box-shadow:0 0 22px #f59e0b;cursor:pointer';
      execBtn.textContent = '⚡ FINALIZAR CHEFE!';
      execBtn.addEventListener('pointerdown', e => { e.preventDefault(); executeBossNow(); });
      document.body.appendChild(execBtn);
    }
    execBtn.hidden = S.paused;
  } else if (execBtn) {
    execBtn.hidden = true;
  }
}

export function resetEpic36() {
  if (clash.on) endBeamClash(false);
  disposeObj(portals.meshA); disposeObj(portals.meshB); portals.a = portals.b = portals.meshA = portals.meshB = null;
  for (const c of clones.list) disposeObj(c.mesh); clones.list.length = 0; clones.t = 0;
  for (const w of tsunamis) disposeObj(w.mesh); tsunamis.length = 0;
  disposeObj(colossal.rock); colossal.rock = null;
  stopSkyRace();
  disposeObj(avatar.mesh); avatar.mesh = null; avatar.t = 0; avatar.form = null;
  disposeObj(fishLine); fishLine = null; fishTimer = 0;
  if (execBtn) execBtn.hidden = true;
}
