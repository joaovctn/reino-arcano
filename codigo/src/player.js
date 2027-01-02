// Jogador: controles (teclado, mouse, toque), movimento, dano e mana.
// @imports-begin
import * as THREE from 'three';
import { SPELL, SPELLS, beginCharge, cancelCharge, castRune, dash, pressSpell, releaseCharge, releaseSpell, selectHint, selectSpell, selected, spellCharge, strokeSweep, styleBreak, tapSlash, tryCast } from './magic/spells.js';
import { D, MOBILE } from './config.js';
import { castDragonBreath, mount, toggleMount, toggleWolf, wolf, wolfSpeed } from './world/mount.js';
import { dungeon } from './world/dungeon.js';
import { clampInsideDungeon } from './world/dungeonrules.js';
import { armTouchSlash, slashTouch, touchDown, touchMove, touchOn, touchUp } from './ui/touch.js';
import { pad } from './ui/access.js';
import { animateWizard, buildWizard, duelRound, sendPing } from './net/coop.js';
import { banner, popNumber } from './ui/hud.js';
import { DEFAULT_KEYS, clampTouchScale, keyLabel, saveSettings, settings, spellKey } from './core/settings.js';
import { canReleaseCursor, shouldPauseOnUnlock, worldClickRelocks } from './core/controls.js';
import { mHurt, match } from './meta/matchstats.js';
import { snowU, weather } from './core/weather.js';
import { tryAwaken } from './magic/power.js';
import { noteHitter } from './meta/nemesis.js';
import { castForged } from './magic/forge.js';
import { toggleBigMap } from './ui/bigmap.js';
import { closeTrainer } from './ui/trainer.js';
import { perfectDodge } from './magic/combat2.js';
import { openPotions, speedBuff } from './world/village2.js';
import { togglePet } from './meta/pet.js';
import { closeDialog, dialogOpen } from './world/npc.js';
import { meta } from './meta/talents.js';
import { scene } from './core/engine.js';
import { animateRig } from './enemies/rig.js';
import { applySeatedPose } from './enemies/pose.js';
import { GLIDE_FALL, glideVy, jumpPress } from './core/jump.js';
import { cycleTarget, lockNearest, tgt } from './ui/target.js';
import { toggleQuestLog } from './ui/questlog.js';
import { openHotbarEditor } from './ui/hotbar.js';
import { applyLook, onLook } from './meta/wizard.js';
import { touchZoneAction } from './ui/touchlogic.js';
import { waterLevelAt } from './world/mapdata.js';
import { fallImpact, playerAccel, slopeSlide, thermalLift } from './fx/physicscalc.js';
import { emitters } from './fx/destruction.js';
import { glow } from './fx/particles.js';
import { rand } from './core/math.js';
import { waterSplash } from './fx/physics.js';
import { cookBuff } from './meta/meta29.js';
import { combat29, landPlunge } from './magic/combat29.js';
import { aimPoint } from './aim.js';
import { triggerRewind } from './magic/rewind33.js';
import { togglePhotoMode35 } from './world/grand35.js';
import { duelPlayerDown } from './world/duel.js';
import { isBeamClashActive, openEpic36Modal, tapBeamClash } from './world/epic36.js';
import { isSymphonyInvincible, openEpic37Modal } from './world/epic37.js';
import { inSafeZone } from './meta/mmo_core.js';
import { applyPaperdoll3D } from './world/paperdoll3d.js';
import { onGearLook } from './meta/gear.js';
import { interactNearestTownNpc } from './world/town_npcs.js';
import { activeMmoSetBonuses } from './meta/gear_mmo.js';
import { mmoMount, mmoMountSpeed, mountCam, mountLean, mountTwist, steerMount } from './world/mmo_mounts.js';
import { bloodCastle } from './world/blood_castle.js';
import { applyGuildCapeCrest } from './world/guild_siege.js';
import { attachGlbToGroup, registerHeroAvatarRef, syncHeroClassAvatar, syncHeroGlbWeapons } from './core/assets3d.js';
import { castBasicClassAttack, castClassSkill, classDamageTakenMul, classState, classTempSpeedMul, getActiveHeroClass, isShieldWallActive, openClassShopModal, shieldWallReturn } from './magic/class_skills.js';
import { classSkillById, heroAvatarAssetForClass } from './meta/classes_calc.js';
import { createContactShadow, updateContactShadowHeight } from './world/contact_shadows.js';
import { day } from './core/daynight.js';
import { recordRaidTank, triggerCounterWindow, triggerDodgeRoll, tryCombatRevive } from './world/raid_systems.js';
import { getActiveSubclassBonuses } from './world/endgame_systems.js';
import { online } from './online/state.js';
import { gatherNearest } from './online/craft.js';
import { cameraReach } from './world/things.js';
import { dealtMul } from './enemies/status_calc.js';
import { fightTaken } from './meta/fight_log.js';
import { parryPress, parrySolo } from './magic/parry.js';
import { placeMark } from './ui/marks.js';
import { hudSwap } from './ui/hud_edit.js';
import { landDip, rollAngle, stepGait, tuck, wrap } from './fx/gait_calc.js';
import { castGesture } from './fx/strikes.js';
import { battle } from './enemies/battle.js';
import { holdSky, inSky } from './world/sky_isles_calc.js';
import { dropWing, leap, mayLeap, poseSoar, tickSoar } from './online/soar.js';
import { roomReach } from './online/home.js';
import { isWater } from './world/terrain.js';
import { floorOf } from './core/soundscape.js';
import { holdDown, holdDrop, holdPose, holdSlow, holdUp } from './magic/hold_cast.js';
import { basicReady } from './magic/arm_combat.js';
import { isAdmin } from './meta/account.js';
import { openHealth } from './meta/health_panel.js';
import { RUN } from './world/ride_calc.js';
import { WALK } from './world/residents_calc.js';
import { closeWindow, cursorBack, cursorIsFree, cursorLocked, freeCursor, inRealm, initPcKeys, isTyping, pcKey, tickPc, windowOpen } from './ui/pc_keys.js';
import { padOrder } from './ui/skill_order.js';
// @imports-end
// luz da lanterna do herói: nasce com o jogo (força 0). Criada na primeira partida, mudava o número de luzes e recompilava todos os shaders
const heroLight = new THREE.PointLight('#ffe2bd', 0, 22, 1.5); scene.add(heroLight);
import { S, player, stats, mods } from './state.js';
import { $, V, clamp, rv } from './core/util.js';
import { yInv } from './core/aimsettings.js';
import { flagAt, heightAt } from './world/terrain.js';
import { createStepper, stepTick, surfaceAt } from './core/footsteps.js';
import { dust, sparks } from './fx/particles.js';
import { addRipple, addStep, prints } from './fx/footprints.js';
import { camera } from './core/engine.js';
import { sound } from './core/audio.js';
import { EDGE } from './world/mapdata.js';
import { groundY } from './world/buildings.js';
import { pushOut } from './world/things.js';
import { strokeDown, strokeMove, strokeUp } from './magic/spells.js';
import { gameOver, togglePause } from './ui/hud.js';
import { exitPhotoMode, orbitCamera, photoMode } from './ui/photo.js';
import { orbitBy, zoomBy } from './ui/photomath.js';

