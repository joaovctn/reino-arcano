// Alvo travado (v27, item 4): como nos MMOs, você escolhe UM inimigo e todas as magias miradas vão nele.
// @imports-begin
import * as THREE from 'three';
import { camera, scene } from '../core/engine.js';
import { enemies } from '../enemies/enemies.js';
import { toScreen } from '../aim.js';
import { sound } from '../core/audio.js';
import { meta, saveMeta } from '../meta/talents.js';
import { banner } from './hud.js';
import { learn } from '../meta/book.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { BEASTS } from '../meta/bestiary.js';
import { targetDifficulty } from '../meta/mmo_core.js';
import { classUsesTargetLock } from '../meta/l2_combat_calc.js';
import { battle } from '../enemies/battle.js';
import { poiseBar } from '../online/poise.js';
import { mageHands } from '../magic/spells.js';
import { distXZ, view } from '../core/util.js';
import { online } from '../online/state.js';
import { FOCUS_RANGE, pickFocus, rewardText, threatOf } from '../online/threat_calc.js';
import { KINS, kinOf } from '../online/kin_calc.js';
import { tr } from './i18n.js';
// @imports-end
//
// COMO TRAVAR (exclusivo do Arqueiro)
//   botão direito do mouse → trava no inimigo mais perto da mira (clique no vazio solta)
//   U (ou o botão 🎯 da barra) → passa para o próximo inimigo à frente
// O QUE MUDA
//   - um anel vermelho gira no chão embaixo do alvo;
//   - um quadro no topo mostra nome, nível, vida e a fraqueza (vinda do Diário de criaturas);
//   - a mira assistida (aim.js assist) passa a mandar a magia no alvo travado, se ele estiver
//     a até 70 m. Sem alvo travado, tudo funciona como antes.
// Por que botão direito: ele "não fazia nada" no esquema novo de controles, e clicar com o direito
// para selecionar é o padrão de muitos MMOs.

export const tgt = { e: null };
const RANGE = 70;
let ring = null, frame = null;

