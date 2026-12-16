# 📦 Guia de Assets 3D — Reino Arcano (`v52.0` · Estilo Semi-Realista WoW / Diablo)

O motor de assets 3D ([`assets3d.js`](codigo/src/core/assets3d.js)) já roda com **52 modelos `.glb` semi-realistas + 5 sets PBR Poly Haven** instalados em `codigo/public/assets/` (veja atribuições em [`CREDITS.md`](CREDITS.md)) e suporta troca automática de 100% do jogo (herói, armas + grimório, NPCs, guardas, montarias, 20+ monstros, chefes, castelo real, casas, torres, fonte, árvores, arbustos, rochas e texturas PBR dos 4 biomas) com:
- **GLTFLoader + Compressão Draco** (arquivos leves para celular)
- **AnimationMixer + SkeletonUtils** (detecta automaticamente `Idle`, `Walk`, `Run`, `Attack`, `Cast`, `Hit`, `Die`)
- **Normalização automática** (escala para a altura real em metros e apoia os pés em `y = 0`)
- **Iluminação IBL/PMREM por Bioma** (Valdória, Borealis, Tarkan, Abismo)
- **Estúdio ao Vivo dentro do jogo** (`✨ → 📦` ou Painel ADM → `📦 Estúdio 3D`) para testar qualquer `.glb` direto do seu celular/PC antes de subir no GitHub!

---

## 🎯 Orçamento de Peso (para abrir rápido no 4G e rodar a 60 FPS no celular)
- **Formato ideal:** `.glb` com compressão **Draco** + texturas **WebP 512px–1024px**.
- **Herói / NPCs / Montarias / Chefes:** `300 KB – 900 KB` cada (`5k – 18k` triângulos).
- **Monstros comuns:** `150 KB – 450 KB` cada (`2k – 8k` triângulos).
- **Casas / Torres / Castelo / Árvores:** `150 KB – 600 KB` cada (árvores e rochas viram `InstancedMesh` em 1 único draw call!).
- **Meta do pack completo:** `12 MB – 22 MB` no total (tranquilo no GitHub Pages e leve no celular!).

---

## 🆓 Fontes 100% Gratuitas Recomendadas (Estilo Semi-Realista WoW / Diablo)

### 1. Construções, Castelo, Casas & Natureza (CC0 — sem login!)
- **Quaternius — Medieval Village MegaKit (300+ peças, `.glTF`/`.glb`, CC0):** `https://quaternius.com/packs/medievalvillagemegakit.html`
- **Quaternius — Fantasy Props MegaKit (200+ itens, CC0):** `https://quaternius.com/packs/fantasypropsmegakit.html`
- **Grab3D — Castelos, Torres e Árvores (`.glb` direto, CC0):** `https://grab3d.com/free-3d-models/castle/` e `https://grab3d.com/free-3d-models/tree/`
- **Poly Haven — Texturas PBR 1K e Rochas/Árvores (CC0):** `https://polyhaven.com/textures` e `https://polyhaven.com/models/nature`
- **ambientCG — Pedra medieval, madeira, neve, areia e lava PBR (CC0):** `https://ambientcg.com/`

### 2. Herói, NPCs, Guardas & Animações Profissionais (Grátis!)
- **Adobe Mixamo (100% grátis com conta Adobe):** `https://www.mixamo.com/`
  - Escolha personagens adultos medievais/cavaleiros/magos (ou suba um `.glb` gerado por IA para botar esqueleto automático!).
  - Baixe as animações: **Idle**, **Standing Run Forward**, **Spell Cast**, **Sword Slash**, **Death** e exporte em `.glb` no Blender (ou online no `grab3d.com` converter).

### 3. Monstros, Chefes & Montarias (Grátis CC0 ou IA 3D plano grátis)
- **Quaternius — Ultimate Monsters (50 monstros animados, CC0):** `https://quaternius.com/packs/ultimatemonsters.html`
- **Geradores 3D IA (Meshy / Tripo3D — créditos grátis mensais):** ótimos para criar peças-estrela únicas (**Herói**, **Fenrir de Obsidiana**, **Dragão**, **Chefes de Mundo**) e depois riggar grátis no Mixamo!

#### Prompts Prontos (Meshy / Tripo3D — Estilo Semi-Realista WoW + Diablo)
- **Herói (`hero.glb`):** `Dark high-fantasy battle mage hero in ornate dark steel and crimson-gold layered trench coat armor, glowing arcane runes, heroic adult proportions, T-pose, semi-realistic World of Warcraft and Diablo IV hand-painted PBR texture style, no wings, game-ready low-mid poly`
- **Fenrir de Obsidiana (`fenrir.glb`):** `Armored giant obsidian dire wolf war mount, forged black steel barding plates with molten gold runes, heroic semi-realistic World of Warcraft and Diablo IV PBR style, game-ready`
- **Castelo Central (`keep.glb`):** `Gothic medieval dark-fantasy stone castle keep with slate spires, iron portcullis, warm torch sconces, semi-realistic World of Warcraft Stormwind and Diablo architectural PBR style, game-ready`

---

## 📁 Onde Colocar os Arquivos (Mapeamento Automático)
Basta soltar os arquivos `.glb` dentro de `codigo/public/assets/` com os nomes abaixo e rodar:
```bash
cd codigo && node tools/optimize-assets.mjs
```

| Pasta | Arquivos reconhecidos automaticamente |
|---|---|
| `assets/characters/` | `hero.glb`, `npc_blacksmith.glb`, `npc_mage.glb`, `npc_alchemist.glb`, `npc_captain.glb`, `npc_gatekeeper.glb`, `royal_guard.glb` |
| `assets/weapons/` | `staff.glb`, `sword.glb`, `shield.glb`, `grimoire.glb`, `orb.glb` |
| `assets/mounts/` | `warhorse.glb`, `dark_steed.glb`, `fenrir.glb`, `dragon.glb` |
| `assets/enemies/` | `wolf.glb`, `boar.glb`, `slime.glb`, `goblin.glb`, `treasure_goblin.glb`, `skeleton.glb`, `bandit.glb`, `spider.glb`, `shaman.glb`, `orc.glb`, `cursed_knight.glb`, `necromancer.glb`, `frost_troll.glb`, `gargoyle.glb`, `minotaur.glb`, `abyss_demon.glb`, `wyvern.glb`, `world_boss.glb` |
| `assets/buildings/` | `house_timber.glb`, `house_stone.glb`, `house_big.glb`, `tower.glb`, `keep.glb`, `well.glb`, `windmill.glb` |
| `assets/nature/` | `tree_oak.glb`, `tree_pine.glb`, `tree_birch.glb`, `rock.glb`, `barrel.glb`, `crate.glb` |
| `assets/textures/` | `<material>_albedo.webp`, `<material>_normal.webp`, `<material>_roughness.webp` (`stone`, `timber`, `roof`, `slate`, `wood`, `bark`, `rock`, `plaster`, `leaves`, `pine`, `ground`) |

> **Dica rápida:** se você baixar qualquer `.zip` desses sites e anexar aqui no chat, eu descompacto, otimizo para celular, registro no `manifest.json`, testo em WebGL2 e já publico no ar para você!
