// Configurações do jogador, salvas no aparelho.
export const settings = { music: .5, sfx: 1, sens: 1, mouseSens: 1, invertY: false, gestureSens: 1, left: false, fps: false, visual: 'realista', postfx: 'cinema', uiScale: 1, touchScale: 1, fpsCap: 0, noCam: true, thirdPerson: true, aimHelp: true }; // v42.0: visual 3D realista adulto + modo sem câmera
try { Object.assign(settings, JSON.parse(localStorage.getItem('reino-config') || '{}')); } catch { /* primeira vez */ }
if (!settings.v42Vis) { settings.visual = 'realista'; settings.noCam = true; settings.v42Vis = true; try { localStorage.setItem('reino-config', JSON.stringify(settings)); } catch { /* ignora */ } }
export function saveSettings() { try { localStorage.setItem('reino-config', JSON.stringify(settings)); } catch { /* ignora */ } }
// ---------- remapeamento de teclas e botões (item 2) ----------
// Teclas das magias (antes fixas em player.js: Digit1–Digit9) e botões do controle (antes
// fixos em ui/access.js). O jogador troca na tela de Configurações; o que falta no save
// volta para o padrão — save antigo continua funcionando.
export const DEFAULT_KEYS = { meteor: 'Digit1', wave: 'Digit2', quake: 'Digit3', tornado: 'Digit4', storm: 'Digit5', ice: 'Digit6', shield: 'Digit7', blink: 'Digit8', roots: 'Digit9', pillar: 'Digit0', slash: 'KeyI', heal: 'KeyO', horizon: 'KeyR', rockfall: 'KeyP', spikes: 'KeyU', cataclysm: 'Minus', singularity: 'Equal', grab: 'F4' }; // Pilar de Pedra no 0 (item 29); Chuva de Pedras e Espinhos são só por gesto/barra (Q e E já têm função); Corte no I (tecla livre, não reservada)
export const DEFAULT_PAD = { jump: 0, meteor: 2, wave: 3, blink: 1, quake: 12, tornadoL: 14, tornadoR: 15, roots: 13, dash: 10, slash: 7, shield: 4, storm: 5, ice: 6, awaken: 11, map: 8, pause: 9 };
export const PAD_ACTIONS = [
  ['jump', 'Saltar'], ['meteor', 'Meteoro'], ['wave', 'Onda de choque'], ['blink', 'Teleporte'],
  ['quake', 'Terremoto'], ['tornadoL', 'Tornado (esquerda)'], ['tornadoR', 'Tornado (direita)'], ['roots', 'Raízes'],
  ['dash', 'Esquivar'], ['slash', 'Corte'], ['shield', 'Escudo (segurar)'], ['storm', 'Tempestade (segurar)'],
  ['ice', 'Nevasca (segurar)'], ['awaken', 'Despertar'], ['map', 'Mapa'], ['pause', 'Pausar']
];
settings.keys = { ...DEFAULT_KEYS, ...(settings.keys || {}) };
settings.pad = { ...DEFAULT_PAD, ...(settings.pad || {}) };
export const spellKey = id => settings.keys?.[id] || DEFAULT_KEYS[id];
export const padButton = action => typeof settings.pad?.[action] === 'number' ? settings.pad[action] : DEFAULT_PAD[action];
// escala da interface (0,8–1,3) e dos botões de toque (0,8–1,5): fora da faixa volta ao limite (item 14)
export const clampUiScale = v => Math.min(1.3, Math.max(.8, +v || 1));
export const clampTouchScale = v => Math.min(1.5, Math.max(.8, +v || 1));
// modo calmo automático (item 15): só na primeira abertura (calm ainda indefinido) e só
// quando o sistema pede redução de movimento. Quem já escolheu (ligado ou desligado) não é mexido.
export const shouldAutoCalm = (calm, reducedMotion) => calm === undefined && !!reducedMotion;
const KEY_NAMES = { Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps', Backspace: '⌫', Minus: '-', Equal: '=', Comma: ',', Period: '.' };
export function keyLabel(code) {
  if (!code) return '—';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→'];
export const padLabel = i => PAD_NAMES[i] ?? ('Botão ' + i);
