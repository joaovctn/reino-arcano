using System.Text.Json;

namespace ReinoArcano.Api.World;

public class Party { public List<Player> Members = []; public int ChainN; public double ChainT, ReadyT = -99; public readonly Dictionary<int, bool> Ready = []; public readonly Meter Meter = new(); }
public class Trade { public required Player A, B; public List<string> ItemsA = [], ItemsB = []; public long GoldA, GoldB; public bool OkA, OkB; }
public class Listing { public int Id { get; set; } public int Acc { get; set; } public string Name { get; set; } = ""; public string Item { get; set; } = ""; public List<string>? Enc { get; set; } public int Plus { get; set; } public int Wear { get; set; } public long Price { get; set; } public int Day { get; set; } public string? By { get; set; } public long End { get; set; } public long Bid { get; set; } public int BidAcc { get; set; } public string BidName { get; set; } = ""; public long Buy { get; set; } } // End > 0: é leilão, e Price vira o lance mínimo
public class Clan { public int Id { get; set; } public string Tag { get; set; } = ""; public string Name { get; set; } = ""; public string Color { get; set; } = "#c89b3c"; public int Owner { get; set; } public Dictionary<int, string> Members { get; set; } = []; public long Score { get; set; }
    public int HallLv { get; set; } public Homestead Hall { get; set; } = new(); public long Fund { get; set; } public Dictionary<string, int> Mats { get; set; } = []; public Dictionary<int, long> Gave { get; set; } = []; public int Week { get; set; } public int Hunt { get; set; } public HashSet<int> Paid { get; set; } = []; } // sede, cofre e meta da semana
public class RankRow { public int Born { get; set; } public int Acc { get; set; } public string Name { get; set; } = ""; public string Cls { get; set; } = ""; public int Lv { get; set; } public int Bosses { get; set; } public int Elo { get; set; } = 1000; public int W { get; set; } public int L { get; set; } public int Season { get; set; } }
public class MailBox { public long Gold { get; set; } public List<BagItem> Items { get; set; } = []; public Dictionary<string, int> Mats { get; set; } = []; } // Mats: materiais enviados por amigo (v169)
// O que é do reino, e não de um jogador só. Vai para o banco junto com os personagens, na mesma transação.
public class WorldDocs
{
    public int FacWeek { get; set; } public Dictionary<string, long> FacPts { get; set; } = []; public string FacWin { get; set; } = "";
    public int Seq { get; set; } public List<Listing> Market { get; set; } = []; public Dictionary<string, List<Sale>> Sales { get; set; } = []; public List<Clan> Clans { get; set; } = []; public List<RankRow> Ranks { get; set; } = []; public Dictionary<int, MailBox> Mail { get; set; } = []; public Dictionary<int, Homestead> Homes { get; set; } = []; public Dictionary<int, Bond> Bonds { get; set; } = []; public Dictionary<int, int> Formed { get; set; } = [];
    public Dictionary<string, Ballot> City { get; set; } = []; public Dictionary<int, Dictionary<int, string>> Friends { get; set; } = []; public Dictionary<int, List<Letter>> Letters { get; set; } = [];
    public int ArenaSeason { get; set; } public List<PodiumRow> Podium { get; set; } = []; public int AbyssWeek { get; set; } public List<AbyssRow> Abyss { get; set; } = []; public AbyssRow? AbyssKing { get; set; }
    public int WeekNo { get; set; } public string WeekKing { get; set; } = ""; public List<WeekRow> WeekSolo { get; set; } = []; public List<WeekRow> WeekTeam { get; set; } = []; public HashSet<int> WeekCrown { get; set; } = [];
    public Dictionary<int, Dictionary<int, string>> Muted { get; set; } = []; public List<Report> Reports { get; set; } = []; public Dictionary<int, long> Silenced { get; set; } = []; public Dictionary<int, string> Banned { get; set; } = []; // conversa segura (Zone.Moderation.cs)
    public Dictionary<int, Dictionary<string, Ghost>> Ghosts { get; set; } = []; // lutas gravadas contra chefes (Zone.Ghost.cs)
    public Dictionary<int, Baton> Batons { get; set; } = []; // revezamento do Abismo (Zone.Abyss.cs)
    public List<Note> Notes { get; set; } = []; // recados fincados no mundo (Zone.Notes.cs)
    public int FoeDay { get; set; } public Dictionary<string, int> Foes { get; set; } = []; /* v172: lutas de arena do dia por PAR de contas ("menor>maior"), com teto (Zone.PairsMax) */ public int BalSeason { get; set; } public Dictionary<string, double[]> Bal { get; set; } = []; public Dictionary<string, int[]> BalArms { get; set; } = []; // v171 balanço da temporada: por par de classes [partidas, vitórias da 1ª, segundos, vida tirada pela 1ª, pela 2ª, controle da 1ª, da 2ª] e por tipo de arma [partidas, vitórias]
    public Dictionary<string, int> Fallen { get; set; } = []; // quantas vezes o reino derrubou cada chefe: é o que faz a cidade crescer
    public string ToJson() => JsonSerializer.Serialize(this);
}

