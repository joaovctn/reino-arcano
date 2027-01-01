// Desenho das mecânicas de chefe no chão (o mesmo no modo solo e no mundo online).
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { V, distXZ } from '../core/util.js';
import { shockRing } from './spellfx.js';
import { dust, sparks } from './particles.js';
import { sound } from '../core/audio.js';
import { S, player } from '../state.js';
import { AE_NOISE, aetherT } from './aether.js';
// @imports-end
// As malhas acompanham o relevo: um anel de 30 m chapado sumiria dentro do morro.
const zones = [];
// Aviso de perigo: antes era tinta lisa. Agora é brasa correndo em veios pelo chão; a forma e o contorno continuam exatos, porque é por eles que se desvia.
export function dangerSkin(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.aeT = aetherT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDg = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDg; uniform float aeT;${AE_NOISE}`).replace('#include <opaque_fragment>', `if (opacity < .8) { // só o miolo; o contorno (mais opaco) fica firme
        float q = aef(vec3(vDg.xz * .55, aeT * .35)), w = abs(aef(vec3(vDg.xz * 1.15 + q * 1.6, aeT * .22 + 3.)) - .5), vein = 1. - smoothstep(.0, .034, w);
        outgoingLight = mix(outgoingLight * (.25 + .4 * q), outgoingLight * 1.7 + vec3(.25, .10, .02), vein); diffuseColor.a *= .5 + .4 * q + vein * 1.1; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'perigo1'; return m;
}
const mat = (color, opacity) => dangerSkin(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
function ringGeo(cx, cz, r0, r1, seg = 56) {
  const rows = Math.max(1, Math.ceil((r1 - r0) / 3)), pos = [], idx = [], y0 = groundY(cx, cz);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) { const r = r0 + (r1 - r0) * i / rows, a = j / seg * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, groundY(cx + x, cz + z) - y0 + .16, z); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
function put(g, dur, tick) { scene.add(g); const z = { g, t: 0, dur, tick }; zones.push(z); return z; }
// tira um aviso do chão antes da hora, sem o estouro (o golpe foi cancelado)
export function endZone(z) { const i = zones.indexOf(z); if (i < 0) return; zones.splice(i, 1); drop(z); }
export function clearMechFx() { for (const z of zones) drop(z); zones.length = 0; }
function drop(z) { scene.remove(z.g); z.g.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
export function tickMechFx(dt) {
  for (let i = zones.length - 1; i >= 0; i--) { const z = zones[i]; z.t += dt; if (z.t >= z.dur) { drop(z); zones.splice(i, 1); z.end?.(); } else z.tick(z.t / z.dur, z.t, z); }
}
// área de perigo entre r0 e r1; safe = pinta de azul o miolo seguro
export function dangerRing(x, z, r0, r1, fuse, { safe = false, color = '#e0452a' } = {}) {
  const g = new THREE.Group(); g.position.set(x, groundY(x, z), z);
  const area = new THREE.Mesh(ringGeo(x, z, r0, r1), mat(color, .12)), line = new THREE.Mesh(ringGeo(x, z, Math.max(0, r1 - .3), r1), mat(color, .85)); g.add(area, line);
  if (r0 > 0) g.add(new THREE.Mesh(ringGeo(x, z, r0, r0 + .3), mat(safe ? '#7dd3fc' : color, .9)));
  if (safe) g.add(new THREE.Mesh(ringGeo(x, z, 0, r0), mat('#38bdf8', .22)));
  for (const m of g.children) m.renderOrder = 3;
  const h = put(g, fuse, u => { area.material.opacity = .1 + u * u * .42; line.material.opacity = .6 + Math.sin(u * 40) * .25; });
  h.end = () => { const p = V(x, groundY(x, z), z); shockRing(p, [4, 1.4, .5], 1, r1 * 1.05, .5, .35); for (let k = 0; k < Math.min(18, r1 * 1.4); k++) { const a = Math.random() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(Math.random()), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; dust(V(px, groundY(px, pz), pz), 2, 2, 3); } sound.groundSlam(p); if (distXZ(player, p) < 45) S.shake = Math.max(S.shake, .8); };
  return h;
}
// golpe com hora marcada: o contorno é onde bate, o miolo enche e o golpe sai quando os dois se encontram
export function fillRing(x, z, r, fuse, color = '#e0452a', quiet = false) {
  const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); const line = new THREE.Mesh(ringGeo(x, z, Math.max(0, r - .26), r, 48), mat(color, .9)), area = new THREE.Mesh(ringGeo(x, z, 0, r, 48), mat(color, .1)), fill = new THREE.Mesh(ringGeo(x, z, 0, r, 48), mat(color, .34)); fill.position.y = .04; g.add(area, fill, line); for (const m of g.children) m.renderOrder = 3;
  return put(g, fuse, u => { fill.scale.set(Math.max(.02, u), 1, Math.max(.02, u)); fill.material.opacity = .24 + u * .3; line.material.opacity = quiet ? .55 : .7 + Math.sin(u * 30) * .2; });
}
// feixes que giram a partir do chefe
export function dangerCross(x, z, ang0, { warn, dur, arms, len, half, spin }, color = '#f0a63a') {
  const g = new THREE.Group(), y = groundY(x, z), beams = []; g.position.set(x, y, z);
  for (let i = 0; i < arms; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, len, 1, 12).rotateX(-Math.PI / 2).translate(0, 0, len / 2), mat(color, .2)), core = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, len).translate(0, .9, len / 2), mat('#ffe2a0', 0)); const a = new THREE.Group(); a.add(b, core); a.userData.off = i / arms * Math.PI * 2; g.add(a); beams.push(a); }
  return put(g, warn + dur, (u, t) => {
    const on = t > warn, a0 = ang0 + Math.max(0, t - warn) * spin;
    for (const a of beams) { const ang = a0 + a.userData.off; a.rotation.y = ang; const ex = Math.sin(ang), ez = Math.cos(ang), pa = a.children[0].geometry.attributes.position; for (let k = 0; k < pa.count; k++) { const d = pa.getZ(k); pa.setY(k, groundY(x + ex * d, z + ez * d) - y + .2); } pa.needsUpdate = true; a.children[0].material.opacity = on ? .62 : .14 + (t / warn) * .2; a.children[1].material.opacity = on ? .85 : 0; }
  });
}
// redoma do escudo do chefe: fica mais fraca conforme racha
export function shieldDome(e) {
  const r = Math.max(2.4, e.height * .72), m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshBasicMaterial({ color: '#8ab4ff', transparent: true, opacity: .26, wireframe: false, depthWrite: false, side: THREE.DoubleSide })), w = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 1.01, 1), new THREE.MeshBasicMaterial({ color: '#dbe8ff', transparent: true, opacity: .5, wireframe: true, depthWrite: false }));
  const g = new THREE.Group(); g.add(m, w); scene.add(g);
  return { set(frac) { m.material.opacity = .08 + .2 * frac; w.material.opacity = .15 + .4 * frac; w.material.color.setRGB(.86, .55 + .35 * frac, .35 + .65 * frac); }, follow() { g.position.set(e.pos.x, e.pos.y + e.height * .45, e.pos.z); g.rotation.y += .01; }, end(broken) { drop({ g }); if (broken) { sparks(e.pos.clone().add(V(0, e.height * .5, 0)), 40, [3, 4, 6], 13); shockRing(e.pos.clone(), [2, 3, 6], 1, 12, .5, .4); sound.collapse(); } } };
}
