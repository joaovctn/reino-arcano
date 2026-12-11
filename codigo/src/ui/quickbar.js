// Barra de ações rápidas: poderes que antes só tinham tecla ou voz (no celular não dava para usar).
// @imports-begin
import { awaken, tryAwaken } from '../magic/power.js';
import { learned } from '../world/ancient.js';
import { castRune, center } from '../magic/spells.js';
import { toggleWolf, wolf } from '../world/mount.js';
import { toggleBigMap } from './bigmap.js';
import { meta } from '../meta/talents.js';
import { castForged } from '../magic/forge.js';
import { S } from '../state.js';
import { openPotions } from '../world/village2.js';
import { togglePet } from '../meta/pet.js';
import { lockNearest, tgt } from './target.js';
import { toggleQuestLog } from './questlog.js';
import { castBlackHole } from '../magic/alts.js';
import { aimPoint } from '../aim.js';
import { triggerRewind } from '../magic/rewind33.js';
import { openSupremesModal, togglePhotoMode35 } from '../world/grand35.js';
import { openEpic36Modal } from '../world/epic36.js';
import { isAdmin } from '../meta/account.js';
import { toggleGmPanel } from '../meta/gm.js';
import { renderGear } from '../meta/gear.js';
import { renderEvolutions } from '../meta/progress.js';
import { openMageMasterModal, openQuestCaptainModal } from '../meta/rpg_state.js';
import { openWorldMapModal } from '../world/realms_mmo.js';
// @imports-end
// 🌟 Despertar (acende quando a barra está cheia) · ⌛ Tempo · 🗿 Golem · 🐺 Lobo · 🗺️ Mapa · ⚗️ Forja 1-3.
// Funciona com toque e com clique; no PC cada botão mostra a tecla (aprende-se olhando); no toque, não.
// Golem/Tempo só aparecem depois de aprendidos nos Santuários; Forja só com magias forjadas.

let el = null, tick = 0;
const highOrAdm = () => isAdmin() || (meta.lvl?.level || 1) >= 15;
const BTNS = [
  { id: 'gm', icon: '🛡️', key: 'F8', show: () => isAdmin(), go: () => toggleGmPanel() },
  { id: 'gear', icon: '🎒', key: 'B', show: () => true, go: () => { renderGear(); const o = document.getElementById('gearov'); if (o) o.hidden = false; } },
  { id: 'books', icon: '📚', key: 'G', show: () => true, go: () => openMageMasterModal() },
  { id: 'grim', icon: '📖', key: 'K', show: () => true, go: () => { renderEvolutions(); const o = document.getElementById('evoov'); if (o) o.hidden = false; } },
  { id: 'awaken', icon: '🌟', key: 'X', show: () => highOrAdm(), go: () => tryAwaken() },
  { id: 'singularity', icon: '🕳️', key: 'V', show: () => highOrAdm(), go: () => castBlackHole(aimPoint(center()), true) },
  { id: 'rewind', icon: '⏳', key: 'R', show: () => highOrAdm(), go: () => triggerRewind() },
  { id: 'supremes', icon: '⚡', key: 'N', show: () => highOrAdm(), go: () => openSupremesModal() },
  { id: 'epic36', icon: '🌀', key: 'O', show: () => highOrAdm(), go: () => openEpic36Modal() },
  { id: 'photo35', icon: '📸', key: 'F9', show: () => true, go: () => togglePhotoMode35() },
  { id: 'hourglass', icon: '⌛', key: 'T', show: () => learned('hourglass'), go: () => castRune('hourglass') },
  { id: 'golem', icon: '🗿', key: 'G', show: () => learned('golem'), go: () => castRune('golem') },
  { id: 'wolf', icon: '🐺', key: 'K', show: () => highOrAdm(), go: () => toggleWolf() },
  { id: 'realms', icon: '🌀', key: 'T', show: () => true, go: () => openWorldMapModal() },
  { id: 'map', icon: '🗺️', key: 'M', show: () => true, go: () => toggleBigMap() },
  { id: 'target', icon: '🎯', key: 'U', show: () => true, go: () => { if (tgt.e) tgt.e = null; else lockNearest(); } },
  { id: 'quests', icon: '📜', key: '.', show: () => true, go: () => S.mode === 'mmorpg' ? openQuestCaptainModal() : toggleQuestLog() },
  { id: 'pet', icon: '🦊', key: 'L', show: () => highOrAdm(), go: () => togglePet() },
  { id: 'potion', icon: '🧪', key: 'P', show: () => Object.values(meta.herbs || {}).some(n => n) || Object.values(meta.potions || {}).some(n => n), go: () => openPotions() },
  { id: 'f0', icon: '⚗️', key: 'Z', show: () => !!meta.forged?.[0], go: () => castForged(0) },
  { id: 'f1', icon: '⚗️', key: 'H', show: () => !!meta.forged?.[1], go: () => castForged(1) },
  { id: 'f2', icon: '⚗️', key: 'J', show: () => !!meta.forged?.[2], go: () => castForged(2) }
];
function build() {
  el = document.createElement('div'); el.id = 'quickbar'; document.body.appendChild(el);
  const st = document.createElement('style'); st.textContent = `#quickbar{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:30;display:flex;flex-direction:row;gap:5px} /* topo central: livre em pé e deitado */
#quickbar button{width:42px;height:42px;border-radius:8px;border:1px solid #c89b3c88;background:linear-gradient(180deg,#1a1d28ee,#0c0d14f2);color:#f3e8d2;font-size:19px;position:relative;padding:0;touch-action:manipulation;box-shadow:0 2px 10px #000a}
#quickbar button[data-q="gm"]{border-color:#f59e0b;background:linear-gradient(180deg,#451a03ee,#1c0a00f2)}
#quickbar button small{position:absolute;right:2px;bottom:0;font:700 9px system-ui;color:#c89b3c}#quickbar button.ready{background:linear-gradient(160deg,#b45309,#78350f);box-shadow:0 0 14px #f59e0b;animation:qpulse 1s ease-in-out infinite}
@keyframes qpulse{50%{transform:scale(1.06)}}@media (pointer:coarse){#quickbar small{display:none}#quickbar button{width:40px;height:40px}}@media (orientation:landscape) and (max-height:500px){#quickbar{top:6px;gap:4px}#quickbar button{width:36px;height:36px;font-size:17px;border-radius:6px}}#quickbar button.dim{opacity:.45}body.intro-on #quickbar{display:none}`;
  document.head.appendChild(st);
  el.innerHTML = BTNS.map(b => `<button data-q="${b.id}" title="${b.id}">${b.icon}<small>${b.key}</small></button>`).join('');
  for (const b of BTNS) el.querySelector(`[data-q="${b.id}"]`).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.go(); });
}
export function hideQuickbar() { if (el) el.hidden = true; } // menu principal / fim de partida / modo foto: o updateQuickbar só roda durante a partida, então sem isso a barra ficava visível por cima do menu (ela vive no body, fora do #hudwrap que o menu esconde)
export function updateQuickbar(dt) {
  if ((tick -= dt) > 0) return; tick = .25;
  if (!el) build();
  el.hidden = !S.playing || S.paused || S.ar;
  if (el.hidden) return;
  for (const b of BTNS) {
    const n = el.querySelector(`[data-q="${b.id}"]`); n.hidden = !b.show();
    if (b.id === 'awaken') { n.classList.toggle('ready', awaken.meter >= 100 && awaken.t <= 0); n.classList.toggle('dim', awaken.meter < 100 && awaken.t <= 0); }
    if (b.id === 'wolf') n.classList.toggle('ready', wolf.on);
  }
}
