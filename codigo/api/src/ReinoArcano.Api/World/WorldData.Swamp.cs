namespace ReinoArcano.Api.World;

// Conteúdo da v86: técnica suprema de cada classe, Pântano Sombrio (níveis 20 a 28), a Raiz Afogada, o trono e o capítulo 6.
public static partial class Data
{
    // ---------- técnicas supremas: abrem no nível 20 e não valem na arena ----------
    public const int SupremeLv = 20;
    public static readonly HashSet<string> Supreme = ["war_judgment", "arc_hunt", "dk_reaper", "cataclysm", "war_titan", "arc_dragon", "dk_gate", "singularity"];

    // ---------- Pântano Sombrio: a capital que afundou ----------
    public const double BogX = 522, BogZ = 652, BogR = 16; public const int SwampLv = 20, RootLv = 23, ThroneLv = 26;
    public static bool InBog(double x, double z) => (x - BogX) * (x - BogX) + (z - BogZ) * (z - BogZ) < BogR * BogR;
    public static bool InHaven(double x, double z) => InPost(x, z) || InBog(x, z) || InDock(x, z); // os dois refúgios fora da cidade
    private static Species[] SwampMobs =>
    [
        new("drowned", "Afogado da Capital", 21, 2250, 64, 5.0, 280, 108, false, 27, 66, .6), new("bogtoad", "Sapo do Lodo", 23, 3300, 70, 5.4, 330, 122, false, 26, 66, 1.2),
        new("hag", "Bruxa do Brejo", 25, 3150, 78, 5.0, 385, 138, false, 30, 68, .6), new("kingsguard", "Guarda Sem Rosto", 28, 3800, 90, 5.4, 470, 165, false, 30, 70, .8),
    ];
    // só existem dentro das masmorras: fora dos contratos, das caçadas e do bestiário
    private static Species[] DeepMobs => [new("hydra_head", "Cabeça da Hidra", 25, 2600, 80, 0, 200, 0, false, 60, 200, 1.3), new("hydra", "Hidra de Morvane", 25, 3300, 84, 0, 420, 170, false, 60, 200, 2.2), new("nameless", "O Rei Sem Nome", 28, 4800, 96, 5.6, 520, 220, false, 40, 90, .9)];
    private static Camp[] SwampCamps =>
    [
        new("afogados", 586, 668, 24, "drowned", 6, 26), new("sapos", 655, 694, 24, "bogtoad", 6, 26), new("bruxas", 735, 712, 24, "hag", 5, 28), new("guardas", 842, 728, 24, "kingsguard", 6, 28),
        new("morvane", 790, 706, 5, "hag", 1, 240, "Morvane, a Primeira Bruxa", 15, 1.8, 27),
    ];
    private static Item[] SwampItems =>
    [
        // Raiz Afogada
        new("presa_hidra", "Presa da Hidra", "🐍", Slot.Weapon, 4, 4, 23, 55, 0, 50, 4200, "#7ac943", "#243320", "#b8c98a", "venom", "O terceiro golpe básico envenena"),
        new("casco_lodo", "Carapaça do Lodo", "🐢", Slot.Armor, 4, 4, 23, 0, 58, 168, 4000, "#2f3b2a", "#55643f", "#b8a86a", "thorns", "Devolve 30% do golpe recebido"),
        new("dedos_raiz", "Dedos de Raiz", "🌿", Slot.Gloves, 4, 4, 22, 16, 21, 58, 3700, "#33402a", "#5d5a38", "#9fd27a", "haste", "Técnicas recarregam 8% mais rápido"),
        new("veu_brejo", "Véu do Brejo", "🍂", Slot.Cloak, 4, 4, 22, 14, 25, 118, 3800, "#26352c", "#26352c", "#9fd27a", "king", "+8% de crítico"),
        // o trono afundado
        new("lamina_vazia", "Lâmina do Trono Vazio", "🗡️", Slot.Weapon, 4, 4, 27, 66, 0, 60, 5600, "#d8dce6", "#2a2c36", "#c9a14a", "leech", "Cura 6% do dano causado"),
        new("couraca_real", "Couraça da Casa Apagada", "🛡️", Slot.Armor, 4, 4, 27, 5, 70, 205, 5400, "#23252e", "#6d7280", "#c9a14a", "thorns", "Devolve 30% do golpe recebido"),
        new("manopla_real", "Manoplas do Último Juramento", "🧤", Slot.Gloves, 4, 4, 26, 19, 25, 70, 5000, "#2b2d37", "#7b808e", "#c9a14a", "haste", "Técnicas recarregam 8% mais rápido"),
        new("manto_real", "Manto do Rei Sem Nome", "👑", Slot.Cloak, 4, 4, 26, 17, 30, 140, 5100, "#2a1418", "#2a1418", "#c9a14a", "king", "+8% de crítico"),
        // lendários do rei: mudam a técnica suprema
        new("leg_sentenca", "A Última Sentença", "⚖️", Slot.Weapon, 4, 5, 28, 72, 0, 70, 7200, "#ffd36b", "#4a3a1a", "#ffffff", "leg_sentenca", "Juízo de Ferro cai duas vezes; a segunda com 50% da força"),
        new("leg_constelacao", "Constelação", "✨", Slot.Weapon, 4, 5, 28, 72, 0, 55, 7200, "#bfe8ff", "#24344a", "#ffffff", "leg_constelacao", "Caçada Celeste recarrega 30% mais rápido e congela"),
        new("leg_fim", "O Dia do Fim", "🌠", Slot.Weapon, 4, 5, 28, 72, 0, 55, 7200, "#ff9a5a", "#3a1a2a", "#ffffff", "leg_fim", "Cataclismo causa 25% mais dano e incendeia"),
        new("leg_ceifa", "Aquela que Espera", "🌘", Slot.Weapon, 4, 5, 28, 72, 0, 60, 7200, "#b48aff", "#1c1426", "#ffffff", "leg_ceifa", "Ceifa Eterna passa mais uma vez e amaldiçoa"),
    ];
    public static readonly Dictionary<string, string> LegendOfKing = new() { ["warrior"] = "leg_sentenca", ["archer"] = "leg_constelacao", ["mage"] = "leg_fim", ["dark_mage"] = "leg_ceifa" };
    private static LegendDef[] KingLegends =>
    [
        new("leg_sentenca", "warrior", "war_judgment", "A Última Sentença", "Juízo de Ferro cai duas vezes", Echo: .5), new("leg_constelacao", "archer", "arc_hunt", "Constelação", "Caçada Celeste recarrega 30% mais rápido e congela", Cd: .7, Fx: "chill"),
        new("leg_fim", "mage", "cataclysm", "O Dia do Fim", "Cataclismo causa 25% mais dano e incendeia", Mult: 1.25, Fx: "burn"), new("leg_ceifa", "dark_mage", "dk_reaper", "Aquela que Espera", "Ceifa Eterna passa mais uma vez e amaldiçoa", Echo: .7, Fx: "curse"),
    ];
    public static readonly string[] RootLoot = ["presa_hidra", "casco_lodo", "dedos_raiz", "veu_brejo"], ThroneLoot = ["lamina_vazia", "couraca_real", "manopla_real", "manto_real"];
    private static (string, string, double)[] SwampDrops => [("drowned", "dedos_raiz", .02), ("drowned", "veu_brejo", .015), ("bogtoad", "casco_lodo", .025), ("hag", "veu_brejo", .03), ("hag", "presa_hidra", .015), ("kingsguard", "manopla_real", .02), ("kingsguard", "couraca_real", .015)];

