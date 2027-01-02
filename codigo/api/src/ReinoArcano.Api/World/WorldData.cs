namespace ReinoArcano.Api.World;

// Os números do mundo online. Só o servidor decide com eles; o jogo recebe uma cópia para desenhar a interface.
// Mudou aqui, mudou para todos na hora do deploy — ninguém precisa atualizar o jogo.

public enum Slot { Weapon, Armor, Gloves, Cloak, Legs, Boots }

/// <param name="Mult">dano de UM acerto, em relação ao ataque do personagem</param>
/// <param name="Ticks">quantas vezes o mesmo alvo pode ser atingido por um único lançamento</param>
/// <param name="Window">segundos depois do lançamento em que os acertos ainda valem (flecha voando, poço aberto…)</param>
public record Skill(string Id, string Cls, double Mult, double Cd, double Cost, double Gain, double Range, int Targets, int Ticks = 1, double Window = 1.2, double Stun = 0, double Slow = 0, double Heal = 0, double Leech = 0, string? Buff = null, double BuffT = 0);
public record Species(string Id, string Name, int Lv, double Hp, double Dmg, double Speed, int Xp, int Gold, bool Passive, double AggroR, double LeashR, double Radius = .6);
public record Camp(string Id, double X, double Z, double R, string Mob, int Count, double RespawnS, string? BossName = null, double HpMul = 1, double Scale = 1, int Lv = 0);
public record Item(string Id, string Name, string Icon, Slot Slot, int Tier, int Rar, int Lv, int Atk, int Def, int Hp, int Price, string Color, string Plate, string Trim, string? Perk = null, string? PerkText = null);
public record Quest(string Id, string Name, string Text, string Mob, int Count, int Xp, int Gold, string? Item = null, int Chapter = 1, int MinLv = 1);
/// <summary>Escolha da história: muda a cidade para todos, pela maioria dos votos.</summary>
public record Choice(string A, string AText, string B, string BText);
/// <summary>Caminho de evolução: ao chegar no nível 2 de uma técnica, o jogador escolhe "a" ou "b".</summary>
public record PathDef(string Skill, string Key, string Name, string Text, double Mult = 1, double Cd = 1, double Cost = 1, int Targets = 0, double Stun = 0, double Leech = 0, double Heal = 0, double BuffT = 0, string? Fx = null, double Range = 0, double Dot = 1, double Spread = 0);
/// <summary>Forma mestre: vem sozinha no nível 4 da técnica, para quem já escolheu um caminho. Fx = efeito a mais; Exec = dano dobrado em quem tem menos de 35% da vida; Fade = força dos golpes seguintes.</summary>
public record MasterDef(string Skill, string Name, string Text, double Mult = 1, int Ticks = 0, int Targets = 0, string? Fx = null, bool Exec = false, double Fade = 1, double Window = 0, double Dot = 1);
public record ClassDef(string Id, double HpMul, double DmgMul, double Def, double Crit, double Regen, double Leech);

public record Node(double X, double Z, string Kind);
public record Recipe(string Id, string Name, string Icon, Dictionary<string, int> Cost, int Gold, string? Item = null) { public string Job { get; init; } = ""; public int Need { get; init; } = 1; public int Pts { get; init; } = 1; public bool Top { get; init; } } // Top: receita de topo (WorldData.Forja.cs)

public static partial class Data
{
    public const double SafeR = 68, Edge = 940, SpawnX = 0, SpawnZ = 14, View = 95;
    public const int MaxLevel = 100, BagSize = 24, MaxPlayers = 60, MaxPotions = 20;

    public static readonly Dictionary<string, ClassDef> Classes = new ClassDef[]
    {
        new("mage", 1.0, 1.15, 0, .05, 1.2, 0), new("warrior", 1.35, 1.12, 12, .08, 1.0, .04),
        new("archer", .95, 1.10, 0, .20, 1.65, 0), new("dark_mage", 1.02, 1.12, 0, .10, 1.25, .10),
    }.ToDictionary(c => c.Id);

