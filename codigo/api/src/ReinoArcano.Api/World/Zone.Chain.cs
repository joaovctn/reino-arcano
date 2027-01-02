namespace ReinoArcano.Api.World;

/// <summary>Sequência: acertar "First" e, em até "T" segundos, "Then" no mesmo monstro. Fx é o que o segundo golpe faz além do dano.</summary>
public record ChainDef(string Id, string Cls, string First, string Then, double Mult, string Name, string? Fx = null, double T = 5);

// Nada de magia nova: as que já existem passam a conversar entre si.
//   Sequências   duas técnicas da mesma classe, na ordem certa, no mesmo monstro: a segunda sai mais forte e faz algo a mais.
//   Sacrifício   lançar Erguer Mortos com o exército de pé: os mortos velhos explodem nos monstros antes de os novos subirem.
//   Partes       todo chefe tem frente e costas. Bater muito pela frente quebra a arma dele (bate mais fraco); pelas costas, racha a
//                couraça (apanha mais). Cada quebra atordoa. Dá motivo para rodear o chefe em vez de ficar parado na cara dele.
public partial class Zone
{
    public static readonly ChainDef[] Chains =
    [
        new("esmagar", "warrior", "seismic_slam", "heavy_cleave", 1.5, "ESMAGAR"), new("terremoto", "warrior", "whirlwind", "seismic_slam", 1.4, "TERREMOTO", "stun"),
        new("investida", "warrior", "heroic_charge", "whirlwind", 1.4, "ROMPER A LINHA", "weak"),
        new("guiada", "archer", "piercing_arrow", "arrow_rain", 1.4, "CHUVA GUIADA", "slow"), new("veneno", "archer", "arc_poison_arrow", "piercing_arrow", 1.5, "VENENO FUNDO", "poison"),
        new("rajada", "archer", "arrow_rain", "rapid_shot", 1.35, "CAÇA ACUADA", "expose"),
        new("preso", "mage", "roots", "meteor", 1.4, "ALVO PRESO"), new("estilhaco", "mage", "ice", "quake", 1.5, "ESTILHAÇAR", "stun"), new("funil", "mage", "tornado", "wave", 1.4, "FUNIL", "slow"),
        new("faminta", "dark_mage", "soul_drain", "shadow_lance", 1.5, "LANÇA FAMINTA", "heal"), new("colheita", "dark_mage", "shadow_nova", "soul_drain", 1.4, "COLHEITA", "curse"),
        new("cova", "dark_mage", "abyss_pit", "shadow_nova", 1.4, "COVA ABERTA", "slow"),
    ];
    private static readonly Dictionary<string, ChainDef[]> chainByThen = Chains.GroupBy(c => c.Then).ToDictionary(g => g.Key, g => g.ToArray());
    private static readonly HashSet<string> chainFirst = [.. Chains.Select(c => c.First)];
    private static string BaseOf(string id) => id; // as evoluções de uma técnica mantêm o mesmo id
    // chamado em cada golpe de técnica: devolve o multiplicador da sequência (1 quando não há)
    private double ChainMul(Player p, Mob m, Skill s, int nth)
    {
        if (m.Body is not null || MatchOf(p) is not null || p.Echo is not null) return 1; double k = 1; var id = BaseOf(s.Id);
        if (chainByThen.TryGetValue(id, out var cs) && m.ChainBy == p.Id && Now - m.ChainT <= 5)
            foreach (var c in cs)
            {
                if (c.First != m.ChainOf || c.Cls != p.C.Cls) continue; k = c.Mult;
                if (nth == 0)
                {
                    switch (c.Fx) { case "stun": if (!m.Boss) m.StunT = Math.Max(m.StunT, 1.2); else m.SlowT = Math.Max(m.SlowT, 2); break; case "slow": m.SlowT = Math.Max(m.SlowT, 3); break; case "heal": Heal(p, p.C.MaxHp * .04); break; case null: break; default: Mark(p, m, c.Fx); break; }
                    if (Now - p.ChainTold > .4) { p.ChainTold = Now; Near(m.X, m.Z, m.Inst, o => o.Say("sign", "chain", m.Id, p.Id, c.Id)); } if (ImpOk(p, m)) ImpUp(p); /* v174: sequência fechada sobe o ímpeto (um ponto por segundo, no máximo) */ m.ChainFired = Now; m.ChainT = Math.Min(m.ChainT, Now - 3.5); // sobra 1,5 s para os golpes desta mesma técnica; a próxima já não conta
                }
                break;
            }
        // a segunda técnica gasta a sequência no fim da janela dela; a primeira arma a próxima
        if (chainFirst.Contains(id) && nth == 0 && !(k > 1 && m.ChainOf == id)) { m.ChainOf = id; m.ChainBy = p.Id; m.ChainT = Now; }
        return k;
    }

    // ---------- Sacrifício do exército ----------
    public const double SacrMult = 1.6, SacrR = 16; public const int SacrBlasts = 4;
    private void Sacrifice(Player p)
    {
        p.Windows.RemoveAll(w => w.S.Id == "raise_dead"); if (MatchOf(p) is not null) return;
        var near = Mobs.Where(m => m.Alive && m.Inst == p.Inst && m.Body is null && m.State != 4 && !m.S.Passive && m.S.Id != Data.Dummy && Dist(m.X, m.Z, p.X, p.Z) <= SacrR).OrderBy(m => Dist(m.X, m.Z, p.X, p.Z)).Take(SacrBlasts).ToArray();
        if (near.Length == 0) return; var ids = new List<int>();
        for (int i = 0; i < SacrBlasts; i++) { var m = near[i % near.Length]; if (!m.Alive) continue; ids.Add(m.Id); Mark(p, m, "curse"); Strike(p, m, p.C.Atk * SacrMult, 1, "sacrifício"); } // sozinho contra um chefe, os quatro explodem nele
        Near(p.X, p.Z, p.Inst, o => o.Say("sacr", p.Id, ids.ToArray()));
    }

    // ---------- partes do chefe ----------
    public const double PartHp = .12, HornWeak = .75, ShellOpen = 1.2, PartStun = 2;
    private void PartHit(Player p, Mob m, double dmg)
    {
        if (!PartBoss(m) || m.HornOff && m.ShellOff) return;
        var front = Math.Abs(Math.IEEERemainder(Math.Atan2(p.X - m.X, p.Z - m.Z) - m.Yaw, Math.Tau)) < Math.PI / 2; var need = m.MaxHp * PartHp;
        if (front && !m.HornOff) { if ((m.HornHp += dmg) >= need) { m.HornOff = true; PartBroke(p, m, 0); } }
        else if (!front && !m.ShellOff) { if ((m.ShellHp += dmg) >= need) { m.ShellOff = true; PartBroke(p, m, 1); } }
    }
    private void PartBroke(Player p, Mob m, int which)
    {
        m.StunT = Math.Max(m.StunT, PartStun); m.CastOn = null; m.CastT = 0; Near(m.X, m.Z, m.Inst, o => o.Say("part", m.Id, which, p.Id));
        foreach (var id in m.Threat.Keys.ToArray()) if (Players.TryGetValue(id, out var o) && o.Brain is null && o.Inst == m.Inst) { AddMat(o, "essencia", 1, true); o.Say("gather", "done", "essencia", 1); } // quem está na luta leva um pedaço
    }
}
