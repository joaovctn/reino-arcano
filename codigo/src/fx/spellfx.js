// Efeitos especiais das magias: anéis de choque, colunas de luz, espinhos de pedra,
// @imports-begin
import * as THREE from 'three';
import { camera, grade, scene } from '../core/engine.js';
import { M } from '../core/materials.js';
import { heightAt } from '../world/terrain.js';
import { rand, rv } from '../core/math.js';
import { Q } from '../config.js';
import { V, prune } from '../core/util.js';
import { glow } from './particles.js';
import { player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { AE_NOISE, rich } from './aether.js';
import { magicPulse } from './magiclight.js';
import { groundTilt } from './ground_tilt.js';
// @imports-end
// implosão, círculo de runas, gelo no chão e "pancada na lente".
// Pancada na lente = o campo de visão abre por um instante (parece um impacto na câmera)
// e as cores se separam nas bordas (aberração cromática). Os dois somem sozinhos.
export const lens = { aberr: 0, kick: 0 };
export function punch(aberr, kick) { lens.aberr = Math.max(lens.aberr, aberr); lens.kick = Math.max(lens.kick, kick); }

const live = [];
const additive = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
const ringGeo = new THREE.RingGeometry(.55, 1, 96, 1).rotateX(-Math.PI / 2);
// Onda de choque: fio fino e claro na borda, poeira de luz rasgada atrás dele. Antes era um aro liso de cor
// chapada — com o brilho (bloom) virava uma faixa creme atravessando a tela. Vale para TODAS as magias.
const ringMat = rich(new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 color; uniform float k; varying vec2 vP;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    void main(){ float r = length(vP), a = atan(vP.y, vP.x), n = ns(vec2(a * 7., r * 6. - k * 5.)) * .6 + ns(vec2(a * 19., r * 13.)) * .4;
      float edge = smoothstep(.945, .985, r) * (1. - smoothstep(.988, 1., r)), wake = smoothstep(.55, .98, r) * smoothstep(.35, .8, n + r * .2);
      gl_FragColor = vec4(color * (edge * .8 + wake * wake * .30 * smoothstep(.70, .97, r)) * (1. - k) * (1. - k * .4), 1.); }` }));
// anel no chão que cresce (ou encolhe, se r1 < r0) e apaga
export function shockRing(p, color, r0, r1, life, y = .5) {
  const m = new THREE.Mesh(ringGeo, ringMat.clone()); m.material.uniforms.color.value.setRGB(...color); m.position.set(p.x, p.y + y, p.z); if (p.y - groundY(p.x, p.z) < 2.5) groundTilt(m.quaternion, p.x, p.z, Math.max(r0, r1) * .5); scene.add(m); magicPulse(p, color, Math.max(.35, life), Math.min(1.1, .25 + r1 * .06));
  live.push({ m, life, max: life, kind: 'ring', r0, r1 });
}
// coluna de luz: cilindro aberto com brilho que some para cima
const beamMat = rich(new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color() }, opacity: { value: 1 }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying vec3 vB, vBn; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vB = w.xyz; vBn = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 color; uniform float opacity; uniform float time; varying vec2 vUv; varying vec3 vB, vBn;${AE_NOISE}
    void main(){ float f = pow(abs(dot(normalize(vBn), normalize(cameraPosition - vB))), 1.5), n = aef(vec3(vB.xz * 1.6, vB.y * .55 - time * 7.)), st = smoothstep(.38, .72, n); // fios de luz subindo, mais claros no miolo
      float a = pow(1.0 - vUv.y, 1.4) * smoothstep(0., .04, vUv.y + .02) * f * (.25 + 1.15 * st); gl_FragColor = vec4(mix(color, vec3(max(color.r, max(color.g, color.b))), st * f * .35) * a * opacity, 1.0); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide
}));
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, .5, 0);
export function beam(p, color, h, r, life) {
  const mat = beamMat.clone(); mat.uniforms.color.value.setRGB(...color);
  const m = new THREE.Mesh(beamGeo, mat); m.position.copy(p); m.scale.set(r, h, r); scene.add(m); magicPulse(p, color, Math.max(.4, life), .9);
  live.push({ m, life, max: life, kind: 'beam', r });
}
// espinhos de pedra que furam o chão e voltam
const spikeGeo = (() => { const g = new THREE.ConeGeometry(.7, 4, 6, 3).translate(0, 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 + Math.sin(i * 12.9) * .15)); p.setZ(i, p.getZ(i) * (1 + Math.cos(i * 7.3) * .15)); } g.computeVertexNormals(); return g; })();
export function spike(x, z, s, lean = .25, life = 0) {
  const m = new THREE.Mesh(spikeGeo, M.rock); m.position.set(x, heightAt(x, z) - .4, z);
  m.rotation.set(rv(lean), rand(0, 7), rv(lean)); m.scale.set(s, .01, s); m.castShadow = !!Q.shadow; scene.add(m);
  live.push({ m, life: life || rand(1.6, 2.4), max: 2, kind: 'spike', s, t: 0 });
}
// implosão: partículas vêm de uma esfera e caem no centro
export function implode(p, color, n, r, life = .35, size = .5) {
  for (let i = 0; i < n; i++) {
    const d = V(rv(1), rv(1), rv(1)).normalize().multiplyScalar(r), q = p.clone().add(d);
    glow.add(q.x, q.y, q.z, -d.x / life, -d.y / life, -d.z / life, life, size, size * .2, color, [color[0] * .3, color[1] * .3, color[2] * .3], 1, 0, 0);
  }
}
// brasas subindo devagar (depois de explosões)
export function embers(p, n, spread) {
  for (let i = 0; i < n; i++) glow.add(p.x + rv(spread), p.y + rand(0, 3), p.z + rv(spread), rv(2), rand(3, 9), rv(2), rand(1.5, 3), .25, .08, [4, 1.6, .4], [1, .2, 0], 1, .6, -1.5);
}
// gelo no chão: mancha azul-clara que derrete
const frostTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(220,245,255,.9)'); gr.addColorStop(.6, 'rgba(170,220,255,.6)'); gr.addColorStop(1, 'rgba(170,220,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { const a = Math.random() * 7; g.beginPath(); g.moveTo(64, 64); let x = 64, y = 64; for (let k = 0; k < 5; k++) { x += Math.cos(a + rv(.5)) * 11; y += Math.sin(a + rv(.5)) * 11; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const frostMat = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const flatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let frostCount = 0;
export function frostMark(p, r, y = null) {
  if (frostCount > 40) return; frostCount++;
  const m = new THREE.Mesh(flatGeo, frostMat.clone()); m.position.set(p.x, y ?? heightAt(p.x, p.z) + .07, p.z); m.rotation.y = rand(0, 7); m.scale.set(r * 2, 1, r * 2); scene.add(m);
  live.push({ m, life: 9, max: 9, kind: 'decal' });
}
// círculo de runas embaixo do jogador enquanto o escudo está ativo
// Textura rica (512px, no mesmo nível do círculo dos impactos em fx/impact.js):
// anéis, 24 runas externas + 12 internas, hexagrama, marcas de relógio e estrela central.
const runeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.translate(256, 256); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  ring(248, 5); ring(232, 2); ring(178, 3); ring(120, 2); ring(60, 4);
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, l = i % 6 ? 8 : 18; g.lineWidth = i % 6 ? 1.5 : 3; g.beginPath(); g.moveTo(Math.cos(a) * 232, Math.sin(a) * 232); g.lineTo(Math.cos(a) * (232 - l), Math.sin(a) * (232 - l)); g.stroke(); }
  g.font = 'bold 30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * Math.PI * 2); g.fillText(runes[i], 0, -205); g.restore(); }
  g.font = 'bold 24px serif';
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * Math.PI * 2 + Math.PI / 12); g.fillText(runes[(i * 2 + 1) % 24], 0, -149); g.restore(); }
  g.lineWidth = 3;
  for (const off of [0, Math.PI / 3]) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = off + i / 3 * Math.PI * 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 176, Math.sin(a) * 176); } g.stroke(); } // hexagrama
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.beginPath(); g.arc(Math.cos(a) * 150, Math.sin(a) * 150, 18, 0, 7); g.stroke(); }
  g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI * 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 56, Math.sin(a) * 56); } g.stroke(); // estrela central
  return new THREE.CanvasTexture(c);
})();
const runeCircle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(1.5, 1.1, .3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
runeCircle.scale.set(7, 1, 7); scene.add(runeCircle);
// anel interno menor, girando ao contrário: o círculo parece vivo, não um adesivo no chão
const runeInner = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), runeCircle.material.clone());
runeInner.scale.set(4, 1, 4); runeInner.visible = false; scene.add(runeInner);

// círculo de runas do Corte: aparece no ponto do corte, gira, brilha e some (~1,8 s).
// Mesh próprio por corte (não reutiliza o runeCircle do escudo, que vive no jogador).
// Duas camadas girando em sentidos opostos, como o círculo do vídeo de referência —
// uma só parecia um adesivo no chão; com a interna contra-rotativa ele parece vivo.
export function slashRune(p, size = 7) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(2.2, 1.5, .5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex, color: new THREE.Color(2.4, 1.7, .7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  inner.scale.set(.55, 1, .55); inner.position.y = .03;
  g.add(outer, inner);
  g.position.set(p.x, p.y + .15, p.z); g.rotation.y = rand(0, 7); g.scale.set(size, 1, size); scene.add(g);
  shockRing(p, [2.2, 1.5, .5], size * .25, size * 1.15, .5, .3); // anel dourado que abre do ponto do corte
  live.push({ m: g, outer, inner, life: 1.8, max: 1.8, kind: 'rune', r: size });
}

export function updateSpellFx(dt, now) {
  for (const o of live) {
    o.life -= dt; const t = 1 - Math.max(0, o.life) / o.max, m = o.m;
    if (o.kind === 'ring') { const e = 1 - Math.pow(1 - t, 3); m.scale.setScalar(Math.max(.01, o.r0 + (o.r1 - o.r0) * e)); m.material.uniforms.k.value = t; }
    else if (o.kind === 'rune') {
      m.rotation.y += dt * 1.8; o.inner.rotation.y -= dt * 3.6; // camadas giram em sentidos opostos
      const op = .9 * Math.min(1, o.life / .5) * Math.min(1, (o.max - o.life) / .12);
      o.outer.material.opacity = op; o.inner.material.opacity = op * .8;
      const s = o.r * (1 + .15 * t); m.scale.set(s, 1, s);
    }
    else if (o.kind === 'beam') { m.material.uniforms.opacity.value = 1 - t; m.material.uniforms.time.value = now / 1000; const r = o.r * (1 - t * .7); m.scale.x = m.scale.z = r; }
    else if (o.kind === 'spike') { o.t += dt; const up = Math.min(1, o.t / .12), down = Math.min(1, Math.max(0, o.life) / .4); m.scale.y = o.s * Math.max(.01, up * down); }
    else if (o.kind === 'decal') m.material.opacity = Math.min(1, o.life / 3);
    if (o.life <= 0) { scene.remove(m); if (o.kind === 'rune') { o.outer.geometry.dispose(); o.inner.geometry.dispose(); o.outer.material.dispose(); o.inner.material.dispose(); } else if (o.kind !== 'spike') m.material.dispose(); if (o.kind === 'decal') frostCount--; o.done = true; } // Q-106: a runa do Corte cria duas PlaneGeometry por corte (duas camadas, merge visual) — sem descartar, os buffers acumulam; os outros kinds usam geometria compartilhada (ringGeo/beamGeo/spikeGeo/flatGeo) e NÃO podem descartar
  }
  prune(live, o => !o.done);
  // escudo: runas giram no chão
  const want = stats.shield ? 1 : 0;
  runeCircle.material.opacity += (want * .75 - runeCircle.material.opacity) * Math.min(1, dt * 8);
  runeCircle.visible = runeCircle.material.opacity > .02;
  runeInner.material.opacity = runeCircle.material.opacity * .6;
  runeInner.visible = runeCircle.visible;
  if (runeCircle.visible) { runeCircle.position.set(player.x, groundY(player.x, player.z) + .15, player.z); runeCircle.rotation.y += dt * (stats.blockT > 0 ? 6 : 1.2); runeCircle.scale.setScalar(7 + (stats.blockT > 0 ? 1.5 : 0)); runeInner.position.set(player.x, groundY(player.x, player.z) + .18, player.z); runeInner.rotation.y -= dt * 2.2; }
  // pancada na lente
  lens.aberr *= Math.pow(.015, dt); lens.kick *= Math.pow(.02, dt);
  grade.uniforms.aberr.value = lens.aberr;
  const fov = 70 + lens.kick * 9 + (player.sprintK || 0) * 7; // correndo: a visão abre um pouco
  if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
