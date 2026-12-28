namespace ReinoArcano.Api.World;

// Estábulo e missões das montarias raras. O jogador só pede; etapa, contagem e fera são do servidor.
public partial class Zone
{
    public const double BeastWake = 18, BeastGone = 90; // a que distância a fera aparece · segundos sem luta até ela ir embora
    private readonly Dictionary<string, (Mob M, double T)> wild = []; private readonly Dictionary<string, double> wildAt = []; private double wildT;

    private void StableAct(Player p, string what, string id)
    {
        if (Data.Mounts.FirstOrDefault(m => m.Id == id) is not { } d || p.Dead) return; var quest = Data.RideQuests.GetValueOrDefault(id);
        if (what == "use") { if (!Data.Owns(p.C, d)) return; p.C.Mount = id; if (p.Mounted) p.Ver++; p.Dirty = true; SendMe(p); return; }
        if (what is not ("buy" or "quest") || p.C.Mounts.Contains(id) || (what == "buy") == (quest is not null)) return;
        if (p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "O estábulo fica na praça de Valdória."); return; } if (p.C.Level < d.Lv) { p.Say("msg", $"Precisa do nível {d.Lv}."); return; }
        if (what == "quest") { if (!p.C.Rides.TryAdd(id, [0, 0])) return; p.Say("tame", "start", id, 0); }
        else { if (p.C.Gold < d.Price) { p.Say("msg", "Ouro insuficiente."); return; } p.C.Gold -= d.Price; p.C.Mounts.Add(id); p.C.Mount = id; p.Say("tame", "got", id); }
        p.Ver++; p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    /// <summary>Um feito do jogador. Todas as missões de montaria aceitas contam ao mesmo tempo, cada uma na etapa em que está.</summary>
    private void Ride(Player p, string goal, int n)
    {
        foreach (var (id, at) in p.C.Rides.ToArray())
        {
            if (Data.RideQuests.GetValueOrDefault(id) is not { } q || at[0] >= q.Steps.Length || q.Steps[at[0]] is var s && s.Goal != goal) continue;
            at[1] = goal == "abyss" ? Math.Min(s.Count, n) : Math.Min(s.Count, at[1] + n); p.Dirty = true; if (at[1] < s.Count) continue; at[0]++; at[1] = 0;
            if (at[0] < q.Steps.Length) { p.Say("tame", "step", id, at[0]); if (q.Steps[at[0]].Goal == "abyss") Ride(p, "abyss", p.C.Abyss); continue; }
            p.C.Rides.Remove(id); if (!p.C.Mounts.Contains(id)) p.C.Mounts.Add(id); p.C.Mount = id; p.Ver++; p.Say("tame", "got", id);
            var name = Data.Mounts.First(m => m.Id == id).Name; foreach (var o in Players.Values) if (o != p) o.Say("sys", $"{p.Name} domou uma montaria lendária: {name}!"); Checkpoint?.Invoke(p);
        }
    }
    private static bool Taming(Player p, RideQuest q) => p.C.Rides.TryGetValue(q.Id, out var at) && at[0] == q.Steps.Length - 1;
    private void TickRides(double dt)
    {
        if ((wildT -= dt) > 0) return; wildT = .5;
        foreach (var p in Players.Values) if (p.C.Rides.Count > 0) { var was = p.C.Rides.Sum(r => r.Value[0] * 1000 + r.Value[1]); Ride(p, "abyss", p.C.Abyss); if (p.C.Rides.Sum(r => r.Value[0] * 1000 + r.Value[1]) != was) SendMe(p); }
        foreach (var q in Data.RideQuests.Values)
        {
            if (wild.TryGetValue(q.Id, out var w))
            {
                if (!w.M.Alive) { wild.Remove(q.Id); wildAt[q.Id] = Now + 45; continue; }
                var t = w.M.Threat.Count > 0 ? BeastGone : w.T - .5; if (t > 0) { wild[q.Id] = (w.M, t); continue; }
                wild.Remove(q.Id); var gone = w.M; Purge(m => m == gone); continue;
            }
            if (Now < wildAt.GetValueOrDefault(q.Id)) continue; var by = Players.Values.FirstOrDefault(p => !p.Dead && p.Inst == 0 && p.AwayAt < 0 && Taming(p, q) && Dist(p.X, p.Z, q.X, q.Z) < BeastWake); if (by is null) continue;
            var d = Data.Mounts.First(m => m.Id == q.Id); var lv = Math.Clamp(by.C.Level, d.Lv, d.Lv + 12); var party = Players.Values.Count(o => !o.Dead && o.Inst == 0 && Dist(o.X, o.Z, q.X, q.Z) < 45);
            var m = Spawn(q.Beast, q.X, q.Z, lv, 0, Scale(lv, q.Beast) * Data.WildHp(lv) * q.Hp * (1 + .6 * Math.Min(4, party - 1)), Scale(lv, q.Beast) * Data.WildDmg(lv) * 1.35, 1.12, q.BeastName, q.Camp); m.Affix = q.Affix;
            wild[q.Id] = (m, BeastGone); Near(q.X, q.Z, 0, o => o.Say("tame", "wake", q.Id));
        }
    }
    public Mob? BeastForTest(string id) => wild.TryGetValue(id, out var w) ? w.M : null; public void RideForTest(Player p, string goal, int n) => Ride(p, goal, n);
}
