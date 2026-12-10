// Testes de segurança do cliente (v27.4): XSS na varinha (?wand=) e validação de entradas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wand = readFileSync(new URL('../src/net/wand.js', import.meta.url), 'utf8');

test('wand.js: não coloca ${code} direto no innerHTML (defesa contra XSS refletido)', () => {
  assert.ok(!wand.includes('Conectando ao jogo ${code}…</div>'), 'code não pode entrar no innerHTML');
  assert.ok(wand.includes('status(`Conectando ao jogo ${code}…`)'), 'status deve preencher via textContent');
});

test('wand.js: wandCode valida apenas letras e números (4 a 12 caracteres)', () => {
  assert.ok(wand.includes('/^[A-Z0-9]{4,12}$/i.test(raw)'), 'wandCode precisa validar o formato do código');
});
