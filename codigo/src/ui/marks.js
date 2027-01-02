// Marcações: no chão, no mapa ou em um inimigo. Sozinho, só você vê; em grupo no mundo online, o servidor repassa ao grupo.
// @imports-begin
import * as THREE from 'three';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { beam } from '../fx/spellfx.js';
import { decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { tgt } from './target.js';
import { aimPoint } from '../aim.js';
import { pickAssistTarget } from '../magic/targeting.js';
import { enemies } from '../enemies/enemies.js';
import { S, player } from '../state.js';
import { banner } from './hud.js';
import { online } from '../online/state.js';
import { coop, sendPing } from '../net/coop.js';
import { huntView } from '../world/hunts.js';
import { secretMarks } from '../world/secrets.js';
import { grudgeMarks } from '../online/wild.js';
import { ruinMarks } from '../online/ruins.js';
import { riskMarks } from '../online/risk.js';
// @imports-end
export const MARK_KINDS = [
  { icon: '📍', color: '#fde047', text: 'Aqui!' }, { icon: '⚠️', color: '#f87171', text: 'Perigo!' }, { icon: '🆘', color: '#38bdf8', text: 'Ajuda!' }, { icon: '🎯', color: '#fb923c', text: 'Ataquem este!' }
];
export const marks = []; export const waypoint = { on: false, x: 0, z: 0 };
const LIFE = [14, 14, 18, 25]; let menu = null, lastAt = 0;
export function addMark(by, kind, x, z, mob = null) {
  const K = MARK_KINDS[kind]; if (!K) return; for (let i = marks.length - 1; i >= 0; i--) if ((marks[i].by === by && (marks[i].kind === 3) === (kind === 3)) || marks.length > 11) marks.splice(i, 1); // cada pessoa: um lugar e um alvo por vez
  marks.push({ by: String(by).slice(0, 16), kind, x, z, mob, t: LIFE[kind] }); const p = V(x, groundY(x, z), z); beam(p, new THREE.Color(K.color).toArray().map(v => v * 2.2), 14, 1.1, .5); decal('rune', p, 2.2, 2.4, K.color); sound.banner?.();
}
const aimed = () => { if (tgt.e?.alive) return tgt.e; const p = aimPoint({ x: innerWidth / 2, y: innerHeight / 2 }); return pickAssistTarget(p, enemies, 7); };
export function placeMark(kind = -1) {
  if (!S.playing || S.paused || performance.now() - lastAt < 800) return; lastAt = performance.now(); const e = kind < 0 || kind === 3 ? aimed() : null; if (kind === 3 && !e) { banner('🎯 Mire em um inimigo para marcar', 1.6); return; }
  if (kind < 0) kind = e ? 3 : 0; if (!online.on && coop.on && kind !== 3) { sendPing(); return; } const p = e ? e.pos : aimPoint({ x: innerWidth / 2, y: innerHeight / 2 });
  if (online.on) { online.act('Act', 'ping', [String(kind), p.x.toFixed(1), p.z.toFixed(1), String(e?.netId || 0)]); return; } addMark('Você', kind, p.x, p.z, e);
}
export function markSpot(x, z) { // toque no mapa grande: destino seu, e do grupo quando houver
  if (waypoint.on && Math.hypot(waypoint.x - x, waypoint.z - z) < 40) { waypoint.on = false; return; } Object.assign(waypoint, { on: true, x, z }); if (online.on && online.party?.length) online.act('Act', 'ping', ['0', x.toFixed(1), z.toFixed(1), '0']);
}
export function toggleMarkMenu() {
  if (menu) { menu.remove(); menu = null; return; } menu = document.createElement('div'); menu.id = 'markmenu';
  MARK_KINDS.forEach((k, i) => { const b = document.createElement('button'); b.textContent = `${k.icon} ${k.text}`; b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); toggleMarkMenu(); placeMark(i); }); menu.append(b); }); document.body.append(menu);
}
export function tickMarks(dt) {
  if (!S.playing) { marks.length = 0; waypoint.on = false; if (menu) toggleMarkMenu(); return; }
  for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t -= dt; if (m.mob) { if (!m.mob.alive) { marks.splice(i, 1); continue; } m.x = m.mob.pos.x; m.z = m.mob.pos.z; } if (m.t <= 0) marks.splice(i, 1); }
  if (waypoint.on && Math.hypot(waypoint.x - player.x, waypoint.z - player.z) < 8) { waypoint.on = false; banner('🚩 Você chegou ao ponto marcado', 1.8); }
}
export const isMarked = e => marks.some(m => m.mob === e);
// tudo que a bússola, o minimapa e o mapa grande desenham; r > 0 é uma região (caçada ainda não encontrada)
export function mapMarks() {
  const out = marks.map(m => ({ x: m.x, z: m.z, icon: MARK_KINDS[m.kind].icon, color: MARK_KINDS[m.kind].color, name: m.by, r: 0 })); if (waypoint.on) out.push({ x: waypoint.x, z: waypoint.z, icon: '🚩', color: '#4ade80', name: '', r: 0 });
  const h = huntView(); if (h) out.push({ x: h.x, z: h.z, icon: '🐾', color: '#f97316', name: h.name, r: h.r }); return out.concat(secretMarks(), grudgeMarks(), ruinMarks(), riskMarks());
}
