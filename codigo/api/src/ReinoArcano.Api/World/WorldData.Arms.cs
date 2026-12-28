namespace ReinoArcano.Api.World;

// O arsenal: os tipos de arma de cada classe (espelho de src/meta/arms_calc.js). Dmg e Taken valem para tudo; Hit, Cd, Range e Targets só
// para o golpe básico; Poise é o quanto desequilibra; Lv é o nível em que o tipo abre. Targets 0 = o número da própria técnica.
// O machado bate devagar e abre a guarda; a lança alcança longe e pega poucos; nenhuma ganha das outras em tudo.
public record Arm(double Dmg, double Taken, double Hit = 1, double Cd = 1, double Range = 0, int Targets = 6, double Poise = 1, string Cls = "warrior", int Lv = 1);
public static partial class Data
{
    public static readonly Dictionary<string, Arm> Arms = new()
    {
        ["sword_1h"] = new(1, 1), ["dual_sword"] = new(1.15, 1.05, Cd: .82, Poise: .9), ["sword_shield"] = new(.94, .82),
        ["axe_2h"] = new(1.1, 1.03, 1.3, 1.28, .6, 8, 1.35), ["spear"] = new(1.05, 1, 1.02, 1.04, 2, 3, 1.05),
        ["greatsword"] = new(1.06, 1.02, 1.22, 1.18, 1.1, 10, 1.2, Lv: 5), ["hammer"] = new(1.08, .97, 1.5, 1.45, .3, 8, 1.7, Lv: 12), ["katana"] = new(1.1, 1.06, .96, .8, .5, 2, .85, Lv: 20),
        ["bow"] = new(1, 1, Targets: 0, Cls: "archer"), ["longbow"] = new(1, 1, 1.52, 1.5, 8, 0, 1.2, "archer", 5), ["crossbow"] = new(1, 1, 1.3, 1.28, -4, 3, 1.15, "archer", 12), ["knives"] = new(1, 1, .68, .6, -24, 0, .9, "archer", 20),
        ["staff"] = new(1, 1, Targets: 0, Cls: "mage"), ["wand"] = new(1, 1, .64, .58, -6, 0, .9, "mage", 5), ["spellblade"] = new(1, .92, 1.4, 1, -34, 5, 1.2, "mage", 12), ["astral"] = new(1, 1, 1.6, 1.55, 2, 4, 1.15, "mage", 20),
        ["grimoire_orb"] = new(1, 1, Targets: 0, Cls: "dark_mage"), ["scythe"] = new(1, .92, 1.6, 1.15, -35.5, 6, 1.25, "dark_mage", 5), ["skullstaff"] = new(1, 1, 1.55, 1.5, 2, 4, 1.15, "dark_mage", 12), ["athame"] = new(1, 1, .7, .6, -26, 0, .9, "dark_mage", 20),
    };
    // quem nunca escolheu (ou trouxe um tipo de outra classe) usa a arma de começo da classe dele
    public static string ArmId(Character c) => Arms.TryGetValue(c.Stance, out var a) && a.Cls == c.Cls ? c.Stance : c.Cls switch { "archer" => "bow", "mage" => "staff", "dark_mage" => "grimoire_orb", _ => "sword_1h" };
    public static Arm ArmOf(Character c) => Arms[ArmId(c)];
    public static bool CanArm(Character c, string s) => Arms.TryGetValue(s, out var a) && a.Cls == c.Cls && c.Level >= a.Lv;
    public static Skill Armed(Character c, Skill s) { var a = ArmOf(c); return s with { Mult = s.Mult * a.Hit, Cd = s.Cd * a.Cd, Range = s.Range + a.Range, Targets = a.Targets > 0 ? a.Targets : s.Targets }; }
}
