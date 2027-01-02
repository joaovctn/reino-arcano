using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v168: maestria por tipo de arma e de armadura — ganho pela régua de perigo, curva, marcos, variações escolhidas, migração,
// o gancho do PvP nivelado (bônus numérico zerado em partida) e as tentativas de trapaça pelo cliente.
public class WorldV168Tests
{
    private const double CX = 98, CZ = 24;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double sec, params Player[] keep) { for (double t = 0; t < sec - .001; t += .05) { foreach (var k in keep) if (!k.Dead) k.Hp = k.C.MaxHp; z.Tick(.05); } }
    private static void Cast(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static bool Heard(Player p, string part) => Ev(p, "msg").Any(e => ((string)e[1]).Contains(part));
    // um orc do mundo aberto ao lado do herói, com o dano todo na conta dele; d = nível do monstro − nível do herói
    private static (Zone Z, Player P, Mob M) Field(int d, string cls = "warrior", int seed = 7)
    {
        var z = new Zone(seed) { SkyFixed = "clear" }; var m = z.Mobs.First(o => !o.Boss && o.Inst == 0 && o.S.Id == "orc" && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, cls, m.Lv - d); p.InvulnT = 0; p.X = p.LX = CX; p.Z = p.LZ = CZ; m.X = m.HomeX = CX; m.Z = m.HomeZ = CZ + 2.2; m.MaxHp = m.Hp = 100; m.Threat[p.Id] = 100; m.State = 2; return (z, p, m);
    }
    private static void Again(Mob m, Player p) { m.Hp = m.MaxHp = 100; m.Threat.Clear(); m.Threat[p.Id] = 100; m.ArmBy.Clear(); m.State = 2; m.RespawnT = 1e9; }
    private static int Pts(Player p, string t) => p.C.Mst.GetValueOrDefault(t);
    private static void Wear(Character c, int n) { foreach (var (slot, id) in new[] { ("Armor", "gibao_couro"), ("Cloak", "manto_lobo"), ("Gloves", "manoplas") }.Take(n)) c.Eq[slot] = new BagItem { Uid = "w" + slot, Id = id }; }
    private static void Level(Character c, string track, int lv) => c.Mst[track] = Data.MstTotal(lv);

    // ---------- curva ----------
    [Fact] public void Curva_nivel_10_numa_semana_e_teto_em_meses()
    {
        Assert.Equal(0, Data.MstTotal(1)); Assert.Equal(220, Data.MstTotal(2)); Assert.Equal(9_900, Data.MstTotal(10)); Assert.Equal(269_500, Data.MstTotal(50));
        Assert.Equal(1, Data.MstLvOf(0)); Assert.Equal(1, Data.MstLvOf(219)); Assert.Equal(2, Data.MstLvOf(220)); Assert.Equal(10, Data.MstLvOf(9_900)); Assert.Equal(49, Data.MstLvOf(269_499)); Assert.Equal(50, Data.MstLvOf(269_500)); Assert.Equal(50, Data.MstLvOf(int.MaxValue));
        for (int l = 1; l < Data.MstMax; l++) Assert.True(Data.MstTotal(l + 1) - Data.MstTotal(l) == Data.MstPer * l); // cada nível pede 220 × nível
        // a conta do relatório: jogador ativo = 150 abates no nível por hora, 1 h por dia
        double perDay = 150 * Data.MstKill[2]; Assert.InRange(Data.MstTotal(10) / perDay, 5, 8); Assert.InRange(Data.MstTotal(Data.MstMax) / perDay / 30, 4, 9);
    }

    // ---------- ganho pela régua de perigo ----------
    [Fact] public void Abate_rende_pela_cor_e_cinza_nao_rende_nada()
    {
        foreach (var (d, want) in new[] { (-30, 0), (-9, 0), (-8, 3), (-5, 3), (-4, 10), (0, 10), (2, 10), (3, 13), (5, 13), (6, 16), (20, 16) })
        {
            var (z, p, m) = Field(d); m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); Assert.False(m.Alive);
            Assert.True(Pts(p, "sword_1h") == want, $"d {d}: {Pts(p, "sword_1h")} pontos, esperado {want}"); Assert.Equal(Data.MstKill[Data.ThreatOf(d)], want);
            if (want == 0) Assert.False(p.C.Mst.ContainsKey("sword_1h")); Assert.Equal(0, Pts(p, Data.MstArmor)); // sem armadura vestida a trilha de armadura não anda
        }
        Assert.True(Data.MstKill[0] == 0 && Data.MstKill[1] < Data.MstKill[2] && Data.MstKill[2] < Data.MstKill[3] && Data.MstKill[3] < Data.MstKill[4]);
    }
    [Fact] public void Maestria_vai_para_o_tipo_em_uso_e_trocar_na_hora_do_abate_nao_rende()
    {
        var (z, p, m) = Field(0); z.Handle(p, new StanceCmd("axe_2h")); Assert.Equal("axe_2h", p.C.Stance); m.Hp = 1; Cast(z, p, m, "basic_sword"); Assert.Equal(10, Pts(p, "axe_2h")); Assert.Equal(0, Pts(p, "sword_1h"));
        // bate quase tudo de machado e troca para a lança para o último golpe: o ponto é do machado
        Again(m, p); m.MaxHp = m.Hp = 100_000; m.Threat[p.Id] = 100_000; for (int i = 0; i < 12; i++) Cast(z, p, m, "heavy_cleave"); Assert.True(m.ArmBy[p.Id].Arm == "axe_2h" && m.ArmBy[p.Id].Dmg > 50);
        z.Handle(p, new StanceCmd("spear")); m.Hp = 1; Cast(z, p, m, "basic_sword"); Assert.False(m.Alive); Assert.Equal(20, Pts(p, "axe_2h")); Assert.Equal(0, Pts(p, "spear"));
        // e quem lutou a luta inteira com a lança recebe na lança
        Again(m, p); m.Hp = 1; Cast(z, p, m, "basic_sword"); Assert.Equal(10, Pts(p, "spear"));
    }
    [Fact] public void So_quem_lutou_ganha_e_chefe_e_armadura_contam()
    {
        // carregado pelo grupo: recebe XP e ouro como sempre, maestria não
        var (z, a, m) = Field(0); var b = Add(z, 2, "warrior", a.C.Level); b.X = b.LX = CX + 1; b.Z = b.LZ = CZ; Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); Assert.NotNull(b.Party);
        Wear(a.C, 3); m.Hp = 1; b.Ev.Clear(); Cast(z, a, m, "basic_sword"); Assert.False(m.Alive); Assert.True(Ev(b, "xp").Count > 0); Assert.Equal(0, b.C.Mst.Count);
        Assert.Equal(10, Pts(a, "sword_1h")); Assert.Equal(10, Pts(a, Data.MstArmor)); // três peças vestidas: a armadura anda junto
        var (z2, p2, m2) = Field(0); Wear(p2.C, Data.MstArmorMin - 1); m2.Hp = 1; Cast(z2, p2, m2, "basic_sword"); Assert.Equal(0, Pts(p2, Data.MstArmor)); // duas peças: não
        // chefe vale dez abates
        var z3 = new Zone(7) { SkyFixed = "clear" }; var boss = z3.Mobs.First(o => o.Camp.Id == "krag"); var h = Add(z3, 1, "warrior", boss.Lv); h.InvulnT = 0; h.X = h.LX = boss.X; h.Z = h.LZ = boss.Z - 2; boss.Threat[h.Id] = boss.MaxHp; boss.State = 2; boss.Hp = 1;
        Cast(z3, h, boss, "basic_sword"); Assert.False(boss.Alive); Assert.Equal(Data.MstKill[2] * Data.MstBoss, Pts(h, "sword_1h"));
        // mercenário e eco não acumulam
        var (z4, p4, _) = Field(0); p4.Brain = new Brain(); z4.MstGain(p4, "sword_1h", 500); Assert.Equal(0, p4.C.Mst.Count);
    }
    [Fact] public void Subir_avisa_e_marco_de_escolha_vai_no_aviso()
    {
        var (z, p, m) = Field(0); p.C.Mst["sword_1h"] = Data.MstTotal(2) - 5; m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); var e = Ev(p, "mst").Single();
        Assert.Equal("sword_1h", (string)e[1]); Assert.Equal(2, (int)e[2]); Assert.Equal(0, (int)e[3]); Assert.True(p.MeChanged);
        Again(m, p); m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); Assert.Empty(Ev(p, "mst")); // ganhou ponto sem subir: nenhum aviso
        p.C.Mst["sword_1h"] = Data.MstTotal(15) - 5; Again(m, p); m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); e = Ev(p, "mst").Single(); Assert.Equal(15, (int)e[2]); Assert.Equal(15, (int)e[3]); // marco com escolha
        p.Ev.Clear(); z.MstGain(p, Data.MstArmor, Data.MstTotal(16)); e = Ev(p, "mst").Single(); Assert.Equal(16, (int)e[2]); Assert.Equal(0, (int)e[3]); // armadura não tem escolha
        // teto: para no 50 e não passa
        z.MstGain(p, "sword_1h", int.MaxValue); Assert.Equal(Data.MstTotal(Data.MstMax), Pts(p, "sword_1h")); Assert.Equal(50, Data.MstLv(p.C, "sword_1h")); p.Ev.Clear(); z.MstGain(p, "sword_1h", 999); Assert.Empty(Ev(p, "mst")); Assert.Equal(Data.MstTotal(50), Pts(p, "sword_1h"));
    }

    // ---------- marcos: bônus numérico ----------
    [Fact] public void Marcos_somam_aos_poucos_e_so_no_tipo_em_uso()
    {
        var c = Character.FromJson(null, "warrior"); c.Level = 30;
        foreach (var (lv, dmg, basic, crit, cd) in new[] { (1, 0, 0, 0, 0), (4, 0, 0, 0, 0), (5, 0, .04, 0, 0), (10, .02, .04, 0, 0), (20, .02, .04, .015, 0), (25, .02, .04, .015, .02), (35, .04, .04, .015, .02), (40, .04, .04, .03, .02), (49, .04, .04, .03, .02), (50, .07, .04, .03, .02) })
        { Level(c, "sword_1h", lv); Assert.Equal(dmg, Data.MstBonus(c, "dmg"), 6); Assert.Equal(basic, Data.MstBonus(c, "basic"), 6); Assert.Equal(crit, Data.MstBonus(c, "crit"), 6); Assert.Equal(cd, Data.MstBonus(c, "cd"), 6); }
        c.Stance = "axe_2h"; foreach (var k in new[] { "dmg", "basic", "crit", "cd" }) Assert.Equal(0, Data.MstBonus(c, k), 6); // mestre de espada com o machado na mão: nada
        Level(c, Data.MstArmor, 50); Assert.Equal(0, Data.MstBonus(c, "taken"), 6); Wear(c, 3); Assert.Equal(.05, Data.MstBonus(c, "taken"), 6); Level(c, Data.MstArmor, 29); Assert.Equal(.02, Data.MstBonus(c, "taken"), 6);
        Assert.Equal(0, Data.MstBonus(c, "qualquer"), 6);
        // nenhum marco numérico cai em nível de escolha, e todo tipo tem as três escolhas
        foreach (var m in Data.MstMarks) { Assert.False(Data.MstChoiceAt.Contains(m.At)); Assert.True(m.At % 5 == 0 && m.V is > 0 and <= .04, $"marco {m.At} grande demais"); }
        foreach (var a in Data.Arms.Keys) Assert.True(Data.MstVarsOf(a).Select(v => v.At).SequenceEqual(Data.MstChoiceAt), a);
    }
    [Fact] public void Maestria_maxima_vale_de_12_a_15_por_cento_de_poder_no_tipo()
    {
        // sozinha, com o crítico de cada classe; e por cima de TUDO que mexe em crítico (talento, capa, encantamento): o ganho marginal não sai da faixa
        foreach (var crit0 in new[] { .05, .08, .10, .20, .26, .34, .45 }) Assert.InRange(Data.MstPower(Data.MstMax, crit0), 1.12, 1.15);
        Assert.Equal(1, Data.MstPower(1), 9); for (int l = 1; l < Data.MstMax; l++) Assert.True(Data.MstPower(l + 1) >= Data.MstPower(l));
        Assert.InRange(Data.MstPower(10), 1.02, 1.05); // primeira semana: sente, mas não decide
        Assert.InRange(Data.MstArmorPower(Data.MstMax), 1.04, 1.06);
        // comparação: os talentos ofensivos cheios (lâmina +10% de dano, olho frio +6% de crítico, ritmo −8% de recarga) valem mais do que a maestria inteira
        var tal = (1 + Data.TalentById["lamina"].Per * 10) * (1 + Data.TalentById["precisao"].Per * 10 * Data.MstCritGain / (1 + .10 * Data.MstCritGain)) / (1 - Data.TalentById["ritmo"].Per * 10);
        Assert.True(tal > Data.MstPower(Data.MstMax) && tal < 1.30, $"talentos {tal:F3} x maestria {Data.MstPower(Data.MstMax):F3}");
    }
    private static double Mean(string skill, int mst, int n, bool talents = false)
    {
        var (z, p, m) = Field(0, "warrior", 11); if (mst > 1) Level(p.C, "sword_1h", mst); if (talents) { p.C.Level = 100; p.C.Tal["lamina"] = 10; p.C.Tal["precisao"] = 10; } m.MaxHp = m.Hp = 1e12; m.Threat[p.Id] = 1e12; double sum = 0;
        for (int i = 0; i < n; i++) { p.Ev.Clear(); Cast(z, p, m, skill); sum += Ev(p, "dmg").Sum(e => Convert.ToDouble(e[2])); m.Fx.Clear(); m.Poise = 0; m.Knows.Clear(); m.Pains.Clear(); m.Aura = null; m.StunT = 0; } return sum / n;
    }
    [Fact] public void Medido_na_luta_o_bonus_de_dano_bate_com_a_tabela()
    {
        // 3000 golpes de cada lado, mesma semente: básico = (1 + 7% + 4%) × crítico; técnica = (1 + 7%) × crítico
        double b0 = Mean("basic_sword", 1, 3000), b1 = Mean("basic_sword", 50, 3000); Assert.InRange(b1 / b0, 1.10, 1.17);
        double h0 = Mean("heavy_cleave", 1, 3000), h1 = Mean("heavy_cleave", 50, 3000); Assert.InRange(h1 / h0, 1.06, 1.13); Assert.True(b1 / b0 > h1 / h0 - .02);
        // por cima dos talentos o ganho não cresce (multiplica em separado; o crítico soma e por isso rende um pouco menos)
        double t0 = Mean("heavy_cleave", 1, 3000, true), t1 = Mean("heavy_cleave", 50, 3000, true); Assert.InRange(t1 / t0, 1.05, 1.13);
    }
    [Fact] public void Recarga_e_dano_recebido_passam_pelo_mesmo_gancho()
    {
        var (z, p, m) = Field(0); Cast(z, p, m, "heroic_charge"); var cd0 = p.Ready["heroic_charge"] - z.Now; Level(p.C, "sword_1h", 50); Cast(z, p, m, "heroic_charge"); var cd1 = p.Ready["heroic_charge"] - z.Now; Assert.Equal(cd0 * .98, cd1, 4);
        double Took(int armorLv) { var (y, q, mob) = Field(0, "warrior", 5); Wear(q.C, 3); if (armorLv > 1) Level(q.C, Data.MstArmor, armorLv); mob.MaxHp = mob.Hp = 1e9; mob.Dmg = 50; double s = 0; for (int i = 0; i < 400; i++) { q.Hp = q.C.MaxHp; q.InvulnT = 0; q.Ev.Clear(); mob.AtkCd = 0; mob.WindT = 0; mob.State = 2; mob.StunT = 0; for (int k = 0; k < 20 && Ev(q, "hurt").Count == 0; k++) y.Tick(.1); s += Ev(q, "hurt").Sum(e => Convert.ToDouble(e[1])); } return s; }
        double t0 = Took(1), t1 = Took(50); Assert.True(t0 > 1000, $"apanhou {t0}"); Assert.InRange(t1 / t0, .93, .97);
    }

    // ---------- variações ----------
    [Fact] public void Toda_variacao_e_de_tecnica_que_a_classe_ja_tem_e_nenhuma_e_so_vantagem()
    {
        Assert.Equal(Data.Arms.Count * 3, Data.MstVars.Length);
        foreach (var v in Data.MstVars)
        {
            var arm = Data.Arms[v.Arm]; var s = Data.Skills[v.Skill]; string tag = $"{v.Arm}:{v.At}:{v.Skill}"; Assert.True(s.Cls == arm.Cls, tag); Assert.False(Data.Supreme.Contains(s.Id) || Data.Retired.Contains(s.Id), tag); Assert.True(v.A != v.B, tag);
            foreach (var id in new[] { v.A, v.B })
            {
                var d = Data.MstMods[id]; var t = Data.MstApply(s, d); string w = tag + ":" + id; Assert.True(d.Text.Length is > 10 and < 70, w); // cabe numa frase
                if (d.NoStun || d.Stun != 0) { Assert.True(s.Stun > 0, w); Assert.True(d.NoStun ? t.Stun == 0 && t.Slow >= 3 : t.Stun > s.Stun, w); }
                if (d.Cost != 1) Assert.True(s.Cost > 0 && t.Cost != s.Cost, w); if (d.BuffT != 0) Assert.True(s.Buff is not null && t.BuffT != s.BuffT && t.BuffT >= 2, w); else Assert.Equal(s.BuffT, t.BuffT, 9);
                if (d.Targets != 0 || d.TargetsMul != 1) Assert.True(s.Targets >= 4 && s.Ticks < 20 && !s.Id.StartsWith("basic_") && t.Targets != s.Targets && t.Targets >= 1, w);
                if (d.Mult != 1 || d.Leech != 0 || d.Fx is not null) Assert.True(s.Mult > 0, w); if (d.Fx is not null) Assert.False(Data.Leaves.GetValueOrDefault(s.Id) == d.Fx, w);
                if (s.Id.StartsWith("basic_")) Assert.True(d.Cd == 1 && d.Cost == 1, w + " (o golpe básico não muda de cadência)");
                // troca, não presente: quem ganha dano por segundo paga em custo, alvos ou controle; quem ganha outra coisa perde dano
                var dps = d.Mult / d.Cd; if (s.Mult > 0) Assert.InRange(dps, .85, 1.16); else Assert.InRange(t.BuffT / t.Cd / (s.BuffT / s.Cd), .8, 1.1); /* reforço: o que conta é o tempo ligado */ var gain = d.Mult > 1 || d.Cost < 1 || d.Stun > 0 || d.Leech > 0 || d.Targets > 0 || d.Fx is not null || d.BuffT > 0 || d.Cd < 1; var pay = d.Mult < 1 || d.Cd > 1 || d.Cost > 1 || d.NoStun || d.TargetsMul < 1 || d.BuffT < 0;
                Assert.True(gain && pay, w + " tem de dar e tirar");
            }
        }
    }
    [Fact] public void Escolher_variacao_muda_a_tecnica_e_so_com_aquele_tipo_na_mao()
    {
        var (z, p, m) = Field(0); m.MaxHp = m.Hp = 1e9; var baseS = Data.Skills["heavy_cleave"]; Level(p.C, "sword_1h", 15);
        Cast(z, p, m, "heavy_cleave"); var cd0 = p.Ready["heavy_cleave"] - z.Now; Assert.Equal(baseS.Mult * Zone.MasterOf(p, "heavy_cleave") switch { null => 1, var ms => ms.Mult }, p.Windows[^1].S.Mult, 6);
        p.Ev.Clear(); Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.False(p.C.MstPick.ContainsKey("sword_1h:15")); /* acabou de bater: espera a luta esfriar */ p.FoughtT = -99; Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.Equal("a", p.C.MstPick["sword_1h:15"]); Assert.True(p.MeChanged); // "peso": +20% de dano, recarga 20% maior
        Cast(z, p, m, "heavy_cleave"); Assert.Equal(cd0 * 1.2, p.Ready["heavy_cleave"] - z.Now, 4); Assert.Equal(baseS.Mult * 1.2, p.Windows[^1].S.Mult, 6); Assert.Equal(baseS.Mult * 1.2, Zone.Tuned(p.C, baseS).Mult, 6);
        // com outro tipo na mão a variação da espada não vale
        z.Handle(p, new StanceCmd("axe_2h")); Cast(z, p, m, "heavy_cleave"); Assert.Equal(baseS.Mult, p.Windows[^1].S.Mult, 6); Assert.Equal(baseS, Zone.Tuned(p.C, baseS));
        z.Handle(p, new StanceCmd("sword_1h")); Assert.Equal(baseS.Mult * 1.2, Zone.Tuned(p.C, baseS).Mult, 6);
        // troca o atordoamento por lentidão (marco 30)
        Level(p.C, "sword_1h", 30); p.FoughtT = -99; Act(z, p, "mst", "pick", "sword_1h", "30", "a"); var ch = Zone.Tuned(p.C, Data.Skills["heroic_charge"]); Assert.True(ch.Stun == 0 && ch.Slow == 3 && Math.Abs(ch.Mult - 1.85 * 1.12) < 1e-9);
        m.StunT = 0; m.SlowT = 0; Cast(z, p, m, "heroic_charge"); Assert.True(m.StunT <= 0 && m.SlowT > 2, $"stun {m.StunT} slow {m.SlowT}");
        // efeito a mais: Fio Aberto deixa sangrando
        z.Handle(p, new StanceCmd("dual_sword")); Level(p.C, "dual_sword", 15); p.FoughtT = -99; Act(z, p, "mst", "pick", "dual_sword", "15", "a"); m.Fx.Clear(); Cast(z, p, m, "basic_sword"); Assert.True(m.Fx.ContainsKey("bleed"));
    }
    [Fact] public void Primeira_escolha_e_gratis_e_trocar_custa_ouro()
    {
        var (z, p, _) = Field(0); Level(p.C, "sword_1h", 15); p.C.Gold = Data.MstSwap + 100; Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.Equal(Data.MstSwap + 100, p.C.Gold); Assert.Equal("a", p.C.MstPick["sword_1h:15"]);
        Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.Equal(Data.MstSwap + 100, p.C.Gold); // a mesma de novo: nada acontece
        Act(z, p, "mst", "pick", "sword_1h", "15", "b"); Assert.Equal(100, p.C.Gold); Assert.Equal("b", p.C.MstPick["sword_1h:15"]);
        p.Ev.Clear(); Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.Equal(100, p.C.Gold); Assert.Equal("b", p.C.MstPick["sword_1h:15"]); Assert.True(Heard(p, "custa")); // sem ouro: fica como estava
        // no meio da luta não troca
        p.C.Gold = 99_999; p.FoughtT = z.Now; p.Ev.Clear(); Act(z, p, "mst", "pick", "sword_1h", "15", "a"); Assert.Equal("b", p.C.MstPick["sword_1h:15"]); Assert.True(Heard(p, "meio da luta")); Assert.Equal(99_999, p.C.Gold);
    }

    // ---------- trapaça pelo cliente ----------
    [Fact] public void Cliente_nao_consegue_se_dar_maestria_nem_escolher_sem_o_nivel()
    {
        var (z, p, _) = Field(0); p.C.Gold = 50_000;
        foreach (var w in new[] { "mst", "maestria", "mastery" }) foreach (var a in new[] { new[] { "gain", "sword_1h", "99999" }, ["add", "sword_1h", "50"], ["set", "sword_1h", "50", "a"], ["xp", "armor", "99999"], ["level", "50"], ["pick", "sword_1h", "15", "a"], ["pick", "sword_1h", "30", "b"], ["pick", "armor", "15", "a"] }) Act(z, p, w, a);
        Assert.Equal(0, p.C.Mst.Count); Assert.Equal(0, p.C.MstPick.Count); Assert.Equal(50_000, p.C.Gold); Assert.True(Heard(p, "nível 15"));
        Level(p.C, "sword_1h", 15);
        foreach (var a in new[] { new[] { "pick", "sword_1h", "15", "c" }, ["pick", "sword_1h", "15", ""], ["pick", "sword_1h", "20", "a"], ["pick", "sword_1h", "-15", "a"], ["pick", "sword_1h", "30", "a"], ["pick", "bow", "15", "a"], ["pick", "staff", "15", "a"], ["pick", "", "15", "a"], ["pick", "sword_1h:15", "15", "a"], ["pick"], [] }) Act(z, p, "mst", a);
        Assert.Equal(0, p.C.MstPick.Count); // opção que não existe, marco que não é de escolha, marco ainda fechado, arma de outra classe
        Level(p.C, "axe_2h", 14); Act(z, p, "mst", "pick", "axe_2h", "15", "a"); Assert.Equal(0, p.C.MstPick.Count); // o nível é de CADA tipo
        Act(z, p, "mst", "pick", "sword_1h", "15", "b"); Assert.Equal("b", p.C.MstPick.Single().Value);
        // morto não escolhe; e o que vem gravado passa pela mesma conferência (abaixo)
        p.Dead = true; Level(p.C, "sword_1h", 30); Act(z, p, "mst", "pick", "sword_1h", "30", "a"); Assert.Equal(1, p.C.MstPick.Count);
    }
    [Fact] public void O_que_vem_gravado_e_conferido_ao_carregar()
    {
        var c = new Character { Cls = "warrior", Level = 40, MstV = 1, Mst = new() { ["sword_1h"] = int.MaxValue, ["axe_2h"] = -50, ["bow"] = 5000, ["armor"] = 300, ["inventado"] = 9 }, MstPick = new() { ["sword_1h:15"] = "a", ["sword_1h:30"] = "z", ["axe_2h:15"] = "a", ["bow:15"] = "a", ["sword_1h:20"] = "a", ["lixo"] = "a", ["sword_1h:45"] = "b" } };
        var r = Character.FromJson(c.ToJson(), "warrior"); Assert.Equal(Data.MstTotal(Data.MstMax), r.Mst["sword_1h"]); Assert.Equal(0, r.Mst["axe_2h"]); Assert.Equal(300, r.Mst["armor"]); Assert.False(r.Mst.ContainsKey("bow") || r.Mst.ContainsKey("inventado"));
        Assert.True(r.MstPick.Keys.OrderBy(k => k).SequenceEqual(new[] { "sword_1h:15", "sword_1h:45" })); Assert.Equal("b", r.MstPick["sword_1h:45"]);
        var again = Character.FromJson(r.ToJson(), "warrior"); Assert.Equal(r.ToJson(), again.ToJson()); // carregar de novo não muda nada
    }

    // ---------- migração ----------
    [Fact] public void Heroi_antigo_entra_com_maestria_proporcional_ao_nivel_uma_vez_so()
    {
        string Old(int lv, string cls, string stance, int pieces) { var c = new Character { Cls = cls, Level = lv, Stance = stance }; Wear(c, pieces); var j = c.ToJson(); Assert.Contains("\"MstV\":0", j); return j.Replace(",\"Mst\":{},\"MstPick\":{},\"MstV\":0", ""); } // o JSON de antes da v168 nem tinha os campos
        var j40 = Old(40, "warrior", "axe_2h", 3); Assert.False(j40.Contains("Mst")); var c = Character.FromJson(j40, "warrior");
        Assert.Equal(1, c.MstV); Assert.Equal(8, Data.MstLv(c, "axe_2h")); Assert.Equal(8, Data.MstLv(c, Data.MstArmor)); Assert.Equal(1, Data.MstLv(c, "sword_1h")); Assert.Equal(2, c.Mst.Count); // 20% do nível, só no tipo em uso (e armadura vestida)
        Assert.Equal(20, Data.MstLv(Character.FromJson(Old(100, "dark_mage", "scythe", 0), "dark_mage"), "scythe")); Assert.Equal(20, Data.MstMigMax); // teto: ninguém nasce mestre
        var noArmor = Character.FromJson(Old(100, "dark_mage", "scythe", 2), "dark_mage"); Assert.False(noArmor.Mst.ContainsKey(Data.MstArmor));
        Assert.Equal(6, Data.MstLv(Character.FromJson(Old(30, "archer", "espada_de_outra_classe", 0), "archer"), "bow")); // tipo inválido gravado: vale a arma de começo da classe
        Assert.Equal(0, Character.FromJson(Old(7, "mage", "staff", 3), "mage").Mst.Count); Assert.Equal(0, Character.FromJson(null, "mage").Mst.Count); // nível baixo e personagem novo: começam do 1, como todo mundo
        Assert.Equal(1, Character.FromJson(null, "mage").MstV);
        // uma vez só: depois de migrado, gastar a maestria inteira num tipo não "recarrega" ao entrar de novo, nem ao trocar de arma
        c.Stance = "spear"; var back = Character.FromJson(c.ToJson(), "warrior"); Assert.Equal(1, Data.MstLv(back, "spear")); Assert.Equal(8, Data.MstLv(back, "axe_2h")); Assert.Equal(2, back.Mst.Count);
        // e não passa por cima de quem já jogou a v168
        var played = new Character { Cls = "warrior", Level = 90, Stance = "axe_2h", Mst = new() { ["axe_2h"] = 500 } }; Assert.Equal(500, Character.FromJson(played.ToJson(), "warrior").Mst["axe_2h"]);
        // migrado no nível 15+ já chega com escolha pendente e nenhuma feita por ele
        var high = Character.FromJson(Old(80, "mage", "wand", 0), "mage"); Assert.Equal(16, Data.MstLv(high, "wand")); Assert.Equal(0, high.MstPick.Count);
    }

    // ---------- gancho da parte 6: PvP nivelado ----------
    [Fact] public void Na_arena_e_no_Vale_o_bonus_numerico_zera_e_a_variacao_continua()
    {
        var c = Character.FromJson(null, "warrior"); Wear(c, 3); Level(c, "sword_1h", 50); Level(c, Data.MstArmor, 50);
        foreach (var k in new[] { "dmg", "basic", "crit", "cd", "taken" }) { Assert.True(Data.MstBonus(c, k) > 0, k); Assert.Equal(0, Data.MstBonus(c, k, leveled: true), 9); } // a função única: leveled = zero
        var z = new Zone(5); var a = Add(z, 1, "warrior", 20); var b = Add(z, 2, "warrior", 20); Wear(a.C, 3); Level(a.C, "sword_1h", 50); Level(a.C, Data.MstArmor, 50); a.C.MstPick["sword_1h:15"] = "a";
        Assert.False(z.MstLeveled(a)); Assert.True(z.MstNum(a, "dmg") > 0 && z.MstNum(a, "taken") > 0);
        Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Assert.True(a.Inst != 0 && a.Inst == b.Inst); Run(z, 4.5, a, b);
        Assert.True(z.MstLeveled(a)); foreach (var k in new[] { "dmg", "basic", "crit", "cd", "taken" }) Assert.Equal(0, z.MstNum(a, k), 9);
        // a recarga dentro da partida é a da técnica, sem os 2%; a variação escolhida (peso: recarga ×1,2) continua lá
        a.Ready.Clear(); a.Mp = 100; z.Handle(a, new CastCmd("heroic_charge", 0)); Assert.Equal(Data.Skills["heroic_charge"].Cd, a.Ready["heroic_charge"] - z.Now, 4); // v171: nem os 8% das Manoplas do Vigia vestidas contam na partida nivelada
        a.Mp = 100; z.Handle(a, new CastCmd("heavy_cleave", 0)); Assert.Equal(Data.Skills["heavy_cleave"].Cd * 1.2, a.Ready["heavy_cleave"] - z.Now, 4); Assert.Equal(Data.Skills["heavy_cleave"].Mult * 1.45 * 1.2, a.Windows[^1].S.Mult, 6); /* v171: sem caminho escolhido, na partida vale o caminho "a" (Corte do Carrasco, ×1,45) */
        // e dentro da partida não se troca variação
        a.C.Gold = 99_999; a.Ev.Clear(); Act(z, a, "mst", "pick", "sword_1h", "15", "b"); Assert.Equal("a", a.C.MstPick["sword_1h:15"]); Assert.Equal(99_999, a.C.Gold);
    }
    private static double DuelHits(int mst)
    {
        var z = new Zone(9); var a = Add(z, 1, "warrior", 20); var b = Add(z, 2, "warrior", 20); Wear(b.C, 3); if (mst > 1) { Level(a.C, "sword_1h", mst); Level(b.C, Data.MstArmor, mst); }
        Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Run(z, 4.5, a, b); var body = z.Mobs.First(m => m.Body == b); double sum = 0;
        for (int i = 0; i < 300; i++) { b.Hp = b.C.MaxHp; b.InvulnT = 0; b.Buffs.Clear(); a.X = b.X + 2; a.Z = b.Z; b.Ev.Clear(); Cast(z, a, body, "basic_sword"); sum += Ev(b, "hurt").Sum(e => Convert.ToDouble(e[1])); } return sum;
    }
    [Fact] public void Duelo_com_e_sem_maestria_tira_o_mesmo()
    {
        // mesma semente, 300 golpes: o atacante mestre de espada e o defensor mestre de armadura tiram e levam o mesmo que dois novatos (só o sorteio de crítico, igual dos dois lados)
        double plain = DuelHits(1), full = DuelHits(50); Assert.True(plain > 1000, $"dano {plain}"); Assert.Equal(plain, full, 6);
    }
    [Fact] public void Vitoria_paga_na_arena_rende_maestria_e_a_sexta_do_dia_nao()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 20); var b = Add(z, 2, "warrior", 20);
        void Win() { Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Assert.True(a.Inst != 0); for (int i = 0; i < 4000 && a.Inst != 0; i++) { b.Hp = 0; b.Dead = true; a.Hp = a.C.MaxHp; z.Tick(.05); } Assert.Equal(0, a.Inst); } // v172: vitória LUTADA (o rival cai nas duas rodadas); abandono antes de qualquer dano não paga mais (WorldV172Tests)
        Win(); Assert.Equal(Data.MstArenaWin, Pts(a, "sword_1h")); Assert.Equal(0, b.C.Mst.Count); // quem perde (ou desiste) não ganha
        for (int i = 0; i < 6; i++) Win(); Assert.Equal(Data.MstArenaWin * 5, Pts(a, "sword_1h")); // só as vitórias que pagam (5 por dia): combinar resultado não vira fazenda de maestria
    }

    // ---------- o que a tela recebe ----------
    [Fact] public void Catalogo_e_ficha_trazem_tudo_que_a_tela_mostra()
    {
        var cat = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(Zone.Catalog())).RootElement.GetProperty("mst");
        Assert.Equal(Data.MstMax, cat.GetProperty("max").GetInt32()); Assert.Equal(Data.MstSwap, cat.GetProperty("swap").GetInt32()); Assert.Equal(Data.MstArmorMin, cat.GetProperty("armorMin").GetInt32());
        var total = cat.GetProperty("total").EnumerateArray().Select(e => e.GetInt32()).ToArray(); Assert.Equal(Data.MstMax, total.Length); Assert.Equal(0, total[0]); Assert.Equal(Data.MstTotal(50), total[49]);
        Assert.True(cat.GetProperty("kill").EnumerateArray().Select(e => e.GetInt32()).SequenceEqual(Data.MstKill)); Assert.Equal(Data.MstMarks.Length, cat.GetProperty("marks").GetArrayLength()); Assert.Equal(5, cat.GetProperty("armorMarks").GetArrayLength());
        Assert.Equal(Data.Arms.Count, cat.GetProperty("vars").EnumerateObject().Count()); var v = cat.GetProperty("vars").GetProperty("scythe").EnumerateArray().First(); Assert.Equal(15, v.GetProperty("at").GetInt32()); Assert.Equal("soul_drain", v.GetProperty("skill").GetString());
        var mod = cat.GetProperty("mods").GetProperty("peso"); Assert.Equal(1.2, mod.GetProperty("cd").GetDouble(), 6); Assert.True(mod.GetProperty("text").GetString()!.Length > 10);
        var (z, p, _) = Field(0); Level(p.C, "sword_1h", 15); Act(z, p, "mst", "pick", "sword_1h", "15", "b"); var me = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(z.Me(p))).RootElement.GetProperty("mst");
        Assert.Equal(Data.MstTotal(15), me.GetProperty("xp").GetProperty("sword_1h").GetInt32()); Assert.Equal("b", me.GetProperty("pick").GetProperty("sword_1h:15").GetString());
    }
}
