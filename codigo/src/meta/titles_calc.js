// Sistema puro de Títulos MMORPG (v53.0 — Onda 3):
// Desbloqueados por nível, classe, abates, guilda e chefes. 100% testável no Node.

export const HERO_TITLES = [
  { id: 'novice', label: '<Aventureiro de Valdória>', req: () => true, desc: 'Título inicial de todo herói.' },
  { id: 'hunter', label: '<Caçador de Monstros>', req: c => (c.level || 1) >= 5 || (c.kills || 0) >= 15 || c.isAdmin, desc: 'Alcance Nível 5 ou derrote 15 monstros.' },
  { id: 'warlord', label: '<Campeão da Guerra>', req: c => (c.level || 1) >= 15 || c.heroClass === 'warrior' || c.isAdmin, desc: 'Alcance Nível 15 ou jogue como Guerreiro.' },
  { id: 'sharpshooter', label: '<Olho de Águia>', req: c => (c.level || 1) >= 15 || c.heroClass === 'archer' || c.isAdmin, desc: 'Alcance Nível 15 ou jogue como Arqueiro.' },
  { id: 'darklord', label: '<Senhor das Trevas>', req: c => (c.level || 1) >= 20 || c.heroClass === 'dark_mage' || c.isAdmin, desc: 'Alcance Nível 20 ou jogue como Mago das Trevas.' },
  { id: 'dragonslayer', label: '<Matador de Dragões>', req: c => (c.level || 1) >= 30 || c.isAdmin, desc: 'Alcance Nível 30 nos 5 Reinos.' },
  { id: 'legend', label: '<Lenda do Reino Arcano>', req: c => (c.level || 1) >= 40 || c.isAdmin, desc: 'Alcance Nível 40.' }
];

export function unlockedHeroTitles(ctx = {}) {
  return HERO_TITLES.filter(t => t.req(ctx));
}
