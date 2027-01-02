using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v167: ler o perigo antes de brigar (cor por diferença de nível, com a recompensa andando junto) e controle em sequência entre jogadores.
public class WorldV167Tests
{
    private const double CX = 98, CZ = 24;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double sec, params Player[] keep) { for (double t = 0; t < sec - .001; t += .05) { foreach (var k in keep) if (!k.Dead) k.Hp = k.C.MaxHp; z.Tick(.05); } }
    private static void Cast(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    // um orc do mundo aberto ao lado do herói, já quase morto e com o dano todo na conta dele; devolve (xp, ouro) do abate
    private static (Zone Z, Player P, Mob M) Field(int d, string cls = "warrior")
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var m = z.Mobs.First(o => !o.Boss && o.Inst == 0 && o.S.Id == "orc" && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, cls, m.Lv - d); p.InvulnT = 0; p.X = p.LX = CX; p.Z = p.LZ = CZ; m.X = m.HomeX = CX; m.Z = m.HomeZ = CZ + 2.2; m.MaxHp = m.Hp = 100; m.Threat[p.Id] = 100; m.State = 2; return (z, p, m);
    }
    private static (double Xp, double Gold, Player P) Slay(int d) { var (z, p, m) = Field(d); m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); Assert.False(m.Alive); return (Ev(p, "xp").Sum(e => Convert.ToDouble(e[1])), Ev(p, "gold").Sum(e => Convert.ToDouble(e[1])), p); }

    // ---------- 2a: cor e recompensa ----------
    [Fact] public void Cortes_de_cor_e_tabela_de_recompensa()
    {
        int[] d = [-30, -9, -8, -7, -6, -5, -4, 0, 2, 3, 4, 5, 6, 40]; int[] cor = [0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4]; double[] mul = [.10, .10, .32, .49, .66, .83, 1, 1, 1, 1.10, 1.15, 1.20, 1.30, 1.30];
        for (int i = 0; i < d.Length; i++) { Assert.Equal(cor[i], Data.ThreatOf(d[i])); Assert.Equal(mul[i], Data.ThreatReward(d[i]), 6); }
        for (int x = -40; x < 40; x++) { Assert.True(Data.ThreatReward(x + 1) >= Data.ThreatReward(x)); Assert.True(Data.ThreatOf(x + 1) >= Data.ThreatOf(x)); } // nunca rende mais bater no mais fraco
        Assert.True(Data.ThreatReward(99) <= 1.30 && Data.ThreatReward(-99) > 0); // moderado dos dois lados
        var cat = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); Assert.Contains("\"threat\":{\"gray\":-9,\"green\":-5,\"orange\":3,\"red\":6,\"mul\":[0.1,0.32,0.49,0.66,0.83,1,1,1,1,1,1,1,1.1,1.15,1.2,1.3]}", cat);
    }
    [Fact] public void Xp_e_ouro_do_abate_andam_com_a_cor()
    {
        var white = Slay(0); Assert.True(white.Xp > 20, $"xp base {white.Xp}");
        foreach (var (d, k) in new[] { (-12, .10), (-9, .10), (-7, .49), (-5, .83), (-4, 1.0), (2, 1.0), (3, 1.10), (5, 1.20), (6, 1.30), (9, 1.30) })
        {
            var r = Slay(d); Assert.True(Math.Abs(r.Xp - Math.Round(white.Xp * k)) <= 1, $"d {d}: xp {r.Xp}, esperado {white.Xp * k}");
            Assert.True(r.Gold >= 1 && r.Gold >= Math.Floor(white.Gold / 1.2 * .8 * k) - 1 && r.Gold <= Math.Ceiling(white.Gold / .8 * 1.2 * k) + 1, $"d {d}: ouro {r.Gold} (base {white.Gold})"); // o ouro sorteia ±20%
        }
        Assert.True(Slay(-9).Gold < white.Gold * .2); Assert.True(Slay(6).Xp > white.Xp);
    }
    [Fact] public void Abate_cinza_continua_contando_para_missao_bestiario_e_contrato()
    {
        var (z, p, m) = Field(-20); p.C.BountyMob = "orc"; p.C.BountyCount = 3; p.C.BountyN = 0; var q = Array.FindIndex(Data.Quests, x => x.Mob == "orc"); if (q >= 0) { p.C.Quest = q; p.C.QuestN = 0; }
        var kills = p.C.Kills; var beast = p.C.Beast.GetValueOrDefault("orc"); m.Hp = 1; Cast(z, p, m, "basic_sword"); Assert.False(m.Alive);
        Assert.Equal(kills + 1, p.C.Kills); Assert.Equal(beast + 1, p.C.Beast.GetValueOrDefault("orc")); Assert.Equal(1, p.C.BountyN); if (q >= 0) Assert.Equal(1, p.C.QuestN);
    }
    [Fact] public void Bonus_do_perigoso_e_so_de_quem_lutou()
    {
        // o forte mata o orc; o fraco, no grupo e ao lado, é carregado: recebe a recompensa CHEIA (como sempre), mas sem o bônus de vermelho
        var (z, a, m) = Field(0); var b = Add(z, 2, "warrior", m.Lv - 8); b.X = b.LX = CX + 1; b.Z = b.LZ = CZ; Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); Assert.NotNull(b.Party);
        m.Hp = 1; a.Ev.Clear(); b.Ev.Clear(); Cast(z, a, m, "basic_sword"); Assert.False(m.Alive); var carried = Ev(b, "xp").Sum(e => Convert.ToDouble(e[1])); var mine = Ev(a, "xp").Sum(e => Convert.ToDouble(e[1]));
        Assert.True(carried > 0 && Math.Abs(carried - mine) <= 1, $"carregado {carried}, quem matou {mine}"); // os dois com k = 1 (mais o mesmo bônus de grupo)
        // o mesmo fraco, lutando de verdade, leva os 30% a mais
        var (z2, a2, m2) = Field(0); var b2 = Add(z2, 2, "warrior", m2.Lv - 8); b2.X = b2.LX = CX + 1; b2.Z = b2.LZ = CZ; Act(z2, a2, "party", "invite", "2"); Act(z2, b2, "party", "accept", "1"); m2.Threat[b2.Id] = 50;
        m2.Hp = 1; a2.Ev.Clear(); b2.Ev.Clear(); Cast(z2, a2, m2, "basic_sword"); var fought = Ev(b2, "xp").Sum(e => Convert.ToDouble(e[1])); Assert.True(Math.Abs(fought - Math.Round(carried * 1.30)) <= 2, $"lutou {fought}, carregado {carried}");
    }
    [Fact] public void Cliente_nao_escolhe_a_propria_recompensa()
    {
        // não existe comando para dizer "sou de nível baixo" nem "este monstro é vermelho": a conta usa só o nível guardado no servidor
        var (z, p, m) = Field(-20); var lv = p.C.Level; foreach (var w in new[] { "threat", "level", "lv", "cc", "resist", "firmeza" }) Act(z, p, w, "1", "99"); Assert.Equal(lv, p.C.Level);
        var white = Slay(0).Xp; m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); Assert.True(Ev(p, "xp").Sum(e => Convert.ToDouble(e[1])) <= Math.Round(white * .10) + 1);
    }
    [Fact] public void Toda_regiao_tem_faixa_de_nivel_no_catalogo()
    {
        foreach (var r in Data.Regions) { var lv = Data.RegionLv[r.Id]; Assert.Equal(2, lv.Length); Assert.True(lv[0] >= 1 && lv[0] <= lv[1] && lv[1] <= Data.MaxLevel + 20, $"{r.Id} {lv[0]}-{lv[1]}"); }
        Assert.True(Data.RegionLv["campos"][1] < Data.RegionLv["picos"][0] || Data.RegionLv["campos"][0] < Data.RegionLv["picos"][0]); Assert.True(Data.RegionLv["ceu"][0] > Data.RegionLv["campos"][1]); // o mapa sobe de nível para fora
        var cat = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); var c = Data.RegionLv["campos"]; Assert.Contains($"\"Gem\":\"rubi:1\",\"lv\":[{c[0]},{c[1]}]", cat);
    }

    // ---------- 2b: controle em sequência ----------
    private static (Zone Z, Player A, Player B, Mob Body) Arena(string ca = "warrior", string cb = "warrior")
    {
        var z = new Zone(5); var a = Add(z, 1, ca); var b = Add(z, 2, cb); a.C.Path["heroic_charge"] = "b"; /* v171: na partida quem não escolheu caminho luta com o "a" (Aríete, que atordoa mais); estes testes medem a Investida sem ele */ Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Assert.True(a.Inst != 0 && a.Inst == b.Inst); Run(z, 4.5, a, b);
        a.InvulnT = b.InvulnT = 0; a.X = a.LX = b.X + 2; a.Z = a.LZ = b.Z; return (z, a, b, z.Mobs.First(m => m.Body == b));
    }
    [Fact] public void Tres_controles_seguidos_em_jogador_inteiro_metade_resistiu()
    {
        var (z, a, b, body) = Arena(); var full = Data.CcTime(Data.Skills["heroic_charge"].Stun, 0); Assert.Equal(.7, full, 6);
        Cast(z, a, body, "heroic_charge"); Assert.Equal(full, b.StunT, 6); Assert.Equal(1, b.CcN); Assert.Equal(full, Convert.ToDouble(Ev(b, "stun").Single()[1]), 2);
        Run(z, 1, a, b); Assert.True(b.StunT <= 0); b.Ev.Clear(); a.Ev.Clear(); b.InvulnT = 0;
        Cast(z, a, body, "heroic_charge"); Assert.Equal(full / 2, b.StunT, 6); Assert.Equal(2, b.CcN); Assert.Equal(full / 2, Convert.ToDouble(Ev(b, "stun").Single()[1]), 2); Assert.Empty(Ev(b, "resist"));
        Run(z, 1, a, b); b.Ev.Clear(); a.Ev.Clear(); b.InvulnT = 0;
        Cast(z, a, body, "heroic_charge"); Assert.True(b.StunT <= 0); Assert.Empty(Ev(b, "stun")); var r = Ev(b, "resist").Single(); Assert.Equal(body.Id, (int)r[1]); Assert.Equal(b.Id, (int)r[2]); Assert.True(Convert.ToDouble(r[3]) > 0); Assert.Single(Ev(a, "resist")); // "RESISTIU" para os dois
        Assert.True(Ev(a, "dmg").Count + Ev(b, "hurt").Count > 0); // o golpe ainda dói: só o controle é resistido
        Cast(z, a, body, "war_war_cry"); Assert.True(b.StunT <= 0); Assert.Equal(2, b.CcN); // outra técnica também esbarra na resistência
    }
    [Fact] public void A_janela_conta_do_fim_do_ultimo_controle_e_resistir_nao_a_estica()
    {
        var (z, a, b, body) = Arena(); Cast(z, a, body, "heroic_charge"); Run(z, 1, a, b); b.InvulnT = 0; Cast(z, a, body, "heroic_charge"); var until = b.CcUntil; Assert.Equal(z.Now + .35 + Data.CcWindow, until, 6);
        Run(z, 2, a, b); b.InvulnT = 0; Cast(z, a, body, "heroic_charge"); Assert.Equal(until, b.CcUntil, 6); Assert.True(b.StunT <= 0); // resistiu e a janela não andou
        Run(z, until - z.Now - .1, a, b); b.InvulnT = 0; b.Ev.Clear(); Cast(z, a, body, "heroic_charge"); Assert.Single(Ev(b, "resist")); // um instante antes de fechar: ainda resiste
        Run(z, .2, a, b); b.InvulnT = 0; b.Ev.Clear(); Cast(z, a, body, "heroic_charge"); Assert.Equal(.7, b.StunT, 6); Assert.Equal(1, b.CcN); // fechou: volta a valer inteiro
    }
    [Fact] public void Um_lancamento_de_varios_golpes_controla_uma_vez_so_mesmo_com_o_cliente_repetindo()
    {
        var (z, a, b, body) = Arena("mage"); a.X = a.LX = b.X + 8; a.Ready.Clear(); a.Windows.Clear(); a.Mp = 100; z.Handle(a, new CastCmd("roots", 0));
        z.Handle(a, new HitCmd([body.Id, body.Id, body.Id])); Assert.Equal(1, b.CcN); Assert.Equal(.9, b.StunT, 6); // 2,5 s em monstro: 0,9 s em jogador (o teto de sempre)
        for (int i = 0; i < 40; i++) { b.Hp = b.C.MaxHp; b.InvulnT = 0; z.Tick(.05); z.Handle(a, new HitCmd([body.Id])); } // o cliente insiste: o segundo golpe do mesmo feitiço não é um controle novo
        Assert.Equal(1, b.CcN); Assert.Empty(Ev(b, "resist")); Assert.Single(Ev(b, "stun"));
    }
    [Fact] public void Rolar_na_hora_nao_gasta_a_resistencia_e_round_novo_zera()
    {
        var (z, a, b, body) = Arena(); b.InvulnT = .5; Cast(z, a, body, "heroic_charge"); Assert.Equal(0, b.CcN); Assert.True(b.StunT <= 0);
        b.InvulnT = 0; Cast(z, a, body, "heroic_charge"); Assert.Equal(1, b.CcN); var row = typeof(Zone).GetMethod("EffectRows", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        b.FxSent = null; var fx = (object[][])row.Invoke(z, [b])!; var f = fx.Single(e => (string)e[0] == "firmeza"); Assert.Equal(1, (int)f[2]); Assert.True(Convert.ToDouble(f[1]) > Data.CcWindow - .5); // o alvo vê a resistência enquanto a janela vale
        b.CcN = 2; typeof(Zone).GetMethod("Round", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!.Invoke(z, [typeof(Zone).GetMethod("MatchOf", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!.Invoke(z, [b])]);
        Assert.Equal(0, b.CcN); Assert.True(b.CcUntil < z.Now);
    }
    [Fact] public void Monstro_e_chefe_continuam_como_eram()
    {
        // monstro comum: três atordoamentos seguidos, os três inteiros; o herói não ganha resistência nenhuma por lutar contra monstro
        var (z, p, m) = Field(0); m.MaxHp = m.Hp = 1e7; var s = Data.Skills["heroic_charge"].Stun;
        for (int i = 0; i < 3; i++) { m.StunT = 0; Cast(z, p, m, "heroic_charge"); Assert.Equal(s, m.StunT, 6); Run(z, .3, p); } Assert.Empty(Ev(p, "resist")); Assert.Equal(0, p.CcN);
        // chefe: atordoamento vira lentidão, como antes, sempre
        var boss = z.Mobs.First(o => o.Boss && o.Camp.Id == "krag"); boss.Hp = boss.MaxHp = 1e8; boss.RespawnT = 0; boss.X = boss.HomeX = CX; boss.Z = boss.HomeZ = CZ - 2.5; boss.State = 2; boss.Threat[p.Id] = 5;
        for (int i = 0; i < 3; i++) { boss.SlowT = 0; boss.StunT = 0; Cast(z, p, boss, "heroic_charge"); Assert.True(boss.StunT <= 0); Assert.Equal(s, boss.SlowT, 6); }
        // fora de partida a marca de resistência nem aparece
        p.CcN = 1; p.CcUntil = z.Now + 9; p.FxSent = null; var fx = (object[][]?)typeof(Zone).GetMethod("EffectRows", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!.Invoke(z, [p]); Assert.False(fx?.Any(e => (string)e[0] == "firmeza") ?? false);
    }
    [Fact] public void Mercenario_do_Vale_conta_como_jogador_alvo_e_autor()
    {
        var z = new Zone(5); var p = Add(z, 1); p.C.Path["heroic_charge"] = "b"; var mt = z.StartVale([p], []); Run(z, 6.5, p); Assert.Equal(1, mt.State); Assert.True(p.Inst != 0); Assert.True(mt.Teams[1].All(o => o.Brain is not null));
        Player? foe = mt.Teams[1].First(o => !o.Dead); { var body = z.Mobs.First(m => m.Body == foe); foe.InvulnT = 0; foe.Hp = foe.C.MaxHp; p.Dead = false; p.Hp = p.C.MaxHp; p.X = p.LX = foe.X + 2; p.Z = p.LZ = foe.Z; Cast(z, p, body, "heroic_charge"); }
        Assert.NotNull(foe); Assert.Equal(.7, foe!.StunT, 6); var fb = z.Mobs.First(m => m.Body == foe);
        foe.InvulnT = 0; foe.StunT = 0; p.X = p.LX = foe.X + 2; p.Z = p.LZ = foe.Z; Cast(z, p, fb, "heroic_charge"); Assert.Equal(2, foe.CcN); Assert.Equal(.35, foe.StunT, 6);
        foe.InvulnT = 0; foe.StunT = 0; p.Ev.Clear(); p.X = p.LX = foe.X + 2; p.Z = p.LZ = foe.Z; Cast(z, p, fb, "heroic_charge"); Assert.True(foe.StunT <= 0); Assert.Single(Ev(p, "resist"));
        // e o golpe do mercenário em mim passa pela mesma porta: Daze é o único caminho de controle entre jogadores
        var daze = typeof(Zone).GetMethod("Daze", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!; var mine = z.Mobs.First(m => m.Body == p); p.InvulnT = 0; p.StunT = 0; p.CcN = 0; p.CcUntil = -9;
        daze.Invoke(z, [mine, 2.0, foe]); Assert.Equal(.9, p.StunT, 6); p.StunT = 0; daze.Invoke(z, [mine, 2.0, foe]); Assert.Equal(.45, p.StunT, 6); p.StunT = 0; daze.Invoke(z, [mine, 2.0, foe]); Assert.True(p.StunT <= 0);
    }
    [Fact] public void Numeros_do_controle_vao_no_catalogo_e_a_conta_e_uma_so()
    {
        Assert.Equal(.9, Data.CcTime(9, 0), 6); Assert.Equal(.45, Data.CcTime(9, 1), 6); Assert.Equal(0, Data.CcTime(9, 2), 6); Assert.Equal(0, Data.CcTime(9, 7), 6); Assert.Equal(.4, Data.CcTime(.8, 0), 6); Assert.Equal(0, Data.CcTime(0, 0), 6);
        Assert.Contains("\"cc\":{\"window\":5,\"full\":2,\"half\":0.5}", System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()));
        // nenhum outro arquivo do servidor põe StunT num corpo de jogador de partida: só Zone.Arena.cs (Daze) escreve "t.StunT"
        var dir = Path.Combine(Environment.GetEnvironmentVariable("REINO_API") ?? Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."), "src", "ReinoArcano.Api", "World"); if (!Directory.Exists(dir)) return;
        var calls = Directory.GetFiles(dir, "*.cs").SelectMany(f => File.ReadAllLines(f).Select(l => (F: Path.GetFileName(f), L: l))).Where(x => x.L.Contains("Daze(m,")).ToList(); Assert.Equal(2, calls.Count(x => !x.L.Contains("private void Daze"))); // técnica (Zone.cs) e combinação (Zone.Parry.cs)
        Assert.True(calls.All(x => x.L.Contains("private void Daze") || x.L.Contains(", p)")), "todo controle entre jogadores diz quem aplicou");
    }
}
