using Microsoft.EntityFrameworkCore;

namespace ReinoArcano.Api.World;

public class CharacterRow
{
    public int AccountId { get; set; }
    public string Cls { get; set; } = "";
    public int Level { get; set; }   // fora do JSON para dar para fazer ranking e suporte por SQL
    public long Gold { get; set; }
    public string Json { get; set; } = "{}";
    public DateTime UpdatedAt { get; set; }
}

public class EfCharacterStore(IServiceScopeFactory scopes) : ICharacterStore
{
    public async Task<string?> LoadAsync(int account, string cls)
    {
        using var s = scopes.CreateScope(); var db = s.ServiceProvider.GetRequiredService<ScoresDb>();
        return await db.Characters.AsNoTracking().Where(c => c.AccountId == account && c.Cls == cls).Select(c => c.Json).FirstOrDefaultAsync();
    }
    public async Task SaveAsync(IReadOnlyList<SaveRow> rows)
    {
        if (rows.Count == 0) return;
        using var s = scopes.CreateScope(); var db = s.ServiceProvider.GetRequiredService<ScoresDb>();
        var accs = rows.Select(r => r.Account).Distinct().ToArray();
        var existing = (await db.Characters.Where(c => accs.Contains(c.AccountId)).ToListAsync()).ToDictionary(c => (c.AccountId, c.Cls));
        var now = DateTime.UtcNow;
        foreach (var r in rows)
        {
            if (!existing.TryGetValue((r.Account, r.Cls), out var row))
            {
                row = new CharacterRow { AccountId = r.Account, Cls = r.Cls };
                db.Characters.Add(row); existing[(r.Account, r.Cls)] = row;
            }
            row.Json = r.Json; row.Level = r.Level; row.Gold = r.Gold; row.UpdatedAt = now;
        }
        await db.SaveChangesAsync(); // um SaveChanges = uma transação
    }
}
