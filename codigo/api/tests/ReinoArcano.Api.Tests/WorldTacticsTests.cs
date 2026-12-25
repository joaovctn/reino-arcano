using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v66: salto e cerco, funções no bando, mecânica dos chefes e resumo da luta.
public class WorldTacticsTests
{
    private static (Zone Z, Player P) New(string cls = "warrior", int lv = 8) { var z = new Zone(7); var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(1, 1, "Heroi1", c); z.Join(p); p.Hp = p.C.MaxHp; return (z, p); }
    private static void Run(Zone z, double sec) { for (double t = 0; t < sec - .001; t += .05) z.Tick(.05); }
    private static bool Said(Player p, string kind, string? val = null) => p.Ev.Any(e => (string)e[0] == kind && (val is null || e.Skip(1).Any(v => v?.ToString() == val)));
    // campo aberto e vazio: só ficam os monstros do teste
    private const double CX = 98, CZ = 24;
    private static List<Mob> Pack(Zone z, string sp, int n, bool plain = true)
    {
        var l = z.Mobs.Where(m => m.S.Id == sp && !m.Boss).Take(n).ToList(); foreach (var o in z.Mobs) if (!l.Contains(o)) { o.Hp = 0; o.RespawnT = 1e9; }
        for (int i = 0; i < l.Count; i++) { var m = l[i]; m.X = m.HomeX = CX + (i - 1.5) * 3; m.Z = m.HomeZ = CZ - 12; if (plain) m.Job = null; m.MaxHp = m.Hp = 1e7; } return l;
    }
    private static Mob Only(Zone z, Func<Mob, bool> f) { var b = z.Mobs.First(f); foreach (var o in z.Mobs) if (o != b) { o.Hp = 0; o.RespawnT = 1e9; } b.X = b.HomeX = CX; b.Z = b.HomeZ = CZ; return b; }
    private static int Hits(Zone z, Player p) { var n = p.Ev.Count(e => (string)e[0] == "hurt"); p.Ev.Clear(); return n; }
    internal static int Kite(string sp, double v, double sec = 30)
    {
        var (z, p) = New(); Pack(z, sp, 4); double a = 0; var hits = 0;
        for (double t = 0; t < sec; t += .1) { a += v / 14 * .1; p.InvulnT = 0; p.Hp = p.C.MaxHp; z.Handle(p, new MoveCmd(CX + Math.Cos(a) * 14, CZ + Math.Sin(a) * 14, 0)); if (t < .05) { p.X = CX + 14; p.Z = CZ; foreach (var m in z.Mobs) if (m.Alive) m.Threat[1] = 5; } z.Tick(.05); z.Tick(.05); hits += Hits(z, p); }
        return hits;
    }

    [Theory]
    [InlineData("wolf")]
    [InlineData("goblin")]
    [InlineData("skeleton")]
    [InlineData("cursed_knight")]
    public void So_correr_em_circulo_nao_salva_mais(string sp) { var n = Kite(sp, 9); Assert.True(n >= 3, $"{sp}: {n} golpes em 30 s"); Assert.True(n <= 30, $"{sp}: {n} golpes é castigo demais"); }

    [Fact]
    public void Salto_avisa_antes_e_erra_quem_sai_do_circulo()
    {
        var (z, p) = New(); var m = Pack(z, "wolf", 1)[0]; p.InvulnT = 0; p.X = m.X; p.Z = m.Z + 9; m.Threat[1] = 5; m.LeapCd = 0; z.Tick(.05);
        Assert.True(Said(p, "leap")); Assert.NotNull(m.Leap); Assert.False(Said(p, "hurt")); var (lx, lz) = (m.Leap!.X, m.Leap.Z); p.X = lx + 6; Run(z, .95); Assert.False(Said(p, "hurt")); Assert.True(Zone.Dist(m.X, m.Z, lx, lz) < 2);
        m.LeapCd = 0; p.LeapAt = 0; m.X = p.X; m.Z = p.Z - 9; p.LX = p.X; p.LZ = p.Z; p.Vx = p.Vz = 0; z.Tick(.05); Assert.NotNull(m.Leap); Run(z, .95); Assert.True(Said(p, "hurt"), "parado, leva o salto");
    }
    [Fact]
    public void Ninguem_salta_para_dentro_da_cidade_nem_dois_ao_mesmo_tempo()
    {
        var (z, p) = New(); var l = Pack(z, "wolf", 4); p.InvulnT = 0; p.X = CX; p.Z = CZ - 3; foreach (var m in l) { m.LeapCd = 0; m.Threat[1] = 5; } z.Tick(.05); Assert.Equal(1, l.Count(m => m.Leap is not null));
        var (z2, p2) = New(); var w = Pack(z2, "wolf", 1)[0]; w.X = w.HomeX = 0; w.Z = w.HomeZ = Data.SafeR + 8; p2.X = 0; p2.Z = Data.SafeR + .5; p2.Vz = p2.Vx = 0; p2.LX = 0; p2.LZ = p2.Z + 1; p2.InvulnT = 0; w.Threat[1] = 5; w.LeapCd = 0; z2.Tick(.05);
        Assert.True(w.Leap is null || w.Leap.X * w.Leap.X + w.Leap.Z * w.Leap.Z >= Data.SafeR * Data.SafeR);
    }