    public static readonly Dictionary<string, Skill> Skills = new Skill[]
    {
        // guerreiro
        new("basic_sword", "warrior", 1.05, .34, 0, 8, 5.5, 6), new("heavy_cleave", "warrior", 1.65, 1.4, 0, 18, 7.5, 8),
        new("heroic_charge", "warrior", 1.85, 4.5, 15, 0, 17, 8, Stun: 1.4), new("whirlwind", "warrior", 1.15, 5.5, 25, 0, 11, 12, 2, 1.4),
        new("shield_wall", "warrior", 0, 9, 20, 0, 0, 0, Buff: "wall", BuffT: 5), new("seismic_slam", "warrior", 3.1, 8, 35, 0, 18, 12),
        new("war_flame_blade", "warrior", 2.45, 5, 20, 0, 15, 8), new("war_war_cry", "warrior", .9, 9.5, 0, 35, 12, 12, Stun: 1.6, Heal: .2, Buff: "rage", BuffT: 8),
        new("war_judgment", "warrior", 6.4, 32, 45, 0, 26, 14, 1, 1.8, Stun: 1.6), new("war_titan", "warrior", 3.6, 48, 55, 0, 32, 16, 3, 4.2, Stun: .8),
        // arqueiro
        new("basic_arrow", "archer", .95, .55, 0, 6, 44, 1, 1, 2), new("rapid_shot", "archer", .80, .9, 6, 0, 44, 3, 3, 2),
        new("piercing_arrow", "archer", 2.25, 3.8, 18, 0, 60, 12, 1, 2), new("arrow_rain", "archer", .87, 6.5, 28, 0, 50, 12, 3, 2),
        new("evasive_leap", "archer", 1.35, 5.5, 16, 0, 30, 10, 1, 4.8, Slow: 3), new("eagle_eye", "archer", 0, 12, 22, 0, 0, 0, Buff: "eagle", BuffT: 7),
        new("arc_poison_arrow", "archer", 2.1, 4.2, 14, 0, 44, 1, 1, 2, Slow: 3), new("arc_wind_step", "archer", .87, 7, 0, 2, 44, 5, 2, 2),
        new("arc_hunt", "archer", 1.15, 32, 40, 0, 52, 12, 6, 4.5), new("arc_dragon", "archer", 2.5, 48, 55, 0, 56, 14, 4, 4.6),
        // mago das trevas
        new("basic_shadow", "dark_mage", 1.0, .60, 0, 5, 42, 1, 1, 2), new("shadow_lance", "dark_mage", 1.6, 1.2, 10, 0, 46, 1, 1, 2, Slow: 3),
        new("soul_drain", "dark_mage", 1.9, 3.8, 18, 0, 20, 8, Leech: .35), new("raise_dead", "dark_mage", .35, 10, 30, 0, 60, 60, 60, 34),
        new("abyss_pit", "dark_mage", .60, 7.5, 26, 0, 50, 10, 9, 7), new("shadow_nova", "dark_mage", 3.0, 8.5, 34, 0, 19, 14, Slow: 3.5),
        new("dk_abyss_chains", "dark_mage", 1.95, 6.5, 22, 0, 15, 12, Stun: 2.2), new("dk_necro_pact", "dark_mage", .35, 11, 15, 0, 60, 30, 30, 34, Heal: .4), // o esqueleto do pacto batia sem causar dano nenhum
        new("dk_reaper", "dark_mage", 3.2, 32, 45, 0, 24, 14, 2, 2.4, Leech: .15), new("dk_gate", "dark_mage", 2.0, 48, 55, 0, 38, 16, 5, 4.8, Slow: 3),
        // mago arcano: os mesmos feitiços do jogo, com o dano decidido aqui
        new("slash", "mage", 1.7, .6, 6, 0, 60, 6), new("meteor", "mage", 2.8, 2.6, 26, 0, 90, 12, 1, 4), new("wave", "mage", 1.6, 1.8, 16, 0, 32, 14, 1, 2),
        new("basic_arcane", "mage", 1.0, .55, 0, 7, 40, 1, 1, 2),
        new("storm", "mage", .55, .30, 3, 0, 90, 4, 1, 1), new("quake", "mage", 2.0, 5, 24, 0, 45, 14, 2, 4, Stun: 1), new("tornado", "mage", .45, 6, 24, 0, 70, 10, 6, 7),
        new("ice", "mage", .35, .30, 2, 0, 40, 8, 2, 1.2, Slow: 2), new("roots", "mage", .8, 6, 18, 0, 60, 10, 2, 5, Stun: 2.5), new("arcane", "mage", 1.0, .9, 8, 0, 70, 10, 3, 5),
        // a escola de Terra, o Horizonte e o Teleporte contavam todos como "arcane": agora cada um tem dano, recarga e evolução próprios
        new("pillar", "mage", 2.3, 4, 22, 0, 60, 8, 1, 2, Stun: .8), new("spikes", "mage", 1.9, 3.5, 18, 0, 26, 10, 1, 2, Slow: 2), new("rockfall", "mage", .75, 6, 28, 0, 70, 8, 5, 4),
        new("horizon", "mage", 4.4, 15, 45, 0, 90, 12, 1, 2), new("blink", "mage", 0, 3, 14, 0, 0, 0), new("cataclysm", "mage", 1.3, 32, 50, 0, 80, 14, 5, 5), new("singularity", "mage", 1.65, 48, 60, 0, 80, 16, 6, 5.2),
        new("heal", "mage", 0, 14, 30, 0, 0, 0, Heal: .28), new("shield", "mage", 0, 11, 20, 0, 0, 0, Buff: "ward", BuffT: 3.5), // cura alcança o grupo; escudo corta o dano à metade
    }.ToDictionary(s => s.Id);

    public static readonly Species[] Mobs =
    [
        .. OldMobs, .. FrostMobs, .. SwampMobs, .. SkyMobs,
    ];
    private static Species[] OldMobs =>
    [
        new("wolf", "Lobo Cinzento", 1, 58, 7, 6.4, 14, 6, true, 12, 48), new("boar", "Javali Selvagem", 2, 84, 9, 5.8, 20, 8, true, 12, 48, .8),
        new("acid_slime", "Gosma Ácida", 3, 100, 10, 4.4, 26, 10, true, 13, 45, .8), new("goblin", "Goblin Saqueador", 4, 160, 13, 6.0, 34, 14, false, 20, 55),
        new("bandit", "Bandido da Estrada", 6, 245, 16, 5.8, 48, 20, false, 22, 58), new("skeleton", "Esqueleto Guerreiro", 8, 330, 19, 5.6, 64, 26, false, 23, 60),
        new("spider", "Aranha Sombria", 10, 420, 22, 6.4, 82, 34, false, 24, 62, .9), new("orc", "Orc Brutamontes", 12, 600, 27, 5.2, 110, 46, false, 26, 65, 1),
        new("cursed_knight", "Cavaleiro Amaldiçoado", 15, 850, 33, 5.2, 150, 62, false, 28, 68, .8),
    ];
    public static readonly Dictionary<string, Species> MobById = Mobs.Append(new("minotaur", "Minotauro de Tarkan", 14, 700, 30, 5.0, 160, 70, false, 34, 60, 1.1)).Concat(DeepMobs).Concat(CarcassMobs).Concat(RaidMobs).Concat(SkyBoss).Concat(NightMobs).Concat(RideMobs).ToDictionary(m => m.Id); // o minotauro só vem como chefe mundial: fora dos contratos
    // Monstro solto no mundo, do nível 4 em diante: mais vida e golpe mais pesado. Chefes, cripta e invasão têm a conta deles.
    // Antes, três do seu nível tiravam uns 10% da vida de quem nem desviava.
    public static double WildHp(int lv) => lv < 4 ? 1 : 1.25 + .015 * (lv - 4);
    public static double WildDmg(int lv) => lv < 4 ? 1.15 : Math.Min(1.85, 1.4 + .06 * (lv - 4));
    public static readonly (double X, double Z)[] TitanSpots = [(120, -70), (-125, 95), (60, 175)];

