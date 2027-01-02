namespace ReinoArcano.Api.World;

public record RideStep(string Text, string Goal, int Count);
/// <summary>Missão de montaria rara: etapas em ordem e, no fim, a fera em pessoa no lugar marcado.</summary>
public record RideQuest(string Id, string Intro, RideStep[] Steps, double X, double Z, string Beast, string BeastName, string[] Affix, double Hp, string End)
{
    public string Camp => "doma_" + Id;
}

// Montarias da v112. Speed multiplica RunBase (a corrida do herói a pé); Grip é quanto dano a mais ela aguenta antes de derrubar você.
public static partial class Data
{
    public const double RunBase = 8.6; // m/s a pé, igual ao src/world/ride_calc.js
    public static readonly MountDef[] Mounts =
    [
        new("warhorse", "🐴", "Cavalo de Guerra", MountLv, 250, 1.7, "O primeiro companheiro de estrada."),
        new("palfrey", "🐎", "Palafrém Cinzento", 8, 1500, 1.85, "Criado no estábulo do rei. Passo longo e macio."),
        new("dark_steed", "🖤", "Corcel Sombrio", 12, 4500, 2.0, "Ferradura que não deixa marca. O mais veloz que o ouro compra."),
        new("bear", "🐻", "Urso Couraçado", 14, 8000, 1.6, "Corre menos, mas é preciso bater muito para tirar alguém de cima dele.", 2.4),
        new("nightmare", "🔥", "Pesadelo", 20, 0, 2.2, "Os cascos acendem o chão. Ninguém sabe quem o ferrou.", 1.2),
        new("fenrir", "🐺", "Fenrir de Obsidiana", 24, 0, 2.4, "Só aceita quem já caçou o que ele caça.", 1.5),
        new("stag", "🦌", "Cervo do Véu", 34, 0, 2.55, "Anda metade aqui e metade do outro lado.", 1.2),
        new("dragon", "🐉", "Dragão de Brasa", 60, 0, 2.9, "Voa rente ao chão. O reino inteiro olha para cima.", 2),
    ];
    public static readonly Dictionary<string, RideQuest> RideQuests = new RideQuest[]
    {
        new("nightmare", "Um cavalo sem dono foi visto queimando a estrada da cripta. Malakor o montava quando ainda era gente.",
            [new("Derrube 40 Cavaleiros Amaldiçoados", "cursed_knight", 40), new("Vença Malakor, Senhor da Cripta, 2 vezes", "boss:malakor", 2), new("Vença 3 caçadas de elite", "hunt", 3), new("Dome o Pesadelo no lugar marcado", "boss:doma_nightmare", 1)],
            -325, 349, "wild_nightmare", "Pesadelo, a Montaria de Malakor", ["explosiva"], 14, "Ele parou de queimar. Baixou a cabeça e esperou você subir."),
        new("fenrir", "O filho do frio só respeita outro caçador. Prove no gelo que você é um.",
            [new("Derrube 30 Gárgulas de Basalto", "gargoyle", 30), new("Vença Glacius, Titã de Borealis, 2 vezes", "boss:glacius", 2), new("Vença 6 caçadas de elite", "hunt", 6), new("Dome o Fenrir no lugar marcado", "boss:doma_fenrir", 1)],
            -491, -506, "wild_fenrir", "Fenrir, o Filho do Frio", ["vampira", "veloz"], 16, "O uivo parou. Agora ele caça ao seu lado."),
        new("stag", "As bruxas do brejo juram que o cervo branco morreu há cem anos. Mesmo assim, ele deixa rastro.",
            [new("Colha 30 ervas para o rastro", "mat:erva", 30), new("Derrube 40 Bruxas do Brejo", "hag", 40), new("Vença Morvane, a Primeira Bruxa, 3 vezes", "boss:morvane", 3), new("Chegue ao andar 15 do Abismo", "abyss", 15), new("Dome o Cervo no lugar marcado", "boss:doma_stag", 1)],
            518, 479, "wild_stag", "Cervo do Véu", ["espinhosa", "veloz"], 18, "Ele tocou sua mão com o focinho. Estava quente."),
        new("dragon", "Dizem que ele perdeu o cavaleiro na queda do céu e queima quem tenta ocupar o lugar.",
            [new("Vença 12 caçadas de elite", "hunt", 12), new("Derrube 27 Serpes das Alturas (terra de risco)", "high_wyvern", 27), new("Chegue ao andar 25 do Abismo", "abyss", 25), new("Vença Glacius, Titã de Borealis, 5 vezes", "boss:glacius", 5), new("Dome o Dragão no lugar marcado", "boss:doma_dragon", 1)],
            -437, 519, "wild_dragon", "Vharok, o Sem Cavaleiro", ["blindada", "explosiva"], 22, "Vharok dobrou a asa até o chão. É a escada. Suba."),
    }.ToDictionary(q => q.Id);
    private static Species[] RideMobs =>
    [
        new("wild_nightmare", "Pesadelo", 20, 2150, 60, 6.6, 1200, 300, false, 26, 60, 1), new("wild_fenrir", "Fenrir", 24, 2900, 74, 6.8, 1800, 420, false, 28, 60, 1.1),
        new("wild_stag", "Cervo do Véu", 34, 4300, 112, 6.8, 3600, 700, false, 28, 60, 1), new("wild_dragon", "Vharok", 60, 6400, 260, 6.4, 12000, 2000, false, 32, 64, 1.8),
    ];
    // comprada ou domada: o nível é conferido na hora de conseguir, então renascer não tira a montaria de ninguém
    public static bool Owns(Character c, MountDef m) => c.Mounts.Contains(m.Id);
    public static MountDef? MountOf(Character c) => Mounts.FirstOrDefault(m => m.Id == c.Mount && Owns(c, m)) ?? Mounts.LastOrDefault(m => Owns(c, m));
}
