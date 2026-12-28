// O tecido, o osso e o metal de cada item, desenhados em cima do próprio corpo do herói (sem textura nova para baixar).
// @imports-begin
import * as THREE from 'three';
import { windU } from '../core/materials.js';
// @imports-end
// COMO FUNCIONA: na pose de fábrica (braços abertos) os quatro corpos têm as juntas no mesmo lugar. O shader leva cada ponto para esse
// "manequim" (x = esquerda, y = cima, z = frente, quadril no zero, cabeça em .62) e decide: aqui é peito, canela, elmo ou manga? Depois pinta
// o material da peça com relevo. Como a tinta está no corpo, a armadura dobra junto com ele e serve em qualquer classe.
export const GEAR_PAT = { leather: 0, steel: 1, patch: 2, bone: 3, lava: 4, wet: 5, fur: 6, stone: 7, scute: 8, filigree: 9, crowns: 10, flesh: 11, ice: 12, bandage: 13, bark: 14, wax: 15, scales: 16 };
export const GEAR_GLSL = `
  float oh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float on(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(oh(i), oh(i + vec3(1,0,0)), f.x), mix(oh(i + vec3(0,1,0)), oh(i + vec3(1,1,0)), f.x), f.y), mix(mix(oh(i + vec3(0,0,1)), oh(i + vec3(1,0,1)), f.x), mix(oh(i + vec3(0,1,1)), oh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec3 oBump(vec3 n, vec3 vp, float h){ vec3 dx = dFdx(vp), dy = dFdy(vp), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); float a = max(abs(d), 1e-9), l = length(g); g *= min(1., a * 1.15 / max(l, 1e-9)); return normalize(a * n - g); }
  vec3 ovo(vec2 q){ vec2 c = floor(q), f = fract(q); float a = 9., b = 9., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)); float h1 = oh(vec3(c + g, 1.)), h2 = oh(vec3(c + g, 5.)); vec2 r = g + vec2(h1, h2) * .85 - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h1; } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }
  struct OM { vec3 c; float m, r, h; vec3 e; };
  float ol(float x, float w){ return 1. - smoothstep(w * .5, w, abs(x)); }
  OM opat(const int K, vec2 q, vec3 p, vec3 A, vec3 B, vec3 C, float t){
    OM o; o.c = A; o.m = 0.; o.r = .8; o.h = 0.; o.e = vec3(0.); float n = on(p * 34.), g = on(p * 130.);
    if (K == 0) { vec2 r = vec2(q.x + q.y, q.x - q.y) * 9.; vec2 f = .5 - abs(fract(r) - .5); float l = min(f.x, f.y); o.h = smoothstep(0., .22, l) * .007 + g * .0012; o.c = A * (.62 + .6 * n) * (.55 + .45 * smoothstep(0., .1, l)); float s = ol(l - .085, .03) * step(.45, fract((r.x + r.y) * 3.)); o.c = mix(o.c, C, s * .8); o.r = .62 + .25 * n; }
    else if (K == 1) { float y = q.y * 13., f = fract(y); o.h = f * (1.-smoothstep(.88, 1., f)) * .010 + g * .0006; o.c = A * (.72 + .45 * n) * (.45 + .55 * smoothstep(0., .1, f)); o.m = .95; o.r = .26 + .22 * n; float rv = length(vec2(fract(q.x * 13.) - .5, (f - .82) * .9)); o.h += (1. - smoothstep(.06, .14, rv)) * .004; o.c = mix(o.c, C, (1. - smoothstep(.09, .13, rv)) * .8); }
    else if (K == 2) { vec2 r = q * vec2(7.5, 6.5); r.x += step(1., mod(r.y, 2.)) * .5; vec2 c = floor(r), f = fract(r); float id = oh(vec3(c, 3.)), l = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); o.h = smoothstep(0., .09, l) * (.007 + id * .005) + g * .0008; o.c = mix(id > .62 ? C * .75 : A, B, step(id, .28)) * (.6 + .6 * n) * (.4 + .6 * smoothstep(0., .07, l)); o.m = id < .28 ? .05 : .92; o.r = id < .28 ? .8 : .32 + .25 * n; vec2 k = abs(f - .5); float rv = length(k - vec2(.38)); o.h += (1. - smoothstep(.03, .08, rv)) * .005; o.c = mix(o.c, C * 1.2, 1. - smoothstep(.04, .07, rv)); }
    else if (K == 3) { float s = q.y * 9.5 + abs(q.x) * 3.4, f = fract(s), r = sin(f * 3.1416); o.h = pow(r, .6) * .022; float k = smoothstep(.34, .5, r); o.c = mix(B * .14, A * (.52 + .5 * n) * (1. - .35 * ol(on(p * vec3(20., 90., 20.)) - .5, .05)), k); o.r = mix(.95, .5 + .2 * n, k); }
    else if (K == 4) { vec3 v = ovo(q * 13. + n * .35); float e = v.y - v.x; o.h = smoothstep(0., .16, e) * .014 + g * .002 + v.z * .004; o.c = B * (.35 + .5 * n); o.r = .78 + .15 * g; o.m = .15; float hot = 1. - smoothstep(.02, .17, e); o.e = C * hot * hot * (1.5 + 1.1 * sin(t * 1.7 + v.z * 9. + p.y * 6.)); }
    else if (K == 5) { float f = sin(q.x * 62. + sin(q.y * 9.) * 1.4); o.h = f * .0045 + on(vec3(q * 220., 1.)) * .0012; o.c = A * (.6 + .3 * f * .5 + .4 * n); o.r = .32 + .4 * n; float w = smoothstep(.45, .7, on(vec3(q.x * 40., q.y * 5. + 3., 2.))); o.c *= 1. - .35 * w; o.r = mix(o.r, .14, w); }
    else if (K == 6) { float row = q.y * 15. + on(vec3(q.x * 14., 1., 4.)) * 1.6, f = fract(row), id = floor(row), s = on(vec3(q.x * 170. + id * 31., row * 1.6, id)); o.h = (1. - f) * smoothstep(0., .22, f) * .010 + s * .006; o.c = mix(A * .16, mix(A, B, .5) * .80, s * .8 + (1. - f) * .25) * (.7 + .5 * n); o.r = .92; }
    else if (K == 7) { vec2 r = q * vec2(5.2, 7.); r.x += step(1., mod(r.y, 2.)) * .5; vec2 f = fract(r); float l = min(min(f.x, 1. - f.x) * 1.35, min(f.y, 1. - f.y)); o.h = smoothstep(0., .13, l) * .016 + g * .0009; o.c = A * (.66 + .5 * n) * (.4 + .6 * smoothstep(0., .09, l)); o.m = .88; o.r = .36 + .24 * n; }
    else if (K == 8) { vec2 s = vec2(1., 1.732), r = q * 7.5, a = mod(r, s) - s * .5, b = mod(r - s * .5, s) - s * .5, h = dot(a, a) < dot(b, b) ? a : b; vec2 w = abs(h); float d = .5 - max(w.x, dot(w, normalize(s))); o.h = smoothstep(0., .34, d) * .020 + sin(d * 46.) * .0012; o.c = mix(B * .5, A * (.6 + .7 * n), smoothstep(0., .12, d)); o.c = mix(o.c, C * .55, smoothstep(.52, .75, on(p * 17.)) * (1. - smoothstep(.02, .22, d))); o.r = .30 + .35 * g; }
    else if (K == 9) { vec2 r = q * 11.; float a = sin(r.x * 1.9 + sin(r.y * 1.6) * 2.1), b = sin(r.y * 2.3 + sin(r.x * 1.3) * 1.9), l = ol(a - b * .7, .20) + ol(a + b * .9, .13) * .7; l = min(1., l); float f = fract(q.y * 7.5); o.h = f * (1.-smoothstep(.9, 1., f)) * .009 + l * .0045; o.c = mix(B * (.5 + .4 * n), C * (.75 + .5 * n), l) * (.5 + .5 * smoothstep(0., .06, f)); o.m = .95; o.r = mix(.24, .34, l) + .1 * n; }
    else if (K == 10) { float y = q.y * 8.5, f = fract(y), z = abs(fract(q.x * 11. + step(1., mod(y, 2.)) * .5) - .5) * 2., cr = step(f, .30 + (1. - z) * .55); o.h = cr * .013 + (1. - f) * .003; o.c = mix(B * (.3 + .5 * n), C * (.6 + .55 * n) * mix(1., .62, step(f, .12)), cr); o.m = cr * .96; o.r = mix(.85, .26 + .2 * n, cr); float j = length(vec2((z - .0) * .5, f - .22)); o.e = vec3(1.5, .10, .06) * (1. - smoothstep(.05, .11, j)) * step(.5, oh(vec3(floor(y), floor(q.x * 11.), 2.))); }
    else if (K == 11) { float s = q.y * 5.4 + abs(q.x) * 4.6 + .15, f = fract(s), r = sin(f * 3.1416), k = smoothstep(.46, .62, r); o.h = k * pow(r, .5) * .030 + g * .0015; float ve = ol(on(p * 26.) - .5, .05); o.c = mix(A * (.22 + .8 * n), B * (.34 + .55 * n), k); o.r = mix(.24, .5, k); o.e = C * (1. - k) * (ve * 1.0 + .05) * (.7 + .5 * sin(t * 2.2 - q.y * 9.)); }
    else if (K == 12) { vec3 v = ovo(q * 10.); float e = v.y - v.x; o.h = (v.z * .016 + .004) * smoothstep(0., .10, e); o.c = mix(A, vec3(.85, .96, 1.), v.z * .55) * (.6 + .45 * n); o.r = .08 + .12 * n; o.m = .15; o.e = A * (.07 + .35 * (1. - smoothstep(.0, .06, e))); }
    else if (K == 13) { float y = q.y * 21. + sin(q.x * 9.) * .9, f = fract(y); o.h = smoothstep(0., .2, f) * (1. - f * .4) * .007 + on(vec3(q * 260., 1.)) * .0010; o.c = A * (.55 + .7 * on(vec3(floor(y), q.x * 6., 2.))) * (.4 + .6 * smoothstep(0., .14, f)); o.c = mix(o.c, B * .45, smoothstep(.5, .8, n) * .7); o.r = .93; }
    else if (K == 14) { float s = q.x * 52. + sin(q.y * 21.) * 1.7 + on(p * 22.) * 3., f = sin(s); o.h = f * .008 + g * .002; o.c = A * (.45 + .45 * n + .3 * f); o.c = mix(o.c, B, smoothstep(.55, .8, on(p * 12.)) * .5); o.r = .9; float k = 1. - smoothstep(.0, .13, ovo(q * 6.).x); o.e = C * k * .9; }
    else if (K == 15) { float d = on(vec3(q.x * 26., q.y * 3.5, 1.)); o.h = d * .012; o.c = mix(A, B, d) * (.85 + .25 * n); o.r = .28 + .15 * n; o.e = C * .07 * (.4 + d); }
    else { vec2 r = q * vec2(17., 13.); r.x += step(1., mod(r.y, 2.)) * .5; vec2 f = fract(r) - vec2(.5, 0.); float d = length(vec2(f.x, f.y * .8)); o.h = (1. - f.y) * smoothstep(0., .15, f.y) * .009 * (1.-smoothstep(.35, .75, abs(f.x) * 1.4)); o.c = mix(A, B, oh(vec3(floor(r), 3.)) * .6) * (.45 + .6 * (1. - smoothstep(.30, .62, d)) + .2 * n); o.r = .30 + .25 * n; o.m = .35; }
    return o;
  }`;
