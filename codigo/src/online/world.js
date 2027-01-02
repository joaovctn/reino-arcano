// Mundo online: liga o jogo ao servidor (hub /hubs/world).
// @imports-begin
import * as THREE from 'three';
import { banner, popNumber } from '../ui/hud.js';
import { account } from '../meta/account.js';
import { drawGoal, enchantDefs, feed, feedXp, hideOnlineUi, redrawPanel, renderOnlineUi, setOnlineStatus, showOnlineDeath, tickOnlineUi } from './ui.js';
import { loadSignalR } from '../net/rtc.js';
import { API_URL } from '../config.js';
import { eqFor3d, mageSkill, online, pushSample, sample, techRank } from './state.js';
import { resetMobsMmo } from '../world/mobs_mmo.js';
import { clearEnemies, spawnEnemy } from '../enemies/enemies.js';
import { S, player, stats } from '../state.js';
import { camera, scene } from '../core/engine.js';
import { battle } from '../enemies/battle.js';
import { gearLook } from '../meta/gear.js';
import { sound } from '../core/audio.js';
import { dust, flashLight, glow, sparks } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { clearClassEntities, ghostShot, isShieldWallActive } from '../magic/class_skills.js';
import { groundY } from '../world/buildings.js';
import { toast } from '../meta/achievements.js';
import { arrowRain, crescent, decal, dome, freeShot, later, shotMesh } from '../fx/classfx.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { HERO_CLASSES, allSkills, heroAvatarAssetForClass } from '../meta/classes_calc.js';
import { createContactShadow } from '../world/contact_shadows.js';
import { attachGlbToGroup, syncHeroGlbWeapons } from '../core/assets3d.js';
import { toScreen } from '../aim.js';
import { mission } from '../meta/missions.js';
import { dismountMmoMount, mmoMount, newSteed, rideOnline } from '../world/mmo_mounts.js';
import { raidSys } from '../world/raid_systems.js';
import { impact } from '../fx/impact.js';
import { onClan, onFriends, onRanks, onTell, onTrade, onWho, showInvite } from './realm.js';
import { craftSpots, onCraft, onGather } from './craft.js';
import { JOBS, MECH_TEXT } from '../enemies/tactics_calc.js';
import { dressJob } from '../enemies/tactics.js';
import { clearMechFx, dangerRing, fillRing, shieldDome } from '../fx/mechfx.js';
import { onlineReport } from '../meta/fight_log.js';
import { showFightCard } from '../ui/fight_card.js';
import { parry, parryFx, parryWon, strikeCue } from '../magic/parry.js';
import { addMark } from '../ui/marks.js';
import { huntSeen, huntStart } from '../world/hunts.js';
import { enchantText } from '../meta/enchant_calc.js';
import { GESTURES } from '../ui/gestures.js';
import { secretFound } from '../world/secrets.js';
import { TRIALS } from '../meta/trials_calc.js';
import { tr } from '../ui/i18n.js';
import { onBank, onFac, onFacUp, onFinds, onFound } from './social2.js';
import { guideCast, guideKill, tickGuide } from './guide.js';
import { chargeFx, onAbyss, onAch, onRift, onTame, tickDeeds } from './deeds.js';
import { onlineGoal } from '../meta/quest_path_calc.js';
import { bossSwing, dropBossShow, tickBossShow } from './boss_show.js';
import { onTale, taleGoal } from './tales.js';
import { lensGuard, mobLunge, stepGait, wrap } from '../fx/gait_calc.js';
import { castGesture, strikeTime } from '../fx/strikes.js';
import { poiseBreak, poiseTick } from './poise.js';
import { levelCard, qolEvent, qolStart } from './qol.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { AIMED, aimedSpot, remoteForm, updateGhosts } from '../magic/mage_forms.js';
import { onReact, onSky, onTrain, tickTrain } from './react.js';
import { onBeast } from './bestiary.js';
import { lookOf, onGem } from './jewels.js';
import { isSupreme } from '../magic/supreme.js';
import { onFate, onHydra, onKing } from './swamp.js';
import { onRaid, onWeek, tickRaid } from './raid.js';
import { classShow, isShown } from '../magic/class_show.js';
import { onGulp } from './sky_isles.js';
import { SKY_GATE, inSky } from '../world/sky_isles_calc.js';
import { onPyre, onSpec, onStubborn, tickSpecs } from './spec_fx.js';
import { legendShow } from '../magic/legend_show.js';
import { strikeShow } from '../magic/weapon_show.js';
import { finisher } from './finisher.js';
import { onPet, tickCompanions } from './companions.js';
import { onDawn, onGrudge, onNight, tickWild } from './wild.js';
import { onSoar, soarFell, tickOtherSoar } from './soar.js';
import { onPuzzle, tickRuins } from './ruins.js';
import { onGrown, onRealm, tickAlley } from './alley.js';
import { onCarcass } from './carcass.js';
import { onReborn, tickReborn } from './reborn.js';
import { onVale, tickValeHud } from './vale.js';
import { onHome, tickHomeDoor } from './home.js';
import { onBond, onBonds } from './bond.js';
import { placeGoal } from './inside.js';
import { warnArea, warnShot, warnSwing } from '../ui/danger.js';
import { deathBurst, startFall, tickFall } from '../fx/deathfall.js';
import { burstOut } from '../magic/hold_cast.js';
import { onInspect, onKit } from './kits.js';
import { onBoom, onCart, onPlunge, onRide, smashAhead, tickField } from './field.js';
import { onAuc, onElixir, onHall, onJob, onMarket, onSales } from './trade.js';
import { lootFound, retake } from './bag.js';
import { castMech, castSlam, dropFightHud, onEffects, onMeter, onReady, tickFightHud } from './fight_hud.js';
import { starGoal } from './tracker.js';
import { dropRegions, onPlace, onRegionDone, tickRegions } from './regions.js';
import { moonlit, tickMoon } from '../fx/night_rim.js';
import { onChat, onMuted, phrase } from './chat.js';
import { dressBody, tickBossWear } from '../enemies/mob_looks.js';
import { armById, armsOf } from '../meta/arms_calc.js';
import { armSpin, remoteArm } from '../magic/arm_combat.js';
import { followRide, riderLean } from '../world/ride_calc.js';
import { seatRider } from '../world/steed.js';
import { chargeShow } from '../magic/charge_show.js';
import { clearLift, liftEvent, liftNear } from './lift.js';
import { clearElo, eloEvent, eloFrame } from './elo.js';
import { clearSigns, signEvent, signFrame } from './sign.js';
import { ARMY, dismissAll, dismissOf, raise, sacrifice } from '../magic/army.js';
import { clearNotes, notesFrame, onNotes } from './notes.js';
import { campFrame, clearCamps, onCamps } from './camp.js';
import { clearLooks, deathLook, looksFrame } from './looks.js';
import { chainCast, chainHintFrame, chainReset } from './chain_hint.js';
import { marksDrop, marksEvent, marksFrame, marksHit, marksHurt, marksOthers, marksReset } from './class_marks.js';
import { warmSup2 } from '../magic/supreme2.js';
import { isPrep, kinClear, kinOf, kinSet } from './kin_calc.js';
import { kinGone, onKin } from './kin.js';
import { noteHit } from '../ui/target.js';
import { mstMerge, mstModId, mstTune } from './maestria_calc.js';
import { mstEvent } from './maestria.js';
import { durEvent, repairEvent } from './forja.js';
import { questMats } from './forja_calc.js';
import { dropRisk, riskEvent, tickRisk } from './risk.js';
import { leveledNote, onPvp } from './pvp.js';
import { feelChain, feelFrame, feelGap, feelHit, feelKill, feelNow, feelRecoil, feelReset, feelWarm, hitNumber, traitShow } from './feel.js';
import { elemOfSkill, lifeMax, modTrait, pathTrait } from './feel_calc.js';
import { restLine } from './rest_calc.js';
// @imports-end
// QUEM MANDA EM QUÊ
//   servidor → monstros, vida, mana, dano, ouro, itens, nível, missão e onde cada um está;
//   navegador → desenha, toca os sons, move o SEU herói na hora (sem esperar a rede) e avisa o que você fez.
// O jogo diz "lancei o Corte Pesado" e "a lâmina passou por estes três". O servidor confere recarga, mana e
// distância e responde com o dano. Se o navegador mentir, o pedido simplesmente não vale.
const DELAY = 240; // ms no passado: com fotos a cada 200 ms, sempre há duas para desenhar no meio
let hub = null, sendT = 0, lastSent = null, hits = new Set(), hitT = 0, wantCls = '', leaving = false, autoCast = {}, basicStep = {};
let tries = 0, early = null; // fotos que chegam antes da resposta do Enter: guardar, senão a primeira (com o seu personagem) se perde
const mobs = new Map(), others = new Map(), corpses = [];
const fail = m => { banner(`🌐 ${m}`, 3.5); };

