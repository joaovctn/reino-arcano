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
// capa: trama do tecido, brilho de veludo na borda do olhar e a barra bordada com a cor do acabamento
export function clothGear(m, rar = 0, trim = '#a8894f') {
  const L = rarLook(rar), u = { gGlow: { value: new THREE.Vector3(...L.glow) }, gEng: { value: L.engrave }, gTrim: { value: new THREE.Color(trim).lerp(new THREE.Color('#8a6b34'), .35) } }; // fio um pouco envelhecido: o dourado puro estourava em branco
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCape;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCape = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCape; uniform vec3 gGlow, gTrim; uniform float gEng;
      float capeHem(vec2 u){ float e = min(min(u.x, 1.0 - u.x) * .75, min(u.y, 1.0 - u.y)); return 1.0 - smoothstep(.045, .055, e); }
      float capeEmb(vec2 u){ float e = min(min(u.x, 1.0 - u.x) * .75, min(u.y, 1.0 - u.y)), l = 1.0 - smoothstep(.0035, .0075, abs(e - .044)), z = 1.0 - smoothstep(.003, .007, abs(e - .024 - abs(fract((u.x * .75 + u.y) * 22.0) - .5) * .022)); return max(l, z * .7); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float hem = capeHem(vCape) * step(.01, gEng), emb = capeEmb(vCape) * gEng * clamp(1.6 - fwidth(vCape.y) * 70.0, .25, 1.0); vec2 th = vCape * vec2(260.0, 380.0); float weave = .5 + .25 * (sin(th.x * 3.14159) * sin(th.y * 3.14159)) ; float far = clamp(1.4 - fwidth(th.x) * 1.3, 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, .72 + .56 * weave, far); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .45, hem); diffuseColor.rgb = mix(diffuseColor.rgb, gTrim, emb * .9); }`)
      .replace('#include <opaque_fragment>', `{ float rimv = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5); outgoingLight += diffuseColor.rgb * rimv * .55; outgoingLight += gGlow * .5 * capeEmb(vCape); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gearcloth1'; return m;
}
// corpo do herói: a armadura equipada tinge as partes de metal do próprio modelo; couro e pano ficam foscos. Assim a peça aparece no corpo inteiro
export function bodyGear(inst, armor) {
  inst.traverse(o => {
    if (!o.isSkinnedMesh || !o.material?.isMeshStandardMaterial) return; const m = o.material;
    if (!m.userData.gear) {
      if (m.userData.shared !== false) { o.material = m.clone(); o.material.onBeforeCompile = m.onBeforeCompile; } const q = o.material, before = q.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
      const u = { gPlate: { value: new THREE.Color('#888888') }, gK: { value: 0 }, gGlow: { value: new THREE.Vector3() } }; q.userData = { ...q.userData, gear: 1 }; o.__gearU = u;
      q.onBeforeCompile = (sh, r) => { before?.call(q, sh, r); Object.assign(sh.uniforms, u);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 gPlate, gGlow; uniform float gK;')
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
            { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, .02), lum = dot(c, vec3(.3, .59, .11));
              float isM = smoothstep(.35, .7, metalnessFactor) * (1.0 - smoothstep(.35, .6, sat)); roughnessFactor = mix(max(roughnessFactor, .74), roughnessFactor * mix(1.0, .72, gK), isM);
              diffuseColor.rgb = mix(c, gPlate * (lum * 2.2 + .06), isM * gK * .75); }`); };
      q.customProgramCacheKey = () => key + 'corpo1'; q.needsUpdate = true;
    }
    const u = o.__gearU; if (!u) return; u.gPlate.value.set(armor?.plate || armor?.color || '#888888'); u.gK.value = armor ? Math.min(1, .35 + (armor.rar || 0) * .13) : 0;
  });
}
