namespace ReinoArcano.Api.World;

// v167: ler o perigo antes de brigar + atordoamento em sequência vale menos.
// PERIGO: a cor do monstro é a diferença "nível dele − nível do herói" (o jogo não tem medida de poder de item: nível é a régua).
// A recompensa de abate (XP e ouro) anda JUNTO com a cor: cinza quase nada, verde menos, branco cheio, laranja e vermelho com bônus.
//   cinza    d <= -9        ×0,10   (antes ×0,15)
//   verde    -8 .. -5       ×0,32 · 0,49 · 0,66 · 0,83   (a mesma rampa de sempre: 17% a menos por nível além de 4)
//   branco   -4 .. +2       ×1
//   laranja  +3 .. +5       ×1,10 · 1,15 · 1,20          (novo)
//   vermelho d >= +6        ×1,30                        (novo)
// O bônus só vale para quem lutou de verdade (Zone.Die): ser carregado pelo grupo num monstro vermelho rende o normal.
// Contador de missão, contrato, bestiário e queda de item NÃO passam por aqui: abate cinza continua contando.
public static partial class Data
{
    public const int ThreatGray = -9, ThreatGreen = -5, ThreatOrange = 3, ThreatRed = 6; // cinza: d <= Gray · verde: d <= Green · laranja: d >= Orange · vermelho: d >= Red
    public const double ThreatGrayMul = .10, ThreatStep = .17, ThreatBonus = .05, ThreatRedMul = 1.30;
    /// <summary>0 cinza · 1 verde · 2 branco (no nível) · 3 laranja · 4 vermelho. d = nível do monstro − nível do herói.</summary>
    public static int ThreatOf(int d) => d <= ThreatGray ? 0 : d <= ThreatGreen ? 1 : d < ThreatOrange ? 2 : d < ThreatRed ? 3 : 4;
    /// <summary>Quanto do XP e do ouro de abate o herói recebe.</summary>
    public static double ThreatReward(int d) => ThreatOf(d) switch { 0 => ThreatGrayMul, 1 => Math.Round(1 - (ThreatGreen + 1 - d) * ThreatStep, 2), 2 => 1, 3 => Math.Round(1 + ThreatBonus * (d - 1), 2), _ => ThreatRedMul };
    private static Dictionary<string, int[]>? regionLv;
    /// <summary>Faixa de nível de cada região: do monstro comum mais fraco ao mais forte que mora nela (chefe não entra na conta).</summary>
    public static Dictionary<string, int[]> RegionLv => regionLv ??= Regions.ToDictionary(r => r.Id, r =>
    {
        var l = Camps.Where(c => c.BossName is null && c.Mob != Dummy && MobById.ContainsKey(c.Mob) && RegionOf(c.X, c.Z) == r.Id).Select(c => c.Lv > 0 ? c.Lv : MobById[c.Mob].Lv).ToArray();
        return l.Length == 0 ? [1, 1] : new[] { l.Min(), l.Max() };
    });

    // ---------- controle em sequência (só entre jogadores: arena, Vale, desafio) ----------
    // Atordoar, prender e congelar um JOGADOR passam todos por Zone.Daze. Dentro da janela, cada controle no mesmo alvo dura metade
    // do anterior; do terceiro em diante o alvo RESISTE até a janela fechar. A janela conta do FIM do último controle que pegou.
    // Isto entra no lugar da imunidade fixa de 5 s que existia. Lentidão segue a regra branda de antes (Zone.Hobble). Monstro e chefe: nada muda.
    // Por que 5 s e não 12: medido com os robôs de BalanceTests (160 lutas por par). Com 12 s quem depende de UM controle a cada recarga
    // (Correntes do Mago das Trevas, 6,5 s) perdia metade deles sem nunca ter encadeado nada: Arqueiro x Trevas ia a 73% e o Guerreiro caía a 39%.
    // Com 5 s todos os pares ficam entre 44% e 60%, como antes, e o que a regra corta é só o encadeamento. Quer alargar? Rode "bal" e reajuste DuelK.
    public const double CcWindow = 5, CcHalf = .5, CcShare = .5, CcCap = .9; // CcShare e CcCap já existiam: em jogador o atordoamento vale metade do da técnica, 0,9 s no máximo
    public const int CcFull = 2; // quantos controles pegam dentro da janela
    /// <summary>Duração do enésimo controle (n = 0 é o primeiro) de uma técnica que atordoa monstro por "stun" segundos; 0 = resistiu.</summary>
    public static double CcTime(double stun, int n) => n >= CcFull ? 0 : Math.Min(CcCap, stun * CcShare) * Math.Pow(CcHalf, n);
}
