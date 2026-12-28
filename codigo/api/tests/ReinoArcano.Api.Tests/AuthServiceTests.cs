using Microsoft.IdentityModel.JsonWebTokens;
using ReinoArcano.Api;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class AuthServiceTests
{
    private readonly AuthService _auth = new("chave-de-teste-com-mais-de-32-caracteres!!");

    [Fact]
    public void Senha_certa_passa_e_errada_falha()
    {
        var a = new Account { Id = 1, Username = "joao", PasswordHash = _auth.Hash("senha-forte-123") };
        Assert.True(_auth.Verify(a, "senha-forte-123"));
        Assert.False(_auth.Verify(a, "senha-errada"));
    }

    [Fact]
    public void Usuario_inexistente_falha_sem_erro() => Assert.False(_auth.Verify(null, "qualquer"));

    [Fact]
    public void Hash_nao_e_a_senha_e_muda_a_cada_vez()
    {
        var h1 = _auth.Hash("abc12345"); var h2 = _auth.Hash("abc12345");
        Assert.DoesNotContain("abc12345", h1); Assert.NotEqual(h1, h2); // sal aleatório
    }

    [Fact]
    public async Task Token_valido_e_aceito_e_de_outra_chave_nao()
    {
        var token = _auth.CreateToken(new Account { Id = 7, Username = "maga" });
        var ok = await new JsonWebTokenHandler().ValidateTokenAsync(token, _auth.ValidationParameters);
        Assert.True(ok.IsValid);
        var other = new AuthService("outra-chave-completamente-diferente-123456");
        var bad = await new JsonWebTokenHandler().ValidateTokenAsync(token, other.ValidationParameters);
        Assert.False(bad.IsValid);
    }

    [Fact]
    public async Task Token_vencido_e_recusado()
    {
        var token = _auth.CreateToken(new Account { Id = 7, Username = "maga" }, DateTime.UtcNow.AddDays(-40));
        Assert.False((await new JsonWebTokenHandler().ValidateTokenAsync(token, _auth.ValidationParameters)).IsValid);
    }

    [Theory]
    [InlineData("ab", "senha-longa-1")]      // nome curto
    [InlineData("nome com espaço", "senha-longa-1")]
    [InlineData("joao", "curta")]             // senha curta
    public void Entrada_invalida_e_recusada(string u, string p) => Assert.NotNull(AuthService.ValidateInput(new(u, p)));
}

public class RecoveryTests
{
    private readonly AuthService _auth = new("chave-de-teste-com-mais-de-32-caracteres!!");

    [Fact]
    public void Codigo_certo_passa_e_o_antigo_morre_quando_sai_outro()
    {
        var a = new Account { Id = 1, Username = "joao", PasswordHash = _auth.Hash("senha-forte-123") };
        Assert.False(_auth.VerifyRecovery(a, "")); // conta antiga, sem código
        var first = _auth.Renew(a); Assert.True(_auth.VerifyRecovery(a, first.ToLowerInvariant())); Assert.DoesNotContain(Recovery.Normalize(first), a.RecoveryHash!);
        var second = _auth.Renew(a); Assert.False(_auth.VerifyRecovery(a, first)); Assert.True(_auth.VerifyRecovery(a, second)); Assert.False(_auth.VerifyRecovery(null, second));
    }

    [Fact]
    public async Task Login_carrega_o_carimbo_da_senha()
    {
        var t = await new JsonWebTokenHandler().ValidateTokenAsync(_auth.CreateToken(new Account { Id = 7, Username = "maga", Stamp = 3 }), _auth.ValidationParameters);
        Assert.True(t.IsValid); Assert.Equal(3, AuthService.StampOf(new System.Security.Claims.ClaimsPrincipal(t.ClaimsIdentity)));
    }
}
