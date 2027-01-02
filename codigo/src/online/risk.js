// v170: terra de risco na tela. O servidor decide tudo (Zone.Risk.cs).
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { deathNote, entryCard, keptText, leftText, lootText, mmss, riskAction, riskArea, riskAreas, riskBag, riskChip, riskOn, spoilNear, spoilOf } from './risk_calc.js';
import { fxLabel } from './fight_hud.js';
import { tr } from '../ui/i18n.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { mkEl } from './ui.js';
import { forYou, threatOf } from './threat_calc.js';
import { scene } from '../core/engine.js';
import { groundY } from '../world/buildings.js';
import { S, player } from '../state.js';
import { ownCamp } from './camp.js';
import { MOBILE } from '../config.js';
import { guideUp } from './guide.js';
// @imports-end
// Aqui ficam o aviso de entrada, o texto permanente ao lado do ⚠️ na fileira de efeitos, o espólio no mundo e nos mapas,
// e o botão de pegar/guardar. A leitura e os textos estão em risk_calc.js.
const act = (...a) => online.act('Act', 'risk', a.map(String));
let fell = null, lastMe = null, meAt = 0, marker = null, btn = null, stash = null, cardEl = null, cardT = 0, wait = null;
const busy = () => document.body.classList.contains('in-fight') || !!document.querySelector('.on-ov') || guideUp(); // v172: com o guia na tela vale a faixa de uma linha, não o cartão
const bagNow = () => riskBag(online.me, online.cat), spoilNow = () => online.on && !online.me?.inst ? spoilOf(online.me, meAt, performance.now()) : null;
// o texto que fica ao lado do ⚠️ enquanto a incursão está aberta: "em risco: 12 materiais · 340 ouro"
fxLabel.risco = () => riskChip(bagNow(), tr);
fxLabel.riscofora = () => [tr('saia da luta para guardar'), tr('saia da luta para guardar')]; // v172: saiu a pé no meio da luta: a sacola continua em risco até a luta acabar

// ---------- avisos do servidor ----------
function entryWarn(id) {
  const c = entryCard(riskArea(online.cat, id), online.me?.lv || 1, online.cat); if (!c) return; sound.banner?.();
  // no meio da luta o cartão atrapalha: vai a faixa de uma linha. No celular deitado, com outra faixa na tela, o cartão espera ela sair (tickRisk) em vez de cair em cima
  if (busy()) { banner(`⚠️ ${tr('Terra de risco')}: ${tr(c.rule)}`, 4.5); return; } if (document.body.classList.contains('bannering') && matchMedia('(orientation:landscape) and (max-height:500px)').matches) { wait = { c, t: 6 }; return; } // só no celular deitado o cartão ocupa o lugar da faixa
  showCard(c);
}
function showCard(c) {
  wait = null; document.getElementById('onregion')?.remove(); cardEl?.remove(); cardEl = mkEl('div', 'on-region on-risk'); cardEl.id = 'onrisk';
  const head = mkEl('div', 'rk-h'), lv = mkEl('em', 'on-reglv', `${tr(c.lv)} · `), th = mkEl('b', '', `${c.th.sym} ${tr(forYou(c.th))}`); th.style.color = c.th.color; lv.append(th);
  head.append(mkEl('small', 'rk-tag', `⚠️ ${tr('Terra de risco')}`), mkEl('b', 'rk-name', tr(c.name)), lv); cardEl.append(head, mkEl('small', '', tr(c.rule)));
  if (c.deadly) cardEl.append(mkEl('small', 'rk-red', `☠ ${tr('Mortal para o seu nível: aqui você cai em poucos golpes.')}`));
  document.body.append(cardEl); cardT = 5.2;
}
export function riskEvent(what, a, b, c, d, e, f) {
  if (what === 'in') entryWarn(a);
  else if (what === 'out' || what === 'kept' || what === 'took') { stash = null; const t = keptText(what, b, c, tr), rest = what === 'took' ? leftText(d, tr) : ''; if (t && (b || c)) { banner(rest ? `${t} ${rest}` : t, rest ? 5 : 3.4); (what === 'took' ? sound.pickup : sound.perk)?.(); } else if (rest) banner(rest, 4); } // v172: o que não coube continua no espólio, e o aviso diz
  else if (what === 'fell') { stash = null; fell = { n: b, gold: c, secs: d, why: e, lost: !!f, at: performance.now() }; if (e !== 'dead') banner(`⚠️ ${tr('Você saiu da terra de risco sem ser a pé: o que estava em risco ficou no chão.')}`, 4.5); }
  else if (what === 'gone') { banner(`⌛ ${tr('O tempo acabou: seu espólio sumiu.')}`, 3.4); sound.crumble?.(); }
  else if (what === 'stash') { const now = performance.now(); stash = { at: now, end: now + a * 1000 }; }
  else if (what === 'stashno') { stash = null; banner(tr('Guarda interrompida: fique parado, ao lado da fogueira e fora de luta.'), 2.6); }
}

// ---------- a tela de "Você caiu" ----------
/** As linhas sobre o espólio para a tela de queda (ou null): o que ficou no chão e quanto tempo há para buscar. */
export function riskDeathBox() {
  const fresh = fell && performance.now() - fell.at < 2500 ? fell : null, s = fresh ? null : spoilNow(); if (!fresh && !s) return null;
  const lines = fresh ? deathNote(fresh, tr) : [`${tr('Seu espólio ainda espera no chão')}: ${lootText(s.n, s.gold, tr)}.`, `${tr('Você tem')} ${mmss(s.left)} ${tr('para voltar e pegar. Depois disso, some.')}`]; if (!lines) return null;
  const box = mkEl('div', 'on-riskdead'); box.append(mkEl('b', '', `⚠️ ${tr('Terra de risco')}`)); for (const l of lines) box.append(mkEl('span', '', l));
  box.append(mkEl('small', '', tr('Seu equipamento, seus itens e o que você já tinha estão a salvo. Só você pode pegar o espólio.'))); return box;
}

