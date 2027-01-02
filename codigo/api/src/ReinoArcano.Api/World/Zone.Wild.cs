namespace ReinoArcano.Api.World;

// O que torna o mundo aberto perigoso e pessoal: a madrugada, o monstro que lembra de quem matou, e o companheiro que obedece.
public partial class Zone
{
    // ---------- madrugada ----------
    public double? HourFixed; public double Hour => HourFixed ?? Data.Hour(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() / 1000.0);
    private bool night; private double nightT = 3; public bool Night => night; private const int NightCap = 18; private const double NightEvery = 5;
    private static bool Outdoors(Player p) => p.Inst == 0 && !p.Dead && !p.Safe && p.C.Level >= Data.NightLv;
    private void TickNight(double dt)
    {
        var now = Data.DeadHours(Hour); if (now != night)
        {
            night = now; nightT = 2; foreach (var p in Players.Values) if (p.C.Level >= Data.NightLv) p.Say("night", now ? 1 : 0);
            if (!now) { foreach (var m in Mobs) if (m.Camp.Id == "noite" && m.Alive) Near(m.X, m.Z, m.Inst, o => o.Say("dawn", m.Id)); Purge(m => m.Camp.Id == "noite"); }
        }
        if (!night || (nightT -= dt) > 0) return; nightT = NightEvery;
        Purge(m => m.Camp.Id == "noite" && (!m.Alive || !Players.Values.Any(p => p.Inst == 0 && Dist(p.X, p.Z, m.X, m.Z) < 95)));
        var alive = Mobs.Count(m => m.Camp.Id == "noite"); var here = Players.Values.Where(Outdoors).ToArray(); if (here.Length == 0) return;
        foreach (var p in here.OrderBy(_ => rng.Next()).Take(4)) if (alive < NightCap && Mobs.Count(m => m.Camp.Id == "noite" && Dist(m.X, m.Z, p.X, p.Z) < 60) < 3 && NightSpawn(p) is not null) alive++;
    }
    public Mob? NightSpawn(Player p, string? force = null)
    {
        double x = 0, z = 0; var ok = false; for (int i = 0; i < 12 && !ok; i++)
        {
            var a = rng.NextDouble() * Math.Tau; var r = 24 + rng.NextDouble() * 10; x = p.X + Math.Cos(a) * r; z = p.Z + Math.Sin(a) * r;
            ok = x * x + z * z > (Data.SafeR + 12) * (Data.SafeR + 12) && !Data.InHaven(x, z) && (Data.InSky(p.X) ? Data.OnSky(x, z, 2) : Math.Abs(x) < Data.Edge - 4 && Math.Abs(z) < Data.Edge - 4 && !Walls.Blocked(x, z) && Walls.Clear(x, z, p.X, p.Z));
        }
        if (!ok) return null; var roll = rng.NextDouble(); var sp = force ?? (roll < .07 && !Mobs.Any(m => m.S.Id == "hunger_moon" && m.Alive) ? "hunger_moon" : roll < .62 ? "night_stalker" : "hanged"); var moon = sp == "hunger_moon";
        var lv = Math.Clamp(p.C.Level + (moon ? 2 : rng.Next(3) - 1), Data.NightLv, Data.MaxLevel + 4); var m = Spawn(sp, x, z, lv, 0, Scale(lv, sp) * Data.WildHp(lv) * (moon ? 4.5 : .9), Scale(lv, sp) * Data.WildDmg(lv) * (moon ? 1.25 : 1), moon ? 1.25 : 1, null, "noite"); m.Threat[p.Id] = .5; return m;
    }
    private void NightReward(Player p, Mob m)
    {
        if (m.Camp.Id != "noite") return; var moon = m.S.Id == "hunger_moon"; if (moon) { Deed(p, "fome_lua"); AddMat(p, "essencia", 3, true); p.Say("gather", "done", "essencia", 3); Core(p, "noite"); }
        if (rng.NextDouble() < (moon ? .65 : m.S.Id == "hanged" ? .05 : .035) && m.Lv >= 20) { var pool = Data.NightLoot(p.C.Level); Loot(p, pool[rng.Next(pool.Length)]); }
    }
    private double NightEdge(Player p) => Data.Dark(Hour) ? SetV(p, "night") : 0;

