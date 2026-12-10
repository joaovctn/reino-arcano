// Praça online (item 14): outros jogadores que estão na VILA aparecem andando, em tempo real.
// @imports-begin
import * as THREE from 'three';
import { API_URL } from '../config.js';
import { settings } from '../core/settings.js';
import { S, player } from '../state.js';
import { animateWizard, buildWizard, coop } from './coop.js';
import { PLAZA_RADIUS, parsePlaza } from './plazacalc.js';
import { loadSignalR } from './rtc.js';
import { scene } from '../core/engine.js';
import { groundY } from '../world/buildings.js';
import { banner } from '../ui/hud.js';
import { savedName } from '../meta/leaderboard.js';
import { meta } from '../meta/talents.js';
import { toScreen } from '../aim.js';
import { PLAZA_EMOTES } from '../meta/content31calc.js';
import { CLASSES } from '../meta/wizard.js';
import { lvl } from '../meta/progress.js';
// @imports-end
//
// COMO FUNCIONA
//   1. No modo livre, sem cooperativo, ao entrar na vila (até 170 m do centro), o jogo abre uma
//      conexão SignalR com a API (o mesmo servidor do coop) e entra no grupo "plaza".
//   2. A cada 0,5 s manda um pacotinho: nome, x, z, direção e as cores do mago (≈120 bytes).
//   3. O servidor repassa para os outros da praça. Cada um vira um "fantasma": o mesmo boneco de mago,
//      que desliza suavemente até a última posição recebida (interpolação), com o nome em cima.
//   4. Saiu da vila → sai do grupo. Sem notícias de alguém por 6 s → o fantasma some.
// É só visual (ninguém luta junto aqui — para isso existe o cooperativo). Tudo que chega da rede
// passa por parsePlaza (net/plazacalc.js), que recusa números estranhos, nomes com símbolos e cores
// que não sejam #RRGGBB. Para desligar: settings.plaza = false.

const tmpV = new THREE.Vector3();
const P = { hub: null, connecting: false, inside: false, sendT: 0, ghosts: new Map(), failT: 0 };
function wantPlaza() {
  return !!API_URL && settings.plaza !== false && S.playing && S.mode === 'free' && !coop.on && !S.dungeon && !S.ar
    && Math.hypot(player.x, player.z) < PLAZA_RADIUS;
}
async function connect() {
  if (P.hub || P.connecting || performance.now() < P.failT) return;
  P.connecting = true;
  try {
    await loadSignalR();
    const hub = new window.signalR.HubConnectionBuilder().withUrl(API_URL + '/hubs/coop', { withCredentials: false }).withAutomaticReconnect().build();
    hub.on('plazaMove', (id, payload) => onMove(String(id).slice(0, 8), payload));
    hub.on('plazaLeft', id => drop(String(id).slice(0, 8)));
    hub.onclose(() => { P.hub = null; P.inside = false; clearGhosts(); });
    await hub.start(); P.hub = hub;
  } catch { P.failT = performance.now() + 60000; } // API dormindo ou fora: tenta de novo em 1 min
  P.connecting = false;
}
let myEmote = '', myEmoteUntil = 0, emoteBar = null;
function ensureEmoteBar() {
  if (emoteBar || typeof document === 'undefined') return;
  emoteBar = document.createElement('div');
  emoteBar.id = 'plazaemotes';
  emoteBar.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);display:none;gap:6px;z-index:8;background:#0e1222bb;padding:4px 8px;border-radius:999px;border:1px solid #ffffff28;pointer-events:auto';
  for (const [id, icon] of Object.entries(PLAZA_EMOTES)) {
    const b = document.createElement('button');
    b.textContent = icon;
    b.title = id;
    b.style.cssText = 'background:transparent;border:0;font-size:18px;cursor:pointer;padding:2px 4px';
    b.onclick = () => { myEmote = id; myEmoteUntil = performance.now() + 3500; P.sendT = 0; banner(`${icon} Emote enviado na praça!`, 1.4); };
    emoteBar.appendChild(b);
  }
  document.body.appendChild(emoteBar);
}
function formatTag(d) {
  const c = d.cls && CLASSES[d.cls] ? `${CLASSES[d.cls].icon} ` : '';
  const em = d.emote && PLAZA_EMOTES[d.emote] ? ` ${PLAZA_EMOTES[d.emote]}` : '';
  return `${c}${d.name} · Nv ${d.lv || 1}${em}`;
}
function onMove(id, payload) {
  const d = parsePlaza(payload); if (!d) return;
  let g = P.ghosts.get(id);
  if (!g) {
    if (P.ghosts.size >= 30) return;
    const w = buildWizard(); scene.add(w); w.position.set(d.x, groundY(d.x, d.z), d.z);
    const tag = document.createElement('div'); tag.className = 'plazatag'; tag.textContent = formatTag(d); document.body.appendChild(tag);
    g = { w, tag, tx: d.x, tz: d.z, r: d.r, seen: 0 }; P.ghosts.set(id, g);
    if (P.ghosts.size === 1) banner('👥 Outro mago chegou na praça da vila!', 2.5);
  }
  g.tx = d.x; g.tz = d.z; g.r = d.r; g.seen = performance.now(); g.tag.textContent = formatTag(d);
  const u = g.w.userData; try { if (d.look.skin) u.skin.color.set(d.look.skin); if (d.look.hat) u.hat.color.set(d.look.hat); if (d.look.robe) u.robe.color.set(d.look.robe); } catch { /* ok */ }
}
function drop(id) { const g = P.ghosts.get(id); if (!g) return; scene.remove(g.w); g.tag.remove(); P.ghosts.delete(id); }
function clearGhosts() { for (const id of [...P.ghosts.keys()]) drop(id); }
export function updatePlaza(dt) {
  const want = wantPlaza();
  ensureEmoteBar();
  if (emoteBar) emoteBar.style.display = want ? 'flex' : 'none';
  if (myEmote && performance.now() > myEmoteUntil) myEmote = '';
  if (want && !P.hub) connect();
  if (P.hub && want !== P.inside) { P.inside = want; P.hub.invoke(want ? 'PlazaJoin' : 'PlazaLeave').catch(() => { /* ok */ }); if (!want) clearGhosts(); }
  if (P.inside && (P.sendT -= dt) <= 0) {
    P.sendT = .5;
    const msg = JSON.stringify({ n: savedName() || 'Mago', x: +player.x.toFixed(1), z: +player.z.toFixed(1), r: +player.yaw.toFixed(2), l: meta.look || {}, c: meta.cls || '', lv: lvl.level || 1, e: myEmote });
    P.hub.invoke('PlazaMove', msg).catch(() => { /* ok */ });
  }
  const now = performance.now();
  for (const [id, g] of P.ghosts) {
    if (now - g.seen > 6000) { drop(id); continue; }
    const p = g.w.position, k = Math.min(1, dt * 6), dx = g.tx - p.x, dz = g.tz - p.z;
    const sp = Math.hypot(dx * k, dz * k) / Math.max(dt, 1e-3);
    p.x += dx * k; p.z += dz * k; p.y = groundY(p.x, p.z); g.w.rotation.y = g.r + Math.PI;
    animateWizard(g.w, { speed: sp, dt });
    const s = toScreen(tmpV.set(p.x, p.y + 2.6, p.z));
    g.tag.style.display = s.front ? 'block' : 'none'; g.tag.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;
  }
}
export const plazaCount = () => P.ghosts.size;
