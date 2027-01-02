using System.Globalization;
using System.Text;

namespace ReinoArcano.Api.World;

// Conversa sem medo: silenciar (cada um escolhe quem não quer ouvir), denunciar (vai com as últimas falas da pessoa) e o que o administrador pode fazer.
public class Report { public int Id { get; set; } public long At { get; set; } public int By { get; set; } public string ByName { get; set; } = ""; public int Who { get; set; } public string WhoName { get; set; } = ""; public string Why { get; set; } = ""; public List<string> Lines { get; set; } = []; }
public record ModInput(string? What, int Account = 0, int Report = 0);
public class Spoken { public int Acc; public string Name = ""; public readonly Queue<string> Lines = new(); public string Last = ""; public int Same; }

// Tira palavrão pesado e xingamento da conversa pública. Não é um juiz: pega o comum, inclusive com acento, número no lugar de letra e letra repetida. O resto é para a denúncia.
public static class Words
{
    private static readonly string[] Whole = ["cu", "puta", "putas", "fdp", "vsf", "vtnc", "tnc", "pqp", "krl", "caralho", "porra", "merda", "bosta", "buceta", "boceta", "xota", "piroca", "viado", "viadinho", "bicha", "sapatao", "traveco", "macaco", "macaca", "crioulo", "retardado", "retardada", "mongoloide", "arrombado", "arrombada", "cuzao", "corno", "vagabunda", "vadia", "estupro", "estuprar", "foder", "fuck", "fucking", "fucker", "shit", "bitch", "cunt", "nigger", "nigga", "faggot", "fag", "retard", "whore", "slut", "dick", "pussy", "rape"];
    private static readonly HashSet<string> Set = [.. Whole.Select(Squeeze)];
    private static char Plain(char c) => c switch { '0' => 'o', '1' or '!' => 'i', '3' => 'e', '4' or '@' => 'a', '5' or '$' => 's', '7' => 't', _ => char.ToLowerInvariant(c) };
    private static string Squeeze(string w) { var b = new StringBuilder(); foreach (var c in w.Normalize(NormalizationForm.FormD)) { if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue; var q = Plain(c); if (!char.IsLetter(q)) continue; if (b.Length == 0 || b[^1] != q) b.Append(q); } return b.ToString(); }
    public static bool Bad(string word) => Set.Contains(Squeeze(word)) && word.Any(char.IsLetter);
    public static string Mask(string text) => string.Join(' ', text.Split(' ').Select(w => Bad(w) ? new string('*', w.Length) : w));
    public static bool AnyBad(string text) => text.Split(' ', '_', '-', '.').Any(Bad);
}

