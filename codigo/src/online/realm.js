// Painéis do reino: grupo, técnicas, forja, mercado, clã, ranking, troca, cripta e contratos.
// @imports-begin
import { online, techRank } from './state.js';
import { closePanel, enchantDefs, feed, itemRow, mkBtn, mkEl, openOnlineQuest, openPanel, redrawPanel, withEnc } from './ui.js';
import { HERO_CLASSES } from '../meta/classes_calc.js';
import { skillName } from './world.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { mission } from '../meta/missions.js';
import { player } from '../state.js';
import { toast } from '../meta/achievements.js';
import { openSecrets } from '../world/secrets.js';
import { drawPlans, openTitles, travelButton } from './frost.js';
import { openBank, openFactions, openFinder } from './social2.js';
import { abyssLine, openAbyss, openAchs, openStable, riftLine } from './deeds.js';
import { startGuide } from './guide.js';
import { LEAGUES, SEASON, leagueOf, seasonLeft, worthNote } from './season_calc.js';
import { tr } from '../ui/i18n.js';
import { openSkills } from './skill_board.js';
import { openBeasts } from './bestiary.js';
import { ELEM } from './react.js';
import { openGems, openLooks } from './jewels.js';
import { bogButton, fateOf } from './swamp.js';
import { openRaid, openWeek, raidLine } from './raid.js';
import { openTalents, talentsLeft } from './talents.js';
import { openReborn } from './reborn.js';
import { openHome } from './home.js';
import { openBond } from './bond.js';
import { openVale } from './vale.js';
import { cartLine, cartSpot } from './field.js';
import { hallSection, openMarket, openWorkshop } from './trade.js';
import { openOnlineBag } from './bag.js';
import { askReady, readyMark, toggleMeter } from './fight_hud.js';
import { openRegions } from './regions.js';
import { onLetter, personRow } from './chat.js';
import { skyButton } from './sky_isles.js';
import { toggleBigMap } from '../ui/bigmap.js';
import { notesList } from './notes.js';
import { mstOn, mstPending } from './maestria_calc.js';
import { openMaestria } from './maestria.js';
import { forjaHead, giftMats, wearOn } from './forja.js';
import { openBalance, openSeason } from './pvp.js';
import { durOf, titanCoreLv } from './forja_calc.js';
// @imports-end
// Cada painel só desenha o que o servidor mandou e pede ações por act(); nenhum deles muda ouro ou item sozinho.
const act = (what, ...args) => online.act('Act', what, args.map(String)), item = id => online.cat.items[id], clsIcon = c => ({ mage: '🧙', warrior: '⚔️', archer: '🏹', dark_mage: '☠️' })[c] || '🧝';
let pals = [], useStone = false, whoRows = [], market = [], clan = null, ranks = null, trade = null, seen = '', cardT = 0;
const input = (type, ph, max) => { const i = mkEl('input', 'on-input'); i.type = type; i.placeholder = ph; i.maxLength = max || 24; if (type === 'number') { i.min = 0; i.inputMode = 'numeric'; } i.onkeydown = e => e.stopPropagation(); return i; };
const line = (title, sub, ...bs) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', title)); if (sub) t.append(mkEl('small', '', sub)); r.append(t, ...bs); return r; };

// tudo que o reino oferece: [rótulo, abrir]. O ⚜️ e o menu ☰ (ui/game_menu.js) desenham a mesma lista
export function realmActions() {
  const me = online.me, out = []; if (!me) return out; const add = (t, f) => out.push([t, f]);
  add('🎒 Mochila', openOnlineBag); add('🌳 Habilidades', () => openSkills()); add(`🌟 Talentos${talentsLeft(me) ? ` (${talentsLeft(me)})` : ''}`, openTalents); if (mstOn(online.cat)) { const n = mstPending(me, online.cat); add(`⚜️ Maestria${n ? ` (${n})` : ''}`, openMaestria); } add(`✦ Renascer${me.reborn ? ` (${me.reborn})` : ''}`, openReborn); add('👥 Grupo', openParty); add(`🔎 Procurar grupo${me.seek ? ' ⏳' : ''}`, openFinder); add('⚔️ Facções', () => openFactions()); add('📦 Baú', openBank); add('💌 Amigos', openFriends); add('⚒️ Forja', openOnlineForge); add('💥 Combos', openCombos); add('📖 Bestiário', openBeasts); if (me.reg) add('🧭 Regiões', () => openRegions()); add('💎 Gemas', openGems); add('👗 Aparência', openLooks); add('🛠️ Oficina', openWorkshop); add('🏷️ Mercado', openMarket); add('🏰 Clã', openClan); add('🏟️ Arena', openArena); add('🏆 Ranking', openRanks); add('📜 Missões', openOnlineQuest); add('🗝️ Segredos', () => { closePanel(); openSecrets(); }); add('🎖️ Títulos', openTitles); add('🏅 Conquistas', openAchs); add('🐎 Estábulo', openStable); add('🕳️ Abismo', openAbyss); add('👹 Raide', openRaid); add('⏱️ Desafio da Semana', openWeek); add('🧭 Guia', () => { startGuide(); closePanel(); }); 
  add('🔥 Acender fogueira', () => { act('camp', 'light'); closePanel(); }); add('📜 Recados no mundo', openNotes); add('🏠 Minha casa', openHome); add('🎓 Mestre e aprendiz', openBond); add('🔥 Vale das Três Chamas', openVale); add(me.place === 'arena' || me.place === 'vale' ? '🏳️ Desistir da luta' : me.place === 'casa' ? '🚪 Sair de casa' : me.inst ? '🚪 Sair da masmorra' : '🕯️ Masmorras', () => { if (me.inst) { act({ arena: 'arena', vale: 'vale', casa: 'home' }[me.place] || 'crypt', 'leave'); closePanel(); } else openCrypt(); });
  return out;
}
export function openRealmMenu() {
  if (!online.me) return; openPanel('⚜️ Reino', b => { const g = mkEl('div', 'on-grid'); for (const [t, f] of realmActions()) g.append(mkBtn(t, f)); const tv = travelButton(); if (tv) g.append(tv); b.append(g); });
}

