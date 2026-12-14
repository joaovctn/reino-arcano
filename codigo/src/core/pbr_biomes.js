// Iluminação IBL/PMREM Procedural + Sintonia PBR Semi-Realista (Estilo WoW / Diablo — v50.0 Fase A1).
// @imports-begin
import * as THREE from 'three';
import { renderer, scene } from './engine.js';
import { M } from './materials.js';
import { ANISO } from './textures.js';
import { terrainMat } from '../world/terrain.js';
import { biomePbrPreset } from './assets3d_calc.js';
// @imports-end
// Gera um mapa de ambiente HDR leve por bioma (0 MB de download!) e aplica reflexos realistas
// em armaduras, armas, castelos, pedras e gelo, além de suportar texturas PBR externas (.webp/.jpg).

const envCache = new Map();
let pmremGen = null;
let currentBiome = 'valdoria';

function buildBiomeEnvTexture(realmId) {
  if (!renderer) return null;
  const preset = biomePbrPreset(realmId);
  if (envCache.has(preset.id)) return envCache.get(preset.id);

  if (!pmremGen) {
    pmremGen = new THREE.PMREMGenerator(renderer);
    pmremGen.compileEquirectangularShader();
  }

  // Mini-cena HDR procedural representando o céu, sol, bounce do solo e rim light do bioma
  const envScene = new THREE.Scene();

  // Domo gradiente céu → horizonte → solo
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0.0, preset.skyTop);
  g.addColorStop(0.42, preset.skyMid);
  g.addColorStop(0.52, preset.skyHorizon);
  g.addColorStop(0.60, preset.groundBounce);
  g.addColorStop(1.0, '#0a0b10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);

  const domeTex = new THREE.CanvasTexture(cv);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 14),
    new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide })
  );
  envScene.add(dome);

  // Disco solar de alto brilho (dá o brilho metálico nítido estilo WoW/Diablo nas armaduras!)
  const sunCol = new THREE.Color(preset.sunColor).multiplyScalar(preset.sunIntensity);
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 12, 10),
    new THREE.MeshBasicMaterial({ color: sunCol })
  );
  sunDisc.position.set(20, 18, -16);
  envScene.add(sunDisc);

  // Luz de contorno oposta (rim bounce) para silhuetas heroicas nas sombras
  const rimCol = new THREE.Color(preset.rimColor).multiplyScalar(2.0);
  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({ color: rimCol, side: THREE.DoubleSide })
  );
  rimPanel.position.set(-22, 9, 18);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const rt = pmremGen.fromScene(envScene, 0.04);
  dome.geometry.dispose(); dome.material.dispose(); domeTex.dispose();
  sunDisc.geometry.dispose(); sunDisc.material.dispose();
  rimPanel.geometry.dispose(); rimPanel.material.dispose();

  envCache.set(preset.id, rt.texture);
  return rt.texture;
}

export function applyBiomePbrMood(realmId = 'valdoria') {
  const preset = biomePbrPreset(realmId);
  currentBiome = preset.id;

  const envTex = buildBiomeEnvTexture(preset.id);
  if (envTex) {
    scene.environment = envTex;
  }
  if (renderer) {
    renderer.toneMappingExposure = preset.exposure;
  }

  // Sintonia Semi-Realista WoW/Diablo nos materiais PBR da cena
  const envK = preset.envIntensity;
  const metalMats = [M.armor, M.steel, M.gold, M.glass];
  for (const m of metalMats) {
    if (m) { m.envMapIntensity = envK * 1.45; m.needsUpdate = true; }
  }
  const archMats = [M.stone, M.timber, M.roof, M.slate, M.wood, M.rock, M.plaster, M.bark];
  for (const m of archMats) {
    if (m) { m.envMapIntensity = envK * 0.78; }
  }
  if (M.stone) M.stone.color.set(preset.stoneTint);
  if (M.roof) M.roof.color.set(preset.roofTint);
  if (M.leaves) M.leaves.color.set(preset.foliageTint);
  if (M.pine) M.pine.color.set(preset.pineTint);
}

export function getActiveBiomePbr() {
  return currentBiome;
}

// Sobrescreve texturas PBR procedurais por mapas reais (.webp/.jpg) declarados em assets/manifest.json
const texLoader = new THREE.TextureLoader();

export function applyExternalBiomeTextures(texturesMap = {}) {
  let applied = 0;
  for (const [matKey, spec] of Object.entries(texturesMap || {})) {
    const mat = matKey === 'ground' ? terrainMat : M[matKey];
    if (!mat || !spec) continue;
    for (const mapName of ['map', 'normalMap', 'roughnessMap']) {
      if (!spec[mapName]) continue;
      applied++;
      texLoader.load(
        './' + spec[mapName],
        tex => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = ANISO;
          if (mapName === 'map') tex.colorSpace = THREE.SRGBColorSpace;
          mat[mapName] = tex;
          if (mapName === 'normalMap') {
            mat.normalScale = new THREE.Vector2(matKey === 'ground' ? 0.9 : 1.35, matKey === 'ground' ? 0.9 : 1.35);
            mat.bumpMap = null;
          }
          if (mapName === 'roughnessMap') mat.roughness = 0.95;
          mat.needsUpdate = true;
        },
        undefined,
        () => { /* fallback silencioso mantém a textura procedural */ }
      );
    }
  }
  return applied;
}
