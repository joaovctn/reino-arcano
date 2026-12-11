// Motor Universal de Assets 3D (.glb / .gltf) com Draco, SkeletonUtils, AnimationMixer,
// @imports-begin
import * as THREE from 'three';
import { scene } from './engine.js';
import { ANISO } from './textures.js';
import { applyBiomePbrMood, applyExternalBiomeTextures } from './pbr_biomes.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { KINDS, treeMesh } from '../world/vegetation.js';
import { toast } from '../meta/achievements.js';
import { banner } from '../ui/hud.js';
import { ASSET_BY_ID, ASSET_CATALOG, ASSET_STYLE, computeNormalizeTransform, matchBoneName, matchClipName, sanitizeManifest } from './assets3d_calc.js';
// @imports-end
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
// Soquetes de Ossos, InstancedMesh para Florestas e Estúdio de Teste Local ao Vivo (v50.0 Fase A1).

const DRACO_CDN = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

let loader = null;
function getLoader() {
  if (loader) return loader;
  loader = new GLTFLoader();
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_CDN);
    loader.setDRACOLoader(draco);
  } catch { /* sem Draco disponível: segue carregando GLB padrão */ }
  return loader;
}

export const assetsState = {
  ready: false,
  style: ASSET_STYLE,
  manifest: { style: ASSET_STYLE, models: {}, textures: {} },
  loadedIds: new Set(),
  customPreviews: []
};

const templateCache = new Map(); // assetId -> Promise<{ scene, clips, spec }>
const activeMixers = new Set();  // { mixer, root, actions, current, play, dispose }
let studioEl = null;

// Sintonia PBR Semi-Realista WoW/Diablo em qualquer malha .glb carregada
function tuneLoadedModel(root, targetHeight = 2.0, rotY = 0, scaleMul = 1) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const norm = computeNormalizeTransform(size, box.min, targetHeight * scaleMul);

  const wrapper = new THREE.Group();
  wrapper.userData.__glbWrapper = true;
  root.scale.multiplyScalar(norm.scale);
  root.position.set(norm.offsetX, norm.offsetY, norm.offsetZ);
  if (rotY) root.rotation.y += rotY;

  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if ('envMapIntensity' in m) m.envMapIntensity = 1.15;
      if (m.map) m.map.anisotropy = ANISO;
      if (m.normalMap) m.normalMap.anisotropy = ANISO;
    }
  });

  wrapper.add(root);
  return wrapper;
}

export function hasManifestAsset(assetId) {
  return !!(assetsState.manifest.models && assetsState.manifest.models[assetId]);
}

export function loadGlbAsset(assetId) {
  const entry = assetsState.manifest.models?.[assetId];
  if (!entry?.path) return Promise.resolve(null);
  if (templateCache.has(assetId)) return templateCache.get(assetId);

  const p = new Promise(resolve => {
    getLoader().load(
      './' + entry.path,
      gltf => {
        const wrapper = tuneLoadedModel(gltf.scene, entry.targetHeight || ASSET_BY_ID[assetId]?.targetHeight || 2, entry.rotY || 0, entry.scaleMul || 1);
        assetsState.loadedIds.add(assetId);
        resolve({ template: wrapper, clips: gltf.animations || [], entry });
      },
      undefined,
      () => {
        templateCache.delete(assetId);
        resolve(null); // fallback silencioso para o modelo procedural
      }
    );
  });
  templateCache.set(assetId, p);
  return p;
}

export function loadGlbFromBuffer(arrayBuffer, targetHeight = 2.0) {
  return new Promise((resolve, reject) => {
    getLoader().parse(
      arrayBuffer,
      '',
      gltf => {
        const wrapper = tuneLoadedModel(gltf.scene, targetHeight, 0, 1);
        resolve({ template: wrapper, clips: gltf.animations || [] });
      },
      err => reject(err)
    );
  });
}

