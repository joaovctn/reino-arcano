// Leitura da luta: seus efeitos com o tempo de cada um, o golpe que o chefe prepara, o dano do grupo e "todos prontos?".
// @imports-begin
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { mkBtn, mkEl, redrawPanel } from './ui.js';
import { battle } from '../enemies/battle.js';
import { MECHS } from '../enemies/tactics_calc.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { firmShort, firmText } from './threat_calc.js';
// @imports-end
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String));
// ---------- efeitos ativos ----------
// id no servidor → [ícone, o que faz, bom ou ruim]
export const EFFECTS = {
  rage: ['🔥', '+20% de dano', 1], wall: ['🛡️', 'Muralha: muito menos dano', 1], eagle: ['🦅', '+45% de crítico', 1], gust: ['💨', 'Flechas mais rápidas', 1], oath: ['🩸', 'Pacto: +25% de dano', 1], sombra: ['🌑', '+40% de crítico', 1], perfeita: ['⚡', 'Esquiva perfeita: todo golpe é crítico', 1], vinganca: ['⚔️', 'Vingança: a próxima técnica devolve o que você aguentou', 1], firme: ['🎯', 'Mira firme: parado, a técnica é crítica e 25% mais forte', 1], sobrecarga: ['✨', 'Sobrecarga: a próxima magia forte sai 60% maior', 1], circulo: ['🔮', 'Círculo arcano: mais dano enquanto pisa nele', 1], fogueira: ['🔥', 'Fogueira: vida e mana voltando', 1], exercito: ['💀', 'Exército de pé: o Guardião fica com 20% do dano', 1], ward: ['🔰', 'Escudo: menos dano', 1],
  lanca: ['🐎', 'Lança em riste', 1], riposte: ['⚔️', 'Contragolpe pronto', 1], almas: ['👻', 'Almas: mais dano', 1], stun: ['💫', 'Atordoado', 0], slow: ['🐌', 'Mais lento', 0], firmeza: ['🧱', 'Firmeza: o próximo atordoamento ou prisão dura metade', 1],
  gasto: ['🔧', 'Equipamento gasto: conserte na Forja', 0], quebrado: ['💥', 'Peça quebrada: vale metade até consertar na Forja', 0],
  risco: ['⚠️', 'Terra de risco: o que você apanhar aqui fica em risco até sair a pé', 0], espolio: ['💰', 'Seu espólio está no chão: volte e pegue antes de o tempo acabar', 0],
  riscofora: ['⚔️', 'Saia da luta para guardar o que está em risco', 0],
  impeto: ['⚡', 'Ímpeto: vigor, mana e maestria rendem +2% por ponto (até 5)', 1]
};
// v172: a frase curta do celular (a longa saía pela esquerda da tela no Mago, com o ícone junto). Efeito sem entrada aqui mostra a frase inteira, cortada com reticências se não couber
export const FX_SHORT = { gasto: 'Equipamento gasto', quebrado: 'Peça quebrada: vale metade', espolio: 'Espólio no chão: volte e pegue', vinganca: 'Vingança pronta', firme: 'Mira firme', sobrecarga: 'Sobrecarga pronta', circulo: 'Círculo arcano', exercito: 'Exército de pé', perfeita: 'Esquiva perfeita', impeto: 'Ímpeto' };
// v170: efeito com um texto que FICA ao lado do ícone (id → função que devolve [tela larga, celular] ou null). Quem registra é o dono do efeito (risk.js).
export const fxLabel = {};
function keepLabel(f) { const t = fxLabel[f.id]?.(); if (!t) { f.keep?.remove(); f.keep = null; f.keepT = ''; return; } const k = t.join('|'); if (f.keepT === k && f.keep?.isConnected) return; f.keepT = k; f.keep ??= mkEl('small', 'keep'); f.keep.replaceChildren(mkEl('span', 'w', t[0]), mkEl('span', 'n', t[1])); if (!f.keep.isConnected) f.el.append(f.keep); }
const look = id => { if (EFFECTS[id]) return EFFECTS[id]; const e = online.cat?.elixirs?.find(x => x.id === id); return e ? [e.icon, tr(e.text), 1] : null; };
let fx = [], strip = null;
/** Quantas cargas o efeito tem agora (0 = não tem). Sem criar nada: é chamada por quadro. */
export const effectN = id => { const now = performance.now(); for (const f of fx) if (f.id === id && f.end > now) return f.n || 0; return 0; };
export const hasEffect = id => { const now = performance.now(); for (const f of fx) if (f.id === id && f.end > now) return true; return false; };
export function onEffects(rows) {
  const now = performance.now(), was = new Map(fx.map(f => [f.id, f])); fx = rows.map(([id, left, n]) => { const o = was.get(id), aura = left < 0, end = aura ? Infinity : now + left * 1000, full = aura ? 1 : o && end <= o.end + 400 ? o.full : left * 1000; /* left -1: aura, vale até o servidor tirar da lista, sem contagem */ return { id, n, end, aura, full: Math.max(1, full), at: o ? o.at : now, look: look(id) }; }).filter(f => f.look); draw();
}
function draw() {
  if (!strip) { strip = mkEl('div'); strip.id = 'onfx'; document.getElementById('bars').append(strip); } strip.replaceChildren();
  for (const f of fx) { const [ic, t0, good] = f.look, text = f.id === 'firmeza' ? tr(firmText(f.n, online.cat)) : t0, c = mkEl('span', `fx${good ? '' : ' bad'}`), i = mkEl('i', '', ic); f.el = c; f.num = mkEl('b', '', ''); c.append(i, f.num); if (f.n > 1 || f.id === 'impeto' && f.n > 0) c.append(mkEl('em', '', `×${f.n}`)); /* v174: o ímpeto mostra o número desde o 1 */ c.dataset.fx = f.id; f.keep = null; if (fxLabel[f.id]) keepLabel(f); else if (performance.now() - f.at < 1700) { const brief = f.id === 'firmeza' ? tr(firmShort(f.n, online.cat)) : FX_SHORT[f.id] ? tr(FX_SHORT[f.id]) : '', t = brief ? mkEl('small', 'tmp') : mkEl('small', '', text); if (brief) t.append(mkEl('span', 'w', text), mkEl('span', 'n', brief)); /* v171: frase curta no celular */ c.append(t); setTimeout(() => t.remove(), Math.max(50, 1700 - (performance.now() - f.at))); } strip.append(c); }
}
const short = s => s >= 60 ? `${Math.ceil(s / 60)}m` : s >= 9.95 ? `${Math.ceil(s)}` : s.toFixed(1);
function tickEffects(now) {
  if (!fx.length) return; const n = fx.length; fx = fx.filter(f => f.end > now); if (fx.length !== n) draw();
  for (const f of fx) { if (fxLabel[f.id]) keepLabel(f); if (f.aura) { if (f.num.textContent) f.num.textContent = ''; f.el.style.setProperty('--k', '360deg'); continue; } const s = (f.end - now) / 1000, t = short(s); if (f.num.textContent !== t) f.num.textContent = t; f.el.style.setProperty('--k', `${Math.max(0, Math.min(1, (f.end - now) / f.full)) * 360}deg`); f.el.classList.toggle('end', s < 2.5); }
}

