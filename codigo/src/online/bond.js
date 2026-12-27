// Mestre e aprendiz: quem já sabe ajuda quem está chegando, e os dois ganham. As contas são do servidor (Zone.Home.cs).
// @imports-begin
import { online } from './state.js';
import { mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { V } from '../core/util.js';
import { player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { rand, rv } from '../core/math.js';
import { glow } from '../fx/particles.js';
import { tr } from '../ui/i18n.js';
// @imports-end
const act = (...a) => online.act('Act', 'bond', a.map(String)); let mine = null, pupils = [], formed = 0, able = [];
export function onBonds(m, p, f, a) { mine = m; pupils = p || []; formed = f || 0; able = a || []; redrawPanel(); }
export function onBond(what, id, x, master, others) {
  const p = id === online.pid ? V(player.x, groundY(player.x, player.z), player.z) : others.get(id)?.g.position.clone(), gold = [2.8, 2, .7];
  if (what === 'made') { banner(`🎓 ${x} e você agora são mestre e aprendiz`, 4); sound.win(); if (p) { beam(p, gold, 22, 1.2, 1.4); thread(p); } }
  else if (what === 'level') { if (p) { shockRing(p, gold, .6, 6, .6, .4); thread(p); } banner(`🎓 Seu aprendiz chegou ao nível ${x}`, 2.6); sound.perk(); }
  else if (what === 'step') { banner(`🎓 Nível ${x}: um marco do aprendizado. Prêmio para os dois!`, 4); sound.win(); if (p) beam(p, gold, 20, 1, 1.2); }
  else if (what === 'grad') { banner(master ? `🎓 ${x} se formou com você!` : `🎓 Você se formou! ${x} deixou uma lâmina para você`, 6); sound.reborn(); const q = p || V(player.x, groundY(player.x, player.z), player.z); setTimeout(() => { beam(q, gold, 40, 1.8, 3); for (const [d, r] of [[0, 8], [180, 15], [360, 24]]) setTimeout(() => shockRing(q, gold, 1, r, .9, .5), d); for (let i = 0; i < 90; i++) { const a = rand(0, 6.283), v = rand(2, 7); glow.add(q.x, q.y + rand(2, 6), q.z, Math.cos(a) * v, rand(2, 8), Math.sin(a) * v, rand(1.4, 2.8), .17, .05, i % 3 ? gold : [2.6, 2.6, 2.6], [.5, .35, .1], 1, .8, 4); } }, 1300); }
}
// o fio de luz entre os dois
function thread(p) { for (let i = 0; i < 40; i++) { const u = i / 40, y = Math.sin(u * Math.PI) * 1.6; glow.add(player.x + (p.x - player.x) * u, groundY(player.x, player.z) * (1 - u) + p.y * u + 1.3 + y, player.z + (p.z - player.z) * u, rv(.2), rand(-.2, .4), rv(.2), .5 + u * .8, .16, .03, [2.8, 2, .7], [.7, .4, .1], 1, 0, 0); } }
export function openBond() {
  if (!online.me) return; act('list'); openPanel('🎓 Mestre e aprendiz', b => {
    const me = online.me, c = online.cat.bond, line = (n, s, ...x) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', n), mkEl('small', '', s)); r.append(t, ...x); return r; };
    b.append(mkEl('p', '', `Quem tem nível ${c.master} ou mais pode adotar quem está começando (até o nível ${c.pupil}). No mesmo grupo e perto, o aprendiz ganha 30% mais experiência, e o mestre recebe ouro e experiência a cada nível dele.`), mkEl('p', 'on-empty', `Nos níveis 10, 20 e ${c.grad} há um prêmio para os dois. No ${c.grad} o aprendiz se forma e ganha uma lâmina.`));
    if (mine) { b.append(mkEl('h4', '', '🧑‍🏫 Seu mestre'), line(mine.name, `${tr(mine.on ? '🟢 no reino' : '⚪ fora do reino')} · ${mine.levels} níveis juntos${mine.near ? ' · ' + tr('✨ perto de você') : ''}`, mkBtn('Deixar', () => act('leave')))); }
    if (pupils.length || formed) b.append(mkEl('h4', '', `🧒 Seus aprendizes · ${pupils.length}/${c.max}`)); if (formed) b.append(mkEl('p', 'on-sum', `🎓 ${formed} formados`));
    for (const [acc, name, id, , lv, n, paid] of pupils) { const r = line(`${id ? '🟢' : '⚪'} ${name}`, `${id ? `Nv ${lv}` : tr('⚪ fora do reino')} · ${n} níveis juntos`, mkBtn('Soltar', () => act('drop', acc))); const bar = mkEl('div', 'bd-st'); for (const s of [10, 20, c.grad]) bar.append(mkEl('i', paid >= s ? 'on' : '', String(s))); r.append(bar); b.append(r); }
    if (me.lv >= c.master && pupils.length < c.max) { b.append(mkEl('h4', '', 'Quem pode ser seu aprendiz')); if (!able.length) b.append(mkEl('p', 'on-empty', 'Ninguém começando no reino agora.')); for (const [id, name, , lv] of able) b.append(line(name, `Nível ${lv}`, mkBtn('Convidar', () => act('ask', id), 'on-main'))); } else if (!mine && me.lv < c.master) b.append(mkEl('p', 'on-empty', `Peça a um amigo de nível ${c.master} ou mais para abrir esta tela e convidar você.`));
  });
}
