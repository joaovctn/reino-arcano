import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { ALL_LINES, LINE_ACTS, LINE_FLAGS, PLACES, RESIDENTS, residentAt, talkFlags, talkLines } from '../src/world/residents_calc.js'; import { ROUTES } from '../src/world/residents_routes.js'; import { blockedAt, clearLine, routes } from '../tools/rotas.mjs';
import { FAC_AT, FAC_RANKS, facBar, facRank, healthLine, healthSeries, healthState, niceTop } from '../src/online/factions_calc.js';
import { PAD, SKILL, SPOTS, magePages, nearestButton, padScale } from '../src/ui/combat_pad_calc.js';
const cs = f => fs.readFileSync(new URL('../api/src/ReinoArcano.Api/' + f, import.meta.url), 'utf8'), life = cs('World/WorldData.Life.cs');

test('moradores: caminhos gerados estão em dia e nunca atravessam parede', () => {
  assert.deepEqual(ROUTES, routes(), 'rode node tools/rotas.mjs'); for (const [k, w] of Object.entries(ROUTES)) for (let i = 1; i < w.length; i++) assert.ok(clearLine(w[i - 1], w[i]), k); for (const [k, p] of Object.entries(PLACES)) assert.ok(!blockedAt(...p), k);
});
test('moradores: o dia inteiro sem salto, sem empilhar e chegando na hora', () => {
  const step = .02; for (const r of RESIDENTS) { let p = residentAt(r, 0, ROUTES); for (let h = step; h < 24 + step / 2; h += step) { const q = residentAt(r, h % 24, ROUTES); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 1, `${r.id} pulou às ${h.toFixed(2)}`); assert.ok(!blockedAt(q.x, q.z), `${r.id} na parede às ${h.toFixed(2)}`); p = q; } }
  for (let h = 0; h < 24; h += .1) { const s = RESIDENTS.map(r => residentAt(r, h, ROUTES)).filter(p => !p.inside && !p.walk); for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(s[i].x - s[j].x, s[i].z - s[j].z) >= 1.2, `empilhados às ${h.toFixed(1)}`); }
});
test('moradores: de dia e de noite há gente na rua, e a mesma hora dá o mesmo lugar', () => { for (let h = 0; h < 24; h += .5) assert.ok(RESIDENTS.filter(r => !residentAt(r, h, ROUTES).inside).length >= 3, 'vazio às ' + h); assert.deepEqual(residentAt(RESIDENTS[0], 9.3, ROUTES), residentAt(RESIDENTS[0], 9.3, ROUTES)); });
test('moradores: toda atividade tem fala, e as condicionais só aparecem quando valem', () => {
  const c = { hour: 12, level: 1, found: 0, hunts: 0, fac: '', cls: 'mage' }, f = talkFlags(c); for (const k of LINE_FLAGS) assert.ok(k in f, k); for (const r of RESIDENTS) { for (const s of r.day) if (!s[2]) assert.ok(LINE_ACTS[r.id].includes(s[3]), r.id + s[3]); assert.ok(talkLines(r.id, 'anda', c).length); }
  assert.equal(new Set(ALL_LINES).size, ALL_LINES.length); assert.ok(talkLines('nara', 'ouve', { ...c, found: 12 })[0].includes('doze')); assert.ok(!talkLines('nara', 'ouve', { ...c, found: 12 }).some(l => l.includes('comissão')));
});
test('facções: postos iguais aos do servidor', () => {
  assert.ok(life.includes(`FacAt = [${FAC_AT.join(', ')}]`)); assert.equal(FAC_RANKS.length, FAC_AT.length + 1); assert.equal(facRank(0), 0); assert.equal(facRank(249), 0); assert.equal(facRank(250), 1); assert.equal(facRank(99999), 4); assert.deepEqual(facBar(575), { r: 1, k: .5, next: 900 }); assert.equal(facBar(5000).k, 1);
});
test('saúde: estados, buracos na linha e escala', () => {
  assert.equal(healthState('tick', 10), 'ok'); assert.equal(healthState('tick', 40), 'warn'); assert.equal(healthState('tick', 90), 'bad'); const end = Date.UTC(2026, 11, 25, 12, 10, 30), mins = [{ at: '2026-12-25T12:08:00Z', p: 3 }, { at: '2026-12-25T12:10:00Z', p: 5 }], s = healthSeries(mins, 'p', end, 4); assert.deepEqual(s, [null, 3, null, 5]);
  assert.equal((healthLine(s, 300, 60, 5).match(/M/g) || []).length, 2); assert.equal(healthLine([null, null], 300, 60, 5), ''); assert.equal(niceTop(3), 5); assert.equal(niceTop(100), 100); assert.equal(niceTop(130), 200);
});
test('saúde: rota só para administrador e sem mensagem de erro crua', () => { const p = cs('Program.cs'); assert.ok(/adm\.MapGet\("\/health"/.test(p)); assert.ok(p.includes('MapGroup("/api/admin").RequireAuthorization("admin")')); assert.ok(!/e\.Message/.test(cs('World/Health.cs'))); assert.ok(p.includes('app.MapGet("/health", () => Results.Ok(new { ok = true }));'), 'a rota pública continua sem números'); });
test('conjunto de ataque: nenhum botão encosta no outro e todos passam de 40 px até no celular pequeno', () => {
  const b = SPOTS.map(([r, d, s]) => ({ x: PAD - r - s / 2, y: PAD - d - s / 2, r: s / 2 })); for (let i = 0; i < b.length; i++) { assert.ok(b[i].x - b[i].r >= -1 && b[i].y - b[i].r >= -1); for (let j = 0; j < i; j++) assert.ok(Math.hypot(b[i].x - b[j].x, b[i].y - b[j].y) >= b[i].r + b[j].r + 5, i + 'x' + j); }
  for (const [w, h] of [[1280, 720], [844, 390], [667, 375], [390, 844], [360, 640], [320, 568]]) for (const want of [.8, 1, 1.5]) assert.ok(SKILL * padScale(w, h, want) >= 40, `${w}x${h}@${want}`);
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8'); SPOTS.slice(1).forEach(([r, d], i) => assert.ok(css.includes(`.l2-sk-${i}{right:calc(${r}px * var(--ck,1));bottom:calc(${d}px * var(--ck,1))}`), 'o CSS não bate com SPOTS: ' + i));
});
test('toque ao lado vale o botão mais perto, e longe não vale nenhum', () => {
  const l = [{ x: 0, y: 0, r: 30 }, { x: 80, y: 0, r: 30 }]; assert.equal(nearestButton(38, 0, l), 0); assert.equal(nearestButton(43, 0, l), 1); assert.equal(nearestButton(0, 45, l), 0); assert.equal(nearestButton(0, 47, l), -1); assert.equal(nearestButton(5, 5, l), 0);
});
test('arco do mago: páginas de 5, sem repetir, sem trancada, e no online só o que funciona lá', () => {
  const a = magePages(null, () => true); assert.ok(a.every(p => p.length <= 5)); assert.equal(new Set(a.flat()).size, a.flat().length); assert.deepEqual(a[0], ['meteor', 'ice', 'wave', 'tornado', 'slash']); assert.deepEqual(magePages(['storm', 'roots', 'ice'], () => true)[0].slice(0, 2), ['roots', 'ice']); assert.ok(magePages(['storm'], () => true).flat().includes('meteor'), 'barra salva só com o raio não pode esconder o resto');
  const on = magePages(null, () => true, true, ['bow']); assert.equal(on.length, 3); for (const id of ['heal', 'shield']) assert.ok(on[0].includes(id), id + ' na primeira página'); for (const id of ['heal', 'shield']) assert.ok(on.flat().includes(id), id); for (const id of ['grab', 'ex:bow']) assert.ok(!on.flat().includes(id), id); assert.ok(magePages(null, () => true, false, ['bow']).flat().includes('ex:bow')); assert.deepEqual(magePages([], () => false), [[]]);
});
