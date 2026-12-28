// Luz das magias: um feitiço clareia o chão, a parede, a grama e quem está perto.
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { player } from '../state.js';
// @imports-end
// UMA luz de verdade só (a mesma que já existia; criar outra encareceria todo pixel da cena). Cada explosão, anel e projétil se oferece;
// a luz fica com a soma dos mais fortes perto de você. A grama tem shader próprio e lê os mesmos números (magicU).
const L = new THREE.PointLight('#ffb347', 0, 24, 1.55); L.name = 'luzdemagia'; scene.add(L);
export const magicU = { p: { value: new THREE.Vector4(0, -999, 0, 1) }, c: { value: new THREE.Color(0, 0, 0) } };
const pulses = [], _c = new THREE.Color(), _p = new THREE.Vector3(), _sum = new THREE.Color();
/** color: [r,g,b] (pode passar de 1), '#hex' ou THREE.Color. */
export function magicPulse(p, color, life = .5, power = 1) {
  if (!Number.isFinite(p?.x + p?.y + p?.z)) return; // posição inválida viraria tela preta: a luz contamina todos os pixels
  if (Array.isArray(color)) _c.setRGB(...color); else _c.set(color); const m = Math.max(_c.r, _c.g, _c.b, .001); _c.multiplyScalar(1 / m);
  if (pulses.length > 14) pulses.shift(); pulses.push({ x: p.x, y: p.y + 1, z: p.z, r: _c.r, g: _c.g, b: _c.b, t: life, d: life, w: power });
}
export function tickMagicLight(dt, shots) {
  let W = 0; _p.set(0, 0, 0); _sum.setRGB(0, 0, 0);
  const take = (x, y, z, r, g, b, w) => { const d = Math.hypot(x - player.x, z - player.z); w *= 1 / (1 + d * d * .006); if (!(w >= .01) || !Number.isFinite(x + y + z + r + g + b)) return; W += w; _p.x += x * w; _p.y += y * w; _p.z += z * w; _sum.r += r * w; _sum.g += g * w; _sum.b += b * w; };
  for (let i = pulses.length - 1; i >= 0; i--) { const q = pulses[i]; if ((q.t -= dt) <= 0) { pulses.splice(i, 1); continue; } const k = q.t / q.d; take(q.x, q.y, q.z, q.r, q.g, q.b, q.w * k * k); }
  if (shots) for (const s of shots) if (s.pos) { _c.set(s.color || '#ffffff'); take(s.pos.x, s.pos.y, s.pos.z, _c.r, _c.g, _c.b, s.arrow ? .22 : .55); }
  if (W < .01) { L.intensity = 0; magicU.c.value.setRGB(0, 0, 0); return; }
  const k = Math.min(1.7, W); L.position.copy(_p.multiplyScalar(1 / W)); L.color.copy(_sum.multiplyScalar(1 / W)); L.position.y += 1.6; L.intensity = 13 * k; magicU.p.value.set(L.position.x, L.position.y, L.position.z, 6 + 5 * k); magicU.c.value.copy(L.color).multiplyScalar(.95 * k);
}
