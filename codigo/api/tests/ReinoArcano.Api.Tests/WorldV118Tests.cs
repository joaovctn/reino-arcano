using ReinoArcano.Api;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v118 — conversa segura e conta apagada.
public class WorldV118Tests
{
    private static (Zone, Player, Player, Player) Three()
    {
        var z = new Zone(5); Player P(int i, string n) { var p = new Player(i, i * 10, n, Character.FromJson(null, "warrior")); z.Join(p); return p; }
        var a = P(1, "Ana"); var b = P(2, "Beto"); var c = P(3, "Caio"); foreach (var p in new[] { a, b, c }) p.Ev.Clear(); return (z, a, b, c);
    }
    private static bool Heard(Player p, string text) => p.Ev.Any(e => (string)e[0] == "chat" && (string)e[3] == text);
    private static void Say(Zone z, Player p, string t) { z.Tick(.9); z.Handle(p, new ChatCmd(t)); }

    [Fact] public void Silenciado_nao_aparece_so_para_quem_silenciou()
    {
        var (z, a, b, c) = Three(); Say(z, b, "oi gente"); Assert.True(Heard(a, "oi gente")); z.Handle(a, new ActCmd("mod", ["mute", "2"])); Say(z, b, "de novo");
        Assert.False(Heard(a, "de novo")); Assert.True(Heard(c, "de novo")); a.Ev.Clear(); z.Handle(b, new ActCmd("party", ["invite", "1"])); z.Handle(b, new ActCmd("friend", ["ask", "1"])); z.Handle(b, new ActCmd("arena", ["ask", "1"])); Assert.False(a.Ev.Any(e => (string)e[0] == "invite"));
        z.Handle(a, new ActCmd("mod", ["unmute", "20"])); Say(z, b, "voltei"); Assert.True(Heard(a, "voltei"));
    }
    [Fact] public void Silenciar_vale_mesmo_depois_que_a_pessoa_saiu_e_ninguem_silencia_a_si_mesmo()
    {
        var (z, a, b, _) = Three(); Say(z, b, "tchau"); z.Leave(2); z.Handle(a, new ActCmd("mod", ["mute", "2"])); Assert.True(z.Muted(10, 20)); z.Handle(a, new ActCmd("mod", ["mute", "1"])); Assert.False(z.Muted(10, 10));
    }
    [Fact] public void Denuncia_leva_as_ultimas_falas_e_uma_por_pessoa()
    {
        var (z, a, b, c) = Three(); for (int i = 0; i < 8; i++) Say(z, b, "fala " + i); z.Handle(a, new ActCmd("mod", ["report", "2", "assedio"]));
        var r = Assert.Single(z.Docs.Reports); Assert.Equal("assedio", r.Why); Assert.Equal(Zone.SpokenLines, r.Lines.Count); Assert.Equal("fala 7", r.Lines[^1]);
        z.Handle(a, new ActCmd("mod", ["report", "2", "spam"])); Assert.Equal("assedio", Assert.Single(z.Docs.Reports).Why); // cedo demais
        for (int i = 0; i < 40; i++) z.Tick(1); z.Handle(a, new ActCmd("mod", ["report", "2", "<b>"])); Assert.Equal("outro", Assert.Single(z.Docs.Reports).Why);
        z.Handle(c, new ActCmd("mod", ["report", "2", "golpe"])); Assert.Equal(2, z.Docs.Reports.Count);
    }
    [Fact] public void Administrador_silencia_suspende_e_desfaz()
    {
        var (z, a, b, _) = Three(); z.ClockFixed = 1000; Assert.True(z.Moderate(new("silence", 20))); a.Ev.Clear(); Say(z, b, "me ouçam"); Assert.False(Heard(a, "me ouçam"));
        z.ClockFixed = 1000 + Zone.SilenceSecs + 1; Say(z, b, "passou"); Assert.True(Heard(a, "passou")); Assert.True(z.Moderate(new("ban", 20))); Assert.Equal("Beto", z.BanOf(20)); Assert.True(z.Moderate(new("clear", 20))); Assert.Null(z.BanOf(20)); Assert.False(z.Moderate(new("ban", 0))); Assert.False(z.Moderate(new("nada", 20)));
    }
    [Fact] public void Palavrao_vira_asterisco_sem_estragar_palavra_normal()
    {
        Assert.Equal("seu ******* feio", Words.Mask("seu c4r4lho feio".Replace("c4r4lho", "caralho"))); foreach (var w in new[] { "CARALHO", "c4ralh0", "pooorra", "Mérda" }) Assert.True(Words.Bad(w), w);
        foreach (var w in new[] { "curso", "escudo", "reputação", "computador", "classe", "rola", "pico", "12", "!!", "Mercado" }) Assert.False(Words.Bad(w), w);
    }
    [Fact] public void Mesma_frase_repetida_nao_enche_a_conversa() { var (z, a, b, _) = Three(); for (int i = 0; i < 6; i++) Say(z, b, "vendo espada"); Assert.Equal(2, a.Ev.Count(e => (string)e[0] == "chat")); }
    [Fact] public void Conta_apagada_some_do_reino_sem_prejudicar_os_outros()
    {
        var (z, a, b, c) = Three(); a.C.Gold = b.C.Gold = c.C.Gold = 50000; z.Handle(a, new ActCmd("clan", ["create", "ABC", "Os Amigos", "#ffffff"])); z.Docs.Clans[0].Members[20] = "Beto";
        z.Docs.Friends[10] = new() { [20] = "Beto" }; z.Docs.Friends[20] = new() { [10] = "Ana" }; z.Docs.Letters[20] = [new Letter { From = 10, Name = "Ana", Text = "oi" }, new Letter { From = 30, Name = "Caio", Text = "opa" }];
        z.Docs.Market.Add(new Listing { Id = 1, Acc = 10, Item = "arma_artesao", Price = 10, End = 999, Bid = 700, BidAcc = 30 }); z.Docs.Market.Add(new Listing { Id = 2, Acc = 20, Item = "arma_artesao", Price = 10, End = 999, Bid = 500, BidAcc = 10 }); z.Docs.Market.Add(new Listing { Id = 3, Acc = 20, Item = "arma_artesao", Price = 10 });
        z.Docs.Ranks.Add(new RankRow { Acc = 10, Cls = "warrior", Name = "Ana" }); z.Docs.Bonds[20] = new Bond { Master = 10 }; z.Docs.Homes[10] = new Homestead(); z.Leave(1); z.Forget(10);
        Assert.Equal(20, Assert.Single(z.Docs.Clans).Owner); Assert.False(z.Docs.Friends[20].ContainsKey(10)); Assert.Equal("opa", Assert.Single(z.Docs.Letters[20]).Text); Assert.Equal(3, Assert.Single(z.Docs.Market).Id);
        Assert.Equal(700L, z.Docs.Mail[30].Gold); Assert.Equal(1, z.Docs.Mail[20].Items.Count); Assert.False(z.Docs.Ranks.Any(r => r.Acc == 10)); Assert.Empty(z.Docs.Bonds); Assert.Empty(z.Docs.Homes); Assert.False(z.Docs.ToJson().Contains("\"Ana\""));
    }
    [Fact] public void Codigo_de_resgate_e_forte_e_facil_de_digitar()
    {
        var c = Recovery.New(); Assert.Equal(19, c.Length); Assert.NotEqual(c, Recovery.New()); Assert.True(Recovery.LooksValid(c)); Assert.Equal(Recovery.Normalize(c), Recovery.Normalize(" " + c.ToLowerInvariant().Replace("-", " ") + " ")); Assert.False(Recovery.LooksValid("ABCD")); Assert.False(Recovery.LooksValid(null)); Assert.Equal(32, Recovery.Alphabet.Distinct().Count());
    }
}