// Entre jogadores: grupo, troca, mercado, clã e ranking.
public partial class Zone
{
    public WorldDocs Docs { get; set; } = new();
    public event Action<Player[]>? Deal; // itens ou ouro mudaram de dono: grava todos os lados JUNTOS
    private void Settle(params Player[] ps) { foreach (var p in ps) { p.Dirty = true; SendMe(p); } Deal?.Invoke(ps); }

    // ---------- grupo ----------
    private void PartyAct(Player p, string what, int id)
    {
        switch (what)
        {
            case "invite":
                if (!Players.TryGetValue(id, out var o) || o == p || Muted(o.Account, p.Account)) return; if (o.Party is not null) { p.Say("msg", $"{o.Name} já está em um grupo."); return; } if (p.Party is { } pt && (pt.Members[0] != p || pt.Members.Count >= Data.PartyMax)) { p.Say("msg", pt.Members[0] != p ? "Só o líder convida." : "O grupo está cheio."); return; }
                o.InvitedBy = p.Id; o.Say("invite", "party", p.Id, p.Name); p.Say("msg", $"Convite enviado para {o.Name}."); break;
            case "accept":
                if (p.InvitedBy != id || p.Party is not null || !Players.TryGetValue(id, out var l)) return; p.InvitedBy = 0; l.Party ??= new Party { Members = [l] }; if (l.Party.Members.Count >= Data.PartyMax) { p.Say("msg", "O grupo está cheio."); return; }
                l.Party.Members.Add(p); p.Party = l.Party; foreach (var m in l.Party.Members) m.Say("sys", $"{p.Name} entrou no grupo."); break;
            case "leave": LeaveParty(p); break;
            case "kick": if (p.Party?.Members[0] == p && Players.TryGetValue(id, out var k) && k != p && k.Party == p.Party) LeaveParty(k); break;
        }
    }
    private void LeaveParty(Player p)
    {
        if (p.Party is not { } t) return; t.Members.Remove(p); p.Party = null; p.Say("sys", "Você saiu do grupo."); foreach (var m in t.Members) m.Say("sys", $"{p.Name} saiu do grupo.");
        if (t.Members.Count == 1) { t.Members[0].Party = null; t.Members.Clear(); }
    }
    private static object[][]? PartyRows(Player p) => p.Party?.Members.Where(m => m != p).Select(m => new object[] { m.Id, m.Name, m.C.Cls, m.C.Level, Math.Round(m.Hp / m.C.MaxHp, 2), Math.Round(m.X), Math.Round(m.Z), m.Inst == p.Inst ? 1 : 0, p.Party.Members[0] == m ? 1 : 0 }).ToArray();

