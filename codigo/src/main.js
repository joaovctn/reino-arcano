// Ponto de entrada: carrega o mundo (com workers), mostra o menu e roda o laço do jogo.
// @imports-begin
import { damageEnemy, dropOrb, enemies, enemyTypes, killEnemy, makeElite, spawnEnemy } from './enemies/enemies.js';
import { aimPoint, toScreen, updateAim } from './aim.js';
import { SPELL, castBlink, castClap, castMeteor, castQuake, castRoots, castRune, castStorm, castTidal, castTornado, castWave, chargeCtx, dash, explode, forced, freezeEnemy, pressSpell, releaseSpell, roots, rune, slash, spellCharge, strike, styleBreak, tapSlash, tornados, updateShards, withKind } from './magic/spells.js';
import { claim, near, things } from './world/things.js';
import { MISSIONS, abortMission, mission, onMissionEnd, rushDone, startMission, updateMission } from './meta/missions.js';
import { applyTalents, earn, meta, storyDone } from './meta/talents.js';
import { hasCalib } from './magic/calib.js';
import { startTutorial, updateTutorial } from './ui/tutorial.js';
import { gameOver, pauseHooks, showEnd, togglePause } from './ui/hud.js';
import { setWeather, updateWeather, weather } from './core/weather.js';
import { updateWater } from './world/water.js';
import { fam, resetFamiliar, updateFamiliar } from './magic/familiar.js';
import { buff, buildExtras, cheerPeople, chests, clearBuff, clearFires, igniteArea, shrines, updateExtras, villagers } from './world/extras.js';
import { day } from './core/daynight.js';
import { applyDaily, resetDaily, saveDaily } from './meta/daily.js';
import { startMusic, updateMusic } from './core/music.js';
import { distXZ, syncView } from './core/util.js';
import { photo, takePhotoNow } from './ui/photo.js';
import { stat, statMax, stats2 } from './meta/stats.js';
import { toast } from './meta/achievements.js';
import { updateSpellFx } from './fx/spellfx.js';
import { saveSettings, settings, shouldAutoCalm } from './core/settings.js';
import { setVoice, voice } from './magic/voice.js';
import { toggleDiag, updateDiag } from './ui/diag.js';
import { dismount, mount, toggleMount, toggleWolf, updateMount, updateWolf, wolf } from './world/mount.js';
import { updateBossFx } from './enemies/bosses.js';
import { react, updateElements } from './magic/elements.js';
import { dungeon, dungeonLight, enterDungeon, leaveDungeon, updateDungeon } from './world/dungeon.js';
import { clearBuilds, placeBuild, updateBuilds } from './world/towers.js';
import { ev, startEvent, startRaid, stopEvent, updateEvents } from './world/events.js';
import { applyCosmetics, buyOrWear } from './meta/cosmetics.js';
import { ar, arAfterLight, toggleAR, updateAR } from './world/ar.js';
import { updateTouch } from './ui/touch.js';
import { clip, recordClip, updateClip } from './ui/clip.js';
import { initDialog, updateNpc } from './world/npc.js';
import { track } from './meta/telemetry.js';
import { startSession } from './meta/leaderboard.js';
import { initI18n, tr } from './ui/i18n.js';
import { coop, coopNames, duelPlace, onData, setCoopStarter, updateCoop, updateCoopNet } from './net/coop.js';
import { motionBlur, motionOf, setupPostFx, updatePostFx } from './core/postfx.js';
import { bloom, composer, grade, shadowCalm, sky, sun, sunDir } from './core/engine.js';
import { applyEvolutions, lvl, renderEvolutions } from './meta/progress.js';
import { applyAccess, showCaption, updateAccess, updateGamepad, wrapCaptions } from './ui/access.js';
import { prefetchTracking, stopTracking } from './hand/tracking.js';
import { startReplay, stopReplay } from './meta/replay.js';
import { account, activeAccountLabel, autoSave, initAccountUi, pullCloud, reopen, reopenStep } from './meta/account.js';
import { fxq } from './fx/particles.js';
import { resetMatch } from './meta/matchstats.js';
import { buildRegions, region, regionMood, resetRegions, updateRegions } from './world/regions.js';
import { applyGear, gearLook, refreshLiveStats, setLiveStatsRefresher } from './meta/gear.js';
import { initQuests } from './meta/quests.js';
import { startLive } from './net/live.js';
import { RtcConn } from './net/rtc.js';
import { LEVELS, MOBILE, VERSION, level, qAuto, setQualityLevel } from './config.js';
import { applyMutators, clearMutators, mutCrystalBonus, resetDirector, updateDirector } from './enemies/director.js';
import { updateObjectives } from './meta/objectives.js';
import { altCounts, announceAlts, live, resetAlts, updateAlts } from './magic/alts.js';
import { CUTCOL, bigHit, impact, impactCounts, inkFrame, updateImpact } from './fx/impact.js';
import { SFX, sound } from './core/audio.js';
import { shouldAutoPause } from './core/autopause.js';
import { addBox, loadPhysics, physCounts, updatePhysics } from './fx/physics.js';
import { carve, heightAt } from './world/terrain.js';
import { gpuGrass, grassWalkers, refreshGrassGPU, updateGrassGPU, updateGrassWave } from './world/grassgpu.js';
import { timeStop, updateTimeStop } from './magic/timestop.js';
import { golem, updateGolem } from './magic/golem.js';
import { ANCIENT, buildAncient, updateAncient } from './world/ancient.js';
import { cutGroup, emitters, keptBounds, meteors, pieces, shatter } from './fx/destruction.js';
import { closeTrainer, openTrainer, updateTrainer } from './ui/trainer.js';
import { ngReward } from './meta/ngplus.js';
import { blood, updateBloodMoon } from './world/bloodmoon.js';
import { updateWeatherFx } from './core/weatherfx.js';
import { openBestiary } from './meta/bestiary.js';
import { clearIce, updateIce } from './fx/icefloor.js';
import { introSeek, playIntro, updateIntro } from './ui/intro.js';
import { highlightsStart, highlightsStop } from './ui/highlights.js';
import { skyLife, updateSky } from './world/sky.js';
import { updateCine } from './fx/cinema.js';
import { awaken, masteryLvl, perfectCut, tryAwaken, updatePower } from './magic/power.js';
import { openMyGestures } from './ui/mygestures.js';
import { featureOf, thresholdOf } from './magic/customgest.js';
import { nemesisMatchEnd, nemesisOnDeath, noteHitter, spawnNemesisNow, updateNemesis } from './meta/nemesis.js';
import { castForged, openForge } from './magic/forge.js';
import { openWandHost, startWandPhone, wandCode, wandMsg } from './net/wand.js';
import { enterLandscape, leaveLandscape } from './ui/orient.js';
import { freeDebug, updateFreeplay } from './world/freeplay.js';
import { CAMPS, buildCamps, updateCamps } from './world/camps.js';
import { chRew } from './meta/chapterdiff.js';
import { aldricSay, updateAldric } from './meta/aldric.js';
import { toggleBigMap } from './ui/bigmap.js';
import { updateQuickbar } from './ui/quickbar.js';
import { openBook, updateBook } from './meta/book.js';
import { combatMul, counter, lastAim, lastSlash, noteElement, perfectDodge, updateWeakPoints } from './magic/combat2.js';
import { brew, drink, herbList, openHouse, openPotions, requestMarks, updateVillage2, wizHouse } from './world/village2.js';
import { rubbleStats } from './fx/rubble.js';
import { updateWeatherVis, weatherVis } from './fx/weathervis.js';
import { updateFootprints } from './fx/footprints.js';
import { pet, updatePet } from './meta/pet.js';
import { firstRun, startFirstRun, updateFirstRun } from './meta/firstrun.js';
import { areaHit, dungeon2 } from './world/dungeon2.js';
import { ARENA_HP, arena, arenaDps, arenaElapsed, arenaStart, arenaStop } from './magic/arena.js';
import { mods } from './state.js';
import { texStats } from './core/textures.js';
import { cycleTarget, lockNearest, tgt, updateTarget } from './ui/target.js';
import { objectives, toggleQuestLog, updateQuestLog } from './ui/questlog.js';
import { fogPercent, portals, tryTravelAt, updateTravel } from './world/travel.js';
import { applyHotbar, openHotbarEditor } from './ui/hotbar.js';
import { applyClass, updateClass } from './meta/wizard.js';
import { updatePlaza } from './net/plaza.js';
import { openProfessions, updateProfessions } from './meta/professions.js';
import { companionDbg, hireCompanion, updateCompanion } from './world/companion.js';
import { chainObjective, updateChain } from './world/chain.js';
import { updateLod } from './world/lod.js';
import { updateTorches } from './world/torches.js';
import { updateVisual29 } from './fx/visual29.js';
import { updateCombat29 } from './magic/combat29.js';
import { updateExplore29 } from './world/explore29.js';
import { updateMeta29 } from './meta/meta29.js';
import { refreshFlowers, updateGraphics30 } from './fx/graphics30.js';
import { updateContent31 } from './meta/content31.js';
import { updateLore32 } from './meta/lore32.js';
import { updateRewind } from './magic/rewind33.js';
import { updateCinema34 } from './fx/cinema34.js';
import { applyGrand35Bonuses, hasStarAsteroids, resetGrand35, updateGrand35 } from './world/grand35.js';
import { duelDbg, duelHooks, openDuelPicker, startDuel, stopDuel, updateDuel } from './world/duel.js';
import { castShadowClones, resetEpic36, updateEpic36 } from './world/epic36.js';
import { resetEpic37, updateEpic37 } from './world/epic37.js';
import { initVisPhys38, resetVisPhys38, triggerAvalanche, updateVisPhys38 } from './fx/visphys38.js';
import { resetChaos39, updateChaos39 } from './world/chaos39.js';
import { resetV40, updateV40 } from './world/v40.js';
import { learnCeil, stepPerfAdapt } from './core/enginecalc.js';
import { CAMERA_DISABLED } from './meta/mmo_core.js';
import { lootDrops, resetLoot3D, updateLoot3D } from './world/loot3d.js';
import { allocateAttr, applyRpgProgression, drinkQuickPotion, openAlchemistModal, openMageMasterModal, openQuestCaptainModal, updateRpgUi } from './meta/rpg_state.js';
import { buildTownNpcs, townNpcs, updateTownNpcs } from './world/town_npcs.js';
import { resetMobsMmo, updateMobsMmo } from './world/mobs_mmo.js';
import { buildRealmGatekeeper, getActiveRealm, openWorldMapModal, resetRealmState, travelToRealm, updateRealmPortal } from './world/realms_mmo.js';
import { updatePartyHud } from './ui/party_hud.js';
import { adminLegendaryKit, createMmoItem, tierForLevel } from './meta/gear_mmo.js';
import { dismountMmoMount, mmoMount, openStablesModal, toggleMmoMount, triggerMountCharge, updateMmoMount } from './world/mmo_mounts.js';
import { bloodCastle, enterBloodCastle, leaveBloodCastle, updateBloodCastle } from './world/blood_castle.js';
import { getActiveTreasureGoblin, resetTreasureGoblin, spawnTreasureGoblin, updateTreasureGoblin } from './world/treasure_goblin.js';
import { castleSiege, openGuildModal, plantGuildBanner, startCastleSiege, stopCastleSiege, updateCastleSiege } from './world/guild_siege.js';
import { raidMech, resetRaidMechanics, spawnRaidPillar, spawnRaidSoak, updateRaidMechanics } from './world/raid_mechanics.js';
import { buildRoyalGuards, openKarmaModal, recordKarmaEvent, royalGuards, updateRoyalGuards } from './world/royal_guards.js';
import { onIncomingCoopChat, onIncomingCoopTrade, openPartyChatModal, openTradeModal, sendPartyChat } from './net/coop_social.js';
import { assetsState, attachGlbToGroup, heroAvatar, initAssets3D, mixStats, openAssetStudioModal, syncHeroClassAvatar, syncHeroGlbWeapons, updateAssets3D } from './core/assets3d.js';
import { applyBiomePbrMood, getActiveBiomePbr } from './core/pbr_biomes.js';
import { castBasicClassAttack, castClassSkill, classState, clearClassEntities, cycleWarriorStance, getActiveHeroClass, heroMove, openClassShopModal, selectHeroClass, updateClassSkills } from './magic/class_skills.js';
import { clearBossTelegraphs, spawnBossTelegraph, updateBossTelegraphs } from './enemies/boss_telegraph.js';
import { collectNearestGatherNode, gatherNodes, updateGatherNodes } from './world/gather_nodes.js';
import { openClassSelectModal } from './ui/class_select.js';
import { closeMmoLobby, continueHero, leaveTo, loadAccountRoster, openMmoLobby, setLeaveHandler, setLobbyEnterWorldHandler } from './ui/mmo_lobby.js';
import { triggerDodgeRoll, updateRaidSystems } from './world/raid_systems.js';
import { updateEndgameSystems } from './world/endgame_systems.js';
import { cry, initSfxPack } from './core/sfx_pack.js';
import { dropLink, muteLink, onOnlineEnd, onlineFalls, onlineMobs, onlineOthers, startOnline, stopOnline, updateOnline } from './online/world.js';
import { online } from './online/state.js';
import { closePanel, openChronicle, openOnlineQuest } from './online/ui.js';
import { tickCrypt } from './online/crypt.js';
import { WORLD_SEED, seeded } from './core/seed.js';
import { bakeWalls } from './online/walls_calc.js';
import { deepWater, groundY } from './world/buildings.js';
import { tickCraft } from './online/craft.js';
import { tickCity } from './online/city.js';
import { CLASS_TREE } from './meta/skill_tree.js';
import { buyMaster, buyPassive, choosePath, treeOf } from './meta/tree_state.js';
import { damagePlayer } from './player.js';
import { fight, fightReport, tickFight } from './meta/fight_log.js';
import { bossMech, updateBossMech } from './enemies/boss_mechanics.js';
import { giveJob } from './enemies/tactics.js';
import { showFightCard } from './ui/fight_card.js';
import { parry, parryPress, tickParry } from './magic/parry.js';
import { soloHunt, startSoloHunt, tickHunt } from './world/hunts.js';
import { mapMarks, marks, placeMark, tickMarks } from './ui/marks.js';
import { tickPlan, tickPost } from './online/frost.js';
import { openSecrets, secretFound, tickSecrets } from './world/secrets.js';
import { playGesture, tickGestures } from './ui/gestures.js';
import { trialClaim, trialGoal, trialOf } from './meta/trials.js';
import { applyTemplate, followPlan } from './meta/templates.js';
import { makeLegend } from './meta/legends_calc.js';
import { openTalk, residentRows, tickResidents } from './world/residents.js';
import { openBank, openFactions, openFinder, tickBoards } from './online/social2.js';
import { openHealth, renderHealth } from './meta/health_panel.js';
import { initPad, tickPad } from './ui/combat_pad.js';
import { initHud, tickHudEdit } from './ui/hud_edit.js';
import { tickQuestPath } from './meta/quest_path.js';
import { tickGates } from './online/gates.js';
import { strikeTime } from './fx/strikes.js';
import { classSkillById, heroAvatarAssetForClass, starterWeaponForClass } from './meta/classes_calc.js';
import { initTapGuard } from './ui/tap_guard.js';
import { FORMS, drawForm, remoteForm, setForm } from './magic/mage_forms.js';
import { openSkills } from './online/skill_board.js';
import { showPerf, tickPerf } from './ui/perf_card.js';
import { openBeasts } from './online/bestiary.js';
import { openClan, openCombos } from './online/realm.js';
import { openGems, openLooks } from './online/jewels.js';
import { tickSwamp } from './online/swamp.js';
import { supremeFx } from './magic/supreme.js';
import { openRaid, openWeek } from './online/raid.js';
import { tickSky } from './online/sky_isles.js';
import { ISLES } from './world/sky_isles_calc.js';
import { openTalents } from './online/talents.js';
import { SPEC_MAKE } from './online/spec_fx.js';
import { finisher } from './online/finisher.js';
import { openPets } from './online/companions.js';
import { openRiddle } from './online/ruins.js';
import { onRealm, openAlley } from './online/alley.js';
import { onReborn, openReborn } from './online/reborn.js';
import { onCarcass } from './online/carcass.js';
import { openHome } from './online/home.js';
import { onVale, openVale } from './online/vale.js';
import { openBond } from './online/bond.js';
import { KINDS, treeMesh } from './world/vegetation.js';
import { placeKey, tickSoundscape } from './core/soundscape.js';
import { cues, warn } from './ui/danger.js';
import { held, holdDown, holdUp, tickHold } from './magic/hold_cast.js';
import { initInspect, openKits } from './online/kits.js';
import { rideLance, rideSwing, smashAhead } from './online/field.js';
import { openMarket, openWorkshop } from './online/trade.js';
import { lootFound, openAlbum, openOnlineBag, openOnlineShop } from './online/bag.js';
import { heroShot } from './online/hero_shot.js';
import { openRegions } from './online/regions.js';
import { openChat } from './online/chat.js';
import { drawMenuHero } from './ui/menu_hero.js';
import { watchUpdates } from './ui/update.js';
import { seasonLook } from './world/season_look.js';
import { dressBody } from './enemies/mob_looks.js';
import { pickArm } from './magic/arm_combat.js';
import { openArsenal } from './ui/arsenal.js';
import { watchOverlays } from './ui/closer.js';
import { openStable } from './online/deeds.js';
import { cullStats, warm, warmStats, watchNew } from './core/lighten.js';
import { pcState } from './ui/pc_keys.js';
import { keepLoop, loadSamples, loopCount, samplesReady, useSamples } from './core/samples.js';
import { drawGameMenu } from './ui/game_menu.js';
import { perfFrame } from './ui/perf_report.js';
import { geo, geoBound, setGeoCut } from './core/geo.js';
import { tinyStats } from './core/tinycull.js';
import { benchFrame } from './ui/perf_bench.js';
import { liftState } from './online/lift.js';
import { eloState } from './online/elo.js';
import { colossi, updateColossi } from './world/colossi.js';
import { signState } from './online/sign.js';
import { campState } from './online/camp.js';
import { looksState } from './online/looks.js';
import { bakeGroup } from './fx/bake.js';
import { gateTemplate } from './magic/supreme2.js';
import { army } from './magic/army.js';
import { marksEvent, marksHit, marksHurt, marksState } from './online/class_marks.js';
import { feelChain, feelHit, feelKill, feelNow, feelState, feelWarm, hitImpact, hitNumber, traitShow } from './online/feel.js';
import { openMaestria } from './online/maestria.js';
// @imports-end
import { frameDue } from './core/fpscap.js';
import { model } from './enemies/enemies.js'; // manual: o gerador pula o nome "model"
//
// Ordem de cada quadro:
//   mão -> jogador -> magias -> inimigos -> mundo -> efeitos -> dia/noite -> desenho -> interface
import * as THREE from 'three';
import { Q } from './config.js';
import { S, player, stats, resetMods } from './state.js';
import { $, V } from './core/util.js';
import { renderer, rendererError, scene, camera, handScene, handCam, render, resize, onResize, getRatio, setRatio } from './core/engine.js';
import { updateDayNight } from './core/daynight.js';
import { audioInit } from './core/audio.js';
import { M } from './core/materials.js';
import { generateTerrain, initChunks, updateTerrain, onCarve } from './world/terrain.js';
import { buildWorld, updateAmbient } from './world/world.js';
import { rebuildBatches } from './world/things.js';
import { updateTrees, updateGrass } from './world/vegetation.js';
import { updateLife } from './world/life.js';
import { updateFx, resizeParticles } from './fx/particles.js';
import { updateDestruction } from './fx/destruction.js';
import { updateSpells, resetSpells, meteorMat, boltMat, domeMat } from './magic/spells.js';
import { updateHandInput } from './magic/gestures.js';
import { setupTracking } from './hand/tracking.js';
import { updateHand, handFx } from './hand/handmesh.js';
import { updateEnemies, clearEnemies } from './enemies/enemies.js';
import { battle, startBattle, updateBattle } from './enemies/battle.js';
import { updatePlayer } from './player.js';
import { initMenus, setProgress, showMenu, hideMenu, banner, buildMapBase, updateHud, resizeOverlay, onGameOver } from './ui/hud.js';

