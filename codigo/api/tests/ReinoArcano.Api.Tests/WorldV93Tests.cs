using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV93Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int seed = 5, double hour = .5) { var z = new Zone(seed) { HourFixed = hour }; var p = new Player(1, 1, "Joao", new Character { Cls = cls, Level = lv, Gold = 1000 }); z.Join(p); p.X = 0; p.Z = 150; return (z, p); }
    static void Run(Zone z, double s, Action? each = null) { for (double t = 0; t < s; t += .1) { each?.Invoke(); z.Tick(.1); } }
    static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    [Fact] public void MadrugadaTrazMonstrosEOSolLeva()
    {
        var (z, p) = Hero(30); Run(z, 8, () => { p.Hp = p.C.MaxHp; }); Assert.Equal(0, z.Mobs.Count(m => m.Camp.Id == "noite")); z.HourFixed = .95; Run(z, 25, () => { p.Hp = p.C.MaxHp; p.InvulnT = 1; });
        var n = z.Mobs.Where(m => m.Camp.Id == "noite").ToArray(); Assert.True(n.Length is > 0 and <= 4, $"{n.Length}"); foreach (var m in n) Assert.True(m.Lv is >= 29 and <= 32); z.HourFixed = .3; Run(z, .3); Assert.Equal(0, z.Mobs.Count(m => m.Camp.Id == "noite"));
        var (y, q) = Hero(30, hour: .95); q.X = 0; q.Z = 0; Run(y, 25); Assert.Equal(0, y.Mobs.Count(m => m.Camp.Id == "noite")); // na praça a noite não entra
        var (w, r) = Hero(3, hour: .95); Run(w, 25, () => r.InvulnT = 1); Assert.Equal(0, w.Mobs.Count(m => m.Camp.Id == "noite")); // novato dorme em paz
    }
    static Mob Killer(Zone z, Player p, string sp = "wolf") { var m = z.Mobs.First(o => o.S.Id == sp && o.Alive); p.X = m.X; p.Z = m.Z + 1.5; p.InvulnT = 0; p.Hp = 1; m.Threat[p.Id] = 5; m.Dmg = 999; Run(z, 6, () => { if (!p.Dead) { p.X = m.X; p.Z = m.Z + 1.5; p.InvulnT = 0; p.Hp = 1; } }); return m; }
    [Fact] public void QuemMataGanhaNomeNivelEAprende()
    {
        var (z, p) = Hero(12); var m = z.Mobs.First(o => o.S.Id == "wolf"); m.Pains["heavy_cleave"] = 50; m.Pains["basic_sword"] = 500; Killer(z, p); Assert.True(p.Dead); Assert.Equal(1, m.Rank); Assert.True(m.Title!.Contains("Joao")); Assert.Equal(13, m.Lv); Assert.Contains("heavy_cleave", string.Join(",", m.Knows)); Assert.Equal(m.MaxHp, m.Hp); Assert.Equal(1, Ev(p, "grudge").Count);
        z.Handle(p, new RespawnCmd()); var life = m.MaxHp; Killer(z, p); Assert.Equal(2, m.Rank); Assert.True(m.MaxHp > life); // matou de novo: mais forte
        z.Handle(p, new RespawnCmd()); p.C.Level = 60; p.X = m.X; p.Z = m.Z + 2; m.StunT = 99; m.Hp = 1; p.InvulnT = 9; var gold = p.C.Gold; z.Handle(p, new CastCmd("basic_sword", 0)); m.Threat[p.Id] = m.MaxHp; z.Handle(p, new HitCmd([m.Id])); Assert.False(m.Alive); Assert.True(p.C.Gold > gold + 200); Assert.Equal(1, p.C.Deeds["vinganca"]); Assert.Equal(0, m.Rank); Assert.True(m.Title is null && m.Lv < 5);
    }
    [Fact] public void GolpeAprendidoMachucaMenosENoMaximoSeis()
    {
        double Dmg(bool knows) { double t = 0; for (int k = 0; k < 40; k++) { var (z, p) = Hero(30, seed: k + 1); var m = z.Mobs.First(o => o.S.Id == "wolf"); p.X = m.X; p.Z = m.Z + 3; m.Hp = m.MaxHp = 1e7; m.StunT = 99; if (knows) m.Knows.Add("heavy_cleave"); z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id])); t += 1e7 - m.Hp; } return t; }
        var k = Dmg(true) / Dmg(false); Assert.InRange(k, .45, .65);
        var (y, q) = Hero(12); int n = 0; foreach (var m in y.Mobs.Where(o => o.S.Id is "wolf" or "boar" or "goblin").Take(9).ToArray()) { if (q.Dead) y.Handle(q, new RespawnCmd()); q.X = m.X; q.Z = m.Z + 1; q.Hp = 1; q.InvulnT = 0; m.Threat[q.Id] = 1e6; m.Dmg = 1e6; Run(y, 5, () => { if (!q.Dead) { q.X = m.X; q.Z = m.Z + 1; q.InvulnT = 0; } }); n++; } Assert.True(y.Mobs.Count(m => m.Rank > 0) <= Data.GrudgeMax);
    }
    [Fact] public void CompanheiroSoAtacaQuandoMandam()
    {
        var (z, p) = Hero(9); z.Handle(p, new ActCmd("pet", ["pick", "lobo"])); Assert.Equal("", p.C.Pet); p.C.Level = 20; z.Handle(p, new ActCmd("pet", ["pick", "dragao"])); Assert.Equal("", p.C.Pet); z.Handle(p, new ActCmd("pet", ["pick", "lobo"])); Assert.Equal("lobo", p.C.Pet);
        var m = z.Mobs.First(o => o.S.Id == "wolf"); p.X = m.X; p.Z = m.Z + 12; m.Hp = m.MaxHp = 1e6; m.StunT = 99; Run(z, 5, () => { p.InvulnT = 1; m.StunT = 99; }); Assert.Equal(1e6, m.Hp); // sem ordem, nada
        z.Handle(p, new ActCmd("pet", ["go", $"{m.Id}"])); Run(z, 2, () => p.InvulnT = 1); Assert.True(m.Hp < 1e6 && m.Fx.ContainsKey("bleed")); var h = m.Hp; m.Fx.Clear(); z.Handle(p, new ActCmd("pet", ["go", $"{m.Id}"])); Run(z, 2, () => p.InvulnT = 1); Assert.Equal(h, m.Hp); // ainda cansado
        var far = z.Mobs.First(o => o.S.Id == "orc"); p.PetAt = 0; z.Handle(p, new ActCmd("pet", ["go", $"{far.Id}"])); Assert.True(p.PetAt == 0); z.Handle(p, new ActCmd("pet", ["go", "abc"])); Assert.True(p.PetAt == 0);
        Assert.Equal("", Character.FromJson("{\"Level\":20,\"Pet\":\"dragao\"}", "warrior").Pet); Assert.Equal("corvo", Character.FromJson("{\"Level\":20,\"Pet\":\"corvo\"}", "warrior").Pet);
    }
    [Fact] public void ConjuntoDaNoiteSoAjudaNoEscuro() { Assert.True(Data.Dark(.9) && Data.Dark(.1) && !Data.Dark(.5)); Assert.True(Data.DeadHours(.95) && !Data.DeadHours(.8)); foreach (var lv in new[] { 25, 80 }) foreach (var id in Data.NightLoot(lv)) Assert.True(Data.Items[id].Lv <= lv); }
}
