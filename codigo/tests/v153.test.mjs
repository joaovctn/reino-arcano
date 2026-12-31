import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAINS, CHAIN_FX, CHAIN_WINDOW, chainCast, chainHot, chainReset, chainsOf } from '../src/online/chain_hint.js';
import { HORIZON, TALES_AFTER, horizonTold } from '../src/online/chronicle.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v153: a lista de sequências do cliente é a mesma do servidor', () => {
  const cs = read('api/src/ReinoArcano.Api/World/Zone.Chain.cs'), found = [...cs.matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "(\w+)", ([\d.]+), "([^"]+)"(?:, "(\w+)")?\)/g)].map(m => ({ id: m[1], cls: m[2], first: m[3], then: m[4], mult: +m[5], name: m[6], fx: m[7] || '' }));
  assert.equal(found.length, 12); assert.deepEqual(CHAINS, found);
  assert.match(cs, /Now - m\.ChainT <= 5/); assert.equal(CHAIN_WINDOW, 5000);
  for (const c of CHAINS) if (c.fx) assert.ok(CHAIN_FX[c.fx], c.fx);
  for (const k of ['warrior', 'archer', 'mage', 'dark_mage']) assert.equal(chainsOf(k).length, 3);
});
test('v153: o botão da segunda técnica acende por 5 s e apaga ao ser usado', () => {
  chainReset(); chainCast('dark_mage', 'soul_drain', 1000);
  assert.equal(chainHot('shadow_lance', 1001), 'faminta'); assert.equal(chainHot('shadow_lance', 5999), 'faminta'); assert.equal(chainHot('shadow_lance', 6001), '');
  assert.equal(chainHot('shadow_nova', 1001), ''); // outra técnica não acende
  chainCast('dark_mage', 'soul_drain', 2000); chainCast('dark_mage', 'shadow_lance', 2500); assert.equal(chainHot('shadow_lance', 2600), ''); // usou: gastou o aviso
  chainReset(); chainCast('warrior', 'soul_drain', 0); assert.equal(chainHot('shadow_lance', 1), ''); // técnica de outra classe não abre nada
  // a mesma técnica fecha uma sequência e abre outra: Redemoinho → Impacto Sísmico → Golpe Pesado
  chainReset(); chainCast('warrior', 'whirlwind', 0); assert.equal(chainHot('seismic_slam', 100), 'terremoto'); chainCast('warrior', 'seismic_slam', 200); assert.equal(chainHot('seismic_slam', 300), ''); assert.equal(chainHot('heavy_cleave', 300), 'esmagar');
});
test('v153: o brilho está ligado nos botões das quatro classes e a lista aparece nas telas de técnicas', () => {
  assert.match(read('src/magic/class_skills.js'), /chainHot\(sk\.id, now\) \? ' chainhot'/); assert.match(read('src/ui/combat_pad.js'), /chainHot\(mageSkill\(id\), now\) \? 'chainhot'/);
  assert.match(read('src/online/world.js'), /chainCast\(online\.me\?\.cls, c\)/); assert.match(read('src/style.css'), /#l2cluster \.chainhot,#classskillbar \.chainhot,#spells \.sp\.chainhot/);
  assert.match(read('src/ui/skill_order.js'), /so-chains/); assert.match(read('src/ui/hotbar.js'), /chainsHtml\('mage'/);
});
test('v153: o Capitão só conta o que é cada colosso depois da missão certa', () => {
  const quests = Object.fromEntries(Object.keys(TALES_AFTER).map(id => [id, { name: id }]));
  for (const h of HORIZON) assert.ok(h.after in quests, h.after);
  assert.equal(horizonTold(quests, 'lobos').filter(h => h.known).length, 0);
  const ids = Object.keys(quests), next = ids[ids.indexOf('tita') + 1]; assert.deepEqual(horizonTold(quests, 'tita').filter(h => h.known).map(h => h.id), []); assert.deepEqual(horizonTold(quests, next).filter(h => h.known).map(h => h.id), ['espada']);
  assert.equal(horizonTold(quests, null).filter(h => h.known).length, 4); // história terminada: tudo contado
  assert.match(read('src/online/ui.js'), /horizonTold\(online\.cat\.quests/);
});
test('v153: eco só no mundo aberto, fogueira não devolve dentro da parede, anel do exército é um material só por função', () => {
  assert.match(read('api/src/ReinoArcano.Api/World/Zone.Ghost.cs'), /GhostBoss\(Mob m\) => PartBoss\(m\) && m\.Inst == 0/);
  assert.match(read('api/src/ReinoArcano.Api/World/Zone.Camp.cs'), /Walls\.Blocked\(o\.CampX \+ 1\.6, o\.CampZ\) \? 0 : 1\.6/);
  const army = read('src/magic/army.js'); assert.match(army, /RINGS\[role \+ \(ghost \? '~' : ''\)\] \|\|=/); assert.ok(!/new THREE\.Mesh\(RING, new THREE\.MeshBasicMaterial/.test(army));
  const css = read('src/style.css'); assert.match(css, /max-width:720px\)\{#liftbtn,#bondbtn\.on\{bottom:176px\}\}/); assert.match(css, /max-height:370px\)\{body\.class-bar-active #dashbtn/);
});
test('v153.1: aura (exército, fogueira, círculo, mira firme) aparece sem contagem e sem piscar; barra de renascer e lápis em pé no lugar', () => {
  const g = read('api/src/ReinoArcano.Api/World/Zone.Group.cs'), h = read('src/online/fight_hud.js'), css = read('src/style.css');
  assert.match(g, /Auras = \["exercito", "fogueira", "circulo", "firme"\]/); assert.match(g, /e\.End >= AuraEnd \? -1 :/);
  assert.match(h, /aura = left < 0, end = aura \? Infinity/); assert.match(h, /if \(f\.aura\) \{ if \(f\.num\.textContent\) f\.num\.textContent = ''/);
  assert.match(css, /\.on-box\.on-dead \.on-deadbar\{bottom:-19px/); assert.match(css, /@media \(orientation:portrait\)\{#classskillbar \.cedit\{left:auto;right:calc\(-44px/);
});
test('v155: gaveta ✨ com nomes no celular, viagem sem texto cortado e Livro antigo calado no mundo online', () => {
  const css = read('src/style.css'), book = read('src/meta/book.js');
  assert.match(css, /body:not\(\.desktop\) #quickmore em\{display:-webkit-box;-webkit-line-clamp:2/); assert.match(css, /\.on-ov \.on-grid button\{white-space:normal/);
  assert.match(book, /if \(online\.on \|\| online\.entering \|\| account\.token\) \{ B\.queue\.length = 0; return; \}/);
  assert.match(book, /PAGES = \(\) => CAMERA_DISABLED \? BOOK\.filter\(e => !e\.cam\) : BOOK/); for (const id of ['hand', 'twohands', 'extras']) assert.match(book, new RegExp(`id: '${id}', cam: true`));
});
