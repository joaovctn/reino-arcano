using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV87Tests
{
    static (Zone, Player[]) Team(string[] cls, int lv = 25, int day = 21000)
    {
        var z = new Zone(5) { Day = day }; var ps = cls.Select((c, i) => { var p = new Player(i + 1, i + 1, "H" + (i + 1), new Character { Cls = c, Level = lv }); z.Join(p); return p; }).ToArray();
        for (int i = 1; i < ps.Length; i++) { z.Handle(ps[0], new ActCmd("party", ["invite", ps[i].Id.ToString()])); z.Handle(ps[i], new ActCmd("party", ["accept", "1"])); } return (z, ps);
    }
    static void Enter(Zone z, Player[] ps, string kind) { z.Handle(ps[0], new ActCmd("crypt", ["enter", kind])); foreach (var p in ps) p.InvulnT = 0; }
    static List<object[]> Ev(Player p, string k, string a) => p.Ev.Where(e => (string)e[0] == k && e[1] as string == a).ToList();
    static void Kill(Zone z, Player p, Mob m) { m.Threat[p.Id] = m.MaxHp; m.Hp = 1; z.StrikeForTest(p, m, 500); }
    static readonly string[] Four = ["warrior", "archer", "mage", "dark_mage"];

    [Fact] public void GrupoVaiAteOitoMasMasmorraLevaQuatro()
    {
        var (z, ps) = Team([.. Four, "warrior"]); Assert.Equal(5, ps[0].Party!.Members.Count); Enter(z, ps, "raiz"); Assert.Equal(0, ps[0].Inst); Enter(z, ps, "raide"); Assert.True(ps.All(p => p.Inst != 0)); Assert.True(z.RunOf(ps[0])!.Real);
        var (y, two) = Team(["mage", "archer"]); Enter(y, two, "raide"); Assert.True(two[0].Inst != 0 && !y.RunOf(two[0])!.Real); // ensaio
    }
    [Fact] public void MuralhaDoGuerreiroParaOEsmagar()
    {
        var (z, ps) = Team(Four); Enter(z, ps, "raide"); var r = z.RunOf(ps[0])!; var b = r.Core!; b.Threat[1] = 1;
        void Smash() { r.CastT = 0; r.Turn = 0; z.Tick(.1); Assert.True(r.Crush is not null); foreach (var p in ps) { p.InvulnT = 0; p.Hp = p.C.MaxHp; (p.X, p.Z) = (b.X - 14, b.Z - 20); } }
        Smash(); foreach (var p in ps) p.Ev.Clear(); ps[0].Buffs["wall"] = z.Now + 6; b.StunT = 9; for (int i = 0; i < 40; i++) z.Tick(.1); Assert.Equal(1, Ev(ps[1], "raid", "stopped").Count); Assert.True(ps.All(p => p.Hp == p.C.MaxHp)); Assert.True(b.Fx.ContainsKey("expose"));
        Smash(); ps[0].Buffs.Clear(); b.StunT = 9; for (int i = 0; i < 40; i++) z.Tick(.1); Assert.True(ps.All(p => p.Hp < p.C.MaxHp * .75)); // sem muralha, dói em todos
    }
    [Fact] public void CadaPecaTemODono()
    {
        var (z, ps) = Team(Four); Enter(z, ps, "raide"); var r = z.RunOf(ps[0])!; var b = r.Core!; b.Threat[1] = 1; r.CastT = 0; r.Turn = 1; z.Tick(.1); var eye = z.Mobs.First(m => m.Camp.Id == "olho");
        double Hit(int who, Mob m) { var h = m.Hp; z.StrikeForTest(ps[who], m, 100); return h - m.Hp; }
        Assert.True(Hit(1, eye) > Hit(0, eye) * 5); foreach (var e in z.Mobs.Where(m => m.Camp.Id == "olho").ToArray()) Kill(z, ps[1], e);
        b.Hp = b.MaxHp * .6; z.StrikeForTest(ps[0], b, 10); Assert.Equal(2, b.Phase); r.Turn = 1; r.CastT = 0; z.Tick(.1); var soul = z.Mobs.First(m => m.Camp.Id == "alma"); Assert.True(Hit(3, soul) > Hit(0, soul) * 5);
        var hp = b.Hp; for (int i = 0; i < 300 && z.Mobs.Any(m => m.Camp.Id == "alma" && m.Alive); i++) { r.CastT = 9; b.StunT = 9; z.Tick(.1); } Assert.True(b.Hp > hp); // as almas chegaram à boca
        r.Turn = 0; r.ShareT = 0; r.CastT = 0; z.Tick(.1); Assert.True(r.Shell == 12); var full = Hit(0, b); Assert.True(full < 30); Assert.Equal(12, r.Shell); for (int i = 0; i < 12; i++) { r.CastT = 9; z.StrikeForTest(ps[2], b, 10); for (int k = 0; k < 4; k++) z.Tick(.1); } Assert.Equal(0, r.Shell); Assert.True(Hit(0, b) > full * 3);
        b.Hp = b.MaxHp * .3; z.StrikeForTest(ps[0], b, 10); Assert.Equal(3, b.Phase);
    }
    [Fact] public void BauDaRaideEUmPorSemana()
    {
        var (z, ps) = Team(Four); foreach (var p in ps) p.C.Bag.Clear(); Enter(z, ps, "raide"); Kill(z, ps[0], z.RunOf(ps[0])!.Core!); foreach (var p in ps) { Assert.True(p.C.Bag.Any(b => Data.RaidLoot.Contains(b.Id))); Assert.True(p.C.Gems.Values.Sum() >= 1 && p.C.RaidWeek > 0); Assert.Equal("Quem Devolveu as Coroas", Data.Titles.First(t => t.Id == "mata_devorador" && t.Has(p.C)).Name); }
        z.Handle(ps[0], new ActCmd("crypt", ["leave"])); foreach (var p in ps) { z.Handle(p, new ActCmd("crypt", ["leave"])); } var had = ps.Sum(p => p.C.Gems.Values.Sum()); Enter(z, ps, "raide"); Kill(z, ps[0], z.RunOf(ps[0])!.Core!); Assert.True(ps.Sum(p => p.C.Gems.Values.Sum()) < had + 4); // a gema garantida não vem de novo
    }
    [Fact] public void RegrasDaSemanaMudamENaoSeRepetem()
    {
        var all = Enumerable.Range(3000, 8).Select(w => string.Join("+", Data.RulesOf(w).Order())).ToList(); Assert.Equal(8, all.Distinct().Count()); foreach (var w in Enumerable.Range(2900, 200)) { var r = Data.RulesOf(w); Assert.True(r[0] != r[1] && !(r.Contains("horda") && r.Contains("gigantes"))); }
    }
    [Fact] public void DesafioMedeOTempoEPagaNaVirada()
    {
        var (z, ps) = Team(["warrior"]); var p = ps[0]; Enter(z, ps, "desafio"); var r = z.RunOf(p)!; Assert.Equal("desafio", r.Kind); r.T = 200; p.InvulnT = 1e9;
        for (int i = 0; i < 6 && !r.Done; i++) foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive).ToArray()) Kill(z, p, m); Assert.True(r.Done); Assert.Equal(1, z.Docs.WeekSolo.Count); Assert.Equal(200, z.Docs.WeekSolo[0].Secs);
        z.Handle(p, new ActCmd("crypt", ["leave"])); Enter(z, ps, "desafio"); r = z.RunOf(p)!; r.T = 300; p.InvulnT = 1e9; for (int i = 0; i < 6 && !r.Done; i++) foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive).ToArray()) Kill(z, p, m); Assert.Equal(200, z.Docs.WeekSolo[0].Secs); // fica o melhor
        var gold = p.C.Gold; z.Day += 7; for (int i = 0; i < 12; i++) z.Tick(.1); Assert.True(p.C.Gold >= gold + Data.WeekPrize[0]); Assert.Equal(0, z.Docs.WeekSolo.Count); Assert.True(Data.Titles.First(t => t.Id == "rei_semana").Has(p.C));
    }
    [Fact] public void JejumProibePocaoEFebreAceleraRecarga()
    {
        int Week(string rule) => Enumerable.Range(3000, 40).First(w => Data.RulesOf(w).Contains(rule)) * 7 - 3;
        var (z, ps) = Team(["warrior"], 25, Week("jejum")); Enter(z, ps, "desafio"); ps[0].Hp = 50; z.Handle(ps[0], new PotionCmd("hp")); Assert.Equal(50.0, ps[0].Hp);
        var (y, qs) = Team(["warrior"], 25, Week("febre")); Enter(y, qs, "desafio"); y.Handle(qs[0], new CastCmd("seismic_slam", 0)); Assert.True(qs[0].Ready["seismic_slam"] - y.Now < 5);
    }
}
