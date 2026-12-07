// Layout do círculo mágico de runas (fx/impact.js desenha): geometria pura, sem
// canvas, para testar no Node. O círculo tem 512 px (centro 256,256); tudo aqui é
// relativo ao centro, em px — o desenho só translada.
// Referência visual: o vídeo do jogo de magia por gestos — círculo detalhado, com
// dois anéis de runas que giram em sentidos opostos, hexagrama, marcas e estrela
// central. Por isso a textura é dividida em duas camadas ('outer' e 'inner'):
// o runeBurst alterna as camadas e cada uma gira para um lado.
export const CIRCLE_SIZE = 512;
export const RUNE_GLYPHS = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'; // 24 runas do Futhark antigo
// anéis: raio e espessura da linha
export const RINGS = [
  { r: 248, w: 5 }, { r: 232, w: 2 }, { r: 178, w: 3 }, { r: 120, w: 2 }, { r: 60, w: 4 }, { r: 34, w: 2 }
];
// marcas de relógio: {r, n, aCada, comprido, curto, wLongo, wCurto}
export const TICKS = [
  { r: 232, n: 72, every: 6, long: 18, short: 8, wLong: 3, wShort: 1.5 },
  { r: 120, n: 48, every: 4, long: 10, short: 5, wLong: 2, wShort: 1 }
];
// anéis de runas: {r, n, fonte, passo} — passo: de quantas em quantas runas do alfabeto
export const GLYPH_RINGS = [
  { r: 205, n: 24, font: 30, step: 1 },
  { r: 92, n: 12, font: 22, step: 2 }
];
// glifos de um anel: [{glyph, angle}] — o ângulo 0 é o topo (o desenho gira para -r)
export function glyphsOf(ring) {
  const out = [];
  for (let i = 0; i < ring.n; i++) out.push({ glyph: RUNE_GLYPHS[(i * ring.step) % RUNE_GLYPHS.length], angle: i / ring.n * Math.PI * 2 });
  return out;
}
// marcas de um anel de ticks: [{angle, len, w}]
export function ticksOf(spec) {
  const out = [];
  for (let i = 0; i < spec.n; i++) { const big = i % spec.every === 0; out.push({ angle: i / spec.n * Math.PI * 2, len: big ? spec.long : spec.short, w: big ? spec.wLong : spec.wShort }); }
  return out;
}
// hexagrama: dois triângulos (cada um com 4 pontos, fechando no primeiro) no raio r
export function hexagram(r) {
  const tri = off => { const pts = []; for (let i = 0; i <= 3; i++) { const a = off + i / 3 * Math.PI * 2; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r }); } return pts; };
  return [tri(0), tri(Math.PI / 3)];
}
// losangos entre as pontas do hexagrama (raio r, 6 posições, deslocados de 30°)
export const diamondMarks = (r, n = 6) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.PI / 6; return { x: Math.cos(a) * r, y: Math.sin(a) * r, angle: a }; });
// círculos pequenos sobre o hexagrama (raio r, 6 posições, mesmo deslocamento)
export const smallCircles = (r, n = 6) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.PI / 6; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
// estrela de 4 pontas no centro: dois losangos cruzados (raio r, largura 28%)
export function centerStar(r) {
  const w = r * .28;
  const v = [{ x: 0, y: -r }, { x: w, y: 0 }, { x: 0, y: r }, { x: -w, y: 0 }];
  const h = v.map(p => ({ x: -p.y, y: p.x })); // o mesmo losango, girado 90°
  return [v, h];
}

// ---------- desenho (canvas 2D; o layout acima é o que é testado) ----------
// Desenha uma camada do círculo num contexto 2D já criado (centro 256,256).
// 'outer': anéis externos, marcas, runas externas, hexagrama, círculos e losangos.
// 'inner': anéis internos, marcas internas, runas internas e a estrela central.
export function drawRuneLayer(g, layer) {
  g.translate(256, 256); g.strokeStyle = g.fillStyle = '#fff';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  if (layer === 'outer') {
    for (const { r, w } of RINGS.filter(o => o.r >= 120)) ring(r, w);
    for (const t of ticksOf(TICKS[0])) {
      g.lineWidth = t.w; g.beginPath();
      g.moveTo(Math.cos(t.angle) * TICKS[0].r, Math.sin(t.angle) * TICKS[0].r);
      g.lineTo(Math.cos(t.angle) * (TICKS[0].r - t.len), Math.sin(t.angle) * (TICKS[0].r - t.len));
      g.stroke();
    }
    g.font = `bold ${GLYPH_RINGS[0].font}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const { glyph, angle } of glyphsOf(GLYPH_RINGS[0])) { g.save(); g.rotate(angle); g.fillText(glyph, 0, -GLYPH_RINGS[0].r); g.restore(); }
    g.lineWidth = 3;
    for (const tri of hexagram(176)) { g.beginPath(); tri.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.stroke(); }
    for (const { x, y } of smallCircles(150)) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); }
    for (const { x, y, angle } of diamondMarks(178)) {
      g.save(); g.translate(x, y); g.rotate(angle + Math.PI / 2); g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 0); g.lineTo(0, 9); g.lineTo(-6, 0); g.closePath(); g.stroke(); g.restore();
    }
  } else {
    for (const { r, w } of RINGS.filter(o => o.r < 120)) ring(r, w);
    for (const t of ticksOf(TICKS[1])) {
      g.lineWidth = t.w; g.beginPath();
      g.moveTo(Math.cos(t.angle) * TICKS[1].r, Math.sin(t.angle) * TICKS[1].r);
      g.lineTo(Math.cos(t.angle) * (TICKS[1].r - t.len), Math.sin(t.angle) * (TICKS[1].r - t.len));
      g.stroke();
    }
    g.font = `bold ${GLYPH_RINGS[1].font}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const { glyph, angle } of glyphsOf(GLYPH_RINGS[1])) { g.save(); g.rotate(angle); g.fillText(glyph, 0, -GLYPH_RINGS[1].r); g.restore(); }
    g.lineWidth = 2;
    for (const dia of centerStar(24)) { g.beginPath(); dia.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.stroke(); }
  }
}
