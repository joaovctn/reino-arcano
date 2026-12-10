// v39.0 — Regras puras (sem Three.js/DOM) para as 8 mecânicas fora da caixa + Barra Personalizável Unificada.
// Testável diretamente no Node.

// #1 Katamari Arcano (Bola Gigante de Destroços)
export const KATAMARI_CFG = { startR: 2.2, maxR: 11.5, speed: 16, dur: 12, cd: 18000 };
export function katamariGrow(r, amount = 0.45) {
  return Math.min(KATAMARI_CFG.maxR, r + amount);
}

// #2 Bolha de Tempo Localizada (5% velocidade, empilha projéteis)
export const BUBBLE_CFG = { radius: 13, dur: 9, timeScale: 0.05, cd: 16000 };
export function inTimeBubble(center, pos, r = BUBBLE_CFG.radius) {
  if (!center || !pos) return false;
  return Math.hypot(pos.x - center.x, pos.z - center.z) <= r;
}

// #3 Possessão de Criaturas
export const POSSESS_CFG = { dur: 14, range: 65, cd: 20000 };

// #4 Poções Arremessáveis Caóticas
export const CHAOS_POTIONS = {
  shrink: { id: 'shrink', icon: '🧪', name: 'Poção Encolher', scale: 0.24, dur: 12, radius: 12 },
  bounce: { id: 'bounce', icon: '🏀', name: 'Poção Borracha', dur: 10, radius: 14 },
  swap: { id: 'swap', icon: '🔀', name: 'Poção Troca', range: 80 }
};

// #5 Aldeões Vivos & Fofoqueiros
export const VILLAGER_LINES = {
  panic: ['😱 Ei, era minha padaria!!', '☄️ Olha o meteoro!!', '🏃 Corre que o mago pirou!', '🔥 Minhas galinhas!!'],
  cheer: ['👏 Uau, que magia linda!', '✨ Esse é o nosso mago!', '🎉 Manda outro corte!'],
  rebuild: ['🔨 Já vou consertar esse telhado...', '🧱 Lá vamos nós de novo...']
};
export function pickVillagerLine(mood = 'panic', rnd = Math.random) {
  const arr = VILLAGER_LINES[mood] || VILLAGER_LINES.panic;
  return arr[Math.floor(rnd() * arr.length) % arr.length];
}

// #6 Escultor de Terreno (Terraforming Livre)
export const SCULPT_MODES = [
  { id: 'raise', icon: '⬆️', name: 'Erguer Montanha', depth: -4.2, r: 10 },
  { id: 'dig', icon: '⬇️', name: 'Cavar Canal', depth: 4.5, r: 10 }
];
export function sculptSpec(modeId) {
  return SCULPT_MODES.find(m => m.id === modeId) || SCULPT_MODES[0];
}

// #7 Dimensão Invertida (Upside Down)
export const UPSIDE_CFG = { dur: 18, chestReward: 40, cd: 30000 };

// #8 Magia por Sopro e Grito (Volume do Microfone)
export const MIC_CFG = { blowMin: 0.08, shoutMin: 0.24 };
export function classifyMicVolume(rms) {
  if (rms >= MIC_CFG.shoutMin) return 'shout';
  if (rms >= MIC_CFG.blowMin) return 'blow';
  return 'quiet';
}