// mostra qualquer erro na tela (no celular não dá para abrir o console)
export function showError(where, err) {
  const box = document.getElementById('err');
  box.hidden = false;
  box.textContent = `Erro (${where}): ${err?.message || err}\n${(err?.stack || '').split('\n').slice(1, 4).join('\n')}`;
}
addEventListener('error', e => showError('página', e.error || e.message));
addEventListener('unhandledrejection', e => showError('carregamento', e.reason));
onResize(r => { resizeParticles(r, camera, handCam, handFx); resizeOverlay(); });
onCarve(list => { updateGrass(true); refreshGrassGPU(); refreshFlowers(); if (list?.[0]?.r > 5) triggerAvalanche(V(list[0].x, 0, list[0].z), list[0].r / 15); });

// ---------- partidas ----------
async function ensureCamera(force = false) {
  // v42.0: modo câmera/gestos desativado (código em hand/ preservado, foco 100% sem câmera)
  if (CAMERA_DISABLED) { S.noCamera = true; return; }
  if (S.landmarker || (S.noCamera && !force)) return;
  if (settings.noCam && !force) { S.noCamera = true; return; }
  for (const id of ['playmmo', 'continueon', 'battle', 'story', 'survival', 'arena', 'duelai']) if ($(id)) $(id).disabled = true;
  setProgress(1, 'Abrindo a câmera e carregando a magia...');
  try { await setupTracking(); setProgress(1, ''); }
  catch (err) { S.noCamera = true; setProgress(1, 'Câmera indisponível (' + err.message + '). Use o teclado ou toque nos ícones.'); }
  drawMenuHero(); for (const id of ['playmmo', 'continueon', 'battle', 'story', 'survival', 'arena', 'duelai']) if ($(id)) $(id).disabled = false;
}
// Liga/desliga a câmera da mão NO MEIO da partida (mantido inativo enquanto CAMERA_DISABLED)
const handCamLabel = () => { if ($('handcambtn')) $('handcambtn').textContent = S.landmarker ? '📵 Jogar sem câmera' : '✋ Jogar com câmera'; if ($('cambtn')) $('cambtn').hidden = true; };
pauseHooks.push(handCamLabel);
// terceira pessoa no modo sem câmera: mesma preferência da tecla E (player.js)
const tpLabel = () => { $('tpbtn').textContent = settings.thirdPerson === false ? '📷 Primeira pessoa' : '📷 Terceira pessoa'; };
pauseHooks.push(tpLabel);
$('tpbtn').onclick = () => { settings.thirdPerson = settings.thirdPerson === false; saveSettings(); tpLabel(); };
if ($('handcambtn')) $('handcambtn').onclick = () => { S.noCamera = true; };
// treino de gestos (preservado no código, desativado na UI)
for (const id of ['bestbtn', 'bestbtn2']) if ($(id)) $(id).onclick = openBestiary;
for (const id of ['forgebtn', 'forgebtn2']) if ($(id)) $(id).onclick = openForge;
for (const id of ['wandbtn', 'wandbtn2']) if ($(id)) $(id).onclick = openWandHost;
for (const id of ['bookbtn', 'bookbtn2']) if ($(id)) $(id).onclick = openBook;
for (const id of ['mygbtn', 'mygbtn2']) if ($(id)) $(id).onclick = () => openMyGestures();
$('introbtn').onclick = () => { if (S.paused) togglePause(); playIntro(() => { if (!S.playing) showMenu('Reino Arcano'); }); };
pauseHooks.push(drawGameMenu);
$('firstbtn').onclick = () => withTutorial(() => { prepare('mmorpg'); startFirstRun(); }); // tutorial jogável (meta/firstrun.js)
$('rushbtn').onclick = () => { $('menu').hidden = true; playMission(99); };
for (const id of ['trainbtn', 'trainbtn2']) if ($(id)) $(id).onclick = () => openTrainer();
// Tudo o que é permanente no herói (talentos, evoluções, equipamento, atributos, classe). Guarda uma cópia do resultado:
// o que mods tiver de diferente dela veio de santuário, elixir ou melhoria da batalha, e precisa sobreviver ao recálculo.
// Antes, trocar uma peça no meio da batalha apagava as melhorias escolhidas; e um santuário que acabava depois disso
// ainda tirava o bônus de novo, deixando o herói mais fraco do que no começo.
let baseMods = null; const RATIO = ['dmg', 'manaRegen', 'cost', 'armor', 'moveSpeed', 'freeze', 'reflect', 'boltDmg', 'rootSize', 'shieldCost'], SUM = ['crit', 'chain', 'vamp', 'tornado', 'meteors'];
function applyPermanent() { applyTalents(); applyEvolutions(); applyGear(); applyRpgProgression(); applyClass(); applyGrand35Bonuses(); baseMods = { ...mods, maxHp: stats.maxHp }; }
function refreshHeroStats() {
  const hpRatio = stats.maxHp > 0 ? Math.min(1, stats.hp / stats.maxHp) : 1, was = baseMods, now = { ...mods, maxHp: stats.maxHp };
  resetMods();
  stats.maxHp = 100;
  applyPermanent();
  if (was) {
    for (const k of RATIO) if (was[k] > 0 && now[k] !== was[k]) mods[k] *= now[k] / was[k];
    for (const k of SUM) mods[k] += (now[k] || 0) - (was[k] || 0);
    for (const k of Object.keys(now)) if (typeof now[k] === 'boolean' && now[k] !== was[k]) mods[k] = now[k];
    if (now.cdMul) mods.cdMul = now.cdMul; stats.maxHp += Math.max(0, now.maxHp - was.maxHp);
  }
  stats.hp = Math.max(1, Math.min(stats.maxHp, Math.round(stats.maxHp * hpRatio)));
}
setLiveStatsRefresher(refreshHeroStats);

