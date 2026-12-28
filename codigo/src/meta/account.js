// Conta na sua API: login com JWT e progresso salvo na nuvem (para jogar no celular e no PC).
// @imports-begin
import { API_URL } from '../config.js';
import { $ } from '../core/util.js';
import { SAVE_VERSION, decideSync, readStamped, stampSave } from './saveconflict.js';
import { tr } from '../ui/i18n.js';
import { TEST_PROFILES, freshAdminMeta, freshPlayerMeta, isAdminAccount, mmoRuntime } from './mmo_core.js';
import { mergeVaults, vaultKeyForAccount } from './endgame_calc.js';
import { saveLock } from '../core/store.js';
import { firstCode, openMyAccount } from '../ui/account_panel.js';
// @imports-end
// O token fica no localStorage e vai no cabeçalho "Authorization: Bearer ..." de cada pedido.
// RISCO LATENTE (review 2026-12-07): token em localStorage é legível por qualquer XSS futuro.
// A defesa hoje é disciplina: TODO dado externo (nome de outro jogador etc.) entra no innerHTML
// só depois de esc() (ui/hud.js) — manter isso em código novo. Se um dia a API emitir cookie
// HttpOnly de sessão, preferir ele e aposentar o token no localStorage.
const KEYS = ['reino-meta', 'reino-stats', 'reino-conq', 'reino-baus'];
export const account = { user: null, token: null, admin: false, profile: 'jogador_nv1' };
try { Object.assign(account, JSON.parse(localStorage.getItem('reino-conta') || '{}')); } catch { /* sem conta */ }
// v59.7 segurança: privilégio admin nunca é aceito localmente sem JWT emitido pelo servidor
if (!account.token) { account.admin = false; if (account.profile === 'adm_joao') account.profile = 'jogador_nv1'; }
if (!account.profile) account.profile = account.user ? 'cloud:' + account.user.toLowerCase() : 'jogador_nv1';
const syncRt = () => { mmoRuntime.profile = account.profile; mmoRuntime.admin = !!(account.token && account.admin); };
syncRt();
const keep = () => { syncRt(); try { localStorage.setItem('reino-conta', JSON.stringify(account)); } catch { /* ignora */ } };
export const isAdmin = () => !!(account.token && isAdminAccount(account));
export function activeAccountLabel() {
  return account.token && account.user ? '☁️ ' + account.user : '⚔️ ' + tr('Sem conta');
}
const slotKey = id => 'reino-slot-' + String(id || 'default').replace(/[^a-z0-9_:-]/gi, '_');
function saveCurrentSlot() {
  if (account.last) return; // saiu da conta: a gaveta aberta ainda é dela, não do visitante
  try { localStorage.setItem(slotKey(account.profile), JSON.stringify(localData())); } catch { /* ignora */ }
}
function loadSlot(id, seedFn) {
  let raw = null;
  try { raw = localStorage.getItem(slotKey(id)); } catch { /* ignora */ }
  const data = raw ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : null;
  for (const k of KEYS) {
    try {
      if (data && typeof data[k] === 'string') localStorage.setItem(k, data[k]);
      else localStorage.removeItem(k);
    } catch { /* ignora */ }
  }
  if (!data && seedFn) {
    try { localStorage.setItem('reino-meta', JSON.stringify(seedFn())); } catch { /* ignora */ }
  }
}
// de quem é o progresso que está nas gavetas deste aparelho agora. Depois de "sair", continua sendo o da conta que saiu, até outra entrar.
const holder = () => account.last || account.profile || 'jogador_nv1';
// outra pessoa entrou: guarda a gaveta de quem estava e abre a dela. Visitante que cria conta leva o que já jogou. Devolve true se trocou.
function handOver(to, force = false) {
  const from = holder(); account.last = null; if (from === to) return false; let has = false; try { has = !!localStorage.getItem(slotKey(to)); } catch { /* ignora */ }
  if (!from.startsWith('cloud:') && !has && !force) return false;
  try { localStorage.setItem(slotKey(from), JSON.stringify(localData())); for (const k of [META_KEY, SYNC_KEY, 'reino-retrato']) localStorage.removeItem(k); } catch { /* ignora */ } loadSlot(to, freshPlayerMeta); saveLock.on = true; return true;
}
async function call(path, method = 'GET', body, token = account.token) {
  if (!API_URL) throw new Error('A API ainda não está configurada (API_URL em config.js)');
  const r = await fetch(`${API_URL}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  if (r.status === 401 && account.token && path !== '/api/auth/login') { logout(); throw new Error('Sessão expirada, entre de novo'); }
  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error || data?.title || `Erro ${r.status}`);
  return data;
}
export const healthApi = () => call('/api/admin/health');
export async function login(user, pass, register = false) {
  return enterWith(await call(register ? '/api/auth/register' : '/api/auth/login', 'POST', { username: user, password: pass }), register);
}
async function enterWith(d, register) {
  const to = 'cloud:' + String(d.username || '').toLowerCase(); let cloud = null, known = holder() === to; try { known ||= !!localStorage.getItem(slotKey(to)); } catch { /* ignora */ }
  // primeira vez desta conta neste aparelho: o progresso que vale é o da nuvem. O do visitante fica guardado na gaveta dele
  if (!register && !known) cloud = await cloudInfo(d.token).catch(() => null);
  const swapped = handOver(to, !!cloud);
  account.user = d.username; account.token = d.token; account.admin = !!d.admin; account.profile = to;
  keep(); if (cloud) applyCloud(cloud); return { ...d, swapped }; // swapped: o progresso na memória é de outra conta; quem chamou precisa recarregar a página
}
export function logout() {
  const from = holder(); saveCurrentSlot(); account.last = from;
  account.user = account.token = null; account.admin = false; account.profile = 'jogador_nv1';
  keep();
}
/** Jogar sem conta. Devolve true se é preciso recarregar a página. */
export function playAsGuest() { if (account.token) logout(); const swapped = handOver('jogador_nv1'); account.profile = 'jogador_nv1'; keep(); return swapped; }
// ---------- cuidar da conta (as telas ficam em ui/account_panel.js) ----------
export const accountApi = { newCode: password => call('/api/auth/recovery-code', 'POST', { password }), myData: async () => ({ conta: account.user, progresso: await call('/api/save'), herois: await call('/api/world/heroes'), lista: await call('/api/world/roster', 'POST', {}) }) };
export const hasCode = () => account.code === account.user; // só sabe o que passou por este aparelho
export const keepCode = () => { account.code = account.user; keep(); };
export async function changePassword(password, newPassword) { const d = await call('/api/auth/password', 'POST', { password, newPassword }); account.token = d.token; keep(); }
/** Esqueceu a senha: entra com o código. A conta pode ser outra neste aparelho, então segue o mesmo caminho de um login. */
export async function recoverAccount(username, code, newPassword) { const d = await call('/api/auth/recover', 'POST', { username, code, newPassword }, null); return enterWith(d, false); }
/** Apaga no servidor e só então limpa o aparelho. */
export async function eraseAccount(password) {
  await call('/api/auth/delete', 'POST', { password }); const id = account.profile; saveLock.on = true;
  try { for (const k of [...KEYS, slotKey(id), META_KEY, SYNC_KEY, 'reino-retrato', 'reino-roster-' + id, accountVaultKey()]) localStorage.removeItem(k); } catch { /* ignora */ }
  account.user = account.token = account.last = account.code = null; account.admin = false; account.profile = 'jogador_nv1'; keep();
}
export const reportsApi = () => call('/api/admin/reports'), moderateApi = body => call('/api/admin/moderate', 'POST', body);
export const heroesApi = () => call('/api/world/heroes');
export const rosterApi = doc => call('/api/world/roster', 'POST', doc);
/** Jogou em outro aparelho e aqui nada mudou: traz o progresso de lá. Devolve true se a página precisa recarregar. */
export async function pullCloud(still = () => true) { if (!account.token) return false; try { const { action, cloud } = await checkCloud(); if (action !== 'cloud' || !still()) return false; applyCloud(cloud); saveLock.on = true; return true; } catch { return false; } }
/** Recarrega a página e volta direto na tela pedida ('roster' ou 'login'). */
export function reopen(step) { saveLock.on = true; try { sessionStorage.setItem('reino-abrir', step); } catch { /* ignora */ } location.reload(); }
export function reopenStep() { try { const s = sessionStorage.getItem('reino-abrir'); sessionStorage.removeItem('reino-abrir'); return s; } catch { return null; } }
// ---------- conflito nuvem × local (item 3) ----------
// O save na nuvem carrega um carimbo { v, updatedAt } junto com os dados. O carimbo local
// fica em 'reino-save-meta': sempre que o conteúdo local muda (hash diferente), a atualização
// é "agora". 'reino-save-sync' guarda o carimbo da última sincronização — é ele que diz se
// cada lado mudou desde então. Sem isso, jogar no PC e depois no celular sobrescrevia o
// progresso mais novo em silêncio; agora o jogo pergunta qual vale.
const META_KEY = 'reino-save-meta', SYNC_KEY = 'reino-save-sync';
const readJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignora */ } };
// hash barato do save local: muda sempre que qualquer parte do progresso muda
const hashSave = data => { const s = [...KEYS.map(k => data[k] || ''), data.__vault || ''].join('|'); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
// Baú da Conta: UMA chave por conta, a mesma para a tela do baú (world/endgame_systems.js) e para a nuvem.
// Até a v59.7 a tela gravava pelo nome do HERÓI e a nuvem lia pelo nome da CONTA: o baú não era dividido
// entre os heróis, nunca ia para a nuvem, e "salvar, guardar no baú, carregar" duplicava o item.
export const accountVaultKey = () => vaultKeyForAccount(account.profile);
const readList = k => { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export function readVault() {
  const key = accountVaultKey(), own = readList(key), names = new Set();
  try { const m = JSON.parse(localStorage.getItem('reino-meta') || '{}'); names.add(m.heroName || 'guest'); } catch { /* sem save */ }
  for (const c of readList('reino-roster-' + account.profile)) if (c?.name) names.add(c.name);
  let all = own;
  for (const n of names) {
    const old = vaultKeyForAccount(n); if (old === key) continue;
    const items = readList(old); if (!items.length) continue;
    all = mergeVaults(all, items);
    try { localStorage.setItem(key, JSON.stringify(all)); localStorage.removeItem(old); } catch { return own; } // move, não copia
  }
  return all;
}
export function writeVault(arr) { try { localStorage.setItem(accountVaultKey(), JSON.stringify(arr)); return true; } catch { return false; } }
const localData = () => {
  const data = {};
  for (const k of KEYS) { try { data[k] = localStorage.getItem(k); } catch { data[k] = null; } }
  data.__vault = JSON.stringify(readVault()); // sempre texto: '[]' = baú vazio; ausente/null = save antigo, sem informação do baú
  return data;
};
// carimbo do save local; legacy = nunca foi carimbado (idade desconhecida, não confia no relógio)
export function localSaveInfo() {
  const data = localData();
  if (!KEYS.some(k => data[k])) return null;
  const meta = readJSON(META_KEY) || {}, h = hashSave(data);
  if (meta.v && meta.hash !== h) { meta.updatedAt = Date.now(); meta.hash = h; writeJSON(META_KEY, meta); }
  return { updatedAt: meta.v ? (meta.updatedAt || 0) : 0, legacy: !meta.v, hash: h, data };
}
const cloudInfo = async token => {
  const d = await call('/api/save', 'GET', undefined, token); if (!d) return null;
  const serverAt = d.updatedAt || '';
  const stamped = readStamped(d.json);
  if (stamped) return { updatedAt: stamped.updatedAt, serverAt, legacy: false, data: stamped.data };
  // o json pode vir como string (formato atual) ou já parseado (objeto)
  if (typeof d.json === 'object' && d.json) return { updatedAt: 0, serverAt, legacy: true, data: d.json };
  try { return { updatedAt: 0, serverAt, legacy: true, data: JSON.parse(d.json) }; } catch { return null; }
};
// compara os dois lados sem aplicar nada: quem chama decide (e pergunta, se for 'ask')
export async function checkCloud() {
  const local = localSaveInfo(), cloud = await cloudInfo();
  return { ...decideSync(local, cloud, readJSON(SYNC_KEY)), local, cloud };
}
const applyCloud = cloud => {
  for (const k of KEYS) if (typeof cloud.data?.[k] === 'string') { try { localStorage.setItem(k, cloud.data[k]); } catch { /* ignora */ } }
  // save anterior à v59.8 não traz o baú: mantém o deste aparelho (apagar seria perder itens do jogador)
  if (typeof cloud.data?.__vault === 'string') { readVault(); try { localStorage.setItem(accountVaultKey(), cloud.data.__vault); } catch { /* ignora */ } }
  const h = hashSave(localData());
  writeJSON(SYNC_KEY, { updatedAt: cloud.updatedAt, serverAt: cloud.serverAt || '', hash: h, side: 'cloud' });
  writeJSON(META_KEY, { updatedAt: cloud.updatedAt, hash: h, v: SAVE_VERSION });
};
export async function cloudSave() {
  const data = localData(), stamped = stampSave(data), h = hashSave(data);
  const lastSync = readJSON(SYNC_KEY);
  const body = { json: JSON.stringify(stamped), ...(lastSync?.serverAt ? { expectedUpdatedAt: lastSync.serverAt } : {}) };
  const r = await call('/api/save', 'PUT', body);
  writeJSON(SYNC_KEY, { updatedAt: stamped.updatedAt, serverAt: r?.updatedAt || '', hash: h, side: 'local' });
  writeJSON(META_KEY, { updatedAt: stamped.updatedAt, hash: h, v: SAVE_VERSION });
  return r;
}
// { applied } quando carregou, { conflict, local, cloud } quando precisa perguntar
export async function cloudLoad() {
  const { action, local, cloud } = await checkCloud();
  if (action === 'ask') return { conflict: true, local, cloud };
  if (action === 'cloud') { applyCloud(cloud); return { applied: true }; }
  return { applied: false, action };
}
// depois de cada partida, se estiver logado, salva sozinho — mas só quando o local é o lado
// que mudou. Se a nuvem também mudou (ou o formato é antigo), não sobrescreve em silêncio:
// o jogador resolve na tela de Conta.
export function autoSave() {
  saveCurrentSlot();
  if (account.token && API_URL) checkCloud().then(({ action }) => { if (action === 'local') cloudSave().catch(() => {}); }).catch(() => {});
}
export function syncAccountBadge() {
  const b = $('accbadge');
  if (b) b.textContent = activeAccountLabel();
}
export function renderAccount() {
  const on = !!account.token;
  $('acclogged').hidden = !on; $('accform').hidden = on;
  if (on) $('accuser').textContent = account.user;
  const act = $('accactive');
  if (act) act.textContent = activeAccountLabel();
  syncAccountBadge();
  $('accmsg').textContent = API_URL ? '' : '⚠️ A API ainda não foi publicada. Veja o guia (DEPLOY.md) e coloque a URL em config.js.';
}
export function initAccountUi() {
  const msg = t => { $('accmsg').textContent = t; };
  const go = async reg => { try { msg('...'); const pass = $('accpass').value, r = await login($('accname').value.trim(), pass, reg); $('accpass').value = ''; await firstCode(r, pass); if (r.swapped) { reopen('roster'); return; } renderAccount(); msg(reg ? 'Conta criada!' : 'Bem-vindo!'); } catch (e) { msg('❌ ' + e.message); } };
  $('acclogin').onclick = () => go(false);
  $('accreg').onclick = () => go(true);
  if ($('accmine')) $('accmine').onclick = () => openMyAccount(() => reopen('login'));
  $('acclogout').onclick = () => { logout(); renderAccount(); };
  // conflito: mostra as datas e deixa o jogador escolher — nunca sobrescreve em silêncio
  let pendingCloud = null;
  const showConflict = (local, cloud) => {
    pendingCloud = cloud;
    const fmt = t => t ? new Date(t).toLocaleString('pt-BR') : tr('data desconhecida'); // save antigo não tem carimbo: 01/01/1970 seria mentira
    $('accconflictinfo').textContent = `${tr('Nuvem')}: ${fmt(cloud.updatedAt)} · ${tr('Aparelho')}: ${fmt(local.updatedAt)}`;
    $('accconflict').hidden = false;
  };
  $('accusecloud').onclick = () => { if (!pendingCloud) return; applyCloud(pendingCloud); pendingCloud = null; $('accconflict').hidden = true; msg('Carregado! Recarregando...'); setTimeout(() => location.reload(), 800); };
  $('accuselocal').onclick = async () => { pendingCloud = null; $('accconflict').hidden = true; try { await cloudSave(); msg('☁️ Progresso deste aparelho salvo na nuvem'); } catch (e) { msg('❌ ' + e.message); } };
  $('accsave').onclick = async () => {
    try {
      const c = await checkCloud();
      if (c.action === 'ask') { showConflict(c.local, c.cloud); msg('⚠️ A nuvem tem um progresso diferente — escolha qual vale'); }
      else if (c.action === 'cloud') msg('A nuvem está mais recente — use "Carregar da nuvem"');
      else { await cloudSave(); msg('☁️ Progresso salvo na nuvem'); }
    } catch (e) { msg('❌ ' + e.message); }
  };
  $('accload').onclick = async () => {
    try {
      const r = await cloudLoad();
      if (r.conflict) { showConflict(r.local, r.cloud); msg('⚠️ Progressos diferentes — escolha qual vale'); }
      else if (r.applied) { msg('Carregado! Recarregando...'); setTimeout(() => location.reload(), 800); }
      else msg(r.action === 'local' ? 'Este aparelho está mais recente (nada para carregar)' : 'Nada salvo ainda');
    } catch (e) { msg('❌ ' + e.message); }
  };
  $('accbtn').onclick = () => { renderAccount(); $('accov').hidden = false; };
  syncAccountBadge();
}
