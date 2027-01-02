// v173: "o golpe sentido" — as contas, sem tela (testáveis no Node). Quem decide dano, crítico e sequência é o servidor;
// aqui só se traduz o que ele confirmou numa FORÇA de 0 a 1, e da força sai tudo o que a tela faz: pausa, câmera, recuo, clarão, número e som.
// Um lugar só (feel.js: hitImpact) lê estas tabelas. Nada aqui muda regra de jogo.
const c01 = v => Math.max(0, Math.min(1, v)), lerp = (a, b, k) => a + (b - a) * c01(k);
export const FEEL = {
  share: .22, bossShare: .035,                 // fatia da vida do alvo que já vale força cheia (chefe tem muita vida: a régua dele é outra)
  stopFrom: .55, stopMin: .04, stopMax: .09,   // pausa de impacto: só golpe forte, 40 a 90 ms
  stopGap: 320, stopPer: 3, stopWin: 2000,     // teto de frequência: uma a cada 320 ms e no máximo 3 em 2 s
  joltMax: .2, recoilMax: .34,                 // tranco da câmera e recuo do alvo, em metros
  groupMs: 380, wordMs: 600                    // golpes seguidos viram um número só · uma palavra de destaque a cada 0,6 s por herói
};
// tipos de golpe, do mais fraco ao mais forte (o número agrupado fica com o tipo mais alto que entrou nele)
export const KIND_RANK = { dot: 0, resist: 0, hit: 1, back: 2, crit: 3, chain: 4, gap: 5, kill: 6 };
/** Força 0..1 de um golpe confirmado. dmg/maxHp: fatia da vida tirada. gap = "brecha" (parte C). */
export function hitForce({ dmg = 0, maxHp = 0, crit = false, chain = false, back = false, kill = false, gap = false, boss = false, resist = false } = {}) {
  const d = dmg > 0 ? dmg : 0, share = maxHp > 0 ? d / maxHp : .08, /* dmg > 0 também barra NaN */ base = c01(share / (boss ? FEEL.bossShare : FEEL.share));
  let f = .12 + .6 * base; if (crit) f += .2; if (back) f += .15; if (chain) f += .25; if (gap) f += .3; if (kill) f = Math.max(f, .6) + .12; if (resist) f *= .4;
  return c01(f);
}
// ajuste "Impacto dos golpes": cheio · suave (sem pausa, câmera quase parada) · desligado (só o que é informação: número, clarão fraco, som)
export const FEEL_LEVEL = { full: { stop: 1, shake: 1, jolt: 1, flash: 1 }, soft: { stop: 0, shake: .35, jolt: .3, flash: .6 }, off: { stop: 0, shake: 0, jolt: 0, flash: .45 } };
/** O que vale agora: a escolha do jogador manda; sem escolha, modo calmo ou o sistema pedindo menos movimento dão "suave". */
export const feelLevel = (choice, calm, reduced) => Object.hasOwn(FEEL_LEVEL, choice ?? '') ? choice : calm || reduced ? 'soft' : 'full';
/** Tudo o que um golpe faz, a partir do tipo e da força. mine: o golpe é do herói desta tela (só ele mexe na câmera e pausa). */
export function feelPlan(kind, force, { mine = true, level = 'full', boss = false } = {}) {
  const L = Object.hasOwn(FEEL_LEVEL, level) ? FEEL_LEVEL[level] : FEEL_LEVEL.full, f = c01(force), soft = kind === 'resist' || kind === 'dot', special = !soft && kind !== 'hit';
  const heavy = !soft && f >= FEEL.stopFrom && (special || f >= .7); // golpe básico comum nunca pausa: precisa ser crítico/sequência/abate/brecha, ou arrancar um pedaço grande da vida
  return {
    stop: mine && heavy ? lerp(FEEL.stopMin, FEEL.stopMax, (f - FEEL.stopFrom) / (1 - FEEL.stopFrom)) * L.stop : 0,
    shake: mine && !soft && f >= .35 ? (f - .25) * .55 * L.shake : 0,
    jolt: mine && !soft ? FEEL.joltMax * Math.pow(f, 1.5) * L.jolt : 0,
    flash: (soft ? .35 : .35 + .65 * f) * L.flash * (mine ? 1 : .8),
    flinch: soft ? .3 : (.45 + .55 * f) * (boss ? .35 : 1),
    recoil: soft ? 0 : FEEL.recoilMax * f * (boss ? .2 : 1) * (mine ? 1 : .7),
    tier: f < .34 ? 0 : f < .67 ? 1 : 2,
    sparks: soft ? 0 : Math.round(3 + 13 * f)
  };
}
/** Vida cheia do alvo, estimada: dano somado de um pacote ÷ quanto a fração de vida caiu nele. Quedas pequenas (arredondadas pelo servidor em 0,001) pesam menos que a estimativa que já existe. */
export function lifeMax(dmg, drop, old = 0) { if (!(dmg > 0) || !(drop > 0)) return old || 0; const est = dmg / Math.min(1, drop), k = old > 0 ? Math.min(1, drop / .05) : 1; return old > 0 ? old + (est - old) * k : est; }
/** Teto de frequência da pausa. g: { at, win, n } (mutável). Devolve a duração liberada (0 = não pausa agora). */
export function stopGate(g, now, dur) {
  if (!(dur > 0) || now - g.at < FEEL.stopGap) return 0; if (now - g.win > FEEL.stopWin) { g.win = now; g.n = 0; } if (g.n >= FEEL.stopPer) return 0;
  g.n++; g.at = now; return Math.min(FEEL.stopMax, dur);
}
export const newGate = () => ({ at: -1e9, win: -1e9, n: 0 });
/** Recuo do alvo na direção do golpe: sai em 40 ms, volta amortecido em 180 ms. t em segundos. */
export const recoilAt = (t, amp) => t < 0 || t >= .22 ? 0 : t < .04 ? amp * t / .04 : amp * Math.pow(1 - (t - .04) / .18, 2);
export const RECOIL_T = .22;
/** Tranco da câmera na direção do golpe: vai, volta e assenta (amortecido). */
export const joltAt = (t, amp) => t < 0 || t >= .4 ? 0 : amp * Math.exp(-14 * t) * Math.cos(34 * t);
export const JOLT_T = .4;

