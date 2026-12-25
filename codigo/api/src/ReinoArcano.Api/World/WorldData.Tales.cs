namespace ReinoArcano.Api.World;

/// <summary>História de classe: dois passos, uma escolha sem volta, um último passo que depende dela e um final para cada lado.</summary>
public record TaleSide(string Name, string Text, TrialStep Step, string End, string Title);
public record TaleDef(string Cls, string Name, string Intro, TrialStep[] Steps, string Ask, TaleSide A, TaleSide B);

// Metas: "go:x,z" = chegar ao lugar; o resto é igual às missões de classe (espécie, boss:, job:, skill:, mat:).
public static partial class Data
{
    public const int TaleLv = 12, CathedralLv = 12; public const double TaleGoR = 12;
    public static readonly Dictionary<string, TaleDef> Tales = new TaleDef[]
    {
        new("warrior", "O Casaco no Trigal", "Há um casaco da guarda real num espantalho, ao sul. Varek reconheceu os botões. Eram do irmão dele.",
            [new("Examine o espantalho no trigal, ao sul", "go:105,240", 1), new("Derrube 10 bandidos com armas da guarda", "bandit", 10)],
            "O irmão está vivo. Ele chefiou os bandidos, largou a espada e hoje planta. Varek pergunta o que você achou.",
            new("Contar a verdade", "Varek vai buscar o irmão, e a lei vai junto.", new("Derrube 8 escudeiros no caminho", "job:escudeiro", 8), "Voltaram calados, um deles de mãos atadas. Na porta da cidade, Varek cortou a corda.", "tale_verdade"),
            new("Dizer que ele morreu", "O homem continua plantando. Varek enterra um casaco vazio.", new("Deixe o casaco no Marco do Sul", "go:95,668", 1), "Varek não chorou. Só perguntou se a colheita foi boa. Ele sempre soube.", "tale_segredo")),
        new("archer", "Trezentas e Doze Noites", "Alguém risca a pedra das ruínas do norte, uma marca por noite. A última é de ontem.",
            [new("Encontre as marcas nas ruínas do norte", "go:0,-338", 1), new("Limpe o ninho perto do posto: 10 aranhas", "spider", 10)],
            "A vigia ainda atira contra a estrada. Ninguém avisou que a guerra acabou. Quem passa por lá, morre.",
            new("Acabar com a vigília", "Você responde ao sinal dela e a guerra termina também para ela.", new("Dispare 15 Flechas Perfurantes para o sinal", "skill:piercing_arrow", 15), "A última flecha dela caiu aos seus pés, sem ponta. Ela já queria parar.", "tale_fim"),
            new("Assumir o posto", "Alguém precisa vigiar a estrada. Hoje é você.", new("Defenda a estrada: derrube 12 orcs", "orc", 12), "Na noite 313, foi você quem riscou a pedra. Ela dormiu pela primeira vez.", "tale_313")),
        new("mage", "O Nome no Remo", "Antes de ser titã, Astério atravessava gente no lago. O remo dele ainda está na margem.",
            [new("Encontre o remo na margem leste do lago", "go:-238,232", 1), new("Colha 10 ervas para o ritual do nome", "mat:erva", 10)],
            "O titã ainda lembra do próprio nome. Uma palavra sua pode devolver o homem, ou apagar os dois.",
            new("Devolver o nome", "Você vai dizer o nome dele no meio da luta.", new("Enfrente Astério, o Titã de Ferro", "boss:mundial", 1), "Ele parou com a mão no ar e olhou para o lago. Depois a armadura se lembrou por ele.", "tale_nome"),
            new("Apagar o nome", "Sem nome, não há quem volte.", new("Queime o remo: use Meteoro 20 vezes", "skill:meteor", 20), "O titã continua vindo. Mas agora ninguém, nem ele, sabe de quem era aquele rosto.", "tale_vazio")),
        new("dark_mage", "O Banquete Frio", "No castelo do leste, a mesa está posta há cem anos. Ninguém se levantou para fugir.",
            [new("Encontre a mesa atrás do castelo do leste", "go:494,200", 1), new("Devolva ao chão 12 esqueletos convidados", "skeleton", 12)],
            "Eles não fugiram porque foram convidados a morrer. Quem serviu o vinho foi o rei, e a alma dele pede um lugar.",
            new("Sentar o rei à mesa", "Os mortos decidem o que fazer com ele.", new("Traga a guarda do rei: 8 cavaleiros amaldiçoados", "cursed_knight", 8), "Ninguém falou. Serviram o rei por último, da mesma jarra.", "tale_copeiro"),
            new("Prender o rei no Grimório", "Ele serve a você, como os outros serviram a ele.", new("Use Erguer Mortos 15 vezes", "skill:raise_dead", 15), "À noite, o Grimório pede vinho. Você finge que não escuta.", "tale_dono")),
    }.ToDictionary(t => t.Cls);
    // sem ler Tales aqui: a ordem de criação entre arquivos não é garantida (WorldV73Tests confere se os dois combinam)
    private static TitleDef TaleTitle(string cls, string side, string id, string name, string tale) => new(id, name, $"Termine a história da sua classe: {tale}", c => c.Cls == cls && c.Tale >= 5 && c.TaleSide == side);
    private static TitleDef[] TaleTitles =>
    [
        TaleTitle("warrior", "a", "tale_verdade", "Quem Disse a Verdade", "O Casaco no Trigal"), TaleTitle("warrior", "b", "tale_segredo", "Guarda-Segredo", "O Casaco no Trigal"),
        TaleTitle("archer", "a", "tale_fim", "Fim da Vigília", "Trezentas e Doze Noites"), TaleTitle("archer", "b", "tale_313", "A Noite 313", "Trezentas e Doze Noites"),
        TaleTitle("mage", "a", "tale_nome", "Quem Chamou Astério", "O Nome no Remo"), TaleTitle("mage", "b", "tale_vazio", "Apagador de Nomes", "O Nome no Remo"),
        TaleTitle("dark_mage", "a", "tale_copeiro", "Copeiro dos Mortos", "O Banquete Frio"), TaleTitle("dark_mage", "b", "tale_dono", "Dono do Rei", "O Banquete Frio"),
    ];

    // Catedral Submersa
    private static Item[] CathedralItems =>
    [
        new("badalo_partido", "Badalo Partido", "🔔", Slot.Weapon, 4, 4, 14, 39, 0, 45, 2350, "#8fb8b0", "#3f5a5a", "#c9b27a", "leech", "Cura 6% do dano causado"),
        new("batina_encharcada", "Batina Encharcada", "⛪", Slot.Armor, 4, 4, 14, 3, 42, 118, 2200, "#22363a", "#48636a", "#c9b27a", "thorns", "Devolve 30% do golpe recebido"),
        new("luvas_cera", "Luvas de Cera", "🕯️", Slot.Gloves, 4, 4, 13, 11, 15, 38, 1950, "#5a5140", "#8a7c5c", "#ffe2a0", "haste", "Técnicas recarregam 8% mais rápido"),
        new("veu_afogado", "Véu Afogado", "🌊", Slot.Cloak, 4, 4, 14, 11, 18, 88, 2100, "#1d4048", "#1d4048", "#9fd8d0", "king", "+8% de crítico"),
    ];
    public static readonly string[] CathedralLoot = ["badalo_partido", "batina_encharcada", "luvas_cera", "veu_afogado"];
}
