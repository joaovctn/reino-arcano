// Conta na sua API: login com JWT e progresso salvo na nuvem (para jogar no celular e no PC).
// @imports-begin
import { API_URL } from '../config.js';
import { $ } from '../core/util.js';
import { SAVE_VERSION, decideSync, readStamped, stampSave } from './saveconflict.js';
import { tr } from '../ui/i18n.js';
// @imports-end
// O token fica no localStorage e vai no cabeçalho "Authorization: Bearer ..." de cada pedido.
// RISCO LATENTE (review 2026-12-07): token em localStorage é legível por qualquer XSS futuro.
// A defesa hoje é disciplina: TODO dado externo (nome de outro jogador etc.) entra no innerHTML
// só depois de esc() (ui/hud.js) — manter isso em código novo. Se um dia a API emitir cookie
// HttpOnly de sessão, preferir ele e aposentar o token no localStorage.
const KEYS = ['reino-meta', 'reino-stats', 'reino-conq', 'reino-baus'];
export const account = { user: null, token: null };
try { Object.assign(account, JSON.parse(localStorage.getItem('reino-conta') || '{}')); } catch { /* sem conta */ }
const keep = () => { try { localStorage.setItem('reino-conta', JSON.stringify(account)); } catch { /* ignora */ } };
async function call(path, method = 'GET', body) {
  if (!API_URL) throw new Error('A API ainda não está configurada (API_URL em config.js)');
  const r = await fetch(`${API_URL}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(account.token ? { Authorization: `Bearer ${account.token}` } : {}) }, body: body && JSON.stringify(body) });
  if (r.status === 401 && account.token && path !== '/api/auth/login') { logout(); throw new Error('Sessão expirada, entre de novo'); }
  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error || data?.title || `Erro ${r.status}`);
  return data;
}
export async function login(user, pass, register = false) {
  const d = await call(register ? '/api/auth/register' : '/api/auth/login', 'POST', { username: user, password: pass });
  account.user = d.username; account.token = d.token; keep(); return d;
}
export function logout() { account.user = account.token = null; keep(); }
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
const hashSave = data => { const s = KEYS.map(k => data[k] || '').join('|'); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
const localData = () => { const data = {}; for (const k of KEYS) { try { data[k] = localStorage.getItem(k); } catch { data[k] = null; } } return data; };
// carimbo do save local; legacy = nunca foi carimbado (idade desconhecida, não confia no relógio)
export function localSaveInfo() {
  const data = localData();
  if (!KEYS.some(k => data[k])) return null;
  const meta = readJSON(META_KEY) || {}, h = hashSave(data);
  if (meta.v && meta.hash !== h) { meta.updatedAt = Date.now(); meta.hash = h; writeJSON(META_KEY, meta); }
  return { updatedAt: meta.v ? (meta.updatedAt || 0) : 0, legacy: !meta.v, hash: h, data };
}
const cloudInfo = async () => {
  const d = await call('/api/save'); if (!d) return null;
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
  const h = hashSave(localData());
  writeJSON(SYNC_KEY, { updatedAt: cloud.updatedAt, serverAt: cloud.serverAt || '', hash: h, side: 'cloud' });
  writeJSON(META_KEY, { updatedAt: cloud.updatedAt, hash: h, v: SAVE_VERSION });
};
export async function cloudSave() {
  const data = localData(), stamped = stampSave(data), h = hashSave(data);
  const r = await call('/api/save', 'PUT', { json: JSON.stringify(stamped) });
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
  if (account.token && API_URL) checkCloud().then(({ action }) => { if (action === 'local') cloudSave().catch(() => {}); }).catch(() => {});
}
export function renderAccount() {
  const on = !!account.token;
  $('acclogged').hidden = !on; $('accform').hidden = on;
  if (on) $('accuser').textContent = account.user;
  $('accmsg').textContent = API_URL ? '' : '⚠️ A API ainda não foi publicada. Veja o guia (DEPLOY.md) e coloque a URL em config.js.';
}
export function initAccountUi() {
  const msg = t => { $('accmsg').textContent = t; };
  const go = async reg => { try { msg('...'); await login($('accname').value.trim(), $('accpass').value, reg); $('accpass').value = ''; renderAccount(); msg(reg ? 'Conta criada!' : 'Bem-vindo!'); } catch (e) { msg('❌ ' + e.message); } };
  $('acclogin').onclick = () => go(false);
  $('accreg').onclick = () => go(true);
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
}
