// Monstro no escuro: um fio de luar na borda do corpo e um brilho leve por dentro, só de noite. Nada muda de dia.
// @imports-begin
import * as THREE from 'three';
import { S } from '../state.js';
import { day } from '../core/daynight.js';
// @imports-end
const nightU = { value: 0 }, colU = { value: new THREE.Color(.42, .56, .95) }, done = new WeakSet(), base = THREE.Material.prototype.customProgramCacheKey;
function patch(m) {
  if (done.has(m) || !m.isMeshStandardMaterial && !m.isMeshPhongMaterial && !m.isMeshLambertMaterial) return; done.add(m); const prev = m.onBeforeCompile, own = m.customProgramCacheKey, was = own === base ? String(prev) : own.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r); sh.uniforms.uNightK = nightU; sh.uniforms.uNightC = colU;
    sh.fragmentShader = 'uniform float uNightK; uniform vec3 uNightC;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      if (uNightK > .01) { float nr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight += uNightC * uNightK * (pow(nr, 2.6) * .85 + diffuseColor.rgb * .16); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => was + '|luar'; m.needsUpdate = true;
}
/** Marca os materiais do corpo. O modelo 3D chega depois do monstro, então quem chama repete de tempos em tempos. */
export function moonlit(g) { g.traverse(o => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.transparent) patch(m); }); }
export function tickMoon(dt) { const k = S.dungeon ? .55 : Math.max(0, Math.min(1, (day.night - .25) / .5)); nightU.value += (k - nightU.value) * Math.min(1, dt * 1.5); }
