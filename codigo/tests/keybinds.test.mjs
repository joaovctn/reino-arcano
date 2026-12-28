// Remapeamento de teclas e botões do controle (item 2): padrões, rótulos e fiação.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESERVED_CODES } from '../src/core/keymap.js';
import { DEFAULT_KEYS, DEFAULT_PAD, PAD_ACTIONS, keyLabel, padButton, padLabel, settings, spellKey } from '../src/core/settings.js';

test('DEFAULT_KEYS cobre as 18 magias de tecla', () => {
  assert.deepEqual(Object.keys(DEFAULT_KEYS).sort(), ['blink', 'cataclysm', 'grab', 'heal', 'horizon', 'ice', 'meteor', 'pillar', 'quake', 'rockfall', 'roots', 'shield', 'singularity', 'slash', 'spikes', 'storm', 'tornado', 'wave']);
  assert.equal(DEFAULT_KEYS.meteor, 'Digit1');
  assert.equal(DEFAULT_KEYS.roots, 'Digit9');
  assert.equal(DEFAULT_KEYS.pillar, 'Digit0'); // Pilar de Pedra (item 29): o 0 era a única tecla livre
  assert.equal(DEFAULT_KEYS.slash, 'KeyI'); // Corte: tecla livre, não reservada (I não está em RESERVED)
  assert.equal(DEFAULT_KEYS.heal, 'KeyO'); // Cura em área: tecla O, livre
});

test('spellKey: volta ao padrão quando o save não tem a tecla', () => {
  const keep = settings.keys.meteor;
  delete settings.keys.meteor;
  assert.equal(spellKey('meteor'), 'Digit1');
  settings.keys.meteor = keep;
});

test('spellKey: respeita a tecla remapeada', () => {
  const keep = { ...settings.keys };
  settings.keys.meteor = 'KeyQ'; settings.keys.wave = 'KeyW';
  assert.equal(spellKey('meteor'), 'KeyQ');
  assert.equal(spellKey('wave'), 'KeyW');
  settings.keys = keep;
});

test('keyLabel: mostra a tecla de forma legível', () => {
  assert.equal(keyLabel('Digit1'), '1');
  assert.equal(keyLabel('KeyQ'), 'Q');
  assert.equal(keyLabel('Space'), 'Espaço');
  assert.equal(keyLabel('ArrowUp'), '↑');
  assert.equal(keyLabel('Numpad3'), 'Num 3');
  assert.equal(keyLabel(''), '—');
});

test('DEFAULT_PAD cobre as 16 ações do controle e padButton volta ao padrão', () => {
  assert.equal(PAD_ACTIONS.length, 16);
  for (const [id] of PAD_ACTIONS) assert.equal(typeof DEFAULT_PAD[id], 'number', 'sem padrão: ' + id);
  const keep = settings.pad.jump;
  delete settings.pad.jump;
  assert.equal(padButton('jump'), 0);
  settings.pad.jump = keep;
});

test('padLabel: nomes conhecidos e genérico para o resto', () => {
  assert.equal(padLabel(0), 'A');
  assert.equal(padLabel(3), 'Y');
  assert.equal(padLabel(12), '↑');
  assert.equal(padLabel(99), 'Botão 99');
});

// Fiação: nada de Digit1–Digit9 fixo no jogador nem índice fixo no controle.
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
test('player.js usa o mapa das settings, não teclas fixas', () => {
  assert.ok(player.includes('spellKey(id)'), 'player.js devia consultar spellKey');
  assert.ok(!player.includes("Digit1: 'meteor'"), 'mapa fixo Digit1–Digit9 ainda existe');
});
const access = readFileSync(new URL('../src/ui/access.js', import.meta.url), 'utf8');
test('access.js usa padButton, não índices fixos', () => {
  assert.ok(access.includes("padButton('meteor')"), 'controle devia consultar padButton');
  assert.ok(!/tap\(\d+\)/.test(access), 'ainda há tap(<número>) fixo no controle');
});
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('settings tem a seção de remapeamento', () => {
  for (const id of ['keybinds', 'padbinds', 'bindreset']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});

// Correções da revisão em tempo real (I3, I4, I5).
const kb = readFileSync(new URL('../src/ui/keybinds.js', import.meta.url), 'utf8');
test('I3: captura morre quando Configurações fecha', () => assert.ok(kb.includes("if ($('setov').hidden) { capturing = null;"), 'captura devia checar setov'));
test('I4: teclas reservadas são recusadas', () => {
  assert.ok(kb.includes("RESERVED"), 'falta a lista de teclas reservadas');
  assert.ok(kb.includes("RESERVED.has(e.code)"), 'captura devia recusar tecla reservada');
  assert.ok(RESERVED_CODES.has('KeyF') && RESERVED_CODES.has('KeyW') && RESERVED_CODES.has('Space'), 'WASD, Espaço e F deviam ser reservados');
});
test('I5: botão do controle troca como as teclas', () => assert.ok(kb.includes('settings.pad[other] = padButton(id)'), 'remap do controle devia trocar com quem tinha o botão'));

test('M11: KeyY (ping) é reservada', () => assert.ok(RESERVED_CODES.has('KeyY'), 'KeyY devia estar na lista de reservadas'));

// Bug da Tempestade: o disparo contínuo usava keys.Digit5 fixo (e Nevasca/Escudo
// Digit6/Digit7), ignorando o remapeamento — remarcar a tecla em Configurações não
// mudava nada. Agora tudo passa por keys[spellKey(...)]. A seleção de perk em
// hud.js continua com Digit1-3 fixos — é escolha de carta, não magia.
const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
test('spells.js: Tempestade, Nevasca e Escudo respeitam a tecla remapeada', () => {
  assert.ok(spells.includes("keys[spellKey('storm')]"), 'a Tempestade devia ler keys[spellKey(storm)]');
  assert.ok(spells.includes("keys[spellKey('ice')]"), 'a Nevasca devia ler keys[spellKey(ice)]');
  assert.ok(spells.includes("keys[spellKey('shield')]"), 'o Escudo devia ler keys[spellKey(shield)]');
});

test('spells.js: nenhum atalho fixo de magia (DigitN) restante', () => {
  assert.ok(!/keys\.Digit\d/.test(spells), 'ainda há keys.DigitN fixo em spells.js');
  assert.ok(!/keys\.Key\d/.test(spells), 'ainda há keys.Key<N> fixo em spells.js');
  assert.ok(spells.includes("import { DEFAULT_KEYS, keyLabel, settings, spellKey } from '../core/settings.js';") || spells.includes('spellKey'), 'spells.js devia importar o spellKey');
});
