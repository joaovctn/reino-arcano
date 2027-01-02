namespace ReinoArcano.Api.World;

// v168: maestria por tipo de arma e de armadura valendo na simulação (regras e números em WorldData.Maestria.cs).
public partial class Zone
{
    private const double MstCalm = 6; // segundos sem lutar para poder mexer nas variações

    // ---------- GANCHO DA PARTE 6 (PvP nivelado) ----------
    // Luta de poder nivelado: hoje, toda partida de arena e do Vale. Quem criar outro lugar nivelado (duelo nivelado no mundo aberto, por
    // exemplo) acrescenta a condição AQUI, e só aqui: nenhum outro ponto do código lê o bônus numérico de maestria sem passar por MstNum.
    public bool MstLeveled(Player p) => MatchOf(p) is not null;
    /// <summary>Todo bônus NUMÉRICO de maestria deste jogador, agora: 0 em luta nivelada. As variações (Tuned) não passam por aqui.</summary>
    public double MstNum(Player p, string key) => Data.MstBonus(p.C, key, MstLeveled(p));
    // dano de um golpe contra monstro: o bônus geral, mais o do golpe básico
    /// <summary>v173: o molde de maestria que vale para esta técnica ("" quando nenhum), para os OUTROS jogadores verem o mesmo traço no lançamento.
    /// Sai só da ficha e da tabela do servidor (12 ids fixos de MstMods): o cliente não manda nem escolhe este texto.</summary>
    public static string CastTrait(Player p, string skill) => Data.MstModOf(p.C, skill)?.Id ?? "";
    private double MstDmg(Player p, Skill s) => 1 + MstNum(p, "dmg") + (s.Id.StartsWith("basic_") ? MstNum(p, "basic") : 0);

    // ---------- variações: o mesmo mecanismo dos caminhos (Evolved), aplicado no lançamento ----------
    public static Skill Tuned(Character c, Skill s) => Data.MstModOf(c, s.Id) is { } d ? Data.MstApply(s, d) : s;

    // ---------- ganho ----------
    // Voto de maioria (Boyer-Moore) por jogador: sobra o tipo que causou mais da metade do dano. Gasta uma entrada por jogador e nenhuma lista.
    private static void ArmTally(Player p, Mob m, double dmg)
    {
        var arm = Data.ArmId(p.C); if (!m.ArmBy.TryGetValue(p.Id, out var a) || a.Arm == arm) m.ArmBy[p.Id] = (arm, a.Dmg + dmg); else m.ArmBy[p.Id] = a.Dmg >= dmg ? (a.Arm, a.Dmg - dmg) : (arm, dmg - a.Dmg);
    }
    private void MstKilled(Player p, Mob m, bool big, bool prey)
    {
        var pts = Data.MstKill[Data.ThreatOf(m.Lv - p.C.Level)] * (big ? Data.MstBoss : prey ? Data.MstPrey : 1); if (pts <= 0) return; pts = ImpMst(p, pts); if (Rested(p, m)) pts *= 2; /* v175 fôlego: roda ANTES do RestSpend do mesmo abate, que é quem paga */
        var arm = m.ArmBy.TryGetValue(p.Id, out var a) && Data.Arms.TryGetValue(a.Arm, out var d) && d.Cls == p.C.Cls ? a.Arm : Data.ArmId(p.C);
        MstGain(p, arm, pts); if (Data.ArmorWorn(p.C) >= Data.MstArmorMin) MstGain(p, Data.MstArmor, pts);
    }
    /// <summary>Soma pontos numa trilha. Só o servidor chama: não existe pedido do jogador que chegue aqui.</summary>
    public void MstGain(Player p, string track, int pts)
    {
        if (pts <= 0 || p.Brain is not null || p.Echo is not null) return; var c = p.C; int cap = Data.MstTotal(Data.MstMax), was = c.Mst.GetValueOrDefault(track); if (was >= cap) return;
        var now = (int)Math.Min(cap, (long)was + pts); c.Mst[track] = now; p.Dirty = true; int a = Data.MstLvOf(was), b = Data.MstLvOf(now); if (b <= a) return;
        // subiu: aviso discreto; se cruzou um marco de escolha (15/30/45 de arma), o aviso vai com o marco para a tela chamar atenção
        var pick = track == Data.MstArmor ? 0 : Data.MstChoiceAt.LastOrDefault(at => at > a && at <= b && Data.MstVarOf(track, at) is not null);
        p.Say("mst", track, b, pick); SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- pedido: escolher (ou trocar) a variação de um marco ----------
    private void MstAct(Player p, string what, string arm, int at, string key)
    {
        var c = p.C; if (what != "pick" || p.Dead || key is not ("a" or "b") || !Data.Arms.TryGetValue(arm, out var d) || d.Cls != c.Cls || Data.MstVarOf(arm, at) is null) return;
        if (Data.MstLv(c, arm) < at) { p.Say("msg", $"Esta escolha abre no nível {at} de maestria."); return; }
        var id = arm + ":" + at; var had = c.MstPick.GetValueOrDefault(id); if (had == key) return;
        if (MatchOf(p) is not null || Now - p.FoughtT < MstCalm) { p.Say("msg", "Não dá para mudar a variação no meio da luta."); return; }
        if (had is not null) { if (c.Gold < Data.MstSwap) { p.Say("msg", $"Trocar de variação custa {Data.MstSwap} de ouro."); return; } c.Gold -= Data.MstSwap; } // a primeira escolha é de graça
        c.MstPick[id] = key; p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
}
