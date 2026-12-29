// A Grande Expansão do Reino Arcano (v35.0):
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from '../meta/talents.js';
import { PHOTO_FILTERS, SKY_ISLAND, SKY_PORTAL, SPARK_ENDINGS, SUPREME_POWERS, TOWER_LEVELS, TOWER_SPOT, canUpgradeTower, detectFusion, endingBonuses, photoCamPos, skyIslandReached, supremeReady, towerBonuses } from './grand35calc.js';
import { camera, grade, scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { banner, updateCrystals } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { S, holdPerfAdapt, mods, player, stats } from '../state.js';
import { registerSmokingCrater, triggerFovPunch } from '../fx/cinema34.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { center, launchMeteorAt, oldPower, quakes, slash, tornados, withKind } from '../magic/spells.js';
import { aimPoint } from '../aim.js';
import { bigHit, impact, inkFrame } from '../fx/impact.js';
import { effR, near } from './things.js';
import { V, distXZ, prune } from '../core/util.js';
import { shatter, topple } from '../fx/destruction.js';
import { fire, glow } from '../fx/particles.js';
import { enemies, hurtArea } from '../enemies/enemies.js';
import { applyBlast } from '../fx/physics.js';
import { carve, flagAt } from './terrain.js';
import { F_WATER, WATER } from './mapdata.js';
import { M } from '../core/materials.js';
import { rand, rv } from '../core/math.js';
import { live } from '../magic/alts.js';
import { rewindState } from '../magic/rewind33.js';
import { igniteArea, mark } from './extras.js';
import { detonateBarrelsNear } from '../magic/combat29.js';
import { pulseHeatWave } from '../fx/graphics30.js';
import { online } from '../online/state.js';
// @imports-end
// #1 Ilha Flutuante da Pedra das Marés + Escolha Final da Centelha (2 Finais)
// #2 Poderes Supremos (Expansão de Domínio · Mil Lâminas · Asteroide das Estrelas)
// #3 Fusão Elemental Física no Cenário (Tornado de Fogo · Nova Criogênica · Água Eletrificada · Mini-Vulcão)
// #4 Sua Torre do Mago Evoluível na Vila (3 estágios + troféus)
// #5 Modo Foto Cinematográfico (congela cena + órbita livre + filtros + PNG)

meta.ending ??= null;
meta.towerLv ??= 0;

// ---------- #1 A Ilha Flutuante da Pedra das Marés ----------
let islandBuilt = false, tideStone = null, tideRing = null, skyPortalRing = null;
const satRocks = [];
let endingModalShown = false;

function buildSkyIsland() {
  islandBuilt = true;
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6d675c', roughness: 0.95, flatShading: true, emissive: '#23262c', emissiveIntensity: .5 }); // um pouco de luz própria: contra o céu a pedra virava uma mancha preta
  const grassMat = new THREE.MeshStandardMaterial({ color: '#3a4a22', roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.7, roughness: 0.3 });

  // base rochosa flutuante (cone invertido + platô gramado)
  const R0 = SKY_ISLAND.r, rg = new THREE.ConeGeometry(R0, 26, 28, 9); rg.rotateX(Math.PI); // rocha arrancada do chão: gomos e lascas em vez de um cone liso
  { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = (13 - y) / 26, k = 1 + .16 * Math.sin(a * 5 + y * .4) + .12 * Math.sin(a * 11 - y * .9) + low * .55 * Math.max(0, Math.sin(a * 3 + 1)); p.setXYZ(i, x * k, y - low * 3 * Math.sin(a * 7) * (y > 12 ? 0 : 1), z * k); } rg.computeVertexNormals(); }
  const base = new THREE.Mesh(rg, rockMat); base.position.y = -13; g.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(SKY_ISLAND.r * 0.98, SKY_ISLAND.r * 0.94, 2.2, 12), grassMat);
  top.position.y = -0.8; g.add(top);

  // 6 pilares antigos em círculo
  const pilGeo = new THREE.CylinderGeometry(0.65, 0.8, 7.5, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(pilGeo, rockMat);
    p.position.set(Math.cos(a) * 14, 3.7, Math.sin(a) * 14);
    g.add(p);
  }

  // A Pedra das Marés gigante e rachada flutuando no centro
  const stoneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 3.8, 5.2) });
  tideStone = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), stoneMat);
  tideStone.position.y = 8.5; g.add(tideStone);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.2, 0.8), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  tideRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.4, 48).rotateX(Math.PI / 2 - 0.35), ringMat);
  tideRing.position.y = 8.5; g.add(tideRing);

  // pedras satélites levitando em volta
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 + (i % 3)), rockMat);
    const a = (i / 8) * Math.PI * 2;
    m.userData = { a, r: SKY_ISLAND.r + 7 + (i % 3) * 4, y0: -2 + (i % 4) * 3 };
    g.add(m); satRocks.push(m);
  }
  g.position.set(SKY_ISLAND.x, SKY_ISLAND.y, SKY_ISLAND.z); g.scale.setScalar(SKY_ISLAND.k); // vista de baixo: a ilha grande, bem maior e mais longe. Pisar é lá em cima (online/sky_isles.js)
  scene.add(g);

  // Portal de feixe de luz na margem do lago para subir até a Ilha Flutuante
  const py = groundY(SKY_PORTAL.x, SKY_PORTAL.z);
  const portalG = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.7, 120, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.4, 5.0), transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 60; portalG.add(beam); beam.onBeforeRender = (r, s, c) => { beam.material.opacity = .035 * Math.max(0, Math.min(1, (260 - Math.hypot(c.position.x - SKY_PORTAL.x, c.position.z - SKY_PORTAL.z)) / 70)); }; // de longe era mais um risco branco no horizonte
  skyPortalRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.2, 9, 36), goldMat); // anel de pé: dá para ver de longe e entrar nele
  skyPortalRing.position.y = 2.6; portalG.add(skyPortalRing);
  portalG.position.set(SKY_PORTAL.x, py, SKY_PORTAL.z);
  scene.add(portalG);
}

