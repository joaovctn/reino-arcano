using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v103: leilão, profissões e sede do clã.
public class WorldV103Tests
{
    static Player Add(Zone z, int id, int lv = 60, long gold = 100_000) { var p = new Player(id, id, "Heroi" + id, new Character { Cls = "warrior", Level = lv, Gold = gold }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    static string Put(Zone z, Player p, long min, int h = 1, long buy = 0) { p.C.Bag.Add(new BagItem { Uid = "u" + p.C.Bag.Count + p.Id, Id = "arma_gelo", Plus = 2, By = "Artesao" }); Do(z, p, "market", "auction", p.C.Bag[^1].Uid, min.ToString(), h.ToString(), buy.ToString()); return z.Docs.Market[^1].Id.ToString(); }
    [Fact] public void LeilaoDevolveOLanceSuperadoEEntregaAoMaior()
    {
        var z = new Zone(1) { ClockFixed = 1000 }; var a = Add(z, 1); var b = Add(z, 2); var c = Add(z, 3); Run(z, 5); a.C.Gold = b.C.Gold = c.C.Gold = 100_000; var id = Put(z, a, 1000); Assert.Equal(100_000 - 20, a.C.Gold); Assert.Empty(a.C.Bag);
        Do(z, b, "market", "bid", id, "999"); Assert.Equal(100_000, b.C.Gold); Do(z, b, "market", "bid", id, "1000"); Assert.Equal(99_000, b.C.Gold); Do(z, c, "market", "bid", id, "1010"); Assert.Equal(100_000, c.C.Gold); // menos de 5% acima
        Do(z, c, "market", "bid", id, "2000"); Assert.Equal(98_000, c.C.Gold); Assert.Equal(100_000, b.C.Gold); Do(z, a, "market", "cancel", id); Assert.Single(z.Docs.Market); Do(z, a, "market", "bid", id, "9000"); Assert.Equal(2000, z.Docs.Market[0].Bid);
        z.ClockFixed = 1000 + 3601; Run(z, 1.5); Assert.Empty(z.Docs.Market); Assert.Equal("arma_gelo", c.C.Bag.Single().Id); Assert.Equal("Artesao", c.C.Bag[0].By); Assert.Equal(2, c.C.Bag[0].Plus); Assert.Equal(100_000 - 20 + 1900, a.C.Gold); Assert.Equal(2000, z.Docs.Sales["arma_gelo"].Single().Price);
    }
    [Fact] public void LanceNoFimEsticaEArremateFechaNaHora()
    {
        var z = new Zone(2) { ClockFixed = 0 }; var a = Add(z, 1); var b = Add(z, 2); var id = Put(z, a, 100); z.ClockFixed = 3590; Do(z, b, "market", "bid", id, "100"); Assert.Equal(3590 + Data.Snipe, z.Docs.Market[0].End); Do(z, b, "market", "bid", id, "500"); Assert.Equal(100, z.Docs.Market[0].Bid); // já é o maior
        var id2 = Put(z, a, 100, 1, 700); Do(z, b, "market", "bid", id2, "5000"); Assert.Single(z.Docs.Market); Assert.Equal(100_000 - 100 - 700, b.C.Gold); Assert.Single(b.C.Bag);
    }
    [Fact] public void SemLanceVoltaEQuemEstaForaRecebePeloCorreio()
    {
        var z = new Zone(3) { ClockFixed = 0 }; var a = Add(z, 1); var b = Add(z, 2); var id = Put(z, a, 100); Put(z, a, 100); Do(z, b, "market", "bid", id, "100"); z.Leave(1); z.Leave(2); z.ClockFixed = 9999; Run(z, 1.5); Assert.Empty(z.Docs.Market); Assert.Equal(95, z.Docs.Mail[1].Gold); Assert.Single(z.Docs.Mail[1].Items); Assert.Single(z.Docs.Mail[2].Items);
        var j = z.Docs.ToJson(); Assert.Equal(j, System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(j)!.ToJson());
    }
    [Fact] public void ProfissaoSobeAssinaEAbreReceita()
    {
        var z = new Zone(4); var a = Add(z, 1); foreach (var m in new[] { "ferro", "madeira", "erva", "essencia", "pedra" }) a.C.Mats[m] = 900; a.C.Gold = 1_000_000; Do(z, a, "craft", "lamina_mestre"); Assert.Empty(a.C.Bag); // pede nível 4
        for (int i = 0; i < 30; i++) { Do(z, a, "craft", "arma_artesao"); a.C.Mats["ferro"] = a.C.Mats["madeira"] = 900; if (i < 29) a.C.Bag.Clear(); } Assert.Equal("Heroi1", a.C.Bag[^1].By); Assert.True(Data.JobLv(a.C.Jobs["ferreiro"]) >= 4); a.C.Bag.Clear(); Do(z, a, "craft", "lamina_mestre"); Assert.Equal("lamina_mestre", a.C.Bag.Single().Id);
        Assert.True(Data.Recipes.All(r => r.Item is null || Data.Items.ContainsKey(r.Item))); Assert.True(Data.Recipes.Where(r => r.Item is not null).All(r => r.Gold < Data.Items[r.Item!].Price || r.Need == 1));
        Do(z, a, "craft", "gema1"); Assert.Equal(1, a.C.Gems.Values.Sum()); Assert.Equal("Heroi1", Character.FromJson(a.C.ToJson(), "warrior").Bag[0].By);
    }
    [Fact] public void ElixirValeDezMinutosEFicaDeForaDaArena()
    {
        var z = new Zone(5); var a = Add(z, 1); a.C.Elix["elx_forca"] = 2; Do(z, a, "elixir", "elx_forca"); Assert.Equal(1, a.C.Elix["elx_forca"]); Assert.True(a.Buffs["elx_forca"] > z.Now + 590); Do(z, a, "elixir", "elx_forca"); Assert.Equal(1, a.C.Elix["elx_forca"]); // não gasta dois de uma vez
        Do(z, a, "crypt", "enter", "cripta"); Do(z, a, "crypt", "leave"); Assert.True(a.Buffs.ContainsKey("elx_forca"));
    }
    [Fact] public void SedeDoClaErgueComDoacoesDaBonusEPremio()
    {
        var z = new Zone(6); var a = Add(z, 1, 60, 500_000); var b = Add(z, 2); Do(z, a, "clan", "create", "ABC", "Os Tres", "#ff0000"); var c = z.ClanOf(1)!; Do(z, a, "clan", "invite", "2"); Do(z, b, "clan", "accept", c.Id.ToString()); Assert.Equal(2, c.Members.Count);
        Do(z, b, "hall", "enter"); Assert.Equal(0, b.Inst); b.C.Mats["ferro"] = 100; b.C.Mats["madeira"] = 200; Do(z, b, "hall", "give", "ferro", "60"); Do(z, b, "hall", "give", "madeira", "120"); Do(z, a, "hall", "give", "gold", "20000"); Assert.Equal(40, b.C.Mats["ferro"]); Do(z, b, "hall", "build"); Assert.Equal(0, c.HallLv); Do(z, a, "hall", "build"); Assert.Equal(1, c.HallLv); Assert.Equal(0, c.Fund);
        Do(z, a, "hall", "enter"); Do(z, b, "hall", "enter"); Assert.True(a.Inst != 0 && a.Inst == b.Inst); z.View(a); c.Hunt = 99; var g = b.C.Gold; Do(z, b, "hall", "prize"); Assert.True(b.C.Gold > g); g = b.C.Gold; Do(z, b, "hall", "prize"); Assert.Equal(g, b.C.Gold);
        Do(z, b, "clan", "leave"); Assert.Equal(0, b.Inst); Do(z, a, "home", "leave"); Assert.Equal(0, a.Inst); Do(z, b, "hall", "give", "gold", "5"); Assert.Equal(0, c.Fund);
    }
}
