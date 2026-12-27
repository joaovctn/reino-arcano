// Árvore de técnicas do Guerreiro, do Arqueiro e do Mago das Trevas — só regras e números, sem tela nem 3D.
//
// Como funciona, na ordem em que o jogador encontra:
//   1. Cada técnica abre num nível (lv). Quem já jogava antes da árvore não perde nada (grand).
//   2. Usar a técnica treina ela: maestria 0 a 5 (os mesmos degraus do mago, magic/power.js).
//   3. Com 1 ponto, escolhe-se UM de dois caminhos: "a" ou "b". São escolhas diferentes, não um degrau do outro.
//   4. Com mais 2 pontos e nível maior, a técnica ganha a Forma Mestre (m), que muda o golpe.
//   5. Passivas: 4 por classe, 3 graus cada, 1 ponto por grau.
// Pontos: 1 por nível, CADA CLASSE com a sua conta. Por isso o herói nível 20 já começa com 19 pontos para gastar,
// e trocar de classe não tira ponto de ninguém. As letras "a" e "b" são as mesmas do mundo online (WorldData.cs).

// Quanto o nível do herói multiplica TODO o dano que ele causa (as quatro classes).
// Cresce um pouco mais rápido no fim, para o nível 40 parecer nível 40.
export const levelPower = level => { const k = Math.max(0, (level | 0) - 1); return +(1 + .035 * k + .0006 * k * k).toFixed(4); };

export const PATH_COST = 1, MASTER_COST = 2, RESPEC_GOLD = 200;
export const PATH_LV = 3;            // nível do herói para escolher o primeiro caminho
export const MASTER_EXTRA_LV = 8;    // a Forma Mestre abre 8 níveis depois da técnica (e nunca antes do 10)
export const masterLv = lv => Math.max(10, lv + MASTER_EXTRA_LV);
export const PASSIVE_RANKS = 3;
export const passiveLv = rank => [2, 8, 16][rank - 1] ?? 99;   // nível do herói para cada grau

