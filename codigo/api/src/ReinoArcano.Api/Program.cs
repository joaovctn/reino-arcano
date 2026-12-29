using System.Collections.Concurrent;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using ReinoArcano.Api;
using ReinoArcano.Api.World;

var builder = WebApplication.CreateBuilder(args);

// SQLite: um arquivo só, sem servidor de banco. Suficiente para um placar.
builder.Services.AddDbContext<ScoresDb>(o =>
{
    // Mesmo código, dois bancos: se a conexão for um Postgres (Neon, grátis e permanente), usa Npgsql;
    // senão, SQLite num arquivo local (bom para desenvolver). O Entity Framework esconde a diferença.
    var cs = builder.Configuration.GetConnectionString("Scores") ?? "Data Source=scores.db";
    if (DbConn.IsPostgres(cs)) o.UseNpgsql(DbConn.ToNpgsql(cs), npg => npg.EnableRetryOnFailure(3, TimeSpan.FromSeconds(4), null)); else o.UseSqlite(cs);
});

// Proxy reverso (Render): pega o IP real do jogador (último salto adicionado pelo Render, ForwardLimit = 1),
// evitando que um atacante bloqueie todos os jogadores no rate limit ou forje X-Forwarded-For.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.ForwardLimit = 1;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

// CORS: só o site do jogo (e o localhost de desenvolvimento) podem chamar a API pelo navegador.
var origins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
              ?? ["https://joaovctn.github.io", "http://localhost:8080"];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).WithMethods("GET", "POST", "PUT", "DELETE")
    .WithHeaders("Content-Type", "Authorization", "X-Requested-With", "X-SignalR-User-Agent"))); // os 2 últimos: cabeçalhos do cliente SignalR
builder.Services.AddSignalR(o =>
{
    o.KeepAliveInterval = TimeSpan.FromSeconds(10);
    o.ClientTimeoutInterval = TimeSpan.FromSeconds(45);
    o.HandshakeTimeout = TimeSpan.FromSeconds(30);
});
// mundo online: laço da simulação e gravação dos personagens, cada um no seu serviço
builder.Services.AddSingleton<ICharacterStore, EfCharacterStore>();
builder.Services.AddSingleton<Health>();
builder.Services.AddSingleton<CharacterSaver>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<CharacterSaver>());
builder.Services.AddSingleton<WorldService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<WorldService>());
builder.Services.AddHostedService<Backups>();
builder.Services.AddSingleton<CoopRooms>(); // salas do cooperativo ficam na memória (somem se o servidor reiniciar)