// ---------- viajar: tudo que sai da praça num lugar só ----------
export function openOnlineTravel() {
  if (!online.me) return; openPanel('🌀 Viajar', b => {
    const g = mkEl('div', 'on-grid'); for (const x of [travelButton(), bogButton(), skyButton()]) if (x) g.append(x); b.append(el0('Saia e volte pela praça de Valdória. O resto do reino se alcança a pé ou montado.'), g, mkBtn('🕯️ Masmorras', () => openCrypt()), mkBtn('🗺️ Mapa grande', () => { closePanel(); toggleBigMap(); }));
  });
}

// ---------- técnicas e caminhos ----------
const el0 = t => mkEl('p', 'on-sum', t);

// ---------- forja ----------
export function openOnlineForge() {
  if (!online.me) return; openPanel('⚒️ Forja', b => {
    if (forjaHead(b)) return; /* v169: conserto e receitas de topo (forja.js); na aba das receitas o resto não é desenhado */
    const me = online.me, all = [...Object.values(me.eq), ...me.bag]; b.append(el0(`🪙 ${me.gold} · Cada nível soma 8% aos atributos. Se falhar, você perde só o ouro.`), el0(`✨ ${me.mats.essencia || 0} de essência. Ela vem de reciclar itens e das caçadas, e serve para encantar.`)); const gems = me.mats.pedra || 0; if (!gems) useStone = false; const sw = mkBtn(`${useStone ? '✅' : '⬜'} Usar pedra de forja (+20%) · 🔶 ${gems}`, () => { useStone = !useStone; redrawPanel(); }); sw.disabled = !gems; b.append(sw); if (!all.length) b.append(mkEl('p', 'on-empty', 'Você ainda não tem equipamento.'));
    for (const [uid, id, plus, enc] of all) { const i = item(id), base = online.cat.forge[plus], odds = base === undefined ? base : Math.min(1, base + (useStone ? .2 : 0)), cost = Math.ceil((30 + Math.floor(i.price / 6)) * (plus + 1) * (online.city?.[1] === 'a' ? .8 : 1) * (fateOf() === 'b' ? .8 : 1)), x = mkBtn(odds === undefined ? 'Máximo' : `+${plus + 1} · ${Math.round(odds * 100)}% · ${cost} 🪙`, () => act('forge', uid, useStone && base < 1 ? 1 : 0)); x.disabled = odds === undefined || me.gold < cost; const r = withEnc(itemRow(i, plus), enc), w = mkEl('div', 'on-forge'), room = i.rar >= 4 ? 3 : i.rar >= 2 ? 2 : 1, has = enc?.length || 0, ess = 3 + i.rar * 2 + has * 2, eg = 60 * (i.rar + 1), poor = (me.mats.essencia || 0) < ess || me.gold < eg; w.append(x);
      if (has < room) { const n = mkBtn(`✨ Encantar · ${ess} ✨ ${eg} 🪙`, () => act('enchant', uid, -1)); n.disabled = poor; w.append(n); } else enc.forEach((e, at) => { const n = mkBtn(`Refazer ${enchantDefs()[e.split(':')[0]]?.icon || ''} · ${ess} ✨ ${eg} 🪙`, () => act('enchant', uid, at)); n.disabled = poor; w.append(n); });
      if (me.bag.some(q => q[0] === uid && !q[6])) { const n = mkBtn(`♻️ Reciclar +${i.rar + 1 + Math.floor(plus / 2) + has} ✨`, () => { if (i.rar >= 3 && !n.dataset.sure) { n.dataset.sure = 1; n.textContent = 'Confirmar?'; return; } act('recycle', uid); }); w.append(n); }
      r.append(w); r.classList.add('on-wide'); b.append(r); }
  });
}