export async function startOnline(cls) {
  if (!account.token) { fail('Entre com sua conta para jogar no mundo online'); return false; }
  stopOnline(); leaving = false; wantCls = cls; setOnlineStatus('Conectando ao reino…'); return connect();
}
const BACK = [0, 700, 1300, 2000, 3000, 4000, 5000, 6000, 8000, 10000]; // o servidor guarda o lugar por 45 s: as tentativas cabem nesse tempo
async function connect(quiet = false) {
  try {
    await loadSignalR();
    const h = new window.signalR.HubConnectionBuilder().withUrl(API_URL + '/hubs/world', { withCredentials: false, accessTokenFactory: () => account.token || '' }).withAutomaticReconnect(BACK).configureLogging(window.signalR.LogLevel?.None ?? 6).build();
    h.keepAliveIntervalInMilliseconds = 10000;
    h.serverTimeoutInMilliseconds = 45000;
    h.on('s', d => { if (hub === h) snapshot(d); }); h.on('kicked', () => { if (hub !== h) return; leaving = true; endOnline('Sua sessão acabou aqui: a conta entrou em outro aparelho ou a senha mudou.'); });
    h.onreconnecting(() => { if (hub === h) lost(); });
    h.onreconnected(() => hub === h && enter(true).then(ok => { if (!ok && hub === h && !leaving) revive(); }).catch(() => { if (hub === h && !leaving) revive(); }));
    h.onclose(() => { if (hub === h && !leaving) endOnline('Você saiu do reino: a conexão caiu.'); });
    hub = h; await h.start(); return await enter(quiet);
  } catch (e) { hub = null; if (quiet) return false; setOnlineStatus(''); fail(/401|Unauthorized/.test(String(e?.message)) ? 'Sua sessão venceu. Entre de novo com sua conta.' : 'O servidor do reino não respondeu. Ele pode levar 1 minuto para acordar; tente de novo.'); return false; }
}
// A conexão caiu: o mundo fica congelado na tela e o seu lugar, guardado no servidor. Voltou, continua de onde estava.
function lost() { if (!online.lost) online.lost = performance.now(); setOnlineStatus('📶 Conexão caiu. Seu lugar está guardado, voltando…'); }
let lastSnap = 0, reviving = false;
// O celular às vezes troca de rede (ou volta do bolso) e a conexão velha fica muda por muito tempo sem avisar. Doze segundos sem foto do mundo: abre outra
async function revive() {
  if (reviving || leaving || !hub) return; reviving = true; const old = hub; hub = null; lost(); old.stop().catch(() => { /* já caiu */ });
  try { for (const wait of BACK) { await new Promise(f => setTimeout(f, wait)); if (leaving) return; if (await connect(true)) return; } endOnline('Não foi possível voltar ao reino.'); } finally { reviving = false; }
}
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (!document.hidden && online.on && hub && performance.now() - lastSnap > 4500) revive(); }); addEventListener('online', () => { if (online.on && hub && performance.now() - lastSnap > 2000) revive(); }); }
async function enter(quiet = false) {
  early = []; let r;
  try { r = await hub.invoke('Enter', wantCls); }
  catch (e) { early = null; throw e; }
  if (r?.error && /acordando|ocupado/i.test(r.error)) {
    early = null;
    if (quiet) return false;
    if (tries++ < 8) { setOnlineStatus('O reino está acordando…'); await new Promise(f => setTimeout(f, 2500)); return hub ? enter(false) : false; }
  }
  tries = 0;
  if (!r || r.error) { early = null; if (quiet && !/suspensa|apagada/i.test(r?.error || '')) return false; endOnline(r?.error || 'O servidor recusou a entrada.'); return false; }
  resetMobsMmo(); clearEnemies(); clearWorld();
  online.pid = r.id; online.cat = { nodes: [], mats: {}, recipes: [], cols: [], ...r.cat, /* o site sobe antes da API: por alguns minutos o cliente novo fala com o servidor antigo */ items: Object.fromEntries(r.cat.items.map(i => [i.id, i])), quests: Object.fromEntries(r.cat.quests.map(q => [q.id, q])) };
  Object.assign(player, { x: r.x, z: r.z, mx: 0, mz: 0, jump: 0, fly: 0 }); lastSent = null; online.dead = false; online.on = true; feelWarm(); setTimeout(() => { if (online.on && online.me?.cls === 'mage') warmSup2('singularity'); }, 6000); /* as outras classes aquecem pela barra de técnicas */ if (online.lost) { online.lost = 0; if (r.back) banner('📶 De volta ao mesmo lugar', 2.2); } else qolStart(); lastSnap = performance.now(); setOnlineStatus(''); const q = early; early = null; for (const d of q) snapshot(d); return true;
}
export function stopOnline() { leaving = true; online.lost = 0; const h = hub; hub = null; if (online.on || h) { online.on = false; online.me = null; online.eq3d = null; online.dead = false; clearWorld(); hideOnlineUi(); mission.marker = null; if (mmoMount.on) dismountMmoMount(); } if (h) Promise.race([h.state === 'Connected' ? h.invoke('Bye') : 0, new Promise(f => setTimeout(f, 800))]).catch(() => { /* API antiga: não conhece a despedida */ }).finally(() => h.stop().catch(() => { /* já caiu */ })); }
function endOnline(msg) { stopOnline(); setOnlineStatus(''); if (S.playing) onlineLobby?.(); fail(msg); }
let onlineLobby = null; export function onOnlineEnd(fn) { onlineLobby = fn; }
function clearWorld() { clearMechFx(); dropFightHud(); marksReset(); feelReset(); dismissAll(); chainReset(); clearNotes(); clearCamps(); clearSigns(); clearLooks(); clearElo(); clearLift(); dropRegions(); dropRisk(); dropBossShow(); for (const s of foeShots) freeShot(s.m); foeShots.length = 0; for (const e of mobs.values()) { e.guardDome?.end(false); e.guardDome = null; kinGone(e); e.alive = false; e.gone = true; e.g.__glbAnim?.dispose?.(); scene.remove(e.g); } mobs.clear(); for (const o of others.values()) dropOther(o); others.clear(); for (const c of corpses) { c.g.__glbAnim?.dispose?.(); scene.remove(c.g); } corpses.length = 0; hits.clear(); if (battle.boss?.online) battle.boss = null; }
const call = (m, ...a) => { if (hub?.state === 'Connected') hub.send(m, ...a).catch(() => { /* a próxima foto corrige */ }); };

// ---------- o que o combate avisa ----------
online.cast = id => { if (online.dead || !hub) return; smashAhead(); const c = online.me?.cls === 'mage' ? mageSkill(id) : id; guideCast(c === 'storm' || String(c).startsWith('basic_')); chainCast(online.me?.cls, c); autoCast[c] = performance.now(); myCast.id = c; myCast.at = autoCast[c]; { const t = modTrait(mstModId(online.me, online.cat, c)); if (t) traitShow(t, player.x, groundY(player.x, player.z), player.z, -Math.sin(player.yaw), -Math.cos(player.yaw)); } call('Cast', c, +player.yaw.toFixed(3)); };
online.hit = (e, kind) => {
  if (online.dead || !e.netId) return;
  if (online.me?.cls === 'mage') { const s = { bolt: 'storm', ice: 'ice' }[kind], now = performance.now(); if (s && now - (autoCast[s] || 0) > 330) online.cast(s); } // raio e nevasca são canais: cada pulso é um lançamento
  hits.add(e.netId); if (hitT <= 0) hitT = .05;
};
online.act = (m, ...a) => call(m, ...a);
// caminho e forma mestre desta técnica: mudam a recarga, o custo e o desenho também na tela, não só no servidor
function techOf(me, id) { const k = me?.path?.[id], p = k ? online.cat?.paths?.[id]?.find(x => x.key === k) : null; return mstMerge(p ? { ...p, master: (!!me.pvp || techRank(me.uses[id], online.cat.rankAt) >= (online.cat.masterRank || 99)) && !!online.cat.masters?.[id] } : null, mstTune(me, online.cat, id)); } // v168: a variação de maestria do tipo de arma na mão entra na mesma conta (recarga, custo, duração)
// v172: a conta é guardada por ficha: o servidor manda um "me" novo quando caminho, uso, arma ou maestria mudam, e só aí ela é refeita (eram 27 contas por quadro)
let techMe = null, techCat = null; const techMemo = new Map();
online.tech = id => { const me = online.me; if (me !== techMe || online.cat !== techCat) { techMe = me; techCat = online.cat; techMemo.clear(); } let t = techMemo.get(id); if (t === undefined) { t = techOf(me, id); techMemo.set(id, t); } return t; };
online.legend = id => { const me = online.me; if (!me || me.place === 'arena') return null; for (const l of online.cat?.legends || []) if (l.skill === id && l.cls === me.cls && Object.values(me.eq).some(e => e[1] === l.perk)) return l; return null; };
online.locked = id => { const me = online.me; if (me?.pvp || me?.place === 'arena' || me?.place === 'vale') return 0; /* no duelo as duas classes têm o kit inteiro */ const lv = online.cat?.open?.[id] || 1; return me && me.lv < lv && !(id in (me.uses || {})) ? lv : 0; }; // quem já usava a técnica continua com ela (mesma regra do servidor)
online.mobOf = id => mobs.get(id);
online.say = m => banner(`🌐 ${m}`, 2.4);

