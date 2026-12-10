// Classe e criação do mago (itens 1 e 2).
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from './talents.js';
import { S, mods, stats } from '../state.js';
import { ELEM_SYMBOL } from '../magic/elements.js';
import { SPELL } from '../magic/spells.js';
import { buildWizard, coop } from '../net/coop.js';
import { shareGear } from './gear.js';
import { downloadWizardCard, loadBuildPreset, myTitles, saveBuildPreset, setMyTitle } from './meta29.js';
// @imports-end
//
// CLASSE (meta.cls): uma "escola" de magia. Não tranca nenhuma magia — todas continuam funcionando —
// mas a escola escolhida fica mais forte e mais barata:
//   - dano +20% para os ELEMENTOS da classe (ex.: Piromante → tudo que bate como 'fire');
//   - mana −15% nas magias da classe;
//   - um bônus passivo (abaixo).
// O dano por elemento entra em enemies.js damageEnemy, multiplicando por classMul(hitKind.k),
// o mesmo ponto onde já entram clima, Despertar e Fúria. Assim não precisamos mexer em cada magia.
//
// VISUAL (meta.look): pele, chapéu, túnica e orbe do cajado do mago que aparece em terceira pessoa
// (e para o amigo no cooperativo). Tudo grátis: é a "criação de personagem".

export const CLASSES = {
  fire: { icon: '🔥', name: 'Piromante', kinds: ['fire'], spells: ['meteor', 'wave', 'horizon'], passive: '+8% de dano em todas as magias', orb: '#ff8a1f' },
  ice: { icon: '❄️', name: 'Criomante', kinds: ['ice', 'water'], spells: ['ice', 'shield', 'blink'], passive: '−12% de dano recebido', orb: '#7dd3fc' },
  storm: { icon: '⚡', name: 'Tempestuoso', kinds: ['bolt', 'wind', 'blade'], spells: ['storm', 'tornado', 'slash'], passive: '+25% de mana recuperada', orb: '#c4b5fd' },
  nature: { icon: '🌿', name: 'Druida', kinds: ['nature', 'earth'], spells: ['roots', 'heal', 'pillar', 'rockfall', 'spikes', 'quake'], passive: 'recupera vida devagar (1 por segundo)', orb: '#4ade80' },
  earth: { icon: '🪨', name: 'Geomante', kinds: ['earth', 'force'], spells: ['quake', 'pillar', 'rockfall', 'spikes', 'wave'], passive: '+35 de vida máxima e −10% de dano recebido', orb: '#d97706' },
};
export const LOOKS = {
  skin: ['#f1c7a5', '#d6a27a', '#b07a52', '#8a5a3b', '#5e3b25'],
  hat: ['#5b2a86', '#1e3a8a', '#7f1d1d', '#14532d', '#111827', '#ca8a04', '#9a3412'],
  robe: ['#5b2a86', '#1e40af', '#991b1b', '#166534', '#1f2937', '#e5e7eb', '#b45309'],
  orb: ['#ff8a1f', '#7dd3fc', '#c4b5fd', '#4ade80', '#f472b6', '#fde047', '#d97706'],
};
meta.look ??= {};
const cls = () => CLASSES[meta.cls] || null;
export const className = () => cls() ? `${cls().icon} ${cls().name}` : '';
export const classMul = kind => (cls()?.kinds.includes(kind) ? 1.2 : 1) * (meta.cls === 'fire' ? 1.08 : 1);
export const classCost = id => cls()?.spells.includes(id) ? .85 : 1;
// chamado no começo da partida, junto com talentos e equipamento
export function applyClass() {
  if (meta.cls === 'ice') mods.armor = (mods.armor || 1) * .88;
  if (meta.cls === 'storm') mods.manaRegen *= 1.25;
  if (meta.cls === 'earth') { stats.maxHp += 35; stats.hp = stats.maxHp; mods.armor = (mods.armor || 1) * .9; }
}
export function updateClass(dt) {
  if (meta.cls === 'nature' && S.playing && !S.paused && stats.hp > 0 && stats.hp < stats.maxHp) stats.hp = Math.min(stats.maxHp, stats.hp + dt);
}
// cores do boneco: o buildWizard (net/coop.js) guarda os materiais em userData
export function applyLook(w) {
  const u = w?.userData, L = meta.look; if (!u) return;
  try {
    if (L.skin) u.skin?.color.set(L.skin);
    if (L.hat) u.hat?.color.set(L.hat);
    if (L.robe) { u.robe?.color.set(L.robe); u.capeMat?.color.set(L.robe).multiplyScalar(.72); }
    const orb = L.orb || cls()?.orb; if (orb && u.orb) { const c = new THREE.Color(orb); u.orb.material.color.setRGB(c.r * 4, c.g * 4, c.b * 4); }
  } catch { /* modelo antigo sem algum material */ }
}

