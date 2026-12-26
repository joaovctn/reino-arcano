namespace ReinoArcano.Api.World;

// As mesmas tabelas de src/enemies/tactics_calc.js (tests/v66.test.mjs confere se os números batem).
public record LeapDef(string Kind, double Min, double Max, double Wind, double Air, double Cd, double R, double Mul);
public record MechZone(double At, double R0, double R1, double Fuse, double Mul, bool Aim = false);

public static class Tactics
{
    public static readonly Dictionary<string, LeapDef> Leaps = new()
    {
        ["wolf"] = new("salto", 5, 14, .50, .42, 5.0, 2.1, 1.00), ["boar"] = new("investida", 6, 16, .60, .50, 6.0, 2.2, 1.15), ["acid_slime"] = new("salto", 5, 12, .60, .55, 6.0, 2.4, 1.00),
        ["goblin"] = new("salto", 5, 13, .50, .42, 5.5, 2.0, 1.00), ["bandit"] = new("investida", 6, 15, .50, .38, 5.5, 2.1, 1.10), ["skeleton"] = new("investida", 5, 14, .55, .45, 6.0, 2.1, 1.10),
        ["spider"] = new("salto", 5, 16, .45, .48, 4.5, 2.4, 1.10), ["orc"] = new("investida", 6, 16, .65, .50, 6.0, 2.5, 1.25), ["cursed_knight"] = new("investida", 6, 16, .55, .42, 5.5, 2.4, 1.20),
        ["minotaur"] = new("investida", 7, 20, .65, .52, 6.0, 2.9, 1.35), ["troll"] = new("salto", 6, 17, .75, .62, 7.0, 3.4, 1.30), ["gargoyle"] = new("salto", 6, 18, .50, .50, 5.0, 2.7, 1.20),
        ["drowned"] = new("investida", 5, 13, .65, .45, 6.5, 2.2, 1.10), ["bogtoad"] = new("salto", 6, 20, .60, .62, 4.5, 3.2, 1.25), ["kingsguard"] = new("investida", 6, 18, .50, .42, 5.0, 2.5, 1.25), ["nameless"] = new("investida", 7, 20, .55, .42, 5.5, 2.8, 1.25),
        ["storm_wolf"] = new("salto", 6, 20, .45, .42, 4.2, 2.5, 1.20), ["sky_golem"] = new("investida", 6, 16, .80, .60, 6.5, 3.4, 1.45), ["high_wyvern"] = new("salto", 7, 24, .55, .55, 4.6, 3.6, 1.30), ["ash_lord"] = new("investida", 6, 18, .60, .45, 5.4, 2.9, 1.30),
        ["broken_seraph"] = new("salto", 8, 26, .50, .50, 4.0, 3.2, 1.35), ["star_eater"] = new("investida", 7, 24, .55, .45, 4.4, 3.6, 1.45), ["hollow_giant"] = new("salto", 7, 20, .95, .70, 6.0, 5.2, 1.60), ["sky_king"] = new("investida", 9, 24, .80, .55, 6.0, 4.6, 1.40),
    };
    public const double LeapGap = 1.1;
    private static readonly (double T, double Side)[] Cut = [(.25, 0), (1.1, -3), (1.1, 3), (1.9, 0), (1.5, -5), (1.5, 5)];

