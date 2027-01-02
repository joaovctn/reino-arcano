// Computador: o que cada tecla faz, selo com a tecla em todo botão, painel do F1 e a seta do mouse que aparece sozinha.
// @imports-begin
import { getActiveHeroClass } from '../magic/class_skills.js';
import { online } from '../online/state.js';
import { S } from '../state.js';
import { closeDialog, dialogOpen } from '../world/npc.js';
import { closePanel, mkEl, openPanel, panelOpen } from '../online/ui.js';
import { photoMode } from './photo.js';
import { drawerOpen, openBag, openQuests, openTravel, openTreeWin, toggleDrawer } from './quickbar.js';
import { toggleBigMap } from './bigmap.js';
import { openWorldMapModal } from '../world/realms_mmo.js';
import { openRealmMenu } from '../online/realm.js';
import { openArsenal } from './arsenal.js';
import { openHotbarEditor } from './hotbar.js';
import { interactNearestTownNpc } from '../world/town_npcs.js';
import { gatherNearest } from '../online/craft.js';
import { banner } from './hud.js';
import { toggleMmoMount, triggerMountCharge } from '../world/mmo_mounts.js';
import { toggleMount } from '../world/mount.js';
import { petAttack } from '../online/companions.js';
import { togglePet } from '../meta/pet.js';
import { triggerDodgeRoll } from '../world/raid_systems.js';
import { parryPress } from '../magic/parry.js';
import { cycleTarget } from './target.js';
import { drinkQuickPotion } from '../meta/rpg_state.js';
import { DEFAULT_KEYS, keyLabel, saveSettings, settings, spellKey } from '../core/settings.js';
import { placeMark } from './marks.js';
import { FIXED, KEYMAP, cursorStep, keyAction } from '../core/keymap.js';
import { tr } from './i18n.js';
import { SPELLS } from '../magic/spells.js';
import { isLocked } from '../meta/grimoire.js';
import { MOBILE } from '../config.js';
import { riskNearest } from '../online/risk.js';
// @imports-end
// Regras puras em core/keymap.js. Aqui só a ligação com as telas; o player.js chama pcKey/pcMouse.
const $w = id => document.getElementById(id), clsId = () => getActiveHeroClass().id;
export const inRealm = () => online.on || S.mode === 'mmorpg';
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test((e?.target?.tagName || document.activeElement?.tagName) || '');
export const isTyping = typing;
const NOT_WIN = '#world,#hudwrap,#hud,#onlineui,#l2cluster,#classskillbar,#spells,#spells2,#bars,#quickbar,#npcprompt,.on-gather,#banner,#pchelp,#pctip,#petbtn,#oncard';
// a janela que está por cima agora (o que cobre o meio da tela e não é o jogo nem um botão dele)
export function topWindow() {
  const el = document.elementFromPoint(innerWidth / 2, innerHeight * .46); if (!el || el === document.body || el === document.documentElement || el.closest(NOT_WIN)) return null;
  let r = el; while (r.parentElement && r.parentElement !== document.body) r = r.parentElement; return r;
}
export const windowOpen = () => dialogOpen() || panelOpen() || photoMode.on || typing() || drawerOpen() || !!topWindow();
let lastWin = '';
export function closeWindow() {
  if (dialogOpen()) { closeDialog(); return true; } if (panelOpen()) { closePanel(); return true; } if (drawerOpen()) { toggleDrawer(false); return true; }
  const w = topWindow(); if (!w || ['ondeath', 'perks', 'pause'].includes(w.id)) return false;
  const x = [...w.querySelectorAll('button')].find(b => /^(✕|✖|×|fechar|voltar|close|back)/i.test(b.textContent.trim())); if (x) x.click(); else w.hidden = true; return true;
}
const DO = {
  bag: () => openBag(), skills: () => openTreeWin(), quests: () => openQuests(), map: () => toggleBigMap(), worlds: () => openTravel(), realm: () => online.on ? openRealmMenu() : openQuests(), arsenal: () => openArsenal(), slots: () => openHotbarEditor(), more: () => toggleDrawer(true), help: () => openKeys(),
  use: () => { if (!interactNearestTownNpc() && !gatherNearest() && !riskNearest()) banner('Chegue perto de alguém ou de algo para coletar', 1.6); },
  mount: () => { if (online.on) toggleMmoMount(); else toggleMount(); },
  pet: () => { if (online.on) petAttack(); else togglePet(); },
  roll: () => { if (clsId() === 'mage') $w('dashbtn')?.click(); else triggerDodgeRoll(); },
  parry: () => parryPress(), target: () => cycleTarget(), charge: () => triggerMountCharge(),
  hp: () => drinkQuickPotion('hp'), mp: () => drinkQuickPotion('mp'), portal: () => drinkQuickPotion('portal'),
  camera: () => { settings.thirdPerson = settings.thirdPerson === false; saveSettings(); banner(settings.thirdPerson ? '📷 Terceira pessoa' : '📷 Primeira pessoa', 1.5); },
  mark: () => placeMark(), clip: () => $w('clipbtn')?.click(), photo: () => $w('photobtn')?.click()
};
// true = a tecla é minha (o player.js não faz mais nada com ela)
export function pcKey(e) {
  const a = keyAction(e.code, clsId()); if (!a) return false; e.preventDefault?.();
  if (a.win) { const same = lastWin === a.id; if (windowOpen()) { const shut = closeWindow(); if (same && shut) { lastWin = ''; return true; } if (!shut) return true; } lastWin = a.id; DO[a.id](); return true; }
  if (!windowOpen()) DO[a.id](); return true;
}
// ---------- painel das teclas ----------
export function openKeys() {
  const mage = clsId() === 'mage', cls = getActiveHeroClass();
  openPanel('⌨️ Teclas do jogo', b => {
    b.parentElement.classList.add('pc-keys'); const g = (t, rows) => { const s = mkEl('section'); s.append(mkEl('h4', '', t)); for (const [k, n, i] of rows) { const r = mkEl('div', 'pc-row'); r.append(mkEl('kbd', '', tr(k)), mkEl('span', '', (i ? i + ' ' : '') + tr(n))); s.append(r); } b.append(s); };
    const list = KEYMAP.filter(k => !(k.mage && !mage) && !(k.other && mage)), row = k => [keyLabel(k.code), k.name, k.icon];
    g('Andar e olhar', FIXED);
    g('Suas técnicas', mage ? SPELLS.filter(s => s.id in DEFAULT_KEYS && !isLocked(s.id)).map(s => [keyLabel(spellKey(s.id)), s.name, s.icon]) : [...cls.skills.map((s, i) => [String(i + 1), s.name, s.icon]), ['6', 'Primeiro espaço livre', '＋'], ['7', 'Segundo espaço livre', '＋'], ...(cls.supreme ? [['8', cls.supreme.name, cls.supreme.icon]] : []), ...(cls.supreme2 ? [['9', cls.supreme2.name, cls.supreme2.icon]] : [])]);
    g('Luta e ajuda', list.filter(k => !k.win).map(row)); g('Janelas', list.filter(k => k.win).map(row));
  });
}
// ---------- selo da tecla em cada botão ----------
let tagT = 0;
function tagButtons() {
  if (!$w('pchelp')) { const b = document.createElement('button'); b.id = 'pchelp'; b.textContent = '⌨️'; b.onclick = e => { e.stopPropagation(); b.blur(); lastWin = 'help'; openKeys(); }; document.body.append(b); const t = document.createElement('div'); t.id = 'pctip'; document.body.append(t); }
  $w('pchelp').hidden = $w('pctip').hidden = !S.playing || S.paused; const cls = clsId();
  for (const k of KEYMAP) { if (!k.sel) continue; const el = document.querySelector(k.sel); if (!el) continue; const on = keyAction(k.code, cls) === k, l = on ? keyLabel(k.code) : ''; if ((el.dataset.key || '') !== l) { if (l) el.dataset.key = l; else delete el.dataset.key; el.title = tr(k.name) + (l ? ` (${l})` : ''); } }
  for (const [s, l] of [['#onchatbtn', 'Enter'], ['#pausebtn', 'Esc']]) { const el = document.querySelector(s); if (el && el.dataset.key !== l) el.dataset.key = l; }
  const tip = cursorIsFree() ? 'Seta solta · clique no jogo ou aperte Tab para voltar' : 'Tab mostra a seta do mouse · F1 mostra as teclas', el = $w('pctip'), tx = tr(tip); if (el.textContent !== tx) el.textContent = tx;
}
// ---------- a seta do mouse ----------
let why = '', lockT = 0, relock = () => {}; const world = () => $w('world'), isLocked2 = () => document.pointerLockElement === world();
export const cursorIsFree = () => !!why;
export const cursorLocked = () => { why = ''; };
export const cursorBack = () => { why = ''; relock(); }; // clique no jogo: volta a mirar
const rawExit = typeof document === 'undefined' ? null : document.exitPointerLock?.bind(document);
export function freeCursor(w = 'win') { why = w; rawExit?.(); }
export function initPcKeys(lockFn) {
  relock = lockFn; if (MOBILE) return;
  document.exitPointerLock = () => freeCursor(why || 'win'); // qualquer janela que solte o mouse passa por aqui: soltar assim nunca pausa o jogo
  addEventListener('keydown', e => { if (!/^Alt/.test(e.code) || !S.playing) return; e.preventDefault(); if (!e.repeat && isLocked2()) freeCursor('alt'); });
  addEventListener('keyup', e => { if (!/^Alt/.test(e.code) || !S.playing) return; e.preventDefault(); if (why === 'alt') cursorBack(); });
}
export function tickPc(dt) {
  if (MOBILE) return; if ((tagT -= dt) <= 0) { tagT = .4; tagButtons(); }
  if (!S.playing || S.paused || S.tutorial || (lockT -= dt) > 0) return; lockT = .12;
  const s = cursorStep({ win: windowOpen(), locked: isLocked2(), why }); why = s.why; if (s.act === 'free') freeCursor('win'); else if (s.act === 'lock') relock();
}
export const pcState = () => ({ why, win: windowOpen(), top: topWindow()?.id || topWindow()?.className || '', lockT, play: S.playing, tut: !!S.tutorial, typing: typing(), drawer: drawerOpen(), dlg: dialogOpen(), panel: panelOpen() });