    // ---------- rancor: quem mata um herói ganha nome, sobe de nível e aprende o golpe que mais doeu ----------
    private bool Wild(Mob m) => m.Inst == 0 && m.Body is null && !m.Boss && m.S.Id != Data.Dummy && m.Camp.Id is not ("presa" or "ladrao" or "invasao" or "alma" or "temp") && (!m.Temp || m.Camp.Id == "noite");
    private void Study(Mob m, string skill, double dmg) { if (Wild(m)) m.Pains[skill] = m.Pains.GetValueOrDefault(skill) + dmg; }
    private double Remembered(Mob m, string skill) => m.Knows.Contains(skill) ? Data.Learned : 1;
    private void Grow(Mob m, Player victim)
    {
        if (!m.Alive || !Wild(m) || victim.C.Level < 3) return; if (m.Rank == 0 && Mobs.Count(o => o.Alive && o.Rank > 0) >= Data.GrudgeMax) return;
        if (m.Rank == 0) { m.Origin = (m.MaxHp, m.Dmg, m.Lv, m.Scale, m.S); m.Given = Data.GrudgeFirst[rng.Next(Data.GrudgeFirst.Length)]; }
        if (m.Rank < Data.GrudgeRank) m.Rank++; m.Prey.Add(victim.Account); m.Victims++; m.GrudgeT = Now + 2400; if (m.Camp.Id == "noite") m.Camp = m.Camp with { Id = "rancor", X = m.X, Z = m.Z }; // a manhã não leva mais este aqui
        var hard = m.Pains.Where(k => !m.Knows.Contains(k.Key) && !k.Key.StartsWith("basic_") && Data.Skills.ContainsKey(k.Key)).OrderByDescending(k => k.Value).Select(k => k.Key).FirstOrDefault(); if (hard is not null) { m.Knows.Add(hard); if (m.Knows.Count > 3) m.Knows.RemoveAt(0); }
        var o0 = m.Origin!.Value; var lv = Math.Clamp(Math.Max(m.Lv, victim.C.Level) + 1, 1, Data.MaxLevel + 8); var k = Scale(lv, m.S.Id); m.Lv = lv; m.MaxHp = Math.Round(o0.S.Hp * Data.WildHp(lv) * k * (1.7 + .5 * m.Rank)); m.Hp = m.MaxHp; m.Dmg = o0.S.Dmg * Data.WildDmg(lv) * k * (1.06 + .05 * m.Rank);
        m.Scale = o0.Scale * (1.12 + .06 * m.Rank); m.S = o0.S with { Passive = false, AggroR = Math.Max(o0.S.AggroR, 24), LeashR = o0.S.LeashR + 35 }; m.Title = $"{m.Given}, {(m.Victims >= 4 ? "Terror do Reino" : m.Victims >= 2 ? "Colecionador de Heróis" : $"Algoz de {victim.Name}")}"; m.Pains.Clear(); Retell(m);
        foreach (var o in Players.Values) o.Say("grudge", "born", m.Title, m.Rank, hard ?? "", o == victim ? 1 : 0, Math.Round(m.X), Math.Round(m.Z));
    }
    private void Retell(Mob m) { foreach (var o in Players.Values) o.KnownM.Remove(m.Id); } // nome, nível e tamanho mudaram: quem vê recebe de novo (o cliente troca o corpo)
    private double grudgeT = 1;
    private void TickGrudges(double dt)
    {
        if ((grudgeT -= dt) > 0) return; grudgeT = 1; foreach (var m in Mobs) if (m.Rank > 0 && m.Alive)
        {
            if (m.GrudgeT < Now && m.Threat.Count == 0) { var lone = m.Camp.Id == "rancor"; Forgive(m); if (!lone) m.Hp = m.MaxHp; Retell(m); continue; } if (m.State is 2 or 3 or 4) continue;
            foreach (var p in Players.Values) if (m.Prey.Contains(p.Account) && p.Inst == 0 && !p.Dead && !p.Safe && p.InvulnT <= 0 && Dist(p.X, p.Z, m.X, m.Z) < 44) { m.Threat.TryAdd(p.Id, 1); if (Now - m.SawAt > 40) { m.SawAt = Now; p.Say("grudge", "seen", m.Title!, m.Id); } break; }
        }
        Purge(m => m.Camp.Id == "rancor" && !m.Alive && m.Temp);
    }
    private static void Forgive(Mob m) { if (m.Origin is not { } o) return; (m.MaxHp, m.Dmg, m.Lv, m.Scale, m.S) = o; m.Origin = null; m.Rank = m.Victims = 0; m.Title = null; m.Prey.Clear(); m.Knows.Clear(); m.Pains.Clear(); if (m.Camp.Id == "rancor") m.Hp = 0; }
    private void GrudgeReward(Player p, Mob m)
    {
        if (m.Rank == 0) return; var mine = m.Prey.Contains(p.Account); var gold = 90 * m.Lv * m.Rank / 2 + 200; p.C.Gold += gold; p.Say("gold", gold, m.Id); GiveXp(p, (int)(m.S.Xp * Scale(m.Lv, m.S.Id) * (3 + m.Rank) * (mine ? 1.5 : 1)));
        var n = 1 + m.Rank + (mine ? 2 : 0); AddMat(p, "essencia", n, true); p.Say("gather", "done", "essencia", n); if (mine) Deed(p, "vinganca");
        string[] pool = m.Lv >= 36 ? Data.SkyLoot(m.Lv) : m.Lv >= 17 ? ["arma_gelo", "couraca_troll", "luvas_basalto", "manto_nevasca"] : m.Lv >= 8 ? ["arma_runica", "couraca_aco", "manoplas"] : ["arma_ferro", "gibao_couro", "manto_lobo"]; var id = pool[rng.Next(pool.Length)]; Loot(p, id, [Enchants.Roll(Data.Items[id], [], rng)]);
        p.Say("grudge", "down", m.Title!, m.Rank, "", mine ? 1 : 0);
    }
    private void GrudgeFell(Mob m) { if (m.Rank == 0) return; foreach (var o in Players.Values) o.Say("sys", $"{m.Title} caiu. O reino respira."); Forgive(m); m.Hp = 0; }
    private object[] GrudgeRows(Player p) => [.. Mobs.Where(m => m.Rank > 0 && m.Alive).Select(m => new object[] { m.Title!, m.Lv, Math.Round(m.X / 10) * 10, Math.Round(m.Z / 10) * 10, m.Rank, m.Prey.Contains(p.Account) ? 1 : 0 })];

