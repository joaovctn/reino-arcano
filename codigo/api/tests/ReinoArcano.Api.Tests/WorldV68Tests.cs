using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v68: Picos Gelados, lendários, missão de classe, segredos, títulos e gestos.
public class WorldV68Tests
{
    private static Player Add(Zone z, int id, string cls, int lv = 18) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = p.C.MaxHp; p.InvulnT = 0; p.HurtT = 99; return p; }
    private static (Zone Z, Player P) New(string cls = "warrior", int lv = 18) { var z = new Zone(5); return (z, Add(z, 1, cls, lv)); }
    private static void Act(Zone z, Player p, string what, params string[] a) => z.Handle(p, new ActCmd(what, a));
    private static void Run(Zone z, double s) { for (double t = 0; t < s - .001; t += .05) z.Tick(.05); }
    private static int Count(Player p, string kind, string? val = null) => p.Ev.Count(e => (string)e[0] == kind && (val is null || e.Skip(1).Any(v => v?.ToString() == val)));
    private static Mob Lone(Zone z, string sp, double hp = 1e7) { var m = z.Mobs.First(o => o.S.Id == sp && !o.Boss); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; } m.Job = null; m.X = m.HomeX = 98; m.Z = m.HomeZ = 24; m.MaxHp = m.Hp = hp; m.LeapCd = 99; return m; }
    private static void Kill(Zone z, Player p, Mob m) { m.X = m.HomeX = 98; m.Z = m.HomeZ = 24; p.X = 98; p.Z = 25.5; m.State = 0; m.StunT = 9; m.Mech = null; m.Threat[p.Id] = m.MaxHp; m.Hp = 1; Hits(z, p, m, "basic_" + p.C.Cls switch { "warrior" => "sword", "archer" => "arrow", _ => "shadow" }, 1); Assert.False(m.Alive); }
    private static double Hits(Zone z, Player p, Mob m, string skill, int times) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); for (int i = 0; i < times; i++) { z.Handle(p, new HitCmd([m.Id])); z.Tick(.2); p.X = m.X; p.Z = m.Z + 1.5; } return hp - m.Hp; }
    private static void Wear(Player p, string id) => p.C.Eq[Data.Items[id].Slot.ToString()] = new BagItem { Uid = id, Id = id };

    [Fact]
    public void Picos_tem_monstros_de_16_a_20_e_posto_seguro()
    {
        var (z, p) = New(); foreach (var (sp, lv) in new[] { ("necro", 16), ("troll", 18), ("gargoyle", 19) }) { Assert.Equal(6, z.Mobs.Count(m => m.S.Id == sp && !m.Boss)); Assert.Equal(lv, Data.MobById[sp].Lv); } var g = z.Mobs.First(m => m.Camp.Id == "glacius"); Assert.Equal(20, g.Lv);
        foreach (var c in Data.Camps.Where(c => c.X < -300 && c.Z < -440)) Assert.True(Zone.Dist(c.X, c.Z, Data.PostX, Data.PostZ) > c.R + Data.PostR + 20, c.Id); p.X = Data.PostX; p.Z = Data.PostZ; Assert.True(p.Safe); p.Inst = 5; Assert.False(p.Safe);
    }
    [Fact]
    public void Viajar_so_de_lugar_seguro_com_nivel_e_fora_de_luta()
    {
        var (z, p) = New(lv: 13); Act(z, p, "travel", "picos"); Assert.Equal(Data.SpawnX, p.X); p.C.Level = 14; p.HurtT = 1; Act(z, p, "travel", "picos"); Assert.Equal(Data.SpawnX, p.X); p.HurtT = 9; p.X = 200; Act(z, p, "travel", "picos"); Assert.Equal(200.0, p.X); p.X = 0; Act(z, p, "travel", "picos"); Assert.Equal(Data.PostX, p.X); Assert.True(p.Safe);
        Act(z, p, "travel", "cidade"); Assert.Equal(Data.SpawnX, p.X); p.X = -400; p.Z = -600; p.Dead = true; z.Handle(p, new RespawnCmd()); Assert.Equal(Data.PostX, p.X); p.X = 200; p.Z = 100; p.Dead = true; z.Handle(p, new RespawnCmd()); Assert.Equal(Data.SpawnX, p.X);
    }
    [Fact]
    public void Quem_terminou_a_historia_ganha_o_capitulo_novo() { var c = Character.FromJson("{\"Quest\":15,\"QuestN\":-1,\"Level\":18}", "warrior"); Assert.Equal("inverno", Data.Quests[c.Quest].Id); Assert.Equal(Data.Quests.Max(q => q.Chapter), Data.Chapters.Length); }

    [Theory]
    [InlineData("warrior", "leg_juramento")]
    [InlineData("archer", "leg_ultima")]
    public void Lendario_de_eco_repete_o_golpe(string cls, string leg)
    {
        double Avg(bool on) { var (z, p) = New(cls, 20); var m = Lone(z, "orc"); p.X = 98; p.Z = 25.5; m.StunT = 1e9; Wear(p, on ? leg : "lamina_malakor"); p.C.Eq["Weapon"].Enc = null; double s = 0; for (int i = 0; i < 120; i++) { m.Fx.Clear(); s += Hits(z, p, m, Data.Legends[leg].Skill, 3) / p.C.Atk; } return s; }
        var k = Avg(true) / Avg(false); Assert.True(k > 1.4 && k < 1.9, $"{leg}: {k:F2}");
    }
    [Fact]
    public void Lendario_deixa_o_efeito_e_so_serve_para_a_propria_classe()
    {
        foreach (var l in Data.Legends.Values.Where(l => l.Fx is not null)) { var (z, p) = New(l.Cls, 20); var m = Lone(z, "orc"); p.X = 98; p.Z = 25.5; Wear(p, l.Perk); Hits(z, p, m, l.Skill, 1); Assert.True(m.Fx.ContainsKey(l.Fx!), l.Perk); var other = Data.Classes.Keys.First(c => c != l.Cls); Assert.True(Data.Skills[l.Skill].Cls != other); }
        Assert.Equal(12, Data.Legends.Count); foreach (var l in Data.Legends.Values) { Assert.Equal(l.Perk, Data.Items[l.Perk].Perk); Assert.Equal(5, Data.Items[l.Perk].Rar); }
    }

    [Fact]
    public void Missao_de_classe_do_comeco_ao_premio()
    {
        var (z, p) = New(lv: 9); p.X = 10; p.Z = -8; Act(z, p, "trial"); Assert.Equal(0, p.C.Trial); p.C.Level = 18; Act(z, p, "trial"); Assert.Equal(1, p.C.Trial); Act(z, p, "trial"); Assert.Equal(1, p.C.Trial); // não dá para pular
        var m = z.Mobs.First(o => o.S.Id == "bandit"); for (int i = 0; i < 8; i++) { p.X = 98; p.Z = 24; p.ParryT = z.Now + 1; typeof(Zone).GetMethod("Hurt", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!.Invoke(z, [p, m, 10.0, ""]); } Assert.Equal(2, p.C.Trial);
        for (int i = 0; i < 6; i++) { var e = z.Mobs.First(o => o.Alive && o.S.Id == "bandit" || o.Alive && o.S.Id == "skeleton"); e.Job = "escudeiro"; e.Broken = true; Kill(z, p, e); } Assert.Equal(3, p.C.Trial); Kill(z, p, z.Mobs.First(o => o.Camp.Id == "krag")); Assert.Equal(1, p.C.TrialN); Assert.Equal(1, Count(p, "trial", "ready"));
        p.X = 10; p.Z = -8; Act(z, p, "trial"); Assert.Equal(4, p.C.Trial); Assert.True(p.C.Bag.Any(b => b.Id == "leg_juramento")); Assert.Equal("o Jurado", Zone.TitleOf(p.C)); var n = p.C.Bag.Count; Act(z, p, "trial"); Assert.Equal(n, p.C.Bag.Count);
    }
    [Fact]
    public void Toda_missao_de_classe_usa_objetivo_que_existe()
    {
        foreach (var t in Data.Trials.Values) { Assert.Equal(3, t.Steps.Length); Assert.True(Data.Items.ContainsKey(t.Item) && Data.Titles.Any(x => x.Id == t.Title)); foreach (var s in t.Steps) { var g = s.Goal.Split(':'); Assert.True(g[0] switch { "parry" or "hunt" => true, "job" => Tactics.PackJobs.Values.Any(v => v.Contains(g[1])), "boss" => Data.Camps.Any(c => c.Id == g[1] && c.BossName is not null), "skill" => Data.Skills[g[1]].Cls == t.Cls, "mat" => Data.Mats.ContainsKey(g[1]), _ => Data.MobById.ContainsKey(g[0]) }, s.Goal); } }
    }

    [Fact]
    public void Segredo_paga_uma_vez_so_e_todos_ficam_em_lugar_livre()
    {
        var (z, p) = New(); p.C.Ach.AddRange(Data.Achs.Select(a => a.Id)); Assert.Equal(12, Data.Secrets.Select(s => s.Id).Distinct().Count()); foreach (var s in Data.Secrets) { Assert.False(Walls.Blocked(s.X, s.Z), s.Id); Assert.True(s.X * s.X + s.Z * s.Z > 100 * 100); }
        var g = p.C.Gold; foreach (var s in Data.Secrets) { p.X = s.X + 2; p.Z = s.Z; p.InvulnT = 9; Run(z, .6); Run(z, .6); } Assert.Equal(12, p.C.Secrets.Count); Assert.Equal(12, Count(p, "secret")); Assert.Equal(g + 12 * 460, p.C.Gold); Assert.Equal(12 * 3 + 25, p.C.Mats["essencia"]); Assert.Equal(12, Character.FromJson(p.C.ToJson(), "warrior").Secrets.Count);
    }
    [Fact]
    public void Titulo_so_para_quem_conquistou_e_gesto_com_limite()
    {
        var (z, p) = New(); var o = Add(z, 2, "mage"); Act(z, p, "title", "veterano"); Assert.Equal("", p.C.Title); p.C.Level = 20; Act(z, p, "title", "veterano"); Assert.Equal("Veterano", Zone.TitleOf(p.C)); Act(z, p, "title", "inventado"); Assert.Equal("Veterano", Zone.TitleOf(p.C)); Act(z, p, "title", ""); Assert.Equal("", Zone.TitleOf(p.C));
        p.C.Title = "matador"; Assert.Equal("", Zone.TitleOf(p.C)); Run(z, .1); Act(z, p, "gest", "2"); Act(z, p, "gest", "3"); Act(z, p, "gest", "99"); Assert.Equal(1, Count(o, "gest")); p.Dead = true; Run(z, 2); Act(z, p, "gest", "1"); Assert.Equal(1, Count(o, "gest"));
    }

    [Fact]
    public void Do_posto_da_para_andar_ate_cada_acampamento()
    {
        const int S = 3; (int, int) At(double x, double z) => ((int)Math.Round(x / S), (int)Math.Round(z / S)); var goals = Data.Camps.Where(c => c.X < -300 && c.Z < -440).Select(c => (c.Id, P: At(c.X, c.Z))).ToList(); var free = 0;
        for (double a = 0; a < 6.28; a += .2) if (!Walls.Blocked(Data.PostX + Math.Cos(a) * 9, Data.PostZ + Math.Sin(a) * 9)) free++; Assert.True(free >= 24, $"posto apertado: {free}/32");
        var seen = new HashSet<(int, int)> { At(Data.PostX, Data.PostZ) }; var q = new Queue<(int, int)>(seen); while (q.Count > 0) { var (x, z) = q.Dequeue(); foreach (var (dx, dz) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) }) { var n = (x + dx, z + dz); if (n.Item1 * S is < -700 or > -250 || n.Item2 * S is < -850 or > -300 || seen.Contains(n) || !Walls.Clear(x * S, z * S, n.Item1 * S, n.Item2 * S)) continue; seen.Add(n); q.Enqueue(n); } }
        foreach (var (id, g) in goals) Assert.True(seen.Contains(g), id);
    }
}
