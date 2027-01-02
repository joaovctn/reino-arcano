// Bestiário do mundo online: abates por espécie, bônus de dano e a história de cada uma, liberada aos poucos.
// @imports-begin
import { online } from './state.js';
import { mkEl, openPanel } from './ui.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { GAP_TIP, KINS, kinsOfMob } from './kin_calc.js';
// @imports-end
const BONUS = ['', '+2%', '+4%', '+6%', '+10%'];
// três trechos por criatura: abrem no 1º, no 2º e no 3º marco
export const LORE = {
  wolf: ['🐺', 'Anda em bando e respeita a cidade: nunca cruzou o portão.', 'Os pastores juram que eles uivam para o norte, nunca para a lua.', 'Quando o sino da Catedral tocava, os lobos desciam e deitavam na praça. Pararam no ano em que o sino calou.'],
  boar: ['🐗', 'Cego de raiva e quase cego de verdade. Avança no barulho.', 'As presas crescem a vida inteira. As maiores viraram cabo de espada.', 'Antes da guerra eram criados soltos nos campos do leste. Ninguém voltou para buscar.'],
  acid_slime: ['🟢', 'Não tem olhos, não tem fome. Só segue o calor.', 'Os alquimistas guardam uma gota em vidro grosso. O vidro fino não dura a noite.', 'A primeira saiu do poço velho, na semana em que a água ficou doce demais.'],
  goblin: ['👺', 'Rouba o que brilha e enterra. Depois esquece onde.', 'Contam até quatro. O quinto é sempre “muitos”.', 'Krag foi o primeiro a contar até cem. Foi assim que virou rei.'],
  bandit: ['🗡️', 'Gente comum numa estrada ruim.', 'Metade ainda usa o cinto da guarda real, com o brasão raspado.', 'O soldo parou de chegar um inverno antes de eles pararem de obedecer.'],
  skeleton: ['💀', 'Luta com a postura do soldado que foi.', 'Se você disser a senha antiga do portão, ele hesita. Ninguém vivo lembra a senha.', 'Foram enterrados de armadura porque alguém já sabia que iam precisar dela.'],
  spider: ['🕷️', 'Espera. É só o que ela faz, e faz melhor que todo mundo.', 'A seda não queima. As bandeiras do castelo eram feitas dela.', 'As mais velhas tecem sempre o mesmo desenho: uma torre com sete janelas.'],
  orc: ['👹', 'Grande, lento e paciente. Os três juntos são o problema.', 'Marcam um risco no braço por inverno sem guerra. São poucos riscos.', 'Vieram fugindo de alguma coisa no sul. Nunca disseram do quê.'],
  cursed_knight: ['⚔️', 'Não ataca pelas costas. É a única coisa que sobrou dele.', 'O elmo não sai. Os que tentaram abrir acharam outro elmo por dentro.', 'Juraram servir ao rei até o fim. Malakor só mudou quem era o rei.'],
  necro: ['🧙', 'Fala baixo com quem já morreu e grita com quem está vivo.', 'Aprenderam a arte para se despedir. Alguns não quiseram parar.', 'O primeiro deles ergueu a própria filha. Ela não o reconheceu.'],
  troll: ['🧌', 'O frio fecha as feridas dele. O fogo, não.', 'Dorme de pé, encostado na montanha, e a neve cobre.', 'Há picos nos mapas antigos que hoje não estão mais lá.'],
  gargoyle: ['🗿', 'De dia, uma pedra feia. De noite, uma pedra feia que voa.', 'Foram postas nos telhados para vigiar. Continuam vigiando.', 'Olham todas para o mesmo lado. É o lado da Catedral.'],
  minotaur: ['🐂', 'Nunca se perdeu. Quem se perde são os outros.', 'As correntes que arrasta não prendem nada. São troféus.', 'Astério tinha um nome antes do labirinto, e ainda responde por ele.'],
  drowned: ['🌊', 'Anda devagar porque ainda sente a correnteza.', 'Usa a roupa do dia em que a cidade afundou: era feriado.', 'Bate nas portas. Quer saber por que ninguém abriu os portões.'],
  bogtoad: ['🐸', 'O que ele não consegue digerir vira pedra na barriga.', 'Cresce enquanto houver o que engolir. Ninguém viu um velho.', 'Um deles engoliu o sinete do rei, e desde então não coaxa.'],
  hag: ['🧹', 'Ferve água do pântano e escuta o que ela diz ao borbulhar.', 'Eram as lavadeiras do palácio. Lavaram a roupa daquela noite.', 'Sabem o nome do rei. Quem tenta dizer, engasga com água.'],
  kingsguard: ['🗡️', 'Não tem rosto porque ninguém se lembra dele.', 'Jurou guardar a porta. Ninguém voltou para dispensar.', 'Quando cai, por um instante o elmo mostra alguém. Aí some.'],
  storm_wolf: ['🌩️', 'O pelo estala antes do trovão. É ele que chama.', 'Subiram atrás da lua e ninguém avisou que ela tinha dono.', 'Uivam para baixo. Têm saudade do chão.'],
  sky_golem: ['🗿', 'Cada pedra dele tem o nome de um pedreiro.', 'Foram a muralha da primeira Valdória. A cidade caiu, eles não.', 'A última ordem foi: ninguém desce. Por isso batem em quem sobe.'],
  high_wyvern: ['🐲', 'Dorme voando. Só pousa para morrer.', 'Põe os ovos no osso de outra serpe.', 'Não caça por fome: empurra alguma coisa para longe da ilha grande.'],
  ash_lord: ['🔥', 'Onde ele pisa, a noite fica com um buraco.', 'Era o acendedor das estrelas. Trocou de lado no serviço.', 'Sopra as velas em Valdória quando venta do norte.'],
  broken_seraph: ['🎭', 'Tinha rosto. Foi arrancado para que não dissesse um nome.', 'Seis asas, e nenhuma serve mais para voar.', 'Os olhos do halo não piscam juntos. Um deles está olhando para você agora.'],
  star_eater: ['🌌', 'Corre com braços porque comeu quem tinha pernas.', 'O brilho dentro da boca é tudo o que falta no céu.', 'Quando morre, por um segundo, a noite fica com uma estrela a mais.'],
  hollow_giant: ['🗽', 'Não há ninguém dentro da armadura. Ela continua andando.', 'As luzes no peito já foram gente. Ainda conversam entre si.', 'Carregou o sino do coro nas costas até o sino cair.'],
  night_stalker: ['👁️', 'De longe são só dois olhos. De perto, tarde demais.', 'Anda curvado porque aprendeu a passar por janelas.', 'Copia o jeito de andar de quem ele seguiu por último.'],
  hanged: ['🪢', 'A corda não está presa em nada. Ela segura a corda.', 'Cochicha o nome de quem fez o nó. São muitos nomes.', 'Foi inocentada no dia seguinte. Leram a carta para a praça vazia.'],
  hunger_moon: ['🌘', 'A lua mingua porque isto aqui come.', 'A luz na barriga é de quem saiu para procurar outra pessoa no escuro.', 'Nas noites sem lua ela está dormindo. É quando dá para viajar.'],
  marrow_worm: ['🪱', 'Come o osso por dentro. Por fora, nem um risco.', 'Nasce sem olhos: nunca houve o que ver lá dentro.', 'Tem quatro pálpebras em volta da boca. Ela é o que ele usa para olhar.'],
  rib_warden: ['🦴', 'A serpe morreu, mas as costelas continuaram protegendo.', 'Desgarrou-se sozinha da parede e aprendeu a andar.', 'O coração pequeno no peito bate junto com o grande. Nunca depois, nunca antes.'],
  clot: ['🩸', 'Não ataca ninguém. Só quer chegar.', 'Procura a ferida mais próxima. Quase sempre é o Coração.', 'Se você ficar parado o bastante, a ferida mais próxima pode ser a sua.'],
  serpe_heart: ['🫀', 'Ysgarth morreu há cem anos. Ninguém contou a ele.', 'A cicatriz é da mordida de Azhurel. Ele mastigou tudo, menos isto.', 'Bate no ritmo de quem está ouvindo. Preste atenção no seu.']
};
const mobOf = id => { const m = online.cat.mobs.find(o => o.id === id); return m ? [m.name, m.lv] : ({ minotaur: ['Minotauro de Tarkan', 14], night_stalker: ['Espreitador', 20], hanged: ['A Enforcada', 22], hunger_moon: ['Fome da Lua', 24], marrow_worm: ['Verme de Tutano', 70], rib_warden: ['Costela-Viva', 72], clot: ['Coágulo', 70], serpe_heart: ['Coração de Ysgarth', 74] })[id] || null; };
// v166: como cada família luta e qual é a resposta (textos em kin_calc.js; quem é de qual família vem do servidor)
function kinRow(k) { const K = KINS[k], p = mkEl('p', 'on-kin'); p.style.borderColor = K.color; p.append(mkEl('b', '', `${K.icon} ${K.name}`), mkEl('span', '', K.does), mkEl('i', '', K.answer)); return p; }
function kinTags(id) { const l = kinsOfMob(online.cat, id); if (!l.length) return null; const p = mkEl('p', 'on-kins'); p.append(mkEl('span', '', 'Luta como:')); for (const k of l) { const b = mkEl('b', '', `${KINS[k].icon} ${KINS[k].name}`); b.style.color = KINS[k].color; p.append(b); } return p; }
export const beastRank = (n, at) => { let r = 0; while (r < at.length && n >= at[r]) r++; return r; };
export function openBeasts() {
  if (!online.me) return; openPanel('📖 Bestiário', b => {
    const at = online.cat.beastAt || [], seen = online.me.beast || {}, all = Object.keys(LORE).filter(mobOf), got = all.filter(id => seen[id]);
    b.append(mkEl('p', 'on-sum', `${got.length} de ${all.length} criaturas conhecidas. Cada marco dá mais dano contra ela, para sempre.`));
    if (online.cat.mobs.some(m => m.kin?.length)) { const box = mkEl('details', 'on-kinbox'); box.append(mkEl('summary', '', '⚔️ Como cada família luta (e como responder)')); for (const k of Object.keys(KINS)) box.append(kinRow(k)); const tip = mkEl('p', 'on-kin', GAP_TIP); tip.style.borderColor = '#f0abfc'; box.append(tip); b.append(box); }
    for (const id of all) {
      const n = seen[id] || 0, r = beastRank(n, at), [icon, ...txt] = LORE[id], [name, lv] = mobOf(id), row = mkEl('div', `on-item on-beast${n ? '' : ' off'}`), t = mkEl('div', 'on-it');
      t.append(mkEl('b', '', n ? `${icon} ${name}` : '❔ ???'), mkEl('small', '', `Nível ${lv} · ${n} abatidos${r ? ` · ${BONUS[r]} de dano contra ela` : ''}`)); { const tags = n ? kinTags(id) : null; if (tags) t.append(tags); } for (let i = 0; i < Math.min(3, r); i++) t.append(mkEl('p', 'on-lore', txt[i]));
      if (r < at.length) { const bar = mkEl('div', 'tr-bar'), f = mkEl('i'), from = at[r - 1] || 0; f.style.width = `${Math.min(100, (n - from) / (at[r] - from) * 100)}%`; bar.append(f, mkEl('span', '', `${n} / ${at[r]} → ${BONUS[r + 1]}`)); t.append(bar); } row.append(t); b.append(row);
    }
  });
}
export function onBeast(id, r) { const m = mobOf(id); if (!m) return; toast(`📖 ${m[0]}: marco ${r}`, `${BONUS[r]} de dano contra essa criatura`); sound.perk(); }
