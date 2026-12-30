// v71 no online: conjuntos, estábulo, conquistas, Abismo e acontecimentos do mapa. Tudo aqui só mostra e pede; quem decide é o servidor.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { closePanel, feed, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { tr } from '../ui/i18n.js';
import { sound } from '../core/audio.js';
import { toast } from '../meta/achievements.js';
import { banner, popNumber } from '../ui/hud.js';
import { V } from '../core/util.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { dust, glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { shockRing } from '../fx/spellfx.js';
import { RUN } from '../world/ride_calc.js';
import { onlineGoal } from '../meta/quest_path_calc.js';
import { setStar, starOn } from './tracker.js';
// @imports-end
const act = (what, ...a) => online.act('Act', what, a.map(String)); let abyss = null, blessEl = null, blessSig = '', riftG = null, riftKey = '', glowT = 0; const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const row = (title, sub, ...bs) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', title)); if (sub) t.append(mkEl('small', '', sub)); r.append(t, ...bs); return r; };

// ---------- conjuntos ----------
export const setOf = id => (online.cat?.sets || []).find(s => s.items.includes(id));
export function setLine(id) { const s = setOf(id); if (!s) return null; const worn = Object.values(online.me?.eq || {}).map(e => e[1]), n = s.items.filter(i => worn.includes(i)).length; return mkEl('small', 'on-set' + (n > 1 ? ' on' : ''), `${s.icon} ${tr(s.name)} · ${n}/${s.items.length}`); }
export function drawSets(b) {
  const worn = Object.values(online.me.eq).map(e => e[1]), mine = (online.cat.sets || []).map(s => ({ s, n: s.items.filter(i => worn.includes(i)).length })).filter(q => q.n > 0).sort((x, y) => y.n - x.n); if (!mine.length) return;
  b.append(mkEl('h4', '', 'Conjuntos')); for (const { s, n } of mine) { const box = mkEl('div', 'on-setbox' + (n > 1 ? ' on' : '')); box.append(mkEl('b', '', `${s.icon} ${tr(s.name)} · ${n}/${s.items.length}`), mkEl('small', '', s.items.map(i => `${worn.includes(i) ? '✔' : '○'} ${tr(online.cat.items[i].name)}`).join('   '))); for (const [k, text] of s.tiers) box.append(mkEl('small', n >= k ? 'ok' : '', `${n >= k ? '✅' : '🔒'} ${k} ${tr('peças')}: ${tr(text)}`)); b.append(box); }
}

