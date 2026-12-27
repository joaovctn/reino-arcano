using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v101: volta da queda de internet, magia segurada, conjuntos salvos e ver o herói do outro.
public class WorldV101Tests
{
    static Player Add(Zone z, int id, int lv = 40, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 1_000_000 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    [Fact] public void QuemCaiuNaMasmorraVoltaNoMesmoLugarENaoApanha()
    {
        var z = new Zone(1); var a = Add(z, 1); Do(z, a, "crypt", "enter", "cripta"); var inst = a.Inst; Assert.True(inst != 0); a.Z += 12; var hp = a.Hp; var at = a.Z; z.Vanish(a); Run(z, 20); Assert.False(z.AwayOver(a)); Assert.Equal(hp, a.Hp); Assert.Empty(a.Ev);
        z.Back(a); Assert.Equal(inst, a.Inst); Assert.Equal(at, a.Z); Assert.True(a.MeChanged); Assert.Empty(a.KnownM);
    }
    [Fact] public void QuemNaoVoltaSaiDepoisDoPrazo() { var z = new Zone(2); var a = Add(z, 1); z.Vanish(a); Run(z, Zone.AwayMax + 1); Assert.True(z.AwayOver(a)); }
    [Fact] public void SegurarAumentaOGolpeEOServidorContaOTempo()
    {
        double Blow(double hold, string ask = "seismic_slam") { var z = new Zone(3); var a = Add(z, 1); a.X = 60; a.Z = 60; Run(z, 1); if (hold >= 0) Do(z, a, "hold", ask); if (hold > 0) Run(z, hold); z.Handle(a, new CastCmd("seismic_slam", 0)); return a.Windows.Last().S.Mult; }
        var normal = Blow(-1); Assert.Equal(normal, Blow(0)); Assert.Equal(normal * 1.4, Blow(.6), 6); Assert.Equal(normal * 1.9, Blow(1.4), 6); Assert.Equal(normal, Blow(1.4, "heavy_cleave")); // segurou outra técnica: não vale
        Assert.DoesNotContain("basic_sword", Data.Holds); Assert.DoesNotContain("war_judgment", Data.Holds);
    }
    [Fact] public void ConjuntoSalvoTrocaTudoSemCriarNadaENemNoMeioDaLuta()
    {
        var z = new Zone(4); var a = Add(z, 1, 60); a.C.Bag.Add(new BagItem { Uid = "u1", Id = "arma_ferro" }); a.C.Bag.Add(new BagItem { Uid = "u2", Id = "arma_gelo" });
        z.Handle(a, new EquipCmd("u1")); a.C.Tal["lamina"] = 2; Do(z, a, "kit", "save", "0", "Chefe"); z.Handle(a, new EquipCmd("u2")); a.C.Tal.Clear(); a.C.Tal["pele"] = 1; Do(z, a, "kit", "save", "1", "X1"); Assert.Equal(2, a.C.Kits.Count);
        a.FoughtT = z.Now; Do(z, a, "kit", "use", "0"); Assert.Equal("u2", a.C.Eq["Weapon"].Uid); a.FoughtT = -99; Do(z, a, "kit", "use", "0"); Assert.Equal("u1", a.C.Eq["Weapon"].Uid); Assert.Equal(2, a.C.Tal["lamina"]); Assert.False(a.C.Tal.ContainsKey("pele"));
        Assert.Equal(2, a.C.Bag.Concat(a.C.Eq.Values).Select(b => b.Uid).Distinct().Count(u => u is "u1" or "u2")); a.C.Bag.Clear(); Do(z, a, "kit", "use", "1"); Assert.Equal("u1", a.C.Eq["Weapon"].Uid); // vendeu a peça: fica com a de agora
        var back = Character.FromJson(a.C.ToJson(), "warrior"); Assert.Equal("Chefe", back.Kits[0].Name);
    }
    [Fact] public void VerOHeroiDoOutroNaoMostraOuroNemMochila() { var z = new Zone(5); var a = Add(z, 1); var b = Add(z, 2); b.C.Bag.Add(new BagItem { Uid = "x", Id = "arma_ferro" }); a.Ev.Clear(); Do(z, a, "inspect", "2"); var ev = a.Ev.Single(e => (string)e[0] == "insp"); var j = System.Text.Json.JsonSerializer.Serialize(ev[1]); Assert.Contains("Heroi2", j); Assert.False(j.Contains("gold")); Assert.False(j.Contains("bag")); }
}
