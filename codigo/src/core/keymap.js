// Mapa único do teclado no computador: cada tecla faz UMA coisa, e tudo que aparece na tela (selo no botão, painel do F1)
// sai daqui. Puro, testado no Node. `sel` é o botão da tela que recebe o selo com a tecla.
export const KEYMAP = [
  { code: 'KeyB', id: 'bag', icon: '🎒', name: 'Mochila', win: 1, sel: '#quickbar [data-q="gear"]' },
  { code: 'KeyK', id: 'skills', icon: '🌳', name: 'Habilidades', win: 1, sel: '#quickbar [data-q="books"]' },
  { code: 'KeyJ', id: 'quests', icon: '📜', name: 'Missões', win: 1, sel: '#quickbar [data-q="quests"]' },
  { code: 'KeyM', id: 'map', icon: '🗺️', name: 'Mapa grande', win: 1, sel: '#quickmore [data-q="map"]' },
  { code: 'KeyT', id: 'worlds', icon: '🌀', name: 'Viajar entre reinos', win: 1, sel: '#quickbar [data-q="realms"]' },
  { code: 'KeyL', id: 'realm', icon: '⚜️', name: 'Menu do reino', win: 1, sel: '#onrealmbtn' },
  { code: 'KeyN', id: 'arsenal', icon: '⚔️', name: 'Trocar o tipo de arma', win: 1, sel: '#quickmore [data-q="arsenal"]' },
  { code: 'Comma', id: 'slots', icon: '⚙️', name: 'Escolher as magias da barra', win: 1, mage: 1, sel: '#hbgear' },
  { code: 'Period', id: 'more', icon: '✨', name: 'Mais opções', win: 1, sel: '#quickbar [data-q="more"]' },
  { code: 'KeyE', id: 'use', icon: '🗣️', name: 'Falar e coletar' },
  { code: 'KeyF', id: 'mount', icon: '🐎', name: 'Montar e descer', sel: '#quickmore [data-q="stables"]' },
  { code: 'KeyV', id: 'pet', icon: '🐾', name: 'Companheiro ataca', sel: '#petbtn' },
  { code: 'KeyQ', id: 'roll', icon: '💨', name: 'Rolar para escapar', sel: '#quickmore [data-q="dodge"]' },
  { code: 'KeyG', id: 'parry', icon: '🤺', name: 'Aparar o golpe', sel: '#quickmore [data-q="parry"]' },
  { code: 'KeyU', id: 'target', icon: '🎯', name: 'Trocar de alvo', other: 1, sel: '#quickmore [data-q="target"]' },
  { code: 'KeyH', id: 'charge', icon: '💥', name: 'Investida da montaria', sel: '#chargebtn' },
  { code: 'KeyZ', id: 'hp', icon: '🧪', name: 'Poção de vida', sel: '#potionbar [data-pk="hp"]' },
  { code: 'KeyX', id: 'mp', icon: '💧', name: 'Poção de energia', sel: '#potionbar [data-pk="mp"]' },
  { code: 'Home', id: 'portal', icon: '📜', name: 'Portal para a cidade', sel: '#potionbar [data-pk="portal"]' },
  { code: 'KeyC', id: 'camera', icon: '📷', name: 'Perto ou por trás do herói' },
  { code: 'KeyY', id: 'mark', icon: '📍', name: 'Marcar no mapa ou no inimigo', sel: '#quickmore [data-q="mark"]' },
  { code: 'F7', id: 'clip', icon: '🎥', name: 'Gravar 10 segundos', sel: '#clipbtn' },
  { code: 'F9', id: 'photo', icon: '📸', name: 'Modo foto', sel: '#photobtn' },
  { code: 'F1', id: 'help', icon: '⌨️', name: 'Ver todas as teclas', win: 1, sel: '#pchelp' }
];
// teclas fixas que não abrem nada: entram no painel e ficam proibidas para magia
export const FIXED = [['W A S D', 'Andar'], ['Mouse', 'Olhar em volta'], ['Botão esquerdo', 'Atacar (segure para continuar)'], ['Botão direito', 'Travar no inimigo da mira'], ['Shift', 'Correr'], ['Espaço', 'Pular e planar'], ['Tab', 'Soltar e prender a seta do mouse'], ['Alt (segurar)', 'Seta do mouse enquanto segura'], ['Enter', 'Conversar'], ['Esc', 'Fechar a janela ou pausar']];
export const FIXED_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'Tab', 'AltLeft', 'AltRight', 'Enter', 'Escape'];
export const RESERVED_CODES = new Set([...FIXED_CODES, ...KEYMAP.filter(k => !k.other).map(k => k.code)]);
// qual ação a tecla faz para esta classe (`other`: só quem não é mago; `mage`: só o mago)
export const keyAction = (code, cls) => KEYMAP.find(k => k.code === code && !(k.mage && cls !== 'mage') && !(k.other && cls === 'mage')) || null;
// posição da técnica na barra das outras classes: 1–5 base, 6–7 espaços, 8–9 supremas
export const classKey = code => { const n = /^Digit([1-9])$/.exec(code)?.[1]; if (!n) return null; return n <= 5 ? { kind: 'skill', i: n - 1 } : n <= 7 ? { kind: 'slot', i: n - 6 } : { kind: n === '8' ? 'supreme' : 'supreme2', i: 0 }; };
// a seta do mouse: janela aberta solta, janela fechada prende; Tab e Alt são escolha do jogador e ganham da janela
export const cursorStep = ({ win, locked, why }) => win && (locked || !why) ? { why: 'win', act: locked ? 'free' : '' } : !win && why === 'win' ? { why: '', act: 'lock' } : { why, act: '' };
