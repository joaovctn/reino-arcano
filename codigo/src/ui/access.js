// Acessibilidade e controle de videogame.
// @imports-begin
import { clampTouchScale, clampUiScale, padButton, settings } from '../core/settings.js';
import { grade } from '../core/engine.js';
import { sound } from '../core/audio.js';
import { S, player } from '../state.js';
import { $ } from '../core/util.js';
import { lens } from '../fx/spellfx.js';
import { clamp, relDir } from '../core/math.js';
import { yInv } from '../core/aimsettings.js';
import { castBlink, castMeteor, castQuake, castRoots, castTornado, castWave, center, dash, forced, slash } from '../magic/spells.js';
import { aimPoint, assist } from '../aim.js';
import { togglePause } from './hud.js';
import { tryAwaken } from '../magic/power.js';
import { toggleBigMap } from './bigmap.js';
import { applyPad } from './combat_pad.js';
// @imports-end
//  • Filtro para daltonismo: corrige as cores no passe final (matriz "daltonize": move a informação
//    de cor que a pessoa não distingue para canais que ela distingue).
//  • Legendas de som: mostra de onde vem um som importante (rugido, trovão, explosão).
//  • Menos flashes e tremor: para quem é sensível a luz piscando (fotossensibilidade).
//  • Textos maiores.
export const COLOR_MODES = ['normal', 'protan', 'deutan', 'tritan'];
const MATS = { // matrizes de correção (linhas = r, g, b)
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protan: [.10, .90, 0, 0, 1, 0, 0, .3, .7],   // vermelho fraco: joga para verde/azul
  deutan: [.8, .2, 0, .25, .75, 0, 0, .3, .7], // verde fraco
  tritan: [1, .05, -.05, 0, .9, .1, 0, .6, .4] // azul fraco
};
export function applyAccess() {
  const m = MATS[settings.color || 'normal'];
  grade.uniforms.cmat.value.set(...m);
  document.body.classList.toggle('bigtext', !!settings.bigText);
  document.body.classList.toggle('hicontrast', !!settings.highContrast); // tema de alto contraste (item 26)
  // escala da interface e dos botões de toque (item 14): variáveis lidas pelo style.css
  document.documentElement.style.setProperty('--uiscale', clampUiScale(settings.uiScale));
  document.documentElement.style.setProperty('--touchscale', clampTouchScale(settings.touchScale)); applyPad();
}
// legendas: embrulha as funções de som que vêm com posição
const CAPTIONS = { roar: '👑 Chefe chegando', thunder: '⚡ Trovão', boom: '💥 Explosão', crumble: '🧱 Desabamento', perk: '✨ Recompensa', heal: '💚 Cura recebida', die: null, freeze: null };
let capT = 0;
// mostra uma legenda (respeita o interruptor de legendas; com posição, indica a direção)
export function showCaption(text, pos) {
  if (!settings.captions) return;
  const el = $('caption'); el.textContent = text + (pos ? relDir(player.yaw, player.x, player.z, pos.x, pos.z) : ''); el.classList.add('on'); capT = 2;
}
export function wrapCaptions() {
  for (const [k, label] of Object.entries(CAPTIONS)) {
    if (!label) continue; const orig = sound[k];
    sound[k] = (...a) => { orig(...a); showCaption(label, a.find(x => x && x.isVector3)); };
  }
}
export function updateAccess(dt) {
  if ((capT -= dt) <= 0) $('caption').classList.remove('on');
  if (settings.calm) { S.shake = Math.min(S.shake, .3); S.screenFlash = Math.min(S.screenFlash, .15); lens.aberr = 0; lens.kick = Math.min(lens.kick, .2); }
}
// ---------- controle (Gamepad API) ----------
// Lido a cada quadro. Padrão: A pula, X meteoro, Y onda, B teleporte, LB escudo, RB tempestade,
// LT nevasca, RT corte, setas: terremoto/tornado/raízes, Start pausa. Analógicos: andar e olhar.
// Cada botão é remapeável em Configurações (core/settings.js: DEFAULT_PAD).
const prev = [];
export const pad = { x: 0, y: 0, active: false };
export function updateGamepad(dt) {
  const gp = navigator.getGamepads?.().find(g => g && g.connected); if (!gp) { pad.active = false; return; }
  const b = i => gp.buttons[i]?.pressed, tap = i => b(i) && !prev[i], dz = v => Math.abs(v) < .15 ? 0 : v;
  pad.active = true; pad.x = dz(gp.axes[0]); pad.y = dz(gp.axes[1]);
  if (S.playing && !S.paused) {
    player.yaw -= dz(gp.axes[2]) * 2.6 * dt; player.pitch = clamp(player.pitch - yInv(settings.invertY) * dz(gp.axes[3]) * 1.8 * dt, -1.2, 1.1); // Y invertido (item 27)
    const c = center();
    if (tap(padButton('jump')) && player.jump === 0) player.vy = 7.5;
    if (tap(padButton('meteor'))) castMeteor(assist(aimPoint(c)));
    if (tap(padButton('wave'))) castWave();
    if (tap(padButton('blink'))) castBlink(c);
    if (tap(padButton('quake'))) castQuake();
    if (tap(padButton('tornadoL'))) castTornado(-1);
    if (tap(padButton('tornadoR'))) castTornado(1);
    if (tap(padButton('roots'))) castRoots(assist(aimPoint(c)));
    if (tap(padButton('dash'))) dash(Math.cos(player.yaw) * pad.x - Math.sin(player.yaw) * -pad.y, -Math.sin(player.yaw) * pad.x - Math.cos(player.yaw) * -pad.y);
    if (tap(padButton('slash'))) slash({ x: c.x - 120, y: c.y - 60 }, { x: c.x + 120, y: c.y + 60 });
    forced.shield = !!b(padButton('shield')); forced.storm = !!b(padButton('storm')); forced.ice = !!b(padButton('ice'));
    if (tap(padButton('awaken'))) tryAwaken(); // R3: Despertar
    if (tap(padButton('map'))) toggleBigMap(); // Select: mapa
  }
  if (tap(padButton('pause')) && S.playing) togglePause();
  gp.buttons.forEach((x, i) => { prev[i] = x.pressed; });
}
