// v81: Arqueiro só atira quando o jogador aperta; painel abre com um toque e fica aberto
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { strayClick } from '../src/ui/tap_guard.js';
const src = p => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
test('ninguém ataca nem anda pelo jogador', () => { for (const f of ['magic/class_skills.js', 'player.js', 'ui/combat_pad.js']) assert.doesNotMatch(src(f), /autoAttack|autoMoveDir|stepL2/); });
test('o soltar do dedo não vale como toque no painel que acabou de abrir', () => {
  const bar = {}, panel = {};
  assert.equal(strayClick(bar, panel, true, 1), true);   // encostou na barra, soltou em cima do painel
  assert.equal(strayClick(panel, panel, true, 1), false); // toque normal dentro do painel
  assert.equal(strayClick(bar, panel, true, 0), false);  // teclado
  assert.equal(strayClick(bar, panel, false, 1), false); // clique feito por código
});