// Campos que um caminho pode mudar. Tudo que é "Mul" multiplica; o resto soma.
//   dmgMul cdMul costMul radiusMul · stun leech heal dur targets · fx: 'poison' | 'burn' | 'bleed' | 'curse' | 'weak' | 'expose'
const P = (name, text, o = {}) => ({ name, text, ...o });
export const CLASS_TREE = {
  warrior: {
    skills: {
      heavy_cleave: { lv: 1, tag: 'área à frente', a: P('Corte do Carrasco', '+45% de dano', { dmgMul: 1.45 }), b: P('Corte Sangrento', 'Cura 12% do dano e deixa o inimigo sangrando', { leech: .12, fx: 'bleed' }), m: P('Decapitar', 'Dano dobrado em quem está com menos de 35% da vida') },
      heroic_charge: { lv: 2, tag: 'avanço · atordoa', a: P('Aríete', 'Atordoa por mais 1,2 s', { stun: 1.2 }), b: P('Passo de Guerra', 'Recarrega 40% mais rápido', { cdMul: .6 }), m: P('Quebra-Linhas', 'Quem é atingido fica exposto: leva +20% de dano por 5 s') },
      shield_wall: { lv: 4, tag: 'defesa', a: P('Fortaleza', 'Dura mais 3 s', { dur: 3 }), b: P('Segundo Fôlego', 'Também cura 22% da vida', { heal: .22 }), m: P('Represália', 'Cada golpe aparado volta como contra-ataque') },
      whirlwind: { lv: 6, tag: 'área em volta', a: P('Tempestade de Aço', '+35% de dano e alcance maior', { dmgMul: 1.35, radiusMul: 1.2 }), b: P('Dança Vermelha', 'Cura 10% do dano causado', { leech: .10 }), m: P('Olho da Tormenta', 'Puxa os inimigos para dentro e acerta um terceiro giro') },
      seismic_slam: { lv: 9, tag: 'área grande', a: P('Falha Geológica', '+40% de dano', { dmgMul: 1.4 }), b: P('Tremor', 'Atordoa por 1,8 s', { dmgMul: .95, stun: 1.8 }), m: P('Réplicas', 'O chão treme de novo e causa mais 60% do dano') },
      war_flame_blade: { lv: 1, shop: true, tag: 'área · fogo', a: P('Aço em Brasa', '+40% de dano', { dmgMul: 1.4 }), b: P('Línguas de Fogo', 'Área 35% maior', { radiusMul: 1.35 }), m: P('Trilha Ardente', 'O chão continua queimando por 4 s') },
      war_war_cry: { lv: 1, shop: true, tag: 'reforço · atordoa', a: P('Fúria Contagiante', 'O reforço de ataque dura mais 4 s', { dur: 4 }), b: P('Grito de Terror', 'Quem ouve fica fraco: causa 30% menos dano por 6 s', { fx: 'weak' }), m: P('Chamado às Armas', 'Adianta em 3 s a recarga das outras técnicas') },
      war_titan: { lv: 60, tag: 'suprema · três golpes', a: P('Braço do Mundo', '+40% de dano', { dmgMul: 1.4 }), b: P('Terra Aberta', 'Atordoa por mais 1,2 s', { stun: 1.2 }), m: P('Quarto Golpe', 'Mais uma martelada') },
      war_judgment: { lv: 20, tag: 'suprema · área · atordoa', a: P('Pena de Morte', '+40% de dano', { dmgMul: 1.4 }), b: P('Peso da Lei', 'Atordoa por mais 1,5 s', { stun: 1.5 }), m: P('Sem Recurso', 'Dano dobrado em quem está com menos de 35% da vida') }
    },
    passives: [
      { id: 'pele', icon: '🛡️', name: 'Pele de Ferro', text: '−5% de dano recebido por grau' },
      { id: 'braco', icon: '💪', name: 'Braço Pesado', text: '+4% de dano por grau' },
      { id: 'sede', icon: '🩸', name: 'Sede de Batalha', text: 'Cura +2% do dano causado por grau' },
      { id: 'folego', icon: '⏳', name: 'Fôlego de Guerra', text: '−3% de recarga por grau' }
    ]
  },
  archer: {
    skills: {
      rapid_shot: { lv: 1, tag: 'um alvo', a: P('Rajada', '+35% de dano', { dmgMul: 1.35 }), b: P('Pontas de Víbora', 'Envenena o alvo', { fx: 'poison' }), m: P('Aljava Sem Fundo', 'Dispara 5 flechas em vez de 3') },
      evasive_leap: { lv: 2, tag: 'fuga · congela', a: P('Gelo Negro', 'Congela por mais 1,6 s', { stun: 1.6 }), b: P('Pés Leves', 'Recarrega 40% mais rápido', { cdMul: .6 }), m: P('Campo Minado', 'A armadilha fica armada por 9 s e pega quem entrar') },
      piercing_arrow: { lv: 4, tag: 'linha reta', a: P('Estrela Cadente', '+45% de dano, recarga 10% maior', { dmgMul: 1.45, cdMul: 1.1 }), b: P('Flecha em Brasa', 'Incendeia quem atravessar', { fx: 'burn' }), m: P('Ponto Fraco', 'Quem é atravessado leva +20% de dano por 5 s') },
      eagle_eye: { lv: 6, tag: 'reforço', a: P('Visão do Caçador', 'Dura mais 4 s', { dur: 4 }), b: P('Foco Sereno', 'Recarrega 35% mais rápido', { cdMul: .65 }), m: P('Tiro Certeiro', 'Com o olho ativo, a flecha comum atravessa os inimigos') },
      arrow_rain: { lv: 9, tag: 'área grande', a: P('Dilúvio', '+20% de dano e área maior', { dmgMul: 1.2, radiusMul: 1.2 }), b: P('Chuva Tóxica', 'Envenena a área', { fx: 'poison', dotMul: .5 }), m: P('Tempestade Longa', 'A chuva cai pelo dobro do tempo') },
      arc_poison_arrow: { lv: 1, shop: true, tag: 'um alvo · veneno', a: P('Peçonha Forte', 'O veneno causa 60% mais dano', { dotMul: 1.6 }), b: P('Contágio', 'O veneno passa para quem estiver a 6 m', { spread: 6 }), m: P('Sangue Podre', 'O envenenado leva +20% de dano por 5 s') },
      arc_wind_step: { lv: 1, shop: true, tag: 'avanço · leque', a: P('Vendaval', '+40% de dano', { dmgMul: 1.4 }), b: P('Brisa', 'Recarrega 35% mais rápido', { cdMul: .65 }), m: P('Vento a Favor', 'Depois do avanço, atira 30% mais rápido por 6 s') },
      arc_dragon: { lv: 60, tag: 'suprema · área', a: P('Chama Antiga', '+35% de dano', { dmgMul: 1.35 }), b: P('Vento Eterno', 'Recarrega 30% mais rápido', { cdMul: .7 }), m: P('Duas Voltas', 'O dragão dá mais uma volta: mais dois acertos') },
      arc_hunt: { lv: 20, tag: 'suprema · área grande', a: P('Céu Partido', '+35% de dano', { dmgMul: 1.35 }), b: P('Matilha de Luz', 'Recarrega 30% mais rápido', { cdMul: .7 }), m: P('Noite Longa', 'Mais três levas de flechas') }
    },
    passives: [
      { id: 'olho', icon: '👁️', name: 'Olho Afiado', text: '+3% de chance de crítico por grau' },
      { id: 'corda', icon: '🏹', name: 'Corda Tensa', text: '+4% de dano por grau' },
      { id: 'passos', icon: '👢', name: 'Passos de Vento', text: '+4% de velocidade por grau' },
      { id: 'aljava', icon: '⏳', name: 'Mãos Rápidas', text: '−3% de recarga por grau' }
    ]
  },
  dark_mage: {
    skills: {
      shadow_lance: { lv: 1, tag: 'um alvo · maldição', a: P('Lança do Vazio', '+40% de dano', { dmgMul: 1.4 }), b: P('Lança Sedenta', 'Cura 25% do dano causado', { leech: .25 }), m: P('Empalar', 'A lança atravessa todos na linha') },
      soul_drain: { lv: 2, tag: 'área à frente · cura', a: P('Banquete', 'Cura mais 30% do dano', { leech: .30 }), b: P('Grito das Almas', '+40% de dano', { dmgMul: 1.4 }), m: P('Colheita', 'Cada alma drenada dá +4% de dano por 8 s (até +24%)') },
      raise_dead: { lv: 4, tag: 'invocação', a: P('Guarda de Ossos', 'Esqueletos 50% mais fortes', { dmgMul: 1.5 }), b: P('Praga Ambulante', 'Os golpes deles envenenam', { fx: 'poison', dotMul: .6 }), m: P('Exército Sem Nome', 'Ergue 3 de uma vez, e eles duram o dobro') },
      abyss_pit: { lv: 6, tag: 'área · puxa', a: P('Fome do Abismo', '+40% de dano', { dmgMul: 1.4 }), b: P('Âncora Sombria', 'Amaldiçoa quem estiver dentro', { fx: 'curse' }), m: P('Colapso', 'O poço explode ao fechar') },
      shadow_nova: { lv: 9, tag: 'área em volta', a: P('Eclipse', '+40% de dano, recarga 10% maior', { dmgMul: 1.4, cdMul: 1.1 }), b: P('Terror', 'Atordoa por 1,6 s', { stun: 1.6 }), m: P('Noite Eterna', 'Amaldiçoa todos os atingidos') },
      dk_abyss_chains: { lv: 1, shop: true, tag: 'área · prende', a: P('Farpas', 'As correntes fazem sangrar', { fx: 'bleed' }), b: P('Grilhões', 'Prende por mais 1 s', { stun: 1 }), m: P('Arrastar', 'As correntes puxam todos até você') },
      dk_necro_pact: { lv: 1, shop: true, tag: 'cura · invocação', a: P('Pacto de Sangue', 'Cura mais 20% da vida', { heal: .20 }), b: P('Legião', 'Ergue dois esqueletos'), m: P('Juramento', '+25% de dano por 8 s') },
      dk_gate: { lv: 60, tag: 'suprema · área · prende', a: P('Porta de Sangue', 'Cura 20% do dano', { leech: .2 }), b: P('Porta Larga', '+40% de dano', { dmgMul: 1.4 }), m: P('Sem Trinco', 'O portão fica aberto por mais tempo: mais dois pulsos') },
      dk_reaper: { lv: 20, tag: 'suprema · área · cura', a: P('Foice Cheia', '+40% de dano', { dmgMul: 1.4 }), b: P('Colher Vidas', 'Cura mais 20% do dano', { leech: .2 }), m: P('Todos Vêm', 'Quem é atingido leva +20% de dano por 5 s') }
    },
    passives: [
      { id: 'pacto', icon: '🌑', name: 'Pacto Sombrio', text: '+4% de dano por grau' },
      { id: 'fome', icon: '🩸', name: 'Fome de Almas', text: 'Cura +2% do dano causado por grau' },
      { id: 'ossos', icon: '🦴', name: 'Ossos Antigos', text: 'Esqueletos 15% mais fortes e 5 s a mais por grau' },
      { id: 'mente', icon: '⏳', name: 'Mente Fria', text: '−3% de recarga por grau' }
    ]
  }
};
export const TREE_CLASSES = Object.keys(CLASS_TREE);
export const treeSkill = (cls, id) => CLASS_TREE[cls]?.skills[id] || null;

