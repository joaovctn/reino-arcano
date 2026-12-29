using System.Net.WebSockets;
using Microsoft.AspNetCore.Http.Features;

namespace ReinoArcano.Api.World;

// Compressão da conexão do mundo (permessage-deflate). As fotos do mundo se repetem muito de uma para a outra, então encolhem bastante;
// o navegador descomprime sozinho. O "Dangerous" do nome é sobre misturar segredo com texto escolhido por atacante: por aqui não passa senha nem token.
public class DeflateSockets(IHttpWebSocketFeature inner) : IHttpWebSocketFeature
{
    public bool IsWebSocketRequest => inner.IsWebSocketRequest;
    public Task<WebSocket> AcceptAsync(WebSocketAcceptContext c) { c.DangerousEnableCompression = true; c.ServerMaxWindowBits = 13; return inner.AcceptAsync(c); } // janela de 8 KB: guarda a foto anterior inteira gastando pouca memória por jogador
}
public static class DeflateExt
{
    public static void UseDeflateSockets(this IApplicationBuilder app, string path)
    {
        app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(20) });
        app.Use((ctx, next) => { if (ctx.Request.Path.StartsWithSegments(path) && ctx.Features.Get<IHttpWebSocketFeature>() is { IsWebSocketRequest: true } f) ctx.Features.Set<IHttpWebSocketFeature>(new DeflateSockets(f)); return next(ctx); });
    }
}
