// Raide do Devorador e Desafio da Semana: painéis, avisos e o que cada classe tem que fazer. Quem decide é o servidor.
// @imports-begin
import { online } from './state.js';
import { closePanel, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { openFinder } from './social2.js';
import { sound } from '../core/audio.js';
import { banner, popNumber } from '../ui/hud.js';
import { tr } from '../ui/i18n.js';
import { battle } from '../enemies/battle.js';
import { S, player } from '../state.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { decal, dome } from '../fx/classfx.js';
import { beam, embers, shockRing } from '../fx/spellfx.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { impact } from '../fx/impact.js';
import { rand, rv } from '../core/math.js';
import { bossCast } from './fight_hud.js';
// @imports-end
const act = (what, ...a) => online.act('Act', what, a.map(String)), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, ICO = { warrior: '⚔️', archer: '🏹', mage: '🧙', dark_mage: '☠️' };
const row = (title, sub, ...bs) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', title)); if (sub) t.append(mkEl('small', '', sub)); r.append(t, ...bs); return r; };
export const ROLES = {
  warrior: ['Guerreiro', 'Entre no círculo do Esmagar e levante a Muralha: o golpe para em você e o chefe fica aberto.'],
  archer: ['Arqueiro', 'Derrube os Olhos. Eles voam alto e curam o chefe, e só flecha fere de verdade.'],
  mage: ['Mago', 'Rache a Casca em Brasa. Só magia arcana quebra, e gelo e meteoro racham em dobro.'],
  dark_mage: ['Mago das Trevas', 'Pare as Almas antes que cheguem à boca dele. Só você fere quem já morreu.']
};
export function openRaid() {
  if (!online.me) return; openPanel('👹 Raide do Devorador', b => {
    const me = online.me, cat = online.cat, n = (online.party || []).length + 1, low = me.lv < (cat.raidLv || 20), full = n >= (cat.raidMin || 4), lead = !(online.party || []).some(m => m[8]);
    b.append(mkEl('p', 'on-sum', 'Azhul comeu as coroas de sete reis. De 4 a 8 heróis, três fases, e cada classe com uma tarefa.'));
    const x = mkBtn(low ? `Nv ${cat.raidLv}` : full ? '👹 Entrar na raide' : '👹 Entrar em modo ensaio', () => { act('crypt', 'enter', 'raide'); closePanel(); }, 'on-main'); x.disabled = low || !!me.inst || !lead; b.append(x);
    b.append(mkEl('p', 'on-empty', full ? me.chest ? 'O baú da semana está cheio: peça do Devorador garantida, gema de grau II e chance de lendário.' : 'Você já abriu o baú desta semana. Ainda há ouro, essência e chance de peça.' : `Seu grupo tem ${n}. Com menos de 4 é ensaio: o chefe tem menos vida, dá para aprender a luta, e o prêmio é pela metade.`), mkBtn('🔎 Procurar gente para a raide', openFinder));
    b.append(mkEl('h4', '', 'O papel de cada classe')); for (const [k, [name, text]] of Object.entries(ROLES)) { const r = row(`${ICO[k]} ${name}`, text); if (k === me.cls) r.classList.add('on'); b.append(r); }
    b.append(mkEl('p', 'on-empty', 'Faltou uma classe no grupo? A tarefa dela fica mais fácil e qualquer um faz.'), mkEl('h4', '', 'As três fases'), row('1 · A Fome', 'Esmagar e Olhos.'), row('2 · A Brasa', 'Casca em Brasa, Almas e Esmagar.'), row('3 · O Vazio', 'Tudo junto, e o Golpe Dividido: quem está vivo divide o dano dentro do círculo.'));
  });
}
let week = null;
export function onWeek(what, a, b, c, rules, king, boss) {
  if (what === 'top') { week = { solo: a, team: b, days: c, rules, king, boss }; redrawPanel(); return; }
  sound.win(); banner(`⏱️ Desafio vencido em ${clock(a)}${b ? ' · seu melhor tempo!' : ''} · ${c}º lugar`, 6);
}
export function openWeek() {
  if (!online.me) return; act('week'); openPanel('⏱️ Desafio da Semana', b => {
    const me = online.me, cat = online.cat, low = me.lv < (cat.weeklyLv || 10); b.append(mkEl('p', 'on-sum', 'Três salas e um chefe, contra o relógio. As duas regras valem para todo mundo e mudam toda segunda-feira.')); if (!week) return;
    for (const id of week.rules) { const r = cat.rules.find(q => q.id === id); if (r) b.append(row(`${r.icon} ${r.name}`, r.text)); } b.append(mkEl('p', 'on-empty', `Chefe da semana: ${tr(week.boss)}`));
    const x = mkBtn(low ? `Nv ${cat.weeklyLv}` : me.week1 ? '⏱️ Começar · prêmio triplo na primeira vitória' : '⏱️ Começar', () => { act('crypt', 'enter', 'desafio'); closePanel(); }, 'on-main'); x.disabled = low || !!me.inst; b.append(x);
    if (week.king) b.append(mkEl('p', 'on-sum', `👑 ${tr('Dono da semana passada')}: ${week.king}`)); b.append(mkEl('p', 'on-empty', `Os três primeiros de cada placar ganham ${cat.weekPrize.join(', ')} de ouro. Faltam ${week.days} dia(s).`));
    for (const [name, rows] of [['Placar · sozinho', week.solo], ['Placar · em grupo', week.team]]) { b.append(mkEl('h4', '', name)); if (!rows.length) b.append(mkEl('p', 'on-empty', 'Ninguém terminou ainda. O primeiro lugar está vazio.')); rows.forEach(([who, cls, secs, n, mine], i) => { const r = row(`${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} ${ICO[cls] || ''} ${who}`, `${clock(secs)}${n > 1 ? ` · ${tr('grupo de')} ${n}` : ''}`); if (mine) r.classList.add('on'); b.append(r); }); }
  });
}
// ---------- avisos da raide ----------
const mine = cls => online.me?.cls === cls, core = () => battle.boss?.pos || player; let crush = null;
export function onRaid(what, a, b, c) {
  const p0 = core(), p = V(p0.x, groundY(p0.x, p0.z), p0.z);
  if (what === 'crush') { crush = { id: a, t: c }; bossCast('Esmagar', 'Muralha dentro do círculo', c); const me = a === online.pid; banner(mine('warrior') ? '🛡️ SUA VEZ: entre no círculo e levante a Muralha!' : me ? '🎯 O Esmagar é em você! Fique perto do Guerreiro!' : `🎯 O Esmagar vai cair em ${b}!`, c); sound.warCry(); }
  else if (what === 'stopped') { crush = null; const q = V(b, groundY(b, c), c); dome(q, 7, .8, '#ffcf6a', { burst: true }); shockRing(q, [4, 3, 1], 1, 14, .6, .4); beam(q, [3.4, 2.4, .8], 18, 1.4, .7); sound.block?.(); sound.groundSlam(q); S.shake = Math.max(S.shake, 1.4); S.hitStop = Math.max(S.hitStop || 0, .12); banner(`🛡️ ${a} segurou o golpe! Ataquem!`, 3); }
  else if (what === 'eyes') { banner(mine('archer') ? '🏹 SUA VEZ: derrube os Olhos, eles curam o chefe!' : '👁️ Os Olhos se abriram! Protejam o Arqueiro!', 3.4); sound.roar(p); }
  else if (what === 'souls') { banner(mine('dark_mage') ? '☠️ SUA VEZ: pare as Almas antes que ele as coma!' : '👻 As Almas estão andando para a boca dele!', 3.4); sound.abyss(); }
  else if (what === 'shell') { if (a === b) { banner(mine('mage') ? '🧙 SUA VEZ: rache a Casca! Gelo e meteoro valem o dobro!' : '🔥 Ele se cobriu de brasa! Afastem-se até o Mago rachar a casca!', 3.4); decal('mark', p, 11, 3, '#ff5a1a'); embers(p, 40, 9); } else { sparks(p.clone().setY(p.y + 4), 8, [4, 1.6, .4], 10, .5); popNumber(p.clone().setY(p.y + 7), `🔥 ${a}`, '#fdba74'); } }
  else if (what === 'cracked') { shockRing(p, [4, 1.6, .4], 1, 16, .7, .5); sparks(p.clone().setY(p.y + 4), 50, [4, 1.8, .5], 18, .9); sound.crumble(p); S.shake = Math.max(S.shake, 1.2); banner(`💥 ${a} rachou a casca! Ataquem!`, 3); }
  else if (what === 'fed') { decal('vortex', p, 6, 1.4, '#8a1a2a'); popNumber(p.clone().setY(p.y + 7), 'alma devorada', '#f87171'); sound.soulDrain?.(); }
  else if (what === 'phase') { banner(a === 2 ? '🔥 Fase 2 · A Brasa' : '🕳️ Fase 3 · O Vazio', 4); impact.darkT = Math.max(impact.darkT, 5); dome(p, 20, 1, a === 2 ? '#ff5a1a' : '#8a1a2a', { burst: true }); sound.roar(p); S.shake = Math.max(S.shake, 1.8); }
}
// o círculo do Esmagar anda com quem foi marcado; a brasa sai do chefe enquanto a casca existir
let beat = 0;
export function tickRaid(dt, spotOf) {
  const r = online.run; if (r?.kind !== 'raide') { crush = null; return; } if (crush) { crush.t -= dt; const q = spotOf(crush.id); if (q && (beat -= dt) <= 0) { beat = .12; decal('mark', V(q.x, 0, q.z), 7, .2, '#ff3a2a'); } if (crush.t <= 0) { if (q) { const p = V(q.x, groundY(q.x, q.z), q.z); decal('crack', p, 8, 3, '#ff5a1a'); dust(p, 20, 6, 5); shockRing(p, [4, 1.4, .4], 1, 12, .5, .35); sound.groundSlam(p); S.shake = Math.max(S.shake, 1.4); } crush = null; } }
  if (r.shell > 0 && Math.random() < .8) { const p = core(), a = rand(0, 6.283), q = rand(2, 11); glow.add(p.x + Math.cos(a) * q, groundY(p.x, p.z) + rand(.1, .8), p.z + Math.sin(a) * q, rv(.6), rand(2, 6), rv(.6), rand(.5, 1.1), .5, .08, [4, 1.3, .2], [.6, .1, 0], 1, 0, 0); }
}
export const raidLine = r => r.kind === 'raide' ? `👹 ${r.real ? '' : tr('Ensaio') + ' · '}${tr('Fase')} ${Math.min(3, r.n + 1)}/3${r.shell ? ` · 🔥 ${r.shell}` : ''} · ${clock(r.t)}` : r.kind === 'desafio' ? `⏱️ ${clock(r.t)} · ${Math.min(r.n + 1, 4)}/4 · ${(r.rules || []).map(i => online.cat.rules.find(q => q.id === i)?.icon).join(' ')}` : '';
