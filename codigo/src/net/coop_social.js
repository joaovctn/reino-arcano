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

export function onIncomingCoopTrade(rawTrade, senderName) {
  const tr = sanitizeTradePayload(rawTrade);
  if (!tr) return false;
  const who = sanitizeChatText(senderName || 'Aliado');
  if (tr.kind === 'gold') {
    meta.gold = (meta.gold || 0) + tr.amount;
    saveMeta();
    sound.pickup?.();
    banner(`🤝 ${who} enviou +${tr.amount} 🪙 Ouro para você!`, 3.4);
    pushChat('Sistema', `${who} enviou +${tr.amount} Ouro.`, false);
    return true;
  }
  if (tr.kind === 'jewel') {
    meta.jewels ??= { bless: 0, soul: 0 };
    meta.jewels[tr.jewelKind] = (meta.jewels[tr.jewelKind] || 0) + tr.amount;
    saveMeta();
    sound.pickup?.();
    const label = tr.jewelKind === 'soul' ? '🟣 Jóia(s) da Alma' : '🔷 Jóia(s) da Bênção';
    banner(`🤝 ${who} enviou +${tr.amount} ${label}!`, 3.4);
    pushChat('Sistema', `${who} enviou +${tr.amount} ${label}.`, false);
    return true;
  }
  if (tr.kind === 'item') {
    meta.bag ??= [];
    if (meta.bag.length >= 60) {
      toast('🎒 Mochila cheia', `${who} tentou enviar ${tr.item.name}, mas sua mochila está cheia!`);
      return false;
    }
    meta.bag.push(tr.item);
    saveMeta();
    sound.perk?.();
    banner(`🤝 ${who} enviou [${itemDisplayName(tr.item)}] para sua mochila!`, 3.8);
    pushChat('Sistema', `${who} enviou ${itemDisplayName(tr.item)}.`, false);
    return true;
  }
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
  const bag = meta.bag || [];
  const gold = meta.gold || 0;
  const bless = meta.jewels?.bless || 0;
  const soul = meta.jewels?.soul || 0;

  tradeModal.innerHTML = `<div class="mmo-card" style="width:min(540px,95vw);max-height:86vh;overflow:auto;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0">🤝 Troca Direta com Aliados</h2>
      <span class="gold">🪙 ${gold} · 🔷 ${bless} · 🟣 ${soul}</span>
    </div>
    <p class="small">${coop.on ? 'Envie Ouro, Jóias ou Equipamentos da sua mochila diretamente para o seu grupo conectado!' : 'Conecte-se em uma sala Cooperativa (menu 👥 Cooperativo) para enviar itens e Ouro aos seus amigos.'}</p>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;margin:10px 0">
      <button id="trgold" class="alt" ${!coop.on || gold < 100 ? 'disabled' : ''}>🪙 Enviar 100 Ouro</button>
      <button id="trbless" class="alt" ${!coop.on || bless < 1 ? 'disabled' : ''}>🔷 Enviar 1 Bênção</button>
      <button id="trsoul" class="alt" ${!coop.on || soul < 1 ? 'disabled' : ''}>🟣 Enviar 1 Alma</button>
    </div>
    <h3 class="mmo-sec">🎒 Enviar Equipamento da Mochila (${bag.length})</h3>
    <div id="trbag" style="display:grid;gap:6px;margin:8px 0;max-height:200px;overflow:auto"></div>
    <div class="row" style="justify-content:space-between">
      <button id="trchat" class="alt">💬 Abrir Chat de Grupo</button>
      <button id="trclose" class="alt">Fechar</button>
    </div>
  </div>`;

  const bagBox = tradeModal.querySelector('#trbag');
  if (!bag.length) {
    const p = document.createElement('p'); p.className = 'small'; p.textContent = 'Sua mochila está vazia.';
    bagBox.appendChild(p);
  } else {
    bag.forEach((it, idx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:#111420;border-radius:8px;border:1px solid #c89b3c44';
      const lbl = document.createElement('span');
      lbl.textContent = itemDisplayName(it);
      const btn = document.createElement('button');
      btn.className = 'alt';
      btn.style.padding = '4px 10px';
      btn.textContent = 'Enviar';
      btn.disabled = !coop.on;
      btn.onclick = () => {
        if (!coop.on) return;
        const payload = sanitizeTradePayload({ kind: 'item', item: it });
        if (!payload) return;
        meta.bag.splice(idx, 1);
        saveMeta();
        coopSend({ trade: payload });
        sound.perk?.();
        toast('🤝 Item Enviado', `${itemDisplayName(it)} enviado para o grupo!`);
        openTradeModal();
      };
      row.append(lbl, btn);
      bagBox.appendChild(row);
    });
  }

  tradeModal.querySelector('#trgold').onclick = () => {
    if (!coop.on || (meta.gold || 0) < 100) return;
    meta.gold -= 100; saveMeta();
    coopSend({ trade: { kind: 'gold', amount: 100 } });
    toast('🤝 Ouro Enviado', '100 Ouro enviados ao grupo!');
    openTradeModal();
  };
  tradeModal.querySelector('#trbless').onclick = () => {
    if (!coop.on || (meta.jewels?.bless || 0) < 1) return;
    meta.jewels.bless--; saveMeta();
    coopSend({ trade: { kind: 'jewel', jewelKind: 'bless', amount: 1 } });
    toast('🤝 Jóia Enviada', '1 Jóia da Bênção enviada ao grupo!');
    openTradeModal();
  };
  tradeModal.querySelector('#trsoul').onclick = () => {
    if (!coop.on || (meta.jewels?.soul || 0) < 1) return;
    meta.jewels.soul--; saveMeta();
    coopSend({ trade: { kind: 'jewel', jewelKind: 'soul', amount: 1 } });
    toast('🤝 Jóia Enviada', '1 Jóia da Alma enviada ao grupo!');
    openTradeModal();
  };
  tradeModal.querySelector('#trchat').onclick = () => { tradeModal.hidden = true; openPartyChatModal(); };
  tradeModal.querySelector('#trclose').onclick = () => { tradeModal.hidden = true; };
  tradeModal.hidden = false;
}