// ---------- estábulo ----------
const mountOf = id => (online.cat?.mounts || []).find(m => m.id === id), kmh = m => Math.round(m.speed * RUN * 3.6), ridesNow = () => Object.entries(online.me?.rides || {}).map(([id, at]) => ({ m: mountOf(id), step: at[0], n: at[1] })).filter(r => r.m?.quest?.steps[r.step]);
export const rideSpeed = () => mountOf(online.me?.ride)?.speed || 1.7;
let chased = ''; // qual das missões aceitas a estrela segue
const chase = () => { const l = ridesNow(); return l.find(r => r.m.id === chased) || l[0]; };
export function rideLine() { const r = chase(); if (!r) return ''; const [text, count] = r.m.quest.steps[r.step]; return `${r.m.icon} ${tr(text)}${count > 1 ? `: ${r.n} / ${count}` : ''}`; }
export function rideGoal() {
  const r = chase(); if (!r) return null; const [text, count, goal] = r.m.quest.steps[r.step], q = r.m.quest, say = `${r.m.icon} ${tr(text)}`; if (r.step === q.steps.length - 1) return { x: q.x, z: q.z, text: say }; if (goal === 'hunt') return online.hunt ? { x: online.hunt.x, z: online.hunt.z, text: say } : null; if (goal === 'abyss') return null;
  const g = onlineGoal({ id: '', mob: goal, n: r.n, count }, online.cat, { me: player, lv: 999, titan: online.titan, free: i => !(online.nd || []).includes(i), minute: new Date().getUTCMinutes(), bossUp: () => true }); return g ? { ...g, text: say } : null;
}
export function openStable() {
  if (!online.me) return; openPanel('🐎 Estábulo', b => {
    const me = online.me, own = me.mounts || [], all = online.cat.mounts || [], live = ridesNow(); b.append(mkEl('p', 'on-sum', 'A montaria só anda fora da masmorra. Se você apanhar muito montado, cai dela. Para comprar ou aceitar missão, venha à praça de Valdória.'));
    const ride = mkBtn(!own.length ? 'Compre sua primeira montaria' : me.mount ? '🐎 Desmontar' : `🐎 ${tr('Montar')}`, () => { act('mount', me.mount ? 0 : 1); closePanel(); }, 'on-main'); ride.disabled = !own.length || me.lv < online.cat.mountLv; b.append(ride);
    const info = m => `${kmh(m)} km/h${m.grip > 1 ? ` · ${tr('difícil de derrubar')} ×${m.grip}` : ''} · ${tr(m.text)}`, use = m => { const on = me.ride === m.id, x = mkBtn(on ? '✔ Em uso' : 'Usar', () => act('stable', 'use', m.id)); x.disabled = on; return x; };
    b.append(mkEl('h4', '', 'À venda na vila')); for (const m of all.filter(q => !q.quest)) { let x; if (own.includes(m.id)) x = use(m); else { x = mkBtn(me.lv < m.lv ? `Nv ${m.lv}` : `${m.price} 🪙`, () => act('stable', 'buy', m.id)); x.disabled = me.lv < m.lv || me.gold < m.price; } b.append(row(`${m.icon} ${tr(m.name)}`, info(m), x)); }
    b.append(mkEl('h4', '', 'Lendárias: só por missão')); for (const m of all.filter(q => q.quest)) {
      if (own.includes(m.id)) { b.append(row(`${m.icon} ${tr(m.name)}`, info(m), use(m))); continue; } const r = live.find(q => q.m.id === m.id); let x;
      if (r) { const on = starOn('ride') && chase()?.m.id === m.id; x = mkBtn(on ? '⭐ Seguindo' : '☆ Seguir', () => { chased = m.id; setStar('ride'); redrawPanel(); }, on ? 'on-star' : ''); } else { x = mkBtn(me.lv < m.lv ? `Nv ${m.lv}` : 'Aceitar', () => act('stable', 'quest', m.id)); x.disabled = me.lv < m.lv; }
      const e = row(`${m.icon} ${tr(m.name)}`, info(m), x), box = mkEl('div', 'on-setbox' + (r ? ' on' : '')); e.classList.add('on-wide'); box.append(mkEl('small', '', m.quest.intro)); m.quest.steps.forEach(([text, count], i) => { const ok = r && i < r.step, now = r && i === r.step; box.append(mkEl('small', ok ? 'ok' : '', `${ok ? '✅' : now ? '▶' : '○'} ${tr(text)}${now && count > 1 ? ` · ${r.n} / ${count}` : ''}`)); }); b.append(e, box);
    }
  });
}
export function onTame(what, id, step) {
  const m = mountOf(id); if (!m) return; const s = m.quest?.steps[step];
  if (what === 'start') { chased = id; setStar('ride'); sound.perk(); banner(`${m.icon} ${tr(m.name)}: ${tr('missão aceita')}`, 2.6); }
  else if (what === 'step' && s) { sound.perk(); toast(`${m.icon} ${tr(m.name)}`, `${tr('Próxima etapa')}: ${tr(s[0])}`); feed(`${m.icon} ${tr(s[0])}`); }
  else if (what === 'wake') { sound.warCry(); S.shake = Math.max(S.shake, 1); banner(`${m.icon} ${tr('A fera acordou. Dome-a na luta!')}`, 3.2); }
  else if (what === 'got') { sound.win(); toast(`${m.icon} ${tr(m.name)}`, tr(m.quest?.end || 'É sua. Toque em 🐎 para montar.')); banner(`${m.icon} ${tr('Nova montaria')}: ${tr(m.name)}`, 3.6); }
}

// ---------- conquistas ----------
export function onAch(ids, gold) { const list = ids.map(id => online.cat.achs?.find(a => a.id === id)).filter(Boolean); if (!list.length) return; sound.win(); toast(list.length > 1 ? `🏅 ${list.length} ${tr('conquistas')}` : `🏅 ${tr(list[0].name)}`, `${list.length > 1 ? list.slice(0, 3).map(a => tr(a.name)).join(', ') + (list.length > 3 ? '…' : '') : tr(list[0].text)} · +${gold} 🪙`); for (const a of list.slice(0, 5)) feed(`🏅 ${tr(a.name)}`); }
export function openAchs() {
  if (!online.me) return; openPanel('🏅 Conquistas', b => {
    const me = online.me, all = online.cat.achs || [], done = me.ach || []; b.append(mkEl('p', 'on-sum', `${done.length} de ${all.length} completas. O ouro chega na hora em que você completa.`));
    for (const g of [...new Set(all.map(a => a.group))]) { b.append(mkEl('h4', '', g)); for (const a of all.filter(x => x.group === g)) { const n = me.achn?.[all.indexOf(a)] || 0, ok = done.includes(a.id), r = row(`${ok ? '✅' : a.icon} ${tr(a.name)}`, `${tr(a.text)} · +${a.gold} 🪙`), bar = mkEl('div', 'on-facbar'), f = mkEl('span'); f.style.width = Math.min(100, n / a.goal * 100) + '%'; bar.append(f); r.firstChild.append(bar, mkEl('small', '', ok ? tr('Completa') : `${n} / ${a.goal}`)); r.classList.add('on-ach', ok ? 'ok' : 'todo'); b.append(r); } }
  });
}

