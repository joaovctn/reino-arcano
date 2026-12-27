// A Carcaça de Ysgarth: números puros, iguais aos do servidor (WorldData.Carcass.cs). tests/v95.test.mjs compara.
export const BONES = [[-12, 14], [9, 24], [-4, 36], [12, 47], [-11, 57], [3, 66], [12, 76], [-12, 80], [0, 86]], BONE_R = 3.6;
export const TIDE_WARN = 4.4, TIDE_HOLD = 1.8, BEAT_OPEN = 2.6, SPURT_FUSE = 1.35, SPURT_R = 3;
// altura do ácido num instante: 0 = poças, 1 = cheio. t = segundos desde o aviso
export const tideAt = t => { const up = Math.min(1, Math.max(0, (t - TIDE_WARN + 1.1) / 1.1)), down = Math.min(1, Math.max(0, (t - TIDE_WARN - TIDE_HOLD) / 1.4)); const u = up * up * (3 - 2 * up), d = down * down * (3 - 2 * down); return u * (1 - d); };
export const onBone = (x, z, pad = 0) => BONES.some(([a, b]) => Math.hypot(x - a, z - b) < BONE_R + pad);
// a batida: uma pancada forte, outra curta logo atrás, e sossego
export const pulseAt = t => t < 0 ? 0 : Math.exp(-t * 7) * Math.min(1, t * 30) + .55 * (t > .24 ? Math.exp(-(t - .24) * 8) * Math.min(1, (t - .24) * 30) : 0);
export const rebornK = (n, cat) => 1 + (cat?.bonus || .03) * Math.min(cat?.max || 5, Math.max(0, n | 0));
