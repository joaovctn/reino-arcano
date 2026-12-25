namespace ReinoArcano.Api.World;

/// <summary>Conta da luta de um jogador: o que causou, o que sofreu, quanto se curou e os últimos golpes.</summary>
public class Fight
{
    public double Start, Last, Healed; public readonly Dictionary<string, double> Dealt = []; public readonly Dictionary<string, double> Taken = []; public readonly List<object[]> End = [];
    public static void Add(Dictionary<string, double> d, string k, double n) { if (d.Count < 40 || d.ContainsKey(k)) d[k] = d.GetValueOrDefault(k) + n; }
}

public partial class Zone
{
    private const double FightGap = 9; // segundos sem trocar golpes: a próxima luta começa do zero
    private Fight FightOf(Player p) { if (p.Fight is null || Now - p.Fight.Last > FightGap) p.Fight = new Fight { Start = Now }; p.Fight.Last = Now; return p.Fight; }
    private void Dealt(Player p, string by, double n) => Fight.Add(FightOf(p).Dealt, by, n);
    private void Suffered(Player p, string who, string how, double n) { var f = FightOf(p); Fight.Add(f.Taken, who + "|" + how, n); f.End.Add([who, how, n]); if (f.End.Count > 4) f.End.RemoveAt(0); }
    private static object[][] Rows(Dictionary<string, double> d) => d.OrderByDescending(x => x.Value).Take(6).Select(x => new object[] { x.Key, Math.Round(x.Value) }).ToArray();
    /// <summary>Manda o resumo só para o próprio jogador. why: "dead" (caiu), "boss" (chefe derrotado) ou "arena".</summary>
    private void Report(Player p, string why, string name)
    {
        if (p.Fight is not { } f) return; p.Fight = null; var secs = Math.Max(1, Math.Round(f.Last - f.Start));
        p.Say("fight", why, name, secs, Math.Round(f.Dealt.Values.Sum()), Math.Round(f.Taken.Values.Sum()), Math.Round(f.Healed), Rows(f.Dealt), Rows(f.Taken), f.End.ToArray());
    }
}
