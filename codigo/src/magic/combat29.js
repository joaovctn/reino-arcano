// Combate avançado (v29.0):
// @imports-begin
import * as THREE from 'three';
import { damageEnemy, enemies, hurtArea } from '../enemies/enemies.js';
import { V, distXZ } from '../core/util.js';
import { S, mods, player } from '../state.js';
import { chainBarrels, isPerfectDodge, isPerfectParry, pickChainTargets, plungeStats } from './combat29calc.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { shockRing } from '../fx/spellfx.js';
import { groundY } from '../world/buildings.js';
import { SPELL_DMG, boltMat, tube, withKind, zigzag } from './spells.js';
import { applyBlast } from '../fx/physics.js';
import { dust, fire } from '../fx/particles.js';
import { bigHit } from '../fx/impact.js';
import { scene } from '../core/engine.js';
import { bolts, emitters } from '../fx/destruction.js';
// @imports-end
// #1 Flurry Rush (esquiva perfeita em câmera lenta + 2x dano)
// #2 Parry com Escudo (devolve projéteis com dano dobrado)
// #3 Barris explosivos nos acampamentos (reação em cadeia no Rapier)
// #4 Ataque aéreo de mergulho (Plunge Attack)
// #5 Cadeia de raios visível saltando entre inimigos

// ---------- #1 Flurry Rush & #2 Parry ----------
export const combat29 = { flurryT: 0, lastThreatAt: 0, shieldRaisedAt: 0, plunging: false, plungeY0: 0 };

export function markIncomingThreat(now = performance.now()) { combat29.lastThreatAt = now; }
export function markShieldRaised(now = performance.now()) { combat29.shieldRaisedAt = now; }

export function tryFlurryRush(now = performance.now()) {
  if (combat29.flurryT > 0) return false;
  // considera ameaça recente OU inimigo muito perto prestes a golpear
  const nearAttacker = enemies.some(e => e.alive && !e.held && distXZ(e.pos, player) < (e.reach || 3) + 3.5 && (e.swing > 0 || e.cdT < .35));
  if (!nearAttacker && !isPerfectDodge(combat29.lastThreatAt, now)) return false;
  combat29.flurryT = 2.4;
  S.slowmo = Math.max(S.slowmo || 0, .55);
  S.screenFlash = Math.max(S.screenFlash || 0, .25);
  sound.perk?.();
  banner('⚡ Esquiva perfeita! Próxima magia com 2× de dano!', 2);
  return true;
}

export function consumeFlurryMult() {
  if (combat29.flurryT <= 0) return 1;
  combat29.flurryT = 0;
  return 2;
}

export function tryParryShot(shot, now = performance.now()) {
  if (!isPerfectParry(combat29.shieldRaisedAt, now)) return false;
  shot.friendly = true;
  shot.vel.multiplyScalar(-1.6);
  shot.dmg = (shot.dmg || 8) * 2;
  shot.life = Math.max(shot.life, 3);
  S.hitStop = Math.max(S.hitStop || 0, .06);
  S.screenFlash = Math.max(S.screenFlash || 0, .2);
  shockRing(shot.mesh.position.clone(), [3, 4.5, 6], 1.2, 6, .35, .2);
  sound.shield?.();
  banner('🛡️ Parry perfeito! Projétil devolvido!', 1.8);
  return true;
}

// ---------- #4 Ataque aéreo (Plunge Attack) ----------
export function triggerPlunge() {
  if (!S.playing || S.paused || player.jump < 1.8 || combat29.plunging) return false;
  combat29.plunging = true;
  combat29.plungeY0 = player.jump;
  player.vy = -38;
  sound.wave?.();
  return true;
}

