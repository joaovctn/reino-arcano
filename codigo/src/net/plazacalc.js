// Praça online: conferência pura do que chega da rede (sem three.js — testável no Node).
// Tudo que vem de outro jogador é tratado como NÃO confiável: número tem que ser número finito
// dentro do mapa, nome só com letras/números/espaço curtos, cor só #RRGGBB.
import { sanitizeEmote } from '../meta/content31calc.js';
const HEX = /^#[0-9a-fA-F]{6}$/;
const CLS_OK = new Set(['fire', 'ice', 'storm', 'nature', 'earth']);
export function parsePlaza(payload, edge = 1100) {
  let d; try { d = JSON.parse(payload); } catch { return null; }
  if (!d || typeof d !== 'object') return null;
  const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= edge;
  if (!num(d.x) || !num(d.z)) return null;
  const name = (typeof d.n === 'string' ? d.n : '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16) || 'Mago';
  const look = {};
  if (d.l && typeof d.l === 'object') for (const k of ['skin', 'hat', 'robe', 'orb']) if (typeof d.l[k] === 'string' && HEX.test(d.l[k])) look[k] = d.l[k];
  const r = typeof d.r === 'number' && Number.isFinite(d.r) ? d.r : 0;
  const out = { name, x: d.x, z: d.z, r, look };
  if (typeof d.c === 'string' && CLS_OK.has(d.c)) out.cls = d.c;
  if (typeof d.lv === 'number' && Number.isFinite(d.lv)) out.lv = Math.max(1, Math.min(99, Math.round(d.lv)));
  const emote = sanitizeEmote(d.e);
  if (emote) out.emote = emote;
  return out;
}
export const PLAZA_RADIUS = 170; // a "praça" é a vila: até 170 m do centro do mapa
