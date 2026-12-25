// Editor dos botões: arrastar, aumentar e deixar transparente, como nos jogos de tiro do celular.
// @imports-begin
import { HUD_EDGE, HUD_ITEMS, HUD_PADS, O_MIN, S_MAX, S_MIN, clashes, cleanLayout, keepIn, layoutCss, mirrored, orient } from './hud_calc.js';
import { saveSettings, settings } from '../core/settings.js';
import { S } from '../state.js';
import { nearestButton } from './combat_pad_calc.js';
import { banner } from './hud.js';
// @imports-end
// Os botões reais ficam embaixo do editor e acompanham o dedo: o que se vê é o que vai ficar.
let sheet = null, el = null, lay = {}, undo = [], sel = null, group = false, wasPaused = false, swap = false, pend = false, ghosts = new Map(), from = null, unhide = false;
const side = () => orient(innerWidth, innerHeight), FIXED = [['f_menu', '#quickbar'], ['f_nome', '#unitframe'], ['f_online', '#onlineui']];
const paint = l => { if (!sheet) { sheet = document.createElement('style'); sheet.id = 'hudcss'; document.head.appendChild(sheet); } sheet.textContent = layoutCss(l); };
export function applyHud() { if (!el) paint(cleanLayout(settings.hud?.[side()])); }
export const hudSwap = () => !!settings.hud?.swap;
export function initHud() { applyHud(); addEventListener('resize', () => { if (el) closeHudEdit(false); applyHud(); }); }
export function askHudEdit() { if (S.playing) { openHudEdit(); return true; } pend = true; return false; } // no menu ainda não há botões: abre ao entrar no jogo
export function tickHudEdit() { if (pend && S.playing && !S.paused) { pend = false; openHudEdit(); } if (el && !S.playing) closeHudEdit(false); }
const vis = e => typeof e.checkVisibility === 'function' ? e.checkVisibility({ checkVisibilityCSS: true }) : (s => s.display !== 'none' && s.visibility !== 'hidden')(getComputedStyle(e));
const seen = s => { const e = document.querySelector(s); return e && vis(e) && e.getBoundingClientRect().width > 4 ? e : null; };
function boxes() {
  const out = []; for (const it of HUD_ITEMS) { const e = it.sel.map(seen).find(Boolean); if (!e) continue; const r = e.getBoundingClientRect(), v = lay[it.id]; out.push({ id: it.id, name: it.name, round: it.round, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, bw: e.offsetWidth, bh: e.offsetHeight, s: v?.s ?? 1, o: v?.o ?? 1 }); }
  for (const [id, s] of FIXED) { const e = seen(s); if (e) { const r = e.getBoundingClientRect(); out.push({ id, name: '', fixed: true, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }); } } return out;
}
const put = (b, x, y, s = b.s, o = b.o) => { lay[b.id] = { x: keepIn(x, b.bw * s, innerWidth) / innerWidth, y: keepIn(y, b.bh * s, innerHeight) / innerHeight, s, o, w: b.bw, h: b.bh }; };
const snap = () => { undo.push(JSON.stringify([lay, swap])); if (undo.length > 40) undo.shift(); };
const picked = list => group && HUD_PADS.includes(sel) ? list.filter(b => HUD_PADS.includes(b.id)) : list.filter(b => b.id === sel);
const q = s => el.querySelector(s);
function draw() {
  paint(lay); const list = boxes(), bad = clashes(list), keep = new Set(), many = group && HUD_PADS.includes(sel);
  for (const b of list) { keep.add(b.id); let g = ghosts.get(b.id); if (!g) { g = document.createElement('div'); g.dataset.h = b.id; q('.he-area').appendChild(g); ghosts.set(b.id, g); }
    g.className = `he-g${b.round ? ' round' : ''}${b.fixed ? ' fixed' : ''}${bad.has(b.id) ? ' bad' : ''}${b.id === sel || many && HUD_PADS.includes(b.id) ? ' sel' : ''}`; g.style.cssText = `left:${b.x - b.w / 2}px;top:${b.y - b.h / 2}px;width:${b.w}px;height:${b.h}px`; }
  for (const [id, g] of ghosts) if (!keep.has(id)) { g.remove(); ghosts.delete(id); }
  const b = list.find(x => x.id === sel), n = [...bad].filter(id => !id.startsWith('f_')).length; q('.he-name').textContent = b ? many ? 'Conjunto de ataque' : b.name : 'Toque em um botão para escolher';
  for (const [k, v] of [['s', b?.s], ['o', b?.o]]) { const i = q(`[data-r=${k}]`); i.disabled = !b; if (b) i.value = v; q(`[data-v=${k}]`).textContent = b ? Math.round(v * 100) + '%' : '—'; }
  q('[data-a=one]').disabled = !b || !lay[b.id]; q('[data-a=undo]').disabled = !undo.length; q('[data-a=group]').classList.toggle('on', group); q('[data-a=group]').setAttribute('aria-pressed', group); q('[data-a=left]').classList.toggle('on', swap);
  q('.he-warn').textContent = n ? `⚠️ Em vermelho: ${n} encostados` : 'Arraste para mudar de lugar'; q('.he-warn').classList.toggle('bad', !!n);
}
function resize(k, v) { const list = boxes(), p = picked(list); if (!p.length) return; const cx = p.reduce((a, b) => a + b.x, 0) / p.length, cy = p.reduce((a, b) => a + b.y, 0) / p.length;
  for (const b of p) k === 'o' ? put(b, b.x, b.y, b.s, v) : put(b, cx + (b.x - cx) * v / b.s, cy + (b.y - cy) * v / b.s, v); draw(); }
