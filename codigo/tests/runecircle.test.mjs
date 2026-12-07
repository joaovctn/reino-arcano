// Círculo mágico de runas (polimento final): o layout do círculo em funções puras.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CIRCLE_SIZE, GLYPH_RINGS, RINGS, RUNE_GLYPHS, TICKS,
  centerStar, diamondMarks, glyphsOf, hexagram, smallCircles, ticksOf
} from '../src/fx/runecircle.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `esperava ${b}, veio ${a}`);
const onCircle = (p, r) => near(Math.hypot(p.x, p.y), r);

test('o alfabeto tem as 24 runas do Futhark antigo, sem repetir', () => {
  assert.equal(RUNE_GLYPHS.length, 24);
  assert.equal(new Set(RUNE_GLYPHS).size, 24);
  assert.equal(CIRCLE_SIZE, 512);
});

test('anéis: 6 círculos, do maior para o menor, todos dentro do canvas', () => {
  assert.equal(RINGS.length, 6);
  for (let i = 1; i < RINGS.length; i++) assert.ok(RINGS[i].r < RINGS[i - 1].r, 'os anéis descem para dentro');
  assert.ok(RINGS.every(o => o.r + o.w / 2 <= 256), 'nenhum anel sai do canvas');
  assert.deepEqual(RINGS.map(o => o.r), [248, 232, 178, 120, 60, 34]);
});

test('anel externo de runas: as 24 runas, uma por posição, volta completa', () => {
  const g = glyphsOf(GLYPH_RINGS[0]);
  assert.equal(g.length, 24);
  assert.deepEqual(g.map(o => o.glyph).join(''), RUNE_GLYPHS);
  near(g[0].angle, 0);
  near(g[12].angle, Math.PI); // metade da volta
  near(g[23].angle, 23 / 24 * Math.PI * 2);
});

test('anel interno de runas: 12 runas, de 2 em 2, sem repetir', () => {
  const g = glyphsOf(GLYPH_RINGS[1]);
  assert.equal(g.length, 12);
  assert.equal(new Set(g.map(o => o.glyph)).size, 12);
  assert.equal(g[0].glyph, RUNE_GLYPHS[0]);
  assert.equal(g[1].glyph, RUNE_GLYPHS[2]);
  assert.equal(g[11].glyph, RUNE_GLYPHS[22]);
});

test('ticks: 72 fora (longa a cada 6) e 48 dentro (longa a cada 4)', () => {
  const out = ticksOf(TICKS[0]), inn = ticksOf(TICKS[1]);
  assert.equal(out.length, 72);
  assert.equal(inn.length, 48);
  assert.equal(out.filter(t => t.len === 18).length, 12);
  assert.equal(out.filter(t => t.len === 8).length, 60);
  assert.equal(inn.filter(t => t.len === 10).length, 12);
  assert.equal(inn.filter(t => t.len === 5).length, 36);
  near(out[0].angle, 0);
  near(out[36].angle, Math.PI);
});

test('hexagrama: dois triângulos equiláteros no mesmo raio, defasados de 60°', () => {
  const [a, b] = hexagram(176);
  assert.equal(a.length, 4); // fecha no primeiro ponto
  assert.equal(b.length, 4);
  for (const tri of [a, b]) {
    near(tri[3].x, tri[0].x); near(tri[3].y, tri[0].y); // fecha no primeiro ponto (a menos de erro de ponto flutuante)
    for (const p of tri) onCircle(p, 176);
    // lados iguais: equilátero
    const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    near(d(tri[0], tri[1]), d(tri[1], tri[2]));
    near(d(tri[1], tri[2]), d(tri[2], tri[0]));
  }
  // o segundo triângulo é o primeiro girado de 60°
  near(Math.atan2(b[0].y, b[0].x) - Math.atan2(a[0].y, a[0].x), Math.PI / 3);
});

test('losangos e círculos pequenos: 6 posições no raio certo, entre as pontas do hexagrama', () => {
  const d = diamondMarks(178), c = smallCircles(150);
  assert.equal(d.length, 6);
  assert.equal(c.length, 6);
  for (const p of d) onCircle(p, 178);
  for (const p of c) onCircle(p, 150);
  // deslocados de 30° em relação às pontas do hexagrama (0°, 120°, 240°)
  for (const p of d) near((Math.atan2(p.y, p.x) * 180 / Math.PI + 360) % 60, 30);
});

test('estrela central: dois losangos iguais, um girado 90°', () => {
  const [v, h] = centerStar(24);
  assert.equal(v.length, 4);
  assert.equal(h.length, 4);
  assert.deepEqual(v[0], { x: 0, y: -24 });
  assert.deepEqual(v[2], { x: 0, y: 24 });
  assert.deepEqual(h[0], { x: 24, y: 0 });
  assert.deepEqual(h[2], { x: -24, y: 0 });
  assert.ok(Math.abs(v[1].x - 24 * .28) < 1e-9, 'a largura do losango é 28% do raio');
});

// Fiação no impact.js: duas texturas, uma por camada, alternando nos planos do burst.
const impact = readFileSync(new URL('../src/fx/impact.js', import.meta.url), 'utf8');
test('impact.js: duas camadas de runas, alternando e girando em sentidos opostos', () => {
  assert.ok(impact.includes("runeTex('outer')"), 'a camada externa devia existir');
  assert.ok(impact.includes("runeTex('inner')"), 'a camada interna devia existir');
  assert.ok(impact.includes('map: i % 2 ? runeInner : runeOuter'), 'os planos deviam alternar as camadas');
  assert.ok(impact.includes('mesh.userData.dir = i % 2 ? -1 : 1'), 'as camadas deviam girar em sentidos opostos');
  assert.ok(!impact.includes('bigRunes'), 'a textura única antiga não devia restar');
});
