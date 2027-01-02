using System.Collections.Concurrent;
using System.Diagnostics;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR;

namespace ReinoArcano.Api.World;

public record SaveRow(int Account, string Cls, string Json, int Level, long Gold);

public interface ICharacterStore
{
    Task<string?> LoadAsync(int account, string cls);
    Task SaveAsync(IReadOnlyList<SaveRow> rows); // tudo ou nada: uma troca nunca grava só um dos lados
}

// ---------- gravação separada do laço ----------
// O laço do mundo NUNCA espera o banco: ele deixa aqui uma foto do personagem e segue. Um banco lento atrasa
// a gravação, não a luta. Só a foto mais nova de cada personagem importa, então a fila nunca cresce sem limite.
public class CharacterSaver(ICharacterStore store, ILogger<CharacterSaver> log, Health health) : BackgroundService
{
    public const string VaultKey = "_bau"; // baú da conta, na mesma tabela e na mesma transação do herói
    public const string DocKey = "_reino"; // conta 0: mercado, clãs e ranking
    private readonly object gate = new(); private readonly SemaphoreSlim writing = new(1, 1);
    private readonly Dictionary<(int, string), SaveRow> pending = [];
    // tudo que mudou no mesmo instante entra na fila de uma vez; a gravação nunca enxerga metade de uma troca
    public void Queue(IEnumerable<Player> ps, WorldDocs? docs)
    {
        var rows = new List<SaveRow>(); foreach (var p in ps) { if (p.Brain is not null) continue; Zone.StorePos(p); p.Dirty = false; rows.Add(new SaveRow(p.Account, p.C.Cls, p.C.ToJson(), p.C.Level, p.C.Gold)); if (p.Vault.Used) rows.Add(new SaveRow(p.Account, VaultKey, p.Vault.ToJson(), 0, p.Vault.Gold)); }
        if (docs is not null) rows.Add(new SaveRow(0, DocKey, docs.ToJson(), 0, 0));
        lock (gate) foreach (var r in rows) if (!erased.Contains(r.Account)) pending[(r.Account, r.Cls)] = r;
    }
    // conta sendo apagada: joga fora o que estava na fila e não aceita mais nada dela. Espera a gravação em andamento terminar, senão ela recriaria o herói
    private readonly HashSet<int> erased = [];
    public async Task EraseAsync(int account) { lock (gate) { erased.Add(account); foreach (var k in pending.Keys.Where(k => k.Item1 == account).ToArray()) pending.Remove(k); } await writing.WaitAsync(); writing.Release(); }
    public void Unerase(int account) { lock (gate) erased.Remove(account); }
    // saiu e voltou antes de gravar? A foto na memória é mais nova que o banco.
    public async Task<string?> LoadAsync(int account, string cls) { lock (gate) if (pending.TryGetValue((account, cls), out var r)) return r.Json; return await store.LoadAsync(account, cls); }

    public async Task FlushAsync()
    {
        await writing.WaitAsync(); var sw = Stopwatch.StartNew(); var wrote = false;
        try
        {
            SaveRow[] rows; lock (gate) rows = [.. pending.Values]; if (rows.Length == 0) return; wrote = true;
            await store.SaveAsync(rows); health.Save(sw.Elapsed.TotalMilliseconds, true);
            lock (gate) foreach (var r in rows) if (pending.TryGetValue((r.Account, r.Cls), out var now) && ReferenceEquals(now, r)) pending.Remove((r.Account, r.Cls)); // chegou uma mais nova enquanto gravava? fica para o próximo ciclo
        }
        catch (Exception e) { log.LogError(e, "Não gravou o mundo; tenta de novo no próximo ciclo"); if (wrote) health.Save(sw.Elapsed.TotalMilliseconds, false); health.Error("gravação", e); }
        finally { writing.Release(); }
    }
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var t = new PeriodicTimer(TimeSpan.FromSeconds(4));
        try { while (await t.WaitForNextTickAsync(stop)) await FlushAsync(); } catch (OperationCanceledException) { }
    }
}

public class Session(Player p, HubCallerContext ctx)
{
    public readonly Player P = p; public readonly HubCallerContext Ctx = ctx; public MoveCmd? Move; public Task Sending = Task.CompletedTask; public int Lag;
    private long sec; private int n;
    public bool Allow() { var s = Environment.TickCount64 / 1000; if (s != sec) { sec = s; n = 0; } return ++n <= 45; } // o jogo manda ~10 posições + ~12 ações por segundo
}