// ---------- mapas ----------
/** O espólio, para a bússola, o minimapa e o mapa grande (ui/marks.js). */
export function riskMarks() { const s = spoilNow(); return s ? [{ x: s.x, z: s.z, icon: '💰', color: '#fde047', name: `${tr('Seu espólio')} · ${mmss(s.left)}`, r: 0 }] : []; }
/** As terras de risco, para os mapas desenharem a borda: [{ x, z, r, name, lv, color, sym }] com a cor do perigo para mim. */
export function riskRings() { if (!online.on) return []; const my = online.me?.lv || 1; return riskAreas(online.cat).map(a => { const th = threatOf(Math.round((a.lv[0] + a.lv[1]) / 2), my, online.cat); return { ...a, color: th.color, sym: th.sym }; }); }

// ---------- o espólio no mundo: um saco e um facho de luz, dois desenhos ----------
function markerAt(s) {
  if (!marker) {
    const g = new THREE.Group(), sack = new THREE.Mesh(new THREE.SphereGeometry(.55, 10, 8).scale(1, .8, 1).translate(0, .42, 0), new THREE.MeshStandardMaterial({ color: '#7a5a2e', roughness: .9, emissive: '#3a2608', emissiveIntensity: .6 }));
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(.22, .5, 16, 8, 1, true).translate(0, 8, 0), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .42, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    g.add(sack, ray); marker = { g, ray, x: NaN, z: NaN }; scene.add(g);
  }
  if (marker.x !== s.x || marker.z !== s.z) { marker.x = s.x; marker.z = s.z; marker.g.position.set(s.x, groundY(s.x, s.z), s.z); }
  marker.g.visible = Math.hypot(s.x - player.x, s.z - player.z) < 170; const t = performance.now() / 1000; marker.ray.material.opacity = (s.left < 60 ? .3 + .3 * Math.abs(Math.sin(t * 4)) : .36 + .08 * Math.sin(t * 2)); marker.ray.rotation.y = t * .6;
}

// ---------- o botão: pegar o espólio, ou guardar na minha fogueira ----------
function nearAct() { const s = spoilNow(), cat = online.cat; return riskAction({ spoil: s, near: spoilNear(s, player.x, player.z, cat), bag: bagNow(), fire: ownCamp(), fireR: cat?.risk?.fireR ?? 6, dead: online.dead }); }
/** Tecla de interagir / toque no botão. true = havia o que fazer aqui. */
export function riskNearest() { if (!online.on || online.dead) return false; const w = nearAct(); if (!w) return false; if (w === 'take') act('take'); else if (!stash) act('stash'); return true; }
// as duas listas são VIVAS (o navegador mantém): guardadas uma vez, nunca mais se consulta o DOM por seletor a cada quadro
const gathers = document.getElementsByClassName('on-gather'), ovs = document.getElementsByClassName('on-ov');
function otherPrompt() { for (let i = 0; i < gathers.length; i++) { const g = gathers[i]; if (g !== btn && !g.hidden) return true; } return false; }
function makeBtn() { const b = mkEl('button', 'on-gather on-riskbtn'); b.type = 'button'; b.id = 'onriskbtn'; b.hidden = true; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); riskNearest(); }); document.body.append(b); return b; }

export function tickRisk(dt) {
  if (!online.on || !riskOn(online.cat)) { dropRisk(); return; }
  if (online.me !== lastMe) { lastMe = online.me; meAt = performance.now(); }
  if (cardT > 0 && (cardT -= dt) <= 0) { cardEl?.remove(); cardEl = null; }
  if (wait) { if (busy() || (wait.t -= dt) <= 0) { banner(`⚠️ ${tr('Terra de risco')}: ${tr(wait.c.rule)}`, 4.5); wait = null; } else if (!document.body.classList.contains('bannering')) showCard(wait.c); }
  const s = spoilNow(); if (s) markerAt(s); else if (marker) marker.g.visible = false;
  if (stash && performance.now() > stash.end + 1500) stash = null; // o servidor não respondeu: o botão volta ao normal
  const w = S.paused ? null : nearAct(); if (!w) { if (btn && !btn.hidden) btn.hidden = true; return; } // v172: sem espólio por perto nem o que guardar (quase sempre), o quadro acaba aqui, sem tocar no DOM
  btn ??= makeBtn(); const show = !otherPrompt() && !ovs.length; if (btn.hidden === show) btn.hidden = !show;
  if (show) { const key = MOBILE ? '' : ' [E]', t = w === 'take' ? `💰 ${tr('Pegar espólio')}${key}` : stash ? `🔥 ${tr('Guardando')}… ${Math.min(100, Math.round((performance.now() - stash.at) / (stash.end - stash.at) * 100))}%` : `🔥 ${tr('Guardar na fogueira')}${key}`; if (btn.textContent !== t) btn.textContent = t; }
}
export function dropRisk() { fell = null; stash = null; lastMe = null; wait = null; cardT = 0; cardEl?.remove(); cardEl = null; if (btn) btn.hidden = true; if (marker) { scene.remove(marker.g); marker.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); marker = null; } }
export const riskState = () => ({ fell, stash: !!stash, marker: marker ? { x: marker.x, z: marker.z, on: marker.g.visible } : null, btn: btn && !btn.hidden ? btn.textContent : '', card: cardEl?.innerText || '' });
