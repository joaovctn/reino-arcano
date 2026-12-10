// Companheiro contratável (item 17): um aprendiz de mago que anda com você e luta junto.
// @imports-begin
import * as THREE from 'three';
import { S, mods, player, stats } from '../state.js';
import { meta, saveMeta } from '../meta/talents.js';
import { buildWizard } from '../net/coop.js';
import { scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { learn } from '../meta/book.js';
import { flatForward, withKind } from '../magic/spells.js';
import { glow, sparks } from '../fx/particles.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
// @imports-end
//
// Contrata no Diário (.) ou no botão 🧑‍🎓 por 15 💎. Ele dura a partida inteira (some no fim).
// Três aprendizes, cada um com um jeito de lutar:
//   🔥 Brasa  → bolas de fogo (dano bom, recarga média)
//   ❄️ Geada  → rajada de gelo que deixa o inimigo lento (dano baixo)
//   💚 Folha  → não ataca: cura você 4 de vida a cada 3 s quando você está ferido
// Ele usa o MESMO boneco de mago do cooperativo (buildWizard), com outra cor, e anda atrás de você
// a ~3 m. Se ficar longe demais (você teleportou, viajou de portal), ele reaparece do seu lado.

export const APPRENTICES = {
  brasa: { icon: '🔥', name: 'Brasa', robe: '#b91c1c', orb: [4, 1.4, .3], role: 'bolas de fogo' },
  geada: { icon: '❄️', name: 'Geada', robe: '#1e40af', orb: [.8, 2.4, 4], role: 'gelo que deixa lento' },
  folha: { icon: '💚', name: 'Folha', robe: '#166534', orb: [1, 4, 1.2], role: 'cura você' },
};
export const HIRE_COST = 15;
export const companionDbg = { id: null, w: null, cd: 1.5, bolts: [] }; const C = companionDbg;
const boltGeo = new THREE.IcosahedronGeometry(.2, 1);
export const companionOn = () => !!C.id;
export function hireCompanion(id) {
  if (!APPRENTICES[id] || !S.playing) return 'no';
  if (C.id) return 'have';
  if (meta.crystals < HIRE_COST) return 'poor';
  meta.crystals -= HIRE_COST; saveMeta(); C.id = id; C.cd = 1.5;
  const A = APPRENTICES[id];
  C.w = buildWizard(); C.w.scale.setScalar(.85); scene.add(C.w);
  try { C.w.userData.robe.color.set(A.robe); C.w.userData.hat?.color.set(A.robe); C.w.userData.orb.material.color.setRGB(...A.orb); } catch { /* ok */ }
  C.w.position.set(player.x + 2, groundY(player.x + 2, player.z), player.z);
  banner(`${A.icon} ${A.name} entrou no seu grupo: ${A.role}!`, 3); sound.pickup(); learn('companion');
  return 'ok';
}
export function dismissCompanion() {
  if (C.w) scene.remove(C.w); for (const b of C.bolts) scene.remove(b.m);
  C.id = null; C.w = null; C.bolts.length = 0;
}
export function updateCompanion(dt, now) {
  if (!C.id) return;
  if (!S.playing) { dismissCompanion(); return; } // fim da partida: o contrato acaba
  const A = APPRENTICES[C.id], p = C.w.position;
  // segue a ~3 m atrás e ao lado; longe demais (teleporte/portal) → reaparece perto
  const f = flatForward(), want = { x: player.x - f.x * 3 + f.z * 1.6, z: player.z - f.z * 3 - f.x * 1.6 };
  const dx = want.x - p.x, dz = want.z - p.z, d = Math.hypot(dx, dz);
  if (d > 40) { p.x = want.x; p.z = want.z; }
  else if (d > .6) { const sp = Math.min(d * 2.2, 9) * dt; p.x += dx / d * sp; p.z += dz / d * sp; C.w.rotation.y = Math.atan2(dx, dz); }
  p.y = groundY(p.x, p.z) + Math.max(0, Math.sin(now / 160)) * .04 * Math.min(1, d);
  if ((C.cd -= dt) > 0) return moveBolts(dt, A);
  if (C.id === 'folha') {
    C.cd = 3;
    if (stats.hp > 0 && stats.hp < stats.maxHp) { stats.hp = Math.min(stats.maxHp, stats.hp + 4); glow.add(player.x, groundY(player.x, player.z) + 1.5, player.z, 0, 1, 0, .6, .6, .1, [1, 4, 1.2], [.2, .8, .3], 1, 0, 0); }
    return;
  }
  let best = null, bd = 32;
  for (const e of enemies) if (e.alive && !e.cloak && !e.puppet && !(e.rise > 0)) { const q = Math.hypot(e.pos.x - p.x, e.pos.z - p.z); if (q < bd) { bd = q; best = e; } }
  C.cd = best ? (C.id === 'brasa' ? 2.2 : 1.6) : .5;
  if (best) {
    const m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...A.orb), fog: false }));
    m.position.set(p.x, p.y + 1.6, p.z); scene.add(m); C.bolts.push({ m, e: best, life: 3 });
  }
  moveBolts(dt, A);
}
function moveBolts(dt, A) {
  for (const b of C.bolts) {
    b.life -= dt;
    const to = new THREE.Vector3(b.e.pos.x, b.e.pos.y + (b.e.height || 2) * .6, b.e.pos.z).sub(b.m.position), d = to.length();
    b.m.position.addScaledVector(to.normalize(), Math.min(d, 26 * dt));
    if (d < 1 || !b.e.alive || b.life <= 0) {
      if (b.e.alive && d < 1.5) {
        withKind(C.id === 'brasa' ? 'fire' : 'ice', () => damageEnemy(b.e, (C.id === 'brasa' ? 5 : 2.5) * mods.dmg, b.m.position, 2));
        if (C.id === 'geada') b.e.chill = Math.min(.9, (b.e.chill || 0) + .4); // "frio": o mesmo campo da Nevasca deixa o inimigo lento (abaixo de 1 não congela)
        sparks(b.m.position, 10, A.orb, 5);
      }
      scene.remove(b.m); b.done = true;
    }
  }
  for (let i = C.bolts.length - 1; i >= 0; i--) if (C.bolts[i].done) C.bolts.splice(i, 1);
}
