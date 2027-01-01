namespace ReinoArcano.Api.World;

/// <summary>Arquétipo de monstro comum: o que ele faz de diferente e qual é a resposta. O texto de tela mora no jogo (src/online/kin_calc.js).</summary>
public record KinDef(string Id, string Name);

// v166: monstros que exigem resposta. Cada FAMÍLIA de monstro comum do mundo aberto tem uma assinatura que castiga ficar parado batendo,
// sempre com aviso e sempre com resposta nas ferramentas que o herói já tem (andar, rolar, aparar, atordoar, prender, golpe forte).
//   bruto          carrega um golpe pesado que NÃO se apara nem se aguenta na Muralha: sai da frente. Errou, fica aberto.
//   matilha        sozinho bate fraco; cada parceiro perto soma, e a morte de um enfurece os outros. Dois mortos juntos abalam o bando.
//   escaramucador  (o Atirador do bando) recua e atira; cansa depois de recuar muito e fica parado, ofegante.
//   curandeiro     canta a cura; atordoar, golpe forte ou muito dano cortam o canto.
//   escudeiro      apara de frente; a guarda abre logo depois do golpe dele, com "exposto" ou quando o escudo parte.
//   conjurador     marca o chão onde o herói está e a área estoura; cortável como a cura.
// As quatro últimas já existiam como FUNÇÃO no bando (Tactics.Jobs): aqui elas só ganham o que faltava. Nada disto vale em chefe,
// boneco, masmorra, raide, abismo, invasão, caçada nem nas arenas: só nos acampamentos do mundo aberto (Mob.Kin fica nulo no resto).
public static partial class Data
{
    public static readonly KinDef[] Kins = [new("bruto", "Bruto"), new("matilha", "Matilha"), new("escaramucador", "Escaramuçador"), new("curandeiro", "Curandeiro"), new("escudeiro", "Escudeiro"), new("conjurador", "Conjurador")];
    /// <summary>O que faz quem NÃO tem função no bando. Espécie fora da tabela fica como sempre foi.</summary>
    public static readonly Dictionary<string, string> Family = new()
    {
        ["wolf"] = "matilha", ["boar"] = "bruto", ["goblin"] = "matilha", ["bandit"] = "bruto", ["skeleton"] = "matilha", ["spider"] = "matilha", ["orc"] = "bruto", ["cursed_knight"] = "bruto",
        ["troll"] = "bruto", ["gargoyle"] = "matilha", ["drowned"] = "matilha", ["bogtoad"] = "bruto", ["kingsguard"] = "bruto",
        ["storm_wolf"] = "matilha", ["sky_golem"] = "bruto", ["high_wyvern"] = "matilha", ["ash_lord"] = "bruto", ["broken_seraph"] = "bruto", ["star_eater"] = "matilha", ["hollow_giant"] = "bruto",
    };
    /// <summary>Funções que só existem no mundo online, para os bandos que não tinham nenhuma (Tactics.PackJobs continua valendo para os outros).</summary>
    public static readonly Dictionary<string, string[]> FamilyJobs = new()
    {
        ["spider"] = ["atirador"], ["troll"] = ["curandeiro"], ["gargoyle"] = ["atirador", "atirador"], ["bogtoad"] = ["atirador"],
        ["sky_golem"] = ["escudeiro"], ["high_wyvern"] = ["atirador", "atirador"], ["star_eater"] = ["conjurador"], ["hollow_giant"] = ["escudeiro"],
    };
    private static readonly Dictionary<string, string> kinOfJob = new() { ["curandeiro"] = "curandeiro", ["escudeiro"] = "escudeiro", ["atirador"] = "escaramucador", ["conjurador"] = "conjurador" };
    public static string? KinOf(string species, string? job) => job is not null ? kinOfJob.GetValueOrDefault(job) : Family.GetValueOrDefault(species);
    /// <summary>Todos os arquétipos que uma espécie mostra no mundo aberto (família + funções do bando), para o bestiário.</summary>
    public static string[] KinsOf(string species)
    {
        var l = new List<string>(); if (Family.TryGetValue(species, out var f)) l.Add(f);
        foreach (var j in Tactics.PackJobs.GetValueOrDefault(species) ?? FamilyJobs.GetValueOrDefault(species) ?? []) if (kinOfJob.TryGetValue(j, out var k) && !l.Contains(k)) l.Add(k);
        return [.. l];
    }

    // ---------- curva de entrada ----------
    // herói abaixo do nível 4: nada disto existe · herói abaixo do 8, ou monstro da região inicial (nível < 4): versão branda · o resto: cheio
    public const int KinOffLv = 4, KinHeroLv = 8, KinMobLv = 4;
    public const int KinTokens = 2, KinTokensMild = 1; // quantos monstros podem preparar um especial contra o MESMO herói ao mesmo tempo
    public const double KinHold = 1.5; // a ficha só volta este tempo DEPOIS do golpe: contra um bando grande sobra janela para contra-atacar em vez de só desviar
    public const double KinMildWind = 1.35, KinMildCd = 1.4; // brando: aviso 35% mais longo e especial 40% mais raro

    // ---------- bruto ----------
    public const double BruteWind = 1.1, BruteMul = 3.0, BruteMulMild = 1.8, BruteCdMin = 4.5, BruteCdMax = 6, BruteFirst = 1, BruteAfter = .6, BruteOpen = 2, BruteOpenMul = 1.25, BruteStun = .8, BruteRest = 1.6, BruteStam = 12;
    public const string BruteHow = "quebra-guarda";
    // ---------- matilha ----------
    public const double PackAlone = .90, PackEach = .15, PackAloneMild = .95, PackEachMild = .07, PackR = 12, PackFury = 4, PackFuryDmg = 1.3, PackFuryDmgMild = 1.15, PackFurySpeed = 1.25, PackFuryPace = .75, PackFuryR = 16, PackSweep = 2, PackShaken = 2.5; public const int PackMax = 3;
    // ---------- escaramuçador ----------
    public const double SkirmRun = 18, SkirmTired = 3.5; // recuou 18 m no total (três recuos de 6 m): para e ofega
    // ---------- curandeiro e conjurador: o que corta o canto ----------
    public const double CutMp = 10, CutStam = 15;
    // ---------- escudeiro ----------
    public const double GuardOpenT = 1.6; // a guarda fica aberta este tempo depois de ele golpear
    // ---------- conjurador ----------
    public const double ZoneFuse = 1.3, ZoneR = 3.2, ZoneMul = 2.5, ZoneMulMild = 1.5, ZoneCdMin = 4.5, ZoneCdMax = 6, ZoneFirst = 1.5, ZoneRest = 1.5, ZoneStam = 10;
    public const string ZoneHow = "círculo";
}
