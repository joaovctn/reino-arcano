using System.Text.Json;
using ReinoArcano.Api;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class ReplayValidatorTests
{
    // monta o replay a partir de um JSON, igual ao que o jogo manda
    private static JsonElement[][] R(string json) => JsonSerializer.Deserialize<JsonElement[][]>(json)!;

    [Fact]
    public void Replay_honesto_passa_e_a_conta_bate()
    {
        // onda 1, cavaleiro (10), arqueiro em combo 2 (20 * 1,25 = 25), combo de magias (50), casa destruída (25)
        var r = ReplayValidator.Check(R("""[[0,"w",1],[3.2,"k","knight",1],[4.0,"k","archer",2],[5,"c"],[6,"d","b"]]"""), 110, 1, 60);
        Assert.True(r.Ok, r.Error); Assert.Equal(110, r.Computed);
    }

    [Fact]
    public void Pontuacao_inflada_e_recusada() =>
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[3,"k","knight",1]]"""), 5000, 1, 60).Ok);

    [Fact]
    public void Eventos_fora_de_ordem_sao_recusados() =>
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[9,"k","knight",1],[2,"k","knight",1]]"""), 20, 1, 60).Ok);

    [Fact]
    public void Evento_depois_do_fim_da_partida_e_recusado() =>
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[500,"k","knight",1]]"""), 10, 1, 60).Ok);

    [Fact]
    public void Matar_rapido_demais_e_recusado()
    {
        var kills = string.Join(",", Enumerable.Range(0, 40).Select(i => $"[10.{i:00},\"k\",\"knight\",1]"));
        Assert.False(ReplayValidator.Check(R($"[[0,\"w\",1],{kills}]"), 400, 1, 60).Ok);
    }

    [Fact]
    public void Inimigo_inventado_e_recusado() =>
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[3,"k","deus",1]]"""), 10, 1, 60).Ok);

    [Fact]
    public void Arredonda_como_o_javascript()
    {
        // knight (10) combo 1 = 10; knight combo 2 = 12,5 -> 13; wisp (15) combo 3 = 22,5 -> 23 (JS arredonda .5 para cima)
        var r = ReplayValidator.Check(R("""[[0,"w",1],[1,"k","knight",1],[2,"k","knight",2],[3,"k","wisp",3]]"""), 46, 1, 60);
        Assert.True(r.Ok, r.Error); Assert.Equal(46, r.Computed);
    }

    [Fact]
    public void Salto_de_combo_e_recusado()
    {
        // combo 500 na primeira morte ou pular de 1 para 4 deve ser recusado
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[1,"k","knight",500]]"""), 1258, 1, 60).Ok);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[1,"k","knight",1],[2,"k","knight",4]]"""), 28, 1, 60).Ok);
    }

    [Fact]
    public void Chefe_em_onda_impossivel_e_recusado()
    {
        // dragão na onda 1 não existe; dois chefes na mesma onda também não
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[2,"k","dragon",1]]"""), 1000, 1, 60).Ok);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[3,"w",2],[6,"w",3],[7,"k","dragon",1],[8,"k","dragon",2]]"""), 2250, 3, 60).Ok);
        Assert.True(ReplayValidator.Check(R("""[[0,"w",1],[3,"w",2],[6,"w",3],[7,"k","dragon",1]]"""), 1000, 3, 60).Ok);
    }

    [Fact]
    public void Estilo_multiplica_os_pontos()
    {
        // guardião (45) com estilo ×2 (5 magias diferentes seguidas) = 90
        var r = ReplayValidator.Check(R("""[[0,"w",1],[2,"k","warden",1,2]]"""), 90, 1, 60);
        Assert.True(r.Ok, r.Error); Assert.Equal(90, r.Computed);
    }

    [Theory]
    [InlineData(5)]     // acima do máximo (3)
    [InlineData(1.3)]   // fora dos passos de 0,25
    [InlineData(0.5)]   // abaixo de 1 não existe
    public void Estilo_impossivel_e_recusado(double style) =>
        Assert.False(ReplayValidator.Check(R($"[[0,\"w\",1],[2,\"k\",\"knight\",1,{style.ToString(System.Globalization.CultureInfo.InvariantCulture)}]]"), 10, 1, 60).Ok);

    [Fact]
    public void Combos_rapido_demais_sao_recusados()
    {
        var combos = string.Join(",", Enumerable.Range(0, 10).Select(i => $"[5.0{i},\"c\"]"));
        Assert.False(ReplayValidator.Check(R($"[[0,\"w\",1],{combos}]"), 500, 1, 60).Ok);
    }

    [Fact]
    public void Destruicao_rapida_demais_e_recusada()
    {
        var breaks = string.Join(",", Enumerable.Range(0, 40).Select(i => $"[5.{i:00},\"d\",\"b\"]"));
        Assert.False(ReplayValidator.Check(R($"[[0,\"w\",1],{breaks}]"), 1000, 1, 60).Ok);
    }

    [Fact]
    public void Ondas_rapido_demais_sao_recusadas()
    {
        // tentar pular da onda 1 para a 2 em 0,5 s (exploração para inflar o teto de pontos)
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[0.5,"w",2]]"""), 0, 2, 60).Ok);
        // com intervalo normal (>= 2 s), passa
        Assert.True(ReplayValidator.Check(R("""[[0,"w",1],[3.0,"w",2]]"""), 0, 2, 60).Ok);
    }

    [Fact]
    public void Evento_nulo_ou_decimal_nao_derruba_servidor()
    {
        Assert.False(ReplayValidator.Check(R("""[null]"""), 0, 0, 60).Ok);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1.5]]"""), 0, 1, 60).Ok);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[1,"k","knight",1.5]]"""), 10, 1, 60).Ok);
    }

    [Fact]
    public void Inimigos_dos_temas_da_semana_valem_pontos()
    {
        var r = ReplayValidator.Check(R("""[[0,"w",1],[1,"k","harpy",1],[9,"k","mirror",1],[18,"k","digger",1]]"""), 97, 1, 60);
        Assert.True(r.Ok, r.Error); Assert.Equal(97, r.Computed);
    }

    [Fact]
    public void Eclipse_dobra_os_pontos_mas_nao_a_partida_inteira()
    {
        var ok = ReplayValidator.Check(R("""[[0,"w",1],[2,"x",2],[3,"k","golem",1],[50,"x",1],[60,"k","golem",1]]"""), 150, 1, 120);
        Assert.True(ok.Ok, ok.Error); Assert.Equal(150, ok.Computed);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[0,"x",2],[900,"k","golem",1]]"""), 100, 1, 1000).Ok);
        Assert.False(ReplayValidator.Check(R("""[[0,"w",1],[0,"x",50],[5,"k","golem",1]]"""), 2500, 1, 60).Ok);
    }

    [Fact]
    public void Chefe_de_regiao_e_aceito_em_qualquer_onda_com_teto()
    {
        Assert.True(ReplayValidator.Check(R("""[[0,"w",1],[40,"k","lich",1]]"""), 500, 1, 60).Ok);
        var many = string.Join(",", Enumerable.Range(1, 4).Select(i => $"[{20 + i * 8},\"k\",\"lich\",1]"));
        Assert.False(ReplayValidator.Check(R($"[[0,\"w\",1],{many}]"), 4 * 500, 1, 90).Ok);
    }
}