// Controlador de animações esqueléticas (AnimationMixer com crossfade suave)
export function createAnimController(root, clips = []) {
  if (!root || !clips.length) return null;
  const mixer = new THREE.AnimationMixer(root);
  const clipNames = clips.map(c => c.name);
  const actions = {};
  for (const act of ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'die']) {
    const name = matchClipName(clipNames, act);
    if (!name) continue;
    const clip = clips.find(c => c.name === name);
    if (clip) actions[act] = mixer.clipAction(clip);
  }
  const ctrl = {
    mixer,
    root,
    actions,
    current: null,
    play(actionName, fadeS = 0.18) {
      const next = actions[actionName] || actions.idle;
      if (!next || next === ctrl.current) return;
      if (actionName === 'die') { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
      next.reset().fadeIn(fadeS).play();
      if (ctrl.current) ctrl.current.fadeOut(fadeS);
      ctrl.current = next;
    },
    dispose() {
      mixer.stopAllAction();
      activeMixers.delete(ctrl);
    }
  };
  ctrl.play('idle', 0);
  activeMixers.add(ctrl);
  return ctrl;
}

// Localiza ossos de soquete (mão direita/esquerda, cabeça, costas) em qualquer .glb riggado
export function findModelBoneSockets(root) {
  const bones = [];
  root.traverse(o => { if (o.isBone) bones.push(o); });
  const names = bones.map(b => b.name);
  const sockets = {};
  for (const slot of ['rightHand', 'leftHand', 'head', 'back']) {
    const hit = matchBoneName(names, slot);
    if (hit) sockets[slot] = bones.find(b => b.name === hit);
  }
  return sockets;
}

// Substitui a malha procedural dentro de um THREE.Group por um .glb animado ou estático mantendo hitbox/IA/física!
export function attachGlbToGroup(containerGroup, assetId, opts = {}) {
  if (!containerGroup || !hasManifestAsset(assetId)) return Promise.resolve(false);
  return loadGlbAsset(assetId).then(loaded => {
    if (!loaded || !containerGroup) return false;
    return mountLoadedTemplate(containerGroup, loaded, opts);
  });
}

export function mountLoadedTemplate(containerGroup, loaded, opts = {}) {
  if (!containerGroup || !loaded?.template) return false;
  // Remove instância GLB anterior se houver
  if (containerGroup.userData.__glbInstance) {
    containerGroup.remove(containerGroup.userData.__glbInstance);
    containerGroup.userData.__glbAnim?.dispose?.();
  }
  // Esconde malhas procedurais originais (sem destruir rig/hitboxes/referências!)
  if (opts.hideExisting !== false) {
    for (const child of containerGroup.children) {
      if (!child.userData.__glbWrapper) {
        child.visible = false;
        child.userData.__procHidden = true;
      }
    }
  }
  const inst = cloneSkinned(loaded.template);
  inst.userData.__glbWrapper = true;
  if (opts.scaleMul) inst.scale.multiplyScalar(opts.scaleMul);
  if (opts.offsetY) inst.position.y += opts.offsetY;
  containerGroup.add(inst);
  containerGroup.userData.__glbInstance = inst;
  containerGroup.userData.__glbSockets = findModelBoneSockets(inst);
  const anim = createAnimController(inst, loaded.clips || []);
  containerGroup.userData.__glbAnim = anim;
  opts.onReady?.({ inst, anim, sockets: containerGroup.userData.__glbSockets });
  return true;
}

