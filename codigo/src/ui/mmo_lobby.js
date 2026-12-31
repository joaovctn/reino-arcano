// Portal de Entrada (Login & Senha) + Salão dos Heróis 3D .
// @imports-begin
import * as THREE from 'three';
import { buildWizard } from '../net/coop.js';
import { applyPaperdoll3D } from '../world/paperdoll3d.js';
import { account, hasCode, heroesApi, isAdmin, login, logout, playAsGuest, reopen, rosterApi, syncAccountBadge } from '../meta/account.js';
import { meta, saveMeta } from '../meta/talents.js';
import { lvl } from '../meta/progress.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { HERO_CLASSES, heroAvatarAssetForClass, heroClassById } from '../meta/classes_calc.js';
import { attachGlbToGroup, syncHeroGlbWeapons, tickGlb } from '../core/assets3d.js';
import { refreshClassSkillBar, selectHeroClass } from '../magic/class_skills.js';
import { MAX_CHARACTERS, addCharacterToRoster, createCharacterRecord, defaultRosterForAccount, deleteCharacterFromRoster, isValidHeroName, markBlank, mergeRoster, rosterToSend, sanitizeHeroName, updateCharacterInRoster } from '../meta/roster_calc.js';
import { toast } from '../meta/achievements.js';
import { startOnline } from '../online/world.js';
import { tr } from './i18n.js';
import { armById } from '../meta/arms_calc.js';
import { firstCode, legalLinks, openForgot, openMyAccount } from './account_panel.js';
import { online } from '../online/state.js';
// @imports-end
// Fluxo: 1) Login & Senha da Conta -> 2) Salão dos Heróis 3D (até 4 slots) -> 3) Forja de Herói (Criar + Classe).

let lobbyEl = null;
let enterWorldCb = null;
let prevRenderer = null, prevScene = null, prevCam = null, prevHero = null, prevRaf = 0;
let rotY = 0.4, dragging = false, lastX = 0;

const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ROSTER_PREFIX = 'reino-roster-';
// v59.7: nunca armazenamos senha ou hash derivado de senha no localStorage.
const SAVED_USERS_KEY = 'reino-saved-users';

