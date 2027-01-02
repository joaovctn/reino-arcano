namespace ReinoArcano.Api.World;

public class Flame { public double X, Z, K; public int Own = -1; } // K: -1 (time 0) a 1 (time 1); Own: de quem está acesa
public class Brain { public int Flame = -1; public double Think, Cast, Side = 1, Dodge; public List<(double At, int Id, string S)> Blows = []; }
// Vale das Três Chamas: 4 contra 4, três fogueiras, vence quem chegar a 200. Faltou gente? O lugar vazio é de um mercenário, que luta com as mesmas regras.
public partial class Zone
{
    private readonly List<(List<Player> T, double At)> valeQ = []; private int botSeq; private static readonly string[] MercNames = ["Brann", "Ysolde", "Corvo", "Maren", "Tibério", "Lysa", "Odo", "Ravena", "Garrick", "Nimue", "Osric", "Vesna"];
    private void ValeAct(Player p, string what)
    {
        if (what == "leave") { if (MatchOf(p) is { Vale: true } m) { ValeQuit(p, m); Home(p); } return; }
        if (what != "queue") return; var mine = valeQ.FirstOrDefault(q => q.T.Contains(p)); if (mine.T is not null) { valeQ.Remove(mine); foreach (var o in mine.T) { o.Say("msg", "Vocês saíram da fila do Vale."); SendMe(o); } return; }
        if (p.Party is { } t && t.Members[0] != p) { p.Say("msg", "Só o líder leva o grupo para o Vale."); return; } var team = p.Party?.Members.ToList() ?? [p];
        if (team.Count > Data.ValeSize) { p.Say("msg", $"O Vale aceita times de até {Data.ValeSize}."); return; } if (team.Any(m => !Fit(m) || !m.Safe)) { p.Say("msg", "Todos do time precisam estar na praça."); return; }
        if (team.FirstOrDefault(m => m.C.Level < Data.ValeLv) is { } low) { p.Say("msg", $"{low.Name} precisa do nível {Data.ValeLv}."); return; }
        foreach (var q in queue.Where(q => q.Any(team.Contains)).ToArray()) Dequeue(q); valeQ.Add((team, Now)); foreach (var o in team) { o.Say("vale", "wait", Data.ValeWait); SendMe(o); }
    }
    private void TickValeQueue()
    {
        if (valeQ.Count == 0) return; valeQ.RemoveAll(q => q.T.Any(m => !Players.ContainsKey(m.Id) || !Fit(m) || !m.Safe) && Drop(q.T)); bool Drop(List<Player> t) { foreach (var o in t) { o.Say("msg", "A fila do Vale foi desfeita: alguém saiu da praça."); SendMe(o); } return true; }
        if (valeQ.Count == 0 || valeQ.Sum(q => q.T.Count) < Data.ValeSize * 2 && Now - valeQ[0].At < Data.ValeWait) return;
        List<Player> a = [], b = []; foreach (var q in valeQ.OrderBy(q => q.At).Take(8).OrderByDescending(q => q.T.Count).ToArray()) { var into = a.Count <= b.Count ? a : b; if (into.Count + q.T.Count > Data.ValeSize) into = into == a ? b : a; if (into.Count + q.T.Count > Data.ValeSize) continue; into.AddRange(q.T); valeQ.Remove(q); }
        StartVale(a, b);
    }
    private void DropValeQ(Player p)
    {
        foreach (var q in valeQ.Where(q => q.T.Contains(p)).ToArray())
        {
            valeQ.Remove(q);
            foreach (var o in q.T) if (o != p && Players.ContainsKey(o.Id)) SendMe(o);
        }
    }
    private Player Mercenary(int lv, string cls, HashSet<string> used)
    {
        var free = MercNames.Where(n => !used.Contains(n)).ToArray();
        var name = free.Length > 0 ? free[rng.Next(free.Length)] : $"Mercenário {botSeq + 1}";
        used.Add(name);
        var c = new Character { Cls = cls, Level = lv, Stance = cls == "warrior" ? new[] { "sword_1h", "sword_shield", "axe_2h", "spear" }[rng.Next(4)] : "sword_1h" };
        foreach (var slot in Enum.GetNames<Slot>()) if (Data.Items.Values.Where(i => i.Slot.ToString() == slot && i.Lv <= lv && i.Rar < 5).OrderByDescending(i => i.Lv).ThenBy(i => i.Id).Take(2).ToArray() is { Length: > 0 } fit) c.Eq[slot] = new BagItem { Uid = "m" + slot, Id = fit[rng.Next(fit.Length)].Id };
        var p = new Player(-(++botSeq), -botSeq, name, c) { Brain = new Brain { Side = rng.Next(2) * 2 - 1 } }; Players[p.Id] = p; return p;
    }
    public Match StartVale(List<Player> a, List<Player> b)
    {
        var lv = (int)Math.Round(a.Concat(b).Select(p => p.C.Level).DefaultIfEmpty(30).Average()); var used = new HashSet<string>(); foreach (var t in new[] { a, b }) while (t.Count < Data.ValeSize) { var miss = Data.Classes.Keys.Where(k => t.All(p => p.C.Cls != k)).ToArray(); t.Add(Mercenary(lv, miss.Length > 0 ? miss[rng.Next(miss.Length)] : "warrior", used)); }
        var m = new Match { Inst = ++instSeq, Teams = [a, b], Vale = true, Flames = [.. Data.Flames.Select(f => new Flame { X = ArenaX + f.X, Z = ArenaZ + f.Z })], T = 6 }; matches[m.Inst] = m;
        for (int t = 0; t < 2; t++) foreach (var p in m.Teams[t])
        {
            CancelTrade(p); Mount(p, false); p.GatherT = 0; p.Ready.Clear(); CalmBuffs(p); p.Windows.Clear(); Embody(m, p, t); p.Say("vale", "start", t);
        }
        return m;
    }
    private void Stand(Match m, Player p, int t) { var i = m.Teams[t].IndexOf(p); p.Dead = false; p.Hp = p.C.MaxHp; p.Mp = 100; p.Stam = 100; p.StunT = p.SlowT = 0; CcReset(p); p.InvulnT = 3; p.X = ArenaX + (i - 1.5) * 4; p.Z = ArenaZ + (t == 0 ? -50 : 50); p.Yaw = t == 0 ? Math.PI : 0; p.Budget = MoveCap; p.Windows.Clear(); m.Body[p].Fx.Clear(); p.Say("fix", p.X, p.Z, p.Yaw); SendMe(p); }
    private void TickVale(Match m, double dt)
    {
        var all = m.Teams[0].Concat(m.Teams[1]).ToArray(); m.T -= dt;
        if (m.State == 0) { foreach (var p in all) p.Budget = 0; if (m.T <= 0) { m.State = 1; m.T = Data.ValeTime; foreach (var p in all) { p.Budget = MoveCap; p.Say("vale", "go"); } } }
        else if (m.State == 1)
        {
            for (int t = 0; t < 2; t++) foreach (var p in m.Teams[t]) { if (!p.Dead) continue; if (!m.Back.TryGetValue(p, out var at)) { m.Back[p] = Now + Data.ValeBack; m.Score[1 - t] += Data.ValeKill; continue; } if (Now >= at) { m.Back.Remove(p); Stand(m, p, t); } }
            for (int i = 0; i < m.Flames.Length; i++)
            {
                var f = m.Flames[i]; int n(int t) => m.Teams[t].Count(p => !p.Dead && Dist(p.X, p.Z, f.X, f.Z) < Data.FlameR); int a = n(0), b = n(1); var push = Math.Clamp(b - a, -2, 2);
                if (push != 0) f.K = Math.Clamp(f.K + push * Data.FlamePace * dt, -1, 1); else if (a + b == 0) { var home = f.Own < 0 ? 0 : f.Own == 0 ? -1 : 1; f.K += Math.Clamp(home - f.K, -.1 * dt, .1 * dt); } // sozinha, ela volta para quem a acendeu
                var own = f.K <= -1 ? 0 : f.K >= 1 ? 1 : f.Own == 0 && f.K >= 0 || f.Own == 1 && f.K <= 0 ? -1 : f.Own;
                if (own != f.Own) { f.Own = own; if (own >= 0) foreach (var p in all) p.Say("vale", "flame", i, m.Teams[own].Contains(p) ? 1 : 0); if (own >= 0) foreach (var p in m.Teams[own]) if (Dist(p.X, p.Z, f.X, f.Z) < Data.FlameR) m.Lit[p] = m.Lit.GetValueOrDefault(p) + 1; } if (f.Own >= 0) m.Score[f.Own] += dt;
            }
            foreach (var p in all) if (p.Brain is { } w) Think(m, p, w, dt);
            if (m.Score.Max() < Data.ValeGoal && m.T > 0) return; ValeEnd(m, m.Score[0] >= m.Score[1] ? 0 : 1);
        }
        else if (m.T <= 0) EndMatch(m);
    }
    private void ValeEnd(Match m, int win)
    {
        m.State = 2; m.T = 9; m.Paid = true; var rows = m.Teams.SelectMany((t, i) => t.Select(p => new object[] { p.Name, p.C.Cls, i, m.Kills.GetValueOrDefault(p), m.Falls.GetValueOrDefault(p), m.Lit.GetValueOrDefault(p), p.Brain is null ? 0 : 1 })).ToArray();
        for (int t = 0; t < 2; t++) foreach (var p in m.Teams[t])
        {
            if (p.Brain is not null) continue; if (p.C.ValeDay != Day) { p.C.ValeDay = Day; p.C.ValePaid = 0; } var full = p.C.ValePaid++ < 5; var k = (t == win ? 1 : .4) * (full ? 1 : .15); // as cinco primeiras do dia pagam cheio
            var g = (int)((150 + p.C.Level * 26) * k); p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .09 * k)); if (t == win) { Deed(p, "vale"); if (full) { AddMat(p, "essencia", 2); p.Say("gather", "done", "essencia", 2); } ClanScore(p, 3); } if (p.Dead) { p.Dead = false; p.Hp = p.C.MaxHp; }
            p.Say("vale", "end", t == win ? 1 : 0, Math.Floor(m.Score[t]), Math.Floor(m.Score[1 - t]), rows, t); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    // quem sai no meio não deixa o time com um a menos: um mercenário assume o lugar
    private void ValeQuit(Player p, Match m) { var side = m.Teams[0].Contains(p) ? 0 : 1; foreach (var t in m.Teams) t.Remove(p); if (m.Body.Remove(p, out var b)) { b.Hp = 0; Purge(x => x == b); } m.Back.Remove(p); if (m.Body.Keys.All(o => o.Brain is not null)) { EndMatch(m); return; } if (m.State > 1) return; var sub = Mercenary(p.C.Level, p.C.Cls, [.. m.Body.Keys.Select(o => o.Name)]); m.Teams[side].Add(sub); Embody(m, sub, side); foreach (var o in m.Body.Keys) o.Say("msg", $"{p.Name} saiu. {sub.Name} entrou no lugar."); }
    private void Embody(Match m, Player p, int t) { p.Inst = m.Inst; p.HoldSk = ""; DurSync(p); p.Ver++; p.Say("pvp", "leveled", Data.PvpLv, -1); var body = new Mob { Id = ++seq, S = Fighter, Camp = new Camp("arena", ArenaX, ArenaZ, 1, "rival", 1, 9999), Lv = Data.PvpLv, MaxHp = 1000, Hp = 1000, Dmg = 0, Temp = true, Inst = m.Inst, Body = p }; Mobs.Add(body); byId[body.Id] = body; m.Body[p] = body; Stand(m, p, t); }
    private object? ValeRow(Player p)
    {
        if (MatchOf(p) is not { Vale: true } m) return null; var t = m.Teams[0].Contains(p) ? 0 : 1; var s = t == 0 ? -1 : 1;
        return new { s = m.State, t = Math.Ceiling(Math.Max(0, m.T)), team = t, me = Math.Floor(m.Score[t]), foe = Math.Floor(m.Score[1 - t]), goal = Data.ValeGoal, back = m.Back.TryGetValue(p, out var at) ? Math.Ceiling(Math.Max(0, at - Now)) : 0, flames = m.Flames.Select(f => new object[] { f.X, f.Z, f.Own < 0 ? 0 : f.Own == t ? 1 : -1, Math.Round(f.K * s, 2) }) };
    }

