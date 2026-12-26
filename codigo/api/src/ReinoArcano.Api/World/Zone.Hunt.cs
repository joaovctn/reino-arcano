namespace ReinoArcano.Api.World;

public class Hunt { public required Mob Prey; public double T = 900, OffX, OffZ; public bool Seen; }

// Caçada de elite: uma presa por vez, para o reino inteiro. O mapa mostra só a região até alguém chegar perto.
public partial class Zone
{
    public const double HuntEvery = 240, HuntSee = 42, HuntR = 55;
    public static readonly Dictionary<string, string> PreyNames = new()
    {
        ["wolf"] = "Garra-Cinza", ["boar"] = "Presa de Ferro", ["acid_slime"] = "Poço Vivo", ["goblin"] = "Zik, Ladrão de Reis", ["bandit"] = "Mão Cortada", ["skeleton"] = "Osso-Rei", ["spider"] = "Viúva das Cinzas", ["orc"] = "Urgash", ["cursed_knight"] = "Sir Valen, o Perjuro", ["necro"] = "Mãe dos Ossos", ["troll"] = "Vô Geada", ["gargoyle"] = "Asa de Basalto", ["drowned"] = "O Sineiro da Capital", ["bogtoad"] = "Goela", ["hag"] = "Tia Agnes", ["kingsguard"] = "O Primeiro Juramento",
        ["storm_wolf"] = "O Uivo de Cem Anos", ["sky_golem"] = "A Muralha que Anda", ["high_wyvern"] = "Mãe do Vendaval", ["ash_lord"] = "Aquele que Soprou a Vela", ["broken_seraph"] = "A Primeira Voz", ["star_eater"] = "Buraco na Noite", ["hollow_giant"] = "O Sino Vazio",
    };
    public static readonly string[] Affixes = ["veloz", "vampira", "espinhosa", "explosiva", "blindada"];
    private Hunt? hunt; private double huntT = 60; public Hunt? CurrentHunt => hunt;
    public static bool Has(Mob m, string affix) => m.Affix is not null && m.Affix.Contains(affix);

