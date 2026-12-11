// v39.0 — 8 Mecânicas Fora da Caixa (Katamari Arcano, Bolha de Tempo, Possessão, Poções Caóticas,
// @imports-begin
import { isAdmin } from '../meta/account.js';
// @imports-end
// Aldeões Fofoqueiros, Escultor de Terreno, Dimensão Invertida, Sopro/Grito do Microfone) +
// Barra Personalizável Unificada de Poderes Especiais.
import * as THREE from 'three';
import {
  BUBBLE_CFG, CHAOS_POTIONS, DEFAULT_EXTRA_BAR, EXTRA_SPELLS, KATAMARI_CFG,
  POSSESS_CFG, UPSIDE_CFG, classifyMicVolume, inTimeBubble, katamariGrow,
  pickVillagerLine, sculptSpec, toggleExtraBar
} from './chaos39calc.js';
import { camera, scene } from '../core/engine.js';
import { S, mods, player } from '../state.js';
import { V, distXZ, prune } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { groundY } from './buildings.js';
import { aimPoint, toScreen } from '../aim.js';
import { center, withKind } from '../magic/spells.js';
import { damageEnemy, enemies, hurtArea, spawnEnemy } from '../enemies/enemies.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { meta, saveMeta } from '../meta/talents.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { impact, inkFrame } from '../fx/impact.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { applyBlast } from '../fx/physics.js';
import { carve } from './terrain.js';
import { claim, effR, near } from './things.js';
import { meteors } from '../fx/destruction.js';
import { castBlackHole } from '../magic/alts.js';
import { triggerRewind } from '../magic/rewind33.js';
import { castDomainExpansion, castStarAsteroid, castThousandBlades } from './grand35.js';
import {
  castAvatar, castColossalThrow, castShadowClones, castTsunami, placePortal
} from './epic36.js';
import {
  castAlliedColossus, castArcaneGrapple, castCelestialBow, castCrystalPrison,
  castDimensionalMirror, castSolarEclipse, castZeroGravity
} from './epic37.js';
import {
  castCatapult, castEchoPast, castFlyingSwords, castSurfacePaint,
  openTouchRunePad, openWarSimulator, startVillageSiege, toggleChaosWheel
} from './v40.js';

function disposeObj(obj) {
  if (!obj) return;
  scene.remove(obj);
  obj.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
}

// ============================================================
// #1 KATAMARI ARCANO (BOLA GIGANTE DE DESTROÇOS)
// ============================================================
const kat = { on: false, mesh: null, pos: null, r: 2.2, t: 0, absorbed: 0, cd: 0 };
const katCoreGeo = new THREE.IcosahedronGeometry(1, 1);
const katCoreMat = new THREE.MeshStandardMaterial({ color: '#4f46e5', emissive: new THREE.Color(1.4, 0.9, 3.6), roughness: 0.4 });
const katStubGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
const katTreeMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.8 });
const katStoneMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.9 });

export function castKatamari() {
  if (kat.on && kat.mesh) {
    // Detona o Katamari agora!
    const p = kat.pos.clone();
    scene.remove(kat.mesh); kat.mesh = null; kat.on = false;
    shockRing(p, [6, 3.8, 1.0], 2, kat.r * 3.5, 0.9, 0.45);
    withKind('quake', () => hurtArea(p, kat.r * 3.2, (16 + kat.absorbed * 4) * mods.dmg, 36, true));
    applyBlast(p, kat.r * 4, 45, 0.9);
    sound.boom?.(p); S.shake = Math.max(S.shake, 2.2);
    banner(`⚽ KATAMARI DETONADO! (${kat.absorbed} objetos absorvidos!)`, 2.4);
    return;
  }
  const now = performance.now();
  if (now - kat.cd < KATAMARI_CFG.cd) { banner('⚽ Katamari recarregando...', 1.4); return; }
  kat.cd = now; kat.on = true; kat.r = KATAMARI_CFG.startR; kat.t = KATAMARI_CFG.dur; kat.absorbed = 0;
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); dir.y = 0; dir.normalize();
  kat.pos = V(player.x + dir.x * 7, groundY(player.x + dir.x * 7, player.z + dir.z * 7) + kat.r, player.z + dir.z * 7);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(katCoreGeo, katCoreMat));
  g.scale.setScalar(kat.r); g.position.copy(kat.pos);
  scene.add(g); kat.mesh = g;
  sound.wave?.();
  banner('⚽ KATAMARI ARCANO! Role pelo mapa grudando tudo e aperte de novo pra explodir!', 2.8);
}

