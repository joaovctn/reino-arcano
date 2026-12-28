namespace ReinoArcano.Api.World;

// Viagem aos Picos, lendários, missão de classe, segredos, títulos e gestos.
public partial class Zone
{
    // ---------- viagem: só entre lugares seguros, e nunca para fugir de uma luta ----------
    private void Travel(Player p, string to)
    {
        if (p.Dead || p.Inst != 0 || p.Trade is not null || p.StunT > 0) return; var gate = to == "ceu" && Dist(p.X, p.Z, Data.SkyGateX, Data.SkyGateZ) < 9; if (!p.Safe && !gate) { p.Say("msg", "Só dá para viajar da praça, do Posto da Geada, das Palafitas ou do Cais do Vento."); return; } if (p.HurtT < 4 && !gate) { p.Say("msg", "Não dá para viajar no meio da luta."); return; }
        if (to is not ("picos" or "pantano" or "ceu")) to = "cidade"; if (to == "ceu" && p.C.Level < Data.SkyLv) { p.Say("msg", $"O vento só carrega quem tem nível {Data.SkyLv}."); return; } var (x, z) = to == "picos" ? (Data.PostX, Data.PostZ) : to == "pantano" ? (Data.BogX, Data.BogZ) : to == "ceu" ? (Data.DockX, Data.DockZ) : (Data.SpawnX, Data.SpawnZ); if (to == "pantano" && p.C.Level < Data.SwampLv) { p.Say("msg", $"O Pântano Sombrio pede nível {Data.SwampLv}."); return; } if (to == "picos" && p.C.Level < Data.FrostLv) { p.Say("msg", $"Os Picos Gelados pedem nível {Data.FrostLv}."); return; } if (Dist(p.X, p.Z, x, z) < 30) return;
        Mount(p, false); p.X = x; p.Z = z; p.LX = x; p.LZ = z; p.Budget = MoveCap; p.InvulnT = 3; p.Say("fix", x, z); p.Say("travel", to); p.Ver++;
    }
    public static (double X, double Z) Revive(Player p) => p.Inst != 0 ? (Data.CryptX - 14, Data.CryptZ) : Data.InSky(p.X) ? (Data.DockX, Data.DockZ) : p.C.Level >= Data.FrostLv && p.X < -300 && p.Z < -440 ? (Data.PostX, Data.PostZ) : p.C.Level >= Data.SwampLv && p.X > 420 && p.Z > 560 ? (Data.BogX, Data.BogZ) : (Data.SpawnX, Data.SpawnZ); // caiu nos Picos: acorda no posto

    // ---------- lendários ----------
    private LegendDef? LegendFor(Player p, string skill) { if (MatchOf(p) is not null) return null; foreach (var b in p.C.Eq.Values) if (Data.Items[b.Id].Perk is { } k && Data.Legends.TryGetValue(k, out var l) && l.Skill == skill && l.Cls == p.C.Cls) return l; return null; }
    private static Skill Legendary(Skill s, LegendDef? l) => l is null ? s : s with { Mult = s.Mult * l.Mult, Cd = s.Cd * l.Cd, Targets = s.Targets + l.Targets, Ticks = s.Ticks + (l.Echo > 0 ? 1 : 0), Window = s.Window + (l.Echo > 0 ? .6 : 0) };

    // ---------- missão de classe ----------
    private void TrialAct(Player p)
    {
        if (p.Dead || p.Inst != 0 || !Data.Trials.TryGetValue(p.C.Cls, out var t) || p.C.Trial >= 4) return; if (FarFromVarek(p)) return;
        if (p.C.Trial == 0) { if (p.C.Level < Data.TrialLv) { p.Say("msg", $"A missão de classe começa no nível {Data.TrialLv}."); return; } p.C.Trial = 1; p.C.TrialN = 0; p.Say("trial", "start", t.Name); }
        else if (p.C.Trial == 3 && p.C.TrialN >= t.Steps[2].Count)
        {
            if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; } p.C.Trial = 4; GiveItem(p, t.Item); GiveXp(p, 4000); p.C.Gold += 1500; p.Say("gold", 1500, 0); p.C.Title = t.Title; p.Ver++; p.Say("trial", "done", t.Name); foreach (var o in Players.Values) o.Say("sys", $"{p.Name} terminou a missão de classe: {t.Name}!");
        }
        else return;
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    private void Trial(Player p, string goal, int n = 1)
    {
        Tale(p, goal, n); Ride(p, goal, n);
        if (p.C.Trial is < 1 or > 3 || !Data.Trials.TryGetValue(p.C.Cls, out var t)) return; var s = t.Steps[p.C.Trial - 1]; if (s.Goal != goal || p.C.TrialN >= s.Count) return;
        p.C.TrialN = Math.Min(s.Count, p.C.TrialN + n); p.Dirty = true; if (p.C.TrialN >= s.Count) { if (p.C.Trial < 3) { p.C.Trial++; p.C.TrialN = 0; p.Say("trial", "step", t.Steps[p.C.Trial - 1].Text); } else p.Say("trial", "ready", t.Name); } SendMe(p);
    }
    private object? TrialRow(Character c) => !Data.Trials.TryGetValue(c.Cls, out var t) ? null : new { name = t.Name, intro = t.Intro, step = c.Trial, n = c.TrialN, steps = t.Steps.Select(s => new object[] { s.Text, s.Count }), item = t.Item, lv = Data.TrialLv };
    private static void Deed(Player p, string k) { p.C.Deeds[k] = Math.Min(1_000_000, p.C.Deeds.GetValueOrDefault(k) + 1); p.Dirty = true; }

    // ---------- segredos ----------
    private double secretT;
    private void TickSecrets(double dt)
    {
        if ((secretT -= dt) > 0) return; secretT = .5;
        foreach (var p in Players.Values)
        {
            if (p.Dead || p.Inst != 0 || p.X * p.X + p.Z * p.Z < 80 * 80 || p.C.Secrets.Count >= Data.Secrets.Length) continue;
            foreach (var s in Data.Secrets) if (Dist(p.X, p.Z, s.X, s.Z) < 5 && !p.C.Secrets.Contains(s.Id))
                {
                    p.C.Secrets.Add(s.Id); var g = 100 + p.C.Level * 20; p.C.Gold += g; AddMat(p.C, "essencia", 3); p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .08)); p.Say("secret", s.Id); if (p.C.Secrets.Count == Data.Secrets.Length) { AddMat(p.C, "essencia", 25); p.Say("msg", "Você encontrou todos os segredos do reino: +25 de essência."); }
                    p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p); break;
                }
        }
    }

    // ---------- títulos e gestos ----------
    private void Title(Player p, string id) { if (id != "" && Data.Titles.FirstOrDefault(t => t.Id == id)?.Has(p.C) != true) return; p.C.Title = id; p.Ver++; p.Dirty = true; SendMe(p); }
    public static string TitleOf(Character c) => Data.Titles.FirstOrDefault(t => t.Id == c.Title) is { } t && t.Has(c) ? t.Name : "";
    private void Gesture(Player p, int n) { if (p.Dead || p.StunT > 0 || n < 0 || n >= Data.Gestures || Now < p.GestAt) return; p.GestAt = Now + 1.5; Near(p.X, p.Z, p.Inst, o => o.Say("gest", p.Id, n)); }
}