// Rate limit: cada IP pode enviar 5 placares por minuto. Evita spam no ranking.
// (RateLimits:Submit muda o limite — só para o teste de carga local; veja loadtest/LEIAME.md)
var submitLimit = builder.Configuration.GetValue("RateLimits:Submit", 5);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter( // contra força bruta na senha
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("events", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("submit", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = submitLimit, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("save", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("stats", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});

// Segredo das fichas de partida: vem da configuração/variável de ambiente (nunca no código!).
var secret = builder.Configuration["SessionSecret"];
if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
{
    if (!builder.Environment.IsDevelopment()) throw new InvalidOperationException("Configure SessionSecret (32+ caracteres).");
    secret = "segredo-so-para-desenvolvimento-local-123456";
}
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton(sp => new SessionTokens(secret, sp.GetRequiredService<TimeProvider>()));

// Chave dos JWT de login: também vem da configuração
var jwtKey = builder.Configuration["JwtKey"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    if (!builder.Environment.IsDevelopment()) throw new InvalidOperationException("Configure JwtKey (32+ caracteres).");
    jwtKey = "chave-jwt-so-para-desenvolvimento-local-123456";
}
var authService = new AuthService(jwtKey);
var stampCache = new ConcurrentDictionary<int, (int? Stamp, long Until)>();
builder.Services.AddSingleton(authService);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => { o.MapInboundClaims = false; o.TokenValidationParameters = authService.ValidationParameters;
        // o navegador não deixa pôr cabeçalho em WebSocket: o cliente do SignalR manda o token na URL, e só o hub do mundo o aceita assim
        o.Events = new JwtBearerEvents { OnMessageReceived = c => { if (c.HttpContext.Request.Path.StartsWithSegments("/hubs/world") && c.Request.Query["access_token"].ToString() is { Length: > 0 } t) c.Token = t; return Task.CompletedTask; },
            // a assinatura diz que o login é nosso; isto aqui diz que ele AINDA vale: conta apagada ou senha trocada derruba os logins antigos
            OnTokenValidated = async c =>
            {
                if (!int.TryParse(c.Principal?.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id)) { c.Fail("sem conta"); return; }
                var expected = AuthService.StampOf(c.Principal!);
                var nowMs = Environment.TickCount64;
                if (stampCache.TryGetValue(id, out var cached) && cached.Until > nowMs)
                {
                    if (cached.Stamp != expected) c.Fail("login vencido");
                    return;
                }
                try
                {
                    var stamp = await c.HttpContext.RequestServices.GetRequiredService<ScoresDb>().Accounts.Where(a => a.Id == id).Select(a => (int?)a.Stamp).FirstOrDefaultAsync(c.HttpContext.RequestAborted);
                    if (stampCache.Count > 4096) stampCache.Clear();
                    stampCache[id] = (stamp, nowMs + 30_000);
                    if (stamp != expected) c.Fail("login vencido");
                }
                catch (Exception e) when (e is not OperationCanceledException) { c.HttpContext.RequestServices.GetRequiredService<ILogger<AuthService>>().LogWarning(e, "Banco fora do ar: não deu para conferir se o login ainda vale"); } // soluço do banco não pode deslogar todo mundo; sem banco, nada abaixo grava mesmo
            } };
    });
builder.Services.AddAuthorization(o => o.AddPolicy("admin", p => p.RequireClaim("role", AdminRules.Role)));
var admins = builder.Configuration.GetSection("Admins").Get<string[]>() ?? [];

var app = builder.Build();

for (int attempt = 1; ; attempt++)
{
    try
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ScoresDb>();
        db.Database.EnsureCreated();
        // v27: EnsureCreated só cria tabelas novas; ele NÃO adiciona colunas numa tabela que já existe.
        // No Postgres de produção, a coluna Class entra com ALTER TABLE ... IF NOT EXISTS (roda sempre, sem erro).
        var pg = db.Database.ProviderName?.Contains("Npgsql") == true;
        // tabela do mundo online: o banco de produção já existia, então EnsureCreated não a cria sozinho
        db.Database.ExecuteSqlRaw($"CREATE TABLE IF NOT EXISTS \"Characters\" (\"AccountId\" integer NOT NULL, \"Cls\" varchar(16) NOT NULL, \"Level\" integer NOT NULL, \"Gold\" bigint NOT NULL, \"Json\" text NOT NULL, \"UpdatedAt\" {(pg ? "timestamptz" : "TEXT")} NOT NULL, PRIMARY KEY (\"AccountId\", \"Cls\"))");
        if (pg)
        {
            db.Database.ExecuteSqlRaw("ALTER TABLE \"Scores\" ADD COLUMN IF NOT EXISTS \"Class\" text NULL");
            db.Database.ExecuteSqlRaw("ALTER TABLE \"Accounts\" ADD COLUMN IF NOT EXISTS \"RecoveryHash\" text NULL, ADD COLUMN IF NOT EXISTS \"Stamp\" integer NOT NULL DEFAULT 0");
            db.Database.ExecuteSqlRaw(Backups.Create);
        }
        break;
    }
    catch (Exception e) when (attempt < 4)
    {
        app.Logger.LogWarning(e, "Banco ainda acordando no boot (tentativa {Attempt}/4); aguardando 2 s...", attempt);
        Thread.Sleep(2000);
    }
}

app.UseForwardedHeaders();
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["Referrer-Policy"] = "no-referrer";
    ctx.Response.Headers["Permissions-Policy"] = "geolocation=(), microphone=()";
    if (!app.Environment.IsDevelopment())
        ctx.Response.Headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    await next();
});
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.UseDeflateSockets("/hubs/world");

app.MapGet("/health", () => Results.Ok(new { ok = true }));

// v27: filtros opcionais — cls (classe do mago) e week=true (só desde segunda-feira 00:00 UTC)
app.MapGet("/api/scores", async (ScoresDb db, string mode = "battle", int take = 10, string? cls = null, bool week = false) =>
{
    take = Math.Clamp(take, 1, 50);
    var q = db.Scores.AsNoTracking().Where(s => s.Mode == mode);
    if (!string.IsNullOrEmpty(cls)) q = q.Where(s => s.Class == cls);
    if (week)
    {
        var today = DateTime.UtcNow.Date;
        var monday = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
        q = q.Where(s => s.CreatedAt >= monday);
    }
    var list = await q
        .OrderByDescending(s => s.Points).ThenBy(s => s.CreatedAt)
        .Take(take)
        .Select(s => new ScoreOutput(s.Name, s.Points, s.Wave, s.Mode, s.DurationSeconds, s.CreatedAt, s.Class))
        .ToListAsync();
    return Results.Ok(list);
});

