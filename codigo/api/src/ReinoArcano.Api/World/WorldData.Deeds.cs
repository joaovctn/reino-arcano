namespace ReinoArcano.Api.World;

public record SetTier(int N, string Key, double V, string Text);
/// <summary>Conjunto: vestir N peças da mesma família liga um bônus. Na arena não vale.</summary>
public record SetDef(string Id, string Icon, string Name, string[] Items, SetTier[] Tiers);
/// <summary>Montaria: Price compra no estábulo; Need é uma proeza (então não se compra).</summary>
public record MountDef(string Id, string Icon, string Name, int Lv, int Price, double Speed, string Text, string NeedText = "", Func<Character, bool>? Need = null);
public record AchDef(string Id, string Icon, string Group, string Name, string Text, long Goal, Func<Character, long> Count, int Gold);
public record BlessDef(string Id, string Icon, string Name, string Text, double V);

// Conteúdo da v71: conjuntos, montarias, conquistas e o Abismo.
public static partial class Data
{
    public static readonly SetDef[] Sets =
    [
        new("artesao", "⚒️", "Mãos do Artesão", ["arma_artesao", "couraca_artesao", "manto_folhas"], [new(2, "gold", .10, "+10% de ouro de monstros"), new(3, "hp", .08, "+8% de vida")]),
        new("esquecidos", "🦴", "Os Esquecidos", ["peitoral_ossos", "garras_cripta", "veu_cripta"], [new(2, "hp", .06, "+6% de vida"), new(3, "killheal", .05, "Derrubar um inimigo cura 5% da vida")]),
        new("vulkar", "🌋", "Coração de Vulkar", ["martelo_vulkar", "couraca_ignea", "manto_brasa"], [new(2, "atk", .06, "+6% de ataque"), new(3, "burn", .15, "+15% de dano em quem está queimando")]),
        new("sineiro", "🔔", "Quem Calou o Sino", ["badalo_partido", "batina_encharcada", "luvas_cera", "veu_afogado"], [new(2, "hp", .07, "+7% de vida"), new(3, "atk", .06, "+6% de ataque"), new(4, "cd", .06, "Técnicas recarregam 6% mais rápido")]),
        new("geada", "🧊", "Inverno que Anda", ["arma_gelo", "couraca_troll", "luvas_basalto", "manto_nevasca"], [new(2, "def", .10, "+10% de defesa"), new(3, "crit", .05, "+5% de crítico"), new(4, "cd", .08, "Técnicas recarregam 8% mais rápido")]),
        new("lodo", "🐍", "Filhos do Lodo", ["presa_hidra", "casco_lodo", "dedos_raiz", "veu_brejo"], [new(2, "hp", .08, "+8% de vida"), new(3, "leech", .03, "3% do dano vira vida"), new(4, "atk", .08, "+8% de ataque")]),
        new("apagada", "👑", "A Casa Apagada", ["lamina_vazia", "couraca_real", "manopla_real", "manto_real"], [new(2, "atk", .07, "+7% de ataque"), new(3, "def", .12, "+12% de defesa"), new(4, "cd", .10, "Técnicas recarregam 10% mais rápido")]),
        RaidSet, .. SkySets, .. NightSets, .. CarcassSets,
        new("vigilia", "🛡️", "Farda da Vigília", ["fac_manto_vigilia", "fac_bastiao"], [new(2, "def", .15, "+15% de defesa")]),
        new("cinza", "🌑", "Luto da Cinza", ["fac_luvas_cinza", "fac_sudario"], [new(2, "atk", .07, "+7% de ataque")]),
        new("trilha", "🐾", "Pele da Trilha", ["fac_capuz", "fac_garras"], [new(2, "leech", .02, "2% do dano vira vida")]),
    ];
    public static readonly MountDef[] Mounts =
    [
        new("warhorse", "🐴", "Cavalo de Guerra", MountLv, 0, 2.0, "O primeiro companheiro de estrada."),
        new("dark_steed", "🖤", "Corcel Sombrio", 10, 4500, 2.25, "Ferradura que não deixa marca. Mais veloz que o cavalo."),
        new("fenrir", "🐺", "Fenrir de Obsidiana", 15, 0, 2.5, "Só aceita quem já caçou o que ele caça.", "Vença 8 caçadas de elite ou chegue ao andar 10 do Abismo", c => c.Hunts >= 8 || c.Abyss >= 10),
    ];
    public static bool Owns(Character c, MountDef m) => c.Level >= m.Lv && (m.Need is not null ? m.Need(c) : m.Price == 0 || c.Mounts.Contains(m.Id));
    public static MountDef MountOf(Character c) => Mounts.FirstOrDefault(m => m.Id == c.Mount && Owns(c, m)) ?? Mounts[0];

