using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV73Tests
{
    static Player Hero(Zone z, int id, string cls, int lv = 14) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "H" + id, c); z.Join(p); return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Kill(Zone z, Player p, Func<Mob, bool> who) { foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive && who(m)).ToArray()) { p.X = m.X + 1; p.Z = m.Z; p.InvulnT = 5; m.Hp = 1; m.StunT = 1; for (int i = 0; i < 60 && m.Alive; i++) { z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); z.Tick(.1); p.InvulnT = 5; } Assert.False(m.Alive, m.S.Id); } }

    [Fact]
    public void Catedral_do_comeco_ao_fim()
    {
        var z = new Zone(4); var p = Hero(z, 1, "warrior"); z.Handle(p, new ActCmd("crypt", ["enter", "catedral"])); var r = z.RunOf(p)!; Assert.Equal("catedral", r.Kind); Assert.Equal(5, z.Mobs.Count(m => m.Inst == p.Inst));
        Kill(z, p, _ => true); Assert.Equal(1, r.Stage); Assert.Equal(3, r.Plates.Count);
        foreach (var s in r.Plates.ToArray()) { p.X = s.X; p.Z = s.Z; p.InvulnT = 9; Run(z, 1); Assert.True(s.T < Zone.CandleHold); p.X = s.X; p.Z = s.Z; Run(z, 1.6); Assert.True(s.T >= Zone.CandleHold, "o círio não pegou"); }
        Assert.True(r.Lit); Assert.Equal(1, r.Stage); Assert.Equal(6, z.Mobs.Count(m => m.Inst == p.Inst && m.Alive)); Kill(z, p, _ => true); Assert.Equal(2, r.Stage); Assert.NotNull(r.Bell);
        p.C.Quest = Array.FindIndex(Data.Quests, q => q.Id == "sino"); p.C.QuestN = 0; Kill(z, p, m => m == r.Bell); Assert.True(r.Done); Assert.Equal(1, p.C.QuestN); Assert.Equal(1, p.C.Deeds["run_catedral"]);
    }
    [Fact]
    public void O_sino_fere_quem_ficou_no_escuro_e_poupa_quem_esta_na_luz()
    {
        double Hurt(bool light)
        {
            var z = new Zone(6); var p = Hero(z, 1, "mage"); z.Handle(p, new ActCmd("crypt", ["enter", "catedral"])); var r = z.RunOf(p)!; Kill2(z, p); r.Plates = []; r.Lit = true; Kill2(z, p); foreach (var m in z.Mobs) if (m.Inst == p.Inst) m.Hp = 0;
            r.Stage = 2; r.GateZ = 1e9; r.Bell = null; var b = z.SpawnForTest("troll", Data.CryptX - 14, Data.CryptZ + 99, 14, p.Inst); r.Bell = b; r.CastT = 0; b.Threat[1] = 5; b.StunT = 99; p.X = Data.CryptX - 14; p.Z = Data.CryptZ + 60; p.InvulnT = 0; z.Tick(.1);
            Assert.True(r.TollT > 0, "o sino não armou"); var (ax, az) = Zone.AltarForTest(r.Altar); if (light) { p.X = ax; p.Z = az; } p.Hp = p.C.MaxHp; p.InvulnT = 0; Run(z, Zone.BellCast + .3); return 1 - p.Hp / p.C.MaxHp;
        }
        Assert.InRange(Hurt(true), 0, .01); Assert.InRange(Hurt(false), .40, .50);
    }
    static void Kill2(Zone z, Player p) { foreach (var m in z.Mobs) if (m.Inst == p.Inst) { m.StunT = 99; } }
    [Fact]
    public void Avisos_da_masmorra_chegam_sem_lista_dentro_de_lista()
    {
        foreach (var kind in new[] { "fornalha", "catedral" })
        {
            var z = new Zone(4); var p = Hero(z, 1, "warrior"); z.Handle(p, new ActCmd("crypt", ["enter", kind])); var r = z.RunOf(p)!; p.Ev.Clear(); r.Plates = [new Plate { X = p.X, Z = p.Z }]; p.InvulnT = 9; for (int i = 0; i < 25; i++) { p.InvulnT = 9; z.Tick(.1); }
            var seal = p.Ev.First(e => (string)e[0] == "seal"); Assert.Equal(3, seal.Length); Assert.True(seal[1] is double && seal[2] is double);
        }
    }
    [Fact]
    public void Heroico_pede_mais_nivel_endurece_e_paga_a_peca_uma_vez_por_dia()
    {
        var z = new Zone(4) { Day = 100 }; var low = Hero(z, 9, "warrior", Data.CryptLv + 1); z.Handle(low, new ActCmd("crypt", ["enter", "cripta:h"])); Assert.Equal(0, low.Inst);
        var p = Hero(z, 1, "warrior"); var q = Hero(z, 2, "warrior"); z.Handle(p, new ActCmd("crypt", ["enter", "cripta:h"])); z.Handle(q, new ActCmd("crypt", ["enter", "cripta"])); Assert.True(z.RunOf(p)!.Hero); Assert.False(z.RunOf(q)!.Hero);
        var a = z.Mobs.First(m => m.Inst == p.Inst && m.Boss); var b = z.Mobs.First(m => m.Inst == q.Inst && m.Boss); Assert.True(a.MaxHp > b.MaxHp * 1.6); Assert.True(a.Dmg > b.Dmg * 1.3); Assert.Equal(z.HeroAffix, a.Affix![0]); Assert.Null(b.Affix);
        Kill(z, p, _ => true); Assert.True(z.RunOf(p)!.Done); Assert.Contains(p.C.Bag.Concat(p.C.Eq.Values), i => i.Enc is { Count: > 0 }); Assert.True(p.C.HeroDone.Contains("cripta")); Assert.Equal(1, p.C.Deeds["heroi"]);
    }
    [Fact]
    public void Temporada_fecha_premia_o_podio_e_so_uma_vez()
    {
        var z = new Zone(1) { Season = 202612 }; var a = Hero(z, 1, "warrior"); var b = Hero(z, 2, "mage"); Run(z, 2); a.C.Elo = 1200; a.C.ArenaW = 6; a.C.Season = 202612; b.C.Elo = 1300; b.C.ArenaW = 2; b.C.Season = 202612; // b jogou pouco: não concorre
        z.Leave(a.Id); z.Leave(b.Id); z.Join(a); z.Join(b); var gold = a.C.Gold; z.Season = 202701; Run(z, 3); Assert.Equal(gold, a.C.Gold); /* v171: o prêmio da temporada é só o título; o ouro do pódio saiu */ Assert.Equal(1, a.C.Deeds["campeao"]); Assert.False(b.C.Deeds.ContainsKey("campeao")); Assert.Equal(1, z.Docs.Podium.Count);
        Run(z, 5); z.Leave(a.Id); z.Join(a); Assert.Equal(1, a.C.Deeds["campeao"]); Assert.Contains(Data.Titles.Where(t => t.Has(a.C)), t => t.Id == "campeao");
    }
    [Fact]
    public void Historias_as_quatro_classes_tem_dois_finais()
    {
        Assert.Equal(4, Data.Tales.Count);
        foreach (var t in Data.Tales.Values) foreach (var side in new[] { "a", "b" })
        {
            var z = new Zone(2); var p = Hero(z, 1, t.Cls); void Varek() { p.X = 10; p.Z = -8; } Varek(); z.Handle(p, new ActCmd("tale", [])); Assert.Equal(1, p.C.Tale);
            void Do(TrialStep s) { if (s.Goal.StartsWith("go:")) { var g = s.Goal[3..].Split(','); p.X = double.Parse(g[0]); p.Z = double.Parse(g[1]); p.InvulnT = 9; Run(z, .8); } else z.TaleForTest(p, s.Goal, s.Count); }
            Do(t.Steps[0]); Assert.Equal(2, p.C.Tale); Do(t.Steps[1]); Assert.Equal(3, p.C.Tale); Varek(); z.Handle(p, new ActCmd("tale", ["x"])); Assert.Equal(3, p.C.Tale); z.Handle(p, new ActCmd("tale", [side])); Assert.Equal(4, p.C.Tale); z.Handle(p, new ActCmd("tale", [side == "a" ? "b" : "a"])); Assert.Equal(side, p.C.TaleSide); // escolha não volta
            var s = side == "a" ? t.A : t.B; Do(s.Step); Varek(); z.Handle(p, new ActCmd("tale", [])); Assert.Equal(5, p.C.Tale); Assert.True(Data.Titles.First(x => x.Id == s.Title).Has(p.C), s.Title); Assert.Contains(Data.Tales[t.Cls].Name, Data.Titles.First(x => x.Id == s.Title).Text); Assert.True(!s.Step.Goal.StartsWith("skill:") || Data.Skills[s.Step.Goal[6..]].Cls == t.Cls);
        }
    }
    [Fact]
    public void Metas_das_historias_existem()
    {
        foreach (var g in Data.Tales.Values.SelectMany(t => t.Steps.Append(t.A.Step).Append(t.B.Step)).Select(s => s.Goal))
            Assert.True(g.Split(':') switch { ["go", _] => true, ["boss", var b] => b == "mundial" || Data.Camps.Any(c => c.Id == b), ["job", var j] => Tactics.Jobs.ContainsKey(j), ["skill", var k] => Data.Skills.ContainsKey(k), ["mat", var m] => Data.Mats.ContainsKey(m), [var sp] => Data.Mobs.Any(m => m.Id == sp), _ => false }, g);
    }

    // ---------- auditoria v71-v76 ----------
    [Fact]
    public void Bencaos_do_abismo_sao_limpas_ao_sair()
    {
        var z = new Zone(11); var p = Hero(z, 1, "warrior");
        z.Handle(p, new ActCmd("crypt", ["enter", "abismo"]));
        p.Bless["furia"] = 3; p.Offer = ["furia", "sede", "pele"];
        z.Handle(p, new ActCmd("crypt", ["leave"]));
        Assert.Empty(p.Bless); Assert.Empty(p.Offer);
    }

    [Fact]
    public void Monstro_comum_do_heroico_nao_paga_premio_de_cacada_de_elite()
    {
        var z = new Zone(12); var p = Hero(z, 1, "warrior");
        z.Handle(p, new ActCmd("crypt", ["enter", "cripta:h"]));
        var mob = z.Mobs.First(m => m.Inst == p.Inst && !m.Boss && m.Alive);
        Assert.NotNull(mob.Affix); // tem afixo heroico
        mob.Hp = 1; p.X = mob.X; p.Z = mob.Z; p.InvulnT = 9;
        z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([mob.Id]));
        Assert.False(mob.Alive);
        Assert.Equal(0, p.C.Hunts);
        Assert.Equal(0, p.C.Mats.GetValueOrDefault("essencia"));
    }
}
