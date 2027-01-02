namespace ReinoArcano.Api.World;

public class Match { public required int Inst; public required List<Player>[] Teams; public int[] Wins = [0, 0]; public int Round = 1, State; public double T = 5; public Dictionary<Player, Mob> Body = []; public string[] Names = ["", ""]; public double[] TeamElo = [1000, 1000]; public bool Paid; public bool Vale; public Flame[] Flames = []; public double[] Score = [0, 0]; public Dictionary<Player, double> Back = []; public Dictionary<Player, int> Kills = [], Falls = [], Lit = [];
    // v171: Ranked = só gente de verdade, de contas diferentes · K = quanto dos pontos vale para cada um (Data.RepeatK) · Rated = quem já teve o resultado lançado · Foes = contas do outro lado
    // Sides/Dmg/Cc/Secs: o que o balanço da temporada guarda de um 1 contra 1 (classe e tipo de arma de cada lado, fatia de vida tirada, segundos de controle, duração)
    public bool Ranked; public Dictionary<Player, double> K = []; public HashSet<Player> Rated = []; public Dictionary<Player, int[]> Foes = []; public (string Cls, string Arm)[]? Sides; public double[] Dmg = [0, 0], Cc = [0, 0]; public double Secs; public bool Paired, Quit; } // v172: Paired = o par de contas já foi contado no dia · Quit = acabou por abandono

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
                if ((o.Party?.Members.Count ?? 1) != a.Count) { p.Say("msg", "Os times precisam ter o mesmo tamanho."); return; } o.ArenaFrom = p.Id; o.Say("invite", "arena", p.Id, $"{p.Name} ({a.Count} contra {a.Count})", a.Count == 1 ? WorthK(p, o) : -2); /* v172: o convite diz quanto a luta vale hoje (-2 = time: não informado) */ p.Say("msg", $"Desafio enviado para {o.Name}."); break;
            case "accept":
                if (p.ArenaFrom != id || !Players.TryGetValue(id, out var c)) return; p.ArenaFrom = 0; if (TeamOf(p) is not { } b) return;
                if (TeamOf(c, false) is not { } d || d.Count != b.Count || d.Intersect(b).Any()) { p.Say("msg", "O desafio não vale mais."); return; } StartMatch(d, b); break;
            case "leave": if (MatchOf(p) is { Vale: false } mt) { Forfeit(p, mt); Home(p); } break;
            case "top": SeasonBoard(p); break;
            case "bal": BalBoard(p); break;
        }
    }
    // a virada de cada herói é preguiçosa: acontece na primeira vez que alguém olha os pontos dele depois da data (entrar, lutar, abrir o placar).
    // Fecha a temporada que ele jogou (título da liga, se lutou o bastante), guarda um terço da distância até 1000 e zera vitórias e derrotas.
    private double Elo(Player p)
    {
        var c = p.C; if (Season == 0 || !Data.SeasonAfter(Season, c.Season)) return c.Elo; // v172: relógio que recua não vira a temporada de novo
        if (c.Season >= Data.SeasonOld && Season < Data.SeasonOld) { c.Season = Season; p.Dirty = true; return c.Elo; } // carimbo do calendário antigo (ano e mês): o mês em curso continua na temporada nova, sem queda
        if (c.Season != 0 && p.Brain is null && c.ArenaW + c.ArenaL >= Data.SeasonMin && Data.DivisionOf(c.Elo) is { Title: not "" } d) { Deed(p, "liga_" + d.Id); p.Say("msg", $"A temporada acabou e você terminou na liga {d.Name}. Título novo: {d.Title}."); }
        c.Season = Season; c.Elo = Data.EloDrop(c.Elo); c.ArenaW = c.ArenaL = 0; p.Dirty = true; return c.Elo;
    }
    private static bool Real(Player p) => p.Brain is null && p.Echo is null;
    // ---------- v172: anti-combinação por CONTA. A contagem de cada personagem (Character.ArenaFoes) zerava quando os DOIS lados trocavam de personagem;
    // a do reino (Docs.Foes, chave "contaMenor>contaMaior") é uma só para o par, não importa com quais personagens lutem. Vale a menor das duas.
    public const int PairsMax = 4000; // pares lembrados por dia: teto fixo (acima disto o par novo não é contado, como em PvpFoesMax)
    private static string PairKey(int a, int b) => a < b ? $"{a}>{b}" : $"{b}>{a}";
    private int PairN(int a, int b) => Docs.FoeDay == Day ? Docs.Foes.GetValueOrDefault(PairKey(a, b)) : 0;
    private double PairK(int a, int b) { var n = PairN(a, b); return n < Data.PvpRepeat.Length ? Data.PvpRepeat[n] : 0; }
    /// <summary>A partida valeu ponto: conta UMA luta para cada par de contas em lados opostos (uma vez por partida, no primeiro resultado lançado).</summary>
    private void PairNote(Match m)
    {
        if (m.Paired) return; m.Paired = true; if (Docs.FoeDay != Day) { Docs.FoeDay = Day; Docs.Foes.Clear(); }
        foreach (var k in m.Foes.SelectMany(u => u.Value.Select(f => PairKey(u.Key.Account, f))).Distinct().ToArray()) if (Docs.Foes.ContainsKey(k) || Docs.Foes.Count < PairsMax) Docs.Foes[k] = Docs.Foes.GetValueOrDefault(k) + 1;
    }
    /// <summary>Quanto uma luta entre estes dois vale HOJE, para a tela dizer ANTES (lista da Arena e convite): 1 cheio · 0,5 metade · 0 já lutaram demais · -1 amistosa (mesma conta ou robô).
    /// É a mesma conta de StartMatch para 1 contra 1; em time, o servidor refaz com todos no início da partida.</summary>
    private double WorthK(Player a, Player b) => !Real(a) || !Real(b) || a.Account == b.Account ? -1 : Math.Min(PairK(a.Account, b.Account), Math.Min(Data.RepeatK(a.C, Day, b.Account), Data.RepeatK(b.C, Day, a.Account)));
    private void StartMatch(List<Player> a, List<Player> b)
    {
        queue.RemoveAll(q => q.Any(m => a.Contains(m) || b.Contains(m))); foreach (var p in a.Concat(b)) DropValeQ(p); var m = new Match { Inst = ++instSeq, Teams = [a.ToList(), b.ToList()], Names = [string.Join(", ", a.Select(p => p.Name)), string.Join(", ", b.Select(p => p.Name))], TeamElo = [a.Average(Elo), b.Average(Elo)] }; matches[m.Inst] = m;
        // v171: vale ponto só entre gente de verdade e sem a mesma conta dos dois lados; contra a mesma conta, no mesmo dia, cada luta vale menos (Data.PvpRepeat)
        m.Ranked = a.Concat(b).All(Real) && !a.Any(x => b.Any(y => y.Account == x.Account)); if (a.Count == 1 && b.Count == 1) m.Sides = [(a[0].C.Cls, Data.ArmId(a[0].C)), (b[0].C.Cls, Data.ArmId(b[0].C))];
        foreach (var (mine, foes) in new[] { (a, b), (b, a) }) foreach (var p in mine) { m.Foes[p] = [.. foes.Select(o => o.Account).Distinct()]; m.K[p] = m.Ranked ? m.Foes[p].Min(f => Math.Min(Data.RepeatK(p.C, Day, f), PairK(p.Account, f))) : 0; }
        { var low = m.K.Values.Min(); foreach (var p in m.K.Keys.ToArray()) m.K[p] = low; } // a partida vale o MESMO para os dois lados (o menor): senão um personagem novo da mesma conta ganharia pontos de quem já não perde nenhum
        foreach (var p in a.Concat(b))
        {
            CancelTrade(p); Mount(p, false); p.GatherT = 0; p.HoldSk = ""; p.Inst = m.Inst; DurSync(p); p.Ver++; p.Say("pvp", "leveled", Data.PvpLv, m.Ranked ? m.K[p] : -1);
            var body = new Mob { Id = ++seq, S = Fighter, Camp = new Camp("arena", ArenaX, ArenaZ, 1, "rival", 1, 9999), Lv = Data.PvpLv, MaxHp = 1000, Hp = 1000, Dmg = 0, Temp = true, Inst = m.Inst, Body = p }; Mobs.Add(body); byId[body.Id] = body; m.Body[p] = body;
        }
        Round(m);
    }
    private void Round(Match m)
    {
        m.State = 0; m.T = 4;
        for (int t = 0; t < 2; t++) for (int i = 0; i < m.Teams[t].Count; i++)
        {
            var p = m.Teams[t][i]; p.Dead = false; p.Hp = p.C.MaxHp; p.Mp = 100; p.Stam = 100; p.X = ArenaX + (i - (m.Teams[t].Count - 1) / 2.0) * 5; p.Z = ArenaZ + (t == 0 ? -13 : 13); p.Yaw = t == 0 ? Math.PI : 0; p.Budget = 0; Unburden(p);
            var b = m.Body[p]; b.Hp = b.MaxHp; b.Fx.Clear(); b.X = p.X; b.Z = p.Z; p.Say("fix", p.X, p.Z, p.Yaw); p.Say("arena", "round", m.Round); SendMe(p);
        }
    }
    /// <summary>v172: PONTO ÚNICO do que o herói NÃO leva para dentro de uma partida (cada rodada da arena e a entrada do Vale): controle, recargas, efeitos
    /// (menos elixir, que já não vale lá), lançamentos abertos e as Almas do Mago das Trevas. Efeito novo que venha "de fora" zera AQUI.</summary>
    private void Unburden(Player p) { p.StunT = p.SlowT = p.SlowImm = p.StunImm = 0; CcReset(p); p.SoulsT = 0; p.Souls = 0; p.Ready.Clear(); CalmBuffs(p); p.Windows.Clear(); }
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
                m.Secs += dt; if (a > 0 && b > 0 && m.T > 0) continue; var win = a >= b ? 0 : 1; m.Wins[win]++; m.State = 2; m.T = 4; // acabou o tempo: vence quem tem mais vida
                var over = m.Wins[win] >= 2 || m.Teams[1 - win].Count == 0; foreach (var p in m.Teams[0].Concat(m.Teams[1])) p.Say("arena", over ? "end" : "won", m.Teams[win].Contains(p) ? 1 : 0); if (over) foreach (var p in m.Teams[0].Concat(m.Teams[1])) Report(p, "arena", m.Names[1 - (m.Teams[0].Contains(p) ? 0 : 1)]); if (over) Pay(m, win);
            }
            else if (m.T <= 0) { if (m.Paid) EndMatch(m); else { m.Round++; Round(m); } }
        }
    }
    // lança o resultado de UM herói: pontos (× o que a partida vale para ele), vitória ou derrota da temporada e a conta de lutas contra cada conta do outro lado.
    // Devolve quanto a partida valeu para ele (0 = amistosa). Cada herói só é lançado uma vez por partida: quem saiu no meio já levou a derrota.
    private double Rate(Match m, Player p, int pts, bool won)
    {
        if (!m.Rated.Add(p) || !Real(p)) return 0; var k = m.Ranked ? m.K.GetValueOrDefault(p) : 0;
        if (k <= 0) { p.Say("msg", m.Ranked ? "Vocês já se enfrentaram demais hoje: esta partida não vale pontos." : "Partida amistosa: não vale pontos."); return 0; }
        Elo(p); var c = p.C; var d = Math.Max(1, (int)Math.Round(pts * k)); if (won) { c.Elo = Math.Min(5000, c.Elo + d); c.ArenaW++; } else { d = Math.Min(d, c.Elo - Data.EloFloor); c.Elo -= d; c.ArenaL++; }
        PairNote(m); if (c.ArenaFoeDay != Day) { c.ArenaFoeDay = Day; c.ArenaFoes.Clear(); } foreach (var f in m.Foes.GetValueOrDefault(p) ?? []) if (c.ArenaFoes.ContainsKey(f) || c.ArenaFoes.Count < Data.PvpFoesMax) c.ArenaFoes[f] = c.ArenaFoes.GetValueOrDefault(f) + 1;
        p.Say("msg", $"{(won ? "+" : "-")}{d} de pontuação na arena{(k < 1 ? " (luta repetida: vale menos)" : "")}. Total: {c.Elo}."); p.Dirty = true; return k;
    }
    private static int Gain(Match m, int win) => Data.EloGain(m.TeamElo[win], m.TeamElo[1 - win]);
    private void Pay(Match m, int win)
    {
        if (m.Paid) return; m.Paid = true; var w = m.Teams[win]; var l = m.Teams[1 - win]; if (w.Count == 0) return;
        var gain = Gain(m, win); var counted = false; var idle = m.Quit && m.Dmg[0] + m.Dmg[1] <= 0; // v172: o rival abandonou antes de qualquer dano trocado: os pontos seguem a regra, mas não há ouro, XP nem maestria (duas contas colhiam todo dia sem lutar)
        foreach (var p in w)
        {
            if (Rate(m, p, gain, true) <= 0) continue; counted = true; Deed(p, "arena"); if (p.C.ArenaDay != Day) { p.C.ArenaDay = Day; p.C.ArenaPaid = 0; }
            if (idle) { p.Say("msg", "O rival saiu antes da luta: vitória sem ouro, XP nem maestria."); continue; }
            if (p.C.ArenaPaid++ < 5) { var g = 40 + p.C.Level * 8; p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .05)); ClanScore(p, 2); MstGain(p, Data.ArmId(p.C), Data.MstArenaWin); } // só as 5 primeiras do dia pagam: combinar vitórias não vira fazenda
        }
        foreach (var p in l) Rate(m, p, gain, false); if (counted && !m.Quit) BalNote(m, win); // v172: abandono não entra nas médias do painel de balanço
        var all = w.Concat(l).Where(p => p.Brain is null).ToArray();
        foreach (var p in all) RankUp(p);
        if (all.Length > 0) Settle(all); // grava Docs.Foes, Docs.Bal, Docs.Ranks e os lutadores no mesmo lote
        foreach (var o in Players.Values) o.Say("sys", $"Arena: {m.Names[win]} venceu {m.Names[1 - win]} por {m.Wins[win]} a {m.Wins[1 - win]}.");
    }
    private void EndMatch(Match m) { matches.Remove(m.Inst); foreach (var p in m.Teams[0].Concat(m.Teams[1])) if (p.Brain is not null) Players.Remove(p.Id); else if (p.Inst == m.Inst) Home(p); foreach (var p in m.Body.Keys) p.StunT = 0; Purge(x => x.Inst == m.Inst); }
    private void Forfeit(Player p, Match m)
    {
        var t = m.Teams[0].Contains(p) ? 0 : 1; if (!m.Paid) { Rate(m, p, Gain(m, 1 - t), false); p.Dirty = true; RankUp(p); } // v171: sair no meio é derrota inteira (antes custava 16 pontos fixos, menos que perder de alguém mais fraco)
        m.Teams[t].Remove(p); m.Body[p].Hp = 0; if (m.Teams[t].Count > 0 || m.Paid) return; m.Wins[1 - t] = 2; m.State = 2; m.T = 4; m.Quit = true; foreach (var o in m.Teams[1 - t]) o.Say("arena", "end", 1); Pay(m, 1 - t);
    }
    // quanto da vida do rival um golpe tira. v171: nível e equipamento NÃO contam (antes valiam até 20% a mais): o ataque do herói em partida é o de
    // Data.Leveled, igual para a classe inteira, e a conta usa sempre o degrau PvpLv de DuelK
    private const double DuelCap = .28; // nenhum golpe sozinho tira mais que isso da vida: dá tempo de reagir
    private static double Share(Player p, double raw, string by) => raw / p.C.Atk * .022 * Data.DuelMul(p.C.Cls, Data.PvpLv, by) * Data.DuelPathMul(p.C.Cls, PathKey(p.C, by)) * Data.DuelArmMul(Data.ArmId(p.C));
    private void Duel(Player p, Mob m, double raw, int kind, string by)
    {
        if (m.Body is not { } t || MatchOf(p) is not { State: 1 } mt || t.Dead || mt.Teams.Any(x => x.Contains(p) && x.Contains(t))) return;
        if (t.InvulnT > 0) { Near(m.X, m.Z, m.Inst, o => o.Say("dmg", m.Id, 0, 9, p.Id)); return; } // rolou na hora certa
        var stance = t.C.Cls == "warrior" && t.C.Stance == "sword_shield" ? .85 : 1; var dmg = Math.Max(1, Math.Round(t.C.MaxHp * Math.Min(DuelCap, Share(p, raw, by) * Data.DuelAgainst(p.C.Cls, t.C.Cls) * stance * Dulled(mt.Body[p])) * (t.Buffs.GetValueOrDefault("wall") > Now ? .4 : t.Buffs.GetValueOrDefault("ward") > Now ? .55 : 1)));
        { var side = mt.Teams[0].Contains(p) ? 0 : 1; mt.Dmg[side] += dmg / t.C.MaxHp; } t.Hp -= dmg; t.HurtT = 0; if (t.C.Cls == "warrior") t.Mp = Math.Min(100, t.Mp + 8); t.Say("hurt", dmg, mt.Body[p].Id); Dealt(p, by, dmg); Suffered(t, p.Name, by, dmg); Near(m.X, m.Z, m.Inst, o => { if (o != t) o.Say("dmg", m.Id, dmg, kind, p.Id); });
        if (t.Hp > 0) return; t.Hp = 0; t.Dead = true; t.StunT = 0; t.Windows.Clear(); t.Buffs.Clear(); m.Hp = 0; m.Fx.Clear(); if (mt.Vale) { mt.Kills[p] = mt.Kills.GetValueOrDefault(p) + 1; mt.Falls[t] = mt.Falls.GetValueOrDefault(t) + 1; foreach (var o in mt.Teams[0].Concat(mt.Teams[1])) o.Say("vale", "kill", p.Name, t.Name, mt.Teams[0].Contains(p) == mt.Teams[0].Contains(o) ? 1 : 0); } t.Say("dead", p.Name, mt.Vale ? 2 : 1); Near(t.X, t.Z, t.Inst, o => { if (o != t) o.Say("fall", t.Id); });
    }
    // atordoar, prender ou congelar JOGADOR (arena, Vale, desafio: bot conta igual, como alvo e como autor). É o ÚNICO caminho: quem criar
    // controle novo entre jogadores chama isto. Curto (metade do da técnica, 0,9 s no máximo) e, em sequência, cada um vale metade do anterior;
    // do terceiro em diante o alvo resiste até a janela fechar (WorldData.Threat.cs). Entrou no lugar da imunidade fixa de 5 s.
    private void Daze(Mob m, double s, Player? by = null)
    {
        if (m.Body is not { } t || s <= 0 || t.Dead || t.InvulnT > 0) return; if (Now >= t.CcUntil) t.CcN = 0;
        var d = Data.CcTime(s, t.CcN); if (d <= 0) { Near(m.X, m.Z, m.Inst, o => { if (o == t || o == by) o.Say("resist", m.Id, t.Id, Math.Round(t.CcUntil - Now, 1)); }); return; } // "RESISTIU" para os dois
        if (by is not null && MatchOf(t) is { } cm) cm.Cc[cm.Teams[0].Contains(by) ? 0 : 1] += d; t.CcN++; t.StunT = Math.Max(t.StunT, d); t.CcUntil = Now + t.StunT + Data.CcWindow; t.Budget = 0; t.Say("stun", Math.Round(d, 2));
    }
    private static void CcReset(Player p) { p.CcN = 0; p.CcUntil = -9; }
    // lentidão em jogador: 1,5 s no máximo, e 3 s livres depois. Antes ela só valia em monstro, e Arqueiro e Mago pagavam por um efeito que não existia
    private void Hobble(Mob m, double s) { if (m.Body is not { } t || t.Dead || t.InvulnT > 0 || Now < t.SlowImm) return; t.SlowT = Math.Min(1.5, s * .5); t.SlowImm = Now + t.SlowT + 3; t.Say("slow", Math.Round(t.SlowT, 2)); }
    private static double Dulled(Mob me) => me.Fx.Count == 0 ? 1 : (me.Fx.ContainsKey("weak") ? .85 : 1) * (me.Fx.ContainsKey("curse") ? .93 : 1); // fraqueza e maldição em quem ataca: metade do que fazem num monstro
    private object? ArenaRow(Player p)
    {
        if (MatchOf(p) is not { Vale: false } m) return null; var t = m.Teams[0].Contains(p) ? 0 : 1; return new { s = m.State, t = Math.Ceiling(Math.Max(0, m.T)), round = m.Round, me = m.Wins[t], foe = m.Wins[1 - t], size = m.Body.Count / 2 };
    }

    // ---------- v171: placar da temporada e balanço medido. Tudo em memória (Docs); nada aqui toca o banco ----------
    private IEnumerable<RankRow> SeasonRows() => Docs.Ranks.Where(r => r.Season == Season && r.W + r.L > 0).OrderByDescending(r => r.Elo).ThenByDescending(r => r.W).ThenBy(r => r.Name, StringComparer.Ordinal);
    public const int SeasonTop = 20;
    private void SeasonBoard(Player p)
    {
        TurnSeason(); Elo(p); var rows = SeasonRows().ToList(); var pos = rows.FindIndex(r => r.Acc == p.Account && r.Cls == p.C.Cls) + 1; var d = Data.DivisionOf(p.C.Elo);
        p.Say("pvp", "top", rows.Take(SeasonTop).Select(r => new object[] { r.Name, r.Cls, r.Elo, r.W, r.L, Data.DivisionOf(r.Elo).Id, r.Acc == p.Account && r.Cls == p.C.Cls ? 1 : 0 }).ToArray(),
            new object[] { pos, p.C.Elo, p.C.ArenaW, p.C.ArenaL, d.Id, rows.Count }, new object[] { Season < Data.SeasonOld ? Season : 0, Data.SeasonLeft(Day) }, Docs.Podium.Select(r => new object[] { r.Place, r.Name, r.Cls, r.Elo }).ToArray());
        SendMe(p);
    }
    // só 1 contra 1 que valeu ponto entra na conta. As chaves são os pares de classe (10) e os tipos de arma (20): o tamanho é fixo, não cresce com o número de partidas
    private void BalTurn() { if (!Data.SeasonAfter(Season, Docs.BalSeason)) return; Docs.BalSeason = Season; Docs.Bal.Clear(); Docs.BalArms.Clear(); }
    private void BalNote(Match m, int win)
    {
        if (!m.Ranked || m.Sides is not { } sd) return; BalTurn(); var key = Data.BalKey(sd[0].Cls, sd[1].Cls); var first = key.StartsWith(sd[0].Cls + ">") ? 0 : 1; // first: qual lado da partida é a primeira classe da chave
        if (!Docs.Bal.TryGetValue(key, out var r)) { if (Docs.Bal.Count >= Data.Classes.Count * (Data.Classes.Count + 1) / 2) return; Docs.Bal[key] = r = new double[7]; }
        r[0]++; if (win == first) r[1]++; r[2] += m.Secs; r[3] += m.Dmg[first]; r[4] += m.Dmg[1 - first]; r[5] += m.Cc[first]; r[6] += m.Cc[1 - first];
        for (int i = 0; i < 2; i++) { if (!Docs.BalArms.TryGetValue(sd[i].Arm, out var a)) { if (Docs.BalArms.Count >= Data.Arms.Count) continue; Docs.BalArms[sd[i].Arm] = a = new int[2]; } a[0]++; if (win == i) a[1]++; }
    }
    /// <summary>Taxa de vitória de cada classe na temporada: soma dos confrontos contra as OUTRAS classes (espelho não conta). Só aparece com BalMin partidas.</summary>
    private void BalBoard(Player p)
    {
        TurnSeason(); BalTurn(); var cls = Data.Classes.Keys.ToArray(); var by = cls.ToDictionary(c => c, _ => new double[2]);
        foreach (var (k, r) in Docs.Bal) { var ab = k.Split('>'); if (ab.Length != 2 || ab[0] == ab[1] || !by.ContainsKey(ab[0]) || !by.ContainsKey(ab[1])) continue; by[ab[0]][0] += r[0]; by[ab[0]][1] += r[1]; by[ab[1]][0] += r[0]; by[ab[1]][1] += r[0] - r[1]; }
        static object Pct(double n, double w) => n >= Data.BalMin ? Math.Round(w / n * 100) : -1; // -1 = poucos dados
        p.Say("pvp", "bal", cls.Select(c => new object[] { c, by[c][0], Pct(by[c][0], by[c][1]) }).ToArray(),
            Docs.Bal.OrderBy(u => u.Key, StringComparer.Ordinal).Select(u => { var r = u.Value; var ab = u.Key.Split('>'); var n = r[0]; var ok = n >= Data.BalMin; return new object[] { ab[0], ab[1], n, ab[0] == ab[1] ? -1 : Pct(n, r[1]), ok ? Math.Round(r[2] / n) : -1, ok ? Math.Round(r[3] / n, 2) : -1, ok ? Math.Round(r[4] / n, 2) : -1, ok ? Math.Round(r[5] / n, 1) : -1, ok ? Math.Round(r[6] / n, 1) : -1 }; }).ToArray(),
            Docs.BalArms.OrderBy(u => u.Key, StringComparer.Ordinal).Select(u => new object[] { u.Key, Data.Arms[u.Key].Cls, u.Value[0], Pct(u.Value[0], u.Value[1]) }).ToArray(), new object[] { Data.BalMin, Season < Data.SeasonOld ? Season : 0, Data.SeasonLeft(Day) });
    }
}
