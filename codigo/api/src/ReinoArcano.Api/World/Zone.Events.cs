namespace ReinoArcano.Api.World;

public class Run { public string Kind = "cripta"; public int Lv; public double HpK = 1, GateZ = 1e9, TwinT, ShareT, ShareX, ShareZ, CastT; public bool Shield, Hero, Lit, Relay, Batoned; public readonly List<(int Acc, string Name)> Crew = []; public Mob? Bell; public double TollT, OpenT, AuraT; public bool Real; public int Shell, ShellMax, Turn, Size; public int? Crush; public int Altar; public List<Plate> Plates = []; public double Tide, BeatT; public int Bites; public List<Spurt> Spurts = []; public Mob[] Twins = []; public Mob? Core;
    public required int Inst; public double T, EndT, Left, PauseT; public int Floor; public int Stage, Total; public bool Done; public string Boss = "O Guardião Esquecido"; }

// Acontecimentos: fases dos chefes, a Cripta (masmorra particular do grupo) e a invasão que ataca a cidade.
public partial class Zone
{
    private readonly Dictionary<int, Run> runs = []; private int instSeq;
    private Mob Spawn(string sp, double x, double z, int lv, int inst, double hpMul = 1, double dmgMul = 1, double scale = 1, string? boss = null, string camp = "temp")
    {
        var s = Data.MobById[sp]; var m = new Mob { Id = ++seq, S = s, Camp = new Camp(camp, x, z, 3, sp, 1, 9999, boss), Lv = lv, MaxHp = Math.Round(s.Hp * hpMul), Dmg = s.Dmg * dmgMul, Scale = scale, Temp = true, Inst = inst };
        if (inst != 0 && runs.ContainsKey(inst)) { x = Math.Clamp(x, Data.CryptX - 41, Data.CryptX + 13); z = Math.Clamp(z, Data.CryptZ - 10, Data.CryptZ + 110); } // o ajudante chamado perto da parede nascia dentro dela
        Place(m); m.X = m.HomeX = x; m.Z = m.HomeZ = z; if (inst != 0) Harden(m); Mobs.Add(m); byId[m.Id] = m; return m;
    }
    private void Purge(Predicate<Mob> gone) { foreach (var m in Mobs.Where(m => gone(m)).ToArray()) byId.Remove(m.Id); Mobs.RemoveAll(gone); }

    // ---------- chefes ----------
    private void Phases(Mob m)
    {
        if (m.Camp.Id == "gemeo") return; if (m.Camp.Id == "raide") { if (runs.TryGetValue(m.Inst, out var rr)) RaidPhase(rr, m); return; } var k = m.Hp / m.MaxHp; var next = k < .25 ? 3 : k < .55 ? 2 : 1; if (next <= m.Phase) return; m.Phase = next;
        Near(m.X, m.Z, m.Inst, o => o.Say("phase", m.Id, next, m.Camp.Id)); Encase(m); if (m.Camp.Id == "coracao") { Clots(m); return; }
        if (next != 2) { m.SpecialT = 1; if (m.Camp.Id == "azhurel") SkyKing(m); return; } // fúria: mais rápido e golpes no chão sem descanso
        if (m.Camp.Id == "azhurel") { SkyKing(m); return; } if (m.Camp.Id == "rei") { Shades(m); return; } if (m.Camp.Id == "hidra") return; var sp = m.S.Id is "hag" or "bogtoad" ? "drowned" : m.S.Id == "orc" ? "goblin" : "skeleton"; var who = m.Threat.Keys.FirstOrDefault(Players.ContainsKey);
        for (int i = 0; i < 4; i++) { var a = i * Math.PI / 2 + .6; var h = Spawn(sp, m.X + Math.Cos(a) * 7, m.Z + Math.Sin(a) * 7, Math.Max(1, m.Lv - 2), m.Inst, Math.Max(1, m.Lv / (double)Data.MobById[sp].Lv) * .7, m.Inst == 0 ? 1 : .9); if (who != 0) h.Threat[who] = 1; }
    }
    private void Fallen(Mob m)
    {
        if (m.Inst != 0 && runs.TryGetValue(m.Inst, out var r)) { if (r.Kind == "fornalha") FurnaceFallen(r, m); else if (r.Kind == "catedral") CathedralStep(r); else if (r.Kind == "raiz") RootsStep(r, m); else if (r.Kind == "carcaca") CarcassStep(r, m); else if (r.Kind == "raide") RaidFallen(r, m); else if (r.Kind == "desafio") { WeekFell(m); WeekStep(r); } else if (r.Kind == "abismo") AbyssStep(r); else CryptStep(r); }
        if (m == titan) TitanFell(m);
        if (m.Camp.Id == "invasao" && inv is not null) foreach (var (pid, thr) in m.Threat) if (thr >= 1) inv.Heroes.Add(pid); // só estar perto não conta como defesa
    }

