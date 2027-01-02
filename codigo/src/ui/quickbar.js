// Barra de ações rápidas (v46.1): limpa e responsiva em retrato/paisagem/PC.
// @imports-begin
import { awaken, tryAwaken } from '../magic/power.js';
import { learned } from '../world/ancient.js';
import { castRune, center, oldPower } from '../magic/spells.js';
import { toggleWolf, wolf } from '../world/mount.js';
import { toggleBigMap } from './bigmap.js';
import { meta } from '../meta/talents.js';
import { castForged, openForge } from '../magic/forge.js';
import { S } from '../state.js';
import { openPotions } from '../world/village2.js';
import { togglePet } from '../meta/pet.js';
import { lockNearest, tgt } from './target.js';
import { toggleQuestLog } from './questlog.js';
import { aimPoint } from '../aim.js';
import { triggerRewind } from '../magic/rewind33.js';
import { togglePhotoMode35 } from '../world/grand35.js';
import { openEpic36Modal } from '../world/epic36.js';
import { isAdmin } from '../meta/account.js';
import { renderGear } from '../meta/gear.js';
import { renderEvolutions } from '../meta/progress.js';
import { openMageMasterModal, openQuestCaptainModal } from '../meta/rpg_state.js';
import { openWorldMapModal } from '../world/realms_mmo.js';
import { openStablesModal, toggleMmoMount } from '../world/mmo_mounts.js';
import { enterBloodCastle } from '../world/blood_castle.js';
import { openGuildModal } from '../world/guild_siege.js';
import { openKarmaModal } from '../world/royal_guards.js';
import { openPartyChatModal, openTradeModal } from '../net/coop_social.js';
import { openAssetStudioModal } from '../core/assets3d.js';
import { openClassSelectModal } from './class_select.js';
import { castHealingTotem, openRaidBoardModal, triggerDodgeRoll } from '../world/raid_systems.js';
import { getBossRespawnMap } from '../world/mobs_mmo.js';
import { openAccountVaultModal, openBestiaryMasteryModal, openGemsModal, openRelicMarketModal, openSubclassModal } from '../world/endgame_systems.js';
import { online, techRank } from '../online/state.js';
import { openOnlineChat, openOnlineQuest } from '../online/ui.js';
import { openClan, openOnlineForge, openOnlineTravel, openParty } from '../online/realm.js';
import { curClass, treePoints } from '../meta/tree_state.js';
import { parryPress } from '../magic/parry.js';
import { toggleMarkMenu } from './marks.js';
import { toggleGestureMenu } from './gestures.js';
import { openSecrets } from '../world/secrets.js';
import { openSkills } from '../online/skill_board.js';
import { openMarket } from '../online/trade.js';
import { openOnlineBag } from '../online/bag.js';
import { openArsenal } from './arsenal.js';
import { leaveTo } from './mmo_lobby.js';
import { openTalents } from '../online/talents.js';
import { openBank, openFactions } from '../online/social2.js';
import { openBeasts } from '../online/bestiary.js';
import { openRaid } from '../online/raid.js';
import { mstOn, mstPending } from '../online/maestria_calc.js';
import { openMaestria } from '../online/maestria.js';
// @imports-end
// Só os ícones essenciais do MMORPG ficam na barra principal (sem nunca cobrir o Unit Frame ou o minimapa);
// todos os poderes extras abrem na gaveta expansível ✨ (#quickmore).