let startedAt = 0;
function prepare(mode) {
  stopOnline(); loadPhysics(); // baixa o motor de física em segundo plano na primeira partida
  S.noCamera = true;
  if (mode !== 'mmorpg') toggleAR(false);
  resetDaily(); S.daily = false; S.duel = false; stopReplay(); dismount(); dismountMmoMount(); S.ink = 0; leaveDungeon(); leaveBloodCastle(true); stopCastleSiege(true); resetRaidMechanics(); resetTreasureGoblin(); clearBuilds(); stopEvent(); S.eventScore = 1; stopArena(); stopDuel();
  clearEnemies(); clearClassEntities(); clearBossTelegraphs(); resetSpells(); resetLoot3D(); resetRealmState(); resetMobsMmo('valdoria'); resetMods(); resetMatch(stats2.best); styleBreak(); resetRegions(); resetDirector(); resetAlts(); setTimeout(announceAlts, 3500); S.survival = null; abortMission(); resetFamiliar(); clearFires(); clearIce(); clearBuff(); resetGrand35(); resetEpic36(); resetEpic37(); resetVisPhys38(); resetChaos39(); resetV40(); stat('games', 1);
  Object.assign(stats, { hp: 100, maxHp: 100, mp: 100, hurtT: 0 });
  delete mods.cdMul; applyPermanent(); // talentos, evoluções, equipamento 3D, atributos RPG e classe
  stats.hp = stats.maxHp;
  startMusic();
  track('session_start', mode);
  Object.assign(S, { mode, playing: true, paused: false, score: 0, kills: 0, combo: 0 });
  battle.on = false; startedAt = performance.now(); S.t0 = startedAt;
  hideMenu(mode); enterLandscape(); nemesisMatchEnd(); highlightsStop();
  applyHotbar();
}
// inicia partida direto sem pedir câmera
async function withTutorial(go) {
  audioInit(); loadSamples(getActiveHeroClass().id); await ensureCamera();
  if (!CAMERA_DISABLED && !hasCalib() && !S.noCamera) { runTutorial(go); return; }
  go();
}
function runTutorial(after) {
  prepare('mmorpg'); $('hudwrap').classList.add('hide');
  startTutorial(aborted => { banner(aborted ? 'Tutorial interrompido' : 'Calibração salva! ✨', 2.5); if (after) after(); else hideMenu('mmorpg'); });
}
async function start(mode, mutators = []) {
  const realMode = mode === 'free' ? 'mmorpg' : mode;
  await withTutorial(() => {
    prepare(realMode);
    if (realMode === 'battle') { startReplay(); startBattle(0, null, mutators); startSession(); }
    else {
      player.x = 0; player.z = 14; player.yaw = 0;
      banner(tr('🏰 Cidade de Valdória (Zona Segura)') + ` · ${meta.heroName || activeAccountLabel()}` + (account.token ? '' : ` · Nv ${lvl.level || 1}`), 3.2);
    }
  });
}
async function playDaily() {
  await withTutorial(() => {
    prepare('battle'); S.daily = true; applyDaily();
    banner('📅 Desafio diário: sobreviva a 5 ondas', 3.5);
    startBattle(5, () => {
      S.playing = false; clearEnemies();
      const first = saveDaily(S.score, true), crystals = earn(S.score, first ? 10 : 0);
      showEnd({ title: 'Desafio do dia vencido! 📅', text: `${S.score} pontos${first ? ' · prêmio do dia: +10 💎' : ''}`, score: S.score, wave: 5, mode: 'daily', duration: secs(), crystals, canSave: false });
    });
  });
}
// Sobrevivência noturna: começa no fim da tarde; quanto mais escura a noite, mais fortes os
// inimigos (até +60% de vida e dano). Vence quem chegar vivo ao amanhecer (~5 min).
async function playSurvival() {
  await withTutorial(() => {
    prepare('battle'); S.survival = { night: false }; S.dayCycle = true; day.t = .69;
    startReplay(); startBattle(); startSession();
    banner('🌙 Sobreviva até o amanhecer!', 3.5);
  });
}
export function survivalTick() {
  const sv = S.survival; if (!sv || !S.playing) return;
  if (day.night > .6) sv.night = true;
  if (sv.night && day.t > .26 && day.t < .5) { // amanheceu
    S.survival = null; S.playing = false; battle.on = false; clearMutators(); clearEnemies(); stopReplay();
    const crystals = earn(S.score, 25); stat('dawns', 1);
    showEnd({ title: '🌅 Você sobreviveu à noite!', text: `${S.score} pontos · bônus da aurora: +25 💎`, score: S.score, wave: battle.wave, mode: 'survival', duration: secs(), crystals, canSave: true });
  }
}
async function playMission(id) {
  await withTutorial(() => { prepare('story'); startMission(id); });
}
// cooperativo: mundo aberto MMORPG, batalha em dupla ou duelo
setCoopStarter(async mode => {
  if (mode === 'duel') { await withTutorial(() => { prepare('mmorpg'); S.duel = true; duelPlace(); banner(`⚔️ Duelo contra ${coop.name}! Use suas magias`, 3); }); return; }
  if (mode === 'battle') { await withTutorial(() => { prepare('battle'); if (coop.host) startBattle(0, null, coop.mutators); else { battle.on = true; applyMutators(coop.mutators || []); const names = coopNames(); banner(names.includes(',') ? `👥 Batalha em grupo com ${names}` : `👥 Batalha em dupla com ${names}`, 3); } }); return; }
  start('mmorpg');
});
// ---------- arena de treino (item 8) ----------
// Alvo de vida conhecida (1000), mana infinita (custo 0) e medidor de DPS (últimos 5 s).
// O alvo renasce 2 s depois de cair; sair da arena (menu/morte) para tudo e esconde a barra.
let arenaDummy = null, arenaRespawnT = 0, arenaBarT = 0;
function spawnArenaDummy() {
  const x = player.x + Math.sin(player.yaw) * 8, z = player.z + Math.cos(player.yaw) * 8;
  const d = spawnEnemy('golem', { x, z });
  if (!d) return null;
  d.maxHp = d.hp = ARENA_HP; d.dummy = true; d.points = 0; arena.dummyHp = ARENA_HP;
  return d;
}
function startArena() {
  arenaStart(arena, performance.now()); mods.cost = 0; // mana infinita: magias não custam nada
  arenaDummy = spawnArenaDummy(); arenaRespawnT = 0;
  banner('🎯 Arena de treino: mana infinita, alvo com 1000 de vida', 4);
}
function stopArena() { arenaStop(arena); arenaDummy = null; const b = $('arenabar'); if (b) b.hidden = true; }
function updateArena(dt) {
  if (!arena.on) return;
  if (!arenaDummy || !arenaDummy.alive) {
    arena.dummyHp = 0; // morto: a barra mostra 0, não o HP do quadro anterior
    if (arenaRespawnT > 0) { arenaRespawnT -= dt; if (arenaRespawnT <= 0) { arenaDummy = spawnArenaDummy(); arenaRespawnT = arenaDummy ? 0 : 2; } }
    else arenaRespawnT = 2; // morreu agora: espera 2 s antes de renascer (antes renascia no quadro seguinte)
  }
  else arena.dummyHp = Math.max(0, arenaDummy.hp);
  if ((arenaBarT -= dt) <= 0) { arenaBarT = .25; const b = $('arenabar'); if (b) { b.hidden = false; b.textContent = `🎯 DPS (5s): ${arenaDps(arena, performance.now()).toFixed(0)} · Total: ${Math.round(arena.total)} · ${Math.floor(arenaElapsed(arena, performance.now()))}s · Alvo: ${Math.round(arena.dummyHp)}/${ARENA_HP} HP`; } }
}
// sai do mundo (ou do menu) e abre a troca de personagem ou de conta
function leaveTo_(step) { if (S.playing) { if (S.paused) togglePause(); quit(); } openMmoLobby(step); }
// num jogo online, o fim de um modo solo leva de volta ao mundo, com o mesmo herói
function home() { quit(); $('menu').hidden = true; if (account.token) continueHero(meta.heroClass || 'mage'); else start('mmorpg'); }
function quit() { stopOnline(); autoSave(); clearMutators(); stopArena(); stopDuel(); clearClassEntities(); clearBossTelegraphs(); resetLoot3D(); resetMobsMmo(); resetGrand35(); resetEpic36(); resetEpic37(); resetVisPhys38(); resetChaos39(); resetV40(); leaveLandscape(); nemesisMatchEnd(); highlightsStop(); leaveBloodCastle(true); S.playing = false; battle.on = false; abortMission(); clearEnemies(); showMenu('Reino Arcano'); }
const secs = () => Math.round((performance.now() - startedAt) / 1000);
onGameOver(() => {
  const rep = fightReport('dead', ''); // antes de limpar a cena: o que derrubou você
  nemesisOnDeath(); // quem te derrotou vira (ou fica mais forte como) nêmesis (meta/nemesis.js)
  battle.on = false; stopArena(); // morrer na arena também para a arena (o alvo não ataca, mas o mundo tem perigos)
  leaveBloodCastle(true); // e desmonta o castelo: o painel dele ficava por cima da tela de fim
  const story = S.mode === 'story', m = mission.cur; abortMission();
  stopReplay(); autoSave();
  if (S.daily) saveDaily(S.score, false);
  track('game_over', S.mode, battle.wave);
  track('death_pos', `${Math.round(player.x / 20)}_${Math.round(player.z / 20)}`, battle.wave); // mapa de calor (célula de 20 m)
  statMax('best', S.score);
  const crystals = earn(S.score, mutCrystalBonus(S.score)); // mutadores: +25% de cristais por mutador
  clearMutators(); // depois do bônus: a noite eterna não pode vazar para o menu
  showEnd({ title: 'Você caiu!', fight: rep, text: S.mode === 'mmorpg' ? (rep?.end.length ? `${rep.end[rep.end.length - 1][0]} venceu desta vez. Seu nível e seus itens estão a salvo.` : 'Seu nível e seus itens estão a salvo.') : story ? `Missão "${m?.name}" falhou · ${S.score} pontos` : `Onda ${battle.wave} · ${battle.kills} inimigos · ${S.score} pontos`,
    score: S.score, wave: battle.wave, mode: S.mode, duration: secs(), crystals, canSave: S.mode === 'battle' && !S.daily, next: S.mode === 'mmorpg' ? { label: '⚔️ Renascer em Valdória', auto: false, go: () => start('mmorpg') } : null });
});
onMissionEnd((m, win) => {
  S.playing = false; clearEnemies();
  if (win) { showCaption('✅ Objetivo concluído!'); sound.perk?.(); }
  if (win && m.id <= 15) storyDone(m.id); // o Desafio dos chefes (id 99) não conta como capítulo
  if (win && m.id === 99) rushDone();
  const crystals = earn(S.score, win ? Math.round(m.reward * ngReward() * chRew()) : 0);
  // história contínua: vitória leva direto ao próximo capítulo (botão + contagem); derrota oferece tentar de novo
  const nextId = win && m.id < 15 ? m.id + 1 : !win && m.id <= 15 ? m.id : null;
  showEnd({ title: win ? `Missão cumprida! ${m.icon}` : 'Missão falhou', text: `${m.name} · ${S.score} pontos`, score: S.score, wave: 0, mode: 'story', duration: secs(), crystals, canSave: false,
    next: nextId ? { label: win ? `▶ Próximo capítulo: ${MISSIONS[nextId - 1].icon} ${MISSIONS[nextId - 1].name}` : '🔁 Tentar de novo', auto: win, go: () => playMission(nextId) } : null });
});

