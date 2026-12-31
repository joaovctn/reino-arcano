using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v145: o eco do irmão. Quem derruba um chefe deixa a luta gravada; o amigo que enfrenta o mesmo chefe luta ao lado do eco.
public class WorldV145Tests
{
    private static (Zone Z, Player A, Mob M) World()
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var c = Character.FromJson(null, "mage"); c.Level = 30; var a = new Player(1, 1, "Ana", c); z.Join(a);
        var m = z.Mobs.First(q => q.Boss && q.Inst == 0 && q.Alive); foreach (var o in z.Mobs) if (o != m) o.Hp = 0; m.X = m.HomeX; m.Z = m.HomeZ; m.MaxHp = m.Hp = 1e6; m.StunT = 999; (a.X, a.Z) = (m.X + 4, m.Z); a.InvulnT = 999; return (z, a, m);
    }
    private static void Fight(Zone z, Player p, Mob m, double secs, bool kill)
    {
        for (var t = 0.0; t < secs; t += .5) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.InvulnT = 999; m.StunT = 999; z.Handle(p, new CastCmd("meteor", 0)); z.Handle(p, new HitCmd([m.Id])); p.X = m.HomeX + 4 + Math.Sin(t) * 2; for (int k = 0; k < 5; k++) z.Tick(.1); }
        if (kill) { m.Hp = 1; p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("meteor", 0)); z.Handle(p, new HitCmd([m.Id])); }
    }
    [Fact] public void Derrubar_o_chefe_grava_a_luta_e_fugir_nao_grava()
    {
        var (z, a, m) = World(); Fight(z, a, m, 6, true); Assert.False(m.Alive); var g = z.Docs.Ghosts[1][m.S.Id]; Assert.Equal("Ana", g.Name); Assert.Equal("mage", g.Cls); Assert.InRange(g.Path.Count / 3, 18, 30); Assert.Contains(g.Casts, s => s.EndsWith(":meteor"));
        (z, a, m) = World(); Fight(z, a, m, 3, false); a.X += 200; z.Tick(.1); Assert.Null(a.Rec); Assert.False(z.Docs.Ghosts.ContainsKey(1));
    }
    [Fact] public void O_amigo_luta_ao_lado_do_eco_que_bate_com_parte_do_dano_e_some_no_fim()
    {
        var (z, a, m) = World(); Fight(z, a, m, 6, true); var ghost = z.Docs.Ghosts[1][m.S.Id];
        var (z2, b, m2) = World(); b.C.Cls = "warrior"; z2.Docs.Ghosts[9] = new() { [m2.S.Id] = ghost }; z2.Docs.Friends[1] = new() { [9] = "Ana" }; z2.Docs.Friends[9] = new() { [1] = "Beto" };
        b.Ev.Clear(); z2.Handle(b, new CastCmd("heavy_cleave", 0)); z2.Handle(b, new HitCmd([m2.Id])); z2.Tick(.1);
        var echo = z2.Players.Values.Single(p => p.Echo is not null); Assert.True(echo.Name.StartsWith("👻")); Assert.Equal("mage", echo.C.Cls); Assert.Contains(b.Ev, e => (string)e[0] == "msg" && ((string)e[1]).Contains("eco de Ana"));
        var hp = m2.Hp; for (int i = 0; i < 40; i++) { m2.StunT = 999; z2.Tick(.1); } Assert.True(m2.Hp < hp, "o eco fere o chefe"); Assert.Equal(echo.C.MaxHp, echo.Hp); Assert.False(m2.Threat.ContainsKey(echo.Id)); Assert.InRange(Math.Abs(echo.X - m2.HomeX), 1, 8);
        for (int i = 0; i < 400; i++) { m2.StunT = 999; b.Ready.Clear(); z2.Handle(b, new CastCmd("basic_sword", 0)); z2.Handle(b, new HitCmd([m2.Id])); z2.Tick(.1); } Assert.False(z2.Players.Values.Any(p => p.Echo is not null)); Assert.False(m2.GhostOn);
        // quem não é amigo não chama eco de ninguém
        var (z3, c, m3) = World(); z3.Docs.Ghosts[9] = new() { [m3.S.Id] = ghost }; z3.Handle(c, new CastCmd("meteor", 0)); z3.Handle(c, new HitCmd([m3.Id])); z3.Tick(.1); Assert.False(z3.Players.Values.Any(p => p.Echo is not null));
    }
    [Fact] public void Cada_conta_guarda_poucos_ecos()
    {
        var (z, a, m) = World(); z.Docs.Ghosts[1] = []; for (int i = 0; i < Zone.GhostKeep; i++) z.Docs.Ghosts[1]["x" + i] = new Ghost { Day = i + 1 }; z.Day = 99; Fight(z, a, m, 6, true);
        Assert.Equal(Zone.GhostKeep, z.Docs.Ghosts[1].Count); Assert.False(z.Docs.Ghosts[1].ContainsKey("x0")); Assert.True(z.Docs.Ghosts[1].ContainsKey(m.S.Id));
    }
    [Fact] public void Eco_nao_entra_em_masmorra_nem_vira_alvo_de_acao()
    {
        var (z, a, m) = World(); Fight(z, a, m, 6, true); var ghost = z.Docs.Ghosts[1][m.S.Id];
        // na masmorra a luta não é gravada nem chama eco: lá dentro a conta de prêmio e de "está sozinho" é de quem entrou
        var (z2, b, m2) = World(); z2.Docs.Ghosts[1] = new() { [m2.S.Id] = ghost }; m2.Inst = 7; b.Inst = 7; z2.Handle(b, new CastCmd("meteor", 0)); z2.Handle(b, new HitCmd([m2.Id])); z2.Tick(.1); Assert.Null(b.Rec); Assert.False(z2.Players.Values.Any(p => p.Echo is not null));
        // no mundo aberto o eco vem, e convite, troca, duelo ou levantar não têm ele como alvo
        var (z3, c, m3) = World(); z3.Docs.Ghosts[1] = new() { [m3.S.Id] = ghost }; z3.Handle(c, new CastCmd("meteor", 0)); z3.Handle(c, new HitCmd([m3.Id])); z3.Tick(.1); var echo = z3.Players.Values.Single(p => p.Echo is not null);
        c.Ev.Clear(); foreach (var act in new[] { "party", "trade", "arena", "friend" }) z3.Handle(c, new ActCmd(act, ["ask", echo.Id.ToString()])); z3.Handle(c, new ActCmd("lift", [echo.Id.ToString(), "1"])); Assert.Null(c.Trade); Assert.Null(c.Party); Assert.Equal(0, c.Lifting); Assert.False(c.Ev.Any(e => (string)e[0] == "msg"));
    }
}
