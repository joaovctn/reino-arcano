// Voltar no Tempo (Rewind / Reconstrução Temporal — v33.0)
// @imports-begin
import { S, player } from '../state.js';
import { clearCarvedBackup, hasCarvedTerrain, healTerrain } from '../world/terrain.js';
import { fallers, pieces } from '../fx/destruction.js';
import { banner } from '../ui/hud.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { sound } from '../core/audio.js';
import { rewindProgress } from './rewind33calc.js';
import { grade } from '../core/engine.js';
import { removeBody } from '../fx/physics.js';
import { restoreThing } from '../world/things.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { refreshGrassGPU } from '../world/grassgpu.js';
import { clearSmokingCraters, triggerFovPunch } from '../fx/cinema34.js';
// @imports-end
// Depois de destruir árvores, casas e abrir crateras com Meteoro/Supernova/Singularidade/Corte,
// acionar Voltar no Tempo rebobina tudo de trás pra frente:
//   • árvores tombadas levantam em marcha à ré
//   • pedaços cortados voam de volta para o centro
//   • construções e árvores destruídas se remontam com faíscas azul-douradas
//   • crateras no terreno se fecham e a grama volta a crescer

const MAX_HISTORY = 140;
const destroyedLog = []; // { t, at }
export const rewindState = { active: false, t: 0, dur: 1.8, restored: 0 };

export function recordDestroyedThing(t) {
  if (!t || t.kind === 'hill') return;
  destroyedLog.push({ t, at: performance.now() });
  if (destroyedLog.length > MAX_HISTORY) destroyedLog.shift();
}

export function triggerRewind() {
  if (!S.playing || S.paused || rewindState.active) return false;
  if (!destroyedLog.length && !hasCarvedTerrain() && !fallers.length && !pieces.length) {
    banner('⏳ Nada destruído para rebobinar ainda!', 1.8);
    return false;
  }
  rewindState.active = true;
  rewindState.t = 0;
  rewindState.restored = 0;
  clearSmokingCraters();
  triggerFovPunch(-5, .75);
  // anel temporal contraindo para dentro + flash azul-dourado
  const p = V(player.x, groundY(player.x, player.z) + .4, player.z);
  shockRing(p, [1.2, 3.6, 5.5], 45, 2, 1.4, .45);
  shockRing(p, [4.5, 3.2, 1.0], 30, 1, 1.2, .35);
  S.shake = Math.max(S.shake, .7);
  S.screenFlash = Math.max(S.screenFlash, .35);
  sound.wave?.();
  sound.perk?.();
  banner('⏳ Voltando no tempo... reconstruindo o mundo!', 2.4);
  return true;
}

export function updateRewind(dt) {
  if (!rewindState.active) return;
  rewindState.t += dt;
  const k = rewindProgress(rewindState.t, rewindState.dur);

  // efeito visual temporal na câmera (azulado suave enquanto rebobina)
  if (grade?.uniforms?.still) {
    grade.uniforms.still.value = Math.max(grade.uniforms.still.value, Math.sin(k * Math.PI) * 0.72);
  }

  // 1) Árvores tombadas levantam em marcha à ré!
  for (const f of fallers) {
    f.landed = false;
    f.angle = Math.max(0, f.angle - dt * 2.2);
    f.g.quaternion.setFromAxisAngle(f.axis, f.angle).multiply(f.q0);
    if (f.angle <= 0.02) f.life = 0; // quando ficar em pé, a árvore original assume
  }

  // 2) Pedaços cortados voam de volta para a origem
  for (const q of pieces) {
    if (!q.fixed && q.b && !q.b.gone) {
      removeBody(q.b); q.b = null;
    }
    if (!q.fixed) {
      q.pivot.position.y += dt * 3;
      q.pivot.rotation.x *= Math.max(0, 1 - dt * 4);
      q.pivot.rotation.z *= Math.max(0, 1 - dt * 4);
    }
  }

  // 3) Terreno (crateras) se fecha gradualmente
  healTerrain(k);

  // 4) Reconstrói árvores e construções destruídas ao longo da onda
  const targetCount = Math.ceil(destroyedLog.length * k);
  while (rewindState.restored < targetCount && destroyedLog.length > 0) {
    const entry = destroyedLog.pop();
    rewindState.restored++;
    if (entry?.t && restoreThing(entry.t)) {
      const pos = entry.t.pos;
      for (let i = 0; i < 8; i++) {
        glow.add(pos.x + rv(2), pos.y + rand(.5, 4), pos.z + rv(2), rv(1.5), rand(2, 6), rv(1.5), rand(.3, .7), .6, .08, [1.4, 3.4, 5.2], [4.0, 3.0, 1.0], 1, .3, 0);
      }
    }
  }

  if (rewindState.t >= rewindState.dur) {
    rewindState.active = false;
    healTerrain(1);
    clearCarvedBackup();
    refreshGrassGPU();
    // limpa os pedaços soltos que já foram remontados
    for (const q of pieces) q.life = Math.min(q.life, 0.01);
    for (const f of fallers) f.life = Math.min(f.life, 0.01);
    if (grade?.uniforms?.still) grade.uniforms.still.value = 0;
    banner('✨ Tempo restaurado!', 1.8);
  }
}
