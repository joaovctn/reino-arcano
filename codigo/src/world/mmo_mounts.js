// Montarias Blindadas de Chão + Habilidade Investida (v48.0 — Onda B #7):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, mods, player } from '../state.js';
import { groundY } from './buildings.js';
import { flatForward, withKind } from '../magic/spells.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { mount, wolf } from './mount.js';
import { dungeon } from './dungeon.js';
import { lvl } from '../meta/progress.js';
import { isAdmin } from '../meta/account.js';
import { meta, saveMeta } from '../meta/talents.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { dust, glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { MMO_MOUNTS, canBuyMmoMount, chargeDamageFor, mmoMountById } from './mmo_mounts_calc.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { online, onlineBlocks } from '../online/state.js';
import { rideSpeed } from '../online/deeds.js';
// @imports-end
// Cavalo de Guerra Blindado (Nv 10) → Corcel Sombrio de Aço (Nv 22) → Fenrir de Obsidiana (Nv 35).
// Sincronizadas em 3D no Cooperativo (códigos 3, 4 e 5 em net/mountsync.js)!

export const mmoMount = {
  on: false,
  id: null,
  g: null,
  legs: [],
  ph: 0,
  chargeT: 0,
  chargeCd: 0,
  hitIds: new Set()
};

let modalEl = null;
let chargeBtn = null;

function ensureOwned() {
  if (!Array.isArray(meta.mounts)) meta.mounts = [];
  return meta.mounts;
}

export function buildMmoMountModel(id) {
  const spec = mmoMountById(id) || MMO_MOUNTS[0];
  const g = new THREE.Group();
  const isFenrir = spec.id === 'fenrir';

  const bodyM = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.72, metalness: 0.15 });
  const armorM = new THREE.MeshStandardMaterial({ color: spec.armorColor, roughness: 0.32, metalness: 0.82 });
  const trimM = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.25, metalness: 0.9 });
  const runeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.runeColor) });

  // Tronco musculoso + placa de armadura dorsal e lateral (barding)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 2.25), bodyM);
  torso.position.set(0, 1.38, 0);
  torso.castShadow = true;
  g.add(torso);

  const barding = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 1.85), armorM);
  barding.position.set(0, 1.48, 0.05);
  barding.castShadow = true;
  g.add(barding);

  // Peitoral blindado frontal com runa brilhante
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.74, 0.34), armorM);
  chest.position.set(0, 1.35, 1.15);
  g.add(chest);
  const chestRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), runeM);
  chestRune.position.set(0, 1.38, 1.35);
  g.add(chestRune);

  // Sela metálica com encosto
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.92), trimM);
  saddle.position.set(0, 1.84, -0.05);
  g.add(saddle);

  // Pescoço e cabeça com elmo chanfro e olhos acesos
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.56), bodyM);
  neck.position.set(0, 1.92, 1.05);
  neck.rotation.x = isFenrir ? 0.55 : 0.34;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.88), armorM);
  head.position.set(0, isFenrir ? 2.15 : 2.38, isFenrir ? 1.56 : 1.42);
  head.rotation.x = isFenrir ? 0.08 : 0.22;
  g.add(head);

  // Orelhas ou chifres blindados
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, isFenrir ? 0.42 : 0.28, 6), trimM);
    horn.position.set(s * 0.18, isFenrir ? 2.48 : 2.66, isFenrir ? 1.35 : 1.24);
    horn.rotation.x = -0.25;
    g.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), runeM);
    eye.position.set(s * 0.22, isFenrir ? 2.2 : 2.42, isFenrir ? 1.78 : 1.62);
    g.add(eye);
  }

  // Placas rúnicas nos ombros
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.65), trimM);
    sh.position.set(s * 0.58, 1.48, 0.72);
    g.add(sh);
  }

  // Cauda blindada/esvoaçante
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 6), isFenrir ? armorM : bodyM);
  tail.position.set(0, 1.36, -1.45);
  tail.rotation.x = -1.05;
  g.add(tail);

  // 4 Pernas articuladas com grevas de aço
  const legs = [[-0.36, 0.84], [0.36, 0.84], [-0.36, -0.82], [0.36, -0.82]].map(([lx, lz]) => {
    const piv = new THREE.Group();
    piv.position.set(lx, 1.15, lz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.28), bodyM);
    upper.position.y = -0.32;
    piv.add(upper);
    const greave = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.55, 0.30), armorM);
    greave.position.y = -0.86;
    piv.add(greave);
    g.add(piv);
    return piv;
  });

  attachGlbToGroup(g, 'mount_' + spec.id);
  return { g, legs, spec };
}

function ensureChargeBtn() {
  if (chargeBtn) return chargeBtn;
  chargeBtn = document.createElement('button');
  chargeBtn.id = 'chargebtn';
  chargeBtn.hidden = true;
  chargeBtn.title = 'Investida da Montaria (atropela e empurra inimigos)';
  chargeBtn.style.cssText = 'position:fixed;right:12px;top:282px;z-index:22;width:44px;height:44px;border-radius:50%;border:2px solid #f59e0b;background:linear-gradient(160deg,#7c2d12ee,#270903f4);color:#fde68a;font-size:19px;padding:0;box-shadow:0 3px 12px #000b;touch-action:manipulation';
  chargeBtn.textContent = '💥';
  chargeBtn.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    triggerMountCharge();
  });
  document.body.appendChild(chargeBtn);
  return chargeBtn;
}

