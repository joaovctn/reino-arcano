using System.Reflection;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v170: terra de risco. O que se apanha lá dentro fica numa sacola à parte até sair a pé ou guardar na fogueira; cair deixa a sacola no chão por 5 minutos.
// Caso feliz, limites e as trapaças: morrer duas vezes, desconectar, trocar de personagem, guardar de longe, pegar o espólio de outro,
// presentear/fabricar/consertar com material em risco, puxar o monstro para fora e sumir de lá sem ser andando.
public class WorldV170Tests
{
    private const BindingFlags Priv = BindingFlags.NonPublic | BindingFlags.Instance;
    private static readonly RiskArea Ronda = Data.RiskById["ronda"];
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0, Character? c = null) { c ??= Character.FromJson(null, cls); if (c.Level == 1) c.Level = lv; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double sec, params Player[] keep) { for (double t = 0; t < sec - .001; t += .05) { foreach (var k in keep) if (!k.Dead) { k.Hp = k.C.MaxHp; k.HurtT = 99; } z.Tick(.05); } }
    private static void Cast(Zone z, Player p, Mob m) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static List<object[]> Risk(Player p, string what) => p.Ev.Where(e => (string)e[0] == "risk" && (string)e[1] == what).ToList();
    private static bool Heard(Player p, string part) => Ev(p, "msg").Any(e => ((string)e[1]).Contains(part));
    private static int Mat(Player p, string k) => p.C.Mats.GetValueOrDefault(k);
    private static int AtRisk(Player p, string k) => p.C.RiskMats.GetValueOrDefault(k);
    private static object? Call(Zone z, string name, params object?[] a) => typeof(Zone).GetMethod(name, Priv)!.Invoke(z, a);
    private static void Put(Zone z, Player p, double x, double zz) { p.X = p.LX = x; p.Z = p.LZ = zz; z.Tick(.05); }
    // anda em linha reta, em passos que pernas dão
    private static void Walk(Zone z, Player p, double x, double zz) { for (int i = 0; i < 400 && Zone.Dist(p.X, p.Z, x, zz) > .01; i++) { var d = Zone.Dist(p.X, p.Z, x, zz); var k = Math.Min(1, 8 / d); p.X += (x - p.X) * k; p.Z += (zz - p.Z) * k; p.LX = p.X; p.LZ = p.Z; if (!p.Dead) { p.Hp = p.C.MaxHp; p.HurtT = 99; } z.Tick(.05); } }
    /// <summary>O mundo só com UM Guarda Sem Rosto da Ronda, e o herói (nível 30) parado no meio da terra de risco, ao lado dele.</summary>
    private static (Zone Z, Player P, Mob M) Inside(int seed = 7, string area = "ronda", int lv = 30)
    {
        var a = Data.RiskById[area]; var z = new Zone(seed) { SkyFixed = "clear", ClockFixed = 1_000_000 }; var m = z.Mobs.First(o => o.Risk == area && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, "warrior", lv); p.X = p.LX = a.X - a.R - 20; p.Z = p.LZ = a.Z; z.Tick(.05); Walk(z, p, a.X, a.Z); m.X = m.HomeX = a.X; m.Z = m.HomeZ = a.Z + 2.2; Again(m, p); p.Ev.Clear(); return (z, p, m);
    }
    private static void Again(Mob m, Player p) { m.Hp = m.MaxHp = 1; m.Threat.Clear(); m.Threat[p.Id] = 100; m.ArmBy.Clear(); m.State = 2; m.RespawnT = 1e9; }
    private static void Kill(Zone z, Player p, Mob m, int n) { for (int i = 0; i < n; i++) { Again(m, p); Cast(z, p, m); Assert.False(m.Alive); p.C.Bag.Clear(); } }
    private static void Die(Zone z, Player p, Mob m) { p.InvulnT = 0; Call(z, "Wound", p, 1e9, m, "golpe"); Assert.True(p.Dead); }
    private static void Rise(Zone z, Player p) { z.Handle(p, new RespawnCmd()); Assert.False(p.Dead); }
    private static void Bag(Player p, int lodo = 12, int mascara = 3, long gold = 340) { p.C.RiskMats["lodo"] = lodo; if (mascara > 0) p.C.RiskMats["mascara"] = mascara; p.C.RiskGold = gold; }
    private static long Total(Player p, string k) => Mat(p, k) + AtRisk(p, k) + (p.C.Spoil?.Mats.GetValueOrDefault(k) ?? 0);
    private static long AllGold(Player p) => p.C.Gold + p.C.RiskGold + (p.C.Spoil?.Gold ?? 0);

    // ---------- dados ----------
    [Fact] public void Tres_terras_de_risco_em_areas_que_ja_existem_uma_delas_no_Pantano()
    {
        Assert.Equal(3, Data.RiskAreas.Length); Assert.Equal("28,28", string.Join(",", Data.RiskLv["ronda"])); Assert.Equal("68,76", string.Join(",", Data.RiskLv["ninho"])); Assert.Equal("101,107", string.Join(",", Data.RiskLv["grande"]));
        foreach (var a in Data.RiskAreas)
        {
            Assert.Equal(a.Region, Data.RegionOf(a.X, a.Z)); Assert.True(Data.Regions.Any(r => r.Id == a.Region)); var camps = Data.Camps.Where(c => Data.RiskOfCamp(c) == a).ToArray(); Assert.NotEmpty(camps);
            foreach (var c in camps) Assert.True(Zone.Dist(c.X, c.Z, a.X, a.Z) + c.R <= a.R + .01, c.Id + " sai da área"); // o acampamento cabe inteiro: monstro de risco não nasce do lado de fora
            // nenhum chefe, nenhum refúgio e nenhum acampamento de fora encostado na borda (com a folga da saída)
            foreach (var c in Data.Camps.Where(c => Data.RiskOfCamp(c) != a)) Assert.True(Zone.Dist(c.X, c.Z, a.X, a.Z) > a.R + Data.RiskHyst + (c.BossName is null ? c.R : 0), c.Id + " encosta em " + a.Id);
            for (double t = 0; t < Math.Tau; t += .1) for (double r = 0; r <= a.R + Data.RiskHyst; r += 4) Assert.False(Data.InHaven(a.X + Math.Cos(t) * r, a.Z + Math.Sin(t) * r));
            if (a.Region != "ceu") Assert.True(Math.Abs(a.X) + a.R + Data.RiskHyst < Data.Edge && Math.Abs(a.Z) + a.R + Data.RiskHyst < Data.Edge); else Assert.Contains(Data.Isles, i => i.X == a.X && i.Z == a.Z && i.R == a.R); // no céu, a área é a ilha inteira
            // o material que só existe ali: marcado, fora da tabela de queda comum, e pedido pela receita de topo da faixa
            var d = Data.MatDef[a.Mat]; Assert.True(d.Risk && d.Boss is null); Assert.False(Data.MatOf.Values.Contains(a.Mat)); Assert.True(d.From.Length > 0 && d.From.All(s => camps.Any(c => c.Mob == s)));
            var fam = Data.TopFams.Single(f => f.Risk == a.Mat); Assert.Equal(Data.TopRisk, Data.Recipes.Single(r => r.Id == fam.Weapon).Cost[a.Mat]); Assert.Equal(Data.TopRisk, Data.Recipes.Single(r => r.Id == fam.Armor).Cost[a.Mat]);
            Assert.InRange(Data.Items[fam.Weapon].Lv, Data.RiskLv[a.Id][0] - 8, Data.RiskLv[a.Id][1]); // a peça é da faixa de quem consegue caçar ali
        }
        Assert.Equal(3, Data.MatDefs.Count(m => m.Risk)); Assert.Equal(3, Data.TopFams.Count(f => f.Risk is not null)); Assert.Equal(12, Data.TopRisk);
        Assert.Equal(Data.Mats.Count, Data.Mats.Values.Select(m => m.Icon).Distinct().Count());
        Assert.True(Data.RiskMatChance > Data.MatChance && Data.RiskOnlyChance > 0 && Data.RiskHpK is > 1 and <= 1.3 && Data.RiskDmgK is > 1 and <= 1.2);
    }
    [Fact] public void Monstros_de_la_sao_mais_duros_e_a_assinatura_vale_em_forca_total()
    {
        var z = new Zone(7); var g = z.Mobs.First(m => m.Camp.Id == "guardas" && m.Job is null); var s = Data.MobById["kingsguard"]; Assert.Equal("ronda", g.Risk);
        Assert.Equal(Math.Round(Math.Round(s.Hp * Data.WildHp(28)) * Data.RiskHpK), g.MaxHp); Assert.Equal(s.Dmg * Data.WildDmg(28) * Data.RiskDmgK, g.Dmg, 6);
        // vizinhos de fora e o chefe do Pântano não mudam
        var out1 = z.Mobs.First(m => m.Camp.Id == "afogados" && m.Job is null); Assert.Null(out1.Risk); Assert.Equal(Math.Round(Data.MobById["drowned"].Hp * Data.WildHp(21)), out1.MaxHp); Assert.True(z.Mobs.Where(m => m.Camp.Id == "bruxas").All(m => m.Risk is null)); Assert.Null(z.Mobs.First(m => m.Camp.Id == "morvane").Risk); Assert.Null(z.Mobs.First(m => m.Camp.Id == "azhurel").Risk);
        Assert.Equal(z.Mobs.Count(m => m.Risk is not null), Data.Camps.Where(c => Data.RiskOfCamp(c) is not null).Sum(c => c.Count));
        // herói de nível 5 teria a versão branda em qualquer outro lugar; em terra de risco é cheia
        var low = Add(z, 9, "warrior", 5); var kin = z.Mobs.First(m => m.Risk is not null && m.Kin is not null); Assert.Equal(2, z.KinLevel(kin, low)); var wolf = z.Mobs.First(m => m.Risk is null && m.Kin is not null && m.Lv >= Data.KinMobLv); Assert.Equal(1, z.KinLevel(wolf, low));
    }
    [Fact] public void Catalogo_manda_as_areas_para_o_mapa_e_os_numeros_para_a_tela()
    {
        var j = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); var risk = System.Text.Json.JsonDocument.Parse(j).RootElement.GetProperty("risk");
        Assert.Equal(3, risk.GetProperty("areas").GetArrayLength()); var a = risk.GetProperty("areas")[0]; Assert.Equal("ronda", a.GetProperty("Id").GetString()); Assert.Equal(842, a.GetProperty("X").GetDouble()); Assert.Equal(44, a.GetProperty("R").GetDouble()); Assert.Equal(28, a.GetProperty("lv")[0].GetInt32()); Assert.Equal("mascara", a.GetProperty("Mat").GetString());
        Assert.Equal(6, risk.GetProperty("hyst").GetDouble()); Assert.Equal(300, risk.GetProperty("spoilSecs").GetInt32()); Assert.Equal(6, risk.GetProperty("stashT").GetDouble()); Assert.Equal(.6, risk.GetProperty("matChance").GetDouble());
        var src = System.Text.Json.JsonDocument.Parse(j).RootElement.GetProperty("forja").GetProperty("src"); Assert.True(src.GetProperty("mascara").GetProperty("risk").GetBoolean()); Assert.Equal("A Ronda dos Afogados", src.GetProperty("mascara").GetProperty("area").GetString()); Assert.False(src.GetProperty("lodo").GetProperty("risk").GetBoolean());
    }

    // ---------- entrar e sair ----------
    [Fact] public void Cruzar_a_fronteira_avisa_uma_vez_e_andar_na_borda_nao_repete()
    {
        var z = new Zone(7) { ClockFixed = 1_000_000 }; var p = Add(z, 1); foreach (var o in z.Mobs) { o.Hp = 0; o.RespawnT = 1e9; }
        Put(z, p, Ronda.X - Ronda.R - 10, Ronda.Z); Assert.Equal("", p.C.Risk); Assert.Empty(Ev(p, "risk"));
        Walk(z, p, Ronda.X - Ronda.R + 1, Ronda.Z); Assert.Equal("ronda", p.C.Risk); Assert.Equal("ronda", (string)Risk(p, "in").Single()[2]);
        // vai e volta em cima da linha, dez vezes: um aviso só, incursão sempre aberta
        for (int i = 0; i < 10; i++) { Walk(z, p, Ronda.X - Ronda.R - Data.RiskHyst + 1, Ronda.Z); Walk(z, p, Ronda.X - Ronda.R + 1, Ronda.Z); }
        Assert.Equal(1, Risk(p, "in").Count); Assert.Empty(Risk(p, "out")); Assert.Equal("ronda", p.C.Risk);
        Assert.Contains(z.EffectsForTest(p), e => e == "risco");
        // passou da folga: saiu. E entrar de novo avisa de novo
        Walk(z, p, Ronda.X - Ronda.R - Data.RiskHyst - 2, Ronda.Z); Assert.Equal("", p.C.Risk); Assert.Equal(1, Risk(p, "out").Count); Assert.False(z.EffectsForTest(p).Contains("risco"));
        Walk(z, p, Ronda.X - Ronda.R + 2, Ronda.Z); Assert.Equal(2, Risk(p, "in").Count);
        // mercenário e herói em masmorra não abrem incursão
        var bot = Add(z, 2); bot.Brain = new Brain(); Put(z, bot, Ronda.X, Ronda.Z); Assert.Equal("", bot.C.Risk);
    }
    [Fact] public void O_que_se_apanha_la_dentro_vai_para_a_sacola_e_nao_para_a_mochila()
    {
        var (z, p, m) = Inside(); p.C.Mats["lodo"] = 5; p.C.Gold = 1000; Kill(z, p, m, 400);
        int lodo = AtRisk(p, "lodo"), masc = AtRisk(p, "mascara"); Assert.InRange(lodo, 400 * .5, 400 * .7); Assert.InRange(masc, 400 * .13, 400 * .27); // 60% e 20%
        Assert.Equal(5, Mat(p, "lodo")); Assert.Equal(0, Mat(p, "mascara")); Assert.Equal(1000, p.C.Gold); Assert.True(p.C.RiskGold > 0); // nada disso é dele ainda
        p.Ev.Clear(); var g0 = p.C.RiskGold; Kill(z, p, m, 1); Assert.Equal(p.C.RiskGold - g0, Convert.ToInt64(Ev(p, "gold").Single()[1])); lodo = AtRisk(p, "lodo"); masc = AtRisk(p, "mascara"); // o aviso de ouro do abate é o mesmo de sempre; o ouro é que vai para a sacola
        // XP, abates e itens são dele na hora: só material e ouro de abate ficam em risco
        Assert.True(p.C.Kills >= 400 && (p.C.Xp > 0 || p.C.Level > 30));
        var me = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(z.Me(p))).RootElement.GetProperty("risk");
        Assert.Equal("ronda", me.GetProperty("area").GetString()); Assert.Equal(lodo + masc, me.GetProperty("n").GetInt32()); Assert.Equal(p.C.RiskGold, me.GetProperty("gold").GetInt64()); Assert.Equal(lodo, me.GetProperty("mats").GetProperty("lodo").GetInt32());
        // prêmio que não é do campo (missão, correio, reciclagem) nunca entra em risco, mesmo lá dentro
        Call(z, "AddMat", p, "essencia", 7, false); Assert.Equal(7, Mat(p, "essencia")); Assert.Equal(0, AtRisk(p, "essencia"));
        // o limite de 999 conta mochila + sacola
        p.C.Mats["gelo"] = 990; Assert.Equal(9, Call(z, "AddMat", p, "gelo", 50, true)); Assert.Equal(9, AtRisk(p, "gelo")); Assert.Equal(0, Call(z, "AddMat", p, "gelo", 1, false));
    }
    [Fact] public void Puxar_o_monstro_para_fora_rende_o_de_sempre()
    {
        var (z, p, m) = Inside(); Walk(z, p, Ronda.X - Ronda.R - 12, Ronda.Z); Assert.Equal("", p.C.Risk); m.X = m.HomeX = p.X; m.Z = m.HomeZ = p.Z + 2.2; p.Ev.Clear(); p.C.Gold = 0;
        Kill(z, p, m, 400); Assert.Equal(0, Mat(p, "mascara") + AtRisk(p, "mascara")); Assert.InRange(Mat(p, "lodo"), 400 * .22, 400 * .38); Assert.Empty(p.C.RiskMats); Assert.Equal(0, p.C.RiskGold); Assert.True(p.C.Gold > 0);
        // e o contrário: monstro de FORA morto lá dentro não ganha a queda dobrada nem o material de risco (mas o que cair fica em risco)
        var (z2, p2, _) = Inside(8); var hag = z2.Mobs.First(o => o.Camp.Id == "bruxas"); hag.X = hag.HomeX = p2.X; hag.Z = hag.HomeZ = p2.Z + 2.2; Kill(z2, p2, hag, 400);
        Assert.Equal(0, AtRisk(p2, "mascara")); Assert.InRange(AtRisk(p2, "lodo"), 400 * .22, 400 * .38); Assert.Equal(0, Mat(p2, "lodo"));
    }
    [Fact] public void Sair_a_pe_guarda_tudo()
    {
        var (z, p, m) = Inside(); p.C.Mats["lodo"] = 5; p.C.Gold = 1000; Bag(p); p.Ev.Clear();
        Walk(z, p, Ronda.X + Ronda.R + Data.RiskHyst + 3, Ronda.Z);
        Assert.Equal("", p.C.Risk); Assert.Equal(17, Mat(p, "lodo")); Assert.Equal(3, Mat(p, "mascara")); Assert.Equal(1340, p.C.Gold); Assert.Empty(p.C.RiskMats); Assert.Equal(0, p.C.RiskGold); Assert.Null(p.C.Spoil);
        var e = Risk(p, "out").Single(); Assert.Equal(15, (int)e[3]); Assert.Equal(340L, (long)e[4]);
        // sair de novo não guarda de novo
        Walk(z, p, Ronda.X + Ronda.R + 40, Ronda.Z); Assert.Equal(17, Mat(p, "lodo")); Assert.Equal(1340, p.C.Gold); Assert.Equal(1, Risk(p, "out").Count);
    }

    // ---------- cair ----------
    [Fact] public void Cair_deixa_a_sacola_inteira_no_chao_e_nada_do_que_ja_era_dele()
    {
        var (z, p, m) = Inside(); p.C.Mats["lodo"] = 5; p.C.Gold = 1000; Bag(p); p.C.Bag.Add(new BagItem { Uid = "b1", Id = "arma_runica" }); var worn = new BagItem { Uid = "w1", Id = "couraca_aco" }; p.C.Eq["Armor"] = worn; int xp = p.C.Xp; p.Ev.Clear();
        double x = p.X, zz = p.Z; Die(z, p, m);
        var s = p.C.Spoil!; Assert.Equal("ronda", s.Area); Assert.Equal(12, s.Mats["lodo"]); Assert.Equal(3, s.Mats["mascara"]); Assert.Equal(340, s.Gold); Assert.Equal(Math.Round(x, 1), s.X); Assert.Equal(Math.Round(zz, 1), s.Z); Assert.Equal(z.Clock + Data.RiskSpoilSecs, s.Until);
        Assert.Equal("", p.C.Risk); Assert.Empty(p.C.RiskMats); Assert.Equal(0, p.C.RiskGold);
        Assert.Equal(5, Mat(p, "lodo")); Assert.Equal(1000, p.C.Gold); Assert.Equal("arma_runica", p.C.Bag.Single().Id); Assert.Same(worn, p.C.Eq["Armor"]); Assert.Equal(xp, p.C.Xp); // equipamento, itens, ouro e material de antes: intactos
        Assert.Equal(Data.DurDeath, worn.Wear); // morrer ali gasta durabilidade normalmente (parte 4)
        // a tela sabe ANTES do "você caiu": quantos materiais, quanto ouro e quanto tempo
        var names = p.Ev.Select(e => (string)e[0]).ToList(); Assert.True(names.IndexOf("risk") >= 0 && names.IndexOf("risk") < names.IndexOf("dead"));
        var f = Risk(p, "fell").Single(); Assert.Equal(15, (int)f[3]); Assert.Equal(340L, (long)f[4]); Assert.Equal(300, (int)f[5]); Assert.Equal("dead", (string)f[6]);
        var me = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(z.Me(p))).RootElement.GetProperty("risk").GetProperty("spoil"); Assert.Equal(15, me.GetProperty("n").GetInt32()); Assert.Equal(300, me.GetProperty("left").GetInt64()); Assert.Equal(s.X, me.GetProperty("x").GetDouble());
        Assert.Contains(z.EffectsForTest(p), e => e == "espolio"); Assert.False(z.EffectsForTest(p).Contains("risco")); // a contagem do prazo fica na fileira de efeitos
        // cair fora de terra de risco não cria espólio nenhum
        var (z2, p2, m2) = Inside(9); Walk(z2, p2, Ronda.X - Ronda.R - 30, Ronda.Z); p2.C.Mats["lodo"] = 9; Die(z2, p2, m2); Assert.Null(p2.C.Spoil); Assert.Equal(9, Mat(p2, "lodo"));
    }
    [Fact] public void Voltar_e_pegar_devolve_para_a_sacola_e_sair_a_pe_guarda()
    {
        var (z, p, m) = Inside(); Bag(p); p.C.Gold = 1000; Die(z, p, m); var s = p.C.Spoil!; p.C.Gold = 100_000; z.Handle(p, new RespawnCmd(true)); Assert.True(p.Dead); Assert.True(Heard(p, "não dá para renascer perto")); Assert.Equal(100_000, p.C.Gold); p.C.Gold = 1000; /* o ouro não compra a volta para cima do espólio */ Rise(z, p); p.Ev.Clear();
        Assert.True(Zone.Dist(p.X, p.Z, Data.BogX, Data.BogZ) < 1); // acorda nas Palafitas, com a incursão fechada
        // de longe, o pedido não pega nada (nem cinco vezes, nem dizendo que é "dono")
        for (int i = 0; i < 5; i++) { Act(z, p, "risk", "take"); Act(z, p, "risk", "take", "1"); Act(z, p, "risk", "take", "999"); }
        Assert.NotNull(p.C.Spoil); Assert.Empty(p.C.RiskMats); Assert.True(Heard(p, "mais perto"));
        Walk(z, p, s.X + Data.RiskTakeR + 2, s.Z); Act(z, p, "risk", "take"); Assert.NotNull(p.C.Spoil); // a 7 m ainda não
        Walk(z, p, s.X + 2, s.Z); Assert.Equal("ronda", p.C.Risk); Act(z, p, "risk", "take");
        Assert.Null(p.C.Spoil); Assert.Equal(12, AtRisk(p, "lodo")); Assert.Equal(3, AtRisk(p, "mascara")); Assert.Equal(340, p.C.RiskGold); Assert.Equal(0, Mat(p, "lodo")); Assert.Equal(1000, p.C.Gold); // voltou para a SACOLA: ainda em risco
        var t = Risk(p, "took").Single(); Assert.Equal(15, (int)t[3]); Assert.Equal(340L, (long)t[4]);
        for (int i = 0; i < 5; i++) Act(z, p, "risk", "take"); Assert.Equal(12, AtRisk(p, "lodo")); Assert.Equal(340, p.C.RiskGold); // pegar de novo não acha nada
        Walk(z, p, Ronda.X + Ronda.R + 10, Ronda.Z); Assert.Equal(12, Mat(p, "lodo")); Assert.Equal(3, Mat(p, "mascara")); Assert.Equal(1340, p.C.Gold); Assert.Equal(12, Total(p, "lodo")); Assert.Equal(1340, AllGold(p));
    }
    [Fact] public void Espolio_some_depois_de_cinco_minutos_de_relogio()
    {
        var (z, p, m) = Inside(); Bag(p); p.C.Gold = 1000; Die(z, p, m); Rise(z, p); p.Ev.Clear();
        z.ClockFixed += Data.RiskSpoilSecs - 2; Run(z, 1.5, p); Assert.NotNull(p.C.Spoil); Assert.Empty(Risk(p, "gone"));
        z.ClockFixed += 3; Run(z, 1.5, p); Assert.Null(p.C.Spoil); Assert.Equal(1, Risk(p, "gone").Count);
        Assert.Equal(0, Total(p, "lodo")); Assert.Equal(1000, AllGold(p)); // perdeu o que estava em risco, e só isso
        // pedido em cima do lugar, depois de sumir: nada
        Walk(z, p, Ronda.X, Ronda.Z); Act(z, p, "risk", "take"); Assert.Empty(p.C.RiskMats);
        // expirado mas ainda não varrido (o pedido chega no mesmo instante): também não pega
        var (z2, p2, m2) = Inside(8); Bag(p2); Die(z2, p2, m2); var s = p2.C.Spoil!; Rise(z2, p2); Walk(z2, p2, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z2, p2, s.X + 1, s.Z); p2.RiskT = 99; z2.ClockFixed += Data.RiskSpoilSecs; Act(z2, p2, "risk", "take"); Assert.Null(p2.C.Spoil); Assert.Empty(p2.C.RiskMats);
    }
    [Fact] public void Cair_duas_vezes_nao_duplica_o_novo_espolio_toma_o_lugar_do_antigo()
    {
        var (z, p, m) = Inside(); Bag(p, 12, 3, 340); Die(z, p, m); var first = p.C.Spoil!; Rise(z, p);
        // volta e cai de novo de sacola VAZIA: o espólio antigo fica onde está, com o mesmo prazo
        Walk(z, p, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z, p, Ronda.X - 10, Ronda.Z); z.ClockFixed += 60; Die(z, p, m); Assert.Same(first, p.C.Spoil); Assert.Equal(12, first.Mats["lodo"]); Assert.Equal(1_000_000 + Data.RiskSpoilSecs, first.Until); Rise(z, p);
        // volta, apanha mais um pouco SEM pegar o antigo, e cai: fica só o novo
        Walk(z, p, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z, p, Ronda.X + 10, Ronda.Z); Bag(p, 4, 0, 50); p.Ev.Clear(); Die(z, p, m);
        var second = p.C.Spoil!; Assert.False(ReferenceEquals(first, second)); Assert.Equal(4, second.Mats["lodo"]); Assert.False(second.Mats.ContainsKey("mascara")); Assert.Equal(50, second.Gold); Assert.Equal(1, (int)Risk(p, "fell").Single()[7]); // a tela avisa que o antigo sumiu
        Assert.Equal(4, Total(p, "lodo")); Assert.Equal(p.C.Gold + 50, AllGold(p));
        // morrer dez vezes seguidas sem se levantar do chão não muda nada
        for (int i = 0; i < 10; i++) Call(z, "Wound", p, 1e9, m, "golpe"); Assert.Same(second, p.C.Spoil); Assert.Equal(4, Total(p, "lodo"));
    }
    [Fact] public void Espolio_de_outro_ninguem_pega_nem_o_outro_personagem_da_mesma_conta()
    {
        var (z, a, m) = Inside(); Bag(a); Die(z, a, m); var s = a.C.Spoil!;
        var b = Add(z, 2); Put(z, b, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z, b, s.X + 1, s.Z); b.Ev.Clear();
        Act(z, b, "risk", "take"); Act(z, b, "risk", "take", "1"); Act(z, b, "risk", "take", "-1"); Act(z, b, "risk", "take", "abc");
        Assert.Same(s, a.C.Spoil); Assert.Empty(b.C.RiskMats); Assert.Equal(0, b.C.RiskGold); Assert.Equal(0, Mat(b, "lodo"));
        // trocar de personagem: o mago da MESMA conta entra no lugar do guerreiro e também não pega
        z.Leave(a.Id); var alt = Add(z, 3, "mage", 30, acc: a.Account); Put(z, alt, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z, alt, s.X + 1, s.Z); Act(z, alt, "risk", "take"); Act(z, alt, "risk", "take", "1");
        Assert.Empty(alt.C.RiskMats); Assert.Null(alt.C.Spoil); Assert.Same(s, a.C.Spoil);
        // o dono volta (personagem recarregado do que foi gravado) e pega
        z.Leave(alt.Id); var back = Add(z, 4, "warrior", 30, acc: a.Account, c: Character.FromJson(a.C.ToJson(), "warrior")); Assert.Equal(12, back.C.Spoil!.Mats["lodo"]);
        Put(z, back, Ronda.X - Ronda.R - 20, Ronda.Z); Walk(z, back, s.X + 1, s.Z); Act(z, back, "risk", "take"); Assert.Equal(12, AtRisk(back, "lodo")); Assert.Null(back.C.Spoil);
    }

    // ---------- guardar na fogueira ----------
    [Fact] public void Fogueira_guarda_so_ao_lado_dela_parado_e_sem_luta_e_apaga_depois()
    {
        var (z, p, m) = Inside(); m.Hp = 0; Bag(p); p.C.Gold = 1000; p.HurtT = 99; p.FoughtT = -99;
        // sem fogueira, ou de longe: o pedido não guarda (nem insistindo)
        for (int i = 0; i < 5; i++) Act(z, p, "risk", "stash"); Run(z, 8, p); Assert.Equal(12, AtRisk(p, "lodo")); Assert.True(Heard(p, "SUA fogueira"));
        Act(z, p, "camp", "light"); Assert.True(p.CampUntil > z.Now); Walk(z, p, p.X + 20, p.Z); p.Ev.Clear();
        Act(z, p, "risk", "stash"); Run(z, 8, p); Assert.Equal(12, AtRisk(p, "lodo")); Assert.Empty(Risk(p, "stash")); // "guardar de longe"
        // fogueira de OUTRO não serve
        var o = Add(z, 2); Put(z, o, p.X + 1, p.Z); o.CampAt = 0; o.HurtT = 99; Act(z, o, "camp", "light"); Assert.True(o.CampUntil > z.Now); Act(z, p, "risk", "stash"); Run(z, 8, p, o); Assert.Equal(12, AtRisk(p, "lodo"));
        // ao lado da própria, mas em luta: não começa
        Walk(z, p, p.CampX + 1, p.CampZ); p.Ev.Clear(); p.FoughtT = z.Now; Act(z, p, "risk", "stash"); Assert.Empty(Risk(p, "stash")); Assert.True(Heard(p, "meio da luta")); p.FoughtT = -99;
        // começou e andou: cancela
        Act(z, p, "risk", "stash"); Assert.Equal(Data.RiskStashT, (double)Risk(p, "stash").Single()[2]); Run(z, 2, p); Walk(z, p, p.X + 2, p.Z); Assert.Equal(1, Risk(p, "stashno").Count); Run(z, 8, p); Assert.Equal(12, AtRisk(p, "lodo"));
        // começou e apanhou: cancela
        Act(z, p, "risk", "stash"); Run(z, 2, p); p.HurtT = 0; z.Tick(.05); Assert.Equal(2, Risk(p, "stashno").Count); Run(z, 8, p); Assert.Equal(12, AtRisk(p, "lodo"));
        // parado o tempo inteiro: guarda, continua lá dentro, a fogueira apaga e a lenha demora a secar
        p.Ev.Clear(); Act(z, p, "risk", "stash"); Run(z, Data.RiskStashT - .5, p); Assert.Equal(12, AtRisk(p, "lodo")); Run(z, 1, p);
        Assert.Equal(12, Mat(p, "lodo")); Assert.Equal(3, Mat(p, "mascara")); Assert.Equal(1340, p.C.Gold); Assert.Empty(p.C.RiskMats); Assert.Equal(0, p.C.RiskGold); Assert.Equal("ronda", p.C.Risk);
        Assert.Equal(15, (int)Risk(p, "kept").Single()[3]); Assert.False(p.CampUntil > z.Now); Assert.True(p.CampAt >= z.Now + Data.RiskFireCd - 1);
        Act(z, p, "camp", "light"); Assert.False(p.CampUntil > z.Now); // não dá para reacender já
        // sacola vazia: nada a guardar
        p.Ev.Clear(); Act(z, p, "risk", "stash"); Assert.Empty(Risk(p, "stash")); Assert.Equal(12, Mat(p, "lodo")); Assert.Equal(1340, p.C.Gold);
    }

    // ---------- desconectar, trocar de personagem, reiniciar ----------
    [Fact] public void Sair_do_jogo_fora_de_luta_deixa_tudo_em_risco_para_a_volta_e_sobrevive_a_reinicio()
    {
        var (z, p, m) = Inside(); m.Hp = 0; Bag(p); p.C.Gold = 1000; p.HurtT = 99; p.FoughtT = -99; double x = p.X, zz = p.Z;
        z.Leave(p.Id); Assert.Equal("ronda", p.C.Risk); Assert.Null(p.C.Spoil); Assert.Equal(12, AtRisk(p, "lodo")); Assert.Equal(1000, p.C.Gold); Assert.Equal(Math.Round(x, 1), p.C.X);
        // servidor novo, personagem lido do que foi gravado: mesmo lugar, mesma sacola, ainda em risco
        var z2 = new Zone(9) { ClockFixed = 1_000_500 }; foreach (var o in z2.Mobs) { o.Hp = 0; o.RespawnT = 1e9; } var c2 = Character.FromJson(p.C.ToJson(), "warrior"); var q = Add(z2, 1, c: c2); Run(z2, 1, q);
        Assert.Equal("ronda", q.C.Risk); Assert.Equal(12, AtRisk(q, "lodo")); Assert.Equal(3, AtRisk(q, "mascara")); Assert.Equal(340, q.C.RiskGold); Assert.Equal(0, Mat(q, "lodo")); Assert.Equal(1000, q.C.Gold); Assert.Empty(Risk(q, "out"));
        // cair agora ainda deixa espólio; e o espólio também sobrevive a gravar e ler
        var g = z2.Mobs.First(o => o.Risk == "ronda"); Die(z2, q, g); var c3 = Character.FromJson(q.C.ToJson(), "warrior"); Assert.Equal(12, c3.Spoil!.Mats["lodo"]); Assert.Equal(340, c3.Spoil.Gold); Assert.Equal(1_000_500 + Data.RiskSpoilSecs, c3.Spoil.Until); Assert.Equal("", c3.Risk); Assert.Empty(c3.RiskMats);
        // voltou tarde demais (o relógio andou com ele fora): o espólio some no primeiro segundo
        var z3 = new Zone(9) { ClockFixed = 1_000_500 + Data.RiskSpoilSecs + 1 }; var r = Add(z3, 1, c: c3); Run(z3, 1.2, r); Assert.Null(r.C.Spoil); Assert.Equal(1, Risk(r, "gone").Count); Assert.Equal(1000, AllGold(r));
    }
    [Fact] public void Desconectar_no_meio_da_luta_conta_como_queda_e_nao_salva_o_material()
    {
        // fechou o jogo apanhando: a sacola vira espólio ali e o herói volta no refúgio
        var (z, p, m) = Inside(); Bag(p); p.C.Gold = 1000; p.HurtT = 1; double x = p.X, zz = p.Z; z.Leave(p.Id);
        Assert.Equal("", p.C.Risk); Assert.Empty(p.C.RiskMats); Assert.Equal(12, p.C.Spoil!.Mats["lodo"]); Assert.Equal(Math.Round(x, 1), p.C.Spoil.X); Assert.Equal(1000, p.C.Gold); Assert.Equal(0, Mat(p, "lodo"));
        Assert.Equal(Data.BogX, p.C.X); Assert.Equal(Data.BogZ, p.C.Z); // volta nas Palafitas, não em cima do espólio com os monstros zerados
        // a conexão caiu em luta: o lugar fica guardado 45 s; se voltar vivo, a sacola está como estava. v172: nesse caso o corpo NÃO fica protegido nem se cura
        // (aqui o monstro já caiu, então ninguém bate; o corpo apanhando e caindo está em WorldV172Tests)
        var (z2, p2, m2) = Inside(8); m2.Hp = 0; Bag(p2); p2.FoughtT = z2.Now; p2.Hp = Math.Round(p2.C.MaxHp * .5); var half = p2.Hp; z2.Vanish(p2); Run(z2, 20); Assert.Equal(half, p2.Hp); Assert.True(p2.InvulnT <= 0); z2.Back(p2); Assert.True(p2.InvulnT <= 0); Run(z2, 1); Assert.Equal("ronda", p2.C.Risk); Assert.Equal(12, AtRisk(p2, "lodo")); Assert.Null(p2.C.Spoil);
        // caiu em luta e NÃO voltou: mesmo tendo passado os 45 s parado e "calmo", vale a hora em que sumiu
        p2.FoughtT = z2.Now; z2.Vanish(p2); Run(z2, Zone.AwayMax + 1); Assert.True(z2.AwayOver(p2)); z2.Leave(p2.Id); Assert.Equal(12, p2.C.Spoil!.Mats["lodo"]); Assert.Empty(p2.C.RiskMats); Assert.Equal(Data.BogX, p2.C.X);
        // a conexão caiu FORA de luta e não voltou: fica tudo como estava, em risco, no mesmo lugar
        var (z3, p3, m3) = Inside(9); m3.Hp = 0; Bag(p3); p3.HurtT = 99; p3.FoughtT = -99; z3.Vanish(p3); Run(z3, Zone.AwayMax + 1); z3.Leave(p3.Id); Assert.Null(p3.C.Spoil); Assert.Equal("ronda", p3.C.Risk); Assert.Equal(12, AtRisk(p3, "lodo"));
        // em nenhum dos casos o material foi parar na mochila
        Assert.Equal(0, Mat(p, "lodo") + Mat(p2, "lodo") + Mat(p3, "lodo"));
    }
    [Fact] public void Sumir_de_la_sem_ser_andando_larga_a_sacola_onde_pisou_por_ultimo()
    {
        // um salto que pernas não dão (qualquer teleporte que um dia escape dos bloqueios)
        var (z, p, m) = Inside(); m.Hp = 0; Bag(p); p.C.Gold = 1000; double x = p.X, zz = p.Z; p.Ev.Clear(); p.X = p.LX = 0; p.Z = p.LZ = 14; z.Tick(.05);
        Assert.Equal("", p.C.Risk); Assert.Equal(12, p.C.Spoil!.Mats["lodo"]); Assert.Equal(Math.Round(x, 1), p.C.Spoil.X); Assert.Equal(0, Mat(p, "lodo")); Assert.Equal(1000, p.C.Gold); Assert.Equal("tele", (string)Risk(p, "fell").Single()[6]); Assert.Empty(Risk(p, "out"));
        // levado para uma masmorra/arena com a incursão aberta
        var (z2, p2, m2) = Inside(8); m2.Hp = 0; Bag(p2); p2.Inst = 77; z2.Tick(.05); Assert.Equal(12, p2.C.Spoil!.Mats["lodo"]); Assert.Empty(p2.C.RiskMats); Assert.Equal(0, Mat(p2, "lodo")); p2.Inst = 0;
        // de sacola vazia, só fecha a incursão
        var (z3, p3, m3) = Inside(9); p3.X = 0; p3.Z = 14; z3.Tick(.05); Assert.Equal("", p3.C.Risk); Assert.Null(p3.C.Spoil);
        // a viagem rápida não sai de lá: terra de risco não é lugar seguro
        var (z4, p4, m4) = Inside(10); m4.Hp = 0; Bag(p4); p4.HurtT = 99; double x4 = p4.X; foreach (var to in new[] { "cidade", "pantano", "picos", "ceu" }) Act(z4, p4, "travel", to); Assert.Equal(x4, p4.X); Assert.True(Heard(p4, "Só dá para viajar")); Act(z4, p4, "crypt", "enter", "cripta"); Act(z4, p4, "arena", "queue"); Act(z4, p4, "vale", "queue"); Act(z4, p4, "home", "enter", "0"); z4.Tick(.05); Assert.Equal(0, p4.Inst); Assert.Equal("ronda", p4.C.Risk); Assert.Equal(12, AtRisk(p4, "lodo"));
        // incursão gravada com o herói longe da área (não devia existir): nunca "guarda" sozinha ao carregar
        var c = Character.FromJson(null, "warrior"); c.Level = 30; c.Risk = "ronda"; c.RiskMats["lodo"] = 8; c.X = 0; c.Z = 14; var z5 = new Zone(7) { ClockFixed = 5 }; var p5 = Add(z5, 1, c: Character.FromJson(c.ToJson(), "warrior")); Run(z5, .5, p5); Assert.Equal(0, Mat(p5, "lodo")); Assert.Equal(8, p5.C.Spoil!.Mats["lodo"]); Assert.Equal(Ronda.X, p5.C.Spoil.X);
    }
    [Fact] public void No_ceu_planar_para_fora_da_ilha_nao_guarda_e_a_ilha_inteira_e_a_area()
    {
        var a = Data.RiskById["ninho"]; var z = new Zone(7) { ClockFixed = 9 }; foreach (var o in z.Mobs) { o.Hp = 0; o.RespawnT = 1e9; } var p = Add(z, 1, "warrior", 70);
        var prev = Data.Isles[2]; double dx = a.X - prev.X, dz = a.Z - prev.Z, l = Math.Sqrt(dx * dx + dz * dz); // chega pela ponte que vem da ilha dos golens
        Put(z, p, a.X - dx / l * (a.R + 15), a.Z - dz / l * (a.R + 15)); Assert.Equal("", p.C.Risk); Walk(z, p, a.X - dx / l * (a.R - 4), a.Z - dz / l * (a.R - 4)); Assert.Equal("ninho", p.C.Risk); Bag(p, 5, 0, 10); p.C.RiskMats["ovo"] = 2;
        // pula da borda planando (SoarAt ligado): enquanto está no ar, fora da ilha, nada é guardado; caiu de volta no poleiro: continua em risco
        p.Perch = (p.X, p.Z); p.SoarAt = z.Now; p.X = a.X + a.R + 30; p.Z = a.Z; z.Tick(.05); Assert.Equal("ninho", p.C.Risk); Assert.Equal(2, AtRisk(p, "ovo")); Assert.Equal(0, Mat(p, "ovo"));
        Act(z, p, "soar", "fall"); z.Tick(.05); Assert.Equal("ninho", p.C.Risk); Assert.Equal(2, AtRisk(p, "ovo")); Assert.Null(p.C.Spoil);
        // sair andando pela ponte guarda
        Walk(z, p, a.X - dx / l * (a.R + Data.RiskHyst + 4), a.Z - dz / l * (a.R + Data.RiskHyst + 4)); Assert.Equal("", p.C.Risk); Assert.Equal(2, Mat(p, "ovo")); Assert.Equal(5, Mat(p, "lodo"));
    }

    // ---------- o que está em risco não serve para nada até ser guardado ----------
    [Fact] public void Material_em_risco_nao_se_presenteia_nao_se_fabrica_nem_conserta()
    {
        var (z, a, m) = Inside(); m.Hp = 0; var b = Add(z, 2); z.Docs.Friends[1] = new() { [2] = "B" }; z.Docs.Friends[2] = new() { [1] = "A" }; a.HurtT = 99;
        Bag(a, 60, 12, 5000); a.C.Mats["lodo"] = 2; a.C.Gold = 10;
        // presente: só vai o que é dele de verdade (2 raízes, 10 de ouro), nunca o que está na sacola
        for (int i = 0; i < 4; i++) { Act(z, a, "gift", "2", "mat:lodo:999"); Act(z, a, "gift", "2", "mat:mascara:5"); Act(z, a, "gift", "2", "gold:999999"); }
        Assert.Equal(2, Mat(b, "lodo")); Assert.Equal(0, Mat(b, "mascara")); Assert.Equal(10, b.C.Gold); Assert.Equal(60, AtRisk(a, "lodo")); Assert.Equal(12, AtRisk(a, "mascara")); Assert.Equal(5000, a.C.RiskGold);
        // fabricar e consertar: mesmo levado à praça "no braço" com a sacola cheia, o ferreiro não enxerga a sacola
        var r = Data.Recipes.Single(x => x.Id == "lamina_vazia"); a.C.Mats["gelo"] = 20; a.C.Mats["nucleo_morvane"] = 1; a.C.Gold = r.Gold; a.C.RiskMats["lodo"] = 60; a.C.RiskMats["mascara"] = 12;
        var worn = new BagItem { Uid = "w1", Id = "couraca_real", Wear = 500 }; a.C.Eq["Armor"] = worn; a.C.Risk = ""; a.X = a.LX = 0; a.Z = a.LZ = 6; // incursão fechada na marra para a sacola não cair como espólio: o que se testa é que Mats é a única fonte
        Act(z, a, "craft", "lamina_vazia"); Assert.Empty(a.C.Bag); Assert.True(Heard(a, "Faltam materiais")); Act(z, a, "repair"); Assert.Equal(500, worn.Wear); Assert.Equal(60, AtRisk(a, "lodo")); Assert.Equal(r.Gold, a.C.Gold);
        // com o material GUARDADO, a receita sai e pede as 12 máscaras
        a.C.Mats["lodo"] = 60; a.C.Mats["mascara"] = 11; Act(z, a, "craft", "lamina_vazia"); Assert.Empty(a.C.Bag); a.C.Mats["mascara"] = 12; Act(z, a, "craft", "lamina_vazia"); Assert.Equal("lamina_vazia", a.C.Bag.Single().Id); Assert.Equal(0, Mat(a, "mascara"));
    }
    [Fact] public void Personagem_antigo_carrega_sem_nada_em_risco_e_area_que_saiu_do_jogo_devolve_a_sacola()
    {
        var old = Character.FromJson("{\"Level\":40,\"Gold\":500,\"Mats\":{\"lodo\":7}}", "mage"); Assert.Equal("", old.Risk); Assert.Empty(old.RiskMats); Assert.Equal(0, old.RiskGold); Assert.Null(old.Spoil); Assert.Equal(7, old.Mats["lodo"]); Assert.Equal(500, old.Gold);
        var gone = Character.FromJson("{\"Level\":40,\"Gold\":500,\"Mats\":{\"lodo\":7},\"Risk\":\"terra_que_nao_existe\",\"RiskMats\":{\"lodo\":5,\"nada\":9,\"gelo\":-3},\"RiskGold\":40,\"Spoil\":{\"Area\":\"outra\",\"X\":1,\"Z\":2,\"Mats\":{\"lodo\":3},\"Gold\":9,\"Until\":99}}", "mage");
        Assert.Equal("", gone.Risk); Assert.Empty(gone.RiskMats); Assert.Equal(12, gone.Mats["lodo"]); Assert.Equal(540, gone.Gold); Assert.Null(gone.Spoil);
        // lixo no que foi gravado não cria material: quantidades negativas, acima do limite e sacola sem incursão
        var bad = Character.FromJson("{\"Level\":40,\"Mats\":{\"lodo\":990},\"Risk\":\"ronda\",\"RiskMats\":{\"lodo\":5000},\"RiskGold\":-7,\"Spoil\":{\"Area\":\"ronda\",\"X\":842,\"Z\":728,\"Mats\":{\"lodo\":99999,\"x\":1},\"Gold\":-5,\"Until\":99}}", "mage");
        Assert.Equal("ronda", bad.Risk); Assert.Equal(9, bad.RiskMats["lodo"]); Assert.Equal(0, bad.RiskGold); Assert.Equal(Data.MatMax, bad.Spoil!.Mats["lodo"]); Assert.Equal(1, bad.Spoil.Mats.Count); Assert.Equal(0, bad.Spoil.Gold);
        var loose = Character.FromJson("{\"Level\":40,\"RiskMats\":{\"lodo\":5},\"RiskGold\":3}", "mage"); Assert.Equal(5, loose.Mats["lodo"]); Assert.Equal(3, loose.Gold); Assert.Empty(loose.RiskMats);
    }

    // ---------- a conta da parte 4, refeita com a terra de risco ----------
    [Fact] public void Primeira_peca_de_topo_do_Pantano_continua_custando_horas_e_nao_dias()
    {
        // Lâmina do Trono Vazio (nível 27): 60 raízes do lodo + 20 gelos eternos + 12 máscaras sem rosto + 1 núcleo de Morvane + ouro.
        var r = Data.Recipes.Single(x => x.Id == "lamina_vazia"); Assert.Equal(4, r.Cost.Count); Assert.Equal(12, r.Cost["mascara"]);
        var (z, p, m) = Inside(11, lv: 26); int inRonda = 0; while (AtRisk(p, "lodo") < Data.TopMain || AtRisk(p, "mascara") < Data.TopRisk) { Kill(z, p, m, 1); inRonda++; Assert.True(inRonda < 2000); }
        // esperado: 60 / 0,60 = 100 abates dão as raízes, e em 100 abates caem umas 20 máscaras (precisa de 12)
        Assert.InRange(inRonda, 70, 140); var gold = p.C.RiskGold;
        // o gelo vem dos Picos, como antes: 20 / 0,30 = 67 abates
        var z2 = new Zone(11) { SkyFixed = "clear" }; var t = z2.Mobs.First(o => !o.Boss && o.S.Id == "troll" && o.Job is null); foreach (var o in z2.Mobs) if (o != t) { o.Hp = 0; o.RespawnT = 1e9; } var q = Add(z2, 1, "warrior", 26); q.X = q.LX = 98; q.Z = q.LZ = 24; t.X = t.HomeX = 98; t.Z = t.HomeZ = 26.2; int trolls = 0; q.C.Gold = 0; while (Mat(q, "gelo") < Data.TopSecond) { Kill(z2, q, t, 1); trolls++; Assert.True(trolls < 2000); }
        Assert.InRange(trolls, 35, 110);
        // tempo: 25 s por Guarda (25% mais vida que os 20 s da conta da parte 4) + 20 s por troll → perto de 1 h de caça, longe das 3 h do teto
        var secs = inRonda * 25 + trolls * 20; Assert.True(secs < 3 * 3600 / 2, $"{inRonda} guardas + {trolls} trolls = {secs / 60} min"); Assert.True(gold + q.C.Gold >= r.Gold * 2);
    }
}
