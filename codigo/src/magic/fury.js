// Fúria Arcana: lógica pura — sem imports, para testar no Node.
// Com a vida abaixo de 25%, ativa automaticamente a fúria por 10 s: +50% de dano
// e aura vermelha/laranja. Depois, só ativa de novo após recarregar a vida acima
// de 25% e cair de novo, com intervalo mínimo de 30 s. A fiação fica em
// magic/power.js (ativação + aura) e enemies/enemies.js (o +50% de dano).
export const FURY_HP = 0.25; // ativa abaixo de 25% da vida
export const FURY_DUR_MS = 10000; // dura 10 s
export const FURY_CD_MS = 30000; // no mínimo 30 s entre uma fúria e outra
export function createFury() {
  const st = { active: false, until: 0, cdUntil: 0, armed: true };
  return {
    get state() { return st; },
    get on() { return st.active; },
    leftMs(now) { return st.active ? Math.max(0, st.until - now) : 0; },
    update(hpFrac, now) {
      if (st.active) {
        if (now >= st.until) { st.active = false; st.cdUntil = now + FURY_CD_MS; st.armed = false; return 'ended'; }
        return null;
      }
      if (hpFrac > FURY_HP) { st.armed = true; return null; } // recarregou: arma de novo
      if (hpFrac < FURY_HP && st.armed && now >= st.cdUntil) { st.active = true; st.until = now + FURY_DUR_MS; return 'activated'; } // abaixo de 25%: ativa
      return null;
    }
  };
}
