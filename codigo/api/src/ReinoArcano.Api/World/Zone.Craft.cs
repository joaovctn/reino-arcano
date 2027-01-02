namespace ReinoArcano.Api.World;

// Coleta, fabricação e o chefe mundial.
public partial class Zone
{
    // ---------- coleta: o ponto é de todos. Quem colhe primeiro leva, e ele volta depois de um tempo ----------
    private const double GatherS = 1.8; private readonly double[] nodeT = new double[Data.Nodes.Length]; // segundos até o ponto voltar
    private void Gather(Player p, int id)
    {
        if (p.Dead || p.StunT > 0 || p.Trade is not null || p.Inst != 0 || p.GatherT > 0 || id < 0 || id >= Data.Nodes.Length) return; var n = Data.Nodes[id];
        if (nodeT[id] > 0 || Dist(p.X, p.Z, n.X, n.Z) > 5) return; if (p.HurtT < 2) { p.Say("msg", "Não dá para colher no meio da luta."); return; }
        Mount(p, false); p.GatherN = id; p.GatherT = GatherS; p.Say("gather", "start", id, GatherS);
    }
    private void TickCraft(double dt)
    {
        for (int i = 0; i < nodeT.Length; i++) if (nodeT[i] > 0) nodeT[i] -= dt;
        foreach (var p in Players.Values)
        {
            if (p.GatherT <= 0) continue; var n = Data.Nodes[p.GatherN];
            if (p.Dead || p.Inst != 0 || p.HurtT < .3 || nodeT[p.GatherN] > 0 || Dist(p.X, p.Z, n.X, n.Z) > 5.5) { p.GatherT = 0; p.Say("gather", "stop"); continue; } // apanhou, saiu ou outro chegou antes
            if ((p.GatherT -= dt) > 0) continue; p.GatherT = 0; nodeT[p.GatherN] = 55 + rng.NextDouble() * 30;
            var c = p.C; var lv = Data.Rank(c.Prof.GetValueOrDefault(n.Kind)); var got = 1 + (rng.NextDouble() < .15 + lv * .15 ? 1 : 0) + (lv >= 4 && rng.NextDouble() < .3 ? 1 : 0);
            c.Prof[n.Kind] = c.Prof.GetValueOrDefault(n.Kind) + 1; AddMat(p, n.Kind, got, true); Advance(p, "mat:" + n.Kind, got); Trial(p, "mat:" + n.Kind, got); p.Say("gather", "done", n.Kind, got); if (Data.RankAt.Contains(c.Prof[n.Kind])) p.Say("msg", $"Você ficou melhor em colher {Data.Mats[n.Kind].Name}: nível {lv + 1}.");
            GiveXp(p, 6 + c.Level * 3); p.Dirty = true; SendMe(p);
        }
        TickTitan(dt);
    }
    private int[] NodesDown() => Enumerable.Range(0, nodeT.Length).Where(i => nodeT[i] > 0).ToArray();
    private void Craft(Player p, string id)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "A oficina fica na praça de Valdória."); return; }
        var r = Data.Recipes.FirstOrDefault(x => x.Id == id); if (r is null) return; var c = p.C; if (r.Job != "" && JobLvOf(c, r.Job) < r.Need) { p.Say("msg", $"Pede {Data.Jobs.First(j => j.Id == r.Job).Name} nível {r.Need}."); return; } if (id.StartsWith("elx_") && c.Elix.GetValueOrDefault(id) >= Data.ElixirMax) { p.Say("msg", "Você já carrega o máximo desse elixir."); return; }
        if (c.Gold < r.Gold || r.Cost.Any(k => c.Mats.GetValueOrDefault(k.Key) < k.Value)) { p.Say("msg", "Faltam materiais ou ouro."); return; }
        // confere o espaço ANTES de gastar: material nunca some sem entregar
        if (r.Item is not null && c.Bag.Count >= Data.BagSize) { p.Say("full"); return; } if (id == "hp" && c.HpPots + 2 > Data.MaxPotions || id == "mp" && c.MpPots + 2 > Data.MaxPotions) { p.Say("msg", "Você já carrega poções demais."); return; }
        if (r.Item is null && id is not ("hp" or "mp" or "gema1" or "gema2") && !id.StartsWith("elx_") && c.Mats.GetValueOrDefault(id) >= Data.MatMax) { p.Say("msg", "Você já carrega o máximo desse material."); return; }
        c.Gold -= r.Gold; foreach (var (k, v) in r.Cost) c.Mats[k] -= v;
        var good = JobLvOf(c, r.Job) >= 5 ? 3 : 2; if (r.Item is not null) MakeItem(p, r); else if (id == "hp") c.HpPots = Math.Min(Data.MaxPotions, c.HpPots + good); else if (id == "mp") c.MpPots = Math.Min(Data.MaxPotions, c.MpPots + good); else if (id.StartsWith("elx_")) c.Elix[id] = c.Elix.GetValueOrDefault(id) + 1; else if (id.StartsWith("gema")) { var kinds = Gems.All.Keys.ToArray(); var gem = $"{kinds[rng.Next(kinds.Length)]}:{(id == "gema2" ? 2 : 1)}"; AddGem(c, gem); p.Say("gem", gem); } else AddMat(p, id, 1);
        Learned(p, r);
        p.Say("craft", id); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- chefe mundial: um só, para o reino inteiro, com hora marcada ----------
    private Mob? titan; private double titanT; private int titanN; public bool Titan => titan is not null;
    public bool StartTitan()
    {
        if (titan is not null || Players.Count == 0) return false; var (x, z) = Data.TitanSpots[titanN++ % Data.TitanSpots.Length]; var here = Players.Values.ToArray();
        var lv = (int)Math.Clamp(here.Average(p => p.C.Level) + 1, 6, Data.MaxLevel); const string sp = "minotaur";
        titan = Spawn(sp, x, z, lv, 0, Scale(lv, sp) * 45 * (1 + .6 * (here.Length - 1)), Scale(lv, sp), 2, "Astério, o Titã de Ferro", "mundial"); titanT = 900;
        foreach (var o in here) o.Say("titan", "start", x, z); return true;
    }
    private void TickTitan(double dt)
    {
        if (titan is null || (titanT -= dt) > 0) return;
        var t = titan; titan = null; Purge(m => m == t); foreach (var o in Players.Values) o.Say("titan", "gone");
    }
    private void TitanFell(Mob m)
    {
        titan = null; foreach (var o in Players.Values) o.Say("titan", "win");
        foreach (var (pid, thr) in m.Threat) // basta ter ajudado de verdade (2% do dano): é o chefe do reino, não de um grupo
        {
            if (thr < m.MaxHp * .02 || !Players.TryGetValue(pid, out var p)) continue; var g = 150 + p.C.Level * 25; p.C.Gold += g; p.Say("gold", g, 0); GiveXp(p, (int)(Data.XpNeed(p.C.Level) * .25)); ClanScore(p, 8); Advance(p, "boss:mundial"); Deed(p, "mundial");
            Loot(p, rng.NextDouble() < .35 ? Data.CryptLoot[rng.Next(Data.CryptLoot.Length)] : rng.Next(2) == 0 ? "arma_runica" : "couraca_aco"); AddMat(p, "pedra", 2); if (m.Lv >= Data.TitanCoreLv) Core(p, "mundial"); /* v172: Titã que nasceu fraco (reino de nível baixo) não entrega o núcleo das receitas de nível 36+ */ p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
        }
    }
    private object? TitanRow() => titan is null ? null : new { lv = titan.Lv, x = Math.Round(titan.X), z = Math.Round(titan.Z), hp = Math.Ceiling(titan.Hp / titan.MaxHp * 100), t = Math.Ceiling(titanT / 60) };
}