    // ---------- companheiro ----------
    private readonly List<(double T, Player P, Mob M, PetDef D, int N)> bites = [];
    private void PetAct(Player p, string what, string arg)
    {
        if (p.C.Level < Data.PetLv) { p.Say("msg", $"O companheiro chega no nível {Data.PetLv}."); return; }
        if (what == "pick") { if (arg != "" && Data.PetOf(arg) is null || p.C.Pet == arg) return; p.C.Pet = arg; p.Ver++; p.Dirty = true; SendMe(p); Near(p.X, p.Z, p.Inst, o => o.Say("pet", p.Id, "pick", arg)); return; }
        if (what != "go" || p.Dead || p.StunT > 0 || MatchOf(p) is not null || Data.PetOf(p.C.Pet) is not { } d || Now < p.PetAt - .12) return;
        if (!int.TryParse(arg, out var id) || !byId.TryGetValue(id, out var m) || !m.Alive || m.Inst != p.Inst || m.Body is not null || m.State == 4 || Dist(p.X, p.Z, m.X, m.Z) > d.Range + 3) return;
        p.PetAt = Now + d.Cd; for (int i = 0; i < d.Hits; i++) bites.Add((Now + .5 + i * .32, p, m, d, i)); Near(p.X, p.Z, p.Inst, o => o.Say("pet", p.Id, "go", m.Id, d.Cd));
    }
    private void TickPets()
    {
        for (int i = bites.Count - 1; i >= 0; i--)
        {
            var (t, p, m, d, n) = bites[i]; if (t > Now) continue; bites.RemoveAt(i); if (!m.Alive || !Players.ContainsKey(p.Id) || p.Inst != m.Inst || p.Dead) continue;
            if (n == 0) { if (d.Fx is not null) Mark(p, m, d.Fx, .8); if (d.Stun > 0 && !m.Boss) m.StunT = Math.Max(m.StunT, d.Stun); } Strike(p, m, p.C.Atk * d.Mult * (.92 + rng.NextDouble() * .16), 0, "companheiro"); Unbalance(p, m, 4 * d.Mult);
        }
    }
}
