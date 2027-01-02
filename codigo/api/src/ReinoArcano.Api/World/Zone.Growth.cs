namespace ReinoArcano.Api.World;

// Crescimento: técnicas que evoluem, efeitos no monstro, combos entre classes, forja, esquiva, montaria e contratos.
public partial class Zone
{
    public int Day { get; set; } // dia corrido (UTC), informado pelo serviço: a simulação não olha o relógio

    // v171: em partida nivelada (Character.Pristine) ninguém fica sem caminho nem sem forma mestre por ter usado pouco a técnica: quem ainda não
    // escolheu luta com o caminho PvpPath, e todo caminho já vale na forma mestre. Medido: sem isto o Guerreiro iniciante vencia 7% das lutas.
    public const string PvpPath = "a";
    public static string? PathKey(Character c, string skill) => c.Path.TryGetValue(skill, out var k) ? k : c.Pristine && Data.Paths.ContainsKey(skill) ? PvpPath : null;
    public static PathDef? PathOf(Player p, string skill) => PathKey(p.C, skill) is { } k && Data.Paths.TryGetValue(skill, out var ps) ? ps.FirstOrDefault(x => x.Key == k) : null;
    // forma mestre: nível 4 da técnica e um caminho escolhido
    public static MasterDef? MasterOf(Player p, string skill) => PathKey(p.C, skill) is not null && (p.C.Pristine || Data.Rank(p.C.Uses.GetValueOrDefault(skill)) >= Data.MasterRank) ? Data.Masters.GetValueOrDefault(skill) : null;
    public static Skill Mastered(Skill s, MasterDef? m) => m is null ? s : s with { Mult = s.Mult * m.Mult, Ticks = s.Ticks + m.Ticks, Targets = s.Targets + m.Targets, Window = s.Window + m.Window };
    // a técnica com o caminho aplicado. É uma cópia: a tabela original nunca muda
    public static Skill Evolved(Skill s, PathDef? d) => d is null ? s : s with
    {
        Mult = s.Mult * d.Mult, Cd = s.Cd * d.Cd, Cost = s.Cost * d.Cost, Targets = s.Targets + d.Targets, Stun = s.Stun + d.Stun, Leech = s.Leech + d.Leech, Heal = s.Heal + d.Heal, BuffT = s.BuffT + (s.Buff is null ? 0 : d.BuffT)
    };
    private static string? Leaves(Player p, Skill s, PathDef? d) => d?.Fx ?? Data.Leaves.GetValueOrDefault(s.Id);
    private void Practice(Player p, string id)
    {
        var was = p.C.Uses.GetValueOrDefault(id); var n = Data.Supreme.Contains(id) ? 6 : 1; p.C.Uses[id] = was + n; p.Dirty = true; Trial(p, "skill:" + id); var r = Data.Rank(was + n); // a suprema recarrega em 32 s: cada uso vale por seis
        if (r > Data.Rank(was)) { p.Say("rank", id, r); SendMe(p); }
    }

