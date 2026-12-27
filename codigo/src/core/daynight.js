// Ciclo de dia e noite: posição do sol, cor do céu e da névoa, estrelas e luzes acesas à noite.
// @imports-begin
import { cloudU, fogSun, zeldaStyle } from './engine.js';
import { settings } from './settings.js';
import { online } from '../online/state.js';
import { weather } from './weather.js';
import { nightU } from './assets3d.js';
// @imports-end
import * as THREE from 'three';
import { Q } from '../config.js';
import { S, player } from '../state.js';
import { clamp, lerp, smooth } from './math.js';
import { dayFactor, duskFactor, exposureFor, fogDensityFor, fogSunAmount, sunIntensity, tintFor } from './daylight.js';
import { scene, sky, sun, sunDir, ambient, renderer, grade, updateEnvironment } from './engine.js';
import { M } from './materials.js';

const DAY_SECONDS = 480; // um dia inteiro em 8 minutos
export const day = { t: .3, night: 0, k: 1 };
let envTimer = 0, lastK = -1;
const fogDay = new THREE.Color('#b3cde6'), fogDusk = new THREE.Color('#d6a07c'), fogNight = new THREE.Color('#1c2a44');
const fogAdv = new THREE.Color(), fogAdvDay = new THREE.Color('#a8cdf0');
const sunWarm = new THREE.Color('#ffb070'), sunWhite = new THREE.Color('#fff1dc'), moon = new THREE.Color('#b8d0ff');

// estrelas: pontos fixos numa esfera enorme, que aparecem quando escurece
const starGeo = new THREE.BufferGeometry(), sp = [];
for (let i = 0; i < 1600; i++) {
  const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
  if (u < .05) continue;
  sp.push(Math.cos(a) * r * 2600, u * 2600, Math.sin(a) * r * 2600);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false });
// estrela redonda, cada uma com seu tamanho e um piscar próprio (o ponto cru da placa de vídeo é um quadrado)
const starU = { value: 0 };
starMat.onBeforeCompile = sh => {
  sh.uniforms.st = starU;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float st; varying float vTw;')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nfloat sh0 = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_PointSize *= .7 + sh0 * sh0 * 1.5; vTw = .55 + .45 * sh0 + .25 * sin(st * (1.0 + sh0 * 2.0) + sh0 * 40.0);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTw;')
    .replace('#include <opaque_fragment>', 'diffuseColor.a *= (1.0 - smoothstep(.12, .5, length(gl_PointCoord - .5))) * min(1.0, vTw);\n#include <opaque_fragment>');
};
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

