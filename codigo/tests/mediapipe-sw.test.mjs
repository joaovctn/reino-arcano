// Fragilidades que podem causar "Unexpected token '<'" no celular:
// 1) MediaPipe importado dentro de Worker Blob com caminho relativo ("./mediapipe"):
//    a base do Blob não é a pasta do site, então o import do vision_bundle.mjs
//    falha (ou resolve errado) — a base precisa virar URL absoluta antes do worker.
// 2) o service worker devolvia index.html no lugar de arquivos .js/.mjs/.wasm e
//    guardava no cache respostas com erro — HTML envenenando o cache do aparelho.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// tracking.js toca em `document` no carregamento — o Node não tem: stub mínimo
// (só o getElementById do vídeo, que não é usado por estes testes).
globalThis.document = { getElementById: () => null };
const { resolveMediaPipeUrl } = await import('../src/hand/tracking.js');

const trackingSrc = readFileSync(new URL('../src/hand/tracking.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');

const PAGE = 'https://joaovctn.github.io/reino-arcano/?v=20261207i';

// --- 1) base do MediaPipe vira URL absoluta ---
test('resolveMediaPipeUrl: "./mediapipe" vira URL absoluta e o ?v= da página some', () => {
  assert.equal(resolveMediaPipeUrl('./mediapipe', PAGE), 'https://joaovctn.github.io/reino-arcano/mediapipe');
});

test('resolveMediaPipeUrl: o modelo resolve absoluto junto', () => {
  assert.equal(resolveMediaPipeUrl('./mediapipe/hand_landmarker.task', PAGE), 'https://joaovctn.github.io/reino-arcano/mediapipe/hand_landmarker.task');
});

test('resolveMediaPipeUrl: CDN já absoluto passa direto', () => {
  assert.equal(resolveMediaPipeUrl('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', PAGE), 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
});

test('resolveMediaPipeUrl: funciona na raiz do site e em subpasta', () => {
  assert.equal(resolveMediaPipeUrl('./mediapipe', 'https://joaovctn.github.io/reino-arcano/'), 'https://joaovctn.github.io/reino-arcano/mediapipe');
  assert.equal(resolveMediaPipeUrl('./mediapipe', 'https://exemplo.com/jogo/?v=9'), 'https://exemplo.com/jogo/mediapipe');
});

// --- fiação: o worker só recebe a base depois de resolvida ---
test('tracking.js: resolveAssets resolve BASE e MODEL para absoluto antes do worker', () => {
  assert.ok(trackingSrc.includes('BASE = resolveMediaPipeUrl(BASE, location.href)'), 'BASE devia virar absoluta em resolveAssets');
  assert.ok(trackingSrc.includes('MODEL = resolveMediaPipeUrl(MODEL, location.href)'), 'MODEL devia virar absoluto em resolveAssets');
  assert.ok(trackingSrc.includes('w.postMessage({ init: true, base: BASE, model: MODEL, delegate })'), 'o worker devia receber base/model já resolvidos');
});

// --- 2) service worker ---
test('sw.js: versão do cache subiu (invalida caches antigos envenenados)', () => {
  assert.ok(+(sw.match(/const CACHE = 'reino-v(\d+)'/)?.[1] || 0) >= 48, 'CACHE devia ser reino-v48 ou maior');
  assert.ok(!sw.includes('reino-v47'), 'não devia restar referência ao cache v47');
});

test('sw.js: fallback para index.html existe uma só vez — e só para navegação', () => {
  const hits = sw.match(/caches\.match\('\.\/index\.html'\)/g) || [];
  assert.equal(hits.length, 1, 'o fallback para index.html devia aparecer exatamente uma vez');
  const navAt = sw.indexOf("if (req.mode === 'navigate')");
  const assetAt = sw.indexOf('if (url.origin === location.origin)');
  assert.ok(navAt > 0 && assetAt > navAt, 'o ramo de navegação devia vir antes do ramo de arquivos');
  const fallbackAt = sw.indexOf("caches.match('./index.html')");
  assert.ok(fallbackAt > navAt && fallbackAt < assetAt, 'o fallback para index.html devia estar dentro do ramo de navegação');
  const assetBranch = sw.slice(assetAt);
  assert.ok(!assetBranch.includes("caches.match('./index.html')"), 'o ramo de arquivos não pode devolver index.html');
});

test('sw.js: nenhuma resposta com erro vai para o cache', () => {
  // todo c.put(req, copy) do handler de fetch precisa estar sob uma guarda `if (res.ok ...)`
  // (o ramo de CDN aceita também resposta opaca, que não dá para inspecionar nem executar)
  const fetchHandler = sw.slice(sw.indexOf("self.addEventListener('fetch'"));
  let i = -1;
  while ((i = fetchHandler.indexOf('c.put(req, copy)', i + 1)) >= 0) {
    const before = fetchHandler.slice(Math.max(0, i - 120), i);
    assert.ok(/if \(res\.ok\b/.test(before), 'c.put sem guarda de res.ok — resposta com erro poderia ser guardada');
  }
});

test('sw.js: arquivo sem rede e sem cache dá erro de rede, não HTML', () => {
  const assetAt = sw.indexOf('if (url.origin === location.origin)');
  const assetBranch = sw.slice(assetAt);
  assert.ok(assetBranch.includes('Response.error()'), 'o fallback de arquivo devia ser Response.error()');
});
