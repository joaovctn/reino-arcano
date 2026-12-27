import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
test('montado: a tela espera o mesmo que o servidor entre golpes e investidas', () => { const s = read(W + 'Zone.Field.cs'), c = read('src/online/field.js'), [, sw, ln] = s.match(/SwingCd = ([\d.]+), LanceCd = (\d+)/); assert.ok(c.includes(`swingAt = now + ${sw * 1000}`)); assert.ok(c.includes(`lanceAt = now + ${ln * 1000}`)); });
test('todo aviso novo do servidor tem quem mostre', () => { const w = read('src/online/world.js'); for (const k of ['boom', 'plunge', 'ride', 'cart', 'kit', 'insp']) assert.ok(w.includes(`k === '${k}'`), k); });
test('mato não nasce no chão da masmorra', () => { assert.match(read('src/world/grassgpu.js'), /!gpuGrass\.indoor/); assert.match(read('src/main.js'), /gpuGrass\.indoor = /); });
