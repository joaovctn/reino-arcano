// Montaria: depois de derrotar o dragão, você pode chamá-lo e voar (botão 🐉 ou tecla F).
// @imports-begin
import * as THREE from 'three';
import { stat, stats2 } from '../meta/stats.js';
import { hasAch } from '../meta/achievements.js';
import { S, mods, player } from '../state.js';
import { banner } from '../ui/hud.js';
import { damageEnemy, dragonModel, enemies, hurtArea } from '../enemies/enemies.js';
import { scene } from '../core/engine.js';
import { dust, fire, glow, smoke } from '../fx/particles.js';
import { V } from '../core/util.js';
import { groundY } from './buildings.js';
import { sound } from '../core/audio.js';
import { flatForward, withKind } from '../magic/spells.js';
import { keys, thirdPersonOn, touch } from '../player.js';
import { clamp, rand, rv } from '../core/math.js';
import { EDGE } from './mapdata.js';
import { dungeon } from './dungeon.js';
import { breathReady, inBreathCone, mountForwardInput, mountWantSpeed } from './mountlogic.js';
import { igniteArea, mark } from './extras.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { onlineBlocks } from '../online/state.js';
// @imports-end
// Olhar para baixo desce, olhar para cima sobe; andar para frente acelera.
// O jogador continua lançando magias lá de cima.
export const mount = { on: false, alt: 0, speed: 0, model: null, landing: false, flap: 0, breathAt: -Infinity };
export const mountUnlocked = () => (stats2.dragons || 0) >= 1 || hasAch('d1');
export function toggleMount() {
  if (onlineBlocks('Voar')) return false;
  if (!S.playing) return;
  if (dungeon.on) { banner('🐉 Não dá para voar dentro da masmorra', 2.5); return; } // Parte B, item 2: teto baixo e saída só pelo portal
  if (!mountUnlocked()) { banner('Derrote o dragão para poder montá-lo 🐉', 2.5); return; }
  if (mount.on) { mount.landing = true; banner('Pousando...', 1.5); return; }
  if (!mount.model) { mount.model = dragonModel(m => m.clone()); mount.model.g.scale.setScalar(.85); scene.add(mount.model.g); attachGlbToGroup(mount.model.g, 'mount_dragon', { targetHeight: 4.8 }); }
  mount.model.g.visible = true; mount.on = true; mount.landing = false; mount.alt = 0; mount.speed = 6;
  dust(V(player.x, groundY(player.x, player.z), player.z), 30, 5, 6); sound.roar(); banner('🐉 Voe! Olhe para cima para subir e para baixo para descer', 3); stat('flights', 1);
}
export function dismount() { if (!mount.on) return; mount.on = false; mount.alt = 0; player.fly = 0; if (mount.model) mount.model.g.visible = false; }
// Sopro de fogo montado (tecla U ou botão 🔥): jato de fogo da boca do dragão que
// atinge o chão e os inimigos abaixo e à frente. Recarga de 4 s.
export function castDragonBreath() {
  if (!mount.on || !S.playing || S.paused) return false;
  const now = performance.now();
  if (!breathReady(mount.breathAt, now)) return false;
  mount.breathAt = now;
  const f = flatForward(), gy = groundY(player.x, player.z);
  const mouth = V(player.x + f.x * 2, gy + mount.alt - 1, player.z + f.z * 2);
  const ground = V(player.x + f.x * 18, 0, player.z + f.z * 18); ground.y = groundY(ground.x, ground.z);
  const side = V(-f.z, 0, f.x); // perpendicular ao voo: o jato abre em cone para os lados
  withKind('fire', () => hurtArea(ground, 10, 18 * mods.dmg, 12, true));
  for (const e of enemies) if (e.alive && inBreathCone(mouth.x, mouth.y, mouth.z, f.x, f.z, e.pos.x, e.pos.y + e.height * .5, e.pos.z)) {
    withKind('fire', () => damageEnemy(e, 12 * mods.dmg, mouth, 6)); e.burnT = Math.max(e.burnT || 0, 3);
  }
  for (let i = 0; i <= 20; i++) { // jato de fogo da boca até o chão, abrindo em cone
    const t = i / 20, p = mouth.clone().lerp(ground, t), w = 1 + t * 5;
    fire(p, 3, w, 2.5, 3, .9);
    glow.add(p.x, p.y, p.z, rv(1), rv(1), rv(1), rand(.8, 1.4), .5, .1, [5, 2, .4], [1.2, .3, 0], 1, 0, 0);
    if (i % 2 === 0) fire(p.clone().addScaledVector(side, rv(w)), 1, 1, 2, 2.5, .8); // brasas nas bordas do cone
    if (i % 5 === 0) mark(p, 1.6, 2); // rastro de queimadura no caminho do jato
  }
  smoke(ground.clone().add(V(0, 2, 0)), 8, 4, 4, 5, .12); // fumaça onde o jato bate no chão
  igniteArea(ground, 10, 8); sound.burn(ground); sound.roar?.(mouth); S.shake = Math.max(S.shake, .5);
  return true;
}
export function updateMount(dt, now) {
  if (!mount.on) return;
  if (dungeon.on) { dismount(); return; } // Parte B, item 2: entrou na masmorra montado (portal, save...) — desce na hora, antes de voar para fora
  if (!S.playing) { dismount(); return; }
  const f = flatForward(), boost = keys.ShiftLeft || keys.ShiftRight;
  // sem entrada para frente (W, seta, joystick, mão apontando), o dragão PAIRA parado no
  // lugar — antes ele nunca parava. Com entrada, voa normal (mesma velocidade de antes).
  const mv = touch.move, touchF = mv ? clamp((mv.y0 - mv.y) / 60, -1, 1) : 0;
  const forward = mountForwardInput({ keyW: keys.KeyW, keyUp: keys.ArrowUp, touchF, handPoint: S.hand?.gesture === 'point' });
  const want = mountWantSpeed({ forward, landing: mount.landing, boost });
  mount.speed += (want - mount.speed) * Math.min(1, dt * 1.2);
  const gy = groundY(player.x, player.z);
  if (mount.landing) { mount.alt = Math.max(0, mount.alt - 14 * dt); if (mount.alt <= 0) { dismount(); dust(V(player.x, gy, player.z), 30, 5, 6); return; } }
  // pitch > 0 = olhando para cima (mesmo sinal da câmera): sobe. Antes o sinal estava invertido.
  else mount.alt = clamp(mount.alt + (player.pitch * 38 + (mount.alt < 12 ? 6 : 0)) * dt, 3, 140);
  player.x = clamp(player.x + f.x * mount.speed * dt, -EDGE, EDGE); player.z = clamp(player.z + f.z * mount.speed * dt, -EDGE, EDGE);
  player.fly = mount.alt;
  // o dragão fica embaixo da câmera, inclinando nas curvas
  const g = mount.model.g, ud = g.userData;
  const dyaw = (player.yaw - (mount.lastYaw ?? player.yaw)) / Math.max(dt, .001); mount.lastYaw = player.yaw;
  const back = thirdPersonOn() ? .35 : 4.2; g.position.set(player.x - f.x * back, gy + mount.alt - (back > 1 ? 2.6 : 1.45), player.z - f.z * back); // você senta na base do pescoço; em primeira pessoa ele fica atrás para não tapar a vista
  g.rotation.set(-player.pitch * .5, Math.atan2(f.x, f.z), clamp(-dyaw * .25, -.6, .6), 'YXZ');
  mount.flap += dt * (mount.speed > 35 ? 7 : 4.5);
  ud.wings?.forEach((w, i) => { w.rotation.z = Math.sin(mount.flap) * .7 * (i ? 1 : -1); });
  ud.tail?.forEach((s, i) => { s.position.x = Math.sin(now / 300 - i * .5) * .15 * i; });
  const A = g.__glbAnim; if (A) { A.play('run', .3); A.rate(mount.speed > 35 ? 1.3 : .95); }
  if (Math.random() < .3) glow.add(g.position.x + rv(3), g.position.y, g.position.z + rv(3), 0, -2, 0, .6, .3, .05, [4, 1.5, .4], [1, .2, 0], .8, 0, 0);
}

