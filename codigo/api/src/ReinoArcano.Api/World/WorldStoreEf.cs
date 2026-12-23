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
    public async Task SaveAsync(int account, string cls, string json, int level, long gold)
    {
        using var s = scopes.CreateScope(); var db = s.ServiceProvider.GetRequiredService<ScoresDb>();
        var row = await db.Characters.FindAsync(account, cls);
        if (row is null) db.Characters.Add(row = new CharacterRow { AccountId = account, Cls = cls });
        row.Json = json; row.Level = level; row.Gold = gold; row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
    }
}
