using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace ReinoArcano.Api;

// ---------- sinalização do cooperativo (WebRTC) ----------
// O jogo dos dois amigos conversa DIRETO (WebRTC). Mas, para começar, cada lado precisa mandar
// ao outro uma "oferta" e "candidatos de rede" — e eles ainda não se conhecem. Este hub é o
// carteiro dessa troca inicial: ele só repassa mensagens entre o dono da sala e quem entrou.
// Depois que a conexão direta abre, o servidor não participa de mais nada (nem vê o jogo).
//
// Segurança: só repassa mensagens entre os DOIS membros da mesma sala (ninguém usa o hub para
// mandar mensagem a uma conexão qualquer), limita o tamanho e uma sala por conexão.
public class CoopRooms
{
    // código da sala → (dono, convidado)
    public readonly ConcurrentDictionary<string, Room> ByCode = new();
    // conexão → código da sala em que ela está
    public readonly ConcurrentDictionary<string, string> ByConn = new();
    public record Room(string Host, string? Guest);

    // limite de mensagens repassadas por conexão (janela de 1 s): protege o servidor grátis de abuso
    private readonly ConcurrentDictionary<string, (long Sec, int N)> rate = new();
    private readonly ConcurrentDictionary<string, (long Sec, int N)> plazaRate = new();
    public const int CodeLength = 6;
    public const int MaxRelayPerSec = 40;
    public const int MaxPlazaPerSec = 5; // o jogo manda 2/s na praça; 5/s dá folga sem permitir amplificação
    public const int MaxRooms = 500;
    public const int MaxPlazaPerIp = 5;   // protege contra DoS de 1 IP sem bloquear CGNAT/Wi-Fi compartilhado
    public const int MaxRoomsPerIp = 5;
    public const int MaxJoinFailsPerMin = 10;

    private readonly ConcurrentDictionary<string, string> connIp = new();
    private readonly ConcurrentDictionary<string, int> plazaByIp = new();
    private readonly ConcurrentDictionary<string, int> roomsByIp = new();
    private readonly ConcurrentDictionary<string, (long Min, int N)> joinFailByIp = new();

    public bool AllowRelay(string conn, long nowSec)
    {
        var r = rate.AddOrUpdate(conn, _ => (nowSec, 1), (_, o) => o.Sec == nowSec ? (o.Sec, o.N + 1) : (nowSec, 1));
        return r.N <= MaxRelayPerSec;
    }
    public bool AllowPlaza(string conn, long nowSec)
    {
        var r = plazaRate.AddOrUpdate(conn, _ => (nowSec, 1), (_, o) => o.Sec == nowSec ? (o.Sec, o.N + 1) : (nowSec, 1));
        return r.N <= MaxPlazaPerSec;
    }
    public bool AllowJoinAttempt(string ip, long nowMin)
    {
        if (joinFailByIp.TryGetValue(ip, out var cur) && cur.Min == nowMin && cur.N >= MaxJoinFailsPerMin) return false;
        return true;
    }
    private long lastSweep;
    public void RecordJoinFail(string ip, long nowMin)
    {
        // uma vez por minuto joga fora os contadores velhos: sem isso a tabela só cresce até o servidor reiniciar
        if (Interlocked.Exchange(ref lastSweep, nowMin) != nowMin)
            foreach (var kv in joinFailByIp) if (kv.Value.Min < nowMin) joinFailByIp.TryRemove(kv);
        joinFailByIp.AddOrUpdate(ip, _ => (nowMin, 1), (_, o) => o.Min == nowMin ? (o.Min, o.N + 1) : (nowMin, 1));
    }
    public int TrackedIps => joinFailByIp.Count + plazaByIp.Count + roomsByIp.Count;
    // tira 1 do contador do endereço e apaga a linha quando chega a zero
    private static void Release(ConcurrentDictionary<string, int> map, string ip)
    {
        while (map.TryGetValue(ip, out var c))
            if (c <= 1 ? map.TryRemove(new KeyValuePair<string, int>(ip, c)) : map.TryUpdate(ip, c - 1, c)) return;
    }
    // IPv6: a operadora entrega um bloco /64 inteiro (18 quintilhões de endereços) para UMA casa. Contar por
    // endereço completo deixaria a mesma pessoa abrir quantas salas quisesse; por isso contamos pelo bloco.
    public static string ClientKey(System.Net.IPAddress? ip)
    {
        if (ip is null) return "anon";
        if (ip.IsIPv4MappedToIPv6) return ip.MapToIPv4().ToString();
        if (ip.AddressFamily != System.Net.Sockets.AddressFamily.InterNetworkV6) return ip.ToString();
        var b = ip.GetAddressBytes(); Array.Clear(b, 8, 8);
        return new System.Net.IPAddress(b) + "/64";
    }
    public void Forget(string conn) { rate.TryRemove(conn, out _); plazaRate.TryRemove(conn, out _); connIp.TryRemove(conn, out _); }

