// v143: as teclas das magias do Mago seguem a ordem da barra (1 2 3 … 0 - =), e o exército nasce com os quatro
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), set = R('src/core/settings.js'), hot = R('src/ui/hotbar.js');
test('a fileira de teclas vai de 1 a = em ordem, sem repetir', () => {
  const row = set.match(/KEY_ROW = \[([^\]]+)\]/)[1].split(',').map(s => s.trim().replace(/'/g, '')); assert.deepEqual(row.slice(0, 12), ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal']);
  assert.equal(new Set(row).size, row.length); assert.ok(row.length >= 15, 'cabe a barra inteira do Mago');
});
test('o número vem do lugar na barra e muda quando a barra muda', () => { assert.match(set, /const i = o\.indexOf\(id\); if \(i >= 0\) return KEY_ROW\[i\]/); assert.match(hot, /setKeyOrder\(barKeyOrder\)/); assert.match(hot, /keyCache = null; barKeyOrder\(\); labelKeys\(\)/); });
test('levantar e elo saíram do 0, que agora é a décima magia', () => { for (const f of ['src/online/lift.js', 'src/online/elo.js']) assert.match(R(f), /const KEY = 'KeyR'/); });
test('tecla solta que ficou em cima da fileira não dispara duas magias', () => { assert.match(set, /o\?\.length && KEY_ROW\.includes\(k\)/); assert.match(R('src/ui/keybinds.js'), /KEY_ROW\.includes\(e\.code\)/); });
