using System.Text.Json;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v105: efeitos ativos, medidor do grupo e "todos prontos?".
public class WorldV105Tests
{
    static Player Add(Zone z, int id, int lv = 30) { var p = new Player(id, id, "Heroi" + id, new Character { Cls = "warrior", Level = lv }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    static JsonElement See(Zone z, Player p) => JsonSerializer.SerializeToElement(z.View(p));
    static void Group(Zone z, Player a, Player b) { Do(z, a, "party", "invite", b.Id.ToString()); Do(z, b, "party", "accept", a.Id.ToString()); }
    [Fact] public void EfeitoSoVaiNaFotoQuandoMuda()
    {
        var z = new Zone(1); var a = Add(z, 1); See(z, a); a.Buffs["rage"] = z.Now + 8; var e = See(z, a).GetProperty("ef"); Assert.Equal("rage", e[0][0].GetString()); Assert.Equal(8, e[0][1].GetDouble()); Run(z, 1); Assert.Equal(JsonValueKind.Null, See(z, a).GetProperty("ef").ValueKind);
        a.Buffs["rage"] = z.Now + 8; Assert.Equal(1, See(z, a).GetProperty("ef").GetArrayLength()); Run(z, 9); Assert.Equal(0, See(z, a).GetProperty("ef").GetArrayLength()); Assert.Equal(JsonValueKind.Null, See(z, a).GetProperty("ef").ValueKind); z.Vanish(a); z.Back(a); Assert.Equal(0, See(z, a).GetProperty("ef").GetArrayLength());
    }
    [Fact] public void TodosProntosContaRespostas()
    {
        var z = new Zone(2); var a = Add(z, 1); var b = Add(z, 2); Group(z, a, b); See(z, a); See(z, b); Do(z, b, "ready", "ask"); Assert.Contains("msg", See(z, b).GetProperty("ev").ToString()); Do(z, a, "ready", "ask"); var ev = See(z, b).GetProperty("ev").ToString(); Assert.Contains("ask", ev);
        Do(z, b, "ready", "yes"); var last = a.Ev[^1]; Assert.Equal("list", last[1]); Assert.Equal(1, last[3]); Assert.Equal(1, last[4]); var n = a.Ev.Count; Do(z, b, "ready", "no"); Assert.Equal(n, a.Ev.Count); // já acabou
        Run(z, 5); Do(z, a, "ready", "ask"); Run(z, Zone.ReadyWait + 1); n = a.Ev.Count; Do(z, b, "ready", "yes"); Assert.Equal(n, a.Ev.Count);
    }
    [Fact] public void MedidorSomaOGrupoEZeraQuandoALutaEsfria()
    {
        var z = new Zone(3); var a = Add(z, 1); var b = Add(z, 2); Group(z, a, b); var m = z.Mobs.First(q => q.Camp.Mob == "wolf" && q.Alive); a.X = b.X = m.X; a.Z = b.Z = m.Z; m.MaxHp = m.Hp = 1e6;
        void Hit(Player p) { p.Ready.Clear(); p.Windows.Clear(); p.X = m.X; p.Z = m.Z + 1; p.Yaw = 0; z.Handle(p, new CastCmd("basic_sword", 0)); z.Tick(.1); z.Handle(p, new HitCmd([m.Id])); }
        Hit(a); Hit(b); Run(z, 1.2); Hit(a); var row = See(z, a).GetProperty("mt"); Assert.Equal(JsonValueKind.Object, row.ValueKind); Assert.Equal(2, row.GetProperty("r").GetArrayLength()); Assert.True(row.GetProperty("r")[0][3].GetDouble() > row.GetProperty("r")[1][3].GetDouble()); Assert.Equal(JsonValueKind.Null, See(z, a).GetProperty("mt").ValueKind);
        a.Party!.Meter.Last = z.Now - 30; Hit(b); Assert.Single(a.Party.Meter.Rows);
    }
}
