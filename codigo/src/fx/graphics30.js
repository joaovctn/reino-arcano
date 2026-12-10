// 10 Melhorias Gráficas (v30.0):
// @imports-begin
import * as THREE from 'three';
import { bloom, camera, grade, scene, sunDir } from '../core/engine.js';
import { S, player } from '../state.js';
import { cloudShadowAlpha, flowerPalette, godRayStrength, postFxPreset } from './graphics30calc.js';
import { flagAt } from '../world/terrain.js';
import { F_BUILD, F_BURN, F_ROAD, F_WATER, WATER } from '../world/mapdata.js';
import { groundY } from '../world/buildings.js';
import { glow } from './particles.js';
import { rand, rv } from '../core/math.js';
import { weather } from '../core/weather.js';
import { day } from '../core/daynight.js';
import { windField } from './physics.js';
import { selected } from '../magic/spells.js';
import { mount } from '../world/mount.js';
import { settings } from '../core/settings.js';
// @imports-end
// #1 Raios de sol volumétricos (God Rays)
// #2 Contorno estilo anime/Zelda (Outline seletivo)
// #4 Nuvens 3D volumétricas e sombras de nuvem no chão
// #5 Distorção de calor nas magias (heat wave no pós-processamento)
// #6 Flores silvestres + pétalas/sementes flutuando
// #7 Helper de Normal Map procedural (usado em core/materials.js)
// #9 Rastros de luz (Trails) no cajado, asas do dragão e projéteis
// #10 Pós-processamento cinematográfico configurável

const _v = new THREE.Vector3(), _proj = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3();

// ---------- #2 Contorno seletivo estilo Zelda/anime (inverted hull) ----------
const outlineMat = new THREE.MeshBasicMaterial({ color: '#1b1626', side: THREE.BackSide, fog: true });
export function addOutline(group, scale = 1.045) {
  if (!group || group.userData.outlined) return;
  group.userData.outlined = true;
  const meshes = [];
  group.traverse(o => {
    if (o.isMesh && o.geometry && !o.userData.noOutline && o.material && !o.material.transparent && !o.material.wireframe) meshes.push(o);
  });
  for (const m of meshes) {
    const o = new THREE.Mesh(m.geometry, outlineMat);
    o.scale.setScalar(scale);
    o.userData.noOutline = true;
    o.castShadow = false;
    o.receiveShadow = false;
    m.add(o);
  }
}

