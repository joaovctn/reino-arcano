// v167: ler o perigo antes de brigar. Quem decide os cortes e a recompensa é o servidor (WorldData.Threat.cs → catálogo "threat");
// aqui ficam as cores, os símbolos e os textos. Sem three nem DOM: os testes do Node leem este arquivo.
// d = nível do monstro − meu nível. Cor E símbolo: quem não distingue verde de laranja lê o desenho (▽ para baixo = fácil, ▲ para cima = perigo).
export const THREAT_TIERS = [
  { id: 'cinza', sym: '○', color: '#9ca3af', label: 'fraco demais' },
  { id: 'verde', sym: '▽', color: '#4ade80', label: 'fácil' },
  { id: 'branco', sym: '◆', color: '#fde68a', label: 'no seu nível' },
  { id: 'laranja', sym: '▲', color: '#fb923c', label: 'perigoso' },
  { id: 'vermelho', sym: '☠', color: '#f87171', label: 'mortal' },
];
// espelho de WorldData.Threat.cs para servidor antigo (tests/v167.test.mjs compara com o .cs)
export const THREAT_DEF = { gray: -9, green: -5, orange: 3, red: 6, mul: [.1, .32, .49, .66, .83, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.15, 1.2, 1.3] };
const rule = cat => cat?.threat?.mul?.length ? cat.threat : THREAT_DEF;
export function threatTier(d, cat) { const t = rule(cat); return d <= t.gray ? 0 : d <= t.green ? 1 : d < t.orange ? 2 : d < t.red ? 3 : 4; }
// quanto do XP e do ouro de abate eu recebo deste monstro (a tabela do servidor vai de "gray" a "red"; fora dela vale a ponta)
export function threatMul(d, cat) { const t = rule(cat); return t.mul[Math.max(0, Math.min(t.mul.length - 1, d - t.gray))]; }
// tudo o que a placa e a ficha precisam: { tier, sym, color, label, mul, skull }
export function threatOf(mobLv, myLv, cat) { const d = (mobLv || 1) - (myLv || 1), tier = threatTier(d, cat); return { ...THREAT_TIERS[tier], tier, d, mul: threatMul(d, cat), skull: tier === 4 }; }
// "XP e ouro ×0,49" · "+20% de XP e ouro" · "" quando é cheio
export function rewardText(mul) { if (mul > 1.001) return `+${Math.round((mul - 1) * 100)}% de XP e ouro`; if (mul < .999) return `${Math.round(mul * 100)}% do XP e do ouro`; return ''; }
// região: julgada pelo nível MAIS BAIXO da faixa (v172: julgada pelo meio, a região onde o jogador nasce dizia "perigoso para você"). Quem está dentro da faixa
// lê "no seu nível"; quem já passou dela é julgado pelo nível mais ALTO (só é "fraco demais" se a região inteira for). A faixa inteira aparece escrita ao lado.
export function regionThreat(lv, myLv, cat) { if (!lv || lv.length < 2) return null; const my = myLv || 1; return threatOf(my < lv[0] ? lv[0] : my > lv[1] ? lv[1] : my, my, cat); }
// "perigoso para você" · "no seu nível" (este já diz de quem é)
export const forYou = th => th.tier === 2 ? th.label : th.label + ' para você';
export const lvRange = lv => lv[0] === lv[1] ? `nível ${lv[0]}` : `níveis ${lv[0]}–${lv[1]}`;
// onde escrever a faixa de cada região no mapa grande (coordenadas do mundo; o céu tem mapa próprio)
export const REGION_SPOT = { campos: [0, -150], fronteira: [480, -330], picos: [-540, -560], pantano: [640, 560] }; // v170: o do Pântano subiu para não ficar em cima da terra de risco (a Ronda, em 842, 728)
// ficha do alvo: qual monstro mostrar. Quem eu acertei há pouco ganha de quem só está na mira; o que está longe ou morto sai.
export const FOCUS_HIT_MS = 6000, FOCUS_AIM_PX = 90, FOCUS_RANGE = 46;
export function pickFocus(list, hit, now) {
  if (hit?.e && hit.e.alive && now - hit.t < FOCUS_HIT_MS && hit.dist < FOCUS_RANGE + 14) return hit.e;
  let best = null, bd = FOCUS_AIM_PX; for (const c of list) if (c.px < bd && c.dist < FOCUS_RANGE) { best = c.e; bd = c.px; } return best;
}
// resistência a controle (PvP): o texto do efeito, pelo número de controles que já pegaram na janela
/** v171: a mesma marca, curta, para o celular: a frase inteira (354 px) saía pela esquerda da tela em pé. */
export const firmShort = (n, cat) => n >= (cat?.cc?.full ?? 2) ? 'Firmeza: resiste' : 'Firmeza: metade';
export const firmText = (n, cat) => n >= (cat?.cc?.full ?? 2) ? 'Firmeza: você resiste a atordoamento e prisão' : 'Firmeza: o próximo atordoamento ou prisão dura metade';
