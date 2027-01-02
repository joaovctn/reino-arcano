namespace ReinoArcano.Api.World;

/// <summary>Lendário: enquanto vestido, muda UMA técnica. Echo = o golpe repete com essa fração da força.</summary>
public record LegendDef(string Perk, string Cls, string Skill, string Name, string Text, double Mult = 1, double Cd = 1, double Echo = 0, int Targets = 0, string? Fx = null);
public record TrialStep(string Text, string Goal, int Count);
/// <summary>Missão de classe: três passos, uma arma lendária e um título.</summary>
public record TrialDef(string Cls, string Name, string Intro, TrialStep[] Steps, string Item, string Title);
public record SecretDef(string Id, string Name, double X, double Z, string Hint, string Text);
public record TitleDef(string Id, string Name, string Text, Func<Character, bool> Has);

// Conteúdo da v68: Picos Gelados, lendários, missões de classe, segredos, títulos e gestos.
public static partial class Data
{
    public const double PostX = -521, PostZ = -407, PostR = 16; public const int FrostLv = 14, TrialLv = 10;
    public static bool InPost(double x, double z) => (x - PostX) * (x - PostX) + (z - PostZ) * (z - PostZ) < PostR * PostR;

    private static Species[] FrostMobs => // propriedade: a ordem de criação entre arquivos não é garantida
    [
        new("necro", "Necromante Sombrio", 16, 1600, 46, 4.6, 175, 72, false, 28, 66, .6), new("troll", "Troll de Gelo", 18, 2050, 55, 4.8, 215, 86, false, 26, 66, 1.2), new("gargoyle", "Gárgula de Basalto", 19, 1950, 58, 6.2, 235, 94, false, 30, 70, .9),
    ];
    private static Camp[] FrostCamps =>
    [
        new("necros", -430, -512, 24, "necro", 6, 24), new("trolls", -392, -606, 26, "troll", 6, 26), new("gargulas", -385, -712, 30, "gargoyle", 6, 26),
        new("glacius", -522, -782, 5, "troll", 1, 210, "Glacius, Titã de Borealis", 13, 2.0, 20),
    ];
    private static Item[] FrostItems =>
    [
        new("arma_gelo", "Presa de Gelo Negro", "🧊", Slot.Weapon, 4, 4, 16, 43, 0, 35, 2600, "#7dd3fc", "#26384a", "#c9e8f5", "haste", "Técnicas recarregam 8% mais rápido"),
        new("couraca_troll", "Couro de Troll", "🧥", Slot.Armor, 4, 4, 17, 0, 46, 130, 2500, "#3b4a52", "#5d6f78", "#c9e8f5", "thorns", "Devolve 30% do golpe recebido"),
        new("luvas_basalto", "Garras de Basalto", "🧤", Slot.Gloves, 4, 4, 18, 13, 17, 45, 2300, "#2b2f36", "#454b55", "#c89b3c", "haste", "Técnicas recarregam 8% mais rápido"),
        new("manto_nevasca", "Manto da Nevasca", "🌨️", Slot.Cloak, 4, 4, 16, 11, 20, 95, 2400, "#8fb3c7", "#8fb3c7", "#e8f4fa", "king", "+8% de crítico"),
        // lendários das missões de classe
        new("leg_juramento", "O Juramento", "🗡️", Slot.Weapon, 4, 5, 10, 34, 0, 45, 3200, "#ff8a3a", "#6b2a1a", "#ffd36b", "leg_juramento", "Corte Pesado acerta de novo, com 60% da força"),
        new("leg_ultima", "Última Flecha", "🏹", Slot.Weapon, 4, 5, 10, 34, 0, 30, 3200, "#a9c45a", "#3d4a22", "#ffd36b", "leg_ultima", "Flecha Perfurante volta e acerta de novo, com 70% da força"),
        new("leg_cometa", "Cometa Preso", "☄️", Slot.Weapon, 4, 5, 10, 34, 0, 30, 3200, "#7dd3fc", "#22405a", "#ffd36b", "leg_cometa", "O Meteoro vira cometa: congela e causa 25% mais dano"),
        new("leg_nome", "O Nome Esquecido", "📖", Slot.Weapon, 4, 5, 10, 34, 0, 35, 3200, "#8a35e0", "#2a1540", "#ffd36b", "leg_nome", "Drenar Almas amaldiçoa e pega mais 6 alvos"),
        // lendários de Glacius (e, raramente, de presas dos Picos)
        new("leg_urso", "Coração de Urso", "🐻", Slot.Armor, 4, 5, 18, 4, 48, 140, 4200, "#6b4a2b", "#8a6a45", "#ffd36b", "leg_urso", "Investida Heroica recarrega 30% mais rápido e enfraquece quem atinge"),
        new("leg_geada", "Dedos de Geada", "❄️", Slot.Gloves, 4, 5, 18, 15, 18, 45, 4200, "#c9e8f5", "#6f93a8", "#ffd36b", "leg_geada", "Tiro Rápido congela o alvo"),
        new("leg_tempestade", "Véu da Tempestade", "🌩️", Slot.Cloak, 4, 5, 18, 13, 20, 90, 4200, "#2b3a66", "#2b3a66", "#ffd36b", "leg_tempestade", "Relâmpago expõe: o alvo leva 20% a mais"),
        new("leg_coveiro", "Mãos do Coveiro", "⚰️", Slot.Gloves, 4, 5, 18, 15, 18, 50, 4200, "#3a3344", "#5a4f66", "#ffd36b", "leg_coveiro", "Seus esqueletos batem 40% mais forte e fazem sangrar"),
    ];
    public static readonly Dictionary<string, LegendDef> Legends = new LegendDef[]
    {
        new("leg_juramento", "warrior", "heavy_cleave", "O Juramento", "Corte Pesado acerta de novo, com 60% da força", Echo: .6), new("leg_urso", "warrior", "heroic_charge", "Coração de Urso", "Investida Heroica recarrega 30% mais rápido e enfraquece", Cd: .7, Fx: "weak"),
        new("leg_ultima", "archer", "piercing_arrow", "Última Flecha", "Flecha Perfurante volta, com 70% da força", Echo: .7), new("leg_geada", "archer", "rapid_shot", "Dedos de Geada", "Tiro Rápido congela o alvo", Fx: "chill"),
        new("leg_cometa", "mage", "meteor", "Cometa Preso", "O Meteoro congela e causa 25% mais dano", Mult: 1.25, Fx: "chill"), new("leg_tempestade", "mage", "storm", "Véu da Tempestade", "Relâmpago expõe o alvo", Fx: "expose"),
        new("leg_nome", "dark_mage", "soul_drain", "O Nome Esquecido", "Drenar Almas amaldiçoa e pega mais 6 alvos", Targets: 6, Fx: "curse"), new("leg_coveiro", "dark_mage", "raise_dead", "Mãos do Coveiro", "Esqueletos 40% mais fortes, que fazem sangrar", Mult: 1.4, Fx: "bleed"),
    }.Concat(KingLegends).Concat(SkyLegends).ToDictionary(l => l.Perk);
    public static readonly Dictionary<string, string> LegendOfBoss = new() { ["warrior"] = "leg_urso", ["archer"] = "leg_geada", ["mage"] = "leg_tempestade", ["dark_mage"] = "leg_coveiro" };

