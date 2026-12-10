// Runtime do pacote de conteúdo v31.0:
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from './talents.js';
import { ARENA_TRIALS, DESERT_OBELISKS, act2ObjectiveText, trialMedal } from './content31calc.js';
import { clearEnemies, enemies, spawnEnemy } from '../enemies/enemies.js';
import { S, player, stats } from '../state.js';
import { banner, updateCrystals } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { battle } from '../enemies/battle.js';
import { rollItem } from './gear.js';
// @imports-end
// #3 Desafios Cronometrados da Arena
// #5 Ato 2 da História no Deserto (O Colosso das Areias)

meta.trials ??= {};
meta.act2Done ??= false;

// ---------- #3 Desafios Cronometrados da Arena ----------
export const trialState = { active: null, t: 0, kills0: 0, score0: 0, spawnT: 0 };

export function openArenaTrialsModal(onStart) {
  let ov = document.getElementById('trialov');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'trialov';
    ov.className = 'overlay';
    document.body.appendChild(ov);
  }
  ov.hidden = false;
  ov.innerHTML = `<h2>🏟️ Desafios da Arena</h2>
    <p class="small">Desafios cronometrados com medalhas de Bronze, Prata e Ouro.</p>
    <div style="display:flex;flex-direction:column;gap:8px;max-width:340px;margin:8px auto">
      ${ARENA_TRIALS.map(tr => {
        const best = meta.trials?.[tr.id] || 0;
        const m = best > 0 ? trialMedal(tr, best).label : '—';
        return `<button class="alt" data-tr="${tr.id}">${tr.icon} <b>${tr.name}</b> (${tr.dur}s)<br><small>${tr.desc} · Recorde: ${best} (${m})</small></button>`;
      }).join('')}
    </div>
    <button class="alt" id="trialclose">Fechar</button>`;
  for (const b of ov.querySelectorAll('[data-tr]')) b.onclick = () => {
    ov.hidden = true;
    if (onStart) onStart();
    setTimeout(() => startArenaTrial(b.dataset.tr), 250);
  };
  ov.querySelector('#trialclose').onclick = () => { ov.hidden = true; };
}

export function startArenaTrial(id) {
  const tr = ARENA_TRIALS.find(x => x.id === id);
  if (!tr) return;
  clearEnemies();
  trialState.active = tr;
  trialState.t = tr.dur;
  trialState.kills0 = stats.kills || 0;
  trialState.score0 = S.score || 0;
  trialState.spawnT = 0.5;
  banner(`${tr.icon} ${tr.name} iniciado! (${tr.dur}s)`, 3);
  sound.perk?.();
}

function finishArenaTrial() {
  const tr = trialState.active;
  if (!tr) return;
  const val = tr.kind === 'score' ? Math.max(0, (S.score || 0) - trialState.score0) : Math.max(0, (stats.kills || 0) - trialState.kills0);
  const res = trialMedal(tr, val);
  meta.trials[tr.id] = Math.max(meta.trials[tr.id] || 0, val);
  meta.crystals += res.reward;
  saveMeta();
  updateCrystals();
  trialState.active = null;
  banner(`🏟️ ${tr.name}: ${val} · ${res.label} (+${res.reward} 💎)`, 4);
  sound.win?.();
}

// ---------- #5 Ato 2 da História no Deserto ----------
export const act2 = { active: false, step: 0, prog: 0, kills0: 0, boss: null, obelisks: [] };
let obBuilt = false;

function buildDesertObelisks() {
  obBuilt = true;
  const geo = new THREE.CylinderGeometry(0.7, 1.15, 7.5, 6);
  const capGeo = new THREE.OctahedronGeometry(0.95);
  for (const o of DESERT_OBELISKS) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.7 });
    const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 2.2, 0.4) });
    const body = new THREE.Mesh(geo, mat); body.position.y = 3.75; body.castShadow = true; g.add(body);
    const gem = new THREE.Mesh(capGeo, gemMat); gem.position.y = 8.4; g.add(gem);
    const y = groundY(o.x, o.z);
    g.position.set(o.x, y, o.z);
    scene.add(g);
    act2.obelisks.push({ ...o, y, g, gem, done: false });
  }
}

