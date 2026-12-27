namespace ReinoArcano.Api.World;

// As cinco posturas do guerreiro. Dmg vale para tudo; Hit, Cd, Range e Targets só para o golpe básico; Poise é o quanto desequilibra.
// O machado bate devagar e abre a guarda; a lança alcança longe e pega poucos; nenhuma ganha das outras em tudo.
public record Arm(double Dmg, double Taken, double Hit = 1, double Cd = 1, double Range = 0, int Targets = 6, double Poise = 1);
public static partial class Data
{
    public static readonly Dictionary<string, Arm> Arms = new()
    {
        ["sword_1h"] = new(1, 1), ["dual_sword"] = new(1.15, 1.05, Cd: .82, Poise: .9), ["sword_shield"] = new(.94, .82),
        ["axe_2h"] = new(1.1, 1.03, 1.3, 1.28, .6, 8, 1.35), ["spear"] = new(1.05, 1, 1.02, 1.04, 2, 3, 1.05),
    };
    public static Arm ArmOf(string s) => Arms.GetValueOrDefault(s) ?? Arms["sword_1h"];
    public static Skill Armed(string stance, Skill s) { var a = ArmOf(stance); return s with { Mult = s.Mult * a.Hit, Cd = s.Cd * a.Cd, Range = s.Range + a.Range, Targets = a.Targets }; }
}