app.MapPost("/api/sessions", (SessionTokens tokens) => Results.Ok(new { token = tokens.Issue() })).RequireRateLimiting("submit");

app.MapPost("/api/scores", async (ScoreInput input, ScoresDb db, SessionTokens tokens, IHubContext<ScoresHub> hub) =>
{
    // a duração que vale é a do servidor (da ficha), não a que o cliente diz
    var serverSeconds = tokens.Redeem(input.Token);
    if (serverSeconds is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["token"] = ["Ficha de partida inválida, vencida ou já usada."] });
    input = input with { DurationSeconds = serverSeconds.Value };
    var errors = ScoreValidator.Validate(input);
    // replay: o servidor refaz a conta dos pontos; se não bater, recusa
    var replay = ReplayValidator.Check(input.Replay, input.Score, input.Wave, serverSeconds.Value);
    if (!replay.Ok) errors = [.. errors, replay.Error!];
    var norm = AdminRules.Normalize(input.Name);
    if (await db.Bans.AnyAsync(b => b.Name == norm)) errors = [.. errors, "Este nome foi banido do placar."];
    if (errors.Count > 0)
    {
        // guarda a tentativa recusada (sem IP: só o que veio no placar) para o painel de admin
        db.Rejected.Add(new RejectedScore { Name = (input.Name ?? "").Trim()[..Math.Min(16, (input.Name ?? "").Trim().Length)], Claimed = input.Score, Computed = replay.Computed, Reason = string.Join(" ", errors)[..Math.Min(300, string.Join(" ", errors).Length)], CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["score"] = [.. errors] });
    }

    var score = new Score
    {
        Name = input.Name!.Trim(), Points = input.Score, Wave = input.Wave,
        Mode = input.Mode!, DurationSeconds = input.DurationSeconds, CreatedAt = DateTime.UtcNow,
        Class = ScoreValidator.Classes.Contains(input.Class) ? input.Class : null, // classe desconhecida vira "sem classe"
    };
    db.Scores.Add(score);
    await db.SaveChangesAsync();

    // posição no ranking: quantos têm mais pontos + 1
    var rank = await db.Scores.CountAsync(s => s.Mode == score.Mode && s.Points > score.Points) + 1;
    // placar ao vivo: avisa todo mundo conectado (só os 20 primeiros, para não virar spam)
    if (rank <= 20) await hub.Clients.All.SendAsync("newScore", new LiveScore(score.Name, score.Points, score.Wave, score.Mode, rank));
    return Results.Created($"/api/scores/{score.Id}", new { rank });
}).RequireRateLimiting("submit");

// ---------- contas e progresso na nuvem ----------
app.MapPost("/api/auth/register", async (AuthInput input, ScoresDb db, AuthService auth) =>
{
    if (AuthService.ValidateInput(input) is { } err) return Results.BadRequest(new { error = err });
    // comparação sem diferenciar maiúsculas: no Postgres "Joao" != "joao", e sem isso alguém
    // poderia registrar "JOAO" e virar admin se "joao" estiver em Admins
    var lower = input.Username!.ToLowerInvariant();
    if (await db.Accounts.AnyAsync(a => a.Username.ToLower() == lower)) return Results.Conflict(new { error = "Esse nome já está em uso." });
    var a = new Account { Username = input.Username!, PasswordHash = auth.Hash(input.Password!), CreatedAt = DateTime.UtcNow }; var code = auth.Renew(a);
    db.Accounts.Add(a);
    try { await db.SaveChangesAsync(); }
    catch (DbUpdateException) { return Results.Conflict(new { error = "Esse nome já está em uso." }); }
    var isAdm = AdminRules.IsAdmin(admins, a.Username);
    return Results.Ok(new { token = auth.CreateToken(a, isAdmin: isAdm), username = a.Username, admin = isAdm, recovery = code });
}).RequireRateLimiting("auth");