    // ---------- v27: PRAÇA ONLINE ----------
    // Quem está na vila entra num grupo "plaza" e vê os outros andando (posição ~2 vezes por segundo).
    // Limite de vagas para o servidor grátis aguentar; quem chega com a praça cheia joga sozinho.
    public const int PlazaMax = 30;
    public readonly ConcurrentDictionary<string, byte> Plaza = new();
    public bool PlazaAdd(string conn, string ip = "anon")
    {
        if (Plaza.Count >= PlazaMax) return false;
        var count = plazaByIp.AddOrUpdate(ip, 1, (_, c) => c + 1);
        if (count > MaxPlazaPerIp) { Release(plazaByIp, ip); return false; }
        if (!Plaza.TryAdd(conn, 0)) { Release(plazaByIp, ip); return false; }
        connIp[conn] = ip;
        if (Plaza.Count > PlazaMax) { PlazaRemove(conn); return false; } // evita estourar o limite em entrada simultânea
        return true;
    }
    public bool PlazaRemove(string conn)
    {
        if (!Plaza.TryRemove(conn, out _)) return false;
        if (connIp.TryGetValue(conn, out var ip)) Release(plazaByIp, ip);
        return true;
    }
    public bool InPlaza(string conn) => Plaza.ContainsKey(conn);

    public static bool ValidCode(string? code) => code is { Length: CodeLength } && code.All(c => c is >= 'A' and <= 'Z');

    public bool TryHost(string conn, string code, string ip = "anon")
    {
        if (!ValidCode(code) || ByConn.ContainsKey(conn) || ByCode.Count >= MaxRooms) return false;
        var rc = roomsByIp.AddOrUpdate(ip, 1, (_, c) => c + 1);
        if (rc > MaxRoomsPerIp) { Release(roomsByIp, ip); return false; }
        if (!ByCode.TryAdd(code, new Room(conn, null))) { Release(roomsByIp, ip); return false; } // código já em uso
        ByConn[conn] = code;
        connIp[conn] = ip;
        return true;
    }
    // devolve o id do dono, ou null se a sala não existe / já tem convidado
    public string? TryJoin(string conn, string code)
    {
        if (!ValidCode(code) || ByConn.ContainsKey(conn) || !ByCode.TryGetValue(code, out var r) || r.Guest is not null) return null;
        if (!ByCode.TryUpdate(code, r with { Guest = conn }, r)) return null; // outro entrou no mesmo instante
        ByConn[conn] = code; return r.Host;
    }
    // o outro membro da sala (para onde a mensagem pode ir)
    public string? PeerOf(string conn) =>
        ByConn.TryGetValue(conn, out var code) && ByCode.TryGetValue(code, out var r) ? (r.Host == conn ? r.Guest : r.Host) : null;
    // saiu: se era o dono, a sala fecha; se era convidado, a vaga abre de novo
    public string? Leave(string conn)
    {
        if (!ByConn.TryRemove(conn, out var code) || !ByCode.TryGetValue(code, out var r)) return null;
        if (r.Host == conn)
        {
            ByCode.TryRemove(code, out _);
            if (connIp.TryGetValue(conn, out var ip)) Release(roomsByIp, ip);
            if (r.Guest is not null) ByConn.TryRemove(r.Guest, out _);
            return r.Guest;
        }
        ByCode.TryUpdate(code, r with { Guest = null }, r); return r.Host;
    }
}

