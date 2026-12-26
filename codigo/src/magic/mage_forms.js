// Forma de cada magia do Mago: o caminho (◆ a / ◇ b) e a forma mestre mudam o desenho, não só o número.
// @imports-begin
import { online } from '../online/state.js';
import { meta } from '../meta/talents.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { beam, frostMark, implode, shockRing, spike } from '../fx/spellfx.js';
import { crescent, decal, dome, later } from '../fx/classfx.js';
import { enemies } from '../enemies/enemies.js';
import { player } from '../state.js';
import { WARD_MS, spawnRoot } from './spells.js';
// @imports-end
// Regras do desenho: tudo nasce no chão ou no alvo, dura menos de 2 s (fora marcas no chão) e nunca cobre a câmera.
const NONE = { path: null, master: false };
// online: o que o servidor confirmou; solo: as evoluções compradas no Grimório (a 1ª vale como caminho, a 2ª como mestre)
let test = null; export const setForm = f => { test = f; }; // só a bancada de fotos usa
export function formOf(id) {
  if (test) return test;
  if (online.on) { const t = online.tech?.(id); return t ? { path: t.key, master: !!t.master } : NONE; }
  const e = meta.lvl?.evo; return e?.length ? { path: e.includes(id + '1') ? 'a' : null, master: e.includes(id + '2') } : NONE;
}
const at = (p, a, r) => { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; return V(x, groundY(x, z), z); };
const around = (p, n, r, f) => { for (let i = 0; i < n; i++) f(at(p, i / n * Math.PI * 2, r), i); };
const ahead = (p, d, r, s = 0) => { const x = p.x + d.x * r - d.z * s, z = p.z + d.z * r + d.x * s; return V(x, groundY(x, z), z); };
const motes = (p, n, r, col, up = 4) => { for (let i = 0; i < n; i++) glow.add(p.x + rv(r), p.y + rand(.1, 1), p.z + rv(r), rv(.8), rand(up * .4, up), rv(.8), rand(.6, 1.2), .28, .05, col, col.map(c => c * .25), 1, .5, 0); };
const yawOf = d => Math.atan2(-d.x, -d.z);

