namespace ReinoArcano.Api.World;

// A marca de cada classe: duas coisas que só ela faz, e que mudam COMO se joga com ela (não só quanto dano sai).
//   Guerreiro      Vingança: o dano que ele aguenta vira força para a próxima técnica.   Muralha cobre o parceiro que está perto.
//   Arqueiro       Mira firme e tiro longo: parado e de longe ele fere mais.             Salto Evasivo deixa uma armadilha no chão.
//   Mago           Trindade: três elementos diferentes armam a Sobrecarga.               Escudo desenha um círculo que fortalece quem pisa nele.
//   Mago das Trevas Sangue por mana: sem mana, paga a magia com a própria vida.           Praga: a maldição salta do morto para o vizinho.
// Nada disso vale no duelo nem na arena (a conta de lá foi fechada sem elas).
public partial class Zone
{
    public const double VengeGain = 2.5, VengeMin = .25, VengeKeep = 10, CoverR = 7, CoverShare = .4;
    public const double SteadyS = 1, SteadyMul = 1.25, FarFrom = 15, FarMax = .30;
    public const double TrapR = 3, TrapT = 20, TrapMult = 1.6; public const int TrapMax = 2;
    /// <summary>O que está aceso neste jogador, para os outros desenharem: calor do Guerreiro (h0..h9), elementos do Mago (e + lista) ou Sobrecarga (o), exército do Mago das Trevas (a). Nulo quando não há nada (a linha dele vai sem o campo).</summary>
    internal string? Lit(Player o)
    {
        if (o.Dead) return null;
        switch (o.C.Cls)
        {
            case "warrior": return o.Venge > 0 && Now - o.VengeAt <= VengeKeep ? "h" + (int)Math.Floor(o.Venge * 9 + .5) : null;
            case "mage": if (Active(o, "sobrecarga")) return "o"; var l = o.Elems.Where(x => Now - x.T <= TrinityT).Select(x => x.E).ToList(); return l.Count > 0 ? "e" + string.Join(",", l) : null;
            case "dark_mage": return Active(o, "exercito") ? "a" : null;
            default: return null;
        }
    }
    public const double TrinityT = 8, OverMul = 1.6, CircleR = 6, CircleT = 8, CircleOwn = 1.25, CircleAlly = 1.10;
    public const double BloodPerMana = .004, BloodFloor = .2, BloodMul = 1.2, PlagueR = 10, PlagueMult = 1.2;
    private int trapSeq;
    private static bool Big(Skill s) => !s.Id.StartsWith("basic_") && s.Mult > 0 && s.Cd >= 1.2;
    private bool Steady(Player p, Skill s, int nth) => p.C.Cls == "archer" && MatchOf(p) is null && Big(s) && !Data.Supreme.Contains(s.Id) && Now - p.MovedAt >= SteadyS; // as supremas já foram medidas sem isto

