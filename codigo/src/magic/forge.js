// Forja de magias: elemento + forma + efeito = uma magia sua (até 3, teclas Z, H, J ou um gesto seu).
// @imports-begin
import { meta, saveMeta } from '../meta/talents.js';
import { flatForward, freezeEnemy, now0, spend, withKind } from './spells.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { rand, rv } from '../core/math.js';
import { V, distXZ } from '../core/util.js';
import { S, mods, player, stats } from '../state.js';
import { glow } from '../fx/particles.js';
import { shockRing } from '../fx/spellfx.js';
import { igniteArea } from '../world/extras.js';
import { rumble, spellPop } from '../ui/feedback.js';
import { awaken, masteryCost } from './power.js';
import { aimPoint, assist } from '../aim.js';
import { groundY } from '../world/buildings.js';
import { stat } from '../meta/stats.js';
import { sound } from '../core/audio.js';
import { camera } from '../core/engine.js';
import { bigHit } from '../fx/impact.js';
import { EFFECTS, ELEMENTS, FORGE_CD, FORGE_COST, MAX_FORGED, SHAPES, SHAPE_DMG, forgeDmgMul, forgeKnock, forgedName } from './forgecalc.js';
// @imports-end
// Cada parte reaproveita o que o jogo já sabe fazer:
//   ELEMENTO → o "tipo" do dano (hitKind), então fraquezas, imunidades e clima valem para ela;
//              e um efeito ao acertar (fogo queima o chão, gelo congela, raio pula, terra arremessa).
//   FORMA    → onde o dano cai: orbe (projétil que explode), onda (cone), chuva (5 impactos),
//              anel (em volta de você), lança (linha que atravessa).
//   EFEITO   → um extra: explodir (área maior), atordoar, puxar (junta no centro), drenar (cura).

