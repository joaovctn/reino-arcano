// Visual Cinematográfico estilo Small Magic (v34.0):
// @imports-begin
import * as THREE from 'three';
import { camera, grade, scene } from '../core/engine.js';
import { groundY } from '../world/buildings.js';
import { aimRuneFor, stepFov } from './cinema34calc.js';
import { S, player } from '../state.js';
import { mount } from '../world/mount.js';
import { aimPoint } from '../aim.js';
import { center, selected, spellCharge } from '../magic/spells.js';
import { glow, smk } from './particles.js';
import { rand, rv } from '../core/math.js';
import { prune } from '../core/util.js';
import { meta } from '../meta/talents.js';
import { aether } from './aether.js';
// @imports-end
// #2 Lente gravitacional da Singularidade (curva a imagem ao redor do buraco negro)
// #6 Círculo rúnico brilhante girando na mira no chão
// #7 Crateras fumegantes vivas (que somem no Voltar no Tempo)
// #8 Zoom dinâmico da câmera (FOV punch) + linhas de velocidade anime
// #9 Fendas incandescentes do Corte Dimensional no chão

const _proj = new THREE.Vector3();

// ---------- #8 FOV Punch + Linhas de Velocidade ----------
const camFx = { fov: 70, target: 70, speedLines: 0 };
export function triggerFovPunch(delta = 6, lines = 0.55) {
  camFx.target = Math.min(82, Math.max(62, 70 + delta));
  camFx.speedLines = Math.max(camFx.speedLines, lines);
}

// ---------- #2 Lente Gravitacional (Einstein Ring) ----------
const lensState = { active: false, pos: new THREE.Vector3(), radius: 0.16, strength: 0 };
export function setGravityLens(worldPos, radius = 0.18, strength = 0.9) {
  if (!worldPos || strength <= 0.01) { lensState.active = false; return; }
  lensState.active = true;
  lensState.pos.copy(worldPos);
  lensState.radius = radius;
  lensState.strength = strength;
}

// ---------- #6 Círculo Rúnico Girando na Mira ----------
const aimRune = new THREE.Group();
const runeOuterMat = aether(new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 1), transparent: true, opacity: 0.8, side: THREE.DoubleSide }), { soft: 0, scale: 3 }); // era uma faixa creme lisa em volta da mira
const runeInnerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.5), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const rOut = new THREE.Mesh(new THREE.RingGeometry(0.955, 1.0, 72).rotateX(-Math.PI / 2), runeOuterMat);
const rIn = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.62, 6).rotateX(-Math.PI / 2), runeInnerMat);
aimRune.add(rOut, rIn);
aimRune.visible = false;
scene.add(aimRune);

// ---------- #7 Crateras Fumegantes Vivas ----------
const smokingCraters = []; // { x, y, z, r, life, tick }
export function registerSmokingCrater(x, z, r = 10, dur = 20) {
  smokingCraters.push({ x, y: groundY(x, z), z, r, life: dur, tick: 0 });
  if (smokingCraters.length > 10) smokingCraters.shift();
}
export function clearSmokingCraters() {
  smokingCraters.length = 0;
}

// ---------- #9 Fendas Incandescentes do Corte Dimensional ----------
const fissures = [];
export function clearFissures() {
  for (const f of fissures) { scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mat.dispose(); }
  fissures.length = 0;
}
export function spawnSlashFissure(marks) {
  if (!marks || marks.length < 2) return;
  const first = marks[0], last = marks[marks.length - 1];
  const dx = last.x - first.x, dz = last.z - first.z;
  const len = Math.hypot(dx, dz);
  if (len < 1.5) return;
  const mx = (first.x + last.x) * 0.5, mz = (first.z + last.z) * 0.5;
  const my = groundY(mx, mz) + 0.14;
  const mat = aether(new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.2, 5.5), transparent: true, opacity: 0.95, side: THREE.DoubleSide }), { soft: 0 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, len), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = -Math.atan2(dx, dz);
  mesh.position.set(mx, my, mz);
  scene.add(mesh);
  fissures.push({ mesh, mat, life: 3.4, max: 3.4 });
}

