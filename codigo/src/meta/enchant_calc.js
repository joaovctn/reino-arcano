// Encantar e reciclar (modo solo) e as contas de aparar e caçada. Puro, testável em Node.
// No mundo online quem sorteia, cobra e soma é o servidor (api/.../World/Enchants.cs e Zone.Parry.cs).
export const ENCHANTS = {
  forca:     { name: 'Força',     icon: '⚔️', slots: ['staff', 'gloves', 'ring'],           v: [.04, .07, .11], text: 'de dano' },
  vigor:     { name: 'Vigor',     icon: '❤️', slots: ['armor', 'helm', 'cloak', 'boots'],   v: [.04, .06, .09], text: 'de vida' },
  muralha:   { name: 'Muralha',   icon: '🛡️', slots: ['armor', 'helm', 'cloak'],            v: [.04, .06, .09], text: 'de defesa' },
  precisao:  { name: 'Precisão',  icon: '🎯', slots: ['staff', 'gloves', 'ring'],           v: [.02, .03, .05], text: 'de crítico' },
  sede:      { name: 'Sede',      icon: '🩸', slots: ['staff'],                             v: [2, 4, 6],       text: 'de vida por abate', flat: true },
  agilidade: { name: 'Agilidade', icon: '💨', slots: ['boots', 'cloak'],                    v: [.02, .03, .05], text: 'de velocidade' },
  fluxo:     { name: 'Fluxo',     icon: '💧', slots: ['staff', 'helm', 'ring'],             v: [.08, .14, .22], text: 'de mana por segundo' },
  ouro:      { name: 'Caçador',   icon: '🪙', slots: ['staff', 'armor', 'gloves', 'helm', 'boots', 'cloak', 'ring'], v: [.05, .08, .12], text: 'de ouro de monstros' }
};
export const ENCHANT_ODDS = [.6, .3, .1];
export const enchantRoom = it => (it?.rar || 0) >= 4 ? 3 : (it?.rar || 0) >= 2 ? 2 : 1;
export const enchantCost = it => ({ essence: 3 + (it.rar || 0) * 2 + (it.enc?.length || 0) * 2, gold: 60 * ((it.rar || 0) + 1) * (1 + (it.tier || 0)) });
export const recycleYield = it => (it.rar || 0) + 1 + Math.floor((it.tier || 0) / 2) + Math.floor((it.plus || 0) / 2) + (it.enc?.length || 0);
export function rollEnchant(it, has = [], rnd = Math.random) {
  const pool = Object.keys(ENCHANTS).filter(k => ENCHANTS[k].slots.includes(it.slot) && !has.some(h => h.startsWith(k + ':'))), r = rnd();
  return `${pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))]}:${r < ENCHANT_ODDS[2] ? 3 : r < ENCHANT_ODDS[2] + ENCHANT_ODDS[1] ? 2 : 1}`;
}
// devolve o motivo da recusa ou aplica; `at` = qual refazer quando não há mais espaço
export function enchantItem(it, at, purse, rnd = Math.random) {
  const enc = it.enc ||= [], full = enc.length >= enchantRoom(it), c = enchantCost(it); if (full && !(at >= 0 && at < enc.length)) return { ok: false, why: 'cheio' };
  if ((purse.essence || 0) < c.essence) return { ok: false, why: 'essencia' }; if ((purse.gold || 0) < c.gold) return { ok: false, why: 'ouro' };
  const rest = full ? enc.filter((_, i) => i !== at) : enc, got = rollEnchant(it, rest, rnd); if (full) enc[at] = got; else enc.push(got); return { ok: true, got, cost: c };
}
export function enchantSum(eq, id) { const E = ENCHANTS[id]; let t = 0; for (const it of Object.values(eq || {})) for (const e of it?.enc || []) { const [k, g] = String(e).split(':'); if (k === id && E.v[g - 1]) t += E.v[g - 1]; } return t; }
export const ROMAN = ['', 'I', 'II', 'III'];
export function enchantText(e, defs = ENCHANTS) { const [k, g] = String(e).split(':'), d = defs[k]; if (!d) return ''; const v = d.v[g - 1]; return `${d.icon} ${d.name} ${ROMAN[g] || ''} · +${d.flat ? v : Math.round(v * 100) + '%'} ${d.text}`; }

// ---------- aparar ----------
export const PARRY = { window: .38, cd: 1.2, riposteT: 3, riposteMul: 1.6, stun: 1.4 };
export const canParry = how => !how || how === 'salto' || how === 'investida' || how === 'tiro';

// ---------- caçada ----------
export const HUNT = { every: 200, first: 90, see: 42, r: 55, hpMul: 8, dmgMul: 1.25, scale: 1.4 };
export const PREY_NAMES = { wolf: 'Garra-Cinza', boar: 'Presa de Ferro', acid_slime: 'Poço Vivo', goblin: 'Zik, Ladrão de Reis', bandit: 'Mão Cortada', skeleton: 'Osso-Rei', spider: 'Viúva das Cinzas', orc: 'Urgash', cursed_knight: 'Sir Valen, o Perjuro', necro: 'Mãe dos Ossos', troll: 'Vô Geada', gargoyle: 'Asa de Basalto', minotaur: 'Chifre Rubro', magma_elem: 'Coração de Escória', abyss_demon: 'Azhul, o Faminto', elder_wyvern: 'Rainha das Tempestades', drowned: 'O Sineiro da Capital', bogtoad: 'Goela', hag: 'Tia Agnes', kingsguard: 'O Primeiro Juramento', storm_wolf: 'O Uivo de Cem Anos', sky_golem: 'A Muralha que Anda', high_wyvern: 'Mãe do Vendaval', ash_lord: 'Aquele que Soprou a Vela', broken_seraph: 'A Primeira Voz', star_eater: 'Buraco na Noite', hollow_giant: 'O Sino Vazio' };
export const AFFIXES = {
  veloz: { icon: '💨', name: 'Veloz', text: 'corre mais e salta duas vezes mais' }, vampira: { icon: '🩸', name: 'Vampira', text: 'se cura quando acerta você' }, espinhosa: { icon: '🌵', name: 'Espinhosa', text: 'devolve parte do seu golpe' },
  explosiva: { icon: '💥', name: 'Explosiva', text: 'explode ao cair: afaste-se' }, blindada: { icon: '🪨', name: 'Blindada', text: 'leva 30% menos dano; apare para abrir a guarda' }
};
export function pickPrey(zones, mobs, lv, rnd = Math.random) { // território com monstro perto do seu nível
  const ok = zones.filter(z => mobs[z.mobId] && mobs[z.mobId].lv <= lv + 3), top = Math.max(0, ...ok.map(z => mobs[z.mobId].lv)), near = ok.filter(z => mobs[z.mobId].lv >= Math.min(top, lv) - 8), list = near.length ? near : ok;
  return list.length ? list[Math.floor(rnd() * list.length)] : null;
}
export function pickAffixes(lv, rnd = Math.random) { const k = Object.keys(AFFIXES), out = []; const n = lv < 6 ? 1 : 2; while (out.length < n) { const a = k[Math.floor(rnd() * k.length)]; if (!out.includes(a)) out.push(a); } return out; }
