// Painel ADM / Game Master (GM) v42.0 — exclusivo para contas ADM verificadas ou perfil ADM de teste.
// @imports-begin
import { S, player, stats } from '../state.js';
import { meta, saveMeta } from './talents.js';
import { lvl } from './progress.js';
import { saveSettings, settings } from '../core/settings.js';
import { isAdmin, switchProfileAccount } from './account.js';
import { spawnEnemy } from '../enemies/enemies.js';
import { banner } from '../ui/hud.js';
import { toast } from './achievements.js';
import { sound } from '../core/audio.js';
import { applyHotbar } from '../ui/hotbar.js';
import { DESERT, VOLCANO } from '../world/mapdata.js';
import { groundY } from '../world/buildings.js';
import { mmoRuntime } from './mmo_core.js';
import { adminLegendaryKit } from './gear_mmo.js';
import { gearLook, refreshLiveStats } from './gear.js';
import { travelToRealm } from '../world/realms_mmo.js';
import { V } from '../core/util.js';
import { enterBloodCastle } from '../world/blood_castle.js';
import { spawnTreasureGoblin } from '../world/treasure_goblin.js';
import { openStablesModal, unlockAllMmoMountsAdm } from '../world/mmo_mounts.js';
import { startCastleSiege } from '../world/guild_siege.js';
import { openKarmaModal } from '../world/royal_guards.js';
import { openPartyChatModal } from '../net/coop_social.js';
import { openAssetStudioModal } from '../core/assets3d.js';
import { openHealth } from './health_panel.js';
// @imports-end
// Permite testar progressão, combates, níveis, recursos e teleporte sem atrapalhar a conta de jogador comum.

export const gmState = { god: false, infMana: false, used: false };
const markGm = () => { gmState.used = true; mmoRuntime.gmUsed = true; };

let el = null;

function setPlayerLevel(n) {
  const lv = Math.max(1, Math.min(99, n | 0));
  lvl.level = lv;
  lvl.xp = 0;
  lvl.points = Math.max(lvl.points || 0, lv);
  lvl.statPoints = Math.max(lvl.statPoints || 0, lv);
  markGm();
  saveMeta();
  sound.perk?.();
  toast('🛡️ Painel ADM', `Nível ajustado para ${lv}`);
}

function teleportTo(x, z, label) {
  player.x = x;
  player.z = z;
  player.jump = 0;
  player.vy = 0;
  player.mx = 0;
  player.mz = 0;
  markGm();
  sound.blink?.();
  banner(`🛡️ Teleporte ADM → ${label}`, 2.2);
}

function spawnFront(type) {
  const x = player.x - Math.sin(player.yaw) * 14;
  const z = player.z - Math.cos(player.yaw) * 14;
  const e = spawnEnemy(type, { x, z });
  if (e) {
    markGm();
    toast('🛡️ Invocação ADM', `${type} invocado à frente`);
  }
}

export function openGmPanel() {
  if (!isAdmin()) {
    toast('🔒 Acesso restrito', 'Entre na conta ADM para abrir o Painel GM');
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'gmov';
    el.className = 'overlay';
    document.body.appendChild(el);
  }
  el.hidden = false;
  renderGm();
}

export function toggleGmPanel() {
  if (el && !el.hidden) { el.hidden = true; return; }
  openGmPanel();
}

