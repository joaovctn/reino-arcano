namespace ReinoArcano.Api.World;

/// <summary>Reação entre dois elementos no mesmo monstro. Kind: golpe, area, prende, lento, espalha ou cura.</summary>
public record ReactDef(string Id, string A, string B, string Name, string Kind, double Mult, string Text, string? Fx = null);

// Elementos, reações, clima e bestiário (v84).
public static partial class Data
{
    // elemento de cada técnica. Golpe de lâmina, flecha comum e cura não têm elemento: não acendem nem apagam nada
    private static readonly Dictionary<string, string> elems = new()
    {
        ["storm"] = "raio", ["meteor"] = "fogo", ["wave"] = "agua", ["ice"] = "gelo", ["tornado"] = "vento", ["quake"] = "terra", ["pillar"] = "terra", ["spikes"] = "terra", ["rockfall"] = "terra", ["roots"] = "planta",
        ["seismic_slam"] = "terra", ["war_flame_blade"] = "fogo", ["evasive_leap"] = "gelo", ["arc_poison_arrow"] = "veneno", ["arc_wind_step"] = "vento",
        ["shadow_lance"] = "sombra", ["soul_drain"] = "sombra", ["abyss_pit"] = "sombra", ["shadow_nova"] = "sombra", ["dk_abyss_chains"] = "sombra",
    };
    // técnica sem elemento próprio ganha o do caminho escolhido (Flecha em Brasa é fogo, Lâmina Gélida é gelo)
    public static string? ElemOf(string skill, string? fx) => elems.TryGetValue(skill, out var e) ? e : fx switch { "burn" => "fogo", "chill" => "gelo", "poison" => "veneno", "curse" => "sombra", _ => null };
    public static readonly ReactDef[] Reacts =
    [
        new("furacao", "fogo", "vento", "TORNADO DE FOGO", "area", .60, "O vento carrega as chamas para quem está perto", "burn"),
        new("choque", "fogo", "gelo", "CHOQUE TÉRMICO", "golpe", 1.50, "A pele racha: dano maior e o inimigo bate mais fraco", "weak"),
        new("magma", "fogo", "terra", "MAGMA", "golpe", 1.35, "A pedra pega fogo por dentro", "burn"),
        new("gas", "fogo", "veneno", "GÁS EM CHAMAS", "area", .65, "O veneno explode no ar"),
        new("fogo_negro", "fogo", "sombra", "FOGO NEGRO", "golpe", 1.45, "A chama amaldiçoa quem queima", "curse"),
        new("queimada", "fogo", "planta", "QUEIMADA", "area", .55, "As raízes viram brasa", "burn"),
        new("condutor", "gelo", "raio", "ESTILHAÇO ELÉTRICO", "golpe", 1.60, "O raio parte o gelo por dentro"),
        new("prisao", "gelo", "terra", "PRISÃO GLACIAL", "prende", 1.20, "Gelo e pedra seguram por 1,8 s"),
        new("cortante", "gelo", "vento", "NEVASCA CORTANTE", "area", .50, "Lascas de gelo voam em volta", "chill"),
        new("congelado", "agua", "gelo", "CONGELAMENTO", "prende", 1.15, "Molhado congela na hora: 1,8 s parado"),
        new("eletrocutado", "agua", "raio", "ELETROCUTADO", "area", .55, "A água leva o choque para quem está perto"),
        new("lama", "agua", "terra", "LAMA", "lento", 1.15, "O chão vira lama: anda devagar por 4 s"),
        new("florescer", "agua", "planta", "FLORESCER", "cura", 1.10, "Cura 6% da vida de quem acertou"),
        new("olho", "raio", "vento", "OLHO DA TEMPESTADE", "area", .55, "O vento espalha os raios"),
        new("nuvem", "veneno", "vento", "NUVEM TÓXICA", "area", .25, "O veneno passa para quem está perto", "poison"),
        new("podridao", "sombra", "veneno", "PODRIDÃO", "golpe", 1.35, "Apodrece: bate mais fraco", "weak"),
    ];
    public static ReactDef? ReactOf(string a, string b) => Reacts.FirstOrDefault(r => r.A == a && r.B == b || r.A == b && r.B == a);

    // ---------- clima ----------
    public const int SkyMin = 9; // minutos de cada tempo
    // o mesmo tempo para todo mundo, sem sorteio guardado: a hora decide
    public static string SkyAt(long minute) { var h = (uint)(minute / SkyMin) * 2654435761u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; var r = h % 100; return r < 38 ? "clear" : r < 54 ? "cloudy" : r < 76 ? "rain" : r < 88 ? "storm" : "fog"; }
    public static double SkyMul(string sky, string? elem) => (sky, elem) switch { ("rain", "raio") => 1.20, ("rain", "fogo") => .85, ("storm", "raio") => 1.30, ("storm", "vento") => 1.15, ("storm", "fogo") => .85, ("snow", "gelo") => 1.20, _ => 1 };
    public static double SkySight(string sky) => sky == "fog" ? .6 : 1; // na neblina os monstros percebem de mais perto

    // ---------- bestiário ----------
    public static readonly int[] BeastAt = [20, 100, 300, 800];
    private static readonly double[] beastK = [0, .02, .04, .06, .10];
    public static int BeastRank(int n) { var r = 0; while (r < BeastAt.Length && n >= BeastAt[r]) r++; return r; }
    public static double BeastMul(int n) => 1 + beastK[BeastRank(n)];
    public const string Dummy = "boneco";
    public static Species DummyKind => new(Dummy, "Boneco de Treino", 1, 1_000_000, 0, 0, 0, 0, true, 0, 0, .6);
    public static Camp[] DummyCamps => [new("treino1", DummyX, DummyZ, 0, Dummy, 1, 5), new("treino2", DummyX + 3.2, DummyZ + 1, 0, Dummy, 1, 5), new("treino3", DummyX + 1.2, DummyZ + 3.6, 0, Dummy, 1, 5)];
    public const double DummyX = 23, DummyZ = 32;
}
