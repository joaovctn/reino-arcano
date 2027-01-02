namespace ReinoArcano.Api.World;

// v170: terra de risco valendo na simulação (as regras e os números estão em WorldData.Risk.cs).
// Tudo o que está em risco mora FORA de Character.Mats e de Character.Gold (em RiskMats e RiskGold) até ser guardado. É isso que fecha as trapaças
// de uma vez: fabricar, consertar, presentear, trocar e vender leem Mats e Gold, então nenhum deles enxerga material em risco, e nada existe em dois lugares.
public partial class Zone
{
    private static int RiskCount(Dictionary<string, int> mats) { var n = 0; foreach (var v in mats.Values) n += v; return n; }
    /// <summary>Tem alguma coisa na sacola de risco?</summary>
    public static bool RiskHas(Character c) => c.RiskGold > 0 || RiskCount(c.RiskMats) > 0;
    /// <summary>Incursão aberta e valendo: só no mundo aberto, só herói de verdade.</summary>
    private static bool RiskOpen(Player p) => p.C.Risk != "" && p.Inst == 0 && p.Brain is null && p.Echo is null;
    private bool RiskFight(Player p) => p.HurtT < Data.RiskCalm || Now - p.FoughtT < Data.RiskCalm;

    // ---------- PONTO ÚNICO: quem pode pegar um espólio ----------
    // Nesta leva, só o dono. No dia em que outros jogadores puderem pegar (competição por espólio), é AQUI que a regra muda
    // (por exemplo: "o dono, ou qualquer um depois de 60 s"), e falta só mandar o espólio dos outros na foto do mundo (hoje ele vai em Me, só para o dono).
    private static bool SpoilFor(Player taker, Player owner) => taker == owner;

    // ---------- entrar, sair, sumir ----------
    private void TickRisk(Player p, double dt)
    {
        if (p.Brain is not null) return; var c = p.C;
        if ((p.RiskT -= dt) <= 0) { p.RiskT = 1; if (c.Spoil is { } s && Clock >= s.Until) SpoilGone(p); }
        var away = p.Inst != 0 || MatchOf(p) is not null; double px = p.RiskPX, pz = p.RiskPZ; if (!away) { p.RiskPX = p.X; p.RiskPZ = p.Z; }
        if (p.Dead) return; // o que havia já foi para o chão em RiskFell
        if (c.Risk == "") { if (!away && !Aloft(p) && Data.RiskAt(p.X, p.Z) is { } a) RiskEnter(p, a); return; }
        var area = Data.RiskById[c.Risk];
        if (away) { RiskSpill(p, p.RiskX, p.RiskZ, "tele"); return; } // cinto de segurança: foi levado para masmorra/arena com a incursão aberta
        if (Dist(p.X, p.Z, area.X, area.Z) <= area.R + Data.RiskHyst) { p.RiskX = p.X; p.RiskZ = p.Z; StashTick(p); return; }
        if (Aloft(p)) return; // planando fora da ilha: decide quando pousar (ou quando cair de volta no poleiro)
        if (Dist(p.X, p.Z, px, pz) > Data.RiskJump) { RiskSpill(p, p.RiskX, p.RiskZ, "tele"); return; } // sumiu de lá num salto que pernas não dão
        if (RiskFight(p)) return; // v172: saiu a pé NO MEIO da luta: a sacola continua em risco (cair aqui fora ainda deixa espólio) até a luta acabar com ele fora da área
        RiskBank(p, true);
    }
    /// <summary>Fora da área com a incursão ainda aberta: só acontece em luta (v172). A fileira de efeitos avisa "saia da luta para guardar".</summary>
    private static bool RiskOutside(Player p) { if (!RiskOpen(p)) return false; var a = Data.RiskById[p.C.Risk]; return Dist(p.X, p.Z, a.X, a.Z) > a.R + Data.RiskHyst; }
    private void RiskEnter(Player p, RiskArea a)
    {
        p.C.Risk = a.Id; p.RiskX = p.X; p.RiskZ = p.Z; p.StashAt = 0; p.Dirty = true;
        // fila de arena e do Vale levariam o herói embora com a sacola: sai delas ao entrar
        foreach (var q in queue.Where(q => q.Contains(p)).ToArray()) Dequeue(q, "Terra de risco: vocês saíram da fila da arena."); DropValeQ(p);
        p.Say("risk", "in", a.Id); SendMe(p);
    }
    /// <summary>Guardar: o que estava em risco passa a ser do herói de vez. left = saiu a pé (fecha a incursão); senão foi na fogueira e ele continua lá dentro.</summary>
    private void RiskBank(Player p, bool left)
    {
        var c = p.C; int n = RiskCount(c.RiskMats); long gold = c.RiskGold; var area = c.Risk;
        foreach (var (k, v) in c.RiskMats) c.Mats[k] = Math.Min(Data.MatMax, c.Mats.GetValueOrDefault(k) + v); // sai da sacola ao mesmo tempo em que entra na mochila: nunca nos dois
        c.Gold += gold; c.RiskMats.Clear(); c.RiskGold = 0; p.StashAt = 0; if (left) c.Risk = ""; p.Dirty = true;
        p.Say("risk", left ? "out" : "kept", area, n, gold); SendMe(p); if (n > 0 || gold > 0) Checkpoint?.Invoke(p);
    }
    /// <summary>A sacola inteira vira espólio no chão, em (x, z). Sacola vazia: só fecha a incursão (e o espólio antigo, se houver, fica onde está).</summary>
    private void RiskSpill(Player p, double x, double z, string why)
    {
        var c = p.C; var area = c.Risk; c.Risk = ""; p.StashAt = 0; p.Dirty = true; if (area == "") return;
        if (!RiskHas(c)) { c.RiskMats.Clear(); SendMe(p); return; }
        int n = RiskCount(c.RiskMats); long gold = c.RiskGold; var lost = c.Spoil is not null; // só existe um espólio por herói: o novo toma o lugar do antigo
        c.Spoil = new Spoil { Area = area, X = Math.Round(x, 1), Z = Math.Round(z, 1), Mats = new(c.RiskMats.Where(u => u.Value > 0)), Gold = gold, Until = Clock + Data.RiskSpoilSecs };
        c.RiskMats.Clear(); c.RiskGold = 0; p.SpoilEnd = Now + Data.RiskSpoilSecs;
        p.Say("risk", "fell", area, n, gold, Data.RiskSpoilSecs, why, lost ? 1 : 0); SendMe(p); Checkpoint?.Invoke(p);
    }
    /// <summary>Caiu (Zone.Wound): com incursão aberta, a sacola fica onde ele caiu.</summary>
    private void RiskFell(Player p) { if (p.C.Risk != "" && p.Brain is null) RiskSpill(p, p.X, p.Z, "dead"); }
    private void SpoilGone(Player p) { p.C.Spoil = null; p.Dirty = true; p.Say("risk", "gone"); SendMe(p); Checkpoint?.Invoke(p); }