// ---------- Abismo ----------
export function onAbyss(what, a, b, c, d) {
  if (what === 'top') { abyss = { rows: a, king: b, days: c, baton: d || null }; redrawPanel(); return; }
  if (what === 'floor') { banner(b ? `🕳️ ${tr('Andar')} ${a} · ${tr('algo grande se move')}` : `🕳️ ${tr('Andar')} ${a}`, 2.2); (b ? sound.warCry : sound.abyss)(); }
  else if (what === 'clear') { sound.perk(); feed(`🕳️ ${tr('Andar vencido')}: ${a}`); }
  else if (what === 'end') { banner(a > 0 ? `⌛ ${tr('O tempo acabou. Andares vencidos')}: ${a}` : '⌛ O tempo acabou', 5); sound.crumble(); }
}
export function openAbyss() {
  if (!online.me) return; act('abyss', 'top'); openPanel('🕳️ Abismo', b => {
    const me = online.me, x = mkBtn(me.lv < online.cat.abyssLv ? `Nv ${online.cat.abyssLv}` : 'Descer', () => { act('crypt', 'enter', 'abismo'); closePanel(); }, 'on-main'); x.disabled = me.lv < online.cat.abyssLv || !!me.inst;
    b.append(mkEl('p', 'on-sum', 'Uma cripta sem fundo. Cada andar vencido soma tempo; cada queda tira 20 segundos. A cada dois andares você escolhe uma bênção, e a cada cinco há um chefe.'), mkEl('p', '', `${tr('Seu andar mais fundo')}: ${me.abyss || 0}`), x);
    if (abyss?.baton) { const r = mkBtn(`🏁 ${tr('Continuar de onde')} ${abyss.baton[0]} ${tr('parou')} · ${tr('Andar')} ${abyss.baton[1]}`, () => { act('crypt', 'enter', 'abismo:r'); closePanel(); }); r.disabled = x.disabled; b.append(r, mkEl('p', 'on-empty', 'Revezamento: você continua do andar do seu amigo e deixa o seu bastão para ele. Dá o ouro e os itens, mas não entra no placar.')); }
    b.append(mkEl('h4', '', 'Placar da semana'), mkEl('p', 'on-empty', `Os três primeiros ganham 3000, 2000 e 1000 de ouro. Faltam ${abyss?.days ?? 7} dia(s).`)); if (abyss?.king) b.append(mkEl('p', 'on-sum', `👑 ${tr('Rei do Abismo')}: ${abyss.king}`));
    if (abyss && !abyss.rows.length) b.append(mkEl('p', 'on-empty', 'Ninguém desceu nesta semana. O primeiro lugar está vazio.')); (abyss?.rows || []).forEach(([name, cls, floor, secs, team, mine], i) => { const r = row(`${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} ${({ mage: '🧙', warrior: '⚔️', archer: '🏹', dark_mage: '☠️' })[cls] || ''} ${name}`, `${tr('Andar')} ${floor} · ${clock(secs)} · ${team > 1 ? `${tr('grupo de')} ${team}` : tr('sozinho')}`); if (mine) r.classList.add('on-mine'); b.append(r); });
  });
}
function blessing() { // três bênçãos; o jogo não para enquanto você escolhe
  const o = online.me?.offer || [], sig = online.me?.place === 'abismo' ? o.join() : ''; if (sig === blessSig) return; blessSig = sig; blessEl?.remove(); blessEl = null; if (!sig) return;
  blessEl = mkEl('div', 'on-bless'); blessEl.append(mkEl('b', '', 'Escolha uma bênção')); const r = mkEl('div'); for (const id of o) { const d = online.cat.blessings.find(q => q.id === id), n = online.me.bless?.[id] || 0, x = mkBtn('', () => { act('abyss', 'bless', id); blessEl?.remove(); blessEl = null; sound.perk(); }); x.append(mkEl('i', '', d.icon), mkEl('b', '', tr(d.name) + (n ? ` ×${n + 1}` : '')), mkEl('small', '', tr(d.text))); r.append(x); } blessEl.append(r); document.body.append(blessEl);
}
export const abyssLine = r => `🕳️ ${tr('Andar')} ${r.floor} · ${r.total - r.n} ${tr('restantes')} · ⏳ ${clock(r.left)}`;

