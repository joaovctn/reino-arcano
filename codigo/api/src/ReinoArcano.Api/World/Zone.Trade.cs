namespace ReinoArcano.Api.World;

public class Sale { public int Day { get; set; } public long Price { get; set; } public int Plus { get; set; } }

public static partial class Data
{
    // ---------- profissões ----------
    public record Job(string Id, string Name, string Icon, string Text);
    public static readonly Job[] Jobs =
    [
        new("ferreiro", "Ferreiro", "⚒️", "Armas e couraças. Quanto maior o nível, maior a chance de a peça já sair reforçada."),
        new("alquimista", "Alquimista", "⚗️", "Poções que rendem mais e elixires de dez minutos."),
        new("joalheiro", "Joalheiro", "💍", "Lapida gemas e faz luvas e mantos cravejados."),
    ];
    public static readonly int[] JobAt = [10, 25, 50, 90, 150, 230, 330, 460, 620]; // pontos para os níveis 2 a 10
    public static int JobLv(int pts) => 1 + JobAt.Count(n => pts >= n);
    public static readonly (string Id, string Name, string Icon, string Text)[] Elixirs = [("elx_forca", "Elixir da Força", "🟥", "+12% de dano por 10 minutos"), ("elx_pedra", "Elixir da Pedra", "🟫", "−12% de dano recebido por 10 minutos"), ("elx_vento", "Elixir do Vento", "🟦", "técnicas 8% mais rápidas por 10 minutos")];
    public const double ElixirT = 600; public const int ElixirMax = 20;
    private static Item[] JobItems =>
    [
        new("lamina_mestre", "Lâmina do Mestre", "⚒️", Slot.Weapon, 4, 4, 35, 92, 0, 70, 7000, "#7f8ea3", "#7f8ea3", "#e5b94c", "flame3", "O terceiro golpe da sequência queima"),
        new("couraca_mestre", "Couraça do Mestre", "🛡️", Slot.Armor, 4, 4, 45, 0, 128, 350, 9000, "#4a5262", "#7d889c", "#e5b94c", "thorns", "Devolve 30% do golpe recebido"),
        new("furia_ferreiro", "Fúria da Forja", "🔨", Slot.Weapon, 4, 4, 55, 142, 0, 220, 12000, "#ff8a3a", "#5a4a44", "#ffb35a", "leech", "Cura 6% do dano causado"),
        new("luvas_filigrana", "Luvas de Filigrana", "🧤", Slot.Gloves, 4, 4, 40, 31, 32, 125, 7500, "#b99a4a", "#c9a95a", "#fff0c0", "haste", "Técnicas recarregam 8% mais rápido"),
        new("manto_joias", "Manto das Mil Joias", "💎", Slot.Cloak, 4, 4, 55, 36, 44, 310, 11000, "#3a1f5a", "#3a1f5a", "#ffd36b", "king", "+8% de crítico"),
    ];
    private static Recipe[] JobRecipes => // propriedade, e não campo: a ordem em que os arquivos iniciam não pode importar
    [
        new("elx_forca", "Elixir da Força", "🟥", new() { ["erva"] = 10, ["essencia"] = 1 }, 120) { Job = "alquimista", Need = 2, Pts = 4 }, new("elx_pedra", "Elixir da Pedra", "🟫", new() { ["erva"] = 8, ["ferro"] = 6, ["essencia"] = 1 }, 120) { Job = "alquimista", Need = 4, Pts = 5 },
        new("elx_vento", "Elixir do Vento", "🟦", new() { ["erva"] = 14, ["essencia"] = 2 }, 160) { Job = "alquimista", Need = 6, Pts = 6 },
        new("lamina_mestre", "", "", new() { ["ferro"] = 45, ["madeira"] = 20, ["essencia"] = 10 }, 4000, "lamina_mestre") { Job = "ferreiro", Need = 4, Pts = 14 }, new("couraca_mestre", "", "", new() { ["ferro"] = 60, ["madeira"] = 15, ["essencia"] = 14 }, 5200, "couraca_mestre") { Job = "ferreiro", Need = 6, Pts = 18 },
        new("furia_ferreiro", "", "", new() { ["ferro"] = 80, ["madeira"] = 30, ["essencia"] = 24, ["pedra"] = 6 }, 7500, "furia_ferreiro") { Job = "ferreiro", Need = 9, Pts = 26 },
        new("gema1", "Gema lapidada", "💠", new() { ["ferro"] = 10, ["essencia"] = 2 }, 220) { Job = "joalheiro", Need = 1, Pts = 4 }, new("gema2", "Gema pura", "🔷", new() { ["ferro"] = 24, ["essencia"] = 9, ["pedra"] = 1 }, 900) { Job = "joalheiro", Need = 5, Pts = 12 },
        new("luvas_filigrana", "", "", new() { ["ferro"] = 40, ["erva"] = 10, ["essencia"] = 12 }, 4400, "luvas_filigrana") { Job = "joalheiro", Need = 4, Pts = 15 }, new("manto_joias", "", "", new() { ["erva"] = 40, ["ferro"] = 30, ["essencia"] = 24, ["pedra"] = 4 }, 7000, "manto_joias") { Job = "joalheiro", Need = 8, Pts = 24 },
    ];
    // ---------- leilão ----------
    public static readonly int[] AuctionHours = [1, 6, 24]; public const double BidStep = .05, AuctionFee = .02; public const int Snipe = 120, SalesKept = 20;
    // ---------- sede do clã ----------
    public record HallTier(int Gold, int Ferro, int Madeira, int Essencia);
    public static readonly HallTier[] Halls = [new(20_000, 60, 120, 0), new(60_000, 200, 300, 40), new(150_000, 400, 500, 120), new(350_000, 700, 800, 260), new(800_000, 1200, 1200, 500)];
    public const double HallPer = .02; public static int HallGoal(int members) => Math.Min(40, 6 + members * 4); // 2% de experiência e ouro por nível; chefes por semana
}