// ---------- desempenho: a resolução desce e volta a subir conforme o aparelho aguenta ----------
grassWalkers.push(() => enemies.filter(e => e.alive && !e.huge && !e.flying).map(e => ({ x: e.pos.x, z: e.pos.z, r: 1 + (e.radius || .5) * 1.4 })), () => [...onlineOthers().values()].filter(o => o.g.visible).map(o => ({ x: o.g.position.x, z: o.g.position.z, r: 1.7 })));
let frames = 0, fpsClock = 0, good = 0, bad = 0;
export const perf = { fps: 60, tier: 0 };
// Mede com o relógio de verdade (performance.now), não com o dt do jogo: o dt é limitado a 0,05 s
// para a física não "pular", e somar esse valor fazia um aparelho a 10 FPS parecer ter 20 — e a
// medição demorava dezenas de segundos para sair. Agora: 1 medição por segundo, com o tempo real.
let fpsT0 = performance.now(), lastRatioSwap = 0, resCeil = Infinity;
function adapt() {
  if (window.__noAdapt) return; // só nos testes automáticos (máquina de teste roda a ~1 FPS)
  const t = performance.now();
  // Nunca baixa resolução (setRatio -> resize trava a tela!) enquanto Asteroide/Meteoro estiver caindo ou explodindo
  if (t < (S.noAdaptUntil || 0) || meteors.length > 0 || hasStarAsteroids()) {
    bad = 0; frames = 0; fpsT0 = t; return;
  }
  frames++; fpsClock = (t - fpsT0) / 1000;
  if (fpsClock < 1) return;
  perf.fps = S.fps = frames / fpsClock; frames = 0; fpsT0 = t;
  const r = getRatio(), base = Math.min(devicePixelRatio, Q.ratio), max = S.playing ? Math.max(base, Math.min(devicePixelRatio, Q.peak, resCeil)) : Math.max(base, r);
  // v41.0: DRS mais responsivo (enginecalc.js) — baixa a resolução suavemente antes de sacrificar sombras/bloom
  // Antes de mexer na imagem: o gargalo é a quantidade de coisas desenhadas? Então corta geometria e DEVOLVE a resolução (medido num Adreno 642L:
  // o jogo tinha descido a 0,58 de resolução e cortado todos os efeitos, e continuava a 30 quadros, porque o peso era de 3,3 milhões de triângulos).
  const heavy = geoBound(sysTime.desenho || 0, perf.fps), slow = perf.fps < (MOBILE ? 36 : 42); lastGeo ||= t + 7000; // os primeiros segundos são de carga: não contam
  // No CELULAR essa volta à resolução cheia saiu (v149): três testes de peso no aparelho do dono mostraram que lá o custo é de pixel
  // (resolução 0,6 = 30 quadros; 1,0 = 16), não de geometria. Segurar a resolução no alto era o que deixava o jogo a 16 quadros.
  if (!MOBILE && heavy && r < base - .01 && !ratioUps && t - lastRatioSwap >= 4000) { ratioUps = 1; lastRatioSwap = t; setRatio(base); try { localStorage.setItem('reino-res', getRatio()); } catch { /* ignora */ } return; } // a resolução baixa não estava ajudando: sobe de volta de uma vez (cada troca de resolução engasga) e uma única vez por sessão; se a placa não aguentar, a regra normal desce de novo e fica
  if (heavy && slow) {
    geoGood = 0; if (geo.cut < 3) { if (++geoBad >= 2 && t - lastGeo > 3000) { geoBad = 0; lastGeo = t; if (geoUp) geo.lock = geo.cut + 1; applyGeo(geo.cut + 1); } return; } // geometria primeiro; efeitos só depois de esgotar
  } else { geoBad = 0; if (perf.fps >= 56 && perf.tier === 0 && geo.cut > geo.lock) { if (++geoGood >= 8 && t - lastGeo > 8000) { geoGood = 0; lastGeo = t; geoUp = true; applyGeo(geo.cut - 1); } } else geoGood = 0; }
  const res = stepPerfAdapt({ fps: perf.fps, ratio: r, maxRatio: max, tier: perf.tier, bad, good, mobile: MOBILE, base, keepRatio: heavy && !MOBILE });
  bad = res.bad; good = res.good;
  if (res.changedRatio && (t - lastRatioSwap) >= 4000) { lastRatioSwap = t; resCeil = learnCeil(resCeil, r, res.ratio, base); setRatio(res.ratio); try { localStorage.setItem('reino-res', res.ratio); } catch { /* ignora */ } }
  if (res.changedTier) setTier(res.tier);
  adaptProfile(res.ratio, base);
}
// ---------- perfil automático: troca o PERFIL (Baixo/Médio/Alto) entre partidas ----------
// O ajuste acima mexe em resolução e efeitos na hora. Mas tem aparelho que nem assim aguenta
// o perfil escolhido — e aparelho folgado que podia estar no Alto. Com a qualidade em
// Automático (padrão), o jogo observa o FPS DE VERDADE por um tempo e agenda a troca de
// perfil para a PRÓXIMA partida (recarregar no meio perderia a partida atual). Histerese
// forte: 8 medições ruins seguidas no fundo do poço para descer; 45 boas no teto para subir;
// e no máximo uma troca por sessão. Quem escolheu o perfil na mão (qAuto=false) nunca é mexido.
let profLow = 0, profHigh = 0, profStepped = false;
function adaptProfile(r, max) {
  if (!qAuto || profStepped || !S.playing) { profLow = profHigh = 0; return; }
  if (perf.fps < 26 && perf.tier >= 3 && r <= .6) { // fundo do poço: resolução e efeitos já no mínimo
    profHigh = 0;
    if (++profLow >= 8 && level > 0) { profStepped = true; setQualityLevel(level - 1); toast(`⚙️ Qualidade automática: perfil ${LEVELS[level - 1]} na próxima partida`, 'este perfil está pesado para o seu aparelho'); }
  } else if (perf.fps >= 57 && perf.tier === 0 && r >= max - .01) { // teto: tudo no máximo e sobrando
    profLow = 0;
    if (++profHigh >= 45 && level < 2) { profStepped = true; setQualityLevel(level + 1); toast(`⚙️ Qualidade automática: perfil ${LEVELS[level + 1]} na próxima partida`, 'seu aparelho está com folga'); }
  } else { profLow = profHigh = 0; }
}
let geoBad = 0, geoGood = 0, lastGeo = 0, geoUp = false, ratioUps = 0; // geoUp: já devolvi detalhe nesta sessão; se precisar cortar de novo, trava ali (não fica no vai e volta)
function applyGeo(n) { if (setGeoCut(n)) setTier(perf.tier); } // refaz o raio da grama; casas, árvores e terreno leem geo.k sozinhos
// nível 0: tudo ligado · 1: menos partículas · 2: sem a grama de longe, sombra refeita com menos frequência · 3: sem brilho (bloom). A sombra nunca é desligada.
let vegShadow = null; // árvores/pedras/arbustos instanciados que fazem sombra (a maior parte do custo do passe de sombra)
function setTier(t) {
  perf.tier = S.fxTier = t;
  if (!vegShadow) { vegShadow = []; scene.traverse(o => { if (o.isInstancedMesh && o.castShadow && !o.userData.shadowOnly) vegShadow.push(o); }); }
  for (const o of vegShadow) o.castShadow = t < 3; // casas, personagens e chefes nunca perdem a sombra
  fxq.keep = [1, .6, .45, .35][t]; fxq.maxPx = [200, 150, 120, 100][t];
  shadowCalm.extra = [0, 0, 1, 2][t]; // antes a sombra do sol era desligada aqui: além de piorar a imagem, isso remontava TODOS os programas de vídeo e congelava o jogo por segundos
  gpuGrass.rings.forEach((r, i) => { r.want = (i === 0 ? t < 3 : t < 2) ? geo.k : 0; }); // grama: o anel de longe sai primeiro, encolhendo devagar (grassgpu.js)
  if (bloom) bloom.enabled = t < 3;
  if (t > 0 && S.playing && !S.tierTold) { S.tierTold = true; toast(`⚙️ Gráfico ajustado (nível ${t})`, 'para manter a fluidez'); } // uma vez por sessão: repetir cobria o andamento da masmorra
}

