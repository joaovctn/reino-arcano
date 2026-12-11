import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CAMERA_DISABLED, SAFE_ZONE, TEST_PROFILES, canSubmitOnlineScore,
  freshAdminMeta, freshPlayerMeta, inSafeZone, isAdminAccount, targetDifficulty
} from '../src/meta/mmo_core.js';

describe('v42.0 Fase 1 — MMORPG Base: Contas ADM/Jogador, Zona Segura e Dificuldade', () => {
  it('CAMERA_DISABLED é true e perfis ADM/Jogador existem separados', () => {
    assert.equal(CAMERA_DISABLED, true);
    assert.equal(TEST_PROFILES.adm_joao.role, 'adm');
    assert.equal(TEST_PROFILES.jogador_nv1.role, 'player');
  });

  it('isAdminAccount reconhece ADM de servidor e ADM local, e bloqueia ranking online no modo GM local', () => {
    assert.equal(isAdminAccount({ admin: true, profile: 'cloud:joao' }), true);
    assert.equal(isAdminAccount({ admin: false, profile: 'adm_joao' }), true);
    assert.equal(isAdminAccount({ admin: false, profile: 'jogador_nv1' }), false);

    assert.equal(canSubmitOnlineScore({ profile: 'adm_joao' }, false), false);
    assert.equal(canSubmitOnlineScore({ profile: 'jogador_nv1' }, true), false);
    assert.equal(canSubmitOnlineScore({ profile: 'jogador_nv1' }, false), true);
  });

  it('freshPlayerMeta começa rigorosamente no Nível 1 com 1 magia inicial e zero recursos', () => {
    const p = freshPlayerMeta();
    assert.equal(p.lvl.level, 1);
    assert.equal(p.lvl.xp, 0);
    assert.equal(p.crystals, 0);
    assert.equal(p.gold, 0);
    assert.deepEqual(p.hotbar, ['storm']);
    assert.deepEqual(p.extraHotbar, []);
    const a = freshAdminMeta();
    assert.ok(a.lvl.level >= 20 && a.gold >= 1000);
  });

  it('inSafeZone protege a Cidade de Valdória e desliga em masmorras ou fora da muralha', () => {
    assert.equal(inSafeZone(0, 0, false), true);
    assert.equal(inSafeZone(SAFE_ZONE.r - 1, 0, false), true);
    assert.equal(inSafeZone(SAFE_ZONE.r + 20, 0, false), false);
    assert.equal(inSafeZone(0, 0, true), false);
  });

  it('targetDifficulty classifica corretamente Trivial, Fácil, Equilibrado, Perigoso e Mortal (Caveira)', () => {
    assert.equal(targetDifficulty(1, 10).label, 'Trivial');
    assert.equal(targetDifficulty(8, 10).label, 'Fácil');
    assert.equal(targetDifficulty(10, 10).label, 'Equilibrado');
    assert.equal(targetDifficulty(14, 10).label, 'Perigoso');
    const skull = targetDifficulty(20, 10);
    assert.equal(skull.label, 'Mortal');
    assert.equal(skull.skull, true);
  });
});

describe('v42.0 Fase 1 — Integração: Sem Câmera, Sem Modo Livre, Visual Adulto PBR e Herói sem Asas', () => {
  it('código da câmera foi preservado, mas UI de gestos/câmera está desativada e Modo Livre foi substituído por MMORPG', () => {
    assert.ok(fs.existsSync(new URL('../src/hand/tracking.js', import.meta.url)));
    const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
    const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
    assert.ok(html.includes('id="playmmo"'), 'botão principal MMORPG deve existir');
    assert.ok(!html.includes('id="free"'), 'botão Modo Livre deve ter sido removido');
    assert.ok(html.includes('id="handcambtn" class="cam-disabled"'), 'botão de câmera deve estar oculto');
    assert.ok(html.includes('id="accadm"') && html.includes('id="accplayer"'), 'troca ADM/Jogador deve existir em #accov');
    assert.match(main, /if \(CAMERA_DISABLED\) \{ S\.noCamera = true; return; \}/);
  });

  it('visual padrão é Realista 3D Adulto (sem cel-shading cartoon e herói adulto sem chapéu de estrela/asas)', () => {
    const settings = fs.readFileSync(new URL('../src/core/settings.js', import.meta.url), 'utf8');
    const engine = fs.readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
    const coop = fs.readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
    const grim = fs.readFileSync(new URL('../src/meta/grimoire.js', import.meta.url), 'utf8');
    assert.match(settings, /visual: 'realista'/);
    assert.match(engine, /export const zeldaStyle = \{ value: 0 \}/);
    assert.ok(!coop.includes('wizbeard') && !coop.includes('wizhat'), 'barba e chapéu pontudo cartunescos devem ter sido removidos');
    assert.ok(!coop.includes('addOutline(g, 1.04)'), 'contorno preto de desenho animado removido do herói');
    assert.ok(coop.includes('armorPlates') && coop.includes('gloves') && coop.includes('boots'), 'herói adulto deve expor nós de Paperdoll 3D');
    assert.match(grim, /export const BASIC = \['storm'\]/);
  });
});
