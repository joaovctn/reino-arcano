// Sons das classes, dos monstros, das construções e das magias (v59.8). Nada de arquivo de áudio: tudo é síntese.
// @imports-begin
import { SFX, bell, crackles, epic, holdVoice, nz, registerSounds, riser, route, sound, tn, voiceOk, vol } from './audio.js';
import { clamp, rand } from './math.js';
import { bruteCry, initSamples } from './samples.js';
// @imports-end
// TRÊS TÉCNICAS, uma para cada tipo de coisa:
//  • modal():  objeto duro batido (metal, osso, pedra) = soma de tons que NÃO são múltiplos inteiros, cada um
//              morrendo no seu tempo. É a proporção entre os tons que diz "sino", "espada" ou "tábua";
//  • grains(): muitos estalos curtos sorteados no tempo = madeira partindo, entulho rolando, ossos chacoalhando;
//  • voice():  garganta = onda dente de serra (cordas vocais) + sopro, passando por filtros "formantes" (a boca).
//              Tremer o volume 20–40 vezes por segundo transforma a voz em rosnado.
const on = () => SFX.ctx && SFX.on;
const MODES = { sword: [1, 2.76, 5.40, 8.93, 13.3], plate: [1, 1.52, 2.34, 3.51, 4.8], wood: [1, 2.57, 4.2], bone: [1, 2.9, 5.1], stone: [1, 1.7, 2.6], glass: [1, 2.32, 4.25, 6.63] };
function modal(mat, f, dur, gain, { delay = 0, rev = .25, damp = .55 } = {}) { (MODES[mat] || MODES.plate).forEach((m, i) => tn(dur * Math.pow(damp, i), { f0: f * m * rand(.985, 1.015), f1: f * m * .992, gain: gain / (1 + i * .7), attack: .0015, delay, rev })); }
function grains(n, span, { f = 1200, spread = .6, q = 4, gain = .3, len = .05, delay = 0, curve = 1, type = 'bandpass', rev = .1 } = {}) { for (let i = 0; i < n; i++) nz(len * rand(.5, 1.6), { type, f0: f * rand(1 - spread, 1 + spread), f1: f * rand(.4, .8), q, gain: gain * rand(.35, 1), attack: .002, delay: delay + Math.pow(Math.random(), curve) * span, rev }); }
function voice({ f0 = 120, f1 = f0, f2 = f1, dur = .5, form = [500, 1100, 2400], gain = .3, rough = 0, breath = .3, attack = .04, delay = 0, rev = .3, type = 'sawtooth', vib = 0 } = {}) {
  const c = SFX.ctx; if (!on() || gain < .004 || !voiceOk(gain)) return;
  const t = c.currentTime + delay, out = c.createGain(), src = c.createGain(), o = holdVoice(c.createOscillator()); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur * .35); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur); o.connect(src);
  const stop = [o]; const lfo = (hz, to, depth) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = hz; g.gain.value = depth; l.connect(g); g.connect(to); stop.push(l); };
  if (vib) lfo(vib, o.frequency, f1 * .06); if (rough) { src.gain.value = .6; lfo(rough, src.gain, .45); lfo(rough * 1.37, o.detune, 90); }
  if (breath) { const n = c.createBufferSource(), g = c.createGain(); n.buffer = SFX.noise; n.loop = true; g.gain.value = breath * .5; n.connect(g); g.connect(src); stop.push(n); }
  form.forEach((f, i) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = i ? 'bandpass' : 'lowpass'; b.frequency.setValueAtTime(f * 1.15, t); b.frequency.linearRampToValueAtTime(f * .85, t + dur); b.Q.value = i ? 6 : 1.2; g.gain.value = 1 / (1 + i * .55); src.connect(b); b.connect(g); g.connect(out); });
  out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(gain, t + attack); out.gain.setValueAtTime(gain, t + dur * .55); out.gain.exponentialRampToValueAtTime(.0001, t + dur); route(out, rev); for (const s of stop) { s.start(t); s.stop(t + dur + .05); }
}
const air = (dur, a, b, g0, o = {}) => { const gain = g0 * 1.8; nz(dur * .5, { type: 'bandpass', f0: a, f1: b, q: 1.6, gain, attack: dur * .38, ...o }); nz(dur * .6, { type: 'bandpass', f0: b, f1: a * .7, q: 1.6, gain: gain * .7, attack: .01, delay: (o.delay || 0) + dur * .42 }); };
const thud = (f, dur, gain, delay = 0) => tn(dur, { f0: f, f1: f * .38, gain, attack: .003, delay });