    // quanto a marca da classe multiplica este golpe
    private double SignMul(Player p, Mob m, Skill s, string? fx, int nth)
    {
        if (m.Body is not null || MatchOf(p) is not null) return 1; if (p.Echo is not null) return GhostDmg; double k = p.CircleMul > 1 && Active(p, "circulo") ? p.CircleMul : 1;
        if (nth == 0 && Big(s) && (p.BurstUntil < Now || p.BurstSkill != s.Id))
        {
            double mul = 1; string? what = null;
            if (p.C.Cls == "warrior" && p.Venge >= VengeMin) { mul = 1 + p.Venge; what = "venge"; p.Venge = 0; p.Buffs.Remove("vinganca"); }
            else if (p.C.Cls == "mage" && Active(p, "sobrecarga")) { mul = OverMul; what = "over"; p.Buffs.Remove("sobrecarga"); p.Elems.Clear(); }
            else if (p.C.Cls == "dark_mage" && p.BloodT > Now) { mul = BloodMul; p.BloodT = 0; }
            p.BurstSkill = mul > 1 ? s.Id : null; p.BurstMul = mul; p.BurstUntil = Now + 1.5; if (what is not null) Near(m.X, m.Z, m.Inst, o => o.Say("sign", what, m.Id, p.Id));
        }
        if (p.BurstSkill == s.Id && p.BurstUntil > Now) k *= p.BurstMul;
        if (s.Id == "raise_dead" && p.C.Cls == "dark_mage") k *= Bone(p, m);
        if (p.C.Cls == "archer")
        {
            var d = Dist(p.X, p.Z, m.X, m.Z); if (d > FarFrom) k *= 1 + Math.Min(FarMax, (d - FarFrom) * .01);
            if (Steady(p, s, nth)) { k *= SteadyMul; if (nth == 0 && Now - p.SteadyTold > .5) { p.SteadyTold = Now; p.Say("sign", "steady", m.Id, p.Id); } }
        }
        if (p.C.Cls == "mage" && nth == 0 && Data.ElemOf(s.Id, fx) is { } e && !Active(p, "sobrecarga"))
        {
            p.Elems.RemoveAll(x => x.E == e || Now - x.T > TrinityT); p.Elems.Add((e, Now));
            if (p.Elems.Count >= 3) { p.Elems.Clear(); p.Buffs["sobrecarga"] = Now + TrinityT; p.Say("sign", "trinity", 0, p.Id); } else p.Say("sign", "elem", p.Elems.Count, p.Id, e); // e: qual elemento entrou, para a tela acender a brasa da cor certa
        }
        return k;
    }

    // ---------- Guerreiro ----------
    private void Venge(Player p, double dmg)
    {
        if (p.C.Cls != "warrior" || MatchOf(p) is not null) return; p.Venge = Math.Min(1, p.Venge + dmg / Math.Max(1, p.C.MaxHp) * VengeGain); p.VengeAt = Now;
        if (p.Venge >= VengeMin) p.Buffs["vinganca"] = Now + VengeKeep;
    }
    // a Muralha de um Guerreiro por perto fica com parte do golpe que ia para o parceiro
    private double Cover(Player p, Mob m, double dmg)
    {
        if (MatchOf(p) is not null) return dmg; if (ArmyUp(p)) dmg = Math.Max(1, Math.Round(dmg * ArmyGuard)); // o Guardião de ossos entra na frente
        foreach (var w in Players.Values)
        {
            if (w == p || w.Brain is not null || w.Dead || w.Inst != p.Inst || w.C.Cls != "warrior" || !Active(w, "wall") || MatchOf(w) is not null || Dist(w.X, w.Z, p.X, p.Z) > CoverR) continue;
            var part = Math.Round(dmg * CoverShare); if (part < 1) return dmg; Wound(w, Math.Max(1, part * .4), m, "proteção"); // a Muralha corta o que ele recebe, como em qualquer golpe
            if (Now - w.CoverTold > 1) { w.CoverTold = Now; w.Say("sign", "cover", p.Id, w.Id); p.Say("sign", "covered", w.Id, p.Id); }
            return dmg - part;
        }
        return dmg;
    }