    // ---------- efeitos: cada um guarda quem deixou, porque o combo exige OUTRA classe ----------
    private void Mark(Player p, Mob m, string fx, double k = 1)
    {
        var dot = fx switch { "burn" => .30, "poison" => .24, "bleed" => .22, _ => 0 } * k;
        m.Fx[fx] = (Now + (fx switch { "burn" or "poison" or "expose" => 5, "curse" or "weak" => 6, _ => 4 }), p.Id, p.C.Cls, p.C.Atk * dot, Now + 1); if (fx == "chill") { m.SlowT = Math.Max(m.SlowT, 3); if (m.Body is not null) Hobble(m, 3); }
    }
    private void Afflict(Mob m)
    {
        if (m.Fx.Count == 0) return;
        foreach (var (k, f) in m.Fx.ToArray())
        {
            if (f.Dps > 0 && Now >= f.Next && Players.TryGetValue(f.By, out var p)) { m.Fx[k] = f with { Next = f.Next + 1 }; Strike(p, m, f.Dps, k switch { "burn" => 2, "bleed" => 4, _ => 3 }, k); if (!m.Alive) return; }
            if (Now >= f.Until) m.Fx.Remove(k);
        }
    }
    private static int FxBits(Mob m) => m.Fx.Count == 0 ? 0 : (m.Fx.ContainsKey("chill") ? 1 : 0) | (m.Fx.ContainsKey("poison") ? 2 : 0) | (m.Fx.ContainsKey("burn") ? 4 : 0) | (m.Fx.ContainsKey("curse") ? 8 : 0) | (m.Fx.ContainsKey("root") ? 16 : 0) | (m.Fx.ContainsKey("weak") ? 32 : 0) | (m.Fx.ContainsKey("expose") ? 64 : 0) | (m.Fx.ContainsKey("bleed") ? 128 : 0);
    // maldição: leva +15% e causa −15% · exposição: leva +20% · fraqueza: causa −30%. Na arena, só a parte de levar, pela metade
    private static double Taken(Mob m) { var shell = m.ShellOff ? ShellOpen : 1; if (m.Fx.Count == 0) return shell; var k = m.Body is null ? 1 : .5; return shell * (m.Fx.ContainsKey("curse") ? 1 + .15 * k : 1) * (m.Fx.ContainsKey("expose") ? 1 + .20 * k : 1); }
    private static double Dealt(Mob m) => (m.HornOff ? HornWeak : 1) * (m.Fx.Count == 0 ? 1 : (m.Fx.ContainsKey("curse") ? .85 : 1) * (m.Fx.ContainsKey("weak") ? .7 : 1));