    private static long D(Character c, string k) => c.Deeds.GetValueOrDefault(k);
    private static AchDef[]? achs; public static AchDef[] Achs => achs ??= // sob demanda: lê Quests, que mora em outro arquivo, e a ordem de criação entre arquivos não é garantida
    [
        new("passos", "👣", "Herói", "Primeiros Passos", "Chegue ao nível 5", 5, c => c.Level, 100), new("nome", "⭐", "Herói", "Um Nome no Reino", "Chegue ao nível 10", 10, c => c.Level, 300), new("lenda", "👑", "Herói", "Lenda Viva", "Chegue ao nível 20", 20, c => c.Level, 1500),
        new("supremo", "🌟", "Herói", "Além da Lenda", "Chegue ao nível 30", 30, c => c.Level, 4000), new("nv50", "🌩️", "Herói", "Mais Perto do Trovão", "Chegue ao nível 50", 50, c => c.Level, 9000), new("nv100", "🌑", "Herói", "Cem Vezes de Pé", "Chegue ao nível 100", 100, c => c.Level, 50000), new("azhurel1", "🌌", "Herói", "A Noite de Volta", "Derrube Azhurel", 1, c => D(c, "azhurel"), 20000), new("cap1", "📜", "Herói", "Tambores Calados", "Termine o primeiro capítulo", 6, c => c.Quest, 300), new("cap4", "📚", "Herói", "A História Inteira", "Termine todos os capítulos", Quests.Length, c => c.Quest, 2000),
        new("caca1", "⚔️", "Caça", "Mão Firme", "Derrote 100 monstros", 100, c => c.Kills, 150), new("caca2", "🗡️", "Caça", "Mão Pesada", "Derrote 1.000 monstros", 1000, c => c.Kills, 800), new("caca3", "☠️", "Caça", "O Que os Monstros Temem", "Derrote 5.000 monstros", 5000, c => c.Kills, 3000),
        new("chefe1", "🎯", "Caça", "Cabeça a Prêmio", "Derrote 5 chefes", 5, c => c.Bosses, 300), new("chefe2", "🏆", "Caça", "Sala de Troféus", "Derrote 50 chefes", 50, c => c.Bosses, 2500), new("presa", "🐾", "Caça", "Faro de Caçador", "Vença 10 caçadas de elite", 10, c => c.Hunts, 1200),
        new("aparo1", "🤺", "Luta", "Bom Reflexo", "Apare 25 golpes", 25, c => D(c, "parry"), 200), new("aparo2", "🛡️", "Luta", "Nada Passa", "Apare 250 golpes", 250, c => D(c, "parry"), 1500), new("mestre1", "✨", "Luta", "Forma Mestre", "Leve uma técnica ao nível mestre", 1, c => c.Uses.Count(u => Rank(u.Value) >= MasterRank), 400), new("mestre2", "🌟", "Luta", "Mestre de Tudo", "Leve 6 técnicas ao nível mestre", 6, c => c.Uses.Count(u => Rank(u.Value) >= MasterRank), 3000),
        new("arena1", "🏟️", "Luta", "Areia nos Pés", "Vença uma luta na arena", 1, c => D(c, "arena"), 200), new("arena2", "🥇", "Luta", "Dono da Areia", "Vença 50 lutas na arena", 50, c => D(c, "arena"), 3000),
        new("combo1", "💥", "Grupo", "Dois é Melhor", "Descubra 5 combos com outras classes", 5, c => c.Combos.Count, 400), new("combo2", "🎼", "Grupo", "Orquestra", "Descubra os 15 combos", 15, c => c.Combos.Count, 2000), new("final", "🔗", "Grupo", "Golpe Final", "Solte 5 golpes finais em grupo", 5, c => D(c, "final"), 800),
        new("evento1", "🌠", "Mundo", "Lugar Certo, Hora Certa", "Ajude em um evento do mapa", 1, c => D(c, "evento"), 200), new("evento2", "🌌", "Mundo", "Sempre Presente", "Ajude em 25 eventos do mapa", 25, c => D(c, "evento"), 2000), new("segredo", "🗝️", "Mundo", "Olho Curioso", "Encontre 3 segredos", 3, c => c.Secrets.Count, 400), new("segredos", "🔮", "Mundo", "Nada Escondido", "Encontre os 12 segredos", 12, c => c.Secrets.Count, 2000),
        new("coleta", "🌿", "Mundo", "Mãos Sujas", "Colha 100 vezes", 100, c => c.Prof.Values.Sum(v => (long)v), 500), new("conjunto", "🧥", "Mundo", "Bem Vestido", "Vista um conjunto completo", 1, c => Sets.Any(s => c.SetCount(s) == s.Items.Length) ? 1 : 0, 800), new("forja", "🔨", "Mundo", "Aço que Canta", "Vista um item forjado até +7", 7, c => c.Eq.Values.Select(b => (long)b.Plus).DefaultIfEmpty(0).Max(), 1500),
        new("raide1", "👹", "Grupo", "As Coroas de Volta", "Vença a raide do Devorador com 4 ou mais heróis", 1, c => D(c, "raide"), 5000), new("abismo1", "🕳️", "Abismo", "Olhando para Baixo", "Chegue ao andar 5 do Abismo", 5, c => c.Abyss, 500), new("abismo2", "🌑", "Abismo", "Ele Olha de Volta", "Chegue ao andar 10 do Abismo", 10, c => c.Abyss, 1500), new("abismo3", "⚫", "Abismo", "Sem Fundo", "Chegue ao andar 20 do Abismo", 20, c => c.Abyss, 5000),
    ];

    public const int AbyssLv = 10; public static readonly int[] AbyssPrize = [3000, 2000, 1000];
    public static readonly BlessDef[] Blessings =
    [
        new("furia", "⚔️", "Fúria", "+12% de dano", .12), new("sede", "🩸", "Sede", "2% do dano vira vida", .02), new("pressa", "💨", "Pressa", "Técnicas recarregam 6% mais rápido", .06),
        new("casca", "🛡️", "Casca", "Você recebe 8% menos dano", .08), new("folego", "💧", "Fôlego", "+20% de recuperação de energia", .20), new("tempo", "⏳", "Areia", "+25 segundos agora", 25),
    ];
    public static readonly string[][] AbyssPacks = [["wolf", "boar", "acid_slime"], ["goblin", "goblin", "bandit"], ["skeleton", "spider", "skeleton"], ["orc", "cursed_knight", "bandit"], ["necro", "troll", "gargoyle"]];
    public static readonly (string Mob, string Name)[] AbyssBosses = [("orc", "Gorm, o Faminto"), ("cursed_knight", "A Armadura Vazia"), ("spider", "Mãe do Escuro"), ("troll", "O Que Rasteja"), ("necro", "Voz do Fundo")];
}