function shift(dx, dy, start) { const p = start; if (!p.length) return; const W = innerWidth, H = innerHeight; // o conjunto para inteiro na borda, sem se desmanchar
  const lim = (d, c, size, T) => { const lo = Math.max(...p.map(b => b[size] / 2 + HUD_EDGE - b[c])), hi = Math.min(...p.map(b => T - b[size] / 2 - HUD_EDGE - b[c])); return lo > hi ? 0 : Math.min(hi, Math.max(lo, d)); };
  dx = lim(dx, 'x', 'w', W); dy = lim(dy, 'y', 'h', H); for (const b of p) put(b, b.x + dx, b.y + dy); draw(); }
const ACT = {
  one() { snap(); for (const b of picked(boxes())) delete lay[b.id]; draw(); }, undo() { const u = undo.pop(); if (u) [lay, swap] = JSON.parse(u); draw(); }, group() { group = !group; draw(); },
  std() { snap(); lay = {}; swap = false; draw(); }, left() { snap(); const on = !swap; lay = {}; swap = on; paint(lay); if (on) lay = mirrored(boxes(), innerWidth, innerHeight); draw(); },
  cancel() { closeHudEdit(false); }, save() { closeHudEdit(true); }
};
function keys(e) { if (!el) return; e.stopImmediatePropagation(); const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (e.type !== 'keydown') return; if (e.code === 'Escape') { e.preventDefault(); return ACT.cancel(); } if (a && sel && e.target?.type !== 'range') { e.preventDefault(); if (!e.repeat) snap(); const k = e.shiftKey ? 10 : 1; shift(a[0] * k, a[1] * k, picked(boxes())); } }
export function openHudEdit() {
  if (el || !S.playing) return; const pz = document.getElementById('pause'); unhide = !pz.hidden; pz.hidden = true; wasPaused = unhide || S.paused; S.paused = true; document.exitPointerLock?.();
  lay = cleanLayout(settings.hud?.[side()]); swap = hudSwap(); undo = []; sel = null; group = false; ghosts = new Map(); document.body.classList.add('hud-edit');
  el = document.createElement('div'); el.id = 'hudedit'; el.innerHTML = `<div class="he-area"></div><div class="he-panel" role="dialog" aria-label="Ajustar botões"><div class="he-top"><span class="he-grip" title="Arraste o painel">✥</span><b class="he-name"></b><span class="he-warn"></span></div>
    <label>Tamanho <input type="range" data-r="s" min="${S_MIN}" max="${S_MAX}" step=".05"><b data-v="s"></b></label><label>Opacidade <input type="range" data-r="o" min="${O_MIN}" max="1" step=".05"><b data-v="o"></b></label>
    <div class="he-row"><button data-a="group">🔗 Mover conjunto</button><button data-a="left">🫲 Canhoto</button></div><div class="he-row"><button data-a="one">Voltar este</button><button data-a="std">Voltar todos</button><button data-a="undo">↩️ Desfazer</button></div><div class="he-row"><button data-a="cancel">Cancelar</button><button data-a="save" class="go">Salvar</button></div></div>`;
  document.body.appendChild(el); const area = q('.he-area'), panel = q('.he-panel'); for (const b of el.querySelectorAll('[data-a]')) b.onclick = () => ACT[b.dataset.a]();
  for (const i of el.querySelectorAll('[data-r]')) { i.onpointerdown = snap; i.oninput = () => resize(i.dataset.r, +i.value); }
  area.onpointerdown = e => { const list = boxes().filter(b => !b.fixed), i = nearestButton(e.clientX, e.clientY, list.map(b => ({ x: b.x + Math.max(-b.w / 2 + b.h / 2, Math.min(b.w / 2 - b.h / 2, b.w > b.h ? e.clientX - b.x : 0)), y: b.y, r: b.h / 2 })), 12); sel = i < 0 ? null : list[i].id; if (sel) { snap(); from = { id: e.pointerId, x: e.clientX, y: e.clientY, p: picked(list), moved: false }; area.setPointerCapture(e.pointerId); } draw(); };
  area.onpointermove = e => { if (from?.id !== e.pointerId) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (!from.moved && Math.hypot(dx, dy) < 5) return; from.moved = true; panel.classList.add('away'); shift(dx, dy, from.p); };
  area.onpointerup = area.onpointercancel = e => { if (from?.id !== e.pointerId) return; if (!from.moved) undo.pop(); from = null; panel.classList.remove('away'); draw(); };
  area.onwheel = e => { const b = boxes().find(x => x.id === sel); if (b) { snap(); resize('s', Math.min(S_MAX, Math.max(S_MIN, +(b.s - Math.sign(e.deltaY) * .05).toFixed(2)))); } };
  const grip = q('.he-top'); let g = null; grip.onpointerdown = e => { const r = panel.getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; grip.setPointerCapture(e.pointerId); }; grip.onpointerup = grip.onpointercancel = () => { g = null; };
  grip.onpointermove = e => { if (!g) return; const r = panel.getBoundingClientRect(); panel.style.cssText = `left:${Math.max(4, Math.min(innerWidth - r.width - 4, e.clientX - g[0]))}px;top:${Math.max(4, Math.min(innerHeight - r.height - 4, e.clientY - g[1]))}px;transform:none`; };
  addEventListener('keydown', keys, true); addEventListener('keyup', keys, true); draw();
}
export function closeHudEdit(save) {
  if (!el) return; if (save) { settings.hud = { ...settings.hud, [side()]: cleanLayout(lay), swap }; saveSettings(); }
  el.remove(); el = from = null; document.body.classList.remove('hud-edit'); removeEventListener('keydown', keys, true); removeEventListener('keyup', keys, true); applyHud(); if (unhide && S.playing) document.getElementById('pause').hidden = false; S.paused = S.playing && wasPaused; if (save) banner('🎛️ Botões salvos neste aparelho', 2);
}
