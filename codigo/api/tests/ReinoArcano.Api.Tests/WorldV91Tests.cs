using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// segunda suprema (nível 60) e lendários do céu
public class WorldV91Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int seed = 5) { var z = new Zone(seed); var p = new Player(1, 1, "H", new Character { Cls = cls, Level = lv, Gold = 100000 }); z.Join(p); return (z, p); }
    static readonly (string Cls, string First, string Second)[] Pairs = [("warrior", "war_judgment", "war_titan"), ("archer", "arc_hunt", "arc_dragon"), ("dark_mage", "dk_reaper", "dk_gate"), ("mage", "cataclysm", "singularity")];
    static double Cast(string cls, string skill, string? wear = null, Action<Player, Mob>? end = null)
    {
        double t = 0; for (int k = 0; k < 25; k++)
        {
            var (z, p) = Hero(100, cls, k + 1); if (wear is not null) p.C.Eq["Weapon"] = new() { Id = wear }; var m = z.Mobs.First(o => o.S.Id == "wolf"); p.X = 98; p.Z = 24; p.Yaw = 0; m.X = m.HomeX = 98; m.Z = m.HomeZ = 19; m.Hp = m.MaxHp = 1e7; m.StunT = 99; p.Mp = 100;
            z.Handle(p, new CastCmd(skill, 0)); for (int i = 0; i < 12; i++) { z.Handle(p, new HitCmd([m.Id])); for (int t2 = 0; t2 < 4; t2++) z.Tick(.1); p.Hp = p.C.MaxHp; p.X = 98; p.Z = 24; m.X = 98; m.Z = 19; m.StunT = Math.Max(m.StunT, 99); } end?.Invoke(p, m); t += 1e7 - m.Hp;
        }
        return t / 25;
    }
    [Fact] public void SegundaSupremaAbreNoSessentaEEhMaisForteQueAPrimeira()
    {
        foreach (var (cls, a, b) in Pairs)
        {
            var (z, p) = Hero(59, cls); z.Handle(p, new CastCmd(b, 0)); Assert.Empty(p.Windows); (z, p) = Hero(60, cls); z.Handle(p, new CastCmd(b, 0)); Assert.True(p.Windows.Count == 1, b);
            double x = Cast(cls, a), y = Cast(cls, b); Assert.True(y > x * 1.25 && y < x * 2.4, $"{b} {y / x:0.00}");
        }
    }
    [Fact] public void LendarioDoCeuMudaATecnica()
    {
        foreach (var (cls, id) in Data.LegendOfSky) { var l = Data.Legends[id]; Assert.Equal(cls, l.Cls); Assert.Equal(100, Data.Items[id].Lv); double plain = Cast(cls, l.Skill, "arma_ultimo_ceu"), leg = Cast(cls, l.Skill, id, (_, m) => { if (l.Fx is { } fx) Assert.True(m.Fx.ContainsKey(fx), id); }); Assert.True(leg > plain * 1.02 && leg < plain * 2.1, $"{id} {leg / plain:0.00}"); if (l.Cd < 1) { var (z, p) = Hero(100, cls); p.C.Eq["Weapon"] = new() { Id = id }; z.Handle(p, new CastCmd(l.Skill, 0)); Assert.True(p.Windows.Count == 1); } }
    }
}