    // coleta e fabricação
    public const int MatMax = 999;
    public static readonly Dictionary<string, (string Name, string Icon)> Mats = new Dictionary<string, (string Name, string Icon)> { ["ferro"] = ("minério", "🪨"), ["erva"] = ("ervas", "🌿"), ["madeira"] = ("madeira", "🪵"), ["pedra"] = ("pedra de forja", "🔶"), ["essencia"] = ("essência", "✨") }.Concat(MatDefs.Select(m => KeyValuePair.Create(m.Id, (m.Name, m.Icon)))).ToDictionary(m => m.Key, m => m.Value); // v169: mais os materiais de monstro e os núcleos (WorldData.Forja.cs)
    public static readonly Node[] Nodes =
    [
        new(68, 38, "ferro"), new(-74, 48, "erva"), new(84, -42, "ferro"), new(-68, -66, "erva"), new(42, 95, "erva"), new(-48, 108, "ferro"), new(74, 74, "madeira"), new(-88, -20, "madeira"), new(-30, 82, "madeira"), new(56, -78, "madeira"),
        new(148, 65, "erva"), new(175, -55, "ferro"), new(-155, 75, "ferro"), new(-165, -85, "erva"), new(120, 165, "ferro"), new(-110, 175, "erva"), new(140, 105, "madeira"), new(-140, -120, "madeira"), new(-60, 160, "madeira"),
        new(-240, -220, "ferro"), new(-280, -180, "erva"), new(260, -240, "ferro"), new(295, -195, "erva"), new(240, 262, "ferro"), new(210, -170, "madeira"), new(-230, -130, "madeira"),
    ];
    private static Recipe[] BaseRecipes => // v169: a lista completa (com as receitas de topo) é Data.Recipes, em WorldData.Forja.cs
    [
        new("hp", "2 Poções de Vida", "🧪", new() { ["erva"] = 3 }, 0) { Job = "alquimista" }, new("mp", "2 Poções de Mana", "💧", new() { ["erva"] = 2, ["madeira"] = 1 }, 0) { Job = "alquimista" },
        new("pedra", "Pedra de Forja", "🔶", new() { ["ferro"] = 6, ["madeira"] = 3 }, 40) { Job = "ferreiro", Pts = 2 }, new("manto_folhas", "", "", new() { ["erva"] = 12, ["madeira"] = 6 }, 80, "manto_folhas") { Job = "joalheiro", Pts = 4 },
        new("arma_artesao", "", "", new() { ["ferro"] = 14, ["madeira"] = 8 }, 180, "arma_artesao") { Job = "ferreiro", Pts = 6 }, new("couraca_artesao", "", "", new() { ["ferro"] = 18, ["madeira"] = 6, ["erva"] = 4 }, 220, "couraca_artesao") { Job = "ferreiro", Pts = 7 }, .. JobRecipes, .. LegRecipes,
    ];
    // colunas da Cripta (as mesmas de src/online/crypt.js)
    public static readonly (double X, double Z)[] CryptColumns = Enumerable.Range(0, 9).SelectMany(i => new[] { (CryptX - 31, CryptZ - 6 + i * 14), (CryptX + 3, CryptZ - 6 + i * 14.0) }).ToArray();

    // mesmos lugares do mapa offline (src/world/mobs_mmo_calc.js), com mais monstros: agora são vários jogadores
    public static readonly Camp[] Camps =
    [
        .. OldCamps, .. FrostCamps, .. SwampCamps, .. SkyCamps, .. DummyCamps,
    ];
    private static Camp[] OldCamps =>
    [
        new("lobos", 0, 98, 24, "wolf", 8, 12), new("javalis", 98, 24, 22, "boar", 6, 14), new("gosmas", -98, 18, 20, "acid_slime", 6, 14),
        new("goblins", 18, -110, 26, "goblin", 8, 16), new("bandidos", 165, 145, 28, "bandit", 6, 18), new("cripta", -185, 160, 30, "skeleton", 7, 18),
        new("aranhas", -210, -175, 30, "spider", 6, 20), new("orcs", 245, -210, 34, "orc", 6, 22), new("amaldicoados", -285, 395, 30, "cursed_knight", 5, 25),
        new("krag", 26, -245, 6, "orc", 1, 120, "Krag, Rei Goblin", 9, 1.85, 8), new("malakor", -360, 360, 6, "cursed_knight", 1, 180, "Malakor, Senhor da Cripta", 11, 1.9, 16),
    ];