// ---------- o que está gravado: { path: {técnica: 'a'|'b'}, master: [técnicas], pas: {passiva: grau}, grand: bool } ----------
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export function cleanTree(cls, raw) {
  const T = CLASS_TREE[cls], r = raw && typeof raw === 'object' ? raw : {}, out = { path: {}, master: [], pas: {}, grand: !!r.grand };
  if (!T) return out;
  for (const [k, v] of Object.entries(r.path || {})) if (own(T.skills, k) && (v === 'a' || v === 'b')) out.path[k] = v;
  for (const k of Array.isArray(r.master) ? r.master : []) if (own(T.skills, k) && out.path[k] && !out.master.includes(k)) out.master.push(k);
  for (const p of T.passives) { const n = Math.floor(Number(r.pas?.[p.id]) || 0); if (n > 0) out.pas[p.id] = Math.min(PASSIVE_RANKS, n); }
  return out;
}
export const spentPoints = t => Object.keys(t.path).length * PATH_COST + t.master.length * MASTER_COST + Object.values(t.pas).reduce((a, b) => a + b, 0);
export const freePoints = (t, level) => Math.max(0, Math.max(1, level | 0) - 1 - spentPoints(t));

export function skillLocked(cls, id, level, t) { const s = treeSkill(cls, id); return !!s && !t?.grand && level < s.lv; }
export const canPath = (cls, id, key, level, t) => !!treeSkill(cls, id)?.[key] && (key === 'a' || key === 'b') && level >= Math.max(PATH_LV, treeSkill(cls, id).lv) && t.path[id] !== key && (t.path[id] ? true : freePoints(t, level) >= PATH_COST);
export const canMaster = (cls, id, level, t) => !!treeSkill(cls, id) && !!t.path[id] && !t.master.includes(id) && level >= masterLv(treeSkill(cls, id).lv) && freePoints(t, level) >= MASTER_COST;
export const canPassive = (cls, id, level, t) => { const n = t.pas[id] || 0; return !!CLASS_TREE[cls]?.passives.some(p => p.id === id) && n < PASSIVE_RANKS && level >= passiveLv(n + 1) && freePoints(t, level) >= 1; };

