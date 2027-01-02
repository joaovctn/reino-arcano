using System.Text.Json;

namespace ReinoArcano.Api.World;

public class Seek { public required Player Lead; public required string Act; public double Since; }
/// <summary>Baú da conta: os quatro heróis usam o mesmo. Uma sessão por conta, então nunca há dois donos mexendo.</summary>
public class Vault
{
    public List<BagItem> Items { get; set; } = []; public long Gold { get; set; } public int Grown { get; set; }
    [System.Text.Json.Serialization.JsonIgnore] public bool Used; // mudou nesta sessão: vai para o banco junto com o herói
    public int Size => Data.VaultBase + Grown * Data.VaultStep;
    public string ToJson() => JsonSerializer.Serialize(this);
    public static Vault FromJson(string? j)
    {
        var v = string.IsNullOrWhiteSpace(j) ? new Vault() : JsonSerializer.Deserialize<Vault>(j) ?? new Vault(); // JSON quebrado estoura de propósito: abrir vazio apagaria o que estava guardado
        v.Gold = Math.Max(0, v.Gold); v.Grown = Math.Clamp(v.Grown, 0, Data.VaultCost.Length); v.Items = (v.Items ?? []).Where(i => i is not null && Data.Items.ContainsKey(i.Id ?? "")).ToList();
        foreach (var b in v.Items) { b.Plus = Math.Clamp(b.Plus, 0, Data.ForgeOdds.Length); b.Enc = Enchants.Clean(Data.Items[b.Id], b.Enc); } return v;
    }
}

// Procurar grupo, facções e baú.
public partial class Zone
{
    public int Kills, Deaths; // contadores para o painel de saúde

