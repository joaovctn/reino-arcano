// O ✕ das telas compridas. Muitas só fechavam num botão no fim da lista: no celular era preciso rolar tudo para sair.
const IDS = ['mutov', 'trialov', 'classselectov', 'wizov', 'talentsov', 'evoov', 'gearov', 'cosov', 'bookov', 'questov', 'achov', 'bestiary', 'setov', 'accov', 'boardov', 'dailyov', 'grimoire', 'coopov'];
const BACK = /^\W*(Voltar|Fechar|Pronto|Cancelar|Back|Close|Done|Cancel)\b|^[✕×]$/i; let x = null, target = null; const order = [];
const shown = e => e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const seen = b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
export function tickCloser() {
  for (const id of IDS) { const on = shown(document.getElementById(id)), i = order.indexOf(id); if (on && i < 0) order.push(id); else if (!on && i >= 0) order.splice(i, 1); }
  const el = order.length ? document.getElementById(order.at(-1)) : null, backs = el ? [...el.querySelectorAll('button')].filter(b => !b.disabled && BACK.test(b.textContent.trim()) && b.getClientRects().length) : []; target = backs.at(-1) || null;
  if (!target || backs.some(seen)) { if (x) x.hidden = true; return; }
  if (!x) { x = document.createElement('button'); x.id = 'xclose'; x.type = 'button'; x.textContent = '✕'; x.title = 'Fechar'; x.setAttribute('aria-label', 'Fechar'); x.onclick = e => { e.stopPropagation(); target?.click(); tickCloser(); }; document.body.append(x); }
  const r = el.getBoundingClientRect(); x.style.top = Math.max(8, r.top + 8) + 'px'; x.style.left = Math.min(innerWidth - 54, r.right - 54) + 'px'; x.hidden = false;
}
export function watchOverlays() { setInterval(tickCloser, 300); }
