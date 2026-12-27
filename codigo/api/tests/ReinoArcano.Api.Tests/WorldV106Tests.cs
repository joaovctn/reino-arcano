using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v106: diário das regiões e conversa por canal.
public class WorldV106Tests
{
    static Player Add(Zone z, int id, int lv = 60) { var p = new Player(id, id, "Heroi" + id, new Character { Cls = "warrior", Level = lv, Gold = 100_000 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    static int Heard(Player p, string text) => p.Ev.Count(e => (string)e[0] == "chat" && (string)e[3] == text);
    [Fact] public void TodaRegiaoTemMetasETodoLugarDaParaPisar()
    {
        foreach (var r in Data.Regions) { var g = Data.RegionGoals[r.Id]; Assert.True(g.Length >= 6, r.Id); Assert.Contains(g, x => x.Id[0] == 'b'); Assert.Contains(g, x => x.Id[0] == 'm'); Assert.NotNull(Gems.Parse(r.Gem)); }
        foreach (var l in Data.Places) { Assert.Equal(l.Region, Data.RegionOf(l.X, l.Z)); var ok = false; for (double a = 0; a < 6.28 && !ok; a += .3) for (double d = 0; d < Data.PlaceR - 4 && !ok; d += 3) ok = !Walls.Blocked(l.X + Math.Cos(a) * d, l.Z + Math.Sin(a) * d); Assert.True(ok, l.Id); }
        Assert.Equal(Data.Camps.Count(c => c.BossName is not null), Data.RegionGoals.Values.Sum(g => g.Count(x => x.Id[0] == 'b'))); Assert.Equal(12, Data.RegionGoals.Values.Sum(g => g.Count(x => x.Id[0] == 's')));
    }
    [Fact] public void LugarContaUmaVezEPremioSoComTudoFeito()
    {
        var z = new Zone(1); var a = Add(z, 1); a.X = 105; a.Z = 236; z.Tick(.1); Assert.True(a.C.Deeds.ContainsKey("viu_trigo")); var n = a.Ev.Count(e => (string)e[0] == "place"); for (int i = 0; i < 20; i++) z.Tick(.1); Assert.Equal(n, a.Ev.Count(e => (string)e[0] == "place"));
        Do(z, a, "region", "campos"); Assert.False(a.C.Deeds.ContainsKey("reg_campos")); foreach (var g in Data.RegionGoals["campos"]) { var id = g.Id[2..]; switch (g.Id[0]) { case 'p': a.C.Deeds["viu_" + id] = 1; break; case 'm': a.C.Beast[id] = 20; break; case 'b': a.C.Deeds[id] = 1; break; case 's': a.C.Secrets.Add(id); break; case 'q': a.C.Deeds["puz_" + id] = 1; break; } }
        var gold = a.C.Gold; Do(z, a, "region", "campos"); Do(z, a, "region", "campos"); Assert.Equal(gold + 4000, a.C.Gold); Assert.Contains(Data.Titles, t => t.Id == "dono_campos" && t.Has(a.C)); Assert.True(Character.FromJson(a.C.ToJson(), "warrior").Deeds.ContainsKey("reg_campos")); z.View(a);
    }
    [Fact] public void CanalSoChegaEmQuemEDoCanal()
    {
        var z = new Zone(2); var a = Add(z, 1); var b = Add(z, 2); var c = Add(z, 3); z.Handle(a, new ChatCmd("/g oi")); Assert.Equal(0, Heard(a, "oi")); for (int i = 0; i < 10; i++) z.Tick(.1);
        Do(z, a, "party", "invite", "2"); Do(z, b, "party", "accept", "1"); z.Handle(a, new ChatCmd("/g vamos")); Assert.Equal(1, Heard(b, "vamos")); Assert.Equal(0, Heard(c, "vamos")); Do(z, a, "clan", "create", "ABC", "Os Tres", "#ff0000"); Do(z, a, "clan", "invite", "3"); Do(z, c, "clan", "accept", z.ClanOf(1)!.Id.ToString());
        for (int i = 0; i < 10; i++) z.Tick(.1); z.Handle(c, new ChatCmd("/c casa")); Assert.Equal(1, Heard(a, "casa")); Assert.Equal(0, Heard(b, "casa")); z.Handle(b, new ChatCmd("todos")); Assert.Equal(1, Heard(c, "todos"));
    }
}
