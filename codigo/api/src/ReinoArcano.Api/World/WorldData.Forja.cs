namespace ReinoArcano.Api.World;

/// <summary>De onde vem um material. From = espécies de monstro comum que o deixam cair · Boss = acampamento do chefe (núcleo) · Hint = texto de "onde" quando não há acampamento fixo.
/// Risk = só existe em terra de risco (v170, WorldData.Risk.cs): não entra em MatOf, cai pela regra de lá (Zone.MatDrop) e a tela da Forja avisa sozinha.</summary>
public record MatDef(string Id, string Name, string Icon, string[] From, string? Boss = null, string? Hint = null, bool Risk = false);
/// <summary>Família de topo: a arma e a couraça dela só saem da Forja. Main = material da região dela · Second = material de outra região · Core = núcleo de chefe.</summary>
public record TopFam(string Id, string Weapon, string Armor, string Main, string Second, string Core, string? Risk = null); // Risk (v170): material que só cai na terra de risco da faixa

// v169: item forte se fabrica; item gasta e quebra.
//
// O QUE É "DEGRAU DE TOPO": a ARMA e a COURAÇA roxas (raridade 4) de cada região do mundo aberto, do nível 16 em diante (TopFams).
// São as duas peças que mais pesam em cada faixa de nível. Elas NÃO caem mais prontas nem saem de baú, caçada ou missão: saem só da Forja.
// Luvas, mantos, calças e botas das mesmas famílias continuam caindo como sempre, e tudo abaixo do nível 16 também: ninguém fica sem roupa.
// Receita de topo = material da região (TopMain) + material de OUTRA região (TopSecond) + 1 núcleo de chefe + ouro (metade do preço da peça).
// v170: as três famílias que têm terra de risco na faixa (real, alturas, ultimo_ceu) pedem também TopRisk (12) do material que só cai lá.
//
// DE ONDE VÊM: monstro comum do mundo aberto deixa o material da família dele (MatChance por abate, para cada um que ganhou o abate);
// o chefe da região deixa 1 núcleo para cada vencedor, sempre. Onde ANTES cairia uma peça de topo pronta (caçada, baú da semana, abismo,
// fenda, noite, masmorra do Trono, chefe), cai um punhado do material dela (TopLootMats); missão da história que dava a peça dá um fardo (TopQuestMats).
// Quem já tem a peça continua com ela: nada muda no que está na mochila, no baú, no mercado ou no correio.
//
// DURABILIDADE: cada peça guarda o DESGASTE (BagItem.Wear, 0 = nova), então item antigo carrega com durabilidade cheia sem migração.
//   morrer                 cada peça VESTIDA perde DurDeath (10%)
//   usar                   a cada abate com crédito, DurUseP de chance de UMA peça vestida perder 1 ponto (0,1%): uns 4% por peça a cada 1000 abates
//   zerou                  "quebrada": continua vestida e vale DurBrokenK (50%) dos atributos até consertar. Nunca some, nunca é destruída
//   isenções               herói abaixo do nível DurFreeLv não gasta nada · arena e Vale não gastam e ignoram o desgaste (Zone.DurK)
//   conserto (na praça)    ouro = preço da peça × RepairRate[raridade] × fração gasta; peça de topo pede também 1 material da região a cada 25% gastos
public static partial class Data
{
    // ---------- materiais de monstro e núcleos de chefe ----------
    public static MatDef[] MatDefs => matDefs ??=
    [
        new("estilhaco", "estilhaço sombrio", "⚫", ["skeleton", "spider", "orc", "cursed_knight"]),
        new("gelo", "gelo eterno", "🧊", ["necro", "troll", "gargoyle"]),
        new("lodo", "raiz do lodo", "🌱", ["drowned", "bogtoad", "hag", "kingsguard"]),
        new("breu", "breu da noite", "🌘", ["night_stalker", "hanged", "hunger_moon"], Hint: "À noite, em qualquer lugar do mundo aberto"),
        new("pelo", "pelo de tempestade", "🐺", ["storm_wolf"]), new("lasca", "lasca do céu", "🗿", ["sky_golem"]), new("escama", "escama de serpe", "🐲", ["high_wyvern"]),
        new("cinza", "cinza viva", "🌋", ["ash_lord"]), new("poeira", "poeira de estrela", "🌟", ["broken_seraph", "star_eater", "hollow_giant"]),
        new("nucleo_glacius", "núcleo de Glacius", "💠", [], "glacius"), new("nucleo_morvane", "núcleo de Morvane", "🟢", [], "morvane"), new("nucleo_azhurel", "núcleo de Azhurel", "🌌", [], "azhurel"),
        new("nucleo_lua", "núcleo da Lua Faminta", "🌕", ["hunger_moon"], "noite", "A Fome da Lua aparece de vez em quando, à noite, no mundo aberto"),
        new("nucleo_tita", "núcleo do Titã", "🔩", ["minotaur"], "mundial", "Astério, o Titã de Ferro: o chefe mundial, que volta ao reino de tempos em tempos"),
        // v170: só em terra de risco (a espécie continua deixando o material da família dela; este é um sorteio a mais, lá dentro)
        new("mascara", "máscara sem rosto", "🎭", ["kingsguard"], Hint: "Só na Ronda dos Afogados, terra de risco do Pântano", Risk: true),
        new("ovo", "ovo de serpe", "🥚", ["high_wyvern"], Hint: "Só no Degrau das Serpes, terra de risco do Céu Partido", Risk: true),
        new("aureola", "auréola partida", "💫", ["broken_seraph", "star_eater", "hollow_giant"], Hint: "Só na Ilha do Coro Mudo, terra de risco do Céu Partido", Risk: true),
    ];
    private static MatDef[]? matDefs; private static Dictionary<string, MatDef>? matDef; private static Dictionary<string, string>? matOf, coreOf;
    public static Dictionary<string, MatDef> MatDef => matDef ??= MatDefs.ToDictionary(m => m.Id);
    public static bool IsCore(string mat) => MatDef.TryGetValue(mat, out var d) && d.Boss is not null;
    /// <summary>Espécie de monstro comum → material que ela deixa.</summary>
    public static Dictionary<string, string> MatOf => matOf ??= MatDefs.Where(m => m.Boss is null && !m.Risk).SelectMany(m => m.From.Select(s => (s, m.Id))).ToDictionary(x => x.s, x => x.Id);
    /// <summary>Acampamento do chefe → núcleo.</summary>
    public static Dictionary<string, string> CoreOf => coreOf ??= MatDefs.Where(m => m.Boss is not null).ToDictionary(m => m.Boss!, m => m.Id);
    public const double MatChance = .30;
    public const int TitanCoreLv = 30; // v172: o núcleo do Titã só cai quando o Titã nasceu neste nível ou acima (ele nasce no nível médio de quem está no reino, +1)

