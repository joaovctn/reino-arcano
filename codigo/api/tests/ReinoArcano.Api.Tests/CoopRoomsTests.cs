using ReinoArcano.Api;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class CoopRoomsTests
{
    [Fact]
    public void Dono_cria_convidado_entra_e_cada_um_so_fala_com_o_outro()
    {
        var r = new CoopRooms();
        Assert.True(r.TryHost("h", "ABCDEF", "1.1.1.1"));
        Assert.Equal("h", r.TryJoin("g", "ABCDEF"));
        Assert.Equal("g", r.PeerOf("h"));
        Assert.Equal("h", r.PeerOf("g"));
        Assert.Null(r.PeerOf("intruso")); // quem não está na sala não manda mensagem para ninguém
    }

    [Fact]
    public void Codigo_repetido_ou_sala_cheia_e_recusado()
    {
        var r = new CoopRooms();
        Assert.True(r.TryHost("h", "ABCDEF", "1.1.1.1"));
        Assert.False(r.TryHost("h2", "ABCDEF", "1.1.1.2")); // código em uso
        Assert.Equal("h", r.TryJoin("g", "ABCDEF"));
        Assert.Null(r.TryJoin("g2", "ABCDEF"));             // já tem convidado
        Assert.Null(r.TryJoin("g3", "ZZZZZZ"));             // sala não existe
    }

    [Theory]
    [InlineData("abcdef")] [InlineData("ABCD")] [InlineData("AB1DEF")] [InlineData(null)]
    public void Codigo_invalido(string? code) => Assert.False(CoopRooms.ValidCode(code));

    [Fact]
    public void Dono_sai_fecha_a_sala_convidado_sai_libera_a_vaga()
    {
        var r = new CoopRooms();
        r.TryHost("h", "ABCDEF", "1.1.1.1"); r.TryJoin("g", "ABCDEF");
        Assert.Equal("h", r.Leave("g"));                 // convidado saiu: avisa o dono
        Assert.Equal("h", r.TryJoin("g2", "ABCDEF"));    // vaga liberada
        Assert.Equal("g2", r.Leave("h"));                // dono saiu: avisa o convidado
        Assert.Null(r.TryJoin("g3", "ABCDEF"));          // sala fechada
        Assert.Null(r.PeerOf("g2"));
    }

    [Fact]
    public void Repasse_limitado_por_segundo()
    {
        var r = new CoopRooms();
        for (int i = 0; i < CoopRooms.MaxRelayPerSec; i++) Assert.True(r.AllowRelay("a", 100));
        Assert.False(r.AllowRelay("a", 100)); // passou do limite neste segundo
        Assert.True(r.AllowRelay("b", 100));  // outro jogador não é afetado
        Assert.True(r.AllowRelay("a", 101));  // segundo novo, contador zera
    }

    [Fact]
    public void Praca_limita_vagas_globais_por_ip_e_mensagens_por_segundo()
    {
        var r = new CoopRooms();
        // Um único IP não pode ocupar mais que MaxPlazaPerIp vagas (anti-DoS respeitando CGNAT)
        for (int i = 0; i < CoopRooms.MaxPlazaPerIp; i++) Assert.True(r.PlazaAdd($"same{i}", "9.9.9.9"));
        Assert.False(r.PlazaAdd("same_extra", "9.9.9.9"));

        // Limpa e testa teto global com IPs distintos
        var r2 = new CoopRooms();
        for (int i = 0; i < CoopRooms.PlazaMax; i++) Assert.True(r2.PlazaAdd($"p{i}", $"10.0.0.{i}"));
        Assert.False(r2.PlazaAdd("extra", "10.0.1.1")); // praça cheia
        Assert.True(r2.PlazaRemove("p0"));
        Assert.True(r2.PlazaAdd("extra", "10.0.1.1"));  // vaga liberada

        for (int i = 0; i < CoopRooms.MaxPlazaPerSec; i++) Assert.True(r2.AllowPlaza("p1", 200));
        Assert.False(r2.AllowPlaza("p1", 200)); // limite próprio da praça (5/s)
        Assert.True(r2.AllowPlaza("p1", 201));
    }

    [Fact]
    public void Tentativas_falhas_de_join_sao_limitadas_por_ip()
    {
        var r = new CoopRooms();
        for (int i = 0; i < CoopRooms.MaxJoinFailsPerMin; i++)
        {
            Assert.True(r.AllowJoinAttempt("5.5.5.5", 42));
            r.RecordJoinFail("5.5.5.5", 42);
        }
        Assert.False(r.AllowJoinAttempt("5.5.5.5", 42));
        Assert.True(r.AllowJoinAttempt("5.5.5.5", 43)); // minuto seguinte libera
    }

    [Fact]
    public void Ipv6_conta_por_bloco_e_ipv4_mapeado_vira_ipv4()
    {
        string K(string ip) => CoopRooms.ClientKey(System.Net.IPAddress.Parse(ip));
        Assert.Equal(K("2804:14c:1:2::1"), K("2804:14c:1:2:ffff::9"));
        Assert.True(K("2804:14c:1:2::1") != K("2804:14c:1:3::1"));
        Assert.Equal("187.1.2.3", K("::ffff:187.1.2.3"));
        Assert.Equal("anon", CoopRooms.ClientKey(null));
    }

    [Fact]
    public void Contadores_por_ip_nao_acumulam_memoria()
    {
        var r = new CoopRooms();
        for (int i = 0; i < 300; i++) { r.RecordJoinFail($"1.1.{i / 250}.{i % 250}", 7); }
        r.RecordJoinFail("2.2.2.2", 8);          // minuto novo: os 300 antigos saem
        Assert.Equal(1, r.TrackedIps);
        Assert.True(r.PlazaAdd("p", "3.3.3.3")); Assert.True(r.PlazaRemove("p"));
        Assert.True(r.TryHost("h", "ABCDEF", "3.3.3.3")); r.Leave("h");
        Assert.Equal(1, r.TrackedIps);
    }
}
