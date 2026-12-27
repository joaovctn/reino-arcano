// Compara versões "v107.0". Pura, testada no Node.
const num = v => (/^v?(\d+)(?:\.(\d+))?/.exec(String(v || '')) || [0, 0, 0]).slice(1).map(n => +n || 0);
export const newer = (a, b) => { const [x, y] = num(a), [p, q] = num(b); return x > p || x === p && y > q; };
