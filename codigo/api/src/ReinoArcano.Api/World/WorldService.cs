using System.Collections.Concurrent;
using System.Diagnostics;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR;

namespace ReinoArcano.Api.World;

public interface ICharacterStore
{
    Task<string?> LoadAsync(int account, string cls);
    Task SaveAsync(int account, string cls, string json, int level, long gold);
}

// ---------- gravação separada do laço ----------
// O laço do mundo NUNCA espera o banco: ele deixa aqui uma foto do personagem e segue. Um banco lento atrasa
// a gravação, não a luta. Só a foto mais nova de cada personagem importa, então a fila nunca cresce sem limite.
public class CharacterSaver(ICharacterStore store, ILogger<CharacterSaver> log) : BackgroundService
{
    private record Row(string Json, int Level, long Gold);
    private readonly ConcurrentDictionary<(int, string), Row> pending = new();
    public void Queue(Player p) { Zone.StorePos(p); p.Dirty = false; pending[(p.Account, p.C.Cls)] = new Row(p.C.ToJson(), p.C.Level, p.C.Gold); }
    // saiu e voltou antes de gravar? A foto na memória é mais nova que o banco.
    public async Task<string?> LoadAsync(int account, string cls) => pending.TryGetValue((account, cls), out var r) ? r.Json : await store.LoadAsync(account, cls);

