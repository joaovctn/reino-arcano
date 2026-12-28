// Efeitos visuais das classes de arma: rastro da lâmina, crescentes, flechas, selos no chão, correntes… (v59.8)
// @imports-begin
import * as THREE from 'three';
import { camera, scene } from '../core/engine.js';
import { player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { buildArrow } from './armrig.js';
import { glow } from './particles.js';
import { V } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { RICH, RICH_END, aether } from './aether.js';
import { magicPulse } from './magiclight.js';
import { boneSkull, buildKnife } from './arsenal.js';
// @imports-end
// REGRAS DESTE ARQUIVO:
//  • tudo é "piscina" (pool): as malhas são criadas uma vez e reaproveitadas. Criar e destruir geometria no
//    meio da luta gera lixo de memória e engasgo;
//  • a forma vem do shader (ruído, degradê, borda fina), não de anel liso de cor chapada;
//  • cor acima de 1.0 "estoura" no bloom: só o fio do golpe passa de 1, o resto fica escuro.
const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+3.7)*.3+ns(p*4.3+9.1)*.15; }`;
const VS = 'varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }';
const mk = (fs, uniforms, add = true) => new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color() }, k: { value: 0 }, t: { value: 0 }, ...uniforms }, vertexShader: VS, fragmentShader: `uniform vec3 color; uniform float k,t; varying vec2 vUv; varying vec3 vN, vW; ${NOISE}\n${add ? fs.replace(/\}\s*$/, RICH_END + ' }') : fs}`, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, ...(add ? RICH : {}) });

const root = new THREE.Group(); root.name = 'classfx'; let inScene = false, warm = 3, clock = 0;
const pool = (n, make) => Array.from({ length: n }, () => { const m = make(); m.visible = false; m.frustumCulled = false; root.add(m); return { m, life: 0, max: 1 }; });
const take = p => { let b = p[0]; for (const x of p) { if (x.life <= 0) return x; if (x.life < b.life) b = x; } return b; };

// ---------- crescente (a "lâmina de ar") ----------
const arcGeo = (() => { const n = 40, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * Math.PI * 1.25, w = Math.sin(i / n * Math.PI); for (const s of [0, 1]) { const r = s ? 1 : 1 - .42 * Math.pow(w, .8); pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); uv.push(i / n, s); } if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
const arcs = pool(12, () => { const m = new THREE.Mesh(arcGeo, mk(`uniform float flip,fire; void main(){ float u=flip>.5?1.-vUv.x:vUv.x, head=k*1.7, d=head-u;
  float a=smoothstep(0.,.06,d)*(1.-smoothstep(.25,1.05,d)); float s=fbm(vec2(u*5.-t*3.,vUv.y*9.)); float edge=smoothstep(.80,.97,vUv.y)*(1.-smoothstep(.985,1.,vUv.y));
  float body=pow(vUv.y,2.4)*smoothstep(.28,.75,s+vUv.y*.25); if(fire>.5) body=pow(vUv.y,1.1)*smoothstep(.35,.7,fbm(vec2(u*7.,vUv.y*3.-t*6.))+vUv.y*.2);
  a*=1.-smoothstep(.55,1.,k); vec3 c=mix(color,vec3(1.,.97,.9),edge*.75); gl_FragColor=vec4(c*(edge*2.6+body*(fire>.5?1.5:.75))*a,1.); }`, { flip: { value: 0 }, fire: { value: 0 } })); return m; });
export function crescent(pos, yaw, { r = 2.4, color = '#ffd9a0', tilt = 0, life = .28, fly = 0, flip = false, y = 1.2, fire = false, grow = .12, pitch = 0 } = {}) {
  const a = take(arcs), m = a.m; a.life = a.max = life; a.fly = fly; a.r = r; a.grow = grow; a.dir = V(-Math.sin(yaw), 0, -Math.cos(yaw)); m.position.set(pos.x, pos.y + y, pos.z); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = yaw + Math.PI; m.rotation.x = pitch; m.rotation.z = tilt; m.scale.setScalar(r); m.visible = true;
  magicPulse(pos, color, .28, .22); const u = m.material.uniforms; u.color.value.set(color); u.flip.value = flip ? 1 : 0; u.fire.value = fire ? 1 : 0; u.k.value = 0;
}

// ---------- rastro preso à lâmina de verdade ----------
const TN = 40;
function makeTrail() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TN * 4), 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); const idx = []; for (let i = 0; i < TN - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
  const m = new THREE.Mesh(g, mk('void main(){ float a=pow(1.-vUv.x,1.6), s=fbm(vec2(vUv.x*7.,vUv.y*11.)); float e=smoothstep(.86,1.,vUv.y); gl_FragColor=vec4(mix(color,vec3(1.),e*.6)*(e*1.9+vUv.y*vUv.y*smoothstep(.25,.7,s)*.7)*a*k,1.); }')); m.frustumCulled = false; m.visible = false; root.add(m); return { m, pts: [] }; }
const trails = [makeTrail(), makeTrail()];
export function feedTrail(i, base, tip, on, color) {
  const tr = trails[i]; if (color) tr.m.material.uniforms.color.value.set(color); if (!on) return; const last = tr.pts[0];
  if (last && last.t.distanceTo(tip) > 4) tr.pts.length = 0; // teleporte: não estica o rastro pelo mapa
  if (last) { const n = Math.min(4, Math.floor(last.t.distanceTo(tip) / .3)), pr = tr.pts[1]; for (let j = 1; j <= n; j++) { const q = j / (n + 1), p = { b: last.b.clone().lerp(base, q), t: last.t.clone().lerp(tip, q), age: 0 }; if (pr) { const c = last.t.clone().sub(pr.t).multiplyScalar(.5).add(last.t).lerp(p.t, .5 + q * .5); p.t.lerp(c, .5 * Math.sin(q * Math.PI)); } tr.pts.unshift(p); } }
  tr.pts.unshift({ b: base.clone(), t: tip.clone(), age: 0 }); if (tr.pts.length > TN) tr.pts.length = TN;
}
function updateTrails(dt) { for (const tr of trails) { for (const p of tr.pts) p.age += dt; while (tr.pts.length && tr.pts[tr.pts.length - 1].age > .17) tr.pts.pop(); const n = tr.pts.length; tr.m.visible = n > 1; if (n < 2) continue; const P = tr.m.geometry.attributes.position, U = tr.m.geometry.attributes.uv; for (let i = 0; i < n; i++) { const p = tr.pts[i]; P.setXYZ(i * 2, p.b.x, p.b.y, p.b.z); P.setXYZ(i * 2 + 1, p.t.x, p.t.y, p.t.z); const a = Math.min(1, p.age / .17); U.setXY(i * 2, a, 0); U.setXY(i * 2 + 1, a, 1); } P.needsUpdate = U.needsUpdate = true; tr.m.geometry.setDrawRange(0, (n - 1) * 6); tr.m.material.uniforms.k.value = 1; } }

// ---------- marcas no chão ----------
const DECALS = { rune: 0, crack: 1, vortex: 2, ice: 3, mark: 4 };
const flat = new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2);
const DFS = `uniform int kind; uniform float fade; void main(){ vec2 p=vUv*2.-1.; float r=length(p), an=atan(p.y,p.x); if(r>1.) discard; vec3 c=color; float a=0.; vec3 dark=vec3(0.); float da=0.;
  if(kind==0){ float s=t*.5; float ring=(1. - smoothstep(.0, .02,abs(r-.94)))+(1. - smoothstep(.0, .014,abs(r-.80)))+(1. - smoothstep(.0, .012,abs(r-.46))); float seg=an*7.6394+s*3.; vec2 g=vec2(fract(seg),(r-.80)/.14); float id=floor(mod(seg,48.)); vec2 c4=floor(g*vec2(4.,5.)); float gl=step(.22,g.x)*step(g.x,.78)*step(.2,g.y)*step(g.y,.82)*step(.52,h21(vec2(id*1.7+c4.x,c4.y+id*.31)));
    float tri=0.; for(int i=0;i<2;i++){ float o=float(i)*3.14159+s; float q=3.14159*2./3.; float m=mod(an+o,q)-q*.5; tri+=(1. - smoothstep(.0, .016,abs(r*cos(m)-.40))); } tri*=step(r,.80); a=ring*.9+gl*.5+tri*.8+.07*(1. - smoothstep(.2, 1.,r)); a*=smoothstep(0.,.18,k+ .0)*step(fract(an/6.2832+.5),k*5.); }
  if(kind==1){ float w=9.; vec2 q=p*3.2+fbm(p*4.)*.7; vec2 i0=floor(q); float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=i0+vec2(x,y); vec2 o=g+vec2(h21(g),h21(g+7.7)); float d=length(q-o); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; } float cr=1.-smoothstep(.0,.11*(1.-r*.6),d2-d1); cr*=(1.-smoothstep(k*6.-.1,k*6.+.1,r))*(1.-smoothstep(.75,1.,r+fbm(p*6.)*.25)); float heat=pow(1.-k,2.2); a=cr*heat*2.4; da=cr*.85+.38*(1.-smoothstep(.1,.85,r)); dark=vec3(.02,.014,.01);  { float hot=fbm(p*7.+vec2(-t*.6,t*.4)); a*=.25+1.3*smoothstep(.32,.70,hot); }}
  if(kind==2){ float sw=an+3.2/(r+.18)-t*2.6; float f=fbm(vec2(sw*1.4,r*5.-t*1.2)); float arm=pow(.5+.5*sin(sw*3.+f*4.),2.6); a=arm*smoothstep(.12,.45,r)*(1.-smoothstep(.72,1.,r+f*.18))*1.35+(1. - smoothstep(.0, .05,abs(r-.24)))*1.4; float claro=smoothstep(.2,.36,dot(color,vec3(.21,.72,.07))); da=(1.-smoothstep(.55,1.,r+f*.2))*mix(1.,.34*f,claro); a*=mix(1.,.55+.7*f,claro); dark=mix(vec3(.012,.0,.022),vec3(.16,.13,.10),claro); }
  if(kind==3){ float f=fbm(p*5.); float ray=pow(abs(sin(an*6.+f*2.)),14.)*(1. - smoothstep(.1, 1.,r)); float v=(1. - smoothstep(.0, .06,abs(fract(r*3.+f*.6)-.5)-.02)); a=(ray*1.2+v*.25+.22*f)*(1.-smoothstep(.7,1.,r+f*.2)); da=.35*(1.-smoothstep(.5,.95,r+f*.2)); dark=vec3(.35,.55,.7); }
  if(kind==4){ float ring=(1. - smoothstep(.0, .016,abs(r-.95)))+(1. - smoothstep(.0, .01,abs(r-.88))); float ta=abs(mod(an+.7854,1.5708)-.7854); float tick=(1.-smoothstep(.0,.012+.06*(r-.72)/.16,ta))*smoothstep(.70,.74,r)*(1.-smoothstep(.86,.88,r))*.8; float em=fbm(p*6.+vec2(t*.5,-t*.7)); ring*=.55+.9*em; float sweep=(1. - smoothstep(.0, .02,abs(r-fract(k*3.)*.9)))*.6; a=ring+tick*.9+sweep+.07; }
  a*=fade; da*=fade; float al=clamp(da,0.,1.); gl_FragColor=vec4(dark*al+c*a, al); }`;
const decals = pool(9, () => { const m = new THREE.Mesh(flat, mk(DFS, { kind: { value: 0 }, fade: { value: 1 } }, false)); Object.assign(m.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); return m; });
const _n = V(), _u = V(0, 1, 0);
export function decal(kind, pos, r, life, color, follow = false) {
  const d = take(decals), m = d.m; d.life = d.max = life; d.follow = follow; const s = Math.min(r, 3), gx = groundY(pos.x + s, pos.z) - groundY(pos.x - s, pos.z), gz = groundY(pos.x, pos.z + s) - groundY(pos.x, pos.z - s); // deita a marca no morro
  _n.set(-gx, 2 * s, -gz).normalize(); m.quaternion.setFromUnitVectors(_u, _n); m.position.set(pos.x, groundY(pos.x, pos.z) + .13, pos.z); m.scale.setScalar(r); m.visible = true; const u = m.material.uniforms; u.kind.value = DECALS[kind]; u.color.value.set(color); u.k.value = 0; u.fade.value = 1; return d;
}

// ---------- redoma / explosão esférica ----------
const sph = new THREE.SphereGeometry(1, 32, 20);
const domes = pool(3, () => new THREE.Mesh(sph, mk(`uniform float mode,fade; void main(){ vec3 e=normalize(cameraPosition-vW); float f=pow(1.-abs(dot(normalize(vN),e)),mode>.5?2.:2.6); vec2 q=vec2(vUv.x*26.,vUv.y*13.); vec2 h=vec2(q.x+mod(floor(q.y),2.)*.5,q.y); vec2 c=abs(fract(h)-.5); float hex=smoothstep(.42,.5,max(c.x,c.y)); float n=fbm(vUv*vec2(9.,6.)+t*.7); float a=f*(.8+.5*n)+hex*.22*(.35+.65*smoothstep(.45,.75,n)); if(mode>.5) a=f*1.2+smoothstep(.45,.7,fbm(vUv*vec2(12.,8.)-t*2.))*.55; gl_FragColor=vec4(color*a*fade,1.); }`, { mode: { value: 0 }, fade: { value: 1 } })));
export function dome(pos, r, life, color, { follow = false, burst = false } = {}) { const d = take(domes); d.life = d.max = life; d.follow = follow; d.burst = burst; d.r = r; d.m.position.set(pos.x, pos.y + (burst ? .8 : .9), pos.z); d.m.scale.setScalar(burst ? .2 : r); d.m.visible = true; if (burst) magicPulse(pos, color, Math.max(.5, life), 1.1); const u = d.m.material.uniforms; u.color.value.set(color); if (burst && camera.position.distanceTo(pos) < r * 1.2) u.color.value.multiplyScalar(.16); /* a lente vai ficar dentro dela: cheia, pintava a tela toda */ u.mode.value = burst ? 1 : 0; return d; }

// ---------- projéteis ----------
const streakGeo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, 0, -.5);
const orbMat = c => { const m = mk('void main(){ vec3 e=normalize(cameraPosition-vW); float f=1.-abs(dot(normalize(vN),e)); float n=fbm(vUv*vec2(10.,7.)+vec2(t*2.,-t)); gl_FragColor=vec4(mix(vec3(.015,.0,.03),color*2.6,smoothstep(.35,.95,f+n*.35)),1.); }', {}, false); m.uniforms.color.value.set(c); return m; };
const streakMat = c => { const m = mk('void main(){ float x=abs(vUv.x-.5)*2.; float a=pow(vUv.y,2.)*pow(1.-x,2.2); a*=.6+.7*fbm(vec2(vUv.x*5.,vUv.y*6.-t*9.)); gl_FragColor=vec4(color*a*1.5,1.); }'); m.uniforms.color.value.set(c); return m; };
const shotPool = { arrow: [], dark: [], lance: [], bolt: [], knife: [], skull: [], cut: [] };
// miolo de cada projétil de arma; a frente é +Z
const cores = {
  bolt: () => { const g = new THREE.Group(), a = buildArrow(); a.scale.set(1.5, 1.5, .62); a.position.z = -.3; g.add(a); return g; }, knife: () => { const g = new THREE.Group(), k = buildKnife(2); k.rotation.x = Math.PI / 2; k.position.z = -.1; g.add(k); return g; },
  skull: () => { const g = new THREE.Group(); g.add(boneSkull('#8fe08a')); return g; },
  cut: () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.RingGeometry(.42, .78, 26, 1, -1.15, 2.3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0, -.5), aether(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, .22, .35), transparent: true, side: THREE.DoubleSide }), { soft: 0, scale: 5 })); g.add(m); return g; }
};
export function shotMesh(kind, color, { trail = 1.6, width = .16, size = 1 } = {}) { // empresta um projétil pronto; devolva com freeShot
  let g = shotPool[kind].pop();
  if (!g) {
    g = new THREE.Group(); g.userData.kind = kind; const sm = streakMat(color), s1 = new THREE.Mesh(streakGeo, sm), s2 = new THREE.Mesh(streakGeo, sm); s2.rotation.z = Math.PI / 2; g.userData.streaks = [s1, s2]; g.add(s1, s2);
    if (kind === 'arrow') { const a = buildArrow(); a.position.z = -.6; g.add(a); g.userData.core = a; } else if (cores[kind]) { g.add(g.userData.core = cores[kind]()); if (kind === 'cut') g.userData.core.rotation.z = Math.random() * 6.283; }
    else { const o = new THREE.Mesh(kind === 'lance' ? new THREE.ConeGeometry(.17, 1.7, 7, 6).rotateX(Math.PI / 2) : new THREE.IcosahedronGeometry(.24, 3), orbMat(color)); g.add(o); g.userData.core = o; }
    g.traverse(o => { o.frustumCulled = false; }); root.add(g);
  }
  for (const s of g.userData.streaks) { s.material.uniforms.color.value.set(color); s.scale.set(width, 1, trail); } g.userData.core.material?.uniforms?.color.value.set(color); g.userData.core.scale.setScalar(size); g.visible = true; return g;
}
export function freeShot(g) { if (!g?.userData.kind) return; g.visible = false; shotPool[g.userData.kind].push(g); }
export function spinShot(g, dt) { const c = g.userData.core; const k = g.userData.kind; if (k === 'knife') c.rotation.x += dt * 24; else if (k === 'skull') c.rotation.z = Math.sin(clock * 9) * .35; else if (k === 'dark' || k === 'lance') { c.rotation.z += dt * 9; c.material.uniforms.t.value = clock; } g.userData.streaks[0].material.uniforms.t.value = clock; }

// ---------- chuva de flechas (malha instanciada: 48 flechas = 2 chamadas de desenho) ----------
const RN = 48, rain = []; let rainM = null;
function ensureRain() { if (rainM) return; const src = buildArrow(), parts = src.children.slice(0, 2); rainM = parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, p.material, RN); m.frustumCulled = false; m.visible = false; root.add(m); return m; }); }
const _o = new THREE.Object3D();
export function arrowRain(c, r, n = 40, over = .8) { ensureRain(); for (let i = 0; i < n; i++) { const a = rand(0, 6.283), q = Math.sqrt(Math.random()) * r, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q; if (rain.length >= RN) rain.shift(); rain.push({ x, z, y: groundY(x, z) + 26, gy: groundY(x, z), d: .22 + Math.random() * over, life: 1.5, dx: rv(.10), dz: rv(.10) - .12, s: 1.25 }); } }
function updateRain(dt) { if (!rainM) return; for (let i = rain.length - 1; i >= 0; i--) { const a = rain[i]; if ((a.d -= dt) > 0) continue; if (!a.hit) { a.y -= 62 * dt; if (a.y <= a.gy + .45) { a.y = a.gy + .45; a.hit = true; for (let k = 0; k < 3; k++) glow.add(a.x, a.gy + .1, a.z, rv(3), rand(1, 4), rv(3), .35, .16, .03, [2.4, 2.2, 1.2], [.5, .5, .2], 1, .4, 9); } } else if ((a.life -= dt) <= 0) rain.splice(i, 1); }
  const n = rain.length; for (const m of rainM) { m.visible = n > 0; m.count = n; } for (let i = 0; i < n; i++) { const a = rain[i]; _o.position.set(a.x - a.dx * (a.y - a.gy), a.d > 0 ? -999 : a.y, a.z - a.dz * (a.y - a.gy)); _o.scale.setScalar(a.s * (a.hit ? Math.min(1, a.life * 3) : 1)); _o.lookAt(_o.position.x + a.dx, _o.position.y - 1, _o.position.z + a.dz); _o.translateZ(-.6); _o.updateMatrix(); for (const m of rainM) m.setMatrixAt(i, _o.matrix); } for (const m of rainM) m.instanceMatrix.needsUpdate = true; }

// ---------- correntes de ferro negro ----------
const LN = 180, chains = []; let linkM = null;
function ensureLinks() { if (linkM) return; linkM = new THREE.InstancedMesh(new THREE.TorusGeometry(.10, .030, 6, 10).scale(1, 1.55, 1), new THREE.MeshStandardMaterial({ color: '#2a2233', metalness: .9, roughness: .35, emissive: '#5b21b6', emissiveIntensity: .5 }), LN); linkM.frustumCulled = false; linkM.visible = false; root.add(linkM); }
export function chainTo(e, life = 2.2) { ensureLinks(); for (let i = 0; i < 3; i++) { const a = i * 2.094 + rand(0, 1), r = (e.radius || 1) + 2.2; chains.push({ e, x: Math.cos(a) * r, z: Math.sin(a) * r, life, max: life, h: (e.height || 2) * rand(.4, .75) }); } while (chains.length > 14) chains.shift(); }
const _a = V(), _b = V(), _d = V();
function updateChains(dt) { if (!linkM) return; let n = 0; for (let i = chains.length - 1; i >= 0; i--) { const c = chains[i]; if ((c.life -= dt) <= 0 || !c.e.alive) { chains.splice(i, 1); continue; } const gx = c.e.pos.x + c.x, gz = c.e.pos.z + c.z; _a.set(gx, groundY(gx, gz) - .1, gz); _b.copy(c.e.pos); _b.y += c.h; const grow = Math.min(1, (c.max - c.life) * 6), L = _a.distanceTo(_b), cnt = Math.min(16, Math.ceil(L / .24)); _d.subVectors(_b, _a).divideScalar(L);
  for (let j = 0; j < cnt * grow && n < LN; j++) { const q = j / cnt; _o.position.copy(_a).addScaledVector(_d, q * L); _o.position.y -= Math.sin(q * Math.PI) * .22; _o.quaternion.setFromUnitVectors(_u, _d); _o.rotateY(j % 2 ? Math.PI / 2 : 0); _o.scale.setScalar(Math.min(1, c.life * 4)); _o.updateMatrix(); linkM.setMatrixAt(n++, _o.matrix); } } linkM.count = n; linkM.visible = n > 0; linkM.instanceMatrix.needsUpdate = true; }

// ---------- almas que voam até você ----------
const souls = [];
export function spiritTo(from, color = [2.6, .5, 3.6], delay = 0) { souls.push({ p: from.clone(), v: V(rv(5), rand(3, 7), rv(5)), t: -delay, color }); }
function updateSouls(dt) { for (let i = souls.length - 1; i >= 0; i--) { const s = souls[i]; if ((s.t += dt) < 0) continue; _a.set(player.x, groundY(player.x, player.z) + 1.25, player.z).sub(s.p); const d = _a.length(); if (d < .7 || s.t > 2.4) { souls.splice(i, 1); for (let k = 0; k < 5; k++) glow.add(s.p.x, s.p.y, s.p.z, rv(2), rand(0, 3), rv(2), .35, .3, .05, s.color, [.3, .02, .5], 1, .5, 0); continue; } s.v.lerp(_a.multiplyScalar((8 + s.t * 22) / d), Math.min(1, dt * (3 + s.t * 7))); s.p.addScaledVector(s.v, dt); const w = Math.sin(s.t * 14) * .12; glow.add(s.p.x + w, s.p.y, s.p.z, 0, .4, 0, .42, .42, .04, s.color, [.25, .02, .5], .9, .6, 0); } }

// ---------- agenda: dano e som no instante do impacto, não no do botão ----------
const queue = [];
export function later(sec, fn) { queue.push({ t: sec, fn }); }

export function clearClassFx() { for (const p of [arcs, decals, domes]) for (const x of p) { x.life = 0; x.m.visible = false; } queue.length = souls.length = chains.length = rain.length = 0; for (const tr of trails) { tr.pts.length = 0; tr.m.visible = false; } if (linkM) linkM.visible = false; if (rainM) for (const m of rainM) m.visible = false; }
export function updateClassFx(dt) {
  if (!inScene) { inScene = true; scene.add(root); ensureRain(); ensureLinks(); }
  clock += dt;
  if (warm > 0) { // mostra cada tipo minúsculo por alguns quadros: compila os shaders agora, não no primeiro golpe
    if (warm === 3) { warmList = [arcs[0].m, trails[0].m, decals[0].m, domes[0].m, ...rainM, linkM]; for (const k of ['arrow', 'dark', 'lance']) { const g = shotMesh(k, '#ffffff'); warmList.push(g); } }
    warm--; for (const m of warmList) { m.visible = warm > 0; if (m.count !== undefined) m.count = warm > 0 ? 1 : 0; m.position.set(player.x, -500, player.z); } if (!warm) { for (const g of warmList) if (g.userData.kind) freeShot(g); for (const m of [...rainM, linkM, trails[0].m]) m.position.set(0, 0, 0); } return;
  }
  for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].t -= dt) <= 0) queue.splice(i, 1)[0].fn();
  for (const a of arcs) { if (a.life <= 0) continue; a.life -= dt; const k = 1 - Math.max(0, a.life) / a.max, m = a.m; m.visible = a.life > 0; m.material.uniforms.k.value = k; m.material.uniforms.t.value = clock; m.position.addScaledVector(a.dir, a.fly * dt); m.scale.setScalar(a.r * (1 + a.grow * k)); }
  for (const d of decals) { if (d.life <= 0) continue; d.life -= dt; const m = d.m, u = m.material.uniforms; m.visible = d.life > 0; u.k.value = 1 - Math.max(0, d.life) / d.max; u.t.value = clock; u.fade.value = Math.min(1, d.life / Math.min(.5, d.max * .4)) * Math.min(1, (d.max - d.life) * 8 + .2); if (d.follow) m.position.set(player.x, groundY(player.x, player.z) + .13, player.z); }
  for (const d of domes) { if (d.life <= 0) continue; d.life -= dt; const k = 1 - Math.max(0, d.life) / d.max, u = d.m.material.uniforms; d.m.visible = d.life > 0; u.t.value = clock; u.fade.value = d.burst ? (1 - k) * (1 - k) * 1.6 : Math.min(1, d.life * 2.5) * Math.min(1, (d.max - d.life) * 6) * .55; if (d.burst) d.m.scale.setScalar(d.r * (1 - Math.pow(1 - k, 3))); if (d.follow) d.m.position.set(player.x, groundY(player.x, player.z) + .9 + (player.jump || 0), player.z); }
  updateTrails(dt); updateRain(dt); updateChains(dt); updateSouls(dt);
}
let warmList = [];
