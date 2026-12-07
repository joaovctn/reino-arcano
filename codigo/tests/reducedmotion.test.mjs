// Respeitar o prefers-reduced-motion do sistema (item 15).
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldAutoCalm } from '../src/core/settings.js';

test('shouldAutoCalm: só liga sozinho na primeira abertura com redução pedida', () => {
  assert.equal(shouldAutoCalm(undefined, true), true); // primeira vez + sistema pede
  assert.equal(shouldAutoCalm(undefined, false), false); // primeira vez, sistema não pede
  assert.equal(shouldAutoCalm(true, true), false); // já ligado: não mexe
  assert.equal(shouldAutoCalm(false, true), false); // desligado de propósito: respeita a escolha
  assert.equal(shouldAutoCalm(false, false), false);
});

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: boot liga o modo calmo antes de aplicar a acessibilidade', () => {
  const iCalm = main.indexOf("settings.calm = true; saveSettings()");
  const iApply = main.indexOf('applyAccess()', iCalm);
  assert.ok(iCalm > 0, 'falta ligar settings.calm no boot');
  assert.ok(main.includes("matchMedia('(prefers-reduced-motion: reduce)')"), 'falta checar o sistema');
  assert.ok(iApply > iCalm, 'o modo calmo tem de ser ligado antes do applyAccess()');
  assert.ok(main.includes("toast('🕶️ Modo calmo ativado'"), 'falta avisar o jogador');
});
