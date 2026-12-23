namespace ReinoArcano.Api.World;

// Os números do mundo online. Só o servidor decide com eles; o jogo recebe uma cópia para desenhar a interface.
// Mudou aqui, mudou para todos na hora do deploy — ninguém precisa atualizar o jogo.

public enum Slot { Weapon, Armor, Gloves, Cloak }

/// <param name="Mult">dano de UM acerto, em relação ao ataque do personagem</param>
/// <param name="Ticks">quantas vezes o mesmo alvo pode ser atingido por um único lançamento</param>
/// <param name="Window">segundos depois do lançamento em que os acertos ainda valem (flecha voando, poço aberto…)</param>
public record Skill(string Id, string Cls, double Mult, double Cd, double Cost, double Gain, double Range, int Targets, int Ticks = 1, double Window = 1.2, double Stun = 0, double Slow = 0, double Heal = 0, double Leech = 0, string? Buff = null, double BuffT = 0);
public record Species(string Id, string Name, int Lv, double Hp, double Dmg, double Speed, int Xp, int Gold, bool Passive, double AggroR, double LeashR, double Radius = .6);
public record Camp(string Id, double X, double Z, double R, string Mob, int Count, double RespawnS, string? BossName = null, double HpMul = 1, double Scale = 1, int Lv = 0);
public record Item(string Id, string Name, string Icon, Slot Slot, int Tier, int Rar, int Lv, int Atk, int Def, int Hp, int Price, string Color, string Plate, string Trim);
public record Quest(string Id, string Name, string Text, string Mob, int Count, int Xp, int Gold, string? Item = null);
public record ClassDef(string Id, double HpMul, double DmgMul, double Def, double Crit, double Regen, double Leech);

