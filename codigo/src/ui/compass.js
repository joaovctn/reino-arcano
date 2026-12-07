// Bússola no topo da tela (item 20): faixa com os pontos cardeais e marcadores do
// objetivo (★), do chefe (👑) e do amigo no coop (👥). Puro, sem DOM: renderCompass
// recebe o elemento e os alvos e desenha a faixa.
// Convenção igual à do indicador de dano do HUD (hud.js) e à legenda de som (access.js):
// relAngle = yaw + π − atan2(dx, dz), positivo = à direita de quem olha. Norte = −Z.
export const HALF_WINDOW = Math.PI * 5 / 12; // ±75° visíveis na faixa
export const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
export const relAngle = (yaw, px, pz, tx, tz) => wrapAngle(yaw + Math.PI - Math.atan2(tx - px, tz - pz));
export const headingDeg = yaw => ((-yaw * 180 / Math.PI) % 360 + 360) % 360; // 0 = N (−Z), 90 = L (+X)
export const bearingDeg = (px, pz, tx, tz) => ((Math.atan2(tx - px, -(tz - pz)) * 180 / Math.PI) + 360) % 360;
const CARDINALS = { pt: ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
export const cardinalLabel = (deg, lang = 'pt') => CARDINALS[lang] ? CARDINALS[lang][Math.round((((deg % 360) + 360) % 360) / 45) % 8] : CARDINALS.pt[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
// posiciona os marcadores na faixa: rel em radianos → left 0–100%; fora da janela some
export function compassLayout(heading, marks) {
  const out = [];
  for (const m of marks) {
    const rel = wrapAngle((m.bearing - heading) * Math.PI / 180);
    if (Math.abs(rel) > HALF_WINDOW) continue;
    out.push({ ...m, left: 50 + rel / HALF_WINDOW * 50 });
  }
  return out;
}
// el: #compass; targets: [{ x, z, icon, cls }]; lang: 'pt' | 'en'
export function renderCompass(el, yaw, px, pz, targets, lang = 'pt') {
  const heading = headingDeg(yaw);
  const marks = [];
  for (let i = 0; i < 8; i++) marks.push({ bearing: i * 45, html: cardinalLabel(i * 45, lang), cls: 'card' });
  for (const t of targets) marks.push({ bearing: bearingDeg(px, pz, t.x, t.z), html: t.icon, cls: t.cls || '' });
  el.innerHTML = '<span class="needle">▼</span>' + compassLayout(heading, marks)
    .map(m => `<span class="cmp ${m.cls}" style="left:${m.left.toFixed(1)}%">${m.html}</span>`).join('');
}
