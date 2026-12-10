// Cálculos puros da v34.0 (Visual Cinematográfico estilo Small Magic) — 100% testável no Node.

// #8 FOV Punch: mola amortecida que volta suavemente ao FOV base (70°)
export function stepFov(current, target, base = 70, dt = 0.016) {
  const nextTarget = target + (base - target) * Math.min(1, dt * 5.5);
  const nextCur = current + (nextTarget - current) * Math.min(1, dt * 14);
  return { fov: nextCur, target: nextTarget };
}

// #2 Lente gravitacional da Singularidade: intensidade baseada na distância da câmera
export function lensStrengthFor(dist, life, maxLife = 4.4) {
  if (life <= 0 || dist > 160) return 0;
  const grow = Math.min(1, (maxLife - life) * 2.8);
  const fade = Math.min(1, life * 2.5);
  const distK = Math.max(0.25, 1 - dist / 160);
  return Math.min(1, grow * fade * distK);
}

// #6 Cor e raio do círculo rúnico de mira por magia selecionada
export const AIM_RUNE_STYLE = {
  meteor: { color: [4.2, 1.6, 0.3], radius: 9 },
  quake: { color: [3.2, 1.9, 0.6], radius: 7 },
  tornado: { color: [1.4, 3.0, 4.2], radius: 7 },
  storm: { color: [1.6, 2.2, 4.5], radius: 6 },
  ice: { color: [1.2, 3.4, 4.6], radius: 6 },
  roots: { color: [1.2, 3.8, 1.4], radius: 8 },
  slash: { color: [3.4, 1.2, 4.4], radius: 5 },
  singularity: { color: [4.0, 2.2, 0.8], radius: 12 }
};
export function aimRuneFor(spellId) {
  return AIM_RUNE_STYLE[spellId] || { color: [2.2, 2.8, 4.2], radius: 5 };
}

// #10 Posição orbital de árvore/destroço girando ao redor da Singularidade
export function orbitPoint(cx, cy, cz, angle, radius, yOff) {
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + yOff,
    z: cz + Math.sin(angle) * radius
  };
}