    public static readonly Dictionary<string, TrialDef> Trials = new TrialDef[]
    {
        new("warrior", "O Juramento do Escudo", "Todo guerreiro jura uma vez. Primeiro com os braços, depois com a coragem.", [new("Apare 8 golpes", "parry", 8), new("Derrube 6 escudeiros", "job:escudeiro", 6), new("Vença Krag, o Rei Goblin", "boss:krag", 1)], "leg_juramento", "jurado"),
        new("archer", "A Flecha que Falta", "Faltou uma flecha no dia em que o rei caiu. Encontre a mão que não erra.", [new("Use Flecha Perfurante 25 vezes", "skill:piercing_arrow", 25), new("Derrube 6 atiradores", "job:atirador", 6), new("Vença uma caçada de elite", "hunt", 1)], "leg_ultima", "ultima_mao"),
        new("mage", "A Página Queimada", "Uma página do Grimório foi arrancada. O fogo que a queimou ainda não se apagou.", [new("Use Meteoro 25 vezes", "skill:meteor", 25), new("Derrube 6 curandeiros", "job:curandeiro", 6), new("Colha 8 ervas para a tinta", "mat:erva", 8)], "leg_cometa", "guardiao_pagina"),
        new("dark_mage", "O Nome do Morto", "Alguém enterrado em Valdória não tem nome. Só quem fala com os mortos pode devolvê-lo.", [new("Use Drenar Almas 25 vezes", "skill:soul_drain", 25), new("Derrube 10 esqueletos", "skeleton", 10), new("Vença Malakor", "boss:malakor", 1)], "leg_nome", "voz_dos_mortos"),
    }.ToDictionary(t => t.Cls);

