// Modo Duelo contra o computador (inspirado no duelo do Small Magic).
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from '../meta/talents.js';
import { ARENA, DUEL_DIFFS, FOE, duelReward, endRound, iWonMatch, keepRange, lead, newMatch, pickAttack, splash } from './duelcalc.js';
import { scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { learn } from '../meta/book.js';
import { tgt } from '../ui/target.js';
import { clearEnemies, damageEnemy, spawnEnemy } from '../enemies/enemies.js';
import { S, player, stats } from '../state.js';
import { animateWizard, buildWizard } from '../net/coop.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { damagePlayer } from '../player.js';
import { shockRing } from '../fx/spellfx.js';
import { isBeamClashActive, triggerBeamClash } from './epic36.js';
import { checkMirrorReflect } from './epic37.js';
import { levelPower } from '../meta/skill_tree.js';
import { lvl } from '../meta/progress.js';
// @imports-end
//
// COMO É
//   Menu → ⚔️ Duelo → escolha o rival (Aprendiz, Mestre ou Arquimago). Melhor de 3 rodadas numa arena
//   circular perto do lago. Você usa as suas magias normais; o rival é travado como alvo no início de
//   cada rodada (quadro com a vida dele no topo).
// O RIVAL (inimigo "de verdade" no sistema de inimigos, então TODAS as suas magias acertam nele,
//   congelam, empurram, levantam no tornado...). Mas a cabeça dele é daqui:
//   - circula em volta de você, mantendo 11 a 20 m (keepRange), trocando de lado de vez em quando;
//   - quando você lança uma magia, pode REAGIR: esquiva lateral (dash) ou escudo de 1,2 s;
//   - ataca com 3 magias, sempre com AVISO (o orbe do cajado brilha antes): ⚡ raio rápido,
//     🔥 bola de fogo que mira onde você VAI estar, ❄️ gelo que marca o chão e prende quem ficar ali.
//   A dificuldade muda a vida dele, a chance de reagir, o erro de mira e a força dos golpes (duelcalc.js).
// Ele usa e.dummy = true: o laço normal dos inimigos não mexe nele (nem anda, nem ataca), e a morte
//   de um "dummy" não dá pontos nem XP. Quem move e desenha é updateDuel.

const D = { on: false, m: null, diffId: 'mestre', e: null, cds: { bolt: 1.5, fire: 2.5, frost: 4, ward: 0 }, think: 0, strafe: 1, strafeT: 2,
  dash: null, wardT: 0, castSeen: false, lastCast: 0, tele: null, shots: [], zones: [], fx: [], ring: null, bubble: null, hud: null, pv: { x: 0, z: 0 }, lp: null, said: 0 };
const _v = new THREE.Vector3();
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
export const duelOn = () => D.on;
export const duelDbg = D; // só para testes (window.__reino com ?debug)

// ---------- escolha do rival ----------
export function openDuelPicker(onPick, onCancel) {
  let el = document.getElementById('duelpick');
  if (!el) { el = document.createElement('div'); el.id = 'duelpick'; el.className = 'overlay'; document.body.appendChild(el); }
  const rec = meta.duel || {};
  el.innerHTML = `<h2>⚔️ Duelo</h2><p class="small">Melhor de 3 contra um mago do computador. Ele circula, desvia, levanta escudo e avisa antes de atacar: o orbe do cajado brilha. Fique de olho e saia do lugar!</p>
    ${Object.entries(DUEL_DIFFS).map(([id, d]) => `<button class="mode" data-d="${id}"><i>${d.icon}</i><b>${d.name}</b><small>${d.hp} de vida · prêmio ${duelReward(id, today(), rec)} 💎${rec.best?.[id] ? ` · vitórias: ${rec.best[id]}` : ''}</small></button>`).join('')}
    <button class="alt" id="duelback">Voltar</button>`;
  el.hidden = false;
  for (const b of el.querySelectorAll('[data-d]')) b.onclick = () => { el.hidden = true; onPick(b.dataset.d); };
  el.querySelector('#duelback').onclick = () => { el.hidden = true; onCancel?.(); };
}

// ---------- partida ----------
export function startDuel(diffId) {
  stopDuel();
  D.on = true; D.diffId = DUEL_DIFFS[diffId] ? diffId : 'mestre'; D.m = newMatch(D.diffId); D.said = 0;
  if (!D.ring) {
    D.ring = new THREE.Mesh(new THREE.TorusGeometry(ARENA.r, .18, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, .7, 3), transparent: true, opacity: .7, fog: false }));
    D.ring.rotation.x = -Math.PI / 2; scene.add(D.ring);
  }
  D.ring.visible = true; D.ring.position.set(ARENA.x, groundY(ARENA.x, ARENA.z) + .3, ARENA.z);
  if (!D.hud) { D.hud = document.createElement('div'); D.hud.id = 'duelhud'; document.body.appendChild(D.hud); }
  D.hud.hidden = false;
  placeRound(); learn('duel');
}
export function stopDuel() {
  if (!D.on) return;
  D.on = false; clearShots(); if (D.ring) D.ring.visible = false; if (D.hud) D.hud.hidden = true; if (D.bubble) D.bubble.visible = false;
  D.e = null; tgt.e = null;
}
function disposeMesh(m) { if (!m) return; scene.remove(m); m.geometry?.dispose?.(); m.material?.dispose?.(); }
function clearShots() { for (const s of [...D.shots, ...D.zones, ...D.fx]) disposeMesh(s.mesh); D.shots.length = D.zones.length = D.fx.length = 0; D.tele = null; }
function placeRound() {
  clearShots(); clearEnemies();
  Object.assign(player, { x: ARENA.x, z: ARENA.z + 15, yaw: 0, rooted: 0, pushX: 0, pushZ: 0 }); player.lastX = player.x; player.lastZ = player.z;
  Object.assign(stats, { hp: stats.maxHp, mp: 100 });
  D.lp = { x: player.x, z: player.z };
  D.e = spawnRival(ARENA.x, ARENA.z - 15);
  Object.assign(D.cds, { bolt: 1.2, fire: 2.2, frost: 3.5, ward: 0 }); D.wardT = 0; D.dash = null; D.think = .5; D.castSeen = false;
  D.m.phase = 'count'; D.m.t = 3.2; D.said = 4;
}
function spawnRival(x, z) {
  const d = DUEL_DIFFS[D.diffId], e = spawnEnemy('archer', { x, z }); if (!e) return null;
  e.dummy = true; e.points = 0; e.duelist = true; e.maxHp = e.hp = Math.round(d.hp * 1.5 * levelPower(lvl.level)); e.label = `${d.icon} Mago ${d.name}`; e.icon = ''; e.tip = 'Quando o orbe brilhar, saia do lugar. Ataque logo depois do escudo dele sumir.';
  for (const c of e.g.children) c.visible = false; // esconde o arqueiro: o corpo é o boneco de mago
  const w = buildWizard(); e.g.add(w); e.wiz = w;
  try { w.userData.robe.color.set('#1f2937'); w.userData.hat.color.set('#111827'); w.userData.orb.material.color.setRGB(4, .6, 1.4); } catch { /* ok */ }
  e.mats = []; w.traverse(o => { if (o.material?.emissive) e.mats.push(o.material); }); // o clarão de dano (flash) passa a acender o mago
  e.pos.set(x, groundY(x, z), z); e.g.position.copy(e.pos); e.g.rotation.y = 0;
  return e;
}

