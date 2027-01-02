namespace ReinoArcano.Api.World;

// Calças e botas (v115). Uma família para cada degrau de equipamento: as cores e o desenho acompanham a armadura daquele lugar.
// São peças de apoio: somam perto de metade do que dá uma armadura, não entram na conta dos conjuntos e não têm encaixe de gema. Assim o jogo não fica fácil só por haver dois lugares a mais.
public static partial class Data
{
    public record LegFam(string Id, string Of, int Lv, int Tier, int Rar, int Def, int Hp, int Price, string Color, string Plate, string Trim, string[] From);
    public static LegFam[] LegFams =>
    [
        new("couro", "de Couro", 2, 1, 1, 9, 25, 80, "#4b3322", "#5a4632", "#a8895a", ["arma_ferro", "gibao_couro", "manto_lobo"]),
        new("vigia", "do Vigia", 6, 2, 2, 17, 48, 200, "#3f4654", "#5d6675", "#c89b3c", ["manoplas", "arma_runica", "couraca_aco"]),
        new("artesao", "do Artesão", 7, 2, 3, 20, 58, 340, "#5b4a3a", "#7d8593", "#c89b3c", []),
        new("ossos", "de Ossos", 11, 4, 4, 34, 95, 1200, "#57534a", "#a39b86", "#c89b3c", ["peitoral_ossos", "garras_cripta", "veu_cripta"]),
        new("ignea", "Ígneas", 13, 4, 4, 38, 105, 1500, "#3a2018", "#6b3420", "#ff9a3a", ["martelo_vulkar", "couraca_ignea", "manto_brasa"]),
        new("afogado", "Encharcadas", 15, 4, 4, 42, 118, 1800, "#22363a", "#48636a", "#c9b27a", ["badalo_partido", "batina_encharcada", "luvas_cera", "veu_afogado"]),
        new("troll", "de Troll", 18, 4, 4, 46, 130, 2100, "#3b4a52", "#5d6f78", "#c9e8f5", ["arma_gelo", "couraca_troll", "luvas_basalto", "manto_nevasca"]),
        new("lodo", "do Lodo", 23, 4, 4, 58, 168, 3200, "#2f3b2a", "#55643f", "#b8a86a", ["presa_hidra", "casco_lodo", "dedos_raiz", "veu_brejo"]),
        new("meianoite", "da Meia-Noite", 26, 4, 4, 64, 205, 4200, "#3b4468", "#12131f", "#7f9cff", ["arma_meianoite", "couraca_meianoite", "luvas_meianoite", "manto_meianoite"]),
        new("real", "da Casa Apagada", 27, 4, 4, 70, 205, 4300, "#23252e", "#6d7280", "#c9a14a", ["lamina_vazia", "couraca_real", "manopla_real", "manto_real"]),
        new("coroas", "das Mil Coroas", 31, 4, 4, 80, 240, 6400, "#2a1216", "#8a6a34", "#ffd36b", ["dente_devorador", "couraca_coroas", "garras_devorador", "manto_vazio"]),
        new("tempestade", "da Tempestade", 37, 4, 4, 92, 300, 7600, "#26323f", "#8fb4d8", "#cfe6ff", Sky4("tempestade")),
        new("mestre", "do Mestre", 45, 4, 4, 100, 330, 8000, "#4a5262", "#7d889c", "#e5b94c", []),
        new("ceu_partido", "do Céu Partido", 53, 4, 4, 105, 420, 11200, "#4a4a4c", "#a8a294", "#7fe0d0", Sky4("ceu_partido")),
        new("alturas", "das Alturas", 69, 4, 4, 118, 560, 16000, "#3a2220", "#c06a4a", "#ffb35a", Sky4("alturas")),
        new("ysgarth", "de Ysgarth", 71, 4, 4, 160, 610, 18000, "#4a1216", "#c8b896", "#ff3a4a", CarcassLoot),
        new("fome_lua", "da Lua Faminta", 76, 4, 4, 124, 625, 19000, "#6a5a78", "#0e0b14", "#ff5a7a", ["arma_fome_lua", "couraca_fome_lua", "luvas_fome_lua", "manto_fome_lua"]),
        new("cinzas", "das Cinzas", 85, 4, 4, 131, 720, 22400, "#1c181c", "#4a4048", "#ff5a2a", Sky4("cinzas")),
        new("ultimo_ceu", "do Último Céu", 100, 4, 4, 150, 920, 33600, "#141020", "#e6e0ff", "#b48aff", Sky4("ultimo_ceu")),
    ];
    private static string[] Sky4(string s) => ["arma_" + s, "couraca_" + s, "luvas_" + s, "manto_" + s];
    private static int Part(double n, double k) => Math.Max(1, (int)Math.Round(n * k));
    private static IEnumerable<Item> LegItems => LegFams.SelectMany(f => new[]
    {
        new Item("calca_" + f.Id, "Calças " + f.Of, "👖", Slot.Legs, f.Tier, f.Rar, f.Lv, 0, Part(f.Def, .30), Part(f.Hp, .30), f.Price, f.Color, f.Plate, f.Trim),
        new Item("bota_" + f.Id, "Botas " + f.Of, "🥾", Slot.Boots, f.Tier, f.Rar, f.Lv, 0, Part(f.Def, .18), Part(f.Hp, .16), f.Price * 4 / 5, f.Color, f.Plate, f.Trim, f.Rar >= 3 ? "swift" : null, f.Rar >= 3 ? "Recupera fôlego 40% mais rápido" : null),
    });
    /// <summary>Peça que caiu → calça e bota da mesma família. Quem ganha uma tem chance de ganhar também a outra.</summary>
    public static readonly Dictionary<string, string[]> LegsWith = LegFams.SelectMany(f => f.From.Select(i => (i, f.Id))).ToDictionary(x => x.i, x => new[] { "calca_" + x.Id, "bota_" + x.Id });
    public const double LegChance = .40;
    private static Recipe[] LegRecipes =>
    [
        new("calca_artesao", "", "", new() { ["ferro"] = 8, ["madeira"] = 4, ["erva"] = 6 }, 160, "calca_artesao") { Job = "ferreiro", Pts = 5 }, new("bota_artesao", "", "", new() { ["ferro"] = 6, ["erva"] = 6 }, 120, "bota_artesao") { Job = "ferreiro", Pts = 4 },
        new("calca_mestre", "", "", new() { ["ferro"] = 40, ["madeira"] = 10, ["essencia"] = 9 }, 4000, "calca_mestre") { Job = "ferreiro", Need = 5, Pts = 14 }, new("bota_mestre", "", "", new() { ["ferro"] = 30, ["erva"] = 12, ["essencia"] = 7 }, 3200, "bota_mestre") { Job = "ferreiro", Need = 5, Pts = 12 },
    ];
}
public partial class Zone
{
    /// <summary>Item que cai de monstro, baú ou masmorra: às vezes vem com a calça ou a bota da mesma família.</summary>
    private void Loot(Player p, string id, List<string>? enc = null)
    {
        if (Data.IsTop(id)) { TopBits(p, id, Data.TopLootMats); return; } // v169: peça de topo não cai pronta por NENHUM caminho de sorteio: vira um punhado do material dela
        GiveItem(p, id, enc); if (!Data.LegsWith.TryGetValue(id, out var two) || rng.NextDouble() >= Data.LegChance || p.C.Bag.Count >= Data.BagSize) return;
        var extra = two[rng.Next(2)]; GiveItem(p, extra, enc is null ? null : [Enchants.Roll(Data.Items[extra], [], rng)]);
    }
}
