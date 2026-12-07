// Foto: copia o quadro do jogo, junta a camada do HUD e uma marca, e abre o
// @imports-begin
import { $ } from '../core/util.js';
import { S, player } from '../state.js';
import { sound } from '../core/audio.js';
import { vibrate } from './feedback.js';
import { createPhotoState, orbitBy, orbitPose, zoomBy } from './photomath.js';
import { hideQuickbar } from './quickbar.js';
// @imports-end
export const photoMode = createPhotoState();
// câmera orbital do modo foto: posiciona a câmera ao redor do mago (py = altura dos pés dele)
export function orbitCamera(camera, px, py, pz) { const p = orbitPose(photoMode, px, py, pz); camera.position.set(p.pos.x, p.pos.y, p.pos.z); camera.lookAt(p.look.x, p.look.y, p.look.z); }
// Modo foto (item 22): pausa a ação, esconde a interface e deixa a câmera orbitar o mago.
// Entra com a câmera atrás do mago (ângulo = yaw dele); sair devolve a interface e retoma o jogo.
export function enterPhotoMode() {
  if (!S.playing || S.paused || photoMode.on) return false;
  photoMode.on = true; photoMode.angle = player.yaw; photoMode.dist = 7; photoMode.height = 2.2;
  S.paused = true; // congela a ação (o dt vira 0); a tela de pausa NÃO aparece
  $('hudwrap').classList.add('hide'); hideQuickbar(); $('photobar').hidden = false;
  return true;
}
export function exitPhotoMode() {
  if (!photoMode.on) return false;
  photoMode.on = false; S.paused = false;
  $('hudwrap').classList.remove('hide'); $('photobar').hidden = true;
  return true;
}
// compartilhamento do celular (Web Share). No PC, baixa o arquivo.
// Detalhe importante: o WebGL apaga a imagem depois de mostrar o quadro, então a cópia
// tem que acontecer logo depois do render, no mesmo quadro. Por isso o botão só marca
// um pedido e quem tira a foto é o laço principal (takePhotoNow).
export const photo = { want: false };
export function requestPhoto() { photo.want = true; }
export function takePhotoNow(canvas) {
  photo.want = false;
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  g.drawImage($('fx'), 0, 0, c.width, c.height);
  if (!photoMode.on) { // no modo foto a foto sai limpa, sem marca d'água; fora dele, a marca fica
    const k = c.height / 720;
    g.font = `bold ${Math.round(28 * k)}px system-ui`; g.textAlign = 'right'; g.fillStyle = '#0008'; g.fillText('✨ Reino Arcano', c.width - 18 * k + 2, c.height - 22 * k + 2);
    g.fillStyle = '#fde68a'; g.fillText('✨ Reino Arcano', c.width - 18 * k, c.height - 22 * k);
  }
  S.screenFlash = .8; sound.blink?.(); vibrate(30);
  c.toBlob(async blob => {
    if (!blob) return;
    const file = new File([blob], `reino-arcano-${Date.now()}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Reino Arcano', text: 'Olha minha magia no Reino Arcano! https://joaovctn.github.io/reino-arcano/' }); return; }
    } catch { /* cancelou: baixa */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}
