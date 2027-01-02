namespace ReinoArcano.Api.World;

/// <summary>Combo entre classes. Um herói deixa o efeito (Fx), outro de classe diferente (Cls) dispara.</summary>
public record ComboDef(string Id, string Fx, string Cls, string Name, string Kind, double Mult, string Text);

// Aparar no tempo certo, a corrente de combos do grupo e as marcações.
public partial class Zone
{
    // ---------- aparar ----------
    public const double ParryWindow = .5, ParryCd = 1.3, RiposteT = 3, RiposteMul = 1.6; // a janela inclui a viagem da mensagem
    private static bool CanParry(string how) => how is "" or "salto" or "investida" or "tiro"; // golpe pesado e mecânica de chefe pedem os pés
    private void Parry(Player p) { if (p.Dead || p.StunT > 0 || p.Mounted || Now < p.ParryAt || MatchOf(p) is not null) return; p.ParryT = Now + ParryWindow; p.ParryAt = Now + ParryCd; }
    private bool Parried(Player p, Mob m, string how)
    {
        if (Now > p.ParryT || !CanParry(how)) return false; p.ParryAt = Math.Min(p.ParryAt, Now + .35); p.Riposte = Now + RiposteT; p.Mp = Math.Min(100, p.Mp + 12); p.Stam = Math.Min(100, p.Stam + 20); p.FoughtT = Now; Deed(p, "parry"); Trial(p, "parry");
        Near(p.X, p.Z, p.Inst, o => o.Say("parry", p.Id, m.Id, how == "tiro" ? 1 : 0)); if (!m.Alive) return true; OpenGap(p, m);
        if (how == "tiro") { Strike(p, m, p.C.Atk * 1.4, 0, "aparo"); return true; } // devolve o tiro
        if (m.Boss) { m.SlowT = Math.Max(m.SlowT, 2); m.AtkCd += .8; } else { m.StunT = Math.Max(m.StunT, m.Affix is null ? 1.4 : .8); m.WindT = 0; }
        m.Fx["expose"] = (Now + 3, p.Id, p.C.Cls, 0, Now + 99); Unbalance(p, m, 25); return true;
    }