export function openSparkEndingModal() {
  let ov = document.getElementById('end35ov');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'end35ov'; ov.className = 'overlay'; document.body.appendChild(ov);
  }
  ov.hidden = false;
  ov.innerHTML = `<div style="max-width:460px;margin:0 auto">
    <small style="letter-spacing:2px;color:#fde047">CÂMARA DA PEDRA DAS MARÉS</small>
    <h2>✨ A Escolha da Centelha</h2>
    <p class="small">Você chegou ao coração rachado do Reino Arcano. Escolha o destino da Pedra das Marés:</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin:12px 0">
      ${Object.values(SPARK_ENDINGS).map(e => `<button class="alt" data-end="${e.id}" style="${meta.ending === e.id ? 'outline:2px solid #fde047' : ''}">${e.icon} <b>${e.name}</b><br><small>${e.desc}</small></button>`).join('')}
    </div>
    <button class="alt" id="end35close">Voltar</button>
  </div>`;
  for (const b of ov.querySelectorAll('[data-end]')) b.onclick = () => {
    meta.ending = b.dataset.end;
    meta.crystals += 50;
    saveMeta(); updateCrystals();
    const e = SPARK_ENDINGS[meta.ending];
    ov.hidden = true;
    sound.win?.();
    S.screenFlash = 0.8;
    banner(`${e.icon} Final escolhido: ${e.name}! (${e.title})`, 4.5);
  };
  ov.querySelector('#end35close').onclick = () => { ov.hidden = true; };
}

// ---------- #2 Poderes Supremos (Expansão de Domínio · Mil Lâminas · Asteroide) ----------
export const domainState = { t: 0, group: null, dome: null, rings: [], center: new THREE.Vector3() };
export const domainDmgMul = () => domainState.t > 0 ? 2.2 : 1;
export const domainBlastMul = () => domainState.t > 0 ? 1.6 : 1;
const supremeCd = {};
const starAsteroids = [];
export const hasStarAsteroids = () => starAsteroids.length > 0;

