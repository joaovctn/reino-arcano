using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV94Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int seed = 5) { var z = new Zone(seed); var p = new Player(1, 1, "Joao", new Character { Cls = cls, Level = lv, Gold = 1000 }); z.Join(p); return (z, p); }
    static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    static bool Fly(Zone z, Player p, double tx, double tz, double speed = 14, double max = 40) { for (double t = 0; t < max; t += .1) { var d = Zone.Dist(p.X, p.Z, tx, tz); if (d < 1) return true; var s = Math.Min(d, speed * .1); z.Handle(p, new MoveCmd(p.X + (tx - p.X) / d * s, p.Z + (tz - p.Z) / d * s, 0)); z.Tick(.1); p.Hp = Math.Max(p.Hp, 1); } return false; }
    [Fact] public void DaParaVoarAteAIlhotaMasNaoParaSempre()
    {
        var (z, p) = Hero(60); foreach (var m in z.Mobs) { m.Hp = 0; m.RespawnT = 1e9; } var (ix, iz, r, _) = Data.Isles[5]; p.X = 1636; p.Z = -1533; z.Tick(.1); Assert.True(Data.OnSky(p.X, p.Z)); Assert.True(Fly(z, p, 1660, -1560)); Assert.True(Data.OnSky(p.X, p.Z)); z.Tick(.1); Assert.True(p.SoarAt == 0);
        // parado no vazio: cai, perde vida e volta para a beirada
        p.X = 1660 - 14; p.Z = -1560; z.Tick(.1); z.Tick(.1); var hp = p.Hp = p.C.MaxHp; z.Handle(p, new MoveCmd(1660 - 24, -1560, 0)); Assert.True(p.SoarAt > 0); z.Handle(p, new CastCmd("basic_sword", 0)); Assert.Empty(p.Windows); for (int i = 0; i < 180; i++) z.Tick(.1);
        Assert.True(p.SoarAt == 0 && Data.OnSky(p.X, p.Z), $"{p.X:0} {p.Z:0}"); Assert.True(p.Hp < hp && p.Hp > 0); Assert.Equal(1, Ev(p, "fell").Count);
        // longe demais de qualquer ilha não passa
        p.X = 1290; p.Z = -1290 + 20; z.Tick(.1); Assert.False(Fly(z, p, 1290, -1000)); Assert.True(p.Z < -1150);
    }
    [Fact] public void EstatuasSoAbremNaRespostaCertaEPagamUmaVez()
    {
        var (z, p) = Hero(20); var q = Data.Puzzles[0]; p.X = q.X; p.Z = q.Z; double hp = p.C.MaxHp; void Act(string w, string a = "") { z.Tick(.2); z.Handle(p, new ActCmd("puzzle", [w, q.Id, a])); }
        Act("look"); Assert.False(p.Puz!.State.SequenceEqual(q.Answer)); for (int i = 0; i < 4; i++) for (int g = 0; g < 4 && p.Puz is not null && p.Puz.State[i] != q.Answer[i]; g++) Act("turn", $"{i}");
        Assert.Equal(1, p.C.Deeds["puz_estatuas"]); Assert.True(p.C.MaxHp > hp * 1.02); var gold = p.C.Gold; Act("look"); for (int i = 0; i < 4; i++) for (int g = 0; g < 4 && p.Puz is not null && p.Puz.State[i] != q.Answer[i]; g++) Act("turn", $"{i}"); Assert.Equal(gold, p.C.Gold);
        var (y, n) = Hero(3); n.X = q.X; n.Z = q.Z; y.Handle(n, new ActCmd("puzzle", ["look", q.Id, ""])); Assert.True(n.Puz is null); n.C.Level = 20; n.X = 0; n.Z = 0; y.Tick(1); y.Handle(n, new ActCmd("puzzle", ["look", q.Id, ""])); Assert.True(n.Puz is null); // novato e de longe: nada
    }
    [Fact] public void CoroRepeteASequenciaELajesPedemOsPes()
    {
        var (z, p) = Hero(30); var c = Data.Puzzles[1]; p.X = c.X; p.Z = c.Z; void Act(string w, string id, string a = "") { z.Tick(.2); z.Handle(p, new ActCmd("puzzle", [w, id, a])); }
        Act("song", c.Id); var song = (int[])Ev(p, "puz").Last()[3]; Assert.Equal(6, song.Length); Act("touch", c.Id, $"{song[0]}"); Act("touch", c.Id, $"{(song[1] + 1) % 5}"); Assert.Equal(0, p.Puz!.Step); foreach (var k in song) Act("touch", c.Id, $"{k}"); Assert.Equal(1, p.C.Deeds["puz_coro"]);
        var l = Data.Puzzles[2]; p.X = l.X; p.Z = l.Z + 9; Act("look", l.Id); Act("step", l.Id, $"{l.Answer[^1]}"); Assert.Equal(0, p.Puz!.Step); // longe da pedra não vale
        foreach (var k in l.Answer) { (p.X, p.Z) = Data.Slab(l, k); Act("step", l.Id, $"{k}"); } Assert.Equal(1, p.C.Deeds["puz_lajes"]);
        var a = l.Answer; for (int i = 1; i < a.Length; i++) { int dx = Math.Abs(a[i] % Data.SlabW - a[i - 1] % Data.SlabW), dz = Math.Abs(a[i] / Data.SlabW - a[i - 1] / Data.SlabW); Assert.True(dx <= 1 && dz <= 1 && dx + dz > 0, $"{i}"); } Assert.True(a[0] < Data.SlabW && a[^1] / Data.SlabW == 6); var g = Data.SlabSigns(l); Assert.Equal(a.Length, g.Count(ch => ch is 'p' or 'l'));
    }
    [Fact] public void CidadeCresceComOsChefesEBarateia()
    {
        var (z, p) = Hero(60); var price = Buy(z, p); foreach (var (k, i) in Data.Trophies.Select((t, i) => (t, i))) z.Docs.Fallen[k] = i < 5 ? 1 : 0; Assert.Equal(1, z.CityStageNow); z.Docs.Fallen["krag"] = 400; Assert.Equal(5, z.CityStageNow); Assert.True(Buy(z, p) < price);
        z.Docs.Fallen.Clear(); var m = z.Mobs.First(o => o.Camp.Id == "krag"); p.X = m.X; p.Z = m.Z + 3; m.Hp = 1; m.StunT = 9; p.InvulnT = 9; z.Handle(p, new CastCmd("heavy_cleave", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.False(m.Alive); Assert.Equal(1, z.Docs.Fallen["krag"]); Assert.True(Ev(p, "realm").Count >= 2);
        static long Buy(Zone z, Player p) { p.X = 0; p.Z = 10; p.C.HpPots = 0; var g = p.C.Gold = 100000; z.Handle(p, new BuyCmd("hp")); return g - p.C.Gold; }
    }
}