// ---------- a foto que chega do servidor ----------
function snapshot(d) {
  if (early || !online.on) { early?.push(d); return; } const now = performance.now(); if (online.rec && lastSnap) online.rec.push(now - lastSnap); lastSnap = now;
  if (d.me) { const old = online.me; online.me = { mats: {}, prof: {}, ...d.me }; online.eq3d = eqFor3d(d.me.cls, d.me.stance, lookOf(d.me), online.cat.items); stats.maxHp = d.me.hpMax; if (!old || JSON.stringify(old.eq) !== JSON.stringify(d.me.eq) || JSON.stringify(old.look) !== JSON.stringify(d.me.look) || old.stance !== d.me.stance) { gearLook(); if (old) retake(); } renderOnlineUi(); if (d.me.mount && mmoMount.on && mmoMount.id !== (d.me.ride || 'warhorse')) dismountMmoMount(); if (d.me.mount !== mmoMount.on) { if (d.me.mount) rideOnline(d.me.ride); else dismountMmoMount(); } if (!d.me.inst) mission.marker = questSpot(); }
  if (online.dead && !d.dead) online.dead = false; // quem diz que você se levantou é o servidor (sem isto a tela de morte não saía)
  onSky(d.sky); online.count = d.on; stats.hp = d.hp; stats.mp = d.mp; raidSys.stamina = d.st; online.party = d.pt || []; if (d.ef) onEffects(d.ef); if (d.mt) onMeter(d.mt); online.run = d.run; online.vale = d.vale; online.inv = d.inv; online.titan = d.titan; online.hunt = d.hunt; online.gr = d.gr; online.rift = d.rift; online.pd = d.pd; online.cart = d.cart; online.nd = d.nd; online.arena = d.arena; online.city = (d.city || ',').split(',');
  for (const m of d.mobs) addMob(m); for (const w of d.who) addOther(w);
  const seen = new Set(); for (const [id, x, z, r, hp, st, fx] of d.m) { const e = mobs.get(id); seen.add(id); if (!e) continue; pushSample(e.buf, { t: now, x, z, r, st }); if (st === 3 && e.rawSt !== 3 && !e.hop && !d.ev.some(v => v[0] === 'kin' && v[1] === id && isPrep(v[2]))) { strikeCue(e); warnSwing(e); if (!d.ev.some(v => v[0] === 'tele' || v[0] === 'mech')) bossSwing(e); } e.rawSt = st; e.drop = e.hp / e.maxHp - hp; e.hp = Math.max(.001, hp) * e.maxHp; e.fx = fx; }
  lifeScale(d.ev); // v173: quanto da vida cada golpe deste pacote tirou (a tela só recebe a vida em fração)
  for (const ev of d.ev) try { if (online.me?.inst) { if (ev[0] === 'inv' || ev[0] === 'hunt' && ev[1] !== 'win') continue; S.hush = AFAR.has(ev[0]); } event(ev); } catch (e) { console.warn('[online]', ev[0], e); } finally { S.hush = false; }
  for (const [id, e] of mobs) if (!seen.has(id)) { mobs.delete(id); e.guardDome?.end(false); e.guardDome = null; kinGone(e); if (e.alive) { e.alive = false; e.gone = true; scene.remove(e.g); } }
  const ps = new Set(); for (const [id, x, z, r, hp, st, mk] of d.p) { const o = others.get(id); ps.add(id); if (o) { pushSample(o.buf, { t: now, x, z, r, st }); o.hp = hp; o.mark = mk || ''; } }
  for (const [id, o] of others) if (!ps.has(id)) { dismissOf(o.g.position); dropOther(o); others.delete(id); }
}
function addMob([id, sp, name, lv, scale, passive, pid, job]) {
  const old = mobs.get(id); if (old) { if (old.mmoName === name && old.mobLevel === lv) return; mobs.delete(id); old.alive = false; old.gone = true; scene.remove(old.g); } // ganhou nome e tamanho: corpo novo no mesmo lugar
  online.spawning = true; let e; try { e = spawnEnemy(pid ? 'bandit' : sp, { x: player.x, z: player.z - 60 }); } finally { online.spawning = false; }
  if (!e) return; Object.assign(e, { netId: id, puppet: true, online: true, mmoName: name, mmoSpecies: sp, mobLevel: lv, passive: !!passive, worldBoss: scale > 1.5 || sp === 'hydra' || sp === 'nameless' || sp === 'sky_king' || sp === 'serpe_heart' || sp === 'devourer', buf: [], hp: 100, maxHp: 100, elite: null });
  if (scale > 1) { e.g.scale.multiplyScalar(scale); e.height *= scale; e.radius *= scale; e.huge = true; }
  if (pid) { e.rival = pid; e.g.scale.setScalar(.0001); e.height = 1.9; } // arena: o corpo que se mira é invisível; quem aparece é o herói do outro jogador
  if (old) { e.pos.copy(old.pos); e.buf = old.buf; e.g.position.copy(old.g.position); } if (job === 'rancor') { e.grudge = true; e.elite = 'rancor'; }
  if (job === 'presa') { e.prey = true; e.elite = 'presa'; e.affix = online.hunt?.af || []; } // presa da caçada
  if (job && JOBS[job]) dressJob(e, job); // curandeiro, escudeiro ou atirador
  e.kin = kinOf(job); // família (v166): o ícone ao lado do nome
  e.g.visible = false; mobs.set(id, e); moonlit(e.g);
}
const lastBy = new Map(); // quem acertou cada monstro por último: decide como o corpo cai
function killMob(e) { e.guardDome?.end(false); e.guardDome = null; // a queda é só do navegador: recompensa, contagem e missão vêm do servidor
  mobs.delete(e.netId); e.alive = false; e.gone = true; if (e.contactShadow) e.contactShadow.visible = false; sound.mobDie(e, e.pos); e.g.__glbAnim?.play('die', .12, true); const hit = lastBy.get(e.netId) || null; lastBy.delete(e.netId); const f = startFall(e, hit); deathBurst(e, f, hit?.crit); feelKill(e, hit); corpses.push({ g: e.g, t: 0, y: e.g.position.y, f }); dust(e.pos, 5, 1, 2); deathLook(e);
}
// v173: a vida do monstro chega como fração (0..1) e o dano como número. Somando o dano do pacote e olhando quanto a fração caiu, a tela
// descobre a vida cheia dele (e.realMax) sem o servidor mandar nada a mais. É o que dá a "fatia de vida tirada" da força do golpe.
function lifeScale(evs) {
  for (const v of evs) if (v[0] === 'dmg' && v[2] > 0) { const e = mobs.get(v[1]); if (e) e.acc = (e.acc || 0) + v[2]; }
  for (const v of evs) if (v[0] === 'dmg') { const e = mobs.get(v[1]); if (!e || !e.acc) continue; if (e.drop >= .004) e.realMax = lifeMax(e.acc, e.drop, e.realMax); e.acc = 0; }
}
// anota o golpe: de onde veio, com que arma, para que lado e com que força (o abate usa isto: fx/deathfall.js e feelKill)
function blow(e, by, crit, force = 0, who = null) {
  if (by === online.pid) { S.lastBlow = performance.now(); lastBy.set(e.netId, { x: player.x, z: player.z, cls: online.me?.cls, stance: online.me?.stance, crit: !!crit, side: (player.combo || 0) % 2 ? 1 : -1, force, mine: true, from: null, elem: who?.elem }); return; }
  const o = others.get(by); if (o) lastBy.set(e.netId, { x: o.g.position.x, z: o.g.position.z, cls: o.cls, stance: o.eq?.staff?.weaponStyle, crit: !!crit, force, mine: false, from: o.g.position, elem: who?.elem });
}
// quem bateu, para a assinatura do golpe: classe, de onde, o elemento da última técnica (Mago) e o traço da variação/caminho dela. Um objeto só, reaproveitado.
const WHO = { id: 0, cls: '', from: null, elem: null, accent: null, skill: '' }, myCast = { id: '', at: 0 }; let accMe = null, accCat = null; const accMemo = new Map();
function myAccent(id) { const me = online.me; if (me !== accMe || online.cat !== accCat) { accMe = me; accCat = online.cat; accMemo.clear(); } let t = accMemo.get(id); if (t === undefined) { const k = me?.path?.[id]; t = modTrait(mstModId(me, online.cat, id)) || pathTrait(k ? online.cat?.paths?.[id]?.find(x => x.key === k) : null); accMemo.set(id, t); } return t; }
function whoHit(by) {
  WHO.id = by; WHO.from = null; WHO.elem = null; WHO.accent = null; WHO.skill = ''; const now = performance.now();
  if (by === online.pid) { WHO.cls = online.me?.cls || 'warrior'; if (myCast.id && now - myCast.at < 3500) { WHO.skill = myCast.id; WHO.elem = elemOfSkill(myCast.id); WHO.accent = myAccent(myCast.id); } return WHO; }
  const o = others.get(by); WHO.cls = o?.cls || 'warrior'; WHO.from = o?.g.position || null; if (o?.last && now - o.last.at < 3500) { WHO.skill = o.last.id; WHO.elem = o.last.elem; WHO.accent = o.last.accent; } return WHO;
}
const ECHO_RING = new THREE.RingGeometry(.55, .8, 24).rotateX(-Math.PI / 2), ECHO_MAT = new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const itemName = id => { const i = online.cat?.items[id]; return i ? `${i.icon} ${i.name}` : id; };
const AFAR = new Set(['night', 'grudge', 'rift', 'titan', 'hunt']); // lá dentro, aviso do mundo aberto não cobre a luta
function event(ev) {
  const [k, a, b, c, by] = ev, e = mobs.get(a);
  if (k === 'dmg' && e) {
    if (c === 2 || c === 3) { if (distXZ(e.pos, player) < 30) hitNumber(e, b, 'dot', 0, by === online.pid, c === 2 ? '#fb923c' : '#a3d65a'); e.flash = Math.max(e.flash, .35); return; } // fogo e veneno: número pequeno, sem travar a tela
    if (b <= 0) { popNumber(e.pos.clone().add(V(0, e.height + .5, 0)), c === 9 ? 'esquivou' : c === 8 ? 'escudo' : 'recuando', '#94a3b8'); return; }
    const mine = by === online.pid, who = whoHit(by), force = feelHit(e, b, c, mine, who); blow(e, by, c === 1, force, who); // v173: um ponto só decide pausa, câmera, recuo, clarão, número, som e a assinatura da classe (online/feel.js)
    if (c === 6) return; if (mine) { marksHit(e); noteHit(e); }
  } else if (k === 'die' && e) { if (distXZ(e.pos, player) < 30) guideKill(); if ((e.boss || e.worldBoss) && distXZ(e.pos, player) < 45) { S.shake = Math.max(S.shake, feelNow() === 'full' ? .9 : feelNow() === 'soft' ? .3 : 0); if (feelNow() === 'full') { S.hitStop = Math.max(S.hitStop || 0, .6); triggerFovPunch?.(5); } } kinGone(e); killMob(e); } // v173: o abate pesa pelo golpe (feelKill); o instante lento do abate de CHEFE continua (só no nível cheio do ajuste de impacto)
  else if (k === 'hurt') { marksHurt(a); stats.hurtT = .6; S.hurtK = Math.min(1, .22 + a / Math.max(1, stats.maxHp) * 3.2); /* golpe leve, borda leve: a tela não fica vermelha à toa */ stats.lastHurt = performance.now(); S.shake = Math.max(S.shake, .5); if (isShieldWallActive()) sound.block(); else sound.hurt(); const m = mobs.get(b); if (m) S.hurtFrom = Math.atan2(m.pos.x - player.x, m.pos.z - player.z); popNumber(V(player.x, groundY(player.x, player.z) + 2.3, player.z), `-${a}`, '#f87171'); }
  else if (k === 'heal') popNumber(V(player.x, groundY(player.x, player.z) + 2.5, player.z), `+${a}`, '#4ade80');
  else if (k === 'healed') { feed(`💚 ${a} curou você`); shockRing(V(player.x, groundY(player.x, player.z), player.z), [.6, 2.2, .6], 1, 5, .6, .25); sound.heal(); }
  else if (k === 'gold') { qolEvent(k, a); popNumber(V(player.x, groundY(player.x, player.z) + 2.8, player.z), `+${a} 🪙`, '#fde047'); sound.pickup(); }
  else if (k === 'xp') { qolEvent(k, a); feedXp(a); }
  else if (k === 'rest') feed(`💤 ${tr(restLine)}`); // v175: só chega quando o servidor pagou fôlego NOVO na entrada (Zone.RestIn)
  else if (k === 'loot') { qolEvent(k, a); lootFound(a); }
  else if (k === 'lvl') { const p = a === online.pid ? V(player.x, groundY(player.x, player.z), player.z) : others.get(a)?.g.position; if (p) { decal('rune', p, 3.2, 2.2, '#e5b94c'); beam(p.clone(), [2.6, 2, .8], 16, 1.3, 1); } if (a === online.pid) { levelCard(b); banner(`⭐ Você alcançou o nível ${b}!`, 3); sound.levelUp(); } }
  else if (k === 'cast') { const o = others.get(a); remoteCast(o, b, c, by); if (o) { const tag = String(by || ''), mod = modTrait(ev[6]), L = o.last ||= { id: '', at: 0, elem: null, accent: null }; L.id = b; L.at = performance.now(); L.elem = elemOfSkill(b); L.accent = mod || pathTrait(tag[0] === 'a' || tag[0] === 'b' ? online.cat?.paths?.[b]?.find(x => x.key === tag[0]) : null); if (mod && distXZ(o.g.position, player) < 45) traitShow(mod, o.g.position.x, o.g.position.y, o.g.position.z, -Math.sin(c), -Math.cos(c)); } /* v173: o traço da variação de maestria do outro (ev[6] vem do servidor) */ if (ev[5] && o && distXZ(o.g.position, player) < 45) { const f = V(-Math.sin(c), 0, -Math.cos(c)), q = o.g.position.clone(); burstOut(Math.min(2, ev[5]), q, o.cls); chargeShow(b, ev[5], q, f, aimedSpot(q, f, mobs.values())); } }
  else if (k === 'lift' || k === 'lifted' || k === 'up') liftEvent(k, a, b);
  else if (k === 'sign' || k === 'sacr' || k === 'part' || k === 'trap' || k === 'snap' || k === 'circle' || k === 'plague') { signEvent(k, a, b, c, by, ev[5], others, mobs); marksEvent(k, a, b, c, by, ev[5], others, mobs); if (k === 'sign' && a === 'chain') { const foe = mobs.get(b); if (foe) feelChain(by, foe, c, c === online.pid, whoHit(c)); } }
  else if (k === 'slip') { if (a === online.pid) { S.slowmo = Math.max(S.slowmo || 0, .5); banner(tr('⚡ ESQUIVA PERFEITA! 3 s de golpes críticos'), 2); sound.shield?.(); } else { const o = others.get(a); if (o && distXZ(o.g.position, player) < 40) popNumber(o.g.position.clone().setY(o.g.position.y + 2.6), '⚡', '#fde047'); } }
  else if (k === 'bond' || k === 'elo') eloEvent(k, a, b, c, by, ev[5]); else if (k === 'duo') eloEvent(k, e, b, c);
  else if (k === 'rise') { const t = others.get(a), p = others.get(b); if (t) feed(p ? `🤝 ${p.name} ${tr('levantou')} ${t.name}` : `🤝 ${tr('Você levantou')} ${t.name}`); }
  else if (k === 'fall') { const o = others.get(a); if (o && !online.vale) feed(`${o.name} caiu em combate`); }
  else if (k === 'fix') { player.x = a; player.z = b; if (c !== undefined) { player.yaw = c; player.pitch = 0; } player.mx = player.mz = 0; lastSent = null; }
  else if (k === 'no') { if (b === 'mp') S.noMana = .4; else if (b === 'arena') banner('⚔️ No X1 a técnica suprema não vale', 2); else if (b === 'lv') banner(`🔒 ${skillName(a)} abre no nível ${online.cat.open?.[a] || '?'}`, 1.8); }
  else if (k === 'ready') onReady(a, b, c, by); else if (k === 'place') onPlace(a, b); else if (k === 'region') onRegionDone(a, b, c); else if (k === 'tele') { warnArea(a, b, c, by); castSlam(a, b, by); const p = V(a, groundY(a, b), b); fillRing(a, b, c, by, '#e0452a'); later(by, () => { decal('crack', p, c, 3, '#ff5a1a'); shockRing(p, [4, 1.6, .5], 1, c * 1.2, .5, .3); dust(p, 18, 5, 4); sound.groundSlam(p); S.shake = Math.max(S.shake, .9); }); }
  else if (k === 'leap' && e) { const [, , lx, lz, r, wind, air, up] = ev, p = V(lx, groundY(lx, lz), lz); e.hop = { t: -(DELAY / 1000), wind, air, up }; decal('mark', p, r, wind + air + .1, '#ff6a2a'); sound.mobSwing(e, e.pos); later(wind + air, () => { dust(p, 8, 1.8, 3); decal('crack', p, r * .9, 1.2, '#7a4a2a'); }); }
  else if (k === 'shot' && e) { const [, , x, z, fly, kind] = ev; warnShot(e, x, z, fly); enemyShot(e, V(x, groundY(x, z) + 1.2, z), fly, kind); }
  else if (k === 'kin') onKin(ev, e, id => others.get(id)?.g.position);
  else if (k === 'gap') { if (e) feelGap(e, b, c, b === online.pid); } // v174: brecha aberta (c = ms) ou gasta (c = 0)
  else if (k === 'mcast' && e) { kinSet(e, 'cura', b, performance.now()); popNumber(e.pos.clone().add(V(0, e.height + .5, 0)), '✚ curando…', '#86efac'); decal('rune', V(e.pos.x, 0, e.pos.z), 1.8, b, '#3ddc7a'); }
  else if (k === 'mheal' && e) { const h = mobs.get(b); if (h) { popNumber(h.pos.clone().add(V(0, h.height + .5, 0)), `+${c}`, '#4ade80'); for (let i = 0; i < 14; i++) { const p = e.pos.clone().lerp(h.pos, i / 14); glow.add(p.x, p.y + 1.4, p.z, 0, .8, 0, .6, .5, .08, [.8, 3.4, 1.3], [.1, .8, .3], 1, 0, 0); } sound.heal(e.pos); } }
  else if (k === 'mcut' && e) { kinClear(e); popNumber(e.pos.clone().add(V(0, e.height + .5, 0)), 'cura interrompida!', '#fde047'); }
  else if (k === 'break' && e) { e.shieldBroken = true; if (e.jobProp) { e.g.remove(e.jobProp); e.jobProp = null; } popNumber(e.pos.clone().add(V(0, e.height + .6, 0)), 'ESCUDO PARTIDO!', '#fde047'); sparks(e.pos.clone().add(V(0, 1.4, 0)), 26, [5, 4.4, 2.4], 9); sound.crumble(e.pos); }
  else if (k === 'ring') { const [, x, z, r0, r1, fuse, safe] = ev; dangerRing(x, z, r0, r1, fuse, { safe: !!safe }); }
  else if (k === 'mech') onMech(e, b, c);
  else if (k === 'parry') { const foe = mobs.get(b), at = a === online.pid ? player : others.get(a)?.g.position; if (at && foe) { parryFx(at, foe.pos); if (a === online.pid) parryWon(); } }
  else if (k === 'poise' && e) e.poise = b;
  else if (k === 'pbreak' && e) poiseBreak(e, b);
  else if (k === 'soar') onSoar(others.get(a), b); else if (k === 'fell') { soarFell(); popNumber(V(player.x, groundY(player.x, player.z) + 2.6, player.z), `-${a}`, '#f87171'); }
  else if (k === 'puz') onPuzzle(a, b, c, by, ev[5]); else if (k === 'realm') onRealm(a, b, c); else if (k === 'grown') onGrown(a);
  else if (k === 'pet') onPet(a, b, c, by); else if (k === 'night') onNight(a); else if (k === 'dawn' && e) onDawn(e); else if (k === 'grudge') onGrudge(a, b, c, by, ev[5], ev[6], ev[7]);
  else if (k === 'knows' && e) popNumber(e.pos.clone().add(V(0, e.height + .9, 0)), 'ele conhece esse golpe', '#c4b5d8');
  else if (k === 'exec' && e) { const o = others.get(b), mine = b === online.pid; if (mine || o && distXZ(o.g.position, player) < 60) finisher(e, mine, mine ? online.me?.cls : o.cls, mine ? null : o.g.position.clone()); }
  else if (k === 'riposte') { if (e) popNumber(e.pos.clone().add(V(0, e.height + .9, 0)), 'CONTRAGOLPE!', '#ffd36b'); parry.riposte = 0; }
  else if (k === 'chain') { online.chain = { n: a, until: performance.now() + b * 1000 }; if (a > 1) feed(`🔗 Corrente do grupo: ${a} de 3`); }
  else if (k === 'final') { const p = V(b, groundY(b, c), c), col = { warrior: '#ff8a3a', archer: '#a9c45a', mage: '#7dd3fc', dark_mage: '#8a35e0' }[by] || '#e5b94c'; banner(`🔗 ${a}!`, 3); dome(p, 11, .9, col, { burst: true }); decal('crack', p, 10, 3, col); beam(p, new THREE.Color(col).toArray().map(v => v * 3), 26, 1.6, 2); shockRing(p, [4, 3, 2], 1.4, 14, .7, .5); sound.groundSlam(p); sound.win(); S.shake = Math.max(S.shake, 1.2); S.hitStop = Math.max(S.hitStop || 0, .1); online.chain = null; }
  else if (k === 'ping') addMark(a === online.pid ? 'Você' : b, c, by, ev[5], ev[6] ? mobs.get(ev[6]) || null : null);
  else if (k === 'hunt') { if (a === 'start') huntStart(b); else if (a === 'seen') huntSeen(b, online.hunt?.af); else { banner(a === 'win' ? `🏆 ${b} foi caçada!` : `🐾 ${b} escapou`, 3); if (a === 'win') sound.win(); } }
  else if (k === 'enchant') { sound.perk(); toast('✨ Encantado', `${itemName(a)}: ${enchantText(b, enchantDefs())}`); }
  else if (k === 'fight') { const r = onlineReport(ev); if (a === 'dead') online.lastFight = r; else if (a === 'boss') { if (r.secs >= 5) later(1.8, () => showFightCard(r, `🏆 ${r.name} caiu`)); } else later(1.2, () => showFightCard(r, '⚔️ Fim do duelo')); }
  else if (k === 'dead') { online.dead = true; player.mx = player.mz = 0; clearClassEntities(); if (b === 2) banner(`💀 ${a} derrubou você. De volta em 8 segundos`, 3); else if (b) banner(`💀 ${a} derrubou você nesta rodada`, 3); else showOnlineDeath(a); sound.die(); }
  else if (k === 'quest') questEvent(a, b);
  else if (k === 'chat') { onChat(a, b, c, by); const o = others.get(a); if (o) { o.talk = phrase(c).slice(0, 60); o.talkT = 6; } }
  else if (k === 'sys' || k === 'msg') { feed(a); if (k === 'msg') banner(a, 2.2); }
  else if (k === 'react') onReact(e, b, c); else if (k === 'train') onTrain(a, b, c, by, ev[5], ev[6], ev[7]); else if (k === 'beast') onBeast(a, b); else if (k === 'gem') onGem(a);
  else if (k === 'combo' && e) { const col = { chill: '#9be7ff', poison: '#a3d65a', burn: '#fb923c', curse: '#c084fc', root: '#86efac', bleed: '#f87171' }[c] || '#fde047'; popNumber(e.pos.clone().add(V(0, e.height + 1.2, 0)), `${b}!`, col); if (by && ev[5] && (by === online.me?.name || ev[5] === online.me?.name)) feed(`💥 ${b}: ${ev[5]} + ${by}`); dome(e.pos, 3.4, .45, col, { burst: true }); decal('crack', e.pos, 4.5, 1.6, col); shockRing(e.pos, [2.4, 2.4, 2.4], .6, 6, .4, .4); S.shake = Math.max(S.shake, .5); S.hitStop = Math.max(S.hitStop || 0, .06); sound.shockwave(); }
  else if (k === 'rank') { banner(`✨ ${skillName(a)} chegou ao nível ${b}${b === 2 && online.cat.paths[a] ? ' · escolha um caminho em Técnicas' : b === online.cat.masterRank && online.me?.path[a] && online.cat.masters?.[a] ? ` · forma mestre: ${online.cat.masters[a].name}` : ''}`, 3.6); sound.perk(); }
  else if (k === 'forge') { const n = itemName(b); if (a) { banner(`⚒️ ${n} agora é +${c}`, 2.6); sound.shieldWall(); decal('rune', V(player.x, 0, player.z), 2.4, 1.2, '#ff8a3a'); } else { banner(`⚒️ A forja falhou. ${n} continua +${c}`, 2.6); sound.crumble(); } }
  else if (k === 'gest') { const G = GESTURES[b], o = others.get(a); if (G && o) { o.move = { name: G.move, t: 0, d: G.dur, spin: 0 }; o.gest = G.icon; o.gestT = G.dur; } }
  else if (k === 'secret') secretFound(a);
  else if (k === 'finds') onFinds(a); else if (k === 'found') onFound(a, b, c);
  else if (k === 'fac') onFac(a, b, c); else if (k === 'facup') onFacUp(a, b);
  else if (k === 'bank') onBank(a, b, c, by);
  else if (k === 'travel') { sound.gust?.(); banner(a === 'picos' ? '❄️ Posto da Geada · Picos Gelados' : a === 'pantano' ? '🐸 Palafitas · Pântano Sombrio' : a === 'ceu' ? '🌌 Cais do Vento · Ilhas do Céu Partido' : '🏰 Valdória', 3); }
  else if (k === 'trial') { const t = TRIALS[online.me?.cls]; if (a === 'done') { sound.win(); banner(`⚜️ ${b}: o juramento está cumprido`, 4); } else { sound.perk(); banner(`⚜️ ${t?.name || ''}: ${a === 'ready' ? 'volte ao Capitão Varek' : a === 'step' ? b : t?.steps[0][0]}`, 3.6); } }
  else if (k === 'phase') { if (e) { sound.roar(e.pos); dome(e.pos, 14, .8, b === 3 ? '#e0452a' : '#8a35e0', { burst: true }); S.shake = Math.max(S.shake, 1.2); } if (c !== 'krag') impact.darkT = Math.max(impact.darkT, b === 2 ? 14 : 5); banner(b === 3 ? '🔥 O chefe entrou em fúria!' : c === 'krag' ? '📯 Krag chama seus guerreiros!' : '🌑 As luzes se apagam… os mortos se erguem!', 3.4); }
  else if (k === 'inv') { banner({ start: '🥁 Tambores ao norte! Defendam o portão de Valdória!', next: `⚔️ Onda ${b} a caminho do portão!`, win: '🏰 Valdória resistiu! Os defensores foram recompensados.', lose: '🔥 O portão caiu… Reagrupem-se para a próxima.' }[a], 4.2); (a === 'win' ? sound.win : a === 'lose' ? sound.collapse : sound.warCry)(); }
  else if (k === 'pvp') onPvp(a, b, c, by, ev[5]);
  else if (k === 'arena') { if (a === 'round') { banner(`⚔️ Rodada ${b}${leveledNote(b)}`, 2.4); sound.warCry(); clearClassEntities(); } else if (a === 'go') { banner('⚔️ LUTEM!', 1.4); sound.shieldWall(); } else { banner(a === 'end' ? b ? '🏆 Vitória na arena!' : 'Derrota na arena' : b ? '✅ Rodada vencida' : '❌ Rodada perdida', 3); (b ? sound.win : sound.crumble)(); } }
  else if (k === 'slow') { player.slowT = Math.max(player.slowT || 0, a); popNumber(V(player.x, groundY(player.x, player.z) + 2.6, player.z), 'lento', '#93c5fd'); }
  else if (k === 'ach') onAch(a, b); else if (k === 'abyss') onAbyss(a, b, c, by, ev[5]); else if (k === 'rift') onRift(a, b, c);
  else if (k === 'charge') { const p = a === online.pid ? V(player.x, groundY(player.x, player.z), player.z) : others.get(a)?.g.position.clone(); if (p) chargeFx(p); }
  else if (k === 'risk') riskEvent(a, b, c, by, ev[5], ev[6], ev[7]); /* v170: terra de risco (Zone.Risk.cs) */
  else if (k === 'dur') durEvent(a, b, c); else if (k === 'repair') repairEvent(a, b, c); /* v169: desgaste e conserto (Zone.Forja.cs) */
  else if (k === 'mst') mstEvent(a, b, c); // v168: subiu de maestria (Zone.MstGain)
  else if (k === 'resist') { const mine = b === online.pid, at = mine ? V(player.x, groundY(player.x, player.z) + 2.6, player.z) : e ? e.pos.clone().add(V(0, (e.height || 1.9) + .6, 0)) : null; if (at) popNumber(at, 'RESISTIU', mine ? '#86efac' : '#cbd5e1'); if (mine) sound.shield?.(); } // v167: controle em sequência entre jogadores (Zone.Daze)
  else if (k === 'stun') { player.rooted = Math.max(player.rooted || 0, a); popNumber(V(player.x, groundY(player.x, player.z) + 2.6, player.z), 'atordoado', '#fde68a'); S.shake = Math.max(S.shake, .6); }
  else if (k === 'seal') { const p = V(a, 0, b); decal('rune', p, 3.4, 1.4, '#4ade80'); sound.perk(); }
  else if (k === 'share') { const p = V(a, groundY(a, b), b); decal('mark', p, c, by + .2, '#ffb020'); dome(p, c, by, '#ffb020'); banner(ev[5] ? '☄️ Golpe pesado! Saia do círculo ou role!' : '☄️ Golpe dividido! Juntem-se no círculo!', by); sound.warCry(); later(by, () => { decal('crack', p, c, 4, '#ff5a1a'); shockRing(p, [4, 1.6, .5], 1, c * 1.4, .6, .3); dust(p, 20, 5, 4); sound.groundSlam(p); S.shake = Math.max(S.shake, 1.2); }); }
  else if (k === 'furnace') { banner({ open: '🔓 A grade se abriu!', hurry: `⏳ ${b} s para derrubar o irmão!`, twin: '🔥 O irmão se levantou! Derrubem os dois juntos.', shield: '🪨 Vulkar se cobriu de rocha! Pisem nos dois selos!', unshield: '💥 O escudo rachou! Ataquem!' }[a], 3.4); (a === 'open' || a === 'unshield' ? sound.collapse : sound.warCry)(); }
  else if (k === 'notes') onNotes(a); else if (k === 'camps') onCamps(a);
  else if (k === 'friends') onFriends(a); else if (k === 'muted') onMuted(a, b, c); else if (k === 'tell') onTell(a, b, c, by); else if (k === 'city') { banner(`🏛️ Valdória mudou: ${online.cat.choices[a][b]}`, 4.5); sound.win(); }
  else if (k === 'gather') onGather(a, b, c); else if (k === 'craft') onCraft(a);
  else if (k === 'titan') { banner({ start: '👹 Astério, o Titã de Ferro, invadiu o reino! Reúnam-se!', win: '🏆 O Titã de Ferro caiu! Quem ajudou recebeu a recompensa.', gone: 'O Titã de Ferro foi embora sem ser vencido.' }[a], 4.6); (a === 'win' ? sound.win : a === 'start' ? sound.warCry : sound.crumble)(); }
  else if (k === 'raid') onRaid(a, b, c, by); else if (k === 'week') onWeek(a, b, c, by, ev[5], ev[6], ev[7]);
  else if (k === 'spec' || k === 'stubborn') { const o = others.get(a), p = a === online.pid ? V(player.x, groundY(player.x, player.z), player.z) : o?.g.position.clone(); if (p) k === 'spec' ? onSpec(p, b) : onStubborn(p, a === online.pid); } else if (k === 'pyre') onPyre(a, b); else if (k === 'gulp') onGulp(a, b); else if (k === 'hydra') onHydra(a, b, c); else if (k === 'vale') onVale(a, b, c, by, ev[5], ev[6]); else if (k === 'home') onHome(a, b, c); else if (k === 'bonds') onBonds(a, b, c, by); else if (k === 'bond') onBond(a, b, c, by, others); else if (k === 'reborn') { const o = others.get(a), p = a === online.pid ? V(player.x, groundY(player.x, player.z), player.z) : o?.g.position.clone(); if (p) onReborn(p, b, a === online.pid); } else if (k === 'carcass') onCarcass(a, b, c); else if (k === 'king') onKing(); else if (k === 'fate') onFate(a);
  else if (k === 'bell') onBell(a, b, c, by, ev[5]); else if (k === 'tale') onTale(a, b, c); else if (k === 'tame') onTame(a, b, c);
  else if (k === 'crypt') { if (a === 'in') { sound.abyss(); if (b !== 'abismo') banner(b === 'fornalha' ? '🌋 A Fornalha Profunda' : b === 'catedral' ? '🔔 A Catedral Submersa' : b === 'raiz' ? '🐍 A Raiz Afogada' : b === 'carcaca' ? '🫀 A Carcaça de Ysgarth' : b === 'trono' ? '👑 A Sala do Trono' : b === 'raide' ? '👹 O salão do Devorador' : b === 'desafio' ? '⏱️ O tempo está correndo!' : '🕯️ A Cripta dos Esquecidos', 3.4); } else if (a === 'win') { banner(`🏆 Masmorra vencida em ${Math.floor(b / 60)}m${String(b % 60).padStart(2, '0')}s! Volta à praça em 40 s`, 5); sound.win(); } }
  else if (k === 'invite') showInvite(a, b, c, by); else if (k === 'trade') onTrade(a, b); else if (k === 'market') onMarket(a); else if (k === 'clan') onClan(a); else if (k === 'ranks') onRanks(a, b, c); else if (k === 'who') onWho(a); else if (k === 'auc') onAuc(a, b, c); else if (k === 'sales') onSales(a, b); else if (k === 'job') onJob(a, b); else if (k === 'hall') onHall(a, b, c); else if (k === 'elixir') onElixir(a); else if (k === 'boom') onBoom(a, b, c); else if (k === 'plunge') onPlunge(e, b, c, by); else if (k === 'ride') onRide(a, b, c); else if (k === 'cart') onCart(a, b, c, by); else if (k === 'kit') onKit(a, b); else if (k === 'insp') onInspect(a);
  else if (k === 'full') banner('🎒 Mochila cheia! Venda algo na praça.', 2.6);
}
function onBell(what, x, z, r, fuse) { // Catedral: os círios e o sino
  if (what === 'dark') banner('🕯️ Acenda os três círios: fique perto até a chama pegar', 4); else if (what === 'lit') { banner('🔥 A Catedral acordou. Limpem o salão!', 3.2); sound.win(); }
  else if (what === 'warn') { const p = V(x, groundY(x, z), z); banner('🔔 O sino vai tocar! Corra para a luz!', fuse); fillRing(x, z, r, fuse, '#5cffc0'); beam(p, [.7, 3.2, 2.2], 22, 1.1, fuse); sound.warCry(); online.altar = { x, z, until: performance.now() + fuse * 1000 }; }
  else if (what === 'toll') { online.altar = null; const b = battle.boss?.pos || player, p = V(b.x, groundY(b.x, b.z), b.z); shockRing(p, [.6, 2, 3.4], 1.6, 46, .9, .5); S.shake = Math.max(S.shake, 1.1); sound.bell(p); }
}
function onMech(e, what, frac) { // mecânica própria do chefe (o servidor decide; aqui só o desenho)
  if (!e) return; castMech(e, what); const drop = broken => { e.guardDome?.end(broken); e.guardDome = null; e.shieldF = 0; };
  if (what === 'rachou') { e.shieldF = frac; e.guardDome?.set(frac); return; }
  if (what === 'off') { drop(false); return; }
  if (what === 'quebrou') { drop(true); banner('💥 O escudo quebrou! Ataque com tudo!', 2.4); return; }
  if (what === 'grito') { drop(false); shockRing(e.pos.clone(), [6, 1, .5], 1.4, 24, .8, .5); sound.warCry(); banner('📯 O escudo resistiu!', 2); return; }
  sound.roar(e.pos); if (MECH_TEXT[what]) banner(MECH_TEXT[what], 3); if (what === 'escudo') { drop(false); e.shieldF = 1; e.guardDome = shieldDome(e); }
}
function enemyShot(e, to, fly, kind) { // flecha do atirador ou centelha do curandeiro: só o desenho, o acerto é do servidor
  const m = shotMesh(kind ? 'dark' : 'arrow', kind === 2 ? '#a855f7' : kind ? '#3ddc7a' : '#ffb35a', { trail: 1.4 }), from = e.pos.clone().add(V(0, e.height * .7, 0)); m.position.copy(from); m.lookAt(to); foeShots.push({ m, from, to, t: 0, fly: Math.max(.05, fly) }); e.swing = Math.max(e.swing, .4); sound.shoot(kind ? 'fire' : 'arrow', e.pos);
}
function tickFoeShots(dt) { for (let i = foeShots.length - 1; i >= 0; i--) { const s = foeShots[i]; s.t += dt; const u = Math.min(1, s.t / s.fly); s.m.position.lerpVectors(s.from, s.to, u); s.m.position.y += Math.sin(u * Math.PI) * .5; if (u >= 1) { freeShot(s.m); foeShots.splice(i, 1); } } }
function questEvent(what, id) {
  const q = online.cat.quests[id]; if (!q) return; online.tell = what === 'done' ? id : null; if (online.tell) redrawPanel(); // o desfecho aparece no painel do Varek até a próxima missão ser aceita
  if (what === 'start') { banner(`📜 Missão aceita: ${q.name}`, 3); sound.perk(); } else if (what === 'ready') { banner(`✅ ${q.name}: toque em 📜 e receba o prêmio`, 3.6); sound.win(); } else { toast(`🏆 ${q.name}`, `+${q.xp} XP · +${q.gold} 🪙${q.item ? ' · ' + itemName(q.item) : ''}${q.mats ? ' · ' + questMats(q, online.cat) : ''}`); sound.win(); }
}

