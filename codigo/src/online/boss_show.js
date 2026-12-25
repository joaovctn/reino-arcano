// Presença dos chefes no mundo online: a entrada, a música de cada um e o aviso no chão antes do golpe.
// @imports-begin
import { S } from '../state.js';
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { sound } from '../core/audio.js';
import { decal } from '../fx/classfx.js';
import { setBossTheme } from '../core/music.js';
import { fillRing } from '../fx/mechfx.js';
// @imports-end
// nome no servidor → tema da música, frase da entrada e cor
export const BOSS_SHOW = [
  ['Krag', 'guerra', 'Um rei que ninguém coroou', '#ff8a3a'], ['Malakor', 'orgao', 'Ele se sentou no trono como homem', '#a855f7'], ['O Guardião Esquecido', 'orgao', 'Ninguém lembra o que ele guarda', '#7ddfb0'], ['Vulkar', 'forja', 'A montanha respira por ele', '#ff6a2a'],
  ['O Sineiro Afogado', 'sino', 'Ele toca para quem ainda não morreu', '#5cc8ff'], ['Glacius', 'gelo', 'Ele foge de alguma coisa', '#a5e3ff'], ['Astério', 'tita', 'Um dia ele atravessou gente', '#e5b94c'],
];
export const showOf = name => BOSS_SHOW.find(b => String(name || '').startsWith(b[0])) || null;
const met = new Map(); let bars = null, theme = '';
function intro(e, [, , line, color]) {
  if (S.intro || online.dead) return; bars?.remove(); bars = document.createElement('div'); bars.id = 'bossin'; const mk = (t, x) => { const n = document.createElement(t); n.textContent = x; return n; }, c = document.createElement('div'); c.append(mk('b', tr(e.mmoName)), mk('span', tr(line))); c.style.setProperty('--bc', color); bars.append(document.createElement('i'), c, document.createElement('i')); document.body.append(bars);
  const me = bars; setTimeout(() => me.classList.add('off'), 2500); setTimeout(() => { me.remove(); if (bars === me) bars = null; }, 3100); sound.roar(e.pos); S.shake = Math.max(S.shake, .9); decal('rune', e.pos, 6, 2.4, color);
}
export function tickBossShow(boss) {
  const s = boss && showOf(boss.mmoName), fight = s && (boss.rawSt >= 2 || boss.hp < boss.maxHp * .995), want = fight && !online.dead ? s[1] : ''; if (want !== theme) setBossTheme(theme = want);
  if (!fight) return; const last = met.get(boss.netId); if (last === undefined) { if (met.size > 40) met.clear(); met.set(boss.netId, 1); intro(boss, s); }
}
// golpe comum do chefe: o anel mostra até onde ele alcança e enche até a hora de bater
export function bossSwing(e) { if (e.worldBoss && !e.guardDome && !e.slam) fillRing(e.pos.x, e.pos.z, Math.max(3, 3.2 + (e.radius || 1)), .6, '#ff9a3a', true); }
export function dropBossShow() { bars?.remove(); bars = null; if (theme) setBossTheme(theme = ''); }
