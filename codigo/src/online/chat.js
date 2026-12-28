// Conversa por canal: reino, grupo, clã e recados, com frases prontas para quem está com as mãos ocupadas.
// @imports-begin
import { tr } from '../ui/i18n.js';
import { closePanel, feed, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { online } from './state.js';
import { sound } from '../core/audio.js';
import { openFriends } from './realm.js';
// @imports-end
// O texto dos outros entra sempre como texto puro. Frase pronta viaja como número e cada um lê no próprio idioma.
export const PHRASES = ['Olá!', 'Preciso de ajuda aqui', 'Bora para a masmorra?', 'Chefe aqui!', 'Esperem por mim', 'Já volto', 'Obrigado!', 'Boa luta!'];
export const phrase = t => { const m = /^\/q(\d)$/.exec(t); return m && PHRASES[m[1]] ? tr(PHRASES[m[1]]) : t; };
const CH = [['', '🌐 Reino', '#e8dfcb'], ['g', '👥 Grupo', '#8fd3ff'], ['c', '🏰 Clã', '#a7e08a'], ['t', '💌 Recados', '#f7a8d8']], color = ch => CH.find(c => c[0] === ch)?.[2] || CH[0][2];
const log = []; let ch = '', unread = 0, list = null;
const put = m => { log.push(m); if (log.length > 80) log.shift(); if (list?.isConnected) { if (ch === '' ? m.ch !== 't' : m.ch === ch) { list.append(line(m)); list.scrollTop = 1e6; } } else if (!m.mine) { unread++; badge(); } };
const badge = () => { const b = document.getElementById('onchatbtn'); if (b) b.dataset.n = unread > 9 ? '9+' : unread || ''; };
// tocar no nome abre o que dá para fazer com aquela pessoa: silenciar ou denunciar
const WHY = [['ofensa', 'Ofensa'], ['assedio', 'Assédio'], ['golpe', 'Golpe'], ['spam', 'Propaganda']]; let muted = null;
const mod = (...a) => online.act('Act', 'mod', a.map(String));
export function personRow(id, name) {
  const w = mkEl('div', 'ch-who'), pick = () => { w.replaceChildren(mkEl('span', '', 'Por quê?')); for (const [k, t] of WHY) w.append(mkBtn(t, () => { mod('report', id, k); w.remove(); })); };
  w.append(mkBtn('🔇 Silenciar', () => { mod('mute', id); for (const m of log) if (m.id === id) m.off = 1; w.remove(); redrawPanel(); }), mkBtn('🚩 Denunciar', pick)); w.setAttribute('aria-label', name); return w;
}
export function onMuted(what, a) { if (what === 'list') { muted = a || []; redrawPanel(); } }
export function openMuted() {
  muted = null; mod('list'); openPanel('🔇 Silenciados', b => {
    if (!muted) { b.append(mkEl('p', 'on-empty', 'Buscando…')); return; } if (!muted.length) b.append(mkEl('p', 'on-empty', 'Você não silenciou ninguém.'));
    for (const [acc, name] of muted) { const r = mkEl('div', 'on-item'), n = mkEl('b', 'on-it', name); n.translate = false; r.append(n, mkBtn('Voltar a ouvir', () => mod('unmute', acc))); b.append(r); } b.append(mkBtn('💬 Conversa', () => openChat(), 'on-main'));
  });
}
function line(m) { const d = mkEl('div', 'ch-l'), n = mkEl(m.id && !m.mine ? 'button' : 'b', 'ch-n', m.name + ': '), t = mkEl('span', '', m.text); n.translate = t.translate = false; n.style.color = color(m.ch); if (m.id && !m.mine) { n.type = 'button'; n.onclick = () => { const o = d.querySelector('.ch-who'); if (o) o.remove(); else d.append(personRow(m.id, m.name)); }; } d.append(n, t); return d; }
export function onChat(id, name, raw, c = '') { const text = phrase(raw), mine = id === online.pid; const l = feed(text, `${c === 'g' ? '👥 ' : c === 'c' ? '🏰 ' : ''}${name}`); if (l.firstChild?.style) l.firstChild.style.color = color(c); put({ ch: c, id, name, text, mine }); }
export function onLetter(name, text, mine) { put({ ch: 't', name: mine ? `→ ${name}` : name, text, mine }); }
export const sayTo = t => { const text = t.trim(); if (text) online.act('Chat', (ch === 'g' || ch === 'c' ? `/${ch} ` : '') + text); };
export function openChat(focus = false) {
  if (!online.me) return; if (ch === 'g' && !online.party?.length || ch === 'c' && !online.me.clan) ch = ''; openPanel('💬 Conversa', b => {
    unread = 0; badge(); const tabs = mkEl('div', 'on-tabs'); for (const [k, n] of CH) { const x = mkBtn(n, () => { ch = k; redrawPanel(); }, ch === k ? 'on' : ''); x.disabled = k === 'g' && !online.party?.length || k === 'c' && !online.me.clan; tabs.append(x); }
    list = mkEl('div', 'ch-list'); for (const m of log) if (!m.off && (ch === '' ? m.ch !== 't' : m.ch === ch)) list.append(line(m)); if (!list.firstChild) list.append(mkEl('p', 'on-empty', ch === 't' ? 'Recados chegam aqui. Para mandar um, abra Amigos.' : 'Ninguém falou ainda. Comece você!')); b.append(tabs, list); setTimeout(() => { if (list) list.scrollTop = 1e6; });
    if (ch === 't') { b.append(mkBtn('💌 Amigos', openFriends, 'on-main')); return; }
    const q = mkEl('div', 'ch-q'); PHRASES.forEach((t, i) => q.append(mkBtn(t, () => { sayTo('/q' + i); }))); const f = mkEl('form', 'ch-f'), i = mkEl('input', 'on-input'); i.maxLength = 116; i.placeholder = tr('Fale com o reino…'); i.enterKeyHint = 'send'; i.setAttribute('aria-label', 'Mensagem'); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') closePanel(); };
    const s = mkEl('button', 'on-main', 'Enviar'); s.type = 'submit'; f.append(i, s); f.onsubmit = e => { e.preventDefault(); sayTo(i.value); i.value = ''; }; b.append(q, f, mkBtn('🔇 Silenciados', openMuted, 'ch-mute')); if (focus) setTimeout(() => i.focus(), 60);
  }, () => { list = null; });
}
export const dropChat = () => { log.length = 0; unread = 0; ch = ''; badge(); };
