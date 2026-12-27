namespace ReinoArcano.Api.World;

public class Spurt { public double X, Z, At; }
// A Carcaça (nível 70): dentro de uma serpe do tamanho de uma rua. O ácido ainda sobe, e só as vértebras caídas ficam secas.
// No fundo, o Coração: ele abre logo depois de cada batida. Bater fora do tempo quase não adianta, e quanto menos vida, mais depressa ele bate.
public partial class Zone
{
    private static (double X, double Z) Belly => (Data.CryptX - 14, Data.CryptZ);
    private void Carcass(Run r) { r.Kind = "carcaca"; r.Boss = "O Coração de Ysgarth"; r.Total = 3; var (cx, cz) = Belly; r.GateZ = cz + 46; r.Tide = Data.TideEvery; Gorge(r, cx, cz + 27, "marrow_worm", "marrow_worm", "marrow_worm:atirador", "marrow_worm", "marrow_worm:curandeiro"); }
    private void CarcassStep(Run r, Mob m)
    {
        if (r.Done) return; if (m == r.Core) { r.Stage = 3; r.Spurts.Clear(); Purge(q => q.Inst == r.Inst && q.Camp.Id == "coagulo"); Tell(r, "carcass", "stop", Math.Round(m.X, 1), Math.Round(m.Z, 1)); Reward(r); return; }
        if (r.Core is not null || Mobs.Any(q => q.Inst == r.Inst && q.Alive)) return; var (cx, cz) = Belly; r.Stage++; Tell(r, "furnace", "open");
        if (r.Stage == 1) { r.GateZ = cz + 78; Gorge(r, cx, cz + 56, "rib_warden:escudeiro", "marrow_worm", "marrow_worm:curandeiro", "marrow_worm:atirador", "rib_warden"); var g = Spawn("rib_warden", cx, cz + 66, r.Lv + 1, r.Inst, Scale(r.Lv, "rib_warden") * 14 * r.HpK, Scale(r.Lv, "rib_warden") * 2, 1.5, null, "guarda"); g.Title = "O Guarda-Costelas"; }
        else { r.GateZ = 1e9; r.Core = Spawn("serpe_heart", cx, cz + 101, r.Lv + 1, r.Inst, Scale(r.Lv, "serpe_heart") * 70 * r.HpK, Scale(r.Lv, "serpe_heart") * 1.6, 1, r.Boss, "coracao"); r.BeatT = 4; r.Turn = 0; Tell(r, "carcass", "wake"); }
    }
    private void Gorge(Run r, double x, double z, params string[] who) { for (int i = 0; i < who.Length; i++) { var a = i * Math.Tau / who.Length; var s = who[i].Split(':'); GiveJob(Spawn(s[0], x + Math.Cos(a) * 5, z + Math.Sin(a) * 5, r.Lv, r.Inst, Scale(r.Lv, s[0]) * 4.6 * r.HpK, Scale(r.Lv, s[0]) * 1.75, camp: r.Kind), s.Length > 1 ? s[1] : null); } }
    private static double BeatGap(Mob heart) => Data.BeatFast + (Data.BeatSlow - Data.BeatFast) * Math.Clamp(heart.Hp / heart.MaxHp, 0, 1);
    private double HeartMul(Mob m) => m.S.Id == "serpe_heart" && runs.TryGetValue(m.Inst, out var r) && m == r.Core ? r.OpenT > 0 ? Data.BeatHit : Data.BeatShut : 1;
    // três coágulos saem das artérias e andam até o coração. O que chegar vira remendo
    private void Clots(Mob heart) { if (!runs.TryGetValue(heart.Inst, out var r)) return; var (cx, cz) = Belly; var n = 2 + Math.Min(4, r.Size); for (int i = 0; i < n; i++) { var s = i % 2 == 0 ? -1 : 1; Spawn("clot", cx + s * 22, cz + 64 + i / 2 * 9, r.Lv, r.Inst, Scale(r.Lv, "clot") * 4 * (1 + .35 * (r.Size - 1)), 0, 1, null, "coagulo"); } if (heart.Phase > 2) Gorge(r, cx, cz + 72, "marrow_worm", "marrow_worm", "marrow_worm"); Tell(r, "carcass", "clots"); }
    private void TickCarcass(Run r, double dt)
    {
        var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray(); var (cx, cz) = Belly; var any = r.Core ?? Mobs.FirstOrDefault(m => m.Inst == r.Inst && m.Alive); if (any is null) return;
        if (r.Stage > 0) // a maré começa depois da garganta
        {
            r.Tide -= dt; if (!r.Lit && r.Tide <= Data.TideWarn) { r.Lit = true; Tell(r, "carcass", "tide", Data.TideWarn, Data.TideHold); }
            if (r.Tide <= 0)
            {
                var k = (int)(-r.Tide / (Data.TideHold / 3)); if (k >= r.Bites) { r.Bites++; foreach (var p in team) if (p.InvulnT <= 0 && !Data.Bones.Any(b => Dist(p.X, p.Z, cx + b.X, cz + b.Z) < Data.BoneR)) Wound(p, p.C.MaxHp * Data.TideBite, any, "ácido"); }
                if (r.Tide <= -Data.TideHold) { r.Tide = Data.TideEvery; r.Lit = false; r.Bites = 0; }
            }
        }
        if (r.Core is not { Alive: true } h) return; r.OpenT = Math.Max(0, r.OpenT - dt);
        foreach (var s in r.Spurts.ToArray()) { if (Now < s.At) continue; r.Spurts.Remove(s); foreach (var p in team) if (p.InvulnT <= 0 && !p.Dead && Dist(p.X, p.Z, s.X, s.Z) < Data.SpurtR) Wound(p, h.Dmg * 1.5 * p.C.TakenMul, h, "jato de sangue"); }
        foreach (var c in Mobs.Where(m => m.Inst == r.Inst && m.Alive && m.Camp.Id == "coagulo").ToArray())
        {
            double dx = h.X - c.X, dz = h.Z - c.Z, d = Math.Sqrt(dx * dx + dz * dz); if (d < 4.6) { h.Hp = Math.Min(h.MaxHp, h.Hp + h.MaxHp * Data.ClotHeal); Tell(r, "carcass", "mend", Math.Round(c.X, 1), Math.Round(c.Z, 1)); Purge(m => m == c); continue; }
            if (c.StunT > 0) continue; var v = Data.ClotWalk * (c.SlowT > 0 ? .4 : 1) * dt / d; c.X += dx * v; c.Z += dz * v; c.HomeX = c.X; c.HomeZ = c.Z; c.Yaw = Math.Atan2(dx, dz);
        }
        if ((r.BeatT -= dt) > 0) return;
        r.BeatT = BeatGap(h); r.OpenT = Data.BeatOpen; r.Turn++; Tell(r, "carcass", "beat", Math.Round(r.BeatT, 2), Data.BeatOpen);
        if (r.Turn % 2 == 0 || h.Phase > 1) foreach (var p in team) { r.Spurts.Add(new Spurt { X = p.X, Z = p.Z, At = Now + Data.SpurtFuse }); Tell(r, "carcass", "spurt", Math.Round(p.X, 1), Math.Round(p.Z, 1)); }
    }