app.MapPost("/api/auth/login", async (AuthInput input, ScoresDb db, AuthService auth) =>
{
    var lower = (input.Username ?? "").ToLowerInvariant();
    var a = await db.Accounts.FirstOrDefaultAsync(x => x.Username.ToLower() == lower);
    // mesma mensagem para "não existe" e "senha errada": não entrega quais nomes existem
    if (!auth.Verify(a, input.Password ?? "")) return Results.Json(new { error = "Usuário ou senha inválidos." }, statusCode: 401);
    return Results.Ok(new { token = auth.CreateToken(a!, isAdmin: AdminRules.IsAdmin(admins, a!.Username)), username = a!.Username, admin = AdminRules.IsAdmin(admins, a!.Username), noRecovery = a!.RecoveryHash is null });
}).RequireRateLimiting("auth");

// esqueceu a senha: nome + código de resgate. O código usado morre e sai um novo
app.MapPost("/api/auth/recover", async (RecoverInput input, ScoresDb db, AuthService auth, WorldService world) =>
{
    if (AuthService.ValidatePassword(input.NewPassword) is { } err) return Results.BadRequest(new { error = err });
    var lower = (input.Username ?? "").Trim().ToLowerInvariant(); var a = await db.Accounts.FirstOrDefaultAsync(x => x.Username.ToLower() == lower);
    if (!auth.VerifyRecovery(a, input.Code)) return Results.BadRequest(new { error = "Nome ou código de resgate não confere." });
    a!.PasswordHash = auth.Hash(input.NewPassword!); a.Stamp++; var code = auth.Renew(a); await db.SaveChangesAsync(); stampCache.TryRemove(a.Id, out _); await world.KickAsync(a.Id);
    var adm = AdminRules.IsAdmin(admins, a.Username); return Results.Ok(new { token = auth.CreateToken(a, isAdmin: adm), username = a.Username, admin = adm, recovery = code });
}).RequireRateLimiting("auth");
// as três ações abaixo pedem a senha de novo: um aparelho esquecido aberto não basta. Senha errada responde 400, e não 401, para o jogo não achar que o login venceu
app.MapPost("/api/auth/recovery-code", async (PasswordInput input, ClaimsPrincipal user, ScoresDb db, AuthService auth) =>
{
    var a = await db.Accounts.FindAsync(UserId(user)); if (!auth.Verify(a, input.Password ?? "")) return Results.BadRequest(new { error = "Senha incorreta." });
    var code = auth.Renew(a!); await db.SaveChangesAsync(); return Results.Ok(new { recovery = code });
}).RequireAuthorization().RequireRateLimiting("auth");
app.MapPost("/api/auth/password", async (PasswordInput input, ClaimsPrincipal user, ScoresDb db, AuthService auth, WorldService world) =>
{
    if (AuthService.ValidatePassword(input.NewPassword) is { } err) return Results.BadRequest(new { error = err });
    var a = await db.Accounts.FindAsync(UserId(user)); if (!auth.Verify(a, input.Password ?? "")) return Results.BadRequest(new { error = "Senha incorreta." });
    a!.PasswordHash = auth.Hash(input.NewPassword!); a.Stamp++; await db.SaveChangesAsync(); stampCache.TryRemove(a.Id, out _); await world.KickAsync(a.Id); return Results.Ok(new { token = auth.CreateToken(a, isAdmin: AdminRules.IsAdmin(admins, a.Username)) });
}).RequireAuthorization().RequireRateLimiting("auth");
// apagar de verdade: conta, progresso, heróis, baú e o que ela deixou no reino (anúncios, recados, clã, ranking, denúncias que fez)
app.MapPost("/api/auth/delete", async (PasswordInput input, ClaimsPrincipal user, ScoresDb db, AuthService auth, WorldService world) =>
{
    var id = UserId(user); var a = await db.Accounts.FindAsync(id); if (!auth.Verify(a, input.Password ?? "")) return Results.BadRequest(new { error = "Senha incorreta." });
    // com EnableRetryOnFailure, o Npgsql recusa transação aberta à mão: ela precisa rodar inteira dentro da estratégia de repetição
    var ok = await world.ForgetAsync(id, () => db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Characters.Where(c => c.AccountId == id).ExecuteDeleteAsync(); await db.Saves.Where(s => s.AccountId == id).ExecuteDeleteAsync(); await db.Accounts.Where(x => x.Id == id).ExecuteDeleteAsync(); if (db.Database.ProviderName?.Contains("Npgsql") == true) await db.Database.ExecuteSqlRawAsync(Backups.Erase, id); await tx.CommitAsync();
    }));
    if (ok) stampCache.TryRemove(id, out _);
    return ok ? Results.Ok(new { deleted = true }) : Results.Json(new { error = "Não consegui apagar agora. Tente de novo em alguns minutos." }, statusCode: 503);
}).RequireAuthorization().RequireRateLimiting("auth");