// ---------- livro de combos ----------
const CLS_NAME = { warrior: 'Guerreiro', archer: 'Arqueiro', mage: 'Mago', dark_mage: 'Necromante' }, FX_NAME = { chill: '❄️ gelo', poison: '☠️ veneno', curse: '🔮 maldição', burn: '🔥 fogo', root: '🌿 raízes', bleed: '🩸 sangramento' };
export function openCombos() {
  if (!online.me) return; openPanel('💥 Combos em grupo', b => {
    const done = online.me.combos || {}, list = online.cat.combos || [], me = online.me; b.append(el0(`${Object.keys(done).length} de ${list.length} descobertos. Um herói deixa o efeito, outro de classe diferente acerta uma técnica.`), el0('Três combos do seu grupo em 12 segundos soltam o golpe final, que fere todos em volta e cura o grupo.'));
    for (const c of [...list].sort((x, y) => (y.cls === me.cls) - (x.cls === me.cls))) { const n = done[c.id] || 0, r = line(n ? c.name : '???', `${FX_NAME[c.fx]} + ${clsIcon(c.cls)} ${CLS_NAME[c.cls]}${n ? ` · ${c.text} · feito ${n}×` : ' · descubra: +60 🪙'}`); r.classList.add('on-combo', n ? 'on' : 'off'); b.append(r); }
    const rs = online.cat.reactions || [], known = me.reacts || {}; b.append(mkEl('h4', '', `Reações · ${Object.keys(known).length} de ${rs.length}`), el0('Dois elementos diferentes no mesmo monstro reagem. Vale sozinho e em grupo. Na chuva todo monstro está molhado.'));
    for (const x of rs) { const n = known[x.id] || 0, pair = `${ELEM[x.a][0]} ${ELEM[x.a][1]} + ${ELEM[x.b][0]} ${ELEM[x.b][1]}`, r = line(n ? x.name : '???', n ? `${pair} · ${x.text} · feito ${n}×` : `${pair} · descubra: +30 🪙`); r.classList.add('on-combo', n ? 'on' : 'off'); b.append(r); }
  });
}

// ---------- grupo ----------
export function openParty() {
  if (!online.me) return; act('who'); openPanel('👥 Grupo', b => {
    const pt = online.party || []; b.append(el0('Até 8 heróis: masmorra leva 4 e a raide leva todos. Perto uns dos outros, todos ganham a recompensa inteira, com 10% a mais por amigo.')); if (pt.length) { b.append(mkEl('h4', '', 'Seu grupo')); for (const m of pt) b.append(line(`${m[8] ? '👑 ' : ''}${clsIcon(m[2])} ${m[1]}`, `Nível ${m[3]}`, ...(pt.some(x => x[8]) ? [] : [mkBtn('Remover', () => act('party', 'kick', m[0]))]))); const pr = mkEl('div', 'on-pots'); if (!pt.some(x => x[8])) pr.append(mkBtn('✋ Todos prontos?', askReady, 'on-main')); pr.append(mkBtn('📊 Dano do grupo', toggleMeter), mkBtn('Sair do grupo', () => act('party', 'leave'))); b.append(pr); }
    b.append(mkBtn('🔎 Procurar grupo', openFinder, 'on-main')); b.append(mkEl('h4', '', 'No reino agora')); const rest = whoRows.filter(w => !pt.some(m => m[0] === w[0])); if (!rest.length) b.append(mkEl('p', 'on-empty', 'Ninguém mais por aqui. Chame um amigo!'));
    for (const w of rest) { const bs = mkEl('div', 'on-two'); bs.append(mkBtn('👁️', () => act('inspect', w[0]))); const flag = mkBtn('🚩', () => { const o = flag.closest('.on-item'), q = o.nextElementSibling; if (q?.classList.contains('ch-who')) q.remove(); else o.after(personRow(w[0], w[1])); }); flag.title = 'Silenciar ou denunciar'; flag.setAttribute('aria-label', flag.title); bs.append(flag); const i = mkBtn(w[4] ? 'Em grupo' : 'Convidar', () => act('party', 'invite', w[0])); i.disabled = !!w[4]; if (!pals.some(f => f[2] === w[0])) bs.append(mkBtn('💌', () => act('friend', 'ask', w[0]))); bs.append(i, mkBtn('⚔️ Duelo', () => { act('arena', 'ask', w[0]); closePanel(); }), mkBtn('Trocar', () => { act('trade', 'ask', w[0]); closePanel(); })); if (clan?.owner && !w[5]) bs.append(mkBtn('Clã', () => act('clan', 'invite', w[0]))); b.append(line(`${w[5] ? `[${w[5]}] ` : ''}${clsIcon(w[2])} ${w[1]}`, `Nível ${w[3]}`, bs)); }
  });
}
export function onWho(rows) { whoRows = rows || []; redrawPanel(); }

