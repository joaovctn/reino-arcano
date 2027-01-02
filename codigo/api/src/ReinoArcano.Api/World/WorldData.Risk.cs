namespace ReinoArcano.Api.World;

/// <summary>Terra de risco: um círculo no mundo aberto. Mat = o material que SÓ cai ali (MatDef.Risk).</summary>
public record RiskArea(string Id, string Name, string Region, double X, double Z, double R, string Mat);
/// <summary>O que o herói deixou no chão ao cair em terra de risco. Mora no personagem (só o dono pega): sobrevive a sair do jogo e a reinício do servidor.
/// Until = hora do relógio (segundos Unix) em que some: o tempo corre com o herói fora do jogo.</summary>
public class Spoil { public string Area { get; set; } = ""; public double X { get; set; } public double Z { get; set; } public Dictionary<string, int> Mats { get; set; } = []; public long Gold { get; set; } public long Until { get; set; } }

// v170: terra de risco.
//
// ONDE (círculos em coordenadas do mundo; o jogo desenha a borda pelo catálogo "risk"):
//   ronda    A Ronda dos Afogados   Pântano   (842, 728)    raio 44   Guardas Sem Rosto, nível 28        só ali: máscara sem rosto
//   ninho    Degrau das Serpes      Céu       (1540, -1318) raio 42   Serpes das Alturas, níveis 68 e 76  só ali: ovo de serpe
//   grande   Ilha do Coro Mudo      Céu       (1545, -1512) raio 94   Serafins, Devoradores e Colossos, 101 a 107   só ali: auréola partida
//
// A REGRA, em uma frase: o que você APANHA lá dentro (material de monstro e de coleta, e o ouro dos abates) vai para a SACOLA DE RISCO, e só
// vira seu quando você SAI A PÉ ou GUARDA na sua fogueira. Equipamento, itens, XP e tudo o que você já tinha nunca entram em risco.
//   entrar          cruzar a borda (raio R). Abre a incursão
//   sair a pé       passar de R + RiskHyst (6 m de folga: andar em cima da borda não abre e fecha a incursão a cada passo). Guarda tudo
//   fogueira        ao lado da SUA fogueira acesa, parado e sem luta por RiskStashT (6 s): guarda tudo, a fogueira apaga e a lenha só seca
//                   de novo em RiskFireCd (180 s). Por que assim: "acender a cada abate" não funciona (uma guarda a cada 3 min, e você fica
//                   sem o ponto de renascer), e a regra cabe numa frase
//   cair            a sacola inteira (100% dos materiais e do ouro da incursão) fica num espólio no chão, onde você caiu, por RiskSpoilSecs (5 min
//                   de relógio). Só você pega (Zone.SpoilFor é o ponto único para um dia abrir a outros). Pegou: volta para a SACOLA, não para a mochila
//   cair de novo    só existe um espólio seu: se a nova queda deixar outro, o antigo some. Queda de sacola vazia não mexe no que está no chão
//   sair do jogo    fora de luta: a sacola fica como está e continua em risco na volta, no mesmo lugar. Em luta (ou com a conexão caída em luta):
//                   conta como queda, sem gastar durabilidade: a sacola vira espólio e o herói volta no refúgio
//   teleporte       toda viagem do jogo já exige lugar seguro, e terra de risco não tem nenhum. Cinto de segurança: quem sumir de lá de dentro
//                   sem ser andando (salto maior que RiskJump num passo, masmorra, arena) larga a sacola como espólio no último lugar em que pisou lá
//
// O QUE COMPENSA: com a incursão aberta, monstro comum dos acampamentos de lá deixa o material da família com RiskMatChance (60% em vez de 30%)
// e, com RiskOnlyChance (20%), o material que só existe ali. As receitas de topo da faixa (Data.TopFams, campo Risk) pedem TopRisk (12) dele.
// OS MONSTROS de lá têm RiskHpK (×1,25) de vida e RiskDmgK (×1,15) de dano, e a assinatura da família sempre em força total (Zone.KinLevel).
public static partial class Data
{
    public const double RiskHyst = 6, RiskJump = 70, RiskTakeR = 5, RiskStashT = 6, RiskFireCd = 180, RiskCalm = 6;
    public const double RiskMatChance = .60, RiskOnlyChance = .20, RiskHpK = 1.25, RiskDmgK = 1.15;
    public const int RiskSpoilSecs = 300;
    public static readonly RiskArea[] RiskAreas =
    [
        new("ronda", "A Ronda dos Afogados", "pantano", 842, 728, 44, "mascara"),
        new("ninho", "Degrau das Serpes", "ceu", 1540, -1318, 42, "ovo"),
        new("grande", "Ilha do Coro Mudo", "ceu", 1545, -1512, 94, "aureola"),
    ];
    public static readonly Dictionary<string, RiskArea> RiskById = RiskAreas.ToDictionary(a => a.Id);
    /// <summary>A terra de risco deste ponto do mundo aberto (pad alarga o círculo: a folga da saída).</summary>
    public static RiskArea? RiskAt(double x, double z, double pad = 0) { foreach (var a in RiskAreas) { double dx = x - a.X, dz = z - a.Z, r = a.R + pad; if (dx * dx + dz * dz < r * r) return a; } return null; }
    /// <summary>Acampamento de monstro comum que fica dentro de uma terra de risco. Chefe não conta.</summary>
    public static RiskArea? RiskOfCamp(Camp c) => c.BossName is null && c.Mob != Dummy ? RiskAt(c.X, c.Z) : null;
    private static Dictionary<string, int[]>? riskLv;
    /// <summary>Faixa de nível de cada terra de risco: os monstros comuns que moram nela.</summary>
    public static Dictionary<string, int[]> RiskLv => riskLv ??= RiskAreas.ToDictionary(a => a.Id, a => { var l = Camps.Where(c => RiskOfCamp(c) == a).Select(c => c.Lv > 0 ? c.Lv : MobById[c.Mob].Lv).ToArray(); return l.Length == 0 ? [1, 1] : new[] { l.Min(), l.Max() }; });
    // ---------- v172: missões que pedem monstro que SÓ existe em terra de risco ----------
    // Desde a v170 os Guardas Sem Rosto, as Serpes das Alturas e os monstros da Ilha do Coro Mudo moram todos dentro de um círculo de risco, mais duros.
    // A força deles não mudou aqui; o que muda é o PEDIDO: toda contagem de abates dessas espécies cai em 1/3 (sobra 2/3, arredondado para cima) e o texto diz que é terra de risco.
    private static HashSet<string>? riskOnly;
    public static HashSet<string> RiskOnly => riskOnly ??= [.. Camps.Where(c => c.BossName is null && c.Mob != Dummy).GroupBy(c => c.Mob).Where(g => g.All(c => RiskOfCamp(c) is not null)).Select(g => g.Key)];
    /// <summary>Quantos abates pedir desta espécie: n, ou 2/3 de n (para cima) se ela só existe em terra de risco.</summary>
    public static int RiskNeed(string mob, int n) => RiskOnly.Contains(mob) ? (n * 2 + 2) / 3 : n;
    public static object RiskCatalog() => new
    {
        hyst = RiskHyst, takeR = RiskTakeR, fireR = Zone.CampR, stashT = RiskStashT, fireCd = RiskFireCd, spoilSecs = RiskSpoilSecs, matChance = RiskMatChance, onlyChance = RiskOnlyChance, hpK = RiskHpK, dmgK = RiskDmgK, need = TopRisk,
        areas = RiskAreas.Select(a => new { a.Id, a.Name, a.Region, a.X, a.Z, a.R, a.Mat, lv = RiskLv[a.Id] }), only = RiskOnly,
    };
}
