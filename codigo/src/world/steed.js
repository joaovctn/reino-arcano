// Um bicho montável: modelo animado, patas no terreno, sela e o lugar do cavaleiro. Serve para o jogador, para os outros e para a caravana.
// @imports-begin
import * as THREE from 'three';
import { afterMixers, attachGlbToGroup } from '../core/assets3d.js';
import { beatsIn, breedOf, slopeOf } from './ride_calc.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
// @imports-end
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), herd = new Set(); let hooked = false;
const leather = () => new THREE.MeshStandardMaterial({ color: '#3a2015', roughness: .62, metalness: .05 }), cloth = () => new THREE.MeshStandardMaterial({ color: '#2a1114', roughness: .92, side: THREE.DoubleSide }), brass = () => new THREE.MeshStandardMaterial({ color: '#8d7240', roughness: .35, metalness: .85 });
// manta curva + assento com borda na frente e atrás. w: largura do lombo · l: comprimento
function buildSaddle([w, l]) {
  const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }, c = cloth(), t = leather(), b = brass(), R = w * .62;
  const rug = add(new THREE.CylinderGeometry(R, R, l, 16, 1, true, -1.25, 2.5).rotateX(-Math.PI / 2).rotateZ(0), c, 0, -R + .01, 0); rug.scale.set(1, 1.08, 1); for (const s of [-1, 1]) add(new THREE.TorusGeometry(R + .004, .012, 5, 20, 2.5).rotateZ(Math.PI / 2 - 1.25), b, 0, -R + .01, s * l * .5).scale.set(1, 1.08, 1);
  const p = new THREE.SphereGeometry(1, 18, 12), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i), y = a.getY(i); a.setY(i, y * .5 + z * z * .95); } p.computeVertexNormals(); add(p, t, 0, .045, 0).scale.set(w * .36, .085, l * .36); add(new THREE.SphereGeometry(.035, 10, 8), b, 0, .17, l * .35);
  for (const s of [-1, 1]) { const f = add(new THREE.BoxGeometry(.02, .34, .2), t, s * R * .93, -R * .62, .02); f.rotation.z = s * .22; add(new THREE.TorusGeometry(.055, .011, 6, 14), b, s * (R * .93 + .05), -R * .62 - .3, .04).rotation.y = Math.PI / 2; } return g;
}
export class Steed {
  constructor(id, { scene = null, ground = () => 0, step = null, model = 'mount_' + id } = {}) {
    if (!hooked) { hooked = true; afterMixers(() => { for (const q of herd) if (q.g.visible && q.ready && q.g.parent) q.after(); }); }
    this.id = id; this.def = breedOf(id); this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.ground = ground; this.step = step; this.y = null; this.pitch = this.roll = this.lift = 0; this.ready = false; this.t = 0; scene?.add(this.g); herd.add(this);
    this.wait = attachGlbToGroup(this.g, model, { onReady: ({ inst, anim }) => this.bind(inst, anim) });
  }
  bind(inst, anim) {
    if (this.dead) return; const mid = this.def.mid || 0; inst.position.z -= mid; this.anim = anim; this.inst = inst; const find = n => inst.getObjectByName(n) || inst.getObjectByName(n.replace(/\./g, '')), b = this.bone = find(this.def.bone); this.necks = ['neck_1', 'neck_2', 'neck1', 'neck2', 'Neck1', 'Neck2'].map(find).filter(Boolean).slice(0, 2);
    if (b) { // guarda o ponto da sela nos eixos do osso, com o bicho parado: daí em diante ela sobe e desce com o lombo
      anim?.mixer.update(0); this.g.updateMatrixWorld(true); _m.copy(this.g.matrixWorld).invert().multiply(b.matrixWorld); this.off = new THREE.Vector3(this.def.seat[0], this.def.seat[1], this.def.seat[2] - mid).applyMatrix4(_m.invert()); _m.invert().decompose(_v, _q, _s); this.q0 = _q.clone().invert();
      if (this.def.saddle) { const s = this.saddle = buildSaddle(this.def.saddle); s.position.copy(this.off); s.quaternion.copy(this.q0); s.scale.setScalar(1 / Math.max(1e-4, _s.x)); b.add(s); }
    } this.ready = true;
  }
  // x, z, face, v, w, lean: de ride_calc. jump: altura do pulo
  update(dt, { x, z, face, v, w = 0, lean = 0, jump = 0 }) {
    const g = this.g, d = this.def, fx = Math.sin(face), fz = Math.cos(face), L = d.len / 2, k = 1 - Math.exp(-dt * 10), G = this.ground, s = slopeOf(G(x + fx * L, z + fz * L), G(x - fx * L, z - fz * L), G(x + fz * .45, z - fx * .45), G(x - fz * .45, z + fx * .45), d.len), up = d.fly && v > 5.5 ? 1 : 0;
    this.lift += ((up ? d.lift : 0) - this.lift) * (1 - Math.exp(-dt * (up ? 2.2 : 3))); const air = this.lift > .3 || jump > .1; this.pitch += ((air ? s.pitch * .5 : s.pitch) - this.pitch) * k; this.roll += ((air ? 0 : s.roll) - this.roll) * k;
    const y = Math.max(s.y, G(x, z) - .12); this.y = this.y === null || Math.abs(y - this.y) > 3 ? y : this.y + (y - this.y) * (1 - Math.exp(-dt * 18)); g.position.set(x, this.y + jump + this.lift, z); g.rotation.set(this.pitch, face, this.roll + lean * (d.fly ? 1.9 : 1)); this.v = v; this.w = w;
    const A = this.anim; if (!A) return; this.t += dt;
    if (d.fly && this.lift > .25 || up) { if (this.glide > 0) this.glide -= dt; else if (v > 18 && this.t > 4.5) { this.t = 0; this.glide = 1.9; } A.play(this.glide > 0 && A.actions.glide ? 'glide' : 'run', .45); if (!(this.glide > 0)) A.rate(1.25 - Math.min(.4, v * .016)); }
    else if (d.fly) { A.play(v > .5 ? 'walk' : 'idle', .35); A.rate(v > .5 ? Math.min(1.8, v / 2.6) : 1); } else A.move(v, .28);
    const c = A.current, kind = c === A.actions.run ? 'run' : c === A.actions.walk ? 'walk' : '', T = c?.getClip().duration || 1, u = (c?.time || 0) / T; if (kind && !air && kind === this.kind) { const n = beatsIn(kind, this.u, u); if (n && v > .8) this.step?.(this, kind, n); } this.kind = kind; this.u = u; if (d.flame) this.burn(dt);
  }
  burn(dt) { // crina, cauda e cascos acesos
    if ((this.ft = (this.ft || 0) - dt) > 0) return; this.ft = .035; const at = this.embers ||= ['neck_1', 'neck_2', 'head', 'tail_2', 'tail_3', 'tail_4', 'frontFoot_L', 'frontFoot_R', 'backFoot_L', 'backFoot_R'].map(n => this.inst?.getObjectByName(n)).filter(Boolean); if (!at.length) { this.embers = null; return; }
    for (let i = 0; i < 2; i++) { const p = _v.setFromMatrixPosition(at[Math.random() * at.length | 0].matrixWorld); glow.add(p.x + rv(.07), p.y + rand(0, .22), p.z + rv(.07), -Math.sin(this.g.rotation.y) * this.v * .3 + rv(.3), rand(.7, 1.9), -Math.cos(this.g.rotation.y) * this.v * .3 + rv(.3), rand(.25, .5), .2, .03, [4.6, 1.5, .25], [.9, .12, .02], .9, .2, -1); }
  }
  after() { const w = Math.max(-.5, Math.min(.5, (this.w || 0) * .2)); this.look = (this.look || 0) + (w - (this.look || 0)) * .12; if (Math.abs(this.look) > .003) for (const n of this.necks || []) { n.getWorldQuaternion(_q); _q.premultiply(_q2.setFromAxisAngle(UP, this.look * .5)); n.parent.getWorldQuaternion(_q2).invert(); n.quaternion.copy(_q2.multiply(_q)); n.updateMatrixWorld(true); } } // a cabeça vira antes do corpo
  // lugar do quadril do cavaleiro no mundo e a inclinação do lombo (metade: o corpo dele compensa o resto)
  seat(pos, quat) {
    if (!this.bone) { pos.set(0, this.def.seat[1], 0).applyQuaternion(this.g.quaternion).add(this.g.position); quat.copy(this.g.quaternion); return false; }
    this.g.updateMatrixWorld(true); pos.copy(this.off).applyMatrix4(this.bone.matrixWorld); this.bone.matrixWorld.decompose(_v, quat, _s); quat.multiply(this.q0).slerp(this.g.quaternion, .55); return true;
  }
  show(on) { this.g.visible = on; }
  dispose() { this.dead = true; herd.delete(this); this.anim?.dispose?.(); this.g.removeFromParent(); this.saddle?.traverse(o => { o.geometry?.dispose(); }); }
}
// põe o quadril do herói na sela. tw: quanto o peito gira para mirar sem virar o bicho
const _h = new THREE.Vector3(), _p = new THREE.Vector3(), _t = new THREE.Quaternion();
export function seatRider(a, steed, tw = 0) {
  steed.seat(_p, _t); const H = a.__armRig?.b?.Hips; if (H) { a.updateMatrixWorld(true); a.worldToLocal(_h.setFromMatrixPosition(H.matrixWorld)); } else _h.set(0, 1, 0);
  a.quaternion.copy(_t).multiply(_q2.setFromAxisAngle(UP, tw)); a.position.copy(_p).sub(_h.applyQuaternion(a.quaternion)).addScaledVector(_s.copy(UP).applyQuaternion(_t), .10); a.updateMatrixWorld(true);
}
