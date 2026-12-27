namespace ReinoArcano.Api.World;

// Ruínas com enigma, o voo entre as ilhas e a cidade que cresce com as vitórias do reino.
public record Puzzle(string Id, string Name, string Icon, double X, double Z, string Kind, int Lv, int Pieces, int Turns, int[] Answer, string Sigil, double Value, string SigilText);
public static partial class Data
{
    // ---------- voo: só acima do vazio das ilhas ----------
    public const double GlideS = 13, GlideFar = 100, FallHurt = .25; public const double WindCloak = 9; // o Manto do Vento Antigo dá mais 9 s
    // ---------- enigmas ----------
    // giro: cada peça tem Turns posições e a resposta é a posição de cada uma. coro: repetir a sequência do dia. lajes: pisar só nas pedras certas
    public static readonly Puzzle[] Puzzles =
    [
        new("estatuas", "Os Quatro que Olham", "🗿", -222, -80, "giro", 8, 4, 4, [2, 3, 1, 0], "hp", .03, "+3% de vida para sempre"),
        new("coro", "O Coro de Pedra", "🔔", 352, 345, "coro", 14, 5, 6, [], "cd", .03, "Técnicas recarregam 3% mais rápido, para sempre"),
        new("lajes", "O Salão do Rei Descalço", "👣", 60, -272, "lajes", 20, 42, 0, [3, 8, 9, 14, 20, 19, 24, 30, 31, 38], "atk", .03, "+3% de ataque para sempre"),
        new("observatorio", "O Observatório Partido", "🔭", 1660, -1560, "giro", 30, 3, 6, [0, 2, 4], "", 0, "O Manto do Vento Antigo: plana mais longe e cai mais devagar"),
    ];
    public const int SlabW = 6; public const double SlabS = 2.2; // o salão: 6 pedras de largura, 7 fileiras, 2,2 m cada
    public static (double X, double Z) Slab(Puzzle p, int i) => (p.X + (i % SlabW - 2.5) * SlabS, p.Z + 6.6 - i / SlabW * SlabS);
    // peixe e lua se alternam no caminho certo; o resto é coroa, espada e o símbolo fora de hora
    public static string SlabSigns(Puzzle p) { var a = p.Answer; var s = new char[p.Pieces]; for (int i = 0; i < s.Length; i++) { var k = Array.IndexOf(a, i); s[i] = k >= 0 ? k % 2 == 0 ? 'p' : 'l' : (i * 7 + i / SlabW * 3) % 5 < 3 ? 'c' : 'e'; } return new string(s); }
    private static Item[] RuinItems => [new("manto_vento", "Manto do Vento Antigo", "🌬️", Slot.Cloak, 5, 5, 30, 30, 20, 210, 9000, "#7f9fa8", "#1d2a30", "#bfe8ff", "wind", "Plana mais longe e cai mais devagar")];
    private static TitleDef[] RuinTitles => [new("leitor_ruinas", "Leitor de Ruínas", "Resolva os quatro enigmas antigos", c => Puzzles.All(p => c.Deeds.GetValueOrDefault("puz_" + p.Id) > 0))];
    public static double Sigils(Character c, string key) { double t = 0; foreach (var p in Puzzles) if (p.Sigil == key && c.Deeds.GetValueOrDefault("puz_" + p.Id) > 0) t += p.Value; return t; }

    // ---------- cidade viva: a soma de chefes que o reino inteiro derrubou ----------
    public static readonly int[] CitySteps = [5, 20, 60, 150, 350];
    public static readonly string[] Trophies = ["krag", "malakor", "guardiao", "vulkar", "sineiro", "glacius", "mundial", "hidra", "raide", "azhurel"]; // a ordem dos pedestais na Alameda
    public static int CityStage(int total) { int s = 0; while (s < CitySteps.Length && total >= CitySteps[s]) s++; return s; }
    public const double StageOff = .04;
}