// compila os efeitos antes de jogar: a primeira magia não dá "engasgo"
function warmUp() {
  const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), cut = [new THREE.Plane(V(1, 0, 0), 0)];
  const mats = [meteorMat, boltMat, domeMat, M.golem, M.armor, M.cloak, ...[M.timber, M.roof, M.stone, M.wood, M.glass, M.lit, M.slate, M.thatch, M.plaster, M.bark, M.leaves, M.pine, M.armor, M.golem]
    .map(m => { const c = m.clone(); c.clippingPlanes = cut; return c; }), new THREE.MeshBasicMaterial({ side: THREE.BackSide, clippingPlanes: cut })];
  mats.forEach(m => g.add(new THREE.Mesh(box, m)));
  g.position.set(player.x, -500, player.z); scene.add(g);
  warm(scene, scene, camera); warm(handScene, handScene, handCam); // na versão certa: a que o pós-processamento usa
  scene.remove(g);
}

// Pré-compila os shaders de todos os inimigos enquanto você está no menu.
// Por quê: a placa de vídeo só sabe desenhar um material depois de "compilar" o programa dele
// (o shader). Sem isso, a compilação acontece na primeira vez que o inimigo aparece, e o jogo
// trava por um instante. Aqui criamos um de cada, longe da vista, e pedimos a compilação.
// compileAsync usa a extensão de compilação paralela quando existe: o menu não congela.
// Os materiais NÃO são descartados de propósito: descartar soltaria o programa compilado.
function warmEnemies() {
  const g = new THREE.Group(); g.position.set(player.x, -500, player.z);
  for (const t of enemyTypes()) { try { g.add(model(t).g); } catch (err) { console.warn('aquecer', t, err); } }
  scene.add(g);
  const done = () => scene.remove(g);
  const t0 = performance.now();
  warm(g).then(() => { done(); console.log('shaders dos inimigos prontos em', Math.round(performance.now() - t0), 'ms'); }, done);
}

