// Liga as contas de quest_path_calc.js ao jogo: a estrela do mapa e o quadro da missão no solo.
// @imports-begin
import { S, player } from '../state.js';
import { online } from '../online/state.js';
import { isAdmin } from './account.js';
import { lvl } from './progress.js';
import { soloGoal } from './quest_path_calc.js';
import { MMO_QUESTS, questStatus } from './rpg_progression.js';
import { meta } from './talents.js';
import { getActiveRealmId } from '../world/realms_mmo.js';
import { MMO_MOBS, REALM_ZONES, WORLD_BOSSES_MMO } from '../world/mobs_mmo_calc.js';
import { tr } from '../ui/i18n.js';
import { canTravelRealm, realmById } from '../world/realms_calc.js';
import { mission } from './missions.js';
import { bossRest } from '../world/mobs_mmo.js';
// @imports-end
let el = null, t = 0, mine = null, sig = '';
export const lastGoal = () => mine;
export function soloPath() {
  if (S.mode !== 'mmorpg' || online.on || !S.playing || S.dungeon || S.tutorial) return null; const adm = isAdmin(), lv = lvl.level || 1;
  return soloGoal({ quests: MMO_QUESTS, status: q => questStatus(q, meta.mmoQuests, lv, adm), realm: getActiveRealmId(), lv, me: player, zones: REALM_ZONES, bosses: WORLD_BOSSES_MMO, mobLv: id => MMO_MOBS[id]?.lv || 1, realmName: id => tr(realmById(id).name), bossWait: bossRest, canGo: id => canTravelRealm(id, lv, adm) });
}
export function tickQuestPath(dt) {
  if ((t -= dt) > 0) return; t = .4; const g = soloPath();
  if (!g) { if (mine && mission.marker === mine) mission.marker = null; mine = null; if (el && !el.hidden) el.hidden = true; sig = ''; return; }
  if (!mission.marker || mission.marker === mine) { mine = { x: g.x, z: g.z }; mission.marker = mine; } // evento em andamento usa a estrela dele
  if (!el) { el = document.createElement('div'); el.id = 'soloquest'; el.className = 'on-quest'; document.body.append(el); } el.hidden = false;
  const n = meta.mmoQuests.active[g.q.id], s = [g.q.id, n, g.text, Math.round(Math.hypot(g.x - player.x, g.z - player.z))].join('|'); if (s === sig) return; sig = s;
  const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; el.append(e); }; el.replaceChildren(); add('b', `📜 ${tr(g.q.title)}`); if (n !== undefined) add('span', `${n} / ${g.q.count}`); add('span', tr(g.text)); add('span', `➤ ${Math.round(Math.hypot(g.x - player.x, g.z - player.z))} m`);
}
