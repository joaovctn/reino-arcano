// Forma de cada técnica do Guerreiro, do Arqueiro e do Mago das Trevas (o Mago fica em mage_forms.js).
// @imports-begin
import { crescent, decal, dome, later } from '../fx/classfx.js';
import { FORMS, ahead, around, at, drawForm, motes, yawOf } from './mage_forms.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { beam, shockRing, spike } from '../fx/spellfx.js';
import { rand, rv } from '../core/math.js';
import { V } from '../core/util.js';
// @imports-end
// ◆ a = força (quente, pesado) · ◇ b = controle ou efeito (frio, ou a cor do efeito) · m = mestre. Nada tapa a câmera nem dura mais que a técnica.
// p: chão de quem lançou (ou do alvo, nas técnicas de área) · d: frente · mine: é o herói desta tela (só ele pode ter redoma que acompanha)
const RED = [3.2, .3, .25], GOLD = [3.2, 2.2, .7], GREEN = [.7, 2.8, .8], VENOM = [1.2, 2.6, .3], BLUE = [.8, 2, 3.8], WIND = [2.2, 3, 2.7], VIOLET = [2, .6, 3.2], FIRE = [4, 1.4, .3], GREY = [1.6, 1.7, 1.9];
const cut = (p, d, o) => crescent(p, yawOf(d), o), follow = (p, r, life, col, mine) => dome(p, r, mine ? life : Math.min(life, 1.2), col, mine ? { follow: true } : {});
const line = (n, step, f) => { for (let i = 0; i < n; i++) later(i * .05, () => f(i, step * (i + 1))); };

