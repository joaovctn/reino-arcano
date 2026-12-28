// Retrato do seu herói como ele está agora: uma única foto, tirada com a luz e os materiais do próprio jogo.
// @imports-begin
import * as THREE from 'three';
import { heroAvatar } from '../core/assets3d.js';
import { renderer, scene } from '../core/engine.js';
import { online } from './state.js';
// @imports-end
// Uma foto e não um palco 3D girando: abrir a mochila no meio da caçada não pode custar um segundo contexto gráfico.
const LAYER = 7; let quad = null, quadCam = null, quadScene = null, rt = null, cam = null;
export function heroShot(canvas) {
  const hero = heroAvatar(); if (!renderer || !hero?.children.length || !canvas) return false;
  const W = 300, H = 400; if (!rt) {
    rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); cam = new THREE.PerspectiveCamera(27, W / H, .1, 12); cam.layers.set(LAYER); quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quadScene = new THREE.Scene();
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float k;void main(){vec4 s=texture2D(t,v);vec3 c=s.rgb*k;float nt=smoothstep(1.6,4.5,k);c=mix(c,dot(c,vec3(.34,.5,.16))*vec3(1.06,1.,.9),nt*.62);c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.22);c=mix(c,c*c*(3.-2.*c),.55);vec2 q=v-vec2(.5,.56);vec3 b=mix(vec3(.17,.15,.2),vec3(.035,.04,.07),smoothstep(0.,.62,length(q)));gl_FragColor=vec4(mix(b,c,clamp(s.a,0.,1.)),1.);}' })); quadScene.add(quad);
  }
  const marked = [], show = hero.visible, fog = scene.fog, bg = scene.background, auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, target = renderer.getRenderTarget(), clear = renderer.getClearAlpha();
  try {
    hero.visible = true; hero.traverse(o => { if (o === hero.__contactShadow) return; marked.push([o, o.layers.mask]); o.layers.enable(LAYER); }); scene.traverse(o => { if (o.isLight) { marked.push([o, o.layers.mask]); o.layers.enable(LAYER); } });
    hero.updateWorldMatrix(true, true); const p = hero.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(0, 0, 1).applyQuaternion(hero.getWorldQuaternion(new THREE.Quaternion())), side = new THREE.Vector3(dir.z, 0, -dir.x);
    cam.position.copy(p).addScaledVector(dir, 5.15 * FACE).addScaledVector(side, 1.6); cam.position.y += 1.3; cam.lookAt(p.x, p.y + .88, p.z); cam.updateMatrixWorld();
    scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, cam);
    quad.material.uniforms.t.value = rt.texture; canvas.width = W; canvas.height = H; const g = canvas.getContext('2d', { willReadFrequently: true }), pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2()), dom = renderer.domElement, vh = Math.min(H, dom.height), vw = Math.round(vh * W / H); let k = 1; // em celular deitado a tela pode ser mais baixa que a foto
    for (let pass = 0; pass < 2; pass++) { // de noite a luz é pouca: a 1ª passada mede, a 2ª acerta a exposição
      quad.material.uniforms.k.value = k; renderer.setRenderTarget(null); renderer.setViewport(0, 0, vw / pr, vh / pr); renderer.render(quadScene, quadCam); g.drawImage(dom, 0, dom.height - vh, vw, vh, 0, 0, W, H);
      if (!pass) { const d = g.getImageData(W * .36, H * .2, W * .28, H * .5).data; let s = 0; for (let i = 0; i < d.length; i += 16) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; const m = s / (d.length / 16) / 255; k = Math.min(6, Math.max(.5, (.25 / Math.max(.03, m)) ** 1.9)); }
    }
    g.globalCompositeOperation = 'destination-in'; for (const [x, y] of [[W, 0], [0, H]]) { const s = g.createLinearGradient(0, 0, x, y), e = x ? .26 : .08; s.addColorStop(0, '#0000'); s.addColorStop(e, '#000'); s.addColorStop(1 - e, '#000'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(0, 0, W, H); } // as beiradas somem no cartão
    g.globalCompositeOperation = 'source-over'; renderer.setViewport(0, 0, size.x, size.y); return true;
  } catch (e) { console.warn('[retrato]', e); return false; } finally { for (const [o, m] of marked) o.layers.mask = m; hero.visible = show; scene.fog = fog; scene.background = bg; renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = need; renderer.setClearAlpha(clear); renderer.setRenderTarget(target); }
}
const FACE = 1; // o modelo olha para +Z
// guarda o retrato no aparelho: é ele que aparece na tela inicial
const PORTRAIT = 'reino-retrato';
export function keepPortrait(canvas) { const me = online.me; if (!me) return; try { localStorage.setItem(PORTRAIT, JSON.stringify({ img: canvas.toDataURL('image/webp', .8), name: me.name, cls: me.cls, lv: me.lv, title: me.title || '', at: Date.now() })); } catch { /* sem espaço: a tela inicial fica sem retrato */ } }
export function portrait() { try { const p = JSON.parse(localStorage.getItem(PORTRAIT) || 'null'); return p && /^data:image\/(webp|png);base64,/.test(p.img) ? p : null; } catch { return null; } }
