// Eventos surpresa no modo livre: a cada 1,5 a 3 minutos, algo acontece no reino.
// @imports-begin
import * as THREE from 'three';
import { rand, rv } from '../core/math.js';
import { banner, popNumber } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { stat } from '../meta/stats.js';
import { enemies, objective, spawnEnemy } from '../enemies/enemies.js';
import { S, player } from '../state.js';
import { day } from '../core/daynight.js';
import { scene } from '../core/engine.js';
import { earn, meta, saveMeta } from '../meta/talents.js';
import { seasonState } from './seasons.js';
import { updateSeasonDeco } from './seasondeco.js';
import { mission } from '../meta/missions.js';
import { V, distXZ } from '../core/util.js';
import { heightAt } from './terrain.js';
import { launchMeteorAt } from '../magic/spells.js';
import { flashLight, glow } from '../fx/particles.js';
import { Kit, M, boxGeo } from '../core/materials.js';
import { ROAD_SEGS } from './mapdata.js';
import { toast } from '../meta/achievements.js';
import { coop, peers } from '../net/coop.js';
import { connectedPeers } from '../net/peers.js';
import { WORLD_BOSS_TIMEOUT_S, bossSpawnPoint, bossStats, raidSpec, raidWeekKey, worldBossSpec } from './worldboss.js';
import { addXp } from '../meta/progress.js';
import { battle } from '../enemies/battle.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { weekKey } from '../core/seed.js';
import { SLOT, rollItem } from '../meta/gear.js';
// @imports-end
export const EVENTS = {
  invasion: { icon: '⚔️', name: 'Invasão na vila', desc: 'Inimigos atacam a vila! Derrote todos.' },
  starfall: { icon: '🌠', name: 'Chuva de estrelas', desc: 'Estrelas caem do céu. Pegue os fragmentos que brilham!' },
  eclipse: { icon: '🌑', name: 'Eclipse', desc: 'O sol sumiu e os espectros saíram. Pontos em dobro!' },
  golden: { icon: '✨', name: 'Espírito dourado', desc: 'Um espírito dourado foge com tesouros. Pegue-o em 40 s!' },
  caravan: { icon: '🛒', name: 'Caravana atacada', desc: 'Bandidos cercam uma caravana na estrada. Salve-a!' },
  rift: { icon: '🌀', name: 'Fenda aberta', desc: 'Um portal abriu perto de você. Feche-o antes que vire uma invasão!' },
  worldboss: { icon: '👑', name: 'Chefe de mundo', desc: 'Um colosso apareceu no reino! Derrote-o para ganhar cristais e XP.' }
};
// carrocinha simples da caravana (some no fim do evento)
function caravanModel() {
  const k = new Kit();
  k.add(boxGeo(1.6, .8, 3, 1), M.wood, 0, 1, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) k.add(new THREE.CylinderGeometry(.55, .55, .14, 12).rotateZ(Math.PI / 2), M.wood, s * .9, .55, z);
  k.add(boxGeo(1.4, .9, 1.4, 1), M.sail, 0, 1.85, .3);
  return k.build();
}
export const ev = { cur: null, t: 0, next: rand(25, 40), mobs: [], shards: [], prevCycle: null };
const shardMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.5, 1.2) }), shardGeo = new THREE.OctahedronGeometry(.4);
function start(id) {
  const E = EVENTS[id]; ev.cur = id; ev.t = 0; ev.mobs = []; banner(`${E.icon} ${E.name}! ${E.desc}`, 4); sound.roar?.(); stat('events', 1);
  if (id === 'invasion') for (let i = 0; i < 7; i++) { const e = spawnEnemy(['knight', 'archer', 'knight', 'wisp', 'golem', 'knight', 'archer'][i], { x: rv(40), z: rv(40) - 60 }); if (e) ev.mobs.push(e); }
  if (id === 'eclipse') { ev.prevCycle = S.dayCycle; S.dayCycle = false; ev.prevT = day.t; day.t = .97; for (let i = 0; i < 5; i++) { const e = spawnEnemy('wisp'); if (e) ev.mobs.push(e); } }
  if (id === 'caravan') {
    const seg = ROAD_SEGS[Math.floor(Math.random() * ROAD_SEGS.length)], t = rand(.3, .7);
    const x = seg[0][0] + (seg[1][0] - seg[0][0]) * t, z = seg[0][1] + (seg[1][1] - seg[0][1]) * t, y = heightAt(x, z);
    const g = caravanModel(); g.position.set(x, y, z); g.rotation.y = Math.atan2(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]); scene.add(g);
    ev.cart = { g, x, y, z, hp: 80, max: 80, radius: 2.4, alive: true, hit(d) { this.hp -= d; if (this.hp <= 0) this.alive = false; } };
    objective.target = ev.cart;
    for (let i = 0; i < 6; i++) { const e = spawnEnemy(['knight', 'archer', 'assassin', 'knight', 'archer', 'bat'][i], { x: x + rv(14), z: z + rv(14) }); if (e) ev.mobs.push(e); }
  }
  if (id === 'rift') {
    const a = rand(0, Math.PI * 2), e = spawnEnemy('portal', { x: player.x + Math.cos(a) * 45, z: player.z + Math.sin(a) * 45 });
    if (e) { e.minions = ['bat', 'skeleton']; e.special = 4; ev.mobs.push(e); }
  }
  if (id === 'golden') { const e = spawnEnemy('wisp', { x: player.x + rv(30), z: player.z + rv(30) }); if (e) { e.golden = true; e.speed *= 1.6; e.hp = e.maxHp = 3; e.mats.forEach(m => m.emissive?.setRGB(2, 1.6, .3)); e.g.scale.setScalar(1.3); ev.mobs.push(e); } }
  if (id === 'worldboss') { // chefe de mundo: no coop, o Colosso Ancião (maior, mais difícil, mais forte)
    const players = coop.on ? connectedPeers(peers).length + 1 : 1, spec = ev.raidSpec || worldBossSpec(players); ev.raidSpec = null; // raide semanal usa a ficha dele
    const at = bossSpawnPoint(player.x, player.z, rand(0, Math.PI * 2));
    const b = spawnEnemy('boss', at);
    if (b) { const s = bossStats(b.maxHp, b.dmg, spec); b.hp = b.maxHp = s.hp; b.dmg = s.dmg; b.g.scale.multiplyScalar(spec.scale); b.radius *= spec.scale; b.height *= spec.scale; b.worldBoss = true; b.bossLabel = spec.name; battle.boss = b; ev.boss = b; ev.spec = spec; ev.mobs.push(b); // a barra grande do chefe (HUD) mostra o chefe de mundo, com o nome certo (Colosso do Mundo / Ancião)
      const bp = V(at.x, heightAt(at.x, at.z), at.z); beam(bp, [6, 5, 2], 130, 7, 1.4); shockRing(bp, [6, 5, 2], 2, 34, 1.2, .4); flashLight(bp.clone().add(V(0, 12, 0)), '#ffe9a8', 3000, 1.2); // coluna de luz dourada no surgimento
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, .7), transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.scale.setScalar(2.6); scene.add(halo); ev.bossHalo = halo; ev.bossRingT = 0; // halo dourado flutuando sobre a cabeça (segue o chefe no updateEvents)
    }
  }
}
function end(win, reward = 0) {
  const E = EVENTS[ev.cur];
  if (ev.cur === 'eclipse') { S.dayCycle = ev.prevCycle ?? true; day.t = ev.prevT ?? .3; }
  for (const s of ev.shards) scene.remove(s.m); ev.shards = [];
  if (ev.cart) { scene.remove(ev.cart.g); ev.cart.g.traverse(o => o.geometry?.dispose()); if (objective.target === ev.cart) objective.target = null; ev.cart = null; }
  if (ev.cur === 'rift') for (const e of ev.mobs) if (e.alive && e.role === 'portal') e.special = 999; // portal esquecido para de soltar inimigos
  if (win && reward) { const n = earn(0, reward); banner(`${E.icon} ${E.name}: concluído! +${n} 💎`, 3); sound.perk(); }
  else if (!win) banner(`${E.icon} ${E.name} acabou`, 2);
  if (win) { // semana da festa (item 30): vencer o evento da estação desbloqueia a cor de corte dela
    const st = seasonState();
    if (st.festival && st.event === ev.cur) {
      meta.seasons ??= {};
      if (!meta.seasons[st.id]) { meta.seasons[st.id] = true; saveMeta(); banner(`🎉 ${st.festival}: nova cor de corte desbloqueada — ${st.cutLabel}!`, 4); sound.perk(); }
    }
  }
  if (ev.cur === 'worldboss' && ev.boss?.alive && !win) { ev.boss.alive = false; ev.boss.hp = 0; scene.remove(ev.boss.g); } // sem vitória o chefe some (não fica vagando pelo mapa)
  if (ev.bossHalo) { scene.remove(ev.bossHalo); ev.bossHalo.geometry.dispose(); ev.bossHalo.material.dispose(); ev.bossHalo = null; } // halo dourado some com o chefe
  if (ev.boss && battle.boss === ev.boss) battle.boss = null; // a barra grande do chefe some com ele
  ev.cur = null; ev.next = rand(45, 75); mission.text = ''; mission.marker = null; mission.bar = null; // antes 90-180 s: o modo Livre ficava parado demais
  ev.boss = null; ev.spec = null; // chefe de mundo: limpa a referência ao derrotar ou ao acabar
}
// v27: chefe da semana — chamado pelo Diário. Só no modo livre, sem outro evento rolando, uma vez por semana.
export const raidReady = () => meta.raidWeek !== raidWeekKey();
export function startRaid() {
  if (ev.cur || S.mode !== 'free' || S.dungeon || !S.playing) return 'busy';
  if (!raidReady()) return 'done';
  ev.raidSpec = raidSpec(raidWeekKey()); start('worldboss'); return 'ok';
}
export function stopEvent() { if (ev.cur) end(false); }
let festivalToasted = ''; // avisa a festa uma vez por sessão
export function updateEvents(dt) {
  updateSeasonDeco(); // a vila decora na semana da festa, em qualquer modo
  const st = seasonState();
  if (st.festival && festivalToasted !== st.id) { festivalToasted = st.id; toast(`${st.icon} ${st.festival}`, 'Semana da festa na vila: o evento da estação é garantido — vença e ganhe a cor de corte!'); }
  if (S.firstRun) return; // primeira aventura: mundo calmo
  const free = S.playing && S.mode === 'free' && !mission.cur && !S.dungeon && !S.tutorial;
  if (!free) { if (ev.cur) end(false); return; }
  if (!ev.cur) { if ((ev.next -= dt) <= 0) { const ids = Object.keys(EVENTS); start(st.festival ? st.event : ids[Math.floor(Math.random() * ids.length)]); }; return; } // na semana da festa, o evento da estação é garantido
  ev.t += dt;
  const alive = ev.mobs.filter(e => e.alive);
  if (ev.cur === 'invasion') {
    mission.text = `⚔️ Invasão: ${alive.length} inimigos na vila`; mission.marker = alive[0] ? { x: alive[0].pos.x, z: alive[0].pos.z } : null;
    if (!alive.length) end(true, 8); else if (ev.t > 180) end(false);
  } else if (ev.cur === 'starfall') {
    if (ev.t < 30 && Math.random() < dt * 1.2) { // estrela cai e deixa um fragmento
      const p = V(player.x + rv(60), 0, player.z + rv(60)); p.y = heightAt(p.x, p.z);
      launchMeteorAt?.(p);
      setTimeout(() => { const m = new THREE.Mesh(shardGeo, shardMat); m.position.copy(p).add(V(0, 1, 0)); scene.add(m); ev.shards.push({ m, p }); }, 1500);
    }
    for (const s of ev.shards) { s.m.rotation.y += dt * 2; s.m.position.y = s.p.y + 1 + Math.sin(ev.t * 3) * .2; if (Math.hypot(player.x - s.p.x, player.z - s.p.z) < 2.2) { s.taken = true; scene.remove(s.m); earn(0, 1); popNumber(s.p.clone().add(V(0, 2, 0)), '+1 💎', '#fde68a'); sound.perk(); } }
    ev.shards = ev.shards.filter(s => !s.taken);
    const near = ev.shards.reduce((b, s) => !b || distXZ(s.p, player) < distXZ(b.p, player) ? s : b, null);
    mission.text = `🌠 Chuva de estrelas: pegue os fragmentos (${Math.max(0, Math.ceil(30 - ev.t))}s)`; mission.marker = near ? { x: near.p.x, z: near.p.z } : null;
    if (ev.t > 45) end(true, 0);
  } else if (ev.cur === 'eclipse') {
    S.eventScore = 2; mission.text = `🌑 Eclipse: pontos em dobro (${Math.ceil(60 - ev.t)}s)`;
    if (alive.length < 4 && Math.random() < dt * .5) { const e = spawnEnemy('wisp'); if (e) ev.mobs.push(e); }
    if (ev.t > 60) { S.eventScore = 1; end(true, 5); }
  } else if (ev.cur === 'caravan') {
    const c = ev.cart; if (!c.alive) { banner('🛒 A caravana foi saqueada...', 2.5); return end(false); }
    mission.text = `🛒 Salve a caravana: ${alive.length} bandidos`; mission.marker = { x: c.x, z: c.z }; mission.bar = { label: 'Caravana', frac: c.hp / c.max };
    if (!alive.length) { mission.bar = null; end(true, 10); } else if (ev.t > 150) end(false);
  } else if (ev.cur === 'rift') {
    const p = ev.mobs[0];
    if (!p?.alive) { const left = alive.filter(e => e.role !== 'portal').length; mission.text = `🌀 Fenda fechada! Restam ${left} criaturas`; mission.marker = null; if (!left) end(true, 10); else if (ev.t > 120) end(true, 5); return; }
    mission.text = `🌀 Feche a fenda (${Math.max(0, Math.ceil(60 - ev.t))}s)`; mission.marker = { x: p.pos.x, z: p.pos.z };
    for (const e of enemies) if (e.alive && !ev.mobs.includes(e) && distXZ(e.pos, p.pos) < 8) ev.mobs.push(e); // o que saiu do portal conta para o evento
    if (ev.t > 60 && p.special < 4) p.special = 2.5; // demorou: a fenda acelera
    if (ev.t > 150) { banner('🌀 A fenda se estabilizou e sumiu...', 2.5); p.alive = false; p.hp = 0; scene.remove(p.g); return end(false); }
  } else if (ev.cur === 'golden') {
    const g = ev.mobs[0];
    mission.text = `✨ Pegue o espírito dourado (${Math.ceil(40 - ev.t)}s)`; mission.marker = g?.alive ? { x: g.pos.x, z: g.pos.z } : null;
    if (g?.alive && Math.random() < .6) glow.add(g.pos.x, g.pos.y + 1, g.pos.z, rv(1), rand(0, 2), rv(1), .8, .5, .1, [5, 4, 1], [1, .6, 0], 1, 0, 0);
    if (!g?.alive) end(true, 10); else if (ev.t > 40) { g.alive = false; scene.remove(g.g); end(false); }
  } else if (ev.cur === 'worldboss') { // chefe de mundo: aviso + marcador na bússola/minimapa (mission.marker); recompensa em cristais e XP
    const b = ev.boss, spec = ev.spec;
    if (b?.alive) { // presença do colosso: halo flutuando, pulso dourado aos pés e brasas subindo
      if (ev.bossHalo) { ev.bossHalo.position.set(b.pos.x, b.pos.y + b.height + 2 + Math.sin(ev.t * 2) * .5, b.pos.z); ev.bossHalo.scale.setScalar(2.6 + Math.sin(ev.t * 2) * .25); }
      if ((ev.bossRingT -= dt) <= 0) { ev.bossRingT = 2.5; shockRing(V(b.pos.x, b.pos.y, b.pos.z), [2.4, 1.8, .6], 1, b.radius * 2.5, 1, .3); }
      if (Math.random() < .5) glow.add(b.pos.x + rv(b.radius), b.pos.y + rand(0, b.height), b.pos.z + rv(b.radius), 0, rand(1, 3), 0, .8, .5, .1, [3, 2.2, .7], [.8, .4, .1], 1, 0, 0);
    }
    mission.text = b?.alive ? `${spec.name}: ${Math.ceil(Math.max(0, b.hp))} de vida` : '👑 Chefe de mundo derrotado!';
    mission.marker = b?.alive ? { x: b.pos.x, z: b.pos.z } : null;
    mission.bar = b?.alive ? { label: spec.name, frac: Math.max(0, b.hp / b.maxHp) } : null; // barra de vida do chefe (como a da caravana)
    if (b && !b.alive) {
      if (spec.raid) { // chefe da semana: marca a semana como feita e dá um item épico garantido
        meta.raidWeek = raidWeekKey(); if (meta.inv.length < 24) { const it = rollItem(null, 2); meta.inv.push(it); toast(`${SLOT[it.slot]} ${it.name}`, 'Épico · recompensa do chefe da semana'); } saveMeta();
      }
      end(true, spec.crystals); addXp(spec.xp); banner(`👑 ${spec.name} derrotado! +${spec.crystals} 💎 · +${spec.xp} XP`, 4);
    }
    else if (ev.t > WORLD_BOSS_TIMEOUT_S) { banner('👑 O Colosso sumiu na névoa...', 2.5); end(false); }
  }
}

export const startEvent = start; // testes e diagnóstico
