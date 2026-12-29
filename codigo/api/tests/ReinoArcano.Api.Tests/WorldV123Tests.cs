using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v123 — o Mago: menos magias, e carregar vale de verdade.
public class WorldV123Tests
{
    private static (Zone Z, Player P, Mob M) Arena(int lv = 60, string cls = "mage")
    {
        var z = new Zone(7); var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(1, 1, "Ana", c); z.Join(p); var m = z.Mobs.First(m => m.Alive && !m.Boss && m.Inst == 0);
        foreach (var o in z.Mobs) if (o != m) o.Hp = 0; m.Hp = m.MaxHp = 1e9; (p.X, p.Z) = (m.X, m.Z + 6); p.InvulnT = 999; return (z, p, m);
    }
    private static (double Dmg, double Mp) Cast(string id, double hold, double mana = 100)
    {
        var (z, p, m) = Arena(60, Data.Skills[id].Cls); p.Mp = 100; if (hold > 0) { z.Handle(p, new ActCmd("hold", [id])); for (var t = 0.0; t < hold; t += .1) { (p.X, p.Z) = (m.X, m.Z + 6); m.StunT = 9; z.Tick(.1); } }
        p.Mp = mana; (p.X, p.Z) = (m.X, m.Z + 6); m.StunT = 9; z.Handle(p, new CastCmd(id, 0)); var spent = mana - p.Mp; for (var i = 0; i < 60; i++) { m.StunT = 9; (p.X, p.Z) = (m.X, m.Z + 6); z.Handle(p, new HitCmd([m.Id])); z.Tick(.1); } return (1e9 - m.Hp, spent);
    }
    [Theory, InlineData("meteor", 3), InlineData("quake", 2), InlineData("tornado", 2), InlineData("wave", 2), InlineData("roots", 2),
     InlineData("heroic_charge", 2), InlineData("whirlwind", 2), InlineData("seismic_slam", 3), InlineData("war_flame_blade", 2), InlineData("rapid_shot", 2), InlineData("piercing_arrow", 3), InlineData("arrow_rain", 2), InlineData("arc_poison_arrow", 2),
     InlineData("shadow_lance", 2), InlineData("soul_drain", 2), InlineData("abyss_pit", 2), InlineData("shadow_nova", 3), InlineData("dk_abyss_chains", 2)]
    public void Cada_nivel_de_carga_bate_mais_e_custa_mais(string id, int max)
    {
        double last = 0, lastMp = 0; foreach (var t in new[] { 0, .6, 1.3, 2.6 }.Take(max + 1)) { double d = 0, mp = 0; for (var i = 0; i < 12; i++) { var r = Cast(id, t); d += r.Dmg; mp = r.Mp; } Assert.True(d > last * 1.1, $"{id} segurado {t}s: {d:F0} contra {last:F0}"); Assert.True(mp > lastMp, $"{id} {t}s: mana {mp}"); (last, lastMp) = (d, mp); }
    }
    [Fact] public void Magia_que_saiu_nao_abre_nem_lanca()
    {
        var (_, p, _) = Arena(); foreach (var id in Data.Retired) { Assert.False(Data.Open(p.C, id)); Assert.DoesNotContain(id, Data.Holds); Assert.Equal(0, Cast(id, 0).Dmg); }
        Assert.Equal(13, Data.Skills.Values.Count(s => s.Cls == "mage" && !Data.Retired.Contains(s.Id) && !s.Id.StartsWith("basic_") && s.Id is not ("storm" or "arcane")));
    }
    // v124: carregar com pouca mana lança no nível que ela paga (antes o servidor recusava e a técnica não saía)
    [Fact] public void Carga_sem_mana_sai_no_nivel_que_der()
    {
        var (d, mp) = Cast("seismic_slam", 2.6, 45); Assert.True(d > 0 && mp > 40 && mp < 45.1, $"dano {d} mana {mp}"); (d, mp) = Cast("seismic_slam", 2.6, 35); Assert.True(d > 0 && mp < 35.1, $"dano {d} mana {mp}");
    }
    // a armadilha de gelo fica no chão: pega quem entra depois do salto
    [Fact] public void Armadilha_de_gelo_pega_quem_pisa_depois()
    {
        var (z, p, m) = Arena(60, "archer"); z.Handle(p, new CastCmd("evasive_leap", 0)); for (var i = 0; i < 35; i++) { m.StunT = 9; z.Tick(.1); } var h = m.Hp; z.Handle(p, new HitCmd([m.Id])); Assert.True(m.Hp < h); h = m.Hp; z.Tick(.3); z.Handle(p, new HitCmd([m.Id])); Assert.Equal(h, m.Hp);
    }
}
