// Minha conta: código de resgate, trocar senha, baixar os dados e apagar a conta. Também a tela de "esqueci a senha".
// @imports-begin
import { tr } from './i18n.js';
import { account, accountApi, changePassword, eraseAccount, hasCode, keepCode, recoverAccount } from '../meta/account.js';
// @imports-end
// O código de resgate é a única volta para quem esquece a senha: o jogo não pede e-mail. Ele aparece uma vez e não fica guardado no aparelho.
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const field = (ph, type, auto) => { const i = mk('input', 'on-input'); i.type = type; i.placeholder = tr(ph); i.autocomplete = auto; i.maxLength = 128; i.setAttribute('aria-label', tr(ph)); i.onkeydown = e => e.stopPropagation(); return i; };
let box = null;
function shell(title, closable = true) {
  box?.remove(); box = mk('div'); box.id = 'accpanel'; const b = mk('div', 'secretbox acc-box'), body = mk('div', 'acc-body'); if (closable) { const x = mk('button', 'secretx', '✕'); x.onclick = shutAccount; b.append(x); } b.append(mk('h3', '', title), body); box.append(b); document.body.append(box); return body;
}
export function shutAccount() { box?.remove(); box = null; }
const note = b => { const p = mk('p', 'acc-note'); p.setAttribute('role', 'status'); b.append(p); return (t, ok = false) => { p.textContent = t; p.classList.toggle('ok', ok); }; };
const act = (txt, cls, fn, say) => { const b = mk('button', cls, txt); b.type = 'button'; b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await fn(b); } catch (e) { say(e.message); } finally { b.disabled = false; } }; return b; };

/** Mostra o código e só fecha quando a pessoa diz que guardou. */
export function showRecovery(code, user) {
  return new Promise(done => {
    const b = shell('🔑 Seu código de resgate', false), c = mk('output', 'acc-code', code); c.translate = false;
    b.append(mk('p', '', 'Se você esquecer a senha, só este código devolve a sua conta. Anote num papel ou tire um print. Ele não aparece de novo.'), c); const say = note(b), row = mk('div', 'acc-row');
    row.append(act('📋 Copiar', 'alt', async () => { await navigator.clipboard.writeText(code); say(tr('Copiado'), true); }, () => say(tr('Não consegui copiar. Anote o código.'))),
      act('💾 Guardar em arquivo', 'alt', () => { const a = mk('a'); a.href = URL.createObjectURL(new Blob([`Reino Arcano\n${tr('Conta')}: ${user}\n${tr('Código de resgate')}: ${code}\n`], { type: 'text/plain' })); a.download = `reino-arcano-${user}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, say));
    const ok = mk('button', 'on-main', 'Já guardei'); ok.type = 'button'; ok.onclick = () => { shutAccount(); done(); }; b.append(row, ok);
  });
}
/** Conta antiga ou código perdido: pede a senha e gera um novo. */
async function newCode(pass) { const d = await accountApi.newCode(pass); keepCode(); await showRecovery(d.recovery, account.user); }
/** Logo depois de entrar com a senha: quem ainda não tem código ganha um na hora. */
export async function firstCode(d, pass) { if (d.recovery) { keepCode(); await showRecovery(d.recovery, d.username); } else if (d.noRecovery) { try { await newCode(pass); } catch { /* sem rede: o aviso continua em Minha conta */ } } else keepCode(); }

export function openForgot(user = '', after = () => {}) {
  const b = shell('🔑 Esqueci a senha'), f = mk('form'), u = field('Nome da conta', 'text', 'username'), c = field('Código de resgate (XXXX-XXXX-XXXX-XXXX)', 'text', 'off'), p = field('Senha nova (mínimo 8)', 'password', 'new-password'), go = mk('button', 'on-main', 'Trocar a senha e entrar'); u.value = user; c.maxLength = 24; c.style.textTransform = 'uppercase';
  b.append(mk('p', '', 'Use o código que apareceu quando você criou a conta.'), f); f.append(u, c, p, go); const say = note(b); b.append(mk('p', 'small', 'Não tem o código? Se você ainda está conectado em outro aparelho, abra Minha conta lá e gere um novo.'));
  f.onsubmit = async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; say(tr('Conferindo…'), true); try { const d = await recoverAccount(u.value.trim(), c.value, p.value); keepCode(); await showRecovery(d.recovery, d.username); after(d); } catch (x) { say(x.message); } finally { go.disabled = false; } }; u.focus();
}

export function openMyAccount(changed = () => {}) {
  if (!account.token) return; const b = shell('👤 Minha conta'), who = mk('p', '', tr('Conta') + ': '), n = mk('b', '', account.user); n.translate = false; who.append(n); b.append(who);
  const part = (icon, title, text, open) => { const d = mk('details', 'acc-part'), s = mk('summary', '', `${icon} ${tr(title)}`), i = mk('div'); i.append(mk('p', 'small', text)); d.append(s, i); open(i, note(i)); b.append(d); return d; };
  const r = part('🔑', 'Código de resgate', 'É o que devolve a conta se você esquecer a senha. Gerar um novo cancela o anterior.', (i, say) => { const p = field('Sua senha', 'password', 'current-password'); i.append(p, act('Gerar código novo', 'on-main', () => newCode(p.value), say)); }); r.open = !hasCode();
  part('🔒', 'Trocar a senha', 'Os outros aparelhos saem da conta na hora.', (i, say) => { const p = field('Senha atual', 'password', 'current-password'), q = field('Senha nova (mínimo 8)', 'password', 'new-password'); i.append(p, q, act('Trocar', 'on-main', async () => { await changePassword(p.value, q.value); p.value = q.value = ''; say(tr('Senha trocada'), true); }, say)); });
  part('📦', 'Baixar meus dados', 'Um arquivo com o progresso e a lista de heróis desta conta.', (i, say) => i.append(act('Baixar', 'alt', async () => { const d = await accountApi.myData(), a = mk('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })); a.download = `reino-arcano-${account.user}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, say)));
  part('🗑️', 'Apagar a conta', 'Apaga heróis, itens, casa, amigos e progresso. Não tem volta.', (i, say) => { const p = field('Sua senha', 'password', 'current-password'), w = field('Escreva o nome da conta para confirmar', 'text', 'off'); i.append(p, w, act('Apagar para sempre', 'acc-danger', async () => { if (w.value.trim().toLowerCase() !== account.user.toLowerCase()) throw new Error(tr('O nome não confere.')); await eraseAccount(p.value); shutAccount(); changed('gone'); }, say)); });
  b.append(legalLinks());
}
export function legalLinks() { const p = mk('p', 'acc-legal'); for (const [t, h] of [['Termos de uso', './termos.html'], ['Privacidade', './privacidade.html']]) { const a = mk('a', '', t); a.href = h; a.target = '_blank'; a.rel = 'noopener'; p.append(a); } return p; }
