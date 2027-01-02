using System.Text.Json;

namespace ReinoArcano.Api.World;

// O personagem que vale: nível, ouro e mochila moram aqui, no servidor. O navegador só mostra.
public class BagItem { public string Uid { get; set; } = ""; public string Id { get; set; } = ""; public int Plus { get; set; } public List<string>? Enc { get; set; } public string? Gem { get; set; } public string? By { get; set; } public bool Lock { get; set; } public int Wear { get; set; } } // Enc: "forca:2" (encantamento e grau)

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
    public Dictionary<string, BagItem> Eq { get; set; } = [];   // Weapon, Armor, Gloves, Cloak, Legs, Boots
    public int Quest { get; set; }          // índice na lista de missões
    public int QuestN { get; set; } = -1;   // -1 = ainda não aceita
    public double X { get; set; } = Data.SpawnX;
    public double Z { get; set; } = Data.SpawnZ;
    public double Hp { get; set; } = -1;    // -1 = cheio
    public long Kills { get; set; }
    public int Bosses { get; set; }
    public Dictionary<string, int> Uses { get; set; } = [];      // técnica → acertos (vira nível da técnica)
    public Dictionary<string, string> Path { get; set; } = [];   // técnica → "a" ou "b"
    public Dictionary<string, int> Mats { get; set; } = [];      // materiais: ferro, erva, madeira, pedra, essência e (v169) os de monstro e os núcleos de chefe
    public Dictionary<string, int> Prof { get; set; } = [];      // quantas vezes colheu de cada um
    public int Elo { get; set; } = 1000; public int ArenaW { get; set; } public int ArenaL { get; set; } public int Season { get; set; }
    public int ArenaDay { get; set; } public int ArenaPaid { get; set; }
    public int ArenaFoeDay { get; set; } public Dictionary<int, int> ArenaFoes { get; set; } = []; // v171: quantas lutas que valeram ponto contra cada conta HOJE (anti-combinação; Data.RepeatK)
    public string BountyMob { get; set; } = ""; public int BountyN { get; set; } public int BountyCount { get; set; }
    public Dictionary<string, int> Gems { get; set; } = []; public List<string> Ward { get; set; } = []; public Dictionary<string, string> Look { get; set; } = []; // estojo de gemas, guarda-roupa e visual por lugar do corpo
    public Dictionary<string, int> Reacts { get; set; } = []; public Dictionary<string, int> Beast { get; set; } = []; // reações descobertas e abates por espécie
    public Dictionary<string, int> Combos { get; set; } = []; public int Hunts { get; set; } public int Tale { get; set; } public int TaleN { get; set; } public string TaleSide { get; set; } = ""; public int HeroDay { get; set; } public List<string> HeroDone { get; set; } = []; public int LastLaurel { get; set; } public int RaidWeek { get; set; } public int WeekDone { get; set; } public int Trial { get; set; } public int TrialN { get; set; } public List<string> Secrets { get; set; } = []; public Dictionary<string, int> Deeds { get; set; } = []; public string Title { get; set; } = "";   // combos já feitos em grupo e caçadas vencidas
    public string Fac { get; set; } = ""; public Dictionary<string, int> Rep { get; set; } = []; public string FacMob { get; set; } = ""; public int FacN { get; set; } public int FacDay { get; set; } public int FacDone { get; set; } // facção jurada, respeito em cada uma e tarefa do dia
    public List<string> Mounts { get; set; } = []; public string Mount { get; set; } = ""; public Dictionary<string, int[]> Rides { get; set; } = []; public int RideV { get; set; } public List<string> Ach { get; set; } = []; public int Abyss { get; set; } // montarias compradas, a escolhida, conquistas e o andar mais fundo
    public int BountyDay { get; set; } public int BountyDone { get; set; }
    public Dictionary<string, int> Tal { get; set; } = []; public string Spec { get; set; } = ""; public string Pet { get; set; } = ""; public int Reborn { get; set; } public List<Kit> Kits { get; set; } = []; public Dictionary<string, int> Jobs { get; set; } = []; public Dictionary<string, int> Elix { get; set; } = []; public int ValeDay { get; set; } public int ValePaid { get; set; } // talentos (pontos em cada um) e especialização
    public string Risk { get; set; } = ""; public Dictionary<string, int> RiskMats { get; set; } = []; public long RiskGold { get; set; } public Spoil? Spoil { get; set; } // v170 terra de risco: incursão aberta (id da área), a sacola de risco (fora de Mats e de Gold até guardar) e o espólio no chão
    public Dictionary<string, int> Mst { get; set; } = []; public Dictionary<string, string> MstPick { get; set; } = []; public int MstV { get; set; } // v168 maestria: pontos por trilha (tipo de arma ou "armor"), variação escolhida em cada marco ("arma:nível" → a|b) e versão da migração

    public int Rest { get; set; } public long RestAt { get; set; } // v175 fôlego: pontos de XP de bônus que restam e o carimbo (relógio do servidor, em segundos) da última vez que o herói esteve no mundo; 0 = nunca carimbado

    public string ToJson() => JsonSerializer.Serialize(this);

    // Lê o que estava gravado e conserta o que não faz sentido (item que saiu do jogo, nível fora da faixa…).
    public static Character FromJson(string? json, string cls)
    {
        Character c;
        try { c = string.IsNullOrWhiteSpace(json) ? new Character() : JsonSerializer.Deserialize<Character>(json) ?? new Character(); }
        catch (JsonException) { c = new Character(); }
        c.Cls = Data.Classes.ContainsKey(cls) ? cls : "warrior";
        c.Level = Math.Clamp(c.Level, 1, Data.MaxLevel); c.Xp = Math.Max(0, c.Xp); c.Gold = Math.Max(0, c.Gold); c.Rest = Math.Clamp(c.Rest, 0, Data.RestCap(c.Level)); c.RestAt = Math.Max(0, c.RestAt);
        c.HpPots = Math.Clamp(c.HpPots, 0, Data.MaxPotions); c.MpPots = Math.Clamp(c.MpPots, 0, Data.MaxPotions);
        c.Bag = (c.Bag ?? []).Where(i => i is not null && Data.Items.ContainsKey(i.Id ?? "")).Take(Data.BagSize).ToList();
        c.Eq = (c.Eq ?? []).Where(e => e.Value is not null && Data.Items.TryGetValue(e.Value.Id ?? "", out var it) && it.Slot.ToString() == e.Key).ToDictionary(e => e.Key, e => e.Value);
        foreach (var b in c.Bag.Concat(c.Eq.Values)) { b.Plus = Math.Clamp(b.Plus, 0, Data.ForgeOdds.Length); b.Wear = Math.Clamp(b.Wear, 0, Data.DurMax); b.Enc = Enchants.Clean(Data.Items[b.Id], b.Enc); if (b.Gem is not null && (World.Gems.Parse(b.Gem) is null || !World.Gems.Fits(Data.Items[b.Id]))) b.Gem = null; }
        { var seen = new HashSet<string>(); foreach (var b in c.Eq.Values.Concat(c.Bag)) if (string.IsNullOrEmpty(b.Uid) || !seen.Add(b.Uid)) { b.Uid = Guid.NewGuid().ToString("N")[..12]; seen.Add(b.Uid); } } // v172: Uid vazio ou repetido (dado antigo/corrompido) ganha um novo: vestir, vender e a foto do mundo contam com Uid único
        c.Gems = (c.Gems ?? []).Where(u => World.Gems.Parse(u.Key) is not null && u.Value > 0).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 1, 999)); c.Ward = (c.Ward ?? []).Where(i => Data.Items.ContainsKey(i ?? "")).Distinct().ToList();
        c.Look = (c.Look ?? []).Where(u => u.Key == "Helm" && u.Value == "off" || c.Ward.Contains(u.Value) && Data.Items[u.Value].Slot.ToString() == u.Key).ToDictionary(u => u.Key, u => u.Value);
        c.Uses = (c.Uses ?? []).Where(u => Data.Skills.ContainsKey(u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, 100_000));
        c.Path = (c.Path ?? []).Where(u => Data.Paths.ContainsKey(u.Key) && u.Value is "a" or "b").ToDictionary(u => u.Key, u => u.Value);
        c.Reacts = (c.Reacts ?? []).Where(u => Data.Reacts.Any(x => x.Id == u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 1, 100_000)); c.Beast = (c.Beast ?? []).Where(u => Data.MobById.ContainsKey(u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, 1_000_000));
        c.Combos = (c.Combos ?? []).Where(u => Zone.Combos.Any(x => x.Id == u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 1, 100_000)); c.Hunts = Math.Max(0, c.Hunts);
        c.Tale = Math.Clamp(c.Tale, 0, 5); c.TaleN = Math.Clamp(c.TaleN, 0, 1000); c.TaleSide = c.TaleSide is "a" or "b" ? c.TaleSide : ""; if (c.Tale >= 4 && c.TaleSide == "") c.Tale = 3; c.HeroDone = (c.HeroDone ?? []).Take(8).ToList(); c.Trial = Math.Clamp(c.Trial, 0, 4); c.TrialN = Math.Clamp(c.TrialN, 0, 1000); c.Secrets = (c.Secrets ?? []).Where(s => Data.Secrets.Any(x => x.Id == s)).Distinct().ToList(); c.Deeds = (c.Deeds ?? []).Take(200).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, 1_000_000)); c.Title = Data.Titles.Any(t => t.Id == c.Title) ? c.Title : "";
        c.Fac = Data.Fac(c.Fac)?.Id ?? ""; c.Rep = (c.Rep ?? []).Where(u => Data.Fac(u.Key) is not null).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, 20_000)); if (Data.Fac(c.Fac)?.Foes.Contains(c.FacMob ?? "") != true) c.FacMob = ""; c.FacN = Math.Clamp(c.FacN, 0, Data.FacNeed);
        c.Mounts = (c.Mounts ?? []).Where(m => Data.Mounts.Any(x => x.Id == m)).Distinct().ToList(); c.Mount ??= ""; c.Rides = (c.Rides ?? []).Where(r => r.Value is { Length: 2 } && Data.RideQuests.TryGetValue(r.Key, out var rq) && r.Value[0] >= 0 && r.Value[0] < rq.Steps.Length && !c.Mounts.Contains(r.Key)).ToDictionary(r => r.Key, r => new[] { r.Value[0], Math.Clamp(r.Value[1], 0, 1000) });
        // antes da v112 o cavalo era de graça e o Fenrir vinha das caçadas: quem já tinha não perde
        if (c.RideV < 1) { c.RideV = 1; if (c.Level >= Data.MountLv && !c.Mounts.Contains("warhorse")) c.Mounts.Add("warhorse"); if (c.Level >= 15 && (c.Hunts >= 8 || c.Abyss >= 10) && !c.Mounts.Contains("fenrir")) c.Mounts.Add("fenrir"); }
        c.Ach = (c.Ach ?? []).Where(a => Data.Achs.Any(x => x.Id == a)).Distinct().ToList(); c.Abyss = Math.Clamp(c.Abyss, 0, 999);
        c.Elo = Math.Clamp(c.Elo, 100, 5000); c.Reborn = Math.Clamp(c.Reborn, 0, 999); c.Tal = Data.CleanTalents(c); c.Spec ??= ""; if (Data.PetOf(c.Pet) is null || c.Level < Data.PetLv) c.Pet = ""; if (Data.SpecOf(c) is null || c.Level < Data.SpecLv) c.Spec = "";
        c.Jobs = (c.Jobs ?? []).Where(j => Data.Jobs.Any(x => x.Id == j.Key)).ToDictionary(j => j.Key, j => Math.Clamp(j.Value, 0, 100_000)); c.Elix = (c.Elix ?? []).Where(e => Data.Elixirs.Any(x => x.Id == e.Key) && e.Value > 0).ToDictionary(e => e.Key, e => Math.Min(e.Value, Data.ElixirMax));
        c.Kits = (c.Kits ?? []).Where(k => k is not null).Take(Data.KitMax).ToList(); foreach (var k in c.Kits) { k.Name = Zone.Clean(k.Name); k.Eq ??= []; k.Tal ??= []; k.Spec ??= ""; k.Stance ??= ""; k.Pet ??= ""; }
        c.Mats = (c.Mats ?? []).Where(u => Data.Mats.ContainsKey(u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, Data.MatMax));
        c.Prof = (c.Prof ?? []).Where(u => Data.Mats.ContainsKey(u.Key)).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, 100_000));
        if (!Data.MobById.ContainsKey(c.BountyMob ?? "")) c.BountyMob = "";
        // v168: maestria. Trilha de outra classe ou escolha sem o nível não carregam; quem já existia entra com um começo justo (uma vez só)
        c.Mst = (c.Mst ?? []).Where(u => u.Key == Data.MstArmor || Data.Arms.TryGetValue(u.Key ?? "", out var ar) && ar.Cls == c.Cls).ToDictionary(u => u.Key, u => Math.Clamp(u.Value, 0, Data.MstTotal(Data.MstMax)));
        if (c.MstV < 1) { c.MstV = 1; Data.MstMigrate(c); }
        c.MstPick = (c.MstPick ?? []).Where(u => u.Value is "a" or "b" && Data.MstPickOk(c, u.Key ?? "")).ToDictionary(u => u.Key, u => u.Value);
        // v170: sacola de risco e espólio. Área que saiu do jogo (ou sacola sem incursão): o que estava em risco vira do herói, nunca some num carregamento
        c.RiskMats = (c.RiskMats ?? []).Where(u => Data.Mats.ContainsKey(u.Key) && u.Value > 0).ToDictionary(u => u.Key, u => Math.Min(u.Value, Math.Max(0, Data.MatMax - c.Mats.GetValueOrDefault(u.Key)))); c.RiskGold = Math.Max(0, c.RiskGold); c.Risk ??= "";
        if (!Data.RiskById.ContainsKey(c.Risk)) { foreach (var (k, n) in c.RiskMats) c.Mats[k] = c.Mats.GetValueOrDefault(k) + n; c.Gold += c.RiskGold; c.RiskMats = []; c.RiskGold = 0; c.Risk = ""; }
        if (c.Spoil is { } sp) { sp.Mats = (sp.Mats ?? []).Where(u => Data.Mats.ContainsKey(u.Key) && u.Value > 0).ToDictionary(u => u.Key, u => Math.Min(u.Value, Data.MatMax)); sp.Gold = Math.Max(0, sp.Gold); if (!Data.RiskById.ContainsKey(sp.Area ?? "") || !double.IsFinite(sp.X) || !double.IsFinite(sp.Z) || sp.Mats.Count == 0 && sp.Gold == 0) c.Spoil = null; }
        c.ArenaFoes = (c.ArenaFoes ?? []).Where(u => u.Value > 0).Take(Data.PvpFoesMax).ToDictionary(u => u.Key, u => Math.Min(u.Value, 99)); // v171
        c.Quest = Math.Clamp(c.Quest, 0, Data.Quests.Length);
        if (!double.IsFinite(c.X) || !double.IsFinite(c.Z) || Math.Abs(c.X) > Data.Edge || Math.Abs(c.Z) > Data.Edge) { c.X = Data.SpawnX; c.Z = Data.SpawnZ; }
        return c;
    }

    /// <summary>Luta de poder nivelado (arena, desafio, Vale). v169: o desgaste não conta. v171: nível, peças, encantamentos, joias, conjuntos, dons de peça,
    /// talento de vida e renascimento também não: MaxHp, Atk e Armor devolvem Data.Leveled. Quem liga e desliga é Zone.DurSync; não vai para o banco.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public bool Pristine { get; set; }
    // forja: +8% por nível · v169: peça quebrada vale metade. É o ÚNICO lugar em que os atributos de item entram na conta do herói.
    private IEnumerable<(Item I, double K, int P)> Worn => Eq.Values.Select(b => (Data.Items[b.Id], (1 + b.Plus * .08) * (Pristine ? 1 : Data.DurK(b)), b.Plus));
    public bool Has(string perk) => !Pristine && Eq.Values.Any(b => Data.Items[b.Id].Perk == perk); // em partida nivelada nenhum dom de peça vale
    public ClassDef Def => Data.Classes[Cls];
    public double MaxHp => Pristine ? Data.Leveled(this).Hp : Math.Round(((100 + (Level - 1) * 16) * Def.HpMul + Math.Round(Worn.Sum(w => w.I.Hp * w.K))) * (1 + Enchants.Sum(Eq.Values, "vigor") + World.Gems.Sum(Eq.Values, "esmeralda") + SetB("hp") + Tal.GetValueOrDefault("carne") * .01) * Data.RebornK(this));
    public double Atk => Pristine ? Data.Leveled(this).Atk : (13 + (Level - 1) * 4 + Worn.Sum(w => w.I.Atk * w.K + (w.I.Atk > 0 ? w.P : 0))) * Def.DmgMul * (1 + Enchants.Sum(Eq.Values, "forca") + World.Gems.Sum(Eq.Values, "rubi") + SetB("atk")) * Data.RebornK(this);
    public double Armor => Pristine ? Data.Leveled(this).Armor : Def.Def + ((Level - 1) * 1.2 + Worn.Sum(w => w.I.Def * w.K)) * (1 + Enchants.Sum(Eq.Values, "muralha") + World.Gems.Sum(Eq.Values, "diamante") + SetB("def"));
    public int SetCount(SetDef s) => Eq.Values.Count(b => s.Items.Contains(b.Id));
    public double SetB(string key) { if (Pristine) return 0; double t = Data.Sigils(this, key) + Data.AlbumBonus(this, key); if (Eq.Count > 1) foreach (var s in Data.Sets) { var n = SetCount(s); if (n > 1) foreach (var q in s.Tiers) if (q.Key == key && n >= q.N) t += q.V; } return t; }
    public double TakenMul => 60 / (60 + Armor); // 60 de defesa = metade do dano; nunca chega a zero
}
