// Interface: menus, grimório, cartas de melhoria, barra de magias, minimapa e desenhos sobre a tela.
// @imports-begin
import { tracking } from '../hand/tracking.js';
import { D, cycleDifficulty } from '../config.js';
import { RUNES, SPELL, castRoots, cd, dash, pressSpell, queued, releaseSpell, rune, selectHint, selectSpell, selected, style } from '../magic/spells.js';
import { BUFFS, buff } from '../world/extras.js';
import { enterPhotoMode, exitPhotoMode, requestPhoto } from './photo.js';
import { renderAchievements } from '../meta/achievements.js';
import { DEFAULT_KEYS, keyLabel, saveSettings, settings, spellKey } from '../core/settings.js';
import { dailyMods, dailyRecord } from '../meta/daily.js';
import { VOICE_HELP, setVoice, voice } from '../magic/voice.js';
import { copyDiag, toggleDiag } from './diag.js';
import { castDragonBreath, mount, mountUnlocked, toggleMount } from '../world/mount.js';
import { breathLabel, breathReady } from '../world/mountlogic.js';
import { BOSS_NAMES } from '../enemies/bosses.js';
import { weather } from '../core/weather.js';
import { BUILDS, buildUi, placeBuild } from '../world/towers.js';
import { cosItem, renderCosmetics } from '../meta/cosmetics.js';
import { worldPortalAt } from '../world/dungeon.js';
import { clip } from './clip.js';
import { toggleAR } from '../world/ar.js';
import { lang, toggleLang, tr } from './i18n.js';
import { chooseCoopMode, coop, diagnose, drawCoopName, hostRoom, joinRoom, peers, sendEmote, sendPing } from '../net/coop.js';
import { lvl, renderEvolutions } from '../meta/progress.js';
import { TALENT_MAX_LEVEL, levelForTalentLevel, talentCap, xpNeed } from '../meta/levels.js';
import { COLOR_MODES, applyAccess, showCaption } from './access.js';
import { KIND_NAME, fmtDur, match, topDmg, topSpell, waveEnd } from '../meta/matchstats.js';
import { ELEM_SYMBOL } from '../magic/elements.js';
import { isLocked } from '../meta/grimoire.js';
import { renderGear } from '../meta/gear.js';
import { renderQuests } from '../meta/quests.js';
import { deleteProfile, hasCalib, profileList, profileName, switchProfile } from '../magic/calib.js';
import { wakeApi } from '../net/rtc.js';
import { ALTS, altHow, altOf, supernovaLabelNow } from '../magic/alts.js';
import { mods } from '../state.js';
import { CUTCOL, impact } from '../fx/impact.js';
import { composer } from '../core/engine.js';
import { ancientMarks } from '../world/ancient.js';
import { startNgPlus } from '../meta/ngplus.js';
import { wfx } from '../core/weatherfx.js';
import { highlightCount, highlightsStop, shareHighlights } from './highlights.js';
import { awaken, furyLeftS, furyOn, masteryLvl } from '../magic/power.js';
import { leaveLandscape } from './orient.js';
import { renderCompass } from './compass.js';
import { freeplayText, packMarker } from '../world/freeplay.js';
import { toggleBigMap } from './bigmap.js';
import { campMarks } from '../world/camps.js';
import { pickDifficulty } from '../meta/chapterdiff.js';
import { requestMarks, wizHouse } from '../world/village2.js';
import { renderKeybinds } from './keybinds.js';
import { EMOTES } from '../net/quickchat.js';
import { aimState } from '../aim.js';
import { MAX_MUTATORS, MUTATORS } from '../enemies/mutators.js';
import { gestureVisible } from './gesture.js';
import { hideQuickbar } from './quickbar.js';
import { streakLabel } from '../magic/streak.js';
import { applyHotbar, openHotbarEditor } from './hotbar.js';
import { CLASSES, openWizard } from '../meta/wizard.js';
import { armTouchSlash, slashTouch } from './touch.js';
import { triggerPlunge } from '../magic/combat29.js';
import { startBossRush } from '../meta/meta29.js';
import { content31HudLines, openArenaTrialsModal, startDesertAct2 } from '../meta/content31.js';
import { openLoreCodex, showPrologue } from '../meta/lore32.js';
import { openWizardTowerModal } from '../world/grand35.js';
import { account, activeAccountLabel } from '../meta/account.js';
import { inSafeZone, targetDifficulty } from '../meta/mmo_core.js';
import { renderAttributesBlock } from '../meta/rpg_state.js';
import { getActiveRealm } from '../world/realms_mmo.js';
import { getKarmaStatus } from '../world/royal_guards.js';
import { getActiveHeroClass } from '../magic/class_skills.js';
import { leaveTo, openMmoLobby } from './mmo_lobby.js';
import { openClassSelectModal } from './class_select.js';
import { lockedTarget } from './target.js';
import { online } from '../online/state.js';
import { onlineOthers } from '../online/world.js';
import { craftSpots } from '../online/craft.js';
import { fxIcons } from '../enemies/status_calc.js';
import { closeFightCard, fightCard } from './fight_card.js';
import { mechShield } from '../enemies/boss_mechanics.js';
import { JOBS } from '../enemies/tactics_calc.js';
import { isMarked, mapMarks } from './marks.js';
import { huntView } from '../world/hunts.js';
import { trialLine } from '../meta/trials.js';
import { frostZone } from '../online/frost.js';
import { askHudEdit, openHudEdit } from './hud_edit.js';
import { riftSpot } from '../online/deeds.js';
import { poiseOf } from '../online/poise.js';
import { swampZone } from '../online/swamp.js';
import { skyZone } from '../online/sky_isles.js';
import { ISLES, SKY_BRIDGES, inSky } from '../world/sky_isles_calc.js';
import { drawInside, placeName } from '../online/inside.js';
import { freePlate, plateRank } from './hud_calc.js';
import { cued, drawDanger } from './danger.js';
import { tickCalmHud } from './calm_hud.js';
import { cartSpot } from '../online/field.js';
import { drawMenuHero } from './menu_hero.js';
import { openArsenal } from './arsenal.js';
import { HOLD_K, HOLD_S, PEAK, chargeFrac, chargeLevel, maxLevel } from '../magic/charge.js';
import { held } from '../magic/hold_cast.js';
import { closeWindow, topWindow } from './pc_keys.js';
import { V, view } from '../core/util.js';
import { startPerfReport } from './perf_report.js';
import { startBench } from './perf_bench.js';
import { KINS, guardDown, kinBadge } from '../online/kin_calc.js';
import { threatOf } from '../online/threat_calc.js';
import { riskRings } from '../online/risk.js';
import { groundY } from '../world/buildings.js';
import { numDodge } from '../online/feel_calc.js';
import { feelNow } from '../online/feel.js';
import { restLabel, restSpan } from '../online/rest_calc.js';
// @imports-end
import { MOBILE, LEVELS, level, cycleQuality, qAuto } from '../config.js';
import { S, player, stats } from '../state.js';
import { $, clamp, distXZ } from '../core/util.js';
import { camera } from '../core/engine.js';
import { SFX, setSound } from '../core/audio.js';
import { day } from '../core/daynight.js';
import { toScreen } from '../aim.js';
import { SPELLS, cdFrac, costOf, forced, castMeteor, castWave, castQuake, castTornado, castBlink, slashArmed, beginCharge, releaseCharge, cancelCharge, spellCharge } from '../magic/spells.js';
import { bladeState, strokeWidthK } from '../magic/cutline.js';
import { aimPoint, assist } from '../aim.js';
import { enemies, orbs } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { colors, G, G1, heights } from '../world/terrain.js';
import { HALF, SIZE, LAKE, RIVERS, ROAD_SEGS } from '../world/mapdata.js';
import { touch, cursorPos, jumpTouch, doJump } from '../player.js';
import { TALENTS, meta, buy, level as tLevel } from '../meta/talents.js';
import { MISSIONS, mission } from '../meta/missions.js';
import { rankIn, submitScore, savedName, topScores, topWeekly } from '../meta/leaderboard.js';
import { COMBOS } from '../magic/spells.js';
import { vibrationOn, setVibration } from './feedback.js';

const fx = $('fx'), g2d = fx.getContext('2d');
const NAMES = { pinch: '🤏 Pinça', fist: '✊ Meteoro', open: '✋ Pronto (empurre, bata ou varra)', bolt: '✌️ Tempestade', point: '☝️ Andando', thumb: '👍 Escudo', horns: '🤘 Nevasca', three: '✨ Teleporte', shaka: '🤙 Raízes', none: '✨' };
let bannerT = 0;
let breathBtn = null, plungeBtn = null; // botões de ação (sopro montado / ataque aéreo no ar)
let jumpBtn = null; // botão de pulo (só no celular: segurar plana com o manto)
// a bússola ocupa só o vão livre entre a placa do herói e os botões (ou o mapa); sem vão, some
function fitCompass() { const el = $('compass'), box = id => { const r = $(id)?.getBoundingClientRect(); return r && r.width && r.top < 46 ? r : null; }, u = box('unitframe'); if (!u) { el.style.cssText = ''; return; } let l = u.right + 8, r = view.w - 8; for (const id of ['quickbar', 'map']) { const b = box(id); if (b && b.left > l - 8) r = Math.min(r, b.left - 8); } const w = Math.min(420, r - l); el.style.visibility = w < 96 ? 'hidden' : ''; el.style.width = w + 'px'; el.style.left = (l + r) / 2 + 'px'; }
let compassT = 0; // bússola (item 20): ~4 atualizações por segundo, não a cada quadro
const nums = []; // números de dano flutuando