export function castDomainExpansion() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (!supremeReady(supremeCd.domain, now, 28000)) { banner('☀️ Expansão de Domínio recarregando...', 1.5); return; }
  supremeCd.domain = now;
  domainState.t = 12;
  domainState.center.set(player.x, groundY(player.x, player.z), player.z);
  impact.darkT = Math.max(impact.darkT || 0, 12); // escurece dramaticamente o céu durante todo o Domínio!
  if (!domainState.group) {
    const g = new THREE.Group();
    // cúpula cósmica índigo/violeta bem visível + anéis dourados + mandala no chão + 8 pilares brilhantes
    const domeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.25, 1.35), transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
    g.add(dome);
    const gridMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.6, 0.9), transparent: true, opacity: 0.35, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(39.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), gridMat));
    const mandalaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.8, 0.8), transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    const m1 = new THREE.Mesh(new THREE.RingGeometry(12, 13.5, 48).rotateX(-Math.PI / 2), mandalaMat); m1.position.y = 0.25; g.add(m1);
    const m2 = new THREE.Mesh(new THREE.RingGeometry(28, 30.2, 64).rotateX(-Math.PI / 2), mandalaMat); m2.position.y = 0.25; g.add(m2);
    const skyRing = new THREE.Mesh(new THREE.TorusGeometry(24, 0.45, 8, 48).rotateX(Math.PI / 2 - 0.15), mandalaMat); skyRing.position.y = 22; g.add(skyRing);
    const pilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 4.5), transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    const pilGeo = new THREE.CylinderGeometry(0.35, 0.55, 22, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(pilGeo, pilMat); p.position.set(Math.cos(a) * 35, 11, Math.sin(a) * 35); g.add(p);
    }
    scene.add(g);
    domainState.group = g; domainState.dome = dome; domainState.rings = [m1, m2, skyRing];
  }
  domainState.group.position.copy(domainState.center);
  domainState.group.visible = true;
  stats.mp = 100;
  S.screenFlash = 0.7; S.shake = 1.6;
  inkFrame(.07, '#060318', '#fde68a');
  triggerFovPunch(9, 0.9);
  shockRing(domainState.center, [4.8, 3.6, 1.2], 2, 44, 1.1, 0.5);
  sound.wave?.(); sound.perk?.();
  banner('☀️ EXPANSÃO DE DOMÍNIO! Magias 2,2× mais destrutivas e mana infinita (12s)!', 3.5);
}

export function castThousandBlades() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (!supremeReady(supremeCd.blades, now, 22000)) { banner('🗡️ Mil Lâminas recarregando...', 1.5); return; }
  supremeCd.blades = now;
  const W = innerWidth, H = innerHeight;
  const cuts = [
    [{ x: W * .15, y: H * .25 }, { x: W * .85, y: H * .75 }],
    [{ x: W * .85, y: H * .25 }, { x: W * .15, y: H * .75 }],
    [{ x: W * .10, y: H * .50 }, { x: W * .90, y: H * .50 }],
    [{ x: W * .50, y: H * .15 }, { x: W * .50, y: H * .85 }],
    [{ x: W * .20, y: H * .80 }, { x: W * .80, y: H * .20 }],
    [{ x: W * .08, y: H * .42 }, { x: W * .92, y: H * .58 }]
  ];
  banner('🗡️ MIL LÂMINAS DO HORIZONTE!', 2.4);
  cuts.forEach(([a, b], i) => setTimeout(() => {
    if (!S.playing || S.paused) return;
    slash(a, b, 14);
    if (i === cuts.length - 1) { S.hitStop = 0.14; triggerFovPunch(8, 0.9); }
  }, i * 115));
}

