namespace ReinoArcano.Api.World;

/// <summary>Encantamento de item. V são os três graus; Slots, onde ele pode sair.</summary>
public record EnchantDef(string Id, string Name, string Icon, Slot[] Slots, double[] V, string Text);

public static class Enchants
{
    public static readonly Dictionary<string, EnchantDef> All = new EnchantDef[]
    {
        new("forca", "Força", "⚔️", [Slot.Weapon, Slot.Gloves], [.03, .05, .08], "de ataque"),
        new("vigor", "Vigor", "❤️", [Slot.Armor, Slot.Cloak, Slot.Legs, Slot.Boots], [.04, .06, .09], "de vida"),
        new("muralha", "Muralha", "🛡️", [Slot.Armor, Slot.Cloak, Slot.Gloves, Slot.Legs, Slot.Boots], [.06, .10, .15], "de defesa"),
        new("precisao", "Precisão", "🎯", [Slot.Weapon, Slot.Gloves], [.02, .03, .05], "de crítico"),
        new("sede", "Sede", "🩸", [Slot.Weapon], [.01, .02, .03], "do dano vira vida"),
        new("agilidade", "Agilidade", "💨", [Slot.Gloves, Slot.Cloak], [.02, .04, .06], "menos recarga"),
        new("cacador", "Caçador", "🪙", [Slot.Weapon, Slot.Armor, Slot.Gloves, Slot.Cloak, Slot.Legs, Slot.Boots], [.05, .08, .12], "de ouro de monstros"),
    }.ToDictionary(e => e.Id);
    public static readonly double[] Odds = [.60, .30, .10]; // grau 1, 2 e 3
    public static int Room(Item i) => i.Rar >= 4 ? 3 : i.Rar >= 2 ? 2 : 1;
    public static int Cost(Item i, int has) => 3 + i.Rar * 2 + has * 2;
    public static int GoldCost(Item i) => 60 * (i.Rar + 1);
    public static int Yield(Item i, BagItem b) => i.Rar + 1 + b.Plus / 2 + (b.Enc?.Count ?? 0);
    public static string Roll(Item i, List<string> has, Random rng)
    {
        var pool = All.Values.Where(e => e.Slots.Contains(i.Slot) && !has.Any(h => h.StartsWith(e.Id + ":"))).ToArray(); var pick = pool[rng.Next(pool.Length)]; var r = rng.NextDouble();
        return $"{pick.Id}:{(r < Odds[2] ? 3 : r < Odds[2] + Odds[1] ? 2 : 1)}";
    }
    /// <summary>Tira do que foi gravado tudo que não existe, não cabe no item ou está repetido.</summary>
    public static List<string>? Clean(Item i, List<string>? enc)
    {
        if (enc is null) return null; var ok = new List<string>(); var seen = new HashSet<string>();
        foreach (var e in enc) { var s = e?.Split(':'); if (s is { Length: 2 } && All.TryGetValue(s[0], out var d) && d.Slots.Contains(i.Slot) && s[1] is "1" or "2" or "3" && seen.Add(s![0]) && ok.Count < Room(i)) ok.Add(e!); }
        return ok.Count == 0 ? null : ok;
    }
    public static double Sum(IEnumerable<BagItem> worn, string id) { double t = 0; foreach (var b in worn) if (b.Enc is not null) foreach (var e in b.Enc) if (e is not null && e.Length == id.Length + 2 && e.StartsWith(id) && e[^1] is >= '1' and <= '3') t += All[id].V[e[^1] - '1']; return t; }
}

public partial class Zone
{
    // na arena os encantamentos que mudam o duelo não valem: lá conta a habilidade
    private double Enc(Player p, string id) => MatchOf(p) is null ? Enchants.Sum(p.C.Eq.Values, id) : 0;
    private void Enchant(Player p, string uid, int at)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "A forja fica na praça de Valdória."); return; }
        var b = p.C.Bag.Concat(p.C.Eq.Values).FirstOrDefault(i => i.Uid == uid); if (b is null) return; var it = Data.Items[b.Id]; var enc = b.Enc ?? []; var redo = enc.Count >= Enchants.Room(it); if (redo && (at < 0 || at >= enc.Count)) return;
        var cost = Enchants.Cost(it, enc.Count); var gold = Enchants.GoldCost(it); if (p.C.Mats.GetValueOrDefault("essencia") < cost || p.C.Gold < gold) { p.Say("msg", "Faltam essência ou ouro."); return; }
        p.C.Mats["essencia"] -= cost; p.C.Gold -= gold; if (redo) enc.RemoveAt(at); var got = Enchants.Roll(it, enc, rng); if (redo) enc.Insert(at, got); else enc.Add(got); b.Enc = enc; p.Hp = Math.Min(p.Hp, p.C.MaxHp);
        p.Say("enchant", b.Id, got); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    private void Recycle(Player p, string uid)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "A forja fica na praça de Valdória."); return; }
        var b = p.C.Bag.FirstOrDefault(i => i.Uid == uid); if (b is null || Held(p, b)) return; // só da mochila: item vestido não se recicla sem querer
        if (p.C.Mats.GetValueOrDefault("essencia") >= Data.MatMax) { p.Say("msg", "Você já carrega o máximo desse material."); return; }
        KeepGem(p, b); p.C.Bag.Remove(b); var n = Enchants.Yield(Data.Items[b.Id], b); AddMat(p.C, "essencia", n); p.Say("gather", "done", "essencia", n); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
}
