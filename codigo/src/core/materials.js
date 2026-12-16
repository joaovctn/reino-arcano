// Materiais, geometrias com UV em metros e o "Kit" que junta peças
// @imports-begin
import * as THREE from 'three';
import { TEX } from './textures.js';
import { V } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightToNormalRGB } from '../fx/graphics30calc.js';
// @imports-end
// @exported
export const std = o => new THREE.MeshStandardMaterial(o);
export const windU = { value: 0 };
export const M = {
  stone: std({ map: TEX.stone, bumpMap: TEX.stone, bumpScale: 2, roughness: .92 }),
  timber: std({ map: TEX.timber, roughness: .88 }),
  plaster: std({ map: TEX.plaster, color: '#cbc0ac', roughness: .92 }),
  roof: std({ map: TEX.roof, color: '#9c4232', bumpMap: TEX.roof, bumpScale: 2, roughness: .78 }),
  slate: std({ map: TEX.slate, bumpMap: TEX.slate, bumpScale: 2, roughness: .6 }),
  thatch: std({ map: TEX.thatch, bumpMap: TEX.thatch, bumpScale: 3, roughness: 1 }),
  wood: std({ map: TEX.wood, roughness: .85 }),
  barn: std({ map: TEX.wood, color: '#c2553f', roughness: .85 }),
  dark: std({ color: '#141418', roughness: 1 }),
  glass: std({ color: '#16202c', roughness: .05, metalness: .85 }),
  lit: std({ color: '#3a2a18', emissive: '#ffb35c', emissiveIntensity: .55, roughness: .3 }),
  flag: std({ map: TEX.flag, roughness: .8, side: THREE.DoubleSide }),
  sail: std({ map: TEX.plaster, roughness: 1, side: THREE.DoubleSide }),
  awningR: std({ map: TEX.awningR, roughness: .9, side: THREE.DoubleSide }),
  awningB: std({ map: TEX.awningB, roughness: .9, side: THREE.DoubleSide }),
  bark: std({ map: TEX.bark, bumpMap: TEX.bark, bumpScale: 3, roughness: 1 }),
  birchBark: std({ map: TEX.birch, roughness: .9 }),
  leaves: std({ map: TEX.leaves, roughness: .85 }),
  pine: std({ map: TEX.pine, roughness: .9 }),
  rock: std({ map: TEX.rock, bumpMap: TEX.rock, bumpScale: 3, roughness: .95 }),
  moundGrass: std({ color: '#3b5428', roughness: .95, map: TEX.ground }), // grama natural adulta
  moundDirt: std({ color: '#4f3c28', roughness: 1 }), // terra úmida da base do morro
  gold: std({ color: '#c89b3c', metalness: .95, roughness: .28 }),
  lantern: std({ color: '#3a2a10', emissive: '#ffb347', emissiveIntensity: 1.3 }),
  armor: std({ color: '#2e3440', metalness: .9, roughness: .28 }),
  steel: std({ color: '#cfd6e0', metalness: 1, roughness: .2 }),
  tabard: std({ color: '#6b121c', roughness: .85 }),
  eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 1.2, .4) }),
  golem: std({ map: TEX.rock, color: '#8f867c', emissive: new THREE.Color(2.4, .7, .15), emissiveMap: TEX.lava, roughness: .95 }),
  cloak: std({ color: '#1d1430', roughness: .6, transparent: true, opacity: .85, side: THREE.DoubleSide }),
  core: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.2, 6) }),
  wool: std({ map: TEX.wool, roughness: 1 }),
  hide: std({ color: '#2a2420', roughness: .9 })
};
M.timberCream = M.timber.clone(); M.timberCream.color.set('#d8c8ab');
M.timberOchre = M.timber.clone(); M.timberOchre.color.set('#b89262');
// #7 Normal Maps procedurais (relevo real reagindo à direção do sol nas pedras, madeira, casca e telhados)
function normalFromTex(tex, strength = 2.0) {
  const img = tex?.image;
  if (!img || typeof document === 'undefined' || !img.width || !img.height) return null;
  const w = Math.min(128, img.width), h = Math.min(128, img.height);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), d = out.data;
  const lum = (x, y) => { const i = (((y + h) % h) * w + ((x + w) % w)) * 4; return (src[i] * .3 + src[i + 1] * .59 + src[i + 2] * .11) / 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gr, b] = heightToNormalRGB(lum(x - 1, y), lum(x + 1, y), lum(x, y - 1), lum(x, y + 1), strength);
    const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gr; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const nt = new THREE.CanvasTexture(c); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
  if (tex.repeat) nt.repeat.copy(tex.repeat);
  return nt;
}
for (const [k, s] of [['stone', 2.8], ['bark', 3.0], ['rock', 2.9], ['roof', 2.4], ['slate', 2.2], ['wood', 2.1], ['timber', 2.1], ['plaster', 1.4]]) {
  const nm = normalFromTex(TEX[k], s);
  if (nm && M[k]) { M[k].normalMap = nm; M[k].normalScale = new THREE.Vector2(1.15, 1.15); }
}
// bandeiras balançando: o vértice é deslocado na placa de vídeo conforme o tempo
M.flag.onBeforeCompile = sh => {
  sh.uniforms.time = windU;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += sin(time * 5.0 + uv.x * 7.0) * 0.28 * uv.x;
      transformed.y += sin(time * 3.0 + uv.x * 5.0) * 0.06 * uv.x;`);
};

export function scaleUV(g, su, sv = su) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
export function boxGeo(w, h, d, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
export const cyl = (rt, rb, h, seg = 16, tile = 4) => scaleUV(new THREE.CylinderGeometry(rt, rb, h, seg), Math.PI * 2 * Math.max(rt, rb) / tile, h / tile);
export function prism(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return scaleUV(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), .25);
}
// junta peças do mesmo material em uma malha só: menos chamadas de desenho
export class Kit {
  constructor() { this.parts = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  merge(other, x = 0, y = 0, z = 0) { for (const [mat, list] of other.parts) for (const g of list) this.add(g.translate(x, y, z), mat); return this; }
  build() {
    const group = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.geometry.userData.baked = true; // geometria única deste objeto: quem o apagar pode liberá-la (disposeEnemy/freeGroup)
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh); list.forEach(g => g.dispose());
    }
    return group;
  }
}
export function roofSlabs(k, w, d, top, rh, mat, th = .28) {
  const ex = w / 2 + .7, ey = rh + .35, sl = Math.hypot(ex, ey), ang = Math.atan2(ey, ex);
  for (const s of [-1, 1]) k.add(boxGeo(sl, th, d + 1.2), mat, s * ex / 2 + s * ey / sl * th / 2, top - .35 + ey / 2 + ex / sl * th / 2, 0, 0, 0, -s * ang);
  k.add(boxGeo(.45, th + .05, d + 1.3), mat, 0, top + rh + .22, 0);
}