public static class Data
{
    public const double SafeR = 68, Edge = 940, SpawnX = 0, SpawnZ = 14, View = 95;
    public const int MaxLevel = 20, BagSize = 24, MaxPlayers = 60, MaxPotions = 20;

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
        new("war_flame_blade", "warrior", 2.45, 5, 20, 0, 15, 8), new("war_war_cry", "warrior", .9, 9.5, 0, 35, 12, 12, Stun: 1.6, Heal: .2),
        // arqueiro
        new("basic_arrow", "archer", .95, .55, 0, 6, 44, 1, 1, 2), new("rapid_shot", "archer", .80, .9, 6, 0, 44, 3, 3, 2),
        new("piercing_arrow", "archer", 2.25, 3.8, 18, 0, 60, 12, 1, 2), new("arrow_rain", "archer", .87, 6.5, 28, 0, 50, 12, 3, 2),
        new("evasive_leap", "archer", 1.35, 5.5, 16, 0, 30, 10, Slow: 3), new("eagle_eye", "archer", 0, 12, 22, 0, 0, 0, Buff: "eagle", BuffT: 7),
        new("arc_poison_arrow", "archer", 2.1, 4.2, 14, 0, 44, 1, 1, 2, Slow: 3), new("arc_wind_step", "archer", .87, 7, 0, 2, 44, 5, 2, 2),
        // mago das trevas
        new("basic_shadow", "dark_mage", 1.0, .60, 0, 5, 42, 1, 1, 2), new("shadow_lance", "dark_mage", 1.6, 1.2, 10, 0, 46, 1, 1, 2, Slow: 3),
        new("soul_drain", "dark_mage", 1.9, 3.8, 18, 0, 20, 8, Leech: .35), new("raise_dead", "dark_mage", .35, 10, 30, 0, 60, 60, 60, 34),
        new("abyss_pit", "dark_mage", .60, 7.5, 26, 0, 50, 10, 9, 7), new("shadow_nova", "dark_mage", 3.0, 8.5, 34, 0, 19, 14, Slow: 3.5),
        new("dk_abyss_chains", "dark_mage", 1.95, 6.5, 22, 0, 15, 12, Stun: 2.2), new("dk_necro_pact", "dark_mage", 0, 11, 15, 0, 0, 0, Heal: .4),
        // mago arcano: os mesmos feitiços do jogo, com o dano decidido aqui
        new("slash", "mage", 1.7, .6, 6, 0, 60, 6), new("meteor", "mage", 2.8, 2.6, 26, 0, 90, 12, 1, 4), new("wave", "mage", 1.6, 1.8, 16, 0, 32, 14, 1, 2),
        new("storm", "mage", .55, .30, 3, 0, 90, 4, 1, 1), new("quake", "mage", 2.0, 5, 24, 0, 45, 14, 2, 4, Stun: 1), new("tornado", "mage", .45, 6, 24, 0, 70, 10, 6, 7),
        new("ice", "mage", .35, .30, 2, 0, 40, 8, 2, 1.2, Slow: 2), new("roots", "mage", .8, 6, 18, 0, 60, 10, 2, 5, Stun: 2.5), new("arcane", "mage", 1.0, .9, 8, 0, 70, 10, 3, 5),
    }.ToDictionary(s => s.Id);

    public static readonly Species[] Mobs =
    [
        new("wolf", "Lobo Cinzento", 1, 58, 7, 6.4, 14, 6, true, 12, 48), new("boar", "Javali Selvagem", 2, 84, 9, 5.8, 20, 8, true, 12, 48, .8),
        new("acid_slime", "Gosma Ácida", 3, 100, 10, 4.4, 26, 10, true, 13, 45, .8), new("goblin", "Goblin Saqueador", 4, 136, 13, 6.0, 34, 14, false, 20, 55),
        new("bandit", "Bandido da Estrada", 6, 200, 16, 5.8, 48, 20, false, 22, 58), new("skeleton", "Esqueleto Guerreiro", 8, 260, 19, 5.6, 64, 26, false, 23, 60),
        new("spider", "Aranha Sombria", 10, 325, 22, 6.4, 82, 34, false, 24, 62, .9), new("orc", "Orc Brutamontes", 12, 460, 27, 5.2, 110, 46, false, 26, 65, 1),
        new("cursed_knight", "Cavaleiro Amaldiçoado", 15, 650, 33, 5.2, 150, 62, false, 28, 68, .8),
    ];
    public static readonly Dictionary<string, Species> MobById = Mobs.ToDictionary(m => m.Id);

    // mesmos lugares do mapa offline (src/world/mobs_mmo_calc.js), com mais monstros: agora são vários jogadores
    public static readonly Camp[] Camps =
    [
        new("lobos", 0, 98, 24, "wolf", 8, 12), new("javalis", 98, 24, 22, "boar", 6, 14), new("gosmas", -98, 18, 20, "acid_slime", 6, 14),
        new("goblins", 18, -110, 26, "goblin", 8, 16), new("bandidos", 165, 145, 28, "bandit", 6, 18), new("cripta", -185, 160, 30, "skeleton", 7, 18),
        new("aranhas", -210, -175, 30, "spider", 6, 20), new("orcs", 245, -210, 34, "orc", 6, 22), new("amaldicoados", -340, 320, 36, "cursed_knight", 5, 25),
        new("krag", 26, -245, 6, "orc", 1, 120, "Krag, Rei Goblin", 9, 1.85, 8), new("malakor", -360, 360, 6, "cursed_knight", 1, 180, "Malakor, Senhor da Cripta", 11, 1.9, 16),
    ];

    public static readonly Dictionary<string, Item> Items = new Item[]
    {
        new("arma_ferro", "Arma de Ferro", "⚔️", Slot.Weapon, 1, 1, 2, 7, 0, 0, 90, "#8b93a3", "#8b93a3", "#a8895a"),
        new("arma_runica", "Arma Rúnica", "🗡️", Slot.Weapon, 3, 3, 7, 20, 0, 0, 520, "#6d8fd6", "#6d8fd6", "#e5b94c"),
        new("manto_lobo", "Manto do Lobo", "🐺", Slot.Cloak, 1, 1, 1, 0, 3, 18, 60, "#4a4640", "#4a4640", "#a8895a"),
        new("gibao_couro", "Gibão de Couro", "🦺", Slot.Armor, 1, 1, 3, 0, 9, 25, 120, "#4b3322", "#5a4632", "#a8895a"),
        new("couraca_aco", "Couraça de Aço", "🛡️", Slot.Armor, 3, 3, 8, 0, 24, 70, 640, "#3a4150", "#59606e", "#e5b94c"),
        new("manoplas", "Manoplas do Vigia", "🧤", Slot.Gloves, 2, 2, 5, 4, 7, 15, 210, "#3f4654", "#4d5564", "#c89b3c"),
        new("coroa_krag", "Capa Real de Krag", "👑", Slot.Cloak, 3, 4, 8, 8, 10, 60, 900, "#5c141d", "#5c141d", "#e5b94c"),
        new("lamina_malakor", "Relíquia de Malakor", "💀", Slot.Weapon, 4, 4, 14, 38, 0, 40, 2200, "#8a35e0", "#4c1d95", "#e5b94c"),
    }.ToDictionary(i => i.Id);

    // o que cada espécie pode deixar cair (chance por morte, para cada jogador que ajudou)
    public static readonly (string Mob, string Item, double P)[] Drops =
    [
        ("wolf", "manto_lobo", .07), ("boar", "arma_ferro", .06), ("acid_slime", "gibao_couro", .05), ("goblin", "arma_ferro", .06), ("goblin", "gibao_couro", .05),
        ("bandit", "manoplas", .05), ("skeleton", "manoplas", .06), ("skeleton", "arma_runica", .025), ("spider", "couraca_aco", .025), ("orc", "arma_runica", .04), ("cursed_knight", "couraca_aco", .05),
    ];
    public static readonly Dictionary<string, string> BossDrop = new() { ["krag"] = "coroa_krag", ["malakor"] = "lamina_malakor" };

    public static readonly Quest[] Quests =
    [
        new("lobos", "Uivos no campo", "Os lobos cercaram a estrada ao sul da cidade. Abata 8 lobos e volte aqui.", "wolf", 8, 90, 60, "manto_lobo"),
        new("gosmas", "O poço contaminado", "Gosmas ácidas envenenam a água a oeste. Destrua 8 delas.", "acid_slime", 8, 170, 90, "arma_ferro"),
        new("goblins", "Tambores ao norte", "Os goblins se armam ao norte. Elimine 10 saqueadores.", "goblin", 10, 320, 150, "gibao_couro"),
        new("krag", "O rei sem coroa", "Krag, o Rei Goblin, comanda o ataque. Reúna aliados e derrube-o.", "boss:krag", 1, 700, 400, "arma_runica"),
        new("cripta", "Os que não descansam", "A cripta a noroeste se abriu. Mande 12 esqueletos de volta à terra.", "skeleton", 12, 900, 450, "couraca_aco"),
        new("malakor", "O Senhor da Cripta", "Malakor acordou além da cripta. Só um grupo volta vivo.", "boss:malakor", 1, 2500, 1500),
    ];
    public const int HpPotionPrice = 18, MpPotionPrice = 14;
    public static int XpNeed(int lv) => (int)(60 * Math.Pow(lv, 1.55));
}