export function landPlunge() {
  if (!combat29.plunging) return;
  combat29.plunging = false;
  const st = plungeStats(combat29.plungeY0);
  const p = V(player.x, groundY(player.x, player.z), player.z);
  withKind('force', () => hurtArea(p, st.radius, st.dmg * mods.dmg, st.knock, true));
  applyBlast(p, st.radius * 1.6, 22, .85);
  shockRing(p, [4, 2.8, 1], 1.5, st.radius * 1.4, .55, .35);
  dust(p, 18, st.radius * .6, 4);
  bigHit(p.clone().add(V(0, .2, 0)), .8, { ground: true, size: st.radius * 1.5, sound: false });
  S.shake = Math.max(S.shake, .95);
  sound.boom?.(p);
  banner(`💥 Impacto aéreo! (${st.dmg} dano)`, 1.5);
}

// ---------- #5 Cadeia de raios visível ----------
// raio secundário: 35% da força do raio. Era 6 fixo, mais que o próprio raio (3): 90% do dano da Tempestade vinha daqui
export function arcChainLightning(origin, baseDmg = SPELL_DMG.storm * .35 * mods.boltDmg) {
  const targets = pickChainTargets(origin, enemies, 3, 16);
  let prev = origin.clone().add(V(0, 1.3, 0));
  for (const e of targets) {
    const next = e.pos.clone().add(V(0, e.height * .55, 0));
    const mesh = new THREE.Mesh(tube(zigzag(prev, next, 7, 1.2), .16), boltMat);
    scene.add(mesh);
    bolts.push({ mesh, life: .22, flicker: true });
    withKind('bolt', () => damageEnemy(e, baseDmg * mods.dmg, prev, 4, true));
    prev = next;
  }
}

// ---------- #3 Barris explosivos e cristais instáveis ----------
const BARREL_SPOTS = [
  [-95, -75], [-102, -68], [135, 85], [142, 92], [-260, 150], [-252, 156],
  [310, -210], [318, -204], [610, -35], [618, -28], [-350, -390], [-342, -385]
];
const barrels = [];
let barrelsBuilt = false;
function buildBarrels() {
  barrelsBuilt = true;
  const barrelGeo = new THREE.CylinderGeometry(.48, .52, 1.25, 10);
  const bandGeo = new THREE.TorusGeometry(.5, .04, 6, 12);
  const redMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: .6 });
  const bandMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: .8, roughness: .4 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.4, .3) });
  for (const [x, z] of BARREL_SPOTS) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(barrelGeo, redMat); body.position.y = .62; body.castShadow = true; g.add(body);
    for (const y of [.3, .95]) { const b = new THREE.Mesh(bandGeo, bandMat); b.position.y = y; b.rotation.x = Math.PI / 2; g.add(b); }
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(.16), glowMat); cap.position.y = 1.32; g.add(cap);
    const y = groundY(x, z);
    g.position.set(x, y, z); scene.add(g);
    barrels.push({ x, y, z, g, dead: false, respawn: 0 });
  }
}

export function detonateBarrelsNear(pos, radius = 8) {
  const hits = chainBarrels(pos, barrels, radius);
  for (const b of hits) {
    if (b.dead) continue;
    b.dead = true; b.respawn = 45; b.g.visible = false;
    const p = V(b.x, b.y + .6, b.z);
    fire(p, 45, 3, 12, 2.5, 1.1);
    dust(p, 14, 5, 4);
    applyBlast(p, 24, 26, .8);
    withKind('fire', () => hurtArea(p, 11, 22 * mods.dmg, 22, true));
    emitters.push({ p: V(b.x, b.y + .4, b.z), life: 6, spread: 2 });
    S.shake = Math.max(S.shake, .85);
    sound.boom?.(p);
    // reação em cadeia com barris vizinhos após 180 ms
    setTimeout(() => detonateBarrelsNear(p, 12), 180);
  }
}

export function updateCombat29(dt) {
  if (!barrelsBuilt && S.playing && !S.dungeon) buildBarrels();
  if (combat29.flurryT > 0) combat29.flurryT = Math.max(0, combat29.flurryT - dt);
  for (const b of barrels) {
    b.g.visible = !b.dead && !S.dungeon && !S.ar;
    if (b.dead && (b.respawn -= dt) <= 0) { b.dead = false; b.g.visible = !S.dungeon && !S.ar; }
  }
}
