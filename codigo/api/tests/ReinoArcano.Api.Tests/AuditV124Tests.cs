using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ReinoArcano.Api;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class AuditV124Tests
{
    [Fact]
    public void Npgsql_tem_keepalive_e_timeouts_para_evitar_quedas_no_Neon()
    {
        var cs = DbConn.ToNpgsql("postgresql://u:p@ep-test.neon.tech/reino?sslmode=require");
        Assert.Contains("SSL Mode=Require", cs);
        Assert.Contains("Keepalive=30", cs);
        Assert.Contains("Timeout=30", cs);
        Assert.Contains("Command Timeout=30", cs);
        Assert.Contains("Maximum Pool Size=20", cs);
    }

    [Fact]
    public void Forget_limpa_tambem_lista_de_banidos()
    {
        var z = new Zone(124);
        var p = new Player(1, 55, "Banido", Character.FromJson(null, "warrior"));
        z.Join(p);
        Assert.True(z.Moderate(new("ban", 55)));
        Assert.Equal("Banido", z.BanOf(55));

        z.Leave(1);
        z.Forget(55);
        Assert.Null(z.BanOf(55));
    }

    [Fact]
    public async Task SaveAsync_em_lote_atualiza_e_insere_sem_perder_dados()
    {
        await using var conn = new SqliteConnection("Data Source=:memory:");
        await conn.OpenAsync();
        var services = new ServiceCollection();
        services.AddDbContext<ScoresDb>(o => o.UseSqlite(conn));
        await using var sp = services.BuildServiceProvider();
        using (var s = sp.CreateScope())
        {
            var db = s.ServiceProvider.GetRequiredService<ScoresDb>();
            await db.Database.EnsureCreatedAsync();
        }

        var store = new EfCharacterStore(sp.GetRequiredService<IServiceScopeFactory>());
        await store.SaveAsync([
            new SaveRow(1, "warrior", "{\"Level\":5}", 5, 100),
            new SaveRow(0, CharacterSaver.DocKey, "{\"Seq\":1}", 0, 0),
        ]);
        await store.SaveAsync([
            new SaveRow(1, "warrior", "{\"Level\":9}", 9, 500),
            new SaveRow(1, CharacterSaver.VaultKey, "{\"Gold\":250}", 0, 250),
            new SaveRow(2, "mage", "{\"Level\":3}", 3, 40),
        ]);

        Assert.Equal("{\"Level\":9}", await store.LoadAsync(1, "warrior"));
        Assert.Equal("{\"Gold\":250}", await store.LoadAsync(1, CharacterSaver.VaultKey));
        Assert.Equal("{\"Level\":3}", await store.LoadAsync(2, "mage"));
        Assert.Equal("{\"Seq\":1}", await store.LoadAsync(0, CharacterSaver.DocKey));
    }
}
