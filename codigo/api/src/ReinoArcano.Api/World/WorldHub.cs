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
        var u = Context.User!; var id = int.Parse(u.FindFirst("sub")!.Value);
        return world.EnterAsync(Context, id, u.FindFirst("unique_name")?.Value ?? "Herói", cls ?? "");
    }
    private void Go(Cmd c) => world.Send(Context.ConnectionId, c);
    public void Move(double x, double z, double yaw) => Go(new MoveCmd(x, z, yaw));
    public void Cast(string skill, double yaw) => Go(new CastCmd(skill, yaw));
    public void Hit(int[] ids) => Go(new HitCmd(ids));
    public void Potion(string kind) => Go(new PotionCmd(kind));
    public void Equip(string uid) => Go(new EquipCmd(uid));
    public void Buy(string id) => Go(new BuyCmd(id));
    public void Sell(string uid) => Go(new SellCmd(uid));
    public void Quest() => Go(new QuestCmd());
    public void Stance(string s) => Go(new StanceCmd(s));
    public void Chat(string text) => Go(new ChatCmd(text));
    public void Act(string what, string[] args) { if (args is null || args.Length <= 12 && args.All(a => a is null || a.Length <= 40)) Go(new ActCmd(what, args ?? [])); }
    public void Respawn() => Go(new RespawnCmd());
    public override async Task OnDisconnectedAsync(Exception? e) { await world.LeaveAsync(Context.ConnectionId); await base.OnDisconnectedAsync(e); }
}