export function dismountMmoMount() {
  if (!mmoMount.on) return;
  mmoMount.on = false;
  mmoMount.chargeT = 0;
  if (mmoMount.g) mmoMount.g.visible = false;
  player.ride = 0;
  if (chargeBtn) chargeBtn.hidden = true;
}

// o servidor confirmou a montaria: mostra o cavalo
export function rideOnline(beast) {
  if (mmoMount.on) return; if (mmoMount.g) scene.remove(mmoMount.g);
  const id = beast || 'warhorse', b = buildMmoMountModel(id); Object.assign(mmoMount, { g: b.g, legs: b.legs, id, on: true, chargeT: 0 }); scene.add(b.g); player.ride = 1.05; ensureChargeBtn().hidden = false;
  dust(V(player.x, groundY(player.x, player.z), player.z), 10, 2, 3); sound.gust();
}
export function toggleMmoMount(id) {
  if (online.on) { online.act('Act', 'mount', [online.me?.mount ? '0' : '1']); return true; } // quem monta e desmonta é o servidor (rideOnline)
  if (!S.playing) return false;
  if (dungeon.on) { toast('🐎 Estábulo', 'Não é possível montar dentro da masmorra!'); return false; }
  if (mount.on) { banner('Desça do dragão primeiro', 1.6); return false; }
  const owned = ensureOwned();
  const targetId = id || meta.activeMount || owned[owned.length - 1];
  if (!targetId || (!isAdmin() && !owned.includes(targetId))) {
    openStablesModal();
    return false;
  }
  if (mmoMount.on && mmoMount.id === targetId) {
    dismountMmoMount();
    banner('🐎 Você desmontou', 1.4);
    return false;
  }
  if (wolf.on) { wolf.on = false; if (wolf.g) wolf.g.visible = false; }
  if (mmoMount.g) { scene.remove(mmoMount.g); mmoMount.g = null; }

  const built = buildMmoMountModel(targetId);
  mmoMount.g = built.g;
  mmoMount.legs = built.legs;
  mmoMount.id = targetId;
  mmoMount.on = true;
  mmoMount.chargeT = 0;
  meta.activeMount = targetId;
  saveMeta();
  scene.add(mmoMount.g);
  player.ride = 1.05;
  ensureChargeBtn().hidden = false;
  const spec = mmoMountById(targetId);
  dust(V(player.x, groundY(player.x, player.z), player.z), 18, 3, 4);
  sound.step?.('stone', true);
  banner(`${spec.icon} ${spec.name} montado! Use 💥 para Investida!`, 2.8);
  return true;
}

export function triggerMountCharge() {
  if (online.on) { if (!mmoMount.on || mmoMount.chargeCd > 0) return false; mmoMount.chargeCd = 12; online.act('Act', 'charge', []); return true; } // quem acerta é o servidor
  if (!mmoMount.on || !S.playing || S.paused) return false;
  if (mmoMount.chargeCd > 0) {
    toast('💥 Investida', `Recarregando (${mmoMount.chargeCd.toFixed(1)} s)...`);
    return false;
  }
  const spec = mmoMountById(mmoMount.id) || MMO_MOUNTS[0];
  mmoMount.chargeT = 0.65;
  mmoMount.chargeCd = spec.chargeCd;
  mmoMount.hitIds.clear();
  const gy = groundY(player.x, player.z);
  shockRing(V(player.x, gy + 0.4, player.z), [3.8, 1.9, 0.5], 0.8, 7, 0.7, 0.3);
  sound.roar?.(V(player.x, gy, player.z));
  S.shake = Math.max(S.shake, 0.35);
  return true;
}

export function mmoMountSpeed() {
  if (online.on) return mmoMount.on ? rideSpeed() : 1;
  if (!mmoMount.on) return 1;
  const spec = mmoMountById(mmoMount.id);
  return spec ? spec.speedMul : 2.0;
}

export function mmoMountCoopCode() {
  if (!mmoMount.on) return 0;
  return mmoMountById(mmoMount.id)?.coopCode || 0;
}

