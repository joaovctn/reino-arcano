// Troca Direta (Itens, Ouro e Jóias) + Chat de Grupo seguro no Cooperativo (v49.0 — Onda C #10).
// @imports-begin
import { coop, coopSend } from './coop.js';
import { savedName } from '../meta/leaderboard.js';
import { meta, saveMeta } from '../meta/talents.js';
import { itemDisplayName } from '../meta/gear_mmo.js';
import { toast } from '../meta/achievements.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { QUICK_CHAT_MSGS, sanitizeChatText, sanitizeTradePayload } from './coop_social_calc.js';
// @imports-end
// Toda entrada vinda da rede passa por coop_social_calc.js e só entra na tela via textContent (zero XSS!).

const chatHistory = [];
let chatModal = null;
let tradeModal = null;

function pushChat(who, text, isSelf = false) {
  const clean = sanitizeChatText(text);
  if (!clean) return;
  const sender = sanitizeChatText(who || 'Mago').slice(0, 18) || 'Mago';
  chatHistory.push({ who: sender, text: clean, isSelf, t: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  if (chatHistory.length > 35) chatHistory.shift();
  if (chatModal && !chatModal.hidden) renderChatList();
}

export function onIncomingCoopChat(rawText, senderName) {
  const clean = sanitizeChatText(rawText);
  if (!clean) return;
  pushChat(senderName || 'Aliado', clean, false);
  sound.pickup?.();
  toast(`💬 ${sanitizeChatText(senderName || 'Aliado')}`, clean);
}

// Troca P2P desativada por segurança (v59.7): sem servidor autoritativo, P2P permite duplicação de itens/ouro.
export const P2P_TRADE_DISABLED = true;

export function onIncomingCoopTrade(_rawTrade, _senderName) {
  return false;
}

export function sendPartyChat(text) {
  const clean = sanitizeChatText(text);
  if (!clean) return false;
  const me = savedName() || 'Você';
  pushChat(me, clean, true);
  if (coop.on) coopSend({ chat: clean });
  return true;
}

function renderChatList() {
  const list = chatModal?.querySelector('#pchatlog');
  if (!list) return;
  list.textContent = '';
  if (!chatHistory.length) {
    const empty = document.createElement('p');
    empty.className = 'small';
    empty.textContent = 'Nenhuma mensagem ainda. Use os botões rápidos ou digite abaixo!';
    list.appendChild(empty);
    return;
  }
  for (const m of chatHistory) {
    const row = document.createElement('div');
    row.style.cssText = 'padding:4px 8px;border-radius:6px;margin-bottom:4px;background:' + (m.isSelf ? '#1e293b' : '#18181b');
    const head = document.createElement('span');
    head.style.cssText = 'color:' + (m.isSelf ? '#38bdf8' : '#facc15') + ';font-weight:700;margin-right:6px';
    head.textContent = `[${m.t}] ${m.who}:`;
    const body = document.createElement('span');
    body.textContent = m.text; // textContent: 100% seguro contra XSS!
    row.append(head, body);
    list.appendChild(row);
  }
  list.scrollTop = list.scrollHeight;
}

export function openPartyChatModal() {
  if (!chatModal) {
    chatModal = document.createElement('div');
    chatModal.id = 'pchatov';
    chatModal.className = 'overlay';
    chatModal.hidden = true;
    document.body.appendChild(chatModal);
  }
  chatModal.innerHTML = `<div class="mmo-card" style="width:min(520px,95vw);max-height:86vh;display:flex;flex-direction:column;gap:8px;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2 style="margin:0">💬 Chat de Grupo (${coop.on ? '🟢 Conectado' : '⚪ Local'})</h2>
      <button id="pchtrade" class="alt" style="padding:5px 10px">🤝 Troca Direta</button>
    </div>
    <div id="pchatlog" style="height:190px;overflow:auto;background:#0a0b12;border:1px solid #c89b3c44;border-radius:8px;padding:8px;font-size:13px"></div>
    <div style="display:flex;gap:5px;flex-wrap:wrap">${QUICK_CHAT_MSGS.map((m, i) => `<button class="alt" data-qc="${i}" style="padding:4px 8px;font-size:11px">${m}</button>`).join('')}</div>
    <div style="display:flex;gap:6px">
      <input id="pchatinp" maxlength="120" placeholder="Digite sua mensagem para o grupo..." style="flex:1">
      <button id="pchatsend">Enviar</button>
    </div>
    <div class="row"><button id="pchatclose" class="alt">Fechar</button></div>
  </div>`;
  renderChatList();
  for (const b of chatModal.querySelectorAll('[data-qc]')) {
    b.onclick = () => sendPartyChat(QUICK_CHAT_MSGS[+b.dataset.qc]);
  }
  const inp = chatModal.querySelector('#pchatinp');
  const sendNow = () => { if (sendPartyChat(inp.value)) inp.value = ''; };
  chatModal.querySelector('#pchatsend').onclick = sendNow;
  inp.onkeydown = e => { if (e.key === 'Enter') sendNow(); };
  chatModal.querySelector('#pchtrade').onclick = () => { chatModal.hidden = true; openTradeModal(); };
  chatModal.querySelector('#pchatclose').onclick = () => { chatModal.hidden = true; };
  chatModal.hidden = false;
}

export function openTradeModal() {
  if (!tradeModal) {
    tradeModal = document.createElement('div');
    tradeModal.id = 'tradeov';
    tradeModal.className = 'overlay';
    tradeModal.hidden = true;
    document.body.appendChild(tradeModal);
  }
  const gold = meta.gold || 0;
  const bless = meta.jewels?.bless || 0;
  const soul = meta.jewels?.soul || 0;

  tradeModal.innerHTML = `<div class="mmo-card" style="width:min(540px,95vw);max-height:86vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">🤝 Troca Direta (Temporariamente Desativada)</h2>
      <span class="gold">🪙 ${gold} · 🔷 ${bless} · 🟣 ${soul}</span>
    </div>
    <p class="small" style="color:#fca5a5">Por segurança contra duplicação de itens e ouro, a troca direta P2P foi desativada até a ativação da economia autoritativa no servidor. O Chat de Grupo continua 100% ativo.</p>
    <div class="row" style="justify-content:space-between;margin-top:12px">
      <button id="trchat" class="alt">💬 Abrir Chat de Grupo</button>
      <button id="trclose" class="alt">Fechar</button>
    </div>
  </div>`;

  tradeModal.querySelector('#trchat').onclick = () => { tradeModal.hidden = true; openPartyChatModal(); };
  tradeModal.querySelector('#trclose').onclick = () => { tradeModal.hidden = true; };
  tradeModal.hidden = false;
}
