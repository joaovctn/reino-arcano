// Horizonte grandioso: três colossos que aparecem de qualquer lugar do mapa, atrás das montanhas, e as duas luas da noite.
// @imports-begin
import * as THREE from 'three';
import { V } from '../core/util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { camera, scene, sunDir } from '../core/engine.js';
import { S } from '../state.js';
import { online } from '../online/state.js';
import { day } from '../core/daynight.js';
// @imports-end
// Custa quase nada: tudo junto dá umas 500 faces em 3 desenhos, sem transparência grande (o celular sofre com camadas, não com faces).
// Ficam presos à câmera como o céu: nunca chegam perto, e por isso parecem enormes. A cor vem da neblina do momento, então de dia são
// vultos azulados, no pôr do sol ficam em brasa e à noite viram recorte escuro com luzes acesas.
const R = 2600, group = new THREE.Group(); group.visible = false;
const parts = [], lights = [];
function put(geo, az, x, y, z, rx = 0, rz = 0, ry = 0) {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
  geo.applyMatrix4(m); geo.applyMatrix4(new THREE.Matrix4().makeRotationY(az)); geo.applyMatrix4(new THREE.Matrix4().makeTranslation(Math.sin(az) * R, 0, Math.cos(az) * R));
  parts.push(geo.toNonIndexed());
}
function light(az, x, y, w, h, col) { const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.PI); const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, -30)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(az)); g.applyMatrix4(new THREE.Matrix4().makeTranslation(Math.sin(az) * R, 0, Math.cos(az) * R)); lights.push(g.toNonIndexed()); }
{
  // 1) a Cidadela do Pico, a leste: um espinho de pedra com torres e uma ponte partida
  const A = Math.PI / 2 + .25;
  put(new THREE.ConeGeometry(430, 640, 7), A, 0, 250, 0); put(new THREE.ConeGeometry(260, 420, 6), A, -330, 150, 40); put(new THREE.ConeGeometry(200, 330, 5), A, 360, 110, -30);
  put(new THREE.CylinderGeometry(34, 46, 300, 6), A, 0, 690, 0); put(new THREE.ConeGeometry(52, 120, 6), A, 0, 900, 0);
  put(new THREE.CylinderGeometry(22, 30, 200, 6), A, -92, 600, 0); put(new THREE.ConeGeometry(34, 80, 6), A, -92, 740, 0);
  put(new THREE.CylinderGeometry(20, 26, 160, 6), A, 84, 590, 0); put(new THREE.ConeGeometry(30, 70, 6), A, 84, 705, 0);
  put(new THREE.BoxGeometry(170, 14, 16), A, -240, 470, 0, 0, .12); put(new THREE.BoxGeometry(14, 120, 14), A, -300, 400, 0);
  for (const [x, y] of [[0, 760], [0, 700], [-92, 640], [84, 620], [-12, 640], [14, 580]]) light(A, x, y, 9, 16, '#ffb45a');
  // 2) a Espada do Titã, a oeste: cravada no mundo, com uma runa acesa na lâmina
  const B = -Math.PI / 2 - .2, tilt = .2;
  put(new THREE.ConeGeometry(380, 260, 7), B, 0, 60, 0);
  put(new THREE.BoxGeometry(84, 820, 16), B, Math.sin(tilt) * -410, 520, 0, 0, tilt); put(new THREE.BoxGeometry(330, 44, 30), B, Math.sin(tilt) * -840, 945, 0, 0, tilt);
  put(new THREE.CylinderGeometry(20, 20, 190, 6), B, Math.sin(tilt) * -960, 1060, 0, 0, tilt); put(new THREE.OctahedronGeometry(42), B, Math.sin(tilt) * -1070, 1170, 0);
  for (let i = 0; i < 5; i++) light(B, Math.sin(tilt) * -(260 + i * 110), 360 + i * 108, 12, 46, '#7fe8ff');
  // 3) a Árvore Morta, ao sul: tronco e galhos sem folha, com pedras que não caem em volta
  const C = .15;
  put(new THREE.CylinderGeometry(46, 120, 720, 7), C, 0, 320, 0);
  for (const [x, y, len, rz] of [[-150, 640, 420, .95], [160, 600, 460, -1.0], [-90, 760, 330, .5], [100, 780, 300, -.45], [-260, 500, 300, 1.25], [250, 470, 280, -1.3], [0, 820, 260, .05]]) put(new THREE.CylinderGeometry(8, 26, len, 5), C, x, y, 0, 0, rz);
  for (const [x, y, s] of [[-420, 620, 46], [-520, 500, 30], [430, 700, 38], [560, 560, 26], [330, 880, 22]]) put(new THREE.OctahedronGeometry(s), C, x, y, 0, .4, .3);
  for (const [x, y] of [[-420, 620], [430, 700], [330, 880]]) light(C, x, y - 40, 10, 10, '#b98cff');
}
const U = { fog: { value: new THREE.Color() }, dark: { value: new THREE.Color('#141a2a') }, k: { value: .5 } };
const mat = new THREE.ShaderMaterial({
  uniforms: U, fog: false,
  vertexShader: `varying float vY; varying vec3 vN; void main(){ vY = position.y; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  // embaixo some na neblina; em cima fica mais escuro. Um lado pega um pouco de luz para não virar papel recortado
  fragmentShader: `uniform vec3 fog, dark; uniform float k; varying float vY; varying vec3 vN;
    void main(){ float h = smoothstep(-20.0, 620.0, vY); vec3 c = mix(fog, mix(fog, dark, k), .25 + .75 * h); c *= .92 + .10 * dot(normalize(vN), vec3(.6, .5, .6));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const body = new THREE.Mesh(mergeGeometries(parts), mat); body.frustumCulled = false; body.matrixAutoUpdate = true; group.add(body);
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: .3, side: THREE.DoubleSide });
const glows = new THREE.Mesh(mergeGeometries(lights), glowMat); glows.frustumCulled = false; group.add(glows);

// ---------- as duas luas ----------
function moonTex(broken) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), cx = 128, r = broken ? 70 : 92;
  const halo = g.createRadialGradient(cx, cx, r * .9, cx, cx, 127); halo.addColorStop(0, broken ? 'rgba(255,150,130,.35)' : 'rgba(190,210,255,.38)'); halo.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = halo; g.fillRect(0, 0, 256, 256);
  const disc = g.createRadialGradient(cx - r * .3, cx - r * .3, r * .1, cx, cx, r); disc.addColorStop(0, broken ? '#ffd9c8' : '#f4f7ff'); disc.addColorStop(1, broken ? '#b0584c' : '#9fb0d4');
  g.fillStyle = disc; g.beginPath(); g.arc(cx, cx, r, 0, 7); g.fill();
  let s = broken ? 7 : 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; // crateras sempre iguais
  g.fillStyle = broken ? 'rgba(90,30,30,.28)' : 'rgba(70,85,125,.30)'; for (let i = 0; i < 14; i++) { const a = rnd() * 7, d = rnd() * r * .8, q = 4 + rnd() * r * .16; g.beginPath(); g.arc(cx + Math.cos(a) * d, cx + Math.sin(a) * d, q, 0, 7); g.fill(); }
  if (broken) { // a lua partida: um pedaço arrancado e os cacos em fila
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(cx + r * .2, cx - r * 1.1); g.lineTo(cx + r * .45, cx - r * .2); g.lineTo(cx + r * .15, cx + r * .1); g.lineTo(cx + r * 1.2, cx + r * .5); g.lineTo(cx + r * 1.2, cx - r * 1.2); g.fill();
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d98a78'; for (const [x, y, q] of [[.62, -.5, 13], [.86, -.24, 9], [1.02, -.62, 6], [1.2, -.1, 5], [.78, .12, 7], [1.32, -.42, 4]]) { g.beginPath(); g.arc(cx + r * x, cx + r * y, q, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const moons = [[moonTex(false), 430, 0, 0], [moonTex(true), 250, .62, .1]].map(([map, size, da, dy]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0 })); m.renderOrder = 7; m.frustumCulled = false; m.userData = { da, dy }; group.add(m); return m; });
scene.add(group);

const _d = V(), DUSK = new THREE.Color('#3a1420'), NIGHT = new THREE.Color('#05070f'), DAY = new THREE.Color('#2a3550');
export const colossi = { group, body, glows, moons, tris: 0 }; colossi.tris = body.geometry.attributes.position.count / 3 + glows.geometry.attributes.position.count / 3;
/** A cada quadro: acompanha a câmera, pega a cor da neblina e acende as luzes e as luas quando escurece. */
export function updateColossi() {
  const show = !S.dungeon && !online.run && !!scene.fog; group.visible = show; if (!show) return;
  group.position.set(camera.position.x, 0, camera.position.z); const n = day.night || 0, dusk = Math.max(0, 1 - Math.abs((day.k ?? 1) - .45) * 3.2);
  U.fog.value.copy(scene.fog.color); U.dark.value.copy(DAY).lerp(NIGHT, n).lerp(DUSK, dusk * .6 * (1 - n)); U.k.value = .42 + .38 * n + .2 * dusk;
  glowMat.opacity = .18 + .82 * n;
  // as luas ficam do lado oposto ao sol; a partida vem um pouco atrás
  const a = Math.atan2(-sunDir.x, -sunDir.z), el = Math.max(.16, Math.min(.5, Math.asin(Math.max(-1, Math.min(1, -sunDir.y)))));
  for (const m of moons) { const az = a + m.userData.da, e = el + m.userData.dy; _d.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)); m.position.copy(_d).multiplyScalar(2900); m.position.y += camera.position.y; m.lookAt(camera.position.x - group.position.x, camera.position.y, camera.position.z - group.position.z); m.material.opacity = Math.max(0, Math.min(1, (n - .35) * 2.2)); m.visible = m.material.opacity > .01; }
}