// ============================================================
// #2 BOLHA DE TEMPO LOCALIZADA (EMPILHA PROJÉTEIS NO AR)
// ============================================================
const bubble = { center: null, t: 0, mesh: null, cd: 0 };

export function castTimeBubble() {
  const now = performance.now();
  if (now - bubble.cd < BUBBLE_CFG.cd) { banner('🫧 Bolha do Tempo recarregando...', 1.4); return; }
  bubble.cd = now; bubble.t = BUBBLE_CFG.dur;
  const pt = aimPoint(center()).clone(); pt.y = groundY(pt.x, pt.z) + 4;
  bubble.center = pt;
  disposeObj(bubble.mesh);
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(BUBBLE_CFG.radius, 28, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3.2, 5.5), transparent: true, opacity: 0.22, side: THREE.DoubleSide, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  m.position.copy(pt); scene.add(m); bubble.mesh = m;
  shockRing(pt, [0.8, 3.5, 6.0], 1, BUBBLE_CFG.radius, 0.6, 0.35);
  sound.perk?.();
  banner('🫧 BOLHA DO TEMPO! Tudo dentro congela a 5% — empilhe meteoros lá dentro!', 2.8);
}

// ============================================================
// #3 POSSESSÃO DE CRIATURAS (JOGUE COMO O INIMIGO / GOLEM)
// ============================================================
const possess = { on: false, target: null, t: 0, origPos: null, cd: 0 };

export function castPossess() {
  if (possess.on) {
    possess.on = false; possess.t = 0;
    if (possess.origPos) { player.x = possess.origPos.x; player.z = possess.origPos.z; }
    possess.target = null;
    banner('🎭 Você voltou pro seu corpo de mago!', 1.8);
    return;
  }
  const now = performance.now();
  if (now - possess.cd < POSSESS_CFG.cd) { banner('🎭 Possessão recarregando...', 1.4); return; }
  let best = null, bd = POSSESS_CFG.range;
  for (const e of enemies) if (e.alive) { const d = distXZ(e.pos, player); if (d < bd) { bd = d; best = e; } }
  if (!best) best = spawnEnemy('golem', { x: player.x + 8, z: player.z + 8 });
  if (!best) return;
  possess.cd = now; possess.on = true; possess.target = best; possess.t = POSSESS_CFG.dur;
  possess.origPos = V(player.x, groundY(player.x, player.z), player.z);
  player.x = best.pos.x; player.z = best.pos.z;
  shockRing(best.pos, [4.5, 1.2, 5.5], 1, 10, 0.5, 0.35);
  sound.perk?.();
  banner('🎭 POSSESSÃO! Você controla o corpo da criatura por 14s (aperte de novo pra sair)!', 2.8);
}

// ============================================================
// #4 POÇÕES ARREMESSÁVEIS CAÓTICAS (ENCOLHER / BORRACHA / TROCA)
// ============================================================
const shrunk = new Map(); // enemy -> { t, origScale }
const bouncy = new Map(); // enemy -> t

