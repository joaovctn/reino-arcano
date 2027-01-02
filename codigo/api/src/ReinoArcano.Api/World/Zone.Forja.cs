namespace ReinoArcano.Api.World;

// v169: materiais de monstro, núcleos de chefe, receitas de topo e durabilidade valendo na simulação (regras e números em WorldData.Forja.cs).
public partial class Zone
{
    // ---------- a ÚNICA entrada de material ----------
    // TODO material chega ao herói por AQUI, e só por aqui: coleta, queda de monstro, núcleo de chefe, baú, missão, reciclagem, correio.
    // field = apanhado no campo (queda de monstro, ponto de coleta): com a incursão aberta em terra de risco (v170, Zone.Risk.cs) vai para a
    // SACOLA DE RISCO em vez da mochila. Prêmio de missão, correio e reciclagem nunca ficam em risco. O limite de 999 conta mochila + sacola. Devolve quanto entrou de fato.
    private int AddMat(Player p, string k, int n, bool field = false)
    {
        if (n <= 0 || !Data.Mats.ContainsKey(k)) return 0; var c = p.C; int safe = c.Mats.GetValueOrDefault(k), risk = c.RiskMats.GetValueOrDefault(k), got = Math.Min(n, Data.MatMax - safe - risk); p.Dirty = true; if (got <= 0) return 0;
        if (field && RiskOpen(p)) { c.RiskMats[k] = risk + got; SendMe(p); } else c.Mats[k] = safe + got; return got;
    }

    // ---------- GANCHO DA PARTE 6 (PvP nivelado) ----------
    /// <summary>Quanto dos atributos de uma peça vale para este herói AGORA: 1 dentro de partida de arena/Vale (o desgaste é ignorado lá), senão
    /// 1 ou metade se estiver quebrada. A conta dos atributos (Character.Worn) lê o mesmo valor por Character.Pristine, que DurSync mantém igual a isto.</summary>
    public double DurK(Player p, BagItem b) => MatchOf(p) is not null ? 1 : Data.DurK(b);
    private void DurSync(Player p) => p.C.Pristine = MatchOf(p) is not null;
    /// <summary>Quem não gasta: robô, eco, herói abaixo do nível de proteção e quem está em partida de arena/Vale.</summary>
    private bool WearFree(Player p) => p.Brain is not null || p.Echo is not null || p.C.Level < Data.DurFreeLv || MatchOf(p) is not null;
    /// <summary>Durabilidade em % para a tela (só vai para o jogo a de peça gasta: Me.dur, por Uid). 0 só quando quebrou.</summary>
    private static int DurPct(BagItem b) => (Data.DurLeft(b) * 100 + Data.DurMax - 1) / Data.DurMax;
    private static int WearPct(int wear) => DurPct(new BagItem { Wear = wear });
    /// <summary>Me.dur. Com laço e não ToDictionary: Uid repetido (dado antigo ou corrompido) não pode lançar dentro da foto do mundo (v172). Vestida vem primeiro e ganha.</summary>
    private static Dictionary<string, int> DurRows(Character c) { var d = new Dictionary<string, int>(); foreach (var b in c.Eq.Values) if (b.Wear > 0) d.TryAdd(b.Uid ?? "", DurPct(b)); foreach (var b in c.Bag) if (b.Wear > 0) d.TryAdd(b.Uid ?? "", DurPct(b)); return d; }

    // ---------- de onde vêm os materiais ----------
    /// <summary>Monstro comum do mundo aberto deixa o material da família dele; o chefe da região deixa o núcleo. Chamado para cada vencedor do abate.</summary>
    private void MatDrop(Player p, Mob m, bool big)
    {
        if (!m.Boss) WearUse(p, m); if (m.Inst != 0) return;
        if (big) { if (m.Camp.Id != "mundial") Core(p, m.Camp.Id); return; } // o Titã entrega o dele em TitanFell, para todos os que ajudaram
        if (m.Boss) return;
        var ra = RiskKill(p, m); // v170: em terra de risco, com a incursão aberta, a família rende o dobro e há o material que só existe ali
        if (Data.MatOf.TryGetValue(m.S.Id, out var mat) && rng.NextDouble() < (ra is null ? Data.MatChance : Data.RiskMatChance)) { AddMat(p, mat, 1, true); p.Say("gather", "done", mat, 1); }
        if (ra is not null && rng.NextDouble() < Data.RiskOnlyChance) { AddMat(p, ra.Mat, 1, true); p.Say("gather", "done", ra.Mat, 1); }
    }
    /// <summary>O núcleo do chefe: um para cada vencedor, sempre.</summary>
    private void Core(Player p, string camp) { if (!Data.CoreOf.TryGetValue(camp, out var core) || p.Brain is not null) return; AddMat(p, core, 1, true); p.Say("gather", "done", core, 1); }
    /// <summary>No lugar de uma peça de topo pronta: um punhado do material da região dela.</summary>
    private void TopBits(Player p, string item, int n) { var mat = Data.TopOf[item].Main; AddMat(p, mat, n, true); p.Say("gather", "done", mat, n); p.Dirty = true; }

