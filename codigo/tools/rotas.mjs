// Gera src/world/residents_routes.js: o caminho de cada morador entre os lugares do dia, desviando das paredes que o servidor conhece.
// Rode de novo se mudar PLACES, RESIDENTS ou as casas da vila (node tools/smoke.mjs --walls antes, se mexer nas casas).
import fs from 'node:fs'; import zlib from 'node:zlib'; import { RESIDENTS, routeKey, spotOf } from '../src/world/residents_calc.js';
const root = new URL('..', import.meta.url), N = 700, C = 1.5, H = N * C / 2, bits = zlib.inflateSync(Buffer.from(fs.readFileSync(new URL('api/src/ReinoArcano.Api/World/Walls.g.cs', root), 'utf8').match(/"([A-Za-z0-9+/=]{100,})"/)[1], 'base64'));
const cell = v => Math.floor((v + H) / C), mid = i => (i + .5) * C - H, bad = (i, j) => (bits[(j * N + i) >> 3] >> ((j * N + i) & 7) & 1) === 1;
export const blockedAt = (x, z) => bad(cell(x), cell(z));
export const clearLine = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / .04)); for (let k = 0; k <= n; k++) if (blockedAt(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return false; return true; };
function path(a, b) {
  const S = cell(a[1]) * N + cell(a[0]), G = cell(b[1]) * N + cell(b[0]), dist = new Map([[S, 0]]), from = new Map(), open = [[0, S]]; const gx = G % N, gz = G / N | 0;
  while (open.length) { open.sort((p, q) => q[0] - p[0]); const [, c] = open.pop(); if (c === G) break; const ci = c % N, cj = c / N | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i = ci + dx, j = cj + dz, k = j * N + i; if (bad(i, j) || dx && dz && (bad(i, cj) || bad(ci, j))) continue; const nd = dist.get(c) + Math.hypot(dx, dz); if (nd < (dist.get(k) ?? 1e9)) { dist.set(k, nd); from.set(k, c); open.push([nd + Math.hypot(i - gx, j - gz), k]); } } }
  if (!dist.has(G)) throw new Error(`sem caminho ${a} -> ${b}`); const all = [b]; for (let c = from.get(G); c !== undefined && c !== S; c = from.get(c)) all.push([mid(c % N), mid(c / N | 0)]); all.push(a); all.reverse();
  const out = [a]; let at = 0; for (let k = 1; k < all.length; k++) if (k === all.length - 1 || !clearLine(all[at], all[k + 1])) { out.push(all[k]); at = k; } return out.map(p => p.map(v => +v.toFixed(2)));
}
export function routes() { const out = {}; for (const r of RESIDENTS) for (let i = 0; i < r.day.length; i++) { const a = spotOf(r, (i + r.day.length - 1) % r.day.length), b = spotOf(r, i); if (blockedAt(...b)) throw new Error(`${r.id}: ${r.day[i][1]} cai numa parede (${b})`); out[routeKey(r, i)] = path(a, b); } return out; }
if (process.argv[1]?.endsWith('rotas.mjs')) { const r = routes(); fs.writeFileSync(new URL('src/world/residents_routes.js', root), '// GERADO por tools/rotas.mjs. Não edite à mão.\nexport const ROUTES = {\n' + Object.entries(r).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join(',\n') + '\n};\n'); console.log(Object.keys(r).length, 'trechos'); }
