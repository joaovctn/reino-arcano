// Cálculos puros do motor gráfico v41.0 (testáveis em Node sem WebGL):
// - Bloom em meia resolução (4× menos pixels no desfoque, halo mais cinematográfico)
// - Amostras dos God Rays com dithering (menos banding e 30–42% mais leve)
// - Cadência adaptativa de sombras no celular
// - Escalonamento dinâmico de resolução (DRS) mais responsivo

export const DRS_MIN_RATIO = 0.58;

export function bloomResolution(w, h, ratio = 1) {
  const r = Math.max(0.5, ratio || 1);
  return {
    w: Math.max(128, Math.floor(Math.max(1, w) * r * 0.5)),
    h: Math.max(128, Math.floor(Math.max(1, h) * r * 0.5))
  };
}

export function godRaySamples(level = 1, mobile = false) {
  if (mobile) return 14;
  return level === 2 ? 28 : 18;
}

export function shadowStride(calm = false, mobile = false) {
  if (calm) return mobile ? 8 : 6;
  return mobile ? 3 : 2;
}

export function spellLightPoolSize(mobile = false) {
  return mobile ? 1 : 2; // ficam sempre na cena (número fixo de luzes = nenhum shader recompilado no combate)
}

// DRS: baixa a resolução suavemente antes de sacrificar sombras/bloom; sobe só com 4s estáveis.
export function stepPerfAdapt({ fps, ratio, maxRatio, tier, bad = 0, good = 0, mobile = false }) {
  const softDrop = mobile ? 36 : 42;
  const hardDrop = 28;
  let nextRatio = ratio, nextTier = tier, nextBad = bad, nextGood = good;
  let changedRatio = false, changedTier = false;

  if (fps < softDrop) {
    nextGood = 0;
    nextBad = bad + 1;
    if (nextBad >= 2) {
      nextBad = 0;
      if (ratio > DRS_MIN_RATIO + 0.01) {
        nextRatio = Math.max(DRS_MIN_RATIO, Number((ratio - 0.12).toFixed(2)));
        changedRatio = true;
      } else if (fps < hardDrop && tier < 3) {
        nextTier = tier + 1;
        changedTier = true;
      }
    }
  } else {
    nextBad = 0;
    if (fps >= 52) {
      nextGood = good + 1;
      if (nextGood >= 4) {
        nextGood = 0;
        if (tier > 0) {
          nextTier = tier - 1;
          changedTier = true;
        } else if (ratio < maxRatio - 0.01) {
          nextRatio = Math.min(maxRatio, Number((ratio + 0.1).toFixed(2)));
          changedRatio = true;
        }
      }
    } else {
      nextGood = 0;
    }
  }
  return { ratio: nextRatio, tier: nextTier, bad: nextBad, good: nextGood, changedRatio, changedTier };
}
