// Destruição: destroços, quedas, cortes com tampa e física dos pedaços
// @imports-begin
import * as THREE from 'three';
import { Q } from '../config.js';
import { camera, scene } from '../core/engine.js';
import { rand, rv } from '../core/math.js';
import { UP, V, distXZ, prune } from '../core/util.js';
import { claim, effR, near } from '../world/things.js';
import { CUT, dust, fire, glow, smk, smoke } from './particles.js';
import { sound } from '../core/audio.js';
import { S } from '../state.js';
import { heightAt } from '../world/terrain.js';
import { addBox, removeBody, waterSplash } from './physics.js';
import { CUTCOL } from './impact.js';
import { stat } from '../meta/stats.js';
import { burst, updateRubble } from './rubble.js';
import { M } from '../core/materials.js';
import { waterLevelAt } from '../world/mapdata.js';
import { treeCrushDamage } from './physicscalc.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { onBuildingCracked } from './visphys38.js';
// @imports-end
// @exported
export const pieces = [], debris = [], fallers = [], meteors = [], waves = [], bolts = [], crescents = [], emitters = [], corpses = [];
export const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
// Destroço do material certo de cada coisa: árvore solta madeira/folha, morro
// solta grama/terra. Sem mats, deriva do kind — antes caía sempre em [M.stone],
// então cortar um morro ao fundo (ou o ar perto dele) chovia pedra cinza.
const DEBRIS_MATS = { tree: [M.bark, M.leaves], hill: [M.moundGrass, M.moundDirt] };
export function throwDebris(t, from, force, n) {
  // pedaços com forma de verdade, desenhados em lote (fx/rubble.js); n = quantos cubos saíam antes
  const s = t.kind === 'building' ? 1 : .45;
  burst(t.mats || DEBRIS_MATS[t.kind] || [M.stone], t.pos, 2.5 * s + (t.box ? Math.min(t.box.hw, t.box.hd) * .5 : 0), Math.max(1, t.height * .8), from, force, n / 16);
}
export function shatter(t, from, force = 1, burning = false) {
  const g = claim(t); if (!g) return;
  scene.remove(g); freeGroup(g);
  const c = t.pos.clone().setY(t.pos.y + t.height * .4), small = t.kind !== 'building';
  throwDebris(t, from, force, small ? 5 : 16);
  dust(c, small ? 3 : 12, small ? 2 : 5, small ? 2 : 4);
  if (t.kind === 'tree') { for (let i = 0; i < 12; i++) smk.add(c.x + rv(2), c.y + rv(2), c.z + rv(2), rv(5), rand(0, 6), rv(5), rand(1, 2), .35, .3, [.12, .3, .06], [.1, .2, .05], 1, 1, 6); sound.wood(c); }
  else if (t.kind === 'building') sound.collapse(c, Math.min(2, t.height / 9));
  else sound.crumble(c);
  if (burning) { fire(c, 10, 2, 4, 2); emitters.push({ p: V(t.pos.x, t.pos.y + .5, t.pos.z), life: rand(2.5, 4), spread: 1.6, gen: 1 }); }
}
// libera da placa de vídeo só as geometrias exclusivas (baked) de um grupo que saiu da cena
export function freeGroup(g) { g.traverse(o => { if (o.geometry?.userData.baked) o.geometry.dispose(); }); }
export function topple(t, from, life = 9) { // life: quanto tempo a árvore caída fica no chão (a supernova deixa 25 s, como destroço)
  const g = claim(t); if (!g) return;
  const dir = t.pos.clone().sub(from).setY(0); if (dir.lengthSq() < .01) dir.set(rv(1), 0, rv(1));
  dir.normalize();
  const axis = UP.clone().cross(dir).normalize();
  // acompanha a inclinação do terreno na direção da queda para o tronco não flutuar nem enterrar em morros
  const tipX = t.pos.x + dir.x * t.height * .65, tipZ = t.pos.z + dir.z * t.height * .65;
  const slope = Math.atan2(heightAt(tipX, tipZ) - t.pos.y, Math.max(2, t.height * .65));
  const targetAngle = Math.max(Math.PI / 2 - .38, Math.min(Math.PI / 2 + .32, Math.PI / 2 - slope - .04));
  fallers.push({ g, axis, dir, q0: g.quaternion.clone(), angle: 0, targetAngle, vel: rand(.35, .75), bounces: 0, landed: false, life, t });
  sound.treeFall(t.pos);
}
export function hitThings(p, radius, dmg, how) {
  for (const t of near(p.x, p.z, radius)) {
    if (t.dead || distXZ(t.pos, p) - effR(t) > radius) continue;
    if ((t.hp -= dmg) > 0) { dust(t.pos.clone().setY(t.pos.y + t.height * .5), 2, 2, 2); if (t.kind === 'building') sound.crack(t.pos); onBuildingCracked(t, p); continue; }
    if (how === 'bolt' && t.kind === 'tree') shatter(t, p, .6, true); else shatter(t, p, 1);
  }
}

