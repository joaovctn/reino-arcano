// Moradores de Valdória: quem são, onde estão a cada hora e o que dizem. Puro (sem tela nem 3D).
// A posição é uma conta sobre a hora do dia, sem sorteio nem memória: por isso todo mundo no reino vê Marta no mesmo lugar.
// Os caminhos entre os lugares vêm prontos de residents_routes.js (node tools/rotas.mjs), já desviando das paredes.
export const PLACES = {
  casa_marta: [4.5, 20], casa_helga: [-5, -26], casa_tobias: [-18, -58], casa_ivo: [5.5, -84], casa_nara: [-20, 8], casa_anselmo: [7, 57], casa_bento: [-1.5, 46], casa_iris: [4.5, -39],
  cisterna: [-.6, 4.2], feira: [3.6, -5.2], taverna: [-8, -34.5], covas: [-37, -59], portao_n: [3.8, -78], mata: [-24, 74], altar: [21.5, -.5], livros: [-7, 6.8], forja: [1.8, 10]
};
const R = (id, name, role, icon, model, tint, off, day) => ({ id, name, role, icon, model, tint, off, day });
// day: [hora de saída, lugar, dentro de casa?, o que faz]. O morador anda até lá e fica até a próxima linha
export const RESIDENTS = [
  R('marta', 'Marta', 'Padeira', '🥖', 'npc_alchemist', '#c9a07a', [.9, .4], [[0, 'casa_marta', 1, 'dorme'], [5.5, 'cisterna', 0, 'balde'], [8, 'feira', 0, 'vende'], [13, 'covas', 0, 'luto'], [15.5, 'cisterna', 0, 'balde'], [18.5, 'casa_marta', 0, 'soleira'], [20.5, 'casa_marta', 1, 'dorme']]),
  R('helga', 'Helga', 'Dona da taverna', '🍺', 'npc_blacksmith', '#b98a6a', [0, -1.4], [[0, 'taverna', 0, 'serve'], [2, 'casa_helga', 1, 'dorme'], [9, 'feira', 0, 'compra'], [11, 'cisterna', 0, 'balde'], [13.5, 'taverna', 0, 'serve']]),
  R('tobias', 'Tobias', 'Coveiro', '⚰️', 'npc_mage', '#6f6a78', [-1.1, .8], [[0, 'covas', 0, 'cava'], [5, 'casa_tobias', 1, 'dorme'], [13, 'taverna', 0, 'bebe'], [16, 'altar', 0, 'reza'], [18.5, 'covas', 0, 'cava']]),
  R('ivo', 'Sargento Ivo', 'Vigília de Valdória', '🛡️', 'npc_captain', '#8fa3c9', [0, 0], [[0, 'portao_n', 0, 'vigia'], [8, 'casa_ivo', 1, 'dorme'], [13, 'forja', 0, 'arma'], [18.5, 'portao_n', 0, 'vigia']]),
  R('nara', 'Nara', 'Vende boatos', '🗝️', 'npc_gatekeeper', '#7d6f9a', [1.2, .9], [[0, 'taverna', 0, 'ouve'], [4, 'casa_nara', 1, 'dorme'], [13.3, 'feira', 0, 'ouve'], [15.5, 'livros', 0, 'ouve'], [18, 'taverna', 0, 'ouve']]),
  R('anselmo', 'Frei Anselmo', 'Capelão', '🕯️', 'npc_mage', '#a89a7a', [1.1, -.9], [[0, 'casa_anselmo', 1, 'dorme'], [4.5, 'altar', 0, 'reza'], [9, 'cisterna', 0, 'benze'], [12, 'altar', 0, 'reza'], [15, 'covas', 0, 'reza'], [18, 'altar', 0, 'reza'], [21.5, 'casa_anselmo', 1, 'dorme']]),
  R('bento', 'Bento', 'Mateiro', '🐾', 'npc_blacksmith', '#7a8f5f', [-1.2, -.7], [[0, 'casa_bento', 1, 'dorme'], [5, 'mata', 0, 'lenha'], [11.5, 'forja', 0, 'afia'], [14.5, 'mata', 0, 'lenha'], [18, 'taverna', 0, 'bebe'], [21.5, 'casa_bento', 1, 'dorme']]),
  R('iris', 'Íris', 'Escriba', '🪶', 'npc_alchemist', '#8a9fb5', [-.2, 2.1], [[0, 'casa_iris', 1, 'dorme'], [7, 'livros', 0, 'escreve'], [12, 'feira', 0, 'compra'], [14, 'altar', 0, 'escreve'], [17, 'livros', 0, 'escreve'], [20, 'taverna', 0, 'escreve'], [23, 'casa_iris', 1, 'dorme']])
];
export const residentById = id => RESIDENTS.find(r => r.id === id) || null;
export const HOUR_S = 20, WALK = 1.7; // um dia do jogo tem 480 s, então cada hora dura 20 s
export const routeKey = (r, i) => `${r.id}${i}`; // trecho que chega na linha i do dia
export const spotOf = (r, i) => { const s = r.day[i], p = PLACES[s[1]], home = s[1].startsWith('casa_'); return [p[0] + (home ? 0 : r.off[0]), p[1] + (home ? 0 : r.off[1])]; };
export const stepAt = (r, hour) => { let i = r.day.length - 1; for (let k = 0; k < r.day.length; k++) if (hour >= r.day[k][0]) i = k; return i; };
export function residentAt(r, hour, routes) {
  const i = stepAt(r, hour), s = r.day[i], to = spotOf(r, i), way = routes[routeKey(r, i)] || [to]; let left = ((hour - s[0] + 24) % 24) * HOUR_S * WALK;
  for (let k = 1; k < way.length; k++) { const [ax, az] = way[k - 1], [bx, bz] = way[k], d = Math.hypot(bx - ax, bz - az); if (left < d) { const u = left / d; return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(bx - ax, bz - az), walk: true, inside: false, act: 'anda', place: s[1] }; } left -= d; }
  return { x: to[0], z: to[1], yaw: null, walk: false, inside: !!s[2], act: s[3], place: s[1] };
}
// ---------- falas ----------
// Cada morador tem falas por atividade; as que têm condição entram quando ela vale e vêm primeiro
const L = {
  marta: {
    balde: ['A água do poço está mais fria este ano. Meu avô dizia que isso é gente andando lá embaixo.', 'Dois baldes. Um para o pão, outro para lavar o que ficou na porta de noite.'], vende: ['Pão de centeio. Duro por fora, e por dentro também. Como todo mundo aqui.', 'Se for sair da cidade, leve dois. Se não voltar, eu entendo.'],
    luto: ['Três anos hoje. Ou ontem. A gente perde a conta quando ninguém corrige.', 'Ele foi com a guarda para o norte. Voltou o cavalo.'], soleira: ['Fecho a porta antes do sino. Você devia fazer o mesmo.'], anda: ['Ando e falo. Se parar, esfria o pão.'],
    se: [['refugeA', 'As famílias do acampamento comem do meu pão. Não cobro. Alguém tem que não cobrar.'], ['refugeB', 'Você mandou as famílias embora. Eu ainda ouço as crianças na estrada.']]
  },
  helga: { serve: ['Cerveja, sopa ou silêncio. O silêncio é mais caro.', 'Regra da casa: arma na mesa, mão longe dela.', 'O homem do canto não fala há uma semana. Continua pagando.'], compra: ['Nabo, nabo e nabo. Se alguém achar uma galinha viva, me chama.'], balde: ['A sopa é nove partes de água e uma de esperança.'], anda: ['Abro depois do meio-dia. Fecho quando o último cai.'], se: [['lv15', 'Falam de você aqui dentro. Metade é mentira. A outra metade é pior.'], ['night', 'Fica até amanhecer. Ninguém cobra cadeira de noite.']] },
  tobias: { cava: ['Cavo fundo. Duas vezes mais fundo do que meu pai cavava.', 'Se ouvir batida, não é o vento. Mas também não abra.', 'Esta aqui está vazia. Ainda não sei de quem é.'], bebe: ['Bebo de dia. De noite preciso das duas mãos.'], reza: ['Não rezo por eles. Rezo para que fiquem.'], anda: ['Não me siga. Quem me segue acaba me dando trabalho.'], se: [['cinza', 'A Ordem lembra do seu nome. Isso é raro, e nem sempre é bom.'], ['necro', 'Você fala com eles. Eu só enterro. Um de nós dois está fazendo errado.']] },
  ivo: { vigia: ['Nada no horizonte. É o que eu diria de qualquer jeito.', 'Conto as tochas de hora em hora. Quando falta uma, toco o sino.', 'O portão aguenta. A gente é que range.'], arma: ['Borin diz que a lâmina está boa. Borin não fica na muralha.'], anda: ['Ronda. Anda comigo ou sai da frente.'], se: [['vigilia', 'Descansar, soldado. Você é dos nossos.'], ['refugeB', 'Com as estacas novas eu durmo. Pouco, mas durmo.'], ['hearth', 'Aquele coração em brasa na praça me dá sede.']] },
  nara: { ouve: ['Eu não roubo mais. Agora só escuto, que rende melhor.', 'Todo mapa mente em doze lugares. Eu sei alguns.', 'O capitão sabe mais do que conta. Todo mundo que manda sabe.'], anda: ['Está me seguindo ou é o seu jeito de andar?'], se: [['found6', 'Você já achou mais do que eu vendi. Devia me pagar comissão.'], ['found12', 'Todos os doze. Agora o reino sabe que você sabe. Durma de costas para a parede.']] },
  anselmo: { reza: ['Acendo uma vela por dia. Faz tempo que o número de velas não dá.', 'Deus ouve. Responder é outra conversa.'], benze: ['Benzo o poço toda manhã. Se eu esquecer, você vai notar pelo cheiro.'], anda: ['Vou de um altar a outro. O caminho também conta.'], se: [['heartb', 'O coração de Vulkar bate no altar. No começo eu contava. Agora ele me acompanha.'], ['night', 'De noite a fé pesa mais. Leve luz.']] },
  bento: { lenha: ['Árvore boa não range antes de cair. Gente também não.', 'Tem rastro de lobo grande perto da trilha. Grande demais.'], afia: ['Machado cego mata o dono.'], bebe: ['Lá fora o silêncio tem dente. Aqui tem Helga.'], anda: ['Mantenha o vento no rosto. O resto a mata ensina.'], se: [['trilha', 'Irmão de trilha não paga a primeira caneca.'], ['hunts', 'Vi o que você fez com a presa marcada. Limpo. Meu pai teria aprovado.']] },
  iris: { escreve: ['Escrevo o que acontece. Depois risco o que não deixam.', 'Seu nome já está em três páginas. Uma delas é boa.', 'Falta uma página no Grimório. Eldrin finge que não sabe.'], compra: ['Tinta, papel e pão. Quando falta moeda, corto o pão.'], anda: ['Estou atrasada para uma coisa que já aconteceu.'], se: [['trial', 'Escrevi seu juramento com tinta boa. Não me faça riscar.'], ['ch4', 'Glacius foge de alguma coisa. Anotei a pergunta. Ninguém trouxe a resposta.']] }
};
export const talkFlags = c => ({ refugeA: c.refuge === 'a', refugeB: c.refuge === 'b', hearth: c.heart === 'a', heartb: c.heart === 'b', lv15: c.level >= 15, night: c.hour >= 20 || c.hour < 5, cinza: c.fac === 'cinza', vigilia: c.fac === 'vigilia', trilha: c.fac === 'trilha', necro: c.cls === 'dark_mage', found6: c.found >= 6 && c.found < 12, found12: c.found >= 12, hunts: c.hunts > 0, trial: !!c.trial, ch4: !!c.ch4 });
export function talkLines(id, act, c) { const t = L[id], f = talkFlags(c); return [...t.se.filter(([k]) => f[k]).map(s => s[1]), ...(t[act] || t.anda)]; }
export const ALL_LINES = Object.values(L).flatMap(t => Object.entries(t).flatMap(([k, v]) => k === 'se' ? v.map(s => s[1]) : v)), LINE_FLAGS = Object.values(L).flatMap(t => t.se.map(s => s[0])), LINE_ACTS = Object.fromEntries(Object.entries(L).map(([k, t]) => [k, Object.keys(t)]));
