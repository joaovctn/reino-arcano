import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { PACK, PACK_FILE } from '../src/core/sfx_table.js';
const url = p => new URL('../' + p, import.meta.url), s = readFileSync(url('src/core/samples.js'), 'utf8');
test('o pacote de sons existe, é leve e a tabela não sobrepõe ninguém', () => {
  assert.ok(existsSync(url('public/' + PACK_FILE))); assert.ok(statSync(url('public/' + PACK_FILE)).size < 900e3); const all = Object.values(PACK).flat().sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] > all[i - 1][0] + all[i - 1][1], 'sobreposto em ' + all[i][0]);
});
test('todo som tocado existe na tabela e tem volume na mesa', () => { const mix = s.slice(s.indexOf('MIX = {'), s.indexOf('};')); for (const m of s.matchAll(/smp\('(\w+)'/g)) { assert.ok(PACK[m[1]], m[1]); assert.match(mix, new RegExp(m[1] + ':')); } for (const k in PACK) assert.match(s, new RegExp(`'${k}'|PACK\\.${k}`), k + ' não é usado'); });
test('sem o arquivo, toca o som calculado', () => { assert.match(s, /if \(!G\.buf \|\| !L \|\| !c\) return false/); assert.match(s, /=== false\) return old\?\.\(/); });