// miolo do corte: nasce dourado e quente (a cor do traço) e esfria até a cor do material de dentro.
// Antes era ciano esfriando para quase preto; no vídeo de referência o corte é dourado e o morro mostra terra.
export const capHot = new THREE.Color(2.4, 1.55, .45), capCool = new THREE.Color('#2a2420');
const CAP_COOL = { hill: new THREE.Color('#5b3b22'), tree: new THREE.Color('#8a6a3c'), building: new THREE.Color('#6e655b'), wall: new THREE.Color('#7a7268') };
const GOLD = CUTCOL.rgb; // mesma lista: muda junto com a cor do corte escolhida
// Personagem com ossos (SkinnedMesh): a cópia de uma malha com ossos continua presa aos ossos do
// ORIGINAL, então as metades não acompanhariam o voo. Antes de cortar, "congelo" a pose atual:
// calculo onde cada vértice está agora (applyBoneTransform) e troco por uma malha comum, sem ossos.
function bakeSkinned(root) {
  root.updateMatrixWorld(true);
  const list = []; root.traverse(o => { if (o.isSkinnedMesh) list.push(o); });
  for (const s of list) {
    s.skeleton.update();
    const geo = s.geometry.clone(), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); s.applyBoneTransform(i, v); p.setXYZ(i, v.x, v.y, v.z); }
    geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeVertexNormals();
    geo.userData.baked = true; s.geometry.dispose(); s.skeleton.dispose(); // a malha com ossos original sai da cena: libera já
    const m = new THREE.Mesh(geo, s.material); m.position.copy(s.position); m.quaternion.copy(s.quaternion); m.scale.copy(s.scale);
    s.parent.add(m); s.parent.remove(s);
  }
}
// direção (no chão) da câmera para um ponto: a metade cortada escorrega para longe de você, como no corte de uma espada
const away = p => { const d = p.clone().sub(camera.position).setY(0); return d.lengthSq() > .01 ? d.normalize() : V(); };
// pedaço grande (torre, casa) que bate forte no chão se despedaça em blocos
function crumble(q, speed) {
  const p = q.pivot.position, mats = q.mats.length ? q.mats : [q.cap];
  const vel = q.b ? q.b.body.linvel() : { x: 0, z: 0 };
  burst(mats, p, q.r, q.h * .5, p.clone().sub(V(vel.x, 0, vel.z)).add(V(rv(1), -2, rv(1))), .7, Math.min(1.3, .4 + q.h / 14));
  dust(p.clone(), 16, q.r + 3, 5); sound.collapse(p.clone(), Math.min(1.5, q.h / 9)); S.shake = Math.max(S.shake, .9);
  removeBody(q.b); q.b = null; q.life = Math.min(q.life, .01); // o pedaço inteiro some; ficam os blocos
}
// Tamanho de verdade do pedaço que sobrou de um lado do corte (o clippingPlane só esconde o outro lado, a malha continua inteira).
// Olha os vértices do lado que fica e os pontos onde as arestas cruzam o plano. Malha pesada: amostra até 700 triângulos.
const kA = V(), kB = V(), kC = V(), kX = V();
export function keptBounds(root, plane, out = new THREE.Box3()) {
  out.makeEmpty(); root.updateWorldMatrix(true, true);
  root.traverse(o => {
    const p = o.isMesh && o.geometry?.attributes.position; if (!p) return;
    const ix = o.geometry.index, n = Math.floor((ix ? ix.count : p.count) / 3), step = Math.max(1, Math.ceil(n / 700)), at = (i, v) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let t = 0; t < n; t += step) {
      const T = [at(t * 3, kA), at(t * 3 + 1, kB), at(t * 3 + 2, kC)], d = T.map(v => plane.distanceToPoint(v));
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] >= 0) out.expandByPoint(T[i]); if (d[i] * d[j] < 0) out.expandByPoint(kX.lerpVectors(T[i], T[j], d[i] / (d[i] - d[j]))); }
    }
  });
  return out;
}
// caixa de colisão do pedaço, medida nele. Antes era um tamanho fixo perto do meio da coisa: cortada no alto,
// a copa parava com a caixa invisível no chão e as folhas metros acima dela.
function pieceBox(copy, cut, center, ground, kind) {
  const b = keptBounds(copy, cut); if (b.isEmpty()) return null;
  if (b.max.y < ground + .3) return null;
  b.min.y = Math.max(b.min.y, ground + .05); // raiz e alicerce enterrados não contam (a física cuspiria o pedaço para cima)
  const size = b.getSize(V()), mid = b.getCenter(V()), side = kind === 'tree' ? .36 : .42; // galho fino dos lados cede: a caixa é mais estreita que as folhas
  const squash = kind === 'tree' ? size.y * .06 : 0; // e as folhas de baixo amassam um pouco no chão
  return { half: V(Math.max(.2, size.x * side), Math.max(.12, size.y / 2 - squash), Math.max(.2, size.z * side)), offset: mid.sub(center), low: b.min.y - center.y };
}
export function cutGroup(g, center, floor, plane, r, h, kind = '') {
  g.__glbAnim?.dispose?.();
  bakeSkinned(g);
  const mats = []; g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!mats.includes(m) && !m.transparent && !(m.alphaTest > 0)) mats.push(m); }); // para os blocos ao despedaçar
  for (const sign of [1, -1]) {
    const cut = plane.clone(); if (sign < 0) cut.negate();
    const live = cut.clone(), copy = g.clone(true), own = [];
    // a tampa: faces de trás pintadas de cor sólida dão a impressão de um interior maciço (NUNCA nas folhas recortadas com alphaTest!)
    const cap = new THREE.MeshBasicMaterial({ color: capHot.clone(), side: THREE.BackSide, clippingPlanes: [live] });
    own.push(cap);
    const meshes = []; copy.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
      const isCard = !Array.isArray(o.material) && (o.material.alphaTest > 0 || o.material.transparent);
      // o material pode ser uma lista (malha única do personagem: um material por parte do corpo)
      const cl = m => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = [live]; c.side = (m.alphaTest > 0 || m.transparent) ? THREE.DoubleSide : THREE.FrontSide; own.push(c); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(cl) : cl(o.material);
      o.castShadow = !!Q.shadow;
      if (!isCard) o.add(new THREE.Mesh(o.geometry, cap));
    }
    const pivot = new THREE.Group(); pivot.position.copy(center); copy.position.sub(center); pivot.add(copy);
    scene.add(pivot); pivot.updateMatrixWorld(true);
    // Árvores: só fixa o toco de baixo se o corte for quase horizontal (n.y < -0.65); corte diagonal ou alto faz cair tudo!
    const lower = kind === 'tree' ? cut.normal.y < -.65 : cut.normal.y < -.25;
    const ground = center.y - h / 2, box = lower || kind === 'hill' ? null : pieceBox(copy, cut, center, ground, kind);
    const pieceFloor = box ? ground - box.low : (kind === 'tree' && !lower) ? floor - h * .34 : floor;
    pieces.push({ pivot, origPos: center.clone(), own, cap, cut, live, fixed: lower, glowT: 1, cool: CAP_COOL[kind] || capCool,
      v: cut.normal.clone().multiplyScalar(lower ? 0 : (kind === 'tree' ? 2.4 : 5)).add(V(0, lower ? 0 : (kind === 'tree' ? .4 : 2), 0)),
      spin: lower ? V() : V(cut.normal.z, 0, -cut.normal.x).multiplyScalar(kind === 'tree' ? 1.15 : (cut.normal.y > .25 ? .7 : 1.2)),
      floor: pieceFloor, inverse: pivot.matrixWorld.clone().invert(), life: 9, mats, r, h, src: g });
    const q = pieces[pieces.length - 1];
    if (!lower) { // a metade que se solta ganha um corpo físico (caixa compacta para a copa cair e deitar no chão sem flutuar)
      const n = cut.normal, k = Math.min(r, h) * (kind === 'tree' ? .22 : .35);
      const half = box ? box.half : kind === 'tree' ? V(Math.max(.55, r * .85), Math.max(.65, h * .16), Math.max(.55, r * .85)) : V(r * .6, Math.max(.3, h * .3), r * .6);
      const vel = kind === 'tree' ? away(center).multiplyScalar(2.4).addScaledVector(n, 1.1).add(V(0, -1.2, 0)) : away(center).multiplyScalar(2.5).addScaledVector(n, 1.2);
      const spin = q.spin.clone().multiplyScalar(kind === 'tree' ? .85 : .35);
      q.b = addBox(pivot, { half, offset: box ? box.offset : V(n.x * k, kind === 'tree' ? h * .12 : n.y * k + (n.y > .25 ? h * .1 : 0), n.z * k), vel, spin, mass: kind === 'tree' ? 1.6 : 1.5, buoyant: kind === 'tree',
        // ao bater no chão: sempre levanta poeira; árvores soltam folhas em vez de virar cubos de pedra
        onLand: (b, sp) => {
          if (h > 5 && kind !== 'hill' && kind !== 'tree' && sp > 9) { crumble(q, sp); return; }
          const hitY = Math.max(floor, pivot.position.y - h * .3);
          const big = Math.min(1, (r + h) / 14);
          dust(pivot.position.clone().setY(hitY), Math.round(6 + 14 * big), 2 + r, 2 + 3 * big);
          if (kind === 'tree') {
            for (let i = 0; i < 10; i++) smk.add(pivot.position.x + rv(2.5), hitY + rand(.4, 2.2), pivot.position.z + rv(2.5), rv(3.5), rand(.8, 3.5), rv(3.5), rand(.8, 1.6), .45, .3, [.15, .42, .08], [.12, .32, .06], 1, .9, 5);
            sound.wood(pivot.position);
          }
          if (big > .4) S.shake = Math.max(S.shake, .25 + .35 * big);
        } });
      if (q.b) q.life = kind === 'hill' ? 20 : kind === 'tree' ? 8 : 12; // o topo do morro fica no chão um bom tempo (antes 45 s lotando o campo)
    }
  }
  scene.remove(g);
  for (let i = 0; i < 30; i++) {
    const p = V(rv(r), rv(h / 2), rv(r)).add(center); p.addScaledVector(plane.normal, -plane.distanceToPoint(p));
    glow.add(p.x, p.y, p.z, rv(3), rv(3), rv(3), rand(.5, 1.2), 1, .2, GOLD, [1, .5, .15], 1, 1, 0);
  }
}
const tmpM = new THREE.Matrix4();
export function updateDestruction(dt) {
  for (const q of pieces) {
    q.life -= dt; q.glowT = Math.max(0, q.glowT - dt * .8);
    q.own.forEach(m => m.emissive?.setRGB(.6 * q.glowT, .35 * q.glowT, .08 * q.glowT)); // brilho dourado esfriando
    q.cap.color.lerpColors(q.cool, capHot, q.glowT);
    if (q.b && !q.b.gone) { if (q.life < 1.5) { removeBody(q.b); q.b = null; } } // a física move o pedaço
    else if (!q.fixed) {
      q.v.y -= 14 * dt; q.pivot.position.addScaledVector(q.v, dt);
      q.pivot.rotation.x += q.spin.x * dt; q.pivot.rotation.z += q.spin.z * dt;
      if (q.pivot.position.y < q.floor) { q.pivot.position.y = q.floor; if (q.v.y < -6) dust(q.pivot.position, 6, 3, 3); q.v.set(0, 0, 0); q.spin.set(0, 0, 0); }
    }
    if (q.life < 1.5) q.pivot.position.y -= 8 * dt;
    // dominó: pedaço grande caindo rápido que encosta em outra construção/árvore a derruba
    if (!q.fixed && q.h > 4 && q.life > 2 && (q.dTick = ((q.dTick || 0) + 1) % 3) === 0) {
      const p = q.pivot.position, sp = q.lastP ? p.distanceTo(q.lastP) / (dt * 3) : 0; (q.lastP ||= p.clone()).copy(p);
      if (sp > 5) for (const t of near(p.x, p.z, q.r + 12)) {
        if (t.dead || t.g === q.src || t.kind === 'hill' || distXZ(t.pos, p) > q.r * .8 + effR(t)) continue;
        if (t.kind === 'tree') topple(t, p); else shatter(t, p, Math.min(2, sp / 8));
        S.shake = Math.max(S.shake, .6); stat('domino', 1);
      }
    }
    q.pivot.updateMatrixWorld(true);
    q.live.copy(q.cut).applyMatrix4(tmpM.multiplyMatrices(q.pivot.matrixWorld, q.inverse)); // o plano de corte anda junto com o pedaço
    if (q.life <= 0) { scene.remove(q.pivot); q.own.forEach(m => m.dispose()); q.pivot.traverse(o => { if (o.geometry?.userData.baked) o.geometry.dispose(); }); }
  }
  prune(pieces, q => q.life > 0);
  for (const f of fallers) {
    f.life -= dt;
    if (!f.landed) {
      f.vel += (1.4 + 7.5 * Math.sin(Math.min(Math.PI / 2, f.angle))) * dt; f.angle += f.vel * dt;
      const limit = f.targetAngle ?? (Math.PI / 2 - .05);
      if (f.angle >= limit) {
        f.angle = limit;
        if (f.bounces < 1 && f.vel > 1.2) {
          f.bounces++;
          f.vel = -f.vel * .26; // quique suave dos galhos ao tocar o chão
          const tipDir = UP.clone().applyAxisAngle(f.axis, f.angle);
          const hitPt = f.t.pos.clone().addScaledVector(tipDir, f.t.height * .6);
          dust(hitPt, 8, 3.5, 3.5); S.shake = Math.max(S.shake, .32);
          for (let i = 0; i < 12; i++) smk.add(hitPt.x + rv(2.8), hitPt.y + rand(.4, 2.0), hitPt.z + rv(2.8), rv(3.5), rand(.8, 3.8), rv(3.5), rand(.8, 1.6), .45, .3, [.15, .42, .08], [.12, .32, .06], 1, .9, 5);
          sound.wood(hitPt);
          // #8: se a árvore tombar na água, espirra onda
          if (heightAt(hitPt.x, hitPt.z) < waterLevelAt(hitPt.x, hitPt.z) - .15) waterSplash(hitPt.x, hitPt.z, 2.2, -12);
          // #6: árvore tombando esmaga inimigos embaixo do tronco
          const dmg = treeCrushDamage(f.t.height);
          for (const e of enemies) {
            if (!e.alive || e.held || e.huge) continue;
            const relX = e.pos.x - f.t.pos.x, relZ = e.pos.z - f.t.pos.z;
            const along = relX * tipDir.x + relZ * tipDir.z;
            if (along < .5 || along > f.t.height + 1.5) continue;
            const perp = Math.abs(relX * -tipDir.z + relZ * tipDir.x);
            if (perp < 2.2 + e.radius) damageEnemy(e, dmg, f.t.pos, 14, true);
          }
        } else {
          f.landed = true; f.vel = 0;
        }
      }
      f.g.quaternion.setFromAxisAngle(f.axis, f.angle).multiply(f.q0);
    }
    if (f.life < 1.5) f.g.position.y -= 6 * dt;
    if (f.life <= 0) { scene.remove(f.g); freeGroup(f.g); }
  }
  prune(fallers, f => f.life > 0);
  for (const d of debris) {
    d.life -= dt;
    if (d.body && !d.body.gone) { if (d.life < 1) { removeBody(d.body); d.body = null; d.v.set(0, 0, 0); d.spin.set(0, 0, 0); } if (d.life <= 0) scene.remove(d.m); continue; }
    d.v.y -= 28 * dt; d.m.position.addScaledVector(d.v, dt);
    d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt; d.m.rotation.z += d.spin.z * dt;
    const gy = heightAt(d.m.position.x, d.m.position.z) + .3;
    if (d.m.position.y < gy) { d.m.position.y = gy; d.v.multiplyScalar(.45); d.v.y = Math.abs(d.v.y) * .5; d.spin.multiplyScalar(.6); }
    if (d.life < 1) d.m.position.y -= 2 * dt;
    if (d.life <= 0) scene.remove(d.m);
  }
  prune(debris, d => d.life > 0);
  updateRubble(dt);
  for (const e of emitters) { e.life -= dt; if (Math.random() < .6) fire(e.p, 1, e.spread, 1.5, 1.5, .8); if (Math.random() < .2) smoke(e.p.clone().add(V(0, 2.5, 0)), 1, 1, 2.5, 4, .08); }
  prune(emitters, e => e.life > 0);
}
