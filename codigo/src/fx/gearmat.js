// Material das peças vestidas: metal batido, tecido tramado, e um acabamento próprio para cada raridade.
// @imports-begin
import * as THREE from 'three';
import { windU } from '../core/materials.js';
// @imports-end
// Tudo é calculado no shader, sem textura nova para baixar: o relevo vem de um ruído lido na posição do vértice (no tamanho da peça)
// e a normal sai das derivadas da tela (dFdx/dFdy), que dizem para onde o relevo inclina naquele pixel.
// raridade: 0/1 comum (riscado e fosco) · 2 incomum (polido) · 3 raro (filetes azuis) · 4 épico (gravação roxa) · 5 lendário (brasa correndo nos sulcos)
export const RAR_LOOK = [
  { wear: 1, engrave: 0, glow: [0, 0, 0] }, { wear: 1, engrave: 0, glow: [0, 0, 0] }, { wear: .55, engrave: .35, glow: [0, 0, 0] },
  { wear: .35, engrave: .8, glow: [.10, .34, .62] }, { wear: .22, engrave: 1, glow: [.46, .14, .72] }, { wear: .12, engrave: 1, glow: [1.25, .52, .10] }];
export const rarLook = r => RAR_LOOK[Math.max(0, Math.min(5, r | 0))];
const NOISE = `
  float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec3 gBump(vec3 n, vec3 vp, float h, float k){ vec3 dx = dFdx(vp), dy = dFdy(vp), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); return normalize(abs(d) * n - k * sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }`;
const hook = (sh, u) => {
  Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGear = position;');
};
export function metalGear(m, rar = 0, seed = 0) {
  const L = rarLook(rar), u = { gGlow: { value: new THREE.Vector3(...L.glow) }, gWear: { value: L.wear }, gEng: { value: L.engrave }, gT: windU, gSeed: { value: seed } };
  m.onBeforeCompile = sh => {
    hook(sh, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGear; uniform vec3 gGlow; uniform float gWear, gEng, gT, gSeed;${NOISE}
      // gE: linhas onde duas ondas se cruzam
      float engrave(vec3 p){ float a = atan(p.x, p.z) * 5.0, y = p.y * 70.0 + sin(a) * 1.4; float l = abs(sin(y * .5) + sin(a * 1.5 + y * .3) * .6); return 1.0 - smoothstep(.05, .2, l); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float gE = engrave(vGear) * gEng, gH = gn(vGear * 95.0 + gSeed), gS = gn(vec3(vGear.x * 30.0, vGear.y * 420.0, vGear.z * 30.0));
        normal = gBump(normal, -vViewPosition, gH * .0032 * (.4 + gWear) + gS * .0011 * gWear - gE * .0030, 1.0);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float gW0 = gn(vGear * 38.0 + 7.0 + gSeed); roughnessFactor = clamp(roughnessFactor + (gW0 - .45) * .5 * gWear, .16, .95);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float w = gn(vGear * 24.0 + 3.0 + gSeed); diffuseColor.rgb *= mix(1.0, .55 + .6 * w, gWear * .8); diffuseColor.rgb *= 1.0 - .55 * engrave(vGear) * gEng; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gGlow * engrave(vGear) * (.55 + .45 * sin(gT * 2.0 + vGear.y * 46.0));`);
  };
  m.customProgramCacheKey = () => 'gearmetal1'; return m;
}
