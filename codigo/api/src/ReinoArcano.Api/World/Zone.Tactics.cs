namespace ReinoArcano.Api.World;

public class LeapRun { public double T, X0, Z0, X, Z, R; public required LeapDef D; }
public class MechRun { public required string Kind; public double T, Shield, Max, Told = 1; public List<MechCircle> Zones = []; }
public class MechCircle { public required MechZone D; public double X, Z; public bool On, Done; }
public class EnemyShot { public required Mob M; public double X, Z, T, Dmg, R = Tactics.ShotR; public int Inst; public bool All; public string How = "tiro"; }

// Táticas: quem só corre não escapa, o bando tem funções e cada chefe tem a sua mecânica.
public partial class Zone
{
    private readonly List<EnemyShot> shots = [];

    // ---------- velocidade dos heróis, medida aqui (o navegador só manda posição) ----------
    private static void Track(Player p, double dt)
    {
        double vx = (p.X - p.LX) / dt, vz = (p.Z - p.LZ) / dt; p.LX = p.X; p.LZ = p.Z; if (vx * vx + vz * vz > 60 * 60) { p.Vx = p.Vz = 0; return; } // teleporte não é corrida
        double ox = p.Vx, oz = p.Vz; p.Vx += (vx - p.Vx) * .3; p.Vz += (vz - p.Vz) * .3; // a curva que ele vem fazendo
        var fast = ox * ox + oz * oz > 9 && p.Vx * p.Vx + p.Vz * p.Vz > 9; p.Turn += ((fast ? Math.Atan2(ox * p.Vz - oz * p.Vx, ox * p.Vx + oz * p.Vz) / dt : 0) - p.Turn) * .12; if (p.Dead) p.Vx = p.Vz = 0;
    }
    private static void GiveJob(Mob m, string? job) { if (job is null) return; var j = Tactics.Jobs[job]; m.Job = job; m.MaxHp = Math.Round(m.MaxHp * j.Hp); m.Hp = m.MaxHp; m.Dmg *= j.Dmg; }
    private static void ResetTactics(Mob m) { ResetPoise(m); m.HornHp = m.ShellHp = 0; m.HornOff = m.ShellOff = false; m.ChainOf = null; m.Leap = null; m.CastT = m.ShotT = m.CastHit = m.GuardHit = 0; m.CastOn = null; m.Broken = false; m.Mech = null; m.MechCd = Tactics.MechFirst; m.JobT = 2; ResetKin(m); }