// ---------- tela de carregamento e menus ----------
export function setProgress(p, text) { $('loadbar').style.width = Math.round(p * 100) + '%'; if (text !== undefined) $('status').textContent = text && p < 1 ? `${text} ${Math.round(p * 100)}%` : text; }
export function initMenus(actions) {
  if (!MOBILE) document.body.classList.add('desktop');
  $('quality').textContent = qAuto ? `Gráficos: Automático (${LEVELS[level]})` : `Gráficos: ${LEVELS[level]}`;
  $('quality').onclick = cycleQuality;
  const snd = () => $('sound').textContent = SFX.on ? '🔊 Som' : '🔇 Mudo';
  snd(); $('sound').onclick = () => { setSound(!SFX.on); snd(); };
  const dc = () => $('daycycle').textContent = S.dayCycle ? '🌗 Dia e noite' : '☀️ Sempre dia';
  dc(); $('daycycle').onclick = () => { S.dayCycle = !S.dayCycle; dc(); };
  $('battle').onclick = () => openMutators(false); // antes da batalha: 1–3 mutadores opcionais
  $('arena').onclick = () => actions.arena();
  $('duelai').onclick = () => actions.duel(); // duelo contra o computador (world/duel.js)
  if ($('playmmo')) $('playmmo').onclick = () => leaveTo(account.token ? 'roster' : 'login');
  $('survival').onclick = () => actions.survival();
  $('gearbtn').onclick = () => { renderGear(); $('gearov').hidden = false; };
  $('wizbtn').onclick = () => openWizard(); // classe e visual (meta/wizard.js)
  for (const [id, step] of [['lobbybtn', 'roster'], ['swapaccm', 'login']]) if ($(id)) $(id).onclick = () => leaveTo(step);
  if ($('arsenalbtn')) $('arsenalbtn').onclick = () => openArsenal(); if ($('accbadge')) $('accbadge').onclick = () => leaveTo('login');
  if ($('classbtn')) $('classbtn').onclick = () => openClassSelectModal();
  $('questbtn').onclick = () => { renderQuests(); $('questov').hidden = false; };
  $('book').onclick = () => $('grimoire').hidden = false;
  $('story').onclick = () => { const open = () => { renderStory(actions); $('storyov').hidden = false; }; if (!meta.seenPrologue) showPrologue(open); else open(); };
  $('talents').onclick = () => { renderTalents(); $('talentsov').hidden = false; };
  $('board').onclick = () => { renderBoard('boardlist'); $('boardov').hidden = false; };
  $('tutbtn').onclick = () => actions.tutorial();
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { b.closest('.overlay').hidden = true; });
  const vb = () => $('vibbtn').textContent = vibrationOn() ? '📳 Vibração: sim' : '📴 Vibração: não';
  vb(); $('vibbtn').onclick = () => { setVibration(!vibrationOn()); vb(); };
  const cb = () => $('cambtn').textContent = S.camPref ? '📷 Câmera visível' : '📷 Câmera escondida';
  cb(); $('cambtn').onclick = () => { S.camPref = !S.camPref; cb(); };
  $('recal').onclick = () => { togglePause(); actions.tutorial(true); };
  const showDif = () => { const d = D(); $('difbtn').textContent = `${tr('Dificuldade')}: ${d.icon} ${tr(d.name)}`; };
  showDif(); $('difbtn').onclick = () => { cycleDifficulty(); showDif(); };
  $('endclips').onclick = shareHighlights;
  $('map').onclick = () => toggleBigMap(); // tocar no minimapa abre o mapa grande
  $('map').style.pointerEvents = 'auto'; $('map').style.cursor = 'pointer';
  $('setadv').onchange = e => { settings.visual = e.target.checked ? 'aventura' : 'realista'; saveSettings(); };
  if ($('setpostfx')) $('setpostfx').onchange = e => { settings.postfx = e.target.value; saveSettings(); };
  if ($('setfeel')) $('setfeel').onchange = e => { settings.feel = e.target.value; saveSettings(); }; // v173: pausa de impacto e tranco da câmera (online/feel.js)
  $('endmenu').onclick = () => { $('endov').hidden = true; actions.home(); };
  updateCrystals();
  $('closebook').onclick = () => $('grimoire').hidden = true;
  $('pausebtn').onclick = togglePause; $('hudeditbtn').onclick = openHudEdit; $('spellbarbtn').onclick = openHotbarEditor;
  $('sethud').onclick = () => { if (askHudEdit()) $('setov').hidden = true; else $('sethud').textContent = '✅ Vai abrir quando você entrar no jogo'; };
  $('photobtn').onclick = e => { e.stopPropagation(); enterPhotoMode(); }; // modo foto (item 22): a foto limpa sai de dentro dele
  $('phototake').onclick = e => { e.stopPropagation(); requestPhoto(); };
  $('photoexit').onclick = e => { e.stopPropagation(); exitPhotoMode(); };
  $('mountbtn').onclick = e => { e.stopPropagation(); toggleMount(); };
  // v29: sopro de fogo sai de cima do botão de pousar (#mountbtn) e fica alinhado à esquerda do pulo
  breathBtn = document.createElement('button'); breathBtn.id = 'breathbtn'; breathBtn.title = 'Sopro de fogo (U)'; breathBtn.textContent = '🔥';
  breathBtn.style.cssText = 'position:fixed;right:160px;bottom:96px;width:58px;height:58px;padding:0;border-radius:50%;background:#7c2d12cc;font-size:26px;box-shadow:0 0 0 2px #fdba7466;z-index:12;display:none';
  breathBtn.onclick = e => { e.stopPropagation(); castDragonBreath(); };
  document.body.appendChild(breathBtn);
  // v29: ataque aéreo (só aparece no ar a pé — nunca sobrepõe o sopro nem o botão de pousar)
  plungeBtn = document.createElement('button'); plungeBtn.id = 'plungebtn'; plungeBtn.title = 'Ataque aéreo'; plungeBtn.textContent = '💥';
  plungeBtn.style.cssText = 'position:fixed;right:160px;bottom:96px;width:58px;height:58px;padding:0;border-radius:50%;background:#7e22cecc;font-size:26px;box-shadow:0 0 0 2px #e9d5ff88;z-index:12;display:none';
  plungeBtn.onclick = e => { e.stopPropagation(); triggerPlunge(); };
  document.body.appendChild(plungeBtn);
  jumpBtn = document.createElement('button'); jumpBtn.id = 'jumpbtn'; jumpBtn.title = 'Pular (Espaço)'; jumpBtn.textContent = '⬆️';
  jumpBtn.style.cssText = 'position:fixed;right:88px;bottom:96px;width:58px;height:58px;padding:0;border-radius:50%;background:#1c1645cc;font-size:26px;box-shadow:0 0 0 2px #a5b4fc66;z-index:12;display:none';
  jumpBtn.onpointerdown = e => { e.stopPropagation(); jumpTouch.held = true; doJump(); };
  jumpBtn.onpointerup = jumpBtn.onpointerleave = () => { jumpTouch.held = false; };
  document.body.appendChild(jumpBtn);
  $('dashbtn').onclick = e => { e.stopPropagation(); dash(); };
  $('clipbtn').onclick = e => { e.stopPropagation(); if (!clip.rec) clip.want = true; };
  $('arbtn').onclick = () => { togglePause(); toggleAR(); };
  $('settouch').onchange = e => { settings.touch = e.target.checked; saveSettings(); };
  $('settele').onchange = e => { settings.telemetry = e.target.checked; saveSettings(); };
  $('buildbtn').onclick = e => { e.stopPropagation(); buildUi.open = !buildUi.open; $('buildbar').hidden = !buildUi.open; };
  $('buildbar').innerHTML = Object.entries(BUILDS).map(([k, b]) => `<button data-b="${k}">${b.icon}<small>${b.name} · ${b.cost}</small></button>`).join('');
  for (const b of $('buildbar').querySelectorAll('button')) b.onclick = e => { e.stopPropagation(); placeBuild(b.dataset.b); };
  $('dungeonbtn').onclick = () => actions.dungeon();
  $('endlessbtn').onclick = () => actions.endless();
  $('bossrushbtn').onclick = () => { actions.start('mmorpg'); setTimeout(() => startBossRush(), 250); };
  if ($('trialbtn')) $('trialbtn').onclick = () => openArenaTrialsModal(() => actions.start('battle'));
  if ($('act2btn')) $('act2btn').onclick = () => { actions.start('mmorpg'); setTimeout(() => startDesertAct2(), 250); };
  if ($('lorebtn')) $('lorebtn').onclick = () => openLoreCodex();
  if ($('towerbtn')) $('towerbtn').onclick = () => openWizardTowerModal();
  $('mutstart').onclick = () => { $('mutov').hidden = true; const list = [...document.querySelectorAll('#mutlist .mut.on')].map(b => b.dataset.m); if (mutCoop) chooseCoopMode('battle', list); else actions.start('battle', list); };
  $('coopbtn').onclick = () => { $('coopov').hidden = false; wakeApi(); }; // já acorda o servidor enquanto a pessoa digita o código
  $('evobtn').onclick = () => { renderEvolutions(); $('evoov').hidden = false; };
  const showColor = () => { $('colorbtn').textContent = `🎨 Cores: ${{ normal: 'normal', protan: 'protanopia (vermelho)', deutan: 'deuteranopia (verde)', tritan: 'tritanopia (azul)' }[settings.color || 'normal']}`; };
  showColor(); $('colorbtn').onclick = () => { const i = COLOR_MODES.indexOf(settings.color || 'normal'); settings.color = COLOR_MODES[(i + 1) % COLOR_MODES.length]; saveSettings(); applyAccess(); showColor(); };
  for (const [id, key] of [['setcap', 'captions'], ['setcalm', 'calm'], ['setbig', 'bigText'], ['sethc', 'highContrast'], ['setinverty', 'invertY'], ['setaimhelp', 'aimHelp'], ['sethudcalm', 'hudCalm'], ['settorch', 'torches'], ['setnpcvoice', 'npcVoice'], ['setnocam', 'noCam'], ['setclips', 'autoClips']]) $(id).onchange = e => { settings[key] = e.target.checked; saveSettings(); applyAccess(); };
  $('coophost').onclick = () => hostRoom();
  $('coopdiagbtn').onclick = () => diagnose();
  $('coopdiagcopy').onclick = () => { navigator.clipboard?.writeText($('coopdiag').textContent).then(() => banner('📋 Diagnóstico copiado', 1.5)); };
  $('cooptkey').value = localStorage.getItem('reino-turnkey') || '';
  $('cooptkey').onchange = e => { try { localStorage.setItem('reino-turnkey', e.target.value.trim()); } catch { /* ignora */ } banner('🔑 Chave TURN salva (vale na próxima conexão)', 2); };
  $('coopjoin').onclick = () => joinRoom($('coopinput').value);
  $('coopplay').onclick = () => coop.on ? chooseCoopMode('free') : ($('coopov').hidden = true, actions.start('mmorpg'));
  $('coopbattle').onclick = () => { if (coop.on) openMutators(true); else chooseCoopMode('battle'); }; // com sala: escolhe mutadores antes
  $('coopduel').onclick = () => chooseCoopMode('duel');
  // comunicação rápida no coop: ping no mundo + emotes (só aparece com coop.on)
  $('pingbtn').onclick = e => { e.stopPropagation(); sendPing(); };
  $('emotebtn').onclick = e => { e.stopPropagation(); $('emotes').hidden = !$('emotes').hidden; };
  $('emotes').innerHTML = EMOTES.map((m, i) => `<button data-e="${i}" title="${m.label}">${m.icon}</button>`).join('');
  for (const b of $('emotes').querySelectorAll('button')) b.onclick = e => { e.stopPropagation(); sendEmote(+b.dataset.e); $('emotes').hidden = true; };
  $('cosbtn').onclick = () => { renderCosmetics(); $('cosov').hidden = false; };
  $('dailybtn').onclick = () => { renderDaily(); $('dailyov').hidden = false; };
  $('dailyplay').onclick = () => { $('dailyov').hidden = true; actions.daily(); };
  $('achbtn').onclick = () => { renderAchievements(); $('achov').hidden = false; };
  $('setbtn').onclick = () => { syncSettings(); renderKeybinds(); $('setov').hidden = false; };
  // perfis de calibração (cada pessoa da casa com as próprias medidas da mão)
  const profUI = () => { $('setprof').innerHTML = profileList().map(n => `<option ${n === profileName() ? 'selected' : ''}>${esc(n)}</option>`).join(''); };
  $('setprof').onchange = e => { switchProfile(e.target.value); profUI(); banner(hasCalib() ? `👤 ${profileName()}: calibração carregada` : `👤 ${profileName()}: faça o tutorial para calibrar`, 2.5); };
  $('profnew').onclick = () => { const n = prompt('Nome do novo perfil (ex.: Ana)'); if (n && switchProfile(n)) { profUI(); banner(`👤 Perfil ${profileName()} criado — faça o tutorial para calibrar`, 3); } };
  $('profdel').onclick = () => { // apaga o perfil atual e passa para outro
    const cur = profileName(), others = profileList().filter(n => n !== cur);
    if (!others.length) return banner('Crie outro perfil antes de apagar este', 2);
    if (!confirm(`Apagar o perfil ${cur}?`)) return;
    switchProfile(others[0]); deleteProfile(cur); profUI(); banner(`🗑️ Perfil ${cur} apagado · agora: ${profileName()}`, 2.5);
  };
  profUI();
  for (const [id, key] of [['setmusic', 'music'], ['setsfx', 'sfx'], ['setsens', 'sens'], ['setmouse', 'mouseSens'], ['setgesture', 'gestureSens']]) $(id).oninput = e => { settings[key] = +e.target.value; saveSettings(); setSound(SFX.on); syncSettings(); };
  for (const [id, key] of [['setuiscale', 'uiScale'], ['settouchsize', 'touchScale']]) $(id).oninput = e => { settings[key] = +e.target.value; saveSettings(); applyAccess(); syncSettings(); };
  for (const [id, key] of [['setleft', 'left'], ['setfps', 'fps'], ['setall', 'allSpells'], ['setmblur', 'motionBlur']]) $(id).onchange = e => { settings[key] = e.target.checked; saveSettings(); };
  $('setfpcap').onchange = e => { settings.fpsCap = e.target.checked ? 30 : 0; saveSettings(); };
  $('setvoice').onchange = e => { settings.voice = e.target.checked && setVoice(true); if (!e.target.checked) setVoice(false); saveSettings(); };
  $('setvoicerow').hidden = !voice.supported;
  $('langbtn').onclick = toggleLang;
  $('setdiag').onclick = () => { $('setov').hidden = true; toggleDiag(true); };
  $('diagclose').onclick = () => toggleDiag(false);
  $('diagcopy').onclick = copyDiag;
  addEventListener('keydown', e => { if (e.code === 'F2') toggleDiag(); });
  $('resume').onclick = togglePause;
  $('benchbtn').onclick = () => { if (S.paused) togglePause(); startBench(); };
  $('perfbtn').onclick = () => { if (S.paused) togglePause(); startPerfReport(); };
  $('photopause').onclick = () => { if (S.paused) togglePause(); enterPhotoMode(); }; // modo foto a partir da pausa (M21): despausa e entra no modo foto
  $('quit').onclick = () => { if (S.paused) togglePause(); actions.home(); };
  // grimório: lista de magias com o gesto de cada uma
  $('spelllist').innerHTML = Object.values(RUNES).map(r => `<div class="card rune"><b>${r.icon} Runa: ${r.name}</b><span>${r.how}</span><small>Mana ${r.cost}</small></div>`).join('') +
    `<div class="card two"><b>👏 Duas mãos: Explosão arcana</b><span>Bata palmas com as duas mãos abertas: explosão em volta de você.</span><small>Mana 45</small></div><div class="card two"><b>🌊 Duas mãos: Maremoto</b><span>Empurre as duas mãos abertas para a câmera ao mesmo tempo: uma onda gigante varre tudo à frente.</span><small>Mana 50</small></div>` +
    (voice.supported ? `<div class="card"><b>🎤 Comandos de voz</b><span>${VOICE_HELP}</span><small>Ligue em Configurações</small></div>` : '') +
    COMBOS.map(c => `<div class="card combo"><b>${c.icon} Combo: ${c.name}</b><span>${c.how}</span></div>`).join('') +
    '<div class="card combo"><b>🌫️ Combo: Névoa cegante</b><span>Lance fogo (meteoro, brasas ou fênix) na Parede de gelo: vira névoa e os inimigos dentro erram os golpes.</span></div>' +
    '<div class="card combo"><b>💫 Combo: Supernova</b><span>Lance um meteoro dentro da Singularidade: explosão de 45 m com 6× de dano — o maior ataque do jogo. Só 1 vez a cada 2 minutos (o HUD mostra a recarga).</span></div>' +
    Object.keys(ALTS).map(id => { const a = ALTS[id], h = altHow(id); return `<div class="card alt"><b>${a.icon} Variante: ${a.name}</b><span>${h.gesture} — mesmo gesto de ${h.base.icon} ${h.base.name}. ${h.effect}</span><small>Ative no 📖 Grimório · teclado: ${h.key}</small></div>`; }).join('') + SPELLS.map(s => `<div class="card"><b>${s.icon} ${s.name}</b><span>${s.how}</span><small>Mana ${s.cost}${s.hold ? '/s' : ''} · teclado: ${s.id in DEFAULT_KEYS ? keyLabel(spellKey(s.id)) : s.key}</small></div>`).join('') +
    '<div class="card"><b>☝️ Andar</b><span>Só o indicador levantado anda para frente; mova a mão para os lados para virar.</span><small>teclado: WASD</small></div>';
  // barra de magias: tocar/clicar no ícone lança a magia na hora (e a deixa selecionada);
  // o Corte e a Telecinese são de traço: a barra só os arma (o lançamento é no arraste)
  $('spells').innerHTML = SPELLS.map(s => { const kh = s.id in DEFAULT_KEYS ? keyLabel(spellKey(s.id)) : (s.key.match(/\d|R/) || [''])[0]; return `<div class="sp" id="sp-${s.id}" title="${s.name}">${s.icon}<b></b><small></small>${kh ? `<i>${kh}</i>` : ''}</div>`; }).join('');
  for (const s of SPELLS) {
    const el = $('sp-' + s.id);
    el.onpointerdown = e => {
      e.stopPropagation(); if (!S.playing || S.paused) return;
      // instantânea: segurar o ícone carrega, soltar lança (mais forte se segurou);
      // no celular, tocar em Corte arma o risco na tela (risque onde quiser e pronto).
      if (s.id === 'slash' && (e.pointerType !== 'mouse' || MOBILE)) {
        const next = !slashTouch.armed;
        selectSpell('slash'); armTouchSlash(next);
        banner(next ? '✂️ Modo Corte ligado: risque na tela para cortar!' : '✂️ Modo Corte desligado', 2.2);
        return;
      }
      if (s.hold || s.id === 'storm' || s.id === 'horizon' || s.id === 'slash' || s.id === 'grab') { if (!pressSpell(s.id)) banner(s.id === 'slash' ? selectHint('slash') : 'Telecinese: pinça parada sobre o alvo', 2.5); return; }
      beginCharge(s.id);
    };
    el.onpointerup = () => { if (spellCharge.state.id === s.id) releaseCharge(s.id); else releaseSpell(s.id); };
    el.onpointerleave = () => { if (spellCharge.state.id === s.id) cancelCharge(); else releaseSpell(s.id); };
  }
  applyHotbar(); // barra personalizável (ui/hotbar.js): esconde/reordena/move para a 2ª barra
}
export function updateCrystals() { $('talents').textContent = `🌳 Talentos (💎 ${meta.crystals})`; }
// ---------- telas: história, talentos, placar, fim de partida ----------
function renderStory(actions) {
  const ng = meta.story >= 15 ? `<button class="perk mission" id="ngplus"><i>🔁</i><b>Nova Jornada+ ${meta.ng + 1}</b><span>Recomeça a história com inimigos +${50 * (meta.ng + 1)}% de vida e +${25 * (meta.ng + 1)}% de dano, mais elites e prêmios ×${1 + .5 * (meta.ng + 1)}. Talentos, itens e magias continuam seus.</span><small>Você venceu o Titã${meta.ng ? ` na Jornada+ ${meta.ng}` : ''}</small></button>` : '';
  $('storylist').innerHTML = ng + MISSIONS.map(m => {
    const locked = m.id > meta.story + 1, done = m.id <= meta.story;
    return `<button class="perk mission${locked ? ' locked' : ''}" data-id="${m.id}" ${locked ? 'disabled' : ''}><i>${done ? '✅' : locked ? '🔒' : '▶'}</i><b>${m.icon} ${m.id}. ${m.name}</b><span>${m.desc}</span><small>Prêmio: 💎 ${m.reward}</small></button>`;
  }).join('');
  [...$('storylist').children].forEach(b => { if (b.id !== 'ngplus') b.onclick = () => { const m = MISSIONS.find(x => x.id === +b.dataset.id); pickDifficulty(m, () => { $('storyov').hidden = true; actions.mission(m.id); }); }; }); // escolhe a dificuldade antes
  const ngb = $('ngplus'); if (ngb) ngb.onclick = () => { startNgPlus(); renderStory(actions); };
}
function renderTalents() {
  renderAttributesBlock('attrpanel');
  // Parte B, item 1: status se compram com pontos de status (1 por nível de jogador),
  // com teto por nível — 5 pontinhos por status, até o máximo de 5.
  const lv = meta.lvl?.level ?? 1, sp = meta.lvl?.statPoints ?? 0, cap = talentCap(lv);
  $('crystals').textContent = `⭐ Nível ${lv} · ${sp} ponto(s) de status · 💎 ${meta.crystals} cristais · ganhe jogando (1 a cada 120 pontos) e completando missões`;
  $('talentlist').innerHTML = TALENTS.map(t => {
    const l = tLevel(t.id), max = l >= TALENT_MAX_LEVEL, locked = !max && l >= cap;
    const btn = max ? 'Máximo' : locked ? `🔒 nível ${levelForTalentLevel(l + 1)}` : 'Comprar · ⭐ 1 ponto';
    return `<div class="card talent"><b>${t.icon} ${t.name} <small>${'●'.repeat(l)}${'○'.repeat(TALENT_MAX_LEVEL - l)}</small></b><span>${t.desc}</span>
      <button class="alt" data-id="${t.id}" ${max || locked || sp < 1 ? 'disabled' : ''}>${btn}</button></div>`;
  }).join('');
  $('talentlist').querySelectorAll('button').forEach(b => b.onclick = () => { if (buy(b.dataset.id)) { renderTalents(); updateCrystals(); } });
}
let boardCls = null; // v27: filtro por classe do mago (null = todas)
let boardPeriod = 'all'; // 'all' | 'week' — o filtro vale para o placar do menu e o do fim de partida
async function renderBoard(el) {
  $(el).innerHTML = '<p class="small">Carregando...</p>';
  const me = savedName();
  const res = boardPeriod === 'week' ? await topWeekly('battle', new Date(), boardCls) : await topScores('battle', boardCls);
  const list = res.list;
  const pos = boardPeriod === 'week'
    ? (res.mine ? `⭐ Sua posição: #${res.mine.rank} · ${res.mine.score} pts esta semana` : res.has ? 'Sua posição: fora do top 50' : 'Você ainda não pontuou esta semana')
    : ((r => r ? `⭐ Sua posição: #${r} · ${list[r - 1].score} pts` : 'Sua posição: fora do top 10')(rankIn(list, me)));
  $(el).innerHTML = `<div class="row"><button class="alt" data-p="all" ${boardPeriod === 'all' ? 'disabled' : ''}>Geral</button><button class="alt" data-p="week" ${boardPeriod === 'week' ? 'disabled' : ''}>📅 Semana</button></div>`
    + `<div class="row">${[[null, 'Todas'], ...Object.entries(CLASSES).map(([id, c]) => [id, c.icon])].map(([id, t]) => `<button class="alt" data-c="${id || ''}" ${boardCls === id ? 'disabled' : ''}>${t}</button>`).join('')}</div>`
    + `<p class="small">${res.online ? '🌐 Placar online' : '📱 Placar deste aparelho'}</p><p class="small">${pos}</p>` + (list.length
      ? `<ol class="board">${list.map(e => `<li class="${e.name === me ? 'me' : ''}"><b>${CLASSES[e.class ?? e.cls]?.icon || ''} ${esc(e.name)}</b><span>${+e.score || 0} pts · onda ${+e.wave || 0}</span></li>`).join('')}</ol>` : '<p class="small">Ainda sem recordes. Jogue o modo batalha!</p>');
  $(el).querySelectorAll('[data-p]').forEach(b => b.onclick = () => { boardPeriod = b.dataset.p; renderBoard(el); });
  $(el).querySelectorAll('[data-c]').forEach(b => b.onclick = () => { boardCls = b.dataset.c || null; renderBoard(el); });
}
export function showEnd({ fight = null, title, text, score, wave, mode, duration, crystals, canSave, next }) {
  { // história contínua: botão do próximo capítulo, com contagem que começa sozinha na vitória
    let nb = $('endnext'); if (!nb) { nb = document.createElement('button'); nb.id = 'endnext'; nb.className = 'nextch'; $('endstats').after(nb); }
    clearInterval(nb.timer); nb.hidden = !next;
    if (next) {
      let n = 8; const go = () => { clearInterval(nb.timer); $('endov').hidden = true; next.go(); };
      const draw = () => { nb.textContent = next.label + (next.auto ? ` (${n}s)` : ''); };
      draw(); nb.onclick = go;
      if (next.auto) nb.timer = setInterval(() => { if ($('endov').hidden) { clearInterval(nb.timer); return; } if (--n <= 0) go(); else draw(); }, 1000);
    }
  }
  highlightsStop(); $('endclips').hidden = true;
  exitPhotoMode(); // fim de partida fecha o modo foto, se estava aberto
  waveEnd(performance.now()); // item 21: fecha a última onda (se havia uma aberta)
  { // relatório da partida (item 21): dano por magia, tempo por onda, maior sequência de acertos
    let rep = $('endreport'); if (!rep) { rep = document.createElement('div'); rep.id = 'endreport'; $('endstats').after(rep); }
    const dmg = topDmg(3), waves = match.waveTimes, streak = match.maxHitStreak;
    const dmgHtml = dmg.length ? '<b>Dano por magia</b><span>' + dmg.map(d => '<span>' + (ELEM_SYMBOL[d.kind] || '') + ' ' + (KIND_NAME[d.kind] || d.kind) + '</span> · ' + Math.round(d.dmg)).join(' · ') + '</span>' : ''; // nome e número em nós separados: o tradutor ao vivo traduz o nome
    const waveHtml = waves.length ? `<b>Tempo por onda</b><span>${waves.map((s, i) => `Onda ${i + 1} · ${fmtDur(s)}`).join(' · ')}</span>` : '';
    const streakHtml = streak > 1 ? `<b>Maior sequência de acertos</b><span>🎯 ${streak} acertos seguidos</span>` : '';
    rep.innerHTML = [dmgHtml, waveHtml, streakHtml].filter(Boolean).join('');
    rep.hidden = !rep.innerHTML || mode === 'mmorpg'; $('endstats').hidden = mode === 'mmorpg' && !!fight; // no mundo aberto o resumo da luta já diz tudo
  }
  { // nota da partida: inimigos por minuto e maior combo (só em partidas de verdade, com 1 min ou mais)
    const min = Math.max(1, (duration || 60) / 60), kpm = match.kills / min, c = match.maxCombo || 0;
    const r = kpm >= 14 && c >= 12 ? 'S' : kpm >= 9 && c >= 7 ? 'A' : kpm >= 4 ? 'B' : 'C';
    let st = $('endrank'); if (!st) { st = document.createElement('div'); st.id = 'endrank'; $('endtitle').before(st); }
    st.className = 'rank r' + r; st.textContent = r; st.hidden = !match.kills;
    st.style.animation = 'none'; void st.offsetWidth; st.style.animation = '';
  }
  setTimeout(() => { const n = highlightCount(); $('endclips').hidden = !n; $('endclips').textContent = `🎬 Melhores momentos (${n})`; }, 500); // o último trecho fecha um instante depois
  { let fb = $('endfight'); if (!fb) { fb = document.createElement('div'); fb.id = 'endfight'; $('endstats').before(fb); } fb.replaceChildren(...(fight ? [fightCard(fight)] : [])); fb.hidden = !fight; closeFightCard(); } // resumo da luta (ui/fight_card.js)
  $('endtitle').textContent = title; $('endtext').textContent = text;
  $('endcrystals').textContent = crystals ? `+ 💎 ${crystals} cristais` : '';
  { // resumo da partida
    const top = topSpell(), m = match, cell = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
    const rec = m.prevBest && score != null ? (score > m.prevBest ? `🏆 Novo recorde! (antes: ${m.prevBest})` : `Recorde: ${m.prevBest} · faltaram ${m.prevBest - score}`) : '';
    $('endstats').innerHTML = cell(m.kills, 'inimigos') + cell(Math.round(m.dmg), 'dano causado') + cell(`x${m.maxCombo}`, 'maior combo')
      + cell(`×${+m.maxStyle.toFixed(2)}`, 'maior estilo') + cell(top ? `${(SPELL[top.id] || ALTS[top.id])?.icon || ''} ${top.n}` : '—', 'magia favorita') + cell(Math.round(m.hurt), 'dano sofrido')
      + (rec ? `<div class="rec">${rec}</div>` : '');
  }
  $('endsave').classList.toggle('hide', !canSave);
  $('endname').value = savedName();
  $('endsavebtn').disabled = false;
  $('endsavebtn').onclick = async () => {
    $('endsavebtn').disabled = true;
    const r = await submitScore({ name: $('endname').value, score, wave, mode, duration });
    $('endsavebtn').textContent = r.online ? `Salvo online! (posição ${r.rank ?? '?'})` : 'Salvo neste aparelho';
    renderBoard('endboard');
  };
  $('endsavebtn').textContent = 'Salvar no placar';
  $('endboard').innerHTML = '';
  if (canSave) renderBoard('endboard');
  $('endov').hidden = false; $('hudwrap').classList.add('hide'); hideQuickbar(); $('banner').style.opacity = 0; // HUD de partida não vaza para a tela de fim
  updateCrystals();
}
export function showMenu(title, result) {
  $('title').textContent = title; $('result').textContent = result || '';
  $('menu').hidden = false; drawMenuHero(); $('hudwrap').classList.add('hide'); hideQuickbar(); $('banner').style.opacity = 0; // HUD de partida não vaza para o menu (a quickbar vive no body, fora do #hudwrap)
}
export function hideMenu(mode) {
  $('menu').hidden = $('pause').hidden = true; $('hudwrap').classList.remove('hide');
  $('bars').classList.remove('hide'); // vida e mana aparecem em todos os modos
}
export const pauseHooks = [];
export function togglePause() {
  if (!S.playing) return;
  if (perkPick) return; // carta de melhoria aberta: a pausa é dela — Esc/botão não podem pausar nem despausar por aqui (Q-102)
  if (S.paused && !$('pause').hidden && topWindow()?.id !== 'pause' && closeWindow()) return; // uma janela aberta por cima do menu: fecha só ela
  S.paused = !S.paused; $('pause').hidden = !S.paused;
  if (S.paused) pauseHooks.forEach(f => f()); // ex.: rótulo do botão da câmera (main.js)
  if (!S.paused && !MOBILE) { try { $('world').requestPointerLock()?.catch?.(() => { /* sem clique de verdade: trava no próximo clique */ }); } catch { /* sem suporte */ } } // o clique em Continuar já trava o mouse de novo
}
let quitAction = null;
export const onGameOver = fn => quitAction = fn;
export function gameOver() { S.playing = false; quitAction?.(); }
// com uma janela aberta o aviso entra numa faixa DENTRO dela, abaixo do título: nada tapado
function panelNote(body, text, t) { let n = body.parentElement.querySelector('.on-note'); if (!n) { n = document.createElement('div'); n.className = 'on-note'; n.setAttribute('role', 'status'); body.before(n); } n.textContent = text; clearTimeout(n.__t); n.__t = setTimeout(() => n.remove(), t * 1000); }
export function banner(text, t = 2.5) { if (S.hush) return; const box = document.querySelector('.on-ov .on-box .on-body'); if (box) { panelNote(box, text, t); return; } $('banner').textContent = text; $('banner').style.opacity = 1; document.body.classList.add('bannering'); bannerT = t; }
// v173: número de golpe com tamanho próprio (online/feel.js). Devolve a entrada: golpes seguidos no mesmo alvo ATUALIZAM este número em vez de criar outro.
export function popDmg(x, y, z, value, color, size = 1) { if (nums.length >= 40) return null; const n = { p: V(x, y, z), value, color, t: 1, size, dodge: true }; nums.push(n); return n; }
const _hb = { l: 0, r: 0, t: 0, b: 0 }, _hv = V();
// a caixa do herói na tela (terceira pessoa): número de golpe que cairia em cima dele sobe para cima da cabeça
function heroBox() { const gy = groundY(player.x, player.z) + (player.jump || 0); _hv.set(player.x, gy + 2.05, player.z).project(camera); if (_hv.z > 1 || _hv.z < -1) return null; const hx = (_hv.x + 1) / 2 * view.w, hy = (1 - _hv.y) / 2 * view.h; _hv.set(player.x, gy, player.z).project(camera); const fy = (1 - _hv.y) / 2 * view.h, w = (fy - hy) * .3; if (!(fy - hy > 24)) return null; _hb.l = hx - w; _hb.r = hx + w; _hb.t = hy; _hb.b = fy; return _hb; }
export function popNumber(p, value, color) { if (nums.length < 40) nums.push({ p: p.clone(), value: typeof value === 'string' ? tr(value) : Math.round(value * 10) / 10, color, t: 1 }); } // desenhado no canvas: o tradutor da página não enxerga, então traduz aqui