// #9 Catálogo Unificado de Poderes Especiais para a Barra Personalizável
export const DEFAULT_EXTRA_BAR = ['singularity', 'rewind', 'domain', 'asteroid', 'katamari', 'timebubble'];
export const EXTRA_SPELLS = [
  // Destruição & Supremos (incluindo os da barra superior!)
  { id: 'singularity', icon: '🕳️', name: 'Singularidade', cat: '🔥 Destruição' },
  { id: 'domain', icon: '☀️', name: 'Expansão de Domínio', cat: '🔥 Destruição' },
  { id: 'asteroid', icon: '☄️', name: 'Asteroide Estrelas', cat: '🔥 Destruição' },
  { id: 'blades', icon: '🗡️', name: 'Mil Lâminas', cat: '🔥 Destruição' },
  { id: 'tsunami', icon: '🌊', name: 'Tsunami', cat: '🔥 Destruição' },
  { id: 'colossal', icon: '🪨', name: 'Rocha Colossal', cat: '🔥 Destruição' },
  { id: 'bow', icon: '🏹', name: 'Arco Celestial', cat: '🔥 Destruição' },
  // Espaço, Tempo & Mobilidade
  { id: 'rewind', icon: '⏳', name: 'Voltar no Tempo', cat: '🌀 Espaço & Tempo' },
  { id: 'timebubble', icon: '🫧', name: 'Bolha do Tempo', cat: '🌀 Espaço & Tempo' },
  { id: 'portalA', icon: '🌀', name: 'Portal Azul (A)', cat: '🌀 Espaço & Tempo' },
  { id: 'portalB', icon: '🟠', name: 'Portal Dourado (B)', cat: '🌀 Espaço & Tempo' },
  { id: 'grapple', icon: '🧲', name: 'Gancho Arcano', cat: '🌀 Espaço & Tempo' },
  { id: 'zerog', icon: '🪐', name: 'Gravidade Zero', cat: '🌀 Espaço & Tempo' },
  { id: 'mirror', icon: '🪞', name: 'Espelho 2×', cat: '🌀 Espaço & Tempo' },
  // Caos & Criatividade (v39!)
  { id: 'katamari', icon: '⚽', name: 'Katamari Arcano', cat: '🎭 Caos & Criatividade' },
  { id: 'possess', icon: '🎭', name: 'Possessão', cat: '🎭 Caos & Criatividade' },
  { id: 'pot_shrink', icon: '🧪', name: 'Poção Encolher', cat: '🎭 Caos & Criatividade' },
  { id: 'pot_bounce', icon: '🏀', name: 'Poção Borracha', cat: '🎭 Caos & Criatividade' },
  { id: 'pot_swap', icon: '🔀', name: 'Poção Troca', cat: '🎭 Caos & Criatividade' },
  { id: 'sculpt_up', icon: '⬆️', name: 'Erguer Montanha', cat: '🎭 Caos & Criatividade' },
  { id: 'sculpt_dig', icon: '⬇️', name: 'Cavar Canal', cat: '🎭 Caos & Criatividade' },
  { id: 'upside', icon: '🙃', name: 'Dimensão Invertida', cat: '🎭 Caos & Criatividade' },
  { id: 'micmagic', icon: '🎙️', name: 'Sopro / Grito', cat: '🎭 Caos & Criatividade' },
  // Aliados, Transformações & Cósmicos
  { id: 'clones', icon: '👥', name: 'Clones Sombras', cat: '🌌 Cósmicos' },
  { id: 'avatar', icon: '🔥', name: 'Avatar de Chamas', cat: '🌌 Cósmicos' },
  { id: 'eclipse', icon: '🌑', name: 'Eclipse Solar', cat: '🌌 Cósmicos' },
  { id: 'prison', icon: '💎', name: 'Prisão Cristais', cat: '🌌 Cósmicos' },
  { id: 'colossus', icon: '🗿', name: 'Colosso Guardião', cat: '🌌 Cósmicos' },
  // v40.0 — Sandbox & Caos Épico
  { id: 'swords40', icon: '⚔️', name: '6 Espadas Halo', cat: '🎪 Sandbox v40' },
  { id: 'catapult40', icon: '🎯', name: 'Catapulta', cat: '🎪 Sandbox v40' },
  { id: 'war40', icon: '🚩', name: 'Guerra IA×IA', cat: '🎪 Sandbox v40' },
  { id: 'runepad40', icon: '✍️', name: 'Desenhar Runa', cat: '🎪 Sandbox v40' },
  { id: 'echo40', icon: '👻', name: 'Eco Passado', cat: '🎪 Sandbox v40' },
  { id: 'oil40', icon: '🛢️', name: 'Óleo Explosivo', cat: '🎪 Sandbox v40' },
  { id: 'mud40', icon: '🟤', name: 'Lama Pegajosa', cat: '🎪 Sandbox v40' },
  { id: 'ice40', icon: '🧊', name: 'Pista de Gelo', cat: '🎪 Sandbox v40' },
  { id: 'wheel40', icon: '🎲', name: 'Roleta do Caos', cat: '🎪 Sandbox v40' },
  { id: 'siege40', icon: '🔔', name: 'Cerco à Vila', cat: '🎪 Sandbox v40' }
];

export function toggleExtraBar(list, id, max = EXTRA_SPELLS.length) {
  const valid = new Set(EXTRA_SPELLS.map(s => s.id));
  if (!valid.has(id)) return Array.isArray(list) ? [...list] : [];
  const cur = Array.isArray(list) ? list.filter(x => valid.has(x)) : [];
  const i = cur.indexOf(id);
  if (i >= 0) cur.splice(i, 1);
  else if (cur.length < max) cur.push(id);
  return cur;
}
