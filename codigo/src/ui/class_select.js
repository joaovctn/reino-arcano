// Tela de Seleção de Classe 3D MMORPG (v53.0 — Onda 1):
// @imports-begin
import * as THREE from 'three';
import { buildWizard } from '../net/coop.js';
import { applyPaperdoll3D } from '../world/paperdoll3d.js';
import { meta, saveMeta } from '../meta/talents.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { HERO_CLASSES, WARRIOR_STANCES, heroAvatarAssetForClass, heroClassById } from '../meta/classes_calc.js';
import { attachGlbToGroup, syncHeroGlbWeapons, tickGlb } from '../core/assets3d.js';
import { getActiveHeroClass, selectHeroClass } from '../magic/class_skills.js';
import { unlockedHeroTitles } from '../meta/titles_calc.js';
import { lvl } from '../meta/progress.js';
import { isAdmin } from '../meta/account.js';
import { syncActiveHeroToRoster } from './mmo_lobby.js';
import { armById } from '../meta/arms_calc.js';
// @imports-end
// Prévia 3D giratória do herói com 4 classes: Mago Arcano, Guerreiro, Arqueiro e Mago das Trevas.

let modalEl = null;
let prevRenderer = null, prevScene = null, prevCam = null, prevHero = null, prevRaf = 0;
let rotY = 0.35;

function stopClassPreview() {
  if (prevRaf) { cancelAnimationFrame(prevRaf); prevRaf = 0; }
  if (prevHero?.__glbAnim) { try { prevHero.__glbAnim.dispose(); } catch {} }
  if (prevScene) {
    prevScene.traverse(o => {
      if (o.geometry && !o.userData.__glbShared) o.geometry.dispose?.();
      if (o.material && !o.userData.__glbShared) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
        else o.material.dispose?.();
      }
    });
  }
  if (prevRenderer) { try { prevRenderer.dispose(); } catch {} }
  prevRenderer = prevScene = prevCam = prevHero = null;
}

function startClassPreview(canvas, cls) {
  stopClassPreview();
  if (!canvas) return;
  try {
    prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    prevRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    prevRenderer.setSize(200, 230, false);
    prevRenderer.outputColorSpace = THREE.SRGBColorSpace;
    prevRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    prevRenderer.toneMappingExposure = 1.15;

    prevScene = new THREE.Scene();
    prevCam = new THREE.PerspectiveCamera(34, 200 / 230, 0.1, 30);
    prevCam.position.set(0, 1.38, 3.85);
    prevCam.lookAt(0, 1.05, 0);

    const key = new THREE.DirectionalLight('#fff0d4', 2.4);
    key.position.set(2.5, 4, 3.5);
    prevScene.add(key);
    const rim = new THREE.DirectionalLight(cls.accent || '#60a5fa', 1.8);
    rim.position.set(-3, 2.5, -2.5);
    prevScene.add(rim);
    prevScene.add(new THREE.HemisphereLight('#b8c4db', '#2a1f16', 1.1));

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.88, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#1b1d28', metalness: 0.55, roughness: 0.45 })
    );
    ped.position.y = -0.07;
    prevScene.add(ped);
    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.024, 8, 32),
      new THREE.MeshStandardMaterial({ color: cls.resourceColor || '#c89b3c', emissive: cls.resourceColor || '#c89b3c', emissiveIntensity: 0.55 })
    );
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = 0.005;
    prevScene.add(pedRim);

    prevHero = buildWizard();
    prevScene.add(prevHero);
    const lv = lvl.level || 1;
    const tier = lv >= 20 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0;
    const plus = lv >= 15 ? Math.min(12, Math.floor(lv / 3)) : 0;
    const wStyle = armById(cls.id, cls.id === 'warrior' ? meta.warriorStance : meta.arms?.[cls.id]).id;
    const mockEq = {
      ...(meta.eq || {}),
      staff: { ...(meta.eq?.staff || {}), weaponStyle: wStyle, tier, plus, color: cls.resourceColor, trim: '#e5b94c' }
    };
    applyPaperdoll3D(prevHero, mockEq, meta.look || {});
    const heroRef = prevHero;
    attachGlbToGroup(heroRef, heroAvatarAssetForClass(cls.id), {
      targetHeight: 1.98,
      onReady: () => { if (prevHero === heroRef) syncHeroGlbWeapons(heroRef, mockEq); }
    });

    let lastTick = performance.now();
    const tick = now => {
      if (!prevRenderer || !modalEl || modalEl.hidden) { stopClassPreview(); return; }
      const dt = Math.min(0.05, (now - lastTick) / 1000);
      lastTick = now;
      rotY += 0.012;
      if (prevHero) {
        prevHero.rotation.y = rotY;
        tickGlb(prevHero, dt);
      }
      prevRenderer.render(prevScene, prevCam);
      prevRaf = requestAnimationFrame(tick);
    };
    prevRaf = requestAnimationFrame(tick);
  } catch {
    stopClassPreview();
  }
}

