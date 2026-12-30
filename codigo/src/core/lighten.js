// Menos trabalho para a placa de vídeo e para o processador, com a MESMA imagem: tudo aqui só deixa de fazer o que não aparece.
// @imports-begin
import * as THREE from 'three';
// @imports-end

// ---------- 1) luz apagada não custa nada ----------
// Há 8 luzes de magia, tocha e clarão sempre na cena (mudar o número delas recompila tudo e trava). Quase sempre 7 estão com força zero,
// mas a conta completa de brilho era feita para cada uma, em cada pixel. Força zero = resultado zero: pula a conta.
const CH = THREE.ShaderChunk, CALL = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{ const s = CH.lights_fragment_begin, a = s.indexOf('getPointLightInfo( pointLight'), b = s.indexOf(CALL, a); if (a > 0 && b > a) CH.lights_fragment_begin = s.slice(0, b) + 'if ( directLight.visible ) { ' + CALL + ' }' + s.slice(b + CALL.length);
  else console.warn('[leve] o three.js mudou: luzes sem atalho'); }
CH.lights_pars_begin = CH.lights_pars_begin.replace('vec3 lVector = pointLight.position - geometryPosition;', 'if ( pointLight.color == vec3( 0.0 ) ) { light.direction = vec3( 0.0, 1.0, 0.0 ); light.color = vec3( 0.0 ); light.visible = false; return; }\n\t\tvec3 lVector = pointLight.position - geometryPosition;');

// ---------- 2) quem não se mexeu não refaz a conta de posição ----------
// O three.js recalculava a matriz de quase 5 mil objetos por quadro, casas e cercas inclusive.
const O3 = THREE.Object3D.prototype, add0 = O3.add;
O3.add = function (...a) { for (const o of a) if (o) { o.__at = null; if (watch && fresh.length < 4000) fresh.push(o); } return add0.apply(this, a); }; // mudou de pai: refaz
O3.updateMatrixWorld = function (force) {
  if (this.matrixAutoUpdate) {
    const p = this.position, q = this.quaternion, s = this.scale, c = this.__at;
    if (!c) { this.__at = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z]; this.updateMatrix(); }
    else if (c[0] !== p.x || c[1] !== p.y || c[2] !== p.z || c[3] !== q.x || c[4] !== q.y || c[5] !== q.z || c[6] !== q.w || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z) { c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q.x; c[4] = q.y; c[5] = q.z; c[6] = q.w; c[7] = s.x; c[8] = s.y; c[9] = s.z; this.updateMatrix(); }
  }
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
    this.matrixWorldNeedsUpdate = false; force = true;
  }
  const k = this.children; for (let i = 0, l = k.length; i < l; i++) { const o = k[i]; if (o.matrixWorldAutoUpdate === true || force === true) o.updateMatrixWorld(force); }
};