// ---------- o golpe que o chefe está preparando ----------
const SLAMS = [['Krag', 'Machado do Exército'], ['Malakor', 'Peso da Coroa'], ['O Guardião', 'Mão do Esquecimento'], ['Vulkar', 'Queda da Montanha'], ['O Sineiro', 'Badalada'], ['Glacius', 'Avalanche'], ['Astério', 'Passo do Titã'], ['Azhul', 'Mordida do Devorador']];
const MECH_NAME = { escudo: ['Escudo de guerra', 'quebre o escudo'], fuga: ['Explosão', 'saia de perto'], abrigo: ['Onda de morte', 'corra para o chefe'], cruz: ['Feixes em cruz', 'desvie dos feixes'], chuva: ['Chuva de fogo', 'não pare'], ondas: ['Três ondas', 'entre onde já bateu'] };
export const slamName = boss => (SLAMS.find(s => String(boss || '').startsWith(s[0])) || ['', 'Golpe esmagador'])[1];
let cast = null, bar = null;
export function bossCast(name, tip, secs) {
  if (!bar) { bar = mkEl('div'); bar.id = 'bosscast'; document.getElementById('bossbar').append(bar); } const now = performance.now(); cast = { at: now, end: now + secs * 1000, fill: mkEl('i') }; bar.replaceChildren(cast.fill, mkEl('b', '', `${tr(name)}${tip ? ` · ${tr(tip)}` : ''}`)); bar.hidden = false; document.body.classList.add('bosscasting');
}
export function castSlam(x, z, secs) { const b = battle.boss; if (b?.alive && Math.hypot(b.pos.x - x, b.pos.z - z) < 45) bossCast(slamName(b.mmoName), 'saia do círculo', secs); }
export function castMech(e, what) { if (e !== battle.boss) return; if (what === 'off' || what === 'quebrou' || what === 'grito') { hideCast(); } else if (MECH_NAME[what]) bossCast(...MECH_NAME[what], MECHS[what].dur); }
function hideCast() { cast = null; if (bar) bar.hidden = true; document.body.classList.remove('bosscasting'); }
function tickCast(now) { if (!cast) return; const k = (now - cast.at) / (cast.end - cast.at); if (k >= 1 || !battle.boss?.alive) { hideCast(); return; } cast.fill.style.width = `${k * 100}%`; bar.classList.toggle('now', k > .7); }