// ---------- tela "Criar mago" ----------
let ov = null, prev = null;
export function openWizard() {
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'wizov'; ov.className = 'overlay'; document.body.appendChild(ov);
  }
  ov.hidden = false; render();
}
function render() {
  const sw = (slot, arr) => `<div class="row" style="gap:6px;flex-wrap:wrap;justify-content:center">${arr.map(c => `<button data-s="${slot}" data-c="${c}" style="width:34px;height:34px;border-radius:50%;background:${c};border:3px solid ${(meta.look[slot] || '') === c ? '#fff' : '#0000'}"></button>`).join('')}</div>`;
  ov.innerHTML = `<h2>🧙 Criar mago</h2>
    <canvas id="wizprev" width="240" height="260" style="display:block;margin:0 auto;border-radius:14px;background:radial-gradient(#3b2a6e,#140e2b)"></canvas>
    <h3>Escola de magia</h3>
    <div class="row" style="flex-wrap:wrap;gap:6px;justify-content:center">${Object.entries(CLASSES).map(([id, c]) => `<button class="alt" data-cls="${id}" style="${meta.cls === id ? 'outline:3px solid #fde047' : ''}">${c.icon} ${c.name}</button>`).join('')}</div>
    <p class="small">${cls() ? `${cls().icon} <b>${cls().name}</b>: +20% de dano de ${cls().kinds.map(k => ELEM_SYMBOL[k] || k).join(' ')} · −15% de mana em ${cls().spells.map(s => SPELL[s]?.icon || '').join(' ')} · ${cls().passive}.` : 'Escolha uma escola. Todas as magias continuam funcionando; a sua escola fica mais forte e mais barata.'}</p>
    <h3>Pele</h3>${sw('skin', LOOKS.skin)}<h3>Chapéu</h3>${sw('hat', LOOKS.hat)}<h3>Túnica</h3>${sw('robe', LOOKS.robe)}<h3>Orbe do cajado</h3>${sw('orb', LOOKS.orb)}
    <h3>Título</h3>
    <div class="row" style="flex-wrap:wrap;gap:6px;justify-content:center">${myTitles().map(t => `<button class="alt" data-ttl="${t.id}" style="${meta.title === t.id ? 'outline:2px solid #fde047' : ''}">${t.name}</button>`).join('')}</div>
    <h3>Builds salvas (classe + itens + barra)</h3>
    <div class="row" style="flex-wrap:wrap;gap:6px;justify-content:center">${[0, 1, 2].map(i => `<button class="alt" data-psave="${i}">💾 Salvar ${i + 1}</button><button class="alt" data-pload="${i}" ${meta.presets?.[i] ? '' : 'disabled'}>✨ Usar ${i + 1}</button>`).join('')}</div>
    <p class="small">A escola vale a partir da próxima partida. O visual aparece na terceira pessoa e para o seu amigo no cooperativo.</p>
    <div class="row" style="gap:8px;justify-content:center"><button class="alt" id="wizcard">📸 Cartão do Mago</button><button class="alt" id="wizok">Pronto</button></div>`;
  for (const b of ov.querySelectorAll('[data-s]')) b.onclick = () => { meta.look[b.dataset.s] = b.dataset.c; saveMeta(); render(); refresh(); };
  for (const b of ov.querySelectorAll('[data-cls]')) b.onclick = () => { meta.cls = b.dataset.cls; saveMeta(); render(); refresh(); };
  for (const b of ov.querySelectorAll('[data-ttl]')) b.onclick = () => { setMyTitle(b.dataset.ttl); render(); };
  for (const b of ov.querySelectorAll('[data-psave]')) b.onclick = () => { saveBuildPreset(+b.dataset.psave); render(); };
  for (const b of ov.querySelectorAll('[data-pload]')) b.onclick = () => { if (loadBuildPreset(+b.dataset.pload)) { render(); refresh(); } };
  ov.querySelector('#wizcard').onclick = () => downloadWizardCard();
  ov.querySelector('#wizok').onclick = () => { ov.hidden = true; stopPreview(); refresh(); };
  stopPreview(); startPreview(); // o innerHTML trocou o canvas: a prévia recomeça no canvas novo
}
const lookHooks = [];
export const onLook = fn => lookHooks.push(fn); // o jogador (player.js) e o cooperativo se registram aqui
function refresh() { if (coop.on) shareGear(); for (const f of lookHooks) try { f(); } catch { /* ignora */ } if (prev) applyLook(prev.w); }
// prévia: um mini-renderizador só enquanto a tela está aberta (fechou, libera a memória)
function startPreview() {
  const cv = ov.querySelector('#wizprev'); if (!cv) return;
  try {
    const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, cv.width / cv.height, .1, 20);
    cam.position.set(0, 1.3, 4.6); cam.lookAt(0, .95, 0);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x443366, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 3, 3); sc.add(d);
    const w = buildWizard(); applyLook(w); sc.add(w);
    prev = { renderer, sc, cam, w, raf: 0 };
    const loop = t => { if (!prev) return; w.rotation.y = t / 1600; renderer.render(sc, cam); prev.raf = requestAnimationFrame(loop); };
    prev.raf = requestAnimationFrame(loop);
  } catch { prev = null; } // sem WebGL extra: fica só a escolha de cores
}
function stopPreview() { if (!prev) return; cancelAnimationFrame(prev.raf); prev.renderer.dispose(); prev.renderer.forceContextLoss?.(); prev = null; }
