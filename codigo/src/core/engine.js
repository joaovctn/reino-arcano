// Motor gráfico: renderizador, cena, câmera, céu, luz do sol e pós-processamento.
// @imports-begin
import { S } from '../state.js';
import { admit, cullBegin, nearFirst, setWarmer } from './lighten.js';
import { tinyCull } from './tinycull.js';
// @imports-end
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { MOBILE, Q, level } from '../config.js';
import { bloomResolution, shadowStride } from './enginecalc.js';
import { $, V } from './util.js';

// O WebGL pode falhar ao abrir (muitas abas do jogo abertas, driver da placa
// reiniciando, navegador sem GPU). Antes, essa falha derrubava o módulo inteiro
// sem nenhuma mensagem na tela: o jogo ficava parado em "Gerando o reino..."
// para sempre. Agora a falha fica registrada e o boot mostra o erro em vez
// de travar — e o resto do módulo não tenta usar um renderizador que não existe.
export let rendererError = null;
export let renderer = null;
let ratio = Math.min(devicePixelRatio, (() => { try { const v = +localStorage.getItem('reino-res'); return v >= .7 ? Math.min(v, Q.peak) : Q.ratio; } catch { return Q.ratio; } })()); // começa na resolução que este aparelho aguentou da última vez
// Com pós-processamento, a tela tem tamanho FIXO (outRatio) e só o desenho 3D muda de resolução. O último passe amplia com um filtro
// que respeita as bordas. Antes a própria tela encolhia e o navegador esticava a imagem: era o borrão quadriculado no celular.
const outRatio = Q.bloom ? Math.min(devicePixelRatio, 1.75) : 0;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('world'), antialias: !Q.bloom, powerPreference: 'high-performance' });
  renderer.setPixelRatio(outRatio || ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // comprime luz forte como uma câmera de cinema
  renderer.toneMappingExposure = .64;
  renderer.setOpaqueSort(nearFirst);
  renderer.shadowMap.enabled = Q.shadow > 0;
  renderer.shadowMap.type = MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // a sombra macia lê o mapa de sombra ~4 vezes mais por ponto; no celular cada ponto da folhagem é pintado várias vezes e isso pesa (borda um pouco mais firme)
  // sombras redesenhadas a cada 2-3 quadros: o mapa de sombra desenha a cena inteira de novo (vista do sol),
  // então isso corta metade ou mais desse custo sem perda perceptível.
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true; // necessário para o corte dimensional
} catch (err) { rendererError = err; }
let shadowTick = 0;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(70, 1, .25, 3200); // near 0.25: 2.5x mais precisão no z-buffer (menos z-fighting no celular)
camera.rotation.order = 'YXZ'; setWarmer(renderer, camera, scene);

