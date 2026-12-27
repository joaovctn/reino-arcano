namespace ReinoArcano.Api.World;

/// <summary>Um lugar que se descobre pisando lá.</summary>
public record PlaceDef(string Id, string Region, string Name, double X, double Z);
/// <summary>Uma meta do diário da região: k = tipo (m monstro, b chefe, s segredo, q enigma, p lugar).</summary>
public record RegionGoal(string Id, string Text);
public record RegionDef(string Id, string Name, string Icon, long Gold, string Gem, string Title, string TitleName);

public static partial class Data
{
    public const double PlaceR = 24;
    private static RegionDef[]? regions; private static PlaceDef[]? places; // montados no primeiro uso: a ordem de criação entre arquivos não é garantida
    public static RegionDef[] Regions => regions ??=
    [
        new("campos", "Campos de Valdória", "🌾", 4_000, "rubi:1", "dono_campos", "Senhor dos Campos"), new("fronteira", "Fronteira Sombria", "🏚️", 12_000, "topazio:2", "dono_fronteira", "Senhor da Fronteira"),
        new("picos", "Picos Gelados", "🏔️", 20_000, "safira:2", "dono_picos", "Senhor dos Picos"), new("pantano", "Pântano Sombrio", "🐸", 30_000, "esmeralda:2", "dono_pantano", "Senhor do Pântano"), new("ceu", "Ilhas do Céu Partido", "🌌", 90_000, "diamante:3", "dono_ceu", "Senhor do Céu"),
    ];
    // a mesma conta está em src/online/regions_calc.js
    public static string RegionOf(double x, double z) => InSky(x) ? "ceu" : x < -300 && z < -440 ? "picos" : x > 420 && z > 460 ? "pantano" : x * x + z * z < 300 * 300 ? "campos" : "fronteira";
    public static PlaceDef[] Places => places ??=
    [
        new("praca", "campos", "Praça de Valdória", 0, 0), new("trigo", "campos", "O Trigal do Sul", 105, 240), new("pasto", "campos", "O Pasto Alto", -60, 290), new("vigias", "campos", "Os Quatro que Olham", -222, -80),
        new("ruina_norte", "fronteira", "A Vigia do Norte", 0, -334), new("castelo", "fronteira", "O Castelo do Leste", 494, 200), new("quebrada", "fronteira", "As Muralhas Quebradas", -520, -372), new("fortaleza", "fronteira", "A Fortaleza Vazia", 400, -240), new("areias", "fronteira", "A Areia Rubra", 690, 24),
        new("posto", "picos", "O Posto da Geada", -430, -512), new("nascente", "picos", "A Nascente Quente", -664, -500), new("cume", "picos", "O Cume do Sino", -590, -800),
        new("palafitas", "pantano", "As Palafitas", BogX, BogZ), new("lama", "pantano", "O Fundo do Lodo", 655, 694), new("guarda", "pantano", "A Ronda dos Afogados", 842, 728),
        new("cais", "ceu", "O Cais do Vento", 1290, -1290), new("colinas", "ceu", "A Ilha dos Golens", 1446, -1290), new("ninho", "ceu", "O Ninho das Serpes", 1540, -1318), new("borda", "ceu", "A Ilha das Cinzas", 1624, -1378), new("grande", "ceu", "A Grande Ilha", 1545, -1512),
    ];
    private static Dictionary<string, RegionGoal[]>? regionGoals;
    /// <summary>As metas nascem dos dados do mapa: acampamento, chefe, segredo ou enigma novo entra sozinho no diário.</summary>
    public static Dictionary<string, RegionGoal[]> RegionGoals => regionGoals ??= Regions.ToDictionary(r => r.Id, r =>
        Places.Where(p => p.Region == r.Id).Select(p => new RegionGoal("p:" + p.Id, p.Name))
        .Concat(Camps.Where(c => c.BossName is null && c.Mob != Dummy && RegionOf(c.X, c.Z) == r.Id).Select(c => c.Mob).Distinct().Select(m => new RegionGoal("m:" + m, MobById[m].Name)))
        .Concat(Camps.Where(c => c.BossName is not null && RegionOf(c.X, c.Z) == r.Id).Select(c => new RegionGoal("b:" + c.Id, c.BossName!)))
        .Concat(Secrets.Where(s => RegionOf(s.X, s.Z) == r.Id).Select(s => new RegionGoal("s:" + s.Id, s.Name))).Concat(Puzzles.Where(q => RegionOf(q.X, q.Z) == r.Id).Select(q => new RegionGoal("q:" + q.Id, q.Name))).ToArray());
    public static bool GoalDone(Character c, string goal) => goal[2..] is var id && goal[0] switch { 'p' => c.Deeds.ContainsKey("viu_" + id), 'm' => c.Beast.GetValueOrDefault(id) >= BeastAt[0], 'b' => c.Deeds.GetValueOrDefault(id) > 0, 's' => c.Secrets.Contains(id), 'q' => c.Deeds.GetValueOrDefault("puz_" + id) > 0, _ => false };
    private static TitleDef[] RegionTitles => [.. Regions.Select(r => new TitleDef(r.Title, r.TitleName, "Complete o diário: " + r.Name, c => c.Deeds.ContainsKey("reg_" + r.Id)))];
}

// Diário das regiões: o que falta ver em cada canto do mapa, com porcentagem e um prêmio único.
public partial class Zone
{
    private static object RegionRows(Character c) => Data.Regions.ToDictionary(r => r.Id, r => new { done = Data.RegionGoals[r.Id].Where(g => Data.GoalDone(c, g.Id)).Select(g => g.Id), paid = c.Deeds.ContainsKey("reg_" + r.Id) ? 1 : 0 });
    private void Scout(Player p)
    {
        if (Now < p.ScoutAt) return; p.ScoutAt = Now + 1; if (p.Inst != 0) return;
        foreach (var l in Data.Places) if (Dist(l.X, l.Z, p.X, p.Z) < Data.PlaceR && p.C.Deeds.TryAdd("viu_" + l.Id, 1)) { p.Say("place", l.Name, l.Region); GiveXp(p, Math.Max(20, Data.XpNeed(p.C.Level) / 60)); p.Dirty = true; SendMe(p); }
    }
    private void RegionPrize(Player p, string id)
    {
        var r = Data.Regions.FirstOrDefault(x => x.Id == id); if (r is null || p.Dead || p.C.Deeds.ContainsKey("reg_" + id) || !Data.RegionGoals[id].All(g => Data.GoalDone(p.C, g.Id))) return;
        p.C.Deeds["reg_" + id] = 1; p.C.Gold += r.Gold; AddMat(p.C, "essencia", 20); AddGem(p.C, r.Gem); p.Say("gold", r.Gold, 0); p.Say("gem", r.Gem); p.Say("region", id, r.Name, r.TitleName); foreach (var o in Players.Values) if (o != p) o.Say("sys", $"🧭 {p.Name} conhece cada canto: {r.Name}!"); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
}
