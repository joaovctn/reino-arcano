namespace ReinoArcano.Api.World;

public class WeekRow { public int Acc { get; set; } public string Name { get; set; } = ""; public string Cls { get; set; } = ""; public int Secs { get; set; } public int Team { get; set; } }

// Desafio da Semana: três salas e um chefe, contra o relógio, com duas regras que mudam toda segunda-feira.
// Dois placares: quem entrou sozinho e quem entrou em grupo.
public partial class Zone
{
    private string[] WeekRules => Data.RulesOf(WeekOf(Day));
    private Run? WeekRun(int inst) => inst != 0 && runs.TryGetValue(inst, out var r) && r.Kind == "desafio" ? r : null;
    private bool Rule(int inst, string id) => WeekRun(inst) is not null && WeekRules.Contains(id);
    private void Weekly(Run r)
    {
        r.Kind = "desafio"; r.Total = 4; r.GateZ = Data.CryptZ + 46; r.CastT = 7; WeekRoom(r, 27);
    }
    private void WeekRoom(Run r, double dz)
    {
        var week = Math.Abs(WeekOf(Day)); var pack = Data.WeekPacks[(week + r.Stage) % Data.WeekPacks.Length]; bool horde = WeekRules.Contains("horda"), big = WeekRules.Contains("gigantes"), fast = WeekRules.Contains("febre"); var n = (4 + r.Stage) * (horde ? 2 : 1); if (big) n = 2 + r.Stage;
        for (int i = 0; i < n; i++)
        {
            var s = pack[i % pack.Length]; var a = i * Math.Tau / n; var m = Spawn(s, Data.CryptX - 14 + Math.Cos(a) * (3.5 + n * .35), Data.CryptZ + dz + Math.Sin(a) * (3.5 + n * .25), r.Lv, r.Inst, Scale(r.Lv, s) * 1.15 * r.HpK * (horde ? .5 : 1) * (big ? 2.6 : 1), Scale(r.Lv, s) * (horde ? .75 : 1) * (big ? 1.6 : 1), big ? 1.6 : 1, camp: "desafio");
            if (fast) m.S = m.S with { Speed = m.S.Speed * 1.35 }; GiveJob(m, !big && i == 1 ? "atirador" : !big && i == 3 ? "curandeiro" : null);
        }
    }
    private void WeekStep(Run r)
    {
        if (r.Done) return; if (r.Core is { Alive: false }) { r.Stage = 4; WeekWin(r); return; } if (r.Core is not null || Mobs.Any(m => m.Inst == r.Inst && m.Alive)) return;
        r.Stage++; Tell(r, "furnace", "open"); if (r.Stage == 1) { r.GateZ = Data.CryptZ + 78; WeekRoom(r, 58); return; } if (r.Stage == 2) { r.GateZ = 1e9; WeekRoom(r, 88); return; }
        var (mob, name, _) = Data.WeekBosses[Math.Abs(WeekOf(Day)) % Data.WeekBosses.Length]; r.Boss = name; r.Core = Spawn(mob, Data.CryptX - 14, Data.CryptZ + 90, r.Lv + 1, r.Inst, Scale(r.Lv, mob) * 13 * r.HpK, Scale(r.Lv, mob) * 1.35, 1.7, name, "semana"); if (WeekRules.Contains("febre")) r.Core.S = r.Core.S with { Speed = r.Core.S.Speed * 1.35 };
        foreach (var p in Players.Values) if (p.Inst == r.Inst) r.Core.Threat.TryAdd(p.Id, .5);
    }
    private void TickWeekly(Run r, double dt)
    {
        var rules = WeekRules; var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray();
        if (rules.Contains("sangria")) foreach (var p in team) if (p.InvulnT <= 0 && p.Hp > p.C.MaxHp * .08) p.Hp -= p.C.MaxHp * .015 * dt; // sangra, mas não mata sozinha
        if (rules.Contains("brasa") && (r.CastT -= dt) <= 0) { r.CastT = 7; var src = r.Core ?? Mobs.FirstOrDefault(m => m.Inst == r.Inst && m.Alive); if (src is not null) foreach (var p in team) { shots.Add(new EnemyShot { M = src, X = p.X, Z = p.Z, T = 1.5, Dmg = p.C.MaxHp * .22 / Math.Max(.05, p.C.TakenMul), Inst = r.Inst, R = 4.5, All = true, How = "brasa" }); Near(p.X, p.Z, p.Inst, o => o.Say("tele", Math.Round(p.X, 1), Math.Round(p.Z, 1), 4.5, 1.5)); } }
    }
    private void WeekFell(Mob m) { if (!Rule(m.Inst, "estopim") || m.Boss) return; shots.Add(new EnemyShot { M = m, X = m.X, Z = m.Z, T = 1.1, Dmg = m.Dmg * 1.7, Inst = m.Inst, R = 5.5, All = true, How = "explosão" }); Near(m.X, m.Z, m.Inst, o => o.Say("ring", Math.Round(m.X, 1), Math.Round(m.Z, 1), 0, 5.5, 1.1, 0)); }
    private void WeekWin(Run r)
    {
        r.Done = true; r.EndT = 40; TurnWeekly(); var team = Players.Values.Where(p => p.Inst == r.Inst).ToArray(); var secs = (int)Math.Round(r.T); var board = r.Size > 1 ? Docs.WeekTeam : Docs.WeekSolo;
        foreach (var p in team)
        {
            var row = board.FirstOrDefault(x => x.Acc == p.Account); var best = row is null || secs < row.Secs; if (row is null) board.Add(row = new WeekRow { Acc = p.Account, Secs = int.MaxValue }); if (best) { row.Secs = secs; row.Name = p.Name; row.Cls = p.C.Cls; row.Team = r.Size; }
            var first = p.C.WeekDone != WeekOf(Day); p.C.WeekDone = WeekOf(Day); var gold = (150 + p.C.Level * 40) * (first ? 3 : 1); p.C.Gold += gold; p.Say("gold", gold, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * (first ? .35 : .12))); AddMat(p.C, "essencia", first ? 8 : 2); if (first) { var pool = PreyPool(p.C.Level); var id = pool[rng.Next(pool.Length)]; GiveItem(p, id, [Enchants.Roll(Data.Items[id], [], rng)]); }
            var place = board.OrderBy(x => x.Secs).ToList().FindIndex(x => x.Acc == p.Account) + 1; p.Say("week", "win", secs, best ? 1 : 0, place); SendMe(p); Checkpoint?.Invoke(p);
        }
        if (board.Count > 150) board.RemoveAll(x => !board.OrderBy(y => y.Secs).Take(100).Contains(x));
    }
    private void TurnWeekly()
    {
        var w = WeekOf(Day); if (Docs.WeekNo == w) return; var first = Docs.WeekNo == 0; Docs.WeekNo = w; if (first) { Settle(); return; } var boards = new[] { Docs.WeekSolo, Docs.WeekTeam }; Docs.WeekSolo = []; Docs.WeekTeam = []; Docs.WeekKing = "";
        for (int b = 0; b < 2; b++)
        {
            var top = boards[b].OrderBy(x => x.Secs).Take(Data.WeekPrize.Length).ToArray(); if (b == 0 && top.Length > 0) Docs.WeekKing = top[0].Name;
            for (int i = 0; i < top.Length; i++)
            {
                if (!Docs.Letters.TryGetValue(top[i].Acc, out var box)) Docs.Letters[top[i].Acc] = box = []; box.Add(new Letter { Name = "Reino", Text = $"Você ficou em {i + 1}º no Desafio da Semana ({(b == 0 ? "sozinho" : "em grupo")}). Prêmio: {Data.WeekPrize[i]} de ouro." });
                if (i == 0) Docs.WeekCrown.Add(top[i].Acc); if (ByAccount(top[i].Acc) is { } o) { o.C.Gold += Data.WeekPrize[i]; WeekCrownFor(o); ReadLetters(o); Settle(o); } else Box(top[i].Acc).Gold += Data.WeekPrize[i];
            }
        }
        Settle();
    }
    private void WeekCrownFor(Player p) { if (Docs.WeekCrown.Remove(p.Account)) Deed(p, "rei_semana"); }
    private void WeekAct(Player p) { TurnWeekly(); object[] rows(List<WeekRow> l) => l.OrderBy(x => x.Secs).Take(10).Select(x => (object)new object[] { x.Name, x.Cls, x.Secs, x.Team, x.Acc == p.Account ? 1 : 0 }).ToArray(); p.Say("week", "top", rows(Docs.WeekSolo), rows(Docs.WeekTeam), 7 - (Day + 3) % 7, WeekRules, Docs.WeekKing, Data.WeekBosses[Math.Abs(WeekOf(Day)) % Data.WeekBosses.Length].Name); }
}
