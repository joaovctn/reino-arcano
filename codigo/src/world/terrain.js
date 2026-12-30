// Terreno: geração paralela em Web Workers, blocos com nível de detalhe e crateras.
// @imports-begin
import { dungeonFlag } from './dungeon.js';
import { S } from '../state.js';
import { rainU, snowU, wetU } from '../core/weather.js';
import { CLOUD_GLSL, cloudTime } from './cloudshadow.js';
import { online } from '../online/state.js';
import { inSky, skyY } from './sky_isles_calc.js';
import { F_WATER } from './mapdata.js';
import { seaU } from './season_look.js';
import { geo } from '../core/geo.js';
// @imports-end
import * as THREE from 'three';
import { Q } from '../config.js';
import { player } from '../state.js';
import { V, clamp } from '../core/util.js';
import { scene } from '../core/engine.js';
import { TEX } from '../core/textures.js';
import { HALF, SIZE, CH, NC, GF, GN, F_BURN, heightFn, terrainColor, groundFlag } from './mapdata.js';

export const CELLS = Q.cells, G = NC * CELLS, G1 = G + 1, STEP = CH / CELLS;
export let heights, colors, rockW, flags;
const tmpN = V();

// ---------- geração: divide as linhas da grade entre vários workers ----------
function makeWorker() {
  // no build, o código do worker vem embutido como texto (um arquivo só para subir no GitHub)
  if (typeof __WORKER_SRC__ !== 'undefined') return new Worker(URL.createObjectURL(new Blob([__WORKER_SRC__], { type: 'text/javascript' })));
  return new Worker(new URL('./gen.worker.js', import.meta.url), { type: 'module' });
}
const run = (w, msg) => new Promise((ok, fail) => {
  const timer = setTimeout(() => fail(new Error('worker sem resposta')), 20000); // não espera para sempre
  w.onmessage = e => { clearTimeout(timer); ok(e.data); };
  w.onerror = e => { clearTimeout(timer); fail(new Error(e.message || 'erro no worker')); };
  w.postMessage(msg);
});
export async function generateTerrain(progress) {
  heights = new Float32Array(G1 * G1); colors = new Float32Array(G1 * G1 * 3); rockW = new Float32Array(G1 * G1); flags = new Uint8Array(GN * GN);
  const n = clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4);
  let pool = [];
  try { pool = Array.from({ length: n }, makeWorker); } catch { pool = []; }
  const split = (rows, fn) => Array.from({ length: pool.length }, (_, i) => fn(Math.floor(rows * i / pool.length), Math.floor(rows * (i + 1) / pool.length), pool[i]));
  try {
    if (!pool.length) throw new Error('sem workers');
    progress(.05, 'Erguendo montanhas...');
    for (const r of await Promise.all(split(G1, (j0, j1, w) => run(w, { task: 'heights', G, STEP, j0, j1 })))) heights.set(r.out, r.j0 * G1);
    progress(.4, 'Pintando o chão...');
    const res = await Promise.all(split(G1, (j0, j1, w) => run(w, { task: 'colors', G, STEP, j0, j1, heights })));
    for (const r of res) { colors.set(r.col, r.j0 * G1 * 3); rockW.set(r.rock, r.j0 * G1); }
    progress(.65, 'Traçando estradas e rios...');
    for (const r of await Promise.all(split(GN, (j0, j1, w) => run(w, { task: 'flags', j0, j1 })))) flags.set(r.out, r.j0 * GN);
  } catch (err) {
    // plano B: calcula na thread principal (mais lento, mas funciona em qualquer lugar)
    console.warn('workers indisponíveis, gerando na thread principal:', err.message);
    await generateTerrainCompat(progress);
  }
  pool.forEach(w => { try { w.terminate(); } catch { /* já parado */ } });
}

