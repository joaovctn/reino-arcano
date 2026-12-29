// Inimigos: modelos, inteligência (máquina de estados), projéteis e orbes.
// @imports-begin
import { std, windU } from '../core/materials.js';
import { D } from '../config.js';
import { smoke } from '../fx/particles.js';
import { cheerPeople, ignite, villageKill } from '../world/extras.js';
import { dailyFx } from '../meta/daily.js';
import { stat, statMax } from '../meta/stats.js';
import { BOSS_NAMES, BOSS_TYPES, bossImmune, bossModel, clearBossFx, updateBoss } from './bosses.js';
import { WATER, waterLevelAt } from '../world/mapdata.js';
import { snowU, weather } from '../core/weather.js';
import { XP, addXp, lvl } from '../meta/progress.js';
import { enemyLevelScale } from '../meta/levels.js';
import { coop, peers, puppetHit, puppetTick, remoteTarget } from '../net/coop.js';
import { recKill } from '../meta/replay.js';
import { implode, shockRing } from '../fx/spellfx.js';
import { mageHands, style, withKind } from '../magic/spells.js';
import { banner } from '../ui/hud.js';
import { mDmg, mHit, match } from '../meta/matchstats.js';
import { animateRig, ball, capsule, humanoid, lathe, skinRig } from './rig.js';
import { day } from '../core/daynight.js';
import { regionKill } from '../world/regions.js';
import { gearDrop } from '../meta/gear.js';
import { ddaDmg, ddaHp, mutSpeed } from './director.js';
import { earn, meta, saveMeta } from '../meta/talents.js';
import { decoy } from '../magic/alts.js';
import { storeHit, timeStop } from '../magic/timestop.js';
import { titanDeath } from './titan.js';
import { VARIETY_TYPES, varietyDeath, varietyGuard, varietyModel } from './variety.js';
import { ngDmg, ngElite, ngHp } from '../meta/ngplus.js';
import { blood, bloodDmg, bloodHp } from '../world/bloodmoon.js';
import { weatherMul } from '../core/weatherfx.js';
import { killedEnemy, seeEnemy } from '../meta/bestiary.js';
import { epicMoment } from '../ui/highlights.js';
import { bossIntro, killCam } from '../fx/cinema.js';
import { addFury, awaken, furyOn, masteryDmg } from '../magic/power.js';
import { nemesisKilled } from '../meta/nemesis.js';
import { chDmg, chHp } from '../meta/chapterdiff.js';
import { combatMul, hitFeel, noteElement } from '../magic/combat2.js';
import { ELEM_SYMBOL } from '../magic/elements.js';
import { areaHit } from '../world/dungeon2.js';
import { arena, arenaHit } from '../magic/arena.js';
import { classMul } from '../meta/wizard.js';
import { repKill } from '../meta/rep.js';
import { chainKill } from '../world/chain.js';
import { knockArcVy, wallSlamDamage } from '../fx/physicscalc.js';
import { waterSplash, windField } from '../fx/physics.js';
import { consumeFlurryMult, markIncomingThreat, tryParryShot } from '../magic/combat29.js';
import { cookBuff } from '../meta/meta29.js';
import { emitTrail } from '../fx/graphics30.js';
import { domainDmgMul } from '../world/grand35.js';
import { avatarDmgMul, hasArcana } from '../world/epic36.js';
import { eclipseDmgMul } from '../world/epic37.js';
import { onMmoEnemyKilled } from '../meta/rpg_state.js';
import { MMO_ENEMY_TYPES, mmoEnemyModel } from './mmo_models.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { dungeon } from '../world/dungeon.js';
import { shouldAggro, shouldLeash } from '../world/mobs_mmo_calc.js';
import { isBossRaidShielded, raidBuffDmgMul } from '../world/raid_mechanics.js';
import { recordKarmaEvent } from '../world/royal_guards.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { createContactShadow } from '../world/contact_shadows.js';
import { connectedPeers } from '../net/peers.js';
import { raidDamageMultiplier } from '../world/raid_boss_calc.js';
import { finalizeRaidBoard, getCounterDamageMul, recordRaidDmg } from '../world/raid_systems.js';
import { eclipseSetBonus } from '../world/raid_systems_calc.js';
import { checkCrossClassCombo, dropRandomGem, endgameState, getActiveSubclassBonuses, recordSpeciesKill, speciesMasteryMul } from '../world/endgame_systems.js';
import { weatherCombatModifiers } from '../meta/endgame_calc.js';
import { online, onlineHit } from '../online/state.js';
import { onlineMobTick } from '../online/world.js';
import { levelPower } from '../meta/skill_tree.js';
import { FX, bossGuard, bossLike, takenMul, tickFx } from './status_calc.js';
import { classCritExtra } from '../magic/class_skills.js';
import { healerTick, leapStep, resetTactics, shieldMul, shieldWear, tactic, tickTactics } from './tactics.js';
import { bossMech, clearBossMech, mechAbsorb } from './boss_mechanics.js';
import { fightDealt } from '../meta/fight_log.js';
import { bossFightCard } from '../ui/fight_card.js';
import { preyArmor, preyDeath, preyHit, preyStruck } from '../world/hunts.js';
import { riposteMul, strikeCue } from '../magic/parry.js';
import { lensGuard, mobLunge } from '../fx/gait_calc.js';
import { DEEP_TYPES, coat } from './deep_models.js';
import { PIERCERS } from './tactics_calc.js';
import { keepIn } from '../ui/hud_calc.js';
import { isWater } from '../world/terrain.js';
// @imports-end
//
// Como a IA pensa:
//  - "pensar" (decidir o que fazer) roda ~8 vezes por segundo, em horários espalhados;
//  - "mover" roda todo quadro, seguindo o objetivo escolhido;
//  - fichas de ataque: só alguns corpo a corpo atacam ao mesmo tempo, o resto cerca e espera;
//  - perigo: inimigos fogem de meteoros, tempestades e tornados (cada tipo reage diferente).
import * as THREE from 'three';
import { Q } from '../config.js';
import { S, player, stats, mods } from '../state.js';
import { V, rand, rv, clamp, distXZ, prune, pick } from '../core/util.js';
import { scene, camera } from '../core/engine.js';
import { M, boxGeo } from '../core/materials.js';
import { rockGeo } from '../world/vegetation.js';
import { sound } from '../core/audio.js';
import { glow, dust, sparks, fire, FIRE0, FIRE1 } from '../fx/particles.js';
import { flagAt, heightAt } from '../world/terrain.js';
import { surfaceAt } from '../core/footsteps.js';
import { addRipple, addStep, prints } from '../fx/footprints.js';
import { F_WATER, F_BUILD, EDGE } from '../world/mapdata.js';
import { groundY } from '../world/buildings.js';
import { near, pushOut } from '../world/things.js';
import { sheep } from '../world/life.js';
import { dangers } from '../magic/spells.js';
import { damagePlayer } from '../player.js';
import { battle, tokens } from './battle.js';
import { popNumber } from '../ui/hud.js';

