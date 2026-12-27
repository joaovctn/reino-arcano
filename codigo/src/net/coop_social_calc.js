// Lógica pura e sanitização de Troca Direta e Chat de Grupo no Cooperativo (v49.0 — Onda C #10).
// Sem Three.js / DOM — 100% testável no Node.

import { MMO_GEM_KEYS, MMO_SLOT_KEYS } from '../meta/gear_mmo.js';

export const QUICK_CHAT_MSGS = [
  '👑 Chefe aqui! Venham!',
  '✨ Drop Lendário!',
  '❤️ Preciso de Cura!',
  '🌋 Vamos ao Abismo!',
  '🩸 Vamos ao Castelo de Sangue!',
  '🤝 Bom jogo!'
];

export function sanitizeChatText(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 120);
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeTradePayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind;
  if (kind === 'gold') {
    const amount = Math.floor(Number(raw.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 50000) return null;
    return { kind: 'gold', amount };
  }
  if (kind === 'jewel') {
    const jewelKind = raw.jewelKind === 'soul' ? 'soul' : raw.jewelKind === 'bless' ? 'bless' : null;
    const amount = Math.floor(Number(raw.amount));
    if (!jewelKind || !Number.isFinite(amount) || amount < 1 || amount > 20) return null;
    return { kind: 'jewel', jewelKind, amount };
  }
  if (kind === 'item') {
    const it = raw.item;
    if (!it || typeof it !== 'object') return null;
    if (!MMO_SLOT_KEYS.includes(it.slot)) return null;
    const tier = Math.max(0, Math.min(5, Math.floor(Number(it.tier) || 0)));
    const rar = Math.max(0, Math.min(4, Math.floor(Number(it.rar) || 0)));
    const plus = Math.max(0, Math.min(15, Math.floor(Number(it.plus) || 0)));
    const reqLv = Math.max(1, Math.min(50, Math.floor(Number(it.reqLv) || 1)));
    const power = Math.max(0.5, Math.min(40, Number(it.power) || 1));
    const weaponStyle = ['staff', 'sword_1h', 'dual_sword', 'sword_shield', 'axe_2h', 'spear', 'bow', 'grimoire_orb'].includes(it.weaponStyle) ? it.weaponStyle : 'staff';
    const sockets = Math.max(0, Math.min(3, Math.floor(Number(it.sockets) || 0)));
    const gems = Array.isArray(it.gems) ? it.gems.filter(g => MMO_GEM_KEYS.includes(g)).slice(0, sockets) : [];
    const name = sanitizeChatText(String(it.name || 'Equipamento')).slice(0, 48) || 'Equipamento';
    return {
      kind: 'item',
      item: {
        id: 'tr_' + Math.random().toString(36).slice(2, 8),
        slot: it.slot,
        tier,
        rar,
        plus,
        reqLv,
        power,
        weaponStyle,
        sockets,
        gems,
        name,
        color: HEX_RE.test(it.color) ? it.color : '#242938',
        plate: HEX_RE.test(it.plate) ? it.plate : '#373e4c',
        trim: HEX_RE.test(it.trim) ? it.trim : '#c89b3c',
        rune: HEX_RE.test(it.rune) ? it.rune : '#60a5fa'
      }
    };
  }
  return null;
}
