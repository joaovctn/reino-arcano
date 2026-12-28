using System.Text.Json;
using System.Text.RegularExpressions;

namespace ReinoArcano.Api.World;

// A lista de personagens da conta (nome, classe e título). O progresso de verdade é o herói de cada classe; isto aqui é a "plaquinha" dele.
// Antes ela só existia no aparelho: quem entrava em outro via uma lista vazia, embora os heróis estivessem salvos.
public record HeroCard(string? Id, string? Name, string? Cls, string? Title, long At);
public class RosterDoc { public List<HeroCard> List { get; set; } = []; public Dictionary<string, long> Gone { get; set; } = []; }

public static partial class Roster
{
    public const string Key = "_salao"; public const int Max = 12, MaxGone = 60;
    [GeneratedRegex("^[A-Za-z0-9_]{3,40}$")] private static partial Regex IdOk();
    public static RosterDoc Parse(string? json) { try { return string.IsNullOrWhiteSpace(json) ? new() : JsonSerializer.Deserialize<RosterDoc>(json) ?? new(); } catch (JsonException) { return new(); } }
    private static string Text(string? s, int n) { var t = new string((s ?? "").Where(c => !char.IsControl(c) && !"<>&\"'`/\\".Contains(c)).ToArray()).Trim(); return t.Length > n ? t[..n] : t; }
    /// <summary>Junta o que o servidor tem com o que o aparelho mandou. Em cada personagem vale a mudança mais nova, e apagar também é uma mudança: um aparelho nunca desfaz o outro sem querer.</summary>
    public static RosterDoc Merge(RosterDoc have, RosterDoc? sent, long now)
    {
        var gone = new Dictionary<string, long>(); var cards = new Dictionary<string, HeroCard>();
        foreach (var d in new[] { have, sent ?? new() })
        {
            foreach (var (id, at) in (d.Gone ?? []).Take(200)) if (IdOk().IsMatch(id ?? "")) gone[id!] = Math.Max(gone.GetValueOrDefault(id!), Math.Clamp(at, 0, now)); // relógio adiantado não ganha do futuro
            foreach (var c in (d.List ?? []).Take(40))
            {
                if (c is null || !IdOk().IsMatch(c.Id ?? "") || !Data.Classes.ContainsKey(c.Cls ?? "")) continue; var name = Text(c.Name, 18); if (name.Length < 2) continue;
                var n = new HeroCard(c.Id, name, c.Cls, Text(c.Title, 36), Math.Clamp(c.At, 0, now)); if (!cards.TryGetValue(n.Id!, out var o) || n.At > o.At) cards[n.Id!] = n;
            }
        }
        return new() { List = cards.Values.Where(c => !gone.TryGetValue(c.Id!, out var g) || c.At > g).OrderByDescending(c => c.At).Take(Max).ToList(), Gone = gone.OrderByDescending(g => g.Value).Take(MaxGone).ToDictionary(g => g.Key, g => g.Value) };
    }
}
