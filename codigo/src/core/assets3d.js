// Motor Universal de Assets 3D (.glb / .gltf) com Draco, Meshopt, SkeletonUtils, AnimationMixer,
// @imports-begin
import * as THREE from 'three';
import { scene } from './engine.js';
import { ANISO } from './textures.js';
import { applyBiomePbrMood, applyExternalBiomeTextures } from './pbr_biomes.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { unbatchThing } from '../world/things.js';
import { KINDS, TREE, treeMesh } from '../world/vegetation.js';
import { toast } from '../meta/achievements.js';
import { banner } from '../ui/hud.js';
import { ASSET_BY_ID, ASSET_CATALOG, ASSET_STYLE, buildingLod, computeNormalizeTransform, matchBoneName, matchClipName, resolveAssetId, sanitizeManifest } from './assets3d_calc.js';
import { level } from '../config.js';
// @imports-end
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
// Soquetes de Ossos, InstancedMesh para Florestas e Estúdio de Teste Local ao Vivo (v51.0).

const DRACO_CDN = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

let loader = null;
function getLoader() {
  if (loader) return loader;
  loader = new GLTFLoader();
  try {
    loader.setMeshoptDecoder(MeshoptDecoder);
  } catch { /* sem Meshopt disponível */ }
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

const rawGlbCache = new Map();   // path -> Promise<gltf> (evita baixar/parsear o mesmo .glb 2x para variantes com tint!)
const templateCache = new Map(); // assetId -> Promise<{ template, clips, entry, baseHeight }>
const activeMixers = new Set();  // { mixer, root, actions, current, play, dispose }
const pendingAttachments = [];   // fila para chamadas antes de manifest.json terminar de carregar
const glbBuildings = [];         // construções .glb com culling automático por distância (60 FPS no celular!)
let _cullAccum = 0;
let studioEl = null;

// Construções de tools/buildlods.mjs: uma malha só, com a cor pronta no vértice e a rugosidade no canal alfa da cor.
// O latão (rugosidade ~.32) é a única peça metálica desses modelos.
export function vertexPbr(m) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vColor.a;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = step(.28, vColor.a) * step(vColor.a, .37) * .6;');
  };
  m.customProgramCacheKey = () => 'vpbr1';
  return m;
}
// Qual versão do modelo desenhar, pela distância (0 = completa, 1 = leve, 2 = silhueta)
function applyLod(b, d) {
  const k = buildingLod(d, b.lod, level);
  if (k === b.lod) return;
  b.lod = k; b.lods.forEach((o, i) => { o.visible = i === k; });
}

// Sintonia PBR Semi-Realista WoW/Diablo em qualquer malha .glb carregada
function tuneLoadedModel(root, targetHeight = 2.0, rotY = 0, scaleMul = 1, entry = null, isBuilding = false, useMaxDim = false) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const finalH = targetHeight * scaleMul;
  // Armas horizontais (ex.: espadas ao longo de X) normalizam pelo maior eixo em vez de Y
  const refSize = useMaxDim ? { x: size.x, y: Math.max(size.x, size.y, size.z, 0.001), z: size.z } : size;
  const norm = computeNormalizeTransform(refSize, box.min, finalH);

  const wrapper = new THREE.Group();
  wrapper.userData.__glbWrapper = true;
  root.scale.multiplyScalar(norm.scale);
  root.position.set(norm.offsetX, norm.offsetY, norm.offsetZ);
  if (rotY) root.rotation.y += rotY;

  const tintCol = entry?.tint ? new THREE.Color(entry.tint) : null;
  const emisCol = entry?.emissive ? new THREE.Color(entry.emissive) : null;

  root.traverse(o => {
    if (!o.isMesh) return;
    // Construções high-poly só projetam sombra de perto (evita 2x passadas pesadas no celular)
    o.castShadow = !isBuilding;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const tuned = mats.map(orig => {
      if (!orig) return orig;
      const m = (tintCol || emisCol) ? orig.clone() : orig;
      if (orig.name === 'vertex_pbr') vertexPbr(m); // clone() não copia o onBeforeCompile
      if ('envMapIntensity' in m) m.envMapIntensity = 1.15;
      if (m.map) m.map.anisotropy = ANISO;
      if (m.normalMap) m.normalMap.anisotropy = ANISO;
      if (tintCol && m.color) m.color.multiply(tintCol);
      if (emisCol && m.emissive) {
        m.emissive.copy(emisCol);
        m.emissiveIntensity = entry.emissiveIntensity ?? 0.45;
      }
      return m;
    });
    o.material = Array.isArray(o.material) ? tuned : tuned[0];
  });

  wrapper.add(root);
  return { wrapper, baseHeight: finalH };
}

