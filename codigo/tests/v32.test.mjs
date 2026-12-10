import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHRONICLES, PROLOGUE_SLIDES, loreProgress, nearestUnfoundChronicle } from '../src/meta/lore32calc.js';
import { unlockedTitles } from '../src/meta/meta29calc.js';

test('v32.0 lore: 12 Crônicas Perdidas e 4 quadros do Prólogo da Ruptura', () => {
  assert.equal(CHRONICLES.length, 12);
  assert.equal(PROLOGUE_SLIDES.length, 4);
  const ids = new Set(CHRONICLES.map(c => c.id));
  assert.equal(ids.size, 12);
  for (const c of CHRONICLES) {
    assert.ok(c.title.length > 3);
    assert.ok(c.text.length > 40);
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z));
  }
});

test('v32.0 lore: progresso, busca da crônica mais próxima e título Guardião da Memória', () => {
  assert.deepEqual(loreProgress([]), { found: 0, total: 12, pct: 0, complete: false });
  assert.deepEqual(loreProgress(['c01', 'c02', 'c03']), { found: 3, total: 12, pct: 25, complete: false });
  const all = CHRONICLES.map(c => c.id);
  assert.equal(loreProgress(all).complete, true);

  const near = nearestUnfoundChronicle(0, 0, []);
  assert.equal(near.chronicle.id, 'c01');
  assert.equal(nearestUnfoundChronicle(0, 0, all), null);

  const titles = unlockedTitles({ lore: all }, {});
  assert.ok(titles.some(t => t.id === 'lorekeeper'));
});

test('v32.0 integração: Aldric conta os segredos de Malakor e Ignis e menu tem botão de Crônicas', () => {
  const npc = fs.readFileSync(new URL('../src/world/npc.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.match(npc, /Malakor/);
  assert.match(npc, /Ignis/);
  assert.match(html, /id="lorebtn"/);
});