    // ---------- combos ----------
    public static readonly ComboDef[] Combos =
    [
        new("estilhaco", "chill", "warrior", "ESTILHAÇO", "golpe", 1.75, "Quebra o gelo: dano muito maior"), new("praga", "poison", "dark_mage", "PRAGA", "espalha", 1.45, "O veneno explode em quem estiver perto"),
        new("sentenca", "curse", "archer", "SENTENÇA", "golpe", 1.75, "A flecha acha a maldição: dano muito maior"), new("incendio", "burn", "mage", "INCÊNDIO", "espalha", 1.45, "O fogo passa para os inimigos em volta"),
        new("alvo_facil", "root", "archer", "ALVO FÁCIL", "golpe", 1.45, "Alvo preso leva mais dano"), new("ruptura", "curse", "mage", "RUPTURA", "golpe", 1.75, "A maldição se rompe: dano muito maior"),
        new("forja_viva", "burn", "warrior", "FORJA VIVA", "espalha", 1.45, "A lâmina espalha as chamas"), new("derrubada", "root", "warrior", "DERRUBADA", "atordoa", 1.45, "O alvo cai e fica 2 s no chão"),
        new("gelo_negro", "chill", "dark_mage", "GELO NEGRO", "atordoa", 1.45, "Congela por dentro: 2 s parado"), new("vidro", "chill", "archer", "CHUVA DE VIDRO", "espalha", 1.45, "O gelo estoura em estilhaços"),
        new("nevoa", "poison", "mage", "NÉVOA ARDENTE", "espalha", 1.45, "O veneno pega fogo no ar"), new("toxico", "poison", "warrior", "GOLPE TÓXICO", "golpe", 1.6, "A ferida envenenada leva mais dano"),
        new("exorcismo", "curse", "warrior", "EXORCISMO", "cura", 1.35, "Cura 10% da vida dos dois"), new("banquete", "bleed", "dark_mage", "BANQUETE", "cura", 1.35, "Cura 10% da vida dos dois"),
        new("misericordia", "bleed", "archer", "MISERICÓRDIA", "golpe", 1.75, "A flecha entra na ferida aberta"),
    ];
    public static readonly Dictionary<string, string> Finals = new() { ["warrior"] = "JUÍZO DO REI", ["archer"] = "CÉU DE LANÇAS", ["mage"] = "FIM DOS TEMPOS", ["dark_mage"] = "NOITE ETERNA" };
    public const double ChainT = 12; public const int ChainMax = 3;
    private double Combo(Player p, Mob m, Skill s, double dmg)
    {
        if (m.Fx.Count == 0 || Now < m.ComboT || s.Id.StartsWith("basic_")) return dmg; // golpe básico não gasta o combo sem querer
        foreach (var c in Combos)
        {
            if (c.Cls != p.C.Cls || !m.Fx.TryGetValue(c.Fx, out var f) || f.By == p.Id || f.Cls == c.Cls) continue;
            var mate = Players.GetValueOrDefault(f.By); m.Fx.Remove(c.Fx); m.ComboT = Now + 1.5; Near(m.X, m.Z, m.Inst, o => o.Say("combo", m.Id, c.Name, c.Fx, p.Name, mate?.Name ?? ""));
            if (c.Kind == "espalha") // metade do golpe em quem estiver a 7 m, e o fogo passa adiante
                foreach (var o in Mobs.ToArray()) if (o != m && o.Alive && o.Body is null && o.Inst == m.Inst && Dist(o.X, o.Z, m.X, m.Z) < 7) { if (c.Fx == "burn") Mark(p, o, "burn"); Strike(p, o, dmg * .5, 1, "combo"); }
            if (c.Kind == "atordoa") { if (m.Body is not null) Daze(m, 1, p); else if (!m.Boss) m.StunT = Math.Max(m.StunT, m.Affix is null ? 2 : 1); else m.SlowT = Math.Max(m.SlowT, 2); }
            if (c.Kind == "cura") { Heal(p, p.C.MaxHp * .10); if (mate is not null && mate.Inst == p.Inst) Heal(mate, mate.C.MaxHp * .10); }
            if (m.Body is null) { Unbalance(p, m, 14); Learn(p, c); if (mate is not null) { Learn(mate, c); Chain(p, mate, m); } }
            return dmg * c.Mult;
        }
        return dmg;
    }
    private void Learn(Player p, ComboDef c)
    {
        var n = p.C.Combos[c.Id] = Math.Min(100_000, p.C.Combos.GetValueOrDefault(c.Id) + 1); p.Dirty = true; SendMe(p); if (n > 1) return;
        p.C.Gold += 60; p.Say("gold", 60, 0); p.Say("msg", $"Combo descoberto: {c.Name}! ({p.C.Combos.Count} de {Combos.Length})");
    }
    // três combos do mesmo grupo em sequência: o último herói solta o golpe final, e o grupo inteiro se cura
    private void Chain(Player p, Player mate, Mob m)
    {
        if (p.Party is not { } t || mate.Party != t) return; t.ChainN = Now < t.ChainT ? t.ChainN + 1 : 1; t.ChainT = Now + ChainT; foreach (var o in t.Members) o.Say("chain", t.ChainN, ChainT);
        if (t.ChainN < ChainMax) return; t.ChainN = 0; t.ChainT = 0; Deed(p, "final"); var name = Finals[p.C.Cls]; Near(m.X, m.Z, m.Inst, o => o.Say("final", name, Math.Round(m.X, 1), Math.Round(m.Z, 1), p.C.Cls));
        foreach (var o in Mobs.ToArray()) if (o.Alive && o.Body is null && o.Inst == m.Inst && Dist(o.X, o.Z, m.X, m.Z) < 10) Strike(p, o, p.C.Atk * 4, 1, "corrente"); foreach (var o in t.Members) if (o.Inst == p.Inst && Dist(o.X, o.Z, p.X, p.Z) < 40) Heal(o, o.C.MaxHp * .20);
    }

    // ---------- marcações: só o grupo recebe ----------
    private void Ping(Player p, int kind, double x, double z, int mob)
    {
        if (Now < p.PingAt || kind is < 0 or > 3 || !double.IsFinite(x) || !double.IsFinite(z) || Math.Abs(x) > Data.Edge || Math.Abs(z) > Data.Edge) return; p.PingAt = Now + .8;
        if (kind == 3) { if (!byId.TryGetValue(mob, out var m) || !m.Alive || m.Inst != p.Inst || Dist(m.X, m.Z, p.X, p.Z) > Data.View || m.Body is not null) return; (x, z) = (m.X, m.Z); } else mob = 0;
        // sem grupo formado, a dupla que luta lado a lado também vê: quem está a até 60 m recebe (respeitando silenciados)
        foreach (var o in p.Party?.Members ?? Players.Values.Where(q => q == p || q.Brain is null && !Muted(q.Account, p.Account) && Dist(q.X, q.Z, p.X, p.Z) < 60).ToList()) if (o.Inst == p.Inst) o.Say("ping", p.Id, p.Name, kind, Math.Round(x, 1), Math.Round(z, 1), mob);
    }
}