public partial class Zone
{
    public const int MaxMuted = 100, MaxReports = 100, SpokenLines = 5; public const long SilenceSecs = 24 * 3600;
    private readonly Dictionary<int, Spoken> spoken = []; // quem falou há pouco: serve para silenciar ou denunciar mesmo quem já saiu
    public bool Muted(int listener, int speaker) => Docs.Muted.TryGetValue(listener, out var m) && m.ContainsKey(speaker);
    private bool Silenced(Player p) { if (!Docs.Silenced.TryGetValue(p.Account, out var until)) return false; if (Clock < until) { p.Say("msg", "Você está silenciado pela administração. O jogo continua normal."); return true; } Docs.Silenced.Remove(p.Account); return false; }
    // guarda as últimas falas e segura a mesma frase repetida: a terceira seguida não sai
    private bool Spoke(Player p, string text)
    {
        if (!spoken.TryGetValue(p.Id, out var s)) { if (spoken.Count >= 300) foreach (var k in spoken.Keys.Where(k => !Players.ContainsKey(k)).Take(100).ToArray()) spoken.Remove(k); spoken[p.Id] = s = new Spoken { Acc = p.Account, Name = p.Name }; }
        if (s.Last == text) { if (++s.Same >= 2) { p.Say("msg", "Você já disse isso."); return false; } } else { s.Last = text; s.Same = 0; }
        s.Lines.Enqueue(text); while (s.Lines.Count > SpokenLines) s.Lines.Dequeue(); return true;
    }
    private (int Acc, string Name) Whom(int id) => Players.TryGetValue(id, out var o) && o.Brain is null ? (o.Account, o.Name) : spoken.TryGetValue(id, out var s) ? (s.Acc, s.Name) : (0, "");
    private void ModerateAct(Player p, string what, int id, string why)
    {
        switch (what)
        {
            case "mute":
                var (acc, name) = Whom(id); if (acc == 0 || acc == p.Account) return; if (!Docs.Muted.TryGetValue(p.Account, out var mine)) Docs.Muted[p.Account] = mine = []; if (mine.Count >= MaxMuted) { p.Say("msg", "Sua lista de silenciados está cheia."); return; }
                mine[acc] = name; p.Say("msg", $"{name} foi silenciado. Você não vê mais o que essa pessoa escreve nem recebe convite dela."); p.Say("muted", "add", acc, name); Settle(p); break;
            case "unmute": if (Docs.Muted.TryGetValue(p.Account, out var m)) { m.Remove(id); if (m.Count == 0) Docs.Muted.Remove(p.Account); Settle(p); } MutedList(p); break; // aqui o número é a conta, porque a pessoa pode estar fora
            case "list": MutedList(p); break;
            case "report":
                var (who, wname) = Whom(id); if (who == 0 || who == p.Account) return; if (Now < p.ReportT) { p.Say("msg", "Espere um pouco antes de denunciar de novo."); return; } p.ReportT = Now + 30;
                var old = Docs.Reports.FirstOrDefault(r => r.By == p.Account && r.Who == who); if (old is not null) Docs.Reports.Remove(old); if (Docs.Reports.Count >= MaxReports) Docs.Reports.RemoveAt(0);
                Docs.Reports.Add(new Report { Id = ++Docs.Seq, At = Clock, By = p.Account, ByName = p.Name, Who = who, WhoName = wname, Why = why is "ofensa" or "assedio" or "golpe" or "spam" ? why : "outro", Lines = spoken.TryGetValue(id, out var sp) ? [.. sp.Lines] : [] });
                p.Say("msg", "Denúncia enviada. Obrigado por avisar."); Settle(p); break;
        }
    }
    private void MutedList(Player p) => p.Say("muted", "list", (Docs.Muted.GetValueOrDefault(p.Account) ?? []).Select(k => new object[] { k.Key, k.Value }).ToArray());
    public string? BanOf(int account) => Docs.Banned.GetValueOrDefault(account);
    /// <summary>Ação do administrador. Devolve falso se o pedido não faz sentido.</summary>
    public bool Moderate(ModInput i)
    {
        var name = Docs.Reports.FirstOrDefault(r => r.Who == i.Account)?.WhoName ?? ByAccount(i.Account)?.Name ?? Docs.Banned.GetValueOrDefault(i.Account) ?? "";
        switch (i.What)
        {
            case "dismiss": return Docs.Reports.RemoveAll(r => r.Id == i.Report) > 0;
            case "silence": if (i.Account <= 0) return false; Docs.Silenced[i.Account] = Clock + SilenceSecs; Docs.Reports.RemoveAll(r => r.Who == i.Account); ByAccount(i.Account)?.Say("msg", "Você está silenciado pela administração. O jogo continua normal."); return true;
            case "ban": if (i.Account <= 0) return false; Docs.Banned[i.Account] = name; Docs.Reports.RemoveAll(r => r.Who == i.Account); return true;
            case "clear": return Docs.Banned.Remove(i.Account) | Docs.Silenced.Remove(i.Account);
            default: return false;
        }
    }
    public object Reports() => new
    {
        reports = Docs.Reports.OrderByDescending(r => r.At).Select(r => new { r.Id, r.At, r.ByName, r.Who, r.WhoName, r.Why, r.Lines, count = Docs.Reports.Count(q => q.Who == r.Who) }).ToArray(),
        banned = Docs.Banned.Select(b => new { account = b.Key, name = b.Value }).ToArray(), silenced = Docs.Silenced.Where(s => s.Value > Clock).Select(s => new { account = s.Key, until = s.Value }).ToArray()
    };
    /// <summary>A conta foi apagada: tira do reino tudo que era dela, sem prejudicar quem ficou.</summary>
    public void Forget(int acc)
    {
        foreach (var o in Players.Values.Where(o => o.HomeIn == acc).ToArray()) { GoOut(o); Home(o); }
        foreach (var l in Docs.Market.Where(l => l.Acc == acc || l.Bid > 0 && l.BidAcc == acc).ToArray())
        {
            Docs.Market.Remove(l); if (l.Acc != acc) Box(l.Acc).Items.Add(FromListing(l)); // o maior lance era dela: o item volta para quem vendia
            else if (l.Bid > 0 && l.BidAcc != acc) Box(l.BidAcc).Gold += l.Bid; // o anúncio era dela: quem deu lance recebe de volta
        }
        if (ClanOf(acc) is { } c) { c.Members.Remove(acc); c.Gave.Remove(acc); c.Paid.Remove(acc); if (c.Members.Count == 0) Docs.Clans.Remove(c); else if (c.Owner == acc) c.Owner = c.Members.Keys.First(); foreach (var o in Players.Values.Where(o => c.Members.ContainsKey(o.Account))) SendMe(o); }
        Docs.Notes.RemoveAll(n => n.Acc == acc); Docs.Ghosts.Remove(acc); Docs.Batons.Remove(acc); Docs.Mail.Remove(acc); Docs.Homes.Remove(acc); Docs.Formed.Remove(acc); Docs.Letters.Remove(acc); Docs.Friends.Remove(acc); Docs.Muted.Remove(acc); Docs.Silenced.Remove(acc); Docs.Banned.Remove(acc); Docs.WeekCrown.Remove(acc); Docs.Bonds.Remove(acc);
        foreach (var f in Docs.Friends.Values) f.Remove(acc); foreach (var m in Docs.Muted.Values) m.Remove(acc); foreach (var b in Docs.Letters.Values) b.RemoveAll(l => l.From == acc); foreach (var k in Docs.Bonds.Where(b => b.Value.Master == acc).Select(b => b.Key).ToArray()) Docs.Bonds.Remove(k);
        Docs.Ranks.RemoveAll(r => r.Acc == acc); Docs.Podium.RemoveAll(r => r.Acc == acc); Docs.Abyss.RemoveAll(r => r.Acc == acc); if (Docs.AbyssKing?.Acc == acc) Docs.AbyssKing = null; Docs.WeekSolo.RemoveAll(r => r.Acc == acc); Docs.WeekTeam.RemoveAll(r => r.Acc == acc); Docs.Reports.RemoveAll(r => r.By == acc || r.Who == acc);
        var accStr = acc.ToString(); foreach (var k in Docs.Foes.Keys.Where(k => k.StartsWith(accStr + ">") || k.EndsWith(">" + accStr)).ToArray()) Docs.Foes.Remove(k);
        foreach (var k in spoken.Where(s => s.Value.Acc == acc).Select(s => s.Key).ToArray()) spoken.Remove(k);
    }
}
