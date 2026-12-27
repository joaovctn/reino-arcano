namespace ReinoArcano.Api.World;

/// <summary>Acontecimento surpresa no mapa: "fenda" (três ondas), "estrela" (recolher fragmentos) ou "ladrao" (alcançar quem foge).</summary>
public class Rift { public required string Kind; public double X, Z, T, PauseT = 4; public int Lv, Wave, Total; public Mob? Thief; public List<(double X, double Z)> Bits = []; public Dictionary<int, double> Heroes = []; }

public partial class Zone
{
    public const double RiftEvery = 420, RiftFirst = 150; private Rift? rift; private double riftT = RiftFirst; public Rift? CurrentRift => rift;
    // lugar aberto ao redor de um acampamento do nível pedido: nunca na cidade nem dentro de parede
    private (double, double) OpenSpot(int lv)
    {
        var fit = Data.Camps.Where(c => c.BossName is null && c.Mob != Data.Dummy && !Data.InSky(c.X) && Data.MobById[c.Mob].Lv <= lv + 1 && Data.MobById[c.Mob].Lv >= lv - 7).ToArray(); var camp = fit.Length > 0 ? fit[rng.Next(fit.Length)] : Data.Camps.First(c => c.Mob == (lv > 20 ? "kingsguard" : "wolf"));
        for (int i = 0; i < 40; i++) { var a = rng.NextDouble() * Math.Tau; var r = camp.R + 26 + rng.NextDouble() * 30; double x = camp.X + Math.Cos(a) * r, z = camp.Z + Math.Sin(a) * r; if (x * x + z * z < (Data.SafeR + 34) * (Data.SafeR + 34) || Data.InHaven(x, z) || Walls.Blocked(x, z) || !Walls.Clear(x - 9, z, x + 9, z) || !Walls.Clear(x, z - 9, x, z + 9)) continue; return (x, z); }
        return (camp.X, camp.Z);
    }
    public bool StartRift(string? force = null)
    {
        var here = Players.Values.Where(p => p.Inst == 0).ToArray(); if (rift is not null || here.Length == 0) return false; var lv = here[rng.Next(here.Length)].C.Level; var (x, z) = OpenSpot(lv);
        var r = rift = new Rift { Kind = force ?? new[] { "fenda", "estrela", "ladrao" }[rng.Next(3)], X = x, Z = z, Lv = lv, T = 300 };
        if (r.Kind == "estrela") { r.Total = 10; for (int i = 0; i < 60 && r.Bits.Count < r.Total; i++) { var a = rng.NextDouble() * Math.Tau; var d = 6 + rng.NextDouble() * 24; double bx = x + Math.Cos(a) * d, bz = z + Math.Sin(a) * d; if (!Walls.Blocked(bx, bz) && r.Bits.All(b => Dist(b.X, b.Z, bx, bz) > 4)) r.Bits.Add((Math.Round(bx, 1), Math.Round(bz, 1))); } if (r.Bits.Count == 0) r.Bits.Add((Math.Round(x, 1), Math.Round(z, 1))); r.Total = r.Bits.Count; RiftMobs(r, 4); }
        if (r.Kind == "ladrao") { r.T = 150; var m = Spawn("goblin", x, z, lv, 0, Scale(lv, "goblin") * Data.WildHp(lv) * 7, 0, 1.25, null, "ladrao"); m.Title = "Saqueador Real"; r.Thief = m; }
        foreach (var o in Players.Values) o.Say("rift", "start", r.Kind); return true;
    }
    private void RiftMobs(Rift r, int n)
    {
        var fit = Data.Near(r.Lv, 7, 1);
        for (int i = 0; i < n; i++) { var s = fit[rng.Next(fit.Length)]; var a = i * Math.Tau / n; var k = Scale(r.Lv, s.Id); var m = Spawn(s.Id, r.X + Math.Cos(a) * 7, r.Z + Math.Sin(a) * 7, r.Lv, 0, k * Data.WildHp(r.Lv) * .85, k * Data.WildDmg(r.Lv) * .85, camp: "fenda"); m.S = s with { Passive = false, AggroR = 24 }; }
    }
    private void TickRift(double dt)
    {
        if (rift is not { } r) { if (Players.Values.Any(p => p.Inst == 0) && inv is null && !Titan && (riftT -= dt) <= 0) StartRift(); return; }
        r.T -= dt; var near = Players.Values.Where(p => p.Inst == 0 && !p.Dead && Dist(p.X, p.Z, r.X, r.Z) < 60).ToArray();
        if (r.Kind == "fenda")
        {
            if (!Mobs.Any(m => m.Camp.Id == "fenda" && m.Alive)) { if (r.Wave >= 3) { EndRift(r, true); return; } if (near.Length > 0 && (r.PauseT -= dt) <= 0) { r.Wave++; r.PauseT = 4; RiftMobs(r, Math.Min(12, 2 + r.Wave + near.Length * 2)); foreach (var o in near) o.Say("rift", "wave", r.Wave); } }
        }
        else if (r.Kind == "estrela")
        {
            foreach (var p in near) if (!p.Mounted) for (int i = r.Bits.Count - 1; i >= 0; i--) if (Dist(p.X, p.Z, r.Bits[i].X, r.Bits[i].Z) < 2.2) { r.Bits.RemoveAt(i); r.Heroes[p.Id] = r.Heroes.GetValueOrDefault(p.Id) + 1; p.Say("rift", "bit", r.Total - r.Bits.Count, r.Total); }
            if (r.Bits.Count == 0) { EndRift(r, true); return; }
        }
        else { if (!r.Thief!.Alive) { EndRift(r, true); return; } (r.X, r.Z) = (r.Thief.X, r.Thief.Z); }
        if (r.T <= 0) EndRift(r, false);
    }
    // foge de quem está perto, mas perde o fôlego: 2 s parado a cada 7
    private void Flee(Mob m, double dt)
    {
        var breath = (Now + m.Id) % 7 < 2; Player? p = null; var nd = 30.0; foreach (var o in Players.Values) if (o.Inst == 0 && !o.Dead && Dist(o.X, o.Z, m.X, m.Z) is var d && d < nd) { nd = d; p = o; }
        if (p is null || breath) { m.State = 0; return; } m.State = 1; var a = Math.Atan2(m.Z - p.Z, m.X - p.X) + Math.Sin(Now * .7 + m.Id) * .7; double x = m.X + Math.Cos(a) * 6, z = m.Z + Math.Sin(a) * 6;
        if (Walls.Blocked(x, z) || Dist(x, z, m.HomeX, m.HomeZ) > 55 || x * x + z * z < (Data.SafeR + 12) * (Data.SafeR + 12)) { a = Math.Atan2(m.HomeZ - m.Z, m.HomeX - m.X) + .6; x = m.X + Math.Cos(a) * 6; z = m.Z + Math.Sin(a) * 6; } Step(m, x, z, (m.SlowT > 0 ? .5 : 1) * 8.5, dt);
    }
    private void EndRift(Rift r, bool won)
    {
        rift = null; riftT = RiftEvery; Purge(m => m.Temp && m.Inst == 0 && m.Camp.Id is "fenda" or "ladrao" && (m.Alive || won));
        foreach (var o in Players.Values) o.Say("rift", won ? "win" : "gone", r.Kind); if (!won) return;
        foreach (var id in r.Heroes.Keys) if (Players.TryGetValue(id, out var p))
        {
            var g = (70 + p.C.Level * 16) * (r.Kind == "ladrao" ? 2 : 1); p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .10)); var n = 2 + rng.Next(3); AddMat(p.C, "essencia", n); p.Say("gather", "done", "essencia", n);
            if (rng.NextDouble() < .35) { var pool = PreyPool(p.C.Level); GiveItem(p, pool[rng.Next(pool.Length)]); } Deed(p, "evento"); ClanScore(p, 3); SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    private void RiftHit(Player p, Mob m, double dmg) { if (rift is { } r && m.Inst == 0 && m.Camp.Id is "fenda" or "ladrao" && r.Kind != "estrela") r.Heroes[p.Id] = r.Heroes.GetValueOrDefault(p.Id) + dmg; }
    private object? RiftRow() => rift is not { } r ? null : new { k = r.Kind, x = Math.Round(r.X, 1), z = Math.Round(r.Z, 1), lv = r.Lv, t = Math.Ceiling(r.T), wave = r.Wave, left = r.Kind == "fenda" ? Mobs.Count(m => m.Camp.Id == "fenda" && m.Alive) : r.Bits.Count, total = r.Total, hp = r.Thief is { } t ? Math.Ceiling(t.Hp / t.MaxHp * 100) : 0, bits = r.Bits.Select(b => new[] { b.X, b.Z }) };
    private static string[] PreyPool(int lv) => lv >= 26 ? Data.ThroneLoot : lv >= 22 ? Data.RootLoot : lv >= 17 ? ["arma_gelo", "couraca_troll", "luvas_basalto", "manto_nevasca"] : lv >= 11 ? ["peitoral_ossos", "garras_cripta", "veu_cripta", "arma_runica", "couraca_aco"] : lv >= 8 ? ["arma_runica", "couraca_aco", "manoplas"] : lv >= 5 ? ["manoplas", "arma_ferro", "gibao_couro"] : ["arma_ferro", "gibao_couro", "manto_lobo"];

