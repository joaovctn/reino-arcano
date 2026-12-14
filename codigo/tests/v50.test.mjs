import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ASSET_CATALOG,
  ASSET_STYLE,
  BIOME_PBR_PRESETS,
  biomePbrPreset,
  computeNormalizeTransform,
  matchBoneName,
  matchClipName,
  sanitizeManifest
} from '../src/core/assets3d_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v50 Fase A1: Catalogo Completo de Assets 3D (Semi-Realista WoW/Diablo) cobre todas as categorias', () => {
  assert.equal(ASSET_STYLE, 'semi-realistic-wow-diablo');
  assert.ok(ASSET_CATALOG.length >= 45, 'deve mapear heroi, armas, montarias, monstros, construcoes e natureza');
  const cats = new Set(ASSET_CATALOG.map(a => a.cat));
  for (const c of ['characters', 'weapons', 'mounts', 'enemies', 'buildings', 'nature']) {
    assert.ok(cats.has(c), `categoria ausente: ${c}`);
  }
  assert.equal(Object.keys(BIOME_PBR_PRESETS).length, 4);
  assert.equal(biomePbrPreset('abyss').id, 'abyss');
  assert.equal(biomePbrPreset('unknown').id, 'valdoria');
});

test('v50 Fase A1: Normalizacao de escala/pivo, matching de animacoes e ossos + sanitizacao do manifest', () => {
  const norm = computeNormalizeTransform({ x: 4, y: 4, z: 4 }, { x: -2, y: 1, z: -2 }, 2.0);
  assert.equal(norm.scale, 0.5);
  assert.equal(norm.offsetY, -0.5);
  assert.equal(norm.offsetX, 0);
  assert.equal(norm.offsetZ, 0);

  // Animações Mixamo / Quaternius / Meshy
  const clips = ['mixamorig|Standing_Idle', 'Character_Walk', 'Sprint_Run', 'Sword_Slash_Attack', 'Spell_Cast_01', 'Death_Back'];
  assert.equal(matchClipName(clips, 'idle'), 'mixamorig|Standing_Idle');
  assert.equal(matchClipName(clips, 'walk'), 'Character_Walk');
  assert.equal(matchClipName(clips, 'run'), 'Sprint_Run');
  assert.equal(matchClipName(clips, 'attack'), 'Sword_Slash_Attack');
  assert.equal(matchClipName(clips, 'cast'), 'Spell_Cast_01');
  assert.equal(matchClipName(clips, 'die'), 'Death_Back');

  // Ossos para soquetes de equipamento
  const bones = ['mixamorigHips', 'mixamorigSpine2', 'mixamorigHead', 'mixamorigRightHand', 'mixamorigLeftHand'];
  assert.equal(matchBoneName(bones, 'rightHand'), 'mixamorigRightHand');
  assert.equal(matchBoneName(bones, 'leftHand'), 'mixamorigLeftHand');
  assert.equal(matchBoneName(bones, 'head'), 'mixamorigHead');
  assert.equal(matchBoneName(bones, 'back'), 'mixamorigSpine2');

  // Sanitizacao estrita do manifest (bloqueia URLs externas e path traversal)
  const clean = sanitizeManifest({
    models: {
      hero: { path: 'assets/characters/hero.glb', targetHeight: 1.92 },
      evil1: { path: 'https://evil.com/x.glb' },
      evil2: { path: 'assets/../../etc/passwd.glb' }
    },
    textures: {
      stone: { map: 'assets/textures/stone_albedo.webp', normalMap: 'http://bad/n.png' }
    }
  });
  assert.ok(clean.models.hero);
  assert.equal(clean.models.evil1, undefined);
  assert.equal(clean.models.evil2, undefined);
  assert.equal(clean.textures.stone.map, 'assets/textures/stone_albedo.webp');
  assert.equal(clean.textures.stone.normalMap, undefined);
});

test('v50 Fase A1: Motor GLB/Draco, IBL/PMREM por Bioma, Estudio ao Vivo, Guia e Versao v50.0 / reino-v88', () => {
  const a3 = read('../src/core/assets3d.js');
  assert.match(a3, /GLTFLoader/);
  assert.match(a3, /DRACOLoader/);
  assert.match(a3, /SkeletonUtils/);
  assert.match(a3, /openAssetStudioModal/);
  const pbr = read('../src/core/pbr_biomes.js');
  assert.match(pbr, /PMREMGenerator/);
  assert.match(pbr, /scene\.environment/);
  const cfg = read('../src/config.js');
  assert.match(cfg, /VERSION = 'v5\d+\.\d+'/);
  const sw = read('../public/sw.js');
  assert.match(sw, /CACHE = 'reino-v\d+'/);
  const guide = read('../../ASSETS_GUIDE.md');
  assert.match(guide, /Semi-Realista WoW \/ Diablo/);
});