    // ---------- troca direta ----------
    private void TradeAct(Player p, string what, string[] a)
    {
        int id = a.Length > 0 && int.TryParse(a[0], out var n) ? n : 0; var t = p.Trade;
        if (what == "ask") { if (!p.Dead && t is null && Players.TryGetValue(id, out var o) && !o.Dead && o != p && !Muted(o.Account, p.Account) && o.Trade is null && o.Inst == p.Inst && Dist(o.X, o.Z, p.X, p.Z) < 15) { o.TradeFrom = p.Id; o.Say("invite", "trade", p.Id, p.Name); p.Say("msg", $"Proposta enviada para {o.Name}."); } else p.Say("msg", "Chegue mais perto para trocar."); return; }
        if (what == "accept") { if (!p.Dead && t is null && p.TradeFrom == id && Players.TryGetValue(id, out var o) && !o.Dead && o.Trade is null && o != p && o.Inst == p.Inst && Dist(o.X, o.Z, p.X, p.Z) < 15) { p.TradeFrom = 0; o.Trade = p.Trade = new Trade { A = o, B = p }; TradeShow(p.Trade); } else { p.TradeFrom = 0; p.Say("msg", "Chegue mais perto para trocar."); } return; }
        if (t is null) return; var isA = t.A == p;
        if (what == "cancel") { CancelTrade(p); return; }
        if (what == "offer") // oferta inteira de novo: [ouro, item, item…]
        {
            var gold = a.Length > 0 && long.TryParse(a[0], out var g) ? Math.Clamp(g, 0, p.C.Gold) : 0; var items = a.Skip(1).Distinct().Where(u => p.C.Bag.Any(b => b.Uid == u && !b.Lock)).Take(8).ToList();
            if (isA) { t.GoldA = gold; t.ItemsA = items; } else { t.GoldB = gold; t.ItemsB = items; }
            t.OkA = t.OkB = false; TradeShow(t); return; // mudou a oferta: as duas confirmações caem (evita o golpe de trocar no último segundo)
        }
        if (what != "ok") return; if (isA) t.OkA = true; else t.OkB = true; if (!(t.OkA && t.OkB)) { TradeShow(t); return; }
        var (A, B) = (t.A, t.B); var ga = Pick(A, t.ItemsA); var gb = Pick(B, t.ItemsB);
        var fits = ga.Count == t.ItemsA.Count && gb.Count == t.ItemsB.Count && A.C.Gold >= t.GoldA && B.C.Gold >= t.GoldB && A.C.Bag.Count - ga.Count + gb.Count <= Data.BagSize && B.C.Bag.Count - gb.Count + ga.Count <= Data.BagSize;
        if (!fits) { A.Say("msg", "A troca não pôde ser feita."); B.Say("msg", "A troca não pôde ser feita."); CancelTrade(p); return; }
        foreach (var i in ga) A.C.Bag.Remove(i); foreach (var i in gb) B.C.Bag.Remove(i); A.C.Bag.AddRange(gb); B.C.Bag.AddRange(ga); A.C.Gold += t.GoldB - t.GoldA; B.C.Gold += t.GoldA - t.GoldB;
        A.Trade = B.Trade = null; A.Say("trade", "done"); B.Say("trade", "done"); Settle(A, B);
    }
    private static List<BagItem> Pick(Player p, List<string> ids) => p.C.Bag.Where(b => !b.Lock && ids.Contains(b.Uid)).ToList();
    private static void TradeShow(Trade t)
    {
        object[] rows(Player p, List<string> ids) => Pick(p, ids).Select(b => new object[] { b.Uid, b.Id, b.Plus, b.Enc ?? [], DurPct(b) }).ToArray(); // v172: com a durabilidade em %
        t.A.Say("trade", "show", new { with = t.B.Name, mine = rows(t.A, t.ItemsA), theirs = rows(t.B, t.ItemsB), myGold = t.GoldA, theirGold = t.GoldB, myOk = t.OkA, theirOk = t.OkB });
        t.B.Say("trade", "show", new { with = t.A.Name, mine = rows(t.B, t.ItemsB), theirs = rows(t.A, t.ItemsA), myGold = t.GoldB, theirGold = t.GoldA, myOk = t.OkB, theirOk = t.OkA });
    }
    private static void CancelTrade(Player p) { if (p.Trade is not { } t) return; t.A.Trade = t.B.Trade = null; t.A.Say("trade", "cancel"); t.B.Say("trade", "cancel"); }