let el = null, moreEl = null, moreOpen = false, tick = 0;
const openTree = () => { renderEvolutions(); const o = document.getElementById('evoov'); if (o) o.hidden = false; };
// pontos por gastar (ou, online, técnicas que já podem escolher caminho): vira um número dourado no botão
function pending() {
  if (online.on) { const me = online.me, c = online.cat; return me && c?.paths ? Object.keys(me.uses || {}).filter(id => c.paths[id] && !me.path[id] && techRank(me.uses[id], c.rankAt) >= 2).length : 0; }
  const h = curClass(); return h ? treePoints(h) : meta.lvl?.points || 0;
}
export function openBag() { if (online.on) { openOnlineBag(); return; } renderGear(); const o = document.getElementById('gearov'); if (o) o.hidden = false; }
export const openTreeWin = () => online.on ? openSkills() : curClass() ? openTree() : openMageMasterModal();
export const openQuests = () => online.on ? openOnlineQuest() : S.mode === 'mmorpg' ? openQuestCaptainModal() : toggleQuestLog();
export const openTravel = () => online.on ? openOnlineTravel() : openWorldMapModal();
export const drawerOpen = () => moreOpen;
export function toggleDrawer(on) { moreOpen = on; if (moreEl) moreEl.hidden = !on; el?.querySelector('[data-q="more"]')?.classList.toggle('open', on); }
const highOrAdm = () => isAdmin() || (meta.lvl?.level || 1) >= 15;

// Barra principal: no máximo 6 botões compactos (nunca estoura a tela no celular!)
const CORE_BTNS = [
  { id: 'gear', icon: '🎒', name: 'Mochila', show: () => true, go: () => openBag() },
  { id: 'books', icon: '📚', name: 'Habilidades', show: () => true, go: () => openTreeWin() }, // técnicas: árvore da classe, livraria do mago ou painel online
  { id: 'realms', icon: '🌀', name: 'Reinos', show: () => true, go: () => openTravel() },
  { id: 'quests', icon: '📜', name: 'Missões', show: () => true, go: () => openQuests() },
  { id: 'more', icon: '✨', name: 'Mais opções', show: () => true, go: () => toggleDrawer(!moreOpen) }
];