export function updateMmoMount(dt) {
  if (mmoMount.chargeCd > 0) mmoMount.chargeCd = Math.max(0, mmoMount.chargeCd - dt);
  if (chargeBtn) {
    chargeBtn.hidden = !mmoMount.on || !S.playing || S.paused;
    chargeBtn.style.opacity = mmoMount.chargeCd > 0 ? '0.48' : '1';
  }
  if (!mmoMount.on) return;
  if (!S.playing || mount.on || dungeon.on) { dismountMmoMount(); return; }

  const f = flatForward();
  const gy = groundY(player.x, player.z);

  // Investida ativa: empurra o jogador para frente a 28 m/s e atropela inimigos!
  if (mmoMount.chargeT > 0) {
    mmoMount.chargeT = Math.max(0, mmoMount.chargeT - dt);
    player.mx = f.x * 28;
    player.mz = f.z * 28;
    const dmg = chargeDamageFor(mmoMount.id, mods.dmg || 1);
    for (const e of enemies) {
      if (!e.alive || mmoMount.hitIds.has(e)) continue;
      if (distXZ(e.pos, player) < e.radius + 3.2) {
        mmoMount.hitIds.add(e);
        withKind('earth', () => damageEnemy(e, dmg, V(player.x, gy, player.z), 16, true));
        dust(e.pos.clone(), 8, 2.2, 3);
      }
    }
    if (Math.random() < 0.7) {
      glow.add(player.x, gy + 0.6, player.z, 0, 1.5, 0, 0.6, 0.3, 0.06, [4.2, 2.2, 0.4], [1.2, 0.4, 0.1], 0.9, 0, 0);
    }
  }

  const spd = Math.hypot(player.vx || 0, player.vz || 0);
  mmoMount.ph += dt * (2.2 + spd * 0.38);
  mmoMount.g.position.set(
    player.x - f.x * 0.15,
    gy + (player.jump || 0) + Math.abs(Math.sin(mmoMount.ph)) * 0.09 * (spd > 2 ? 1 : 0),
    player.z - f.z * 0.15
  );
  mmoMount.g.rotation.y = Math.atan2(f.x, f.z);
  if (mmoMount.g.__glbAnim) {
    mmoMount.g.__glbAnim.play(mmoMount.chargeT > 0 ? 'attack' : spd > 10 ? 'run' : spd > 0.8 ? 'walk' : 'idle');
  }
  mmoMount.legs.forEach((l, i) => {
    l.rotation.x = spd > 1 ? Math.sin(mmoMount.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.85 : 0)) * 0.72 : 0;
  });
}

export function unlockAllMmoMountsAdm() {
  const owned = ensureOwned();
  for (const m of MMO_MOUNTS) if (!owned.includes(m.id)) owned.push(m.id);
  saveMeta();
}

export function openStablesModal() {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'stableov';
    modalEl.className = 'overlay';
    modalEl.hidden = true;
    document.body.appendChild(modalEl);
  }
  const owned = ensureOwned();
  const lv = lvl.level || 1;
  const gold = meta.gold || 0;
  const adm = isAdmin();

  modalEl.innerHTML = `<div class="mmo-card" style="width:min(760px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">🐎 Estábulo Real · Montarias Blindadas</h2>
      <span class="gold">🪙 ${gold} · Nv ${lv}${adm ? ' (ADM)' : ''}</span>
    </div>
    <p class="small">Evolua sua montaria de chão em 3D. Todas possuem a habilidade <b>💥 Investida</b> para romper linhas inimigas e aparecem no Cooperativo!</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:10px 0">${MMO_MOUNTS.map(m => {
      const has = owned.includes(m.id) || adm;
      const riding = mmoMount.on && mmoMount.id === m.id;
      const chk = canBuyMmoMount(m.id, lv, gold, owned, adm);
      const btnText = riding ? '⬇️ Desmontar' : has ? '🐎 Montar Agora' : chk.ok ? `🪙 Comprar (${m.price} Ouro)` : chk.reason === 'level' ? `🔒 Nv ${m.reqLv}` : `🪙 ${m.price} Ouro`;
      return `<div class="mmo-card" style="padding:12px;border-color:${riding ? '#facc15' : '#c89b3c55'}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b>${m.icon} ${m.name}</b>
          <span class="gold" style="font-size:11px">Nv ${m.reqLv}</span>
        </div>
        <p class="small" style="margin:6px 0">${m.desc}</p>
        <p class="small" style="color:#f59e0b;margin-bottom:8px">⚡ Vel. ×${m.speedMul.toFixed(1)} · 💥 Investida ${m.chargeDmg} dano</p>
        <button class="${has || chk.ok ? '' : 'alt'}" data-mnt="${m.id}" ${!has && !chk.ok ? 'disabled' : ''} style="width:100%">${btnText}</button>
      </div>`;
    }).join('')}</div>
    <div class="row"><button id="stableclose" class="alt">Fechar</button></div>
  </div>`;
  modalEl.hidden = false;

  for (const b of modalEl.querySelectorAll('[data-mnt]')) {
    b.onclick = () => {
      const id = b.dataset.mnt;
      const has = owned.includes(id) || adm;
      if (!has) {
        const chk = canBuyMmoMount(id, lv, meta.gold || 0, owned, adm);
        if (!chk.ok) return;
        meta.gold = Math.max(0, (meta.gold || 0) - chk.mount.price);
        owned.push(id);
        saveMeta();
        sound.perk?.();
        toast('🐎 Nova Montaria!', `${chk.mount.name} adquirida no Estábulo!`);
      }
      modalEl.hidden = true;
      toggleMmoMount(id);
    };
  }
  modalEl.querySelector('#stableclose').onclick = () => { modalEl.hidden = true; };
}