// o jogador "caiu": chamado por damagePlayer (player.js) no modo duelo, no lugar do fim de jogo
export function duelPlayerDown() { if (D.on) roundOver(false); }
function roundOver(iWon) {
  const m = D.m; if (m.phase !== 'fight') return;
  endRound(m, iWon); clearShots();
  if (m.over) return matchOver();
  banner(iWon ? `🏆 Rodada sua! (${m.me} × ${m.foe})` : `💀 Rodada do rival (${m.me} × ${m.foe})`, 2.4);
  sound[iWon ? 'perk' : 'hurt']?.();
}
function matchOver() {
  const m = D.m, won = iWonMatch(m), rec = meta.duel ??= {};
  let prize = 0;
  if (won) {
    prize = duelReward(D.diffId, today(), rec);
    if (rec.day !== today()) { rec.day = today(); rec.won = []; }
    if (!rec.won.includes(D.diffId)) rec.won.push(D.diffId);
    rec.best ??= {}; rec.best[D.diffId] = (rec.best[D.diffId] || 0) + 1;
    meta.crystals += prize; saveMeta(); sound.perk?.();
  }
  let el = document.getElementById('duelend');
  if (!el) { el = document.createElement('div'); el.id = 'duelend'; el.className = 'overlay'; document.body.appendChild(el); }
  const d = DUEL_DIFFS[D.diffId];
  el.innerHTML = `<h2>${won ? '🏆 Vitória!' : '💀 Derrota'}</h2><p>${won ? `Você venceu o ${d.icon} Mago ${d.name} por ${m.me} × ${m.foe}.` : `O ${d.icon} Mago ${d.name} venceu por ${m.foe} × ${m.me}.`}${prize ? ` +${prize} 💎` : ''}</p>
    <button class="mode" id="duelagain"><i>🔁</i><b>Revanche</b></button><button class="alt" id="duelother">Outro rival</button><button class="alt" id="duelquit">Voltar ao menu</button>`;
  el.hidden = false; S.paused = true;
  el.querySelector('#duelagain').onclick = () => { el.hidden = true; S.paused = false; startDuel(D.diffId); };
  el.querySelector('#duelother').onclick = () => { el.hidden = true; openDuelPicker(id => { S.paused = false; startDuel(id); }, () => { el.hidden = false; }); };
  el.querySelector('#duelquit').onclick = () => { el.hidden = true; S.paused = false; stopDuel(); duelHooks.quit?.(); };
}
export const duelHooks = { quit: null }; // main.js liga o "voltar ao menu"

