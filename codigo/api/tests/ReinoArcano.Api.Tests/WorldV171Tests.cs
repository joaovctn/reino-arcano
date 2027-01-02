using System.Reflection;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v171: PvP equilibrado. Poder nivelado (os dois extremos saem com os MESMOS números, golpe a golpe), temporada de 28 dias com ligas e título,
// pontos que não se fabricam (robô, mesma conta, adversário repetido, abandono, resultado forjado) e o balanço medido por par de classes.
// A simulação das quatro classes fica em BalanceTests.
public class WorldV171Tests
{
    private const BindingFlags Priv = BindingFlags.NonPublic | BindingFlags.Instance;
    private static readonly string[] Classes = ["warrior", "archer", "mage", "dark_mage"];
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0, Character? c = null) { c ??= new Character { Cls = cls, Level = lv }; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); z.Tick(.05); /* as conquistas que o herói já nasce merecendo pagam aqui, não no meio da conta do teste */ p.Hp = c.MaxHp; p.Ev.Clear(); return p; }
    private static void Fell(Player p) { p.Hp = 0; p.Dead = true; } // caiu na rodada (só zerar a vida não basta: fora de combate ela volta a subir)
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static List<object[]> Pvp(Player p, string what) => p.Ev.Where(e => (string)e[0] == "pvp" && (string)e[1] == what).ToList();
    private static bool Heard(Player p, string part) => Ev(p, "msg").Any(e => ((string)e[1]).Contains(part));
    private static Match? MatchOf(Zone z, Player p) => (Match?)typeof(Zone).GetMethod("MatchOf", Priv)!.Invoke(z, [p]);
    private static void Duel(Zone z, Player a, Player b) { Act(z, a, "arena", "ask", b.Id.ToString()); Act(z, b, "arena", "accept", a.Id.ToString()); Assert.True(a.Inst != 0 && a.Inst == b.Inst, "a partida não começou"); }
    private static void Go(Zone z, Player a) { for (int i = 0; i < 200 && MatchOf(z, a) is { State: not 1 }; i++) z.Tick(.05); Assert.Equal(1, MatchOf(z, a)!.State); }
    /// <summary>Uma partida inteira de arena: "win" derruba "lose" em duas rodadas e os dois voltam para a praça.</summary>
    private static void Play(Zone z, Player win, Player lose)
    {
        Duel(z, win, lose);
        for (int i = 0; i < 4000 && win.Inst != 0; i++) { if (MatchOf(z, win) is { State: 1 }) { Fell(lose); win.Hp = win.C.MaxHp; } z.Tick(.05); }
        Assert.Equal(0, win.Inst); Assert.Equal(0, lose.Inst);
    }
    /// <summary>O herói no teto de tudo: nível 100, renascido, a melhor peça de cada lugar com +9, todos os encantamentos no grau 3, joia, talentos, maestria 50 e técnicas no nível máximo.</summary>
    private static Character Maxed(string cls, string arm)
    {
        var c = new Character { Cls = cls, Level = 100, Stance = arm, Reborn = 3, Spec = Data.Specs.FirstOrDefault(s => s.Cls == cls)?.Id ?? "" }; var gems = new[] { "rubi:3", "esmeralda:3", "topazio:3", "diamante:3" }; var g = 0;
        foreach (var slot in Enum.GetValues<Slot>())
        {
            var it = Data.Items.Values.Where(i => i.Slot == slot).OrderByDescending(i => i.Perk is not null ? 1 : 0).ThenByDescending(i => i.Lv).ThenBy(i => i.Id, StringComparer.Ordinal).First();
            c.Eq[slot.ToString()] = new BagItem { Uid = "x" + slot, Id = it.Id, Plus = Data.ForgeOdds.Length, Enc = [.. Enchants.All.Where(e => e.Value.Slots.Contains(slot)).Select(e => e.Key + ":3")], Gem = Gems.Fits(it) ? gems[g++ % gems.Length] : null };
        }
        foreach (var t in Data.TalentById.Keys) c.Tal[t] = 5; foreach (var k in Data.Skills.Keys) c.Uses[k] = 100_000; c.Mst[arm] = Data.MstTotal(Data.MstMax); c.Mst[Data.MstArmor] = Data.MstTotal(Data.MstMax); c.MstV = 1;
        for (int i = 0; i < 40; i++) c.Ward.Add(Data.Items.Keys.ElementAt(i)); foreach (var e in Data.Elixirs) c.Elix[e.Id] = 3; return c;
    }
    private static Character Weak(string cls, string arm) { var c = new Character { Cls = cls, Level = 12, Stance = arm, MstV = 1 }; var it = Data.Items.Values.Where(i => i.Slot == Slot.Weapon && i.Lv <= 2).OrderBy(i => i.Lv).First(); c.Eq["Weapon"] = new BagItem { Uid = "w", Id = it.Id, Wear = Data.DurMax }; return c; }

    // ---------- 6a: poder nivelado ----------
    [Fact] public void Os_atributos_de_partida_saem_de_um_lugar_so_e_dependem_so_da_classe()
    {
        foreach (var cls in Classes)
        {
            var arm = Data.ArmId(new Character { Cls = cls }); Character lo = Weak(cls, arm), hi = Maxed(cls, arm);
            Assert.True(hi.MaxHp > lo.MaxHp * 5 && hi.Atk > lo.Atk * 5 && hi.Armor > lo.Armor * 3, $"{cls}: fora da partida os extremos têm de ser extremos");
            lo.Pristine = hi.Pristine = true; var fit = Data.Leveled(lo); Assert.Equal(fit, Data.Leveled(hi)); Assert.Equal(Data.PvpLv, fit.Lv);
            foreach (var c in new[] { lo, hi }) { Assert.Equal(fit.Hp, c.MaxHp); Assert.Equal(fit.Atk, c.Atk); Assert.Equal(fit.Armor, c.Armor); Assert.Equal(0, c.SetB("hp")); Assert.False(hi.Eq.Values.Where(b => Data.Items[b.Id].Perk is not null).Any(b => c.Has(Data.Items[b.Id].Perk!))); }
            // o padrão é o herói de nível PvpLv sem peça nenhuma
            var bare = new Character { Cls = cls, Level = Data.PvpLv, MstV = 1 }; Assert.Equal(bare.MaxHp, fit.Hp); Assert.Equal(bare.Atk, fit.Atk, 9); Assert.Equal(bare.Armor, fit.Armor, 9);
            Assert.False(hi.ToJson().Contains("Pristine")); // não vai para o banco
        }
    }
    /// <summary>A mesma luta, com a mesma semente e os mesmos comandos, uma vez com o herói fraco e outra com o herói no teto: tudo o que o servidor conta tem de sair igual.</summary>
    private static string Script(string cls, string arm, bool strong, string foeCls, Action<Character>? build = null)
    {
        var z = new Zone(11) { Day = 100 }; z.Mobs.Clear(); var c = strong ? Maxed(cls, arm) : Weak(cls, arm); build?.Invoke(c); var a = Add(z, 1, cls, c: c); var b = Add(z, 2, foeCls, 20); if (strong) foreach (var e in Data.Elixirs) Act(z, a, "elixir", e.Id);
        Duel(z, a, b); Go(z, a); var log = new List<string> { $"hp {a.C.MaxHp} {b.C.MaxHp} atk {a.C.Atk:F4} def {a.C.Armor:F4}" }; Mob ba = z.Mobs.First(m => m.Body == a), bb = z.Mobs.First(m => m.Body == b);
        var kit = Data.Skills.Values.Where(s => s.Cls == cls && !Data.Supreme.Contains(s.Id) && !Data.Retired.Contains(s.Id)).Select(s => s.Id).OrderBy(s => s, StringComparer.Ordinal).ToArray(); var foeKit = Data.Skills.Values.Where(s => s.Cls == foeCls && s.Mult > 0 && !Data.Supreme.Contains(s.Id) && !Data.Retired.Contains(s.Id)).Select(s => s.Id).OrderBy(s => s, StringComparer.Ordinal).ToArray();
        for (int i = 0; i < 60 && !a.Dead && !b.Dead && MatchOf(z, a) is { State: 1 }; i++)
        {
            a.X = a.LX = b.X + 2; a.Z = a.LZ = b.Z; a.InvulnT = b.InvulnT = 0; a.StunT = b.StunT = 0; a.Mp = b.Mp = 100; a.Hp = Math.Max(a.Hp, a.C.MaxHp * .5); b.Hp = Math.Max(b.Hp, b.C.MaxHp * .5); a.Ev.Clear(); b.Ev.Clear();
            var s = kit[i % kit.Length]; var was = a.Ready.GetValueOrDefault(s); a.Ready.Remove(s); z.Handle(a, new CastCmd(s, 0)); var cd = a.Ready.GetValueOrDefault(s) - z.Now; z.Handle(a, new HitCmd([bb.Id])); // o golpe dele…
            var f = foeKit[i % foeKit.Length]; b.Ready.Remove(f); z.Handle(b, new CastCmd(f, 0)); z.Handle(b, new HitCmd([ba.Id])); z.Tick(.1); // …e o que ele leva
            log.Add($"{i} {s} cd {cd:F4} mp {a.Mp:F2} deu {string.Join("+", Ev(b, "hurt").Select(e => e[1]))} levou {f} {string.Join("+", Ev(a, "hurt").Select(e => e[1]))} cura {string.Join("+", Ev(a, "heal").Select(e => e[1]))} vida {a.Hp:F2}/{b.Hp:F2} stun {b.StunT:F3} slow {b.SlowT:F3}");
        }
        Assert.True(log.Count > 30, "a luta acabou cedo demais para comparar"); return string.Join("\n", log);
    }
    [Theory, InlineData("warrior", "sword_1h", "mage"), InlineData("archer", "bow", "warrior"), InlineData("mage", "staff", "dark_mage"), InlineData("dark_mage", "grimoire_orb", "archer"), InlineData("warrior", "sword_shield", "warrior")]
    public void Nivel_12_com_item_fraco_e_nivel_100_com_tudo_no_teto_lutam_com_os_mesmos_numeros(string cls, string arm, string foe)
    {
        string[] lo = Script(cls, arm, false, foe).Split('\n'), hi = Script(cls, arm, true, foe).Split('\n');
        Assert.Equal(lo.Length, hi.Length); for (int i = 0; i < lo.Length; i++) Assert.True(lo[i] == hi[i], $"passo {i}:\n fraco {lo[i]}\n forte {hi[i]}");
        Assert.True(lo.Count(l => System.Text.RegularExpressions.Regex.IsMatch(l, @" deu \d")) > 10, "quase nenhum golpe dele acertou"); Assert.True(lo.Count(l => System.Text.RegularExpressions.Regex.IsMatch(l, @"levou \S+ \d")) > 10, "quase nenhum golpe acertou nele"); // houve dano dos dois lados: a comparação não é de listas vazias
        Assert.True(lo.Select(l => System.Text.RegularExpressions.Regex.Match(l, @"cd ([\d.,]+)").Groups[1].Value).Distinct().Count() > 3); // e recargas de verdade
    }
    [Fact] public void A_montagem_continua_valendo_tipo_de_arma_caminho_e_variacao()
    {
        // mesma classe e mesmas escolhas = igual (acima). Escolha diferente = número diferente:
        var basic = Script("warrior", "sword_1h", false, "mage"); Assert.NotEqual(basic, Script("warrior", "dual_sword", true, "mage")); // o tipo de arma (o nível 100 pode empunhar; a conta é outra)
        Assert.NotEqual(basic, Script("warrior", "sword_1h", false, "mage", c => c.Path["heavy_cleave"] = "b")); // caminho escolhido
        var pick = Script("warrior", "sword_1h", true, "mage", c => c.MstPick["sword_1h:15"] = "a"); Assert.NotEqual(basic, pick); // variação de maestria (Peso no Corte Pesado)
        Assert.True(pick.Contains("heavy_cleave cd " + (Data.Skills["heavy_cleave"].Cd * 1.2).ToString("F4"))); Assert.True(basic.Contains("heavy_cleave cd " + Data.Skills["heavy_cleave"].Cd.ToString("F4")));
        // e a variação que o herói fraco AINDA NÃO alcançou (maestria 1) não vale, mesmo que o cliente mande gravada
        Assert.Equal(basic, Script("warrior", "sword_1h", false, "mage", c => c.MstPick["sword_1h:15"] = "a"));
    }
    [Fact] public void Na_partida_todos_tem_o_kit_inteiro_o_caminho_de_partida_e_a_forma_mestre()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 12); var b = Add(z, 2, "warrior", 100, c: Maxed("warrior", "sword_1h")); b.C.Path["heavy_cleave"] = "b";
        Assert.Null(Zone.PathOf(a, "heavy_cleave")); Assert.Null(Zone.MasterOf(a, "heavy_cleave")); Assert.NotNull(Zone.MasterOf(b, "heavy_cleave")); // fora da partida: quem não escolheu não tem, quem usou muito tem
        z.Handle(a, new CastCmd("war_flame_blade", 0)); var locked = Data.OpenLv.Where(o => Data.Skills[o.Key].Cls == "warrior" && o.Value > 12 && !Data.Supreme.Contains(o.Key)).Select(o => o.Key).ToArray();
        Duel(z, a, b); Assert.Equal(Data.PvpLv, Convert.ToInt32(Pvp(a, "leveled").Single()[2])); Assert.Single(Pvp(b, "leveled")); Go(z, a);
        Assert.Equal(Zone.PvpPath, Zone.PathOf(a, "heavy_cleave")!.Key); Assert.NotNull(Zone.MasterOf(a, "heavy_cleave")); Assert.Equal("b", Zone.PathOf(b, "heavy_cleave")!.Key); // o que foi escolhido vale; o resto entra no caminho de partida
        foreach (var s in Data.Skills.Values.Where(s => s.Cls == "warrior" && !Data.Supreme.Contains(s.Id) && !Data.Retired.Contains(s.Id))) { a.Mp = 100; a.Ev.Clear(); z.Handle(a, new CastCmd(s.Id, 0)); Assert.True(a.Ready.ContainsKey(s.Id), s.Id); Assert.Empty(Ev(a, "no")); }
        foreach (var s in Data.Supreme.Where(s => Data.Skills[s].Cls == "warrior")) { a.Mp = 100; z.Handle(a, new CastCmd(s, 0)); Assert.False(a.Ready.ContainsKey(s)); z.Handle(b, new CastCmd(s, 0)); Assert.False(b.Ready.ContainsKey(s)); } // suprema: nem quem tem
        // a tela recebe o caminho que vale lá dentro e o aviso de poder nivelado
        var me = System.Text.Json.JsonSerializer.Serialize(z.Me(a)); Assert.Contains($"\"pvp\":{Data.PvpLv}", me); Assert.Contains("\"heavy_cleave\":\"a\"", me); Assert.Contains($"\"hpMax\":{Data.Leveled(a.C).Hp}", me);
        Act(z, a, "arena", "leave"); Assert.Equal(0, a.Inst); z.Tick(.05); Assert.Null(Zone.PathOf(a, "heavy_cleave")); Assert.Contains("\"pvp\":0", System.Text.Json.JsonSerializer.Serialize(z.Me(a))); Assert.Empty(a.C.Path); // saiu: nada ficou gravado
        Assert.True(locked.Length >= 0);
    }
    [Fact] public void Dois_extremos_na_mesma_arena_tem_a_mesma_vida_e_ao_sair_cada_um_volta_ao_que_era()
    {
        var z = new Zone(5); var a = Add(z, 1, "dark_mage", c: Weak("dark_mage", "grimoire_orb")); var b = Add(z, 2, "dark_mage", c: Maxed("dark_mage", "grimoire_orb")); double ha = a.C.MaxHp, hb = b.C.MaxHp, ka = a.C.Atk, kb = b.C.Atk; Assert.True(hb > ha * 5);
        Duel(z, a, b); Assert.Equal(a.C.MaxHp, b.C.MaxHp); Assert.Equal(a.C.Atk, b.C.Atk); Assert.Equal(a.C.Armor, b.C.Armor); Assert.Equal(a.Hp, b.Hp); Go(z, a); Assert.Equal(a.C.MaxHp, a.Hp); Assert.Equal(b.C.MaxHp, b.Hp);
        Assert.Equal(Data.PvpLv, z.Mobs.First(m => m.Body == a).Lv); Assert.Equal(Data.PvpLv, z.Mobs.First(m => m.Body == b).Lv); // o "nível" do rival na tela também é o de partida
        // a mesma técnica de um no outro tira a mesma fatia (o sorteio do golpe varia ±8% e o crítico ×1,8: compara-se a média de muitos)
        double Avg(Player p, Player t) { var body = z.Mobs.First(m => m.Body == t); double sum = 0; int n = 0; for (int i = 0; i < 400; i++) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; t.InvulnT = 0; t.Hp = t.C.MaxHp; p.Hp = p.C.MaxHp; p.X = p.LX = t.X + 3; p.Z = p.LZ = t.Z; t.Ev.Clear(); foreach (var o in z.Mobs) if (o.Body is not null) o.Fx.Clear(); /* sem a maldição que a própria Lança deixa */ z.Handle(p, new CastCmd("shadow_lance", 0)); z.Handle(p, new HitCmd([body.Id])); foreach (var e in Ev(t, "hurt")) { sum += Convert.ToDouble(e[1]); n++; } if (MatchOf(z, p) is { State: 1 } m) m.T = 100; } return sum / n; }
        double da = Avg(a, b), db = Avg(b, a); Assert.True(Math.Abs(da - db) / da < .04, $"fraco {da:F1} × forte {db:F1}");
        Act(z, a, "arena", "leave"); z.Tick(.05); for (int i = 0; i < 200 && b.Inst != 0; i++) z.Tick(.05); Assert.Equal(0, b.Inst); z.Tick(.05);
        Assert.Equal(ha, a.C.MaxHp); Assert.Equal(hb, b.C.MaxHp); Assert.Equal(ka, a.C.Atk, 9); Assert.Equal(kb, b.C.Atk, 9); Assert.Equal(hb, b.Hp); Assert.True(a.Hp <= ha);
    }
    [Fact] public void No_Vale_o_poder_tambem_e_nivelado_inclusive_o_dos_mercenarios()
    {
        var z = new Zone(5); var p = Add(z, 1, "mage", c: Maxed("mage", "staff")); var mt = z.StartVale([p], []); Assert.Single(Pvp(p, "leveled")); z.Tick(.05);
        foreach (var o in mt.Teams[0].Concat(mt.Teams[1])) { Assert.True(o.C.Pristine); Assert.Equal(Data.Leveled(o.C).Hp, o.C.MaxHp); Assert.Equal(Data.Leveled(o.C).Atk, o.C.Atk); }
        var merc = mt.Teams[0].Concat(mt.Teams[1]).First(o => o.Brain is not null && o.C.Cls == "mage"); Assert.Equal(p.C.MaxHp, merc.C.MaxHp);
        Assert.False(mt.Ranked); var elo = p.C.Elo; Act(z, p, "vale", "leave"); Assert.Equal(elo, p.C.Elo); Assert.Equal(0, p.C.ArenaL); // o Vale não pontua: há robô no meio
    }
    [Fact] public void Trocar_equipamento_arma_ou_caminho_no_meio_da_partida_nao_passa()
    {
        var z = new Zone(5); var a = Add(z, 1, "warrior", 40); var b = Add(z, 2, "warrior", 40); var sword = Data.Items.Values.Where(i => i.Slot == Slot.Weapon && i.Lv <= 40).OrderByDescending(i => i.Atk).First();
        a.C.Bag.Add(new BagItem { Uid = "forte", Id = sword.Id, Plus = 9 }); a.C.Uses["heavy_cleave"] = 500;
        Duel(z, a, b); Go(z, a); var hp = a.C.MaxHp; a.Ev.Clear(); a.C.Gold = 9999;
        z.Handle(a, new EquipCmd("forte")); Assert.Empty(a.C.Eq); Assert.Single(a.C.Bag); Assert.True(Heard(a, "no meio da partida")); // a peça fica na mochila
        z.Handle(a, new StanceCmd("dual_sword")); Assert.Equal("sword_1h", Data.ArmId(a.C)); // o tipo de arma é o que entrou
        Act(z, a, "path", "heavy_cleave", "b"); Assert.Empty(a.C.Path); Assert.Equal(9999, a.C.Gold);
        Act(z, a, "talent", "add", "carne"); Act(z, a, "elixir", "elx_forca"); Act(z, a, "kit", "use", "0"); Assert.Equal(hp, a.C.MaxHp);
        // e trocar ANTES de entrar não muda os números da partida: só o tipo de arma muda a conta
        Act(z, a, "arena", "leave"); for (int i = 0; i < 200 && b.Inst != 0; i++) z.Tick(.05); z.Handle(a, new EquipCmd("forte")); Assert.Single(a.C.Eq); var strong = a.C.Atk; z.Day++; Duel(z, a, b); Assert.True(a.C.Atk < strong); Assert.Equal(b.C.Atk, a.C.Atk); Assert.Equal(b.C.MaxHp, a.C.MaxHp);
    }

    // ---------- 6b: temporada ----------
    [Fact] public void A_temporada_tem_28_dias_pelo_relogio()
    {
        Assert.Equal(1, Data.SeasonOf(Data.SeasonEpoch)); Assert.Equal(1, Data.SeasonOf(Data.SeasonEpoch + 27)); Assert.Equal(2, Data.SeasonOf(Data.SeasonEpoch + 28)); Assert.Equal(0, Data.SeasonOf(Data.SeasonEpoch - 1)); Assert.Equal(14, Data.SeasonOf(Data.SeasonEpoch + 28 * 13 + 5));
        Assert.Equal(28, Data.SeasonLeft(Data.SeasonEpoch)); Assert.Equal(1, Data.SeasonLeft(Data.SeasonEpoch + 27)); Assert.Equal(28, Data.SeasonLeft(Data.SeasonEpoch + 28)); Assert.Equal(1, Data.SeasonLeft(Data.SeasonEpoch - 1));
        Assert.Equal((int)(new DateTime(2027, 1, 1) - DateTime.UnixEpoch).TotalDays, Data.SeasonEpoch); Assert.True(Data.SeasonOf(40000) < Data.SeasonOld); // o número novo nunca se confunde com o carimbo antigo (ano e mês)
        // ligas em ordem, começando do zero, com título só de Bronze para cima; quem começa (1000) é Bronze
        Assert.Equal(0, Data.Divisions[0].From); for (int i = 1; i < Data.Divisions.Length; i++) Assert.True(Data.Divisions[i].From > Data.Divisions[i - 1].From);
        Assert.Equal("bronze", Data.DivisionOf(Data.EloStart).Id); Assert.Equal("pedra", Data.DivisionOf(Data.EloFloor).Id); Assert.Equal("lenda", Data.DivisionOf(5000).Id); Assert.Equal("ouro", Data.DivisionOf(1160).Id); Assert.Equal("prata", Data.DivisionOf(1159).Id);
        foreach (var d in Data.Divisions.Skip(1)) Assert.Contains(Data.Titles, t => t.Id == "liga_" + d.Id && t.Name == d.Title); Assert.False(Data.Titles.Any(t => t.Id == "liga_pedra"));
        Assert.Equal(1000 + 300 / 3, Data.EloDrop(1300)); Assert.Equal(1000 - 600 / 3, Data.EloDrop(400)); Assert.Equal(1000, Data.EloDrop(1000)); // queda suave: guarda um terço da distância
        Assert.Equal(16, Data.EloGain(1000, 1000)); Assert.True(Data.EloGain(1000, 1400) > 28 && Data.EloGain(1400, 1000) < 4 && Data.EloGain(3000, 100) == 1);
    }
    [Fact] public void Na_virada_o_heroi_ganha_o_titulo_da_liga_cai_suave_e_so_uma_vez()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 3, Season = 1 }; var a = Add(z, 1); var b = Add(z, 2); var c = Add(z, 3);
        a.C.Elo = 1300; a.C.ArenaW = 4; a.C.ArenaL = 1; b.C.Elo = 1300; b.C.ArenaW = 4; c.C.Elo = 700; c.C.ArenaW = Data.PodiumWins; /* v172: o pódio pede 3 vitórias */ c.C.ArenaL = 9; foreach (var p in new[] { a, b, c }) { z.Leave(p.Id); z.Join(p); } // b lutou pouco (4): fica sem título
        long ga = a.C.Gold; z.Day += 28; z.Season = Data.SeasonOf(z.Day); Assert.Equal(2, z.Season); z.Tick(.05); Assert.Equal(1300, a.C.Elo); // ninguém agenda nada: sem alguém olhar, nada vira
        foreach (var p in new[] { a, b, c }) { p.Ev.Clear(); Act(z, p, "arena", "top"); }
        Assert.Equal(1100, a.C.Elo); Assert.Equal(0, a.C.ArenaW + a.C.ArenaL); Assert.Equal(1, a.C.Deeds["liga_aco"]); Assert.True(Heard(a, "Aço Negro")); Assert.Equal(ga, a.C.Gold); // o prêmio é só o título
        Assert.Equal(1100, b.C.Elo); Assert.False(b.C.Deeds.Keys.Any(k => k.StartsWith("liga_"))); Assert.Equal(900, c.C.Elo); Assert.False(c.C.Deeds.Keys.Any(k => k.StartsWith("liga_"))); // Pedra não dá título
        Assert.Contains(Data.Titles.Where(t => t.Has(a.C)), t => t.Id == "liga_aco"); Act(z, a, "title", "liga_aco"); Assert.Equal("Gladiador de Aço Negro", Zone.TitleOf(a.C)); Act(z, b, "title", "liga_aco"); Assert.Equal("", Zone.TitleOf(b.C));
        Act(z, a, "arena", "top"); z.Leave(a.Id); z.Join(a); Assert.Equal(1100, a.C.Elo); Assert.Equal(1, a.C.Deeds["liga_aco"]); // de novo na mesma temporada: nada
        // o pódio também fechou, sem ouro, nem para quem está fora
        Assert.Equal(2, z.Docs.Podium.Count); Assert.Equal(a.Account, z.Docs.Podium[0].Acc); Assert.Equal(1, a.C.Deeds["campeao"]); Assert.Equal(1, c.C.Deeds["podio"]); Assert.False(z.Docs.Podium.Any(r => r.Acc == b.Account)); Assert.Equal(ga, a.C.Gold); Assert.Equal(0, c.C.Gold);
        // sumiu por três temporadas: uma queda só, e o título é o da liga em que parou (sem lutar na temporada nova não há título novo)
        z.Day += 28 * 3; z.Season = Data.SeasonOf(z.Day); a.C.Elo = 1500; a.C.ArenaW = 9; Act(z, a, "arena", "top"); Assert.Equal(1000 + 500 / 3, a.C.Elo); Assert.Equal(1, a.C.Deeds["liga_lenda"]);
        z.Day += 28; z.Season = Data.SeasonOf(z.Day); Act(z, a, "arena", "top"); Assert.Equal(1, a.C.Deeds["liga_lenda"]); Assert.False(a.C.Deeds.ContainsKey("liga_ouro"));
    }
    [Fact] public void Quem_ja_jogava_no_calendario_antigo_entra_sem_perder_nada()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 1, Season = 202701 }; var a = Add(z, 1); var b = Add(z, 2); a.C.Elo = 1250; a.C.ArenaW = 7; a.C.ArenaL = 2; a.C.Season = 202701; b.C.Elo = 1100; b.C.ArenaW = 6; b.C.Season = 202612;
        z.Leave(a.Id); z.Join(a); Assert.Equal(202701, z.Docs.ArenaSeason); Assert.Contains(z.Docs.Ranks, r => r.Acc == 1 && r.Season == 202701 && r.Elo == 1250);
        var json = a.C.ToJson(); z.Leave(a.Id); z.Leave(b.Id); z.Season = Data.SeasonOf(z.Day); var a2 = Add(z, 1, c: Character.FromJson(json, "warrior")); // o servidor novo sobe: temporada 1
        Assert.Equal(1250, a2.C.Elo); Assert.Equal(7, a2.C.ArenaW); Assert.Equal(1, a2.C.Season); Assert.Equal(1, z.Docs.ArenaSeason); Assert.Empty(z.Docs.Podium); Assert.False(a2.C.Deeds.Keys.Any(k => k.StartsWith("liga_") || k == "campeao"));
        Assert.Contains(z.Docs.Ranks, r => r.Acc == 1 && r.Season == 1 && r.Elo == 1250 && r.W == 7); // o placar em curso continua
        var b2 = Add(z, 2, c: b.C); Assert.Equal(1100, b2.C.Elo); Assert.Equal(1, b2.C.Season); // carimbo ainda mais velho: também sem queda na troca de calendário
        // personagem gravado antes da v171 (sem os campos novos) carrega
        var old = Character.FromJson("{\"Level\":40,\"Elo\":1180,\"ArenaW\":3,\"Season\":202701}", "mage"); Assert.Empty(old.ArenaFoes); Assert.Equal(0, old.ArenaFoeDay); Assert.Equal(1180, old.Elo);
    }
    [Fact] public void O_placar_mostra_o_topo_a_minha_posicao_e_cabe_num_limite()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 10, Season = 1 }; var me = Add(z, 1, "mage"); me.C.Elo = 1010; me.C.ArenaW = 1; me.C.Season = 1;
        for (int i = 0; i < 40; i++) z.Docs.Ranks.Add(new RankRow { Acc = 100 + i, Name = "R" + i, Cls = "warrior", Elo = 1500 - i * 5, W = 3, L = 1, Season = 1 });
        z.Docs.Ranks.Add(new RankRow { Acc = 900, Name = "Velho", Cls = "archer", Elo = 3000, W = 50, Season = 0 }); z.Docs.Ranks.Add(new RankRow { Acc = 901, Name = "Parado", Cls = "archer", Elo = 2000, Season = 1 }); // de outra temporada, ou sem lutar: fora
        z.Leave(me.Id); z.Join(me); me.Ev.Clear(); Act(z, me, "arena", "top"); var e = Pvp(me, "top").Single(); var rows = (object[][])e[2]; var mine = (object[])e[3]; var season = (object[])e[4];
        Assert.Equal(Zone.SeasonTop, rows.Length); Assert.Equal("R0", rows[0][0]); Assert.Equal(1500, rows[0][2]); Assert.Equal("lenda", rows[0][5]); Assert.False(rows.Any(r => (string)r[0] is "Velho" or "Parado"));
        Assert.Equal(41, mine[0]); Assert.Equal(1010, mine[1]); Assert.Equal("bronze", mine[4]); Assert.Equal(41, mine[5]); Assert.Equal(1, season[0]); Assert.Equal(18, season[1]);
        // o placar é de Docs (memória) e o tamanho tem teto; quem lutou nesta temporada não é o primeiro a sair
        for (int i = 0; i < 400; i++) { var p = Add(z, 2000 + i, "archer", 90); z.Leave(p.Id); } Assert.True(z.Docs.Ranks.Count <= 200); Assert.Contains(z.Docs.Ranks, r => r.Acc == 1 && r.Cls == "mage"); Assert.True(z.Docs.Ranks.Count(r => r.Acc is >= 100 and < 140) == 40);
        var back = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal(z.Docs.Ranks.Count, back.Ranks.Count);
    }

    // ---------- pontos que não se fabricam ----------
    [Fact] public void Vencer_vale_pontos_e_perder_tira_os_mesmos()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1); var b = Add(z, 2, "mage"); b.C.Elo = 1400; b.C.Season = 1; var gain = Data.EloGain(1000, 1400);
        Play(z, a, b); Assert.Equal(1000 + gain, a.C.Elo); Assert.Equal(1400 - gain, b.C.Elo); Assert.Equal(1, a.C.ArenaW); Assert.Equal(1, b.C.ArenaL); Assert.Equal(0, a.C.ArenaL + b.C.ArenaW); Assert.Equal(1, a.C.Deeds["arena"]);
        Assert.Equal(1, a.C.ArenaFoes[b.Account]); Assert.Equal(1, b.C.ArenaFoes[a.Account]); Assert.Contains(z.Docs.Ranks, r => r.Acc == 1 && r.Elo == a.C.Elo && r.W == 1 && r.Season == 1);
        // o piso: ninguém desce de EloFloor, e o vencedor não ganha o que o outro não tinha para perder… ganha o que a conta manda
        var c = Add(z, 3); c.C.Elo = Data.EloFloor + 3; c.C.Season = 1; var d = Add(z, 4); d.C.Elo = Data.EloFloor + 10; d.C.Season = 1; Play(z, d, c); Assert.Equal(Data.EloFloor, c.C.Elo); Assert.Equal(Data.EloFloor + 10 + 16, d.C.Elo); Assert.Equal(1, c.C.ArenaL);
    }
    [Fact] public void Robo_e_mesma_conta_nao_dao_ranking()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1); long gold = a.C.Gold; int xp = a.C.Xp;
        // robô na arena (não há caminho pelo jogo; a regra tem de valer mesmo assim)
        var bot = new Player(-7, -7, "Mercenário", new Character { Cls = "mage", Level = 30 }) { Brain = new Brain() }; z.Players[bot.Id] = bot;
        typeof(Zone).GetMethod("StartMatch", Priv)!.Invoke(z, [new List<Player> { a }, new List<Player> { bot }]); var m = MatchOf(z, a)!; Assert.False(m.Ranked); Assert.Equal(-1.0, Convert.ToDouble(Pvp(a, "leveled").Single()[3]));
        for (int i = 0; i < 4000 && a.Inst != 0; i++) { if (m.State == 1) Fell(bot); z.Tick(.05); }
        Assert.Equal(1000, a.C.Elo); Assert.Equal(0, a.C.ArenaW); Assert.Equal(gold, a.C.Gold); Assert.Equal(xp, a.C.Xp); Assert.False(a.C.Deeds.ContainsKey("arena")); Assert.True(Heard(a, "amistosa")); Assert.Empty(z.Docs.Bal); Assert.Empty(a.C.ArenaFoes);
        // dois personagens da MESMA conta, um contra o outro
        var b = Add(z, 2, "mage", acc: 1); a.Ev.Clear(); Play(z, a, b); Assert.Equal(1000, a.C.Elo); Assert.Equal(1000, b.C.Elo); Assert.Equal(0, a.C.ArenaW + b.C.ArenaL); Assert.Equal(gold, a.C.Gold); Assert.True(Heard(a, "amistosa")); Assert.Empty(z.Docs.Bal);
        // no 2 contra 2, basta uma conta repetida dos dois lados
        var c = Add(z, 3); var d = Add(z, 4, acc: 3); var e = Add(z, 5);
        typeof(Zone).GetMethod("StartMatch", Priv)!.Invoke(z, [new List<Player> { a, c }, new List<Player> { d, e }]); Assert.False(MatchOf(z, a)!.Ranked);
    }
    [Fact] public void Contra_a_mesma_conta_cada_luta_do_dia_vale_menos_ate_nao_valer_nada()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1); var b = Add(z, 2, "mage"); var got = new List<int>(); var lost = new List<int>();
        for (int i = 0; i < Data.PvpRepeat.Length + 2; i++)
        {
            a.C.Elo = 1000; b.C.Elo = 1000; a.Ev.Clear(); Play(z, a, b); got.Add(a.C.Elo - 1000); lost.Add(1000 - b.C.Elo);
            if (i < Data.PvpRepeat.Length) Assert.Equal((int)Math.Round(16 * Data.PvpRepeat[i]), got[i]); else { Assert.Equal(0, got[i]); Assert.True(Heard(a, "não vale pontos")); }
        }
        Assert.Equal("16,16,16,8,8,0,0", string.Join(",", got)); Assert.Equal(string.Join(",", got), string.Join(",", lost)); // o que um ganha é o que o outro perde: perder de propósito não cria ponto
        Assert.Equal(Data.PvpRepeat.Length, a.C.ArenaW); Assert.Equal(Data.PvpRepeat.Length, b.C.ArenaL); Assert.Equal(Data.PvpRepeat.Length, a.C.Deeds["arena"]); // as que não valeram não contam vitória, derrota nem façanha
        Assert.Equal(Data.PvpRepeat.Length, a.C.ArenaPaid); Assert.Equal(Data.PvpRepeat.Length, (int)z.Docs.Bal[Data.BalKey("warrior", "mage")][0]); // nem prêmio nem estatística
        // outra conta no mesmo dia vale cheio; outro PERSONAGEM da mesma conta do rival, não
        var c = Add(z, 3, "archer"); a.C.Elo = 1000; Play(z, a, c); Assert.Equal(1016, a.C.Elo);
        z.Leave(b.Id); var alt = Add(z, 9, "archer", acc: 2); a.C.Elo = 1000; Play(z, a, alt); Assert.Equal(1000, a.C.Elo); Assert.Equal(1000, alt.C.Elo);
        // vira o dia: a conta recomeça
        z.Day++; a.C.Elo = 1000; alt.C.Elo = 1000; Play(z, a, alt); Assert.Equal(1016, a.C.Elo); Assert.Equal(1, a.C.ArenaFoes[2]); Assert.Single(a.C.ArenaFoes);
        // a lista de contas lembradas tem teto, e recarregar o personagem não a zera
        for (int i = 0; i < 60; i++) a.C.ArenaFoes[500 + i] = 1; var re = Character.FromJson(a.C.ToJson(), "warrior"); Assert.Equal(Data.PvpFoesMax, re.ArenaFoes.Count); Assert.Equal(z.Day, re.ArenaFoeDay);
    }
    [Fact] public void Abandonar_e_derrota_inteira_e_nao_ha_como_sair_sem_perder()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1); var b = Add(z, 2, "mage"); a.C.Elo = 1400; a.C.Season = 1; var gain = Data.EloGain(1000, 1400);
        // o favorito percebe que vai perder e sai: perde o que perderia (29), não os 16 fixos de antes
        Duel(z, a, b); Go(z, a); a.Hp = 1; Act(z, a, "arena", "leave"); Assert.Equal(0, a.Inst); Assert.Equal(1400 - gain, a.C.Elo); Assert.Equal(1, a.C.ArenaL); Assert.Equal(1000 + gain, b.C.Elo); Assert.Equal(1, b.C.ArenaW);
        for (int i = 0; i < 200 && b.Inst != 0; i++) z.Tick(.05); Assert.Equal(1400 - gain, a.C.Elo); Assert.Equal(1, a.C.ArenaL); // e a partida fechando depois não cobra de novo
        // cair a conexão (ou fechar o jogo) no meio é a mesma coisa
        var c = Add(z, 3); var d = Add(z, 4, "mage"); Duel(z, c, d); Go(z, c); z.Leave(c.Id); Assert.Equal(1000 - 16, c.C.Elo); Assert.Equal(1, c.C.ArenaL); Assert.Equal(1016, d.C.Elo);
        // sair ANTES do "lutem" também; e outros comandos de saída não tiram ninguém da partida
        var e = Add(z, 5); var f = Add(z, 6, "mage"); Duel(z, e, f); var inst = e.Inst; Act(z, e, "crypt", "leave"); Act(z, e, "vale", "leave"); z.Handle(e, new RespawnCmd()); Assert.Equal(inst, e.Inst); Act(z, e, "arena", "leave"); Assert.Equal(984, e.C.Elo);
        // perdeu a partida e saiu na tela de fim: a derrota já estava lançada, uma vez só
        var g = Add(z, 7); var h = Add(z, 8, "mage"); Duel(z, g, h); for (int i = 0; i < 4000 && MatchOf(z, g) is { Paid: false } m; i++) { if (m.State == 1) Fell(g); z.Tick(.05); } Assert.Equal(984, g.C.Elo); Act(z, g, "arena", "leave"); Assert.Equal(984, g.C.Elo); Assert.Equal(1, g.C.ArenaL);
    }
    [Fact] public void O_cliente_nao_forja_resultado_nem_pontos()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1); var b = Add(z, 2, "mage"); string snap() => $"{a.C.Elo} {a.C.ArenaW} {a.C.ArenaL} {a.C.Gold} {b.C.Elo} {b.C.ArenaL} {z.Docs.Bal.Count} {string.Join(",", a.C.Deeds.Keys)}"; var was = snap();
        // fora de partida e dentro dela: nenhum destes pedidos existe, e os que existem não aceitam número do cliente
        foreach (var round in new[] { 0, 1 })
        {
            foreach (var what in new[] { "win", "end", "won", "pay", "rate", "result", "forfeit", "rank", "elo", "season", "turn", "bal", "top", "leveled" }) foreach (var arg in new[] { "", "1", "9999", b.Id.ToString(), "-1", "abc" }) Act(z, a, "arena", what, arg, "5000", "1");
            foreach (var what in new[] { "pvp", "elo", "season", "rank", "ranked", "balance" }) Act(z, a, what, "win", "5000", b.Id.ToString());
            z.Handle(a, new HitCmd([.. z.Mobs.Where(m => m.Body is not null).Select(m => m.Id), 999999, -1])); // acertar sem ter lançado nada (inclusive o próprio corpo)
            Assert.Equal(was, snap()); Assert.Equal(b.C.MaxHp, b.Hp); if (round == 0) { Duel(z, a, b); Go(z, a); }
        }
        var m = MatchOf(z, a)!; Assert.Equal(0, m.Wins[0] + m.Wins[1]); Assert.True(m.Ranked);
        // convite: aceitar desafio que ninguém fez, ou desafiar a si mesmo, não abre partida
        var c = Add(z, 3); var d = Add(z, 4); Act(z, c, "arena", "accept", d.Id.ToString()); Act(z, c, "arena", "ask", c.Id.ToString()); Act(z, c, "arena", "accept", c.Id.ToString()); Assert.Equal(0, c.Inst); Assert.Equal(0, d.Inst);
        // quem já está numa partida não entra em outra para dobrar o resultado
        Act(z, c, "arena", "ask", a.Id.ToString()); Act(z, a, "arena", "accept", c.Id.ToString()); Assert.Equal(0, c.Inst); Assert.Same(m, MatchOf(z, a));
    }

    // ---------- 6c: balanço medido ----------
    [Fact] public void O_balanco_guarda_so_contadores_por_par_de_classes_e_por_tipo_de_arma()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var w = Add(z, 1, "warrior"); var g = Add(z, 2, "mage"); w.C.Stance = "dual_sword";
        Duel(z, w, g); Go(z, w); var bg = z.Mobs.First(m => m.Body == g); w.X = w.LX = g.X + 2; w.Z = w.LZ = g.Z; g.InvulnT = 0; w.Mp = 100; z.Handle(w, new CastCmd("heroic_charge", 0)); z.Handle(w, new HitCmd([bg.Id])); Assert.True(g.StunT > 0 && g.Hp < g.C.MaxHp);
        var mt = MatchOf(z, w)!; Assert.True(mt.Dmg[0] > 0 && mt.Dmg[1] == 0 && mt.Cc[0] > 0); for (int i = 0; i < 4000 && w.Inst != 0; i++) { if (mt.State == 1) Fell(g); z.Tick(.05); }
        var key = Data.BalKey("warrior", "mage"); Assert.Equal("mage>warrior", key); Assert.Equal(key, Data.BalKey("mage", "warrior")); var r = z.Docs.Bal[key]; Assert.Equal(7, r.Length);
        Assert.Equal(1, r[0]); Assert.Equal(0, r[1]); Assert.True(r[2] > 0); Assert.Equal(0, r[3]); Assert.True(r[4] > 0); Assert.Equal(0, r[5]); Assert.True(r[6] > 0); // a 1ª da chave é o Mago, que perdeu; dano e controle foram do Guerreiro
        Assert.Equal("1,1", string.Join(",", z.Docs.BalArms["dual_sword"])); Assert.Equal("1,0", string.Join(",", z.Docs.BalArms["staff"]));
        // muitas partidas depois, o tamanho é o mesmo: só contadores
        z.Day++; Play(z, g, w); z.Day++; Play(z, w, g); Assert.Single(z.Docs.Bal); Assert.Equal(3, z.Docs.Bal[key][0]); Assert.Equal(1, z.Docs.Bal[key][1]); Assert.Equal(2, z.Docs.BalArms.Count);
        for (int day = 0; day < 6; day++) foreach (var ca in Classes) foreach (var cb in Classes) { z.Day++; var p = Add(z, 100, ca); var q = Add(z, 101, cb); p.C.Stance = Data.Arms.First(x => x.Value.Cls == ca && x.Key != Data.ArmId(new Character { Cls = ca })).Key; Play(z, day % 2 == 0 ? p : q, q == p ? p : day % 2 == 0 ? q : p); z.Leave(p.Id); z.Leave(q.Id); }
        Assert.Equal(10, z.Docs.Bal.Count); Assert.True(z.Docs.BalArms.Count <= Data.Arms.Count); Assert.True(z.Docs.ToJson().Length < 400_000);
        // 2 contra 2 não entra (a conta é por par de classes)
        var n = z.Docs.Bal.Values.Sum(v => v[0]); var t = Enumerable.Range(0, 4).Select(i => Add(z, 200 + i)).ToArray(); typeof(Zone).GetMethod("StartMatch", Priv)!.Invoke(z, [new List<Player> { t[0], t[1] }, new List<Player> { t[2], t[3] }]);
        var m2 = MatchOf(z, t[0])!; Assert.True(m2.Ranked); Assert.Null(m2.Sides); for (int i = 0; i < 4000 && t[0].Inst != 0; i++) { if (m2.State == 1) { Fell(t[2]); Fell(t[3]); } z.Tick(.05); } Assert.Equal(1, t[0].C.ArenaW); Assert.Equal(n, z.Docs.Bal.Values.Sum(v => v[0]));
        // sobrevive a gravar e ler; e a temporada nova começa do zero
        var back = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal(string.Join(",", z.Docs.Bal[key]), string.Join(",", back.Bal[key])); Assert.Equal(string.Join(",", z.Docs.BalArms["staff"]), string.Join(",", back.BalArms["staff"])); Assert.Equal(1, back.BalSeason);
        z.Day += 28; z.Season = Data.SeasonOf(z.Day); Act(z, w, "arena", "bal"); Assert.Empty(z.Docs.Bal); Assert.Empty(z.Docs.BalArms); Assert.Equal(z.Season, z.Docs.BalSeason);
    }
    [Fact] public void O_painel_de_balanco_so_mostra_taxa_com_amostra_minima()
    {
        var z = new Zone(5) { Day = Data.SeasonEpoch + 2, Season = 1 }; var a = Add(z, 1, "dark_mage"); z.Docs.BalSeason = 1;
        z.Docs.Bal["mage>warrior"] = [Data.BalMin, 15, Data.BalMin * 40, Data.BalMin * 1.5, Data.BalMin * 1.1, Data.BalMin * 2.0, Data.BalMin * 0.6]; z.Docs.Bal["archer>dark_mage"] = [Data.BalMin - 1, 19, 500, 9, 9, 9, 9]; z.Docs.Bal["mage>mage"] = [50, 50, 2000, 50, 50, 5, 5];
        z.Docs.BalArms["staff"] = [Data.BalMin, 15]; z.Docs.BalArms["katana"] = [3, 3];
        Act(z, a, "arena", "bal"); var e = Pvp(a, "bal").Single(); var cls = ((object[][])e[2]).ToDictionary(r => (string)r[0]); var pairs = ((object[][])e[3]).ToDictionary(r => $"{r[0]}>{r[1]}"); var arms = ((object[][])e[4]).ToDictionary(r => (string)r[0]); var info = (object[])e[5];
        Assert.Equal(4, cls.Count); Assert.Equal(75.0, Convert.ToDouble(cls["mage"][2])); Assert.Equal(25.0, Convert.ToDouble(cls["warrior"][2])); Assert.Equal(-1, Convert.ToInt32(cls["archer"][2])); Assert.Equal(-1, Convert.ToInt32(cls["dark_mage"][2])); // o espelho (Mago × Mago) não entra na taxa da classe
        Assert.Equal((double)Data.BalMin, Convert.ToDouble(cls["mage"][1])); Assert.Equal(Data.BalMin - 1.0, Convert.ToDouble(cls["archer"][1]));
        var mw = pairs["mage>warrior"]; Assert.Equal(75.0, Convert.ToDouble(mw[3])); Assert.Equal(40.0, Convert.ToDouble(mw[4])); Assert.Equal(1.5, Convert.ToDouble(mw[5])); Assert.Equal(1.1, Convert.ToDouble(mw[6])); Assert.Equal(2.0, Convert.ToDouble(mw[7])); Assert.Equal(.6, Convert.ToDouble(mw[8]));
        var few = pairs["archer>dark_mage"]; for (int i = 3; i <= 8; i++) Assert.Equal(-1, Convert.ToInt32(few[i])); Assert.Equal(Data.BalMin - 1.0, Convert.ToDouble(few[2])); // poucos dados: só a contagem
        Assert.Equal(-1, Convert.ToInt32(pairs["mage>mage"][3])); Assert.Equal(40.0, Convert.ToDouble(pairs["mage>mage"][4])); // espelho: sem taxa de vitória, com duração
        Assert.Equal(75.0, Convert.ToDouble(arms["staff"][3])); Assert.Equal("mage", arms["staff"][1]); Assert.Equal(-1, Convert.ToInt32(arms["katana"][3])); Assert.Equal(Data.BalMin, info[0]); Assert.Equal(1, info[1]); Assert.Equal(Data.SeasonLeft(z.Day), info[2]);
    }
    [Fact] public void O_catalogo_leva_as_regras_de_pvp_para_a_tela()
    {
        var cat = System.Text.Json.JsonSerializer.Serialize(Zone.Catalog()); Assert.Contains($"\"pvp\":{{\"lv\":{Data.PvpLv},\"days\":{Data.SeasonDays},\"epoch\":{Data.SeasonEpoch},\"min\":{Data.SeasonMin},\"balMin\":{Data.BalMin}", cat); Assert.False(cat.Contains("seasonPrize"));
        foreach (var d in Data.Divisions) Assert.Contains($"[{d.From},", cat); Assert.Contains("\"liga_ouro\"", System.Text.Json.JsonSerializer.Serialize(Data.Titles.Select(t => t.Id)));
        // os ajustes de X1 são pequenos e só mexem em partida: nenhum passa de 20% para um lado
        foreach (var (c, k) in Data.DuelPath) { Assert.Equal(2, k.Length); Assert.True(k.All(v => v is >= .8 and <= 1.2), c); } foreach (var (arm, v) in Data.DuelArm) { Assert.True(Data.Arms.ContainsKey(arm)); Assert.True(v is >= .85 and <= 1.15, arm); }
        Assert.Equal(1, Data.DuelArmMul("knives")); Assert.Equal(1, Data.DuelPathMul("mage", null));
    }
}
