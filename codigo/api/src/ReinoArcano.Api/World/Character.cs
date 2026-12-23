using System.Text.Json;

namespace ReinoArcano.Api.World;

// O personagem que vale: nível, ouro e mochila moram aqui, no servidor. O navegador só mostra.
public class BagItem { public string Uid { get; set; } = ""; public string Id { get; set; } = ""; }

public class Character
{
    public int V { get; set; } = 1;
    public string Cls { get; set; } = "warrior";
    public string Stance { get; set; } = "sword_1h";
    public int Level { get; set; } = 1;
    public int Xp { get; set; }
    public long Gold { get; set; }
    public int HpPots { get; set; } = 3;
    public int MpPots { get; set; } = 2;
    public List<BagItem> Bag { get; set; } = [];
    public Dictionary<string, BagItem> Eq { get; set; } = [];   // Weapon, Armor, Gloves, Cloak
    public int Quest { get; set; }          // índice na lista de missões
    public int QuestN { get; set; } = -1;   // -1 = ainda não aceita
    public double X { get; set; } = Data.SpawnX;
    public double Z { get; set; } = Data.SpawnZ;
    public double Hp { get; set; } = -1;    // -1 = cheio
    public long Kills { get; set; }

    public string ToJson() => JsonSerializer.Serialize(this);

    // Lê o que estava gravado e conserta o que não faz sentido (item que saiu do jogo, nível fora da faixa…).
    public static Character FromJson(string? json, string cls)
    {
        Character c;
        try { c = string.IsNullOrWhiteSpace(json) ? new Character() : JsonSerializer.Deserialize<Character>(json) ?? new Character(); }
        catch (JsonException) { c = new Character(); }
        c.Cls = Data.Classes.ContainsKey(cls) ? cls : "warrior";
        c.Level = Math.Clamp(c.Level, 1, Data.MaxLevel); c.Xp = Math.Max(0, c.Xp); c.Gold = Math.Max(0, c.Gold);
        c.HpPots = Math.Clamp(c.HpPots, 0, Data.MaxPotions); c.MpPots = Math.Clamp(c.MpPots, 0, Data.MaxPotions);
        c.Bag = (c.Bag ?? []).Where(i => i is not null && Data.Items.ContainsKey(i.Id ?? "")).Take(Data.BagSize).ToList();
        c.Eq = (c.Eq ?? []).Where(e => e.Value is not null && Data.Items.TryGetValue(e.Value.Id ?? "", out var it) && it.Slot.ToString() == e.Key).ToDictionary(e => e.Key, e => e.Value);
        c.Quest = Math.Clamp(c.Quest, 0, Data.Quests.Length);
        if (!double.IsFinite(c.X) || !double.IsFinite(c.Z) || Math.Abs(c.X) > Data.Edge || Math.Abs(c.Z) > Data.Edge) { c.X = Data.SpawnX; c.Z = Data.SpawnZ; }
        return c;
    }

    private IEnumerable<Item> Worn => Eq.Values.Select(b => Data.Items[b.Id]);
    public ClassDef Def => Data.Classes[Cls];
    public double MaxHp => Math.Round((100 + (Level - 1) * 16) * Def.HpMul + Worn.Sum(i => i.Hp));
    public double Atk => (13 + (Level - 1) * 4 + Worn.Sum(i => i.Atk)) * Def.DmgMul;
    public double Armor => Def.Def + (Level - 1) * 1.2 + Worn.Sum(i => i.Def);
    public double TakenMul => 60 / (60 + Armor); // 60 de defesa = metade do dano; nunca chega a zero
}