// ---------- os outros jogadores ----------
function addOther([id, name, cls, lv, stance, eq, tag, mounted, title, spec, pet, born]) {
  let o = others.get(id); const asset = heroAvatarAssetForClass(cls);
  if (!o) { const tag = document.createElement('div'); tag.className = 'plazatag'; document.body.appendChild(tag); o = { id, g: new THREE.Group(), tag, buf: [], st: { speed: 0 }, move: null, talk: '', talkT: 0, hp: 1 }; o.g.add(createContactShadow(.86, .85)); o.g.visible = false; scene.add(o.g); others.set(id, o); }
  o.clan = String(tag || '').slice(0, 4); o.title = String(title || '').slice(0, 24); const beast = mounted ? 'mount_' + (typeof mounted === 'string' ? mounted : 'warhorse') : ''; if (beast !== (o.beast || '')) { o.horse?.dispose(); o.horse = null; o.beast = beast; o.rr = {}; if (mounted) o.horse = newSteed(beast.slice(6)); else o.g.rotation.set(0, o.g.rotation.y, 0, 'XYZ'); }
  o.spec = spec || ''; o.pet = pet || ''; o.reborn = born || 0; o.name = String(name).slice(0, 16); o.cls = cls; o.lv = lv; o.echo = o.name.startsWith('👻'); if (o.echo && !o.echoRing) { o.echoRing = new THREE.Mesh(ECHO_RING, ECHO_MAT); o.echoRing.position.y = .1; o.echoRing.userData.__keepVisible = true; o.g.add(o.echoRing); } // o eco de um amigo (Zone.Ghost.cs): anel claro e brasas frias, para ninguém confundir com gente o.eq = eqFor3d(cls, stance, eq, online.cat.items); o.label = '';
  if (o.asset !== asset) { o.asset = asset; o.g.__glbAssetId = asset; attachGlbToGroup(o.g, asset, { targetHeight: 1.98, onReady: () => syncHeroGlbWeapons(o.g, o.eq) }); } else syncHeroGlbWeapons(o.g, o.eq);
}
function dropOther(o) { marksDrop(o); o.horse?.dispose(); o.g.__armRig?.dispose(); o.g.__glbAnim?.dispose?.(); scene.remove(o.g); o.tag.remove(); }
const MOVE = { shadow_lance: ['lance', .6], heavy_cleave: ['swing1', .46], heroic_charge: ['charge', .62], whirlwind: ['spin', .78], shield_wall: ['guard', .8], seismic_slam: ['slam', .72], war_flame_blade: ['swing2', .56], war_war_cry: ['shout', 1], arrow_rain: ['rain', .8], soul_drain: ['channel', .95], raise_dead: ['command', 1.3], abyss_pit: ['raise', .9], shadow_nova: ['raise', .95], dk_abyss_chains: ['raise', .9], dk_necro_pact: ['channel', 1], war_judgment: ['slam', .72], arc_hunt: ['rain', .8], dk_reaper: ['raise', 1.1], war_titan: ['slam', .72], arc_dragon: ['rain', .8], dk_gate: ['raise', 1.1] };
function remoteCast(o, id, yaw, path) { // o golpe do amigo, resumido: movimento + efeito principal + som
  if (!o?.eq) return; const step = o.step = ((o.step ?? -1) + 1) % 3, dual = o.eq.staff.weaponStyle === 'dual_sword', p = o.g.position.clone(), f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), up = V(0, 1.5, 0);
  if (o.cls === 'warrior' && !MOVE[id] && step === 0) o.run = (o.run || 0) + 1; const alt = !dual && step < 2 && o.run % 2 === 0;
  const A = armById(o.cls, o.eq.staff.weaponStyle), own = id.startsWith('basic_') && o.cls !== 'warrior' && A !== armsOf(o.cls)[0]; if (own) { const r = remoteArm(o, A, step, p, f, yaw, distXZ(p, player) < 60); o.move = { name: r.move, t: 0, d: r.d, spin: 0 }; o.face = yaw; return; }
  const [m, d0] = MOVE[id] || (o.cls === 'warrior' ? [dual ? 'dual' + step : 'swing' + (alt ? 3 + step : step), .66] : o.cls === 'archer' ? ['shot', .45] : o.cls === 'mage' ? [castGesture(id, step), .55] : [step % 2 ? 'cast1' : 'cast', .5]), d = strikeTime(m, o.eq.staff.weaponStyle)?.dur || d0; const ws = o.eq.staff.weaponStyle; o.move = { name: m, t: 0, d, spin: m === 'spin' ? 2 : o.cls === 'warrior' && id === 'basic_sword' && armSpin(ws, m) ? 1 : 0 }; o.face = yaw;
  if (distXZ(p, player) > 60) return; if (path?.includes('l')) legendShow(id, AIMED.has(id) ? aimedSpot(p, f, mobs.values()) : p, f); const near = distXZ(p, player) < 45; if (near) remoteForm(id, path, p, f, mobs.values()); if (isSupreme(id)) return;
  if (o.cls === 'warrior' && id === 'basic_sword') { const T = strikeTime(m, ws); later(T?.hit || .2, () => strikeShow(ws, step, alt, p, yaw)); sound.weaponSwing(ws, step, step === 2); }
  else if (o.cls === 'warrior') { crescent(p, yaw, { r: id === 'whirlwind' ? 4 : id === 'basic_sword' ? 2.1 : 3, color: id === 'war_flame_blade' ? '#ff5a1f' : '#ffc48a', tilt: [.6, -.1, 1.5][step], life: .3, fire: id === 'war_flame_blade' }); sound.swordSwing(step, id !== 'basic_sword'); if (id === 'seismic_slam') later(.33, () => { const c = p.clone().addScaledVector(f, 3.2); decal('crack', c, 9, 4, '#ff6a1a'); sound.groundSlam(c); }); if (id === 'shield_wall') decal('rune', p, 2.6, 4, '#c98f35'); }
  else if (o.cls === 'archer' || o.cls === 'dark_mage') {
    if (isShown(id) && near) { const c = id === 'arrow_rain' || id === 'abyss_pit' ? aimedSpot(p, f, mobs.values()) : p.clone(); c.y = groundY(c.x, c.z); classShow(id, c, f, { path: path?.[0] === 'm' ? null : path?.[0], master: !!path?.includes('m'), foes: () => [...mobs.values()].filter(e => e.alive !== false && distXZ(e.pos, p) < 18 && (e.pos.x - p.x) * f.x + (e.pos.z - p.z) * f.z > 0) }); } // a mesma técnica que ele vê na tela dele
    if (id === 'shadow_nova') { later(.3, () => { dome(p, 16, .6, '#5b1fb0', { burst: true }); decal('crack', p, 12, 3, '#8a35e0'); }); return; } if (id === 'raise_dead') { const master = !!path?.includes('m'), own = o.g.position; sacrifice(own, 'army'); ARMY.forEach((role, i) => { const q = i * 2.1 + .6; later(.35 + i * .12, () => { if (others.get(o.id) === o) raise(role, own.x + Math.cos(q) * 3, own.z + Math.sin(q) * 3, { owner: own, shoot: (from, d) => ghostShot(from, d, true, 'basic_arrow'), life: master ? 70 : 35, ghost: true, tag: 'army' }); }); }); } // o exército do outro, para os olhos
    if (id === 'soul_drain' || id === 'dk_necro_pact' || id === 'raise_dead' || id === 'dk_abyss_chains') { decal('rune', p, 2.8, 1.3, '#8b3fd6'); return; }
    if (id === 'arrow_rain') { const c = aimedSpot(p, f, mobs.values()); arrowRain(c, 12, 36, .85); decal('mark', c, 13, 1.4, '#a9c45a'); return; } if (id === 'eagle_eye') return; if (id === 'evasive_leap') { decal('ice', p, 7, 2, '#4f94ba'); return; }
    if (id === 'abyss_pit') { decal('vortex', aimedSpot(p, f, mobs.values()), 9, 6, '#8a35e0'); return; }
    ghostShot(p.add(up).addScaledVector(f, .8), f, o.cls === 'archer', id, id.startsWith('basic_') && step === 2); sound[o.cls === 'archer' ? 'bowRelease' : 'darkCast'](p);
  } else { flashLight(p.clone().add(V(0, 2.4, 0)), '#8fc6ff', 160, .3); glow.add(p.x, p.y + 2, p.z, 0, 1, 0, .4, .9, .1, [1.6, 2.4, 4], [.2, .4, 1], 1, 0, 0); sound.cast(p); }
}

