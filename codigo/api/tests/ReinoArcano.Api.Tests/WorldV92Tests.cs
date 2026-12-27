using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV92Tests
{
    static (Zone, Player, Mob) Duel(string arm, double dist, int seed = 5, string mob = "wolf") { var z = new Zone(seed); var p = new Player(1, 1, "H", new Character { Cls = "warrior", Level = 30 }); z.Join(p); z.Handle(p, new StanceCmd(arm)); var m = z.Mobs.First(o => o.S.Id == mob); p.X = 98; p.Z = 24; m.X = m.HomeX = 98; m.Z = m.HomeZ = 24 - dist; m.Hp = m.MaxHp = 1e7; m.StunT = 99; return (z, p, m); }
    static double Hit(string arm, double dist) { double t = 0; for (int k = 0; k < 80; k++) { var (z, p, m) = Duel(arm, dist, k + 1); z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); t += 1e7 - m.Hp; } return t; }
    [Fact] public void CadaArmaTemRitmoAlcanceEForcaProprios()
    {
        double sword = Hit("sword_1h", 4), axe = Hit("axe_2h", 4), spear = Hit("spear", 4); Assert.True(axe > sword * 1.3 && axe < sword * 1.6, $"machado {axe / sword:0.00}"); Assert.True(spear > sword * .95 && spear < sword * 1.2, $"lança {spear / sword:0.00}");
        Assert.True(Hit("spear", 10.5) > 0); Assert.Equal(0, Hit("sword_1h", 10.5)); // a lança alcança quem a espada não alcança
        foreach (var (id, a) in Data.Arms) { var dps = a.Dmg * a.Hit / a.Cd; Assert.True(dps > .9 && dps < 1.45, $"{id} {dps:0.00}"); }
    }
    [Fact] public void PosturaInventadaNaoEntra() { var (_, p, _) = Duel("espada_gigante", 4); Assert.Equal("sword_1h", p.C.Stance); }
    [Fact] public void FinalizacaoProtegeOHeroi()
    {
        var z = new Zone(5); var p = new Player(1, 1, "H", new Character { Cls = "warrior", Level = 30 }); z.Join(p); var m = z.Mobs.First(o => o.Boss && o.Inst == 0); p.X = m.X; p.Z = m.Z + 4; p.InvulnT = 0; m.Hp = m.MaxHp = 1e7; m.BrokenT = z.Now + 3; m.StunT = 3;
        z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.True(p.InvulnT >= 1.4); p.InvulnT = 0; p.Ready.Clear(); z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.True(p.InvulnT < 1); // só a primeira
    }
}
