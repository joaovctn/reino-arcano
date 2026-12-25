using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v69: procurar grupo, facções, baú da conta e painel de saúde.
public class WorldV69Tests
{
    private static Player Add(Zone z, int id, string cls, int lv = 12) { var c = Character.FromJson(null, cls); c.Level = lv; c.Gold = 20_000; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = p.C.MaxHp; p.X = 0; p.Z = 6; return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double s) { for (double t = 0; t < s - .001; t += .05) z.Tick(.05); }
    private static int Count(Player p, string kind) => p.Ev.Count(e => (string)e[0] == kind);
    private static void Kill(Zone z, Player p, string sp) { var m = z.Mobs.First(o => o.S.Id == sp && o.Alive && !o.Boss); p.X = m.X = 98; p.Z = 25.5; m.Z = 24; m.HomeX = 98; m.HomeZ = 24; m.State = 0; m.Job = null; m.StunT = 9; m.Threat[p.Id] = m.MaxHp; m.Hp = 1; p.InvulnT = 9; p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.False(m.Alive); p.X = 0; p.Z = 6; }

    [Fact]
    public void Quem_procura_a_mesma_coisa_vira_grupo_na_hora()
    {
        var z = new Zone(3); var a = Add(z, 1, "warrior"); var b = Add(z, 2, "warrior", 13); var c = Add(z, 3, "mage", 14); Act(z, a, "find", "join", "cripta"); Assert.Null(a.Party); Act(z, c, "find", "join", "fornalha"); Assert.Null(c.Party);
        Act(z, b, "find", "join", "cripta"); Assert.Same(a.Party, b.Party); Assert.Equal(2, a.Party!.Members.Count); Assert.Equal(1, Count(b, "found")); Act(z, c, "find", "enter", "1"); Assert.Equal(3, a.Party.Members.Count); Assert.Same(a, a.Party.Members[0]);
        var d = Add(z, 4, "archer"); Act(z, d, "find", "join", "cripta"); Assert.Equal(4, a.Party.Members.Count); var e = Add(z, 5, "archer"); Act(z, e, "find", "join", "cripta"); Assert.Null(e.Party); Assert.Equal(4, a.Party.Members.Distinct().Count());
    }
    [Fact]
    public void Quadro_respeita_nivel_lider_e_lugar()
    {
        var z = new Zone(3); var a = Add(z, 1, "warrior", 5); var b = Add(z, 2, "mage", 12); Act(z, a, "find", "join", "fornalha"); Assert.Null(a.Party); Act(z, a, "find", "join", "cripta"); Act(z, b, "find", "join", "cripta"); Assert.Null(b.Party); Act(z, b, "find", "enter", "1"); Assert.Null(b.Party); // 7 níveis de diferença
        Act(z, a, "find", "join", "nada"); var c = Add(z, 3, "archer", 12); Act(z, c, "find", "join", "cripta"); Assert.Same(b.Party, c.Party); Act(z, c, "find", "join", "mundo"); Assert.True(c.Ev.Any(e => (string)e[0] == "msg" && ((string)e[1]).Contains("líder")));
        b.Inst = 9; Run(z, 1.1); var d = Add(z, 4, "dark_mage", 12); Act(z, d, "find", "join", "cripta"); Assert.Null(d.Party);
    }
    [Fact]
    public void Prefere_a_classe_que_falta_e_limpa_quem_saiu()
    {
        var z = new Zone(3); var a = Add(z, 1, "warrior"); var b = Add(z, 2, "mage"); Act(z, a, "find", "join", "caca"); Act(z, b, "find", "leave"); a.C.Level = 12; Act(z, a, "find", "leave"); Act(z, b, "find", "join", "caca"); Assert.Null(b.Party); Act(z, b, "find", "leave");
        Act(z, a, "find", "join", "caca"); var far = Add(z, 6, "mage", 19); Act(z, far, "find", "join", "caca"); Assert.Null(far.Party); var w = Add(z, 3, "warrior", 15); // cabe com os dois; o mago traz classe nova
        Act(z, w, "find", "join", "caca"); Assert.Same(far.Party, w.Party); z.Leave(1); Run(z, 1.1); var c = Add(z, 4, "archer", 9); Act(z, c, "find", "join", "caca"); Assert.Null(c.Party);
    }
    [Fact]
    public void Dois_grupos_se_juntam_sem_perder_ninguem()
    {
        var z = new Zone(3); var p = Enumerable.Range(1, 4).Select(i => Add(z, i, "mage")).ToArray(); Act(z, p[0], "party", "invite", "2"); Act(z, p[1], "party", "accept", "1"); Act(z, p[2], "party", "invite", "4"); Act(z, p[3], "party", "accept", "3"); Act(z, p[0], "find", "join", "cripta"); Act(z, p[2], "find", "join", "cripta");
        Assert.Equal(4, p[0].Party!.Members.Count); foreach (var q in p) Assert.Same(p[0].Party, q.Party); Act(z, p[2], "party", "leave"); Assert.Equal(3, p[0].Party!.Members.Count);
    }

