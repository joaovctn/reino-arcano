// Montarias Blindadas de Chão + Habilidade Investida (v48.0 — Onda B #7):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, mods, player } from '../state.js';
import { groundY } from './buildings.js';
import { flatForward, withKind } from '../magic/spells.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { mount, mountUnlocked, wolf } from './mount.js';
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
import { afterMixers, attachGlbToGroup, heroAvatar } from '../core/assets3d.js';
import { online, onlineBlocks } from '../online/state.js';
import { rideSpeed } from '../online/deeds.js';
import { lanceSpeed, rideLance } from '../online/field.js';
import { surfaceAt } from '../core/footsteps.js';
import { flagAt, heightAt } from './terrain.js';
import { snowU } from '../core/weather.js';
import { rand, rv } from '../core/math.js';
import { Steed, seatRider } from './steed.js';
import { bump, riderLean, stepRide } from './ride_calc.js';
import { wrap } from '../fx/gait_calc.js';
// @imports-end
// Cavalo de Guerra Blindado (Nv 10) → Corcel Sombrio de Aço (Nv 22) → Fenrir de Obsidiana (Nv 35).
// Sincronizadas em 3D no Cooperativo (códigos 3, 4 e 5 em net/mountsync.js)!

export const mmoMount = { on: false, id: null, s: null, r: {}, tw: 0, chargeT: 0, chargeCd: 0, hitIds: new Set() };
let modalEl = null;
let chargeBtn = null;

function ensureOwned() {
  if (!Array.isArray(meta.mounts)) meta.mounts = [];
  return meta.mounts;
}
// só o modelo (a carroça da caravana usa)
export function buildMmoMountModel(id) { const g = new THREE.Group(); attachGlbToGroup(g, 'mount_' + (mmoMountById(id) ? id : 'warhorse')); return { g, spec: mmoMountById(id) || MMO_MOUNTS[0] }; }

// casco no chão: som do piso, poeira e, nas feras, a marca de cada uma
function hoofFall(s, kind, n, mine) {
  const x = s.g.position.x, z = s.g.position.z, y = groundY(x, z), run = kind === 'run', f = s.g.rotation.y, near = mine || Math.hypot(x - player.x, z - player.z) < 34; if (!near) return; const e = Math.random() < .5 ? 1 : -1, L = s.def.len / 2 * e, px = x + Math.sin(f) * L, pz = z + Math.cos(f) * L;
  if (mine) sound.step(surfaceAt(x, z, flagAt(x, z), heightAt(x, z), snowU.value), run || s.def.foot === 'paw'); if (run) dust(V(px, y + .1, pz), 2, .9, 1.8); if (s.def.spark) for (let i = 0; i < (run ? 5 : 2) * n; i++) glow.add(px + rv(.3), y + .08, pz + rv(.3), rv(1.4), rand(.6, 2.4), rv(1.4), rand(.3, .7), .13, .02, s.def.spark, s.def.spark.map(c => c * .15), .95, .2, 3);
}
export const newSteed = (id, mine = false) => new Steed(id, { scene, ground: groundY, step: (s, k, n) => hoofFall(s, k, n, mine) });
let seatHook = false;
function saddleUp(id) {
  if (!seatHook) { seatHook = true; afterMixers(() => { const a = heroAvatar(); if (mmoMount.on && mmoMount.s && a?.visible) seatRider(a, mmoMount.s, mmoMount.tw); }); }
  mmoMount.s?.dispose(); const f = flatForward(); Object.assign(mmoMount, { s: newSteed(id, true), id, on: true, chargeT: 0, tw: 0, r: { face: Math.atan2(f.x, f.z), v: 0, w: 0 } }); player.ride = mmoMount.s.def.seat[1] - .75; ensureChargeBtn().hidden = false;
}
// direção: o bicho vai para onde você aponta, mas faz a curva. Na investida ele segue reto para onde você olha
export function steerMount(dt, dx, dz, max) {
  const m = mmoMount, b = m.s?.def, rush = m.chargeT > 0 || m.lance > 0; if (rush) { const f = flatForward(); dx = f.x; dz = f.z; if (m.chargeT > 0) max = Math.max(max, 26); }
  bump(m.r, Math.hypot(player.vx || 0, player.vz || 0), dt); return stepRide(m.r, { dx, dz, max, dt, boost: rush ? 3.2 : 1 }, b);
}
export const mountCam = () => mmoMount.on ? (mmoMount.s?.def.cam || 0) + (mmoMount.s?.lift || 0) * .8 : 0;
export const mountLean = () => mmoMount.on ? riderLean(mmoMount.r.v || 0, mmoMount.r.acc || 0) : 0;
// lutando, o peito do cavaleiro vira para o alvo sem virar o bicho
export function mountTwist(aim, dt) { const w = aim === null ? 0 : Math.max(-1.25, Math.min(1.25, wrap(aim - (mmoMount.r.face || 0)))); mmoMount.tw += (w - mmoMount.tw) * (1 - Math.exp(-dt * 10)); return mmoMount.tw; }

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
  mmoMount.chargeT = 0; mmoMount.s?.dispose(); mmoMount.s = null; player.ride = 0; const a = heroAvatar(); if (a) a.rotation.set(0, mmoMount.r.face || 0, 0, 'YXZ');
  if (chargeBtn) chargeBtn.hidden = true;
}

