// v168: maestria por tipo de arma e de armadura. Quem decide TUDO é o servidor (WorldData.Maestria.cs → catálogo "mst" e ficha "me.mst");
// @imports-begin
import { armsOf } from '../meta/arms_calc.js';
// @imports-end
// aqui só se lê o que veio: nenhum número de regra mora neste arquivo. Sem three nem DOM: os testes do Node leem este arquivo.
const rule = cat => cat?.mst?.total?.length ? cat.mst : null;
export const mstOn = cat => !!rule(cat);
// nível pela tabela do servidor: total[i] = pontos para ESTAR no nível i + 1
export function mstLevel(pts, cat) { const r = rule(cat); if (!r) return 1; let l = 1; while (l < r.total.length && (pts || 0) >= r.total[l]) l++; return l; }
// a barra: quanto já andei DENTRO do nível e quanto ele pede
export function mstBar(pts, cat) {
  const r = rule(cat), lv = mstLevel(pts, cat); if (!r || lv >= r.total.length) return { lv, top: true, into: 0, need: 0, pct: 1 };
  const into = Math.max(0, (pts || 0) - r.total[lv - 1]), need = r.total[lv] - r.total[lv - 1]; return { lv, top: false, into, need, pct: Math.min(1, into / need) };
}
const marksOf = (track, cat) => { const r = rule(cat); return !r ? [] : track === r.armor ? r.armorMarks : r.marks; };
// o próximo marco acima do meu nível: { at, text } (bônus) ou { at, choice: true, skill } (escolha de variação)
export function mstNext(track, lv, cat) {
  const r = rule(cat); if (!r) return null; const list = marksOf(track, cat).map(m => ({ at: m.at, text: m.text }));
  if (track !== r.armor) for (const v of r.vars[track] || []) list.push({ at: v.at, choice: true, skill: v.skill });
  return list.filter(m => m.at > lv).sort((a, b) => a.at - b.at)[0] || null;
}
const PCT = { dmg: 'dano', basic: 'golpe básico', crit: 'crítico', cd: 'recarga', taken: 'dano recebido' }, DOWN = { cd: 1, taken: 1 };
const pct = v => String(Math.round(v * 1000) / 10);
// o que os marcos já deram, somado: [['dano', '+4%'], ['crítico', '+1.5%']]. O número sai com ponto; quem desenha troca por vírgula em português (maestria.js)
export function mstOwned(track, lv, cat) {
  const sum = {}; for (const m of marksOf(track, cat)) if (lv >= m.at) sum[m.key] = (sum[m.key] || 0) + m.v;
  return Object.entries(sum).map(([k, v]) => [PCT[k] || k, `${DOWN[k] ? '−' : '+'}${pct(v)}%`]);
}
// as três escolhas de um tipo de arma: [{ at, skill, open, picked: 'a' | 'b' | '', opts: [{ key, id, name, text }] }]
export function mstChoices(arm, lv, me, cat) {
  const r = rule(cat); if (!r) return [];
  return (r.vars[arm] || []).map(v => ({ at: v.at, skill: v.skill, open: lv >= v.at, picked: me?.mst?.pick?.[`${arm}:${v.at}`] || '', opts: ['a', 'b'].map(key => ({ key, id: v[key], name: r.mods[v[key]]?.name || v[key], text: r.mods[v[key]]?.text || '' })) }));
}
// uma carta por trilha, na ordem da tela: o tipo que está na mão primeiro, depois os outros da classe, e a armadura por último
export function mstCards(me, cat) {
  const r = rule(cat); if (!r || !me) return []; const xp = me.mst?.xp || {}, out = [];
  for (const a of armsOf(me.cls)) { const bar = mstBar(xp[a.id], cat); out.push({ id: a.id, icon: a.icon, label: a.label, cur: a.id === me.stance, locked: (me.lv || 1) < a.lv ? a.lv : 0, ...bar, pts: xp[a.id] || 0, next: mstNext(a.id, bar.lv, cat), owned: mstOwned(a.id, bar.lv, cat), choices: mstChoices(a.id, bar.lv, me, cat) }); }
  out.sort((a, b) => (b.cur ? 1 : 0) - (a.cur ? 1 : 0));
  const worn = Object.keys(me.eq || {}).filter(k => k !== 'Weapon').length, bar = mstBar(xp[r.armor], cat);
  out.push({ id: r.armor, icon: '🛡️', label: 'Armadura', armor: true, worn, on: worn >= r.armorMin, cur: false, locked: 0, ...bar, pts: xp[r.armor] || 0, next: mstNext(r.armor, bar.lv, cat), owned: mstOwned(r.armor, bar.lv, cat), choices: [] });
  return out;
}
// quantas escolhas já abertas ainda não foram feitas (vira o número dourado no botão)
export function mstPending(me, cat) { let n = 0; for (const c of mstCards(me, cat)) for (const k of c.choices) if (k.open && !k.picked) n++; return n; }
// a variação que vale AGORA para esta técnica (tipo de arma na mão, marco alcançado, opção escolhida): { cd, cost, buffT, name } ou null.
// É a mesma conferência de Data.MstModOf: serve para o botão mostrar a recarga e o custo que o servidor vai cobrar.
// v172: entra também o marco "técnicas recarregam 2% mais rápido" (chave cd), que o servidor aplica em TODA técnica fora de partida (Zone.Cast: 1 - MstNum(p, "cd")):
// sem ele o botão liberava 2% depois do servidor. Em partida (me.pvp) o bônus numérico não vale, lá e aqui.
export function mstTune(me, cat, skill) {
  const r = rule(cat), arm = me?.stance, pick = me?.mst?.pick; if (!r || !arm || !pick) return null; const lv = mstLevel(me.mst.xp?.[arm], cat);
  let mark = 1; if (!me.pvp) for (const m of r.marks || []) if (m.key === 'cd' && lv >= m.at) mark -= m.v;
  for (const v of r.vars[arm] || []) { const k = pick[`${arm}:${v.at}`]; if (v.skill === skill && k && lv >= v.at) { const d = r.mods[v[k]]; if (!d) break; return { cd: (d.cd ?? 1) * mark, cost: d.cost ?? 1, buffT: d.buffT || 0, name: d.name }; } }
  return mark < 1 ? { cd: mark, cost: 1, buffT: 0, name: '' } : null;
}
// v173: o id do molde que vale AGORA para esta técnica ('' quando nenhum): é o que decide o traço visual (feel_calc.js: MOD_TRAIT). Mesma conferência de mstTune.
export function mstModId(me, cat, skill) {
  const r = rule(cat), arm = me?.stance, pick = me?.mst?.pick; if (!r || !arm || !pick) return ''; const lv = mstLevel(me.mst.xp?.[arm], cat);
  for (const v of r.vars[arm] || []) { const k = pick[`${arm}:${v.at}`]; if (v.skill === skill && k && lv >= v.at) return r.mods[v[k]] ? v[k] : ''; }
  return '';
}
// junta o caminho da técnica (ou nada) com a variação de maestria: o formato é o de online.tech, que o resto do jogo já lê
export function mstMerge(tech, tune) { if (!tune) return tech; const t = tech || { key: '', master: false }; return { ...t, cd: (t.cd || 1) * tune.cd, cost: (t.cost || 1) * tune.cost, buffT: (t.buffT || 0) + tune.buffT }; }
// o aviso de subida: texto curto e, se o nível é um marco de bônus, o que ele deu
export function mstUpText(track, lv, cat) { const m = marksOf(track, cat).find(x => x.at === lv); return m ? m.text : ''; }
