using Microsoft.EntityFrameworkCore;

namespace ReinoArcano.Api;

// Uma foto por dia do progresso de todo mundo, guardada por 7 dias no próprio banco. Serve para desfazer um erro do JOGO (item sumido, herói estragado).
// Não substitui a cópia do provedor: se o banco inteiro se perder, isto se perde junto. Como voltar atrás está em api/DEPLOY.md.
public class Backups(IServiceScopeFactory scopes, ILogger<Backups> log) : BackgroundService
{
    public const int Days = 7;
    public const string Create = "CREATE TABLE IF NOT EXISTS \"Backups\" (\"Day\" date NOT NULL, \"AccountId\" integer NOT NULL, \"Cls\" varchar(16) NOT NULL, \"Level\" integer NOT NULL, \"Gold\" bigint NOT NULL, \"Json\" text NOT NULL, PRIMARY KEY (\"Day\", \"AccountId\", \"Cls\"))";
    public const string Copy = "INSERT INTO \"Backups\" SELECT CURRENT_DATE, \"AccountId\", \"Cls\", \"Level\", \"Gold\", \"Json\" FROM \"Characters\" ON CONFLICT DO NOTHING";
    public const string Trim = "DELETE FROM \"Backups\" WHERE \"Day\" < CURRENT_DATE - 7";
    public const string Erase = "DELETE FROM \"Backups\" WHERE \"AccountId\" = {0}";
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(40), stop); using var t = new PeriodicTimer(TimeSpan.FromHours(3)); // o servidor gratuito dorme e acorda: por isso olha ao ligar, e não numa hora marcada
            do
            {
                try { using var s = scopes.CreateScope(); var db = s.ServiceProvider.GetRequiredService<ScoresDb>(); if (db.Database.ProviderName?.Contains("Npgsql") != true) return; await db.Database.ExecuteSqlRawAsync(Create, stop); await db.Database.ExecuteSqlRawAsync(Copy, stop); await db.Database.ExecuteSqlRawAsync(Trim, stop); }
                catch (Exception e) when (e is not OperationCanceledException) { log.LogError(e, "Não fez a cópia do dia; tenta de novo em 3 horas"); }
            } while (await t.WaitForNextTickAsync(stop));
        }
        catch (OperationCanceledException) { }
    }
}
