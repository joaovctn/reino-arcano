namespace ReinoArcano.Api.World;

/// <summary>Gema: V são os três graus. O jogador escolhe onde encaixa; cada item aceita uma.</summary>
public record GemDef(string Id, string Name, string Icon, string Color, double[] V, string Text);

public static class Gems
{
    public static readonly Dictionary<string, GemDef> All = new GemDef[]
    {
        new("rubi", "Rubi", "🔴", "#e0364a", [.03, .05, .08], "de ataque"),
        new("esmeralda", "Esmeralda", "🟢", "#3ddc7a", [.04, .06, .09], "de vida"),
        new("diamante", "Diamante", "⚪", "#dfe8f2", [.06, .10, .15], "de defesa"),
        new("topazio", "Topázio", "🟡", "#ffc23a", [.02, .03, .05], "de crítico"),
        new("safira", "Safira", "🔵", "#4a9dff", [.08, .14, .22], "de energia por segundo"),
        new("ametista", "Ametista", "🟣", "#b05cff", [.12, .20, .32], "de dano nas reações"),
    }.ToDictionary(g => g.Id);
    public const int Need = 3, BuyPrice = 600; public static readonly int[] JoinGold = [0, 150, 500]; public const int PullGold = 80;
    public static bool Fits(Item i) => i.Rar >= 2 && i.Slot is not (Slot.Legs or Slot.Boots);
    public static (GemDef D, int G)? Parse(string? s) { var p = s?.Split(':'); return p is { Length: 2 } && All.TryGetValue(p[0], out var d) && int.TryParse(p[1], out var g) && g is >= 1 and <= 3 ? (d, g) : null; }
    public static double Sum(IEnumerable<BagItem> worn, string id) { double t = 0; foreach (var b in worn) if (b.Gem is not null && Parse(b.Gem) is { } x && x.D.Id == id) t += x.D.V[x.G - 1]; return t; }
    public static string Roll(Random rng, double better) => $"{All.Keys.ElementAt(rng.Next(All.Count))}:{(rng.NextDouble() < better * .25 ? 3 : rng.NextDouble() < better ? 2 : 1)}";
}

// Gemas e aparência. As gemas ficam num estojo à parte (não ocupam a mochila); o visual sai do guarda-roupa.
public partial class Zone
{
    private double Gem(Player p, string id) => MatchOf(p) is null ? Gems.Sum(p.C.Eq.Values, id) : 0;
    private static void AddGem(Character c, string gem, int n = 1) { var t = Math.Clamp(c.Gems.GetValueOrDefault(gem) + n, 0, 999); if (t == 0) c.Gems.Remove(gem); else c.Gems[gem] = t; }
    private void FindGem(Player p, Mob m, bool big, bool prey)
    {
        var chance = prey ? 1 : big ? .4 : m.S.Lv >= 8 ? .012 : 0; if (chance <= 0 || rng.NextDouble() >= chance) return;
        var g = Gems.Roll(rng, m.Lv >= 17 ? .35 : prey || big ? .2 : .05); AddGem(p.C, g); p.Say("gem", g); p.Dirty = true;
    }
    /// <summary>Item que vai embora devolve a gema ao estojo: vender, reciclar ou anunciar nunca custa uma gema.</summary>
    private static void KeepGem(Player p, BagItem b) { if (b.Gem is null) return; AddGem(p.C, b.Gem); b.Gem = null; }
    private void GemAct(Player p, string what, string uid, string gem)
    {
        if (p.Dead || p.Trade is not null) return; var c = p.C; if (!NearShop(p)) { p.Say("msg", "O joalheiro atende na praça de Valdória."); return; }
        var b = c.Bag.Concat(c.Eq.Values).FirstOrDefault(i => i.Uid == uid);
        switch (what)
        {
            case "set":
                if (b is null || Gems.Parse(gem) is null || c.Gems.GetValueOrDefault(gem) < 1 || !Gems.Fits(Data.Items[b.Id])) return;
                if (b.Gem == gem) return; if (b.Gem is not null) { var pay = Gems.PullGold * Gems.Parse(b.Gem)!.Value.G; if (c.Gold < pay) { p.Say("msg", "Ouro insuficiente."); return; } c.Gold -= pay; KeepGem(p, b); }
                AddGem(c, gem, -1); b.Gem = gem; break;
            case "pull": if (b?.Gem is null) return; var cost = Gems.PullGold * Gems.Parse(b.Gem)!.Value.G; if (c.Gold < cost) { p.Say("msg", "Ouro insuficiente."); return; } c.Gold -= cost; KeepGem(p, b); break;
            case "join":
                if (Gems.Parse(gem) is not { } g || g.G >= 3 || c.Gems.GetValueOrDefault(gem) < Gems.Need) return;
                var next = $"{g.D.Id}:{g.G + 1}"; if (c.Gems.GetValueOrDefault(next) >= 999) { p.Say("msg", "Limite de gemas atingido."); return; }
                if (c.Gold < Gems.JoinGold[g.G]) { p.Say("msg", "Ouro insuficiente."); return; }
                c.Gold -= Gems.JoinGold[g.G]; AddGem(c, gem, -Gems.Need); AddGem(c, next); p.Say("gem", next); break;
            case "buy": if (Gems.Parse(gem) is not { G: 1 }) return; if (c.Gems.GetValueOrDefault(gem) >= 999) { p.Say("msg", "Limite de gemas atingido."); return; } if (c.Gold < Gems.BuyPrice) { p.Say("msg", "Ouro insuficiente."); return; } c.Gold -= Gems.BuyPrice; AddGem(c, gem); p.Say("gem", gem); break;
            default: return;
        }
        p.Hp = Math.Min(p.Hp, c.MaxHp); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- aparência ----------
    private static void Remember(Character c) { foreach (var b in c.Bag.Concat(c.Eq.Values)) if (!c.Ward.Contains(b.Id)) c.Ward.Add(b.Id); }
    /// <summary>O que os outros veem: o visual escolhido no lugar da peça vestida. Sem peça no lugar, não há o que disfarçar.</summary>
    public static IEnumerable<object[]> Looks(Character c) => c.Eq.Select(e => new object[] { c.Look.TryGetValue(e.Key, out var l) ? l : e.Value.Id, e.Value.Plus }).Concat(c.Look.ContainsKey("Helm") ? new[] { new object[] { "-elmo", 0 } } : Array.Empty<object[]>());
    private void LookAct(Player p, string slot, string id)
    {
        var c = p.C; if (slot == "Helm") { if (id == "off" ? !c.Look.TryAdd("Helm", "off") : !c.Look.Remove("Helm")) return; p.Ver++; p.Dirty = true; SendMe(p); return; } // mostrar o rosto: só muda o que se vê
        if (!Enum.TryParse<Slot>(slot, out var s) || !Enum.IsDefined(s)) return;
        if (id == "") { if (!c.Look.Remove(slot)) return; } else { if (!c.Ward.Contains(id) || !Data.Items.TryGetValue(id, out var it) || it.Slot != s) return; c.Look[slot] = id; }
        p.Ver++; p.Dirty = true; SendMe(p);
    }
}