// ---------- laço principal ----------
let last = performance.now();
let loopFailed = false, handErr = false;
// ===== cada sistema isolado =====
// Antes: o quadro inteiro estava num único try. Um erro em QUALQUER sistema pulava o resto do
// quadro — inclusive o desenho da tela. Erro repetido = imagem congelada (o "parou do nada").
// Agora cada sistema roda protegido: se o clima quebrar, só o clima para; o jogo segue.
// Um sistema que erra 5 vezes seguidas descansa 10 s e tenta de novo (às vezes era um estado
// passageiro, como um inimigo que sumiu no meio da conta). Tudo fica anotado no diagnóstico.
export const sysErr = {};
export const sysTime = {}; // custo médio de cada sistema em ms (diagnóstico de desempenho)
function sys(name, fn) {
  const st = sysErr[name];
  if (st && st.off > performance.now()) return;
  const t0 = performance.now();
  try { fn(); sysTime[name] = (sysTime[name] || 0) * .9 + (performance.now() - t0) * .1; if (st && st.n > 0) st.n -= .02; }
  catch (err) {
    const s = sysErr[name] ??= { n: 0, off: 0, total: 0, last: '' };
    s.n++; s.total++; s.last = String(err?.message || err).slice(0, 160); s.where = String(err?.stack || '').split('\n').slice(1, 3).join(' | ').slice(0, 200); // onde quebrou (ajuda no diagnóstico)
    if (s.total === 1) { console.warn(`[sistema ${name}]`, err); track('error', name.slice(0, 24)); toast(`⚠️ Falha em "${name}"`, 'O jogo continua; mande o diagnóstico se repetir'); }
    if (s.n >= 5) { s.n = 0; s.off = performance.now() + 10000; }
  }
}
let lastShown = 0;
function loop(now) {
  if (window.__simOnly) { requestAnimationFrame(loop); return; } // robô de testes controlando o tempo
  if (!frameDue(now, lastShown, settings.fpsCap)) { requestAnimationFrame(loop); return; } // economia de bateria: pula o quadro
  lastShown = now;
  syncView(); perfFrame(performance.now()); benchFrame(performance.now());
  try { frame(now); } catch (err) { if (!loopFailed) showError('quadro', err); loopFailed = true; }
  requestAnimationFrame(loop);
}
let lastDt = 0;
// avança a lógica do jogo um passo (separado do desenho: o robô de testes usa isso sem desenhar)
export function stepWorld(dt, real, now) {
  sys('mão', () => updateHandInput(now));
  sys('jogador', () => updatePlayer(dt));
  sys('alvo/bússola', () => { updateTarget(dt, now); updateQuestLog(); tickQuestPath(dt); updateClass(dt); updatePlaza(dt); updateProfessions(dt); updateCompanion(dt, now); updateChain(); updateTorches(dt, now); });
  if (S.playing && !S.paused) {
    // durante o tutorial o mundo congela: recalibrar no meio de uma partida não estraga a partida
    if (S.tutorial) sys('tutorial', () => updateTutorial(dt));
    else {
      sys('combate', () => updateWeakPoints(dt, now)); sys('portais', () => updateTravel(dt, now)); sys('vila viva', () => updateVillage2(dt, now)); sys('clima visível', () => { updateWeatherVis(dt, now); updateFootprints(dt, now); }); sys('pet', () => updatePet(dt, now)); sys('cristais', () => updateShards(dt)); sys('magias', () => updateSpells(dt, now)); sys('inimigos', () => updateEnemies(dt, now)); sys('mecânica de chefe', () => updateBossMech(dt)); sys('aparar', () => tickParry(dt)); sys('caçada', () => tickHunt(dt)); sys('marcações', () => tickMarks(dt)); if (!online.on) tickFight(dt, stats.hp, stats.maxHp);
      sys('batalha', () => updateBattle(dt, now)); sys('arena', () => updateArena(dt)); sys('duelo', () => updateDuel(dt, now)); sys('missão', () => updateMission(dt)); sys('familiar', () => updateFamiliar(dt, now)); sys('golem', () => updateGolem(dt)); sys('poder', () => updatePower(dt)); sys('nêmesis', () => updateNemesis(dt)); sys('livre', () => updateFreeplay(dt)); sys('acampamentos', () => updateCamps(dt, now)); sys('lobo', () => updateWolf(dt)); sys('aldric', () => updateAldric(dt)); sys('ações', () => updateQuickbar(real)); sys('livro', () => updateBook(real)); sys('gelo', () => updateIce(dt));
  sys('sombra', () => { // câmera parada e sem inimigos andando perto = sombra pode atualizar menos
    const c = camera.position, moved = c.distanceToSquared(shadowCalm.last) > .0004 || Math.abs(camera.rotation.y - shadowCalm.lastY) > .002;
    shadowCalm.last.copy(c); shadowCalm.lastY = camera.rotation.y;
    shadowCalm.on = !moved && !enemies.some(e => e.alive && distXZ(e.pos, player) < 70) && !pieces.some(p => !p.fixed);
  });
      sys('ritmo', () => updateDirector(dt)); sys('objetivos', () => updateObjectives(dt, now)); sys('variantes', () => updateAlts(dt, now));
    }
  }
  sys('mira', () => updateAim()); // depois das magias: a retícula do feitiço tem prioridade no quadro
  sys('terreno', () => { gpuGrass.indoor = !!(online.on && online.me?.inst && online.me.place !== 'vale'); updateTerrain(now); updateTrees(); updateGrass(); updateGrassGPU(dt); updateGrassWave(dt); });
  sys('vida', () => updateLife(dt, now)); sys('santuários', () => updateAncient(dt, now)); sys('aldeões', () => updateExtras(dt, now)); sys('efeitos', () => updateSpellFx(dt, now));
  sys('chefes', () => updateBossFx(dt)); sys('montaria', () => updateMount(dt, now)); sys('masmorra', () => updateDungeon(dt, now)); sys('eventos', () => updateEvents(dt));
  if (S.playing && !S.paused) sys('construções', () => updateBuilds(dt, now));
  sys('música', () => { // quanto mais inimigos perto, mais intensa
    let n = 0; if (S.playing) for (const e of enemies) if (e.alive && distXZ(e.pos, player) < 70) n++;
    updateMusic(real, !S.playing || S.tutorial ? 0 : battle.boss ? 1 : Math.min(1, n / 3));
  });
  sys('ambiente', () => { updateAmbient(dt, now); updateVisual29(dt); updateGraphics30(dt); updateCinema34(dt); updateVisPhys38(dt); }); sys('física', () => updatePhysics(dt)); sys('destruição', () => updateDestruction(dt)); sys('partículas', () => updateFx(dt));
  sys('magia segurada', () => tickHold(dt)); sys('online', () => updateOnline(dt)); sys('som do lugar', () => tickSoundscape(dt, placeKey(online.on && online.me?.inst, online.me?.place, heightAt(player.x, player.z) > 95)));
  if (S.playing && !S.paused) sys('v29', () => { updateCombat29(dt); updateExplore29(dt, now); updateMeta29(dt); updateContent31(dt); updateLore32(dt); updateRewind(dt); updateGrand35(dt); updateEpic36(dt, now); updateEpic37(dt); updateChaos39(dt); updateV40(dt); updateLoot3D(dt, now); updateMobsMmo(dt, now); updateBloodCastle(dt, now); updateTreasureGoblin(dt, now); updateMmoMount(dt); updateCastleSiege(dt, now); updateRoyalGuards(dt, now); updateRaidMechanics(dt, now); updateRaidSystems(dt); updateEndgameSystems(dt); updateClassSkills(dt); updateBossTelegraphs(dt); updateGatherNodes(dt, now); updateAssets3D(dt); });
  sys('npcs cidade', () => { updateTownNpcs(dt, now); updateRpgUi(real); updateRealmPortal(dt, now); updatePartyHud(real); });
  sys('regiões', () => { updateRegions(dt, now); survivalTick(); }); sys('céu', () => { updateDayNight(dt); regionMood(); updateBloodMoon(dt); updateWeatherFx(dt); updateSky(dt, now); updateColossi(); updateWeather(dt); updateWater(dt); }); sys('cripta', () => tickCrypt(dt)); sys('cidade', () => { tickCity(dt); tickResidents(dt, now); tickBoards(dt); tickPost(); tickSwamp(); tickSky(dt); tickGates(dt); tickPlan(); tickSecrets(dt); tickGestures(); tickPad(); tickHudEdit(); }); sys('coleta', () => tickCraft(dt));
  // estes rodam mesmo com o jogo pausado (o diálogo do Aldric pausa o jogo e precisa continuar escrevendo)
  if (S.playing && !S.paused) sys('elementos', () => updateElements(dt));
  sys('impacto', () => updateImpact(dt, real)); sys('tempo', () => updateTimeStop(real));
  sys('primeira aventura', () => updateFirstRun(real)); // fora do bloco da partida: percebe quando você sai e esconde o painel
  sys('mestre', () => updateNpc(real, now)); sys('diagnóstico', () => updateDiag(real)); voice.heardT -= real;
  sys('toque', () => updateTouch()); sys('gravação', () => updateClip(real)); sys('controle', () => updateGamepad(real)); sys('medida', () => tickPerf(real, perf.tier));
  sys('acessibilidade', () => updateAccess(real)); sys('cooperativo', () => { updateCoop(real); updateCoopNet(real); }); sys('ar', () => updateAR(real));
}
function frame(now) {
  const real = Math.min((now - last) / 1000, .05); last = now;
  if (gl.lost) return; // placa de vídeo reiniciando: espera o contexto voltar
  // "hit stop": um instante em câmera lenta nos golpes fortes
  S.hitStop = Math.max(0, S.hitStop - real);
  S.slowmo = Math.max(0, (S.slowmo || 0) - real);
  // câmera lenta: 20% da velocidade e, nos últimos 0,3 s, volta suave ao normal
  const slow = S.slowmo > .3 ? .2 : S.slowmo > 0 ? .2 + .8 * (1 - S.slowmo / .3) : 1;
  const dt = S.paused ? 0 : real * (S.hitStop > 0 ? .25 : 1) * slow; lastDt = dt;
  stepWorld(dt, real, now);
  sys('luz', () => { dungeonLight(); arAfterLight(); updatePostFx(); grade.uniforms.time.value = now % 1000; });
  sys('mão 3D', () => updateHand(real, now));
  sys('lotes', () => { rebuildBatches(); updateLod(dt); }); // LOD das construções (world/lod.js)
  sys('abertura', () => { updateIntro(real); updateCine(real); }); // depois do jogador: abertura e finalização comandam a câmera
  sys('desenho', () => render());
  sys('foto', () => { if (photo.want) takePhotoNow(renderer.domElement); if (clip.want) { clip.want = false; recordClip(renderer.domElement); } });
  sys('interface', () => updateHud(real, now));
  sys('treino', () => updateTrainer(real));
  adapt();
  sys('memória', () => watchMemory(now));
}