    public async Task FlushAsync()
    {
        foreach (var kv in pending.ToArray())
        {
            try { await store.SaveAsync(kv.Key.Item1, kv.Key.Item2, kv.Value.Json, kv.Value.Level, kv.Value.Gold); pending.TryRemove(kv); } // só tira da fila se não chegou uma foto mais nova enquanto gravava
            catch (Exception e) { log.LogError(e, "Não gravou o personagem da conta {Account}; tenta de novo no próximo ciclo", kv.Key.Item1); }
        }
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

public class WorldService(IHubContext<WorldHub> hub, CharacterSaver saver, ILogger<WorldService> log) : BackgroundService
{
    private readonly Zone zone = new();
    private readonly ConcurrentDictionary<string, Session> byConn = new();
    private readonly ConcurrentDictionary<int, string> byAccount = new();
    private readonly ConcurrentDictionary<int, SemaphoreSlim> gates = new();
    // fila com teto: se encher, o pedido novo é recusado em vez de o servidor engolir memória
    private readonly Channel<Action> inbox = Channel.CreateBounded<Action>(new BoundedChannelOptions(4096) { SingleReader = true, FullMode = BoundedChannelFullMode.Wait });
    private int nextId; private readonly SemaphoreSlim awake = new(0, 1);
    public int Online => byConn.Count;

    private Task<bool> RunAsync(Action a) // executa dentro do laço e avisa quando terminou
    {
        var tcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        if (!inbox.Writer.TryWrite(() => { try { a(); tcs.SetResult(true); } catch (Exception e) { tcs.SetException(e); } })) tcs.SetResult(false);
        try { awake.Release(); } catch (SemaphoreFullException) { /* já estava acordando */ }
        return tcs.Task;
    }

    public async Task<object?> EnterAsync(HubCallerContext ctx, int account, string name, string cls)
    {
        if (!Data.Classes.ContainsKey(cls) || byConn.ContainsKey(ctx.ConnectionId)) return null;
        var gate = gates.GetOrAdd(account, _ => new SemaphoreSlim(1, 1)); await gate.WaitAsync();
        try
        {
            // uma sessão por conta: a nova expulsa a antiga. Só carrego o personagem depois que a antiga saiu e foi
            // guardada — é isto que impede duplicar item abrindo o jogo em duas abas.
            if (byAccount.TryGetValue(account, out var old) && byConn.TryGetValue(old, out var os)) { await hub.Clients.Client(old).SendAsync("kicked"); await LeaveAsync(old); os.Ctx.Abort(); }
            if (byConn.Count >= Data.MaxPlayers) return new { error = "O reino está cheio. Tente de novo em instantes." };
            var c = Character.FromJson(await saver.LoadAsync(account, cls), cls); var p = new Player(Interlocked.Increment(ref nextId), account, name, c); var s = new Session(p, ctx);
            if (ctx.ConnectionAborted.IsCancellationRequested) return null;
            byConn[ctx.ConnectionId] = s; byAccount[account] = ctx.ConnectionId;
            if (!await RunAsync(() => zone.Join(p))) { byConn.TryRemove(ctx.ConnectionId, out _); byAccount.TryRemove(account, out _); return new { error = "Servidor ocupado." }; }
            if (ctx.ConnectionAborted.IsCancellationRequested) { await LeaveAsync(ctx.ConnectionId); return null; }
            return new { id = p.Id, x = p.X, z = p.Z, cat = Zone.Catalog() };
        }
        finally { gate.Release(); }
    }
    public async Task LeaveAsync(string conn)
    {
        if (!byConn.TryRemove(conn, out var s)) return;
        await RunAsync(() => { zone.Leave(s.P.Id); saver.Queue(s.P); });
        byAccount.TryRemove(new KeyValuePair<int, string>(s.P.Account, conn));
    }
    public void Send(string conn, Cmd cmd)
    {
        if (!byConn.TryGetValue(conn, out var s) || !s.Allow()) return;
        if (cmd is MoveCmd m) { Volatile.Write(ref s.Move, m); return; } // posição: só a última interessa, não ocupa fila
        inbox.Writer.TryWrite(() => { if (zone.Players.ContainsKey(s.P.Id)) { ApplyMove(s); zone.Handle(s.P, cmd); } });
    }
    private void ApplyMove(Session s) { if (Interlocked.Exchange(ref s.Move, null) is { } m) zone.Handle(s.P, m); }

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        zone.Checkpoint += saver.Queue;
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(100)); var clock = Stopwatch.StartNew(); double last = 0, saveT = 0; var n = 0;
        try
        {
            while (!stop.IsCancellationRequested)
            {
                if (byConn.IsEmpty && inbox.Reader.Count == 0) { await awake.WaitAsync(TimeSpan.FromSeconds(30), stop); last = clock.Elapsed.TotalSeconds; } // reino vazio: zero de processador
                await timer.WaitForNextTickAsync(stop);
                var now = clock.Elapsed.TotalSeconds; var dt = Math.Clamp(now - last, .001, .25); last = now;
                try
                {
                    for (int i = 0; i < 3000 && inbox.Reader.TryRead(out var a); i++) try { a(); } catch (Exception e) { log.LogError(e, "Pedido de jogador falhou"); }
                    foreach (var s in byConn.Values) ApplyMove(s);
                    zone.Tick(dt);
                    if ((saveT += dt) > 20) { saveT = 0; foreach (var p in zone.Players.Values) saver.Queue(p); }
                    n++; foreach (var (conn, s) in byConn) Push(conn, s, n);
                }
                catch (Exception e) { log.LogError(e, "Passo do mundo falhou; o laço continua"); }
            }
        }
        catch (OperationCanceledException) { }
        // deploy ou desligamento: guarda todo mundo antes de sair
        foreach (var p in zone.Players.Values) saver.Queue(p);
        await saver.FlushAsync();
    }
    // Cliente lento não segura os outros: enquanto o envio anterior não terminou, a foto seguinte é pulada
    // (a próxima já traz tudo atualizado). Dez segundos sem conseguir receber nada = conexão perdida.
    private void Push(string conn, Session s, int n)
    {
        if (!zone.Players.ContainsKey(s.P.Id)) return;
        if (!s.Sending.IsCompleted) { if (++s.Lag > 100) s.Ctx.Abort(); return; }
        s.Lag = 0; if (n % 2 != 0 && s.P.Ev.Count == 0 && !s.P.MeChanged) return; // foto a cada 200 ms; golpe e recompensa saem na hora
        s.Sending = hub.Clients.Client(conn).SendAsync("s", zone.View(s.P));
    }
}