// Gaveta expansível ✨: poderes especiais, mapa grande, grimório, estábulo, castelo de sangue e forja
const EXTRA_BTNS = [
  { id: 'arsenal', icon: '⚔️', name: 'Tipo de arma', show: () => true, go: () => openArsenal() },
  { id: 'swapchar', icon: '👥', name: 'Trocar de personagem', show: () => true, go: () => leaveTo('roster') },
  { id: 'classselect', icon: '🎭', name: 'Classe', show: () => !online.on, go: () => openClassSelectModal() },
  { id: 'mastery', icon: '⚜️', name: 'Maestria', show: () => online.on && mstOn(online.cat), go: () => openMaestria() },
  { id: 'subclass', icon: '⚡', name: 'Especialização', show: () => true, go: () => online.on ? openTalents() : openSubclassModal() },
  { id: 'gems', icon: '💎', name: 'Gemas e forja', show: () => true, go: () => online.on ? openOnlineForge() : openGemsModal() },
  { id: 'vault', icon: '📦', name: 'Baú', show: () => true, go: () => online.on ? openBank() : openAccountVaultModal() },
  { id: 'bestiary', icon: '📖', name: 'Bestiário', show: () => true, go: () => online.on ? openBeasts() : openBestiaryMasteryModal() },
  { id: 'market', icon: '🛒', name: 'Mercado', show: () => true, go: () => online.on ? openMarket() : openRelicMarketModal() },
  { id: 'raidboard', icon: '☠️', name: 'Chefes do mundo', show: () => true, go: () => online.on ? openRaid() : openRaidBoardModal(getBossRespawnMap()) },
  { id: 'totem', icon: '🌿', name: 'Totem de cura', show: () => !online.on, go: () => castHealingTotem() },
  { id: 'parry', icon: '🤺', name: 'Aparar', show: () => S.mode === 'mmorpg', go: () => parryPress() },
  { id: 'mark', icon: '📍', name: 'Marcar', show: () => true, go: () => toggleMarkMenu() },
  { id: 'gest', icon: '🙌', name: 'Gestos', show: () => true, go: () => toggleGestureMenu() },
  { id: 'secrets', icon: '🗝️', name: 'Segredos', show: () => S.mode === 'mmorpg' || online.on, go: () => openSecrets() },
  { id: 'dodge', icon: '💨', name: 'Rolar', show: () => true, go: () => triggerDodgeRoll() },
  { id: 'stables', icon: '🐎', name: 'Montaria', show: () => true, go: () => online.on ? toggleMmoMount() : openStablesModal() },
  { id: 'bloodcastle', icon: '🩸', name: 'Castelo Rubro', show: () => !online.on, go: () => enterBloodCastle() },
  { id: 'guild', icon: '🏰', name: 'Clã', show: () => true, go: () => online.on ? openClan() : openGuildModal() },
  { id: 'karma', icon: '⚖️', name: 'Reputação', show: () => true, go: () => online.on ? openFactions() : openKarmaModal() },
  { id: 'chat', icon: '💬', name: 'Conversa', show: () => true, go: () => online.on ? openOnlineChat() : openPartyChatModal() },
  { id: 'trade', icon: '🤝', name: 'Grupo', show: () => true, go: () => online.on ? openParty() : openTradeModal() },
  { id: 'assets3d', icon: '📦', name: 'Modelos 3D', show: () => isAdmin(), go: () => openAssetStudioModal() },
  { id: 'grim', icon: '📖', name: 'Grimório', show: () => true, go: () => online.on ? openSkills() : openTree() },
  { id: 'map', icon: '🗺️', name: 'Mapa grande', show: () => true, go: () => toggleBigMap() },
  { id: 'target', icon: '🎯', name: 'Alvo', show: () => (meta.heroClass || 'mage') === 'archer', go: () => { if (tgt.e) tgt.e = null; else lockNearest(); } },
  { id: 'awaken', icon: '🌟', name: 'Despertar', show: () => oldPower() && (highOrAdm() || awaken.meter >= 100), go: () => tryAwaken() },
  { id: 'rewind', icon: '⏳', name: 'Voltar no tempo', show: () => oldPower() && highOrAdm(), go: () => triggerRewind() },
  { id: 'photo35', icon: '📸', name: 'Câmera de cinema', show: () => true, go: () => togglePhotoMode35() },
  { id: 'hourglass', icon: '⌛', name: 'Ampulheta', show: () => !online.on && learned('hourglass'), go: () => castRune('hourglass') },
  { id: 'golem', icon: '🗿', name: 'Golem', show: () => !online.on && learned('golem'), go: () => castRune('golem') },
  { id: 'wolf', icon: '🐺', name: 'Lobo espectral', show: () => !online.on && highOrAdm(), go: () => toggleWolf() },
  { id: 'pet', icon: '🐺', name: 'Faísca', show: () => !online.on && highOrAdm(), go: () => togglePet() },
  { id: 'potion', icon: '🧪', name: 'Poções', show: () => !online.on && (Object.values(meta.herbs || {}).some(n => n) || Object.values(meta.potions || {}).some(n => n)), go: () => openPotions() },
  { id: 'f0', icon: '⚗️', name: 'Magia forjada 1', show: () => oldPower() && !!meta.forged?.[0], go: () => castForged(0) },
  { id: 'f1', icon: '⚗️', name: 'Magia forjada 2', show: () => oldPower() && !!meta.forged?.[1], go: () => castForged(1) },
  { id: 'f2', icon: '⚗️', name: 'Magia forjada 3', show: () => oldPower() && !!meta.forged?.[2], go: () => castForged(2) }
];

export const worldItems = ids => ids.map(i => [...CORE_BTNS, ...EXTRA_BTNS].find(b => b.id === i)).filter(b => b?.show()); // o menu ☰ mostra as mesmas janelas

