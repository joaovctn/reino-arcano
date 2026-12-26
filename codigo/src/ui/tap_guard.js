// Tocar abre, e fica aberto.
// Vários botões abrem painel já no encostar do dedo (assim funcionam com o outro dedo no joystick). Ao soltar, o navegador ainda
// manda um "click" para o que estiver embaixo do dedo NAQUELE momento: o painel recém-aberto. Caía no fundo e fechava o painel,
// ou acertava um botão dele sem querer. Por isso só parecia abrir com o botão apertado.
// Regra: o click só vale se terminou na mesma peça da tela (filha direta do body) onde o dedo encostou.
const rootOf = n => { while (n && n.parentNode && n.parentNode !== document.body) n = n.parentNode; return n; };
let from = null;
export const strayClick = (downRoot, upRoot, trusted, detail) => !!(trusted && detail > 0 && downRoot && upRoot && downRoot !== upRoot);
export function initTapGuard() {
  addEventListener('pointerdown', e => { from = rootOf(e.target); }, true);
  addEventListener('click', e => { if (strayClick(from, rootOf(e.target), e.isTrusted, e.detail)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