// ---------- números de dano ----------
// cor e tamanho por tipo. Os dos outros jogadores saem cinza e menores: o olho acha o seu.
const NUM = {
  hit: ['#ffd36b', .85, .3, ''], crit: ['#facc15', 1.15, .45, '!'], back: ['#67e8f9', 1.05, .35, '!'], chain: ['#ff9f43', 1.2, .4, '!'], gap: ['#f0abfc', 1.3, .4, '!!'],
  kill: ['#fff1c2', 1.2, .45, '!'], resist: ['#93c5fd', .8, 0, ''], dot: ['#fb923c', .7, 0, '']
};
export function numStyle(kind, force, mine = true) { const n = Object.hasOwn(NUM, kind ?? '') ? NUM[kind] : NUM.hit; return { color: mine ? n[0] : '#9fb3c8', size: (n[1] + n[2] * c01(force)) * (mine ? 1 : .8), tail: n[3] }; }
/** Agrupa golpes rápidos no mesmo alvo. g: { sum, hits, until, rank, kind } ou null. Devolve o grupo novo ou atualizado (fresh = número novo na tela). */
export function numGroup(g, now, dmg, kind, alive = true) {
  const rank = Object.hasOwn(KIND_RANK, kind ?? '') ? KIND_RANK[kind] : 1;
  if (!g || !alive || now > g.until) return { sum: dmg, hits: 1, until: now + FEEL.groupMs, rank, kind, fresh: true };
  g.sum += dmg; g.hits++; g.until = now + FEEL.groupMs; g.fresh = false; if (rank > g.rank) { g.rank = rank; g.kind = kind; } return g;
}
/** O número agrupado cresce a cada golpe que entra, até +50%. */
export const groupGrow = hits => 1 + Math.min(.5, .08 * (hits - 1));
/** Palavra de destaque ("ESMAGAR!"): no máximo uma a cada 0,6 s por herói. g: { at } por herói. */
export function wordGate(g, now) { if (now - g.at < FEEL.wordMs) return false; g.at = now; return true; }
/** O número não cobre o herói: se cairia dentro da caixa dele na tela, sobe para cima da cabeça. Devolve o y de desenho. */
export const numDodge = (x, y, box, half = 0) => box && x + half > box.l && x - half < box.r && y > box.t && y < box.b + 14 ? box.t - 4 : y;

