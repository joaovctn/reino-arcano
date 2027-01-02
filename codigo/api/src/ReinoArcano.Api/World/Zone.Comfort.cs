namespace ReinoArcano.Api.World;

/// <summary>Conjunto salvo: equipamento (lugar → peça), talentos, caminho e a arma do guerreiro.</summary>
public class Kit { public string Name { get; set; } = ""; public Dictionary<string, string> Eq { get; set; } = []; public Dictionary<string, int> Tal { get; set; } = []; public string Spec { get; set; } = ""; public string Stance { get; set; } = ""; public string Pet { get; set; } = ""; }

public static partial class Data
{
    public const int KitMax = 4;
    public static readonly double[] HoldAt = [.45, 1.1, 2.4], HoldMul = [1, 1.4, 1.9, 2.6], HoldCost = [1, 1.2, 1.4, 1.75]; // segurar o botão (os mesmos números de magic/charge.js e hold_cast.js); o último nível é só de HoldPeak
    // vale segurar: o golpe que fica mais forte carregado (a mesma lista de magic/charge.js). Fuga, escudo, grito e invocação saem no toque.
    private static readonly HashSet<string> HoldSet = ["meteor", "wave", "quake", "tornado", "roots", "heavy_cleave", "heroic_charge", "whirlwind", "seismic_slam", "war_flame_blade", "rapid_shot", "piercing_arrow", "arrow_rain", "arc_poison_arrow", "shadow_lance", "soul_drain", "abyss_pit", "shadow_nova", "dk_abyss_chains"];
    public static readonly HashSet<string> HoldPeak = ["meteor", "seismic_slam", "piercing_arrow", "shadow_nova"]; // uma por classe: o quarto nível (Asteroide, Ruptura do Mundo, Flecha do Sol, Eclipse)
    public static bool CanHold(Skill s) => HoldSet.Contains(s.Id);
    public static readonly string[] Holds = Skills.Values.Where(CanHold).Select(s => s.Id).ToArray();
}

// Conforto: voltar de uma queda de internet, magia segurada, conjuntos salvos e ver o herói do outro.
public partial class Zone
{
    // ---------- queda de internet: o herói fica no lugar, protegido, esperando você voltar ----------
    public const double AwayMax = 45, AwayDuel = 12;
    public void Vanish(Player p)
    {
        if (!Players.ContainsKey(p.Id)) return; RiskVanish(p); p.AwayAt = Now; p.Ev.Clear(); p.HoldSk = ""; CancelTrade(p); if (p.Mounted) Mount(p, false);
        foreach (var o in p.Party?.Members ?? []) if (o != p) o.Say("sys", $"📶 {p.Name} perdeu a conexão. O lugar fica guardado.");
    }
    public void Back(Player p)
    {
        if (!Players.ContainsKey(p.Id)) { Join(p); return; }
        var bare = RiskBare(p); p.AwayAt = -1; p.RiskFled = false; if (MatchOf(p) is null && !bare) p.InvulnT = 3; /* v172: quem caiu em luta na terra de risco volta sem os 3 s de proteção */ p.Budget = MoveCap; p.Ev.Clear(); p.FxSent = null; p.MeterSeen = 0; p.KnownP.Clear(); p.KnownM.Clear(); p.Ver++; SendMe(p); TellCity(p); if (p.Dead) p.Say("dead", "");
        foreach (var o in p.Party?.Members ?? []) if (o != p) o.Say("sys", $"📶 {p.Name} voltou.");
    }
    public bool AwayOver(Player p) => p.AwayAt >= 0 && Now - p.AwayAt > (MatchOf(p) is null ? AwayMax : AwayDuel);
    private static void HoldStill(Player p) { if (p.AwayAt < 0) return; p.Moving = 0; if (p.Ev.Count > 0) p.Ev.Clear(); }

    // ---------- magia segurada: quem conta o tempo é o servidor ----------
    private void HoldAct(Player p, string id) { p.HoldSk = !p.Dead && MatchOf(p) is null && Data.Skills.TryGetValue(id, out var s) && s.Cls == p.C.Cls && Data.CanHold(s) ? id : ""; p.HoldAt = Now; }
    private int HoldLevel(Player p, string id)
    {
        var t = Now - p.HoldAt + .1; var lv = p.HoldSk != id || t > 12 ? 0 : Data.HoldPeak.Contains(id) && t >= Data.HoldAt[2] ? 3 : t >= Data.HoldAt[1] ? 2 : t >= Data.HoldAt[0] ? 1 : 0; p.HoldSk = ""; return lv; // 0,1 s de folga: a rede atrasa mais um aviso do que o outro
    }