    /// <summary>Onde o alvo vai estar daqui a t segundos, sem passar de max metros de quem salta. w = curva que ele vem fazendo (rad/s): correr em círculo também é previsível.</summary>
    public static (double X, double Z) Lead(double fx, double fz, double tx, double tz, double vx, double vz, double t, double max = 1e9, double w = 0)
    {
        w = Math.Clamp(w, -1.2, 1.2); double s = Math.Abs(w) < .05 ? t : Math.Sin(w * t) / w, c = Math.Abs(w) < .05 ? 0 : (1 - Math.Cos(w * t)) / w;
        double x = tx + vx * s - vz * c, z = tz + vz * s + vx * c, dx = x - fx, dz = z - fz, d = Math.Sqrt(dx * dx + dz * dz);
        return d > max ? (fx + dx / d * max, fz + dz / d * max) : (x, z);
    }
    /// <summary>Quem persegue vai atrás; os outros correm para a frente de quem foge, um de cada lado.</summary>
    public static (double X, double Z) Chase(int slot, double tx, double tz, double vx, double vz)
    {
        var sp = Math.Sqrt(vx * vx + vz * vz); if (sp < 3) return (tx, tz);
        var (t, side) = Cut[(slot % Cut.Length + Cut.Length) % Cut.Length]; double fx = vx / sp, fz = vz / sp, ahead = Math.Min(sp * t, 16);
        return (tx + fx * ahead - fz * side, tz + fz * ahead + fx * side);
    }
    public static double ChaseMul(double d, double run) => run < 3 ? 1 : 1 + .45 * Math.Clamp((d - 4) / 8, 0, 1);

    public static readonly Dictionary<string, (double Hp, double Dmg, double Speed, string Name)> Jobs = new() { ["curandeiro"] = (.85, .6, .95, "Curandeiro"), ["escudeiro"] = (1.2, .9, .95, "Escudeiro"), ["atirador"] = (.85, .85, 1, "Atirador"), ["conjurador"] = (1, 1, 1, "Conjurador") };
    public static readonly Dictionary<string, string[]> PackJobs = new()
    {
        ["goblin"] = ["atirador", "curandeiro"], ["bandit"] = ["escudeiro", "atirador"], ["skeleton"] = ["escudeiro", "atirador", "curandeiro"], ["orc"] = ["escudeiro", "curandeiro"], ["cursed_knight"] = ["escudeiro", "atirador", "curandeiro"],
        ["necro"] = ["conjurador", "curandeiro", "conjurador", "conjurador", "curandeiro", "conjurador"], ["drowned"] = ["escudeiro", "atirador"], ["hag"] = ["conjurador", "curandeiro", "conjurador", "conjurador", "curandeiro"], ["kingsguard"] = ["escudeiro", "atirador"], ["ash_lord"] = ["conjurador", "conjurador", "curandeiro"], ["broken_seraph"] = ["conjurador", "curandeiro", "conjurador"],
    };
    public const double HealCd = 5, HealCast = 1.4, HealR = 18, HealPct = .12, HealBreak = .15; // aqui também se corta a cura com dano: 15% da vida dele durante o canto
    public const double GuardFront = 1.05, GuardBlock = .3, GuardArea = .7, GuardBack = 1.25, GuardBreak = .4, GuardStun = 2.4;
    public const double ShotCd = 2.6, ShotWind = .7, ShotSpeed = 24, ShotNear = 11, ShotFar = 24, ShotR = 1.3;

    public static readonly Dictionary<string, string> BossMechs = new() { ["krag"] = "escudo", ["malakor"] = "fuga", ["mundial"] = "ondas", ["guardiao"] = "abrigo", ["glacius"] = "abrigo", ["morvane"] = "ondas", ["rei"] = "ciclo", ["azhurel"] = "ciclo" };
    public const double MechFirst = 9, MechEvery = 19, MechFury = 14, MechReach = 34;
    public const double ShieldDur = 9, ShieldPct = .07, ShieldMul = 2.4, ShieldR = 24, ShieldOpen = 4;
    public static readonly Dictionary<string, (double Dur, MechZone[] Zones)> Mechs = new()
    {
        ["fuga"] = (2.7, [new(0, 0, 15, 2.7, 3.0)]), ["abrigo"] = (3.2, [new(0, 6.5, 30, 3.2, 3.0)]),
        ["ondas"] = (4.6, [new(0, 0, 9, 1.8, 2.2), new(1.4, 9, 18, 1.8, 2.2), new(2.8, 18, 27, 1.8, 2.2)]),
    };
}
