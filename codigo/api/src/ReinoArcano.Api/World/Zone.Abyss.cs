namespace ReinoArcano.Api.World;

public class AbyssRow { public int Acc { get; set; } public string Name { get; set; } = ""; public string Cls { get; set; } = ""; public int Floor { get; set; } public int Secs { get; set; } public int Team { get; set; } }

// O Abismo: a cripta sem fundo. Cada andar soma tempo, cair custa tempo, e o placar recomeça toda segunda-feira.
public partial class Zone
{
    public const double AbyssStart = 150, AbyssFloor = 45, AbyssFall = 20;
    private static int WeekOf(int day) => (day + 3) / 7; // a semana vira na segunda-feira (UTC), como a das facções
    private double AbyssK(Player p) => p.Inst != 0 && runs.TryGetValue(p.Inst, out var r) && r.Kind == "abismo" ? .35 : 1; // o prêmio está nos andares, não em cada monstro
    private int Blessed(Player p, string id) => p.Inst != 0 && runs.TryGetValue(p.Inst, out var r) && r.Kind == "abismo" ? p.Bless.GetValueOrDefault(id) : 0;
    private double BlessV(Player p, string id) => Blessed(p, id) * Data.Blessings.First(b => b.Id == id).V;

    private void AbyssOpen(Run r, Player[] team) { r.Left = AbyssStart; r.Floor = 0; r.Boss = ""; foreach (var p in team) { p.Bless.Clear(); p.Offer = []; } AbyssNext(r); }
    private void AbyssNext(Run r)
    {
        r.Floor++; r.Total = 0; var f = r.Floor; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ + 50); double hpK = r.HpK * Math.Pow(1.11, f - 1), dmK = Math.Pow(1.06, f - 1) * .9; var pack = Data.AbyssPacks[(f - 1) / 2 % Data.AbyssPacks.Length]; var n = 3 + Math.Min(5, f / 3);
        for (int i = 0; i < n; i++)
        {
            var s = pack[i % pack.Length]; var a = i * Math.Tau / n; var job = f >= 4 && i == n - 1 ? new[] { "curandeiro", "atirador", "escudeiro" }[f % 3] : null;
            GiveJob(Spawn(s, cx + Math.Cos(a) * 9, cz + Math.Sin(a) * 9, r.Lv, r.Inst, Scale(r.Lv, s) * hpK * 1.1, Scale(r.Lv, s) * dmK, camp: "abismo"), job); r.Total++;
        }
        if (f % 5 == 0) { var (bm, bn) = Data.AbyssBosses[(f / 5 - 1) % Data.AbyssBosses.Length]; Spawn(bm, cx, cz + 12, r.Lv + 1, r.Inst, Scale(r.Lv, bm) * hpK * 9, Scale(r.Lv, bm) * dmK * 1.35, 1.7, bn, "guardiao"); r.Total++; }
        foreach (var m in Mobs) if (m.Inst == r.Inst && m.Alive) foreach (var p in Team(r)) m.Threat.TryAdd(p.Id, .5); // aqui ninguém espera ser chamado
        foreach (var p in Team(r)) p.Say("abyss", "floor", f, f % 5 == 0 ? 1 : 0);
    }
    private Player[] Team(Run r) => Players.Values.Where(p => p.Inst == r.Inst).ToArray();
    private void AbyssStep(Run r)
    {
        var left = Mobs.Count(m => m.Inst == r.Inst && m.Alive); r.Stage = r.Total - Math.Min(r.Total, left); if (r.Done || left > 0 || r.PauseT > 0) return;
        r.Left += AbyssFloor + (r.Floor % 5 == 0 ? 30 : 0); r.PauseT = 4;
        foreach (var p in Team(r))
        {
            if (p.C.Abyss < r.Floor) p.C.Abyss = r.Floor; AbyssScore(p, r); var g = 30 + p.C.Level * 5 + r.Floor * 6; p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .03));
            if (r.Floor % 2 == 0) { AddMat(p.C, "essencia", 1); p.Say("gather", "done", "essencia", 1); }
            if (r.Floor % 5 == 0) { var pool = PreyPool(p.C.Level); var id = pool[rng.Next(pool.Length)]; GiveItem(p, id, [Enchants.Roll(Data.Items[id], [], rng)]); }
            if (r.Floor % 2 == 0) { p.Offer = Data.Blessings.OrderBy(_ => rng.Next()).Take(3).Select(b => b.Id).ToArray(); p.Say("abyss", "bless", p.Offer); }
            if (!p.Dead) { Heal(p, p.C.MaxHp * .25); p.Mp = 100; } p.Say("abyss", "clear", r.Floor); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    private void TickAbyss(Run r, double dt)
    {
        if (r.Done) return; if (r.PauseT > 0) { if ((r.PauseT -= dt) <= 0) AbyssNext(r); return; }
        if ((r.Left -= dt) > 0) return; r.Left = 0; r.Done = true; r.EndT = 12; Purge(m => m.Inst == r.Inst);
        foreach (var p in Team(r)) { if (p.Dead) { p.Dead = false; p.Hp = p.C.MaxHp; } p.Say("abyss", "end", r.Floor - 1); }
    }
    private void AbyssScore(Player p, Run r)
    {
        TurnAbyss(); var row = Docs.Abyss.FirstOrDefault(a => a.Acc == p.Account); var secs = (int)r.T; if (row is not null && (row.Floor > r.Floor || row.Floor == r.Floor && row.Secs <= secs)) return;
        if (row is null) Docs.Abyss.Add(row = new AbyssRow { Acc = p.Account }); row.Name = p.Name; row.Cls = p.C.Cls; row.Floor = r.Floor; row.Secs = secs; row.Team = Team(r).Length;
        if (Docs.Abyss.Count > 150) Docs.Abyss = AbyssTop().Take(100).ToList();
    }
    private IEnumerable<AbyssRow> AbyssTop() => Docs.Abyss.OrderByDescending(a => a.Floor).ThenBy(a => a.Secs);
    private void TurnAbyss()
    {
        var w = WeekOf(Day); if (Docs.AbyssWeek == w) return; var first = Docs.AbyssWeek == 0; Docs.AbyssWeek = w; if (first) return;
        var top = AbyssTop().Take(Data.AbyssPrize.Length).ToArray(); Docs.Abyss = []; if (top.Length == 0) { Docs.AbyssKing = null; return; } Docs.AbyssKing = top[0];
        for (int i = 0; i < top.Length; i++)
        {
            if (!Docs.Letters.TryGetValue(top[i].Acc, out var box)) Docs.Letters[top[i].Acc] = box = []; box.Add(new Letter { Name = "Reino", Text = $"Você ficou em {i + 1}º no Abismo desta semana (andar {top[i].Floor}). Prêmio: {Data.AbyssPrize[i]} de ouro." });
            if (ByAccount(top[i].Acc) is { } o) { o.C.Gold += Data.AbyssPrize[i]; Crown(o); ReadLetters(o); Settle(o); } else Box(top[i].Acc).Gold += Data.AbyssPrize[i];
        }
        foreach (var o in Players.Values) o.Say("sys", $"{top[0].Name} é o novo Rei do Abismo: andar {top[0].Floor}.");
    }
    private void Crown(Player p) { if (Docs.AbyssKing?.Acc == p.Account && p.C.Deeds.GetValueOrDefault("rei_abismo") == 0) { Deed(p, "rei_abismo"); SendMe(p); } }
    private void AbyssAct(Player p, string what, string id)
    {
        if (what == "top") { TurnAbyss(); p.Say("abyss", "top", AbyssTop().Take(20).Select(a => new object[] { a.Name, a.Cls, a.Floor, a.Secs, a.Team, a.Acc == p.Account ? 1 : 0 }).ToArray(), Docs.AbyssKing?.Name ?? "", 7 - (Day + 3) % 7); return; }
        if (what != "bless" || !p.Offer.Contains(id) || !runs.TryGetValue(p.Inst, out var r) || r.Kind != "abismo") return; p.Offer = []; if (id == "tempo") r.Left += BlessedTime; else p.Bless[id] = p.Bless.GetValueOrDefault(id) + 1; SendMe(p);
    }
    private static double BlessedTime => Data.Blessings.First(b => b.Id == "tempo").V;
}
