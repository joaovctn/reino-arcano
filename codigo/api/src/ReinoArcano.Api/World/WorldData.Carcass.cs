namespace ReinoArcano.Api.World;

// Conteúdo da v95: a Carcaça de Ysgarth (nível 70) e o Renascer (nível 100).
public static partial class Data
{
    public const int CarcassLv = 70;
    // as vértebras caídas: ilhas secas quando a maré de ácido sobe (em metros, a partir da entrada). O jogo desenha as mesmas: src/online/carcass_calc.js
    public static readonly (double X, double Z)[] Bones = [(-12, 14), (9, 24), (-4, 36), (12, 47), (-11, 57), (3, 66), (12, 76), (-12, 80), (0, 86)]; public const double BoneR = 3.6;
    public const double TideEvery = 21, TideWarn = 4.4, TideHold = 1.8, TideBite = .2; // três mordidas enquanto o ácido está alto
    public const double BeatSlow = 6.4, BeatFast = 3.9, BeatOpen = 2.6, BeatHit = 1.5, BeatShut = .35, SpurtFuse = 1.35, SpurtR = 3, ClotWalk = 2.7, ClotHeal = .05;
    private static Species[] CarcassMobs =>
    [
        new("marrow_worm", "Verme de Tutano", 70, 5600, 310, 5.6, 2300, 420, false, 28, 90, 1.1), new("rib_warden", "Costela-Viva", 72, 9000, 380, 4.4, 3000, 520, false, 28, 90, 1.4),
        new("clot", "Coágulo", 70, 1500, 0, 0, 200, 0, false, 1, 400, 1.1), new("serpe_heart", "Coração de Ysgarth", 74, 9500, 340, 0, 4200, 900, false, 60, 400, 3.4),
    ];
    private static Item[] CarcassItems =>
    [
        new("arma_ysgarth", "Presa de Ysgarth", "🦷", Slot.Weapon, 4, 4, 70, 184, 0, 430, 24000, "#d9ccb0", "#4a1216", "#ff3a4a", "leech", "Cura 6% do dano causado"), new("couraca_ysgarth", "Costelas de Ysgarth", "🦴", Slot.Armor, 4, 4, 70, 10, 238, 620, 24000, "#d2c4a4", "#5a1a1c", "#ff5a4a", "thorns", "Devolve 30% do golpe recebido"),
        new("luvas_ysgarth", "Garras de Ysgarth", "🩸", Slot.Gloves, 4, 4, 70, 54, 47, 228, 21600, "#c8b896", "#4a1216", "#ff3a4a", "haste", "Técnicas recarregam 8% mais rápido"), new("manto_ysgarth", "Membrana de Ysgarth", "🪽", Slot.Cloak, 4, 4, 70, 47, 57, 430, 21600, "#6a2024", "#3a1014", "#d9ccb0", "king", "+8% de crítico"),
    ];
    public static readonly string[] CarcassLoot = ["arma_ysgarth", "couraca_ysgarth", "luvas_ysgarth", "manto_ysgarth"];
    private static SetDef[] CarcassSets => [new("ysgarth", "🫀", "Coração de Ysgarth", CarcassLoot, [new(2, "hp", .10, "+10% de vida"), new(3, "leech", .04, "Cura 4% do dano causado"), new(4, "atk", .12, "+12% de ataque")])];
    private static TitleDef[] CarcassTitles => [new("ultimo_pulso", "o Último Pulso", "Pare o Coração de Ysgarth", c => c.Deeds.GetValueOrDefault("run_carcaca") >= 1), new("renascido", "o Renascido", "Renasça uma vez", c => c.Reborn >= 1), new("eterno", "o Eterno", "Renasça cinco vezes", c => c.Reborn >= RebornMax)];
    private static Quest[] CarcassQuests => [new("carcaca", "O coração que ficou", "Azhurel comeu a maior das serpes e deixou os ossos boiando atrás das ilhas. Os ossos estão frios. O coração, não. Entre pela boca e faça ele parar.", "run:carcaca", 1, 420000, 80000, Chapter: 8, MinLv: 70)];

    // ---------- Renascer ----------
    public const int RebornMax = 5; public const double RebornBonus = .03, RebornXp = 1.6;
    public static double RebornK(Character c) => 1 + RebornBonus * Math.Clamp(c.Reborn, 0, RebornMax);
}