// ---------- a cada quadro ----------
let nameT = 0; const _p = new THREE.Vector3();
export function onlineMobTick(e, dt) {
  const s = sample(e.buf, performance.now() - DELAY); if (!s) return; if (!e.g.visible) { e.g.visible = true; e.pos.set(s.x, groundY(s.x, s.z), s.z); }
  const vx = s.x - (e.pos.x - (e.kx || 0)), vz = s.z - (e.pos.z - (e.kz || 0)), v = Math.hypot(vx, vz) / Math.max(dt, .001); e.pos.set(s.x, groundY(s.x, s.z), s.z); if (e.rcA > 0) { const k = feelRecoil(e, dt); e.kx = e.rcX * k; e.kz = e.rcZ * k; e.pos.x += e.kx; e.pos.z += e.kz; } else if (e.kx || e.kz) e.kx = e.kz = 0; /* v173: o recuo do golpe é só do desenho; a velocidade da animação desconta ele */ let dr = Math.atan2(Math.sin(s.r - e.g.rotation.y), Math.cos(s.r - e.g.rotation.y)); e.g.rotation.y += dr * Math.min(1, dt * 12);
  e.spd = (e.spd || 0) + (v - (e.spd || 0)) * Math.min(1, dt * 8); if (s.st === 2 && e.was !== 2 && e.was !== 3) sound.mobAggro(e, e.pos); if (s.st === 3 && e.was !== 3) { e.swing = .7; sound.mobSwing(e, e.pos); } e.was = s.st; e.swing = Math.max(0, e.swing - dt);
  if (e.hop) { const h = e.hop; h.t += dt; const u = (h.t - h.wind) / h.air; if (u >= 1) e.hop = null; else if (u > 0) { if (h.up) e.pos.y += Math.sin(u * Math.PI) * 2; e.swing = Math.max(e.swing, .1); } } e.guardDome?.follow();
  e.g.userData.live?.(e, dt, performance.now() / 1000);
  if (e.swing > 0) e.g.__glbAnim?.play('attack'); else e.g.__glbAnim?.move(e.spd);
  e.flinch = Math.max(0, (e.flinch || 0) - dt * 4.5); e.g.rotation.x = -Math.sin(e.flinch * Math.PI) * .16 * (e.flK ?? 1); lensGuard(e.g, camera.position, e.height || 2); poiseTick(e, dt); mobLunge(e.g, e.swing > 0 ? 1 - e.swing / .7 : 0, e.boss || e.huge); // o corpo acusa o golpe
}
// ---------- efeitos presos ao monstro: quem joga de outra classe precisa VER que dá para combinar ----------
function showFx(e) { const f = e.fx, h = e.height || 2, r = e.radius || .7, x = e.pos.x + rv(r), z = e.pos.z + rv(r), y = e.pos.y + rand(.2, h); e.frozen = f & 1 ? .2 : 0; if (Math.random() > .5) return;
  if (f & 1) glow.add(x, y, z, 0, .3, 0, .6, .12, .02, [1.4, 2.4, 3.2], [.2, .5, .9], 1, 0, 0); if (f & 2) glow.add(x, y, z, rv(.3), .9, rv(.3), .7, .16, .03, [.8, 1.9, .3], [.1, .3, 0], .9, 0, 0); if (f & 4) glow.add(x, y, z, rv(.4), 1.8, rv(.4), .5, .16, .02, [3.4, 1.3, .3], [.6, .1, 0], 1, 0, -1); if (f & 8) glow.add(x, y, z, 0, -.5, 0, .7, .16, .03, [1.6, .4, 2.6], [.2, 0, .4], .9, 0, 0); if (f & 16) glow.add(x, e.pos.y + .2, z, 0, .5, 0, .6, .14, .03, [.6, 1.7, .4], [.1, .3, 0], .9, 0, 0);
  if (f & 128) glow.add(x, y, z, 0, -1.4, 0, .5, .12, .03, [2.4, .25, .2], [.5, 0, 0], .95, 0, 3); if (f & 64 && Math.random() < .5) glow.add(x, e.pos.y + h, z, 0, .4, 0, .5, .14, .03, [3, 2.4, .6], [.6, .4, 0], .9, 0, 0); }
