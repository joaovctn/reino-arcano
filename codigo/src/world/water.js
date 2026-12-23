// @imports-begin
import * as THREE from 'three';
import { std } from '../core/materials.js';
import { TEX } from '../core/textures.js';
import { LAKE, RIVERS, WATER } from './mapdata.js';
import { scene, sun, sunDir } from '../core/engine.js';
import { heightAt } from './terrain.js';
import { day } from '../core/daynight.js';
// @imports-end
import { Water } from 'three/addons/objects/Water.js';
import { level } from '../config.js';
// Lago e rios
// @exported
export const waterMat = std({ color: '#163f52', roughness: .06, metalness: .1, normalMap: TEX.water, normalScale: new THREE.Vector2(.5, .5), transparent: true, opacity: .9 });
TEX.water.repeat.set(10, 10);
export const riverTex = TEX.water.clone(); riverTex.repeat.set(1, 1);
export const riverMat = waterMat.clone(); riverMat.normalMap = riverTex; riverMat.color.set('#1f4a55'); riverMat.polygonOffset = true; riverMat.polygonOffsetFactor = -2;
// Lago do Médio/Baixo: duas camadas de ondas andando em sentidos diferentes, mais espelho quanto mais rasante o olhar (Fresnel)
const lakeU = { wt: { value: 0 }, deep: { value: new THREE.Color('#0c2733') } };
const lakeMat = waterMat.clone(); lakeMat.envMapIntensity = 1.5; lakeMat.roughness = .09; lakeMat.metalness = 0; lakeMat.opacity = .94;
lakeMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, lakeU);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wt; uniform vec3 deep;')
    .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vNormalMapUv * 1.7 + vec2(wt * .021, wt * .013)).xyz + texture2D(normalMap, vNormalMapUv * 4.1 - vec2(wt * .017, wt * .029)).xyz - 1.0;
      mapN.xy *= normalScale * .55; normal = normalize(tbn * mapN);`)
    .replace('#include <opaque_fragment>', `float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
      outgoingLight = mix(outgoingLight * .8 + deep * .12, outgoingLight, fr); diffuseColor.a = mix(.88, 1.0, fr);
      #include <opaque_fragment>`);
};
lakeMat.customProgramCacheKey = () => 'lake1';
export function buildWater() {
  // Reflexo espelhado = desenhar a cena inteira de novo (+340 chamadas e +760 mil triângulos olhando o lago). Só no Alto,
  // e um quadro sim, um não. No Médio e no Baixo a água reflete o céu do bioma (mapa de ambiente), com ondas animadas.
  if (level === 2) {
    const res = 512;
    mirror = new Water(new THREE.CircleGeometry(LAKE.r * 1.45, 72), { textureWidth: res, textureHeight: res, waterNormals: TEX.water, sunDirection: sunDir.clone(), sunColor: 0xfff1dc, waterColor: 0x0d3442, distortionScale: 2.4, fog: true });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(LAKE.x, WATER, LAKE.z); scene.add(mirror);
    const draw = mirror.onBeforeRender; let skip = 0;
    mirror.onBeforeRender = function (...a) { if (skip++ % 2 === 0) draw.apply(this, a); };
  } else {
    const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r * 1.45, 72).rotateX(-Math.PI / 2), lakeMat);
    lake.position.set(LAKE.x, WATER, LAKE.z); scene.add(lake);
  }
  buildFoam();
  for (const r of RIVERS) {
    const pos = [], uv = [], idx = []; let len = 0, n = 0;
    for (let i = 0; i < r.xs.length; i++) {
      if (Math.hypot(r.xs[i] - LAKE.x, r.zs[i] - LAKE.z) < LAKE.r * 1.15) continue;
      const a = Math.max(0, i - 1), b = Math.min(r.xs.length - 1, i + 1), tx = r.xs[b] - r.xs[a], tz = r.zs[b] - r.zs[a], tl = Math.hypot(tx, tz);
      const nx = -tz / tl * r.w * .62, nz = tx / tl * r.w * .62;
      if (n) len += Math.hypot(r.xs[i] - r.xs[i - 1], r.zs[i] - r.zs[i - 1]);
      pos.push(r.xs[i] + nx, r.lv[i] + .05, r.zs[i] + nz, r.xs[i] - nx, r.lv[i] + .05, r.zs[i] - nz);
      uv.push(0, len / 14, 1.4, len / 14);
      if (n) { const p = (n - 1) * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, riverMat));
  }
}
let mirror = null;
export function updateWater(dt) {
  foamU.time.value += dt; lakeU.wt.value += dt;
  foamU.sunCol.value.copy(sun.color);
  if (!mirror) return;
  mirror.material.uniforms.time.value += dt * .5;
  mirror.material.uniforms.sunDirection.value.copy(sunDir);
  mirror.material.uniforms.sunColor.value.copy(sun.color);
  // #3 água estilizada: turquesa viva de dia, dourada no pôr do sol e azul-profundo à noite
  mirror.material.uniforms.waterColor.value.setRGB(.05 + .07 * day.k, .18 + .22 * day.k, .26 + .24 * day.k);
}

// ===== espuma na margem =====
// Uma grade por cima do lago onde cada vértice guarda a profundidade da água naquele ponto
// (nível da água − altura do terreno). O shader acende espuma onde é raso, em faixas que andam
// devagar em direção à margem, quebradas por um ruído — parece a onda morrendo na areia.
const foamU = { time: { value: 0 }, sunCol: { value: new THREE.Color('#fff1dc') } };
function buildFoam() {
  const R = LAKE.r * 1.5, N = 110, g = new THREE.PlaneGeometry(R * 2, R * 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
  const depth = new Float32Array(p.count);
  for (let k = 0; k < p.count; k++) depth[k] = WATER - heightAt(LAKE.x + p.getX(k), LAKE.z + p.getZ(k));
  g.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: foamU, transparent: true, depthWrite: false,
    vertexShader: 'attribute float depth; varying float vD; varying vec2 vP; void main(){ vD = depth; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; uniform vec3 sunCol; varying float vD; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        if (vD < 0.0 || vD > 3.2) discard;                        // fora d'água ou fundo demais
        float shallow = 1.0 - smoothstep(0.0, 3.2, vD);           // faixa rasa turquesa (estilo Zelda)
        float shore = 1.0 - smoothstep(0.0, 2.0, vD);             // faixa da espuma na areia
        float bands = .5 + .5 * sin(vD * 10.5 + time * 1.9);      // ondas chegando na margem
        float noise = n(vP * .35 + time * .16) * .6 + n(vP * 1.4 - time * .24) * .4;
        float foam = smoothstep(.42, .82, bands * noise + shore * .58) * shore;
        float sparkle = pow(max(0.0, n(vP * 2.4 + time * .75)), 5.0) * shallow * .6;
        vec3 col = mix(vec3(.22, .78, .82), vec3(.95, .99, 1.0), foam) + sunCol * sparkle;
        float a = max(foam * .82, shallow * .28 + sparkle * .45);
        gl_FragColor = vec4(col, a);
      }`
  }));
  m.position.set(LAKE.x, WATER + .04, LAKE.z); m.renderOrder = 1; scene.add(m);
}