// Regras puras (dados, nomes, números) em ./forgecalc.js — aqui só a aplicação (cena, mana, recarga).
export { EFFECTS, ELEMENTS, SHAPES, forgedName } from './forgecalc.js';
meta.forged ??= [];
const cdF = [0, 0, 0], COST = FORGE_COST, CD = FORGE_CD;
function hitOne(e, f, dmg, at) {
  const E = ELEMENTS[f.el];
  withKind(E.kind, () => damageEnemy(e, dmg * forgeDmgMul(f.el), at, forgeKnock(f.el), true));
  if (!e.alive) return;
  if (f.el === 'ice' && Math.random() < .5) freezeEnemy(e);
  if (f.el === 'earth' && !e.huge) { e.air = true; e.vel.set(rv(2), 9, rv(2)); }
  if (f.fx === 'stun') e.stun = Math.max(e.stun || 0, 1.5);
  if (f.fx === 'pull' && !e.huge) { const d = V(at.x - e.pos.x, 0, at.z - e.pos.z); e.knock?.addScaledVector(d.normalize(), 9); }
  if (f.fx === 'drain') stats.hp = Math.min(stats.maxHp, stats.hp + dmg * .2);
}
function area(p, r, f, dmg) {
  const rr = r * (f.fx === 'boom' ? 1.5 : 1), list = enemies.filter(e => e.alive && distXZ(e.pos, p) < rr + e.radius);
  for (const e of list) hitOne(e, f, dmg, p);
  const E = ELEMENTS[f.el];
  for (let i = 0; i < 40; i++) glow.add(p.x, p.y + .5, p.z, rv(rr * 1.5), rand(2, 9), rv(rr * 1.5), rand(.5, 1), .5, .1, E.col, E.col.map(c => c * .2), 1, .3, 8);
  shockRing(p, E.col, 1, rr * 1.2, .5, .4);
  if (f.el === 'fire') igniteArea(p, rr * .7, 4);
  if (f.el === 'bolt') for (const e of list.slice(0, 2)) { const o = enemies.find(x => x.alive && x !== e && distXZ(x.pos, e.pos) < 10); if (o) hitOne(o, f, dmg * .6, e.pos); } // raio pula
  return list.length;
}
export function castForged(i) {
  const f = meta.forged[i]; if (!f || !S.playing) return;
  if (now0() < cdF[i]) { spellPop('⚗️', 'Recarregando…', false); return; }
  if (!spend('slash', COST)) return; // spend já aplica maestria e Despertar (costOf)
  cdF[i] = now0() + CD / (awaken.t > 0 ? 3 : 1);
  const c = { x: innerWidth / 2, y: innerHeight / 2 }, me = V(player.x, groundY(player.x, player.z), player.z), fwd = flatForward(), E = ELEMENTS[f.el];
  // mira com ajuda: o inimigo mais perto num cone estreito à frente (até 35 m); senão, onde você aponta
  let aim = assist(aimPoint(c)), best = 36;
  for (const e of enemies) if (e.alive) { const v = V(e.pos.x - me.x, 0, e.pos.z - me.z), d = v.length(); if (d < best && d > 1 && v.normalize().dot(fwd) > .85) { best = d; aim = e.pos.clone(); } }
  spellPop('⚗️', forgedName(f), false); stat('forged', 1); sound.cast?.(); rumble(.4);
  if (f.shape === 'orb') { // projétil: partículas voando até a mira (velocidade = distância / 0,35 s) e uma explosão quando chegam
    const from = camera.position.clone().addScaledVector(fwd, 1.5), to = aim.clone(), v = to.clone().sub(from).divideScalar(.35);
    for (let k = 0; k < 40; k++) { const d = rand(0, .3); glow.add(from.x + v.x * d * .1, from.y + v.y * d * .1, from.z + v.z * d * .1, v.x + rv(1.5), v.y + rv(1.5), v.z + rv(1.5), .35, .55, .1, E.col, E.col.map(x => x * .2), 1, 0, 0); }
    setTimeout(() => { if (!S.playing) return; area(to, 5, f, SHAPE_DMG.orb * mods.dmg); bigHit(to, .6, { ink: false, size: 12, runeColor: E.col }); }, 350);
  } else if (f.shape === 'wave') { // cone de 16 m na frente
    for (const e of enemies) if (e.alive) { const v = V(e.pos.x - me.x, 0, e.pos.z - me.z), d = v.length(); if (d < 16 && v.normalize().dot(fwd) > .55) hitOne(e, f, SHAPE_DMG.wave * mods.dmg, me); }
    for (let i = 0; i < 70; i++) { const s = rand(-.6, .6), d = rand(2, 16), dir = V(fwd.x * Math.cos(s) - fwd.z * Math.sin(s), 0, fwd.z * Math.cos(s) + fwd.x * Math.sin(s)); glow.add(me.x + dir.x * 2, me.y + 1, me.z + dir.z * 2, dir.x * d * 2, rand(0, 2), dir.z * d * 2, .5, .5, .1, E.col, E.col.map(x => x * .2), 1, 0, 0); }
  } else if (f.shape === 'rain') { // 5 impactos em volta da mira
    for (let k = 0; k < 5; k++) setTimeout(() => { if (!S.playing) return; const p = aim.clone().add(V(rv(6), 0, rv(6))); p.y = groundY(p.x, p.z); area(p, 3.5, f, SHAPE_DMG.rain * mods.dmg); }, k * 260);
  } else if (f.shape === 'ring') { // explosão em anel em volta de você
    area(me, 9, f, SHAPE_DMG.ring * mods.dmg); bigHit(me.clone().setY(me.y + .2), .7, { ground: true, ink: false, size: 22, runeColor: E.col });
  } else { // lança: linha de 32 m que atravessa todos
    for (const e of enemies) if (e.alive) { const v = V(e.pos.x - me.x, 0, e.pos.z - me.z), along = v.dot(fwd), side = Math.abs(v.x * fwd.z - v.z * fwd.x); if (along > 0 && along < 32 && side < 1.6 + e.radius) hitOne(e, f, SHAPE_DMG.lance * mods.dmg, me); }
    for (let d = 2; d < 32; d += .7) glow.add(me.x + fwd.x * d, me.y + 1.3, me.z + fwd.z * d, rv(.5), rv(.5), rv(.5), .45, .35, .12, E.col, E.col.map(x => x * .2), 1, 0, 0);
  }
}
// tela da Forja
let el = null;
export function openForge() {
  if (!el) { el = document.createElement('div'); el.id = 'forge'; document.body.appendChild(el); }
  el.style.cssText = 'position:fixed;inset:6vh 50% auto auto;transform:translateX(50%);z-index:76;width:min(480px,94vw);max-height:86vh;overflow:auto;padding:16px 18px;border-radius:16px;background:rgba(20,12,8,.95);border:1px solid #f59e0b;color:#fff;font:14px/1.4 system-ui';
  el.hidden = false; render();
}
function render(msg = '') {
  const sel = (id, obj, lab) => `<label style="display:block;margin:6px 0">${lab}<select id="${id}" style="width:100%">${Object.entries(obj).map(([k, v]) => `<option value="${k}">${typeof v === 'string' ? v : v.name}</option>`).join('')}</select></label>`;
  const keys = ['Z', 'H', 'J'];
  el.innerHTML = `<b style="font-size:19px">⚗️ Forja de magias</b><div style="opacity:.8;margin:4px 0 10px">Combine elemento, forma e efeito. Até 3 magias (teclas Z, H, J, ou ligue um gesto seu em "Meus gestos"). Custo: ${COST} de mana.</div>` +
    meta.forged.map((f, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-top:1px solid #ffffff18"><span><b>${keys[i]}</b> · ${forgedName(f)}</span><button data-del="${i}" class="alt">Apagar</button></div>`).join('') +
    sel('fEl', ELEMENTS, 'Elemento') + sel('fSh', SHAPES, 'Forma') + sel('fFx', Object.fromEntries(Object.entries(EFFECTS).map(([k]) => [k, { boom: 'Explodir (área maior)', stun: 'Atordoar', pull: 'Puxar para o centro', drain: 'Drenar vida' }[k]])), 'Efeito') +
    `<div id="fName" style="margin:8px 0;color:#fde68a;font-weight:700"></div><button id="fGo" style="width:100%">🔨 Forjar</button><div style="margin-top:8px;color:#fde68a">${msg}</div><button id="fClose" class="alt" style="width:100%;margin-top:8px">Fechar</button>`;
  const cur = () => ({ el: el.querySelector('#fEl').value, shape: el.querySelector('#fSh').value, fx: el.querySelector('#fFx').value });
  const prev = () => { el.querySelector('#fName').textContent = '✨ ' + forgedName(cur()); };
  ['#fEl', '#fSh', '#fFx'].forEach(s => { el.querySelector(s).onchange = prev; }); prev();
  el.querySelector('#fGo').onclick = () => { if (meta.forged.length >= MAX_FORGED) { render('Máximo de 3: apague uma primeiro.'); return; } meta.forged.push(cur()); saveMeta(); sound.perk?.(); render(`Forjada: ${forgedName(cur())}! Tecla ${keys[meta.forged.length - 1]}.`); };
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { meta.forged.splice(+b.dataset.del, 1); saveMeta(); render('Magia apagada.'); });
  el.querySelector('#fClose').onclick = () => { el.hidden = true; };
}