public class CoopHub(CoopRooms rooms) : Hub
{
    public const int MaxSignal = 16_000; // uma oferta WebRTC tem ~2–5 KB; 16 KB sobra
    private string ClientIp => CoopRooms.ClientKey(Context.GetHttpContext()?.Connection.RemoteIpAddress);

    public bool Host(string code)
    {
        var nowMin = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 60;
        if (!rooms.AllowJoinAttempt(ClientIp, nowMin)) return false;
        var ok = rooms.TryHost(Context.ConnectionId, code, ClientIp);
        if (!ok) rooms.RecordJoinFail(ClientIp, nowMin);
        return ok;
    }

    public async Task<bool> Join(string code)
    {
        var nowMin = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 60;
        if (!rooms.AllowJoinAttempt(ClientIp, nowMin)) return false;
        var host = rooms.TryJoin(Context.ConnectionId, code);
        if (host is null) { rooms.RecordJoinFail(ClientIp, nowMin); return false; }
        await Clients.Client(host).SendAsync("guestJoined");
        return true;
    }

    // repassa oferta/resposta/candidato ao outro membro da sala — e só a ele
    public async Task Signal(string payload)
    {
        if (payload is null || payload.Length > MaxSignal) return;
        if (!rooms.AllowRelay(Context.ConnectionId, DateTimeOffset.UtcNow.ToUnixTimeSeconds())) return;
        var peer = rooms.PeerOf(Context.ConnectionId);
        if (peer is not null) await Clients.Client(peer).SendAsync("signal", payload);
    }

    // PLANO B (v24.5): quando a conexão direta não abre (celular no 4G, roteador que bloqueia, sem
    // servidor TURN), o jogo passa a mandar as mensagens POR AQUI. É mais lento que o direto (vai até o
    // servidor e volta), mas funciona em qualquer rede. Mesmas regras: só para o outro membro da sala,
    // tamanho limitado e no máximo 40 mensagens por segundo por jogador.
    public async Task Relay(string payload)
    {
        if (payload is null || payload.Length > MaxSignal) return;
        if (!rooms.AllowRelay(Context.ConnectionId, DateTimeOffset.UtcNow.ToUnixTimeSeconds())) return;
        var peer = rooms.PeerOf(Context.ConnectionId);
        if (peer is not null) await Clients.Client(peer).SendAsync("relay", payload);
    }

    // ---------- v27: praça online ----------
    public const int MaxPlaza = 400; // nome + posição + cores: cabe folgado
    private string ShortId => Context.ConnectionId.Length > 8 ? Context.ConnectionId[..8] : Context.ConnectionId;

    public async Task<bool> PlazaJoin()
    {
        if (!rooms.PlazaAdd(Context.ConnectionId, ClientIp)) return rooms.InPlaza(Context.ConnectionId);
        await Groups.AddToGroupAsync(Context.ConnectionId, "plaza");
        return true;
    }

    public async Task PlazaLeave()
    {
        if (!rooms.PlazaRemove(Context.ConnectionId)) return;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, "plaza");
        await Clients.OthersInGroup("plaza").SendAsync("plazaLeft", ShortId);
    }

    // repassa a posição só para quem está na praça; limite próprio de 5 msg/s (o jogo manda 2/s)
    public async Task PlazaMove(string payload)
    {
        if (payload is null || payload.Length > MaxPlaza || !rooms.InPlaza(Context.ConnectionId)) return;
        if (!rooms.AllowPlaza(Context.ConnectionId, DateTimeOffset.UtcNow.ToUnixTimeSeconds())) return;
        await Clients.OthersInGroup("plaza").SendAsync("plazaMove", ShortId, payload);
    }

    public override async Task OnDisconnectedAsync(Exception? e)
    {
        if (rooms.PlazaRemove(Context.ConnectionId)) await Clients.Group("plaza").SendAsync("plazaLeft", ShortId);
        var other = rooms.Leave(Context.ConnectionId);
        rooms.Forget(Context.ConnectionId);
        if (other is not null) await Clients.Client(other).SendAsync("peerLeft");
        await base.OnDisconnectedAsync(e);
    }
}