// ---------- 3) árvore, arbusto e pedra atrás de você não são desenhados ----------
// Uma malha instanciada é tudo ou nada: com um arbusto na tela, os 460 do mapa inteiro iam para a placa, na imagem e na sombra.
// Aqui cada conjunto ganha duas listas curtas, a do que a câmera vê e a do que faz sombra na área com sombra. O conjunto original não muda:
// ele só é trocado pelo curto durante o desenho e volta logo depois.
const sets = [], _c = new THREE.Vector3(), _pv = new THREE.Matrix4(), fCam = new THREE.Frustum(), camKey = new Float64Array(17); let camSame = false;
export const cullStats = { all: 0, seen: 0, shade: 0 };
/** Entrega um InstancedMesh parado para o corte. tiny: também some o que ficaria menor que um pixel. */
export function cullInstances(im, tiny = false) { im.userData.cull = true; sets.push({ im, tiny, ver: -1, cver: -1, geo: null, cnt: -1, n: 0, sn: 0, ball: null, view: null, col: null, sh: null }); return im; }
function balls(s) { // esfera de cada instância, só quando o conjunto muda
  const { im } = s, g = im.geometry, m = im.instanceMatrix.array, n = im.count; if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere, cx = b.center.x, cy = b.center.y, cz = b.center.z;
  if (!s.ball || s.ball.length < n * 4) s.ball = new Float32Array(im.instanceMatrix.count * 4); const B = s.ball;
  for (let i = 0; i < n; i++) { const o = i * 16, k = i * 4; B[k] = m[o] * cx + m[o + 4] * cy + m[o + 8] * cz + m[o + 12]; B[k + 1] = m[o + 1] * cx + m[o + 5] * cy + m[o + 9] * cz + m[o + 13]; B[k + 2] = m[o + 2] * cx + m[o + 6] * cy + m[o + 10] * cz + m[o + 14];
    const sx = m[o] * m[o] + m[o + 1] * m[o + 1] + m[o + 2] * m[o + 2], sy = m[o + 4] * m[o + 4] + m[o + 5] * m[o + 5] + m[o + 6] * m[o + 6], sz = m[o + 8] * m[o + 8] + m[o + 9] * m[o + 9] + m[o + 10] * m[o + 10], q = Math.sqrt(Math.max(sx, sy, sz)); B[k + 3] = q > 0 ? b.radius * q + .6 : 0; } // .6 m de folga: o vento balança a copa
}
const planes = new Float64Array(24), setPlanes = f => { for (let i = 0; i < 6; i++) { const p = f.planes[i]; planes[i * 4] = p.normal.x; planes[i * 4 + 1] = p.normal.y; planes[i * 4 + 2] = p.normal.z; planes[i * 4 + 3] = p.constant; } };
const cnt = new Int32Array(6);
function pickIn(s, out, outC, tinyAt, ring = null, near = null) { // ring: { x, z, r, far } — só o que está dentro (ou só o que está fora) do círculo
  const { im, ball: B } = s, m = im.instanceMatrix.array, C = im.instanceColor?.array, to = out.array, toC = outC?.array; let n = 0;
  let ord = null, band = null; if (near) { const N = im.instanceMatrix.count; if (!s.ord || s.ord.length < N) { s.ord = new Int32Array(N); s.band = new Uint8Array(N); } ord = s.ord; band = s.band; cnt.fill(0); }
  outer: for (let i = 0, N = im.count; i < N; i++) {
    const k = i * 4, x = B[k], y = B[k + 1], z = B[k + 2], r = B[k + 3]; if (r === 0) continue; for (let p = 0; p < 24; p += 4) if (planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -r) continue outer;
    if (ring) { const dx = x - ring.x, dz = z - ring.z; if ((dx * dx + dz * dz > ring.r * ring.r) !== ring.far) continue; }
    if (tinyAt) { const dx = x - tinyAt.x, dy = y - tinyAt.y, dz = z - tinyAt.z; if (r * r < (dx * dx + dy * dy + dz * dz) * 2.2e-6) continue; }
    if (near) { const dx = x - near.x, dy = y - near.y, dz = z - near.z, d2 = dx * dx + dy * dy + dz * dz, k = d2 < 144 ? 0 : d2 < 625 ? 1 : d2 < 2025 ? 2 : d2 < 6400 ? 3 : d2 < 19600 ? 4 : 5; ord[n] = i; band[n] = k; cnt[k]++; n++; continue; }
    const a = i * 16, b = n * 16; for (let j = 0; j < 16; j++) to[b + j] = m[a + j]; if (toC && C) { toC[n * 3] = C[i * 3]; toC[n * 3 + 1] = C[i * 3 + 1]; toC[n * 3 + 2] = C[i * 3 + 2]; } n++;
  }
  // Do mais perto para o mais longe, em 6 faixas (12, 25, 45, 80 e 140 m). A placa descarta sem calcular o ponto que já tem algo na frente; com as
  // copas em ordem qualquer, ela pintava a folha do fundo e depois a da frente por cima. Medido num Adreno 642L: árvores, mato e pedras eram
  // metade do tempo do quadro, e o custo subia junto com a resolução (sinal de ponto pintado várias vezes).
  if (near) { let at = 0; for (let k = 0; k < 6; k++) { const c = cnt[k]; cnt[k] = at; at += c; }
    for (let q = 0; q < n; q++) { const i = ord[q], w = cnt[band[q]]++, a = i * 16, b = w * 16; for (let j = 0; j < 16; j++) to[b + j] = m[a + j]; if (toC && C) { toC[w * 3] = C[i * 3]; toC[w * 3 + 1] = C[i * 3 + 1]; toC[w * 3 + 2] = C[i * 3 + 2]; } } }
  for (const [at, w] of [[out, 16], [outC, 3]]) if (at) { at.clearUpdateRanges(); if (n) { at.addUpdateRange(0, n * w); at.needsUpdate = true; } } return n;
}
const twin = (parent, geo, mat, N) => { const h = new THREE.InstancedMesh(geo, mat, 1); h.instanceMatrix = dyn(N, 16); h.frustumCulled = false; h.castShadow = true; h.userData.shadowOnly = true; let k = 0; h.onBeforeRender = () => { k = h.count; h.count = 0; }; h.onAfterRender = () => { h.count = k; }; h.count = 0; parent.add(h); return h; };
const LOWR = 36; // depois disto (m), a árvore faz sombra com o modelo leve: na sombra a copa é a mesma mancha
const dyn = (n, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * w), w); a.setUsage(THREE.DynamicDrawUsage); return a; };
/** Antes do desenho. shade: a luz do sol, se a sombra vai ser refeita neste quadro. Devolve a função que desfaz a troca. */
export function cullBegin(camera, shade) {
  camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; camSame = camKey[16] === camera.projectionMatrix.elements[0]; for (let i = 0; i < 16; i++) if (Math.abs(camKey[i] - e[i]) > 1e-5) { camSame = false; break; } if (!camSame) { camKey.set(e); camKey[16] = camera.projectionMatrix.elements[0]; }
  fCam.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); setPlanes(fCam); const back = []; cullStats.all = cullStats.seen = 0; _c.setFromMatrixPosition(camera.matrixWorld);
  for (const s of sets) {
    const { im } = s; let changed = false; if (!im.parent) continue; if (s.geo !== im.geometry || s.ver !== im.instanceMatrix.version || s.cver !== (im.instanceColor?.version ?? -1) || s.cnt !== im.count) { s.geo = im.geometry; s.ver = im.instanceMatrix.version; s.cver = im.instanceColor?.version ?? -1; s.cnt = im.count; balls(s); changed = true; }
    s.fresh = changed || s.fresh; if (!im.visible || !im.count) { if (s.sh) s.sh.count = 0; if (s.lo) s.lo.count = 0; continue; }
    const N = im.instanceMatrix.count; s.view ||= dyn(N, 16); if (im.instanceColor) s.col ||= dyn(N, 3); if (changed || !camSame || s.n < 0) s.n = pickIn(s, s.view, im.instanceColor ? s.col : null, s.tiny ? _c : null, null, _c); cullStats.all += im.count; cullStats.seen += s.n;
    const old = [im, im.instanceMatrix, im.instanceColor, im.count, im.castShadow]; back.push(old); im.instanceMatrix = s.view; if (im.instanceColor) im.instanceColor = s.col; im.count = s.n;
    if (im.castShadow) { // quem faz sombra é uma malha irmã, que na imagem não desenha nada
      s.sh ||= twin(im.parent, im.geometry, im.material, N); const lo = im.userData.lowShadow; if (lo) { s.lo ||= twin(im.parent, lo.geometry, lo.material, N); s.lo.geometry = lo.geometry; s.lo.material = lo.material; s.lo.visible = true; }
      s.sh.geometry = im.geometry; s.sh.material = im.material; s.sh.visible = true; im.castShadow = false;
    } else if (s.sh) { s.sh.visible = false; if (s.lo) s.lo.visible = false; }
  }
  if (shade) {
    shade.updateMatrixWorld(); shade.target.updateMatrixWorld(); shade.shadow.updateMatrices(shade); setPlanes(shade.shadow.getFrustum()); cullStats.shade = 0;
    for (let i = 0; i < back.length; i++) { const im = back[i][0], s = sets.find(x => x.im === im); if (!s.sh?.visible) continue; const keep = im.instanceMatrix, c = im.count; im.instanceMatrix = back[i][1]; im.count = back[i][3]; const ring = s.lo && { x: shade.target.position.x, z: shade.target.position.z, r: LOWR, far: false }; s.sh.count = pickIn(s, s.sh.instanceMatrix, null, null, ring); if (s.lo) { ring.far = true; s.lo.count = pickIn(s, s.lo.instanceMatrix, null, null, ring); cullStats.shade += s.lo.count; } im.instanceMatrix = keep; im.count = c; cullStats.shade += s.sh.count; }
  }
  return () => { for (const [im, m, c, n, sh] of back) { im.instanceMatrix = m; im.instanceColor = c; im.count = n; im.castShadow = sh; } };
}

