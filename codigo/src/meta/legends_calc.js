// Lendários que mudam a técnica: duas peças por classe, e cada uma mexe em UMA técnica.
// Puro (sem tela nem 3D). No mundo online quem aplica é o servidor (WorldData.Frost.cs, Data.Legends).
//   dmgMul e cdMul multiplicam · echo = o golpe repete com essa fração da força · radiusMul = área · fx = efeito a mais
const L = (cls, skill, slot, name, icon, text, o) => ({ cls, skill, slot, name, icon, text, ...o });
export const LEGENDS = {
  leg_juramento: L('warrior', 'heavy_cleave', 'staff', 'O Juramento', '🗡️', 'Corte Pesado acerta de novo, com 60% da força', { echo: .6, look: ['#6b2a1a', '#8f5a3a', '#ff8a3a'] }),
  leg_urso: L('warrior', 'heroic_charge', 'armor', 'Coração de Urso', '🐻', 'Investida Heroica recarrega 30% mais rápido e enfraquece quem atinge', { cdMul: .7, fx: 'weak', look: ['#6b4a2b', '#8a6a45', '#ffb35a'] }),
  leg_ultima: L('archer', 'piercing_arrow', 'staff', 'Última Flecha', '🏹', 'Flecha Perfurante volta e acerta de novo, com 70% da força', { echo: .7, look: ['#3d4a22', '#5f6d3a', '#a9c45a'] }),
  leg_geada: L('archer', 'rapid_shot', 'gloves', 'Dedos de Geada', '❄️', 'Tiro Rápido congela o alvo', { fx: 'chill', look: ['#c9e8f5', '#6f93a8', '#7dd3fc'] }),
  leg_cometa: L('mage', 'meteor', 'staff', 'Cometa Preso', '☄️', 'O Meteoro vira cometa: congela e causa 25% mais dano', { dmgMul: 1.25, fx: 'chill', look: ['#22405a', '#3d6a8a', '#7dd3fc'] }),
  leg_tempestade: L('mage', 'storm', 'cloak', 'Véu da Tempestade', '🌩️', 'Relâmpago expõe: o alvo leva 20% a mais', { fx: 'expose', look: ['#2b3a66', '#3d4f86', '#93c5fd'] }),
  leg_nome: L('dark_mage', 'soul_drain', 'staff', 'O Nome Esquecido', '📖', 'Drenar Almas amaldiçoa e alcança mais longe', { radiusMul: 1.25, fx: 'curse', look: ['#2a1540', '#4a2a6b', '#b35cff'] }),
  leg_coveiro: L('dark_mage', 'raise_dead', 'gloves', 'Mãos do Coveiro', '⚰️', 'Seus esqueletos batem 40% mais forte e fazem sangrar', { dmgMul: 1.4, fx: 'bleed', look: ['#3a3344', '#5a4f66', '#a78bfa'] })
};
export const legendsOf = cls => Object.keys(LEGENDS).filter(k => LEGENDS[k].cls === cls);
// a primeira vem da missão de classe; a segunda, de chefes e caçadas
export const questLegend = cls => legendsOf(cls)[0], dropLegend = cls => legendsOf(cls)[1];
export const LEGEND_DROP = { boss: .12, prey: .12 };
export function wornLegend(eq, cls, skill) { for (const it of Object.values(eq || {})) { const l = LEGENDS[it?.leg]; if (l && l.cls === cls && l.skill === skill) return l; } return null; }
// técnica já evoluída (skill_tree.js) → a mesma técnica com o lendário por cima
export const withLegend = (v, l) => l ? { ...v, dmgMul: v.dmgMul * (l.dmgMul || 1), cdMul: v.cdMul * (l.cdMul || 1), radiusMul: v.radiusMul * (l.radiusMul || 1), echo: l.echo || 0, legFx: l.fx || null } : v;
const STYLE = { warrior: 'sword_1h', archer: 'bow', mage: 'staff', dark_mage: 'grimoire_orb' };
export function makeLegend(id, lv, { createMmoItem, tierForLevel }) {
  const l = LEGENDS[id]; if (!l) return null; const it = createMmoItem(l.slot, tierForLevel(lv).tier, 4, () => .8, 0, { weaponStyle: STYLE[l.cls] });
  return { ...it, id: 'leg' + Math.floor(Math.random() * 1e9).toString(36), leg: id, name: l.name, color: l.look[0], plate: l.look[1], trim: '#ffd36b', rune: l.look[2] };
}