    // ---------- sair do jogo e voltar ----------
    /// <summary>A conexão caiu: anota se foi no meio da luta. O herói fica protegido no lugar por AwayMax; se não voltar, RiskLeave decide com esta anotação.</summary>
    private void RiskVanish(Player p) => p.RiskFled = RiskFight(p);
    /// <summary>v172: a conexão caiu NO MEIO DA LUTA com a incursão aberta: o corpo fica no mundo sem invulnerabilidade e sem cura até ele voltar (ou até o prazo).
    /// Se cair, é queda normal: desgaste e espólio de 5 min, só do dono. Fora de luta (e fora de terra de risco) a proteção de queda de internet continua igual.</summary>
    private static bool RiskBare(Player p) => p.AwayAt >= 0 && p.RiskFled && RiskOpen(p);
    /// <summary>Saiu do jogo (Zone.Leave, antes de guardar a posição). Fora de luta a sacola fica como está, em risco, para a volta.
    /// Em luta conta como queda: a sacola vira espólio ali e o herói volta no refúgio. Desconectar não salva material.</summary>
    private void RiskLeave(Player p)
    {
        p.StashAt = 0; if (p.Dead || !RiskOpen(p) || !RiskHas(p.C)) return; var fled = p.AwayAt >= 0 ? p.RiskFled : RiskFight(p); if (!fled) return;
        RiskSpill(p, p.X, p.Z, "fled"); (p.X, p.Z) = Revive(p); p.Hp = p.C.MaxHp;
    }
    /// <summary>Entrou no jogo. Incursão gravada com o herói longe da área não devia existir: por segurança, a sacola vira espólio no meio da área (nunca "guarda" sozinha).</summary>
    private void RiskJoin(Player p)
    {
        p.RiskX = p.RiskPX = p.X; p.RiskZ = p.RiskPZ = p.Z; p.RiskT = 0; if (p.C.Spoil is { } old) p.SpoilEnd = Now + Math.Max(0, old.Until - Clock); /* o prazo na régua da simulação, para a contagem na tela */ if (p.Brain is not null || p.C.Risk == "") return; var a = Data.RiskById[p.C.Risk];
        if (Dist(p.X, p.Z, a.X, a.Z) > a.R + Data.RiskHyst) RiskSpill(p, a.X, a.Z, "tele");
    }