// ---------- modo compatível: gera na thread principal, em fatias ----------
// Cada fatia cede a vez para a tela respirar e a barra de progresso avançar.
// Antes, os três loops rodavam de uma vez na thread principal: no celular fraco
// a tela congelava por dezenas de segundos com o texto parado em "Gerando o
// reino..." — parecia travado para sempre, sem nenhum erro na tela.
const tick = () => new Promise(r => setTimeout(r, 0));
export async function generateTerrainCompat(progress) {
  const SLICE = 32; // linhas por fatia
  for (let j = 0; j <= G; j++) {
    for (let i = 0; i <= G; i++) heights[j * G1 + i] = heightFn(-HALF + i * STEP, -HALF + j * STEP);
    if (j % SLICE === 0) { progress(.1 + .3 * j / G, 'Gerando o reino (modo compatível)...'); await tick(); }
  }
  for (let j = 0; j <= G; j++) {
    for (let i = 0; i <= G; i++) {
      const k = j * G1 + i, c = terrainColor(-HALF + i * STEP, -HALF + j * STEP, heights[k], normalAt(i, j, tmpN).y);
      colors[k * 3] = c[0]; colors[k * 3 + 1] = c[1]; colors[k * 3 + 2] = c[2]; rockW[k] = c[3];
    }
    if (j % SLICE === 0) { progress(.4 + .25 * j / G, 'Gerando o reino (modo compatível)...'); await tick(); }
  }
  for (let j = 0; j < GN; j++) {
    for (let i = 0; i < GN; i++) { const x = -HALF + (i + .5) * GF, z = -HALF + (j + .5) * GF; flags[j * GN + i] = groundFlag(x, z, heightFn(x, z)); }
    if (j % SLICE === 0) { progress(.65 + .1 * j / GN, 'Gerando o reino (modo compatível)...'); await tick(); }
  }
}

export function heightAt(x, z) {
  if (inSky(x)) return skyY(x, z); // Ilhas do Céu Partido
  const gx = clamp((x + HALF) / STEP, 0, G - .001), gz = clamp((z + HALF) / STEP, 0, G - .001);
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * G1 + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + G1], d = heights[k + G1 + 1];
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
export function normalAt(i, j, out) {
  const H = (a, b) => heights[clamp(b, 0, G) * G1 + clamp(a, 0, G)];
  return out.set(H(i - 1, j) - H(i + 1, j), 2 * STEP, H(i, j - 1) - H(i, j + 1)).normalize();
}

// ---------- grade do chão ----------
export const fidx = (x, z) => clamp(Math.floor((z + HALF) / GF), 0, GN - 1) * GN + clamp(Math.floor((x + HALF) / GF), 0, GN - 1);
export const flagAt = (x, z) => { const d = dungeonFlag(x, z); return d >= 0 ? d : flags[fidx(x, z)]; }; // dentro da masmorra, as paredes contam como construção
// tem água de verdade aqui? Comparar só a altura do chão com waterLevelAt não basta: longe do rio ele devolve o nível do lago, e todo vale seco mais baixo que o lago virava "debaixo d'água"
export const isWater = (x, z) => !!(flagAt(x, z) & F_WATER);
export function markArea(x, z, r, flag, box) {
  const reach = box ? Math.hypot(box.hw, box.hd) : r, step = GF * .5;
  for (let gz = z - reach; gz <= z + reach; gz += step) for (let gx = x - reach; gx <= x + reach; gx += step) {
    if (box) {
      const dx = gx - x, dz = gz - z, c = Math.cos(box.rot), s = Math.sin(box.rot);
      if (Math.abs(dx * c - dz * s) > box.hw + 1 || Math.abs(dx * s + dz * c) > box.hd + 1) continue;
    } else if (Math.hypot(gx - x, gz - z) > r) continue;
    flags[fidx(gx, gz)] |= flag;
  }
}

