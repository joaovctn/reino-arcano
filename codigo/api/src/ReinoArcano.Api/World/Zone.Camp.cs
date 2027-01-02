namespace ReinoArcano.Api.World;

// Acampamento: o jogador acende uma fogueira no mundo aberto. Quem senta perto, fora de combate, recupera vida e mana; e quem cai a
// até 250 m de uma fogueira sua ou de um amigo pode renascer nela, de graça. É o ponto de encontro da dupla antes do chefe:
// "acendo aqui, a gente se cura, e se cair volta para cá". Dura 10 minutos, uma por jogador.
public partial class Zone
{
    public const double CampT = 600, CampCd = 90, CampR = 6, CampHeal = .04, CampMana = 5, CampBack = 250, CampCalm = 5;
    private bool CampUp(Player o) => o.CampUntil > Now && o.Brain is null;
    private void CampAct(Player p, string what)
    {
        if (what == "back") { CampBackTo(p); return; }
        if (what != "light" || p.Dead || MatchOf(p) is not null) return; if (p.Inst != 0 || p.Safe) { p.Say("msg", "Fogueira só no mundo aberto, fora da cidade."); return; }
        if (Now < p.CampAt) { p.Say("msg", $"A lenha ainda não secou: {Math.Ceiling(p.CampAt - Now)} s."); return; } if (p.HurtT < CampCalm || Now - p.FoughtT < CampCalm) { p.Say("msg", "Não dá para acender no meio da luta."); return; }
        if (Aloft(p) || Data.InSky(p.X) && !Data.OnSky(p.X, p.Z) || Walls.Blocked(p.X, p.Z)) return; p.CampAt = Now + CampCd; p.CampX = Math.Round(p.X, 1); p.CampZ = Math.Round(p.Z, 1); p.CampUntil = Now + CampT;
        p.Say("msg", "🔥 Fogueira acesa. Perto dela, fora de combate, vocês se recuperam; quem cair por perto pode renascer aqui."); foreach (var o in Players.Values) if (o.Inst == 0 && Dist(o.X, o.Z, p.X, p.Z) < Data.View + 60) CampsTo(o);
    }
    private void CampsTo(Player p) { p.CampTold = Now; p.Say("camps", Players.Values.Where(o => CampUp(o) && Dist(o.CampX, o.CampZ, p.X, p.Z) < Data.View + 80).Select(o => new object[] { o.Id, o.CampX, o.CampZ, Math.Round(o.CampUntil - Now), CampMine(p, o) ? 1 : 0 }).ToArray()); }
    // a fogueira serve de volta para o dono, para os amigos dele e para o grupo
    private bool CampMine(Player p, Player o) => o == p || Pal(p.Account, o.Account) && Pal(o.Account, p.Account) || p.Party is not null && p.Party == o.Party;
    private Player? CampFor(Player p) { Player? best = null; var bd = CampBack; foreach (var o in Players.Values) if (CampUp(o) && CampMine(p, o)) { var d = Dist(o.CampX, o.CampZ, p.X, p.Z); if (d < bd) { bd = d; best = o; } } return best; }
    private void TickCamp(Player p, double dt)
    {
        if (p.Brain is not null) return; if (Now - p.CampTold > 4 && p.Inst == 0) CampsTo(p);
        if (p.Dead || p.Inst != 0 || p.HurtT < CampCalm || Now - p.FoughtT < CampCalm || MatchOf(p) is not null) return;
        foreach (var o in Players.Values) if (CampUp(o) && Dist(o.CampX, o.CampZ, p.X, p.Z) <= CampR) { Heal(p, p.C.MaxHp * CampHeal * dt, false); p.Mp = Math.Min(100, p.Mp + CampMana * dt); p.Buffs["fogueira"] = Now + .4; return; }
    }
    private void CampBackTo(Player p)
    {
        if (!p.Dead || p.Inst != 0 || MatchOf(p) is not null || CampFor(p) is not { } o) return;
        var side = Data.InSky(o.CampX) && !Data.OnSky(o.CampX + 1.6, o.CampZ) ? 0 : Walls.Blocked(o.CampX + 1.6, o.CampZ) ? 0 : 1.6; /* ao lado do fogo, ou em cima dele quando o lado é parede ou borda de ilha */ p.Dead = false; p.X = p.LX = o.CampX + side; p.Z = p.LZ = o.CampZ; p.Hp = Math.Round(p.C.MaxHp * .5); p.Mp = 50; p.InvulnT = 3; p.HurtT = 99; p.Budget = MoveCap; p.Dirty = true; p.Say("fix", p.X, p.Z); SendMe(p); Checkpoint?.Invoke(p);
    }
}