    // ---------- conjuntos salvos ----------
    /// <summary>Em luta: bateu ou apanhou nos últimos 6 s. A MESMA regra para trocar de conjunto e para vestir/tirar uma peça (v172).</summary>
    private bool Fighting(Player p) => p.HurtT < 6 || Now - p.FoughtT < 6;
    private void KitAct(Player p, string what, int n, string name)
    {
        var c = p.C; if (n < 0 || n >= Data.KitMax || n > c.Kits.Count) return;
        if (what == "save")
        {
            var k = new Kit { Name = Clean(name) is { Length: > 0 } t ? t[..Math.Min(16, t.Length)] : n < c.Kits.Count ? c.Kits[n].Name : $"Conjunto {n + 1}", Eq = c.Eq.ToDictionary(e => e.Key, e => e.Value.Uid), Tal = new(c.Tal), Spec = c.Spec, Stance = c.Stance, Pet = c.Pet };
            if (n < c.Kits.Count) c.Kits[n] = k; else c.Kits.Add(k);
        }
        else if (what == "drop") { if (n < c.Kits.Count) c.Kits.RemoveAt(n); }
        else if (what == "use")
        {
            if (n >= c.Kits.Count || p.Dead || p.Trade is not null) return; if (MatchOf(p) is not null || Fighting(p)) { p.Say("msg", "Não dá para trocar de conjunto no meio da luta."); return; }
            var k = c.Kits[n]; var lost = 0;
            foreach (var (slot, uid) in k.Eq)
            {
                if (c.Eq.GetValueOrDefault(slot)?.Uid == uid) continue; var b = c.Bag.FirstOrDefault(i => i.Uid == uid);
                if (b is null || Data.Items[b.Id].Slot.ToString() != slot || c.Level < Data.Items[b.Id].Lv) { lost++; continue; }
                c.Bag.Remove(b); if (c.Eq.Remove(slot, out var old)) c.Bag.Add(old); c.Eq[slot] = b;
            }
            // os pontos foram pagos quando o conjunto foi salvo; se já não cabem (renasceu), fica com os de agora
            var was = c.Tal; c.Tal = new(k.Tal); if (Data.CleanTalents(c) is var ok && ok.Values.Sum() == k.Tal.Values.Sum() && ok.Count > 0) c.Tal = ok; else c.Tal = was;
            if (k.Spec != "" && c.Level >= Data.SpecLv && Data.Specs.Any(x => x.Id == k.Spec && x.Cls == c.Cls)) c.Spec = k.Spec;
            if (Data.CanArm(c, k.Stance)) c.Stance = k.Stance; if (c.Level >= Data.PetLv && (k.Pet == "" || Data.PetOf(k.Pet) is not null)) c.Pet = k.Pet;
            Remember(c); p.Hp = Math.Min(p.Hp, c.MaxHp); p.Ver++; p.Say("kit", k.Name, lost);
        }
        else return;
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- ver o herói do outro ----------
    private void Inspect(Player p, int id)
    {
        if (!Players.TryGetValue(id, out var o) || o == p || o.Brain is not null || Now < p.LookAt) return; p.LookAt = Now + .4; var c = o.C; var clan = ClanOf(o.Account);
        p.Say("insp", new
        {
            id = o.Id, name = o.Name, cls = c.Cls, lv = c.Level, born = c.Reborn, title = TitleOf(c), spec = c.Spec, clan = clan is null ? "" : $"[{clan.Tag}] {clan.Name}", stance = Data.ArmId(c), pet = c.Pet,
            atk = Math.Round(c.Atk), def = Math.Round(c.Armor), hp = c.MaxHp, eq = c.Eq.ToDictionary(e => e.Key, e => new object[] { "", e.Value.Id, e.Value.Plus, e.Value.Enc ?? [], e.Value.Gem ?? "", e.Value.By ?? "" }),
            ach = c.Ach.Count, achs = Data.Achs.Length, bosses = c.Bosses, kills = c.Kills, abyss = c.Abyss, elo = c.Elo, won = c.ArenaW, lost = c.ArenaL, hunts = c.Hunts, last = c.Ach.TakeLast(3).ToArray(), prof = c.Prof
        });
    }
}