    // ---------- famílias de topo e receitas ----------
    public static TopFam[] TopFams => topFams ??=
    [
        new("troll", "arma_gelo", "couraca_troll", "gelo", "estilhaco", "nucleo_glacius"),
        new("meianoite", "arma_meianoite", "couraca_meianoite", "breu", "gelo", "nucleo_lua"),
        new("real", "lamina_vazia", "couraca_real", "lodo", "gelo", "nucleo_morvane", "mascara"),
        new("tempestade", "arma_tempestade", "couraca_tempestade", "pelo", "lodo", "nucleo_tita"),
        new("ceu_partido", "arma_ceu_partido", "couraca_ceu_partido", "lasca", "pelo", "nucleo_tita"),
        new("alturas", "arma_alturas", "couraca_alturas", "escama", "lasca", "nucleo_tita", "ovo"),
        new("fome_lua", "arma_fome_lua", "couraca_fome_lua", "breu", "escama", "nucleo_lua"),
        new("cinzas", "arma_cinzas", "couraca_cinzas", "cinza", "escama", "nucleo_tita"),
        new("ultimo_ceu", "arma_ultimo_ceu", "couraca_ultimo_ceu", "poeira", "cinza", "nucleo_azhurel", "aureola"),
    ];
    private static TopFam[]? topFams; private static Dictionary<string, TopFam>? topOf;
    /// <summary>Peça de topo → família dela. Fora daqui, nada é "de topo".</summary>
    public static Dictionary<string, TopFam> TopOf => topOf ??= TopFams.SelectMany(f => new[] { (f.Weapon, f), (f.Armor, f) }).ToDictionary(x => x.Item1, x => x.f);
    public static bool IsTop(string? id) => id is not null && TopOf.ContainsKey(id);
    /// <summary>v172: prêmio da formatura do aprendiz (nível 30). Era a Lâmina do Trono Vazio, peça de topo pronta; agora é a melhor arma roxa da mesma região
    /// que NÃO é de topo, um degrau abaixo: a Presa da Hidra (nível 23). Quem já recebeu a lâmina continua com ela.</summary>
    public const string GradGift = "presa_hidra";
    public const int TopMinLv = 16, TopMain = 60, TopSecond = 20, TopCore = 1, TopLootMats = 10, TopQuestMats = 20, TopPts = 20, TopRisk = 12;
    public static int TopGold(Item i) => i.Price / 2;
    private static Recipe[] TopRecipes => TopFams.SelectMany(f => new[] { f.Weapon, f.Armor }.Select(id => new Recipe(id, "", "", TopCost(f), TopGold(Items[id]), id) { Job = "ferreiro", Need = 1, Pts = TopPts, Top = true })).ToArray();
    private static Dictionary<string, int> TopCost(TopFam f) { var c = new Dictionary<string, int> { [f.Main] = TopMain, [f.Second] = TopSecond, [f.Core] = TopCore }; if (f.Risk is not null) c[f.Risk] = TopRisk; return c; }
    private static Recipe[]? recipes;
    /// <summary>Todas as receitas: as da oficina de sempre e as de topo. Propriedade: as de topo leem Items, que só existe depois de a classe iniciar.</summary>
    public static Recipe[] Recipes => recipes ??= [.. BaseRecipes, .. TopRecipes];
    /// <summary>O que a missão entrega no lugar de uma peça de topo (null = a missão entrega o item normalmente).</summary>
    public static (string Mat, int N)? QuestBundle(string? item) => IsTop(item) ? (TopOf[item!].Main, TopQuestMats) : null;