export function castStarAsteroid() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  const now = performance.now();
  if (!supremeReady(supremeCd.asteroid, now, 35000)) { banner('☄️ Asteroide das Estrelas recarregando...', 1.5); return; }
  supremeCd.asteroid = now;
  const pt = aimPoint(center()).clone();
  pt.y = groundY(pt.x, pt.z);
  impact.darkT = Math.max(impact.darkT || 0, 3.8);
  // Asteroide COLOSSAL (3x maior que o meteoro normal, núcleo branco-dourado incandescente!)
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(13.5, 1), new THREE.MeshStandardMaterial({ color: '#1f120b', emissive: new THREE.Color(5.5, 2.2, 0.4), roughness: 0.8 }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(16.2, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 3.8, 1.2), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
  rock.add(halo);
  const start = pt.clone().add(V(rv(30), 230, rv(30)));
  rock.position.copy(start);
  scene.add(rock);
  const warn = new THREE.Mesh(new THREE.RingGeometry(28, 32, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 1.8, 0.3), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  warn.position.set(pt.x, pt.y + 0.3, pt.z); scene.add(warn);
  holdPerfAdapt(6500);
  starAsteroids.push({ rock, warn, start, target: pt, t: 0, dur: 1.75 });
  sound.meteor?.();
  S.shake = Math.max(S.shake, 1.2);
  banner('☄️ ASTEROIDE DAS ESTRELAS CONVOCADO! Prepare-se para o impacto!', 3);
}

export function openSupremesModal() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  let ov = document.getElementById('supov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'supov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const now = performance.now();
  ov.hidden = false;
  ov.innerHTML = `<h2>⚡ Poderes Supremos</h2>
    <div style="display:flex;flex-direction:column;gap:8px;max-width:360px;margin:10px auto">
      ${SUPREME_POWERS.map(p => {
        const ok = supremeReady(supremeCd[p.id], now, p.cd);
        return `<button class="alt" data-sup="${p.id}" ${ok ? '' : 'disabled'}>${p.icon} <b>${p.name}</b><br><small>${p.desc}</small></button>`;
      }).join('')}
    </div>
    <button class="alt" id="supclose">Fechar</button>`;
  for (const b of ov.querySelectorAll('[data-sup]')) b.onclick = () => {
    ov.hidden = true;
    const id = b.dataset.sup;
    if (id === 'domain') castDomainExpansion();
    else if (id === 'blades') castThousandBlades();
    else if (id === 'asteroid') castStarAsteroid();
  };
  ov.querySelector('#supclose').onclick = () => { ov.hidden = true; };
}

// ---------- #3 Fusão Elemental Física no Cenário ----------
export function checkElementalFusions(elem, pos) {
  if (!pos) return;
  // 1) Fogo + Tornado → Tornado de Fogo!
  if (elem === 'fire') {
    for (const t of tornados) {
      const f = detectFusion('fire', 'tornado', distXZ(pos, t.pos), 22);
      if (f && !t.flaming) {
        t.flaming = true; t.life += 2.5;
        fire(t.pos, 70, 5, 16, 3.5, 1.3);
        withKind('fire', () => hurtArea(t.pos, f.radius, f.dmg * mods.dmg, 20, true));
        banner(`${f.icon} Fusão Elemental: ${f.name}!`, 2.5);
        sound.boom?.(t.pos);
      }
    }
    // 4) Fogo + Pilar/Terra perto → Mini-Vulcão!
    if (quakes.length > 0) {
      const f = detectFusion('earth', 'fire', 5, 20);
      if (f) {
        fire(pos, 60, 4, 14, 3, 1.2);
        applyBlast(pos, 26, 22, 0.9);
        banner(`${f.icon} Fusão Elemental: ${f.name}!`, 2.2);
      }
    }
  }
  // 2) Gelo + Singularidade → Nova Criogênica!
  if (elem === 'ice') {
    for (const h of live.holes) {
      const f = detectFusion('ice', 'hole', distXZ(pos, h.p), 24);
      if (f && !h.cryo) {
        h.cryo = true;
        withKind('ice', () => hurtArea(h.p, f.radius, f.dmg * mods.dmg, 18, true));
        shockRing(V(h.p.x, groundY(h.p.x, h.p.z), h.p.z), [1.2, 3.4, 5.2], 2, 26, 0.7, 0.4);
        banner(`${f.icon} Fusão Elemental: ${f.name}!`, 2.5);
        sound.freeze?.(h.p);
      }
    }
  }
  // 3) Raio + Água do Lago → Água Eletrificada!
  if (elem === 'bolt' && (flagAt(pos.x, pos.z) & F_WATER)) {
    const f = detectFusion('bolt', 'water', 0, 20);
    if (f) {
      withKind('bolt', () => hurtArea(pos, f.radius, f.dmg * mods.dmg, 12, true));
      shockRing(V(pos.x, WATER + 0.2, pos.z), [1.5, 3.2, 5.8], 2, 30, 0.75, 0.4);
      banner(`${f.icon} Fusão Elemental: ${f.name}!`, 2.5);
    }
  }
}

// ---------- #4 Torre do Mago Evoluível na Vila ----------
let towerGroup = null, towerRing = null, towerBuiltLv = -1;
function rebuildWizardTower() {
  const lv = meta.towerLv || 0;
  if (towerBuiltLv === lv && towerGroup) return;
  towerBuiltLv = lv;
  if (towerGroup) { scene.remove(towerGroup); towerGroup = null; towerRing = null; }
  const g = new THREE.Group();
  const y = groundY(TOWER_SPOT.x, TOWER_SPOT.z);
  const stoneMat = M.stone || new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 });
  const roofMat = M.slate || new THREE.MeshStandardMaterial({ color: '#3b2a6e', roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.8, roughness: 0.25 });

  // fundação (sempre visível para o jogador saber onde fica sua Torre)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 1.2, 10), stoneMat);
  base.position.y = 0.6; base.castShadow = base.receiveShadow = true; g.add(base);

  if (lv >= 1) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 7.5, 10), stoneMat);
    body.position.y = 4.6; body.castShadow = body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 4.2, 10), roofMat);
    roof.position.y = 10.4; roof.castShadow = true; g.add(roof);
  }
  if (lv >= 2) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 9.5, 10), stoneMat);
    upper.position.y = 13.0; upper.castShadow = true; g.add(upper);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5.2, 10), roofMat);
    roof2.position.y = 20.2; roof2.castShadow = true; g.add(roof2);
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 3.6, 5.2) }));
    cry.position.y = 24.5; g.add(cry);
  }
  if (lv >= 3) {
    towerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.22, 8, 40).rotateX(Math.PI / 2 - 0.22),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.2, 0.8), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    towerRing.position.y = 24.5; g.add(towerRing);
    // 3 pedestais de troféu na frente da Cidadela
    for (let i = -1; i <= 1; i++) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.4, 8), goldMat);
      ped.position.set(i * 2.4, 0.7, 5.8); g.add(ped);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: new THREE.Color(i < 0 ? 4 : 1.5, i === 0 ? 3.5 : 1.5, i > 0 ? 5 : 1) }));
      orb.position.set(i * 2.4, 1.85, 5.8); g.add(orb);
    }
  }
  g.position.set(TOWER_SPOT.x, y, TOWER_SPOT.z);
  scene.add(g);
  towerGroup = g;
}

