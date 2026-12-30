using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v147: sequências entre técnicas que já existiam, sacrifício do exército e partes do chefe
public class WorldV147Tests
{
    private static readonly System.Reflection.BindingFlags Priv = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    private static (Zone Z, Player P, Mob M) Hero(string cls, bool boss = false)
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var c = Character.FromJson(null, cls); c.Level = 40; var p = new Player(1, 1, "H", c); z.Join(p);
        var m = boss ? z.Mobs.First(q => q.Boss && q.Inst == 0 && q.Alive) : z.Mobs.First(q => q.S.Id == "orc"); foreach (var o in z.Mobs) if (o != m) o.Hp = 0; m.X = m.HomeX; m.Z = m.HomeZ; m.MaxHp = m.Hp = 1e7; m.StunT = 999; p.X = m.X + 3; p.Z = m.Z; p.InvulnT = 999; p.MovedAt = 1e9; return (z, p, m);
    }
    private static double Use(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); m.X = m.HomeX; m.Z = m.HomeZ; m.Aura = null; return hp - m.Hp; }
    private static double Avg(Func<double> f, int n = 60) { double t = 0; for (int i = 0; i < n; i++) t += f(); return t / n; }

    [Fact] public void Toda_classe_tem_tres_sequencias_com_tecnicas_que_ja_existem()
    {
        foreach (var cls in new[] { "warrior", "archer", "mage", "dark_mage" }) Assert.Equal(3, Zone.Chains.Count(c => c.Cls == cls));
        foreach (var c in Zone.Chains) { Assert.Equal(c.Cls, Data.Skills[c.First].Cls); Assert.Equal(c.Cls, Data.Skills[c.Then].Cls); Assert.True(Data.Skills[c.Then].Mult > 0 && Data.Skills[c.First].Mult > 0, c.Id); }
        Assert.Equal(Zone.Chains.Length, Zone.Chains.Select(c => c.Id).Distinct().Count());
    }
    [Fact] public void A_segunda_tecnica_sai_mais_forte_so_na_ordem_certa_e_uma_vez()
    {
        var (z, p, m) = Hero("warrior"); var plain = Avg(() => { m.ChainOf = null; return Use(z, p, m, "heavy_cleave"); });
        var chained = Avg(() => { m.ChainOf = null; Use(z, p, m, "seismic_slam"); return Use(z, p, m, "heavy_cleave"); }); Assert.InRange(chained / plain, 1.3, 1.7);
        z.Tick(.5); m.StunT = 999; m.ChainOf = null; Use(z, p, m, "seismic_slam"); p.Ev.Clear(); Use(z, p, m, "heavy_cleave"); Assert.Contains(p.Ev, e => (string)e[0] == "sign" && (string)e[1] == "chain" && (string)e[4] == "esmagar");
        for (int i = 0; i < 20; i++) z.Tick(.1); p.Ev.Clear(); Use(z, p, m, "heavy_cleave"); Assert.False(p.Ev.Any(e => (string)e[0] == "sign" && (string)e[1] == "chain")); // a sequência foi gasta
        var wrong = Avg(() => { m.ChainOf = null; Use(z, p, m, "heavy_cleave"); return Use(z, p, m, "seismic_slam"); }); var slam = Avg(() => { m.ChainOf = null; return Use(z, p, m, "seismic_slam"); }); Assert.InRange(wrong / slam, .85, 1.15); // ordem trocada não conta
    }
    [Fact] public void Erguer_Mortos_com_o_exercito_de_pe_sacrifica_os_velhos()
    {
        var (z, p, m) = Hero("dark_mage"); p.Mp = 100; z.Handle(p, new CastCmd("raise_dead", 0)); var hp = m.Hp; Assert.False(p.Ev.Any(e => (string)e[0] == "sacr")); p.Ev.Clear();
        p.Ready.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("raise_dead", 0)); var sacr = p.Ev.Single(e => (string)e[0] == "sacr"); Assert.Equal(Zone.SacrBlasts, ((int[])sacr[2]).Length);
        Assert.True(hp - m.Hp >= p.C.Atk * Zone.SacrMult * Zone.SacrBlasts * .5, $"{hp - m.Hp}"); Assert.True(m.Fx.ContainsKey("curse")); Assert.Equal(1, p.Windows.Count(w => w.S.Id == "raise_dead")); Assert.True(z.ArmyUp(p));
    }
    [Fact] public void Chefe_tem_arma_na_frente_e_couraca_nas_costas()
    {
        var (z, p, m) = Hero("warrior", true); m.MaxHp = m.Hp = 1e5; m.Yaw = Math.Atan2(p.X - m.X, p.Z - m.Z); // o chefe olha para o herói
        var strike = typeof(Zone).GetMethod("Strike", Priv)!; var dealt = typeof(Zone).GetMethod("Dealt", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static, [typeof(Mob)])!; var taken = typeof(Zone).GetMethod("Taken", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static)!;
        p.Ev.Clear(); strike.Invoke(z, [p, m, 1e5 * Zone.PartHp * .6, 1, "t"]); Assert.False(m.HornOff); m.StunT = 0; strike.Invoke(z, [p, m, 1e5 * Zone.PartHp * .6, 1, "t"]); Assert.True(m.HornOff); Assert.False(m.ShellOff);
        Assert.True(m.StunT >= Zone.PartStun); Assert.Contains(p.Ev, e => (string)e[0] == "part" && (int)e[2] == 0); Assert.Equal(Zone.HornWeak, (double)dealt.Invoke(null, [m])!); Assert.Equal(1.0, (double)taken.Invoke(null, [m])!);
        p.X = m.X - 3; m.Hp = 1e5; strike.Invoke(z, [p, m, 1e5 * Zone.PartHp * 1.1, 1, "t"]); Assert.True(m.ShellOff); Assert.Equal(Zone.ShellOpen, (double)taken.Invoke(null, [m])!); // pelas costas
        var orc = Hero("warrior"); strike.Invoke(orc.Z, [orc.P, orc.M, orc.M.MaxHp * .5, 1, "t"]); Assert.False(orc.M.HornOff); // monstro comum não tem partes
    }
}
