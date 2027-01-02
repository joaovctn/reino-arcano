using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v71: X1 pelas técnicas, conjuntos, montarias, conquistas, eventos do mapa e Abismo.
public class WorldV71Tests
{
    static (Zone, Player) New(int lv = 12, string cls = "warrior", int id = 1, Zone? z = null) { z ??= new Zone(5); var c = Character.FromJson(null, cls); c.Level = lv; c.Quest = 3; var p = new Player(id, id * 10, "H" + id, c); z.Join(p); p.InvulnT = 0; return (z, p); }
    static void Act(Zone z, Player p, params string[] a) => z.Handle(p, new ActCmd(a[0], a[1..]));
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Wear(Player p, params string[] ids) { foreach (var i in ids) p.C.Eq[Data.Items[i].Slot.ToString()] = new BagItem { Uid = i, Id = i }; }
    static void Kill(Zone z, Player p, Mob m) { m.Hp = 1; m.State = 0; for (int i = 0; i < 60 && m.Alive; i++) { p.X = m.X + 2; p.Z = m.Z; p.InvulnT = 9; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); z.Tick(.1); } Assert.True(!m.Alive); }
    static bool Got(Player p, string k, string a) => p.Ev.Any(e => (string)e[0] == k && e.Length > 1 && a.Equals(e[1]));

    [Fact]
    public void Duelo_abre_todas_as_tecnicas_e_a_lentidao_vale_em_jogador()
    {
        var (z, a) = New(1, "archer"); var (_, b) = New(1, "warrior", 2, z); a.C.Level = 1; a.C.Path["evasive_leap"] = "b"; /* v171: sem escolha, na partida valeria o caminho "a" (Gelo Negro, que prende em vez de só deixar lento) */ z.Handle(a, new CastCmd("arrow_rain", 0)); Assert.False(a.Ready.ContainsKey("arrow_rain")); // no mundo continua trancada
        Act(z, a, "arena", "ask", "2"); Act(z, b, "arena", "accept", "1"); Run(z, 4.5); a.X = b.X + 6; a.Z = b.Z; a.Ev.Clear(); z.Handle(a, new CastCmd("arrow_rain", 0)); Assert.True(a.Ready.ContainsKey("arrow_rain"));
        z.Handle(a, new CastCmd("evasive_leap", 0)); z.Handle(a, new HitCmd([z.Mobs.First(m => m.Body == b).Id])); Assert.True(b.SlowT is > 1 and <= 1.5); var was = b.SlowImm; Run(z, 2); Assert.True(b.SlowT <= 0 && z.Now < was);
    }
    [Fact]
    public void Nenhum_golpe_de_duelo_passa_do_teto()
    {
        foreach (var c in Data.Classes.Keys) foreach (var s in Data.Skills.Values.Where(s => s.Cls == c && s.Mult > 0)) Assert.True(s.Mult * .022 * Data.DuelMul(c, 20, s.Id) < .28, s.Id); // sem crítico, já cabe no teto
        Assert.Equal(1.0, Math.Round(Data.DuelAgainst("mage", "warrior") * Data.DuelAgainst("warrior", "mage"), 6)); foreach (var k in Data.DuelSkill.Keys) Assert.True(Data.Skills.ContainsKey(k), k);
    }
    [Fact]
    public void Conjunto_liga_por_peca_e_nao_vale_na_arena()
    {
        foreach (var s in Data.Sets) { Assert.True(s.Items.All(Data.Items.ContainsKey), s.Id); Assert.True(s.Tiers.All(t => t.N <= s.Items.Length), s.Id); Assert.Equal(s.Items.Length, s.Items.Select(i => Data.Items[i].Slot).Distinct().Count()); }
        var (_, p) = New(); var nu = p.C.MaxHp; Wear(p, "peitoral_ossos"); var um = p.C.MaxHp; Assert.Equal(nu + 95, um); Wear(p, "garras_cripta"); Assert.True(Math.Abs((nu + 125) * 1.06 - p.C.MaxHp) < 1); Assert.Equal(0.0, p.C.SetB("killheal")); Wear(p, "veu_cripta"); Assert.Equal(.05, p.C.SetB("killheal"));
    }
    [Fact]
    public void Montaria_se_compra_uma_vez_e_a_velocidade_vem_do_servidor()
    {
        var (z, p) = New(9); p.C.Gold = 9000; Act(z, p, "stable", "buy", "dark_steed"); Assert.Equal(9000L, p.C.Gold); p.C.Level = 12; Act(z, p, "stable", "buy", "dark_steed"); Act(z, p, "stable", "buy", "dark_steed"); Assert.Equal(4500L, p.C.Gold); Assert.Equal("dark_steed", Data.MountOf(p.C)!.Id);
        Act(z, p, "stable", "use", "fenrir"); Assert.Equal("dark_steed", p.C.Mount); p.C.Level = 15; p.C.Hunts = 8; var c = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal("dark_steed", c.Mount); Assert.Equal(1, c.Mounts.Count);
        var w = z.Mobs.First(m => m.S.Id == "wolf"); p.X = w.X + 3; p.Z = w.Z; p.HurtT = 99; Act(z, p, "mount", "1"); Assert.True(p.Mounted); var hp = w.Hp; Act(z, p, "charge"); Assert.False(p.Mounted); Assert.True(w.Hp < hp); Act(z, p, "mount", "1"); var h2 = w.Hp; Act(z, p, "charge"); Assert.Equal(h2, w.Hp); // recarga
    }
    [Fact]
    public void Conquista_paga_uma_vez_so()
    {
        var (z, p) = New(10); p.C.Kills = 100; Run(z, 1.2); var g = p.C.Gold; Assert.True(p.C.Ach.Contains("nome") && p.C.Ach.Contains("caca1")); Assert.Equal((long)p.C.Ach.Sum(id => Data.Achs.First(a => a.Id == id).Gold), g); Run(z, 3); Assert.Equal(g, p.C.Gold);
        p.C.Ach.Add("nao_existe"); Assert.False(Character.FromJson(p.C.ToJson(), "warrior").Ach.Contains("nao_existe")); Assert.Equal(Data.Achs.Length, Data.Achs.Select(a => a.Id).Distinct().Count());
    }
    [Fact]
    public void Fenda_tem_tres_ondas_e_so_paga_quem_lutou()
    {
        var (z, a) = New(); var (_, b) = New(12, "mage", 2, z); Assert.True(z.StartRift("fenda")); Assert.False(z.StartRift()); var r = z.CurrentRift!; Assert.True(Zone.Dist(r.X, r.Z, 0, 0) > Data.SafeR + 20); a.X = r.X; a.Z = r.Z;
        for (int w = 1; w <= 3; w++) { for (int i = 0; i < 60 && !z.Mobs.Any(m => m.Camp.Id == "fenda" && m.Alive); i++) { a.X = r.X; a.Z = r.Z; a.InvulnT = 9; z.Tick(.1); } Assert.Equal(w, r.Wave); foreach (var m in z.Mobs.Where(m => m.Camp.Id == "fenda" && m.Alive).ToArray()) Kill(z, a, m); }
        z.Tick(.1); Assert.Null(z.CurrentRift); Assert.Equal(1, a.C.Deeds.GetValueOrDefault("evento")); Assert.Equal(0, b.C.Deeds.GetValueOrDefault("evento"));
    }
    [Fact]
    public void Estrela_recolhe_e_o_saqueador_foge_e_some_no_fim()
    {
        var (z, p) = New(); z.StartRift("estrela"); var r = z.CurrentRift!; Assert.True(r.Total >= 6); for (int i = 0; i < 200 && z.CurrentRift is not null; i++) { if (r.Bits.Count > 0) (p.X, p.Z) = r.Bits[0]; p.InvulnT = 9; p.Dead = false; p.Hp = p.C.MaxHp; z.Tick(.1); } Assert.Null(z.CurrentRift); Assert.Equal(1, p.C.Deeds["evento"]); Assert.False(z.Mobs.Any(m => m.Camp.Id == "fenda" && m.Alive));
        z.StartRift("ladrao"); var t = z.CurrentRift!.Thief!; double x = t.X, zz = t.Z; p.X = t.X + 4; p.Z = t.Z; Run(z, 12); Assert.True(Zone.Dist(x, zz, t.X, t.Z) > 5); Assert.Equal(p.C.MaxHp, p.Hp); p.X = 0; p.Z = 0; Run(z, 150); Assert.Null(z.CurrentRift); Assert.False(z.Mobs.Contains(t));
    }
    [Fact]
    public void Abismo_sobe_andar_oferece_bencao_e_acaba_no_tempo()
    {
        var (z, p) = New(12); Act(z, p, "crypt", "enter", "abismo"); var r = z.RunOf(p)!; Assert.Equal(1, r.Floor); Assert.True(z.Mobs.Count(m => m.Inst == r.Inst) >= 3);
        for (int f = 1; f <= 5; f++) { Assert.Equal(f, r.Floor); if (f == 5) Assert.True(z.Mobs.Any(m => m.Inst == r.Inst && m.Boss)); for (int g = 0; g < 40 && z.Mobs.FirstOrDefault(m => m.Inst == r.Inst && m.Alive) is { } m; g++) Kill(z, p, m); Assert.Equal(f, p.C.Abyss); if (f == 2) { var id = p.Offer.First(o => o != "tempo"); Act(z, p, "abyss", "bless", "inventada"); Assert.Equal(0, p.Bless.Count); Act(z, p, "abyss", "bless", id); Act(z, p, "abyss", "bless", id); Assert.Equal(1, p.Bless[id]); } p.InvulnT = 20; Run(z, 4.3); }
        Assert.Equal(6, r.Floor); Assert.Equal(5, z.Docs.Abyss.Single().Floor); var left = r.Left; p.Dead = true; z.Handle(p, new RespawnCmd()); Assert.True(r.Left <= left - Zone.AbyssFall + .01); r.Left = .05; Run(z, .3); Assert.True(r.Done); Run(z, 13); Assert.Equal(0, p.Inst);
    }
    [Fact]
    public void Abismo_vira_na_semana_e_premia_o_primeiro()
    {
        var (z, p) = New(12); z.Day = 20001; Run(z, 1.2); z.Docs.Abyss.Add(new AbyssRow { Acc = 10, Name = "H1", Floor = 9, Secs = 400 }); z.Docs.Abyss.Add(new AbyssRow { Acc = 77, Name = "Fora", Floor = 7, Secs = 300 }); var g = p.C.Gold; z.Day += 7; Run(z, 1.2);
        Assert.Equal(0, z.Docs.Abyss.Count); Assert.True(p.C.Gold >= g + 3000); Assert.Equal("H1", z.Docs.AbyssKing!.Name); Assert.True(Data.Titles.First(t => t.Id == "rei_abismo").Has(p.C)); Assert.Equal(2000L, (long)z.Docs.Mail[77].Gold); Assert.Equal(1, z.Docs.Letters[77].Count);
        Assert.False(Got(p, "nada", "")); z.Docs = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(z.Docs.ToJson())!; Assert.Equal("H1", z.Docs.AbyssKing!.Name);
    }
}
