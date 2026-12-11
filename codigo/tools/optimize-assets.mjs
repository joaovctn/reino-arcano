// Utilitário CLI de Assets 3D (v50.0 Fase A1 — Estilo Semi-Realista WoW/Diablo):
// Escaneia codigo/public/assets/, verifica orçamento de peso para celular e atualiza manifest.json automaticamente!
// Uso: cd codigo && node tools/optimize-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ASSET_CATALOG, ASSET_STYLE } from '../src/core/assets3d_calc.js';

const ASSETS_DIR = path.resolve('public/assets');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'manifest.json');
const MOBILE_WARN_BYTES = 1.5 * 1024 * 1024; // 1.5 MB alerta por arquivo .glb para celular

fs.mkdirSync(ASSETS_DIR, { recursive: true });
for (const sub of ['characters', 'weapons', 'mounts', 'enemies', 'buildings', 'nature', 'textures']) {
  fs.mkdirSync(path.join(ASSETS_DIR, sub), { recursive: true });
}

let existing = {};
try { existing = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')); } catch {}

const models = {};
let totalBytes = 0;
let warnings = 0;

for (const item of ASSET_CATALOG) {
  const rel = item.path.replace(/^assets\//, '');
  const full = path.join(ASSETS_DIR, rel);
  if (fs.existsSync(full)) {
    const stat = fs.statSync(full);
    totalBytes += stat.size;
    const kb = Math.round(stat.size / 1024);
    const prev = existing.models?.[item.id];
    models[item.id] = {
      path: item.path,
      targetHeight: prev?.targetHeight ?? item.targetHeight,
      rotY: prev?.rotY ?? 0,
      scaleMul: prev?.scaleMul ?? 1
    };
    if (stat.size > MOBILE_WARN_BYTES) {
      console.warn(`⚠️  ${item.path} (${kb} KB) acima de 1.5 MB — recomende comprimir com Draco + WebP 512px/1K!`);
      warnings++;
    } else {
      console.log(`✅ ${item.id.padEnd(22)} → ${item.path} (${kb} KB)`);
    }
  }
}

// Detecta texturas PBR em public/assets/textures/<material>_{albedo,normal,roughness}.{webp,jpg,png}
const textures = {};
const texDir = path.join(ASSETS_DIR, 'textures');
const MAT_KEYS = ['stone', 'timber', 'roof', 'slate', 'wood', 'bark', 'rock', 'plaster', 'leaves', 'pine', 'ground'];
const EXTS = ['webp', 'jpg', 'jpeg', 'png'];
const MAP_ALIASES = {
  map: ['albedo', 'color', 'diff', 'diffuse', 'basecolor'],
  normalMap: ['normal', 'nor', 'nrm'],
  roughnessMap: ['roughness', 'rough', 'rgh']
};

for (const mk of MAT_KEYS) {
  const entry = {};
  for (const [prop, aliases] of Object.entries(MAP_ALIASES)) {
    for (const al of aliases) {
      for (const ext of EXTS) {
        const fn = `${mk}_${al}.${ext}`;
        if (fs.existsSync(path.join(texDir, fn))) {
          entry[prop] = `assets/textures/${fn}`;
          totalBytes += fs.statSync(path.join(texDir, fn)).size;
          break;
        }
      }
      if (entry[prop]) break;
    }
  }
  if (Object.keys(entry).length) {
    textures[mk] = entry;
    console.log(`🎨 Textura PBR '${mk}':`, Object.values(entry).join(', '));
  }
}

const out = {
  style: ASSET_STYLE,
  note: 'Gerado automaticamente por tools/optimize-assets.mjs — solte arquivos .glb em public/assets/<categoria>/ e rode novamente.',
  models,
  textures
};

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(out, null, 2) + '\n');
console.log(`\n📦 manifest.json atualizado: ${Object.keys(models).length}/${ASSET_CATALOG.length} modelos .glb · ${Object.keys(textures).length} materiais PBR · Total ${(totalBytes / (1024 * 1024)).toFixed(2)} MB (${warnings} alertas).`);
