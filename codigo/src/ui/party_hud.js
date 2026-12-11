// Quadro de Grupo (Party HUD) para o modo Cooperativo MMORPG (v46.0):
// @imports-begin
import { S } from '../state.js';
import { coop, coopPartyPeers } from '../net/coop.js';
import { realmById } from '../world/realms_calc.js';
// @imports-end
// Mostra nome, nível, reino e barra de HP ao vivo dos amigos conectados + selo "+15% XP em Grupo".

let el = null;
let tick = 0;

function ensurePartyHud() {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'partyhud';
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

export function updatePartyHud(dt) {
  if ((tick -= dt) > 0) return;
  tick = 0.35;
  const box = ensurePartyHud();
  const list = coop.on ? coopPartyPeers() : [];
  if (!S.playing || S.paused || !list.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const html = `<div class="ph-head">👥 Grupo (${list.length + 1}/4) · <span class="gold">+15% XP</span></div>` + list.map(p => {
    const pct = Math.max(0, Math.min(100, Math.round(((p.hp || 100) / Math.max(1, p.maxHp || 100)) * 100)));
    const r = realmById(p.realm || 'valdoria');
    return `<div class="ph-row">
      <div class="ph-top"><b>${p.name}</b><span>${r.icon} Nv ${p.lv || 1}</span></div>
      <div class="ph-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join('');
  if (box._h !== html) { box.innerHTML = html; box._h = html; }
}
