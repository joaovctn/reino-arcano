// A marca de cada classe no mundo online (o servidor decide tudo, Zone.Sign.cs). Aqui: o aviso na hora certa e o que fica desenhado no chão.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { decal, later } from '../fx/classfx.js';
import { feed } from './ui.js';
import { banner, popNumber } from '../ui/hud.js';
import { V } from '../core/util.js';
import { S, player } from '../state.js';
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { dust, sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
import { partLook } from './looks.js';
import { feelWord } from './feel.js';
// @imports-end
// Armadilha do Arqueiro e círculo do Mago são um anel só cada (pouca tinta na tela: o celular agradece).
// sequências: duas técnicas que já existiam, na ordem certa (Zone.Chain.cs)
export const CHAIN_NAMES = { esmagar: 'ESMAGAR', terremoto: 'TERREMOTO', investida: 'ROMPER A LINHA', guiada: 'CHUVA GUIADA', veneno: 'VENENO FUNDO', rajada: 'CAÇA ACUADA', preso: 'ALVO PRESO', estilhaco: 'ESTILHAÇAR', funil: 'FUNIL', faminta: 'LANÇA FAMINTA', colheita: 'COLHEITA', cova: 'COVA ABERTA' };
const rings = new Map(), told = new Set();
function ring(key, x, z, r, color, life) {
  drop(key); const g = new THREE.RingGeometry(r - .22, r, 44); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.position.set(x, groundY(x, z) + .12, z); m.renderOrder = 3; scene.add(m); rings.set(key, { m, until: performance.now() / 1000 + life, r });
  decal('rune', m.position.clone(), r * .8, Math.min(life, 20), color); return m;
}
function drop(key) { const o = rings.get(key); if (!o) return; scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); rings.delete(key); }
const once = (k, text) => { if (told.has(k)) return; told.add(k); feed(text); };
const pop = (pos, h, text, col) => popNumber(pos.clone().add(V(0, h, 0)), text, col);
const me = () => V(player.x, groundY(player.x, player.z), player.z);

