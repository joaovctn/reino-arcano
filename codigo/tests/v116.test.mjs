// v116 — computador: teclado por classe, seta do mouse e desenho mais leve.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { FIXED_CODES, KEYMAP, RESERVED_CODES, classKey, cursorStep, keyAction } from '../src/core/keymap.js';
import { DEFAULT_KEYS } from '../src/core/settings.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), CLS = ['mage', 'warrior', 'archer', 'dark_mage'];
test('B abre a mochila em todas as classes', () => { for (const c of CLS) assert.equal(keyAction('KeyB', c)?.id, 'bag', c); });
test('cada tecla faz uma coisa só em cada classe', () => {
  for (const c of CLS) { const used = [...FIXED_CODES, ...KEYMAP.filter(k => keyAction(k.code, c) === k).map(k => k.code), ...(c === 'mage' ? Object.values(DEFAULT_KEYS) : [])]; assert.equal(new Set(used).size, used.length, `${c}: ${used.filter((k, i) => used.indexOf(k) !== i)}`); }
});
test('todo mapa de teclas fora do mago é proibido para magia', () => { for (const k of Object.values(DEFAULT_KEYS)) assert.ok(!RESERVED_CODES.has(k), k); });
test('magia de mago e poder antigo não saem com outra classe', () => {
  const p = src('player.js'), kd = p.slice(p.indexOf("addEventListener('keydown'"), p.indexOf("addEventListener('keyup'"));
  assert.ok(kd.includes("curCls.id === 'mage' && Object.keys(DEFAULT_KEYS)"));
  const stop = kd.indexOf('if (realm) return;'); assert.ok(stop > 0); for (const old of ['castRune(', 'triggerRewind(', 'castBlackHole(', 'openEpic37Modal(', 'castForged(']) assert.ok(kd.indexOf(old) > stop, old + ' roda no reino');
});
test('teclas 1 a 9 seguem a ordem da barra', () => { assert.deepEqual(classKey('Digit1'), { kind: 'skill', i: 0 }); assert.deepEqual(classKey('Digit7'), { kind: 'slot', i: 1 }); assert.equal(classKey('Digit9').kind, 'supreme2'); assert.equal(classKey('KeyB'), null); });
test('a seta aparece com a janela e volta quando ela fecha', () => {
  assert.deepEqual(cursorStep({ win: true, locked: true, why: '' }), { why: 'win', act: 'free' });
  assert.deepEqual(cursorStep({ win: false, locked: false, why: 'win' }), { why: '', act: 'lock' });
  assert.deepEqual(cursorStep({ win: false, locked: false, why: 'tab' }), { why: 'tab', act: '' }, 'soltou com Tab: fica solta');
  assert.deepEqual(cursorStep({ win: false, locked: true, why: '' }), { why: '', act: '' });
});
test('todo botão com selo existe no jogo', () => {
  const all = ['ui/quickbar.js', 'online/ui.js', 'meta/rpg_state.js', 'online/companions.js', 'ui/hotbar.js', 'world/mmo_mounts.js', 'ui/pc_keys.js', 'index.html'].map(src).join('\n');
  for (const k of KEYMAP.filter(k => k.sel)) { const id = /data-q="(\w+)"|data-pk="(\w+)"|#(\w+)$/.exec(k.sel).slice(1).find(Boolean); assert.ok([`id: '${id}'`, `id = '${id}'`, `data-pk="${id}"`, `id="${id}"`].some(s => all.includes(s)), k.sel); }
});
test('trocar de nível de desempenho não liga e desliga a sombra (recompilava todos os materiais)', () => assert.ok(!/sun\.castShadow\s*=\s*t\b|sun\.castShadow = t </.test(src('main.js'))));
import { softGpu } from '../src/ui/perf_calc.js';
test('aviso só quando o navegador está sem placa de vídeo', () => {
  assert.ok(softGpu('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')); assert.ok(softGpu('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)'));
  for (const g of ['ANGLE (Intel, Intel(R) UHD Graphics Direct3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650)', 'ANGLE (AMD, AMD Radeon(TM) Graphics)', '']) assert.ok(!softGpu(g), g);
});

test('v117: a trava de classe fica na origem e cobre as magias de segurar', () => {
  const s = src('magic/spells.js'), at = f => s.slice(s.indexOf(f), s.indexOf(f) + 160);
  for (const f of ['export function spend(', 'export function tryCast(', 'export function pressSpell(', 'export function beginCharge(', 'export function castStorm(']) assert.ok(at(f).includes('mageHands()'), f);
  assert.ok(s.includes('if (!mine) iceOn = shieldOn = false')); assert.ok(!/if \(keys\[spellKey\(/.test(s), 'tecla de segurar lida sem olhar a classe');
});
// ---------- v118: conta, conversa e nada de marca dos outros ----------
test('v118: nenhuma marca de outro jogo aparece para o jogador', () => {
  for (const f of ['ui/mmo_lobby.js', 'ui/i18n_en2.js', 'core/assets3d.js', 'world/grand35calc.js', 'index.html']) assert.ok(!/Lineage|MU Online|× MU|Zelda|Diablo|Warcraft/.test(src(f).replace(/\/\/.*$/gm, '')), f);
});
test('v118: o código de resgate não fica guardado no aparelho', () => { const a = src('meta/account.js'), p = src('ui/account_panel.js'); assert.ok(a.includes('account.code = account.user')); assert.ok(!/localStorage/.test(p)); });
test('v118: poder do modo antigo não aparece no mundo online', () => {
  const q = src('ui/quickbar.js'); for (const id of ['classselect', 'totem', 'bloodcastle', 'awaken', 'singularity', 'rewind', 'supremes', 'epic36', 'golem', 'f0']) assert.ok(new RegExp(`id: '${id}',[^\\n]*show: \\(\\) => (!online\\.on|oldPower\\(\\))`).test(q), id);
});