// ===== perda do contexto 3D =====
// Quando o celular troca de app, a tela desliga ou o driver da placa reinicia, o navegador pode
// "tirar" o WebGL do jogo. O three.js sabe recriar texturas e shaders quando o contexto volta;
// o que faltava era: não desenhar nesse meio-tempo, pausar a partida e avisar.
const gl = { lost: false };
if (renderer) { // sem WebGL não há contexto para observar (o boot já abortou com erro)
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault(); gl.lost = true; // preventDefault = "eu quero o contexto de volta"
    if (S.playing && !S.paused) togglePause();
    banner('🖥️ A placa de vídeo reiniciou — restaurando os gráficos...', 4);
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    gl.lost = false; rebuildBatches(); warmUp();
    banner('✅ Gráficos restaurados. Toque em Continuar.', 3);
  });
}

// ===== pausa ao trocar de aba/app =====
// O visibilitychange dispara quando a aba some (outra aba, outro app, tela bloqueada).
// Só pausa se a partida estiver rodando e não pausada; no tutorial não pausa (o passo
// espera o jogador). Ao voltar, o jogador toca em Continuar — igual ao Esc.
document.addEventListener('visibilitychange', () => {
  if (shouldAutoPause({ hidden: document.hidden, playing: S.playing, paused: S.paused, tutorial: S.tutorial })) togglePause();
});

// ===== vigia de memória =====
// A cada 20 s olha quantas geometrias/texturas estão na placa de vídeo. Se só sobem ao longo
// da partida, algo está sendo criado e nunca liberado (vazamento) — fica no diagnóstico.
export const memWatch = { samples: [], t: 0 };
function watchMemory(now) {
  if (now - memWatch.t < 20000) return; memWatch.t = now;
  const m = renderer.info.memory; memWatch.samples.push({ t: Math.round(now / 1000), geo: m.geometries, tex: m.textures, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null });
  if (memWatch.samples.length > 90) memWatch.samples.shift();
}

