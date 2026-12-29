namespace ReinoArcano.Api.World;

public static partial class Data
{
    // ---------- cenário que entra na luta ----------
    public record Prop(int Id, double X, double Z, string Kind, bool Deep); // barril (explode) ou pilar (tomba). Deep: dentro das masmorras
    public const double BarrelR = 6, PillarLen = 10, PillarW = 1.8, PillarFall = .9, PropBack = 60;
    public static readonly Prop[] Props = MakeProps();
    private static Prop[] MakeProps()
    {
        var l = new List<Prop>(); var (cx, cz) = (CryptX - 14, CryptZ);
        foreach (var (x, z) in new[] { (-9.0, 21.0), (8.5, 33), (-8, 55), (9.5, 66), (-10, 80), (10, 90) }) l.Add(new(l.Count, cx + x, cz + z, "barril", true));
        foreach (var (x, z) in new[] { (11.0, 25.0), (-11, 45), (11, 74), (-11, 92) }) l.Add(new(l.Count, cx + x, cz + z, "pilar", true));
        // perto dos bandos do mundo: dois barris por acampamento, na beirada, sempre em lugar livre
        foreach (var c in OldCamps.Concat(FrostCamps).Concat(SwampCamps)) if (c.BossName is null && c.Count > 1) for (int k = 0; k < 2; k++) for (int t = 0; t < 10; t++)
        {
            var a = (l.Count * 2.4 + t * .7) % Math.Tau; var x = Math.Round(c.X + Math.Cos(a) * c.R * .55, 1); var z = Math.Round(c.Z + Math.Sin(a) * c.R * .55, 1);
            if (Walls.Blocked(x, z) || x * x + z * z < (SafeR + 6) * (SafeR + 6) || InHaven(x, z)) continue; l.Add(new(l.Count, x, z, "barril", false)); break;
        }
        return [.. l];
    }
    // ---------- caravana: a estrada do leste, da praça até o povoado ----------
    public static readonly (double X, double Z)[] CaravanRoad = [(96, 32), (160, 59.5), (250, 97.8), (340, 136), (420, 170)];
    public static readonly double CaravanLen = Enumerable.Range(1, CaravanRoad.Length - 1).Sum(i => Zone.Dist(CaravanRoad[i - 1].X, CaravanRoad[i - 1].Z, CaravanRoad[i].X, CaravanRoad[i].Z));
    public static (double X, double Z, double Yaw) OnRoad(double at)
    {
        for (int i = 1; i < CaravanRoad.Length; i++) { var (a, b) = (CaravanRoad[i - 1], CaravanRoad[i]); var d = Zone.Dist(a.X, a.Z, b.X, b.Z); if (at <= d || i == CaravanRoad.Length - 1) { var k = Math.Min(1, at / d); return (a.X + (b.X - a.X) * k, a.Z + (b.Z - a.Z) * k, Math.Atan2(b.X - a.X, b.Z - a.Z)); } at -= d; }
        return (0, 0, 0);
    }
}