export const keys = {};
// posição do cursor/mão arcana na tela (rework do Corte): a lâmina segue este ponto
// quando o Corte está armado — no pointer lock é o centro ou a seta virtual do traço.
export const cursorPos = { x: innerWidth / 2, y: innerHeight / 2 };
// toque no botão de pulo (celular): segurar plana com o manto, como o Espaço
export const jumpTouch = { held: false };
const mounted0 = () => mount.on || wolf.on || mmoMount.on;
export function doJump() {
  if (!S.playing || S.paused) return false;
  const r = jumpPress({ jumps: player.jumps || 0, jump: player.jump });
  if (!r) return false;
  player.vy = r.vy; player.jumps = r.jumps;
  if (r.jumps === 2) { dust(V(player.x, groundY(player.x, player.z) + player.jump, player.z), 6, 1.5, 2); sound.whoosh(); } // 2º pulo: poeira + sopro
  return true;
}
let move = null, look = null, footSide = 1; // footSide: o pé do mago (alterna a cada passo)
export const touch = { get move() { return move; } };
const center = () => ({ x: innerWidth / 2, y: innerHeight / 2 });

addEventListener('keydown', e => {
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (e.code === 'Escape') { // Esc fecha primeiro a janela aberta (mapa, livro, forja...); só depois pausa
    if (photoMode.on) { exitPhotoMode(); return; } // no modo foto, Esc sai do modo foto
    if (dialogOpen()) { closeDialog(); return; } // fala do Aldric aberta: Esc fecha a fala (antes pausava por baixo dela)
    const open = ['gmov', 'mmonpcov', 'realmov', 'bigmap', 'bookov', 'forge', 'mygest', 'trainer', 'bestiary', 'wandov', 'diffpick', 'learnCard', 'potionov', 'houseov'].map(id => document.getElementById(id)).find(el => el && !el.hidden && el.style.opacity !== '0');
    if (open) { if (open.id === 'trainer') closeTrainer(); else open.hidden = true; return; }
  }
  if (e.code === 'F8' && isAdmin()) { openHealth(); return; }
  if (!MOBILE && S.playing && !S.paused && inRealm() && e.code === 'Escape' && closeWindow()) return; // Esc fecha a janela que estiver na frente, sem pausar
  if (e.code === 'Escape' && S.playing && performance.now() - lockLostAt > 400) togglePause(); // o Esc que soltou o mouse já pausou
  if (e.code === 'Tab' && S.playing && !S.paused) {
    e.preventDefault(); look = null; if (canReleaseCursor({ playing: S.playing, paused: S.paused, locked: locked() })) freeCursor('tab'); else if (cursorIsFree() && !windowOpen()) cursorBack(); // Tab solta a seta e prende de novo, SEM pausar (Q-101)
    return;
  }
  if (!S.playing || S.paused || isTyping(e)) return;
  const realm = inRealm() && !MOBILE, busyWin = realm && windowOpen(); if (realm && e.code !== 'Space' && pcKey(e)) return; // mapa único do computador (core/keymap.js): mochila, missões, poções, montaria…
  if (busyWin) return; // com janela aberta a tecla não solta golpe por baixo
  if (!realm && e.code === 'KeyR' && interactNearestTownNpc()) return;
  if (e.code === 'Space') { e.preventDefault(); doJump(); return; } // pulo duplo: 1º no chão, 2º no ar
  // magias por tecla: o mapa vive nas settings (Configurações → Teclas das magias)
  // a tecla LANÇA a magia na hora (e a deixa selecionada). Exceções: o Corte só é
  // armado (corta arrastando o botão esquerdo) e as de segurar (Nevasca, Escudo,
  // Tempestade) canalizam enquanto a tecla fica apertada — o loop lê keys[spellKey(...)].
  // Classes MMORPG (Guerreiro, Arqueiro, Mago das Trevas): teclas 1-5 lançam skills base e 6-7 os slots comprados da classe
  const curCls = getActiveHeroClass();
  if (curCls.id !== 'mage') {
    const clsIdx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
    if (clsIdx >= 0) { const si = padOrder(curCls)[clsIdx] ?? clsIdx; if (!e.repeat && !holdDown(curCls.skills[si], e.code)) castClassSkill(si); return; } // a tecla é a do lugar; a técnica é a que o jogador pôs ali
    if (e.code === 'Digit8' && curCls.supreme) { castClassSkill(curCls.supreme.id); return; }
    if (e.code === 'Digit9' && curCls.supreme2) { castClassSkill(curCls.supreme2.id); return; }
    const extraIdx = ['Digit6', 'Digit7'].indexOf(e.code);
    if (extraIdx >= 0) {
      const skId = meta.classSlots?.[curCls.id]?.[extraIdx];
      if (skId) { if (!e.repeat && !holdDown(classSkillById(curCls.id, skId), e.code)) castClassSkill(skId); } // 6 e 7 também carregam
      else openClassShopModal(extraIdx);
      return;
    }
  }
  const dn = curCls.id === 'mage' && Object.keys(DEFAULT_KEYS).find(id => spellKey(id) === e.code); // magia de mago só sai da mão do mago
  if (dn) {
    selectSpell(dn);
    if (dn === 'slash') { if (inRealm()) tryCast('slash', tapSlash); else banner(selectHint('slash'), 2.5); } // no reino o botão esquerdo é o ataque: a tecla corta na hora
    else if (dn === 'horizon' || dn === 'grab') { e.preventDefault(); pressSpell(dn); }
    else if (!SPELL[dn]?.hold && dn !== 'storm') beginCharge(dn); // instantânea: segurar carrega, soltar lança
  }
  if (realm) return; // daqui para baixo só o modo antigo de mago: runas, ampulheta, buraco negro… nunca no reino
  if (e.code === 'KeyF' && !gatherNearest()) toggleMount();
  if (e.code === 'KeyU') { if (mount.on) castDragonBreath(); else cycleTarget(); } // montado no dragão: sopro; a pé: troca o alvo travado
  if (e.code === 'Period') toggleQuestLog(); if (e.code === 'Comma') openHotbarEditor(); // diário de missões / montar a barra
  if (e.code === 'KeyE') { settings.thirdPerson = settings.thirdPerson === false; saveSettings(); banner(settings.thirdPerson ? '📷 Terceira pessoa' : '📷 Primeira pessoa', 1.5); } // câmera sobre o ombro (modo sem câmera)
  if (e.code === 'KeyT') castRune('hourglass');
  if (e.code === 'KeyX') tryAwaken(); // Q já é o dash
  if (e.code === 'KeyB') triggerRewind(); // Voltar no Tempo (Rewind)
  if (e.code === 'Space' && isBeamClashActive()) { e.preventDefault(); tapBeamClash(); return; }
  if (e.code === 'F9') togglePhotoMode35(); // Modo Foto Cinematográfico
  if (e.code === 'KeyK') toggleWolf(); // lobo espectral
  if (e.code === 'KeyM') toggleBigMap(); // mapa grande
  if (e.code === 'KeyP') openPotions(); // poções (world/village2.js)
  if (e.code === 'KeyL') togglePet(); // Faísca, o pet (meta/pet.js)
  if (e.code === 'KeyZ') castForged(0); if (e.code === 'KeyH') castForged(1); if (e.code === 'KeyJ') castForged(2); // magias da Forja
  if (e.code === 'KeyC') castRune('circle'); if (e.code === 'KeyV') castRune('triangle'); if (e.code === 'KeyB') castRune('zigzag'); if (e.code === 'KeyN') castRune('square'); if (e.code === 'KeyG') { if (S.mode === 'mmorpg') parryPress(); else castRune('golem'); }
  if (e.code === 'KeyQ') { const y = player.yaw, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); dash(-Math.sin(y) * f + Math.cos(y) * s, -Math.cos(y) * f - Math.sin(y) * s); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDodgeRoll(); // Rolamento com i-frames e Stamina
  if (e.code === 'KeyY') placeMark(); // marca o chão ou o inimigo mirado (ui/marks.js)
});
addEventListener('keyup', e => { keys[e.code] = false; holdUp(e.code); const dn = Object.keys(DEFAULT_KEYS).find(id => spellKey(id) === e.code); if (dn === 'horizon' || dn === 'grab') releaseSpell(dn); if (dn && spellCharge.state.id === dn) releaseCharge(dn, center()); }); // soltar a tecla lança a magia (carregada, se segurou)
addEventListener('blur', () => { swing = false; holdDrop(); for (const k in keys) keys[k] = false; cancelCharge(); });

