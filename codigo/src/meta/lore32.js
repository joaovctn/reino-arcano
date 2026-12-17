// Sistema de Lore viva no mundo (v32.0):
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from './talents.js';
import { CHRONICLES, PROLOGUE_SLIDES, RAID_LORE, loreProgress } from './lore32calc.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { banner, updateCrystals } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { toast } from './achievements.js';
// @imports-end
// - 12 Crônicas Perdidas (pilares dourados brilhantes espalhados pelos biomas)
// - Codex "📜 Crônicas do Reino" no menu
// - Prólogo cinematográfico da Ruptura da Pedra das Marés

meta.lore ??= [];
meta.seenPrologue ??= false;

const shrines = [];
let built = false;

function buildLoreShrines() {
  built = true;
  const baseGeo = new THREE.CylinderGeometry(0.45, 0.6, 0.9, 6);
  const scrollGeo = new THREE.OctahedronGeometry(0.38, 0);
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.22, 9, 8, 1, true);
  const baseMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75 });
  for (const c of CHRONICLES) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = 0.45; base.castShadow = true; g.add(base);
    const scrollMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.7, 0.7) });
    const scroll = new THREE.Mesh(scrollGeo, scrollMat); scroll.position.y = 1.55; g.add(scroll);
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.4), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 4.6; g.add(beam);
    const y = groundY(c.x, c.z);
    g.position.set(c.x, y, c.z);
    scene.add(g);
    shrines.push({ c, y, g, scroll, beam });
  }
}

export function updateLore32(dt) {
  if (!built && S.playing && !S.dungeon) buildLoreShrines();
  const found = new Set(meta.lore || []);
  for (const s of shrines) {
    const got = found.has(s.c.id);
    s.g.visible = !S.dungeon && !S.ar;
    s.scroll.rotation.y += dt * 1.6;
    s.scroll.position.y = 1.55 + Math.sin(performance.now() * 0.003 + s.c.num) * 0.14;
    s.beam.visible = !got;
    if (!got && S.playing && !S.paused && Math.hypot(player.x - s.c.x, player.z - s.c.z) < 4.5) {
      meta.lore.push(s.c.id);
      meta.crystals += 10;
      saveMeta();
      updateCrystals();
      sound.perk?.();
      const prog = loreProgress(meta.lore);
      banner(`📜 Crônica ${s.c.num}/12 descoberta: ${s.c.title} (+10 💎)`, 4);
      if (prog.complete) {
        toast('📖 Guardião da Memória', 'Todas as 12 Crônicas do Reino foram descobertas!');
      }
    }
  }
}

export function openLoreCodex() {
  let ov = document.getElementById('loreov');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'loreov';
    ov.className = 'overlay';
    document.body.appendChild(ov);
  }
  const found = new Set(meta.lore || []);
  const p = loreProgress(meta.lore);
  ov.hidden = false;
  ov.innerHTML = `<h2>📜 Crônicas do Reino (${p.found}/${p.total})</h2>
    <p class="small">Explore torres, ruínas e biomas para achar as 12 memórias perdidas da Pedra das Marés (+10 💎 cada).</p>
    <div style="display:flex;flex-direction:column;gap:8px;max-width:460px;max-height:55vh;overflow:auto;margin:10px auto;text-align:left">
      <div style="background:linear-gradient(160deg,#2a0b12ee,#0f172aee);border:1.5px solid #ef4444aa;border-radius:10px;padding:10px">
        <b style="color:#fca5a5">☠️ Lenda Proibida · ${RAID_LORE.title}</b> <small style="opacity:.8;color:#fda4af">(${RAID_LORE.region})</small>
        <div style="font-size:11px;color:#fde68a;margin-top:2px">${RAID_LORE.subtitle}</div>
        <p class="small" style="margin:6px 0 0;color:#f1f5f9">${RAID_LORE.text}</p>
      </div>
      ${CHRONICLES.map(c => {
        const ok = found.has(c.id);
        return `<div style="background:#0f172acc;border:1px solid ${ok ? '#facc15aa' : '#334155'};border-radius:10px;padding:10px">
          <b>${ok ? '📜' : '🔒'} #${c.num} · ${ok ? c.title : 'Crônica desconhecida'}</b> <small style="opacity:.75">(${c.region})</small>
          <p class="small" style="margin:4px 0 0">${ok ? c.text : `Dica: ${c.hint}`}</p>
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="gap:8px;justify-content:center">
      <button class="alt" id="lorepro">🎬 Ver Prólogo</button>
      <button class="alt" id="loreclose">Fechar</button>
    </div>`;
  ov.querySelector('#lorepro').onclick = () => { ov.hidden = true; showPrologue(); };
  ov.querySelector('#loreclose').onclick = () => { ov.hidden = true; };
}

export function showPrologue(onDone) {
  let ov = document.getElementById('proov');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'proov';
    ov.className = 'overlay';
    document.body.appendChild(ov);
  }
  let idx = 0;
  meta.seenPrologue = true;
  saveMeta();
  const finish = () => { ov.hidden = true; onDone?.(); };
  const draw = () => {
    const sl = PROLOGUE_SLIDES[idx];
    ov.hidden = false;
    ov.innerHTML = `<div style="max-width:460px;margin:0 auto;padding:16px">
      <small style="letter-spacing:2px;color:#fde047">PRÓLOGO · REINO ARCANO</small>
      <h2 style="margin:8px 0">${sl.title}</h2>
      <p style="font-size:1.05em;line-height:1.6">${sl.text}</p>
      <div class="row" style="gap:8px;justify-content:center;margin-top:16px">
        <button class="alt" id="proskip">Pular</button>
        <button id="pronext">${idx < PROLOGUE_SLIDES.length - 1 ? 'Continuar →' : 'Começar jornada ✨'}</button>
      </div>
    </div>`;
    ov.querySelector('#proskip').onclick = finish;
    ov.querySelector('#pronext').onclick = () => { if (++idx < PROLOGUE_SLIDES.length) draw(); else finish(); };
  };
  draw();
}