// Combate montado, barris e pilares, empurrão no abismo e a escolta da caravana.
public partial class Zone
{
    // ---------- combate montado ----------
    public const double SwingCd = .85, LanceCd = 9, LanceT = 1.5, RideBreak = .22; // perder 22% da vida em cima do cavalo derruba
    private void RideAct(Player p, string what, string side)
    {
        if (p.Dead || !p.Mounted || p.StunT > 0 || p.Safe || p.Inst != 0) return; double fx = -Math.Sin(p.Yaw), fz = -Math.Cos(p.Yaw);
        if (what == "swing")
        {
            if (Now < p.SwingAt) return; p.SwingAt = Now + SwingCd - .08; var s = side == "e" ? -1 : 1; Near(p.X, p.Z, 0, o => { if (o != p) o.Say("ride", p.Id, "swing", s); }); int n = 0;
            foreach (var m in Mobs.ToArray())
            {
                if (n >= 4 || !Foe(p, m) || Dist(m.X, m.Z, p.X, p.Z) - m.S.Radius * m.Scale > 4.6) continue; double dx = m.X - p.X, dz = m.Z - p.Z; // lado: direita do cavaleiro é (cos, -sin)
                if ((dx * Math.Cos(p.Yaw) - dz * Math.Sin(p.Yaw)) * s < -1.2) continue; n++; p.FoughtT = Now; Strike(p, m, p.C.Atk * 1.25 * Data.Hunt(p.C.Cls), 0, "montado");
            }
        }
        else if (what == "lance") { if (Now < p.ChargeAt) return; p.ChargeAt = Now + LanceCd - .1; p.LanceUntil = Now + LanceT; p.Speared.Clear(); Near(p.X, p.Z, 0, o => { if (o != p) o.Say("ride", p.Id, "lance", 0); }); }
    }
    private bool Foe(Player p, Mob m) => m.Alive && m.Body is null && m.Inst == p.Inst && m.State != 4 && m.S.Id != Data.Dummy && Walls.Clear(p.X, p.Z, m.X, m.Z);
    private void TickLance(Player p)
    {
        if (p.LanceUntil < Now) return; if (!p.Mounted) { p.LanceUntil = -1; return; } double fx = -Math.Sin(p.Yaw), fz = -Math.Cos(p.Yaw);
        foreach (var m in Mobs.ToArray())
        {
            var r = m.S.Radius * m.Scale; if (p.Speared.Contains(m.Id) || Dist(m.X, m.Z, p.X, p.Z) > 5 + r || !Foe(p, m)) continue; double dx = m.X - p.X, dz = m.Z - p.Z, on = dx * fx + dz * fz, off = Math.Abs(dx * fz - dz * fx); if (on < -1 || off > 1.9 + r) continue;
            p.Speared.Add(m.Id); p.FoughtT = Now; Strike(p, m, p.C.Atk * 2.6 * Data.Hunt(p.C.Cls), 1, "lanca"); if (m.Alive) { Unbalance(p, m, 9, p.C.Atk * 2.6); if (!m.Boss) { m.StunT = Math.Max(m.StunT, 1.2); Shove(p, m, 3.5); } }
        }
    }
    // apanhou montado: aguenta um pouco antes de cair
    private void Unhorse(Player p, double dmg) { if (Now - p.RideHitT > 8) p.RideHurt = 0; p.RideHitT = Now; p.RideHurt += dmg; if (p.RideHurt < p.C.MaxHp * RideBreak * (Data.MountOf(p.C)?.Grip ?? 1)) return; p.RideHurt = 0; Mount(p, false); p.Say("ride", p.Id, "fall", 0); }

    // ---------- empurrão: nas ilhas do céu, quem passa da beirada cai ----------
    private static readonly HashSet<string> Shoves = ["wave", "seismic_slam", "heroic_charge", "piercing_arrow", "pillar", "shadow_nova", "whirlwind"];
    private void Shove(Player p, Mob m, double far)
    {
        if (!m.Alive || m.Boss || m.Body is not null || m.S.Id == Data.Dummy) return; double dx = m.X - p.X, dz = m.Z - p.Z, d = Math.Max(.1, Math.Sqrt(dx * dx + dz * dz)); far *= Math.Min(1, .8 / Math.Max(.4, m.S.Radius * m.Scale)); double x = m.X + dx / d * far, z = m.Z + dz / d * far;
        if (Data.InSky(m.X) && m.Inst == 0) { if (!Data.OnSky(x, z)) { if (m.Hp > m.MaxHp * .5) { m.StunT = Math.Max(m.StunT, .8); return; } Near(m.X, m.Z, 0, o => o.Say("plunge", m.Id, Math.Round(x, 1), Math.Round(z, 1), p.Id)); Strike(p, m, m.Hp + 1, 1, "queda"); return; } }
        else if (m.Inst == 0 && !Walls.Clear(m.X, m.Z, x, z)) return; if (m.Inst != 0) { x = Math.Clamp(x, Data.CryptX - 27, Data.CryptX - 1); }
        m.X = x; m.Z = z; Pen(m); // empurrado também não atravessa a grade fechada
    }