export function openWizardTowerModal() {
  let ov = document.getElementById('towov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'towov'; ov.className = 'overlay'; document.body.appendChild(ov); }
  const lv = meta.towerLv || 0;
  const next = TOWER_LEVELS[lv];
  ov.hidden = false;
  ov.innerHTML = `<div style="max-width:400px;margin:0 auto">
    <h2>🏰 Minha Torre Arcana (Nv ${lv}/3)</h2>
    <p class="small">Sua torre na colina da Vila dá bônus permanentes e exibe seus troféus. 💎 ${meta.crystals}</p>
    <div style="display:flex;flex-direction:column;gap:6px;margin:10px 0;text-align:left">
      ${TOWER_LEVELS.map(t => `<div style="padding:8px;border-radius:8px;background:#0f172acc;border:1px solid ${lv >= t.lv ? '#4ade80' : '#334155'}">
        <b>${lv >= t.lv ? '✅' : '🔒'} Nv ${t.lv} · ${t.name}</b><br><small>${t.desc}</small>
      </div>`).join('')}
    </div>
    <div class="row" style="gap:8px;justify-content:center">
      ${next ? `<button id="towup" ${canUpgradeTower(lv, meta.crystals) ? '' : 'disabled'}>⬆️ Evoluir (${next.cost} 💎)</button>` : '<button disabled>🏆 Torre no Máximo!</button>'}
      <button class="alt" id="towclose">Fechar</button>
    </div>
  </div>`;
  const up = ov.querySelector('#towup');
  if (up) up.onclick = () => {
    if (!canUpgradeTower(meta.towerLv || 0, meta.crystals)) return;
    meta.crystals -= next.cost;
    meta.towerLv = (meta.towerLv || 0) + 1;
    saveMeta(); updateCrystals(); rebuildWizardTower();
    sound.win?.();
    banner(`🏰 Torre evoluída para Nv ${meta.towerLv}: ${next.name}!`, 3.5);
    openWizardTowerModal();
  };
  ov.querySelector('#towclose').onclick = () => { ov.hidden = true; };
}

// ---------- #5 Modo Foto Cinematográfico (Congela Cena + Órbita Livre + Filtros + PNG) ----------
export const photoMode35 = { on: false, yaw: 0, pitch: 0.25, dist: 14, filterIdx: 0, target: new THREE.Vector3(), savedPos: new THREE.Vector3(), savedQuat: new THREE.Quaternion(), dragging: false, lx: 0, ly: 0 };
let photoBar = null;

function ensurePhotoBar() {
  if (photoBar || typeof document === 'undefined') return;
  photoBar = document.createElement('div');
  photoBar.id = 'photobar35';
  photoBar.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);display:none;gap:8px;z-index:60;background:#0b1020dd;padding:8px 14px;border-radius:999px;border:1px solid #ffffff33';
  photoBar.innerHTML = '<button class="alt" id="ph35shot">📸 Salvar Foto PNG</button><button class="alt" id="ph35flt">🎨 Filtro: Natural</button><button class="alt" id="ph35exit">❌ Sair</button>';
  document.body.appendChild(photoBar);
  photoBar.querySelector('#ph35shot').onclick = () => {
    const cv = document.getElementById('world');
    if (!cv) return;
    const a = document.createElement('a');
    a.download = 'reino-arcano-foto.png';
    a.href = cv.toDataURL('image/png');
    a.click();
    banner('📸 Foto cinematográfica salva!', 2);
  };
  photoBar.querySelector('#ph35flt').onclick = () => {
    photoMode35.filterIdx = (photoMode35.filterIdx + 1) % PHOTO_FILTERS.length;
    const f = PHOTO_FILTERS[photoMode35.filterIdx];
    photoBar.querySelector('#ph35flt').textContent = `🎨 Filtro: ${f.name}`;
    if (grade?.uniforms) {
      grade.uniforms.contrast.value = f.contrast;
      grade.uniforms.saturation.value = f.sat;
      grade.uniforms.tint.value.set(...f.tint);
    }
  };
  photoBar.querySelector('#ph35exit').onclick = () => togglePhotoMode35();
  addEventListener('pointerdown', e => { if (!photoMode35.on || e.target.closest('#photobar35')) return; photoMode35.dragging = true; photoMode35.lx = e.clientX; photoMode35.ly = e.clientY; });
  addEventListener('pointermove', e => {
    if (!photoMode35.on || !photoMode35.dragging) return;
    photoMode35.yaw -= (e.clientX - photoMode35.lx) * 0.008;
    photoMode35.pitch = Math.max(-0.2, Math.min(1.2, photoMode35.pitch + (e.clientY - photoMode35.ly) * 0.006));
    photoMode35.lx = e.clientX; photoMode35.ly = e.clientY;
    const p = photoCamPos(photoMode35.target.x, photoMode35.target.y, photoMode35.target.z, photoMode35.yaw, photoMode35.pitch, photoMode35.dist);
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(photoMode35.target);
  });
  addEventListener('pointerup', () => { photoMode35.dragging = false; });
}

