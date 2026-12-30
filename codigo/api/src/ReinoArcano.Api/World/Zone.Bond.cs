namespace ReinoArcano.Api.World;

/// <summary>Técnica conjunta de um par de classes. Fx é a marca que fica nos monstros atingidos.</summary>
public record BondDef(string Id, string A, string B, string Name, string? Fx);

// Elo: o que dois jogadores constroem lutando JUNTOS. Enche ao bater no mesmo monstro, ao fechar a reação que o outro preparou (golpe
// combinado), ao finalizar o monstro que o outro derrubou e ao levantar o parceiro. Com o elo cheio nos dois e os dois a até 14 m, qualquer
// um dispara a técnica conjunta do par de classes. Sozinho o elo nunca enche: é a recompensa de jogar em dupla. Não vale em duelo nem arena.
public partial class Zone
{
    public const double BondMax = 100, BondR = 14, BondArea = 9, DuoMul = 1.25, BondMult = 3, BondTogether = 1.2, BondDuo = 14, BondExec = 18, BondLift = 30, BondKeep = 45;
    public static readonly BondDef[] Bonds =
    [
        new("aco", "warrior", "warrior", "MURALHA DE AÇO", "weak"), new("chuva", "archer", "warrior", "CHUVA SOBRE O ESCUDO", "bleed"),
        new("tempestade", "mage", "warrior", "LÂMINA TEMPESTADE", "burn"), new("abismo", "dark_mage", "warrior", "CAVALEIRO DO ABISMO", "curse"),
        new("ceu", "archer", "archer", "CÉU DE FLECHAS", "bleed"), new("cometa", "archer", "mage", "FLECHA COMETA", "burn"),
        new("cacada", "archer", "dark_mage", "CAÇADA SOMBRIA", "poison"), new("convergencia", "mage", "mage", "CONVERGÊNCIA", "chill"),
        new("eclipse", "dark_mage", "mage", "ECLIPSE ARCANO", "curse"), new("pacto", "dark_mage", "dark_mage", "PACTO DE SANGUE", "curse"),
    ];
    public static BondDef BondOf(string a, string b) { if (string.CompareOrdinal(a, b) > 0) (a, b) = (b, a); return Bonds.First(x => x.A == a && x.B == b); }

    // ---------- esquiva no último instante ----------
    // Rolar e o golpe chegar em até 0,35 s: a esquiva volta de graça e por 3 s todo golpe é crítico. Recompensa o risco de esperar o golpe.
    public const double SlipWin = .35, SlipT = 3;
    private void Slipped(Player p, Mob? m)
    {
        if (m is null || m.Body is not null || Now - p.DodgeAt > SlipWin || Now < p.SlipAt) return; p.SlipAt = Now + 2;
        p.Stam = Math.Min(100, p.Stam + 25); p.Buffs["perfeita"] = Now + SlipT; Near(p.X, p.Z, p.Inst, o => o.Say("slip", p.Id, m.Id));
    }

    private void BondGain(Player p, double n) { if (p.Brain is not null || p.Dead || MatchOf(p) is not null) return; p.BondV = Math.Min(BondMax, p.BondV + n); p.BondAt = Now; }
    private void BondBoth(Player a, Player b, double n) { if (a == b || a.Inst != b.Inst) return; BondGain(a, n); BondGain(b, n); }
    // quem bate num monstro em que OUTRO jogador bateu há pouco está lutando junto
    private void BondHit(Player p, Mob m)
    {
        if (m.LastBy != p.Id && Now - m.LastT < 3 && Players.TryGetValue(m.LastBy, out var o) && o.Brain is null && p.Brain is null) p.TeamT = o.TeamT = Now + 2;
        m.LastBy = p.Id; m.LastT = Now;
    }
    private Player? BondMate(Player p)
    {
        Player? best = null; var bd = BondR;
        foreach (var o in Players.Values) if (o != p && o.Brain is null && !o.Dead && o.Inst == p.Inst && o.BondV >= BondMax && MatchOf(o) is null) { var d = Dist(p.X, p.Z, o.X, o.Z); if (d <= bd) { bd = d; best = o; } }
        return best;
    }
    private void TickBond(Player p, double dt)
    {
        if (p.Brain is not null) return;
        if (p.TeamT > Now) BondGain(p, BondTogether * dt); else if (p.BondV > 0 && Now - p.BondAt > BondKeep) p.BondV = Math.Max(0, p.BondV - 2 * dt);
        if (p.BondV <= 0 && p.BondTold == 0) return; var mate = p.BondV >= BondMax && MatchOf(p) is null ? BondMate(p) : null; int v = (int)p.BondV, mid = mate?.Id ?? 0;
        if (v == p.BondTold && mid == p.BondMateTold) return; p.BondTold = v; p.BondMateTold = mid;
        p.Say("bond", v, mid, mate?.Name ?? "", mate is null ? "" : BondOf(p.C.Cls, mate.C.Cls).Id);
    }
    private void BondAct(Player p)
    {
        if (p.Dead || p.BondV < BondMax || MatchOf(p) is not null || BondMate(p) is not { } mate) return; var def = BondOf(p.C.Cls, mate.C.Cls);
        // cai no monstro mais perto de quem disparou; sem monstro por perto, entre os dois
        double cx = (p.X + mate.X) / 2, cz = (p.Z + mate.Z) / 2, bd = 16; foreach (var m in Mobs) if (m.Alive && m.Inst == p.Inst && m.Body is null && m.State != 4) { var d = Dist(m.X, m.Z, p.X, p.Z); if (d < bd) { bd = d; cx = m.X; cz = m.Z; } }
        p.BondV = mate.BondV = 0; p.InvulnT = Math.Max(p.InvulnT, 1.5); mate.InvulnT = Math.Max(mate.InvulnT, 1.5);
        Near(cx, cz, p.Inst, o => o.Say("elo", def.Id, Math.Round(cx, 1), Math.Round(cz, 1), p.Id, mate.Id));
        foreach (var m in Mobs.ToArray())
        {
            if (!m.Alive || m.Inst != p.Inst || m.Body is not null || m.State == 4 || Dist(m.X, m.Z, cx, cz) > BondArea) continue;
            if (!m.Boss && m.S.Id != Data.Dummy) m.StunT = Math.Max(m.StunT, 2); if (def.Fx is not null) Mark(p, m, def.Fx);
            Strike(p, m, p.C.Atk * BondMult, 1, "elo"); if (m.Alive) Strike(mate, m, mate.C.Atk * BondMult, 1, "elo"); if (m.Alive) Unbalance(p, m, 26);
        }
        Heal(p, p.C.MaxHp * .2); Heal(mate, mate.C.MaxHp * .2);
    }
}
