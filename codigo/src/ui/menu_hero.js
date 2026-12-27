// Tela inicial: o seu herói, com o retrato da última vez que você abriu a mochila, e um toque para voltar ao reino.
// @imports-begin
import { portrait } from '../online/hero_shot.js';
import { account } from '../meta/account.js';
import { tr } from './i18n.js';
import { continueHero } from './mmo_lobby.js';
// @imports-end
const NAME = { warrior: ['⚔️', 'Guerreiro'], archer: ['🏹', 'Arqueiro'], mage: ['🧙', 'Mago'], dark_mage: ['💀', 'Necromante'] };
export function drawMenuHero() {
  const b = document.getElementById('continueon'), p = portrait(); if (!b) return; b.hidden = !p || !account.token; if (b.hidden) return; b.replaceChildren(); const [ic, cls] = NAME[p.cls] || NAME.warrior, el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const pic = el('img', 'mh-pic'); pic.alt = ''; pic.src = p.img; const t = el('div', 'mh-text'), n = el('strong', '', p.name); n.translate = false; t.append(el('small', '', tr('De volta ao reino')), n, el('span', '', `${ic} ${tr(cls)} · ${tr('Nível')} ${p.lv}`)); b.append(pic, t, el('em', '', `⚔️ ${tr('Continuar')}`)); b.onclick = () => continueHero(p.cls);
}
