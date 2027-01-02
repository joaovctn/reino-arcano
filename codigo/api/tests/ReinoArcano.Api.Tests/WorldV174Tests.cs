using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v174: brecha (a resposta certa abre uma janela: a próxima técnica sai crítica e ampliada) e ímpeto (0–5: recurso e maestria, nada de dano).
public class WorldV174Tests
{
    private const double CX = 98, CZ = 24;
    private static readonly System.Reflection.BindingFlags Priv = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    private static (Zone Z, Player P) New(string cls = "warrior", int lv = 12, int seed = 7) { var z = new Zone(seed) { SkyFixed = "clear" }; var p = Add(z, 1, cls, lv); return (z, p); }
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 12) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; p.InvulnT = 0; p.X = p.LX = CX; p.Z = p.LZ = CZ; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static List<Mob> Keep(Zone z, Func<Mob, bool> f, int n = 1, double gap = 2.2, double hp = 1e7)
    {
        var l = z.Mobs.Where(m => !m.Boss && m.Inst == 0 && f(m)).Take(n).ToList(); Assert.Equal(n, l.Count); foreach (var o in z.Mobs) if (!l.Contains(o)) { o.Hp = 0; o.RespawnT = 1e9; }
        for (int i = 0; i < l.Count; i++) { var m = l[i]; var a = i * Math.Tau / Math.Max(1, l.Count); m.X = m.HomeX = CX + Math.Sin(a) * gap; m.Z = m.HomeZ = CZ + Math.Cos(a) * gap; m.Yaw = a + Math.PI; if (hp > 0) m.MaxHp = m.Hp = hp; m.Threat[1] = 5; m.LeapCd = 1e9; m.State = 2; } return l;
    }
    private static void Run(Zone z, double sec, Player? keep = null) { for (double t = 0; t < sec - .001; t += .05) { if (keep is not null && !keep.Dead) keep.Hp = keep.C.MaxHp; z.Tick(.05); } }
    private static object[]? Kin(Player p, string what, int mob = 0) => p.Ev.FirstOrDefault(e => (string)e[0] == "kin" && (string)e[2] == what && (mob == 0 || (int)e[1] == mob));
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static double Use(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = Math.Max(p.Mp, 60); var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); return hp - m.Hp; }
    private static void Kill(Zone z, Player p, Mob m) { m.Hp = 1; Use(z, p, m, "basic_sword"); Assert.False(m.Alive); }
    private static object? Call(Zone z, string name, params object?[] a) => typeof(Zone).GetMethod(name, Priv)!.Invoke(z, a);
    private static void Open(Zone z, Player p, Mob m) => Call(z, "OpenGap", p, m);
    // avisos "gap": ms > 0 abriu, ms == 0 gastou
    private static int Opened(Player p, Mob? m = null) => p.Ev.Count(e => (string)e[0] == "gap" && (int)e[3] > 0 && (m is null || (int)e[1] == m.Id));
    private static int Spent(Player p, Mob? m = null) => p.Ev.Count(e => (string)e[0] == "gap" && (int)e[3] == 0 && (m is null || (int)e[1] == m.Id));
    private static bool IsOpen(Zone z, Player p, Mob m) => m.GapBy == p.Id && m.GapT > z.Now;
    private static (Zone Z, Player P, Mob M) Orc(int lv = 12) { var (z, p) = New("warrior", lv); var m = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto")[0]; m.KinCd = 1e9; m.AtkCd = 1e9; p.InvulnT = 999; return (z, p, m); }

    // ---------- as cinco respostas ----------
    [Fact] public void Sair_do_golpe_do_bruto_abre_a_brecha_e_o_aviso_leva_monstro_heroi_e_tempo()
    {
        var (z, p) = New(); var m = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto")[0]; m.KinCd = 0; m.AtkCd = 0; p.Z = CZ + .4; z.Tick(.05); Assert.NotNull(Kin(p, "bruto")); Run(z, .9); Act(z, p, "dodge"); Run(z, .3); Assert.NotNull(Kin(p, "errou"));
        var e = p.Ev.Single(x => (string)x[0] == "gap"); Assert.Equal(m.Id, (int)e[1]); Assert.Equal(p.Id, (int)e[2]); Assert.Equal((int)(Data.GapT * 1000), (int)e[3]); Assert.True(IsOpen(z, p, m)); Assert.Equal(0, p.Imp);
        p.Ev.Clear(); p.InvulnT = 999; Use(z, p, m, "heavy_cleave"); Assert.Equal(1, Spent(p, m)); Assert.False(IsOpen(z, p, m)); Assert.Equal(1, p.Imp); var d = p.Ev.Single(x => (string)x[0] == "dmg"); Assert.Equal(1, (int)d[3]); // saiu crítico
        // quem fica e apanha não ganha brecha
        (z, p) = New(); m = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto")[0]; m.KinCd = 0; m.AtkCd = 0; p.Z = CZ + .4; Run(z, 2.5, p); Assert.Null(Kin(p, "errou")); Assert.Equal(0, Opened(p));
    }
    [Fact] public void Cortar_a_cura_e_o_circulo_abre_a_brecha()
    {
        var (z, p) = New(); var l = Keep(z, o => o.S.Id == "skeleton" && (o.Kin == "curandeiro" || o.Kin == "matilha"), 2, 3, 0); var h = l.First(o => o.Kin == "curandeiro"); var a = l.First(o => o != h); h.MaxHp = h.Hp = 1e6; a.MaxHp = 1000; a.Hp = 300; h.JobT = 0; p.InvulnT = 999;
        z.Tick(.05); Assert.True(h.CastT > 0); Use(z, p, h, "basic_sword"); Assert.Equal(0, Opened(p)); Use(z, p, h, "heavy_cleave"); Assert.True(h.CastT <= 0); Assert.NotNull(Kin(p, "cortou", h.Id)); Assert.Equal(1, Opened(p, h)); Assert.True(IsOpen(z, p, h)); Assert.Equal(0, Spent(p)); // o golpe que cortou não gasta a própria brecha
        // conjurador: golpe forte no meio do canto
        (z, p) = New("mage", 20); var m = Keep(z, o => o.S.Id == "necro" && o.Kin == "conjurador", 1, 14)[0]; m.ZoneCd = 0; m.AtkCd = 6; z.Tick(.05); Assert.True(m.ZoneT > 0); p.Ev.Clear(); Use(z, p, m, "meteor"); Assert.True(m.ZoneT <= 0); Assert.Equal(1, Opened(p, m)); Assert.True(IsOpen(z, p, m));
    }
    [Fact] public void Costas_do_escudeiro_abrem_a_brecha_com_teto_de_uma_a_cada_quatro_segundos()
    {
        var (z, p) = New(); var m = Keep(z, o => o.S.Id == "bandit" && o.Kin == "escudeiro")[0]; p.Z = CZ + .4; p.InvulnT = 999; m.AtkCd = 1e9;
        void Back() { m.StunT = 0; m.Yaw = Math.Atan2(p.X - m.X, p.Z - m.Z) + Math.PI; }
        Back(); Use(z, p, m, "basic_sword"); Assert.Equal(7, (int)p.Ev.Last(e => (string)e[0] == "dmg")[3]); Assert.Equal(1, Opened(p, m)); Assert.Equal(0, Spent(p)); Assert.True(IsOpen(z, p, m));
        Back(); Use(z, p, m, "heavy_cleave"); Assert.Equal(1, Spent(p)); Assert.Equal(1, Opened(p)); Assert.False(IsOpen(z, p, m)); // gastou, e as costas de novo logo em seguida não reabrem
        for (int i = 0; i < 10; i++) { Back(); Use(z, p, m, "basic_sword"); } Assert.Equal(1, Opened(p)); Assert.Equal(1, Spent(p));
        m.StunT = 999; Run(z, Data.GapEvery - .5); Back(); Use(z, p, m, "heavy_cleave"); Assert.Equal(1, Opened(p)); m.StunT = 999; Run(z, .6); Back(); Use(z, p, m, "heavy_cleave"); Assert.Equal(2, Opened(p));
        // de frente não abre; escudeiro sem assinatura (masmorra) também não
        (z, p) = New(); m = Keep(z, o => o.S.Id == "bandit" && o.Kin == "escudeiro")[0]; p.Z = CZ + .4; p.InvulnT = 999; m.AtkCd = 1e9; m.StunT = 0; m.Yaw = Math.Atan2(p.X - m.X, p.Z - m.Z); Use(z, p, m, "heavy_cleave"); Assert.Equal(0, Opened(p));
        m.Kin = null; Back(); Use(z, p, m, "basic_sword"); Assert.Equal(7, (int)p.Ev.Last(e => (string)e[0] == "dmg")[3]); Assert.Equal(0, Opened(p));
    }
    [Fact] public void Abalar_a_matilha_abre_a_brecha_nos_que_sobraram()
    {
        var (z, p) = New(); var l = Keep(z, o => o.S.Id == "spider" && o.Kin == "matilha", 5, 2.5); z.Tick(.05); p.Ev.Clear(); Kill(z, p, l[0]); Assert.Equal(0, Opened(p)); // enfurecer não é resposta
        Run(z, .5, p); p.Ev.Clear(); p.StunT = 0; Kill(z, p, l[1]); foreach (var m in l.Skip(2)) { Assert.NotNull(Kin(p, "abalo", m.Id)); Assert.Equal(1, Opened(p, m)); Assert.True(IsOpen(z, p, m)); }
    }
    [Fact] public void Aparar_na_hora_abre_a_brecha_e_o_contragolpe_nao_multiplica_com_ela()
    {
        var (z, p) = New(); var m = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto")[0]; m.KinCd = 1e9; m.AtkCd = .3; p.Z = CZ + .4;
        for (int i = 0; i < 60 && !p.Ev.Any(e => (string)e[0] == "parry"); i++) { p.ParryAt = 0; Act(z, p, "parry"); p.Hp = p.C.MaxHp; z.Tick(.05); }
        Assert.True(p.Ev.Any(e => (string)e[0] == "parry")); Assert.Equal(1, Opened(p, m)); Assert.True(IsOpen(z, p, m)); Assert.True(p.Riposte > z.Now);
        // o mesmo golpe gasta o contragolpe e a brecha: vale a brecha (crítico x1,25), não ela vezes 1,6
        m.AtkCd = 1e9; m.StunT = 0; m.Fx.Clear(); p.InvulnT = 999; double both = 0, rip = 0; const int N = 80;
        for (int i = 0; i < N; i++) { m.GapAt = -99; Open(z, p, m); p.Riposte = z.Now + 3; m.Fx.Clear(); both += Use(z, p, m, "heavy_cleave"); Assert.False(IsOpen(z, p, m)); Assert.True(p.Riposte < z.Now); m.GapAt = -99; Open(z, p, m); m.Fx.Clear(); rip += Use(z, p, m, "heavy_cleave"); }
        Assert.InRange(both / rip, .95, 1.05);
    }

    // ---------- a janela ----------
    [Fact] public void A_brecha_vale_um_golpe_critico_ampliado_e_nao_acumula()
    {
        var (z, p, m) = Orc(); double gap = 0, plain = 0; int n = 0, k = 0;
        for (int i = 0; i < 300; i++)
        {
            p.Ev.Clear(); var open = i % 2 == 0; if (open) { m.GapAt = -99; Open(z, p, m); Open(z, p, m); m.GapAt = -99; Open(z, p, m); } var d = Use(z, p, m, "heavy_cleave"); var kind = (int)p.Ev.Single(e => (string)e[0] == "dmg")[3];
            if (open) { Assert.Equal(1, kind); Assert.Equal(1, Spent(p)); gap += d; n++; } else { Assert.Equal(0, Spent(p)); if (kind == 0) { plain += d; k++; } }
        }
        Assert.True(k > 100); Assert.InRange(gap / n / (plain / k), 1.8 * Data.GapMul * .95, 1.8 * Data.GapMul * 1.05); // crítico (x1,8) vezes 1,25
        Assert.Equal(1.5, Data.GapMul); Assert.Equal(3, Data.GapT); Assert.Equal(4, Data.GapEvery);
        // golpe básico não gasta; técnica de vários golpes: só o primeiro leva a brecha
        m.GapAt = -99; Open(z, p, m); p.Ev.Clear(); for (int i = 0; i < 5; i++) Use(z, p, m, "basic_sword"); Assert.Equal(0, Spent(p)); Assert.True(IsOpen(z, p, m));
        Use(z, p, m, "whirlwind"); for (int i = 0; i < 12; i++) { z.Tick(.2); z.Handle(p, new HitCmd([m.Id])); } Assert.True(p.Ev.Count(e => (string)e[0] == "dmg") >= 7); Assert.Equal(1, Spent(p));
    }
    [Fact] public void A_janela_expira()
    {
        var (z, p, m) = Orc(); Open(z, p, m); Assert.True(IsOpen(z, p, m)); Run(z, Data.GapT - .2); Assert.True(IsOpen(z, p, m)); Run(z, .3); Assert.False(IsOpen(z, p, m));
        p.Ev.Clear(); for (int i = 0; i < 20; i++) Use(z, p, m, "heavy_cleave"); Assert.Equal(0, Spent(p)); Assert.Equal(0, p.Imp);
    }
    [Fact] public void So_vale_para_quem_abriu_e_naquele_monstro()
    {
        var (z, a) = New(); var b = Add(z, 2); var l = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto", 2); foreach (var o in l) { o.KinCd = 1e9; o.AtkCd = 1e9; } a.InvulnT = b.InvulnT = 999; Open(z, a, l[0]);
        Assert.Equal(1, Opened(a)); Assert.Equal(0, Opened(b)); // só quem abriu é avisado
        Use(z, b, l[0], "heavy_cleave"); Assert.Equal(0, Spent(b)); Assert.True(IsOpen(z, a, l[0])); Assert.Equal(0, b.Imp); // o outro herói bate e não leva nada
        Use(z, a, l[1], "heavy_cleave"); Assert.Equal(0, Spent(a)); Assert.True(IsOpen(z, a, l[0])); // no outro monstro não vale
        Use(z, a, l[0], "heavy_cleave"); Assert.Equal(1, Spent(a)); Assert.False(IsOpen(z, a, l[0]));
    }

    // ---------- onde não vale ----------
    [Fact] public void Nada_em_boneco_monstro_cinza_mercenario_eco_nem_morto()
    {
        var (z, p, m) = Orc(); var dummy = z.Mobs.First(o => o.S.Id == Data.Dummy); Open(z, p, dummy); Assert.False(IsOpen(z, p, dummy)); Assert.Equal(0, Opened(p));
        p.C.Level = m.Lv - Data.ThreatGray; Open(z, p, m); Assert.False(IsOpen(z, p, m)); p.C.Level = m.Lv - Data.ThreatGray - 1; Open(z, p, m); Assert.True(IsOpen(z, p, m)); // cinza: nove níveis ou mais abaixo do herói
        p.C.Level = m.Lv - Data.ThreatGray; p.Ev.Clear(); Use(z, p, m, "heavy_cleave"); Assert.Equal(0, Spent(p)); Assert.Equal(0, p.Imp); Kill(z, p, m); Assert.Equal(0, p.Imp); // aberta antes, o herói passou de nível: não gasta; abate cinza não dá ímpeto
        (z, p, m) = Orc(); p.Brain = new Brain(); Open(z, p, m); Assert.False(IsOpen(z, p, m)); Kill(z, p, m); Assert.Equal(0, p.Imp);
        (z, p, m) = Orc(); p.Dead = true; Open(z, p, m); Assert.False(IsOpen(z, p, m));
        (z, p, m) = Orc(); z.GapOff = true; Open(z, p, m); Assert.False(IsOpen(z, p, m)); Kill(z, p, m); Assert.Equal(0, p.Imp);
        // treinar no boneco não sobe ímpeto
        (z, p, m) = Orc(); p.X = p.LX = Data.DummyX + 1; p.Z = p.LZ = Data.DummyZ; dummy = z.Mobs.First(o => o.S.Id == Data.Dummy); dummy.Hp = dummy.MaxHp; for (int i = 0; i < 30; i++) { Use(z, p, dummy, "seismic_slam"); Use(z, p, dummy, "heavy_cleave"); z.Tick(1.1); } Assert.Equal(0, p.Imp);
    }
    [Fact] public void Nada_em_arena()
    {
        var z = new Zone(5); Player In(int id) { var c = Character.FromJson(null, "warrior"); c.Level = 30; var q = new Player(id, id, "Heroi" + id, c); z.Join(q); return q; } var a = In(1); var b = In(2); Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Assert.True(a.Inst != 0 && a.Inst == b.Inst); Run(z, 4.5);
        var body = z.Mobs.First(o => o.Body == b && o.Inst == a.Inst); Open(z, a, body); Assert.False(IsOpen(z, a, body)); Assert.Equal(0, Opened(a));
        var fake = z.Mobs.First(o => o.S.Id == "orc"); fake.Inst = a.Inst; fake.Hp = fake.MaxHp; Open(z, a, fake); Assert.False(IsOpen(z, a, fake)); // nem contra monstro, se estiver em partida
        a.Imp = 4; Assert.Equal(0, z.ImpOf(a)); a.FxSent = null; var fx = (object[][]?)Call(z, "EffectRows", a); Assert.False(fx?.Any(e => (string)e[0] == "impeto") ?? false); z.Tick(.05); Assert.Equal(0, a.Imp); // quem entra com ímpeto perde na hora
        a.Ev.Clear(); Act(z, a, "parry"); Assert.True(a.ParryT < z.Now);
    }

    // ---------- ímpeto ----------
    [Fact] public void Impeto_sobe_com_brecha_sequencia_e_abate_limpo_com_teto()
    {
        var (z, p, m) = Orc(); Open(z, p, m); Use(z, p, m, "heavy_cleave"); Assert.Equal(1, p.Imp); // brecha aproveitada
        Run(z, 1.1); m.StunT = 999; m.ChainOf = null; p.X = p.LX = m.X + 3; p.Z = p.LZ = m.Z; p.Ev.Clear(); Use(z, p, m, "seismic_slam"); Assert.Equal(1, p.Imp); Use(z, p, m, "heavy_cleave"); Assert.True(p.Ev.Any(e => (string)e[0] == "sign" && (string)e[1] == "chain")); Assert.Equal(2, p.Imp); // sequência fechada
        Run(z, 1.1); var l = z.Mobs.Where(o => o.S.Id == "orc" && o != m && o.Inst == 0 && !o.Boss && o.Kin == "bruto").Take(3).ToList(); Assert.Equal(3, l.Count);
        void K(int i) { var o = l[i % 3]; o.X = o.HomeX = p.X; o.Z = o.HomeZ = p.Z + 1.5; o.State = 2; o.AtkCd = 1e9; o.KinCd = 1e9; Kill(z, p, o); } // o monstro só entra em campo na hora de cair
        K(0); Assert.Equal(3, p.Imp); K(1); Assert.Equal(3, p.Imp); // teto por tempo: um ponto por segundo
        Run(z, 1.1); p.ImpHurt = true; K(2); Assert.Equal(3, p.Imp); Assert.False(p.ImpHurt); Run(z, 1.1); K(3); Assert.Equal(4, p.Imp); // apanhou desde o último abate: este não conta, o próximo sim
        for (int i = 4; i < 9; i++) { Run(z, 1.1); K(i); } Assert.Equal(Data.ImpMax, p.Imp); Assert.Equal(5, Data.ImpMax);
        p.FxSent = null; var fx = (object[][])Call(z, "EffectRows", p)!; var f = fx.Single(e => (string)e[0] == "impeto"); Assert.Equal(5, (int)f[2]); Assert.Equal(-1, Convert.ToDouble(f[1]));
    }
    [Fact] public void Impeto_cai_ao_apanhar_forte_e_zera_parado_ou_morto()
    {
        var (z, p, m) = Orc(); foreach (var o in z.Mobs) { o.Hp = 0; o.RespawnT = 1e9; }
        p.Imp = 4; p.FoughtT = z.Now; Call(z, "Wound", p, p.C.MaxHp * .05, m, ""); Assert.Equal(4, p.Imp); Assert.True(p.ImpHurt); // golpe fraco só suja o abate limpo
        p.Hp = p.C.MaxHp; Call(z, "Wound", p, Math.Ceiling(p.C.MaxHp * Data.ImpBig), m, ""); Assert.Equal(2, p.Imp); p.Hp = p.C.MaxHp; Call(z, "Wound", p, p.C.MaxHp * .5, m, ""); Assert.Equal(0, p.Imp); p.Hp = p.C.MaxHp; Call(z, "Wound", p, p.C.MaxHp * .5, m, ""); Assert.Equal(0, p.Imp);
        p.Hp = p.C.MaxHp; p.Imp = 3; p.FoughtT = z.Now; Run(z, Data.ImpIdle - .5, p); Assert.Equal(3, p.Imp); Run(z, .7, p); Assert.Equal(0, p.Imp); // oito segundos sem lutar
        p.Imp = 5; p.FoughtT = z.Now; Call(z, "Wound", p, p.C.MaxHp * 5, m, ""); Assert.True(p.Dead); z.Tick(.05); Assert.Equal(0, p.Imp); Assert.Equal(0, p.ImpFrac);
    }
    [Fact] public void Bonus_de_recurso_e_de_maestria_sao_aplicados_e_limitados()
    {
        (double Stam, double Mp, int Mst) Go(int imp)
        {
            var (z, p) = New("mage", 20); var m = z.Mobs.First(o => o.S.Id == "orc"); foreach (var o in z.Mobs) { o.Hp = 0; o.RespawnT = 1e9; } p.Stam = 0; p.Mp = 0; p.C.Mst.Clear();
            for (int i = 0; i < 40; i++) { p.Imp = imp; p.FoughtT = z.Now; z.Tick(.05); } var stam = p.Stam; var mp = p.Mp; m.Lv = p.C.Level;
            for (int i = 0; i < 200; i++) { p.Imp = imp; Call(z, "MstKilled", p, m, false, false); } return (stam, mp, p.C.Mst.Values.Max());
        }
        var a = Go(0); var b = Go(5); var c = Go(1); var over = Go(99); Assert.True(a.Stam > 5 && a.Mp > 1 && a.Mst >= 200);
        Assert.Equal(1.10, b.Stam / a.Stam, 3); Assert.Equal(1.10, b.Mp / a.Mp, 3); Assert.Equal(1.02, c.Stam / a.Stam, 3); Assert.InRange((double)b.Mst / a.Mst, 1.09, 1.1001); Assert.InRange((double)c.Mst / a.Mst, 1.015, 1.0201);
        Assert.Equal(b.Stam, over.Stam, 6); Assert.Equal(b.Mp, over.Mp, 6); Assert.Equal(b.Mst, over.Mst); Assert.Equal(.10, Data.ImpMax * Data.ImpStep, 6); // nunca passa de +10%
        // ímpeto não mexe no dano
        double Dmg(int imp) { var (z, p, m) = Orc(); double s = 0; for (int i = 0; i < 200; i++) { p.Imp = imp; s += Use(z, p, m, "basic_sword"); } return s; }
        Assert.Equal(Dmg(0), Dmg(5));
    }

    // ---------- trapaça ----------
    [Fact] public void Pedido_forjado_nao_abre_brecha_nem_sobe_impeto()
    {
        var (z, p, m) = Orc(); var far = z.Mobs.First(o => o.S.Id == "orc" && o != m && o.Inst == 0 && !o.Boss); far.Hp = far.MaxHp; far.X = CX + 300; far.Z = CZ;
        foreach (var w in new[] { "gap", "brecha", "opengap", "impeto", "imp", "kin", "errou", "cortou", "abalo", "sign", "chain" }) { Act(z, p, w, m.Id.ToString(), p.Id.ToString(), "3000"); Act(z, p, w, "5"); Act(z, p, w); }
        Assert.Equal(0, p.Imp); Assert.False(IsOpen(z, p, m)); Assert.Equal(0, Opened(p)); Use(z, p, m, "heavy_cleave"); Assert.Equal(0, Spent(p));
        // aparar repetido sem golpe chegando não abre nada; brecha aberta não se gasta em monstro fora de alcance
        for (int i = 0; i < 40; i++) { Act(z, p, "parry"); z.Tick(.05); } Assert.Equal(0, Opened(p)); Assert.Equal(0, p.Imp);
        Open(z, p, far); Assert.True(IsOpen(z, p, far)); p.Ev.Clear(); for (int i = 0; i < 5; i++) Use(z, p, far, "heavy_cleave"); Assert.Equal(0, Spent(p)); Assert.True(IsOpen(z, p, far)); Assert.Equal(0, p.Imp);
        // repetir o golpe na mesma janela: uma brecha, um ponto
        Open(z, p, m); for (int i = 0; i < 10; i++) Use(z, p, m, "heavy_cleave"); Assert.Equal(1, Spent(p)); Assert.Equal(1, p.Imp);
    }

    // ---------- medida: quanto rende jogar certo ----------
    [Fact] public void Responder_certo_rende_mais_rapido_mas_sem_exagero()
    {
        // mesma luta do teste de equilíbrio da v166 (herói sem equipamento contra o bando, 12 sementes): parado · responde sem brecha (v173) · responde com brecha (v174)
        var packs = new (string Camp, int Lv)[] { ("orcs", 12), ("necros", 17), ("trolls", 19) }; var log = ""; double all = 0, allOld = 0;
        foreach (var (camp, lv) in packs)
        {
            double still = 0, old = 0, now = 0, stillOld = 0; for (int s = 1; s <= 12; s++) { still += WorldV166Tests.Brawl(false, s, camp, lv).Secs; stillOld += WorldV166Tests.Brawl(false, s, camp, lv, false, true).Secs; old += WorldV166Tests.Brawl(false, s, camp, lv, true, true).Secs; now += WorldV166Tests.Brawl(false, s, camp, lv, true).Secs; }
            log += $"{camp}: parado {still / 12:0.0} s (v173 {stillOld / 12:0.0}), responde v173 {old / 12:0.0} s, v174 {now / 12:0.0} s => {still / now:0.00}x (era {stillOld / old:0.00}x); "; all += still / now / packs.Length; allOld += stillOld / old / packs.Length;
            Assert.True(now <= old * 1.02, log); Assert.True(still / now <= 1.30, log); // a brecha nunca atrasa, e nenhum bando passa de 30% mais rápido
        }
        log += $"média {all:0.00}x (era {allOld:0.00}x)"; Assert.True(all >= allOld && all <= 1.25, log); // rende mais do que rendia, e fica abaixo do teto combinado (25%)
        if (Environment.GetEnvironmentVariable("KIN_LOG") is not null) Console.WriteLine("testes GAP " + log);
    }
}
