// Contas das facções usadas na tela. As regras valem no servidor (Zone.Life.cs); um teste confere os números.
export const FAC_AT = [250, 900, 2200, 4500], FAC_RANKS = ['Estranho', 'Conhecido', 'Juramentado', 'Braço direito', 'Lenda'];
export const facRank = rep => FAC_AT.filter(n => (rep || 0) >= n).length;
export const facBar = rep => { const r = facRank(rep), lo = r ? FAC_AT[r - 1] : 0, hi = FAC_AT[r]; return hi ? { r, k: ((rep || 0) - lo) / (hi - lo), next: hi } : { r, k: 1, next: 0 }; };
// ---------- painel de saúde ----------
// estado de cada número: 'ok', 'warn' ou 'bad'. O laço do mundo tem 100 ms por passo; acima disso o jogo atrasa
export const healthState = (kind, v) => { const [w, b] = { tick: [40, 80], tickMax: [100, 250], save: [1500, 5000], db: [400, 2000], errors: [1, 10], inbox: [500, 3000], refused: [.02, .1], mem: [380, 470] }[kind]; return v >= b ? 'bad' : v >= w ? 'warn' : 'ok'; };
// minutos sem registro (reino vazio) viram buracos na linha, não zeros inventados
export function healthSeries(mins, key, endMs, n = 60) { const by = new Map(mins.map(m => [Math.floor(new Date(m.at).getTime() / 60000), m])), last = Math.floor(endMs / 60000), out = []; for (let i = n - 1; i >= 0; i--) { const m = by.get(last - i); out.push(m ? m[key] : null); } return out; }
export function healthLine(vals, w, h, top) { let d = '', pen = false; vals.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } const x = i / Math.max(1, vals.length - 1) * w, y = h - Math.min(1, v / top) * h; d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; if (!pen && (vals[i + 1] ?? null) === null) d += `h.01`; pen = true; }); return d; }
export const niceTop = m => { const p = 10 ** Math.floor(Math.log10(Math.max(1, m))); return [1, 2, 5, 10].map(k => k * p).find(k => k >= m); };
