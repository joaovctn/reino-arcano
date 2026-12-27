// Madrugada e rancor no navegador: avisos, o sol queimando quem ficou, os olhos no escuro e quem está atrás de você. As regras são do servidor (Zone.Wild.cs).
// @imports-begin
import { online } from './state.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { glow, smk } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { skillName } from './world.js';
import { feed } from './ui.js';
import { S, player } from '../state.js';
import { decal } from '../fx/classfx.js';
import { shockRing } from '../fx/spellfx.js';
import { toast } from '../meta/achievements.js';
import { Q } from '../config.js';
import { groundY } from '../world/buildings.js';
// @imports-end
let whisper = 9; export const wild = { night: false };
export function onNight(on) { wild.night = !!on; if (!online.me || online.me.inst) return; if (on) { sound.nightfall?.(); banner('🌑 Madrugada. Coisas que só existem agora saíram para caçar', 4.4); } else { sound.dawn?.(); banner('🌅 O sol voltou. O que restava virou cinza', 3); } }
export function onDawn(e) { const p = e.pos.clone(); for (let i = 0; i < 26; i++) glow.add(p.x + rv(.6), p.y + rand(.1, e.height || 2), p.z + rv(.6), rv(1), rand(1, 4), rv(1), rand(.6, 1.6), rand(.1, .3), .02, [3.6, 1.5, .4], [.4, .1, .02], 1, .4, -1); for (let i = 0; i < 10; i++) smk.add(p.x + rv(.5), p.y + rand(.2, e.height || 2), p.z + rv(.5), rv(.5), rand(.5, 1.4), rv(.5), 1.6, .4, 1.5, [.12, .1, .1], [.04, .04, .04], .5, 0, 0); }
export function onGrudge(what, name, rank, a, mine, x, z) {
  const me = online.me; if (what === 'born') { const sk = a ? skillName(a) : ''; feed(`😈 ${name} tomou nome${sk ? ` e aprendeu a se defender de ${sk}` : ''}`); if (mine) setTimeout(() => { sound.grudge?.(); banner(rank > 1 ? `😈 ${name} ficou ainda mais forte` : `😈 Ele agora tem nome: ${name}`, 4.6); }, 900); else if (me && !me.inst && Math.hypot(x - player.x, z - player.z) < 90) banner(`😈 ${name} está por perto`, 3); return; }
  if (what === 'seen') { sound.grudge?.(); S.shake = Math.max(S.shake, .4); banner(`😈 ${name} lembrou de você`, 3.4); const e = online.mobOf?.(rank); if (e) { decal('mark', e.pos, 4, 2.4, '#ff3a2a'); shockRing(e.pos, [3.4, .5, .3], .6, 8, .6, .4); } return; }
  if (what === 'down') { sound.win(); toast(mine ? '⚔️ Vingança' : '😈 Caçador de nomes', name); }
}
export const grudgeMarks = () => (online.on && !online.me?.inst ? online.gr || [] : []).map(([name, lv, x, z, rank, mine]) => ({ x, z, icon: '😈', color: mine ? '#ff5a4a' : '#c4b5d8', name: `${name} · Nv ${lv}`, r: 0 }));
export function tickWild(dt) {
  if (!wild.night || !online.on || !S.playing || online.me?.inst || online.dead) return; const out = player.x * player.x + player.z * player.z > 62 * 62;
  if (out && Q.shadow !== 0 && Math.random() < dt * 5) { const a = rand(0, 6.283), r = rand(5, 16), x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r; smk.add(x, groundY(x, z) + .3, z, rv(.4), .05, rv(.4), 4, 1.6, 2.6, [.05, .06, .1], [.03, .03, .06], .2, 0, 0); } // névoa rasteira
  if (out && (whisper -= dt) <= 0) { whisper = rand(11, 24); sound.whisper?.(); }
}
