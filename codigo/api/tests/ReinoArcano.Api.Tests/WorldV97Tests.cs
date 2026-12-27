using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// Defeitos achados na caçada da v97: cada um tem aqui o seu teste.
public class WorldV97Tests
{
    static Player Add(Zone z, int id, int lv = 40, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, new Character { Cls = cls, Level = lv, Gold = 1_000_000 }); z.Join(p); p.X = id; p.Z = 0; return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }
    static void Do(Zone z, Player p, string w, params string[] a) => z.Handle(p, new ActCmd(w, a));
    [Fact] public void QuemRenasceNaoFicaPresoNumContratoDeNivelCem() { var z = new Zone(1); var p = Add(z, 1, 100); p.C.BountyMob = "wolf"; p.C.BountyCount = 12; p.C.FacMob = "wolf"; Do(z, p, "reborn"); Assert.Equal(1, p.C.Level); Assert.Equal("", p.C.BountyMob); Assert.Equal("", p.C.FacMob); Assert.Equal(p.C.MaxHp, p.Hp); }
    [Fact] public void SairDaCasaDoAmigoDestravaOMundo()
    {
        var z = new Zone(2); var a = Add(z, 1); var b = Add(z, 2); Do(z, a, "home", "buy"); Do(z, b, "home", "buy"); Do(z, a, "friend", "ask", "2"); Do(z, b, "friend", "accept", "1"); Do(z, a, "home", "enter", "0"); var mine = a.Inst; Do(z, a, "home", "enter", "2"); Assert.NotEqual(mine, a.Inst); Assert.Equal(2, a.HomeIn);
        Do(z, a, "home", "leave"); Assert.Equal(0, a.HomeIn); Assert.Equal(0, a.Inst); var x = a.X; Run(z, 1); z.Handle(a, new MoveCmd(a.X + 1, a.Z, 0)); Assert.True(a.X > x);
    }
    [Fact] public void QuemSaiDoValeDeixaUmMercenarioNoLugar() { var z = new Zone(3); var a = Add(z, 1); var b = Add(z, 2, 40, "mage"); var m = z.StartVale([a], [b]); Run(z, 7); z.Leave(2); Assert.Equal(4, m.Teams[0].Count); Assert.Equal(4, m.Teams[1].Count); Assert.True(m.Teams[1].All(o => o.Brain is not null)); Assert.Equal(8, m.Body.Count); Run(z, 5); z.Leave(1); Assert.Empty(z.Players); }
    [Fact] public void MercenarioNaoViraAmigoNemEntraEmGrupo() { var z = new Zone(4); var a = Add(z, 1); var m = z.StartVale([a], []); var bot = m.Teams[1][0]; foreach (var w in new[] { "friend", "trade" }) Do(z, a, w, "ask", bot.Id.ToString()); Do(z, a, "party", "invite", bot.Id.ToString()); Assert.Equal(0, bot.FriendFrom); Assert.Equal(0, bot.InvitedBy); Assert.Equal(0, bot.TradeFrom); }
    [Fact] public void EntradaDaMasmorraLongeDasColunas() { var z = new Zone(5); var a = Add(z, 1, 40); Do(z, a, "crypt", "enter", "cripta"); Assert.True(a.Inst != 0); Assert.Equal(Data.CryptX - 14, a.X); Assert.Equal(Math.PI, a.Yaw); // de frente para o salão, não para a parede
        Assert.Equal((Data.CryptX - 14, Data.CryptZ), Zone.Revive(a)); }
}