// ===== Lobo espectral: montaria de chão (tecla K, voz "lobo") =====
// Corre 2,6x mais rápido que a pé e pula; você continua lançando magias. Um corpo azul translúcido
// feito de formas simples (estilizado, combina com o visual Aventura). Fica embaixo da câmera.
export const wolf = { on: false, g: null, legs: [], ph: 0 };
export function buildWolf() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: new THREE.Color(.1, .35, .6), transparent: true, opacity: .82, roughness: .4 });
  const part = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
  const sph = new THREE.SphereGeometry(1, 14, 10);
  part(sph, 0, 1.15, 0, .55, .5, 1.25); part(sph, 0, 1.5, 1.25, .38, .36, .48); part(sph, 0, 1.38, 1.7, .18, .16, .3); // corpo, cabeça, focinho
  for (const s of [-1, 1]) part(new THREE.ConeGeometry(.12, .35, 6), s * .2, 1.9, 1.15);
  const tail = part(sph, 0, 1.35, -1.3, .14, .14, .55); tail.rotation.x = -.6;
  const legs = [[-.3, .8], [.3, .8], [-.3, -.75], [.3, -.75]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 1, z); g.add(p); const l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .07, 1, 6), m); l.position.y = -.5; p.add(l); return p; });
  return { g, legs };
}
export function toggleWolf() {
  if (onlineBlocks('Montaria')) return false;
  if (!S.playing) return;
  if (mount.on) { banner('Desça do dragão primeiro', 1.5); return; }
  if (wolf.on) { wolf.on = false; wolf.g.visible = false; player.ride = 0; banner('🐺 Você desceu do lobo', 1.2); return; }
  if (!wolf.g) { const w = buildWolf(); wolf.g = w.g; wolf.legs = w.legs; scene.add(wolf.g); }
  wolf.on = true; wolf.g.visible = true; player.ride = .9;
  dust(V(player.x, groundY(player.x, player.z), player.z), 20, 3, 4); banner('🐺 Lobo espectral! Corra (K para descer)', 2.5); stat('wolf', 1);
}
export const wolfSpeed = () => wolf.on ? 2.6 : 1;
export function updateWolf(dt) {
  if (!wolf.on) return;
  if (!S.playing || mount.on) { wolf.on = false; wolf.g.visible = false; player.ride = 0; return; }
  const f = flatForward(), spd = Math.hypot(player.vx || 0, player.vz || 0), gy = groundY(player.x, player.z);
  wolf.ph += dt * (2 + spd * .35);
  wolf.g.position.set(player.x - f.x * .2, gy + (player.jump || 0) + Math.abs(Math.sin(wolf.ph)) * .08 * (spd > 2 ? 1 : 0), player.z - f.z * .2);
  wolf.g.rotation.y = Math.atan2(f.x, f.z);
  wolf.legs.forEach((l, i) => { l.rotation.x = spd > 1 ? Math.sin(wolf.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? .8 : 0)) * .7 : 0; });
  if (spd > 8 && Math.random() < .4) glow.add(wolf.g.position.x + rv(.6), gy + .3, wolf.g.position.z + rv(.6), 0, .8, 0, .5, .3, .05, [.6, 1.6, 2.6], [.1, .3, .6], 1, 0, 0);
}