    public static readonly SecretDef[] Secrets =
    [
        new("lago", "O Barqueiro", -238, 232, "Na margem leste do lago, onde o sol nasce primeiro.", "Um remo partido e um nome riscado: Asterio. Antes de ser titã, ele atravessava gente."),
        new("vigia", "A Última Vigia", 0, -338, "Atrás das ruínas que olham para o norte.", "Marcas de unha na pedra, uma por noite. São trezentas e doze."),
        new("leste", "O Banquete Frio", 494, 200, "Nas costas do castelo do leste.", "A mesa ainda está posta. Ninguém se levantou para fugir."),
        new("ruinas", "O Trono Rachado", -556, -452, "Onde a estrada do norte acaba em muralhas quebradas.", "O trono de Malakor, antes da cripta. Ele se sentou aqui como homem."),
        new("trigo", "O Espantalho", 105, 240, "No meio do trigo, ao sul da cidade.", "O casaco é de guarda real. Alguém desertou para plantar."),
        new("cinzas", "Pegadas na Cinza", -470, 500, "Na beira da terra que arde, a sudoeste.", "Pegadas de criança entram na cinza. As que saem são grandes."),
        new("areia", "O Poço Seco", 690, 24, "No coração da areia rubra.", "No fundo do poço há moedas de um rei que nunca existiu."),
        new("floresta", "A Árvore que Escuta", 560, -540, "Entre os troncos mais velhos, a nordeste.", "Encoste o ouvido. Ela repete a última frase que alguém disse aqui: não olhe para trás."),
        new("pantano", "A Lanterna Submersa", 500, 500, "Uma luz no lodo, a sudeste.", "A lanterna continua acesa debaixo da água. O pavio é novo."),
        new("nascente", "A Nascente", -664, -500, "Siga o rio do oeste até ele ficar estreito e frio.", "A água sai quente da rocha. Embaixo do gelo, algo respira."),
        new("sul", "O Marco do Sul", 95, 668, "Onde a estrada do sul desiste.", "O marco diz a distância até Valdória e até outro lugar. O segundo nome foi apagado."),
        new("cume", "O Sino Sem Badalo", -590, -800, "No alto, depois do Titã de gelo.", "O sino toca sozinho quando alguém morre na cidade. Está tocando baixinho."),
    ];