    public bool StartHunt(string? force = null)
    {
        // presa do céu só com gente lá em cima
        var here = Players.Values.ToArray(); if (hunt is not null || here.Length == 0) return false; var lv = here[rng.Next(here.Length)].C.Level;
        var fit = force is null ? Data.Near(lv, 8, 1).Where(m => !Data.Camps.Any(c => c.Mob == m.Id && Data.InSky(c.X)) || here.Any(p => p.C.Level >= Data.SkyLv && Data.InSky(p.X))).ToArray() : Data.Mobs.Where(m => m.Id == force).ToArray(); if (fit.Length == 0) fit = Data.Mobs.Where(m => m.Lv is > 20 and < 30).ToArray(); var s = fit[rng.Next(fit.Length)]; var camp = Data.Camps.First(c => c.Mob == s.Id && c.BossName is null);
        double x = camp.X, z = camp.Z; for (int i = 0; i < 24; i++) { var a = rng.NextDouble() * Math.Tau; var r = camp.R + 14 + rng.NextDouble() * 26; double nx = camp.X + Math.Cos(a) * r, nz = camp.Z + Math.Sin(a) * r; if (nx * nx + nz * nz < (Data.SafeR + 30) * (Data.SafeR + 30) || Walls.Blocked(nx, nz) || !Walls.Clear(nx, nz, nx + 6, nz)) continue; (x, z) = (nx, nz); break; }
        var pl = Math.Clamp(lv + 1, s.Lv, Data.MaxLevel + 2); var m = Spawn(s.Id, x, z, pl, 0, Scale(pl, s.Id) * Data.WildHp(pl) * 8, Scale(pl, s.Id) * Data.WildDmg(pl) * 1.25, 1.45, null, "presa");
        m.Title = PreyNames[s.Id]; m.Affix = [.. Affixes.OrderBy(_ => rng.Next()).Take(pl < 6 ? 1 : 2)]; m.S = s with { Passive = false, AggroR = Math.Max(s.AggroR, 22), Speed = s.Speed * (Has(m, "veloz") ? 1.3 : 1) };
        var oa = rng.NextDouble() * Math.Tau; var or = rng.NextDouble() * (HuntR - 18); hunt = new Hunt { Prey = m, OffX = Math.Cos(oa) * or, OffZ = Math.Sin(oa) * or }; // o centro da região não é a presa
        foreach (var o in here) o.Say("hunt", "start", m.Title); return true;
    }
    private void TickHunt(double dt)
    {
        if (hunt is not { } h) { if (Players.Count > 0 && (huntT -= dt) <= 0) StartHunt(); return; }
        if (!h.Prey.Alive) return; // Die cuida do resto
        if (!h.Seen) foreach (var p in Players.Values) if (p.Inst == 0 && !p.Dead && Dist(p.X, p.Z, h.Prey.X, h.Prey.Z) < HuntSee) { h.Seen = true; foreach (var o in Players.Values) o.Say("hunt", "seen", h.Prey.Title!); break; }
        if ((h.T -= dt) > 0 || h.Prey.Threat.Count > 0) return; hunt = null; huntT = HuntEvery; Purge(m => m == h.Prey); foreach (var o in Players.Values) o.Say("hunt", "gone", h.Prey.Title!);
    }
    private object? HuntRow() => hunt is not { Prey.Alive: true } h ? null : new { name = h.Prey.Title, sp = h.Prey.S.Id, lv = h.Prey.Lv, x = Math.Round(h.Seen ? h.Prey.X : h.Prey.HomeX + h.OffX), z = Math.Round(h.Seen ? h.Prey.Z : h.Prey.HomeZ + h.OffZ), r = h.Seen ? 0 : HuntR, af = h.Prey.Affix, hp = Math.Ceiling(h.Prey.Hp / h.Prey.MaxHp * 100), t = Math.Ceiling(Math.Max(0, h.T) / 60) };
    private void PreyReward(Player p, Mob m)
    {
        p.C.Hunts++; Trial(p, "hunt"); ClanScore(p, 4); var n = 4 + rng.Next(3); AddMat(p.C, "essencia", n); p.Say("gather", "done", "essencia", n);
        string[] pool = m.Lv >= 36 ? Data.SkyLoot(m.Lv) : m.Lv >= 17 ? ["arma_gelo", "couraca_troll", "luvas_basalto", "manto_nevasca"] : m.Lv >= 11 && rng.NextDouble() < .35 ? Data.CryptLoot : m.Lv >= 8 ? ["arma_runica", "couraca_aco", "manoplas"] : m.Lv >= 5 ? ["manoplas", "arma_ferro", "gibao_couro"] : ["arma_ferro", "gibao_couro", "manto_lobo"];
        var id = m.Lv >= 17 && rng.NextDouble() < .10 ? Data.LegendOfBoss[p.C.Cls] : pool[rng.Next(pool.Length)]; GiveItem(p, id, [Enchants.Roll(Data.Items[id], [], rng)]); // presa sempre deixa um item já encantado
        Report(p, "boss", m.Title!);
    }
    private void PreyFell(Mob m)
    {
        if (Has(m, "explosiva")) { shots.Add(new EnemyShot { M = m, X = m.X, Z = m.Z, T = 1.6, Dmg = m.Dmg * 2.2, Inst = m.Inst, R = 9, All = true, How = "explosão" }); Near(m.X, m.Z, m.Inst, o => o.Say("ring", Math.Round(m.X, 1), Math.Round(m.Z, 1), 0, 9, 1.6, 0)); }
        if (hunt?.Prey != m) return; hunt = null; huntT = HuntEvery; foreach (var o in Players.Values) o.Say("hunt", "win", m.Title!);
    }
}
