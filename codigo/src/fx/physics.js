// Física de verdade para os pedaços (Rapier, motor de física em WebAssembly, gratuito).
// @imports-begin
import * as THREE from 'three';
import { flagAt, heightAt, isWater } from '../world/terrain.js';
import { near } from '../world/things.js';
import { V, prune } from '../core/util.js';
import { buoyancyForce, debrisHitDamage, splashPower, windVector } from './physicscalc.js';
import { F_WATER, waterLevelAt } from '../world/mapdata.js';
import { dust, glow } from './particles.js';
import { weather } from '../core/weather.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { spawnWaterImpact } from './visphys38.js';
// @imports-end
// Como funciona:
//   • O Rapier vem junto do jogo (public/libs/rapier.es.js, com o .wasm ao lado — o .js busca o
//     .wasm relativo a ele); se o arquivo local falhar, tenta o CDN. Se nada carregar (sem
//     internet, navegador antigo), a destruição volta à física simples antiga.
//   • O chão vira um "heightfield": uma grade de alturas copiada do terreno em volta da destruição
//     (160 × 160 m). Se algo cai fora dela, a grade é refeita em volta do novo ponto.
//   • Casas inteiras perto viram caixas estáticas: pedaços batem e empilham nelas.
//   • Cada pedaço é um corpo dinâmico (caixa). A cada quadro o Rapier calcula colisões, atrito e
//     giro; eu só copio posição e rotação do corpo para a malha 3D.

const URLS = ['./libs/rapier.es.js', 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/rapier.es.js'];
let R = null, world = null, loading = null;
export const phys = { ready: false, failed: false, bodies: [], patch: null, statics: new Map(), steps: 0 };

export function loadPhysics() {
  if (loading || window.__noPhysics) return loading;
  loading = (async () => {
    let lastErr = null;
    for (const url of URLS) { // variável: o empacotador não tenta embutir a biblioteca
      try {
        const m = await import(/* @vite-ignore */ url);
        R = m.default || m; await R.init();
        world = new R.World({ x: 0, y: -24, z: 0 }); // gravidade um pouco forte: pedaços grandes parecem mais pesados
        world.timestep = 1 / 60;
        phys.ready = true;
        return;
      } catch (err) { lastErr = err; }
    }
    phys.failed = true; console.warn('[física] sem Rapier, usando física simples', lastErr);
  })();
  return loading;
}

// grades de alturas do terreno: uma por região onde houve destruição (até 8, as mais antigas saem).
// Uma grade só não basta: o corte alcança 170 m, então pedaços caem em lugares bem distantes ao mesmo tempo.
const SIZE = 160, N = 64, patches = [];
function ensureGround(x, z) {
  const hit = patches.find(p => Math.abs(x - p.x) < SIZE * .4 && Math.abs(z - p.z) < SIZE * .4);
  if (hit) { hit.used = performance.now(); return; }
  if (patches.length >= 8) { patches.sort((a, b) => a.used - b.used); world.removeCollider(patches.shift().col, false); }
  const h = new Float32Array((N + 1) * (N + 1));
  // o Rapier lê as alturas por coluna: índice = linha + coluna × (N + 1); linhas andam em Z, colunas em X
  for (let c = 0; c <= N; c++) for (let r = 0; r <= N; r++) h[r + c * (N + 1)] = heightAt(x - SIZE / 2 + c / N * SIZE, z - SIZE / 2 + r / N * SIZE);
  const col = world.createCollider(R.ColliderDesc.heightfield(N, N, h, { x: SIZE, y: 1, z: SIZE }).setTranslation(x, 0, z).setFriction(.9));
  patches.push({ x, z, col, used: performance.now() }); phys.patch = { x, z, n: patches.length };
  // casas inteiras por perto: caixas estáticas (somem quando a casa é destruída)
  for (const [t, c] of phys.statics) if (t.dead) { world.removeCollider(c, false); phys.statics.delete(t); }
  for (const t of near(x, z, SIZE / 2)) {
    if (!t.box || t.dead || phys.statics.has(t)) continue;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot || 0);
    const d = R.ColliderDesc.cuboid((t.col || t.box).hw, t.height / 2, (t.col || t.box).hd).setTranslation(t.pos.x, t.pos.y + t.height / 2, t.pos.z).setRotation(q).setFriction(.8);
    phys.statics.set(t, world.createCollider(d));
  }
}
// tira a caixa estática de uma casa que acabou de ser destruída
export function dropStatic(t) { const c = phys.statics.get(t); if (c && world) { world.removeCollider(c, false); phys.statics.delete(t); } }