    // ---------- barris e pilares ----------
    private readonly Dictionary<(int Inst, int Id), double> broken = []; private readonly List<(double T, double X, double Z, double Yaw, int Inst, int By)> falling = [];
    private int[] PropsDown(Player p) => broken.Keys.Where(k => k.Inst == p.Inst).Select(k => k.Id).ToArray();
    private void Smash(Player p, int id, bool chain = false)
    {
        if (id < 0 || id >= Data.Props.Length) return; var q = Data.Props[id]; if (q.Deep ? !runs.ContainsKey(p.Inst) : p.Inst != 0) return; if (broken.ContainsKey((p.Inst, id))) return;
        if (!chain) { if (p.Dead || Now < p.SmashAt || Dist(p.X, p.Z, q.X, q.Z) > (p.C.Cls == "warrior" ? 7 : 40)) return; p.SmashAt = Now + .3; p.FoughtT = Now; }
        broken[(p.Inst, id)] = q.Deep ? double.MaxValue : Now + Data.PropBack; var inst = p.Inst;
        if (q.Kind == "barril")
        {
            Near(q.X, q.Z, inst, o => o.Say("boom", id, 0, p.Id)); foreach (var m in Mobs.ToArray()) if (m.Alive && m.Body is null && m.Inst == inst && m.State != 4 && Dist(m.X, m.Z, q.X, q.Z) < Data.BarrelR + m.S.Radius * m.Scale) { Strike(p, m, p.C.Atk * 2.4, 1, "barril"); if (m.Alive) { Mark(p, m, "burn"); if (!m.Boss) m.StunT = Math.Max(m.StunT, .8); } }
            foreach (var o in Players.Values.ToArray()) if (o.Inst == inst && !o.Dead && !o.Safe && o.InvulnT <= 0 && Dist(o.X, o.Z, q.X, q.Z) < Data.BarrelR * .7) { var hurt = Math.Min(o.Hp - 1, Math.Round(o.C.MaxHp * .12)); if (hurt > 0) { o.Hp -= hurt; o.HurtT = 0; o.Say("hurt", hurt, 0); } } // machuca quem está em cima, mas não mata
            foreach (var n in Data.Props) if (n.Id != id && n.Kind == "barril" && n.Deep == q.Deep && Dist(n.X, n.Z, q.X, q.Z) < Data.BarrelR) Smash(p, n.Id, true);
        }
        else { var yaw = Math.Atan2(q.X - p.X, q.Z - p.Z); Near(q.X, q.Z, inst, o => o.Say("boom", id, Math.Round(yaw, 2), p.Id)); falling.Add((Now + Data.PillarFall, q.X, q.Z, yaw, inst, p.Id)); }
    }
    private void TickProps()
    {
        if (broken.Count > 0) foreach (var (k, t) in broken.ToArray()) if (t < Now || k.Inst != 0 && !runs.ContainsKey(k.Inst)) broken.Remove(k);
        for (int i = falling.Count - 1; i >= 0; i--)
        {
            var f = falling[i]; if (f.T > Now) continue; falling.RemoveAt(i); if (!Players.TryGetValue(f.By, out var p)) continue; double sx = Math.Sin(f.Yaw), sz = Math.Cos(f.Yaw);
            foreach (var m in Mobs.ToArray()) { if (!m.Alive || m.Body is not null || m.Inst != f.Inst || m.State == 4) continue; double dx = m.X - f.X, dz = m.Z - f.Z, on = dx * sx + dz * sz, off = Math.Abs(dx * sz - dz * sx); if (on < 0 || on > Data.PillarLen || off > Data.PillarW + m.S.Radius * m.Scale) continue; Strike(p, m, p.C.Atk * 4.2, 1, "pilar"); if (m.Alive) { Unbalance(p, m, 22, p.C.Atk * 4); if (!m.Boss) m.StunT = Math.Max(m.StunT, 2); } }
        }
    }