export function updateDayNight(dt) {
  if (day.force != null) day.t = day.force; // abertura cinematográfica fixa a hora (ui/intro.js)
  else if (S.dayCycle && online.on) day.t = Date.now() / 1000 % DAY_SECONDS / DAY_SECONDS; // no mundo online todos veem a mesma hora
  else if (S.dayCycle) day.t = (day.t + dt / DAY_SECONDS) % 1; else day.t = .36;
  const elev = Math.sin((day.t - .25) * Math.PI * 2);           // -1 meia-noite, 1 meio-dia
  const angle = elev * THREE.MathUtils.degToRad(64);
  const az = day.t * Math.PI * 2 + 1.2;
  sunDir.set(Math.cos(az) * Math.cos(angle), Math.sin(angle), Math.sin(az) * Math.cos(angle)).normalize();
  sky.material.uniforms.sunPosition.value.copy(sunDir);
  const k = dayFactor(elev);                                   // 0 noite, 1 dia
  const dusk = duskFactor(elev, k);                            // amanhecer e entardecer
  day.k = k; day.night = 1 - k;
  // de noite a luz principal vira a lua, do lado oposto (luar azul-prateado jogável estilo Lineage 2)
  const light = elev > -.05 ? sunDir : sunDir.clone().negate();
  sun.userData.dir = light;
  sun.color.copy(sunWhite).lerp(sunWarm, dusk);
  if (elev <= -.05) sun.color.copy(moon);
  sun.intensity = Math.max(sunIntensity(elev), lerp(0, 1.55, day.night));
  ambient.intensity = lerp(.22, 1.05, day.night);
  const fog = scene.fog;
  fog.color.copy(fogNight).lerp(fogDay, k).lerp(fogDusk, dusk * .7);
  fog.density = fogDensityFor(k) * lerp(.72, 1, k);
  const adv = settings.visual === 'aventura';
  zeldaStyle.value = adv ? 1 : 0;
  if (adv) { // visual estilizado opcional
    fog.color.lerp(fogAdv.copy(fogNight).lerp(fogAdvDay, k), .75 * k); fog.density *= .82;
    sun.intensity *= 1.18; sun.color.lerp(sunWarm, .12 * k);
    ambient.color.set('#a8d4ff'); ambient.groundColor.set('#4c6838');
    ambient.intensity = Math.max(ambient.intensity, lerp(1.05, .30, k));
  } else { // iluminação realista adulta (Lineage II / Fantasia Sombria — noite com luar azul legível)
    fog.color.lerp(fogAdv.copy(fogNight).lerp(new THREE.Color('#7f95ab'), k), .55 * k);
    fog.density *= lerp(.88, 1.04, k);
    sun.intensity *= 1.08;
    ambient.color.set(day.night > .35 ? '#abc6f2' : '#9db4cf');
    ambient.groundColor.set(day.night > .35 ? '#5b6d8a' : '#4a4436');
    ambient.intensity = lerp(1.18, 1.35, day.night) + dusk * .25; // de dia a sombra das casas era quase preta: agora ela recebe a luz do céu
  }
  grade.uniforms.style.value = adv ? 1 : 0;
  // brilho da neblina contra o sol: dourado forte no entardecer, suave ao meio-dia, nada de noite
  { const a = fogSunAmount(elev, k, dusk); fogSun.dir.x = sunDir.x; fogSun.dir.y = sunDir.y; fogSun.dir.z = sunDir.z; fogSun.col.x = 1.0 * a; fogSun.col.y = .72 * a; fogSun.col.z = .42 * a; }
  renderer.toneMappingExposure = exposureFor(k) * lerp(1.32, adv ? 1.08 : .96, k);
  // nuvens: brancas de dia, brasa no entardecer, prata azulada de noite; tempo fechado cobre o céu e tira a luz delas
  { const c = weather.k.cloud || 0, g = 1 - c * .45; cloudU.time.value = (performance.now() / 1000) % 40000; cloudU.cover.value = .40 + c * .6; cloudU.night.value = 1 - smooth(0, .35, k);
    cloudU.lit.value.setRGB(lerp(.075, 1.02, k) + dusk * .45, lerp(.10, .98, k) - dusk * .22, lerp(.16, .93, k) - dusk * .48).multiplyScalar(g); cloudU.shade.value.setRGB(lerp(.006, .30, k) + dusk * .10, lerp(.012, .35, k) - dusk * .09, lerp(.030, .43, k) - dusk * .10).multiplyScalar(g); }
  starMat.opacity = clamp(1 - k * 1.6, 0, 1) * (1 - (weather.k.cloud || 0) * .8);
  stars.position.set(player.x, 0, player.z); starU.value = performance.now() / 1000;
  nightU.value = smooth(.35, .8, day.night); M.lantern.emissiveIntensity = lerp(.6, 3.8, day.night);
  M.lit.emissiveIntensity = lerp(.4, 2.6, day.night);
  grade.uniforms.tint.value.set(...tintFor(k, dusk));
  // o ambiente (reflexos e luz indireta) é caro de refazer: só de tempos em tempos
  envTimer -= dt;
  if (envTimer <= 0 || Math.abs(k - lastK) > .2) { envTimer = Q.envEvery; lastK = k; updateEnvironment(); }
}
