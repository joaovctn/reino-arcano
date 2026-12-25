namespace ReinoArcano.Api.World;

// História de classe com escolha. Fase (Tale): 0 fechada · 1 e 2 passos · 3 escolha · 4 passo do lado escolhido · 5 terminada.
public partial class Zone
{
    private static TrialStep? TaleNow(Character c) => !Data.Tales.TryGetValue(c.Cls, out var t) ? null : c.Tale is 1 or 2 ? t.Steps[c.Tale - 1] : c.Tale == 4 ? SideOf(t, c).Step : null;
    private static TaleSide SideOf(TaleDef t, Character c) => c.TaleSide == "b" ? t.B : t.A;
    private void TaleAct(Player p, string what)
    {
        if (p.Dead || p.Inst != 0 || !Data.Tales.TryGetValue(p.C.Cls, out var t) || p.C.Tale >= 5) return; if (Dist(p.X, p.Z, 10, -8) > 12) { p.Say("msg", "Fale com o Capitão Varek na praça."); return; }
        var c = p.C;
        if (c.Tale == 0) { if (c.Level < Data.TaleLv) { p.Say("msg", $"A história da sua classe começa no nível {Data.TaleLv}."); return; } c.Tale = 1; c.TaleN = 0; p.Say("tale", "start", t.Steps[0].Text); }
        else if (c.Tale == 3 && what is "a" or "b" && c.Tale == 3) { c.TaleSide = what; c.Tale = 4; c.TaleN = 0; p.Say("tale", "step", SideOf(t, c).Step.Text); }
        else if (c.Tale == 4 && c.TaleN >= SideOf(t, c).Step.Count)
        {
            var s = SideOf(t, c); c.Tale = 5; GiveXp(p, 6000); c.Gold += 2000; p.Say("gold", 2000, 0); AddMat(c, "essencia", 20); c.Title = s.Title; p.Ver++; p.Say("tale", "end", t.Name, s.End); foreach (var o in Players.Values) if (o != p) o.Say("sys", $"{p.Name} terminou uma história: {t.Name}.");
        }
        else return;
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    public void TaleForTest(Player p, string goal, int n) => Tale(p, goal, n);
    private void Tale(Player p, string goal, int n)
    {
        if (TaleNow(p.C) is not { } s || s.Goal != goal || p.C.TaleN >= s.Count) return; p.C.TaleN = Math.Min(s.Count, p.C.TaleN + n); p.Dirty = true;
        if (p.C.TaleN >= s.Count) { if (p.C.Tale == 1) { p.C.Tale = 2; p.C.TaleN = 0; p.Say("tale", "step", TaleNow(p.C)!.Text); } else if (p.C.Tale == 2) { p.C.Tale = 3; p.C.TaleN = 0; p.Say("tale", "choice"); } else p.Say("tale", "ready"); }
        SendMe(p);
    }
    private double taleT;
    private void TickTales(double dt)
    {
        if ((taleT -= dt) > 0) return; taleT = .5;
        foreach (var p in Players.Values) if (!p.Dead && p.Inst == 0 && TaleNow(p.C) is { } s && s.Goal.StartsWith("go:") && Spot(s.Goal) is var (x, z) && Dist(p.X, p.Z, x, z) < Data.TaleGoR) Tale(p, s.Goal, 1);
    }
    private static (double X, double Z) Spot(string goal) { var a = goal[3..].Split(','); return (double.Parse(a[0], System.Globalization.CultureInfo.InvariantCulture), double.Parse(a[1], System.Globalization.CultureInfo.InvariantCulture)); }
    private object? TaleRow(Character c)
    {
        if (!Data.Tales.TryGetValue(c.Cls, out var t)) return null; var s = TaleNow(c); var side = c.Tale >= 4 ? SideOf(t, c) : null;
        return new { name = t.Name, intro = t.Intro, lv = Data.TaleLv, step = c.Tale, n = c.TaleN, now = s?.Text ?? "", goal = s?.Goal ?? "", count = s?.Count ?? 0, side = c.TaleSide, ask = c.Tale == 3 ? t.Ask : "", a = c.Tale == 3 ? new[] { t.A.Name, t.A.Text } : null, b = c.Tale == 3 ? new[] { t.B.Name, t.B.Text } : null, end = c.Tale == 5 ? side!.End : "" };
    }
}
