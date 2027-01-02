namespace ReinoArcano.Api.World;

/// <summary>Conta da luta do grupo: dano feito e sofrido por herói. Zera sozinha quando a luta esfria.</summary>
public class Meter { public double Start, Last; public readonly Dictionary<int, (string Name, string Cls, double Dmg, double Hurt)> Rows = []; }

// Leitura da luta e do grupo: efeitos ativos com tempo, medidor de dano e "todos prontos?".
public partial class Zone
{
    // ---------- efeitos ativos ----------
    // Só vai na foto quando muda: a tela conta o tempo sozinha entre uma mudança e outra.
    /// <summary>Efeitos renovados a cada instante enquanto a condição vale (exército de pé, perto da fogueira, dentro do círculo, mira firme).</summary>
    public static readonly HashSet<string> Auras = ["exercito", "fogueira", "circulo", "firme"]; public const double AuraEnd = 1e9;
    private object[][]? EffectRows(Player p)
    {
        List<(string Id, double End, int N)> now = [];
        foreach (var (k, end) in p.Buffs) if (end > Now) now.Add((k, Auras.Contains(k) ? AuraEnd : end, 0)); // a aura vale enquanto a condição durar: vai uma vez só, sem contagem (antes era reenviada a cada 0,35 s e piscava na tela)
        if (p.LanceUntil > Now) now.Add(("lanca", p.LanceUntil, 0)); if (p.Riposte > Now) now.Add(("riposte", p.Riposte, 0)); if (p.SoulsT > Now && p.Souls > 0) now.Add(("almas", p.SoulsT, p.Souls));
        if (p.StunT > .05) now.Add(("stun", Now + p.StunT, 0)); if (p.SlowT > .05) now.Add(("slow", Now + p.SlowT, 0)); if (p.CcN > 0 && p.CcUntil > Now && MatchOf(p) is not null) now.Add(("firmeza", p.CcUntil, p.CcN)); // v167: resistência a controle, enquanto a janela vale
        if (ImpOf(p) > 0) now.Add(("impeto", AuraEnd, p.Imp)); /* v174 */ if (RiskOpen(p)) now.Add(("risco", AuraEnd, 0)); if (p.C.Spoil is not null && p.SpoilEnd > Now && p.Inst == 0) now.Add(("espolio", p.SpoilEnd, 0)); /* v170: incursão aberta em terra de risco, e o prazo do espólio que ficou no chão */ if (DurFlag(p) is { } worn) now.Add((worn, AuraEnd, 0)); if (RiskOutside(p)) now.Add(("riscofora", AuraEnd, 0)); /* v172: saiu a pé no meio da luta: a sacola só é guardada quando a luta acabar */ // v169: só aparece com peça vestida abaixo de 25% (ou quebrada)
        if (p.FxSent is { } was && was.Count == now.Count && now.All(e => was.Any(w => w.Id == e.Id && w.N == e.N && Math.Abs(w.End - e.End) < .35))) return null;
        p.FxSent = now; return now.OrderBy(e => e.End).Select(e => new object[] { e.Id, e.End >= AuraEnd ? -1 : Math.Round(e.End - Now, 1), e.N }).ToArray();
    }

    // ---------- medidor de dano do grupo ----------
    private void Tally(Player p, double dmg, double hurt)
    {
        if (p.Party is not { } t) return; var m = t.Meter; if (Now - m.Last > FightGap) { m.Rows.Clear(); m.Start = Now; } m.Last = Now;
        var r = m.Rows.GetValueOrDefault(p.Id); m.Rows[p.Id] = (p.Name, p.C.Cls, r.Dmg + dmg, r.Hurt + hurt);
    }
    private object? MeterRow(Player p)
    {
        if (p.Party is not { } t || t.Meter.Last <= p.MeterSeen || Now < p.MeterAt) return null; p.MeterAt = Now + 1; p.MeterSeen = t.Meter.Last;
        return new { s = Math.Max(1, Math.Round(t.Meter.Last - t.Meter.Start)), r = t.Meter.Rows.OrderByDescending(x => x.Value.Dmg).Select(x => new object[] { x.Key, x.Value.Name, x.Value.Cls, Math.Round(x.Value.Dmg), Math.Round(x.Value.Hurt) }) };
    }

    // ---------- todos prontos? ----------
    public const double ReadyWait = 20;
    private void ReadyAct(Player p, string what)
    {
        if (p.Party is not { } t) return;
        if (what == "ask")
        {
            if (t.Members[0] != p) { p.Say("msg", "Só o líder pergunta se todos estão prontos."); return; } if (Now < t.ReadyT + 4 && t.Ready.Count > 0) return;
            t.ReadyT = Now; t.Ready.Clear(); t.Ready[p.Id] = true; foreach (var m in t.Members) if (m.Brain is not null) t.Ready[m.Id] = true; foreach (var m in t.Members) m.Say("ready", "ask", p.Name, ReadyWait, p.Id); TellReady(t); return;
        }
        if (what is not ("yes" or "no") || t.Ready.Count == 0 || Now > t.ReadyT + ReadyWait || t.Ready.ContainsKey(p.Id)) return; t.Ready[p.Id] = what == "yes"; TellReady(t);
    }
    private void TellReady(Party t)
    {
        var rows = t.Members.Select(m => new object[] { m.Id, m.Name, t.Ready.TryGetValue(m.Id, out var ok) ? ok ? 1 : 0 : -1, m.Safe && m.Inst == 0 && !m.Dead ? 1 : 0 }).ToArray(); var end = t.Members.All(m => t.Ready.ContainsKey(m.Id)); var all = end && t.Members.All(m => t.Ready[m.Id]);
        foreach (var m in t.Members) m.Say("ready", "list", rows, end ? 1 : 0, all ? 1 : 0); if (end) t.Ready.Clear();
    }
}
