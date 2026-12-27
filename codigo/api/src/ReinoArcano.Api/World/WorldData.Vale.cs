namespace ReinoArcano.Api.World;

public record HomeTier(string Name, string Text, int Price, double W, double D); // W e D: metade da largura e do fundo da sala, em metros
// Conteúdo da v96: o Vale das Três Chamas (4 contra 4), a casa própria e o laço de mestre e aprendiz.
public static partial class Data
{
    // ---------- Vale ----------
    public const int ValeLv = 10, ValeSize = 4, ValeGoal = 300; public const double ValeW = 27, ValeD = 56, FlameR = 5.5, ValeTime = 420, ValeWait = 20, ValeBack = 8, FlamePace = .22; // FlamePace: quanto uma pessoa a mais enche por segundo
    public static readonly (double X, double Z)[] Flames = [(-17, -20), (0, 0), (17, 20)]; // simétricas: girar o mapa meia volta dá o mesmo mapa
    public const int ValeKill = 3;
    // ---------- casa ----------
    public const int HomeLv = 10;
    public static readonly HomeTier[] HomeTiers = [new("Cabana", "Uma sala, um fogo e a parede para os primeiros troféus.", 5000, 6, 5), new("Casa de pedra", "Mais larga, com janelas altas, estante e mesa de verdade.", 30000, 8, 6.5), new("Salão do herói", "Colunas, lustre e lugar para receber o reino inteiro.", 150000, 11, 8.5)];
    public const int HomeThemes = 5;
    // cada troféu e as façanhas que o provam: assim as vitórias antigas também contam
    public static readonly (string Id, string[] By)[] HomeTrophies = [("krag", ["krag"]), ("malakor", ["malakor"]), ("guardiao", ["guardiao", "run_cripta"]), ("vulkar", ["vulkar", "run_fornalha"]), ("sineiro", ["sineiro", "run_catedral"]), ("glacius", ["glacius"]), ("mundial", ["mundial"]), ("hidra", ["hidra", "rei", "run_raiz", "run_trono"]), ("raide", ["raide"]), ("azhurel", ["azhurel"]), ("ysgarth", ["coracao", "run_carcaca"])];
    public static string[] TrophiesOf(Character c) => [.. HomeTrophies.Where(t => t.By.Any(k => c.Deeds.GetValueOrDefault(k) > 0)).Select(t => t.Id)];
    // ---------- mestre e aprendiz ----------
    public const int MasterLv = 30, PupilLv = 24, GradLv = 30, PupilMax = 3; public const double BondXp = 1.3, BondR = 60, MasterXp = .012;
    public static readonly int[] BondSteps = [10, 20, 30];
    private static TitleDef[] ValeTitles => [new("tres_chamas", "das Três Chamas", "Vença 10 batalhas no Vale", c => c.Deeds.GetValueOrDefault("vale") >= 10), new("mestre", "o Mestre", "Forme um aprendiz", c => c.Deeds.GetValueOrDefault("formou") >= 1), new("mestre5", "Mestre de Mestres", "Forme cinco aprendizes", c => c.Deeds.GetValueOrDefault("formou") >= 5), new("anfitriao", "de Portas Abertas", "Receba 10 corações na sua casa", c => c.Deeds.GetValueOrDefault("coracoes") >= 10)];
}