export function skillName(id) { for (const c of HERO_CLASSES) for (const s of [c.basicAttack, ...allSkills(c)]) if (s?.id === id) return `${s.icon} ${s.name}`; return { slash: '⚔️ Corte Arcano', meteor: '☄️ Meteoro', wave: '🌊 Onda de Força', storm: '⚡ Relâmpago', quake: '🌋 Terremoto', tornado: '🌪️ Tornado', ice: '❄️ Nevasca', roots: '🌿 Raízes', arcane: '✨ Magia arcana', shield: '🛡️ Escudo', heal: '💚 Cura', blink: '✨ Teleporte', horizon: '🌅 Corte do Horizonte', cataclysm: '🌠 Cataclismo', singularity: '🕳️ Singularidade' }[id] || id; } // v172: as seis magias do Mago que faltavam (tests/audit.test.mjs percorre o catálogo inteiro do servidor)
// para onde a missão manda: vira a estrela da bússola e a distância no quadro da missão
export function questGoal() {
  const me = online.me; if (!me || me.inst || !online.cat) return null; const q = me.quest, up = id => { const c = online.cat.camps.find(k => k.id === id); for (const e of mobs.values()) if (e.alive && e.worldBoss && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 90) return true; return false; };
  const tg = taleGoal() || starGoal(); if (tg) return tg;
  if (q) return onlineGoal(q, online.cat, { me: player, lv: me.lv, titan: online.titan, free: i => !(online.nd || []).includes(i), minute: new Date().getUTCMinutes(), bossUp: up });
  const b = me.bounty, camps = online.cat.camps.filter(c => !c.boss && c.mob === b.mob).sort((a, z) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(z.x - player.x, z.z - player.z)); return b.mob && b.n < b.count && camps[0] ? { ...(inSky(camps[0].x) && !inSky(player.x) ? SKY_GATE : { x: camps[0].x, z: camps[0].z }), text: '' } : { x: 10, z: -8, text: '' };
}
export function questSpot() { const g = online.goal = questGoal(); return g ? { x: g.x, z: g.z } : null; }
const foeShots = []; let goalT = 0, moonT = 0;
export function updateOnline(dt) {
  tickField(dt); tickFoeShots(dt); updateGhosts(dt); tickTrain(dt); tickRaid(dt, id => (id === online.pid ? player : others.get(id)?.g.position));
  for (let i = corpses.length - 1; i >= 0; i--) { const c = corpses[i]; c.t += dt; tickFall(c, dt); if (c.t > 1.6) c.g.position.y = c.y - (c.t - 1.6) * 1.1; if (c.t > 3.2) { scene.remove(c.g); c.g.__glbAnim?.dispose?.(); corpses.splice(i, 1); } }
  if (!online.on) return; if (hub && !online.lost && !document.hidden && performance.now() - lastSnap > 12000) revive();
  if ((goalT -= dt) <= 0) { goalT = .5; if (!online.me?.inst) mission.marker = questSpot(); else { online.goal = { text: placeGoal() }; mission.marker = null; } drawGoal(); } // o Titã anda, o minério some e o acampamento mais perto muda: a estrela acompanha
  if (online.dead) player.rooted = .2; if (online.me?.inst && online.me.place !== 'arena') { impact.darkT = Math.max(impact.darkT, .6); const r = online.run, al = online.altar, off = al && al.until > performance.now() ? [al.x, al.z] : r?.seals?.find(x => !x[2]); mission.marker = off ? { x: off[0], z: off[1] } : null; } for (const e of mobs.values()) if (e.fx || e.frozen) showFx(e);
  if ((sendT -= dt) <= 0 && !online.dead) { sendT = .1; const m = [+player.x.toFixed(2), +player.z.toFixed(2), +player.yaw.toFixed(2)]; if (!lastSent || m.some((v, i) => Math.abs(v - lastSent[i]) > .02)) { lastSent = m; call('Move', ...m); } }
  if (hitT > 0 && (hitT -= dt) <= 0 && hits.size) { call('Hit', [...hits].slice(0, 24)); hits.clear(); }
  const now = performance.now(), labels = (nameT -= dt) <= 0; if (labels) nameT = .5;
  let fallen = null, fallenD = 4;
  for (const o of others.values()) {
    const s = sample(o.buf, now - DELAY); if (!s) continue; const g = o.g; if (s.st === 2) { const d = distXZ(s, player); if (d < fallenD) { fallenD = d; fallen = o; } } if (!g.visible) { g.visible = true; g.position.set(s.x, 0, s.z); }
    const v = Math.hypot(s.x - g.position.x, s.z - g.position.z) / Math.max(dt, .001); g.position.set(s.x, groundY(s.x, s.z), s.z); o.st.speed += (Math.min(v, 30) - o.st.speed) * Math.min(1, dt * 9);
    let spin = 0; if (o.move) { o.move.t += dt; const u = o.move.t / o.move.d; if (u >= 1) o.move = null; else { o.st.move = o.move.name; o.st.u = o.st.uRaw = u; spin = o.move.spin * 6.283 * u; } } if (!o.move) o.st.move = null;
    const near0 = distXZ(s, player) < 40, down = s.st === 2; if (o.move) o.fightT = 1.4; else o.fightT = Math.max(0, (o.fightT || 0) - dt); const vk = Math.min(1, dt * 9), px = o.px ?? s.x, pz = o.pz ?? s.z; o.vx = (o.vx || 0) + ((s.x - px) / Math.max(dt, .001) - (o.vx || 0)) * vk; o.vz = (o.vz || 0) + ((s.z - pz) / Math.max(dt, .001) - (o.vz || 0)) * vk; o.px = s.x; o.pz = s.z;
    const G = stepGait(o.gait ||= {}, { vx: o.horse || down ? 0 : o.vx, vz: o.horse || down ? 0 : o.vz, aim: s.r + Math.PI, fight: o.fightT > 0 || !!o.horse, dt }); g.rotation.y = G.face + spin; o.downT = down ? (o.downT || 0) + dt : 0; if (down) { o.st.move = 'die'; o.st.u = o.st.uRaw = Math.min(1, o.downT / .95); } g.rotation.x = 0; g.__glbAnim?.play(o.horse || down ? 'idle' : G.clip); if (!o.horse && !down) g.__glbAnim?.rate(G.rate); o.st.legs = G.legs; o.st.lean = o.horse || down ? 0 : G.lean; o.st.roll = o.horse || down ? 0 : G.roll; o.st.foot = near0 && !o.horse ? groundY : null; if (o.soar) { o.st.move = 'soar'; o.st.u = o.st.uRaw = .5; o.st.foot = null; o.st.legs = 0; tickOtherSoar(o, dt); }
    if (o.horse) { const R = followRide(o.rr, o.vx, o.vz, s.r + Math.PI, dt), tw = o.fightT > 0 ? Math.max(-1.2, Math.min(1.2, wrap(s.r + Math.PI - R.face))) : 0; o.tw = (o.tw || 0) + (tw - (o.tw || 0)) * Math.min(1, dt * 10); o.horse.show(g.visible); o.horse.update(dt, { x: s.x, z: s.z, face: R.face, v: R.v, w: R.w, lean: R.lean }); seatRider(g, o.horse, o.tw); o.st.seat = o.horse.def.w; o.st.legs = -o.tw; o.st.lean = riderLean(R.v, 0); } else o.st.seat = 0; g.__armRig?.update(dt, o.st); g.__armRig?.far(distXZ(s, player) > 26); // longe, os enfeites pequenos somem: ninguém os vê e o celular agradece
    if (o.echo && g.visible && Math.random() < dt * 9) glow.add(s.x + rv(.5), g.position.y + rand(.2, 1.8), s.z + rv(.5), rv(.2), rand(.6, 1.4), rv(.2), rand(.5, .9), .2, .04, [.9, 2.4, 3.6], [.1, .3, .6], 1, 1, 0);
    o.talkT -= dt; o.gestT = Math.max(0, (o.gestT || 0) - dt); if (labels || o.talkT > 5.9) { const l = `${o.gestT > 0 ? o.gest + ' ' : ''}${o.clan ? `[${o.clan}] ` : ''}${o.name} · ${o.reborn ? '✦' + o.reborn + ' ' : ''}Nv ${o.lv}${o.title ? `\n${tr(o.title)}` : ''}${o.talkT > 0 ? `\n“${o.talk}”` : ''}`; if (l !== o.label) o.tag.textContent = o.label = l; }
    const q = toScreen(_p.set(s.x, g.position.y + 2.35, s.z)), near = distXZ(g.position, player) < 45 && !((online.arena || online.vale) && [...mobs.values()].some(m => m.rival === o.id)); o.tag.style.display = q.front && near ? 'block' : 'none'; if (near) o.tag.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-100%)`;
  }
  looksFrame(dt, performance.now(), mobs); marksFrame(dt); feelFrame(dt); marksOthers(others, dt); signFrame(performance.now()); chainHintFrame(); notesFrame(performance.now()); campFrame(performance.now(), dt); liftNear(fallen); eloFrame(!!fallen && !online.dead);
  let boss = null; for (const e of mobs.values()) if (e.worldBoss && e.alive && distXZ(e.pos, player) < 60) boss = e; if (boss) battle.boss = boss; else if (battle.boss?.online) battle.boss = null; tickBossShow(boss);
  tickSpecs(dt, others); tickReborn(dt, others); tickCompanions(dt, others); tickWild(dt); tickRuins(dt); tickAlley(dt); tickOnlineUi(dt); tickFightHud(); tickRegions(dt); tickRisk(dt); tickMoon(dt); if ((moonT -= dt) <= 0) { moonT = 1.2; for (const e of mobs.values()) { dressBody(e); moonlit(e.g); } } for (const e of mobs.values()) if (e.worldBoss || e.huge) tickBossWear(e, dt); tickValeHud(); tickHomeDoor(); tickDeeds(dt); tickGuide(dt);
}
export const onlineOthers = () => others;
export const dropLink = () => hub?.connection?.transport?.webSocket?.close?.() ?? hub?.connection?.transport?._webSocket?.close?.(); // só para o teste: derruba a conexão como a internet derrubaria
export const muteLink = () => { const h = hub; h.off('s'); };
export const onlineFalls = () => corpses.map(c => ({ t: +c.t.toFixed(2), v: [c.f?.vx, c.f?.vz].map(v => +(v || 0).toFixed(1)), h: +(c.f?.h || 0).toFixed(2), clip: c.f?.clip }));
export const onlineMobs = () => mobs;
