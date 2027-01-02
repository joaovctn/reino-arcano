namespace ReinoArcano.Api.World;

// v175 — Fôlego (descanso): o motivo para voltar sem baú diário. Enquanto o herói está FORA do mundo ele junta fôlego; de volta, o XP de ABATE e a maestria
// de abate vêm em dobro até o fôlego acabar. Não há botão, tela nem pedido do cliente: tudo é calculado aqui, pelo relógio do servidor, na hora de entrar.
public static partial class Data
{
    /// <summary>Fora por menos que isto não conta (entrar e sair não rende); fora por RestFull enche o teto.</summary>
    public const int RestMin = 30 * 60, RestFull = 24 * 3600;
    /// <summary>Teto em "níveis": a 150 abates/h (a régua da maestria) de monstro do mesmo nível, 1 h rende ~6× XpNeed até o nível 30 e ~3× do 70 em diante.
    /// Fica a ponta de baixo: em nenhum nível o fôlego cobre mais que ~1 h de caça.</summary>
    public const double RestCapK = 3;
    public static int RestCap(int lv) => (int)Math.Min(int.MaxValue / 4, XpNeed(Math.Clamp(lv, 1, MaxLevel)) * RestCapK);
    /// <summary>Quanto fôlego rende um tempo fora (em segundos). Puro: o teste confere os limites.</summary>
    public static int RestGain(int lv, long away) => away < RestMin ? 0 : (int)(RestCap(lv) * (Math.Min(away, RestFull) / (double)RestFull));
}

public partial class Zone
{
    // Entrar no mundo (Join, nunca a reconexão de quem só caiu: essa passa por Back e o herói nem saiu da lista): paga o tempo fora e carimba de novo.
    // Carimbo zerado (herói antigo) ou no futuro (relógio que recuou, dado estragado) não paga nada: só passa a valer daqui em diante.
    private void RestIn(Player p)
    {
        if (p.Brain is not null || p.Echo is not null) return; var c = p.C; var now = Clock; var cap = Data.RestCap(c.Level); var was = c.Rest = Math.Clamp(c.Rest, 0, cap);
        if (c.RestAt > 0 && c.RestAt <= now) c.Rest = (int)Math.Min(cap, (long)c.Rest + Data.RestGain(c.Level, now - c.RestAt));
        c.RestAt = now; if (c.Rest > was) { p.Say("rest", c.Rest); p.Dirty = true; }
    }
    private void RestOut(Player p) { if (p.Brain is null && p.Echo is null) p.C.RestAt = Math.Max(p.C.RestAt, Clock); } // nunca recua o carimbo
    // Vale para este abate? Só jogador de verdade, com fôlego, contra monstro que não é cinza nem boneco.
    private static bool Rested(Player p, Mob m) => p.C.Rest > 0 && p.Brain is null && p.Echo is null && m.S.Id != Data.Dummy && Data.ThreatOf(m.Lv - p.C.Level) > 0;
    // Gasta o fôlego deste abate e devolve o XP extra: nunca mais que o XP do abate, nunca mais que o que resta. No nível máximo o XP não entra
    // (GiveXp descarta), mas o desconto é o mesmo: é ele que paga a maestria em dobro. O carimbo anda junto: se o servidor cair com o herói
    // dentro, o tempo JOGADO não vira tempo fora.
    private int RestSpend(Player p, int xp) { var c = p.C; var extra = Math.Clamp(xp, 0, c.Rest); c.Rest -= extra; c.RestAt = Math.Max(c.RestAt, Clock); return extra; }
}
