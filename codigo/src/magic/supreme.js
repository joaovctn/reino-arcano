// Técnicas supremas (nível 20): uma por classe. Aqui mora só o desenho; quem lança passa hit(n, ponto) para aplicar o dano na hora certa.
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { V, distXZ } from '../core/util.js';
import { S, player } from '../state.js';
import { crescent, decal, later } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { at, yawOf } from './mage_forms.js';
import { rand, rv } from '../core/math.js';
import { dust, flashLight, glow, sparks } from '../fx/particles.js';
import { beam, embers, shockRing, spike } from '../fx/spellfx.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { groundY } from '../world/buildings.js';
import { impact } from '../fx/impact.js';
import { aether } from '../fx/aether.js';
// @imports-end
// Cada uma tem um CORPO de verdade no mundo (espada, constelação, ceifador, rochas), não só partículas. Somem sozinhas e nada fica na memória.
const actors = []; export const addActor = (o, d, f, end) => { scene.add(o); actors.push({ o, d, t: 0, f, end }); f(0, 0); return o; }, add = addActor;
export function updateSupreme(dt) { for (let i = actors.length - 1; i >= 0; i--) { const a = actors[i]; a.t += dt; const u = Math.min(1, a.t / a.d); a.f(u, a.t); if (u < 1) continue; actors.splice(i, 1); scene.remove(a.o); a.o.traverse(m => { if (!m.userData.keep) m.geometry?.dispose?.(); }); /* o material não é descartado de propósito: descartar o último solta o programa da placa e a técnica seguinte teria de compilar tudo de novo (uma travada a cada lançamento). Sem textura própria, o que sobra é pouco e o coletor leva */ a.end?.(); } }
export function clearSupreme() { for (const a of actors) a.t = a.d; updateSupreme(0); }
const ease = u => u * u * (3 - 2 * u), near = p => distXZ(p, player) < 55, shake = (p, k) => { if (near(p)) S.shake = Math.max(S.shake, k); };
export const litM = (color, emissive, k, o = {}) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: k, metalness: .85, roughness: .32, transparent: true, ...o });
export const glowM = c => aether(new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, side: THREE.DoubleSide, fog: false }), { scale: .7, soft: .6 });
// fantasma: escuro por dentro, claro na borda. Serve ao ceifador
export const ghost = c => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...c) }, k: { value: 0 }, t: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 n, v; varying vec3 q; void main(){ q = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'uniform vec3 c; uniform float k, t; varying vec3 n, v; varying vec3 q; void main(){ float r = pow(1. - abs(dot(normalize(n), normalize(v))), 2.4); float w = .75 + .25 * sin(q.y * 5. - t * 5. + q.x * 3.); float low = smoothstep(-.1, 2.2, q.y); gl_FragColor = vec4(vec3(.012, .006, .022) + c * r * w * 1.5, k * mix(.12, .94, low)); }' });