static int UserId(ClaimsPrincipal u) => int.Parse(u.FindFirstValue(JwtRegisteredClaimNames.Sub)!);

app.MapGet("/api/save", async (ClaimsPrincipal user, ScoresDb db) =>
{
    var s = await db.Saves.FindAsync(UserId(user));
    return s is null ? Results.NoContent() : Results.Ok(new { json = s.Json, updatedAt = s.UpdatedAt });
}).RequireAuthorization().RequireRateLimiting("save");

app.MapPut("/api/save", async (SaveInput input, ClaimsPrincipal user, ScoresDb db) =>
{
    if (input.Json is null || input.Json.Length > 65536) return Results.BadRequest(new { error = "Progresso grande demais (máx. 64 KB)." });
    try { using var _ = System.Text.Json.JsonDocument.Parse(input.Json); } catch (System.Text.Json.JsonException) { return Results.BadRequest(new { error = "JSON inválido." }); }
    var id = UserId(user); var s = await db.Saves.FindAsync(id);
    if (s is not null && input.ExpectedUpdatedAt is { } exp && Math.Abs((s.UpdatedAt - exp.ToUniversalTime()).TotalMilliseconds) > 5)
        return Results.Conflict(new { error = "Outro aparelho salvou um progresso mais recente.", updatedAt = s.UpdatedAt });
    if (s is null) db.Saves.Add(s = new SaveData { AccountId = id });
    s.Json = input.Json; s.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Ok(new { updatedAt = s.UpdatedAt });
}).RequireAuthorization().RequireRateLimiting("save");

// os heróis que esta conta já tem no mundo online (um por classe): a tela de trocar de personagem mostra o nível de verdade
app.MapGet("/api/world/heroes", async (ClaimsPrincipal user, ScoresDb db) =>
{
    var id = UserId(user);
    return Results.Ok(await db.Characters.AsNoTracking().Where(c => c.AccountId == id && c.Cls != CharacterSaver.VaultKey && c.Cls != Roster.Key).Select(c => new { cls = c.Cls, level = c.Level, gold = c.Gold }).ToListAsync());
}).RequireAuthorization().RequireRateLimiting("save");
// a lista de personagens da conta: o aparelho manda a dele, o servidor junta com a que tem e devolve a que vale
app.MapPost("/api/world/roster", async (RosterDoc? sent, ClaimsPrincipal user, ScoresDb db) =>
{
    var id = UserId(user); var row = await db.Characters.FindAsync(id, Roster.Key); var old = row?.Json; var doc = Roster.Merge(Roster.Parse(old), sent, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()); var json = System.Text.Json.JsonSerializer.Serialize(doc);
    if (json != old) { if (row is null) db.Characters.Add(row = new CharacterRow { AccountId = id, Cls = Roster.Key }); row.Json = json; row.UpdatedAt = DateTime.UtcNow; await db.SaveChangesAsync(); }
    return Results.Ok(doc);
}).RequireAuthorization().RequireRateLimiting("save");

app.MapPost("/api/events", async (EventInput[] batch, ScoresDb db) =>
{
    if (batch.Length is 0 or > 50) return Results.BadRequest();
    var ok = batch.Where(EventValidator.IsValid).Select(e => new GameEvent { Session = e.Session!, Type = e.Type!, Label = e.Label, Value = e.Value, CreatedAt = DateTime.UtcNow }).ToList();
    db.Events.AddRange(ok);
    await db.SaveChangesAsync();
    return Results.Ok(new { accepted = ok.Count });
}).RequireRateLimiting("events");

// resumo das métricas: restrito a admin (v59.7 segurança — evita vazamento de telemetria e DoS de agregação pública)
app.MapGet("/api/stats", async (ScoresDb db) =>
{
    var since = DateTime.UtcNow.AddDays(-30);
    var deaths = await db.Events.Where(e => e.Type == "game_over" && e.CreatedAt > since).Select(e => e.Value).ToListAsync();
    var byType = await db.Events.Where(e => e.CreatedAt > since).GroupBy(e => e.Type).Select(g => new { type = g.Key, count = g.Count() }).ToListAsync();
    var runeFails = await db.Events.Where(e => e.Type == "rune_fail" && e.CreatedAt > since).GroupBy(e => e.Label).Select(g => new { label = g.Key, count = g.Count() }).ToListAsync();
    var sessions = await db.Events.Where(e => e.CreatedAt > since).Select(e => e.Session).Distinct().CountAsync();
    return Results.Ok(new
    {
        sessions,
        averageWaveAtDeath = deaths.Count > 0 ? Math.Round(deaths.Average(), 1) : 0,
        deathsByWave = deaths.GroupBy(w => (int)w).OrderBy(g => g.Key).Select(g => new { wave = g.Key, count = g.Count() }),
        byType,
        runeFails
    });
}).RequireAuthorization("admin").RequireRateLimiting("stats");

