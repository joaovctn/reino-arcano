// Posição, tamanho e transparência dos botões que o jogador ajusta (ui/hud_edit.js). Puro, testado no Node.
// Guardamos o CENTRO em fração da tela (0..1), e não em px: o mesmo ajuste serve se a tela mudar de tamanho.
export const S_MIN = .6, S_MAX = 1.8, O_MIN = .3, HUD_EDGE = 4;
export const HUD_PADS = ['atk', 'sk0', 'sk1', 'sk2', 'sk3', 'sk4'];
export const HUD_ITEMS = [ // id, nome, seletor, redondo
  ['atk', 'Ataque', '#l2atkbtn', 1], ...[0, 1, 2, 3, 4].map(i => ['sk' + i, `Técnica ${i + 1}`, `#l2cluster .l2-sk-${i}`, 1]),
  ['jump', 'Pular', '#jumpbtn', 1], ['dash', 'Esquivar', '#dashbtn', 1], ['mount', 'Montaria', '#mountbtn', 1], ['pet', 'Companheiro', '#petbtn', 1], ['air', 'Sopro e golpe aéreo', '#breathbtn|#plungebtn', 1],
  ['swap', 'Mais magias', '#magepg', 1], ['swaped', 'Escolher magias', '#mageed', 1], ['charge', 'Investida', '#chargebtn', 1], ['bar', 'Barra tática', '#classskillbar'], ['spells', 'Barra de magias', '#spells'], ['bars', 'Vida e energia', 'body.class-bar-active #bars'], ['barsm', 'Vida e mana', 'body:not(.class-bar-active) #bars'],
  ['potion', 'Poções', '#potionbar'], ['map', 'Mapa', '#map', 1], ['pause', 'Pausar', '#pausebtn', 1], ['photo', 'Foto', '#photobtn', 1], ['clip', 'Gravar clipe', '#clipbtn'], ['act', 'Interagir', '#npcprompt'], ['col', 'Coletar', '#gatherbtn']
].map(([id, name, sel, round]) => ({ id, name, sel: sel.split('|'), round: !!round }));
const IDS = new Set(HUD_ITEMS.map(i => i.id)), num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
// o que veio do aparelho pode estar estragado: só passa o que é conhecido e dentro da faixa
export function cleanLayout(raw) {
  const out = {}; if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw)) if (IDS.has(id) && v && Number.isFinite(v.x) && Number.isFinite(v.y)) out[id] = { x: num(v.x, 0, 1, .5), y: num(v.y, 0, 1, .5), s: num(v.s, S_MIN, S_MAX, 1), o: num(v.o, O_MIN, 1, 1), w: num(v.w, 8, 2000, 60), h: num(v.h, 8, 2000, 60) };
  return out;
}
export const orient = (w, h) => h > w ? 'p' : 'l'; // em pé e deitado são dois ajustes separados
// centro que mantém o botão inteiro na tela (maior que a tela: fica no meio)
export const keepIn = (c, size, total) => size + HUD_EDGE * 2 >= total ? total / 2 : Math.min(total - size / 2 - HUD_EDGE, Math.max(size / 2 + HUD_EDGE, c));
const r4 = v => +v.toFixed(4), axis = (f, half, u) => `clamp(min(${half}px,50${u}),${r4(f * 100)}${u},max(calc(100${u} - ${half}px),50${u}))`;
export function layoutCss(layout) {
  let css = ''; for (const it of HUD_ITEMS) {
    const v = layout[it.id]; if (!v) continue; const sel = it.sel.map(s => `:root ${s}:not(#_)`).join(','), pad = HUD_PADS.includes(it.id); // :not(#_) dá peso para vencer as regras com !important do tema
    css += `${sel}{position:fixed!important;right:auto!important;bottom:auto!important;margin:0!important;left:${axis(v.x, r4(v.w * v.s / 2 + HUD_EDGE), 'vw')}!important;top:${axis(v.y, r4(v.h * v.s / 2 + HUD_EDGE), 'vh')}!important;translate:-50% -50%;scale:${r4(v.s)};${pad ? '' : 'transform:none!important;'}${v.o < 1 ? `opacity:${r4(v.o)}!important;` : ''}${['potion', 'act', 'col'].includes(it.id) ? 'width:max-content!important;' : ''}}\n`;
  }
  return css;
}
// dois botões encostados? redondo com redondo mede pelo raio; o resto, pela caixa. `b` = {x,y,w,h,round}, x/y no centro
export function touching(a, b, slack = 1) {
  if (a.round && b.round) return Math.hypot(a.x - b.x, a.y - b.y) < (a.w + b.w) / 2 - slack;
  if (a.round !== b.round && (a.round || b.round)) { const c = a.round ? a : b, q = a.round ? b : a; return Math.hypot(Math.max(0, Math.abs(c.x - q.x) - q.w / 2), Math.max(0, Math.abs(c.y - q.y) - q.h / 2)) < c.w / 2 - slack; }
  return (a.w + b.w) / 2 - Math.abs(a.x - b.x) > slack && (a.h + b.h) / 2 - Math.abs(a.y - b.y) > slack;
}
export function clashes(list) { const bad = new Set(); list.forEach((a, i) => { for (let j = 0; j < i; j++) if (touching(a, list[j]) && !(a.fixed && list[j].fixed)) { bad.add(a.id); bad.add(list[j].id); } }); return bad; }
// modelo canhoto: espelha o que fica na metade de baixo; o topo (mapa, poções, menu) não muda
export const mirrored = (list, W, H) => Object.fromEntries(list.filter(b => !b.fixed && (b.y > H / 2 || HUD_PADS.includes(b.id) || ['jump', 'dash', 'mount', 'air', 'charge', 'swap'].includes(b.id))).map(b => [b.id, { x: 1 - b.x / W, y: b.y / H, s: b.s, o: b.o, w: b.bw, h: b.bh }]));

// placas de nome: chefe primeiro, depois quem está mais perto. Uma placa só entra se não cobrir outra (e guarda o lugar dela)
export const plateRank = (e, dist) => dist - (e.worldBoss || e.boss ? 1000 : e.elite || e.grudge || e.prey ? 200 : 0);
export function freePlate(taken, x, y, w, h) { for (const t of taken) if (x < t[0] + t[2] && x + w > t[0] && y < t[1] + t[3] && y + h > t[1]) return false; taken.push([x, y, w, h]); return true; }
