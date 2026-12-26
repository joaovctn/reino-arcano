namespace ReinoArcano.Api.World;

// Raiz Afogada (nível 23): a Hidra tem o corpo fechado enquanto houver cabeça. Cada toco precisa ser queimado, senão a cabeça volta.
// Sala do Trono (nível 26): o Rei Sem Nome troca de mecânica a cada golpe grande e, na segunda fase, levanta a sombra de cada herói.
public partial class Zone
{
    public const double StumpHold = 2, StumpBack = 13, StumpBackSolo = 22, HeartOpen = 14; public const int StumpR = 3;
    private static readonly (double X, double Z)[] HeadAt = [(-7.5, 88), (0, 84), (7.5, 88)];
    private void Roots(Run r)
    {
        r.Kind = "raiz"; r.Boss = "Hidra de Morvane"; r.Total = 3; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ); r.GateZ = cz + 46;
        Bog(r, cx, cz + 27, "drowned:escudeiro", "drowned", "drowned", "hag:curandeiro", "drowned:atirador");
    }
    private void Bog(Run r, double x, double z, params string[] who)
    {
        for (int i = 0; i < who.Length; i++) { var a = i * Math.Tau / who.Length; var s = who[i].Split(':'); GiveJob(Spawn(s[0], x + Math.Cos(a) * 3.8, z + Math.Sin(a) * 3.8, r.Lv, r.Inst, Scale(r.Lv, s[0]) * 1.25 * r.HpK, Scale(r.Lv, s[0]) * 1.05, camp: r.Kind), s.Length > 1 ? s[1] : null); }
    }
    private Mob Head(Run r, int i, double hp = 1)
    {
        var (x, z) = HeadAt[i]; var h = Spawn("hydra_head", Data.CryptX - 14 + x, Data.CryptZ + z, r.Lv, r.Inst, Scale(r.Lv, "hydra_head") * 2.4 * r.HpK, Scale(r.Lv, "hydra_head"), 1, null, "cabeca" + i); h.Job = "conjurador"; h.Title = "Cabeça da Hidra"; h.Hp = h.MaxHp * hp;
        foreach (var p in Players.Values) if (p.Inst == r.Inst && !p.Dead) h.Threat.TryAdd(p.Id, .5); return h;
    }
    private void RootsStep(Run r, Mob m)
    {
        if (r.Done) return; if (m == r.Core) { r.Stage = 3; r.Plates = []; r.Shield = false; Purge(q => q.Inst == r.Inst && q.Camp.Id.StartsWith("cabeca")); Reward(r); return; }
        if (m.Camp.Id.StartsWith("cabeca")) { if (r.Core is not { Alive: true }) return; var i = m.Camp.Id[6] - '0'; var (x, z) = HeadAt[i]; r.Plates.Add(new Plate { X = Data.CryptX - 14 + x, Z = Data.CryptZ + z, Id = i, Back = Alone(r) ? StumpBackSolo : StumpBack }); Tell(r, "hydra", "cut", Math.Round(Data.CryptX - 14 + x, 1), Math.Round(Data.CryptZ + z, 1)); return; }
        if (m.Camp.Id == "mae") for (int i = 0; i < 5; i++) { var a = i * Math.Tau / 5; var t = Spawn("bogtoad", m.X + Math.Cos(a) * 3, m.Z + Math.Sin(a) * 3, r.Lv, r.Inst, Scale(r.Lv, "bogtoad") * .3 * r.HpK, Scale(r.Lv, "bogtoad") * .5, .5, camp: r.Kind); t.Poor = true; foreach (var p in Players.Values) if (p.Inst == r.Inst) t.Threat.TryAdd(p.Id, .5); }
        if (r.Core is not null || Mobs.Any(q => q.Inst == r.Inst && q.Alive)) return; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ); r.Stage++; Tell(r, "furnace", "open");
        if (r.Stage == 1)
        {
            r.GateZ = cz + 78; Bog(r, cx, cz + 54, "hag:conjurador", "drowned", "drowned", "hag:curandeiro");
            var toad = Spawn("bogtoad", cx, cz + 66, r.Lv, r.Inst, Scale(r.Lv, "bogtoad") * 6 * r.HpK, Scale(r.Lv, "bogtoad") * 1.15, 2, null, "mae"); toad.Title = "Mãe dos Sapos";
        }
        else { r.GateZ = 1e9; r.Core = Spawn("hydra", cx, cz + 95, r.Lv + 1, r.Inst, Scale(r.Lv, "hydra") * 15 * r.HpK, Scale(r.Lv, "hydra") * 1.1, 1, r.Boss, "hidra"); r.Shield = true; for (int i = 0; i < 3; i++) Head(r, i); Tell(r, "hydra", "wake"); }
    }
    public void StrikeForTest(Player p, Mob m, double dmg) => Strike(p, m, dmg, 0, "teste");
    private bool Alone(Run r) => Players.Values.Count(p => p.Inst == r.Inst) < 2;
    private void TickRoots(Run r, double dt)
    {
        if (r.Core is not { Alive: true } boss) return; var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray();
        if (r.OpenT > 0) { if ((r.OpenT -= dt) > 0) return; r.Shield = true; for (int i = 0; i < 3; i++) Head(r, i, .75); Tell(r, "hydra", "back"); return; }
        foreach (var s in r.Plates.ToArray())
        {
            if (s.T < StumpHold && team.Any(p => Dist(p.X, p.Z, s.X, s.Z) < StumpR)) { if ((s.T += dt) >= StumpHold) { Tell(r, "hydra", "burn", s.X, s.Z); s.Back = 1e9; } continue; } // fogo pega em dois segundos
            if (s.T >= StumpHold) continue; s.T = Math.Max(0, s.T - dt * .5); if ((s.Back -= dt) > 0) continue; r.Plates.Remove(s); Head(r, s.Id, .6); Tell(r, "hydra", "grow", s.X, s.Z);
        }
        if (r.Plates.Count < 3 || r.Plates.Any(s => s.T < StumpHold)) return;
        r.Plates = []; r.Shield = false; r.OpenT = HeartOpen; boss.Fx["expose"] = (Now + HeartOpen, 0, "", 0, Now + 99); Tell(r, "hydra", "heart", HeartOpen);
    }

    // ---------- Sala do Trono ----------
    private void Throne(Run r)
    {
        r.Kind = "trono"; r.Boss = "O Rei Sem Nome"; r.Total = 1; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ);
        r.Core = Spawn("nameless", cx, cz + 78, r.Lv + 1, r.Inst, Scale(r.Lv, "nameless") * 26 * r.HpK, Scale(r.Lv, "nameless") * 1.45, 1.35, r.Boss, "rei");
    }
    private static readonly string[] KingTurn = ["ondas", "abrigo", "fuga"]; // o rei alterna as três
    private static string MechOf(Mob m, string kind) => kind == "ciclo" ? KingTurn[m.Turn++ % KingTurn.Length] : kind;
    // segunda fase: a sombra de cada herói se levanta com o nome dele
    private void Shades(Mob m)
    {
        foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && !p.Dead)
        {
            var a = rng.NextDouble() * Math.Tau; var s = Spawn("kingsguard", m.X + Math.Cos(a) * 8, m.Z + Math.Sin(a) * 8, m.Lv, m.Inst, Scale(m.Lv, "kingsguard") * 1.6, Scale(m.Lv, "kingsguard") * .9); s.Title = $"Sombra de {p.Name}"; s.Threat[p.Id] = 50;
            p.Say("king", "shade");
        }
    }

    // ---------- a escolha pessoal do capítulo 6 ----------
    private void ChooseFate(Player p, string side)
    {
        if (Data.FateOf(p.C) != "") return; Deed(p, "nomes_" + side); p.C.QuestN = 1; p.C.Title = side == "a" ? "voz_afogados" : "guarda_silencio"; p.Ver++; p.Say("quest", "ready", Data.Quests[p.C.Quest].Id); p.Say("fate", side);
        foreach (var o in Players.Values) o.Say("sys", side == "a" ? $"{p.Name} leu os nomes dos afogados em voz alta na praça." : $"{p.Name} queimou o livro do rei."); SendMe(p); Checkpoint?.Invoke(p);
    }
}
