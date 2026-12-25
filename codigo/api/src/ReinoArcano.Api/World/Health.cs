namespace ReinoArcano.Api.World;

public class Minute { public DateTime At { get; set; } public int Players { get; set; } public int Ticks { get; set; } public double TickSum { get; set; } public double TickMax { get; set; } public int Slow { get; set; } public int Inbox { get; set; } public int Cmds { get; set; } public int Refused { get; set; } public int Saves { get; set; } public double SaveMax { get; set; } public int SaveFails { get; set; } public int Errors { get; set; } public int Dropped { get; set; } public int Kills { get; set; } public int Deaths { get; set; } }

/// <summary>Pulso do servidor: um resumo por minuto, só na memória, com teto. Nada de nome, IP ou conteúdo de jogador.</summary>
public class Health(TimeProvider clock)
{
    public const int Keep = 180; private readonly object gate = new(); private readonly LinkedList<Minute> mins = []; private readonly LinkedList<object> errors = []; private readonly DateTime born = clock.GetUtcNow().UtcDateTime; private DateTime lastSave;
    private Minute Now() { var t = clock.GetUtcNow().UtcDateTime; t = new DateTime(t.Year, t.Month, t.Day, t.Hour, t.Minute, 0, DateTimeKind.Utc); if (mins.Last?.Value is { } m && m.At == t) return m; mins.AddLast(m = new Minute { At = t }); while (mins.Count > Keep) mins.RemoveFirst(); return m; }
    public void Tick(double ms, int players, int inbox, int kills, int deaths) { lock (gate) { var m = Now(); m.Ticks++; m.TickSum += ms; m.TickMax = Math.Max(m.TickMax, ms); if (ms > 100) m.Slow++; m.Players = Math.Max(m.Players, players); m.Inbox = Math.Max(m.Inbox, inbox); m.Kills += kills; m.Deaths += deaths; } }
    public void Cmd(bool ok) { lock (gate) { var m = Now(); m.Cmds++; if (!ok) m.Refused++; } }
    public void Save(double ms, bool ok) { lock (gate) { var m = Now(); m.Saves++; m.SaveMax = Math.Max(m.SaveMax, ms); if (ok) lastSave = clock.GetUtcNow().UtcDateTime; else m.SaveFails++; } }
    public void Drop() { lock (gate) Now().Dropped++; }
    // só o tipo do erro: a mensagem de um banco pode trazer o endereço dele
    public void Error(string where, Exception e) { lock (gate) { Now().Errors++; errors.AddFirst(new { at = clock.GetUtcNow().UtcDateTime, where, kind = e.GetType().Name }); while (errors.Count > 20) errors.RemoveLast(); } }
    public object Snapshot()
    {
        lock (gate) return new
        {
            at = clock.GetUtcNow().UtcDateTime, upMin = (int)(clock.GetUtcNow().UtcDateTime - born).TotalMinutes, lastSave = lastSave == default ? (DateTime?)null : lastSave, errors = errors.ToArray(),
            minutes = mins.Select(m => new { m.At, m.Players, tick = m.Ticks == 0 ? 0 : Math.Round(m.TickSum / m.Ticks, 2), tickMax = Math.Round(m.TickMax, 1), m.Slow, m.Inbox, m.Cmds, m.Refused, m.Saves, saveMax = Math.Round(m.SaveMax), m.SaveFails, m.Errors, m.Dropped, m.Kills, m.Deaths }).ToArray()
        };
    }
}
