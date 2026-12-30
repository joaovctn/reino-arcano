// Remapeamento de teclas (magias) e botões do controle — tela em Configurações.
// @imports-begin
import { DEFAULT_KEYS, DEFAULT_PAD, KEY_ROW, PAD_ACTIONS, keyLabel, padButton, padLabel, saveSettings, settings, spellKey } from '../core/settings.js';
import { SPELLS } from '../magic/spells.js';
import { $ } from '../core/util.js';
import { tr } from './i18n.js';
import { RESERVED_CODES } from '../core/keymap.js';
import { barKeyOrder, openHotbarEditor } from './hotbar.js';
import { getActiveHeroClass } from '../magic/class_skills.js';
import { openSkillOrder } from './skill_order.js';
// @imports-end
// Clicou num botão da lista → a próxima tecla (ou botão do controle) vira a nova ligação.
// Se a tecla já era de outra magia, as duas trocam — nunca ficam duas magias na mesma tecla.
let capturing = null; // { kind: 'key' | 'pad', id }
let captureMsg = ''; // aviso transitório (ex.: tecla reservada)
let pollToken = 0;
// Teclas que o jogo já usa para outra coisa (mover, câmera, montaria, runas…): remapear
// uma magia para elas faria as duas coisas ao mesmo tempo. Digit1–Digit9 ficam livres:
// o conflito com a escolha de perk (1/2/3) já existia antes do remapeamento.
const RESERVED = RESERVED_CODES; // a lista vive no mapa do teclado (core/keymap.js)
export function renderKeybinds() {
  const kb = $('keybinds'); if (!kb) return;
  // As magias seguem a ordem da barra (1 2 3 … 0 - =): trocar o número é trocar o lugar. Só o que fica fora da barra tem tecla própria.
  const loose = SPELLS.filter(s => s.id in DEFAULT_KEYS && !barKeyOrder().includes(s.id) && spellKey(s.id));
  kb.innerHTML = `<p class="hint" style="margin:0 0 8px">${tr('As magias seguem a ordem da barra: a primeira é a tecla 1, a segunda a 2, e assim até 0, - e =. Para trocar o número de uma magia, mude o lugar dela na barra.')}</p><div class="row"><button class="alt" id="bindbar">⚙️ ${tr('Mudar a ordem das magias')}</button></div>` + loose.map(s =>
    `<div class="row" style="justify-content:space-between"><span>${s.icon} ${tr(s.name)}</span><button class="alt" data-spell="${s.id}">${capturing?.kind === 'key' && capturing.id === s.id ? (captureMsg || tr('aperte uma tecla…')) : keyLabel(spellKey(s.id))}</button></div>`).join('');
  for (const b of kb.querySelectorAll('button[data-spell]')) b.onclick = () => { capturing = { kind: 'key', id: b.dataset.spell }; captureMsg = ''; renderKeybinds(); };
  kb.querySelector('#bindbar').onclick = () => { $('setov').hidden = true; if (getActiveHeroClass().id === 'mage') openHotbarEditor(); else openSkillOrder(); }; // as outras classes trocam as técnicas de 1 a 5 de lugar
  const pb = $('padbinds');
  pb.innerHTML = PAD_ACTIONS.map(([id, label]) =>
    `<div class="row" style="justify-content:space-between"><span>${tr(label)}</span><button class="alt" data-pad="${id}">${capturing?.kind === 'pad' && capturing.id === id ? tr('aperte um botão…') : padLabel(padButton(id))}</button></div>`).join('');
  for (const b of pb.querySelectorAll('button')) b.onclick = () => { capturing = { kind: 'pad', id: b.dataset.pad }; captureMsg = ''; renderKeybinds(); pollPad(++pollToken, performance.now()); };
  const help = $('padhelp');
  if (help) help.textContent = tr('🎮 Controle: analógicos andam e olham') + ' · ' + PAD_ACTIONS.map(([id, label]) => `${padLabel(padButton(id))} ${tr(label).toLowerCase()}`).join(' · ');
  const reset = $('bindreset');
  if (reset && !reset._bound) {
    reset._bound = true;
    reset.onclick = () => { settings.keys = { ...DEFAULT_KEYS }; settings.pad = { ...DEFAULT_PAD }; saveSettings(); renderKeybinds(); };
  }
}
addEventListener('keydown', e => {
  if (!capturing || capturing.kind !== 'key') return;
  if ($('setov').hidden) { capturing = null; captureMsg = ''; renderKeybinds(); return; } // fechou Configurações no meio da captura: não rouba a próxima tecla do jogo
  if (e.code === 'Escape') { capturing = null; captureMsg = ''; renderKeybinds(); return; }
  if (RESERVED.has(e.code) || KEY_ROW.includes(e.code)) { captureMsg = tr('⚠️ tecla reservada'); renderKeybinds(); return; } // tecla já tem outra função no jogo
  const id = capturing.id;
  for (const [other, code] of Object.entries(settings.keys)) if (code === e.code && other !== id) settings.keys[other] = spellKey(id);
  settings.keys[id] = e.code; capturing = null; captureMsg = ''; saveSettings(); renderKeybinds();
});
function pollPad(token, t0) {
  if (token !== pollToken || !capturing || capturing.kind !== 'pad') return;
  if ($('setov').hidden) { capturing = null; renderKeybinds(); return; } // fechou Configurações: para de ouvir o controle
  if (performance.now() - t0 > 10000) { capturing = null; renderKeybinds(); return; } // 10 s sem apertar nada: desiste
  const gp = navigator.getGamepads?.().find(g => g && g.connected);
  const pressed = gp?.buttons.findIndex(b => b.pressed) ?? -1;
  if (pressed >= 0) {
    const id = capturing.id;
    for (const [other, b] of Object.entries(settings.pad)) if (b === pressed && other !== id) settings.pad[other] = padButton(id); // troca, como nas teclas
    settings.pad[id] = pressed; capturing = null; saveSettings(); renderKeybinds(); return;
  }
  requestAnimationFrame(() => pollPad(token, t0));
}
