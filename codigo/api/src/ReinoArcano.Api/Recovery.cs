using System.Security.Cryptography;

namespace ReinoArcano.Api;

// Código de resgate da conta. É a única forma de voltar sem a senha: não pedimos e-mail, então não há dado pessoal para vazar.
// 16 letras de um alfabeto de 32 = 80 bits de sorte. O banco guarda só o hash, como a senha; o código aparece UMA vez para o dono.
public static class Recovery
{
    public const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem I, O, 0 e 1: não dá para confundir ao copiar no papel
    public const int Length = 16;
    public static string New() { var s = RandomNumberGenerator.GetString(Alphabet, Length); return string.Join('-', Enumerable.Range(0, 4).Select(i => s.Substring(i * 4, 4))); }
    // o que a pessoa digitou, sem se importar com traço, espaço ou minúscula
    public static string Normalize(string? typed) => new((typed ?? "").Take(64).Select(char.ToUpperInvariant).Where(Alphabet.Contains).ToArray());
    public static bool LooksValid(string? typed) => Normalize(typed).Length == Length;
}
