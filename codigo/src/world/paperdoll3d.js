// Paperdoll 3D em tempo real (v47.0):
// @imports-begin
import { POLE } from '../fx/polearms.js';
import { ARSENAL } from '../fx/arsenal.js';
// @imports-end
// - Túnica/armadura, luvas com runas, elmo/capuz/coroa, botas/grevas, capa (SEM ASAS!) + brasão de guilda
// - 3 Tipos de Arma 3D no herói: Cajado Gótico | Espada Rúnica + Escudo Blindado | Grimório Flutuante + Orbe
// - Brilho de Encantamento (+7..+15) + Cor das Runas alterada pelas Gemas engastadas + Halo de Conjunto 6/6!
import * as THREE from 'three';
import { activeMmoSetBonuses, enchantAuraSpec, itemRuneColor } from '../meta/gear_mmo.js';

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

export function applyPaperdoll3D(wizardGroup, eq = {}, look = {}) {
  const u = wizardGroup?.userData;
  if (!u || !u.rig) return;

  const armor = eq.armor;
  const gloves = eq.gloves;
  const helm = eq.helm;
  const boots = eq.boots;
  const cloak = eq.cloak;
  const staff = eq.staff;

  // Garante grupo da mão esquerda (Escudo Blindado ou Grimório Flutuante)
  if (!u.offhand && u.rig.hands?.[0]) {
    u.offhand = new THREE.Group();
    u.rig.hands[0].add(u.offhand);
  }
  if (u.offhand) clearChildren(u.offhand);

  // --- 1. TÚNICA / ARMADURA ---
  const aCol = armor?.color || look.robe || '#242938';
  const aPlate = armor?.plate || '#373e4c';
  const aTrim = armor?.trim || '#c89b3c';
  const aTier = armor?.tier ?? 0;
  const aAura = enchantAuraSpec(armor?.plus || 0);
  const aRuneHex = itemRuneColor(armor) || itemRuneColor(gloves) || '#60a5fa';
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
  if (u.armorPlates) {
    clearChildren(u.armorPlates);
    u.armorPlates.add(pdMesh(new THREE.BoxGeometry(.36 + aTier * .012, .34, .26 + aTier * .008), u.armorMat, 0, .40, .02));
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
        if (aTier >= 3) {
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

  // --- 2. LUVAS / MANOPLAS VISÍVEIS NAS DUAS MÃOS (runas mudam de cor com Gemas!) ---
  const gCol = gloves?.plate || gloves?.color || '#2b313e';
  const gRune = itemRuneColor(gloves) || aRuneHex;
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
    const rc = new THREE.Color(gRune || (gAura.active ? gAura.color : '#60a5fa'));
    const boost = gloves || armor?.gems?.length ? (2.4 + gTier * 0.5 + (gloves?.plus || 0) * 0.12) : 1.0;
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
        if (gTier >= 2) {
          const ring = pdMesh(new THREE.TorusGeometry(rBot + .018, .01, 6, 16), u.gloveRuneMat, 0, .05, 0);
          ring.rotation.x = Math.PI / 2; ring.castShadow = false;
          gg.add(ring);
        }
      }
    }
  }

  // --- 3. ELMO / CAPUZ / COROA ---
  const hCol = helm?.color || look.hat || '#1d2230';
  const hPlate = helm?.plate || '#373e4c';
  const hTier = helm?.tier ?? 0;
  u.hat?.color.set(hCol);
  if (u.helmGroup) {
    clearChildren(u.helmGroup);
    const hm = pdMat({ color: hTier >= 2 ? hPlate : hCol, metalness: hTier >= 2 ? .88 : .2, roughness: hTier >= 2 ? .28 : .7 });
    if (hTier <= 1) {
      const cowl = pdMesh(new THREE.SphereGeometry(.188, 14, 10, 0, Math.PI * 2, 0, Math.PI * .68), hm, 0, .02, -.018);
      cowl.scale.set(1.04, 1.08, 1.12); u.helmGroup.add(cowl);
      const circ = pdMesh(new THREE.TorusGeometry(.168, .015, 8, 20), u.trim, 0, .075, .005);
      circ.rotation.x = Math.PI / 2; u.helmGroup.add(circ);
    } else if (hTier === 2) {
      const circ = pdMesh(new THREE.TorusGeometry(.172, .02, 8, 22), u.trim, 0, .085, 0);
      circ.rotation.x = Math.PI / 2; u.helmGroup.add(circ);
      const gem = pdMesh(new THREE.OctahedronGeometry(.042), u.gloveRuneMat, 0, .11, .175);
      gem.scale.set(.8, 1.5, .5); u.helmGroup.add(gem);
    } else {
      u.helmGroup.add(pdMesh(new THREE.SphereGeometry(.196, 14, 10, 0, Math.PI * 2, 0, Math.PI * .66), hm, 0, .03, 0));
      u.helmGroup.add(pdMesh(new THREE.BoxGeometry(.28, .06, .08), u.trim, 0, .055, .145));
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

  // --- 6. ARMA EM 3D (3 ESTILOS REAIS: Cajado | Espada Rúnica + Escudo | Grimório Flutuante + Orbe) ---
  const sTier = staff?.tier ?? 0;
  const sAura = enchantAuraSpec(staff?.plus || 0);
  const wStyle = staff?.weaponStyle || 'staff';
  const gemHex = itemRuneColor(staff);
  const orbHex = gemHex || (sAura.active ? sAura.color : (look.orb || '#60a5fa'));
  const oc = new THREE.Color(orbHex);
  const boost = 2.4 + sTier * 0.45 + (staff?.plus || 0) * 0.16;
  const glowMat = () => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(oc.r * boost, oc.g * boost, oc.b * boost) });
    m.userData.pd = true;
    return m;
  };
  const trimM = pdMat({ color: staff?.trim || aTrim, metalness: .94, roughness: .22 });
  if (sAura.active) { trimM.emissive.set(sAura.color); trimM.emissiveIntensity = sAura.intensity * 0.7; }

  if (u.staff) {
    clearChildren(u.staff);
    const buildSwordMesh = (targetGroup, mirror = false) => {
      const isStarter = sTier === 0 && (staff?.plus || 0) === 0;
      const bladeM = pdMat({
        color: isStarter ? '#71717a' : sTier >= 4 ? '#e5e7eb' : '#9ca3af',
        metalness: isStarter ? 0.55 : 0.96,
        roughness: isStarter ? 0.58 : 0.16,
        emissive: isStarter ? '#000000' : orbHex,
        emissiveIntensity: isStarter ? 0 : 0.35 + (staff?.plus || 0) * 0.04
      });
      const bladeLen = isStarter ? 0.88 : 1.25 + sTier * .06;
      const hiltM = pdMat({ color: '#3b2416', roughness: .85 });
      const guardM = isStarter ? pdMat({ color: '#52525b', metalness: 0.5, roughness: 0.6 }) : trimM;
      const sg = new THREE.Group();
      if (mirror) { sg.position.set(-.04, .02, .06); sg.rotation.set(.18, 0, .12); }
      sg.add(pdMesh(new THREE.CylinderGeometry(.022, .024, .25, 8), hiltM, 0, .02, 0));
      sg.add(pdMesh(new THREE.SphereGeometry(.036, 8, 8), guardM, 0, -.11, 0));
      sg.add(pdMesh(new THREE.BoxGeometry(isStarter ? .24 : .34, .042, .055), guardM, 0, .15, 0));
      sg.add(pdMesh(new THREE.BoxGeometry(isStarter ? .068 : .09, bladeLen, .02), bladeM, 0, .17 + bladeLen * 0.5, 0));
      const tip = pdMesh(new THREE.ConeGeometry(isStarter ? .048 : .062, .18, 4), bladeM, 0, .17 + bladeLen + .08, 0);
      tip.rotation.y = Math.PI / 4;
      sg.add(tip);
      let runeStrip = null;
      if (!isStarter) {
        runeStrip = pdMesh(new THREE.BoxGeometry(.02, bladeLen * 0.76, .026), glowMat(), 0, .17 + bladeLen * 0.48, 0);
        runeStrip.castShadow = false;
        sg.add(runeStrip);
      }
      targetGroup.add(sg);
      return runeStrip;
    };

    if (wStyle === 'bow') {
      // 🏹 ARCO DE MADEIRA NA MÃO ESQUERDA + FLECHA PRONTA NA MÃO DIREITA
      const isStarter = sTier === 0 && (staff?.plus || 0) === 0;
      const woodM = pdMat({ color: isStarter ? '#7c4f28' : '#4a2c15', roughness: isStarter ? 0.82 : 0.45, metalness: isStarter ? 0.05 : 0.35 });
      const stringM = pdMat({ color: '#e5e7eb', roughness: 0.7, metalness: 0.1 });
      const tipM = pdMat({ color: isStarter ? '#71717a' : '#d4d4d8', metalness: 0.8, roughness: 0.3 });

      // Flecha na mão direita
      const shaft = pdMesh(new THREE.CylinderGeometry(.010, .010, .74, 6), woodM, 0, .28, .08);
      shaft.rotation.x = Math.PI * 0.35;
      u.staff.add(shaft);
      const arrowHead = pdMesh(new THREE.ConeGeometry(.028, .10, 4), tipM, 0, .44, .41);
      arrowHead.rotation.x = Math.PI * 0.35;
      u.staff.add(arrowHead);
      u.orb = null;
      u.orbRing = null;

      // Arco recurvo na mão esquerda
      if (u.offhand) {
        const bowG = new THREE.Group();
        bowG.position.set(-.06, .06, .16);
        bowG.rotation.set(0.15, Math.PI * 0.5, 0.08);
        const arc = pdMesh(new THREE.TorusGeometry(isStarter ? .48 : .56, isStarter ? .020 : .026, 7, 18, Math.PI * 0.94), woodM, 0, 0, 0);
        arc.rotation.z = -Math.PI * 0.47;
        bowG.add(arc);
        const grip = pdMesh(new THREE.CylinderGeometry(.028, .028, .16, 8), pdMat({ color: '#3b2416', roughness: 0.9 }), isStarter ? .48 : .56, 0, 0);
        bowG.add(grip);
        const cord = pdMesh(new THREE.CylinderGeometry(.005, .005, isStarter ? .94 : 1.08, 5), stringM, 0.04, 0, 0);
        bowG.add(cord);
        if (!isStarter) {
          const gem = pdMesh(new THREE.OctahedronGeometry(.038, 0), glowMat(), .58, 0, 0);
          gem.castShadow = false;
          bowG.add(gem);
        }
        u.offhand.add(bowG);
      }
    } else if (ARSENAL[wStyle]) { for (const a of ARSENAL[wStyle]) { const t = a.hand === 'L' && u.offhand ? u.offhand : u.staff, o = a.build(sTier, staff?.plate); o.position.set(0, .1, .1); t.add(o); if (t === u.staff) u.orb = o; } u.orbRing = null;
    } else if (POLE[wStyle]) { u.staff.add(u.orb = POLE[wStyle].build(sTier, staff?.plate)); u.orb.position.set(0, .1, .1); u.orbRing = null;
    } else if (wStyle === 'sword_1h' || wStyle === 'dual_sword' || wStyle === 'sword_shield') {
      // 🗡️ ESPADA NA MÃO DIREITA (fraca no tier 0, rúnica em tiers maiores)
      u.orb = buildSwordMesh(u.staff, false);
      u.orbRing = null;

      if (wStyle === 'dual_sword' && u.offhand) {
        // ⚔️ SEGUNDA ESPADA NA MÃO ESQUERDA
        buildSwordMesh(u.offhand, true);
      } else if (wStyle === 'sword_shield' && u.offhand) {
        // 🛡️ ESCUDO NA MÃO ESQUERDA
        const isStarter = sTier === 0 && (staff?.plus || 0) === 0;
        const shPlate = pdMat({ color: isStarter ? '#6b4f35' : (staff?.plate || aPlate), metalness: isStarter ? 0.25 : 0.88, roughness: isStarter ? 0.72 : 0.28 });
        const sh = pdMesh(new THREE.CylinderGeometry(.32, .26, .055, 6), shPlate, -.08, .04, .12);
        sh.rotation.z = Math.PI / 2; sh.scale.set(1.22, 1, 0.92);
        u.offhand.add(sh);
        const rim = pdMesh(new THREE.TorusGeometry(.30, .024, 6, 6), isStarter ? pdMat({ color: '#52525b', metalness: 0.6, roughness: 0.5 }) : trimM, -.11, .04, .12);
        rim.rotation.y = Math.PI / 2;
        u.offhand.add(rim);
        if (!isStarter) {
          const boss = pdMesh(new THREE.OctahedronGeometry(.075, 0), glowMat(), -.13, .04, .12);
          boss.castShadow = false;
          u.offhand.add(boss);
        }
      }
    } else if (wStyle === 'grimoire_orb') {
      // 📖 ORBE ARCANO NA MÃO DIREITA + GRIMÓRIO ABERTO FLUTUANDO AO LADO DA MÃO ESQUERDA
      const orb = pdMesh(new THREE.OctahedronGeometry(.115 + sTier * .01, 1), glowMat(), 0, .18, .10);
      orb.castShadow = false;
      u.staff.add(orb);
      u.orb = orb;
      const orbRing = pdMesh(new THREE.TorusGeometry(.18, .014, 8, 22), trimM, 0, .18, .10);
      orbRing.rotation.set(1.1, 0, .3); orbRing.castShadow = false;
      u.staff.add(orbRing);
      u.orbRing = orbRing;

      if (u.offhand) {
        const bookG = new THREE.Group();
        bookG.position.set(-.22, .28, .22);
        bookG.rotation.set(-.35, .4, .15);
        const coverM = pdMat({ color: staff?.color || '#2b1224', roughness: 0.65, metalness: 0.3 });
        const pageM = pdMat({ color: '#f3e7c9', roughness: 0.85, emissive: orbHex, emissiveIntensity: 0.3 });
        for (const s of [-1, 1]) {
          const cov = pdMesh(new THREE.BoxGeometry(.22, .30, .022), coverM, s * .11, 0, 0);
          cov.rotation.y = -s * .38;
          bookG.add(cov);
          const pg = pdMesh(new THREE.BoxGeometry(.19, .26, .016), pageM, s * .10, 0, .018);
          pg.rotation.y = -s * .32;
          bookG.add(pg);
        }
        const sigil = pdMesh(new THREE.TorusGeometry(.14, .012, 6, 18), glowMat(), 0, .02, .12);
        sigil.castShadow = false;
        bookG.add(sigil);
        u.offhand.add(bookG);
      }
    } else {
      // 🪄 CAJADO GÓTICO CLÁSSICO
      const shaftM = pdMat({ color: sTier >= 3 ? '#1a1820' : sTier >= 1 ? '#363b45' : '#4a3522', metalness: sTier >= 1 ? .75 : .15, roughness: sTier >= 1 ? .32 : .72 });
      u.staff.add(pdMesh(new THREE.CylinderGeometry(.022, .030, 1.98 + sTier * .04, 10), shaftM, 0, .24, 0));
      u.staff.add(pdMesh(new THREE.CylinderGeometry(.032, .032, .28, 8), pdMat({ color: '#2b1d14', roughness: .8 }), 0, -.02, 0));
      for (const y of [.45, .94, 1.08]) u.staff.add(pdMesh(new THREE.CylinderGeometry(.042, .044, .04, 10), trimM, 0, y, 0));

      const crown = new THREE.Group(); crown.position.y = 1.24; u.staff.add(crown);
      const claws = sTier >= 4 ? 4 : sTier >= 2 ? 3 : 2;
      for (let i = 0; i < claws; i++) {
        const a = i / claws * Math.PI * 2;
        const claw = pdMesh(new THREE.BoxGeometry(.024, .22 + sTier * .035, .036), trimM, Math.cos(a) * .11, .02, Math.sin(a) * .11);
        claw.rotation.y = -a; claw.rotation.z = -.24;
        crown.add(claw);
      }
      const orb = pdMesh(new THREE.OctahedronGeometry(.085 + sTier * .012, 1), glowMat(), 0, 1.26, 0);
      orb.castShadow = false;
      u.staff.add(orb);
      u.orb = orb;

      const orbRing = pdMesh(new THREE.TorusGeometry(.145 + sTier * .012, .013, 8, 22), trimM, 0, 1.26, 0);
      orbRing.rotation.set(1.1, 0, .3); orbRing.castShadow = false;
      u.staff.add(orbRing);
      u.orbRing = orbRing;
    }

    // Anel extra de aura giratória para armas +9..+15
    if (sAura.ring) {
      const auraM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...sAura.rgb), transparent: true, opacity: .82, blending: THREE.AdditiveBlending, depthWrite: false });
      auraM.userData.pd = true;
      const halo = pdMesh(new THREE.TorusGeometry(.22, .016, 8, 24), auraM, 0, wStyle === 'staff' ? 1.26 : .45, 0);
      halo.rotation.set(.4, .7, 0); halo.castShadow = false;
      u.staff.add(halo);
    }
  }

  // --- 7. HALO DE CONJUNTO COMPLETO (6/6) NOS PÉS (DISCRETO, SEM ASAS!) ---
  if (!u.setRingGroup) {
    u.setRingGroup = new THREE.Group();
    u.setRingGroup.userData.__keepVisible = true;
    wizardGroup.add(u.setRingGroup);
  }
  clearChildren(u.setRingGroup);
  const fullSet = activeMmoSetBonuses(eq).find(s => s.rank === 6);
  if (fullSet) {
    const sc = new THREE.Color(fullSet.color);
    const sMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(sc.r * 2.6, sc.g * 2.6, sc.b * 2.6), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    sMat.userData.pd = true;
    const ring = pdMesh(new THREE.RingGeometry(.52, .64, 28).rotateX(-Math.PI / 2), sMat, 0, .06, 0);
    ring.castShadow = false;
    u.setRingGroup.add(ring);
  }
}
