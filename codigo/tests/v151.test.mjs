// v151: trocar as técnicas de lugar no celular e no computador (Guerreiro, Arqueiro, Mago das Trevas)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), so = R('src/ui/skill_order.js'), cs = R('src/magic/class_skills.js');
test('o arco do celular e as teclas 1 a 5 usam a mesma ordem escolhida', () => { assert.match(cs, /const arcBtns = padOrder\(cls\)\.map\(\(si, idx\) =>/); assert.match(cs, /data-csk="\$\{si\}"\$\{kbd\(idx \+ 1\)\}/); assert.match(R('src/player.js'), /const si = padOrder\(curCls\)\[clsIdx\] \?\? clsIdx/); });
test('ordem guardada que não é uma troca válida é ignorada', () => { assert.match(so, /\[\.\.\.o\]\.sort\(\)\.join\(\) === \[\.\.\.Array\(n\)\.keys\(\)\]\.join\(\)/); });
test('o lápis aparece no arco das classes e abre a troca', () => { assert.match(cs, /id="mageed" data-cedit="1"/); assert.match(cs, /querySelector\('\[data-cedit\]'\)\?\.addEventListener\('pointerdown'/); assert.match(R('src/ui/keybinds.js'), /else openSkillOrder\(\)/); });