// ---------- a assinatura de cada classe ----------
// rgb: cor das fagulhas (acima de 1 estoura no brilho) · ring: anel no chão nos golpes fortes · snd: [amostra, tom leve, tom médio, tom pesado]
export const SIGNATURE = {
  warrior: { rgb: [4, 2.2, .8], css: '#ffb060', ground: true, snd: ['acerto_espada', 1.12, .96, .8], sub: 70 },
  archer: { rgb: [3, 2.8, 1.6], css: '#fde68a', stick: true, snd: ['flecha_acerta', 1.22, 1.05, .9], sub: 0 },
  mage: { rgb: [2.2, 1.6, 4], css: '#c4b5fd', burst: true, snd: ['', 1.2, 1, .8], sub: 55 },
  dark_mage: { rgb: [2.4, .5, 3.6], css: '#a855f7', bite: true, snd: ['sombra_acerta', 1.15, .95, .78], sub: 48 }
};
export const signOf = cls => Object.hasOwn(SIGNATURE, cls ?? '') ? SIGNATURE[cls] : SIGNATURE.warrior;
/** Camadas do som por força: a mesma amostra mais aguda e baixa no golpe leve, mais grave e cheia no pesado. tier 0..2. */
export function soundPlan(cls, tier, kill = false) {
  const s = signOf(cls), t = Math.max(0, Math.min(2, tier | 0));
  return { smp: s.snd[0], rate: s.snd[1 + t] * (kill ? .9 : 1), gain: [.45, .7, 1][t] * (kill ? 1.1 : 1), sub: t === 2 || kill ? s.sub : 0, crack: t >= 1, tail: kill };
}
// elemento de cada técnica: espelho de WorldData.React.cs (elems), conferido por teste. É a cor do estouro do Mago.
const BY_ELEM = {
  raio: ['storm'], fogo: ['meteor', 'war_flame_blade'], agua: ['wave'], gelo: ['ice', 'evasive_leap'], vento: ['tornado', 'arc_wind_step'], terra: ['quake', 'pillar', 'spikes', 'rockfall', 'seismic_slam'], planta: ['roots'],
  veneno: ['arc_poison_arrow'], sombra: ['shadow_lance', 'soul_drain', 'abyss_pit', 'shadow_nova', 'dk_abyss_chains']
};
export const SKILL_ELEM = {}; for (const e in BY_ELEM) for (const id of BY_ELEM[e]) SKILL_ELEM[id] = e;
const FX_OF = { fogo: 'burn', gelo: 'chill', veneno: 'poison', sombra: 'curse' };
export const FX_ELEM = {}; for (const e in FX_OF) FX_ELEM[FX_OF[e]] = e;
export const elemOfSkill = (id, fx) => (Object.hasOwn(SKILL_ELEM, id ?? '') ? SKILL_ELEM[id] : null) || (Object.hasOwn(FX_ELEM, fx ?? '') ? FX_ELEM[fx] : null);
/** '#rrggbb' → [r, g, b] estourado para partícula (k = quanto passa de 1). */
export function hdr(css, k = 3.2) { const n = parseInt(String(css).slice(1), 16) || 0; return [(n >> 16 & 255) / 255 * k, (n >> 8 & 255) / 255 * k, (n & 255) / 255 * k]; }

// ---------- sequência fechada: a cara de cada uma das 12 (chain_hint.js / Zone.Chain.cs) ----------
// color: a tinta do segundo golpe · decal: marca no chão (fx/classfx.js) · r: tamanho · arc: lâmina de ar ampliada · back: a sombra volta ao mago
export const CHAIN_LOOK = {
  esmagar: { color: '#ff7a1a', decal: 'crack', r: 3.8, arc: true }, terremoto: { color: '#ffb020', decal: 'crack', r: 5.2 }, investida: { color: '#ffd9a0', decal: '', r: 3.2, arc: true },
  guiada: { color: '#d9f99d', decal: 'mark', r: 4 }, veneno: { color: '#84cc16', decal: 'vortex', r: 2.6 }, rajada: { color: '#fde68a', decal: 'mark', r: 2.6, arc: true },
  preso: { color: '#ff6a1a', decal: 'rune', r: 4 }, estilhaco: { color: '#9be3ff', decal: 'ice', r: 4.6 }, funil: { color: '#38bdf8', decal: 'vortex', r: 4 },
  faminta: { color: '#d946ef', decal: '', r: 3, back: true }, colheita: { color: '#a855f7', decal: 'vortex', r: 3.2, back: true }, cova: { color: '#7c3aed', decal: 'vortex', r: 4.6 }
};
// acorde de cada classe (semitons sobre a nota base, em Hz): guerreiro quinta aberta e grave, arqueiro maior e claro, mago com sétima, trevas diminuto
export const CHAIN_CHORD = { warrior: [110, [0, 7, 12]], archer: [330, [0, 4, 7]], mage: [262, [0, 4, 7, 11]], dark_mage: [147, [0, 3, 6]] };
export const chordFreqs = cls => { const [f, st] = Object.hasOwn(CHAIN_CHORD, cls ?? '') ? CHAIN_CHORD[cls] : CHAIN_CHORD.warrior; return st.map(s => f * Math.pow(2, s / 12)); };

