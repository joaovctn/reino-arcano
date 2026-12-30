// Grama densa calculada na placa de vídeo (GPU).
// @imports-begin
import * as THREE from 'three';
import { Q, level } from '../config.js';
import { camera, scene, sun, sunDir } from '../core/engine.js';
import { G, G1, STEP, flags, heights } from './terrain.js';
import { DESERT, F_BUILD, F_BURN, F_FIELD, F_ROAD, F_WATER, GF, GN, HALF } from './mapdata.js';
import { REGIONS } from './regions.js';
import { player } from '../state.js';
import { windU } from '../core/materials.js';
import { magicU } from '../fx/magiclight.js';
import { seaU } from './season_look.js';
import { geo } from '../core/geo.js';
// @imports-end
// A grama antiga era montada pela CPU: tufos espalhados, recalculados a cada 25 m andados.
// Aqui a CPU não faz nada por quadro: existe UMA malha com milhares de cópias (instâncias) de um
// tufo, e o vertex shader decide sozinho onde cada cópia fica:
//   • instância nº i → uma casa de uma grade em volta da câmera (a grade anda junto, presa a
//     múltiplos do espaçamento, então cada tufo continua sempre no mesmo ponto do mundo);
//   • altura do chão: lida de uma textura com as alturas do terreno (a mesma grade da CPU);
//   • onde não pode ter grama (estrada, água, casa, chão queimado, plantação): lida de uma textura
//     com as marcas do mapa — o tufo vira tamanho zero;
//   • vento: ondas que atravessam o campo (rajadas), mais forte na ponta da folha;
//   • você: as folhas perto do jogador deitam para longe dele;
//   • longe: os tufos encolhem até sumir no raio máximo (sem "borda" visível).
// São dois anéis: perto, tufos de 3 folhas curvas (3 segmentos); longe, folhas simples e mais largas.

// onda na grama (golpes grandes): bigHit chama grassWave; updateGrassWave faz o anel crescer e enfraquecer
export const grassWaveU = new THREE.Vector4(0, 0, 0, 0);
export function grassWave(p, k = 1) { if (k < grassWaveU.w * .7) return; grassWaveU.set(p.x, p.z, 1, Math.min(1.2, k)); }
export function updateGrassWave(dt) { if (grassWaveU.w <= 0) return; grassWaveU.z += 38 * dt; grassWaveU.w = Math.max(0, grassWaveU.w - dt * .9); }
export const gpuGrass = { on: false, indoor: false, rings: [], hTex: null, fTex: null };
const PROFILES = [null, [{ R: 18, S: .42, seg: 2, blades: 6 }, { R: 46, S: 1.02, seg: 1, blades: 6 }], [{ R: 24, S: .4, seg: 3, blades: 6 }, { R: 62, S: 1.0, seg: 1, blades: 5 }]];