// ---------- convites ----------
export function showInvite(kind, id, from, worth) {
  document.getElementById('oncard')?.remove(); const c = mkEl('div', 'on-card'); c.id = 'oncard'; const t = { party: 'convidou você para o grupo', trade: 'quer trocar com você', clan: 'chamou você para o clã', arena: 'desafiou você na arena', mestre: 'quer ser seu mestre', friend: 'quer ser seu amigo' }[kind]; if (!t) return;
  c.append(mkEl('b', '', String(from).slice(0, 60)), mkEl('span', '', t)); if (kind === 'arena') { const w = worthNote(worth); if (w) c.append(mkEl('small', `on-worth ${w.id}`, `⚖️ ${tr('Esta luta')} ${tr(w.text)}`)); } /* v172: o convite diz ANTES quanto a luta vale hoje */ const r = mkEl('div', 'on-two'); r.append(mkBtn('Aceitar', () => { act(kind === 'mestre' ? 'bond' : kind, 'accept', id); c.remove(); }, 'on-main'), mkBtn('Recusar', () => c.remove())); c.append(r); document.body.append(c); cardT = 20; sound.banner();
}

// ---------- troca: os dois veem as duas ofertas; mexeu, as confirmações caem ----------
export function onTrade(what, d) { if (what === 'show') { const first = !trade; trade = d; if (first) openTrade(); else redrawPanel(); return; } trade = null; closePanel(); banner(what === 'done' ? '🤝 Troca concluída' : 'Troca cancelada', 2.4); if (what === 'done') sound.perk(); }
function openTrade() {
  openPanel('🤝 Troca', b => {
    if (!trade) return; const me = online.me, mine = new Set(trade.mine.map(m => m[0])), gold = input('number', '0'); gold.value = trade.myGold || ''; const offer = () => act('trade', 'offer', Math.max(0, Math.floor(+gold.value || 0)), ...mine); gold.onchange = offer;
    b.append(mkEl('h4', '', `${trade.with} oferece ${trade.theirOk ? '✅' : ''}`), el0(`🪙 ${trade.theirGold}`)); for (const [, id, plus, enc, wear] of trade.theirs) b.append(wearOn(withEnc(itemRow(item(id), plus), enc), wear)); /* v172: a durabilidade do que o outro oferece */ b.append(mkEl('h4', '', `Você oferece ${trade.myOk ? '✅' : ''}`), gold);
    for (const [uid, id, plus, enc, , , lock] of me.bag) { if (lock) continue; const on = mine.has(uid); b.append(wearOn(withEnc(itemRow(item(id), plus, mkBtn(on ? '✔ Na oferta' : 'Colocar', () => { if (on) mine.delete(uid); else mine.add(uid); offer(); })), enc), durOf(me, uid))); }
    const r = mkEl('div', 'on-two'); const okb = mkBtn(trade.myOk ? 'Esperando…' : 'Confirmar', () => act('trade', 'ok'), 'on-main'); okb.disabled = trade.myOk; r.append(okb, mkBtn('Cancelar', () => act('trade', 'cancel'))); b.append(r);
  }, () => { if (trade) { trade = null; act('trade', 'cancel'); } });
}

