// Sons gravados: um arquivo só com tudo em fila (tools/sons/montar.py) e a tabela de onde cada um começa.
// @imports-begin
import { SFX, holdVoice, nz, registerSounds, route, sound, tn, voiceOk, vol } from './audio.js';
import { PACK, PACK_FILE } from './sfx_table.js';
import { camera } from './engine.js';
// @imports-end
// Enquanto ele não chega, ou se falhar, tocam os sons calculados de sfx_pack.js: nada fica mudo.
// mesa de volume: um número por gravação. Acertado medindo cada som novo contra o antigo (o que se repete muito fica mais baixo)
export const MIX = {
  golpe_espada: .5, golpe_pesado: .5, acerto_espada: .58, bloqueio: .8, arco_solta: .62, flecha_acerta: .84, esfera_sombria: .46, sombra_acerta: .56, raio: .67, meteoro_cai: .73, meteoro_impacto: 1, onda_choque: 1, terremoto: .62, pancada_chao: 1, congelar: 1, cura: .62,
  passo_grama: .34, passo_pedra: .42, rolamento: .6, heroi_dor: .85, bruto_dor: .5, bruto_morre: .7, rugido_chefe: .68, botao: .7, pegar_item: .75, subiu_nivel: .75, missao_feita: .7, sem_mana: .5, carga_maxima: .57, carregando: .55
};
const G = { buf: null, off: 0, state: '', last: {}, hum: null };
export const samplesReady = () => !!G.buf;
export function useSamples(on) { if (on) { G.buf = G.keep || G.buf; } else { G.keep = G.buf || G.keep; G.buf = null; } } // liga e desliga para comparar (testes)
export async function loadSamples() {
  const c = SFX.ctx; if (!c || G.state) return; G.state = 'load';
  try {
    const r = await fetch('./' + PACK_FILE); if (!r.ok) throw new Error('HTTP ' + r.status); const buf = await c.decodeAudioData(await r.arrayBuffer()), d = buf.getChannelData(0);
    let i = 0; const end = Math.min(d.length, buf.sampleRate * .3); while (i < end && Math.abs(d[i]) < .25) i++; if (i >= end) throw new Error('marker'); // o MP3 começa alguns ms atrasado, e cada navegador atrasa um tanto: o estalo diz quanto
    G.off = i / buf.sampleRate; G.buf = buf; G.state = 'ok';
  } catch (e) { G.state = 'falhou'; console.warn('[som] usando os sons calculados:', e?.message || e); }
}
// toca um som gravado. Devolve false quando ele ainda não existe (aí quem chamou toca o calculado).
// gain: volume · rate: velocidade (menor = mais grave e longo) · vary: quanto o tom varia, para dois golpes nunca saírem iguais
export function smp(name, { gain = 1, rate = 1, vary = .05, delay = 0, rev = .12 } = {}) {
  const L = PACK[name], c = SFX.ctx; if (!G.buf || !L || !c) return false; if (!SFX.on || gain < .004 || !voiceOk(gain)) return true;
  let k = Math.floor(Math.random() * L.length); if (L.length > 1 && k === G.last[name]) k = (k + 1) % L.length; G.last[name] = k; // nunca a mesma versão duas vezes seguidas
  const [at, dur] = L[k], s = holdVoice(c.createBufferSource()), g = c.createGain(); s.buffer = G.buf; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = gain * (MIX[name] ?? 1); s.connect(g); route(g, rev); s.start(c.currentTime + delay, G.off + at, dur); return true;
}
// o som de juntar força: começa um instante depois do toque (toque rápido não chia) e some ao soltar
export function humStart() {
  const c = SFX.ctx; if (!G.buf || !SFX.on || !c) return false; humStop(); const [at, dur] = PACK.carregando[0], s = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
  s.buffer = G.buf; s.playbackRate.value = dur / 2.4; g.gain.setValueAtTime(.0001, t + .14); g.gain.exponentialRampToValueAtTime(MIX.carregando, t + .4); s.connect(g); g.connect(SFX.out); s.start(t + .14, G.off + at, dur); G.hum = { s, g }; return true; // esticado para durar os 2,4 s da carga máxima
}
export function humStop() { const h = G.hum; if (!h) return false; G.hum = null; const t = SFX.ctx.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(.0001, t, .03); h.s.stop(t + .2); return true; }