/* Corte de cada armadura no manequim. head: material do capuz, quando é outro · dye: pano na cor da placa. hem: até onde o peito desce · wave: recorte da barra · neck: altura da gola · arm: até onde a manga cobre (0..1 do braço)
   shin: caneleira · cloth: quanto o pano que sobra pega a cor da peça · fat: quanto a peça engorda o corpo · plate: canela com outro material */
export const BODY_CUT = {
  gibao_couro:       { pat: 'leather', hem: -.10, wave: [0, 0], neck: .50, arm: .30, shin: 'bandage', cloth: .55, fat: .006 },
  couraca_aco:       { pat: 'steel', hem: -.05, wave: [.03, 14], neck: .50, arm: .42, shin: 'steel', cloth: .5, fat: .010 },
  couraca_artesao:   { pat: 'patch', hem: -.09, wave: [0, 0], neck: .49, arm: .5, shin: 'patch', cloth: .6, fat: .010 },
  peitoral_ossos:    { pat: 'bone', hem: .06, wave: [.05, 9], neck: .50, arm: .0, shin: 'bone', head: 'bandage', cloth: .75, fat: .010 },
  couraca_ignea:     { pat: 'lava', hem: -.10, wave: [.05, 11], neck: .51, arm: .8, shin: 'lava', cloth: .8, fat: .013 },
  batina_encharcada: { pat: 'wet', hem: -.95, wave: [.05, 17], neck: .52, arm: 1, shin: '', cloth: .85, fat: .004 },
  couraca_troll:     { pat: 'fur', hem: -.22, wave: [.06, 23], neck: .53, arm: .75, shin: 'fur', cloth: .7, fat: .016 },
  leg_urso:          { pat: 'fur', hem: -.26, wave: [.07, 19], neck: .53, arm: .85, shin: 'fur', cloth: .75, fat: .018 },
  fac_bastiao:       { pat: 'stone', hem: -.12, wave: [-.045, 9], neck: .52, arm: .6, shin: 'stone', cloth: .7, fat: .016 },
  casco_lodo:        { pat: 'scute', hem: -.13, wave: [.05, 8], neck: .51, arm: .7, shin: 'scute', cloth: .75, fat: .016 },
  couraca_real:      { pat: 'filigree', hem: -.07, wave: [.05, 7], neck: .51, arm: .7, shin: 'filigree', cloth: .85, fat: .012 },
  couraca_mestre:    { pat: 'scales', hem: -.14, wave: [.045, 10], neck: .52, arm: .75, shin: 'steel', head: 'steel', cloth: .8, fat: .013 },
  couraca_coroas:    { pat: 'crowns', hem: -.16, wave: [-.05, 13], neck: .51, arm: .7, shin: 'crowns', head: 'leather', cloth: .85, fat: .012 },
  couraca_ysgarth:   { pat: 'flesh', hem: -.06, wave: [.07, 6], neck: .51, arm: .8, shin: 'flesh', head: 'scales', dye: 1, cloth: .85, fat: .014 }
};
export const GLOVE_PAT = { manoplas: 'steel', garras_cripta: 'bone', luvas_basalto: 'lava', leg_geada: 'ice', leg_coveiro: 'bandage', fac_luvas_cinza: 'leather', fac_garras: 'fur', dedos_raiz: 'bark', manopla_real: 'filigree', luvas_cera: 'wax', garras_devorador: 'scales', luvas_ysgarth: 'flesh', luvas_filigrana: 'filigree' };
// fora do online as peças não têm nome, só degrau: cada degrau empresta a forma de uma das peças acima
const OLD = ['gibao_couro', 'couraca_aco', 'couraca_artesao', 'couraca_ignea', 'casco_lodo', 'couraca_real'], OLDG = ['leg_coveiro', 'manoplas', 'manoplas', 'luvas_basalto', 'garras_devorador', 'manopla_real'], OLDC = ['fac_capuz', 'fac_manto_vigilia', 'veu_cripta', 'manto_brasa', 'manto_folhas', 'manto_real'];
export const armorId = a => !a ? '' : BODY_CUT[a.id] ? a.id : OLD[Math.min(5, a.tier || 0)];
export const gloveId = g => !g ? '' : GLOVE_PAT[g.id] ? g.id : OLDG[Math.min(5, g.tier || 0)];
export const cloakId = c => !c ? '' : CAPE_CUT[c.id] ? c.id : OLDC[Math.min(5, c.tier || 0)];