function build() {
  el = document.createElement('div'); el.id = 'quickbar'; document.body.appendChild(el);
  moreEl = document.createElement('div'); moreEl.id = 'quickmore'; moreEl.hidden = true;
  const st = document.createElement('style'); st.textContent = `#quickbar{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:30;display:flex;flex-direction:row;gap:5px;overflow:visible}
#quickbar button,#quickmore button{width:40px;height:40px;border-radius:8px;border:1px solid #c89b3c88;background:linear-gradient(180deg,#1a1d28ee,#0c0d14f2);color:#f3e8d2;font-size:18px;position:relative;padding:0;touch-action:manipulation;box-shadow:0 2px 10px #000a;flex:0 0 auto}
#quickbar button.pts{border-color:#facc15}#quickbar button.pts::after{content:attr(data-n);position:absolute;right:-4px;top:-5px;min-width:15px;padding:0 3px;box-sizing:border-box;border-radius:8px;background:#facc15;color:#1c1204;font:800 10px/15px system-ui}
#quickbar button[data-q="more"].open{border-color:#facc15;box-shadow:0 0 12px #facc1566}
#quickbar button.ready,#quickmore button.ready{background:linear-gradient(160deg,#b45309,#78350f);box-shadow:0 0 14px #f59e0b;animation:qpulse 1s ease-in-out infinite}
#quickmore{position:absolute;top:46px;left:50%;transform:translateX(-50%);z-index:31;display:grid;grid-template-columns:repeat(5,40px);gap:5px;padding:7px;border-radius:10px;background:#0d0f18f2;border:1px solid #c89b3caa;box-shadow:0 10px 26px #000c}
#quickmore[hidden]{display:none}
@keyframes qpulse{50%{transform:scale(1.06)}}
@media (max-width:720px){#quickbar{top:56px;left:8px;transform:none;gap:3px}#quickbar button,#quickmore button{width:33px;height:33px;font-size:15px}#quickmore{top:39px;left:0;transform:none;grid-template-columns:repeat(5,33px)}}
#quickbar em,#quickmore em{display:none}
@media (orientation:landscape) and (max-height:500px){#quickbar{top:6px;left:50%;transform:translateX(-50%);gap:4px}#quickbar button{width:36px;height:36px;font-size:17px;border-radius:6px}#quickmore{top:42px;left:50%;transform:translateX(-50%)}}
#quickbar button.dim,#quickmore button.dim{opacity:.45}body.intro-on #quickbar,body.intro-on #quickmore{display:none}`;
  document.head.appendChild(st);

  el.innerHTML = CORE_BTNS.map(b => `<button data-q="${b.id}" title="${b.name}">${b.icon}<em>${b.name}</em></button>`).join('');
  el.appendChild(moreEl);
  for (const b of CORE_BTNS) {
    el.querySelector(`[data-q="${b.id}"]`).addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); b.go();
      if (b.id !== 'more') { moreOpen = false; moreEl.hidden = true; }
      el.querySelector('[data-q="more"]')?.classList.toggle('open', moreOpen);
    });
  }
  moreEl.innerHTML = EXTRA_BTNS.map(b => `<button data-q="${b.id}" title="${b.name}">${b.icon}<em>${b.name}</em></button>`).join('');
  for (const b of EXTRA_BTNS) {
    moreEl.querySelector(`[data-q="${b.id}"]`).addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      toggleDrawer(false);
      b.go();
    });
  }
}

export function hideQuickbar() { if (el) el.hidden = true; }

export function updateQuickbar(dt) {
  if ((tick -= dt) > 0) return; tick = .25;
  if (!el) build();
  el.hidden = !S.playing || S.paused || S.ar;
  if (el.hidden) { moreOpen = false; if (moreEl) moreEl.hidden = true; return; }
  for (const b of CORE_BTNS) {
    const n = el.querySelector(`[data-q="${b.id}"]`); if (n) n.hidden = !b.show();
    if (b.id === 'books' && n) { const k = pending(); n.firstChild.textContent = curClass() || online.on ? '🌳' : '📚'; if (n.dataset.n !== String(k)) { n.dataset.n = k; n.classList.toggle('pts', k > 0); } }
  }
  for (const b of EXTRA_BTNS) {
    const n = moreEl.querySelector(`[data-q="${b.id}"]`); if (!n) continue;
    n.hidden = !b.show();
    if (b.id === 'awaken') { n.classList.toggle('ready', awaken.meter >= 100 && awaken.t <= 0); n.classList.toggle('dim', awaken.meter < 100 && awaken.t <= 0); }
    if (b.id === 'wolf') n.classList.toggle('ready', wolf.on);
    if (b.id === 'mastery') { const k = online.on ? mstPending(online.me, online.cat) : 0, more = el.querySelector('[data-q="more"]'); for (const x of [n, more]) if (x && x.dataset.n !== String(k)) { x.dataset.n = k; x.classList.toggle('pts', k > 0); } } // escolha de variação esperando: número dourado na gaveta e no botão
  }
}
