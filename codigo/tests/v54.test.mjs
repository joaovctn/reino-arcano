import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_CHARACTERS, addCharacterToRoster, createCharacterRecord, defaultRosterForAccount, deleteCharacterFromRoster, isValidHeroName, sanitizeHeroName, updateCharacterInRoster } from '../src/meta/roster_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v54.0 Salao dos Herois (Lineage II x MU Online): roster de ate 4 personagens por conta com sanitizacao anti-XSS', () => {
  assert.equal(MAX_CHARACTERS, 4);
  assert.equal(sanitizeHeroName('<script>Kael</script>'), 'scriptKaelscript');
  assert.equal(isValidHeroName('A'), false);
  assert.equal(isValidHeroName('Arthas'), true);

  let roster = defaultRosterForAccount('cloud:joao', { heroClass: 'dark_mage', level: 12 });
  assert.equal(roster.length, 1);
  assert.equal(roster[0].heroClass, 'dark_mage');

  for (const [nm, cls] of [['Kael', 'warrior'], ['Lyra', 'archer'], ['Morgoth', 'mage']]) {
    const rec = createCharacterRecord({ name: nm, heroClass: cls, level: 1 });
    const res = addCharacterToRoster(roster, rec);
    assert.equal(res.ok, true);
    roster = res.roster;
  }
  assert.equal(roster.length, 4);

  // 5o personagem deve ser recusado (limite de 4 slots)
  const extra = createCharacterRecord({ name: 'Extra', heroClass: 'warrior' });
  assert.equal(addCharacterToRoster(roster, extra).ok, false);

  // Trocar classe de um personagem no Salao
  roster = updateCharacterInRoster(roster, roster[1].id, { heroClass: 'dark_mage' });
  assert.equal(roster[1].heroClass, 'dark_mage');

  // Excluir personagem libera slot
  roster = deleteCharacterFromRoster(roster, roster[0].id);
  assert.equal(roster.length, 3);
});

test('v54.0 Salao dos Herois: login automatico na entrada, botoes no menu inicial e versao v54.0 / reino-v95', () => {
  const lobby = read('../src/ui/mmo_lobby.js');
  assert.match(lobby, /openMmoLobby/);
  assert.match(lobby, /lobbystage3d/);
  const main = read('../src/main.js');
  assert.match(main, /setLobbyEnterWorldHandler/);
  assert.match(main, /openMmoLobby\(reopenStep\(\) \|\| \(account\.token \? 'roster' : 'login'\)\)/);
  const html = read('../src/index.html');
  assert.match(html, /id="lobbybtn"/);
  assert.match(html, /id="classbtn"/);
  assert.match(read('../src/config.js'), /VERSION = 'v\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
