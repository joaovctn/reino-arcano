using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace ReinoArcano.Api.World;

// A porta do mundo online. Só entra com o login do jogo (JWT), e daqui não sai decisão nenhuma: cada método
// apenas entrega o pedido ao laço do mundo, que confere e responde na próxima foto.
[Authorize]
public class WorldHub(WorldService world) : Hub
{
    public Task<object?> Enter(string cls)
    {
        var u = Context.User;
        if (u is null || !int.TryParse(u.FindFirst("sub")?.Value, out var id)) return Task.FromResult<object?>(null);
        return world.EnterAsync(Context, id, u.FindFirst("unique_name")?.Value ?? "Herói", cls ?? "");
    }
    private void Go(Cmd c) => world.Send(Context.ConnectionId, c);
    public void Move(double x, double z, double yaw) => Go(new MoveCmd(x, z, yaw));
    public void Cast(string skill, double yaw) { if (skill is { Length: > 0 and <= 32 }) Go(new CastCmd(skill, yaw)); }
    public void Hit(int[] ids) { if (ids is { Length: > 0 and <= 48 }) Go(new HitCmd(ids)); }
    public void Potion(string kind) { if (kind is "hp" or "mp") Go(new PotionCmd(kind)); }
    public void Equip(string uid) { if (uid is { Length: > 0 and <= 32 }) Go(new EquipCmd(uid)); }
    public void Buy(string id) { if (id is { Length: > 0 and <= 32 }) Go(new BuyCmd(id)); }
    public void Sell(string uid) { if (uid is { Length: > 0 and <= 32 }) Go(new SellCmd(uid)); }
    public void Quest() => Go(new QuestCmd());
    public void Stance(string s) { if (s is { Length: > 0 and <= 24 }) Go(new StanceCmd(s)); }
    public void Chat(string text) { if (text is { Length: > 0 and <= 240 }) Go(new ChatCmd(text)); }
    public void Act(string what, string[] args) { if (what is { Length: > 0 and <= 24 } && (args is null || args.Length <= 12 && args.All(a => a is null || a.Length <= 40))) Go(new ActCmd(what, args ?? [])); }
    public Task Bye() => world.LeaveAsync(Context.ConnectionId); // saiu porque quis: não guarda o lugar
    public void Respawn() => Go(new RespawnCmd());
    public void RespawnNear() => Go(new RespawnCmd(true));
    public override async Task OnDisconnectedAsync(Exception? e) { await world.DropAsync(Context.ConnectionId); await base.OnDisconnectedAsync(e); }
}