export function togglePhotoMode35() {
  ensurePhotoBar();
  photoMode35.on = !photoMode35.on;
  S.paused = photoMode35.on;
  const hw = document.getElementById('hudwrap');
  const qb = document.getElementById('quickbar');
  if (photoMode35.on) {
    photoMode35.savedPos.copy(camera.position);
    photoMode35.savedQuat.copy(camera.quaternion);
    photoMode35.target.set(player.x, groundY(player.x, player.z) + player.jump + 2, player.z);
    photoMode35.yaw = player.yaw; photoMode35.pitch = 0.28; photoMode35.dist = 14;
    if (hw) hw.style.display = 'none';
    if (qb) qb.style.display = 'none';
    if (photoBar) photoBar.style.display = 'flex';
  } else {
    camera.position.copy(photoMode35.savedPos);
    camera.quaternion.copy(photoMode35.savedQuat);
    if (hw) hw.style.display = '';
    if (qb) qb.style.display = '';
    if (photoBar) photoBar.style.display = 'none';
  }
}

export function applyGrand35Bonuses() {
  const tb = towerBonuses(meta.towerLv || 0);
  mods.manaRegen *= tb.manaMul;
  mods.dmg *= tb.dmgMul;
  if (tb.hpAdd) { stats.maxHp += tb.hpAdd; stats.hp = stats.maxHp; }
  const eb = endingBonuses(meta.ending);
  if (eb) {
    mods.dmg *= eb.dmgMul;
    mods.manaRegen *= eb.manaMul;
    mods.armor = (mods.armor || 1) * eb.armorMul;
  }
}

