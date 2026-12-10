// Cálculos puros de exploração (v29.0): Torres de Vigia, Fogueiras, Ruínas Elementais e Minas Secretas.
// Sem three.js nem DOM — 100% testável no Node.

export const WATCHTOWERS = [
  { id: 'village', name: 'Torre da Vila', x: -55, z: 48, h: 24 },
  { id: 'snow', name: 'Torre dos Picos', x: -420, z: -480, h: 28 },
  { id: 'swamp', name: 'Torre do Pântano', x: -460, z: 360, h: 26 },
  { id: 'forest', name: 'Torre da Floresta', x: 380, z: -410, h: 26 },
  { id: 'desert', name: 'Torre do Deserto', x: 640, z: 40, h: 28 }
];

export const CAMPFIRES = [
  { id: 'vil', name: 'Fogueira da Vila', x: -16, z: 18 },
  { id: 'north', name: 'Acampamento do Norte', x: -180, z: -260 },
  { id: 'east', name: 'Oásis do Leste', x: 480, z: 25 },
  { id: 'south', name: 'Clareira do Sul', x: -190, z: 240 }
];

export const RUINS = [
  { id: 'r_fire1', name: 'Braseiro da Colina', x: 110, z: -130, elem: 'fire' },
  { id: 'r_fire2', name: 'Altar das Cinzas', x: 580, z: -110, elem: 'fire' },
  { id: 'r_ice1', name: 'Monólito Gelado', x: -290, z: -340, elem: 'ice' },
  { id: 'r_ice2', name: 'Espelho de Geada', x: -120, z: -490, elem: 'ice' },
  { id: 'r_bolt1', name: 'Obelisco do Trovão', x: -320, z: 210, elem: 'bolt' },
  { id: 'r_bolt2', name: 'Pilar Tempestuoso', x: 260, z: 270, elem: 'bolt' }
];

export const CRYSTAL_VEINS = [
  { id: 'v1', x: -240, z: -410 },
  { id: 'v2', x: 420, z: -290 },
  { id: 'v3', x: 740, z: -80 },
  { id: 'v4', x: -520, z: 180 },
  { id: 'v5', x: 180, z: 420 }
];

// #6 Torre de Vigia: ativada quando o jogador alcança o topo
export function towerReached(px, py, pz, tower, groundY) {
  return Math.hypot(px - tower.x, pz - tower.z) < 8 && py >= groundY + tower.h - 4.5;
}

// #7 Hora do dia ao descansar na fogueira (0..1, onde 0.25 = amanhecer, 0.5 = meio-dia, 0.92 = noite)
export const REST_TIMES = { dawn: 0.27, noon: 0.5, night: 0.92 };
export function restTimeOf(kind) {
  return REST_TIMES[kind] ?? REST_TIMES.dawn;
}

// #9 Ruína elemental: confere se o elemento do golpe resolve a ruína
export function ruinMatchesElement(ruin, elem) {
  if (!ruin || !elem) return false;
  if (ruin.elem === 'bolt') return elem === 'bolt' || elem === 'storm' || elem === 'lightning';
  return ruin.elem === elem;
}
