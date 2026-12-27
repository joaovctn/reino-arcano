using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class AuditV97Tests
{
    static Player Add(Zone z, int id, int lv = 30, string cls = "warrior", string? name = null)
    {
        var p = new Player(id, id, name ?? "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 1_000_000 });
        z.Join(p); p.X = id; p.Z = 0; return p;
    }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));

    [Fact]
    public void GemasNoLimiteNaoQueimamOuroNemGemasMenores()
    {
        var z = new Zone(71);
        var p = Add(z, 1, 50);
        p.C.Gems["rubi:1"] = 999;
        p.C.Gems["rubi:2"] = 999;
        var gold0 = p.C.Gold;

        Do(z, p, "gem", "buy", "", "rubi:1");
        Assert.Equal(gold0, p.C.Gold);
        Assert.Equal(999, p.C.Gems["rubi:1"]);

        Do(z, p, "gem", "join", "", "rubi:1");
        Assert.Equal(gold0, p.C.Gold);
        Assert.Equal(999, p.C.Gems["rubi:1"]);
        Assert.Equal(999, p.C.Gems["rubi:2"]);
    }

    [Fact]
    public void RenascerComMochilaExataEquipaArmaInicial()
    {
        var z = new Zone(72);
        var p = Add(z, 1, Data.MaxLevel);
        p.C.Eq["Weapon"] = new BagItem { Uid = "w1", Id = "arma_gelo" };
        while (p.C.Bag.Count + p.C.Eq.Count < Data.BagSize)
            p.C.Bag.Add(new BagItem { Uid = "i" + p.C.Bag.Count, Id = "arma_ferro" });

        Assert.Equal(Data.BagSize, p.C.Bag.Count + p.C.Eq.Count);
        Do(z, p, "reborn");

        Assert.Equal(1, p.C.Level);
        Assert.Equal(1, p.C.Reborn);
        Assert.True(p.C.Eq.TryGetValue("Weapon", out var w));
        Assert.Equal("arma_ferro", w.Id);
    }

    [Fact]
    public void TentarEntrarNaCasaDeNaoAmigoNaoPoluiDocsFriends()
    {
        var z = new Zone(73);
        var dono = Add(z, 1, 30);
        var estranho = Add(z, 2, 30);
        Do(z, dono, "home", "buy");
        Assert.DoesNotContain(estranho.Account, z.Docs.Friends.Keys);

        Do(z, estranho, "home", "enter", dono.Account.ToString());
        Assert.Equal(0, estranho.HomeIn);
        Assert.DoesNotContain(estranho.Account, z.Docs.Friends.Keys);
    }

    [Fact]
    public void MercenarioNaoTravaQuandoTodosNomesPadraoEstaoEmUso()
    {
        var z = new Zone(74);
        string[] nomes = ["Brann", "Ysolde", "Corvo", "Maren", "Tibério", "Lysa", "Odo", "Ravena"];
        var a = new List<Player>();
        var b = new List<Player>();
        for (int i = 0; i < 4; i++) a.Add(Add(z, i + 1, 30, "warrior", nomes[i]));
        for (int i = 0; i < 4; i++) b.Add(Add(z, i + 5, 30, "mage", nomes[i + 4]));
        // Remove 1 de cada lado e preenche outros jogadores com o resto dos MercNames
        var m = z.StartVale(a.Take(1).ToList(), b.Take(1).ToList());
        Assert.Equal(8, m.Body.Count);
        // Força saída de todos os mercenários em sequência e saída do humano para exercitar nomes
        Do(z, a[0], "vale", "leave");
        Assert.Equal(0, a[0].Inst);
        Assert.Equal(8, m.Body.Count);
    }
}