export function startDesertAct2() {
  if (!obBuilt) buildDesertObelisks();
  clearEnemies();
  act2.active = true;
  act2.step = 0;
  act2.prog = 0;
  act2.kills0 = stats.kills || 0;
  act2.boss = null;
  for (const o of act2.obelisks) { o.done = false; o.gem.material.color.setRGB(3.5, 2.2, 0.4); }
  // leva o jogador para a entrada do Deserto de Areia Rubra
  player.x = 535; player.z = 0; player.jump = 0; player.vy = 0;
  // invoca patrulha inicial do deserto
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    spawnEnemy(i % 2 ? 'knight' : 'archer', 600 + Math.cos(a) * 24, Math.sin(a) * 24);
  }
  banner('🏜️ Ato 2: Patrulha das Dunas — derrote 6 guardiões no Deserto!', 4);
  sound.perk?.();
}

export function content31HudLines() {
  const out = [];
  if (trialState.active) {
    const tr = trialState.active;
    const val = tr.kind === 'score' ? Math.max(0, (S.score || 0) - trialState.score0) : Math.max(0, (stats.kills || 0) - trialState.kills0);
    out.push(`${tr.icon} ${tr.name}: ${Math.ceil(trialState.t)}s · ${val}`);
  }
  if (act2.active) out.push(act2ObjectiveText(act2));
  return out;
}

export function updateContent31(dt) {
  // #3 Desafio da Arena
  if (trialState.active && S.playing && !S.paused) {
    trialState.t -= dt;
    trialState.spawnT -= dt;
    if (trialState.spawnT <= 0 && enemies.filter(e => e.alive).length < 7) {
      trialState.spawnT = 2.6;
      const a = Math.random() * Math.PI * 2;
      const kinds = ['goblin', 'knight', 'archer', 'slime'];
      spawnEnemy(kinds[Math.floor(Math.random() * kinds.length)], player.x + Math.cos(a) * 26, player.z + Math.sin(a) * 26);
    }
    if (trialState.t <= 0) finishArenaTrial();
  }

  // #5 Ato 2 no Deserto
  if (!act2.active || !S.playing || S.paused) return;
  for (const o of act2.obelisks) {
    o.g.visible = !S.dungeon && !S.ar;
    o.gem.rotation.y += dt * 1.8;
  }
  if (act2.step === 0) {
    act2.prog = Math.min(6, Math.max(0, (stats.kills || 0) - act2.kills0));
    if (act2.prog >= 6) {
      act2.step = 1; act2.prog = 0;
      banner('🏜️ Cap. 2: Relíquias Enterradas — chegue perto dos 3 Obeliscos do Deserto!', 4);
      sound.perk?.();
    }
  } else if (act2.step === 1) {
    for (const o of act2.obelisks) {
      if (!o.done && Math.hypot(player.x - o.x, player.z - o.z) < 9) {
        o.done = true;
        o.gem.material.color.setRGB(0.6, 3.8, 1.4);
        act2.prog++;
        sound.perk?.();
        banner(`🏜️ Obelisco ativado (${act2.prog}/3)!`, 2.5);
      }
    }
    if (act2.prog >= 3) {
      act2.step = 2; act2.prog = 0;
      const bx = 680, bz = 0;
      act2.boss = spawnEnemy('golem', bx, bz);
      if (act2.boss) {
        act2.boss.huge = true; act2.boss.hp = act2.boss.maxHp = 220;
        act2.boss.name = 'Colosso das Areias';
        act2.boss.g.scale.setScalar(1.85);
        battle.boss = act2.boss;
      }
      banner('🏜️ Cap. 3: O Colosso das Areias despertou!', 4);
    }
  } else if (act2.step === 2 && act2.boss && !act2.boss.alive) {
    act2.active = false; act2.prog = 1;
    meta.act2Done = true;
    meta.crystals += 60;
    const epic = rollItem(null, 2);
    if (meta.inv.length < 24) meta.inv.push(epic);
    saveMeta(); updateCrystals();
    banner('🏆 Ato 2 concluído! Colosso das Areias derrotado! +60 💎 + item Épico!', 5);
    sound.win?.();
  }
}
