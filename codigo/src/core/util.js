import * as THREE from 'three';
export * from './math.js';
export const $ = id => document.getElementById(id);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const WHITE = new THREE.Color(1, 1, 1);
export const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// remove itens de uma lista sem criar outra (menos lixo para o coletor de memória)
export function prune(list, ok) { for (let i = list.length - 1; i >= 0; i--) if (!ok(list[i])) list.splice(i, 1); }

// tamanho da tela guardado: ler innerWidth no meio do quadro pode forçar o navegador a refazer o layout (o HUD mexe em texto todo quadro). main.js atualiza uma vez por quadro.
export const view = { w: typeof innerWidth === 'number' ? innerWidth : 1, h: typeof innerHeight === 'number' ? innerHeight : 1 };
export function syncView() { view.w = innerWidth; view.h = innerHeight; }

// O HUD escreve os mesmos textos e os mesmos "escondido/visível" todo quadro (eram 37 mudanças inúteis na página por quadro, e cada uma
// manda o navegador recalcular estilo e posição). Aqui a escrita repetida vira nada: se o valor já é esse, a página não é tocada.
if (typeof Node !== 'undefined' && !Node.prototype.__lean) {
  Node.prototype.__lean = true;
  const text = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), hid = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
  Object.defineProperty(Node.prototype, 'textContent', { configurable: true, enumerable: text.enumerable, get: text.get, set(v) { const c = this.firstChild; if (c && c === this.lastChild && c.nodeType === 3 && c.data === (v == null ? '' : String(v))) return; text.set.call(this, v); } });
  if (hid?.set) Object.defineProperty(HTMLElement.prototype, 'hidden', { configurable: true, enumerable: hid.enumerable, get: hid.get, set(v) { if (typeof v === 'boolean' && this.hasAttribute('hidden') === v) return; hid.set.call(this, v); } });
}