    // ---------- pedidos do jogador: "risk take [dono]" e "risk stash". Nenhum número vem do cliente ----------
    private void RiskAct(Player p, string what, int id)
    {
        if (what == "take") SpoilTake(p, id); else if (what == "stash") StashStart(p);
    }
    private void SpoilTake(Player p, int ownerId)
    {
        if (p.Dead || p.Inst != 0 || MatchOf(p) is not null || p.Brain is not null) return; var o = ownerId == 0 || ownerId == p.Id ? p : Players.GetValueOrDefault(ownerId);
        if (o is null || !SpoilFor(p, o) || o.C.Spoil is not { } s) return; if (Clock >= s.Until) { SpoilGone(o); return; }
        if (Dist(p.X, p.Z, s.X, s.Z) > Data.RiskTakeR) { p.Say("msg", "Chegue mais perto do espólio."); return; }
        // volta para a SACOLA: continua em risco até sair a pé ou guardar na fogueira. O espólio some ANTES de a sacola encher: pegar duas vezes não acha nada
        // v172: o que não cabe (teto de 999 por material, mochila + sacola) CONTINUA no espólio, com o mesmo prazo. Cada unidade sai do espólio na mesma linha em que entra na sacola: nunca nos dois
        var c = p.C; if (c.Risk == "") { c.Risk = s.Area; p.RiskX = p.X; p.RiskZ = p.Z; }
        int n = 0, left = 0; foreach (var (k, v) in s.Mats.ToArray()) { var fit = Math.Max(0, Math.Min(v, Data.MatMax - c.Mats.GetValueOrDefault(k) - c.RiskMats.GetValueOrDefault(k))); if (fit > 0) { c.RiskMats[k] = c.RiskMats.GetValueOrDefault(k) + fit; n += fit; } if (fit >= v) s.Mats.Remove(k); else { s.Mats[k] = v - fit; left += v - fit; } }
        var gold = s.Gold; c.RiskGold += gold; s.Gold = 0; if (left == 0) o.C.Spoil = null; p.Dirty = o.Dirty = true; p.Say("risk", "took", s.Area, n, gold, left); SendMe(p); Checkpoint?.Invoke(p);
    }
    /// <summary>Guardar na fogueira: só ao lado da PRÓPRIA fogueira acesa, parado e fora de luta, pelo tempo inteiro. O pedido não diz onde nem o quê.</summary>
    private void StashStart(Player p)
    {
        if (p.Dead || !RiskOpen(p) || p.StashAt > 0) return; if (!RiskHas(p.C)) { p.Say("msg", "Não há nada em risco para guardar."); return; }
        if (!CampUp(p) || Dist(p.CampX, p.CampZ, p.X, p.Z) > CampR) { p.Say("msg", "Para guardar, fique ao lado da SUA fogueira acesa."); return; }
        if (RiskFight(p)) { p.Say("msg", "Não dá para guardar no meio da luta."); return; }
        p.StashAt = Now + Data.RiskStashT; p.StashX = p.X; p.StashZ = p.Z; p.Say("risk", "stash", Data.RiskStashT);
    }
    private void StashTick(Player p)
    {
        if (p.StashAt <= 0) return;
        if (Dist(p.X, p.Z, p.StashX, p.StashZ) > .8 || RiskFight(p) || !CampUp(p) || Dist(p.CampX, p.CampZ, p.X, p.Z) > CampR) { p.StashAt = 0; p.Say("risk", "stashno"); return; }
        if (Now < p.StashAt) return;
        RiskBank(p, false); p.CampUntil = Now; p.CampAt = Math.Max(p.CampAt, Now + Data.RiskFireCd); // a fogueira apaga e a lenha demora a secar: guardar custa o ponto de renascer
        foreach (var o in Players.Values) if (o.Inst == 0 && o.Brain is null && Dist(o.X, o.Z, p.X, p.Z) < Data.View + 60) CampsTo(o);
    }

    // ---------- o que vale mais lá dentro ----------
    /// <summary>Este abate vale a regra da terra de risco? O monstro é de um acampamento de lá E o herói está com a incursão aberta naquela área
    /// (puxar o monstro para fora e matar de fora rende o de sempre, sem o material que só existe ali).</summary>
    private static RiskArea? RiskKill(Player p, Mob m) => m.Risk is not null && RiskOpen(p) && p.C.Risk == m.Risk ? Data.RiskById[m.Risk] : null;
    /// <summary>v172: monstro de terra de risco abatido, e este vencedor só está na lista por ser do grupo: não está com a incursão aberta naquela área
    /// e não causou a parte dele do dano. Fica com o XP (ajudar o grupo continua valendo) mas não com ouro nem material: quem não corre o risco não colhe.
    /// Quem LUTOU de fora (puxou o monstro e bateu) continua recebendo o de sempre, sem o material que só existe ali.</summary>
    private static bool RiskCarried(Player p, Mob m, bool prey) => m.Risk is not null && !(RiskOpen(p) && p.C.Risk == m.Risk) && m.Threat.GetValueOrDefault(p.Id) < m.MaxHp * (prey ? .03 : .10);
    /// <summary>Ouro de abate: com a incursão aberta vai para a sacola de risco, senão direto para a bolsa.</summary>
    private static void KillGold(Player p, long gold) { if (RiskOpen(p)) p.C.RiskGold += gold; else p.C.Gold += gold; }
    private object RiskRow(Player p)
    {
        var c = p.C; return new { area = c.Risk, mats = c.RiskMats, n = RiskCount(c.RiskMats), gold = c.RiskGold, fire = Math.Max(0, Math.Round(p.CampAt - Now)), spoil = c.Spoil is { } s ? new { area = s.Area, x = s.X, z = s.Z, left = Math.Max(0, s.Until - Clock), n = RiskCount(s.Mats), mats = s.Mats, gold = s.Gold } : null };
    }
    public string[] EffectsForTest(Player p) { p.FxSent = null; return (EffectRows(p) ?? []).Select(r => (string)r[0]).ToArray(); }
}