    public static readonly Dictionary<string, Item> Items = new Item[]
    {
        new("arma_ferro", "Arma de Ferro", "⚔️", Slot.Weapon, 1, 1, 2, 7, 0, 0, 90, "#8b93a3", "#8b93a3", "#a8895a"),
        new("arma_runica", "Arma Rúnica", "🗡️", Slot.Weapon, 3, 3, 7, 20, 0, 0, 520, "#6d8fd6", "#6d8fd6", "#e5b94c", "flame3", "O terceiro golpe básico incendeia"),
        new("manto_lobo", "Manto do Lobo", "🐺", Slot.Cloak, 1, 1, 1, 0, 3, 18, 60, "#4a4640", "#4a4640", "#a8895a", "swift", "Recupera fôlego 40% mais rápido"),
        new("gibao_couro", "Gibão de Couro", "🦺", Slot.Armor, 1, 1, 3, 0, 9, 25, 120, "#4b3322", "#5a4632", "#a8895a"),
        new("couraca_aco", "Couraça de Aço", "🛡️", Slot.Armor, 3, 3, 8, 0, 24, 70, 640, "#3a4150", "#59606e", "#e5b94c", "thorns", "Devolve 30% do golpe recebido"),
        new("manoplas", "Manoplas do Vigia", "🧤", Slot.Gloves, 2, 2, 5, 4, 7, 15, 210, "#3f4654", "#4d5564", "#c89b3c", "haste", "Técnicas recarregam 8% mais rápido"),
        new("coroa_krag", "Capa Real de Krag", "👑", Slot.Cloak, 3, 4, 8, 8, 10, 60, 900, "#5c141d", "#5c141d", "#e5b94c", "king", "+8% de crítico"),
        new("lamina_malakor", "Relíquia de Malakor", "💀", Slot.Weapon, 4, 4, 14, 38, 0, 40, 2200, "#8a35e0", "#4c1d95", "#e5b94c", "leech", "Cura 6% do dano causado"),
        // só na oficina
        new("manto_folhas", "Manto de Folhas", "🍃", Slot.Cloak, 2, 2, 4, 3, 8, 40, 180, "#2f4a2a", "#2f4a2a", "#a8895a", "swift", "Recupera fôlego 40% mais rápido"),
        new("arma_artesao", "Obra do Artesão", "⚒️", Slot.Weapon, 2, 3, 5, 15, 0, 15, 320, "#a9713a", "#8b93a3", "#e5b94c", "haste", "Técnicas recarregam 8% mais rápido"),
        new("couraca_artesao", "Couraça do Artesão", "🔩", Slot.Armor, 2, 3, 6, 0, 18, 55, 380, "#5b4a3a", "#7d8593", "#c89b3c", "thorns", "Devolve 30% do golpe recebido"),
        // só na Cripta (masmorra em grupo)
        new("peitoral_ossos", "Peitoral de Ossos", "🦴", Slot.Armor, 4, 4, 10, 0, 34, 95, 1500, "#57534a", "#a39b86", "#c89b3c", "thorns", "Devolve 30% do golpe recebido"),
        new("garras_cripta", "Garras da Cripta", "🩻", Slot.Gloves, 3, 4, 10, 9, 13, 30, 1300, "#3b2f4a", "#6b5a86", "#c89b3c", "haste", "Técnicas recarregam 8% mais rápido"),
        new("veu_cripta", "Véu dos Esquecidos", "🌫️", Slot.Cloak, 4, 4, 11, 12, 14, 70, 1700, "#241a33", "#241a33", "#c084fc", "king", "+8% de crítico"),
        // só na Fornalha Profunda
        new("martelo_vulkar", "Fúria de Vulkar", "🌋", Slot.Weapon, 4, 4, 12, 32, 0, 30, 2000, "#ff7a2a", "#3a2420", "#e5b94c", "flame3", "O terceiro golpe básico incendeia"),
        new("couraca_ignea", "Couraça Ígnea", "🔥", Slot.Armor, 4, 4, 12, 4, 38, 105, 1900, "#3a2018", "#6b3420", "#ff9a3a", "thorns", "Devolve 30% do golpe recebido"),
        new("manto_brasa", "Manto de Brasa", "♨️", Slot.Cloak, 4, 4, 12, 10, 16, 80, 1800, "#4a1710", "#4a1710", "#ff9a3a", "swift", "Recupera fôlego 40% mais rápido"),
    }.Concat(FrostItems).Concat(SwampItems).Concat(SkyItems).Concat(SkyLegendItems).Concat(CarcassItems).Concat(NightItems).Concat(RuinItems).Concat(JobItems).Concat(RaidItems).Concat(CathedralItems).Concat(FacItems).Concat(LegItems).ToDictionary(i => i.Id);

    // o que cada espécie pode deixar cair (chance por morte, para cada jogador que ajudou)
    public static readonly (string Mob, string Item, double P)[] Drops = AllDrops.Where(d => !IsTop(d.Item)).ToArray(); // v169: arma e couraça de topo não caem mais prontas (WorldData.Forja.cs)
    private static (string Mob, string Item, double P)[] AllDrops =>
    [
        ("wolf", "manto_lobo", .07), ("boar", "arma_ferro", .06), ("acid_slime", "gibao_couro", .05), ("goblin", "arma_ferro", .06), ("goblin", "gibao_couro", .05),
        ("bandit", "manoplas", .05), ("skeleton", "manoplas", .06), ("skeleton", "arma_runica", .025), ("spider", "couraca_aco", .025), ("orc", "arma_runica", .04), ("cursed_knight", "couraca_aco", .05),
        ("necro", "manto_nevasca", .03), ("necro", "arma_gelo", .02), ("troll", "couraca_troll", .035), ("gargoyle", "luvas_basalto", .035), ("gargoyle", "arma_gelo", .02), .. SwampDrops, .. SkyDrops,
    ];
    public static readonly Dictionary<string, string> BossDrop = new() { ["krag"] = "coroa_krag", ["malakor"] = "lamina_malakor", ["glacius"] = "arma_gelo", ["morvane"] = "presa_hidra", ["azhurel"] = "arma_ultimo_ceu" };

