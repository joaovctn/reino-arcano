using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV96Tests
{
    static Player Add(Zone z, int id, int lv = 30, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 1_000_000 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s, Action? each = null) { for (double t = 0; t < s; t += .1) { each?.Invoke(); z.Tick(.1); } }
    static List<object[]> Ev(Player p, string k, string? sub = null) => p.Ev.Where(e => (string)e[0] == k && (sub is null || (string)e[1] == sub)).ToList();
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    [Fact] public void SozinhoNaFilaOValeChamaMercenarios()
    {
        var z = new Zone(5); var p = Add(z, 1); Do(z, p, "vale", "queue"); Run(z, 5); Assert.Equal(0, p.Inst); Run(z, 17); Assert.True(p.Inst != 0); Assert.Equal(8, z.Players.Count); Assert.Equal(7, z.Players.Values.Count(o => o.Brain is not null));
        var before = p.C.Gold; Run(z, 440, () => { p.Ev.RemoveAll(e => (string)e[0] != "vale"); p.InvulnT = 1; }); var end = Assert.Single(Ev(p, "vale", "end")); var a = Convert.ToDouble(end[3]); var b = Convert.ToDouble(end[4]); Assert.True(Math.Max(a, b) >= 300 || Math.Min(a, b) > 0, $"{a} x {b}");
        Assert.True(p.C.Gold > before); Assert.Equal(0, p.Inst); Assert.Single(z.Players); Assert.False(z.Mobs.Any(m => m.Body is not null)); Assert.False(z.Docs.Ranks.Any(r => r.Acc < 0));
    }
    [Fact] public void GrupoFicaNoMesmoTimeERivalDoOutroLado()
    {
        var z = new Zone(6); var a = Add(z, 1); var b = Add(z, 2, 30, "mage"); var c = Add(z, 3); Do(z, a, "party", "invite", "2"); Do(z, b, "party", "accept", "1"); Do(z, b, "vale", "queue"); Assert.False(z.Players.Values.Any(o => o.Inst != 0)); Do(z, a, "vale", "queue"); Do(z, c, "vale", "queue"); Run(z, 21);
        Assert.True(a.Inst != 0 && a.Inst == b.Inst && a.Inst == c.Inst); Assert.Equal(Math.Sign(a.Z - (Data.CryptZ + 50)), Math.Sign(b.Z - (Data.CryptZ + 50))); Assert.NotEqual(Math.Sign(a.Z - (Data.CryptZ + 50)), Math.Sign(c.Z - (Data.CryptZ + 50)));
        z.Leave(1); z.Leave(2); z.Leave(3); Assert.Empty(z.Players); Run(z, 1); Assert.False(z.Mobs.Any(m => m.Body is not null)); // sem gente, o Vale fecha e os mercenários somem
    }
    [Fact] public void FogueiraAcendeComMaisGenteEPagaPontos()
    {
        var z = new Zone(7); var a = Add(z, 1); var m = z.StartVale([a], []); foreach (var o in m.Teams[0].Concat(m.Teams[1])) if (o != a) o.StunT = 1e9; void Freeze() { foreach (var o in m.Teams[0].Concat(m.Teams[1])) if (o != a) { o.StunT = 99; } a.X = m.Flames[1].X; a.Z = m.Flames[1].Z; }
        Run(z, 6.3, Freeze); Assert.Equal(-1, m.Flames[1].Own); Run(z, 5, Freeze); Assert.Equal(0, m.Flames[1].Own); var s = m.Score[0]; Run(z, 10, Freeze); Assert.InRange(m.Score[0] - s, 9, 11); Assert.Equal(0, m.Score[1]);
        a.X = m.Flames[1].X + 20; m.Teams[1][0].X = m.Flames[1].X; m.Teams[1][0].Z = m.Flames[1].Z; Run(z, 5.5, () => { foreach (var o in m.Teams[0].Concat(m.Teams[1])) if (o != a) o.StunT = 99; }); Assert.Equal(-1, m.Flames[1].Own); // o rival apaga antes de acender
    }
    [Fact] public void QuemCaiVoltaEDaPontosAoRival()
    {
        var z = new Zone(8); var a = Add(z, 1); var m = z.StartVale([a], []); void Freeze() { foreach (var o in m.Teams[0].Concat(m.Teams[1])) if (o != a) o.StunT = 99; } Run(z, 6.3, Freeze); a.Hp = 0; a.Dead = true; Run(z, .3, Freeze); Assert.Equal(3, m.Score[1]); Run(z, 5, Freeze); Assert.True(a.Dead); Run(z, 4, Freeze); Assert.False(a.Dead); Assert.Equal(a.C.MaxHp, a.Hp); Assert.Equal(3, m.Score[1]);
    }
    [Fact] public void MercenariosDosDoisLadosTemChance() { int w = 0, n = 24; double secs = 0; for (int i = 1; i <= n; i++) { var z = new Zone(i); z.Mobs.Clear(); var m = z.StartVale([], []); while (m.State < 2) { z.Tick(.1); secs += .1; } if (m.Score[0] >= m.Score[1]) w++; Assert.True(m.Kills.Values.Sum() > 3); } Console.WriteLine($"VALE {w}/{n} {secs/n:F0}s"); Assert.InRange(w / (double)n, .2, .8); Assert.InRange(secs / n, 90, 400); }
    [Fact] public void CasaSeCompraCresceEGuardaTrofeus()
    {
        var z = new Zone(9); var p = Add(z, 1, 9); Do(z, p, "home", "buy"); Assert.Empty(z.Docs.Homes); p.C.Level = 40; p.C.Deeds["krag"] = 2; p.C.Deeds["run_carcaca"] = 1; var g = p.C.Gold; Do(z, p, "home", "buy"); Assert.Equal(g - 5000, p.C.Gold); Assert.Equal("krag,ysgarth", string.Join(",", z.Docs.Homes[1].Trophies));
        Do(z, p, "home", "buy"); Do(z, p, "home", "buy"); Do(z, p, "home", "buy"); Assert.Equal(2, z.Docs.Homes[1].Tier); Assert.Equal(g - 185000, p.C.Gold); Do(z, p, "home", "enter", "0"); Assert.True(p.Inst != 0); z.Handle(p, new MoveCmd(p.X + 40, p.Z, 0)); Assert.True(Math.Abs(p.X - (Data.CryptX - 14)) < 12); Do(z, p, "bank", "open"); Assert.NotEmpty(Ev(p, "bank"));
        Do(z, p, "home", "theme", "3"); Assert.Equal(3, z.Docs.Homes[1].Theme); Do(z, p, "home", "leave"); Assert.Equal(0, p.Inst); Do(z, p, "home", "theme", "99"); Assert.Equal(3, z.Docs.Homes[1].Theme);
    }
    [Fact] public void VisitaSoDeAmigoEFuncionaComODonoFora()
    {
        var z = new Zone(10); var a = Add(z, 1, 40); var b = Add(z, 2, 40); Do(z, a, "home", "buy"); Do(z, b, "home", "enter", "1"); Assert.Equal(0, b.Inst); Do(z, a, "friend", "ask", "2"); Do(z, b, "friend", "accept", "1"); Do(z, a, "home", "enter", "0"); Do(z, b, "home", "enter", "1"); Assert.True(a.Inst != 0 && a.Inst == b.Inst);
        Do(z, b, "home", "like"); Do(z, b, "home", "like"); Assert.Single(z.Docs.Homes[1].Likes); Do(z, b, "home", "buy"); Assert.True(!z.Docs.Homes.ContainsKey(2)); Do(z, b, "home", "leave"); z.Leave(1); Do(z, b, "home", "enter", "1"); Assert.True(b.Inst != 0); Assert.Equal(2, z.Docs.Homes[1].Visits);
        var docs = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal(2, docs.Homes[1].Visits); Assert.True(docs.Homes[1].Likes.Contains(2));
    }
    [Fact] public void MestreGanhaQuandoOAprendizSobePerto()
    {
        var z = new Zone(11); var m = Add(z, 1, 60); var p = Add(z, 2, 8, "mage"); Do(z, p, "bond", "ask", "1"); Assert.Empty(Ev(m, "invite")); Do(z, m, "bond", "ask", "2"); Do(z, p, "bond", "accept", "1"); Assert.Equal(1, z.Docs.Bonds[2].Master); var x0 = p.C.Xp; z.GiveXp(p, 100); Assert.Equal(x0 + 100, p.C.Xp); // longe do grupo não vale
        Do(z, m, "party", "invite", "2"); Do(z, p, "party", "accept", "1"); x0 = p.C.Xp; z.GiveXp(p, 100); Assert.Equal(x0 + 130, p.C.Xp); var g = m.C.Gold; z.GiveXp(p, Data.XpNeed(8)); Assert.True(p.C.Level >= 9 && m.C.Gold > g && z.Docs.Bonds[2].Levels >= 1);
        p.C.Level = 29; p.C.Xp = 0; z.GiveXp(p, Data.XpNeed(29)); Assert.Equal(30, p.C.Level); Assert.Empty(z.Docs.Bonds); Assert.Equal(1, m.C.Deeds["formou"]); Assert.Contains(p.C.Bag, b => b.Id == Data.GradGift); Assert.False(Data.IsTop(Data.GradGift)); Assert.False(p.C.Bag.Any(b => Data.IsTop(b.Id))); /* v172: a formatura não entrega mais peça de topo pronta */ Assert.Contains(Data.Titles, t => t.Id == "mestre" && t.Has(m.C));
    }
    [Fact] public void FormaturaComOMestreForaFicaGuardada() { var z = new Zone(12); var m = Add(z, 1, 60); var p = Add(z, 2, 20); Do(z, m, "bond", "ask", "2"); Do(z, p, "bond", "accept", "1"); z.Leave(1); p.C.Level = 29; z.GiveXp(p, Data.XpNeed(29)); Assert.Equal(1, z.Docs.Formed[1]); var gold = m.C.Gold; z.Join(m); Assert.Equal(1, m.C.Deeds["formou"]); Assert.Equal(gold + 15000, m.C.Gold); }
    [Fact] public void TrofeusDaCasaExistemNaAlameda() { foreach (var t in Data.Trophies) Assert.Contains(Data.HomeTrophies, h => h.Id == t); }
}