/** k: aviso do servidor. e: monstro (quando o aviso fala de um). others: os outros jogadores, por id. */
export function signEvent(k, a, b, c, d, e, others, mobs) {
  if (k === 'sign') {
    const mine = c === online.pid, foe = mobs.get(b);
    if (a === 'venge' && foe) { pop(foe.pos, foe.height + 1.6, `⚔️ ${tr('VINGANÇA')}!`, '#fb923c'); sparks(foe.pos.clone().setY(foe.pos.y + foe.height * .6), 18, [4, 1.6, .4], 9, .5); if (mine) { S.shake = Math.max(S.shake, .5); sound.shockwave?.(); } }
    else if (a === 'over' && foe) { pop(foe.pos, foe.height + 1.6, `✨ ${tr('SOBRECARGA')}!`, '#c4b5fd'); sparks(foe.pos.clone().setY(foe.pos.y + foe.height * .6), 22, [2.4, 1.6, 4], 10, .6); if (mine) { S.shake = Math.max(S.shake, .5); sound.shockwave?.(); } }
    else if (a === 'chain' && foe) { if (mine) { /* v173: a palavra, a tinta e o acorde da sequência saem de online/feel.js (feelChain) */ once('chain', `⛓️ ${tr('Sequência: duas técnicas na ordem certa, no mesmo monstro, e a segunda sai mais forte. Cada classe tem três.')}`); } }
    else if (a === 'steady' && foe && mine) feelWord(`🎯 ${tr('MIRA FIRME')}!`, '#fde047', foe.pos.x, foe.pos.y + foe.height + 1.75, foe.pos.z, c); // v173: mesma vez das palavras de destaque (1 a cada 0,6 s por herói): não empilha com o nome da sequência
    else if (a === 'trinity') { banner(`✨ ${tr('SOBRECARGA armada: a próxima magia forte sai 60% maior')}`, 2.6); sound.shield?.(); }
    else if (a === 'elem') { pop(me(), 2.6, `✨ ${b}/3`, '#c4b5fd'); once('trinity', `✨ ${tr('Mago: acerte três elementos diferentes em 8 s para armar a Sobrecarga')}`); }
    else if (a === 'blood') { pop(me(), 2.4, `🩸 -${b}`, '#f87171'); once('blood', `🩸 ${tr('Sem mana, o Mago das Trevas paga a magia com a própria vida, e ela sai 20% mais forte')}`); }
    else if (a === 'cover') { const o = others.get(b); pop(me(), 2.6, `🛡️ ${tr('cobrindo')} ${o?.name || ''}`, '#93c5fd'); }
    else if (a === 'covered') { const o = others.get(b); pop(me(), 2.6, `🛡️ ${o?.name || ''} ${tr('cobriu você')}`, '#93c5fd'); }
  }
  else if (k === 'sacr') { for (const id of b || []) { const m = mobs.get(id); if (!m) continue; const p = m.pos.clone().setY(m.pos.y + m.height * .5); later(Math.random() * .35, () => { sparks(p, 26, [2.6, .6, 4], 11, .6); dust(m.pos.clone(), 8, 1.4, 2.4); }); } if (a === online.pid) { S.shake = Math.max(S.shake, .6); sound.shockwave?.(); banner(`💀 ${tr('SACRIFÍCIO')}`, 1.6); } }
  else if (k === 'part') { const m = mobs.get(a); if (!m) return; partLook(m, b); const txt = b === 0 ? tr('ARMA QUEBRADA: ele bate 25% mais fraco') : tr('COURAÇA RACHADA: ele apanha 20% a mais'); pop(m.pos, m.height + 2.4, `💥 ${txt}`, '#fca5a5'); sparks(m.pos.clone().setY(m.pos.y + m.height * .7), 40, [4, 3, 2], 13, .8); S.shake = Math.max(S.shake, .7); sound.shockwave?.(); banner(`💥 ${txt}`, 2.6); once('part', `💥 ${tr('Todo chefe tem duas partes: bata pela frente para quebrar a arma, pelas costas para rachar a couraça.')}`); }
  else if (k === 'trap') { ring('t' + a, b, c, 3, '#a3e635', d); if (e === online.pid) once('trap', `🪤 ${tr('O Salto Evasivo deixa uma armadilha: o monstro que pisar fica preso e exposto')}`); }
  else if (k === 'snap') { const o = rings.get('t' + a); if (o && b) { const p = o.m.position.clone(); sparks(p.clone().setY(p.y + .6), 20, [1.6, 3.4, .6], 8, .5); pop(p, 2.2, `🪤 ${tr('ARMADILHA')}!`, '#a3e635'); sound.shockwave?.(); } drop('t' + a); }
  else if (k === 'circle') { ring('c' + a, b, c, 6, '#a78bfa', d); if (a === online.pid) once('circle', `🔮 ${tr('O Escudo desenha um círculo: dentro dele sua magia sai 25% mais forte, e a do parceiro 10%')}`); }
  else if (k === 'plague') { const to = mobs.get(b), from = mobs.get(a); if (!to) return; pop(to.pos, to.height + 1.4, `☠️ ${tr('PRAGA')}`, '#c084fc'); const p0 = (from || to).pos; for (let i = 0; i <= 6; i++) sparks(V(p0.x + (to.pos.x - p0.x) * i / 6, to.pos.y + 1.2, p0.z + (to.pos.z - p0.z) * i / 6), 3, [2, .4, 3], 2, .5); }
}
/** A cada quadro: apaga o que venceu e faz os anéis respirarem. */
export function signFrame(now) {
  if (!rings.size) return; const t = now / 1000;
  for (const [key, o] of rings) { const left = o.until - performance.now() / 1000; if (left <= 0) { drop(key); continue; } o.m.material.opacity = Math.min(1, left) * (.6 + .25 * Math.sin(t * 4)); o.m.rotation.y = t * .4; }
}
export function clearSigns() { for (const key of [...rings.keys()]) drop(key); }
export const signState = () => ({ rings: [...rings.keys()] });