    // ---------- mercado: o vendedor não precisa estar online ----------
    private MailBox Box(int acc) => Docs.Mail.TryGetValue(acc, out var b) ? b : Docs.Mail[acc] = new MailBox();
    private void ClaimMail(Player p) => ClaimMailBody(p, true);
    private void ClaimMailBody(Player p, bool settle)
    {
        foreach (var l in Docs.Market.Where(l => l.End == 0 && l.Acc == p.Account && Day - l.Day > 7).ToArray()) { Docs.Market.Remove(l); Box(p.Account).Items.Add(FromListing(l)); } // uma semana sem comprador: volta para o dono
        if (!Docs.Mail.TryGetValue(p.Account, out var m)) return; var got = m.Gold > 0;
        if (m.Gold > 0) { p.C.Gold += m.Gold; p.Say("msg", $"Seu correio trouxe {m.Gold} de ouro."); m.Gold = 0; }
        while (m.Items.Count > 0 && p.C.Bag.Count < Data.BagSize) { p.C.Bag.Add(m.Items[0]); m.Items.RemoveAt(0); got = true; }
        if (ClaimMats(p, m)) got = true; // v169
        if (m.Items.Count == 0 && m.Mats.Count == 0) Docs.Mail.Remove(p.Account); if (got && settle) Settle(p);
    }
    private static string Uid() => Guid.NewGuid().ToString("N")[..12];
    private void MarketAct(Player p, string what, string arg, int price, int hours = 0, int buyNow = 0)
    {
        if (p.Dead || p.Trade is not null) return; if (what == "hist") { SalesOf(p, arg); return; } if (what != "list" && !NearShop(p)) { p.Say("msg", "O mercado fica na praça de Valdória."); return; } var id = int.TryParse(arg, out var n) ? n : 0;
        if (what == "sell")
        {
            var b = p.C.Bag.FirstOrDefault(i => i.Uid == arg); if (b is null || price is < 1 or > 1_000_000 || Held(p, b)) return; if (Docs.Market.Count(l => l.Acc == p.Account) >= Data.MarketPerPlayer) { p.Say("msg", $"Você já tem {Data.MarketPerPlayer} anúncios."); return; }
            KeepGem(p, b); p.C.Bag.Remove(b); Docs.Market.Add(new Listing { Id = ++Docs.Seq, Acc = p.Account, Name = p.Name, Item = b.Id, Plus = b.Plus, Wear = b.Wear, Enc = b.Enc, By = b.By, Price = price, Day = Day }); Settle(p);
        }
        else if (what is "auction" or "bid") AuctionAct(p, what, arg, price, hours, buyNow);
        else if (what is "buy" or "cancel")
        {
            var l = Docs.Market.FirstOrDefault(x => x.Id == id); if (l is { End: > 0 } && (what == "buy" || l.Bid > 0)) { p.Say("msg", what == "buy" ? "Isto é um leilão: dê um lance." : "Já há lance: o leilão vai até o fim."); return; } if (l is null) { p.Say("msg", "Este item já saiu do mercado."); MarketList(p); return; } if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; }
            if (what == "cancel" ? l.Acc != p.Account : l.Acc == p.Account) return; if (what == "buy" && p.C.Gold < l.Price) { p.Say("msg", "Ouro insuficiente."); return; }
            Docs.Market.Remove(l); p.C.Bag.Add(FromListing(l)); Remember(p.C);
            if (what == "cancel") Settle(p);
            else
            {
                p.C.Gold -= l.Price; Sold(l, l.Price); var pay = l.Price - (long)Math.Floor(l.Price * Tax); p.Say("loot", l.Item); // taxa de 5% (2% se a cidade acolheu as famílias): tira ouro do mundo e segura a inflação
                if (Players.Values.FirstOrDefault(o => o.Account == l.Acc) is { } s) { s.C.Gold += pay; s.Say("msg", $"{p.Name} comprou {Data.Items[l.Item].Name} por {l.Price}."); Settle(p, s); } else { Box(l.Acc).Gold += pay; Settle(p); }
            }
        }
        MarketList(p);
    }
    private void MarketList(Player p) => p.Say("market", Docs.Market.OrderByDescending(l => l.Id).Take(120).Select(l => new object[] { l.Id, l.Name, l.Item, l.Plus, l.Price, l.Acc == p.Account ? 1 : 0, l.Enc ?? [], l.By ?? "", l.End > 0 ? Math.Max(0, l.End - Clock) : -1, l.Bid, l.BidAcc == p.Account ? 1 : 0, l.Bid > 0 ? l.BidName : "", l.Buy, l.End > 0 ? NextBid(l) : 0, WearPct(l.Wear) }).ToArray()); // v172: o último campo é a durabilidade em % (100 = nova, 0 = quebrada)

    // ---------- clã e ranking ----------
    public Clan? ClanOf(int acc) => Docs.Clans.FirstOrDefault(c => c.Members.ContainsKey(acc));
    private void ClanScore(Player p, int n) { if (ClanOf(p.Account) is { } c) c.Score += n; }
    private void RankUp(Player p)
    {
        if (p.Brain is not null) return;
        TurnSeason(); // fecha a temporada velha antes de carimbar o mês novo nesta linha
        var r = Docs.Ranks.FirstOrDefault(x => x.Acc == p.Account && x.Cls == p.C.Cls); if (r is null) Docs.Ranks.Add(r = new RankRow { Acc = p.Account, Cls = p.C.Cls }); r.Name = p.Name; r.Lv = p.C.Level; r.Born = p.C.Reborn; r.Bosses = p.C.Bosses; Elo(p); r.Elo = p.C.Elo; r.W = p.C.ArenaW; r.L = p.C.ArenaL; r.Season = Season;
        if (Docs.Ranks.Count > 200) Docs.Ranks = Docs.Ranks.OrderByDescending(x => x.Season == Season && x.W + x.L > 0 ? 1 : 0).ThenByDescending(x => x.Born).ThenByDescending(x => x.Lv).ThenByDescending(x => x.Bosses).Take(120).ToList();
    }
    private void ClanAct(Player p, string what, string a, string b, string color)
    {
        var mine = ClanOf(p.Account); void See() { foreach (var o in Players.Values) { if (o == p || ClanOf(o.Account) == mine) SendMe(o); o.Ver++; } Settle(p); }
        switch (what)
        {
            case "create":
                var tag = new string(a.Where(char.IsAsciiLetterOrDigit).Take(4).ToArray()).ToUpperInvariant(); var name = Clean(b); if (name.Length > 24) name = name[..24]; if (mine is not null || tag.Length < 2 || name.Length < 3 || Words.AnyBad(name) || Words.Bad(tag)) { p.Say("msg", mine is null ? "Sigla de 2 a 4 letras e nome de 3 a 24." : "Você já tem um clã."); return; }
                if (Docs.Clans.Any(c => c.Tag == tag || c.Name.Equals(name, StringComparison.OrdinalIgnoreCase))) { p.Say("msg", "Já existe um clã com esse nome ou sigla."); return; } if (p.C.Gold < Data.ClanPrice) { p.Say("msg", $"Fundar um clã custa {Data.ClanPrice} de ouro."); return; }
                p.C.Gold -= Data.ClanPrice; if (color.Length != 7 || color[0] != '#' || !color.Skip(1).All(char.IsAsciiHexDigit)) color = "#c89b3c"; Docs.Clans.Add(mine = new Clan { Id = ++Docs.Seq, Tag = tag, Name = name, Color = color, Owner = p.Account, Members = new() { [p.Account] = p.Name } }); foreach (var o in Players.Values) o.Say("sys", $"{p.Name} fundou o clã [{tag}] {name}."); See(); break;
            case "invite": if (mine is not null && mine.Owner == p.Account && int.TryParse(a, out var id) && Players.TryGetValue(id, out var g) && ClanOf(g.Account) is null && !Muted(g.Account, p.Account)) { g.ClanInvite = mine.Id; g.Say("invite", "clan", mine.Id, $"{p.Name} · [{mine.Tag}] {mine.Name}"); p.Say("msg", $"Convite enviado para {g.Name}."); } break;
            case "accept": if (mine is null && int.TryParse(a, out var cid) && cid == p.ClanInvite && Docs.Clans.FirstOrDefault(c => c.Id == cid) is { Members.Count: < 40 } j) { p.ClanInvite = 0; j.Members[p.Account] = p.Name; mine = j; See(); } break;
            case "leave":
                if (mine is null) return; if (p.HomeIn == -mine.Id) { GoOut(p); Home(p); } mine.Members.Remove(p.Account); if (mine.Members.Count == 0) Docs.Clans.Remove(mine); else if (mine.Owner == p.Account) mine.Owner = mine.Members.Keys.First(); See(); break;
            case "info": ClanInfo(p); break;
        }
    }
}
