// Gera as construções otimizadas: junta as ~11 peças de cada casa numa malha só (1 chamada de desenho) e cria
// duas versões leves para longe. Os modelos originais ficam em assets-src/buildings (não vão para o site).
// Uso (só quando trocar um modelo): npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer && node tools/buildlods.mjs
//
// As casas não têm textura, só cor. A cor final de cada peça (cor do material × cor do vértice) vai para COLOR_0.rgb,
// e a rugosidade para COLOR_0.a — o jogo lê isso em core/assets3d.js (vertexPbr). Assim o visual não muda.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(process.env.LOD_MODULES ? path.join(process.env.LOD_MODULES, 'x.js') : import.meta.url), imp = m => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO, Document } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await imp('meshoptimizer'), { quantize, reorder } = await imp('@gltf-transform/functions');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const SRC = 'assets-src/buildings', OUT = 'public/assets/buildings', LODS = [[1, 0], [.16, .02], [.035, .08]]; // [fração de triângulos, erro máximo]
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.glb'))) {
  const src = await io.read(path.join(SRC, f)), pos = [], nor = [], col = [], idx = [];
  for (const node of src.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix(), sx = Math.hypot(m[0], m[1], m[2]) || 1, sy = Math.hypot(m[4], m[5], m[6]) || 1, sz = Math.hypot(m[8], m[9], m[10]) || 1;
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), C = p.getAttribute('COLOR_0'), I = p.getIndices(), mat = p.getMaterial(), bc = mat.getBaseColorFactor(), rough = mat.getRoughnessFactor(), base = pos.length / 3, v = [], n = [], c = [];
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, v); N.getElement(i, n); C ? C.getElement(i, c) : (c[0] = c[1] = c[2] = 1);
        pos.push(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]);
        const a = n[0] / sx, b = n[1] / sy, d = n[2] / sz, x = m[0] / sx * a + m[4] / sy * b + m[8] / sz * d, y = m[1] / sx * a + m[5] / sy * b + m[9] / sz * d, z = m[2] / sx * a + m[6] / sy * b + m[10] / sz * d, l = Math.hypot(x, y, z) || 1;
        nor.push(x / l, y / l, z / l); col.push(c[0] * bc[0], c[1] * bc[1], c[2] * bc[2], rough);
      }
      for (let i = 0; i < (I ? I.getCount() : P.getCount()); i++) idx.push(base + (I ? I.getScalar(i) : i));
    }
  }
  const fp = new Float32Array(pos), full = new Uint32Array(idx), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), report = [];
  const mat = doc.createMaterial('vertex_pbr').setDoubleSided(true).setRoughnessFactor(1).setMetallicFactor(0);
  // peso das normais e da cor: telhado não vira parede quando os triângulos se juntam
  const attr = new Float32Array(fp.length / 3 * 6); for (let i = 0; i < fp.length / 3; i++) { attr.set(nor.slice(i * 3, i * 3 + 3), i * 6); attr.set(col.slice(i * 4, i * 4 + 3), i * 6 + 3); }
  LODS.forEach(([ratio, err], k) => {
    let ix = full;
    if (k) {
      const target = Math.floor(full.length * ratio / 3) * 3;
      [ix] = MeshoptSimplifier.simplifyWithAttributes(full, fp, 3, attr, 6, [.4, .4, .4, .8, .8, .8], null, target, err, ['Prune']);
      if (ix.length > target * 1.25) [ix] = MeshoptSimplifier.simplifySloppy(full, fp, 3, null, target, err * 2.5);
    }
    const map = new Map(), oi = new Uint32Array(ix.length), order = [];
    ix.forEach((v, i) => { let j = map.get(v); if (j === undefined) { map.set(v, j = order.length); order.push(v); } oi[i] = j; });
    const pick = (a, n) => { const o = new Float32Array(order.length * n); order.forEach((v, i) => { for (let q = 0; q < n; q++) o[i * n + q] = a[v * n + q]; }); return o; };
    const acc = (a, t) => doc.createAccessor().setArray(a).setType(t).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc(oi, 'SCALAR')).setAttribute('POSITION', acc(pick(fp, 3), 'VEC3')).setAttribute('NORMAL', acc(pick(nor, 3), 'VEC3')).setAttribute('COLOR_0', acc(pick(col, 4), 'VEC4'));
    scene.addChild(doc.createNode('LOD' + k).setMesh(doc.createMesh('LOD' + k).addPrimitive(prim)));
    report.push(ix.length / 3);
  });
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8, quantizationVolume: 'scene' }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path.join(OUT, f), doc);
  console.log(f, 'triângulos por versão:', report.join(' / '), '·', Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' KB');
}