// ---------- céu físico ----------
export const sky = new Sky(); sky.renderOrder = 5; // por último entre os opacos: as nuvens só são calculadas onde o céu aparece de fato
sky.scale.setScalar(10000);
// limita o brilho do céu: o sol não "vaza" no efeito de brilho e não embaça a cena
// e desenha as nuvens no próprio céu: uma camada plana lá em cima, vista em perspectiva, com ruído em várias escalas.
// Antes eram discos cinza soltos no ar. Aqui a borda que olha para o sol acende, o miolo escurece e o horizonte as engole.
export const cloudU = { night: { value: 0 }, time: { value: 0 }, cover: { value: .42 }, lit: { value: new THREE.Color(1.5, 1.42, 1.3) }, shade: { value: new THREE.Color(.42, .48, .58) } };
Object.assign(sky.material.uniforms, { cNight: cloudU.night, cTime: cloudU.time, cCover: cloudU.cover, cLit: cloudU.lit, cShade: cloudU.shade });
sky.material.fragmentShader = `uniform float cTime, cCover, cNight; uniform vec3 cLit, cShade;
float ch(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y); }
float cf(vec2 p) { float a = .5, s = 0.0; for (int i = 0; i < ${level === 0 ? 3 : level === 1 ? 4 : 6}; i++) { s += a * cn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
` + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', `retColor = min( retColor, vec3( 2.2 ) );
  { float up = smoothstep(.0, .62, direction.y), lum = dot(retColor, vec3(.30, .59, .11)); vec3 deep = max(mix(vec3(lum), retColor, 1.0 + .75 * up), vec3(0.0)); // de dia o alto do céu era quase branco: escurece e ganha azul subindo, e o horizonte fica com a névoa clara
    retColor = mix(retColor, deep * mix(vec3(.90, .92, .95), vec3(.36, .43, .54), up), 1.0 - cNight); }
  retColor = mix(retColor, mix(vec3(.030, .044, .082), vec3(.007, .012, .030), smoothstep(0.0, .55, direction.y)), cNight); // noite azul funda: a do modelo físico saía marrom
  if (direction.y > .012) {
    vec2 cp = direction.xz / (direction.y + .16) * 1.55 + vec2(cTime * .0042, cTime * .0017);
    float d = cf(cp + cn(cp * .9 + 3.1) * .5), lo = mix(.60, .30, cCover), den = smoothstep(lo, lo + .26, d);
    float back = ${level === 0 ? 'd - .06' : 'd'}, sunny = clamp((d - back) * 3.4 + .52, 0.0, 1.0);
    ${level === 0 ? '' : 'if (den > .01) { vec2 bp = cp + normalize(vSunDirection.xz + vec2(1e-4)) * .16; bp += cn(bp * .9 + 3.1) * .5; sunny = clamp((d - cn(bp) * .5 - cn(mat2(1.6, 1.2, -1.2, 1.6) * bp + 7.3) * .25 - .11) * 3.4 + .52, 0.0, 1.0); }'}
    vec3 cc = mix(cShade, cLit, sunny * (1.0 - den * .42)) + cLit * pow(max(cosTheta, 0.0), 14.0) * (1.0 - den) * .8; // borda prateada contra o sol
    retColor = mix(retColor, cc, den * smoothstep(.012, .20, direction.y) * .94);
  }
  gl_FragColor = vec4( retColor, 1.0 );`);
Object.entries({ turbidity: 1.9, rayleigh: 1.7, mieCoefficient: .003, mieDirectionalG: .86 }).forEach(([k, v]) => sky.material.uniforms[k].value = v); // céu mais azul e vivo, como o da referência
scene.add(sky);
scene.fog = new THREE.FogExp2('#b3cde6', .0011);

// ===== neblina atmosférica =====
// A neblina padrão do three.js é uma cor só, igual em todas as direções e alturas. Troco os
// pedaços de shader ("chunks") que todo material usa para a neblina por uma versão que:
//  • fica DOURADA na direção do sol (luz espalhada pelo ar — "in-scattering", o que dá o ar de cinema)
//  • é mais DENSA perto do chão e rala no alto (neblina de altura: vales enevoados, picos limpos)
// Os uniforms são objetos simples {x,y,z}: o three.js copia Vector3 para cada material, mas objeto
// simples ele compartilha por referência — então mudar fogSun.dir aqui muda em todos de uma vez.
export const fogSun = { dir: { x: 0, y: 1, z: 0 }, col: { x: 0, y: 0, z: 0 } };
for (const k of Object.keys(THREE.ShaderLib)) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor) { u.fogSunDir = { value: fogSun.dir }; u.fogSunCol = { value: fogSun.col }; } }
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogView;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDepth = - mvPosition.z; vFogView = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform vec3 fogSunDir; uniform vec3 fogSunCol; varying float vFogDepth; varying vec3 vFogView;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
  vec3 wDir = (vec4(vFogView, 0.0) * viewMatrix).xyz;      // direção câmera→ponto no mundo (transposta = inversa da rotação)
  float wy = cameraPosition.y + wDir.y;                     // altura do ponto
  float hk = .5 * (exp(-max(cameraPosition.y - 6.0, 0.0) * .016) + exp(-max(wy - 6.0, 0.0) * .016));
  float fd = fogDensity * (.4 + .9 * hk) * vFogDepth;
  float fogFactor = 1.0 - exp(-fd * fd);
  float sunAmt = pow(max(dot(normalize(wDir), fogSunDir), 0.0), 7.0);
  // #8 perspectiva atmosférica: montanhas e torres distantes ganham tom azul-celeste suave no horizonte (perto fica super nítido!)
  float aerial = smoothstep(130.0, 720.0, vFogDepth) * 0.42;
  vec3 aerialTint = mix(fogColor, fogColor * vec3(0.86, 0.96, 1.18) + vec3(0.04, 0.08, 0.14), aerial);
  vec3 fc = aerialTint + fogSunCol * sunAmt;
#else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 fc = fogColor;
#endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, fogFactor);
#endif`;