// Leilão, profissões e sede do clã.
public partial class Zone
{
    // ---------- leilão: o lance fica guardado com o reino; quem é superado recebe de volta na hora ----------
    public long? ClockFixed; public long Clock => ClockFixed ?? DateTimeOffset.UtcNow.ToUnixTimeSeconds(); private double auctionT;
    private void Pay(int acc, long gold) { if (gold <= 0) return; if (ByAccount(acc) is { } p) { p.C.Gold += gold; Settle(p); } else Box(acc).Gold += gold; }
    private void Deliver(int acc, BagItem b) { if (ByAccount(acc) is { } p && p.C.Bag.Count < Data.BagSize) { p.C.Bag.Add(b); Remember(p.C); Settle(p); } else { Box(acc).Items.Add(b); if (ByAccount(acc) is { } full) full.Say("msg", "Sua mochila está cheia: o item espera no correio."); } }
    private static BagItem FromListing(Listing l) => new() { Uid = Uid(), Id = l.Item, Plus = l.Plus, Wear = Math.Clamp(l.Wear, 0, Data.DurMax), Enc = Enchants.Clean(Data.Items[l.Item], l.Enc), By = l.By };
    private void Sold(Listing l, long price) { if (!Docs.Sales.TryGetValue(l.Item, out var s)) Docs.Sales[l.Item] = s = []; s.Add(new Sale { Day = Day, Price = price, Plus = l.Plus }); if (s.Count > Data.SalesKept) s.RemoveRange(0, s.Count - Data.SalesKept); }
    private void AuctionAct(Player p, string what, string arg, long price, int hours, long buy)
    {
        if (what == "auction")
        {
            var b = p.C.Bag.FirstOrDefault(i => i.Uid == arg); if (b is null || price is < 1 or > 1_000_000 || !Data.AuctionHours.Contains(hours) || buy != 0 && (buy < price || buy > 5_000_000) || Held(p, b)) return; if (Docs.Market.Count(l => l.Acc == p.Account) >= Data.MarketPerPlayer) { p.Say("msg", $"Você já tem {Data.MarketPerPlayer} anúncios."); return; }
            var fee = Math.Max(5, (long)Math.Ceiling(price * Data.AuctionFee)); if (p.C.Gold < fee) { p.Say("msg", "Ouro insuficiente."); return; } p.C.Gold -= fee; KeepGem(p, b); p.C.Bag.Remove(b);
            Docs.Market.Add(new Listing { Id = ++Docs.Seq, Acc = p.Account, Name = p.Name, Item = b.Id, Plus = b.Plus, Wear = b.Wear, Enc = b.Enc, By = b.By, Price = price, Buy = buy, End = Clock + hours * 3600L, Day = Day }); Settle(p); return;
        }
        if (Docs.Market.FirstOrDefault(x => x.End > 0 && x.Id.ToString() == arg) is not { } l || l.End <= Clock) { p.Say("msg", "Este leilão já acabou."); return; }
        if (l.Acc == p.Account) return; if (l.Buy > 0 && price >= l.Buy) price = l.Buy; else if (price < NextBid(l)) { p.Say("msg", $"O próximo lance é de pelo menos {NextBid(l)}."); return; }
        if (l.BidAcc == p.Account && !(l.Buy > 0 && price >= l.Buy)) { p.Say("msg", "O maior lance já é seu."); return; } if (price > 5_000_000) return;
        var back = l.BidAcc == p.Account ? l.Bid : 0; if (p.C.Gold + back < price) { p.Say("msg", "Ouro insuficiente."); return; }
        var (oldAcc, oldBid) = (l.BidAcc, l.Bid); p.C.Gold -= price; l.Bid = price; l.BidAcc = p.Account; l.BidName = p.Name; if (l.End - Clock < Data.Snipe) l.End = Clock + Data.Snipe; // lance no último segundo estica: ninguém leva só por ter a internet mais rápida
        if (oldBid > 0) { Pay(oldAcc, oldBid); if (oldAcc != p.Account && ByAccount(oldAcc) is { } lost) lost.Say("auc", "out", l.Item, price); } if (ByAccount(l.Acc) is { } own) own.Say("auc", "bid", l.Item, price);
        if (l.Buy > 0 && price >= l.Buy) CloseAuction(l); Settle(p);
    }
    public static long NextBid(Listing l) => l.Bid == 0 ? l.Price : Math.Max(l.Bid + 1, (long)Math.Ceiling(l.Bid * (1 + Data.BidStep)));
    private void CloseAuction(Listing l)
    {
        Docs.Market.Remove(l); if (l.Bid == 0) { Deliver(l.Acc, FromListing(l)); if (ByAccount(l.Acc) is { } o) o.Say("auc", "none", l.Item, 0); }
        else { Sold(l, l.Bid); Deliver(l.BidAcc, FromListing(l)); Pay(l.Acc, l.Bid - (long)Math.Floor(l.Bid * Tax)); if (ByAccount(l.BidAcc) is { } w) w.Say("auc", "won", l.Item, l.Bid); if (ByAccount(l.Acc) is { } s) s.Say("auc", "sold", l.Item, l.Bid); }
        Deal?.Invoke([]);
    }
    private void TickAuctions(double dt) { if ((auctionT -= dt) > 0) return; auctionT = 1; foreach (var l in Docs.Market.Where(l => l.End > 0 && l.End <= Clock).ToArray()) CloseAuction(l); }
    private void SalesOf(Player p, string item) { if (!Data.Items.ContainsKey(item)) return; p.Say("sales", item, (Docs.Sales.GetValueOrDefault(item) ?? []).Select(s => new object[] { Day - s.Day, s.Price, s.Plus }).ToArray()); }