// ---------- Guerreiro · Juízo de Ferro ----------
function sword(col) {
  const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.05, 1.9); s.lineTo(.92, 10); s.lineTo(-.92, 10); s.lineTo(-1.05, 1.9); s.closePath();
  const steel = litM('#4a4f5c', col, .16), dark = litM('#1c1a1e', col, .05), gold = litM('#8a6a34', col, .2), part = (geo, m, x, y, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
  part(new THREE.ExtrudeGeometry(s, { depth: .26, bevelEnabled: true, bevelThickness: .16, bevelSize: .16, bevelSegments: 1 }), steel, 0, 0, -.13); part(new THREE.BoxGeometry(.34, 7.4, .62), dark, 0, 5.4);
  part(new THREE.BoxGeometry(5.2, .7, .9), gold, 0, 10.3); for (const k of [-1, 1]) part(new THREE.OctahedronGeometry(.62), gold, k * 2.7, 10.3); part(new THREE.CylinderGeometry(.34, .4, 3.1, 8), dark, 0, 12.1); part(new THREE.OctahedronGeometry(.72), gold, 0, 13.9);
  const c = new THREE.Color(col); for (let i = 0; i < 5; i++) { const r = part(new THREE.BoxGeometry(.5 - i % 2 * .18, .12, .7), glowM([1 + c.r * 3, .4 + c.g * 3, .2 + c.b * 3]), 0, 2.8 + i * 1.35); r.rotation.z = i % 2 ? .6 : -.5; } // runas na canaleta
  return g;
}
function judgment(q, d, f, o) {
  const col = f.path === 'b' ? '#ffd27a' : '#ff6a2a', C = new THREE.Color(col), hot = [1 + C.r * 3, .3 + C.g * 3, .1 + C.b * 3], drops = 1 + (o.echo ? 1 : 0); decal('mark', q, 8, .8, col); sound.swordSwing?.(2, true);
  for (let n = 0; n < drops; n++) later(n * .6, () => {
    const p = n ? at(q, rand(0, 6), 3) : q, g = sword(col); g.rotation.set(.1, yawOf(d) + .5 + n, n ? -.16 : .1); if (f.path === 'a') g.scale.setScalar(1.18);
    let down = false; add(g, 2.1, (u, t) => {
      const k = Math.min(1, t / .55); g.position.set(p.x, p.y - 1.3 + 34 * (1 - k * k * k), p.z); const out = Math.max(0, (t - 1.6) / .5); g.traverse(m => { if (m.material) m.material.opacity = Math.min(1, k * 3) * (1 - out); });
      if (k < 1) { if (Math.random() < .8) glow.add(p.x + rv(.8), g.position.y + rand(8, 16), p.z + rv(.8), rv(1), 6, rv(1), .4, .8, .1, hot, hot.map(v => v * .15), 1, 0, 0); return; } if (down) return; down = true;
      decal('crack', p, 11, 4.5, col); later(.08, () => decal('crack', p, 6.5, 4, '#ffe0a0')); shockRing(p, hot, 1, 15, .55, .35); shockRing(p, [2.2, 2, 1.8], 1, 9, .8, .9); beam(p, hot, 30, 1.6, .5); dust(p, 26, 7, 6); embers(p, 30, 7); sparks(p.clone().setY(p.y + 1), 30, hot, 16, .7);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rv(.2), r = 3.4 + i % 3 * 2.2; later(r * .02, () => spike(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rand(.5, 1.05), .55, 1.8)); }
      flashLight(p.clone().setY(p.y + 4), col, 420, .4); sound.ironSword(p); shake(p, 1.8); if (o.mine) { S.hitStop = Math.max(S.hitStop || 0, .12); triggerFovPunch?.(6); } o.hit?.(n, p);
      if (f.path === 'b') for (const w of [.3, .6]) later(w, () => shockRing(p, [3, 2.4, 1.2], 1, 13, .5, .3));
    });
  });
}
// ---------- Arqueiro · Caçada Celeste ----------
function hunt(q, d, f, o) {
  const cold = o.fx === 'chill', tint = f.path === 'a' ? [3.4, 2.4, .9] : f.path === 'b' ? [.9, 3, 1.5] : cold ? [1, 2.4, 4] : [1.5, 2.6, 3.6], dim = tint.map(v => v * .14), n = 6 + (f.master ? 3 : 0), up = o.p.clone().setY(o.p.y + 1.6), H = 24, sky = q.clone().addScaledVector(d, 9).setY(q.y + 13); // baixa e de frente: tem que caber na tela
  // o tiro sobe e risca o céu
  for (let i = 0; i < 26; i++) later(i * .014, () => { const k = i / 26, w = up.clone().lerp(sky, k); w.y += Math.sin(k * Math.PI) * 5; glow.add(w.x, w.y, w.z, rv(.4), rv(.4), rv(.4), rand(.4, .8), .7, .08, tint, dim, 1, 0, 0); });
  later(.38, () => { // a constelação: estrelas ligadas por linhas, no formato de um arco armado
    const pts = [[-9, -4], [-7, 2], [-2, 6], [4, 6], [9, 2], [10, -4], [0, -9], [0, 2], [0, 11]], link = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [6, 5], [6, 7], [7, 8]], g = new THREE.Group(), v = []; for (const [a, b] of link) v.push(pts[a][0], 0, pts[a][1], pts[b][0], 0, pts[b][1]);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(...tint), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.add(lines);
    for (const [x, z] of pts) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.55), glowM(tint)); s.position.set(x, 0, z); s.scale.set(1, 1.8, 1); g.add(s); } const halo = new THREE.Mesh(new THREE.RingGeometry(12.6, 12.9, 48).rotateX(Math.PI / 2), glowM(tint.map(c => c * .5))); g.add(halo);
    g.position.copy(sky); g.rotation.order = 'YXZ'; g.rotation.y = yawOf(d); g.rotation.x = 1.05; const life = .9 + n * .5; add(g, life, (u, t) => { const k = Math.min(1, t * 4) * Math.min(1, (life - t) * 2); g.children.forEach((m, i) => { m.material.opacity = k * (i ? .75 + .25 * Math.sin(t * 9 + i * 2) : .7); }); g.rotation.z = Math.sin(t * 1.3) * .05; g.scale.setScalar(.6 + .4 * ease(Math.min(1, t * 3))); }); sound.eagle?.(); });
  decal('mark', q, 12, .9 + n * .5, f.path === 'b' ? '#7ae0a0' : f.path === 'a' ? '#ffd27a' : '#9bd0ff');
  for (let w = 0; w < n; w++) later(.7 + w * .5, () => {
    const foes = (o.foes?.() || []).slice(0, 6), spots = foes.map(e => e.pos.clone()); while (spots.length < 5) spots.push(at(q, rand(0, 6.283), rand(1, 10)));
    spots.forEach((s, i) => { s.y = groundY(s.x, s.z); const from = V(sky.x + rv(9), sky.y + rv(3), sky.z + rv(1)), m = new THREE.Mesh(new THREE.ConeGeometry(.2, 7, 6).translate(0, 3.5, 0), glowM(tint)); m.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(s).normalize());
      later(i * .035, () => add(m, .2, u => { m.position.lerpVectors(from, s, u * u); m.material.opacity = .4 + .6 * u; }, () => { sparks(s.clone().setY(s.y + .4), 9, tint, 9, .4); shockRing(s, tint, .3, 2.6, .3, .2); decal('crack', s, 1.7, 1.1, '#9bd0ff'); })); });
    later(.22, () => { sound.arrowHit?.(q); shake(q, .22); o.hit?.(w, q); });
  });
}
// ---------- Mago das Trevas · Ceifa Eterna ----------
function reaper(col) {
  const g = new THREE.Group(), body = ghost(col), arm = ghost(col), prof = [[2.5, 0], [2.1, 1.2], [1.65, 3], [1.35, 4.6], [1.5, 5.6], [1.1, 6.4], [.5, 6.9]].map(([x, y]) => new THREE.Vector2(x, y)), robe = new THREE.LatheGeometry(prof, 22), P = robe.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + .13 * Math.sin(a * 7) * (1 - y / 7), r = y < .1 ? .55 * Math.sin(a * 11) : 0; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k * .8); P.setY(i, y + r); } robe.computeVertexNormals(); g.add(new THREE.Mesh(robe, body)); // pregas e barra rasgada
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 12, 0, 6.283, 0, 2.1).scale(.92, 1.2, 1.1), body); hood.position.set(0, 7.3, .1); hood.rotation.x = .3; g.add(hood);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.8, 12, 9), new THREE.MeshBasicMaterial({ color: '#030206', transparent: true })); face.position.set(0, 7.2, .42); g.add(face); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), glowM(col.map(v => v * 2.4))); e.position.set(s * .3, 7.3, 1.18); g.add(e); }
  const pv = new THREE.Group(); pv.position.set(0, 5.4, .5); g.add(pv); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.62, .3, 3, 9, 1, true).translate(0, -1.4, 0), arm); a.position.set(s * 1.1, .4, 0); a.rotation.set(-1.25, 0, s * .22); pv.add(a); }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.11, .14, 9.6, 7), litM('#2a2430', '#5a2a9a', .15)); pole.position.set(.4, -.3, 2.7); pole.rotation.z = 1.2; pv.add(pole);
  const bl = new THREE.Shape(); bl.moveTo(0, 0); bl.quadraticCurveTo(3.4, .9, 5.4, -2.6); bl.quadraticCurveTo(3, -.5, .1, -1.05); bl.closePath(); const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(bl, { depth: .1, bevelEnabled: true, bevelSize: .07, bevelThickness: .05, bevelSegments: 1 }), litM('#c8c4d8', '#8a4fff', .5)); blade.position.set(-4, 1.5, 2.65); blade.rotation.z = -.35; blade.scale.x = -1; pv.add(blade); g.userData = { pv, body, arm }; return g;
}
function reap(q, d, f, o) {
  const col = f.path === 'b' ? [2.4, .3, .5] : [1.3, .45, 2.5], hex = f.path === 'b' ? '#c0203a' : '#8a35e0', n = 2 + (o.echo ? 1 : 0), life = 1 + n * .8, g = reaper(col), mid = o.p.clone().addScaledVector(d, 6.5); mid.y = o.p.y; // nasce ATRÁS dos inimigos, de frente para você: nunca tapa a câmera
  const back = o.p.clone().addScaledVector(d, 13); back.y = groundY(back.x, back.z); g.position.copy(back); g.rotation.y = Math.atan2(-d.x, -d.z); if (f.path === 'a') g.scale.setScalar(1.2);
  decal('vortex', back, 6, life, hex); decal('rune', mid, 9.5, life, hex); sound.abyss?.(back); if (o.mine) impact.darkT = Math.max(impact.darkT, life);
  add(g, life, (u, t) => { const k = Math.min(1, t * 2.2) * Math.min(1, (life - t) * 2.5), pv = g.userData.pv; g.traverse(m => { if (!m.material) return; if (m.material.uniforms) { m.material.uniforms.k.value = k; m.material.uniforms.t.value = t; } else m.material.opacity = k; }); g.position.y = back.y - 3 * (1 - ease(Math.min(1, t * 1.8))) + Math.sin(t * 3) * .15;
    const s = (t - .5) / .8, i = Math.floor(s), x = s - i, dir = i % 2 ? -1 : 1; pv.rotation.y = s < 0 || i >= n ? pv.rotation.y * .9 : dir * (x < .35 ? 1.5 * ease(x / .35) : 1.5 - 3 * ease(Math.min(1, (x - .35) / .22))); // arma o golpe, corta
    if (Math.random() < .7) { const a = rand(0, 6.283); glow.add(back.x + Math.cos(a) * 2.4, back.y + rand(0, 6), back.z + Math.sin(a) * 2.4, rv(.6), rand(.6, 2), rv(.6), rand(.5, 1), .5, .08, col, col.map(v => v * .1), .9, 0, 0); } });
  for (let i = 0; i < n; i++) later(.5 + i * .8 + .36, () => {
    sound.reap(); crescent(back, yawOf(d) + Math.PI, { r: 12, color: f.path === 'b' ? '#ff4a5a' : '#c79bff', life: .42, y: 1.3, flip: i % 2 > 0, grow: .15 }); crescent(back, yawOf(d) + Math.PI, { r: 9, color: '#ffffff', life: .26, y: 1.6, flip: i % 2 > 0, grow: .1 }); shockRing(mid, col.map(v => v * 1.4), 2, 14, .5, .4); shake(mid, .9); if (o.mine) S.hitStop = Math.max(S.hitStop || 0, .07); o.hit?.(i, mid);
    for (const e of (o.foes?.() || []).slice(0, 8)) { const c = e.pos.clone().setY(e.pos.y + 1.2); for (let k = 0; k < 7; k++) glow.add(c.x + rv(.4), c.y + rv(.6), c.z + rv(.4), (back.x - c.x) * 1.1, rand(1, 4), (back.z - c.z) * 1.1, rand(.5, .8), .34, .05, col, [.1, 0, .2], 1, 0, 0); } // a alma sai do corpo e vai para ele
  });
}
// ---------- Mago Arcano · Cataclismo ----------
export const rockGeo = (() => { let g = null; return () => { if (g) return g; g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2) + .08 * Math.sin(x * 13 + z * 11); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }; })();
export const lavaM = ice => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: new THREE.Color(...(ice ? [.05, .09, .14] : [.05, .03, .025])) }, b: { value: new THREE.Color(...(ice ? [.9, 2.4, 3.8] : [4.2, 1.25, .2])) } }, vertexShader: 'varying vec3 q, n; void main(){ q = position; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 a, b; uniform float t; varying vec3 q, n; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); } float v(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 1., e = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), o = vec3(h(i + g), h(i + g + 7.1), h(i + g + 3.7)); float r = length(g + o - f); if (r < d) { e = d; d = r; } else e = min(e, r); } return e - d; } void main(){ float c = 1. - smoothstep(.02, .22, v(q * 2.3)); float l = .45 + .55 * max(0., n.y); gl_FragColor = vec4(a * l * 3. + b * c * (.8 + .2 * sin(t * 8.)), 1.); }' });
function cataclysm(q, d, f, o) {
  const ice = f.path === 'b', col = ice ? '#7fd0ff' : '#ff6a1a', hot = ice ? [1, 2.4, 4] : [4, 1.4, .3], n = 5 + (f.master ? 2 : 0), life = 1.2 + n * .6, sky = q.clone().addScaledVector(d, 16).setY(q.y + 25); if (o.mine) impact.darkT = Math.max(impact.darkT, life);
  decal('mark', q, 13, life, col); sound.warCry?.(); const ring = new THREE.Mesh(new THREE.RingGeometry(5, 15, 48, 4).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(...hot) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float t, k; uniform vec3 c; varying vec2 u; void main(){ float r = length(u), a = atan(u.y, u.x); float w = sin(a * 5. + r * .9 - t * 3.) * .5 + .5; float e = smoothstep(5., 8., r) * (1. - smoothstep(11., 15., r)); gl_FragColor = vec4(c * w * w * e * k, 1.); }' })); // o rasgo no céu
  ring.position.copy(sky); ring.rotation.order = 'YXZ'; ring.rotation.set(.75, yawOf(d), 0); add(ring, life, (u, t) => { ring.material.uniforms.t.value = t; ring.material.uniforms.k.value = Math.min(1, t * 2) * Math.min(1, (life - t) * 2) * .8; });
  for (let w = 0; w < n; w++) later(.25 + w * .6, () => {
    const last = w === n - 1, s = w === 0 || last ? q.clone() : at(q, w * 2.4, rand(3, 7)), R = last ? 4.2 : rand(1.7, 2.4), from = V(sky.x + rv(4), sky.y + 4, sky.z + rv(4)), m = new THREE.Mesh(rockGeo(), lavaM(ice)); m.userData.keep = true; m.scale.setScalar(R);
    add(m, .45, (u, t) => { m.position.lerpVectors(from, s, u * u); m.rotation.set(t * 5, t * 4, w); m.material.uniforms.t.value = t; for (let k = 0; k < 3; k++) glow.add(m.position.x + rv(R * .6), m.position.y + rand(0, R), m.position.z + rv(R * .6), rv(2), rand(6, 14), rv(2), rand(.3, .65), R * .75, .2, hot, hot.map(v => v * .16), 1, 0, 0); },
      () => { decal(ice ? 'ice' : 'crack', s, R * 3, 3, col); shockRing(s, hot, 1, R * 4.6, .5, .35); beam(s, hot, 18, R * .5, .3); sparks(s.clone().setY(s.y + 1), 16, hot, 14, .6); if (!ice) embers(s, 14, R * 1.6); dust(s, 10, R * 1.8, 5); flashLight(s.clone().setY(s.y + 3), col, last ? 520 : 240, .35); sound[w ? 'meteorHit' : 'cataclysm'](s); shake(s, last ? 1.8 : .8);
        if (last) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; spike(s.x + Math.cos(a) * 6, s.z + Math.sin(a) * 6, rand(.8, 1.3), .6, 2.2); } if (o.mine) { S.hitStop = Math.max(S.hitStop || 0, .12); triggerFovPunch?.(6); } } o.hit?.(w, s); });
  });
}
export const KIND = { war_judgment: judgment, arc_hunt: hunt, dk_reaper: reap, cataclysm };
export const isSupreme = id => id in KIND;
// q: onde cai · d: frente · f: { path, master } · o: { p: quem lançou, mine, hit, foes, echo, fx }
export function supremeFx(id, q, d, f, o) { KIND[id]?.(q.clone(), d.clone(), f || {}, o); }