export const windField = { x: 0, z: 0, strength: 0 };

// corpo dinâmico em forma de caixa. obj: Object3D que vai seguir o corpo.
// half: meias-medidas da caixa; offset: onde fica a caixa em relação à origem do objeto
export function addBox(obj, { half, offset = null, vel, spin, life = 8, mass = 1, buoyant = false, onLand = null }) {
  if (!phys.ready) return null;
  ensureGround(obj.position.x, obj.position.z);
  const p = obj.position, q = obj.quaternion;
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    .setLinvel(vel?.x || 0, vel?.y || 0, vel?.z || 0).setAngvel({ x: spin?.x || 0, y: spin?.y || 0, z: spin?.z || 0 }).setLinearDamping(.05).setAngularDamping(.3).setCcdEnabled(true));
  const cd = R.ColliderDesc.cuboid(Math.max(.08, half.x), Math.max(.08, half.y), Math.max(.08, half.z)).setDensity(mass).setFriction(.75).setRestitution(.16);
  if (offset) cd.setTranslation(offset.x, offset.y, offset.z);
  world.createCollider(cd, body);
  const b = { body, obj, life, onLand, lastV: 0, landed: false, buoyant, halfH: Math.max(.15, half.y), mass, inWater: false, hitCd: 0 };
  phys.bodies.push(b);
  return b;
}
export function removeBody(b) { if (b && !b.gone && world) { world.removeRigidBody(b.body); b.gone = true; } }

// #1: Magias empurram destroços de verdade no Rapier (Onda, Meteoro, Terremoto, Pilar, Pedras)
export function applyBlast(pos, radius, strength, lift = .55) {
  if (!phys.ready || !phys.bodies.length) return;
  for (const b of phys.bodies) {
    if (b.gone) continue;
    const t = b.body.translation();
    const dx = t.x - pos.x, dy = t.y - pos.y, dz = t.z - pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > radius || d < .01) continue;
    const f = (1 - d / radius) * strength;
    const nx = dx / d, nz = dz / d;
    b.body.wakeUp();
    b.body.applyImpulse({ x: nx * f, y: f * lift + 2, z: nz * f }, true);
    b.body.applyTorqueImpulse({ x: -nz * f * .25, y: (nx - nz) * f * .15, z: nx * f * .25 }, true);
  }
}

// #1: Tornado puxa e gira destroços do Rapier para dentro do vórtice
export function applyVortex(pos, radius, strength, dt) {
  if (!phys.ready || !phys.bodies.length) return;
  for (const b of phys.bodies) {
    if (b.gone) continue;
    const t = b.body.translation();
    const dx = t.x - pos.x, dz = t.z - pos.z, d = Math.hypot(dx, dz);
    if (d > radius || d < .2) continue;
    const k = (1 - d / radius) * strength * dt;
    const nx = dx / d, nz = dz / d;
    b.body.wakeUp();
    // puxa para dentro + gira na tangente + levanta
    b.body.applyImpulse({ x: (-nx * .7 - nz * 1.4) * k, y: k * 1.35, z: (-nz * .7 + nx * 1.4) * k }, true);
  }
}

// #8: Impacto físico na água (respingos + onda radial que empurra objetos boiando)
export function waterSplash(x, z, mass = 1, vy = -10) {
  const sp = splashPower(mass, vy);
  if (!sp.count || !(flagAt(x, z) & F_WATER)) return; // terra perto de rio não espirra
  const wy = waterLevelAt(x, z);
  spawnWaterImpact(V(x, wy, z), Math.min(2, mass * .6));
  for (let i = 0; i < sp.count; i++) {
    const a = Math.random() * Math.PI * 2, spd = 1.5 + Math.random() * (sp.push * .35);
    glow.add(x + Math.cos(a) * .6, wy + .15, z + Math.sin(a) * .6, Math.cos(a) * spd, 2.5 + Math.random() * (sp.push * .45), Math.sin(a) * spd, .65 + Math.random() * .4, .55, .15, [.85, .95, 1.1], [.4, .6, .8], .75, .4, 14);
  }
  // onda radial empurra destroços boiando por perto
  for (const b of phys.bodies) {
    if (b.gone || !b.inWater) continue;
    const t = b.body.translation(), dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
    if (d > sp.radius || d < .2) continue;
    const f = (1 - d / sp.radius) * sp.push * .45;
    b.body.wakeUp();
    b.body.applyImpulse({ x: (dx / d) * f, y: f * .35, z: (dz / d) * f }, true);
  }
}

