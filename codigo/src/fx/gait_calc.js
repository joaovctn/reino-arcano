// Passada: para onde o corpo vira, qual animação toca e em que velocidade. Puro, testado no Node.
// POR QUE EXISTE: o corpo sempre olhava para onde a câmera olha. De lado e de costas o herói patinava, e andava
// a 11 m/s com uma animação que pisa a 1,7 m/s. Aqui o corpo acompanha o movimento e o pé acompanha o chão.
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const STRIDE = { walk: 1.68, run: 5.93 }; // m/s com o pé apoiado, medido nos modelos do herói (scripts de medição)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// que animação e em que ritmo. Acima do limite a perna viraria hélice: melhor deslizar um pouco
export function clipFor(speed, was = 'idle', n = STRIDE) {
  const w = n.walk || 1.6, r = n.run || 5, mid = Math.min(w * 1.9, (w + r) / 2 + .2), run = speed > (was === 'run' ? mid * .86 : mid);
  if (speed < (was === 'idle' ? .5 : .3)) return { clip: 'idle', rate: 1 };
  return run ? { clip: 'run', rate: clamp(speed / r, .62, 1.55) } : { clip: 'walk', rate: clamp(speed / w, .55, 2) };
}
const SIDE = 1.31; // 75°: até onde as pernas saem da linha do peito
// g: estado que vive entre quadros. aim: ângulo da mira · fight: há luta (o peito encara o alvo)
export function stepGait(g, { vx, vz, aim, fight, dt }) {
  g.face ??= aim; g.legs ??= 0; const sp = Math.hypot(vx, vz), moving = sp > .6, dir = moving ? Math.atan2(vx, vz) : g.face, old = g.face;
  let want = moving ? dir : g.face, legs = 0; g.back = !!g.back;
  if (fight) {
    want = aim; if (moving) { const rel = wrap(dir - aim), a = Math.abs(rel); g.back = a > (g.back ? 1.45 : 1.9); legs = clamp(g.back ? wrap(rel + Math.PI) : rel, -SIDE, SIDE); } else g.back = false;
  } else g.back = false;
  // giro com massa (mola sem balanço): arranca e freia em curva. Antes a velocidade do giro nascia no máximo e o corpo dava um tranco
  { const w = fight ? 26 : 17, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; g.fv ||= 0; g.lv ||= 0; for (let i = 0; i < n; i++) { g.fv += (wrap(want - g.face) * w * w - 2 * w * g.fv) * h; g.face = wrap(g.face + g.fv * h); g.lv += ((legs - g.legs) * 400 - 40 * g.lv) * h; g.legs += g.lv * h; } }
  const turn = dt > 0 ? wrap(g.face - old) / dt : 0; g.turn = (g.turn || 0) + (turn - (g.turn || 0)) * (1 - Math.exp(-dt * 8));
  // inclinação: para a frente conforme acelera e corre; para dentro da curva
  const fwd = Math.sin(g.face) * vx + Math.cos(g.face) * vz, acc = dt > 0 ? (fwd - (g.fwd || 0)) / dt : 0; g.fwd = fwd; g.acc = (g.acc || 0) + (clamp(acc, -40, 40) - (g.acc || 0)) * (1 - Math.exp(-dt * 7));
  g.lean = clamp(fwd * .0095 + g.acc * .006, -.2, .26); g.roll = clamp(-g.turn * Math.min(sp, 14) * .0042, -.2, .2);
  const c = clipFor(sp, g.clip); g.clip = c.clip; g.rate = g.back ? -c.rate : c.rate; return g;
}
// rolamento: uma volta inteira, rápida no meio. u de 0 a 1
export const rollAngle = u => Math.PI * 2 * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
export const tuck = u => Math.sin(Math.PI * clamp(u, 0, 1)) ** .6;
// pancada no chão ao pousar: agacha rápido e levanta devagar. t: segundos desde o pouso
export const landDip = (t, k) => t < 0 || t > .42 ? 0 : k * (t < .09 ? t / .09 : 1 - (t - .09) / .33) ** 1.2;

// Bote do monstro: recolhe o corpo, avança de uma vez e volta. u vai de 0 a 1; a pancada cai em .55, junto com o dano.
export function biteAt(u) {
  if (!(u > 0) || u >= 1) return { pitch: 0, push: 0 }; const s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const w = u < .40 ? s(u / .40) : 0, go = u < .40 ? 0 : s((u - .40) / .15), back = 1 - s((u - .62) / .38);
  return u < .40 ? { pitch: -.20 * w, push: -.24 * w } : { pitch: (-.20 + .50 * go) * back, push: (-.24 + .84 * go) * back };
}
export function mobLunge(g, u, big) { // só o desenho anda: posição e colisão do monstro continuam as mesmas
  const m = g.__glbInstance; if (!m) return; const b = biteAt(u), k = big ? .45 : 1; m.userData.z0 ??= m.position.z; m.position.z = m.userData.z0 + b.push * k; g.rotation.x += b.pitch * k;
}

// Monstro grande colado na lente tapa a luta: ele some só enquanto a câmera está praticamente dentro dele. A folga na volta evita piscar.
export function lensGuard(g, cam, height) {
  const m = g.__glbInstance; if (!m) return; const d = Math.hypot(cam.x - g.position.x, cam.z - g.position.z), r = Math.max(1.75, height * .42), in_ = cam.y < g.position.y + height * 1.1 && d < r + (m.userData.lens ? .5 : 0);
  if (in_ !== !!m.userData.lens) { m.userData.lens = in_; m.visible = !in_; }
}
