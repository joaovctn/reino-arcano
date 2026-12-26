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
        for (int ring = 0; ring < 4; ring++) for (int i = 0; i < 16; i++)
        {
            var a = (i + ring * .5) * Math.Tau / 16; double r = 45 + ring * 14, x = p.X + Math.Cos(a) * r, z = p.Z + Math.Sin(a) * r;
            if (!Data.InSky(p.X) && (Math.Abs(x) > Data.Edge - 4 || Math.Abs(z) > Data.Edge - 4) || Walls.Blocked(x, z) || Mobs.Any(m => m.Alive && m.Inst == 0 && !m.S.Passive && Dist(m.X, m.Z, x, z) < 24)) continue;
            p.C.Gold -= price; p.Dead = false; p.X = p.LX = x; p.Z = p.LZ = z; p.Hp = p.C.MaxHp * .6; p.Mp = 60; p.InvulnT = 3; p.Budget = MoveCap; p.Dirty = true; p.Say("fix", p.X, p.Z); SendMe(p); Checkpoint?.Invoke(p); return;
        }
        p.Say("msg", "Não há lugar seguro por perto. Renasça em Valdória.");
    }
}
