import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v54.1 pente fino: XP real na coleta, stun/slow reais, Eagle Eye speed, limpeza de entidades e seguranca offline', () => {
  // 1. Coleta da XP real via addXp(25) e restringe ao mundo aberto MMORPG
  const gather = read('../src/world/gather_nodes.js');
  assert.match(gather, /addXp\(25\)/);
  assert.doesNotMatch(gather, /earn\(25/);
  assert.match(gather, /S\.mode === 'mmorpg'/);

  // 2. Stun real (e.stun) e slowT processado em enemies.js; sem codigo morto #mpfill
  const cls = read('../src/magic/class_skills.js');
  assert.match(cls, /e\.stun = Math\.max/);
  assert.doesNotMatch(cls, /e\.stunT/);
  assert.doesNotMatch(cls, /mpfill/);
  assert.match(cls, /export function classTempSpeedMul/);

  const enemies = read('../src/enemies/enemies.js');
  assert.match(enemies, /e\.slowT = Math\.max/);
  assert.match(enemies, /e\.slowT > 0 \? \.55 : 1/);

  // 3. Olho de Aguia acelera o jogador em player.js
  const player = read('../src/player.js');
  assert.match(player, /classTempSpeedMul\(\)/);

  // 4. Boss telegraph respeita Zona Segura
  const bt = read('../src/enemies/boss_telegraph.js');
  assert.match(bt, /inSafeZone/);

  // 5. main.js limpa entidades de classe e telegraphs e exibe nome/nivel reais no banner
  const main = read('../src/main.js');
  assert.match(main, /clearClassEntities\(\)/);
  assert.match(main, /clearBossTelegraphs\(\)/);
  assert.match(main, /meta\.heroName \|\| activeAccountLabel\(\)/);
  assert.match(main, /lvl\.level \|\| 1/);

  // 6. Lobby nao escala admin no login local offline e sincroniza progresso do heroi ativo
  const lobby = read('../src/ui/mmo_lobby.js');
  assert.doesNotMatch(lobby, /account\.admin = key === 'adm'/);
  assert.match(lobby, /export function syncActiveHeroToRoster/);
  assert.match(lobby, /meta\.activeCharId = sel\.id/);

  // 7. CSS responsivo para barra de classe e botao de coleta (sem overlap hardcoded)
  const css = read('../src/style.css');
  assert.match(css, /#classskillbar\{/);
  assert.match(css, /#gatherbtn\{/);

  // 8. Versao e cache atualizados
  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