function readSavedUsers() {
  try {
    localStorage.removeItem('reino-local-accounts'); // limpa legado inseguro com hash FNV-1a
    const arr = JSON.parse(localStorage.getItem(SAVED_USERS_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter(u => typeof u === 'string' && u.length >= 3).slice(0, 6) : [];
  } catch { return []; }
}
function rememberUsername(u) {
  try {
    const clean = String(u || '').trim();
    if (clean.length < 3) return;
    const list = [clean, ...readSavedUsers().filter(x => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    localStorage.setItem(SAVED_USERS_KEY, JSON.stringify(list));
  } catch { /* ignora */ }
}

function activeAccountId() {
  return account.profile || (account.user ? 'cloud:' + account.user.toLowerCase() : 'jogador_nv1');
}

export function loadAccountRoster(accId = activeAccountId()) {
  let list = null;
  try { list = JSON.parse(localStorage.getItem(ROSTER_PREFIX + accId) || 'null'); } catch { list = null; }
  if (!Array.isArray(list) || !list.length) {
    list = defaultRosterForAccount(accId, {
      heroClass: meta.heroClass || 'mage',
      level: lvl.level || 1,
      gold: meta.gold || 0
    });
    saveAccountRoster(list, accId);
  }
  return list;
}

export function saveAccountRoster(list, accId = activeAccountId()) {
  try { localStorage.setItem(ROSTER_PREFIX + accId, JSON.stringify(list)); } catch { /* ignora */ }
}

const GONE_PREFIX = 'reino-roster-fora-';
const readGone = (accId = activeAccountId()) => { try { return JSON.parse(localStorage.getItem(GONE_PREFIX + accId) || '{}') || {}; } catch { return {}; } };
const bury = (...ids) => { const g = readGone(); for (const id of ids) g[id] = Date.now(); try { localStorage.setItem(GONE_PREFIX + activeAccountId(), JSON.stringify(g)); } catch { /* ignora */ } };
/** Conversa com o servidor e deixa a lista deste aparelho igual à da conta. Devolve os heróis de verdade: { classe: nível }. */
export async function syncRoster() {
  const acc = activeAccountId(), heroes = await heroesApi() || []; let list = markBlank(loadAccountRoster(acc), heroes, acc); const doc = await rosterApi(rosterToSend(list, readGone(acc)));
  if (acc !== activeAccountId()) return null; // trocou de conta no meio do caminho
  list = mergeRoster(list, doc, heroes, acc); if (list.length) saveAccountRoster(list, acc); return Object.fromEntries(heroes.map(h => [h.cls, h.level]));
}
export function syncActiveHeroToRoster() {
  if (!meta.activeCharId) return;
  const list = loadAccountRoster();
  if (!list.some(c => c.id === meta.activeCharId)) return;
  const updated = updateCharacterInRoster(list, meta.activeCharId, {
    name: meta.heroName || undefined,
    heroClass: meta.heroClass || 'mage',
    level: lvl.level || 1,
    gold: meta.gold || 0,
    title: meta.activeTitle || ''
  });
  saveAccountRoster(updated);
}

function stopStage3D() {
  if (prevRaf) { cancelAnimationFrame(prevRaf); prevRaf = 0; }
  if (prevHero?.__glbAnim) { try { prevHero.__glbAnim.dispose(); } catch {} }
  if (prevScene) {
    prevScene.traverse(o => {
      if (o.geometry && !o.userData.__glbShared) o.geometry.dispose?.();
      if (o.material && !o.userData.__glbShared) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
        else o.material.dispose?.();
      }
    });
  }
  if (prevRenderer) { try { prevRenderer.dispose(); } catch {} }
  prevRenderer = prevScene = prevCam = prevHero = null;
  dragging = false;
}

function startStage3D(canvas, heroClassId, level = 1) {
  stopStage3D();
  if (!canvas) return;
  const cls = heroClassById(heroClassId);
  try {
    const W = canvas.width || 240, H = canvas.height || 280;
    prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    prevRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    prevRenderer.setSize(W, H, false);
    prevRenderer.outputColorSpace = THREE.SRGBColorSpace;
    prevRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    prevRenderer.toneMappingExposure = 1.22;

    prevScene = new THREE.Scene();
    prevCam = new THREE.PerspectiveCamera(34, W / H, 0.1, 30);
    prevCam.position.set(0, 1.38, 3.85);
    prevCam.lookAt(0, 1.05, 0);

    // Iluminação cinematográfica Lineage II + MU Online (chave dourada + recorte da classe)
    const key = new THREE.DirectionalLight('#ffefc8', 2.5);
    key.position.set(2.5, 4.5, 3.5);
    prevScene.add(key);
    const rim = new THREE.DirectionalLight(cls.resourceColor || '#60a5fa', 2.2);
    rim.position.set(-3.2, 2.6, -2.4);
    prevScene.add(rim);
    prevScene.add(new THREE.HemisphereLight('#c7d2fe', '#1f1620', 1.15));

    // Pedestal gótico de pedra e runa dourada pulsante
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 1.04, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: '#141724', metalness: 0.65, roughness: 0.35 })
    );
    ped.position.y = -0.1;
    prevScene.add(ped);
    const runeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.028, 8, 40),
      new THREE.MeshStandardMaterial({ color: cls.resourceColor, emissive: cls.resourceColor, emissiveIntensity: 0.9 })
    );
    runeRing.rotation.x = Math.PI / 2;
    runeRing.position.y = 0.01;
    prevScene.add(runeRing);

    prevHero = buildWizard();
    prevScene.add(prevHero);
    const tier = level >= 20 ? 3 : level >= 10 ? 2 : level >= 5 ? 1 : 0;
    const plus = level >= 15 ? Math.min(12, Math.floor(level / 3)) : 0;
    const mockEq = {
      ...(meta.eq || {}),
      staff: {
        ...(meta.eq?.staff || {}),
        weaponStyle: armById(cls.id, cls.id === 'warrior' ? meta.warriorStance : meta.arms?.[cls.id]).id,
        tier,
        plus,
        color: cls.resourceColor,
        trim: '#e5b94c'
      }
    };
    applyPaperdoll3D(prevHero, mockEq, meta.look || {});
    const heroRef = prevHero;
    attachGlbToGroup(heroRef, heroAvatarAssetForClass(cls.id), {
      targetHeight: 1.98,
      onReady: () => { if (prevHero === heroRef) syncHeroGlbWeapons(heroRef, mockEq); }
    });

    canvas.onpointerdown = e => { dragging = true; lastX = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch {} };
    canvas.onpointermove = e => { if (!dragging) return; rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; };
    canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; };

    let lastTick = performance.now();
    const tick = now => {
      if (!prevRenderer || !lobbyEl || lobbyEl.hidden) { stopStage3D(); return; }
      const dt = Math.min(0.05, (now - lastTick) / 1000);
      lastTick = now;
      if (!dragging) rotY += 0.01;
      if (prevHero) {
        prevHero.rotation.y = rotY;
        tickGlb(prevHero, dt);
      }
      runeRing.rotation.z += 0.012;
      prevRenderer.render(prevScene, prevCam);
      prevRaf = requestAnimationFrame(tick);
    };
    prevRaf = requestAnimationFrame(tick);
  } catch {
    stopStage3D();
  }
}

