// O menu do jogo, inteiro, atrás do botão ☰ (e do Esc). Num jogo online não existe "sair para o menu": o mundo é a tela inicial.
// @imports-begin
import { S } from '../state.js';
import { togglePause } from './hud.js';
import { mkBtn, openOnlineChat } from '../online/ui.js';
import { online } from '../online/state.js';
import { $ } from '../core/util.js';
import { openOnlineTravel, realmActions } from '../online/realm.js';
import { toggleBigMap } from './bigmap.js';
import { worldItems } from './quickbar.js';
import { tr } from './i18n.js';
import { account } from '../meta/account.js';
import { openChat } from '../online/chat.js';
// @imports-end
// No mundo online aparece o que é do reino; jogando sozinho, o equivalente de lá (data-solo no index.html).
const HERE = ['gear', 'books', 'quests', 'realms', 'map', 'subclass', 'gems', 'vault', 'market', 'guild', 'trade', 'karma', 'bestiary', 'raidboard', 'secrets', 'stables', 'bloodcastle'];
const leave = () => { if (S.paused) togglePause(); }; // fecha o menu antes: a janela abre por cima do jogo, não do menu
function item(label, go) { return mkBtn(label, () => { leave(); go(); }, 'alt'); }
export function drawGameMenu() {
  const on = online.on, open = S.mode === 'mmorpg', g = $('realmgrid'); g.replaceChildren();
  if (on) for (const x of [['💬 Conversa', () => openChat(true)], ['🌀 Viajar', () => openOnlineTravel()], ['🗺️ Mapa grande', () => toggleBigMap()], ...realmActions()]) g.append(item(x[0], x[1]));
  else if (open) for (const x of worldItems(HERE)) g.append(item(`${x.icon} ${tr(x.name)}`, x.go));
  $('realmsec').hidden = !g.children.length;
  for (const e of $('pause').querySelectorAll('[data-solo]')) e.hidden = on;
  const back = $('quit'); back.hidden = on || !account.token && open; back.textContent = tr(account.token ? '🌐 Voltar ao mundo online' : '🏰 Voltar para Valdória');
  $('solonote').hidden = !on; $('pause').scrollTop = 0;
}