    public static readonly Quest[] Quests =
    [
        new("lobos", "Uivos no campo", "Os lobos cercaram a estrada ao sul da cidade. Abata 8 lobos e volte aqui.", "wolf", 8, 90, 60, "manto_lobo"),
        new("gosmas", "O poço contaminado", "Gosmas ácidas envenenam a água a oeste. Destrua 8 delas.", "acid_slime", 8, 170, 90, "arma_ferro"),
        new("goblins", "Tambores ao norte", "Os goblins se armam ao norte. Elimine 10 saqueadores.", "goblin", 10, 320, 150, "gibao_couro"),
        new("krag", "O rei sem coroa", "Krag, o Rei Goblin, comanda o ataque. Reúna aliados e derrube-o.", "boss:krag", 1, 700, 400, "arma_runica"),
        new("cripta", "Os que não descansam", "A cripta a sudoeste se abriu. Mande 12 esqueletos de volta à terra.", "skeleton", 12, 900, 450, "couraca_aco"),
        new("malakor", "O Senhor da Cripta", "Malakor acordou além da cripta. Só um grupo volta vivo.", "boss:malakor", 1, 2500, 1500),
        // capítulo 2 · Ferro e Cinza
        new("ferro", "A forja apagada", "Vencemos, mas as armas racharam. O ferreiro não tem mais ferro. Traga 8 minérios dos veios fora da cidade.", "mat:ferro", 8, 900, 350, Chapter: 2, MinLv: 6),
        new("vozes", "Vozes debaixo da pedra", "Desde a queda de Malakor, algo canta na Cripta. Desça com quem confiar e faça silêncio.", "run:cripta", 1, 1400, 500, Chapter: 2, MinLv: 6),
        new("refugiados", "As famílias no portão", "Duzentas pessoas fugiram dos orcs e esperam do lado de fora. Há comida para elas ou pedra para o muro, não para os dois. O conselho deixou a decisão com você.", "choice:refugiados", 1, 800, 200, Chapter: 2, MinLv: 6),
        new("orcs", "O preço da estrada", "Os orcs seguem a trilha das famílias. Corte o avanço: 12 deles.", "orc", 12, 2200, 700, Chapter: 2, MinLv: 8),
        new("fornalha", "O coração que bate embaixo", "A lava sob a montanha pulsa como um coração. O nome dele é Vulkar. Entre na Fornalha e pare essa batida.", "run:fornalha", 1, 3200, 900, "manto_brasa", 2, 9),
        // capítulo 3 · O Titã de Ferro
        new("coracao", "O que fazer com um coração", "Você trouxe o coração de Vulkar, e ele ainda queima. Os ferreiros querem a chama. A capela jura que ela cura. Só um dos dois fica com ele.", "choice:coracao", 1, 1500, 300, Chapter: 3, MinLv: 9),
        new("jurados", "Os cavaleiros sem rei", "Os amaldiçoados marcham de novo, e agora obedecem a alguém. Derrube 10 e descubra a quem.", "cursed_knight", 10, 4000, 1200, Chapter: 3, MinLv: 11),
        new("tita", "Astério", "O rei deles é o Titã de Ferro. Ele volta ao reino a cada meia hora, e um herói sozinho não basta. Lute com quem aparecer.", "boss:mundial", 1, 5000, 1800, Chapter: 3, MinLv: 11),
        new("fim", "O trono vazio", "Malakor voltou para o trono que o Titã deixou. Termine onde tudo começou.", "boss:malakor", 1, 7000, 3000, "lamina_malakor", 3, 12),
        // capítulo 4 · O Inverno que Anda
        new("inverno", "O inverno que anda", "A neve desceu dos Picos e não vai embora. No Posto da Geada, dizem que os mortos a puxam pela mão. Silencie 10 necromantes.", "necro", 10, 8000, 2200, Chapter: 4, MinLv: 14),
        new("pontes", "Quem come as pontes", "Os trolls derrubam as pontes para ninguém subir. Ou para nada descer. Derrube 10.", "troll", 10, 9500, 2600, "couraca_troll", 4, 15),
        new("vigias", "Vigias de pedra", "As gárgulas olham todas para o mesmo lado. Quebre 10 e veja para onde.", "gargoyle", 10, 11000, 3000, Chapter: 4, MinLv: 16),
        new("glacius", "O Titã de Borealis", "Glacius não ataca Valdória. Ele foge de alguma coisa. Pare-o antes que chegue ao rio.", "boss:glacius", 1, 14000, 5000, "arma_gelo", 4, 17),
        // capítulo 5 · O Sino Sem Badalo (no fim da lista: o progresso salvo é a posição)
        new("sino", "O sino sem badalo", "No alto dos Picos há um sino que toca sozinho quando alguém morre. O badalo dele está na Catedral Submersa, na mão de quem nunca parou de tocar.", "run:catedral", 1, 16000, 5500, "badalo_partido", 5, 17),
        new("heroi", "De novo, e pior", "Quem volta de uma masmorra fala mais baixo. Entre em qualquer uma no modo heroico e volte falando alto.", "run:heroica", 1, 18000, 6500, Chapter: 5, MinLv: 17),
        .. SwampQuests, .. SkyQuests, .. CarcassQuests,
    ];
    public static readonly string[] Chapters = ["Tambores ao Norte", "Ferro e Cinza", "O Titã de Ferro", "O Inverno que Anda", "O Sino Sem Badalo", "A Água que Lembra", "O Que Engoliu o Céu", "O Que Continuou Batendo"];
    public static readonly Dictionary<string, Choice> Choices = new()
    {
        ["refugiados"] = new("Abrir os portões", "As famílias acampam na cidade e o comércio cresce: a taxa do mercado cai de 5% para 2%.", "Reforçar a muralha", "As famílias seguem para o sul e o muro sobe: o portão aguenta 40% mais nas invasões."),
        ["nomes"] = new("Ler os nomes na praça", "O povo passa a tratar você como um dos seus: poções custam 30% menos para você, e ninguém mais passa sem cumprimentar. Quem fechou os portões nunca vai perdoar.", "Queimar o livro", "O conselho deve a você para sempre: forjar custa 20% menos para você. O povo abaixa a voz quando você chega."),
        ["coracao"] = new("Entregar aos ferreiros", "A forja da praça nunca mais se apaga: forjar custa 20% menos.", "Entregar à capela", "A chama vira remédio: poções custam 30% menos."),
    };
    public static readonly string[] CryptLoot = ["peitoral_ossos", "garras_cripta", "veu_cripta"];
    public static readonly string[] FurnaceLoot = ["martelo_vulkar", "couraca_ignea", "manto_brasa"];
    // usos com acerto para cada nível da técnica; no nível 2 abre a escolha de caminho
    public static readonly int[] RankAt = [30, 120, 320, 700];
    public static int Rank(int uses) => RankAt.Count(n => uses >= n) + 1;
    public static readonly double[] ForgeOdds = [1, 1, 1, .85, .7, .6, .5, .4, .3];
    public static int ForgeCost(Item i, int plus) => (30 + i.Price / 6) * (plus + 1);
    // o que cada técnica deixa no monstro; outra CLASSE aproveita e o golpe vira combo
    public static readonly Dictionary<string, string> Leaves = new() { ["ice"] = "chill", ["evasive_leap"] = "chill", ["arc_poison_arrow"] = "poison", ["shadow_lance"] = "curse", ["dk_abyss_chains"] = "curse", ["meteor"] = "burn", ["war_flame_blade"] = "burn", ["roots"] = "root" };
    public static readonly Dictionary<string, PathDef[]> Paths = new PathDef[]
    {
        new("heavy_cleave", "a", "Corte do Carrasco", "+45% de dano", 1.45), new("heavy_cleave", "b", "Corte Sangrento", "Cura 12% do dano e deixa o inimigo sangrando", Leech: .12, Fx: "bleed"),
        new("heroic_charge", "a", "Aríete", "Atordoa por mais 1,2 s", Stun: 1.2), new("heroic_charge", "b", "Passo de Guerra", "Recarrega 40% mais rápido", Cd: .6),
        new("whirlwind", "a", "Tempestade de Aço", "+35% de dano e pega mais alvos", 1.35, Targets: 6), new("whirlwind", "b", "Dança Vermelha", "Cura 10% do dano causado", Leech: .10),
        new("shield_wall", "a", "Fortaleza", "Dura mais 3 s", BuffT: 3), new("shield_wall", "b", "Segundo Fôlego", "Também cura 22% da vida", Heal: .22),
        new("seismic_slam", "a", "Falha Geológica", "+40% de dano", 1.40), new("seismic_slam", "b", "Tremor", "Atordoa por 1,8 s", .95, Stun: 1.8),
        new("rapid_shot", "a", "Rajada", "+35% de dano", 1.35), new("rapid_shot", "b", "Pontas de Víbora", "Envenena o alvo", Fx: "poison"),
        new("piercing_arrow", "a", "Estrela Cadente", "+45% de dano", 1.45, 1.1), new("piercing_arrow", "b", "Flecha em Brasa", "Incendeia quem atravessar", Fx: "burn"),
        new("arrow_rain", "a", "Dilúvio", "Mais 8 alvos e +20% de dano", 1.2, Targets: 8), new("arrow_rain", "b", "Chuva Tóxica", "Envenena a área", Fx: "poison"),
        new("evasive_leap", "a", "Gelo Negro", "Prende por 1,6 s", Stun: 1.6), new("evasive_leap", "b", "Pés Leves", "Recarrega 40% mais rápido", Cd: .6),
        new("eagle_eye", "a", "Visão do Caçador", "Dura mais 4 s", BuffT: 4), new("eagle_eye", "b", "Foco Sereno", "Recarrega 35% mais rápido", Cd: .65),
        new("shadow_lance", "a", "Lança do Vazio", "+40% de dano", 1.4), new("shadow_lance", "b", "Lança Sedenta", "Cura 25% do dano causado", Leech: .25),
        new("soul_drain", "a", "Banquete", "Cura mais 30% do dano", Leech: .30), new("soul_drain", "b", "Grito das Almas", "+40% de dano e mais alvos", 1.4, Targets: 6),
        new("raise_dead", "a", "Guarda de Ossos", "Esqueletos 50% mais fortes", 1.5), new("raise_dead", "b", "Praga Ambulante", "Os golpes deles envenenam", Fx: "poison"),
        new("abyss_pit", "a", "Fome do Abismo", "+40% de dano", 1.4), new("abyss_pit", "b", "Âncora Sombria", "Amaldiçoa quem estiver dentro", Fx: "curse"),
        new("shadow_nova", "a", "Eclipse", "+40% de dano", 1.4, 1.1), new("shadow_nova", "b", "Terror", "Atordoa por 1,6 s", Stun: 1.6),
        // as técnicas exclusivas, que não tinham caminho nenhum
        new("war_flame_blade", "a", "Aço em Brasa", "+40% de dano", 1.4), new("war_flame_blade", "b", "Línguas de Fogo", "Pega mais 6 alvos", Targets: 6),
        new("war_war_cry", "a", "Fúria Contagiante", "O reforço de ataque dura mais 4 s", BuffT: 4), new("war_war_cry", "b", "Grito de Terror", "Quem ouve causa 30% menos dano por 6 s", Fx: "weak"),
        new("arc_poison_arrow", "a", "Peçonha Forte", "O veneno causa 60% mais dano", Dot: 1.6), new("arc_poison_arrow", "b", "Contágio", "O veneno passa para quem estiver a 6 m", Spread: 6),
        new("arc_wind_step", "a", "Vendaval", "+40% de dano", 1.4), new("arc_wind_step", "b", "Brisa", "Recarrega 35% mais rápido", Cd: .65),
        new("dk_abyss_chains", "a", "Farpas", "As correntes fazem sangrar", Fx: "bleed"), new("dk_abyss_chains", "b", "Grilhões", "Prende por mais 1 s", Stun: 1),
        new("dk_necro_pact", "a", "Pacto de Sangue", "Cura mais 20% da vida", Heal: .2), new("dk_necro_pact", "b", "Legião", "Ergue dois esqueletos"),
        new("slash", "a", "Corte Dimensional", "+35% de dano", 1.35), new("slash", "b", "Lâmina Gélida", "Congela o alvo", Fx: "chill"),
        new("meteor", "a", "Impacto Único", "Atordoa por 1,8 s", 1.15, 1.1, Stun: 1.8), new("meteor", "b", "Chuva de Brasas", "Mais 10 alvos", Targets: 10),
        new("wave", "a", "Muralha de Força", "Atordoa por 1 s", Stun: 1), new("wave", "b", "Maré Arcana", "+40% de dano", 1.4),
        new("storm", "a", "Alta Voltagem", "+30% de dano", 1.3), new("storm", "b", "Corrente", "Salta para mais 4 alvos", Targets: 4),
        new("quake", "a", "Fenda", "+40% de dano", 1.4), new("quake", "b", "Terra Movediça", "Atordoa por mais 1 s", Stun: 1),
        new("tornado", "a", "Olho do Furacão", "+35% de dano", 1.35), new("tornado", "b", "Vento de Fogo", "Incendeia quem for pego", Fx: "burn"),
        new("ice", "a", "Zero Absoluto", "+35% de dano", 1.35), new("ice", "b", "Sopro Vital", "Cura 15% do dano causado", Leech: .15),
        new("roots", "a", "Espinhos", "+60% de dano", 1.6), new("roots", "b", "Raiz Antiga", "Prende por mais 1,5 s", Stun: 1.5),
        new("heal", "a", "Fonte Profunda", "Cura mais 10% da vida", Heal: .1), new("heal", "b", "Reza Curta", "Recarrega 35% mais rápido", Cd: .65),
        new("shield", "a", "Casca Densa", "Dura mais 1,5 s", BuffT: 1.5), new("shield", "b", "Refluxo", "Custa 60% menos energia", Cost: .4),
        new("pillar", "a", "Obelisco", "+40% de dano", 1.4), new("pillar", "b", "Chão Preso", "Atordoa por mais 1,2 s", Stun: 1.2),
        new("spikes", "a", "Presas de Granito", "+40% de dano", 1.4), new("spikes", "b", "Estrepes", "Deixa sangrando", Fx: "bleed"),
        new("rockfall", "a", "Rocha Bruta", "+35% de dano", 1.35), new("rockfall", "b", "Pedra em Brasa", "Incendeia quem for atingido", Fx: "burn"),
        new("horizon", "a", "Linha do Fim", "+30% de dano", 1.3), new("horizon", "b", "Crepúsculo", "Recarrega 30% mais rápido", Cd: .7),
        new("war_titan", "a", "Braço do Mundo", "+40% de dano", 1.4), new("war_titan", "b", "Terra Aberta", "Atordoa por mais 1,2 s", Stun: 1.2), new("arc_dragon", "a", "Chama Antiga", "+35% de dano", 1.35), new("arc_dragon", "b", "Vento Eterno", "Recarrega 30% mais rápido", Cd: .7),
        new("dk_gate", "a", "Porta de Sangue", "Cura 20% do dano", Leech: .2), new("dk_gate", "b", "Porta Larga", "+40% de dano", 1.4), new("singularity", "a", "Estrela Morta", "+35% de dano", 1.35), new("singularity", "b", "Zero Absoluto", "Congela quem for atingido", Fx: "chill"),
        new("war_judgment", "a", "Pena de Morte", "+40% de dano", 1.4), new("war_judgment", "b", "Peso da Lei", "Atordoa por mais 1,5 s", Stun: 1.5),
        new("arc_hunt", "a", "Céu Partido", "+35% de dano", 1.35), new("arc_hunt", "b", "Matilha de Luz", "Recarrega 30% mais rápido", Cd: .7),
        new("dk_reaper", "a", "Foice Cheia", "+40% de dano", 1.4), new("dk_reaper", "b", "Colher Vidas", "Cura mais 20% do dano", Leech: .2),
        new("cataclysm", "a", "Fim de Era", "+35% de dano", 1.35), new("cataclysm", "b", "Era do Gelo", "Congela quem for atingido", Fx: "chill"),
        new("blink", "a", "Passo Leve", "Custa 60% menos energia", Cost: .4), new("blink", "b", "Dobra Rápida", "Recarrega 35% mais rápido", Cd: .65),
    }.GroupBy(p => p.Skill).ToDictionary(g => g.Key, g => g.ToArray());
    public const int MasterRank = 4;
    public static readonly Dictionary<string, MasterDef> Masters = new MasterDef[]
    {
        new("heavy_cleave", "Decapitar", "Dano dobrado em quem está com menos de 35% da vida", Exec: true), new("heroic_charge", "Quebra-Linhas", "Quem é atingido leva +20% de dano por 5 s", Fx: "expose"),
        new("shield_wall", "Represália", "Cada golpe aparado volta como contra-ataque"), new("whirlwind", "Olho da Tormenta", "Acerta um terceiro giro", Ticks: 1),
        new("seismic_slam", "Réplicas", "O chão treme de novo e causa mais 60% do dano", Ticks: 1, Fade: .6), new("war_flame_blade", "Trilha Ardente", "O fogo queima com o dobro da força", Dot: 2),
        new("war_war_cry", "Chamado às Armas", "Adianta em 3 s a recarga das outras técnicas"),
        new("rapid_shot", "Aljava Sem Fundo", "Dispara 5 flechas em vez de 3", .75, 2), new("evasive_leap", "Campo Minado", "A armadilha fica armada por 9 s e pega quem entrar", Window: 8.5),
        new("piercing_arrow", "Ponto Fraco", "Quem é atravessado leva +20% de dano por 5 s", Fx: "expose"), new("eagle_eye", "Tiro Certeiro", "Com o olho ativo, a flecha comum atravessa os inimigos"),
        new("arrow_rain", "Tempestade Longa", "A chuva cai pelo dobro do tempo", .75, 3, Window: 1.6), new("arc_poison_arrow", "Sangue Podre", "O envenenado leva +20% de dano por 5 s", Fx: "expose"),
        new("arc_wind_step", "Vento a Favor", "Depois do avanço, atira 30% mais rápido por 6 s"),
        new("shadow_lance", "Empalar", "A lança atravessa todos na linha", Targets: 7), new("soul_drain", "Colheita", "Cada alma drenada dá +4% de dano por 8 s (até +24%)"),
        new("raise_dead", "Exército Sem Nome", "Ergue 3 de uma vez, e eles duram o dobro", Window: 34), new("abyss_pit", "Colapso", "O poço explode ao fechar", Ticks: 3),
        new("shadow_nova", "Noite Eterna", "Amaldiçoa todos os atingidos", Fx: "curse"), new("dk_abyss_chains", "Arrastar", "As correntes puxam todos até você"), new("dk_necro_pact", "Juramento", "+25% de dano por 8 s"),
        new("slash", "Corte Final", "Dano dobrado em quem está com menos de 35% da vida", Exec: true), new("meteor", "Cratera Rachada", "Quem é atingido leva +20% de dano por 5 s", Fx: "expose"),
        new("wave", "Abalo", "Quem é atingido causa 30% menos dano por 6 s", Fx: "weak"), new("storm", "Céu Aberto", "+25% de dano", 1.25),
        new("quake", "Chão Partido", "Quem é atingido leva +20% de dano por 5 s", Fx: "expose"), new("tornado", "Fúria do Vento", "Acerta até 3 vezes a mais", Ticks: 3),
        new("ice", "Fragilidade", "Quem esfria leva +20% de dano por 5 s", Fx: "expose"), new("roots", "Seiva Negra", "As raízes envenenam", Fx: "poison"),
        new("heal", "Purificar", "Tira a lentidão e protege por 2 s"), new("shield", "Rebote", "Cada golpe no escudo volta como contra-ataque"),
        new("pillar", "Colosso", "+25% de dano", 1.25), new("spikes", "Empalar", "Dano dobrado em quem está com menos de 35% da vida", Exec: true),
        new("rockfall", "Soterrar", "Quem é atingido causa 30% menos dano por 6 s", Fx: "weak"), new("horizon", "Sem Amanhã", "Dano dobrado em quem está com menos de 35% da vida", Exec: true),
        new("war_titan", "Quarto Golpe", "Mais uma martelada", Ticks: 1, Window: .9), new("arc_dragon", "Duas Voltas", "O dragão dá mais uma volta: mais dois acertos", Ticks: 2, Window: 1.1), new("dk_gate", "Sem Trinco", "O portão fica aberto por mais tempo: mais dois pulsos", Ticks: 2, Window: 1.2), new("singularity", "Horizonte Final", "Mais dois pulsos antes de explodir", Ticks: 2, Window: 1),
        new("war_judgment", "Sem Recurso", "Dano dobrado em quem está com menos de 35% da vida", Exec: true), new("arc_hunt", "Noite Longa", "Mais três levas de flechas", Ticks: 3, Window: 1.5),
        new("dk_reaper", "Todos Vêm", "Quem é atingido leva +20% de dano por 5 s", Fx: "expose"), new("cataclysm", "Nada Sobra", "Mais duas quedas", Ticks: 2, Window: 1),
        new("blink", "Intocável", "Fica 0,8 s sem tomar dano depois do salto"),
    }.ToDictionary(m => m.Skill);
    // nível do herói que abre cada técnica (as mesmas do modo solo: meta/skill_tree.js e meta/grimoire.js)
    public static readonly Dictionary<string, int> OpenLv = new()
    {
        ["heroic_charge"] = 2, ["shield_wall"] = 4, ["whirlwind"] = 6, ["seismic_slam"] = 9, ["evasive_leap"] = 2, ["piercing_arrow"] = 4, ["eagle_eye"] = 6, ["arrow_rain"] = 9,
        ["soul_drain"] = 2, ["raise_dead"] = 4, ["abyss_pit"] = 6, ["shadow_nova"] = 9, ["wave"] = 2, ["shield"] = 2, ["heal"] = 3, ["ice"] = 3, ["slash"] = 3, ["roots"] = 4, ["tornado"] = 5, ["quake"] = 7, ["meteor"] = 9, ["blink"] = 4, ["horizon"] = 12, ["war_judgment"] = 20, ["arc_hunt"] = 20, ["dk_reaper"] = 20, ["cataclysm"] = 20, ["war_titan"] = 60, ["arc_dragon"] = 60, ["dk_gate"] = 60, ["singularity"] = 60,
    };
    // quem já usava a técnica antes desta regra continua com ela
    // v123: o Mago tinha 16 técnicas contra 9 das outras classes. Os números ficam aqui para o herói antigo carregar sem erro, mas ninguém lança mais
    public static readonly HashSet<string> Retired = ["pillar", "spikes", "rockfall"];
    public static bool Open(Character c, string id) => !Retired.Contains(id) && (c.Level >= OpenLv.GetValueOrDefault(id, 1) || c.Uses.ContainsKey(id));
    // caem de cima ou nascem do chão: parede não protege
    public static readonly HashSet<string> FromAbove = ["meteor", "storm", "quake", "tornado", "roots", "arcane", "pillar", "rockfall", "arrow_rain", "abyss_pit", "raise_dead", "seismic_slam", "war_judgment", "arc_hunt", "cataclysm", "war_titan", "arc_dragon", "dk_gate", "singularity"];
    public const int PathSwapPrice = 250, ClanPrice = 300, MarketPerPlayer = 6, PartyMax = 8, MountLv = 4, CryptLv = 5, FurnaceLv = 9, BountiesPerDay = 6;
    public const double CryptX = -486, CryptZ = 210, GateX = 0, GateZ = -74;
    public const int HpPotionPrice = 18, MpPotionPrice = 14;
    public static int XpNeed(int lv) => (int)(60 * Math.Pow(lv, 1.55) * LongRoad(lv));
}
