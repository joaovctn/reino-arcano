// Paperdoll 3D em tempo real (v43.0): aplica túnica/armadura, luvas com runas brilhantes,
// elmo/capuz/coroa, botas/grevas, capa (sem asas) e cajado + brilho de encantamento (+7 a +15)
// diretamente sobre o modelo 3D do herói (jogador, prévia giratória e amigos no coop!).
import * as THREE from 'three';
import { enchantAuraSpec } from '../meta/gear_mmo.js';

function clearChildren(grp) {
  if (!grp) return;
  while (grp.children.length) {
    const c = grp.children[0];
    grp.remove(c);
    c.traverse?.(o => { if (o.geometry?.userData?.pd) o.geometry.dispose(); if (o.material?.userData?.pd) o.material.dispose(); });
  }
}

function pdMesh(geo, mat, x = 0, y = 0, z = 0) {
  geo.userData.pd = true;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function pdMat(opts) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.userData.pd = true;
  return m;
}

// Aplica todos os equipamentos equipados no modelo 3D (buildWizard)
export function applyPaperdoll3D(wizardGroup, eq = {}, look = {}) {
  const u = wizardGroup?.userData;
  if (!u || !u.rig) return;

  const armor = eq.armor;
  const gloves = eq.gloves;
  const helm = eq.helm;
  const boots = eq.boots;
  const cloak = eq.cloak;
  const staff = eq.staff;

  // --- 1. TÚNICA / ARMADURA (peito, ombreiras, placas, brilho +7..+15) ---
  const aCol = armor?.color || look.robe || '#242938';
  const aPlate = armor?.plate || '#373e4c';
  const aTrim = armor?.trim || '#c89b3c';
  const aTier = armor?.tier ?? 0;
  const aAura = enchantAuraSpec(armor?.plus || 0);
  u.robe?.color.set(aCol);
  u.robeDark?.color.set(aCol).multiplyScalar(0.58);
  u.armorMat?.color.set(aPlate);
  if (u.armorMat) {
    u.armorMat.metalness = Math.min(0.98, 0.45 + aTier * 0.11);
    u.armorMat.roughness = Math.max(0.16, 0.55 - aTier * 0.07);
    if (aAura.active) { u.armorMat.emissive.set(aAura.color); u.armorMat.emissiveIntensity = aAura.intensity * 0.35; }
    else { u.armorMat.emissive.set('#000000'); u.armorMat.emissiveIntensity = 0; }
  }
  u.trim?.color.set(aTrim);
  // Reconstrói ombreiras/peitoral para refletir o nível da armadura (aprendiz → dracônica/obsidiana!)
  if (u.armorPlates) {
    clearChildren(u.armorPlates);
    const chest = pdMesh(new THREE.BoxGeometry(.36 + aTier * .012, .34, .26 + aTier * .008), u.armorMat, 0, .40, .02);
    u.armorPlates.add(chest);
    u.armorPlates.add(pdMesh(new THREE.BoxGeometry(.39 + aTier * .014, .04, .28 + aTier * .008), u.trim, 0, .55, .02));
    const chestGem = pdMesh(new THREE.OctahedronGeometry(.04 + aTier * .006), u.gloveRuneMat, 0, .42, .165 + aTier * .004);
    chestGem.scale.set(.8, 1.3, .45);
    u.armorPlates.add(chestGem);
    if (aTier >= 1) {
      for (const s of [-1, 1]) {
        const sh = pdMesh(new THREE.SphereGeometry(.13 + aTier * .012, 12, 8, 0, Math.PI * 2, 0, Math.PI * .6), u.armorMat, s * (.29 + aTier * .008), .56, 0);
        sh.scale.set(1.22, .85, 1.15); sh.rotation.z = -s * .38;
        u.armorPlates.add(sh);
        const rim = pdMesh(new THREE.BoxGeometry(.16 + aTier * .015, .038, .20), u.trim, s * (.33 + aTier * .01), .50, 0);
        rim.rotation.z = -s * .45;
        u.armorPlates.add(rim);
        if (aTier >= 3) { // espinhos/cristas em armaduras épicas/dracônicas/obsidiana
          const sp = pdMesh(new THREE.ConeGeometry(.032, .14 + (aTier - 3) * .04, 5), u.trim, s * (.38 + aTier * .01), .63, 0);
          sp.rotation.z = -s * .55;
          u.armorPlates.add(sp);
        }
      }
    }
    const col = pdMesh(new THREE.CylinderGeometry(.15, .19, .10, 12, 1, true), u.armorMat, 0, .61, -.01);
    col.material.side = THREE.DoubleSide;
    u.armorPlates.add(col);
  }

  // --- 2. LUVAS / MANOPLAS VISÍVEIS NAS DUAS MÃOS (com runas brilhantes!) ---
  const gCol = gloves?.plate || gloves?.color || '#2b313e';
  const gRune = gloves?.rune || '#60a5fa';
  const gTier = gloves?.tier ?? 0;
  const gAura = enchantAuraSpec(gloves?.plus || 0);
  if (u.gloveMat) {
    u.gloveMat.color.set(gCol);
    u.gloveMat.metalness = Math.min(0.95, 0.35 + gTier * 0.12);
    u.gloveMat.roughness = Math.max(0.18, 0.62 - gTier * 0.08);
    if (gAura.active) { u.gloveMat.emissive.set(gAura.color); u.gloveMat.emissiveIntensity = gAura.intensity * 0.45; }
    else { u.gloveMat.emissive.set('#000000'); u.gloveMat.emissiveIntensity = 0; }
  }
  if (u.gloveRuneMat) {
    const rc = new THREE.Color(gAura.active ? gAura.color : gRune);
    const boost = gloves ? (2.2 + gTier * 0.5 + (gloves.plus || 0) * 0.12) : 1.0;
    u.gloveRuneMat.color.setRGB(rc.r * boost, rc.g * boost, rc.b * boost);
  }
  if (Array.isArray(u.gloves)) {
    for (const gg of u.gloves) {
      clearChildren(gg);
      const rTop = .066 + gTier * .004, rBot = .074 + gTier * .005;
      gg.add(pdMesh(new THREE.CylinderGeometry(rTop, rBot, .18 + gTier * .018, 10), u.gloveMat, 0, .06, 0));
      const cuff = pdMesh(new THREE.TorusGeometry(rBot + .004, .014 + gTier * .002, 8, 16), u.trim, 0, .14 + gTier * .008, 0);
      cuff.rotation.x = Math.PI / 2;
      gg.add(cuff);
      if (gloves) {
        const rune = pdMesh(new THREE.BoxGeometry(.036 + gTier * .005, .065 + gTier * .008, .025), u.gloveRuneMat, 0, .06, rBot + .005);
        rune.castShadow = false;
        gg.add(rune);
        if (gTier >= 2) { // anel rúnico brilhante ao redor da manopla arcana/dracônica
          const ring = pdMesh(new THREE.TorusGeometry(rBot + .018, .01, 6, 16), u.gloveRuneMat, 0, .05, 0);
          ring.rotation.x = Math.PI / 2; ring.castShadow = false;
          gg.add(ring);
        }
      }
    }
  }

  // --- 3. ELMO / CAPUZ / COROA NA CABEÇA ---
  const hCol = helm?.color || look.hat || '#1d2230';
  const hPlate = helm?.plate || '#373e4c';
  const hTier = helm?.tier ?? 0;
  u.hat?.color.set(hCol);
  if (u.helmGroup) {
    clearChildren(u.helmGroup);
    const hm = pdMat({ color: hTier >= 2 ? hPlate : hCol, metalness: hTier >= 2 ? .88 : .2, roughness: hTier >= 2 ? .28 : .7 });
    if (hTier <= 1) { // Capuz medieval ajustado + tiara
      const cowl = pdMesh(new THREE.SphereGeometry(.188, 14, 10, 0, Math.PI * 2, 0, Math.PI * .68), hm, 0, .02, -.018);
      cowl.scale.set(1.04, 1.08, 1.12); u.helmGroup.add(cowl);
      const circ = pdMesh(new THREE.TorusGeometry(.168, .015, 8, 20), u.trim, 0, .075, .005);
      circ.rotation.x = Math.PI / 2; u.helmGroup.add(circ);
    } else if (hTier === 2) { // Diadema Arcano Rúnico
      const circ = pdMesh(new THREE.TorusGeometry(.172, .02, 8, 22), u.trim, 0, .085, 0);
      circ.rotation.x = Math.PI / 2; u.helmGroup.add(circ);
      const gem = pdMesh(new THREE.OctahedronGeometry(.042), u.gloveRuneMat, 0, .11, .175);
      gem.scale.set(.8, 1.5, .5); u.helmGroup.add(gem);
    } else { // Elmo de Batalha com chifres/crista (Crepúsculo / Dracônico / Obsidiana)
      const dome = pdMesh(new THREE.SphereGeometry(.196, 14, 10, 0, Math.PI * 2, 0, Math.PI * .66), hm, 0, .03, 0);
      u.helmGroup.add(dome);
      const visor = pdMesh(new THREE.BoxGeometry(.28, .06, .08), u.trim, 0, .055, .145);
      u.helmGroup.add(visor);
      for (const s of [-1, 1]) {
        const horn = pdMesh(new THREE.ConeGeometry(.032, .22 + (hTier - 3) * .06, 6), u.trim, s * .17, .16, .02);
        horn.rotation.z = -s * .55; horn.rotation.x = -.15;
        u.helmGroup.add(horn);
      }
      if (hTier >= 4) {
        const crest = pdMesh(new THREE.OctahedronGeometry(.048), u.gloveRuneMat, 0, .22, .04);
        crest.scale.set(.6, 1.6, 1.2); u.helmGroup.add(crest);
      }
    }
  }

  // --- 4. BOTAS / GREVAS ---
  const bCol = boots?.plate || boots?.color || '#22262f';
  const bTier = boots?.tier ?? 0;
  if (u.bootMat) {
    u.bootMat.color.set(bCol);
    u.bootMat.metalness = Math.min(0.92, 0.35 + bTier * 0.12);
    u.bootMat.roughness = Math.max(0.22, 0.65 - bTier * 0.08);
  }

  // --- 5. CAPA (SEM ASAS!) ---
  const cCol = cloak?.color || look.robe || '#1b1f2e';
  if (u.capeMat) {
    u.capeMat.color.set(cCol);
    u.capeMat.roughness = cloak ? Math.max(0.35, 0.8 - (cloak.tier || 0) * 0.08) : 0.78;
    u.capeMat.needsUpdate = true;
  }

  // --- 6. CAJADO / ARMA NA MÃO DIREITA + BRILHO +7..+15 ---
  const sTier = staff?.tier ?? 0;
  const sAura = enchantAuraSpec(staff?.plus || 0);
  const orbHex = sAura.active ? sAura.color : (staff?.rune || look.orb || '#60a5fa');
  if (u.staff) {
    clearChildren(u.staff);
    const shaftM = pdMat({ color: sTier >= 3 ? '#1a1820' : sTier >= 1 ? '#363b45' : '#4a3522', metalness: sTier >= 1 ? .75 : .15, roughness: sTier >= 1 ? .32 : .72 });
    const trimM = pdMat({ color: staff?.trim || aTrim, metalness: .94, roughness: .22 });
    if (sAura.active) { trimM.emissive.set(sAura.color); trimM.emissiveIntensity = sAura.intensity * 0.7; }
    u.staff.add(pdMesh(new THREE.CylinderGeometry(.022, .030, 1.98 + sTier * .04, 10), shaftM, 0, .24, 0));
    u.staff.add(pdMesh(new THREE.CylinderGeometry(.032, .032, .28, 8), pdMat({ color: '#2b1d14', roughness: .8 }), 0, -.02, 0));
    for (const y of [.45, .94, 1.08]) u.staff.add(pdMesh(new THREE.CylinderGeometry(.042, .044, .04, 10), trimM, 0, y, 0));

    // Cabeçote muda conforme o tier da arma!
    const crown = new THREE.Group(); crown.position.y = 1.24; u.staff.add(crown);
    const claws = sTier >= 4 ? 4 : sTier >= 2 ? 3 : 2;
    for (let i = 0; i < claws; i++) {
      const a = i / claws * Math.PI * 2;
      const claw = pdMesh(new THREE.BoxGeometry(.024, .22 + sTier * .035, .036), trimM, Math.cos(a) * .11, .02, Math.sin(a) * .11);
      claw.rotation.y = -a; claw.rotation.z = -.24;
      crown.add(claw);
    }
    const oc = new THREE.Color(orbHex);
    const boost = 2.4 + sTier * 0.45 + (staff?.plus || 0) * 0.16;
    const orbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(oc.r * boost, oc.g * boost, oc.b * boost) });
    orbM.userData.pd = true;
    const orb = pdMesh(new THREE.OctahedronGeometry(.085 + sTier * .012, 1), orbM, 0, 1.26, 0);
    orb.castShadow = false;
    u.staff.add(orb);
    u.orb = orb;

    const orbRing = pdMesh(new THREE.TorusGeometry(.145 + sTier * .012, .013, 8, 22), trimM, 0, 1.26, 0);
    orbRing.rotation.set(1.1, 0, .3); orbRing.castShadow = false;
    u.staff.add(orbRing);
    u.orbRing = orbRing;

    // Anel extra de aura giratória para armas +9 a +15 (estilo MU Online!)
    if (sAura.ring) {
      const auraM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...sAura.rgb), transparent: true, opacity: .82, blending: THREE.AdditiveBlending, depthWrite: false });
      auraM.userData.pd = true;
      const halo = pdMesh(new THREE.TorusGeometry(.22, .016, 8, 24), auraM, 0, 1.26, 0);
      halo.rotation.set(.4, .7, 0); halo.castShadow = false;
      u.staff.add(halo);
    }
  }
}
