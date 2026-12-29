// Base pura do MMORPG v42.0 (testável em Node sem DOM/WebGL):
// - Contas de teste isoladas (ADM_Joao com Painel GM + Jogador_Comum começando no Nv 1)
// - Regras de Zona Segura (Cidade de Valdória)
// - Classificação de dificuldade do alvo por diferença de nível (estilo WoW / Lineage II)
// - Desativação global do modo de câmera/gestos (código preservado, UI e captura desligadas)

export const CAMERA_DISABLED = true;

export const mmoRuntime = { profile: 'jogador_nv1', admin: false, gmUsed: false };

export const SAFE_ZONE = {
  x: 0,
  z: 0,
  r: 52,
  name: 'Cidade de Valdória'
};

export const TEST_PROFILES = {
  adm_joao: {
    id: 'adm_joao',
    name: 'ADM_Joao',
    role: 'adm',
    badge: '🛡️ ADM',
    desc: 'Conta de Administrador — Painel GM completo para testes (não entra no ranking online)'
  },
  jogador_nv1: {
    id: 'jogador_nv1',
    name: 'Jogador_Comum',
    role: 'player',
    badge: '⚔️ Jogador',
    desc: 'Conta de jogador comum começando do Nível 1 com 1 magia inicial'
  }
};

export function isAdminAccount(acc) {
  if (!acc || typeof acc !== 'object') return false;
  return acc.admin === true || acc.profile === 'adm_joao';
}

// Conta ADM local de teste nunca envia placar para o ranking online público
export function canSubmitOnlineScore(acc, gmUsed = false) {
  if (gmUsed) return false;
  if (acc?.profile === 'adm_joao') return false;
  return true;
}

// A ponte do Castelo Rubro fica no céu, bem em cima da praça: sem isto o herói era imortal na primeira parte dela.
export const offWorld = { on: false };
export function inSafeZone(x, z, dungeonOn = false) {
  if (dungeonOn || offWorld.on) return false;
  return Math.hypot((x || 0) - SAFE_ZONE.x, (z || 0) - SAFE_ZONE.z) <= SAFE_ZONE.r;
}

// Cor e rótulo de dificuldade estilo WoW / Lineage II pela diferença (mobLv - playerLv)
export function targetDifficulty(mobLv, playerLv) {
  const diff = (mobLv || 1) - (playerLv || 1);
  if (diff <= -4) return { color: '#9ca3af', label: 'Trivial', skull: false };
  if (diff <= -1) return { color: '#4ade80', label: 'Fácil', skull: false };
  if (diff <= 2) return { color: '#facc15', label: 'Equilibrado', skull: false };
  if (diff <= 5) return { color: '#fb923c', label: 'Perigoso', skull: false };
  return { color: '#ef4444', label: 'Mortal', skull: true };
}

// Save inicial limpo para jogador comum Nível 1 (1 magia básica, 0 ouro/cristais)
export function freshPlayerMeta() {
  return {
    crystals: 0,
    gold: 0,
    levels: {},
    story: 0,
    best: 0,
    inv: [],
    eq: { staff: null, ring: null, cloak: null },
    look: { skin: '#d6a27a', hat: '#1e293b', robe: '#1f2937', orb: '#60a5fa' },
    lvl: { xp: 0, level: 1, points: 0, statPoints: 0, evo: [], spells: [], alt: {}, migrated: true },
    hotbar: ['storm'],
    hotbar2: false,
    extraHotbar: [],
    regions: {},
    camps: {},
    seenPrologue: true,
    firstRunDone: true,
    introSeen: true
  };
}

// Save inicial para conta ADM de teste (Nv 25, recursos para testar sistemas rapidamente)
export function freshAdminMeta() {
  return {
    crystals: 2500,
    gold: 10000,
    levels: { vida: 3, mana: 3, dano: 3 },
    story: 0,
    best: 0,
    inv: [],
    eq: { staff: null, ring: null, cloak: null },
    look: { skin: '#d6a27a', hat: '#7f1d1d', robe: '#18181b', orb: '#f59e0b' },
    lvl: { xp: 0, level: 25, points: 20, statPoints: 15, evo: [], spells: ['wave', 'shield', 'ice', 'slash', 'roots', 'blink', 'tornado', 'pillar', 'quake', 'spikes', 'meteor', 'rockfall', 'grab'], alt: {}, migrated: true },
    hotbar: null,
    hotbar2: false,
    extraHotbar: null,
    regions: {},
    camps: {},
    seenPrologue: true,
    firstRunDone: true,
    introSeen: true
  };
}
