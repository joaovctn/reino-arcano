import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { PACK, PACK_FILES } from '../src/core/sfx_table.js';
const url = p => new URL('../' + p, import.meta.url), s = readFileSync(url('src/core/samples.js'), 'utf8');
test('o pacote de sons existe, é leve e a tabela não sobrepõe ninguém', () => {
  for (const g in PACK_FILES) { assert.ok(existsSync(url('public/' + PACK_FILES[g]))); assert.ok(statSync(url('public/' + PACK_FILES[g])).size < 700e3, g); const all = Object.values(PACK).filter(p => p[0] === g).flatMap(p => p[1]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < all.length; i++) assert.ok(all[i][0] > all[i - 1][0] + all[i - 1][1], g + ' sobreposto em ' + all[i][0]); }
});
test('todo som tocado existe na tabela e tem volume na mesa', () => { const mix = s.slice(s.indexOf('MIX = {'), s.indexOf('};')); for (const m of s.matchAll(/smp\('(\w+)'/g)) { assert.ok(PACK[m[1]], m[1]); assert.match(mix, new RegExp(m[1] + ':')); } const usa = s + readFileSync(url('src/magic/spells.js'), 'utf8'); for (const k in PACK) assert.match(usa, new RegExp(`'${k}'|PACK\\.${k}`), k + ' não é usado'); });
test('sem o arquivo, toca o som calculado', () => { assert.match(s, /if \(!S \|\| !c\) return false/); assert.match(s, /=== false\) return old\?\.\(/); });
test('transação manual roda dentro da estratégia de repetição (senão o Postgres recusa e a conta não é apagada)', () => {
  const p = readFileSync(url('api/src/ReinoArcano.Api/Program.cs'), 'utf8'); assert.match(p, /EnableRetryOnFailure/); for (const m of p.matchAll(/BeginTransactionAsync/g)) assert.ok(p.slice(Math.max(0, m.index - 160), m.index).includes('CreateExecutionStrategy().ExecuteAsync'));
});
