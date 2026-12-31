// Sequências entre técnicas: a lista (espelho de Zone.Chain.cs, conferida por teste) e o aviso "agora!" no botão da segunda técnica.
// Sem isto a pessoa só descobria uma sequência por acaso. O dano continua sendo decidido no servidor: aqui é só a dica na tela.
export const CHAINS = [
  { id: 'esmagar', cls: 'warrior', first: 'seismic_slam', then: 'heavy_cleave', mult: 1.5, name: 'ESMAGAR', fx: '' },
  { id: 'terremoto', cls: 'warrior', first: 'whirlwind', then: 'seismic_slam', mult: 1.4, name: 'TERREMOTO', fx: 'stun' },
  { id: 'investida', cls: 'warrior', first: 'heroic_charge', then: 'whirlwind', mult: 1.4, name: 'ROMPER A LINHA', fx: 'weak' },
  { id: 'guiada', cls: 'archer', first: 'piercing_arrow', then: 'arrow_rain', mult: 1.4, name: 'CHUVA GUIADA', fx: 'slow' },
  { id: 'veneno', cls: 'archer', first: 'arc_poison_arrow', then: 'piercing_arrow', mult: 1.5, name: 'VENENO FUNDO', fx: 'poison' },
  { id: 'rajada', cls: 'archer', first: 'arrow_rain', then: 'rapid_shot', mult: 1.35, name: 'CAÇA ACUADA', fx: 'expose' },
  { id: 'preso', cls: 'mage', first: 'roots', then: 'meteor', mult: 1.4, name: 'ALVO PRESO', fx: '' },
  { id: 'estilhaco', cls: 'mage', first: 'ice', then: 'quake', mult: 1.5, name: 'ESTILHAÇAR', fx: 'stun' },
  { id: 'funil', cls: 'mage', first: 'tornado', then: 'wave', mult: 1.4, name: 'FUNIL', fx: 'slow' },
  { id: 'faminta', cls: 'dark_mage', first: 'soul_drain', then: 'shadow_lance', mult: 1.5, name: 'LANÇA FAMINTA', fx: 'heal' },
  { id: 'colheita', cls: 'dark_mage', first: 'shadow_nova', then: 'soul_drain', mult: 1.4, name: 'COLHEITA', fx: 'curse' },
  { id: 'cova', cls: 'dark_mage', first: 'abyss_pit', then: 'shadow_nova', mult: 1.4, name: 'COVA ABERTA', fx: 'slow' },
];
export const CHAIN_FX = { stun: 'atordoa', weak: 'enfraquece o monstro', slow: 'deixa lento', poison: 'envenena', expose: 'abre a guarda', heal: 'cura você', curse: 'amaldiçoa' };
export const CHAIN_WINDOW = 5000; // ms, o mesmo prazo do servidor
export const chainsOf = cls => CHAINS.filter(c => c.cls === cls);
const hot = {}; // técnica que fecha a sequência -> { until, id }
/** O jogador lançou uma técnica: a que fechava uma sequência gasta o aviso; a que abre acende o botão da seguinte. */
export function chainCast(cls, id, now = performance.now()) {
  delete hot[id];
  for (const c of CHAINS) if (c.cls === cls && c.first === id) hot[c.then] = { until: now + CHAIN_WINDOW, id: c.id };
  paint(now);
}
/** O id da sequência que este botão fecha agora ('' quando nenhuma). */
export function chainHot(id, now = performance.now()) { const h = hot[id]; return h && h.until > now ? h.id : ''; }
export function chainReset() { for (const k in hot) delete hot[k]; }
// a barra de baixo do Mago não é redesenhada a cada quadro: aqui o brilho é ligado e desligado só quando muda
const lit = new Set();
function paint(now) {
  if (typeof document === 'undefined') return;
  for (const id of new Set([...lit, ...Object.keys(hot)])) { const on = !!chainHot(id, now); if (on === lit.has(id)) continue; document.getElementById('sp-' + id)?.classList.toggle('chainhot', on); if (on) lit.add(id); else lit.delete(id); }
}
export function chainHintFrame(now = performance.now()) { if (lit.size) paint(now); }
