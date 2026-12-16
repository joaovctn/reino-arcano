import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { matchBoneName, resolveAssetId, sanitizeManifest } from '../src/core/assets3d_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v51.0 Real 3D Assets: manifest.json aponta para >= 40 modelos .glb validos e 5 sets PBR Poly Haven existentes no disco', () => {
  const raw = JSON.parse(read('../public/assets/manifest.json'));
  const clean = sanitizeManifest(raw);
  const modelEntries = Object.entries(clean.models);
  assert.ok(modelEntries.length >= 40, `esperado >= 40 modelos ativos, veio ${modelEntries.length}`);

  const checkedGlbs = new Set();
  for (const [id, spec] of modelEntries) {
    const absUrl = new URL('../public/' + spec.path, import.meta.url);
    assert.ok(existsSync(absUrl), `arquivo .glb ausente para ${id}: ${spec.path}`);
    if (!checkedGlbs.has(spec.path)) {
      checkedGlbs.add(spec.path);
      const buf = readFileSync(absUrl);
      assert.equal(buf.readUInt32LE(0), 0x46546c67, `cabecalho GLB invalido em ${spec.path}`);
      assert.equal(buf.readUInt32LE(4), 2, `versao glTF != 2 em ${spec.path}`);
    }
  }

  for (const key of ['stone', 'rock', 'plaster', 'bark', 'ground']) {
    assert.ok(clean.textures[key], `textura PBR ausente: ${key}`);
    for (const mapPath of Object.values(clean.textures[key])) {
      assert.ok(existsSync(new URL('../public/' + mapPath, import.meta.url)), `arquivo de textura ausente: ${mapPath}`);
    }
  }
});

test('v51.0 Real 3D Assets: aliases de inimigos, soquete exato Mixamo (ignora dedos) e sanitizacao de tint/emissive', () => {
  assert.equal(resolveAssetId('mob_elder_wyvern'), 'mob_wyvern');
  assert.equal(resolveAssetId('mob_necro'), 'mob_necromancer');
  assert.equal(resolveAssetId('mob_knight'), 'mob_cursed_knight');
  assert.equal(resolveAssetId('mob_boss'), 'boss_world');
  assert.equal(resolveAssetId('hero'), 'hero');

  // Nao pode pegar dedo mixamorig:RightHandMiddle4 antes de mixamorig:RightHand!
  const mixamoBones = ['mixamorig:LeftHandMiddle4', 'mixamorig:LeftHand', 'mixamorig:RightHandMiddle4', 'mixamorig:RightHand', 'mixamorig:HeadTop_End', 'mixamorig:Head'];
  assert.equal(matchBoneName(mixamoBones, 'rightHand'), 'mixamorig:RightHand');
  assert.equal(matchBoneName(mixamoBones, 'leftHand'), 'mixamorig:LeftHand');
  assert.equal(matchBoneName(mixamoBones, 'head'), 'mixamorig:Head');

  const clean = sanitizeManifest({
    models: {
      test_good: { path: 'assets/enemies/goblin.glb', tint: '#ffd447', emissive: '#f59e0b', emissiveIntensity: 0.45 },
      test_bad_tint: { path: 'assets/enemies/goblin.glb', tint: 'javascript:alert(1)' }
    }
  });
  assert.equal(clean.models.test_good.tint, '#ffd447');
  assert.equal(clean.models.test_good.emissive, '#f59e0b');
  assert.equal(clean.models.test_good.emissiveIntensity, 0.45);
  assert.equal(clean.models.test_bad_tint.tint, undefined);
});

test('v51.0 Real 3D Assets: MeshoptDecoder, unbatchThing, syncHeroGlbWeapons, CREDITS.md e versao v51.0 / reino-v89', () => {
  const a3 = read('../src/core/assets3d.js');
  assert.match(a3, /MeshoptDecoder/);
  assert.match(a3, /pendingAttachments/);
  assert.match(a3, /syncHeroGlbWeapons/);
  assert.match(a3, /unbatchThing/);
  // Regressao v52.1: nunca guardar AnimationMixer/Object3D em userData (Object3D.clone faz JSON.stringify no Corte!)
  assert.doesNotMatch(a3, /userData\.__glb(Anim|Instance|Sockets)/);
  const cfg = read('../src/config.js');
  assert.match(cfg, /VERSION = 'v5\d+\.\d+'/);
  const sw = read('../public/sw.js');
  assert.match(sw, /CACHE = 'reino-v\d+'/);
  const credits = read('../../CREDITS.md');
  assert.match(credits, /Poly Haven/);
  assert.match(credits, /Quaternius/);
});