// ---------- material: mistura textura de rocha nas encostas ----------
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: TEX.ground, roughness: .96, side: THREE.DoubleSide });
terrainMat.onBeforeCompile = sh => {
  sh.uniforms.rockMap = { value: TEX.rock }; sh.uniforms.snowK = snowU; sh.uniforms.uCloudT = cloudTime; sh.uniforms.uWet = wetU; sh.uniforms.seaS = seaU.snow; sh.uniforms.seaG = seaU.grass; sh.uniforms.uRain = rainU; // sombras das nuvens (item 24): o tempo avança em updateTerrain; neve caindo cobre o chão aos poucos
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rock; varying float vRock; varying vec3 vWP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = rock; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap; uniform float snowK; uniform float uCloudT; uniform float uWet, uRain, seaS; uniform vec3 seaG; varying float vRock; varying vec3 vWP;' + CLOUD_GLSL + `
      float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
      // um pingo por quadradinho: o anel cresce e some; devolve para onde a superfície inclina
      vec2 drip(vec2 p, float t){ vec2 c = floor(p), f = fract(p) - .5; float r = wh(c + 7.0), k = fract(t * .9 + r * 9.0); vec2 o = f - (vec2(wh(c + 1.0), wh(c + 3.0)) - .5) * .5; float d = length(o); return o / max(d, .001) * sin((d - k * .5) * 60.0) * (1.0 - smoothstep(.0, .09, abs(d - k * .5))) * (1.0 - k); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 rk = texture2D(rockMap, vec2(vWP.x + vWP.y, vWP.z - vWP.y) * 0.09).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, rk * 0.92, vRock * 0.85);
      // v58.0 Onda 2: variação orgânica de musgo, terra úmida e relva medieval (elimina verde chapado)
      float macroG = sin(vWP.x * 0.043) * cos(vWP.z * 0.039) * 0.5 + sin((vWP.x - vWP.z) * 0.017) * 0.5;
      float patchSoil = smoothstep(0.25, 0.85, macroG);
      float patchMoss = smoothstep(0.2, 0.85, -macroG);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.82, 0.72), patchSoil * 0.42);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.84, 0.68), patchMoss * 0.35);
      diffuseColor.rgb *= vec3(0.90, 0.88, 0.84);
      // sombras das nuvens (item 24): manchas suaves que deslizam devagar sobre o chão
      diffuseColor.rgb *= 1.0 - cloudShadow(vWP.xz, uCloudT);
      // regiões (mesmos centros de regions.js): picos brancos, pântano lamacento, floresta escura
      float kSnow = 1.0 - smoothstep(195.0, 300.0, distance(vWP.xz, vec2(-540.0, -640.0)));
      float kSwamp = 1.0 - smoothstep(180.0, 280.0, distance(vWP.xz, vec2(600.0, 620.0)));
      float kForest = 1.0 - smoothstep(180.0, 280.0, distance(vWP.xz, vec2(640.0, -620.0)));
      float kVolc = 1.0 - smoothstep(180.0, 280.0, distance(vWP.xz, vec2(-620.0, 620.0))); // Costa Vulcânica (item 28): basalto escuro
      float kDesert = 1.0 - smoothstep(130.0, 210.0, distance(vWP.xz, vec2(700.0, 0.0))); // v27: Deserto de Areia Rubra (mapdata DESERT)
      float flatK = 1.0 - vRock;                                     // neve não gruda em rocha íngreme
      float snowCover = clamp(max(kSnow * (.55 + .45 * smoothstep(5.0, 40.0, vWP.y)), snowK) * flatK, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .6, .35) + vec3(.06, .07, .03), kSwamp * .8);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.6, .78, .55), kForest * .7);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.32, .3, .36) + vec3(.05, .02, .01), kVolc * .85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .62, .4) * (.8 + .4 * diffuseColor.g), kDesert * .9); // areia avermelhada (mantém um pouco do relevo)
      diffuseColor.rgb *= mix(vec3(1.), seaG, flatK * (1. - kDesert) * (1. - kVolc) * .8);
      if (seaS > .01) snowCover = max(snowCover, seaS * flatK * (1. - kDesert) * (1. - kVolc) * smoothstep(.46, .60, wn(vWP.xz * .045) * .42 + wn(vWP.xz * .21) * .34 + wn(vWP.xz * 1.1) * .24) * .74); // geada da semana de inverno, em manchas
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.86, .9, .96), vec3(.56, .61, .70), seaS), snowCover);
      // chuva: a terra escurece e a água junta no que é plano
      float wetG = uWet * (1.0 - snowCover), pud = 0.0;
      if (wetG > .01) {
        vec3 gn = normalize(cross(dFdx(vWP), dFdy(vWP))); float flatG = smoothstep(.955, .992, abs(gn.y)) * flatK; float low = wn(vWP.xz * .31) * .62 + wn(vWP.xz * .83 + 9.0) * .28 + wn(vWP.xz * 2.6) * .1;
        pud = smoothstep(.80 - wetG * .14, .84 - wetG * .14, low) * flatG * (1.0 - kDesert) * (1.0 - smoothstep(45.0, 75.0, distance(vWP, cameraPosition))); diffuseColor.rgb *= mix(1.0, .62, wetG * flatK); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .32 + vec3(.012, .016, .022), pud);
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(mix(roughnessFactor, .62, wetG * flatK), .08, pud);`)
    .replace('#include <opaque_fragment>', /* céu de chuva é cinza: a poça não vira piscina */ `if (pud > .01) { float gr = dot(outgoingLight, vec3(.3, .55, .15)); outgoingLight = mix(outgoingLight, gr * vec3(.95, .99, 1.04), pud * .72); }
      #include <opaque_fragment>`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (pud > .01) { vec2 dr = uRain > .1 ? (drip(vWP.xz * 1.7, uCloudT) + drip(vWP.xz * 2.9 + 4.0, uCloudT * 1.2)) * uRain * .16 : vec2(0.0); normal = normalize(mix(normal, normalize((viewMatrix * vec4(dr.x, 1.0, dr.y, 0.0)).xyz), pud)); }`);
};