export function hasManifestAsset(assetId) {
  const id = resolveAssetId(assetId);
  return !!(assetsState.manifest.models && assetsState.manifest.models[id]);
}

function fetchRawGlb(path) {
  if (rawGlbCache.has(path)) return rawGlbCache.get(path);
  const p = new Promise(resolve => {
    getLoader().load(
      './' + path,
      gltf => resolve(gltf),
      undefined,
      err => {
        console.warn('[assets3d]', path, err?.message || err);
        rawGlbCache.delete(path);
        resolve(null);
      }
    );
  });
  rawGlbCache.set(path, p);
  return p;
}

export function loadGlbAsset(assetId) {
  const id = resolveAssetId(assetId);
  const entry = assetsState.manifest.models?.[id];
  if (!entry?.path) return Promise.resolve(null);
  if (templateCache.has(id)) return templateCache.get(id);

  const isBuilding = id.startsWith('bld_');
  const isWeapon = id.startsWith('weapon_');
  const p = fetchRawGlb(entry.path).then(gltf => {
    if (!gltf) { templateCache.delete(id); return null; }
    const th = entry.targetHeight || ASSET_BY_ID[id]?.targetHeight || 2;
    const clonedScene = cloneSkinned(gltf.scene);
    const { wrapper, baseHeight } = tuneLoadedModel(clonedScene, th, entry.rotY || 0, entry.scaleMul || 1, entry, isBuilding, isWeapon);
    assetsState.loadedIds.add(id);
    return { template: wrapper, clips: gltf.animations || [], entry, baseHeight };
  });
  templateCache.set(id, p);
  return p;
}

