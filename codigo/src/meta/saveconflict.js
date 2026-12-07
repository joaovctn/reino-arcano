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
// lastSync: { updatedAt } da última sincronização (ou null, se nunca sincronizou).
// 'ask' = os dois lados mudaram desde a última sincronização (ou um é do formato antigo):
// ninguém sabe qual vale — pergunta ao jogador em vez de sobrescrever em silêncio.
export function decideSync(local, cloud, lastSync) {
  if (!cloud) return { action: 'local', reason: 'no-cloud' };
  if (!local) return { action: 'cloud', reason: 'no-local' };
  if (local.updatedAt === cloud.updatedAt) return { action: 'none', reason: 'equal' };
  const last = lastSync?.updatedAt ?? 0;
  const newer = local.updatedAt > cloud.updatedAt ? 'local' : 'cloud';
  if (local.legacy || cloud.legacy) return { action: 'ask', reason: 'legacy', newer };
  if (local.updatedAt > last && cloud.updatedAt > last) return { action: 'ask', reason: 'both-changed', newer };
  return { action: newer, reason: 'newer-' + newer };
}