// ---------- quais sons do jogo já têm gravação ----------
const pos = a => a.find(x => x && x.isVector3), far = p => p && p.distanceTo(camera.position) > 130;
const HEAVY = { axe_2h: 1, greatsword: 1.08, hammer: .9 };
const REC = {
  weaponSwing: (w, step = 0, heavy = false) => {
    if (w === 'spellblade' || w === 'scythe') return false; const k = [1, 1.07, .92][step] || 1;
    if (HEAVY[w]) return smp('golpe_espada', { rate: .62 * HEAVY[w] * k, gain: heavy ? 2.6 : 2 }) && smp('golpe_pesado', { rate: .7 * k, gain: heavy ? 1.7 : 1.2 });
    if (w === 'dual_sword') return smp('golpe_espada', { rate: 1.12 * k, gain: 1.4 }) && smp('golpe_espada', { rate: 1.2 * k, gain: 1.2, delay: .11 });
    return smp('golpe_espada', { rate: (w === 'katana' ? 1.22 : w === 'spear' ? 1.12 : 1) * k * (heavy ? .85 : 1), gain: heavy ? 2.2 : 1.6 });
  },
  swordSwing: (step = 0, heavy = false) => smp('golpe_espada', { rate: heavy ? .82 : 1, gain: heavy ? 2.2 : 1.6 }),
  swordHit: (heavy = false) => smp('acerto_espada', { rate: heavy ? .86 : 1, gain: heavy ? 2.4 : 1.7 }),
  weaponHit: (w, heavy = false) => {
    if (w === 'hammer' || w === 'spellblade') return false; const o = { gain: heavy ? 2.4 : 1.7, rate: ({ axe_2h: .76, greatsword: .84, spear: 1.14, katana: 1.18, scythe: .92 }[w] || 1) * (heavy ? .92 : 1) };
    if (HEAVY[w]) tn(.3, { f0: 82, f1: 34, gain: heavy ? .8 : .6, attack: .003 }); return w === 'dual_sword' ? smp('acerto_espada', { ...o, gain: 1.4 }) && smp('acerto_espada', { ...o, gain: 1.2, delay: .075 }) : smp('acerto_espada', o);
  },
  block: () => smp('bloqueio', { gain: 1.8, rev: .3 }),
  bowRelease: heavy => smp('arco_solta', { gain: heavy === true ? 2.2 : 1.7, rate: heavy === true ? .85 : 1, vary: .08 }),
  arrowHit: p => smp('flecha_acerta', { gain: 1.7 * vol(p), vary: .1 }),
  darkCast: () => smp('esfera_sombria', { gain: 1.7, vary: .08, rev: .35 }),
  shadowHit: p => smp('sombra_acerta', { gain: 1.9 * vol(p), vary: .08, rev: .35 }),
  thunder: p => !far(p) && smp('raio', { gain: 1.9 * vol(p), vary: .12, rev: .3 }), // trovão de tempestade, longe, continua o de sempre
  zap: p => smp('raio', { gain: .8 * vol(p), rate: 1.35, vary: .12 }),
  meteor: () => smp('meteoro_cai', { gain: 1.7, vary: .02, rev: .25 }),
  meteorHit: (p, big = false) => smp('meteoro_impacto', { gain: (big ? 4.2 : 3.2) * vol(p), rate: big ? .74 : 1, vary: .04, rev: .45 }) && (tn(big ? 2.6 : 1.6, { f0: 62, f1: 24, gain: (big ? .9 : .55) * vol(p), attack: .008 }), true), // o grave de verdade vem de um tom puro por baixo: caixinha de celular não toca, fone e caixa de som tocam
  shockwave: () => smp('onda_choque', { gain: 2.8, rev: .35 }), wave: () => smp('onda_choque', { gain: 2.6, rate: .9, rev: .35 }),
  quake: () => smp('terremoto', { gain: 3, rev: .4 }), groundSlam: p => smp('pancada_chao', { gain: 3 * (p ? vol(p) : 1), rate: .92, rev: .4 }),
  freeze: p => smp('congelar', { gain: 1.7 * vol(p), rev: .4 }), heal: p => smp('cura', { gain: 1.4 * vol(p), vary: .03, rev: .6 }),
  step: (s, hard = false) => (s === 'stone' ? smp('passo_pedra', { gain: hard ? 1 : .62, vary: .1, rev: .1 }) : !['water', 'snow', 'wood', 'mud'].includes(s) && smp('passo_grama', { gain: hard ? .9 : .55, vary: .1, rev: 0 })),
  dodge: () => smp('rolamento', { gain: 1.4, vary: .08 }),
  hurt: () => { if (!G.buf) return false; tn(.25, { f0: 140, f1: 53, gain: .6, attack: .003 }); nz(.12, { f0: 1300, f1: 240, gain: .4 }); const n = performance.now(); if (n - (G.last.dor || 0) > 650) { G.last.dor = n; smp('heroi_dor', { gain: 1.4 }); } return true; }, // a pancada sempre; o gemido no máximo a cada 0,65 s
  roar: p => smp('rugido_chefe', { gain: 3 * vol(p), rate: .88, rev: .8 }),
  pickup: () => smp('pegar_item', { gain: 1.1 }), nomana: () => smp('sem_mana', { gain: 1.3 }), win: () => smp('missao_feita', { gain: 1.6, vary: 0, rev: .6 }), levelUp: () => smp('subiu_nivel', { gain: 2.2, vary: 0, rev: .7 }),
  chargeFull: () => smp('carga_maxima', { gain: 1.7, vary: .02, rev: .4 }), tap: () => smp('botao', { gain: .5 })
};
// monstros grandes (orc, goblin, trol, minotauro…): quanto maior o corpo, mais grave
export const bruteCry = (what, size, v) => what === 'hurt' ? smp('bruto_dor', { gain: 1.7 * v, rate: .7 + size * .3, vary: .09, rev: .25 }) : what === 'die' ? smp('bruto_morre', { gain: 2.2 * v, rate: .7 + size * .3, rev: .5 }) : false;
export function initSamples() {
  const list = {}; for (const k in REC) { const old = sound[k]; list[k] = (...a) => { if (REC[k](...a) === false) return old?.(...a); }; } registerSounds(list);
  // um clique discreto em todo botão de janela. Os botões de luta ficam de fora: o som deles é o do golpe
  addEventListener('click', e => { const b = e.target?.closest?.('button'); if (b && !b.closest('#l2cluster,#classskillbar,#spells,#spells2,#dashbtn,#jumpbtn') && !b.disabled) sound.tap(); }, true);
}