export function loadGlbFromBuffer(arrayBuffer, targetHeight = 2.0) {
  return new Promise((resolve, reject) => {
    getLoader().parse(
      arrayBuffer,
      '',
      gltf => {
        const { wrapper, baseHeight } = tuneLoadedModel(gltf.scene, targetHeight, 0, 1);
        resolve({ template: wrapper, clips: gltf.animations || [], baseHeight });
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
    play(actionName, fadeS = 0.18, forceRestart = false) {
      const next = actions[actionName] || actions.idle;
      if (!next) return;
      if (next === ctrl.current && !forceRestart) return;
      if (actionName === 'die' || actionName === 'attack') { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = actionName === 'die'; }
      else { next.setLoop(THREE.LoopRepeat, Infinity); }
      next.timeScale = actionName === 'attack' ? 1.75 : 1.0;
      next.reset().fadeIn(fadeS).play();
      if (ctrl.current && ctrl.current !== next) ctrl.current.fadeOut(fadeS);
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
  if (!containerGroup) return Promise.resolve(false);
  const id = resolveAssetId(assetId);
  if (!assetsState.ready) {
    return new Promise(resolve => {
      pendingAttachments.push({ containerGroup, assetId: id, opts, resolve });
    });
  }
  if (!hasManifestAsset(id)) return Promise.resolve(false);
  return loadGlbAsset(id).then(loaded => {
    if (!loaded || !containerGroup || opts.thing?.dead) return false;
    if (opts.thing) unbatchThing(opts.thing);
    const ok = mountLoadedTemplate(containerGroup, loaded, opts);
    if (ok && id.startsWith('bld_')) {
      const lods = [];
      containerGroup.__glbInstance.traverse(o => { const m = /^LOD(\d)$/.exec(o.name); if (m && !lods[+m[1]]) lods[+m[1]] = o; });
      // com versão leve a casa pode ficar visível até a neblina; antes sumia de repente a 155 m
      const b = { group: containerGroup, thing: opts.thing || null, maxDist: opts.maxDist || (lods.length ? 460 : 155), lods, lod: -1 };
      if (lods.length) applyLod(b, Math.hypot(containerGroup.position.x - player.x, containerGroup.position.z - player.z));
      glbBuildings.push(b);
    }
    return ok;
  });
}

export function mountLoadedTemplate(containerGroup, loaded, opts = {}) {
  if (!containerGroup || !loaded?.template) return false;
  if (containerGroup.__glbInstance) {
    containerGroup.remove(containerGroup.__glbInstance);
    containerGroup.__glbAnim?.dispose?.();
  }
  if (opts.hideExisting !== false) {
    for (const child of containerGroup.children) {
      if (!child.userData.__glbWrapper && !child.userData.__keepVisible && !child.isLight) {
        child.visible = false;
        child.userData.__procHidden = true;
      }
    }
  }
  const inst = cloneSkinned(loaded.template);
  inst.userData.__glbWrapper = true;
  if (opts.targetHeight && loaded.baseHeight > 0.01) {
    inst.scale.multiplyScalar(opts.targetHeight / loaded.baseHeight);
  }
  if (opts.scaleMul) inst.scale.multiplyScalar(opts.scaleMul);
  if (opts.offsetY) inst.position.y += opts.offsetY;
  containerGroup.add(inst);
  // Guardados fora de userData: THREE.Object3D.clone() faz JSON.stringify(userData) ao usar o Corte!
  containerGroup.__glbInstance = inst;
  containerGroup.__glbSockets = findModelBoneSockets(inst);
  const anim = createAnimController(inst, loaded.clips || []);
  containerGroup.__glbAnim = anim;
  opts.onReady?.({ inst, anim, sockets: containerGroup.__glbSockets });
  return true;
}

// Encaixa armas 3D reais (.glb) diretamente nos ossos das mãos do Herói (Cajado / Espada+Escudo / Orbe)
const _tmpWorldScale = new THREE.Vector3();
function clearBoneWeapon(bone) {
  if (!bone) return;
  for (let i = bone.children.length - 1; i >= 0; i--) {
    if (bone.children[i].userData.__glbWeapon) bone.remove(bone.children[i]);
  }
}

async function attachWeaponToBone(bone, assetId, pose = {}) {
  if (!bone || !hasManifestAsset(assetId)) return;
  const loaded = await loadGlbAsset(assetId);
  if (!loaded || !bone.parent) return;
  clearBoneWeapon(bone);
  bone.updateWorldMatrix(true, false);
  bone.getWorldScale(_tmpWorldScale);
  const inst = loaded.template.clone(true);
  inst.userData.__glbWeapon = true;
  inst.scale.set(
    (pose.scale || 1) / Math.max(0.001, _tmpWorldScale.x),
    (pose.scale || 1) / Math.max(0.001, _tmpWorldScale.y),
    (pose.scale || 1) / Math.max(0.001, _tmpWorldScale.z)
  );
  if (pose.pos) inst.position.set(pose.pos[0] / Math.max(0.001, _tmpWorldScale.x), pose.pos[1] / Math.max(0.001, _tmpWorldScale.y), pose.pos[2] / Math.max(0.001, _tmpWorldScale.z));
  if (pose.rot) inst.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
  bone.add(inst);
}

function attachProceduralBow(rHand, lHand) {
  const woodM = new THREE.MeshStandardMaterial({ color: '#7c4f28', roughness: 0.78, metalness: 0.08 });
  const cordM = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.65 });
  const tipM = new THREE.MeshStandardMaterial({ color: '#9ca3af', metalness: 0.75, roughness: 0.35 });
  if (lHand) {
    lHand.updateMatrixWorld(true);
    lHand.getWorldScale(_tmpWorldScale);
    const bowG = new THREE.Group();
    bowG.userData.__glbWeapon = true;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.022, 7, 18, Math.PI * 0.94), woodM);
    arc.rotation.z = -Math.PI * 0.47;
    bowG.add(arc);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.05, 5), cordM);
    cord.position.x = 0.04;
    bowG.add(cord);
    bowG.scale.set(1 / Math.max(0.001, _tmpWorldScale.x), 1 / Math.max(0.001, _tmpWorldScale.y), 1 / Math.max(0.001, _tmpWorldScale.z));
    bowG.position.set(0.05 / Math.max(0.001, _tmpWorldScale.x), 0.12 / Math.max(0.001, _tmpWorldScale.y), 0.04 / Math.max(0.001, _tmpWorldScale.z));
    bowG.rotation.set(0.2, Math.PI * 0.5, 0.25);
    lHand.add(bowG);
  }
  if (rHand) {
    rHand.updateMatrixWorld(true);
    rHand.getWorldScale(_tmpWorldScale);
    const arrG = new THREE.Group();
    arrG.userData.__glbWeapon = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.78, 6), woodM);
    arrG.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.10, 4), tipM);
    tip.position.y = 0.42;
    arrG.add(tip);
    arrG.scale.set(1 / Math.max(0.001, _tmpWorldScale.x), 1 / Math.max(0.001, _tmpWorldScale.y), 1 / Math.max(0.001, _tmpWorldScale.z));
    arrG.position.set(0.06 / Math.max(0.001, _tmpWorldScale.x), 0.1 / Math.max(0.001, _tmpWorldScale.y), 0.08 / Math.max(0.001, _tmpWorldScale.z));
    arrG.rotation.set(Math.PI * 0.45, 0, -0.2);
    rHand.add(arrG);
  }
}

