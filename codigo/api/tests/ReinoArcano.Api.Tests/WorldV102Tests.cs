using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v102: combate montado, barris e pilares, empurrão no céu e a escolta da caravana.
public class WorldV102Tests
{
    static Player Add(Zone z, int id, int lv = 40, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 1_000_000 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    static Mob Wolf(Zone z, Player p, double dx, double dz) { var m = z.Mobs.First(o => o.S.Id == "orc" && o.Alive && !o.Boss && o.Inst == 0); m.X = p.X + dx; m.Z = p.Z + dz; m.Hp = m.MaxHp = 1e6; m.State = 0; m.HomeX = m.X; m.HomeZ = m.Z; m.StunT = 5; return m; }
    static Player Rider(Zone z) { var a = Add(z, 1); a.X = 40; a.Z = 95; a.HurtT = 99; a.C.Mounts.Add("warhorse"); Do(z, a, "mount", "1"); Assert.True(a.Mounted); a.Yaw = 0; a.InvulnT = -1; return a; } // yaw 0 olha para -z
    [Fact] public void GolpeMontadoAcertaSoOLadoEscolhidoENaoDesmonta()
    {
        var z = new Zone(1); var a = Rider(z); var r = Wolf(z, a, 3, 0); var hp = r.Hp; Do(z, a, "ride", "swing", "e"); Assert.Equal(hp, r.Hp); Run(z, 1.2); r.X = a.X + 3; r.Z = a.Z; Do(z, a, "ride", "swing", "d"); Assert.True(r.Hp < hp); Assert.True(a.Mounted); var h2 = r.Hp; Do(z, a, "ride", "swing", "d"); Assert.Equal(h2, r.Hp); // ainda recarregando
    }
    [Fact] public void LancaFuraQuemEstaNaFrenteUmaVezSo() { var z = new Zone(2); var a = Rider(z); var f = Wolf(z, a, 0, -4); var hp = f.Hp; Do(z, a, "ride", "lance"); z.Tick(.1); var one = hp - f.Hp; Assert.True(one > 0); f.X = a.X; f.Z = a.Z - 3; f.StunT = 5; z.Tick(.1); Assert.Equal(one, hp - f.Hp); Assert.True(a.Mounted); }
    [Fact] public void BarrilExplodeUmaVezEVoltaDepois()
    {
        var z = new Zone(3); var a = Add(z, 1); var q = Data.Props.First(x => !x.Deep); a.X = q.X + 4; a.Z = q.Z; var m = Wolf(z, a, -4, 1); var hp = m.Hp; Do(z, a, "smash", q.Id.ToString()); Assert.True(m.Hp < hp); var h = m.Hp; Run(z, .5); m.Fx.Clear(); h = m.Hp; Do(z, a, "smash", q.Id.ToString()); Assert.Equal(h, m.Hp); a.X = 0; a.Z = 0; Run(z, Data.PropBack + 1); a.X = q.X + 60; a.Z = q.Z; h = m.Hp; Do(z, a, "smash", q.Id.ToString()); Assert.Equal(h, m.Hp); // longe demais para o guerreiro
        Assert.True(Data.Props.Count(x => !x.Deep) >= 10); Assert.True(Data.Props.All(x => x.Deep || !Walls.Blocked(x.X, x.Z)));
    }
    [Fact] public void PilarDaMasmorraTombaParaOLadoContrario() { var z = new Zone(4); var a = Add(z, 1); Do(z, a, "crypt", "enter", "cripta"); var q = Data.Props.First(x => x.Deep && x.Kind == "pilar"); a.X = q.X - 4; a.Z = q.Z; var m = z.Mobs.First(o => o.Inst == a.Inst && o.Alive); m.X = q.X + 5; m.Z = q.Z; m.Hp = m.MaxHp = 1e6; m.StunT = 9; Do(z, a, "smash", q.Id.ToString()); Assert.Equal(1e6, m.Hp); Run(z, 1.1); Assert.True(m.Hp < 1e6); }
    [Fact] public void EmpurraoNoCeuSoDerrubaQuemJaEstaFraco()
    {
        foreach (var (k, dies) in new[] { (.9, false), (.3, true) })
        {
            var z = new Zone(5); var a = Add(z, 1, 100); var m = z.Mobs.First(o => o.Alive && Data.InSky(o.X) && !o.Boss); double x = m.X, y = m.Z; int g = 0; while (Data.OnSky(x + 1, y) && g++ < 300) x += 1; m.X = x; m.Z = y; a.X = x - 4; a.Z = y; a.Yaw = -Math.PI / 2; m.MaxHp = 1e7; m.Hp = 1e7 * k; m.StunT = 9;
            z.Handle(a, new CastCmd("seismic_slam", a.Yaw)); z.Handle(a, new HitCmd([m.Id])); Assert.Equal(dies, !m.Alive);
        }
    }
    [Fact] public void CaravanaSoAndaComEscoltaSofreEmboscadaEPagaQuemAjudou()
    {
        var z = new Zone(6); var a = Add(z, 1); Assert.True(z.StartCaravan()); Run(z, 5); Assert.Equal(0, z.CaravanAt); (a.X, a.Z, _) = Data.OnRoad(0); a.InvulnT = 1e9; var gold = a.C.Gold;
        for (int i = 0; i < 9000 && z.CaravanOn; i++) { z.Tick(.1); (a.X, a.Z, _) = Data.OnRoad(Math.Max(0, z.CaravanAt)); a.InvulnT = 1e9; foreach (var m in z.Mobs.Where(m => m.Camp.Id == "emboscada" && m.Alive).ToArray()) { m.Hp = Math.Min(m.Hp, 2); z.Handle(a, new CastCmd("basic_sword", 0)); m.X = a.X + 1; m.Z = a.Z; z.Handle(a, new HitCmd([m.Id])); } }
        Assert.False(z.CaravanOn); Assert.True(a.C.Gold > gold + 1000); Assert.True(a.C.Mats.GetValueOrDefault("essencia") > 0); Assert.False(z.Mobs.Any(m => m.Camp.Id == "emboscada"));
    }
    [Fact] public void CaravanaAbandonadaAcaba() { var z = new Zone(7); Add(z, 1); z.StartCaravan(); Run(z, 260); Assert.False(z.CaravanOn); }
}