    // ---------- conquistas e estábulo ----------
    private double achT; private double SetV(Player p, string key) => MatchOf(p) is null ? p.C.SetB(key) : 0; // na arena os conjuntos não contam
    private void TickDeeds(double dt)
    {
        if ((achT -= dt) > 0) return; achT = 1; TurnAbyss(); TurnWeekly(); TurnSeason();
        foreach (var p in Players.Values)
        {
            var got = Data.Achs.Where(a => !p.C.Ach.Contains(a.Id) && a.Count(p.C) >= a.Goal).ToArray(); if (got.Length == 0) continue; // quem já tinha feito recebe tudo de uma vez, num aviso só
            foreach (var a in got) { p.C.Ach.Add(a.Id); p.C.Gold += a.Gold; } p.Say("ach", got.Select(a => a.Id).ToArray(), got.Sum(a => a.Gold)); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    private void StableAct(Player p, string what, string id)
    {
        if (Data.Mounts.FirstOrDefault(m => m.Id == id) is not { } d) return;
        if (what == "buy") { if (p.Dead || p.Trade is not null || d.Price == 0 || p.C.Mounts.Contains(id)) return; if (!NearShop(p)) { p.Say("msg", "O estábulo fica na praça de Valdória."); return; } if (p.C.Level < d.Lv) { p.Say("msg", $"Precisa do nível {d.Lv}."); return; } if (p.C.Gold < d.Price) { p.Say("msg", "Ouro insuficiente."); return; } p.C.Gold -= d.Price; p.C.Mounts.Add(id); p.C.Mount = id; }
        else { if (!Data.Owns(p.C, d)) return; p.C.Mount = id; }
        p.Ver++; p.Dirty = true; SendMe(p); if (what == "buy") Checkpoint?.Invoke(p);
    }
    // investida: desce da montaria acertando quem estiver na frente
    public const double ChargeCd = 12, ChargeR = 8;
    private void Charge(Player p)
    {
        if (p.Dead || !p.Mounted || p.StunT > 0 || p.Safe || Now < p.ChargeAt) return; p.ChargeAt = Now + ChargeCd; Mount(p, false); /* cliente antigo: a investida que desmonta */ p.FoughtT = Now; Near(p.X, p.Z, p.Inst, o => o.Say("charge", p.Id));
        foreach (var m in Mobs.ToArray()) if (m.Alive && m.Body is null && m.Inst == p.Inst && m.State != 4 && Dist(m.X, m.Z, p.X, p.Z) < ChargeR && Walls.Clear(p.X, p.Z, m.X, m.Z)) { Strike(p, m, p.C.Atk * 1.6, 1, "investida"); if (m.Alive && !m.Boss) m.StunT = Math.Max(m.StunT, 1); }
    }
}