// ---------- quadro a quadro ----------
export function updateDuel(dt, now) {
  if (!D.on || !S.playing) return;
  const m = D.m, d = DUEL_DIFFS[D.diffId];
  // velocidade do jogador (para o rival mirar com antecipação)
  const k = Math.min(1, dt * 6); D.pv.x += ((player.x - D.lp.x) / Math.max(dt, 1e-3) - D.pv.x) * k; D.pv.z += ((player.z - D.lp.z) / Math.max(dt, 1e-3) - D.pv.z) * k; D.lp.x = player.x; D.lp.z = player.z;
  // ninguém sai da arena: passou da borda, volta
  const pdx = player.x - ARENA.x, pdz = player.z - ARENA.z, pd = Math.hypot(pdx, pdz);
  if (pd > ARENA.r - .8) { player.x = ARENA.x + pdx / pd * (ARENA.r - .8); player.z = ARENA.z + pdz / pd * (ARENA.r - .8); }
  D.hud.textContent = `⚔️ Você ${m.me} × ${m.foe} ${d.icon} ${d.name} · Rodada ${m.round}`;
  if (m.phase === 'count' || m.phase === 'between') {
    m.t -= dt;
    if (m.phase === 'between') { if (m.t <= 0) placeRound(); return; }
    const n = Math.ceil(m.t - .2);
    if (n < D.said && n >= 0) { D.said = n; banner(n > 0 ? String(n) : '⚔️ Lutem!', .8); if (n === 0) { m.phase = 'fight'; if (D.e?.alive) tgt.e = D.e; } }
    rivalPose(dt, 0);
    return;
  }
  if (m.phase !== 'fight') return;
  const e = D.e;
  if (!e || !e.alive) { roundOver(true); return; }
  updateShots(dt, d);
  // estados que travam o rival: segurado na telecinese, no ar (tornado/arremesso), congelado, atordoado
  if (e.held) { e.g.position.copy(e.pos); return; }
  const gy = groundY(e.pos.x, e.pos.z);
  if (e.air) { e.vel.y -= 20 * dt; e.pos.addScaledVector(e.vel, dt); if (e.pos.y <= gy) { e.pos.y = gy; e.air = false; e.vel.set(0, 0, 0); e.stun = .8; } e.g.position.copy(e.pos); return; }
  if (e.frozen > 0) { e.frozen -= dt; if (e.frozen <= 0 && e.shell) { e.g.remove(e.shell); e.shell = null; } return; }
  e.stun = Math.max(0, (e.stun || 0) - dt); e.chill = Math.max(0, (e.chill || 0) - dt * .3);
  for (const c in D.cds) D.cds[c] -= dt;
  D.wardT = Math.max(0, D.wardT - dt); e.duelWard = D.wardT; showBubble(e);
  const dx = player.x - e.pos.x, dz = player.z - e.pos.z, dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist;
  // decisões (a cada "think" segundos: quanto mais difícil, mais rápido ele pensa)
  // você lançou uma magia? (castT pula para .42 no lançamento). Guardamos o "evento" até a próxima decisão,
  // senão um rival que pensa devagar perderia a janela de reação.
  if ((player.castT || 0) > (D.lastCast || 0) + .1) D.castSeen = true; D.lastCast = player.castT || 0;
  if ((D.think -= dt) <= 0) {
    D.think = d.think * (.8 + Math.random() * .4);
    if ((D.strafeT -= d.think) <= 0) { D.strafe = -D.strafe; D.strafeT = 1.5 + Math.random() * 2; }
    if (D.castSeen && e.stun <= 0) { // você acabou de lançar: ele reage?
      D.castSeen = false; const r = Math.random();
      if (r < d.dodge) { const s = Math.random() < .5 ? 1 : -1; D.dash = { x: -uz * s * 19, z: ux * s * 19, t: .22 }; dust(e.pos, 4, 1.2, 2); }
      else if (r < d.dodge + d.ward && D.cds.ward <= 0) { D.wardT = 1.2; D.cds.ward = 4.5; sound.block?.(); }
    }
    if (!D.tele && e.stun <= 0) {
      const kind = pickAttack(D.cds, dist, Math.random());
      if (kind) { D.tele = { kind, t: FOE[kind].tele }; D.cds[kind] = FOE[kind].cd * (.85 + Math.random() * .3); e.wiz.userData.castT = .5; }
    }
  }
  // movimento: circular + manter distância + esquiva + empurrões das suas magias
  const slow = (1 - Math.min(.7, e.chill * .7)) * (e.stun > 0 ? 0 : 1), range = keepRange(dist);
  let vx = (-uz * D.strafe * 4.2 + ux * range * 3.6) * slow, vz = (ux * D.strafe * 4.2 + uz * range * 3.6) * slow;
  if (D.dash) { vx += D.dash.x; vz += D.dash.z; if ((D.dash.t -= dt) <= 0) D.dash = null; }
  e.knock.multiplyScalar(Math.pow(.04, dt));
  e.pos.x += (vx + e.knock.x) * dt; e.pos.z += (vz + e.knock.z) * dt;
  const edx = e.pos.x - ARENA.x, edz = e.pos.z - ARENA.z, ed = Math.hypot(edx, edz);
  if (ed > ARENA.r - 1.5) { e.pos.x = ARENA.x + edx / ed * (ARENA.r - 1.5); e.pos.z = ARENA.z + edz / ed * (ARENA.r - 1.5); D.strafe = -D.strafe; }
  e.pos.y = groundY(e.pos.x, e.pos.z);
  rivalPose(dt, Math.hypot(vx, vz));
  // aviso e disparo
  if (D.tele) {
    D.tele.t -= dt; staffTip(e, _v);
    if (Math.random() < .6) glow.add(_v.x, _v.y, _v.z, rv(.6), rand(.2, 1), rv(.6), .35, .35, .05, D.tele.kind === 'fire' ? [4, 1.4, .3] : D.tele.kind === 'frost' ? [1.4, 2.6, 4] : [2.6, 2.4, 6], [.4, .3, .8], 1, .1, 0);
    if (D.tele.t <= 0) { fire(e, D.tele.kind, d, dist); D.tele = null; }
  }
}
function rivalPose(dt, speed) {
  const e = D.e; if (!e?.alive) return;
  e.g.position.copy(e.pos); e.g.rotation.y = Math.atan2(player.x - e.pos.x, player.z - e.pos.z);
  e.wiz.userData.castT = Math.max(0, (e.wiz.userData.castT || 0) - dt);
  animateWizard(e.wiz, { speed, dt, castT: e.wiz.userData.castT });
}
function staffTip(e, out) { return out.set(e.pos.x + Math.sin(e.g.rotation.y) * .6, e.pos.y + 2.2, e.pos.z + Math.cos(e.g.rotation.y) * .6); }
function showBubble(e) {
  if (!D.bubble) { D.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 1.4, 3), transparent: true, opacity: .28, depthWrite: false, fog: false })); scene.add(D.bubble); }
  D.bubble.visible = D.wardT > 0; if (D.wardT > 0) D.bubble.position.set(e.pos.x, e.pos.y + 1.2, e.pos.z);
}
const hurt = (n, e) => damagePlayer(n, { pos: e.pos });
function fire(e, kind, d, dist) {
  const F = FOE[kind], from = staffTip(e, new THREE.Vector3());
  if (kind === 'bolt') { // raio: instantâneo, mas mira onde você estava no começo do aviso (dá para sair)
    const t = lead(player, D.pv, 0, d.aim * 1.3, Math.random(), Math.random()), hit = Math.hypot(player.x - t.x, player.z - t.z) < 1.7;
    const to = new THREE.Vector3(t.x, groundY(t.x, t.z) + 1.2, t.z), len = from.distanceTo(to);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, len, 5, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 7), fog: false }));
    beam.position.copy(from).lerp(to, .5); beam.lookAt(to); scene.add(beam); D.fx.push({ mesh: beam, t: .14 });
    sparks(to, 12, [2, 2, 6], 6); sound.zap?.();
    if (hit) hurt(F.dmg * d.dmgMul, e);
  } else if (kind === 'fire') { // bola de fogo: projétil que mira onde você VAI estar
    const t = lead(player, D.pv, dist / F.speed, d.aim, Math.random(), Math.random());
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, .3), fog: false }));
    mesh.position.copy(from); scene.add(mesh);
    const to = new THREE.Vector3(t.x, groundY(t.x, t.z) + .6, t.z), dir = to.clone().sub(from), L = dir.length(); dir.normalize();
    D.shots.push({ mesh, dir, left: L + 2, F, d, e });
  } else { // gelo: marca o chão onde você vai estar; quem ficar dentro quando estoura toma dano e fica preso
    const t = lead(player, D.pv, F.tele * .6, d.aim * .8, Math.random(), Math.random());
    const mesh = new THREE.Mesh(new THREE.RingGeometry(F.r - .25, F.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.4, 4), transparent: true, opacity: .8, depthWrite: false, fog: false }));
    mesh.position.set(t.x, groundY(t.x, t.z) + .15, t.z); scene.add(mesh);
    D.zones.push({ mesh, x: t.x, z: t.z, t: .9, F, d, e });
  }
}
function updateShots(dt, d) {
  for (const s of D.shots) {
    const step = s.F.speed * dt; s.mesh.position.addScaledVector(s.dir, step); s.left -= step;
    if (Math.random() < .7) glow.add(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, rv(.5), rv(.5), rv(.5), .4, .3, .05, [4, 1.4, .3], [1, .2, .05], 1, .1, 0);
    const p = s.mesh.position, distP = Math.hypot(player.x - p.x, player.z - p.z), near = distP < 1.3, ground = p.y <= groundY(p.x, p.z) + .2;
    if (checkMirrorReflect(p, s.F.dmg * s.d.dmgMul, s.e)) { disposeMesh(s.mesh); s.done = true; continue; }
    if ((player.castT || 0) > 0.32 && distP < 18 && distP > 3 && !isBeamClashActive() && s.e?.alive) {
      disposeMesh(s.mesh); s.done = true;
      triggerBeamClash(s.e.pos, () => { if (s.e?.alive) damageEnemy(s.e, 14, player, 18); });
      continue;
    }
    if (near || ground || s.left <= 0) {
      const dd = Math.hypot(player.x - p.x, player.z - p.z), n = splash(s.F.dmg, dd, s.F.r) * s.d.dmgMul;
      if (n > 0) hurt(n, s.e);
      sparks(p.clone(), 22, [4, 1.5, .3], 8); shockRing(p.clone(), [4, 1.5, .3], .4, s.F.r, .35); sound.boom?.();
      disposeMesh(s.mesh); s.done = true;
    }
  }
  for (const z of D.zones) {
    z.t -= dt; z.mesh.material.opacity = .5 + Math.sin(z.t * 30) * .3;
    if (z.t <= 0) {
      if (Math.hypot(player.x - z.x, player.z - z.z) < z.F.r) { hurt(z.F.dmg * z.d.dmgMul, z.e); player.rooted = Math.max(player.rooted || 0, z.F.root); banner('❄️ Preso no gelo!', .9); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; glow.add(z.x + Math.cos(a) * z.F.r * .8, groundY(z.x, z.z) + .5, z.z + Math.sin(a) * z.F.r * .8, 0, rand(2, 5), 0, .5, .5, .1, [1.5, 2.6, 4], [.4, .8, 1.4], 1, .2, 0); }
      disposeMesh(z.mesh); z.done = true;
    }
  }
  for (const f of D.fx) if ((f.t -= dt) <= 0) { disposeMesh(f.mesh); f.done = true; }
  for (const L of [D.shots, D.zones, D.fx]) for (let i = L.length - 1; i >= 0; i--) if (L[i].done) L.splice(i, 1);
}
