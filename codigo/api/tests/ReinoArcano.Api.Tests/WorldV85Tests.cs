using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v85: gemas e aparência
public class WorldV85Tests
{
    private static (Zone Z, Player P) Hero() { var z = new Zone(3); var c = Character.FromJson(null, "warrior"); c.Level = 20; c.Gold = 5000; c.Eq["Weapon"] = new BagItem { Uid = "w", Id = "arma_runica" }; c.Bag.Add(new BagItem { Uid = "f", Id = "arma_ferro" }); c.Bag.Add(new BagItem { Uid = "a", Id = "couraca_aco" }); var p = new Player(1, 1, "H", c); z.Join(p); p.X = 0; p.Z = 10; return (z, p); }
    private static void Do(Zone z, Player p, params string[] a) => z.Handle(p, new ActCmd(a[0], a[1..]));

    [Fact]
    public void Gema_encaixa_soma_e_volta_ao_estojo()
    {
        var (z, p) = Hero(); p.C.Gems["rubi:3"] = 1; var atk = p.C.Atk; Do(z, p, "gem", "set", "w", "rubi:3"); Assert.Equal("rubi:3", p.C.Eq["Weapon"].Gem); Assert.False(p.C.Gems.ContainsKey("rubi:3")); Assert.True(p.C.Atk > atk * 1.07);
        Do(z, p, "gem", "set", "w", "rubi:3"); Assert.False(p.C.Gems.ContainsKey("rubi:3")); // sem gema no estojo, nada acontece
        var gold = p.C.Gold; Do(z, p, "gem", "pull", "w", ""); Assert.Null(p.C.Eq["Weapon"].Gem); Assert.Equal(1, p.C.Gems["rubi:3"]); Assert.True(p.C.Gold < gold);
        p.C.Gems["safira:1"] = 1; Do(z, p, "gem", "set", "f", "safira:1"); Assert.Null(p.C.Bag.First(b => b.Uid == "f").Gem); // item comum não tem encaixe
    }
    [Fact]
    public void Tres_gemas_viram_uma_melhor_e_vender_devolve_a_gema()
    {
        var (z, p) = Hero(); p.C.Gems["topazio:1"] = 4; Do(z, p, "gem", "join", "", "topazio:1"); Assert.Equal(1, p.C.Gems["topazio:1"]); Assert.Equal(1, p.C.Gems["topazio:2"]); Do(z, p, "gem", "join", "", "topazio:1"); Assert.Equal(1, p.C.Gems["topazio:2"]);
        Do(z, p, "gem", "set", "a", "topazio:2"); z.Handle(p, new SellCmd("a")); Assert.Equal(1, p.C.Gems["topazio:2"]);
        p.C.Gold = 10; Do(z, p, "gem", "buy", "", "rubi:1"); Assert.False(p.C.Gems.ContainsKey("rubi:1")); p.C.Gold = 5000; Do(z, p, "gem", "buy", "", "rubi:3"); Assert.False(p.C.Gems.ContainsKey("rubi:3")); // só vende grau 1
    }
    [Fact]
    public void Esconder_o_elmo_vale_para_todos_e_nao_muda_a_defesa()
    {
        var (z, p) = Hero(); var def = p.C.Armor; var ver = p.Ver; Do(z, p, "look", "Helm", "off"); Assert.True(Zone.Looks(p.C).Any(x => (string)x[0] == "-elmo")); Assert.Equal(def, p.C.Armor); Assert.True(p.Ver > ver);
        Assert.True(Zone.Looks(Character.FromJson(p.C.ToJson(), "warrior")).Any(x => (string)x[0] == "-elmo")); // continua assim depois de sair e voltar
        Do(z, p, "look", "Helm", "qualquer"); Assert.False(Zone.Looks(p.C).Any(x => (string)x[0] == "-elmo")); Assert.False(p.C.Look.ContainsKey("Helm"));
    }
    [Fact]
    public void Aparencia_troca_o_que_se_ve_e_nao_o_que_vale()
    {
        var (z, p) = Hero(); var atk = p.C.Atk; Do(z, p, "look", "Weapon", "arma_ferro"); Assert.Equal("arma_ferro", (string)Zone.Looks(p.C).Single()[0]); Assert.Equal(atk, p.C.Atk);
        Do(z, p, "look", "Weapon", "lamina_malakor"); Assert.Equal("arma_ferro", p.C.Look["Weapon"]); // nunca teve: não pode vestir a aparência
        Do(z, p, "look", "Weapon", "couraca_aco"); Assert.Equal("arma_ferro", p.C.Look["Weapon"]); // lugar errado do corpo
        z.Handle(p, new SellCmd("f")); Assert.True(Character.FromJson(p.C.ToJson(), "warrior").Ward.Contains("arma_ferro")); Do(z, p, "look", "Weapon", ""); Assert.Equal("arma_runica", (string)Zone.Looks(p.C).Single()[0]);
    }
}
