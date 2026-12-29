// Diário de missões + bússola (item 5).
// @imports-begin
import { mission } from '../meta/missions.js';
import { requestMarks } from '../world/village2.js';
import { REGIONS } from '../world/regions.js';
import { meta, saveMeta } from '../meta/talents.js';
import { ANCIENT, learned } from '../world/ancient.js';
import { campMarks } from '../world/camps.js';
import { portalOn, portals } from '../world/travel.js';
import { S, player } from '../state.js';
import { flatForward, oldPower } from '../magic/spells.js';
import { FACTIONS, nextAt, rankName, rankOf } from '../meta/rep.js';
import { chainObjective } from '../world/chain.js';
import { raidReady, startRaid } from '../world/events.js';
import { APPRENTICES, HIRE_COST, companionOn, hireCompanion } from '../world/companion.js';
import { banner } from './hud.js';
import { openProfessions } from '../meta/professions.js';
// @imports-end
//
// O jogo já tinha muitos objetivos espalhados (pedidos da vila, santuários antigos, guardiões das regiões,
// acampamentos, portais, missão ativa), mas cada um aparecia só num lugar. Aqui juntamos todos numa
// lista única (objectives) e você escolhe UM para "rastrear":
//   - a bússola no topo da tela aponta para ele e mostra a distância;
//   - o mapa grande desenha um círculo pulsando em volta dele.
// Abre com a tecla . (ponto) ou o botão 📜. Rastrear guarda só o id em meta.track: a posição é
// recalculada sempre, então objetivos que andam (missão da carroça) continuam certos.

export function objectives() {
  const out = [];
  { const c = chainObjective(); if (c) out.push(c); } // história da vila (world/chain.js)
  if (mission.marker) out.push({ id: 'mission', icon: '★', cat: 'Missão', name: mission.text || 'Missão ativa', x: mission.marker.x, z: mission.marker.z });
  for (const r of requestMarks()) out.push({ id: 'req:' + r.text, icon: r.done ? '❓' : '❗', cat: 'Vila', name: (r.who ? r.who + ': ' : '') + r.text + (r.done ? ' — volte para receber' : ` (${r.prog}/${r.goal})`), x: r.x, z: r.z });
  for (const R of REGIONS) if (!meta.regions?.[R.id]) out.push({ id: 'reg:' + R.id, icon: R.icon, cat: 'Chefe', name: `${R.bossName} — ${R.name}`, x: R.x, z: R.z });
  for (const a of ANCIENT) if (oldPower() && !learned(a.id)) out.push({ id: 'anc:' + a.id, icon: a.icon, cat: 'Santuário', name: `Santuário: ${a.name}`, x: a.x, z: a.z });
  for (const c of campMarks()) if (!c.won) out.push({ id: 'camp:' + c.name, icon: '🏰', cat: 'Acampamento', name: c.name, x: c.x, z: c.z });
  for (const p of portals()) if (!portalOn(p.id)) out.push({ id: 'portal:' + p.id, icon: '🌀', cat: 'Portal', name: `Portal: ${p.name}`, x: p.x, z: p.z });
  return out;
}
export const tracked = () => meta.track ? objectives().find(o => o.id === meta.track) || null : chainObjective(); // sem escolha, a bússola segue a história da vila