// Técnica pronta para usar: junta o caminho, a maestria e as passivas num só lugar.
// mastery = nível de maestria (0 a 5): cada um dá +3% de dano, −3% de recarga e −4% de custo.
export function evolved(cls, id, t, mastery = 0) {
  const s = treeSkill(cls, id), p = s && t?.path[id] ? s[t.path[id]] : null, pas = t?.pas || {}, m = Math.max(0, Math.min(5, mastery));
  const cdPas = (pas.folego || 0) + (pas.aljava || 0) + (pas.mente || 0);
  return {
    path: p ? t.path[id] : '', master: !!s && !!t?.master.includes(id),
    dmgMul: (p?.dmgMul || 1) * (1 + .03 * m), cdMul: (p?.cdMul || 1) * (1 - .03 * m) * (1 - .03 * cdPas), costMul: (p?.costMul || 1) * (1 - .04 * m), radiusMul: p?.radiusMul || 1,
    stun: p?.stun || 0, leech: p?.leech || 0, heal: p?.heal || 0, dur: p?.dur || 0, dotMul: p?.dotMul || 1, spread: p?.spread || 0, fx: p?.fx || null
  };
}
// O que as passivas dão o tempo todo (somado aos atributos em meta/rpg_state.js e magic/class_skills.js)
export function passiveBonuses(t) {
  const n = k => t?.pas?.[k] || 0;
  return { dmgMul: 1 + .04 * (n('braco') + n('corda') + n('pacto')), taken: 1 - .05 * n('pele'), leech: .02 * (n('sede') + n('fome')), crit: .03 * n('olho'), speedMul: 1 + .04 * n('passos'), boneMul: 1 + .15 * n('ossos'), boneLife: 5 * n('ossos') };
}
