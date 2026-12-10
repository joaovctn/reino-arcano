// v27 lote D: LOD (árvores e construções) e tochas opcionais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('árvores: 3º nível (silhueta) além de TREE_FAR', () => {
  const v = src('world/vegetation.js');
  assert.ok(v.includes('export const TREE_FAR'));
  assert.ok(v.includes('tm.far.count = f'));
});
test('construções: lotes longe trocam por caixas instanciadas; desligável', () => {
  const l = src('world/lod.js');
  assert.ok(l.includes('for (const m of b.meshes) m.visible = !far;'));
  assert.ok(l.includes("settings.lod === false"));
  assert.ok(src('main.js').includes('rebuildBatches(); updateLod(dt);'));
});
test('tochas: só ligam com a opção marcada, número fixo de luzes', () => {
  const t = src('world/torches.js');
  assert.ok(t.includes('settings.torches === true'));
  assert.ok(t.includes('const MAXT = 60, NL = 4'));
});
test('sons de ambiente: só prévia, nada no jogo', () => {
  assert.ok(!/ambiente por região|startRegion/.test(src('core/audio.js')));
});
