using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV86Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int id = 1)
    {
        var z = new Zone(7); var c = new Character { Cls = cls, Level = lv }; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); return (z, p);
    }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();

    [Fact] public void SupremaAbreNoVinteENaoValeNaArena()
    {
        foreach (var id in Data.Supreme) { Assert.Equal(20, Data.OpenLv[id]); Assert.Equal(2, Data.Paths[id].Length); Assert.True(Data.Masters.ContainsKey(id)); }
        var (z, p) = Hero(19); z.Handle(p, new CastCmd("war_judgment", 0)); Assert.Equal("lv", (string)Ev(p, "no")[0][2]);
        var (y, q) = Hero(20); y.Handle(q, new CastCmd("war_judgment", 0)); Assert.True(q.Windows.Count == 1); y.Handle(q, new CastCmd("war_judgment", 0)); Assert.Equal("cd", (string)Ev(q, "no")[0][2]);
    }
    [Fact] public void NivelVaiAteTrinta()
    {
        var (z, p) = Hero(20); z.GiveXp(p, 2_000_000); Assert.Equal(30, p.C.Level); Assert.Equal(0, p.C.Xp);
    }
    [Fact] public void ViagemAoPantanoPedeNivelEDeixaEmLugarSeguro()
    {
        var (z, p) = Hero(19); Run(z, 5); z.Handle(p, new ActCmd("travel", ["pantano"])); Assert.True(Zone.Dist(p.X, p.Z, Data.BogX, Data.BogZ) > 100);
        var (y, q) = Hero(20); Run(y, 5); y.Handle(q, new ActCmd("travel", ["pantano"])); Assert.True(q.Safe && Data.InBog(q.X, q.Z)); Assert.Equal((Data.BogX, Data.BogZ), Zone.Revive(q));
        foreach (var c in Data.Camps.Where(c => c.X > 500 && c.Z > 600)) Assert.True(Zone.Dist(c.X, c.Z, Data.BogX, Data.BogZ) > c.R + Data.BogR + 20);
    }
    static void Clear(Zone z, Player p) { foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive && !m.Boss).ToArray()) Kill(z, p, m); }
    static void Kill(Zone z, Player p, Mob m) { m.Threat[p.Id] = m.MaxHp; m.Hp = 1; z.StrikeForTest(p, m, 50); }

    [Fact] public void HidraSoAbreOCoracaoComOsTresTocosQueimados()
    {
        var (z, p) = Hero(24); p.C.Bag.Clear(); z.Handle(p, new ActCmd("crypt", ["enter", "raiz"])); Assert.True(p.Inst != 0); var r = z.RunOf(p)!; Assert.Equal("raiz", r.Kind);
        Clear(z, p); Assert.Equal(1, r.Stage); Clear(z, p); Clear(z, p); Assert.Equal(2, r.Stage); var boss = r.Core!; var full = boss.Hp;
        z.StrikeForTest(p, boss, 5000); Assert.Equal(full, boss.Hp); // corpo fechado
        void Heads() { foreach (var h in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive && m.S.Id == "hydra_head").ToArray()) Kill(z, p, h); }
        Heads(); Assert.Equal(3, r.Plates.Count);
        p.InvulnT = 1e9; p.X = 0; p.Z = 0; (p.X, p.Z) = (Data.CryptX, Data.CryptZ + 40); Run(z, 24); Assert.True(z.Mobs.Count(m => m.Inst == p.Inst && m.Alive && m.S.Id == "hydra_head") == 3); Assert.True(r.Shield); // ninguém queimou: voltaram
        Heads(); foreach (var s in r.Plates.ToArray()) { (p.X, p.Z) = (s.X, s.Z); Run(z, 2.3); } Assert.True(!r.Shield && r.OpenT > 0);
        z.StrikeForTest(p, boss, 5000); Assert.True(boss.Hp < full); Run(z, 15); Assert.True(r.Shield); // fechou de novo
        r.Shield = false; r.OpenT = 5; Kill(z, p, boss); Assert.True(r.Done);
    }
    [Fact] public void ReiLevantaASombraDeCadaHeroiEAlternaAsMecanicas()
    {
        var (z, p) = Hero(27); z.Handle(p, new ActCmd("crypt", ["enter", "trono"])); var r = z.RunOf(p)!; var k = r.Core!; p.InvulnT = 1e9; (p.X, p.Z) = (k.X, k.Z - 8); k.Threat[p.Id] = 10;
        k.Hp = k.MaxHp * .5; z.StrikeForTest(p, k, 10); Assert.True(z.Mobs.Any(m => m.Title == "Sombra de Heroi1"));
        p.Ev.Clear(); var seen = new HashSet<string>(); for (int i = 0; i < 900 && seen.Count < 3; i++) { p.InvulnT = 1e9; (p.X, p.Z) = (k.X, k.Z - 8); k.Hp = k.MaxHp * .5; z.Tick(.1); foreach (var e in Ev(p, "mech")) if ((string)e[2] is "ondas" or "abrigo" or "fuga") seen.Add((string)e[2]); p.Ev.Clear(); } Assert.Equal(3, seen.Count);
        Kill(z, p, k); Assert.True(r.Done);
    }
    [Fact] public void EscolhaDoLivroEPessoalEMudaOPreco()
    {
        var i = Array.FindIndex(Data.Quests, q => q.Id == "nomes"); Assert.Equal(Data.Quests.Length - 1, i);
        var (z, p) = Hero(28); p.C.Gold = 1000; p.C.Quest = i; p.C.QuestN = 0; var q2 = new Player(2, 2, "Outro", new Character { Cls = "mage", Level = 28, Gold = 1000 }); z.Join(q2); z.Tick(.1); p.C.Gold = q2.C.Gold = 1000; p.C.HpPots = q2.C.HpPots = 0;
        z.Handle(p, new ActCmd("choose", ["nomes", "a"])); Assert.Equal("a", Data.FateOf(p.C)); Assert.Equal("", Data.FateOf(q2.C)); Assert.Equal(1, p.C.QuestN);
        z.Handle(p, new ActCmd("choose", ["nomes", "b"])); Assert.Equal("a", Data.FateOf(p.C)); // não volta atrás
        z.Handle(p, new BuyCmd("hp")); z.Handle(q2, new BuyCmd("hp")); Assert.True(p.C.Gold > q2.C.Gold); Assert.Equal("Voz dos Afogados", Zone.TitleOf(p.C));
    }
}
