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
        using var s = scopes.CreateScope(); var db = s.ServiceProvider.GetRequiredService<ScoresDb>();
        foreach (var r in rows)
        {
            var row = await db.Characters.FindAsync(r.Account, r.Cls);
            if (row is null) db.Characters.Add(row = new CharacterRow { AccountId = r.Account, Cls = r.Cls });
            row.Json = r.Json; row.Level = r.Level; row.Gold = r.Gold; row.UpdatedAt = DateTime.UtcNow;
        }
        await db.SaveChangesAsync(); // um SaveChanges = uma transação
    }
}