export function updateCinema34(dt) {
  // #8 FOV Punch + Speed Lines
  const st = stepFov(camFx.fov, camFx.target, 70, dt);
  camFx.fov = st.fov; camFx.target = st.target;
  if (Math.abs(camera.fov - camFx.fov) > 0.05) {
    camera.fov = camFx.fov;
    camera.updateProjectionMatrix();
  }
  camFx.speedLines = Math.max(0, camFx.speedLines - dt * 1.9);
  if (grade?.uniforms?.speedLines) grade.uniforms.speedLines.value = camFx.speedLines;

  // #2 Lente Gravitacional
  if (grade?.uniforms?.lens) {
    if (lensState.active) {
      _proj.copy(lensState.pos).project(camera);
      const inFront = _proj.z < 1;
      grade.uniforms.lens.value.set(_proj.x * 0.5 + 0.5, _proj.y * 0.5 + 0.5, lensState.radius, inFront ? lensState.strength : 0);
      lensState.active = false; // reset a cada quadro; Singularidade ativa renova
    } else {
      grade.uniforms.lens.value.w = 0;
    }
  }

  // #6 Círculo Rúnico na Mira (estritamente apenas no Mago Arcano)
  const clsId = meta.heroClass || 'mage';
  const showRune = S.playing && !S.paused && !S.dungeon && !S.ar && !mount.on && !S.intro && clsId === 'mage' && !!spellCharge.state.id; // só enquanto carrega uma magia: aceso o tempo todo, virava enfeite no meio da luta
  if (showRune) {
    const pt = aimPoint(center());
    if (pt && Math.hypot(pt.x - player.x, pt.z - player.z) < 95) {
      const style = aimRuneFor(selected.id);
      aimRune.visible = true;
      aimRune.position.set(pt.x, groundY(pt.x, pt.z) + 0.12, pt.z);
      aimRune.scale.setScalar(style.radius * 0.55);
      rOut.rotation.y += dt * 0.9; // a geometria já está deitada: girar no eixo z punha o círculo em pé, como um arco gigante
      rIn.rotation.y -= dt * 1.5;
      runeOuterMat.color.setRGB(...style.color);
      runeInnerMat.color.setRGB(style.color[0] * 1.1, style.color[1] * 1.1, style.color[2] * 1.1);
    } else {
      aimRune.visible = false;
    }
  } else {
    aimRune.visible = false;
  }

  // #7 Crateras Fumegantes Vivas
  for (const c of smokingCraters) {
    c.life -= dt;
    c.tick -= dt;
    if (c.tick <= 0 && c.life > 0) {
      c.tick = 0.22;
      const a = Math.random() * 6.28, d = Math.random() * c.r * 0.75;
      const sx = c.x + Math.cos(a) * d, sz = c.z + Math.sin(a) * d;
      smk.add(sx, c.y + 0.4, sz, rv(0.7), rand(1.6, 3.4), rv(0.7), rand(1.4, 2.8), 1.8, 4.2, [0.14, 0.13, 0.14], [0.08, 0.08, 0.09], 0.5, 0.35, 0);
      if (Math.random() < 0.55) {
        glow.add(sx, c.y + 0.3, sz, rv(1.2), rand(2.5, 6), rv(1.2), rand(0.18, 0.36), 0.9, 0.05, [4.2, 1.6, 0.3], [1.4, 0.3, 0.1], 1, 0.2, 0);
      }
    }
  }
  prune(smokingCraters, c => c.life > 0);

  // #9 Fendas Incandescentes
  for (const f of fissures) {
    f.life -= dt;
    const k = Math.max(0, f.life / f.max);
    f.mat.opacity = k * 0.92;
    f.mesh.scale.x = 0.4 + k * 0.8;
    if (f.life <= 0) { scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mat.dispose(); }
  }
  prune(fissures, f => f.life > 0);
}
