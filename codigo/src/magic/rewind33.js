// Voltar no Tempo (Rewind / Reconstrução Temporal — v33.0)
// @imports-begin
import { S, player } from '../state.js';
import { clearCarvedBackup, hasCarvedTerrain, healTerrain } from '../world/terrain.js';
import { emitters, fallers, meteors, pieces } from '../fx/destruction.js';
import { banner } from '../ui/hud.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { sound } from '../core/audio.js';
import { rewindProgress } from './rewind33calc.js';
import { grade, scene } from '../core/engine.js';
import { removeBody } from '../fx/physics.js';
import { restoreThing } from '../world/things.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { refreshGrassGPU } from '../world/grassgpu.js';
import { clearFissures, clearSmokingCraters, triggerFovPunch } from '../fx/cinema34.js';
import { rewindRubble, rubble } from '../fx/rubble.js';
import { clearDecals, clearFires } from '../world/extras.js';
import { oldPower, tornados } from './spells.js';
import { live } from './alts.js';
import { hasStarAsteroids } from '../world/grand35.js';
import { refreshFlowers } from '../fx/graphics30.js';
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
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  if (!S.playing || S.paused || rewindState.active) return false;
  if (!destroyedLog.length && !hasCarvedTerrain() && !fallers.length && !pieces.length && !rubble.length && !emitters.length && !meteors.length && !hasStarAsteroids()) {
    banner('⏳ Nada destruído para rebobinar ainda!', 1.8);
    return false;
  }
  rewindState.active = true;
  rewindState.t = 0;
  rewindState.restored = 0;
  clearSmokingCraters();
  clearFires();
  clearDecals();
  clearFissures();
  emitters.length = 0;
  triggerFovPunch(-6, .85);
  // anel temporal contraindo para dentro + flash azul-dourado
  const p = V(player.x, groundY(player.x, player.z) + .4, player.z);
  shockRing(p, [1.2, 3.8, 5.8], 55, 2, 1.5, .45);
  shockRing(p, [4.8, 3.4, 1.0], 36, 1, 1.3, .35);
  S.shake = Math.max(S.shake, .75);
  S.screenFlash = Math.max(S.screenFlash, .4);
  sound.wave?.();
  sound.perk?.();
  banner('⏳ Voltando no tempo... rebobinando toda a destruição!', 2.5);
  return true;
}

export function updateRewind(dt) {
  if (!rewindState.active) return;
  rewindState.t += dt;
  const k = rewindProgress(rewindState.t, rewindState.dur);

  // efeito visual temporal na câmera (azulado cinematográfico enquanto rebobina)
  if (grade?.uniforms?.still) {
    grade.uniforms.still.value = Math.max(grade.uniforms.still.value, Math.sin(k * Math.PI) * 0.78);
  }

  // 1) Escombros no chão voam de volta em marcha à ré para onde quebraram!
  rewindRubble(dt, false);

  // 2) Meteoros / Asteroides no ar voltam subindo para o céu!
  for (const m of meteors) {
    if (m.rock && m.v) {
      m.rock.position.addScaledVector(m.v, -dt * 2.8);
      m.rock.scale.multiplyScalar(Math.max(0.85, 1 - dt * 0.8));
    }
  }
  // 3) Tornados e Singularidades ativos encolhem em reverso
  for (const t of tornados) t.life = Math.min(t.life, 0.05);
  for (const h of live.holes) { h.life = Math.min(h.life, 0.05); }

  // 4) Árvores tombadas levantam em marcha à ré!
  for (const f of fallers) {
    f.landed = false;
    f.angle = Math.max(0, f.angle - dt * 2.6);
    f.g.quaternion.setFromAxisAngle(f.axis, f.angle).multiply(f.q0);
    if (f.angle <= 0.02) f.life = 0;
  }

  // 5) Pedaços cortados voam de volta diretamente para a posição original (origPos)
  for (const q of pieces) {
    if (!q.fixed && q.b && !q.b.gone) {
      removeBody(q.b); q.b = null;
    }
    if (!q.fixed) {
      if (q.origPos) q.pivot.position.lerp(q.origPos, Math.min(1, dt * 5.0));
      q.pivot.rotation.x *= Math.max(0, 1 - dt * 5.5);
      q.pivot.rotation.y *= Math.max(0, 1 - dt * 5.5);
      q.pivot.rotation.z *= Math.max(0, 1 - dt * 5.5);
    }
  }

  // 6) Terreno (crateras) se fecha gradualmente e apaga marcas de queimado
  healTerrain(k);

  // 7) Reconstrói árvores e construções destruídas ao longo da onda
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
    rewindRubble(dt, true);
    clearFires(); clearDecals(); clearFissures(); clearSmokingCraters();
    emitters.length = 0;
    for (const m of meteors) { if (m.rock) scene.remove(m.rock); if (m.tail) scene.remove(m.tail); }
    meteors.length = 0;
    healTerrain(1);
    clearCarvedBackup();
    refreshGrassGPU();
    refreshFlowers();
    for (const q of pieces) q.life = Math.min(q.life, 0.01);
    for (const f of fallers) f.life = Math.min(f.life, 0.01);
    if (grade?.uniforms?.still) grade.uniforms.still.value = 0;
    banner('✨ Tempo 100% restaurado!', 2);
  }
}
