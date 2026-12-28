using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// O mundo online sem rede e sem banco: o tempo anda quando o teste manda.
public class WorldZoneTests
{
    private static (Zone Z, Player P) New(string cls = "warrior", int id = 1) { var z = new Zone(7); var p = Add(z, id, cls); return (z, p); }
    private static Player Add(Zone z, int id, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, Character.FromJson(null, cls)); z.Join(p); return p; }
    private static void Run(Zone z, double sec) { for (double t = 0; t < sec - .001; t += .1) z.Tick(.1); }
    private static Mob Wolf(Zone z) => z.Mobs.First(m => m.S.Id == "wolf" && m.Alive);
    // o teste coloca o herói ao lado do monstro; no jogo ele tem de andar até lá
    private static void Beside(Player p, Mob m) { p.X = m.X + 1.5; p.Z = m.Z; }
    private static bool Got(Player p, string kind) => p.Ev.Any(e => (string)e[0] == kind);

    [Fact]
    public void Andar_vale_mas_teleporte_e_desfeito()
    {
        var (z, p) = New();
        z.Handle(p, new MoveCmd(5, 20, 0)); Assert.Equal(5.0, p.X);
        z.Handle(p, new MoveCmd(400, 400, 0)); Assert.Equal(5.0, p.X); Assert.True(Got(p, "fix"));
        z.Handle(p, new MoveCmd(double.NaN, 0, 0)); Assert.Equal(5.0, p.X);
        for (int i = 0; i < 100; i++) { z.Tick(.1); z.Handle(p, new MoveCmd(p.X + 2.3, 20, 0)); } // 23 m/s cabe no limite
        Assert.Equal(235.0, Math.Round(p.X));
    }

    [Fact]
    public void Acerto_sem_lancamento_nao_da_dano()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m);
        z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp);
        z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.True(m.Hp < m.MaxHp);
        var hp = m.Hp; for (int i = 0; i < 50; i++) z.Handle(p, new HitCmd([m.Id])); Assert.Equal(hp, m.Hp); // repetir a mensagem não repete o dano
    }

    [Fact]
    public void Recarga_mana_classe_e_alcance_sao_do_servidor()
    {
        var (z, p) = New(); p.C.Level = 9; var m = Wolf(z); Beside(p, m);
        z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, p.Mp);
        z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, p.Mp); Assert.True(Got(p, "no"));
        z.Handle(p, new CastCmd("shadow_nova", 0)); Assert.Equal(65.0, p.Mp); // magia de outra classe
        p.X = m.X + 60; z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp); // longe demais
    }

    [Fact]
    public void Matar_da_ouro_xp_e_o_monstro_renasce()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m); Kill(z, p, m);
        Assert.True(p.C.Gold > 0); Assert.True(p.C.Xp > 0); Assert.False(m.Alive);
        Beside(p, m); Run(z, 20); Assert.True(m.Alive); Assert.Equal(m.MaxHp, m.Hp);
    }
    private static void Kill(Zone z, Player p, Mob m)
    {
        for (int i = 0; i < 4000 && m.Alive; i++) { p.Hp = p.C.MaxHp; Beside(p, m); m.StunT = 1; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); if (m.Alive) z.Tick(.1); }
        Assert.False(m.Alive);
    }

    [Fact]
    public void Dois_jogadores_no_mesmo_monstro_recebem_os_dois()
    {
        var (z, a) = New(); var b = Add(z, 2); var m = Wolf(z);
        for (int i = 0; i < 200 && m.Alive; i++) foreach (var p in new[] { a, b }) { p.Hp = p.C.MaxHp; Beside(p, m); m.StunT = 1; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); if (m.Alive) z.Tick(.1); }
        Assert.True(a.C.Gold > 0); Assert.True(b.C.Gold > 0);
        Assert.True(System.Text.Json.JsonSerializer.Serialize(z.View(a)).Contains("Heroi2")); // um enxerga o outro
    }

    [Fact]
    public void Lobo_provocado_ataca_e_a_cidade_protege()
    {
        var (z, p) = New("mage"); var m = Wolf(z); Run(z, 4); Beside(p, m); Run(z, 3); Assert.Equal(p.C.MaxHp, p.Hp); // passivo: não começa a briga
        m.Threat[p.Id] = 5; Run(z, 6); Assert.True(p.Hp < p.C.MaxHp);
        p.X = 0; p.Z = 0; Run(z, 12); Assert.Equal(p.C.MaxHp, p.Hp); Assert.True(m.State is 0 or 1 or 4);
    }

    [Fact]
    public void Morrer_trava_as_acoes_e_renascer_volta_para_a_cidade()
    {
        var (z, p) = New(); var m = Wolf(z); Run(z, 4); Beside(p, m); p.Hp = 1; m.Threat[p.Id] = 5; Run(z, 6);
        Assert.True(p.Dead); Assert.True(Got(p, "dead"));
        var x = p.X; z.Handle(p, new MoveCmd(p.X + 1, p.Z, 0)); Assert.Equal(x, p.X);
        z.Handle(p, new RespawnCmd()); Assert.False(p.Dead); Assert.Equal(Data.SpawnZ, p.Z); Assert.Equal(p.C.MaxHp, p.Hp);
    }

    [Fact]
    public void Vender_duas_vezes_paga_uma_e_equipar_nao_copia()
    {
        var (z, p) = New(); z.GiveItem(p, "arma_ferro"); var uid = p.C.Bag[0].Uid; p.C.Level = 5;
        z.Handle(p, new EquipCmd(uid)); Assert.Equal(0, p.C.Bag.Count); Assert.Equal(1, p.C.Eq.Count);
        z.Handle(p, new SellCmd(uid)); Assert.Equal(0L, p.C.Gold); // vestido não se vende
        z.Handle(p, new EquipCmd(uid)); Assert.Equal(1, p.C.Bag.Count);
        z.Handle(p, new SellCmd(uid)); z.Handle(p, new SellCmd(uid)); Assert.Equal(45L, p.C.Gold); Assert.Equal(0, p.C.Bag.Count);
    }

    [Fact]
    public void Comprar_exige_ouro_e_nao_vende_item_raro()
    {
        var (z, p) = New(); z.Handle(p, new BuyCmd("arma_ferro")); Assert.Equal(0, p.C.Bag.Count);
        p.C.Gold = 10_000; z.Handle(p, new BuyCmd("arma_runica")); Assert.Equal(0, p.C.Bag.Count);
        z.Handle(p, new BuyCmd("arma_ferro")); Assert.Equal(1, p.C.Bag.Count); Assert.Equal(9820L, p.C.Gold);
        p.X = 300; z.Handle(p, new BuyCmd("hp")); Assert.Equal(9820L, p.C.Gold); // longe da loja
    }

    [Fact]
    public void Missao_dos_lobos_do_aceite_ao_premio()
    {
        var (z, p) = New(); p.X = 10; p.Z = -6; z.Handle(p, new QuestCmd()); Assert.Equal(0, p.C.QuestN);
        for (int k = 0; k < 8; k++) { var m = z.Mobs.Where(w => w.S.Id == "wolf" && w.Alive).First(); Kill(z, p, m); }
        Assert.Equal(8, p.C.QuestN); p.X = 10; p.Z = -6; z.Handle(p, new QuestCmd());
        Assert.Equal(1, p.C.Quest); Assert.True(p.C.Bag.Any(b => b.Id == "manto_lobo")); Assert.True(p.C.Level >= 2);
    }

    [Fact]
    public void Personagem_gravado_volta_igual_e_gravacao_estragada_nao_derruba()
    {
        var (z, p) = New(); z.GiveItem(p, "gibao_couro"); p.C.Gold = 77; p.C.Level = 4; Zone.StorePos(p);
        var c = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal(77L, c.Gold); Assert.Equal(4, c.Level); Assert.Equal(p.C.Bag[0].Uid, c.Bag[0].Uid);
        Assert.Equal(1, Character.FromJson("{quebrado", "archer").Level);
        Assert.Equal(0, Character.FromJson("""{"Bag":[{"Uid":"x","Id":"espada_de_deus"}],"Level":999}""", "archer").Bag.Count);
    }

    [Fact]
    public void Conversa_e_limpa_e_limitada() { Assert.Equal("oi b", Zone.Clean(" oi <b>\n")); Assert.Equal(120, Zone.Clean(new string('a', 500)).Length); }

    [Fact]
    public void Toda_missao_e_todo_saque_apontam_para_algo_que_existe()
    {
        foreach (var q in Data.Quests) { Assert.True(q.Item is null || Data.Items.ContainsKey(q.Item)); var goal = q.Mob.Split(':'); Assert.True(goal[0] == "mat" ? Data.Mats.ContainsKey(goal[1]) : goal[0] == "run" ? goal[1] is "cripta" or "fornalha" or "catedral" or "heroica" or "raiz" or "trono" or "carcaca" : goal[0] == "choice" ? Data.Choices.ContainsKey(goal[1]) : q.Mob == "boss:mundial" || q.Mob.StartsWith("boss:") ? q.Mob == "boss:mundial" || Data.Camps.Any(c => c.Id == q.Mob[5..] && c.BossName is not null) : Data.Camps.Any(c => c.Mob == q.Mob)); }
        foreach (var (mob, item, _) in Data.Drops) { Assert.True(Data.MobById.ContainsKey(mob)); Assert.True(Data.Items.ContainsKey(item)); }
        foreach (var c in Data.Camps.Where(c => c.Mob != Data.Dummy)) Assert.True(Math.Sqrt(c.X * c.X + c.Z * c.Z) - c.R > Data.SafeR); // nenhum acampamento dentro da cidade
    }

    // ---------- v61 ----------
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static bool Said(Player p, string kind) => p.Ev.Any(e => (string)e[0] == kind);
    private static bool Said(Player p, string kind, string val) => p.Ev.Any(e => (string)e[0] == kind && e.Skip(1).Any(v => v?.ToString() == val));

    [Fact]
    public void Tecnica_evolui_com_uso_e_o_caminho_muda_o_golpe()
    {
        var (z, p) = New(); Act(z, p, "path", "heavy_cleave", "a"); Assert.Equal(0, p.C.Path.Count); // cedo demais
        p.C.Uses["heavy_cleave"] = Data.RankAt[0]; Act(z, p, "path", "heavy_cleave", "a"); Assert.Equal("a", p.C.Path["heavy_cleave"]);
        var s = Data.Skills["heavy_cleave"]; Assert.True(Zone.Evolved(s, Zone.PathOf(p, s.Id)).Mult > s.Mult * 1.4); Assert.Equal(1.65, s.Mult);
        Act(z, p, "path", "heavy_cleave", "b"); Assert.Equal("a", p.C.Path["heavy_cleave"]); // trocar custa ouro
        p.C.Gold = 1000; Act(z, p, "path", "heavy_cleave", "b"); Assert.Equal("b", p.C.Path["heavy_cleave"]); Assert.Equal(750L, p.C.Gold);
        Act(z, p, "path", "shadow_nova", "a"); Assert.Equal(1, p.C.Path.Count); // técnica de outra classe
    }

    [Fact]
    public void Combo_exige_outra_classe()
    {
        var (z, w) = New(); var mage = Add(z, 2, "mage"); mage.C.Level = 3; var m = Wolf(z); m.Fx["chill"] = (99, w.Id, "warrior", 0, 99); Beside(w, m); m.StunT = 5;
        z.Handle(w, new CastCmd("heavy_cleave", 0)); z.Handle(w, new HitCmd([m.Id])); Assert.False(Got(w, "combo")); // ele mesmo congelou
        m = z.Mobs.Last(x => x.S.Id == "wolf"); Beside(w, m); Beside(mage, m); z.Handle(mage, new CastCmd("ice", 0)); z.Handle(mage, new HitCmd([m.Id])); Assert.True(m.Fx.ContainsKey("chill"));
        Run(z, 1.6); Beside(w, m); z.Handle(w, new CastCmd("heavy_cleave", 0)); z.Handle(w, new HitCmd([m.Id])); Assert.True(Said(w, "combo", "ESTILHAÇO")); Assert.True(Said(mage, "combo", "ESTILHAÇO"));
    }

    [Fact]
    public void Grupo_divide_a_vitoria_com_quem_esta_perto()
    {
        var (z, a) = New(); var b = Add(z, 2); var c = Add(z, 3); Act(z, a, "party", "invite", "2"); Act(z, c, "party", "accept", "1"); Assert.True(c.Party is null); // sem convite
        Act(z, b, "party", "accept", "1"); Assert.Equal(2, a.Party!.Members.Count);
        var m = Wolf(z); Beside(b, m); c.X = 0; Kill(z, a, m); Assert.True(b.C.Gold > 0); Assert.Equal(0L, c.C.Gold);
        z.Leave(1); Assert.True(b.Party is null);
    }

    [Fact]
    public void Troca_move_itens_uma_vez_e_mudar_a_oferta_derruba_o_aceite()
    {
        var (z, a) = New(); var b = Add(z, 2); z.GiveItem(a, "arma_ferro"); b.C.Gold = 500; var uid = a.C.Bag[0].Uid; Act(z, a, "trade", "ask", "2"); Act(z, b, "trade", "accept", "1");
        Act(z, a, "trade", "offer", "0", uid); Act(z, b, "trade", "offer", "300"); Act(z, a, "trade", "ok"); Act(z, b, "trade", "offer", "1"); Act(z, b, "trade", "ok"); Assert.Equal(500L, b.C.Gold); // golpe clássico: baixar o preço no fim
        Act(z, b, "trade", "offer", "300"); Act(z, a, "trade", "ok"); Act(z, b, "trade", "ok"); Assert.Equal(300L, a.C.Gold); Assert.Equal(200L, b.C.Gold); Assert.Equal(0, a.C.Bag.Count); Assert.Equal(uid, b.C.Bag[0].Uid);
        Act(z, a, "trade", "ok"); Assert.Equal(1, b.C.Bag.Count);
        Act(z, a, "trade", "ask", "2"); Act(z, b, "trade", "accept", "1"); Act(z, b, "trade", "offer", "0", uid); var goldBefore = b.C.Gold; z.Handle(b, new SellCmd(uid)); Assert.Equal(goldBefore, b.C.Gold); Assert.Single(b.C.Bag); // venda bloqueada durante troca aberta
    }

    [Fact]
    public void Mercado_paga_vendedor_offline_e_ninguem_compra_duas_vezes()
    {
        var (z, a) = New(); z.GiveItem(a, "arma_ferro"); a.C.Bag[0].Plus = 3; Act(z, a, "market", "sell", a.C.Bag[0].Uid, "200"); Assert.Equal(0, a.C.Bag.Count); var id = z.Docs.Market[0].Id.ToString(); z.Leave(1);
        var b = Add(z, 2); var c = Add(z, 3); b.C.Gold = c.C.Gold = 500; Act(z, b, "market", "buy", id); Act(z, c, "market", "buy", id); Assert.Equal(300L, b.C.Gold); Assert.Equal(500L, c.C.Gold); Assert.Equal(3, b.C.Bag[0].Plus);
        var docs = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal(190L, docs.Mail[1].Gold); // sobrevive a gravar e ler
        var back = new Player(9, 1, "Heroi1", a.C); z.Join(back); Assert.Equal(190L, back.C.Gold); Assert.Equal(0, z.Docs.Mail.Count);
    }

    [Fact]
    public void Cripta_e_particular_e_termina_com_premio()
    {
        var (z, a) = New(); var b = Add(z, 2); var fora = Add(z, 3); a.C.Level = b.C.Level = 6; Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1");
        Act(z, b, "crypt", "enter"); Assert.Equal(0, b.Inst); Act(z, a, "crypt", "enter"); Assert.True(a.Inst > 0); Assert.Equal(a.Inst, b.Inst); Assert.Equal(0, fora.Inst);
        fora.X = a.X; fora.Z = a.Z; Assert.False(System.Text.Json.JsonSerializer.Serialize(z.View(fora)).Contains("Heroi1")); fora.X = 0; fora.Z = 14;
        var mine = z.Mobs.Where(m => m.Inst == a.Inst).ToArray(); Assert.Equal(12, mine.Length); a.C.Gold = 0;
        for (int i = 0; i < 40 && z.Mobs.Any(m => m.Inst == a.Inst && m.Alive); i++) foreach (var m in z.Mobs.Where(m => m.Inst == a.Inst && m.Alive).ToArray()) { m.Hp = 1; Kill(z, a, m); }
        Assert.True(Said(a, "crypt", "win")); Assert.True(Said(b, "crypt", "win")); Assert.True(a.C.Bag.Count > 0); a.Hp = 999; b.Hp = 999; Run(z, 45); Assert.Equal(0, a.Inst); Assert.False(z.Mobs.Any(m => m.Inst != 0));
    }

    [Fact]
    public void Chefe_chama_ajuda_e_enfurece()
    {
        var (z, p) = New(); p.C.Level = 12; var k = z.Mobs.First(m => m.Camp.Id == "krag"); var n = z.Mobs.Count; k.Hp = k.MaxHp * .5; Beside(p, k); k.StunT = 3; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([k.Id]));
        Assert.Equal(2, k.Phase); Assert.Equal(n + 4, z.Mobs.Count); k.Hp = k.MaxHp * .2; Run(z, .5); Beside(p, k); p.Hp = 999; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([k.Id])); Assert.Equal(3, k.Phase);
    }

    [Fact]
    public void Invasao_sem_defesa_derruba_o_portao_e_com_defesa_paga()
    {
        var (z, p) = New(); Assert.True(z.StartInvasion()); Assert.False(z.StartInvasion()); Run(z, 200); Assert.True(Said(p, "inv", "lose")); Assert.False(z.Invaded);
        z.StartInvasion(); p.C.Gold = 0; for (int i = 0; i < 900 && z.Invaded; i++) { p.InvulnT = 99; p.Ev.Clear(); Run(z, .5); foreach (var m in z.Mobs.Where(m => m.Camp.Id == "invasao" && m.Alive).ToArray()) { m.Hp = 1; Kill(z, p, m); } } Assert.True(Said(p, "inv", "win")); Assert.True(p.C.Gold > 100);
    }

    [Fact]
    public void Forja_cobra_sempre_e_nunca_destroi()
    {
        var (z, p) = New(); z.GiveItem(p, "arma_ferro"); var b = p.C.Bag[0]; Act(z, p, "forge", b.Uid); Assert.Equal(0, b.Plus); p.C.Gold = 1_000_000; for (int i = 0; i < 200; i++) Act(z, p, "forge", b.Uid); Assert.Equal(Data.ForgeOdds.Length, b.Plus); Assert.Equal(1, p.C.Bag.Count);
        p.C.Level = 5; var atk = p.C.Atk; z.Handle(p, new EquipCmd(b.Uid)); Assert.True(p.C.Atk > atk + 7 * 1.6);
    }

    [Fact]
    public void Esquiva_salva_do_golpe_e_gasta_folego()
    {
        var (z, p) = New(); p.InvulnT = 0; for (int i = 0; i < 5; i++) Act(z, p, "dodge"); Assert.Equal(10.0, p.Stam); Assert.True(p.InvulnT > .4 && p.InvulnT <= .45);
    }

    [Fact]
    public void Montaria_exige_nivel_e_atacar_desmonta()
    {
        var (z, p) = New(); Act(z, p, "mount", "1"); Assert.False(p.Mounted); p.C.Level = 4; Act(z, p, "mount", "1"); Assert.False(p.Mounted); p.C.Mounts.Add("warhorse"); Act(z, p, "mount", "1"); Assert.True(p.Mounted); z.Handle(p, new CastCmd("basic_sword", 0)); Assert.False(p.Mounted);
    }

    [Fact]
    public void Cla_nasce_uma_vez_e_convite_e_obrigatorio()
    {
        var (z, a) = New(); var b = Add(z, 2); a.C.Gold = b.C.Gold = 1000; Act(z, a, "clan", "create", "lobo", "Lobos do <Norte>", "#ff0000"); Assert.Equal("LOBO", z.ClanOf(1)!.Tag); Assert.Equal("Lobos do Norte", z.ClanOf(1)!.Name); Assert.Equal(700L, a.C.Gold);
        Act(z, b, "clan", "create", "LOBO", "Outro nome", ""); Assert.True(z.ClanOf(2) is null); var id = z.ClanOf(1)!.Id.ToString(); Act(z, b, "clan", "accept", id); Assert.True(z.ClanOf(2) is null);
        Act(z, a, "clan", "invite", "2"); Act(z, b, "clan", "accept", id); Assert.Equal(2, z.ClanOf(2)!.Members.Count); Act(z, a, "clan", "leave"); Assert.Equal(2, z.ClanOf(2)!.Owner);
    }

    [Fact]
    public void Contrato_tem_limite_por_dia()
    {
        var (z, p) = New(); z.Day = 5; p.X = 10; p.Z = -6; for (int i = 0; i < Data.BountiesPerDay; i++) { Act(z, p, "bounty"); Assert.True(p.C.BountyMob != ""); p.C.BountyN = p.C.BountyCount; Act(z, p, "bounty"); Assert.Equal("", p.C.BountyMob); }
        Act(z, p, "bounty"); Assert.Equal("", p.C.BountyMob); z.Day = 6; Act(z, p, "bounty"); Assert.True(p.C.BountyMob != "");
    }

    [Fact]
    public void Todo_caminho_aponta_para_tecnica_que_existe_e_tem_os_dois_lados()
    {
        foreach (var (id, ps) in Data.Paths) { Assert.True(Data.Skills.ContainsKey(id)); Assert.Equal(2, ps.Length); Assert.True(ps[0].Key == "a" && ps[1].Key == "b"); }
        foreach (var i in Data.CryptLoot) Assert.True(Data.Items.ContainsKey(i)); foreach (var s in Data.Leaves.Keys) Assert.True(Data.Skills.ContainsKey(s));
    }

    [Fact]
    public void Troca_recusa_aceite_longe_e_bloqueia_vender_ou_equipar_durante_negociacao()
    {
        var (z, a) = New(); var b = Add(z, 2);
        z.GiveItem(a, "espada_ferro"); var uid = a.C.Bag[0].Uid;
        // pede troca perto, mas B se afasta antes de aceitar -> recusado
        Act(z, a, "trade", "ask", "2");
        b.X = 80; b.Z = 80;
        Act(z, b, "trade", "accept", "1");
        Assert.Null(a.Trade); Assert.Null(b.Trade);
        // perto: aceita e bloqueia Sell/Equip enquanto troca aberta
        b.X = a.X + 2; b.Z = a.Z;
        Act(z, a, "trade", "ask", "2"); Act(z, b, "trade", "accept", "1");
        Assert.NotNull(a.Trade);
        z.Handle(a, new SellCmd(uid));
        z.Handle(a, new EquipCmd(uid));
        Assert.Single(a.C.Bag);
    }

    [Fact]
    public void Caminho_salvo_desconhecido_nao_derruba_simulacao()
    {
        var (z, p) = New();
        p.C.Path["heavy_cleave"] = "caminho_antigo_inexistente";
        Assert.Null(Zone.PathOf(p, "heavy_cleave"));
        z.Handle(p, new CastCmd("heavy_cleave", 0));
    }

    // ---------- v62: paredes, coleta, oficina e chefe mundial ----------
    [Fact]
    public void Caminho_contorna_o_castelo_e_nunca_pisa_em_parede()
    {
        // de fora do castelo do norte para dentro do pátio: a reta bate no muro, o portão fica ao sul
        Assert.False(Walls.Clear(-70, -262, -20, -262)); var way = Walls.Path(-70, -262, -20, -262); Assert.NotNull(way);
        double x = -70, z = -262, len = 0; foreach (var (wx, wz) in way!) { Assert.True(Walls.Clear(x, z, wx, wz)); len += Zone.Dist(x, z, wx, wz); x = wx; z = wz; }
        Assert.True(Zone.Dist(x, z, -20, -262) < 4); Assert.True(len > 55); // deu a volta
    }

    [Fact]
    public void Lugares_do_mundo_ficam_fora_de_paredes()
    {
        foreach (var c in Data.Camps) { var bad = 0; for (int i = 0; i < 60; i++) if (Walls.Blocked(c.X + Math.Cos(i) * c.R * (i / 60.0), c.Z + Math.Sin(i) * c.R * (i / 60.0))) bad++; Assert.True(bad < 15, c.Id + " " + bad); }
        foreach (var n in Data.Nodes) Assert.False(Walls.Blocked(n.X, n.Z)); foreach (var (x, z) in Data.TitanSpots) Assert.False(Walls.Blocked(x, z));
        Assert.False(Walls.Blocked(Data.SpawnX, Data.SpawnZ)); Assert.False(Walls.Blocked(Data.CryptX, Data.CryptZ));
        for (int i = 0; i < 8; i++) Assert.NotNull(Walls.Path(-26 + i * 7, -138, Data.GateX + Math.Cos(i) * 5, Data.GateZ - 3)); // a invasão sempre chega ao portão
    }

    [Fact]
    public void Monstro_contorna_parede_e_desiste_de_quem_ele_nao_alcanca()
    {
        var (z, p) = New(); p.C.Level = 20; p.Hp = 9999; var m = z.Mobs.First(o => o.S.Id == "orc" && !o.Boss); m.X = m.HomeX = -70; m.Z = m.HomeZ = -262; p.X = -20; p.Z = -262; p.InvulnT = 0; m.Threat[p.Id] = 50;
        var inside = 0; for (int i = 0; i < 300 && Zone.Dist(m.X, m.Z, p.X, p.Z) > 5; i++) { p.InvulnT = 0; p.Hp = 9999; z.Tick(.1); if (Walls.Blocked(m.X, m.Z)) inside++; }
        Assert.Equal(0, inside); Assert.True(Zone.Dist(m.X, m.Z, p.X, p.Z) < 70);
        var w = z.Mobs.First(o => o.S.Id == "wolf"); p.X = w.X; p.Z = w.Z; // no meio do lago ninguém chega: o lobo volta para casa em vez de virar alvo parado
        w.X = w.HomeX = -245; w.Z = w.HomeZ = 260; p.X = -300; p.Z = 240; w.Threat[p.Id] = 50; var home = false; for (int i = 0; i < 120; i++) { p.Hp = 9999; z.Tick(.1); if (w.State == 4 || w.Threat.Count == 0) home = true; } Assert.True(home);
    }

    [Fact]
    public void Coleta_leva_tempo_e_o_ponto_e_de_todos()
    {
        var (z, a) = New(); var b = Add(z, 2); var n = Data.Nodes[0]; a.X = b.X = n.X; a.Z = b.Z = n.Z; a.HurtT = b.HurtT = 99;
        Act(z, a, "gather", "0"); Run(z, .5); Assert.Equal(0, a.C.Mats.Count); Act(z, b, "gather", "0"); Run(z, 3); Assert.True(a.C.Mats[n.Kind] >= 1); Assert.Equal(0, b.C.Mats.Count); // um só leva
        var had = a.C.Mats[n.Kind]; Act(z, a, "gather", "0"); Run(z, 3); Assert.Equal(had, a.C.Mats[n.Kind]); // esgotado
        a.X = Data.SpawnX; a.Z = Data.SpawnZ; Act(z, a, "gather", "1"); Run(z, 3); Assert.Equal(1, a.C.Mats.Count); // longe não colhe
    }

    [Fact]
    public void Oficina_cobra_uma_vez_e_nao_come_material_com_a_mochila_cheia()
    {
        var (z, p) = New(); p.C.Gold = 1000; p.C.Mats["ferro"] = 14; p.C.Mats["madeira"] = 8; Act(z, p, "craft", "arma_artesao"); Act(z, p, "craft", "arma_artesao");
        Assert.Single(p.C.Bag); Assert.Equal(820L, p.C.Gold); Assert.Equal(0, p.C.Mats["ferro"]);
        while (p.C.Bag.Count < Data.BagSize) z.GiveItem(p, "arma_ferro"); p.C.Mats["ferro"] = 14; p.C.Mats["madeira"] = 8; Act(z, p, "craft", "arma_artesao"); Assert.Equal(14, p.C.Mats["ferro"]); Assert.Equal(820L, p.C.Gold);
        p.C.HpPots = 19; p.C.Mats["erva"] = 9; Act(z, p, "craft", "hp"); Assert.Equal(9, p.C.Mats["erva"]); p.C.HpPots = 0; Act(z, p, "craft", "hp"); Assert.Equal(2, p.C.HpPots); Assert.Equal(6, p.C.Mats["erva"]);
        foreach (var r in Data.Recipes) { foreach (var k in r.Cost.Keys) Assert.True(Data.Mats.ContainsKey(k)); if (r.Item is not null) Assert.True(Data.Items[r.Item].Price / 2 <= r.Gold + 20, r.Id); } // fabricar para vender não imprime ouro
    }

    [Fact]
    public void Chefe_mundial_premia_quem_ajudou_e_vai_embora_se_ninguem_vence()
    {
        var (z, a) = New(); var b = Add(z, 2); a.C.Level = b.C.Level = 10; Assert.True(z.StartTitan()); Assert.False(z.StartTitan()); var t = z.Mobs.Single(m => m.Camp.Id == "mundial");
        a.X = t.X + 3; a.Z = t.Z; b.X = Data.SpawnX; b.Z = Data.SpawnZ; a.InvulnT = 999; t.Threat[a.Id] = t.MaxHp * .5; t.Hp = 1; Kill(z, a, t);
        Assert.False(z.Titan); Assert.True(a.C.Bag.Count >= 1); Assert.Equal(2, a.C.Mats["pedra"]); Assert.Equal(0, b.C.Bag.Count);
        z.StartTitan(); Run(z, 905); Assert.False(z.Titan); Assert.False(z.Mobs.Any(m => m.Camp.Id == "mundial"));
    }

    // ---------- v63: arena, Fornalha e parede contra golpe de jogador ----------
    private static (Zone, Player, Player) Fight() { var (z, a) = New(); var b = Add(z, 2); Act(z, a, "arena", "ask", "2"); Act(z, b, "arena", "accept", "1"); Assert.True(a.Inst != 0 && a.Inst == b.Inst); return (z, a, b); }
    private static Mob BodyOf(Zone z, Player p) => z.Mobs.First(m => m.Body == p);
    private static void Slay(Zone z, Player by, Player who) { for (int i = 0; i < 400 && !who.Dead; i++) { who.InvulnT = 0; by.X = who.X + 2; by.Z = who.Z; z.Handle(by, new CastCmd("basic_sword", 0)); z.Handle(by, new HitCmd([BodyOf(z, who).Id])); z.Tick(.1); } Assert.True(who.Dead); }

    [Fact]
    public void Arena_melhor_de_tres_paga_e_devolve_os_dois()
    {
        var (z, a, b) = Fight(); z.Handle(a, new CastCmd("basic_sword", 0)); z.Handle(a, new HitCmd([BodyOf(z, b).Id])); Assert.Equal(b.C.MaxHp, b.Hp); // antes do "já" ninguém bate
        Run(z, 4.5); Slay(z, a, b); z.Handle(b, new RespawnCmd()); Assert.True(b.Dead); Run(z, 4.5); Assert.False(b.Dead); Assert.Equal(b.C.MaxHp, b.Hp); // segunda rodada, vida cheia
        Run(z, 4.5); Slay(z, a, b); Assert.True(a.C.Elo > 1000); Assert.Equal(2000, a.C.Elo + b.C.Elo); Assert.Equal(1, a.C.ArenaW); Assert.Equal(1, b.C.ArenaL); Assert.True(a.C.Gold > 0);
        Run(z, 5); Assert.Equal(0, a.Inst); Assert.Equal(0, b.Inst); Assert.False(b.Dead); Assert.False(z.Mobs.Any(m => m.Body is not null));
    }

    [Fact]
    public void Arena_nivela_e_o_rolamento_protege()
    {
        var (z, a, b) = Fight(); a.C.Level = 20; Run(z, 4.5); b.InvulnT = 0; a.X = b.X + 2; a.Z = b.Z; z.Handle(a, new CastCmd("basic_sword", 0)); z.Handle(a, new HitCmd([BodyOf(z, b).Id]));
        Assert.True(b.Hp < b.C.MaxHp); Assert.True(b.Hp > b.C.MaxHp * .9); // nível 20 contra 1: ainda é uma luta
        var hp = b.Hp; Run(z, .4); hp = b.Hp; Act(z, b, "dodge"); z.Handle(a, new CastCmd("basic_sword", 0)); z.Handle(a, new HitCmd([BodyOf(z, b).Id])); Assert.Equal(hp, b.Hp);
        z.Handle(b, new PotionCmd("hp")); Assert.Equal(3, b.C.HpPots); // sem poção na arena
    }

    [Fact]
    public void Arena_quem_sai_perde_e_time_do_mesmo_lado_nao_se_acerta()
    {
        var (z, a, b) = Fight(); Run(z, 4.5); z.Leave(b.Id); Assert.Equal(1, a.C.ArenaW); Assert.True(b.C.Elo < 1000); Run(z, 5); Assert.Equal(0, a.Inst);
        var (y, p) = New(); var q = Add(y, 2); var r = Add(y, 3); var s = Add(y, 4); Act(y, p, "party", "invite", "2"); Act(y, q, "party", "accept", "1"); Act(y, r, "party", "invite", "4"); Act(y, s, "party", "accept", "3");
        Act(y, p, "arena", "queue"); Act(y, r, "arena", "queue"); Assert.True(p.Inst != 0 && p.Inst == s.Inst); Run(y, 4.5); q.InvulnT = 0; p.X = q.X + 2; p.Z = q.Z; y.Handle(p, new CastCmd("basic_sword", 0)); y.Handle(p, new HitCmd([BodyOf(y, q).Id])); Assert.Equal(q.C.MaxHp, q.Hp);
    }

    private static (Zone, Player, Player, Run) Deep(bool duo = true)
    {
        var (z, a) = New(); var b = duo ? Add(z, 2) : a; a.C.Level = b.C.Level = 10; if (duo) { Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); } Act(z, a, "crypt", "enter", "fornalha"); Assert.True(a.Inst != 0);
        return (z, a, b, z.RunOf(a)!);
    }
    [Fact]
    public void Fornalha_selos_gemeos_escudo_e_premio()
    {
        var (z, a, b, r) = Deep(); a.Budget = 99; z.Handle(a, new MoveCmd(a.X - 14, Data.CryptZ + 60, 0)); Assert.True(a.Z < r.GateZ); // grade fechada
        void Stand(Player p, int i) { p.X = r.Plates[i].X; p.Z = r.Plates[i].Z; p.InvulnT = 9; }
        Stand(a, 0); Run(z, 1); Assert.Equal(0, r.Stage); Assert.Equal(2, r.Plates.Count); Stand(a, 0); Stand(b, 1); z.Tick(.1); Assert.Equal(1, r.Stage); // um selo só não abre
        var t0 = r.Twins[0]; a.InvulnT = b.InvulnT = 999; t0.Hp = 1; Kill(z, a, t0); Assert.Equal(1, r.Stage); Run(z, 7.5); Assert.True(r.Twins.All(t => t.Alive)); // demorou: o irmão se levanta
        foreach (var t in r.Twins.ToArray()) { t.Hp = 1; Kill(z, a, t); } Assert.Equal(2, r.Stage); var boss = r.Core!;
        boss.Hp = boss.MaxHp * .5; boss.Threat[a.Id] = 1; for (int i = 0; i < 40 && !r.Shield; i++) { a.X = boss.X + 2; a.Z = boss.Z; z.Handle(a, new CastCmd("basic_sword", 0)); z.Handle(a, new HitCmd([boss.Id])); z.Tick(.1); } Assert.True(r.Shield);
        var hp = boss.Hp; for (int i = 0; i < 10; i++) { a.X = boss.X + 2; a.Z = boss.Z; z.Handle(a, new CastCmd("basic_sword", 0)); z.Handle(a, new HitCmd([boss.Id])); z.Tick(.1); } Assert.Equal(hp, boss.Hp); // escudo segura
        Stand(a, 0); Stand(b, 1); z.Tick(.1); Assert.False(r.Shield); boss.Hp = 1; boss.Phase = 3; Kill(z, a, boss); Assert.True(r.Done); Assert.True(b.C.Bag.Count > 0); Assert.Equal(2, b.C.Mats["pedra"]);
    }

    [Fact]
    public void Fornalha_golpe_dividido_e_da_para_ir_sozinho()
    {
        var (z, a, b, r) = Deep(); r.Plates = []; r.GateZ = 1e9; r.Core = z.Mobs.First(m => m.Inst == a.Inst); r.Core.Threat[a.Id] = 1; r.Core.MaxHp = r.Core.Hp = 1e9; foreach (var m in z.Mobs.Where(m => m.Inst == a.Inst)) m.StunT = 999;
        void Blow(double bx) { a.Hp = a.C.MaxHp; b.Hp = b.C.MaxHp; a.InvulnT = b.InvulnT = 0; a.X = b.X = Data.CryptX - 14; a.Z = b.Z = Data.CryptZ; b.X += bx; r.ShareX = a.X; r.ShareZ = a.Z; r.ShareT = .05; z.Tick(.1); }
        Blow(0); Assert.True(a.Hp > a.C.MaxHp * .5 && b.Hp < b.C.MaxHp * .6); Blow(12); Assert.True(a.Hp < a.C.MaxHp * .1); Assert.Equal(b.C.MaxHp, b.Hp);
        var (y, s, _, q) = Deep(false); s.InvulnT = 99; s.X = q.Plates[0].X; s.Z = q.Plates[0].Z; y.Tick(.1); s.X = q.Plates[1].X; Run(y, 6); Assert.Equal(1, q.Stage); // sozinho: o primeiro selo espera
    }

    [Fact]
    public void Golpe_nao_atravessa_casa_mas_meteoro_cai_por_cima()
    {
        Assert.True(Walls.Thick(-70, -262, -20, -262)); Assert.False(Walls.Thick(0, 98, 6, 98)); var (z, p) = New(); var m = z.Mobs.First(o => o.S.Id == "orc" && !o.Boss); m.StunT = 999; m.X = m.HomeX = -36; m.Z = m.HomeZ = -262;
        p.C.Cls = "archer"; p.C.Level = 9; p.X = -52; p.Z = -262; z.Handle(p, new CastCmd("basic_arrow", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp); z.Handle(p, new CastCmd("arrow_rain", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.True(m.Hp < m.MaxHp);
    }

    // ---------- v65: técnicas por nível, formas mestre e efeitos que valem ----------
    private static void Hit1(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Mp = 100; p.Windows.Clear(); Beside(p, m); z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static double Avg(Zone z, Player p, Mob m, string skill, int n = 400) { p.C.Uses[skill] = 9999; /* no topo: o treino não muda a conta no meio */ double sum = 0; for (int i = 0; i < n; i++) { m.MaxHp = m.Hp = 1e6; m.StunT = 9; Hit1(z, p, m, skill); sum += 1e6 - m.Hp; z.Tick(.01); m.ComboT = 99; } return sum / n; }

    [Fact]
    public void Tecnica_abre_por_nivel_e_quem_ja_usava_nao_perde()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m); z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.True(Said(p, "no", "lv")); Assert.Equal(100.0, p.Mp); z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp);
        p.C.Uses["seismic_slam"] = 3; z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, p.Mp); // herói antigo, que já usava
        var (y, n) = New(); n.C.Level = 9; y.Handle(n, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, n.Mp);
        foreach (var id in Data.OpenLv.Keys) Assert.True(Data.Skills.ContainsKey(id)); foreach (var c in Data.Classes.Keys) Assert.True(Data.Skills.Values.Any(s => s.Cls == c && !s.Id.StartsWith("basic_") && !Data.OpenLv.ContainsKey(s.Id)), c); // toda classe começa com ao menos uma
    }

    [Fact]
    public void Defesa_e_reforco_treinam_so_em_luta()
    {
        var (z, p) = New(); p.C.Level = 9; for (int i = 0; i < 5; i++) { p.Ready.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("shield_wall", 0)); } Assert.False(p.C.Uses.ContainsKey("shield_wall")); // parado na praça não conta
        var m = Wolf(z); Hit1(z, p, m, "basic_sword"); p.Ready.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("shield_wall", 0)); Assert.Equal(1, p.C.Uses["shield_wall"]);
    }

    [Fact]
    public void Toda_tecnica_tem_dois_caminhos_e_forma_mestre()
    {
        foreach (var s in Data.Skills.Values.Where(s => !s.Id.StartsWith("basic_") && s.Id != "arcane")) { Assert.True(Data.Paths.TryGetValue(s.Id, out var ps) && ps.Length == 2, s.Id); Assert.True(Data.Masters.ContainsKey(s.Id), s.Id); }
        foreach (var m in Data.Masters.Keys) Assert.True(Data.Skills.ContainsKey(m), m);
    }

    [Fact]
    public void Forma_mestre_pede_nivel_e_caminho()
    {
        var (z, p) = New(); p.C.Level = 9; p.C.Uses["whirlwind"] = Data.RankAt[2]; Assert.True(Zone.MasterOf(p, "whirlwind") is null); // sem caminho escolhido
        p.C.Path["whirlwind"] = "a"; Assert.False(Zone.MasterOf(p, "whirlwind") is null); p.C.Uses["whirlwind"] = Data.RankAt[2] - 1; Assert.True(Zone.MasterOf(p, "whirlwind") is null);
        p.C.Uses["whirlwind"] = Data.RankAt[2]; var m = Wolf(z); m.MaxHp = m.Hp = 1e6; m.StunT = 9; p.Mp = 100; Beside(p, m); z.Handle(p, new CastCmd("whirlwind", 0)); var n = 0; for (int i = 0; i < 6; i++) { var was = m.Hp; z.Handle(p, new HitCmd([m.Id])); if (m.Hp < was) n++; z.Tick(.2); } Assert.Equal(3, n); // o terceiro giro existe no servidor, e o quarto não
    }

    [Fact]
    public void Decapitar_dobra_em_quem_esta_ferido()
    {
        var (z, p) = New(); var m = Wolf(z); p.C.Uses["heavy_cleave"] = Data.RankAt[2]; p.C.Path["heavy_cleave"] = "a"; m.MaxHp = 1e6; double Sum(double at) { double sum = 0; for (int i = 0; i < 300; i++) { m.Hp = at; m.StunT = 9; Hit1(z, p, m, "heavy_cleave"); sum += at - m.Hp; } return sum; }
        var full = Sum(9e5); var low = Sum(3e5); Assert.True(low / full is > 1.85 and < 2.15);
    }

    [Fact]
    public void Maldicao_fraqueza_e_exposicao_valem_de_verdade()
    {
        var (z, p) = New(); var m = Wolf(z); var bare = Avg(z, p, m, "basic_sword"); m.Fx["curse"] = (1e9, p.Id, "warrior", 0, 1e9); var cursed = Avg(z, p, m, "basic_sword"); Assert.True(cursed / bare is > 1.08 and < 1.22); m.Fx.Clear();
        m.Fx["expose"] = (1e9, p.Id, "warrior", 0, 1e9); var open = Avg(z, p, m, "basic_sword"); Assert.True(open / bare is > 1.12 and < 1.28); m.Fx.Clear();
        double Bite(string? fx) { double sum = 0; m.Fx.Clear(); if (fx is not null) m.Fx[fx] = (1e9, p.Id, "warrior", 0, 1e9); for (int i = 0; i < 60; i++) { m.Hp = m.MaxHp; Beside(p, m); p.InvulnT = 0; p.Dead = false; p.Hp = p.C.MaxHp; m.StunT = 0; m.State = 2; m.Threat[p.Id] = 9; m.WindT = .01; z.Tick(.1); sum += p.C.MaxHp - p.Hp; } return sum; }
        m.Dmg = 50; var full = Bite(null); Assert.True(full > 0); Assert.True(Bite("weak") / full is > .6 and < .8); Assert.True(Bite("curse") / full is > .76 and < .94);
    }

    [Fact]
    public void Grito_de_guerra_fortalece_e_contagio_espalha()
    {
        var (z, p) = New(); var m = Wolf(z); var bare = Avg(z, p, m, "basic_sword"); p.Buffs["rage"] = 1e9; Assert.True(Avg(z, p, m, "basic_sword") / bare is > 1.12 and < 1.28);
        var (y, a) = New(); a.C.Cls = "archer"; a.C.Uses["arc_poison_arrow"] = 99; a.C.Path["arc_poison_arrow"] = "b"; var w = y.Mobs.Where(o => o.S.Id == "wolf").Take(2).ToArray(); w[1].X = w[0].X + 3; w[1].Z = w[0].Z; foreach (var x in w) { x.MaxHp = x.Hp = 5000; x.StunT = 9; } Hit1(y, a, w[0], "arc_poison_arrow"); Assert.True(w[1].Fx.ContainsKey("poison")); Run(y, 2); Assert.True(w[1].Hp < 5000);
    }

    [Fact]
    public void Muralha_provoca_e_nao_vira_recompensa_de_graca()
    {
        var (z, w) = New(); w.C.Level = 9; var a = Add(z, 2, "archer"); var m = Wolf(z); m.MaxHp = m.Hp = 1000; Beside(w, m); Beside(a, m); a.X += 1; m.State = 2; m.Threat[a.Id] = 500; z.Tick(.1); Assert.Equal(a.Id, m.TargetId);
        z.Handle(w, new CastCmd("shield_wall", 0)); z.Tick(.1); Assert.Equal(w.Id, m.TargetId); Assert.True(m.Threat[w.Id] < m.MaxHp * .10); // olha para o guerreiro, mas provocar sozinho não paga
        for (int i = 0; i < 70; i++) { w.Hp = w.C.MaxHp; a.Hp = a.C.MaxHp; Beside(w, m); Beside(a, m); z.Tick(.1); } Assert.Equal(a.Id, m.TargetId); // passou o efeito: volta para quem mais bateu
    }

    [Fact]
    public void Represalia_devolve_e_esqueleto_do_pacto_fere()
    {
        var (z, p) = New(); p.C.Level = 9; p.C.Uses["shield_wall"] = 999; p.C.Path["shield_wall"] = "a"; var m = Wolf(z); m.MaxHp = m.Hp = 5000; m.Dmg = 50; Beside(p, m); p.InvulnT = 0; p.Buffs["wall"] = 1e9; m.State = 2; m.Threat[p.Id] = 9; m.WindT = .01; z.Tick(.1); Assert.True(p.Hp < p.C.MaxHp); Assert.True(m.Hp < 5000);
        var (y, d) = New(); d.C.Cls = "dark_mage"; var w = Wolf(y); w.StunT = 9; Hit1(y, d, w, "dk_necro_pact"); Assert.True(w.Hp < w.MaxHp);
    }

    // ---------- v64: história com escolhas, amigos e recados ----------
    private static void At(Player p, string quest) { p.C.Quest = Array.FindIndex(Data.Quests, q => q.Id == quest); p.C.QuestN = -1; p.C.Level = 20; p.X = 10; p.Z = -8; p.Dead = false; }
    [Fact]
    public void Escolha_da_historia_muda_a_cidade_pela_maioria()
    {
        var (z, a) = New(); var b = Add(z, 2); var c = Add(z, 3); a.C.Gold = 1000; At(a, "refugiados"); Act(z, a, "choose", "refugiados", "b"); Assert.Equal("", z.City("refugiados")); // ainda não aceitou
        z.Handle(a, new QuestCmd()); Act(z, a, "choose", "coracao", "a"); Assert.Equal("", z.City("coracao")); Act(z, a, "choose", "refugiados", "x"); Act(z, a, "choose", "refugiados", "b"); Assert.Equal("b", z.City("refugiados"));
        Act(z, a, "choose", "refugiados", "a"); Assert.Equal("b", z.City("refugiados")); // decidiu, está decidido
        z.Handle(a, new QuestCmd()); Assert.Equal("orcs", Data.Quests[a.C.Quest].Id);
        foreach (var p in new[] { b, c }) { At(p, "refugiados"); z.Handle(p, new QuestCmd()); Act(z, p, "choose", "refugiados", "a"); } Assert.Equal("a", z.City("refugiados")); // 2 contra 1
        At(a, "coracao"); z.Handle(a, new QuestCmd()); Act(z, a, "choose", "coracao", "b"); var g = a.C.Gold; z.Handle(a, new BuyCmd("hp")); Assert.Equal(g - 13, a.C.Gold); // poção com 30% de desconto
        var back = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal(3, back.City["refugiados"].By.Count); // sobrevive ao banco
    }

    [Fact]
    public void Postura_quebra_o_chefe_abre_finalizacao_uma_vez_e_volta_ao_zero()
    {
        var (z, p) = New(); p.C.Level = 9; p.C.Path.Clear(); var m = z.Mobs.First(m => m.Camp.Id == "krag"); m.MaxHp = m.Hp = 1e7; p.X = m.X + 2; p.Z = m.Z; p.InvulnT = 1e9;
        void Hit(string id) { p.Mp = 100; p.Ready.Clear(); p.X = m.X + 2; p.Z = m.Z; z.Handle(p, new CastCmd(id, 0)); z.Handle(p, new HitCmd([m.Id])); }
        var n = 0; while (m.BrokenT <= z.Now && n++ < 600) { Hit("basic_sword"); z.Tick(.1); } Assert.True(n is > 55 and < 140, $"{n} golpes"); Assert.True(m.StunT > 2); Assert.Equal(1, m.Breaks);
        Hit("heavy_cleave"); Assert.True(m.Execs.Contains(p.Id)); var c = m.Execs.Count; Hit("heavy_cleave"); Assert.Equal(c, m.Execs.Count);
        for (int i = 0; i < 50; i++) z.Tick(.1); Assert.True(m.BrokenT < z.Now); m.TargetId = 0;
        var wolf = z.Mobs.First(m => m.S.Id == "wolf"); Assert.False(Zone.HasPoise(wolf));
    }

    [Fact]
    public void Renascer_perto_cobra_uma_vez_e_acorda_longe_de_monstro()
    {
        var (z, p) = New(); p.C.Level = 5; p.C.Gold = 100; p.X = 0; p.Z = 98;
        z.Handle(p, new RespawnCmd(true)); Assert.Equal(100, p.C.Gold); // vivo: não cobra
        p.Dead = true; p.Hp = 0; p.Inst = 7; z.Handle(p, new RespawnCmd(true)); Assert.True(p.Dead); p.Inst = 0;
        z.Handle(p, new RespawnCmd(true)); Assert.False(p.Dead); Assert.Equal(100 - Zone.NearPrice(5), p.C.Gold); Assert.True(p.Hp < p.C.MaxHp && p.Hp > 0);
        Assert.True(Math.Sqrt(p.X * p.X + (p.Z - 98) * (p.Z - 98)) < 95); Assert.False(z.Mobs.Any(m => m.Alive && m.Inst == 0 && !m.S.Passive && Math.Sqrt((m.X - p.X) * (m.X - p.X) + (m.Z - p.Z) * (m.Z - p.Z)) < 24));
        z.Handle(p, new RespawnCmd(true)); Assert.Equal(100 - Zone.NearPrice(5), p.C.Gold); p.Dead = true; p.C.Gold = 3; z.Handle(p, new RespawnCmd(true)); Assert.True(p.Dead); Assert.Equal(3, p.C.Gold);
    }

    [Fact]
    public void Premio_da_missao_sai_em_qualquer_lugar_do_mundo_menos_na_masmorra()
    {
        var (z, p) = New(); At(p, "ferro"); p.C.Level = 8; p.C.QuestN = 8; p.X = 68; p.Z = 38; var g = p.C.Gold; // na mina, longe do Varek
        p.Inst = 7; z.Handle(p, new QuestCmd()); Assert.Equal(g, p.C.Gold); Assert.Equal("ferro", Data.Quests[p.C.Quest].Id); p.Inst = 0;
        z.Handle(p, new QuestCmd()); Assert.Equal(g + 350, p.C.Gold); Assert.Equal("vozes", Data.Quests[p.C.Quest].Id); Assert.Equal(-1, p.C.QuestN);
        z.Handle(p, new QuestCmd()); Assert.Equal(g + 350, p.C.Gold); Assert.Equal(0, p.C.QuestN); // o segundo clique aceita a próxima, não paga de novo
    }

    [Fact]
    public void Historia_anda_com_coleta_masmorra_e_chefe_mundial()
    {
        var (z, p) = New(); At(p, "ferro"); p.C.Level = 1; z.Handle(p, new QuestCmd()); Assert.Equal(-1, p.C.QuestN); p.C.Level = 6; z.Handle(p, new QuestCmd()); Assert.Equal(0, p.C.QuestN); // nível mínimo
        var n = Data.Nodes[0]; p.X = n.X; p.Z = n.Z; p.HurtT = 99; Act(z, p, "gather", "0"); for (int i = 0; i < 25; i++) { p.InvulnT = 9; z.Tick(.1); } Assert.True(p.C.QuestN >= 1);
        At(p, "vozes"); z.Handle(p, new QuestCmd()); Act(z, p, "crypt", "enter"); foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Boss).ToArray()) { m.Hp = 1; m.Phase = 3; p.InvulnT = 99; Kill(z, p, m); } Assert.Equal(1, p.C.QuestN);
        var (y, q) = New(); At(q, "tita"); y.Handle(q, new QuestCmd()); y.StartTitan(); var t = y.Mobs.Single(m => m.Camp.Id == "mundial"); t.Phase = 3; t.Threat[q.Id] = t.MaxHp * .05; t.Hp = 1; q.InvulnT = 99; Kill(y, q, t); Assert.Equal(1, q.C.QuestN);
    }

    [Fact]
    public void Amigos_e_recados_so_entre_quem_aceitou()
    {
        var (z, a) = New(); var b = Add(z, 2); z.Handle(a, new ChatCmd("/t 2 oi")); Assert.False(Said(b, "tell")); // ainda não são amigos
        Act(z, b, "friend", "accept", "1"); Assert.Equal(0, z.Docs.Friends.GetValueOrDefault(2)?.Count ?? 0); Act(z, a, "friend", "ask", "2"); Act(z, b, "friend", "accept", "1"); Assert.True(z.Docs.Friends[1].ContainsKey(2) && z.Docs.Friends[2].ContainsKey(1));
        Run(z, 1); z.Handle(a, new ChatCmd("/t 2 bora pra Fornalha?")); Assert.True(Said(b, "tell")); z.Leave(2); Run(z, 1); z.Handle(a, new ChatCmd("/t 2 <b>te espero</b>")); Assert.Equal(1, z.Docs.Letters[2].Count); Assert.False(z.Docs.Letters[2][0].Text.Contains('<'));
        var again = Add(z, 2); Assert.True(Said(again, "tell")); Assert.False(z.Docs.Letters.ContainsKey(2)); Act(z, again, "friend", "remove", "1"); Assert.Equal(0, z.Docs.Friends[1].Count);
    }

    // ---------- auditoria v62-v65: segurança e integridade ----------
    [Fact]
    public void Arena_nao_pode_fugir_via_crypt_leave_e_forfeit_paga_elo()
    {
        var (z, a) = New(); var b = Add(z, 2); z.Season = 202612;
        Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue");
        var inst = a.Inst; Assert.NotEqual(0, inst);
        Act(z, a, "crypt", "leave"); // tentar fugir da arena via comando da cripta não funciona
        Assert.Equal(inst, a.Inst);
        Act(z, b, "arena", "leave"); // b desiste: a deve ganhar Elo mesmo com time rival vazio
        Assert.True(a.C.Elo > 1000, $"Vencedor deveria ganhar Elo no forfeit, mas ficou com {a.C.Elo}");
        Assert.True(b.C.Elo < 1000);
    }

    [Fact]
    public void Esquiva_bloqueada_quando_atordoado()
    {
        var (z, p) = New(); p.InvulnT = 0; p.Stam = 100; p.StunT = .8;
        Act(z, p, "dodge");
        Assert.Equal(100, p.Stam); Assert.True(p.InvulnT <= 0);
    }

    [Fact]
    public void Invocacao_tem_teto_de_acertos_razoavel()
    {
        var (z, p) = New(); p.C.Cls = "dark_mage"; p.C.Level = 10; p.Mp = 100;
        z.Handle(p, new CastCmd("raise_dead", 0));
        var w = Assert.Single(p.Windows);
        Assert.True(w.Left <= 120, $"Window.Left de raise_dead deveria ser <= 120, mas veio {w.Left}");
    }

    [Fact]
    public void Craft_respeita_limite_e_cripta_morto_nao_falha()
    {
        var (z, p) = New(); p.C.Gold = 500; p.C.Mats["ferro"] = 20; p.C.Mats["madeira"] = 20; p.C.Mats["pedra"] = Data.MatMax;
        Act(z, p, "craft", "pedra");
        Assert.Equal(500, p.C.Gold); Assert.Equal(20, p.C.Mats["ferro"]);
        p.Dead = true; Act(z, p, "crypt", "enter");
        Assert.Equal(0, p.Inst);
    }

    [Fact]
    public void Renascer_perto_respeita_borda_do_mapa()
    {
        var (z, p) = New(); p.C.Gold = 500; p.Dead = true; p.X = Data.Edge - 2; p.Z = Data.Edge - 2;
        z.Handle(p, new RespawnCmd(true));
        Assert.False(p.Dead);
        Assert.True(Math.Abs(p.X) <= Data.Edge && Math.Abs(p.Z) <= Data.Edge, $"Renasceu fora do mapa: ({p.X}, {p.Z})");
    }
}