public class WorldService(IHubContext<WorldHub> hub, CharacterSaver saver, ILogger<WorldService> log, Health health) : BackgroundService
{
    private readonly Zone zone = new();
    private readonly ConcurrentDictionary<string, Session> byConn = new();
    private readonly ConcurrentDictionary<int, string> byAccount = new();
    private readonly ConcurrentDictionary<int, Player> away = new(); // caiu da internet: o herói espera no mundo por um tempo
    private readonly ConcurrentDictionary<int, SemaphoreSlim> gates = new();
    // fila com teto: se encher, o pedido novo é recusado em vez de o servidor engolir memória
    private readonly Channel<Action> inbox = Channel.CreateBounded<Action>(new BoundedChannelOptions(4096) { SingleReader = true, FullMode = BoundedChannelFullMode.Wait });
    private volatile bool ready; private int nextId; private readonly SemaphoreSlim awake = new(0, 1);
    public int Online => byConn.Count;
    // números do mundo para o painel: leitura solta, sem parar o laço; um valor velho de um passo não faz mal
    public object Facts() => new { online = byConn.Count, max = Data.MaxPlayers, ready, mobs = zone.Mobs.Count, market = zone.Docs.Market.Count, clans = zone.Docs.Clans.Count };

    private Task<bool> RunAsync(Action a) // executa dentro do laço e avisa quando terminou
    {
        var tcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        if (!inbox.Writer.TryWrite(() => { try { a(); tcs.SetResult(true); } catch (Exception e) { tcs.SetException(e); } })) tcs.SetResult(false);
        try { awake.Release(); } catch (SemaphoreFullException) { /* já estava acordando */ }
        return tcs.Task;
    }