const world = $('world');
world.addEventListener('contextmenu', e => e.preventDefault());
// ===== mouse estilo FPS (Pointer Lock) =====
// Com o ponteiro "travado" o navegador esconde a seta e manda só o quanto o mouse andou
// (movementX/Y), sem limite de borda de tela. É assim que o CS faz: mexeu, a câmera vira.
// O navegador exige um clique para travar (segurança: um site não pode sequestrar seu mouse
// sozinho) e o Esc sempre destrava. Por isso: clicou no jogo → trava; Esc → destrava e pausa.
const locked = () => document.pointerLockElement === world;
let lockLostAt = -1e9, vc = null, lockHint = false, photoLook = null; // vc: "seta virtual" para desenhar o traço com o botão esquerdo · photoLook: arrastar no modo foto
// Q-101: cursor solto de propósito (Tab) — o jogador quer clicar na barra de magias sem
// pausar o jogo. Não é "soltou sem querer": destravar por Tab NÃO pausa (ver shouldPauseOnUnlock).
// A escolha (Tab, Alt ou janela aberta) mora em ui/pc_keys.js.
export const isCursorFree = () => cursorIsFree();
let swing = false; // botão esquerdo apertado: continua batendo, como segurar o ATK no celular
const MOUSE_SENS = .0022;
// rodinha do mouse troca a magia selecionada (só sem câmera: com a mão, quem manda é o gesto)
let wheelMsgAt = 0;
addEventListener('wheel', e => {
  if (photoMode.on) { zoomBy(photoMode, e.deltaY > 0 ? 1 : -1); return; } // modo foto: rodinha aproxima/afasta
  if (!S.playing || S.paused || S.landmarker || getActiveHeroClass().id !== 'mage' || !MOBILE && windowOpen()) return; // só o mago troca de magia na rodinha, e nunca rolando uma janela
  const ids = SPELLS.map(s => s.id);
  selectSpell(ids[(ids.indexOf(selected.id) + (e.deltaY > 0 ? 1 : -1) + ids.length) % ids.length]);
  const now = performance.now();
  if (now - wheelMsgAt > 700) { wheelMsgAt = now; const s = SPELL[selected.id]; banner(selected.id === 'slash' ? selectHint('slash') : `${s.icon} ${s.name} selecionada — tecla ${selected.id in DEFAULT_KEYS ? keyLabel(spellKey(selected.id)) : s.key} lança`, 1.4); }
}, { passive: true });
function tryLock() {
  if (MOBILE || locked() || !S.playing || S.paused || S.tutorial || !world.requestPointerLock) return;
  try { world.requestPointerLock()?.catch?.(() => { /* recusado: segue no modo arrastar */ }); } catch { /* sem suporte */ }
}
document.addEventListener('pointerlockchange', () => {
  if (locked()) { cursorLocked(); $('world').classList.add('locked'); if (!lockHint) { lockHint = true; banner('🖱️ Botão esquerdo ataca · Tab mostra a seta · F1 mostra as teclas', 4); } return; }
  $('world').classList.remove('locked'); lockLostAt = performance.now();
  swing = false; if (vc) { strokeUp(); vc = null; }
  look = null; // soltar o mouse no meio de um arraste não pode continuar girando a câmera
  if (shouldPauseOnUnlock({ playing: S.playing, paused: S.paused, tutorial: S.tutorial, cursorFree: cursorIsFree() })) togglePause(); // Esc soltou o mouse no meio do jogo = pausa; Tab soltou de propósito = segue jogando (Q-101)
});
world.onpointerdown = e => {
  if (photoMode.on) { photoLook = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } // modo foto: arrastar gira a câmera
  if (e.pointerType === 'mouse' && locked()) { // já travado: botão esquerdo desenha o traço a partir da seta virtual; o direito não faz nada
    // v26: a câmera continua girando enquanto você corta. Guardamos o ponto do mundo bem na mira
    // (30 m à frente); o traço vai desse ponto até a mira atual. Girar = riscar o mundo.
    if (e.button === 2) { lockNearest(); return; } // direito: trava no inimigo mais perto da mira
    if (e.button === 0) {
      if (basicReady()) { swing = true; castBasicClassAttack(); return; }
      const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); vc = { w0: camera.position.clone().addScaledVector(d, 30) }; strokeDown(center(), performance.now(), 'mouse');
    }
    return;
  }
  if (e.pointerType === 'mouse' && worldClickRelocks({ locked: locked(), cursorFree: cursorIsFree() })) { cursorBack(); return; } // cursor solto (Tab): o clique só trava de novo — não lança, não desenha, não gira a câmera (Q-101)
  if (e.pointerType === 'mouse' && !MOBILE && S.playing && !S.paused) tryLock();
  try { world.setPointerCapture(e.pointerId); } catch { /* evento sintético */ }
  const t = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  if (e.pointerType === 'mouse' && e.button === 2) { lockNearest(); return; }
  if (e.pointerType === 'mouse') {
    if (e.button === 0) {
      if (basicReady()) { swing = true; castBasicClassAttack(); return; }
      strokeDown({ x: e.clientX, y: e.clientY }, performance.now(), 'mouse');
    }
    return;
  }
  // celular sem câmera: esquerda = movimento (joystick), direita = câmera livre, Corte armado = riscar na tela
  const zone = touchZoneAction({ clientX: e.clientX, width: innerWidth, slashArmed: slashTouch.armed, legacyGesture: touchOn(), swap: hudSwap() });
  if (zone === 'slash') { slashTouch.id = e.pointerId; strokeDown({ x: e.clientX, y: e.clientY }, performance.now(), 'touch'); return; }
  if (zone === 'legacy') { touchDown(e); return; }
  if (zone === 'move') move = t; else look = t;
};
world.onpointermove = e => {
  if (photoLook?.id === e.pointerId) { orbitBy(photoMode, e.clientX - photoLook.x, e.clientY - photoLook.y); photoLook.x = e.clientX; photoLook.y = e.clientY; return; } // modo foto: arrastar orbita
  if (e.pointerType === 'mouse' && locked()) {
    cursorPos.x = innerWidth / 2; cursorPos.y = innerHeight / 2; // travado: a mira é sempre o centro
    player.yaw -= e.movementX * MOUSE_SENS * (settings.mouseSens || 1);
    player.pitch = clamp(player.pitch - yInv(settings.invertY) * e.movementY * MOUSE_SENS * (settings.mouseSens || 1), -1.2, 1.1); // Y invertido (item 27)
    if (vc) { // traçando: a câmera gira normalmente e o traço liga o ponto inicial (no mundo) à mira
      const a = vc.w0.clone().project(camera); // posição do ponto inicial na tela (-1..1)
      const behind = a.z > 1;                  // virou mais de 90°: o ponto ficou atrás da câmera
      const sx = clamp((behind ? -a.x : a.x) * .5 + .5, 0, 1) * innerWidth, sy = clamp((behind ? a.y : -a.y) * .5 + .5, 0, 1) * innerHeight;
      strokeSweep({ x: sx, y: sy }, center(), performance.now());
    }
    return;
  }
  if (e.pointerType === 'mouse') { cursorPos.x = e.clientX; cursorPos.y = e.clientY; }
  if (slashTouch.id === e.pointerId) { strokeMove({ x: e.clientX, y: e.clientY }, performance.now()); return; }
  if (move?.id === e.pointerId) { move.x = e.clientX; move.y = e.clientY; }
  if (touchMove(e)) return;
  if (look?.id === e.pointerId) {
    const sens = e.pointerType === 'mouse' ? .0045 : .0065;
    player.yaw -= (e.clientX - look.x) * sens;
    player.pitch = clamp(player.pitch - yInv(settings.invertY) * (e.clientY - look.y) * sens * .75, -1.2, 1.1); // Y invertido (item 27)
    look.x = e.clientX; look.y = e.clientY;
    cursorPos.x = innerWidth / 2; cursorPos.y = innerHeight / 2; // no celular, a mira fica sempre no centro
  }
  if (e.pointerType === 'mouse' && (e.buttons & 1)) strokeMove({ x: e.clientX, y: e.clientY }, performance.now());
};
world.onpointerup = world.onpointercancel = e => {
  if (photoLook?.id === e.pointerId) photoLook = null;
  if (e.pointerType === 'mouse' && e.button === 0) swing = false;
  if (e.pointerType === 'mouse' && locked()) { if (e.button === 0 && vc) { strokeUp(); vc = null; } return; }
  if (slashTouch.id === e.pointerId) { strokeUp(); slashTouch.id = null; armTouchSlash(false); return; }
  touchUp(e);
  if (move?.id === e.pointerId) move = null;
  if (look?.id === e.pointerId) look = null;
  if (e.pointerType === 'mouse' && e.button === 0) strokeUp();
};