// ---------- dano do grupo ----------
const KEY = 'reino-medidor'; let meter = null, meterOn = false, box = null; try { meterOn = localStorage.getItem(KEY) === '1'; } catch { /* sem armazenamento: começa fechado */ }
const big = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : String(n);
export function toggleMeter() { meterOn = !meterOn; try { localStorage.setItem(KEY, meterOn ? '1' : ''); } catch { /* vale até fechar */ } drawMeter(); }
export function onMeter(m) { meter = m; drawMeter(); }
export function meterShares(rows) { const top = Math.max(1, ...rows.map(r => r[3])), sum = Math.max(1, rows.reduce((s, r) => s + r[3], 0)); return rows.map(r => ({ id: r[0], name: r[1], cls: r[2], dmg: r[3], hurt: r[4], k: r[3] / top, pct: Math.round(r[3] / sum * 100) })); }
function drawMeter() {
  const host = document.getElementById('onparty'); if (!host) return; if (!box) { box = mkEl('div', 'on-meter'); box.id = 'onmeter'; } if (!box.isConnected) host.after(box); box.hidden = !meterOn || !online.party?.length; if (box.hidden) return; box.replaceChildren();
  if (!meter) { box.append(mkEl('small', '', '📊 O dano do grupo aparece na próxima luta')); return; } const COL = { warrior: '#c2553a', archer: '#6f9a45', mage: '#4a86c9', dark_mage: '#8f55b8' };
  for (const r of meterShares(meter.r)) { const d = mkEl('div', r.id === online.pid ? 'me' : ''), f = mkEl('i'), n = mkEl('b', '', r.name); n.translate = false; f.style.width = `${r.k * 100}%`; f.style.background = COL[r.cls] || '#777'; d.append(f, n, mkEl('span', '', `${big(Math.round(r.dmg / meter.s))}/s · ${r.pct}%`)); box.append(d); }
}

// ---------- todos prontos? ----------
let readyT = 0; export const readyMark = id => online.ready?.get(id);
export const askReady = () => act('ready', 'ask');
export function onReady(what, a, b, c) {
  if (what === 'ask') {
    document.getElementById('onready')?.remove(); if (c === online.pid) { banner('✋ Perguntando ao grupo…', 1.8); return; } sound.banner(); const d = mkEl('div', 'on-card'); d.id = 'onready'; const n = mkEl('b', '', a); n.translate = false; const r = mkEl('div', 'on-two'), say = v => () => { act('ready', v); d.remove(); };
    r.append(mkBtn('✔ Pronto', say('yes'), 'on-main'), mkBtn('Ainda não', say('no'))); d.append(n, mkEl('span', '', 'pergunta: todos prontos?'), r); document.body.append(d); setTimeout(() => d.remove(), b * 1000); return;
  }
  online.ready = new Map(a.map(r => [r[0], r[2]])); readyT = performance.now() + (b ? 6000 : 21000); redrawPanel(); if (!b) return; const no = a.filter(r => r[2] === 0).map(r => r[1]), far = a.filter(r => !r[3]).map(r => r[1]);
  if (c) { sound.win(); banner(far.length ? `✅ Todos prontos! Falta chegar na praça: ${far.join(', ')}` : '✅ Todos prontos!', 3); } else banner(`✋ Ainda não: ${no.join(', ')}`, 3);
}
export function tickFightHud() { const now = performance.now(); tickEffects(now); tickCast(now); if (online.ready && now > readyT) { online.ready = null; redrawPanel(); } }
export function dropFightHud() { fx = []; strip?.replaceChildren(); hideCast(); meter = null; box?.remove(); online.ready = null; document.getElementById('onready')?.remove(); }