// ===== Visual Aventura 3D (estilo Zelda: Breath of the Wild) =====
// Funciona em TODOS os níveis gráficos (inclusive Baixo/celular, sem precisar de pós-processamento):
//  1) Cel-shading macio em 3 faixas na luz direta do sol (pintura limpa, sem degradê barrento)
//  2) Sombras azuladas/arejadas + rebote quente do chão (nunca preto chapado, igual às sombras de Hyrule)
//  3) Rim light (contorno luminoso nas bordas do mago, árvores, casas e morros contra a luz)
export const zeldaStyle = { value: 0 };
for (const k of Object.keys(THREE.ShaderLib)) {
  const u = THREE.ShaderLib[k].uniforms;
  if (u?.ambientLightColor) u.zeldaStyle = zeldaStyle;
}
THREE.ShaderChunk.lights_pars_begin = 'uniform float zeldaStyle;\n' + THREE.ShaderChunk.lights_pars_begin;
THREE.ShaderChunk.lights_fragment_end += `
if ( zeldaStyle > 0.01 ) {
  float dLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
  float cel = mix( 0.15, 0.64, smoothstep( 0.09, 0.21, dLum ) );
  cel = mix( cel, 1.12, smoothstep( 0.50, 0.66, dLum ) );
  vec3 toonDirect = reflectedLight.directDiffuse * ( cel / max( dLum, 0.001 ) );
  reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, toonDirect, 0.62 * zeldaStyle );
  vec3 coolLift = diffuseColor.rgb * vec3( 0.075, 0.13, 0.22 ) * ( 1.0 - smoothstep( 0.0, 0.45, dLum ) );
  vec3 warmBounce = diffuseColor.rgb * vec3( 0.06, 0.045, 0.02 ) * smoothstep( 0.35, 0.85, dLum );
  reflectedLight.indirectDiffuse += ( coolLift + warmBounce ) * zeldaStyle;
  float rim = pow( 1.0 - clamp( dot( normal, geometryViewDir ), 0.0, 1.0 ), 2.5 );
  float rimMask = smoothstep( -0.15, 0.65, normal.y ) * ( 0.38 + 0.62 * smoothstep( 0.05, 0.5, dLum ) );
  reflectedLight.directDiffuse += ( diffuseColor.rgb * 0.58 + vec3( 0.46, 0.44, 0.30 ) ) * rim * rimMask * 0.68 * zeldaStyle;
}
`;

// o céu vira "ambiente": ilumina e reflete nos materiais. É refeito de tempos em tempos (dia/noite).
const pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
const envScene = new THREE.Scene(); envScene.add(sky.clone());
let envRT = null;
export function updateEnvironment() {
  if (!pmrem) return; // sem WebGL não há ambiente para atualizar (o boot já abortou com erro)
  const old = envRT;
  envScene.children[0].material = sky.material;
  envRT = pmrem.fromScene(envScene);
  scene.environment = handScene.environment = envRT.texture;
  old?.dispose();
}

