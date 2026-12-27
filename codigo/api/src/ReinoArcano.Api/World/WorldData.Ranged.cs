namespace ReinoArcano.Api.World;

// Arqueiro e Mago das Trevas contra monstro. Nada disto vale na arena: lá a conta é de WorldData.Duel.cs.
public static partial class Data
{
    // derrubar três monstros levava de duas a cinco vezes o tempo do Guerreiro (medido no simulador, docs/BALANCO-PVE.md)
    public const double HuntArcher = 1.45, HuntShadow = 1.28, StrongShot = 1.7;
    public static double Hunt(string cls) => cls switch { "archer" => HuntArcher, "dark_mage" => HuntShadow, _ => 1 };
    public static HashSet<string> Piercers => piercers;
    private static readonly HashSet<string> piercers = ["piercing_arrow", "shadow_lance", "arc_hunt", "dk_reaper", "arc_dragon", "dk_gate"];
}