// ---------- clã e ranking ----------
export function onClan(c) { clan = c; redrawPanel(); }
export function openClan() {
  if (!online.me) return; act('clan', 'info'); openPanel('🏰 Clã', b => {
    if (clan) { const h = mkEl('h4', '', `[${clan.tag}] ${clan.name}`); h.style.color = clan.color; b.append(h, el0(`🏆 ${clan.score} pontos · ${clan.members.length} membros`)); hallSection(b, clan); b.append(mkEl('h4', '', 'Membros')); for (const m of clan.members) b.append(line(m)); if (clan.owner) b.append(mkEl('p', 'on-empty', 'Convide pelo painel do Grupo.')); b.append(mkBtn('Sair do clã', () => { act('clan', 'leave'); setTimeout(() => act('clan', 'info'), 300); })); return; }
    const tag = input('text', 'Sigla (2 a 4)', 4), name = input('text', 'Nome do clã', 24), col = input('color', ''); col.value = '#c89b3c'; b.append(el0(`Fundar custa ${online.cat.clanPrice} 🪙. Chefes, cripta e invasões dão pontos ao clã.`), tag, name, el0('Cor do estandarte (toque para escolher):'), col, mkBtn('Fundar clã', () => { act('clan', 'create', tag.value, name.value, col.value); setTimeout(() => act('clan', 'info'), 400); }, 'on-main'));
  });
}
export function onRanks(p, c, a, pod) { ranks = { p, c, a: a || [], pod: pod || [] }; redrawPanel(); }
export function openRanks() { if (!online.me) return; act('rank'); openPanel('🏆 Ranking do reino', b => { if (!ranks) return; b.append(mkEl('h4', '', 'Heróis')); ranks.p.forEach((r, i) => b.append(line(`${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} ${clsIcon(r.cls)} ${r.name}${r.born ? ' ✦' + r.born : ''}`, `Nível ${r.lv} · ${r.bosses} chefes`))); b.append(mkEl('h4', '', '🏟️ Arena da temporada'), mkEl('p', 'on-empty', `A temporada acaba em ${seasonLeft(new Date(), online.cat.pvp || SEASON)} dia(s).`)); if (ranks.pod.length) b.append(el0(`👑 ${tr('Pódio da última temporada')}: ${ranks.pod.map(q => `${['🥇', '🥈', '🥉'][q[0] - 1]} ${q[1]}`).join('  ')}`)); if (!ranks.a.length) b.append(mkEl('p', 'on-empty', 'Ninguém lutou nesta temporada ainda.')); ranks.a.forEach((r, i) => b.append(line(`${['🥇', '🥈', '🥉'][i] || i + 1 + 'º'} ${clsIcon(r.cls)} ${r.name}`, `${leagueOf(r.elo, online.cat.pvp?.div || LEAGUES).icon} ${tr(leagueOf(r.elo, online.cat.pvp?.div || LEAGUES).name)} · ${r.elo} pontos · ${r.w} vitórias · ${r.l} derrotas`))); b.append(mkEl('h4', '', 'Clãs')); if (!ranks.c.length) b.append(mkEl('p', 'on-empty', 'Nenhum clã fundado ainda.')); ranks.c.forEach((r, i) => b.append(line(`${i + 1}º [${r.tag}] ${r.name}`, `${r.score} pontos · ${r.n} membros`))); }); }

