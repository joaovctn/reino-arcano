import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
// As contas são puras, mas os arquivos importam o motor 3D: aqui só o trecho da conta é avaliado.
const cut = (f, a, b) => { const s = read(f), i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, f + ': ' + a); return s.slice(i, j).replaceAll('export ', ''); };
test('estação da semana: segue a ordem, vira na segunda e repete em 4 semanas', () => {
  const f = new Function(cut('src/world/season_look.js', 'const ORDER', 'export const LOOKS') + cut('src/world/season_look.js', 'export function weekSeason', 'export const seasonNow') + 'return weekSeason;')(), W = 7 * 864e5, mon = Date.UTC(2026, 11, 28);
  assert.equal(new Date(mon).getUTCDay(), 1); assert.deepEqual([0, 1, 2, 3, 4].map(i => f(mon + i * W)), ['autumn', 'winter', 'spring', 'summer', 'autumn']); assert.equal(f(mon - 1), 'summer'); assert.equal(f(mon + W - 1), 'autumn'); assert.equal(f(mon - 40 * W), 'autumn');
});
test('monstro: o mesmo id dá sempre o mesmo corpo, ids diferentes variam e nada foge do limite', () => {
  const look = new Function(cut('src/enemies/mob_looks.js', 'export const rng01', 'const SHADE') + 'return mobLook;')(), all = Array.from({ length: 400 }, (_, i) => look(i + 1));
  assert.deepEqual(look(77), look(77)); for (const l of all) { assert.ok(l.size >= .9 && l.size <= 1.11); assert.ok(l.dark > .6 && l.dark < 1.35); } assert.ok(new Set(all.map(l => l.size.toFixed(3))).size > 100); assert.ok(all.some(l => l.scars) && all.some(l => !l.scars)); assert.equal(look(5, true).size, 1);
});
test('luz das magias: posição inválida não pode contaminar a tela', () => { const s = read('src/fx/magiclight.js'); assert.match(s, /Number\.isFinite\(p\?\.x/); assert.match(s, /!\(w >= \.01\)/); });
