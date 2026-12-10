import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DRS_MIN_RATIO, bloomResolution, godRaySamples, shadowStride,
  spellLightPoolSize, stepPerfAdapt
} from '../src/core/enginecalc.js';

describe('v41.0 — Motor gráfico mais bonito e mais leve', () => {
  it('bloomResolution usa meia resolução (4x menos pixels) com piso seguro de 128px', () => {
    const d = bloomResolution(1920, 1080, 1.5);
    assert.equal(d.w, 1440);
    assert.equal(d.h, 810);
    const tiny = bloomResolution(200, 100, 1);
    assert.equal(tiny.w, 128);
    assert.equal(tiny.h, 128);
  });

  it('godRaySamples reduz amostras no celular e nos perfis com dithering', () => {
    assert.equal(godRaySamples(2, false), 28);
    assert.equal(godRaySamples(1, false), 18);
    assert.equal(godRaySamples(2, true), 14);
    assert.ok(godRaySamples(2, true) < godRaySamples(1, false));
  });

  it('shadowStride e spellLightPoolSize economizam GPU no celular', () => {
    assert.equal(shadowStride(false, false), 2);
    assert.equal(shadowStride(false, true), 3);
    assert.equal(shadowStride(true, false), 6);
    assert.equal(shadowStride(true, true), 8);
    assert.equal(spellLightPoolSize(false), 4);
    assert.equal(spellLightPoolSize(true), 2);
  });

  it('stepPerfAdapt reduz resolução suavemente antes de sacrificar sombras/bloom e sobe após 4s estáveis', () => {
    // 1º segundo abaixo de 36 FPS no celular: ainda não mexe (evita engasgo isolado)
    let st = stepPerfAdapt({ fps: 32, ratio: 1.2, maxRatio: 1.5, tier: 0, bad: 0, good: 0, mobile: true });
    assert.equal(st.changedRatio, false);
    assert.equal(st.bad, 1);
    // 2º segundo seguido abaixo de 36 FPS: baixa resolução em 0.12 mantendo tier 0
    st = stepPerfAdapt({ fps: 32, ratio: 1.2, maxRatio: 1.5, tier: 0, bad: st.bad, good: st.good, mobile: true });
    assert.equal(st.changedRatio, true);
    assert.equal(st.ratio, 1.08);
    assert.equal(st.tier, 0);
    // Já no piso de resolução + FPS < 28 por 2s: só então sobe o tier
    st = stepPerfAdapt({ fps: 22, ratio: DRS_MIN_RATIO, maxRatio: 1.5, tier: 0, bad: 1, good: 0, mobile: true });
    assert.equal(st.changedTier, true);
    assert.equal(st.tier, 1);
    // 4 segundos bons (>= 52 FPS): recupera tier primeiro, depois resolução
    st = stepPerfAdapt({ fps: 58, ratio: DRS_MIN_RATIO, maxRatio: 1.5, tier: 1, bad: 0, good: 3, mobile: true });
    assert.equal(st.changedTier, true);
    assert.equal(st.tier, 0);
    st = stepPerfAdapt({ fps: 58, ratio: 1.0, maxRatio: 1.5, tier: 0, bad: 0, good: 3, mobile: true });
    assert.equal(st.changedRatio, true);
    assert.equal(st.ratio, 1.1);
  });
});

describe('v41.0 — Pente fino: vazamentos de GPU, resets de partida e timers protegidos', () => {
  it('engine.js e postfx.js aplicam near 0.25, bloom meia resolução, dithering e zero alocação por quadro', () => {
    const eng = fs.readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
    const pfx = fs.readFileSync(new URL('../src/core/postfx.js', import.meta.url), 'utf8');
    assert.match(eng, /PerspectiveCamera\(70,\s*1,\s*\.25/);
    assert.match(eng, /bloomResolution\(/);
    assert.match(eng, /shadowStride\(/);
    assert.match(pfx, /godRaySamples\(/);
    assert.match(pfx, /float jitter/);
    assert.doesNotMatch(pfx, /camera\.getWorldDirection\(new THREE\.Vector3\(\)\)/);
  });

  it('visphys38, chaos39 e v40 compartilham geometrias/materiais e limpam estado ao reiniciar', () => {
    const v38 = fs.readFileSync(new URL('../src/fx/visphys38.js', import.meta.url), 'utf8');
    const c39 = fs.readFileSync(new URL('../src/world/chaos39.js', import.meta.url), 'utf8');
    const v40 = fs.readFileSync(new URL('../src/world/v40.js', import.meta.url), 'utf8');
    const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
    assert.match(v38, /export function initVisPhys38/);
    assert.match(v38, /export function resetVisPhys38/);
    assert.match(v38, /const starGeo =/);
    assert.match(c39, /const katStubGeo =/);
    assert.match(c39, /export function resetChaos39/);
    assert.match(v40, /const swordGeo =/);
    assert.match(v40, /const patchGeo =/);
    assert.match(v40, /export function resetV40/);
    assert.match(main, /initVisPhys38\(\);\s*warmUp\(\)/);
    for (const fn of ['resetGrand35', 'resetEpic36', 'resetEpic37', 'resetVisPhys38', 'resetChaos39', 'resetV40']) {
      assert.ok(main.split(`${fn}()`).length >= 3, `${fn}() deve ser chamado em prepare() e quit()`);
    }
  });

  it('timers atrasados em bosses.js, forge.js e spells.js checam S.playing', () => {
    const bosses = fs.readFileSync(new URL('../src/enemies/bosses.js', import.meta.url), 'utf8');
    const forge = fs.readFileSync(new URL('../src/magic/forge.js', import.meta.url), 'utf8');
    const spells = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
    assert.match(bosses, /S\.playing && e\.alive && distXZ/);
    assert.match(bosses, /S\.playing && e\.alive\) telegraph/);
    assert.match(forge, /setTimeout\(\(\) => \{ if \(!S\.playing\) return; area/);
    assert.match(spells, /setTimeout\(\(\) => \{ if \(S\.playing\) shockwave\(\); \}, 600\)/);
    assert.match(spells, /if \(S\.playing && e\.alive\) strike/);
  });
});
