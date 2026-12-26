namespace ReinoArcano.Api.World;

/// <summary>Regra da semana no Desafio: muda a luta para todo mundo igual.</summary>
public record RuleDef(string Id, string Icon, string Name, string Text);

// Conteúdo da v87: a raide do Devorador (4 a 8 heróis) e o Desafio da Semana.
public static partial class Data
{
    public const int RaidLv = 20, RaidMin = 4, DungeonMax = 4, WeeklyLv = 10;
    private static Species[] RaidMobs => [new("devourer", "Devorador de Coroas", 30, 5200, 100, 4.6, 700, 300, false, 60, 200, 1.2), new("watcher", "Olho do Devorador", 30, 2100, 62, 3.2, 120, 0, false, 60, 200, .9), new("lost_soul", "Alma Perdida", 30, 1500, 40, 2.6, 60, 0, false, 0, 200, .6)];
    private static Item[] RaidItems =>
    [
        new("dente_devorador", "Dente do Devorador", "🦷", Slot.Weapon, 4, 4, 30, 78, 0, 80, 8200, "#ff4a3a", "#1a0c10", "#c9a14a", "leech", "Cura 6% do dano causado"),
        new("couraca_coroas", "Couraça das Mil Coroas", "👑", Slot.Armor, 4, 4, 30, 8, 80, 240, 8000, "#2a1216", "#8a6a34", "#ffd36b", "thorns", "Devolve 30% do golpe recebido"),
        new("garras_devorador", "Garras Abissais", "🩸", Slot.Gloves, 4, 4, 30, 23, 29, 85, 7600, "#3a1014", "#5a1a1e", "#ffb35a", "haste", "Técnicas recarregam 8% mais rápido"),
        new("manto_vazio", "Manto do Vazio Faminto", "🕳️", Slot.Cloak, 4, 4, 30, 20, 35, 165, 7800, "#120a1c", "#120a1c", "#ff4a3a", "king", "+8% de crítico"),
    ];
    public static readonly string[] RaidLoot = ["dente_devorador", "couraca_coroas", "garras_devorador", "manto_vazio"];
    private static SetDef RaidSet => new("devorador", "👹", "Fome sem Fim", ["dente_devorador", "couraca_coroas", "garras_devorador", "manto_vazio"], [new(2, "hp", .10, "+10% de vida"), new(3, "atk", .09, "+9% de ataque"), new(4, "leech", .05, "5% do dano vira vida")]);

    public static readonly RuleDef[] Rules =
    [
        new("vidro", "🔻", "Vidro", "Você causa 60% mais dano e recebe 60% mais"), new("brasa", "☄️", "Céu em Brasa", "A cada 7 segundos cai fogo onde você está"),
        new("horda", "🐜", "Horda", "O dobro de inimigos, com metade da vida"), new("febre", "⚡", "Febre", "Suas técnicas recarregam 40% mais rápido, e os inimigos correm 35% mais"),
        new("jejum", "🚱", "Jejum", "Poções e regeneração não funcionam"), new("sangria", "🩸", "Sangria", "Você perde 1,5% da vida por segundo e cura 5% do dano que causa"),
        new("estopim", "💣", "Estopim", "Todo inimigo explode um segundo depois de cair"), new("gigantes", "🗿", "Gigantes", "Poucos inimigos, enormes e muito fortes"),
    ];
    public static readonly string[][] WeekPacks = [["skeleton", "spider", "cursed_knight"], ["orc", "goblin", "bandit"], ["necro", "skeleton", "gargoyle"], ["troll", "gargoyle", "necro"], ["drowned", "bogtoad", "hag"], ["kingsguard", "cursed_knight", "skeleton"]];
    public static readonly (string Mob, string Name, string Mech)[] WeekBosses = [("cursed_knight", "O Campeão Esquecido", "fuga"), ("orc", "Gorrak, Quebra-Portas", "ondas"), ("troll", "A Fome Branca", "abrigo"), ("bogtoad", "O Bucho", "ondas"), ("kingsguard", "Capitão de Ninguém", "ciclo"), ("gargoyle", "A Pedra que Vigia", "abrigo")];
    public static readonly int[] WeekPrize = [4000, 2500, 1500];
    // duas regras por semana, as mesmas para o reino inteiro; em oito semanas nenhuma dupla se repete
    public static string[] RulesOf(int week) { var a = Math.Abs(week) % Rules.Length; var step = 1 + Math.Abs(week) / Rules.Length % 3; var b = (a + step) % Rules.Length; if (a == 2 && b == 7 || a == 7 && b == 2) b = 0; return [Rules[a].Id, Rules[b].Id]; }
    private static TitleDef[] RaidTitles =>
    [
        new("mata_devorador", "Quem Devolveu as Coroas", "Vença o Devorador com o grupo completo", c => c.Deeds.GetValueOrDefault("raide") >= 1), new("faminto", "o Insaciável", "Vença o Devorador 10 vezes", c => c.Deeds.GetValueOrDefault("raide") >= 10),
        new("rei_semana", "Dono da Semana", "Termine uma semana em 1º no Desafio", c => c.Deeds.GetValueOrDefault("rei_semana") >= 1),
    ];
}
