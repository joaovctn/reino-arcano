// Tela do Arsenal: os tipos de arma da sua classe, com a foto 3D de cada um, o que muda e em que nível abre.
// @imports-begin
import * as THREE from 'three';
import { online } from '../online/state.js';
import { meta } from '../meta/talents.js';
import { ARSENAL } from '../fx/arsenal.js';
import { POLE } from '../fx/polearms.js';
import { buildBow } from '../fx/armrig.js';
import { loadGlbAsset } from '../core/assets3d.js';
import { armBars, armOpen, armsOf } from '../meta/arms_calc.js';
import { closePanel, mkBtn, mkEl, openPanel, redrawPanel } from '../online/ui.js';
import { heroArm, pickArm } from '../magic/arm_combat.js';
import { lvl } from '../meta/progress.js';
import { tr } from './i18n.js';
// @imports-end
const pics = new Map(), AXIS = { weapon_sword: 'x' }; let busy = false;
const GLB = { sword_1h: ['weapon_sword'], dual_sword: ['weapon_sword', 'weapon_sword'], sword_shield: ['weapon_sword', 'weapon_shield'], staff: ['weapon_staff'], grimoire_orb: ['weapon_grimoire', 'weapon_orb'] };
const tierNow = () => { const w = online.on ? online.eq3d?.staff : meta.eq?.staff; return Math.min(4, w?.tier || 0); };
async function model(id, tier) { // o modelo inteiro numa caixa, em pé
  const g = new THREE.Group(); if (ARSENAL[id]) ARSENAL[id].forEach((a, i) => { const o = a.build(tier); if (i) { o.position.x = .12; o.rotation.z = -.5; } g.add(o); }); else if (POLE[id]) g.add(POLE[id].build(tier)); else if (id === 'bow') g.add(buildBow(tier));
  else for (const [i, n] of (GLB[id] || []).entries()) { const t = (await loadGlbAsset(n))?.template.clone(true); if (!t) continue; const q = new THREE.Group(); q.add(t); if (AXIS[n] === 'x') q.rotation.z = Math.PI / 2 + (i ? .7 : 0); if (i && n !== 'weapon_sword') { q.position.set(n === 'weapon_shield' ? .32 : 0, n === 'weapon_shield' ? .1 : .42, .16); } g.add(q); }
  return g;
}
async function shoot(list, tier, done) { // uma cozinha fotográfica só, usada e desmontada: abrir a tela não pode deixar um segundo contexto gráfico ligado
  if (busy) return; busy = true; let r = null; const cv = document.createElement('canvas'); try {
    r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); r.setSize(200, 200, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    const env = new THREE.Scene(), box = (c, k, x, y, z, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); }; env.background = new THREE.Color('#14161f'); box('#ffe6bd', 9, 4, 5, 4, [2, 2, 2]); box('#9fc0ff', 5, -5, 2, 3, [1, 5, 2]); box('#ffffff', 3, 0, 6, -2, [6, .4, 3]);
    const S3 = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .05, 30), sun = new THREE.DirectionalLight('#fff0d6', 2.6); sun.position.set(2, 4, 5); S3.add(sun, new THREE.HemisphereLight('#c8d8ff', '#2a2018', 1)); S3.environment = new THREE.PMREMGenerator(r).fromScene(env, .04).texture;
    for (const id of list) { const g = await model(id, tier), h = new THREE.Group(); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); g.position.sub(c); h.add(g); const long = s.y > Math.max(s.x, s.z) * 1.6; h.rotation.set(id === 'crossbow' ? .75 : .12, id === 'bow' || id === 'longbow' ? 1.25 : .45, long ? -.72 : 0); h.updateMatrixWorld(true); const R = new THREE.Box3().setFromObject(h).getSize(new THREE.Vector3()), d = Math.max(R.x, R.y) * .54 / Math.tan(.227) + R.z / 2; cam.position.set(0, 0, d); S3.add(h); r.render(S3, cam); pics.set(id + tier, cv.toDataURL('image/webp', .85)); S3.remove(h); done(); }
  } catch (e) { console.warn('[arsenal]', e); } finally { r?.dispose(); r?.forceContextLoss?.(); busy = false; }
}
const BARS = [['forca', 'Força do golpe'], ['rapidez', 'Rapidez'], ['alcance', 'Alcance'], ['alvos', 'Quantos acerta'], ['defesa', 'Defesa']];
export function openArsenal() {
  const cls = meta.heroClass || 'mage', tier = tierNow(), list = armsOf(cls); let alive = true;
  openPanel('⚔️ Arsenal', b => {
    const cur = heroArm().id, lv = online.on ? online.me?.lv || 1 : lvl.level || 1, grid = mkEl('div', 'ars-grid'); b.append(mkEl('p', 'on-empty', 'O tipo muda o jeito de lutar. A força continua vindo da arma vestida na mochila.'));
    for (const a of list) {
      const open = armOpen(cls, a.id, lv), on = a.id === cur, c = mkEl('div', `ars${on ? ' on' : ''}${open ? '' : ' shut'}`), pic = mkEl('div', 'ars-pic'), t = mkEl('div', 'ars-t'), src = pics.get(a.id + tier); if (src) { const i = mkEl('img'); i.src = src; i.alt = ''; pic.append(i); } else pic.append(mkEl('span', '', a.icon));
      const bars = mkEl('div', 'ars-bars'), v = armBars(cls, a.id); for (const [k, n] of BARS) { const r = mkEl('div', ''), w = mkEl('i'), f = mkEl('u'); f.style.width = Math.round(v[k] * 100) + '%'; w.append(f); r.append(mkEl('small', '', n), w); bars.append(r); }
      const go = mkBtn(on ? 'Em uso' : open ? 'Usar' : `🔒 ${tr('Nível')} ${a.lv}`, () => { if (pickArm(a.id)) closePanel(); }); go.disabled = on || !open; t.append(mkEl('b', '', a.label), mkEl('p', '', a.desc), bars, go); c.append(pic, t); grid.append(c);
    }
    b.append(grid);
  }, () => { alive = false; });
  const miss = list.map(a => a.id).filter(id => !pics.has(id + tier)); if (miss.length) shoot(miss, tier, () => { if (alive) redrawPanel(); });
}
