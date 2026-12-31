namespace ReinoArcano.Api.World;

/// <summary>A luta gravada de um jogador contra um chefe: por onde andou e o que lançou, em relação à casa do chefe.</summary>
public class Ghost
{
    public string Name { get; set; } = ""; public string Cls { get; set; } = "warrior"; public string Stance { get; set; } = "sword_1h"; public int Level { get; set; } = 1; public int Day { get; set; }
    public Dictionary<string, string> Eq { get; set; } = []; // espaço → "item:mais"
    public List<int> Path { get; set; } = [];                 // x, z e rumo, vezes 10, a cada 0,25 s
    public List<string> Casts { get; set; } = [];             // "passo:técnica"
}
public class Recording { public Mob Boss = null!; public double Next, Last; public readonly List<int> Path = []; public readonly List<string> Casts = []; }
public class Replay { public Ghost G = null!; public Mob Boss = null!; public int For; public double T; public int CastI; }

// O eco do irmão: quem derruba um chefe deixa a luta gravada. Quando um AMIGO dele enfrenta o mesmo chefe, o eco aparece e refaz a
// luta ao lado dele: anda por onde o outro andou e lança o que o outro lançou, com parte do dano. É para os dois lutarem "juntos" mesmo
// jogando em horas diferentes. O eco é um jogador do servidor (como o mercenário do Vale): ninguém o fere, nenhum monstro o persegue.
public partial class Zone
{
    public const double GhostStep = .25, GhostMax = 60, GhostDmg = .4, GhostIdle = 20, GhostFar = 70; public const int GhostKeep = 4;
    private static bool PartBoss(Mob m) => m.Boss && m.Body is null && m.S.Id != Data.Dummy;
    // O eco só existe no mundo aberto. Dentro de masmorra, raide e abismo a conta é fechada por quem está lá dentro (prêmio, placar,
    // golpe dividido, "está sozinho?"): um jogador do servidor ali seria contado como gente.
    private static bool GhostBoss(Mob m) => PartBoss(m) && m.Inst == 0;
    // primeiro golpe num chefe: começa a gravar, e chama o eco de um amigo se houver
    private void GhostTouch(Player p, Mob m)
    {
        if (p.Brain is not null || !GhostBoss(m) || MatchOf(p) is not null) return;
        if (p.Rec?.Boss == m) { p.Rec.Last = Now; return; }
        p.Rec = new Recording { Boss = m, Next = Now, Last = Now }; if (m.GhostOn) return;
        var who = (Docs.Friends.GetValueOrDefault(p.Account) ?? []).Keys.Where(a => Pal(a, p.Account) && Docs.Ghosts.TryGetValue(a, out var gs) && gs.ContainsKey(m.S.Id)).Select(a => Docs.Ghosts[a][m.S.Id]).OrderByDescending(g => g.Day).FirstOrDefault()
            ?? (Docs.Ghosts.TryGetValue(p.Account, out var own) ? own.GetValueOrDefault(m.S.Id) : null); // sem amigo que já venceu, vem o seu próprio eco
        if (who is not null) { m.GhostOn = true; ghostOps.Add(() => Summon(p, m, who)); } // entra no começo do próximo passo: aqui a lista de jogadores pode estar sendo percorrida
    }
    private readonly List<Action> ghostOps = [];
    private void GhostOps() { if (ghostOps.Count == 0) return; var ops = ghostOps.ToArray(); ghostOps.Clear(); foreach (var op in ops) op(); }
    private void Summon(Player p, Mob m, Ghost g)
    {
        if (g.Path.Count < 6 || !m.Alive) { m.GhostOn = false; return; } var c = new Character { Cls = g.Cls, Level = Math.Clamp(g.Level, 1, 200), Stance = g.Stance };
        foreach (var (slot, v) in g.Eq) { var cut = v.Split(':'); if (Data.Items.ContainsKey(cut[0]) && Enum.TryParse<Slot>(slot, out _)) c.Eq[slot] = new BagItem { Uid = "g" + slot, Id = cut[0], Plus = cut.Length > 1 && int.TryParse(cut[1], out var pl) ? Math.Clamp(pl, 0, 15) : 0 }; }
        if (!Data.CanArm(c, c.Stance)) c.Stance = "sword_1h";
        var name = "👻 " + g.Name; if (name.Length > 16) name = name[..16];
        var b = new Player(-(++botSeq), -botSeq, name, c) { Brain = new Brain(), Echo = new Replay { G = g, Boss = m, For = p.Id }, Inst = m.Inst, InvulnT = 1e9 };
        b.X = b.LX = m.HomeX + g.Path[0] / 10.0; b.Z = b.LZ = m.HomeZ + g.Path[1] / 10.0; b.Hp = c.MaxHp; b.Mp = 100; Players[b.Id] = b; m.GhostOn = true;
        Near(m.X, m.Z, m.Inst, o => o.Say("msg", $"👻 O eco de {g.Name} luta ao seu lado."));
    }
    // a cada passo de quem está gravando
    private void TickRec(Player p)
    {
        if (p.Rec is not { } r) return; var m = r.Boss;
        if (p.Dead || !m.Alive || m.Inst != p.Inst || Now - r.Last > GhostIdle || Dist(p.X, p.Z, m.HomeX, m.HomeZ) > GhostFar) { p.Rec = null; return; } // caiu, fugiu ou desistiu: não fica gravado
        if (Now < r.Next || r.Path.Count >= GhostMax / GhostStep * 3) return; r.Next = Now + GhostStep;
        r.Path.Add((int)Math.Round((p.X - m.HomeX) * 10)); r.Path.Add((int)Math.Round((p.Z - m.HomeZ) * 10)); r.Path.Add((int)Math.Round(p.Yaw * 10));
    }
    private void RecCast(Player p, Skill s) { if (p.Rec is { } r && r.Casts.Count < 120 && r.Path.Count < GhostMax / GhostStep * 3) r.Casts.Add($"{r.Path.Count / 3}:{s.Id}"); }
    // o chefe caiu: a luta de quem estava gravando vira o eco dele
    private void GhostSave(Mob m)
    {
        m.GhostOn = false;
        foreach (var p in Players.Values)
        {
            if (p.Rec is not { } r || r.Boss != m) continue; p.Rec = null; if (r.Path.Count < 18 || r.Casts.Count == 0) continue; // menos de 1,5 s ou nenhum golpe: não há o que mostrar
            if (!Docs.Ghosts.TryGetValue(p.Account, out var mine)) Docs.Ghosts[p.Account] = mine = [];
            mine[m.S.Id] = new Ghost { Name = p.Name, Cls = p.C.Cls, Stance = p.C.Stance, Level = p.C.Level, Day = Day, Path = r.Path, Casts = r.Casts, Eq = p.C.Eq.ToDictionary(e => e.Key, e => $"{e.Value.Id}:{e.Value.Plus}") };
            while (mine.Count > GhostKeep) mine.Remove(mine.OrderBy(g => g.Value.Day).First().Key);
            p.Say("msg", $"👻 Sua luta contra {m.S.Name} ficou gravada. Seus amigos vão lutar ao lado do seu eco."); Settle(p);
        }
    }
    // a cada passo do eco: anda pela trilha gravada e lança na hora em que o dono lançou
    private bool TickEcho(Player b, double dt)
    {
        if (b.Echo is not { } e) return false; b.Ev.Clear(); b.Windows.RemoveAll(w => w.Until < Now); var g = e.G; var m = e.Boss; e.T += dt; var f = e.T / GhostStep; var i = (int)f; var n = g.Path.Count / 3;
        if (i >= n - 1 || !m.Alive || !Players.TryGetValue(e.For, out var owner) || owner.Dead || owner.Inst != m.Inst) { m.GhostOn = false; m.Threat.Remove(b.Id); if (m.TargetId == b.Id) m.TargetId = 0; b.Echo = null; var id = b.Id; ghostOps.Add(() => Players.Remove(id)); return true; }
        var u = f - i; double X(int k) => m.HomeX + g.Path[k * 3] / 10.0; double Z(int k) => m.HomeZ + g.Path[k * 3 + 1] / 10.0;
        double nx = X(i) + (X(i + 1) - X(i)) * u, nz = Z(i) + (Z(i + 1) - Z(i)) * u; if (Math.Abs(nx - b.X) + Math.Abs(nz - b.Z) > .02) b.Moving = 3; b.X = b.LX = nx; b.Z = b.LZ = nz; b.Yaw = g.Path[i * 3 + 2] / 10.0;
        b.InvulnT = 1e9; b.Hp = b.C.MaxHp; m.Threat.Remove(b.Id); if (m.TargetId == b.Id) m.TargetId = 0; // ninguém fere o eco, e o chefe não corre atrás dele
        while (e.CastI < g.Casts.Count)
        {
            var cut = g.Casts[e.CastI].Split(':'); if (cut.Length != 2 || !int.TryParse(cut[0], out var at)) { e.CastI++; continue; } if (at > i) break; e.CastI++;
            if (!Data.Skills.TryGetValue(cut[1], out var s) || s.Cls != b.C.Cls) continue; b.Mp = 100; b.Ready.Remove(s.Id); b.StunT = 0; Cast(b, new CastCmd(s.Id, b.Yaw));
            if (s.Mult > 0) for (int k = 0; k < Math.Min(3, s.Ticks); k++) b.Brain!.Blows.Add((Now + .28 + k * .4, m.Id, s.Id));
        }
        foreach (var blow in b.Brain!.Blows.ToArray()) if (Now >= blow.At) { b.Brain.Blows.Remove(blow); if (m.Alive) Hit(b, [m.Id]); }
        m.Threat.Remove(b.Id); if (m.TargetId == b.Id) m.TargetId = 0; // o golpe do eco não chama a atenção do chefe
        return false;
    }
}
