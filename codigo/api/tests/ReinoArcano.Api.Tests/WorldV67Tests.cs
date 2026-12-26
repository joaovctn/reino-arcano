using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v67: aparar, combos em grupo, caçadas, encantamentos e marcações.
public class WorldV67Tests
{
    private static Player Add(Zone z, int id, string cls, int lv = 12) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = p.C.MaxHp; p.InvulnT = 0; return p; }
    private static (Zone Z, Player P) New(string cls = "warrior", int lv = 12) { var z = new Zone(5); return (z, Add(z, 1, cls, lv)); }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double s) { for (double t = 0; t < s - .001; t += .05) z.Tick(.05); }
    private static int Count(Player p, string kind, string? val = null) => p.Ev.Count(e => (string)e[0] == kind && (val is null || e.Skip(1).Any(v => v?.ToString() == val)));
    private static Mob Lone(Zone z, string sp, double hp = 1e6) { var m = z.Mobs.First(o => o.S.Id == sp && !o.Boss); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; } m.Job = null; m.X = m.HomeX = 98; m.Z = m.HomeZ = 24; m.MaxHp = m.Hp = hp; m.LeapCd = 99; return m; }
    private static void Near(Player p, Mob m, double d = 1.5) { p.X = m.X; p.Z = m.Z + d; }
    private static double Hit(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); return hp - m.Hp; }

    [Fact]
    public void Aparar_na_hora_anula_atordoa_e_da_contragolpe()
    {
        var (z, p) = New(); var m = Lone(z, "bandit"); m.Threat[1] = 5; Near(p, m); m.AtkCd = 0; z.Tick(.05); Assert.True(m.WindT > 0); Run(z, .35); Act(z, p, "parry"); Run(z, .4);
        Assert.Equal(p.C.MaxHp, p.Hp); Assert.Equal(1, Count(p, "parry")); Assert.True(m.StunT > 0.8 && p.Riposte > z.Now);
        double a = 0, b = 0; for (int i = 0; i < 60; i++) { m.Fx.Clear(); p.Riposte = z.Now + 3; a += Hit(z, p, m, "heavy_cleave"); Assert.True(p.Riposte < z.Now); m.Fx.Clear(); b += Hit(z, p, m, "heavy_cleave"); } Assert.True(a > b * 1.45 && a < b * 1.75);
    }
    [Fact]
    public void Aparar_cedo_demais_nao_vale_e_nao_da_para_segurar()
    {
        var (z, p) = New(); var m = Lone(z, "bandit"); m.Threat[1] = 5; Near(p, m); m.AtkCd = 0; Act(z, p, "parry"); for (int i = 0; i < 3; i++) { Run(z, .1); Act(z, p, "parry"); } Run(z, .45); Assert.True(p.Hp < p.C.MaxHp); Assert.Equal(0, Count(p, "parry"));
    }
    [Fact]
    public void Golpe_pesado_e_mecanica_nao_se_aparam_e_tiro_volta()
    {
        var (z, p) = New(lv: 16); var b = z.Mobs.First(o => o.Camp.Id == "malakor"); foreach (var o in z.Mobs) if (o != b) { o.Hp = 0; o.RespawnT = 1e9; } b.X = b.HomeX = 98; b.Z = b.HomeZ = 24; b.Threat[1] = 5; Near(p, b, 4); b.MechCd = 0; z.Tick(.05); Run(z, 2.5); Act(z, p, "parry"); Run(z, .4); Assert.True(p.Hp < p.C.MaxHp);
        (z, p) = New(); var m = Lone(z, "goblin"); m.Job = "atirador"; m.Threat[1] = 5; m.AtkCd = 0; Near(p, m, 14); var hp = m.Hp; for (int i = 0; i < 60 && Count(p, "shot") == 0; i++) z.Tick(.05); Run(z, .3); Act(z, p, "parry"); Run(z, .5); Assert.Equal(p.C.MaxHp, p.Hp); Assert.True(m.Hp < hp);
    }

    [Fact]
    public void Todo_combo_pede_duas_classes_e_funciona()
    {
        Assert.Equal(15, Zone.Combos.Length); Assert.Equal(15, Zone.Combos.Select(c => (c.Fx, c.Cls)).Distinct().Count());
        foreach (var c in Zone.Combos)
        {
            var z = new Zone(5); var p = Add(z, 1, c.Cls, 20); var o = Add(z, 2, c.Cls == "mage" ? "warrior" : "mage", 20); var m = Lone(z, "orc", 1e7); Near(p, m); Near(o, m); m.Fx[c.Fx] = (z.Now + 9, 2, o.C.Cls, 0, z.Now + 99);
            var sk = Data.Skills.Values.First(s => s.Cls == c.Cls && s.Mult > 0 && !s.Id.StartsWith("basic_")); Hit(z, p, m, sk.Id); Assert.True(Count(p, "combo", c.Name) == 1, c.Name); Assert.Equal(1, p.C.Combos[c.Id]); Assert.Equal(1, o.C.Combos[c.Id]);
            m.ComboT = 0; m.Fx.Clear(); m.Fx[c.Fx] = (z.Now + 9, 1, c.Cls, 0, z.Now + 99); Hit(z, p, m, sk.Id); Assert.Equal(1, p.C.Combos[c.Id]); // sozinho não faz combo
        }
    }
    [Fact]
    public void Tres_combos_do_grupo_soltam_o_golpe_final_e_curam()
    {
        var z = new Zone(5); var p = Add(z, 1, "warrior", 20); var o = Add(z, 2, "mage", 20); Act(z, p, "party", "invite", "2"); Act(z, o, "party", "accept", "1"); var m = Lone(z, "orc", 1e7); Near(p, m); Near(o, m); p.Hp = o.Hp = 50; var gold = p.C.Gold;
        for (int i = 0; i < 3; i++) { m.ComboT = 0; m.Fx["chill"] = (z.Now + 9, 2, "mage", 0, z.Now + 99); Hit(z, p, m, "heavy_cleave"); } Assert.Equal(1, Count(p, "final", "JUÍZO DO REI")); Assert.Equal(3, Count(o, "chain")); Assert.True(p.Hp > 100 && o.Hp > 100); Assert.Equal(gold + 60, p.C.Gold); Assert.Equal(0, p.Party!.ChainN);
        m.ComboT = 0; m.Fx["chill"] = (z.Now + 9, 2, "mage", 0, z.Now + 99); Hit(z, p, m, "heavy_cleave"); p.Party.ChainT = z.Now - 1; m.ComboT = 0; m.Fx["chill"] = (z.Now + 9, 2, "mage", 0, z.Now + 99); Hit(z, p, m, "heavy_cleave"); Assert.Equal(1, p.Party.ChainN); // demorou: recomeça
    }

    [Fact]
    public void Cacada_esconde_o_lugar_ate_chegar_perto_e_paga_todo_mundo_que_ajudou()
    {
        var (z, p) = New(lv: 9); var o = Add(z, 2, "archer", 9); Assert.True(z.StartHunt("skeleton")); Assert.False(z.StartHunt()); var h = z.CurrentHunt!; var m = h.Prey; Assert.Equal("Osso-Rei", m.Title); Assert.Equal(2, m.Affix!.Length); Assert.True(Zone.Dist(m.X, m.Z, m.HomeX + h.OffX, m.HomeZ + h.OffZ) < Zone.HuntR); Assert.True(m.X * m.X + m.Z * m.Z > Data.SafeR * Data.SafeR);
        z.Tick(.05); Assert.False(h.Seen); Near(p, m, 30); z.Tick(.05); Assert.True(h.Seen); Assert.Equal(1, Count(o, "hunt", "seen"));
        Near(p, m); Near(o, m); m.Affix = ["explosiva"]; m.Hp = m.MaxHp; m.Threat[2] = m.MaxHp * .05; m.Threat[1] = m.MaxHp * .9; m.Hp = 1; Hit(z, p, m, "heavy_cleave"); Assert.False(m.Alive); foreach (var q in new[] { p, o }) { Assert.Equal(1, q.C.Hunts); Assert.True(q.C.Mats["essencia"] >= 4); Assert.True(q.C.Bag.Any(b => b.Enc is { Count: 1 })); }
        Assert.Null(z.CurrentHunt); p.InvulnT = 0; p.Hp = p.C.MaxHp; Run(z, 1.7); Assert.True(p.Hp < p.C.MaxHp, "ficou em cima: leva a explosão");
    }
    [Fact]
    public void Presa_vai_embora_se_ninguem_cacar_e_outra_vem_depois()
    {
        var (z, p) = New(lv: 9); z.StartHunt("wolf"); z.CurrentHunt!.T = .1; Run(z, .3); Assert.Null(z.CurrentHunt); Assert.Equal(1, Count(p, "hunt", "gone")); Assert.Equal(0, z.Mobs.Count(m => m.Affix is not null)); for (int i = 0; i < 2500 && z.CurrentHunt is null; i++) z.Tick(.1); Assert.NotNull(z.CurrentHunt);
    }
    [Fact]
    public void Afixos_mudam_a_luta()
    {
        var (z, p) = New(); var m = Lone(z, "orc"); Near(p, m); double plain = 0, armor = 0; for (int i = 0; i < 80; i++) { m.Affix = null; plain += Hit(z, p, m, "heavy_cleave"); m.Affix = ["blindada"]; armor += Hit(z, p, m, "heavy_cleave"); } Assert.True(armor < plain * .8 && armor > plain * .6);
        m.Affix = ["espinhosa"]; p.Hp = p.C.MaxHp; Hit(z, p, m, "heavy_cleave"); Assert.True(p.Hp < p.C.MaxHp && p.Hp >= p.C.MaxHp * .95);
        m.Affix = ["vampira"]; m.StunT = 0; m.BrokenT = -9; m.Hp = 5e5; m.Threat[1] = 5; m.AtkCd = 0; p.Hp = p.C.MaxHp; var hp = m.Hp; Run(z, .8); Assert.True(m.Hp > hp);
    }

    private static BagItem Give(Player p, string id, params string[] enc) { var b = new BagItem { Uid = "u" + p.C.Bag.Count, Id = id, Enc = enc.Length == 0 ? null : [.. enc] }; p.C.Bag.Add(b); return b; }
    [Fact]
    public void Encantar_gasta_essencia_respeita_o_limite_e_refaz_so_o_escolhido()
    {
        var (z, p) = New(); p.C.Gold = 9999; var b = Give(p, "arma_runica"); Act(z, p, "enchant", b.Uid); Assert.True(b.Enc is null, "sem essência não encanta"); p.C.Mats["essencia"] = 200; Act(z, p, "enchant", b.Uid); Act(z, p, "enchant", b.Uid); Assert.Equal(2, b.Enc!.Count); Assert.Equal(200 - 9 - 11, p.C.Mats["essencia"]); Assert.Equal(9999 - 480, p.C.Gold);
        Act(z, p, "enchant", b.Uid, "7"); Assert.Equal(180, p.C.Mats["essencia"]); var keep = b.Enc[0]; for (int i = 0; i < 8; i++) { Act(z, p, "enchant", b.Uid, "1"); Assert.Equal(keep, b.Enc[0]); Assert.Equal(2, b.Enc.Select(e => e.Split(':')[0]).Distinct().Count()); }
        p.X = 200; p.C.Mats["essencia"] = 100; Act(z, p, "enchant", b.Uid, "1"); Assert.Equal(100, p.C.Mats["essencia"]);
    }
    [Fact]
    public void Encantamento_vale_nos_atributos_e_dado_estragado_e_limpo()
    {
        var c = Character.FromJson(null, "warrior"); c.Level = 10; double atk = c.Atk, hp = c.MaxHp; c.Eq["Weapon"] = new BagItem { Uid = "a", Id = "arma_runica" }; var a0 = c.Atk; c.Eq["Weapon"].Enc = ["forca:3"]; Assert.True(Math.Abs(c.Atk / a0 - 1.08) < 1e-9); Assert.Equal(hp, c.MaxHp);
        c.Eq["Weapon"].Enc = ["forca:9", "vigor:3", "forca:2", "forca:3", "nada:1", "sede:1", "precisao:1", null!]; var d = Character.FromJson(c.ToJson(), "warrior"); Assert.Equal("forca:2,sede:1", string.Join(",", d.Eq["Weapon"].Enc!));
        Assert.True(Character.FromJson("{\"Bag\":[{\"Uid\":\"x\",\"Id\":\"arma_ferro\",\"Plus\":2}]}", "warrior").Bag[0].Enc is null, "item antigo continua válido");
    }
    [Fact]
    public void Reciclar_so_da_mochila_e_nunca_duas_vezes()
    {
        var (z, p) = New(); var b = Give(p, "arma_runica", "forca:1"); b.Plus = 4; var w = new BagItem { Uid = "w", Id = "couraca_aco" }; p.C.Eq["Armor"] = w; Act(z, p, "recycle", "w"); Assert.False(p.C.Mats.ContainsKey("essencia")); Act(z, p, "recycle", b.Uid); Act(z, p, "recycle", b.Uid); Assert.Equal(7, p.C.Mats["essencia"]); Assert.Equal(0, p.C.Bag.Count);
    }
    [Fact]
    public void Encantamento_acompanha_o_item_no_mercado()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior"); var b = Add(z, 2, "mage"); b.C.Gold = 500; var i = Give(a, "arma_runica", "forca:2", "sede:1"); Act(z, a, "market", "sell", i.Uid, "100"); Act(z, b, "market", "buy", z.Docs.Market[0].Id.ToString()); Assert.Equal("forca:2,sede:1", string.Join(",", b.C.Bag[0].Enc!));
    }

    [Fact]
    public void Marcacao_so_chega_no_grupo_com_limite_e_lugar_valido()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior"); var b = Add(z, 2, "mage"); var c = Add(z, 3, "archer"); Act(z, a, "party", "invite", "2"); Act(z, b, "party", "accept", "1"); Run(z, 1); Act(z, a, "ping", "1", "20.5", "-30.25"); Act(z, a, "ping", "1", "20.5", "-30.25"); Assert.Equal(1, Count(b, "ping")); Assert.Equal(0, Count(c, "ping"));
        Run(z, 1); foreach (var bad in new[] { "NaN", "99999", "x" }) Act(z, a, "ping", "0", bad, "0"); Act(z, a, "ping", "9", "0", "0"); Assert.Equal(1, Count(a, "ping")); var m = Lone(z, "wolf"); Near(a, m, 10); Act(z, a, "ping", "3", "0", "0", m.Id.ToString()); Assert.Equal(2, Count(b, "ping")); Run(z, 1); a.X = -400; Act(z, a, "ping", "3", "0", "0", m.Id.ToString()); Assert.Equal(2, Count(b, "ping"));
    }
}