    [Fact]
    public void Curandeiro_cura_e_da_para_cortar()
    {
        var (z, p) = New(); var l = Pack(z, "skeleton", 3); var h = l[0]; h.Job = "curandeiro"; h.JobT = 0; h.MaxHp = h.Hp = 300; var a = l[1]; a.MaxHp = 1000; a.Hp = 300; foreach (var m in l) { m.Threat[1] = 5; m.LeapCd = 99; } p.InvulnT = 999; p.X = CX; p.Z = CZ + 2;
        z.Tick(.05); Assert.True(h.CastT > 0); Run(z, 1.6); Assert.Equal(420, Math.Round(a.Hp)); Assert.True(Said(p, "mheal"));
        h.JobT = 0; h.CastT = 0; h.ShotT = 0; z.Tick(.05); Assert.True(h.CastT > 0); h.StunT = 1; z.Tick(.05); Assert.True(h.CastT <= 0 && Said(p, "mcut")); var hp = a.Hp; Run(z, 1.6); Assert.Equal(hp, a.Hp);
    }
    [Fact]
    public void Dano_forte_tambem_corta_a_cura()
    {
        var (z, p) = New("archer"); var l = Pack(z, "skeleton", 2); var h = l[0]; h.Job = "curandeiro"; h.JobT = 0; h.MaxHp = h.Hp = 200; l[1].MaxHp = 1000; l[1].Hp = 200; foreach (var m in l) { m.Threat[1] = 5; m.LeapCd = 99; } p.InvulnT = 999; p.X = h.X; p.Z = h.Z + 10; z.Tick(.05); Assert.True(h.CastT > 0);
        z.Handle(p, new CastCmd("piercing_arrow", 0)); z.Handle(p, new HitCmd([h.Id])); Assert.True(h.CastT <= 0); Assert.True(Said(p, "mcut"));
    }
    [Fact]
    public void Escudeiro_apara_de_frente_sofre_pelas_costas_e_o_escudo_quebra()
    {
        double Avg(bool back) { var (z, p) = New(); var m = Pack(z, "bandit", 1)[0]; double s = 0; for (int i = 0; i < 200; i++) { m.Job = "escudeiro"; m.Broken = false; m.GuardHit = 0; m.StunT = 0; m.Yaw = back ? Math.PI : 0; p.X = m.X; p.Z = m.Z + 2; p.Ready.Clear(); p.Mp = 100; p.Windows.Clear(); var hp = m.Hp; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); s += hp - m.Hp; } return s / 200; }
        Assert.True(Avg(true) > Avg(false) * 3);
        var (z, p) = New(); var m = Pack(z, "bandit", 1)[0]; m.Job = "escudeiro"; m.MaxHp = m.Hp = 400; p.InvulnT = 99; var n = 0; while (!m.Broken && m.Alive && n++ < 60) { m.Yaw = 0; p.X = m.X; p.Z = m.Z + 2; p.Ready.Clear(); p.Windows.Clear(); z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); }
        Assert.True(m.Alive && m.Broken && m.StunT > 2); Assert.True(Said(p, "break"));
    }
    [Fact]
    public void Tiro_acerta_quem_segue_reto_e_erra_quem_muda_de_direcao()
    {
        bool Shot(bool turn) { var (z, p) = New(); var m = Pack(z, "goblin", 1)[0]; m.Job = "atirador"; m.Threat[1] = 5; m.AtkCd = 0; p.X = m.X - 6; p.Z = m.Z + 16; p.LX = p.X; p.LZ = p.Z; p.InvulnT = 0; var dir = 1.0; for (double t = 0; t < 2.2 && !Said(p, "hurt"); t += .05) { if (turn && Said(p, "shot")) dir = -1; p.X += dir * 7 * .05; z.Tick(.05); if (t > 1.9) break; } return Said(p, "hurt"); }
        Assert.True(Shot(false)); Assert.False(Shot(true));
    }
    [Fact]
    public void Bando_nasce_com_funcoes_e_a_missao_continua_contando_a_especie()
    {
        var z = new Zone(3); var g = z.Mobs.Where(m => m.S.Id == "skeleton").ToArray(); Assert.Equal(3, g.Count(m => m.Job is not null)); Assert.Equal(3, g.Where(m => m.Job is not null).Select(m => m.Job).Distinct().Count());
        Assert.Equal(0, z.Mobs.Count(m => m.S.Id == "wolf" && m.Job is not null)); Assert.True(z.Mobs.Where(m => m.Boss).All(m => m.Job is null));
    }

    [Fact]
    public void Krag_grita_se_o_escudo_resistir_e_cai_se_quebrar()
    {
        var (z, p) = New(); var k = Only(z, m => m.Camp.Id == "krag"); k.Threat[1] = 5; p.InvulnT = 0; p.X = CX; p.Z = CZ + 12; k.MechCd = 0; z.Tick(.05); Assert.True(k.Mech is { Shield: > 0 }); var hp = k.Hp; Run(z, Tactics.ShieldDur + .2); Assert.True(Said(p, "mech", "grito") && Said(p, "hurt"));
        (z, p) = New(); k = Only(z, m => m.Camp.Id == "krag"); k.Threat[1] = 5; p.InvulnT = 99; p.X = CX; p.Z = CZ + 3; k.MechCd = 0; z.Tick(.05); hp = k.Hp; for (int i = 0; i < 80 && k.Mech is not null; i++) { p.Ready.Clear(); p.Windows.Clear(); z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([k.Id])); }
        Assert.Equal(hp, k.Hp); Assert.True(Said(p, "mech", "quebrou")); Assert.True(k.StunT > 3); z.Handle(p, new RespawnCmd()); p.Ready.Clear(); p.Windows.Clear(); z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([k.Id])); Assert.True(k.Hp < hp, "escudo quebrado: o dano volta a entrar");
    }
    [Theory]
    [InlineData("malakor", 6, true)]
    [InlineData("malakor", 18, false)]
    public void Malakor_pune_quem_fica_perto(string boss, double dist, bool hurt)
    {
        var (z, p) = New(lv: 16); var b = Only(z, m => m.Camp.Id == boss); b.Threat[1] = 5; p.InvulnT = 0; p.X = CX; p.Z = CZ + dist; b.MechCd = 0; b.SpecialT = 99; z.Tick(.05); Assert.True(b.Mech is not null); Run(z, 2.75); Assert.Equal(hurt, Said(p, "hurt"));
    }
    [Fact]
    public void Chefe_concentrado_nao_bate_e_largar_a_luta_apaga_a_mecanica()
    {
        var (z, p) = New(lv: 16); var b = Only(z, m => m.Camp.Id == "malakor"); b.Threat[1] = 5; p.InvulnT = 0; p.X = CX; p.Z = CZ + 2; b.MechCd = 0; b.SpecialT = 0; z.Tick(.05); Run(z, 2); Assert.False(Said(p, "hurt")); p.X = 0; p.Z = 0; Run(z, .3); Assert.True(b.Mech is null);
    }

    [Fact]
    public void Resumo_diz_o_que_derrubou_e_soma_certo()
    {
        var (z, p) = New(); var m = Pack(z, "bandit", 1)[0]; m.Threat[1] = 5; m.LeapCd = 99; p.InvulnT = 0; p.X = m.X; p.Z = m.Z + 1.5; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); double sum = 0; for (int i = 0; i < 4000 && !p.Dead; i++) { p.X = m.X; p.Z = m.Z + 1.5; z.Tick(.05); }
        sum = p.Ev.Where(e => (string)e[0] == "hurt").Sum(e => (double)e[1]); var f = p.Ev.First(e => (string)e[0] == "fight"); Assert.Equal("dead", (string)f[1]); Assert.Equal("Bandido da Estrada", (string)f[2]); Assert.Equal(sum, (double)f[5]); Assert.True((double)f[4] > 0); Assert.True(((object[])f[9]).Length is > 0 and <= 4); Assert.Null(p.Fight);
    }
}