// ---------- cripta e contratos ----------
const AFFIX = { veloz: 'veloz', vampira: 'vampiro', espinhosa: 'espinhoso', blindada: 'blindado' };
export function openCrypt(only = '') {
  if (!online.me) return; openPanel('🕯️ Masmorras', b => { if (online.party?.length && !online.party.some(x => x[8])) b.append(mkBtn('✋ Todos prontos?', askReady));
    const me = online.me, cat = online.cat, up = cat.heroUp || 0, go = (kind, lv, label, main) => { const x = mkBtn(me.lv < lv ? `Nv ${lv}` : label, () => { act('crypt', 'enter', kind); closePanel(); }, main); x.disabled = me.lv < lv || !!me.inst; return x; };
    const show = (id, name, lv, text) => { if (only && only !== id) return; const bs = mkEl('div', 'on-two'); bs.append(go(id, lv, 'Entrar', 'on-main')); if (up) bs.append(go(id + ':h', lv + up, (me.heroDone || []).includes(id) ? '💀 Heroico ✔' : '💀 Heroico', 'on-hero')); b.append(line(name, `Nível ${lv} · ${tr(text)}`, bs)); };
    show('cripta', '🕯️ Cripta dos Esquecidos', cat.cryptLv, 'três câmaras e o Guardião. Boa para começar.');
    show('fornalha', '🌋 Fornalha Profunda', cat.furnaceLv || 9, 'pede combinação: dois selos ao mesmo tempo, gêmeos que se levantam e um golpe para dividir.');
    if (cat.cathedralLv) show('catedral', '🔔 Catedral Submersa', cat.cathedralLv, 'acenda três círios no escuro e fique na luz quando o sino tocar.');
    if (cat.rootLv) show('raiz', '🐍 Raiz Afogada', cat.rootLv, 'corte as três cabeças da Hidra e queime os tocos: o que não queima, volta.');
    if (cat.throneLv && (!only || only === 'raiz')) b.append(line('👑 Sala do Trono', `Nível ${cat.throneLv} · ${tr('o Rei Sem Nome troca de golpe a cada vez e levanta a sombra de cada herói.')}`, go('trono', cat.throneLv, 'Entrar', 'on-main')));
    if (cat.carcassLv) show('carcaca', '🫀 Carcaça de Ysgarth', cat.carcassLv, 'dentro de uma serpe morta que ainda digere. Suba nos ossos quando o ácido vier e bata no Coração logo depois de cada batida.');
    if (!only && cat.raidLv) b.append(line('👹 Raide do Devorador', `Nível ${cat.raidLv} · ${tr('de 4 a 8 heróis, três fases e um papel para cada classe.')}`, mkBtn('Ver', openRaid)), line('⏱️ Desafio da Semana', `Nível ${cat.weeklyLv} · ${tr('contra o relógio, com duas regras que mudam toda semana.')}`, mkBtn('Ver', openWeek)));
    if (!only || only === 'abismo') b.append(line('🕳️ Abismo', `Nível ${cat.abyssLv || 10} · sem fundo, com placar da semana e bênçãos para escolher.`, mkBtn('Ver', openAbyss)));
    if (up && only !== 'abismo') b.append(el0(`💀 ${tr('Heroico')}: ${tr('inimigos muito mais fortes, todos com o traço da semana')} (${tr(AFFIX[me.affix] || '')}). ${tr('Paga o dobro de ouro, 5 de essência e, na primeira vitória do dia em cada masmorra, uma peça encantada.')}`));
    b.append(el0('Dá para entrar sozinho ou com o grupo, até 4 heróis, todos na praça. Quem abre é o líder, e os inimigos acompanham o nível do time.'), mkEl('p', 'on-empty', 'Se você cair, volta na entrada, e o chefe só recupera metade da vida que perdeu.'));
    if (only) b.append(mkBtn('Ver todas as masmorras', () => openCrypt())); else b.append(mkEl('p', 'on-empty', 'Prêmio garantido: ouro, experiência e um equipamento, com chance de peça lendária.'));
  });
}
export function openArena() {
  if (!online.me) return; act('who'); openPanel('🏟️ Arena', b => {
    const me = online.me, P = online.cat.pvp || SEASON, L = leagueOf(me.elo ?? 1000, P.div || LEAGUES); b.append(el0(`${L.icon} ${tr('Liga')} ${tr(L.name)}${L.next ? ` · ${tr('faltam')} ${L.next - (me.elo ?? 1000)} ${tr('para')} ${tr(L.up)}` : ''}`)); b.append(mkEl('p', 'on-empty', `A temporada acaba em ${seasonLeft(new Date(), P)} dia(s). O prêmio é o título da liga em que você terminar (só aparência). É preciso lutar ao menos ${P.min} vezes.`)); b.append(el0(`🏆 ${me.elo ?? 1000} pontos · ${me.arena?.[0] || 0} vitórias · ${me.arena?.[1] || 0} derrotas nesta temporada`), mkEl('p', 'on-pvpnote', `⚖️ Poder nivelado: na arena todos lutam no nível ${P.lv}, sem bônus de peça, encantamento, joia, talento ou maestria. Decidem a classe, a arma, os caminhos e variações escolhidos, e a mão.`), mkEl('p', 'on-empty', 'Melhor de três, com todas as técnicas da classe abertas (menos as supremas). Poções não funcionam, e rolar na hora certa evita o golpe.'), mkEl('p', 'on-empty', 'Técnica em que você ainda não escolheu caminho luta aqui com o caminho ◆ A.'));
    const two = mkEl('div', 'on-two on-pvpbtn'); two.append(mkBtn('🏆 Placar da temporada', openSeason), mkBtn('⚖️ Balanço da temporada', openBalance)); b.append(two);
    b.append(mkBtn(me.queued ? '⏳ Na fila · sair' : '⚔️ Entrar na fila', () => act('arena', 'queue'), 'on-main'), mkEl('p', 'on-empty', 'Sozinho ou com grupo de até 3. A fila junta times do mesmo tamanho.'), mkEl('h4', '', 'Desafiar alguém'));
    if (!whoRows.length) b.append(mkEl('p', 'on-empty', 'Ninguém mais por aqui. Chame um amigo!')); b.append(mkEl('p', 'on-empty', 'Contra o mesmo adversário as lutas do dia valem cada vez menos. Ao lado de cada nome está quanto a luta vale hoje.')); for (const w of whoRows) { const wn = worthNote(w[6]), l = line(`${clsIcon(w[2])} ${w[1]}`, `Nível ${w[3]}`, mkBtn('👁️', () => act('inspect', w[0])), mkBtn('Desafiar', () => { act('arena', 'ask', w[0]); closePanel(); })); if (wn) l.firstChild.append(mkEl('small', `on-worth ${wn.id}`, `⚖️ ${tr(wn.text)}`)); b.append(l); } // v172: quanto vale, antes de desafiar (Zone.WorthK)
  });
}
export function drawBounty(b) {
  const t = online.me.bounty, m = online.cat.mobs.find(x => x.id === t.mob); b.append(mkEl('h4', '', '🎯 Contrato de caça')); if (m) b.append(mkEl('p', '', `${m.name}: ${t.n} / ${t.count}`)); else b.append(mkEl('p', 'on-empty', t.left > 0 ? `Caça paga em ouro e experiência. Restam ${t.left} hoje.` : 'Sem contratos novos hoje. Volte amanhã.')); const x = mkBtn(m ? 'Receber pagamento' : 'Pegar contrato', () => act('bounty')); x.disabled = m ? t.n < t.count : t.left <= 0; b.append(x);
}

