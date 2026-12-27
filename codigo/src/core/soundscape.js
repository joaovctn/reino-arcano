// O som de cada lugar: eco de catedral, caverna úmida, quarto abafado, vento na serra.
// @imports-begin
import { rand } from './math.js';
import { SFX, nz, tn } from './audio.js';
// @imports-end
// secs: quanto dura o eco · wet: quanto dele se ouve · cut: agudos que passam (Hz) · wind: vento de fundo · floor: som do passo · drip: goteira
export const PLACE_SOUND = {
  fora: { secs: 0, wet: 0, cut: 20000, wind: .06 }, serra: { secs: 0, wet: 0, cut: 20000, wind: .13 },
  casa: { secs: .35, wet: .14, cut: 6200, wind: .012, floor: 'wood' },
  cripta: { secs: 1.8, wet: .3, cut: 9000, wind: .02, floor: 'stone', drip: 1 }, fornalha: { secs: 1.4, wet: .22, cut: 8000, wind: .05, floor: 'stone' },
  catedral: { secs: 3.6, wet: .42, cut: 15000, wind: .02, floor: 'stone', drip: 1 }, raiz: { secs: 1.6, wet: .26, cut: 7000, wind: .02, floor: 'mud', drip: 1.6 },
  trono: { secs: 3.2, wet: .38, cut: 15000, wind: .02, floor: 'stone' }, carcaca: { secs: 1.2, wet: .3, cut: 4800, wind: .015, floor: 'mud', drip: .8 },
  raide: { secs: 2.6, wet: .34, cut: 12000, wind: .03, floor: 'stone' }, desafio: { secs: 2, wet: .3, cut: 11000, wind: .02, floor: 'stone' },
  abismo: { secs: 4, wet: .44, cut: 7000, wind: .07, floor: 'stone', drip: .6 }, arena: { secs: .9, wet: .16, cut: 18000, wind: .04, floor: 'stone' }, vale: { secs: 1.1, wet: .12, cut: 20000, wind: .08 }
};
const echo = new Map(); let node = null, cur = '', dripT = 3;
function impulse(c, secs) { // eco: ruído que morre aos poucos; quanto mais tempo passa, menos agudo sobra (o ar e a pedra comem os agudos primeiro)
  const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const u = i / n, a = 1 - .88 * u; low += a * ((Math.random() * 2 - 1) - low); d[i] = low * Math.pow(1 - u, 2.6); } } return b;
}
export const placeKey = (inst, place, high) => inst ? (PLACE_SOUND[place] ? place : 'cripta') : high ? 'serra' : 'fora';
export const floorOf = () => PLACE_SOUND[cur]?.floor || null;
export function tickSoundscape(dt, key) {
  const c = SFX.ctx; if (!c || !SFX.comp) { cur = key; return; }
  if (!node) { node = { cut: c.createBiquadFilter(), wet: c.createGain(), conv: null }; node.cut.type = 'lowpass'; node.cut.frequency.value = 20000; node.wet.gain.value = 0; SFX.out.disconnect(); SFX.out.connect(node.cut); node.cut.connect(SFX.comp); node.wet.connect(SFX.comp); cur = ''; }
  const P = PLACE_SOUND[key] || PLACE_SOUND.fora, t = c.currentTime;
  if (key !== cur) {
    cur = key; node.cut.frequency.setTargetAtTime(P.cut, t, .25); node.wet.gain.setTargetAtTime(P.wet, t, .3); SFX.wind?.gain.setTargetAtTime(P.wind, t, .6);
    if (P.secs) { if (!echo.has(P.secs)) echo.set(P.secs, impulse(c, P.secs)); const v = c.createConvolver(); v.buffer = echo.get(P.secs); node.cut.connect(v); v.connect(node.wet); const old = node.conv; node.conv = v; if (old) { node.cut.disconnect(old); old.disconnect(); } }
    else if (node.conv) { const old = node.conv; node.conv = null; setTimeout(() => { try { node.cut.disconnect(old); old.disconnect(); } catch { /* já solto */ } }, 1500); }
  }
  if (P.drip && (dripT -= dt * P.drip) <= 0) { dripT = rand(1.6, 5); const f = rand(900, 1700); tn(.09, { f0: f, f1: f * 1.7, gain: .035, attack: .002, rev: .5 }); if (Math.random() < .4) nz(.05, { type: 'highpass', f0: 3000, gain: .012, delay: .05 }); }
}
