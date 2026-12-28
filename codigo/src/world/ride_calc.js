// Montarias: números e física, sem Three.js nem DOM (testado no Node).
// O herói a pé é imediato: apertou, andou. Bicho grande não é assim: arranca, faz curva aberta, freia. É isso que dá a sensação de peso.
export const RUN = 8.6, WALK = 6.2; // m/s a pé. RUN é igual ao Data.RunBase do servidor
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* seat: onde o cavaleiro senta, em metros, com o bicho parado · bone: osso que carrega a sela · w: abertura das pernas do cavaleiro
   turn: rad/s em velocidade · acc/brake: m/s² · len: distância entre patas da frente e de trás · mid: onde fica o meio do corpo no modelo · cam: quanto a câmera recua · lift: altura do voo */
export const BREEDS = {
  warhorse:   { bone: 'spine_1', seat: [0, 1.48, -.06], w: .52, turn: 2.7, acc: 10, brake: 15, len: 1.5, cam: 1.8, foot: 'hoof' },
  palfrey:    { bone: 'spine_1', seat: [0, 1.48, -.06], w: .52, turn: 3.0, acc: 11, brake: 15, len: 1.5, cam: 1.8, foot: 'hoof' },
  dark_steed: { bone: 'spine_1', seat: [0, 1.53, -.06], w: .52, turn: 2.8, acc: 12, brake: 16, len: 1.55, cam: 1.9, foot: 'hoof', spark: [2.2, 1.2, 4.2] },
  bear:       { bone: 'spine_03', seat: [0, 1.79, .66], mid: .7, w: .92, turn: 2.3, acc: 8, brake: 14, len: 1.7, cam: 2.4, foot: 'paw', saddle: [.92, .8] },
  nightmare:  { bone: 'spine_1', seat: [0, 1.62, -.06], w: .54, turn: 2.8, acc: 13, brake: 16, len: 1.6, cam: 2, foot: 'hoof', spark: [5, 1.7, .3], flame: true },
  fenrir:     { bone: 'hips', seat: [0, 1.70, .52], mid: .5, w: .60, turn: 3.2, acc: 15, brake: 18, len: 1.7, cam: 2.2, foot: 'paw', saddle: [.62, .66], spark: [4, 1.1, .3] },
  stag:       { bone: 'Torso', seat: [0, 1.75, -.16], w: .5, turn: 3.2, acc: 14, brake: 17, len: 1.5, cam: 2.1, foot: 'hoof', saddle: [.52, .62], spark: [.9, 2.6, 4] },
  dragon:     { bone: 'chest', seat: [0, 2.52, .12], w: .74, turn: 2.0, acc: 9, brake: 11, len: 2.2, cam: 5.2, foot: 'paw', saddle: [.78, .7], lift: 1.5, fly: true }
};
export const breedOf = id => BREEDS[id] || BREEDS.warhorse;

// r: { face, v, w } vive entre quadros. dx, dz: para onde o jogador quer ir (0..1). max: velocidade cheia em m/s
export function stepRide(r, { dx = 0, dz = 0, max = 15, dt = .016, boost = 1 }, b = BREEDS.warhorse) {
  const m = Math.min(1, Math.hypot(dx, dz)), go = m > .08; r.face ??= 0; r.v ??= 0; r.w ??= 0; const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const d = go ? wrap(Math.atan2(dx, dz) - r.face) : 0, a = Math.abs(d), k = cl(r.v / Math.max(1, max), 0, 1), lim = b.turn * (1.75 - .75 * k); // devagar vira mais fechado
    r.w += (cl(d * 5.5, -lim, lim) - r.w) * (1 - Math.exp(-h * 9)); r.face = wrap(r.face + r.w * h); // a velocidade do giro também acelera: sem tranco
    const want = go ? m * max * (a > 2 ? .12 : 1 - .5 * (a / 2) ** 1.5) : 0, up = b.acc * boost * (1 - .55 * k), dn = b.brake * (go ? .8 : 1) * (.55 + .45 * k); r.v += cl(want - r.v, -dn * h, up * h); if (!go && r.v < .15) r.v = 0;
  }
  r.lean = (r.lean || 0) + (cl(-r.w * r.v * .0085, -.24, .24) - (r.lean || 0)) * (1 - Math.exp(-dt * 6)); r.acc = (r.acc || 0) + (((r.v - (r.v0 ?? r.v)) / Math.max(dt, .001)) - (r.acc || 0)) * (1 - Math.exp(-dt * 5)); r.v0 = r.v;
  r.vx = Math.sin(r.face) * r.v; r.vz = Math.cos(r.face) * r.v; return r;
}
// bateu numa parede: o bicho perde o embalo em vez de continuar "correndo" parado
export function bump(r, real, dt) { if (r.v > 3 && real < r.v * .45) r.v += (Math.max(real, 1) - r.v) * (1 - Math.exp(-dt * 8)); }
// montaria dos outros jogadores: só chegam posições; a frente do bicho é para onde ele anda
export function followRide(r, vx, vz, yaw, dt) { const v = Math.hypot(vx, vz), old = r.face ??= yaw, want = v > 1.2 ? Math.atan2(vx, vz) : r.face; r.face = wrap(r.face + wrap(want - r.face) * (1 - Math.exp(-dt * 7))); r.v = (r.v || 0) + (v - (r.v || 0)) * (1 - Math.exp(-dt * 6)); if (r.v < .1) r.v = 0; const w = dt > 0 ? wrap(r.face - old) / dt : 0; r.w = (r.w || 0) + (w - (r.w || 0)) * (1 - Math.exp(-dt * 6)); r.lean = cl(-r.w * r.v * .0085, -.24, .24); return r; }
// inclinação no terreno: altura na frente, atrás e dos lados
export const slopeOf = (yf, yb, yl, yr, len, wid = .9) => ({ pitch: -Math.atan2(cl(yf - yb, -len, len), len), roll: Math.atan2(cl(yl - yr, -wid, wid), wid) * .45, y: (yf + yb) / 2 });
// batidas da pata: em que ponto do ciclo cada uma cai
export const BEATS = { walk: [.02, .27, .52, .77], run: [.12, .30, .48, .62] };
export function beatsIn(kind, a, b) { const l = BEATS[kind]; if (!l) return 0; let n = 0; for (const t of l) if (a <= b ? t > a && t <= b : t > a || t <= b) n++; return n; }
// o cavaleiro acompanha o galope: o corpo inclina com a arrancada e com a velocidade
export const riderLean = (v, acc) => cl(v * .011 + acc * .012, -.14, .38);
