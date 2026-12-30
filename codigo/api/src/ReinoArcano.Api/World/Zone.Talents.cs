namespace ReinoArcano.Api.World;

// Talentos e especialização valendo na luta contra monstro.
public partial class Zone
{
    public const double StubbornCd = 90;
    private double Tal(Player p, string id) => p.C.Tal.TryGetValue(id, out var n) && MatchOf(p) is null ? n * Data.TalentById[id].Per : 0;
    private bool Spec(Player p, string id) => p.C.Spec == id && MatchOf(p) is null && Data.SpecOf(p.C) is not null;

    private void TalentAct(Player p, string what, string id)
    {
        var c = p.C; if (what == "reset")
        {
            if (c.Tal.Count == 0) return; if (!p.Safe) { p.Say("msg", "Refaça os talentos num lugar seguro."); return; } if (c.Gold < Data.TalentReset) { p.Say("msg", "Ouro insuficiente."); return; }
            c.Gold -= Data.TalentReset; c.Tal.Clear();
        }
        else if (what == "add")
        {
            if (!Data.TalentById.TryGetValue(id, out var t) || Data.TalentSpent(c) >= Data.TalentPoints(c) || c.Tal.GetValueOrDefault(id) >= t.Max || Data.BranchSpent(c, t.Branch) < t.Need) return;
            c.Tal[id] = c.Tal.GetValueOrDefault(id) + 1;
        }
        else if (what == "spec")
        {
            var s = Data.Specs.FirstOrDefault(x => x.Id == id && x.Cls == c.Cls); if (s is null || c.Spec == id) return;
            if (c.Level < Data.SpecLv) { p.Say("msg", $"A especialização abre no nível {Data.SpecLv}."); return; }
            if (!p.Safe) { p.Say("msg", "Escolha o seu caminho num lugar seguro."); return; }
            if (c.Spec != "") { if (c.Gold < Data.SpecSwap) { p.Say("msg", "Ouro insuficiente."); return; } c.Gold -= Data.SpecSwap; }
            c.Spec = id; p.Ver++; Near(p.X, p.Z, p.Inst, o => o.Say("spec", p.Id, id));
        }
        else return;
        p.Hp = Math.Min(p.Hp, c.MaxHp); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    private double CritOf(Player p) => (Active(p, "perfeita") ? 1 : 0) + Tal(p, "precisao") + (Spec(p, "sombra") && Active(p, "sombra") ? .40 : 0);
    // só contra monstro
    private double Mastery(Player p, Mob m, Skill s)
    {
        var k = 1 + Tal(p, "lamina") + NightEdge(p); var life = m.Hp / m.MaxHp; if (m.Boss || m.Camp.Id == "presa" || m.Affix is { Length: > 0 }) k += Tal(p, "algoz"); if (life < .20) k += Tal(p, "executor");
        if (p.C.Spec == "" || MatchOf(p) is not null) return k; double far = Dist(p.X, p.Z, m.X, m.Z), b = 0;
        switch (Data.SpecOf(p.C)?.Id)
        {
            case "berserker": b = Math.Min(.40, (1 - p.Hp / p.C.MaxHp) * .55); break;
            case "atirador": b = far > 14 ? .30 : 0; break;
            case "sombra": b = far < 9 ? .22 : 0; break;
            case "piromante": b = Data.ElemOf(s.Id, null) == "fogo" ? .22 : 0; break;
            case "criomante": b = (Data.ElemOf(s.Id, null) is "gelo" or "agua" ? .22 : 0) + (m.Fx.ContainsKey("chill") ? .25 : 0); break;
            case "lich": b = s.Id == "raise_dead" ? .45 : 0; break;
            case "ceifador": b = (m.Fx.ContainsKey("curse") || m.Fx.ContainsKey("poison") ? .22 : 0) + (life < .25 ? .40 : 0); break;
        }
        return k * (1 + b);
    }
    private double Toughness(Player p) => (1 - Tal(p, "pele")) * (Spec(p, "guardiao") ? .86 : Spec(p, "criomante") ? .94 : 1);
    private double TalentHaste(Player p, string skill) => (1 - Tal(p, "ritmo")) * (skill == "raise_dead" && Spec(p, "lich") ? .7 : 1);
    private bool Echoes(Player p, Skill s) => s.Cd >= 2 && !Data.Supreme.Contains(s.Id) && Tal(p, "eco") is > 0 and var e && rng.NextDouble() < e;
    // Teimoso: o golpe que mataria não mata
    private bool Stubborn(Player p) { if (Tal(p, "teimoso") <= 0 || Now < p.StubbornAt) return false; p.StubbornAt = Now + StubbornCd; p.Hp = Math.Round(p.C.MaxHp * .15); p.InvulnT = Math.Max(p.InvulnT, 1.5); Near(p.X, p.Z, p.Inst, o => o.Say("stubborn", p.Id)); return true; }
    private void SpecCast(Player p, Skill s) { if (s.Id == "shield_wall" && Spec(p, "guardiao")) { p.Buffs["wall"] = Now + s.BuffT + 4; foreach (var o in Mates(p)) if (Dist(o.X, o.Z, p.X, p.Z) < 12) o.Buffs["ward"] = Math.Max(o.Buffs.GetValueOrDefault("ward"), Now + 3); } }
    private void SpecKill(Mob m)
    {
        foreach (var (pid, thr) in m.Threat.ToArray())
        {
            if (thr < m.MaxHp * .10 || !Players.TryGetValue(pid, out var p) || p.Dead || p.Inst != m.Inst) continue; if (Spec(p, "berserker")) Heal(p, p.C.MaxHp * .05);
            if (!Spec(p, "piromante") || !m.Fx.ContainsKey("burn")) continue; m.Fx.Remove("burn"); Near(m.X, m.Z, m.Inst, o => o.Say("pyre", Math.Round(m.X, 1), Math.Round(m.Z, 1)));
            foreach (var o in Mobs.Where(o => o != m && o.Alive && o.Body is null && o.Inst == m.Inst && o.State != 4 && Dist(o.X, o.Z, m.X, m.Z) < 5).Take(6).ToArray()) Strike(p, o, p.C.Atk * .8, 2, "burn");
        }
    }
}