    // ---------- capítulo 6: no fim da lista, porque o progresso salvo é a posição ----------
    private static Quest[] SwampQuests =>
    [
        new("agua", "A água que lembra", "Desde que o sino calou, o poço da praça repete nomes à noite. Todos de gente da velha capital, a que afundou no Pântano. Desça até lá e cale 10 afogados.", "drowned", 10, 19000, 6500, Chapter: 6, MinLv: 20),
        new("ventre", "O que os sapos engoliram", "Os sapos do lodo comem o que o pântano devolve. Abra 10 deles: um traz no ventre um anel com o selo do rei.", "bogtoad", 10, 21000, 7000, Chapter: 6, MinLv: 21),
        new("bruxas", "Quem ferve a água", "As bruxas do brejo sabem por que a cidade afundou. Elas não contam. Derrube 10 e escute o que dizem ao cair.", "hag", 10, 24000, 7500, "veu_brejo", 6, 22),
        new("raiz", "A Raiz Afogada", "Embaixo da capital, uma hidra guarda o que sobrou dos nomes. Corte as cabeças e queime os tocos: o que não queima, volta.", "run:raiz", 1, 30000, 9000, Chapter: 6, MinLv: 23),
        new("guarda", "Os que ainda montam guarda", "Eles não têm rosto porque ninguém lembra deles. Derrube 8 na Ronda dos Afogados (terra de risco) e abra o caminho do trono.", "kingsguard", 8, 36000, 9500, "manopla_real", 6, 25),
        new("trono", "O Rei Sem Nome", "Ele afundou a própria cidade para que ninguém contasse o que fez. Depois apagou o próprio nome. Entre na sala do trono e faça ele lembrar.", "run:trono", 1, 48000, 14000, "manto_real", 6, 26),
        new("nomes", "O livro molhado", "Você trouxe o livro do rei. Nele está o nome de cada pessoa que ele deixou afundar, e o de quem em Valdória ajudou a fechar os portões. O livro é seu. O que você faz com ele, a cidade não esquece.", "choice:nomes", 1, 20000, 5000, Chapter: 6, MinLv: 26),
    ];
    // escolha pessoal: cada herói decide a sua, e só ele sente. "a" = ler os nomes; "b" = queimar o livro
    public const string Fate = "nomes"; public static string FateOf(Character c) => c.Deeds.ContainsKey("nomes_a") ? "a" : c.Deeds.ContainsKey("nomes_b") ? "b" : "";
    private static TitleDef[] SwampTitles =>
    [
        new("voz_afogados", "Voz dos Afogados", "Leia os nomes do livro na praça", c => FateOf(c) == "a"), new("guarda_silencio", "Guardião do Silêncio", "Queime o livro do rei", c => FateOf(c) == "b"),
        new("mata_hidra", "Quem Queimou os Tocos", "Vença a Raiz Afogada no modo heroico", c => c.Deeds.GetValueOrDefault("hero_raiz") >= 1), new("lenda30", "o Supremo", "Chegue ao nível 30", c => c.Level >= 30),
    ];
}
