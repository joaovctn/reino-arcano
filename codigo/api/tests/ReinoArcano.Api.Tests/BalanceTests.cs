using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// Robôs lutando na arena, classe contra classe, em três fases: sem caminhos, com caminhos e com formas mestres (níveis 5, 10 e 20).
// Não substitui gente jogando, mas acusa quando uma classe dispara. O estudo inteiro está em docs/BALANCO-X1.md.
public class BalanceTests
{
    public static readonly int[] Levels = [5, 10, 20];
    // DuelK (WorldData.Duel.cs) foi escolhido com esta conta. Mexeu numa técnica? Se este teste cair, rode "bal" e ajuste lá.
    [Theory, InlineData(5), InlineData(10), InlineData(20)]
    public void Nenhuma_classe_domina_a_arena(int lv)
    {
        var r = Report(lv, 160); foreach (var (c, v) in r.Mean) Assert.True(v is > .40 and < .60, $"nível {lv}: {c} {v:P0}");
        foreach (var (k, v) in r.Pair) Assert.True(v is > .30 and < .70, $"nível {lv}: {k} {v:P0}");
    }
    // o robô: técnicas em ordem de prioridade, distância que a classe procura, distância mínima que aceita
    static readonly Dictionary<string, (string[] S, double D, double Near)> Kit = new() {
        ["warrior"] = (["heroic_charge", "shield_wall", "war_war_cry", "seismic_slam", "war_flame_blade", "whirlwind", "heavy_cleave", "basic_sword"], 3, 0),
        ["archer"] = (["eagle_eye", "evasive_leap", "arc_poison_arrow", "arrow_rain", "piercing_arrow", "arc_wind_step", "rapid_shot", "basic_arrow"], 16, 11),
        ["dark_mage"] = (["dk_abyss_chains", "shadow_nova", "soul_drain", "abyss_pit", "raise_dead", "dk_necro_pact", "shadow_lance", "basic_shadow"], 12, 8),
        ["mage"] = (["heal", "shield", "horizon", "roots", "meteor", "rockfall", "pillar", "quake", "wave", "tornado", "spikes", "slash", "ice", "storm"], 15, 10) };
    public static double Aim; // pontaria a mais ou a menos dos dois lados: iniciante e veterano
    static readonly HashSet<string> Trail = ["abyss_pit", "raise_dead", "dk_necro_pact", "tornado", "arrow_rain", "quake", "roots", "rockfall"]; // ficam no chão ou andam sozinhas: dá para sair de cima
    public record Result(List<string> Lines, Dictionary<string, double> Mean, Dictionary<string, double> Pair, Dictionary<string, double> By, double Secs);
    public static Result Report(int lv, int n)
    {
        var log = new List<string>(); var cs = Kit.Keys.ToArray(); var tot = cs.ToDictionary(c => c, _ => 0.0); var pair = new Dictionary<string, double>(); var by = new Dictionary<string, double>(); double secs = 0; int games = 0;
        foreach (var a in cs) foreach (var b in cs) { if (string.CompareOrdinal(a, b) >= 0) continue; double w = 0; for (int i = 0; i < n; i++) { var (r, t) = One(a, b, lv, i + 1, by); w += r; secs += t; games++; } w /= n; tot[a] += w / 3; tot[b] += (1 - w) / 3; pair[a + "x" + b] = w; log.Add($"{a,-10} x {b,-10} {w * 100:F0}%"); }
        foreach (var c in cs) { var sum = by.Where(k => Data.Skills.TryGetValue(k.Key, out var s) && s.Cls == c).Sum(k => k.Value); log.Add($"MEDIA {c,-10} {tot[c] * 100:F0}%  vida/rodada {sum / games * 2:F2} · " + string.Join(" ", by.Where(k => Data.Skills.TryGetValue(k.Key, out var s) && s.Cls == c).OrderByDescending(k => k.Value).Select(k => $"{k.Key} {k.Value / sum * 100:F0}%"))); }
        log.Add($"rodada media {secs / games:F0} s"); return new(log, tot, pair, by, secs / games);
    }
    static Character Hero(string c, int lv, Random r)
    {
        var h = new Character { Cls = c, Level = lv, Stance = new[] { "sword_1h", "dual_sword", "sword_shield" }[r.Next(3)] };
        if (lv >= 10) foreach (var s in Kit[c].S) { h.Uses[s] = lv >= 20 ? 900 : 150; if (Data.Paths.ContainsKey(s)) h.Path[s] = r.Next(2) == 0 ? "a" : "b"; }
        return h;
    }
    static (double, double) One(string ca, string cb, int lv, int seed, Dictionary<string, double> by)
    {
        var z = new Zone(seed); z.Mobs.Clear(); var r = new Random(seed * 7 + lv); var ps = new[] { ca, cb }.Select((c, i) => { var p = new Player(i + 1, i + 1, "P" + i, Hero(c, lv, r)); z.Join(p); return p; }).ToArray();
        z.Handle(ps[0], new ActCmd("arena", ["ask", "2"])); z.Handle(ps[1], new ActCmd("arena", ["accept", "1"])); for (int i = 0; i < 42; i++) z.Tick(.1); double t = 0; var pend = new List<(double At, Player P, int Id, string S)>(); double cx = Data.CryptX - 14, cz = Data.CryptZ + 50; var blink = new double[2]; var side = new[] { r.Next(2) * 2 - 1, r.Next(2) * 2 - 1 };
        while (!ps[0].Dead && !ps[1].Dead && t < 118)
        {
            foreach (var i in r.Next(2) == 0 ? new[] { 0, 1 } : [1, 0])
            {
                var p = ps[i]; var o = ps[1 - i]; var k = Kit[p.C.Cls]; var body = z.Mobs.First(m => m.Body == o); var d = Zone.Dist(p.X, p.Z, o.X, o.Z);
                void Go(double x, double zz) { if (Zone.Dist(x, zz, cx, cz) > 20) { var a = Math.Atan2(p.Z - cz, p.X - cx) + .05 * side[i]; (x, zz) = (cx + Math.Cos(a) * 20, cz + Math.Sin(a) * 20); } z.Handle(p, new MoveCmd(x, zz, 0)); }
                if (p.StunT <= 0) // anda a 10 m/s (6 com lentidão) e circula o rival
                {
                    var want = d > k.D ? 1 : d < k.Near ? -1 : 0; var v = p.SlowT > 0 ? .6 : 1.0; double ux = (o.X - p.X) / Math.Max(d, .1), uz = (o.Z - p.Z) / Math.Max(d, .1), w = Math.Min(v, want > 0 ? d - k.D : 9); if (r.NextDouble() < .02) side[i] = -side[i];
                    if (want != 0) Go(p.X + ux * w * want, p.Z + uz * w * want); else if (k.Near > 0) Go(p.X - uz * v * .7 * side[i], p.Z + ux * v * .7 * side[i]);
                    if (p.C.Cls == "mage" && d < 6 && t > blink[i] && r.NextDouble() < .25) { blink[i] = t + 6; var a = Math.Atan2(cz - p.Z, cx - p.X); Go(p.X + Math.Cos(a) * 14, p.Z + Math.Sin(a) * 14); } // Teleporte
                }
                if (r.NextDouble() < .012) z.Handle(p, new ActCmd("dodge", []));
                d = Zone.Dist(p.X, p.Z, o.X, o.Z); var save = false; if (r.NextDouble() < .45) foreach (var s in k.S)
                {
                    var sk = Data.Skills[s]; if (save && sk.Cost > 5) continue; if (sk.Cost > 15 && z.Now >= p.Ready.GetValueOrDefault(s) && p.Mp < sk.Cost && d <= sk.Range && r.NextDouble() < .6) save = true; // guarda energia para a técnica grande
                    if (z.Now < p.Ready.GetValueOrDefault(s) || p.Mp < sk.Cost || sk.Mult > 0 && d > sk.Range || p.StunT > 0) continue;
                    if (s == "dk_necro_pact" && p.Hp > p.C.MaxHp * .6 || s == "heal" && p.Hp > p.C.MaxHp * .65 || s == "shield" && (d > 18 || p.Hp > p.C.MaxHp * .85) || s == "shield_wall" && d > 9 || s == "evasive_leap" && d > 10 || s == "ice" && (d > 18 || o.SlowT > 0) || s == "arc_wind_step" && d < 8 || Data.OpenLv.GetValueOrDefault(s, 1) > p.C.Level) continue; z.Handle(p, new CastCmd(s, 0)); var win = p.Windows.LastOrDefault()?.S; var ticks = win is not null && win.Id == s ? win.Ticks : sk.Ticks;
                    if (s == "heroic_charge") { var far = Math.Max(0, d - 2.5) / Math.Max(d, .1); Go(p.X + (o.X - p.X) * far, p.Z + (o.Z - p.Z) * far); } if (s == "evasive_leap") Go(p.X - (o.X - p.X) / Math.Max(d, .1) * 9, p.Z - (o.Z - p.Z) / Math.Max(d, .1) * 9);
                    if (sk.Mult > 0) // quanto acerta: perto acerta mais, alvo preso ou lento acerta mais, técnica de chão perde quem anda
                    {
                        var hit = Aim + (k.D < 5 ? .78 : .74 - .009 * d); if (o.StunT > 0) hit += .2; else if (o.SlowT > 0) hit += .1; if (Trail.Contains(s)) hit *= .6;
                        if (r.NextDouble() < .16 && sk.Mult >= 1.8) z.Handle(o, new ActCmd("dodge", [])); // rola de golpe grande quando dá tempo
                        for (int q = 0; q < Math.Min(ticks, 20); q++) if (r.NextDouble() < hit) pend.Add((t + .15 + d * .012 + q * (ticks >= 20 ? 1.3 : .35), p, body.Id, s));
                    }
                    break;
                }
            }
            foreach (var h in pend.Where(h => h.At <= t).ToArray()) { pend.Remove(h); if (h.P.StunT <= 0 || Trail.Contains(h.S)) z.Handle(h.P, new HitCmd([h.Id])); }
            z.Tick(.1); t += .1; foreach (var p in ps) { foreach (var f in p.Ev.Where(e => (string)e[0] == "hurt")) { } p.Ev.Clear(); }
        }
        foreach (var (p, o) in new[] { (ps[0], ps[1]), (ps[1], ps[0]) }) if (p.Fight is { } f) foreach (var (s, v) in f.Dealt) by[s] = by.GetValueOrDefault(s) + v / o.C.MaxHp;
        double la = ps[0].Hp / ps[0].C.MaxHp, lb = ps[1].Hp / ps[1].C.MaxHp; return (la > lb ? 1 : la < lb ? 0 : .5, t);
    }
}