// ---------- terceira pessoa (modo sem câmera): você VÊ o seu mago ----------
// Com a mão, a graça é ser o mago; sem câmera, ver o personagem ajuda a mirar, a se
// localizar e a fugir. O boneco é o mesmo mago do cooperativo (net/coop buildWizard),
// com a cor da capa equipada. Padrão LIGADO sem câmera; tecla E (ou o botão na pausa)
// volta para a primeira pessoa. A câmera fica 6 m atrás, sobre o ombro, e nunca entra
// debaixo do chão.
let myAvatar = null; const gait = {}, ROLL_S = .5;
export function startRoll(x, z) { player.rollT = ROLL_S; player.rollYaw = Math.atan2(x, z); }
export const thirdPersonOn = () => S.noCamera && !S.landmarker && settings.thirdPerson !== false;
function updateAvatar(dt) {
  if (!myAvatar) {
    myAvatar = buildWizard();
    applyLook(myAvatar);
    applyPaperdoll3D(myAvatar, meta.eq || {}, meta.look || {});
    applyGuildCapeCrest(myAvatar, meta.guild);
    myAvatar.__contactShadow = createContactShadow(0.86, 0.85);
    myAvatar.add(myAvatar.__contactShadow);
    registerHeroAvatarRef(myAvatar);
    const initAsset = heroAvatarAssetForClass(meta.heroClass || 'mage');
    myAvatar.__glbAssetId = initAsset;
    attachGlbToGroup(myAvatar, initAsset, { targetHeight: 1.98, onReady: () => syncHeroGlbWeapons(myAvatar, meta.eq || {}) });
    onLook(() => { if (myAvatar) { applyLook(myAvatar); applyPaperdoll3D(myAvatar, meta.eq || {}, meta.look || {}); applyGuildCapeCrest(myAvatar, meta.guild); syncHeroClassAvatar(heroAvatarAssetForClass(meta.heroClass || 'mage'), meta.eq || {}); } });
    onGearLook((eq, lk) => { if (myAvatar) { applyPaperdoll3D(myAvatar, eq || meta.eq || {}, lk || meta.look || {}); applyGuildCapeCrest(myAvatar, meta.guild); syncHeroClassAvatar(heroAvatarAssetForClass(meta.heroClass || 'mage'), eq || meta.eq || {}); } });
    scene.add(myAvatar);
  }
  myAvatar.visible = true;
  const gy = groundY(player.x, player.z);
  const airH = player.jump + (player.fly || 0) + (player.ride || 0);
  myAvatar.position.set(player.x, gy + airH, player.z);
  updateContactShadowHeight(myAvatar.__contactShadow, airH, 0.86, 0.85);
  player.attackAnimT = Math.max(0, (player.attackAnimT || 0) - dt);
  player.castT = Math.max(0, (player.castT || 0) - dt);
  const atkU = player.attackAnimT > 0 ? 1 - player.attackAnimT / Math.max(.05, player.attackDur || .34) : 0; // 0 → 1 ao longo do golpe
  const spin = player.attackAnimT > 0 && player.attackSpin ? Math.PI * 2 * player.attackSpin * Math.min(1, atkU * 1.08) : 0; // redemoinho: o corpo todo gira
  const mounted = mount.on || wolf.on || mmoMount.on; // Parte B, item 3: montado não há corrida — o mago senta
  const sp = mounted ? 0 : Math.hypot(player.vx, player.vz), u = myAvatar.userData;
  if (myAvatar.__glbAnim) {
    const st = myAvatar.__rigState ||= {}, c = classState.cast, now = performance.now(), aim = player.yaw + Math.PI; // o modelo nasce olhando para +Z; o jogador olha para −Z no yaw 0
    if (player.attackAnimT > 0 || player.castT > 0 || c || tgt.e?.alive && Math.hypot(tgt.e.pos.x - player.x, tgt.e.pos.z - player.z) < 24 || stats.shield) player.fightUntil = now + 1400; // em luta o peito encara a mira; fora dela o corpo vai para onde anda
    const fight = now < (player.fightUntil || 0) || photoMode.on, g = stepGait(gait, { vx: mounted ? 0 : player.vx, vz: mounted ? 0 : player.vz, aim, fight: fight || mounted, dt });
    const rolling = player.rollT > 0, air = airH > .35 && !mounted; if (rolling) player.rollT -= dt; const ru = rolling ? 1 - Math.max(0, player.rollT) / ROLL_S : 0;
    myAvatar.rotation.set(0, g.face + spin, 0, 'YXZ'); if (rolling) { g.face = player.rollYaw; myAvatar.rotation.y = g.face; const a = rollAngle(ru), h = .95 - tuck(ru) * .4; myAvatar.rotation.x = a; myAvatar.position.y += h - Math.cos(a) * h; myAvatar.position.x -= Math.sin(a) * h * Math.sin(g.face); myAvatar.position.z -= Math.sin(a) * h * Math.cos(g.face); }
    myAvatar.__contactShadow.visible = !rolling && !mmoMount.on; st.seat = mmoMount.on ? mmoMount.s?.def.w || .5 : mount.on ? .74 : 0;
    const fell = online.dead || stats.hp <= 0; player.downT = fell ? (player.downT || 0) + dt : 0; player.airT = air ? (player.airT || 0) + dt : 0;
    myAvatar.__glbAnim.play(air || fell ? 'idle' : g.clip, air ? .12 : .2); myAvatar.__glbAnim.rate(air || fell ? 1 : g.rate); // pernas; os braços e a arma são do fx/armrig.js
    player.landT = (player.landT ?? 9) + dt; st.legs = mmoMount.on ? -mountTwist(fight ? aim : null, dt) : rolling ? 0 : g.legs; st.tuck = rolling ? tuck(ru) : 0; st.dip = landDip(player.landT, player.landK || 0); st.lean = mmoMount.on ? mountLean() : mounted || rolling ? 0 : g.lean; st.roll = mounted || rolling ? 0 : g.roll; st.air = air; st.foot = mounted || rolling ? null : air ? () => myAvatar.position.y : groundY; st.flinch = 0;
    if (stats.hurtT > (st.hurtWas || 0) + .05 && now > (st.hurtNext || 0)) { st.hurtAt = now; st.hurtNext = now + 850; st.hurtBig = (st.hpWas ?? stats.hp) - stats.hp > stats.maxHp * .14; } st.hurtWas = stats.hurtT; st.hpWas = stats.hp; st.soft = false; // reage no máximo a cada 0,85 s: apanhar de vários não trava o corpo
    st.look = !fight && !mounted ? (st.look || 0) + (clamp(wrap(aim - g.face), -1, 1) * (Math.abs(wrap(aim - g.face)) < 2 ? .8 : 0) - (st.look || 0)) * Math.min(1, dt * 6) : 0;
    if ((player.castT || 0) > (st.castPrev || 0) + .02) { st.castMax = player.castT; st.castMove = castGesture(player.castId, player.castN || 0); } st.castPrev = player.castT || 0;
    const HP = holdPose(); if (HP) player.fightUntil = now + 900;
    st.speed = sp; st.draw = HP?.draw ? HP.draw : c?.isBow ? Math.min(1, c.t / Math.max(.05, c.dur)) : 0; st.move = null;
    if (fell && !mounted) { st.move = 'die'; st.u = st.uRaw = Math.min(1, player.downT / .95); }
    else if (player.attackAnimT > 0) { st.move = player.attackMove; st.u = Math.pow(atkU, .86); st.uRaw = atkU; }
    else if (HP?.move) { st.move = HP.move; st.u = st.uRaw = HP.u; } // carregando: a arma fica armada
    else if (rolling) { st.move = 'roll'; st.u = st.uRaw = ru; }
    else if (player.castT > 0 && getActiveHeroClass().id === 'mage') { st.move = st.castMove || 'staffcast'; st.u = st.uRaw = 1 - player.castT / (st.castMax || .42); }
    else if (player.soar || air && player.vy === GLIDE_FALL && player.jump > 1.4) { st.move = 'soar'; st.u = st.uRaw = .5; st.air = true; st.speed = 0; }
    else if (air) { st.move = 'jump'; st.u = st.uRaw = player.airT / 1.2 % 1; }
    else if (st.hurtAt && !st.draw && !mounted) { const D = st.hurtBig ? .62 : .42, hu = (now - st.hurtAt) / 1000 / D; if (hu < 1) { st.move = st.hurtBig ? 'hurt2' : 'hurt'; st.u = st.uRaw = hu; st.soft = true; } else st.hurtAt = 0; }
  }
  else myAvatar.rotation.y = player.yaw + Math.PI + spin;
  animateWizard(myAvatar, { speed: sp, dt, mounted, air: player.jump > .2, gliding: player.jump > 0 && player.vy === GLIDE_FALL, castT: Math.max(player.castT || 0, player.attackAnimT || 0) });
  if (u?.staff) u.staff.rotation.x = player.attackAnimT > 0 ? -1.45 * Math.sin(atkU * Math.PI) : 0;
  if (player.soar) poseSoar(myAvatar, player.soar.open, player.soar.bank || 0, performance.now() / 1000); else if (player.jump > 1.4 && player.vy === GLIDE_FALL && !mounted) { poseSoar(myAvatar, .8, 0, performance.now() / 1000); myAvatar.rotation.x = .45; } else dropWing(myAvatar);
  if (mounted) applySeatedPose(u.rig);
  // luz quente de lanterna do herói: ilumina o chão e os monstros ao redor à noite!
  if (!u.orbLight) { u.orbLight = heroLight; heroLight.position.set(.8, 2.1, -1.4); // atrás do ombro, do lado da câmera: o herói não vira silhueta preta contra o sol
    myAvatar.add(heroLight); }
  u.orbLight.distance = day.night > .2 ? 24 : 4.6;
  u.orbLight.intensity = 11 + day.night * 6.5 + .6 * Math.sin(performance.now() / 280) + (player.castT > 0 ? 2.5 : 0);
  // #6: partículas discretas de Conjunto Completo 6/6 nos pés/ombros (SEM ASAS!)
  const fullSet = activeMmoSetBonuses(meta.eq || {}).find(s => s.rank === 6);
  if (fullSet && Math.random() < 0.22) {
    const c = new THREE.Color(fullSet.color);
    const a = Math.random() * 6.28, r = 0.45 + Math.random() * 0.25;
    glow.add(player.x + Math.cos(a) * r, gy + 0.15 + Math.random() * 1.1, player.z + Math.sin(a) * r, 0, 1.4, 0, 0.55, 0.22, 0.04, [c.r * 3.5, c.g * 3.5, c.b * 3.5], [c.r, c.g, c.b], 0.85, 0, 0);
  }
}