// passo da simulação: passos fixos de 1/60 s (estável), no máximo 3 por quadro
let acc = 0;
export function updatePhysics(dt) {
  // #9: vento global atualizado pelo clima (usado pela capa do mago, flechas e destroços leves)
  const w = windVector(performance.now() / 1000, weather.k.rain || 0, weather.k.snow || 0, weather.k.cloud > .7 ? weather.k.rain || 0 : 0);
  windField.x = w.x; windField.z = w.z; windField.strength = w.strength;
  if (!phys.ready || !phys.bodies.length) { acc = 0; return; }
  acc = Math.min(acc + dt, 3 / 60);
  while (acc >= 1 / 60) { world.step(); acc -= 1 / 60; phys.steps++; }
  for (const b of phys.bodies) {
    if (b.gone) continue;
    b.hitCd = Math.max(0, (b.hitCd || 0) - dt);
    const t = b.body.translation(), r = b.body.rotation(), v = b.body.linvel();
    b.obj.position.set(t.x, t.y, t.z); b.obj.quaternion.set(r.x, r.y, r.z, r.w);
    const speed = Math.hypot(v.x, v.y, v.z);
    // "pancada": a velocidade caiu de repente = bateu em algo. Quem quiser (pedaço grande) se despedaça.
    if (b.onLand && !b.landed && b.lastV - speed > 7) { b.landed = true; b.onLand(b, b.lastV); }
    b.lastV = speed;
    // #5 e #8: flutuação na água (madeira boia) e respingo ao entrar na água
    const gy = heightAt(t.x, t.z), wy = waterLevelAt(t.x, t.z);
    const overWater = isWater(t.x, t.z) && gy < wy - .15 && t.y - b.halfH < wy;
    if (overWater) {
      if (!b.inWater && v.y < -3.5) waterSplash(t.x, t.z, b.mass, v.y);
      b.inWater = true;
      if (b.buoyant) {
        const bf = buoyancyForce(t.y, wy, b.halfH, v.y);
        if (bf.submerged > 0) {
          const m = b.body.mass();
          b.body.applyImpulse({ x: -v.x * 1.4 * bf.submerged * m * dt + windField.x * .15 * m * dt, y: (bf.fy + bf.drag) * m * dt, z: -v.z * 1.4 * bf.submerged * m * dt + windField.z * .15 * m * dt }, true);
        }
      }
    } else b.inWater = false;
    // #9: vento forte de tempestade/nevasca empurra destroços leves no ar
    if (windField.strength > 2.8 && t.y > gy + b.halfH + .3 && b.mass <= 2) {
      const m = b.body.mass();
      b.body.applyImpulse({ x: windField.x * .25 * m * dt, y: 0, z: windField.z * .25 * m * dt }, true);
    }
    // #1: destroços voando rápido acertam inimigos e causam dano de impacto
    if (speed > 7 && b.hitCd <= 0) {
      const dmg = debrisHitDamage(speed, b.mass);
      if (dmg > 0) for (const e of enemies) {
        if (!e.alive || e.held) continue;
        if (Math.hypot(e.pos.x - t.x, e.pos.z - t.z) < e.radius + b.halfH + .5 && Math.abs(e.pos.y + e.height * .5 - t.y) < e.height * .7 + b.halfH) {
          damageEnemy(e, dmg, V(t.x - v.x * .1, t.y, t.z - v.z * .1), Math.min(18, speed * .7), true);
          dust(V(t.x, t.y, t.z), 5, 1.5, 2.5);
          b.hitCd = .35; break;
        }
      }
    }
    // rede de segurança: se algo atravessou o chão (encaixe ruim ou passo grande), volta para cima dele
    if (t.y < gy - 2.5) { b.body.setTranslation({ x: t.x, y: gy + 1, z: t.z }, true); b.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
  }
  prune(phys.bodies, b => !b.gone);
}
export const physCounts = () => ({ ys: phys.bodies.slice(0, 6).map(b => +b.obj.position.y.toFixed(1)), landed: phys.bodies.filter(b => b.landed).length, ready: phys.ready, failed: phys.failed, bodies: phys.bodies.length, statics: phys.statics.size });
export function clearPhysics() { for (const b of phys.bodies) removeBody(b); phys.bodies.length = 0; }
