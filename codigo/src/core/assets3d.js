// Motor Universal de Assets 3D (.glb / .gltf) com Draco, Meshopt, SkeletonUtils, AnimationMixer,
// @imports-begin
import * as THREE from 'three';
import { camera, scene, sunDir } from './engine.js';
import { ANISO } from './textures.js';
import { applyBiomePbrMood, applyExternalBiomeTextures } from './pbr_biomes.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { unbatchThing } from '../world/things.js';
import { KINDS, TREE, addSolidCrown, treeMesh } from '../world/vegetation.js';
import { toast } from '../meta/achievements.js';
import { banner } from '../ui/hud.js';
import { ASSET_BY_ID, ASSET_CATALOG, ASSET_STYLE, buildingLod, computeNormalizeTransform, matchBoneName, matchClipName, resolveAssetId, sanitizeManifest } from './assets3d_calc.js';
import { MOBILE, level } from '../config.js';
import { ArmRig } from '../fx/armrig.js';
import { equip } from '../fx/herokit.js';
import { feedTrail } from '../fx/classfx.js';
import { classState } from '../magic/class_skills.js';
import { online } from '../online/state.js';
import { clipFor } from '../fx/gait_calc.js';
import { windU } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seaU } from '../world/season_look.js';
import { heroArm } from '../magic/arm_combat.js';
import { geo } from './geo.js';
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
export const nightU = { value: 0 }; // 0 de dia, 1 de noite: acende as janelas (core/daynight.js)
// A fortaleza vinha branca com telhado azul de brinquedo. Mesma textura, outra tinta: ardósia no telhado, pedra cinza escorrida na parede.
function castleSkin(m) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCW; float kh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float kn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 k = diffuseColor.rgb; float g = dot(k, vec3(.30, .59, .11)), blue = smoothstep(1.25, 1.7, k.b / max(k.r, .02)); vec2 q = vec2(vCW.x + vCW.z, vCW.y); float run = kn(vec2(q.x * 1.7, q.y * .16)), spot = kn(q * .8 + 5.0);
        vec3 wall = g * vec3(.47, .44, .39) * (.70 + .45 * spot) * mix(1.0, .62, smoothstep(.52, .85, run)); vec3 slate = vec3(.055, .062, .075) * (.6 + 1.4 * g + .5 * kh(floor(vec2(q.x * 2.4, q.y * 3.2)))); diffuseColor.rgb = mix(wall, slate, blue); }`);
  };
  m.customProgramCacheKey = () => 'fortaleza1'; m.roughness = Math.max(.85, m.roughness ?? 1); m.metalness = 0; return m;
}
export function vertexPbr(m, old = false) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vColor.a;' + (old ? ' roughnessFactor = max(roughnessFactor, .82 - gWin * .26);' : ''))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = step(.28, vColor.a) * step(vColor.a, .37) * .6;');
    if (old) weather(sh);
  };
  m.customProgramCacheKey = () => old ? 'vpbr2' : 'vpbr1';
  return m;
}
// Construção com idade: o modelo vem pintado em cor chapada (parede branca, janela turquesa, hera limão). O shader reconhece cada
// parte pela cor e dá a ela o que falta: reboco manchado e escorrido, umidade no pé da parede, telha irregular com musgo, madeira
// escura nas venezianas e vidro que acende à noite. Nada é textura: não pesa no download.
function weather(sh) {
  sh.uniforms.nightU = nightU;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOW; varying vec3 vON; varying vec3 vOB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 owp = modelMatrix * vec4(position, 1.0); vOW = owp.xyz; vON = mat3(modelMatrix) * normal; vOB = modelMatrix[3].xzy;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vOW; varying vec3 vON; varying vec3 vOB; uniform float nightU; float gWin = 0.0; vec3 gGlow = vec3(0.0);
    float oh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float on(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(oh(i), oh(i + vec2(1, 0)), f.x), mix(oh(i + vec2(0, 1)), oh(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 k = vColor.rgb, an = abs(normalize(vON)); vec2 q = an.y > .6 ? vOW.xz : an.x > an.z ? vOW.zy : vOW.xy; float house = oh(floor(vOB.xy * 1.7) + 3.0);
      float big = on(q * .55 + house * 40.0), mid = on(q * 2.3 + 9.0), fine = on(q * 11.0);
      if (k.r > .56 && k.g > .5 && k.b > .42) { // reboco e pedra clara
        vec3 lime = mix(vec3(.50, .445, .355), vec3(.56, .53, .47), house); lime = mix(lime, vec3(.47, .40, .31), step(.72, house));
        float run = on(vec2(q.x * 3.2, q.y * .32 + 4.0)); vec3 c = lime * (.80 + .22 * big + .12 * fine) * mix(1.0, .74, smoothstep(.55, .85, run) * (1.0 - an.y));
        c = mix(c, vec3(.27, .235, .19), smoothstep(.60, .78, mid * .55 + big * .5) * .5); // reboco caído
        diffuseColor.rgb = c * (.72 + .4 * dot(k, vec3(.33)));
      } else if (k.r > .36 && k.g < k.r * .56 && k.b < .32) { // telha
        float tile = oh(floor(vec2(q.x * 3.1, vOW.y * 5.5))); vec3 c = mix(vec3(.23, .105, .072), vec3(.36, .17, .11), tile * .7 + mid * .3) * (.75 + .4 * fine); c = mix(c, vec3(.10, .12, .055), smoothstep(.55, .8, big) * smoothstep(.35, .7, mid) * .75); diffuseColor.rgb = c;
      } else if (k.g > k.r * 1.5 && k.g > k.b * 1.6) diffuseColor.rgb = mix(vec3(.030, .052, .018), vec3(.075, .098, .034), fine * .6 + mid * .4); // hera
      else if (k.b > k.r * 2.2 && k.b > k.g * 1.22) { // vidro
        gWin = 1.0; float lit = step(.35, oh(vec2(step(4.4, vOW.y - vOB.z) * 7.0) + floor(vOB.xy))); /* um andar inteiro aceso ou apagado */ diffuseColor.rgb = vec3(.022, .024, .026); gGlow = vec3(1.0, .46, .13) * lit * nightU * (.6 + .5 * mid) * .42;
      } else if (k.b > k.r * 2.2) { // veneziana: carvalho, vinho velho ou verde musgo, conforme a casa
        vec3 c = house < .4 ? vec3(.105, .066, .04) : house < .7 ? vec3(.115, .035, .03) : vec3(.045, .062, .038); diffuseColor.rgb = c * (.65 + .6 * on(vec2(q.x * 26.0, q.y * 1.4)));
      } else diffuseColor.rgb *= .62 + .55 * on(vec2(q.x * 14.0, q.y * 1.2)); // vigas: veio de madeira
    }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
}
// Qual versão do modelo desenhar, pela distância (0 = completa, 1 = leve, 2 = silhueta)
function applyLod(b, d) {
  const k = buildingLod(d / geo.k, b.lod, level);
  if (k === b.lod) return;
  b.lod = k; b.lods.forEach((o, i) => { o.visible = i === k; });
}

// Sintonia PBR Semi-Realista WoW/Diablo em qualquer malha .glb carregada
function tuneLoadedModel(root, targetHeight = 2.0, rotY = 0, scaleMul = 1, entry = null, isBuilding = false, useMaxDim = false) {
  const isWeapon = useMaxDim;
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

  const tintCol = entry?.tint ? new THREE.Color(entry.tint).multiplyScalar(entry.gain || 1) : null;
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
      if (orig.name === 'castle_body_pbr') castleSkin(m);
      if (orig.name === 'vertex_pbr') vertexPbr(m, isBuilding); // clone() não copia o onBeforeCompile
      if ('envMapIntensity' in m) m.envMapIntensity = isWeapon ? 2.2 : root.getObjectByProperty('isSkinnedMesh', true) ? 1.8 : 1.15; // personagem e arma refletem mais o céu: sem isso viram silhueta contra o sol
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

export const GLB_RETRY = [1500, 4000, 9000, 20000, 40000, 60000];
function fetchRawGlb(path) {
  if (rawGlbCache.has(path)) return rawGlbCache.get(path);
  // internet de celular falha e volta: tenta de novo com espera maior a cada vez, em vez de deixar o herói improvisado até reabrir o jogo
  const p = new Promise(resolve => {
    let n = 0; const go = () => getLoader().load('./' + path, resolve, undefined, err => {
      const gone = /\b40[34]\b/.test(err?.message || ''), wait = GLB_RETRY[n++]; if (!gone && wait) { setTimeout(go, wait); return; }
      console.warn('[assets3d]', path, err?.message || err); rawGlbCache.delete(path); resolve(null);
    }); go();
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

// velocidade natural da passada de cada modelo: quanto o pé apoiado anda para trás. Medida uma vez por animação
const strideCache = new Map(), _st = new THREE.Vector3();
function strides(root, actions) {
  const out = {}, feet = []; root.traverse(o => { if (o.isBone && /foot|paw|toe|hoof/i.test(o.name) && !/end/i.test(o.name)) feet.push(o); }); if (!feet.length) return {};
  for (const k of ['walk', 'run']) {
    const clip = actions[k]?.getClip(); if (!clip) continue; root.updateWorldMatrix(true, true); const scale = root.getWorldScale(_st).x; let v = strideCache.get(clip.uuid);
    if (v === undefined) {
      const m = new THREE.AnimationMixer(root), a = m.clipAction(clip), N = 24, tr = feet.map(() => []), keep = []; root.traverse(o => { if (o.isBone) keep.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
      a.play(); for (let i = 0; i <= N; i++) { a.time = clip.duration * i / N * .9999; m.update(0); root.updateMatrixWorld(true); feet.forEach((f, j) => { _st.setFromMatrixPosition(f.matrixWorld); root.worldToLocal(_st); tr[j].push([_st.y, _st.z]); }); }
      m.stopAllAction(); m.uncacheRoot(root); for (const [o, p, q, s] of keep) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
      const sp = []; for (const t of tr) { const ys = t.map(q => q[0]), lo = Math.min(...ys), hi = Math.max(...ys); for (let i = 1; i <= N; i++) if (t[i][0] < lo + (hi - lo) * .15 && t[i - 1][0] < lo + (hi - lo) * .15) sp.push(Math.abs(t[i][1] - t[i - 1][1]) / (clip.duration / N)); }
      sp.sort((a, b) => a - b); strideCache.set(clip.uuid, v = sp[sp.length >> 1] || 0);
    }
    const real = v * scale; if (real > .3 && real < 20) out[k] = real;
  }
  return out;
}
// Controlador de animações esqueléticas (AnimationMixer com crossfade suave)
export function createAnimController(root, clips = []) {
  if (!root || !clips.length) return null;
  const mixer = new THREE.AnimationMixer(root);
  const clipNames = clips.map(c => c.name);
  const actions = {};
  for (const act of ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'die', 'glide']) {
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
      const gait = ctrl.current && next !== ctrl.current && (ctrl.current === actions.walk || ctrl.current === actions.run) && (next === actions.walk || next === actions.run) ? ctrl.current.time / ctrl.current.getClip().duration : 0;
      next.timeScale = actionName === 'attack' ? 1.75 : 1.0;
      next.reset().fadeIn(fadeS).play(); if (gait) next.time = gait * next.getClip().duration; // de andar para correr sem trocar de pé
      if (ctrl.current && ctrl.current !== next) ctrl.current.fadeOut(fadeS);
      ctrl.current = next;
    },
    // anda na velocidade do chão: escolhe entre andar e correr e acerta o ritmo da passada
    move(speed, fadeS = .2) { const n = ctrl.stride ||= strides(root, actions), c = clipFor(speed, ctrl.gait, n); ctrl.gait = c.clip; ctrl.play(actions[c.clip] ? c.clip : actions.run && speed > .5 ? 'run' : actions.walk && speed > .5 ? 'walk' : 'idle', fadeS); if (c.clip !== 'idle' && ctrl.current) ctrl.current.timeScale = c.rate; },
    rate(v) { if (ctrl.current) ctrl.current.timeScale = v; },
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
export const heroAvatar = () => heroRef;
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
    containerGroup.__armRig?.dispose(); containerGroup.__armRig = null;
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

// Braços, arma e peças vestidas do herói: a pose vem de fx/armrig.js; aqui só se decide QUANDO remontar.
export function syncHeroGlbWeapons(avatarGroup, eq = {}) {
  const inst = avatarGroup?.__glbInstance;
  if (online.on && avatarGroup === heroRef && online.eq3d) eq = online.eq3d; // online, o herói veste o que o servidor diz
  if (!inst || !avatarGroup.__glbSockets) return;
  const style = avatarGroup === heroRef && !online.on ? heroArm().id : eq?.staff?.weaponStyle || 'staff'; // fora do online, um item achado trazia o tipo dele e o herói segurava uma arma e golpeava com outra
  let rig = avatarGroup.__armRig;
  if (!rig || rig.inst !== inst) { rig?.dispose(); rig = avatarGroup.__armRig = new ArmRig(avatarGroup, inst, style); }
  rig.style = style;
  // só remonta se algo visível mudou (a função é chamada a cada clique no inventário)
  const sig = JSON.stringify([style, ...['staff', 'armor', 'gloves', 'cloak', 'legs', 'boots'].map(k => { const i = eq?.[k]; return i ? [i.id, i.tier, i.rar, i.plus, i.color, i.plate, i.trim] : 0; }), !!eq?.noHelm]);
  if (rig.sig === sig) return;
  rig.sig = sig;
  equip(rig, async id => (await loadGlbAsset(id))?.template.clone(true), eq, avatarGroup.__glbAssetId === 'royal_guard');
}
// avança a animação de UM modelo (as prévias do lobby e da escolha de classe não passam pelo laço do jogo)
export function tickGlb(group, dt) { group?.__glbAnim?.mixer?.update(dt); group?.__armRig?.update(dt, group.__rigState || PREVIEW_STATE); }
const PREVIEW_STATE = { speed: 0 };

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

// As cores das árvores vêm de desenho animado: tronco laranja, folha verde-limão, copa vermelho vivo. Aqui elas perdem saturação e ganham
// o tom do reino: carvalho verde-oliva, pinho escuro e a retorcida em ferrugem de outono.
const WOOD = { Leaves_NormalTree: [[.95, 1.02, .56], .72], Leaves_Pine: [[.92, 1.16, .80], .66], Leaves_TwistedTree: [[1.75, 1.16, .52], .90], Bark_NormalTree: [[.86, .74, .62], .72], Bark_TwistedTree: [[.80, .74, .68], .72], Rocks: [[.92, .90, .86], .5] };
// Copa de árvore: vento, miolo mais escuro que a borda, folha que acende contra o sol e recorte suave (o alphaTest seco virava bloquinhos).
// A cor da borda e a do miolo vêm de aIn (0 = perto do tronco, 1 = ponta), calculado em crown().
function leafShade(sh, pine) {
  sh.uniforms.seaA = seaU.a; sh.uniforms.seaB = seaU.b; sh.uniforms.seaM = seaU.mix; sh.uniforms.seaS = seaU.snow;
  sh.uniforms.time = windU; sh.uniforms.leafSun = { value: sunDir };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float time; attribute float aIn; varying float vIn, vTree, vUp; varying vec3 vLeafW;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vIn = aIn;
      #ifdef USE_INSTANCING
        vec2 lw = instanceMatrix[3].xz;
      #else
        vec2 lw = modelMatrix[3].xz;
      #endif
      vTree = fract(sin(dot(floor(lw * .5), vec2(12.9898, 78.233))) * 43758.5453); vUp = normal.y;
      float lg = sin(time * 1.1 + lw.x * .07 + lw.y * .05) * .5 + .5;
      transformed.xz += vec2(sin(time * 1.7 + lw.x + position.y * .6), cos(time * 1.4 + lw.y + position.y * .5)) * .07 * lg * aIn;
      transformed.y += sin(time * 3.7 + position.x * 2.1 + position.z * 1.7) * .035 * aIn;`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      vLeafW = normalize(mvPosition.xyz);`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIn, vTree, vUp; varying vec3 vLeafW; uniform vec3 leafSun, seaA, seaB; uniform float seaM, seaS;')
    .replace('#include <alphatest_fragment>', `{ float la = clamp((diffuseColor.a - .3) / max(fwidth(diffuseColor.a), .0001) + .5, 0.0, 1.0); if (la < .5) discard; diffuseColor.a = 1.0; }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float lum = dot(diffuseColor.rgb, vec3(.30, .59, .11)); // estação: cada árvore escolhe entre os dois tons da semana; pinheiro só pega neve
        ${pine ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, lum * 2.1 * mix(seaA, seaB, smoothstep(.25, .75, vTree)), seaM);'}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .85, .92), seaS * smoothstep(${pine ? '.05, .55' : '.10, .75'}, vUp) * smoothstep(.45, .8, vIn) * .85); }`)
    .replace('#include <opaque_fragment>', `outgoingLight *= mix(.42, 1.12, smoothstep(.15, .95, vIn));
      { float back = pow(max(dot(vLeafW, normalize((viewMatrix * vec4(leafSun, 0.0)).xyz)), 0.0), 3.0); outgoingLight += diffuseColor.rgb * vec3(1.25, 1.15, .45) * back * vIn * .9 * max(leafSun.y, 0.0); }
      #include <opaque_fragment>`);
}
// Prepara a copa: normais apontando para fora do centro (a luz cai redonda, como numa árvore, e não placa por placa),
// a medida miolo→ponta e uma segunda camada girada e menor, que fecha os buracos.
const crownOne = (g, type) => crown(g, type, true);
function crown(g, type, one = false) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).multiplyScalar(.5), pine = type === 'pine';
  const prep = q => { const p = q.attributes.position, n = q.attributes.normal, a = new Float32Array(p.count), v = new THREE.Vector3(), o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const h = (v.y - b.min.y) / (s.y * 2); o.set(v.x - c.x, pine ? s.y * .35 : (v.y - c.y) * (s.x / s.y), v.z - c.z); const R = pine ? Math.hypot(v.x - c.x, v.z - c.z) / Math.max(.2, s.x * (1.08 - h)) : Math.hypot((v.x - c.x) / s.x, (v.y - c.y) / s.y, (v.z - c.z) / s.z); a[i] = Math.min(1, R * (.72 + .28 * h)); o.normalize(); n.setXYZ(i, o.x, o.y, o.z); } q.setAttribute('aIn', new THREE.BufferAttribute(a, 1)); return q; };
  const a = prep(g.clone()); if (one) return a; const inner = g.clone().translate(-c.x, pine ? 0 : -c.y, -c.z).rotateY(pine ? .63 : 1.9).scale(.86, pine ? .965 : .88, .86).translate(c.x, pine ? .12 : c.y, c.z);
  return mergeGeometries([a, prep(inner)]);
}
// Versão de longe: em vez da bolota lisa, uma parte das próprias folhas, aumentadas para cobrir a mesma área.
// ---------- copa sólida (celular, fora do raio de perto) ----------
// A forma sai da caixa da copa do modelo: uma bolota irregular (carvalho, retorcida) ou dois cones (pinheiro). 80 faces, sem recorte.
function solidCrownGeo(g, type) {
  g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).multiplyScalar(.5);
  if (type === 'pine') { const r = Math.max(s.x, s.z) * .92, a = new THREE.ConeGeometry(r, s.y * 1.35, 7, 1).translate(c.x, b.min.y + s.y * .68, c.z), t = new THREE.ConeGeometry(r * .6, s.y * 1.05, 7, 1).translate(c.x, b.max.y - s.y * .52, c.z); return mergeGeometries([a.toNonIndexed(), t.toNonIndexed()]); }
  const o = new THREE.IcosahedronGeometry(1, 1), p = o.attributes.position, n = o.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .8 + .28 * (Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453 % 1 + 1) % 1; n.setXYZ(i, v.x, v.y * .8 + .25, v.z); p.setXYZ(i, c.x + v.x * s.x * .9 * k, c.y + v.y * s.y * .88 * k, c.z + v.z * s.z * .9 * k); } // o mesmo ponto recebe sempre o mesmo calombo: sem fresta
  n.needsUpdate = true; o.normalizeNormals(); return o;
}
// A cor é a média dos pixels de folha da textura do modelo, e segue a estação e a neve com os mesmos números das copas de perto.
function leafTone(mat) {
  try { const img = mat.map?.image; if (!img) throw 0; const cv = document.createElement('canvas'); cv.width = cv.height = 24; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; k++; } if (!k) throw 0; return new THREE.Color().setRGB(r / k / 255, g / k / 255, b / k / 255, THREE.SRGBColorSpace).multiply(mat.color || new THREE.Color(1, 1, 1)); }
  catch { return (mat.color ? mat.color.clone() : new THREE.Color('#5a6a2e')); }
}
function solidCrownMat(leafMat, type) {
  const pine = type === 'pine', m = new THREE.MeshLambertMaterial({ color: leafTone(leafMat).multiplyScalar(.82) }); m.name = 'Solid_' + type;
  m.onBeforeCompile = sh => {
    sh.uniforms.seaA = seaU.a; sh.uniforms.seaB = seaU.b; sh.uniforms.seaM = seaU.mix; sh.uniforms.seaS = seaU.snow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTree, vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 lw = instanceMatrix[3].xz;
      #else
        vec2 lw = modelMatrix[3].xz;
      #endif
      vTree = fract(sin(dot(floor(lw * .5), vec2(12.9898, 78.233))) * 43758.5453); vUp = normal.y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTree, vUp; uniform vec3 seaA, seaB; uniform float seaM, seaS;').replace('#include <color_fragment>', `#include <color_fragment>
      { float lum = dot(diffuseColor.rgb, vec3(.30, .59, .11));
        ${pine ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, lum * 2.1 * mix(seaA, seaB, smoothstep(.25, .75, vTree)), seaM);'}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .85, .92), seaS * smoothstep(.15, .8, vUp) * .8); }`);
  };
  return m;
}
function farLeaves(g, keep, grow) {
  const p = g.attributes.position, n = p.count, id = new Int32Array(n).map((_, i) => i), at = new Map(), root = i => { while (id[i] !== i) i = id[i] = id[id[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`; if (at.has(k)) id[root(i)] = root(at.get(k)); else at.set(k, i); if (i % 3) id[root(i)] = root(i - i % 3); }
  const cards = new Map(); for (let i = 0; i < n; i++) { const r = root(i); if (!cards.has(r)) cards.set(r, []); cards.get(r).push(i); }
  const list = [...cards.values()]; if (list.length < keep * 2) return g; /* poucas peças grandes (pinheiro): já é leve */ const step = Math.max(1, Math.round(list.length / keep)), idx = [], centre = []; for (let k = 0; k < list.length; k += step) { const c = new THREE.Vector3(); for (const i of list[k]) c.add(new THREE.Vector3().fromBufferAttribute(p, i)); c.multiplyScalar(1 / list[k].length); for (const i of list[k]) { idx.push(i); centre.push(c); } }
  const o = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const z = a.itemSize, out = new Float32Array(idx.length * z); idx.forEach((i, j) => { for (let q = 0; q < z; q++) { let v = a.getComponent(i, q); if (k === 'position') { const c = centre[j].getComponent(q); v = c * (q === 1 ? 1 : .84) + (v - c) * grow; } out[j * z + q] = v; } }); o.setAttribute(k, new THREE.BufferAttribute(out, z)); }
  return o;
}
function sober(m) {
  const w = WOOD[m?.name]; if (!w || m.userData.sober) return m; m.userData.sober = 1; const f = v => v.toFixed(3);
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float g = dot(diffuseColor.rgb, vec3(.30, .59, .11)); diffuseColor.rgb = mix(diffuseColor.rgb, g * vec3(${w[0].map(f).join()}), ${f(w[1])}); }`); };
  const leaf = /^Leaves/.test(m.name);
  if (leaf) { const color = m.onBeforeCompile; m.side = THREE.DoubleSide; m.vertexColors = false; /* crown() não leva as cores por vértice */ m.onBeforeCompile = sh => { color(sh); leafShade(sh, m.name === 'Leaves_Pine'); }; }
  m.customProgramCacheKey = () => 'sobrio3_' + m.name; m.roughness = Math.max(m.roughness ?? 1, .85); m.needsUpdate = true; return m;
}
// Leva a geometria para o tamanho final. Os .glb são compactados: a posição vem em inteiros que só vão de -1 a 1. Aplicar a matriz
// direto neles cortava tudo em 1, e cada árvore de perto virava um cubo amassado. Por isso: primeiro número comum, depois a matriz.
export function bakeWorld(mesh) {
  const g = mesh.geometry.clone();
  for (const k of ['position', 'normal', 'tangent']) { const a = g.attributes[k]; if (!a || a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue; const n = a.itemSize, o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { o[i * n] = a.getX(i); o[i * n + 1] = a.getY(i); o[i * n + 2] = a.getZ(i); if (n > 3) o[i * n + 3] = a.getW(i); } g.setAttribute(k, new THREE.BufferAttribute(o, n)); }
  g.applyMatrix4(mesh.matrixWorld); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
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
      const g = bakeWorld(srcMesh);
      return { geo: g, mat: sober(srcMesh.material) };
    };
    const bark = bakeMesh(meshes[0]);
    const leaf = meshes[1] ? bakeMesh(meshes[1]) : null; const single = leaf?.geo.index ? leaf.geo.toNonIndexed() : leaf?.geo; if (leaf) leaf.geo = crown(leaf.geo, type);

    if (tm.hiT) { tm.hiT.geometry = bark.geo; tm.hiT.material = bark.mat; }
    if (leaf) {
      if (tm.hiL) { tm.hiL.geometry = leaf.geo; tm.hiL.material = leaf.mat; }
      if (tm.loL && level > 0) { tm.loL.geometry = farLeaves(crownOne(single, type), 34, 2.7); tm.loL.material = leaf.mat; tm.loT.material = bark.mat; }
      if (MOBILE && level > 0) addSolidCrown(type, solidCrownGeo(single, type), solidCrownMat(leaf.mat, type));
      if (MOBILE) for (const im of [tm.hiL, tm.loL]) if (im) im.receiveShadow = false; // no celular a copa não recebe sombra (continua fazendo): cada pixel de folha consultava o mapa de sombra, e folha se empilha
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
      const g = bakeWorld(firstMesh);
      KINDS[k].meshes[0].geometry = g;
      KINDS[k].meshes[0].material = sober(firstMesh.material);
      KINDS[k].parts = [{ geo: g, mat: firstMesh.material }];
      for (let i = 1; i < KINDS[k].meshes.length; i++) KINDS[k].meshes[i].visible = false;
    }
  }
}

export async function initAssets3D() {
  applyBiomePbrMood('valdoria');
  try {
    // a lista de modelos vem dentro do próprio jogo (tools/build.mjs): antes era um download à parte e, se ele falhasse, sumiam TODOS os modelos
    // eslint-disable-next-line no-undef
    const raw = typeof __MANIFEST__ !== 'undefined' ? __MANIFEST__ : await (await fetch('./assets/manifest.json', { cache: 'no-cache' })).json();
    assetsState.manifest = sanitizeManifest(raw); applyExternalBiomeTextures(assetsState.manifest.textures);
  } catch { /* sem a lista: segue com os modelos improvisados */ }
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

const _look = new THREE.Vector3(); let mixTick = 0, mixSlot = 0; const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export const mixStats = () => { let n = 0; for (const c of activeMixers) if (!c.acc) n++; return [n, activeMixers.size]; }; // quantos esqueletos foram recalculados neste quadro, de quantos
const mixHooks = []; // roda entre a animação dos bichos e a pose do herói: é onde o cavaleiro é posto na sela
export function afterMixers(f) { mixHooks.push(f); }
export function updateAssets3D(dt) {
  if (!(dt > 0)) return;
  if (activeMixers.size) {
    camera.getWorldDirection(_look); const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; mixTick++;
    for (const ctrl of activeMixers) {
      if (!ctrl.root.parent) { activeMixers.delete(ctrl); continue; }
      // animar esqueleto é a conta mais cara do quadro. Perto e à vista: todo quadro. Longe: quadro sim, quadro não. Fora da visão ou escondido: 1 a cada 4.
      // O tempo que passou é acumulado e entregue inteiro, então o passo do boneco continua certo; só a pose é recalculada menos vezes.
      const e = ctrl.root.matrixWorld.elements, dx = e[12] - cx, dy = e[13] - cy, dz = e[14] - cz, d2 = dx * dx + dy * dy + dz * dz; ctrl.acc = Math.min(.5, (ctrl.acc || 0) + dt);
      const every = d2 < 196 ? 1 : !shown(ctrl.root) || dx * _look.x + dy * _look.y + dz * _look.z < .34 * Math.sqrt(d2) ? 4 : d2 > 8100 ? 3 : d2 > 2025 ? 2 : 1;
      if (every > 1 && (mixTick + (ctrl.slot ??= mixSlot++)) % every) continue;
      ctrl.mixer.update(ctrl.acc); ctrl.acc = 0;
    }
  }
  for (const f of mixHooks) f(dt);
  const rig = heroRef?.__armRig;
  if (rig && heroRef.visible) {
    rig.update(dt, heroRef.__rigState || PREVIEW_STATE);
    const m = heroRef.__rigState?.move, u = heroRef.__rigState?.u || 0, hot = rig.def ? rig.cut : !!m && u > .12 && u < .84;
    if (rig.items.some(i => i.kind === 'sword')) { feedTrail(0, rig.base, rig.tip, hot, classState.trailColor); if (rig.tip2) feedTrail(1, rig.base2, rig.tip2, hot && rig.style === 'dual_sword', classState.trailColor); }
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
      <h2 style="margin:0">📦 Estúdio de modelos 3D</h2>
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
