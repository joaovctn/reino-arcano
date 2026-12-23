// Portais de viagem rápida (item 8) + névoa de guerra do mapa grande (item 9).
// @imports-begin
import * as THREE from 'three';
import { REGIONS } from './regions.js';
import { meta, saveMeta } from '../meta/talents.js';
import { HALF, SIZE } from './mapdata.js';
import { groundY } from './buildings.js';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { learn } from '../meta/book.js';
import { enemies } from '../enemies/enemies.js';
import { pushOut } from './things.js';
import { onlineBlocks } from '../online/state.js';
// @imports-end
//
// PORTAIS: um círculo de pedras com um anel brilhante em cada região e na vila. Chegar perto (12 m)
// libera o portal para sempre (meta.portals). No mapa grande (M), tocar num portal liberado leva você
// até ele — mas só fora de combate (nenhum inimigo vivo a 30 m), senão vira fuga fácil.
//
// NÉVOA: o mapa é dividido numa grade 64×64. A cada meio segundo, as células num raio de ~70 m em volta
// de você ficam "vistas". Guardamos a grade como bits (64*64/8 = 512 bytes) num texto base64 em
// meta.fog, para caber no save sem pesar. O mapa grande pinta de escuro o que você ainda não viu.

// calculado na primeira vez que alguém pede (não no carregamento do módulo): a ordem dos imports
// circulares faz REGIONS ainda não existir quando este arquivo carrega
let PL = null;
export const portals = () => PL ??= [
  { id: 'vila', name: 'Vila', x: 18, z: 30 },
  ...REGIONS.map(r => { const d = Math.hypot(r.x, r.z) || 1, k = Math.max(0, d - r.r * .55) / d; return { id: r.id, name: r.name, x: Math.round(r.x * k), z: Math.round(r.z * k) }; }),
];
const T = { built: false, list: [], fogT: 0, bits: null, dirty: false, saveT: 0 };
const G = 64;

// ---------- névoa ----------
function loadFog() {
  T.bits = new Uint8Array(G * G / 8);
  try { if (meta.fog) { const s = atob(meta.fog); for (let i = 0; i < s.length && i < T.bits.length; i++) T.bits[i] = s.charCodeAt(i); } } catch { /* save antigo/corrompido: começa do zero */ }
}
const cellOf = v => Math.min(G - 1, Math.max(0, Math.floor((v + HALF) / SIZE * G)));
export function seen(cx, cy) { if (!T.bits) loadFog(); const i = cy * G + cx; return (T.bits[i >> 3] >> (i & 7)) & 1; }
export function reveal(x, z, r = 70) {
  if (!T.bits) loadFog();
  const R = Math.ceil(r / SIZE * G), cx = cellOf(x), cy = cellOf(z);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    if (i * i + j * j > R * R) continue;
    const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= G || Y >= G) continue;
    const k = Y * G + X; if (!((T.bits[k >> 3] >> (k & 7)) & 1)) { T.bits[k >> 3] |= 1 << (k & 7); T.dirty = true; }
  }
}
export const fogGrid = G;
export function fogPercent() { if (!T.bits) loadFog(); let n = 0; for (const b of T.bits) for (let k = 0; k < 8; k++) n += (b >> k) & 1; return Math.round(n / (G * G) * 100); }

// ---------- portais ----------
function buildPortal(p) {
  const g = new THREE.Group(), y = groundY(p.x, p.z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x8b8f9a, roughness: .9 });
  const geo = new THREE.BoxGeometry(.7, 2.6, .7);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, m = new THREE.Mesh(geo, stone); m.position.set(Math.cos(a) * 3.2, 1.2, Math.sin(a) * 3.2); m.rotation.y = -a; g.add(m); }
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.6, 3), transparent: true, opacity: .8, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .12, 8, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .25; g.add(ring);
  g.position.set(p.x, y, p.z); scene.add(g);
  return { p, g, ring, ringMat };
}
export const portalOn = id => !!meta.portals?.[id];
export function updateTravel(dt, now) {
  if (!S.playing || S.mode !== 'free' || S.dungeon || S.ar) return;
  if (!T.built) { T.built = true; meta.portals ??= {}; meta.portals.vila = true; T.list = portals().map(buildPortal); }
  for (const t of T.list) {
    const on = portalOn(t.p.id);
    t.ringMat.opacity = on ? .55 + .3 * Math.sin(now / 300) : .15; t.ring.rotation.z = now / 1500;
    if (!on && Math.hypot(player.x - t.p.x, player.z - t.p.z) < 12) {
      meta.portals[t.p.id] = true; saveMeta(); sound.pickup();
      banner(`🌀 Portal liberado: ${t.p.name} · abra o mapa (M) e toque nele para viajar`, 4); learn('portals');
    }
  }
  if ((T.fogT -= dt) <= 0) { T.fogT = .5; reveal(player.x, player.z); }
  if (T.dirty && (T.saveT -= dt) <= 0) { T.saveT = 5; T.dirty = false; meta.fog = btoa(String.fromCharCode(...T.bits)); saveMeta(); }
}
const busy = () => enemies.some(e => e.alive && !e.puppet && Math.hypot(e.pos.x - player.x, e.pos.z - player.z) < 30);
// chamado pelo mapa grande com a posição tocada (em metros do mundo); devolve true se viajou
export function tryTravelAt(x, z) {
  if (onlineBlocks('Viagem rápida')) return false;
  if (S.mode !== 'free' || S.dungeon) return false;
  const p = portals().find(q => portalOn(q.id) && Math.hypot(q.x - x, q.z - z) < 45); if (!p) return false;
  if (busy()) { banner('⚔️ Inimigos por perto: não dá para usar o portal agora', 2.5); return true; }
  player.x = p.x + 4.5; player.z = p.z; player.lastX = player.x; player.lastZ = player.z; player.vx = player.vz = 0;
  pushOut(player, .5); sound.pickup(); banner(`🌀 Você viajou até: ${p.name}`, 2.5); reveal(player.x, player.z);
  return true;
}