export function syncHeroGlbWeapons(avatarGroup, eq = {}) {
  const sockets = avatarGroup?.__glbSockets;
  if (!sockets) return;
  const wStyle = eq?.staff?.weaponStyle || 'staff';
  const rHand = sockets.rightHand;
  const lHand = sockets.leftHand;
  clearBoneWeapon(rHand);
  clearBoneWeapon(lHand);
  if (wStyle === 'bow') {
    attachProceduralBow(rHand, lHand);
  } else if (wStyle === 'sword_1h') {
    attachWeaponToBone(rHand, 'weapon_sword', { scale: 0.92, pos: [0.20, 0.04, 0.20], rot: [0, -0.75, 0.35] });
  } else if (wStyle === 'dual_sword') {
    attachWeaponToBone(rHand, 'weapon_sword', { scale: 0.98, pos: [0.22, 0.04, 0.22], rot: [0, -0.75, 0.35] });
    attachWeaponToBone(lHand, 'weapon_sword', { scale: 0.98, pos: [-0.22, 0.04, 0.22], rot: [0, 0.75, -0.35] });
  } else if (wStyle === 'sword_shield') {
    // Mixamo RightHand: +Y aponta para baixo, +X direita/frente, +Z esquerda/frente.
    // sword.glb tem lâmina ao longo de +X (empunhadura em -0.35): rot Y=-0.75 aponta lâmina para frente!
    attachWeaponToBone(rHand, 'weapon_sword', { scale: 1.02, pos: [0.22, 0.04, 0.22], rot: [0, -0.75, 0.35] });
    // shield.glb tem face no plano XY (+Z normal): rot Y=PI aponta emblema para fora do antebraço esquerdo!
    attachWeaponToBone(lHand, 'weapon_shield', { scale: 0.92, pos: [0.04, -0.24, -0.08], rot: [0.35, Math.PI, 0.45] });
  } else if (wStyle === 'grimoire_orb') {
    attachWeaponToBone(rHand, 'weapon_orb', { scale: 1.05, pos: [0.03, 0.14, 0.04], rot: [Math.PI, 0, 0] });
    attachWeaponToBone(lHand, 'weapon_grimoire', { scale: 1.0, pos: [0.04, 0.14, -0.06], rot: [0.6, Math.PI * 0.5, 0.4] });
  } else {
    // staff.glb vai de y=0 (base) a y=1.95 (cristal): segura no meio da haste (0.92) inclinado para frente/fora do ombro!
    attachWeaponToBone(rHand, 'weapon_staff', { scale: 1.0, pos: [0.05, 0.92, -0.02], rot: [Math.PI + 0.28, 0, -0.28] });
  }
}