export function castChaosPotion(kind = 'shrink') {
  const pt = aimPoint(center()).clone(); pt.y = groundY(pt.x, pt.z);
  const spec = CHAOS_POTIONS[kind] || CHAOS_POTIONS.shrink;
  if (kind === 'shrink') {
    shockRing(pt, [1.5, 5.5, 2.2], 1, spec.radius, 0.55, 0.35);
    let n = 0;
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pt) <= spec.radius) {
        if (!shrunk.has(e)) shrunk.set(e, { t: spec.dur, orig: e.g.scale.x });
        else shrunk.get(e).t = spec.dur;
        e.g.scale.setScalar(spec.scale);
        n++;
      }
    }
    sound.perk?.();
    banner(n ? `🧪 POÇÃO DE ENCOLHER! ${n} inimigo(s) viraram formigas!` : '🧪 Poção de Encolher jogada! Mire perto dos inimigos!', 2.2);
  } else if (kind === 'bounce') {
    shockRing(pt, [5.5, 2.2, 4.5], 1, spec.radius, 0.55, 0.35);
    let n = 0;
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pt) <= spec.radius) {
        bouncy.set(e, spec.dur);
        e.air = true; e.vel.set(rv(10), rand(14, 22), rv(10));
        n++;
      }
    }
    sound.wave?.();
    banner(n ? `🏀 POÇÃO BORRACHA! ${n} inimigo(s) quicando sem parar!` : '🏀 Poção Borracha jogada! Mire perto dos inimigos!', 2.2);
  } else {
    let best = null, bd = spec.range;
    for (const e of enemies) if (e.alive) { const d = distXZ(e.pos, pt); if (d < bd) { bd = d; best = e; } }
    if (!best) { banner('🔀 Mire perto de um inimigo pra trocar de lugar!', 1.8); return; }
    const px = player.x, pz = player.z;
    player.x = best.pos.x; player.z = best.pos.z;
    best.pos.x = px; best.pos.z = pz; best.pos.y = groundY(px, pz); best.g.position.copy(best.pos);
    shockRing(V(player.x, groundY(player.x, player.z) + 0.3, player.z), [4, 2, 6], 1, 8, 0.45, 0.3);
    shockRing(best.pos, [4, 2, 6], 1, 8, 0.45, 0.3);
    sound.pickup?.();
    banner('🔀 TROCA DE LUGAR! Você e o inimigo trocaram instantaneamente!', 2.2);
  }
}

// ============================================================
// #5 ALDEÕES VIVOS & FOFOQUEIROS (BALÕES DE FALA)
// ============================================================
const bubbles = [];
let lastVillagerReact = 0;

export function triggerVillagerReaction(pos, mood = 'panic') {
  const now = performance.now();
  if (now - lastVillagerReact < 2800 || bubbles.length >= 2) return;
  if (Math.hypot(pos.x, pos.z) > 160) return; // só perto da vila
  lastVillagerReact = now;
  const el = document.createElement('div');
  el.textContent = pickVillagerLine(mood);
  el.style.cssText = 'position:fixed;z-index:42;padding:5px 10px;border-radius:12px;background:#ffffffef;color:#111;font:700 12px system-ui;pointer-events:none;box-shadow:0 4px 12px #0005;white-space:nowrap';
  document.body.appendChild(el);
  bubbles.push({ el, pos: V(pos.x + rv(6), groundY(pos.x, pos.z) + 3.2, pos.z + rv(6)), t: 3.0 });
}

// ============================================================
// #6 ESCULTOR DE TERRENO (ERGUER MONTANHA / CAVAR CANAL)
// ============================================================
export function castSculpt(modeId = 'raise') {
  const sp = sculptSpec(modeId);
  const pt = aimPoint(center()).clone(); pt.y = groundY(pt.x, pt.z);
  carve([{ x: pt.x, z: pt.z, r: sp.r, depth: sp.depth, burn: modeId === 'dig' ? 0.2 : 0 }]);
  if (modeId === 'raise') {
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pt) < sp.r + 2) {
        e.air = true; e.vel.y = Math.max(e.vel.y, 24);
      }
    }
    dust(pt, 18, 6, 6);
    banner('⬆️ MONTANHA ERGUIDA! Inimigos lançados pro alto!', 2.0);
  } else {
    dust(pt, 14, 5, 4);
    banner('⬇️ CANAL ESCAVADO! Traga a água do lago pra vila!', 2.0);
  }
  sound.crumble?.(pt);
}

// ============================================================
// #7 DIMENSÃO INVERTIDA (UPSIDE DOWN)
// ============================================================
const upside = { t: 0, chest: null, chestPos: null, cd: 0 };

