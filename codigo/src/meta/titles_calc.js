// Sistema puro de Títulos MMORPG (v53.0 — Onda 3):
// Desbloqueados por nível, classe, abates, guilda e chefes. 100% testável no Node.

export const HERO_TITLES = [
  { id: 'novice', label: '<Aventureiro de Valdória>', req: () => true, desc: 'Título inicial de todo herói.' },
  { id: 'hunter', label: '<Caçador de Monstros>', req: c => (c.level || 1) >= 5 || (c.kills || 0) >= 15 || c.isAdmin, desc: 'Alcance Nível 5 ou derrote 15 monstros.' },
  { id: 'warlord', label: '<Campeão da Guerra>', req: c => (c.level || 1) >= 15 || c.heroClass === 'warrior' || c.isAdmin, desc: 'Alcance Nível 15 ou jogue como Guerreiro.' },
  { id: 'sharpshooter', label: '<Olho de Águia>', req: c => (c.level || 1) >= 15 || c.heroClass === 'archer' || c.isAdmin, desc: 'Alcance Nível 15 ou jogue como Arqueiro.' },
  { id: 'darklord', label: '<Senhor das Trevas>', req: c => (c.level || 1) >= 20 || c.heroClass === 'dark_mage' || c.isAdmin, desc: 'Alcance Nível 20 ou jogue como Mago das Trevas.' },
  { id: 'dragonslayer', label: '<Matador de Dragões>', req: c => (c.level || 1) >= 30 || c.isAdmin, desc: 'Alcance Nível 30 nos 5 Reinos.' },
  { id: 'legend', label: '<Lenda do Reino Arcano>', req: c => (c.level || 1) >= 40 || c.isAdmin, desc: 'Alcance Nível 40.' },
  // conquistas da v68: contam o que você fez, não o nível
  { id: 'jurado', label: '<o Jurado>', req: c => (c.trial?.warrior?.s || 0) >= 4, desc: 'Termine a missão do guerreiro.' },
  { id: 'ultima_mao', label: '<Mão que Não Erra>', req: c => (c.trial?.archer?.s || 0) >= 4, desc: 'Termine a missão do arqueiro.' },
  { id: 'guardiao_pagina', label: '<Guardião da Página>', req: c => (c.trial?.mage?.s || 0) >= 4, desc: 'Termine a missão do mago.' },
  { id: 'voz_dos_mortos', label: '<Voz dos Mortos>', req: c => (c.trial?.dark_mage?.s || 0) >= 4, desc: 'Termine a missão do necromante.' },
  { id: 'caca_presas', label: '<Caça-Presas>', req: c => (c.hunts || 0) >= 5, desc: 'Vença 5 caçadas de elite.' },
  { id: 'muralha', label: '<Muralha Viva>', req: c => (c.parries || 0) >= 100, desc: 'Apare 100 golpes.' },
  { id: 'andarilho', label: '<Andarilho>', req: c => (c.found?.length || 0) >= 6, desc: 'Encontre 6 segredos.' },
  { id: 'memoria', label: '<Memória do Reino>', req: c => (c.found?.length || 0) >= 12, desc: 'Encontre os 12 segredos.' },
  { id: 'matador', label: '<Matador de Reis>', req: c => (c.bossKills || 0) >= 25, desc: 'Derrote 25 chefes.' }
];

export function unlockedHeroTitles(ctx = {}) {
  return HERO_TITLES.filter(t => t.req(ctx));
}
