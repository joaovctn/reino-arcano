import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('só boia, espirra e atrasa o passo onde há água de verdade (vale seco abaixo do nível do lago não conta)', () => {
  assert.match(read('src/fx/physics.js'), /overWater = isWater\(t\.x, t\.z\) &&/);
  assert.match(read('src/player.js'), /wyNow = isWater\(player\.x, player\.z\) \? waterLevelAt/);
  assert.match(read('src/enemies/enemies.js'), /!c\.splashed && isWater\(/);
});
test('a caixa de colisão do pedaço cortado é medida no pedaço', () => { const d = read('src/fx/destruction.js'); assert.match(d, /pieceBox\(copy, cut, center, ground, kind\)/); assert.match(d, /half = box \? box\.half/); assert.match(d, /offset: box \? box\.offset/); assert.doesNotMatch(d, /__oldcut/); });
test('no celular deitado, companheiro e golpe aéreo do Mago ficam fora da coluna do 🔄 e do ✏️', () => { const c = read('src/style.css').split('/* v98:')[1]; assert.match(c, /body\.mage-pad #petbtn\{right:calc\(76px/); assert.match(c, /body\.mage-pad :is\(#breathbtn,#plungebtn\)\{right:calc\(76px/); });