// ---------- de que cada monstro é feito e como é a garganta dele ----------
// ⚠️ pura (testada no Node)
export function creatureKind(e = {}) {
  const s = String(e.mmoSpecies || e.type || '').toLowerCase();
  if (/dragon|drake|wyrm|wyvern|vaelgor|sky_king/.test(s)) return 'dragon';
  if (/seraph/.test(s)) return 'glass'; if (/hollow/.test(s)) return 'hollow'; if (/worm|clot|serpe_heart|toad|hydra|watcher|devourer|star_eater/.test(s)) return 'wet'; if (/ash_lord|nameless/.test(s)) return 'human'; if (/drowned|hag/.test(s)) return 'undead'; if (/night_stalker/.test(s)) return 'undead'; if (/hunger_moon/.test(s)) return 'beast'; if (/lost_soul/.test(s)) return 'spirit';
  if (/golem|gargoyle|titan|magma|stone|statue|digger/.test(s)) return 'stone';
  if (/skeleton|lich|bone/.test(s)) return 'bone';
  if (/slime/.test(s)) return 'slime';
  if (/wisp|specter|spectre|wraith|ghost|efire|eice|estorm|elem|phylactery|mirror|necro|shade/.test(s)) return 'spirit';
  if (/spider|scorpion|mimic/.test(s)) return 'insect';
  if (/bat|harpy|bird/.test(s)) return 'bird';
  if (/wolf|boar|bear|fenrir|hound|beast/.test(s)) return 'beast';
  if (/knight|warden|guard|assassin|archer|bandit|shaman/.test(s)) return 'human';
  if (/zombie|ghoul|cultist/.test(s)) return 'undead';
  return 'brute';
}
const size = e => clamp(Math.pow(2 / Math.max(.8, e?.height || 2), .55), .45, 1.5); // maior = mais grave
const VOX = {
  brute: { f: 88, form: [420, 900, 2200], rough: 27, b: .5 }, beast: { f: 150, form: [600, 1300, 2700], rough: 38, b: .7 }, human: { f: 128, form: [620, 1150, 2500], rough: 0, b: .4 }, undead: { f: 82, form: [380, 1500, 2300], rough: 13, b: 1 },
  wet: { f: 74, form: [260, 760, 1500], rough: 19, b: 1.1 }, hollow: { f: 46, form: [180, 460, 1300], rough: 9, b: .6 }, glass: { f: 310, form: [900, 2300, 4100], rough: 0, b: .5 },
  bone: { f: 96, form: [300, 1700, 3100], rough: 17, b: 1.4 }, dragon: { f: 58, form: [300, 700, 1700], rough: 22, b: .8 }
};
export function cry(e, what, p, g = 1) { // what: aggro | swing | hurt | die
  const k = creatureKind(e), z = size(e), v = vol(p) * g; if (v < .03) return; const j = rand(.92, 1.08) * z, X = VOX[k]; if (k === 'brute' && bruteCry(what, z, v)) return;
  if (X) {
    const base = { form: X.form.map(f => f * Math.pow(z, .5)), rough: X.rough, breath: X.b };
    if (what === 'aggro') voice({ ...base, f0: X.f * j, f1: X.f * j * 1.5, f2: X.f * j * .75, dur: .75 / Math.pow(z, .7), gain: .42 * v, rev: .5 });
    else if (what === 'swing') voice({ ...base, f0: X.f * j * 1.25, f1: X.f * j * 1.6, f2: X.f * j, dur: .26, gain: .26 * v, attack: .015 });
    else if (what === 'hurt') voice({ ...base, f0: X.f * j * 1.9, f1: X.f * j * 1.5, f2: X.f * j * .9, dur: .2, gain: .30 * v, attack: .008 });
    else { voice({ ...base, f0: X.f * j * 1.8, f1: X.f * j * 1.5, f2: X.f * j * .45, dur: .85 / Math.pow(z, .8), gain: .46 * v, rev: .6 }); thud(90 * z, .3, .35 * v, .42); nz(.35, { f0: 500, f1: 90, gain: .25 * v, delay: .42 }); }
    if (k === 'bone' && what !== 'swing') grains(what === 'die' ? 16 : 5, what === 'die' ? .55 : .1, { f: 1900, q: 9, gain: .30 * v, len: .035 });
  } else if (k === 'stone') { const n = what === 'die' ? 26 : 7; grains(n, what === 'die' ? 1 : .22, { f: 520 * z, q: 2, gain: .42 * v, len: .09, type: 'lowpass' }); tn(what === 'die' ? 1.1 : .4, { type: 'triangle', f0: 62 * z, f1: 30, gain: .45 * v, attack: .02 }); }
  else if (k === 'slime') { for (let i = 0; i < (what === 'die' ? 5 : 2); i++) { const d = i * .07; tn(.14, { f0: 180 * z * rand(.8, 1.2), f1: 520 * z, gain: .22 * v, attack: .02, delay: d }); nz(.12, { type: 'bandpass', f0: 500, f1: 1100, q: 5, gain: .25 * v, attack: .03, delay: d }); } }
  else if (k === 'spirit') { const f = 330 * j; [1, 1.19, 1.5].forEach((m, i) => tn(what === 'die' ? 1.5 : .5, { type: 'triangle', f0: f * m, f1: f * m * (what === 'die' ? .4 : 1.12), gain: .07 * v, attack: .06 + i * .03, rev: 1.1 })); nz(what === 'die' ? 1.2 : .45, { type: 'bandpass', f0: 1800, f1: 500, q: 5, gain: .2 * v, attack: .12, rev: .9 }); }
  else if (k === 'insect') { grains(what === 'die' ? 18 : 8, what === 'die' ? .5 : .2, { f: 3600, q: 8, gain: .2 * v, len: .02 }); nz(.3, { type: 'highpass', f0: 4200, f1: 2200, gain: .16 * v, attack: .04 }); }
  else if (k === 'bird') voice({ f0: 880 * j, f1: 1350 * j, f2: 700 * j, dur: what === 'die' ? .6 : .28, form: [1500, 2900, 4200], gain: .16 * v, rough: 46, breath: .5, attack: .012, rev: .5 });
}
// carne, osso, metal, pedra… cada corpo devolve um som diferente quando a arma acerta
export function hitBody(e, p, heavy = false) {
  const k = creatureKind(e), v = vol(p) * (heavy ? 1.35 : 1), z = size(e); thud((heavy ? 120 : 165) * z, heavy ? .22 : .13, .5 * v);
  if (k === 'human') { modal('plate', rand(620, 780), .28, .13 * v); nz(.06, { type: 'bandpass', f0: 3200, f1: 1500, q: 2, gain: .3 * v }); }
  else if (k === 'bone') modal('bone', rand(520, 700), .12, .30 * v, { rev: .1 });
  else if (k === 'stone') { modal('stone', 260 * z, .1, .34 * v); grains(4, .1, { f: 1500, gain: .3 * v, len: .03 }); }
  else if (k === 'spirit') { nz(.25, { type: 'bandpass', f0: 2600, f1: 700, q: 4, gain: .26 * v, rev: .7 }); }
  else if (k === 'wet') { nz(.16, { f0: 900, f1: 160, gain: .6 * v, attack: .004 }); nz(.12, { type: 'bandpass', f0: 380, f1: 1100, q: 6, gain: .42 * v, attack: .02, delay: .03 }); } // carne encharcada
  else if (k === 'hollow') { modal('plate', 105 * z, 1.1, .3 * v, { rev: .9, damp: .7 }); thud(48, .5, .5 * v); } // armadura vazia: badala
  else if (k === 'glass') { modal('glass', rand(900, 1150), .5, .14 * v, { rev: .8 }); grains(5, .14, { f: 4600, q: 9, gain: .18 * v, len: .02 }); } // vitral trincando
  else if (k === 'slime') nz(.14, { type: 'bandpass', f0: 420, f1: 1300, q: 5, gain: .5 * v, attack: .012 });
  else { nz(.09, { f0: 1500, f1: 240, gain: .55 * v, attack: .002 }); nz(.05, { type: 'bandpass', f0: 2600, f1: 1100, q: 1.5, gain: .22 * v, delay: .012 }); }
}
// um grito por vez: 12 monstros morrendo juntos não viram ruído
const last = {}; const every = (k, ms) => { const n = performance.now(); if (n - (last[k] || -1e9) < ms) return false; last[k] = n; return true; };

