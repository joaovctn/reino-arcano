namespace ReinoArcano.Api.World;

// A raide do Devorador: 4 a 8 heróis, três fases, e cada classe com uma tarefa que só ela faz bem.
//   Guerreiro  → levanta a Muralha dentro do círculo do Esmagar: o golpe para nele e o chefe perde o equilíbrio
//   Arqueiro   → os Olhos voam alto e curam o chefe: só flecha fere de verdade
//   Mago       → a Casca em Brasa reduz o dano a um quinto: só magia arcana racha (gelo racha em dobro)
//   Necromante → as Almas andam até a boca do chefe e o curam: só quem fala com os mortos as para
// Faltou uma classe? A tarefa dela fica mais fácil e qualquer um faz: ninguém é barrado por não ter a classe certa.
public partial class Zone
{
    private void Raid(Run r, int n)
    {
        r.Kind = "raide"; r.Boss = "Azhul, Devorador de Coroas"; r.Total = 3; r.Real = n >= Data.RaidMin; if (!r.Real) r.HpK *= .85; r.CastT = 12; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ);
        r.Core = Spawn("devourer", cx, cz + 66, r.Lv + 1, r.Inst, Scale(r.Lv, "devourer") * 24 * r.HpK, Scale(r.Lv, "devourer") * 1.35, 2.1, r.Boss, "raide");
    }
    private bool Has(Run r, string cls) => Players.Values.Any(p => p.Inst == r.Inst && p.C.Cls == cls);
    // quanto o golpe vale contra as peças da raide
    private double RaidMul(Player p, Mob m, string by)
    {
        if (m.Inst == 0 || !runs.TryGetValue(m.Inst, out var r) || r.Kind != "raide") return 1;
        if (m.Camp.Id == "olho") return p.C.Cls == "archer" ? 1.4 : Has(r, "archer") ? .2 : .9;
        if (m.Camp.Id == "alma") return p.C.Cls == "dark_mage" ? 1.8 : Has(r, "dark_mage") ? .2 : .9;
        if (m != r.Core || r.Shell <= 0) return 1;
        if (by is not ("burn" or "poison" or "bleed" or "espinhos") && (p.C.Cls == "mage" || !Has(r, "mage")) && Now >= p.ShellAt) { p.ShellAt = Now + .35; r.Shell -= p.C.Cls != "mage" ? 1 : by is "ice" or "cataclysm" or "meteor" or "horizon" ? 2 : 1; if (r.Shell <= 0) { r.Shell = 0; m.Fx["expose"] = (Now + 6, p.Id, p.C.Cls, 0, Now + 99); Tell(r, "raid", "cracked", p.Name); } else Tell(r, "raid", "shell", r.Shell, r.ShellMax); }
        return .2;
    }
    private void RaidPhase(Run r, Mob m)
    {
        var k = m.Hp / m.MaxHp; var next = k < .33 ? 3 : k < .66 ? 2 : 1; if (next <= m.Phase) return; m.Phase = next; r.Stage = next - 1; r.CastT = 4; r.Turn = 0; m.SpecialT = 3; Tell(r, "raid", "phase", next);
    }
    private static readonly string[][] RaidPlan = [["esmagar", "olhos"], ["casca", "almas", "esmagar"], ["dividir", "esmagar", "olhos", "almas", "casca"]];
    private void TickRaid(Run r, double dt)
    {
        if (r.Core is not { Alive: true } boss) return; var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray(); if (team.Length == 0 || !boss.Threat.Any()) return;
        // os olhos curam enquanto existirem
        var eyes = Mobs.Count(m => m.Inst == r.Inst && m.Alive && m.Camp.Id == "olho"); if (eyes > 0) boss.Hp = Math.Min(boss.MaxHp, boss.Hp + boss.MaxHp * .0015 * eyes * dt);
        if (r.Shell > 0 && (r.AuraT -= dt) <= 0) { r.AuraT = 1; foreach (var p in team) if (Dist(p.X, p.Z, boss.X, boss.Z) < 11 && p.InvulnT <= 0) Wound(p, p.C.MaxHp * .035, boss, "brasa"); }
        if (r.ShareT > 0)
        {
            if (r.Crush is { } cid && Players.TryGetValue(cid, out var on) && !on.Dead) (r.ShareX, r.ShareZ) = (on.X, on.Z); // o círculo do Esmagar anda com o marcado
            if ((r.ShareT -= dt) > 0) return; var hit = team.Where(p => Dist(p.X, p.Z, r.ShareX, r.ShareZ) < 7).ToArray(); var crush = r.Crush is not null; r.Crush = null;
            var wall = crush ? hit.FirstOrDefault(p => p.C.Cls == "warrior" && Active(p, "wall")) : null;
            if (wall is not null) { boss.StunT = Math.Max(boss.StunT, 4); boss.Fx["expose"] = (Now + 6, wall.Id, wall.C.Cls, 0, Now + 99); Tell(r, "raid", "stopped", wall.Name, Math.Round(r.ShareX, 1), Math.Round(r.ShareZ, 1)); return; }
            var all = crush ? Has(r, "warrior") ? 1.5 : .9 : 2.2 * Math.Min(1, team.Length / 4.0); foreach (var p in hit) if (p.InvulnT <= 0) Wound(p, p.C.MaxHp * Math.Min(.95, all / hit.Length), boss, crush ? "esmagar" : "golpe dividido");
            if (!crush && hit.Length == 0) foreach (var p in team) Wound(p, p.C.MaxHp * .5, boss, "golpe dividido"); return;
        }
        if ((r.CastT -= dt) > 0) return; var plan = RaidPlan[boss.Phase - 1]; var what = plan[r.Turn++ % plan.Length]; r.CastT = boss.Phase == 3 ? 9 : 12; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ + 60);
        switch (what)
        {
            case "esmagar": { var t = team[rng.Next(team.Length)]; r.Crush = t.Id; r.ShareT = 3.6; (r.ShareX, r.ShareZ) = (t.X, t.Z); Tell(r, "raid", "crush", t.Id, t.Name, 3.6); break; }
            case "dividir": { var t = team[rng.Next(team.Length)]; r.Crush = null; r.ShareT = 3.2; (r.ShareX, r.ShareZ) = (t.X, t.Z); Tell(r, "share", Math.Round(t.X, 1), Math.Round(t.Z, 1), 7, 3.2, 0); break; }
            case "olhos": if (eyes > 0) { r.CastT = 3; break; } for (int i = 0; i < 2 + team.Length / 3; i++) { var a = i * Math.Tau / (2 + team.Length / 3) + rng.NextDouble(); var e = Spawn("watcher", cx + Math.Cos(a) * 17, cz + Math.Sin(a) * 17, r.Lv, r.Inst, Scale(r.Lv, "watcher") * (.9 + .12 * team.Length), Scale(r.Lv, "watcher"), 1, null, "olho"); e.Job = "conjurador"; e.Title = "Olho do Devorador"; e.Poor = true; e.Threat[team[i % team.Length].Id] = 1; } Tell(r, "raid", "eyes"); break;
            case "almas": for (int i = 0; i < 3 + team.Length / 2; i++) { var a = i * Math.Tau / (3 + team.Length / 2) + rng.NextDouble() * .5; var e = Spawn("lost_soul", cx + Math.Cos(a) * 25, cz + Math.Sin(a) * 34, r.Lv, r.Inst, Scale(r.Lv, "lost_soul") * (.7 + .1 * team.Length), 1, 1, null, "alma"); e.Title = "Alma Perdida"; e.Poor = true; } Tell(r, "raid", "souls"); break;
            case "casca": if (r.Shell > 0) { r.CastT = 3; break; } r.Shell = r.ShellMax = Has(r, "mage") ? 8 + team.Count(p => p.C.Cls == "mage") * 4 : 10 + team.Length * 4; r.AuraT = 1; Tell(r, "raid", "shell", r.Shell, r.ShellMax); break;
        }
    }
    // a alma não luta: só anda até a boca dele
    private void SoulWalk(Mob m, double dt)
    {
        if (!runs.TryGetValue(m.Inst, out var r) || r.Core is not { Alive: true } boss) { m.Hp = 0; return; } m.State = 1; m.SlowT -= dt; if (m.StunT > 0) { m.StunT -= dt; return; }
        if (Step(m, boss.X, boss.Z, m.S.Speed * (m.SlowT > 0 ? .5 : 1), dt) > 4.5) return; m.Hp = 0; Near(m.X, m.Z, m.Inst, o => o.Say("die", m.Id)); m.Threat.Clear(); boss.Hp = Math.Min(boss.MaxHp, boss.Hp + boss.MaxHp * .02); Tell(r, "raid", "fed");
    }
    private void RaidFallen(Run r, Mob m)
    {
        if (m != r.Core || r.Done) return; r.Done = true; r.Stage = 3; r.EndT = 45; r.Shell = 0; r.ShareT = 0; Purge(q => q.Inst == r.Inst && q != m); var week = WeekOf(Day); var mins = Math.Round(r.T);
        foreach (var p in Players.Values.Where(p => p.Inst == r.Inst).ToArray())
        {
            var gold = (400 + p.C.Level * 90) * (r.Real ? 2 : 1); p.C.Gold += gold; p.Say("gold", gold, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * (r.Real ? .6 : .25))); AddMat(p.C, "essencia", r.Real ? 15 : 6); p.Say("gather", "done", "essencia", r.Real ? 15 : 6); ClanScore(p, r.Real ? 25 : 8);
            if (r.Real) { Deed(p, "raide"); if (p.C.RaidWeek != week) { p.C.RaidWeek = week; GiveItem(p, Data.RaidLoot[rng.Next(4)]); var gem = Gems.Roll(rng, 1); AddGem(p.C, gem); p.Say("gem", gem); if (rng.NextDouble() < .25) GiveItem(p, Data.LegendOfKing[p.C.Cls]); } else if (rng.NextDouble() < .35) GiveItem(p, Data.RaidLoot[rng.Next(4)]); } // o baú cheio é um por semana
            else if (rng.NextDouble() < .2) GiveItem(p, Data.RaidLoot[rng.Next(4)]);
            p.Say("crypt", "win", mins); SendMe(p); Checkpoint?.Invoke(p);
        }
        if (r.Real) foreach (var o in Players.Values) o.Say("sys", $"{string.Join(", ", Players.Values.Where(p => p.Inst == r.Inst).Select(p => p.Name))} derrubaram {r.Boss}!");
    }
}
