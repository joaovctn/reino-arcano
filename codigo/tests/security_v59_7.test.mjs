import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, generateRoomCode, isValidRoomCode } from '../src/net/roomcode.js';

describe('v59.7 Pente Fino de Segurança (Cliente + Contrato Backend)', () => {
  it('roomcode gera códigos de 6 letras sem I/O, sem viés de módulo e em contrato com Coop.cs', () => {
    const code = generateRoomCode();
    assert.equal(code.length, ROOM_CODE_LENGTH);
    assert.equal(ROOM_CODE_LENGTH, 6);
    assert.equal(isValidRoomCode(code), true);
    assert.equal(isValidRoomCode('ABCD'), false);
    assert.equal(isValidRoomCode('abc123'), false);
    for (const ch of code) assert.equal(ROOM_CODE_ALPHABET.includes(ch), true);

    // Verifica descarte de bytes >= 240 (elimina viés de módulo 256 % 24)
    const biased = new Uint8Array([240, 255, 241, 0, 1, 2, 3, 4, 5, 250, 251, 252, 253, 254, 249, 248]);
    const unbiasedCode = generateRoomCode(buf => buf.set(biased));
    assert.equal(unbiasedCode, 'ABCDEF');

    // Contrato cliente <-> C# (Coop.cs)
    const coopCs = readFileSync(new URL('../api/src/ReinoArcano.Api/Coop.cs', import.meta.url), 'utf8');
    assert.match(coopCs, new RegExp(`public const int CodeLength = ${ROOM_CODE_LENGTH};`));
  });

  it('mmo_lobby.js não possui hashPass FNV-1a nem cria conta local silenciosa em 401', () => {
    const lobby = readFileSync(new URL('../src/ui/mmo_lobby.js', import.meta.url), 'utf8');
    assert.equal(lobby.includes('function hashPass'), false);
    assert.equal(lobby.includes('2166136261'), false);
    assert.equal(lobby.includes('p.length < 8'), true);
    assert.equal(lobby.includes('lboffline'), true);
  });

  it('raid_systems.js escapa r.name com esc() para prevenir XSS no medidor de raide', () => {
    const raid = readFileSync(new URL('../src/world/raid_systems.js', import.meta.url), 'utf8');
    assert.equal(raid.includes('${esc(r.name)}'), true);
    assert.equal(raid.includes('${r.name}'), false);
  });

  it('coop_social.js desativa mutação de inventário/ouro via P2P mantendo chat funcional', () => {
    const social = readFileSync(new URL('../src/net/coop_social.js', import.meta.url), 'utf8');
    assert.equal(social.includes('P2P_TRADE_DISABLED = true'), true);
    assert.equal(social.includes('meta.bag.push(tr.item)'), false);
    assert.equal(social.includes('meta.gold = (meta.gold || 0) + tr.amount'), false);
  });

  it('account.js inclui o Baú da Conta no save atômico e bloqueia ADM offline sem JWT', () => {
    const acc = readFileSync(new URL('../src/meta/account.js', import.meta.url), 'utf8');
    assert.equal(acc.includes('data.__vault = JSON.stringify(readVault())'), true); // uma chave só, a da conta (v59.8)
    assert.equal(acc.includes('expectedUpdatedAt'), true);
    assert.equal(acc.includes("if (!p || p.role === 'adm') return;"), true);
    assert.equal(acc.includes('if (!account.token)'), true);
  });

  it('coop.js aplica rate limit P2P, aceita hurt só do dono na batalha e limita d.hit', () => {
    const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
    for (const f of ['allowMessage(', 'acceptHurt(', 'acceptHit(']) assert.equal(coop.includes(f), true, f); // regras testadas em p2pguard.test.mjs
  });

  it('backend Program.cs e Replay.cs aplicam OCC 409, stats admin, headers de segurança e combo monotônico', () => {
    const prog = readFileSync(new URL('../api/src/ReinoArcano.Api/Program.cs', import.meta.url), 'utf8');
    const replay = readFileSync(new URL('../api/src/ReinoArcano.Api/Replay.cs', import.meta.url), 'utf8');
    assert.equal(prog.includes('Referrer-Policy'), true);
    assert.equal(prog.includes('ExpectedUpdatedAt'), true);
    assert.equal(prog.includes('catch (DbUpdateException)'), true);
    assert.match(prog, /\/api\/stats"[\s\S]*?RequireAuthorization\("admin"\)/);
    assert.equal(replay.includes('combo > lastCombo + 1'), true);
    assert.equal(replay.includes('MinBossWave'), true);
  });
});
