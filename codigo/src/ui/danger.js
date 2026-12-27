// Aviso de ataque que vem de fora da tela: um arco na borda, do lado de onde vem, que enche até a hora do golpe.
// @imports-begin
import { V, distXZ } from '../core/util.js';
import { player } from '../state.js';
import { MOBILE } from '../config.js';
import { sound } from '../core/audio.js';
import { groundY } from '../world/buildings.js';
import { toScreen } from '../aim.js';
// @imports-end
export const cues = [];
const LOOK = { swing: ['⚔️', '#ff4d3d'], shot: ['🏹', '#ffb02e'], area: ['💥', '#ff6a2a'] };
export const onScreen = p => { const s = toScreen(p); return s.front && s.x > 24 && s.x < innerWidth - 24 && s.y > 12 && s.y < innerHeight - 12; };
// ângulo na tela (0 = em frente, positivo = à direita) do que está em x,z, visto por quem olha para yaw
export const bearing = (x, z, me) => { const a = me.yaw + Math.PI - Math.atan2(x - me.x, z - me.z); return Math.atan2(Math.sin(a), Math.cos(a)); };
// kind: swing (corpo a corpo) · shot (tiro) · area (golpe no chão). src: { x, z } que pode se mexer
export function warn(kind, src, secs, key = src) {
  const p = V(src.x, groundY(src.x, src.z) + 1.2, src.z); if (onScreen(p)) return false;
  const old = cues.find(c => c.key === key); if (old) { old.t = 0; old.dur = secs; old.kind = kind; return true; }
  if (cues.length >= 4) cues.shift(); cues.push({ kind, src, key, t: 0, dur: Math.max(.25, secs) }); sound.warn?.(p); return true;
}
export const warnSwing = (e, secs = .55) => distXZ(e.pos, player) < (e.reach || 2) + 7 && warn('swing', e.pos, secs, e);
export const warnArea = (x, z, r, secs) => Math.hypot(x - player.x, z - player.z) < r + 6 && warn('area', { x, z }, secs, `${Math.round(x)},${Math.round(z)}`);
export const warnShot = (e, x, z, secs) => Math.hypot(x - player.x, z - player.z) < 3.5 && warn('shot', e.pos, secs, e);
export const cued = e => cues.some(c => c.key === e);
export function drawDanger(g, dt) {
  for (let i = cues.length - 1; i >= 0; i--) {
    const c = cues[i]; c.t += dt; if (c.t > c.dur + .12) { cues.splice(i, 1); continue; }
    const a = bearing(c.src.x, c.src.z, player), k = Math.min(1, c.t / c.dur), rx = innerWidth * (MOBILE ? .235 : .40), ry = innerHeight * (MOBILE ? .33 : .37), cx = innerWidth / 2, cy = innerHeight * .47, [ico, col] = LOOK[c.kind], w = .30;
    g.save(); g.lineCap = 'round'; g.globalAlpha = Math.min(1, c.t * 12) * (c.t > c.dur ? .4 : 1);
    const arc = (from, to, lw, st) => { g.beginPath(); for (let q = 0; q <= 10; q++) { const b = a + from + (to - from) * q / 10; g[q ? 'lineTo' : 'moveTo'](cx + Math.sin(b) * rx, cy - Math.cos(b) * ry); } g.lineWidth = lw; g.strokeStyle = st; g.stroke(); };
    arc(-w, w, 11, '#000a'); arc(-w, w, 5, '#ffffff30'); arc(-w * k, w * k, 6, col);
    g.font = `${k > .75 ? 22 : 18}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ico, cx + Math.sin(a) * (rx - 24), cy - Math.cos(a) * (ry - 24)); g.textBaseline = 'alphabetic'; g.restore();
  }
}
