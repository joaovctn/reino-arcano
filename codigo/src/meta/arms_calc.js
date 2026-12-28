// O arsenal: quais tipos de arma cada classe usa e o que muda em cada um. Puro, testado no Node.
// @imports-begin
import { WARRIOR_STANCES } from './classes_calc.js';
// @imports-end
// Os números (dmgMul, armorMul, hit, cdMul, reach) são os MESMOS do servidor (World/WorldData.Arms.cs); um teste compara os dois arquivos.
// O tipo de arma muda só o golpe básico e a postura; a força continua vindo da peça equipada na mochila.
// way: swing = lâmina de perto · bow = puxa a corda · xbow = mira no ombro · throw = arremessa · bolt = magia que voa · cut = corte que voa
const arm = (id, lv, icon, label, desc, o) => ({ id, lv, icon, label, desc, dmgMul: 1, armorMul: 1, cdMul: 1, hit: 1, reach: 0, way: 'swing', ...o });
export const ARMS = {
  warrior: WARRIOR_STANCES.map(s => ({ lv: 1, hit: 1, reach: 0, way: 'swing', desc: { sword_1h: 'Equilibrada: nem lenta, nem fraca.', dual_sword: 'Golpes rápidos em sequência. Você apanha um pouco mais.', sword_shield: 'Bate menos e aguenta muito mais.', axe_2h: 'Lento e pesado. Pega vários e desequilibra.', spear: 'Alcança longe, mas pega poucos.', greatsword: 'Lâmina enorme: cortes largos que pegam o grupo todo.', hammer: 'O mais lento e o que mais desequilibra. Racha o chão.', katana: 'Saque rápido e preciso. Pega um ou dois de cada vez.' }[s.id], ...s })),
  archer: [
    arm('bow', 1, '🏹', 'Arco curto', 'O arco de sempre: ritmo firme e bom alcance.', { way: 'bow' }),
    arm('longbow', 5, '🎯', 'Arco longo', 'Demora mais para puxar, bate muito mais forte e vai mais longe.', { way: 'bow', hit: 1.52, cdMul: 1.5, reach: 8 }),
    arm('crossbow', 12, '⚙️', 'Besta', 'O virote atravessa até três inimigos em linha.', { way: 'xbow', hit: 1.3, cdMul: 1.28, reach: -4 }),
    arm('knives', 20, '🔪', 'Adagas de arremesso', 'Uma atrás da outra, bem depressa. Só funciona de perto.', { way: 'throw', hit: .68, cdMul: .6, reach: -24 })
  ],
  mage: [
    arm('staff', 1, '🪄', 'Cajado', 'Segure e os raios caem onde você mira.', { way: 'storm' }),
    arm('wand', 5, '✨', 'Varinha', 'Faíscas rápidas num alvo só, com muita energia de volta.', { way: 'bolt', hit: .64, cdMul: .58, reach: -6 }),
    arm('spellblade', 12, '🗡️', 'Lâmina arcana', 'Espada de luz: você luta de perto e corta vários.', { hit: 1.4, cdMul: 1, reach: -34, armorMul: .92, cone: .1 }),
    arm('astral', 20, '🔮', 'Esfera astral', 'Orbe pesado que estoura em quem estiver junto.', { way: 'bolt', hit: 1.6, cdMul: 1.55, reach: 2 })
  ],
  dark_mage: [
    arm('grimoire_orb', 1, '📖', 'Grimório e orbe', 'Esferas sombrias. A terceira estoura.', { way: 'bolt' }),
    arm('scythe', 5, '🌙', 'Foice', 'Ceifa em arco largo, de perto. A terceira passada é a mais forte.', { hit: 1.6, cdMul: 1.15, reach: -35.5, armorMul: .92, cone: -.1 }),
    arm('skullstaff', 12, '💀', 'Cetro de caveira', 'Uma caveira lenta e pesada que explode no alvo.', { way: 'bolt', hit: 1.55, cdMul: 1.5, reach: 2 }),
    arm('athame', 20, '🩸', 'Adaga ritual', 'Cortes de sangue que voam curto e saem depressa.', { way: 'cut', hit: .7, cdMul: .6, reach: -26 })
  ]
};
export const armsOf = cls => ARMS[cls] || ARMS.mage;
/** A arma daquele id, ou a primeira da classe se o id for de outra classe. */
export const armById = (cls, id) => armsOf(cls).find(a => a.id === id) || armsOf(cls)[0];
export const armOpen = (cls, id, lv) => { const a = armsOf(cls).find(x => x.id === id); return !!a && (lv || 1) >= a.lv; };
export const ARM_IDS = Object.values(ARMS).flat().map(a => a.id);
/** Cinco barrinhas (0 a 1) para comparar: força do golpe, rapidez, alcance, quantos acerta e defesa. */
export function armBars(cls, id) {
  const a = armById(cls, id), far = cls === 'warrior' ? 5.5 : cls === 'dark_mage' ? 42 : cls === 'archer' ? 44 : 40, q = v => Math.max(.08, Math.min(1, v));
  const many = { dual_sword: .7, sword_1h: .7, sword_shield: .7, axe_2h: .85, spear: .4, greatsword: 1, hammer: .85, katana: .25, crossbow: .45, staff: .55, spellblade: .7, astral: .55, grimoire_orb: .3, scythe: .8, skullstaff: .55 }[a.id] || .12;
  return { forca: q(a.hit * a.dmgMul / 1.75), rapidez: q((1.75 - a.cdMul) / 1.25), alcance: q(Math.sqrt((far + a.reach) / 52)), alvos: many, defesa: q(1.35 - a.armorMul * .8) };
}