export function syncHeroClassAvatar(assetId, eq = {}) {
  if (!heroRef || !assetId) return Promise.resolve(false);
  if (heroRef.__glbAssetId === assetId && heroRef.__glbSockets) {
    syncHeroGlbWeapons(heroRef, eq);
    return Promise.resolve(true);
  }
  heroRef.__glbAssetId = assetId;
  return attachGlbToGroup(heroRef, assetId, {
    targetHeight: 1.98,
    onReady: () => syncHeroGlbWeapons(heroRef, eq)
  });
}

// Aplica um .glb de árvore/rocha nas InstancedMesh de PERTO (hiT/hiL); longe (loT/loL/far) segue LOD ultraleve!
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
    const tm = treeMesh[type];
    const bakeMesh = srcMesh => {
      const g = srcMesh.geometry.clone();
      g.applyMatrix4(srcMesh.matrixWorld);
      return { geo: g, mat: srcMesh.material };
    };
    const bark = bakeMesh(meshes[0]);
    const leaf = meshes[1] ? bakeMesh(meshes[1]) : null;

    if (tm.hiT) { tm.hiT.geometry = bark.geo; tm.hiT.material = bark.mat; }
    if (leaf) {
      if (tm.hiL) { tm.hiL.geometry = leaf.geo; tm.hiL.material = leaf.mat; }
    } else if (tm.hiL) {
      tm.hiL.visible = false;
    }
    if (tm.hiC) tm.hiC.visible = false;
    // Atualiza também TREE[type] para quando a árvore for cortada ou explodida (takeTree)
    if (TREE[type]) {
      TREE[type].hi = leaf ? [bark.geo, leaf.geo] : [bark.geo, bark.geo];
      TREE[type].bark = bark.mat;
      if (leaf) TREE[type].leaf = leaf.mat;
      TREE[type].cards = null;
    }
  }

  const propMap = { rock: 'rock_boulder', barrel: 'prop_barrel', crate: 'prop_crate', bush: 'prop_bush' };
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
      KINDS[k].parts = [{ geo: g, mat: firstMesh.material }];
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
    }
  } catch { /* sem manifest ainda: segue liso com PBR WoW/Diablo procedural */ }
  assetsState.ready = true;
  // Prioriza Herói, NPCs e Guardas Reais primeiro; depois construções e árvores!
  const queued = pendingAttachments.splice(0, pendingAttachments.length);
  queued.sort((a, b) => (a.assetId.startsWith('bld_') ? 1 : 0) - (b.assetId.startsWith('bld_') ? 1 : 0));
  for (const item of queued) {
    attachGlbToGroup(item.containerGroup, item.assetId, item.opts).then(item.resolve);
  }
  await applyManifestNatureSwaps();
  return assetsState.manifest;
}

export function updateAssets3D(dt) {
  if (!(dt > 0)) return;
  if (activeMixers.size) {
    for (const ctrl of activeMixers) {
      if (!ctrl.root.parent) { activeMixers.delete(ctrl); continue; }
      ctrl.mixer.update(dt);
    }
  }
  if (glbBuildings.length) {
    _cullAccum += dt;
    if (_cullAccum >= 0.35) {
      _cullAccum = 0;
      const px = player.x || 0, pz = player.z || 0;
      for (let i = glbBuildings.length - 1; i >= 0; i--) {
        const b = glbBuildings[i];
        if (b.thing ? b.thing.dead : !b.group.parent) { if (!b.thing) glbBuildings.splice(i, 1); continue; } // destruída: volta a ser cuidada se o tempo for rebobinado
        const dx = b.group.position.x - px, dz = b.group.position.z - pz;
        const d2 = dx * dx + dz * dz;
        b.group.visible = d2 <= b.maxDist * b.maxDist;
        if (b.lods.length && b.group.visible) applyLod(b, Math.sqrt(d2));
      }
    }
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
    g.__glbAnim?.dispose?.();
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
