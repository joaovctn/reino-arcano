// Cálculos puros das 10 melhorias gráficas (v30.0) — 100% testável no Node (sem three.js nem DOM).

// #1 Raios de sol volumétricos (God Rays): mais fortes ao amanhecer/pôr do sol e olhando na direção do sol
export function godRayStrength(sunY, lookDot, rain = 0) {
  if (sunY <= 0.02 || lookDot <= 0.15) return 0;
  const elevBell = Math.sin(Math.min(1, sunY / 0.85) * Math.PI); // pico quando o sol está médio/baixo
  const align = Math.pow(Math.max(0, (lookDot - 0.15) / 0.85), 2.2);
  const dry = Math.max(0, 1 - rain * 1.4);
  return Math.min(1, elevBell * align * dry * 0.95);
}

// #4 Sombra das nuvens no chão: só aparece de dia com tempo aberto
export function cloudShadowAlpha(dayK, rain = 0) {
  return Math.max(0, Math.min(0.32, dayK * (1 - rain * 0.85) * 0.24));
}

// #6 Paleta de flores silvestres por bioma (0 = campo, 1 = neve, 2 = pântano, 3 = floresta)
export const FLOWER_PALETTES = [
  ['#fde047', '#ffffff', '#93c5fd', '#f9a8d4', '#fb923c'], // prados de Hyrule
  ['#e0f2fe', '#bae6fd', '#ffffff', '#c7d2fe', '#93c5fd'], // picos gelados
  ['#a3e635', '#c084fc', '#bef264', '#e879f9', '#fde047'], // pântano sombrio
  ['#fef08a', '#f472b6', '#ffffff', '#86efac', '#c4b5fd']  // floresta antiga
];
export function flowerPalette(biome = 0) {
  return FLOWER_PALETTES[biome] || FLOWER_PALETTES[0];
}

// #7 Conversão de altura (luminância) em normal tangent-space (0..255) para Normal Maps procedurais
export function heightToNormalRGB(hL, hR, hD, hU, strength = 2.2) {
  const dx = (hL - hR) * strength;
  const dy = (hD - hU) * strength;
  const dz = 1.0;
  const len = Math.hypot(dx, dy, dz) || 1;
  return [
    Math.round(((dx / len) * 0.5 + 0.5) * 255),
    Math.round(((dy / len) * 0.5 + 0.5) * 255),
    Math.round(((dz / len) * 0.5 + 0.5) * 255)
  ];
}

// #8 Perspectiva atmosférica (cor azulada luminosa no horizonte, dourada no pôr do sol, azul-marinho à noite)
export function aerialColor(dayK, dusk = 0) {
  const r = 0.08 + 0.42 * dayK + 0.34 * dusk;
  const g = 0.12 + 0.58 * dayK + 0.14 * dusk;
  const b = 0.22 + 0.70 * dayK - 0.16 * dusk;
  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}

// #10 Pós-processamento cinematográfico configurável ('cinema' | 'soft' | 'off')
export const POSTFX_MODES = ['cinema', 'soft', 'off'];
export function postFxPreset(mode = 'cinema', dayK = 1, rain = 0, dusk = 0) {
  if (mode === 'off') {
    return { contrast: 1.0, saturation: 1.0, vig: 0.0, grain: 0.0, bloomStr: 0.0, bloomThr: 3.5 };
  }
  const soft = mode === 'soft' ? 0.55 : 1.0;
  const night = 1 - dayK;
  const contrast = 1.0 + (0.12 + 0.05 * rain + 0.04 * night) * soft;
  const saturation = 1.0 + (0.18 - 0.12 * rain + 0.08 * dusk - 0.05 * night) * soft;
  const vig = (0.24 + 0.08 * night + 0.06 * rain) * soft;
  const grain = (0.011 + 0.008 * night) * soft;
  const bloomStr = (0.60 + 0.18 * night + 0.10 * dusk) * soft;
  const bloomThr = 2.35 - 0.20 * night;
  return { contrast, saturation, vig, grain, bloomStr, bloomThr };
}