    // ---------- a cabeça do mercenário: anda, disputa a fogueira, luta, erra e rola. Nada aqui que um jogador não possa fazer ----------
    private static readonly Dictionary<string, (string[] S, double Far, double Near)> MercKit = new()
    {
        ["warrior"] = (["heroic_charge", "shield_wall", "war_war_cry", "seismic_slam", "war_flame_blade", "whirlwind", "heavy_cleave", "basic_sword"], 3, 0), ["archer"] = (["eagle_eye", "arc_poison_arrow", "arrow_rain", "piercing_arrow", "arc_wind_step", "rapid_shot", "basic_arrow"], 16, 10),
        ["dark_mage"] = (["dk_abyss_chains", "shadow_nova", "soul_drain", "abyss_pit", "shadow_lance", "basic_shadow"], 12, 7), ["mage"] = (["heal", "shield", "meteor", "quake", "wave", "tornado", "slash", "ice", "storm"], 15, 9),
    };
    private void Think(Match m, Player p, Brain w, double dt)
    {
        p.Ev.Clear(); if (p.Dead || p.StunT > 0) { w.Blows.Clear(); return; } var side = m.Teams[0].Contains(p) ? 0 : 1; var kit = MercKit[p.C.Cls];
        var foe = m.Teams[1 - side].Where(o => !o.Dead && o.InvulnT <= 1).OrderBy(o => Dist(o.X, o.Z, p.X, p.Z)).FirstOrDefault(); var d = foe is null ? 1e9 : Dist(foe.X, foe.Z, p.X, p.Z);
        if ((w.Think -= dt) <= 0 || w.Flame < 0) // escolhe a fogueira: perto, que não seja nossa e com pouca companhia
        {
            w.Think = 2.5 + rng.NextDouble() * 2; var best = double.MaxValue; for (int i = 0; i < m.Flames.Length; i++) { var f = m.Flames[i]; var mates = m.Teams[side].Count(o => o != p && o.Brain is { } b && b.Flame == i); var foes = m.Teams[1 - side].Count(o => !o.Dead && Dist(o.X, o.Z, f.X, f.Z) < 12); var c = Dist(p.X, p.Z, f.X, f.Z) + mates * 16 + (f.Own == side ? foes > 0 ? 4 : 34 : 0) + rng.NextDouble() * 10; if (c < best) { best = c; w.Flame = i; } }
        }
        var goal = m.Flames[w.Flame]; double gx = goal.X, gz = goal.Z, far = Dist(p.X, p.Z, gx, gz); var chase = foe is not null && d < 15 && Dist(foe.X, foe.Z, gx, gz) < 17;
        if (chase) { if (d > kit.Far) (gx, gz) = (foe!.X, foe.Z); else if (d < kit.Near) (gx, gz) = (p.X * 2 - foe!.X, p.Z * 2 - foe.Z); else { if (rng.NextDouble() < dt * .4) w.Side = -w.Side; (gx, gz) = (p.X - (foe!.Z - p.Z) * w.Side, p.Z + (foe.X - p.X) * w.Side); } if (far > Data.FlameR + 3 && kit.Near > 0) (gx, gz) = ((gx + goal.X) / 2, (gz + goal.Z) / 2); }
        else if (far < Data.FlameR * .55) (gx, gz) = (goal.X + Math.Cos(Now * .5 + p.Id) * 2.4, goal.Z + Math.Sin(Now * .5 + p.Id) * 2.4);
        foreach (var o in m.Teams[side]) if (o != p && !o.Dead && Dist(o.X, o.Z, p.X, p.Z) is < 1.8 and > .01) { gx += (p.X - o.X) * 2; gz += (p.Z - o.Z) * 2; } // não anda por cima do colega
        double l = Dist(gx, gz, p.X, p.Z), v = Math.Min(l, (p.SlowT > 0 ? 4.6 : chase ? 7.4 : 8.6) * dt); if (l > .15) { p.X = Math.Clamp(p.X + (gx - p.X) / l * v, ArenaX - Data.ValeW + 1, ArenaX + Data.ValeW - 1); p.Z = Math.Clamp(p.Z + (gz - p.Z) / l * v, ArenaZ - Data.ValeD + 2, ArenaZ + Data.ValeD - 2); p.Moving = 3; }
        var look = chase ? (foe!.X - p.X, foe.Z - p.Z) : (gx - p.X, gz - p.Z); if (l > .15 || chase) p.Yaw = Math.Atan2(-look.Item1, -look.Item2);
        foreach (var b in w.Blows.ToArray()) if (Now >= b.At) { w.Blows.Remove(b); if (byId.TryGetValue(b.Id, out var t) && Dist(t.X, t.Z, p.X, p.Z) < Data.Skills[b.S].Range + 1) Hit(p, [b.Id]); }
        if (chase && Now > w.Dodge && p.Stam > 40 && p.HurtT < .5 && rng.NextDouble() < dt * .8) { w.Dodge = Now + 4; Act(p, "dodge", []); }
        if (!chase || Now < w.Cast || !m.Body.TryGetValue(foe!, out var body)) return;
        foreach (var id in kit.S)
        {
            var s = Data.Skills[id]; if (Now < p.Ready.GetValueOrDefault(id) || p.Mp < s.Cost || s.Mult > 0 && d > s.Range || s.Heal > 0 && p.Hp > p.C.MaxHp * .55 || rng.NextDouble() < .3) continue;
            Cast(p, new CastCmd(id, p.Yaw)); w.Cast = Now + .55 + rng.NextDouble() * .5; if (s.Mult <= 0) return; var moving = foe!.Moving > 0; // quem corre é mais difícil de acertar
            for (int k = 0; k < Math.Min(4, s.Ticks); k++) if (rng.NextDouble() < (moving ? .55 : .78) - (kit.Near == 0 ? 0 : .06)) w.Blows.Add((Now + .28 + k * .4 + rng.NextDouble() * .12, body.Id, id)); return;
        }
    }
}