export function castUpsideDown() {
  const now = performance.now();
  if (now - upside.cd < UPSIDE_CFG.cd) { banner('🙃 Dimensão Invertida recarregando...', 1.4); return; }
  upside.cd = now; upside.t = UPSIDE_CFG.dur;
  impact.darkT = Math.max(impact.darkT || 0, UPSIDE_CFG.dur);
  disposeObj(upside.chest);
  const a = Math.random() * Math.PI * 2;
  const cx = player.x + Math.cos(a) * 26, cz = player.z + Math.sin(a) * 26;
  const cy = groundY(cx, cz) + 1.0;
  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 1.5, 1.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 1.2, 4.8), fog: false })
  );
  chest.position.set(cx, cy, cz); scene.add(chest);
  upside.chest = chest; upside.chestPos = V(cx, cy, cz);
  beam(upside.chestPos, [5.5, 1.2, 4.8], 80, 2.5, 1.5);
  inkFrame(0.08, '#1a032b', '#f43f5e');
  sound.wave?.();
  banner('🙃 DIMENSÃO INVERTIDA! Cinzas sobem, gravidade leve e um Baú Secreto (+40 💎) surgiu!', 3.2);
}

// ============================================================
// #8 MAGIA POR SOPRO E GRITO (VOLUME REAL DO MICROFONE — OPT-IN)
// ============================================================
const mic = { on: false, ctx: null, analyser: null, data: null, stream: null, cd: 0 };

export async function toggleMicMagic() {
  if (mic.on) {
    mic.on = false;
    try { mic.stream?.getTracks().forEach(t => t.stop()); mic.ctx?.close(); } catch { /* ok */ }
    mic.stream = mic.ctx = mic.analyser = null;
    banner('🎙️ Magia por Sopro/Grito desligada.', 1.6);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser(); an.fftSize = 256;
    src.connect(an);
    mic.on = true; mic.ctx = ctx; mic.analyser = an; mic.stream = stream; mic.data = new Uint8Array(an.fftSize);
    banner('🎙️ SOPRO / GRITO LIGADO! Assopre pra criar vento ou grite/bata palma pra onda de choque!', 3.2);
  } catch {
    toast('🎙️ Microfone', 'Permissão negada ou indisponível');
  }
}

// ============================================================
// #9 BARRA PERSONALIZÁVEL UNIFICADA (DISPATCH + SELETOR)
// ============================================================
export function getExtraHotbarIds() {
  if (Array.isArray(meta.extraHotbar)) return meta.extraHotbar;
  const lv = meta.lvl?.level || 1;
  if (isAdmin() || lv >= 15) return [...DEFAULT_EXTRA_BAR];
  return [];
}

export function castExtraSpell(id) {
  if (id === 'singularity') castBlackHole(aimPoint(center()), true);
  else if (id === 'rewind') triggerRewind();
  else if (id === 'domain') castDomainExpansion();
  else if (id === 'asteroid') castStarAsteroid();
  else if (id === 'blades') castThousandBlades();
  else if (id === 'tsunami') castTsunami();
  else if (id === 'colossal') castColossalThrow();
  else if (id === 'bow') castCelestialBow();
  else if (id === 'timebubble') castTimeBubble();
  else if (id === 'portalA') placePortal('a');
  else if (id === 'portalB') placePortal('b');
  else if (id === 'grapple') castArcaneGrapple();
  else if (id === 'zerog') castZeroGravity();
  else if (id === 'mirror') castDimensionalMirror();
  else if (id === 'katamari') castKatamari();
  else if (id === 'possess') castPossess();
  else if (id === 'pot_shrink') castChaosPotion('shrink');
  else if (id === 'pot_bounce') castChaosPotion('bounce');
  else if (id === 'pot_swap') castChaosPotion('swap');
  else if (id === 'sculpt_up') castSculpt('raise');
  else if (id === 'sculpt_dig') castSculpt('dig');
  else if (id === 'upside') castUpsideDown();
  else if (id === 'micmagic') toggleMicMagic();
  else if (id === 'clones') castShadowClones();
  else if (id === 'avatar') castAvatar('flame');
  else if (id === 'eclipse') castSolarEclipse();
  else if (id === 'prison') castCrystalPrison();
  else if (id === 'colossus') castAlliedColossus();
  else if (id === 'swords40') castFlyingSwords();
  else if (id === 'catapult40') castCatapult();
  else if (id === 'war40') openWarSimulator();
  else if (id === 'runepad40') openTouchRunePad();
  else if (id === 'echo40') castEchoPast();
  else if (id === 'oil40') castSurfacePaint('oil');
  else if (id === 'mud40') castSurfacePaint('mud');
  else if (id === 'ice40') castSurfacePaint('ice');
  else if (id === 'wheel40') toggleChaosWheel();
  else if (id === 'siege40') startVillageSiege();
}

