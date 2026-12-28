using ReinoArcano.Api.World;
using Xunit;
namespace ReinoArcano.Api.Tests;

// v112: herói mais devagar, estábulo e missões das montarias raras.
public class WorldV112Tests
{
    static Player Add(Zone z, int id, int lv = 30) { var p = new Player(id, id, "Heroi" + id, new Character { Cls = "warrior", Level = lv, Gold = 100_000, RideV = 1 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    static bool Told(Player p, string kind, string what) => p.Ev.Any(e => (string)e[0]! == kind && Equals(e[1], what));

    [Fact] public void SoAsIniciaisSeCompram()
    {
        var z = new Zone(1); var p = Add(z, 1, 70); foreach (var m in Data.Mounts) Do(z, p, "stable", "buy", m.Id);
        Assert.Equal("warhorse,palfrey,dark_steed,bear", string.Join(",", p.C.Mounts)); Assert.Equal(100_000L - 250 - 1500 - 4500 - 8000, p.C.Gold);
        foreach (var m in Data.Mounts) Assert.True(m.Price > 0 != Data.RideQuests.ContainsKey(m.Id), m.Id); Do(z, p, "stable", "use", "dragon"); Assert.Equal("bear", p.C.Mount);
        var far = Add(z, 2, 70); far.X = 200; Do(z, far, "stable", "buy", "warhorse"); Do(z, far, "stable", "quest", "dragon"); Assert.Empty(far.C.Mounts); Assert.Empty(far.C.Rides);
    }
    [Fact] public void MissaoAndaNaOrdemETodasContamJuntas()
    {
        var z = new Zone(2); var p = Add(z, 1, 24); Do(z, p, "stable", "quest", "dragon"); Assert.Empty(p.C.Rides); Do(z, p, "stable", "quest", "fenrir"); Do(z, p, "stable", "quest", "nightmare");
        z.RideForTest(p, "hunt", 5); Assert.Equal(0, p.C.Rides["fenrir"][0]); Assert.Equal(0, p.C.Rides["fenrir"][1]); z.RideForTest(p, "gargoyle", 29); Assert.Equal(29, p.C.Rides["fenrir"][1]); z.RideForTest(p, "gargoyle", 5); Assert.Equal(1, p.C.Rides["fenrir"][0]); Assert.Equal(0, p.C.Rides["fenrir"][1]);
        z.RideForTest(p, "boss:glacius", 2); z.RideForTest(p, "cursed_knight", 40); z.RideForTest(p, "boss:malakor", 2); z.RideForTest(p, "hunt", 3); Assert.Equal(3, p.C.Rides["fenrir"][1]); Assert.Equal(3, p.C.Rides["nightmare"][0]);
        var c = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal(3, c.Rides["fenrir"][1]); Assert.Equal(3, c.Rides["nightmare"][0]); // salva e volta
    }
    [Fact] public void OAbismoContaOAndarJaVencido()
    {
        var z = new Zone(3); var p = Add(z, 1, 40); p.C.Abyss = 11; p.C.Rides["stag"] = [3, 0]; Run(z, 1); Assert.Equal(11, p.C.Rides["stag"][1]); p.C.Abyss = 16; Run(z, 1); Assert.Equal(4, p.C.Rides["stag"][0]);
    }
    [Fact] public void FeraSoApareceParaQuemChegouNaUltimaEtapaEVirarMontaria()
    {
        var z = new Zone(4); var q = Data.RideQuests["fenrir"]; var p = Add(z, 1, 26); p.X = q.X + 5; p.Z = q.Z; p.C.Rides["fenrir"] = [2, 0]; Run(z, 1); Assert.Null(z.BeastForTest("fenrir"));
        p.C.Rides["fenrir"] = [3, 0]; p.InvulnT = 999; Run(z, 1); var b = z.BeastForTest("fenrir"); Assert.NotNull(b); Assert.True(b!.Boss); Assert.True(b.MaxHp > 40_000, $"vida {b.MaxHp}"); Assert.True(Told(p, "tame", "wake"));
        b.Threat[p.Id] = b.MaxHp; b.Hp = 1; p.HurtT = 0; p.Mp = 100; for (int i = 0; i < 60 && b.Alive; i++) { p.X = b.X + 1.5; p.Z = b.Z; p.LX = p.X; p.LZ = p.Z; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([b.Id])); z.Tick(.1); }
        Assert.False(b.Alive); Assert.True(p.C.Mounts.Contains("fenrir")); Assert.False(p.C.Rides.ContainsKey("fenrir")); Assert.Equal("fenrir", p.C.Mount); Run(z, 2); Assert.Null(z.BeastForTest("fenrir"));
    }
    [Fact] public void FeraSemLutaVaiEmbora()
    {
        var z = new Zone(5); var q = Data.RideQuests["nightmare"]; var p = Add(z, 1, 26); p.X = q.X; p.Z = q.Z; p.C.Rides["nightmare"] = [3, 0]; Run(z, 1); var b = z.BeastForTest("nightmare")!; p.X = 0; p.Z = 14; p.LX = 0; p.LZ = 14; b.Threat.Clear(); Run(z, Zone.BeastGone + 25); Assert.Null(z.BeastForTest("nightmare")); Assert.DoesNotContain(b, z.Mobs);
    }
    [Fact] public void LugaresDaDomaSaoAbertosETemCaminho()
    {
        foreach (var q in Data.RideQuests.Values) { for (double a = 0; a < 6.28; a += .5) for (double r = 0; r <= 9; r += 3) Assert.False(Walls.Blocked(q.X + Math.Cos(a) * r, q.Z + Math.Sin(a) * r), $"{q.Id} {r}"); Assert.True(q.X * q.X + q.Z * q.Z > 150 * 150 && Math.Abs(q.X) < Data.Edge && Math.Abs(q.Z) < Data.Edge); }
        foreach (var q in Data.RideQuests.Values) foreach (var s in q.Steps) Assert.True(s.Goal is "hunt" or "abyss" || s.Goal == "boss:" + q.Camp || s.Goal.StartsWith("mat:") && Data.Mats.ContainsKey(s.Goal[4..]) || s.Goal.StartsWith("boss:") && Data.Camps.Any(c => c.Id == s.Goal[5..]) || Data.Mobs.Any(m => m.Id == s.Goal), q.Id + " " + s.Goal);
    }
    [Fact] public void QuemJaTinhaCavaloOuFenrirNaoPerde()
    {
        var c = Character.FromJson("{\"Level\":27,\"Hunts\":9}", "warrior"); Assert.Equal("warhorse,fenrir", string.Join(",", c.Mounts)); c = Character.FromJson("{\"Level\":2}", "warrior"); Assert.Empty(c.Mounts); c.Level = 9; c = Character.FromJson(c.ToJson(), "warrior"); Assert.Empty(c.Mounts); // subir de nível depois não dá cavalo de graça
    }
    [Fact] public void VelocidadeAPeTemLimiteNovoEAMontariaCorreMais()
    {
        double Go(bool ride, string id, double want) { var z = new Zone(6); var p = Add(z, 1, 30); p.X = p.LX = 60; p.Z = p.LZ = 100; p.HurtT = 99; if (ride) { p.C.Mounts.Add(id); p.C.Mount = id; Do(z, p, "mount", "1"); Assert.True(p.Mounted); } double x = 60; for (int i = 0; i < 80; i++) { x = p.X + want * .1; z.Handle(p, new MoveCmd(x, 100, 0)); z.Tick(.1); } return p.X - 60; }
        var foot = Go(false, "", 8.6); Assert.True(foot > 60, $"a pé {foot}"); // 8 s correndo
        var horse = Go(true, "warhorse", 14.6); Assert.True(horse > foot * 1.5, $"cavalo {horse}");
    }
    [Fact] public void UrsoAguentaMaisPancada() => Assert.True(Data.Mounts.First(m => m.Id == "bear").Grip > 2 * Data.Mounts.First(m => m.Id == "warhorse").Grip);
}