// tufo: folhas finas e curvas, cada uma com "seg" segmentos (mais segmentos = curva mais suave)
function clumpGeo(blades, seg) {
  const pos = [], uv = [], idx = [];
  for (let b = 0; b < blades; b++) {
    // folha fina de verdade: ~4 cm perto, mais larga longe (senão some entre um pixel e outro)
    const a = b * 2.4 + .4, sp = seg > 1 ? .05 + .17 * (b / blades) : .10 + .42 * (b / blades), ox = Math.cos(a) * sp, oz = Math.sin(a) * sp, w = seg > 1 ? .021 : .042, tall = .55 + .45 * ((b * 37 % 11) / 10);
    const base = pos.length / 3, dx = Math.cos(a + Math.PI / 2), dz = Math.sin(a + Math.PI / 2);
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, ww = w * (1 - t * .85);
      const lx = Math.cos(a) * t * t * .085, lz = Math.sin(a) * t * t * .085; // a folha abre para fora do tufo, em vez de subir reta como um espeto
      if (s < seg) { pos.push(ox + lx - dx * ww, t * tall, oz + lz - dz * ww, ox + lx + dx * ww, t * tall, oz + lz + dz * ww); uv.push(b, t, b, t); }
      else { pos.push(ox + lx, tall, oz + lz); uv.push(b, 1); }
    }
    for (let s = 0; s < seg; s++) {
      const i = base + s * 2;
      if (s < seg - 1) idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); else idx.push(i, i + 1, i + 2);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

const VERT = /* glsl */`
  uniform sampler2D hTex, fTex; uniform vec2 center; uniform float S, R, N, time, G, HALF, STEP, GN, GF, inner;
  uniform vec4 feet[FEET]; uniform vec3 reg[3]; uniform vec2 fwd; uniform vec4 wave; // wave: centro xz, raio, força
  uniform vec4 magP; varying float vMag; varying float vT, vTint, vField, vLight, vBack; varying vec3 vRegion; uniform vec3 sunD;
  #include <common>
  #include <fog_pars_vertex>
  float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hAt(vec2 w) { // altura do terreno com interpolação bilinear (igual ao heightAt da CPU)
    vec2 g = clamp((w + HALF) / STEP, vec2(0.0), vec2(G - .001)); vec2 i = floor(g), f = g - i;
    float a = texture2D(hTex, (i + .5) / (G + 1.0)).r, b = texture2D(hTex, (i + vec2(1.5, .5)) / (G + 1.0)).r;
    float c = texture2D(hTex, (i + vec2(.5, 1.5)) / (G + 1.0)).r, d = texture2D(hTex, (i + 1.5) / (G + 1.0)).r;
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    float id = float(gl_InstanceID), ix = mod(id, N), iz = floor(id / N);
    vec2 cell = floor(center / S) + vec2(ix, iz) - floor(N * .5);
    vec2 w = (cell + vec2(hsh(cell), hsh(cell + 17.3))) * S;          // posição no mundo (com sorteio estável)
    float d = distance(w, cameraPosition.xz);
    float fl = floor(texture2D(fTex, (floor((w + HALF) / GF) + .5) / GN).r * 255.0 + 0.5);
    float blocked = mod(floor(fl / ${F_ROAD}.0), 2.0) + mod(floor(fl / ${F_WATER}.0), 2.0) + mod(floor(fl / ${F_BUILD}.0), 2.0) + mod(floor(fl / ${F_BURN}.0), 2.0);
    vField = mod(floor(fl / ${F_FIELD}.0), 2.0);
    float fade = 1.0 - smoothstep(R * .8, R, d);
    float thin = step(hsh(cell + 6.1), 1.0 - .75 * smoothstep(R * .45, R, d)); // some aos poucos: os tufos vão rareando com a distância, em vez de acabar numa linha
    // tufos bem atrás da câmera viram tamanho zero: a placa não gasta pintando o que você não vê
    // (com folga de 4 m e ângulo de 120°, para nada "nascer" na borda da tela ao girar)
    vec2 toW = w - cameraPosition.xz; float behind = (d > 4.0 && dot(toW, fwd) < -.5 * d) ? 1.0 : 0.0;
    // v27: no Deserto a grama vai rareando até sumir (sorteio por tufo contra a distância do centro)
    float desert = 1.0 - smoothstep(${Math.round(DESERT.r * .55)}.0, ${DESERT.r}.0, distance(w, vec2(${DESERT.x}.0, ${DESERT.z}.0)));
    float scl = (blocked > .5 || vField > .5 || d < inner || d > R || behind > .5 || hsh(cell + 2.3) < desert) ? 0.0 : thin * fade * (.75 + hsh(cell + 3.1) * .7);
    float rot = hsh(cell + 9.7) * 6.2832, cr = cos(rot), sr = sin(rot);
    vec3 p = position; p.xz = mat2(cr, -sr, sr, cr) * p.xz;
    float mead = .5 + .5 * sin(w.x * .11 + sin(w.y * .07) * 2.0) * sin(w.y * .093 + 1.7); // manchas de capim alto e de relva baixa
    float hgt = (.15 + hsh(cell + 5.5) * .17 + mead * mead * .26) * scl; // 15 a 58 cm
    p.xz *= scl * 1.4; p.y *= hgt;
    // vento: rajadas que atravessam o campo + tremido fino; dobra mais na ponta (t²)
    float t = uv.y; vT = t;
    float gust = sin(dot(w, vec2(.07, .045)) - time * 1.6) * .5 + .5;
    float sway = (gust * .9 + .25) * (sin(time * 2.3 + w.x * .9 + w.y * .6) * .25 + .75);
    vec2 bend = vec2(.85, .5) * sway * .55 * t * t * hgt;
    // o jogador empurra as folhas para longe
    // e quem mais pisa nela: amigos, monstros e a trilha recente do herói, que vai se levantando devagar (feet: x, z, raio, força)
    if (d < 40.0) for (int k = 0; k < FEET; k++) { vec4 q = feet[k]; if (q.w < .02) continue; vec2 away = w - q.xy; float dm = length(away); if (dm < q.z && dm > .01) { float pr = (1.0 - dm / q.z) * q.w; bend += normalize(away) * pr * .95 * t * hgt; p.y *= 1.0 - .55 * pr; } }
    // onda de impacto: um anel que se espalha a partir do golpe e deita a grama para fora
    if (wave.w > .01) { vec2 aw = w - wave.xy; float dw = length(aw), ringW = exp(-pow((dw - wave.z) / 2.5, 2.0)); if (dw > .01) bend += normalize(aw) * ringW * wave.w * 1.6 * t * hgt; }
    p.xz += bend; p.y -= dot(bend, bend) * .35; // folha dobrada fica mais baixa
    vec3 wp = vec3(w.x + p.x, hAt(w) + p.y - .04, w.y + p.z);
    vTint = hsh(cell + 1.7);
    // tinta das regiões (neve: esbranquiçada; pântano: oliva escuro)
    vRegion = vec3(0.0);
    for (int k = 0; k < 3; k++) { float rd = distance(w, reg[k].xy); vRegion[k] = 1.0 - smoothstep(reg[k].z * .65, reg[k].z, rd); }
    vLight = .5 + .5 * sin(w.x * .035 + sin(w.y * .028) * 1.5); // #6 manchas naturais de cor nos prados
    vBack = pow(max(dot(normalize(wp - cameraPosition), sunD), 0.0), 3.0); // sol atrás da folha: ela acende por dentro
    { float md = 1.0 - min(1.0, distance(wp, magP.xyz) / magP.w); vMag = md * md; } // luz do feitiço
    vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FRAG = /* glsl */`
  uniform vec3 sunCol, skyCol, magC; uniform float sunK, seaS; uniform vec3 seaG; varying float vMag;
  varying float vT, vTint, vField, vLight, vBack; varying vec3 vRegion;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec3 base = mix(vec3(.050, .068, .026), vec3(.066, .080, .032), vTint); // a raiz tem a cor do chão: preta, cada tufo virava um espeto recortado
    vec3 tip = mix(vec3(.108, .142, .054), vec3(.185, .186, .084), mix(vTint, vLight, .6)); // v59.8: verde seco, de campo frio — combina com o tom sombrio do reino
    vec3 c = mix(base, tip, pow(vT, 1.25));
    c *= seaG; c = mix(c, vec3(.62, .68, .72), seaS * vT * (.25 + .5 * vLight)); // estação da semana
    c = mix(c, vec3(.78, .84, .88), vRegion.x * .8);                    // neve
    c = mix(c, vec3(.20, .24, .10), vRegion.y * .7);                    // pântano
    c = mix(c, c * vec3(.82, 1.02, .78), vRegion.z * .6);               // floresta antiga: verde mais fundo
    vec3 light = skyCol * .5 + sunCol * sunK * (.3 + .58 * vT);         // a ponta pega mais sol que a base
    light += magC * vMag * (.5 + 1.1 * vT);
    light += sunCol * sunK * vBack * vT * vec3(1.05, 1.0, .45); light *= .82 + .36 * vLight; // clareiras e manchas mais fundas no campo
    gl_FragColor = vec4(c * light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function initGrassGPU() {
  const prof = PROFILES[level];
  if (!prof || !heights || !flags || window.__noGpuGrass) return false;
  // texturas com as grades da CPU (alturas em float; marcas em 1 byte)
  gpuGrass.hTex = new THREE.DataTexture(heights, G1, G1, THREE.RedFormat, THREE.FloatType); gpuGrass.hTex.needsUpdate = true;
  gpuGrass.fTex = new THREE.DataTexture(flags, GN, GN, THREE.RedFormat, THREE.UnsignedByteType); gpuGrass.fTex.needsUpdate = true;
  const reg = REGIONS.map(r => new THREE.Vector3(r.x, r.z, r.r));
  let inner = 0;
  for (const ring of prof) {
    // grade quadrada centrada na câmera cobrindo o raio inteiro (2R + folga). Antes ela cobria 1,6R e
    // andava para a frente da câmera: atrás e dos lados acabava antes do raio, e ao girar a grama "piscava"
    const N = Math.ceil(ring.R * 2 / ring.S) + 2;
    const clump = clumpGeo(ring.blades, ring.seg); clump.instanceCount = N * N;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        hTex: { value: gpuGrass.hTex }, fTex: { value: gpuGrass.fTex }, center: { value: new THREE.Vector2() }, S: { value: ring.S }, R: { value: ring.R }, N: { value: N },
        G: { value: G }, HALF: { value: HALF }, STEP: { value: STEP }, GN: { value: GN }, GF: { value: GF }, inner: { value: inner },
        feet: { value: feet }, wave: { value: grassWaveU }, fwd: { value: new THREE.Vector2(0, -1) }, reg: { value: reg }, sunCol: { value: new THREE.Color() }, skyCol: { value: new THREE.Color('#9fb7d8') }, sunK: { value: 1 }, sunD: { value: new THREE.Vector3(0, 1, 0) }, time: windU
      }]),
      defines: { FEET }, vertexShader: VERT, fragmentShader: FRAG, fog: true, side: THREE.DoubleSide
    });
    mat.uniforms.magP = magicU.p; mat.uniforms.magC = magicU.c; mat.uniforms.seaG = seaU.grass; mat.uniforms.seaS = seaU.snow; mat.uniforms.time = windU; // mesmo relógio de vento das árvores
    // UniformsUtils.merge CLONA texturas e vetores: sem isto o material guardava uma CÓPIA de hTex/fTex,
    // e o refreshGrassGPU() (que marca needsUpdate no original) nunca chegava à GPU — a grama ficava na
    // altura antiga em cima das crateras e não sumia no chão queimado. Mesma coisa com a onda (wave).
    mat.uniforms.hTex.value = gpuGrass.hTex; mat.uniforms.fTex.value = gpuGrass.fTex; mat.uniforms.wave.value = grassWaveU; mat.uniforms.feet.value = feet;
    const mesh = new THREE.Mesh(clump, mat); mesh.frustumCulled = false; mesh.renderOrder = -1;
    scene.add(mesh); gpuGrass.rings.push({ mesh, mat, ring, N, k: geo.k, want: geo.k }); // k: quanto do raio está ligado (0 a 1)
    inner = ring.R * .62; // o anel de fora começa onde o de dentro já está sumindo
  }
  gpuGrass.on = true;
  return true;
}
// quem está pisando na grama: 0 = o herói; 1 a 4 = a trilha dele; o resto = os corpos mais próximos (inimigos e outros heróis)
const FEET = 10, feet = Array.from({ length: FEET }, () => new THREE.Vector4(0, 0, 1, 0)); let trailI = 0, trailX = 1e9, trailZ = 0, feetT = 0;
export const grassWalkers = []; // funções que devolvem { x, z, r } (online/world.js acrescenta os outros heróis)
function updateFeet(dt) {
  feet[0].set(player.x, player.z, 2, (player.jump || 0) > .4 ? 0 : 1);
  for (let i = 1; i < 5; i++) feet[i].w = Math.max(0, feet[i].w - dt * .28);
  if (Math.hypot(player.x - trailX, player.z - trailZ) > 1.1) { trailX = player.x; trailZ = player.z; if (!((player.jump || 0) > .4)) feet[1 + trailI++ % 4].set(trailX, trailZ, 1.5, .85); }
  if ((feetT -= dt) > 0) return; feetT = .1;
  const near = []; for (const f of grassWalkers) for (const p of f()) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < 34) near.push([d, p]); } near.sort((a, b) => a[0] - b[0]);
  for (let i = 5; i < FEET; i++) { const p = near[i - 5]?.[1]; if (p) feet[i].set(p.x, p.z, p.r, 1); else feet[i].w = 0; }
}
const fwd = new THREE.Vector3();
export function updateGrassGPU(dt = .016) {
  if (!gpuGrass.on) return;
  updateFeet(dt); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const night = Math.min(1, sun.intensity / 3.2);
  for (const r of gpuGrass.rings) {
    const u = r.mat.uniforms;
    u.center.value.set(camera.position.x, camera.position.z);
    u.fwd.value.set(fwd.x, fwd.z);
    // ligar/desligar suave: em vez de sumir de uma vez, o raio encolhe (ou cresce) em ~1,5 s
    r.k += Math.sign(r.want - r.k) * Math.min(Math.abs(r.want - r.k), dt * .7);
    r.mesh.visible = r.k > .02 && !gpuGrass.indoor; u.R.value = r.ring.R * Math.max(.05, r.k);
    const n = Math.min(r.N, Math.ceil(u.R.value * 2 / r.ring.S) + 2); if (n !== r.n) { r.n = n; u.N.value = n; r.mesh.geometry.instanceCount = n * n; } // raio menor = grade menor: os tufos de fora deixam de ser enviados à placa (antes eram só encolhidos até sumir, e custavam igual)
    u.sunCol.value.copy(sun.color); u.sunD.value.copy(sunDir); u.sunK.value = .25 + night * .75;
    u.skyCol.value.setRGB(.35 + .3 * night, .42 + .3 * night, .55 + .25 * night);
  }
}
// crateras e queimadas mudam o chão: reenvia as grades para a placa de vídeo
export function refreshGrassGPU() { if (gpuGrass.hTex) { gpuGrass.hTex.needsUpdate = true; gpuGrass.fTex.needsUpdate = true; } }