// ---------- cartas de melhoria ----------
let perkPick = null, perkCards = [], perkHold = { g: null, t: 0 };
export function showPerks(cards, onPick) {
  perkCards = cards; perkPick = onPick;
  $('perkcards').innerHTML = cards.map((c, i) => `<button class="perk" data-i="${i}"><i>${i + 1}</i><b>${c.icon} ${c.name}</b><span>${c.desc}</span></button>`).join('');
  [...$('perkcards').children].forEach(b => b.onclick = () => choosePerk(+b.dataset.i));
  $('perks').hidden = false;
  // Q-102: a escolha pausa o jogo DE VERDADE (S.paused congela magias, inimigos,
  // movimento e câmera no loop principal) — antes só parava o spawn de ondas e as
  // teclas 1-3 lançavam magia por baixo. O ponteiro destrava sozinho (updatePlayer
  // solta o lock quando pausado), então as cartas ficam clicáveis com o mouse.
  S.paused = true;
}
function choosePerk(i) {
  if (!perkPick || !perkCards[i]) return; const f = perkPick; perkPick = null; $('perks').hidden = true;
  S.paused = false; // a escolha acabou: o jogo volta
  if (!MOBILE) { try { $('world').requestPointerLock()?.catch?.(() => { /* trava no próximo clique */ }); } catch { /* sem suporte */ } } // o clique/tecla da escolha é o gesto do jogador: o mouse trava de novo
  f(perkCards[i]);
}
// ---------- mutadores de batalha (item 7) ----------
let mutCoop = false;
function openMutators(coopMode) {
  mutCoop = coopMode;
  $('mutlist').innerHTML = MUTATORS.map(m => `<button class="perk mut" data-m="${m.id}"><b>${m.icon} ${tr(m.name)}</b><span>${tr(m.desc)}</span><small>+25% 💎</small></button>`).join('');
  for (const b of $('mutlist').querySelectorAll('button')) b.onclick = () => {
    if (!b.classList.contains('on') && $('mutlist').querySelectorAll('.on').length >= MAX_MUTATORS) { banner('No máximo 3 mutadores', 2); return; }
    b.classList.toggle('on');
  };
  $('mutov').hidden = false;
}
addEventListener('keydown', e => { if (perkPick && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { choosePerk(+e.code.slice(-1) - 1); e.stopImmediatePropagation(); } }); // Q-102: a tecla que escolhe a carta não pode chegar ao lançamento de magias (o ouvinte das magias roda depois e veria o jogo já despausado)
// escolher com a mão: 1, 2 ou 3 dedos levantados por um segundo
function perkByHand(dt) {
  if (!perkPick) return;
  const g = S.hand?.gesture, idx = { point: 0, bolt: 1, three: 2 }[g];
  if (idx === undefined) { perkHold = { g: null, t: 0 }; }
  else if (perkHold.g === g) { perkHold.t += dt; if (perkHold.t > 1) { choosePerk(idx); perkHold = { g: null, t: 0 }; } }
  else perkHold = { g, t: 0 };
  [...$('perkcards').children].forEach((b, i) => b.style.setProperty('--fill', i === idx ? Math.min(1, perkHold.t) * 100 + '%' : '0%'));
}

// ---------- minimapa ----------
let mapBase = null, mapT = 0;
export const getMapBase = () => mapBase; // o mapa grande (ui/bigmap.js) usa a mesma imagem
export function buildMapBase() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = Math.round(x / N * G), j = Math.round(y / N * G), k = j * G1 + i, o = (y * N + x) * 4;
    const k2 = Math.max(0, j - 1) * G1 + Math.max(0, i - 1), shade = .85 + clamp((heights[k] - heights[k2]) * .08, -.25, .25);
    for (let e = 0; e < 3; e++) img.data[o + e] = Math.pow(colors[k * 3 + e], 1 / 2.2) * 255 * shade;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const P = ([x, z]) => [(x + HALF) / SIZE * N, (z + HALF) / SIZE * N];
  g.fillStyle = '#2d6f8f'; g.beginPath(); g.arc(...P([LAKE.x, LAKE.z]), LAKE.r / SIZE * N, 0, 7); g.fill();
  g.strokeStyle = '#2d6f8f'; g.lineWidth = 2.5; for (const r of RIVERS) { g.beginPath(); r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(p))); g.stroke(); }
  g.strokeStyle = '#c9a874'; g.lineWidth = 1.4; for (const [a, b] of ROAD_SEGS) { g.beginPath(); g.moveTo(...P(a)); g.lineTo(...P(b)); g.stroke(); }
  g.fillStyle = '#e5e7eb'; for (const p of [[0, -280], [450, 170], [-520, -420]]) { const [x, y] = P(p); g.fillRect(x - 3, y - 3, 6, 6); }
  mapBase = c;
}
function drawMap(dt) {
  if ((mapT -= dt) > 0 || !mapBase) return; mapT = .12;
  const cv = $('map'), g = cv.getContext('2d'), W = cv.width, view = 520, k = W / view, src = view / SIZE * 256;
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.clip();
  const inside = drawInside(g, W); if (!inside) {
  g.drawImage(mapBase, (player.x + HALF) / SIZE * 256 - src / 2, (player.z + HALF) / SIZE * 256 - src / 2, src, src, 0, 0, W, W);
  if (inSky(player.x)) { // lá em cima o mapa é o das ilhas
    g.fillStyle = '#3a4058'; g.fillRect(0, 0, W, W); const at = ([x, z]) => [W / 2 + (x - player.x) * k, W / 2 + (z - player.z) * k]; g.strokeStyle = '#8f8a9c'; g.lineWidth = 5; for (const [a, b] of SKY_BRIDGES) { g.beginPath(); g.moveTo(...at(ISLES[a])); g.lineTo(...at(ISLES[b])); g.stroke(); } ISLES.forEach((i, n) => { g.fillStyle = n === 0 ? '#5f8a6a' : n === 6 ? '#3c2a5a' : '#77738a'; g.beginPath(); g.arc(...at(i), i[2] * k, 0, 7); g.fill(); });
  }
  if (day.night > .3) { g.fillStyle = `rgba(5,10,30,${day.night * .5})`; g.fillRect(0, 0, W, W); }
  for (const o of orbs) { g.fillStyle = o.kind === 'hp' ? '#4ade80' : '#60a5fa'; g.fillRect(W / 2 + (o.m.position.x - player.x) * k - 2, W / 2 + (o.m.position.z - player.z) * k - 2, 4, 4); }
  for (const e of enemies) if (e.alive) {
    g.fillStyle = e.type === 'boss' ? '#f97316' : e.role === 'ranged' || e.role === 'support' ? '#facc15' : '#ef4444';
    g.beginPath(); g.arc(W / 2 + (e.pos.x - player.x) * k, W / 2 + (e.pos.z - player.z) * k, e.type === 'boss' ? 8 : e.type === 'golem' ? 6 : 4, 0, 7); g.fill();
  }
  { // portal da masmorra (roxo)
    let px = (worldPortalAt.x - player.x) * k, pz = (worldPortalAt.z - player.z) * k; const l = Math.hypot(px, pz), R = W / 2 - 8;
    if (!S.dungeon && l < R * 3) { if (l > R) { px *= R / l; pz *= R / l; } g.fillStyle = '#c084fc'; g.beginPath(); g.arc(W / 2 + px, W / 2 + pz, 5, 0, 7); g.fill(); }
  }
  for (const c of campMarks()) { let ax = (c.x - player.x) * k, az = (c.z - player.z) * k; if (Math.hypot(ax, az) < W / 2 - 9) { g.fillStyle = c.won ? '#60a5fa' : '#f87171'; g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.fillText('■', W / 2 + ax, W / 2 + az + 4); } } // acampamentos por perto
  { const pm = packMarker(); if (pm) { let ax = (pm.x - player.x) * k, az = (pm.z - player.z) * k; const l = Math.hypot(ax, az), R = W / 2 - 9; if (l > R) { ax *= R / l; az *= R / l; } g.fillStyle = '#f87171'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText('⚔', W / 2 + ax, W / 2 + az + 5); } } // bando errante
  for (const r of requestMarks()) { const ax = (r.x - player.x) * k, az = (r.z - player.z) * k; if (Math.hypot(ax, az) < W / 2 - 9) { g.fillStyle = r.done ? '#fbbf24' : '#fde047'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(r.done ? '?' : '!', W / 2 + ax, W / 2 + az + 5); } } // pedidos da vila
  if (wizHouse.g) { const ax = (wizHouse.x - player.x) * k, az = (wizHouse.z - player.z) * k; if (Math.hypot(ax, az) < W / 2 - 9) { g.font = '13px system-ui'; g.textAlign = 'center'; g.fillText('🏠', W / 2 + ax, W / 2 + az + 5); } } // Casa do Mago
  for (const a of ancientMarks()) { // Santuários Antigos (◆ dourado, preso na borda)
    let ax = (a.x - player.x) * k, az = (a.z - player.z) * k; const l = Math.hypot(ax, az), R = W / 2 - 9;
    if (l > R) { ax *= R / l; az *= R / l; }
    g.fillStyle = a.color; g.font = 'bold 16px system-ui'; g.textAlign = 'center'; g.fillText('◆', W / 2 + ax, W / 2 + az + 6);
  }
  for (const a of riskRings()) { const ax = (a.x - player.x) * k, az = (a.z - player.z) * k; if (Math.hypot(ax, az) > W / 2 + a.r * k) continue; g.save(); g.fillStyle = 'rgba(239,68,68,.14)'; g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.arc(W / 2 + ax, W / 2 + az, a.r * k, 0, 7); g.fill(); g.stroke(); g.restore(); } // v170: borda da terra de risco
  for (const q of mapMarks()) { // marcações do grupo, destino e caçada
    let ax = (q.x - player.x) * k, az = (q.z - player.z) * k; const l = Math.hypot(ax, az), R = W / 2 - 10; if (q.r && l < R + q.r * k) { g.fillStyle = 'rgba(249,115,22,.22)'; g.strokeStyle = '#f97316'; g.lineWidth = 2; g.beginPath(); g.arc(W / 2 + ax, W / 2 + az, q.r * k, 0, 7); g.fill(); g.stroke(); }
    if (l > R) { ax *= R / l; az *= R / l; } g.fillStyle = q.color; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(q.icon, W / 2 + ax, W / 2 + az + 5);
  }
  if (mission.marker) { // alvo da missão no minimapa (preso na borda se estiver longe)
    let mx = (mission.marker.x - player.x) * k, mz = (mission.marker.z - player.z) * k; const l = Math.hypot(mx, mz), R = W / 2 - 10;
    if (l > R) { mx *= R / l; mz *= R / l; }
    g.fillStyle = '#22d3ee'; g.font = 'bold 20px system-ui'; g.textAlign = 'center'; g.fillText('★', W / 2 + mx, W / 2 + mz + 7);
  }
  }
  g.translate(W / 2, W / 2); g.rotate(-player.yaw); g.fillStyle = '#facc15';
  g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.fill();
  g.restore(); g.strokeStyle = '#ffffff66'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.stroke();
}

