using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV88Tests
{
    static (Zone, Player, Mob[]) Setup(string cls, string species = "wolf", int n = 3, int seed = 3)
    {
        var z = new Zone(seed); var p = new Player(1, 1, "H", new Character { Cls = cls, Level = 20 }); z.Join(p); var ms = z.Mobs.Where(m => m.S.Id == species && !m.Boss).Take(n).ToArray();
        p.X = 98; p.Z = 24; for (int i = 0; i < ms.Length; i++) { ms[i].X = ms[i].HomeX = 98 + i * 2; ms[i].Z = ms[i].HomeZ = 14; ms[i].Hp = ms[i].MaxHp = 1e7; ms[i].StunT = 0; } return (z, p, ms);
    }
    static double Shoot(Zone z, Player p, Mob[] ms, string id, int count = 1) { var h = ms.Sum(m => m.Hp); p.Mp = 100; z.Handle(p, new CastCmd(id, 0)); z.Handle(p, new HitCmd(ms.Take(count).Select(m => m.Id).ToArray())); return h - ms.Sum(m => m.Hp); }
    static void Wait(Zone z, Player p, double t) { for (double i = 0; i < t; i += .05) { p.InvulnT = 9; z.Tick(.05); } }

    [Theory, InlineData("archer", "basic_arrow"), InlineData("dark_mage", "basic_shadow")] public void TerceiroTiroEForteEASerieZera(string cls, string id)
    {
        double weak = 0, strong = 0; for (int k = 0; k < 40; k++) { var (z, p, ms) = Setup(cls, seed: k + 1); foreach (var m in ms) m.StunT = 99; Shoot(z, p, ms, id); Wait(z, p, .65); weak += Shoot(z, p, ms, id); Wait(z, p, .65); strong += Shoot(z, p, ms, id); Assert.Equal(3, p.ShotN); Wait(z, p, 3); Shoot(z, p, ms, id); Assert.Equal(1, p.ShotN); }
        Assert.True(strong > weak * 1.35 && strong < weak * 2.1, $"{weak} {strong}");
    }
    [Fact] public void EsferaForteEstouraEmVolta()
    {
        var (z, p, ms) = Setup("dark_mage"); foreach (var m in ms) m.StunT = 99; Shoot(z, p, ms, "basic_shadow", 3); Assert.Equal(1e7, ms[1].Hp); Wait(z, p, .65); Shoot(z, p, ms, "basic_shadow"); Wait(z, p, .65); Shoot(z, p, ms, "basic_shadow", 3); Assert.True(ms[1].Hp < 1e7 && ms[2].Hp < 1e7);
    }
    [Fact] public void FlechaPerfuranteFuraOEscudo()
    {
        double a = 0, b = 0; for (int k = 0; k < 30; k++) foreach (var id in new[] { "piercing_arrow", "arc_poison_arrow" }) { var (z, p, ms) = Setup("archer", "bandit", 1, k + 1); var m = ms[0]; m.Job = "escudeiro"; m.Yaw = 0; var d = Shoot(z, p, ms, id); if (id == "piercing_arrow") a += d; else b += d; }
        Assert.True(a > b * 2.5, $"{a} {b}");
    }
}
