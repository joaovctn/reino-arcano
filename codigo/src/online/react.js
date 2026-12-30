// Reações entre elementos, clima do servidor e o painel do boneco de treino.
// @imports-begin
import { decal, dome, later } from '../fx/classfx.js';
import { glow, sparks } from '../fx/particles.js';
import { enemies } from '../enemies/enemies.js';
import { V, distXZ } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { sound } from '../core/audio.js';
import { beam, frostMark, shockRing, spike } from '../fx/spellfx.js';
import { around, at, motes } from '../magic/mage_forms.js';
import { online } from './state.js';
import { groundY } from '../world/buildings.js';
import { S, player } from '../state.js';
import { popNumber } from '../ui/hud.js';
import { setWeather, weather } from '../core/weather.js';
import { feed, mkEl } from './ui.js';
import { skillName } from './world.js';
import { hitName } from '../ui/fight_card.js';
// @imports-end
// O servidor decide que reagiu e quanto feriu (Zone.React.cs). Aqui só o desenho, e uma forma para cada reação.
const FIRE = [4, 1.4, .3], ICE = [1.6, 2.8, 4], BOLT = [1.8, 2.6, 6], GREEN = [1, 2.8, .4], DARK = [2, .4, 3], WIND = [2.2, 2.8, 2.6], WATER = [.6, 1.8, 3.8], ROCK = [2.4, 1.8, 1];
export const ELEM = { fogo: ['🔥', 'fogo', '#ff8a3a'], gelo: ['❄️', 'gelo', '#9be7ff'], raio: ['⚡', 'raio', '#a5b4ff'], agua: ['💧', 'água', '#5ab8f0'], vento: ['🌪️', 'vento', '#d5ecd9'], terra: ['🪨', 'terra', '#d9b26a'], planta: ['🌿', 'planta', '#86d36a'], veneno: ['☠️', 'veneno', '#a3d65a'], sombra: ['🌑', 'sombra', '#c084fc'] };
const spin = (p, col, h = 8, r = 2.4) => { for (let k = 0; k < 10; k++) later(k * .05, () => { for (let i = 0; i < 6; i++) { const y = i / 6 * h, a = k * .9 + i * 1.05, q = r * (.5 + y / h); glow.add(p.x + Math.cos(a) * q, p.y + y, p.z + Math.sin(a) * q, -Math.sin(a) * 9, 3, Math.cos(a) * 9, .5, .8, .15, col, col.map(c => c * .2), .95, 0, 0); } }); };
const webs = (p, col, r = 7) => { for (const e of enemies) if (e.alive && distXZ(e.pos, p) < r && distXZ(e.pos, p) > .5) for (let i = 0; i <= 8; i++) { const k = i / 8; glow.add(p.x + (e.pos.x - p.x) * k + rv(.3), p.y + 1 + rv(.5), p.z + (e.pos.z - p.z) * k + rv(.3), 0, 0, 0, rand(.15, .3), .4, .06, col, col.map(c => c * .2), 1, 0, 0); } };
const DRAW = {
  furacao: p => { spin(p, FIRE, 9, 3); decal('mark', p, 7, 1.4, '#ff6a1a'); sound.shockwave(); },
  choque: p => { shockRing(p, FIRE, .6, 5, .35, .5); shockRing(p, ICE, 5, .6, .35, .8); motes(p, 20, 1.6, [2.4, 2.4, 2.4], 6); },
  magma: p => { decal('crack', p, 5, 3, '#ff4a12'); beam(p, FIRE, 6, 1, .5); around(p, 5, 1.8, q => spike(q.x, q.z, .5, .4, 1.4)); },
  gas: p => { dome(p, 7, .4, '#c5e84a', { burst: true }); sparks(p.clone().setY(p.y + 1), 26, FIRE, 13, .6); decal('mark', p, 7, 1.2, '#ff8a2a'); },
  fogo_negro: p => { beam(p, DARK, 10, .9, .5); motes(p, 24, 1.5, FIRE, 6); decal('vortex', p, 3, 1.4, '#7a1fb0'); },
  queimada: p => { decal('mark', p, 7, 2, '#ff7a1a'); for (let i = 0; i < 7; i++) later(i * .06, () => motes(at(p, i * .9, rand(2, 6)), 6, .6, FIRE, 6)); },
  condutor: p => { beam(p, BOLT, 16, .5, .25); around(p, 8, 1.6, q => spike(q.x, q.z, .4, .8, .9)); sparks(p.clone().setY(p.y + 1), 24, ICE, 12, .6); },
  prisao: p => { around(p, 6, 1.5, q => spike(q.x, q.z, .95, -.35, 1.9)); frostMark(p, 3.4); },
  cortante: p => { spin(p, ICE, 6, 3.4); decal('ice', p, 7, 1.6, '#bfe9ff'); },
  congelado: p => { dome(p, 1.9, 1.8, '#bfe9ff'); frostMark(p, 3); motes(p, 14, 1.4, ICE, 3); },
  eletrocutado: p => { webs(p, BOLT); shockRing(p, WATER, .6, 7, .45, .2); beam(p, BOLT, 12, .3, .2); },
  lama: p => { decal('vortex', p, 4.5, 4, '#6b4a26'); motes(p, 14, 1.8, ROCK, 3); },
  florescer: p => { motes(p, 26, 2.2, GREEN, 5); decal('rune', p, 3.2, 1.6, '#4ade80'); },
  olho: p => { spin(p, BOLT, 10, 3); webs(p, BOLT); },
  nuvem: p => { decal('vortex', p, 7, 2.4, '#7a9a1a'); motes(p, 30, 5, GREEN, 2); },
  podridao: p => { decal('vortex', p, 3.6, 2, '#4a5a1a'); motes(p, 16, 1.4, DARK, 3); motes(p, 10, 1.4, GREEN, 3); }
};
export const REACT_DRAWS = Object.keys(DRAW);
// técnica conjunta do elo: o desenho de duas reações, uma atrás da outra, no mesmo chão
const BOND_DRAW = { aco: ['prisao', 'magma'], chuva: ['cortante', 'condutor'], tempestade: ['condutor', 'furacao'], abismo: ['fogo_negro', 'magma'], ceu: ['cortante', 'olho'], cometa: ['furacao', 'condutor'], cacada: ['nuvem', 'fogo_negro'], convergencia: ['eletrocutado', 'choque'], eclipse: ['fogo_negro', 'olho'], pacto: ['fogo_negro', 'podridao'] };
export function drawBond(id, p) { const d = BOND_DRAW[id]; if (!d) return; DRAW[d[0]]?.(p); later(.28, () => DRAW[d[1]]?.(p)); shockRing(p, [3, 2.6, 1], .6, 9, .5, .3); }
export function onReact(e, id, by) {
  const r = online.cat.reactions?.find(x => x.id === id); if (!e || !r) return; const p = V(e.pos.x, groundY(e.pos.x, e.pos.z), e.pos.z), col = ELEM[r.b][2];
  if (distXZ(p, player) > 55) return; popNumber(e.pos.clone().add(V(0, e.height + 1.3, 0)), `${ELEM[r.a][0]}${ELEM[r.b][0]} ${r.name}!`, col); DRAW[id]?.(p); sound.shockwave?.(); if (by === online.pid) S.shake = Math.max(S.shake, .35);
}

