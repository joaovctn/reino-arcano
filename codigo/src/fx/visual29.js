// Atmosfera e polimento visual (v29.0):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { V } from '../core/util.js';
import { S, player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { flagAt } from '../world/terrain.js';
import { F_BUILD, F_ROAD, F_WATER, LAKE, WATER } from '../world/mapdata.js';
import { glow, smk } from './particles.js';
import { rand, rv } from '../core/math.js';
import { windField } from './physics.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { meta, saveMeta } from '../meta/talents.js';
import { weather } from '../core/weather.js';
import { day } from '../core/daynight.js';
import { magicPulse, tickMagicLight } from './magiclight.js';
import { aetherT } from './aether.js';
import { classState } from '../magic/class_skills.js';
import { updateSeasonLook } from '../world/season_look.js';
// @imports-end
// #11 Fitas de vento e folhas voando pelo ar (estilo Hyrule)
// #12 Luz dinâmica das magias (ilumina chão, árvores e mago na cor do elemento)
// #13 Cortar grama alta com Corte Dimensional / Onda solta folhas e recompensas
// #14 Postura/aura dinâmica do mago (vida baixa / combo alto)
// #15 Arco-íris sobre o lago depois da chuva

// ---------- #12 Luz dinâmica das magias ----------
const SPELL_COLORS = {
  fire: '#ff7a29', meteor: '#ff6a1a', ice: '#5eead4', storm: '#a78bfa', bolt: '#c4b5fd',
  earth: '#f59e0b', quake: '#f59e0b', pillar: '#fbbf24', rockfall: '#d97706',
  heal: '#4ade80', roots: '#22c55e', shield: '#38bdf8', slash: '#fde047', blink: '#e879f9'
};
export function flashSpellLight(kind, pos) {
  magicPulse(pos || V(player.x, groundY(player.x, player.z) + .8, player.z), SPELL_COLORS[kind] || '#fde68a', .55, .8); // a luz mora em fx/magiclight.js
}

// ---------- #13 Cortar grama alta com recompensas ----------
let lastGrassDrop = 0;
export function cutGrassAt(p, radius = 6) {
  if (S.dungeon || S.ar) return;
  const fl = flagAt(p.x, p.z);
  if (fl & (F_ROAD | F_WATER | F_BUILD)) return; // só onde há grama
  const gy = groundY(p.x, p.z);
  for (let i = 0; i < 14; i++) {
    smk.add(p.x + rv(radius * .7), gy + .3, p.z + rv(radius * .7), rv(4) + windField.x * .6, rand(2.5, 6), rv(4) + windField.z * .6, rand(.7, 1.3), .3, .15, [.28, .62, .16], [.2, .45, .12], 1, .9, 10);
  }
  const now = performance.now();
  if (now - lastGrassDrop > 7000 && Math.random() < .28) {
    lastGrassDrop = now;
    if (stats.hp < stats.maxHp * .85 && Math.random() < .5) {
      stats.hp = Math.min(stats.maxHp, stats.hp + 10);
      sound.pickup?.();
      banner('🌿 Achou energia na grama: +10 vida!', 1.6);
    } else {
      meta.crystals += 1; saveMeta();
      sound.pickup?.();
      banner('🌿 Achou +1 💎 escondido na grama!', 1.6);
    }
  }
}

// ---------- #15 Arco-íris depois da chuva ----------
let rainbow = null, rainbowT = 0, wasRaining = false;
function buildRainbow() {
  const g = new THREE.Group();
  const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#c084fc'];
  cols.forEach((c, i) => {
    const r = 135 - i * 2.8;
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(r, 1.5, 6, 48, Math.PI),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide })
    );
    g.add(m);
  });
  g.position.set(LAKE.x, WATER - 4, LAKE.z - 40);
  g.visible = false;
  scene.add(g);
  rainbow = g;
}

// ---------- #11 Fitas de vento e folhas + #14 Aura dinâmica ----------
let leafT = 0, auraT = 0;
export function updateVisual29(dt) {
  updateSeasonLook(dt); aetherT.value = (aetherT.value + dt) % 600; tickMagicLight(S.paused ? 0 : dt, classState.projectiles); // energia das magias andando e a luz que elas soltam

  if (!S.playing || S.paused) return;

  // #11 fitas de vento e folhas ao redor do jogador
  if (!S.dungeon && !S.ar && (leafT -= dt) <= 0) {
    leafT = windField.strength > 3 ? .14 : .32;
    const wx = windField.x || 1.2, wz = windField.z || .8;
    const x = player.x + rv(28), z = player.z + rv(28), y = groundY(x, z) + rand(1.5, 9);
    // fita branca de vento (estilo Hyrule)
    glow.add(x, y, z, wx * 3.5, rand(-.4, .6), wz * 3.5, .9, .18, .04, [1.4, 1.5, 1.6], [.8, .9, 1], .32, 0, 0);
    // folha levada pelo vento
    smk.add(x + rv(4), y + 1, z + rv(4), wx * 1.8, rand(-1.2, .3), wz * 1.8, 2.2, .25, .12, [.35, .65, .2], [.65, .52, .18], .85, .3, 1.2);
  }

  // #14 aura dinâmica do mago (vida baixa ou combo alto)
  if ((auraT -= dt) <= 0) {
    auraT = .18;
    const py = groundY(player.x, player.z) + (player.jump || 0) + 1.2;
    if (stats.hp > 0 && stats.hp < stats.maxHp * .25) {
      glow.add(player.x + rv(.7), py + rv(.4), player.z + rv(.7), rv(.6), rand(.8, 2), rv(.6), .55, .35, .08, [3.5, .4, .4], [1.2, .1, .1], .7, 0, 0);
    } else if ((S.combo || 0) >= 5 && S.comboT > 0) {
      glow.add(player.x + rv(.7), py + rv(.5), player.z + rv(.7), rv(1), rand(1.5, 3.2), rv(1), .5, .32, .06, [2.8, 1.8, 4.5], [1, .6, 2], .85, 0, 0);
    }
  }

  // #15 arco-íris quando a chuva para durante o dia
  if (!rainbow) buildRainbow();
  const raining = (weather.k.rain || 0) > .35;
  if (wasRaining && !raining && day.k > .45 && !S.dungeon) rainbowT = 45;
  wasRaining = raining;
  if (rainbowT > 0) {
    rainbowT = Math.max(0, rainbowT - dt);
    const alpha = Math.min(1, rainbowT / 5, (45 - rainbowT) / 4) * .28 * day.k;
    rainbow.visible = alpha > .01 && !S.dungeon && !S.ar;
    for (const m of rainbow.children) m.material.opacity = alpha;
  } else if (rainbow) rainbow.visible = false;
}
