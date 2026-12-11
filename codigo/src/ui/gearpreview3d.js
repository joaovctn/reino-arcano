// Prévia 3D giratória do Herói dentro do painel de Equipamento (#gearov).
// Mostra túnica, luvas com runas, elmo, botas, capa (sem asas) e cajado + brilho +7..+15 em tempo real!
import * as THREE from 'three';
import { buildWizard } from '../net/coop.js';
import { applyPaperdoll3D } from '../world/paperdoll3d.js';

let prevRenderer = null, prevScene = null, prevCam = null, prevHero = null, prevRaf = 0;
let rotY = 0.35, dragging = false, lastX = 0;
let observer = null;

function ensurePreview(canvas) {
  if (prevRenderer && prevRenderer.domElement === canvas) return true;
  stopGearPreview();
  try {
    prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    prevRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    prevRenderer.setSize(220, 260, false);
    prevRenderer.outputColorSpace = THREE.SRGBColorSpace;
    prevRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    prevRenderer.toneMappingExposure = 1.15;

    prevScene = new THREE.Scene();
    prevCam = new THREE.PerspectiveCamera(34, 220 / 260, 0.1, 30);
    prevCam.position.set(0, 1.38, 3.85);
    prevCam.lookAt(0, 1.05, 0);

    // Iluminação medieval dramática (chave dourada quente + recorte azul-frio)
    const key = new THREE.DirectionalLight('#fff0d4', 2.4);
    key.position.set(2.5, 4, 3.5);
    prevScene.add(key);
    const rim = new THREE.DirectionalLight('#60a5fa', 1.4);
    rim.position.set(-3, 2.5, -2.5);
    prevScene.add(rim);
    prevScene.add(new THREE.HemisphereLight('#b8c4db', '#2a1f16', 1.1));

    // Pedestal de pedra e ouro sob os pés do herói
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.88, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#1b1d28', metalness: 0.55, roughness: 0.45 })
    );
    ped.position.y = -0.07;
    prevScene.add(ped);
    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.02, 8, 32),
      new THREE.MeshStandardMaterial({ color: '#c89b3c', metalness: 0.9, roughness: 0.25 })
    );
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = 0.005;
    prevScene.add(pedRim);

    prevHero = buildWizard();
    prevScene.add(prevHero);

    canvas.onpointerdown = e => { dragging = true; lastX = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch {} };
    canvas.onpointermove = e => { if (!dragging) return; rotY += (e.clientX - lastX) * 0.014; lastX = e.clientX; };
    canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; };

    // Observa quando o overlay fecha para liberar recursos de GPU imediatamente
    const ov = document.getElementById('gearov');
    if (ov && !observer) {
      observer = new MutationObserver(() => { if (ov.hidden) stopGearPreview(); });
      observer.observe(ov, { attributes: true, attributeFilter: ['hidden'] });
    }

    const tick = () => {
      if (!prevRenderer) return;
      const ovNow = document.getElementById('gearov');
      if (ovNow?.hidden) { stopGearPreview(); return; }
      if (!dragging) rotY += 0.008;
      if (prevHero) {
        prevHero.rotation.y = rotY;
        const u = prevHero.userData;
        if (u?.orbRing) { u.orbRing.rotation.z += 0.025; u.orbRing.rotation.y += 0.015; }
      }
      prevRenderer.render(prevScene, prevCam);
      prevRaf = requestAnimationFrame(tick);
    };
    prevRaf = requestAnimationFrame(tick);
    return true;
  } catch {
    stopGearPreview();
    return false;
  }
}

export function refreshGearPreview(eq, look) {
  const canvas = document.getElementById('gearprev');
  if (!canvas) return;
  if (!ensurePreview(canvas)) return;
  if (prevHero) applyPaperdoll3D(prevHero, eq || {}, look || {});
}

export function stopGearPreview() {
  if (prevRaf) { cancelAnimationFrame(prevRaf); prevRaf = 0; }
  if (prevScene) {
    prevScene.traverse(o => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
        else o.material.dispose?.();
      }
    });
  }
  if (prevRenderer) {
    try { prevRenderer.dispose(); } catch {}
  }
  prevRenderer = prevScene = prevCam = prevHero = null;
  dragging = false;
}