    // ---------- durabilidade ----------
    public const int DurMax = 1000, DurDeath = 100, DurUse = 1, DurLow = 250, DurFreeLv = 10, DurTopStep = 250;
    public const double DurUseP = .25, DurBrokenK = .5;
    public static readonly double[] RepairRate = [0, .02, .03, .04, .06, .08]; // por raridade (1 a 5): fração do preço da peça para consertar do zero
    /// <summary>Durabilidade que resta, de 0 a DurMax.</summary>
    public static int DurLeft(BagItem b) => DurMax - Math.Clamp(b.Wear, 0, DurMax);
    public static bool Broken(BagItem b) => b.Wear >= DurMax;
    /// <summary>Quanto dos atributos da peça vale agora: 1, ou DurBrokenK se estiver quebrada. Dentro de arena/Vale quem decide é Zone.DurK.</summary>
    public static double DurK(BagItem b) => Broken(b) ? DurBrokenK : 1;
    /// <summary>Ouro para consertar esta peça inteira, do jeito que está.</summary>
    public static int RepairGold(BagItem b) { if (b.Wear <= 0) return 0; var i = Items[b.Id]; return Math.Max(1, (int)Math.Ceiling(i.Price * RepairRate[Math.Clamp(i.Rar, 1, 5)] * Math.Min(b.Wear, DurMax) / DurMax)); }
    /// <summary>Material que o conserto de uma peça de topo pede: 1 do material da região a cada 25% gastos (arredondado para cima). Peça comum: nada.</summary>
    public static (string Mat, int N)? RepairMat(BagItem b) => b.Wear > 0 && TopOf.TryGetValue(b.Id, out var f) ? (f.Main, (Math.Min(b.Wear, DurMax) + DurTopStep - 1) / DurTopStep) : null;

    // ---------- o que o jogo precisa para desenhar a Forja ----------
    private static string? RegionOfMob(string species) => Camps.Where(c => c.Mob == species && c.BossName is null).Select(c => RegionOf(c.X, c.Z)).GroupBy(r => r).OrderByDescending(g => g.Count()).FirstOrDefault()?.Key;
    /// <summary>Faixa de nível da espécie nos acampamentos do mundo aberto; [0, 0] = não tem acampamento (acompanha o nível do herói, como os monstros da noite).</summary>
    private static int[] LvOfMob(string species) { var l = Camps.Where(c => c.Mob == species && c.BossName is null).Select(c => c.Lv > 0 ? c.Lv : MobById[species].Lv).ToArray(); return l.Length == 0 ? [0, 0] : [l.Min(), l.Max()]; }
    public static object ForjaCatalog() => new
    {
        main = TopMain, second = TopSecond, core = TopCore, minLv = TopMinLv, chance = MatChance, loot = TopLootMats,
        fams = TopFams.Select(f => new { f.Id, f.Weapon, f.Armor, f.Main, f.Second, f.Core, f.Risk }), risk = TopRisk, titanCoreLv = TitanCoreLv,
        dur = new { max = DurMax, death = DurDeath, low = DurLow, freeLv = DurFreeLv, brokenK = DurBrokenK, rate = RepairRate, topStep = DurTopStep },
        // de onde vem cada material: espécies (com a região onde moram) e, para núcleo, o chefe
        src = MatDefs.ToDictionary(m => m.Id, m => new { from = m.From.Select(s => new object?[] { s, MobById[s].Name, LvOfMob(s)[0], LvOfMob(s)[1], RegionOfMob(s) }), boss = m.Boss, bossName = Camps.FirstOrDefault(c => c.Id == m.Boss && c.BossName is not null)?.BossName, bossLv = Camps.FirstOrDefault(c => c.Id == m.Boss && c.BossName is not null)?.Lv ?? 0, bossAt = Camps.FirstOrDefault(c => c.Id == m.Boss && c.BossName is not null) is { } bc ? RegionOf(bc.X, bc.Z) : null, hint = m.Hint, risk = m.Risk, area = m.Risk ? RiskAreas.FirstOrDefault(r => r.Mat == m.Id)?.Name : null }),
    };
}
