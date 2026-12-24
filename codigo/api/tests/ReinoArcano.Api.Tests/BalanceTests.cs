using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// Robôs lutando na arena, classe contra classe. Não substitui gente jogando, mas acusa quando uma classe dispara.
public class BalanceTests
{
    // ArenaK (WorldData.cs) foi escolhido com esta conta. Mexeu numa técnica? Se este teste cair, ajuste ArenaK.
    [Fact]
    public void Nenhuma_classe_domina_a_arena() { foreach (var (c, v) in Report(60).Mean) Assert.True(v is > .38 and < .62, $"{c} {v:P0}"); }

  // cada robô usa tudo o que está pronto, mantém a distância da classe, erra parte dos golpes e às vezes rola
  static readonly Dictionary<string,(string[] S, double D, double Hit)> Kit = new() {
    ["warrior"] = (["heroic_charge","shield_wall","seismic_slam","whirlwind","war_war_cry","heavy_cleave","basic_sword"], 3, .65),
    ["archer"] = (["eagle_eye","arrow_rain","piercing_arrow","evasive_leap","rapid_shot","basic_arrow"], 15, .6),
    ["dark_mage"] = (["shadow_nova","dk_abyss_chains","soul_drain","abyss_pit","dk_necro_pact","shadow_lance","basic_shadow"], 11, .6),
    ["mage"] = (["roots","slash","wave","meteor","quake","storm"], 14, .6) };
  public static (List<string> Lines, Dictionary<string, double> Mean) Report(int n) {
    var log = new List<string>();
    var cs = Kit.Keys.ToArray(); var tot = cs.ToDictionary(c => c, _ => 0.0); double secs = 0; int games = 0;
    foreach (var a in cs) foreach (var b in cs) { if (string.CompareOrdinal(a, b) >= 0) continue; double w = 0; for (int i = 0; i < n; i++) { var (r, t) = One(a, b, i + 1); w += r; secs += t; games++; } w /= n; tot[a] += w / 3; tot[b] += (1 - w) / 3; log.Add($"{a,-10} x {b,-10} {w * 100:F0}%"); }
    foreach (var c in cs) log.Add($"MEDIA {c,-10} {tot[c] * 100:F0}%"); log.Add($"rodada media {secs / games:F0} s"); return (log, tot);
  }
  static (double, double) One(string ca, string cb, int seed) {
    var z = new Zone(seed); var r = new Random(seed * 7 + 1); var ps = new[] { ca, cb }.Select((c, i) => { var p = new Player(i + 1, i + 1, "P" + i, new Character { Cls = c, Level = 10, Stance = "sword_1h" }); z.Join(p); return p; }).ToArray();
    z.Handle(ps[0], new ActCmd("arena", ["ask", "2"])); z.Handle(ps[1], new ActCmd("arena", ["accept", "1"])); for (int i = 0; i < 42; i++) z.Tick(.1); double t = 0; var pend = new List<(double At, Player P, int Id)>(); double cx = Data.CryptX - 14, cz = Data.CryptZ + 50;
    while (!ps[0].Dead && !ps[1].Dead && t < 118) {
      foreach (var p in ps.OrderBy(_ => r.Next())) { var o = p == ps[0] ? ps[1] : ps[0]; var k = Kit[p.C.Cls]; var body = z.Mobs.First(m => m.Body == o); var d = Zone.Dist(p.X, p.Z, o.X, o.Z);
        var want = d > k.D + 1 ? 1 : d < k.D - 3 ? -1 : 0; var step = 1.0; if (p.StunT <= 0) { double nx = p.X + (o.X - p.X) / Math.Max(d, .1) * step * want, nz = p.Z + (o.Z - p.Z) / Math.Max(d, .1) * step * want; if (want < 0 && Zone.Dist(nx, nz, cx, cz) > 19) { var a2 = Math.Atan2(p.Z - cz, p.X - cx) + .05; nx = cx + Math.Cos(a2) * 19; nz = cz + Math.Sin(a2) * 19; } z.Handle(p, new MoveCmd(nx, nz, 0)); }
        if (r.NextDouble() < .012) z.Handle(p, new ActCmd("dodge", []));
        if (r.NextDouble() < .45) foreach (var s in k.S) { var sk = Data.Skills[s]; if (z.Now < p.Ready.GetValueOrDefault(s) || p.Mp < sk.Cost || sk.Mult > 0 && d > sk.Range) continue; if (s == "dk_necro_pact" && p.Hp > p.C.MaxHp * .6) continue; z.Handle(p, new CastCmd(s, 0)); if (sk.Mult > 0) for (int q = 0; q < Math.Min(sk.Ticks, 9); q++) if (r.NextDouble() < k.Hit) pend.Add((t + .15 + q * .35, p, body.Id)); break; } }
      foreach (var h in pend.Where(h => h.At <= t).ToArray()) { pend.Remove(h); z.Handle(h.P, new HitCmd([h.Id])); }
      z.Tick(.1); t += .1; foreach (var p in ps) p.Ev.Clear(); }
    double la = ps[0].Hp / ps[0].C.MaxHp, lb = ps[1].Hp / ps[1].C.MaxHp; return (la > lb ? 1 : la < lb ? 0 : .5, t);
  }
}