    // ---------- procurar grupo: quem procura já disse sim, então o encontro é na hora ----------
    private readonly List<Seek> seeks = []; private double seekT;
    private static List<Player> Team(Player p) => p.Party?.Members.ToList() ?? [p];
    private static bool Leads(Player p) => p.Party is null || p.Party.Members[0] == p;
    private static int Cap(string act) => act == "raide" ? Data.PartyMax : Data.DungeonMax; // masmorra leva 4; a raide, 8
    private static bool Fits(List<Player> a, List<Player> b, string act) { if (a.Count + b.Count > Cap(act) || a.Any(b.Contains)) return false; var lv = a.Concat(b).Select(m => m.C.Level).ToArray(); return lv.Max() - lv.Min() <= Data.FindGap; }
    private void FindAct(Player p, string what, string arg)
    {
        if (what == "list") { FindList(p); return; }
        if (what == "leave") { if (Leads(p)) { seeks.RemoveAll(s => s.Lead == p); foreach (var m in Team(p)) SendMe(m); } FindList(p); return; }
        if (p.Dead || p.Inst != 0) { p.Say("msg", "Termine o que está fazendo antes de procurar grupo."); return; } if (!Leads(p)) { p.Say("msg", "Só o líder procura gente para o grupo."); return; }
        var team = Team(p); if (team.Count >= Data.PartyMax) { p.Say("msg", "O grupo está cheio."); return; }
        if (team.Any(m => m.Dead || m.Inst != 0)) { p.Say("msg", "Todos do grupo precisam estar vivos e no mundo aberto."); return; }
        if (what == "enter")
        {
            var s = int.TryParse(arg, out var id) ? seeks.FirstOrDefault(x => x.Lead.Id == id && x.Lead != p && x.Lead.Inst == 0 && !Team(x.Lead).Any(m => m.Dead || m.Inst != 0)) : null; if (s is null) { p.Say("msg", "Este grupo já saiu do quadro."); FindList(p); return; }
            var d0 = Data.Finds.First(f => f.Id == s.Act); if (Low(team, d0) is { } lw) { p.Say("msg", $"{lw.Name} precisa do nível {d0.Lv}."); return; } if (!Fits(Team(s.Lead), team, s.Act)) { p.Say("msg", $"O grupo não comporta vocês, ou a diferença passa de {Data.FindGap} níveis."); return; } Merge(s, team); return;
        }
        if (what != "join" || Data.Finds.FirstOrDefault(f => f.Id == arg) is not { } d) return; if (Low(team, d) is { } low) { p.Say("msg", $"{low.Name} precisa do nível {d.Lv}."); return; }
        seeks.RemoveAll(s => s.Lead == p); var have = team.Select(m => m.C.Cls).ToHashSet();
        // entre os que servem, prefere quem traz classes que faltam (combos pedem classes diferentes); empatou, quem espera há mais tempo
        var best = seeks.Where(s => s.Act == d.Id && s.Lead.Inst == 0 && !Team(s.Lead).Any(m => m.Dead || m.Inst != 0) && Fits(Team(s.Lead), team, s.Act)).OrderByDescending(s => Team(s.Lead).Select(m => m.C.Cls).Where(c => !have.Contains(c)).Distinct().Count()).ThenBy(s => s.Since).FirstOrDefault();
        if (best is not null) { Merge(best, team); return; }
        seeks.Add(new Seek { Lead = p, Act = d.Id, Since = Now }); foreach (var m in team) SendMe(m); FindList(p);
        if (Now - p.CalledAt > 60) { p.CalledAt = Now; foreach (var o in Players.Values) if (o.Party is null && o != p && o.C.Level >= d.Lv && Math.Abs(o.C.Level - p.C.Level) <= Data.FindGap) o.Say("sys", $"{p.Name} procura grupo: {d.Name}."); }
    }
    private static Player? Low(List<Player> t, FindDef d) => t.FirstOrDefault(m => m.C.Level < d.Lv);
    private void Merge(Seek s, List<Player> team)
    {
        var host = s.Lead; host.Party ??= new Party { Members = [host] }; if (team[0].Party is { } old) old.Members.Clear();
        foreach (var m in team) { m.Party = host.Party; host.Party.Members.Add(m); m.InvitedBy = 0; } seeks.RemoveAll(x => x != s && host.Party.Members.Contains(x.Lead)); if (host.Party.Members.Count >= Cap(s.Act)) seeks.Remove(s);
        foreach (var q in queue.Where(q => q.Any(host.Party.Members.Contains)).ToArray()) Dequeue(q); // na fila da arena com outro time: sai
        var names = string.Join(", ", host.Party.Members.Select(m => m.Name)); foreach (var m in host.Party.Members) { m.Say("found", s.Act, names, host.Party.Members.Count); SendMe(m); }
    }
    private void TickSeeks(double dt) { if ((seekT -= dt) > 0) return; seekT = 1; TurnWeek(); seeks.RemoveAll(s => { var gone = !Players.ContainsKey(s.Lead.Id) || !Leads(s.Lead) || s.Lead.Inst != 0 || Team(s.Lead).Count >= Cap(s.Act) || Now - s.Since > 1800; if (gone) foreach (var m in Team(s.Lead)) SendMe(m); return gone; }); }
    private void FindList(Player p) => p.Say("finds", seeks.Take(40).Select(s => { var t = Team(s.Lead); return new object[] { s.Lead.Id, s.Act, s.Lead.Name, t.Select(m => m.C.Cls).ToArray(), (int)Math.Round(t.Average(m => m.C.Level)), t.Contains(p) ? 2 : Leads(p) && Fits(t, Team(p), s.Act) ? 1 : 0, (int)(Now - s.Since) }; }).ToArray());
    private string? SeekOf(Player p) => seeks.FirstOrDefault(s => Team(s.Lead).Contains(p))?.Act;