    // ---------- desgaste ----------
    private void WearPiece(Player p, BagItem b, int n, ref bool broke)
    {
        if (b.Wear >= Data.DurMax) return; var was = Data.DurLeft(b); b.Wear = Math.Min(Data.DurMax, b.Wear + n); var left = Data.DurLeft(b); p.Dirty = true;
        if (left == 0) { broke = true; p.Say("dur", "broke", b.Id, 0); } else if (left < Data.DurLow && was >= Data.DurLow) p.Say("dur", "low", b.Id, DurPct(b));
    }
    /// <summary>Morrer gasta um pouco de cada peça vestida. Arena e Vale têm a queda deles (Zone.Arena) e não passam por aqui; o teste de partida fica de cinto de segurança.</summary>
    private void WearDeath(Player p)
    {
        if (WearFree(p) || p.C.Eq.Count == 0) return; var broke = false; foreach (var b in p.C.Eq.Values) WearPiece(p, b, Data.DurDeath, ref broke);
        if (broke) p.Ver++; SendMe(p);
    }
    /// <summary>Uso: de vez em quando, um abate gasta 0,1% de UMA peça vestida. Tão pouco que não se nota numa sessão.</summary>
    private void WearUse(Player p, Mob m)
    {
        if (WearFree(p) || p.C.Eq.Count == 0 || m.Threat.GetValueOrDefault(p.Id) <= 0 || rng.NextDouble() >= Data.DurUseP) return;
        var broke = false; WearPiece(p, p.C.Eq.Values.ElementAt(rng.Next(p.C.Eq.Count)), Data.DurUse, ref broke); if (broke) { p.Hp = Math.Min(p.Hp, p.C.MaxHp); p.Ver++; }
    }

    // ---------- conserto: um pedido só, sem argumento. O servidor decide o que conserta e quanto custa ----------
    private void Repair(Player p)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "O ferreiro fica na praça de Valdória."); return; }
        var c = p.C; int done = 0, skip = 0; long spent = 0;
        // vestidas primeiro, e as mais gastas antes: se o ouro não der para tudo, conserta o que mais importa
        foreach (var b in c.Eq.Values.OrderByDescending(b => b.Wear).Concat(c.Bag.OrderByDescending(b => b.Wear)).Where(b => b.Wear > 0).ToArray())
        {
            var gold = Data.RepairGold(b); var mat = Data.RepairMat(b);
            if (c.Gold < gold || mat is { } need && c.Mats.GetValueOrDefault(need.Mat) < need.N) { skip++; continue; }
            c.Gold -= gold; spent += gold; if (mat is { } m) c.Mats[m.Mat] -= m.N; b.Wear = 0; done++;
        }
        if (done == 0) { p.Say("msg", skip > 0 ? "Falta ouro ou material para o conserto." : "Nada para consertar."); return; }
        p.Hp = Math.Min(p.Hp, c.MaxHp); p.Ver++; p.Dirty = true; p.Say("repair", done, spent, skip); SendMe(p); Checkpoint?.Invoke(p);
    }

    /// <summary>A conta do "Consertar tudo", para o botão já mostrar o custo: [ouro, peças, { material: quantidade }]. O pedido refaz a conta; isto é só para a tela.</summary>
    private static object[] RepairBill(Character c)
    {
        long gold = 0; int n = 0; var mats = new Dictionary<string, int>();
        foreach (var b in c.Eq.Values.Concat(c.Bag)) { if (b.Wear <= 0) continue; n++; gold += Data.RepairGold(b); if (Data.RepairMat(b) is { } m) mats[m.Mat] = mats.GetValueOrDefault(m.Mat) + m.N; }
        return [gold, n, mats];
    }
    /// <summary>Aviso discreto na fileira de efeitos: "quebrado" se alguma peça vestida zerou, "gasto" se alguma está abaixo de 25%. Em partida de arena/Vale não aparece.</summary>
    private string? DurFlag(Player p)
    {
        if (p.C.Eq.Count == 0 || p.Brain is not null || MatchOf(p) is not null) return null; var worst = p.C.Eq.Values.Min(Data.DurLeft);
        return worst <= 0 ? "quebrado" : worst < Data.DurLow ? "gasto" : null;
    }

    // ---------- material pelo correio, entre amigos (o mesmo caminho do presente de ouro e de item) ----------
    private string? GiftMat(Player p, MailBox box, string name, string what)
    {
        var a = what.Split(':'); if (a.Length != 3 || !Data.Mats.TryGetValue(a[1], out var d) || !int.TryParse(a[2], out var n) || n <= 0) return null;
        box.Mats ??= []; n = Math.Min(n, Math.Min(p.C.Mats.GetValueOrDefault(a[1]), Data.MatMax - box.Mats.GetValueOrDefault(a[1]))); if (n <= 0) return null;
        p.C.Mats[a[1]] -= n; box.Mats[a[1]] = box.Mats.GetValueOrDefault(a[1]) + n; return $"{n} × {d.Name}"; // sai de um ANTES de entrar no outro, e nunca mais do que havia
    }
    /// <summary>Entrega o que couber; o que passar do limite da mochila espera no correio.</summary>
    private bool ClaimMats(Player p, MailBox m)
    {
        if (m.Mats is not { Count: > 0 }) { m.Mats ??= []; return false; } var got = false;
        foreach (var (k, n) in m.Mats.ToArray()) { var took = Data.Mats.ContainsKey(k) ? AddMat(p, k, n) : n; if (took > 0) got = true; if (took >= n) m.Mats.Remove(k); else m.Mats[k] = n - took; }
        return got;
    }
}
