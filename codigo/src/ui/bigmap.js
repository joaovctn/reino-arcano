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
import { ISLES, RETURN_GATE, SKY_BRIDGES, inSky, isleAt } from '../world/sky_isles_calc.js';
import { online } from '../online/state.js';
import { NAMES } from '../online/sky_isles.js';
import { onlineOthers } from '../online/world.js';
import { REGION_SPOT, lvRange, regionThreat, threatOf } from '../online/threat_calc.js';
import { riskRings } from '../online/risk.js';
// @imports-end
// Reaproveita a mesma imagem do minimapa (getMapBase: o terreno inteiro desenhado uma vez, 256 px)
// esticada; os marcadores são desenhados por cima a cada abertura. Abre com M, voz "mapa" ou tocando
// no minimapa. Não pausa o jogo (é rápido de consultar).

let el = null, fogCv = null;
const riskRing = (g, x, y, R) => { g.save(); g.fillStyle = 'rgba(239,68,68,.16)'; g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.setLineDash([9, 6]); g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke(); g.restore(); };
const P = (x, z, N) => [(x + HALF) / SIZE * N, (z + HALF) / SIZE * N];
export function toggleBigMap() {
  if (el && !el.hidden) { el.hidden = true; return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'bigmap'; document.body.appendChild(el);
    el.style.cssText = 'position:fixed;inset:0;z-index:72;display:grid;place-items:center;background:#05030fd9';
    el.innerHTML = '<div style="display:block;text-align:center;max-width:94vw"><canvas width="720" height="720" style="display:block;margin:0 auto;width:min(82vmin,720px);height:min(82vmin,720px);border-radius:16px;box-shadow:0 0 40px #000;border:2px solid #6d5bd0"></canvas><div style="color:#ddd;font:13px system-ui;margin-top:8px;max-width:min(82vmin,720px);margin-left:auto;margin-right:auto">🔵 você · ◆ Santuário Antigo · 🏰 acampamento (vermelho: inimigo, azul: seu) · 👑 chefe da região · ⚔ bando · ★ objetivo · 🐾 caçada · 🚩 seu destino · ⚠️ círculo vermelho: terra de risco · 💰 seu espólio. Toque no mapa para marcar; toque fora dele ou M para fechar</div></div>';
    // toque no mapa: se caiu perto de um portal liberado, viaja; senão fecha o mapa (como antes)
    el.onclick = e => {
      if (inSky(player.x)) { el.hidden = true; return; }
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
// lá em cima o mapa é outro: as sete ilhas, as pontes, quem mora em cada uma e o anel de volta
const SKY_BOX = { x: 1226, z: -1700, s: 480 }, S2 = (x, z, N) => [(x - SKY_BOX.x) / SKY_BOX.s * N, (z - SKY_BOX.z) / SKY_BOX.s * N], hash = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
function drawSky() {
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), N = cv.width, k = N / SKY_BOX.s, bg = g.createRadialGradient(...S2(1545, -1690, N), 20, N / 2, N / 2, N * .8); bg.addColorStop(0, '#05030a'); bg.addColorStop(.3, '#2a1a48'); bg.addColorStop(1, '#46587c'); g.fillStyle = bg; g.fillRect(0, 0, N, N); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 46; i++) { const x = hash(i) * N, y = hash(i + 60) * N, r = 30 + hash(i + 120) * 70, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(210,222,245,.10)'); q.addColorStop(1, 'rgba(210,222,245,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (const [a, b] of SKY_BRIDGES) { for (const [w, c] of [[11, '#1b1a26'], [7, '#a59c90']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...S2(ISLES[a][0], ISLES[a][1], N)); g.lineTo(...S2(ISLES[b][0], ISLES[b][1], N)); g.stroke(); } }
  const TINT = ['#6f8f78', '#7488a4', '#a3997f', '#a97c62', '#6a4c48', '#77709a', '#34244f', '#8f8a70', '#6d8088']; ISLES.forEach(([x, z, r], i) => { const [px, py] = S2(x, z, N), R = r * k, rim = (e, c, dy = 0) => { g.fillStyle = c; g.beginPath(); for (let s = 0; s <= 60; s++) { const a = s / 60 * 6.283, q = (R + e) * (1 + .035 * Math.sin(a * 3 + i) + .022 * Math.sin(a * 7 + i * 2) + .012 * Math.sin(a * 17)); g.lineTo(px + Math.cos(a) * q, py + dy + Math.sin(a) * q); } g.fill(); }; rim(5, 'rgba(0,0,0,.35)', 9); rim(4, '#2b2734', 5); rim(3, '#57505f'); rim(0, TINT[i]); const l = g.createRadialGradient(px - R * .3, py - R * .4, R * .1, px, py, R); l.addColorStop(0, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = l; g.beginPath(); g.arc(px, py, R, 0, 7); g.fill(); });
  const text = (t, x, y, size, col) => { g.font = `bold ${size}px system-ui`; g.lineWidth = 4; g.strokeStyle = '#000b'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
  for (const a of riskRings()) if (inSky(a.x)) { const [ax, ay] = S2(a.x, a.z, N); riskRing(g, ax, ay, a.r * k + 7); text('⚠️', ax + (a.r * k + 7) * .71, ay - (a.r * k + 7) * .71, 20, '#fff'); } // v170: terra de risco
  const LV = {}; for (const c of online.cat?.camps || []) if (inSky(c.x)) { const i = isleAt(c.x, c.z); LV[i] = [Math.min(LV[i]?.[0] ?? 999, c.lv), Math.max(LV[i]?.[1] ?? 0, c.lv)]; const [px, py] = S2(c.x, c.z, N); text(c.boss ? '👑' : '•', px, py, c.boss ? 26 : 22, '#fca5a5'); }
  NAMES.forEach((n, i) => { const [x, z, r] = ISLES[i], [px, py] = S2(x, z, N), y = py + (i === 5 ? r * k * .1 : i === 6 ? r * k + 18 : i % 2 ? -r * k - 34 : r * k + 18), t = tr(n), w = t.length * 5.6 + 8, X = Math.max(w, Math.min(N - w, px)); text(t, X, y, 20, '#fff'); if (LV[i]) { const th = threatOf(Math.round((LV[i][0] + LV[i][1]) / 2), online.me?.lv || 1, online.cat); text(th.sym + ' ' + (LV[i][0] === LV[i][1] ? `Nv ${LV[i][0]}` : `Nv ${LV[i][0]} a ${LV[i][1]}`), X, y + 23, 18, th.color); } }); // v167: a cor do perigo para mim
  { const [px, py] = S2(RETURN_GATE.x, RETURN_GATE.z, N); text('🌀', px, py, 20, '#fff'); } for (const q of mapMarks()) if (inSky(q.x)) { const [qx, qy] = S2(q.x, q.z, N); if (q.r) { g.fillStyle = 'rgba(249,115,22,.25)'; g.strokeStyle = '#f97316'; g.lineWidth = 2; g.beginPath(); g.arc(qx, qy, q.r * k, 0, 7); g.fill(); g.stroke(); } text(q.icon, qx, qy, 22, q.color); }
  for (const o of onlineOthers().values()) if (o.g.visible) { const [ox, oy] = S2(o.g.position.x, o.g.position.z, N); g.fillStyle = '#4ade80'; g.beginPath(); g.arc(ox, oy, 6, 0, 7); g.fill(); }
  const gl = online.goal; if (gl && inSky(gl.x)) { const [tx, ty] = S2(gl.x, gl.z, N); g.strokeStyle = '#fde047'; g.lineWidth = 3; g.beginPath(); g.arc(tx, ty, 18, 0, 7); g.stroke(); }
  text(tr('Ilhas do Céu Partido · toque para fechar'), N / 2, 26, 18, '#fff'); if (riskRings().some(a => inSky(a.x))) text(`⚠️ ${tr('círculo vermelho: terra de risco')}`, N / 2, 48, 16, '#fca5a5'); const [px, py] = S2(player.x, player.z, N), f = flatForward(); g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(px, py); g.lineTo(px + f.x * 22, py + f.z * 22); g.stroke();
}
function draw() {
  if (inSky(player.x)) { drawSky(); return; }
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), N = cv.width, base = getMapBase();
  g.imageSmoothingEnabled = true; if (base) g.drawImage(base, 0, 0, N, N); else { g.fillStyle = '#244'; g.fillRect(0, 0, N, N); }
  // névoa de guerra (world/travel.js): células nunca vistas ficam escuras. Desenhamos a grade 64×64
  // num canvas pequeno e esticamos com suavização: as bordas da névoa ficam macias de graça.
  { const F = fogGrid; fogCv ??= document.createElement('canvas'); fogCv.width = fogCv.height = F; const fg = fogCv.getContext('2d'), img = fg.createImageData(F, F);
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) img.data[(y * F + x) * 4 + 3] = seen(x, y) ? 0 : 225;
    fg.putImageData(img, 0, 0); g.drawImage(fogCv, 0, 0, N, N); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const icon = (x, z, t, size = 22, col) => { const [px, py] = P(x, z, N); g.font = `bold ${size}px system-ui`; if (col) { g.fillStyle = col; } g.lineWidth = 4; g.strokeStyle = '#000a'; g.strokeText(t, px, py); g.fillText(t, px, py); };
  if (!online.on) for (const r of REGIONS) { g.fillStyle = '#fff'; icon(r.x, r.z, r.icon, 26, '#fff'); const [px, py] = P(r.x, r.z, N); g.font = 'bold 13px system-ui'; g.strokeText(r.name, px, py + 22); g.fillText(r.name, px, py + 22); if (!meta.regions?.[r.id]) icon(r.x + 40, r.z - 40, '👑', 18, '#fde047'); }
  // v167: no mundo online, a faixa de nível de cada região com a cor do perigo para mim, e cada acampamento com o símbolo dele
  if (online.on && online.cat?.regions) {
    const my = online.me?.lv || 1, lvOf = c => c.lv || online.cat.mobs?.find(m => m.id === c.mob)?.lv || 1, u = N / Math.max(120, cv.getBoundingClientRect().width), fs = Math.round(Math.max(14, 11 * u)), cs = Math.round(Math.max(15, 9 * u)); // o mapa encolhe no celular: a letra cresce junto para dar 11 px na tela
    for (const c of online.cat.camps || []) { if (inSky(c.x)) continue; const th = threatOf(lvOf(c), my, online.cat), [cx, cy] = P(c.x, c.z, N); g.font = `bold ${cs}px system-ui`; g.lineWidth = 3; g.strokeStyle = '#000c'; g.fillStyle = th.color; g.strokeText(c.boss ? '👑' : th.sym, cx, cy); g.fillText(c.boss ? '👑' : th.sym, cx, cy); }
    for (const r of online.cat.regions) { const at = REGION_SPOT[r.id], th = regionThreat(r.lv, my, online.cat); if (!at || !th) continue; const [px, py] = P(at[0], at[1], N), l1 = `${r.icon} ${tr(r.name)}`, l2 = `${th.sym} ${tr(lvRange(r.lv))} · ${tr(th.label)}`; g.font = `bold ${fs}px system-ui`; const w = Math.max(g.measureText(l1).width, g.measureText(l2).width) + fs, h = fs * 2.5, X = Math.max(w / 2 + 4, Math.min(N - w / 2 - 4, px)); g.fillStyle = 'rgba(8,9,14,.82)'; g.fillRect(X - w / 2, py - h / 2, w, h); g.strokeStyle = th.color; g.lineWidth = 2; g.strokeRect(X - w / 2, py - h / 2, w, h); g.fillStyle = '#f3e8d2'; g.fillText(l1, X, py - fs * .55); g.fillStyle = th.color; g.fillText(l2, X, py + fs * .6); }
  }
  // v170: terra de risco: borda vermelha tracejada e o nome com a faixa de nível na cor do perigo para mim
  for (const a of riskRings()) { if (inSky(a.x)) continue; const [ax, ay] = P(a.x, a.z, N), R = Math.max(12, a.r / SIZE * N), fs = Math.round(Math.max(13, 10 * N / Math.max(120, cv.getBoundingClientRect().width))), t = `⚠️ ${tr(a.name)} · ${a.sym} ${tr(lvRange(a.lv))}`; riskRing(g, ax, ay, R); g.font = `bold ${fs}px system-ui`; const w = g.measureText(t).width + fs, X = Math.max(w / 2 + 4, Math.min(N - w / 2 - 4, ax)), Y = Math.min(N - fs * 2.4, ay + R + fs * 1.1); g.fillStyle = 'rgba(30,6,8,.86)'; g.fillRect(X - w / 2, Y - fs * .8, w, fs * 1.6); g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.strokeRect(X - w / 2, Y - fs * .8, w, fs * 1.6); g.fillStyle = a.color; g.fillText(t, X, Y); }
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