// ---------- textos, barras e desenhos sobre a tela ----------
export function resizeOverlay() { fx.width = view.w; fx.height = view.h; }
let lowHpCap = false; // legenda de vida baixa: uma vez por queda (não a cada quadro)
export function updateHud(dt, now) {
  if (bannerT > 0 && (bannerT -= dt) <= 0) { $('banner').style.opacity = 0; document.body.classList.remove('bannering'); }
  const lines = [];
  const mmoMode = S.mode === 'mmorpg';
  const curHeroCls = getActiveHeroClass();
  if (S.mode === 'battle') lines.push(`Onda ${battle.wave} · Inimigos ${enemies.filter(e => e.alive).length + Math.max(0, battle.toSpawn)}`);
  if (mmoMode) {
    lines.push(`${curHeroCls.icon} ${curHeroCls.name}${meta.activeTitle ? ` · ${meta.activeTitle}` : ''}`);
    if (buff.id) lines.push(`${BUFFS[buff.id].icon} ${BUFFS[buff.id].name} ${Math.ceil(buff.t)}s`);
    if (!online.on) { const tl = trialLine(); if (tl) lines.push(tl); const h = huntView(); if (h) lines.push(`🐾 ${h.name} · Nv ${h.lv} · ${Math.round(Math.hypot(h.x - player.x, h.z - player.z))} m`); }
    if (S.playing && awaken.t > 0) lines.push(`✨ DESPERTAR ${Math.ceil(awaken.t)}s`);
    else if (S.playing && awaken.meter >= 100) lines.push('⚡ Despertar pronto!');
    if (S.playing && match.hitStreak >= 5) lines.push(streakLabel(match.hitStreak));
    if (settings.fps) lines.push(`${Math.round(S.fps || 0)} FPS`);
  } else {
    lines.push(`Pontos ${S.score} · ⭐${lvl.level}`);
    if (buff.id) lines.push(`${BUFFS[buff.id].icon} ${BUFFS[buff.id].name} ${Math.ceil(buff.t)}s`);
    const h = Math.floor(day.t * 24), m = Math.floor((day.t * 24 - h) * 60);
    lines.push(`${day.night > .5 ? '🌙' : '☀️'} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    if (S.playing && mount.on) lines.push(breathLabel(mount.breathAt ?? -Infinity, now));
    if (weather.k.rain > .45) lines.push('🌧️ Chuva: raio +50%, fogo −40%, inimigos molhados'); else if (weather.k.fog > .5) lines.push('🌫️ Neblina: arqueiros erram mais');
    if (settings.fps) lines.push(`${Math.round(S.fps || 0)} FPS`);
    { const ft = freeplayText(); if (ft) lines.push(ft); }
    for (const l of content31HudLines()) lines.push(l);
    if (S.playing && (awaken.meter > 0 || awaken.t > 0)) lines.push(awaken.t > 0 ? `✨ DESPERTAR ${Math.ceil(awaken.t)}s` : awaken.meter >= 100 ? (matchMedia('(pointer: coarse)').matches ? '⚡ Despertar: toque 🌟' : '⚡ DESPERTAR PRONTO (X)') : `⚡ Despertar ${Math.floor(awaken.meter)}%`);
    if (S.playing) lines.push(supernovaLabelNow());
    if (S.playing && furyOn()) lines.push(`🔥 FÚRIA ARCANA ${furyLeftS()}s · +50% de dano`);
    if (S.playing && match.hitStreak >= 3) lines.push(streakLabel(match.hitStreak));
    if (S.playing && selected.id === 'slash' && !S.landmarker) lines.push('✂️ Corte: aponte para sacar a lâmina · arraste e solte para cortar');
    if (wfx.cur && S.playing) lines.push(wfx.cur.txt.split(':')[0]);
    if (voice.on) lines.push(voice.heardT > 0 ? `🎤 ${voice.heard}` : '🎤 ouvindo');
  }
  $('mountbtn').hidden = !(S.playing && mountUnlocked());
  if (breathBtn) { breathBtn.style.display = S.playing && mount.on ? '' : 'none'; breathBtn.style.opacity = breathReady(mount.breathAt ?? -Infinity, now) ? 1 : .45; }
  if (plungeBtn) plungeBtn.style.display = S.playing && !mount.on && player.jump > 1.8 ? '' : 'none';
  if (jumpBtn) jumpBtn.style.display = S.playing && MOBILE ? '' : 'none';
  const canBuild = S.playing && S.mode === 'battle'; $('buildbtn').hidden = !canBuild; if (!canBuild && !$('buildbar').hidden) { $('buildbar').hidden = true; buildUi.open = false; }
  $('map').style.visibility = S.dungeon ? 'hidden' : '';
  const gLines = [tracking.status || (S.hand ? NAMES[S.hand.gesture] || '' : S.landmarker ? 'Mostre sua mão' : '')];
  if (S.hand && S.hand2) {
    const a = S.hand.gesture, b = S.hand2.gesture;
    gLines.push(a === 'pinch' && b === 'pinch' ? '✋✋ Duas pinças → 🌅 Horizonte' : a === 'fist' && b === 'fist' ? '✋✋ Dois punhos → ⌛ Tempo' : `✋✋ Segunda mão: ${NAMES[b] || '…'}`);
  }
  if (S.landmarker && slashArmed()) gLines.push('✂️ Aponte para sacar o corte · arraste e solte para cortar');
  $('gesture').textContent = gLines.filter(Boolean).join('\n');
  $('gesture').hidden = !gestureVisible(S.playing, S.landmarker, S.tutorial, gLines);
  $('hud').textContent = lines.join('\n');
  { // barra de vida, mana/fúria/foco/mana negra, XP + Unit Frame MMORPG
    const hp = Math.max(0, stats.hp / stats.maxHp * 100), mp = Math.max(0, Math.min(100, stats.mp));
    $('hp').style.width = $('hpg').style.width = hp + '%'; $('mp').style.width = $('mpg').style.width = mp + '%';
    $('mp').style.background = curHeroCls.resourceColor;
    $('hpt').textContent = `${Math.ceil(Math.max(0, stats.hp))} / ${stats.maxHp}`; $('mpt').textContent = `${Math.floor(mp)} / 100 ${curHeroCls.resourceName}`;
    $('hpbar').classList.toggle('low', hp < 30);
    const om = online.on ? online.me : null, xpLv = om ? om.lv : lvl.level, xpNow = om ? om.xp : lvl.xp || 0; // online: nível, XP e ouro do servidor
    const xneed = om ? om.need : xpNeed(lvl.level), xfrac = Math.max(0, Math.min(1, xpNow / xneed));
    $('xp').style.width = xfrac * 100 + '%'; $('xplab').textContent = `⭐ Nível ${lvl.level} · ${lvl.statPoints ?? 0} ponto(s) de status`;
    if ($('xpstripfill')) $('xpstripfill').style.width = (xfrac * 100).toFixed(1) + '%';
    if ($('xpstriptxt')) { const left = xneed > xpNow ? tr(`falta ${Math.ceil(xneed - xpNow)}`) : '', full = `Nv ${xpLv} · ${Math.floor(xpNow)} / ${xneed} XP` + (left ? ` · ${left}` : ''), x = $('xpstriptxt'); if (x.textContent !== full) { x.textContent = full; x.dataset.short = left ? `XP · ${left}` : `Nv ${xpLv}`; } } // v167: quanto falta, escrito · v172: deitado no celular vai só a versão curta (a longa passava por baixo dos botões ✏️ e ARMA)
    { const rs = om ? restSpan(xpNow, xneed, om.rest) : null, on = !!rs; for (const id of ['xpstriprest', 'xprest']) { const e = $(id); if (!e) continue; const w = on ? `${(rs.from * 100).toFixed(1)}|${((rs.to - rs.from) * 100).toFixed(1)}` : ''; if (e.dataset.w !== w) { e.dataset.w = w; e.style.display = on ? 'block' : 'none'; if (on) { e.style.left = (rs.from * 100).toFixed(1) + '%'; e.style.width = ((rs.to - rs.from) * 100).toFixed(1) + '%'; } } } const x = $('xpstriptxt'); if (x) { const lab = on ? tr(restLabel) : ''; if ((x.dataset.rest || '') !== lab) x.dataset.rest = lab; } } // v175 fôlego: trecho de outra cor até onde o XP em dobro alcança, e o rótulo (style.css escreve o data-rest)
    if ($('uflv')) $('uflv').textContent = String(xpLv || 1);
    if ($('ufname')) {
      const gTag = meta.guild?.tag ? `[${meta.guild.tag}] ` : '';
      const outlaw = getKarmaStatus() === 'outlaw';
      $('ufname').textContent = (outlaw ? '☠️ ' : '') + gTag + (om ? om.name : meta.heroName || activeAccountLabel());
      $('ufname').style.color = outlaw ? '#f87171' : '';
    }
    if ($('ufzone')) {
      const rlm = getActiveRealm();
      const fz = frostZone() || swampZone() || skyZone(); $('ufzone').textContent = placeName() ? placeName() : fz ? fz : S.dungeon ? '🗼 Torre Perdida (Masmorra)' : inSafeZone(player.x, player.z, S.dungeon) ? `🛡️ Zona Segura · ${rlm.name}` : `${rlm.icon} ${rlm.name}`;
    }
    if ($('ufgold')) $('ufgold').textContent = `🪙 ${om ? om.gold : meta.gold || 0}`;
    if ($('ufcrys')) $('ufcrys').textContent = `💎 ${meta.crystals || 0}`;
    if (S.playing && hp < 30 && !lowHpCap) { lowHpCap = true; showCaption('❤️ Vida baixa!'); } else if (hp > 35) lowHpCap = false; }
  $('mpbar').classList.toggle('flash', (S.noMana = Math.max(0, (S.noMana || 0) - dt)) > 0);
  $('hurt').style.opacity = Math.max(stats.hurtT * 1.2 * (S.hurtK ?? 1), S.mode === 'battle' && stats.hp < stats.maxHp * .3 ? .25 + Math.sin(now / 200) * .1 : 0);
  // missão: objetivo, barra do alvo protegido
  $('objective').textContent = mission.text ? `🎯 ${mission.text}` : ''; $('objective').style.top = battle.boss?.alive ? '84px' : '60px';
  $('objbar').classList.toggle('hide', !mission.bar);
  if (mission.bar) { $('objlabel').textContent = mission.bar.label; $('objfill').style.width = Math.max(0, mission.bar.frac) * 100 + '%'; }
  $('cam').classList.toggle('show', !!(S.showCam || S.camPref));
  const boss = battle.boss;
  const guardF = boss ? boss.shieldF || mechShield(boss) : 0; if (boss) $('bossname').textContent = (boss.mmoName || boss.bossLabel || BOSS_NAMES[boss.type] || 'Chefe') + (guardF > 0 ? ` · 🛡️ ${Math.ceil(guardF * 100)}%` : ''); // chefe de mundo / raide traz o nome dele
  $('bossbar').classList.toggle('hide', !boss); document.body.classList.toggle('hasboss', !!boss); if (boss) $('bosshp').style.width = Math.max(0, boss.hp / boss.maxHp) * 100 + '%'; { const p = boss && poiseOf(boss), el = $('bosspoise'); el.hidden = !p; if (p) { el.firstChild.style.width = p.frac * 100 + '%'; el.classList.toggle('open', p.broken); } }
  $('combo').textContent = S.combo >= 2 && S.comboT > 0 ? `Combo x${S.combo}` : '';
  // bússola (item 20): objetivo ★, chefe 👑, amigo no coop 👥
  if (now - compassT > 250) {
    compassT = now;
    if (S.playing) {
      const targets = [];
      if (mission.marker) targets.push({ x: mission.marker.x, z: mission.marker.z, icon: '★', cls: 'obj' });
      for (const k of mapMarks()) targets.push({ x: k.x, z: k.z, icon: k.icon, cls: 'pal' });
      if (battle.boss?.alive) targets.push({ x: battle.boss.pos.x, z: battle.boss.pos.z, icon: '👑', cls: 'boss' });
      if (online.on) for (const c of craftSpots()) if (c.free && c.g.visible && distXZ(c, player) < 70) targets.push({ x: c.x, z: c.z, icon: online.cat.mats[c.kind].icon, cls: 'pal' });
      if (online.on && online.titan) targets.push({ x: online.titan.x, z: online.titan.z, icon: '👹', cls: 'pal' }); if (cartSpot()) targets.push({ x: online.cart.x, z: online.cart.z, icon: '🛒', cls: 'pal' }); { const rs = riftSpot(); if (rs) targets.push(rs); }
      if (online.on) for (const m of online.party || []) if (m[7]) targets.push({ x: m[5], z: m[6], icon: '💠', cls: 'pal' });
      if (online.on) for (const o of onlineOthers().values()) if (o.g.visible) targets.push({ x: o.g.position.x, z: o.g.position.z, icon: '👥', cls: 'pal' });
      for (const p of peers.values()) if (p.avatar) targets.push({ x: p.avatar.position.x, z: p.avatar.position.z, icon: '👥', cls: 'pal' });
      fitCompass(); renderCompass($('compass'), player.yaw, player.x, player.z, targets, lang.cur);
    } else $('compass').innerHTML = '';
  }
  { const el = $('style'), on = style.list.length >= 2; el.classList.toggle('on', on);
    if (on) { el.firstChild.textContent = `ESTILO ×${+style.mult.toFixed(2)}`; el.firstChild.style.transform = `scale(${1 + style.pop * .35})`; el.lastChild.textContent = style.list.slice(-6).map(id => (SPELL[id] || ALTS[id])?.icon || '').join(''); } }
  S.comboT = Math.max(0, S.comboT - dt); if (S.comboT <= 0) S.combo = 0;
  const g = S.hand?.gesture, act = { pinch: S.held ? 'grab' : 'slash', fist: 'meteor', bolt: 'storm', horns: 'ice', thumb: 'shield', three: 'blink', shaka: 'roots' }[g];
  for (const s of SPELLS) {
    const el = $('sp-' + s.id); if (!el) continue;
    const alt = altOf(s.id), A = alt && ALTS[alt]; // com variante ativa, mostra a recarga e o custo DELA
    el.querySelector('b').style.height = (A ? clamp(((cd[alt] || 0) - now) / A.cd, 0, 1) : cdFrac(s.id, now)) * 100 + '%';
    const cost = A ? A.cost * mods.cost : costOf(s.id);
    { const lv = masteryLvl(s.id); el.querySelector('small').textContent = S.ar ? '' : (lv ? '★'.repeat(lv) + ' ' : '') + Math.round(cost); } // custo de mana + estrelas de maestria
    el.classList.toggle('off', !S.ar && stats.mp < cost);
    el.classList.toggle('on', !!(act === s.id || forced[s.id]));
    el.classList.toggle('sel', !S.landmarker && selected.id === s.id); // sem câmera: a selecionada (clique/rodinha lançam ela)
    el.classList.toggle('locked', isLocked(s.id));
    el.classList.toggle('queued', queued.id === s.id); // na fila: sai quando a recarga acabar
    { const alt = altOf(s.id), want = alt ? ALTS[alt].icon : s.icon; if (el.dataset.ic !== want) { el.dataset.ic = want; el.firstChild.textContent = want; el.title = alt ? ALTS[alt].name : s.name; } } // variante ativa
  }
  perkByHand(dt);
  drawMap(dt);
  drawOverlay(dt);
}
function drawOverlay(dt) {
  g2d.clearRect(0, 0, fx.width, fx.height);
  if (S.ink > 0) { // tinta do Kraken: manchas escuras que escorrem
    S.ink -= 1 / 60; const k = Math.min(1, S.ink / 1.5); g2d.save(); g2d.globalAlpha = k * .85; g2d.fillStyle = '#05030a';
    for (let i = 0; i < 7; i++) { const x = ((i * 397) % 100) / 100 * fx.width, y = ((i * 211) % 100) / 100 * fx.height + (3.5 - S.ink) * 20; g2d.beginPath(); g2d.ellipse(x, y, 90 + i * 20, 70 + i * 14, i, 0, 7); g2d.fill(); }
    g2d.restore();
  }
  if (impact.frost > .02) { // geada: bordas brancas-azuladas com cristais, mais fortes nos cantos
    const w = fx.width, h = fx.height, gr = g2d.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .55);
    gr.addColorStop(0, 'rgba(200,235,255,0)'); gr.addColorStop(1, `rgba(220,242,255,${.55 * impact.frost})`);
    g2d.fillStyle = gr; g2d.fillRect(0, 0, w, h);
    // cristais de gelo (flocos com galhos) presos nas quatro bordas, em posições fixas
    g2d.strokeStyle = `rgba(245,252,255,${.6 * impact.frost})`; g2d.lineWidth = 1.2;
    for (let i = 0; i < 28; i++) {
      const side = i % 4, u = ((i * 97) % 100) / 100, inset = 8 + (i * 29) % 40;
      const cx = side === 0 ? inset : side === 1 ? w - inset : u * w, cy = side < 2 ? u * h : side === 2 ? inset : h - inset;
      const L = (10 + (i * 37) % 22) * impact.frost;
      for (let j = 0; j < 6; j++) {
        const a = j / 6 * Math.PI * 2 + i * .7, ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L;
        g2d.beginPath(); g2d.moveTo(cx, cy); g2d.lineTo(ex, ey);
        for (const sgn of [-1, 1]) { const mx = cx + Math.cos(a) * L * .55, my = cy + Math.sin(a) * L * .55, b2 = a + sgn * .7; g2d.moveTo(mx, my); g2d.lineTo(mx + Math.cos(b2) * L * .35, my + Math.sin(b2) * L * .35); }
        g2d.stroke();
      }
    }
  }
  if (impact.ink && !composer) { g2d.fillStyle = impact.inkA; g2d.globalAlpha = .82; g2d.fillRect(0, 0, fx.width, fx.height); g2d.globalAlpha = 1; }
  if (S.screenFlash > 0) { g2d.fillStyle = `rgba(255,244,230,${S.screenFlash * .45})`; g2d.fillRect(0, 0, fx.width, fx.height); }
  g2d.lineCap = g2d.lineJoin = 'round';
  const line = (pts, width, color) => { g2d.lineWidth = width; g2d.strokeStyle = color; g2d.beginPath(); pts.forEach((p, i) => i ? g2d.lineTo(p.x, p.y) : g2d.moveTo(p.x, p.y)); g2d.stroke(); };
  const trail = S.stroke;
  if (trail && trail.length > 1) {
    // traço violeta/dourado que ENGROSSA com o arraste (rework do Corte) + faíscas ao longo da linha
    const wk = strokeWidthK(Math.hypot(trail[trail.length - 1].x - trail[0].x, trail[trail.length - 1].y - trail[0].y), Math.max(view.w, view.h));
    g2d.save(); g2d.shadowColor = '#a78bfa'; g2d.shadowBlur = 22;
    line(trail, 34 * wk, 'rgba(139,92,246,.35)'); // halo violeta (nossa paleta, não o dourado-branco do vídeo)
    g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 18;
    line(trail, 26 * wk, CUTCOL.css[0]); line(trail, 10 * wk, CUTCOL.css[1]); line(trail, 4 * wk, CUTCOL.css[2]); line(trail, 1.6, '#fff');
    g2d.restore();
    // faíscas ao longo do traço
    for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, p = trail[Math.min(trail.length - 1, Math.floor(t * trail.length))], s = 5 + 3 * Math.sin(performance.now() / 90 + i * 2); g2d.fillStyle = i % 2 ? '#fde68a' : '#c4b5fd'; g2d.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? s * .25 : s, a = j / 8 * Math.PI * 2 + performance.now() / 300; g2d.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g2d.fill(); }
    g2d.setLineDash([6, 8]); line([trail[0], trail[trail.length - 1]], 1.5, '#fde68a99'); g2d.setLineDash([]);
    const tip = trail[trail.length - 1], s = 16 + Math.sin(performance.now() / 60) * 4;
    g2d.fillStyle = '#fff8e1'; g2d.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .18 : s, a = i / 8 * Math.PI * 2; g2d.lineTo(tip.x + Math.cos(a) * r, tip.y + Math.sin(a) * r); }
    g2d.fill();
  }
  // lâmina arcana do Corte: surge ao apontar (mão/cursor) e segue a ponta do traço
  {
    const drag = trail && trail.length > 1 ? { tipX: trail[trail.length - 1].x, tipY: trail[trail.length - 1].y, ang: Math.atan2(trail[trail.length - 1].y - trail[0].y, trail[trail.length - 1].x - trail[0].x) } : null;
    const hand = S.hand?.pts ? { gesture: S.hand.gesture, tipX: S.hand.pts[8].x, tipY: S.hand.pts[8].y, ang: Math.atan2(S.hand.pts[8].y - S.hand.pts[5].y, S.hand.pts[8].x - S.hand.pts[5].x) } : null;
    const b = bladeState({ armed: slashArmed(), playing: S.playing, paused: S.paused, hand, cursor: cursorPos, drag });
    if (b) {
      const t = performance.now();
      g2d.save(); g2d.translate(b.x, b.y); g2d.rotate(b.ang);
      g2d.shadowColor = '#8b5cf6'; g2d.shadowBlur = 26;
      // lâmina: núcleo branco, fio dourado, halo violeta
      const grad = g2d.createLinearGradient(0, 0, 90, 0); grad.addColorStop(0, '#fff7d6'); grad.addColorStop(.6, '#fbbf24'); grad.addColorStop(1, '#a78bfa');
      g2d.fillStyle = grad; g2d.beginPath(); g2d.moveTo(0, -5); g2d.quadraticCurveTo(45, -9, 90, 0); g2d.quadraticCurveTo(45, 9, 0, 5); g2d.closePath(); g2d.fill();
      g2d.shadowBlur = 0; g2d.strokeStyle = '#fff'; g2d.lineWidth = 1.4; g2d.beginPath(); g2d.moveTo(6, 0); g2d.lineTo(88, 0); g2d.stroke();
      // punho + runa de duas camadas contra-rotativas (nossa marca, não a deles)
      g2d.strokeStyle = '#fbbf24'; g2d.lineWidth = 3; g2d.beginPath(); g2d.moveTo(-16, 0); g2d.lineTo(0, 0); g2d.stroke();
      for (const [r, dir, col] of [[13, 1, '#fbbf24'], [9, -1, '#a78bfa']]) { g2d.strokeStyle = col; g2d.lineWidth = 2; g2d.beginPath(); g2d.arc(-16, 0, r, t / 600 * dir, t / 600 * dir + Math.PI * 1.4); g2d.stroke(); }
      g2d.restore();
      // faíscas na ponta da lâmina
      for (let i = 0; i < 3; i++) { const a = t / 240 + i * 2.1, d = 14 + 6 * Math.sin(t / 180 + i), sx = b.x + Math.cos(b.ang) * 92 + Math.cos(a) * d, sy = b.y + Math.sin(b.ang) * 92 + Math.sin(a) * d; g2d.fillStyle = i % 2 ? '#fde68a' : '#ddd6fe'; g2d.beginPath(); g2d.arc(sx, sy, 2.2, 0, 7); g2d.fill(); }
    }
  }
  if (S.lastSlash) {
    const k = S.lastSlash.t / .35, { a, b } = S.lastSlash, dx = b.x - a.x, dy = b.y - a.y, ext = .6 * (1 - k);
    const p0 = { x: a.x - dx * ext, y: a.y - dy * ext }, p1 = { x: b.x + dx * ext, y: b.y + dy * ext };
    line([p0, p1], 34 * k, `rgba(251,191,36,${k * .35})`); line([p0, p1], 5 * k + 1, `rgba(255,248,225,${k})`);
    if ((S.lastSlash.t -= dt) <= 0) S.lastSlash = null;
  }
  if (S.fistTime > 0 && S.hand) { const p = S.hand.pts[9]; g2d.lineWidth = 5; g2d.strokeStyle = '#fb923c'; g2d.beginPath(); g2d.arc(p.x, p.y, 60, -Math.PI / 2, -Math.PI / 2 + Math.min(1, S.fistTime / .7) * Math.PI * 2); g2d.stroke(); }
  if (spellCharge.state.id || held.id && held.t > .12) { // carregando (as quatro classes): anel no centro, um ponto por nível
    const id = spellCharge.state.id || held.id, ms = spellCharge.state.id ? performance.now() - spellCharge.state.t0 : held.t * 1000, lv = chargeLevel(ms, id), f = chargeFrac(ms, id), full = f >= 1, R = MOBILE ? 34 : 70;
    g2d.save(); g2d.lineWidth = MOBILE ? 4 : 6; g2d.strokeStyle = ['#94a3b8', '#fbbf24', '#fde047', '#ff9a3c'][lv]; g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 12;
    g2d.beginPath(); g2d.arc(view.w / 2, view.h / 2, R, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g2d.stroke();
    for (let i = 1; i <= maxLevel(id); i++) { const a = -Math.PI / 2 + HOLD_S[i] / HOLD_S[maxLevel(id)] * Math.PI * 2; g2d.fillStyle = lv >= i ? '#fff7d6' : '#ffffff66'; g2d.beginPath(); g2d.arc(view.w / 2 + Math.cos(a) * R, view.h / 2 + Math.sin(a) * R, MOBILE ? 3 : 5, 0, 7); g2d.fill(); } // um ponto por nível: dá para ver quando soltar
    g2d.restore(); g2d.fillStyle = '#fde68a'; g2d.font = 'bold 16px system-ui'; g2d.textAlign = 'center';
    g2d.fillText(full ? id in PEAK ? `${PEAK[id][0]} SOLTE!` : '⚡ CARGA MÁXIMA!' : `×${HOLD_K[lv]}`, view.w / 2, view.h / 2 - (MOBILE ? 48 : 84));
  }
  const move = touch.move;
  if (move) {
    g2d.fillStyle = '#ffffff22'; g2d.beginPath(); g2d.arc(move.x0, move.y0, 58, 0, 7); g2d.fill();
    g2d.fillStyle = '#ffffff55'; g2d.beginPath(); g2d.arc(move.x0 + clamp(move.x - move.x0, -58, 58), move.y0 + clamp(move.y - move.y0, -58, 58), 24, 0, 7); g2d.fill();
  }
  // barras de vida dos inimigos e setas para quem está fora da tela
  // rastro dourado da runa sendo desenhada com o indicador
  if (rune.pts.length > 1) {
    const tr = cosItem('trail'); g2d.save(); g2d.lineCap = 'round'; g2d.lineJoin = 'round'; g2d.shadowColor = tr.glow; g2d.shadowBlur = 18;
    for (const [w, c] of [[10, tr.c1], [4, tr.c2]]) { g2d.lineWidth = w; g2d.strokeStyle = c; g2d.beginPath(); rune.pts.forEach((p, i) => i ? g2d.lineTo(p.x, p.y) : g2d.moveTo(p.x, p.y)); g2d.stroke(); }
    g2d.restore();
  }
  drawCoopName(g2d, toScreen);
  // segunda mão: um brilho na palma e nas pontas dos dedos
  // estados elementais em cima dos inimigos: o jogador vê a combinação antes de usar
  //   💧 molhado (raio dá choque em cadeia) · ❄️ congelado (fogo faz vapor) · 🔥 queimando · ⚡ eletrizado · 🥶 esfriando
  g2d.save(); g2d.font = '16px system-ui'; g2d.textAlign = 'center';
  const myLv = online.on ? online.me?.lv || 1 : meta.lvl?.level || 1;
  const kinNow = performance.now(); const plates = []; for (const e of [...enemies].sort((a, b) => plateRank(a, distXZ(a.pos, player)) - plateRank(b, distXZ(b.pos, player)))) {
    const distE = distXZ(e.pos, player);
    if (!e.alive || e.cloak || distE > (e.elite || e.worldBoss ? 90 : 48)) continue;
    let plate = null; // placa desenhada? então os ícones ficam logo acima dela, sem cobrir o nome
    // Nameplate 2D leve (zero DOM extra!) estilo Lineage II / WoW: [Nv X] Nome + mini barra de HP
    if (distE < (e.worldBoss ? 80 : 46) && !e.dummy && !(e.online && e === battle.boss)) { // o nome do chefe já está na barra do topo
      const topS = toScreen(e.pos.clone().setY(e.pos.y + e.height + 0.55));
      if (topS.front) {
        const mLv = e.mobLevel || Math.max(1, Math.round(Math.sqrt((e.maxHp || 10) / 2)));
        const diff = e.online && !e.rival ? threatOf(mLv, myLv, online.cat) : targetDifficulty(mLv, myLv), sym = diff.sym && !(e.passive && !e.aggroed) ? diff.sym + ' ' : ''; // v167: cor e símbolo pelo nível dele contra o meu (online/threat_calc.js)
        const label = e.mmoName || e.eliteName || e.nemesisName || e.label || e.type;
        const prefix = e.raidGroupBoss ? '☠️ [RAIDE] ' : (e.raidGroupMob ? '⚔️ [GRUPO] ' : (e.worldBoss ? '👑 ' : (e.passive && !e.aggroed ? '🐾 ' : '')));
        const jobI = JOBS[e.job], tag = `${isMarked(e) ? '🎯 ' : ''}${e.prey ? '🐾 ' : e.grudge ? '😈 ' : ''}${prefix}${jobI ? (e.shieldBroken ? '💔' : guardDown(e, kinNow) ? '🔓' : jobI.icon) + ' ' : KINS[e.kin] ? KINS[e.kin].icon + ' ' : ''}${sym}[Nv ${mLv}] ${label}`;
        g2d.font = (e.worldBoss || e.raidGroupBoss) ? 'bold 13px Georgia,serif' : 'bold 11px system-ui';
        const tw = Math.min(220, g2d.measureText(tag).width + 10);
        const named = freePlate(plates, topS.x - tw / 2, topS.y - 20, tw, 15); // num bando, o nome de quem está mais perto ganha o lugar; os outros ficam com o ícone e a barra
        g2d.fillStyle = e.raidGroupBoss ? 'rgba(40,6,14,0.82)' : 'rgba(10,12,18,0.68)';
        if (named) g2d.fillRect(topS.x - tw / 2, topS.y - 20, tw, 15);
        g2d.fillStyle = e.raidGroupBoss ? '#f87171' : (e.raidGroupMob ? '#fb923c' : (e.worldBoss && !diff.sym ? '#facc15' : (jobI && !diff.sym ? jobI.color : e.passive && !e.aggroed ? '#e2e8f0' : diff.color))); /* online: a cor do nome é o perigo; a função no bando fica no ícone */
        if (named) g2d.fillText(tag, topS.x, topS.y - 9); else if (jobI && freePlate(plates, topS.x - 8, topS.y - 20, 16, 15)) { g2d.fillStyle = jobI.color; g2d.fillText(jobI.icon, topS.x, topS.y - 9); }
        plate = topS;
        // Barra de vida compacta
        const bw = e.raidGroupBoss ? 96 : (e.worldBoss ? 78 : (e.raidGroupMob ? 64 : 52)), bh = (e.worldBoss || e.raidGroupBoss) ? 6 : 4;
        const pct = Math.max(0, Math.min(1, e.hp / (e.maxHp || 1)));
        g2d.fillStyle = 'rgba(0,0,0,0.75)';
        g2d.fillRect(topS.x - bw / 2 - 1, topS.y - 3, bw + 2, bh + 2);
        g2d.fillStyle = e.raidGroupBoss ? '#dc2626' : (e.raidGroupMob ? '#ea580c' : (e.worldBoss ? '#f59e0b' : (e.passive && !e.aggroed ? '#eab308' : '#dc2626')));
        g2d.fillRect(topS.x - bw / 2, topS.y - 2, bw * pct, bh);
        g2d.font = '16px system-ui';
      }
    }
    const ic = fxIcons(e); // efeitos que estão valendo agora (enemies/status_calc.js)
    const kb = plate && e.online ? kinBadge(e, kinNow) : null; // família (v166): o que ele está preparando, com a barra do tempo que falta
    if (kb) { const ky = plate.y - (ic ? 44 : 28); g2d.font = '17px system-ui'; g2d.fillText(kb.icon, plate.x, ky); if (kb.frac >= 0) { g2d.fillStyle = 'rgba(0,0,0,.75)'; g2d.fillRect(plate.x - 19, ky + 3, 38, 5); g2d.fillStyle = kb.color; g2d.fillRect(plate.x - 18, ky + 4, 36 * kb.frac, 3); } g2d.font = '16px system-ui'; }
    if (!ic) continue;
    if (plate) { g2d.font = '13px system-ui'; g2d.fillText(ic, plate.x, plate.y - 25); g2d.font = '16px system-ui'; continue; }
    const s = toScreen(e.pos.clone().setY(e.pos.y + e.height + 1.15)); if (s.front) g2d.fillText(ic, s.x, s.y);
  }
  g2d.restore();
  // mira (terceira pessoa): cruz no ponto mirado + colchetes no alvo que a magia vai pegar.
  // O alvo é o MESMO da mira assistida (aim.js): antes os colchetes marcavam o inimigo mais
  // perto do centro da tela, mas a magia ia para outro — em terceira pessoa isso confundia.
  const heroCls = meta.heroClass || 'mage';
  if (heroCls === 'warrior' && S.playing && !S.paused) {
    // Guerreiro: apenas um ponto de mira central limpo, sem círculo no chão
    const cx = view.w / 2, cy = view.h / 2;
    g2d.save();
    g2d.fillStyle = '#f8fafc'; g2d.strokeStyle = 'rgba(0,0,0,0.85)'; g2d.lineWidth = 2;
    g2d.beginPath(); g2d.arc(cx, cy, 3.2, 0, 7); g2d.stroke(); g2d.fill();
    g2d.restore();
  } else if (heroCls === 'archer' && S.playing && !S.paused) {
    // Arqueiro: mira presa no inimigo atacado ou mais próximo (colchetes no alvo)
    const ae = lockedTarget();
    if (ae?.alive) {
      const s = toScreen(ae.pos.clone().setY(ae.pos.y + (ae.height || 1.8) * 0.55));
      if (s.front) {
        const k = 16 + 4 * Math.sin(performance.now() / 150);
        g2d.save(); g2d.strokeStyle = '#4ade80'; g2d.fillStyle = '#4ade80'; g2d.lineWidth = 2.4; g2d.shadowColor = '#16a34a'; g2d.shadowBlur = 6;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g2d.beginPath(); g2d.moveTo(s.x + sx * k, s.y + sy * (k - 7)); g2d.lineTo(s.x + sx * k, s.y + sy * k); g2d.lineTo(s.x + sx * (k - 7), s.y + sy * k); g2d.stroke();
        }
        g2d.beginPath(); g2d.arc(s.x, s.y, 2.5, 0, 7); g2d.fill();
        g2d.restore();
      }
    } else {
      const cx = view.w / 2, cy = view.h / 2;
      g2d.save(); g2d.strokeStyle = '#4ade80'; g2d.lineWidth = 1.6;
      g2d.beginPath(); g2d.arc(cx, cy, 7, 0, 7); g2d.stroke();
      g2d.restore();
    }
  } else if (aimState.active) {
    const col = aimState.locked ? '#fde047' : '#f8fafc';
    if (S.noCamera && !S.landmarker && settings.thirdPerson !== false) { // só em terceira pessoa: na primeira, o centro da tela já é a mira
      g2d.save(); g2d.strokeStyle = col; g2d.fillStyle = col; g2d.lineWidth = 2; g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 6;
      g2d.beginPath(); g2d.arc(aimState.sx, aimState.sy, 11, 0, 7); g2d.stroke();
      g2d.beginPath(); g2d.arc(aimState.sx, aimState.sy, 2.5, 0, 7); g2d.fill();
      if (aimState.locked && Math.hypot(aimState.tx - aimState.sx, aimState.ty - aimState.sy) > 30) { // a mira puxou: mostra para onde, com uma linha até o alvo
        if (!MOBILE) { g2d.setLineDash([5, 5]); g2d.beginPath(); g2d.moveTo(aimState.sx, aimState.sy); g2d.lineTo(aimState.tx, aimState.ty); g2d.stroke(); g2d.setLineDash([]); } // no celular os colchetes no alvo já dizem quem vai levar a magia
      }
      g2d.restore();
    }
    if (aimState.locked) {
      const k = 18 + 6 * Math.sin(performance.now() / 150);
      g2d.save(); g2d.strokeStyle = '#fde68a'; g2d.lineWidth = 2.5; g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g2d.beginPath(); g2d.moveTo(aimState.tx + sx * k, aimState.ty + sy * (k - 8)); g2d.lineTo(aimState.tx + sx * k, aimState.ty + sy * k); g2d.lineTo(aimState.tx + sx * (k - 8), aimState.ty + sy * k); g2d.stroke(); }
      g2d.restore();
    }
  }
  g2d.textAlign = 'center'; // setas: só quem oferece perigo, e no máximo as três mais próximas
  const foes = new Set(enemies.filter(e => e.alive && !e.cloak && (e.huge || !(e.passive && !e.aggroed)) && distXZ(e.pos, player) < (e.huge ? 90 : 40)).sort((a, b) => distXZ(a.pos, player) - distXZ(b.pos, player)).slice(0, 3));
  for (const e of enemies) {
    if (!e.alive || e.cloak) continue; // assassino invisível não aparece nem na seta
    const s = toScreen(e.pos.clone().setY(e.pos.y + e.height + .4));
    if (s.front && s.x > 0 && s.x < view.w && s.y > 0 && s.y < view.h) {
      if (!e.huge && e.hp < e.maxHp && (e.dummy || distXZ(e.pos, player) >= 46)) { // de perto a placa com o nome já traz a barra: eram duas, uma em cima da outra
        g2d.fillStyle = '#000a'; g2d.fillRect(s.x - 20, s.y, 40, 5); g2d.fillStyle = e.frozen > 0 ? '#7dd3fc' : '#ef4444'; g2d.fillRect(s.x - 20, s.y, 40 * Math.max(0, e.hp) / e.maxHp, 5); }
    } else {
      // fora da tela: seta na borda. Mais forte quando perto; pisca quando vai atacar você
      const dist = distXZ(e.pos, player); if (!foes.has(e) || cued(e)) continue; // o arco de perigo já mostra este
      const a = player.yaw + Math.PI - Math.atan2(e.pos.x - player.x, e.pos.z - player.z), rx = view.w * (MOBILE ? .2 : .42), ry = view.h * (MOBILE ? .27 : .34); // no celular fica fora dos botões · elipse: não cobre a barra de magias
      const danger = dist < (e.reach || 2) + 5 || (e.role === 'ranged' && e.cdT < .7 && dist < 60) || e.breath > 0;
      g2d.save(); g2d.translate(view.w / 2 + Math.sin(a) * rx, view.h * .46 - Math.cos(a) * ry);
      g2d.globalAlpha = danger ? .65 + .35 * Math.sin(performance.now() / 70) : Math.max(.3, 1 - dist / 90);
      g2d.save(); g2d.rotate(a); const k = e.huge ? 1.8 : danger ? 1.3 : 1; g2d.scale(k, k);
      g2d.fillStyle = danger ? '#ff2a2a' : e.role === 'ranged' ? '#facc15' : '#ef4444';
      g2d.beginPath(); g2d.moveTo(0, -14); g2d.lineTo(10, 6); g2d.lineTo(-10, 6); g2d.fill(); g2d.restore();
      g2d.font = 'bold 11px system-ui'; g2d.fillStyle = '#fff'; g2d.fillText(e.huge ? `⚠ ${Math.round(dist)} m` : `${Math.round(dist)} m`, 0, 24);
      g2d.restore(); g2d.globalAlpha = 1;
    }
  }
  // aviso antecipado: inimigo perto e FORA da tela vira uma seta na borda (vermelha se está no golpe)
  for (const e of enemies) {
    if (!e.alive || e.cloak) continue;
    const d = distXZ(e.pos, player); if (d > 16 || foes.has(e) || cued(e)) continue; // a seta de cima já avisa
    const s = toScreen(e.pos.clone().setY(e.pos.y + 1)); if (s.front && s.x > 0 && s.x < view.w && s.y > 0 && s.y < view.h) continue;
    const ang = player.yaw + Math.PI - Math.atan2(e.pos.x - player.x, e.pos.z - player.z), atk = e.swing > 0, R2 = Math.min(view.w, view.h) * .42;
    g2d.save(); g2d.translate(view.w / 2, view.h / 2); g2d.rotate(ang); g2d.translate(0, -R2);
    g2d.globalAlpha = (1 - d / 16) * .8 + .2; g2d.fillStyle = atk ? (Math.sin(performance.now() / 60) > 0 ? '#ef4444' : '#fca5a5') : '#fb923c';
    g2d.beginPath(); g2d.moveTo(0, -14); g2d.lineTo(11, 6); g2d.lineTo(-11, 6); g2d.closePath(); g2d.fill(); g2d.restore();
  }
  g2d.globalAlpha = 1;
  drawDanger(g2d, dt); tickCalmHud();
  // direção de onde veio o último golpe
  if (stats.hurtT > 0 && S.hurtFrom !== undefined) {
    const a = player.yaw + Math.PI - S.hurtFrom, r = Math.min(view.w, view.h) * .3;
    g2d.save(); g2d.translate(view.w / 2, view.h / 2); g2d.rotate(a); g2d.strokeStyle = `rgba(239,68,68,${stats.hurtT})`; g2d.lineWidth = 8;
    g2d.beginPath(); g2d.arc(0, 0, r, -Math.PI / 2 - .35, -Math.PI / 2 + .35); g2d.stroke(); g2d.restore();
  }
  g2d.textAlign = 'center'; g2d.font = 'bold 18px system-ui';
  let hb = null, hbOk = false;
  for (const n of nums) {
    n.t -= dt; n.p.y += dt * 1.5;
    const s = toScreen(n.p); if (!s.front) continue;
    if (n.size) { // v173: tamanho pelo tipo e pela força do golpe; não cobre o herói
      if (!hbOk) { hbOk = true; hb = settings.thirdPerson !== false && S.playing ? heroBox() : null; }
      const px = Math.round(18 * n.size * (1 + .55 * Math.max(0, (n.t - .82) / .18))), y = numDodge(s.x, s.y, hb, px * .3 * String(n.value).length);
      g2d.font = `900 ${px}px system-ui`; g2d.globalAlpha = Math.max(0, Math.min(1, n.t * 1.6)); g2d.fillStyle = '#000'; g2d.fillText(n.value, s.x + 2, y + 2); g2d.fillStyle = n.color; g2d.fillText(n.value, s.x, y); continue;
    }
    // v25: o número "estoura" grande e assenta (pop), dano alto e avisos especiais saem maiores
    const big = typeof n.value === 'string' ? 1.25 : Math.min(1.8, 1 + (n.value || 0) / 25), pop = 1 + .7 * Math.max(0, (n.t - .82) / .18);
    g2d.font = `900 ${Math.round(18 * big * pop)}px system-ui`;
    g2d.globalAlpha = Math.max(0, Math.min(1, n.t * 1.6)); g2d.fillStyle = '#000'; g2d.fillText(n.value, s.x + 2, s.y + 2); g2d.fillStyle = n.color; g2d.fillText(n.value, s.x, s.y);
  }
  g2d.globalAlpha = 1; g2d.font = 'bold 18px system-ui';
  for (let i = nums.length - 1; i >= 0; i--) if (nums[i].t <= 0) nums.splice(i, 1);
  if (!MOBILE && !S.hand && S.playing) { g2d.fillStyle = '#ffffffaa'; g2d.fillRect(view.w / 2 - 1, view.h / 2 - 1, 3, 3); }
  void camera;
}

function syncSettings() {
  $('setmusic').value = settings.music; $('setsfx').value = settings.sfx; $('setsens').value = settings.sens; $('setmouse').value = settings.mouseSens; $('setgesture').value = settings.gestureSens ?? 1; $('vmouse').textContent = settings.mouseSens.toFixed(2) + '×'; $('vgesture').textContent = (settings.gestureSens ?? 1).toFixed(2) + 'x';
  $('settorch').checked = settings.torches === true; // v27: tochas (opcional)
  $('setnocam').checked = !!settings.noCam; $('setadv').checked = settings.visual === 'aventura'; if ($('setpostfx')) $('setpostfx').value = settings.postfx || 'cinema'; if ($('setfeel')) $('setfeel').value = feelNow(); $('setclips').checked = settings.autoClips !== false;
  $('setmblur').checked = settings.motionBlur !== false; $('sethudcalm').checked = settings.hudCalm !== false; $('setleft').checked = settings.left; $('setall').checked = !!settings.allSpells; $('setfps').checked = settings.fps; $('setfpcap').checked = settings.fpsCap === 30; $('setvoice').checked = !!voice.on; $('settouch').checked = !!settings.touch; $('settele').checked = settings.telemetry !== false; $('setcap').checked = !!settings.captions; $('setcalm').checked = !!settings.calm; $('setbig').checked = !!settings.bigText; $('sethc').checked = !!settings.highContrast; $('setinverty').checked = !!settings.invertY; $('setaimhelp').checked = settings.aimHelp !== false; $('setnpcvoice').checked = settings.npcVoice !== false;
  $('vmusic').textContent = Math.round(settings.music * 100) + '%'; $('vsfx').textContent = Math.round(settings.sfx * 100) + '%'; $('vsens').textContent = settings.sens.toFixed(2) + 'x';
  $('setuiscale').value = settings.uiScale ?? 1; $('vui').textContent = Math.round((settings.uiScale ?? 1) * 100) + '%';
  $('settouchsize').value = settings.touchScale ?? 1; $('vtouch').textContent = Math.round((settings.touchScale ?? 1) * 100) + '%';
}
function renderDaily() {
  const r = dailyRecord(), d = new Date();
  $('dailyinfo').innerHTML = `<p>${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>` +
    dailyMods().map(m => `<div class="card"><b>${m.icon} ${m.name}</b><span>${m.desc}</span></div>`).join('') +
    `<p class="small">Meta: sobreviver a 5 ondas. Primeira vitória do dia: <b class="gold">+10 💎</b></p>` +
    `<p class="small">Seu recorde hoje: <b>${r.best}</b> ${r.done ? '· ✅ vencido' : ''}</p>`;
}

// nunca colocar texto de outra pessoa direto no innerHTML: '<' vira '&lt;' e não executa nada
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
