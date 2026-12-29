using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v123 — o Mago: menos magias, e carregar vale de verdade.
public class WorldV123Tests
{
    private static (Zone Z, Player P, Mob M) Arena(int lv = 60)
    {
        var z = new Zone(7); var c = Character.FromJson(null, "mage"); c.Level = lv; var p = new Player(1, 1, "Ana", c); z.Join(p); var m = z.Mobs.First(m => m.Alive && !m.Boss && m.Inst == 0);
        foreach (var o in z.Mobs) if (o != m) o.Hp = 0; m.Hp = m.MaxHp = 1e9; (p.X, p.Z) = (m.X, m.Z + 6); p.InvulnT = 999; return (z, p, m);
    }
    private static (double Dmg, double Mp) Cast(string id, double hold)
    {
        var (z, p, m) = Arena(); p.Mp = 100; if (hold > 0) { z.Handle(p, new ActCmd("hold", [id])); for (var t = 0.0; t < hold; t += .1) { (p.X, p.Z) = (m.X, m.Z + 6); m.StunT = 9; z.Tick(.1); } }
        p.Mp = 100; (p.X, p.Z) = (m.X, m.Z + 6); m.StunT = 9; z.Handle(p, new CastCmd(id, 0)); var spent = 100 - p.Mp; for (var i = 0; i < 60; i++) { m.StunT = 9; (p.X, p.Z) = (m.X, m.Z + 6); z.Handle(p, new HitCmd([m.Id])); z.Tick(.1); } return (1e9 - m.Hp, spent);
    }
    [Theory, InlineData("meteor", 3), InlineData("quake", 2), InlineData("tornado", 2), InlineData("wave", 2), InlineData("roots", 2)]
    public void Cada_nivel_de_carga_bate_mais_e_custa_mais(string id, int max)
    {
        double last = 0, lastMp = 0; foreach (var t in new[] { 0, .6, 1.3, 2.6 }.Take(max + 1)) { double d = 0, mp = 0; for (var i = 0; i < 12; i++) { var r = Cast(id, t); d += r.Dmg; mp = r.Mp; } Assert.True(d > last * 1.1, $"{id} segurado {t}s: {d:F0} contra {last:F0}"); Assert.True(mp > lastMp, $"{id} {t}s: mana {mp}"); (last, lastMp) = (d, mp); }
    }
    [Fact] public void Magia_que_saiu_nao_abre_nem_lanca()
    {
        var (_, p, _) = Arena(); foreach (var id in Data.Retired) { Assert.False(Data.Open(p.C, id)); Assert.DoesNotContain(id, Data.Holds); Assert.Equal(0, Cast(id, 0).Dmg); }
        Assert.Equal(13, Data.Skills.Values.Count(s => s.Cls == "mage" && !Data.Retired.Contains(s.Id) && !s.Id.StartsWith("basic_") && s.Id is not ("storm" or "arcane")));
    }
}
