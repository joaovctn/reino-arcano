namespace ReinoArcano.Api.World;

public class Match { public required int Inst; public required List<Player>[] Teams; public int[] Wins = [0, 0]; public int Round = 1, State; public double T = 5; public Dictionary<Player, Mob> Body = []; public string[] Names = ["", ""]; public double[] TeamElo = [1000, 1000]; public bool Paid; public bool Vale; public Flame[] Flames = []; public double[] Score = [0, 0]; public Dictionary<Player, double> Back = []; public Dictionary<Player, int> Kills = [], Falls = [], Lit = []; }

// Arena: melhor de três, de 1 contra 1 até 3 contra 3. Cada lutador tem um "corpo" na lista de monstros,
// então mira, recarga, alcance e efeitos passam pelas mesmas conferências do resto do mundo.
public partial class Zone
{
    private const double ArenaR = 21; private static double ArenaX => Data.CryptX - 14; private static double ArenaZ => Data.CryptZ + 50;
    private static readonly Species Fighter = new("rival", "Rival", 1, 100, 0, 0, 0, 0, true, 0, 0, .5);
    private readonly Dictionary<int, Match> matches = []; private readonly List<List<Player>> queue = [];
    public int Season { get; set; } // ano*100 + mês, informado pelo serviço
    private Match? MatchOf(Player p) => p.Inst != 0 && matches.TryGetValue(p.Inst, out var m) ? m : null;
    private static bool Fit(Player p) => !p.Dead && p.Inst == 0 && p.Trade is null;
    private List<Player>? TeamOf(Player p, bool tell = true)
    {
        void No(string s) { if (tell) p.Say("msg", s); }
        if (p.Party is { } t && t.Members[0] != p) { No("Só o líder leva o grupo para a arena."); return null; }
        var team = p.Party?.Members.ToList() ?? [p]; if (team.Count > 3) { No("A arena aceita times de até 3."); return null; }
        if (team.Any(m => !Fit(m) || !m.Safe)) { No("Todos do time precisam estar na praça."); return null; } return team;
    }
    private void Dequeue(List<Player> q, string? msg = null)
    {
        queue.Remove(q);
        foreach (var m in q) if (Players.ContainsKey(m.Id)) { if (msg is not null) m.Say("msg", msg); SendMe(m); }
    }
    private void ArenaAct(Player p, string what, int id)
    {
        foreach (var q in queue.Where(q => q.Any(m => !Players.ContainsKey(m.Id) || !Fit(m) || !m.Safe)).ToArray()) Dequeue(q);
        switch (what)
        {
            case "queue":
                var mineQ = queue.Where(q => q.Contains(p)).ToArray();
                if (mineQ.Length > 0) { foreach (var q in mineQ) Dequeue(q, "Você saiu da fila da arena."); return; } if (TeamOf(p) is not { } mine) return;
                var rival = queue.Where(q => q.Count == mine.Count && !q.Intersect(mine).Any()).OrderBy(q => Math.Abs(q.Average(Elo) - mine.Average(Elo))).FirstOrDefault();
                if (rival is not null) { queue.Remove(rival); StartMatch(rival, mine); return; }
                queue.Add(mine); foreach (var m in mine) { m.Say("msg", $"Na fila da arena ({mine.Count} contra {mine.Count})."); SendMe(m); } break;
            case "ask":
                if (!Players.TryGetValue(id, out var o) || o == p || Muted(o.Account, p.Account) || TeamOf(p) is not { } a) return; if (o.Party is { } op) { if (op == p.Party) { p.Say("msg", "Vocês estão no mesmo grupo. Saia dele para duelar."); return; } o = op.Members[0]; }
                if ((o.Party?.Members.Count ?? 1) != a.Count) { p.Say("msg", "Os times precisam ter o mesmo tamanho."); return; } o.ArenaFrom = p.Id; o.Say("invite", "arena", p.Id, $"{p.Name} ({a.Count} contra {a.Count})"); p.Say("msg", $"Desafio enviado para {o.Name}."); break;
            case "accept":
                if (p.ArenaFrom != id || !Players.TryGetValue(id, out var c)) return; p.ArenaFrom = 0; if (TeamOf(p) is not { } b) return;
                if (TeamOf(c, false) is not { } d || d.Count != b.Count || d.Intersect(b).Any()) { p.Say("msg", "O desafio não vale mais."); return; } StartMatch(d, b); break;
            case "leave": if (MatchOf(p) is { Vale: false } mt) { Forfeit(p, mt); Home(p); } break;
        }
    }
    private double Elo(Player p) { if (p.C.Season != Season) { p.C.Season = Season; p.C.Elo = 1000 + (p.C.Elo - 1000) / 3; p.C.ArenaW = p.C.ArenaL = 0; } return p.C.Elo; }
    private void StartMatch(List<Player> a, List<Player> b)
    {
        queue.RemoveAll(q => q.Any(m => a.Contains(m) || b.Contains(m))); foreach (var p in a.Concat(b)) DropValeQ(p); var m = new Match { Inst = ++instSeq, Teams = [a.ToList(), b.ToList()], Names = [string.Join(", ", a.Select(p => p.Name)), string.Join(", ", b.Select(p => p.Name))], TeamElo = [a.Average(Elo), b.Average(Elo)] }; matches[m.Inst] = m;
        foreach (var p in a.Concat(b))
        {
            CancelTrade(p); Mount(p, false); p.GatherT = 0; p.Inst = m.Inst; DurSync(p); p.Ver++;
            var body = new Mob { Id = ++seq, S = Fighter, Camp = new Camp("arena", ArenaX, ArenaZ, 1, "rival", 1, 9999), Lv = p.C.Level, MaxHp = 1000, Hp = 1000, Dmg = 0, Temp = true, Inst = m.Inst, Body = p }; Mobs.Add(body); byId[body.Id] = body; m.Body[p] = body;
        }
        Round(m);
    }
    private void Round(Match m)
    {
        m.State = 0; m.T = 4;
        for (int t = 0; t < 2; t++) for (int i = 0; i < m.Teams[t].Count; i++)
        {
            var p = m.Teams[t][i]; p.Dead = false; p.Hp = p.C.MaxHp; p.Mp = 100; p.Stam = 100; p.X = ArenaX + (i - (m.Teams[t].Count - 1) / 2.0) * 5; p.Z = ArenaZ + (t == 0 ? -13 : 13); p.Yaw = t == 0 ? Math.PI : 0; p.Budget = 0; p.StunT = p.SlowT = p.SlowImm = p.StunImm = 0; CcReset(p); p.SoulsT = 0;
            p.Ready.Clear(); CalmBuffs(p); p.Windows.Clear(); var b = m.Body[p]; b.Hp = b.MaxHp; b.Fx.Clear(); b.X = p.X; b.Z = p.Z; p.Say("fix", p.X, p.Z, p.Yaw); p.Say("arena", "round", m.Round); SendMe(p);
        }
    }
    private void TickArena(double dt)
    {
        foreach (var m in matches.Values.ToArray())
        {
            foreach (var (p, b) in m.Body) { b.X = p.X; b.Z = p.Z; b.Yaw = p.Yaw; b.State = p.Moving > 0 ? 1 : 0; b.Hp = p.Dead || p.Inst != m.Inst ? 0 : Math.Max(.001, p.Hp / p.C.MaxHp * 1000); }
            if (m.Vale) { TickVale(m, dt); continue; } m.T -= dt;
            if (m.State == 0) { foreach (var p in m.Body.Keys) if (p.Inst == m.Inst) p.Budget = 0; if (m.T <= 0) { m.State = 1; m.T = 120; foreach (var p in m.Body.Keys) if (p.Inst == m.Inst) { p.Budget = MoveCap; p.InvulnT = 0; p.Say("arena", "go"); } } }
            else if (m.State == 1)
            {
                double Life(int t) => m.Teams[t].Where(p => !p.Dead).Sum(p => p.Hp / p.C.MaxHp); double a = Life(0), b = Life(1);
                if (a > 0 && b > 0 && m.T > 0) continue; var win = a >= b ? 0 : 1; m.Wins[win]++; m.State = 2; m.T = 4; // acabou o tempo: vence quem tem mais vida
                var over = m.Wins[win] >= 2 || m.Teams[1 - win].Count == 0; foreach (var p in m.Teams[0].Concat(m.Teams[1])) p.Say("arena", over ? "end" : "won", m.Teams[win].Contains(p) ? 1 : 0); if (over) foreach (var p in m.Teams[0].Concat(m.Teams[1])) Report(p, "arena", m.Names[1 - (m.Teams[0].Contains(p) ? 0 : 1)]); if (over) Pay(m, win);
            }
            else if (m.T <= 0) { if (m.Paid) EndMatch(m); else { m.Round++; Round(m); } }
        }
    }
    private void Pay(Match m, int win)
    {
        if (m.Paid) return; m.Paid = true; var w = m.Teams[win]; var l = m.Teams[1 - win]; if (w.Count == 0) return;
        double ew = m.TeamElo[win], el = m.TeamElo[1 - win]; var gain = Math.Max(1, (int)Math.Round(32 * (1 - 1 / (1 + Math.Pow(10, (el - ew) / 400))))); // vencer alguém mais forte vale mais (mesmo se o rival desistir)
        foreach (var p in w)
        {
            Elo(p); p.C.Elo += gain; p.C.ArenaW++; Deed(p, "arena"); if (p.C.ArenaDay != Day) { p.C.ArenaDay = Day; p.C.ArenaPaid = 0; }
            if (p.C.ArenaPaid++ < 5) { var g = 40 + p.C.Level * 8; p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .05)); ClanScore(p, 2); MstGain(p, Data.ArmId(p.C), Data.MstArenaWin); } // só as 5 primeiras do dia pagam: combinar vitórias não vira fazenda
            p.Say("msg", $"+{gain} de pontuação na arena. Total: {p.C.Elo}.");
        }
        foreach (var p in l) { Elo(p); p.C.Elo = Math.Max(100, p.C.Elo - gain); p.C.ArenaL++; p.Say("msg", $"-{gain} de pontuação na arena. Total: {p.C.Elo}."); }
        foreach (var p in w.Concat(l)) { p.Dirty = true; RankUp(p); SendMe(p); Checkpoint?.Invoke(p); }
        foreach (var o in Players.Values) o.Say("sys", $"Arena: {m.Names[win]} venceu {m.Names[1 - win]} por {m.Wins[win]} a {m.Wins[1 - win]}.");
    }
    private void EndMatch(Match m) { matches.Remove(m.Inst); foreach (var p in m.Teams[0].Concat(m.Teams[1])) if (p.Brain is not null) Players.Remove(p.Id); else if (p.Inst == m.Inst) Home(p); foreach (var p in m.Body.Keys) p.StunT = 0; Purge(x => x.Inst == m.Inst); }
    private void Forfeit(Player p, Match m)
    {
        var t = m.Teams[0].Contains(p) ? 0 : 1; if (!m.Paid) { p.C.Elo = Math.Max(100, (int)Elo(p) - 16); p.C.ArenaL++; p.Dirty = true; RankUp(p); } // sair no meio custa pontos
        m.Teams[t].Remove(p); m.Body[p].Hp = 0; if (m.Teams[t].Count > 0 || m.Paid) return; m.Wins[1 - t] = 2; m.State = 2; m.T = 4; foreach (var o in m.Teams[1 - t]) o.Say("arena", "end", 1); Pay(m, 1 - t);
    }
    // quanto da vida do rival um golpe tira. Nível e equipamento quase não contam: no máximo 20% a mais
    private const double DuelCap = .28; // nenhum golpe sozinho tira mais que isso da vida: dá tempo de reagir
    private double Share(Player p, double raw, string by) { var bare = (13 + (p.C.Level - 1) * 4) * p.C.Def.DmgMul; return raw / p.C.Atk * .022 * Data.DuelMul(p.C.Cls, p.C.Level, by) * Math.Clamp(p.C.Atk / bare, 1, 1.2); }
    private void Duel(Player p, Mob m, double raw, int kind, string by)
    {
        if (m.Body is not { } t || MatchOf(p) is not { State: 1 } mt || t.Dead || mt.Teams.Any(x => x.Contains(p) && x.Contains(t))) return;
        if (t.InvulnT > 0) { Near(m.X, m.Z, m.Inst, o => o.Say("dmg", m.Id, 0, 9, p.Id)); return; } // rolou na hora certa
        var stance = t.C.Cls == "warrior" && t.C.Stance == "sword_shield" ? .85 : 1; var dmg = Math.Max(1, Math.Round(t.C.MaxHp * Math.Min(DuelCap, Share(p, raw, by) * Data.DuelAgainst(p.C.Cls, t.C.Cls) * stance * Dulled(mt.Body[p])) * (t.Buffs.GetValueOrDefault("wall") > Now ? .4 : t.Buffs.GetValueOrDefault("ward") > Now ? .55 : 1)));
        t.Hp -= dmg; t.HurtT = 0; if (t.C.Cls == "warrior") t.Mp = Math.Min(100, t.Mp + 8); t.Say("hurt", dmg, mt.Body[p].Id); Dealt(p, by, dmg); Suffered(t, p.Name, by, dmg); Near(m.X, m.Z, m.Inst, o => { if (o != t) o.Say("dmg", m.Id, dmg, kind, p.Id); });
        if (t.Hp > 0) return; t.Hp = 0; t.Dead = true; t.StunT = 0; t.Windows.Clear(); t.Buffs.Clear(); m.Hp = 0; m.Fx.Clear(); if (mt.Vale) { mt.Kills[p] = mt.Kills.GetValueOrDefault(p) + 1; mt.Falls[t] = mt.Falls.GetValueOrDefault(t) + 1; foreach (var o in mt.Teams[0].Concat(mt.Teams[1])) o.Say("vale", "kill", p.Name, t.Name, mt.Teams[0].Contains(p) == mt.Teams[0].Contains(o) ? 1 : 0); } t.Say("dead", p.Name, mt.Vale ? 2 : 1); Near(t.X, t.Z, t.Inst, o => { if (o != t) o.Say("fall", t.Id); });
    }
    // atordoar, prender ou congelar JOGADOR (arena, Vale, desafio: bot conta igual, como alvo e como autor). É o ÚNICO caminho: quem criar
    // controle novo entre jogadores chama isto. Curto (metade do da técnica, 0,9 s no máximo) e, em sequência, cada um vale metade do anterior;
    // do terceiro em diante o alvo resiste até a janela fechar (WorldData.Threat.cs). Entrou no lugar da imunidade fixa de 5 s.
    private void Daze(Mob m, double s, Player? by = null)
    {
        if (m.Body is not { } t || s <= 0 || t.Dead || t.InvulnT > 0) return; if (Now >= t.CcUntil) t.CcN = 0;
        var d = Data.CcTime(s, t.CcN); if (d <= 0) { Near(m.X, m.Z, m.Inst, o => { if (o == t || o == by) o.Say("resist", m.Id, t.Id, Math.Round(t.CcUntil - Now, 1)); }); return; } // "RESISTIU" para os dois
        t.CcN++; t.StunT = Math.Max(t.StunT, d); t.CcUntil = Now + t.StunT + Data.CcWindow; t.Budget = 0; t.Say("stun", Math.Round(d, 2));
    }
    private static void CcReset(Player p) { p.CcN = 0; p.CcUntil = -9; }
    // lentidão em jogador: 1,5 s no máximo, e 3 s livres depois. Antes ela só valia em monstro, e Arqueiro e Mago pagavam por um efeito que não existia
    private void Hobble(Mob m, double s) { if (m.Body is not { } t || t.Dead || t.InvulnT > 0 || Now < t.SlowImm) return; t.SlowT = Math.Min(1.5, s * .5); t.SlowImm = Now + t.SlowT + 3; t.Say("slow", Math.Round(t.SlowT, 2)); }
    private static double Dulled(Mob me) => me.Fx.Count == 0 ? 1 : (me.Fx.ContainsKey("weak") ? .85 : 1) * (me.Fx.ContainsKey("curse") ? .93 : 1); // fraqueza e maldição em quem ataca: metade do que fazem num monstro
    private object? ArenaRow(Player p)
    {
        if (MatchOf(p) is not { Vale: false } m) return null; var t = m.Teams[0].Contains(p) ? 0 : 1; return new { s = m.State, t = Math.Ceiling(Math.Max(0, m.T)), round = m.Round, me = m.Wins[t], foe = m.Wins[1 - t], size = m.Body.Count / 2 };
    }
}
