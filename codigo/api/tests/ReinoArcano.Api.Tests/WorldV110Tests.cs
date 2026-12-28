using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV110Tests
{
    static readonly Dictionary<string, string> Basic = new() { ["warrior"] = "basic_sword", ["archer"] = "basic_arrow", ["mage"] = "basic_arcane", ["dark_mage"] = "basic_shadow" };
    static (Zone, Player, Mob) Duel(string cls, string arm, double dist, int seed = 5, int lv = 30) { var z = new Zone(seed); var p = new Player(1, 1, "H", new Character { Cls = cls, Level = lv }); z.Join(p); z.Handle(p, new StanceCmd(arm)); var m = z.Mobs.First(o => o.S.Id == "wolf"); p.X = 98; p.Z = 24; m.X = m.HomeX = 98; m.Z = m.HomeZ = 24 - dist; m.Hp = m.MaxHp = 1e7; m.StunT = 99; return (z, p, m); }
    static double Hit(string cls, string arm, double dist) { double t = 0; for (int k = 0; k < 60; k++) { var (z, p, m) = Duel(cls, arm, dist, k + 1); z.Handle(p, new CastCmd(Basic[cls], 0)); z.Handle(p, new HitCmd([m.Id])); t += 1e7 - m.Hp; } return t; }

    [Fact] public void CadaClasseTemArsenalESoUsaODela()
    {
        foreach (var cls in Basic.Keys)
        {
            var mine = Data.Arms.Where(a => a.Value.Cls == cls).ToList(); Assert.True(mine.Count >= 4, cls); Assert.Equal(1, Data.Arms[Data.ArmId(new Character { Cls = cls })].Lv);
            foreach (var (id, _) in mine) { var (_, p, _) = Duel(cls, id, 4); Assert.Equal(id, Data.ArmId(p.C)); Assert.True(Hit(cls, id, 4) > 0, id); }
            foreach (var (id, a) in Data.Arms.Where(a => a.Value.Cls != cls)) { var (_, p, _) = Duel(cls, id, 4); Assert.NotEqual(id, Data.ArmId(p.C)); }
        }
    }
    [Fact] public void TipoDeArmaAbrePeloNivel()
    {
        var (z, p, _) = Duel("archer", "knives", 4, lv: 19); Assert.Equal("bow", Data.ArmId(p.C)); p.C.Level = 20; z.Handle(p, new StanceCmd("knives")); Assert.Equal("knives", Data.ArmId(p.C));
    }
    [Fact] public void ArmaDePertoNaoAcertaDeLonge()
    {
        Assert.Equal(0, Hit("dark_mage", "scythe", 16)); Assert.True(Hit("dark_mage", "grimoire_orb", 16) > 0); Assert.Equal(0, Hit("mage", "spellblade", 16)); Assert.True(Hit("mage", "wand", 16) > 0);
        Assert.True(Hit("archer", "knives", 16) > 0); Assert.Equal(0, Hit("archer", "knives", 32)); Assert.True(Hit("archer", "longbow", 32) > 0);
    }
    [Fact] public void RitmoEForcaCompensamUmAoOutro()
    {
        Assert.True(Hit("archer", "longbow", 5) > Hit("archer", "bow", 5) * 1.35); Assert.True(Hit("archer", "knives", 5) < Hit("archer", "bow", 5) * .8);
        foreach (var (id, a) in Data.Arms) { var dps = a.Dmg * a.Hit / a.Cd; Assert.True(dps > .9 && dps < 1.45, $"{id} {dps:0.00}"); }
    }
    [Fact] public void ViroteAtravessaTres()
    {
        var (z, p, m) = Duel("archer", "crossbow", 6); var ms = z.Mobs.Where(o => o.S.Id == "wolf").Take(5).ToArray(); for (int i = 0; i < 5; i++) { ms[i].X = ms[i].HomeX = 98; ms[i].Z = ms[i].HomeZ = 18 - i; ms[i].Hp = ms[i].MaxHp = 1e7; ms[i].StunT = 99; }
        z.Handle(p, new CastCmd("basic_arrow", 0)); z.Handle(p, new HitCmd(ms.Select(o => o.Id).ToArray())); Assert.Equal(3, ms.Count(o => o.Hp < 1e7));
    }
}
