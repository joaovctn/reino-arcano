// Caçada de elite no modo solo: uma presa com nome e poderes, escondida em uma região do reino atual.
// @imports-begin
import { AFFIXES, HUNT, PREY_NAMES, enchantText, pickAffixes, pickPrey, rollEnchant } from '../meta/enchant_calc.js';
import { scene } from '../core/engine.js';
import { S, player, stats } from '../state.js';
import { online } from '../online/state.js';
import { banner, popNumber } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { V } from '../core/util.js';
import { MMO_MOBS, mobStatsForSpecies, zonesForRealm } from './mobs_mmo_calc.js';
import { getActiveRealmId } from './realms_mmo.js';
import { lvl } from '../meta/progress.js';
import { rand } from '../core/math.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { flagAt } from './terrain.js';
import { spawnEnemy } from '../enemies/enemies.js';
import { damagePlayer } from '../player.js';
import { dangerRing } from '../fx/mechfx.js';
import { later } from '../fx/classfx.js';
import { meta, saveMeta } from '../meta/talents.js';
import { itemDisplayName, rollMmoItemForLevel } from '../meta/gear_mmo.js';
import { toast } from '../meta/achievements.js';
import { bossFightCard } from '../ui/fight_card.js';
import { rollLegendDrop, trialGoal } from '../meta/trials.js';
// @imports-end
// No mundo online a presa é uma só para todos e quem manda é o servidor (api/.../World/Zone.Hunt.cs).
export const soloHunt = { t: HUNT.first, on: null };
export const hasAffix = (e, a) => !!e.affix && e.affix.includes(a);
export function resetHunt() { if (soloHunt.on?.e?.alive) { soloHunt.on.e.alive = false; soloHunt.on.e.gone = true; scene.remove(soloHunt.on.e.g); } soloHunt.on = null; soloHunt.t = HUNT.first; }
// o que as telas mostram, solo ou online: { name, lv, x, z, r, af, hp }
export function huntView() {
  if (!S.playing || S.dungeon) return null; if (online.on) return online.me?.inst ? null : online.hunt; if (S.mode !== 'mmorpg') return null; const h = soloHunt.on; if (!h) return null;
  return { name: h.name, sp: h.sp.id, lv: h.sp.lv, x: h.seen ? h.e?.pos.x ?? h.x : h.x + h.ox, z: h.seen ? h.e?.pos.z ?? h.z : h.z + h.oz, r: h.seen ? 0 : HUNT.r, af: h.af, hp: h.e ? Math.ceil(h.e.hp / h.e.maxHp * 100) : 100 };
}
export function huntStart(name) { banner(`🐾 Caçada: ${name} foi vista! Siga a pegada no mapa`, 4); sound.warCry?.(); }
export function huntSeen(name, af) { banner(`🐾 ${name}! ${(af || []).map(a => AFFIXES[a]).filter(Boolean).map(a => `${a.icon} ${a.name}: ${a.text}`).join(' · ')}`, 5); sound.roar?.(V(player.x, 0, player.z)); }
export function startSoloHunt() {
  const z = pickPrey(zonesForRealm(getActiveRealmId()), MMO_MOBS, lvl.level || 1); if (!z) return false; let x = z.x, zz = z.z;
  for (let i = 0; i < 20; i++) { const a = rand(0, 6.283), r = z.r + rand(14, 40), nx = z.x + Math.cos(a) * r, nz = z.z + Math.sin(a) * r; if (inSafeZone(nx, nz, false) || Math.hypot(nx, nz) < 100 || flagAt(nx, nz)) continue; x = nx; zz = nz; break; }
  const a = rand(0, 6.283), r = rand(0, HUNT.r - 18), sp = MMO_MOBS[z.mobId]; soloHunt.on = { sp, name: PREY_NAMES[sp.id] || sp.name, x, z: zz, ox: Math.cos(a) * r, oz: Math.sin(a) * r, af: pickAffixes(sp.lv), left: 900, seen: false, e: null }; huntStart(soloHunt.on.name); return true;
}
function spawnPrey(h) {
  const sp = mobStatsForSpecies(h.sp.id, 1), e = spawnEnemy(h.sp.id, { x: h.x, z: h.z }); if (!e) return; const k = HUNT.scale;
  Object.assign(e, { hp: Math.round(sp.hp * HUNT.hpMul), maxHp: Math.round(sp.hp * HUNT.hpMul), dmg: Math.round(sp.dmg * HUNT.dmgMul), speed: sp.speed * (h.af.includes('veloz') ? 1.3 : 1), points: Math.round(sp.xp * 6), mobLevel: sp.lv + 1, mmoName: h.name, mmoSpecies: sp.id, passive: false, aggroR: 26, leashR: 80, aggroed: false, leashing: false, mmoHome: { x: h.x, z: h.z }, elite: 'presa', prey: true, affix: h.af });
  e.g.scale.multiplyScalar(k); e.height *= k; e.radius *= k; e.reach *= 1.15; h.e = e;
}
export function tickHunt(dt) {
  if (online.on || S.mode !== 'mmorpg' || !S.playing || S.paused || S.dungeon) return; const h = soloHunt.on;
  if (!h) { if ((soloHunt.t -= dt) <= 0) { soloHunt.t = HUNT.every; startSoloHunt(); } return; }
  const d = Math.hypot(player.x - (h.e?.pos.x ?? h.x), player.z - (h.e?.pos.z ?? h.z)); if (!h.e && d < 125) spawnPrey(h); else if (h.e?.alive && d > 190) { h.e.alive = false; h.e.gone = true; scene.remove(h.e.g); h.e = null; }
  if (!h.seen && d < HUNT.see) { h.seen = true; huntSeen(h.name, h.af); } h.left -= dt; if (h.left <= 0 && !h.e?.aggroed) { banner(`🐾 ${h.name} escapou`, 2.6); resetHunt(); soloHunt.t = HUNT.every; }
}
// ---------- os poderes da presa (chamados por enemies.js) ----------
export const preyArmor = e => hasAffix(e, 'blindada') && !(e.exposeT > 0) ? .7 : 1;
export function preyStruck(e, applied, dot) { if (!dot && hasAffix(e, 'espinhosa') && stats.hp > 0) damagePlayer(Math.min(applied * .08, stats.maxHp * .04), e, 'espinhos'); }
export function preyHit(e, dmg) { if (!hasAffix(e, 'vampira') || !e.alive) return; const n = Math.min(e.maxHp * .03, dmg * 5); e.hp = Math.min(e.maxHp, e.hp + n); popNumber(e.pos.clone().add(V(0, e.height + .6, 0)), `+${Math.round(n)}`, '#4ade80'); }
export function preyDeath(e) {
  if (!e.prey) return; const x = e.pos.x, z = e.pos.z; if (hasAffix(e, 'explosiva')) { dangerRing(x, z, 0, 9, 1.6); later(1.6, () => { if (S.playing && Math.hypot(player.x - x, player.z - z) < 9) damagePlayer(e.dmg * 2.2, e, 'explosão'); }); }
  const h = soloHunt.on; if (!h || h.e !== e) return; soloHunt.on = null; soloHunt.t = HUNT.every; const n = 4 + Math.floor(Math.random() * 3); meta.essence = (meta.essence || 0) + n; meta.hunts = (meta.hunts || 0) + 1; trialGoal('hunt'); rollLegendDrop('prey', e.mobLevel);
  const it = rollMmoItemForLevel(e.mobLevel, { minRar: 2 }); it.enc = [rollEnchant(it)]; if (meta.inv.length < 36) meta.inv.push(it); saveMeta(); toast(`🐾 ${h.name} caiu`, `+${n} ✨ · ${itemDisplayName(it)} · ${enchantText(it.enc[0])}`); bossFightCard(e);
}
