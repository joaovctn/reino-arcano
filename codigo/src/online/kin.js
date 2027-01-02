// v166: famílias de monstros no mundo online. O servidor avisa ("kin", id do monstro, o que houve, …) e aqui só se desenha:
// @imports-begin
import { V, distXZ } from '../core/util.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { banner, popNumber } from '../ui/hud.js';
import { kinClear, kinSet } from './kin_calc.js';
import { endZone, fillRing } from '../fx/mechfx.js';
import { warnArea } from '../ui/danger.js';
import { online } from './state.js';
import { sound } from '../core/audio.js';
import { decal } from '../fx/classfx.js';
import { dust, sparks } from '../fx/particles.js';
import { shockRing } from '../fx/spellfx.js';
// @imports-end
// o círculo no chão (o mesmo dos chefes), o ícone e a barra em cima do monstro (kin_calc.js + hud) e o texto da resposta certa.
const BRUTE = '#ff5a3d', ZONE = '#b26bff', GOLD = '#fde047';
const told = new Set(); // dica de cada família: uma vez por sessão, na primeira vez em que o aviso é com você
const top = e => e.pos.clone().add(V(0, e.height + .6, 0)), mine = () => V(player.x, groundY(player.x, player.z) + 2.6, player.z);
function hint(kin, text) { if (told.has(kin)) return; told.add(kin); banner(text, 3.2); }
function cut(e) { kinClear(e); if (e.kinRing) { endZone(e.kinRing); e.kinRing = null; } }
// o monstro morreu ou saiu da vista: o círculo dele não estoura mais
export function kinGone(e) { if (e) cut(e); }
function ring(e, x, z, r, secs, color, boom) { if (e.kinRing) endZone(e.kinRing); const h = fillRing(x, z, r, secs, color); h.end = () => { if (e.kinRing === h) e.kinRing = null; boom(V(x, groundY(x, z), z)); }; e.kinRing = h; warnArea(x, z, r, secs); return Math.hypot(x - player.x, z - player.z) < r + .4; }
// posOf(id): onde está outro jogador (o mapa deles é do world.js)
export function onKin(ev, e, posOf) {
  const [, , what, a, b, c, d] = ev; if (!e) return; const now = performance.now(), me = online.pid;
  if (what === 'bruto') {
    kinSet(e, 'bruto', a, now); sound.mobSwing(e, e.pos);
    if (ring(e, b, c, d, a, BRUTE, p => { decal('crack', p, d * .9, 1.6, '#ff5a1a'); dust(p, 10, 2.4, 3); sound.groundSlam(p); if (distXZ(p, player) < 18) S.shake = Math.max(S.shake, .45); })) hint('bruto', '💢 Golpe pesado! Não adianta aparar: saia do círculo vermelho');
  } else if (what === 'circulo') {
    kinSet(e, 'circulo', a, now);
    if (ring(e, b, c, d, a, ZONE, p => { shockRing(p, [2.6, .9, 4], 1, d * 1.05, .45, .3); sparks(p.clone().setY(p.y + .4), 16, [3.4, 1.4, 5], 6); sound.groundSlam(p); if (distXZ(p, player) < 18) S.shake = Math.max(S.shake, .35); })) hint('conjurador', '🌀 O chão vai estourar! Saia do círculo roxo');
  } else if (what === 'parou') cut(e);
  else if (what === 'cortou') { cut(e); popNumber(top(e), 'INTERROMPIDO!', GOLD); sparks(top(e), 10, [5, 4.4, 2.4], 5); if (a === me) { popNumber(mine(), 'fôlego e mana de volta', '#86efac'); sound.perk(); } }
  else if (what === 'errou') { kinClear(e); kinSet(e, 'errou', a, now); popNumber(top(e), 'ABERTO!', GOLD); if (b === me) { popNumber(mine(), 'DESVIOU!', '#86efac'); sound.shield?.(); } }
  else if (what === 'quebrou') { if (a === me) { banner(b > 0 ? '💢 Guarda quebrada! Golpe pesado não se apara: saia do círculo' : '💢 Golpe pesado não se segura na defesa: saia do círculo', 2.4); S.shake = Math.max(S.shake, .7); } else { const at = posOf?.(a); if (at) popNumber(at.clone().setY(at.y + 2.6), 'guarda quebrada', '#fca5a5'); } }
  else if (what === 'escapou') { if (a === me) popNumber(mine(), 'ESCAPOU!', '#86efac'); }
  else if (what === 'furia') { kinSet(e, 'furia', a, now); popNumber(top(e), 'FÚRIA!', BRUTE); if (distXZ(e.pos, player) < 14) hint('matilha', '🐺 A matilha se enfurece quando um cai. Derrube dois juntos e ela se abala'); }
  else if (what === 'abalo') { kinSet(e, 'abalo', a, now); popNumber(top(e), 'ABALADO', '#93c5fd'); }
  else if (what === 'aberta') { kinSet(e, 'aberta', a, now); if (distXZ(e.pos, player) < 9 && now - (e.kinOpenAt || 0) > 1400) { e.kinOpenAt = now; popNumber(top(e), 'guarda aberta', GOLD); } } // v172: dois avisos seguidos do mesmo escudeiro empilhavam o texto no mesmo lugar
  else if (what === 'cansado') { kinSet(e, 'cansado', a, now); popNumber(top(e), 'sem fôlego!', '#cbd5e1'); }
}