    // ---------- pedidos ----------
    private void Act(Player p, string what, string[] a)
    {
        string A(int i) => i < a.Length ? a[i] ?? "" : ""; int N(int i) => int.TryParse(A(i), out var n) ? n : 0; double D(int i) => double.TryParse(A(i), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var d) ? d : double.NaN;
        foreach (var arg in a) if (arg is { Length: > 1 } && arg[0] == '-' && int.TryParse(arg, out var eid) && Players.TryGetValue(eid, out var echo) && echo.Echo is not null) return; // o eco de um amigo é só imagem e golpe: nenhuma ação tem ele como alvo
        if (what is "friend" or "party" or "trade" or "arena" or "clan" && A(0) is "ask" or "invite" && Players.TryGetValue(N(1), out var hired) && hired.Brain is not null) { p.Say("msg", $"{hired.Name} é um mercenário: só luta, não conversa."); return; }
        switch (what)
        {
            case "lift": LiftAct(p, N(0), A(1) == "1"); break;
            case "elo": BondAct(p); break;
            case "dodge": if (!p.Dead && p.StunT <= 0 && p.Stam >= 25) { p.Stam -= 25; /* o mesmo custo de DODGE_CFG: com 30 aqui, quem tinha 25 a 29 rolava sem proteção */ p.InvulnT = Math.Max(p.InvulnT, .45); p.DodgeAt = Now; if (Spec(p, "sombra")) p.Buffs["sombra"] = Now + 3; } break;
            case "hall": HallAct(p, A(0), A(1), N(2)); break; case "elixir": Drink(p, A(0)); break; case "ride": RideAct(p, A(0), A(1)); break; case "smash": Smash(p, N(0)); break; case "hold": HoldAct(p, A(0)); break; case "kit": KitAct(p, A(0), N(1), A(2)); break; case "inspect": Inspect(p, N(0)); break; case "talent": TalentAct(p, A(0), A(1)); break; case "mst": MstAct(p, A(0), A(1), N(2), A(3)); break; case "pet": PetAct(p, A(0), A(1)); break; case "puzzle": PuzzleAct(p, A(0), A(1), A(2)); break; case "soar": SoarAct(p, A(0)); break; case "reborn": Rebirth(p); break; case "vale": ValeAct(p, A(0)); break; case "home": HomeAct(p, A(0), N(1)); break; case "bond": BondAct(p, A(0), N(1)); break;
            case "mount": Mount(p, A(0) == "1"); break;
            case "path": Choose(p, A(0), A(1)); break;
            case "forge": Forge(p, A(0), A(1) == "1"); break;
            case "bounty": Bounty(p); break;
            case "parry": Parry(p); break;
            case "enchant": Enchant(p, A(0), N(1)); break;
            case "gem": GemAct(p, A(0), A(1), A(2)); break; case "look": LookAct(p, A(0), A(1)); break;
            case "recycle": Recycle(p, A(0)); break; case "region": RegionPrize(p, A(0)); break; case "ready": ReadyAct(p, A(0)); break; case "lock": LockAct(p, A(0)); break; case "buyback": BuyBack(p, A(0)); break;
            case "travel": Travel(p, A(0)); break;
            case "trial": TrialAct(p); break; case "tale": TaleAct(p, A(0)); break;
            case "title": Title(p, A(0)); break;
            case "mod": ModerateAct(p, A(0), N(1), A(2)); break;
            case "gest": Gesture(p, N(0)); break;
            case "find": FindAct(p, A(0), A(1)); break;
            case "week": WeekAct(p); break;
            case "abyss": AbyssAct(p, A(0), A(1)); break;
            case "stable": StableAct(p, A(0), A(1)); break;
            case "charge": Charge(p); break;
            case "fac": FacAct(p, A(0), A(1)); break;
            case "bank": BankAct(p, A(0), A(1)); break;
            case "ping": Ping(p, N(0), D(1), D(2), N(3)); break;
            case "arena": ArenaAct(p, A(0), N(1)); break;
            case "choose": Choose2(p, A(0), A(1)); break;
            case "friend": FriendAct(p, A(0), N(1)); break;
            case "camp": CampAct(p, A(0)); break; case "risk": RiskAct(p, A(0), N(1)); break;
            case "note": NoteAct(p, A(0), A(1)); break; case "gift": Gift(p, N(0), A(1)); break;
            case "gather": Gather(p, N(0)); break;
            case "craft": Craft(p, A(0)); break; case "repair": Repair(p); break;
            case "party": PartyAct(p, A(0), N(1)); break;
            case "trade": TradeAct(p, A(0), a.Skip(1).ToArray()); break;
            case "market": MarketAct(p, A(0), A(1), N(2), N(3), N(4)); break;
            case "clan": ClanAct(p, A(0), A(1), A(2), A(3)); break;
            case "crypt": CryptAct(p, A(0), A(1)); break;
            case "who": p.Say("who", Players.Values.Where(o => o != p && o.Brain is null).Take(60).Select(o => new object[] { o.Id, o.Name, o.C.Cls, o.C.Level, o.Party is null ? 0 : 1, ClanOf(o.Account)?.Tag ?? "", WorthK(p, o) }).ToArray()); break; // v172: o último campo é quanto um duelo contra ele vale hoje (Zone.WorthK)
            case "rank": p.Say("ranks", Docs.Ranks.OrderByDescending(r => r.Born).ThenByDescending(r => r.Lv).ThenByDescending(r => r.Bosses).Take(20).Select(r => new { r.Name, r.Cls, r.Lv, r.Bosses, r.Born }).ToArray(), Docs.Clans.OrderByDescending(c => c.Score).Take(12).Select(c => new { c.Tag, c.Name, c.Color, c.Score, n = c.Members.Count }).ToArray(), Docs.Ranks.Where(r => r.Season == Season && r.W + r.L > 0).OrderByDescending(r => r.Elo).Take(20).Select(r => new { r.Name, r.Cls, r.Elo, r.W, r.L }).ToArray(), Docs.Podium.Select(r => new object[] { r.Place, r.Name, r.Cls, r.Elo }).ToArray()); break;
        }
    }
    private void Mount(Player p, bool on)
    {
        if (on == p.Mounted) return;
        if (on) { if (p.Dead || p.Inst != 0) return; if (p.C.Level < Data.MountLv) { p.Say("msg", $"A montaria chega no nível {Data.MountLv}."); return; } if (Data.MountOf(p.C) is null) { p.Say("msg", "Você ainda não tem montaria. Compre a primeira no estábulo da praça."); return; } if (p.HurtT < 4) { p.Say("msg", "Não dá para montar no meio da luta."); return; } }
        p.Mounted = on; p.Ver++; SendMe(p);
    }
    private void Choose(Player p, string skill, string key)
    {
        if (!Data.Paths.TryGetValue(skill, out var ps) || Data.Skills[skill].Cls != p.C.Cls || ps.All(x => x.Key != key)) return; if (MatchOf(p) is not null) { p.Say("msg", "Não dá para trocar de caminho no meio da partida."); return; }
        if (Data.Rank(p.C.Uses.GetValueOrDefault(skill)) < 2) { p.Say("msg", $"Acerte {Data.RankAt[0]} vezes com esta técnica para abrir os caminhos."); return; }
        if (p.C.Path.GetValueOrDefault(skill) == key) return;
        if (p.C.Path.ContainsKey(skill)) { if (p.C.Gold < Data.PathSwapPrice) { p.Say("msg", $"Trocar de caminho custa {Data.PathSwapPrice} de ouro."); return; } p.C.Gold -= Data.PathSwapPrice; }
        p.C.Path[skill] = key; p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    private void Forge(Player p, string uid, bool stone)
    {
        if (p.Dead) return; if (!NearShop(p)) { p.Say("msg", "A forja fica na praça de Valdória."); return; }
        var b = p.C.Bag.Concat(p.C.Eq.Values).FirstOrDefault(i => i.Uid == uid); if (b is null || b.Plus >= Data.ForgeOdds.Length || p.Trade is not null) return;
        var cost = ForgePrice(Data.Items[b.Id], b.Plus, p); if (p.C.Gold < cost) { p.Say("msg", "Ouro insuficiente."); return; }
        if (stone && p.C.Mats.GetValueOrDefault("pedra") < 1) { p.Say("msg", "Você não tem pedra de forja."); return; } if (stone) p.C.Mats["pedra"]--;
        p.C.Gold -= cost; var ok = rng.NextDouble() < Data.ForgeOdds[b.Plus] + (stone ? .2 : 0); if (ok) { b.Plus++; p.Ver++; } // falhou: perde o ouro, nunca o item nem o nível
        p.Say("forge", ok ? 1 : 0, b.Id, b.Plus); if (ok && b.Plus >= 7) foreach (var o in Players.Values) o.Say("sys", $"{p.Name} forjou {Data.Items[b.Id].Name} +{b.Plus}!");
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    // contratos: caça sem fim para quem já fez a história (ou quer variar)
    private void Bounty(Player p)
    {
        if (p.Dead || p.Inst != 0) return; if (FarFromVarek(p)) return;
        var c = p.C; if (c.BountyDay != Day) { c.BountyDay = Day; c.BountyDone = 0; }
        if (c.BountyMob != "")
        {
            if (c.BountyN < c.BountyCount) return; var lv = Data.MobById[c.BountyMob].Lv; var gold = 60 + lv * 22; var xp = Data.MobById[c.BountyMob].Xp * 8;
            c.BountyMob = ""; c.BountyDone++; c.Gold += gold; p.Say("gold", gold, 0); p.Say("msg", "Contrato pago. Bom trabalho."); GiveXp(p, xp);
        }
        else
        {
            if (c.BountyDone >= Data.BountiesPerDay) { p.Say("msg", "Sem contratos novos hoje. Volte amanhã."); return; }
            var fit = Data.Near(c.Level, 6, 2);
            c.BountyMob = fit[rng.Next(fit.Length)].Id; c.BountyN = 0; c.BountyCount = Data.RiskNeed(c.BountyMob, 12); p.Say("msg", $"Contrato aceito: {c.BountyCount} × {Data.MobById[c.BountyMob].Name}{(Data.RiskOnly.Contains(c.BountyMob) ? " (terra de risco)" : "")}.");
        }
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
}
