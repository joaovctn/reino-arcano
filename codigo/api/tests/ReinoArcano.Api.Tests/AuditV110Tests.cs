using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class AuditV110Tests
{
    static Player Add(Zone z, int id, int lv = 30, string cls = "warrior")
    {
        var p = new Player(id, id, "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 100_000 });
        z.Join(p); p.X = id; p.Z = 0; return p;
    }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));

    [Fact]
    public void CairEVoltarNoPvPNaoDaInvulnerabilidade()
    {
        var z = new Zone(110);
        var a = Add(z, 1, 30);
        var b = Add(z, 2, 30);
        z.StartVale([a], [b]);
        for (int i = 0; i < 70; i++) z.Tick(.1); // passa a contagem inicial

        a.InvulnT = 0;
        z.Vanish(a);
        z.Tick(.1);
        Assert.True(a.InvulnT <= 0, "Cair no PvP não deve conceder invulnerabilidade");

        z.Back(a);
        Assert.True(a.InvulnT <= 0, "Reconectar no PvP não deve conceder invulnerabilidade");
    }

    [Fact]
    public void CairEVoltarNoPvEMantemProtecao()
    {
        var z = new Zone(111);
        var a = Add(z, 1, 30);
        a.InvulnT = 0;
        z.Vanish(a);
        z.Tick(.1);
        Assert.True(a.InvulnT > 0, "Cair fora de PvP deve proteger o jogador");

        a.InvulnT = 0;
        z.Back(a);
        Assert.True(a.InvulnT >= 2.5, "Reconectar fora de PvP deve conceder proteção temporária");
    }

    [Fact]
    public void DoarNaSedeDoClaBloqueadoQuandoMortoOuEmTroca()
    {
        var z = new Zone(112);
        var a = Add(z, 1, 30);
        var b = Add(z, 2, 30);
        Do(z, a, "clan", "create", "AUD", "Auditoria", "#c89b3c");
        var gold0 = a.C.Gold;

        a.Dead = true;
        Do(z, a, "hall", "give", "gold", "500");
        Assert.Equal(gold0, a.C.Gold);

        a.Dead = false;
        Do(z, a, "trade", "ask", b.Id.ToString());
        Do(z, b, "trade", "accept", a.Id.ToString());
        Assert.NotNull(a.Trade);

        Do(z, a, "hall", "give", "gold", "500");
        Assert.Equal(gold0, a.C.Gold);
    }
}
