using System.Reflection;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// AUDITORIA do servidor, leva v166–v171. Cada teste aqui FALHA hoje de propósito: ele descreve o comportamento que se esperava e prova o defeito.
// Não faz parte da suíte: o arquivo mora em /home/claude/audit. Para rodar, copie para api/tests/ReinoArcano.Api.Tests/ e registre a classe em /tmp/xstub/Stub.cs.
public class AuditSrvTests
{
    private const BindingFlags Priv = BindingFlags.NonPublic | BindingFlags.Instance;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0, Character? c = null) { c ??= Character.FromJson(null, cls); if (c.Level == 1) c.Level = lv; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); z.Tick(.05); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; p.Ev.Clear(); return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Cast(Zone z, Player p, Mob m) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static object? Call(Zone z, string name, params object?[] a) => typeof(Zone).GetMethod(name, Priv)!.Invoke(z, a);
    private static Match? MatchOf(Zone z, Player p) => (Match?)Call(z, "MatchOf", p);
    private static int Mat(Player p, string k) => p.C.Mats.GetValueOrDefault(k);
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

    // ===== ALTO 1 =====
    // Terra de risco: "desconectar não salva material" (WorldData.Risk.cs). Mas quem derruba a conexão no meio da luta fica 45 s INVULNERÁVEL no lugar (Zone.Comfort: AwayMax),
    // a vida volta a subir depois de 8 s sem dano (Zone.Tick: HurtT > 8 → 3%/s) e, se reconectar dentro desse prazo, volta com a vida cheia, a sacola inteira e mais 3 s de proteção.
    // Esperado: o herói com sacola de risco que some no meio da luta continua apanhando (ou a sacola cai na hora).
    [Fact] public void Risco_cair_a_conexao_no_meio_da_luta_nao_pode_dar_imunidade_e_cura()
    {
        var (z, p, m) = Inside(); p.C.RiskMats["lodo"] = 40; p.C.RiskMats["mascara"] = 8; p.C.RiskGold = 900;
        m.MaxHp = m.Hp = 1e7; m.Dmg = p.C.MaxHp * .2; m.Threat[p.Id] = 1e6; p.InvulnT = 0; p.HurtT = 0;
        for (int i = 0; i < 200 && p.Hp > p.C.MaxHp * .5; i++) { p.InvulnT = 0; z.Tick(.05); } // controle: o Guarda bate de verdade
        Assert.True(p.Hp < p.C.MaxHp && !p.Dead, "o monstro do teste não está batendo"); p.Hp = Math.Round(p.C.MaxHp * .1); p.HurtT = 0; var low = p.Hp;
        z.Vanish(p); for (int i = 0; i < 40 * 20; i++) z.Tick(.05); Assert.False(z.AwayOver(p)); z.Back(p); // 40 s fora, volta antes dos 45
        var kept = p.C.RiskMats.GetValueOrDefault("mascara") == 8 && p.C.RiskGold == 900 && p.C.Spoil is null;
        Assert.False(!p.Dead && kept && p.Hp > low, $"caiu a conexão com {low} de vida em luta; voltou 40 s depois com {p.Hp} de {p.C.MaxHp}, sacola inteira ({p.C.RiskMats.GetValueOrDefault("mascara")} máscaras, {p.C.RiskGold} de ouro) e sem espólio");
    }

    // ===== MÉDIO 2 (suspeita 6 do brief) =====
    // O parceiro de grupo parado FORA da terra de risco (a até 95 m do monstro) recebe o ouro direto na bolsa e o material da família direto na mochila, a cada abate de dentro.
    // Esperado: quem não está com a incursão aberta não ganha nada dos monstros de lá (ou ganha em risco junto com quem luta).
    [Fact] public void Risco_parceiro_de_grupo_fora_da_area_nao_deveria_colher_sem_risco()
    {
        var (z, a, m) = Inside(); var area = Data.RiskById["ronda"]; var b = Add(z, 2, "mage", 30); b.X = b.LX = area.X - area.R - Data.RiskHyst - 6; b.Z = b.LZ = area.Z; z.Tick(.05);
        Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); Assert.NotNull(b.Party); Assert.Equal("", b.C.Risk); var gold = b.C.Gold;
        for (int i = 0; i < 60; i++) { Again(m, a); Cast(z, a, m); Assert.False(m.Alive); a.C.Bag.Clear(); b.C.Bag.Clear(); b.Hp = b.C.MaxHp; a.Hp = a.C.MaxHp; }
        Assert.True(a.C.RiskGold > 0 && a.C.Gold == 0 || a.C.RiskGold > 0, "quem luta lá dentro tem o ouro em risco");
        Assert.True(b.C.Gold == gold && Mat(b, "lodo") == 0, $"parado fora da área, sem risco nenhum, o parceiro recebeu {b.C.Gold - gold} de ouro e {Mat(b, "lodo")} raiz do lodo direto na mochila (quem lutou: {a.C.RiskGold} de ouro EM RISCO)");
    }

    // ===== MÉDIO 3 =====
    // v169: "arma e couraça de topo NÃO caem mais prontas nem saem de baú, caçada ou missão: saem só da Forja". A formatura do aprendiz (Zone.Home.cs) ainda entrega a
    // Lâmina do Trono Vazio pronta — a peça de topo cuja receita pede 12 máscaras sem rosto da terra de risco. E ela pode ser vendida no mercado.
    [Fact] public void Forja_formatura_do_aprendiz_nao_deveria_entregar_peca_de_topo_pronta()
    {
        var z = new Zone(11); var m = Add(z, 1, "warrior", 60); var p = Add(z, 2, "mage", 8); Act(z, m, "bond", "ask", "2"); Act(z, p, "bond", "accept", "1"); Assert.Equal(1, z.Docs.Bonds[2].Master);
        p.C.Level = 29; p.C.Xp = 0; z.GiveXp(p, Data.XpNeed(29)); Assert.Equal(30, p.C.Level);
        var top = p.C.Bag.Where(b => Data.IsTop(b.Id)).Select(b => b.Id).ToArray(); Assert.True(top.Length == 0, "a formatura entregou pronta, sem Forja: " + string.Join(", ", top));
    }

    // ===== MÉDIO 4 (suspeita 2 do brief) =====
    // O anúncio do mercado e a janela de troca não levam a durabilidade ao comprador: peça QUEBRADA (vale metade) aparece igual a uma nova.
    [Fact] public void Mercado_e_troca_deveriam_mostrar_a_durabilidade_ao_comprador()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 40); var b = Add(z, 2, "warrior", 40); a.X = a.LX = 2; a.Z = a.LZ = 2; b.X = b.LX = 4; b.Z = b.LZ = 2; z.Tick(.05);
        var broken = new BagItem { Uid = "quebrada", Id = "lamina_vazia", Wear = Data.DurMax }; var fresh = new BagItem { Uid = "nova", Id = "lamina_vazia" }; a.C.Bag.Add(broken); a.C.Bag.Add(fresh); Assert.True(Data.Broken(broken));
        Act(z, a, "trade", "ask", "2"); Act(z, b, "trade", "accept", "1"); Assert.NotNull(a.Trade); b.Ev.Clear(); Act(z, a, "trade", "offer", "0", "quebrada", "nova");
        var show = Ev(b, "trade").Last(e => (string)e[1] == "show")[2]; var theirs = (object[])show.GetType().GetProperty("theirs")!.GetValue(show)!; var r0 = (object[])theirs[0]; var r1 = (object[])theirs[1];
        var same = r0.Length == r1.Length && Enumerable.Range(1, r0.Length - 1).All(i => System.Text.Json.JsonSerializer.Serialize(r0[i]) == System.Text.Json.JsonSerializer.Serialize(r1[i]));
        Act(z, a, "trade", "cancel"); Act(z, a, "market", "sell", "quebrada", "5000"); Act(z, a, "market", "sell", "nova", "5000"); Assert.Equal(2, z.Docs.Market.Count); Assert.Equal(Data.DurMax, z.Docs.Market[0].Wear);
        b.Ev.Clear(); Act(z, b, "market", "list"); var rows = ((object[])Ev(b, "market").Last()[1]).Cast<object[]>().ToArray(); Assert.Equal(2, rows.Length);
        var sameM = Enumerable.Range(1, rows[0].Length - 1).All(i => System.Text.Json.JsonSerializer.Serialize(rows[0][i]) == System.Text.Json.JsonSerializer.Serialize(rows[1][i]));
        Assert.False(same || sameM, $"o comprador não tem como distinguir a peça quebrada da nova (troca igual: {same}; mercado igual: {sameM})");
    }

    // ===== MÉDIO 5 (suspeita 12 do brief) =====
    // O pódio da temporada só exige 5 lutas. Quem perdeu as 5 (0 vitórias, abaixo de 1000 pontos) numa temporada vazia vira "Campeão da Arena".
    [Fact] public void Temporada_campeao_nao_deveria_sair_com_zero_vitorias()
    {
        var z = new Zone(5) { Season = 3 }; var a = Add(z, 1, "warrior", 30, c: new Character { Cls = "warrior", Level = 30, Season = 3, Elo = 920, ArenaW = 0, ArenaL = 5 });
        z.Leave(a.Id); z.Season = 4; z.Join(a); z.Tick(.05);
        Assert.False(a.C.Deeds.GetValueOrDefault("campeao") > 0, $"0 vitórias, 5 derrotas, {z.Docs.Podium.FirstOrDefault()?.Elo} pontos: virou Campeão da Arena (pódio: {z.Docs.Podium.Count})");
    }

    // ===== MÉDIO 6 (suspeita 10 do brief) =====
    // O Núcleo do Titã trava quatro famílias de topo (níveis 36 a 84). O Titã nasce no nível MÉDIO de quem está no reino: um herói de nível 6 sozinho enfrenta um Titã de
    // nível 7, leva o núcleo e manda pelo correio para o amigo de nível 80. O material mais raro dessas receitas sai sem risco e sem nível.
    [Fact] public void Forja_nucleo_do_tita_nao_deveria_sair_de_um_tita_de_nivel_baixo()
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var p = Add(z, 1, "warrior", 6); p.X = p.LX = 200; p.Z = p.LZ = 200; p.InvulnT = 0; Assert.True(z.StartTitan()); var t = z.Mobs.First(m => m.Camp.Id == "mundial");
        var needLv = Data.TopFams.Where(f => f.Core == "nucleo_tita").Min(f => Data.Items[f.Weapon].Lv);
        p.X = p.LX = t.X; p.Z = p.LZ = t.Z - 2.5; t.Hp = 1; t.Threat[p.Id] = t.MaxHp; Cast(z, p, t); Assert.False(t.Alive);
        Assert.False(Mat(p, "nucleo_tita") > 0 && t.Lv < needLv, $"Titã de nível {t.Lv} entregou o núcleo das receitas de nível {needLv}+ a um herói de nível {p.C.Level}");
    }

    // ===== MÉDIO 7 =====
    // Morrer gasta 10% de cada peça VESTIDA. Trocar de conjunto em luta é proibido (Zone.Comfort), mas tirar peça por peça não: quem está para cair tira a roupa e não gasta nada.
    [Fact] public void Durabilidade_tirar_a_roupa_antes_de_cair_nao_deveria_livrar_do_desgaste()
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var p = Add(z, 1, "warrior", 30); p.X = p.LX = 200; p.Z = p.LZ = 200; var m = z.Mobs.First(o => !o.Boss && o.S.Id != Data.Dummy);
        var w = new BagItem { Uid = "w", Id = "lamina_vazia" }; var ar = new BagItem { Uid = "a", Id = "couraca_real" }; p.C.Eq["Weapon"] = w; p.C.Eq["Armor"] = ar; p.InvulnT = 0;
        Call(z, "Wound", p, 5.0, m, "golpe"); Assert.True(p.HurtT < 1 && !p.Dead); // em luta, apanhando
        z.Handle(p, new EquipCmd("w")); z.Handle(p, new EquipCmd("a")); Call(z, "Wound", p, 1e9, m, "golpe"); Assert.True(p.Dead);
        Assert.True(w.Wear > 0 && ar.Wear > 0, $"tirou as peças no meio da luta ({p.C.Eq.Count} vestidas) e caiu sem gastar nada: arma {w.Wear}, couraça {ar.Wear} de desgaste");
    }

    // ===== MÉDIO 8 (v171, anti-combinação) =====
    // "Contra a MESMA conta, no mesmo dia, as lutas valem cheio, cheio, cheio, metade, metade e depois nada." A conta é guardada por PERSONAGEM: as duas contas
    // trocam de personagem e a sexta luta do dia entre elas volta a valer ponto cheio (e ouro, XP e maestria para o vencedor).
    [Fact] public void Arena_limite_diario_entre_duas_contas_nao_deveria_zerar_ao_trocar_de_personagem()
    {
        var z = new Zone(5) { Day = 21000, Season = 7 }; var a = Add(z, 1, "warrior", 30, acc: 100); var b = Add(z, 2, "mage", 30, acc: 200);
        for (int i = 0; i < Data.PvpRepeat.Length; i++) Play(z, a, b); Assert.Equal(0, Data.RepeatK(a.C, z.Day, 200)); // as 5 do dia entre as contas 100 e 200 já foram
        z.Leave(a.Id); z.Leave(b.Id); var a2 = Add(z, 3, "archer", 30, acc: 100); var b2 = Add(z, 4, "dark_mage", 30, acc: 200); var elo = a2.C.Elo;
        Duel(z, a2, b2); var k = MatchOf(z, a2)!.K[a2]; for (int i = 0; i < 4000 && a2.Inst != 0; i++) { if (MatchOf(z, a2) is { State: 1 }) { b2.Hp = 0; b2.Dead = true; } z.Tick(.05); }
        Assert.True(k == 0 && a2.C.Elo == elo, $"sexta luta do dia entre as MESMAS duas contas (outros personagens): valeu ×{k}, +{a2.C.Elo - elo} pontos, vitória paga nº {a2.C.ArenaPaid} do dia para o personagem novo");
    }

    // ===== BAIXO 9 =====
    // Pegar o espólio com a mochila perto do teto (999): o que não cabe SOME (o espólio é apagado antes de conferir o espaço). Esperado: o resto continua no chão.
    [Fact] public void Risco_espolio_que_nao_cabe_na_mochila_nao_deveria_sumir()
    {
        var (z, p, m) = Inside(); p.C.RiskMats["lodo"] = 300; p.C.RiskGold = 50; p.InvulnT = 0; Call(z, "Wound", p, 1e9, m, "golpe"); Assert.True(p.Dead); Assert.Equal(300, p.C.Spoil!.Mats["lodo"]);
        p.C.Mats["lodo"] = 900; /* enquanto o espólio estava no chão ele juntou raiz do lodo fora dali (abate comum, correio, missão) */ p.Dead = false; p.Hp = p.C.MaxHp; p.X = p.LX = p.C.Spoil.X; p.Z = p.LZ = p.C.Spoil.Z; z.Tick(.05);
        Act(z, p, "risk", "take"); long total = Mat(p, "lodo") + p.C.RiskMats.GetValueOrDefault("lodo") + (p.C.Spoil?.Mats.GetValueOrDefault("lodo") ?? 0);
        Assert.True(total == 1200, $"havia 900 na mochila e 300 no espólio; depois de pegar sobraram {total} (sumiram {1200 - total} sem aviso)");
    }

    // ===== BAIXO 10 =====
    // Virada de temporada preguiçosa: se o relógio do servidor recuar um dia em cima da virada (ajuste de hora), cada ida e volta conta como uma temporada nova:
    // queda de pontos de novo e vitórias/derrotas zeradas.
    [Fact] public void Temporada_relogio_que_recua_nao_deveria_rebaixar_duas_vezes()
    {
        var z = new Zone(5) { Season = 4 }; var a = Add(z, 1, "warrior", 30, c: new Character { Cls = "warrior", Level = 30, Season = 4, Elo = 1900, ArenaW = 30, ArenaL = 2 });
        z.Season = 5; Act(z, a, "arena", "top"); var once = a.C.Elo; Assert.Equal(Data.EloDrop(1900), once); a.C.ArenaW = 3; // jogou 3 na temporada nova
        z.Season = 4; Act(z, a, "arena", "top"); z.Season = 5; Act(z, a, "arena", "top");
        Assert.True(a.C.Elo == once && a.C.ArenaW == 3, $"o relógio recuou e voltou: pontos {once} → {a.C.Elo}, vitórias 3 → {a.C.ArenaW}");
    }

    // ===== BAIXO 11 (robustez) =====
    // Me() monta "dur" com ToDictionary(Uid) (v169). Dois itens gastos com o mesmo Uid num personagem gravado (dado antigo ou corrompido; Character.Load não confere Uid)
    // fazem View() lançar exceção. View roda dentro do try do passo do mundo (WorldService): a foto de TODOS os jogadores depois dele deixa de sair, a cada passo.
    [Fact] public void Durabilidade_uid_repetido_nao_deveria_derrubar_a_foto_do_mundo()
    {
        var c = Character.FromJson("""{"Level":30,"Eq":{"Weapon":{"Uid":"x","Id":"lamina_vazia","Wear":100},"Armor":{"Uid":"x","Id":"couraca_real","Wear":100}}}""", "warrior");
        var z = new Zone(5); var p = new Player(1, 1, "H", c); z.Join(p); Exception? err = null; try { z.Tick(.05); z.View(p); } catch (Exception e) { err = e; }
        Assert.True(err is null, "View lançou: " + err?.GetType().Name + " " + err?.Message);
    }

    // ===== BAIXO 12 (desenho a confirmar com o dono) =====
    // Sair a pé "guarda tudo" mesmo no meio da luta, com o monstro batendo: a borda fica a 6 m. Guardar na fogueira exige 6 s sem luta e sair do jogo em luta vira queda;
    // a saída a pé é o único dos três caminhos que não olha para a luta. (A especificação pede "sair a pé por uma saída"; por isso vai como BAIXO.)
    [Fact] public void Risco_sair_a_pe_no_meio_da_luta_guarda_tudo()
    {
        var (z, p, m) = Inside(); var area = Data.RiskById["ronda"]; p.C.RiskMats["mascara"] = 12; p.C.RiskGold = 900; Walk(z, p, area.X - area.R - 2, area.Z); Assert.Equal("ronda", p.C.Risk);
        m.MaxHp = m.Hp = 1e7; m.Threat[p.Id] = 1e6; p.InvulnT = 0; Call(z, "Wound", p, 5.0, m, "golpe"); p.FoughtT = z.Now; Assert.True((bool)Call(z, "RiskFight", p)!);
        Walk(z, p, area.X - area.R - Data.RiskHyst - 1, area.Z, heal: false); Assert.True((bool)Call(z, "RiskFight", p)!, "o teste saiu da luta antes da borda");
        Assert.True(p.C.RiskMats.GetValueOrDefault("mascara") == 12, $"5 m de caminhada no meio da luta e as 12 máscaras já estavam guardadas ({Mat(p, "mascara")} na mochila, {p.C.Gold} de ouro)");
    }

    // ===== BAIXO 13 (já existia; o poder nivelado da v171 não fecha) =====
    // Na arena cada rodada zera as Almas do Mago das Trevas (Round: SoulsT = 0). No Vale não (Stand): as almas colhidas fora (até +24% de dano por 8 s) entram na partida "nivelada".
    // Os efeitos comuns (Grito, Olho de Águia) são limpos na entrada: conferido aqui também.
    [Fact] public void Vale_efeitos_tomados_fora_nao_deveriam_entrar_na_partida_nivelada()
    {
        var z = new Zone(5); var p = Add(z, 1, "warrior", 30); p.Buffs["rage"] = z.Now + 8; p.Buffs["eagle"] = z.Now + 7; p.Souls = 6; p.SoulsT = z.Now + 8; var mt = z.StartVale([p], []); Assert.True(p.Inst != 0 && p.C.Pristine);
        Assert.False(p.Buffs.ContainsKey("rage") || p.Buffs.ContainsKey("eagle") || p.SoulsT > z.Now, $"entrou no Vale com: {string.Join(", ", p.Buffs.Keys)}{(p.SoulsT > z.Now ? " + almas ×" + p.Souls : "")}");
    }
}
