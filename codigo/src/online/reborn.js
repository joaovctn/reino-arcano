// Renascer: do nível 100 de volta ao 1, com a marca no chão e um pouco a mais para sempre. Quem decide é o servidor (Zone.Carcass.cs).
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { rand } from '../core/math.js';
import { glow, sparks } from '../fx/particles.js';
import { online } from './state.js';
import { S, player } from '../state.js';
import { thirdPersonOn } from '../player.js';
import { groundY } from '../world/buildings.js';
import { distXZ } from '../core/util.js';
import { decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { impact } from '../fx/impact.js';
import { closePanel, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { banner } from '../ui/hud.js';
import { rebornK } from './carcass_calc.js';
// @imports-end
export const REBORN_COLOR = [[2.4, 1.5, .4], [.4, 2.1, 1.5], [1.4, .7, 3], [3, .45, .5], [2.8, 2.6, 2.2]], rebornColor = n => REBORN_COLOR[Math.min(REBORN_COLOR.length, Math.max(1, n)) - 1];
// a marca: um selo de tantas pontas quantas vidas, desenhado no chão, que gira devagar e respira
const FRAG = 'uniform float t, n; uniform vec3 c; varying vec2 p; float seg(vec2 q, vec2 a, vec2 b){ vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0., 1.)); } void main(){ float r = length(p), a = atan(p.y, p.x) + t * .16, m = 0.; m += (1. - smoothstep(.0, .022, abs(r - .94))) + (1. - smoothstep(.0, .012, abs(r - .82))) * .7; float k = n + 2., w = 6.28318 / k; for (float i = 0.; i < 7.; i++) { if (i >= k) break; float s = i * w - t * .16, e = (i + (k > 4. ? 2. : 1.)) * w - t * .16; m += (1. - smoothstep(.0, .016, seg(p, vec2(cos(s), sin(s)) * .82, vec2(cos(e), sin(e)) * .82))) * .8; } float g = mod(a * 24. / 6.28318, 1.), id = floor(a * 24. / 6.28318); m += step(.35, fract(sin(id * 12.9) * 43758.5)) * (1. - smoothstep(.2, .3, abs(g - .5))) * (1. - smoothstep(.02, .04, abs(r - .88))) * .8; float glow = pow(max(0., 1. - abs(r - .85) * 2.2), 3.) * .22; gl_FragColor = vec4(c * (m * (.55 + .25 * sin(t * 1.7)) + glow) * (1. - smoothstep(.97, 1.05, r)), 1.); }';
const live = new Map(); function free(id) { const f = live.get(id); if (!f) return; live.delete(id); scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); }
function keep(id, n, x, y, z, dt, t, near) {
  let f = live.get(id); if (!f) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, n: { value: n }, c: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 p; void main(){ p = position.xz / 1.35 * 1.05; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG })); m.renderOrder = 3; scene.add(m); f = { m }; live.set(id, f); }
  const c = rebornColor(n); f.seen = t; f.m.position.set(x, y + .07, z); const u = f.m.material.uniforms; u.t.value = t; u.n.value = Math.min(5, n); u.c.value.set(...c);
  if (near && Math.random() < dt * (3 + Math.min(5, n) * 2.2)) { const a = rand(0, 6.283), r = rand(.5, 1.05); glow.add(x + Math.cos(a) * r, y + .1, z + Math.sin(a) * r, 0, rand(.5, 1.2), 0, rand(1, 1.9), .07, .02, c, c.map(v => v * .2), .9, 0, 0); }
}
export function tickReborn(dt, others) {
  if (!online.on || !S.playing) { for (const id of [...live.keys()]) free(id); return; } const t = performance.now() / 1000, me = online.me; if (me?.reborn && !player.soar && !online.dead && thirdPersonOn()) keep('me', me.reborn, player.x, groundY(player.x, player.z) + (player.jump || 0), player.z, dt, t, true);
  for (const o of others.values()) if (o.reborn && o.g.visible && !o.soar) { const p = o.g.position, d = distXZ(p, player); if (d < 40) keep(o.id, o.reborn, p.x, p.y, p.z, dt, t, d < 20); } for (const [id, f] of live) if (f.seen !== t) free(id);
}
// a cerimônia: a luz recolhe para dentro do corpo, some um instante, e volta em coluna
export function onReborn(p, n, mine) {
  const c = rebornColor(n), hex = '#' + new THREE.Color(...c.map(v => v / 3)).getHexString(); decal('rune', p, 7, 5, hex); for (let i = 0; i < 90; i++) { const a = rand(0, 6.283), r = rand(4, 11), y = rand(.2, 7), l = rand(.8, 1.3); glow.add(p.x + Math.cos(a) * r, p.y + y, p.z + Math.sin(a) * r, -Math.cos(a) * r / l, (1.2 - y) / l, -Math.sin(a) * r / l, l, .2, .04, c, c, 1, 0, 0); } sound.reborn(); if (mine) { impact.darkT = Math.max(impact.darkT || 0, 1.3); closePanel(); }
  setTimeout(() => { beam(p, c, 40, 1.8, 3.4); beam(p, [3, 3, 3], 40, .6, 2); for (const [d, r] of [[0, 9], [160, 17], [340, 28]]) setTimeout(() => shockRing(p, c, 1.2, r, .9, .5), d); sparks(p.clone().setY(p.y + 1.3), 70, c, 13, 1.4); for (let i = 0; i < 80; i++) { const a = rand(0, 6.283), r = rand(.4, 3); glow.add(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, Math.cos(a) * 1.4, rand(3, 11), Math.sin(a) * 1.4, rand(1, 2.4), .2, .04, c, c.map(v => v * .15), 1, .5, -1); } S.shake = Math.max(S.shake, mine ? 1.3 : .5); if (mine) { S.screenFlash = .7; banner(`✦ Você renasceu. Vida ${n}: a força das outras ficou`, 6); } }, 1300);
}
let sure = false;
export function openReborn() {
  if (!online.me) return; sure = false; openPanel('✦ Renascer', b => {
    const me = online.me, R = online.cat.reborn, n = me.reborn || 0, pct = k => Math.round((rebornK(k, R) - 1) * 100), ready = me.lv >= online.cat.maxLv, town = !me.inst && Math.hypot(player.x, player.z) < 78;
    const row = mkEl('div', 'rb-row'); for (let i = 1; i <= R.max; i++) { const s = mkEl('i', i <= n ? 'on' : '', '✦'); s.style.setProperty('--sc', `rgb(${rebornColor(i).map(v => Math.min(255, Math.round(v * 95))).join(',')})`); row.append(s); } b.append(row);
    b.append(mkEl('p', '', n ? `Você já renasceu ${n} vez(es): +${pct(n)}% de vida e de ataque para sempre.` : 'No nível 100 você pode voltar ao nível 1 e levar uma marca que nunca mais sai.'));
    const two = mkEl('div', 'rb-two'), col = (h, l) => { const c = mkEl('div'); c.append(mkEl('b', '', h)); for (const x of l) c.append(mkEl('small', '', x)); return c; }; two.append(col('✔ Fica com você', ['Ouro, mochila e equipamento', 'Técnicas treinadas e caminhos', 'Missões, títulos e conquistas', `+${Math.round(R.bonus * 100)}% de vida e ataque (até ${R.max} vezes)`, `+${Math.round((R.xp - 1) * 100)}% de experiência`, 'A marca no chão, que todos veem']), col('↩️ Volta ao começo', ['Nível 1', 'Talentos e especialização', 'O equipamento sai do corpo e espera o nível dele na mochila'])); b.append(two);
    const x = mkBtn(!ready ? `🔒 Nível ${online.cat.maxLv}` : !town ? 'Vá até a praça de Valdória' : sure ? 'Toque de novo: isto não tem volta' : '✦ Renascer', () => { if (!sure) { sure = true; redrawPanel(); return; } sure = false; online.act('Act', 'reborn', []); }, 'on-main'); x.disabled = !ready || !town; b.append(x);
  });
}