// ---------- 4) o que está perto é pintado primeiro ----------
// O three.js agrupava por material: pintava a casa do fundo e depois a da frente por cima. Do mais perto para o mais longe, o que fica tapado nem é calculado.
// Dentro da mesma faixa de distância continua por material, para não trocar de programa à toa. O chão vai no fim: quase sempre está atrás de tudo.
const far = z => { const k = 1 - z; return k > 1e-6 ? Math.max(0, Math.floor(Math.log2(.5 / k))) : 20; };
export const nearFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.object.userData.floor ? 1 : 0) - (b.object.userData.floor ? 1 : 0) || far(a.z) - far(b.z) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;

// ---------- 5) material novo não trava o jogo ----------
// A placa precisa "montar o programa" de um material na primeira vez. Num notebook com Windows isso pode levar um segundo inteiro, com a tela parada.
// Aqui o objeto continua com o material de antes até o novo ficar pronto, montado em segundo plano.
let R = null, camW = null, sceneW = null, rtW = null; export const setWarmer = (r, c, s, rt) => { R = r; camW = c; sceneW = s; rtW = rt; };
// O programa muda conforme o destino do desenho (tela ou imagem intermediária). Montar olhando para a tela, como se fazia, criava uma versão que nunca era usada.
const onTarget = fn => { const old = R.getRenderTarget(); if (rtW) R.setRenderTarget(rtW); try { return fn(); } finally { R.setRenderTarget(old); } };
export const warm = (obj, scene = sceneW, cam = camW) => onTarget(() => R.compileAsync ? R.compileAsync(obj, cam, scene) : Promise.resolve(R.compile(obj, cam, scene)));
export function swapWhenReady(mesh, mat) {
  const old = mesh.material; mesh.__next = mat; if (!R?.compileAsync || !old || !mesh.parent) { mesh.material = mat; return; }
  mesh.material = mat; let p; try { p = warm(mesh); } catch { return; } mesh.material = old;
  const done = () => { if (mesh.__next === mat) { mesh.material = mat; mesh.__next = null; } }; p.then(done, done);
}
// Monstro, peça ou efeito que entra na cena no meio do jogo: se o programa dele ainda não existe, ele espera fora da tela (alguns décimos) em vez de parar tudo.
const seen = new WeakSet(), fresh = [], wait = []; let watch = false; export const warmStats = { made: 0, held: 0 }; export const watchNew = on => { watch = on; fresh.length = 0; };
const copy0 = O3.copy; O3.copy = function (src, deep) { copy0.call(this, src, deep); if (src.__mask !== undefined) this.layers.mask = src.__mask; return this; }; // copiar um objeto que está esperando não pode copiar o "escondido"
const ready = m => { const p = R.properties.get(m).currentProgram; return !p || p.isReady(); };
export function admit(now) {
  for (let i = wait.length - 1; i >= 0; i--) { const w = wait[i]; if (now - w.at > 2500 || w.mats.every(ready)) { w.o.layers.mask = w.mask; w.o.__mask = undefined; wait.splice(i, 1); } }
  if (!fresh.length || !R?.compileAsync) return; const list = [];
  for (const root of fresh.splice(0)) { let p = root; while (p.parent) p = p.parent; if (p !== sceneW) continue; root.traverse(o => { if (!o.material || o.userData.shadowOnly) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.every(m => seen.has(m))) return; ms.forEach(m => seen.add(m)); list.push([o, ms]); }); }
  if (!list.length) return; const n0 = R.info.programs.length, fake = { traverse: f => { for (const [o] of list) f(o); }, traverseVisible() {} };
  try { onTarget(() => R.compile(fake, camW, sceneW)); } catch (e) { console.warn('[leve] aquecer', e); return; } warmStats.made += R.info.programs.length - n0;
  for (const [o, mats] of list) if (o.layers.mask && !mats.every(ready)) { wait.push({ o, mats, mask: o.layers.mask, at: now }); o.__mask = o.layers.mask; o.layers.mask = 0; warmStats.held++; }
}
