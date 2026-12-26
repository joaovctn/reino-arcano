// LOD das construções (item 18): casas, torres e muros longe viram caixas simples.
// @imports-begin
import * as THREE from 'three';
import { M, prism } from '../core/materials.js';
import { camera, scene } from '../core/engine.js';
import { settings } from '../core/settings.js';
import { S } from '../state.js';
import { batches } from './things.js';
// @imports-end
//
// As construções já são juntadas em "lotes" de 120×120 m (things.js batches): um desenho por material
// por lote. Aqui, a cada meio segundo, cada lote LONGE (centro a mais de 330 m) esconde as malhas
// detalhadas e as construções dele aparecem como 1 caixa (corpo) + 1 prisma (telhado), desenhadas
// todas juntas em 2 InstancedMesh (2 desenhos para o mapa inteiro). Perto, volta o modelo completo.
// A cor da caixa vem do material principal (pedra, madeira, palha...), para a silhueta combinar.
// Não mexe nas construções em si (destruição, física): só no que é desenhado.
// Para desligar: settings.lod = false.

const LOD_D = 330, MAXI = 1500;
const L = { body: null, roof: null, t: 0, cx: 1e9, cz: 0 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), UPV = new THREE.Vector3(0, 1, 0);
function init() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1c2026 }); // um pouco de luz do céu: a face na sombra virava um retângulo preto no horizonte
  L.body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat, MAXI);
  // telhado: o mesmo prisma das casas (materials.js), com base 1×1 e altura 1 — a escala de cada instância ajusta
  L.roof = new THREE.InstancedMesh(prism(1, 1, 1), mat.clone(), MAXI);
  for (const im of [L.body, L.roof]) { im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; scene.add(im); im.setColorAt(0, _c.set(0xffffff)); }
}
const bodyColor = t => { const m = t.mats?.[0]; return m === M.stone ? 0x7b7871 : m === M.wood || m === M.barn ? 0x5c4030 : 0x9f9683; };
const roofOf = t => t.mats?.includes(M.roof) ? 0x6b3a2e : t.mats?.includes(M.thatch) ? 0x7d6a48 : null;
export function updateLod(dt) {
  if (settings.lod === false || S.ar) { if (L.body) { L.body.count = L.roof.count = 0; for (const b of batches.values()) for (const m of b.meshes) m.visible = true; } return; }
  if ((L.t -= dt) > 0) return; L.t = .5;
  if (!L.body) init();
  let nb = 0, nr = 0;
  const px = camera.position.x, pz = camera.position.z;
  for (const b of batches.values()) {
    const far = Math.hypot(b.x - px, b.z - pz) > LOD_D;
    for (const m of b.meshes) m.visible = !far;
    if (!far) continue;
    for (const t of b.things) {
      if (t.dead || t.loose || nb >= MAXI) continue;
      if ((t.height || 0) > 30 && Math.hypot(t.pos.x - px, t.pos.z - pz) < 430) continue; // fortaleza: o modelo bom aparece até 420 m, a caixa ficava por cima dele
      const hw = t.box ? t.box.hw : (t.radius || 2), hd = t.box ? t.box.hd : (t.radius || 2), H = t.height || 4, roof = roofOf(t);
      const wallH = roof ? H * .62 : H;
      _q.setFromAxisAngle(UPV, t.rot || 0);
      _m.compose(_p.set(t.pos.x, t.pos.y, t.pos.z), _q, _s.set(hw * 2, wallH, hd * 2)); L.body.setMatrixAt(nb, _m); L.body.setColorAt(nb++, _c.set(bodyColor(t)));
      if (roof && nr < MAXI) { _m.compose(_p.set(t.pos.x, t.pos.y + wallH, t.pos.z), _q, _s.set(hw * 2.1, H - wallH, hd * 2.1)); L.roof.setMatrixAt(nr, _m); L.roof.setColorAt(nr++, _c.set(roof)); }
    }
  }
  L.body.count = nb; L.roof.count = nr;
  for (const im of [L.body, L.roof]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
}