// ---------- admin (exige JWT com role=admin) ----------
var adm = app.MapGroup("/api/admin").RequireAuthorization("admin");
adm.MapGet("/rejected", async (ScoresDb db) =>
    Results.Ok(await db.Rejected.AsNoTracking().OrderByDescending(r => r.Id).Take(100).ToListAsync()));
adm.MapDelete("/scores/{id:int}", async (int id, ScoresDb db) =>
{
    var s = await db.Scores.FindAsync(id); if (s is null) return Results.NotFound();
    db.Scores.Remove(s); await db.SaveChangesAsync(); return Results.NoContent();
});
adm.MapGet("/bans", async (ScoresDb db) => Results.Ok(await db.Bans.AsNoTracking().OrderBy(b => b.Name).ToListAsync()));
adm.MapPost("/bans", async (BanInput input, ScoresDb db) =>
{
    var name = AdminRules.Normalize(input.Name);
    if (name.Length is 0 or > 16) return Results.BadRequest(new { error = "Nome inválido." });
    if (await db.Bans.AnyAsync(b => b.Name == name)) return Results.Conflict(new { error = "Já banido." });
    db.Bans.Add(new Ban { Name = name, Reason = (input.Reason ?? "")[..Math.Min(100, (input.Reason ?? "").Length)], CreatedAt = DateTime.UtcNow });
    // remove do placar o que esse nome já tinha (comparação em minúsculas, igual ao banimento)
    var old = await db.Scores.Where(s => s.Name.ToLower() == name).ToListAsync(); db.Scores.RemoveRange(old);
    await db.SaveChangesAsync(); return Results.Ok(new { removed = old.Count });
});

// denúncias de conversa e o que o administrador faz com elas
adm.MapGet("/reports", async (WorldService world) => Results.Ok(await world.ReportsAsync()));
adm.MapPost("/moderate", async (ModInput input, WorldService world) => await world.ModerateAsync(input) ? Results.Ok(new { ok = true }) : Results.BadRequest(new { error = "Pedido inválido." }));

// saúde do servidor: só números, sem nome nem endereço de ninguém
adm.MapGet("/health", async (Health health, WorldService world, ScoresDb db) =>
{
    var sw = System.Diagnostics.Stopwatch.StartNew(); bool dbOk; try { dbOk = await db.Database.CanConnectAsync(); } catch (Exception) { dbOk = false; } var dbMs = Math.Round(sw.Elapsed.TotalMilliseconds);
    using var me = System.Diagnostics.Process.GetCurrentProcess();
    return Results.Ok(new { world = world.Facts(), db = new { ok = dbOk, ms = dbMs }, memMB = me.WorkingSet64 / 1048576, cpuSec = Math.Round(me.TotalProcessorTime.TotalSeconds), pulse = health.Snapshot() });
}).RequireRateLimiting("stats");

// ---------- mapa de calor: restrito a admin (v59.7 segurança) ----------
app.MapGet("/api/stats/heatmap", async (ScoresDb db) =>
{
    var since = DateTime.UtcNow.AddDays(-30);
    var cells = await db.Events.Where(e => e.Type == "death_pos" && e.CreatedAt > since && e.Label != null)
        .GroupBy(e => e.Label).Select(g => new { cell = g.Key, count = g.Count() }).ToListAsync();
    var spells = await db.Events.Where(e => e.Type == "spell_cast" && e.CreatedAt > since && e.Label != null)
        .GroupBy(e => e.Label).Select(g => new { label = g.Key, count = g.Count() }).OrderByDescending(x => x.count).ToListAsync();
    return Results.Ok(new { cells, spells });
}).RequireAuthorization("admin").RequireRateLimiting("stats");

app.MapHub<ScoresHub>("/hubs/scores");
app.MapHub<CoopHub>("/hubs/coop");
app.MapHub<WorldHub>("/hubs/world");
app.MapGet("/api/world", (WorldService w) => Results.Ok(new { online = w.Online, max = Data.MaxPlayers }));

app.Run();

public partial class Program { } // deixa o Program visível para testes de integração
