namespace ReinoArcano.Api.World;

/// <summary>Recado deixado num lugar do mundo. Só o autor e os amigos dele veem.</summary>
public class Note { public int Id { get; set; } public int Acc { get; set; } public string Name { get; set; } = ""; public double X { get; set; } public double Z { get; set; } public string Text { get; set; } = ""; public int Day { get; set; } }

// Para quem joga em horários diferentes: um recado fincado no chão ("o baú está atrás desta pedra", "te espero aqui amanhã") e
// um presente pelo correio para o amigo que está fora. Só entre amigos: ninguém lê nem recebe nada de desconhecido.
public partial class Zone
{
    public const int NoteMax = 5, NoteDays = 14, NoteLen = 80, GiftBox = 10;
    private bool Pal(int a, int b) => Docs.Friends.TryGetValue(a, out var f) && f.ContainsKey(b); // sem criar lista vazia para quem não tem amigos
    private void NoteAct(Player p, string what, string arg)
    {
        if (what == "del") { if (int.TryParse(arg, out var id) && Docs.Notes.RemoveAll(n => n.Id == id && n.Acc == p.Account) > 0) { Settle(p); NotesAround(p.Account); } return; }
        if (what != "put" || p.Dead || MatchOf(p) is not null) return; if (p.Inst != 0) { p.Say("msg", "Recado só no mundo aberto."); return; } if (Silenced(p) || Now < p.NoteAt) return;
        var text = Clean(arg); if (text.Length > NoteLen) text = text[..NoteLen]; if (text.Length == 0) return; p.NoteAt = Now + 10;
        var mine = Docs.Notes.Where(n => n.Acc == p.Account).ToList(); if (mine.Count >= NoteMax) Docs.Notes.Remove(mine[0]); // o mais antigo dá lugar
        Docs.Notes.Add(new Note { Id = ++Docs.Seq, Acc = p.Account, Name = p.Name, X = Math.Round(p.X, 1), Z = Math.Round(p.Z, 1), Text = text, Day = Day });
        p.Say("msg", "Recado fincado. Seus amigos veem quando passarem por aqui."); Settle(p); NotesAround(p.Account);
    }
    // quem recebe a lista de novo: o autor e os amigos dele que estão no reino
    private void NotesAround(int acc) { foreach (var o in Players.Values) if (o.Brain is null && (o.Account == acc || Pal(o.Account, acc))) NotesTo(o); }
    private void NotesTo(Player p)
    {
        Docs.Notes.RemoveAll(n => Day - n.Day > NoteDays);
        p.Say("notes", Docs.Notes.Where(n => n.Acc == p.Account || Pal(p.Account, n.Acc) && Pal(n.Acc, p.Account) && !Muted(p.Account, n.Acc))
            .Select(n => new object[] { n.Id, n.Name, n.X, n.Z, n.Text, n.Acc == p.Account ? 1 : 0, Math.Max(0, NoteDays - (Day - n.Day)) }).ToArray());
    }

    // ---------- presente pelo correio ----------
    private void Gift(Player p, int acc, string what)
    {
        if (p.Dead || p.Trade is not null || MatchOf(p) is not null || acc == p.Account || Muted(acc, p.Account) || !Pal(p.Account, acc) || !Pal(acc, p.Account)) return; var name = Docs.Friends[p.Account][acc];
        var hadBox = Docs.Mail.ContainsKey(acc); var box = Box(acc); string sent;
        if (what.StartsWith("gold:")) { if (!long.TryParse(what[5..], out var g) || g <= 0) { if (!hadBox) Docs.Mail.Remove(acc); return; } g = Math.Min(g, p.C.Gold); if (g <= 0) { if (!hadBox) Docs.Mail.Remove(acc); return; } p.C.Gold -= g; box.Gold += g; sent = $"{g} de ouro"; }
        else if (what.StartsWith("mat:")) { if (GiftMat(p, box, name, what) is not { } txt) { if (!hadBox && box.Gold == 0 && box.Items.Count == 0 && box.Mats.Count == 0) Docs.Mail.Remove(acc); return; } sent = txt; } // v169
        else
        {
            if (p.C.Bag.FirstOrDefault(b => b.Uid == what) is not { } it) { if (!hadBox) Docs.Mail.Remove(acc); return; } if (it.Lock) { if (!hadBox) Docs.Mail.Remove(acc); p.Say("msg", "Tire o cadeado do item antes de enviar."); return; }
            if (box.Items.Count >= GiftBox) { p.Say("msg", $"O correio de {name} está cheio."); return; }
            p.C.Bag.Remove(it); box.Items.Add(it); sent = (Data.Items.TryGetValue(it.Id, out var d) ? d.Name : it.Id) + (Data.Broken(it) ? " (QUEBRADA)" : it.Wear > 0 ? $" (durabilidade {DurPct(it)}%)" : ""); // v172: quem recebe sabe o estado da peça
        }
        p.Say("msg", $"🎁 {sent} a caminho de {name}.");
        if (ByAccount(acc) is { } o) { ClaimMailBody(o, false); o.Say("msg", $"🎁 {p.Name} enviou {sent}."); Settle(p, o); } // atômico: remetente, destinatário e correio salvam no mesmo lote (sem janela de duplicação)
        else { if (!Docs.Letters.TryGetValue(acc, out var l)) Docs.Letters[acc] = l = []; if (l.Count < 20) l.Add(new Letter { From = p.Account, Name = p.Name, Text = $"🎁 Enviei {sent} pelo correio." }); Settle(p); }
    }
}
