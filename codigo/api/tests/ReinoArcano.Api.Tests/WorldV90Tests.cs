using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV90Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int seed = 5) { var z = new Zone(seed); var p = new Player(1, 1, "H", new Character { Cls = cls, Level = lv, Gold = 100000 }); z.Join(p); return (z, p); }
    static void Act(Zone z, Player p, params string[] a) => z.Handle(p, new ActCmd("talent", a));
    static double Shoot(string cls, string skill, int lv, Action<Character> set, Action<Player, Mob>? mob = null, double dist = 4)
    {
        double t = 0; for (int k = 0; k < 60; k++) { var (z, p) = Hero(lv, cls, k + 1); set(p.C); var m = z.Mobs.First(o => o.S.Id == "wolf"); p.X = 98; p.Z = 24; m.X = m.HomeX = 98; m.Z = m.HomeZ = 24 - dist; m.Hp = m.MaxHp = 1e7; m.StunT = 99; mob?.Invoke(p, m); var h = m.Hp; p.Mp = 100; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); t += h - m.Hp; } return t;
    }
    [Fact] public void PontosVemDoNivelEORamoSeAbreAosPoucos()
    {
        var (z, p) = Hero(30); Act(z, p, "add", "lamina"); Assert.Equal(0, p.C.Tal.Count); // nível 30 ainda não dá ponto
        (z, p) = Hero(60); Act(z, p, "add", "executor"); Assert.Equal(0, p.C.Tal.Count); for (int i = 0; i < 14; i++) Act(z, p, "add", "lamina"); Assert.Equal(10, p.C.Tal["lamina"]);
        for (int i = 0; i < 10; i++) Act(z, p, "add", "algoz"); for (int i = 0; i < 5; i++) Act(z, p, "add", "precisao"); Act(z, p, "add", "executor"); Assert.Equal(1, p.C.Tal["executor"]); for (int i = 0; i < 40; i++) Act(z, p, "add", "carne"); Assert.Equal(30, Data.TalentSpent(p.C));
        p.X = 0; p.Z = 10; var g = p.C.Gold; Act(z, p, "reset"); Assert.Equal(0, p.C.Tal.Count); Assert.Equal(g - Data.TalentReset, p.C.Gold);
    }
    [Fact] public void EspecializacaoSoNoQuarentaEDaPropriaClasse()
    {
        var (z, p) = Hero(39); p.X = 0; p.Z = 10; Act(z, p, "spec", "guardiao"); Assert.Equal("", p.C.Spec); p.C.Level = 40; Act(z, p, "spec", "lich"); Assert.Equal("", p.C.Spec); Act(z, p, "spec", "guardiao"); Assert.Equal("guardiao", p.C.Spec); var g = p.C.Gold; Act(z, p, "spec", "berserker"); Assert.Equal("berserker", p.C.Spec); Assert.Equal(g - Data.SpecSwap, p.C.Gold);
        Assert.Equal("", Character.FromJson("{\"Level\":20,\"Spec\":\"guardiao\",\"Tal\":{\"lamina\":9}}", "warrior").Spec); Assert.Equal(0, Character.FromJson("{\"Level\":32,\"Tal\":{\"lamina\":9}}", "warrior").Tal.Count);
    }
    [Fact] public void EspecializacoesMudamOGolpe()
    {
        double Base(string c, string s, double d = 4, Action<Player, Mob>? m = null) => Shoot(c, s, 50, _ => { }, m, d); double With(string sp, string c, string s, double d = 4, Action<Player, Mob>? m = null) => Shoot(c, s, 50, x => x.Spec = sp, m, d);
        Assert.True(With("atirador", "archer", "basic_arrow", 20) > Base("archer", "basic_arrow", 20) * 1.2); Assert.True(With("sombra", "archer", "basic_arrow", 5) > Base("archer", "basic_arrow", 5) * 1.12);
        Assert.True(With("berserker", "warrior", "basic_sword", 3, (p, _) => p.Hp = p.C.MaxHp * .2) > Base("warrior", "basic_sword", 3) * 1.2); Assert.True(With("piromante", "mage", "meteor", 10) > Base("mage", "meteor", 10) * 1.1);
        Assert.True(Shoot("warrior", "basic_sword", 50, c => c.Tal["lamina"] = 10) > Base("warrior", "basic_sword") * 1.02);
    }
    [Fact] public void TeimosoSegura() { var (z, p) = Hero(80); p.C.Tal["teimoso"] = 1; p.X = 98; p.Z = 24; p.InvulnT = 0; var m = z.Mobs.First(o => o.S.Id == "orc"); m.X = m.HomeX = 98; m.Z = m.HomeZ = 23; m.Dmg = 1e6; m.Threat[1] = 9; for (int i = 0; i < 400 && p.Hp >= p.C.MaxHp; i++) z.Tick(.05); Assert.True(!p.Dead && p.Hp > 0 && p.Hp < p.C.MaxHp * .3); }
}
