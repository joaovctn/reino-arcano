// v166: famílias de monstros. Quem decide tudo é o servidor (Zone.Families.cs); aqui ficam só os textos e a conta do aviso
// que aparece em cima do monstro. Sem three nem DOM: os testes do Node leem este arquivo.
export const KINS = {
  bruto: { icon: '💢', color: '#ff5a3d', name: 'Bruto', does: 'Carrega um golpe pesado que não se apara nem se aguenta na Muralha.', answer: 'Saia do círculo vermelho: ele erra e fica aberto por 2 s.' },
  matilha: { icon: '🐺', color: '#f59e0b', name: 'Matilha', does: 'Sozinho bate fraco; cada parceiro perto soma força, e a morte de um enfurece os outros.', answer: 'Mate dois quase juntos (golpe em área) e o bando se abala em vez de se enfurecer.' },
  escaramucador: { icon: '🏹', color: '#fbbf24', name: 'Escaramuçador', does: 'Recua e atira de longe.', answer: 'Prenda, atordoe ou alcance de longe. Depois de recuar muito ele para, sem fôlego.' },
  curandeiro: { icon: '✚', color: '#4ade80', name: 'Curandeiro', does: 'Canta uma cura para o aliado mais ferido.', answer: 'Mate primeiro, ou corte o canto com atordoamento ou com um golpe forte.' },
  escudeiro: { icon: '🛡️', color: '#93c5fd', name: 'Escudeiro', does: 'De frente, o escudo segura quase todo o golpe.', answer: 'Bata logo depois do golpe dele, pelas costas, ou quebre o escudo com golpes fortes.' },
  conjurador: { icon: '🌀', color: '#c084fc', name: 'Conjurador', does: 'Marca o chão onde você está e a área estoura.', answer: 'Saia do círculo roxo, ou corte o canto como o do curandeiro.' },
};
export const KIN_OF_JOB = { curandeiro: 'curandeiro', escudeiro: 'escudeiro', atirador: 'escaramucador', conjurador: 'conjurador' };
// o que o servidor manda na ficha do monstro (função no bando ou família) → arquétipo
export const kinOf = tag => KIN_OF_JOB[tag] || (KINS[tag] ? tag : '');
// arquétipos de uma espécie, do catálogo do servidor (mobs[].kin); lista vazia se o servidor for antigo
export const kinsOfMob = (cat, id) => (cat?.mobs?.find(m => m.id === id)?.kin || []).filter(k => KINS[k]);

// ---------- o aviso em cima do monstro ----------
// preparo (tem barra que enche até o golpe): bruto, circulo, cura · estado (só o ícone, por um tempo): furia, abalo, aberta, cansado, errou
const PREP = { bruto: ['💢', '#ff5a3d'], circulo: ['🌀', '#c084fc'], cura: ['✚', '#4ade80'] };
const MOOD = { furia: ['😡', '#ff5a3d'], abalo: ['💫', '#93c5fd'], aberta: ['🔓', '#fde047'], cansado: ['💤', '#cbd5e1'], errou: ['😵', '#fde047'] };
export const isPrep = what => !!PREP[what];
export function kinSet(e, what, secs, now) { if (!e || !(secs > 0)) return; if (PREP[what]) e.kinPrep = { what, t0: now, dur: secs * 1000 }; else if (MOOD[what]) { (e.kinMood ||= {})[what] = now + secs * 1000; if (what === 'abalo') delete e.kinMood.furia; } }
export function kinClear(e) { if (e) e.kinPrep = null; }
export const guardDown = (e, now) => !!e?.kinMood && e.kinMood.aberta > now;
// o que desenhar agora: { icon, color, frac } (frac < 0 = sem barra) ou null. O preparo ganha do estado: é o que pede resposta já.
export function kinBadge(e, now) {
  const p = e?.kinPrep; if (p) { if (now - p.t0 <= p.dur + 150) { const [icon, color] = PREP[p.what]; return { icon, color, frac: Math.max(0, Math.min(1, (now - p.t0) / p.dur)) }; } e.kinPrep = null; }
  const m = e?.kinMood; if (!m) return null;
  for (const k of ['errou', 'furia', 'abalo', 'cansado']) if (m[k] > now) { const [icon, color] = MOOD[k]; return { icon, color, frac: -1 }; } // "aberta" aparece no lugar do escudo, no nome
  return null;
}

// v174: uma linha no bestiário (os números são os de Zone.Gap.cs)
export const GAP_TIP = 'Brecha e ímpeto: cada resposta certa abre uma brecha de 3 s, e a sua próxima técnica naquele monstro sai crítica e 50% mais forte. Brecha aproveitada, sequência fechada e abate sem apanhar sobem o ímpeto (⚡ até 5): +2% de vigor, mana e maestria por ponto. Apanhar forte ou 8 s sem lutar derruba.';