    // ---------- lançar ----------
    private bool BloodPay(Player p, ref Skill s)
    {
        if (p.C.Cls != "dark_mage" || s.Id.StartsWith("basic_") || MatchOf(p) is not null) return false; var missing = s.Cost - p.Mp; var hp = Math.Round(missing * p.C.MaxHp * BloodPerMana);
        if (missing <= 0 || p.Hp - hp < p.C.MaxHp * BloodFloor) return false; // nunca deixa abaixo de 20% da vida: ninguém morre por apertar um botão
        p.Hp -= hp; s = s with { Cost = p.Mp }; p.BloodT = Now + 3; p.Say("sign", "blood", hp, p.Id); return true;
    }
    private void SignCast(Player p, Skill s)
    {
        if (MatchOf(p) is not null) return;
        if (s.Id == "evasive_leap")
        {
            if (p.Traps.Count >= TrapMax) { var old = p.Traps[0]; p.Traps.RemoveAt(0); Near(old.X, old.Z, p.Inst, o => o.Say("snap", old.Id, 0)); }
            var t = (Id: ++trapSeq, p.X, p.Z, Until: Now + TrapT, p.Inst); p.Traps.Add(t); Near(t.X, t.Z, p.Inst, o => o.Say("trap", t.Id, Math.Round(t.X, 1), Math.Round(t.Z, 1), TrapT, p.Id));
        }
        else if (s.Id == "shield" && p.C.Cls == "mage") { p.CircleX = p.X; p.CircleZ = p.Z; p.CircleInst = p.Inst; p.CircleUntil = Now + CircleT; Near(p.X, p.Z, p.Inst, o => o.Say("circle", p.Id, Math.Round(p.X, 1), Math.Round(p.Z, 1), CircleT)); }
    }

    // ---------- a cada passo ----------
    private void TickSign(Player p, double dt)
    {
        if (Math.Abs(p.X - p.SX) + Math.Abs(p.Z - p.SZ) > .05) { p.SX = p.X; p.SZ = p.Z; p.MovedAt = Now; }
        if (p.Venge > 0 && Now - p.VengeAt > VengeKeep) p.Venge = 0;
        if (p.C.Cls == "archer" && Now - p.MovedAt >= SteadyS && Now - p.FoughtT < 8 && MatchOf(p) is null) p.Buffs["firme"] = Now + .4;
        // círculo: o dono ganha mais, quem luta ao lado dele ganha um pouco
        p.CircleMul = 1; foreach (var o in Players.Values) if (o.CircleUntil > Now && o.CircleInst == p.Inst && Dist(p.X, p.Z, o.CircleX, o.CircleZ) <= CircleR) p.CircleMul = Math.Max(p.CircleMul, o == p ? CircleOwn : CircleAlly);
        if (p.CircleMul > 1) p.Buffs["circulo"] = Now + .4;
        for (int i = p.Traps.Count - 1; i >= 0; i--)
        {
            var t = p.Traps[i]; if (t.Until < Now || t.Inst != p.Inst) { p.Traps.RemoveAt(i); continue; }
            Mob? hit = null; foreach (var m in Mobs) if (m.Alive && m.Inst == t.Inst && m.Body is null && m.State != 4 && m.S.Id != Data.Dummy && !m.S.Passive && Dist(m.X, m.Z, t.X, t.Z) <= TrapR + m.S.Radius * m.Scale) { hit = m; break; }
            if (hit is null) continue; p.Traps.RemoveAt(i); Near(t.X, t.Z, t.Inst, o => o.Say("snap", t.Id, hit.Id));
            if (hit.Boss) hit.SlowT = Math.Max(hit.SlowT, 3); else hit.StunT = Math.Max(hit.StunT, 2.5); Mark(p, hit, "expose"); Strike(p, hit, p.C.Atk * TrapMult, 1, "armadilha");
        }
    }

    // ---------- Mago das Trevas ----------
    private void Plague(Mob m)
    {
        if (m.Body is not null || !m.Fx.TryGetValue("curse", out var f) || f.Until < Now || !Players.TryGetValue(f.By, out var p) || p.C.Cls != "dark_mage" || p.Dead) return;
        Mob? next = null; var bd = PlagueR; foreach (var o in Mobs) if (o != m && o.Alive && o.Inst == m.Inst && o.Body is null && o.State != 4 && o.S.Id != Data.Dummy && !o.S.Passive) { var d = Dist(o.X, o.Z, m.X, m.Z); if (d < bd) { bd = d; next = o; } }
        if (next is null) return; Near(m.X, m.Z, m.Inst, o => o.Say("plague", m.Id, next.Id)); Mark(p, next, "curse"); Strike(p, next, p.C.Atk * PlagueMult, 0, "praga");
    }
}
