// Para onde ir em CADA etapa das missões principais, no online e no solo. Puro, testado no Node: nenhuma etapa pode ficar sem direção.
import { gateOf } from '../online/gates_calc.js';
import { RETURN_GATE, SKY_GATE, inSky } from '../world/sky_isles_calc.js';
// Devolve { x, z, text, go }: o lugar da estrela, a frase do quadro e, quando é um menu que resolve, qual botão mostrar.
export const VAREK = { x: 10, z: -8 }, SELENE = { x: 0, z: -13 };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), near = (list, me) => list.slice().sort((a, b) => far(a, me) - far(b, me))[0], at = (p, text, go) => ({ x: p.x, z: p.z, text, ...(go ? { go } : {}) });
const inFrost = p => p.x < -300 && p.z < -380, safe = p => Math.hypot(p.x, p.z) < 68;
// melhor lugar para subir de nível: o acampamento mais forte que ainda não passa do herói
const huntFor = (camps, lvOf, lv) => { const ok = camps.filter(c => lvOf(c) <= lv + 1); return (ok.length ? ok : camps).reduce((a, b) => ok.length ? lvOf(b) > lvOf(a) ? b : a : lvOf(b) < lvOf(a) ? b : a); };
export const titanWait = min => (min < 15 ? 15 - min : min < 45 ? 45 - min : 75 - min); // Astério aparece aos 15 e aos 45 de cada hora
// quem está lá em cima e precisa descer vai primeiro ao anel de volta
export function onlineGoal(q, cat, c) { const g = goalOf(q, cat, c); return g && inSky(c.me.x) && !inSky(g.x) ? { ...at(RETURN_GATE, 'Fica lá embaixo: desça pelo anel do Cais do Vento') } : g; }
function goalOf(q, cat, c) { // c = { me, lv, titan, free(i), minute, bossUp(id) }
  const mob = id => cat.mobs.find(m => m.id === id), camps = cat.camps.filter(k => !k.boss), lvOf = k => mob(k.mob)?.lv || 1; if (!q) return null;
  const def = cat.quests[q.id] || {}, min = def.minLv || 1;
  if (q.n < 0) { if (c.lv >= min) return at(VAREK, 'Missão nova: toque em 📜 para aceitar'); const h = huntFor(camps, k => k.lv || lvOf(k), c.lv); return at(inSky(h.x) && !inSky(c.me.x) ? SKY_GATE : h, `Chegue ao nível ${min} para continuar. Bom lugar para caçar: siga a estrela`); }
  if (q.n >= q.count) return at(VAREK, '✅ Pronta: toque em 📜 e receba o prêmio');
  const [kind, id] = q.mob.includes(':') ? q.mob.split(':') : ['mob', q.mob];
  if (kind === 'choice') return at(VAREK, 'Fale com o Capitão Varek e escolha um lado');
  if (kind === 'run') return at(gateOf(id), safe(c.me) ? 'Siga a estrela até o portal, ou entre pelo botão. Dá para ir sozinho' : 'O portal da masmorra fica na praça: siga a estrela', safe(c.me) ? 'run:' + id : '');
  if (kind === 'mat') { const all = cat.nodes.map(([x, z, k], i) => ({ x, z, k, i })).filter(n => n.k === id), up = all.filter(n => c.free(n.i)); return at(near(up.length ? up : all, c.me), 'Chegue perto da pedra e toque em Colher'); }
  if (id === 'mundial') return c.titan ? at(c.titan, 'O Titã está no reino! Siga a estrela') : at(VAREK, `O Titã aparece de meia em meia hora. Próximo em ${titanWait(c.minute)} min`);
  const camp = kind === 'boss' ? cat.camps.find(k => k.id === id) : near(camps.filter(k => k.mob === id), c.me); if (!camp) return at(VAREK, 'Fale com o Capitão Varek, na praça');
  if (inSky(camp.x) && !inSky(c.me.x)) return at(SKY_GATE, 'Fica nas Ilhas do Céu. Entre no anel de pedra, na beira do lago: siga a estrela', safe(c.me) ? 'sky' : '');
  const wet = camp.x > 420 && camp.z > 560 && !(c.me.x > 420 && c.me.z > 520); if (wet) return at(camp, 'Fica no Pântano Sombrio. Da praça, vá pelo botão abaixo', safe(c.me) ? 'bog' : '');
  const cold = camp.x < -300 && camp.z < -440 && !inFrost(c.me); if (cold) return at(camp, 'Fica nos Picos Gelados. Da praça, vá pelo botão abaixo', safe(c.me) ? 'frost' : '');
  if (kind === 'boss' && far(camp, c.me) < 45 && !c.bossUp(id)) return at(camp, 'O chefe caiu há pouco. Ele volta aqui em alguns minutos');
  return at(camp, kind === 'boss' ? 'Derrote o chefe: siga a estrela' : 'Siga a estrela até o acampamento');
}
// solo: s = { quests, status(q), realm, lv, me, zones, bosses, mobLv(id), realmName(id), canGo(id) }
export function soloGoal(s) {
  const all = s.quests, st = q => s.status(q), home = s.realm === 'valdoria', back = 'Volte a Valdória: fale com Selene, no portal', varek = text => at(VAREK, text);
  const ready = all.find(q => st(q) === 'ready'); if (ready) return { ...varek('✅ Volte ao Capitão Varek'), q: ready };
  const act = all.find(q => st(q) === 'active');
  if (act) {
    const spots = [...s.zones.filter(z => act.targets.includes(z.mobId)).map(z => ({ x: z.x, z: z.z, realm: z.realm, lv: s.mobLv(z.mobId) })), ...(act.bossOnly ? s.bosses.map(b => ({ x: b.x, z: b.z, realm: b.realm, lv: b.lv, down: (s.bossWait?.(b.id) || 0) > 0 })) : [])].filter(p => s.canGo(p.realm)), here = spots.filter(p => p.realm === s.realm);
    // primeiro o que dá para vencer; depois o mais perto
    if (here.length) { const fair = here.filter(p => p.lv <= s.lv + 3); const up = (fair.length ? fair : here).filter(p => !p.down), to = near(up.length ? up : fair.length ? fair : here, s.me); return { ...at(to, to.down ? 'O chefe caiu há pouco. Ele volta aqui em alguns minutos' : 'Siga a estrela'), q: act }; }
    if (spots.length) { const to = spots.sort((a, b) => a.lv - b.lv)[0]; return { ...at(SELENE, to.realm === 'valdoria' ? back : `Fale com Selene, no portal, e viaje para ${s.realmName(to.realm)}`), q: act }; }
    return { ...varek('Fale com o Capitão Varek'), q: act };
  }
  const open = all.find(q => st(q) === 'available'); if (open) return { ...varek('Missão nova com o Capitão Varek, na praça'), q: open };
  const next = all.find(q => st(q) === 'locked'); if (!next) return null;
  const zs = s.zones.filter(z => z.realm === s.realm); if (!zs.length) return { ...at(SELENE, back), q: next }; const h = huntFor(zs, z => s.mobLv(z.mobId), s.lv); return { ...at(h, `Chegue ao nível ${next.reqLv} para a próxima missão. Bom lugar para caçar: siga a estrela`), q: next };
}
