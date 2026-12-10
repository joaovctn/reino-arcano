// Celular sem câmera: a partida fica na horizontal (mais espaço para o mundo e os botões).
// @imports-begin
import { settings } from '../core/settings.js';
import { S } from '../state.js';
// @imports-end
// Android (Chrome): só dá para TRAVAR a orientação em tela cheia — então entra em tela cheia e trava
//   em "landscape". Precisa ser chamado logo depois de um toque do jogador (regra do navegador).
// iPhone (Safari): nenhum site pode travar a orientação. Se o celular estiver em pé durante a partida,
//   aparece um aviso pedindo para girar (CSS: só aparece em retrato).
// No menu, solta tudo: o menu funciona bem em pé.
//
// O aviso NUNCA pode bloquear o jogo: antes ele era um overlay de tela cheia (inset:0, z-index:90)
// que ficava por cima do menu de pausa — em retrato, o botão "Jogar com câmera" era inalcançável.
// Agora é uma faixa fina no topo (só ela intercepta toques) e pode ser dispensada com um toque nela
// ou no botão ✕; a dispensa vale até a próxima partida.

export const isPhone = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) && Math.min(screen.width, screen.height) < 820;
// no celular, jogar com a câmera é ruim: "sem câmera" vem ligado por padrão (quem marcar/desmarcar, vale a escolha)
if (settings.noCam === undefined && isPhone()) settings.noCam = true;
// Decisão pura, testável: o aviso só aparece em retrato, durante a partida sem câmera,
// e some quando o jogador dispensa (vale até a próxima partida).
export const rotateMsgVisible = ({ wantLand, portrait, dismissed }) => wantLand && portrait && !dismissed;
let dismissed = false;
function dismissRotateMsg() {
  dismissed = true;
  const m = document.getElementById('rotatemsg');
  if (m) m.classList.add('off'); // CSS: #rotatemsg:not(.off) — some na hora, sem apagar o elemento
}
let style = null;
export async function enterLandscape() {
  if (!isPhone() || (S.landmarker && !settings.noCam)) return; // qualquer partida sem a câmera da mão: com a opção marcada, sem permissão, ou sem câmera
  dismissed = false; // cada partida mostra o aviso de novo, até o jogador dispensar
  if (!style) {
    style = document.createElement('style');
    style.textContent = `#rotatemsg{display:none}@media (orientation:portrait){body.want-land #rotatemsg:not(.off){display:flex;position:fixed;top:0;left:0;right:0;z-index:90;align-items:center;justify-content:center;gap:10px;background:#0d0a1ef2;color:#fff;font:600 15px/1.3 system-ui;text-align:center;padding:10px 12px;cursor:pointer}}
#rotatemsg i{font-style:normal;font-size:28px;animation:rot 1.6s ease-in-out infinite}@keyframes rot{0%,20%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
#rotatemsg button{flex:none;width:30px;height:30px;border-radius:50%;border:1px solid #fff6;background:transparent;color:#fff;font-size:16px;line-height:1;cursor:pointer}`;
    document.head.appendChild(style);
    const m = document.createElement('div'); m.id = 'rotatemsg'; m.innerHTML = '<i>📱</i><span>Gire o celular para a horizontal<small style="display:block;font-weight:400;opacity:.7;font-size:13px">O jogo sem câmera fica melhor deitado</small></span><button type="button" aria-label="Fechar">✕</button>'; m.addEventListener('click', dismissRotateMsg); document.body.appendChild(m); setTimeout(() => m.classList.add('off'), 9000); // some sozinho: não fica cobrindo o status para sempre
  } else {
    const m = document.getElementById('rotatemsg');
    if (m) m.classList.remove('off');
  }
  document.body.classList.add('want-land');
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* iPhone/sem permissão: fica o aviso */ }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* iPhone não deixa: fica o aviso */ }
}
export function leaveLandscape() {
  document.body.classList.remove('want-land');
  try { screen.orientation?.unlock?.(); } catch { /* ok */ }
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* ok */ }
}