const wood = (v, k = 1) => { grains(Math.round(9 * k), .35 * k, { f: 950, q: 7, gain: .5 * v, len: .05 }); modal('wood', rand(150, 210), .16, .3 * v, { rev: .15 }); };
const rocks = (v, k = 1, d = 0) => { grains(Math.round(20 * k), 1.3 * k, { f: 620, q: 1.8, gain: .5 * v, len: .11, curve: 1.5, delay: d, type: 'lowpass' }); grains(Math.round(12 * k), 1.6 * k, { f: 2300, q: 3, gain: .2 * v, len: .035, curve: 1.4, delay: d + .1 }); };

registerSounds({
  // ===== monstros =====
  mobHit: (e, p, heavy) => { if (every('mh', 45)) hitBody(e, p, heavy); if (e.alive !== false && Math.random() < .5 && every('mv', 260)) cry(e, 'hurt', p); },
  mobDie: (e, p) => { if (every('md', 90)) cry(e, 'die', p); },
  mobSwing: (e, p) => { if (every('ms', 150)) { cry(e, 'swing', p); air(.28, 260 * size(e), 900 * size(e), .28 * vol(p)); } },
  mobAggro: (e, p) => { if (every('ma', 900)) cry(e, 'aggro', p); },
  roar: p => { const v = vol(p); voice({ f0: 62, f1: 92, f2: 44, dur: 1.7, form: [320, 760, 1900], gain: .62 * v, rough: 24, breath: .9, attack: .12, rev: .9 }); voice({ f0: 41, f1: 60, f2: 33, dur: 1.9, form: [180, 420], gain: .5 * v, rough: 15, breath: .3, attack: .1, rev: .6 }); tn(1.6, { f0: 48, f1: 26, gain: .4 * v, attack: .08 }); },
  // ===== guerreiro =====
  swordSwing: (step = 0, heavy = false) => { const k = [1, 1.18, .78][step] || 1; air(heavy ? .34 : .24, 320 * k, 2100 * k, heavy ? .5 : .36); bell([3900 * k, 5600 * k], .22, .018, .3, .06); },
  swordHit: (heavy = false) => { nz(.07, { type: 'highpass', f0: 5200, f1: 2200, gain: heavy ? .42 : .3 }); modal('sword', heavy ? 780 : 940, heavy ? .5 : .32, heavy ? .10 : .07, { rev: .35 }); thud(heavy ? 105 : 150, heavy ? .24 : .14, heavy ? .6 : .4); },
  // o peso está no tempo do ar: o machado empurra muito ar devagar, a lança fura rápido e fino
  weaponSwing: (w, step = 0, heavy = false) => {
    if (w === 'katana') { nz(.16, { type: 'highpass', f0: 2600, f1: 7200, gain: .34, attack: .03 }); bell([5200, 7100], .3, .02, .3, .05); return; } if (w === 'scythe') { air(heavy ? .46 : .38, 200, 1500, heavy ? .6 : .46); nz(.3, { type: 'bandpass', f0: 700, f1: 3400, q: 3, gain: .2, attack: .12 }); if (heavy) tn(.5, { type: 'triangle', f0: 90, f1: 56, gain: .2, attack: .05, rev: .5 }); return; }
    if (w === 'spellblade') { air(.22, 500, 2600, .26); tn(.28, { f0: 520 * (1 + step * .12), f1: 980 * (1 + step * .12), gain: .10, attack: .03, rev: .4 }); return; } if (w === 'greatsword' || w === 'hammer') w = 'axe_2h';
    if (w === 'axe_2h') { air(heavy ? .5 : .42, 150, heavy ? 900 : 1100, heavy ? .75 : .6); tn(.4, { type: 'triangle', f0: 70, f1: 120, gain: .16, attack: .2 }); if (heavy) voice({ f0: 128, f1: 150, f2: 96, dur: .3, form: [600, 1050, 2400], gain: .13, breath: .7, attack: .02, rev: .2 }); }
    else if (w === 'spear') { if (heavy) { air(.4, 260, 1700, .5); air(.3, 380, 2300, .34, { delay: .16 }); } else { nz(.13, { type: 'bandpass', f0: 1200, f1: 5200, q: 2.6, gain: .42, attack: .05 }); nz(.1, { type: 'highpass', f0: 5200, f1: 2600, gain: .14, delay: .09 }); } }
    else if (w === 'dual_sword') { air(.2, 420, 2600, .32); air(.2, 480, 2900, .28, { delay: .11 }); bell([4300, 6100], .18, .016, .3, .05); }
    else sound.swordSwing(step, heavy);
  },
  weaponHit: (w, heavy = false) => {
    if (w === 'hammer') { thud(heavy ? 46 : 60, heavy ? .55 : .4, heavy ? 1.1 : .9); modal('plate', 190, .5, .3, { rev: .3 }); grains(heavy ? 12 : 7, .24, { f: 520, q: 3, gain: .4, len: .05 }); return; } if (w === 'greatsword') { thud(heavy ? 72 : 92, .34, heavy ? .9 : .7); nz(.09, { type: 'highpass', f0: 4200, f1: 1400, gain: .5 }); modal('sword', 520, .6, .12, { rev: .4 }); return; }
    if (w === 'katana') { nz(.05, { type: 'highpass', f0: 7600, f1: 3400, gain: .42 }); modal('sword', 1480, .4, .06, { rev: .5 }); thud(180, .09, .4); return; } if (w === 'spellblade') { nz(.06, { type: 'highpass', f0: 5200, f1: 2600, gain: .3 }); tn(.22, { f0: 1400, f1: 420, gain: .2, rev: .4 }); thud(140, .12, .4); return; } if (w === 'scythe') w = 'spear';
    if (w === 'axe_2h') { thud(heavy ? 62 : 82, heavy ? .42 : .3, heavy ? .95 : .72); nz(.09, { f0: 1900, f1: 260, gain: .7, attack: .002 }); modal('wood', 118, .16, .4, { rev: .1 }); modal('plate', 300, .32, .1, { delay: .015 }); grains(heavy ? 9 : 5, .16, { f: 900, q: 5, gain: .34, len: .03 }); } // racha: madeira, osso e grave
    else if (w === 'spear') { nz(.045, { type: 'highpass', f0: 6500, f1: 3000, gain: .34 }); thud(190, .1, .5); modal('wood', 260, .1, .26, { rev: .05 }); modal('sword', 1350, .22, .045, { delay: .01, rev: .4 }); if (heavy) { thud(110, .2, .5, .03); modal('wood', 170, .2, .3, { delay: .03 }); } } // fura: seco e agudo, com a vara vibrando
    else if (w === 'dual_sword') { for (const d of [0, .075]) { nz(.05, { type: 'highpass', f0: 5600, f1: 2600, gain: .3, delay: d }); modal('sword', d ? 1240 : 1080, .26, .06, { delay: d, rev: .35 }); thud(170, .1, .34, d); } }
    else if (w === 'sword_shield' && heavy) { modal('plate', 360, .5, .15, { rev: .4 }); sound.swordHit(true); }
    else sound.swordHit(heavy);
  },
  // ruínas, voo e festa
  stoneSong: (f, p, ok = true) => { const v = p ? vol(p) : .8; if (!ok) { [f, f * 1.06, f * .94].forEach(q => tn(.8, { type: 'triangle', f0: q, f1: q * .8, gain: .1 * v, attack: .02, rev: .8 })); modal('stone', 180, .2, .4 * v); return; } voice({ f0: f * .5, f1: f * .5, f2: f * .5, dur: .75, form: [420, 900, 2300], gain: .16 * v, breath: .3, attack: .06, rev: 1.3, type: 'triangle', vib: 5 }); [1, 2, 3].forEach((k, i) => tn(1.3 - i * .25, { type: 'triangle', f0: f * k, gain: .1 * v / (1 + i * 1.6), attack: .03, rev: 1.1 })); },
  stoneTurn: p => { const v = vol(p); nz(.9, { f0: 420, f1: 170, gain: .55 * v, attack: .1, rev: .4 }); grains(16, .8, { f: 480, q: 2, gain: .3 * v, len: .08, type: 'lowpass' }); tn(.9, { f0: 52, f1: 40, gain: .4 * v, attack: .1 }); thud(70, .25, .6 * v, .85); },
  cloak: () => { nz(.22, { f0: 1600, f1: 300, gain: .55, attack: .01 }); nz(.5, { type: 'bandpass', f0: 500, f1: 1500, q: 1.2, gain: .3, attack: .1, delay: .05, rev: .3 }); thud(110, .14, .4); },
  firework: p => { const v = Math.max(.3, vol(p)); tn(.16, { f0: 90, f1: 34, gain: .7 * v }); nz(.9, { f0: 2200, f1: 120, gain: .4 * v, rev: .8 }); crackles(16, .9, { f: 4200, gain: .1 * v, delay: .15 }); },
  // madrugada, rancor e companheiros
  nightfall: () => { voice({ f0: 66, f1: 52, f2: 38, dur: 3, form: [200, 620, 1500], gain: .3, breath: 1.3, attack: .9, rev: 1.6, type: 'triangle' }); [110, 116.5, 164.8].forEach((f, i) => tn(4, { type: 'triangle', f0: f, f1: f * .94, gain: .05, attack: 1.2 + i * .3, rev: 1.3 })); nz(3.6, { type: 'bandpass', f0: 240, f1: 900, q: 2, gain: .2, attack: 1.6, rev: .8 }); },
  dawn: () => { [262, 330, 392, 523].forEach((f, i) => tn(2, { type: 'triangle', f0: f, gain: .05, attack: .5, delay: i * .22, rev: 1.2 })); crackles(14, 1.6, { f: 3000, gain: .1 }); },
  whisper: () => { for (let i = 0; i < 4; i++) nz(rand(.12, .3), { type: 'bandpass', f0: rand(1500, 3400), f1: rand(900, 2600), q: 6, gain: rand(.03, .08), attack: .05, delay: i * .22 + rand(0, .1), rev: 1.2 }); if (Math.random() < .5) voice({ f0: 180, f1: 230, f2: 140, dur: 1.4, form: [420, 1500, 2600], gain: .04, breath: 2, attack: .5, delay: .4, rev: 1.6, type: 'triangle' }); },
  grudge: () => { voice({ f0: 58, f1: 78, f2: 44, dur: 1.3, form: [300, 880, 2000], gain: .42, rough: 19, breath: .8, attack: .08, rev: .8 }); tn(1.6, { f0: 46, f1: 31, gain: .5, attack: .02 }); bell([220, 233], 2, .05, 1.2, .1); },
  petGo: (k, p) => { const v = vol(p); if (k === 'corvo') { voice({ f0: 620, f1: 760, f2: 480, dur: .3, form: [1100, 2100, 3300], gain: .2 * v, rough: 58, breath: .5, attack: .01, rev: .4 }); for (let i = 0; i < 4; i++) air(.1, 300, 900, .2 * v, { delay: .06 + i * .08 }); } else if (k === 'lobo') voice({ f0: 140, f1: 185, f2: 120, dur: .4, form: [560, 1250, 2600], gain: .3 * v, rough: 34, breath: .7, attack: .02, rev: .2 }); else grains(10, .4, { f: 1700, q: 10, gain: .24 * v, len: .035 }); },
  petBite: p => { const v = vol(p); voice({ f0: 190, f1: 240, f2: 130, dur: .18, form: [650, 1400, 2700], gain: .24 * v, rough: 40, breath: .6, attack: .008 }); thud(150, .12, .45 * v); grains(4, .06, { f: 1400, q: 8, gain: .32 * v, len: .03 }); },
  petCrow: p => { const v = vol(p); air(.18, 500, 3000, .4 * v); nz(.12, { type: 'highpass', f0: 5000, f1: 2400, gain: .24 * v, delay: .04 }); voice({ f0: 700, f1: 880, f2: 520, dur: .26, form: [1200, 2300, 3500], gain: .2 * v, rough: 62, breath: .4, attack: .01, delay: .05, rev: .5 }); },
  petBone: p => { const v = vol(p); thud(78, .34, .85 * v); modal('bone', 420, .2, .3 * v); grains(12, .3, { f: 1500, q: 9, gain: .3 * v, len: .035 }); modal('sword', 620, .4, .06 * v, { rev: .4 }); },
  // finalização: respiração presa, o golpe, e o corpo cedendo
  finish: (cls, e) => { const p = e.pos, v = vol(p), k = creatureKind(e); riser(.5, .3 * v); tn(.5, { f0: 42, f1: 96, gain: .4 * v, attack: .4 }); if (cls === 'archer') grains(12, .42, { f: 520, spread: .2, q: 14, gain: .2 * v, len: .03 }); if (cls === 'mage') bell([1318, 1760, 2637], .8, .04 * v, .9, .05); if (cls === 'dark_mage') grains(14, .5, { f: 1700, q: 10, gain: .24 * v, len: .04 });
    setTimeout(() => { thud(52, .9, 1.1 * v); nz(.07, { type: 'highpass', f0: 5200, f1: 1800, gain: .6 * v }); nz(.32, { f0: 1300, f1: 120, gain: .8 * v, attack: .002, rev: .3 }); if (k === 'stone' || k === 'bone' || k === 'glass' || k === 'hollow') grains(26, .6, { f: k === 'glass' ? 4200 : 900, q: 4, gain: .4 * v, len: .06 }); else { nz(.22, { type: 'bandpass', f0: 420, f1: 1300, q: 4, gain: .6 * v, attack: .015, delay: .04 }); grains(5, .12, { f: 1500, q: 9, gain: .4 * v, len: .04, delay: .05 }); } cry(e, 'die', p, .8); }, 560); },
  cleave: () => { air(.4, 240, 1700, .62); modal('sword', 620, .9, .07, { delay: .1, rev: .6 }); nz(.5, { type: 'bandpass', f0: 700, f1: 3800, q: 1.2, gain: .3, attack: .08, delay: .1, rev: .4 }); },
  charge: () => { grains(8, .35, { f: 1500, q: 8, gain: .16, len: .04 }); air(.5, 180, 1300, .6); voice({ f0: 120, f1: 165, f2: 130, dur: .42, form: [650, 1100, 2500], gain: .24, breath: .5, rev: .3 }); thud(70, .4, .6, .34); nz(.4, { f0: 900, f1: 90, gain: .5, delay: .34, rev: .3 }); },
  steelStorm: () => { for (let i = 0; i < 4; i++) { air(.22, 330 + i * 40, 1900 + i * 160, .42, { delay: i * .15 }); bell([3300 + i * 240, 5100], .2, .02, .4, i * .15 + .06); } tn(.8, { type: 'triangle', f0: 90, f1: 140, gain: .2, attack: .3 }); },
  shieldWall: () => { modal('plate', 340, 1.5, .2, { rev: .8, damp: .7 }); thud(85, .35, .7); [196, 294, 392].forEach((f, i) => tn(1.6, { type: 'triangle', f0: f, gain: .05, attack: .25, delay: .06 * i, rev: .9 })); },
  block: () => { modal('plate', rand(400, 480), .5, .16, { rev: .4 }); thud(130, .15, .4); nz(.05, { type: 'highpass', f0: 4500, gain: .25 }); },
  groundSlam: p => { const v = p ? vol(p) : 1; nz(.09, { type: 'highpass', f0: 4200, f1: 1200, gain: .6 * v }); tn(1.5, { f0: 78, f1: 24, gain: v, attack: .004 }); modal('stone', 120, .3, .5 * v); nz(1.5, { f0: 1700, f1: 60, gain: .7 * v, attack: .008, rev: .5 }); rocks(v, .9, .12); },
  flameBlade: p => { const v = p ? vol(p) : 1; air(.35, 260, 1500, .5 * v); nz(1.1, { type: 'bandpass', f0: 300, f1: 1500, q: .8, gain: .6 * v, attack: .08, delay: .12, rev: .3 }); thud(80, .5, .7 * v, .16); crackles(12, 1, { f: 2800, gain: .2 * v, delay: .2 }); },
  warCry: () => { for (const [d, k] of [[0, 1], [.02, .75], [.035, 1.26]]) voice({ f0: 118 * k, f1: 176 * k, f2: 128 * k, dur: 1.15, form: [720, 1180, 2650], gain: .3, rough: k === 1 ? 9 : 0, breath: .55, attack: .06, delay: d, rev: .9 }); tn(1.2, { f0: 65, f1: 40, gain: .4, attack: .05 }); modal('plate', 300, .7, .06, { delay: .08 }); },
  // ===== arqueiro =====
  bowDraw: () => { grains(9, .3, { f: 640, spread: .25, q: 14, gain: .22, len: .03, rev: 0 }); tn(.32, { type: 'triangle', f0: 150, f1: 235, gain: .05, attack: .2 }); },
  bowRelease: (heavy = false) => { modal('wood', heavy ? 135 : 172, .13, .42, { rev: .05 }); tn(.2, { type: 'triangle', f0: 235, f1: 200, gain: .22, attack: .001 }); tn(.12, { type: 'sawtooth', f0: 470, f1: 410, gain: .05, attack: .001 }); nz(heavy ? .45 : .28, { type: 'bandpass', f0: 5200, f1: 1500, q: 2.4, gain: .34, attack: .006, delay: .012 }); },
  arrowHit: p => { const v = vol(p); modal('wood', rand(230, 300), .09, .42 * v, { rev: .05 }); nz(.07, { f0: 2200, f1: 300, gain: .5 * v }); tn(.24, { type: 'triangle', f0: 95, f1: 88, gain: .14 * v, delay: .01 }); },
  starArrow: () => { sound.bowRelease(true); tn(.9, { f0: 520, f1: 1750, gain: .10, attack: .02, rev: .8 }); nz(.8, { type: 'bandpass', f0: 1200, f1: 6500, q: 3, gain: .34, attack: .03, rev: .7 }); bell([1568, 2349, 3136], 1.1, .06, 1.1, .05); },
  volley: p => { const v = vol(p); for (let i = 0; i < 12; i++) { const d = .18 + i * .065 + rand(0, .05); nz(.24, { type: 'bandpass', f0: rand(3800, 5600), f1: 1300, q: 5, gain: .15 * v, attack: .1, delay: d - .1 }); modal('wood', rand(210, 330), .06, .2 * v, { delay: d + .14, rev: .1 }); } },
  iceTrap: p => { const v = vol(p); modal('plate', 900, .12, .2 * v); sound.freeze(p); air(.3, 300, 1500, .3 * v); },
  eagle: () => { voice({ f0: 1500, f1: 2350, f2: 1250, dur: .85, form: [2400, 3400, 4800], gain: .16, rough: 33, breath: .35, attack: .02, rev: 1.3 }); nz(.8, { type: 'bandpass', f0: 500, f1: 1800, q: 1, gain: .22, attack: .3 }); },
  venom: p => { const v = p ? vol(p) : 1; for (let i = 0; i < 7; i++) tn(.09, { f0: rand(260, 520), f1: rand(700, 1100), gain: .11 * v, attack: .02, delay: i * .055 + rand(0, .03) }); nz(.7, { type: 'highpass', f0: 3400, f1: 1800, gain: .16 * v, attack: .08 }); },
  // ===== dentro de Ysgarth =====
  heartbeat: (k = 1) => { for (const [d, g, f] of [[0, 1, 54], [.24, .62, 46]]) { thud(f, .5, 1.05 * k * g, d); tn(.55, { f0: f * 1.5, f1: f * .7, gain: .5 * k * g, attack: .008, delay: d, rev: .5 }); nz(.16, { f0: 420, f1: 90, gain: .3 * k * g, delay: d }); } if (k > .6) nz(.9, { type: 'bandpass', f0: 240, f1: 620, q: 2, gain: .22 * k, attack: .2, delay: .4, rev: .4 }); },
  acid: s => { nz(s + 1.6, { type: 'bandpass', f0: 260, f1: 1500, q: 1.4, gain: .5, attack: s * .8, rev: .3 }); for (let i = 0; i < 22; i++) tn(.12, { f0: rand(140, 420), f1: rand(500, 900), gain: .09, attack: .03, delay: rand(0, s + 1.2) }); },
  splat: p => { const v = vol(p); thud(70, .3, .8 * v); nz(.3, { f0: 1500, f1: 160, gain: .7 * v, attack: .002 }); grains(9, .3, { f: 700, spread: .6, q: 5, gain: .22 * v, len: .05 }); },
  reborn: () => { riser(1.25, .5); tn(1.3, { f0: 60, f1: 190, gain: .3, attack: 1 }); setTimeout(() => { thud(46, 1.2, 1); [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => tn(4.5, { type: 'triangle', f0: f, gain: .075, attack: .04 + i * .05, delay: i * .07, rev: 1.3 })); nz(2.4, { type: 'highpass', f0: 3200, f1: 7000, gain: .14, attack: .3, rev: 1 }); }, 1300); },
  heartStop: () => { sound.heartbeat(1); setTimeout(() => { tn(5, { f0: 62, f1: 30, gain: .5, attack: .02, rev: .9 }); nz(4.6, { f0: 900, f1: 60, gain: .4, attack: .05, rev: .8 }); }, 900); setTimeout(() => { for (const f of [196, 246.9, 293.7, 392]) tn(5.5, { type: 'triangle', f0: f, gain: .06, attack: 1.6, rev: 1.2 }); }, 2300); },
  gust: () => { nz(.7, { type: 'bandpass', f0: 380, f1: 2700, q: 1.3, gain: .55, attack: .2, rev: .3 }); nz(.5, { type: 'bandpass', f0: 2500, f1: 700, q: 2, gain: .25, attack: .05, delay: .3 }); },
  // ===== mago das trevas =====
  darkCast: () => { voice({ f0: 74, f1: 98, f2: 58, dur: .42, form: [260, 1500, 2700], gain: .2, rough: 11, breath: 1.4, rev: .9 }); tn(.35, { type: 'triangle', f0: 210, f1: 78, gain: .24, attack: .02, rev: .5 }); nz(.3, { type: 'bandpass', f0: 2400, f1: 420, q: 4, gain: .22, attack: .04, rev: .6 }); },
  shadowLance: () => { riser(.16, .25); nz(.55, { type: 'bandpass', f0: 4200, f1: 420, q: 2.4, gain: .5, attack: .01, delay: .1, rev: .7 }); tn(.6, { type: 'sawtooth', f0: 330, f1: 62, gain: .12, delay: .1, rev: .5 }); tn(.6, { f0: 92, f1: 34, gain: .5, delay: .1 }); },
  shadowHit: p => { const v = vol(p); nz(.4, { type: 'bandpass', f0: 1900, f1: 220, q: 2, gain: .4 * v, rev: .8 }); tn(.35, { f0: 130, f1: 40, gain: .45 * v }); [311, 370].forEach(f => tn(.5, { type: 'triangle', f0: f, f1: f * .7, gain: .05 * v, rev: 1 })); },
  soulDrain: () => { [0, .12, .25].forEach((d, i) => voice({ f0: 210 + i * 45, f1: 300 + i * 60, f2: 170, dur: 1.05, form: [500, 1700, 2900], gain: .12, breath: 1.6, attack: .3, delay: d, rev: 1.4, type: 'triangle', vib: 5 })); nz(1.2, { type: 'bandpass', f0: 500, f1: 2600, q: 4, gain: .26, attack: .8, rev: .8 }); tn(1, { f0: 48, f1: 82, gain: .35, attack: .5 }); },
  raiseDead: p => { rocks(.7, .6); grains(24, 1.1, { f: 1800, q: 10, gain: .28, len: .035, delay: .3 }); voice({ f0: 62, f1: 84, f2: 50, dur: 1.4, form: [340, 1350, 2400], gain: .32, rough: 14, breath: 1.2, attack: .3, delay: .2, rev: 1 }); tn(1.4, { f0: 44, f1: 31, gain: .5, attack: .1 }); },
  bell: p => { const v = vol(p); for (const [k, a, l] of [[1, 1, 6], [2, .55, 4.4], [2.4, .5, 3.4], [3, .32, 2.4], [4.2, .2, 1.5], [5.4, .12, 1]]) tn(l, { type: 'sine', f0: 98 * k, f1: 97.4 * k, gain: .34 * a * v, attack: .004, rev: .45 }); nz(.12, { type: 'bandpass', f0: 1400, f1: 500, q: 1.2, gain: .5 * v }); }, // o sino da Catedral
  abyss: p => { const v = vol(p); epic(.45 * v); for (const f of [41, 43.5, 61.7]) tn(4.6, { type: 'sawtooth', f0: f, f1: f * .82, gain: .09 * v, attack: .8, rev: .3 }); nz(4.8, { type: 'bandpass', f0: 160, f1: 520, q: 3, gain: .5 * v, attack: 1.2, rev: .5 }); },
  darkNova: () => { riser(.32, .4); tn(.34, { f0: 40, f1: 170, gain: .45, attack: .28 }); setTimeout(() => { epic(1.05); [155, 185, 220].forEach(f => tn(2, { type: 'sawtooth', f0: f, f1: f * .5, gain: .05, rev: 1.4 })); }, 300); },
  chains: () => { for (let i = 0; i < 16; i++) modal('plate', rand(900, 1900), .10, .10, { delay: i * .04 + rand(0, .03), rev: .3 }); thud(70, .5, .6, .3); modal('plate', 260, .9, .14, { delay: .55, rev: .7 }); },
  pact: () => { voice({ f0: 82, f1: 110, f2: 73, dur: 1.3, form: [300, 900, 2300], gain: .26, breath: 1, attack: .3, rev: 1.4, type: 'triangle' }); [220, 261.6, 329.6, 415.3].forEach((f, i) => tn(1.7, { type: 'triangle', f0: f, gain: .055, attack: .2, delay: i * .11, rev: 1.3 })); },
  // ===== construções, árvores e entulho =====
  wood: p => wood(vol(p), 1),
  treeFall: p => { const v = vol(p); grains(16, .9, { f: 420, spread: .3, q: 12, gain: .42 * v, len: .05 }); wood(v, .8); nz(1.3, { type: 'bandpass', f0: 1800, f1: 3600, q: .7, gain: .22 * v, attack: .8, delay: .3 }); thud(62, .6, .8 * v, 1.35); nz(.7, { f0: 900, f1: 80, gain: .5 * v, delay: 1.35 }); },
  crumble: p => { const v = vol(p); modal('stone', 150, .14, .4 * v); nz(.8, { f0: 1500, f1: 130, gain: .42 * v, attack: .006 }); rocks(v, .5); },
  collapse: (p, big = 1) => { // desabamento em três atos: viga parte → paredes caem → entulho assenta
    const v = vol(p); wood(v, 1.6); modal('wood', 96, .4, .5 * v, { delay: .08 }); grains(7, .3, { f: 4300, q: 9, gain: .2 * v, len: .05, delay: .12 }); modal('glass', 2100, .25, .05 * v, { delay: .16 });
    tn(1.8 + big, { f0: 66, f1: 24, gain: .95 * v, attack: .06, delay: .22 }); nz(2 + big, { f0: 1500, f1: 55, gain: .85 * v, attack: .1, delay: .22, rev: .6 }); rocks(v, 1.2 + big * .4, .35); nz(3, { type: 'bandpass', f0: 1300, f1: 500, q: .6, gain: .14 * v, attack: .9, delay: .8 });
  },
  crack: p => { if (every('ck', 120)) { const v = vol(p); wood(v * .8, .6); modal('stone', 210, .1, .3 * v); grains(5, .4, { f: 900, q: 2, gain: .25 * v, len: .06 }); } },
  // ===== magias que dividiam o mesmo som =====
  meteorHit: p => { const v = vol(p); epic(1.05 * v); nz(2.6, { type: 'bandpass', f0: 260, f1: 900, q: .7, gain: .55 * v, attack: .18, rev: .5 }); rocks(v, 1, .2); crackles(16, 2.2, { f: 2600, gain: .17 * v, delay: .3 }); },
  shockwave: () => { nz(.06, { type: 'highpass', f0: 6000, gain: .4 }); tn(1, { f0: 150, f1: 32, gain: .9, attack: .004 }); nz(.9, { type: 'bandpass', f0: 2900, f1: 230, q: 1, gain: .6, attack: .008, rev: .6 }); bell([880, 1318, 1760], .8, .05, 1.1, .03); },
  tidal: () => { nz(2.6, { f0: 500, f1: 1900, gain: .6, attack: .9, rev: .4 }); nz(2.2, { type: 'highpass', f0: 2600, f1: 4200, gain: .22, attack: 1.1, delay: .4 }); tn(2.2, { f0: 52, f1: 34, gain: .6, attack: .6 }); for (let i = 0; i < 9; i++) tn(.08, { f0: rand(500, 900), f1: rand(1100, 1700), gain: .05, delay: .9 + i * .11 }); },
  phoenix: () => { voice({ f0: 900, f1: 1650, f2: 760, dur: 1.2, form: [1700, 2800, 4300], gain: .18, rough: 21, breath: .3, attack: .05, rev: 1.4 }); nz(1.6, { type: 'bandpass', f0: 350, f1: 2100, q: .9, gain: .6, attack: .25, rev: .4 }); crackles(12, 1.4, { f: 3000, gain: .16, delay: .2 }); },
  blackhole: p => { const v = vol(p); riser(.9, .42 * v); tn(1, { f0: 28, f1: 130, gain: .5 * v, attack: .85 }); setTimeout(() => { epic(1.1 * v); for (const f of [36.7, 38.9, 55]) tn(3.6, { type: 'sawtooth', f0: f, f1: f * .7, gain: .1 * v, attack: .3, rev: .4 }); }, 900); },
  heal: p => { const v = vol(p); [523, 659, 784, 1046].forEach((f, i) => { tn(.9, { type: 'triangle', f0: f, gain: .05 * v, attack: .03, delay: i * .07, rev: 1 }); tn(.5, { f0: f * 2, gain: .018 * v, delay: i * .07 + .02, rev: 1 }); }); },
  cast: () => { bell([659, 988, 1318], .7, .06, 1); nz(.4, { type: 'bandpass', f0: 700, f1: 3400, q: 2, gain: .28, attack: .12, rev: .6 }); },
  levelUp: () => sound.win(),
  win: () => { [[262, 0], [330, .16], [392, .32], [523, .5]].forEach(([f, d]) => { for (const k of [1, 1.004, 1.5]) tn(d > .4 ? 1.6 : .5, { type: 'triangle', f0: f * k, gain: .09, attack: .02, delay: d, rev: .9 }); }); thud(65, .9, .5, .5); },
  // nomes próprios para o que tem gravação; sem ela, o som calculado de antes
  battleCry: () => sound.warCry(),
  pit: p => sound.abyss(p),
  reap: () => sound.darkNova(true),
  boneGate: p => sound.abyss(p),
  eclipse: () => sound.darkNova(true),
  rupture: p => { for (const t of [250, 500]) setTimeout(() => sound.groundSlam(p), t); },
  ironSword: p => { sound.groundSlam(p); sound.collapse(); },
  titanHammer: p => sound.groundSlam(p),
  asteroid: p => sound.meteorHit(p, true),
  cataclysm: p => sound.meteorHit(p),
  singularity: p => { sound.abyss(p); sound.warCry(); },
  chargeFull: () => { tn(.3, { type: 'triangle', f0: 880, f1: 1320, gain: .14, rev: .5 }); }, // a carga chegou ao máximo
  tap: () => {}, // botão de janela: só existe gravado (samples.js)
  dodge: () => { air(.32, 220, 1200, .4); nz(.16, { f0: 420, f1: 110, gain: .35, delay: .16 }); },
  hurt: () => { thud(140, .25, .7); nz(.12, { f0: 1300, f1: 240, gain: .5 }); voice({ f0: 175, f1: 150, f2: 105, dur: .24, form: [600, 1100, 2400], gain: .22, breath: .5, attack: .01, rev: .15 }); },
  die: p => { thud(90, .3, .4 * vol(p)); nz(.5, { f0: 700, f1: 90, gain: .4 * vol(p) }); }
});
// chamada pelo main.js só para garantir que este arquivo entre no pacote
export function initSfxPack() { initSamples(); return true; }