const DRAW = {
  storm: {
    a: p => { beam(p, [2.6, 1.2, 4.6], 26, .7, .22); decal('crack', p, 4.4, 1.2, '#b06bff'); },
    b: p => { let n = 0; for (const e of enemies) if (e.alive && n < 4 && distXZ(e.pos, p) > 1 && distXZ(e.pos, p) < 13) { n++; arc(p, e.pos.clone().setY(e.pos.y + 1)); } },
    m: p => { for (let i = 0; i < 2; i++) { const q = at(p, rand(0, 7), 3.4); later(.06 + i * .07, () => { beam(q, [1.4, 2, 4.4], 18, .3, .16); sparks(q, 6, [2, 3, 6], 6, .4); }); } }
  },
  meteor: {
    a: p => { shockRing(p, [4, 2.6, .6], 2, 17, .6, .35); around(p, 8, 7, q => spike(q.x, q.z, .9, .5, 1.6)); },
    b: p => around(p, 6, 9, (q, i) => later(.12 + i * .08, () => { const s = q.clone().setY(q.y + 16); for (let k = 0; k < 9; k++) { const w = s.clone().lerp(q, k / 9); glow.add(w.x, w.y, w.z, 0, -6, 0, .3, .5, .1, [4, 1.5, .3], [.8, .15, 0], 1, 0, 0); } sparks(q, 9, [4, 1.6, .4], 8, .5); decal('mark', q, 2.2, 1.2, '#ff7a2a'); })),
    m: p => { decal('crack', p, 13, 4.5, '#ff4a1a'); shockRing(p, [3.4, .7, .2], 1, 12, .9, .3); }
  },
  wave: {
    a: p => { around(p, 14, 9, q => spike(q.x, q.z, .6, .1, 1.1)); shockRing(p, [2.4, 1.7, .6], 2, 9, .5, .3); },
    b: p => { for (const [t, r] of [[.12, 16], [.28, 22]]) later(t, () => shockRing(p, [.6, 2.4, 3.6], 3, r, .6, .35)); motes(p, 24, 9, [.6, 2.2, 3.6], 7); },
    m: p => { decal('vortex', p, 4.5, 1.2, '#5a4a8a'); shockRing(p, [1.6, .8, 3], 12, 2, .5, .4); }
  },
  quake: {
    a: (p, d) => { for (let i = 0; i < 5; i++) later(i * .09, () => { const q = ahead(p, d, 7 + i * 7); decal('crack', q, 9, 4, '#ff5a1a'); beam(q, [3.4, 1, .2], 7, 1, .5); }); },
    b: (p, d) => { for (let i = 0; i < 3; i++) decal('vortex', ahead(p, d, 9 + i * 10), 7, 3, '#b08a4a'); },
    m: (p, d) => { for (let i = 0; i < 4; i++) later(.2 + i * .1, () => { for (const s of [-6, 6]) { const q = ahead(p, d, 9 + i * 7, s); decal('crack', q, 5, 3, '#ffb060'); spike(q.x, q.z, .8, .4, 1.4); } }); }
  },
  pillar: {
    a: p => { spike(p.x, p.z, 3.3, .02, 3); shockRing(p, [3, 2.2, .8], 2, 9, .5, .3); decal('rune', p, 6, 2.4, '#e5b94c'); },
    b: p => { decal('vortex', p, 6.5, 3, '#8a6a3a'); around(p, 7, 3.2, q => spike(q.x, q.z, 1, -.5, 2.4)); },
    m: p => { later(.16, () => { around(p, 5, 6.5, q => spike(q.x, q.z, 1.5, .12, 2.6)); dust(p, 8, 6, 3); }); }
  },
  spikes: {
    a: (p, d) => { for (let i = 0; i < 5; i++) later(i * .05, () => { const q = ahead(p, d, 5 + i * 4); spike(q.x, q.z, 1.55, .1, 2.2); sparks(q, 5, [3, 2.2, 1], 6, .4); }); },
    b: (p, d) => { for (let i = 0; i < 6; i++) later(i * .05, () => { const q = ahead(p, d, 5 + i * 3, i % 2 ? 1.6 : -1.6); decal('crack', q, 2.6, 2.6, '#c0182a'); motes(q, 4, .8, [3, .2, .3], 3); }); },
    m: (p, d) => { for (const s of [-3.4, 3.4]) for (let i = 0; i < 6; i++) later(.12 + i * .05, () => { const q = ahead(p, d, 5 + i * 3.2, s); spike(q.x, q.z, .85, .3, 2.2); }); }
  },
  rockfall: {
    a: p => { for (let i = 0; i < 4; i++) later(i * .26, () => { const q = at(p, rand(0, 7), rand(1, 7)); shockRing(q, [2.4, 1.8, 1], 1, 6, .4, .3); decal('crack', q, 5, 3, '#c9a25a'); }); },
    b: p => { decal('mark', p, 10, 1.6, '#ff6a1a'); for (let i = 0; i < 8; i++) later(i * .13, () => { const q = at(p, rand(0, 7), rand(0, 8)); sparks(q, 8, [4, 1.4, .3], 8, .5); decal('crack', q, 2.4, 2, '#ff5a1a'); }); },
    m: p => { later(1.1, () => { dust(p, 14, 9, 3); decal('crack', p, 12, 4, '#6a5a44'); around(p, 9, 8, q => spike(q.x, q.z, rand(.7, 1.3), .4, 3)); }); }
  },
  ice: {
    a: (o, d) => { const q = ahead(o, d, rand(8, 16), rv(3)); frostMark(q, rand(1.6, 2.6)); for (let k = 0; k < 6; k++) glow.add(o.x, o.y, o.z, d.x * 40 + rv(3), d.y * 40 + rv(3), d.z * 40 + rv(3), .4, .16, .9, [2.6, 3.4, 4.4], [.8, 1.4, 2], .8, 0, 0); },
    b: () => { for (let k = 0; k < 5; k++) { const a = rand(0, 7); glow.add(player.x + Math.cos(a) * 1.6, groundY(player.x, player.z) + rand(.2, 1.6), player.z + Math.sin(a) * 1.6, -Math.cos(a) * 1.4, 1.2, -Math.sin(a) * 1.4, .8, .24, .05, [.5, 3, 1.6], [.1, .8, .4], 1, 0, 0); } },
    m: (o, d) => { const q = ahead(o, d, rand(9, 18), rv(4)); decal('ice', q, 2.6, 2.2, '#bfe9ff'); }
  },
  tornado: {},
  roots: {
    a: p => { around(p, 12, 6, q => spike(q.x, q.z, .7, .6, 2.4)); decal('crack', p, 8, 2.6, '#a0301a'); },
    b: p => { around(p, 5, 7.5, (q, i) => spawnRoot(q.x, q.z, 2.6, .28, i / 5 * 6.283 + 1.57)); motes(p, 20, 7, [.8, 2.8, .6], 4); },
    m: p => { decal('vortex', p, 9, 3, '#4f7f1a'); motes(p, 26, 7, [1, 2.2, .2], 2.4); }
  },
  slash: {
    a: (p, s) => { const y = yawOf(V(-s.z, 0, s.x)); crescent(p, y, { r: 4.4, color: '#ffd27a', tilt: .7, life: .34, grow: .4 }); crescent(p, y, { r: 4.4, color: '#ffd27a', tilt: -.7, life: .34, grow: .4 }); },
    b: (p, s) => { crescent(p, yawOf(V(-s.z, 0, s.x)), { r: 4.6, color: '#9fe4ff', tilt: .2, life: .45, grow: .5 }); decal('ice', p, 4, 2, '#bfe9ff'); motes(p, 12, 3, [1.4, 2.8, 4], 4); },
    m: (p, s) => { later(.12, () => crescent(p, yawOf(V(-s.z, 0, s.x)), { r: 5.4, color: '#ff3a2a', tilt: Math.PI / 2, life: .4, grow: .3 })); }
  },
  horizon: {
    a: (p, d) => { for (let i = 0; i < 4; i++) crescent(ahead(p, d, 4), yawOf(d), { r: 6 + i * 3, color: '#ffe08a', life: .5, fly: 34, y: 1.4 }); },
    b: (p, d) => { for (let i = 0; i < 3; i++) later(i * .08, () => crescent(ahead(p, d, 4), yawOf(d), { r: 8 + i * 2, color: '#b48aff', life: .5, fly: 30, y: 1.1 + i * .4 })); },
    m: (p, d) => { later(.18, () => { for (let i = 0; i < 5; i++) beam(ahead(p, d, 16, (i - 2) * 6), [3.4, .6, .3], 12, .5, .5); }); }
  },
  heal: {
    a: p => { beam(p, [.3, 1.1, .4], 8, .5, .9); decal('rune', p, 4, 2, '#4ade80'); motes(p, 26, 2.4, [.6, 3, .9], 6); },
    b: p => { for (const t of [0, .14, .28]) later(t, () => shockRing(p, [3, 2.4, 1], .6, 3.6, .3, .3)); },
    m: p => { dome(p, 2.2, 1.6, '#e8fff0', { follow: true }); motes(p, 16, 1.6, [3, 3.2, 3], 5); }
  },
  shield: {
    a: p => { dome(p, 2.1, WARD_MS / 1000 + 1.5, '#ffb03a', { follow: true }); decal('rune', p, 3, WARD_MS / 1000 + 1.5, '#e5b94c', true); },
    b: p => { shockRing(p, [.6, 1.8, 3.6], 5, 1, .4, .5); motes(p, 18, 1.8, [.6, 2, 4], 5); },
    m: p => { decal('rune', p, 2.2, WARD_MS / 1000, '#ff5a3a', true); around(p, 8, 1.9, q => sparks(q.setY(q.y + 1), 3, [4, 1.6, .5], 4, .5)); }
  },
  blink: {
    a: p => motes(p, 22, 1.4, [2.8, 2.6, 3.4], 3),
    b: p => { shockRing(p, [2.6, .8, 4], 4, .5, .28, .5); implode(p.clone().setY(p.y + 1), [2.2, .7, 4], 14, 2.4, .22, .16); },
    m: p => dome(p, 1.9, .8, '#c9a0ff', { follow: true })
  }
};
// arco fino do raio até o próximo alvo
function arc(p, q) { const from = p.clone().setY(p.y + 1); for (let i = 0; i <= 12; i++) { const k = i / 12, w = from.clone().lerp(q, k); const j = Math.sin(k * Math.PI) * .7; glow.add(w.x + rv(j), w.y + rv(j) + Math.sin(k * Math.PI) * 1.2, w.z + rv(j), 0, 0, 0, rand(.16, .28), .34, .05, [2, 2.8, 6], [.4, .5, 1.6], 1, 0, 0); } }