// tremor com ritmo em vez de chuvisco: ondas de frequências diferentes, então a tela sacode e não borra
const shakeAt = s => { const t = performance.now() / 1000; return [s * (Math.sin(t * 61) * .6 + Math.sin(t * 97 + 1.3) * .4), s * (Math.sin(t * 73 + 2.1) * .6 + Math.sin(t * 113) * .4), s * (Math.sin(t * 53 + .7) * .7 + Math.sin(t * 89) * .3)]; };
export function updatePlayer(dt) {
  if (!updatePlayer.pc) { updatePlayer.pc = 1; initPcKeys(tryLock); } tickPc(dt);
  if (swing && S.playing && !S.paused && basicReady() && !classState.cast && performance.now() >= (classState.cooldowns[getActiveHeroClass().basicAttack.id] || 0)) castBasicClassAttack();
  if (locked() && (!S.playing || S.paused || S.tutorial)) document.exitPointerLock(); // menus precisam da seta
  const stepper = updatePlayer.stepper || (updatePlayer.stepper = createStepper()); // passos (item 23)
  let f = 0, s = 0, beast = Math.max(wolfSpeed(), mmoMountSpeed()), pace = beast > 1 || keys.ShiftLeft || keys.ShiftRight ? RUN : WALK, speed = pace * beast * (speedBuff.t > 0 ? 1.6 : 1); // montaria: até 2,9x · poção: 1,6x
  if (S.playing && !S.paused) {
    if (keys.KeyW || keys.ArrowUp) f++;
    if (keys.KeyS || keys.ArrowDown) f--;
    if (keys.KeyD || keys.ArrowRight) s++;
    if (keys.KeyA || keys.ArrowLeft) s--;
    if (pad.active && (pad.x || pad.y)) { s = pad.x; f = -pad.y; speed = RUN * beast; } // analógico do controle
    if (move) { const joy = 60 * clampTouchScale(settings.touchScale); s = clamp((move.x - move.x0) / joy, -1, 1); f = clamp((move.y0 - move.y) / joy, -1, 1); speed = RUN * beast * (speedBuff.t > 0 ? 1.6 : 1); if (touchOn()) { player.yaw -= s * 2.2 * dt; s = 0; } } // modo gestos antigo: joystick gira; no padrão: anda em 360° e o lado direito gira a câmera
    // ☝️ só o indicador: anda para frente; a posição da mão na tela vira a câmera
    if (S.hand && S.hand.gesture === 'point') { f = 1; speed = WALK * beast; player.yaw -= (S.hand.pts[8].x / innerWidth - .5) * 2.4 * dt; }
  }
  player.manualMoving = Math.abs(f) > 0.08 || Math.abs(s) > 0.08;
  if (player.rooted > 0) { player.rooted -= dt; f = s = 0; } // preso pelas raízes do duelo
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  speed *= (1 - weather.k.snow * .2) * (cookBuff.speed || 1) * (mods.moveSpeed || 1) * classTempSpeedMul() * holdSlow(); // andar na neve cansa; sopa ágil, botas e Olho de Águia aceleram
  if (player.slowT > 0) { player.slowT -= dt; speed *= .6; } // golpe do elemental de gelo
  const { yaw } = player, ox = player.x, oz = player.z;
  const gyNow = groundY(player.x, player.z), wyNow = isWater(player.x, player.z) ? waterLevelAt(player.x, player.z) : -Infinity; // vale seco não é água: antes o herói andava 35% mais devagar e escorregando
  const inDeepWater = !mount.on && !(player.fly > 1) && gyNow < wyNow - .45 && player.jump <= .1;
  const onIce = !mount.on && player.jump <= .1 && (weather.k.snow > .65 || gyNow < wyNow - .1 && weather.k.snow > .3);
  const traction = player.jump > .1 ? 4.5 : onIce ? 2.8 : inDeepWater ? 5.5 : 13;
  let wantVx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed * (inDeepWater ? .65 : 1);
  let wantVz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed * (inDeepWater ? .65 : 1);
  player.wish = player.manualMoving && Math.hypot(wantVx, wantVz) > .5 ? { x: wantVx, z: wantVz } : null; // o rolamento vai para onde você está andando
  // #3: inércia e peso real (arrancada/frenagem suaves; derrapa no gelo e arrasta na água)
  player.mx = playerAccel(player.mx || 0, wantVx, dt, traction);
  player.mz = playerAccel(player.mz || 0, wantVz, dt, traction);
  if (mmoMount.on) { const R = steerMount(dt, wantVx / speed, wantVz / speed, speed); player.mx = R.vx; player.mz = R.vz; } // o bicho tem peso: arranca, faz curva e freia
  // #3: escorregar em encostas muito íngremes (só a pé no chão)
  if (!mount.on && !mmoMount.on && !(player.fly > 1) && player.jump <= .1 && !dungeon.on && !bloodCastle.on) {
    const gx = (heightAt(player.x + 1, player.z) - heightAt(player.x - 1, player.z)) * .5;
    const gz = (heightAt(player.x, player.z + 1) - heightAt(player.x, player.z - 1)) * .5;
    const sl = slopeSlide(gx, gz);
    if (sl.sliding) { player.mx += sl.x * dt * 3; player.mz += sl.z * dt * 3; }
  }
  // empurrões (pancada do golem, chefão) decaem com o tempo
  const held = keys.Space || jumpTouch.held, flying = tickSoar(dt, held, s, f); // no céu, da beirada de uma ilha (online/soar.js)
  if (!flying) { player.x += (player.mx + (player.pushX || 0)) * dt; player.z += (player.mz + (player.pushZ || 0)) * dt; }
  const decay = Math.pow(.02, dt); player.pushX = (player.pushX || 0) * decay; player.pushZ = (player.pushZ || 0) * decay;
  if (flying) { /* o voo cuida de onde ele está */ } else if (inSky(ox)) { if (!mounted0() && mayLeap(held, player.x, player.z)) { leap(ox, oz); player.x = ox; player.z = oz; } else [player.x, player.z] = holdSky(player.x, player.z, ox, oz); } else { player.x = clamp(player.x, -EDGE, EDGE); player.z = clamp(player.z, -EDGE, EDGE); }
  if (dungeon.on) clampInsideDungeon(player, .5); // Parte B, item 2 (M29): rede de segurança — dentro da masmorra, o jogador nunca sai do retângulo, nem voando
  if (!bloodCastle.on) { if (!(player.fly > 4)) pushOut(player, .5); } // voando ou na ponte do Castelo Rubro, ignora casas lá embaixo
  // velocidade real (os arqueiros usam para mirar na frente de quem corre)
  const k = 1 - Math.pow(.01, dt);
  player.vx += ((player.x - ox) / Math.max(dt, .001) - player.vx) * k;
  player.vz += ((player.z - oz) / Math.max(dt, .001) - player.vz) * k;
  const wasAir = player.jump > 0, prevVy = player.vy || 0; // item 23: pouso detectado aqui embaixo
  if (!player.soar) { player.jump = Math.max(0, player.jump + player.vy * dt); player.vy = player.jump > 0 ? player.vy - 22 * dt : 0; }
  const gliding = !player.soar && player.jump > 0 && (keys.Space || jumpTouch.held) && player.vy < 0 && !combat29.plunging;
  player.vy = combat29.plunging || player.soar ? player.vy : glideVy(player.vy, keys.Space || jumpTouch.held, player.jumps || 0); // planar com o manto: segurar o pulo caindo desce devagar
  // #4: corrente térmica estilo BotW — planar sobre fogo ou cratera levanta o mago para o alto!
  if (gliding && emitters.length) {
    const lift = thermalLift(player.x, player.z, gyNow + player.jump, emitters.map(e => ({ x: e.p.x, y: e.p.y, z: e.p.z, r: 9 + (e.spread || 2), strength: 13 })));
    if (lift > 0) {
      player.vy = Math.min(10, player.vy + lift * dt * 2.4);
      if (Math.random() < .45) glow.add(player.x + rv(1.2), gyNow + player.jump - .5, player.z + rv(1.2), rv(.5), rand(6, 12), rv(.5), .6, .35, .1, [3, 2, .8], [1, .6, .2], .9, 0, 0);
    }
  }
  // #3, #4 (ataque aéreo) e #8 (respingo na água) ao pousar
  if (wasAir && player.jump <= 0 && !player.soar) {
    if (combat29.plunging) landPlunge();
    player.landT = 0; player.landK = Math.min(1, .35 + Math.max(0, -prevVy - 5) * .07); const imp = fallImpact(prevVy);
    if (imp > 0) { dust(V(player.x, gyNow, player.z), Math.round(4 + imp * 12), 1.5 + imp * 2.5, 2 + imp * 3); S.shake = Math.max(S.shake, imp * .22); }
    if (gyNow < wyNow - .2) waterSplash(player.x, player.z, 1.4, prevVy);
  }
  if (player.jump > 0 && player.vy === GLIDE_FALL && Math.random() < .25) dust(V(player.x, groundY(player.x, player.z) + player.jump, player.z), 1, 1, 2); // poeira do manto planando
  if (wasAir && player.jump === 0) { // pousou: poeira + som de impacto na superfície
    player.jumps = 0; // o pulo duplo volta a valer
    const s = surfaceAt(player.x, player.z, flagAt(player.x, player.z), heightAt(player.x, player.z), snowU.value);
    sound.step(s, true); dust(V(player.x, groundY(player.x, player.z) + .2, player.z), 10, 2, 4);
  }
  player.invuln = Math.max(0, player.invuln - dt);
  // câmera com "peso": balança de leve ao andar (head bob), inclina ao andar de lado e abre o
  // campo de visão ao correr — o cérebro lê isso como velocidade. Tudo suavizado para não enjoar.
  const spd = Math.hypot(player.vx, player.vz), walking = spd > 1 && player.jump === 0 && !(player.fly > 0) && !(player.ride > 0); // montado (lobo/dragão) não há passo: os pés não tocam o chão
  if (stepTick(stepper, dt, spd, walking)) { // item 23: passo por superfície + poeira ao correr
    const s = floorOf() || surfaceAt(player.x, player.z, flagAt(player.x, player.z), heightAt(player.x, player.z), snowU.value);
    sound.step(s, spd > 7.5);
    const feet = V(player.x, groundY(player.x, player.z) + .2, player.z);
    if (s === 'water') { sparks(feet, 8, [1.6, 1.9, 2.3], 4, .5); addRipple(prints, player.x, player.z, performance.now()); } // respingo ao atravessar água rasa (item 25)
    else if (spd > 8) dust(feet, 2, .8, 1.8); // poeira ao correr
    if (s === 'snow' || s === 'mud') { footSide *= -1; addStep(prints, player.x, player.z, player.yaw + Math.PI, s, performance.now(), footSide); } // pegada (item 25)
  }
  player.bobT = (player.bobT || 0) + dt * spd * .9; const bob = walking && !settings.calm ? Math.sin(player.bobT) * .045 * Math.min(1, spd / 9) : 0;
  const sk = 1 - Math.pow(.005, dt);
  player.roll = (player.roll || 0) + ((settings.calm ? 0 : -s * .022) - (player.roll || 0)) * sk;
  player.sprintK = (player.sprintK || 0) + ((spd > 12.5 && !settings.calm ? 1 : 0) - (player.sprintK || 0)) * sk;
  const tp = thirdPersonOn() && S.playing;
  if (photoMode.on) { // modo foto (item 22): o mago aparece mesmo em primeira pessoa e a câmera orbita ele
    updateAvatar(dt);
    orbitCamera(camera, player.x, groundY(player.x, player.z) + player.jump + (player.fly || 0) + (player.ride || 0), player.z);
  } else if (tp) {
    updateAvatar(dt);
    // câmera atrás do mago, na direção contrária ao olhar, subindo/descendo com o pitch
    const cp = Math.cos(player.pitch), fx = -cp * Math.sin(yaw), fy = Math.sin(player.pitch), fz = -cp * Math.cos(yaw), big = battle.boss?.alive && Math.hypot(battle.boss.pos.x - player.x, battle.boss.pos.z - player.z) < 26 ? 1.9 : 0, full = (innerWidth < innerHeight ? 8.5 : 6) + (player.camBig = (player.camBig || 0) + ((player.soar ? 3.2 : Math.max(big, mount.on ? 5 : mountCam())) - (player.camBig || 0)) * (1 - Math.exp(-dt * 2))); // retrato: a tela é estreita, o mago cobria o meio; a câmera recua
    // parede atrás do herói: a câmera chega mais perto na hora e volta devagar, em vez de entrar na casa
    const reach = player.soar ? full : cameraReach(player.x, groundY(player.x, player.z) + 1.75 + player.jump, player.z, -fx, -fy, -fz, full); player.camD = Math.min(reach, roomReach(-fx, -fz), (player.camD ?? full) + dt * 7);
    const dist = player.camD; if (myAvatar) myAvatar.visible = dist > 2.1; mmoMount.s?.show(dist > 2.1);
    // espremida contra a parede, a câmera passa por cima do ombro em vez de ficar com as costas do herói tapando a tela
    const tight = Math.max(0, Math.min(1, (4.2 - dist) / 2.4)), side = .62 * tight * tight * (3 - 2 * tight);
    const cx = player.x - fx * dist + Math.cos(yaw) * side, cz = player.z - fz * dist - Math.sin(yaw) * side;
    const minCamY = player.soar ? -1e9 : Math.max(groundY(cx, cz) + 1.4, groundY((player.x + cx) * .5, (player.z + cz) * .5) + 1.1);
    const cy = Math.max(groundY(player.x, player.z) + 1.75 + player.jump + (player.fly || 0) + (player.ride || 0) + bob - fy * dist, minCamY);
    // a câmera tem massa: fica um passo para trás na arrancada e filtra os solavancos do chão. Teleporte passa direto
    const lag = player.lag ||= { x: player.x, y: cy, z: player.z }, off = Math.hypot(player.x - lag.x, player.z - lag.z); if (off > 7 || settings.calm) { lag.x = player.x; lag.z = player.z; lag.y = cy; }
    const kh = 1 - Math.exp(-dt * 13), kv = 1 - Math.exp(-dt * (cy < lag.y ? 11 : 8)); lag.x += (player.x - lag.x) * kh; lag.z += (player.z - lag.z) * kh; lag.y += (cy - lag.y) * kv; if (Math.abs(cy - lag.y) > 4) lag.y = cy;
    const dip = landDip(player.landT ?? 9, player.landK || 0) * (settings.calm ? 0 : .22), q = shakeAt(S.shake); camera.position.set(cx + lag.x - player.x + q[0] * .3 + (S.joltX || 0), Math.max(minCamY, lag.y - dip + q[1] * .3), cz + lag.z - player.z + (S.joltZ || 0)); // v173: + tranco na direção do golpe (online/feel.js)
  } else {
    if (myAvatar) myAvatar.visible = false;
    const baseY = groundY(player.x, player.z) + 1.75 + player.jump + (player.fly || 0) + (player.ride || 0) + bob;
    camera.position.set(player.x + rv(S.shake) * .3 + (S.joltX || 0), Math.max(groundY(player.x, player.z) + 1.1, baseY + rv(S.shake) * .3), player.z + (S.joltZ || 0));
  }
  const K = player.kick, kv = K && !settings.calm ? Math.sin(Math.min(1, (K.t += dt) / .22) * Math.PI) * (1 - Math.min(1, K.t / .22)) * K.k : 0; if (K && K.t > .22) player.kick = null; // tranco curto na direção do corte
  if (!photoMode.on) camera.rotation.set(player.pitch + shakeAt(S.shake)[1] * .01 - kv * .012, yaw, player.roll + shakeAt(S.shake)[2] * .012 + kv * .016 * (K?.side || 0)); // no modo foto a rotação vem do lookAt da órbita
  if (S.fin && myAvatar && tp) S.fin(myAvatar);
  camera.updateMatrixWorld();
  S.shake *= Math.pow(.03, dt);
  stats.hurtT = Math.max(0, stats.hurtT - dt);
  if (S.playing) {
    const safe = inSafeZone(player.x, player.z, dungeon.on);
    if (safe && stats.hp < stats.maxHp) stats.hp = Math.min(stats.maxHp, stats.hp + 12 * dt);
    stats.mp = Math.min(100, stats.mp + (safe ? 20 : 9) * mods.manaRegen * dt);
  }
}