export function openClassSelectModal(onConfirm = null) {
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'classselectov';
    modalEl.className = 'overlay';
    modalEl.hidden = true;
    document.body.appendChild(modalEl);
  }
  let chosenId = getActiveHeroClass().id;

  const render = () => {
    const cls = heroClassById(chosenId);
    modalEl.innerHTML = `<div class="mmo-card" style="width:min(820px,95vw);max-height:90vh;overflow:auto;text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <h2 style="margin:0">🎭 Seleção de Classe · Reino Arcano MMORPG</h2>
        <span style="font-size:12px;color:${cls.accent};font-weight:700">${cls.icon} ${cls.name} · ${cls.resourceName}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:10px">
        ${HERO_CLASSES.map(c => {
          const active = c.id === chosenId;
          return `<button data-cls="${c.id}" style="text-align:left;padding:10px;border-radius:10px;border:2px solid ${active ? c.resourceColor : '#334155'};background:${active ? 'linear-gradient(160deg,#1e1b38,#0f172a)' : '#0f172acc'};color:#f8fafc;cursor:pointer">
            <div style="font-size:18px;font-weight:700">${c.icon} ${c.name}</div>
            <div style="font-size:11px;color:${c.accent};margin-top:2px">${c.role}</div>
            <div style="font-size:10px;opacity:.78;margin-top:4px">Recurso: <b style="color:${c.resourceColor}">${c.resourceName}</b></div>
          </button>`;
        }).join('')}
      </div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start;background:#090d1acc;border:1px solid ${cls.accent}55;border-radius:12px;padding:12px">
        <div style="flex:0 0 200px;text-align:center;margin:0 auto">
          <canvas id="classprev3d" width="200" height="230" style="width:200px;height:230px;border-radius:10px;background:radial-gradient(circle at 50% 45%,#1e293b,#090d1a)"></canvas>
          <div style="font-size:11px;color:${cls.accent};margin-top:4px"><b>Passiva:</b> ${cls.passive}</div>
        </div>
        <div style="flex:1;min-width:240px">
          <h3 style="margin:0 0 4px;color:${cls.accent}">${cls.icon} ${cls.name}</h3>
          <p class="small" style="margin:0 0 8px">${cls.desc}</p>
          <div style="font-size:12px;font-weight:700;margin-bottom:4px;color:#fde68a">Habilidades da Classe (teclas 1–5 ou barra no toque):</div>
          <div style="display:grid;gap:5px">
            ${cls.skills.map(sk => `<div style="display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:8px;background:#111827cc;border:1px solid #334155">
              <span style="font-size:18px">${sk.icon}</span>
              <div style="font-size:12px;line-height:1.25"><b>[${sk.key}] ${sk.name}</b> <span style="opacity:.7;font-size:11px">(${sk.cost ? sk.cost + ' ' + cls.resourceName : 'Gera +' + (sk.gain || 0) + ' ' + cls.resourceName} · ${(sk.cd / 1000).toFixed(1)}s)</span><div style="opacity:.82;font-size:11px">${sk.desc}</div></div>
            </div>`).join('')}
          </div>
          ${cls.id === 'warrior' ? `<div style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span style="font-size:12px;color:#fde68a;font-weight:700">⚔️ Postura:</span>
            ${WARRIOR_STANCES.map(st => {
              const cur = (meta.warriorStance || 'sword_1h') === st.id;
              return `<button type="button" data-wst="${st.id}" style="padding:4px 9px;font-size:11px;border-radius:8px;border:1.5px solid ${cur ? '#facc15' : '#475569'};background:${cur ? '#3b1d12' : '#0f172a'};color:#fff;cursor:pointer">${st.icon} ${st.label}</button>`;
            }).join('')}
          </div>` : ''}
          <div style="margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <label style="font-size:12px;color:#fde68a"><b>🏅 Título:</b></label>
            <select id="clstitle" style="padding:5px 8px;border-radius:8px;background:#111827;color:#f8fafc;border:1px solid #c89b3c66;font-size:12px">
              <option value="">Sem título</option>
              ${unlockedHeroTitles({ trial: meta.trial, hunts: meta.hunts, parries: meta.parries, found: meta.found, bossKills: meta.bossKills, level: lvl.level || 1, heroClass: chosenId, isAdmin: isAdmin() }).map(t => `<option value="${t.label}" ${meta.activeTitle === t.label ? 'selected' : ''}>${t.label}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      <div class="row" style="margin-top:12px;justify-content:flex-end;gap:8px">
        <button id="clsclose" class="alt">Fechar</button>
        <button id="clsconfirm" style="background:linear-gradient(135deg,${cls.resourceColor},#1e293b);border-color:${cls.accent}">⚔️ Jogar como ${cls.name}</button>
      </div>
    </div>`;

    modalEl.querySelectorAll('button[data-cls]').forEach(b => {
      b.onclick = () => { chosenId = b.dataset.cls; render(); };
    });
    modalEl.querySelectorAll('button[data-wst]').forEach(b => {
      b.onclick = () => { meta.warriorStance = b.dataset.wst; saveMeta(); render(); };
    });
    modalEl.querySelector('#clsclose').onclick = () => {
      modalEl.hidden = true;
      stopClassPreview();
    };
    modalEl.querySelector('#clsconfirm').onclick = () => {
      const titleSel = modalEl.querySelector('#clstitle');
      if (titleSel) { meta.activeTitle = titleSel.value || ''; saveMeta(); }
      const picked = selectHeroClass(chosenId, () => {
        gearLook?.(meta.eq || {}, meta.look || {});
        refreshLiveStats?.();
      });
      syncActiveHeroToRoster();
      modalEl.hidden = true;
      stopClassPreview();
      onConfirm?.(picked);
    };
    startClassPreview(modalEl.querySelector('#classprev3d'), cls);
  };

  modalEl.hidden = false;
  render();
}
