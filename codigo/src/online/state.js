// Estado do mundo online, sem dependências: qualquer módulo pode perguntar "estou online?" sem criar ciclo de imports.
// @imports-begin
import { armById } from '../meta/arms_calc.js';
// @imports-end
export const online = { on: false, spawning: false, dead: false, me: null, cat: null, count: 0, pid: 0, eq3d: null, hit: null, cast: null, act: null, say: null };
// pontes usadas pelo combate: fora do mundo online não fazem nada
export function onlineCast(id) { globalThis.__casts?.push(arguments[0]); /* robô de testes */ if (online.on) online.cast?.(id); }
export function onlineHit(e, kind) { online.hit?.(e, kind); }
// coisas que só existem no jogo solo (montaria, masmorra, viagem…): o servidor não as conhece e desfaria o movimento
export function onlineBlocks(what) { if (!online.on) return false; online.say?.(`${what} ainda não existe no mundo online`); return true; }

// ---------- contas puras (testadas no Node) ----------
// Posição suave: guarda as fotos do servidor e desenha um pouco no passado, sempre ENTRE duas fotos conhecidas.
export function pushSample(buf, s) { buf.push(s); if (buf.length > 8) buf.shift(); }
export function sample(buf, t) {
  if (!buf.length) return null; const last = buf[buf.length - 1]; if (t >= last.t) return last;
  for (let i = buf.length - 1; i > 0; i--) { const a = buf[i - 1], b = buf[i]; if (t < a.t) continue; const k = (t - a.t) / Math.max(1, b.t - a.t); const dr = Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r)); return { t, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + dr * k, st: b.st }; }
  return buf[0];
}
// o equipamento do servidor no formato que o modelo 3D entende
export function eqFor3d(cls, stance, ids, items) {
  const style = armById(cls, stance).id, out = { staff: { tier: 0, plus: 0, weaponStyle: style } };
  for (const e of ids || []) { const [id, plus = 0] = Array.isArray(e) ? e : [e]; if (id === '-elmo') { out.noHelm = true; continue; } const it = items?.[id]; if (!it) continue; const g = { id, tier: it.tier, rar: it.rar, plus, color: it.color, plate: it.plate, trim: it.trim }; if (it.slot === 'Weapon') Object.assign(out.staff, g); else out[it.slot.toLowerCase()] = g; }
  return out;
}
// qual magia do servidor corresponde ao que o Mago Arcano acabou de fazer
const MAGE = new Set(['basic_arcane', 'slash', 'meteor', 'wave', 'storm', 'quake', 'tornado', 'ice', 'roots', 'heal', 'shield', 'pillar', 'spikes', 'rockfall', 'horizon', 'blink', 'cataclysm', 'singularity']);
const SAME = { embers: 'meteor', avalanche: 'meteor', prison: 'roots', totem: 'storm', tempest: 'storm', icewall: 'ice', blackhole: 'quake', pillars: 'pillar', phoenix: 'blink', tidal: 'wave', clap: 'wave' };
// nível da técnica pelos usos com acerto (mesma tabela do servidor, que chega no catálogo)
export const techRank = (uses, at) => 1 + (at || []).filter(n => (uses || 0) >= n).length;
export const mageSkill = id => MAGE.has(id) ? id : SAME[id] || 'arcane';
