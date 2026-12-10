// Hospedar PeerJS, SignalR e Rapier junto do jogo (item 17).
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const libs = new URL('../public/libs/', import.meta.url).pathname;
for (const [file, marker, minKB] of [
  ['peerjs.min.js', 'Peer', 50],
  ['signalr.min.js', 'signalR', 30],
  ['rapier.es.js', 'rapier_wasm3d_bg.wasm', 1000]
]) test(`public/libs/${file} existe, é a biblioteca certa e tem tamanho plausível`, () => {
  const p = libs + file;
  assert.ok(existsSync(p), 'falta baixar: ' + file);
  assert.ok(statSync(p).size > minKB * 1024, `${file} pequeno demais (${statSync(p).size} B)`);
  assert.ok(readFileSync(p, 'utf8').includes(marker), `${file} não parece ser a biblioteca (${marker})`);
});

test('public/libs/rapier_wasm3d_bg.wasm existe (o .js busca o .wasm relativo a ele)', () => {
  const p = libs + 'rapier_wasm3d_bg.wasm';
  assert.ok(existsSync(p), 'falta o .wasm do Rapier');
  const buf = readFileSync(p);
  assert.equal(buf.subarray(0, 4).toString('latin1'), '\0asm', 'não é um binário WebAssembly');
  assert.ok(buf.length > 1024 * 1024, 'wasm pequeno demais');
});

const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
test('coop.js: PeerJS local primeiro, CDN só como fallback', () => {
  const iLocal = coop.indexOf("'./libs/peerjs.min.js'");
  const iUnpkg = coop.indexOf('unpkg.com/peerjs');
  assert.ok(iLocal > 0 && iUnpkg > iLocal, 'o arquivo local tem de vir antes do CDN');
});

const rtc = readFileSync(new URL('../src/net/rtc.js', import.meta.url), 'utf8');
test('rtc.js: SignalR local primeiro, CDN só como fallback', () => {
  const iLocal = rtc.indexOf("'./libs/signalr.min.js'");
  const iUnpkg = rtc.indexOf('unpkg.com/@microsoft/signalr');
  assert.ok(iLocal > 0 && iUnpkg > iLocal, 'o arquivo local tem de vir antes do CDN');
});

const phys = readFileSync(new URL('../src/fx/physics.js', import.meta.url), 'utf8');
test('physics.js: Rapier local primeiro, CDN só como fallback', () => {
  const iLocal = phys.indexOf("'./libs/rapier.es.js'");
  const iCdn = phys.indexOf('cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat');
  assert.ok(iLocal > 0 && iCdn > iLocal, 'o arquivo local tem de vir antes do CDN');
  assert.ok(phys.includes('for (const url of URLS)'), 'o carregamento devia tentar cada endereço em ordem');
});

const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const warm = sw.slice(sw.indexOf('const WARM = ['), sw.indexOf('];', sw.indexOf('const WARM = [')));
test('sw.js: pré-carrega as bibliotecas locais (e o .wasm) no install', () => {
  for (const u of ['./libs/peerjs.min.js', './libs/signalr.min.js', './libs/rapier.es.js', './libs/rapier_wasm3d_bg.wasm']) {
    assert.ok(warm.includes(`'${u}'`), 'WARM sem ' + u);
  }
  assert.ok(!warm.includes('peerjs@'), 'WARM ainda aponta para o CDN do PeerJS');
  assert.ok(!warm.includes('signalr@'), 'WARM ainda aponta para o CDN do SignalR');
  assert.ok(!warm.includes('rapier3d-compat'), 'WARM ainda aponta para o CDN do Rapier');
});
test('sw.js: versão do cache subiu (clientes antigos baixam o novo conjunto)', () => {
  assert.ok(+(sw.match(/CACHE = 'reino-v(\d+)'/)?.[1] || 0) >= 48, 'CACHE devia subir (v48 ou maior)'); // número mínimo, não exato: subir a versão não pode quebrar o teste
  assert.ok(sw.includes("LIBS = 'reino-libs-2'"));
});