// ---------- quadro do grupo, da invasão e da cripta na tela ----------
export function tickRealm(dt) {
  if (cardT > 0 && (cardT -= dt) <= 0) document.getElementById('oncard')?.remove(); const box = document.getElementById('onparty'), evb = document.getElementById('onevent'); if (!box) return;
  const m = mission.marker, far = document.getElementById('onfar'); if (far) { const t = m ? `➤ ${Math.round(Math.hypot(m.x - player.x, m.z - player.z))} m` : ''; if (far.textContent !== t) far.textContent = t; }
  const ar = online.arena; if (ar) { const ev = `🏟️ Rodada ${ar.round} · Você ${ar.me} × ${ar.foe} Rival · ${ar.s === 1 ? ar.t + ' s' : ar.s === 0 ? 'começa em ' + ar.t : '…'}`; if (evb.textContent !== ev) { evb.textContent = ev; evb.hidden = false; } }
  document.body.classList.toggle('in-run', !!online.run); const v = online.inv, r = online.run, ct = !r && !v && cartSpot(), w = !r && !ct && online.titan, rf = !r && !ct && !w && !v && online.rift, h = !r && !ct && !w && !v && !rf && online.hunt, ev = online.me?.inst && !r ? '' : ct ? cartLine() : rf ? riftLine() : h ? `🐾 ${h.name} · Nv ${h.lv} · ${h.r ? 'procure na região' : h.hp + '%'} · ${Math.round(Math.hypot(h.x - player.x, h.z - player.z))} m` : w && !v ? `👹 Chefe mundial${w.lv ? ` Nv ${w.lv}` : ''} · ${w.hp}% · ${Math.round(Math.hypot(w.x - player.x, w.z - player.z))} m · ${w.t} min${w.lv && w.lv < titanCoreLv(online.cat) ? ` · ${tr('sem núcleo')}` : ''}` : v ? `🥁 Invasão · onda ${v.wave}/3 · portão ${v.gate}%${v.wait ? ` · em ${v.wait}s` : ` · ${v.left} inimigos`}` : r ? r.kind === 'abismo' ? r.done ? '⌛ Voltando à praça' : abyssLine(r) : (r.kind === 'raide' || r.kind === 'desafio') && !r.done ? raidLine(r) : r.done ? '🏆 Masmorra vencida' : `${r.hero ? '💀 ' : ''}${r.kind === 'fornalha' ? '🌋 Fornalha' : r.kind === 'catedral' ? '🔔 Catedral' : r.kind === 'raiz' ? '🐍 Raiz Afogada' : r.kind === 'carcaca' ? '🫀 Carcaça' : r.kind === 'trono' ? '👑 Trono' : '🕯️ Cripta'} · ${r.n}/${r.total} · ${Math.floor(r.t / 60)}:${String(r.t % 60).padStart(2, '0')}` : ''; if (!ar && evb.textContent !== ev) { evb.textContent = ev; evb.hidden = !ev; }
  const mb = document.getElementById('onmtbtn'); if (mb) mb.hidden = !online.party?.length; const sig = JSON.stringify(online.party) + (online.ready ? JSON.stringify([...online.ready]) : ''); if (sig === seen) return; if ((online.party || []).length !== box.childElementCount) redrawPanel(); seen = sig; box.classList.toggle('many', (online.party || []).length > 3); box.replaceChildren(); for (const p of online.party || []) { const d = mkEl('div', 'on-mate' + (p[7] ? '' : ' away')); const rm = readyMark(p[0]); d.append(mkEl('span', '', `${rm === 1 ? '✅ ' : rm === 0 ? '✋ ' : rm === -1 ? '⏳ ' : ''}${p[8] ? '👑' : ''}${clsIcon(p[2])} ${p[1]} ${p[3]}`)); const bar = mkEl('i'), fill = mkEl('i'); fill.style.width = p[4] * 100 + '%'; bar.append(fill); d.append(bar); box.append(d); }
}