    // ---------- profissões ----------
    private int JobLvOf(Character c, string job) => Data.JobLv(c.Jobs.GetValueOrDefault(job));
    private void Learned(Player p, Recipe r) { if (r.Job == "") return; var was = JobLvOf(p.C, r.Job); p.C.Jobs[r.Job] = Math.Min(100_000, p.C.Jobs.GetValueOrDefault(r.Job) + r.Pts); var lv = JobLvOf(p.C, r.Job); if (lv > was) p.Say("job", r.Job, lv); }
    private void MakeItem(Player p, Recipe r)
    {
        var k = JobLvOf(p.C, r.Job == "" ? "ferreiro" : r.Job) * .05; var roll = rng.NextDouble(); var plus = roll < k * .22 ? 3 : roll < k * .55 ? 2 : roll < k ? 1 : 0;
        p.C.Bag.Add(new BagItem { Uid = Uid(), Id = r.Item!, Plus = plus, By = p.Name }); Remember(p.C); p.Say("loot", r.Item!);
    }
    private void Drink(Player p, string id)
    {
        if (p.Dead || !Data.Elixirs.Any(e => e.Id == id) || p.C.Elix.GetValueOrDefault(id) < 1) return; if (MatchOf(p) is not null) { p.Say("msg", "Na arena não vale elixir."); return; } if (Active(p, id) && p.Buffs[id] - Now > Data.ElixirT * .9) return;
        if (--p.C.Elix[id] <= 0) p.C.Elix.Remove(id); p.Buffs[id] = Now + Data.ElixirT; p.Dirty = true; p.Say("elixir", id, Data.ElixirT); SendMe(p);
    }
    private static void CalmBuffs(Player p) { foreach (var k in p.Buffs.Keys.Where(k => !k.StartsWith("elx_")).ToArray()) p.Buffs.Remove(k); } // elixir continua valendo ao entrar e sair das masmorras
    private double Elx(Player p, string id, double v) => Active(p, id) && MatchOf(p) is null ? v : 1;

