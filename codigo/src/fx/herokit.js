// Monta o equipamento visível do herói: qual arma vai em cada mão, tamanho, brilho e peças vestidas.
// @imports-begin
import * as THREE from 'three';
import { buildBow } from './armrig.js';
import { enchantAuraSpec } from '../meta/gear_mmo.js';
import { POLE } from './polearms.js';
import { ARSENAL } from './arsenal.js';
import { OWN_ARM, hasSkin, skinned } from './weapon_skins.js';
// @imports-end

// brilho da arma: quase nada na arma inicial, forte nas melhores; encantamento (+7 em diante) troca a cor
function glowWeapon(obj, tier, plus) {
  const aura = enchantAuraSpec(plus || 0);
  obj.traverse(o => {
    if (!o.isMesh || !o.material) return; const src = o.material; if (src.userData.keep && (!aura.active || !src.isMeshStandardMaterial)) return; const m = o.material = src.clone(); if (src.userData.keep) { m.emissiveIntensity = src.emissiveIntensity; const c = new THREE.Color(aura.color).multiplyScalar(.5 + aura.intensity * .8), key = src.customProgramCacheKey?.() || ''; m.onBeforeCompile = (sh, r) => { src.onBeforeCompile?.(sh, r); sh.uniforms.auraC = { value: c }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 auraC;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += auraC * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4);'); }; m.customProgramCacheKey = () => key + 'aura2'; return; }
    if (!m.emissive) return;
    m.emissiveIntensity = m.emissiveMap ? Math.min(m.emissiveIntensity, .12 + tier * .35) : 0;
    if (!aura.active) return;
    if (m.emissiveMap) { m.emissive.set(aura.color); m.emissiveIntensity = .3 + aura.intensity * .5; }
    // aura só no contorno: pintar a arma inteira de uma cor escondia o modelo
    const c = new THREE.Color(aura.color).multiplyScalar(.5 + aura.intensity * .8);
    m.onBeforeCompile = sh => { sh.uniforms.auraC = { value: c }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 auraC;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += auraC * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4);'); };
    m.customProgramCacheKey = () => 'aura1';
  });
  return obj;
}
export async function equip(rig, load, eq = {}, heavy = false) {
  if (!rig.ok) return null;
  const token = rig.token = {}, w = eq.staff || {}, tier = w.tier || 0, get = async id => { const o = await load(id); return o ? glowWeapon(o, tier, w.plus) : null; };
  rig.clear(rig.items); rig.nocked = null;
  const sword = async (hand, len) => { const o = await get('weapon_sword'); if (!o || rig.token !== token) return; rig.addItem('sword', hand, o, { glb: 1, rot: [0, 0, Math.PI / 2], off: [0, len * .345, 0], scale: len / 1.28, len: len * .84 }); };
  const own = (kind, hand, type, o = {}) => rig.addItem(kind, hand, glowWeapon(skinned(w, type), tier, w.plus), o), has = hasSkin(w); // item com nome tem modelo próprio; os outros usam o da classe
  if (has && OWN_ARM[rig.style]) for (const a of OWN_ARM[rig.style]) own(a.kind, a.hand, a.type, a);
  else if (rig.style === 'sword_1h') await sword('R', 1.16);
  else if (rig.style === 'dual_sword') await Promise.all([sword('R', 1.04), sword('L', 1.04)]);
  else if (rig.style === 'sword_shield') { await Promise.all([sword('R', 1.10), (async () => { const o = await get('weapon_shield'); if (o && rig.token === token) rig.addItem('shield', 'L', o, { glb: 1 }); })()]); }
  else if (POLE[rig.style]) { const k = POLE[rig.style]; rig.addItem('sword', 'R', glowWeapon(has ? skinned(w, rig.style, k.build) : k.build(tier, w.plate), tier, w.plus), { len: k.len, base: k.base }); }
  else if (ARSENAL[rig.style]) for (const a of ARSENAL[rig.style]) rig.addItem(a.kind, a.hand, glowWeapon(has ? skinned(w, rig.style, a.build) : a.build(tier, w.plate), tier, w.plus), { len: a.len, base: a.base, scale: a.scale, out: a.out });
  else if (rig.style === 'bow') rig.addItem('bow', 'L', has ? skinned(w, 'bow', buildBow) : buildBow(tier));
  else if (rig.style === 'grimoire_orb') { const [a, b] = await Promise.all([get('weapon_orb'), get('weapon_grimoire')]); if (rig.token !== token) return; if (a) rig.addItem('orb', 'R', a, { glb: 1, scale: .62 }); if (b) rig.addItem('book', 'L', b, { glb: 1 }); }
  else { const o = await get('weapon_staff'); if (o && rig.token === token) rig.addItem('staff', 'R', o, { glb: 1, off: [0, -.02, 0], scale: .98 }); }
  if (rig.style === 'athame' && !has) { const b = await get('weapon_grimoire'); if (b && rig.token === token) rig.addItem('book', 'L', b, { glb: 1 }); }
  if (rig.token === token) rig.dress({ armor: eq.armor, gloves: eq.gloves, cloak: eq.cloak, legs: eq.legs, boots: eq.boots, noHelm: eq.noHelm });
  return rig.sz ? [rig.sz.x, rig.sz.y, rig.sz.z].map(n => +n.toFixed(2)) : null;
}
