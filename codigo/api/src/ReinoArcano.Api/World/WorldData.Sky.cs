namespace ReinoArcano.Api.World;

// Conteúdo da v89: as Ilhas do Céu Partido (níveis 36 a 112), nível máximo 100 e o capítulo 7.
// O lugar fica fora do mapa de baixo, em x > 1100: assim o chão é só o das ilhas e ninguém lá embaixo esbarra em quem está em cima.
public static partial class Data
{
    public const int SkyLv = 30; public const double SkyEdge = 1100, SkyGateX = -72, SkyGateZ = -135;
    // (x, z, raio, altura). O jogo desenha as mesmas ilhas: src/world/sky_isles_calc.js (um teste compara os números)
    public static readonly (double X, double Z, double R, double Y)[] Isles =
    [
        (1290, -1290, 22, 300), (1356, -1322, 38, 304), (1446, -1290, 40, 309), (1540, -1318, 42, 315), (1624, -1378, 44, 322), (1545, -1512, 94, 330), (1545, -1654, 34, 338), (1425, -1420, 16, 322), (1660, -1560, 15, 327), // as duas últimas não têm ponte: só voando
    ];
    public static readonly (int A, int B)[] SkyBridges = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)];
    public const double BridgeW = 3.6;
    public static double DockX => Isles[0].X; public static double DockZ => Isles[0].Z;
    public static bool InSky(double x) => x > SkyEdge;
    public static bool InDock(double x, double z) => (x - DockX) * (x - DockX) + (z - DockZ) * (z - DockZ) < Isles[0].R * Isles[0].R;
    public static bool OnSky(double x, double z, double pad = 0)
    {
        foreach (var (ix, iz, r, _) in Isles) if ((x - ix) * (x - ix) + (z - iz) * (z - iz) < (r + pad) * (r + pad)) return true;
        foreach (var (a, b) in SkyBridges)
        {
            double ax = Isles[a].X, az = Isles[a].Z, dx = Isles[b].X - ax, dz = Isles[b].Z - az, l = Math.Sqrt(dx * dx + dz * dz), t = ((x - ax) * dx + (z - az) * dz) / l;
            if (t > 0 && t < l && Math.Abs((x - ax) * dz - (z - az) * dx) / l < BridgeW + pad) return true;
        }
        return false;
    }
    private static Species[] SkyMobs =>
    [
        new("storm_wolf", "Lobisomem da Tempestade", 38, 4950, 128, 5.8, 820, 230, false, 26, 60, .8), new("sky_golem", "Golem do Céu Partido", 54, 6100, 215, 4.6, 1550, 330, false, 24, 60, 1.2),
        new("high_wyvern", "Serpe das Alturas", 70, 7000, 330, 5.8, 2500, 440, false, 28, 64, 1.4), new("ash_lord", "Senhor das Cinzas", 86, 7800, 470, 5.0, 3700, 560, false, 26, 64, 1.0),
        new("broken_seraph", "Serafim Partido", 101, 13300, 760, 5.4, 6200, 760, false, 32, 90, 1.2), new("star_eater", "Devorador de Estrelas", 104, 15500, 840, 6.0, 6900, 820, false, 30, 90, 1.7), new("hollow_giant", "Colosso Oco", 107, 20000, 980, 4.8, 7900, 900, false, 28, 90, 1.8),
    ];
    private static Species[] SkyBoss => [new("sky_king", "Azhurel", 112, 46000, 900, 4.6, 9500, 1100, false, 40, 60, 3.0)];
    private static Camp[] SkyCamps =>
    [
        new("ceu1", 1346, -1332, 18, "storm_wolf", 5, 26, Lv: 36), new("ceu2", 1370, -1310, 14, "storm_wolf", 4, 26, Lv: 44), new("ceu3", 1436, -1300, 18, "sky_golem", 5, 28, Lv: 52), new("ceu4", 1460, -1278, 14, "sky_golem", 4, 28, Lv: 60),
        new("ceu5", 1530, -1328, 18, "high_wyvern", 5, 28, Lv: 68), new("ceu6", 1556, -1306, 14, "high_wyvern", 4, 28, Lv: 76), new("ceu7", 1614, -1366, 18, "ash_lord", 5, 28, Lv: 84), new("ceu8", 1634, -1394, 16, "ash_lord", 4, 28, Lv: 92),
        new("serafins", 1592, -1478, 24, "broken_seraph", 5, 34, Lv: 101), new("serafins2", 1498, -1470, 22, "broken_seraph", 4, 34, Lv: 103), new("estrelas", 1494, -1540, 24, "star_eater", 5, 36, Lv: 104), new("colossos", 1590, -1552, 24, "hollow_giant", 4, 40, Lv: 107),
        new("azhurel", 1545, -1660, 4, "sky_king", 1, 420, "Azhurel, o que Engoliu o Céu", 14, 1.9, 112),
    ];
    // cinco degraus de equipamento: um por ilha, e o último é da ilha grande
    private static Item[] SkyItems =>
    [
        .. SkyTier(36, 0, "tempestade", "da Tempestade", "🐺", "#8fb4d8", "#26323f", "#cfe6ff", 9500), .. SkyTier(52, 1, "ceu_partido", "do Céu Partido", "🗿", "#a8a294", "#4a4a4c", "#7fe0d0", 14000),
        .. SkyTier(68, 2, "alturas", "das Alturas", "🐲", "#c06a4a", "#3a2220", "#ffb35a", 20000), .. SkyTier(84, 3, "cinzas", "das Cinzas", "🔥", "#4a4048", "#1c181c", "#ff5a2a", 28000), .. SkyTier(100, 4, "ultimo_ceu", "do Último Céu", "🌑", "#e6e0ff", "#141020", "#b48aff", 42000),
    ];
    private static int[][] SkyNums => [[92, 110, 92, 300, 28, 33, 110, 24, 40, 205], [128, 160, 105, 420, 38, 38, 155, 33, 46, 290], [166, 215, 118, 560, 49, 43, 205, 43, 52, 385], [206, 275, 131, 720, 61, 48, 260, 54, 58, 490], [262, 350, 150, 920, 78, 56, 340, 69, 66, 630]];
    private static Item[] SkyTier(int lv, int i, string id, string of, string icon, string a, string b, string c, int price)
    {
        var n = SkyNums[i];
        return [new("arma_" + id, "Arma " + of, icon, Slot.Weapon, 4, 4, lv, n[0], 0, n[1], price, a, b, c, "leech", "Cura 6% do dano causado"), new("couraca_" + id, "Couraça " + of, "🛡️", Slot.Armor, 4, 4, lv, i * 4, n[2], n[3], price, b, a, c, "thorns", "Devolve 30% do golpe recebido"),
            new("luvas_" + id, "Manoplas " + of, "🧤", Slot.Gloves, 4, 4, lv, n[4], n[5], n[6], price * 9 / 10, b, a, c, "haste", "Técnicas recarregam 8% mais rápido"), new("manto_" + id, "Manto " + of, "🧣", Slot.Cloak, 4, 4, lv, n[7], n[8], n[9], price * 9 / 10, b, b, c, "king", "+8% de crítico")];
    }
    private static (string, string, double)[] SkyDrops => [.. Drop("storm_wolf", "tempestade", .02), .. Drop("sky_golem", "ceu_partido", .02), .. Drop("high_wyvern", "alturas", .02), .. Drop("ash_lord", "cinzas", .02), .. Drop("broken_seraph", "ultimo_ceu", .012), .. Drop("star_eater", "ultimo_ceu", .014), .. Drop("hollow_giant", "ultimo_ceu", .018)];
    private static (string, string, double)[] Drop(string mob, string set, double k) => [(mob, "luvas_" + set, k), (mob, "manto_" + set, k), (mob, "couraca_" + set, k * .8), (mob, "arma_" + set, k * .7)];
    public static string[] SkyLoot(int lv) { var s = lv >= 98 ? "ultimo_ceu" : lv >= 82 ? "cinzas" : lv >= 66 ? "alturas" : lv >= 50 ? "ceu_partido" : "tempestade"; return ["arma_" + s, "couraca_" + s, "luvas_" + s, "manto_" + s]; }
    // lendários do céu: só Azhurel e os monstros da ilha grande deixam cair. Cada um muda uma técnica
    private static Item[] SkyLegendItems =>
    [
        new("leg_trovao", "O Último Trovão", "⚡", Slot.Weapon, 4, 5, 100, 288, 0, 420, 60000, "#cfe6ff", "#1c2a44", "#8fd0ff", "leg_trovao", "Terremoto da Espada chama raios: golpeia de novo com 70% da força e expõe"),
        new("leg_poente", "Poente", "🌇", Slot.Weapon, 4, 5, 100, 288, 0, 360, 60000, "#ffb45a", "#3a1a14", "#ff6a2a", "leg_poente", "Chuva de Flechas cai em brasa: 35% mais dano e incendeia"),
        new("leg_olho", "O Olho do Furacão", "🌪️", Slot.Weapon, 4, 5, 100, 288, 0, 360, 60000, "#c9a0ff", "#241a44", "#8fd0ff", "leg_olho", "Tornado carrega raios: 40% mais dano e recarrega 25% mais rápido"),
        new("leg_boca", "A Boca de Azhurel", "👁️", Slot.Weapon, 4, 5, 100, 288, 0, 380, 60000, "#b48aff", "#120c1c", "#ff5ad0", "leg_boca", "Do Fosso Abissal sobe a cabeça de Azhurel: recarrega 35% mais rápido e enfraquece"),
    ];
    private static LegendDef[] SkyLegends =>
    [
        new("leg_trovao", "warrior", "seismic_slam", "O Último Trovão", "Terremoto da Espada golpeia de novo e expõe", Echo: .7, Fx: "expose"), new("leg_poente", "archer", "arrow_rain", "Poente", "Chuva de Flechas incendeia", Mult: 1.35, Fx: "burn"),
        new("leg_olho", "mage", "tornado", "O Olho do Furacão", "Tornado mais forte e mais frequente", Mult: 1.4, Cd: .75), new("leg_boca", "dark_mage", "abyss_pit", "A Boca de Azhurel", "Fosso mais frequente, e enfraquece", Cd: .65, Fx: "weak"),
    ];
    public static readonly Dictionary<string, string> LegendOfSky = new() { ["warrior"] = "leg_trovao", ["archer"] = "leg_poente", ["mage"] = "leg_olho", ["dark_mage"] = "leg_boca" };
    private static SetDef[] SkySets => [new("ultimo_ceu", "🌑", "O Último Céu", ["arma_ultimo_ceu", "couraca_ultimo_ceu", "luvas_ultimo_ceu", "manto_ultimo_ceu"], [new(2, "hp", .12, "+12% de vida"), new(3, "atk", .10, "+10% de ataque"), new(4, "cd", .10, "Técnicas recarregam 10% mais rápido")])];

    // ---------- capítulo 7: no fim da lista, porque o progresso salvo é a posição ----------
    private static Quest[] SkyQuests =>
    [
        new("vento", "O vento que sobe", "O livro do rei terminava num desenho: um anel de pedra na beira do lago, e um risco que sobe. O anel voltou a girar. Entre nele e derrube 12 lobisomens da tempestade.", "storm_wolf", 12, 42000, 12000, Chapter: 7, MinLv: 30),
        new("pedras", "Pedras que lembram", "Os golens lá de cima eram a muralha da primeira Valdória. Ainda obedecem à última ordem: ninguém desce. Quebre 12.", "sky_golem", 12, 90000, 18000, Chapter: 7, MinLv: 48),
        new("asas", "O que come o vento", "As serpes não caçam por fome. Elas empurram alguma coisa para longe da ilha grande. Derrube 8 no Degrau das Serpes (terra de risco) e descubra o quê.", "high_wyvern", 8, 170000, 26000, Chapter: 7, MinLv: 64),
        new("cinzas", "Quem apagou as estrelas", "Onde os Senhores das Cinzas passam, a noite fica com um buraco. Conte os buracos. Derrube 12.", "ash_lord", 12, 290000, 36000, "manto_cinzas", 7, 80),
        new("serafins", "Os que cantavam", "Havia um coro no céu. Azhurel arrancou o rosto de cada um para que não pudessem dizer o nome dele. Dê descanso a 7 na Ilha do Coro Mudo (terra de risco).", "broken_seraph", 7, 380000, 50000, "luvas_ultimo_ceu", 7, 95),
        new("azhurel", "O que engoliu o céu", "Ele está sentado na última pedra, de costas para o reino, comendo o que sobrou da noite. Leve gente. Leve muita gente. E não olhe para a boca.", "boss:azhurel", 1, 500000, 90000, "arma_ultimo_ceu", 7, 99),
    ];
    private static TitleDef[] SkyTitles => [new("ascendido", "o Ascendido", "Chegue ao nível 50", c => c.Level >= 50), new("centenario", "o Centésimo", "Chegue ao nível 100", c => c.Level >= 100), new("cala_ceu", "Quem Devolveu a Noite", "Derrube Azhurel", c => c.Deeds.GetValueOrDefault("azhurel") >= 1)];

    // ---------- acima do 30 cada nível pede mais: o caminho até o 100 é longo de propósito ----------
    public static double LongRoad(int lv) => lv <= 30 ? 1 : 1 + .04 * (lv - 30);
    // espécies boas para um nível: a faixa pedida; sem nenhuma, as duas mais fortes que ficam abaixo dele
    public static Species[] Near(int lv, int below, int above) { var fit = Mobs.Where(m => m.Lv <= lv + above && m.Lv >= lv - below).ToArray(); return fit.Length > 0 ? fit : Mobs.Where(m => m.Lv <= lv).OrderByDescending(m => m.Lv).Take(2).DefaultIfEmpty(Mobs[0]).ToArray(); }
}
