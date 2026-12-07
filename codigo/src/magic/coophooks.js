// Gancho do cooperativo: lógica pura — sem imports, para nunca cair em ciclo.
// O coop anota lançamentos (ex.: o canal de gelo, que não passa por shareCast)
// e spells.js chama o gancho; antes o objeto vivia em magic/spells.js, que importa
// net/coop.js — o ciclo fazia o nível superior de coop.js rodar antes de o objeto
// existir e o boot explodia com "Cannot set properties of undefined (setting
// 'onCast')". Sendo folha, este módulo sempre avalia antes dos dois importadores,
// em qualquer ordem de importação.
export const coopHooks = { onCast: (kind, p) => {} };