// ---------- blocos de 200 m: perto = detalhado, longe = simples ----------
export const chunks = [];
export function buildChunk(cx, cz, k) {
  const n = CELLS / k, i0 = cx * CELLS, j0 = cz * CELLS, nv = (n + 1) * (n + 1), ns = 4 * n, total = nv + ns;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), uv = new Float32Array(total * 2), rk = new Float32Array(total);
  const put = (v, i, j, drop) => {
    const kk = j * G1 + i, x = -HALF + i * STEP, z = -HALF + j * STEP;
    pos[v * 3] = x; pos[v * 3 + 1] = heights[kk] - drop; pos[v * 3 + 2] = z;
    normalAt(i, j, tmpN).toArray(nor, v * 3);
    col[v * 3] = colors[kk * 3]; col[v * 3 + 1] = colors[kk * 3 + 1]; col[v * 3 + 2] = colors[kk * 3 + 2];
    uv[v * 2] = x / 7.5; uv[v * 2 + 1] = z / 7.5; rk[v] = rockW[kk];
  };
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) put(b * (n + 1) + a, i0 + a * k, j0 + b * k, 0);
  // "saia": borda que desce e esconde frestas entre blocos de detalhes diferentes
  const per = [];
  for (let a = 0; a < n; a++) per.push([a, 0]);
  for (let b = 0; b < n; b++) per.push([n, b]);
  for (let a = n; a > 0; a--) per.push([a, n]);
  for (let b = n; b > 0; b--) per.push([0, b]);
  per.forEach(([a, b], s) => put(nv + s, i0 + a * k, j0 + b * k, 3 + k * STEP * .6));
  const idx = [];
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = b * (n + 1) + a; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
  for (let s = 0; s < ns; s++) {
    const [a, b] = per[s], [a2, b2] = per[(s + 1) % ns], t1 = b * (n + 1) + a, t2 = b2 * (n + 1) + a2, d1 = nv + s, d2 = nv + (s + 1) % ns;
    idx.push(t1, d1, t2, t2, d1, d2, t1, t2, d1, t2, d2, d1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('rock', new THREE.BufferAttribute(rk, 1)); g.setIndex(idx); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, terrainMat); mesh.userData.floor = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  mesh.userData.world = true; if (S.ar) mesh.layers.disable(0);
  scene.add(mesh);
  return mesh;
}
export function initChunks() {
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++)
    chunks.push({ cx, cz, x: -HALF + (cx + .5) * CH, z: -HALF + (cz + .5) * CH, hi: null, lo: buildChunk(cx, cz, Q.lodK), hiDirty: false, loDirty: false });
}
function rebuild(c, which) {
  const old = c[which], vis = old ? old.visible : true;
  if (old) { scene.remove(old); old.geometry.dispose(); }
  c[which] = buildChunk(c.cx, c.cz, which === 'hi' ? 1 : Q.lodK); c[which].visible = vis; c[which + 'Dirty'] = false;
}
// no máximo um bloco detalhado novo por quadro: espalha o custo e evita travadas
// O bloco grosso (lo) pula pontos do terreno; num vale ele pode ficar ACIMA do chão real.
// Se a câmera estiver embaixo dele, a face de trás não é desenhada e aparece o céu: o "buraco".
// Por isso o bloco onde você está (e os vizinhos) é refeito na hora, sem esperar a fila.
export function updateTerrain(now) {
  if (now != null) cloudTime.value = (now / 1000) % 628.32; // sombras das nuvens (item 24): o tempo do shader, enrolado no período do padrão (2π/0,01 s) para não perder precisão em GPU de celular (mediump)
  let built = 0, builtLo = 0;
  const near = c => Math.max(Math.abs(player.x - c.x), Math.abs(player.z - c.z)) < CH * 1.05;
  for (const c of chunks) {
    const d = Math.max(Math.abs(player.x - c.x), Math.abs(player.z - c.z)) - CH / 2, wantHi = d < Q.hiDist * geo.k;
    if (wantHi && (!c.hi || c.hiDirty) && (built < 1 || near(c))) { rebuild(c, 'hi'); built++; }
    // o "lo" segue a mesma fila do "hi": sem limite, uma cratera grande reconstruía todos os
    // blocos tocados no mesmo quadro (travada bem no impacto). Perto do jogador, refaz na hora.
    if (c.loDirty && (builtLo < 2 || near(c))) { rebuild(c, 'lo'); builtLo++; }
    const showHi = wantHi && !!c.hi;
    if (c.hi) c.hi.visible = showHi;
    c.lo.visible = !showHi;
  }
}

