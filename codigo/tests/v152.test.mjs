// v152: Salão dos Heróis cabe no celular deitado; o lápis mora na barra de baixo e também troca os botões 6 e 7, sem repetir técnica
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), css = R('src/style.css'), cs = R('src/magic/class_skills.js'), so = R('src/ui/skill_order.js'), lob = R('src/ui/mmo_lobby.js');
test('no celular deitado o salão ocupa a tela, a lista rola por dentro e os botões ficam fora da rolagem', () => {
  const m = css.match(/@media \(orientation:landscape\) and \(max-height:540px\)\{[\s\S]*?\n\}/)[0]; assert.match(m, /\.lb-card\{height:calc\(100dvh - 12px\)/); assert.match(m, /\.lb-rows\{flex:1;min-height:0;overflow:auto/); assert.match(m, /\.lb-acts\{flex:none/);
  for (const c of ['lb-card', 'lb-head', 'lb-grid', 'lb-stage', 'lb-list', 'lb-rows', 'lb-acts']) assert.ok(lob.includes(`class="${c}"`), c);
});
test('a prévia do herói tem largura própria (a regra geral de canvas esticava para a coluna inteira)', () => { assert.match(lob, /id="lobbystage3d"[^>]*width:calc\(min\(270px,42vh\) \* 8 \/ 9\)/); });
test('o lápis saiu do meio da tela e mora na barra de baixo', () => { assert.ok(!/let padHtml = core \+ '<button id="mageed"/.test(cs)); assert.match(cs, /barHtml = '<button class="cedit" data-cedit="1"/); assert.match(css, /#classskillbar \.cedit\{position:absolute/); });
test('a mesma técnica não fica nos dois botões: equipar a que está no outro troca as duas', () => { assert.match(cs, /if \(slots\[other\] === b\.dataset\.eqSk\) slots\[other\] = was/); assert.match(cs, /if \(s\[0\] && s\[0\] === s\[1\]\) s\[1\] = null/); });
test('a tela de troca mostra os botões 6 e 7 e abre a loja da classe naquele botão', () => { assert.match(so, /openClassShopModal\(i\)/); assert.match(so, /so-slots/); });
