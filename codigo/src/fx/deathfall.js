// Como o corpo cai: depende da arma e da direção do último golpe. A recompensa já saiu no servidor; isto é só o que se vê.
// @imports-begin
import { V } from '../core/util.js';
import { dust, glow, sparks } from './particles.js';
import { groundY } from '../world/buildings.js';
import { rand, rv } from '../core/math.js';
// @imports-end
// v: velocidade para trás · up: salto · side: desvio para o lado do corte · turn: giro do corpo (rad/s) · roll: inclinação no ar · slide: atrito no chão (menor = escorrega mais)
export const FALLS = {
  heavy: { v: 9, up: 6.2, side: 0, turn: 0, roll: 5.5, slide: 3.2 },   // machado, escudo, martelo: arremessa
  slash: { v: 2.4, up: 1.4, side: 3.6, turn: 5, roll: 0, slide: 5 },   // espada: roda e cai para o lado do corte
  pierce: { v: 7.5, up: .9, side: 0, turn: 0, roll: 0, slide: 3.4 },   // lança e flecha: empurra reto, escorregando
  blast: { v: 6, up: 4.6, side: 0, turn: 3, roll: 4, slide: 4 },       // magia: levanta e joga
  wither: { v: .3, up: 0, side: 0, turn: .6, roll: 0, slide: 9 },      // necromancia: murcha onde está
  giant: { v: .8, up: 0, side: .5, turn: 0, roll: 0, slide: 9 }        // chefe: tomba no lugar
};
export function fallKind(cls, stance, boss) {
  if (boss) return 'giant';
  if (cls === 'archer') return 'pierce'; if (cls === 'mage') return 'blast'; if (cls === 'dark_mage') return 'wither';
  return stance === 'axe_2h' || stance === 'sword_shield' || stance === 'greatsword' || stance === 'hammer' ? 'heavy' : stance === 'spear' ? 'pierce' : 'slash';
}
// hit: { x, z, cls, stance, crit, side } de quem deu o último golpe
export function startFall(e, hit) {
  const boss = e.boss || e.worldBoss || e.huge, F = FALLS[fallKind(hit?.cls, hit?.stance, boss)], k = (hit?.crit ? 1.35 : 1) * (1 + .45 * (hit?.force || 0)) / Math.max(1, Math.sqrt((e.radius || .6) / .6)); // v173: golpe final mais forte arremessa mais longe
  const dx = hit ? e.pos.x - hit.x : rv(1), dz = hit ? e.pos.z - hit.z : rv(1), d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, s = (hit?.side || (Math.random() < .5 ? -1 : 1));
  const clip = !!e.g.__glbAnim?.actions?.die;
  if (e.plunge) { const px = e.plunge.x - e.pos.x, pz = e.plunge.z - e.pos.z, l = Math.hypot(px, pz) || 1; return { F: FALLS.heavy, nx: px / l, nz: pz / l, vx: px / l * 9, vz: pz / l * 9, vy: 4, h: 0, turn: 2, roll: 0, rollV: 6, clip, lie: 0, bounced: true, wither: false, yaw: e.g.rotation.y, puff: 9, abyss: e.g.position.y }; } // empurrado da ilha
  return { F, nx, nz, vx: (nx * F.v - nz * s * F.side) * k, vz: (nz * F.v + nx * s * F.side) * k, vy: F.up * k, h: 0, turn: F.turn * s * k, roll: 0, rollV: F.roll * k, clip, lie: 0, bounced: false, wither: F === FALLS.wither, yaw: e.g.rotation.y, puff: 0 };
}
const UPV = V(0, 1, 0), AX = V();
export function tickFall(c, dt) { // c: { g, f: startFall, t, y }
  const f = c.f, g = c.g; if (!f) return;
  if (f.abyss !== undefined) { f.vy -= 22 * dt; g.position.x += f.vx * dt; g.position.z += f.vz * dt; g.position.y += f.vy * dt; f.roll += f.rollV * dt; AX.set(f.nz, 0, -f.nx); g.quaternion.setFromAxisAngle(AX, f.roll); g.rotateOnAxis(UPV, f.yaw); c.y = g.position.y + Math.max(0, c.t - 1.6) * 1.1; return; }
  if (c.t < 1.6) {
    f.vy -= 24 * dt; f.h += f.vy * dt; const air = f.h > .02;
    if (f.h <= 0) { if (f.vy < -4 && !f.bounced) { f.bounced = true; f.vy *= -.28; dust(g.position, 8, 1.6, 2.6); } else f.vy = 0; f.h = 0; }
    if (!air) { const q = Math.exp(-f.F.slide * dt); f.vx *= q; f.vz *= q; f.turn *= Math.exp(-6 * dt); if (Math.hypot(f.vx, f.vz) > 2.2 && (f.puff -= dt) <= 0) { f.puff = .07; dust(g.position, 1, .7, .8); } }
    g.position.x += f.vx * dt; g.position.z += f.vz * dt; f.yaw += f.turn * dt;
    // no ar o corpo tomba para trás; no chão, com animação de queda ele desvira, e sem ela termina deitado
    const goal = air ? Math.min(1.25, f.roll + f.rollV * dt) : f.clip ? 0 : Math.PI / 2; f.roll = air ? goal : f.roll + (goal - f.roll) * (1 - Math.exp(-9 * dt));
    AX.set(f.nz, 0, -f.nx); g.quaternion.setFromAxisAngle(AX, f.roll); g.rotateOnAxis(UPV, f.yaw);
    c.y = groundY(g.position.x, g.position.z); g.position.y = c.y + f.h;
  }
  if (f.wither) { // o corpo perde volume e vira cinza roxa
    const k = Math.max(.25, 1 - c.t * .42); g.scale.multiplyScalar(k / (f.k || 1)); f.k = k;
    if (c.t < 2) for (let i = 0; i < 2; i++) glow.add(g.position.x + rv(.6), g.position.y + rand(.2, 1.6), g.position.z + rv(.6), rv(.4), rand(.6, 1.8), rv(.4), rand(.5, 1), .22, .03, [.7, .15, 1.2], [.12, .02, .25], 1, .3, -.5);
  }
}
export function deathBurst(e, f, crit) { // faísca e poeira na direção da queda, no momento do golpe
  if (f.F === FALLS.giant) return; const p = e.pos.clone().add(V(0, (e.height || 1.6) * .55, 0)); if (f.F === FALLS.heavy) sparks(p, crit ? 22 : 12, [4, 3, 1.6], 9); else if (f.F === FALLS.pierce) sparks(p, 8, [3, 2.6, 2], 6);
}