// luz do sol (de noite vira a lua); a sombra acompanha o jogador
export const sunDir = V().setFromSphericalCoords(1, THREE.MathUtils.degToRad(60), THREE.MathUtils.degToRad(215));
export const SH = 62; // meia-largura da área com sombra (m): menor = sombra mais nítida, mas termina mais perto
export const sun = new THREE.DirectionalLight('#fff1dc', 3.2);
scene.add(sun, sun.target);
if (Q.shadow) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 500 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .04;
}
export const ambient = new THREE.HemisphereLight('#bcd2ff', '#2a2418', 0);
scene.add(ambient);

// ---------- cena da mão: desenhada por cima, nunca atravessa paredes ----------
export const handScene = new THREE.Scene();
export const handCam = new THREE.PerspectiveCamera(50, 1, .1, 100);

// ---------- pós-processamento ----------
// correção de cor: um pouco mais de contraste e saturação, mais vinheta nas bordas
const GradeShader = {
  uniforms: { exposure: { value: .64 }, style: { value: 0 }, still: { value: 0 }, dark: { value: 0 }, ink: { value: 0 }, inkA: { value: new THREE.Color('#2b1259') }, inkB: { value: new THREE.Color('#ffe6b0') }, heat: { value: new THREE.Vector4(.5, .5, .2, 0) }, lens: { value: new THREE.Vector4(.5, .5, .2, 0) }, speedLines: { value: 0 }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, tDiffuse: { value: null }, cmat: { value: new THREE.Matrix3() }, aberr: { value: 0 }, vig: { value: .32 }, grain: { value: .022 }, time: { value: 0 }, contrast: { value: 1.08 }, saturation: { value: 1.12 }, tint: { value: new THREE.Vector3(1.02, 1, .97) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float exposure;
    float ok1(float x){ return x < 48.0 ? max(x, 0.0) : (x >= 48.0 ? 48.0 : 0.0); }
    vec3 film(vec3 c){ // o mesmo ACES + sRGB do three.js
      c = vec3(ok1(c.r), ok1(c.g), ok1(c.b)) * (exposure / .6);
      c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c;
      c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
      c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
      return mix(pow(c, vec3(.41666)) * 1.055 - vec3(.055), c * 12.92, vec3(lessThanEqual(c, vec3(.0031308))));
    }
    uniform sampler2D tDiffuse; uniform mat3 cmat; uniform float aberr; uniform float vig; uniform float grain; uniform float time; uniform float contrast; uniform float saturation; uniform vec3 tint; uniform float dark; uniform float style; uniform float still; uniform float ink; uniform vec3 inkA; uniform vec3 inkB; uniform vec4 heat; uniform vec4 lens; uniform float speedLines; uniform vec2 texel; varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      float einstein = 0.0;
      // v34.0 #2: lente gravitacional da Singularidade (curva o cenário em volta do buraco negro)
      if (lens.w > .01) {
        vec2 lv = (uv - lens.xy) * vec2(1.5, 1.0);
        float ld = length(lv);
        if (ld < lens.z && ld > .002) {
          float pull = pow(1.0 - ld / lens.z, 2.2) * lens.w;
          uv -= (lv / ld) * pull * .085;
          einstein = smoothstep(.18, .42, ld / lens.z) * (1.0 - smoothstep(.42, .68, ld / lens.z)) * lens.w;
        }
      }
      // #5 distorção de calor ao redor de explosões, meteoros e fogo intenso
      if (heat.w > .01) {
        float hd = length((uv - heat.xy) * vec2(1.4, 1.0));
        float hm = (1.0 - smoothstep(0.0, heat.z, hd)) * heat.w;
        uv.x += sin(uv.y * 55.0 + time * 26.0) * .0065 * hm;
        uv.y += cos(uv.x * 48.0 - time * 22.0) * .005 * hm;
      }
      vec4 c = vec4(film(texture2D(tDiffuse, clamp(uv, .001, .999)).rgb), 1.0);
      if (aberr > .0005) { vec2 d = (uv - .5) * aberr; c.r = film(texture2D(tDiffuse, clamp(uv + d, .001, .999)).rgb).r; c.b = film(texture2D(tDiffuse, clamp(uv - d, .001, .999)).rgb).b; } // cores separadas nas bordas
      vec3 col = (c.rgb - .5) * contrast + .5;
      col += vec3(.95, .72, .38) * einstein * .55; // anel de Einstein dourado em volta da Singularidade
      if (speedLines > .01) { // v34.0 #8: linhas radiais de velocidade estilo anime nas bordas
        vec2 sv = vUv - .5; float ang = atan(sv.y, sv.x); float rad = length(sv * vec2(1.3, 1.0));
        float ray = pow(abs(sin(ang * 36.0 + time * 18.0)), 14.0);
        col += vec3(.92, .96, 1.0) * ray * smoothstep(.34, .78, rad) * speedLines * .45;
      }
      float l = dot(col, vec3(.299, .587, .114)); col = mix(vec3(l), col, saturation) * tint;
      col = cmat * col; // correção para daltonismo (identidade = sem mudança)
      if (style > .01) { // visual estilizado opcional
        float L2 = dot(col, vec3(.299, .587, .114));
        col = mix(vec3(L2), col, 1.0 + .28 * style);
        col += (vec3(.065, .04, -.035) * smoothstep(.42, 1.0, L2) + vec3(-.03, .012, .065) * (1.0 - smoothstep(.0, .48, L2))) * style;
        vec2 px = texel;
        vec3 n1 = film(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb);
        vec3 n2 = film(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb);
        float e1 = abs(L2 - dot(n1, vec3(.299, .587, .114)));
        float e2 = abs(L2 - dot(n2, vec3(.299, .587, .114)));
        float edge = smoothstep(.11, .28, e1 + e2);
        col += clamp((c.rgb - (n1 + n2) * .5) * .16, -.05, .05) * style;
        col = mix(col, col * vec3(.58, .55, .64), edge * .28 * style);
      } else { // v42.0: Visual 3D Adulto PBR (Lineage II / Fantasia Sombria — sombras profundas, nitidez realista, sem contorno cartoon)
        vec2 px = texel;
        vec3 n1 = film(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb);
        vec3 n2 = film(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb);
        col += clamp((c.rgb - (n1 + n2) * .5) * .22, -.05, .05); // micro-nitidez para pedra, metal e armaduras
        float Lr = dot(col, vec3(.299, .587, .114));
        col = mix(vec3(Lr), col, .94); // paleta sóbria e madura (tira o ar plástico/infantil)
        col = max(col, vec3(0.0)); col = mix(col, col * (1.0 + .55 * (1.0 - smoothstep(.0, .34, Lr))), .8); // a sombra continua escura, mas dá para ver o que há nela: em tela de celular ao sol o preto virava buraco
        col += vec3(-.012, -.004, .022) * (1.0 - smoothstep(.0, .42, Lr)) + vec3(.032, .018, -.010) * smoothstep(.52, 1.0, Lr);
      }
      { float ls = dot(col, vec3(.299, .587, .114)); col = mix(col, vec3(ls) * vec3(.72, .9, 1.3), still * .85); } // tempo parado: azulado e quase sem cor
      col *= mix(vec3(1.0), vec3(.5, .4, .48) * (1.0 + .5 * smoothstep(.6, 1.0, dot(col, vec3(.33)))), dark); // céu escurece; o que brilha continua brilhando
      if (ink > .5) { // quadro de impacto: cada pixel vira uma de duas cores pelo brilho (borda serrilhada de tinta)
        float l2 = dot(col, vec3(.299, .587, .114)), n = fract(sin(dot(floor(vUv * vec2(220., 124.)), vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(l2 > .8 + (n - .5) * .08 ? inkB : inkA, 1.0); return; }
      col *= mix(1.0, (1. - smoothstep(.3, .95, length((vUv - .5) * vec2(1.25, 1.0)))), vig); // vinheta: bordas um pouco mais escuras
      col += (fract(sin(dot(vUv * 1000.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * grain; // granulação de filme
      gl_FragColor = vec4(clamp(col, 0., 1.), c.a); }`
};
export let composer = null, bloom = null;
let handPass = null; // declarada antes do compositor (que é montado aqui mesmo, ao carregar o módulo)
let fxaa = null, upscale = null;
// Ampliação nítida: Catmull-Rom com 5 leituras (as dos cantos quase não pesam), presa entre o mais claro e o mais escuro dos vizinhos
// para não criar auréola em volta do que contrasta. Na resolução cheia vira só uma cópia.
const UpscaleShader = {
  uniforms: { tDiffuse: { value: null }, src: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 src; varying vec2 vUv;
    void main(){
      vec2 p = vUv * src, c = floor(p - .5) + .5, f = p - c, px = 1.0 / src;
      vec2 w0 = f * (-.5 + f * (1.0 - .5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2;
      vec2 t0 = (c - 1.0) * px, t3 = (c + 2.0) * px, t12 = (c + w2 / w12) * px;
      vec3 m = texture2D(tDiffuse, t12).rgb, a = texture2D(tDiffuse, vec2(t12.x, t0.y)).rgb, b = texture2D(tDiffuse, vec2(t0.x, t12.y)).rgb, d = texture2D(tDiffuse, vec2(t3.x, t12.y)).rgb, e = texture2D(tDiffuse, vec2(t12.x, t3.y)).rgb;
      float wm = w12.x * w12.y, wa = w12.x * w0.y, wb = w0.x * w12.y, wd = w3.x * w12.y, we = w12.x * w3.y;
      vec3 col = (m * wm + a * wa + b * wb + d * wd + e * we) / (wm + wa + wb + wd + we);
      vec3 lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
      gl_FragColor = vec4(clamp(col, lo, hi), 1.0);
    }`
};
export const grade = new ShaderPass(GradeShader);
if (Q.bloom && renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: level === 2 ? 4 : 0 });
  composer = new EffectComposer(renderer, rt); setWarmer(renderer, camera, scene, composer.renderTarget1);
  composer.addPass(new RenderPass(scene, camera));
  const hp = new RenderPass(handScene, handCam); hp.clear = false; hp.clearDepth = true; handPass = hp;
  composer.addPass(hp);
  // Higienização: o buffer é "meio float" (máximo ~65 mil). Muitas partículas de fogo somando luz
  // no mesmo pixel estouravam esse limite → virava infinito/NaN, e o bloom espalhava isso pela tela
  // inteira (o "escurecer" ao soltar magias em sequência). Aqui todo pixel inválido vira 0 e o
  // brilho é limitado a 48 — bem acima do que o olho distingue depois do tone mapping.
  // O truque (x < 48.0) é falso tanto para NaN quanto para infinito, então pega os dois sem isnan().
  // Era um passe só para isso. Agora a limpeza acontece onde o pixel é lido: no filtro do brilho e na conversão de cor.
  composer.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .45, 2.5)); // limiar alto: só magia brilha; em meia resolução fica mais macio e 4x mais leve
  const SAFE = 'float safe1(float x){ return x < 48.0 ? max(x, 0.0) : (x >= 48.0 ? 48.0 : 0.0); } vec4 safe4(vec4 c){ return vec4(safe1(c.r), safe1(c.g), safe1(c.b), 1.0); }\n', clean = (mat, name) => { const a = 'texture2D( tDiffuse, vUv )', f = mat.fragmentShader; if (!f.includes(a)) console.warn('[leve] limpeza não coube em', name); mat.fragmentShader = f.replace('void main', SAFE + 'void main').replace(a, `safe4( ${a} )`); };
  clean(bloom.materialHighPassFilter, 'brilho'); // a conversão de cor (ACES e sRGB) é feita dentro da correção de cor: um passe de tela inteira a menos
  composer.addPass(grade);
  if (Q.fxaa) { fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa); } // suaviza serrilhado sem custo de MSAA
  composer.addPass(upscale = new ShaderPass(UpscaleShader));
}

const resizeHooks = [];
export const onResize = fn => resizeHooks.push(fn);
export function getRatio() { return ratio; }
export function setRatio(r) { if (!renderer) return; ratio = r; if (!outRatio) renderer.setPixelRatio(r); resize(); }
export function resize() {
  if (!renderer) return; // sem WebGL não há nada para redimensionar (o boot já abortou com erro)
  { const w = Math.floor(innerWidth * renderer.getPixelRatio()), h = Math.floor(innerHeight * renderer.getPixelRatio()), c = renderer.domElement; if (c.width !== w || c.height !== h) renderer.setSize(innerWidth, innerHeight, false); } // mexer no tamanho da tela engasga: só quando ele mudou mesmo
  composer?.setPixelRatio(ratio); composer?.setSize(innerWidth, innerHeight);
  // v41.0: bloom em meia resolução (4x menos pixels no desfoque = enorme ganho de GPU e halo mais cinematográfico!)
  if (bloom) { const br = bloomResolution(innerWidth, innerHeight, ratio); bloom.setSize(br.w, br.h); }
  upscale?.uniforms.src.value.set(Math.floor(innerWidth * ratio), Math.floor(innerHeight * ratio));
  grade.uniforms.texel.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio)); // nitidez de 1 pixel real (era fixa em 1280×720 e borrava/serrilhava no celular)
  fxaa?.material.uniforms.resolution.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio));
  for (const c of [camera, handCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  resizeHooks.forEach(fn => fn(ratio));
}
addEventListener('resize', resize);
export const shadowCalm = { on: false, extra: 0, last: new THREE.Vector3(), lastY: 0 };
export const bench = { plain: false, noShade: false }; // só o teste de peso (ui/perf_bench.js) liga
export const drawn = { n: 0, shade: false, ms: 0 }; // quantos quadros foram desenhados e se o último refez a sombra (relatório de desempenho)
export function render() {
  if (!renderer) return; // sem WebGL não há quadro para desenhar (o boot já abortou com erro)
  // sombra: redesenhada a cada 2 quadros (3 no celular); com a câmera parada e nada perto, a cada 6 (8 no celular)
  const shade = renderer.shadowMap.enabled && !bench.noShade && shadowTick++ % (shadowStride(shadowCalm.on, MOBILE) + shadowCalm.extra) === 0; if (shade) renderer.shadowMap.needsUpdate = true; drawn.n++; drawn.shade = shade;
  const t0 = performance.now(); admit(t0); tinyCull(scene, camera, renderer.domElement.height, t0); const undo = cullBegin(camera, shade ? sun : null);
  try {
    if (composer && !bench.plain) {
      if (handPass) handPass.enabled = !S.intro && !S.cine && handScene.visible && handScene.children.some(o => o.visible && !o.isLight && (!o.isPoints || o.geometry.drawRange.count > 0)); // sem mão na tela, sem passe
      if (upscale) upscale.enabled = ratio < outRatio - .01; // na resolução cheia ele só copiava a imagem
      grade.uniforms.exposure.value = renderer.toneMappingExposure; composer.render(); return;
    }
    renderPlain();
  } finally { undo(); drawn.ms = performance.now() - t0; }
}
function renderPlain() {
  renderer.autoClear = true; renderer.render(scene, camera);
  if (!S.intro && !S.cine) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(handScene, handCam); }
  renderer.autoClear = true;
}
