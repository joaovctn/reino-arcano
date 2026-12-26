namespace ReinoArcano.Api.World;

public class Plate { public double X, Z, T, Back; public int Id; } // T: segundos em que o selo ainda fica aceso

// Fornalha Profunda: a masmorra que pede combinação. Dois selos ao mesmo tempo, gêmeos que se levantam
// e um golpe que o time divide. Sozinho dá: os tempos ficam maiores e o golpe, menor.
public partial class Zone
{
    public Run? RunOf(Player p) => runs.GetValueOrDefault(p.Inst);
    private void Furnace(Run r)
    {
        r.Kind = "fornalha"; r.Boss = "Vulkar, Coração da Fornalha"; r.Total = 3; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ); r.GateZ = cz + 46; Seals(r, cz + 34);
        Squad(r, cx, cz + 27, "orc", "goblin", "goblin", "goblin");
    }
    private void Squad(Run r, double x, double z, params string[] who) { for (int i = 0; i < who.Length; i++) { var a = i * Math.Tau / who.Length; Spawn(who[i], x + Math.Cos(a) * 3.5, z + Math.Sin(a) * 3.5, r.Lv, r.Inst, Scale(r.Lv, who[i]) * 1.4 * r.HpK, Scale(r.Lv, who[i]) * 1.1, camp: "fornalha" + z); } }
    private static void Seals(Run r, double z) => r.Plates = [new Plate { X = Data.CryptX - 24, Z = z }, new Plate { X = Data.CryptX - 4, Z = z }];
    private void Tell(Run r, params object[] ev) { foreach (var p in Players.Values) if (p.Inst == r.Inst) p.Say(ev); } // p.Say(ev[0], ev[1..]) mandava uma lista dentro da outra: o círculo do golpe pesado não aparecia na tela

    private void TickFurnace(Run r, double dt)
    {
        var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray(); var solo = Players.Values.Count(p => p.Inst == r.Inst) < 2;
        if (r.Plates.Count > 0)
        {
            foreach (var s in r.Plates) { s.T -= dt; if (team.Any(p => Dist(p.X, p.Z, s.X, s.Z) < 2.6)) { if (s.T <= 0) Tell(r, "seal", Math.Round(s.X, 1), Math.Round(s.Z, 1)); s.T = solo ? 14 : 2.5; } }
            if (r.Plates.All(s => s.T > 0)) { r.Plates = []; if (r.Shield) { r.Shield = false; Tell(r, "furnace", "unshield"); } else Open(r); }
        }
        if (r.TwinT > 0 && (r.TwinT -= dt) <= 0 && r.Twins.FirstOrDefault(t => t.Alive) is { } alive)
        {
            var old = r.Twins.First(t => t != alive); var back = Spawn(old.S.Id, alive.X + 2, alive.Z, old.Lv, r.Inst, old.MaxHp / old.S.Hp, old.Dmg / old.S.Dmg, old.Scale, old.Camp.BossName, "gemeo"); back.Hp = back.MaxHp * .5; back.Poor = true; foreach (var k in alive.Threat) back.Threat[k.Key] = k.Value; r.Twins = [alive, back]; Tell(r, "furnace", "twin");
        }
        if (r.Core is not { Alive: true } boss) return; if (!boss.Threat.Any()) return;
        if (r.ShareT > 0)
        {
            if ((r.ShareT -= dt) > 0) return; var hit = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead && Dist(p.X, p.Z, r.ShareX, r.ShareZ) < 7).ToArray();
            foreach (var p in hit) if (p.InvulnT <= 0) Wound(p, p.C.MaxHp * (solo ? .4 : .95 / hit.Length), boss, "golpe pesado"); return; // juntos, cada um leva uma parte
        }
        if ((r.CastT -= dt) <= 0 && team.Length > 0 && !r.Shield)
        {
            r.CastT = boss.Phase >= 3 ? 10 : 15; var t = team[rng.Next(team.Length)]; r.ShareT = 2.6; r.ShareX = t.X; r.ShareZ = t.Z; Tell(r, "share", Math.Round(t.X, 1), Math.Round(t.Z, 1), 7, 2.6, solo ? 1 : 0);
        }
    }
    private void Open(Run r)
    {
        double cx = Data.CryptX - 14, cz = Data.CryptZ; r.Stage++; Tell(r, "furnace", "open");
        if (r.Stage == 1)
        {
            r.GateZ = cz + 82; Squad(r, cx, cz + 56, "spider", "spider", "orc"); r.Twins = [Twin(r, -6, "Brasa, o Primeiro Irmão"), Twin(r, 6, "Cinza, o Segundo Irmão")];
        }
        else { r.GateZ = 1e9; r.Core = Spawn("orc", cx, cz + 98, r.Lv + 1, r.Inst, Scale(r.Lv, "orc") * 34 * r.HpK, Scale(r.Lv, "orc") * 1.5, 2, r.Boss, "vulkar"); r.CastT = 9; }
    }
    private Mob Twin(Run r, double dx, string name) => Spawn("cursed_knight", Data.CryptX - 14 + dx, Data.CryptZ + 72, r.Lv, r.Inst, Scale(r.Lv, "cursed_knight") * 5 * r.HpK, Scale(r.Lv, "cursed_knight") * .95, 1.35, name, "gemeo");
    private void FurnaceFallen(Run r, Mob m)
    {
        if (r.Twins.Contains(m)) { if (r.Twins.Any(t => t.Alive)) { r.TwinT = (Players.Values.Count(p => p.Inst == r.Inst) < 2 ? 14 : 7) * (r.Hero ? 1.8 : 1); // no heroico eles têm mais vida: o prazo cresce junto
            Tell(r, "furnace", "hurry", Math.Round(r.TwinT)); } else { r.TwinT = 0; r.Twins = []; Open(r); } }
        if (m == r.Core) { r.Stage = 3; Reward(r); }
    }
    // na troca de fase, Vulkar se cobre de rocha: só os dois selos quebram o escudo
    private void Encase(Mob m) { if (runs.TryGetValue(m.Inst, out var r) && r.Kind == "fornalha" && m == r.Core && !r.Shield) { r.Shield = true; r.ShareT = 0; Seals(r, Data.CryptZ + 92); Tell(r, "furnace", "shield"); } }
    private bool Shielded(Mob m) => m.Inst != 0 && runs.TryGetValue(m.Inst, out var r) && r.Shield && m == r.Core;
}
