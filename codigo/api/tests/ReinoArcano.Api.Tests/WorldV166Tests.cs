using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v166: monstros que exigem resposta. Cada família de monstro comum tem uma assinatura com aviso e com resposta (Zone.Families.cs).
public class WorldV166Tests
{
    private const double CX = 98, CZ = 24; // campo aberto, longe de parede
    private static readonly System.Reflection.BindingFlags Priv = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    private static (Zone Z, Player P) New(string cls = "warrior", int lv = 12, int seed = 7) { var z = new Zone(seed) { SkyFixed = "clear" }; var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(1, 1, "Heroi", c); z.Join(p); p.Hp = c.MaxHp; p.InvulnT = 0; p.X = p.LX = CX; p.Z = p.LZ = CZ; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; /* técnica já no posto máximo: o treino não muda a conta no meio do teste */ return (z, p); }
    // só ficam os monstros do teste, lado a lado no campo, já brigando com o herói
    private static List<Mob> Keep(Zone z, Func<Mob, bool> f, int n = 1, double gap = 2.2, double hp = 1e7)
    {
        var l = z.Mobs.Where(m => !m.Boss && m.Inst == 0 && f(m)).Take(n).ToList(); Assert.Equal(n, l.Count); foreach (var o in z.Mobs) if (!l.Contains(o)) { o.Hp = 0; o.RespawnT = 1e9; }
        for (int i = 0; i < l.Count; i++) { var m = l[i]; var a = i * Math.Tau / Math.Max(1, l.Count); m.X = m.HomeX = CX + Math.Sin(a) * gap; m.Z = m.HomeZ = CZ + Math.Cos(a) * gap; m.Yaw = a + Math.PI; if (hp > 0) m.MaxHp = m.Hp = hp; m.Threat[1] = 5; m.LeapCd = 1e9; m.State = 2; } return l;
    }
    private static void Run(Zone z, double sec, Player? keep = null) { for (double t = 0; t < sec - .001; t += .05) { if (keep is not null && !keep.Dead) keep.Hp = keep.C.MaxHp; z.Tick(.05); } }
    private static object[]? Kin(Player p, string what, int mob = 0) => p.Ev.FirstOrDefault(e => (string)e[0] == "kin" && (string)e[2] == what && (mob == 0 || (int)e[1] == mob));
    private static bool Said(Player p, string kind) => p.Ev.Any(e => (string)e[0] == kind);
    private static double HurtBy(Player p, Mob? m = null) => p.Ev.Where(e => (string)e[0] == "hurt" && (m is null || (int)e[2] == m.Id)).Sum(e => Convert.ToDouble(e[1]));
    private static int HurtN(Player p, Mob? m = null) => p.Ev.Count(e => (string)e[0] == "hurt" && (m is null || (int)e[2] == m.Id));
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static double Use(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = Math.Max(p.Mp, 60); var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); return hp - m.Hp; }
    private static void Kill(Zone z, Player p, Mob m) { m.Hp = 1; Use(z, p, m, p.C.Cls switch { "warrior" => "basic_sword", "archer" => "basic_arrow", "mage" => "slash", _ => "basic_shadow" }); Assert.False(m.Alive); }
    // o bruto do teste, pronto para armar o golpe pesado no próximo passo
    private static (Zone Z, Player P, Mob M) Brute(int lv = 12, string sp = "orc", string cls = "warrior") { var (z, p) = New(cls, lv); var m = Keep(z, o => o.S.Id == sp && o.Kin == "bruto")[0]; m.KinCd = 0; m.AtkCd = 0; return (z, p, m); }
    // roda até sair o aviso pedido; devolve o evento
    private static object[] Until(Zone z, Player p, string what, double max = 12) { for (double t = 0; t < max; t += .05) { p.Hp = p.C.MaxHp; z.Tick(.05); if (Kin(p, what) is { } e) return e; } Assert.True(false, "não saiu o aviso " + what); return []; }

    // ---------- tabela ----------
    [Fact] public void Toda_especie_comum_do_mundo_aberto_tem_familia_e_a_tabela_e_coerente()
    {
        var kins = Data.Kins.Select(k => k.Id).ToHashSet(); Assert.Equal(6, kins.Count);
        var none = Data.Mobs.Where(m => Data.KinsOf(m.Id).Length == 0).Select(m => m.Id).ToArray(); Assert.Equal("acid_slime", string.Join(",", none)); // a única que fica como era
        foreach (var (sp, k) in Data.Family) { Assert.True(Data.Mobs.Any(m => m.Id == sp), sp); Assert.True(k is "bruto" or "matilha", sp); } // as outras quatro vêm da função no bando
        foreach (var (sp, jobs) in Data.FamilyJobs) { Assert.True(Data.Mobs.Any(m => m.Id == sp), sp); Assert.False(Tactics.PackJobs.ContainsKey(sp), sp); foreach (var j in jobs) Assert.True(Tactics.Jobs.ContainsKey(j)); }
        foreach (var m in Data.Mobs) foreach (var k in Data.KinsOf(m.Id)) Assert.True(kins.Contains(k), k);
        foreach (var k in kins) Assert.True(Data.Mobs.Any(m => Data.KinsOf(m.Id).Contains(k)), k); // os seis arquétipos existem no mundo
        Assert.True(Data.BruteWind >= .8 && Data.ZoneFuse >= .8 && Tactics.HealCast >= .8); // nenhum especial com menos de 0,8 s de aviso
    }
    [Fact] public void So_os_acampamentos_do_mundo_aberto_ganham_assinatura()
    {
        var z = new Zone(7); Assert.True(z.Mobs.Count(m => m.Kin is not null) > 80);
        foreach (var m in z.Mobs) { if (m.Boss || m.S.Id == Data.Dummy) Assert.Null(m.Kin); else Assert.Equal(Data.KinOf(m.S.Id, m.Job), m.Kin); Assert.True(m.Kin is null || m.Inst == 0 && !m.Temp); }
        foreach (var k in Data.Kins) Assert.True(z.Mobs.Any(m => m.Kin == k.Id), k.Id);
        // o que nasce em masmorra, raide, invasão, caçada ou abismo passa por Spawn: sem assinatura
        var spawn = typeof(Zone).GetMethod("Spawn", Priv)!; var born = (Mob)spawn.Invoke(z, ["orc", CX, CZ, 12, 5, 1.0, 1.0, 1.0, null, "cripta"])!; Assert.Null(born.Kin);
        var wild = (Mob)spawn.Invoke(z, ["orc", CX, CZ, 12, 0, 1.0, 1.0, 1.0, null, "presa"])!; Assert.Null(wild.Kin);
        var cat = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); Assert.Contains("\"kin\":[\"bruto\",\"escudeiro\",\"curandeiro\"]", cat); // o bestiário recebe do servidor
    }
    [Fact] public void Chefe_e_masmorra_nao_foram_tocados()
    {
        var (z, p) = New("warrior", 40); var boss = z.Mobs.First(m => m.Boss && m.Camp.Id == "krag"); foreach (var o in z.Mobs) if (o != boss) { o.Hp = 0; o.RespawnT = 1e9; }
        boss.X = boss.HomeX = CX; boss.Z = boss.HomeZ = CZ + 2.5; boss.Threat[1] = 5; boss.MaxHp = boss.Hp = 1e8; boss.KinCd = 0; boss.ZoneCd = 0; var got = false; for (int i = 0; i < 600; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); got |= Said(p, "kin"); p.Ev.Clear(); }
        Assert.False(got); Assert.False(boss.Heavy); Assert.True(boss.ZoneT <= 0);
        // monstro de masmorra com função: apanha e trabalha como antes, sem aviso de família
        var spawn = typeof(Zone).GetMethod("Spawn", Priv)!; var m = (Mob)spawn.Invoke(z, ["orc", CX, CZ + 2.5, 12, 0, 1.0, 1.0, 1.0, null, "temp"])!; boss.Hp = 0; m.Job = "escudeiro"; m.MaxHp = m.Hp = 1e7; m.Threat[1] = 5; m.KinCd = 0;
        for (int i = 0; i < 400; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); got |= Said(p, "kin"); p.Ev.Clear(); } Assert.False(got); Assert.True(m.GuardDownT < 0);
    }

    // ---------- bruto ----------
    [Fact] public void Bruto_avisa_antes_e_o_golpe_pesado_doi_em_quem_fica()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; z.Tick(.05); var e = Kin(p, "bruto", m.Id); Assert.NotNull(e); Assert.True(m.Heavy && m.State == 3);
        var wind = Convert.ToDouble(e![3]); Assert.InRange(wind, 1.05, 1.15); Assert.True(Zone.Dist(Convert.ToDouble(e[4]), Convert.ToDouble(e[5]), p.X, p.Z) < Convert.ToDouble(e[6])); // o círculo do aviso cobre quem está na frente
        Run(z, wind - .1); Assert.Equal(0, HurtN(p)); Run(z, .2); Assert.Equal(1, HurtN(p)); var heavy = HurtBy(p); Assert.Null(Kin(p, "errou")); Assert.False(m.Fx.ContainsKey("expose"));
        // golpe comum do mesmo monstro, para comparar
        m.KinCd = 1e9; double sum = 0; var n = 0; p.Ev.Clear(); for (int i = 0; i < 400; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); } sum = HurtBy(p); n = HurtN(p); Assert.True(n > 8); Assert.InRange(heavy / (sum / n), Data.BruteMul * .8, Data.BruteMul * 1.25);
    }
    [Fact] public void Sair_da_frente_do_bruto_abre_a_guarda_dele()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; p.Stam = 50; z.Tick(.05); Assert.NotNull(Kin(p, "bruto")); Run(z, .5); z.Handle(p, new MoveCmd(CX + 7, CZ, 0)); Run(z, .75);
        Assert.Equal(0, HurtN(p)); var e = Kin(p, "errou", m.Id); Assert.NotNull(e); Assert.Equal(p.Id, (int)e![4]); Assert.True(m.Fx.ContainsKey("expose") && m.Fx["expose"].Until > z.Now + 1.5); Assert.True(m.AtkCd >= Data.BruteRest - .4); Assert.True(p.Stam > 60);
        var open = Use(z, p, m, "heavy_cleave"); Run(z, 2.2); Assert.False(m.Fx.ContainsKey("expose")); m.StunT = 5; double shut = 0; for (int i = 0; i < 30; i++) { shut += Use(z, p, m, "heavy_cleave"); m.ChainOf = null; } Assert.True(open > 0 && shut > 0); // a janela dura ~2 s e fecha sozinha
    }
    [Fact] public void Rolar_na_hora_tambem_escapa_do_bruto()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; z.Tick(.05); Run(z, .9); Act(z, p, "dodge"); Assert.True(p.InvulnT > 0); Run(z, .3); Assert.Equal(0, HurtN(p)); Assert.NotNull(Kin(p, "errou"));
    }
    [Fact] public void Aparar_o_golpe_pesado_quebra_a_guarda_e_doi_inteiro()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; z.Tick(.05); Run(z, .9); Act(z, p, "parry"); Assert.True(p.ParryT >= z.Now); Run(z, .25);
        Assert.False(Said(p, "parry")); Assert.Equal(1, HurtN(p)); var e = Kin(p, "quebrou", m.Id); Assert.NotNull(e); Assert.Equal(p.Id, (int)e![3]); Assert.True(Said(p, "stun")); Assert.True(p.StunImm > z.Now);
        // o golpe comum continua aparável
        m.KinCd = 1e9; p.Ev.Clear(); p.StunT = 0; var ok = false; for (int i = 0; i < 200 && !ok; i++) { p.Hp = p.C.MaxHp; if (m.State == 3 && m.WindT is > 0 and < .2) Act(z, p, "parry"); z.Tick(.05); ok = Said(p, "parry"); } Assert.True(ok);
    }
    [Fact] public void Muralha_e_escudo_nao_seguram_o_golpe_pesado()
    {
        double Heavy(string? buff, string cls) { double s = 0; for (int k = 0; k < 8; k++) { var (z, p, m) = Brute(12, "orc", cls); p.Z = CZ + .4; if (buff is not null) p.Buffs[buff] = 1e9; z.Tick(.05); Run(z, 1.2); Assert.Equal(1, HurtN(p)); if (buff is not null) Assert.NotNull(Kin(p, "quebrou")); s += HurtBy(p); z.Tick(.05); } return s / 8; }
        Assert.InRange(Heavy("wall", "warrior") / Heavy(null, "warrior"), .85, 1.18); Assert.InRange(Heavy("ward", "mage") / Heavy(null, "mage"), .85, 1.18);
        // golpe comum: a Muralha continua cortando
        double Plain(bool wall) { var (z, p, m) = Brute(); p.Z = CZ + .4; m.KinCd = 1e9; if (wall) p.Buffs["wall"] = 1e9; Run(z, 20, p); return HurtBy(p) / HurtN(p); }
        Assert.InRange(Plain(true) / Plain(false), .3, .5);
    }
    [Fact] public void Atordoar_o_bruto_cancela_o_golpe()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; z.Tick(.05); Assert.True(m.Heavy); Run(z, .4); m.StunT = 1.5; z.Tick(.05); Assert.False(m.Heavy); Assert.NotNull(Kin(p, "parou", m.Id)); Run(z, 1.2); Assert.Equal(0, HurtN(p));
    }

    // ---------- fichas e curva de entrada ----------
    [Theory]
    [InlineData(12, 2)]
    [InlineData(6, 1)]
    public void No_maximo_duas_fichas_por_heroi_e_uma_na_versao_branda(int lv, int max)
    {
        var (z, p) = New("warrior", lv); var l = Keep(z, o => o.S.Id == "orc" && o.Kin == "bruto", 4, 1.2); foreach (var m in l) { m.KinCd = 0; m.AtkCd = 0; } var top = 0; var total = 0;
        for (int i = 0; i < 400; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); top = Math.Max(top, l.Count(m => m.Heavy)); total += p.Ev.Count(e => (string)e[0] == "kin" && (string)e[2] == "bruto"); p.Ev.Clear(); }
        Assert.Equal(max, top); Assert.True(total >= 4); // todos acabam tendo a vez, mas nunca mais do que o limite de uma vez
        // cada herói tem as suas fichas
        if (lv < 12) return; var c2 = Character.FromJson(null, "mage"); c2.Level = 12; var q = new Player(2, 2, "Outro", c2); z.Join(q); q.InvulnT = 0; q.X = CX; q.Z = CZ; l[2].Threat[2] = 99; l[3].Threat[2] = 99; foreach (var m in l) { m.KinCd = 0; m.AtkCd = 0; m.Heavy = false; m.WindT = 0; } p.KinTok.Clear();
        top = 0; for (int i = 0; i < 30; i++) { p.Hp = p.C.MaxHp; q.Hp = q.C.MaxHp; z.Tick(.05); top = Math.Max(top, l.Count(m => m.Heavy)); } Assert.Equal(4, top);
    }
    [Fact] public void Heroi_novo_nao_ve_nada_disso_e_o_intermediario_ve_a_versao_branda()
    {
        var (z, p, m) = Brute(3); p.Z = CZ + .4; var got = false; for (int i = 0; i < 400; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); got |= Said(p, "kin"); m.KinCd = 0; p.Ev.Clear(); } Assert.False(got); Assert.Equal(0, z.KinLevel(m, p));
        (z, p, m) = Brute(6); p.Z = CZ + .4; Assert.Equal(1, z.KinLevel(m, p)); z.Tick(.05); var e = Kin(p, "bruto"); Assert.NotNull(e); var wind = Convert.ToDouble(e![3]); Assert.InRange(wind, Data.BruteWind * Data.KinMildWind - .02, Data.BruteWind * Data.KinMildWind + .02); Assert.True(m.KinCd >= Data.BruteCdMin * Data.KinMildCd - .1);
        Run(z, wind - .2); Act(z, p, "parry"); Run(z, .4); Assert.Equal(1, HurtN(p)); Assert.False(Said(p, "stun")); // brando: dói menos, não atordoa e volta mais devagar
        // monstro da região inicial é sempre brando, mesmo contra herói forte; mercenário não é alvo de especial
        (z, p, m) = Brute(30, "boar"); Assert.Equal(1, z.KinLevel(m, p)); (z, p, m) = Brute(30); Assert.Equal(2, z.KinLevel(m, p)); p.Brain = new Brain(); Assert.Equal(0, z.KinLevel(m, p));
        z.KinOff = true; p.Brain = null; Assert.Equal(0, z.KinLevel(m, p));
    }

    // ---------- matilha ----------
    [Fact] public void Matilha_sozinha_bate_fraco_e_junta_bate_forte()
    {
        double Avg(int n, bool off = false, bool fury = false)
        {
            var (z, p) = New(); z.KinOff = off; var l = Keep(z, o => o.S.Id == "spider" && o.Kin == "matilha", n, 2); if (fury) foreach (var m in l) m.FuryT = 1e9; p.Ev.Clear(); for (int i = 0; i < 800; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); } return HurtBy(p, l[0]) / HurtN(p, l[0]);
        }
        var plain = Avg(1, true); Assert.InRange(Avg(1) / plain, Data.PackAlone - .05, Data.PackAlone + .05); Assert.InRange(Avg(2) / plain, 1, 1.1); Assert.InRange(Avg(4) / plain, 1.28, 1.42); Assert.InRange(Avg(5) / plain, 1.28, 1.42); // teto: três parceiros
        Assert.InRange(Avg(1, false, true) / Avg(1), Data.PackFuryDmg - .07, Data.PackFuryDmg + .07);
    }
    [Fact] public void Matar_um_enfurece_os_outros_e_matar_dois_juntos_abala_o_bando()
    {
        var (z, p) = New(); var l = Keep(z, o => o.S.Id == "spider" && o.Kin == "matilha", 5, 2.5); z.Tick(.05); p.Ev.Clear(); Kill(z, p, l[0]);
        foreach (var m in l.Skip(1)) { Assert.True(m.FuryT > z.Now + 3); Assert.NotNull(Kin(p, "furia", m.Id)); } Assert.Null(Kin(p, "abalo"));
        // enfurecido: bate mais depressa
        var calm = Swings(false); var mad = Swings(true); Assert.True(mad > calm * 1.15, $"{mad} {calm}");
        Run(z, 2.5, p); p.Ev.Clear(); p.StunT = 0; Kill(z, p, l[1]); Assert.NotNull(Kin(p, "furia", l[2].Id)); Run(z, .5, p); p.Ev.Clear(); Kill(z, p, l[2]); // o segundo em menos de 2 s
        foreach (var m in l.Skip(3)) { Assert.True(m.FuryT < z.Now); Assert.True(m.SlowT > 2); Assert.NotNull(Kin(p, "abalo", m.Id)); } Assert.Null(Kin(p, "furia"));
        static int Swings(bool fury) { var (z, p) = New(); var m = Keep(z, o => o.S.Id == "spider" && o.Kin == "matilha")[0]; if (fury) m.FuryT = 1e9; Run(z, 30, p); return HurtN(p); }
    }

    // ---------- escaramuçador ----------
    [Fact] public void Escaramucador_recua_atira_e_cansa()
    {
        var (z, p) = New(); var m = Keep(z, o => o.S.Id == "goblin" && o.Kin == "escaramucador", 1, 6)[0]; Assert.Equal("atirador", m.Job); double x0 = m.X, z0 = m.Z, far = 0; object[]? tired = null;
        for (int i = 0; i < 400 && tired is null; i++) { p.Hp = p.C.MaxHp; double d = Zone.Dist(p.X, p.Z, m.X, m.Z), mx = m.X, mz = m.Z; p.X += (m.X - p.X) / d * (d - 5); p.Z += (m.Z - p.Z) / d * (d - 5); z.Tick(.05); far += Zone.Dist(mx, mz, m.X, m.Z); tired = Kin(p, "cansado", m.Id); }
        Assert.NotNull(tired); Assert.InRange(far, Data.SkirmRun - 1, Data.SkirmRun + 1); Assert.True(m.TiredT > z.Now + 3); Assert.True(Zone.Dist(m.X, m.Z, m.HomeX, m.HomeZ) < m.S.LeashR); // coleira
        double tx = m.X, tz = m.Z; p.Ev.Clear(); p.X = m.X; p.Z = m.Z + 3; Run(z, 3, p); Assert.Equal(tx, m.X); Assert.Equal(tz, m.Z); Assert.False(Said(p, "shot")); // parado e sem atirar: é a hora de chegar nele
        Run(z, 1.5, p); Assert.True(Zone.Dist(tx, tz, m.X, m.Z) > 1); // recuperou o fôlego e volta a fugir
        // herói novo: o atirador é o de antes, sem cansaço
        (z, p) = New("warrior", 3); m = Keep(z, o => o.S.Id == "goblin" && o.Kin == "escaramucador", 1, 6)[0]; for (int i = 0; i < 300; i++) { p.Hp = p.C.MaxHp; var d = Zone.Dist(p.X, p.Z, m.X, m.Z); p.X += (m.X - p.X) / d * (d - 5); p.Z += (m.Z - p.Z) / d * (d - 5); z.Tick(.05); } Assert.Null(Kin(p, "cansado")); Assert.True(m.TiredT < 0);
    }

    // ---------- curandeiro ----------
    [Fact] public void Golpe_forte_corta_a_cura_e_premia_quem_cortou()
    {
        var (z, p) = New(); var l = Keep(z, o => o.S.Id == "skeleton" && (o.Kin == "curandeiro" || o.Kin == "matilha"), 2, 3, 0); var h = l.First(o => o.Kin == "curandeiro"); var a = l.First(o => o != h); h.MaxHp = h.Hp = 1e6; a.MaxHp = 1000; a.Hp = 300; h.JobT = 0; p.InvulnT = 999;
        z.Tick(.05); Assert.True(h.CastT > 0); Assert.True(Tactics.HealCast >= .8); Use(z, p, h, "basic_sword"); Assert.True(h.CastT > 0); // golpe básico fraco não corta
        p.Mp = 40; p.Stam = 40; p.Ev.Clear(); Use(z, p, h, "heavy_cleave"); Assert.True(h.CastT <= 0); Assert.True(Said(p, "mcut")); var e = Kin(p, "cortou", h.Id); Assert.NotNull(e); Assert.Equal(p.Id, (int)e![3]);
        Assert.Equal(40 + Data.CutStam, p.Stam); Assert.True(p.Mp >= 60 + Data.CutMp); Assert.Equal(Tactics.HealCd, h.JobT); var hp = a.Hp; Run(z, 2); Assert.Equal(hp, a.Hp); // a cura não saiu, e a próxima demora o tempo inteiro
        // atordoar também corta, com o mesmo prêmio para quem bateu por último
        h.JobT = 0; h.CastT = 0; h.ShotT = 0; a.Hp = 300; z.Tick(.05); Assert.True(h.CastT > 0); Use(z, p, h, "basic_sword"); p.Ev.Clear(); p.Stam = 40; h.StunT = 1; z.Tick(.05); Assert.True(h.CastT <= 0); Assert.NotNull(Kin(p, "cortou", h.Id)); Assert.True(p.Stam >= 40 + Data.CutStam);
        // sem assinatura (masmorra), tudo como antes: corta, mas sem prêmio
        h.Kin = null; h.StunT = 0; h.JobT = 0; h.CastT = 0; a.Hp = 300; z.Tick(.05); z.Tick(.05); Assert.True(h.CastT > 0); p.Ev.Clear(); h.StunT = 1; z.Tick(.05); Assert.True(Said(p, "mcut")); Assert.Null(Kin(p, "cortou")); Assert.Equal(Tactics.HealCd * .6, h.JobT, 3);
    }

    // ---------- escudeiro ----------
    [Fact] public void A_guarda_do_escudeiro_abre_depois_do_golpe_dele_e_com_exposto()
    {
        var (z, p) = New(); var m = Keep(z, o => o.S.Id == "bandit" && o.Kin == "escudeiro")[0]; p.Z = CZ + .4; m.StunT = 0;
        double Hit(string sk = "basic_sword") { double s = 0; for (int i = 0; i < 40; i++) { m.Yaw = Math.Atan2(p.X - m.X, p.Z - m.Z); m.GuardHit = 0; s += Use(z, p, m, sk); } return s / 40; }
        p.InvulnT = 999; var shut = Hit(); m.GuardDownT = z.Now + 99; var open = Hit(); Assert.InRange(open / shut, 2.6, 4.2); m.GuardDownT = -9; // de frente, fechado, passa 30%
        Mark(z, p, m); var exposed = Hit(); Assert.InRange(exposed / shut, 3, 5); m.Fx.Clear(); Assert.InRange(Hit() / shut, .85, 1.15);
        // ele golpeia e fica aberto por 1,6 s
        p.InvulnT = 0; p.Ev.Clear(); for (int i = 0; i < 200 && HurtN(p) == 0; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); } Assert.Equal(1, HurtN(p)); var e = Kin(p, "aberta", m.Id); Assert.NotNull(e); Assert.Equal(Data.GuardOpenT, Convert.ToDouble(e![3])); Assert.InRange(m.GuardDownT - z.Now, 1.5, 1.61);
        p.InvulnT = 999; m.AtkCd = 99; Assert.InRange(Hit() / shut, 2.6, 4.2); Run(z, 1.7); m.AtkCd = 99; Assert.InRange(Hit() / shut, .85, 1.15); // fechou de novo
        // golpe forte aparado racha o escudo em dobro
        m.GuardHit = 0; m.Yaw = Math.Atan2(p.X - m.X, p.Z - m.Z); var got = Use(z, p, m, "heavy_cleave"); Assert.InRange(m.GuardHit / got, 4, 5.4); m.GuardHit = 0; got = Use(z, p, m, "basic_sword"); Assert.InRange(m.GuardHit / got, 2, 2.7);
        // sem assinatura (masmorra): a guarda não abre sozinha
        m.Kin = null; m.GuardDownT = z.Now + 99; Assert.InRange(Hit() / shut, .85, 1.15);
        static void Mark(Zone z, Player p, Mob m) => m.Fx["expose"] = (z.Now + 99, p.Id, p.C.Cls, 0, z.Now + 999);
    }

    // ---------- conjurador ----------
    private static (Zone Z, Player P, Mob M) Caster(string cls = "mage", int lv = 20) { var (z, p) = New(cls, lv); var m = Keep(z, o => o.S.Id == "necro" && o.Kin == "conjurador", 1, 14)[0]; m.ZoneCd = 0; m.AtkCd = 6; return (z, p, m); }
    [Fact] public void Conjurador_marca_o_chao_e_a_area_estoura_em_quem_fica()
    {
        var (z, p, m) = Caster(); z.Tick(.05); var e = Kin(p, "circulo", m.Id); Assert.NotNull(e); var fuse = Convert.ToDouble(e![3]); Assert.InRange(fuse, 1.25, 1.35); Assert.Equal(p.X, Convert.ToDouble(e[4]), 1); Assert.Equal(p.Z, Convert.ToDouble(e[5]), 1); Assert.Equal(Data.ZoneR, Convert.ToDouble(e[6]));
        double mx = m.X, mz = m.Z; Run(z, fuse - .1); Assert.Equal(0, HurtN(p)); Assert.Equal(3, m.State); Run(z, .2); Assert.Equal(1, HurtN(p)); Assert.Null(Kin(p, "escapou")); Assert.Equal(mx, m.X); Assert.Equal(mz, m.Z); // canta parado
        Assert.True(m.ZoneCd >= Data.ZoneCdMin - fuse - .3);
    }
    [Fact] public void Sair_do_circulo_escapa_e_devolve_folego()
    {
        var (z, p, m) = Caster(); z.Tick(.05); Assert.NotNull(Kin(p, "circulo")); p.Stam = 30; z.Handle(p, new MoveCmd(p.X + Data.ZoneR + 1.5, p.Z, 0)); m.AtkCd = 6; Run(z, 1.4); Assert.Equal(0, HurtN(p)); var e = Kin(p, "escapou", m.Id); Assert.NotNull(e); Assert.Equal(p.Id, (int)e![3]); Assert.True(p.Stam >= 30 + Data.ZoneStam);
    }
    [Fact] public void Atordoar_golpe_forte_ou_matar_cortam_o_circulo()
    {
        var (z, p, m) = Caster(); z.Tick(.05); Use(z, p, m, "slash"); Assert.True(m.ZoneT > 0); p.Ev.Clear(); m.StunT = 1; z.Tick(.05); Assert.True(m.ZoneT <= 0); var e = Kin(p, "cortou", m.Id); Assert.NotNull(e); Assert.Equal(p.Id, (int)e![3]); Run(z, 1.5); Assert.Equal(0, HurtN(p)); Assert.Null(Kin(p, "escapou"));
        (z, p, m) = Caster(); z.Tick(.05); p.Mp = 60; p.Stam = 40; p.Ev.Clear(); Use(z, p, m, "meteor"); Assert.True(m.ZoneT <= 0); Assert.NotNull(Kin(p, "cortou", m.Id)); Assert.Equal(40 + Data.CutStam, p.Stam); m.AtkCd = 6; Run(z, 1.5); Assert.Equal(0, HurtN(p));
        (z, p, m) = Caster(); z.Tick(.05); p.Ev.Clear(); Kill(z, p, m); Assert.NotNull(Kin(p, "cortou", m.Id)); Run(z, 1.5); Assert.Equal(0, HurtN(p));
        // herói novo: o conjurador só atira, como antes
        (z, p, m) = Caster("mage", 3); Run(z, 12, p); Assert.Null(Kin(p, "circulo"));
    }
    [Fact] public void Bruto_e_conjurador_dividem_as_mesmas_fichas()
    {
        var (z, p) = New("warrior", 20); var l = Keep(z, o => o.Kin == "conjurador" && o.S.Id == "necro", 4, 12); foreach (var m in l) { m.ZoneCd = 0; m.AtkCd = 6; } var top = 0;
        for (int i = 0; i < 60; i++) { p.Hp = p.C.MaxHp; z.Tick(.05); top = Math.Max(top, l.Count(m => m.ZoneT > 0)); } Assert.Equal(Data.KinTokens, top); Assert.True(p.KinTok.Count <= Data.KinTokens);
    }

    // ---------- o cliente não manda em nada disto ----------
    [Fact] public void O_jogo_nao_consegue_pedir_nem_cancelar_assinatura()
    {
        var (z, p, m) = Brute(); p.Z = CZ + .4; z.Tick(.05); Assert.True(m.Heavy);
        foreach (var w in new[] { "kin", "parou", "cortou", "errou", "escapou", "quebrou" }) Act(z, p, w, m.Id.ToString(), "1"); Assert.True(m.Heavy); // não existe pedido com esses nomes
        z.Handle(p, new MoveCmd(CX + 500, CZ, 0)); Assert.True(Math.Abs(p.X - CX) < 1); // "saí da frente" tem de caber nas pernas: teleporte é recusado e o golpe acerta
        for (int i = 0; i < 6; i++) { Act(z, p, "parry"); Run(z, .2); } Assert.Equal(1, HurtN(p)); Assert.Null(Kin(p, "errou"));
    }

    // ---------- equilíbrio ----------
    // herói parado batendo contra um bando misto: apanha bem mais do que antes (a meta é +40% a +80%)
    internal static (double Taken, double Secs) Brawl(bool off, int seed, string camp, int lv, bool smart = false, bool gapOff = false)
    {
        var z = new Zone(seed) { SkyFixed = "clear", KinOff = off, GapOff = gapOff }; var c = Character.FromJson(null, "warrior"); c.Level = lv; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; var p = new Player(1, 1, "Heroi", c); z.Join(p); p.InvulnT = 0;
        var l = z.Mobs.Where(m => m.Camp.Id == camp).Take(5).ToList(); foreach (var o in z.Mobs) if (!l.Contains(o)) { o.Hp = 0; o.RespawnT = 1e9; }
        for (int i = 0; i < l.Count; i++) { var a = i * Math.Tau / l.Count; l[i].X = l[i].HomeX = CX + Math.Sin(a) * 3; l[i].Z = l[i].HomeZ = CZ + Math.Cos(a) * 3; l[i].Threat[1] = 5; l[i].LeapCd = 1e9; l[i].RespawnT = 1e9; }
        p.X = p.LX = CX; p.Z = p.LZ = CZ; double taken = 0, t = 0, away = -1; Mob? first = null; var rings = new List<(double X, double Z, double R, double Until)>();
        for (; t < 240 && l.Any(m => m.Alive); t += .05)
        {
            var hp = p.Hp; z.Tick(.05); p.Dead = false; taken += Math.Max(0, hp - p.Hp); p.Hp = c.MaxHp; p.Mp = 100; foreach (var m in l) m.RespawnT = 1e9;
            if (smart) foreach (var e in p.Ev) // quem responde: sai do círculo avisado (sem pisar em outro) e volta; corta a cura com o golpe forte
            {
                if ((string)e[0] == "mcast") first = l.FirstOrDefault(m => m.Id == (int)e[1] && Zone.Dist(m.X, m.Z, p.X, p.Z) < 9);
                if ((string)e[0] != "kin" || (string)e[2] is not ("bruto" or "circulo")) continue; double x = Convert.ToDouble(e[4]), zz = Convert.ToDouble(e[5]), r = Convert.ToDouble(e[6]); var brute = (string)e[2] == "bruto"; rings.Add((x, zz, r + .6, z.Now + Convert.ToDouble(e[3]) + .15));
                if (Zone.Dist(p.X, p.Z, x, zz) > r + .5) continue; var goal = l.Where(m => m.Alive && !brute).OrderBy(m => Zone.Dist(m.X, m.Z, p.X, p.Z)).FirstOrDefault(); (double X, double Z)? best = null; var bd = 1e9;
                for (int k = 0; k < 12; k++) { double a = k * Math.Tau / 12, ex = x + Math.Sin(a) * (r + 1.2), ez = zz + Math.Cos(a) * (r + 1.2); if (rings.Any(q => Zone.Dist(ex, ez, q.X, q.Z) < q.R)) continue; var sc = goal is null ? Zone.Dist(ex, ez, p.X, p.Z) : Zone.Dist(ex, ez, goal.X, goal.Z); if (sc < bd) { bd = sc; best = (ex, ez); } }
                if (best is { } b) z.Handle(p, new MoveCmd(b.X, b.Z, 0)); if (brute) away = z.Now + Convert.ToDouble(e[3]) + .15;
            }
            rings.RemoveAll(q => q.Until < z.Now); p.Ev.Clear(); if (first is { Alive: false } || first is { CastT: <= 0 }) first = null;
            var tg = l.Where(m => m.Alive).OrderBy(m => Zone.Dist(m.X, m.Z, p.X, p.Z)).FirstOrDefault(); if (tg is null) break;
            if (z.Now >= away && Zone.Dist(tg.X, tg.Z, p.X, p.Z) is var far && far > 3) { var step = Math.Min(Data.RunBase * .05, far - 2.5); double nx = p.X + (tg.X - p.X) / far * step, nz = p.Z + (tg.Z - p.Z) / far * step; if (!rings.Any(q => Zone.Dist(nx, nz, q.X, q.Z) < q.R)) z.Handle(p, new MoveCmd(nx, nz, 0)); } // vai atrás de quem recua, no passo de quem corre
            foreach (var s in new[] { "heavy_cleave", "basic_sword" }) { if (z.Now < p.Ready.GetValueOrDefault(s)) continue; z.Handle(p, new CastCmd(s, 0)); z.Handle(p, new HitCmd([(s == "heavy_cleave" ? first ?? tg : tg).Id])); break; }
        }
        return (taken, t);
    }
    [Fact] public void Ficar_parado_batendo_custa_mais_caro_e_quem_responde_nao_demora_mais()
    {
        // (acampamento, nível do herói, o herói "esperto" do teste sabe responder a este bando?) · doze lutas de cada, herói sem equipamento no nível do bando
        var packs = new (string Camp, int Lv, bool Smart)[] { ("orcs", 12, true), ("cripta", 9, false), ("necros", 17, true), ("aranhas", 11, false), ("trolls", 19, true), ("goblins", 8, false) }; double mean = 0; var log = "";
        foreach (var (camp, lv, smart) in packs)
        {
            double on = 0, off = 0, ton = 0, toff = 0, sm = 0, tsm = 0; for (int s = 1; s <= 12; s++) { var a = Brawl(false, s, camp, lv); var b = Brawl(true, s, camp, lv); on += a.Taken; off += b.Taken; ton += a.Secs; toff += b.Secs; if (smart) { var g = Brawl(false, s, camp, lv, true); sm += g.Taken; tsm += g.Secs; } }
            log += $"{camp}: parado x{on / off:0.00}" + (smart ? $", responde x{sm / off:0.00}, tempo {toff / 12:0.0} -> {tsm / 12:0.0} s; " : "; "); mean += on / off / packs.Length;
            Assert.True(on / off >= 1.05 && on / off <= 1.9, log); // parado: sempre pior do que antes, nunca o dobro
            if (smart) { Assert.True(sm < on * .85, log); Assert.True(sm <= off * 1.05, log); Assert.True(tsm <= toff * 1.08, log); } // quem responde apanha menos do que o parado, não mais do que antes, e mata no mesmo tempo
        }
        Assert.True(mean is >= 1.25 and <= 1.8, log);
        if (Environment.GetEnvironmentVariable("KIN_LOG") is not null) Console.WriteLine("testes KIN " + log);
    }
}
