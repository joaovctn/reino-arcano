// Regressão do travamento em "Gerando o reino..." (?v=63):
// "Cannot set properties of undefined (setting 'onCast')".
// Causa: coopHooks vivia em magic/spells.js, que importa net/coop.js — o ciclo
// fazia o nível superior de coop.js (coopHooks.onCast = ...) rodar antes de o
// objeto existir, quando a ordem de avaliação mudava no bundle. A correção moveu
// o gancho para magic/coophooks.js, um módulo-folha sem imports.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coopHooks } from '../src/magic/coophooks.js';

const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
const hooks = readFileSync(new URL('../src/magic/coophooks.js', import.meta.url), 'utf8');

// --- o gancho é um módulo-folha ---
test('coophooks.js: folha sem imports, exporta coopHooks com onCast no-op', () => {
  assert.ok(!/^import /m.test(hooks), 'coophooks.js não pode importar nada (senão volta o ciclo)');
  assert.ok(hooks.includes('export const coopHooks'), 'coophooks.js deve exportar coopHooks');
  assert.ok(hooks.includes('onCast:'), 'coopHooks precisa do campo onCast');
});

// --- os dois lados importam da folha, não um do outro ---
test('spells.js: importa coopHooks da folha e não o define', () => {
  assert.ok(spells.includes("import { coopHooks } from './coophooks.js'"), 'spells.js deve importar coopHooks de ./coophooks.js');
  assert.ok(!spells.includes('export const coopHooks'), 'spells.js não pode mais definir coopHooks (o ciclo volta)');
});

test('coop.js: importa coopHooks da folha, não de spells.js', () => {
  assert.ok(coop.includes("import { coopHooks } from '../magic/coophooks.js'"), 'coop.js deve importar coopHooks de ../magic/coophooks.js');
  const spellsImport = coop.match(/import \{([^}]*)\} from '\.\.\/magic\/spells\.js'/);
  assert.ok(spellsImport, 'coop.js deve continuar importando o resto de spells.js');
  assert.ok(!spellsImport[1].split(',').map(s => s.trim()).includes('coopHooks'), 'coopHooks não pode vir de spells.js');
});

// --- o gancho continua ligado (nada de guarda que pule a atribuição) ---
test('coop.js: a atribuição de nível superior coopHooks.onCast existe', () => {
  assert.ok(/^coopHooks\.onCast = /m.test(coop), 'a atribuição coopHooks.onCast = ... tem que existir no nível superior de coop.js');
  assert.ok(coop.includes('noteCoopCast'), 'o gancho deve anotar o lançamento no combo cooperativo');
});

test('spells.js: o canal de gelo continua chamando o gancho', () => {
  assert.ok(spells.includes("coopHooks.onCast('ice'"), 'o fim do canal de gelo deve chamar coopHooks.onCast(\'ice\', ...)');
});

// --- nenhum outro acesso de nível superior entre os dois módulos ---
test('coop.js: nada de nível superior lido/atribuído a partir de spells.js', () => {
  const names = coop.match(/import \{([^}]*)\} from '\.\.\/magic\/spells\.js'/)[1].split(',').map(s => s.trim());
  const topLevel = coop.split('\n').filter(l => /^[A-Za-z_$]/.test(l) && !l.startsWith('import '));
  for (const n of names) {
    const bad = topLevel.filter(l => new RegExp(`^${n}[.=]`).test(l));
    assert.equal(bad.length, 0, `acesso de nível superior a ${n} (de spells.js) em coop.js: ${bad[0] || ''}`);
  }
});

test('spells.js: nada de nível superior lido/atribuído a partir de coop.js', () => {
  const names = spells.match(/import \{([^}]*)\} from '\.\.\/net\/coop\.js'/)[1].split(',').map(s => s.trim());
  const topLevel = spells.split('\n').filter(l => /^[A-Za-z_$]/.test(l) && !l.startsWith('import '));
  for (const n of names) {
    const bad = topLevel.filter(l => new RegExp(`^${n}[.=]`).test(l));
    assert.equal(bad.length, 0, `acesso de nível superior a ${n} (de coop.js) em spells.js: ${bad[0] || ''}`);
  }
});

// --- o módulo-folha carrega e o gancho funciona (a ordem de importação não importa) ---
test('coophooks.js: carrega no Node, onCast é função e a atribuição funciona', () => {
  assert.equal(typeof coopHooks.onCast, 'function');
  const seen = [];
  coopHooks.onCast = (kind, p) => seen.push([kind, p]);
  coopHooks.onCast('ice', { x: 1, z: 2 });
  assert.deepEqual(seen, [['ice', { x: 1, z: 2 }]]);
  coopHooks.onCast = () => {}; // volta ao no-op para não vazar estado entre testes
});