    // ---------- Cripta: o mesmo lugar do mapa, mas uma cópia só do grupo (quem tem "Inst" diferente não se vê) ----------
    private void CryptAct(Player p, string what, string kind)
    {
        if (what == "leave") { if (p.Inst != 0 && runs.ContainsKey(p.Inst)) Home(p); return; }
        if (what != "enter" || p.Dead || p.Trade is not null || p.Inst != 0) return;
        if (!p.Safe) { p.Say("msg", "A cripta se abre a partir da praça."); return; } if (p.Party is not null && p.Party.Members[0] != p) { p.Say("msg", "Só o líder do grupo abre a cripta."); return; }
        var team = (p.Party?.Members ?? [p]).Where(m => !m.Dead && m.Safe && m.Inst == 0).ToArray();
        if (team.Length == 0) return;
        var relay = kind == "abismo:r"; if (relay) kind = "abismo"; var hero = kind.EndsWith(":h"); if (hero) kind = kind[..^2]; if (kind is "abismo" or "trono" or "raide" or "desafio") hero = false; if (kind != "raide" && team.Length > Data.DungeonMax) { p.Say("msg", $"Esta masmorra leva até {Data.DungeonMax} heróis. Com mais gente, vão à raide."); return; } var need = NeedLv(kind, hero); if (team.FirstOrDefault(m => m.C.Level < need) is { } low) { p.Say("msg", $"{low.Name} precisa do nível {need}."); return; }
        var run = new Run { Inst = ++instSeq, Hero = hero }; runs[run.Inst] = run; var lv = (int)Math.Round(team.Average(m => m.C.Level)); var n = team.Length;
        double hp(string s) => Scale(lv, s) * (1 + .65 * (n - 1)); double dm(string s) => Scale(lv, s) * .9;
        void Pack(double x, double z, params string[] who) { for (int i = 0; i < who.Length; i++) { var a = i * Math.Tau / who.Length; var s = who[i].Split(':'); GiveJob(Spawn(s[0], x + Math.Cos(a) * 3.2, z + Math.Sin(a) * 3.2, lv, run.Inst, hp(s[0]) * 1.5, dm(s[0]) * 1.15, camp: "cripta" + x), s.Length > 1 ? s[1] : null); run.Total++; } }
        if (hero) lv += 2; var (cx, cz) = (Data.CryptX, Data.CryptZ); run.Lv = lv; run.HpK = 1 + .65 * (n - 1); run.Size = n;
        if (kind == "fornalha") Furnace(run); else if (kind == "catedral") Cathedral(run); else if (kind == "raiz") Roots(run); else if (kind == "trono") Throne(run); else if (kind == "carcaca") Carcass(run); else if (kind == "raide") Raid(run, n); else if (kind == "desafio") Weekly(run); else if (kind == "abismo") run.Kind = "abismo"; else {
        Pack(cx - 6, cz + 26, "skeleton", "skeleton", "skeleton"); Pack(cx - 24, cz + 46, "spider", "spider", "skeleton", "skeleton:curandeiro"); Pack(cx - 8, cz + 72, "skeleton:atirador", "cursed_knight:escudeiro", "skeleton", "cursed_knight");
        Spawn("cursed_knight", cx - 14, cz + 98, lv + 1, run.Inst, hp("cursed_knight") * 20, dm("cursed_knight") * 1.4, 1.7, run.Boss, "guardiao"); run.Total++; }
        foreach (var m in team) { CancelTrade(m); Mount(m, false); m.Inst = run.Inst; m.X = cx - 14; m.Z = cz; m.Budget = MoveCap; m.InvulnT = 4; m.Hp = m.C.MaxHp; m.Yaw = Math.PI; m.Say("fix", m.X, m.Z, Math.PI); m.Say("crypt", "in", run.Kind); m.Ver++; SendMe(m); }
        if (kind == "abismo") AbyssOpen(run, team, relay ? p : null);
    }
    // monstro fora do nível dele: a força acompanha o nível do grupo
    private static double Scale(int lv, string sp) => Math.Pow(Math.Max(1, lv) / (double)Data.MobById[sp].Lv, 1.15);
    private void CryptStep(Run r)
    {
        var left = Mobs.Count(m => m.Inst == r.Inst && m.Alive); r.Stage = r.Total - Math.Min(r.Total, left);
        if (r.Done || Mobs.Any(m => m.Inst == r.Inst && m.Alive && m.Boss)) return; Reward(r);
    }
    private void Reward(Run r)
    {
        r.Done = true; r.EndT = 40;
        foreach (var p in Players.Values.Where(p => p.Inst == r.Inst).ToArray())
        {
            var deep = r.Kind != "cripta"; var gold = (120 + p.C.Level * 30) * (r.Kind == "carcaca" ? 30 : r.Kind == "trono" ? 14 : r.Kind == "raiz" ? 12 : r.Kind == "catedral" ? 10 : deep ? 8 : 5) / 5; if (deep) AddMat(p, "pedra", 2); var pool = r.Kind == "carcaca" ? Data.CarcassLoot : r.Kind == "trono" ? Data.ThroneLoot : r.Kind == "raiz" ? Data.RootLoot : r.Kind == "catedral" ? Data.CathedralLoot : deep ? Data.FurnaceLoot : Data.CryptLoot; Deed(p, "run_" + r.Kind); if (r.Hero) HeroReward(p, r, gold, pool); p.C.Gold += gold; p.Say("gold", gold, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * (r.Hero ? .33 : .22))); ClanScore(p, 5); Advance(p, "run:" + r.Kind); if (r.Kind == "trono" && rng.NextDouble() < .15) GiveItem(p, Data.LegendOfKing[p.C.Cls]); if (r.Kind == "carcaca" && rng.NextDouble() < .08) GiveItem(p, Data.LegendOfSky[p.C.Cls]);
            if (rng.NextDouble() < .45) Loot(p, pool[rng.Next(pool.Length)]); else if (r.Kind is "raiz" or "trono" or "carcaca") { AddMat(p, "essencia", 6); p.Say("gather", "done", "essencia", 6); } else Loot(p, rng.Next(2) == 0 ? "manoplas" : "arma_runica");
            p.Say("crypt", "win", Math.Round(r.T)); SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    private void Home(Player p) { if (p.HomeIn != 0) GoOut(p); p.Inst = 0; DurSync(p); p.StunT = p.SlowT = 0; CcReset(p); CalmBuffs(p); p.Windows.Clear(); p.Dead = false; p.Bless.Clear(); p.Offer = []; p.X = Data.SpawnX; p.Z = Data.SpawnZ; p.Budget = MoveCap; p.InvulnT = 3; p.Hp = p.C.MaxHp; p.Say("fix", p.X, p.Z); p.Say("crypt", "out"); p.Ver++; SendMe(p); }
    public string PlaceForTest(Player p) => PlaceOf(p);
    private string PlaceOf(Player p) => p.Inst == 0 ? "" : p.HomeIn != 0 ? "casa" : MatchOf(p) is { Vale: true } ? "vale" : MatchOf(p) is not null ? "arena" : runs.TryGetValue(p.Inst, out var r) ? r.Kind : "";
    private object? RunRow(Player p) => p.Inst != 0 && runs.TryGetValue(p.Inst, out var r) ? new { kind = r.Kind, gate = r.GateZ < 1e8 ? r.GateZ : 0, shield = r.Shield, hero = r.Hero ? 1 : 0, affix = r.Hero ? HeroAffix : "", altar = r.TollT > 0 ? new[] { Altars[r.Altar].X, Altars[r.Altar].Z } : null, seals = r.Plates.Select(s => new object[] { s.X, s.Z, (r.Kind is "catedral" or "raiz" ? s.T >= CandleHold : s.T > 0) ? 1 : 0, r.Kind is "catedral" or "raiz" ? Math.Round(Math.Min(1, s.T / CandleHold), 2) : 0, r.Kind == "raiz" && s.Back < 1e8 ? Math.Ceiling(s.Back) : 0 }), open = Math.Ceiling(Math.Max(0, r.OpenT)), shell = r.Shell, shellMax = r.ShellMax, rules = r.Kind == "desafio" ? WeekRules : null, real = r.Real ? 1 : 0, n = r.Stage, total = r.Total, t = Math.Round(r.T), done = r.Done, floor = r.Floor, left = Math.Ceiling(r.Left) } : null;

    // ---------- invasão: três ondas marcham até o portão norte ----------
    private class Invasion { public int Wave = 1; public double Gate = 100, Max = 100, PauseT = 12; public bool Waiting = true; public HashSet<int> Heroes = []; }
    private Invasion? inv; public bool Invaded => inv is not null;
    public bool StartInvasion()
    {
        if (inv is not null || Players.Count == 0) return false; inv = new Invasion { Gate = GateMax, Max = GateMax };
        foreach (var o in Players.Values) o.Say("inv", "start"); return true;
    }
    private object? InvasionRow() => inv is null ? null : new { wave = inv.Wave, gate = Math.Ceiling(inv.Gate / inv.Max * 100), left = Mobs.Count(m => m.Camp.Id == "invasao" && m.Alive), wait = inv.Waiting ? Math.Ceiling(inv.PauseT) : 0 };
    private void March(Mob m, double sp, double dt)
    {
        if (inv is null) { m.State = 4; m.March = 0; return; }
        m.HomeX = m.X; m.HomeZ = m.Z; // o invasor não tem casa: se largar a briga, retoma a marcha de onde está
        var d = Dist(m.X, m.Z, Data.GateX, Data.GateZ); if (d > 7) { m.State = 1; Step(m, Data.GateX + Math.Cos(m.Id) * 5, Data.GateZ - 3, sp * .62, dt); return; }
        m.State = m.AtkCd > .9 ? 3 : 2; if (m.AtkCd <= 0) { m.AtkCd = 1.5; inv.Gate -= m.S.Id == "orc" ? 1 : .4; }
    }
    private void TickEvents(double dt)
    {
        foreach (var r in runs.Values.ToArray())
        {
            if (!r.Done) { r.T += dt; if (r.Kind == "fornalha") TickFurnace(r, dt); if (r.Kind == "catedral") TickCathedral(r, dt); if (r.Kind == "raiz") TickRoots(r, dt); if (r.Kind == "carcaca") TickCarcass(r, dt); if (r.Kind == "raide") TickRaid(r, dt); if (r.Kind == "desafio") TickWeekly(r, dt); if (r.Kind == "abismo") TickAbyss(r, dt); } var team = Players.Values.Where(p => p.Inst == r.Inst).ToArray(); var over = team.Length == 0 || r.T > 1200 && r.Kind != "abismo" || r.Done && (r.EndT -= dt) <= 0;
            if (!over) continue; foreach (var p in team) { if (!r.Done) p.Say("msg", "O tempo da cripta acabou."); Home(p); }
            if (r.Kind == "abismo") LeaveBaton(r); // saiu no meio: o bastão fica onde parou
            Purge(m => m.Inst == r.Inst); runs.Remove(r.Inst);
        }
        if (inv is { } v)
        {
            if (v.Waiting) { if ((v.PauseT -= dt) <= 0) { v.Waiting = false; Wave(v); } }
            else if (v.Gate <= 0) End(v, false);
            else if (!Mobs.Any(m => m.Camp.Id == "invasao" && m.Alive)) { if (v.Wave >= 3) End(v, true); else { v.Wave++; v.Waiting = true; v.PauseT = 10; foreach (var o in Players.Values) o.Say("inv", "next", v.Wave); } }
        }
        if (Mobs.Count > 60) Purge(m => m.Temp && !m.Alive && m.Body is null);
        // ajudantes de chefe no mundo aberto somem quando ninguém mais luta com eles
        Purge(m => m.Temp && m.Inst == 0 && m.Camp.Id == "temp" && m.State is 0 or 1 && m.Threat.Count == 0);
    }
    private void Wave(Invasion v)
    {
        var near = Players.Values.Count(p => p.Inst == 0 && Dist(p.X, p.Z, 0, 0) < 170); var lv = (int)Math.Clamp(Players.Values.Where(p => p.Inst == 0).Select(p => (double)p.C.Level).DefaultIfEmpty(1).Average(), 1, 16); var n = Math.Min(16, 2 + v.Wave + near * 2);
        for (int i = 0; i < n; i++) { var orc = v.Wave == 3 && i % 5 == 0; var sp = orc ? "orc" : "goblin"; var m = Spawn(sp, -26 + 52.0 * i / Math.Max(1, n - 1), -138 - i % 3 * 5, lv, 0, Scale(lv, sp) * (orc ? 1.2 : .8), Scale(lv, sp) * .55, orc ? 1.25 : 1, camp: "invasao"); m.March = 1; }
    }
    private void End(Invasion v, bool won)
    {
        inv = null; Purge(m => m.Camp.Id == "invasao");
        foreach (var o in Players.Values) o.Say("inv", won ? "win" : "lose");
        if (won) foreach (var id in v.Heroes) if (Players.TryGetValue(id, out var p)) { var g = 90 + p.C.Level * 16; p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .15)); ClanScore(p, 3); p.C.HpPots = Math.Min(Data.MaxPotions, p.C.HpPots + 2); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p); }
    }
}