export function setLobbyEnterWorldHandler(fn) {
  enterWorldCb = fn;
}

let leaveCb = null;
export function setLeaveHandler(fn) { leaveCb = fn; }
/** 'roster' = trocar de personagem · 'login' = trocar de conta. Sai do mundo antes. */
export const leaveTo = step => leaveCb ? leaveCb(step) : openMmoLobby(step);
export function closeMmoLobby() {
  if (lobbyEl) lobbyEl.hidden = true;
  stopStage3D();
}

/** Atalho da tela inicial: entra no mundo online com o herói daquela classe, sem passar pelo salão. */
export function continueHero(cls) {
  const list = loadAccountRoster(), sel = list.find(c => c.id === meta.activeCharId && c.heroClass === cls) || list.find(c => c.heroClass === cls); if (!sel || !account.token) { openMmoLobby(account.token ? 'roster' : 'login'); return; }
  meta.activeCharId = sel.id; meta.heroName = sel.name; meta.activeTitle = sel.title || ''; selectHeroClass(cls, () => { gearLook?.(meta.eq || {}, meta.look || {}); refreshLiveStats?.(); }); saveMeta();
  online.entering = true; /* o mundo já anda enquanto a conexão fecha: nada do jogo antigo (cartão do Livro) deve aparecer nesse intervalo */ Promise.resolve(enterWorldCb?.(sel)).then(() => startOnline(cls)).then(ok => { if (!ok) openMmoLobby('roster'); }).finally(() => { online.entering = false; refreshClassSkillBar(); });
}
export function openMmoLobby(startStep = 'login') {
  if (!lobbyEl) {
    lobbyEl = document.createElement('div');
    lobbyEl.id = 'mmolobby';
    lobbyEl.className = 'overlay';
    lobbyEl.style.cssText = 'background:radial-gradient(ellipse at 50% 20%,#1c1330f2 0%,#080a14fa 70%,#04050afc 100%);z-index:65;overflow:auto;padding:12px';
    document.body.appendChild(lobbyEl);
  }

  syncActiveHeroToRoster();
  let step = startStep; // 'login' | 'roster' | 'create'
  let roster = loadAccountRoster();
  let selectedId = (meta.activeCharId && roster.some(c => c.id === meta.activeCharId)) ? meta.activeCharId : (roster[0]?.id || null);
  let createName = '';
  let createClass = 'warrior';
  let loginErr = '';
  let loginBusy = false;
  let heroes = null, heroesBusy = false, heroesErr = false; // { classe: nível } no mundo online
  const share = () => { if (account.token) syncRoster().catch(() => {}); }; // avisa os outros aparelhos
  const onLv = cls => heroes?.[cls] ? `<span style="font-size:11px;color:#7dd3fc">🌐 ${tr('Nível')} ${heroes[cls]}</span>` : '';

  const ensureSelected = () => {
    roster = loadAccountRoster();
    if (!roster.some(c => c.id === selectedId)) selectedId = roster[0]?.id || null;
  };

  const render = () => {
    stopStage3D();
    ensureSelected();

    // ---------- PASSO 1: PORTAL DE LOGIN & SENHA  ----------
    if (step === 'login') {
      const savedUser = '';
      const savedList = readSavedUsers();
      const savedChips = savedList.length
        ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #c89b3c33">
            <div style="font-size:11px;opacity:.75;margin-bottom:6px">Contas recentes neste aparelho</div>
            <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap">
              ${savedList.map(u => `<button type="button" data-pickacc="${escHtml(u)}" class="alt" style="font-size:12px;padding:6px 11px">👤 ${escHtml(u)}</button>`).join('')}
            </div>
          </div>`
        : '';
      lobbyEl.innerHTML = `<div style="width:min(440px,94vw);margin:auto;background:linear-gradient(175deg,#121526f5,#090b14fa);border:2px solid #c89b3caa;border-radius:16px;padding:20px;box-shadow:0 0 42px #c89b3c28,inset 0 0 24px #000c;text-align:center;color:#f3e8d2">
        <div style="font-size:11px;letter-spacing:3px;color:#c89b3c;text-transform:uppercase;margin-bottom:4px">Portal dos Cinco Reinos</div>
        <h1 style="margin:0 0 4px;font-size:28px;background:linear-gradient(180deg,#fff3c4,#c89b3c);-webkit-background-clip:text;-webkit-text-fill-color:transparent">⚔️ Reino Arcano</h1>
        <p class="small" style="margin:0 0 14px;opacity:.85">Entre com sua conta online para acessar o <b>Salão dos Heróis</b></p>
        ${account.token ? `<div style="display:grid;gap:6px;margin-bottom:12px;padding:10px;border-radius:10px;background:#0c1626cc;border:1px solid #7dd3fc55"><div style="font-size:13px">☁️ ${tr('Você está na conta')} <b translate="no">${escHtml(account.user)}</b></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" id="lbstay" style="padding:9px;margin:0">👥 ${tr('Personagens')}</button><button type="button" id="lbout" class="alt" style="padding:9px;margin:0">🚪 ${tr('Sair desta conta')}</button></div></div>` : ''}
        <form id="lbform" style="display:grid;gap:10px;text-align:left">
          <label style="font-size:12px;color:#e2d5b5">Usuário da Conta (3–16 letras, números ou _)
            <input id="lbuser" type="text" autocomplete="username" maxlength="16" value="${escHtml(savedUser)}" placeholder="Ex.: joaovctn" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid #c89b3c66;background:#070912;color:#fff;font-size:14px">
          </label>
          <label style="font-size:12px;color:#e2d5b5">Senha (mín. 8 caracteres)
            <input id="lbpass" type="password" autocomplete="current-password" maxlength="128" placeholder="••••••••" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid #c89b3c66;background:#070912;color:#fff;font-size:14px">
          </label>
          ${loginErr ? `<div style="color:#f87171;font-size:12px;padding:6px 10px;border-radius:8px;background:#450a0aaa;border:1px solid #ef444466">${escHtml(loginErr)}</div>` : ''}
          ${loginBusy ? `<div style="color:#fde68a;font-size:12px;padding:6px 10px;border-radius:8px;background:#422006aa;border:1px solid #f59e0b66">⏳ Conectando ao servidor (pode levar até 45 s se ele estiver acordando)...</div>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
            <button type="submit" id="lblogin" ${loginBusy ? 'disabled' : ''} style="padding:11px;font-weight:700;background:linear-gradient(135deg,#b45309,#7c2d12);border:1.5px solid #f59e0b;border-radius:10px;color:#fff;cursor:pointer">🔑 Entrar</button>
            <button type="button" id="lbreg" ${loginBusy ? 'disabled' : ''} style="padding:11px;font-weight:700;background:linear-gradient(135deg,#312e81,#1e1b4b);border:1.5px solid #818cf8;border-radius:10px;color:#fff;cursor:pointer">✨ Criar Conta</button>
          </div>
          <button type="button" id="lbforgot" class="alt" style="padding:7px;font-size:12px;background:none;border:0;text-decoration:underline">${tr('Esqueci a senha')}</button>
          <button type="button" id="lboffline" ${loginBusy ? 'disabled' : ''} class="alt" style="padding:8px;font-size:12px;margin-top:2px;opacity:.85">🎮 Jogar Offline (sem conta online)</button>
        </form>
        ${savedChips}
        <p class="small" style="margin:12px 0 0;opacity:.8">${tr('Ao criar a conta você aceita os termos e a privacidade.')}</p><div id="lblegal"></div>
      </div>`;
      lobbyEl.querySelector('#lblegal').append(legalLinks());
      lobbyEl.querySelector('#lbforgot').onclick = () => openForgot(lobbyEl.querySelector('#lbuser').value.trim(), r => { rememberUsername(r.username); if (r.swapped) { reopen('roster'); return; } step = 'roster'; heroes = null; render(); syncAccountBadge(); });

      const doAuth = async isRegister => {
        const u = sanitizeHeroName(lobbyEl.querySelector('#lbuser')?.value || '').trim();
        const p = String(lobbyEl.querySelector('#lbpass')?.value || '');
        if (!/^[A-Za-z0-9_]{3,16}$/.test(u)) { loginErr = 'Usuário: 3 a 16 letras, números ou _ (sem espaços).'; render(); return; }
        if (p.length < 8 || p.length > 128) { loginErr = 'A senha deve ter entre 8 e 128 caracteres.'; render(); return; }
        loginBusy = true; loginErr = ''; render();
        try {
          const r = await Promise.race([
            login(u, p, isRegister),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 45000))
          ]);
          rememberUsername(u); loginBusy = false; await firstCode(r, p); if (r.swapped) { reopen('roster'); return; }
          loginBusy = false; step = 'roster'; render(); return;
        } catch (err) {
          // v59.7 segurança: NUNCA faz fallback silencioso criando conta local em erro 401/409/400!
          loginBusy = false;
          const msg = String(err?.message || '');
          if (msg === 'timeout' || /Failed to fetch|NetworkError|Load failed/i.test(msg)) {
            loginErr = 'Servidor indisponível no momento. Tente novamente ou clique em "Jogar Offline".';
          } else {
            loginErr = msg || 'Usuário ou senha inválidos.';
          }
          render();
        }
      };

      const stay = lobbyEl.querySelector('#lbstay'), out = lobbyEl.querySelector('#lbout'); if (stay) stay.onclick = () => { step = 'roster'; render(); }; if (out) out.onclick = () => { logout(); heroes = null; loginErr = ''; render(); lobbyEl.querySelector('#lbuser').value = ''; syncAccountBadge(); };
      lobbyEl.querySelector('#lbform').onsubmit = e => { e.preventDefault(); doAuth(false); };
      lobbyEl.querySelector('#lbreg').onclick = () => doAuth(true);
      lobbyEl.querySelector('#lboffline').onclick = () => {
        if (playAsGuest()) { reopen('roster'); return; }
        step = 'roster';
        render();
      };
      lobbyEl.querySelectorAll('[data-pickacc]').forEach(btn => {
        btn.onclick = () => {
          const inp = lobbyEl.querySelector('#lbuser');
          if (inp) { inp.value = btn.dataset.pickacc; lobbyEl.querySelector('#lbpass')?.focus(); }
        };
      });
      return;
    }

    // ---------- PASSO 2: SALÃO DOS HERÓIS 3D (SELEÇÃO DE PERSONAGEM) ----------
    if (step === 'roster') {
      const sel = roster.find(c => c.id === selectedId) || roster[0];
      const cls = heroClassById(sel?.heroClass || 'mage');
      const accLabel = account.user ? `☁️ ${account.user}` : `⚔️ ${tr('Sem conta')}`;

      lobbyEl.innerHTML = `<div class="lb-card" style="width:min(900px,96vw);margin:auto;background:linear-gradient(170deg,#121426f5,#080a14fa);border:2px solid #c89b3caa;border-radius:16px;padding:16px;box-shadow:0 0 48px #000d;color:#f3e8d2">
        <div class="lb-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1px solid #c89b3c44;padding-bottom:10px;margin-bottom:12px">
          <div>
            <div class="lb-over" style="font-size:10px;letter-spacing:2.5px;color:#c89b3c;text-transform:uppercase">Salão dos Heróis</div>
            <h2 style="margin:0;font-size:21px;color:#fef3c7">🏰 Escolha seu Personagem</h2>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span style="font-size:12px;padding:4px 10px;border-radius:99px;background:#1e293b;border:1px solid #c89b3c66">${escHtml(accLabel)}</span>
            ${account.token ? `<button id="lbmine" class="alt" style="font-size:12px;padding:5px 10px${hasCode() ? '' : ';border-color:#facc15;color:#fde68a'}">${hasCode() ? '👤' : '🔑'} ${tr('Minha conta')}</button>` : ''}
            <button id="lbchgacc" class="alt" style="font-size:12px;padding:5px 10px">🚪 Trocar de conta</button>
            <button id="lbopenmenu" class="alt" style="font-size:12px;padding:5px 10px">⚙️ Configurações</button>
          </div>
        </div>

        <div class="lb-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;align-items:start">
          <!-- Palco 3D Giratório -->
          <div class="lb-stage" style="text-align:center;background:radial-gradient(circle at 50% 42%,${cls.resourceColor}22,#070912ee 72%);border:1.5px solid ${cls.accent}66;border-radius:14px;padding:12px">
            <canvas id="lobbystage3d" width="240" height="270" style="height:min(270px,42vh);width:calc(min(270px,42vh) * 8 / 9);max-width:100%;border-radius:10px;cursor:grab"></canvas>
            ${sel ? `<div style="margin-top:6px">
              <div style="font-size:11px;color:#fde68a">${escHtml(sel.title || '<Aventureiro de Valdória>')}</div>
              <div style="font-size:20px;font-weight:800;color:#fff">${escHtml(sel.name)}</div>
              <div style="font-size:13px;color:${cls.accent};font-weight:700">${cls.icon} ${cls.name} · ${onLv(sel.heroClass) || `Nv ${sel.level}`}</div>
              <div style="font-size:11px;opacity:.8;margin-top:2px">📍 ${escHtml(sel.realm)} · Recurso: <b style="color:${cls.resourceColor}">${cls.resourceName}</b></div>
            </div>` : '<p class="small">Crie seu primeiro herói para entrar no Reino!</p>'}
          </div>

          <!-- 4 Slots de Personagens -->
          <div class="lb-list" style="display:grid;gap:8px">
            <div style="font-size:12px;color:#fde68a;font-weight:700">Personagens da Conta (${roster.length} / ${MAX_CHARACTERS})</div>
            ${account.token && !heroes && !heroesErr ? `<div style="font-size:12px;color:#7dd3fc">⏳ ${tr('Buscando seus personagens no servidor…')}</div>` : ''}${heroesErr ? `<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:#fca5a5"><span>${tr('Não consegui falar com o servidor. Seus personagens estão salvos lá.')}</span><button id="lbagain" class="alt" style="margin:0;padding:8px 12px;font-size:12px">${tr('Tentar de novo')}</button></div>` : ''}
            ${!account.token ? `<div style="font-size:12px;color:#fbbf24">${tr('Você está sem conta: estes personagens só existem neste aparelho.')}</div>` : ''}
            <div class="lb-rows" style="display:grid;gap:8px">${Array.from({ length: MAX_CHARACTERS }).map((_, idx) => {
              const ch = roster[idx];
              if (!ch) return '';
              const cCls = heroClassById(ch.heroClass);
              const active = ch.id === sel?.id;
              return `<div data-pick="${escHtml(ch.id)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;border:2px solid ${active ? cCls.resourceColor : '#334155'};background:${active ? 'linear-gradient(135deg,#1e1b38,#0f172a)' : '#0f172acc'};cursor:pointer">
                <div style="display:flex;align-items:center;gap:10px;text-align:left">
                  <span style="font-size:24px">${cCls.icon}</span>
                  <div>
                    <div style="font-weight:700;font-size:14px;color:#fff">${escHtml(ch.name)} ${onLv(ch.heroClass) || `<span style="font-size:11px;color:#fde68a">Nv ${ch.level}</span>`}</div>
                    <div style="font-size:11px;color:${cCls.accent}">${cCls.name} · ${escHtml(ch.realm)}</div>
                  </div>
                </div>
                <button data-del="${escHtml(ch.id)}" title="Excluir personagem" style="background:#450a0acc;border:1px solid #ef444466;color:#fca5a5;border-radius:8px;padding:5px 8px;font-size:12px;cursor:pointer">🗑️</button>
              </div>`;
            }).join('')}</div>

            <div class="lb-acts" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px">
              <button id="lbonline" ${sel ? '' : 'disabled'} style="grid-column:1/-1;padding:13px;font-size:16px;font-weight:800;letter-spacing:.5px;background:linear-gradient(135deg,#b45309,#991b1b);border:2px solid #facc15;border-radius:12px;color:#fff;cursor:pointer;box-shadow:0 4px 20px #b4530955">🌐 ENTRAR NO MUNDO ONLINE<br><small style="font:500 11px system-ui;opacity:.85">Um reino só, com todos os jogadores · progresso no servidor</small></button>
              <button id="lbcreate" ${roster.length >= MAX_CHARACTERS ? 'disabled' : ''} class="alt" style="padding:9px;font-weight:700">➕ Novo Personagem</button>
              <button id="lbswapcls" ${sel ? '' : 'disabled'} class="alt" style="padding:9px;font-weight:700">🎭 Trocar Classe</button>
              <button id="lbenter" ${sel ? '' : 'disabled'} class="alt" style="grid-column:1/-1;padding:9px;font-size:13px;font-weight:700">⚔️ Jogar sozinho</button>
            </div>
          </div>
        </div>
      </div>`;

      lobbyEl.querySelector('#lbchgacc').onclick = () => { step = 'login'; loginErr = ''; render(); };
      if (account.token && !heroes && !heroesBusy && !heroesErr) { heroesBusy = true; syncRoster().then(r => { if (!r) return; heroes = r; }).catch(() => { if (!account.token) { step = 'login'; loginErr = tr('Seu login não vale mais. Entre de novo.'); syncAccountBadge(); } else heroesErr = true; }).finally(() => { heroesBusy = false; if (!lobbyEl.hidden && step !== 'create') render(); }); } // quem manda na lista é o servidor
      const again = lobbyEl.querySelector('#lbagain'); if (again) again.onclick = () => { heroesErr = false; render(); };
      const mine = lobbyEl.querySelector('#lbmine'); if (mine) mine.onclick = () => openMyAccount(() => reopen('login'));
      lobbyEl.querySelector('#lbopenmenu').onclick = () => { const s = document.getElementById('setov'); document.getElementById('setbtn').click(); s.style.zIndex = 70; };
      lobbyEl.querySelectorAll('[data-pick]').forEach(el => {
        el.onclick = () => { selectedId = el.dataset.pick; render(); };
      });
      lobbyEl.querySelectorAll('[data-del]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation();
          const id = btn.dataset.del, who = roster.find(c => c.id === id); if (!confirm(`${tr('Excluir este personagem da sua lista?')} (${who?.name || ''})`)) return;
          roster = deleteCharacterFromRoster(roster, id); if (who) bury(id, 'sv_' + who.heroClass);
          saveAccountRoster(roster); share();
          if (selectedId === id) selectedId = roster[0]?.id || null;
          render();
        };
      });
      lobbyEl.querySelector('#lbcreate').onclick = () => { step = 'create'; createName = ''; render(); };
      lobbyEl.querySelector('#lbswapcls').onclick = () => {
        if (!sel) return;
        const order = HERO_CLASSES.map(c => c.id);
        const nextCls = order[(order.indexOf(sel.heroClass) + 1) % order.length];
        roster = updateCharacterInRoster(roster, sel.id, { heroClass: nextCls }).map(c => c.id === sel.id ? { ...c, blank: undefined, auto: undefined, id: c.auto ? 'ch_' + Date.now().toString(36) : c.id } : c); if (sel.auto) selectedId = roster.find(c => c.name === sel.name && c.heroClass === nextCls && !c.auto)?.id || selectedId;
        saveAccountRoster(roster); share();
        render();
      };
      const goIn = isOnline => {
        if (!sel) return;
        meta.activeCharId = sel.id;
        meta.heroName = sel.name;
        meta.activeTitle = sel.title || '';
        selectHeroClass(sel.heroClass, () => {
          gearLook?.(meta.eq || {}, meta.look || {});
          refreshLiveStats?.();
        });
        saveMeta();
        closeMmoLobby();
        online.entering = !!isOnline; Promise.resolve(enterWorldCb?.(sel)).then(() => isOnline ? startOnline(sel.heroClass) : true).then(ok => { if (!ok) openMmoLobby(account.token ? 'roster' : 'login'); }).finally(() => { online.entering = false; refreshClassSkillBar(); });
      };
      lobbyEl.querySelector('#lbenter').onclick = () => goIn(false);
      lobbyEl.querySelector('#lbonline').onclick = () => { if (!account.token) { loginErr = 'Entre com sua conta (ou crie uma) para jogar no mundo online.'; step = 'login'; render(); return; } goIn(true); };

      if (sel) startStage3D(lobbyEl.querySelector('#lobbystage3d'), sel.heroClass, sel.level);
      return;
    }

    // ---------- PASSO 3: FORJA DE HERÓI (CRIAR PERSONAGEM + ESCOLHER CLASSE) ----------
    const cls = heroClassById(createClass);
    lobbyEl.innerHTML = `<div style="width:min(880px,96vw);margin:auto;background:linear-gradient(170deg,#121426f5,#080a14fa);border:2px solid #c89b3caa;border-radius:16px;padding:16px;box-shadow:0 0 48px #000d;color:#f3e8d2">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1px solid #c89b3c44;padding-bottom:10px;margin-bottom:12px">
        <h2 style="margin:0;font-size:20px;color:#fef3c7">✨ Forja de Herói · Criar Personagem</h2>
        <button id="lbback" class="alt" style="font-size:12px;padding:6px 12px">← Voltar ao Salão</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;align-items:start">
        <div style="text-align:center;background:radial-gradient(circle at 50% 42%,${cls.resourceColor}22,#070912ee 72%);border:1.5px solid ${cls.accent}66;border-radius:14px;padding:12px">
          <canvas id="lobbystage3d" width="220" height="250" style="width:220px;height:250px;max-width:100%;border-radius:10px"></canvas>
          <div style="font-size:16px;font-weight:800;color:${cls.accent};margin-top:4px">${cls.icon} ${cls.name}</div>
          <div style="font-size:11px;opacity:.85;margin-top:2px">${cls.passive}</div>
        </div>

        <div style="display:grid;gap:10px;text-align:left">
          <label style="font-size:12px;color:#fde68a;font-weight:700">Nome do Personagem
            <input id="lbnewname" type="text" maxlength="18" value="${escHtml(createName)}" placeholder="Ex.: Kael, Arthas, Morgoth..." style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border-radius:10px;border:1.5px solid #c89b3c88;background:#070912;color:#fff;font-size:15px">
          </label>
          <div style="font-size:12px;color:#fde68a;font-weight:700">Escolha sua Classe:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            ${HERO_CLASSES.map(c => {
              const active = c.id === createClass, had = heroes?.[c.id];
              return `<button type="button" data-newcls="${c.id}" style="text-align:left;padding:9px;border-radius:10px;border:2px solid ${active ? c.resourceColor : '#334155'};background:${active ? 'linear-gradient(150deg,#1e1b38,#0f172a)' : '#0f172acc'};color:#fff;cursor:pointer">
                <div style="font-weight:700;font-size:14px">${c.icon} ${c.name}${had ? ` <span style="font-size:10px;color:#7dd3fc">🌐 ${tr('Nível')} ${had}</span>` : ''}</div>
                <div style="font-size:10px;color:${c.accent}">${c.resourceName} · ${c.role}</div>
              </button>`;
            }).join('')}
          </div>
          <div style="font-size:11px;background:#0b1020cc;border:1px solid #334155;border-radius:10px;padding:8px">
            <b style="color:#fde68a">Habilidades (${cls.name}):</b>
            <div style="margin-top:4px;display:grid;gap:3px">${cls.skills.map(s => `<div>${s.icon} <b>${s.name}</b> — <span style="opacity:.8">${s.desc}</span></div>`).join('')}</div>
          </div>
          <button id="lbdocreate" style="padding:12px;font-size:15px;font-weight:800;background:linear-gradient(135deg,${cls.resourceColor},#1e1b4b);border:2px solid ${cls.accent};border-radius:12px;color:#fff;cursor:pointer">✨ Criar ${cls.name}</button>
        </div>
      </div>
    </div>`;

    const nameInp = lobbyEl.querySelector('#lbnewname');
    nameInp.oninput = () => { createName = nameInp.value; };
    lobbyEl.querySelector('#lbback').onclick = () => { step = 'roster'; render(); };
    lobbyEl.querySelectorAll('[data-newcls]').forEach(b => {
      b.onclick = () => { createName = nameInp.value; createClass = b.dataset.newcls; render(); };
    });
    lobbyEl.querySelector('#lbdocreate').onclick = () => {
      const nm = sanitizeHeroName(nameInp.value);
      if (!isValidHeroName(nm)) {
        toast('⚠️ Nome inválido', 'Digite um nome entre 2 e 18 letras.');
        return;
      }
      const rec = createCharacterRecord({
        name: nm,
        heroClass: createClass,
        level: 1,
        title: '<Aventureiro de Valdória>'
      });
      const res = addCharacterToRoster(roster, rec);
      if (!res.ok) {
        toast('⚠️ Salão cheio', 'Exclua um personagem para liberar um slot.');
        return;
      }
      roster = res.roster.filter(c => !c.blank); // o herói de enfeite sai assim que existe um de verdade
      saveAccountRoster(roster); share();
      selectedId = rec.id;
      step = 'roster';
      render();
    };
    startStage3D(lobbyEl.querySelector('#lobbystage3d'), createClass, 1);
  };

  lobbyEl.hidden = false;
  render();
}
