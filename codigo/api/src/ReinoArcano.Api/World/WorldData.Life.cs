namespace ReinoArcano.Api.World;

public record FindDef(string Id, string Icon, string Name, int Lv, string Where);
/// <summary>Facção: ganha respeito quem caça os inimigos dela. Só a facção jurada dá a bênção.</summary>
public record FactionDef(string Id, string Icon, string Name, string Color, string Lead, string Motto, string Perk, string[] Foes, string ItemA, string ItemB, string Title);

// Conteúdo da v69: procurar grupo, facções e baú.
public static partial class Data
{
    public static readonly FindDef[] Finds =
    [
        new("cripta", "🕯️", "Cripta dos Esquecidos", CryptLv, "O líder abre a porta na praça"), new("fornalha", "🌋", "Fornalha Profunda", FurnaceLv, "O líder abre a porta na praça"), new("abismo", "🕳️", "Abismo", AbyssLv, "O líder abre a porta na praça"), new("raide", "👹", "Raide do Devorador", RaidLv, "De 4 a 8 heróis. O líder abre no menu do reino"), new("desafio", "⏱️", "Desafio da Semana", WeeklyLv, "O líder abre no menu do reino"), new("raiz", "🐍", "Raiz Afogada", RootLv, "O líder abre a porta na praça"), new("trono", "👑", "Sala do Trono", ThroneLv, "O líder abre a porta na praça"), new("carcaca", "🫀", "Carcaça de Ysgarth", CarcassLv, "O líder abre a porta na praça"), new("glacius", "❄️", "Glacius, nos Picos", 16, "Encontro no Posto da Geada"),
        new("mundial", "👹", "Chefe do reino", 8, "Siga a estrela no mapa quando ele aparecer"), new("caca", "🐾", "Caçada de elite", 8, "A região da presa aparece no mapa"), new("mundo", "⚔️", "Caçar juntos", 1, "Combinem o lugar pelo grupo"),
    ];
    public const int FindGap = 6; // diferença máxima de nível num grupo montado pelo quadro

    public static readonly int[] FacAt = [250, 900, 2200, 4500]; public const int FacLv = 5, FacSwap = 500, FacTasks = 3, FacNeed = 10, /* abates por tarefa; para espécie que só existe em terra de risco vale FacNeedOf (v172) */ FacTaskRep = 150, FacPriceA = 1200, FacPriceB = 3500;
    public static int FacRank(int rep) => FacAt.Count(n => rep >= n);
    public static int FacNeedOf(string mob) => RiskNeed(mob, FacNeed);
    private static Item[] FacItems =>
    [
        new("fac_manto_vigilia", "Manto da Vigília", "🛡️", Slot.Cloak, 3, 3, 8, 4, 14, 60, 600, "#2b3f6b", "#2b3f6b", "#c89b3c", "king", "+8% de crítico"),
        new("fac_bastiao", "Couraça do Bastião", "🏰", Slot.Armor, 4, 4, 15, 0, 43, 122, 1800, "#33415e", "#7d8aa3", "#c89b3c", "thorns", "Devolve 30% do golpe recebido"),
        new("fac_luvas_cinza", "Luvas de Cinza", "🌑", Slot.Gloves, 3, 3, 8, 8, 9, 22, 600, "#3b3842", "#5a5563", "#a78bfa", "haste", "Técnicas recarregam 8% mais rápido"),
        new("fac_sudario", "Sudário do Perjuro", "🕸️", Slot.Cloak, 4, 4, 15, 12, 17, 82, 1800, "#1d1a24", "#1d1a24", "#a78bfa", "king", "+8% de crítico"),
        new("fac_capuz", "Capa do Rastreador", "🐾", Slot.Cloak, 3, 3, 8, 7, 9, 45, 600, "#3d4a2b", "#3d4a2b", "#a8895a", "swift", "Recupera fôlego 40% mais rápido"),
        new("fac_garras", "Garras da Matilha", "🐺", Slot.Gloves, 4, 4, 15, 12, 15, 40, 1800, "#4a3a2b", "#6b5a45", "#c89b3c", "haste", "Técnicas recarregam 8% mais rápido"),
    ];
    public static readonly FactionDef[] Factions =
    [
        new("vigilia", "🛡️", "Vigília de Valdória", "#7ea6ff", "Sargento Ivo", "Enquanto um de nós estiver de pé, o portão não cai.", "Você recebe 1,5% menos dano por posto", ["goblin", "bandit", "orc", "hag", "kingsguard", "sky_golem", "hollow_giant"], "fac_manto_vigilia", "fac_bastiao", "escudo_valdoria"),
        new("cinza", "🌑", "Ordem da Cinza", "#b79cff", "Tobias, o Coveiro", "Todo morto que anda é uma promessa quebrada.", "Você causa 1,5% mais dano por posto", ["skeleton", "cursed_knight", "necro", "drowned", "ash_lord", "broken_seraph"], "fac_luvas_cinza", "fac_sudario", "voz_cinza"),
        new("trilha", "🐾", "Irmãos da Trilha", "#9fd27a", "Bento, o Mateiro", "A mata cobra. Nós só recolhemos.", "Monstros deixam 4% mais ouro por posto", ["wolf", "boar", "acid_slime", "spider", "troll", "gargoyle", "bogtoad", "storm_wolf", "high_wyvern", "star_eater"], "fac_capuz", "fac_garras", "senhor_trilha"),
    ];
    public static FactionDef? Fac(string? id) => Factions.FirstOrDefault(f => f.Id == id);

    public const int VaultBase = 20, VaultStep = 10; public static readonly int[] VaultCost = [500, 1500, 4000];
}
