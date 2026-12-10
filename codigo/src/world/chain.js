// Missões encadeadas com escolhas e NPCs novos (item 6).
// @imports-begin
import * as THREE from 'three';
import { meta, saveMeta } from '../meta/talents.js';
import { flagAt } from './terrain.js';
import { F_BUILD, F_WATER } from './mapdata.js';
import { buildWizard } from '../net/coop.js';
import { groundY } from './buildings.js';
import { scene } from '../core/engine.js';
import { REGIONS, region } from './regions.js';
import { S, player } from '../state.js';
import { banner } from '../ui/hud.js';
import { addRep } from '../meta/rep.js';
import { SLOT, rollItem } from '../meta/gear.js';
import { toast } from '../meta/achievements.js';
// @imports-end
//
// Dois personagens novos na vila, com o mesmo boneco de mago do jogo em cores próprias:
//   🧓 Velho Ozan (sábio, túnica cinza)      🛡️ Capitã Lira (guarda, túnica vermelha)
// A história "O Cristal Roubado" anda em PASSOS (meta.chain.step). Cada passo diz com quem falar ou o que
// fazer; o Diário (.) mostra o passo atual e a bússola aponta para ele. No passo da ESCOLHA, você decide
// para quem entregar o cristal — e isso muda a recompensa, a reputação e o segundo capítulo.
//
// Para conversar: chegue perto (3,5 m) — aparece uma caixa de diálogo embaixo com os botões.

const NPCS = {
  ozan: { name: '🧓 Velho Ozan', x: 14, z: 18, robe: '#6b7280', hat: '#374151' },
  lira: { name: '🛡️ Capitã Lira', x: -16, z: 30, robe: '#991b1b', hat: '#7f1d1d' },
};
// cada passo: type 'talk' = falar com "who" e apertar o botão; type 'kills' = derrotar n inimigos na região e
// depois voltar a "who" (que dá a fala de conclusão, com escolha ou recompensa)
const STEPS = [
  { type: 'talk', who: 'ozan', text: 'Aprendiz! O Cristal da Vila sumiu esta noite. A Capitã Lira viu rastros. Fale com ela.', btn: 'Vou falar com ela' },
  { type: 'talk', who: 'lira', text: 'Os rastros vão para a Floresta Antiga. Derrote 10 inimigos lá e traga o que encontrar.', btn: 'Partiu floresta' },
  { type: 'kills', who: 'lira', region: 'forest', n: 10, done: 'Você achou o cristal! Mas os druidas dizem que ele pertence à Floresta. Para quem vai entregar?',
    choices: [{ id: 'vila', btn: '🏘️ Devolver ao Ozan (Vila)' }, { id: 'forest', btn: '🌲 Entregar aos druidas (Floresta)' }] },
  { type: 'talk', who: 'ozan', text: c => c === 'vila' ? 'O cristal voltou! Mas ele mostra uma sombra no Pântano... Derrote 8 inimigos lá.' : 'Os druidas agradecem. Mas o ladrão fugiu para o Pântano. Derrote 8 inimigos lá.', btn: 'Vou ao pântano' },
  { type: 'kills', who: 'lira', region: 'swamp', n: 8, done: 'A sombra sumiu. A vila está segura graças a você. Tome sua recompensa!', btn: 'Receber recompensa', reward: true },
];
meta.chain ??= { step: 0, k: 0, choice: null };
const C = { built: false, npcs: {}, box: null, near: null };