    // ---------- Renascer: do 100 de volta ao 1, com um pouco a mais para sempre ----------
    private void Rebirth(Player p)
    {
        var c = p.C; if (p.Dead || c.Level < Data.MaxLevel) return; if (!p.Safe || p.Inst != 0) { p.Say("msg", "Só se renasce na praça de Valdória."); return; } if (p.Trade is not null) return;
        if (c.Bag.Count + c.Eq.Count > Data.BagSize) { p.Say("msg", $"Abra {c.Bag.Count + c.Eq.Count - Data.BagSize} espaço(s) na mochila: o equipamento sai do corpo."); return; }
        c.Bag.AddRange(c.Eq.Values); c.Eq.Clear(); c.Level = 1; c.Xp = 0; c.Tal.Clear(); c.Spec = ""; c.Pet = ""; c.BountyMob = ""; c.BountyN = 0; c.FacMob = ""; c.FacN = 0; c.Reborn++; DropValeQ(p); foreach (var q in queue.Where(q => q.Contains(p)).ToArray()) Dequeue(q); Mount(p, false); p.Buffs.Clear(); p.Hp = c.MaxHp; p.Mp = 100; p.InvulnT = 4;
        if (!GiveItem(p, "arma_ferro")) { c.Eq["Weapon"] = new BagItem { Uid = Guid.NewGuid().ToString("N")[..12], Id = "arma_ferro" }; Remember(c); }
        AddMat(c, "essencia", 30); p.Ver++; Near(p.X, p.Z, 0, o => o.Say("reborn", p.Id, c.Reborn)); foreach (var o in Players.Values) o.Say("sys", $"{p.Name} renasceu pela {c.Reborn}ª vez!"); RankUp(p); SendMe(p); Checkpoint?.Invoke(p);
    }
}
