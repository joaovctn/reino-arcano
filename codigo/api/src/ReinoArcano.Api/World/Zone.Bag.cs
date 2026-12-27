namespace ReinoArcano.Api.World;

public static partial class Data
{
    public const int SoldMax = 8;
    public static int SellPrice(BagItem b) => (int)(Items[b.Id].Price / 2 * (1 + b.Plus * .15));
    // Coleção: toda peça que já passou pela sua mão conta para sempre. Cada marco dá 1% de vida, ataque e defesa.
    public static readonly int[] AlbumAt = [8, 16, 26, 38, 50];
    public static double AlbumBonus(Character c, string key) { if (key is not ("hp" or "atk" or "def") || c.Ward.Count < AlbumAt[0]) return 0; var n = c.Ward.Count; return AlbumAt.Count(a => n >= a) * .01; }
}

// Mochila: cadeado e recompra.
public partial class Zone
{
    /// <summary>Peça com cadeado não sai da mochila por venda, troca, leilão ou reciclagem.</summary>
    private static bool Held(Player p, BagItem b) { if (b.Lock) p.Say("msg", "Esta peça está com cadeado. Abra o cadeado na mochila primeiro."); return b.Lock; }
    private void LockAct(Player p, string uid) { var b = p.C.Bag.Concat(p.C.Eq.Values).FirstOrDefault(i => i.Uid == uid); if (b is null || p.Trade is not null) return; b.Lock = !b.Lock; p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p); }
    private static void Regret(Player p, BagItem b, int pay) { p.Sold.Insert(0, (b, pay)); if (p.Sold.Count > Data.SoldMax) p.Sold.RemoveAt(Data.SoldMax); }
    // Volta pelo mesmo preço que a loja pagou. Vale até sair do jogo.
    private void BuyBack(Player p, string uid)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "Volte à praça de Valdória para negociar."); return; }
        var n = p.Sold.FindIndex(s => s.B.Uid == uid); if (n < 0) return; var (b, pay) = p.Sold[n];
        if (p.C.Gold < pay) { p.Say("msg", "Ouro insuficiente."); return; } if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; }
        p.Sold.RemoveAt(n); p.C.Gold -= pay; p.C.Bag.Add(b); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
}