export function renderExtraHotbarButtons(mainContainer, secondContainer, useTwoBars) {
  for (const old of document.querySelectorAll('.sp.extra39')) old.remove();
  const list = getExtraHotbarIds();
  const target = (useTwoBars && secondContainer) ? secondContainer : mainContainer;
  if (!target) return 0;
  const gear = document.getElementById('hbgear');
  let count = 0;
  for (const id of list) {
    const sp = EXTRA_SPELLS.find(x => x.id === id);
    if (!sp) continue;
    const btn = document.createElement('div');
    btn.className = 'sp extra39';
    btn.dataset.ex = sp.id;
    btn.title = sp.name;
    btn.style.borderColor = '#a78bfa';
    btn.innerHTML = `${sp.icon}<small style="font-size:8px">${sp.name.slice(0, 6)}</small>`;
    btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castExtraSpell(sp.id); });
    if (target === mainContainer && gear && gear.parentNode === target) target.insertBefore(btn, gear);
    else target.appendChild(btn);
    count++;
  }
  return count;
}

export function buildExtraBarEditorHtml() {
  const cur = getExtraHotbarIds();
  const cats = [...new Set(EXTRA_SPELLS.map(s => s.cat))];
  return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #ffffff26">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
      <b>✨ Poderes Especiais na Barra (${cur.length}/${EXTRA_SPELLS.length})</b>
      <div style="display:flex;gap:5px">
        <button id="exAll2" style="padding:4px 8px;font-size:12px">✅ Todas em 2 barras</button>
        <button id="exClr" class="alt" style="padding:4px 8px;font-size:12px">Limpar</button>
      </div>
    </div>
    <p style="opacity:.75;margin:4px 0 8px">Toque pra fixar ou tirar direto da barra de magias (ou clique em ▶ pra lançar já!):</p>
    ${cats.map(cat => `<div style="font-size:12px;color:#c4b5fd;margin:6px 0 3px"><b>${cat}</b></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:5px">
        ${EXTRA_SPELLS.filter(s => s.cat === cat).map(s => {
          const on = cur.includes(s.id);
          return `<div style="display:flex;gap:4px;align-items:center;padding:5px 7px;border-radius:9px;background:${on ? '#7c3aed66' : '#ffffff12'};border:1px solid ${on ? '#c4b5fd' : '#ffffff1a'}">
            <button data-ex-tog="${s.id}" style="flex:1;text-align:left;background:transparent;border:0;color:#fff;font-size:12px;padding:0;cursor:pointer">${on ? '✅' : '➕'} ${s.icon} ${s.name}</button>
            <button data-ex-cast="${s.id}" title="Lançar agora" style="padding:2px 6px;font-size:11px">▶</button>
          </div>`;
        }).join('')}
      </div>`).join('')}
  </div>`;
}

export function bindExtraBarEditor(el, onChange, onClose) {
  for (const b of el.querySelectorAll('[data-ex-tog]')) b.onclick = () => {
    meta.extraHotbar = toggleExtraBar(getExtraHotbarIds(), b.dataset.exTog, EXTRA_SPELLS.length);
    saveMeta(); sound.perk?.(); onChange();
  };
  for (const b of el.querySelectorAll('[data-ex-cast]')) b.onclick = () => {
    const id = b.dataset.exCast;
    onClose();
    castExtraSpell(id);
  };
  const allBtn = el.querySelector('#exAll2');
  if (allBtn) allBtn.onclick = () => {
    meta.hotbar = null;
    meta.hotbar2 = true;
    meta.extraHotbar = EXTRA_SPELLS.map(s => s.id);
    saveMeta(); sound.perk?.(); onChange();
  };
  const clrBtn = el.querySelector('#exClr');
  if (clrBtn) clrBtn.onclick = () => {
    meta.extraHotbar = [];
    saveMeta(); onChange();
  };
}

// ============================================================
// LOOP DE ATUALIZAÇÃO v39 (chamado em main.js)
// ============================================================
export function updateChaos39(dt) {
  if (!S.playing) return;

  // #1 Katamari Arcano rolando e grudando tudo
  if (kat.on && kat.mesh && kat.pos) {
    kat.t -= dt;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); dir.y = 0; dir.normalize();
    kat.pos.addScaledVector(dir, KATAMARI_CFG.speed * dt);
    kat.pos.y = groundY(kat.pos.x, kat.pos.z) + kat.r * 0.85;
    kat.mesh.position.copy(kat.pos);
    kat.mesh.rotation.x += dt * 4.5; kat.mesh.rotation.z -= dt * 3.0;
    for (const t of near(kat.pos.x, kat.pos.z, kat.r + 3)) {
      if (t.dead || t.kind === 'hill' || distXZ(t.pos, kat.pos) > kat.r + effR(t)) continue;
      const g = claim(t);
      if (g) {
        scene.remove(g);
        kat.r = katamariGrow(kat.r, 0.38);
        kat.absorbed++;
        kat.mesh.scale.setScalar(kat.r);
        const stub = new THREE.Mesh(katStubGeo, t.kind === 'tree' ? katTreeMat : katStoneMat);
        stub.position.set(rv(0.9), rv(0.9), rv(0.9)).normalize().multiplyScalar(0.92);
        kat.mesh.add(stub);
        sound.pickup?.();
      }
    }
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, kat.pos) < kat.r + e.radius) {
        damageEnemy(e, 18 * mods.dmg, kat.pos, 26);
        kat.r = katamariGrow(kat.r, 0.25); kat.absorbed++; kat.mesh.scale.setScalar(kat.r);
      }
    }
    if (kat.t <= 0) castKatamari();
  }

  // #2 Bolha de Tempo Localizada (desacelera inimigos e meteoros dentro!)
  if (bubble.t > 0 && bubble.center) {
    bubble.t -= dt;
    if (bubble.mesh) bubble.mesh.rotation.y += dt * 0.6;
    for (const e of enemies) {
      if (e.alive && inTimeBubble(bubble.center, e.pos)) {
        e.stun = Math.max(e.stun || 0, 0.2);
      }
    }
    for (const m of meteors) {
      if (m.rock && m.v && inTimeBubble(bubble.center, m.rock.position)) {
        // segura o meteoro quase parado dentro da bolha!
        m.rock.position.addScaledVector(m.v, -dt * (1 - BUBBLE_CFG.timeScale));
      }
    }
    if (bubble.t <= 0) {
      const p = bubble.center.clone();
      disposeObj(bubble.mesh); bubble.mesh = null; bubble.center = null;
      shockRing(p, [0.8, 3.8, 6.0], 2, 22, 0.7, 0.4);
      sound.boom?.(p);
      banner('🫧 BOLHA ESTOUROU! Tudo liberado de uma vez!', 1.8);
    }
  }

  // #3 Possessão de Criaturas
  if (possess.on && possess.target) {
    possess.t -= dt;
    if (!possess.target.alive || possess.t <= 0) {
      castPossess();
    } else {
      possess.target.pos.set(player.x, groundY(player.x, player.z), player.z);
      possess.target.g.position.copy(possess.target.pos);
      possess.target.g.rotation.y = player.yaw + Math.PI;
    }
  }

  // #4 Poções Caóticas (Encolher / Borracha)
  for (const [e, st] of shrunk) {
    st.t -= dt;
    if (!e.alive || st.t <= 0) { if (e.g) e.g.scale.setScalar(st.orig); shrunk.delete(e); }
  }
  for (const [e, t] of bouncy) {
    const nt = t - dt;
    if (!e.alive || nt <= 0) { bouncy.delete(e); continue; }
    bouncy.set(e, nt);
    if (!e.air) { e.air = true; e.vel.set(rv(9), rand(13, 20), rv(9)); sound.pickup?.(); }
  }

  // #5 Balões de fala dos Aldeões
  for (const b of bubbles) {
    b.t -= dt;
    const s = toScreen(b.pos);
    b.el.style.display = s.front ? 'block' : 'none';
    b.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;
    if (b.t <= 0) { b.el.remove(); b.done = true; }
  }
  prune(bubbles, b => !b.done);

  // #7 Dimensão Invertida (cinzas subindo + baú secreto)
  if (upside.t > 0) {
    upside.t -= dt;
    if (Math.random() < dt * 22) {
      glow.add(player.x + rv(24), groundY(player.x, player.z) + rand(0.5, 4), player.z + rv(24), rv(0.5), rand(2.2, 5.5), rv(0.5), 0.22, 1.4, 0.05, [4.8, 0.8, 3.2], [1.2, 0.2, 1.8], 0.85, 0, 0);
    }
    if (upside.chest && upside.chestPos) {
      upside.chest.rotation.y += dt * 2.2;
      if (distXZ(player, upside.chestPos) < 4.5) {
        disposeObj(upside.chest); upside.chest = null; upside.chestPos = null;
        meta.crystals += UPSIDE_CFG.chestReward; saveMeta();
        sound.perk?.();
        toast('🙃 Baú do Lado Invertido!', `+${UPSIDE_CFG.chestReward} 💎`);
      }
    }
    if (upside.t <= 0) { disposeObj(upside.chest); upside.chest = null; upside.chestPos = null; }
  }

  // #8 Magia por Sopro e Grito (Microfone opt-in)
  if (mic.on && mic.analyser && mic.data) {
    mic.cd = Math.max(0, mic.cd - dt);
    mic.analyser.getByteTimeDomainData(mic.data);
    let sum = 0;
    for (let i = 0; i < mic.data.length; i++) { const v = (mic.data[i] - 128) / 128; sum += v * v; }
    const rms = Math.sqrt(sum / mic.data.length);
    const kind = classifyMicVolume(rms);
    if (kind === 'shout' && mic.cd <= 0) {
      mic.cd = 1.4;
      const p = V(player.x, groundY(player.x, player.z) + 0.4, player.z);
      shockRing(p, [5.5, 3.8, 1.2], 2, 34, 0.7, 0.4);
      withKind('wave', () => hurtArea(p, 26, 22 * mods.dmg, 36, true));
      applyBlast(p, 32, 36, 0.8);
      triggerFovPunch(8, 0.6); sound.boom?.(p);
      banner('🎙️ GRITO ARCANO! Onda de choque liberada!', 1.6);
    } else if (kind === 'blow' && mic.cd <= 0) {
      mic.cd = 0.45;
      const p = V(player.x, groundY(player.x, player.z) + 0.6, player.z);
      applyBlast(p, 18, 14, 0.3);
      dust(p, 8, 4, 2);
    }
  }
}

export function resetChaos39() {
  if (kat.mesh) { scene.remove(kat.mesh); kat.mesh = null; }
  kat.on = false; kat.pos = null; kat.t = 0; kat.absorbed = 0;
  disposeObj(bubble.mesh); bubble.mesh = null; bubble.center = null; bubble.t = 0;
  possess.on = false; possess.target = null; possess.t = 0; possess.origPos = null;
  shrunk.clear(); bouncy.clear();
  for (const b of bubbles) b.el.remove();
  bubbles.length = 0;
  disposeObj(upside.chest); upside.chest = null; upside.chestPos = null; upside.t = 0;
  if (mic.on) {
    mic.on = false;
    try { mic.stream?.getTracks().forEach(t => t.stop()); mic.ctx?.close(); } catch { /* ok */ }
    mic.stream = mic.ctx = mic.analyser = null;
  }
}
