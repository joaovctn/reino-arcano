using System.Reflection;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v169: item forte se fabrica (materiais de monstro, núcleos de chefe, receitas de topo) e item gasta e quebra (durabilidade e conserto),
// com os ganchos das partes 5 e 6 e as tentativas de trapaça pelo cliente.
public class WorldV169Tests
{
    private const double CX = 98, CZ = 24;
    private const BindingFlags Priv = BindingFlags.NonPublic | BindingFlags.Instance;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double sec, params Player[] keep) { for (double t = 0; t < sec - .001; t += .05) { foreach (var k in keep) if (!k.Dead) k.Hp = k.C.MaxHp; z.Tick(.05); } }
    private static void Cast(Zone z, Player p, Mob m, string skill = "basic_sword") { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static bool Heard(Player p, string part) => Ev(p, "msg").Any(e => ((string)e[1]).Contains(part));
    private static int Mat(Player p, string k) => p.C.Mats.GetValueOrDefault(k);
    private static object? Call(Zone z, string name, params object?[] a) => typeof(Zone).GetMethod(name, Priv)!.Invoke(z, a);
    // um monstro comum do mundo aberto da espécie pedida, ao lado do herói e com o dano todo na conta dele
    private static (Zone Z, Player P, Mob M) Field(string species, int lv = 30, int seed = 7)
    {
        var z = new Zone(seed) { SkyFixed = "clear" }; var m = z.Mobs.First(o => !o.Boss && o.Inst == 0 && o.S.Id == species && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, "warrior", lv); p.InvulnT = 0; Put(p, m); return (z, p, m);
    }
    private static void Put(Player p, Mob m) { p.X = p.LX = CX; p.Z = p.LZ = CZ; m.X = m.HomeX = CX; m.Z = m.HomeZ = CZ + 2.2; Again(m, p); }
    private static void Again(Mob m, Player p) { m.Hp = m.MaxHp = 1; m.Threat.Clear(); m.Threat[p.Id] = 100; m.ArmBy.Clear(); m.State = 2; m.RespawnT = 1e9; }
    private static int Kill(Zone z, Player p, Mob m, int n) { var k = 0; for (int i = 0; i < n; i++) { Again(m, p); Cast(z, p, m); if (!m.Alive) k++; p.C.Bag.Clear(); p.Ev.Clear(); } return k; }
    private static void Die(Zone z, Player p, Mob m) { p.InvulnT = 0; Call(z, "Wound", p, 1e9, m, "golpe"); Assert.True(p.Dead); }
    private static void Rise(Zone z, Player p) { z.Handle(p, new RespawnCmd()); Assert.False(p.Dead); }
    private static BagItem Wear(Character c, string id, int wear = 0) { var b = new BagItem { Uid = "w" + id, Id = id, Wear = wear }; c.Eq[Data.Items[id].Slot.ToString()] = b; return b; }
    private static void ToShop(Player p) { p.X = p.LX = 0; p.Z = p.LZ = 6; }
    private static void Stock(Player p, Recipe r, int times = 1) { foreach (var (k, n) in r.Cost) p.C.Mats[k] = n * times; p.C.Gold = (long)r.Gold * times; }
    private static Recipe Rec(string id) => Data.Recipes.Single(r => r.Id == id);

    // ---------- dados: o corte de topo e as receitas ----------
    [Fact] public void Topo_e_arma_e_couraca_roxas_das_regioes_do_nivel_16_para_cima_cada_uma_com_receita()
    {
        Assert.Equal(9, Data.TopFams.Length); Assert.Equal(18, Data.TopOf.Count);
        foreach (var f in Data.TopFams)
        {
            var w = Data.Items[f.Weapon]; var a = Data.Items[f.Armor]; Assert.Equal(Slot.Weapon, w.Slot); Assert.Equal(Slot.Armor, a.Slot);
            foreach (var i in new[] { w, a })
            {
                Assert.Equal(4, i.Rar); Assert.True(i.Lv >= Data.TopMinLv, i.Id); var r = Rec(i.Id); Assert.True(r.Top && r.Item == i.Id && r.Gold == i.Price / 2 && r.Gold > 0);
                // material de duas regiões diferentes + um núcleo de chefe + ouro
                Assert.Equal(f.Risk is null ? 3 : 4, r.Cost.Count); /* v170: três famílias pedem também o material da terra de risco da faixa */ Assert.Equal(Data.TopMain, r.Cost[f.Main]); Assert.Equal(Data.TopSecond, r.Cost[f.Second]); Assert.Equal(1, r.Cost[f.Core]);
                Assert.True(f.Main != f.Second && !Data.IsCore(f.Main) && !Data.IsCore(f.Second) && Data.IsCore(f.Core)); Assert.False(Data.MatDef[f.Main].From.Intersect(Data.MatDef[f.Second].From).Any());
            }
        }
        // as luvas e o manto das mesmas famílias, e tudo abaixo do nível 16, NÃO são de topo
        foreach (var id in new[] { "luvas_basalto", "manto_nevasca", "manopla_real", "manto_real", "luvas_tempestade", "presa_hidra", "casco_lodo", "lamina_malakor", "coroa_krag", "arma_runica", "leg_urso", "dente_devorador", "arma_ysgarth", "lamina_mestre" }) Assert.False(Data.IsTop(id), id);
        Assert.False(Data.IsTop(null)); Assert.False(Data.IsTop("nao_existe"));
        // todo material novo existe no catálogo de materiais, vem de espécie que existe, e toda espécie tem um material só
        foreach (var d in Data.MatDefs) { Assert.True(Data.Mats.ContainsKey(d.Id)); foreach (var s in d.From) Assert.True(Data.MobById.ContainsKey(s), s); Assert.Equal(Data.RiskAreas.Any(a => a.Mat == d.Id), d.Risk); } // v170: só é "de risco" o material de uma terra de risco
        foreach (var c in Data.CoreOf.Keys) Assert.True(c is "noite" or "mundial" || Data.Camps.Any(x => x.Id == c && x.BossName is not null), c);
        Assert.Equal(Data.Mats.Count, Data.Mats.Values.Select(m => m.Icon).Distinct().Count()); // ícones diferentes: empilham lado a lado sem confundir
        // as receitas antigas da oficina continuam todas lá
        foreach (var id in new[] { "hp", "mp", "pedra", "arma_artesao", "lamina_mestre", "calca_mestre", "gema2" }) Assert.False(Rec(id).Top);
    }

    // ---------- o topo não cai mais pronto, por nenhum caminho ----------
    [Fact] public void Peca_de_topo_nao_cai_de_monstro_e_o_resto_continua_caindo()
    {
        Assert.False(Data.Drops.Any(d => Data.IsTop(d.Item))); Assert.Contains(Data.Drops, d => d.Mob == "necro" && d.Item == "manto_nevasca"); Assert.Contains(Data.Drops, d => d.Mob == "kingsguard" && d.Item == "manopla_real"); Assert.Contains(Data.Drops, d => d.Item == "luvas_ultimo_ceu");
        foreach (var sp in new[] { "troll", "kingsguard", "storm_wolf" })
        {
            var (z, p, m) = Field(sp, 40); var got = new HashSet<string>(); for (int i = 0; i < 1500; i++) { Again(m, p); Cast(z, p, m); foreach (var b in p.C.Bag) got.Add(b.Id); p.C.Bag.Clear(); }
            Assert.False(got.Any(Data.IsTop), sp + ": " + string.Join(",", got.Where(Data.IsTop))); if (sp != "troll") Assert.NotEmpty(got); // luvas e manto seguem caindo
        }
    }
    [Fact] public void Bau_cacada_masmorra_e_chefe_entregam_material_no_lugar_da_peca_de_topo()
    {
        var z = new Zone(3); var p = Add(z, 1);
        foreach (var f in Data.TopFams) foreach (var id in new[] { f.Weapon, f.Armor })
        {
            var had = Mat(p, f.Main); Call(z, "Loot", p, id, null); Call(z, "Loot", p, id, new List<string> { "forca:1" }); Assert.Empty(p.C.Bag); Assert.Equal(had + 2 * Data.TopLootMats, Mat(p, f.Main));
        }
        Call(z, "Loot", p, "luvas_basalto", null); Assert.Contains(p.C.Bag, b => b.Id == "luvas_basalto"); // o que não é de topo cai como sempre
        // os sorteios que existem hoje: nenhum deles põe peça de topo na mochila
        var pools = new[] { Data.SkyLoot(36), Data.SkyLoot(100), Data.NightLoot(30), Data.NightLoot(80), Data.ThroneLoot, (string[])typeof(Zone).GetMethod("PreyPool", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, [18])!, (string[])typeof(Zone).GetMethod("PreyPool", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, [27])! };
        foreach (var pool in pools) { Assert.Contains(pool, Data.IsTop); foreach (var id in pool) { p.C.Bag.Clear(); Call(z, "Loot", p, id, null); Assert.False(p.C.Bag.Any(b => Data.IsTop(b.Id))); } }
        Assert.True(Data.IsTop(Data.BossDrop["glacius"]) && Data.IsTop(Data.BossDrop["azhurel"])); // o que o chefe dava pronto agora passa por Loot e vira material (mais o núcleo)
    }
    [Fact] public void Missao_que_dava_peca_de_topo_entrega_um_fardo_do_material()
    {
        foreach (var (qid, mat) in new[] { ("pontes", "gelo"), ("glacius", "gelo"), ("azhurel", "poeira") })
        {
            var z = new Zone(3); var p = Add(z, 1, "warrior", 100); var at = Array.FindIndex(Data.Quests, q => q.Id == qid); var q = Data.Quests[at]; Assert.True(Data.IsTop(q.Item));
            p.C.Quest = at; p.C.QuestN = q.Count; while (p.C.Bag.Count < Data.BagSize) p.C.Bag.Add(new BagItem { Uid = "x" + p.C.Bag.Count, Id = "arma_ferro" }); // mochila cheia não atrapalha: fardo não ocupa lugar
            z.Handle(p, new QuestCmd()); Assert.Equal(at + 1, p.C.Quest); Assert.Equal(Data.TopQuestMats, Mat(p, mat)); Assert.False(p.C.Bag.Any(b => b.Id == q.Item));
        }
        // missão com item comum continua entregando o item
        var z2 = new Zone(3); var p2 = Add(z2, 1); var i2 = Array.FindIndex(Data.Quests, q => q.Id == "bruxas"); p2.C.Quest = i2; p2.C.QuestN = Data.Quests[i2].Count; z2.Handle(p2, new QuestCmd()); Assert.Contains(p2.C.Bag, b => b.Id == "veu_brejo");
    }

    // ---------- materiais e núcleos ----------
    [Fact] public void Monstro_comum_do_mundo_aberto_deixa_o_material_da_familia_dele()
    {
        foreach (var (sp, mat) in new[] { ("orc", "estilhaco"), ("troll", "gelo"), ("kingsguard", "lodo"), ("sky_golem", "lasca") })
        {
            var (z, p, m) = Field(sp, 60); const int N = 2000; Assert.Equal(N, Kill(z, p, m, N)); var got = Mat(p, mat);
            Assert.InRange(got, N * (Data.MatChance - .04), N * (Data.MatChance + .04)); Assert.Equal(1, p.C.Mats.Count(u => Data.MatDef.ContainsKey(u.Key) && u.Value > 0)); // só o dele
        }
        // espécie sem material (região inicial) não deixa nada; e monstro de masmorra também não
        var (z1, p1, m1) = Field("wolf", 5); Kill(z1, p1, m1, 300); Assert.False(p1.C.Mats.Keys.Any(Data.MatDef.ContainsKey));
        var (z2, p2, m2) = Field("troll", 20); m2.Inst = p2.Inst = 77; Kill(z2, p2, m2, 300); Assert.Equal(0, Mat(p2, "gelo"));
        // empilha até o limite e não passa dele
        var (z3, p3, m3) = Field("troll", 20); p3.C.Mats["gelo"] = Data.MatMax - 1; Kill(z3, p3, m3, 100); Assert.Equal(Data.MatMax, Mat(p3, "gelo"));
    }
    [Fact] public void Chefe_deixa_um_nucleo_para_quem_venceu()
    {
        foreach (var (camp, core) in new[] { ("glacius", "nucleo_glacius"), ("morvane", "nucleo_morvane"), ("azhurel", "nucleo_azhurel") })
        {
            var z = new Zone(7) { SkyFixed = "clear" }; var m = z.Mobs.First(o => o.Boss && o.Camp.Id == camp); var p = Add(z, 1, "warrior", 100); var q = Add(z, 2, "mage", 100); p.InvulnT = 0;
            p.X = p.LX = q.X = q.LX = m.X; p.Z = p.LZ = q.Z = q.LZ = m.Z - 2.2; m.Hp = 1; m.Threat[p.Id] = m.MaxHp; Cast(z, p, m); Assert.False(m.Alive);
            Assert.Equal(1, Mat(p, core)); Assert.Equal(0, Mat(q, core)); Assert.False(p.C.Bag.Any(b => Data.IsTop(b.Id))); // quem só estava perto não leva
        }
        // Krag e Malakor (abaixo do corte) não têm núcleo e seguem deixando o troféu deles
        Assert.False(Data.CoreOf.ContainsKey("krag")); Assert.False(Data.CoreOf.ContainsKey("malakor")); Assert.False(Data.IsTop(Data.BossDrop["krag"])); Assert.False(Data.IsTop(Data.BossDrop["malakor"]));
    }
    [Fact] public void Tita_e_Fome_da_Lua_deixam_o_nucleo_deles()
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var p = Add(z, 1, "warrior", 30); p.X = p.LX = 200; p.Z = p.LZ = 200; p.InvulnT = 0; Assert.True(z.StartTitan()); var t = z.Mobs.First(m => m.Camp.Id == "mundial");
        p.X = p.LX = t.X; p.Z = p.LZ = t.Z - 2.5; t.Hp = 1; t.Threat[p.Id] = t.MaxHp; Cast(z, p, t); Assert.False(t.Alive); Assert.Equal(1, Mat(p, "nucleo_tita")); // um só: nem o abate nem a queda do Titã dobram
        var moon = z.NightSpawn(p, "hunger_moon")!; moon.Lv = 30; p.X = p.LX = moon.X; p.Z = p.LZ = moon.Z - 2.2; moon.Hp = 1; moon.Threat[p.Id] = moon.MaxHp; Cast(z, p, moon); Assert.False(moon.Alive); Assert.Equal(1, Mat(p, "nucleo_lua"));
    }

    // ---------- fabricar ----------
    [Fact] public void Receita_de_topo_pede_tudo_e_entrega_a_peca_com_o_nome_de_quem_fez()
    {
        var z = new Zone(3); var p = Add(z, 1); ToShop(p); var r = Rec("lamina_vazia");
        Act(z, p, "craft", r.Id); Assert.Empty(p.C.Bag); Assert.True(Heard(p, "Faltam")); // sem nada
        foreach (var lack in r.Cost.Keys) { Stock(p, r); p.C.Mats[lack]--; p.Ev.Clear(); Act(z, p, "craft", r.Id); Assert.Empty(p.C.Bag); Assert.True(Heard(p, "Faltam"), lack); Assert.Equal(r.Gold, p.C.Gold); } // falta UMA unidade de cada coisa
        Stock(p, r); p.C.Gold--; Act(z, p, "craft", r.Id); Assert.Empty(p.C.Bag); // falta 1 de ouro
        Stock(p, r); var pts = p.C.Jobs.GetValueOrDefault("ferreiro"); Act(z, p, "craft", r.Id); var b = p.C.Bag.Single(); Assert.Equal("lamina_vazia", b.Id); Assert.Equal(p.Name, b.By); Assert.Equal(0, b.Wear);
        Assert.Equal(0, p.C.Gold); foreach (var k in r.Cost.Keys) Assert.Equal(0, Mat(p, k)); Assert.Equal(pts + Data.TopPts, p.C.Jobs["ferreiro"]); Assert.True(p.C.Ward.Contains("lamina_vazia"));
    }
    [Fact] public void Repetir_o_pedido_nao_duplica_nada_e_pedido_falso_nao_fabrica()
    {
        var z = new Zone(3); var p = Add(z, 1); ToShop(p); var r = Rec("couraca_troll"); Stock(p, r);
        for (int i = 0; i < 6; i++) Act(z, p, "craft", r.Id); Assert.Single(p.C.Bag); Assert.Equal(0, p.C.Gold); Assert.True(p.C.Mats.Values.All(v => v == 0)); // seis pedidos, material para um
        Stock(p, r, 2); p.C.Bag.Clear(); for (int i = 0; i < 6; i++) Act(z, p, "craft", r.Id); Assert.Equal(2, p.C.Bag.Count); Assert.True(p.C.Mats.Values.All(v => v == 0));
        // o que NÃO é receita: item que existe mas só cai de chefe, item de topo com nome errado, material, vazio
        p.C.Bag.Clear(); p.C.Gold = 10_000_000; foreach (var k in Data.Mats.Keys) p.C.Mats[k] = 500;
        foreach (var fake in new[] { "leg_trovao", "coroa_krag", "luvas_basalto", "arma_gelo ", "ARMA_GELO", "nucleo_glacius", "gelo", "", "lamina_vazia;arma_gelo" }) Act(z, p, "craft", fake);
        Assert.Empty(p.C.Bag); Assert.Equal(10_000_000, p.C.Gold); Assert.True(p.C.Mats.Values.All(v => v == 500));
        // longe da praça não fabrica; com a mochila cheia não gasta
        p.X = p.LX = 300; Act(z, p, "craft", r.Id); Assert.Empty(p.C.Bag); ToShop(p);
        while (p.C.Bag.Count < Data.BagSize) p.C.Bag.Add(new BagItem { Uid = "x" + p.C.Bag.Count, Id = "arma_ferro" }); Act(z, p, "craft", r.Id); Assert.Equal(Data.BagSize, p.C.Bag.Count); Assert.Equal(10_000_000, p.C.Gold);
    }
    [Fact] public void Primeira_peca_de_topo_de_uma_faixa_intermediaria_custa_horas_e_nao_dias()
    {
        // Lâmina do Trono Vazio (Pântano, nível 27): 60 raízes do lodo + 20 gelos eternos + 1 núcleo de Morvane + ouro. Conta com os abates de verdade.
        var r = Rec("lamina_vazia"); int kills = 0; long gold = 0;
        foreach (var (sp, mat, need) in new[] { ("kingsguard", "lodo", Data.TopMain), ("troll", "gelo", Data.TopSecond) })
        {
            var (z, p, m) = Field(sp, 26, 11); p.C.Gold = 0; while (Mat(p, mat) < need) { Kill(z, p, m, 1); kills++; Assert.True(kills < 2000); } gold += p.C.Gold;
        }
        Assert.InRange(kills, 180, 360); // esperado: (60 + 20) / 0,30 = 267 abates, mais 1 Morvane. A uns 20 s por abate no nível: cerca de 1 h 30 de caça
        Assert.True(gold >= r.Gold * 3, $"ouro {gold} para receita de {r.Gold}"); // o ouro da caça paga a receita com folga: o que segura é o material
        Assert.InRange(r.Gold, 2000, 4000);
    }

    // ---------- durabilidade ----------
    [Fact] public void Morrer_gasta_dez_por_cento_de_cada_peca_vestida_e_so_delas()
    {
        var (z, p, m) = Field("orc", 20); var w = Wear(p.C, "arma_runica"); var a = Wear(p.C, "couraca_aco"); p.C.Bag.Add(new BagItem { Uid = "b1", Id = "manoplas" });
        Die(z, p, m); Assert.Equal(Data.DurDeath, w.Wear); Assert.Equal(Data.DurDeath, a.Wear); Assert.Equal(0, p.C.Bag[0].Wear); Assert.Equal(900, Data.DurLeft(w)); Assert.Empty(Ev(p, "dur")); Rise(z, p);
        for (int i = 2; i <= 7; i++) { Die(z, p, m); Rise(z, p); } Assert.Equal(300, Data.DurLeft(w)); Assert.Empty(Ev(p, "dur"));
        Die(z, p, m); Rise(z, p); Assert.Equal(200, Data.DurLeft(w)); Assert.Equal(2, Ev(p, "dur").Count(e => (string)e[1] == "low")); // cruzou os 25%: um aviso por peça, uma vez só
        Die(z, p, m); Rise(z, p); Assert.Equal(2, Ev(p, "dur").Count); Assert.False(Data.Broken(w));
        Die(z, p, m); Rise(z, p); Assert.True(Data.Broken(w) && Data.Broken(a)); Assert.Equal(2, Ev(p, "dur").Count(e => (string)e[1] == "broke"));
        Die(z, p, m); Assert.Equal(Data.DurMax, w.Wear); Assert.True(p.C.Eq.ContainsKey("Weapon") && p.C.Eq.ContainsKey("Armor")); // nunca some, nunca passa do zero
    }
    [Fact] public void Peca_quebrada_vale_metade_e_volta_ao_normal_ao_consertar()
    {
        var z = new Zone(3); var p = Add(z, 1, "warrior", 30); var w = Wear(p.C, "lamina_vazia"); var a = Wear(p.C, "couraca_real"); w.Plus = 2; ToShop(p);
        double atk = p.C.Atk, hp = p.C.MaxHp, def = p.C.Armor; Item iw = Data.Items["lamina_vazia"], ia = Data.Items["couraca_real"];
        w.Wear = a.Wear = Data.DurMax - 1; Assert.Equal(atk, p.C.Atk); Assert.Equal(hp, p.C.MaxHp); // 0,1% de vida: ainda inteira
        w.Wear = a.Wear = Data.DurMax; Assert.True(Data.Broken(w));
        // a conta do herói, com a parte de cada peça pela metade (o +N fixo da forja não é atributo da peça e fica inteiro)
        double baseAtk = 13 + 29 * 4, full = iw.Atk * 1.16 + 2 + ia.Atk, half = iw.Atk * 1.16 * .5 + 2 + ia.Atk * .5; Assert.Equal(atk * (baseAtk + half) / (baseAtk + full), p.C.Atk, 6);
        double baseDef = 29 * 1.2, dFull = ia.Def, k = (def - p.C.Def.Def) / (baseDef + dFull); Assert.Equal(p.C.Def.Def + (baseDef + dFull * .5) * k, p.C.Armor, 6);
        double baseHp = (100 + 29 * 16) * p.C.Def.HpMul, hFull = Math.Round(iw.Hp * 1.16 + ia.Hp), hHalf = Math.Round(iw.Hp * 1.16 * .5 + ia.Hp * .5); Assert.InRange(p.C.MaxHp, hp * (baseHp + hHalf) / (baseHp + hFull) - 1, hp * (baseHp + hHalf) / (baseHp + hFull) + 1);
        Assert.True(p.C.Atk < atk && p.C.MaxHp < hp && p.C.Armor < def); Assert.True(p.C.Has("leech")); // continua vestida, com a marca dela
        p.C.Gold = 100_000; p.C.Mats["lodo"] = 50; Act(z, p, "repair"); Assert.Equal(0, w.Wear); Assert.Equal(0, a.Wear); Assert.Equal(atk, p.C.Atk); Assert.Equal(hp, p.C.MaxHp); Assert.Equal(def, p.C.Armor);
    }
    [Fact] public void Heroi_iniciante_nao_gasta_e_robo_tambem_nao()
    {
        var (z, p, m) = Field("orc", Data.DurFreeLv - 1); var w = Wear(p.C, "arma_ferro"); for (int i = 0; i < 12; i++) { Die(z, p, m); Rise(z, p); } Assert.Equal(0, w.Wear); Kill(z, p, m, 400); Assert.Equal(0, w.Wear);
        p.C.Level = Data.DurFreeLv; p.Hp = p.C.MaxHp; Die(z, p, m); Assert.Equal(Data.DurDeath, w.Wear); // no nível 10 começa a valer
        Assert.Equal(10, Data.DurFreeLv);
    }
    [Fact] public void Uso_gasta_tao_pouco_que_nao_se_nota_numa_sessao()
    {
        var (z, p, m) = Field("orc", 14); foreach (var id in new[] { "arma_runica", "couraca_aco", "manoplas", "manto_lobo" }) Wear(p.C, id);
        Kill(z, p, m, 300); Assert.True(p.C.Eq.Values.All(b => b.Wear <= 50), "uma sessão de 300 abates: " + string.Join(",", p.C.Eq.Values.Select(b => b.Wear))); // no máximo 5% numa peça
        Kill(z, p, m, 3700); var total = p.C.Eq.Values.Sum(b => b.Wear); Assert.InRange(total, 4000 * Data.DurUseP * .85, 4000 * Data.DurUseP * 1.15); Assert.True(p.C.Eq.Values.All(b => b.Wear > 100 && b.Wear < 400)); // espalhado entre as peças
        Assert.Empty(Ev(p, "dur"));
    }
    [Fact] public void Conserto_custa_pelo_degrau_e_pela_parte_gasta()
    {
        // degrau → conserto do zero (100% gasta) → por morte (10%)
        foreach (var (id, full, death) in new[] { ("arma_ferro", 2, 1), ("manoplas", 7, 1), ("arma_runica", 21, 3), ("arma_gelo", 156, 16), ("lamina_vazia", 336, 34), ("arma_ultimo_ceu", 2520, 252), ("leg_trovao", 4800, 480) })
        {
            Assert.Equal(full, Data.RepairGold(new BagItem { Id = id, Wear = Data.DurMax })); Assert.Equal(death, Data.RepairGold(new BagItem { Id = id, Wear = Data.DurDeath })); Assert.Equal(0, Data.RepairGold(new BagItem { Id = id }));
            Assert.Equal(full, Data.RepairGold(new BagItem { Id = id, Wear = 999_999 }));
        }
        Assert.Null(Data.RepairMat(new BagItem { Id = "arma_runica", Wear = 1000 })); Assert.Null(Data.RepairMat(new BagItem { Id = "lamina_vazia" }));
        foreach (var (wear, n) in new[] { (1, 1), (100, 1), (250, 1), (251, 2), (500, 2), (1000, 4) }) Assert.Equal(("lodo", n), Data.RepairMat(new BagItem { Id = "lamina_vazia", Wear = wear })!.Value);
        // um pedido conserta tudo (vestido e guardado) e cobra exatamente a soma
        var z = new Zone(3); var p = Add(z, 1); ToShop(p); var w = Wear(p.C, "arma_runica", 300); var a = Wear(p.C, "couraca_aco", 1000); p.C.Bag.Add(new BagItem { Uid = "b1", Id = "manoplas", Wear = 500 });
        var cost = Data.RepairGold(w) + Data.RepairGold(a) + Data.RepairGold(p.C.Bag[0]); Assert.Equal(7 + 26 + 4, cost); p.C.Gold = cost + 5; Act(z, p, "repair", "de_graca", "-1");
        Assert.Equal(5, p.C.Gold); Assert.True(p.C.Eq.Values.Concat(p.C.Bag).All(b => b.Wear == 0)); var e = Ev(p, "repair").Single(); Assert.Equal(3, (int)e[1]); Assert.Equal((long)cost, (long)e[2]);
        p.Ev.Clear(); Act(z, p, "repair"); Act(z, p, "repair"); Assert.Equal(5, p.C.Gold); Assert.Empty(Ev(p, "repair")); Assert.True(Heard(p, "Nada para consertar"));
    }
    [Fact] public void Sem_ouro_ou_longe_do_ferreiro_nao_conserta_e_topo_pede_material()
    {
        var z = new Zone(3); var p = Add(z, 1); ToShop(p); var w = Wear(p.C, "arma_runica", 1000); var a = Wear(p.C, "couraca_aco", 400);
        p.C.Gold = 0; for (int i = 0; i < 5; i++) Act(z, p, "repair"); Assert.Equal(1000, w.Wear); Assert.Equal(400, a.Wear); Assert.True(Heard(p, "Falta ouro")); Assert.Empty(Ev(p, "repair"));
        p.C.Gold = Data.RepairGold(w); Act(z, p, "repair"); Assert.Equal(0, w.Wear); Assert.Equal(400, a.Wear); Assert.Equal(0, p.C.Gold); Assert.Equal(1, (int)Ev(p, "repair").Single()[3]); // o ouro só deu para a mais gasta: a outra espera
        p.C.Gold = 9999; p.X = p.LX = 300; Act(z, p, "repair"); Assert.Equal(400, a.Wear); Assert.Equal(9999, p.C.Gold); Assert.True(Heard(p, "praça")); ToShop(p);
        p.Dead = true; Act(z, p, "repair"); Assert.Equal(400, a.Wear); p.Dead = false;
        // peça de topo: sem o material da região não conserta, nem com ouro sobrando
        var t = Wear(p.C, "couraca_real", 600); a.Wear = 0; Act(z, p, "repair"); Assert.Equal(600, t.Wear); Assert.Equal(9999, p.C.Gold);
        p.C.Mats["lodo"] = 2; Act(z, p, "repair"); Assert.Equal(600, t.Wear); p.C.Mats["lodo"] = 3; Act(z, p, "repair"); Assert.Equal(0, t.Wear); Assert.Equal(0, Mat(p, "lodo")); Assert.Equal(9999 - (int)Math.Ceiling(5400 * .06 * .6), p.C.Gold);
    }

    // ---------- gancho da parte 6: arena e Vale ----------
    [Fact] public void Na_arena_morrer_nao_gasta_e_peca_quebrada_vale_inteira()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 30); var b = Add(z, 2, "mage", 30); var w = Wear(a.C, "lamina_vazia", Data.DurMax); var arm = Wear(a.C, "couraca_real", 400); Wear(b.C, "arma_gelo", 500);
        var whole = Character.FromJson(a.C.ToJson(), "warrior"); foreach (var x in whole.Eq.Values) x.Wear = 0; double atk = whole.Atk, hp = whole.MaxHp;
        Assert.True(a.C.Atk < atk); Assert.Equal(Data.DurBrokenK, z.DurK(a, w));
        Act(z, a, "arena", "queue"); Act(z, b, "arena", "queue"); Assert.True(a.Inst != 0 && a.Inst == b.Inst);
        Assert.Equal(1.0, z.DurK(a, w)); Assert.Equal(Data.Leveled(a.C).Atk, a.C.Atk); Assert.Equal(Data.Leveled(a.C).Hp, a.C.MaxHp); Run(z, 4.5, a, b); Assert.Equal(Data.Leveled(a.C).Atk, a.C.Atk); Assert.True(atk > 0 && hp > 0); // dentro da partida o desgaste é ignorado (v171: e a peça inteira também: o poder é nivelado)
        // cai na partida: nada gasta
        var body = z.Mobs.First(m => m.Body == a); for (int i = 0; i < 400 && !a.Dead; i++) { b.Ready.Clear(); b.Windows.Clear(); b.Mp = 100; b.StunT = 0; z.Handle(b, new CastCmd("meteor", 0)); z.Handle(b, new HitCmd([body.Id])); z.Tick(.05); }
        Assert.True(a.Dead); Assert.Equal(Data.DurMax, w.Wear); Assert.Equal(400, arm.Wear); Assert.Equal(500, b.C.Eq["Weapon"].Wear); Assert.Empty(Ev(a, "dur"));
        Act(z, a, "arena", "leave"); Run(z, 8, b); Assert.Equal(0, a.Inst); Assert.True(a.C.Atk < atk); Assert.Equal(Data.DurBrokenK, z.DurK(a, w)); // saiu: a peça quebrada volta a pesar
        Assert.False(a.C.ToJson().Contains("Pristine"));
    }

    // ---------- migração e o que viaja com a peça ----------
    [Fact] public void Personagem_antigo_carrega_com_tudo_inteiro_e_com_os_materiais_que_tinha()
    {
        var old = """{"Level":40,"Gold":500,"Mats":{"ferro":12,"essencia":7,"lixo":3,"gelo":5000},"Bag":[{"Uid":"a","Id":"arma_gelo","Plus":2}],"Eq":{"Armor":{"Uid":"b","Id":"couraca_real"},"Weapon":{"Uid":"c","Id":"lamina_vazia","Wear":-40},"Cloak":{"Uid":"d","Id":"manto_real","Wear":99999}}}""";
        var c = Character.FromJson(old, "warrior"); Assert.Equal(0, c.Bag[0].Wear); Assert.Equal(0, c.Eq["Armor"].Wear); Assert.Equal(0, c.Eq["Weapon"].Wear); Assert.Equal(Data.DurMax, c.Eq["Cloak"].Wear);
        Assert.Equal("arma_gelo", c.Bag[0].Id); Assert.Equal(2, c.Bag[0].Plus); Assert.Equal(12, c.Mats["ferro"]); Assert.Equal(Data.MatMax, c.Mats["gelo"]); Assert.False(c.Mats.ContainsKey("lixo")); // quem já tem a peça de topo continua com ela
        var again = Character.FromJson(c.ToJson(), "warrior"); Assert.Equal(Data.DurMax, again.Eq["Cloak"].Wear); Assert.False(again.Pristine);
    }
    [Fact] public void Mercado_e_correio_nao_consertam_de_graca()
    {
        var z = new Zone(3); var p = Add(z, 1); ToShop(p); p.C.Gold = 1000; p.C.Bag.Add(new BagItem { Uid = "u1", Id = "arma_runica", Wear = 700 }); p.C.Bag.Add(new BagItem { Uid = "u2", Id = "couraca_aco", Wear = 300 });
        Act(z, p, "market", "sell", "u1", "200"); Assert.Equal(700, z.Docs.Market[0].Wear); Act(z, p, "market", "cancel", z.Docs.Market[0].Id.ToString()); Assert.Equal(700, p.C.Bag.Single(b => b.Id == "arma_runica").Wear);
        Act(z, p, "market", "auction", "u2", "100", "1", "0"); Assert.Equal(300, z.Docs.Market.Single().Wear);
    }
    [Fact] public void Material_vai_para_o_amigo_pelo_correio_sem_duplicar()
    {
        var z = new Zone(7); var a = Add(z, 1); var b = Add(z, 2); var c = Add(z, 3); z.Docs.Friends[1] = new() { [2] = "B" }; z.Docs.Friends[2] = new() { [1] = "A" };
        a.C.Mats["lodo"] = 30; a.C.Mats["nucleo_morvane"] = 1;
        Act(z, a, "gift", "3", "mat:lodo:10"); Assert.Equal(30, Mat(a, "lodo")); Assert.Equal(0, Mat(c, "lodo")); // não é amigo
        foreach (var bad in new[] { "mat:lodo:-5", "mat:lodo:0", "mat:lodo:abc", "mat:nada:5", "mat:lodo", "mat::3", "mat:lodo:3:9" }) Act(z, a, "gift", "2", bad); Assert.Equal(30, Mat(a, "lodo")); Assert.Equal(0, Mat(b, "lodo"));
        Act(z, a, "gift", "2", "mat:lodo:10"); Assert.Equal(20, Mat(a, "lodo")); Assert.Equal(10, Mat(b, "lodo"));
        for (int i = 0; i < 5; i++) Act(z, a, "gift", "2", "mat:lodo:999999"); Assert.Equal(0, Mat(a, "lodo")); Assert.Equal(30, Mat(b, "lodo")); // pedir mais do que tem, cinco vezes: vai só o que havia
        for (int i = 0; i < 3; i++) Act(z, a, "gift", "2", "mat:nucleo_morvane:1"); Assert.Equal(0, Mat(a, "nucleo_morvane")); Assert.Equal(1, Mat(b, "nucleo_morvane"));
        // amigo fora do reino: espera no correio e entra quando ele voltar; o que passar do limite fica esperando
        z.Leave(b.Id); a.C.Mats["gelo"] = 40; Act(z, a, "gift", "2", "mat:gelo:40"); Assert.Equal(0, Mat(a, "gelo")); Assert.Equal(40, z.Docs.Mail[2].Mats["gelo"]);
        b.C.Mats["gelo"] = Data.MatMax - 15; var d = new Player(4, 2, "B", b.C); z.Join(d); Assert.Equal(Data.MatMax, Mat(d, "gelo")); Assert.Equal(25, z.Docs.Mail[2].Mats["gelo"]);
        d.C.Mats["gelo"] = 0; Call(z, "ClaimMail", d); Assert.Equal(25, Mat(d, "gelo")); Assert.False(z.Docs.Mail.ContainsKey(2));
    }

    // ---------- o que o jogo recebe ----------
    [Fact] public void Catalogo_e_ficha_levam_o_que_a_tela_precisa()
    {
        var json = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); foreach (var k in new[] { "\"forja\"", "\"Top\":true", "\"nucleo_glacius\"", "\"bossName\":\"Glacius, Tit", "\"mats\":[\"gelo\",20]", "\"freeLv\":10" }) Assert.Contains(k, json);
        var z = new Zone(3); var p = Add(z, 1); Wear(p.C, "arma_runica", 999); Wear(p.C, "couraca_aco", 1000); p.C.Bag.Add(new BagItem { Uid = "b1", Id = "manoplas", Wear = 760 }); p.C.Bag.Add(new BagItem { Uid = "b2", Id = "manoplas" });
        var me = System.Text.Json.JsonSerializer.Serialize(z.Me(p)); Assert.Contains("\"dur\":{\"warma_runica\":1,\"wcouraca_aco\":0,\"b1\":24}", me); // só as gastas; 0 = quebrada; a nova (b2) nem vai
        var bill = Data.RepairGold(p.C.Eq["Weapon"]) + Data.RepairGold(p.C.Eq["Armor"]) + Data.RepairGold(p.C.Bag[0]); Assert.Contains($"\"fix\":[{bill},3,{{}}]", me);
        Wear(p.C, "couraca_real", 600); Assert.Contains("{\"lodo\":3}]", System.Text.Json.JsonSerializer.Serialize(z.Me(p)));
        // aviso discreto na fileira de efeitos: só com peça vestida abaixo de 25%
        string? Flag() => (string?)Call(z, "DurFlag", p); Assert.Equal("gasto", Flag()); p.C.Eq["Weapon"].Wear = 1000; Assert.Equal("quebrado", Flag()); foreach (var x in p.C.Eq.Values) x.Wear = 750; Assert.Null(Flag()); p.C.Eq["Armor"].Wear = 751; Assert.Equal("gasto", Flag());
        p.C.Eq.Clear(); Assert.Null(Flag());
    }
}
