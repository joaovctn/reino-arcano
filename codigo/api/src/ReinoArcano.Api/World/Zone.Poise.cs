namespace ReinoArcano.Api.World;

// Postura: chefes e elites aguentam golpe até perder o equilíbrio. Quem quebra a postura abre alguns segundos em que o monstro
// não reage, e a primeira técnica de CADA herói nesse tempo vira finalização. Dá um objetivo à luta além de esvaziar a vida:
// guardar a técnica mais forte para a hora certa. O servidor conta tudo; o cliente só desenha a barra.
public partial class Zone
{
    public const double PoiseBoss = 360, PoiseWorld = 720, PoiseElite = 160, BreakBoss = 3.5, BreakElite = 3, BrokenMul = 1.2, ExecMul = 1.7;
    public static bool HasPoise(Mob m) => m.Body is null && m.Camp.Id != "ladrao" && (m.Boss || m.Camp.Id == "presa");
    private static double PoiseMax(Mob m) => (m.Camp.Id == "mundial" ? PoiseWorld : m.Boss ? PoiseBoss : PoiseElite) * Math.Min(2, 1 + .25 * m.Breaks); // cada queda ensina: a próxima demora mais
    private bool Broken(Mob m) => m.BrokenT > Now;
    private double Opening(Player p, Mob m, Skill s, double dmg, int nth)
    {
        if (!Broken(m) || Shielded(m)) return dmg; if (nth > 0 || s.Id.StartsWith("basic_") || !m.Execs.Add(p.Id)) return dmg * BrokenMul;
        if (m.BrokeBy != p.Id && Players.TryGetValue(m.BrokeBy, out var br)) BondBoth(p, br, BondExec);
        p.InvulnT = Math.Max(p.InvulnT, 1.5); Near(m.X, m.Z, m.Inst, o => o.Say("exec", m.Id, p.Id)); return dmg * ExecMul; // a cena da finalização dura 1,35 s: ninguém morre assistindo
    }
    // "k" é a força do golpe em relação ao ataque do herói: classe lenta que bate forte desequilibra igual à rápida que bate fraco
    private void Unbalance(Player p, Mob m, double k, double dmg = 0)
    {
        if (!m.Alive || !HasPoise(m) || Broken(m) || m.State == 4 || m.Mech is not null || k <= 0) return;
        if (Now - m.PoiseAt > 5) m.Poise = Math.Max(0, m.Poise - (Now - m.PoiseAt - 5) * 12); m.PoiseAt = Now; // sem apanhar, ele se recompõe
        var max = PoiseMax(m); // chefe de pouca vida morreria antes de cair: perder 30% da vida também esgota a barra
        m.Poise += Math.Max(Math.Min(26, k) / Math.Sqrt(Math.Max(1, m.Threat.Count)), max * Math.Min(.4, dmg / (m.MaxHp * .30)));
        if (m.Poise < max) { var f = m.Poise / max; if (Math.Abs(f - m.PoiseTold) >= .04) { m.PoiseTold = f; Near(m.X, m.Z, m.Inst, o => o.Say("poise", m.Id, Math.Round(f, 2))); } return; }
        var t = m.Boss ? BreakBoss : BreakElite; m.Poise = 0; m.PoiseTold = 0; m.Breaks++; m.BrokenT = Now + t; m.BrokeBy = p.Id; m.Execs.Clear(); m.StunT = Math.Max(m.StunT, t); m.WindT = 0; m.Slam = null; m.Leap = null;
        Near(m.X, m.Z, m.Inst, o => o.Say("pbreak", m.Id, t, p.Id));
    }
    private static void ResetPoise(Mob m) { m.Poise = m.PoiseTold = 0; m.Breaks = 0; m.BrokenT = -9; m.Execs.Clear(); }
}