    [Fact]
    public void Faccao_respeito_posto_bencao_e_troca()
    {
        var z = new Zone(3) { Day = 100 }; var p = Add(z, 1, "warrior"); Kill(z, p, "orc"); Assert.Equal(3, p.C.Rep["vigilia"]); Assert.False(p.C.Rep.ContainsKey("cinza")); Act(z, p, "fac", "pledge", "vigilia"); Assert.Equal("vigilia", p.C.Fac); Kill(z, p, "orc"); Assert.Equal(9, p.C.Rep["vigilia"]); Assert.Equal(6L, z.Docs.FacPts["vigilia"]);
        p.C.Level = 20; Kill(z, p, "goblin"); Assert.Equal(9, p.C.Rep["vigilia"]); // fraco demais
        var gold = p.C.Gold; Act(z, p, "fac", "pledge", "trilha"); Assert.Equal(gold - Data.FacSwap, p.C.Gold); Assert.Equal(9, p.C.Rep["vigilia"]); p.X = 200; Act(z, p, "fac", "pledge", "cinza"); Assert.Equal("trilha", p.C.Fac); var q = Add(z, 2, "mage", 4); Act(z, q, "fac", "pledge", "cinza"); Assert.Equal("", q.C.Fac);
    }
    [Fact]
    public void Faccao_tarefa_loja_e_titulo()
    {
        var z = new Zone(3) { Day = 100 }; var p = Add(z, 1, "warrior"); Act(z, p, "fac", "pledge", "vigilia"); for (int k = 0; k < Data.FacTasks; k++) { Act(z, p, "fac", "task"); Assert.True(Data.Fac("vigilia")!.Foes.Contains(p.C.FacMob)); Act(z, p, "fac", "task"); Assert.Equal(k, p.C.FacDone); p.C.FacN = Data.FacNeed; Act(z, p, "fac", "task"); Assert.Equal(k + 1, p.C.FacDone); } Act(z, p, "fac", "task"); Assert.Equal("", p.C.FacMob); Assert.True(p.C.Rep["vigilia"] >= 450);
        p.C.Gold = 20_000; Act(z, p, "fac", "buy", "fac_manto_vigilia"); Assert.False(p.C.Bag.Any(b => b.Id == "fac_manto_vigilia")); p.C.Rep["vigilia"] = 900; Act(z, p, "fac", "buy", "fac_manto_vigilia"); Assert.True(p.C.Bag.Any(b => b.Id == "fac_manto_vigilia")); Assert.Equal(20_000L - Data.FacPriceA, p.C.Gold); Act(z, p, "fac", "buy", "fac_bastiao"); Act(z, p, "fac", "buy", "fac_capuz"); Assert.Equal(1, p.C.Bag.Count);
        Act(z, p, "title", "escudo_valdoria"); Assert.Equal("", p.C.Title); p.C.Rep["vigilia"] = 4500; Act(z, p, "title", "escudo_valdoria"); Assert.Equal("Escudo de Valdória", Zone.TitleOf(p.C)); var c = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal("vigilia", c.Fac); Assert.Equal(4500, c.Rep["vigilia"]);
    }
    [Fact]
    public void Semana_vira_na_segunda_e_o_vencedor_ganha_experiencia()
    {
        var mon = 7 * 3000 - 3; Assert.Equal(DayOfWeek.Monday, DateTime.UnixEpoch.AddDays(mon).DayOfWeek); var z = new Zone(3) { Day = mon }; var p = Add(z, 1, "warrior", 13); Act(z, p, "fac", "pledge", "vigilia"); Kill(z, p, "orc"); var win = z.Docs.FacPts["vigilia"]; Assert.True(win > 0); int Xp() { p.Ev.Clear(); p.C.Xp = 0; Kill(z, p, "orc"); return (int)p.Ev.First(e => (string)e[0] == "xp")[1]; }
        z.Day = mon + 6; Run(z, 1.1); Assert.Equal("", z.Docs.FacWin); var a = Xp(); z.Day = mon + 7; Run(z, 1.1); Assert.Equal("vigilia", z.Docs.FacWin); Assert.Equal(0, z.Docs.FacPts.Count); var b = Xp(); Assert.True(b > a * 1.08, $"{a} {b}"); z.Day = mon + 21; Run(z, 1.1); Assert.Equal("", z.Docs.FacWin); // semana sem ninguém: ninguém vence
    }
    [Fact]
    public void Cada_faccao_tem_inimigos_itens_e_titulo_que_existem()
    {
        foreach (var f in Data.Factions) { foreach (var m in f.Foes) Assert.True(Data.MobById.ContainsKey(m), m); Assert.True(Data.Items.ContainsKey(f.ItemA) && Data.Items.ContainsKey(f.ItemB) && Data.Titles.Any(t => t.Id == f.Title)); foreach (var lv in Enumerable.Range(1, 20)) Assert.True(f.Foes.Length > 0); }
        Assert.Equal(Data.Mobs.Length, Data.Factions.SelectMany(f => f.Foes).Distinct().Count()); Assert.Equal(Data.Mobs.Length, Data.Factions.Sum(f => f.Foes.Length));
    }

