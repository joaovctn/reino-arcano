// Mapa grande: o reino inteiro com você, regiões, santuários, acampamentos e objetivos.
// @imports-begin
import { HALF, SIZE } from '../world/mapdata.js';
import { getMapBase } from './hud.js';
import { REGIONS } from '../world/regions.js';
import { meta } from '../meta/talents.js';
import { ancientMarks } from '../world/ancient.js';
import { campMarks } from '../world/camps.js';
import { packMarker } from '../world/freeplay.js';
import { mission } from '../meta/missions.js';
import { player } from '../state.js';
import { flatForward } from '../magic/spells.js';
import { requestMarks, wizHouse } from '../world/village2.js';
import { fogGrid, fogPercent, portalOn, portals, seen, tryTravelAt } from '../world/travel.js';
import { tracked } from './questlog.js';
import { tr } from './i18n.js';
import { VAELGOR_RAID } from '../world/raid_boss_calc.js';
import { mapMarks, markSpot } from './marks.js';
// @imports-end
// Reaproveita a mesma imagem do minimapa (getMapBase: o terreno inteiro desenhado uma vez, 256 px)
// esticada; os marcadores são desenhados por cima a cada abertura. Abre com M, voz "mapa" ou tocando
// no minimapa. Não pausa o jogo (é rápido de consultar).

let el = null, fogCv = null;
const P = (x, z, N) => [(x + HALF) / SIZE * N, (z + HALF) / SIZE * N];
export function toggleBigMap() {
  if (el && !el.hidden) { el.hidden = true; return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'bigmap'; document.body.appendChild(el);
    el.style.cssText = 'position:fixed;inset:0;z-index:72;display:grid;place-items:center;background:#05030fd9';
    el.innerHTML = '<div style="display:block;text-align:center;max-width:94vw"><canvas width="720" height="720" style="display:block;margin:0 auto;width:min(82vmin,720px);height:min(82vmin,720px);border-radius:16px;box-shadow:0 0 40px #000;border:2px solid #6d5bd0"></canvas><div style="color:#ddd;font:13px system-ui;margin-top:8px;max-width:min(82vmin,720px);margin-left:auto;margin-right:auto">🔵 você · ◆ Santuário Antigo · 🏰 acampamento (vermelho: inimigo, azul: seu) · 👑 chefe da região · ⚔ bando · ★ objetivo · 🐾 caçada · 🚩 seu destino. Toque no mapa para marcar; toque fora dele ou M para fechar</div></div>';
    // toque no mapa: se caiu perto de um portal liberado, viaja; senão fecha o mapa (como antes)
    el.onclick = e => {
      const cv = el.querySelector('canvas'), r = cv.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        const x = (e.clientX - r.left) / r.width * SIZE - HALF, z = (e.clientY - r.top) / r.height * SIZE - HALF;
        if (tryTravelAt(x, z)) { el.hidden = true; return; } markSpot(x, z); draw(); return; // tocar no mapa marca o destino; tocar de novo nele apaga
      }
      el.hidden = true;
    };
  }
  el.hidden = false; draw();
}
function draw() {
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), N = cv.width, base = getMapBase();
  g.imageSmoothingEnabled = true; if (base) g.drawImage(base, 0, 0, N, N); else { g.fillStyle = '#244'; g.fillRect(0, 0, N, N); }
  // névoa de guerra (world/travel.js): células nunca vistas ficam escuras. Desenhamos a grade 64×64
  // num canvas pequeno e esticamos com suavização: as bordas da névoa ficam macias de graça.
  { const F = fogGrid; fogCv ??= document.createElement('canvas'); fogCv.width = fogCv.height = F; const fg = fogCv.getContext('2d'), img = fg.createImageData(F, F);
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) img.data[(y * F + x) * 4 + 3] = seen(x, y) ? 0 : 225;
    fg.putImageData(img, 0, 0); g.drawImage(fogCv, 0, 0, N, N); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const icon = (x, z, t, size = 22, col) => { const [px, py] = P(x, z, N); g.font = `bold ${size}px system-ui`; if (col) { g.fillStyle = col; } g.lineWidth = 4; g.strokeStyle = '#000a'; g.strokeText(t, px, py); g.fillText(t, px, py); };
  for (const r of REGIONS) { g.fillStyle = '#fff'; icon(r.x, r.z, r.icon, 26, '#fff'); const [px, py] = P(r.x, r.z, N); g.font = 'bold 13px system-ui'; g.strokeText(r.name, px, py + 22); g.fillText(r.name, px, py + 22); if (!meta.regions?.[r.id]) icon(r.x + 40, r.z - 40, '👑', 18, '#fde047'); }
  for (const a of ancientMarks()) icon(a.x, a.z, '◆', 22, '#facc15');
  for (const c of campMarks()) { const [cx, cy] = P(c.x, c.z, N); g.fillStyle = c.won ? '#2563ebcc' : '#dc2626cc'; g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.fill(); icon(c.x, c.z, '🏰', 18, '#fff'); } // círculo: azul = seu, vermelho = inimigo (emoji não aceita cor)
  const pm = packMarker(); if (pm) icon(pm.x, pm.z, '⚔', 20, '#f87171');
  for (const r of requestMarks()) icon(r.x, r.z, r.done ? '?' : '!', 22, r.done ? '#fbbf24' : '#fde047');
  if (wizHouse.g) icon(wizHouse.x, wizHouse.z, '🏠', 20, '#fff');
  if (mission.marker) icon(mission.marker.x, mission.marker.z, '★', 24, '#fde047');
  for (const p of portals()) icon(p.x, p.z, '🌀', portalOn(p.id) ? 24 : 16, '#fff');
  {
    const [vx, vy] = P(VAELGOR_RAID.x, VAELGOR_RAID.z, N);
    g.fillStyle = '#7f1d1dcc'; g.beginPath(); g.arc(vx, vy, 16, 0, 7); g.fill();
    icon(VAELGOR_RAID.x, VAELGOR_RAID.z, '☠️', 22, '#fca5a5');
    g.font = 'bold 11px system-ui'; g.fillStyle = '#fca5a5';
    g.strokeText(VAELGOR_RAID.shortName, vx, vy + 22); g.fillText(VAELGOR_RAID.shortName, vx, vy + 22);
  }
  for (const q of mapMarks()) { if (q.r) { const [qx, qy] = P(q.x, q.z, N); g.fillStyle = 'rgba(249,115,22,.25)'; g.strokeStyle = '#f97316'; g.lineWidth = 2; g.beginPath(); g.arc(qx, qy, q.r / SIZE * N, 0, 7); g.fill(); g.stroke(); } icon(q.x, q.z, q.icon, 22, q.color); }
  const tk = tracked(); if (tk) { const [tx, ty] = P(tk.x, tk.z, N); g.strokeStyle = '#fde047'; g.lineWidth = 3; g.beginPath(); g.arc(tx, ty, 20 + 4 * Math.sin(performance.now() / 200), 0, 7); g.stroke(); }
  g.font = 'bold 14px system-ui'; g.fillStyle = '#fff'; g.lineWidth = 4; g.strokeStyle = '#000a'; const tip = tr(`Explorado: ${fogPercent()}% · toque num 🌀 liberado para viajar`); g.strokeText(tip, N / 2, N - 16); g.fillText(tip, N / 2, N - 16);
  // você: ponto azul com a direção do olhar
  const [px, py] = P(player.x, player.z, N), f = flatForward();
  g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.moveTo(px, py); g.lineTo(px + f.x * 22, py + f.z * 22); g.stroke();
}
