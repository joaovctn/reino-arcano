// Postura de chefes e elites no mundo online: a barra dourada, a queda e a finalização. A conta é do servidor (Zone.Poise.cs).
// @imports-begin
import { groundY } from '../world/buildings.js';
import { distXZ } from '../core/util.js';
import { banner, popNumber } from '../ui/hud.js';
import { decal } from '../fx/classfx.js';
import { shockRing } from '../fx/spellfx.js';
import { dust, flashLight, sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
// @imports-end
import * as THREE from 'three';
import { S, player } from '../state.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const poiseOf = e => e?.brokenT > 0 ? { frac: e.brokenT / (e.brokenMax || 1), broken: true } : e?.poise > 0 ? { frac: Math.min(1, e.poise), broken: false } : null;
export function poiseBreak(e, secs) {
  e.poise = 0; e.brokenT = e.brokenMax = secs; e.swing = 0; e.hop = null; const p = V(e.pos.x, groundY(e.pos.x, e.pos.z), e.pos.z), near = distXZ(e.pos, player) < 30;
  popNumber(e.pos.clone().add(V(0, e.height + .9, 0)), 'SEM POSTURA!', '#ffd36b'); decal('crack', p, 4 * Math.max(1, (e.radius || 1) * .8), secs, '#c89b3c'); shockRing(p, [3, 2.2, .9], 1, 9, .6, .3); dust(p, 14, 3, 3); sound.crumble(e.pos);
  if (near) { S.hitStop = Math.max(S.hitStop || 0, .11); S.shake = Math.max(S.shake, .8); banner('⚔️ Ele perdeu a postura! Use sua técnica mais forte', 2.4); }
}
export function execution(e, mine) {
  const p = e.pos.clone().add(V(0, e.height * .55, 0)); popNumber(e.pos.clone().add(V(0, e.height + 1.2, 0)), 'FINALIZAÇÃO!', mine ? '#ffb347' : '#cbd5e1'); sparks(p, mine ? 34 : 16, [5, 3.6, 1.6], 10); flashLight(p, '#ffb347', mine ? 420 : 200, .35);
  if (mine) { S.hitStop = Math.max(S.hitStop || 0, .13); S.shake = Math.max(S.shake, 1); player.kick = { t: 0, side: -1, k: 2.2 }; sound.groundSlam(p); }
}
// corpo caído para a frente enquanto está aberto; levanta no fim
export function poiseTick(e, dt) {
  if (!(e.brokenT > 0)) return; e.brokenT = Math.max(0, e.brokenT - dt); const t = e.brokenMax - e.brokenT, k = Math.min(1, t / .25) * Math.min(1, e.brokenT / .4); e.g.rotation.x += .30 * k + Math.sin(t * 5) * .025 * k; e.g.position.y -= .18 * k;
  e.g.__glbAnim?.play('idle', .2);
}
export const poiseBar = e => { const p = poiseOf(e); return p ? `<div style="height:5px;margin:0 0 3px;border-radius:3px;background:#000a;overflow:hidden"><i style="display:block;height:100%;width:${(p.frac * 100).toFixed(0)}%;background:${p.broken ? 'linear-gradient(90deg,#fff3c4,#ffb347)' : 'linear-gradient(90deg,#6b4a16,#e5b94c)'}"></i></div>` : ''; };