export const enemies = [], orbs = [], shots = [], corpses = [];
// Libera o que é EXCLUSIVO deste inimigo na placa de vídeo. Desde a malha única com ossos (v15)
// cada inimigo tem uma geometria própria + uma "textura de ossos" (onde a placa lê a posição de
// cada articulação). Sem dispose(), elas ficavam na memória da placa para sempre: vazamento.
// Geometrias compartilhadas (cache do rig) NÃO são liberadas — apagariam os outros inimigos.
// Contagem de referências: cada geometria sabe quantos inimigos vivos a usam; ao chegar a zero,
// é liberada. Isso pega também as formas criadas na hora (gosma, golem, espectro, chefes), que
// antes nunca eram liberadas. É seguro: no three.js, dispose() só tira da placa de vídeo — se a
// mesma geometria for usada de novo, ela é reenviada sozinha (custa um envio, não quebra nada).
const geoRefs = new Map();
export function trackGeometries(g) { g.traverse(o => { if (o.geometry) geoRefs.set(o.geometry, (geoRefs.get(o.geometry) || 0) + 1); }); }
export function disposeEnemy(e) {
  e.mats?.forEach(m => m.dispose());
  e.g?.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.dispose(); // textura dos ossos
    const n = geoRefs.get(o.geometry);
    if (n === undefined) { if (o.geometry?.userData.baked) o.geometry.dispose(); return; }
    if (n <= 1) { geoRefs.delete(o.geometry); o.geometry.dispose(); } else geoRefs.set(o.geometry, n - 1);
  });
}
// alvo de missão (ex.: a carroça): inimigos perto dele preferem atacá-lo
export const objective = { target: null, priority: false };
function chooseTarget(e) {
  if (e.tauntT > 0) return player; // Provocação (Taunt) do Tanque força aggro no jogador
  if (remoteTarget.alive && distXZ(e.pos, remoteTarget) < distXZ(e.pos, player)) return remoteTarget; // cooperativo: ataca o amigo se ele estiver mais perto
  if (decoy.alive && e.role !== 'boss' && e.role !== 'dragon' && distXZ(e.pos, decoy) < 30) return decoy; // clone ilusório atrai
  const o = objective.target;
  if (o && o.alive && e.role !== 'boss' && e.role !== 'dragon') { const dO = distXZ(e.pos, o), dP = distXZ(e.pos, player); if (objective.priority || dO < dP * 1.3) return o; }
  return player;
}
function hitTarget(e, dmg, how = '') {
  if (e.blindT > 0 && Math.random() < .7) { popAt(e, e.height + .4, 'errou', '#cbd5e1'); return; } // cego na névoa
  const t = e.tg || player; if (t === player) { { const was = stats.hp; damagePlayer(dmg, e, how); if (e.affix && stats.hp < was) preyHit(e, was - stats.hp); } if (e.type === 'eice') player.slowT = 2; if (e.elite === 'vampira') e.hp = Math.min(e.maxHp, e.hp + dmg * .3); } else t.hit(dmg, e);
}
export const sphereG = new THREE.SphereGeometry(1, 20, 14);
// pedra arredondada do golem: esfera bem subdividida + "ruído" suave nos vértices + normais recalculadas.
// O ruído é de baixa frequência (ondas largas), então a pedra fica irregular mas sem quinas de triângulo.
export const boulderGeo = (() => {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const n = 1 + .13 * Math.sin(v.x * 3.1 + 1.3) * Math.cos(v.y * 2.7) + .08 * Math.sin(v.z * 4.3 + v.x * 2) + .04 * Math.sin(v.y * 9 + v.z * 7); p.setXYZ(k, v.x * n, v.y * n, v.z * n); }
  g.computeVertexNormals(); return g;
})();
const skinMat = new THREE.MeshStandardMaterial({ color: '#c99674', roughness: .6 });
// Luz de contorno (rim light): quanto mais a superfície fica "de lado" para a câmera, mais ela brilha
// (1 − cos do ângulo entre a normal e a direção do olho, elevado ao cubo para ficar só na borda).
// Separa o personagem do fundo — truque clássico de iluminação de personagem em jogos e cinema.
// customProgramCacheKey faz todos os materiais com rim compartilharem o mesmo shader compilado.
export function addRim(m) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += vec3(.55, .62, .75) * rimF * .32;`);
  };
  m.customProgramCacheKey = () => 'rim1';
}
const bone = new THREE.MeshStandardMaterial({ color: '#d9d2bf', roughness: .7 });
const robe = new THREE.MeshStandardMaterial({ color: '#2f5a3a', roughness: .9 });
const necroRobe = new THREE.MeshStandardMaterial({ color: '#2a1838', roughness: .85 });
const ghostEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 6, 2) });
const darkCloth = new THREE.MeshStandardMaterial({ color: '#16161d', roughness: .7 });
// capa: plano dividido em faixas; o vento empurra mais a parte de baixo (uv.y pequeno)
const capeGeo = new THREE.PlaneGeometry(.6, 1.2, 1, 6).translate(0, -.6, 0);
const capeMat = new THREE.MeshStandardMaterial({ color: '#6b1220', roughness: .9, side: THREE.DoubleSide });
capeMat.onBeforeCompile = sh => {
  sh.uniforms.time = windU;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat k = 1.0 - uv.y; transformed.z -= k * (.25 + .12 * sin(time * 5.0 + position.x * 4.0)); transformed.x += k * .05 * sin(time * 3.0);');
};

const TYPES = {
  knight: { hp: 3, speed: 3.8, dmg: 12, reach: 1.9, cd: .9, points: 10, role: 'melee', dodge: .6, height: 2.3, radius: .45 },
  golem: { hp: 14, speed: 2.3, dmg: 25, reach: 3.2, cd: 1.6, points: 50, role: 'melee', dodge: .15, height: 4.6, radius: 1.4 },
  wisp: { hp: 1, speed: 7, dmg: 12, reach: 1.6, cd: 0, points: 15, role: 'kamikaze', dodge: .3, height: 2.2, radius: .6, fly: true },
  archer: { hp: 2, speed: 3.8, dmg: 9, reach: 30, cd: 1.9, points: 20, role: 'ranged', dodge: .9, height: 2.1, radius: .42 },
  necro: { hp: 5, speed: 2.8, dmg: 10, reach: 30, cd: 2.6, points: 40, role: 'necro', dodge: .75, height: 2.3, radius: .5 },
  skeleton: { hp: 1.5, speed: 4.6, dmg: 8, reach: 1.7, cd: .85, points: 5, role: 'melee', dodge: .2, height: 2, radius: .4 },
  assassin: { hp: 2.5, speed: 5.6, dmg: 20, reach: 1.9, cd: 1.2, points: 35, role: 'assassin', dodge: .95, height: 2.1, radius: .42 },
  shaman: { hp: 4, speed: 3, dmg: 12, reach: 34, cd: 2.4, points: 30, role: 'support', dodge: .8, height: 2.2, radius: .5 },
  // guardião: bolha arcana que absorve 90% do dano — só o raio estoura (eletricidade "descarrega" a bolha)
  warden: { hp: 4, speed: 3.1, dmg: 16, reach: 2, cd: 1.15, points: 45, role: 'melee', dodge: .3, height: 2.4, radius: .6 },
  // gosma: ao morrer se divide em duas menores → magia de área compensa
  slime: { hp: 3, speed: 3.3, dmg: 9, reach: 1.7, cd: .85, points: 15, role: 'melee', dodge: 0, height: 1.6, radius: .85 },
  slimelet: { hp: 1, speed: 4.6, dmg: 5, reach: 1.3, cd: .9, points: 5, role: 'melee', dodge: 0, height: .9, radius: .45 },
  // morcego: frágil e rápido, sempre em bando, dá rasantes — raio em cadeia e onda limpam o céu
  bat: { hp: .6, speed: 10, dmg: 4, reach: 1.5, cd: .8, points: 6, role: 'melee', dodge: 0, height: .5, radius: .35, fly: true },
  // mímico: baú que morde (aparece quando você abre um baú). Deixa item garantido
  mimic: { hp: 8, speed: 6, dmg: 16, reach: 2, cd: 1.3, points: 50, role: 'melee', dodge: 0, height: 1.1, radius: .8 },
  // cavaleiro espectral: intocável, EXCETO por 1,6 s logo depois de golpear. Luta de ritmo
  specter: { hp: 5, speed: 4.4, dmg: 14, reach: 2.2, cd: 1.4, points: 45, role: 'melee', dodge: .5, height: 2.3, radius: .55, ghost: true },
  // elementais: imunes ao próprio elemento, dano dobrado do oposto (fogo↔gelo, raio↔terra)
  efire: { hp: 4, speed: 3.5, dmg: 10, reach: 26, cd: 2.1, points: 35, role: 'ranged', dodge: .4, height: 2.2, radius: .5, element: 'fire' },
  eice: { hp: 6, speed: 3.5, dmg: 12, reach: 2, cd: 1.3, points: 35, role: 'melee', dodge: .2, height: 2.3, radius: .6, element: 'ice' },
  estorm: { hp: 4, speed: 4.5, dmg: 9, reach: 28, cd: 1.6, points: 35, role: 'ranged', dodge: .6, height: 2.2, radius: .5, element: 'bolt' },
  // portal: não anda nem ataca; solta 2 inimigos a cada 8 s até ser destruído (missão do pântano)
  portal: { hp: 14, speed: 0, dmg: 0, reach: 0, cd: 99, points: 30, role: 'portal', dodge: 0, height: 3.6, radius: 1.6 },
  boss: { hp: 140, speed: 2.4, dmg: 30, reach: 5.5, cd: 2.4, points: 500, role: 'boss', dodge: 0, height: 11, radius: 3.4, huge: true },
  dragon: { hp: 320, speed: 16, dmg: 20, reach: 7, cd: 3, points: 1000, role: 'dragon', dodge: 0, height: 5, radius: 5, huge: true }
};Object.assign(TYPES, VARIETY_TYPES, MMO_ENEMY_TYPES);


export const enemyTypes = () => [...Object.keys(TYPES), ...Object.keys(BOSS_TYPES)];
export function model(type) {
  if (VARIETY_TYPES[type]) return varietyModel(type, model); // espelho, harpia, escavador (enemies/variety.js)
  if (MMO_ENEMY_TYPES[type]) return mmoEnemyModel(type); // 14 espécies adultas MMORPG (enemies/mmo_models.js)
  const g = new THREE.Group(), mats = [];
  const own = m => { const c = m.clone(); if (c.isMeshStandardMaterial) addRim(c); mats.push(c); return c; };
  const part = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!Q.shadow; parent.add(m); return m; };
  const pivot = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
  let legs = [], arms = [];
  // ---- humanoides: todos montados no esqueleto articulado (rig.js) ----
  const H = { g, own, part };
  const rig = (spec) => { const r = humanoid(spec, H); legs = r.legs; arms = r.arms; return r; };
  let R = null;
  if (type === 'knight') {
    const armor = own(M.armor), cloth = own(M.tabard), dark = own(M.hide);
    R = rig({ mats: { torso: armor, arm: armor, leg: armor, boot: dark, head: armor, hand: dark }, bulk: 1.1 });
    // elmo: cúpula + viseira com fresta brilhando + crista de pano
    part(lathe('helm', [[0, .21], [.12, .19], [.18, .1], [.185, -.05], [.17, -.16], [.12, -.19]]), armor, 0, 0, 0, R.head);
    part(new THREE.BoxGeometry(.2, .025, .02), M.eye, 0, -.01, .175, R.head);
    part(capsule(.025, .22), cloth, 0, .2, -.02, R.head).rotation.x = Math.PI / 2;
    for (const sd of [-1, 1]) { const pd = part(ball(.14), armor, 0, .03, 0, R.arms[sd > 0 ? 1 : 0]); pd.scale.set(1.15, .75, 1.1); } // ombreiras
    part(lathe('tabard', [[.22, .55], [.27, .2], [.3, -.2], [.31, -.42]]), cloth, 0, .05, 0, R.torso).scale.z = .72; // sobreveste
    part(new THREE.TorusGeometry(.24, .03, 8, 24), M.gold, 0, .02, 0, R.torso).rotation.x = Math.PI / 2; // cinto
    // espada na mão direita, escudo redondo na esquerda
    const sw = new THREE.Group(); R.hands[1].add(sw); sw.rotation.x = -.15;
    part(new THREE.BoxGeometry(.05, .012, .95), M.steel, 0, 0, .55, sw); part(new THREE.BoxGeometry(.26, .035, .04), M.gold, 0, 0, .06, sw); part(ball(.035), M.gold, 0, 0, -.06, sw);
    const sh = part(new THREE.CylinderGeometry(.33, .33, .05, 32), cloth, -.06, .05, .1, R.hands[0]); sh.rotation.z = Math.PI / 2;
    part(new THREE.TorusGeometry(.33, .025, 8, 32), M.steel, -.09, .05, .1, R.hands[0]).rotation.y = Math.PI / 2;
    part(ball(.07), M.gold, -.1, .05, .1, R.hands[0]).scale.x = .5;
    const cape = part(capeGeo, capeMat, 0, .6, -.17, R.torso); cape.rotation.x = .12; // capa
  } else if (type === 'golem' || type === 'boss') {
    const rock = own(M.golem), s = type === 'boss' ? 2.4 : 1;
    legs = [pivot(-.6 * s, 1.5 * s, 0), pivot(.6 * s, 1.5 * s, 0)]; arms = [pivot(-1.35 * s, 3.3 * s, 0), pivot(1.35 * s, 3.3 * s, 0)];
    for (const L of legs) { part(boulderGeo, rock, 0, -.5 * s, 0, L).scale.set(.5 * s, .65 * s, .55 * s); part(boulderGeo, rock, 0, -1.25 * s, .1 * s, L).scale.set(.6 * s, .35 * s, .7 * s); }
    part(boulderGeo, rock, 0, 2.7 * s, 0).scale.set(1.3 * s, 1.2 * s, .95 * s);
    part(boulderGeo, rock, 0, 1.75 * s, 0).scale.set(.9 * s, .55 * s, .75 * s);
    part(boulderGeo, rock, 0, 4.05 * s, .25 * s).scale.set(.55 * s, .48 * s, .5 * s);
    for (const x of [-1, 1]) part(ball(.09 * s), M.eye, x * .2 * s, 4.12 * s, .68 * s).scale.set(1.4, .6, .6);
    for (const A of arms) { part(boulderGeo, rock, 0, .1 * s, 0, A).scale.setScalar(.55 * s); part(boulderGeo, rock, 0, -.9 * s, 0, A).scale.set(.42 * s, .8 * s, .42 * s); part(boulderGeo, rock, 0, -2.05 * s, .1 * s, A).scale.set(.62 * s, .55 * s, .62 * s); }
    if (type === 'boss') for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; part(new THREE.ConeGeometry(.3, 1.6, 16), M.eye, Math.cos(a) * 1.1, 4.65 * s, .2 * s + Math.sin(a) * 1.1); }
  } else if (type === 'archer') { // patrulheiro: couro, capuz verde, arco e aljava
    const leather = own(M.hide), green = own(robe), skin = own(skinMat), hood = own(robe); hood.side = THREE.DoubleSide;
    R = rig({ mats: { torso: green, arm: leather, leg: leather, boot: leather, head: skin, hand: leather }, bulk: .92, hood });
    for (const x of [-1, 1]) part(ball(.022), M.eye, x * .055, .02, .145, R.head);
    part(lathe('belt', [[.215, .03], [.22, -.03]]), leather, 0, .08, 0, R.torso);
    part(new THREE.TorusGeometry(.5, .022, 8, 28, Math.PI), M.wood, 0, 0, .05, R.hands[0]).rotation.set(0, Math.PI / 2, Math.PI / 2);
    part(new THREE.CylinderGeometry(.004, .004, 1, 4), bone, 0, 0, .05, R.hands[0]);
    const q = part(new THREE.CylinderGeometry(.08, .065, .55, 14), leather, .1, .42, -.2, R.torso); q.rotation.z = .4;
    for (let i = 0; i < 4; i++) part(new THREE.CylinderGeometry(.008, .008, .3, 4), M.wood, .16 + i * .02, .72, -.2 - (i % 2) * .03, R.torso).rotation.z = .4;
  } else if (type === 'shaman') { // xamã: túnica, capuz, máscara dourada e cajado
    const r = own(robe), hood = own(robe), skin = own(M.hide); hood.side = THREE.DoubleSide;
    R = rig({ mats: { torso: r, arm: r, leg: r, boot: skin, head: skin, hand: skin }, robe: r, hood });
    part(new THREE.SphereGeometry(.16, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.gold, 0, 0, .04, R.head).rotation.x = Math.PI / 2; // máscara
    for (const x of [-1, 1]) part(ball(.025), ghostEye, x * .06, .02, .19, R.head);
    part(new THREE.CylinderGeometry(.025, .03, 2.1, 8), M.wood, 0, .3, .12, R.hands[1]);
    part(ball(.13), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 4, 1.5) }), 0, 1.36, .12, R.hands[1]);
    for (let i = 0; i < 3; i++) part(new THREE.TorusGeometry(.03, .012, 6, 12), M.gold, 0, -.1 + i * .05, 0, R.arms[0]);
  } else if (type === 'necro') { // necromante: manto roxo, crânio, ombreiras de osso, cajado com chama verde
    const r = own(necroRobe), b = own(bone), hood = own(necroRobe); hood.side = THREE.DoubleSide;
    R = rig({ mats: { torso: r, arm: r, leg: r, boot: r, head: b, hand: b }, robe: r, hood, bulk: 1.05 });
    for (const x of [-1, 1]) part(ball(.035), ghostEye, x * .06, .02, .14, R.head);
    part(new THREE.BoxGeometry(.12, .04, .05), b, 0, -.11, .12, R.head); // mandíbula
    for (const sd of [0, 1]) for (let i = 0; i < 3; i++) { const c = part(new THREE.ConeGeometry(.035, .22, 10), b, (sd ? 1 : -1) * (.02 + i * .04), .1, -.02 + i * .03, R.arms[sd]); c.rotation.z = (sd ? -1 : 1) * (.3 + i * .2); }
    part(new THREE.CylinderGeometry(.025, .035, 2.3, 8), M.wood, 0, .3, .12, R.hands[1]);
    part(ball(.1), b, 0, 1.4, .12, R.hands[1]).scale.set(1, 1.15, 1);
    part(ball(.08), ghostEye, 0, 1.55, .12, R.hands[1]);
  } else if (type === 'skeleton') { // esqueleto: ossos finos, costelas em anel, crânio com olhos verdes
    const b = own(bone);
    R = rig({ mats: { torso: b, arm: b, leg: b, boot: b, head: b, hand: b }, bulk: .45 });
    R.torso.children[1].visible = false; // sem peito "cheio": no lugar, costelas
    for (let i = 0; i < 4; i++) { const t = part(new THREE.TorusGeometry(.13 - i * .012, .014, 6, 20, Math.PI * 1.6), b, 0, .26 + i * .08, 0, R.torso); t.rotation.set(Math.PI / 2, 0, Math.PI * .7); t.scale.set(1.2, .8, 1); }
    part(capsule(.025, .5), b, 0, .4, -.07, R.torso); // coluna
    for (const x of [-1, 1]) part(ball(.035), ghostEye, x * .055, .02, .13, R.head);
    part(new THREE.BoxGeometry(.1, .035, .05), b, 0, -.12, .1, R.head);
    part(new THREE.BoxGeometry(.04, .012, .75), M.steel, 0, 0, .38, R.hands[1]);
  } else if (type === 'assassin') { // assassino: roupa escura, capuz, cachecol vermelho e duas adagas
    const c = own(darkCloth), hood = own(darkCloth), red = own(M.tabard); hood.side = THREE.DoubleSide;
    R = rig({ mats: { torso: c, arm: c, leg: c, boot: c, head: c, hand: c }, bulk: .9, hood });
    for (const x of [-1, 1]) part(new THREE.BoxGeometry(.055, .015, .02), M.eye, x * .055, .02, .155, R.head);
    part(new THREE.TorusGeometry(.1, .045, 10, 24), red, 0, .68, .01, R.torso).rotation.x = Math.PI / 2; // cachecol
    const tail = part(capsule(.035, .35), red, .06, .5, -.14, R.torso); tail.rotation.x = .6;
    for (const hnd of R.hands) part(new THREE.ConeGeometry(.025, .45, 8), M.steel, 0, 0, .24, hnd).rotation.x = Math.PI / 2;
    R.crouch = .25; // anda agachado
  } else if (type === 'specter') { // armadura fantasma: o mesmo cavaleiro, translúcido e azulado
    const k = model('knight'); g.add(k.g); legs = k.legs; arms = k.arms; g.userData.rig = k.rig;
    for (const m of k.mats) { m.transparent = true; m.opacity = .3; m.depthWrite = false; m.color?.lerp(new THREE.Color('#9ec5ff'), .7); m.emissive?.set('#3355aa'); }
    mats.push(...k.mats);
  } else if (type === 'efire' || type === 'eice' || type === 'estorm') { // elemental: corpo de energia no esqueleto articulado
    const C = { efire: ['#ff7a1a', new THREE.Color(2.4, .7, .1)], eice: ['#bfe9ff', new THREE.Color(.5, 1.3, 2.2)], estorm: ['#a78bfa', new THREE.Color(1.2, .9, 3)] }[type];
    const body = own(std({ color: C[0], emissive: C[1], emissiveIntensity: .9, roughness: type === 'eice' ? .05 : .4, metalness: type === 'eice' ? .2 : 0, transparent: type !== 'eice', opacity: .9 }));
    R = rig({ mats: { torso: body, arm: body, leg: body, boot: body, head: body, hand: body }, bulk: type === 'eice' ? 1.2 : .95 });
    for (const x of [-1, 1]) part(ball(.035), M.eye, x * .06, .02, .14, R.head);
    if (type === 'eice') for (let i = 0; i < 5; i++) { const c = part(new THREE.ConeGeometry(.06, .4, 6), body, (i - 2) * .09, .7, -.12, R.torso); c.rotation.x = -.4; } // espinhos de gelo nas costas
    if (type === 'efire') part(new THREE.ConeGeometry(.12, .4, 12), body, 0, .25, 0, R.head); // chama no lugar do cabelo
  } else if (type === 'mimic') { // baú com dentes: a tampa é a mandíbula
    const wood = own(M.wood), gold = own(M.gold);
    part(new THREE.BoxGeometry(1.3, .7, .9), wood, 0, .35, 0); part(new THREE.BoxGeometry(1.34, .08, .94), gold, 0, .7, 0);
    const lid = new THREE.Group(); lid.position.set(0, .72, -.45); g.add(lid); g.userData.lid = lid;
    part(new THREE.BoxGeometry(1.3, .35, .9), wood, 0, .17, .45, lid); part(new THREE.BoxGeometry(1.34, .06, .94), gold, 0, .02, .45, lid);
    for (let i = 0; i < 7; i++) { part(new THREE.ConeGeometry(.06, .2, 6), M.bone, -.54 + i * .18, .62, .38).rotation.x = Math.PI; part(new THREE.ConeGeometry(.06, .2, 6), M.bone, -.54 + i * .18, -.06, .83, lid); }
    part(new THREE.SphereGeometry(.22, 14, 10), own(std({ color: '#b91c1c', roughness: .4 })), 0, .55, .1).scale.set(1.6, .4, 1.4); // língua
    for (const x of [-1, 1]) part(ball(.07), M.eye, x * .3, .25, .85, lid);
    legs = []; arms = [];
  } else if (type === 'bat') { // morcego: corpo pequeno + duas asas que batem
    const skin = own(std({ color: '#2a2233', roughness: .7, side: THREE.DoubleSide })); // asa é uma folha fina: precisa dos dois lados
    part(new THREE.SphereGeometry(.22, 14, 10), skin, 0, 0, 0).scale.set(1, .9, 1.3);
    part(new THREE.SphereGeometry(.14, 12, 8), skin, 0, .08, .25);
    for (const x of [-1, 1]) part(ball(.03), M.eye, x * .06, .12, .37);
    const wings = [-1, 1].map(x => { const w = new THREE.Group(); w.position.set(x * .15, .05, 0); g.add(w); part(wingGeo, skin, 0, 0, 0, w).scale.set(x * .055, .055, .055); return w; });
    g.userData.wings = wings; legs = []; arms = [];
  } else if (type === 'portal') { // anel de pedra com um redemoinho roxo no meio
    const stone = own(M.stone), swirl = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .5, 3), transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    part(new THREE.TorusGeometry(1.5, .25, 12, 32), stone, 0, 1.9, 0);
    const disc = part(new THREE.CircleGeometry(1.35, 32), swirl, 0, 1.9, 0); g.userData.disc = disc;
    for (const x of [-1, 1]) part(new THREE.BoxGeometry(.5, .6, .8), stone, x * 1.3, .3, 0);
    legs = []; arms = [];
  } else if (type === 'dragon') { return dragonModel(own); } else if (BOSS_TYPES[type]) { const b = bossModel(type, own); mats.push(...b.mats); return { ...b, mats }; } else if (!['warden', 'slime', 'slimelet', 'specter', 'efire', 'eice', 'estorm', 'mimic', 'bat', 'portal'].includes(type)) { // espectro
    const cloak = own(M.cloak);
    part(lathe('wraith', [[.02, 1.32], [.3, 1.2], [.38, .9], [.5, .4], [.68, -.1], [.72, -.85], [.55, -.95]], 28), cloak, 0, 0, 0);
    part(ball(.32), cloak, 0, 1.12, 0).scale.set(1, 1.1, 1);
    part(ball(.2), M.core, 0, .55, .12);
    for (const x of [-1, 1]) part(ball(.05), M.eye, x * .12, 1.12, .29).scale.set(1, .6, .6);
    for (const x of [-1, 1]) { const a = part(capsule(.06, .55), cloak, x * .42, .55, .1); a.rotation.set(-.6, 0, x * .5); }
  }
  if (R) { g.userData.rig = R; skinRig(g, R); } // ~30 peças → 1 malha com ossos
  if (type === 'warden') { // armadura escura + bolha hexagonal azul
    const k = model('knight'); k.mats.forEach(m => m.color?.multiplyScalar(.45)); g.add(k.g); legs = k.legs; arms = k.arms; mats.push(...k.mats); g.userData.rig = k.rig;
    const bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(.4, 1.2, 3), wireframe: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    bubble.position.y = 1.2; g.add(bubble); g.userData.bubble = bubble;
  } else if (type === 'slime' || type === 'slimelet') { // gelatina verde translúcida com "olhos"
    const s = type === 'slime' ? 1 : .55, gel = own(std({ color: '#5fd35a', emissive: new THREE.Color(.05, .25, .05), roughness: .15, transparent: true, opacity: .82 }));
    const body = part(new THREE.SphereGeometry(.85 * s, 18, 12), gel, 0, .7 * s, 0); body.scale.y = .8; g.userData.body = body;
    part(new THREE.SphereGeometry(.3 * s, 10, 8), own(std({ color: '#1f6b1c' })), 0, .6 * s, 0); // núcleo
    for (const x of [-1, 1]) part(sphereG, M.eye, x * .25 * s, .95 * s, .66 * s).scale.setScalar(.08 * s);
  }
  return { g, legs, arms, mats, rig: g.userData.rig || null };
}

export const hitKind = { k: '', name: '', wide: false }; // name: técnica (para o resumo da luta) · wide: golpe de área (o escudeiro apara menos)
// popNumber já clona o ponto por dentro (ui/hud.js), então dá para passar um vetor temporário
// reutilizável: antes cada número de dano criava 2 vetores (clone + add) — e número de dano é
// o evento mais frequente do combate.
const tmpPop = V();
export function popAt(e, dy, value, color) { tmpPop.copy(e.pos); tmpPop.y += dy; popNumber(tmpPop, value, color); }
// número de dano com o símbolo do elemento (não só a cor): daltônicos leem o elemento (item 13)
const dmgNum = v => `${ELEM_SYMBOL[hitKind.k] || ''} ${Math.round(v * 10) / 10}`.trim();
// ELITE: de vez em quando um inimigo comum nasce maior, com aura dourada e um poder extra.
// Não vale mais pontos (o placar é conferido pelo servidor), mas deixa cristais e item garantido.
const AFFIX = { rapida: 'Rápida', vampira: 'Vampira', explosiva: 'Explosiva', blindada: 'Blindada' };
export function makeElite(e) {
  const keys = Object.keys(AFFIX), a = keys[Math.floor(Math.random() * keys.length)];
  e.elite = a; e.eliteName = '★ Elite ' + AFFIX[a];
  e.g.scale.multiplyScalar(1.3); e.height *= 1.3; e.radius *= 1.3; e.reach *= 1.15;
  e.hpMul = 2.5; e.dmg *= 1.3;
  for (const m of e.mats) m.emissive?.lerp(new THREE.Color('#a86f00'), .4);
  if (a === 'rapida') e.speed *= 1.45;
  if (a === 'blindada') { // bolha como a do guardião: só o raio estoura
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2, .5), wireframe: true, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }));
    b.position.y = 1.1; e.g.add(b); e.g.userData.bubble = b; e.ward = 1;
  }
}
// elite explosiva: ao cair, avisa no chão e explode 0,9 s depois
function eliteBlast(e) {
  const p = e.pos.clone(); shockRing(V(p.x, groundY(p.x, p.z), p.z), [5, 2, .4], 5, .6, .9, .2);
  setTimeout(() => { if (!S.playing) return; dust(p, 12, 3, 4); sparks(p.clone().add(V(0, 1, 0)), 20, [5, 2.5, .6], 10); sound.boom(p); S.shake = Math.max(S.shake, .8);
    if (Math.hypot(player.x - p.x, player.z - p.z) < 5.5) damagePlayer(14, { pos: p }); }, 900);
} // qual magia está batendo agora ('bolt' quebra a bolha do guardião)
export function spawnEnemy(type, at) {
  if (online.on && !online.spawning) return null; // no mundo online só o servidor cria monstros
  seeEnemy(type); // diário de criaturas: primeira vez que o tipo aparece (meta/bestiary.js)
  for (let tries = 0; tries < 26; tries++) {
    const a = rand(0, 7), d = type === 'boss' ? 90 : rand(110, 170);
    // última tentativa: posição garantida (perto, sem checar água/construção) — antes a função
    // desistia e devolvia undefined, e chamadores como battle.boss ficavam sem chefe sem avisar
    const forced = !at && tries === 25;
    const x = at ? at.x : clamp(player.x + Math.cos(a) * (forced ? 60 : d), -EDGE, EDGE), z = at ? at.z : clamp(player.z + Math.sin(a) * (forced ? 60 : d), -EDGE, EDGE);
    if (!at && !forced && flagAt(x, z) & (F_WATER | F_BUILD)) continue;
    const T = TYPES[type] || BOSS_TYPES[type]; // chefes com fases ficam em bosses.js
    const e = { type, ...T, ...model(type), alive: true, maxHp: T.hp, vel: V(), knock: V(), mv: V(), goal: V(x, 0, z), state: 'approach',
      stun: 0, frozen: 0, chill: 0, mudT: 0, air: false, held: false, phase: rand(0, 7), cdT: rand(.5, 1.5), swing: 0, hit: false, flash: 0,
      think: rand(0, .12), slot: rand(0, Math.PI * 2), strafe: Math.random() < .5 ? 1 : -1, fear: 0, special: rand(3, 6), summon: 12, enraged: false };
    if (type === 'warden') e.ward = 1; // bolha inteira
    if (type === 'boss') e.hp = e.maxHp = 140 + battle.wave * 12;
    if (type === 'dragon') { e.hp = e.maxHp = 320 + battle.wave * 10; e.state = 'circle'; e.ang = rand(0, 7); e.next = 6; }
    const nightK = S.survival ? 1 + day.night * .6 : 1; // sobrevivência: a noite fortalece
    // escalonamento por onda (só batalha): cada onda depois da 1ª soma +4% de dano e +1,5% de
    // velocidade — a pressão cresce sem virar esponja de HP (a vida NÃO entra na conta)
    const waveDmgK = battle.on ? 1 + Math.max(0, battle.wave - 1) * .04 : 1, waveSpdK = battle.on ? 1 + Math.max(0, battle.wave - 1) * .015 : 1;
    if (battle.on && battle.wave >= 4 && !e.huge && !BOSS_TYPES[type] && !['bat', 'slimelet', 'tentacle', 'boss', 'dragon'].includes(type) && Math.random() < .09 + ngElite()) makeElite(e);
    const lvlScale = enemyLevelScale(lvl.level); // Parte B, item 1: inimigos escalam com o nível do jogador
    e.hp = e.maxHp = Math.round(e.maxHp * D().hp * dailyFx.hp * nightK * ddaHp() * (e.hpMul || 1) * ngHp() * bloodHp() * chHp() * lvlScale.hpMul * levelPower(lvl.level) * 10) / 10; e.speed *= dailyFx.speed * waveSpdK * mutSpeed(); e.dmg *= nightK * ddaDmg() * ngDmg() * bloodDmg() * chDmg() * waveDmgK * lvlScale.dmgMul; // chHp/chDmg: dificuldade do capítulo (meta/chapterdiff.js) // ngHp/ngDmg: Nova Jornada+ (meta/ngplus.js) // ddaHp/ddaDmg: dificuldade adaptativa (director.js) // lvlScale: nível do jogador (meta/levels.js)
    e.pos = e.g.position; e.pos.set(x, groundY(x, z) + (type === 'dragon' ? 45 : 0), z);
    scene.add(e.g); trackGeometries(e.g); enemies.push(e); if (e.role === "portal") e.home = e.pos.clone();
    if (!e.fly && type !== 'dragon') {
      const cs = createContactShadow(Math.max(0.75, (e.radius || 1) * 1.05), 0.78);
      e.g.add(cs);
      e.contactShadow = cs;
      e.mats.push(cs.material);
    }
    attachGlbToGroup(e.g, type === 'boss' || BOSS_TYPES[type] ? 'boss_world' : 'mob_' + type, DEEP_TYPES[type] ? { targetHeight: e.height, onReady: ({ inst }) => { e.g.userData.tall = e.height; coat(type, inst, e.g); } } : undefined);
    dust(e.pos, type === 'boss' ? 30 : 6, type === 'boss' ? 6 : 2, type === 'boss' ? 6 : 2);
    if (BOSS_NAMES[type]) setTimeout(() => e.alive && bossIntro(e), 400); // apresentação de chefe (fx/cinema.js)
    return e;
  }
}

// último golpe calculado: quem bateu lê daqui o que REALMENTE saiu (roubo de vida e "CRÍTICO!" sem sortear duas vezes)
export const lastHit = { applied: 0, crit: false };
// corte do mago (magic/spells.js): enquanto há um plano aqui, quem morre é partido ao meio em vez de tombar
// postura: depois de cambalear, quanto tempo o monstro aguenta golpes sem parar de novo. Sem isso, bater sem parar
// travava qualquer bando (0,3 s a cada golpe) e ninguém chegava a perder vida. Atordoamento de técnica não passa por aqui.
const POISE = 1.6;
export const cutCtx = { plane: null, onCut: null };
// dot = dano contínuo (veneno, sangramento, queimadura): não dá crítico, não gasta combo nem contra-ataque
export function damageEnemy(e, dmg, from, knock = 0, area = false, dot = false) {
  lastHit.applied = 0; lastHit.crit = false;
  if (e.online) { onlineHit(e, hitKind.k); return; } // o servidor decide o dano
  if (!e.alive) return;
  if (!dot && varietyGuard(e)) return; // harpia (só raio), escavador enterrado (só terremoto)
  dmg *= weatherMul(hitKind.k) * (awaken.t > 0 ? 1.5 : 1) * (furyOn() ? 1.5 : 1); // clima (core/weatherfx.js), Despertar (+50%) e Fúria Arcana (+50%)
  if (dmg > 0) {
    const subB = getActiveSubclassBonuses();
    const wMod = weatherCombatModifiers({ weatherKind: weather.name, hitKind: hitKind.k, bloodMoon: blood.on });
    const ccMul = dot || hitKind.basic ? 1 : checkCrossClassCombo(e, hitKind.k);
    dmg *= (dot ? 1 : consumeFlurryMult() * getCounterDamageMul()) * (cookBuff.dmg || 1) * domainDmgMul() * avatarDmgMul() * eclipseDmgMul() * raidBuffDmgMul() * ((e.worldBoss || e.raidGroupBoss || e.huge) ? eclipseSetBonus(meta.eq).bossDmgMul : 1) * subB.dmgMul * speciesMasteryMul(e.mmoSpecies) * ccMul * wMod.dmgMul * (endgameState.elixirT > 0 ? 1.2 : 1) * (isBossRaidShielded(e) ? 0.35 : 1) * (hasArcana('morte') && e.hp / (e.maxHp || 1) < 0.4 ? 1.4 : 1);
  }
  if (e.raidArmor && dmg > 0) {
    const partySize = coop.on ? connectedPeers(peers).length + 1 : 1;
    dmg *= raidDamageMultiplier(partySize);
    if (partySize === 1 && Math.random() < 0.14) popAt(e, e.height + 0.7, '🛡️ Couraça de Raide (Grupo!)', '#fca5a5');
  }
  // clima: chuva fortalece o raio, sol fortalece o fogo... (core/weatherfx.js)
  if (timeStop.t > 0 && !e.puppet) { storeHit(e, dmg, from, knock, area); return; } // aplicado quando o tempo voltar
  if (!dot) { dmg *= combatMul(e); noteElement(e, hitKind.k); } dmg *= classMul(hitKind.k) * masteryDmg(hitKind.k) * takenMul(e); // classMul: escola do mago (meta/wizard.js) // contra-ataque, ponto fraco e corrente arcana (magic/combat2.js)
  addFury(Math.min(dmg, e.hp)); // barra do Despertar (magic/power.js)
  if (e.puppet) { puppetHit(e, dmg, knock); if (dmg >= .5) popAt(e, e.height + .3, dmgNum(dmg), '#ffd36b'); return; } // dano vai para o servidor
  dmg *= levelPower(lvl.level); // o nível do herói pesa em tudo que ele causa (meta/skill_tree.js). Vem depois do cooperativo: lá quem soma o nível é o dono da sala, uma vez só
  if (e.duelWard > 0) { if (Math.random() < .5) popAt(e, e.height + .5, 'BLOQUEOU', '#93c5fd'); sparks(from?.clone?.() || e.pos.clone(), 8, [1, 2.5, 5], 5); return; } // escudo do rival do duelo (world/duel.js)
  if (bossImmune(e)) { if (Math.random() < .25) popAt(e, e.height + .5, 'IMUNE', '#c4b5fd'); sparks(from?.clone?.() || e.pos.clone(), 6, [2, 1, 4], 4); return; }
  // cavaleiro com escudo: bloqueia parte do dano que vem de frente (menos de área)
  if (e.type === 'knight' && !area && e.swing <= 0) {
    const toSrc = Math.atan2(from.x - e.pos.x, from.z - e.pos.z), diff = Math.abs(((toSrc - e.g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (diff < 1) { dmg *= e.state === 'guard' ? .2 : .4; e.blockT = .5; sparks(e.pos.clone().add(V(0, 1.4, 0)), 6, [5, 4, 2], 4); } // levanta o escudo
  }
  if (!dot && dmg > 0) { dmg *= riposteMul(e); if (e.affix) dmg *= preyArmor(e); }
  const guardK = e.job === 'escudeiro' && !dot ? shieldMul(e, from, area || hitKind.wide) : 1; if (guardK !== 1) dmg *= guardK;
  if (e.ward > 0) {
    if (!mageHands() && !dot) e.wardHits = (e.wardHits || 0) + 1; // sem raio, três golpes racham a bolha
    if (hitKind.k === 'bolt' || e.wardHits >= 3) { e.ward = 0; e.g.userData.bubble.visible = false; sparks(e.pos.clone().add(V(0, 1.2, 0)), 30, [1, 3, 8], 9); shockRing(e.pos, [1, 3, 7], 1, 6, .4, .5); popAt(e, e.height + .6, 'BOLHA QUEBRADA', '#7dd3fc'); sound.freeze(e.pos); }
    else { dmg *= .1; if (Math.random() < .3) popAt(e, e.height + .5, mageHands() ? 'use o RAIO ⚡' : 'rache a bolha!', '#7dd3fc'); sparks(e.pos.clone().add(V(0, 1.2, 0)), 5, [1, 2.5, 6], 4); }
  }
  if (e.ghost && !(e.vulnT > 0)) { // espectral: só leva dano logo depois de golpear
    if (Math.random() < .25) popAt(e, e.height + .5, 'intocável — espere o golpe dele', '#9ec5ff');
    return;
  }
  if (e.element) { // elemental: imune ao próprio elemento, fraco ao oposto
    const weak = { fire: 'ice', ice: 'fire', bolt: 'earth' }[e.element];
    if (hitKind.k === e.element) { if (Math.random() < .4) popAt(e, e.height + .5, 'IMUNE', '#94a3b8'); return; }
    if (hitKind.k === weak) { dmg *= 2; popAt(e, e.height + .8, 'FRAQUEZA!', '#fde047'); }
  }
  if (e.frozen > 0) dmg *= 2; // congelado quebra fácil
  if (e.exposed > 0) dmg *= 2; // chefe com núcleo exposto
  const totalCrit = (mods.crit || 0) + getActiveSubclassBonuses().critBonus + classCritExtra();
  const isCrit = !dot && dmg > 0 && totalCrit > 0 && Math.random() < totalCrit;
  if (isCrit) dmg *= 1.75;
  if (bossMech.shield && (dmg = mechAbsorb(e, dmg)) <= 0) { e.flash = .6; if (e.mmoHome) e.aggroed = true; return; } // bateu no escudo do chefe
  if (e.mmoHome) { e.aggroed = true; e.leashing = false; }
  const applied = Math.min(dmg, Math.max(0, e.hp)); e.hp -= dmg; lastHit.applied = applied; lastHit.crit = isCrit; if (guardK < 1) shieldWear(e, dmg / guardK - dmg); else if (PIERCERS.has(hitKind.name)) shieldWear(e, dmg); if (!dot) { e.flash = 1; hitFeel(e, dmg); } else e.flash = Math.max(e.flash, .35); e.hitT = Math.min(.35, .15 + dmg * .05); // cambaleia (rig.js)
  if (e.affix) preyStruck(e, applied, dot); recordRaidDmg(applied, e); fightDealt(hitKind.name || hitKind.k, applied, e);
  mDmg(hitKind.k, applied); mHit(); // item 21: dano por magia e sequência de acertos
  if (e.dummy) arenaHit(arena, Math.min(dmg, Math.max(0, e.hp + dmg)), performance.now()); // medidor de DPS da arena
  if (dmg >= .5) popAt(e, e.height + .3, isCrit ? `⚡ ${dmgNum(dmg)}!` : dmgNum(dmg), isCrit ? '#facc15' : dot ? FX[hitKind.k]?.color || '#ff9a4a' : e.frozen > 0 ? '#9be7ff' : '#ffd36b');
  const dir = V(e.pos.x - from.x, 0, e.pos.z - from.z).normalize();
  const mass = e.type === 'golem' ? 3 : e.type === 'boss' ? 10 : 1;
  e.knock.addScaledVector(dir, knock / mass);
  if (knock >= 5 && !e.huge && !e.fly) e.airVy = Math.max(e.airVy || 0, knockArcVy(knock, mass)); // #2: arremesso em arco no ar
  if (knock && !bossLike(e) && !(e.poiseT > 0)) { e.stun = Math.max(e.stun, .3); if (e.mmoSpecies) e.poiseT = POISE; } // o empurrão interrompe, mas o monstro do mundo aberto se firma por um instante; chefe não para a cada golpe
  e.fear += dmg / e.maxHp;
  if (e.hp <= 0) { if (cutCtx.plane && !e.huge) { killEnemy(e, from, 0, true); cutCtx.onCut?.(e); } else killEnemy(e, from, knock + 6); }
  else if (dmg >= .5 && !dot) sound.mobHit(e, e.pos, knock >= 7);
  lastHit.applied = applied; lastHit.crit = isCrit; // de novo: a morte acima pode ter disparado outros golpes (explosões)
}
export function killEnemy(e, from, force, silentBody = false) {
  if (!e.alive) return;
  e.alive = false; e.held = false;
  if (e.contactShadow) e.contactShadow.visible = false;
  if (e.mmoSpecies) recordSpeciesKill(e.mmoSpecies);
  if (e.elite || e.worldBoss || e.raidGroupBoss) dropRandomGem(blood.on ? 0.55 : 0.28);
  if (e.prey) preyDeath(e);
  if (e.worldBoss || e.raidGroupBoss) { finalizeRaidBoard(e.mmoName || e.bossLabel); bossFightCard(e); }
  if (e.dummy) { tokens.delete(e); const f = from || e.pos, dir = V(e.pos.x - f.x, 0, e.pos.z - f.z).normalize(); corpses.push({ e, v: dir.multiplyScalar(force * .3).add(V(0, force * .5, 0)), spin: V(rv(4), rv(2), rv(4)), life: 4 }); return; } // alvo de treino: cai, mas não dá ponto, XP nem prêmio
  const combo = S.comboT > 0 ? S.combo + 1 : 1; S.combo = combo; S.comboT = 3; match.kills++; match.maxCombo = Math.max(match.maxCombo, combo);
  S.score += Math.round(e.points * (1 + (combo - 1) * .25) * style.mult * (S.eventScore || 1) * (blood.on ? 2 : 1)); recKill(e.type, combo, style.mult, (S.eventScore || 1) * (blood.on ? 2 : 1)); S.kills++; battle.kills++; stat('kills', 1); if (e.huge && e.type !== 'tentacle') stat('bosses', 1); if (e.type === 'dragon') stat('dragons', 1); addXp(XP.kill(e));
  if (mods.shatter && e.frozen > 0) { withKind('ice', () => hurtArea(e.pos, 6, 5 * mods.dmg, 12)); for (let i = 0; i < 30; i++) glow.add(e.pos.x, e.pos.y + 1, e.pos.z, rv(12), rand(2, 9), rv(12), .8, .4, .1, [3, 5, 7], [.8, 1.4, 2], 1, .3, 12); } // evolução: estilhaços de GELO — withKind fixa o elemento (antes herdava o da magia que matou, ex.: 'bolt' dentro de um strike)
  if (mods.vamp) stats.hp = Math.min(stats.maxHp, stats.hp + mods.vamp);
  tokens.delete(e);
  if (!e.huge && !e.fly && e.type !== 'skeleton') { graves.push({ x: e.pos.x, z: e.pos.z, t: performance.now() }); if (graves.length > 20) graves.shift(); }
  sound.mobDie(e, e.pos); regionKill(e); repKill(e); chainKill(); villageKill(e); gearDrop(e); onMmoEnemyKilled(e); recordKarmaEvent('mob', e.mobLevel || 1); stat('kill_' + e.type, 1);
  if (e.elite) { meta.crystals += 5; saveMeta(); stat('elites', 1); popAt(e, e.height + 1, '+5 💎', '#fde047'); if (e.elite === 'explosiva') eliteBlast(e); }
  if (e.type === 'mimic') { const got = earn(0, 8); popAt(e, 2, `+${got} 💎`, '#fde047'); }
  if (e.type === 'slime' && !e.puppet) for (const s of [-1, 1]) { const c = spawnEnemy('slimelet', { x: e.pos.x + s * 1.2, z: e.pos.z + rv(1) }); if (c) { c.knock.set(s * 6, 5, 0); c.cdT = 1; } }
  if (e.type === 'boss') { S.hitStop = .6; S.screenFlash = .8; for (let i = 0; i < 6; i++) dropOrb(e.pos.clone().add(V(rv(4), 2, rv(4))), i % 2 ? 'hp' : 'mp'); }
  else if (Math.random() < .55) dropOrb(e.pos.clone().add(V(0, 1, 0)), Math.random() < .3 ? 'hp' : 'mp');
  if (combo >= 3) S.hitStop = Math.max(S.hitStop, .08);
  // golpe final: chefe ou último inimigo da onda → câmera lenta por um instante
  if (S.mode !== 'free' && (e.huge || (battle.on && battle.toSpawn <= 0 && !enemies.some(o => o.alive)))) { if (cheerPeople(player, 90)) banner('🎉 A vila comemora!', 1.8); S.slowmo = 1.3; S.screenFlash = Math.max(S.screenFlash, .4); sound.boom?.(e.pos); }
  // os vizinhos ficam com medo
  for (const o of enemies) if (o.alive && distXZ(o.pos, e.pos) < 15) o.fear += .25;
  if (e.shell) { e.g.remove(e.shell); e.shell = null; for (let i = 0; i < 20; i++) glow.add(e.pos.x, e.pos.y + 1, e.pos.z, rv(6), rand(2, 8), rv(6), rand(.5, 1), .5, .1, [1.5, 3, 4], [.4, .8, 1], 1, .5, 10); }
  varietyDeath(e); killedEnemy(e.type); nemesisKilled(e); e.onCustomKill?.(e); if (e.huge && !e.type.startsWith('titan')) { epicMoment(60, 'chefe'); if (BOSS_NAMES[e.type]) killCam(e); } // antes do retorno silencioso: inimigo cortado também conta e some o monte de terra
  if (e.staticTarget || silentBody) { e.gone = true; return; }
  if (e.type === 'titan') { for (const p of [...(e.armsE || []), ...(e.platesE || [])]) if (p.alive) killEnemy(p, e.pos, 0); titanDeath(e); e.gone = true; return; } // desmorona (enemies/titan.js)
  if (e.type === 'tentacle' || e.type === 'kraken') { // afunda no lago, espirrando água
    for (let i = 0; i < 30; i++) glow.add(e.pos.x + rv(3), WATER + .3, e.pos.z + rv(3), rv(4), rand(4, 10), rv(4), 1, .7, .2, [1.8, 2, 2.2], [.6, .7, .8], .8, .3, 12);
    corpses.push({ e, v: V(0, -4, 0), spin: V(rv(.4), 0, rv(.4)), life: 3, noGround: true }); return;
  }
  const dir = V(e.pos.x - from.x, 0, e.pos.z - from.z).normalize();
  corpses.push({ e, v: dir.multiplyScalar(force * (e.type === 'golem' ? .3 : e.type === 'boss' ? .05 : 1)).add(V(0, force * .5, 0)), spin: V(rv(4), rv(2), rv(4)), life: 4 });
  if (e.fly) glow.add(e.pos.x, e.pos.y + 1, e.pos.z, 0, 0, 0, .5, 4, 8, [3, 1.2, 6], [.5, .2, 1], 1, 0, 0);
}
export function hurtArea(p, r, dmg, knock, area = true, sky = false) {
  areaHit(p, r, hitKind.k); // pilares de runa da masmorra (world/dungeon2.js)
  for (const e of enemies) if (e.alive && !e.held && distXZ(e.pos, p) < r + e.radius) {
    if (e.flying && !sky) continue;
    damageEnemy(e, e.type === 'dragon' && sky ? dmg * 2 : dmg, p, e.huge ? 0 : knock, area);
  }
  for (const s of sheep) if (s.alive && distXZ(s.pos, p) < r * .7) {
    s.alive = false;
    corpses.push({ e: { g: s.g, pos: s.pos, mats: [], sheep: true }, v: V(s.pos.x - p.x, 0, s.pos.z - p.z).normalize().multiplyScalar(knock).add(V(0, knock * .6, 0)), spin: V(rv(5), rv(3), rv(5)), life: 4 });
  }
}
const orbGeo = new THREE.IcosahedronGeometry(.35, 2);
// Feixe de luz vertical sobre cada orbe, para achar no meio do mato e dos vaga-lumes.
// É um cilindro aberto, aditivo, que some para o alto (uv.y) e ignora a neblina: dá para ver de longe.
// depthTest ligado: grama e casas na frente escondem a base, mas o feixe sobe acima delas.
const beamGeo = new THREE.CylinderGeometry(.16, .32, 9, 10, 1, true); beamGeo.translate(0, 4.5, 0);
const beamMat = c => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color(...c) }, a: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 col; uniform float a; varying float vY; void main() { gl_FragColor = vec4(col * pow(1.0 - vY, 1.6) * a, 1.0); }'
});
const BEAM = { hp: beamMat([.25, 1.1, .35]), mp: beamMat([.25, .55, 1.3]) };
export function dropOrb(p, kind) {
  const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: kind === 'hp' ? new THREE.Color(1, 5, 1.5) : new THREE.Color(1, 2.5, 6) }));
  const beam = new THREE.Mesh(beamGeo, (BEAM[kind] || BEAM.mp).clone()); beam.frustumCulled = false; beam.renderOrder = 2; // cópia do material: cada feixe pisca no seu ritmo
  m.position.copy(p); scene.add(m, beam); orbs.push({ m, beam, kind, life: 30, t: rand(0, 7) });
}

// ---------- projéteis inimigos ----------
const arrowGeo = boxGeo(.05, .05, 1.1, 1), fireGeo = new THREE.IcosahedronGeometry(.45, 1);
const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.5, 8) });
const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.4, .3) });
// altura do peito do herói: é onde os tiros miram e acertam. Antes usavam a altura da CÂMERA, que em terceira pessoa
// fica acima da cabeça: a flecha passava por cima de você e mesmo assim feria.
export const heroChestY = () => groundY(player.x, player.z) + (player.jump || 0) + 1.25;
function shoot(e, kind) {
  const from = e.mouth ? e.mouth.getWorldPosition(V()) : e.pos.clone().add(V(0, e.type === 'boss' ? 8 : 1.5, 0));
  const speed = kind === 'arrow' ? 42 : kind === 'rock' ? 26 : kind === 'spark' ? 32 : 17;
  // mira com previsão: calcula onde o jogador vai estar quando o tiro chegar
  const tg = e.tg || player, isP = tg === player, to = isP ? V(player.x, heroChestY(), player.z) : V(tg.x, (tg.y || 0) + 1.2, tg.z), t = from.distanceTo(to) / speed;
  if (kind !== 'fire' && isP) { to.x += player.vx * t * .8; to.z += player.vz * t * .8; }
  if (weather.k.fog > .3) to.add(V(rv(1), rv(.5), rv(1)).multiplyScalar(weather.k.fog * 7)); // na neblina erram mais
  const vel = to.sub(from).normalize().multiplyScalar(speed);
  if (kind !== 'fire' && kind !== 'spark') vel.y += 9.8 * t * .5 * (kind === 'rock' ? 1.6 : .35); // compensa a gravidade
  const mesh = new THREE.Mesh(kind === 'arrow' ? arrowGeo : kind === 'rock' ? rockGeo : fireGeo, kind === 'arrow' ? M.wood : kind === 'rock' ? M.golem : kind === 'spark' ? sparkMat : fireMat);
  if (kind === 'spark') mesh.scale.setScalar(.6);
  if (kind === 'rock') mesh.scale.setScalar(1.4);
  mesh.position.copy(from); scene.add(mesh);
  shots.push({ mesh, vel, kind, dmg: e.dmg, src: e, friendly: false, life: 6 });
  sound.shoot(kind, e.pos);
}
// vetores temporários dos projéteis: updateShots roda todo quadro e criava um V() novo por
// projétil teleguiado e um clone() por flecha só para o lookAt
const tmpWant = V(), tmpLook = V();
function updateShots(dt) {
  if (timeStop.t > 0) return; // flechas e bolas de fogo param no ar
  for (const s of shots) {
    s.life -= dt;
    if ((s.kind === 'fire' || s.kind === 'soul') && !s.friendly) { // bola de fogo e alma perseguem um pouco
      const want = tmpWant.set(player.x, heroChestY(), player.z).sub(s.mesh.position).normalize().multiplyScalar(s.vel.length());
      s.vel.lerp(want, dt * .8);
      if (s.kind === 'soul') glow.add(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, rv(.5), rv(.5), rv(.5), .5, .4, .1, [1.5, 3, 6], [.3, .6, 1.2], 1, 0, 0); else fire(s.mesh.position, 1, .2, .5, 1.2, .4);
    } else if (s.kind === 'spark') { if (Math.random() < .6) glow.add(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, rv(2), rv(2), rv(2), .25, .4, .05, [2, 2, 6], [.4, .3, 1.5], 1, 0, 0); }
    else s.vel.y -= (s.kind === 'rock' ? 9.8 * 1.6 : 9.8 * .35) * dt;
    if (s.kind === 'arrow') { s.vel.x += (weather.wind.x + windField.x) * .35 * dt; s.vel.z += (weather.wind.z + windField.z) * .35 * dt; } // #9: o vento desvia flechas
    s.mesh.position.addScaledVector(s.vel, dt);
    if (s.kind === 'arrow') { tmpLook.copy(s.mesh.position).add(s.vel); s.mesh.lookAt(tmpLook); }
    else s.mesh.rotation.x += dt * 6;
    const p = s.mesh.position;
    if (Math.random() < .45) emitTrail(p, s.kind === 'fire' ? 'fire' : 'wave', .14); // #9 rastro luminoso em flechas e projéteis
    if (!s.friendly) {
      const dp = Math.hypot(p.x - player.x, p.z - player.z), dy = Math.abs(p.y - heroChestY());
      if (dp < 6 && dy < 3) markIncomingThreat(); // #1: avisa que há projétil perto para Flurry Rush
      if (stats.shield && dp < 3.3 && dy < 3.3) { // escudo devolve o tiro (com Parry perfeito se levantou na hora!)
        if (tryParryShot(s)) { stats.blockT = .3; sparks(p, 20, [5, 4.5, 2], 8); continue; }
        s.friendly = true; s.dmg *= 2 * mods.reflect;
        const src = s.src?.alive ? s.src.pos.clone().add(V(0, 1.2, 0)) : p.clone().add(s.vel.clone().negate());
        s.vel = src.sub(p).normalize().multiplyScalar(s.vel.length() * 1.2);
        stats.blockT = .25; sound.block(); sparks(p, 12, [5, 4, 1.5], 6); continue;
      }
      if (dp < (s.kind === 'ink' ? 1.6 : .9) && dy < 1.6) { s.life = 0; damagePlayer(s.dmg, s.src, 'tiro'); if (s.kind === 'ink') S.ink = 3.5; }
      const ob = objective.target; if (ob?.alive && Math.hypot(p.x - ob.x, p.z - ob.z) < ob.radius && p.y < (ob.y || 0) + 3) { s.life = 0; ob.hit(s.dmg, s.src); }
    } else for (const e of enemies) if (e.alive && distXZ(e.pos, p) < e.radius + 1 && Math.abs(p.y - e.pos.y - e.height / 2) < e.height) { s.life = 0; damageEnemy(e, s.dmg, p, 6); break; }
    if (p.y < groundY(p.x, p.z) || near(p.x, p.z, 1).some(t => t.solid && !t.dead && distXZ(t.pos, p) < t.radius && p.y < t.pos.y + t.height)) {
      s.life = 0;
      if (s.kind !== 'arrow') { dust(p, 6, 1, 2); if (s.kind === 'fire') fire(p, 8, .5, 3, 1.5); }
    }
    if (s.life <= 0) scene.remove(s.mesh);
  }
  prune(shots, s => s.life > 0);
}

// ---------- decisão (roda ~8x por segundo para cada inimigo) ----------
function think(e) {
  if (e.role === 'portal') { // portal: fica parado e abre passagem para mais inimigos
    e.state = 'portal'; e.goal.copy(e.pos);
    if (e.special <= 0 && enemies.filter(o => o.alive).length < 14) { e.special = 8; for (let i = 0; i < 2; i++) spawnEnemy((e.minions || ['slime', 'skeleton'])[i % 2], { x: e.pos.x + rv(4), z: e.pos.z + rv(4) }); implode(e.pos.clone().add(V(0, 1.8, 0)), [2, .8, 4], 20, 3); }
    return;
  }
  if (e.quarry) { // alvo de caçada: foge de você e vai para a saída da floresta
    const dx = e.pos.x - player.x, dz = e.pos.z - player.z, d = Math.hypot(dx, dz) || 1, ex = e.exit.x - e.pos.x, ez = e.exit.z - e.pos.z, de = Math.hypot(ex, ez) || 1;
    const k = d < 22 ? .75 : .25; // perto de você: foge mais do que avança
    e.goal.set(e.pos.x + (dx / d * k + ex / de * (1 - k)) * 20, 0, e.pos.z + (dz / d * k + ez / de * (1 - k)) * 20); e.state = 'flee'; tokens.delete(e); return;
  }
  if (e.blind > 0 && !e.huge) { e.state = 'approach'; e.goal.set(e.pos.x + rv(8), 0, e.pos.z + rv(8)); return; } // cego pelo vapor
  // v45.0: IA de território MMORPG (passivo patrulha em paz até ser atacado; agressivo puxa aggro; leash retorna à zona e nunca entra na Zona Segura!)
  if (e.mmoHome) {
    const safeP = inSafeZone(player.x, player.z, dungeon.on);
    const dHome = Math.hypot(e.pos.x - e.mmoHome.x, e.pos.z - e.mmoHome.z);
    if (e.leashing) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08);
      e.goal.set(e.mmoHome.x, 0, e.mmoHome.z);
      e.state = 'wander';
      tokens.delete(e);
      if (dHome < 5) { e.leashing = false; e.aggroed = false; }
      return;
    }
    if (shouldLeash({ pos: e.pos, home: e.mmoHome, leashR: e.leashR || 60, playerInSafeZone: safeP })) {
      if (e.aggroed || dHome > (e.leashR || 60)) {
        e.leashing = true; e.aggroed = false; tokens.delete(e);
        e.goal.set(e.mmoHome.x, 0, e.mmoHome.z); e.state = 'wander';
        return;
      }
    }
    const dP = Math.hypot(player.x - e.pos.x, player.z - e.pos.z);
    if (!e.aggroed) {
      if (shouldAggro({ passive: e.passive, attacked: false, distToPlayer: dP, aggroR: e.aggroR || 22, playerInSafeZone: safeP })) {
        if (!e.aggroed) sound.mobAggro(e, e.pos);
        e.aggroed = true;
      } else {
        // Patrulha tranquila dentro do território fixo (nunca ataca sozinho!)
        if (!e.wanderT || (e.wanderT -= 0.12) <= 0) {
          e.wanderT = 2.5 + Math.random() * 4;
          const a = Math.random() * Math.PI * 2, r = Math.random() * 11;
          e.goal.set(e.mmoHome.x + Math.cos(a) * r, 0, e.mmoHome.z + Math.sin(a) * r);
        }
        e.state = 'wander';
        tokens.delete(e);
        return;
      }
    }
  }
  const tg = e.tg = chooseTarget(e);
  const dx = tg.x - e.pos.x, dz = tg.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
  if (e.mech) { e.goal.copy(e.pos); e.state = 'guard'; return; } // chefe concentrado na própria mecânica (boss_mechanics.js)
  // 1) perigo à vista? quem é esperto foge
  for (const z of dangers) {
    const dd = Math.hypot(e.pos.x - z.x, e.pos.z - z.z);
    if (dd < z.r + e.radius && Math.random() < e.dodge) {
      const k = (z.r - dd + 5) / (dd || 1);
      e.state = 'dodge'; e.goal.set(e.pos.x + (e.pos.x - z.x) * k, 0, e.pos.z + (e.pos.z - z.z) * k); e.dodgeT = 1; return;
    }
  }
  if (e.state === 'dodge' && (e.dodgeT -= .12) > 0) return;
  // 2) moral: muito machucado E muito assustado, foge (o limite apertou: eles lutam até mais tarde)
  if (e.role !== 'boss' && e.role !== 'kamikaze' && e.hp / e.maxHp < .25 && e.fear > 1.1 && (e.fledT = (e.fledT || 0) + .14) < 3) { // foge no máximo 3 s: depois volta para lutar (antes corria sem parar e o guerreiro nunca alcançava)
    e.state = 'flee'; e.goal.set(e.pos.x - dx / d * 30, 0, e.pos.z - dz / d * 30); tokens.delete(e); return; }
  e.fear = Math.max(0, e.fear - .02);
  const toward = (r, ang = 0) => { const a = Math.atan2(-dx, -dz) + ang; e.goal.set(tg.x + Math.sin(a) * r, 0, tg.z + Math.cos(a) * r); };
  // cavaleiro sem vez de atacar vira GUARDA-COSTAS: fica entre você e o aliado que ataca de longe
  // (xamã, arqueiro, necromante), de escudo erguido. Para acertar o de trás, contorne ou use área.
  if ((e.type === 'knight' || (e.job === 'escudeiro' && !e.shieldBroken)) && !tokens.has(e) && d > 7) {
    const ward = enemies.find(o => o.alive && o !== e && (o.role === 'support' || o.role === 'ranged' || o.role === 'necro') && distXZ(o.pos, e.pos) < 18 && !enemies.some(k => k !== e && k.guarding === o && k.alive));
    if (ward || (e.guarding?.alive && distXZ(e.guarding.pos, e.pos) < 22)) {
      const w = e.guarding = e.guarding?.alive ? e.guarding : ward, wx = tg.x - w.pos.x, wz = tg.z - w.pos.z, wl = Math.hypot(wx, wz) || 1;
      e.goal.set(w.pos.x + wx / wl * 2.6, 0, w.pos.z + wz / wl * 2.6); e.state = 'guard'; e.blockT = .3; return;
    }
  }
  e.guarding = null;
  if (e.mmoHome && tg === player && tactic(e, d)) return; // salto, cerco e curandeiro (tactics.js)
  if (e.role === 'melee' || e.role === 'boss') {
    // fichas de ataque: poucos atacam de cada vez, os outros cercam
    const maxTok = 3 + Math.floor(battle.wave / 3);
    if (!tokens.has(e) && d < 16 && (tokens.size < maxTok || e.role === 'boss')) tokens.add(e);
    if (tokens.has(e)) {
      e.state = d < e.reach + .5 ? 'attack' : 'approach';
      const slotA = e.slot; e.goal.set(tg.x + Math.cos(slotA) * e.reach * .7, 0, tg.z + Math.sin(slotA) * e.reach * .7);
      if (e.type === 'golem' && d > 9 && d < 22 && e.special <= 0) { e.state = 'charge'; e.chargeT = 1.3; e.chargeDir = V(dx / d, 0, dz / d); e.special = rand(6, 9); sound.roar(e.pos); }
    } else { e.state = 'circle'; e.slot += .15 * e.strafe; e.goal.set(tg.x + Math.cos(e.slot) * 8, 0, tg.z + Math.sin(e.slot) * 8); }
  } else if (e.role === 'ranged') {
    // arqueiro: fica entre 16 e 28 m, anda de lado e troca de direção às vezes
    if (Math.random() < .08) e.strafe *= -1;
    if (d < 14) toward(24, e.strafe * .3); else if (d > 30) toward(22); else toward(Math.min(d, 26), e.strafe * .45);
    e.state = d < 32 ? 'shoot' : 'approach';
  } else if (e.role === 'support') {
    // xamã: cura aliados feridos; se não houver, lança fogo de longe
    const hurt = enemies.find(o => o.alive && o !== e && o.hp < o.maxHp && distXZ(o.pos, e.pos) < 16);
    e.healTarget = hurt;
    if (d < 20) toward(32, e.strafe * .3); else toward(Math.min(d, 30), e.strafe * .4);
    e.state = 'cast';
  } else if (e.role === 'necro') {
    // necromante: fica longe e levanta os mortos; sem corpos por perto, chama esqueletos da terra
    if (d < 18) toward(30, e.strafe * .3); else toward(Math.min(d, 28), e.strafe * .4);
    e.state = 'necro';
    if (e.special <= 0) { e.special = rand(7, 9); raiseDead(e); }
  } else if (e.role === 'assassin') {
    if (e.cloak) { // invisível: dá a volta e chega pelas costas
      const bx = tg === player ? Math.sin(player.yaw) * 2.2 : 0, bz = tg === player ? Math.cos(player.yaw) * 2.2 : 0;
      e.goal.set(tg.x + bx, 0, tg.z + bz); e.state = 'approach';
      if (d < 3.4) { reveal(e, 2.5); e.state = 'attack'; e.cdT = Math.min(e.cdT, .3); }
    } else if (e.struck && e.swing <= 0) blinkAway(e);
    else { e.state = d < e.reach + .5 ? 'attack' : 'approach'; e.goal.set(tg.x, 0, tg.z); }
  } else { // espectro: zigue-zague até o jogador
    const side = Math.sin(performance.now() / 300 + e.phase) * 5;
    e.goal.set(tg.x + -dz / d * side, 0, tg.z + dx / d * side); e.state = 'approach';
  }
}

// desvio de obstáculos: testa frente, diagonais e lados e pega o caminho livre
const probeDirs = [0, .6, -.6, 1.2, -1.2, 1.8, -1.8];
function steer(e, dir) {
  if (e.fly) return dir;
  for (const a of probeDirs) {
    const c = Math.cos(a), s = Math.sin(a), x = dir.x * c - dir.z * s, z = dir.x * s + dir.z * c;
    const px = e.pos.x + x * (e.radius + 2.2), pz = e.pos.z + z * (e.radius + 2.2);
    if (!(flagAt(px, pz) & F_BUILD) && !near(px, pz, 1).some(t => t.solid && !t.dead && distXZ(t.pos, { x: px, z: pz }) < (t.box ? 0 : t.radius + e.radius))) return V(x, 0, z);
  }
  return dir;
}

// Grade espacial da separação entre inimigos: era um laço O(n²) por quadro (cada inimigo contra
// todos). Com invocações empilhando (portal, necromante, chefe, gosma), o custo explodia nas
// ondas finais. Agora cada inimigo só olha as células vizinhas (célula 6 m ≥ maior soma de
// raios); a grade é montada uma vez por quadro, antes do laço, com listas reaproveitadas.
const SEP_CELL = 6, sepGrid = new Map(), sepPool = [];
function buildSepGrid() {
  for (const list of sepGrid.values()) { list.length = 0; sepPool.push(list); }
  sepGrid.clear();
  for (const o of enemies) {
    if (!o.alive || o.held) continue;
    const k = Math.floor(o.pos.x / SEP_CELL) + ':' + Math.floor(o.pos.z / SEP_CELL);
    let list = sepGrid.get(k); if (!list) { list = sepPool.pop() || []; sepGrid.set(k, list); }
    list.push(o);
  }
}
export function updateEnemies(dt, now) {
  buildSepGrid(); tickTactics(dt);
  for (const e of enemies) {
    if (!e.alive) continue;
    if (timeStop.t > 0 && !e.puppet) continue; // tempo parado: congela no meio do movimento
    e.flash = Math.max(0, e.flash - dt * 4); e.cdT -= dt; e.special -= dt; if (e.poiseT > 0) e.poiseT -= dt;
    if (e.ward) { const b = e.g.userData.bubble; b.rotation.y += dt * .8; b.rotation.x += dt * .3; b.material.opacity = .4 + Math.sin(now / 200) * .15; }
    if (e.g.userData.body) { const k = 1 + Math.sin(now / 150 + e.phase) * .08; e.g.userData.body.scale.set(k, .8 / k, k); } // gosma pulsando
    if (e.g.userData.wings) { const f = Math.sin(now / 45 + e.phase) * .9; e.g.userData.wings[0].rotation.z = f; e.g.userData.wings[1].rotation.z = -f; } // asas do morcego
    if (e.g.userData.lid) e.g.userData.lid.rotation.x = -(.15 + Math.abs(Math.sin(now / (e.swing > 0 ? 70 : 220) + e.phase)) * (e.swing > 0 ? 1.1 : .35)); // mímico mastigando
    if (e.ghost) { e.vulnT = Math.max(0, (e.vulnT || 0) - dt); const o = e.vulnT > 0 ? .95 : .28 + Math.sin(now / 200) * .05; for (const m of e.mats) m.opacity = o; }
    if (e.element && Math.random() < .35) { const c = { fire: [4, 1.3, .2], ice: [1.5, 2.6, 4], bolt: [2.4, 2, 6] }[e.element]; glow.add(e.pos.x + rv(.4), e.pos.y + rand(.6, 2), e.pos.z + rv(.4), rv(.6), rand(.5, 2), rv(.6), rand(.3, .6), .3, .05, c, c.map(v => v * .2), 1, 0, 0); }
    if (e.elite && Math.random() < .5) { const a = Math.random() * 6.28; glow.add(e.pos.x + Math.cos(a) * e.radius * 1.6, e.pos.y + .2, e.pos.z + Math.sin(a) * e.radius * 1.6, 0, rand(1, 3), 0, .7, .35, .05, [4, 3, .8], [1, .6, .1], 1, 0, 0); } // aura dourada
    if (e.g?.__glbInstance) {
      if (!e.__glbFlashReady && e.flash > 0.05) {
        e.__glbFlashReady = true;
        e.g.__glbInstance.traverse(o => {
          if (!o.isMesh || !o.material) return;
          if (Array.isArray(o.material)) {
            o.material = o.material.map(m => { const c = m.clone(); e.mats.push(c); return c; });
          } else {
            const c = o.material.clone();
            o.material = c;
            e.mats.push(c);
          }
        });
      }
      if (!e.rig) e.hitT = Math.max(0, (e.hitT || 0) - dt);
      e.g.__glbInstance.rotation.x = (e.hitT || 0) > 0 ? -Math.min(0.32, e.hitT * 1.1) : 0;
    }
    for (const m of e.mats) m.emissive?.setRGB(e.flash * .62 + (e.frozen > 0 ? .2 : 0), e.flash * .30 + (e.frozen > 0 ? .5 : 0), e.flash * .16 + (e.frozen > 0 ? .8 : 0)); // v25: clarão branco-quente (antes vermelho, se confundia com fogo)
    if (!e.online && !e.puppet && !(e.rise > 0)) { tickFx(e, dt, (id, n) => withKind(id, () => damageEnemy(e, n, e.pos, 0, true, true))); if (!e.alive) continue; if (bossGuard(e, dt) === 'resist') popAt(e, e.height + .6, 'RESISTIU', '#cbd5e1'); } // efeitos (enemies/status_calc.js)
    if (e.held) continue; // na telecinese: quem manda é o jogador
    if (e.dummy) continue; // alvo de treino: fica parado e não ataca — só recebe dano
    if (e.staticTarget || e.treasureGoblin) continue; // estrutura destrutível / goblin do tesouro
    if (e.online) { onlineMobTick(e, dt); continue; } // mundo online: posição e golpes vêm do servidor
    if (e.puppet) { puppetTick(e, dt); continue; } // cooperativo: inimigo do servidor
    if (e.type === 'dragon') { updateDragon(e, dt, now); continue; }
    if (updateBoss(e, dt, now)) continue;
    const gy = groundY(e.pos.x, e.pos.z);
    if (e.rise > 0) { // saindo da terra
      e.rise -= dt * .9; e.pos.y = gy - Math.max(0, e.rise) * e.height;
      if (Math.random() < .4) dust(e.pos, 1, .8, 1.5);
      continue;
    }
    if (e.type === 'assassin' && !e.quarry) assassinTick(e, dt);
    if (e.role === 'portal') { e.knock.set(0, 0, 0); e.pos.x = e.home.x; e.pos.z = e.home.z; e.g.userData.disc && (e.g.userData.disc.rotation.z += dt * 2); } // portal não sai do lugar
    if (e.air) { // arremessado ou no tornado
      e.vel.y -= 20 * dt; e.pos.addScaledVector(e.vel, dt); e.g.rotation.x += dt * 4;
      if (e.pos.y <= gy) {
        const impact = e.vel.length();
        e.pos.y = gy; e.air = false; e.g.rotation.x = 0; e.stun = .8; dust(e.pos, 5, 1.5, 2);
        if (impact > 10) damageEnemy(e, (impact - 8) * (e.thrown ? .4 : .15) * mods.dmg, e.pos.clone().sub(e.vel), 0, true);
        if (e.thrown) { hurtArea(e.pos, 3, 2 * mods.dmg, 10); e.thrown = false; }
        e.vel.set(0, 0, 0);
      }
      continue;
    }
    if (e.frozen > 0) { e.frozen -= dt; if (e.frozen <= 0 && e.shell) { e.g.remove(e.shell); e.shell = null; } e.pos.y = gy; continue; }
    if ((e.think -= dt) <= 0 && !e.leap) { e.think = .12 + rand(0, .04); think(e); }
    if (e.castHeal) healerTick(e, dt);
    const leaping = e.leap && leapStep(e, dt); e.stun -= dt; e.tauntT = Math.max(0, (e.tauntT || 0) - dt); e.mudT = Math.max(0, (e.mudT || 0) - dt); e.slowT = Math.max(0, (e.slowT || 0) - dt); e.knock.multiplyScalar(Math.pow(.04, dt));
    const tg = e.tg || player, dx = tg.x - e.pos.x, dz = tg.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    let speed = e.stun > 0 ? 0 : e.speed * (1 - Math.min(.7, (e.chill || 0) * .7)) * (e.enraged ? 1.35 : 1) * (1 - weather.k.snow * .25) * ((e.blindT -= dt) > 0 ? .6 : 1) * (e.mudT > 0 ? .45 : 1) * (e.slowT > 0 ? .55 : 1); // neve atrasa todo mundo; névoa cegante também; lama e maldição sombria atrasam mais ainda
    if (e.state === 'dodge') speed *= 1.5; else if (e.state === 'approach' && e.rush > 1) speed *= e.rush; else if (e.state === 'flee') speed *= 1.2; else if (e.state === 'circle') speed *= .7; else if (e.state === 'wander') speed *= e.leashing ? 1.35 : .42;
    let want;
    if (e.state === 'charge') { // golem: investida em linha reta
      e.chargeT -= dt; want = e.chargeDir; speed = e.speed * 3;
      if (Math.random() < .5) dust(e.pos, 1, 1, 2);
      if (d < e.reach + .5) { hitTarget(e, e.dmg * .8); e.chargeT = 0; S.shake = 1.2; if (tg === player) { player.pushX = dx / d * 14; player.pushZ = dz / d * 14; } }
      if (e.chargeT <= 0) e.state = 'approach';
    } else {
      const gx = e.goal.x - e.pos.x, gz = e.goal.z - e.pos.z, gd = Math.hypot(gx, gz);
      want = gd > .6 ? steer(e, V(gx / gd, 0, gz / gd)) : V();
      if (gd < .6) speed = 0;
    }
    e.mv.lerp(want.multiplyScalar(speed), 1 - Math.pow(.02, dt)); // aceleração suave
    if (leaping) e.mv.copy(e.leap.v);
    e.pos.x += (e.mv.x + e.knock.x) * dt; e.pos.z += (e.mv.z + e.knock.z) * dt;
    // não se amontoam: só os vizinhos da grade espacial (célula atual + 8 em volta)
    const knockSp = e.knock.length();
    const ecx = Math.floor(e.pos.x / SEP_CELL), ecz = Math.floor(e.pos.z / SEP_CELL);
    for (let gx = ecx - 1; gx <= ecx + 1; gx++) for (let gz = ecz - 1; gz <= ecz + 1; gz++) {
      const list = sepGrid.get(gx + ':' + gz); if (!list) continue;
      for (const o of list) if (o !== e && o.alive) {
        const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz), min = e.radius + o.radius;
        if (od < min && od > 0) {
          e.pos.x += ox / od * (min - od) * .5; e.pos.z += oz / od * (min - od) * .5;
          // #2: efeito dominó — inimigo arremessado rápido bate noutro e transfere impacto
          if (knockSp > 8 && !(e.slamCd > 0) && !o.huge) {
            e.slamCd = .45;
            const sd = wallSlamDamage(knockSp);
            if (sd > 0) { damageEnemy(o, sd, e.pos, knockSp * .65, true); damageEnemy(e, Math.round(sd * .5), o.pos, 0, true); dust(o.pos, 4, 1.4, 2); }
          }
        }
      }
    }
    e.slamCd = Math.max(0, (e.slamCd || 0) - dt);
    const preX = e.pos.x, preZ = e.pos.z;
    if (!e.fly) pushOut(e.pos, e.radius);
    // #2: colisão forte contra parede/casa/pedra gera dano de impacto
    if (!e.fly && knockSp > 8 && e.slamCd <= 0 && Math.hypot(e.pos.x - preX, e.pos.z - preZ) > .08) {
      e.slamCd = .5;
      const sd = wallSlamDamage(knockSp);
      if (sd > 0) { damageEnemy(e, sd, V(preX, e.pos.y, preZ), 0, true); e.knock.multiplyScalar(-.25); dust(e.pos, 6, 1.8, 2.5); S.shake = Math.max(S.shake, .18); }
    }
    keepIn(e.pos, player, EDGE);
    // #2: arco vertical no ar + quique com poeira ao cair
    if (!e.fly && ((e.airY || 0) > 0 || (e.airVy || 0) > 0)) {
      e.airVy = (e.airVy || 0) - 26 * dt;
      e.airY = (e.airY || 0) + e.airVy * dt;
      if (e.airY <= 0) {
        e.airY = 0;
        if (e.airVy < -8) { dust(e.pos, 5, 1.5, 2); e.airVy = -e.airVy * .28; } else e.airVy = 0;
      }
    }
    e.pos.y = groundY(e.pos.x, e.pos.z) + (e.airY || 0) + (e.leapY || 0) + (e.fly ? 1.6 + Math.sin(now / 300 + e.phase) * .4 : 0);
    if (e.g && !e.fly) e.g.rotation.x = (e.airY || 0) > .1 ? clamp((e.airVy || 0) * -.04, -.45, .45) : 0;
    if (!e.fly && e.mv.lengthSq() > 1) { // pegadas dos inimigos (item 25): um passo a cada 2,5 m
      e.stepAcc = (e.stepAcc || 0) + e.mv.length() * dt;
      if (e.stepAcc > 2.5) { e.stepAcc = 0; const s = surfaceAt(e.pos.x, e.pos.z, flagAt(e.pos.x, e.pos.z), heightAt(e.pos.x, e.pos.z), snowU.value); if (s === 'snow' || s === 'mud') { e.side = (e.side || 1) * -1; addStep(prints, e.pos.x, e.pos.z, e.g.rotation.y, s, now, e.side); } else if (s === 'water') addRipple(prints, e.pos.x, e.pos.z, now); }
    }
    // vira suavemente para onde anda (ou para o jogador quando ataca)
    const face = e.state === 'flee' || e.state === 'dodge' || e.state === 'wander' ? (e.mv.lengthSq() > .05 ? Math.atan2(e.mv.x, e.mv.z) : e.g.rotation.y) : Math.atan2(dx, dz);
    let diff = face - e.g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); e.g.rotation.y += diff * Math.min(1, dt * 8);
    // animação de caminhada
    const moving = e.mv.length() / Math.max(.1, e.speed);
    if (e.g?.__glbAnim) {
      if (e.swing > 0 || (leaping && e.leap.go)) e.g.__glbAnim.play('attack'); else e.g.__glbAnim.move(moving > .1 ? e.mv.length() : 0);
      lensGuard(e.g, camera.position, e.height || 2); if (!e.fly) mobLunge(e.g, e.swing > 0 ? 1 - e.swing / (e.swingT || .7) : 0, e.huge || e.role === 'boss');
    }
    e.phase += dt * 7 * Math.min(1.5, moving);
    const sw = Math.sin(e.phase) * .7 * Math.min(1, moving);
    if (e.legs.length) { e.legs[0].rotation.x = sw - (e.rig?.crouch || 0); e.legs[1].rotation.x = -sw - (e.rig?.crouch || 0); }
    if (e.arms.length && e.swing <= 0) { e.arms[0].rotation.x = -sw * .7; e.arms[1].rotation.x = sw * .7; }
    if (e.rig) { // longe (> 60 m): anima o esqueleto 1 quadro a cada 3, somando o tempo — mesma velocidade, 1/3 do custo
      e.animAcc = (e.animAcc || 0) + dt;
      if (e.huge || distXZ(e.pos, player) < 60 || (e.animTick = ((e.animTick || 0) + 1) % 3) === 0) { animateRig(e, sw, moving, e.animAcc); e.animAcc = 0; }
    }
    // ataques
    if (e.swing > 0) {
      e.swing -= dt; const t = 1 - e.swing / e.swingT;
      e.arms[1] && (e.arms[1].rotation.x = -Math.sin(t * Math.PI) * 2);
      if (e.type === 'boss' && e.arms[0]) e.arms[0].rotation.x = -Math.sin(t * Math.PI) * 2;
      if (!e.hit && t > .55) {
        e.hit = true; if (e.ghost) e.vulnT = 1.6; // abriu a guarda
        if (e.type === 'boss') { bossSlam(e); }
        else if (d < e.reach + .8) hitTarget(e, e.dmg);
      }
    } else if (e.cdT <= 0 && e.stun <= 0 && !leaping) {
      if ((e.state === 'attack' || e.role === 'boss') && d < e.reach) { e.struck = true; sound.mobSwing(e, e.pos); e.cdT = e.cd; e.swingT = e.type === 'boss' ? 1.1 : e.mmoHome ? .78 : .45; if (e.mmoHome) strikeCue(e); e.swing = e.swingT; e.hit = false; if (!e.huge) shockRing(V(e.pos.x, groundY(e.pos.x, e.pos.z), e.pos.z), [3, .3, .2], e.reach + 1.5, .6, e.swingT * .8, .2); e.flash = Math.max(e.flash, .6); if (e.type === 'boss') e.slamAt = V(player.x, 0, player.z); }
      else if (e.state === 'shoot') { e.cdT = e.cd + rand(0, .8); shoot(e, e.type === 'efire' ? 'fire' : e.type === 'estorm' ? 'spark' : 'arrow'); e.arms[1] && (e.arms[1].rotation.x = -1.5); }
      else if (e.state === 'cast') {
        e.cdT = e.cd + rand(0, 1);
        if (e.healTarget?.alive) { const h = e.healTarget; h.hp = Math.min(h.maxHp, h.hp + 3); for (let i = 0; i < 16; i++) { const p = e.pos.clone().lerp(h.pos, i / 16).add(V(0, 1.5, 0)); glow.add(p.x, p.y, p.z, 0, 1, 0, .6, .8, .1, [1, 4, 1.5], [.2, 1, .3], 1, 0, 0); } sound.heal(e.pos); }
        else if (d < e.reach) shoot(e, 'fire');
      }
    }
    if (e.type === 'boss') bossThink(e, dt, d);
    if (e.fly) {
      if (Math.random() < .5) glow.add(e.pos.x + rv(.3), e.pos.y + .3, e.pos.z + rv(.3), 0, -.5, 0, .6, .6, .1, [1.5, .5, 3], [.3, .1, .6], 1, 0, 0);
      if (d < 1.6) { hitTarget(e, e.dmg); killEnemy(e, player, 2); }
    }
  }
  updateShots(dt);
  for (const c of corpses) {
    c.life -= dt;
    const e = c.e, g = e.g, gy = groundY(e.pos.x, e.pos.z), wy = waterLevelAt(e.pos.x, e.pos.z);
    c.v.y -= 24 * dt; e.pos.addScaledVector(c.v, dt);
    g.rotation.x += c.spin.x * dt; g.rotation.z += c.spin.z * dt;
    // #8 e #10: queda física realista com quique, rolamento, poeira e respingo na água
    if (!c.splashed && isWater(e.pos.x, e.pos.z) && gy < wy - .15 && e.pos.y < wy) { c.splashed = true; waterSplash(e.pos.x, e.pos.z, 1.1, c.v.y); c.v.multiplyScalar(.45); }
    if (!c.noGround && e.pos.y < gy) {
      e.pos.y = gy;
      if (c.v.y < -6 && !c.bounced) { c.bounced = true; c.v.y = -c.v.y * .32; c.v.x *= .55; c.v.z *= .55; c.spin.multiplyScalar(.6); dust(e.pos, 4, 1.2, 1.8); }
      else { c.v.y = 0; c.v.x *= Math.pow(.04, dt); c.v.z *= Math.pow(.04, dt); c.spin.multiplyScalar(Math.pow(.05, dt)); }
    }
    if (c.life < 1) { e.pos.y -= 1.6 * dt; g.scale.setScalar(Math.max(.05, c.life)); }
    if (c.life <= 0) { scene.remove(g); disposeEnemy(e); e.gone = true; }
  }
  prune(corpses, c => c.life > 0);
  prune(enemies, e => e.alive || !e.gone);
  for (const o of orbs) {
    o.life -= dt; o.t += dt;
    const me = V(player.x, heroChestY() - .2, player.z), d = o.m.position.distanceTo(me);
    if (d < 10) o.m.position.lerp(me, Math.min(1, dt * (12 - d) * .6));
    else o.m.position.y = groundY(o.m.position.x, o.m.position.z) + 1 + Math.sin(o.t * 3) * .2;
    // feixe: fica no chão embaixo do orbe; nos últimos 6 s pisca cada vez mais rápido (vai sumir!)
    o.beam.position.set(o.m.position.x, groundY(o.m.position.x, o.m.position.z), o.m.position.z);
    const blink = o.life < 6 ? (Math.sin(o.t * (10 + (6 - o.life) * 3)) > 0 ? 1 : .15) : 1;
    o.beam.visible = d > 2.5; o.beam.scale.set(1, .85 + Math.sin(o.t * 4) * .15, 1); o.m.visible = blink > .5 || o.life >= 6;
    o.beam.material.uniforms.a.value = blink;
    if (Math.random() < .4) glow.add(o.m.position.x, o.m.position.y, o.m.position.z, rv(.5), rand(.5, 1.5), rv(.5), .6, .5, .1, o.kind === 'hp' ? [1, 4, 1.2] : [1, 2, 5], [.2, .5, .2], 1, 0, 0);
    if (d < 1.4) { o.life = 0; if (o.kind === 'hp') stats.hp = Math.min(stats.maxHp, stats.hp + 20); else stats.mp = Math.min(100, stats.mp + 30); sound.pickup(); }
    if (o.life <= 0) { scene.remove(o.m, o.beam); o.m.material.dispose(); o.beam.material.dispose(); }
  }
  prune(orbs, o => o.life > 0);
  for (const r of rockRain) if ((r.t -= dt) <= 0) {
    explodeSmall(r.p);
    if (Math.hypot(player.x - r.p.x, player.z - r.p.z) < 4.5) damagePlayer(12, { pos: r.p });
  }
  prune(rockRain, r => r.t > 0);
}
function explodeSmall(p) { dust(p, 10, 2.5, 3); sparks(p.clone().add(V(0, 1, 0)), 14, [5, 2, .6], 9); sound.boom(p); S.shake = Math.max(S.shake, .5); }

// ---------- chefão: o Colosso ----------
const slamRing = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .6, .2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
slamRing.visible = false; scene.add(slamRing);
// Três fases, cada uma ensina uma reação diferente:
//  1 (100–66%): pancada com aviso no chão → saia do círculo
//  2 (66–33%): chuva de pedras marcada → esquive (Q) dos círculos; depois de cada pancada o
//     núcleo fica exposto 2,5 s e leva dano dobrado → janela para contra-atacar
//  3 (<33%): ondas de choque saindo do chão → pule (Espaço) ou esquive por cima
const waveRing = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2, .4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
waveRing.visible = false; scene.add(waveRing);
const rockRain = [];
function bossPhase(e) { return e.hp > e.maxHp * .66 ? 1 : e.hp > e.maxHp * .33 ? 2 : 3; }
function bossThink(e, dt, d) {
  const ph = bossPhase(e);
  if (ph !== (e.ph || 1)) {
    e.ph = ph; sound.roar(e.pos); S.shake = 1.8;
    banner(ph === 2 ? '🪨 Fase 2: chuva de pedras — esquive com Q!' : '🌋 Fase 3: ondas de choque — pule com Espaço!', 3.5);
    if (ph === 3) { e.enraged = true; for (const m of e.mats) m.emissiveIntensity = 2; e.waveT = 2.5; }
    e.rainT = 2;
  }
  if (e.exposed > 0) { e.exposed -= dt; for (const m of e.mats) m.emissive?.setRGB(1.5 + Math.sin(performance.now() / 60), .9, .2); }
  if (ph >= 2 && (e.rainT -= dt) <= 0) { // chuva de pedras: 5 marcas perto de você, caem 1,4 s depois
    e.rainT = ph === 3 ? 7 : 5.5;
    for (let i = 0; i < 5; i++) {
      const p = V(player.x + rv(i ? 14 : 2), 0, player.z + rv(i ? 14 : 2)); p.y = groundY(p.x, p.z);
      shockRing(p, [5, .8, .2], 4.5, .6, 1.4, .25); rockRain.push({ p, t: 1.4 });
    }
  }
  if (ph === 3 && (e.waveT -= dt) <= 0 && !e.wave) { e.waveT = 4.5; e.wave = { c: e.pos.clone(), r: 3 }; sound.boom(e.pos); }
  if (e.wave) {
    const w = e.wave; w.r += 16 * dt;
    waveRing.visible = true; waveRing.position.set(w.c.x, groundY(w.c.x, w.c.z) + .4, w.c.z); waveRing.scale.set(w.r, 1, w.r);
    waveRing.material.opacity = Math.max(0, 1 - w.r / 60);
    const dp = Math.hypot(player.x - w.c.x, player.z - w.c.z);
    if (!w.hit && Math.abs(dp - w.r) < 1.3 && player.jump < .6) { w.hit = true; damagePlayer(e.dmg * .5, e); }
    if (w.r > 60) { e.wave = null; waveRing.visible = false; }
  }
  if (e.swing > 0 && e.slamAt) { // aviso no chão antes da pancada: dá tempo de fugir
    slamRing.visible = true; slamRing.position.set(e.slamAt.x, groundY(e.slamAt.x, e.slamAt.z) + .3, e.slamAt.z);
    slamRing.scale.setScalar(10 * (1 - e.swing / e.swingT) + .1); slamRing.material.opacity = .8;
  } else slamRing.visible = false;
  if (e.special <= 0 && d > 12) { e.special = e.enraged ? 3.5 : 5; shoot(e, 'rock'); e.arms[0] && (e.arms[0].rotation.x = -2.2); }
  if ((e.summon -= dt) <= 0) { e.summon = e.enraged ? 10 : 15; for (let i = 0; i < 2; i++) spawnEnemy('wisp', e.pos.clone().add(V(rv(6), 0, rv(6)))); }
}
function bossSlam(e) {
  const p = e.slamAt || e.pos;
  if ((e.ph || 1) >= 2) { e.exposed = 2.5; popAt(e, e.height + 1, 'NÚCLEO EXPOSTO!', '#fde047'); }
  S.shake = 2.5; dust(V(p.x, groundY(p.x, p.z), p.z), 25, 6, 5); sound.boom(p);
  if (Math.hypot(player.x - p.x, player.z - p.z) < 10) { damagePlayer(e.dmg, e); player.pushX = (player.x - p.x) * 2.5; player.pushZ = (player.z - p.z) * 2.5; }
  for (const t of near(p.x, p.z, 10)) if (!t.dead && distXZ(t.pos, p) < 10 && t.kind !== 'building') t.hp = 0;
}
export function clearEnemies() {
  clearBossMech(); resetTactics();
  rockRain.length = 0; waveRing.visible = false; slamRing.visible = false;
  for (const e of enemies) { e.alive = false; scene.remove(e.g); varietyDeath(e); disposeEnemy(e); } // alive=false: quem guardou a referência (chefe da missão, alvo do golem) vê que acabou
  for (const c of corpses) if (!c.e.gone) { scene.remove(c.e.g); disposeEnemy(c.e); } corpses.length = 0;
  for (const s of shots) scene.remove(s.mesh);
  // orbes de vida/mana também saem: antes ficavam parados na cena no menu e reapareciam na
  // partida seguinte até a vida útil vencer (a atualização deles mora em updateEnemies)
  for (const o of orbs) { scene.remove(o.m, o.beam); o.m.material.dispose(); o.beam.material.dispose(); }
  orbs.length = 0;
  enemies.length = shots.length = 0; tokens.clear(); slamRing.visible = false; clearBossFx();
}

// ---------- dragão: voa em círculos, dá rasantes cuspindo fogo e cai quando congelado ----------
const wingGeo = (() => {
  const P = [[0, 0, 0], [6, .6, -.8], [11, -.4, -2.6], [8.5, -.6, -5], [5, -.4, -5.6], [1.5, -.2, -4]], pos = [];
  for (let i = 1; i < P.length - 1; i++) pos.push(...P[0], ...P[i], ...P[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
})();
const dragonEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, .3) }); // olhos âmbar brilhando
export function dragonModel(own) {
  const g = new THREE.Group(), scales = own(new THREE.MeshStandardMaterial({ color: '#5c1c14', roughness: .55, metalness: .25, emissive: new THREE.Color(.25, .03, 0) }));
  const belly = own(new THREE.MeshStandardMaterial({ color: '#b07a3a', roughness: .7 }));
  const memb = own(new THREE.MeshStandardMaterial({ color: '#3a0f0c', roughness: .8, side: THREE.DoubleSide, transparent: true, opacity: .92 }));
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!Q.shadow; parent.add(m); return m; };
  add(sphereG, scales, 0, 0, 0).scale.set(1.7, 1.5, 3.6);
  add(sphereG, belly, 0, -.5, .3).scale.set(1.3, 1.1, 3);
  const neck = [], tail = [];
  for (let i = 0; i < 5; i++) neck.push(add(sphereG, scales, 0, .5 + i * .55, 3.2 + i * .9));
  neck.forEach((m, i) => m.scale.setScalar(1 - i * .12));
  const head = new THREE.Group(); head.position.set(0, 3.4, 7.6); g.add(head);
  add(sphereG, scales, 0, .12, -.1, head).scale.set(.62, .5, .75); // crânio
  add(new THREE.CylinderGeometry(.26, .5, 1.7, 8).rotateX(Math.PI / 2), scales, 0, -.02, 1.05, head); // focinho
  for (const x of [-1, 1]) {
    add(new THREE.ConeGeometry(.16, .5, 5), scales, x * .36, .45, .45, head).rotation.set(.6, 0, x * -.3); // sobrancelha
    for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(.04, .18, 4), M.bone || belly, x * (.24 - k * .03), -.3, .6 + k * .35, head).rotation.x = Math.PI; // dentes
    add(sphereG, new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .02, 0) }), x * .12, .1, 1.88, head).scale.setScalar(.05); // narinas
  }
  const jaw = add(new THREE.BoxGeometry(.9, .3, 1.8), belly, 0, -.5, .5, head);
  for (const x of [-1, 1]) { add(new THREE.ConeGeometry(.15, 1.2, 6), belly, x * .4, .6, -.4, head).rotation.x = -.9; add(sphereG, dragonEye, x * .4, .2, .55, head).scale.set(.1, .13, .1); }
  const mouth = new THREE.Object3D(); mouth.position.set(0, -.2, 1.7); head.add(mouth);
  for (let i = 0; i < 8; i++) tail.push(add(sphereG, scales, 0, 0, -3.4 - i * 1.1));
  tail.forEach((m, i) => m.scale.setScalar(1.1 - i * .12));
  const wings = [-1, 1].map(sx => { const w = new THREE.Group(); w.position.set(sx * 1.3, .9, .8); w.scale.x = sx; g.add(w); add(wingGeo, memb, 0, 0, 0, w); return w; });
  for (const [x, z] of [[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]]) add(new THREE.CylinderGeometry(.25, .18, 1.6, 6), scales, x, -1.5, z);
  g.userData = { neck, tail, head, jaw, wings };
  return { g, legs: [], arms: [], mats: [scales, belly, memb], mouth };
}
const breathDmg = { t: 0 };
function updateDragon(e, dt, now) {
  const u = e.g.userData, gy = groundY(e.pos.x, e.pos.z);
  e.flying = e.pos.y - gy > 6;
  const flap = Math.sin(now / (e.state === 'grounded' ? 400 : 180));
  u.wings.forEach(w => w.rotation.z = (e.state === 'grounded' ? .9 : flap * .7));
  u.neck.forEach((m, i) => m.position.x = Math.sin(now / 500 + i * .6) * .25 * i);
  u.tail.forEach((m, i) => m.position.x = Math.sin(now / 400 - i * .5) * .3 * i);
  u.jaw.rotation.x = e.breath > 0 ? .5 : .05;
  e.flash = Math.max(0, e.flash - dt * 4);
  if (e.frozen > 0) { // congelado: despenca e fica no chão vulnerável
    e.frozen -= dt; e.state = 'grounded'; e.vel.y -= 25 * dt; e.pos.y = Math.max(gy, e.pos.y + e.vel.y * dt);
    if (e.pos.y <= gy && e.vel.y < -8) { S.shake = 1.5; dust(e.pos, 20, 5, 4); e.vel.y = 0; }
    if (e.frozen <= 0 && e.shell) { e.g.remove(e.shell); e.shell = null; e.state = 'circle'; e.vel.set(0, 0, 0); }
    return;
  }
  if (!e.enraged && e.hp < e.maxHp * .35) { e.enraged = true; sound.roar(e.pos); }
  const sp = e.speed * (e.enraged ? 1.3 : 1);
  let want;
  e.next -= dt;
  if (e.state === 'circle') {
    e.ang += sp / 45 * dt;
    want = V(player.x + Math.cos(e.ang) * 45, groundY(player.x, player.z) + 32, player.z + Math.sin(e.ang) * 45);
    if (e.next <= 0) {
      if (Math.random() < .6) { e.state = 'swoop'; e.swoopT = 4.5; const dir = V(player.x - e.pos.x, 0, player.z - e.pos.z).normalize(); e.swoopEnd = V(player.x + dir.x * 40, 0, player.z + dir.z * 40); sound.roar(e.pos); }
      else { e.state = 'hover'; e.hoverT = 5; e.shotT = 1; }
      e.next = e.enraged ? 5 : 8;
    }
  } else if (e.state === 'swoop') { // rasante: mergulha até o jogador e passa por cima cuspindo fogo
    e.swoopT -= dt;
    const dP = distXZ(e.pos, player), target = dP > 12 ? V(player.x, groundY(player.x, player.z) + 9, player.z) : e.swoopEnd.clone().setY(gy + 20);
    want = target; if (dP < 34 && dP > 6) e.breath = .2;
    if (e.swoopT <= 0 || (dP > 40 && e.swoopT < 2)) e.state = 'circle';
  } else { // pairando: lança bolas de fogo
    e.hoverT -= dt; e.shotT -= dt;
    const dir = V(e.pos.x - player.x, 0, e.pos.z - player.z).normalize();
    want = V(player.x + dir.x * 32, groundY(player.x, player.z) + 24, player.z + dir.z * 32);
    if (e.shotT <= 0) { e.shotT = e.enraged ? .7 : 1.1; e.tg = player; shoot(e, 'fire'); }
    if (e.hoverT <= 0) e.state = 'circle';
  }
  const to = want.sub(e.pos), dist = to.length();
  e.mv.lerp(to.normalize().multiplyScalar(Math.min(sp * (e.state === 'swoop' ? 1.6 : 1), dist * 2)), 1 - Math.pow(.15, dt));
  e.pos.addScaledVector(e.mv, dt);
  e.pos.y = Math.max(e.pos.y, gy + 3);
  if (e.mv.lengthSq() > 1) { const yaw = Math.atan2(e.mv.x, e.mv.z); let d = yaw - e.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); e.g.rotation.y += d * Math.min(1, dt * 3); e.g.rotation.z = -d * .6; }
  // sopro de fogo: cone para frente e para baixo a partir da boca
  if (e.breath > 0) {
    e.breath -= dt;
    const m = e.mouth.getWorldPosition(V()), fwd = V(Math.sin(e.g.rotation.y), -.45, Math.cos(e.g.rotation.y)).normalize();
    for (let i = 0; i < 8; i++) { const v = fwd.clone().multiplyScalar(rand(18, 28)).add(V(rv(3), rv(3), rv(3))); glow.add(m.x, m.y, m.z, v.x, v.y, v.z, rand(.6, 1), 1, 4, FIRE0, FIRE1, .7, .6, -1); }
    const toP = V(player.x, heroChestY(), player.z).sub(m), dp = toP.length();
    if (dp < 28 && toP.normalize().dot(fwd) > Math.cos(.42) && (breathDmg.t -= dt) <= 0) { breathDmg.t = .25; damagePlayer(e.dmg * .3, e); }
    if (Math.random() < .3) { const g2 = m.clone().addScaledVector(fwd, 20); g2.y = groundY(g2.x, g2.z); fire(g2, 3, 2, 2, 2); ignite(g2.x, g2.z); }
  }
  for (const mt of e.mats) mt.emissive?.setRGB(.25 + e.flash * 3, .03 + e.flash * .3, e.flash * .2);
}

// ---------- necromante ----------
// guarda onde os inimigos morreram nos últimos 25 s: é dali que os esqueletos levantam
export const graves = [];
function raiseDead(e) {
  const now = performance.now(); prune(graves, g => now - g.t < 25000);
  let spots = graves.filter(g => Math.hypot(g.x - e.pos.x, g.z - e.pos.z) < 30).slice(0, 3);
  const fresh = spots.length > 0;
  if (!fresh) spots = [0, 1].map(() => ({ x: e.pos.x + rv(8), z: e.pos.z + rv(8) }));
  if (enemies.filter(o => o.alive && o.type === 'skeleton').length > 8) return;
  e.arms[1] && (e.arms[1].rotation.x = -2.4);
  for (const g of spots) {
    if (fresh) graves.splice(graves.indexOf(g), 1);
    const s = spawnEnemy('skeleton', { x: g.x, z: g.z }); if (!s) continue;
    s.rise = 1; s.pos.y = groundY(g.x, g.z) - s.height;
    // feixe verde do cajado até a cova
    const from = e.pos.clone().add(V(0, 2.4, 0)), to = V(g.x, groundY(g.x, g.z) + .3, g.z);
    for (let i = 0; i < 24; i++) { const p = from.clone().lerp(to, i / 24); glow.add(p.x, p.y, p.z, rv(.4), rand(.2, 1), rv(.4), rand(.5, 1), .7, .1, [1, 5, 1.6], [.3, 1.2, .2], 1, 0, 0); }
    for (let i = 0; i < 18; i++) glow.add(to.x + rv(1), to.y, to.z + rv(1), rv(1.5), rand(2, 5), rv(1.5), rand(.6, 1.2), .9, .1, [1.2, 6, 2], [.2, 1, .3], 1, .2, 2);
  }
  sound.heal(e.pos); sound.crumble(e.pos);
}
// ---------- assassino ----------
// invisível de verdade (o modelo some); só uma fumaça fraca nos pés denuncia onde ele está
function assassinTick(e, dt) {
  if (e.cloak === undefined) e.cloak = true;
  e.g.visible = !e.cloak;
  if (e.cloak) {
    if (Math.random() < .25) smoke(e.pos.clone().add(V(0, .3, 0)), 1, .4, .6, 1.4, .05);
    if (e.flash > .5) reveal(e, 3); // levou um golpe: aparece
  } else if (e.cloakT > 0) e.cloakT -= dt;
  else if (e.swing <= 0 && !e.struck) { e.cloak = true; puff(e.pos); }
}
function puff(p) { smoke(p.clone().add(V(0, 1, 0)), 14, 1.2, 2, 2, .07); for (let i = 0; i < 10; i++) glow.add(p.x, p.y + 1, p.z, rv(3), rand(0, 3), rv(3), .5, .5, .1, [2, .3, .4], [.4, 0, .1], 1, 0, 2); sound.blink(); }
function reveal(e, t) { if (!e.cloak) return; e.cloak = false; e.cloakT = t; puff(e.pos); }
function blinkAway(e) {
  puff(e.pos); e.struck = false; e.cloak = true;
  for (let i = 0; i < 12; i++) {
    const a = rand(0, 7), x = clamp(e.pos.x + Math.cos(a) * 24, -EDGE, EDGE), z = clamp(e.pos.z + Math.sin(a) * 24, -EDGE, EDGE);
    if (!(flagAt(x, z) & (F_WATER | F_BUILD))) { e.pos.set(x, groundY(x, z), z); break; }
  }
}
