namespace ReinoArcano.Api.World;

// v174: jogar certo tem de ser gostoso. Duas regras pequenas, as duas decididas só aqui (não existe pedido do jogo que chegue nelas):
//   BRECHA  cada resposta certa (sair do golpe do bruto, cortar o canto do curandeiro/conjurador, acertar as costas do escudeiro,
//           abalar a matilha, aparar na hora) chama OpenGap: por GapT segundos, a PRÓXIMA técnica daquele herói naquele monstro
//           sai crítica e vale GapMul. Não acumula (abrir de novo só renova), some ao acertar, no máximo uma por monstro a cada GapEvery.
//           Aviso: "gap" <monstro> <herói> <ms> (abriu) · "gap" <monstro> <herói> 0 (este golpe gastou a brecha).
//   ÍMPETO  0 a ImpMax. +1 por brecha aproveitada, sequência fechada e abate sem apanhar desde o abate anterior; −ImpLoss ao levar
//           golpe de ImpBig da vida ou mais; zera com ImpIdle segundos sem lutar, ao morrer e ao entrar em arena/Vale.
//           Cada ponto: +ImpStep de recuperação de vigor e mana e de pontos de maestria. Nada de dano.
// Desligadas em arena/Vale, contra jogador, boneco de treino e monstro cinza para o herói, e para mercenário e eco.
public static partial class Data
{
    public const double GapT = 3, GapMul = 1.5, GapEvery = 4, ImpStep = .02, ImpBig = .12, ImpIdle = 8, ImpGainCd = 1;
    public const int ImpMax = 5, ImpLoss = 2;
}
public partial class Zone
{
    /// <summary>Só nos testes: desliga a brecha e o ímpeto para medir a luta como era antes.</summary>
    public bool GapOff;
    private bool ImpOk(Player p, Mob m) => !GapOff && p.Brain is null && p.Echo is null && m.Body is null && m.S.Id != Data.Dummy && MatchOf(p) is null && Data.ThreatOf(m.Lv - p.C.Level) != 0;
    private void OpenGap(Player? p, Mob m)
    {
        if (p is null || p.Dead || !m.Alive || p.Inst != m.Inst || Now - m.GapAt < Data.GapEvery || !ImpOk(p, m)) return;
        m.GapBy = p.Id; m.GapT = Now + Data.GapT; m.GapAt = Now; p.Say("gap", m.Id, p.Id, (int)(Data.GapT * 1000));
    }
    // golpe básico não gasta a brecha sem querer (como no combo): ela é da técnica. O primeiro golpe da técnica gasta (os golpes seguintes da mesma técnica não: quem abriu com a primeira batida de um giro não gasta na segunda)
    private bool TakeGap(Player p, Mob m, Skill s, int nth)
    {
        if (nth != 0 || s.Id.StartsWith("basic_") || m.GapBy != p.Id || m.GapT <= Now || !ImpOk(p, m)) return false; m.GapT = -9; m.GapBy = 0; p.Say("gap", m.Id, p.Id, 0); ImpUp(p); return true;
    }

    public int ImpOf(Player p) => p.Imp > 0 && MatchOf(p) is null ? Math.Min(p.Imp, Data.ImpMax) : 0;
    private double ImpRes(Player p) => p.Imp > 0 ? 1 + Data.ImpStep * ImpOf(p) : 1;
    private void ImpSet(Player p, int n) { n = Math.Clamp(n, 0, Data.ImpMax); if (n == p.Imp) return; p.Imp = n; if (n == 0) p.ImpFrac = 0; SendMe(p); }
    private void ImpUp(Player p) { if (Now - p.ImpAt < Data.ImpGainCd) return; p.ImpAt = Now; ImpSet(p, p.Imp + 1); } // teto por tempo: um ponto por segundo, venha de onde vier
    private void ImpHit(Player p, double dmg) { p.ImpHurt = true; if (p.Imp > 0 && dmg >= p.C.MaxHp * Data.ImpBig) ImpSet(p, p.Imp - Data.ImpLoss); }
    private void ImpKill(Player p, Mob m) { if (!ImpOk(p, m)) return; if (!p.ImpHurt) ImpUp(p); p.ImpHurt = false; }
    private void TickImp(Player p) { if (p.Imp > 0 && (p.Dead || Now - p.FoughtT > Data.ImpIdle || MatchOf(p) is not null)) ImpSet(p, 0); }
    // pontos de maestria são inteiros e pequenos: o bônus junta a sobra e entrega um ponto inteiro quando ela fecha (nunca passa de +10%)
    private int ImpMst(Player p, int pts) { var n = ImpOf(p); if (n == 0) return pts; p.ImpFrac += pts * Data.ImpStep * n; var extra = (int)p.ImpFrac; p.ImpFrac -= extra; return pts + extra; }
}