export function updateGrand35(dt) {
  if (!islandBuilt && S.playing && !S.dungeon) buildSkyIsland();
  if (S.playing && !S.dungeon) rebuildWizardTower();

  // #1 Ilha Flutuante: animar Pedra das Marés, pedras satélites e portal do lago
  if (tideStone) {
    tideStone.rotation.y += dt * 0.6;
    tideStone.position.y = 8.5 + Math.sin(performance.now() * 0.002) * 0.7;
    if (tideRing) tideRing.rotation.z -= dt * 0.9;
    for (const r of satRocks) {
      r.userData.a += dt * 0.18;
      r.position.set(Math.cos(r.userData.a) * r.userData.r, r.userData.y0 + Math.sin(r.userData.a * 2) * 1.4, Math.sin(r.userData.a) * r.userData.r);
      r.rotation.y += dt * 0.4;
    }
    if (skyPortalRing) skyPortalRing.rotation.z += dt * 1.4;
    // Chegar perto da Pedra das Marés lá em cima abre a Escolha da Centelha
    if (S.playing && !S.paused && !online.on && skyIslandReached(player.x, player.z)) {
      if (!endingModalShown) { endingModalShown = true; openSparkEndingModal(); }
    } else {
      endingModalShown = false;
    }
  }

  // #2 Expansão de Domínio ativa (cúpula cósmica visível, céu escuro, estrelas subindo, inimigos lentos)
  if (domainState.t > 0) {
    domainState.t = Math.max(0, domainState.t - dt);
    stats.mp = 100;
    if (domainState.group) {
      domainState.group.rotation.y += dt * 0.28;
      if (domainState.rings[0]) domainState.rings[0].rotation.z += dt * 1.1;
      if (domainState.rings[1]) domainState.rings[1].rotation.z -= dt * 0.8;
      if (domainState.rings[2]) domainState.rings[2].rotation.z += dt * 1.6;
      if (domainState.dome) domainState.dome.material.opacity = Math.min(0.42, domainState.t * 0.25);
      if (domainState.t <= 0) domainState.group.visible = false;
    }
    if (Math.random() < dt * 24) {
      const a = Math.random() * 6.28, r = Math.random() * 36;
      glow.add(domainState.center.x + Math.cos(a) * r, domainState.center.y + rand(0.5, 16), domainState.center.z + Math.sin(a) * r,
        rv(0.6), rand(2.5, 6), rv(0.6), rand(0.25, 0.55), 1.2, 0.1, [4.5, 3.4, 1.0], [1.8, 1.0, 4.5], 1, 0.2, 0);
    }
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, domainState.center) < 40) e.stun = Math.max(e.stun || 0, 0.15);
    }
  }

  // #2b Asteroide das Estrelas (queda colossal + impacto apocalíptico; sobe de volta se Rewind estiver ativo!)
  const disposeAst = a => {
    scene.remove(a.rock, a.warn);
    a.rock.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    a.warn.geometry?.dispose?.(); a.warn.material?.dispose?.();
  };
  for (const a of starAsteroids) {
    if (rewindState.active) {
      a.t -= dt * 2.5;
      if (a.t <= 0) { disposeAst(a); a.done = true; continue; }
    } else {
      a.t += dt;
    }
    const u = Math.min(1, Math.max(0, a.t / a.dur));
    a.rock.position.lerpVectors(a.start, a.target, u * u);
    a.rock.rotation.x += dt * 2.2; a.rock.rotation.y += dt * 1.8;
    a.warn.scale.setScalar(Math.max(0.15, 1 - u * 0.75));
    a.warn.rotation.z += dt * 3;
    fire(a.rock.position, 6, 4, 10, 4.5, 1.1);
    if (u >= 1 && !rewindState.active) {
      a.done = true;
      disposeAst(a);
      holdPerfAdapt(5000);
      const p = a.target, dm = domainBlastMul();
      carve([{ x: p.x, z: p.z, r: 30 * dm, depth: Math.min(7.5, 5.5 * dm), burn: 1 }]);
      mark(p, 28 * dm, 40); igniteArea(p, 38 * dm, 24);
      const hits = near(p.x, p.z, 95 * dm).filter(t => !t.dead).map(t => ({ t, d: distXZ(t.pos, p) - effR(t) })).sort((x, y) => x.d - y.d);
      let shN = 0, tpN = 0;
      for (const { t, d } of hits) {
        if (d < 42 * dm && shN < 18) { shN++; shatter(t, p, 1.9, Math.random() < .5); }
        else if (d < 92 * dm && t.kind === 'tree' && tpN < 22) { tpN++; topple(t, p, 24); }
      }
      withKind('fire', () => hurtArea(p, 56 * dm, 65 * mods.dmg, 48, true));
      applyBlast(p, 115 * dm, 70, 1.0);
      detonateBarrelsNear(p, 45 * dm);
      registerSmokingCrater(p.x, p.z, 30 * dm, 28);
      pulseHeatWave(p, 0.55, 1.5);
      triggerFovPunch(12, 1.0);
      inkFrame(.09, '#120400', '#fff7d6');
      shockRing(p, [6, 5.5, 3], 4, 120, 1.3, 0.55);
      shockRing(p, [5.5, 2.2, 0.5], 3, 85, 1.0, 0.45);
      beam(p, [6, 4.5, 1.8], 240, 14, 1.5);
      fire(p, 180, 10, 22, 5, 1.6);
      sound.boom?.(p); S.shake = 5.5; S.screenFlash = 1.0;
      bigHit(p.clone().add(V(0, .3, 0)), 1.9, { ground: true, size: 58, colors: ['#1a0800', '#fff3c4'], runeColor: [4, 2.8, 1], sound: false });
    }
  }
  prune(starAsteroids, a => !a.done);

  // #3 Tornado de Fogo ativo solta chamas contínuas
  for (const t of tornados) {
    if (t.flaming && Math.random() < dt * 12) fire(t.pos.clone().add(V(rv(3), rand(1, 14), rv(3))), 2, 1.5, 4, 2, 0.7);
  }

  // #4 Anel rúnico da Cidadela Nv 3 girando
  if (towerRing) towerRing.rotation.z += dt * 0.8;
}

export function resetGrand35() {
  for (const a of starAsteroids) {
    scene.remove(a.rock); scene.remove(a.warn);
    a.rock?.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    a.warn?.geometry?.dispose?.(); a.warn?.material?.dispose?.();
  }
  starAsteroids.length = 0;
  if (photoBar) photoBar.hidden = true;
}