// ---------- clima ----------
export const SKY = { clear: ['☀️', 'Céu limpo', ''], cloudy: ['☁️', 'Nublado', ''], rain: ['🌧️', 'Chuva', 'Raio mais forte, fogo mais fraco. Todo monstro está molhado.'], storm: ['⛈️', 'Tempestade', 'Raio muito mais forte, vento mais forte, fogo mais fraco.'], fog: ['🌫️', 'Neblina', 'Os monstros percebem você de mais perto.'], snow: ['❄️', 'Neve', 'Gelo mais forte.'], none: ['', '', ''] };
let skyWas = null;
export function onSky(k) {
  if (!SKY[k]) return; if (k !== 'none') { if (weather.kind !== k) setWeather(k); weather.t = 60; } // o sorteio local não decide mais nada no mundo online
  if (k === skyWas) return; const first = skyWas === null; skyWas = k; if (!first && SKY[k][2]) feed(`${SKY[k][0]} ${SKY[k][1]}: ${SKY[k][2]}`);
}
export const skyIcon = () => SKY[skyWas]?.[0] || '';
export function resetSky() { skyWas = null; }

// ---------- boneco de treino ----------
let card = null, hideT = 0, past = null;
export function onTrain(end, secs, total, dps, best, hits, rows) {
  if (!card) { card = mkEl('div', 'traincard'); card.id = 'traincard'; document.body.append(card); card.onclick = () => { card.remove(); card = null; }; }
  const diff = past ? Math.round((dps / past - 1) * 100) : null; card.replaceChildren(mkEl('b', '', `🎯 ${dps} por segundo`), mkEl('small', '', `${total} de dano em ${secs} s · ${hits} acertos · maior golpe ${best}`));
  if (diff !== null) { const d = mkEl('small', diff >= 0 ? 'up' : 'down', `${diff >= 0 ? '▲ +' : '▼ '}${diff}% contra o treino anterior`); card.append(d); }
  for (const [id, n] of rows) { const r = mkEl('div', 'trow'), f = mkEl('i'); f.style.width = `${Math.round(n / total * 100)}%`; r.append(f, mkEl('span', '', `${hitName(id)} · ${Math.round(n / total * 100)}%`)); card.append(r); }
  if (end) { past = secs >= 5 ? dps : past; card.append(mkEl('small', '', 'Pare 4 segundos para começar outro. Toque para fechar.')); hideT = 14; } else hideT = 6;
}
export function tickTrain(dt) { if (card && (hideT -= dt) <= 0) { card.remove(); card = null; } }