// o servidor confirmou a montaria: mostra o cavalo
export function rideOnline(beast) {
  if (mmoMount.on) return; saddleUp(beast || 'warhorse');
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
  saddleUp(targetId); meta.activeMount = targetId;
  saveMeta();
  const spec = mmoMountById(targetId);
  dust(V(player.x, groundY(player.x, player.z), player.z), 18, 3, 4);
  sound.step?.('stone', true);
  banner(`${spec.icon} ${spec.name} montado! Use 💥 para Investida!`, 2.8);
  return true;
}

export function triggerMountCharge() {
  if (online.on) return rideLance(); // investida com lança: quem acerta é o servidor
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
  if (online.on) return mmoMount.on ? rideSpeed() * lanceSpeed() : 1;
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

  const gy = groundY(player.x, player.z);
  // Investida: o bicho dispara para a frente (steerMount) e atropela quem estiver no caminho
  if (mmoMount.chargeT > 0) {
    mmoMount.chargeT = Math.max(0, mmoMount.chargeT - dt);
    const dmg = chargeDamageFor(mmoMount.id, mods.dmg || 1);
    for (const e of enemies) {
      if (!e.alive || mmoMount.hitIds.has(e)) continue;
      if (distXZ(e.pos, player) < e.radius + 3.2) {
        mmoMount.hitIds.add(e);
        withKind('earth', () => damageEnemy(e, dmg, V(player.x, gy, player.z), 16, true));
        dust(e.pos.clone(), 8, 2.2, 3);
      }
    }
    if (Math.random() < 0.7) glow.add(player.x, gy + 0.6, player.z, 0, 1.5, 0, 0.6, 0.3, 0.06, [4.2, 2.2, 0.4], [1.2, 0.4, 0.1], 0.9, 0, 0);
  }
  const r = mmoMount.r, s = mmoMount.s; if (!s) return; s.update(dt, { x: player.x, z: player.z, face: r.face, v: Math.min(r.v, Math.hypot(player.vx || 0, player.vz || 0) * 1.25 + .4), w: r.w, lean: r.lean, jump: player.jump || 0 }); player.ride = s.def.seat[1] - .75 + s.lift;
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
      const chk = canBuyMmoMount(m.id, lv, gold, owned, adm, mountUnlocked());
      const btnText = riding ? '⬇️ Desmontar' : has ? '🐎 Montar Agora' : chk.reason === 'quest' ? '🔒 Derrote o dragão' : chk.ok ? m.quest ? '🐺 Domar' : `🪙 Comprar (${m.price} Ouro)` : chk.reason === 'level' ? `🔒 Nv ${m.reqLv}` : `🪙 ${m.price} Ouro`;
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
        const chk = canBuyMmoMount(id, lv, meta.gold || 0, owned, adm, mountUnlocked());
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
