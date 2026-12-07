// Cache das texturas procedurais entre sessões (item 19).
// Roda no Node puro: node --test (o store é dublado aqui).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cacheStore, openTexStore, texCacheName, texKey, texLoad, texPrime, texSave } from '../src/core/texcache.js';

const memStore = () => {
  const m = new Map();
  return { get: async k => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); }, raw: m };
};

test('texCacheName: a versão do jogo é a chave (trocar de versão invalida o cache)', () => {
  assert.equal(texCacheName('v25.2'), 'reino-tex-v25.2');
  assert.notEqual(texCacheName('v25.2'), texCacheName('v25.3'));
});

test('texKey: um PNG por textura', () => {
  assert.equal(texKey('ground'), 'ground.png');
  assert.equal(texKey('skinN'), 'skinN.png');
});

test('texSave/texLoad: ida e volta; o que não existe é null', async () => {
  const s = memStore();
  assert.equal(await texLoad(s, 'ground'), null);
  const blob = new Blob(['fake-png'], { type: 'image/png' });
  await texSave(s, 'ground', blob);
  assert.equal(await texLoad(s, 'ground'), blob);
  assert.equal(await texLoad(s, 'stone'), null);
});

test('texPrime: carrega só o que existe, decodifica e ignora o resto', async () => {
  const s = memStore();
  await texSave(s, 'ground', new Blob(['g']));
  await texSave(s, 'stone', new Blob(['s']));
  const out = await texPrime(s, ['ground', 'stone', 'falta'], async b => 'img:' + await b.text());
  assert.deepEqual([...out.keys()], ['ground', 'stone']);
  assert.equal(out.get('ground'), 'img:g');
});

test('texPrime: blob inválido não trava as outras (gera de novo)', async () => {
  const s = memStore();
  await texSave(s, 'ground', new Blob(['g']));
  await texSave(s, 'ruim', new Blob(['x']));
  const out = await texPrime(s, ['ground', 'ruim'], async b => { if ((await b.text()) === 'g') return 'img'; throw new Error('decode'); });
  assert.equal(out.get('ground'), 'img');
  assert.equal(out.has('ruim'), false);
});

test('openTexStore: sem Cache API (Node) devolve null — gera tudo de novo', async () => {
  assert.equal(await openTexStore('v25.2'), null);
});

test('cacheStore: adaptador mapeia get/set para match/put da Cache API', async () => {
  const backing = new Map();
  const fakeCache = {
    match: async k => backing.has(k) ? { blob: async () => backing.get(k) } : null,
    put: async (k, res) => { backing.set(k, await res.blob()); }
  };
  const s = cacheStore(fakeCache);
  const blob = new Blob(['png'], { type: 'image/png' });
  await s.set('ground.png', blob);
  // a Cache API devolve um Blob novo ao ler: compara o conteúdo, não a referência
  assert.equal(await (await s.get('ground.png')).text(), 'png');
  assert.equal(await s.get('stone.png'), null);
});

// ---------- fiação em core/textures.js (não importa no Node: three) ----------
const tex = readFileSync(new URL('../src/core/textures.js', import.meta.url), 'utf8');
test('textures.js: abre o cache da versão e pré-carrega antes de gerar', () => {
  assert.ok(tex.includes('await openTexStore(VERSION)'));
  assert.ok(tex.includes('await texPrime(texStore, TEX_NAMES'));
  assert.ok(tex.includes('createImageBitmap'));
});

test('textures.js: canvasTex usa a imagem do cache e guarda a gerada', () => {
  assert.ok(tex.includes('texImgs.get(name)'));
  assert.ok(tex.includes('g.drawImage(img, 0, 0, S, S)'));
  assert.ok(tex.includes('texSave(texStore, name, b)'));
});

test('textures.js: toda textura do TEX tem nome no cache (nenhuma fica de fora)', () => {
  const names = [...tex.matchAll(/, '(ground|stone|timber|wood|bark|birch|leaves|pine|rock|plaster|thatch|wool|cloth|leather|lava|flag|water|dot|puff|cloud|awningR|awningB|roof|slate|skinN|leafCard)'\)/g)].map(m => m[1]);
  assert.equal(new Set(names).size, 26, 'faltam nomes: ' + names.join(','));
  const list = tex.match(/const TEX_NAMES = \[([^\]]+)\]/)[1];
  for (const n of new Set(names)) assert.ok(list.includes(`'${n}'`), `TEX_NAMES sem ${n}`);
});