    public static readonly TitleDef[] Titles =
    [
        new("jurado", "o Jurado", "Termine a missão do guerreiro", c => c.Trial >= 4 && c.Cls == "warrior"), new("ultima_mao", "Mão que Não Erra", "Termine a missão do arqueiro", c => c.Trial >= 4 && c.Cls == "archer"),
        new("guardiao_pagina", "Guardião da Página", "Termine a missão do mago", c => c.Trial >= 4 && c.Cls == "mage"), new("voz_dos_mortos", "Voz dos Mortos", "Termine a missão do necromante", c => c.Trial >= 4 && c.Cls == "dark_mage"),
        new("quebra_gelo", "Quebra-Gelo", "Derrote Glacius", c => c.Deeds.GetValueOrDefault("glacius") >= 1), new("mata_titas", "Mata-Titãs", "Ajude a derrubar Astério 3 vezes", c => c.Deeds.GetValueOrDefault("mundial") >= 3),
        new("caca_presas", "Caça-Presas", "Vença 5 caçadas de elite", c => c.Hunts >= 5), new("muralha", "Muralha Viva", "Apare 100 golpes", c => c.Deeds.GetValueOrDefault("parry") >= 100),
        new("maestro", "Maestro", "Descubra os 15 combos", c => c.Combos.Count >= 15), new("elo", "Elo de Ferro", "Solte 10 golpes finais em grupo", c => c.Deeds.GetValueOrDefault("final") >= 10),
        new("gladiador", "Gladiador", "Vença 20 lutas na arena", c => c.ArenaW >= 20), new("andarilho", "Andarilho", "Encontre 6 segredos", c => c.Secrets.Count >= 6), new("memoria", "Memória do Reino", "Encontre os 12 segredos", c => c.Secrets.Count >= 12),
        new("veterano", "Veterano", "Chegue ao nível 20", c => c.Level >= 20), new("matador", "Matador de Reis", "Derrote 25 chefes", c => c.Bosses >= 25),
        new("escudo_valdoria", "Escudo de Valdória", "Chegue ao último posto da Vigília", c => FacRank(c.Rep.GetValueOrDefault("vigilia")) >= 4), new("voz_cinza", "Voz da Cinza", "Chegue ao último posto da Ordem da Cinza", c => FacRank(c.Rep.GetValueOrDefault("cinza")) >= 4), new("senhor_trilha", "Senhor da Trilha", "Chegue ao último posto dos Irmãos da Trilha", c => FacRank(c.Rep.GetValueOrDefault("trilha")) >= 4),
        new("colecionador", "Colecionador de Feitos", "Complete 10 conquistas", c => c.Ach.Count >= 10), new("inteiro", "o Completo", "Complete 25 conquistas", c => c.Ach.Count >= 25),
        new("fundo", "Quem Voltou do Fundo", "Chegue ao andar 15 do Abismo", c => c.Abyss >= 15), new("rei_abismo", "Rei do Abismo", "Termine uma semana em 1º no Abismo", c => c.Deeds.GetValueOrDefault("rei_abismo") >= 1), new("prestativo", "Mão Amiga", "Ajude em 10 eventos do mapa", c => c.Deeds.GetValueOrDefault("evento") >= 10),
        new("campeao", "Campeão da Arena", "Termine uma temporada da arena em 1º", c => c.Deeds.GetValueOrDefault("campeao") >= 1), new("podio", "Sangue no Pódio", "Termine uma temporada da arena em 2º ou 3º", c => c.Deeds.GetValueOrDefault("podio") >= 1),
        new("heroico", "o Heroico", "Vença 10 masmorras heroicas", c => c.Deeds.GetValueOrDefault("heroi") >= 10), new("sineiro", "Quem Calou o Sino", "Vença a Catedral no modo heroico", c => c.Deeds.GetValueOrDefault("hero_catedral") >= 1),
        .. TaleTitles, .. SwampTitles, .. SkyTitles, .. WildTitles, .. RuinTitles, .. CarcassTitles, .. ValeTitles, .. RaidTitles, .. RegionTitles, .. PvpTitles,
    ];
    public const int Gestures = 8;
}
