// Lógica pura do Salão dos Heróis (Roster de até 4 personagens por conta — estilo Lineage II + MU Online, v54.0).
// Sem Three.js / DOM — 100% testável no Node.

import { heroClassById } from './classes_calc.js';

export const MAX_CHARACTERS = 4;

export function sanitizeHeroName(raw) {
  const clean = String(raw || '')
    .replace(/[<>&"'`/\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return clean;
}

export function isValidHeroName(raw) {
  const clean = sanitizeHeroName(raw);
  return clean.length >= 2 && clean.length <= 18;
}

export function createCharacterRecord({ name, heroClass = 'mage', level = 1, realm = 'Vale de Valdória', gold = 0, title = '<Aventureiro de Valdória>' } = {}) {
  const cleanName = sanitizeHeroName(name);
  if (!isValidHeroName(cleanName)) return null;
  const cls = heroClassById(heroClass);
  return {
    id: 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name: cleanName,
    heroClass: cls.id,
    level: Math.max(1, Math.floor(Number(level) || 1)),
    realm: String(realm || 'Vale de Valdória').slice(0, 32),
    gold: Math.max(0, Math.floor(Number(gold) || 0)),
    title: String(title || '').slice(0, 36),
    createdAt: Date.now()
  };
}

export function addCharacterToRoster(roster, char) {
  const list = Array.isArray(roster) ? [...roster] : [];
  if (!char || !isValidHeroName(char.name)) return { ok: false, reason: 'invalid_name', roster: list };
  if (list.length >= MAX_CHARACTERS) return { ok: false, reason: 'roster_full', roster: list };
  list.push(char);
  return { ok: true, roster: list, char };
}

export function deleteCharacterFromRoster(roster, charId) {
  const list = Array.isArray(roster) ? roster.filter(c => c.id !== charId) : [];
  return list;
}

export function updateCharacterInRoster(roster, charId, patch = {}) {
  const list = Array.isArray(roster) ? roster : [];
  return list.map(c => {
    if (c.id !== charId) return c;
    const next = { ...c };
    if (patch.name && isValidHeroName(patch.name)) next.name = sanitizeHeroName(patch.name);
    if (patch.heroClass) next.heroClass = heroClassById(patch.heroClass).id;
    if (typeof patch.level === 'number' && patch.level >= 1) next.level = Math.floor(patch.level);
    if (typeof patch.gold === 'number' && patch.gold >= 0) next.gold = Math.floor(patch.gold);
    if (typeof patch.realm === 'string') next.realm = patch.realm.slice(0, 32);
    if (typeof patch.title === 'string') next.title = patch.title.slice(0, 36);
    return next;
  });
}

export function defaultRosterForAccount(accountId = 'jogador_nv1', { isAdmin = false, heroClass = 'mage', level = 1, gold = 0 } = {}) {
  const baseName = isAdmin
    ? 'Lorde ADM'
    : accountId.startsWith('cloud:')
      ? sanitizeHeroName(accountId.slice(6)) || 'Aventureiro'
      : 'Aventureiro';
  const c = createCharacterRecord({
    name: baseName,
    heroClass,
    level: isAdmin ? Math.max(level, 44) : level,
    gold,
    title: isAdmin ? '<Lenda do Reino Arcano>' : '<Aventureiro de Valdória>'
  });
  return c ? [c] : [];
}