Object.assign(FORMS, {
  // ===== GUERREIRO =====
  heavy_cleave: {
    a: (p, d) => { cut(p, d, { r: 3.8, color: '#ff7a3a', tilt: Math.PI / 2, life: .36, grow: .35 }); const q = ahead(p, d, 3.4); decal('crack', q, 4.6, 2.2, '#ff6a1a'); sparks(q, 14, FIRE, 9, .4); },
    b: (p, d) => { for (const t of [.25, -.25]) cut(p, d, { r: 3.4, color: '#d01a2a', tilt: t, life: .42, grow: .3 }); motes(ahead(p, d, 3), 18, 1.6, RED, 3); },
    m: (p, d) => { later(.14, () => cut(p, d, { r: 4.4, color: '#ffe6c0', tilt: Math.PI / 2, life: .3, fly: 12 })); }
  },
  heroic_charge: {
    a: (p, d) => { later(.2, () => { const q = ahead(p, d, 11); shockRing(q, GOLD, 1, 7, .45, .4); around(q, 7, 2.6, k => spike(k.x, k.z, .7, .5, 1.6)); }); },
    b: (p, d) => line(7, 1.8, (i, r) => { const q = ahead(p, d, r); motes(q, 5, .7, BLUE, 2); if (i % 2) cut(q, d, { r: 1.5, color: '#8fd0ff', tilt: rv(1), life: .3 }); }),
    m: (p, d) => line(5, 2.6, (i, r) => decal('crack', ahead(p, d, r), 2.6, 2.4, '#ffb060'))
  },
  whirlwind: {
    a: p => { for (let i = 0; i < 3; i++) later(.1 + i * .18, () => crescent(p, i * 2.1, { r: 7 + i, color: '#dfe8f2', life: .3, y: 1 })); shockRing(p, GREY, 2, 12, .6, .3); },
    b: p => { for (let i = 0; i < 4; i++) later(i * .15, () => { crescent(p, i * 1.6, { r: 4.6, color: '#e0263a', tilt: rv(.4), life: .36, y: 1.1 }); motes(p, 8, 4, RED, 4); }); },
    m: p => { later(.7, () => { crescent(p, 0, { r: 9, color: '#ffd27a', life: .4, y: .9 }); crescent(p, Math.PI, { r: 9, color: '#ffd27a', life: .4, y: .9 }); dust(p, 10, 7, 3); }); }
  },
  shield_wall: {
    a: (p, d, mine) => { follow(p, 2.15, 8, '#ffcf6a', mine); decal('rune', p, 3.4, mine ? 8 : 2, '#e5b94c', mine); },
    b: p => { decal('rune', p, 3.2, 1.6, '#4ade80'); motes(p, 24, 2, GREEN, 5); },
    m: p => around(p, 10, 2, q => sparks(q.setY(q.y + 1.1), 3, FIRE, 5, .5))
  },
  seismic_slam: {
    a: (p, d) => line(5, 4, (i, r) => { const q = ahead(p, d, 3 + r); decal('crack', q, 6, 3.6, '#ff4a12'); beam(q, [3.4, 1, .2], 4, .7, .4); }),
    b: (p, d) => { const q = ahead(p, d, 3.2); for (const t of [0, .16, .32]) later(t, () => shockRing(q, [2.4, 1.9, 1.1], 1, 12, .5, .3)); },
    m: (p, d) => { later(.75, () => { const q = ahead(p, d, 3.2); shockRing(q, FIRE, 1, 14, .6, .35); around(q, 8, 8, k => spike(k.x, k.z, .7, .5, 1.6)); }); }
  },
  war_flame_blade: {
    a: (p, d) => { cut(p, d, { r: 4.6, color: '#fff0c0', tilt: Math.PI / 2, life: .4, fly: 17 }); const q = ahead(p, d, 5); beam(q, FIRE, 9, .7, .4); sparks(q, 16, FIRE, 9, .5); },
    b: (p, d) => { for (const k of [-.6, -.3, .3, .6]) { const e = V(d.x * Math.cos(k) - d.z * Math.sin(k), 0, d.x * Math.sin(k) + d.z * Math.cos(k)); cut(p, e, { r: 2.6, color: '#ff6a1a', life: .5, fly: 15 }); } },
    m: (p, d) => decal('mark', ahead(p, d, 5), 7, 3, '#ff5a14')
  },
  war_war_cry: {
    a: p => { beam(p, RED, 11, 1, .8); decal('rune', p, 4, 1.8, '#ff3a2a'); motes(p, 22, 2.4, RED, 7); },
    b: p => { for (const t of [0, .15, .3]) later(t, () => shockRing(p, VIOLET, 11, 2, .5, .8)); decal('vortex', p, 3.4, 1.2, '#5a3a7a'); },
    m: p => around(p, 6, 3, q => beam(q, GOLD, 6, .3, .6))
  },
  war_titan: {
    a: p => later(1, () => around(p, 8, 9, q => beam(q, FIRE, 9, .5, .6))),
    b: p => later(1, () => { decal('rune', p, 11, 3, '#ffd27a'); around(p, 8, 7, q => decal('vortex', q, 1.8, 2.4, '#c9a14a')); }),
    m: p => decal('mark', p, 13, 4, '#ffd27a')
  },
  war_judgment: {
    a: p => later(.6, () => around(p, 8, 8, q => beam(q, FIRE, 8, .5, .6))),
    b: p => later(.6, () => { decal('rune', p, 9, 2.6, '#ffd27a'); around(p, 6, 6, q => decal('vortex', q, 1.6, 2, '#c9a14a')); }),
    m: p => decal('crack', p, 14, 5, '#ff2a1a')
  },
  // ===== ARQUEIRO =====
  rapid_shot: {
    a: (p, d) => { for (const s of [-.8, 0, .8]) { const q = ahead(p, d, 1.4, s); q.y += 1.4; sparks(q, 7, GOLD, 9, .3); } cut(p, d, { r: 1.8, color: '#ffd27a', tilt: Math.PI / 2, life: .22, fly: 20, y: 1.4 }); },
    b: (p, d) => line(5, 2.6, (i, r) => motes(ahead(p, d, r), 5, .5, VENOM, 2)),
    m: (p, d) => { cut(p, d, { r: 2.4, color: '#eaffd0', life: .3, fly: 24, y: 1.3 }); }
  },
  piercing_arrow: {
    a: (p, d) => { line(6, 3.4, (i, r) => { const q = ahead(p, d, r); q.y += 1.3; sparks(q, 7, GOLD, 5, .5); }); later(.3, () => beam(ahead(p, d, 20), GOLD, 14, .5, .4)); },
    b: (p, d) => line(7, 3, (i, r) => { const q = ahead(p, d, r); decal('mark', q, 1.6, 1.2, '#ff6a1a'); motes(q, 5, .5, FIRE, 4); }),
    m: (p, d) => line(4, 5, (i, r) => { const q = ahead(p, d, r); q.y += 1.3; shockRing(q, GOLD, .3, 2.2, .35, 0); })
  },
  arrow_rain: {
    a: p => { decal('mark', p, 15, 2, '#ffd27a'); for (let i = 0; i < 5; i++) later(.6 + i * .14, () => { const q = at(p, rand(0, 7), rand(2, 12)); sparks(q, 7, GOLD, 7, .4); decal('crack', q, 1.8, 1.4, '#ffd27a'); }); },
    b: p => { later(.6, () => { decal('vortex', p, 11, 2.6, '#6f9a1a'); motes(p, 34, 10, VENOM, 2.4); }); },
    m: p => later(1.1, () => shockRing(p, WIND, 13, 2, .5, .4))
  },
  evasive_leap: {
    a: p => { around(p, 9, 2.8, q => spike(q.x, q.z, .34, .5, 1.6)); decal('ice', p, 5, 2.6, '#2a5a8a'); },
    b: (p, d) => { for (let i = 0; i < 3; i++) later(i * .06, () => cut(ahead(p, d, -i * 2), d, { r: 1.6, color: '#dffcff', tilt: rv(1), life: .3 })); motes(p, 14, 1.2, WIND, 4); },
    m: p => { shockRing(p, BLUE, 1, 8, .6, .3); motes(p, 16, 6, BLUE, 3); }
  },
  eagle_eye: {
    a: (p, d, mine) => { decal('rune', p, 3.4, mine ? 11 : 2, '#ff9a3a', mine); motes(p, 14, 1.4, GOLD, 5); },
    b: p => { for (const t of [0, .2]) later(t, () => shockRing(p, WIND, 4, .6, .5, 1.2)); motes(p, 14, 1.4, WIND, 3); },
    m: p => beam(p, GOLD, 10, .35, .8)
  },
  arc_poison_arrow: {
    a: (p, d) => { later(.25, () => { const q = ahead(p, d, 13); decal('vortex', q, 4, 3, '#7ac01a'); motes(q, 22, 2.2, VENOM, 5); }); },
    b: (p, d) => { later(.25, () => { const q = ahead(p, d, 13); for (const t of [0, .18, .36]) later(t, () => shockRing(q, VENOM, .6, 6.5, .5, .3)); }); },
    m: (p, d) => line(5, 2.6, (i, r) => motes(ahead(p, d, r), 4, .5, VIOLET, 3))
  },
  arc_wind_step: {
    a: (p, d) => { for (let i = 0; i < 4; i++) later(i * .06, () => cut(ahead(p, d, 2 + i * 2), d, { r: 3 + i * .7, color: '#eafff2', tilt: rv(.4), life: .4, fly: 18 })); },
    b: (p, d) => { motes(p, 24, 1.8, WIND, 3); shockRing(p, WIND, .5, 5, .45, .3); },
    m: (p, d, mine) => { decal('rune', p, 2.4, mine ? 6 : 1.6, '#bfe8d0', mine); }
  },
  arc_dragon: {
    a: p => later(.8, () => around(p, 8, 8, q => { decal('crack', q, 1.8, 2.4, '#ffb84a'); motes(q, 8, .8, GOLD, 4); })),
    b: p => { for (const t of [.6, 1, 1.4]) later(t, () => shockRing(p, WIND, 2, 13, .5, .4)); },
    m: p => decal('rune', p, 13, 3.6, '#bfe8ff')
  },
  arc_hunt: {
    a: p => { decal('rune', p, 13, 3.6, '#ffd27a'); later(.7, () => around(p, 6, 9, q => beam(q, GOLD, 16, .25, .5))); },
    b: p => { for (const t of [.6, 1.4, 2.2]) later(t, () => shockRing(p, GREEN, 13, 2, .6, .4)); motes(p, 20, 9, GREEN, 5); },
    m: p => decal('rune', p, 9, 5, '#dfeaff')
  },
  // ===== MAGO DAS TREVAS =====
  shadow_lance: {
    a: (p, d) => { line(6, 3, (i, r) => { const q = ahead(p, d, r); q.y += 1.3; shockRing(q, VIOLET, 1.6, .3, .3, 0); }); later(.3, () => decal('vortex', ahead(p, d, 15), 4, 1.6, '#3a0a6a')); },
    b: (p, d) => line(7, 2.2, (i, r) => { const q = ahead(p, d, 16 - r); q.y += 1.1; glow.add(q.x, q.y, q.z, -d.x * 14, .4, -d.z * 14, .5, .34, .05, RED, [.5, 0, 0], 1, 0, 0); motes(q, 2, .4, RED, 1); }),
    m: (p, d) => { later(.24, () => cut(p, d, { r: 2.6, color: '#d8a0ff', tilt: Math.PI / 2, life: .4, fly: 26, y: 1.3 })); }
  },
  soul_drain: {
    a: p => { decal('rune', p, 3.4, 1.4, '#c0203a'); for (let i = 0; i < 16; i++) { const q = at(p, rand(0, 7), 5); glow.add(q.x, q.y + 1, q.z, (p.x - q.x) * 1.5, .3, (p.z - q.z) * 1.5, .6, .36, .06, RED, [.4, 0, .1], 1, 0, 0); } },
    b: (p, d) => { for (const k of [-.5, 0, .5]) { const e = V(d.x * Math.cos(k) - d.z * Math.sin(k), 0, d.x * Math.sin(k) + d.z * Math.cos(k)); cut(p, e, { r: 2.4, color: '#b48aff', tilt: rv(.6), life: .5, fly: 16, y: 1.2 }); } },
    m: p => around(p, 6, 2, (q, i) => later(i * .06, () => { q.y += 1; sparks(q, 3, VIOLET, 2, .7); }))
  },
  raise_dead: {
    a: (p, d) => { for (const s of [-2.2, 2.2]) { const q = ahead(p, d, 3.5, s); around(q, 5, 1.5, k => spike(k.x, k.z, .75, .4, 2)); beam(q, [2.6, 2.6, 2], 6, .4, .5); } },
    b: (p, d) => { for (const s of [-2.2, 2.2]) { const q = ahead(p, d, 3.5, s); decal('vortex', q, 2.8, 2.4, '#6f9a1a'); motes(q, 12, 1.2, VENOM, 3); } },
    m: (p, d) => decal('rune', ahead(p, d, 3.5), 5.5, 2.2, '#b45cff')
  },
  abyss_pit: {
    a: p => { for (const t of [0, .5, 1]) later(t, () => shockRing(p, VIOLET, 11, 1, .5, .3)); motes(p, 20, 7, VIOLET, 6); },
    b: p => { around(p, 6, 7, q => spike(q.x, q.z, 1, -.4, 4)); decal('rune', p, 8, 3, '#5a4a8a'); },
    m: p => decal('crack', p, 11, 5, '#c04aff')
  },
  shadow_nova: {
    a: p => { later(.3, () => { shockRing(p, [.6, .1, 1], 1, 16, .7, .6); beam(p, VIOLET, 14, 1.4, .5); }); },
    b: p => { later(.3, () => around(p, 8, 10, q => { decal('rune', q, 1.8, 1.6, '#7a5aff'); motes(q, 4, .6, VIOLET, 4); })); },
    m: p => later(.55, () => { shockRing(p, RED, 2, 15, .6, .4); motes(p, 20, 10, RED, 4); })
  },
  dk_abyss_chains: {
    a: p => around(p, 9, 4.2, q => { spike(q.x, q.z, .36, .7, 2); motes(q, 3, .5, RED, 2); }),
    b: p => { decal('rune', p, 4.6, 2, '#7a5aff'); shockRing(p, BLUE, 12, 4, .5, .3); },
    m: p => decal('vortex', p, 3.6, 1.6, '#c04aff')
  },
  dk_necro_pact: {
    a: p => { beam(p, RED, 9, .8, .8); motes(p, 26, 2, RED, 6); },
    b: (p, d) => { for (const s of [-1.5, 1.5]) decal('rune', ahead(p, d, 3, s), 2.4, 2, '#b45cff'); shockRing(p, VIOLET, 1, 6, .6, .3); },
    m: (p, d, mine) => decal('rune', p, 2.6, mine ? 8 : 2, '#ff4a7a', mine)
  },
  dk_gate: {
    a: p => later(.9, () => { decal('vortex', p, 11, 3, '#b0182c'); motes(p, 34, 9, RED, 3); }),
    b: p => later(.9, () => around(p, 8, 10, q => beam(q, VIOLET, 9, .5, .8))),
    m: p => decal('mark', p, 14, 4, '#7a2fd0')
  },
  dk_reaper: {
    a: p => { decal('crack', p, 12, 3.4, '#b45cff'); later(.86, () => shockRing(p, VIOLET, 3, 16, .5, .6)); },
    b: p => { decal('vortex', p, 8, 2.8, '#8a1a2a'); motes(p, 26, 8, RED, 4); },
    m: p => later(.86, () => around(p, 8, 9, q => decal('rune', q, 1.8, 2, '#c79bff')))
  }
});
// estas a própria técnica já desenha no herói desta tela; para os outros o desenho vem daqui
const OWN_MASTER = new Set(['seismic_slam', 'shield_wall', 'arc_wind_step', 'dk_necro_pact']);
export function classForm(id, v, p, d) { drawForm(id, { path: v.path, master: !!v.master && !OWN_MASTER.has(id) }, p, d, true); }
