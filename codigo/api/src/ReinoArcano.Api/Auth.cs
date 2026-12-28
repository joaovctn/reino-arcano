using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace ReinoArcano.Api;

// Contas para salvar o progresso na nuvem.
// Senha: nunca guardamos a senha, só o "hash" do PasswordHasher (PBKDF2 com sal aleatório e
// milhares de iterações: lento de propósito para dificultar ataque de força bruta).
// Login: devolve um JWT (token assinado com HMAC-SHA256) que vale 30 dias. A API confere a
// assinatura em cada requisição; não precisa guardar sessão no servidor.
public class Account
{
    public int Id { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string? RecoveryHash { get; set; } // hash do código de resgate; nulo nas contas antigas até o dono pedir um
    public int Stamp { get; set; }            // sobe a cada troca de senha: os logins antigos param de valer na hora
    public DateTime CreatedAt { get; set; }
}
public class SaveData
{
    public int AccountId { get; set; }
    public string Json { get; set; } = "{}";
    public DateTime UpdatedAt { get; set; }
}
public record AuthInput(string? Username, string? Password);
public record RecoverInput(string? Username, string? Code, string? NewPassword);
public record PasswordInput(string? Password, string? NewPassword = null);
public record SaveInput(string? Json, DateTime? ExpectedUpdatedAt = null);

public partial class AuthService
{
    public const string Issuer = "reino-arcano";
    private readonly SymmetricSecurityKey _key;
    private readonly PasswordHasher<Account> _hasher = new();
    private readonly string _dummyHash;

    public AuthService(string key)
    {
        _key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        _dummyHash = _hasher.HashPassword(new Account(), "senha-falsa-para-igualar-o-tempo");
    }

    [GeneratedRegex("^[A-Za-z0-9_]{3,16}$")]
    private static partial Regex UserPattern();

    public const string StampClaim = "stp";
    public static string? ValidatePassword(string? p) => p is null || p.Length < 8 || p.Length > 128 ? "Senha: de 8 a 128 caracteres" : null;
    public static string? ValidateInput(AuthInput i)
    {
        if (i.Username is null || !UserPattern().IsMatch(i.Username)) return "Nome: 3 a 16 letras, números ou _";
        return ValidatePassword(i.Password);
    }
    public string Hash(string password) => _hasher.HashPassword(new Account(), password);
    public bool Verify(Account? a, string password)
    {
        // usuário inexistente também gasta o tempo de um hash: assim ninguém descobre
        // quais nomes existem medindo o tempo de resposta (enumeração de usuários)
        var result = _hasher.VerifyHashedPassword(a ?? new Account(), a?.PasswordHash ?? _dummyHash, password);
        return a is not null && result != PasswordVerificationResult.Failed;
    }
    // conta que não existe, ou que nunca gerou código, também gasta o tempo de um hash (não entrega quais nomes existem)
    public bool VerifyRecovery(Account? a, string? code)
    {
        var typed = Recovery.Normalize(code); var ok = _hasher.VerifyHashedPassword(a ?? new Account(), a?.RecoveryHash ?? _dummyHash, typed);
        return a?.RecoveryHash is not null && typed.Length == Recovery.Length && ok != PasswordVerificationResult.Failed;
    }
    /// <summary>Gera um código novo e guarda só o hash. O anterior deixa de valer.</summary>
    public string Renew(Account a) { var code = Recovery.New(); a.RecoveryHash = Hash(Recovery.Normalize(code)); return code; }
    public static int StampOf(ClaimsPrincipal u) => int.TryParse(u.FindFirst(StampClaim)?.Value, out var n) ? n : 0; // login de antes desta versão: 0
    public string CreateToken(Account a, DateTime? now = null, bool isAdmin = false)
    {
        var t = now ?? DateTime.UtcNow;
        List<Claim> claims = [new(JwtRegisteredClaimNames.Sub, a.Id.ToString()), new(JwtRegisteredClaimNames.UniqueName, a.Username), new(StampClaim, a.Stamp.ToString())];
        if (isAdmin) claims.Add(new Claim("role", AdminRules.Role));
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer, Audience = Issuer, IssuedAt = t, NotBefore = t, Expires = t.AddDays(30),
            Subject = new ClaimsIdentity(claims),
            SigningCredentials = new SigningCredentials(_key, SecurityAlgorithms.HmacSha256)
        });
    }
    public TokenValidationParameters ValidationParameters => new()
    {
        ValidIssuer = Issuer, ValidAudience = Issuer, IssuerSigningKey = _key,
        ValidateIssuer = true, ValidateAudience = true, ValidateLifetime = true, ValidateIssuerSigningKey = true,
        ClockSkew = TimeSpan.FromMinutes(1)
    };
}