    // ---------- escolta da caravana ----------
    private class Caravan { public double At, Hp = 100, Wait, Total = 1; public int Lv, Leg; public bool Rolling; public readonly Dictionary<int, double> Work = []; }
    private Caravan? cart; public bool CaravanOn => cart is not null; public double CaravanAt => cart?.At ?? -1; public double CaravanHp => cart?.Hp ?? 0;
    private static readonly double[] Ambush = [.22, .5, .78]; public const double EscortR = 26, CartSpeed = 4.4;
    public bool StartCaravan() { if (cart is not null || Players.Values.All(p => p.Brain is not null)) return false; cart = new Caravan(); foreach (var o in Players.Values) o.Say("cart", "start"); return true; }
    private object? CartRow() { if (cart is not { } c) return null; var (x, z, yaw) = Data.OnRoad(c.At); return new { x = Math.Round(x, 2), z = Math.Round(z, 2), y = Math.Round(yaw, 2), k = Math.Round(c.At / Data.CaravanLen * 100), hp = Math.Ceiling(c.Hp), go = c.Rolling ? 1 : 0, left = Mobs.Count(m => m.Camp.Id == "emboscada" && m.Alive) }; }
    private void TickCaravan(double dt)
    {
        if (cart is not { } c) return; var (x, z, _) = Data.OnRoad(c.At); var guards = Players.Values.Where(p => p.Brain is null && !p.Dead && p.AwayAt < 0 && p.Inst == 0 && Dist(p.X, p.Z, x, z) < EscortR).ToArray(); var foes = Mobs.Where(m => m.Camp.Id == "emboscada" && m.Alive).ToArray();
        if (guards.Length == 0) { c.Rolling = false; if ((c.Wait += dt) > (c.At > 0 ? 75 : 240)) EndCaravan(false); if (foes.Length == 0) return; } else { if (foes.Length == 0) c.Wait = 0; foreach (var g in guards) c.Work[g.Id] = c.Work.GetValueOrDefault(g.Id) + dt; }
        foreach (var m in foes) if (Dist(m.X, m.Z, x, z) < 4.5 + m.S.Radius && m.StunT <= 0) c.Hp -= (m.S.Id == "orc" ? 1.1 : .55) * dt;
        if (c.Hp <= 0) { EndCaravan(false); return; }
        if (foes.Length > 0 || guards.Length == 0) { c.Rolling = false; return; } c.Rolling = true; c.At += CartSpeed * dt;
        if (c.At >= Data.CaravanLen) { EndCaravan(true); return; }
        if (c.Leg < Ambush.Length && c.At / Data.CaravanLen >= Ambush[c.Leg])
        {
            c.Leg++; c.Lv = (int)Math.Clamp(Math.Round(guards.Average(g => (double)g.C.Level)), 1, Data.MaxLevel); (x, z, _) = Data.OnRoad(c.At); var n = Math.Min(14, 3 + c.Leg + guards.Length * 2);
            for (int i = 0; i < n; i++)
            {
                var a = i * Math.Tau / n; var orc = c.Leg == 3 && i % 5 == 0; var sp = orc ? "orc" : i % 3 == 0 ? "goblin" : "bandit"; double px = x + Math.Cos(a) * 19, pz = z + Math.Sin(a) * 19; for (int t = 0; t < 6 && Walls.Blocked(px, pz); t++) { px += (x - px) * .2; pz += (z - pz) * .2; }
                var m = Spawn(sp, px, pz, c.Lv, 0, Scale(c.Lv, sp) * (orc ? 1.4 : .85), Scale(c.Lv, sp) * .6, orc ? 1.3 : 1, camp: "emboscada"); m.March = 1; if (i % 4 == 1) GiveJob(m, "atirador");
            }
            foreach (var g in guards) g.Say("cart", "ambush", c.Leg);
        }
    }
    // o emboscador vai para a carroça; bater nele chama a atenção como em qualquer monstro
    private void Raidcart(Mob m, double sp, double dt) { if (cart is not { } c) { m.Hp = 0; return; } var (x, z, _) = Data.OnRoad(c.At); m.HomeX = m.X; m.HomeZ = m.Z; if (Dist(m.X, m.Z, x, z) > 3.6 + m.S.Radius) { m.State = 1; Step(m, x, z, sp * .75, dt); } else { m.Yaw = Math.Atan2(x - m.X, z - m.Z); m.State = m.AtkCd > .9 ? 3 : 2; if (m.AtkCd <= 0) m.AtkCd = 1.5; } }
    private void CartFell(Mob m) { if (cart is not { } c || m.Camp.Id != "emboscada") return; foreach (var (pid, thr) in m.Threat) c.Work[pid] = c.Work.GetValueOrDefault(pid) + 25 * Math.Min(1, thr / m.MaxHp); }
    private void EndCaravan(bool won)
    {
        var c = cart!; cart = null; Purge(m => m.Camp.Id == "emboscada"); foreach (var o in Players.Values) o.Say("cart", won ? "win" : "lose"); if (!won || c.Work.Count == 0) return; var top = c.Work.Values.Max(); var rank = c.Work.OrderByDescending(w => w.Value).Select(w => w.Key).ToList();
        foreach (var (id, w) in c.Work) if (Players.TryGetValue(id, out var p) && w >= 12)
        {
            var k = .5 + .5 * w / top + c.Hp / 400; var g = (int)Math.Round((220 + p.C.Level * 42) * k); p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .22 * k)); foreach (var mat in new[] { "ferro", "madeira" }) AddMat(p.C, mat, (int)Math.Ceiling(5 * k)); AddMat(p.C, "essencia", (int)Math.Ceiling(4 * k)); ClanScore(p, 4); Deed(p, "caravana");
            p.Say("cart", "prize", rank.IndexOf(id) + 1, rank.Count, Math.Ceiling(c.Hp)); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    public void CartForTest(double at) { if (cart is not null) cart.At = at; }
}