export const FORMS = DRAW;
export function formFx(id, p, d) {
  const f = formOf(id), k = DRAW[id]; if (!k || !p || !f.path && !f.master) return;
  try { if (f.path) k[f.path]?.(p.clone(), d); if (f.master) k.m?.(p.clone(), d); } catch (e) { console.warn('[forma]', id, e); } // enfeite nunca derruba a magia
}
// tornado: muda enquanto anda
export function tornadoForm(t, now, dt) {
  const f = t.form;
  if (f.path === 'b' && Math.random() < dt * 16) { const a = rand(0, 7), y = rand(0, 9), r = 1.6 + y * .22; glow.add(t.pos.x + Math.cos(a) * r, t.pos.y + y, t.pos.z + Math.sin(a) * r, -Math.sin(a) * 9, 4, Math.cos(a) * 9, .5, .7, .15, [4, 1.4, .3], [.9, .15, 0], .8, 0, 0); }
  if (f.path === 'a' && Math.random() < dt * 7) crescent(t.pos.clone(), rand(0, 7), { r: rand(4, 7), color: '#e4fff4', tilt: rv(.3), life: .4, y: rand(1, 7), grow: .4 });
  if (f.master && Math.random() < dt * 9) { const a = now / 160, r = 7; for (const s of [0, Math.PI]) glow.add(t.pos.x + Math.cos(a + s) * r, t.pos.y + rand(.3, 4), t.pos.z + Math.sin(a + s) * r, 0, 5, 0, .6, .5, .1, [1.6, 2.6, 2.4], [.3, .7, .6], .9, 0, 0); }
}