    // ---------- facções ----------
    private static int Week(int day) => (day + 3) / 7; // 1/1/1970 foi quinta: somar 3 faz a semana virar na segunda
    private void TurnWeek()
    {
        var w = Week(Day); if (Docs.FacWeek == w) return; if (Docs.FacWeek != 0) { Docs.FacWin = Docs.FacWeek == w - 1 && Docs.FacPts.Count > 0 && Docs.FacPts.Values.Max() > 0 ? Docs.FacPts.OrderByDescending(f => f.Value).ThenBy(f => f.Key, StringComparer.Ordinal).First().Key : ""; if (Data.Fac(Docs.FacWin) is { } f) foreach (var o in Players.Values) o.Say("sys", $"{f.Name} venceu a semana: +10% de experiência em combate para os seus."); }
        Docs.FacWeek = w; Docs.FacPts = [];
    }
    private static int FacRank(Player p) => p.C.Fac == "" ? 0 : Data.FacRank(p.C.Rep.GetValueOrDefault(p.C.Fac));
    private static double Boon(Player p, string fac, double per) => p.C.Fac == fac ? 1 + per * FacRank(p) : 1;
    private double WeekXp(Player p) => p.C.Fac != "" && Docs.FacWin == p.C.Fac ? 1.1 : 1;
    private void Respect(Player p, string fac, int n)
    {
        if (n <= 0) return; var was = p.C.Rep.GetValueOrDefault(fac); var now = Math.Min(20_000, was + n); p.C.Rep[fac] = now; p.Dirty = true; if (p.C.Fac == fac) { TurnWeek(); Docs.FacPts[fac] = Docs.FacPts.GetValueOrDefault(fac) + n; }
        if (Data.FacRank(now) > Data.FacRank(was)) { p.Say("facup", fac, Data.FacRank(now)); SendMe(p); Checkpoint?.Invoke(p); }
    }
    private void FacKill(Player p, Mob m, bool big)
    {
        if (p.C.Level - m.Lv > 6 && !big) return; // caçar bicho fraco demais não impressiona ninguém
        foreach (var f in Data.Factions) if (f.Foes.Contains(m.S.Id)) Respect(p, f.Id, (1 + m.Lv / 5) * (big ? 15 : m.Camp.Id == "presa" ? 8 : 1) * (p.C.Fac == f.Id ? 2 : 1));
        if (p.C.FacMob == m.S.Id && !m.Boss && p.C.FacN < Data.FacNeedOf(m.S.Id) && ++p.C.FacN == Data.FacNeedOf(m.S.Id)) p.Say("msg", "Tarefa da facção cumprida! Volte a um lugar seguro para receber.");
    }
    private void FacAct(Player p, string what, string arg)
    {
        if (what == "info") { TurnWeek(); p.Say("fac", Docs.FacPts, Docs.FacWin, 7 - (Day + 3) % 7); return; }
        if (p.Dead || p.Inst != 0 || p.Trade is not null) return; if (!p.Safe) { p.Say("msg", "As facções atendem na praça ou no Posto da Geada."); return; } var c = p.C;
        switch (what)
        {
            case "pledge":
                if (Data.Fac(arg) is not { } f || c.Fac == arg) return; if (c.Level < Data.FacLv) { p.Say("msg", $"As facções aceitam heróis do nível {Data.FacLv}."); return; }
                if (c.Fac != "") { if (c.Gold < Data.FacSwap) { p.Say("msg", $"Quebrar um juramento custa {Data.FacSwap} de ouro."); return; } c.Gold -= Data.FacSwap; } // o respeito que já tinha na outra continua lá
                c.Fac = arg; c.FacMob = ""; c.FacN = 0; p.Say("facup", arg, -1); p.Ver++; break;
            case "task":
                if (Data.Fac(c.Fac) is not { } mine) return; if (c.FacDay != Day) { c.FacDay = Day; c.FacDone = 0; }
                if (c.FacMob == "")
                {
                    if (c.FacDone >= Data.FacTasks) { p.Say("msg", "Sem tarefas novas hoje. Volte amanhã."); return; } var foes = mine.Foes.Select(id => Data.MobById[id]).ToArray(); var fit = foes.Where(m => m.Lv <= c.Level + 2 && c.Level - m.Lv <= 6).ToArray(); if (fit.Length == 0) fit = [foes.OrderBy(m => Math.Abs(m.Lv - c.Level)).First()];
                    c.FacMob = fit[rng.Next(fit.Length)].Id; c.FacN = 0; p.Say("msg", $"Tarefa aceita: {Data.FacNeedOf(c.FacMob)} × {Data.MobById[c.FacMob].Name}{(Data.RiskOnly.Contains(c.FacMob) ? " (terra de risco)" : "")}.");
                }
                else if (c.FacN >= Data.FacNeedOf(c.FacMob)) { var g = 80 + c.Level * 20; c.FacMob = ""; c.FacN = 0; c.FacDone++; c.Gold += g; AddMat(p, "essencia", 2); p.Say("gold", g, 0); Respect(p, c.Fac, Data.FacTaskRep); GiveXp(p, (int)(Data.XpNeed(c.Level) * .06)); }
                else return; break;
            case "buy":
                if (Data.Factions.FirstOrDefault(x => x.ItemA == arg || x.ItemB == arg) is not { } sh || c.Fac != sh.Id) return; var top = sh.ItemB == arg; var price = top ? Data.FacPriceB : Data.FacPriceA;
                if (FacRank(p) < (top ? 4 : 2)) { p.Say("msg", "Seu posto na facção ainda não basta."); return; } if (c.Gold < price) { p.Say("msg", "Ouro insuficiente."); return; }
                if (c.Bag.Count >= Data.BagSize) { p.Say("full"); return; } c.Gold -= price; GiveItem(p, arg); break;
            default: return;
        }
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- baú: item sai de um lado antes de entrar no outro, e os dois lados vão para o banco na mesma gravação ----------
    private void BankAct(Player p, string what, string arg)
    {
        if (what == "open") { BankShow(p); return; }
        if (p.Dead || p.Trade is not null || !NearBank(p)) { p.Say("msg", "O baú fica na praça e no Posto da Geada."); return; } var v = p.Vault; var c = p.C;
        switch (what)
        {
            case "put": if (c.Bag.FirstOrDefault(b => b.Uid == arg) is not { } i) return; if (v.Items.Count >= v.Size) { p.Say("msg", "O baú está cheio."); return; } c.Bag.Remove(i); v.Items.Add(i); break;
            case "take": if (v.Items.FirstOrDefault(b => b.Uid == arg) is not { } o) return; if (c.Bag.Count >= Data.BagSize) { p.Say("full"); return; } v.Items.Remove(o); c.Bag.Add(o); break;
            case "gold": if (!long.TryParse(arg, out var g) || g == 0) return; g = Math.Clamp(g, -v.Gold, c.Gold); if (g == 0) return; c.Gold -= g; v.Gold += g; break; // positivo guarda, negativo retira
            case "grow": if (v.Grown >= Data.VaultCost.Length) return; var cost = Data.VaultCost[v.Grown]; if (c.Gold < cost) { p.Say("msg", "Ouro insuficiente."); return; } c.Gold -= cost; v.Grown++; break;
            default: return;
        }
        v.Used = true; p.Dirty = true; SendMe(p); BankShow(p); Checkpoint?.Invoke(p);
    }
    private static bool NearBank(Player p) => p.HomeIn != 0 && p.HomeIn == p.Account || p.Inst == 0 && (NearShop(p) || Data.InHaven(p.X, p.Z));
    private static void BankShow(Player p) => p.Say("bank", p.Vault.Items.Select(b => new object[] { b.Uid, b.Id, b.Plus, b.Enc ?? [] }).ToArray(), p.Vault.Gold, p.Vault.Size, p.Vault.Grown < Data.VaultCost.Length ? Data.VaultCost[p.Vault.Grown] : 0);
}