// ---------- inicialização ----------
async function boot() {
  if (rendererError) {
    // WebGL não abriu (muitas abas do jogo abertas, driver reiniciando, navegador
    // sem GPU): sem renderizador não há jogo — mas mostra o erro em vez de ficar
    // parado em "Gerando o reino..." para sempre, sem nenhuma explicação.
    const msg = 'Não consegui abrir o WebGL (a placa de vídeo não liberou o desenho 3D). Feche outras abas do jogo e recarregue a página.';
    showError('inicialização', new Error(msg));
    $('status').textContent = 'WebGL indisponível — feche outras abas do jogo e recarregue.';
    return;
  }
  initI18n(); $('ver').textContent = VERSION; watchUpdates();
  S.noCamera = true;
  duelHooks.quit = home; setLeaveHandler(leaveTo_); watchOverlays();
  initMenus({ start, home, survival: playSurvival, arena: () => withTutorial(() => { prepare('arena'); startArena(); }), duel: () => openDuelPicker(id => withTutorial(() => { prepare('duel'); startDuel(id); })), dungeon: async () => { await start('mmorpg'); enterDungeon(); }, endless: async () => { await start('mmorpg'); enterDungeon(meta.dungeon || 1, true); }, daily: playDaily, mission: playMission, tutorial: async inMatch => {
    audioInit(); loadSamples(getActiveHeroClass().id); await ensureCamera();
    if (inMatch && S.playing) { startTutorial(aborted => banner(aborted ? 'Tutorial interrompido' : 'Calibração salva! A partida continua ✨', 2.5)); return; } // recalibra sem reiniciar a partida
    $('menu').hidden = true; runTutorial(null);
  } });
  setProgress(.02, 'Gerando o reino...');
  resize();
  const t0 = performance.now();
  await generateTerrain(setProgress);
  setProgress(.8, 'Construindo vilas e castelos...');
  await new Promise(r => setTimeout(r, 20)); // deixa a tela atualizar a barra
  initQuests(); startLive(); initChunks(); [buildWorld, buildExtras, buildTownNpcs, buildRealmGatekeeper, buildRoyalGuards, buildRegions, buildAncient, buildCamps].forEach((f, i) => seeded(WORLD_SEED + i, f)); // uma semente por etapa: mudar uma não embaralha as outras
  buildMapBase(); applyCosmetics(); initDialog(); initAccountUi(); setupPostFx(); initAssets3D();
  // primeira abertura com "reduzir movimento" no sistema: o modo calmo já nasce ligado (item 15)
  if (shouldAutoCalm(settings.calm, matchMedia('(prefers-reduced-motion: reduce)').matches)) { settings.calm = true; saveSettings(); toast('🕶️ Modo calmo ativado', 'seu sistema pede menos movimento — dá para desligar em Configurações'); }
  applyAccess(); wrapCaptions(); initTapGuard(); initPad(); initInspect(); initHud(); if (!CAMERA_DISABLED) prefetchTracking();
  rebuildBatches(); updatePlayer(0); updateTerrain(); updateTrees(); updateGrass(true); updateDayNight(0);
  initSfxPack(); initVisPhys38(); warmUp(); setTimeout(warmEnemies, 1200); // depois que o menu aparece
  console.log('mundo gerado em', Math.round(performance.now() - t0), 'ms');
  setProgress(1, ''); $('loading').classList.add('done');
  watchNew(true);
  window.__reinoBooted = true; // a vigia de carga no index.html sabe que o jogo arrancou
  if (!meta.introSeen && !window.__fakeLandmarks && !navigator.webdriver) playIntro(() => showMenu('Reino Arcano')); // primeira visita: abertura (testes automáticos pulam)
  drawMenuHero(); for (const id of ['playmmo', 'continueon', 'battle', 'story', 'survival', 'arena', 'duelai']) if ($(id)) $(id).disabled = false;
  // gancho para depuração e testes automáticos — SÓ com ?debug=1 na URL: sem a flag, nada é
  // exposto (antes qualquer visitante da página publicada ganhava killEnemy/spawnEnemy/etc.
  // no console e trapaceava no próprio progresso). Os testes usam a URL com ?debug=1.
  setLobbyEnterWorldHandler(() => start('mmorpg')); onOnlineEnd(() => openMmoLobby(account.token ? 'roster' : 'login'));
  if (!new URLSearchParams(location.search).has('debug')) {
    openMmoLobby(reopenStep() || (account.token ? 'roster' : 'login')); // quem já entrou cai direto na escolha de personagem
    const atHall = () => { const l = document.getElementById('mmolobby'); return !!l && !l.hidden; }; pullCloud(atHall).then(ok => { if (ok) reopen('roster'); }); // jogou em outro aparelho: traz o progresso de lá, mas só se ainda não entrou no mundo
  }
  if (new URLSearchParams(location.search).has('debug')) window.__reino = { openMaestria, feelState, hitImpact, feelHit, feelKill, feelChain, feelWarm, traitShow, feelNow, hitNumber, settings, stopOnline, marksHit, marksHurt, marksEvent, marksState, armyList: () => army, bakeGroup, gateTemplate, openChronicle, pcState, blurPass: motionBlur, liftState, eloState, signState, campState, looksState, colossi, mixStats, applyGeo, tinyStats, audio: { SFX, audioInit, loadSamples, samplesReady, useSamples, keepLoop, loopCount, sound, cry }, classHeld: held, holdDown, holdUp, triggerDodgeRoll, classSkillById, castClassSkill, heroClass: getActiveHeroClass, classState, spellCharge, tornados, SPELL, chargeCtx, liveHole: live.hole, gameRender: render, cullStats, warmStats, composer, sysTime, day, openStable, toggleMmoMount, triggerMountCharge, toggleMount, mount, stats2, meta, castShadowClones, syncHeroClassAvatar, syncHeroGlbWeapons, pickArm, openArsenal, leaveTo, seasonLook, dressBody, openRegions, openChat, heroShot, heroAvatar, openAlbum, lootFound, renderer, scene, setRatio, openMarket, openWorkshop, openClan, rideSwing, rideLance, mmoMount, smashAhead, held, openKits, dropLink, muteLink, warn, cues, falls: onlineFalls, treeMesh, KINDS, pieces, keptBounds, near, cutGroup, claim, heightAt, openHome, openVale, openBond, onVale, onCarcass, openReborn, onReborn, openRiddle, closePanel2: closePanel, openAlley, onRealm, openPets, finisher, SPEC_MAKE, openTalents, closePanel, toggleBigMap, SKY_ISLES: ISLES, openRaid, openWeek, THREE, supremeFx, spawnEnemy, showPerf, openGems, openLooks, openBeasts, openCombos, setForm, groundY, drawForm, remoteForm, FORMS, meta, tapSlash, openSkills, openQuest: openOnlineQuest, releaseSpell, emitters, openBag: openOnlineBag, heroMove, strikeDur: m => strikeTime(m, getActiveHeroClass().id === 'warrior' ? meta.warriorStance : '')?.dur || .6, castBasicClassAttack, golpe: (cls, style) => { meta.heroClass = cls; if (style) meta.warriorStance = style; meta.eq.staff = starterWeaponForClass(cls, style); syncHeroClassAvatar(heroAvatarAssetForClass(cls), meta.eq); }, groundY, residentRows, tickResidents, openTalk, openHealth, renderHealth, openFinder, openFactions, openBank, playGesture, createMmoItem, tierForLevel, renderEvolutions, trialGoal, trialClaim, trialOf, applyTemplate, followPlan, makeLegend, secretFound, openSecrets, parry, parryPress, soloHunt, startSoloHunt, marks, placeMark, mapMarks, giveJob, bossMech, fight, fightReport, showFightCard, online, bakeWalls, deepWater, startOnline, stopOnline, onlineMobs, onlineOthers, openOnlineBag, openOnlineShop, openOnlineQuest, account, SFX, leaveDungeon, openMmoLobby, closeMmoLobby, loadAccountRoster, openClassSelectModal, selectHeroClass, castBasicClassAttack, castClassSkill, damagePlayer, classTree: CLASS_TREE, treeOf, choosePath, buyMaster, buyPassive, mods, pressSpell, castStorm, cycleWarriorStance, openClassShopModal, getActiveHeroClass, classState, spawnBossTelegraph, gatherNodes, collectNearestGatherNode, assetsState, openAssetStudioModal, applyBiomePbrMood, getActiveBiomePbr, attachGlbToGroup, openGuildModal, plantGuildBanner, startCastleSiege, stopCastleSiege, castleSiege, openKarmaModal, recordKarmaEvent, royalGuards, openTradeModal, openPartyChatModal, sendPartyChat, onIncomingCoopTrade, onIncomingCoopChat, spawnRaidSoak, spawnRaidPillar, raidMech, enterBloodCastle, leaveBloodCastle, bloodCastle, spawnTreasureGoblin, getActiveTreasureGoblin, toggleMmoMount, triggerMountCharge, mmoMount, openStablesModal, travelToRealm, getActiveRealm, openWorldMapModal, openMageMasterModal, openAlchemistModal, openQuestCaptainModal, adminLegendaryKit, gearLook, refreshLiveStats, lootDrops, townNpcs, allocateAttr, drinkQuickPotion, texStats, carve, startDuel, duelDbg, companionDbg, hireCompanion, startRaid, openProfessions, chainObjective, tgt, lockNearest, cycleTarget, objectives, toggleQuestLog, openHotbarEditor, tryTravelAt, portals, fogPercent, startFirstRun, firstRun, pet, herbList, weatherVis, dungeon2, areaHit, shatter, rubbleStats, toScreen, lastAim, region, counter, perfectDodge, combatMul, noteElement, lastSlash, wizHouse, openHouse, openPotions, brew, drink, villagers, requestMarks, warmEnemies, ar, scene, castRune, clearEnemies, sunDir, coop, onData, toggleAR, settings, enterDungeon, dungeon, ev, placeBuild, toggleMount, mount, react, rune, toggleDiag, castClap, castTidal, toast, chests, shrines, buff, igniteArea, day, stats2, fam, meta, killEnemy, castRoots, roots, setWeather, weather, startMission, mission, S, player, stats, battle, perf, renderer, enemies, spawnEnemy, aimPoint, castMeteor, castWave, castQuake, castTornado, castBlink, slash, strike, dash, gameOver, forced, things, stepWorld, sysErr, memWatch, render, damageEnemy, withKind, freezeEnemy, explode, altCounts, impactCounts, impact, inkFrame, bigHit, audioInit, sound, physCounts, loadPhysics, addBox, heightAt, camera, sysTime, gpuGrass, startEvent, stopEvent, abortMission, makeElite, dropOrb, timeStop, ANCIENT, golem, shadowCalm, buyOrWear, CUTCOL, blood, openTrainer, closeTrainer, playIntro, introSeek, skyLife, awaken, tryAwaken, perfectCut, cheerPeople, masteryLvl, featureOf, thresholdOf, noteHitter, nemesisOnDeath, spawnNemesisNow, castForged, wandMsg, enterLandscape, freeDebug, showEnd, CAMPS, toggleWolf, wolf, toggleBigMap, aldricSay, actions: { start, quit, survival: playSurvival, mission: playMission } };
  requestAnimationFrame(loop);
}
// ?wand=CÓDIGO: este aparelho é a varinha (tela leve, sem gerar o mundo)
if (wandCode()) startWandPhone(wandCode()); else boot().catch(err => showError('inicialização', err));

// PWA: só registra em https (o GitHub Pages é https; no arquivo local não existe service worker)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW:', err)));
}
