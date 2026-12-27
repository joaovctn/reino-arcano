// Modelos de árvore: uma lista de compras em ordem. Quem não quer ler tudo escolhe um jeito de jogar e segue.
// p:técnica:caminho · m:técnica (forma mestre) · s:passiva · u:magia · e:magia:grau (mago)
const M = (id, icon, name, text, order) => ({ id, icon, name, text, order: order.split(' ') });
const pas = id => [1, 2, 3].map(() => 's:' + id).join(' ');
export const TEMPLATES = {
  warrior: [
    M('muralha', '🛡️', 'Muralha', 'Aguenta tudo e devolve. Bom para aprender o jogo e para grupo.', `p:heavy_cleave:b s:pele p:shield_wall:b p:heroic_charge:a s:pele p:whirlwind:b m:shield_wall s:sede p:seismic_slam:b m:heavy_cleave s:pele s:sede s:folego m:whirlwind m:seismic_slam m:heroic_charge ${pas('folego')} ${pas('braco')} s:sede p:war_judgment:b m:war_judgment p:war_titan:b m:war_titan`),
    M('carrasco', '🪓', 'Carrasco', 'Todo o dano no Corte Pesado e no redemoinho. Mata rápido, erra caro.', `p:heavy_cleave:a s:braco p:heroic_charge:b p:whirlwind:a s:braco m:heavy_cleave p:seismic_slam:a s:folego m:whirlwind s:braco m:seismic_slam s:folego m:heroic_charge p:shield_wall:a s:folego ${pas('sede')} m:shield_wall ${pas('pele')} p:war_judgment:a m:war_judgment p:war_titan:a m:war_titan`)
  ],
  archer: [
    M('franco', '🎯', 'Franco-atirador', 'Flechas fortes de longe, uma por vez. Pede distância e calma.', `p:rapid_shot:a s:corda p:piercing_arrow:a s:olho p:eagle_eye:a s:corda s:olho m:rapid_shot m:piercing_arrow p:evasive_leap:b p:arrow_rain:a m:eagle_eye s:corda s:olho m:arrow_rain ${pas('aljava')} m:evasive_leap ${pas('passos')} p:arc_hunt:a m:arc_hunt p:arc_dragon:a m:arc_dragon`),
    M('vibora', '🐍', 'Víbora', 'Veneno e fuga: acerta, corre e deixa o tempo trabalhar.', `p:rapid_shot:b s:passos p:evasive_leap:a p:piercing_arrow:b s:aljava p:arrow_rain:b s:passos m:evasive_leap m:arrow_rain s:corda p:eagle_eye:b m:rapid_shot s:aljava s:corda m:piercing_arrow s:passos s:aljava s:corda m:eagle_eye ${pas('olho')} p:arc_hunt:b m:arc_hunt p:arc_dragon:b m:arc_dragon`)
  ],
  dark_mage: [
    M('legiao', '💀', 'Senhor dos Ossos', 'Os esqueletos lutam, você fica atrás. O mais fácil sozinho.', `p:raise_dead:a s:ossos p:shadow_lance:b p:soul_drain:a s:ossos p:abyss_pit:b m:raise_dead s:fome s:ossos m:soul_drain p:shadow_nova:b s:fome m:abyss_pit m:shadow_lance s:fome m:shadow_nova ${pas('mente')} ${pas('pacto')} p:dk_reaper:b m:dk_reaper p:dk_gate:b m:dk_gate`),
    M('vazio', '🌑', 'Vazio', 'Maldição e explosão. Muito dano em área, pouca defesa.', `p:shadow_lance:a s:pacto p:soul_drain:b p:abyss_pit:a s:pacto p:shadow_nova:a m:shadow_lance s:mente m:abyss_pit m:shadow_nova s:pacto s:mente m:soul_drain p:raise_dead:b s:mente ${pas('fome')} m:raise_dead ${pas('ossos')} p:dk_reaper:a m:dk_reaper p:dk_gate:a m:dk_gate`)
  ],
  mage: [
    M('brasas', '🔥', 'Incendiário', 'Junta os inimigos e derruba o céu neles.', 'u:shield u:wave u:roots e:storm:0 u:tornado e:roots:0 u:quake u:meteor e:meteor:0 e:meteor:1 e:tornado:0 e:tornado:1 e:roots:1 e:storm:1 e:shield:0 e:wave:0'),
    M('tempestade', '⚡', 'Tempestade', 'Raio o tempo todo, gelo para segurar. Bom contra chefes.', 'e:storm:0 u:shield u:ice e:storm:1 e:ice:0 u:slash e:ice:1 u:blink e:shield:0 u:wave e:wave:0 u:meteor e:meteor:0 e:shield:1 u:tornado e:meteor:1')
  ]
};
export const templateOf = (cls, id) => (TEMPLATES[cls] || []).find(t => t.id === id) || null;
// o caminho (a ou b) que o modelo quer para cada técnica: é o que o mundo online usa
export const templatePaths = t => Object.fromEntries((t?.order || []).filter(o => o.startsWith('p:')).map(o => o.split(':').slice(1)));
// mundo online: o mago também tem caminhos lá
export const ONLINE_MAGE = { brasas: { slash: 'a', meteor: 'b', wave: 'b', storm: 'a', quake: 'a', tornado: 'b', ice: 'a', roots: 'a', heal: 'b', shield: 'b', cataclysm: 'a', singularity: 'a' }, tempestade: { slash: 'b', meteor: 'a', wave: 'a', storm: 'b', quake: 'b', tornado: 'a', ice: 'b', roots: 'b', heal: 'a', shield: 'a', cataclysm: 'b', singularity: 'b' } };
// Percorre a lista e compra o que der. Se falta só ponto para o próximo item já aberto, para: assim a forma mestre não perde
// a vez para uma passiva mais barata. `buy(op)` devolve 'ok', 'wait' (aberto, falta ponto), 'skip' (nível, ou não dá agora).
export function runTemplate(t, buy) { let n = 0; const seen = {}; for (const op of t.order) { seen[op] = (seen[op] || 0) + 1; const r = buy(op, seen[op]); if (r === 'ok') n++; else if (r === 'wait') break; } return n; }