    [Fact]
    public void Bau_nao_cria_nem_some_com_nada()
    {
        var z = new Zone(3); var p = Add(z, 1, "warrior"); var saves = 0; z.Checkpoint += _ => saves++; z.GiveItem(p, "arma_ferro"); z.GiveItem(p, "gibao_couro"); var uid = p.C.Bag[0].Uid; p.C.Bag[0].Plus = 5; saves = 0; Act(z, p, "bank", "put", uid); Assert.Equal(1, p.C.Bag.Count); Assert.Equal(5, p.Vault.Items.Single().Plus); Assert.True(p.Vault.Used); Assert.Equal(1, saves); Act(z, p, "bank", "put", uid); Assert.Equal(1, p.Vault.Items.Count);
        Act(z, p, "bank", "gold", "5000"); Assert.Equal(15_000L, p.C.Gold); Assert.Equal(5000L, p.Vault.Gold); Act(z, p, "bank", "gold", "999999999"); Assert.Equal(20_000L, p.Vault.Gold); Assert.Equal(0L, p.C.Gold); Act(z, p, "bank", "gold", "-999999999"); Assert.Equal(20_000L, p.C.Gold); Act(z, p, "bank", "gold", "-9223372036854775808"); Assert.Equal(20_000L, p.C.Gold);
        p.X = 300; Act(z, p, "bank", "take", uid); Assert.Equal(1, p.Vault.Items.Count); p.X = Data.PostX; p.Z = Data.PostZ; Act(z, p, "bank", "take", uid); Assert.Equal(0, p.Vault.Items.Count); Assert.Equal(2, p.C.Bag.Count);
    }
    [Fact]
    public void Bau_tem_teto_cresce_e_sobrevive_a_gravacao()
    {
        var z = new Zone(3); var p = Add(z, 1, "warrior"); for (int i = 0; i < Data.VaultBase; i++) p.Vault.Items.Add(new BagItem { Uid = "u" + i, Id = "arma_ferro" }); z.GiveItem(p, "arma_ferro"); var uid = p.C.Bag[0].Uid; Act(z, p, "bank", "put", uid); Assert.Equal(1, p.C.Bag.Count); Act(z, p, "bank", "grow"); Assert.Equal(19_500L, p.C.Gold); Act(z, p, "bank", "put", uid); Assert.Equal(21, p.Vault.Items.Count); Act(z, p, "bank", "grow"); Act(z, p, "bank", "grow"); var g = p.C.Gold; Act(z, p, "bank", "grow"); Assert.Equal(g, p.C.Gold); Assert.Equal(50, p.Vault.Size);
        var v = Vault.FromJson(p.Vault.ToJson()); Assert.Equal(21, v.Items.Count); Assert.Equal(50, v.Size); Assert.Equal(0, Vault.FromJson(null).Items.Count); var broke = false; try { Vault.FromJson("{quebrado"); } catch (System.Text.Json.JsonException) { broke = true; } Assert.True(broke);
        while (p.C.Bag.Count < Data.BagSize) p.C.Bag.Add(new BagItem { Uid = "b" + p.C.Bag.Count, Id = "arma_ferro" }); Act(z, p, "bank", "take", uid); Assert.Equal(21, p.Vault.Items.Count);
    }

