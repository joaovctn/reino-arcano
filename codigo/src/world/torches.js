// Tochas e luz dinâmica à noite (item 19) — OPCIONAL: Opções → "Tochas e luz à noite".
// @imports-begin
import * as THREE from 'three';
import { batches } from './things.js';
import { M } from '../core/materials.js';
import { groundY } from './buildings.js';
import { scene } from '../core/engine.js';
import { settings } from '../core/settings.js';
import { S, player } from '../state.js';
import { day } from '../core/daynight.js';
// @imports-end
//
// Uma tocha ao lado da porta de cada casa da vila (até 60). De dia ficam apagadas; ao anoitecer
// (day.night sobe) as chamas acendem e tremulam.
// LUZ DINÂMICA: luz de verdade (PointLight) é cara — cada uma pesa em todos os pixels iluminados.
// Então existem só 4 luzes, e a cada 0,3 s elas "pulam" para as 4 tochas acesas mais perto de você.
// De longe, o brilho da chama (cor forte + bloom) já engana o olho; de perto, a luz ilumina o chão
// e as paredes em volta. As 4 luzes ficam sempre na cena (com força 0 de dia): mudar o NÚMERO de luzes
// obriga o three.js a recompilar todos os materiais, e isso dá um engasgo.

const T = { built: false, list: [], pole: null, flame: null, lights: [], t: 0 };
const MAXT = 60, NL = 4, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function build() {
  T.built = true;
  for (const b of batches.values()) for (const t of b.things) {
    if (T.list.length >= MAXT || !t.box || !(t.mats?.includes(M.roof) || t.mats?.includes(M.thatch))) continue;
    if (Math.hypot(t.pos.x, t.pos.z) > 230) continue; // só a vila principal
    const r = t.rot || 0, lx = 1.3, lz = t.box.hd + .7;
    const x = t.pos.x + lx * Math.cos(r) + lz * Math.sin(r), z = t.pos.z - lx * Math.sin(r) + lz * Math.cos(r);
    T.list.push({ x, z, y: groundY(x, z), ph: Math.random() * 6 });
  }
  const n = Math.max(1, T.list.length);
  T.pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .08, 1.9, 6).translate(0, .95, 0), new THREE.MeshLambertMaterial({ color: 0x3b2a1e }), n);
  T.flame = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.8, .4), fog: false }), n);
  T.list.forEach((o, i) => { _m.makeTranslation(o.x, o.y, o.z); T.pole.setMatrixAt(i, _m); });
  T.pole.count = T.list.length; scene.add(T.pole); scene.add(T.flame);
  for (let i = 0; i < NL; i++) { const L = new THREE.PointLight(0xffa040, 0, 16, 1.6); scene.add(L); T.lights.push(L); }
}
export function updateTorches(dt, now) {
  const on = settings.torches === true && S.playing && S.mode === 'free' && !S.dungeon && !S.ar;
  if (!on) { if (T.built) { T.flame.count = 0; for (const L of T.lights) L.intensity = 0; } return; }
  if (!T.built) build();
  const k = Math.min(1, Math.max(0, (day.night - .25) / .5)); // acende no começo da noite
  T.flame.count = k > .02 ? T.list.length : 0;
  if (T.flame.count) T.list.forEach((o, i) => {
    const f = .8 + Math.sin(now / 90 + o.ph) * .15 + Math.sin(now / 37 + o.ph * 2) * .08;
    _m.compose(_p.set(o.x, o.y + 2.05, o.z), _q, _s.set(f * k, (f + .3) * k, f * k)); T.flame.setMatrixAt(i, _m);
  });
  T.flame.instanceMatrix.needsUpdate = true;
  if ((T.t -= dt) > 0 && k > .02) { for (const L of T.lights) if (L.userData.o) L.intensity = k * 2.2 * (.85 + Math.sin(now / 70 + L.userData.o.ph) * .15); return; }
  T.t = .3;
  const near = T.list.map(o => [o, (o.x - player.x) ** 2 + (o.z - player.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, NL);
  T.lights.forEach((L, i) => { const o = near[i]?.[0]; L.userData.o = o; if (!o || k <= .02) { L.intensity = 0; return; } L.position.set(o.x, o.y + 2.1, o.z); L.intensity = k * 2.2; });
}
