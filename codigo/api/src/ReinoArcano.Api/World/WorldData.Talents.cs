namespace ReinoArcano.Api.World;

// Talentos (um ponto por nível acima do 30) e especialização (nível 40). Nada disto vale na arena: o X1 continua nivelado só por classe.
public record Talent(string Id, string Branch, string Icon, string Name, string Text, double Per, int Max, int Need); // Need: pontos já gastos no ramo para abrir
public record SpecDef(string Id, string Cls, string Icon, string Name, string Text, string Sign);

public static partial class Data
{
    public const int TalentFrom = 30, SpecLv = 40, TalentReset = 5000, SpecSwap = 20000;
    public static readonly Talent[] Talents =
    [
        new("lamina", "furia", "🗡️", "Lâmina Afiada", "+1% de dano por ponto", .01, 10, 0), new("precisao", "furia", "🎯", "Olho Frio", "+0,6% de chance de crítico por ponto", .006, 10, 0), new("algoz", "furia", "👹", "Algoz", "+1,5% de dano em chefes, presas e guardiões por ponto", .015, 10, 10), new("executor", "furia", "☠️", "Executor", "+30% de dano em quem está com menos de 20% da vida", .30, 1, 25),
        new("carne", "ferro", "❤️", "Carne Dura", "+1% de vida por ponto", .01, 10, 0), new("pele", "ferro", "🪨", "Pele de Pedra", "−0,8% de dano recebido por ponto", .008, 10, 0), new("sede", "ferro", "🩸", "Sede", "+0,3% do dano vira vida por ponto", .003, 10, 10), new("teimoso", "ferro", "⚓", "Teimoso", "Um golpe que mataria deixa você com 15% da vida. Uma vez a cada 90 segundos", 1, 1, 25),
        new("ritmo", "astucia", "⏳", "Ritmo", "Técnicas recarregam 0,8% mais rápido por ponto", .008, 10, 0), new("folego", "astucia", "💨", "Fôlego Longo", "Vigor volta 4% mais rápido por ponto", .04, 10, 0), new("faro", "astucia", "🪙", "Faro de Mercador", "+2% de ouro por ponto", .02, 10, 10), new("eco", "astucia", "🌀", "Eco", "12% de chance de uma técnica não gastar recarga", .12, 1, 25),
    ];
    public static readonly Dictionary<string, Talent> TalentById = Talents.ToDictionary(t => t.Id);
    public static readonly SpecDef[] Specs =
    [
        new("guardiao", "warrior", "🛡️", "Guardião", "Leva 14% menos dano e segura a atenção dos monstros com o dobro de força.", "Muralha de Escudo dura 4 s a mais e protege os aliados em volta por 3 s."),
        new("berserker", "warrior", "🪓", "Berserker", "Quanto menos vida, mais forte: até +40% de dano.", "Cada inimigo derrubado devolve 5% da sua vida."),
        new("atirador", "archer", "🎯", "Franco-Atirador", "+30% de dano em alvos a mais de 14 m.", "O terceiro tiro da série é sempre crítico."),
        new("sombra", "archer", "🌫️", "Sombra", "+22% de dano em alvos a menos de 9 m.", "Depois de rolar, 3 s com +40% de chance de crítico."),
        new("piromante", "mage", "🔥", "Piromante", "+22% de dano de fogo.", "Quem morre queimando explode e fere os vizinhos."),
        new("criomante", "mage", "❄️", "Criomante", "+22% de dano de gelo e água, e leva 6% menos dano.", "Inimigos com frio levam 25% a mais de tudo que você lança."),
        new("lich", "dark_mage", "👑", "Senhor dos Mortos", "Os mortos erguidos batem 45% mais forte.", "Erguer os Mortos recarrega 30% mais rápido."),
        new("ceifador", "dark_mage", "🌙", "Ceifador", "+22% de dano em inimigos amaldiçoados ou envenenados.", "+40% de dano em quem está com menos de um quarto da vida."),
    ];
    public static SpecDef? SpecOf(Character c) => c.Spec == "" ? null : Specs.FirstOrDefault(s => s.Id == c.Spec && s.Cls == c.Cls);
    public static int TalentPoints(Character c) => Math.Max(0, c.Level - TalentFrom);
    public static int TalentSpent(Character c) => c.Tal.Values.Sum();
    public static int BranchSpent(Character c, string branch) => c.Tal.Sum(t => TalentById[t.Key].Branch == branch ? t.Value : 0);
    // conserta o que veio gravado: talento que não existe, pontos demais ou ramo sem base
    public static Dictionary<string, int> CleanTalents(Character c)
    {
        var ok = (c.Tal ?? []).Where(t => TalentById.ContainsKey(t.Key) && t.Value > 0).ToDictionary(t => t.Key, t => Math.Min(t.Value, TalentById[t.Key].Max));
        return ok.Values.Sum() > TalentPoints(c) ? [] : ok;
    }
}
