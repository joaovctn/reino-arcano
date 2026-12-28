// A "matéria" das magias. Antes, anel, feixe e lâmina de luz eram cor lisa somada à tela: de dia lavavam em branco e pareciam papel recortado.
// @imports-begin
import * as THREE from 'three';
// @imports-end
// Aqui a mesma forma ganha: fluxo de energia por dentro (ruído que anda), veios quentes, borda macia nos tubos e um sumiço que se desfaz em
// fiapos. E cada pixel escurece um pouco o que está atrás (alfa pré-multiplicado): por isso a cor continua forte com sol.
export const aetherT = { value: 0 };
export const AE_NOISE = `
  float aeh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float aen(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(aeh(i), aeh(i + vec3(1,0,0)), f.x), mix(aeh(i + vec3(0,1,0)), aeh(i + vec3(1,1,0)), f.x), f.y), mix(mix(aeh(i + vec3(0,0,1)), aeh(i + vec3(1,0,1)), f.x), mix(aeh(i + vec3(0,1,1)), aeh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float aef(vec3 p){ return aen(p) * .58 + aen(p * 2.3 + 5.) * .28 + aen(p * 4.9 + 11.) * .14; }`;
/** soma com sombra: rgb já multiplicado, alfa = quanto tapa o fundo. */
export const RICH = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
/** Troca a cor lisa de um MeshBasicMaterial por energia. scale = tamanho do desenho; soft = quanto a borda dos tubos some. */
export function aether(m, { scale = 1.6, soft = 1 } = {}) {
  Object.assign(m, RICH, { transparent: true, depthWrite: false }); m.toneMapped = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.aeT = aetherT; sh.uniforms.aeS = { value: scale }; sh.uniforms.aeE = { value: soft };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAe, vAo;').replace('#include <project_vertex>', '#include <project_vertex>\nvAo = position; { vec4 aw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\naw = instanceMatrix * aw;\n#endif\nvAe = (modelMatrix * aw).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAe, vAo; uniform float aeT, aeS, aeE;${AE_NOISE}`)
      .replace('#include <opaque_fragment>', `{ vec3 dn = normalize(cross(dFdx(vAe), dFdy(vAe))); float face = abs(dot(dn, normalize(cameraPosition - vAe)));
        float n = aef(vAo * aeS * 1.7 + vec3(aeT * .7, -aeT * 2.1, aeT * .5)), vein = smoothstep(.52, .74, aef(vAo * aeS * 3.1 + vec3(-aeT, aeT * 1.7, 4.)));
        float gone = smoothstep(.86 - opacity * 1.12, 1.12 - opacity * 1.12, n * .82 + .14), edge = mix(1., smoothstep(.02, .62, face), aeE);
        float b = gone * edge * (.42 + .72 * n + vein * .85); vec3 c = outgoingLight; float mx = max(c.r, max(c.g, c.b)); c = mix(c, vec3(mx), vein * .28) * b * mix(.45, 1., opacity);
        outgoingLight = c; diffuseColor.a = clamp(max(c.r, max(c.g, c.b)) * .5, 0., .62); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'eter1'; return m;
}
/** Para os shaders próprios que só somavam: devolve o trecho que troca a soma lisa pela mistura rica. */
export const RICH_END = 'gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) * .42, 0., .55);';
export const rich = m => { m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, RICH_END + ' }'); Object.assign(m, RICH); return m; };
