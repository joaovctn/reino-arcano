# Reino Arcano — Créditos & Licenças de Assets 3D e Texturas PBR

Todos os modelos 3D (`.glb`) e texturas PBR (`.jpg`) incluídos em `assets/` são provenientes de bibliotecas abertas sob licenças **CC0 1.0 (Domínio Público)**, **MIT** ou **CC-BY 3.0 / 4.0**.

## 1. Arquitetura Medieval & Natureza (CC0 1.0 & MIT)
- **Quaternius — Stylized Nature MegaKit & Fantasy Props MegaKit** (`CC0 1.0 Public Domain`, https://quaternius.com):
  - Árvores, arbustos e rochas (`tree_oak.glb`, `tree_pine.glb`, `tree_birch.glb`, `bush.glb`, `rock.glb`) e props/grimório medievais (`barrel.glb`, `crate.glb`, `grimoire.glb`).
- **Grab3D** (`CC0 1.0 Public Domain`, https://grab3d.com):
  - Castelo Real (`keep.glb`).
- **Avelune Courtyard Architecture** por **Benjamin Canac** (`MIT License`, https://github.com/benjamincanac/avelune):
  - Casas medievais, taverna, torre de vigia e fonte da praça (`house_timber.glb`, `house_big.glb`, `tower.glb`, `well.glb`).

## 2. Texturas PBR de Superfície (CC0 1.0)
- **Poly Haven** (`CC0 1.0 Universal Public Domain`, https://polyhaven.com):
  - `castle_brick_broken_06` (`stone_{diff,nor,arm}.jpg`) — Muralhas, castelo e pontes.
  - `rock_boulder_cracked` (`rock_{diff,nor,arm}.jpg`) — Rochas e falésias.
  - `plastered_stone_wall` (`plaster_{diff,nor,arm}.jpg`) — Reboco de pedra e moinhos.
  - `bark_willow_02` (`bark_{diff,nor,arm}.jpg`) — Casca de árvore.
  - `aerial_grass_rock` (`ground_{nor,arm}.jpg`) — Micro-relevo normal/roughness do terreno.

## 3. Personagens, Armas, Montarias & Bestiário Dark-Fantasy (CC0 1.0 / MIT / CC-BY 3.0 & 4.0)
Modelos otimizados via pipeline glTF 2.0 / Meshopt a partir de fontes abertas catalogadas em `ThunderbearStudios/angband3d`:
- **OpenMMO 2K PBR Asset Collection** (`MIT`): `necromancer.glb` (*GhostArmature*), `shaman.glb` (*GodAnubis_Art*).
- **Quaternius & Creative Commons Community Bestiary / Weapons** (`CC0 1.0` & `CC-BY 3.0 / 4.0`):
  - **Fubbi**: *Hell Wolf* (`wolf.glb`, `fenrir.glb`) — `CC-BY 4.0`.
  - **NORBERTO-3D**: *Dragon Flying* (`dragon.glb`) — `CC-BY 4.0`.
  - **Spinnee**: *AWIL Werewolf* (`werewolf.glb`) — `CC-BY 4.0`.
  - **Nyilonelycompany**: *Bear* (`boar.glb` / Armored Bear) — `CC-BY 4.0`.
  - **pxltiger**: *Zombie* (`zombie.glb`) — `CC-BY 4.0`.
  - **Quaternius**: `spider.glb` (*Giant Spider*), `staff.glb` — `CC0 1.0`.
  - **Poly by Google & Community Rigged Dark-Fantasy Cast** (`CC0 1.0` / `CC-BY 3.0 & 4.0` / `MIT`): `hero.glb`, `npc_blacksmith.glb`, `npc_alchemist.glb`, `npc_gatekeeper.glb`, `royal_guard.glb`, `warhorse.glb`, `goblin.glb`, `orc.glb`, `skeleton.glb`, `bandit.glb`, `archer.glb`, `cursed_knight.glb`, `troll.glb`, `frost_troll.glb`, `gargoyle.glb`, `minotaur.glb`, `magma_elem.glb`, `golem.glb`, `abyss_demon.glb`, `world_boss.glb`, `sword.glb`, `shield.glb`, `orb.glb`.

### Animações de combate
- **KayKit : Adventurers Character Pack 1.0**, de **Kay Lousberg** (www.kaylousberg.com) — `CC0 1.0`. Só os movimentos de golpe, bloqueio e magia, convertidos por `codigo/tools/bakestrikes.py` para `codigo/src/fx/strikes_data.js`.

### Montarias (v112)
- **Quaternius — Ultimate Animated Animals** (`CC0 1.0`, https://quaternius.com/packs/ultimateanimatedanimals.html): modelo do Cervo do Véu (`stag.glb`, recolorido) e os movimentos de andar, trotar e galopar do cavalo, do Fenrir, do urso e o andar do dragão, copiados para os esqueletos do jogo por `codigo/tools/rigmounts.mjs`. O esqueleto do cavalo e do dragão e o voo do dragão foram criados para este projeto.

## 4. Bibliotecas de Runtime
- **Three.js** (`MIT License`), **MeshoptDecoder** (`MIT License`), **Draco** (`Apache-2.0`).
