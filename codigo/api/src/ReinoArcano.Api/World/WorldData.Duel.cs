namespace ReinoArcano.Api.World;

// X1 nivelado pelas técnicas (estudo em docs/BALANCO-X1.md). Isto só vale na arena: contra monstro nada muda.
public static partial class Data
{
    // quanto o kit da classe rende em cada fase: técnica nova entra e a conta muda. Entre dois níveis, o valor caminha em linha reta
    public static readonly int[] DuelLv = [5, 10, 20];
    public static readonly Dictionary<string, double[]> DuelK = new() { ["mage"] = [1.45, 1.46, 1.47], ["warrior"] = [0.60, 0.46, 0.44], ["archer"] = [1.35, 1.23, 1.20], ["dark_mage"] = [0.71, 0.99, 1.06] };
    // ajuste de cada técnica
    public static readonly Dictionary<string, double> DuelSkill = new()
    {
        ["basic_sword"] = 1.1, ["heavy_cleave"] = .8, ["heroic_charge"] = 1.05, ["whirlwind"] = .8, ["seismic_slam"] = 1.05, ["war_flame_blade"] = 1.15, ["war_war_cry"] = 1.7,
        ["basic_arrow"] = .8, ["rapid_shot"] = .55, ["piercing_arrow"] = 1.25, ["arrow_rain"] = 2.2, ["arc_poison_arrow"] = 1.3, ["arc_wind_step"] = .9, ["evasive_leap"] = 1.35,
        ["basic_shadow"] = .7, ["shadow_lance"] = .9, ["abyss_pit"] = 1.25, ["shadow_nova"] = 1.75, ["dk_abyss_chains"] = 1.2, ["raise_dead"] = 2.15, ["dk_necro_pact"] = 1.45,
        ["basic_arcane"] = .75, ["storm"] = .7, ["slash"] = .9, ["ice"] = .45, ["wave"] = .9, ["meteor"] = 1.7, ["quake"] = 1.25, ["tornado"] = 1.9, ["roots"] = .55, ["pillar"] = 1, ["spikes"] = .95, ["rockfall"] = .8, ["horizon"] = .8,
    };
    // confronto direto: quanto a primeira classe tira a mais (ou a menos) da segunda. O outro lado recebe o inverso
    public static readonly Dictionary<string, double> DuelVs = new() { ["mage>warrior"] = 1.16, ["dark_mage>mage"] = 0.87 };
    public static double DuelAgainst(string a, string b) => DuelVs.TryGetValue(a + ">" + b, out var v) ? v : DuelVs.TryGetValue(b + ">" + a, out v) ? 1 / v : 1;
    // v171: o caminho escolhido também pesa no X1. Medido com os robôs (BalanceTests, montagens "a" e "b"): o Guerreiro só com caminhos "a" vencia 31% das lutas
    // e só com "b" vencia 74%; a média dos dois dava 50% e escondia o buraco. Cada classe tem um ajuste para as técnicas no caminho "a" e outro para as no "b".
    public static readonly Dictionary<string, double[]> DuelPath = new() { ["mage"] = [0.92, 1.09], ["warrior"] = [1.17, 0.85], ["archer"] = [0.93, 1.08], ["dark_mage"] = [1, 1] };
    public static double DuelPathMul(string cls, string? key) => key is null ? 1 : DuelPath[cls][key == "a" ? 0 : 1];
    // v171: o tipo de arma também pesa. No X1 só o Dmg da arma entrava na conta (o Taken não), e os tipos abrem por nível: com Duas Espadas o Guerreiro
    // vencia 63% e com a Espada de começo 42%. Ajuste de cada tipo, medido com os robôs (ferramenta "fita"). Quem não está aqui vale 1: são os tipos de
    // golpe básico curto em classe de longe (facas, lâmina arcana, foice, athame) e os do Mago, que os robôs não sabem jogar; o painel "Balanço da temporada" mede esses com gente.
    public static readonly Dictionary<string, double> DuelArm = new() { ["sword_1h"] = 1.05, ["dual_sword"] = 0.88, ["sword_shield"] = 0.92, ["axe_2h"] = 0.95, ["spear"] = 0.97, ["greatsword"] = 0.96, ["hammer"] = 0.93, ["katana"] = 0.94, ["longbow"] = 0.96, ["crossbow"] = 0.97, ["skullstaff"] = 1.07 };
    public static double DuelArmMul(string arm) => DuelArm.GetValueOrDefault(arm, 1);
    public static double DuelMul(string cls, int lv, string by)
    {
        var k = DuelK[cls]; var i = 0; while (i < DuelLv.Length - 2 && lv > DuelLv[i + 1]) i++;
        var f = Math.Clamp((lv - DuelLv[i]) / (double)(DuelLv[i + 1] - DuelLv[i]), 0, 1); return (k[i] + (k[i + 1] - k[i]) * f) * DuelSkill.GetValueOrDefault(by, 1);
    }
}
