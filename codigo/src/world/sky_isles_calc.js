// As Ilhas do Céu Partido: o chão lá de cima. Puro, testado no Node. Os números são os mesmos do servidor (WorldData.Sky.cs).
export const SKY_EDGE = 1100, SKY_GATE = { x: -72, z: -135 }, SKY_LV = 30, BRIDGE_W = 3.6;
// [x, z, raio, altura]
export const ISLES = [[1290, -1290, 22, 300], [1356, -1322, 38, 304], [1446, -1290, 40, 309], [1540, -1318, 42, 315], [1624, -1378, 44, 322], [1545, -1512, 94, 330], [1545, -1654, 34, 338], [1425, -1420, 16, 322], [1660, -1560, 15, 327]]; // as duas últimas não têm ponte: só voando
// colunas de vento que levantam quem plana: x, z, raio, altura até onde levam
export const UPDRAFTS = [[1323, -1352, 9, 330], [1437, -1352, 10, 340], [1497, -1396, 9, 344], [1586, -1329, 9, 338], [1648, -1462, 10, 350], [1592, -1606, 9, 356]];
export const GLIDE_S = 13, GLIDE_CLOAK = 9; // segundos no ar (servidor: Data.GlideS e WindCloak)
export const SKY_BRIDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]];
export const RETURN_GATE = { x: 1276, z: -1290 }; // anel de volta, no Cais do Vento
export const inSky = x => x > SKY_EDGE;
export const isleAt = (x, z) => ISLES.findIndex(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// relevo baixo que some perto da borda: as pontes chegam no mesmo nível
export function isleY(i, x, z) { const [cx, cz, r, y] = ISLES[i], d = Math.hypot(x - cx, z - cz), k = 1 - smooth(r * .55, r * .92, d), big = i === 5 ? 1.7 : i === 6 ? -1.6 : 1; return y + k * big * (i === 6 ? 1 : 1.1 * Math.sin(x * .11 + i) * Math.cos(z * .13 - i) + .7 * Math.sin((x + z) * .07 + i * 2)); }
function bridgeAt(x, z, pad = 0) {
  for (const [a, b] of SKY_BRIDGES) { const [ax, az, ar, ay] = ISLES[a], [bx, bz, br, by] = ISLES[b], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = ((x - ax) * dx + (z - az) * dz) / l, s = ((x - ax) * dz - (z - az) * dx) / l; if (t > 0 && t < l && Math.abs(s) < BRIDGE_W + pad) return { a, b, t, s, l, ux: dx / l, uz: dz / l, y: ay + (by - ay) * smooth(ar, l - br, t) }; }
  return null;
}
export function skyY(x, z) { // altura do chão; fora de tudo devolve a altura da ilha mais próxima (ninguém anda ali)
  const i = isleAt(x, z); if (i >= 0) return isleY(i, x, z); const b = bridgeAt(x, z); if (b) return b.y;
  let best = 0, bd = 1e9; ISLES.forEach(([a, c, r], k) => { const d = Math.hypot(x - a, z - c) - r; if (d < bd) { bd = d; best = k; } }); return ISLES[best][3];
}
export const onSky = (x, z) => isleAt(x, z) >= 0 || !!bridgeAt(x, z);
export const onIsles = onSky; // outro nome: online/react.js também exporta um onSky, o do tempo
// segura o herói na beirada: escorrega ao longo dela em vez de cair
export function holdSky(x, z, ox, oz) {
  if (onSky(x, z)) return [x, z]; let best = [ox, oz], bd = 1e9; const tryAt = (a, b) => { const d = Math.hypot(a - x, b - z); if (d < bd) { bd = d; best = [a, b]; } };
  for (const [cx, cz, r] of ISLES) { const d = Math.hypot(x - cx, z - cz) || 1; tryAt(cx + (x - cx) / d * (r - .05), cz + (z - cz) / d * (r - .05)); }
  const b = bridgeAt(x, z, 6); if (b) { const s = Math.sign(b.s) * (BRIDGE_W - .05), [ax, az] = ISLES[b.a]; tryAt(ax + b.ux * b.t + b.uz * s, az + b.uz * b.t - b.ux * s); } return best;
}
// limite do mundo para qualquer coisa que anda ou salta: lá embaixo é a borda do mapa; lá em cima, a beirada da ilha
export function keepIn(p, from, edge) { if (inSky(from.x)) { const [x, z] = holdSky(p.x, p.z, from.x, from.z); p.x = x; p.z = z; } else { p.x = Math.max(-edge, Math.min(edge, p.x)); p.z = Math.max(-edge, Math.min(edge, p.z)); } return p; }
