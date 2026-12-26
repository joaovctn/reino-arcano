namespace ReinoArcano.Api.World;

// Azhurel, o que Engoliu o Céu: a cada fase ele inspira. Quem está perto é arrastado para a boca e dois serafins vêm cantar para ele.
public partial class Zone
{
    public const double GulpR = 32, GulpPull = 14;
    private void SkyKing(Mob m)
    {
        var who = m.Threat.Keys.FirstOrDefault(Players.ContainsKey); Near(m.X, m.Z, m.Inst, o => o.Say("gulp", Math.Round(m.X, 1), Math.Round(m.Z, 1)));
        foreach (var p in Players.Values.ToArray())
        {
            if (p.Dead || p.Inst != m.Inst) continue; var d = Dist(p.X, p.Z, m.X, m.Z); if (d > GulpR || d < 5) continue;
            var k = Math.Min(GulpPull, d - 5) / d; double x = p.X + (m.X - p.X) * k, z = p.Z + (m.Z - p.Z) * k; if (!Data.OnSky(x, z)) continue;
            p.X = p.LX = x; p.Z = p.LZ = z; p.Budget = MoveCap; p.Say("fix", Math.Round(x, 2), Math.Round(z, 2)); p.SlowT = Math.Max(p.SlowT, 2);
        }
        for (int i = 0; i < 2; i++) { var a = i * Math.PI + .7; var h = Spawn("broken_seraph", m.X + Math.Cos(a) * 11, m.Z + Math.Sin(a) * 11, m.Lv - 6, m.Inst, .55, 1.2); if (who != 0) h.Threat[who] = 1; }
    }
}
