using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v104: cadeado, recompra e coleção.
public class WorldV104Tests
{
    static Player Add(Zone z, int id, long gold = 1000) { var p = new Player(id, id, "Heroi" + id, new Character { Cls = "warrior", Level = 60, Gold = gold }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    [Fact] public void CadeadoSeguraEmTodaSaida()
    {
        var z = new Zone(1); var a = Add(z, 1); a.C.Bag.Add(new BagItem { Uid = "x", Id = "arma_gelo" }); Do(z, a, "lock", "x"); Assert.True(a.C.Bag[0].Lock); Assert.True(Character.FromJson(a.C.ToJson(), "warrior").Bag[0].Lock);
        z.Handle(a, new SellCmd("x")); Do(z, a, "recycle", "x"); Do(z, a, "market", "sell", "x", "10"); Do(z, a, "market", "auction", "x", "10", "1", "0"); Assert.Single(a.C.Bag); Assert.Empty(z.Docs.Market); Assert.Equal(1000, a.C.Gold);
        Do(z, a, "lock", "x"); z.Handle(a, new SellCmd("x")); Assert.Empty(a.C.Bag);
    }
    [Fact] public void RecompraDevolveAMesmaPecaPeloMesmoPreco()
    {
        var z = new Zone(2); var a = Add(z, 1); for (int i = 0; i < 10; i++) a.C.Bag.Add(new BagItem { Uid = "u" + i, Id = "arma_gelo", Plus = 3, Enc = ["forca:2"] }); for (int i = 0; i < 10; i++) z.Handle(a, new SellCmd("u" + i));
        Assert.Equal(Data.SoldMax, a.Sold.Count); Assert.Equal(1000 + 10L * Data.SellPrice(a.Sold[0].B), a.C.Gold); var g = a.C.Gold; Do(z, a, "buyback", "u0"); Assert.Empty(a.C.Bag); // saiu da lista
        Do(z, a, "buyback", "u9"); Do(z, a, "buyback", "u9"); Assert.Equal(3, a.C.Bag.Single().Plus); Assert.Equal("forca:2", a.C.Bag[0].Enc![0]); Assert.Equal(g - Data.SellPrice(a.C.Bag[0]), a.C.Gold); a.C.Gold = 0; Do(z, a, "buyback", "u8"); Assert.Single(a.C.Bag);
    }
    [Fact] public void ColecaoDaUmPorCentoPorMarco()
    {
        var c = new Character { Cls = "warrior", Level = 60 }; var hp = c.MaxHp; c.Ward = Data.Items.Keys.Take(Data.AlbumAt[0] - 1).ToList(); Assert.Equal(hp, c.MaxHp); c.Ward = Data.Items.Keys.Take(Data.AlbumAt[1]).ToList(); Assert.Equal(.02, Data.AlbumBonus(c, "atk"), 6); Assert.True(c.MaxHp > hp); Assert.Equal(0, Data.AlbumBonus(c, "crit")); Assert.True(Data.AlbumAt[^1] <= Data.Items.Count, $"são {Data.Items.Count} peças");
    }
}
