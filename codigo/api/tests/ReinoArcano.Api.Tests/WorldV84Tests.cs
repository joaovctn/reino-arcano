using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v84: reações entre elementos, clima, bestiário e boneco de treino
public class WorldV84Tests
{
    private static (Zone Z, Player P) Hero(string cls, int lv = 20) { var z = new Zone(7) { SkyFixed = "clear" }; var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(1, 1, "H", c); z.Join(p); return (z, p); }
    private static Mob Foe(Zone z, Player p, string sp = "orc") { var m = z.Mobs.First(q => q.S.Id == sp); m.MaxHp = m.Hp = 1e7; p.X = m.X + 3; p.Z = m.Z; p.InvulnT = 99; return m; }
    private static List<object[]> Use(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Mp = 100; p.Ev.Clear(); z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); return p.Ev.Where(e => (string)e[0] == "react").ToList(); }

    [Fact]
    public void Dois_elementos_no_mesmo_monstro_reagem_uma_vez_e_descansam()
    {
        var (z, p) = Hero("mage"); var m = Foe(z, p); Assert.Empty(Use(z, p, m, "meteor")); var r = Use(z, p, m, "tornado"); Assert.Equal("furacao", (string)r.Single()[2]); Assert.True(m.Fx.ContainsKey("burn")); Assert.Equal(1, p.C.Reacts["furacao"]);
        Use(z, p, m, "wave"); Assert.Empty(Use(z, p, m, "roots")); // ainda descansando
        for (int i = 0; i < 80; i++) z.Tick(.1); p.X = m.X + 3; p.Z = m.Z; m.State = 2; Use(z, p, m, "wave"); Assert.Equal("florescer", (string)Use(z, p, m, "roots").Single()[2]);
    }
    [Fact]
    public void Chuva_molha_e_fortalece_o_raio()
    {
        Assert.True(Data.SkyMul("rain", "raio") > 1); Assert.True(Data.SkyMul("rain", "fogo") < 1); var (z, p) = Hero("mage"); z.SkyFixed = "rain"; var m = Foe(z, p); Assert.Equal("eletrocutado", (string)Use(z, p, m, "storm").Single()[2]);
        Assert.Equal("none", z.SkyOver(0, 0, 3)); Assert.Equal("snow", z.SkyOver(-540, -640, 0));
    }
    [Fact]
    public void Clima_muda_sozinho_e_todo_tempo_aparece()
    {
        var all = Enumerable.Range(0, 400).Select(i => Data.SkyAt(i * Data.SkyMin)).GroupBy(x => x).ToDictionary(g => g.Key, g => g.Count()); Assert.Equal(5, all.Count); Assert.True(all["clear"] > all["storm"]);
        Assert.Equal(Data.SkyAt(90), Data.SkyAt(98));
    }
    [Fact]
    public void Boneco_mede_o_dano_e_nao_treina_nem_paga()
    {
        var (z, p) = Hero("warrior"); var m = z.Mobs.First(q => q.S.Id == Data.Dummy); p.X = m.X + 2; p.Z = m.Z; for (int k = 0; k < 20; k++) z.Tick(.1); var gold = p.C.Gold; for (int i = 0; i < 5; i++) { p.Ready.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id])); for (int k = 0; k < 6; k++) z.Tick(.1); }
        Assert.False(p.C.Uses.ContainsKey("heavy_cleave")); Assert.Equal(gold, p.C.Gold); Assert.True(m.Alive); var t = p.Ev.Last(e => (string)e[0] == "train"); Assert.Equal(0, (int)t[1]); Assert.True((double)t[4] > 0);
        for (int k = 0; k < 60; k++) z.Tick(.1); Assert.Contains(p.Ev, e => (string)e[0] == "train" && (int)e[1] == 1); Assert.Null(p.Train);
        foreach (var d in z.Mobs.Where(q => q.S.Id == Data.Dummy)) Assert.False(Walls.Blocked(d.HomeX, d.HomeZ), $"boneco dentro da parede {d.HomeX},{d.HomeZ}");
    }
    [Fact]
    public void Bestiario_conta_abates_e_da_bonus_por_especie()
    {
        Assert.Equal(1, Data.BeastMul(19)); Assert.True(Data.BeastMul(20) > 1 && Data.BeastMul(800) <= 1.10001); var (z, p) = Hero("warrior"); p.C.Beast["wolf"] = 19; var m = Foe(z, p, "wolf"); m.MaxHp = 50; m.Hp = 40; p.Ev.Clear(); z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id]));
        Assert.Equal(20, p.C.Beast["wolf"]); Assert.Contains(p.Ev, e => (string)e[0] == "beast" && (int)e[2] == 1); Assert.Equal(20, Character.FromJson(p.C.ToJson(), "warrior").Beast["wolf"]);
    }
}
