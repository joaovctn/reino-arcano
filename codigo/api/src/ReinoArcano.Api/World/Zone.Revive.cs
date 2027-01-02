namespace ReinoArcano.Api.World;

// Renascer perto: paga um pouco de ouro para não atravessar o mapa de novo. Volta com 60% da vida, a uns 45 m de onde caiu e longe
// de monstro vivo. Quem não tem ouro, ou caiu em masmorra, renasce no lugar de sempre. O servidor escolhe o ponto e cobra.
public partial class Zone
{
    public static int NearPrice(int lv) => 10 + lv * 6;
    private void ReviveNear(Player p)
    {
        if (!p.Dead || p.Inst != 0 || MatchOf(p) is not null) return; var price = NearPrice(p.C.Level);
        if (p.C.Gold < price) { p.Say("msg", "Ouro insuficiente."); return; }
        if (Data.RiskAt(p.X, p.Z, Data.RiskHyst + 60) is not null) { p.Say("msg", "Em terra de risco não dá para renascer perto: volte a pé, ou renasça na sua fogueira."); return; } // v170: senão o ouro compraria a volta para cima do espólio
        var sky = Data.InSky(p.X);
        for (int ring = 0; ring < 4; ring++) for (int i = 0; i < 16; i++)
        {
            var a = (i + ring * .5) * Math.Tau / 16; double r = 45 + ring * 14, x = p.X + Math.Cos(a) * r, z = p.Z + Math.Sin(a) * r;
            if ((sky ? !Data.OnSky(x, z) : Math.Abs(x) > Data.Edge - 4 || Math.Abs(z) > Data.Edge - 4) || Walls.Blocked(x, z) || Mobs.Any(m => m.Alive && m.Inst == 0 && !m.S.Passive && Dist(m.X, m.Z, x, z) < 24)) continue;
            p.C.Gold -= price; p.Dead = false; p.X = p.LX = x; p.Z = p.LZ = z; p.Hp = p.C.MaxHp * .6; p.Mp = 60; p.InvulnT = 3; p.Budget = MoveCap; p.Dirty = true; p.Say("fix", p.X, p.Z); SendMe(p); Checkpoint?.Invoke(p); return;
        }
        p.Say("msg", "Não há lugar seguro por perto. Renasça em Valdória.");
    }

    // ---------- levantar o parceiro ----------
    // Quem está de pé e a até 4 m de um caído segura o botão por 3 s e o levanta ali mesmo, com 40% da vida. Levar um golpe interrompe (o que já
    // foi feito fica guardado). É o que faz a dupla existir: um cai, o outro decide entre continuar batendo e ir buscar. Não vale em duelo nem arena.
    public const double LiftS = 3, LiftR = 4;
    private void LiftAct(Player p, int id, bool on) => p.Lifting = on && CanLift(p, id) is not null ? id : 0;
    private Player? CanLift(Player p, int id) => p.Brain is null && p.AwayAt < 0 && !p.Dead && p.StunT <= 0 && !p.Mounted && Players.TryGetValue(id, out var t) && t != p && t.Dead && t.Inst == p.Inst && MatchOf(t) is null && MatchOf(p) is null && Dist(p.X, p.Z, t.X, t.Z) <= LiftR ? t : null;
    private void TickLift(Player p, double dt)
    {
        if (p.Lifting == 0) return; var t = CanLift(p, p.Lifting);
        if (t is null || p.HurtT < .3) { p.Lifting = 0; p.Say("lift", 0, 0); t?.Say("lifted", p.Name, -1); return; }
        var was = t.LiftT; t.LiftT += dt;
        if (t.LiftT >= LiftS)
        {
            t.Dead = false; t.LiftT = 0; t.Hp = Math.Round(t.C.MaxHp * .4); t.Mp = Math.Max(t.Mp, 40); t.InvulnT = 3; t.HurtT = 99; t.Budget = MoveCap; t.LX = t.X; t.LZ = t.Z; t.Dirty = true; p.Lifting = 0;
            BondBoth(p, t, BondLift); SendMe(t); t.Say("up", p.Name); p.Say("lift", 0, 0); Near(t.X, t.Z, t.Inst, o => o.Say("rise", t.Id, p.Id)); return;
        }
        if ((int)(t.LiftT * 5) != (int)(was * 5)) { var f = Math.Round(t.LiftT / LiftS, 2); p.Say("lift", t.Id, f); t.Say("lifted", p.Name, f); }
    }
}
