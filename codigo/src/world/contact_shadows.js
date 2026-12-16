// Sombras de Contato (Blob Shadows) ultraleves em 3D (v58.0 — Onda 2):
// Compartilha 1 única geometria + 1 única CanvasTexture radial entre Herói, Inimigos e NPCs.
// Elimina a sensação de personagens "flutuando" no terreno com custo de GPU praticamente zero!
import * as THREE from 'three';

let sharedGeo = null;
let sharedTex = null;

function ensureShared() {
  if (!sharedGeo) {
    sharedGeo = new THREE.CircleGeometry(1, 20);
    sharedGeo.rotateX(-Math.PI / 2);
  }
  if (!sharedTex && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(6, 8, 14, 0.72)');
    g.addColorStop(0.55, 'rgba(6, 8, 14, 0.36)');
    g.addColorStop(1.0, 'rgba(6, 8, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    sharedTex = new THREE.CanvasTexture(cv);
  }
}

export function createContactShadow(radius = 0.82, opacity = 0.85) {
  ensureShared();
  const mat = new THREE.MeshBasicMaterial({
    map: sharedTex,
    color: '#06080e',
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const mesh = new THREE.Mesh(sharedGeo, mat);
  mesh.scale.setScalar(radius);
  mesh.position.y = 0.05;
  mesh.renderOrder = 1;
  mesh.userData.__keepVisible = true;
  mesh.userData.__contactShadow = true;
  return mesh;
}

export function updateContactShadowHeight(shadowMesh, heightAboveGround = 0, baseRadius = 0.82, baseOpacity = 0.85) {
  if (!shadowMesh) return;
  const h = Math.max(0, heightAboveGround || 0);
  const k = Math.max(0.25, 1 - h * 0.14);
  shadowMesh.position.y = 0.05 - h;
  shadowMesh.scale.setScalar(baseRadius * (1 + h * 0.08));
  shadowMesh.material.opacity = baseOpacity * k;
}
