// Passos por superfície (item 23): que chão o mago está pisando e quando o passo acontece.
// Puro (só mapdata + matemática), então roda no Node e nos testes. O som vive em
// core/audio.js (sound.step) e o gatilho no laço do jogador (player.js).
import { F_BUILD, F_ROAD, F_WATER, VOLCANO, WATER, heightFn, nearLake } from '../world/mapdata.js';

export const SURFACES = ['grass', 'stone', 'snow', 'wood', 'mud', 'water'];
// ladeira íngreme vira pedra (o shader do chão usa o mesmo corte: normal baixa = rocha)
export function slopeAt(x, z) { const h = heightFn(x, z); return Math.max(Math.abs(heightFn(x + 2, z) - h), Math.abs(heightFn(x, z + 2) - h)) / 2; }
// flag = flagAt(x, z), h = heightAt(x, z), snowK = neve acumulada (snowU.value, 0 a 1)
export function surfaceAt(x, z, flag, h, snowK) {
  if (flag & F_WATER) return 'water'; // água rasa: respingo, não passo
  if (Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < VOLCANO.r) return 'stone'; // Costa Vulcânica: basalto, não neve — o sudoeste é alto e a regra da altitude erraria
  if (flag & F_BUILD) return 'wood'; // dentro de construção: piso de madeira
  if (snowK > .5 || h > 130) return 'snow'; // neve acumulada ou alto da montanha
  if (flag & F_ROAD || slopeAt(x, z) > 1) return 'stone'; // estrada ou ladeira íngreme
  if (nearLake(x, z) > 0 && h < WATER + 2) return 'mud'; // beira do lago
  return 'grass';
}
// passo a cada passada: andando ~2,1 m, correndo ~2,9 m (a passada é maior)
export const strideFor = speed => speed > 7.5 ? 2.9 : 2.1;
export const createStepper = () => ({ acc: 0 });
// devolve true quando completou um passo; parado ou no ar não conta
export function stepTick(st, dt, speed, onGround) {
  if (!onGround || speed < 1) return false;
  st.acc += speed * dt;
  const stride = strideFor(speed);
  if (st.acc >= stride) { st.acc -= stride; return true; }
  return false;
}