// ---------- crateras e sulcos ----------
const burnt = [.0089, .0065, .0049]; // marrom queimado em cor linear
const carveHooks = [];
export const onCarve = fn => carveHooks.push(fn);
const carvedBackup = new Map(); // k -> { h, r, g, b, chunks }
const carvedChunks = new Set();
export const hasCarvedTerrain = () => carvedBackup.size > 0;
export function clearCarvedBackup() { carvedBackup.clear(); carvedChunks.clear(); }
export function healTerrain(frac = 1) {
  if (!carvedBackup.size) return;
  const f = Math.max(0, Math.min(1, frac));
  for (const [k, orig] of carvedBackup) {
    heights[k] += (orig.h - heights[k]) * f;
    colors[k * 3] += (orig.r - colors[k * 3]) * f;
    colors[k * 3 + 1] += (orig.g - colors[k * 3 + 1]) * f;
    colors[k * 3 + 2] += (orig.b - colors[k * 3 + 2]) * f;
  }
  if (f >= 0.99) {
    for (let i = 0; i < flags.length; i++) flags[i] &= ~F_BURN;
  }
  for (const id of carvedChunks) {
    const ch = chunks[id];
    if (!ch) continue;
    if (ch.hi) rebuild(ch, 'hi');
    ch.loDirty = true;
  }
}
export function carve(list) {
  if (online.on) return; // no mundo online o chão é o mesmo para todos: um buraco só na sua tela separaria você dos outros
  const touched = new Set();
  for (const c of list) {
    const reach = c.r * 1.5;
    const i0 = Math.max(0, Math.floor((c.x - reach + HALF) / STEP)), i1 = Math.min(G, Math.ceil((c.x + reach + HALF) / STEP));
    const j0 = Math.max(0, Math.floor((c.z - reach + HALF) / STEP)), j1 = Math.min(G, Math.ceil((c.z + reach + HALF) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -HALF + i * STEP, z = -HALF + j * STEP, q = Math.hypot(x - c.x, z - c.z) / c.r;
      if (q > 1.5) continue;
      const k = j * G1 + i;
      if (!carvedBackup.has(k)) carvedBackup.set(k, { h: heights[k], r: colors[k * 3], g: colors[k * 3 + 1], b: colors[k * 3 + 2] });
      heights[k] += q < 1 ? -c.depth * (1 - q * q) : c.depth * .3 * Math.sin((q - 1) / .5 * Math.PI); // buraco + borda
      const b = Math.max(0, 1 - q * .8) * (c.burn || 0);
      for (let e = 0; e < 3; e++) colors[k * 3 + e] += (burnt[e] - colors[k * 3 + e]) * b;
    }
    for (let cx = Math.floor((i0 - 1) / CELLS); cx <= Math.floor((i1 + 1) / CELLS); cx++) for (let cz = Math.floor((j0 - 1) / CELLS); cz <= Math.floor((j1 + 1) / CELLS); cz++)
      if (cx >= 0 && cz >= 0 && cx < NC && cz < NC) { touched.add(cz * NC + cx); carvedChunks.add(cz * NC + cx); }
    if ((c.burn || 0) > .3) markArea(c.x, c.z, c.r * 1.35, F_BURN);
  }
  // cratera grande: refaz hi e lo já (evita a malha verde antiga de lo flutuar sobre a cratera no celular)
  const big = list.some(c => c.r > 6);
  for (const id of touched) { const ch = chunks[id]; if (ch.hi) { if (big) rebuild(ch, 'hi'); else ch.hiDirty = true; } if (big) rebuild(ch, 'lo'); else ch.loDirty = true; }
  carveHooks.forEach(fn => fn(list));
}
export { SIZE };
