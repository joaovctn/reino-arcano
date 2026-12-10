// Progressão, Social e Qualidade de Vida (v29.0):
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { BOSS_RUSH_ORDER, COOK_RECIPES, applyPresetSlot, savePresetSlot, titleLabel, unlockedTitles } from './meta29calc.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { stat } from './stats.js';
import { applyHotbar } from '../ui/hotbar.js';
import { CLASSES } from './wizard.js';
import { savedName } from './leaderboard.js';
import { clearEnemies, spawnEnemy } from '../enemies/enemies.js';
import { S, player } from '../state.js';
import { battle } from '../enemies/battle.js';
// @imports-end
// #16 Buffs de culinária · #17 Títulos · #18 Cartão do Mago (PNG) · #19 Boss Rush · #20 Presets de Build

meta.title ??= 'apprentice';
meta.presets ??= [null, null, null];
meta.cooked ??= 0;
meta.bossRushBest ??= 0;
meta.towers ??= [];
meta.ruins ??= [];

// ---------- #16 Buff ativo de culinária ----------
export const cookBuff = { id: null, t: 0, dmg: 1, speed: 1, armor: 0, mana: 1 };
export function cookDish(id) {
  const r = COOK_RECIPES.find(x => x.id === id);
  if (!r) return false;
  if ((meta.crystals || 0) < r.cost) { banner(`Precisa de ${r.cost} 💎 para os ingredientes`, 2); return false; }
  meta.crystals -= r.cost; meta.cooked = (meta.cooked || 0) + 1; saveMeta();
  cookBuff.id = r.id; cookBuff.t = r.dur;
  cookBuff.dmg = r.buff.dmg || 1; cookBuff.speed = r.buff.speed || 1;
  cookBuff.armor = r.buff.armor || 0; cookBuff.mana = r.buff.mana || 1;
  sound.perk?.();
  banner(`${r.icon} ${r.name} pronto! (${r.desc})`, 2.8);
  return true;
}

// ---------- #17 Títulos ----------
export function myTitles() { return unlockedTitles(meta, stat); }
export function myTitleName() { return titleLabel(meta.title); }
export function setMyTitle(id) { meta.title = id; saveMeta(); }

// ---------- #20 Presets de Build (3 slots) ----------
export function saveBuildPreset(slot) {
  meta.presets = savePresetSlot(meta.presets, slot, meta);
  saveMeta();
  banner(`💾 Build salva no Slot ${slot + 1}!`, 1.8);
}
export function loadBuildPreset(slot) {
  if (!applyPresetSlot(meta.presets, slot, meta)) { banner(`Slot ${slot + 1} está vazio`, 1.6); return false; }
  saveMeta(); applyHotbar();
  banner(`✨ Build do Slot ${slot + 1} equipada!`, 1.8);
  return true;
}

// ---------- #18 Cartão de Perfil do Mago (PNG para compartilhar) ----------
export function downloadWizardCard() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 360;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 640, 360);
  bg.addColorStop(0, '#140b2e'); bg.addColorStop(.55, '#241452'); bg.addColorStop(1, '#0f172a');
  g.fillStyle = bg; g.fillRect(0, 0, 640, 360);
  // moldura dourada
  g.strokeStyle = '#e0a93b'; g.lineWidth = 5; g.strokeRect(14, 14, 612, 332);
  g.strokeStyle = '#a78bfa66'; g.lineWidth = 2; g.strokeRect(24, 24, 592, 312);
  // emblema / silhueta do mago com as cores do jogador
  const L = meta.look || {};
  g.fillStyle = L.robe || '#5b2a86'; g.beginPath(); g.arc(125, 210, 68, 0, Math.PI * 2); g.fill();
  g.fillStyle = L.skin || '#d6a27a'; g.beginPath(); g.arc(125, 165, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = L.hat || '#5b2a86'; g.beginPath(); g.moveTo(70, 150); g.lineTo(180, 150); g.lineTo(128, 72); g.closePath(); g.fill();
  g.fillStyle = L.orb || '#fde047'; g.beginPath(); g.arc(190, 155, 16, 0, Math.PI * 2); g.fill();
  // textos
  const clsInfo = CLASSES[meta.cls];
  const name = savedName() || 'Mago';
  g.fillStyle = '#fde68a'; g.font = 'bold 16px system-ui'; g.fillText('REINO ARCANO · CARTÃO DO MAGO', 235, 64);
  g.fillStyle = '#ffffff'; g.font = 'bold 34px system-ui'; g.fillText(name, 235, 114);
  g.fillStyle = '#c4b5fd'; g.font = '600 18px system-ui'; g.fillText(`« ${myTitleName()} »`, 235, 144);
  g.fillStyle = '#e2e8f0'; g.font = '18px system-ui';
  g.fillText(`Escola: ${clsInfo ? `${clsInfo.icon} ${clsInfo.name}` : '✨ Livre'}`, 235, 192);
  g.fillText(`Cristais: 💎 ${meta.crystals || 0}   ·   Torres: ${meta.towers?.length || 0}/5   ·   Ruínas: ${meta.ruins?.length || 0}/6`, 235, 228);
  g.fillText(`História: Cap. ${meta.story || 0}/15` + (meta.bossRushBest ? `   ·   Boss Rush: ${meta.bossRushBest.toFixed(1)}s` : ''), 235, 264);
  g.fillStyle = '#94a3b8'; g.font = '14px system-ui'; g.fillText('joaovctn.github.io/reino-arcano', 235, 316);
  const a = document.createElement('a'); a.download = `reino-arcano-${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mago'}.png`;
  a.href = c.toDataURL('image/png'); a.click();
  banner('📸 Cartão do Mago baixado!', 2);
}

// ---------- #19 Modo Boss Rush ----------
export const bossRush = { on: false, idx: 0, t: 0, boss: null };
export function startBossRush() {
  clearEnemies();
  bossRush.on = true; bossRush.idx = 0; bossRush.t = 0; bossRush.boss = null;
  banner('👑 BOSS RUSH! Derrote todos os chefes no menor tempo!', 3);
  spawnNextRushBoss();
}
function spawnNextRushBoss() {
  const type = BOSS_RUSH_ORDER[bossRush.idx];
  if (!type) {
    bossRush.on = false;
    const sec = +bossRush.t.toFixed(1);
    const best = !meta.bossRushBest || sec < meta.bossRushBest;
    if (best) meta.bossRushBest = sec;
    meta.crystals += 60; saveMeta();
    sound.perk?.();
    banner(`🏆 BOSS RUSH VENCIDO em ${sec}s! +60 💎${best ? ' (NOVO RECORDE!)' : ''}`, 4.5);
    return;
  }
  const b = spawnEnemy(type, { x: player.x + 28, z: player.z - 28 });
  bossRush.boss = b; battle.boss = b;
  banner(`👑 Chefe ${bossRush.idx + 1}/${BOSS_RUSH_ORDER.length}: ${b?.name || type}!`, 2.5);
}

export function updateMeta29(dt) {
  if (cookBuff.t > 0) {
    cookBuff.t = Math.max(0, cookBuff.t - dt);
    if (cookBuff.t <= 0) { cookBuff.id = null; cookBuff.dmg = cookBuff.speed = cookBuff.mana = 1; cookBuff.armor = 0; }
  }
  if (bossRush.on && S.playing && !S.paused) {
    bossRush.t += dt;
    if (bossRush.boss && !bossRush.boss.alive) {
      bossRush.boss = null; bossRush.idx++;
      setTimeout(() => { if (bossRush.on && S.playing) spawnNextRushBoss(); }, 1800);
    }
  }
}