// ---------- acontecimentos do mapa ----------
export const RIFT = { fenda: { icon: '🌀', name: 'Fenda', start: '🌀 Uma fenda se abriu! Siga o sinal no mapa.', win: '🌀 A fenda se fechou! Quem lutou foi recompensado.', gone: '🌀 A fenda se fechou sozinha.', col: '#8a35e0' }, estrela: { icon: '🌠', name: 'Estrela caída', start: '🌠 Uma estrela caiu! Recolha os pedaços antes que esfriem.', win: '🌠 Todos os pedaços foram recolhidos!', gone: '🌠 A estrela esfriou.', col: '#7dd3fc' }, ladrao: { icon: '💰', name: 'Saqueador Real', start: '💰 O Saqueador Real foi visto com o cofre nas costas. Alcance-o!', win: '💰 O Saqueador caiu e o ouro foi dividido!', gone: '💰 O Saqueador escapou com o cofre.', col: '#facc15' } };
export function onRift(what, a, b) { if (what === 'bit') { popNumber(V(player.x, groundY(player.x, player.z) + 2.6, player.z), `✦ ${a}/${b}`, '#bae6fd'); sound.pickup(); return; } if (what === 'wave') { banner(`🌀 ${tr('Onda')} ${a} / 3`, 2); sound.warCry(); return; } const d = RIFT[a]; if (!d) return; banner(d[what], 4); (what === 'win' ? sound.win : what === 'start' ? sound.collapse : sound.crumble)(); }
export const riftSpot = () => { const r = online.on && !online.me?.inst && online.rift; return r && RIFT[r.k] ? { x: r.x, z: r.z, icon: RIFT[r.k].icon, cls: 'pal' } : null; };
export function riftLine() { const r = online.rift, d = RIFT[r?.k]; if (!d) return ''; return `${d.icon} ${tr(d.name)} · ${r.k === 'fenda' ? `${r.wave ? `${tr('Onda')} ${r.wave}/3 · ${r.left}` : tr('chegue perto')}` : r.k === 'estrela' ? `${r.total - r.left}/${r.total}` : `${r.hp}%`} · ${Math.round(Math.hypot(r.x - player.x, r.z - player.z))} m · ${clock(r.t)}`; }
function dropRift() { if (!riftG) return; scene.remove(riftG); riftG.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); riftG = null; riftKey = ''; }
function drawRift(dt) {
  const r = online.on && !online.me?.inst && online.rift, d = r && RIFT[r.k]; if (!d || Math.hypot(r.x - player.x, r.z - player.z) > 170) { dropRift(); return; } const t = performance.now() / 1000, key = r.k + (r.k === 'estrela' ? r.bits.length : '');
  if (key !== riftKey) { dropRift(); riftKey = key; riftG = new THREE.Group(); scene.add(riftG);
    if (r.k === 'estrela') for (const [x, z] of r.bits) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.5).scale(.7, 1.5, .7), new THREE.MeshBasicMaterial({ color: new THREE.Color(.9, 2.1, 3) })); m.position.set(x, groundY(x, z) + 1, z); riftG.add(m); }
    if (r.k === 'fenda') { const m = new THREE.Mesh(new THREE.RingGeometry(1, 3.8, 36, 1).scale(.62, 1.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .45, 2.8), transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false })); m.position.set(r.x, groundY(r.x, r.z) + 6.4, r.z); riftG.add(m); } }
  if (r.k === 'fenda') { const m = riftG.children[0]; m.rotation.y = Math.atan2(player.x - r.x, player.z - r.z); m.rotation.z = Math.sin(t * .8) * .12; m.scale.setScalar(1 + Math.sin(t * 3) * .05); } else riftG.children.forEach((m, i) => { m.rotation.y = t * 1.6 + i; m.position.y = groundY(m.position.x, m.position.z) + 1 + Math.sin(t * 2 + i) * .18; });
  if ((glowT -= dt) > 0) return; glowT = .07; const c = r.k === 'fenda' ? [2.4, .7, 4] : r.k === 'estrela' ? [1, 2.6, 4] : [4, 2.8, .5], e = c.map(v => v * .25), y = groundY(r.x, r.z); for (let i = 0; i < 2; i++) glow.add(r.x + rv(1), y + rand(.3, r.k === 'ladrao' ? 2 : 6), r.z + rv(1), rv(.3), rand(2, 6), rv(.3), rand(.7, 1.6), .7, .1, c, e, 1, 0, 0);
}
export function tickDeeds(dt) { blessing(); drawRift(dt); }
export function chargeFx(p) { dust(p, 16, 4, 4); shockRing(p, [4, 2.6, .8], 1, 9, .5, .3); sound.groundSlam(p); }