    // ---------- salto e investida ----------
    private bool TryLeap(Mob m, Player t, double dist)
    {
        if (m.LeapCd > 0 || Now < t.LeapAt || m.Job is "curandeiro" or "atirador" or "conjurador" || !Tactics.Leaps.TryGetValue(m.S.Id, out var d)) return false;
        var run = Math.Sqrt(t.Vx * t.Vx + t.Vz * t.Vz); if (dist < d.Min || dist > d.Max * (run > 3 ? 1.15 : 1)) return false;
        var (x, z) = Tactics.Lead(m.X, m.Z, t.X, t.Z, t.Vx, t.Vz, (d.Wind + d.Air) * (m.Boss ? 1.1 : 1) + .08, d.Max * 1.25, t.Turn);
        if (m.Inst != 0) { x = Math.Clamp(x, Data.CryptX - 41, Data.CryptX + 13); z = Math.Clamp(z, Data.CryptZ - 10, Data.CryptZ + 110); if (runs.TryGetValue(m.Inst, out var r)) z = Math.Min(z, r.GateZ - 1); }
        else if (!Walls.Clear(m.X, m.Z, x, z)) { (x, z) = (t.X, t.Z); if (!Walls.Clear(m.X, m.Z, x, z)) return false; }
        if (m.Inst == 0 && x * x + z * z < Data.SafeR * Data.SafeR) return false; // ninguém salta para dentro da cidade
        var big = m.Boss ? 1.35 : 1; m.Leap = new LeapRun { D = m.Boss ? d with { Wind = d.Wind * 1.25, Mul = 1 } : d, X0 = m.X, Z0 = m.Z, X = x, Z = z, R = d.R * big }; m.LeapCd = d.Cd * big * (.85 + rng.NextDouble() * .35); t.LeapAt = Now + Tactics.LeapGap;
        m.State = 3; m.WindT = 0; m.Yaw = Math.Atan2(x - m.X, z - m.Z); var up = d.Kind == "salto" ? 1 : 0;
        Near(m.X, m.Z, m.Inst, o => o.Say("leap", m.Id, Math.Round(x, 1), Math.Round(z, 1), Math.Round(m.Leap!.R, 1), Math.Round(m.Leap.D.Wind, 2), d.Air, up)); return true;
    }
    private void StepLeap(Mob m, LeapRun l, double dt)
    {
        l.T += dt; if (l.T < l.D.Wind) return; var u = Math.Min(1, (l.T - l.D.Wind) / l.D.Air); m.X = l.X0 + (l.X - l.X0) * u; m.Z = l.Z0 + (l.Z - l.Z0) * u; if (u < 1) return;
        m.Leap = null; m.State = 2; m.AtkCd = Math.Max(m.AtkCd, .45); foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && Dist(p.X, p.Z, m.X, m.Z) < l.R + .4) Hurt(p, m, m.Dmg * l.D.Mul, l.D.Kind);
    }

    // ---------- curandeiro e atirador ----------
    private bool Support(Mob m, Player t, double dist, double sp, double dt)
    {
        if (m.Job is not ("curandeiro" or "atirador" or "conjurador")) return false; m.JobT -= dt;
        if (m.CastT > 0) // cantando a cura
        {
            m.State = 3; if ((m.CastT -= dt) > 0) return true; m.JobT = Tactics.HealCd; m.State = 2; if (m.CastOn is not { Alive: true } h) return true;
            var n = Math.Min(h.MaxHp - h.Hp, h.MaxHp * Tactics.HealPct); h.Hp += n; Near(h.X, h.Z, m.Inst, o => o.Say("mheal", m.Id, h.Id, Math.Round(n))); return true;
        }
        if (m.ShotT > 0) // mirando
        {
            m.State = 3; m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); if ((m.ShotT -= dt) > 0) return true; m.State = 2; m.AtkCd = m.Job == "curandeiro" ? 3.4 : Tactics.ShotCd; if (shots.Count > 160) return true;
            var fly = dist / Tactics.ShotSpeed; var (x, z) = Tactics.Lead(m.X, m.Z, t.X, t.Z, t.Vx, t.Vz, fly * .9, 1e9, t.Turn); fly = Dist(m.X, m.Z, x, z) / Tactics.ShotSpeed; shots.Add(new EnemyShot { M = m, X = x, Z = z, T = fly, Dmg = m.Dmg, Inst = m.Inst });
            Near(m.X, m.Z, m.Inst, o => o.Say("shot", m.Id, Math.Round(x, 1), Math.Round(z, 1), Math.Round(fly, 2), m.Job == "atirador" ? 0 : m.Job == "conjurador" ? 2 : 1)); return true;
        }
        if (m.Job == "curandeiro" && m.JobT <= 0)
        {
            Mob? best = null; var k = .92; foreach (var o in Mobs) if (o.Alive && !o.Boss && o.Body is null && o.Inst == m.Inst && o.State != 4 && o.Hp / o.MaxHp < k && Dist(o.X, o.Z, m.X, m.Z) < Tactics.HealR) { k = o.Hp / o.MaxHp; best = o; }
            if (best is not null) { m.CastOn = best; m.CastT = Tactics.HealCast; m.CastHit = 0; m.State = 3; Near(m.X, m.Z, m.Inst, o => o.Say("mcast", m.Id, Tactics.HealCast)); return true; } m.JobT = .6;
        }
        m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); m.State = 2; var clear = m.Inst != 0 || Walls.Clear(m.X, m.Z, t.X, t.Z);
        if (clear && dist < Tactics.ShotFar + 4 && m.AtkCd <= 0) { m.ShotT = Tactics.ShotWind; m.State = 3; return true; }
        if (!clear || dist > Tactics.ShotFar) { Step(m, t.X, t.Z, sp, dt); return true; }
        if (dist < Tactics.ShotNear) { var k2 = 6 / Math.Max(dist, .1); double bx = m.X + (m.X - t.X) * k2, bz = m.Z + (m.Z - t.Z) * k2; if ((m.Inst != 0 || Walls.Clear(m.X, m.Z, bx, bz)) && bx * bx + bz * bz > Data.SafeR * Data.SafeR && Dist(bx, bz, m.HomeX, m.HomeZ) < m.S.LeashR - 4) { double fx = m.X, fz = m.Z; Step(m, bx, bz, sp * .9, dt); Fled(m, t, Dist(fx, fz, m.X, m.Z)); } m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); }
        return true;
    }
    private void TickShots(double dt)
    {
        for (int i = shots.Count - 1; i >= 0; i--)
        {
            var s = shots[i]; if ((s.T -= dt) > 0) continue; shots.RemoveAt(i);
            foreach (var p in Players.Values.ToArray()) if (p.Inst == s.Inst && Dist(p.X, p.Z, s.X, s.Z) < s.R) { Hurt(p, s.M, s.Dmg, s.How); if (!s.All) break; }
        }
    }
    // o escudo apara de frente; pelas costas dói mais. O que ele aparou vai rachando o escudo
    private double Guard(Player p, Mob m, Skill s, double dmg, out int mark)
    {
        mark = 0; if (m.Job != "escudeiro" || m.Broken || m.StunT > 0 || GuardOpen(m)) return dmg; var heavy = m.Kin is not null && !KinOff && Big(s) ? 2 : 1; // com assinatura, o golpe forte racha o escudo em dobro
        if (Math.Abs(Math.IEEERemainder(Math.Atan2(p.X - m.X, p.Z - m.Z) - m.Yaw, Math.Tau)) >= Tactics.GuardFront) { mark = 7; if (m.Kin is not null && !KinOff) OpenGap(p, m); return dmg * Tactics.GuardBack; }
        if (Data.Piercers.Contains(s.Id)) { m.GuardHit += dmg; if (m.GuardHit >= m.MaxHp * Tactics.GuardBreak) { m.Broken = true; m.StunT = Math.Max(m.StunT, Tactics.GuardStun); Near(m.X, m.Z, m.Inst, o => o.Say("break", m.Id)); } return dmg; } // ponta de flecha e lança passam pelo escudo e ainda o racham
        var k = s.Targets >= 9 || Data.FromAbove.Contains(s.Id) ? Tactics.GuardArea : Tactics.GuardBlock; mark = 6; m.GuardHit += dmg * (1 - k) * heavy; if (m.GuardHit < m.MaxHp * Tactics.GuardBreak) return dmg * k;
        m.Broken = true; m.StunT = Math.Max(m.StunT, Tactics.GuardStun); Near(m.X, m.Z, m.Inst, o => o.Say("break", m.Id)); return dmg * k;
    }

    // ---------- mecânica própria de cada chefe ----------
    private void DropMech(Mob m) { if (m.Mech is null) return; m.Mech = null; Near(m.X, m.Z, m.Inst, o => o.Say("mech", m.Id, "off")); }
    private bool Mechanic(Mob m, double dist, double dt)
    {
        if (!m.Boss || !Tactics.BossMechs.TryGetValue(m.Camp.Id, out var kind)) { if (m.Camp.Id != "semana" || !m.Boss) return false; kind = Data.WeekBosses[Math.Abs(WeekOf(Day)) % Data.WeekBosses.Length].Mech; }
        if (m.Mech is not { } r)
        {
            if (m.WindT > 0 || (m.MechCd -= dt) > 0 || dist > Tactics.MechReach) return false; kind = MechOf(m, kind); r = m.Mech = new MechRun { Kind = kind }; m.State = 3; m.WindT = 0; m.Slam = null;
            if (kind == "escudo") r.Shield = r.Max = Math.Round(m.MaxHp * Tactics.ShieldPct); else r.Zones = Tactics.Mechs[kind].Zones.Select(z => new MechCircle { D = z }).ToList();
            Near(m.X, m.Z, m.Inst, o => o.Say("mech", m.Id, kind)); return true;
        }
        r.T += dt; m.State = 3; m.SpecialT = Math.Max(m.SpecialT, 2.5);
        if (kind == "escudo")
        {
            if (r.T < Tactics.ShieldDur) return true; End(); Near(m.X, m.Z, m.Inst, o => o.Say("mech", m.Id, "grito"));
            foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && Dist(p.X, p.Z, m.X, m.Z) < Tactics.ShieldR) Hurt(p, m, m.Dmg * Tactics.ShieldMul, "grito"); return true;
        }
        foreach (var z in r.Zones)
        {
            if (z.Done || r.T < z.D.At) continue;
            if (!z.On) { z.On = true; z.X = m.X; z.Z = m.Z; Near(m.X, m.Z, m.Inst, o => o.Say("ring", Math.Round(z.X, 1), Math.Round(z.Z, 1), z.D.R0, z.D.R1, z.D.Fuse, r.Kind == "abrigo" ? 1 : 0)); }
            if (r.T < z.D.At + z.D.Fuse) continue; z.Done = true;
            foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && Dist(p.X, p.Z, z.X, z.Z) is var d && d >= z.D.R0 && d <= z.D.R1) Hurt(p, m, m.Dmg * z.D.Mul, r.Kind);
        }
        if (r.T >= Tactics.Mechs[r.Kind].Dur + .05) End(); return true;
        void End() { m.Mech = null; m.MechCd = m.Phase >= 3 ? Tactics.MechFury : Tactics.MechEvery; m.State = 2; m.AtkCd = Math.Max(m.AtkCd, .8); }
    }
    // o golpe bate no escudo antes da vida; true = parou nele
    private bool Absorb(Player p, Mob m, double raw)
    {
        if (m.Mech is not { Shield: > 0 } r) return false; r.Shield -= Math.Max(1, Math.Round(raw)); m.Threat[p.Id] = m.Threat.GetValueOrDefault(p.Id) + raw; p.FoughtT = Now;
        if (r.Shield > 0) { var f = r.Shield / r.Max; if (r.Told - f >= .05) { r.Told = f; Near(m.X, m.Z, m.Inst, o => o.Say("mech", m.Id, "rachou", Math.Round(f, 2))); } return true; }
        m.Mech = null; m.MechCd = m.Phase >= 3 ? Tactics.MechFury : Tactics.MechEvery; m.StunT = Tactics.ShieldOpen; m.Fx["expose"] = (Now + Tactics.ShieldOpen, p.Id, p.C.Cls, 0, Now + 99);
        Near(m.X, m.Z, m.Inst, o => o.Say("mech", m.Id, "quebrou")); return true;
    }
}