    private class Clock : TimeProvider { public DateTimeOffset T = new(2026, 12, 25, 12, 0, 0, TimeSpan.Zero); public override DateTimeOffset GetUtcNow() => T; }
    [Fact]
    public void Painel_resume_por_minuto_com_teto_e_nao_mostra_a_mensagem_do_erro()
    {
        var c = new Clock(); var h = new Health(c); h.Tick(4, 3, 1, 2, 0); h.Tick(120, 5, 9, 1, 1); h.Cmd(true); h.Cmd(false); h.Save(80, true); h.Save(900, false); for (int i = 0; i < 40; i++) h.Error("gravação", new InvalidOperationException("Host=banco;Password=segredo"));
        var j = System.Text.Json.JsonSerializer.Serialize(h.Snapshot()); Assert.False(j.Contains("segredo")); Assert.True(j.Contains("InvalidOperationException")); using var d = System.Text.Json.JsonDocument.Parse(j); var m = d.RootElement.GetProperty("minutes")[0]; Assert.Equal(62.0, m.GetProperty("tick").GetDouble()); Assert.Equal(1, m.GetProperty("Slow").GetInt32()); Assert.Equal(5, m.GetProperty("Players").GetInt32()); Assert.Equal(20, d.RootElement.GetProperty("errors").GetArrayLength());
        for (int i = 0; i < 400; i++) { c.T = c.T.AddMinutes(1); h.Tick(1, 1, 0, 0, 0); } using var e = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(h.Snapshot())); Assert.Equal(Health.Keep, e.RootElement.GetProperty("minutes").GetArrayLength());
    }

    // ---------- auditoria v66-v70 ----------
    [Fact]
    public void Presa_espinhosa_morre_mesmo_se_espinhos_matarem_o_jogador()
    {
        var z = new Zone(7); var p = Add(z, 1, "archer", 15);
        Assert.True(z.StartHunt("wolf"));
        var prey = z.CurrentHunt!.Prey; prey.Affix = ["espinhosa"]; prey.Hp = 1;
        p.X = prey.X; p.Z = prey.Z; p.InvulnT = 0; p.Hp = 1;
        z.Handle(p, new CastCmd("basic_arrow", 0)); z.Handle(p, new HitCmd([prey.Id]));
        Assert.True(p.Dead); Assert.False(prey.Alive); Assert.Null(z.CurrentHunt);
    }

    [Fact]
    public void Walls_Path_suporta_chamadas_paralelas_sem_corromper()
    {
        Parallel.For(0, 24, i =>
        {
            var path = Walls.Path(-20 + i % 5, -20, 25, 25);
            Assert.NotNull(path); Assert.NotEmpty(path!);
        });
    }

    [Fact]
    public void Procurar_grupo_recusa_morto_ou_membro_em_instancia()
    {
        var z = new Zone(9); var a = Add(z, 1, "warrior", 10); var b = Add(z, 2, "archer", 10); var c = Add(z, 3, "mage", 10);
        a.Dead = true; Act(z, a, "find", "join", "mundo"); Assert.Null(((dynamic)z.Me(a)).seek);
        a.Dead = false; Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1");
        b.Inst = 99; Act(z, a, "find", "join", "mundo"); Assert.Null(((dynamic)z.Me(a)).seek);
        Act(z, c, "find", "join", "mundo"); Act(z, a, "find", "enter", "3"); Assert.NotEqual(c.Party, a.Party);
    }
}
