namespace ReinoArcano.Api.World;

/// <summary>Sessão no boneco de treino: conta o dano sem dar nada em troca.</summary>
public class Training { public double Start, Last, Total, Best, Told; public int Hits; public readonly Dictionary<string, double> By = []; }

// Reações entre elementos, clima, bestiário e o boneco de treino.
public partial class Zone
{
    // ---------- clima ----------
    public string? SkyFixed; // só nos testes
    private string sky = "clear"; private double skyT;
    public string Sky => SkyFixed ?? sky;
    private void TickSky(double dt) { if ((skyT -= dt) > 0) return; skyT = 5; sky = Data.SkyAt(DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 60); }
    // a neve dos Picos e a neblina do pântano são do lugar; dentro de masmorra não há céu
    public string SkyOver(double x, double z, int inst) => inst != 0 ? "none" : Dist(x, z, -540, -640) < 300 ? "snow" : Dist(x, z, 600, 620) < 280 ? "fog" : Sky;

    // ---------- reações ----------
    public const double ReactCd = 2.5, AuraT = 5, ReactR = 7;
    private double React(Player p, Mob m, Skill s, string? fx, double dmg)
    {
        if (m.Body is not null) return dmg; // na arena o X1 é nivelado pelas técnicas: sem reação
        var e = Data.ElemOf(s.Id, fx); if (e is null) return dmg; var over = SkyOver(m.X, m.Z, m.Inst); dmg *= Data.SkyMul(over, e);
        var aura = m.AuraT > Now ? m.Aura : over is "rain" or "storm" ? "agua" : null; // na chuva todo monstro está molhado
        if (aura is null || aura == e || Now < m.ReactAt || Now < m.ComboT) { if (aura is null || aura == e || m.AuraT <= Now) { m.Aura = e; m.AuraT = Now + AuraT; m.AuraBy = p.Id; } return dmg; }
        if (Data.ReactOf(aura, e) is not { } r) { m.Aura = e; m.AuraT = Now + AuraT; m.AuraBy = p.Id; return dmg; }
        // golpe combinado: um prepara, o outro fecha. Vale mais do que fazer os dois sozinho
        if (m.AuraBy != p.Id && m.AuraBy != 0 && m.AuraT > Now && Players.TryGetValue(m.AuraBy, out var setter) && setter.Brain is null && p.Brain is null && !setter.Dead && setter.Inst == p.Inst) { dmg *= DuoMul; BondBoth(p, setter, BondDuo); Near(m.X, m.Z, m.Inst, o => o.Say("duo", m.Id, setter.Id, p.Id)); }
        m.AuraBy = 0; m.Aura = null; m.AuraT = 0; m.ReactAt = Now + ReactCd; Near(m.X, m.Z, m.Inst, o => o.Say("react", m.Id, r.Id, p.Id)); FirstReact(p, r);
        if (r.Fx is not null) Mark(p, m, r.Fx); if (m.S.Id != Data.Dummy) Unbalance(p, m, 10);
        var gk = 1 + Gem(p, "ametista"); switch (r.Kind)
        {
            case "prende": if (!m.Boss) m.StunT = Math.Max(m.StunT, m.Affix is null ? 1.8 : .9); else m.SlowT = Math.Max(m.SlowT, 2); return dmg * r.Mult;
            case "lento": m.SlowT = Math.Max(m.SlowT, 4); return dmg * r.Mult;
            case "cura": Heal(p, p.C.MaxHp * .06); return dmg * r.Mult;
            case "area":
                // o golpe em volta usa o ataque do herói, não o golpe que acendeu: raio fraco e meteoro espalham parecido
                foreach (var o in Mobs.ToArray()) if (o != m && o.Alive && o.Body is null && o.Inst == m.Inst && o.State != 4 && Dist(o.X, o.Z, m.X, m.Z) < ReactR) { if (r.Fx is not null) Mark(p, o, r.Fx); Strike(p, o, p.C.Atk * r.Mult * 1.6 * gk, 1, "reacao"); }
                return dmg + p.C.Atk * r.Mult * gk;
            default: return dmg + (Math.Min(dmg * (r.Mult - 1), p.C.Atk * 2.2) + p.C.Atk * .35) * gk; // teto: o golpe gigante não vira o dobro de graça
        }
    }
    private void FirstReact(Player p, ReactDef r)
    {
        var n = p.C.Reacts[r.Id] = Math.Min(100_000, p.C.Reacts.GetValueOrDefault(r.Id) + 1); if (n > 1) return;
        p.Dirty = true; p.C.Gold += 30; p.Say("gold", 30, 0); p.Say("msg", $"Reação descoberta: {r.Name}! ({p.C.Reacts.Count} de {Data.Reacts.Length})"); SendMe(p);
    }

    // ---------- bestiário ----------
    private void BeastKill(Player p, Mob m)
    {
        if (!Data.MobById.ContainsKey(m.S.Id)) return; var was = Data.BeastRank(p.C.Beast.GetValueOrDefault(m.S.Id)); var n = p.C.Beast[m.S.Id] = Math.Min(1_000_000, p.C.Beast.GetValueOrDefault(m.S.Id) + 1);
        var now = Data.BeastRank(n); if (now > was) p.Say("beast", m.S.Id, now);
    }

    // ---------- boneco de treino ----------
    private const double TrainGap = 4;
    private void Train(Player p, Mob m, double dmg, string by)
    {
        if (p.Train is null || Now - p.Train.Last > TrainGap) p.Train = new Training { Start = Now }; var t = p.Train;
        t.Last = Now; t.Total += dmg; t.Hits++; t.Best = Math.Max(t.Best, dmg); Fight.Add(t.By, by, dmg);
    }
    private void TickTraining(Player p)
    {
        if (p.Train is not { } t) return; var end = Now - t.Last > TrainGap || p.Dead; if (!end && Now - t.Told < .5) return; t.Told = Now;
        var secs = Math.Max(1, t.Last - t.Start); p.Say("train", end ? 1 : 0, Math.Round(secs, 1), Math.Round(t.Total), Math.Round(t.Total / secs), Math.Round(t.Best), t.Hits, t.By.OrderByDescending(x => x.Value).Take(5).Select(x => new object[] { x.Key, Math.Round(x.Value) }).ToArray());
        if (end) p.Train = null;
    }
    private void TickDummy(Mob m, double dt) { m.Hp = m.MaxHp; m.X = m.HomeX; m.Z = m.HomeZ; m.State = 0; m.SlowT = Math.Max(0, m.SlowT - dt); m.StunT = Math.Max(0, m.StunT - dt); m.Threat.Clear(); }
}