const col = c => new THREE.Color(c || '#888888');
function program(ak, gk) {
  const c = BODY_CUT[ak], f = x => Number(x).toFixed(4), P = n => GEAR_PAT[n]; return `
  uniform vec3 oA, oB, oC, oGA, oGB, oGC; uniform vec4 oX, oY, oK; uniform float oSk; uniform float oHelm, oT, oDim; varying vec3 vO; varying float vHd; float oH = 0.; vec3 oE = vec3(0.);
  void outfit(inout vec3 col, inout float rou, inout float met){
    col *= oDim; vec3 p = vO; float ax = abs(p.x), hd = step(.5, vHd), armY = step(.30, p.y), up = 1. - hd, R = length(p.xz); vec3 base = col; float lum = dot(base, vec3(.3, .59, .11)), ang = atan(p.x, p.z), tl = (ax - oX.x) / max(.01, oX.z - oX.x); bool isArm = armY > .5 && ax > oX.x;
    ${c ? `
    // pano que sobra do corpo: pega a cor da peça, menos a pele (mãos e rosto)
    float skin = max(step(oX.z - .02, ax) * armY, hd); col = mix(col, ${c.dye ? 'oA' : 'oB'} * (.25 + lum * 3.2), ${f(c.cloth)} * (1. - skin));
    float d = -1.; vec2 q; int part = 0;
    if (hd > .5) { float top = oY.w, br = oY.z + (top - oY.z) * .50, face = max(ax - .088, max(p.y - br - .02, .045 - p.z)); d = oHelm > .5 ? min(face, p.y - oY.z - .035) : -1.; q = vec2(ang * .16, p.y); part = 3; }
    else if (isArm) { d = ${c.arm > 0 ? `min(${f(c.arm)} - tl, 9.) * (oX.z - oX.x)` : '-1.'}; q = vec2(atan(p.y - .47, p.z) * .07, ax * 1.0); part = 1; }
    else if (p.y > oY.x + .10) { float hem = ${f(c.hem)} + ${f(Math.abs(c.wave[0]))} * ${c.wave[0] < 0 ? `step(.5, fract(ang * ${f(c.wave[1] / 6.2832)}))` : `abs(sin(ang * ${f(c.wave[1] / 2)}))`}, nr = length(vec2(ax, p.z * 1.1)) - .098 - .035 * smoothstep(.0, .10, p.z), nk = p.y < .455 - .035 * (1.-smoothstep(.0, .09, ax)) * step(0., p.z) ? 1. : nr; d = min(min(p.y - hem, nk), R < .34 ? 1. : -1.); q = vec2(ang * .17, p.y); }
    ${c.shin ? `else { d = min(oY.x + .09 - .30 * oSk - p.y, 9.); float lt = clamp((p.y - oY.y) / (oY.x - oY.y), 0., 1.), lx = ax - mix(oK.z, oK.x, lt), lr = length(vec2(lx, p.z - mix(oK.w, oK.y, lt))); d = min(d, .100 + .14 * (1. - smoothstep(oY.y - .02, oY.y + .10, p.y)) * step(0., p.z) - lr); q = vec2(atan(lx * sign(p.x), p.z) * .075, p.y); part = 2; }` : ''}
    if (d > 0.) {
      float w = max(fwidth(d), 1e-4), k = smoothstep(0., w * 1.5, d); OM o;
      if (part == 2) o = opat(${P(c.shin || 'bandage')}, q, p, oA, oB, oC, oT); ${c.head ? `else if (part == 3) o = opat(${P(c.head)}, q, p, ${c.dye ? 'oA, oA * 1.6' : 'oB, oA'}, oC, oT);` : ''} else o = opat(${P(c.pat)}, q, p, oA, oB, oC, oT);
      ${ak === 'peitoral_ossos' || ak === 'couraca_ysgarth' ? 'if (part == 0) { float st = ol(ax, .026) * step(0., p.z); o.c = mix(o.c, oA * .95, st); o.h = mix(o.h, .026, st); o.r = mix(o.r, .5, st); o.e *= 1. - st; }' : ''}
      ${ak === 'couraca_aco' || ak === 'couraca_real' ? 'if (part == 0 && p.y > .17) { float rd = (1.-smoothstep(.0, .10, ax)) * step(0., p.z); o.h = rd * .020 + .008 * smoothstep(.17, .19, p.y); }' : ''}
      ${ak === 'gibao_couro' ? 'if (part == 0 && p.z > 0. && ax < .034) { float y = fract(p.y * 17.), x = p.x / .034, lc = ol(abs(x) - abs(y * 2. - 1.), .22); o.c = mix(oB * .30, oC, lc); o.h = lc * .008 - .004; }' : ''}
      ${ak === 'batina_encharcada' ? 'if (part == 0 && p.z > 0. && ax < .055) { float dv = abs(fract(p.y * 6.) - .5) * 2., m2 = ol(ax / .055 - (1. - dv) * .75, .16) + step(.86, ax / .055); o.c = mix(oA * .55, oC * 1.1, min(1., m2)); o.m = min(1., m2) * .8; o.r = .4; o.h = m2 * .004; }' : ''}
      ${ak === 'leg_urso' ? 'if (part == 0 && p.z > 0.) { float s = (p.x * .8 + p.y * .55) * 1.; for (int i = 0; i < 3; i++) { float l = ol(p.x + (p.y - .30) * .55 - (float(i) - 1.) * .058, .010) * (1.-smoothstep(.06, .13, abs(p.y - .30))); o.e += oC * l * (1.1 + .4 * sin(oT * 2.)); } }' : ''}
      ${ak === 'couraca_troll' ? '{ float ic = smoothstep(.50, .62, on(p * 9.) * .6 + smoothstep(.2, .55, p.y) * .45); OM i2 = opat(12, q, p, oC, oC, oC, oT); o.c = mix(o.c, i2.c, ic); o.r = mix(o.r, i2.r, ic); o.h += ic * i2.h * .6; o.e += i2.e * ic * .25; }' : ''}
      ${ak === 'casco_lodo' ? 'o.r *= .6 + .4 * on(p * 8.);' : ''}
      float rim = ${['fur', 'wet', 'bandage'].includes(c.pat) ? '0.' : '1. - smoothstep(.010, .016, d)'}; if (part == 3) rim = 1. - smoothstep(.010, .017, d);
      o.c = mix(o.c, oC * (.6 + .5 * on(p * 40.)), rim); o.m = mix(o.m, ${['bone', 'fur', 'wet', 'leather', 'flesh'].includes(c.pat) ? '.35' : '.95'}, rim); o.r = mix(o.r, .34, rim); o.h += rim * .003; o.e *= 1. - rim;
      o.c *= 1. + .55 * o.m; col = mix(col, o.c, k); rou = mix(rou, o.r, k); met = mix(met, o.m, k); oH = o.h * k; oE = o.e * k;
    }` : ''}
    ${gk ? `if (isArm && ax > oX.y + .035 && hd < .5) { float d = ax - oX.y - .035 - .02 * abs(sin(atan(p.y - .43, p.z) * 3.)); if (d > 0.) { float k = smoothstep(0., max(fwidth(d), 1e-4) * 1.5, d); vec2 q = vec2(atan(p.y - .43, p.z) * .055, ax * 1.25); OM o = opat(${P(GLOVE_PAT[gk])}, q, p, oGA, oGB, oGC, oT); float rim = 1. - smoothstep(.011, .018, d); o.c = mix(o.c, oGC * .8, rim); o.m = mix(o.m, .85, rim); o.r = mix(o.r, .36, rim); o.h += rim * .005; o.e *= 1. - rim;
      ${gk === 'leg_geada' || gk === 'luvas_cera' ? 'o.e += oGC * smoothstep(oX.z, oX.w, ax) * .5;' : ''} col = mix(col, o.c, k); rou = mix(rou, o.r, k); met = mix(met, o.m, k); oH = o.h * k; oE = o.e * k; } }` : ''}
  }`;
}
/** Veste o corpo. rig: fx/armrig.js (sabe onde estão as juntas) */
export function paintBody(rig, inst, armor, gloves, helm = true) {
  const ak = armorId(armor), gk = gloveId(gloves), key = `${ak}|${gk}`; inst.traverse(o => {
    if (!o.isSkinnedMesh || Array.isArray(o.material)) return; const F = o.__fit ||= { base: o.material }, L = rig.marks; if (!L) return;
    if (!ak && !gk) { if (o.material !== F.base) { o.material.dispose(); o.material = F.base; F.key = ''; } return; }
    if (F.key !== key) {
      if (o.material !== F.base) o.material.dispose(); const b = F.base, m = b.clone(), old = b.onBeforeCompile, bk = b.customProgramCacheKey?.() || ''; F.key = key;
      const u = F.u = { oM: { value: L.M }, oInv: { value: L.inv }, oHi: { value: L.head }, oA: { value: col() }, oB: { value: col() }, oC: { value: col() }, oGA: { value: col() }, oGB: { value: col() }, oGC: { value: col() }, oX: { value: L.X }, oY: { value: L.Y }, oK: { value: L.K }, oSk: { value: L.skirt }, oHelm: { value: 1 }, oDim: { value: rig.dim || 1 }, oT: windU, oFat: { value: BODY_CUT[ak]?.fat || 0 } };
      m.onBeforeCompile = (sh, r) => {
        old?.call(b, sh, r); Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 oM; uniform float oInv, oHi, oFat; varying vec3 vO; varying float vHd;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vO = (oM * vec4(position, 1.)).xyz;
            #ifdef USE_SKINNING
              vHd = dot(skinWeight, vec4(equal(skinIndex, vec4(oHi))));
            #else
              vHd = 0.;
            #endif
            transformed += normalize(normal) * oInv * oFat * smoothstep(-.02, .06, vO.y) * (1.-smoothstep(.50, .56, vO.y)) * (1.-smoothstep(.22, .34, abs(vO.x))) * (1. - vHd);`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GEAR_GLSL + program(ak, gk))
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\noutfit(diffuseColor.rgb, roughnessFactor, metalnessFactor);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = oBump(normal, -vViewPosition, oH);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += oE;');
      };
      m.customProgramCacheKey = () => bk + 'veste:' + key; o.material = m;
    }
    const u = F.u, a = armor || {}, g = gloves || {}; u.oA.value.set(a.plate || a.color || '#888'); u.oB.value.set(a.color || '#555'); u.oC.value.set(a.trim || '#a8894f'); u.oGA.value.set(g.plate || g.color || '#888'); u.oGB.value.set(g.color || '#555'); u.oGC.value.set(g.trim || '#a8894f'); u.oHelm.value = helm && ak ? 1 : 0;
  });
}

// ---------- capas ----------
/* len: comprimento · wide: largura · edge: recorte da barra (0 reta, 1 rasgada, 2 folha, 3 pena, 4 membrana, 5 franja de gelo, 6 dentes) · see: transparência */
export const CAPE_CUT = {
  manto_lobo: { k: 0, len: .80, wide: 1.0, edge: 1 }, manto_folhas: { k: 1, len: .92, wide: 1.0, edge: 2 }, coroa_krag: { k: 2, len: 1.12, wide: 1.12, edge: 0 }, fac_manto_vigilia: { k: 3, len: 1.05, wide: 1.0, edge: 0 },
  fac_capuz: { k: 4, len: .72, wide: .95, edge: 1 }, veu_cripta: { k: 5, len: 1.12, wide: 1.0, edge: 7 }, manto_brasa: { k: 6, len: 1.06, wide: 1.05, edge: 1 }, veu_afogado: { k: 7, len: 1.10, wide: 1.0, edge: 7 },
  fac_sudario: { k: 8, len: 1.10, wide: 1.0, edge: 1 }, manto_nevasca: { k: 9, len: 1.02, wide: 1.1, edge: 5 }, leg_tempestade: { k: 10, len: 1.12, wide: 1.12, edge: 1 }, veu_brejo: { k: 11, len: 1.0, wide: 1.0, edge: 7 },
  manto_real: { k: 12, len: 1.18, wide: 1.15, edge: 0 }, manto_vazio: { k: 13, len: 1.12, wide: 1.12, edge: 6 }, manto_vento: { k: 14, len: 1.12, wide: 1.15, edge: 3 }, manto_ysgarth: { k: 15, len: 1.06, wide: 1.3, edge: 4 },
  manto_joias: { k: 16, len: 1.14, wide: 1.1, edge: 3 }
};
const CAPE_ART = [
  'vec2 q = vec2(v.x * .9, -v.y); OM o = opat(6, q, vec3(q, 1.), A, A * 1.5, C, oT); c = o.c * 1.25; h = o.h; r = .95;',
  'vec2 g = v * vec2(9., 11.); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = fract(g) - vec2(.5, 0.); float id = oh(vec3(floor(g), 1.)), lf = 1. - smoothstep(.30, .52, abs(f.x) + abs(f.y - .45) * .55), vn = ol(f.x, .04) + ol(abs(f.x) - (1. - f.y) * .35, .03) * .5; c = mix(A * .4, mix(A, vec3(.42, .30, .09), step(.72, id)), lf) * (.7 + .7 * id); c *= 1. - vn * .35; h = lf * (1. - f.y) * .012; r = .8;',
  'c = A * (.75 + .4 * n); h = sin(v.x * 40.) * .002; float bd = max(step(.90, v.y), step(.93, abs(v.x - .5) * 2.)); float zz = ol(abs(fract(v.x * 12.) - .5) * 2. - (v.y - .80) * 10., .22) * step(.80, v.y) * step(v.y, .90); c = mix(c, C, max(bd, zz)); m = max(bd, zz) * .8; r = mix(.9, .35, max(bd, zz)); { vec2 g = v * vec2(9., 9.); vec2 f = fract(g) - .5; float er = ol(length(f * vec2(1.6, 1.)), .16) * step(v.y, .16); vec3 wh = vec3(.72, .68, .60); if (v.y < .17) { c = mix(wh * (.7 + .4 * on(vec3(v * 90., 1.))), vec3(.03), er); m = 0.; r = .95; h = on(vec3(v * vec2(160., 40.), 1.)) * .008; } }',
  'c = A * (.75 + .4 * n); vec2 s = (v - vec2(.5, .46)) * vec2(1.5, 1.7); float sh = max(abs(s.x) - .24 + max(0., s.y) * .75, abs(s.y) - .30), ln = ol(sh, .022), tw = max(abs(s.x) - .085, abs(s.y - .03) - .15), cr = max(max(abs(s.x) - .12, abs(s.y + .15) - .04), -(.5 - step(.5, fract(s.x * 12. + .5)) ) * step(s.y, -.15) ); float em = max(ln, max(step(tw, 0.), step(cr, 0.))); float bd = max(step(.94, v.y), step(.94, abs(v.x - .5) * 2.)); em = max(em, bd); c = mix(c, C * 1.1, em); m = em * .75; r = mix(.88, .38, em); h = em * .003;',
  'c = A * (.55 + .8 * on(vec3(v * 13., 2.))); vec2 g = v * vec2(3., 4.); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = fract(g) - .5; float pw = ol(length((f - vec2(0., .10)) * vec2(1., 1.25)), .15); for (int i = 0; i < 4; i++) { float a = (float(i) - 1.5) * .55; pw = max(pw, ol(length(f - vec2(sin(a) * .22, .02 - cos(a) * .20)), .065)); } c = mix(c, C * .8, pw * .7); h = on(vec3(v * 200., 1.)) * .002; r = .92;',
  'float st = on(vec3(v.x * 22., v.y * 3., 1.)); c = A * (.4 + .9 * st); vec2 g = v * vec2(5., 7.); vec2 f = fract(g) - .5; float id = oh(vec3(floor(g), 4.)), ru = max(ol(f.x + (id - .5) * .3, .05) * step(abs(f.y), .3), ol(f.y - f.x * (id * 2. - 1.), .06) * step(abs(f.x), .2)) * step(.45, id); e = C * ru * (.9 + .7 * sin(oT * 1.6 + id * 20.)); al = .78 + .3 * st; r = .95;',
  'float b = on(vec3(v * 6., 1.)) * .6 + on(vec3(v * 17., 3.)) * .4, bu = b + v.y * .42; c = mix(A * (.8 + .4 * n), vec3(.012), smoothstep(.55, .75, bu)); e = C * ol(bu - .80 - .015 * sin(oT * 2.), .045) * 2.6 + C * .5 * smoothstep(.7, .8, bu) * step(.78, on(vec3(v * 60., oT * .4))); if (bu > .82) al = 0.; r = .95; h = b * .006;',
  'vec2 q = v * vec2(.9, 1.); OM o = opat(16, vec2(q.x, -q.y) * 1.3, vec3(q, 1.), A * 1.5, A, C, oT); float s = smoothstep(.0, .6, v.y); c = mix(A * (.7 + .5 * on(vec3(v.x * 30., v.y * 4., 1.))), o.c, .55); h = o.h * .5; r = .22 + .3 * n; float wd = ol(sin(v.x * 34. + sin(v.y * 8. + oT) * .8) * .5, .22) * smoothstep(.35, .7, v.y); c = mix(c, vec3(.05, .16, .07), wd * .8); e = C * .05 * (.5 + .5 * sin(v.y * 22. - oT * 1.3 + v.x * 9.));',
  'c = A * (.9 + .6 * n); vec2 s = (v - vec2(.5, .30)) * vec2(1.05, 1.); float a = atan(s.x, s.y), rr = length(s), sp = abs(fract(a * 14. / 6.2832) - .5) * 2.; float wb = max(ol((1. - sp) , .055), ol(fract(rr * 9. - (1. - abs(sp * 2. - 1.)) * .0 + sp * (1. - sp) * .9) - .05, .055)); c = mix(c, C * .9, wb * .8); e = C * wb * .22; r = .85;',
  'float t0 = smoothstep(.24, .30, v.y); OM o = opat(6, vec2(v.x, -v.y), vec3(v, 1.), vec3(.62, .70, .78), vec3(.92, .96, 1.), C, oT); c = mix(o.c, A * (.8 + .35 * n), t0); h = o.h * (1. - t0); vec2 g = v * vec2(6., 7.); vec2 f = fract(g) - .5; float an = atan(f.x, f.y), sf = ol(abs(fract(an * 6. / 6.2832) - .5) - .5, .10) * step(length(f), .30) * step(.35, oh(vec3(floor(g), 7.))); c = mix(c, vec3(.95), sf * t0); e = vec3(.35, .6, .8) * sf * t0 * .5; r = .8;',
  'float w = on(vec3(v * 5. + vec2(oT * .10, 0.), oT * .08)) * .65 + on(vec3(v * 13. - vec2(oT * .16, 0.), 2.)) * .35; c = mix(A * .45, A * 2.1, w * w * 1.6); h = w * .008; float x = v.x + (on(vec3(v.y * 9., floor(oT * 3.), 1.)) - .5) * .34, fl = step(.55, oh(vec3(floor(oT * 3.), 2., 1.))) * exp(-fract(oT * 3.) * 3.); e = C * vec3(.7, .85, 1.3) * (ol(x - .35, .016) + ol(x - .68, .012)) * fl * 3. + vec3(.25, .4, .9) * w * fl * .35; e += C * step(.965, max(v.y, abs(v.x - .5) * 2.)) * .3; r = .7;',
  'float vi = ol(sin(v.x * 46. + sin(v.y * 7.) * 1.5) * .5, .26); c = mix(A * (.5 + .8 * n), vec3(.10, .17, .05), vi); vec2 g = v * vec2(8., 9.); vec2 f = fract(g) - .5; float id = oh(vec3(floor(g), 1.)), lf = ol(abs(f.x + (id - .5) * .3) * 1.5 + abs(f.y), .22) * step(.5, id); c = mix(c, mix(vec3(.45, .20, .05), vec3(.40, .33, .08), id), lf); h = vi * .006 + lf * .006; e = C * step(.93, id) * ol(length(f), .06) * 1.4; r = .9;',
  'c = A * (.8 + .5 * n); vec2 g = v * vec2(5., 6.); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = fract(g) - .5; float fd = max(ol(length(f * vec2(2.2, 1.) - vec2(0., -.05)), .22), max(ol(length((vec2(abs(f.x) - .13, f.y - .02)) * vec2(1.6, 1.)), .10), ol(f.y - .10, .03) * step(abs(f.x), .16))); float bd = max(smoothstep(.86, .87, v.y), smoothstep(.88, .89, abs(v.x - .5) * 2.)), in2 = ol(sin(v.x * 60.) * .35 - (v.y - .93) * 9., .25) * step(.87, v.y); float au = max(fd * step(v.y, .84), bd * (1. - in2 * .7)); c = mix(c, C * 1.05, au); m = au * .85; r = mix(.92, .32, au); h = au * .004;',
  'vec2 s = v - vec2(.5, .48); float rr = length(s), a = atan(s.x, s.y) + 1.6 / (rr + .12) + oT * .15, sw = on(vec3(cos(a) * 3., sin(a) * 3., rr * 9.)); c = vec3(.004, .002, .010); e = mix(vec3(.16, .03, .32), C * vec3(1., .25, .2), (1.-smoothstep(.0, .35, rr))) * sw * sw * (1.-smoothstep(.1, .75, rr)) * 1.5; float st = step(.987, oh(vec3(floor(v * vec2(70., 80.)), 1.))); e += vec3(.9, .8, 1.) * st * (.5 + .5 * sin(oT * 3. + v.x * 50.)); r = 1.; if (v.y > .90) { c = vec3(.72, .66, .55); e *= 0.; r = .5; }',
  'float s = on(vec3(v.x * 26. + sin(v.y * 6. - oT * .8) * 1.2, v.y * 2.2 - oT * .35, 1.)); vec2 g = v * vec2(10., 6.); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = fract(g) - vec2(.5, 0.); float fe = 1. - smoothstep(.25, .5, abs(f.x)), vn = ol(f.x, .03); c = mix(A * .5, A * 1.35, s) * (.55 + .5 * (1. - f.y) * fe) * (1. - vn * .3); h = (1. - f.y) * fe * .008; e = C * smoothstep(.66, .85, s) * .45; al = .80 + .2 * fe; r = .7;',
  'vec2 s = vec2((v.x - .5) * 1.1, v.y + .10); float a = atan(s.x, s.y), rb = abs(fract(a * 3.6 + .5) - .5) / 3.6 * length(s) * 2., bn = 1. - smoothstep(.010, .022, rb); float ve = ol(on(vec3(v * 13., 1.)) - .5, .035); c = mix(A * (.55 + .5 * n), B * .8, ve * .6); c = mix(c, C * (.65 + .5 * n), bn); h = bn * .014; e = vec3(1., .16, .10) * (1. - bn) * (.05 + ve * .16) * (.7 + .3 * sin(oT * 2.)); r = mix(.38, .55, bn);',
  'c = A * (.7 + .7 * n); vec2 g = v * vec2(6., 7.); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = fract(g) - .5; float id = oh(vec3(floor(g), 2.)), d = abs(f.x) * 1.2 + abs(f.y), ge = 1. - smoothstep(.15, .17, d), st = ol(d - .20, .05), nt = ol(abs(f.x) * 1.2 + abs(f.y) - .5, .03); vec3 jw = id < .34 ? vec3(.75, .05, .10) : id < .67 ? vec3(.06, .55, .28) : vec3(.10, .28, .85); float fa = .55 + .75 * step(0., f.x * f.y) + .5 * step(f.y, -abs(f.x)); c = mix(c, C, max(st, nt * .7)); m = max(st, nt * .7) * .8; c = mix(c, jw * fa, ge); e = jw * ge * (.25 + .5 * pow(max(0., sin(oT * 1.7 + id * 40.)), 8.)); h = ge * (.16 - d) * .06 + st * .004; r = mix(mix(.9, .35, st), .08, ge); float bd = step(.92, abs(v.x - .5) * 2.); c = mix(c, C, bd); m = max(m, bd * .8);'
];
const EDGE = ['0.', '.10 * on(vec3(v.x * 17., 1., 2.)) + .05 * on(vec3(v.x * 60., 3., 2.))', '.055 * abs(sin(v.x * 28.3))', '.07 * (1. - abs(sin(v.x * 15.7)))', '.17 * (1. - pow(abs(fract(v.x * 4.) - .5) * 2., 1.6)) * .75', '.11 * abs(fract(v.x * 13.) * 2. - 1.)', '.085 * abs(fract(v.x * 11.) * 2. - 1.)', '.30 * step(.42, on(vec3(floor(v.x * 9.), 1., 2.))) * on(vec3(floor(v.x * 9.), 5., 2.)) + .05 * on(vec3(v.x * 50., 1., 2.))'];
export function capeMat(cloak) {
  const id = cloakId(cloak), d = CAPE_CUT[id], m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85, metalness: 0, side: THREE.DoubleSide, alphaTest: .5 }), u = { cA: { value: col(cloak.color) }, cB: { value: col(cloak.plate) }, cC: { value: col(cloak.trim) }, oT: windU };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCape;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCape = vec2(uv.x, 1. - uv.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCape; uniform vec3 cA, cB, cC; uniform float oT; float cH; vec3 cE; ${GEAR_GLSL}`)
      .replace('#include <alphatest_fragment>', `float cm = 0., cr = .85; { vec2 v = vCape; vec3 A = cA, B = cB, C = cC, c = A, e = vec3(0.); float h = 0., m = 0., r = .85, al = 1., n = on(vec3(v * 9., 1.)); ${CAPE_ART[d.k]} if (v.y > 1. - (${EDGE[d.edge]})) al = 0.; if (al < .02) discard; if (al < .98 && al < oh(vec3(floor(gl_FragCoord.xy), 1.)) ) discard; diffuseColor.rgb = c; diffuseColor.a = 1.; cm = m; cr = r; cH = h; cE = e; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cr;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cm;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = oBump(normal, -vViewPosition, cH * (gl_FrontFacing ? 1. : -1.));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cE;');
  };
  m.customProgramCacheKey = () => 'capa:' + id; m.userData.cape = d; return m;
}
