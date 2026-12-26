using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v82: todas as magias do Mago existem de verdade no servidor
public class WorldV82Tests
{
    private static (Zone, Player) Mage(int lv) { var z = new Zone(5); var c = Character.FromJson(null, "mage"); c.Level = lv; var p = new Player(1, 1, "M", c); z.Join(p); return (z, p); }

    [Fact]
    public void Terra_horizonte_e_teleporte_tem_numeros_proprios()
    {
        foreach (var id in new[] { "pillar", "spikes", "rockfall", "horizon", "blink" }) { Assert.Equal("mage", Data.Skills[id].Cls); Assert.Equal(2, Data.Paths[id].Length); Assert.True(Data.Masters.ContainsKey(id)); Assert.True(Data.OpenLv[id] > 1); }
        Assert.True(Data.Skills["horizon"].Mult > Data.Skills["meteor"].Mult); // 15 s de recarga têm de valer a pena
    }

    [Fact]
    public void Teleporte_mestre_protege_por_um_instante_e_nao_abre_janela_de_dano()
    {
        var (z, p) = Mage(20); p.InvulnT = 0; z.Handle(p, new CastCmd("blink", 0)); Assert.True(p.InvulnT <= 0); Assert.Empty(p.Windows);
        p.Ready.Clear(); p.Mp = 100; p.C.Path["blink"] = "a"; p.C.Uses["blink"] = 400; z.Handle(p, new CastCmd("blink", 0)); Assert.True(p.InvulnT >= .79); Assert.True(p.Mp > 93); // Passo Leve: 60% mais barato
    }
}
