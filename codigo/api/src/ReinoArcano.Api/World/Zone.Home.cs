namespace ReinoArcano.Api.World;

// O que fica guardado da casa: dá para visitar mesmo com o dono fora do reino.
public class Homestead { public string Name { get; set; } = ""; public string Cls { get; set; } = ""; public int Lv { get; set; } public int Born { get; set; } public string Title { get; set; } = ""; public int Tier { get; set; } public int Theme { get; set; } public List<string> Trophies { get; set; } = []; public HashSet<int> Likes { get; set; } = []; public int Visits { get; set; } }
public class Bond { public int Master { get; set; } public string MasterName { get; set; } = ""; public string Name { get; set; } = ""; public int Paid { get; set; } public int Levels { get; set; } }
public partial class Zone
{
    // ---------- casa própria ----------
    private readonly Dictionary<int, int> homes = []; // conta do dono → cópia do lugar, enquanto houver alguém dentro
    private Homestead? HomeOf(int acc) => acc < 0 ? Docs.Clans.FirstOrDefault(c => c.Id == -acc && c.HallLv > 0)?.Hall : Docs.Homes.GetValueOrDefault(acc); // conta negativa: a sede de um clã
    private void Refresh(Player p) { if (HomeOf(p.Account) is not { } h) return; h.Name = p.Name; h.Cls = p.C.Cls; h.Lv = p.C.Level; h.Born = p.C.Reborn; h.Title = TitleOf(p.C); h.Trophies = [.. h.Trophies.Union(Data.TrophiesOf(p.C))]; }
    private void HomeAct(Player p, string what, int n)
    {
        var h = HomeOf(p.Account);
        switch (what)
        {
            case "buy":
                if (p.Dead || p.Trade is not null || !p.Safe && p.HomeIn != p.Account) return; if (p.C.Level < Data.HomeLv && h is null) { p.Say("msg", $"A casa abre no nível {Data.HomeLv}."); return; } var tier = h is null ? 0 : h.Tier + 1; if (tier >= Data.HomeTiers.Length) return;
                var cost = Data.HomeTiers[tier].Price; if (p.C.Gold < cost) { p.Say("msg", "Ouro insuficiente."); return; } p.C.Gold -= cost; if (h is null) Docs.Homes[p.Account] = h = new Homestead(); h.Tier = tier; Refresh(p); Settle(p); p.Say("home", "built", tier); Redraw(p.Account); break;
            case "theme": if (h is null || n < 0 || n >= Data.HomeThemes || h.Theme == n) return; h.Theme = n; Settle(p); Redraw(p.Account); break;
            case "enter":
                var acc = n == 0 ? p.Account : n; if (p.Dead || p.Trade is not null || p.Inst != 0 && p.HomeIn == 0 || p.HomeIn == acc) return; if (p.Inst == 0 && !p.Safe) { p.Say("msg", "A porta fica na praça de Valdória."); return; }
                if (HomeOf(acc) is not { } door) { p.Say("msg", acc == p.Account ? "Você ainda não tem casa." : "Esse herói ainda não tem casa."); return; } if (acc != p.Account && !(Docs.Friends.TryGetValue(p.Account, out var pals) && pals.ContainsKey(acc))) { p.Say("msg", "Só amigos entram na casa um do outro."); return; }
                if (acc == p.Account) Refresh(p); else door.Visits++; if (!homes.TryGetValue(acc, out var inst)) homes[acc] = inst = ++instSeq; var t = Data.HomeTiers[door.Tier];
                Mount(p, false); if (p.HomeIn != 0) GoOut(p); p.Inst = inst; p.HomeIn = acc; p.X = p.LX = ArenaX; p.Z = p.LZ = ArenaZ + t.D * .3; p.Yaw = 0; p.Budget = MoveCap; p.InvulnT = 3; p.Ver++; p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2), 0.0); p.Say("home", "in", acc == p.Account ? 1 : 0, door.Name); SendMe(p);
                if (acc != p.Account && ByAccount(acc) is { } host) host.Say("msg", $"{p.Name} entrou na sua casa."); break;
            case "leave": if (p.HomeIn != 0) { GoOut(p); Home(p); p.Say("home", "out"); } break;
            case "like":
                if (p.HomeIn == 0 || p.HomeIn == p.Account || HomeOf(p.HomeIn) is not { } seen || !seen.Likes.Add(p.Account)) return; if (ByAccount(p.HomeIn) is { } own) { own.C.Deeds["coracoes"] = seen.Likes.Count; own.Dirty = true; own.Say("home", "liked", p.Name); } Settle(p); Redraw(p.HomeIn); break;
        }
        SendMe(p);
    }
    private void Redraw(int acc) { foreach (var o in Players.Values) if (o.HomeIn == acc) SendMe(o); }
    private void GoOut(Player p) { var acc = p.HomeIn; p.HomeIn = 0; if (acc != 0 && Players.Values.All(o => o.HomeIn != acc)) homes.Remove(acc); }
    private bool InRoom(Player p, double x, double z) { var t = Data.HomeTiers[HomeOf(p.HomeIn)?.Tier ?? 0]; return Math.Abs(x - ArenaX) < t.W + 1 && Math.Abs(z - ArenaZ) < t.D + 1; }
    private object? HouseRow(Player p)
    {
        if (HomeOf(p.HomeIn != 0 ? p.HomeIn : p.Account) is not { } h) return null; if ((p.HomeIn == 0 || p.HomeIn == p.Account) && h.Likes.Count > p.C.Deeds.GetValueOrDefault("coracoes")) p.C.Deeds["coracoes"] = h.Likes.Count; // corações que chegaram com o dono fora
        return new { hall = p.HomeIn < 0 ? Docs.Clans.First(c => c.Id == -p.HomeIn).HallLv : 0, color = p.HomeIn < 0 ? Docs.Clans.First(c => c.Id == -p.HomeIn).Color : "", inside = p.HomeIn != 0 ? 1 : 0, mine = p.HomeIn == 0 || p.HomeIn == p.Account ? 1 : 0, name = h.Name, cls = h.Cls, lv = h.Lv, born = h.Born, title = h.Title, tier = h.Tier, theme = h.Theme, trophies = h.Trophies, likes = h.Likes.Count, visits = h.Visits, liked = h.Likes.Contains(p.Account) ? 1 : 0 };
    }

    // ---------- mestre e aprendiz ----------
    private Bond? BondOf(Player pupil) => Docs.Bonds.GetValueOrDefault(pupil.Account);
    private Player? MasterNear(Player p) => BondOf(p) is { } b && ByAccount(b.Master) is { } m && !m.Dead && m.Inst == p.Inst && m.Party is not null && m.Party == p.Party && Dist(m.X, m.Z, p.X, p.Z) < Data.BondR ? m : null;
    private static string? BondNo(Player m, Player p, WorldDocs d) => m.C.Level < Data.MasterLv ? $"O mestre precisa do nível {Data.MasterLv}." : p.C.Level > Data.PupilLv || p.C.Reborn > 0 ? $"O aprendiz pode ter no máximo o nível {Data.PupilLv}." : d.Bonds.ContainsKey(p.Account) ? $"{p.Name} já tem mestre." : d.Bonds.Values.Count(b => b.Master == m.Account) >= Data.PupilMax ? $"Um mestre leva até {Data.PupilMax} aprendizes." : null;
    private void BondAct(Player p, string what, int id)
    {
        switch (what)
        {
            case "ask": if (!Players.TryGetValue(id, out var o) || o == p || o.Brain is not null || Muted(o.Account, p.Account)) return; if (BondNo(p, o, Docs) is { } no) { p.Say("msg", no); return; } o.BondFrom = p.Id; o.Say("invite", "mestre", p.Id, p.Name); p.Say("msg", $"Convite enviado para {o.Name}."); return;
            case "accept":
                if (p.BondFrom != id || !Players.TryGetValue(id, out var m)) return; p.BondFrom = 0; if (BondNo(m, p, Docs) is { } bad) { p.Say("msg", bad); return; }
                Docs.Bonds[p.Account] = new Bond { Master = m.Account, MasterName = m.Name, Name = p.Name, Paid = Data.BondSteps.LastOrDefault(s => p.C.Level >= s) }; Settle(p, m); p.Say("bond", "made", m.Id, m.Name); m.Say("bond", "made", p.Id, p.Name); foreach (var q in Players.Values) q.Say("sys", $"{p.Name} agora é aprendiz de {m.Name}."); break;
            case "leave": if (Docs.Bonds.Remove(p.Account, out var had)) { if (ByAccount(had.Master) is { } old) { old.Say("msg", $"{p.Name} deixou de ser seu aprendiz."); BondList(old); } Settle(p); } break;
            case "drop": if (Docs.Bonds.TryGetValue(id, out var b) && b.Master == p.Account) { Docs.Bonds.Remove(id); if (ByAccount(id) is { } free) { free.Say("msg", $"{p.Name} não é mais seu mestre."); BondList(free); } Settle(p); } break;
        }
        BondList(p);
    }
    private void BondList(Player p)
    {
        var mine = BondOf(p); p.Say("bonds", mine is null ? null! : new { name = mine.MasterName, on = ByAccount(mine.Master)?.Id ?? 0, levels = mine.Levels, paid = mine.Paid, near = MasterNear(p) is null ? 0 : 1 }, Docs.Bonds.Where(b => b.Value.Master == p.Account).Select(b => { var o = ByAccount(b.Key); return new object[] { b.Key, o?.Name ?? b.Value.Name, o?.Id ?? 0, o?.C.Cls ?? "", o?.C.Level ?? 0, b.Value.Levels, b.Value.Paid }; }).ToArray(), p.C.Deeds.GetValueOrDefault("formou"),
            Players.Values.Where(o => o != p && o.Brain is null && BondNo(p, o, Docs) is null).Take(20).Select(o => new object[] { o.Id, o.Name, o.C.Cls, o.C.Level }).ToArray());
    }
    private void Taught(Player p, int from) // o aprendiz subiu de nível: o mestre que estava junto recebe na hora
    {
        if (BondOf(p) is not { } b) return; var near = MasterNear(p); if (near is not null) for (int l = from + 1; l <= p.C.Level; l++) { b.Levels++; var g = 60 * l; near.C.Gold += g; near.Say("gold", g, 0); GiveXp(near, (int)(Data.XpNeed(near.C.Level) * Data.MasterXp)); near.Say("bond", "level", p.Id, l); near.Dirty = true; SendMe(near); }
        foreach (var s in Data.BondSteps) if (p.C.Level >= s && b.Paid < s)
        {
            b.Paid = s; var gold = s * 250; p.C.Gold += gold; p.Say("gold", gold, 0); AddMat(p.C, "essencia", 5); if (ByAccount(b.Master) is { } m) { m.C.Gold += gold * 2; m.Say("gold", gold * 2, 0); AddMat(m.C, "essencia", 8); m.Dirty = true; SendMe(m); if (s < Data.GradLv) m.Say("bond", "step", p.Id, s); } else Box(b.Master).Gold += gold * 2; if (s < Data.GradLv) p.Say("bond", "step", p.Id, s);
        }
        if (p.C.Level < Data.GradLv) return; Docs.Bonds.Remove(p.Account); GiveItem(p, "lamina_vazia"); if (ByAccount(b.Master) is { } t) { Deed(t, "formou"); t.Say("bond", "grad", p.Id, p.Name, 1); SendMe(t); } else Docs.Formed[b.Master] = Docs.Formed.GetValueOrDefault(b.Master) + 1; p.Say("bond", "grad", p.Id, b.MasterName, 0); foreach (var q in Players.Values) q.Say("sys", $"{p.Name} se formou com {b.MasterName}!"); Settle(p);
    }
    private void Formed(Player p) { if (!Docs.Formed.Remove(p.Account, out var n)) return; for (int i = 0; i < n; i++) Deed(p, "formou"); p.Say("msg", "Um aprendiz seu se formou enquanto você estava fora. O prêmio está com você."); Settle(p); }
}
