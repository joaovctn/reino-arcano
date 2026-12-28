namespace ReinoArcano.Api.World;

public class Ballot { public Dictionary<int, string> By { get; set; } = []; public string Last { get; set; } = ""; }
public class Letter { public int From { get; set; } public string Name { get; set; } = ""; public string Text { get; set; } = ""; }

// História com escolhas e amizades.
public partial class Zone
{
    // ---------- escolhas: cada conta tem um voto e a cidade segue a maioria (no empate, a última decisão) ----------
    public string City(string key)
    {
        if (!Docs.City.TryGetValue(key, out var b) || b.By.Count == 0) return ""; int a = b.By.Values.Count(v => v == "a"), n = b.By.Count - a; return a == n ? b.Last : a > n ? "a" : "b";
    }
    private double Tax => City("refugiados") == "a" ? .02 : .05;
    private double GateMax => City("refugiados") == "b" ? 140 : 100;
    private int ForgePrice(Item i, int plus, Player p) => (int)Math.Ceiling(Data.ForgeCost(i, plus) * (City("coracao") == "a" ? .8 : 1) * (Data.FateOf(p.C) == "b" ? .8 : 1) * StagePrice);
    private int PotionPrice(bool hp, Player p) => (int)Math.Ceiling((hp ? Data.HpPotionPrice : Data.MpPotionPrice) * (City("coracao") == "b" ? .7 : 1) * (Data.FateOf(p.C) == "a" ? .7 : 1) * StagePrice);
    private void Choose2(Player p, string key, string side)
    {
        if (p.Dead || side is not ("a" or "b") || p.C.Quest >= Data.Quests.Length) return; var q = Data.Quests[p.C.Quest];
        if (q.Mob != "choice:" + key || p.C.QuestN != 0 || !Data.Choices.TryGetValue(key, out var ch)) return; if (FarFromVarek(p)) return; if (key == Data.Fate) { ChooseFate(p, side); return; }
        var was = City(key); if (!Docs.City.TryGetValue(key, out var b)) Docs.City[key] = b = new Ballot(); b.By[p.Account] = side; b.Last = side; p.C.QuestN = q.Count; p.Dirty = true; p.Say("quest", "ready", q.Id); SendMe(p); Checkpoint?.Invoke(p);
        if (City(key) != was) foreach (var o in Players.Values) { o.Say("sys", $"{p.Name} decidiu: {(side == "a" ? ch.A : ch.B)}. Valdória mudou."); o.Say("city", key, City(key)); }
    }
    private void Advance(Player p, string goal, int n = 1)
    {
        if (p.C.QuestN < 0 || p.C.Quest >= Data.Quests.Length) return; var q = Data.Quests[p.C.Quest]; if (q.Mob != goal || p.C.QuestN >= q.Count) return;
        p.C.QuestN = Math.Min(q.Count, p.C.QuestN + n); p.Dirty = true; if (p.C.QuestN == q.Count) p.Say("quest", "ready", q.Id); SendMe(p);
    }

    // ---------- amigos: por conta, então valem para todas as classes ----------
    private Dictionary<int, string> Pals(int acc) => Docs.Friends.TryGetValue(acc, out var f) ? f : Docs.Friends[acc] = [];
    private Player? ByAccount(int acc) => Players.Values.FirstOrDefault(o => o.Account == acc);
    private void FriendAct(Player p, string what, int id)
    {
        switch (what)
        {
            case "ask":
                if (!Players.TryGetValue(id, out var o) || o == p || Muted(o.Account, p.Account)) return; if (Pals(p.Account).ContainsKey(o.Account)) { p.Say("msg", $"{o.Name} já é seu amigo."); return; } if (Pals(p.Account).Count >= 50) { p.Say("msg", "Sua lista de amigos está cheia."); return; }
                o.FriendFrom = p.Id; o.Say("invite", "friend", p.Id, p.Name); p.Say("msg", $"Pedido de amizade enviado para {o.Name}."); return;
            case "accept":
                if (p.FriendFrom != id || !Players.TryGetValue(id, out var f)) return; p.FriendFrom = 0; if (Pals(p.Account).Count >= 50 || Pals(f.Account).Count >= 50) { p.Say("msg", "Lista de amigos cheia."); return; }
                Pals(p.Account)[f.Account] = f.Name; Pals(f.Account)[p.Account] = p.Name; Settle(p, f); p.Say("msg", $"Você e {f.Name} agora são amigos."); f.Say("msg", $"Você e {p.Name} agora são amigos."); FriendList(f); break;
            case "remove": if (Docs.Friends.TryGetValue(p.Account, out var myPals) && myPals.Remove(id)) { if (Docs.Friends.TryGetValue(id, out var otherPals)) otherPals.Remove(p.Account); Settle(p); if (ByAccount(id) is { } g) FriendList(g); } break;
        }
        FriendList(p);
    }
    private void FriendList(Player p) => p.Say("friends", (Docs.Friends.GetValueOrDefault(p.Account) ?? []).Select(f => { var o = ByAccount(f.Key); return new object[] { f.Key, o?.Name ?? f.Value, o?.Id ?? 0, o?.C.Cls ?? "", o?.C.Level ?? 0, o is null ? "" : PlaceOf(o), o?.Party is null ? 0 : 1 }; }).OrderByDescending(r => (int)r[2] != 0).ToArray());
    // recado: só entre amigos, para ninguém receber mensagem de desconhecido
    private void Tell(Player p, string rest)
    {
        var cut = rest.IndexOf(' '); if (cut < 1 || !int.TryParse(rest[..cut], out var acc)) return; var text = rest[(cut + 1)..].Trim(); if (text.Length == 0 || !Pals(p.Account).TryGetValue(acc, out var name) || Silenced(p)) return; if (Muted(acc, p.Account)) { p.Say("tell", acc, name, text, 1); return; } // não avisa que foi silenciado: avisar só atiça
        if (ByAccount(acc) is { } o) { o.Say("tell", p.Account, p.Name, text, 0); p.Say("tell", acc, o.Name, text, 1); return; }
        if (!Docs.Letters.TryGetValue(acc, out var box)) Docs.Letters[acc] = box = []; if (box.Count >= 20) { p.Say("msg", $"A caixa de recados de {name} está cheia."); return; }
        box.Add(new Letter { From = p.Account, Name = p.Name, Text = text }); p.Say("tell", acc, name, text, 1); p.Say("msg", $"{name} lê quando entrar no reino."); Settle(p);
    }
    private void ReadLetters(Player p) { if (!Docs.Letters.Remove(p.Account, out var box)) return; foreach (var l in box) p.Say("tell", l.From, l.Name, l.Text, 0); Settle(p); }
}