function build() {
  C.built = true;
  for (const [id, n] of Object.entries(NPCS)) {
    // procura um ponto livre perto do lugar planejado (a vila é gerada: pode ter casa ou rua ali)
    for (let k = 0; k < 60; k++) { const a = k * 2.4, r = k * .6, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; if (!(flagAt(x, z) & (F_BUILD | F_WATER))) { n.x = x; n.z = z; break; } }
    const w = buildWizard(); w.position.set(n.x, groundY(n.x, n.z), n.z); w.rotation.y = Math.atan2(-n.x, -n.z); scene.add(w);
    try { w.userData.robe.color.set(n.robe); w.userData.hat.color.set(n.hat); } catch { /* ok */ }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(), depthWrite: false, fog: false })); s.scale.setScalar(.8); s.position.y = 3.1; s.renderOrder = 6; w.add(s);
    C.npcs[id] = { w, s };
  }
}
let MT = null;
function markTex() {
  if (MT) return MT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.font = 'bold 50px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText('★', 32, 34); g.fillStyle = '#c084fc'; g.fillText('★', 32, 34);
  return MT = new THREE.CanvasTexture(c);
}
const cur = () => STEPS[meta.chain.step] || null;
const txt = t => typeof t === 'function' ? t(meta.chain.choice) : t;
const regionName = id => REGIONS.find(r => r.id === id)?.name || id;
// para o Diário e a bússola
export function chainObjective() {
  const st = cur(); if (!st || !S.playing || S.mode !== 'free') return null;
  if (st.type === 'kills' && meta.chain.k < st.n) { const R = REGIONS.find(r => r.id === st.region); return { id: 'chain', icon: '★', cat: 'História da vila', name: `O Cristal Roubado: derrote ${st.n} em ${R.name} (${meta.chain.k}/${st.n})`, x: R.x, z: R.z }; }
  const n = NPCS[st.who];
  return { id: 'chain', icon: '★', cat: 'História da vila', name: `O Cristal Roubado: fale com ${n.name}`, x: n.x, z: n.z };
}
// chamado quando um inimigo morre (enemies.js)
export function chainKill() {
  const st = cur(); if (!st || st.type !== 'kills' || region.cur?.id !== st.region || meta.chain.k >= st.n) return;
  meta.chain.k++; saveMeta();
  if (meta.chain.k >= st.n) banner(`★ O Cristal Roubado: pronto! Volte e fale com ${NPCS[st.who].name}`, 3.5);
}
function advance() { meta.chain.step++; meta.chain.k = 0; saveMeta(); }
function reward() {
  addRep(meta.chain.choice === 'vila' ? 'vila' : 'forest', 120); addRep('swamp', 60); meta.crystals += 40;
  if (meta.inv.length < 24) { const it = rollItem(null, 2); meta.inv.push(it); toast(`${SLOT[it.slot]} ${it.name}`, 'Épico · O Cristal Roubado'); }
  saveMeta(); banner('★ História concluída! +40 💎 · item épico · reputação', 4);
}
// o que o NPC "id" tem para dizer agora (ou null)
function lineFor(id) {
  const st = cur(); if (!st || st.who !== id) return null;
  if (st.type === 'talk') return { text: txt(st.text), btns: [{ go: 'next', label: st.btn }] };
  if (meta.chain.k < st.n) return { text: `Ainda faltam ${st.n - meta.chain.k} na ${regionName(st.region)}. Estou contando com você!`, btns: [], waiting: true };
  return { text: st.done, btns: st.choices ? st.choices.map(c => ({ go: 'choice', id: c.id, label: c.btn })) : [{ go: st.reward ? 'reward' : 'next', label: st.btn }] };
}
function showBox(id) {
  const L = lineFor(id); if (!L) { hideBox(); return; }
  const key = id + meta.chain.step + ':' + meta.chain.k; if (C.box && C.near === key && !C.box.hidden) return; C.near = key;
  if (!C.box) { C.box = document.createElement('div'); C.box.id = 'chainbox'; document.body.appendChild(C.box);
    C.box.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:47;width:min(520px,92vw);padding:12px 14px;border-radius:14px;background:#140e2bf0;border:1px solid #c084fc;color:#fff;font:14px system-ui'; }
  C.box.innerHTML = `<b>${NPCS[id].name}</b><p style="margin:6px 0 8px">${L.text}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${L.btns.map((b, i) => `<button data-i="${i}">${b.label}</button>`).join('')}</div>`;
  C.box.hidden = false;
  for (const el of C.box.querySelectorAll('[data-i]')) el.onclick = () => {
    const b = L.btns[+el.dataset.i];
    if (b.go === 'choice') { meta.chain.choice = b.id; banner(`★ Escolha feita: ${b.label}`, 2.5); }
    if (b.go === 'reward') reward();
    advance(); C.near = null; showBox(id); // mostra a próxima fala do mesmo NPC, se houver
  };
}
function hideBox() { if (C.box) C.box.hidden = true; C.near = null; }
export function updateChain() {
  if (!S.playing || S.mode !== 'free' || S.dungeon) { hideBox(); return; }
  if (!C.built) build();
  for (const [id, n] of Object.entries(C.npcs)) { const L = lineFor(id); n.s.visible = !!L && !L.waiting; }
  let near = null;
  for (const id of Object.keys(NPCS)) if (Math.hypot(player.x - NPCS[id].x, player.z - NPCS[id].z) < 3.5) near = id;
  if (near) showBox(near); else if (C.box && !C.box.hidden) hideBox();
}
