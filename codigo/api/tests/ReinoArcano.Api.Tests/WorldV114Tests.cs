using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV114Tests
{
    private static HeroCard C(string id, string name, long at, string cls = "warrior") => new(id, name, cls, "", at);
    [Fact]
    public void Dois_aparelhos_somam_e_vale_a_mudanca_mais_nova()
    {
        var cel = Roster.Merge(new(), new() { List = [C("ch_a", "Kael", 10)] }, 100); var pc = Roster.Merge(cel, new() { List = [C("ch_b", "Lyra", 20, "mage")] }, 100); Assert.Equal(2, pc.List.Count);
        var velho = Roster.Merge(pc, new() { List = [C("ch_a", "Antigo", 5)] }, 100); Assert.Equal("Kael", velho.List.Single(c => c.Id == "ch_a").Name); var novo = Roster.Merge(pc, new() { List = [C("ch_a", "Novo", 50)] }, 100); Assert.Equal("Novo", novo.List.Single(c => c.Id == "ch_a").Name);
    }
    [Fact]
    public void Apagado_nao_volta_quando_o_outro_aparelho_manda_a_lista_velha()
    {
        var a = Roster.Merge(new(), new() { List = [C("ch_a", "Kael", 10)] }, 100); var b = Roster.Merge(a, new() { Gone = new() { ["ch_a"] = 30 } }, 100); Assert.Equal(0, b.List.Count);
        Assert.Equal(0, Roster.Merge(Roster.Parse(System.Text.Json.JsonSerializer.Serialize(b)), new() { List = [C("ch_a", "Kael", 10)] }, 100).List.Count);
    }
    [Fact]
    public void Nao_confia_no_que_o_aparelho_manda()
    {
        var r = Roster.Merge(new(), new() { List = [C("ch_a", "<b>Zed</b>", 999999), C("x y", "Ruim", 1), C("ch_c", "Zed", 1, "deus"), C("ch_d", "a", 1), null!] }, 100); var c = r.List.Single(); Assert.Equal("bZedb", c.Name); Assert.Equal(100L, c.At);
        var many = new RosterDoc { List = Enumerable.Range(0, 40).Select(i => C($"ch_{i:00}", "Nome", i)).ToList() }; Assert.Equal(Roster.Max, Roster.Merge(new(), many, 100).List.Count); Assert.Equal(0, Roster.Parse("{lixo").List.Count);
    }
}