// ---------- traço visual das variações de maestria (WorldData.Maestria.cs: MstMods) e dos caminhos ----------
// Cada molde tem um traço coerente com o que ele FAZ. shape decide o desenho (feel.js: traitShow); icon e color viram a prévia parada nas telas.
// size: quanto o traço aumenta (peso) ou afina (cadência) a técnica · n: partículas do pool
export const MOD_TRAIT = {
  peso: { icon: '⬛', color: '#ff7a3a', shape: 'heavy', size: 1.35, n: 14, text: 'golpe maior, brasa pesada' },
  cadencia: { icon: '≫', color: '#a5f3fc', shape: 'quick', size: .8, n: 8, text: 'riscos finos e rápidos' },
  poupa: { icon: '◌', color: '#7dd3fc', shape: 'thrift', size: .9, n: 6, text: 'brilho contido, azul' },
  gana: { icon: '✴', color: '#fde047', shape: 'greed', size: 1.05, n: 16, text: 'fagulhas amarelas' },
  lento: { icon: '⛓', color: '#94a3b8', shape: 'shackle', size: 1, n: 10, text: 'elos cinzentos no chão' },
  trava: { icon: '✦', color: '#fff3c4', shape: 'lock', size: 1, n: 8, text: 'estalo branco-dourado' },
  sanguessuga: { icon: '❦', color: '#e11d48', shape: 'leech', size: 1, n: 10, text: 'gotas que voltam a você' },
  sangra: { icon: '╱', color: '#b91c1c', shape: 'bleed', size: 1, n: 12, text: 'fio vermelho que pinga' },
  leque: { icon: '⩚', color: '#fbbf24', shape: 'fan', size: 1.25, n: 12, text: 'três riscos abertos' },
  foco: { icon: '◉', color: '#f5f5f4', shape: 'focus', size: .75, n: 6, text: 'um ponto só, claro' },
  longo: { icon: '◷', color: '#86efac', shape: 'long', size: 1.1, n: 10, text: 'anel que demora a apagar' },
  curto: { icon: '◔', color: '#fca5a5', shape: 'short', size: .85, n: 6, text: 'anel que fecha de uma vez' }
};
export const modTrait = id => typeof id === 'string' && Object.hasOwn(MOD_TRAIT, id) ? MOD_TRAIT[id] : null; // o id dos outros jogadores chega pela rede: só vale o que está na tabela
const FX_COLOR = { burn: '#ff6a1a', chill: '#9be3ff', poison: '#84cc16', curse: '#a855f7', bleed: '#b91c1c', root: '#4ade80', expose: '#fde047', weak: '#94a3b8' };
/** Traço de um caminho, tirado do que ele faz (os campos de PathDef que o catálogo manda). Mais sutil que o da maestria: metade das partículas, sem anel. */
export function pathTrait(p) {
  if (!p) return null; const t = (shape, color, icon) => ({ icon, color, shape, size: 1, n: 5, subtle: true, key: p.key });
  if (p.fx && Object.hasOwn(FX_COLOR, p.fx)) return t(p.fx === 'bleed' ? 'bleed' : 'greed', FX_COLOR[p.fx], p.fx === 'bleed' ? '╱' : '✴');
  if (p.leech > 0 || p.heal > 0) return t('leech', p.heal > 0 ? '#4ade80' : '#e11d48', '❦');
  if (p.stun > 0) return t('lock', '#fff3c4', '✦');
  if (p.targets > 0 || p.spread > 0) return t('fan', '#fbbf24', '⩚');
  if (p.range > 0) return t('focus', '#f5f5f4', '◉');
  if (p.buffT > 0) return t('long', '#86efac', '◷');
  if ((p.cd || 1) < 1 || (p.cost || 1) < 1) return t('quick', '#a5f3fc', '≫');
  if ((p.mult || 1) > 1 || (p.dot || 1) > 1) return t('heavy', '#ff7a3a', '⬛');
  return t(p.key === 'a' ? 'heavy' : 'quick', p.key === 'a' ? '#ff7a3a' : '#a5f3fc', p.key === 'a' ? '⬛' : '≫');
}
/** A prévia parada (tela de técnicas e de maestria): o fundo da pastilha, em CSS. */
export const traitCss = t => t ? `radial-gradient(circle at 35% 35%, ${t.color}, ${t.color}55 55%, #0000 72%)` : '';

// v174 — brecha e ímpeto. Espelho de Zone.Gap.cs (o teste v174 lê o .cs e compara): só para texto e brilho; a conta é do servidor.
export const GAP = { ms: 3000, mul: 1.5, every: 4 }, IMPETO = { max: 5, step: .02, idle: 8 }, GAP_HIT_MS = 600;
/** 0..1: quanto o brilho de classe do herói cresce com o ímpeto. */
export const impetoK = n => Math.max(0, Math.min(IMPETO.max, Math.floor(+n || 0))) / IMPETO.max;
/** Quantas faíscas de classe por segundo em volta do herói (0 sem ímpeto). */
export const impetoRate = n => { const k = impetoK(n); return k > 0 ? 2 + 12 * k : 0; };
