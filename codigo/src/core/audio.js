// Som gerado na hora com Web Audio (sem arquivos de áudio)
// @imports-begin
import * as THREE from 'three';
import { clamp, rand } from './math.js';
import { camera } from './engine.js';
import { settings } from './settings.js';
// @imports-end
// @exported
export const SFX = { ctx: null, out: null, noise: null, rev: null, on: true };
try { SFX.on = localStorage.getItem('reino-som') !== '0'; } catch {}
export function audioInit() {
  if (SFX.ctx) { SFX.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = SFX.ctx = new AC(), comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination); SFX.comp = comp;
  SFX.out = ctx.createGain(); SFX.out.gain.value = SFX.on ? .7 * settings.sfx : 0; SFX.out.connect(comp);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  SFX.noise = buf;
  // reverberação: um "eco de catedral" sintetizado. A resposta ao impulso é ruído que decai
  // exponencialmente em ~3 s (cada canal com ruído diferente = sensação de espaço largo).
  // O ConvolverNode "multiplica" cada som por essa resposta: é o que dá peso cinematográfico.
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d2 = ir.getChannelData(ch); for (let i = 0; i < d2.length; i++) d2[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d2.length, 3.2); }
  const conv = ctx.createConvolver(); conv.buffer = ir; SFX.rev = ctx.createGain(); SFX.rev.gain.value = .55;
  SFX.rev.connect(conv); conv.connect(SFX.out);
  // vento de fundo: ruído filtrado com um filtro que oscila devagar
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  src.buffer = buf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = .06;
  lfo.frequency.value = .08; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  src.connect(f); f.connect(g); g.connect(SFX.out); src.start(); SFX.wind = g;
}
// ===== som espacial =====
// Se o som tem posição no mundo, ele passa por um PannerNode com HRTF ("função de transferência
// relativa à cabeça"): um filtro medido em cabeças reais que imita como a orelha recebe o som de
// cada direção. Com fone de ouvido dá para saber se a explosão foi à esquerda ou atrás de você.
// Em vez de mover o "ouvinte" a cada quadro, levo a posição do som para o espaço da câmera
// (rel = posição − câmera, girada pelo inverso da rotação da câmera): o ouvinte fica parado na origem.
let curPos = null;
const _rel = new THREE.Vector3(), _iq = new THREE.Quaternion();
function dest(c) {
  if (!curPos) return SFX.out;
  const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; // o volume pela distância já vem do vol()
  _rel.set(curPos.x || 0, curPos.y || 0, curPos.z || 0).sub(camera.position).applyQuaternion(_iq.copy(camera.quaternion).invert());
  if (_rel.lengthSq() < 1) _rel.set(0, 0, -1);
  _rel.normalize();
  if (p.positionX) { p.positionX.value = _rel.x; p.positionY.value = _rel.y; p.positionZ.value = _rel.z; } else p.setPosition(_rel.x, _rel.y, _rel.z);
  // longe, o ar "come" os agudos: a explosão distante vira um ronco abafado
  const far = Math.hypot((curPos.x || 0) - camera.position.x, (curPos.z || 0) - camera.position.z);
  if (far > 28) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(500, 15000 * Math.exp(-(far - 28) / 55)); p.connect(lp); lp.connect(SFX.out); } else p.connect(SFX.out);
  return p;
}
// para sons montados fora deste arquivo (core/sfx_pack.js): liga um nó na saída (com posição) e no eco
export function route(node, rev = 0) { const c = SFX.ctx; node.connect(dest(c)); send(c, node, rev); }
// limite de vozes: numa briga com 30 monstros, o que não cabe no ouvido só gasta processador
let voices = 0; const MAX_VOICES = 90;
export function voiceOk(gain = 1) { return voices < MAX_VOICES * (gain < .08 ? .6 : 1); }
export function holdVoice(src) { voices++; src.addEventListener('ended', () => { voices--; src.disconnect(); }, { once: true }); return src; }
export function nz(dur, { type = 'lowpass', f0 = 1000, f1 = f0, q = 1, gain = .5, attack = .005, delay = 0, rev = 0 } = {}) {
  const c = SFX.ctx; if (!c || !SFX.on || !Number.isFinite(gain) || gain <= .001 || !Number.isFinite(dur) || dur <= 0 || !Number.isFinite(f0) || !Number.isFinite(f1) || !Number.isFinite(delay) || !Number.isFinite(attack) || !voiceOk(gain)) return;
  const t = c.currentTime + delay, s = holdVoice(c.createBufferSource()), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = SFX.noise; f.type = type; f.Q.value = Number.isFinite(q) ? q : 1;
  f.frequency.setValueAtTime(Math.max(20, f0), t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.max(.001, attack)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest(c)); send(c, g, rev); s.start(t, rand(0, 1)); s.stop(t + dur + .05);
}
// manda uma parte do som para a reverberação
function send(c, node, amt) { if (amt > 0 && SFX.rev) { const s = c.createGain(); s.gain.value = amt; node.connect(s); s.connect(SFX.rev); } }
export function tn(dur, { type = 'sine', f0 = 440, f1 = f0, gain = .3, attack = .005, delay = 0, rev = 0 } = {}) {
  const c = SFX.ctx; if (!c || !SFX.on || !Number.isFinite(gain) || gain <= .001 || !Number.isFinite(dur) || dur <= 0 || !Number.isFinite(f0) || !Number.isFinite(f1) || !Number.isFinite(delay) || !Number.isFinite(attack) || !voiceOk(gain)) return;
  const t = c.currentTime + delay, o = holdVoice(c.createOscillator()), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.max(.001, attack)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest(c)); send(c, g, rev); o.start(t); o.stop(t + dur + .05);
}
export const vol = p => {
  if (!p) return 1;
  const d = typeof p.distanceTo === 'function' ? p.distanceTo(camera.position) : Math.hypot((p.x || 0) - camera.position.x, (p.y || 0) - camera.position.y, (p.z || 0) - camera.position.z);
  return Number.isFinite(d) ? clamp(1 - d / 450, .08, 1) : .5;
};
export const sound = {
  slash: () => { nz(.35, { type: 'bandpass', f0: 600, f1: 5000, q: 2, gain: .6, attack: .02 }); tn(.4, { f0: 1200, f1: 2400, gain: .08 }); },
  swordHit: (heavy = false) => {
    nz(heavy ? .16 : .11, { type: 'bandpass', f0: 2400, f1: 720, q: 2.8, gain: heavy ? .65 : .48, attack: .004 });
    tn(heavy ? .18 : .11, { type: 'triangle', f0: heavy ? 220 : 320, f1: 68, gain: heavy ? .42 : .28, attack: .003 });
    tn(.09, { type: 'sine', f0: 1850, f1: 920, gain: heavy ? .16 : .11, attack: .002 });
  },
  bowRelease: () => {
    tn(.09, { type: 'triangle', f0: 520, f1: 180, gain: .28, attack: .003 });
    nz(.14, { type: 'highpass', f0: 2600, f1: 1200, gain: .32, attack: .005 });
  },
  darkCast: () => {
    tn(.24, { type: 'sawtooth', f0: 170, f1: 72, gain: .22, attack: .015 });
    nz(.2, { type: 'bandpass', f0: 950, f1: 280, q: 3, gain: .24, attack: .01 });
  },
  meteor: () => nz(1.4, { f0: 150, f1: 1200, gain: .35, attack: 1.2 }),
  boom: p => { const v = vol(p); nz(2.2, { f0: 1500, f1: 60, gain: v, attack: .01 }); tn(1.4, { f0: 110, f1: 28, gain: .9 * v }); nz(.25, { type: 'highpass', f0: 3000, f1: 1000, gain: .4 * v }); },
  thunder: p => { const v = vol(p); nz(.18, { type: 'highpass', f0: 4000, f1: 1500, gain: .7 * v }); nz(2.5, { f0: 700, f1: 50, gain: .55 * v, delay: .08, attack: .05 }); },
  wave: () => { tn(1.1, { f0: 140, f1: 35, gain: .7 }); nz(1.3, { f0: 900, f1: 120, gain: .4, attack: .03 }); },
  crumble: p => nz(.9, { f0: 1400, f1: 180, gain: .45 * vol(p), attack: .01 }),
  wood: p => nz(.5, { type: 'bandpass', f0: 900, f1: 300, q: 3, gain: .4 * vol(p) }),
  hit: () => tn(.12, { type: 'square', f0: 260, f1: 90, gain: .12 }),
  hurt: () => { tn(.35, { f0: 180, f1: 55, gain: .6 }); nz(.2, { f0: 600, f1: 200, gain: .3 }); },
  die: p => nz(.5, { type: 'bandpass', f0: 700, f1: 120, q: 2, gain: .5 * vol(p) }),
  pickup: () => { tn(.25, { f0: 700, f1: 1400, gain: .18 }); tn(.3, { f0: 1050, f1: 2100, gain: .12, delay: .08 }); },
  warn: p => { tn(.11, { type: 'triangle', f0: 880, f1: 620, gain: .16 * Math.max(.6, vol(p)) }); tn(.09, { type: 'triangle', f0: 880, f1: 620, gain: .12, delay: .12 }); }, // golpe vindo de fora da tela: dois toques, do lado de onde vem
  nomana: () => tn(.25, { type: 'triangle', f0: 220, f1: 140, gain: .25 }),
  banner: () => { tn(.5, { type: 'triangle', f0: 330, gain: .2 }); tn(.7, { type: 'triangle', f0: 495, gain: .2, delay: .15 }); },
  baa: p => tn(.5, { type: 'sawtooth', f0: 420, f1: 360, gain: .05 * vol(p) }),
  bird: () => { for (let i = 0; i < 3; i++) tn(.07, { f0: 2600 + rand(0, 800), f1: 3600, gain: .025, delay: i * .11 }); },
  // passos por superfície (item 23): ruído filtrado por cima + grave por baixo; água é respingo
  step: (surface, hard = false) => {
    const g = hard ? .5 : .28;
    if (surface === 'water') { nz(.25, { f0: 1400, f1: 300, gain: g, attack: .01 }); nz(.15, { type: 'highpass', f0: 2500, gain: g * .5 }); return; }
    if (surface === 'snow') { nz(.22, { f0: 2200, f1: 500, gain: g * .8, attack: .01 }); nz(.12, { f0: 500, f1: 120, gain: g * .6 }); return; }
    if (surface === 'stone') { nz(.08, { type: 'bandpass', f0: 1400, f1: 700, q: 2, gain: g }); tn(.09, { f0: 140, f1: 70, gain: g * .8 }); return; }
    if (surface === 'wood') { tn(.1, { type: 'triangle', f0: 190, f1: 90, gain: g }); nz(.06, { type: 'bandpass', f0: 900, f1: 400, q: 3, gain: g * .7 }); return; }
    if (surface === 'mud') { nz(.28, { f0: 320, f1: 70, gain: g, attack: .02 }); return; }
    nz(.12, { f0: 500, f1: 140, gain: g, attack: .01 }); // grama
  }
};
export function setSound(on) { SFX.on = on; try { localStorage.setItem('reino-som', on ? '1' : '0'); } catch { /* ignora */ } if (SFX.out) SFX.out.gain.value = on ? .7 * settings.sfx : 0; }
// sons das magias e inimigos novos
// ===== desenho de som das magias =====
// Peças de montar: sino (parciais inarmônicas), estalos espalhados e o "golpe épico".
// O golpe épico é o som dos trailers: estalo agudo + queda grave sub (55→22 Hz) + corpo + estrondo
// filtrado + rabo de ronco longo + brilho no eco. Cada camada ocupa uma faixa de frequência,
// então somadas elas soam enormes sem embolar.
export const bell = (fs, dur, gain, rev = .6, delay = 0) => fs.forEach((f, i) => tn(dur * (1 - i * .12), { f0: f, f1: f * .996, gain: gain / (1 + i * .6), attack: .002, delay, rev }));
export const crackles = (n, span, { f = 2500, gain = .2, type = 'bandpass', delay = 0 } = {}) => { for (let i = 0; i < n; i++) nz(rand(.04, .14), { type, f0: f * rand(.6, 1.6), f1: f * .5, q: 3, gain: gain * rand(.5, 1), delay: delay + rand(0, span) }); };
export const riser = (dur, gain = .3) => nz(dur, { type: 'bandpass', f0: 250, f1: 6500, q: 2.5, gain, attack: dur * .92, rev: .4 });
export function epic(k = 1) {
  nz(.12, { type: 'highpass', f0: 7000, f1: 1800, gain: .45 + .3 * k, rev: .3 });               // estalo
  tn(2.6 + k, { f0: 58, f1: 21, gain: .65 + .4 * k, attack: .008 });                              // queda sub
  tn(.7, { type: 'triangle', f0: 160, f1: 38, gain: .35 * k + .1 });                              // corpo
  nz(2.4 + k * 1.5, { f0: 2600, f1: 45, gain: .45 + .45 * k, attack: .01, rev: .7 });            // estrondo
  nz(4 + k * 2, { f0: 320, f1: 35, gain: .22 + .25 * k, attack: .35, delay: .25, rev: .5 });     // ronco longo
  bell([1318, 1975, 2637], 2.2, .035 * k, 1.4, .05);                                             // brilho no eco
  crackles(Math.round(6 + 10 * k), 1.6 * k, { f: 1600, gain: .18 * k, delay: .2 });              // detritos caindo
}
Object.assign(sound, {
  epic: (p, k = 1) => epic(k * (p ? vol(p) : 1)),
  // corte: lâmina metálica ("shing") + sopro de ar
  slash: () => { bell([3150, 4720, 6080, 7900], .7, .09, .5); nz(.4, { type: 'bandpass', f0: 500, f1: 6000, q: 1.8, gain: .55, attack: .03 }); tn(.35, { type: 'sawtooth', f0: 900, f1: 2400, gain: .03 }); },
  // meteoro: assobio caindo + ar subindo até o impacto (o impacto chama epic)
  meteor: () => { tn(1.45, { f0: 2400, f1: 380, gain: .07, attack: .2 }); riser(1.4, .35); tn(1.4, { type: 'sawtooth', f0: 70, f1: 110, gain: .05, attack: 1.2 }); },
  boom: p => epic(.85 * vol(p)),
  wave: () => { tn(1.1, { f0: 130, f1: 30, gain: .85 }); nz(1.2, { type: 'bandpass', f0: 2400, f1: 250, q: 1.2, gain: .5, attack: .01, rev: .4 }); nz(.08, { type: 'highpass', f0: 5000, gain: .3 }); },
  quake: () => { tn(3, { f0: 48, f1: 22, gain: .95, attack: .05 }); nz(3.2, { f0: 500, f1: 40, gain: .75, attack: .08, rev: .5 }); crackles(14, 2.2, { f: 900, gain: .35, type: 'lowpass' }); nz(.15, { type: 'highpass', f0: 4000, f1: 1500, gain: .4 }); },
  tornado: () => { nz(3.2, { type: 'bandpass', f0: 250, f1: 1100, q: 2, gain: .5, attack: .5, rev: .3 }); nz(3, { type: 'bandpass', f0: 1800, f1: 600, q: 4, gain: .25, attack: .8 }); tn(3, { f0: 60, f1: 85, gain: .3, attack: .7 }); },
  thunder: p => { const v = vol(p); nz(.16, { type: 'highpass', f0: 6500, f1: 1800, gain: .75 * v, rev: .4 }); tn(.9, { f0: 75, f1: 30, gain: .5 * v, delay: .04 }); nz(3, { f0: 900, f1: 45, gain: .55 * v, delay: .1, attack: .06, rev: .8 }); },
  zap: p => { const v = vol(p); nz(.1, { type: 'highpass', f0: 5000, f1: 2500, gain: .35 * v }); tn(.18, { type: 'square', f0: 1400, f1: 300, gain: .06 * v }); },
  grab: () => tn(.4, { type: 'triangle', f0: 300, f1: 900, gain: .15 }),
  throw: () => nz(.3, { type: 'bandpass', f0: 1500, f1: 400, q: 2, gain: .4 }),
  hiss: () => nz(.3, { type: 'highpass', f0: 5000, f1: 3000, gain: .08, attack: .05 }),
  // gelo: cristais tilintando + estalo de congelar
  freeze: p => { const v = vol(p); bell([2093, 2637, 3136, 4186], 1.1, .07 * v, .9); nz(.5, { type: 'highpass', f0: 7000, f1: 2500, gain: .22 * v }); crackles(5, .4, { f: 5000, gain: .12 * v, type: 'highpass' }); },
  icewall: p => { const v = vol(p); tn(.8, { f0: 90, f1: 40, gain: .6 * v }); crackles(16, .7, { f: 3500, gain: .3 * v, type: 'highpass' }); bell([1568, 2349, 3136], 1.6, .08 * v, 1.1, .1); },
  shield: () => { [220, 330, 440, 660].forEach((f, i) => tn(1.1, { type: 'triangle', f0: f, f1: f * 1.01, gain: .05, attack: .08, rev: .8, delay: i * .03 })); },
  roots: p => { const v = vol(p); tn(.7, { type: 'sawtooth', f0: 95, f1: 55, gain: .07 * v, attack: .1 }); crackles(10, .8, { f: 700, gain: .3 * v, type: 'lowpass' }); nz(.9, { f0: 600, f1: 120, gain: .3 * v, attack: .2 }); },
  burn: p => { const v = vol(p); nz(1.4, { type: 'bandpass', f0: 400, f1: 1600, q: .8, gain: .4 * v, attack: .15, rev: .3 }); crackles(10, 1.2, { f: 3000, gain: .15 * v }); },
  whoosh: () => { tn(.9, { type: 'sawtooth', f0: 1500, f1: 600, gain: .07, attack: .05 }); nz(.8, { type: 'bandpass', f0: 800, f1: 3500, q: 1.5, gain: .5, attack: .1, rev: .4 }); bell([1760, 2640], .6, .05, .6, .1); },
  implode: p => { riser(.9, .4); tn(1, { f0: 30, f1: 140, gain: .4, attack: .8 }); setTimeout(() => epic(1.1 * vol(p)), 900); },
  // supernova: o maior ataque do jogo merece o maior som — estrondo grave em camadas
  // (sub que cai 55→20 Hz + ronco longo), estalo agudo, sino dourado em eco e detritos.
  supernova: p => { const v = p ? vol(p) : 1; epic(2.2 * v); bell([523, 784, 1046, 1568, 2093, 2637], 4.5, .12 * v, 1.8); tn(3.5, { f0: 55, f1: 20, gain: 1.1 * v, attack: .01, rev: .8 }); nz(3.5, { f0: 3000, f1: 40, gain: .7 * v, attack: .01, rev: .9 }); crackles(24, 2.5, { f: 2000, gain: .3 * v, delay: .3 }); riser(1.2, .5); },
  clone: () => { bell([880, 1320, 1760], .9, .06, 1); nz(.5, { type: 'bandpass', f0: 3000, f1: 1200, q: 3, gain: .15, rev: .5 }); },
  block: () => { tn(.15, { type: 'square', f0: 900, f1: 600, gain: .1 }); tn(.3, { f0: 1800, f1: 1700, gain: .08 }); },
  // teleporte: ar sugado ao contrário + estalo + brilho
  blink: () => { nz(.3, { type: 'bandpass', f0: 600, f1: 5000, q: 2, gain: .4, attack: .26 }); tn(.12, { f0: 1800, f1: 600, gain: .2, delay: .27 }); bell([2637, 3520], .7, .05, .9, .28); },
  shoot: (kind, p) => kind === 'arrow' ? nz(.12, { type: 'bandpass', f0: 2500, f1: 1200, q: 4, gain: .25 * vol(p) }) : tn(.5, { type: 'sawtooth', f0: 200, f1: 90, gain: .08 * vol(p) }),
  heal: p => tn(.4, { f0: 600, f1: 900, gain: .06 * vol(p) }),
  roar: p => { tn(1.2, { type: 'sawtooth', f0: 90, f1: 50, gain: .35 * vol(p) }); nz(1.2, { f0: 600, f1: 150, gain: .3 * vol(p) }); },
  perk: () => { tn(.3, { type: 'triangle', f0: 523, gain: .18 }); tn(.3, { type: 'triangle', f0: 659, gain: .18, delay: .1 }); tn(.5, { type: 'triangle', f0: 784, gain: .18, delay: .2 }); }
});
let rainGain = null;
export function rainLevel(k) {
  const c = SFX.ctx; if (!c) return;
  if (!rainGain) {
    const src = c.createBufferSource(), f = c.createBiquadFilter(); rainGain = c.createGain();
    src.buffer = SFX.noise; src.loop = true; f.type = 'highpass'; f.frequency.value = 1200; rainGain.gain.value = 0;
    src.connect(f); f.connect(rainGain); rainGain.connect(SFX.out); src.start();
  }
  rainGain.gain.value = k * .16;
}

// todo som chamado com uma posição (Vector3) entre os argumentos vira espacial
export function registerSounds(list) {
  for (const k of Object.keys(list)) {
    const fn = list[k];
    sound[k] = (...args) => { const old = curPos; curPos = args.find(a => a && a.isVector3) || old; try { return fn(...args); } finally { curPos = old; } };
  }
}
registerSounds({ ...sound });
