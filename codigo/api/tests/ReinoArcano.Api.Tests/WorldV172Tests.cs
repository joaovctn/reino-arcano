using System.Reflection;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v172: correções da auditoria da leva v166–v171. Os 13 testes que PROVARAM cada achado estão em AuditSrvTests.cs; aqui ficam os limites de cada regra nova
// (o que continua valendo, o que deixa de valer e a tentativa de trapaça pelo cliente).
public class WorldV172Tests
{
    private const BindingFlags Priv = BindingFlags.NonPublic | BindingFlags.Instance;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0, Character? c = null) { c ??= Character.FromJson(null, cls); if (c.Level == 1) c.Level = lv; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); z.Tick(.05); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; p.Ev.Clear(); return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Cast(Zone z, Player p, Mob m) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static List<object[]> Risk(Player p, string what) => p.Ev.Where(e => (string)e[0] == "risk" && (string)e[1] == what).ToList();
    private static bool Heard(Player p, string part) => Ev(p, "msg").Any(e => ((string)e[1]).Contains(part));
    private static object? Call(Zone z, string name, params object?[] a) => typeof(Zone).GetMethod(name, Priv)!.Invoke(z, a);
    private static Match? MatchOf(Zone z, Player p) => (Match?)Call(z, "MatchOf", p);
    private static int Mat(Player p, string k) => p.C.Mats.GetValueOrDefault(k);
    private static void Run(Zone z, double sec) { for (double t = 0; t < sec - .001; t += .05) z.Tick(.05); }
    private static void Walk(Zone z, Player p, double x, double zz, bool heal = true) { for (int i = 0; i < 400 && Zone.Dist(p.X, p.Z, x, zz) > .01; i++) { var d = Zone.Dist(p.X, p.Z, x, zz); var k = Math.Min(1, 8 / d); p.X += (x - p.X) * k; p.Z += (zz - p.Z) * k; p.LX = p.X; p.LZ = p.Z; if (heal && !p.Dead) { p.Hp = p.C.MaxHp; p.HurtT = 99; } z.Tick(.05); } }
    private static void Again(Mob m, Player p) { m.Hp = m.MaxHp = 1; m.Threat.Clear(); m.Threat[p.Id] = 100; m.ArmBy.Clear(); m.State = 2; m.RespawnT = 1e9; }
    /// <summary>O mundo só com UM Guarda Sem Rosto da Ronda, e o herói parado no meio da terra de risco, ao lado dele, com a incursão aberta.</summary>
    private static (Zone Z, Player P, Mob M) Inside(int seed = 7, int lv = 30)
    {
        var a = Data.RiskById["ronda"]; var z = new Zone(seed) { SkyFixed = "clear", ClockFixed = 1_000_000 }; var m = z.Mobs.First(o => o.Risk == "ronda" && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, "warrior", lv); p.X = p.LX = a.X - a.R - 20; p.Z = p.LZ = a.Z; z.Tick(.05); Walk(z, p, a.X, a.Z); m.X = m.HomeX = a.X; m.Z = m.HomeZ = a.Z + 2.2; Again(m, p); p.Ev.Clear(); Assert.Equal("ronda", p.C.Risk); return (z, p, m);
    }
    private static void Duel(Zone z, Player a, Player b) { Act(z, a, "arena", "ask", b.Id.ToString()); Act(z, b, "arena", "accept", a.Id.ToString()); Assert.True(a.Inst != 0 && a.Inst == b.Inst, "a partida não começou"); }
    private static void Play(Zone z, Player win, Player lose)
    {
        Duel(z, win, lose);
        for (int i = 0; i < 4000 && win.Inst != 0; i++) { if (MatchOf(z, win) is { State: 1 }) { lose.Hp = 0; lose.Dead = true; win.Hp = win.C.MaxHp; } z.Tick(.05); }
        Assert.Equal(0, win.Inst); Assert.Equal(0, lose.Inst);
    }
    private static void Go(Zone z, Player a) { for (int i = 0; i < 200 && MatchOf(z, a) is { State: not 1 }; i++) z.Tick(.05); Assert.Equal(1, MatchOf(z, a)!.State); }

    // ===== 1. queda de conexão em terra de risco =====
    [Fact] public void Conexao_caiu_em_luta_na_terra_de_risco_o_corpo_apanha_e_a_queda_deixa_espolio_so_do_dono()
    {
        var (z, p, m) = Inside(); p.C.RiskMats["lodo"] = 40; p.C.RiskMats["mascara"] = 8; p.C.RiskGold = 900; p.C.Eq["Weapon"] = new BagItem { Uid = "w", Id = "arma_ferro" };
        m.MaxHp = m.Hp = 1e7; m.Dmg = p.C.MaxHp * .2; m.Threat[p.Id] = 1e6; p.InvulnT = 0; p.HurtT = 0; p.FoughtT = z.Now; double x = p.X, zz = p.Z;
        z.Vanish(p); Run(z, 30); Assert.True(p.Dead, $"30 s com o Guarda batendo e o herói ainda tem {p.Hp} de vida"); Assert.False(z.AwayOver(p));
        // queda normal: espólio de 5 min onde caiu, com a sacola inteira; a incursão fecha; a peça vestida gastou os 10%
        var s = p.C.Spoil!; Assert.Equal(40, s.Mats["lodo"]); Assert.Equal(8, s.Mats["mascara"]); Assert.Equal(900, s.Gold); Assert.Equal(1_000_000 + Data.RiskSpoilSecs, s.Until); Assert.True(Zone.Dist(s.X, s.Z, x, zz) < 1);
        Assert.Equal("", p.C.Risk); Assert.Empty(p.C.RiskMats); Assert.Equal(0, p.C.RiskGold); Assert.Equal(0, Mat(p, "mascara")); Assert.Equal(Data.DurDeath, p.C.Eq["Weapon"].Wear);
        // voltou: a tela de queda aparece e o espólio é dele. Outro jogador ao lado do espólio não pega nada
        z.Back(p); Assert.Single(Ev(p, "dead")); var o = Add(z, 2, "mage", 30); o.X = o.LX = s.X; o.Z = o.LZ = s.Z; z.Tick(.05); Act(z, o, "risk", "take", "1"); Act(z, o, "risk", "take"); Assert.NotNull(p.C.Spoil); Assert.Empty(o.C.RiskMats); Assert.Equal(0, o.C.RiskGold);
    }
    [Fact] public void Conexao_caiu_fora_de_luta_ou_fora_da_terra_de_risco_continua_protegido_como_antes()
    {
        // dentro da terra de risco, SEM luta: invulnerável e curando, como sempre
        var (z, p, m) = Inside(); p.C.RiskMats["lodo"] = 5; p.HurtT = 99; p.FoughtT = -99; p.Hp = Math.Round(p.C.MaxHp * .3); var low = p.Hp; m.MaxHp = m.Hp = 1e7; m.Dmg = p.C.MaxHp * .2;
        z.Vanish(p); Run(z, 30); Assert.False(p.Dead); Assert.True(p.Hp > low, "fora de luta a vida continua voltando"); z.Back(p); Assert.True(p.InvulnT > 2); Assert.Equal(5, p.C.RiskMats["lodo"]);
        // fora de terra de risco, EM luta: nada mudou (a proteção de queda de internet do PvE)
        var z2 = new Zone(7) { SkyFixed = "clear" }; var q = Add(z2, 1, "warrior", 30); q.X = q.LX = 200; q.Z = q.LZ = 200; var w = z2.Mobs.First(o => !o.Boss && o.S.Id != Data.Dummy && o.Risk is null); w.X = w.HomeX = 200; w.Z = w.HomeZ = 202; w.MaxHp = w.Hp = 1e7; w.Dmg = q.C.MaxHp * .3; w.Threat[q.Id] = 1e6; w.State = 2;
        q.InvulnT = 0; q.HurtT = 0; q.FoughtT = z2.Now; q.Hp = Math.Round(q.C.MaxHp * .4); z2.Vanish(q); Run(z2, 30); Assert.False(q.Dead, "fora de terra de risco o herói que perdeu a conexão continua protegido"); z2.Back(q); Assert.True(q.InvulnT > 2);
    }
    [Fact] public void Conexao_caiu_em_luta_e_voltou_vivo_nao_ganha_os_3_segundos_de_protecao_nem_cura()
    {
        var (z, p, m) = Inside(); m.Hp = 0; p.C.RiskGold = 50; p.HurtT = 0; p.FoughtT = z.Now; p.InvulnT = 0; p.Hp = Math.Round(p.C.MaxHp * .5); var half = p.Hp;
        z.Vanish(p); Run(z, 40); Assert.Equal(half, p.Hp); z.Back(p); Assert.True(p.InvulnT <= 0); Assert.Equal(50, p.C.RiskGold);
        Run(z, 10); Assert.True(p.Hp > half, "de volta e fora de luta, a cura normal recomeça"); // a anotação "caiu em luta" não gruda no herói
        p.HurtT = 99; p.FoughtT = -99; z.Vanish(p); z.Tick(.05); Assert.True(p.InvulnT > 0, "segunda queda, agora sem luta: protegido");
    }

    // ===== 2. grupo e terra de risco =====
    [Fact] public void Parceiro_fora_da_area_ganha_so_xp_parceiro_dentro_recebe_na_sacola_e_quem_lutou_de_fora_recebe_o_de_sempre()
    {
        var (z, a, m) = Inside(); var area = Data.RiskById["ronda"]; var b = Add(z, 2, "mage", 28); b.X = b.LX = area.X - area.R - Data.RiskHyst - 6; b.Z = b.LZ = area.Z; var c = Add(z, 3, "archer", 28); c.X = c.LX = area.X + 3; c.Z = c.LZ = area.Z; z.Tick(.05); Assert.Equal("ronda", c.C.Risk); Assert.Equal("", b.C.Risk);
        Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); Act(z, a, "party", "invite", "3"); Act(z, c, "party", "accept", "1"); Assert.Equal(3, a.Party!.Members.Count);
        long gb = b.C.Gold, xb = b.C.Xp; int lb = b.C.Level; b.Ev.Clear();
        for (int i = 0; i < 40; i++) { Again(m, a); Cast(z, a, m); Assert.False(m.Alive); foreach (var p in new[] { a, b, c }) { p.C.Bag.Clear(); p.Hp = p.C.MaxHp; } }
        Assert.Equal(gb, b.C.Gold); Assert.Equal(0, b.C.RiskGold); Assert.Equal(0, b.C.Mats.Values.Sum()); Assert.Empty(b.C.RiskMats); Assert.Empty(Ev(b, "gold")); // nem aviso de ouro
        Assert.True(b.C.Level > lb || b.C.Xp > xb, "o XP do grupo continua"); Assert.NotEmpty(Ev(b, "xp"));
        Assert.True(c.C.RiskGold > 0 && c.C.Gold == 0, "o parceiro DENTRO recebe o ouro na sacola de risco dele"); Assert.True(c.C.RiskMats.Values.Sum() > 0); Assert.Equal(0, c.C.Mats.Values.Sum());
        // quem LUTA de fora (causou a parte dele do dano) continua recebendo o de sempre, direto na bolsa, sem o material que só existe lá dentro
        z.Handle(b, new ActCmd("party", ["leave"])); var gold = b.C.Gold; for (int i = 0; i < 30; i++) { Again(m, b); m.Threat.Clear(); m.Threat[b.Id] = 100; m.X = b.X + 2; m.Z = b.Z; Cast2(z, b, m); Assert.False(m.Alive); b.C.Bag.Clear(); }
        Assert.True(b.C.Gold > gold); Assert.Equal(0, Mat(b, "mascara")); Assert.Equal(0, b.C.RiskGold);
    }
    private static void Cast2(Zone z, Player p, Mob m) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; var basic = Data.Skills.Values.First(s => s.Cls == p.C.Cls && s.Id.StartsWith("basic_")).Id; z.Handle(p, new CastCmd(basic, 0)); z.Handle(p, new HitCmd([m.Id])); if (m.Alive) { m.Hp = 0; Call(z, "Die", m); } }

    // ===== 3. nenhuma peça de topo sai pronta fora da Forja =====
    [Fact] public void Formatura_entrega_a_arma_um_degrau_abaixo_e_nenhum_premio_fixo_do_jogo_e_peca_de_topo()
    {
        var gift = Data.Items[Data.GradGift]; var was = Data.Items["lamina_vazia"]; Assert.False(Data.IsTop(gift.Id)); Assert.Equal(Slot.Weapon, gift.Slot); Assert.Equal(4, gift.Rar); Assert.True(gift.Lv < was.Lv && gift.Atk < was.Atk && gift.Lv <= Data.GradLv);
        // é a melhor arma roxa que não é de topo abaixo da peça antiga
        Assert.Equal(gift.Id, Data.Items.Values.Where(i => i.Slot == Slot.Weapon && i.Rar == 4 && !Data.IsTop(i.Id) && i.Lv < was.Lv).OrderByDescending(i => i.Lv).First().Id);
        // os outros caminhos que entregam item SEM sorteio (Loot já troca peça de topo por material): missão, missão de classe, loja de facção, lendárias, loja da praça
        foreach (var q in Data.Quests) Assert.True(q.Item is null || !Data.IsTop(q.Item) || Data.QuestBundle(q.Item) is not null, q.Id);
        foreach (var t in Data.Trials.Values) Assert.False(Data.IsTop(t.Item), t.Name); foreach (var f in Data.Factions) { Assert.False(Data.IsTop(f.ItemA)); Assert.False(Data.IsTop(f.ItemB)); }
        foreach (var id in Data.LegendOfBoss.Values.Concat(Data.LegendOfSky.Values).Concat(Data.LegendOfKing.Values)) Assert.False(Data.IsTop(id), id);
        foreach (var id in Data.TopOf.Keys) Assert.True(Data.Items[id].Rar > 2, id + " não pode estar à venda na praça"); Assert.False(Data.Drops.Any(d => Data.IsTop(d.Item)));
        // quem já tinha a lâmina continua com ela
        var c = Character.FromJson("""{"Level":30,"Bag":[{"Uid":"old","Id":"lamina_vazia"}]}""", "warrior"); Assert.Contains(c.Bag, b => b.Id == "lamina_vazia");
    }

    // ===== 4. durabilidade à vista no mercado, na troca e no correio =====
    [Fact] public void Mercado_troca_e_correio_dizem_a_durabilidade()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 40); var b = Add(z, 2, "warrior", 40); a.X = a.LX = 2; a.Z = a.LZ = 2; b.X = b.LX = 4; b.Z = b.LZ = 2; z.Tick(.05);
        a.C.Bag.Add(new BagItem { Uid = "q", Id = "lamina_vazia", Wear = Data.DurMax }); a.C.Bag.Add(new BagItem { Uid = "g", Id = "lamina_vazia", Wear = 601 }); a.C.Bag.Add(new BagItem { Uid = "n", Id = "lamina_vazia" });
        Act(z, a, "trade", "ask", "2"); Act(z, b, "trade", "accept", "1"); b.Ev.Clear(); Act(z, a, "trade", "offer", "0", "q", "g", "n"); var show = Ev(b, "trade").Last(e => (string)e[1] == "show")[2];
        var theirs = ((object[])show.GetType().GetProperty("theirs")!.GetValue(show)!).Cast<object[]>().ToDictionary(r => (string)r[0], r => (int)r[4]); Assert.Equal(0, theirs["q"]); Assert.Equal(40, theirs["g"]); Assert.Equal(100, theirs["n"]); Act(z, a, "trade", "cancel");
        foreach (var u in new[] { "q", "g", "n" }) Act(z, a, "market", "sell", u, "500"); b.Ev.Clear(); Act(z, b, "market", "list"); var rows = ((object[])Ev(b, "market").Last()[1]).Cast<object[]>().OrderBy(r => (int)r[0]).ToArray();
        Assert.Equal("0,40,100", string.Join(",", rows.Select(r => (int)r[^1]))); Assert.Equal(15, rows[0].Length); // o campo novo vai no FIM: tela antiga continua lendo os outros no mesmo lugar
        // comprar não conserta: a peça chega com o desgaste que o anúncio mostrava
        b.C.Gold = 5000; Act(z, b, "market", "buy", ((int)rows[0][0]).ToString()); Assert.Equal(Data.DurMax, b.C.Bag.Single().Wear);
        // correio: o aviso de quem recebe diz o estado
        z.Docs.Friends[1] = new() { [2] = "Heroi2" }; z.Docs.Friends[2] = new() { [1] = "Heroi1" }; a.C.Bag.Add(new BagItem { Uid = "p1", Id = "arma_ferro", Wear = Data.DurMax }); a.C.Bag.Add(new BagItem { Uid = "p2", Id = "arma_ferro", Wear = 250 }); a.C.Bag.Add(new BagItem { Uid = "p3", Id = "arma_ferro" }); b.Ev.Clear();
        Act(z, a, "gift", "2", "p1"); Act(z, a, "gift", "2", "p2"); Act(z, a, "gift", "2", "p3"); var got = Ev(b, "msg").Select(e => (string)e[1]).Where(t => t.Contains("enviou")).ToArray(); Assert.Equal(3, got.Length);
        Assert.Contains("(QUEBRADA)", got[0]); Assert.Contains("(durabilidade 75%)", got[1]); Assert.False(got[2].Contains("durabilidade") || got[2].Contains("QUEBRADA"));
    }

    // ===== 5 e 10. pódio e virada =====
    [Theory, InlineData(2, false), InlineData(3, true)]
    public void Podio_pede_tres_vitorias_alem_das_cinco_lutas(int wins, bool champion)
    {
        var z = new Zone(5) { Season = 3 }; var a = Add(z, 1, "warrior", 30, c: new Character { Cls = "warrior", Level = 30, Season = 3, Elo = 980, ArenaW = wins, ArenaL = 5 });
        z.Leave(a.Id); z.Season = 4; z.Join(a); z.Tick(.05); Assert.Equal(champion, a.C.Deeds.GetValueOrDefault("campeao") > 0); Assert.Equal(champion ? 1 : 0, z.Docs.Podium.Count);
    }
    [Fact] public void Temporada_so_anda_para_a_frente_inclusive_na_troca_de_calendario()
    {
        Assert.True(Data.SeasonAfter(5, 4)); Assert.False(Data.SeasonAfter(4, 5)); Assert.False(Data.SeasonAfter(5, 5)); Assert.True(Data.SeasonAfter(1, 0)); Assert.True(Data.SeasonAfter(202612, 0));
        Assert.True(Data.SeasonAfter(1, 202612), "calendário antigo (ano e mês) → temporadas de 28 dias é para a frente"); Assert.False(Data.SeasonAfter(202612, 1)); Assert.True(Data.SeasonAfter(202701, 202612));
        // o pódio e o balanço também não refazem a virada quando o relógio recua
        var z = new Zone(5) { Season = 4 }; var a = Add(z, 1, "warrior", 30, c: new Character { Cls = "warrior", Level = 30, Season = 4, Elo = 1500, ArenaW = 9, ArenaL = 1 }); z.Leave(a.Id); z.Season = 5; z.Join(a); z.Tick(.05);
        Assert.Single(z.Docs.Podium); Assert.Equal(5, z.Docs.ArenaSeason); z.Docs.Bal["mage>warrior"] = [3, 1, 90, 1, 1, 0, 0]; z.Docs.BalSeason = 5;
        z.Season = 4; Act(z, a, "arena", "top"); Act(z, a, "arena", "bal"); Assert.Single(z.Docs.Podium); Assert.Equal(5, z.Docs.ArenaSeason); Assert.Single(z.Docs.Bal); Assert.Equal(5, a.C.Season);
        z.Season = 5; Act(z, a, "arena", "top"); Assert.Single(z.Docs.Podium); Assert.Equal(Data.EloDrop(1500), a.C.Elo);
    }

    // ===== 6. núcleo do Titã =====
    [Theory, InlineData(28, false), InlineData(29, true), InlineData(60, true)]
    public void Nucleo_do_Tita_so_cai_do_Tita_de_nivel_30_ou_mais_e_o_resto_do_premio_continua(int heroLv, bool core)
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var p = Add(z, 1, "warrior", heroLv); p.X = p.LX = 200; p.Z = p.LZ = 200; p.InvulnT = 0; Assert.True(z.StartTitan()); var t = z.Mobs.First(m => m.Camp.Id == "mundial"); Assert.Equal(heroLv + 1, t.Lv);
        p.X = p.LX = t.X; p.Z = p.LZ = t.Z - 2.5; t.Hp = 1; t.Threat[p.Id] = t.MaxHp; var gold = p.C.Gold; p.Ev.Clear(); Cast(z, p, t); Assert.False(t.Alive);
        Assert.Equal(core ? 1 : 0, Mat(p, "nucleo_tita")); Assert.Equal(t.Lv >= Data.TitanCoreLv, core); Assert.True(p.C.Gold > gold); Assert.True(Mat(p, "pedra") > 0); Assert.True(p.C.Deeds["mundial"] > 0); Assert.NotEmpty(Ev(p, "xp"));
    }

    // ===== 7. equipamento em luta =====
    [Fact] public void Vestir_e_tirar_peca_em_luta_e_recusado_e_seis_segundos_depois_volta_a_valer()
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var p = Add(z, 1, "warrior", 30); p.X = p.LX = 200; p.Z = p.LZ = 200; var m = z.Mobs.First(o => !o.Boss && o.S.Id != Data.Dummy);
        var w = new BagItem { Uid = "w", Id = "arma_ferro" }; var g = new BagItem { Uid = "g", Id = "gibao_couro" }; p.C.Eq["Weapon"] = w; p.C.Bag.Add(g); p.InvulnT = 0;
        // apanhou: nem tira nem veste
        Call(z, "Wound", p, 5.0, m, "golpe"); z.Handle(p, new EquipCmd("w")); z.Handle(p, new EquipCmd("g")); Assert.Same(w, p.C.Eq["Weapon"]); Assert.False(p.C.Eq.ContainsKey("Armor")); Assert.Single(p.C.Bag); Assert.True(Heard(p, "no meio da luta"));
        // bateu (sem apanhar): também é luta
        p.HurtT = 99; p.FoughtT = z.Now; p.Ev.Clear(); z.Handle(p, new EquipCmd("w")); Assert.Same(w, p.C.Eq["Weapon"]); Assert.True(Heard(p, "no meio da luta"));
        // o mesmo vale para o conjunto salvo (a regra é uma só)
        Act(z, p, "kit", "save", "0", "A"); p.HurtT = 0; p.FoughtT = -99; p.Ev.Clear(); Act(z, p, "kit", "use", "0"); Assert.True(Heard(p, "no meio da luta"));
        // seis segundos de calma: tudo volta a valer
        p.HurtT = 99; p.FoughtT = -99; Run(z, .1); p.Ev.Clear(); z.Handle(p, new EquipCmd("g")); Assert.Same(g, p.C.Eq["Armor"]); z.Handle(p, new EquipCmd("w")); Assert.False(p.C.Eq.ContainsKey("Weapon")); Assert.False(Heard(p, "no meio da luta"));
    }

    // ===== 8 e 22. limite diário por conta, e a tela sabe ANTES =====
    [Fact] public void Lutas_repetidas_contam_por_par_de_contas_e_a_lista_e_o_convite_dizem_quanto_vale()
    {
        var z = new Zone(5) { Day = 21000, Season = 7 }; var a = Add(z, 1, "warrior", 30, acc: 100); var b = Add(z, 2, "mage", 30, acc: 200); var c = Add(z, 5, "archer", 30, acc: 300); var twin = Add(z, 6, "mage", 30, acc: 100);
        double Who(Player me, Player foe) { me.Ev.Clear(); Act(z, me, "who"); return Convert.ToDouble(((object[])Ev(me, "who").Last()[1]).Cast<object[]>().First(r => (int)r[0] == foe.Id)[^1]); }
        double Invite(Player from, Player to) { to.Ev.Clear(); Act(z, from, "arena", "ask", to.Id.ToString()); var e = Ev(to, "invite").Last(); Assert.Equal("arena", (string)e[1]); return Convert.ToDouble(e[4]); }
        Assert.Equal(1, Who(a, b)); Assert.Equal(1, Invite(a, b)); Assert.Equal(-1, Who(a, twin)); // mesma conta: amistosa
        var worth = new List<double>(); for (int i = 0; i < Data.PvpRepeat.Length; i++) { worth.Add(Who(b, a)); Play(z, a, b); }
        Assert.Equal(string.Join(" ", Data.PvpRepeat), string.Join(" ", worth)); Assert.Equal(0, Who(a, b)); Assert.Equal(0, Who(b, a)); Assert.Equal(0, Invite(b, a)); Assert.Equal(1, Who(a, c)); Assert.Equal(1, Who(c, b)); // outro par de contas não tem nada com isso
        Assert.Equal(Data.PvpRepeat.Length, z.Docs.Foes["100>200"]); Assert.Single(z.Docs.Foes);
        // a sexta não conta de novo (não valeu ponto), e o que o convite disse é o que a partida vale
        Play(z, a, b); Assert.Equal(Data.PvpRepeat.Length, z.Docs.Foes["100>200"]);
        // trocar UM lado de personagem também não zera (o outro personagem da conta 100 contra o mesmo b)
        Assert.Equal(0, Who(twin, b)); Duel(z, twin, b); Assert.Equal(0, MatchOf(z, twin)!.K[twin]); Act(z, twin, "arena", "leave"); Run(z, 6);
        // dia seguinte: começa de novo. E o mapa do reino tem teto
        z.Day++; Assert.Equal(1, Who(a, b)); Play(z, a, b); Assert.Equal(1, z.Docs.Foes["100>200"]); Assert.Equal(z.Day, z.Docs.FoeDay); Assert.True(Zone.PairsMax <= 10_000);
        // o cliente não escolhe quanto vale: "ask" com argumento a mais não muda nada
        c.Ev.Clear(); Act(z, a, "arena", "ask", c.Id.ToString(), "0"); Assert.Equal(1.0, Convert.ToDouble(Ev(c, "invite").Last()[4]));
    }

    // ===== 9. espólio que não cabe =====
    [Fact] public void Espolio_que_nao_cabe_fica_no_chao_com_aviso_e_da_para_buscar_o_resto_sem_duplicar()
    {
        var (z, p, m) = Inside(); p.C.RiskMats["lodo"] = 300; p.C.RiskMats["mascara"] = 4; p.C.RiskGold = 50; p.InvulnT = 0; Call(z, "Wound", p, 1e9, m, "golpe"); var until = p.C.Spoil!.Until;
        p.C.Mats["lodo"] = 900; p.Dead = false; p.Hp = p.C.MaxHp; p.X = p.LX = p.C.Spoil.X; p.Z = p.LZ = p.C.Spoil.Z; m.Hp = 0; z.Tick(.05); p.Ev.Clear();
        Act(z, p, "risk", "take"); var e = Risk(p, "took").Single(); Assert.Equal(99 + 4, (int)e[3]); Assert.Equal(50L, (long)e[4]); Assert.Equal(201, (int)e[5]); // pegou o que coube, o ouro inteiro, e o aviso diz quanto ficou
        Assert.Equal(99, p.C.RiskMats["lodo"]); Assert.Equal(4, p.C.RiskMats["mascara"]); Assert.Equal(50, p.C.RiskGold); var s = p.C.Spoil!; Assert.Equal(201, s.Mats["lodo"]); Assert.False(s.Mats.ContainsKey("mascara")); Assert.Equal(0, s.Gold); Assert.Equal(until, s.Until);
        // pedir de novo sem espaço: nada muda e nada é criado
        p.Ev.Clear(); Act(z, p, "risk", "take"); Act(z, p, "risk", "take"); Assert.Equal(99, p.C.RiskMats["lodo"]); Assert.Equal(50, p.C.RiskGold); Assert.Equal(201, p.C.Spoil!.Mats["lodo"]); Assert.Equal(0, (int)Risk(p, "took").Last()[3]);
        // abriu espaço: pega o resto e o espólio acaba
        p.C.Mats["lodo"] = 0; p.Ev.Clear(); Act(z, p, "risk", "take"); Assert.Null(p.C.Spoil); Assert.Equal(300, p.C.RiskMats["lodo"]); Assert.Equal(0, (int)Risk(p, "took").Single()[5]); Assert.Equal(50, p.C.RiskGold);
        // o que sobrou no chão também vence no mesmo prazo
        var (z2, q, m2) = Inside(8); q.C.RiskMats["lodo"] = 300; q.InvulnT = 0; Call(z2, "Wound", q, 1e9, m2, "golpe"); q.C.Mats["lodo"] = 900; q.Dead = false; q.Hp = q.C.MaxHp; q.X = q.LX = q.C.Spoil!.X; q.Z = q.LZ = q.C.Spoil.Z; m2.Hp = 0; z2.Tick(.05); Act(z2, q, "risk", "take"); Assert.NotNull(q.C.Spoil);
        z2.ClockFixed = 1_000_000 + Data.RiskSpoilSecs + 1; Run(z2, 1.2); Assert.Null(q.C.Spoil); Assert.Equal(999, Mat(q, "lodo") + q.C.RiskMats["lodo"]);
    }

    // ===== 11. Uid =====
    [Fact] public void Personagem_gravado_com_Uid_vazio_ou_repetido_carrega_com_Uid_unico()
    {
        var c = Character.FromJson("""{"Level":30,"Eq":{"Weapon":{"Uid":"x","Id":"arma_ferro","Wear":100}},"Bag":[{"Uid":"x","Id":"gibao_couro","Wear":100},{"Uid":"","Id":"gibao_couro"},{"Id":"gibao_couro"},{"Uid":"y","Id":"gibao_couro"}]}""", "warrior");
        var all = c.Eq.Values.Concat(c.Bag).Select(b => b.Uid).ToArray(); Assert.Equal(5, all.Distinct().Count()); Assert.False(all.Any(string.IsNullOrEmpty)); Assert.Equal("x", c.Eq["Weapon"].Uid); Assert.Equal("y", c.Bag[3].Uid); // o vestido e os que já eram únicos não mudam
    }

    // ===== 12. sair a pé em luta =====
    [Fact] public void Sair_a_pe_em_luta_nao_guarda_ate_a_luta_acabar_e_cair_la_fora_ainda_deixa_espolio()
    {
        var (z, p, m) = Inside(); var area = Data.RiskById["ronda"]; p.C.RiskMats["mascara"] = 12; p.C.RiskGold = 900; p.C.Gold = 0; Walk(z, p, area.X - area.R - 2, area.Z); Assert.True(z.EffectsForTest(p).Contains("risco"));
        m.MaxHp = m.Hp = 1e7; p.InvulnT = 0; Call(z, "Wound", p, 5.0, m, "golpe"); p.FoughtT = z.Now; m.Hp = 0; // o monstro some: sobra só o relógio da luta
        Walk(z, p, area.X - area.R - Data.RiskHyst - 3, area.Z, heal: false); Assert.Equal("ronda", p.C.Risk); Assert.Equal(12, p.C.RiskMats["mascara"]); Assert.Empty(Risk(p, "out"));
        var fx = z.EffectsForTest(p); Assert.True(fx.Contains("riscofora") && fx.Contains("risco")); // o aviso "saia da luta para guardar", ao lado do que está em risco
        // ouro de abate aqui fora, com a incursão ainda aberta, continua indo para a sacola
        Call(z, "StashStart", p); Assert.Equal(0, p.StashAt); // e não há fogueira que resolva no meio da luta
        // a luta acabou com ele fora: guarda sozinho, como a saída a pé de sempre
        p.Ev.Clear(); Run(z, Data.RiskCalm + .2); Assert.Equal("", p.C.Risk); Assert.Equal(12, Mat(p, "mascara")); Assert.Equal(0, p.C.RiskGold); Assert.True(p.C.Gold >= 900); Assert.Equal(900L, Convert.ToInt64(Risk(p, "out").Single()[4])); Assert.False(z.EffectsForTest(p).Contains("riscofora"));

        // outro herói: saiu em luta e caiu do lado de fora → espólio onde caiu, nada guardado
        var (z2, q, m2) = Inside(8); q.C.RiskMats["mascara"] = 5; q.C.RiskGold = 70; q.C.Gold = 0; Walk(z2, q, area.X - area.R - 2, area.Z); m2.MaxHp = m2.Hp = 1e7; q.InvulnT = 0; Call(z2, "Wound", q, 5.0, m2, "golpe"); q.FoughtT = z2.Now;
        Walk(z2, q, area.X - area.R - Data.RiskHyst - 3, area.Z, heal: false); Assert.Equal("ronda", q.C.Risk); q.InvulnT = 0; Call(z2, "Wound", q, 1e9, m2, "golpe"); Assert.True(q.Dead);
        Assert.Equal(5, q.C.Spoil!.Mats["mascara"]); Assert.Equal(70, q.C.Spoil.Gold); Assert.Equal(0, Mat(q, "mascara")); Assert.Equal(0, q.C.Gold); Assert.True(Zone.Dist(q.C.Spoil.X, q.C.Spoil.Z, area.X, area.Z) > area.R + Data.RiskHyst);
        // e voltar para dentro ainda em luta não fecha nem reabre nada: a incursão é a mesma
        var (z3, r, m3) = Inside(9); r.C.RiskGold = 10; Walk(z3, r, area.X - area.R - 2, area.Z); r.InvulnT = 0; Call(z3, "Wound", r, 5.0, m3, "golpe"); r.FoughtT = z3.Now; Walk(z3, r, area.X - area.R - Data.RiskHyst - 2, area.Z, heal: false); Walk(z3, r, area.X - area.R + 4, area.Z, heal: false);
        Assert.Equal("ronda", r.C.Risk); Assert.Equal(10, r.C.RiskGold); Assert.Empty(Risk(r, "out")); Assert.True(z3.EffectsForTest(r).Contains("risco"));
    }
    [Fact] public void Fechar_o_jogo_do_lado_de_fora_ainda_em_luta_vira_espolio_e_sacola_vazia_so_fecha_a_incursao()
    {
        var area = Data.RiskById["ronda"]; var (z, p, m) = Inside(); p.C.RiskGold = 300; p.C.Gold = 0; Walk(z, p, area.X - area.R - 2, area.Z); p.InvulnT = 0; Call(z, "Wound", p, 5.0, m, "golpe"); p.FoughtT = z.Now; Walk(z, p, area.X - area.R - Data.RiskHyst - 2, area.Z, heal: false);
        z.Leave(p.Id); Assert.Equal(300, p.C.Spoil!.Gold); Assert.Equal(0, p.C.Gold); Assert.Equal("", p.C.Risk);
        var (z2, q, m2) = Inside(8); Walk(z2, q, area.X - area.R - 2, area.Z); q.InvulnT = 0; Call(z2, "Wound", q, 5.0, m2, "golpe"); q.FoughtT = z2.Now; Walk(z2, q, area.X - area.R - Data.RiskHyst - 2, area.Z, heal: false); z2.Leave(q.Id); Assert.Equal("ronda", q.C.Risk); Assert.Null(q.C.Spoil);
        var z3 = new Zone(9) { ClockFixed = 1_000_100 }; var back = Add(z3, 1, c: Character.FromJson(q.C.ToJson(), "warrior")); Assert.Equal("", back.C.Risk); Assert.Null(back.C.Spoil); // incursão vazia gravada do lado de fora: só fecha
    }

    // ===== 13. o que não entra na partida =====
    [Fact] public void Arena_e_Vale_zeram_pelo_mesmo_ponto_o_que_vem_de_fora()
    {
        var z = new Zone(5) { Day = 21000, Season = 7 }; var a = Add(z, 1, "dark_mage", 30); var b = Add(z, 2, "warrior", 30);
        foreach (var p in new[] { a, b }) { p.Buffs["rage"] = z.Now + 30; p.Buffs["elx_forca"] = z.Now + 600; p.Souls = 6; p.SoulsT = z.Now + 30; p.Ready["meteor"] = z.Now + 50; p.SlowImm = z.Now + 9; }
        Duel(z, a, b); foreach (var p in new[] { a, b }) { Assert.False(p.Buffs.ContainsKey("rage")); Assert.True(p.Buffs.ContainsKey("elx_forca")); /* o elixir não é apagado (já não vale lá dentro: Zone.Elx) */ Assert.Equal(0, p.Souls); Assert.True(p.SoulsT <= z.Now); Assert.Empty(p.Ready); Assert.Equal(0, p.SlowImm); Assert.False(z.EffectsForTest(p).Contains("almas")); }
        var z2 = new Zone(5); var v = Add(z2, 1, "dark_mage", 30); v.Buffs["oath"] = z2.Now + 30; v.Souls = 6; v.SoulsT = z2.Now + 30; v.Ready["meteor"] = z2.Now + 50; z2.StartVale([v], []);
        Assert.False(v.Buffs.ContainsKey("oath")); Assert.Equal(0, v.Souls); Assert.True(v.SoulsT <= z2.Now); Assert.Empty(v.Ready);
        // o ponto é um só: as duas entradas chamam o mesmo método
        var dir = Path.Combine(Environment.GetEnvironmentVariable("REINO_API") ?? Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."), "src", "ReinoArcano.Api", "World"); if (!Directory.Exists(dir)) return; /* sem o código-fonte por perto (imagem de build), a parte de comportamento acima já valeu */
        var src = File.ReadAllText(Path.Combine(dir, "Zone.Arena.cs")) + File.ReadAllText(Path.Combine(dir, "Zone.Vale.cs"));
        Assert.Equal(2, src.Split("Unburden(p)").Length - 1); Assert.Equal(1, src.Split("void Unburden(Player p)").Length - 1); // Round (arena) e StartVale chamam; a definição é uma
    }

    // ===== 14. abandono =====
    [Fact] public void Abandono_antes_de_qualquer_dano_da_os_pontos_mas_nao_paga_e_nao_entra_no_balanco()
    {
        var z = new Zone(5) { Day = 21000, Season = 7 }; var a = Add(z, 1, "warrior", 30, acc: 100); var b = Add(z, 2, "mage", 30, acc: 200); long xp = a.C.Xp; int elo = a.C.Elo, eloB = b.C.Elo; long prize = 40 + a.C.Level * 8; bool Prized() => Ev(a, "gold").Any(e => Convert.ToInt64(e[1]) == prize); /* o ouro da vitória paga (as conquistas também dão ouro: por isso o teste olha o aviso, não o saldo) */
        Duel(z, a, b); Go(z, a); a.Ev.Clear(); Act(z, b, "arena", "leave"); Run(z, 6); Assert.Equal(0, a.Inst);
        Assert.True(a.C.Elo > elo && b.C.Elo < eloB, "os pontos seguem a regra: abandono é derrota inteira"); Assert.Equal(1, a.C.ArenaW); Assert.Equal(1, b.C.ArenaL);
        Assert.False(Prized()); Assert.Equal(xp, a.C.Xp); Assert.Empty(a.C.Mst.Where(u => u.Value > 0)); Assert.Equal(0, a.C.ArenaPaid); Assert.True(Heard(a, "sem ouro")); Assert.Empty(z.Docs.Bal); Assert.Empty(z.Docs.BalArms);
        // queda de conexão do rival antes do primeiro golpe: a mesma coisa (é o mesmo caminho)
        Duel(z, a, b); Go(z, a); a.Ev.Clear(); z.Leave(b.Id); Run(z, 6); Assert.False(Prized()); Assert.Equal(xp, a.C.Xp); Assert.Equal(0, a.C.ArenaPaid); Assert.Equal(2, a.C.ArenaW); b = Add(z, 2, "mage", 30, acc: 200, c: b.C); /* voltou ao jogo (jogador novo, mesmo personagem) */
        // abandono DEPOIS de dano trocado: paga (houve luta), mas continua fora das médias do balanço
        Duel(z, a, b); Go(z, a); MatchOf(z, a)!.Dmg[0] = .2; a.Ev.Clear(); Act(z, b, "arena", "leave"); Run(z, 6); Assert.True(Prized()); Assert.True(a.C.Xp > xp || a.C.Level > 30); Assert.Equal(1, a.C.ArenaPaid); Assert.Equal(Data.MstArenaWin, a.C.Mst.Values.Sum()); Assert.Empty(z.Docs.Bal);
        // partida lutada até o fim: entra no balanço
        z.Day++; Play(z, a, b); Assert.Single(z.Docs.Bal); Assert.Equal(1, z.Docs.Bal.Values.Single()[0]);
    }

    // ===== 15. missões que pedem monstro que só existe em terra de risco =====
    [Fact] public void Missoes_de_monstro_que_so_existe_em_terra_de_risco_pedem_um_terco_a_menos_e_avisam()
    {
        Assert.Equal("broken_seraph,high_wyvern,hollow_giant,kingsguard,star_eater", string.Join(",", Data.RiskOnly.OrderBy(s => s, StringComparer.Ordinal)));
        Assert.Equal(8, Data.RiskNeed("kingsguard", 12)); Assert.Equal(7, Data.RiskNeed("broken_seraph", 10)); Assert.Equal(27, Data.RiskNeed("high_wyvern", 40)); Assert.Equal(12, Data.RiskNeed("wolf", 12)); Assert.Equal(1, Data.RiskNeed("kingsguard", 1));
        var q = Data.Quests.ToDictionary(x => x.Id); Assert.Equal(8, q["guarda"].Count); Assert.Equal(8, q["asas"].Count); Assert.Equal(7, q["serafins"].Count);
        // toda missão e todo passo de montaria que pede essas espécies diz que é terra de risco, e o número do texto é o número pedido
        foreach (var x in Data.Quests.Where(x => Data.RiskOnly.Contains(x.Mob))) { Assert.Contains("terra de risco", x.Text); Assert.Contains($" {x.Count} ", x.Text); }
        foreach (var s in Data.RideQuests.Values.SelectMany(r => r.Steps).Where(s => Data.RiskOnly.Contains(s.Goal))) { Assert.Contains("terra de risco", s.Text); Assert.Contains($" {s.Count} ", s.Text); Assert.Equal(Data.RiskNeed(s.Goal, s.Count * 3 / 2), s.Count); }
        // a força dos monstros não mudou (continua a da terra de risco)
        var z = new Zone(3); var g = z.Mobs.First(m => m.S.Id == "kingsguard"); Assert.Equal("ronda", g.Risk); Assert.True(g.MaxHp > Data.MobById["kingsguard"].Hp * Data.RiskHpK * .99);
        // contrato de caça e tarefa de facção seguem a mesma conta
        Assert.Equal(7, Data.FacNeedOf("kingsguard")); Assert.Equal(Data.FacNeed, Data.FacNeedOf("orc"));
        var p = Add(z, 1, "warrior", 28); p.C.Fac = "vigilia"; p.C.FacMob = "kingsguard"; p.C.FacN = 6; Call(z, "FacKill", p, g, false); Assert.Equal(7, p.C.FacN); Assert.True(Heard(p, "Tarefa da facção cumprida")); Call(z, "FacKill", p, g, false); Assert.Equal(7, p.C.FacN);
        var me = z.Me(p); var fac = me.GetType().GetProperty("fac")!.GetValue(me)!; Assert.Equal(7, (int)fac.GetType().GetProperty("need")!.GetValue(fac)!);
        // quem já tinha passado do número novo entrega normalmente
        p.C.Quest = Array.FindIndex(Data.Quests, x => x.Id == "guarda"); p.C.QuestN = 9; p.Ev.Clear(); z.Handle(p, new QuestCmd()); Assert.Contains(Ev(p, "quest"), e => (string)e[1] == "done");
    }

    // ===== 16. ficha de partida sem alocação =====
    [Fact] public void Ficha_de_partida_e_uma_so_por_classe()
    {
        foreach (var cls in Data.Classes.Keys) { var a = new Character { Cls = cls, Level = 3 }; var b = new Character { Cls = cls, Level = 90 }; Assert.Same(Data.Leveled(a), Data.Leveled(b)); Assert.Equal(Data.PvpLv, Data.Leveled(a).Lv); }
        Assert.False(ReferenceEquals(Data.Leveled(new Character { Cls = "mage" }), Data.Leveled(new Character { Cls = "warrior" })));
        var c = new Character { Cls = "warrior", Level = 50 }; var before = GC.GetAllocatedBytesForCurrentThread(); double sum = 0; for (int i = 0; i < 1000; i++) sum += Data.Leveled(c).Hp; Assert.True(GC.GetAllocatedBytesForCurrentThread() - before < 4000 && sum > 0, "Leveled não pode alocar por leitura");
    }
}