    public async Task<object?> EnterAsync(HubCallerContext ctx, int account, string name, string cls)
    {
        if (!ready) return new { error = "O reino está acordando. Tente de novo em alguns segundos." };
        if (!Data.Classes.ContainsKey(cls) || byConn.ContainsKey(ctx.ConnectionId)) return null;
        var banned = false;
        if (!await RunAsync(() => banned = zone.BanOf(account) is not null)) return new { error = "Servidor ocupado." };
        if (banned) return new { error = "Esta conta está suspensa pela administração." };
        var gate = gates.GetOrAdd(account, _ => new SemaphoreSlim(1, 1)); await gate.WaitAsync();
        try
        {
            if (forgotten.ContainsKey(account)) return new { error = "Esta conta foi apagada." };
            // uma sessão por conta: a nova expulsa a antiga. Só carrego o personagem depois que a antiga saiu e foi
            // guardada — é isto que impede duplicar item abrindo o jogo em duas abas.
            // Mesma conta e mesma classe: a conexão nova assume o MESMO herói que já está no mundo, no mesmo lugar. Como não há segunda cópia, não há o que duplicar.
            Player? kept = null;
            if (byAccount.TryGetValue(account, out var old) && byConn.TryGetValue(old, out var os))
            {
                await hub.Clients.Client(old).SendAsync("kicked");
                if (os.P.C.Cls == cls && byConn.TryRemove(old, out _)) { kept = os.P; byAccount.TryRemove(account, out _); } else await LeaveCoreAsync(old);
                os.Ctx.Abort();
            }
            else if (away.TryRemove(account, out var gone)) { if (gone.C.Cls == cls) kept = gone; else await RunAsync(() => { zone.Leave(gone.Id); saver.Queue([gone], zone.Docs); }); }
            if (kept is not null)
            {
                byConn[ctx.ConnectionId] = new Session(kept, ctx); byAccount[account] = ctx.ConnectionId;
                await RunAsync(() => zone.Back(kept)); if (ctx.ConnectionAborted.IsCancellationRequested) { await DropCoreAsync(ctx.ConnectionId); return null; }
                return new { id = kept.Id, x = kept.X, z = kept.Z, cat = Zone.Catalog(), back = 1 };
            }
            if (byConn.Count >= Data.MaxPlayers) return new { error = "O reino está cheio. Tente de novo em instantes." };
            string? charJson, vaultJson;
            try { charJson = await saver.LoadAsync(account, cls); vaultJson = await saver.LoadAsync(account, CharacterSaver.VaultKey); }
            catch (Exception e) { log.LogWarning(e, "Banco ocupado ao carregar herói {Account}", account); health.Error("entrada", e); return new { error = "O reino está acordando. Tente de novo em alguns segundos." }; }
            var c = Character.FromJson(charJson, cls); var p = new Player(Interlocked.Increment(ref nextId), account, name, c) { Vault = Vault.FromJson(vaultJson) }; var s = new Session(p, ctx);
            if (ctx.ConnectionAborted.IsCancellationRequested) return null;
            byConn[ctx.ConnectionId] = s; byAccount[account] = ctx.ConnectionId;
            if (!await RunAsync(() => zone.Join(p))) { byConn.TryRemove(ctx.ConnectionId, out _); byAccount.TryRemove(account, out _); return new { error = "Servidor ocupado." }; }
            if (ctx.ConnectionAborted.IsCancellationRequested) { await LeaveCoreAsync(ctx.ConnectionId); return null; }
            return new { id = p.Id, x = p.X, z = p.Z, cat = Zone.Catalog() };
        }
        finally { gate.Release(); }
    }
    private readonly ConcurrentDictionary<int, byte> forgotten = new();
    // apagar a conta: tira do mundo sem gravar, apaga do banco e só então limpa os documentos do reino. Se o banco falhar, a conta continua como estava
    public async Task<bool> ForgetAsync(int account, Func<Task> eraseDb)
    {
        if (!ready) return false; var gate = gates.GetOrAdd(account, _ => new SemaphoreSlim(1, 1)); await gate.WaitAsync();
        try
        {
            if (byAccount.TryGetValue(account, out var conn) && byConn.TryGetValue(conn, out var s)) { await hub.Clients.Client(conn).SendAsync("kicked"); await LeaveCoreAsync(conn); s.Ctx.Abort(); }
            if (away.TryRemove(account, out var gone)) await RunAsync(() => { zone.Leave(gone.Id); saver.Queue([gone], zone.Docs); });
            await saver.FlushAsync(); await saver.EraseAsync(account);
            try { await eraseDb(); } catch (Exception e) { log.LogError(e, "Não apagou a conta"); health.Error("apagar conta", e); saver.Unerase(account); return false; }
            forgotten[account] = 1; await RunAsync(() => { zone.Forget(account); saver.Queue([], zone.Docs); }); return true;
        }
        finally { gate.Release(); }
    }
    // senha trocada: quem estiver dentro com o login antigo sai (o progresso é guardado, como em qualquer saída)
    public async Task KickAsync(int account) { if (byAccount.TryGetValue(account, out var conn) && byConn.TryGetValue(conn, out var s)) { await hub.Clients.Client(conn).SendAsync("kicked"); await LeaveAsync(conn); s.Ctx.Abort(); } }
    public async Task<object> ReportsAsync() { object r = new { }; await RunAsync(() => r = zone.Reports()); return r; }
    public async Task<bool> ModerateAsync(ModInput i)
    {
        var ok = false; await RunAsync(() => { ok = zone.Moderate(i); if (ok) saver.Queue([], zone.Docs); });
        if (ok && i.What == "ban") await KickAsync(i.Account);
        return ok;
    }
    public async Task LeaveAsync(string conn)
    {
        if (!byConn.TryGetValue(conn, out var peek)) return;
        var gate = gates.GetOrAdd(peek.P.Account, _ => new SemaphoreSlim(1, 1)); await gate.WaitAsync();
        try { await LeaveCoreAsync(conn); } finally { gate.Release(); }
    }
    private async Task LeaveCoreAsync(string conn)
    {
        if (!byConn.TryRemove(conn, out var s)) return;
        await RunAsync(() => { zone.Leave(s.P.Id); saver.Queue([s.P], zone.Docs); });
        byAccount.TryRemove(new KeyValuePair<int, string>(s.P.Account, conn));
    }
    // a conexão caiu sem a pessoa sair: guarda o lugar dela no mundo
    public async Task DropAsync(string conn)
    {
        if (!byConn.TryGetValue(conn, out var peek)) return;
        var gate = gates.GetOrAdd(peek.P.Account, _ => new SemaphoreSlim(1, 1)); await gate.WaitAsync();
        try { await DropCoreAsync(conn); } finally { gate.Release(); }
    }
    private async Task DropCoreAsync(string conn)
    {
        if (!byConn.TryRemove(conn, out var s)) return; byAccount.TryRemove(new KeyValuePair<int, string>(s.P.Account, conn));
        away[s.P.Account] = s.P; await RunAsync(() => { zone.Vanish(s.P); saver.Queue([s.P], null); });
    }
    private void SweepAway() { foreach (var (acc, p) in away) if (zone.AwayOver(p) && away.TryRemove(new KeyValuePair<int, Player>(acc, p))) { zone.Leave(p.Id); saver.Queue([p], zone.Docs); } }
    public void Send(string conn, Cmd cmd)
    {
        if (!byConn.TryGetValue(conn, out var s)) return; if (!s.Allow()) { health.Cmd(false); return; }
        if (cmd is MoveCmd m) { Volatile.Write(ref s.Move, m); return; } // posição: só a última interessa, não ocupa fila
        health.Cmd(inbox.Writer.TryWrite(() => { if (zone.Players.ContainsKey(s.P.Id)) { ApplyMove(s); zone.Handle(s.P, cmd); } }));
    }
    private void ApplyMove(Session s) { if (Interlocked.Exchange(ref s.Move, null) is { } m) zone.Handle(s.P, m); }

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        // mercado e clãs: sem conseguir ler, NÃO começa — começar vazio apagaria tudo na primeira gravação
        while (!stop.IsCancellationRequested)
            try { var j = await saver.LoadAsync(0, CharacterSaver.DocKey); if (j is not null) zone.Docs = System.Text.Json.JsonSerializer.Deserialize<WorldDocs>(j) ?? new(); break; }
            catch (Exception e) { log.LogError(e, "Não leu o estado do reino; tenta de novo"); try { await Task.Delay(3000, stop); } catch (OperationCanceledException) { return; } }
        zone.Docs.Muted ??= []; zone.Docs.Reports ??= []; zone.Docs.Silenced ??= []; zone.Docs.Banned ??= [];
        // Checkpoint salva apenas o jogador; mudanças no documento global do reino usam Deal (Settle) + ciclo de 20s + shutdown.
        zone.Checkpoint += p => saver.Queue([p], null); zone.Deal += ps => saver.Queue(ps, zone.Docs); ready = true;
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(100)); var clock = Stopwatch.StartNew(); double last = 0, saveT = 0; var n = 0; int lastInv = -1, lastTitan = -1, lastCart = -1;
        try
        {
            while (!stop.IsCancellationRequested)
            {
                if (byConn.IsEmpty && away.IsEmpty && inbox.Reader.Count == 0) { await awake.WaitAsync(TimeSpan.FromSeconds(30), stop); last = clock.Elapsed.TotalSeconds; } // reino vazio: zero de processador
                await timer.WaitForNextTickAsync(stop);
                var now = clock.Elapsed.TotalSeconds; var dt = Math.Clamp(now - last, .001, .25); last = now;
                var began = clock.Elapsed.TotalMilliseconds; int kills = zone.Kills, deaths = zone.Deaths, waiting = inbox.Reader.Count;
                try
                {
                    for (int i = 0; i < 3000 && inbox.Reader.TryRead(out var a); i++) try { a(); } catch (Exception e) { log.LogError(e, "Pedido de jogador falhou"); health.Error("pedido", e); }
                    foreach (var s in byConn.Values) ApplyMove(s);
                    var utc = DateTime.UtcNow; zone.Day = (int)(utc - DateTime.UnixEpoch).TotalDays; zone.Season = Data.SeasonOf(zone.Day); // v171: temporada de 28 dias pelo relógio; quem vira é o primeiro que aparecer depois da data (Zone.TurnSeason, Zone.Elo)
                    if (utc.Minute is 0 or 30 && utc.Hour * 60 + utc.Minute != lastInv) { lastInv = utc.Hour * 60 + utc.Minute; zone.StartInvasion(); }
                    if (utc.Minute is 15 or 45 && utc.Hour * 60 + utc.Minute != lastTitan) { lastTitan = utc.Hour * 60 + utc.Minute; zone.StartTitan(); } // e, no meio do caminho, o chefe do reino // a cada meia hora, os tambores
                    if (utc.Minute is 7 or 37 && utc.Hour * 60 + utc.Minute != lastCart) { lastCart = utc.Hour * 60 + utc.Minute; zone.StartCaravan(); }
                    zone.Tick(dt); if (!away.IsEmpty) SweepAway();
                    if ((saveT += dt) > 20) { saveT = 0; saver.Queue(zone.Players.Values, zone.Docs); }
                    n++; foreach (var (conn, s) in byConn) Push(conn, s, n);
                }
                catch (Exception e) { log.LogError(e, "Passo do mundo falhou; o laço continua"); health.Error("passo do mundo", e); }
                health.Tick(clock.Elapsed.TotalMilliseconds - began, byConn.Count, waiting, zone.Kills - kills, zone.Deaths - deaths);
            }
        }
        catch (OperationCanceledException) { }
        // deploy ou desligamento: guarda todo mundo antes de sair
        saver.Queue(zone.Players.Values, zone.Docs);
        await saver.FlushAsync();
    }
    // Cliente lento não segura os outros: enquanto o envio anterior não terminou, a foto seguinte é pulada
    // (a próxima já traz tudo atualizado). Dez segundos sem conseguir receber nada = conexão perdida.
    private void Push(string conn, Session s, int n)
    {
        if (!zone.Players.ContainsKey(s.P.Id)) return;
        if (!s.Sending.IsCompleted) { if (++s.Lag > 100) { s.Ctx.Abort(); health.Drop(); } return; }
        s.Lag = 0; if (n % 2 != 0 && s.P.Ev.Count == 0 && !s.P.MeChanged) return; // foto a cada 200 ms; golpe e recompensa saem na hora
        s.Sending = SendSafeAsync(conn, zone.View(s.P));
    }
    private async Task SendSafeAsync(string conn, object view)
    {
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        try { await hub.Clients.Client(conn).SendAsync("s", view, cts.Token); }
        catch (Exception e) { log.LogDebug(e, "Falha ao enviar snapshot para {Conn}", conn); }
    }
}