// Aplica um .glb de árvore/rocha diretamente nas InstancedMesh da vegetação (1 draw call para milhares!)
async function applyManifestNatureSwaps() {
  const treeMap = { oak: 'tree_oak', pine: 'tree_pine', birch: 'tree_birch' };
  for (const [type, assetId] of Object.entries(treeMap)) {
    if (!hasManifestAsset(assetId) || !treeMesh[type]) continue;
    const loaded = await loadGlbAsset(assetId);
    if (!loaded) continue;
    const meshes = [];
    loaded.template.updateMatrixWorld(true);
    loaded.template.traverse(o => { if (o.isMesh && o.geometry) meshes.push(o); });
    if (!meshes.length) continue;
    // Aplica geometria/material do .glb nos slots hiT (tronco/principal) e hiL (copa, se 2+ submalhas)
    const tm = treeMesh[type];
    const applySub = (im, srcMesh) => {
      if (!im || !srcMesh) return;
      const g = srcMesh.geometry.clone();
      g.applyMatrix4(srcMesh.matrixWorld);
      im.geometry = g;
      im.material = srcMesh.material;
    };
    applySub(tm.hiT, meshes[0]);
    if (meshes[1]) applySub(tm.hiL, meshes[1]);
    else if (tm.hiL) tm.hiL.visible = false;
    if (tm.hiC) tm.hiC.visible = false;
  }

  const propMap = { rock: 'rock_boulder', barrel: 'prop_barrel', crate: 'prop_crate' };
  for (const [k, assetId] of Object.entries(propMap)) {
    if (!hasManifestAsset(assetId) || !KINDS[k]?.meshes?.length) continue;
    const loaded = await loadGlbAsset(assetId);
    if (!loaded) continue;
    let firstMesh = null;
    loaded.template.updateMatrixWorld(true);
    loaded.template.traverse(o => { if (!firstMesh && o.isMesh && o.geometry) firstMesh = o; });
    if (firstMesh) {
      const g = firstMesh.geometry.clone();
      g.applyMatrix4(firstMesh.matrixWorld);
      KINDS[k].meshes[0].geometry = g;
      KINDS[k].meshes[0].material = firstMesh.material;
      for (let i = 1; i < KINDS[k].meshes.length; i++) KINDS[k].meshes[i].visible = false;
    }
  }
}

export async function initAssets3D() {
  applyBiomePbrMood('valdoria');
  try {
    const res = await fetch('./assets/manifest.json', { cache: 'no-cache' });
    if (res.ok) {
      const raw = await res.json();
      assetsState.manifest = sanitizeManifest(raw);
      applyExternalBiomeTextures(assetsState.manifest.textures);
      await applyManifestNatureSwaps();
    }
  } catch { /* sem manifest ainda: segue liso com PBR WoW/Diablo procedural */ }
  assetsState.ready = true;
  return assetsState.manifest;
}

export function updateAssets3D(dt) {
  if (!activeMixers.size || !(dt > 0)) return;
  for (const ctrl of activeMixers) {
    // Limpa mixers de modelos removidos da cena
    if (!ctrl.root.parent) { activeMixers.delete(ctrl); continue; }
    ctrl.mixer.update(dt);
  }
}

// ============================================================
// ESTÚDIO DE ASSETS 3D AO VIVO (importar e testar qualquer .glb na hora!)
// ============================================================
let heroRef = null;
export function registerHeroAvatarRef(avatar) { heroRef = avatar; }

export function clearCustomAssetPreviews() {
  for (const g of assetsState.customPreviews) {
    scene.remove(g);
    g.userData.__glbAnim?.dispose?.();
  }
  assetsState.customPreviews.length = 0;
}