// ---------- amigos ----------
const PLACE = { cripta: 'na Cripta', fornalha: 'na Fornalha', arena: 'na arena', vale: 'no Vale', casa: 'em casa', abismo: 'no Abismo', catedral: 'na Catedral', raiz: 'na Raiz Afogada', trono: 'na Sala do Trono', carcaca: 'na Carcaça', raide: 'na raide', desafio: 'no Desafio' };
export function onFriends(rows) { pals = rows || []; redrawPanel(); }
export function onTell(acc, name, text, mine) { onLetter(name, text, mine); feed(text, mine ? `💌 para ${name}` : `💌 ${name}`); if (!mine) { toast(`💌 ${name}`, text.slice(0, 90)); sound.banner(); } }
// ---------- recados fincados no mundo e presente pelo correio (só entre amigos) ----------
export function openNotes() {
  if (!online.me) return; openPanel('📜 Recados no mundo', b => {
    b.append(mkEl('p', 'on-empty', 'Finque um recado onde você está. Só você e seus amigos veem, e ele fica 14 dias. Cabem 5.'));
    const inp = input('text', 'Ex.: o baú está atrás desta pedra', 80), wrap = mkEl('div', 'on-tell'), send = () => { const t = inp.value.trim(); if (!t) return; act('note', 'put', t); closePanel(); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(); }; wrap.append(inp, mkBtn('Fincar aqui', send)); b.append(wrap);
    const all = notesList(); for (const n of all) { const d = Math.round(Math.hypot(n.x - player.x, n.z - player.z)), bs = []; if (n.mine) bs.push(mkBtn('Apagar', () => { act('note', 'del', n.id); closePanel(); })); b.append(line(`${n.mine ? '🟡' : '🔵'} ${n.mine ? 'Você' : n.name} · ${d} m`, `${n.text} · some em ${n.days} dia(s)`, ...bs)); }
  });
}
function openGift(acc, name) {
  const me = online.me; openPanel(`🎁 Enviar para ${name}`, b => {
    b.append(mkEl('p', 'on-empty', 'Vai pelo correio: chega mesmo com a pessoa fora do reino. Item com cadeado não vai.'));
    const g = input('number', 'Ouro', 9), wrap = mkEl('div', 'on-tell'); wrap.append(g, mkBtn('Enviar ouro', () => { const n = Math.floor(+g.value); if (n > 0) { act('gift', acc, 'gold:' + n); closePanel(); } })); b.append(wrap);
    if (!me.bag.length) b.append(mkEl('p', 'on-empty', 'Sua mochila está vazia.'));
    for (const row of me.bag) { const i = item(row[1]); if (!i) continue; const x = mkBtn(row[6] ? '🔒' : 'Enviar', () => { act('gift', acc, row[0]); closePanel(); }); x.disabled = !!row[6]; b.append(wearOn(line(`${i.icon} ${i.name}${row[2] ? ' +' + row[2] : ''}`, '', x), durOf(me, row[0]))); } // v172: quem envia vê o estado da peça; quem recebe lê no aviso do correio
    giftMats(b, what => { act('gift', acc, what); closePanel(); });
  });
}
export function openFriends() {
  if (!online.me) return; act('friend', 'list'); openPanel('💌 Amigos', b => {
    if (!pals.length) b.append(mkEl('p', 'on-empty', 'Sua lista está vazia. No painel do Grupo, toque em 💌 ao lado de quem está no reino.'));
    for (const [acc, name, id, cls, lv, place, busy] of pals) {
      const bs = mkEl('div', 'on-two'), inp = input('text', 'Escreva um recado…', 110), send = () => { const t = inp.value.trim(); if (!t) return; online.act('Chat', `/t ${acc} ${t}`); inp.value = ''; }; const wrap = mkEl('div', 'on-tell'); wrap.append(inp, mkBtn('Enviar', send)); inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(); };
      if (id) { const inv = mkBtn(busy ? 'Em grupo' : 'Chamar', () => act('party', 'invite', id)); inv.disabled = !!busy; bs.append(inv, mkBtn('⚔️ Duelo', () => { act('arena', 'ask', id); closePanel(); })); }
      bs.append(mkBtn('🎁', () => openGift(acc, name)));
      bs.append(mkBtn('🏠', () => { online.act('Act', 'home', ['enter', String(acc)]); closePanel(); })); const del = mkBtn('Remover', () => { if (del.dataset.sure) act('friend', 'remove', acc); else { del.dataset.sure = 1; del.textContent = 'Confirmar?'; } }); bs.append(del);
      b.append(line(`${id ? '🟢' : '⚪'} ${id ? clsIcon(cls) + ' ' : ''}${name}`, id ? `Nível ${lv} · ${PLACE[place] || 'no reino'}` : 'Fora do reino. O recado fica guardado.', bs), wrap);
    }
  });
}
