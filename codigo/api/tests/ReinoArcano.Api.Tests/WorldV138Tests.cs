using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v138 — levantar o parceiro caído.
public class WorldV138Tests
{
    private static (Zone Z, Player A, Player B) Duo()
    {
        var z = new Zone(7); var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior")); var b = new Player(2, 2, "Beto", Character.FromJson(null, "archer")); z.Join(a); z.Join(b);
        foreach (var m in z.Mobs) m.Hp = 0; (a.X, a.Z) = (0, 200); (b.X, b.Z) = (2, 200); a.InvulnT = b.InvulnT = 0; b.Dead = true; b.Hp = 0; return (z, a, b);
    }
    private static void Hold(Zone z, Player a, Player b, double s) { z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "1"])); for (var t = 0.0; t < s; t += .1) z.Tick(.1); }
    [Fact] public void Segurar_tres_segundos_levanta_com_parte_da_vida()
    {
        var (z, a, b) = Duo(); Hold(z, a, b, 2); Assert.True(b.Dead); Assert.InRange(b.LiftT, 1.8, 2.2);
        Hold(z, a, b, 1.3); Assert.False(b.Dead); Assert.InRange(b.Hp, b.C.MaxHp * .39, b.C.MaxHp * .5); Assert.True(b.InvulnT > 0); Assert.Equal(0, a.Lifting); Assert.Equal(2, b.X);
    }
    [Fact] public void Longe_morto_ou_soltando_o_botao_nao_levanta()
    {
        var (z, a, b) = Duo(); a.X = 30; Hold(z, a, b, 4); Assert.True(b.Dead); Assert.Equal(0, b.LiftT);
        (z, a, b) = Duo(); a.Dead = true; Hold(z, a, b, 4); Assert.True(b.Dead);
        (z, a, b) = Duo(); Hold(z, a, b, 1); z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "0"])); for (var i = 0; i < 40; i++) z.Tick(.1); Assert.True(b.Dead); Assert.InRange(b.LiftT, .8, 1.3); // o que foi feito fica guardado
        (z, a, b) = Duo(); z.Handle(a, new ActCmd("lift", [a.Id.ToString(), "1"])); Assert.Equal(0, a.Lifting); // não levanta a si mesmo
    }
    [Fact] public void Levar_um_golpe_interrompe()
    {
        var (z, a, b) = Duo(); Hold(z, a, b, 1); a.HurtT = 0; z.Tick(.1); Assert.Equal(0, a.Lifting); for (var i = 0; i < 40; i++) z.Tick(.1); Assert.True(b.Dead);
    }
}
