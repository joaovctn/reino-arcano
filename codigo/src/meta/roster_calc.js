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
    createdAt: Date.now(),
    at: Date.now() // última mudança: é o que decide entre dois aparelhos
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
    if (next.name !== c.name || next.heroClass !== c.heroClass || next.title !== c.title) next.at = Date.now();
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
  return c ? [{ ...c, blank: true }] : []; // blank: ninguém criou, é só para a tela não nascer vazia
}

// ---------- a mesma lista em todos os aparelhos ----------
// O servidor guarda as plaquinhas (nome, classe, título) e tem, à parte, o herói de verdade de cada classe.
const CLS_OK = c => heroClassById(c).id === c;
/** O que o aparelho manda: só o que alguém criou. */
export const rosterToSend = (list, gone = {}) => ({ list: (list || []).filter(c => !c.blank && !c.auto).map(c => ({ id: c.id, name: c.name, cls: c.heroClass, title: c.title || '', at: c.at || c.createdAt || 1 })), gone });
// lista feita antes da v114 não tem a marca "blank": reconhece o herói automático pelo que ele é
const looksBlank = (c, accountId) => c.blank || !c.at && (c.level || 1) <= 1 && c.name.toLowerCase() === (defaultRosterForAccount(accountId)[0]?.name || '').toLowerCase();
/** Junta: plaquinhas do servidor + heróis que existem lá e ainda não têm plaquinha. heroes: [{ cls, level }] */
export function mergeRoster(local, doc, heroes, accountId) {
  const lv = Object.fromEntries((heroes || []).map(h => [h.cls, h.level])), old = new Map((local || []).map(c => [c.id, c])), gone = doc?.gone || {}, out = [];
  for (const c of doc?.list || []) if (CLS_OK(c.cls)) { const o = old.get(c.id); out.push({ realm: 'Vale de Valdória', gold: 0, createdAt: c.at, ...o, id: c.id, name: sanitizeHeroName(c.name), heroClass: c.cls, title: c.title || '', at: c.at, level: Math.max(lv[c.cls] || 1, o?.level || 1), blank: undefined, auto: undefined }); }
  for (const h of heroes || []) if (CLS_OK(h.cls) && !gone['sv_' + h.cls] && !out.some(c => c.heroClass === h.cls)) out.push({ ...defaultRosterForAccount(accountId, { heroClass: h.cls, level: h.level })[0], blank: undefined, auto: true, id: 'sv_' + h.cls });
  out.sort((a, b) => (lv[b.heroClass] || 0) - (lv[a.heroClass] || 0) || (a.createdAt || 0) - (b.createdAt || 0)); // quem tem herói de verdade primeiro, do mais forte ao mais fraco
  return out.length ? out.slice(0, MAX_CHARACTERS) : (local || []).filter(c => looksBlank(c, accountId)).slice(0, 1);
}
/** O automático de antes da v114 vira "blank" assim que a conta mostra ter coisa melhor. */
export const markBlank = (list, heroes, accountId) => (list || []).map(c => looksBlank(c, accountId) && !(heroes || []).some(h => h.cls === c.heroClass) ? { ...c, blank: true } : c);