function renderGm() {
  if (!el) return;
  const gold = meta.gold || 0;
  el.innerHTML = `<div class="mmo-card" style="width:min(540px,94vw);max-height:86vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <h2 style="margin:0">🛡️ Painel ADM (GM)</h2>
      <span class="gold">Nv ${lvl.level} · 🪙 ${gold} · 💎 ${meta.crystals}</span>
    </div>
    <p class="small" style="margin-bottom:10px">Ferramentas exclusivas de teste da conta ADM. O placar online fica bloqueado neste modo.</p>
    <button id="gmhealth" style="width:100%;margin-bottom:10px">🩺 Saúde do servidor</button>
    <h3 class="mmo-sec">⭐ Nível do Personagem</h3>
    <div class="row" style="justify-content:flex-start;margin-bottom:10px">
      <button class="alt" data-lv="1">Nv 1</button>
      <button class="alt" data-dlv="1">+1 Nv</button>
      <button class="alt" data-dlv="5">+5 Nv</button>
      <button class="alt" data-lv="25">Nv 25</button>
      <button class="alt" data-lv="50">Nv 50</button>
    </div>
    <h3 class="mmo-sec">🪙 Recursos & Combate</h3>
    <div class="row" style="justify-content:flex-start;margin-bottom:10px">
      <button class="alt" id="gmgold">+1000 🪙 Ouro</button>
      <button class="alt" id="gmcrys">+500 💎 Cristais</button>
      <button class="alt" id="gmjewels">+10 🔷/🟣 Jóias</button>
      <button class="alt" id="gmgems">+5 🔴🔵🟡 Gemas</button>
      <button class="alt" id="gmpts">+10 Pontos</button>
      <button class="alt" id="gmkit">👑 Kit Cajado +13</button>
      <button class="alt" id="gmkitsw">⚔️ Kit Espada+Escudo +13</button>
      <button class="alt" id="gmkitgr">📖 Kit Grimório+Orbe +13</button>
      <button class="alt" id="gmheal">❤️ Curar 100%</button>
    </div>
    <h3 class="mmo-sec">⚡ Modos de Teste</h3>
    <div class="row" style="justify-content:flex-start;margin-bottom:10px">
      <button class="${gmState.god ? '' : 'alt'}" id="gmgod">${gmState.god ? '✅' : '⬜'} Imortal (God)</button>
      <button class="${gmState.infMana ? '' : 'alt'}" id="gmmana">${gmState.infMana ? '✅' : '⬜'} Mana Infinita</button>
      <button class="${settings.allSpells ? '' : 'alt'}" id="gmall">${settings.allSpells ? '✅' : '⬜'} Todas Magias</button>
    </div>
    <h3 class="mmo-sec">👹 Invocar Inimigos (14 m à frente)</h3>
    <div class="row" style="justify-content:flex-start;margin-bottom:10px">
      <button class="alt" data-sp="wolf">🐺 Lobo</button>
      <button class="alt" data-sp="goblin">👺 Goblin</button>
      <button class="alt" data-sp="orc">👹 Orc</button>
      <button class="alt" data-sp="minotaur">🐂 Minotauro</button>
      <button class="alt" data-sp="abyss_demon">😈 Demônio</button>
      <button class="alt" data-sp="dragon">🐉 Dragão</button>
    </div>
    <h3 class="mmo-sec">🌀 Teleporte entre os 5 Reinos</h3>
    <div class="row" style="justify-content:flex-start;margin-bottom:12px">
      <button class="alt" data-rlm="valdoria">🏰 Valdória (Nv 1–14)</button>
      <button class="alt" data-rlm="borealis">❄️ Borealis (Nv 12–24)</button>
      <button class="alt" data-rlm="tarkan">🏜️ Tarkan (Nv 22–34)</button>
      <button class="alt" data-rlm="abyss">🌋 Abismo (Nv 34–50)</button>
      <button class="alt" data-rlm="lost_tower">🗼 Torre Perdida</button>
      <button class="alt" id="gmbc">🩸 Castelo de Sangue</button>
      <button class="alt" id="gmgob">👺 Goblin Dourado</button>
      <button class="alt" id="gmmnt">🐎 Liberar Montarias</button>
      <button class="alt" id="gmsiege">🏰 Cerco ao Castelo</button>
      <button class="alt" id="gmkarma">⚖️ Karma / PK</button>
      <button class="alt" id="gmchat">💬 Chat & Troca</button>
      <button class="alt" id="gmassets">📦 Estúdio 3D (.glb)</button>
    </div>
    <div class="row" style="justify-content:space-between;margin-top:8px">
      <button class="alt" id="gmplayer">⚔️ Trocar p/ Jogador (Nv 1)</button>
      <button id="gmclose">Fechar</button>
    </div>
  </div>`;

  el.querySelector('#gmhealth').onclick = () => openHealth();
  for (const b of el.querySelectorAll('[data-lv]')) b.onclick = () => { setPlayerLevel(+b.dataset.lv); renderGm(); };
  for (const b of el.querySelectorAll('[data-dlv]')) b.onclick = () => { setPlayerLevel((lvl.level || 1) + +b.dataset.dlv); renderGm(); };
  for (const b of el.querySelectorAll('[data-sp]')) b.onclick = () => { if (S.playing) spawnFront(b.dataset.sp); else toast('🛡️ ADM', 'Entre no mundo primeiro'); };
  for (const b of el.querySelectorAll('[data-rlm]')) b.onclick = () => {
    if (!S.playing) { toast('🛡️ ADM', 'Entre no mundo primeiro'); return; }
    markGm();
    travelToRealm(b.dataset.rlm);
    el.hidden = true;
  };
  el.querySelector('#gmbc').onclick = () => { markGm(); el.hidden = true; enterBloodCastle(); };
  el.querySelector('#gmgob').onclick = () => {
    if (!S.playing) { toast('🛡️ ADM', 'Entre no mundo primeiro'); return; }
    markGm(); el.hidden = true; spawnTreasureGoblin();
  };
  el.querySelector('#gmmnt').onclick = () => {
    unlockAllMmoMountsAdm(); markGm(); sound.perk?.();
    toast('🐎 Montarias ADM', 'Todas as 3 Montarias Blindadas desbloqueadas no Estábulo!');
    el.hidden = true; openStablesModal();
  };
  el.querySelector('#gmsiege').onclick = () => { markGm(); el.hidden = true; startCastleSiege(); };
  el.querySelector('#gmkarma').onclick = () => { el.hidden = true; openKarmaModal(); };
  el.querySelector('#gmchat').onclick = () => { el.hidden = true; openPartyChatModal(); };
  el.querySelector('#gmassets').onclick = () => { el.hidden = true; openAssetStudioModal(); };
  el.querySelector('#gmgold').onclick = () => { meta.gold = (meta.gold || 0) + 1000; markGm(); saveMeta(); renderGm(); };
  el.querySelector('#gmcrys').onclick = () => { meta.crystals = (meta.crystals || 0) + 500; markGm(); saveMeta(); renderGm(); };
  el.querySelector('#gmjewels').onclick = () => {
    meta.jewels ??= { bless: 0, soul: 0 };
    meta.jewels.bless = (meta.jewels.bless || 0) + 10;
    meta.jewels.soul = (meta.jewels.soul || 0) + 10;
    markGm(); saveMeta(); sound.pickup?.();
    toast('🛡️ ADM', '+10 🔷 Bênção e +10 🟣 Alma adicionadas!');
    renderGm();
  };
  el.querySelector('#gmgems').onclick = () => {
    meta.gems ??= { ruby: 0, sapphire: 0, topaz: 0, onyx: 0, emerald: 0 };
    for (const k of ['ruby', 'sapphire', 'topaz', 'onyx', 'emerald']) meta.gems[k] = (meta.gems[k] || 0) + 5;
    markGm(); saveMeta(); sound.pickup?.();
    toast('💎 Gemas ADM', '+5 de cada Gema (Rubi, Safira, Topázio, Ônix e Esmeralda)!');
    renderGm();
  };
  el.querySelector('#gmpts').onclick = () => { lvl.points = (lvl.points || 0) + 10; lvl.statPoints = (lvl.statPoints || 0) + 10; markGm(); saveMeta(); renderGm(); };
  const equipKit = style => {
    meta.eq = adminLegendaryKit(style);
    markGm(); saveMeta(); refreshLiveStats(); gearLook();
    sound.perk?.();
    toast('👑 Kit Lendário +13', 'Todos os 7 slots equipados em 3D no seu herói!');
    renderGm();
  };
  el.querySelector('#gmkit').onclick = () => equipKit('staff');
  el.querySelector('#gmkitsw').onclick = () => equipKit('sword_shield');
  el.querySelector('#gmkitgr').onclick = () => equipKit('grimoire_orb');
  el.querySelector('#gmheal').onclick = () => { stats.hp = stats.maxHp; stats.mp = 100; markGm(); sound.heal?.(V(player.x, groundY(player.x, player.z), player.z)); toast('🛡️ ADM', 'HP e MP restaurados!'); };
  el.querySelector('#gmgod').onclick = () => { gmState.god = !gmState.god; markGm(); renderGm(); };
  el.querySelector('#gmmana').onclick = () => { gmState.infMana = !gmState.infMana; markGm(); renderGm(); };
  el.querySelector('#gmall').onclick = () => { settings.allSpells = !settings.allSpells; markGm(); saveSettings(); applyHotbar(); renderGm(); };
  el.querySelector('#gmplayer').onclick = () => switchProfileAccount('jogador_nv1');
  el.querySelector('#gmclose').onclick = () => { el.hidden = true; };
}