export function openAssetStudioModal() {
  if (!studioEl) {
    studioEl = document.createElement('div');
    studioEl.id = 'assetstudioov';
    studioEl.className = 'overlay';
    studioEl.hidden = true;
    document.body.appendChild(studioEl);
  }
  const activeCount = Object.keys(assetsState.manifest.models || {}).length;
  const totalCount = ASSET_CATALOG.length;
  const cats = [
    ['characters', '🧙 Personagens & NPCs'],
    ['weapons', '⚔️ Armas 3D'],
    ['mounts', '🐎 Montarias'],
    ['enemies', '👹 Monstros & Chefes'],
    ['buildings', '🏰 Castelo & Casas'],
    ['nature', '🌳 Árvores & Biomas']
  ];

  studioEl.innerHTML = `<div class="mmo-card" style="width:min(760px,95vw);max-height:88vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">📦 Estúdio de Assets 3D · Estilo WoW / Diablo</h2>
      <span class="gold">${activeCount} / ${totalCount} modelos .glb ativos</span>
    </div>
    <p class="small" style="margin:6px 0">Iluminação <b>IBL/PMREM Semi-Realista</b> ativa nos 4 biomas! Qualquer arquivo <code>.glb</code> colocado em <code>codigo/public/assets/</code> substitui o modelo procedural automaticamente.</p>
    <div class="mmo-card" style="padding:12px;margin:10px 0;border-color:#38bdf888;background:#0c1424ee">
      <b>🧪 Testar um arquivo .glb do seu celular/PC agora (Prévia ao Vivo)</b>
      <p class="small" style="margin:4px 0 8px">Escolha onde aplicar o modelo 3D e carregue qualquer arquivo <code>.glb</code> para testar escala, iluminação PBR e animações direto no jogo!</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <select id="asttarget" style="padding:6px 8px;border-radius:6px;background:#111827;color:#f3e8d2;border:1px solid #c89b3c66">
          <option value="front_char">🧙 Invocar à frente (2 m · Personagem/Mob)</option>
          <option value="hero">👑 Aplicar no meu Herói agora</option>
          <option value="front_bld">🏰 Invocar à frente (9 m · Casa/Castelo)</option>
          <option value="front_tree">🌳 Invocar à frente (9 m · Árvore)</option>
        </select>
        <input id="astfile" type="file" accept=".glb,.gltf" style="max-width:240px;font-size:12px">
        <button id="astclear" class="alt" style="padding:6px 10px">🧹 Limpar Prévias</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:8px 0">${cats.map(([cid, cname]) => {
      const items = ASSET_CATALOG.filter(a => a.cat === cid);
      const done = items.filter(a => hasManifestAsset(a.id)).length;
      return `<div class="mmo-card" style="padding:10px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <b>${cname}</b><span class="gold" style="font-size:11px">${done}/${items.length}</span>
        </div>
        <div style="max-height:110px;overflow:auto;font-size:11px;color:#cbd5e1">${items.map(a => `<div>${hasManifestAsset(a.id) ? '✅' : '▫️'} ${a.label}</div>`).join('')}</div>
      </div>`;
    }).join('')}</div>
    <div class="row"><button id="astclose" class="alt">Fechar</button></div>
  </div>`;

  const fileInp = studioEl.querySelector('#astfile');
  fileInp.onchange = async () => {
    const file = fileInp.files?.[0];
    if (!file) return;
    if (!S.playing) { toast('📦 Estúdio 3D', 'Entre no mundo primeiro para visualizar o .glb!'); return; }
    const mode = studioEl.querySelector('#asttarget').value;
    const targetH = mode === 'front_bld' ? 9.0 : mode === 'front_tree' ? 9.0 : 2.0;
    try {
      const buf = await file.arrayBuffer();
      const loaded = await loadGlbFromBuffer(buf, targetH);
      if (mode === 'hero' && heroRef) {
        mountLoadedTemplate(heroRef, loaded, { hideExisting: true });
        banner(`👑 Modelo .glb aplicado ao Herói (${loaded.clips.length} animações)!`, 3.5);
      } else {
        const dist = mode === 'front_bld' ? 14 : 7;
        const x = player.x - Math.sin(player.yaw) * dist;
        const z = player.z - Math.cos(player.yaw) * dist;
        const g = new THREE.Group();
        g.position.set(x, groundY(x, z), z);
        mountLoadedTemplate(g, loaded, { hideExisting: false });
        scene.add(g);
        assetsState.customPreviews.push(g);
        banner(`📦 Modelo .glb invocado à frente (${loaded.clips.length} animações)!`, 3.5);
      }
      studioEl.hidden = true;
    } catch (err) {
      toast('❌ Erro no .glb', String(err?.message || 'Arquivo GLB inválido'));
    }
  };
  studioEl.querySelector('#astclear').onclick = () => {
    clearCustomAssetPreviews();
    toast('🧹 Prévias limpas', 'Modelos de teste removidos da cena.');
  };
  studioEl.querySelector('#astclose').onclick = () => { studioEl.hidden = true; };
  studioEl.hidden = false;
}