const canUseTargetLock = () => classUsesTargetLock(meta.heroClass || 'mage');
const alive = e => e && e.alive && (!e.puppet || e.online) && e.pos;
export function lockedTarget() {
  if (!canUseTargetLock()) { tgt.e = null; return null; }
  if (!alive(tgt.e) || tgt.e.pos.distanceTo(camera.position) > RANGE + 20) tgt.e = null;
  return tgt.e;
}
// inimigos na frente da câmera, do mais perto da mira para o mais longe
function candidates() {
  const out = [];
  for (const e of enemies) {
    if (!alive(e) || e.cloak) continue;
    const s = toScreen(e.pos.clone().setY(e.pos.y + (e.height || 2) * .5));
    if (!s.front || e.pos.distanceTo(camera.position) > RANGE) continue;
    out.push({ e, d: Math.hypot(s.x - view.w / 2, s.y - view.h / 2) });
  }
  return out.sort((a, b) => a.d - b.d).map(o => o.e);
}
export function lockNearest() {
  if (!canUseTargetLock()) { tgt.e = null; return null; }
  const c = candidates()[0];
  if (!c) { if (tgt.e) { tgt.e = null; sound.pickup(); } return null; }
  setTarget(c); return c;
}
export function cycleTarget() {
  if (!canUseTargetLock()) { tgt.e = null; return; }
  const c = candidates(); if (!c.length) { tgt.e = null; return; }
  const i = c.indexOf(tgt.e); setTarget(c[(i + 1) % c.length]);
}
function setTarget(e) {
  tgt.e = e; sound.pickup();
  if (!meta.seenTarget) { meta.seenTarget = true; saveMeta(); banner('🎯 Alvo travado! Suas flechas vão nele · botão direito ou U troca', 3.5); learn('target'); }
}
// nível aproximado do inimigo: a vida máxima cresce com a dificuldade, então serve de régua
const levelOf = e => e.mobLevel || Math.max(1, Math.round(Math.sqrt((e.maxHp || 10) / 2)));
function ensureUI() {
  if (ring) return;
  ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .4, .3), transparent: true, opacity: .85, depthWrite: false, fog: false }));
  ring.renderOrder = 4; scene.add(ring);
  frame = document.createElement('div'); frame.id = 'tgtframe';
  frame.style.cssText = 'position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:46;min-width:240px;max-width:min(340px,76vw);padding:7px 12px;border-radius:6px;background:linear-gradient(180deg,#151722f0,#0b0c12f5);border:1px solid #c89b3caa;box-shadow:0 6px 20px #000b;color:#f3e8d2;font:12px system-ui;pointer-events:auto;cursor:pointer;display:none';
  frame.onclick = () => { tgt.e = null; }; // tocar no quadro solta o alvo (celular)
  document.body.appendChild(frame);
}
// v167: ficha do alvo para TODAS as classes no mundo online: o monstro que acertei há pouco ou o que está no meio da tela.
// É só leitura (não trava a mira nem muda para onde a técnica vai): nível e cor do perigo para mim, quanto ele rende e como a família dele luta.
let lastHit = null, focusE = null, focusAt = 0;
export function noteHit(e) { if (e && !e.rival && !e.dummy) lastHit = { e, t: performance.now() }; }
function focusMob(now) {
  if (now - focusAt < 160) return alive(focusE) ? focusE : null; focusAt = now; focusE = null;
  if (!online.on || online.dead || online.arena || online.vale) return null;
  const list = [], ref = Math.min(view.w, view.h);
  for (const e of enemies) {
    if (!alive(e) || !e.online || e.rival || e.dummy || e.cloak || e === battle.boss) continue; const dist = distXZ(e.pos, player); if (dist > FOCUS_RANGE) continue;
    const q = toScreen(e.pos.clone().setY(e.pos.y + (e.height || 2) * .5)); if (q.front) list.push({ e, dist, px: Math.hypot(q.x - view.w / 2, q.y - view.h / 2) / ref * 400 });
  }
  const h = lastHit && alive(lastHit.e) && lastHit.e.online && lastHit.e !== battle.boss ? { e: lastHit.e, t: lastHit.t, dist: distXZ(lastHit.e.pos, player) } : null;
  return focusE = pickFocus(list, h, now);
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a ficha de um monstro do mundo online: a mesma para o alvo travado do Arqueiro e para o alvo "lido" das outras classes
function foeSheet(e, ic, name, hp) {
  const mLv = levelOf(e), th = threatOf(mLv, online.me?.lv || 1, online.cat), K = KINS[kinOf(e.job || e.kin)], pay = rewardText(th.mul), calm = e.passive && !e.aggroed;
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-family:Georgia,serif;letter-spacing:.3px">${ic} ${esc(name)}</b><span class="tg-lv" style="border-color:${th.color};color:${th.color}">${th.sym} Nv ${mLv}</span></div>
    <div class="tg-hp"><i style="width:${(hp * 100).toFixed(1)}%"></i></div>${poiseBar(e)}
    <p class="tg-read"><b style="color:${th.color}">${th.sym} ${tr(th.label)}</b>${calm ? ' · ' + tr('manso até apanhar') : ''}${pay ? ' · ' + tr(pay) : ''}</p>${e.brokenT > 0 ? `<p class="tg-kin">⚔️ ${tr('Sem postura: use sua técnica mais forte')}</p>` : K ? `<p class="tg-kin"><b style="color:${K.color}">${K.icon} ${tr(K.name)}</b> · ${tr(K.answer)}</p>` : ''}`;
}
export function updateTarget(dt, now) {
  ensureUI();
  const lock = S.playing ? lockedTarget() : null, e = lock || (S.playing ? focusMob(now) : null), showF = !!e && e !== battle.boss && !document.querySelector('.overlay:not([hidden])') && !(e !== lock && document.querySelector('.on-ov')); document.body.classList.toggle('hastarget', showF && e === lock); // o chefe já tem a barra dele. A ficha só de leitura não empurra nada: ela some enquanto há faixa de aviso ou barra de chefe (style.css)
  ring.visible = !!lock; frame.style.display = showF ? 'block' : 'none'; frame.classList.toggle('read', showF && e !== lock); // só lendo: não pega toque
  frame.style.top = document.getElementById('duelhud')?.hidden === false ? '98px' : '62px'; // no duelo, o placar ocupa o topo
  if (!e) return;
  if (lock) { const r = Math.max(1, (e.radius || 1) * 1.3); ring.position.set(e.pos.x, groundY(e.pos.x, e.pos.z) + .08, e.pos.z); ring.scale.setScalar(r); ring.rotation.y = now / 700; }
  const b = BEASTS[e.type] || ['👾', e.type, '', ''], ic = e.icon ?? b[0], tip = e.tip ?? (mageHands() ? b[3] : ''), hp = Math.max(0, e.hp / (e.maxHp || 1));
  if (e.online && online.on && !e.rival) { const html = foeSheet(e, e.icon ?? (BEASTS[e.type] ? b[0] : '👾'), (e.worldBoss ? '👑 ' : '') + tr(e.mmoName || e.label || b[1]), hp); if (frame._h !== html) { frame.innerHTML = html; frame._h = html; } return; }
  const mLv = levelOf(e), diff = targetDifficulty(mLv, meta.lvl?.level || 1);
  const name = (e.raidGroupBoss ? '☠️ [RAIDE] ' : e.raidGroupMob ? '⚔️ [GRUPO] ' : e.worldBoss ? '👑 ' : e.elite ? '⭐ ' : '') + (e.mmoName || e.nemesisName || e.label || b[1]);
  const hpCur = Math.ceil(Math.max(0, e.hp)), hpMax = Math.ceil(e.maxHp || 1);
  const html = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-family:Georgia,serif;letter-spacing:.3px">${ic} ${esc(name)}</b><span style="padding:1px 6px;border-radius:4px;background:#0008;border:1px solid ${diff.color};color:${diff.color};font-weight:700">${diff.skull ? '💀 ' : ''}Nv ${mLv}</span></div>
    <div style="position:relative;height:12px;margin:5px 0 3px;border-radius:3px;background:#000a;border:1px solid #ffffff1a;overflow:hidden"><i style="display:block;height:100%;width:${(hp * 100).toFixed(1)}%;background:linear-gradient(90deg,#7f1d1d,#dc2626)"></i><span style="position:absolute;inset:0;text-align:center;font:700 10px/12px system-ui;text-shadow:0 1px 2px #000">${hpCur} / ${hpMax}</span></div>
    ${poiseBar(e)}<div style="opacity:.8;font-size:11px">${e.brokenT > 0 ? '⚔️ Sem postura: use sua técnica mais forte' : tip ? '💡 ' + esc(tip) : diff.label}</div>`;
  if (frame._h !== html) { frame.innerHTML = html; frame._h = html; }
}
