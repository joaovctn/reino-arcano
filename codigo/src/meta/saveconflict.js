// Conflito entre o save da nuvem e o local: carimbo de atualização + decisão.
// Puro (sem rede, sem DOM, sem localStorage) para poder testar no Node.
// Cada lado é { updatedAt, legacy } ou null (sem save). legacy = formato antigo, sem
// carimbo: a idade dele é desconhecida, então nunca dá para confiar no relógio.
export const SAVE_VERSION = 1;
export const stampSave = (data, now = Date.now()) => ({ v: SAVE_VERSION, updatedAt: now, data });
// lê um save com carimbo; devolve null se for o formato antigo (sem carimbo)
export function readStamped(raw) {
  try {
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (o && typeof o === 'object' && o.data && typeof o.updatedAt === 'number') return o;
  } catch { /* formato antigo ou inválido */ }
  return null;
}
// lastSync: { updatedAt, hash?, serverAt? } da última sincronização (ou null, se nunca sincronizou).
// Quando hash local e serverAt (horário UTC do servidor) existem, a detecção de mudança NÃO
// depende do relógio do aparelho (evita erro se o celular estiver adiantado ou atrasado).
// 'ask' = os dois lados mudaram desde a última sincronização (ou um é do formato antigo):
// ninguém sabe qual vale — pergunta ao jogador em vez de sobrescrever em silêncio.
export function decideSync(local, cloud, lastSync) {
  if (!cloud) return { action: 'local', reason: 'no-cloud' };
  if (!local) return { action: 'cloud', reason: 'no-local' };
  const last = lastSync?.updatedAt ?? 0;
  const newer = local.updatedAt > cloud.updatedAt ? 'local' : 'cloud';
  if (local.legacy || cloud.legacy) return { action: 'ask', reason: 'legacy', newer };
  const hasHash = local.hash !== undefined && lastSync?.hash !== undefined;
  const hasServer = !!cloud.serverAt && !!lastSync?.serverAt;
  if (!hasHash && !hasServer && local.updatedAt === cloud.updatedAt) return { action: 'none', reason: 'equal' };
  const localChanged = hasHash ? local.hash !== lastSync.hash : local.updatedAt > last;
  const cloudChanged = hasServer ? cloud.serverAt !== lastSync.serverAt : cloud.updatedAt > last;
  if (!localChanged && !cloudChanged) return { action: 'none', reason: 'equal' };
  if (localChanged && cloudChanged) return { action: 'ask', reason: 'both-changed', newer };
  return localChanged ? { action: 'local', reason: 'newer-local' } : { action: 'cloud', reason: 'newer-cloud' };
}
