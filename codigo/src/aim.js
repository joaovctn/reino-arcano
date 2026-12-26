// Mira: projeção na tela, raio até o chão, mira assistida e o marcador no chão
// @imports-begin
import * as THREE from 'three';
import { camera, scene } from './core/engine.js';
import { clamp } from './core/math.js';
import { V, distXZ } from './core/util.js';
import { groundY } from './world/buildings.js';
import { heightAt } from './world/terrain.js';
import { enemies } from './enemies/enemies.js';
import { lastAim } from './magic/combat2.js';
import { pickAssistTarget, pickConeTarget } from './magic/targeting.js';
import { settings } from './core/settings.js';
import { S, player } from './state.js';
import { gestureAimPoint } from './core/aimsettings.js';
import { lockedTarget } from './ui/target.js';
import { meta } from './meta/talents.js';
import { MOBILE } from './config.js';
// @imports-end
// mira por gesto (item 27): a posição da mão na tela vira o ponto mirado, com sensibilidade
// própria (gestureSens) e inversão do eixo Y (invertY)
export const handAim = p => gestureAimPoint(p.x, p.y, innerWidth, innerHeight, settings.gestureSens, settings.invertY);
// @exported
const tmpProj = V(); // toScreen reutiliza o mesmo vetor (devolve só {x, y, front}, sem guardar)
export const toScreen = p => { const s = tmpProj.copy(p).project(camera); return { x: (s.x + 1) / 2 * innerWidth, y: (1 - s.y) / 2 * innerHeight, front: s.z < 1 && s.z > -1 }; };
const tmpAt = V(), tmpFinal = V(), tmpChest = V(), tmpUp = V(0, .3, 0); // updateAim: zero alocação por quadro
export const ray = new THREE.Raycaster();
const tmpNDC = new THREE.Vector2(); // rayAt reutiliza o NDC (o clone do raio fica: slash() segura dois raios ao mesmo tempo)
export const rayAt = (x, y) => { ray.setFromCamera(tmpNDC.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); return ray.ray.clone(); };
export function segDist2D(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }
export function groundHit(r, max = 300) {
  const p = V();
  for (let t = 1; t < max; t += 1.5) { r.at(t, p); const g = groundY(p.x, p.z); if (p.y < g) return p.setY(g); }
  return null;
}
export function aimPoint(s) { Object.assign(lastAim, { x: s.x, y: s.y, t: performance.now() }); const r = rayAt(s.x, s.y), hit = groundHit(r); if (hit) return hit; const p = r.at(120, V()); return p.setY(heightAt(p.x, p.z)); }
// mira assistida: se tem inimigo perto do ponto, o poder vai nele
let coneLast = null; const coneDir = V();
const coneTarget = () => { if (!MOBILE || S.hand || !settings.aimHelp) return null; camera.getWorldDirection(coneDir); return coneLast = pickConeTarget(player, coneDir, enemies, coneLast); };
export function assist(p, r = 14) {
  const t = lockedTarget() || pickAssistTarget(p, enemies, r) || coneTarget(); // alvo travado (Tab/direito) tem prioridade
  return t ? V(t.pos.x, groundY(t.pos.x, t.pos.z), t.pos.z) : p;
}
// Estica um desenho de chão sobre o terreno: cada vértice pega a própria altura. Um disco reto numa ladeira fica com metade
// enterrada e metade boiando na altura do ombro. Só refaz a conta quando o desenho anda ou muda de tamanho.
export function drape(group, lift = .1) {
  const x = group.position.x, z = group.position.z, y = group.position.y, s = group.scale.x, r = group.rotation.y, was = group.userData.drape ||= {};
  if (Math.abs(was.x - x) < .03 && Math.abs(was.z - z) < .03 && Math.abs(was.y - y) < .03 && was.s === s && was.r === r) return; Object.assign(was, { x, y, z, s, r });
  const c = Math.cos(r), n = Math.sin(r);
  for (const m of group.children) { const p = m.geometry.attributes.position; m.frustumCulled = false; for (let i = 0; i < p.count; i++) { const lx = p.getX(i) * s, lz = p.getZ(i) * s, wx = x + lx * c + lz * n, wz = z - lx * n + lz * c; p.setY(i, (groundY(wx, wz) + lift - y) / s); } p.needsUpdate = true; }
}
export const reticle = new THREE.Group();
for (const [a, b] of [[.965, 1], [.2, .225]]) reticle.add(new THREE.Mesh(new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .4, .1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
reticle.renderOrder = 4; reticle.visible = false; scene.add(reticle);
// anel no alvo: marca o inimigo que a mira assistida vai pegar (vertical, de frente para
// a câmera, pulsando) — é o "para onde a mira está puxando", que antes era invisível
export const targetRing = new THREE.Group();
targetRing.add(new THREE.Mesh(new THREE.RingGeometry(.94, 1, 48),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, .95, .2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })));
targetRing.renderOrder = 4; targetRing.visible = false; scene.add(targetRing);
// linha de preview: do mago até o ponto mirado (só em terceira pessoa, onde não dá para
// "sentir" para onde a magia vai)
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
export const aimLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(1.4, 1.05, .3), transparent: true, opacity: .3, depthWrite: false }));
aimLine.visible = false; aimLine.frustumCulled = false; scene.add(aimLine);
// estado da mira para o HUD 2D (cruz no ponto mirado + colchetes no alvo)
export const aimState = { active: false, sx: 0, sy: 0, locked: false, tx: 0, ty: 0 };
const thirdPerson = () => S.noCamera && !S.landmarker && settings.thirdPerson !== false;
// Feedback de mira, todo quadro: retícula no ponto final da magia, anel no alvo que a
// mira assistida vai pegar e linha de preview em terceira pessoa. Funciona igual com
// mouse (centro da tela) e com a mão (posição da mão na tela).
// O feitiço já mostra a retícula ao carregar o meteoro ou quando ele cai — nesses quadros
// quem manda é o feitiço (reticle.visible já vem true), não a mira.
// Não passa por aimPoint(): ele atualiza lastAim (bônus de ponto fraco) e só o lançamento
// pode fazer isso — aqui o raio é refeito direto com rayAt/groundHit.
export function updateAim() {
  const hide = () => { reticle.visible = false; targetRing.visible = false; aimLine.visible = false; aimState.active = false; };
  const clsId = meta.heroClass || 'mage';
  if (!S.playing || S.paused || clsId !== 'mage') { hide(); return; }
  const s = S.hand?.pts?.[9] ? handAim(S.hand.pts[9]) : { x: innerWidth / 2, y: innerHeight / 2 };
  const r = rayAt(s.x, s.y);
  let gp = groundHit(r);
  if (!gp) { const p = r.at(120, tmpAt); gp = p.setY(heightAt(p.x, p.z)); }
  const target = pickAssistTarget(gp, enemies) || coneTarget();
  const final = target ? tmpFinal.set(target.pos.x, groundY(target.pos.x, target.pos.z), target.pos.z) : gp;
  if (!reticle.visible && (target || !MOBILE)) { // no celular, sem alvo não há anel no chão: a cruz do meio basta. o feitiço não está mostrando ela neste quadro
    reticle.visible = true; reticle.position.copy(final).add(tmpUp);
    reticle.scale.setScalar(target ? Math.max(1.6, (target.radius || 1) * 1.7) : 3);
    for (const m of reticle.children) m.material.color.setRGB(target ? .62 : .34, target ? .44 : .30, target ? .14 : .22); // dourada quando puxou para um alvo
  }
  if (target) {
    targetRing.visible = true;
    targetRing.position.set(target.pos.x, target.pos.y + target.height * .55, target.pos.z);
    targetRing.lookAt(camera.position);
    targetRing.scale.setScalar(target.height * .75 * (1 + Math.sin(performance.now() / 160) * .06));
  } else targetRing.visible = false;
  const tp = thirdPerson();
  aimLine.visible = tp && (!!target || !MOBILE);
  if (aimLine.visible) {
    const a = lineGeo.attributes.position.array, gy = groundY(player.x, player.z);
    a[0] = player.x; a[1] = gy + 1.6 + (player.jump || 0) + (player.fly || 0); a[2] = player.z;
    a[3] = final.x; a[4] = final.y + .3; a[5] = final.z;
    lineGeo.attributes.position.needsUpdate = true;
  }
  if (reticle.visible) drape(reticle);
  const sp = toScreen(final), tt = target ? toScreen(tmpChest.set(target.pos.x, target.pos.y + target.height * .55, target.pos.z)) : null;
  Object.assign(aimState, { active: true, sx: s.x, sy: s.y, locked: !!target, tx: tt?.x ?? sp.x, ty: tt?.y ?? sp.y });
}
// alvo mais próximo da posição na tela (para a telecinese): inimigos têm prioridade
export function screenPick(s, things, enemies, maxDist = 70) {
  let best = null, bd = 80;
  const test = (obj, p, bonus) => {
    if (p.distanceTo(camera.position) > maxDist) return;
    const q = toScreen(p); if (!q.front) return;
    const d = Math.hypot(q.x - s.x, q.y - s.y) - bonus;
    if (d < bd) { bd = d; best = obj; }
  };
  for (const e of enemies) if (e.alive && !e.held && !e.huge) test({ enemy: e }, e.pos.clone().setY(e.pos.y + e.height * .5), 25);
  for (const t of things) if (!t.dead && t.kind !== 'building') test({ thing: t }, t.pos.clone().setY(t.pos.y + Math.min(t.height, 6) * .5), 0);
  return best;
}