    // ---------- sede do clã ----------
    private double HallK(Player p) => 1 + (ClanOf(p.Account)?.HallLv ?? 0) * Data.HallPer;
    private int WeekNow => WeekOf(Day);
    private void HallTurn(Clan c) { if (c.Week == WeekNow) return; c.Week = WeekNow; c.Hunt = 0; c.Paid.Clear(); }
    private void HallFeat(Mob m, HashSet<Player> winners) { foreach (var c in winners.Select(w => ClanOf(w.Account)).Where(c => c is not null).Distinct()) { HallTurn(c!); c!.Hunt++; var id = Data.HomeTrophies.FirstOrDefault(t => t.By.Contains(m.Camp.Id)).Id; if (id is not null && !c.Hall.Trophies.Contains(id)) c.Hall.Trophies.Add(id); } }
    private void HallAct(Player p, string what, string a, long n)
    {
        if (ClanOf(p.Account) is not { } c) return; HallTurn(c);
        switch (what)
        {
            case "give":
                if (n < 1 || p.Dead || p.Trade is not null || !p.Safe && p.HomeIn != -c.Id) return; if (a == "gold") { n = Math.Min(n, p.C.Gold); if (n < 1) return; p.C.Gold -= n; c.Fund += n; c.Gave[p.Account] = c.Gave.GetValueOrDefault(p.Account) + n; }
                else if (a is "ferro" or "madeira" or "essencia") { n = Math.Min(n, p.C.Mats.GetValueOrDefault(a)); if (n < 1) return; p.C.Mats[a] -= (int)n; c.Mats[a] = c.Mats.GetValueOrDefault(a) + (int)n; c.Gave[p.Account] = c.Gave.GetValueOrDefault(p.Account) + n * (a == "essencia" ? 150 : 25); } else return;
                p.Say("hall", "gave", a, n); Settle(p); break;
            case "build":
                if (c.Owner != p.Account || c.HallLv >= Data.Halls.Length) return; var t = Data.Halls[c.HallLv]; if (c.Fund < t.Gold || c.Mats.GetValueOrDefault("ferro") < t.Ferro || c.Mats.GetValueOrDefault("madeira") < t.Madeira || c.Mats.GetValueOrDefault("essencia") < t.Essencia) { p.Say("msg", "O cofre do clã ainda não tem o bastante."); return; }
                c.Fund -= t.Gold; c.Mats["ferro"] = c.Mats.GetValueOrDefault("ferro") - t.Ferro; c.Mats["madeira"] = c.Mats.GetValueOrDefault("madeira") - t.Madeira; c.Mats["essencia"] = c.Mats.GetValueOrDefault("essencia") - t.Essencia; c.HallLv++; c.Hall.Tier = Math.Min(2, c.HallLv); c.Hall.Name = c.Name;
                foreach (var o in Players.Values) if (ClanOf(o.Account) == c) { o.Say("hall", "built", c.HallLv, c.Name); SendMe(o); } Redraw(-c.Id); Settle(p); break;
            case "enter":
                if (c.HallLv < 1) { p.Say("msg", "O clã ainda não ergueu a sede."); return; } if (p.Dead || p.Trade is not null || p.Inst != 0 && p.HomeIn == 0 || p.HomeIn == -c.Id) return; if (p.Inst == 0 && !p.Safe) { p.Say("msg", "A porta fica na praça de Valdória."); return; }
                c.Hall.Name = c.Name; if (!homes.TryGetValue(-c.Id, out var inst)) homes[-c.Id] = inst = ++instSeq; var tier = Data.HomeTiers[c.Hall.Tier]; Mount(p, false); if (p.HomeIn != 0) GoOut(p); p.Inst = inst; p.HomeIn = -c.Id; p.X = p.LX = ArenaX; p.Z = p.LZ = ArenaZ + tier.D * .3; p.Yaw = 0; p.Budget = MoveCap; p.InvulnT = 3; p.Ver++; p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2), 0.0); p.Say("hall", "in", c.HallLv, c.Name); SendMe(p); break;
            case "prize":
                if (p.Dead || c.HallLv < 1 || c.Hunt < Data.HallGoal(c.Members.Count) || !c.Paid.Add(p.Account)) return; var g = (int)Math.Round((400 + p.C.Level * 70) * (1 + c.HallLv * .2)); p.C.Gold += g; p.Say("gold", g, 0); AddMat(p, "essencia", 6 + c.HallLv * 2); p.Say("hall", "prize", c.HallLv, c.Name); Settle(p); break;
        }
        ClanInfo(p);
    }
    private void ClanInfo(Player p)
    {
        if (ClanOf(p.Account) is not { } c) { p.Say("clan", null!); return; } HallTurn(c); var t = c.HallLv < Data.Halls.Length ? Data.Halls[c.HallLv] : null;
        p.Say("clan", new { c.Tag, c.Name, c.Color, c.Score, owner = c.Owner == p.Account, members = c.Members.Values.ToArray(), hall = c.HallLv, max = Data.Halls.Length, fund = c.Fund, mats = c.Mats, next = t is null ? null : new { gold = t.Gold, ferro = t.Ferro, madeira = t.Madeira, essencia = t.Essencia }, hunt = c.Hunt, goal = Data.HallGoal(c.Members.Count), paid = c.Paid.Contains(p.Account) ? 1 : 0, gave = c.Gave.OrderByDescending(x => x.Value).Where(x => c.Members.ContainsKey(x.Key)).Take(5).Select(x => new object[] { c.Members[x.Key], x.Value }).ToArray(), trophies = c.Hall.Trophies.Count });
    }
}
