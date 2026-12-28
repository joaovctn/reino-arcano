// Desenho de cada peça: a forma vem do lugar do corpo (e da classe, na arma) e as cores, da própria peça.
// @imports-begin
import { armById } from '../meta/arms_calc.js';
import { ARM_CELLS, GEAR_CELLS, SHEET_AT, SHEET_COLS } from './item_sheet.js';
// @imports-end
export const SLOT_NAME = { Weapon: 'Arma', Armor: 'Armadura', Gloves: 'Luvas', Cloak: 'Capa', Legs: 'Calça', Boots: 'Botas' }, RARITY_NAME = ['Comum', 'Comum', 'Incomum', 'Raro', 'Épico', 'Lendário'];
const HEX = /^#[0-9a-f]{3,8}$/i, hex = (c, d) => HEX.test(c || '') ? c : d;
const SHAPE = {
  warrior: '<g transform="rotate(45 32 32)"><path d="M28 8 32 2l4 6v32h-8z" fill="url(#P)" stroke="#0009"/><path d="M32 4v36" stroke="#fff7" stroke-width="1.2"/><rect x="20" y="40" width="24" height="5" rx="2.5" fill="url(#T)" stroke="#0009"/><rect x="29.5" y="45" width="5" height="11" rx="1.5" fill="url(#C)" stroke="#0009"/><circle cx="32" cy="58.5" r="3.8" fill="url(#T)" stroke="#0009"/></g>',
  archer: '<g transform="rotate(20 32 32)"><path d="M22 5c17 9 17 45 0 54" fill="none" stroke="#000a" stroke-width="8"/><path d="M22 5c17 9 17 45 0 54" fill="none" stroke="url(#C)" stroke-width="5.4"/><path d="M33 24q3 8 0 16" fill="none" stroke="url(#T)" stroke-width="6.4"/><path d="M22 5v54" stroke="#e8e2d0" stroke-width="1.1"/><path d="M12 32h38" stroke="url(#P)" stroke-width="2.4"/><path d="m56 32-9-4.6v9.2z" fill="url(#P)" stroke="#0009"/><path d="m11 32-4-4m4 4-4 4m8-4-4-4m4 4-4 4" stroke="url(#T)" stroke-width="1.8"/></g>',
  mage: '<g transform="rotate(38 32 32)"><rect x="29.6" y="20" width="4.8" height="42" rx="2" fill="url(#C)" stroke="#0009"/><path d="M22 21c-3-10 2-17 10-19 8 2 13 9 10 19l-5-3H27z" fill="none" stroke="url(#P)" stroke-width="3.4"/><circle cx="32" cy="11.5" r="6" fill="url(#T)" stroke="#0009"/><circle cx="30" cy="9.4" r="1.8" fill="#fffc"/><rect x="28" y="27" width="8" height="3.4" rx="1.4" fill="url(#P)"/><rect x="28" y="44" width="8" height="3.4" rx="1.4" fill="url(#P)"/></g>',
  Armor: '<path d="M18 9 26 5q6 6 12 0l8 4 9 8-6 12-5-3 1 26q-13 9-26 0l1-26-5 3-6-12z" fill="url(#C)" stroke="#0009" stroke-width="1.4"/><path d="M22 18q10 8 20 0l1 18q-11 9-22 0z" fill="url(#P)" stroke="#0008"/><path d="M32 22v19" stroke="#0006" stroke-width="1.4"/><path d="M18 9 9 17l4 8 8-9zM46 9l9 8-4 8-8-9z" fill="url(#P)" stroke="#0008"/><path d="M20 44q12 7 24 0v4q-12 7-24 0z" fill="url(#T)" stroke="#0007"/><circle cx="32" cy="27" r="3" fill="url(#T)" stroke="#0008"/>',
  Gloves: '<path d="M21 34V15q0-4 3.4-4t3.4 4V9q0-4 3.6-4T35 9v4q0-4 3.4-4t3.4 4v5q0-3 3-3t3 4v18q0 6-4 9l-1 12H22l-1-12-9-12q-3-5 1-6 3-.6 5 2z" fill="url(#C)" stroke="#0009" stroke-width="1.4"/><path d="M22 26q11-7 24 1l-1 11q-11 5-22 0z" fill="url(#P)" stroke="#0008"/><path d="M20 46h24l2 12q-14 5-28 0z" fill="url(#P)" stroke="#0009"/><path d="M20 47h24l.6 4H19.4z" fill="url(#T)"/>',
  Cloak: '<path d="M24 8q8 6 16 0 6 5 8 18l6 30q-6 5-11 1-5 5-11 1-6 4-11-1-5 4-11-1l6-30Q18 13 24 8z" fill="url(#C)" stroke="#0009" stroke-width="1.4"/><path d="M27 18q-4 20-7 38m17-38q4 20 7 38M32 20v38" stroke="#0005" stroke-width="2" fill="none"/><path d="M22 9q10 9 20 0l4 7q-14 11-28 0z" fill="url(#P)" stroke="#0008"/><circle cx="32" cy="18" r="3.8" fill="url(#T)" stroke="#0009"/><path d="M12 55q5 4 9 1 5 4 11 1 6 3 11-1 5 3 9-1" stroke="url(#T)" stroke-width="2.4" fill="none"/>'
};
SHAPE.dark_mage = SHAPE.mage;
SHAPE.Legs = '<path d="M17 7h30l3 24-4 26H35l-3-28-3 28H18l-4-26z" fill="url(#C)" stroke="#0009" stroke-width="1.4"/><path d="M16 22q6 4 13 1l-1 14q-7 3-13-1zM48 22q-6 4-13 1l1 14q7 3 13-1z" fill="url(#P)" stroke="#0008"/><path d="M16.6 7h30.8l.8 6H15.8z" fill="url(#T)" stroke="#0009"/><circle cx="32" cy="10" r="2.6" fill="url(#P)" stroke="#0009"/>';
SHAPE.Boots = '<path d="M20 6h18l1 30q12 3 17 11v9H20q-3-10-1-20z" fill="url(#C)" stroke="#0009" stroke-width="1.4"/><path d="M19 5h20l.4 9H18.6z" fill="url(#T)" stroke="#0009"/><path d="M22 18h15l.6 15q-8 4-16 0z" fill="url(#P)" stroke="#0008"/><path d="M42 40q11 2 14 8v4H44z" fill="url(#P)" stroke="#0008"/><path d="M19 55h38v4H19z" fill="#0b0b10"/>';
let seq = 0;
/** SVG da peça, pronto para innerHTML: só entram cores conferidas, nunca texto vindo de fora. */
export function itemSvg(i, cls = 'warrior') {
  const n = ++seq, art = i.slot === 'Weapon' ? SHAPE[cls] || SHAPE.warrior : SHAPE[i.slot] || SHAPE.Armor, g = (id, c) => `<linearGradient id="${id}${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="color-mix(in srgb,${c} 62%,#fff)"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="color-mix(in srgb,${c} 52%,#000)"/></linearGradient>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs>${g('C', hex(i.color, '#6b7280'))}${g('P', hex(i.plate, '#9ca3af'))}${g('T', hex(i.trim, '#c89b3c'))}</defs>${art.replace(/url\(#([CPT])\)/g, `url(#$1${n})`)}</svg>`;
}

// ---------- foto 3D ----------
// A foto é do próprio modelo que o herói veste (tools/itemphotos.mjs). Uma folha por tipo de arma: a mochila só baixa a do tipo em uso.
const sheets = new Map();
export const cellOf = (i, arm) => { const list = i.slot === 'Weapon' ? ARM_CELLS : GEAR_CELLS, n = list.indexOf(i.id); return n < 0 ? null : { sheet: i.slot === 'Weapon' ? arm : 'gear', x: n % SHEET_COLS, y: Math.floor(n / SHEET_COLS), rows: Math.ceil(list.length / SHEET_COLS) }; };
/** Retrato da peça: mostra o desenho até a foto chegar, e fica com ele se a foto não vier. */
export function itemPic(i, me, cls = 'it-pic') {
  const p = document.createElement('span'), c = cellOf(i, armById(me.cls, me.stance).id); p.className = cls; const put = () => { p.innerHTML = ''; p.classList.add('ph'); p.style.backgroundImage = `url(assets/items/${c.sheet}.webp?${SHEET_AT})`; p.style.backgroundSize = `${SHEET_COLS * 100}% ${c.rows * 100}%`; p.style.backgroundPosition = `${c.x / (SHEET_COLS - 1) * 100}% ${c.rows > 1 ? c.y / (c.rows - 1) * 100 : 0}%`; };
  let s = c && sheets.get(c.sheet); if (s?.ok) { put(); return p; } p.innerHTML = itemSvg(i, me.cls); if (!c || typeof Image === 'undefined') return p;
  if (!s) { const img = new Image(); s = { ok: false, wait: [], img }; sheets.set(c.sheet, s); img.onload = () => { s.ok = true; for (const f of s.wait) f(); s.wait = []; }; img.onerror = () => sheets.delete(c.sheet); img.src = `assets/items/${c.sheet}.webp?${SHEET_AT}`; } s.wait.push(put); return p;
}