// ---------- #1 Raios de sol volumétricos (God Rays) ----------
const godRays = new THREE.Group();
const rayMat = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color('#ffe4a8') }, opacity: { value: 0 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 color; uniform float opacity; varying vec2 vUv;
    void main(){
      float edge = smoothstep(0.0, 0.45, vUv.x) * (1.0 - smoothstep(0.55, 1.0, vUv.x));
      float len = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
      gl_FragColor = vec4(color * edge * len * opacity, 1.0);
    }`
});
for (let i = 0; i < 6; i++) {
  const w = 18 + (i % 3) * 8, h = 110 + (i % 2) * 35;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rayMat);
  m.position.set((i - 2.5) * 16, 18 + (i % 3) * 6, (i % 2 ? -12 : 12));
  m.rotation.z = -0.32 + (i - 2.5) * 0.04;
  godRays.add(m);
}
godRays.visible = false;
scene.add(godRays);

// ---------- #4 Nuvens 3D volumétricas + sombras no chão ----------
const clouds = [];
const cloudGroup = new THREE.Group();
let cloudsBuilt = false;
function buildClouds() {
  cloudsBuilt = true;
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  // nuvem estilizada: topo claro e base azul-lavanda suave (sem pesar na GPU)
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#6a84b0', emissiveIntensity: 0.22, fog: true });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const puffs = 4 + (i % 4);
    for (let k = 0; k < puffs; k++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const s = 12 + ((i * 7 + k * 5) % 14);
      m.scale.set(s * 1.45, s * 0.58, s * 1.15);
      m.position.set((k - (puffs - 1) / 2) * 15, (k % 2) * 4.5, ((k * 3) % 5 - 2) * 5);
      g.add(m);
    }
    const ang = (i / 16) * Math.PI * 2;
    const rad = 160 + (i % 4) * 130;
    g.position.set(Math.cos(ang) * rad, 145 + (i % 3) * 28, Math.sin(ang) * rad);
    g.userData.speed = 3.2 + (i % 5) * 0.9;
    cloudGroup.add(g);
    clouds.push(g);
  }
  scene.add(cloudGroup);
}

const cloudShadowMat = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, alpha: { value: 0 }, offset: { value: new THREE.Vector2() } },
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }',
  fragmentShader: `uniform float time, alpha; uniform vec2 offset; varying vec2 vW;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vW * 0.0085 + vec2(time * 0.018, time * 0.007);
      float c = n(p) * 0.65 + n(p * 2.1 + 3.7) * 0.35;
      float s = smoothstep(0.56, 0.80, c);
      float edge = 1.0 - smoothstep(120.0, 175.0, length(vW - offset));
      gl_FragColor = vec4(0.06, 0.10, 0.20, s * edge * alpha);
    }`
});
const cloudShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 360).rotateX(-Math.PI / 2), cloudShadowMat);
cloudShadowMesh.renderOrder = -2;
cloudShadowMesh.visible = false;
scene.add(cloudShadowMesh);

// ---------- #5 Distorção de calor nas magias ----------
const heatState = { pos: new THREE.Vector3(), radius: 0.18, strength: 0 };
export function pulseHeatWave(worldPos, radius = 0.22, strength = 0.9) {
  if (!worldPos) return;
  heatState.pos.copy(worldPos);
  heatState.radius = radius;
  heatState.strength = Math.max(heatState.strength, strength);
}

// ---------- #6 Flores silvestres + pétalas flutuando ----------
const FLOWER_COUNT = 220;
const flowerGeo = new THREE.CircleGeometry(0.16, 5).rotateX(-Math.PI / 2);
const flowerMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true });
const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
flowerMesh.frustumCulled = false;
flowerMesh.count = 0;
scene.add(flowerMesh);
let lastFlowerX = 1e9, lastFlowerZ = 1e9;
const _fCol = new THREE.Color();

function scatterFlowers(cx, cz) {
  lastFlowerX = cx; lastFlowerZ = cz;
  if (S.dungeon || S.ar) { flowerMesh.count = 0; return; }
  const pal = flowerPalette(0);
  let n = 0;
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const a = (i * 2.39996) + (cx + cz) * 0.01;
    const r = 4 + Math.sqrt(i / FLOWER_COUNT) * 38;
    const fx = Math.round((cx + Math.cos(a) * r) * 2) / 2;
    const fz = Math.round((cz + Math.sin(a) * r) * 2) / 2;
    const fl = flagAt(fx, fz);
    if (fl & (F_WATER | F_ROAD | F_BUILD | F_BURN)) continue;
    const fy = groundY(fx, fz) + 0.14;
    if (fy < WATER + 0.2) continue;
    _q.setFromEuler(new THREE.Euler(Math.sin(fx) * 0.2, fx * 1.7 + fz, Math.cos(fz) * 0.2));
    _sc.setScalar(0.75 + ((i * 13) % 10) * 0.06);
    _m4.compose(_v.set(fx, fy, fz), _q, _sc);
    flowerMesh.setMatrixAt(n, _m4);
    _fCol.set(pal[i % pal.length]);
    flowerMesh.setColorAt(n, _fCol);
    n++;
  }
  flowerMesh.count = n;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
}
export function refreshFlowers() { if (flowerMesh) scatterFlowers(player.x, player.z); }

// ---------- #9 Rastros de luz (Trails) no cajado, asas e projéteis ----------
const SPELL_TRAIL_COL = {
  meteor: [3.4, 1.3, 0.3], fire: [3.4, 1.2, 0.25],
  storm: [1.4, 2.2, 4.0], bolt: [1.4, 2.2, 4.0],
  ice: [1.2, 3.0, 4.2], wave: [1.5, 2.8, 3.8],
  slash: [2.8, 1.2, 3.8], roots: [1.0, 3.2, 1.2],
  heal: [1.2, 3.6, 2.0], quake: [2.6, 1.8, 0.8],
  dragon: [3.5, 1.6, 0.4]
};
export function emitTrail(pos, kind = 'meteor', size = 0.28) {
  const c = SPELL_TRAIL_COL[kind] || [2.2, 2.4, 3.6];
  glow.add(pos.x, pos.y, pos.z, rv(0.4), rand(0.1, 0.6), rv(0.4), size, 0.28, 0.04, c, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 0.9, 0.1, 0);
}

let petalT = 0;
let cloudTime = 0;

export function updateGraphics30(dt) {
  if (!cloudsBuilt) buildClouds();
  cloudTime += dt;
  const rain = weather.k?.rain || 0;
  const elev = sunDir.y;
  const dusk = Math.max(0, 1 - Math.abs(elev - 0.18) / 0.22) * day.k;

  // #1 God Rays
  camera.getWorldDirection(_v);
  const gr = godRayStrength(elev, _v.dot(sunDir), rain);
  godRays.visible = !S.dungeon && !S.ar && gr > 0.02;
  if (godRays.visible) {
    rayMat.uniforms.opacity.value = gr * 0.26;
    rayMat.uniforms.color.value.set(dusk > 0.3 ? '#ffb86b' : '#fff0c2');
    godRays.position.copy(camera.position).addScaledVector(sunDir, 90);
    godRays.lookAt(camera.position);
  }

  // #4 Nuvens 3D + sombras no chão
  cloudGroup.visible = !S.dungeon && !S.ar;
  if (cloudGroup.visible) {
    for (const c of clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x - player.x > 620) c.position.x -= 1240;
      if (c.position.x - player.x < -620) c.position.x += 1240;
      if (c.position.z - player.z > 620) c.position.z -= 1240;
      if (c.position.z - player.z < -620) c.position.z += 1240;
    }
  }
  const cAlpha = cloudShadowAlpha(day.k, rain);
  cloudShadowMesh.visible = !S.dungeon && !S.ar && cAlpha > 0.01;
  if (cloudShadowMesh.visible) {
    cloudShadowMat.uniforms.time.value = cloudTime;
    cloudShadowMat.uniforms.alpha.value = cAlpha;
    cloudShadowMat.uniforms.offset.value.set(player.x, player.z);
    cloudShadowMesh.position.set(player.x, groundY(player.x, player.z) + 0.16, player.z);
  }

  // #5 Distorção de calor (projeta ponto 3D -> UV da tela para o GradeShader)
  if (heatState.strength > 0.01 && grade?.uniforms?.heat) {
    heatState.strength = Math.max(0, heatState.strength - dt * 1.15);
    _proj.copy(heatState.pos).project(camera);
    const inFront = _proj.z < 1;
    grade.uniforms.heat.value.set(_proj.x * 0.5 + 0.5, _proj.y * 0.5 + 0.5, heatState.radius, inFront ? heatState.strength : 0);
  } else if (grade?.uniforms?.heat) {
    grade.uniforms.heat.value.w = 0;
  }

  // #6 Flores silvestres + pétalas flutuantes
  if (Math.hypot(player.x - lastFlowerX, player.z - lastFlowerZ) > 14) scatterFlowers(player.x, player.z);
  if (!S.dungeon && !S.ar && day.k > 0.25 && rain < 0.4 && (petalT -= dt) <= 0) {
    petalT = 0.26;
    const px = player.x + rv(14), pz = player.z + rv(14);
    const py = groundY(px, pz) + rand(1.0, 4.5);
    const wf = windField; // windField é um objeto com o vento atual (fx/physics.js), não uma função
    glow.add(px, py, pz, wf.x * 0.5 + rv(0.5), rand(-0.2, 0.35), wf.z * 0.5 + rv(0.5), rand(0.10, 0.18), rand(2.2, 3.8), 0.15, [1.0, 0.96, 0.85], [0.95, 0.85, 0.95], 0.65, 0.15, 0);
  }

  // #9 Rastros de luz do cajado ao lançar magia e das asas do dragão ao voar
  if (S.playing && player.castT > 0.05) {
    const a = player.yaw;
    _v.set(player.x - Math.sin(a) * 0.9 + Math.cos(a) * 0.55, groundY(player.x, player.z) + player.jump + 1.85, player.z - Math.cos(a) * 0.9 - Math.sin(a) * 0.55);
    emitTrail(_v, selected.id || 'meteor', 0.24);
  }
  if (S.playing && mount.on && mount.mesh) {
    const a = player.yaw;
    for (const s of [-1, 1]) {
      _v.set(player.x + Math.cos(a) * 4.2 * s, groundY(player.x, player.z) + player.jump + 2.2, player.z - Math.sin(a) * 4.2 * s);
      emitTrail(_v, 'dragon', 0.22);
    }
  }

  // #10 Pós-processamento cinematográfico configurável
  const pf = postFxPreset(settings.postfx || 'cinema', day.k, rain, dusk);
  if (grade?.uniforms) {
    grade.uniforms.contrast.value = pf.contrast;
    grade.uniforms.saturation.value = pf.saturation;
    grade.uniforms.vig.value = pf.vig;
    grade.uniforms.grain.value = pf.grain;
  }
  if (bloom) {
    bloom.strength = pf.bloomStr;
    bloom.threshold = pf.bloomThr;
  }
}