export function damagePlayer(n, src, how = '') {
  if (online.on) return; // no mundo online a vida é do servidor
  noteHitter(src); // para saber quem te derrotou (meta/nemesis.js)
  if (!(S.mode === 'mmorpg' || S.mode === 'battle' || S.mode === 'story' || S.dungeon || S.duel || S.mode === 'duel') || !S.playing) return;
  if (S.mode === 'mmorpg' && inSafeZone(player.x, player.z, dungeon.on)) return; // Zona Segura de Valdória protege contra dano
  if (isSymphonyInvincible()) return;
  if (parrySolo(n, src, how)) return; // aparou no tempo certo (magic/parry.js)
  if (player.invuln > 0) { perfectDodge(src); triggerCounterWindow(); return; } // golpe no começo do dash/rolamento = esquiva perfeita + Contra-Ataque!
  if (stats.shield) { // o escudo absorve, gastando um pouco de mana
    stats.mp = Math.max(0, stats.mp - n * .4 * mods.shieldCost); stats.blockT = .3; sound.block(); recordRaidTank(n); return;
  }
  if (src?.alive) n *= dealtMul(src); // amaldiçoado ou enfraquecido bate mais fraco (enemies/status_calc.js)
  n *= D().dmg * (mods.armor || 1) * classDamageTakenMul() * getActiveSubclassBonuses().armorMul; // armadura/capa + Muralha do Escudo + Subclasse reduzem o dano
  if (isShieldWallActive()) {
    popNumber(V(player.x, groundY(player.x, player.z) + 2.2, player.z), '🛡️ BLOQUEADO!', '#fde047');
    sound.block?.(); shieldWallReturn(src);
  }
  recordRaidTank(n);
  if (getActiveHeroClass().id === 'warrior') stats.mp = Math.min(100, stats.mp + 10); // Guerreiro gera Fúria ao levar golpe
  stats.hp -= n; match.hurt += n; fightTaken(src, how, n); mHurt(); // item 21: levar dano zera a sequência de acertos
  styleBreak('hit'); stats.hurtT = .6; stats.lastHurt = performance.now(); S.shake = Math.max(S.shake, .6); sound.hurt();
  if (src?.pos) S.hurtFrom = Math.atan2(src.pos.x - player.x, src.pos.z - player.z);
  if (stats.hp <= 0) {
    if (S.duel) { stats.hp = 1; player.invuln = 3; duelRound(false); }
    else if (S.mode === 'duel') { stats.hp = 1; player.invuln = 3; duelPlayerDown(); }
    else if (tryCombatRevive()) { /* ressuscitado em combate na raide! */ }
    else gameOver();
  }
}