let el = null, comp = null;
export function toggleQuestLog() {
  if (el && !el.hidden) { el.hidden = true; return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'questlog'; document.body.appendChild(el);
    el.style.cssText = 'position:fixed;inset:0;z-index:73;display:grid;place-items:center;background:#05030fd0';
    el.onclick = e => { if (e.target === el) el.hidden = true; };
  }
  el.hidden = false; render();
}
const dist = o => Math.round(Math.hypot(o.x - player.x, o.z - player.z));
function render() {
  const list = objectives().sort((a, b) => dist(a) - dist(b));
  el.innerHTML = `<div style="width:min(560px,94vw);max-height:84vh;overflow:auto;background:#140e2bf2;border:1px solid #a78bfa66;border-radius:16px;padding:14px;color:#fff;font:14px system-ui">
    <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">📜 Diário de missões</b><button id="qlx" style="font-size:18px;background:none;border:0;color:#fff;cursor:pointer">✕</button></div>
    <div style="display:flex;gap:6px;margin:8px 0">${Object.entries(FACTIONS).map(([id, f]) => { const r = rankOf(id), v = meta.rep[id] || 0, nx = nextAt(r), lo = [0, 100, 300, 700, 1500][r];
      return `<div style="flex:1;padding:6px;border-radius:10px;background:#ffffff10;text-align:center"><b>${f.icon} ${f.name}</b><br><small>${rankName(r)}</small>
      <div style="height:5px;margin-top:4px;border-radius:3px;background:#0006;overflow:hidden"><i style="display:block;height:100%;width:${nx ? Math.round((v - lo) / (nx - lo) * 100) : 100}%;background:#a78bfa"></i></div></div>`; }).join('')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px">
      <button id="qlraid" ${raidReady() && S.mode === 'free' ? '' : 'disabled'} style="flex:1">👑 Chefe da semana${raidReady() ? '' : ' ✔'}</button>
      <button id="qlprof" style="flex:1">⚒️ Profissões</button>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">${companionOn() ? '<span style="opacity:.8">🧑‍🎓 Você já tem um aprendiz nesta partida.</span>' : Object.entries(APPRENTICES).map(([id, a]) => `<button data-hire="${id}" style="flex:1" ${S.playing ? '' : 'disabled'}>${a.icon} Contratar ${a.name} · ${HIRE_COST} 💎</button>`).join('')}</div>
    <p style="opacity:.75;margin:6px 0 10px">Toque num objetivo para rastrear: a bússola no topo aponta para ele.</p>
    ${list.length ? list.map(o => `<div class="ql" data-id="${encodeURIComponent(o.id)}" style="display:flex;gap:8px;align-items:center;padding:8px;margin:4px 0;border-radius:10px;cursor:pointer;background:${o.id === meta.track ? '#7c3aed88' : '#ffffff10'}">
      <span style="font-size:20px">${o.icon}</span><span style="flex:1"><small style="opacity:.65">${o.cat}</small><br>${o.name}</span><span style="opacity:.8">${dist(o)} m</span></div>`).join('') : '<p>Nada pendente por aqui. 🎉</p>'}
  </div>`;
  el.querySelector('#qlx').onclick = () => { el.hidden = true; };
  el.querySelector('#qlraid').onclick = () => { const r = startRaid(); if (r === 'ok') el.hidden = true; else banner(r === 'done' ? '👑 Você já venceu o chefe desta semana. Volta segunda!' : '👑 Só no modo Livre, sem outro evento acontecendo', 2.5); };
  el.querySelector('#qlprof').onclick = () => { el.hidden = true; openProfessions(); };
  for (const b of el.querySelectorAll('[data-hire]')) b.onclick = () => { const r = hireCompanion(b.dataset.hire); if (r === 'poor') banner(`Faltam cristais (${HIRE_COST} 💎)`, 2); else if (r === 'ok') el.hidden = true; render(); };
  for (const d of el.querySelectorAll('.ql')) d.onclick = () => { const id = decodeURIComponent(d.dataset.id); meta.track = meta.track === id ? null : id; saveMeta(); render(); };
}
// bússola: seta que gira conforme a direção do objetivo em relação ao seu olhar
export function updateQuestLog() {
  if (!comp) {
    comp = document.createElement('div'); comp.id = 'qcompass';
    comp.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:13;padding:3px 10px;border-radius:999px;background:#140e2bcc;border:1px solid #fde04788;color:#fff;font:12px system-ui;pointer-events:auto;cursor:pointer;display:none;white-space:nowrap;max-width:80vw;overflow:hidden;text-overflow:ellipsis';
    comp.onclick = () => toggleQuestLog(); document.body.appendChild(comp);
  }
  const o = S.playing && !S.dungeon ? tracked() : null;
  // com alvo travado, o quadro do alvo ocupa o topo: a bússola desce um pouco
  comp.style.top = document.getElementById('tgtframe')?.style.display === 'block' ? '128px' : '60px';
  comp.style.display = o ? 'block' : 'none'; if (!o) return;
  const f = flatForward(), dx = o.x - player.x, dz = o.z - player.z;
  const ang = Math.atan2(dx, -dz) - Math.atan2(f.x, -f.z); // 0 = em frente
  const html = `<span style="display:inline-block;transform:rotate(${(ang * 180 / Math.PI).toFixed(0)}deg)">⬆️</span> ${o.icon} ${o.name} · ${dist(o)} m`;
  if (comp._h !== html) { comp.innerHTML = html; comp._h = html; }
}
