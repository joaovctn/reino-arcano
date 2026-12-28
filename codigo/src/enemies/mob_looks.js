// Cada monstro com o seu corpo: tamanho, cor, sujeira e cicatrizes próprios. E o chefe que vai se quebrando conforme perde vida.
// @imports-begin
import * as THREE from 'three';
import { AE_NOISE, aetherT } from '../fx/aether.js';
import { V } from '../core/util.js';
import { spawnRubble } from '../fx/rubble.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { magicPulse } from '../fx/magiclight.js';
import { sound } from '../core/audio.js';
import { S } from '../state.js';
import { rand, rv } from '../core/math.js';
// @imports-end
// Nenhum modelo novo é baixado: a diferença sai do shader, de um número sorteado pelo id do monstro (assim o seu amigo vê o MESMO lobo
// de cicatriz que você). Bater, vida e alcance não mudam: quem decide isso é o servidor.
const base = THREE.Material.prototype.customProgramCacheKey;
export const rng01 = (id, k) => { const s = Math.sin((Number(id) || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Sorteio puro (testado no Node). size: altura; girth: largura; warm/dark: tinta; scars: quantas; dirt: sujeira. */
export function mobLook(id, boss = false) {
  const r = k => rng01(id, k), old = !boss && r(1) > .88; // um em cada oito é um veterano: maior, escuro e marcado
  return { size: boss ? 1 : old ? 1.1 : .92 + r(2) * .14, girth: boss ? 1 : .94 + r(3) * .14, warm: (r(4) - .5) * (boss ? .1 : .62), dark: boss ? 1 : old ? .66 : .68 + r(5) * .62, scars: old ? 1 : r(6) > .62 ? .75 : 0, dirt: .15 + r(7) * .55, seed: r(8) * 40 };
}
const SHADE = `
  uniform vec4 mlTint; uniform vec4 mlMark; uniform float mlCrack, mlH, aeT; uniform vec3 mlGlow; varying vec3 vMl;
  float mlScar(vec3 q, float s){ vec2 c = vec2(q.y - (.35 + .4 * fract(s * 3.7)), atan(q.x, q.z) * .16 + (fract(s * 7.1) - .5) * .5); float a = s * 2.6; c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c; float w = 0.;
    for (int i = -1; i < 2; i++) { float d = abs(c.x + float(i) * .034 + sin(c.y * 40. + s) * .004); w = max(w, (1. - smoothstep(.002, .0095, d)) * (1. - smoothstep(.07, .13, abs(c.y + float(i) * .02)))); } return w; }`;
function patch(m, u) {
  const prev = m.onBeforeCompile, own = m.customProgramCacheKey, was = own === base ? String(prev) : own.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r); Object.assign(sh.uniforms, u); sh.uniforms.aeT = aetherT;
    sh.vertexShader = 'varying vec3 vMl; uniform float mlH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMl = position / mlH;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${sh.fragmentShader.includes('float aeh(') ? '' : AE_NOISE}${SHADE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mlS = mlMark.x > .01 ? mlScar(vMl, mlMark.z) * mlMark.x : 0., mlC = 0.;
        { float n = aef(vMl * 7. + mlMark.z), f = aef(vMl * 26. + mlMark.z); diffuseColor.rgb *= mlTint.rgb * (1. - mlMark.y * .6 * smoothstep(.42, .75, n)) * (.88 + .24 * f); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .035, .03), mlS * .85);
          if (mlCrack > .01) { vec3 q = vMl * 6.5 + mlMark.z; float nn = aef(q + aef(q * 1.9) * .9); float gr = length(vec2(dFdx(nn), dFdy(nn))) / max(1e-5, length(vec2(length(dFdx(q)), length(dFdy(q))))); float w = abs(nn - .5) / max(gr, .28); float open = .035 + mlCrack * .050, zone = smoothstep(1.02 - mlCrack * .75, 1.2 - mlCrack * .75, aen(vMl * 3.1 + 9.) + .35);
            mlC = (1. - smoothstep(open * .3, open, w)) * zone; float burnt = (1. - smoothstep(open, open * 4.5, w)) * zone; diffuseColor.rgb *= 1. - burnt * .62; } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mlGlow * mlC * (.42 + .22 * sin(aeT * 3.2 + vMl.y * 9.)) * (.4 + .6 * mlCrack);');
  };
  m.customProgramCacheKey = () => was + '|corpo1'; m.needsUpdate = true;
}
const GLOW = { frost_troll: [.4, 1.5, 2.8], golem: [2.4, .62, .08], necromancer: [1.5, .4, 2.8], skeleton: [.4, 2.2, 1], hydra: [.6, 2.4, .4] };
/** Chamada de tempos em tempos: o modelo 3D chega depois do monstro. Cada um ganha os seus materiais. */
export function dressBody(e) {
  const inst = e.g.__glbInstance; if (!inst || e.dressed === inst || e.rival) return; e.dressed = inst; const boss = !!e.worldBoss || !!e.huge, L = mobLook(e.netId, boss);
  let H = 1; inst.traverse(o => { if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; H = Math.max(H === 1 ? 0 : H, b.max.y - Math.min(0, b.min.y)); } });
  const u = e.mlU = { mlTint: { value: new THREE.Vector4(L.dark * (1 + L.warm), L.dark, L.dark * (1 - L.warm), 1) }, mlMark: { value: new THREE.Vector4(L.scars, L.dirt, L.seed, 0) }, mlCrack: { value: 0 }, mlH: { value: Math.max(.01, H) }, mlGlow: { value: new THREE.Vector3(...(GLOW[e.type] || [2.5, .46, .06])) } };
  const map = new Map(); inst.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.transparent || !o.material.isMeshStandardMaterial) return; let c = map.get(o.material); if (!c) { const s = o.material; c = s.clone(); c.onBeforeCompile = s.onBeforeCompile; c.customProgramCacheKey = s.customProgramCacheKey; patch(c, u); map.set(s, c); e.mats.push(c); } o.material = c; });
  e.__glbFlashReady = true; // o clarão de dano já tem material próprio para acender
  if (!boss) inst.scale.multiply(new THREE.Vector3(L.size * L.girth, L.size, L.size * L.girth));
}
const pieces = new Map(); // material dos cacos, um por cor
function chunk(e, n, force) {
  const c = e.mats.find(m => m.color)?.color || new THREE.Color('#777'), key = '#' + c.clone().lerp(new THREE.Color('#6d6a68'), .5).multiplyScalar(1.1).getHexString(); if (!pieces.has(key)) pieces.set(key, new THREE.MeshStandardMaterial({ color: key, roughness: .6, metalness: .35 }));
  const R = Math.max(.6, e.radius || 1), H = e.height || 3; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, p = V(e.pos.x + Math.cos(a) * R * .8, e.pos.y + H * (.45 + Math.random() * .45), e.pos.z + Math.sin(a) * R * .8); spawnRubble(i % 3 ? 'slab' : 'rock', pieces.get(key), p, V(Math.cos(a) * force * (.5 + Math.random()), 3 + Math.random() * 5, Math.sin(a) * force * (.5 + Math.random())), Math.min(1.5, H * .13), i < 5); }
}
/** Chefe: três estágios. A 66% e a 33% a armadura solta pedaços; no fim o corpo racha inteiro e sai brasa das fendas. */
export function tickBossWear(e, dt) {
  if (!(e.worldBoss || e.huge) || !e.alive || !e.mlU) return; const k = Math.max(0, Math.min(1, e.hp / (e.maxHp || 100))), st = k > .66 ? 0 : k > .33 ? 1 : 2, u = e.mlU.mlCrack, want = st === 0 ? (1 - k) * .55 : st === 1 ? .38 + (.66 - k) * .7 : .72 + (.33 - k) * .85;
  u.value += (want - u.value) * Math.min(1, dt * 2.5); if (e.wearSt === undefined) e.wearSt = st; // chegou no meio da luta: não solta pedaço à toa
  if (st > e.wearSt) { chunk(e, st === 1 ? 9 : 14, st === 1 ? 5 : 7); const p = e.pos.clone().add(V(0, (e.height || 3) * .6, 0)); sparks(p, 26, e.mlU.mlGlow.value.toArray().map(v => v * 1.6), 11); dust(e.pos, 10, 2.5, 3); magicPulse(p, e.mlU.mlGlow.value.toArray(), .9, 1.4); sound.crumble(e.pos); S.shake = Math.max(S.shake, .8); } e.wearSt = st;
  if (st === 2 && Math.random() < dt * 14) { const g = e.mlU.mlGlow.value; glow.add(e.pos.x + rv((e.radius || 1) * .8), e.pos.y + rand(.3, .95) * (e.height || 3), e.pos.z + rv((e.radius || 1) * .8), rv(.8), rand(1, 3), rv(.8), rand(.5, 1.1), .2, .03, [g.x * 1.4, g.y * 1.4, g.z * 1.4], [g.x * .2, g.y * .15, g.z * .2], 1, .3, -1); }
}
