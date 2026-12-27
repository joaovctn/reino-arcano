namespace ReinoArcano.Api.World;

public record PetDef(string Id, string Name, string Icon, string Text, double Cd, double Range, double Mult, int Hits, string? Fx = null, double Stun = 0);
// Madrugada, monstros rancorosos e o companheiro de batalha.
public static partial class Data
{
    // ---------- madrugada: a mesma conta de hora do cliente (core/daynight.js): um dia tem 8 minutos ----------
    public const double DaySeconds = 480, NightFrom = .90, NightTo = .16; public const int NightLv = 5;
    public static double Hour(double unix) => unix % DaySeconds / DaySeconds;
    public static bool DeadHours(double hour) => hour >= NightFrom || hour < NightTo; // só a madrugada: uns 2 minutos em cada 8
    public static bool Dark(double hour) => hour is >= .78 or < .22;
    private static Species[] NightMobs =>
    [
        new("night_stalker", "Espreitador", 20, 1850, 60, 6.3, 330, 120, false, 34, 75, .8), new("hanged", "A Enforcada", 22, 2250, 66, 4.4, 400, 145, false, 34, 75, .8), new("hunger_moon", "Fome da Lua", 24, 3050, 78, 5.8, 480, 170, false, 40, 90, 1.5),
    ];
    private static Item[] NightItems => [.. NightTier(25, "meianoite", "da Meia-Noite", "🌒", "#3b4468", "#12131f", "#7f9cff", 5200, [66, 78, 64, 205, 20, 26, 78, 17, 30, 142]), .. NightTier(75, "fome_lua", "da Lua Faminta", "🌘", "#6a5a78", "#0e0b14", "#ff5a7a", 24000, [184, 240, 124, 625, 54, 45, 228, 48, 55, 430])];
    private static Item[] NightTier(int lv, string id, string of, string icon, string a, string b, string c, int price, int[] n) =>
    [
        new("arma_" + id, "Arma " + of, icon, Slot.Weapon, 4, 4, lv, n[0], 0, n[1], price, a, b, c), new("couraca_" + id, "Couraça " + of, "🛡️", Slot.Armor, 4, 4, lv, 0, n[2], n[3], price, a, b, c),
        new("luvas_" + id, "Luvas " + of, "🧤", Slot.Gloves, 4, 4, lv, n[4], n[5], n[6], price * 3 / 4, a, b, c), new("manto_" + id, "Manto " + of, "🧥", Slot.Cloak, 4, 4, lv, n[7], n[8], n[9], price * 3 / 4, a, b, c),
    ];
    private static SetDef[] NightSets =>
    [
        new("meianoite", "🌒", "Meia-Noite", ["arma_meianoite", "couraca_meianoite", "luvas_meianoite", "manto_meianoite"], [new(2, "hp", .08, "+8% de vida"), new(3, "night", .12, "No escuro: +12% de dano"), new(4, "night", .12, "No escuro: mais +12% de dano")]),
        new("fome_lua", "🌘", "Lua Faminta", ["arma_fome_lua", "couraca_fome_lua", "luvas_fome_lua", "manto_fome_lua"], [new(2, "crit", .05, "+5% de crítico"), new(3, "night", .15, "No escuro: +15% de dano"), new(4, "night", .15, "No escuro: mais +15% de dano")]),
    ];
    public static string[] NightLoot(int lv) { var s = lv >= 75 ? "fome_lua" : "meianoite"; return ["arma_" + s, "couraca_" + s, "luvas_" + s, "manto_" + s]; }

    // ---------- rancor ----------
    public static readonly string[] GrudgeFirst = ["Vorgath", "Skarn", "Hroda", "Mordrel", "Ulgrim", "Nazka", "Threx", "Balgor", "Ishka", "Gorm", "Velkar", "Drauga", "Kheris", "Ashmar", "Orlok", "Sithra"];
    public const int GrudgeMax = 6, GrudgeRank = 5; public const double Learned = .55;
    private static TitleDef[] WildTitles => [new("vingador", "o Vingador", "Derrube 5 monstros que já mataram você", c => c.Deeds.GetValueOrDefault("vinganca") >= 5), new("dono_noite", "Quem a Noite Teme", "Derrube 10 Fomes da Lua", c => c.Deeds.GetValueOrDefault("fome_lua") >= 10)];

    // ---------- companheiro: só ataca quando o jogador manda ----------
    public const int PetLv = 10;
    public static readonly PetDef[] Pets =
    [
        new("lobo", "Lobo", "🐺", "Três mordidas. A presa sangra.", 11, 30, .78, 3, "bleed"), new("corvo", "Corvo", "🐦‍⬛", "Vai mais longe e fura os olhos: o inimigo bate mais fraco.", 10, 42, 1.5, 1, "weak"), new("esqueleto", "Esqueleto", "💀", "Um golpe pesado que atordoa.", 15, 24, 3.1, 1, null, 1.2),
    ];
    public static PetDef? PetOf(string? id) => Pets.FirstOrDefault(p => p.Id == id);
}
