// Cache das texturas procedurais entre sessões (item 19): a textura gerada por código
// é guardada como PNG na Cache API com a versão do jogo como chave — na segunda abertura
// em diante ela vem do disco em vez de disputar CPU com a geração do terreno.
// Puro (o "store" é injetado): no jogo é a Cache API; nos testes, um Map.
export const texCacheName = version => `reino-tex-${version}`;
export const texKey = name => `${name}.png`;
export async function texSave(store, name, blob) { await store.set(texKey(name), blob); }
export async function texLoad(store, name) { return (await store.get(texKey(name))) ?? null; }
// carrega as texturas que já existem no cache (as que faltam são geradas de novo)
export async function texPrime(store, names, decode) {
  const out = new Map();
  for (const n of names) {
    try {
      const b = await texLoad(store, n);
      if (b) out.set(n, decode ? await decode(b) : b);
    } catch { /* textura inválida: gera de novo */ }
  }
  return out;
}
// adaptador da Cache API para o formato { get, set } usado aqui
export function cacheStore(cache) {
  return {
    get: async k => { const r = await cache.match(k); return r ? r.blob() : null; },
    set: async (k, blob) => { await cache.put(k, new Response(blob, { headers: { 'Content-Type': 'image/png' } })); }
  };
}
// abre o cache da versão atual (null sem Cache API); apaga os das versões antigas
export async function openTexStore(version) {
  if (typeof caches === 'undefined') return null;
  const name = texCacheName(version);
  const cache = await caches.open(name);
  caches.keys().then(ks => { for (const k of ks) if (k.startsWith('reino-tex-') && k !== name) caches.delete(k); }).catch(() => {});
  return cacheStore(cache);
}
